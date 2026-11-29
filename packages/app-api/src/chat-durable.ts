import { randomUUID } from 'node:crypto';
import {
  DATA_NOTICE, deliver, embedConfigFromEnv, embedderFromEnv, estimateTokens, isLlmLocal, isLocalEndpoint,
  modelEnvironmentForVault, recall, redact, renderItem, sanitizeQuery, timeline, Vault, type ChatMessage,
} from '@zhiwo/core';
import { supportsPiRuntime } from '@zhiwo/pi-runtime/host';
import type { Conversation, Harness, Message } from '@zhiwo/pi-runtime';
import {
  currentOwner, digest, discardDurableChat, DurableChatError, DurableProgress, invalidCheckpoint,
  isMemoryRef, MAX_OUTPUT_TOKENS, type DurableIdentity, type DurableMemoryRef,
} from './chat-durable-state.js';
import { PI_MODEL, THINKING_TOOL_ERROR, piProviderFingerprint, supportsPiProvider } from './pi-model.js';

export { claimDurableChat, discardDurableChat, DurableChatError, reconcileDurableChat } from './chat-durable-state.js';

const INSTRUCTIONS = [
  '你是知我 Zhiwo 的助手。用用户使用的语言简洁回答。不能编造用户的个人事实。',
  '只在当前问题需要个人资料时使用 recall。问题涉及历史时间或变化时可以使用 timeline。',
  '仅需改写、翻译或回答常识时，直接利用给出的内容回答。引用记忆请使用工具提供的 [id@rev]，缺乏资料时说明。',
].join('\n');
const MAX_QUERY_CHARS = 300;
const QUERY_TOOL_SCHEMA = {
  type: 'object',
  properties: { query: { type: 'string', minLength: 1, maxLength: MAX_QUERY_CHARS } },
  required: ['query'],
  additionalProperties: false,
};
const TOOL_DESCRIPTIONS = {
  recall: '按主题查询知我保存的个人记忆。query 为与当前问题相关的简短查询词。',
  timeline: '按时间查找仍有效的个人记忆。仅在问题涉及何时发生、先后顺序或变化时使用。',
};
type MemoryTool = keyof typeof TOOL_DESCRIPTIONS;
const MAX_TOOL_RECORDS = 8;
const REQUEST_MEMORY_TOKENS = 2400;
const MODEL_REQUEST_TIMEOUT_MS = 45_000;

interface PreparedTurn {
  messages: ChatMessage[];
  timeZone?: string;
  referenceDate?: Date;
  localOnly: boolean;
  embeddingsLocalOnly?: boolean;
  context?: string;
  checkpointExpected?: boolean;
}

interface RequestContext {
  history: string;
  model: string;
  localOnly: boolean;
  context?: string;
  deliveries: { tool: MemoryTool; toolCallId: string; references: DurableMemoryRef[] }[];
}

interface DurableChatOptions extends DurableIdentity {
  root: string;
  incognito: boolean;
  context?: string;
  env?: () => NodeJS.ProcessEnv;
  fetchImpl?: typeof fetch;
  signal: AbortSignal;
  isCancelled?: () => boolean;
  onDelta: (delta: string, reset?: boolean) => void;
  prepareRequest: (handoff?: { allowLocalOnly: boolean }) => PreparedTurn;
  onCheckpoint?: () => boolean;
  onReady: (result: { reply: string; usedMemories: { id: string; rev: number }[]; sentToCloud: boolean }) => boolean | Promise<boolean>;
}

export async function supportsDurableChat(env: NodeJS.ProcessEnv = process.env): Promise<boolean> {
  if (!supportsPiRuntime() || !supportsPiProvider(env)) return false;
  try {
    await import('@zhiwo/pi-runtime');
    return true;
  } catch {
    return false;
  }
}

function cleanMessages(messages: ChatMessage[]): ChatMessage[] {
  return messages.filter((message) => message.role !== 'system').map(({ role, content }) => ({ role, content: redact(content).text }));
}

function asModelMessage({ role, content }: ChatMessage): Message {
  if (role !== 'assistant') return { role: 'user', content, timestamp: 0 };
  const zero = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 };
  return {
    role, content: [{ type: 'text', text: content }], timestamp: 0, stopReason: 'stop',
    api: PI_MODEL.api, provider: PI_MODEL.provider, model: PI_MODEL.id,
    usage: { ...zero, totalTokens: 0, cost: zero },
  };
}

function referencesIn(message: Extract<Message, { role: 'toolResult' }>): DurableMemoryRef[] {
  if (message.isError || (message.toolName !== 'recall' && message.toolName !== 'timeline')) return [];
  const details = message.details;
  if (!details || typeof details !== 'object' || !('references' in details) || !Array.isArray(details.references)) return [];
  return details.references.slice(0, MAX_TOOL_RECORDS).filter(isMemoryRef);
}

function isEmbeddingDegraded(message: Extract<Message, { role: 'toolResult' }>): boolean {
  const details = message.details;
  return Boolean(details && typeof details === 'object' && 'embeddingDegraded' in details && details.embeddingDegraded === true);
}

function errorForSettlement(reason: string, detail: unknown): DurableChatError {
  if (detail === THINKING_TOOL_ERROR) {
    return new DurableChatError('模型随工具调用返回了推理内容，当前模式无法回传。可用「? 关键词」直接查记忆，或切换模型后重试。');
  }
  if (/^LLM request failed \(HTTP (401|403)\)$/.test(typeof detail === 'string' ? detail : '')) {
    return new DurableChatError('模型鉴权失败。请检查模型设置。');
  }
  if (reason === 'interrupted' || reason === 'restart_limit') return new DurableChatError('问答已中断。可以从已保存的问题重试。', 'interrupted');
  if (reason === 'turn_limit') return new DurableChatError('问答的记忆工具调用已达上限。');
  if (reason === 'no_model') return new DurableChatError('这轮问答的模型已不可用。请检查模型设置。', 'interrupted');
  return new DurableChatError('模型未返回完整答复。请重试。');
}

export async function runDurableChat(opts: DurableChatOptions): Promise<void> {
  if (opts.signal.aborted) return;
  if (!supportsPiRuntime()) throw new DurableChatError('当前桌面运行时无法恢复这轮问答。', 'interrupted');
  const stillOwned = opts.incognito ? () => true : currentOwner(opts.root);
  if (!stillOwned()) return;

  const pi = await import('@zhiwo/pi-runtime');
  const { createPiProvider } = await import('./pi-provider.js');
  const background = pi.BACKGROUND_CONTEXT;
  const optsEnv = opts.env ?? (() => modelEnvironmentForVault(opts.root));
  let vault: Vault | undefined;
  function memoryVault(): Vault {
    if (!vault) {
      vault = opts.incognito ? Vault.openMemoryView(opts.root) : Vault.open(opts.root);
      vault.syncTtlMs = 1000;
    }
    return vault;
  }

  const attempt = randomUUID();
  const halted = new AbortController();
  const ongoing = AbortSignal.any([halted.signal, opts.signal]);
  const context = pi.withAbortSignal(ongoing, background);
  const first = checkedTurn({ allowLocalOnly: true });
  const progress = new DurableProgress(opts.root, opts, opts.incognito, first.checkpointExpected);
  let failure: DurableChatError | undefined;
  let request: RequestContext | undefined;
  let conversation: Conversation | undefined;
  let harness: Harness | undefined;
  let cleaned = false;
  let expired: ReturnType<typeof setTimeout> | undefined;
  const cancelled = opts.isCancelled ? setInterval(() => {
    try { if (opts.isCancelled?.()) halted.abort(); } catch { /* the next source reread will gate the request */ }
  }, 750) : undefined;
  cancelled?.unref();

  function stop(reason: unknown): never {
    failure = reason instanceof DurableChatError ? reason : new DurableChatError('这轮问答的来源已变化。', 'interrupted');
    halted.abort();
    throw failure;
  }

  function checkedTurn(handoff?: { allowLocalOnly: boolean }): PreparedTurn {
    ongoing.throwIfAborted();
    if (!stillOwned()) throw new DurableChatError('问答服务已切换。', 'interrupted');
    const turn = opts.prepareRequest(handoff);
    const messages = cleanMessages(turn.messages);
    if (!messages.at(-1)?.content.trim() || messages.at(-1)?.role !== 'user') {
      throw new DurableChatError('找不到这轮已保存的问题。', 'interrupted');
    }
    return { ...turn, messages, context: turn.context ?? opts.context };
  }

  function resolveReferences(refs: readonly DurableMemoryRef[], scope: string | undefined, budgetTokens: number) {
    if (!refs.length) return { records: [], tokens: 0 };
    const v = memoryVault();
    const now = new Date();
    const rendered = new Map<string, { ref: DurableMemoryRef; text: string }>();
    const hits = refs.flatMap((ref) => {
      const hit = v.getCurrent(ref.id);
      if (!hit || (hit.item.rev ?? 1) !== ref.rev) return [];
      const text = redact(renderItem(hit.item, { now })).text;
      if (digest(text) !== ref.digest) return [];
      rendered.set(ref.id, { ref, text: `${text} [${ref.id}@${ref.rev}]` });
      return [{ ...hit, score: 0 }];
    });
    const selected = deliver(v, v.policy('app'), hits, {
      tool: 'recall', receipt: false, context: scope, now, budgetTokens,
      recordCost: (item) => estimateTokens(rendered.get(item.id)!.text),
    });
    return { records: selected.items.map((item) => rendered.get(item.id)!), tokens: selected.tokens };
  }

  function assertPriorReferences(scope?: string): void {
    const used = progress.snapshot.usedMemories;
    if (resolveReferences(used, scope, Infinity).records.length !== used.length) {
      throw new DurableChatError('本轮已使用的记忆版本或读取权限有变化。可以从已保存的问题重试。', 'interrupted');
    }
  }

  function toolEmbedder(tool: MemoryTool, query: string, turn: PreparedTurn, toolSignal?: AbortSignal) {
    if (opts.incognito) return null;
    const env = optsEnv();
    const config = embedConfigFromEnv(env);
    if (!config) return null;
    const address = `${config.baseUrl}/embeddings`;
    try {
      const url = new URL(address);
      if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.search || url.hash) return null;
    } catch { return null; }
    const local = isLocalEndpoint(address);
    if ((turn.localOnly || turn.embeddingsLocalOnly) && !local) return null;
    const expectedQuery = tool === 'recall' ? sanitizeQuery(query).query : query;
    let started = false;
    return embedderFromEnv(env, (input, init) => {
      const blocked = () => new Error('本轮只能使用关键词检索。');
      if (started || input !== address || typeof init?.body !== 'string') throw blocked();
      const body = JSON.parse(init.body) as { input?: unknown };
      if (!Array.isArray(body.input) || body.input.length !== 1 || body.input[0] !== expectedQuery) throw blocked();
      const live = checkedTurn();
      if ((live.localOnly || live.embeddingsLocalOnly) && !local) throw blocked();
      if (turn.context !== live.context) throw blocked();
      const latestEnv = optsEnv();
      const latest = embedConfigFromEnv(latestEnv);
      if (!latest || latest.baseUrl !== config.baseUrl || latest.model !== config.model || latest.dimensions !== config.dimensions) throw blocked();
      const model = piProviderFingerprint(latestEnv);
      if (!model) throw blocked();
      progress.checkIdentity(model, digest(JSON.stringify(live.messages)));
      progress.checkDeadline();
      assertPriorReferences(live.context);
      const signal = AbortSignal.any([ongoing, ...(toolSignal ? [toolSignal] : []), ...(init.signal ? [init.signal] : [])]);
      signal.throwIfAborted();
      started = true;
      if (!local) progress.noteCloudEmbedding();
      return (opts.fetchImpl ?? fetch)(input, { ...init, signal, redirect: 'error' });
    });
  }

  function requestContext(messages: readonly Message[]): readonly Message[] {
    try {
      const turn = checkedTurn();
      const env = optsEnv();
      const model = piProviderFingerprint(env);
      if (!model) throw new DurableChatError('这轮问答的模型已不可用。请检查模型设置。', 'interrupted');
      if (turn.localOnly && !isLlmLocal(env)) throw new DurableChatError('这轮问答仅允许使用本机模型。', 'interrupted');
      const history = digest(JSON.stringify(turn.messages));
      progress.checkDeadline();
      progress.checkIdentity(model, history);
      assertPriorReferences(turn.context);
      const index = messages.findIndex((message) => message.role === 'user');
      if (index < 0) throw invalidCheckpoint();

      const deliveries: RequestContext['deliveries'] = [];
      let remainingTokens = REQUEST_MEMORY_TOKENS;
      const prepared = messages.map((message, position): Message => {
        if (position === index) return asModelMessage(turn.messages.at(-1)!);
        if (message.role === 'assistant') {
          return {
            ...message,
            content: message.content.filter((block) => block.type === 'toolCall' || (block.type === 'text' && block.textSignature)),
          };
        }
        if (message.role !== 'toolResult') return message;
        const { records, tokens } = resolveReferences(referencesIn(message), turn.context, remainingTokens);
        remainingTokens -= tokens;
        let text = records.length ? `${DATA_NOTICE}\n${records.map((record) => record.text).join('\n')}`
          : '没有找到本轮可以交付的相关记忆。';
        if (isEmbeddingDegraded(message)) text += '\n向量检索不可用。这次使用了关键词检索。';
        if (records.length && (message.toolName === 'recall' || message.toolName === 'timeline')) {
          deliveries.push({ tool: message.toolName, toolCallId: message.toolCallId, references: records.map((record) => record.ref) });
        }
        return { ...message, details: undefined, content: [{ type: 'text', text }] };
      });
      request = { history, model, localOnly: turn.localOnly, context: turn.context, deliveries };
      const beforeUser = prepared.slice(0, index);
      if (turn.context) beforeUser.push({
        role: 'system', content: '', sections: { situation: `本轮场合：${redact(turn.context).text}` }, timestamp: 0,
      });
      return [...beforeUser, ...turn.messages.slice(0, -1).map(asModelMessage), ...prepared.slice(index)];
    } catch (err) { return stop(err); }
  }

  const fetchImpl: typeof fetch = (input, init) => {
    try {
      const pending = request;
      request = undefined;
      if (!pending) throw invalidCheckpoint();
      const turn = checkedTurn();
      const env = optsEnv();
      const local = isLlmLocal(env);
      if ((turn.localOnly || pending.localOnly) && !local) throw new DurableChatError('这轮问答仅允许使用本机模型。', 'interrupted');
      if (pending.model !== piProviderFingerprint(env) || pending.history !== digest(JSON.stringify(turn.messages)) || pending.context !== turn.context) {
        throw new DurableChatError('本轮可用的模型或对话已变化。可以从已保存的问题重试。', 'interrupted');
      }
      assertPriorReferences(turn.context);
      const refs = pending.deliveries.flatMap((delivery) => delivery.references);
      const unique = [...new Map(refs.map((ref) => [ref.id, ref])).values()];
      if (resolveReferences(unique, turn.context, Infinity).records.length !== unique.length) {
        throw new DurableChatError('本轮的记忆读取权限已变化。可以从已保存的问题重试。', 'interrupted');
      }
      const tokens = typeof init?.body === 'string' ? estimateTokens(init.body) : 0;
      const requestNumber = progress.countRequest({
        model: pending.model, history: pending.history, tokens, cloud: !local, references: unique,
      });
      try { opts.onDelta('', true); } catch { /* the renderer can reconnect during a request */ }
      const response = (opts.fetchImpl ?? fetch)(input, init);
      if (!opts.incognito) {
        for (const delivery of pending.deliveries) {
          memoryVault().receipt({
            client: 'app', tool: delivery.tool,
            ids: delivery.references.map(({ id }) => id),
            versions: delivery.references.map(({ id, rev }) => `${id}@${rev}`),
            appChat: { conversationId: opts.conversationId, turnId: opts.turnId, attempt, request: requestNumber, toolCallId: delivery.toolCallId },
          });
        }
      }
      return response;
    } catch (err) { return stop(err); }
  };

  const registry = pi.createRegistry();
  registry.install(pi.defineExtension({
    name: 'zhiwo',
    hooks: [pi.hook(pi.GenerationTask, { beforeRequest: ({ messages }) => ({ messages: requestContext(messages) }) })],
    tools: (['recall', 'timeline'] as const).map((tool) => pi.defineTool({
      name: tool,
      description: TOOL_DESCRIPTIONS[tool],
      parameters: QUERY_TOOL_SCHEMA,
      callers: ['model'],
      replay: 'safe',
      executionMode: 'sequential',
      execute: async (args, _api, toolContext) => {
        const input = args as { query?: unknown } | null;
        const query = typeof input?.query === 'string' ? redact(input.query).text.trim() : '';
        if (!query || query.length > MAX_QUERY_CHARS) return { isError: true, output: [{ type: 'text', text: '查询必须包含简短的关键词。' }] };
        let turn: PreparedTurn;
        try {
          turn = checkedTurn();
          progress.countTool();
        } catch (err) { return stop(err); }
        const v = memoryVault();
        const now = new Date();
        try {
          const options = {
            timeZone: turn.timeZone, referenceDate: turn.referenceDate,
            context: turn.context, receipt: false, limit: MAX_TOOL_RECORDS,
            embedder: toolEmbedder(tool, query, turn, toolContext.abortSignal), cachedVectorsOnly: true, budgetTokens: 1400,
          };
          const result = tool === 'recall'
            ? await recall(v, v.policy('app'), query, options)
            : await timeline(v, v.policy('app'), query, { ...options, currentOnly: true });
          ongoing.throwIfAborted();
          const references = result.items.slice(0, MAX_TOOL_RECORDS).map((item) => ({
            id: item.id, rev: item.rev ?? 1, digest: digest(redact(renderItem(item, { now })).text),
          })).filter(isMemoryRef);
          return { details: { references, embeddingDegraded: Boolean(result.degraded) }, output: [{ type: 'text', text: '已完成本轮记忆查询。' }] };
        } catch {
          return { isError: true, output: [{ type: 'text', text: '本轮记忆查询无法完成。' }] };
        }
      },
    })),
  }));

  try {
    const storage = progress.database ? await pi.openNodeSqliteStorage(progress.database) : new pi.MemoryStorage();
    try {
      harness = await pi.Harness.open(storage, {
        registry,
        models: () => {
          const models = pi.createModels();
          const provider = createPiProvider(optsEnv(), {
            fetchImpl, currentEnv: optsEnv, maxTokens: MAX_OUTPUT_TOKENS, timeoutMs: MODEL_REQUEST_TIMEOUT_MS,
            onPreview: (delta) => { if (!ongoing.aborted && stillOwned()) opts.onDelta(delta); },
          });
          if (provider) models.setProvider({
            id: PI_MODEL.provider, name: PI_MODEL.name, baseUrl: PI_MODEL.baseUrl,
            getModels: () => [provider.model], auth: { apiKey: { name: 'Zhiwo', resolve: async () => ({ auth: {} }) } },
            stream: provider.streamFn, streamSimple: provider.streamFn,
          });
          return models;
        },
        settings: {
          stream: { maxRetries: 0, cacheRetention: 'none' },
          retry: { enabled: true, maxRetries: 2, baseDelayMs: 250, maxAgentDelayMs: 1500 },
          compaction: { enabled: false },
          toolExecution: 'sequential',
          afterFailedRun: 'withdraw',
        },
      }, background);
    } catch (error) {
      await storage.close(background);
      throw error;
    }

    conversation = await harness.root(context, {
      agent: { model: { provider: PI_MODEL.provider, modelId: PI_MODEL.id }, thinkingLevel: 'off', instructions: INSTRUCTIONS },
    });
    if (!opts.incognito && !first.checkpointExpected && opts.onCheckpoint && !opts.onCheckpoint()) {
      throw new DurableChatError('这轮问答的来源已变化。', 'interrupted');
    }
    const current = conversation;
    const previous = await current.commit((tx) => tx.submissionByRequest(current.id, opts.turnId), context);
    if (progress.snapshot.submission !== undefined && previous?.id !== progress.snapshot.submission) throw invalidCheckpoint();
    if (!previous && progress.snapshot.requests > 0) throw invalidCheckpoint();

    let settled;
    if (previous?.status === 'done' || previous?.status === 'unanswered') {
      settled = previous;
    } else {
      progress.checkDeadline();
      expired = setTimeout(() => {
        failure = new DurableChatError('问答超出总时限。');
        halted.abort();
      }, Math.max(0, progress.snapshot.deadline - Date.now()));
      expired.unref();
      const submission = previous ? await harness.submission(previous.id, context)
        : await conversation.submit({ type: 'input', content: first.messages.at(-1)!.content, requestId: opts.turnId }, context);
      if (!submission) throw invalidCheckpoint();
      progress.bindSubmission(submission.id);
      harness.resume();
      settled = await submission.wait(context);
      clearTimeout(expired);
    }
    if (settled.status !== 'done') throw errorForSettlement(settled.reason, settled.detail);
    const answerId = settled.answer;
    if (answerId === undefined) throw invalidCheckpoint();
    const entry = await conversation.commit((tx) => tx.entry(answerId), context);
    const answer = entry?.model?.[0];
    if (!entry || !pi.AssistantEntry.is(entry) || answer?.role !== 'assistant') throw invalidCheckpoint();
    const reply = redact(answer.content.flatMap((block) => block.type === 'text' ? [block.text] : []).join('')).text.trim();
    if (answer.stopReason !== 'stop' || !reply) throw new DurableChatError('模型未返回完整答复。请重试。');
    const snapshot = progress.snapshot;
    const last = checkedTurn({ allowLocalOnly: !snapshot.sentToCloud });
    if (snapshot.model) progress.checkIdentity(snapshot.model, digest(JSON.stringify(last.messages)));
    const sentToCloud = snapshot.sentToCloud || Boolean(snapshot.embeddedInCloud);
    if ((last.localOnly && sentToCloud) || (last.embeddingsLocalOnly && snapshot.embeddedInCloud)) {
      throw new DurableChatError('这轮问答的模型发送权限已变化。', 'interrupted');
    }
    assertPriorReferences(last.context);
    // Only the caller can acknowledge a terminal source write; preserve the ready Pi result when it fails.
    try {
      cleaned = await opts.onReady({ reply, usedMemories: snapshot.usedMemories.map(({ id, rev }) => ({ id, rev })), sentToCloud });
    } catch {
      throw new HandoffPendingError();
    }
  } catch (err) {
    let wasCancelled = false;
    try { wasCancelled = opts.isCancelled?.() === true; } catch { /* no definitive cancellation */ }
    if (wasCancelled) {
      cleaned = true;
      await conversation?.abort(background).catch(() => {});
    } else if (!opts.signal.aborted) {
      if (failure) throw failure;
      if (err instanceof HandoffPendingError || err instanceof DurableChatError) throw err;
      if (progress.database) throw invalidCheckpoint();
      throw new DurableChatError('本轮问答无法完成。请重试。');
    }
  } finally {
    clearTimeout(expired);
    clearInterval(cancelled);
    try {
      await harness?.close(background);
      if (cleaned && !opts.incognito && stillOwned()) discardDurableChat(opts.root, opts);
    } finally {
      vault?.close();
    }
  }
}

class HandoffPendingError extends Error {
  constructor() { super('回答已经生成。保存暂未完成，重新连接后将继续。'); }
}
