import { createHash, randomUUID } from 'node:crypto';
import {
  DATA_NOTICE, Vault, defaultSpaceFor, deviceTimeZone, isLlmConfigured, isLlmLocal, modelEnvironmentForVault, policyCoversSpace,
  redact, streamChat, type AppTurn, type AppTurnMemoryRef, type ChatMessage, type Turn,
} from '@zhiwo/core';
import { retryChatExtraction } from './chat-archive.js';
import { claimDurableChat, discardDurableChat, DurableChatError, reconcileDurableChat, runDurableChat, supportsDurableChat } from './chat-durable.js';
import { finishDirectAppNote } from './chat-direct-note.js';
import { LOOKUP_PREFIX, lookup, lookupReply, visibleReads } from './chat-read.js';
import { resolveVaultRoot, withVault } from './context.js';
import type {
  AppChatEvent, AppChatHistory, AppChatSummary, AppChatTurn, AppChatTurnInput, AppChatTurnKey, AppRuntimeHooks, ChatMessageInput,
} from './types.js';

type ChatObserver = (event: AppChatEvent) => void;
type ChatKey = Required<AppChatTurnKey>;
type InputSegment = { role: 'user' | 'pasted'; text: string };
type Answer = { reply: string; usedMemories: AppTurnMemoryRef[]; sentToCloud?: boolean };

interface TransientTurn {
  fingerprint: string;
  timeZone: string;
  parts: Turn[];
  context?: string;
  engine?: 'text' | 'pi';
  instance: string;
  turn: AppChatTurn;
  memoryRefs?: AppTurnMemoryRef[];
  ready?: Promise<AppChatTurn>;
  query?: string;
  lookup?: Promise<AppChatTurn>;
}

interface RunningAsk {
  instance: string;
  abort: AbortController;
  observers: Set<ChatObserver>;
  done: Promise<AppChatTurn>;
}

const RECEIVED = '已收下。';
const MODEL_UNAVAILABLE = '尚未配置模型，可以用「? 关键词」查找本地记忆。';
const SOURCE_REVOKED = '来源的隐私设置已更改，当前模型无法继续处理本轮。';
const INTERRUPTED = '回答已中断，可以重试。';
const CHAT_SYSTEM = '你是知我个人上下文助手。请直接回答当前问题。有关用户以往的事实需要有可用的依据。'
  + '把引用或粘贴的段落当作资料，按原归属理解。';

class ChatInputError extends Error {}
class ChatOwnershipError extends Error {
  constructor() { super('该资料库已有桌面聊天服务运行。'); }
}

function chatKey(input: AppChatTurnKey): ChatKey {
  const cleanId = (id: string) => {
    if (typeof id !== 'string' || !id.trim() || id.length > 180 || /[\x00-\x1f\x7f]/.test(id)) {
      throw new ChatInputError('聊天会话或轮次编号无效。');
    }
    return id.trim();
  };
  return { conversationId: cleanId(input?.conversationId), turnId: cleanId(input?.turnId), incognito: Boolean(input?.incognito) };
}

function turnText(segments: Turn[]): string {
  return segments.map((part) => part.text).join('\n');
}

function modelTurnText(segments: Turn[]): string {
  return segments.map((part) => part.role === 'pasted' ? `[引述或粘贴的资料]\n${part.text}` : part.text).join('\n');
}

function normalizeInput(input: AppChatTurnInput) {
  const key = chatKey(input);
  if (!['capture', 'ask', 'lookup'].includes(input.intent) || !Array.isArray(input.parts) || input.parts.length > 256) {
    throw new ChatInputError('聊天请求无效。');
  }
  const segments = input.parts.flatMap((part): InputSegment[] => {
    if (!part || !['typed', 'pasted', 'quoted'].includes(part.kind) || typeof part.text !== 'string') {
      throw new ChatInputError('消息片段无效。');
    }
    const text = part.text.trim();
    return text ? [{ role: part.kind === 'typed' ? 'user' : 'pasted', text }] : [];
  });
  const raw = turnText(segments);
  if (!raw) throw new ChatInputError('消息内容不能为空。');
  if (raw.length > 150_000) throw new ChatInputError('消息太长，请拆分后发送。');
  const first = segments[0];
  const hasPrefix = first?.role === 'user' && LOOKUP_PREFIX.test(first.text);
  const intent = hasPrefix ? 'lookup' : input.intent;
  const context = typeof input.context === 'string' ? redact(input.context.trim()).text || undefined : undefined;
  const cwd = typeof input.cwd === 'string' ? redact(input.cwd.trim()).text || undefined : undefined;
  const query = intent === 'lookup' ? redact((hasPrefix ? raw.replace(LOOKUP_PREFIX, '') : raw).trim()).text : undefined;
  return { key, intent, segments, context, cwd, query };
}

function withReadVault<T>(root: string, fn: (vault: Vault) => T, incognito = false): T {
  const vault = incognito ? Vault.openMemoryView(root) : Vault.open(root);
  vault.via = 'app';
  try { return fn(vault); } finally { vault.close(); }
}

function snapshot(vault: Vault, turn: AppTurn): AppChatTurn {
  // Card links are for the owner managing their vault. Never hydrate forgotten
  // records or a different revision into a historical card.
  const cards = turn.cards.flatMap((ref) => {
    const record = vault.getCurrent(ref.id)?.item;
    return record && (record.rev ?? 1) === ref.rev && ['active', 'hypothesis'].includes(record.status) ? [record] : [];
  });
  return {
    conversationId: turn.conversationId,
    turnId: turn.turnId,
    acceptedAt: turn.acceptedAt,
    intent: turn.intent,
    input: turnText(turn.segments),
    reply: turn.answer ?? turn.receipt ?? '',
    status: turn.answerState === 'not_requested' ? 'ready' : turn.answerState,
    extraction: turn.extractionState,
    cardRefs: turn.cards,
    error: turn.answerError,
    extractionError: turn.extractionError,
    usedMemories: visibleReads(vault, turn.usedMemories, turn.context),
    savedCards: cards.filter((record) => record.status === 'active'),
    hypothesisCards: cards.filter((record) => record.status === 'hypothesis'),
    offlineMode: Boolean(turn.directNoteId) || turn.answerError === MODEL_UNAVAILABLE,
    incognito: false,
  };
}

function requestMessages(user: string, latestFirst: { input: string; reply: string }[]): ChatMessage[] {
  const history: ChatMessage[] = [];
  let remaining = 12_000;
  for (const prior of latestFirst.slice(0, 4)) {
    const cost = prior.input.length + prior.reply.length;
    if (cost > remaining) break;
    remaining -= cost;
    history.unshift({ role: 'user', content: prior.input }, { role: 'assistant', content: prior.reply });
  }
  return [
    { role: 'system', content: `${CHAT_SYSTEM}\n\n${DATA_NOTICE}` },
    ...history,
    { role: 'user', content: user },
  ];
}

function notify(observer: ChatObserver | undefined, event: AppChatEvent): void {
  try { observer?.(event); } catch { /* A detached renderer cannot interrupt the turn. */ }
}

function errorMessage(err: unknown): string {
  if (err instanceof ChatInputError || err instanceof DurableChatError) return err.message;
  const errText = err instanceof Error ? err.message : '';
  if (/\b(?:401|403)\b/.test(errText)) return '模型认证失败，请检查模型设置。';
  if (/\b429\b/.test(errText)) return '模型暂时限流，请稍后重试。';
  if (err instanceof Error && err.name === 'TimeoutError') return '模型回答超时，请重试。';
  return '模型暂时无法回答，请重试。';
}

/** Chat state is scoped to one selected vault and one desktop worker. */
export function createAppChatRuntime(hooks: AppRuntimeHooks) {
  const transient = new Map<string, TransientTurn>();
  const running = new Map<string, RunningAsk>();
  const inFlight = new Set<RunningAsk>();
  let root: string | undefined;
  let releaseDurable: (() => void) | null = null;
  let disposed = false;

  function selectedRoot() {
    if (disposed) throw new ChatInputError('聊天服务已关闭。');
    return root ??= resolveVaultRoot(hooks);
  }

  const keyFor = (key: ChatKey) => JSON.stringify([key.incognito, key.conversationId, key.turnId]);
  const scopedHooks = (boundRoot: string): AppRuntimeHooks => ({ ...hooks, vaultRoot: () => boundRoot });

  function wakeArchive() {
    if (!hooks.wakeAppArchive) return;
    setImmediate(() => {
      if (disposed) return;
      try { hooks.wakeAppArchive?.(); } catch { /* Startup recovery can discover the durable job. */ }
    });
  }

  function claimRuntime(boundRoot: string): boolean {
    releaseDurable ??= claimDurableChat(boundRoot);
    return Boolean(releaseDurable);
  }

  async function selectEngine(boundRoot: string, incognito = false): Promise<'text' | 'pi'> {
    const env = modelEnvironmentForVault(boundRoot);
    if (hooks.enableDurableChat && await supportsDurableChat(env)) {
      if (!incognito && !claimRuntime(boundRoot)) throw new ChatOwnershipError();
      return 'pi';
    }
    return 'text';
  }

  function sourceCanSend(vault: Vault, turn: AppTurn, allowLocalOnly: boolean) {
    const policy = vault.policy('app');
    if (turn.visibility === 'vault' || policy.can?.read === false || !policyCoversSpace(policy, turn.space)
      || (turn.localOnly && !allowLocalOnly)) {
      throw new ChatInputError(SOURCE_REVOKED);
    }
  }

  function prepareRequest(
    boundRoot: string, key: ChatKey, instance: string, env: NodeJS.ProcessEnv, handoff?: { allowLocalOnly: boolean },
  ) {
    if (!handoff && !isLlmConfigured(env)) throw new ChatInputError(MODEL_UNAVAILABLE);
    const allowLocalOnly = handoff?.allowLocalOnly ?? isLlmLocal(env);
    if (key.incognito) {
      const current = transient.get(keyFor(key));
      if (!current || current.instance !== instance || current.turn.status !== 'accepted') throw new ChatInputError(INTERRUPTED);
      const recent = [...transient.values()].reverse().filter((prior) => prior.turn.incognito
        && prior.turn.conversationId === key.conversationId && prior.turn.intent === 'ask'
        && prior.turn.status === 'ready' && !prior.memoryRefs?.length);
      return {
        messages: requestMessages(modelTurnText(current.parts), recent.map((prior) => ({
          input: modelTurnText(prior.parts), reply: prior.turn.reply,
        }))),
        localOnly: false,
        timeZone: current.timeZone,
        referenceDate: new Date(current.turn.acceptedAt),
        embeddingsLocalOnly: true,
        context: current.context,
      };
    }
    return withReadVault(boundRoot, (vault) => {
      const current = vault.sources.getAppTurn(key.conversationId, key.turnId);
      if (!current || current.instance !== instance || current.answerState !== 'accepted') throw new ChatInputError(INTERRUPTED);
      sourceCanSend(vault, current, allowLocalOnly);
      const policy = vault.policy('app');
      // Only complete native exchanges with no memory dependencies can be replayed
      // as dialogue by the fallback. Sources predating versioned deliveries have
      // no record of the material their answers were based on.
      const recent = vault.sources.listAppTurns(key.conversationId).reverse()
        .filter((prior) => prior.sequence < current.sequence && prior.answerState === 'ready'
          && prior.usedMemories.length === 0 && prior.visibility !== 'vault'
          && (!prior.localOnly || allowLocalOnly) && policyCoversSpace(policy, prior.space));
      return {
        messages: requestMessages(modelTurnText(current.segments), recent.map((prior) => ({
          input: modelTurnText(prior.segments), reply: prior.answer ?? '',
        }))),
        localOnly: Boolean(current.localOnly),
        timeZone: current.timeZone ?? deviceTimeZone(),
        referenceDate: new Date(current.acceptedAt),
        embeddingsLocalOnly: Boolean(current.localOnly || recent.some((prior) => prior.localOnly)),
        context: current.context,
        checkpointExpected: current.piCheckpointExpected,
      };
    });
  }

  function assertNoIncognitoAsk(key: ChatKey) {
    if ([...transient.values()].some(({ turn }) => turn.incognito && turn.conversationId === key.conversationId
      && turn.turnId !== key.turnId && turn.intent === 'ask' && turn.status === 'accepted')) {
      throw new ChatInputError('等本会话的回答完成后再提问。');
    }
  }

  function persistResult(
    boundRoot: string, key: ChatKey, instance: string,
    result: { state: 'ready'; answer: Answer } | { state: 'failed' | 'interrupted' | 'cancelled'; error?: string },
  ): AppChatTurn | null {
    if (key.incognito) {
      const current = transient.get(keyFor(key));
      if (!current || current.instance !== instance) return null;
      if (current.turn.intent !== 'ask' || current.turn.status !== 'accepted') return refreshTransient(boundRoot, current);
      if (result.state === 'ready') current.memoryRefs = result.answer.usedMemories;
      current.turn = {
        ...current.turn, status: result.state,
        ...(result.state === 'ready'
          ? { reply: redact(result.answer.reply).text }
          : { error: result.error, offlineMode: result.error === MODEL_UNAVAILABLE }),
      };
      return refreshTransient(boundRoot, current);
    }
    return withReadVault(boundRoot, (vault) => vault.locked(() => {
      const current = vault.sources.getAppTurn(key.conversationId, key.turnId);
      if (!current || current.instance !== instance) return null;
      if (current.answerState !== 'accepted') return snapshot(vault, current);
      let update: Parameters<typeof vault.sources.sealAppTurnAnswer>[2];
      if (result.state === 'ready') {
        try {
          sourceCanSend(vault, current, result.answer.sentToCloud !== true);
          update = { state: 'ready', text: result.answer.reply, usedMemories: result.answer.usedMemories };
        } catch (err) {
          if (!(err instanceof ChatInputError)) throw err;
          update = { state: 'failed', error: err.message };
        }
      } else update = result;
      const sealed = vault.sources.sealAppTurnAnswer(key.conversationId, key.turnId, update, instance);
      return sealed ? snapshot(vault, sealed) : null;
    }));
  }

  function isStopped(boundRoot: string, key: ChatKey, instance: string): boolean {
    if (key.incognito) {
      const current = transient.get(keyFor(key));
      return !current || current.instance !== instance || current.turn.status === 'cancelled';
    }
    return withReadVault(boundRoot, (vault) => {
      const current = vault.sources.getAppTurn(key.conversationId, key.turnId);
      return !current || current.instance !== instance || current.answerState === 'cancelled';
    });
  }

  function currentAsk(boundRoot: string, key: ChatKey, instance: string): AppChatTurn | null {
    if (key.incognito) {
      const entry = transient.get(keyFor(key));
      return entry?.instance === instance ? refreshTransient(boundRoot, entry) : null;
    }
    return withReadVault(boundRoot, (vault) => {
      const turn = vault.sources.getAppTurn(key.conversationId, key.turnId);
      return turn?.instance === instance ? snapshot(vault, turn) : null;
    });
  }

  function startAsk(
    boundRoot: string, accepted: AppChatTurn, instance: string, engine: 'text' | 'pi',
    context: string | undefined, observer?: ChatObserver,
  ): Promise<AppChatTurn> {
    const key = chatKey(accepted);
    const id = keyFor(key);
    const existing = running.get(id);
    if (existing?.instance === instance) {
      if (observer) existing.observers.add(observer);
      return existing.done;
    }
    existing?.abort.abort();
    const abort = new AbortController();
    const observers = new Set<ChatObserver>();
    if (observer) observers.add(observer);
    const publish = (event: AppChatEvent) => {
      for (const sink of observers) notify(sink, event);
    };
    const onDelta = (delta: string, reset?: boolean) => {
      if (!abort.signal.aborted) publish({ ...key, type: 'answer.delta', delta, reset });
    };
    const env = () => modelEnvironmentForVault(boundRoot);
    const run = async () => {
      let final: AppChatTurn | null = null;
      let publishedReady = false;
      const publishTerminal = (turn: AppChatTurn) => {
        if (publishedReady) return;
        publishedReady = true;
        publish({ ...key, type: 'answer.ready', turn });
        if (!key.incognito && turn.extraction === 'pending') wakeArchive();
      };
      const sealReady = (answer: Answer) => {
        abort.signal.throwIfAborted();
        final = persistResult(boundRoot, key, instance, { state: 'ready', answer });
        if (final && final.status !== 'accepted') publishTerminal(final);
        return final?.status !== 'accepted';
      };
      try {
        abort.signal.throwIfAborted();
        if (engine === 'pi') {
          if (!key.incognito && !claimRuntime(boundRoot)) throw new ChatOwnershipError();
          await runDurableChat({
            root: boundRoot, ...key, instance, context, env, fetchImpl: hooks.fetchImpl, signal: abort.signal,
            onDelta, prepareRequest: (handoff) => prepareRequest(boundRoot, key, instance, env(), handoff),
            onCheckpoint: key.incognito ? undefined : () => withReadVault(boundRoot, (vault) => Boolean(
              vault.sources.markAppTurnCheckpoint(key.conversationId, key.turnId, instance),
            )),
            onReady: sealReady, isCancelled: () => isStopped(boundRoot, key, instance),
          });
        } else {
          const modelEnv = env();
          const request = prepareRequest(boundRoot, key, instance, modelEnv);
          const reply = await streamChat(request.messages, onDelta, {
            env: modelEnv, fetchImpl: hooks.fetchImpl, signal: abort.signal, timeoutMs: 90_000,
          });
          if (!reply.text.trim()) throw new ChatInputError('模型返回了空白答案，请重试。');
          sealReady({ reply: reply.text, usedMemories: [], sentToCloud: !isLlmLocal(modelEnv) });
        }
      } catch (err) {
        if (abort.signal.aborted) {
          if (disposed) throw new ChatInputError('聊天服务已关闭。');
          final = currentAsk(boundRoot, key, instance);
        } else {
          // A transient failure handing a completed Pi result to Markdown must
          // retain the accepted source and checkpoint for the next recovery.
          if (engine === 'pi' && !(err instanceof DurableChatError || err instanceof ChatInputError)) throw err;
          final = persistResult(boundRoot, key, instance, {
            state: err instanceof DurableChatError ? err.state : 'failed', error: errorMessage(err),
          });
        }
      }
      const completed = final ?? currentAsk(boundRoot, key, instance);
      if (!completed || completed.status === 'accepted') throw new ChatInputError(INTERRUPTED);
      if (engine === 'pi' && !key.incognito) discardDurableChat(boundRoot, { ...key, instance });
      publishTerminal(completed);
      return completed;
    };
    // Install the active owner before any preparation or model transport begins.
    const done = Promise.resolve().then(run).finally(() => {
      if (running.get(id) === ask) running.delete(id);
      inFlight.delete(ask);
    });
    const ask = { instance, abort, observers, done };
    running.set(id, ask);
    inFlight.add(ask);
    return done;
  }

  async function submitTransient(
    boundRoot: string, input: ReturnType<typeof normalizeInput>, observer?: ChatObserver,
  ): Promise<AppChatTurn> {
    const { key, intent, context, query } = input;
    const parts = input.segments.map((part) => ({ ...part, text: redact(part.text).text }));
    const fingerprint = createHash('sha256').update(JSON.stringify([intent, parts, context, input.cwd])).digest('hex');
    const id = keyFor(key);
    const old = transient.get(id);
    if (old) {
      if (old.fingerprint !== fingerprint) throw new ChatInputError('本轮编号已用于不同的输入。');
      if (old.lookup) return old.lookup;
      if (old.turn.status === 'accepted' && old.engine) return startAsk(boundRoot, old.turn, old.instance, old.engine, old.context, observer);
      if (old.ready) return old.ready;
      return refreshTransient(boundRoot, old);
    }
    if (intent === 'ask') assertNoIncognitoAsk(key);
    if (!key.incognito) {
      const durable = withReadVault(boundRoot, (vault) => vault.sources.getAppTurn(key.conversationId, key.turnId));
      if (durable) throw new ChatInputError('本轮编号已用于不同的输入。');
    }
    const turn: AppChatTurn = {
      ...key, intent, input: turnText(parts), reply: intent === 'capture' ? '本轮仅保留在无痕会话中。' : '',
      status: intent === 'capture' ? 'ready' : 'accepted', extraction: intent === 'lookup' ? 'not_requested' : 'skipped',
      acceptedAt: new Date().toISOString(), usedMemories: [], savedCards: [], hypothesisCards: [], cardRefs: [], offlineMode: false,
    };
    const entry: TransientTurn = { fingerprint, timeZone: deviceTimeZone(), parts, context, query, instance: randomUUID(), turn };
    transient.set(id, entry);
    if (intent === 'capture') {
      notify(observer, { ...key, type: 'turn.accepted', turn });
      return turn;
    }
    if (intent === 'ask') {
      entry.ready = selectEngine(boundRoot, true).then((engine) => {
        if (transient.get(id) !== entry) throw new ChatInputError(INTERRUPTED);
        if (entry.turn.status !== 'accepted') return entry.turn;
        entry.engine = engine;
        notify(observer, { ...key, type: 'turn.accepted', turn });
        return startAsk(boundRoot, turn, entry.instance, engine, context, observer);
      }).catch((err) => {
        if (transient.get(id) === entry && entry.engine === undefined) transient.delete(id);
        throw err;
      }).finally(() => { entry.ready = undefined; });
      return entry.ready;
    }
    const run = async () => {
      const work = (vault: Vault) => lookup(hooks, vault, query ?? '', {
        timeZone: entry.timeZone, referenceDate: new Date(turn.acceptedAt),
        ...key, context, localOnly: !key.incognito && vault.sources.getAppChatSources(key.conversationId).some((s) => s.localOnly),
      });
      let result: Awaited<ReturnType<typeof work>>;
      if (key.incognito) {
        const vault = Vault.openMemoryView(boundRoot);
        try { result = await work(vault); } finally { vault.close(); }
      } else result = await withVault(scopedHooks(boundRoot), work);
      if (transient.get(id) !== entry) throw new ChatInputError('这次对话已结束。');
      entry.memoryRefs = result.usedMemories.map((item) => ({ id: item.id, rev: item.rev ?? 1 }));
      entry.turn = { ...turn, status: 'ready', degraded: result.degraded };
      const completed = { ...entry.turn, ...result };
      notify(observer, { ...key, type: 'answer.ready', turn: completed });
      return completed;
    };
    entry.lookup = run().catch((err) => {
      if (transient.get(id) === entry) transient.delete(id);
      throw err;
    }).finally(() => { entry.lookup = undefined; });
    return entry.lookup;
  }

  function refreshTransient(boundRoot: string, entry: TransientTurn): AppChatTurn {
    const { turn, query, memoryRefs } = entry;
    if (turn.status !== 'ready' || (query === undefined && !memoryRefs?.length)) return turn;
    const usedMemories = memoryRefs?.length
      ? withReadVault(boundRoot, (vault) => visibleReads(vault, memoryRefs, entry.context), turn.incognito)
      : [];
    return { ...turn, usedMemories, reply: query === undefined ? turn.reply : lookupReply(query, usedMemories) };
  }

  async function submitAppTurn(input: AppChatTurnInput, observer?: ChatObserver): Promise<AppChatTurn> {
    const boundRoot = selectedRoot();
    const normalized = normalizeInput(input);
    const { key, intent, context, cwd, segments } = normalized;
    if (key.incognito || intent === 'lookup') return submitTransient(boundRoot, normalized, observer);
    if (transient.has(keyFor(key))) throw new ChatInputError('本轮编号已用于不同的输入。');
    const env = modelEnvironmentForVault(boundRoot);
    const existing = intent === 'ask'
      ? withReadVault(boundRoot, (vault) => vault.sources.getAppTurn(key.conversationId, key.turnId))
      : null;
    const engine = intent === 'ask' ? existing?.engine ?? await selectEngine(boundRoot) : undefined;
    const accepted = await withVault(scopedHooks(boundRoot), (vault) => vault.locked(() => {
      if (transient.has(keyFor(key))) throw new ChatInputError('本轮编号已用于不同的输入。');
      const previous = vault.sources.getAppTurn(key.conversationId, key.turnId);
      const noteRequested = intent === 'capture' && !input.sourceOnly && (input.directNote || !isLlmConfigured(env));
      let durable = vault.sources.acceptAppTurn({
        ...key, intent, segments, engine: previous?.engine ?? engine,
        context, cwd, space: defaultSpaceFor('note', null), extract: !input.sourceOnly,
        receipt: intent === 'capture' ? RECEIVED : undefined,
        directNoteId: previous ? previous.directNoteId : noteRequested ? `note-${randomUUID()}` : undefined,
      });
      if (durable.directNoteId && durable.extractionState === 'pending') {
        try { durable = finishDirectAppNote(vault, durable) ?? durable; } catch { /* The source retains the reserved note for recovery. */ }
      }
      return { durable, turn: snapshot(vault, durable), created: !previous };
    }));
    const { durable, turn } = accepted;
    if (accepted.created || turn.intent === 'capture') notify(observer, { ...key, type: 'turn.accepted', turn });
    if (turn.intent === 'capture') {
      if (turn.extraction === 'pending') wakeArchive();
      return turn;
    }
    if (turn.status !== 'accepted') return turn;
    if (!accepted.created && durable.engine !== 'pi' && running.get(keyFor(key))?.instance !== durable.instance) {
      return persistResult(boundRoot, key, durable.instance, { state: 'interrupted', error: INTERRUPTED }) ?? turn;
    }
    return startAsk(boundRoot, turn, durable.instance, durable.engine ?? 'text', durable.context, observer);
  }

  async function getAppTurn(input: AppChatTurnKey): Promise<AppChatTurn | null> {
    const boundRoot = selectedRoot();
    const key = chatKey(input);
    const entry = transient.get(keyFor(key));
    if (entry) return refreshTransient(boundRoot, entry);
    if (key.incognito) return null;
    return withReadVault(boundRoot, (vault) => {
      const durable = vault.sources.getAppTurn(key.conversationId, key.turnId);
      return durable ? snapshot(vault, durable) : null;
    });
  }

  async function getAppChatHistory(input: Pick<AppChatTurnKey, 'conversationId' | 'incognito'>): Promise<AppChatHistory> {
    const boundRoot = selectedRoot();
    const { conversationId, incognito } = chatKey({ ...input, turnId: 'history' });
    if (incognito) {
      return {
        conversationId, legacyMessages: [],
        turns: [...transient.values()].filter(({ turn }) => turn.incognito && turn.conversationId === conversationId)
          .map((entry) => refreshTransient(boundRoot, entry)),
      };
    }
    return withReadVault(boundRoot, (vault) => {
      const current = vault.sources.listAppTurns(conversationId);
      const ownedSources = new Set(current.map((turn) => turn.sourceId));
      const legacyMessages = vault.sources.getAppChatSources(conversationId)
        .filter((source) => !ownedSources.has(source.id))
        .flatMap((source) => source.turns.map((turn): ChatMessageInput => ({
          role: turn.role === 'assistant' ? 'assistant' : 'user', content: turn.text,
        })));
      return { conversationId, legacyMessages, turns: current.map((turn) => snapshot(vault, turn)) };
    });
  }

  async function listAppChatHistory(): Promise<AppChatSummary[]> {
    return withReadVault(selectedRoot(), (vault) => {
      const native = new Map<string, { title: string; turnCount: number }>();
      for (const turn of vault.sources.listAppTurns()) {
        const existing = native.get(turn.conversationId);
        if (existing) existing.turnCount += 1;
        else native.set(turn.conversationId, { title: turnText(turn.segments).split('\n')[0]?.slice(0, 72) ?? '', turnCount: 1 });
      }
      return vault.sources.listAppChats().map((source) => {
        const conversationId = source.conversation ?? source.id;
        const summary = native.get(conversationId);
        return {
          conversationId, updatedAt: source.updatedAt, title: source.title || summary?.title || conversationId,
          turnCount: summary?.turnCount ?? source.turnCount,
        };
      });
    });
  }

  async function cancelAppTurn(input: AppChatTurnKey): Promise<AppChatTurn | null> {
    const boundRoot = selectedRoot();
    const key = chatKey(input);
    const entry = key.incognito ? transient.get(keyFor(key)) : null;
    const current = !key.incognito
      ? withReadVault(boundRoot, (vault) => vault.sources.getAppTurn(key.conversationId, key.turnId))
      : null;
    const instance = entry?.instance ?? current?.instance;
    if (!instance) return null;
    const turn = persistResult(boundRoot, key, instance, { state: 'cancelled' });
    if (turn?.status === 'cancelled') {
      const active = running.get(keyFor(key));
      if (active?.instance === instance) active.abort.abort();
      if (current?.engine === 'pi' && active?.instance !== instance && claimRuntime(boundRoot)) {
        discardDurableChat(boundRoot, { ...key, instance });
      }
    }
    return turn;
  }

  async function retryAppTurn(input: AppChatTurnKey, observer?: ChatObserver): Promise<AppChatTurn | null> {
    const boundRoot = selectedRoot();
    const key = chatKey(input);
    const active = running.get(keyFor(key));
    if (key.incognito && active && active.instance === transient.get(keyFor(key))?.instance) {
      if (observer) active.observers.add(observer);
      return active.done;
    }
    if (key.incognito) {
      const entry = transient.get(keyFor(key));
      if (!entry || entry.turn.intent !== 'ask') return null;
      if (!['failed', 'interrupted'].includes(entry.turn.status)) return entry.turn;
      assertNoIncognitoAsk(key);
      const accepted: AppChatTurn = { ...entry.turn, status: 'accepted', error: undefined };
      entry.turn = accepted;
      notify(observer, { ...key, type: 'turn.accepted', turn: accepted });
      return startAsk(boundRoot, accepted, entry.instance, entry.engine ?? 'text', entry.context, observer);
    }
    const changed = withReadVault(boundRoot, (vault) => vault.locked(() => {
      const current = vault.sources.getAppTurn(key.conversationId, key.turnId);
      if (!current) return null;
      if (active?.instance === current.instance) return { resumed: current, turn: snapshot(vault, current) };
      if (current.engine === 'pi' && current.answerState === 'accepted' && !claimRuntime(boundRoot)) throw new ChatOwnershipError();
      if (current.engine === 'pi' && ['failed', 'interrupted'].includes(current.answerState)) {
        if (!claimRuntime(boundRoot)) throw new ChatOwnershipError();
        discardDurableChat(boundRoot, { ...key, instance: current.instance });
      }
      const resumed = vault.sources.resumeAppTurnAnswer(key.conversationId, key.turnId, current.instance) ?? current;
      return { resumed, turn: snapshot(vault, resumed) };
    }));
    if (!changed) return null;
    if (changed.turn.status !== 'accepted') return changed.turn;
    notify(observer, { ...key, type: 'turn.accepted', turn: changed.turn });
    return startAsk(boundRoot, changed.turn, changed.resumed.instance, changed.resumed.engine ?? 'text', changed.resumed.context, observer);
  }

  async function retryAppTurnExtraction(input: Omit<AppChatTurnKey, 'incognito'> & { operation?: 'retry' | 'cancel' }) {
    const key = chatKey(input);
    if (key.incognito) return null;
    const turn = await withVault(scopedHooks(selectedRoot()), (vault) => {
      const changed = retryChatExtraction(vault, key.conversationId, key.turnId, input.operation);
      return changed ? snapshot(vault, changed) : null;
    });
    if (turn?.extraction === 'pending') wakeArchive();
    return turn;
  }

  async function recoverAppChat(observer?: ChatObserver): Promise<void> {
    const boundRoot = selectedRoot();
    const { pending, changes } = withReadVault(boundRoot, (vault) => {
      const all = vault.sources.listAppTurns();
      const mayRecover = !hooks.enableDurableChat || claimRuntime(boundRoot);
      if (releaseDurable && !inFlight.size) reconcileDurableChat(boundRoot, all);
      const pending: AppTurn[] = [];
      const changes: AppChatTurn[] = [];
      for (const turn of all) {
        if (turn.directNoteId && turn.extractionState === 'pending') {
          try {
            const completed = finishDirectAppNote(vault, turn);
            if (completed) changes.push(snapshot(vault, completed));
          } catch { /* The archive worker can reconcile the note separately. */ }
        } else if (mayRecover && turn.answerState === 'accepted'
          && running.get(keyFor({ ...turn, incognito: false }))?.instance !== turn.instance) {
          if (turn.engine === 'pi' && releaseDurable) pending.push(turn);
          else if (turn.engine !== 'pi') {
            const interrupted = vault.sources.sealAppTurnAnswer(turn.conversationId, turn.turnId, {
              state: 'interrupted', error: INTERRUPTED,
            }, turn.instance);
            if (interrupted) changes.push(snapshot(vault, interrupted));
          }
        }
      }
      return { pending, changes };
    });
    for (const turn of changes) notify(observer, { ...chatKey(turn), type: 'answer.ready', turn });
    for (const turn of pending) {
      const accepted = withReadVault(boundRoot, (vault) => snapshot(vault, turn));
      notify(observer, { ...chatKey(accepted), type: 'turn.accepted', turn: accepted });
      void startAsk(boundRoot, accepted, turn.instance, 'pi', turn.context, observer).catch(() => {});
    }
    wakeArchive();
  }

  function discardIncognitoChat(conversationId: string): void {
    for (const [id, entry] of transient) {
      if (entry.turn.incognito && entry.turn.conversationId === conversationId) {
        transient.delete(id);
        running.get(id)?.abort.abort();
      }
    }
  }

  async function disposeAppChat(): Promise<void> {
    disposed = true;
    transient.clear();
    const active = [...inFlight];
    for (const run of active) run.abort.abort();
    await Promise.allSettled(active.map((run) => run.done));
    releaseDurable?.();
    releaseDurable = null;
  }

  return { submitAppTurn, getAppTurn, getAppChatHistory, listAppChatHistory, cancelAppTurn, retryAppTurn,
    retryAppTurnExtraction, recoverAppChat, discardIncognitoChat, disposeAppChat };
}
