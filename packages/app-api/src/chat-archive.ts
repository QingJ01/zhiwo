import { createHash, randomUUID } from 'node:crypto';
import { mkdirSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import {
  LlmNotConfiguredError, Vault, appExtractionAllowed, appExtractionOperationId, appExtractionPlanDirectory, appExtractionPlanPath,
  applyPreparedExtraction, atomicWrite, cancelPreparedExtraction, checkExtractionModelRecords, completeJSON, deliver, deviceTimeZone,
  isLlmConfigured, isLlmLocal, isLocalEndpoint,
  isPreparedExtraction, modelEnvironmentForVault, permissionsOf, policyCoversSpace, prepareExtraction, preparedExtractionOutcomes,
  recordDigest, redact, renderForExtraction, statePath, tryLock,
  type AppTurn, type AppTurnCardRef, type ClientPolicy, type ExpectedRecord, type ExtractOptions, type ExtractOutcome,
  type PreparedExtraction,
} from '@zhiwo/core';
import { finishDirectAppNote } from './chat-direct-note.js';

export interface ChatArchiveUpdate {
  conversationId: string;
  turnId: string;
}

interface ArchiveWorkerOptions {
  fetchImpl?: typeof fetch;
  onUpdate?: (update: ChatArchiveUpdate) => void;
}

interface Checkpoint {
  slot: number;
  card?: AppTurnCardRef;
  review?: true;
}

interface Manifest {
  plan: PreparedExtraction;
  usedCloud: boolean;
  space: string;
  answerRecords: ExpectedRecord[];
  checkpoints: Checkpoint[];
}

const ARCHIVE_VERSION = 'app-turn-v3';
const LOCK_RETRY_MS = 1_000;
const WORKER_RETRY_MS = 3_000;
const RETRY_DELAYS_MS = [1_000, 5_000];
const WORK_STATES = new Set(['pending', 'running', 'failed', 'blocked']);

const SOURCE_CLOSED = '来源已关闭归档或改为私密。';
const APP_FORBIDDEN = '当前应用权限不允许归档此空间。';
const NO_MODEL = '归档需要配置语言模型。';
const NO_LOCAL_MODEL = '这条来源仅允许使用本地模型。';
const SETTINGS_CHANGED = '归档期间权限或模型设置已变化，请重试。';
const NEEDS_REVIEW = '部分候选的目标记录已变化，需要复核。';
const ANSWER_RECORDS_CHANGED = '问答引用的记忆已变化，重试时只使用原话。';
const PLAN_ANSWER_CHANGED = '问答引用的记忆已变化，已准备的归档需要复核。';

class ArchiveIssue extends Error {
  constructor(message: string, readonly state: 'failed' | 'blocked' = 'blocked', readonly retry = false) {
    super(message);
  }
}

function extractionPolicy(vault: Vault, turn: AppTurn): ClientPolicy {
  let policy: ClientPolicy;
  try { policy = vault.policy('app'); } catch { throw new ArchiveIssue('读取应用权限失败，请检查资料库设置。'); }
  if (!policy.write || !policyCoversSpace(policy, turn.space)) throw new ArchiveIssue(APP_FORBIDDEN);
  return policy;
}

function updateTurn(
  vault: Vault,
  turn: AppTurn,
  update: Parameters<Vault['sources']['updateAppTurnExtraction']>[3],
): AppTurn | null {
  return vault.sources.updateAppTurnExtraction(turn.conversationId, turn.turnId, {
    sourceGeneration: turn.sourceGeneration,
    digest: turn.digest,
    state: turn.extractionState,
    attempt: turn.extractionAttempt,
  }, update);
}

function clearPlan(vault: Vault, turn: AppTurn): void {
  try { rmSync(appExtractionPlanPath(vault.root, turn), { force: true }); } catch {
    // The persisted source state wins. A later scan can remove the residue.
  }
}

export function retryChatExtraction(
  vault: Vault,
  conversationId: string,
  turnId: string,
  operation: 'retry' | 'cancel' = 'retry',
): AppTurn | null {
  return vault.locked(() => {
    const turn = vault.sources.getAppTurn(conversationId, turnId);
    if (!turn || !WORK_STATES.has(turn.extractionState)) return turn;
    if (operation === 'cancel' || !appExtractionAllowed(turn)) {
      return updateTurn(vault, turn, {
        state: 'canceled', error: operation === 'cancel' ? undefined : SOURCE_CLOSED, cards: checkpointedCards(vault, turn),
      });
    }
    if (turn.extractionState === 'pending' || turn.extractionState === 'running') return turn;
    return updateTurn(vault, turn, { state: 'pending', attempts: 0 });
  });
}

function checksum(text: string): string {
  return createHash('sha256').update(text).digest('hex');
}

function writeManifest(vault: Vault, path: string, manifest: Manifest): void {
  const text = JSON.stringify(manifest);
  mkdirSync(appExtractionPlanDirectory(vault.root), { recursive: true, mode: 0o700 });
  atomicWrite(path, `---\nversion: 1\nsha256: ${checksum(text)}\n---\n\n${text}\n`, 0o600);
}

function readManifest(path: string, operationId: string): Manifest | null {
  let text: string;
  try { text = readFileSync(path, 'utf8'); } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
    throw error;
  }
  try {
    const match = /^---\nversion: 1\nsha256: ([a-f0-9]{64})\n---\n\n(.*)\n$/s.exec(text);
    if (!match || match[1] !== checksum(match[2]!)) throw new Error();
    const manifest = JSON.parse(match[2]!) as Manifest;
    if (typeof manifest.usedCloud !== 'boolean' || typeof manifest.space !== 'string' || !isPreparedExtraction(manifest.plan)
      || manifest.plan.operationId !== operationId || !Array.isArray(manifest.checkpoints)
      || !Array.isArray(manifest.answerRecords) || manifest.answerRecords.some((ref) =>
        !ref || typeof ref.id !== 'string' || !ref.id || !Number.isSafeInteger(ref.rev) || ref.rev < 1
        || typeof ref.digest !== 'string' || !/^[a-f0-9]{64}$/.test(ref.digest))) throw new Error();
    const slots = new Set<number>();
    for (const checkpoint of manifest.checkpoints) {
      const { slot, review, card } = checkpoint;
      if (!Number.isInteger(slot) || slot < 0 || slot >= manifest.plan.candidates.length || slots.has(slot)
        || (review !== undefined && review !== true)
        || (card !== undefined && (!card || typeof card.id !== 'string' || typeof card.action !== 'string'
          || !Number.isInteger(card.rev) || card.rev < 1))) throw new Error();
      slots.add(slot);
    }
    return manifest;
  } catch {
    // A corrupt plan can have already applied an effect. Regenerating it would reuse operation slots.
    throw new ArchiveIssue('归档清单无法读取，需要复核。');
  }
}

function cardsFrom(manifest: Manifest): AppTurnCardRef[] {
  return [...manifest.checkpoints].sort((a, b) => a.slot - b.slot).flatMap(({ card }) => card ? [card] : []);
}

function checkpointedCards(vault: Vault, turn: AppTurn): AppTurnCardRef[] | undefined {
  let manifest: Manifest | null;
  try {
    manifest = readManifest(appExtractionPlanPath(vault.root, turn), appExtractionOperationId(turn));
  } catch { return undefined; }
  if (!manifest) return undefined;
  const completed = new Set(manifest.checkpoints.map(({ slot }) => slot));
  try {
    for (const { index, outcome } of preparedExtractionOutcomes(vault, manifest.plan)) {
      if (!completed.has(index)) manifest.checkpoints.push(checkpointFor(outcome, index));
    }
  } catch { /* checkpointed effects are available even if a record cannot be read */ }
  return cardsFrom(manifest);
}

function discardManifest(vault: Vault, path: string, operationId: string): void {
  try {
    let manifest: Manifest | null = null;
    try { manifest = readManifest(path, operationId); } catch (error) {
      if (!(error instanceof ArchiveIssue)) throw error;
    }
    if (manifest) cancelPreparedExtraction(vault, manifest.plan);
    rmSync(path, { force: true });
  } catch { /* keep the cleanup state for the next scan */ }
}

function cleanOrphanPlans(vault: Vault, turns: AppTurn[]): void {
  const dir = appExtractionPlanDirectory(vault.root);
  let files: string[];
  try { files = readdirSync(dir); } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return;
    throw error;
  }
  const keep = new Set(turns.filter((turn) => WORK_STATES.has(turn.extractionState) && appExtractionAllowed(turn))
    .map((turn) => basename(appExtractionPlanPath(vault.root, turn))));
  for (const name of files) {
    const matched = /^([a-f0-9]{64})\.md(\.\d+\.tmp)?$/.exec(name);
    if (!matched || keep.has(name)) continue;
    const path = join(dir, name);
    vault.locked(() => {
      if (!matched[2]) discardManifest(vault, path, matched[1]!);
      else {
        try { rmSync(path, { force: true }); } catch { /* retry at next startup */ }
      }
    });
  }
}

function pickTurn(turns: AppTurn[]): { turn?: AppTurn; delay: number | null } {
  const ordered = turns.sort((a, b) => a.sequence - b.sequence || a.acceptedAt.localeCompare(b.acceptedAt));
  const heads = new Map<string, AppTurn>();
  for (const turn of ordered) {
    if (WORK_STATES.has(turn.extractionState) && !appExtractionAllowed(turn)) return { turn, delay: null };
    if (turn.directNoteId && turn.extractionState === 'pending') return { turn, delay: null };
    if (!heads.has(turn.conversationId) && (
      WORK_STATES.has(turn.extractionState) || (turn.answerState === 'accepted' && appExtractionAllowed(turn))
    )) heads.set(turn.conversationId, turn);
  }
  const now = Date.now();
  let delay: number | null = null;
  const eligible = [...heads.values()].sort((a, b) => a.acceptedAt.localeCompare(b.acceptedAt));
  for (const turn of eligible) {
    if (turn.directNoteId && turn.extractionState !== 'pending') continue;
    if (turn.extractionState === 'pending' || turn.extractionState === 'running') return { turn, delay };
    if (turn.extractionState !== 'failed' || !turn.extractionRetryAt) continue;
    const wait = Date.parse(turn.extractionRetryAt) - now;
    if (wait <= 0) return { turn, delay };
    if (Number.isFinite(wait)) delay = Math.min(delay ?? wait, wait);
  }
  return { delay };
}

function sameClaim(a: AppTurn, b: AppTurn): boolean {
  return a.sourceId === b.sourceId && a.sourceGeneration === b.sourceGeneration && a.digest === b.digest
    && a.extractionState === b.extractionState && a.extractionAttempt === b.extractionAttempt;
}

function requireClaim(vault: Vault, turn: AppTurn): AppTurn {
  const current = vault.sources.getAppTurn(turn.conversationId, turn.turnId);
  if (!current || !sameClaim(turn, current)) throw new ArchiveIssue('归档轮次已变化。');
  if (!appExtractionAllowed(current)) throw new ArchiveIssue(SOURCE_CLOSED);
  return current;
}

function authorizedAnswerRecords(vault: Vault, turn: AppTurn, policy: ClientPolicy): ExpectedRecord[] | null {
  if (!turn.answer) return null;
  const hits = turn.usedMemories.flatMap((ref) => {
    const hit = vault.getCurrent(ref.id);
    if (!hit || (hit.item.rev ?? 1) !== ref.rev) return [];
    // A hand edit may preserve frontmatter's revision number. An intervening
    // history entry with that number leaves the precise answer input ambiguous.
    if (vault.history.firstAfter(ref.id, turn.acceptedAt)?.rev === ref.rev) return [];
    return [{ ...hit, score: 0 }];
  });
  if (hits.length !== turn.usedMemories.length) return null;
  const delivered = deliver(vault, policy, hits, {
    tool: 'app-extract', context: turn.context, receipt: false, budgetTokens: 3000,
  });
  if (!turn.usedMemories.every((ref) => delivered.has(ref.id))) return null;
  return delivered.items.map((item) => ({ id: item.id, rev: item.rev ?? 1, digest: recordDigest(item) }));
}

function optionsFor(turn: AppTurn, policy: ClientPolicy): ExtractOptions & { ownSegments: string[] } {
  const ownSegments = turn.segments.filter((segment) => segment.role === 'user').map((segment) => redact(segment.text).text);
  const observedAt = new Date(turn.acceptedAt);
  return {
    space: turn.space,
    context: turn.context,
    source: 'agent:app',
    sourceRef: turn.sourceRef,
    referenceDate: observedAt,
    timeZone: turn.timeZone ?? deviceTimeZone(),
    observedAt,
    history: true,
    policy,
    ownWords: ownSegments.join('\n'),
    ownSegments,
    ownQuotesOnly: turn.localOnly,
    heldFor: policy.trust === 'untrusted' ? 'untrusted-client:app'
      : permissionsOf(policy).write ? undefined : 'propose-only:app',
  };
}

function requestIssue(status: number): ArchiveIssue {
  if (status === 401 || status === 403) return new ArchiveIssue('归档模型鉴权失败，请检查设置。');
  return new ArchiveIssue(`归档模型请求失败（HTTP ${status}）。`, 'failed', status === 408 || status === 429 || status >= 500);
}

function abortable<T>(promise: Promise<T>, signal: AbortSignal): Promise<T> {
  return new Promise((resolvePromise, reject) => {
    const abort = () => reject(signal.reason);
    signal.addEventListener('abort', abort, { once: true });
    if (signal.aborted) abort();
    void promise.then(resolvePromise, reject).finally(() => signal.removeEventListener('abort', abort));
  });
}

function checkpointFor(outcome: ExtractOutcome, slot: number): Checkpoint {
  const id = outcome.recordId ?? outcome.item?.id;
  const rev = outcome.revision ?? outcome.item?.rev ?? 1;
  return {
    slot,
    ...(id ? { card: { id, rev, action: outcome.action } } : {}),
    ...(outcome.action === 'review' ? { review: true } : {}),
  };
}

interface ActiveArchive {
  controller: AbortController;
  check: () => void;
}

/** One independent, restartable archive worker for a fixed local vault. */
export class ChatArchiveWorker {
  private readonly root: string;
  private timer?: ReturnType<typeof setTimeout>;
  private running?: Promise<number | null>;
  private active?: ActiveArchive;
  private wakeRequested = false;
  private closed = false;

  constructor(vaultRoot: string, private readonly opts: ArchiveWorkerOptions = {}) {
    this.root = resolve(vaultRoot);
  }

  wake(): void {
    if (this.closed) return;
    if (this.running) {
      this.wakeRequested = true;
      if (!this.timer) {
        this.timer = setTimeout(() => {
          this.timer = undefined;
          const active = this.active;
          try { active?.check(); } catch (error) { active?.controller.abort(error); }
        }, 0);
        this.timer.unref();
      }
      return;
    }
    this.schedule(0);
  }

  async close(): Promise<void> {
    this.closed = true;
    clearTimeout(this.timer);
    this.active?.controller.abort();
    await this.running?.catch(() => {});
  }

  private schedule(delay: number): void {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      this.timer = undefined;
      this.wakeRequested = false;
      this.running = Promise.resolve().then(() => this.run());
      void this.running.then((next) => this.finished(next), () => this.finished(WORKER_RETRY_MS));
    }, delay);
    this.timer.unref();
  }

  private finished(delay: number | null): void {
    this.running = undefined;
    if (this.closed) return;
    if (this.wakeRequested) this.schedule(0);
    else if (delay !== null) this.schedule(delay);
  }

  private publish(turn: AppTurn | null): void {
    if (!turn || this.closed) return;
    try { this.opts.onUpdate?.({ conversationId: turn.conversationId, turnId: turn.turnId }); } catch {
      // Lost notifications never change a durable outcome.
    }
  }

  private async run(): Promise<number | null> {
    if (this.closed || !Vault.exists(this.root)) return null;
    const vault = Vault.open(this.root);
    vault.actor = 'agent:app';
    vault.via = 'app-archive';
    let release: (() => void) | null = null;
    try {
      // Takeovers of dead holders and release are serialized, including across worker processes.
      release = vault.locked(() => tryLock(statePath(this.root, 'app-extract.lock')));
      if (!release) return LOCK_RETRY_MS;
      let turns = vault.sources.listAppTurns();
      cleanOrphanPlans(vault, turns);
      while (!this.closed) {
        const { turn, delay } = pickTurn(turns);
        if (!turn) return delay;
        if (!appExtractionAllowed(turn)) this.publish(vault.locked(() => {
          const current = vault.sources.getAppTurn(turn.conversationId, turn.turnId);
          return current && !appExtractionAllowed(current) ? retryChatExtraction(vault, turn.conversationId, turn.turnId) : null;
        }));
        else if (turn.directNoteId) this.publish(finishDirectAppNote(vault, turn));
        else await this.archive(vault, turn);
        turns = vault.sources.listAppTurns();
      }
      return null;
    } finally {
      try { if (release) vault.locked(release); } finally { vault.close(); }
    }
  }

  private async archive(vault: Vault, candidate: AppTurn): Promise<void> {
    const turn = vault.locked(() => {
      const current = vault.sources.getAppTurn(candidate.conversationId, candidate.turnId);
      if (!current || !sameClaim(candidate, current)) return null;
      if (!appExtractionAllowed(current)) return retryChatExtraction(vault, current.conversationId, current.turnId);
      return updateTurn(vault, current, {
        state: 'running',
        attempt: randomUUID(),
        attempts: current.extractionState === 'running' ? Math.max(1, current.extractionAttempts) : current.extractionAttempts + 1,
        version: ARCHIVE_VERSION,
      });
    });
    if (!turn || turn.extractionState !== 'running') { this.publish(turn); return; }

    const controller = new AbortController();
    const active: ActiveArchive = { controller, check: () => { requireClaim(vault, turn); } };
    this.active = active;
    this.publish(turn);
    const operationId = appExtractionOperationId(turn);
    const path = appExtractionPlanPath(vault.root, turn);
    let preparing = false;
    try {
      controller.signal.throwIfAborted();
      const { current, policy, stored } = vault.locked(() => {
        const current = requireClaim(vault, turn);
        return { current, policy: extractionPolicy(vault, current), stored: readManifest(path, operationId) };
      });
      preparing = !stored;
      const manifest = stored ?? await this.prepare(vault, current, policy, operationId, active);
      controller.signal.throwIfAborted();
      preparing = false;
      const result = vault.locked(() => {
        const latest = requireClaim(vault, turn);
        const policy = extractionPolicy(vault, latest);
        if (latest.localOnly && manifest.usedCloud) throw new ArchiveIssue('已准备的归档使用了云端模型。来源改为仅本地后，可以跳过这份计划。');
        if (latest.space !== manifest.space) throw new ArchiveIssue('来源空间已变化，原归档计划需要复核。');
        if (!checkExtractionModelRecords(vault, manifest.answerRecords, policy, latest.context)) throw new ArchiveIssue(PLAN_ANSWER_CHANGED);
        if (!stored) writeManifest(vault, path, manifest);
        applyPreparedExtraction(vault, manifest.plan, {
          ...optionsFor(latest, policy),
          completed: new Set(manifest.checkpoints.map(({ slot }) => slot)),
          onOutcome: (outcome, slot) => {
            manifest.checkpoints.push(checkpointFor(outcome, slot));
            writeManifest(vault, path, manifest);
          },
        });
        const review = manifest.checkpoints.some((checkpoint) => checkpoint.review);
        const cards = cardsFrom(manifest);
        const result = updateTurn(vault, latest, {
          state: review ? 'blocked' : 'done', error: review ? NEEDS_REVIEW : undefined, cards, version: ARCHIVE_VERSION,
        });
        if (result) {
          vault.activity({ action: 'app-turn-extract', ids: cards.map((card) => card.id), detail: review ? '待复核' : `归档完成，${cards.length} 条结果` });
          if (!review) clearPlan(vault, latest);
        }
        return result;
      });
      this.publish(result);
    } catch (error) {
      if (!this.closed) this.publish(vault.locked(() => this.fail(vault, turn, error, preparing)));
    } finally {
      this.active = undefined;
    }
  }

  private async prepare(
    vault: Vault, turn: AppTurn, policy: ClientPolicy, operationId: string, active: ActiveArchive,
  ): Promise<Manifest> {
    const env = this.modelEnv(vault);
    if (!isLlmConfigured(env)) throw new ArchiveIssue(NO_MODEL);
    const local = isLlmLocal(env);
    if (turn.localOnly && !local) throw new ArchiveIssue(NO_LOCAL_MODEL);
    const allowedAnswer = authorizedAnswerRecords(vault, turn, policy);
    const answerRecords = allowedAnswer ?? [];
    let usedCloud = false;
    let requestNo = 0;
    let records: readonly ExpectedRecord[] = [];
    const scope = JSON.stringify(policy);
    active.check = () => {
      const latest = requireClaim(vault, turn);
      if (latest.localOnly && !local) throw new ArchiveIssue(NO_LOCAL_MODEL);
      if (latest.space !== turn.space || JSON.stringify(extractionPolicy(vault, latest)) !== scope) {
        throw new ArchiveIssue(SETTINGS_CHANGED);
      }
      const latestEnv = this.modelEnv(vault);
      if (Object.keys({ ...env, ...latestEnv }).some((key) => env[key] !== latestEnv[key])) throw new ArchiveIssue(SETTINGS_CHANGED);
      if (!checkExtractionModelRecords(vault, answerRecords, policy, latest.context)) {
        throw new ArchiveIssue(ANSWER_RECORDS_CHANGED, 'failed', true);
      }
    };
    const signal = active.controller.signal;
    const guardedFetch: typeof fetch = async (input, init) => {
      signal.throwIfAborted();
      active.check();
      if (!checkExtractionModelRecords(vault, records, policy, turn.context)) throw new ArchiveIssue(SETTINGS_CHANGED);
      const url = input instanceof Request ? input.url : String(input);
      const endpointLocal = isLocalEndpoint(url);
      if (local && !endpointLocal) throw new ArchiveIssue(NO_LOCAL_MODEL);
      usedCloud ||= !endpointLocal;
      const requestSignal = init?.signal ? AbortSignal.any([signal, init.signal]) : signal;
      requestSignal.throwIfAborted();
      let response: Response;
      try {
        const pending = (this.opts.fetchImpl ?? fetch)(input, { ...init, redirect: 'error', signal: requestSignal });
        requestNo += 1;
        const versions = [...new Map([...records, ...answerRecords].map((record) => [record.id, record])).values()];
        if (versions.length) vault.receipt({
          client: policy.name,
          tool: 'app-extract',
          ids: versions.map(({ id }) => id),
          versions: versions.map(({ id, rev }) => `${id}@${rev}`),
          appChat: { conversationId: turn.conversationId, turnId: turn.turnId, attempt: turn.extractionAttempt!, request: requestNo, toolCallId: 'extract' },
        });
        response = await abortable(pending, requestSignal);
      } catch {
        signal.throwIfAborted();
        throw new ArchiveIssue('暂时无法连接归档模型。', 'failed', true);
      }
      if (!response.ok) {
        void response.body?.cancel().catch(() => {});
        throw requestIssue(response.status);
      }
      return response;
    };
    const messages = (allowedAnswer ? turn.messages : turn.segments).map((message) => ({ ...message, text: redact(message.text).text }));
    const { text } = renderForExtraction(messages);
    const plan = await prepareExtraction(vault, text, {
      ...optionsFor(turn, policy),
      singleUserCapture: turn.intent === 'capture' && turn.segments.length === 1 && turn.segments[0]?.role === 'user',
      operationId,
      guide: redact(vault.readGuide(turn.space)).text,
      llm: (prompt, opts) => abortable(completeJSON(prompt, { ...opts, env, signal, fetchImpl: guardedFetch, protectInput: true }), signal),
      onModelRecords: (references) => { records = references; },
    });
    active.check();
    return { plan, usedCloud, space: turn.space, answerRecords, checkpoints: [] };
  }

  private modelEnv(vault: Vault): NodeJS.ProcessEnv {
    try { return modelEnvironmentForVault(vault.root); } catch { throw new ArchiveIssue('读取归档模型设置失败。'); }
  }

  private fail(vault: Vault, attempted: AppTurn, error: unknown, preparing: boolean): AppTurn | null {
    const turn = vault.sources.getAppTurn(attempted.conversationId, attempted.turnId);
    if (!turn || !sameClaim(attempted, turn)) {
      if (!turn || turn.digest !== attempted.digest || turn.extractionState === 'canceled') {
        discardManifest(vault, appExtractionPlanPath(vault.root, attempted), appExtractionOperationId(attempted));
      }
      return null;
    }
    if (!appExtractionAllowed(turn)) return retryChatExtraction(vault, turn.conversationId, turn.turnId);
    const issue = error instanceof ArchiveIssue ? error : error instanceof LlmNotConfiguredError ? new ArchiveIssue(NO_MODEL)
      : preparing ? new ArchiveIssue('归档模型返回了无法处理的结果，请重试。', 'failed')
      : new ArchiveIssue('读取或保存归档状态失败，请重试。', 'failed', true);
    const delay = issue.retry ? RETRY_DELAYS_MS[turn.extractionAttempts - 1] : undefined;
    return updateTurn(vault, turn, {
      state: issue.state,
      error: issue.message,
      retryAt: delay === undefined ? undefined : new Date(Date.now() + delay).toISOString(),
      version: ARCHIVE_VERSION,
      cards: checkpointedCards(vault, turn),
    });
  }
}
