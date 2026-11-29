import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, realpathSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { atomicWrite, redact, statePath, Vault } from '@zhiwo/core';

const TURN_TIMEOUT_MS = 180_000;
const MAX_MODEL_REQUESTS = 4;
const MAX_TOOL_EXECUTIONS = 6;
const MAX_TOTAL_TOKENS = 32_000;
export const MAX_OUTPUT_TOKENS = 2048;

export class DurableChatError extends Error {
  constructor(message: string, readonly state: 'failed' | 'interrupted' = 'failed') { super(message); }
}

export interface DurableIdentity {
  conversationId: string;
  turnId: string;
  instance: string;
}

export type DurableMemoryRef = { id: string; rev: number; digest: string };

interface Progress {
  version: 1;
  deadline: number;
  requests: number;
  tools: number;
  tokens: number;
  sentToCloud: boolean;
  embeddedInCloud?: boolean;
  usedMemories: DurableMemoryRef[];
  submission?: number;
  model?: string;
  history?: string;
}

function keyOf(identity: DurableIdentity): string {
  return digest(JSON.stringify([identity.conversationId, identity.turnId, identity.instance]));
}

export function digest(text: string): string {
  return createHash('sha256').update(text).digest('hex');
}

function isDigest(value: unknown): value is string {
  return typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
}

export function isMemoryRef(value: unknown): value is DurableMemoryRef {
  if (!value || typeof value !== 'object') return false;
  const ref = value as Partial<DurableMemoryRef>;
  return typeof ref.id === 'string' && /^[A-Za-z0-9][A-Za-z0-9:_.-]{0,127}$/.test(ref.id) && redact(ref.id).text === ref.id
    && Number.isSafeInteger(ref.rev) && (ref.rev ?? 0) > 0 && isDigest(ref.digest);
}

function runtimeDir(root: string): string { return statePath(root, 'app-runtime'); }

const owners = new Map<string, symbol>();

export function claimDurableChat(root: string): (() => void) | null {
  const canonicalRoot = realpathSync(root);
  const release = Vault.claimAppRuntime(canonicalRoot);
  if (!release) return null;
  const owner = Symbol();
  owners.set(canonicalRoot, owner);
  return () => {
    if (owners.get(canonicalRoot) !== owner) return;
    owners.delete(canonicalRoot);
    release();
  };
}

export function currentOwner(root: string): () => boolean {
  const canonicalRoot = realpathSync(root);
  const owner = owners.get(canonicalRoot);
  return () => owner !== undefined && owners.get(canonicalRoot) === owner;
}

export function discardDurableChat(root: string, identity: DurableIdentity): void {
  if (!currentOwner(root)()) return;
  rmSync(join(runtimeDir(root), keyOf(identity)), { recursive: true, force: true });
}

export function reconcileDurableChat(root: string, turns: readonly (DurableIdentity & { engine?: string; answerState: string })[]): void {
  if (!currentOwner(root)()) return;
  const path = runtimeDir(root);
  if (!existsSync(path)) return;
  const pending = new Set(turns.filter((turn) => turn.engine === 'pi' && turn.answerState === 'accepted').map(keyOf));
  for (const entry of readdirSync(path, { withFileTypes: true })) {
    if (entry.isDirectory() && isDigest(entry.name) && !pending.has(entry.name)) {
      rmSync(join(path, entry.name), { recursive: true, force: true });
    }
  }
}

export function invalidCheckpoint(): DurableChatError {
  return new DurableChatError('问答检查点缺失或损坏。可以从已保存的问题重试。', 'interrupted');
}

function readProgress(path: string): Progress {
  try {
    const state = JSON.parse(readFileSync(path, 'utf8')) as Progress;
    if (state.version === 1 && Number.isSafeInteger(state.deadline) && state.deadline > 0
      && Number.isSafeInteger(state.requests) && state.requests >= 0 && state.requests <= MAX_MODEL_REQUESTS
      && Number.isSafeInteger(state.tools) && state.tools >= 0 && state.tools <= MAX_TOOL_EXECUTIONS
      && Number.isSafeInteger(state.tokens) && state.tokens >= 0 && state.tokens <= MAX_TOTAL_TOKENS
      && typeof state.sentToCloud === 'boolean'
      && (state.embeddedInCloud === undefined || typeof state.embeddedInCloud === 'boolean')
      && Array.isArray(state.usedMemories) && state.usedMemories.length <= 48 && state.usedMemories.every(isMemoryRef)
      && (state.submission === undefined || (Number.isSafeInteger(state.submission) && state.submission > 0))
      && (state.requests === 0 || (isDigest(state.model) && isDigest(state.history)))) return state;
  } catch { /* an incomplete or incompatible checkpoint must never start a new model run */ }
  throw invalidCheckpoint();
}

export class DurableProgress {
  readonly database?: string;
  private readonly path?: string;
  private state: Progress = {
    version: 1, deadline: Date.now() + TURN_TIMEOUT_MS, requests: 0, tools: 0, tokens: 0,
    sentToCloud: false, usedMemories: [],
  };

  constructor(root: string, identity: DurableIdentity, incognito: boolean, checkpointExpected = false) {
    if (incognito) return;
    const directory = join(runtimeDir(root), keyOf(identity));
    this.database = join(directory, 'session.sqlite');
    this.path = join(directory, 'progress.json');
    if (checkpointExpected && (!existsSync(this.path) || !existsSync(this.database))) throw invalidCheckpoint();
    if (existsSync(this.path)) {
      this.state = readProgress(this.path);
      if ((this.state.submission !== undefined || this.state.requests > 0) && !existsSync(this.database)) throw invalidCheckpoint();
    } else {
      if (existsSync(this.database)) throw invalidCheckpoint();
      mkdirSync(directory, { recursive: true, mode: 0o700 });
      this.update({});
    }
  }

  get snapshot(): Readonly<Progress> { return this.state; }

  bindSubmission(submission: number): void {
    if (this.state.submission === undefined) this.update({ submission });
    else if (this.state.submission !== submission) throw invalidCheckpoint();
  }

  checkDeadline(): void {
    if (Date.now() >= this.state.deadline) throw new DurableChatError('问答超出总时限。');
  }

  countTool(): void {
    this.checkDeadline();
    if (this.state.tools >= MAX_TOOL_EXECUTIONS) throw new DurableChatError('问答的记忆工具调用已达上限。');
    this.update({ tools: this.state.tools + 1 });
  }

  noteCloudEmbedding(): void {
    if (!this.state.embeddedInCloud) this.update({ embeddedInCloud: true });
  }

  checkIdentity(model: string, history: string): void {
    if (this.state.model !== undefined && this.state.model !== model) {
      throw new DurableChatError('模型配置已变化。请从已保存的问题重新提问。', 'interrupted');
    }
    if (this.state.history !== undefined && this.state.history !== history) {
      throw new DurableChatError('可用于本轮的对话历史已变化。请从已保存的问题重新提问。', 'interrupted');
    }
  }

  countRequest(input: { model: string; history: string; tokens: number; cloud: boolean; references: DurableMemoryRef[] }): number {
    this.checkDeadline();
    this.checkIdentity(input.model, input.history);
    const requests = this.state.requests + 1;
    const tokens = this.state.tokens + input.tokens + MAX_OUTPUT_TOKENS;
    if (requests > MAX_MODEL_REQUESTS || tokens > MAX_TOTAL_TOKENS) throw new DurableChatError('问答的模型请求预算已用完。');
    const versions = new Map(this.state.usedMemories.map((ref) => [`${ref.id}@${ref.rev}`, ref]));
    for (const ref of input.references) versions.set(`${ref.id}@${ref.rev}`, ref);
    this.update({ model: input.model, history: input.history, requests, tokens,
      sentToCloud: this.state.sentToCloud || input.cloud, usedMemories: [...versions.values()] });
    return requests;
  }

  private update(change: Partial<Progress>): void {
    const next = { ...this.state, ...change };
    if (this.path) atomicWrite(this.path, `${JSON.stringify(next)}\n`, 0o600);
    this.state = next;
  }
}
