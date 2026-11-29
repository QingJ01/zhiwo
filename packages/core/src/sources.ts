import { createHash, createHmac, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import {
  closeSync, existsSync, fstatSync, mkdirSync, openSync, readFileSync, readSync, readdirSync, renameSync, rmSync, statSync,
} from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import YAML from 'yaml';
import { deviceTimeZone } from './calendar.js';
import { atomicWrite } from './fsutil.js';
import { appendActivity } from './history.js';
import { withFileLock } from './lock.js';
import { parseFrontmatter } from './markdown.js';
import { mergeRedactions, redact, type Redaction } from './redact.js';
import { VISIBILITIES, isValidSpace, isVisibility, type Visibility } from './types.js';
import { appExtractionPlanPath, dshTranscriptFile, dshTranscriptsPath, statePath, writeLockPath } from './layout.js';

/**
 * The sources layer (L0, plan step 1 M1): what was actually said, kept apart
 * from the records distilled out of it.
 *
 * One file per source under `sources/<client>/<yyyy-mm>/<id>.md`: a YAML
 * envelope, then the turns. Only what the user and the assistant said is kept
 * (tool output is dropped by the parsers), and everything is redacted before
 * it touches the disk. Ingest is idempotent per source id and append-only per
 * turn: submitting a longer version of the same conversation adds its tail.
 */

const TURN_ROLES = ['user', 'assistant', 'pasted'] as const;
export type TurnRole = (typeof TURN_ROLES)[number];

export interface Turn {
  role: TurnRole;
  text: string;
  at?: string;
}

export type Channel = 'hook' | 'backfill' | 'import' | 'mcp' | 'api' | 'proxy' | 'manual';
export type Fidelity = 'verbatim' | 'reported';

export interface SourceEnvelope {
  /** Stable id within the client, e.g. the session uuid. */
  id: string;
  client: string;
  channel: Channel;
  kind: 'session' | 'doc' | 'chat';
  fidelity: Fidelity;
  /** When the conversation started. Fixes the file's month directory. */
  occurredAt: string;
  updatedAt: string;
  cwd?: string;
  /** Space the records extracted from it belong to (`projects/<slug>` or `personal`). */
  space: string;
  title?: string;
  visibility: Visibility;
  /** The client reported the conversation over (SessionEnd). */
  ended: boolean;
  /** Whether the pipeline should extract from it (backfill defaults to false). */
  extract: boolean;
  /** Native and mirrored app sources use per-turn extraction instead of the window pipeline. */
  extractionOwner?: 'app-turn';
  /** Per-source cloud consent (roadmap F8): extract only when a local LLM is configured. */
  localOnly?: boolean;
  /** Bumped when a resubmission did not extend the stored turns but replaced them. */
  generation: number;
  redactions: Redaction[];
  /**
   * The conversation this file belongs to, as the tool records it (Claude Code's
   * inner session id, Codex's session id). A resumed or forked session is a NEW
   * file of the SAME conversation: evidence is grouped by this, so one
   * conversation is one piece of evidence however many files it spans.
   */
  conversation?: string;
  /**
   * Leading turns copied from an earlier file of the same conversation. They
   * were extracted there; the pipeline starts after them.
   */
  copiedTurns: number;
}

export interface Source extends SourceEnvelope {
  turns: Turn[];
  /** Number of turns, also known when only the envelope was read. */
  turnCount: number;
  /** File byte length on disk, when populated by `readEnvelope`. */
  bytes?: number;
  /** Vault-relative path. */
  path: string;
}

export type SourceInput = Omit<SourceEnvelope, 'updatedAt' | 'generation' | 'redactions' | 'ended' | 'extract' | 'extractionOwner' | 'visibility' | 'copiedTurns' | 'localOnly'>
  & Partial<Pick<SourceEnvelope, 'ended' | 'extract' | 'visibility' | 'updatedAt' | 'localOnly'>>;

export interface IngestResult {
  source: Source;
  created: boolean;
  /** Turns added by this submission. */
  added: number;
  replaced: boolean;
  /** The last stored turn got longer (an append inside a turn, not a rewrite). */
  grew: boolean;
  redactions: Redaction[];
}

export type AppTurnIntent = 'capture' | 'ask';
export type AppTurnEngine = 'text' | 'pi';
export type AppTurnAnswerState = 'not_requested' | 'accepted' | 'ready' | 'failed' | 'interrupted' | 'cancelled';
export type AppTurnExtractionState = 'not_requested' | 'pending' | 'running' | 'done' | 'failed' | 'blocked' | 'skipped' | 'canceled';

export interface AppTurnMemoryRef { id: string; rev: number }
export interface AppTurnCardRef extends AppTurnMemoryRef { action: string }

export interface AcceptAppTurnInput {
  conversationId: string;
  turnId: string;
  intent: AppTurnIntent;
  segments: { role: 'user' | 'pasted'; text: string }[];
  context?: string;
  cwd?: string;
  space?: string;
  visibility?: Visibility;
  extract?: boolean;
  localOnly?: boolean;
  engine?: AppTurnEngine;
  receipt?: string;
  directNoteId?: string;
  at?: Date;
}

export type AppTurnAnswerResult =
  | { state: 'ready'; text: string; usedMemories?: AppTurnMemoryRef[] }
  | { state: 'failed' | 'interrupted' | 'cancelled'; error?: string };

export interface AppTurnExtractionUpdate {
  state: AppTurnExtractionState;
  attempt?: string;
  attempts?: number;
  retryAt?: string;
  error?: string;
  version?: string;
  cards?: AppTurnCardRef[];
  receipt?: string;
}

export interface AppTurnExtractionExpected {
  digest: string;
  state: AppTurnExtractionState;
  attempt?: string;
  sourceGeneration?: number;
}

interface AppTurnMetadata {
  turnId: string;
  instance: string;
  intent: AppTurnIntent;
  sequence: number;
  acceptedAt: string;
  /** IANA time zone of the desktop when it accepted this turn. Absent in older sources. */
  timeZone?: string;
  inputDigest: string;
  context?: string;
  cwd?: string;
  receipt?: string;
  directNoteId?: string;
  engine?: AppTurnEngine;
  /** Once true, a missing Durable checkpoint cannot silently start another answer. */
  piCheckpointExpected?: boolean;
  answerState: AppTurnAnswerState;
  answerError?: string;
  usedMemories: AppTurnMemoryRef[];
  extractionState: AppTurnExtractionState;
  extractionAttempt?: string;
  extractionAttempts: number;
  extractionRetryAt?: string;
  extractionError?: string;
  extractionVersion?: string;
  cards: AppTurnCardRef[];
  /** The input segments are adjacent. Final answers append to the body even if more inputs arrived. */
  inputStart: number;
  inputEnd: number;
  answerIndex?: number;
  requestDigest: string;
  extractRequested: boolean;
}

export interface AppTurn extends Omit<AppTurnMetadata, 'inputStart' | 'inputEnd' | 'answerIndex' | 'requestDigest' | 'extractRequested'> {
  conversationId: string;
  sourceId: string;
  sourceGeneration: number;
  sourceRef: string;
  digest: string;
  space: string;
  visibility: Visibility;
  extract: boolean;
  localOnly: boolean;
  segments: Turn[];
  messages: Turn[];
  answer?: string;
}

interface StoredSource extends Source {
  appTurns?: AppTurnMetadata[];
  appTurnProof?: string;
}

interface LocalAppSource extends StoredSource {
  conversation: string;
  appTurns: AppTurnMetadata[];
}

const TURN_MARK = '<!-- zhiwo:turn ';
const TURN_RE = /^<!-- zhiwo:turn (user|assistant|pasted)(?: (\S+))? -->$/;
const ESCAPED_TURN = '<!-- zhiwo-escaped:turn ';
const APP_ESCAPE = '<!-- zhiwo-escaped:';
const APP_CLIENT = 'app';

/** A conversation represents one independent piece of evidence, even if it spans several files or app turns. */
export const evidenceRef = (s: Pick<Source, 'client' | 'id' | 'conversation'>): string => `source:${s.client}:${s.conversation ?? s.id}`;

/** Filesystem-safe form of a source id. */
export function safeSourceName(id: string): string {
  const cleaned = id.replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80);
  const tag = createHash('sha256').update(id).digest('hex').slice(0, 8);
  return cleaned ? `${cleaned}-${tag}` : tag;
}

function escapeTurn(text: string, appOwned: boolean): string {
  const escaped = appOwned ? text.replaceAll(APP_ESCAPE, `${APP_ESCAPE}escaped:`) : text;
  return escaped.replaceAll(TURN_MARK, ESCAPED_TURN);
}

function unescapeTurn(text: string, appOwned: boolean): string {
  if (!appOwned) return text.replaceAll(ESCAPED_TURN, TURN_MARK);
  return text.replace(/<!-- zhiwo-escaped:(escaped:|turn )/g, (_match, part) => part === 'escaped:' ? APP_ESCAPE : TURN_MARK);
}

export function serializeSource(s: StoredSource): string {
  const fm: Record<string, unknown> = {
    source_id: s.id,
    client: s.client,
    channel: s.channel,
    kind: s.kind,
    fidelity: s.fidelity,
    occurred_at: s.occurredAt,
    updated_at: s.updatedAt,
    space: s.space,
    visibility: s.visibility,
    ended: s.ended,
    extract: s.extract,
    generation: s.generation,
    turns: s.turns.length,
  };
  if (s.extractionOwner) fm.extraction_owner = s.extractionOwner;
  if (s.appTurns) {
    fm.app_turn_version = 1;
    fm.app_turns = s.appTurns;
    if (s.appTurnProof) fm.app_turn_proof = s.appTurnProof;
  }
  if (s.localOnly) fm.local_only = true;
  if (s.cwd) fm.cwd = s.cwd;
  if (s.conversation) fm.conversation = s.conversation;
  if (s.copiedTurns) fm.copied_turns = s.copiedTurns;
  if (s.title) fm.title = s.title;
  if (s.redactions.length) fm.redactions = Object.fromEntries(s.redactions.map((r) => [r.kind, r.count]));
  const body = s.turns.map((t) => `${TURN_MARK}${t.role}${t.at ? ` ${t.at}` : ''} -->\n${escapeTurn(t.text.trim(), s.extractionOwner === 'app-turn')}\n`).join('\n');
  return `---\n${YAML.stringify(fm).trimEnd()}\n---\n\n${body}`;
}

function parseStoredSource(text: string, path: string): StoredSource | null {
  const { data, body } = parseFrontmatter(text);
  const id = typeof data.source_id === 'string' ? data.source_id : '';
  const client = typeof data.client === 'string' ? data.client : '';
  if (!id || !client) return null;
  const appOwned = client === APP_CLIENT && data.extraction_owner === 'app-turn';
  const turns: Turn[] = [];
  let cur: Turn | null = null;
  const lines: string[] = [];
  const flush = () => { if (cur) { cur.text = lines.join('\n').trim(); turns.push(cur); } lines.length = 0; };
  for (const line of body.split('\n')) {
    const m = TURN_RE.exec(line);
    if (m) { flush(); cur = { role: m[1] as TurnRole, text: '', ...(m[2] ? { at: m[2] } : {}) }; continue; }
    if (cur) lines.push(unescapeTurn(line, appOwned));
  }
  flush();
  const str = (v: unknown) => (v instanceof Date ? v.toISOString() : typeof v === 'string' ? v : undefined);
  const reds = data.redactions && typeof data.redactions === 'object'
    ? Object.entries(data.redactions as Record<string, unknown>).map(([kind, count]) => ({ kind, count: Number(count) || 0 })) : [];
  return {
    id,
    client,
    channel: (str(data.channel) ?? 'manual') as Channel,
    kind: (str(data.kind) ?? 'session') as Source['kind'],
    fidelity: (str(data.fidelity) === 'reported' ? 'reported' : 'verbatim'),
    occurredAt: str(data.occurred_at) ?? new Date(0).toISOString(),
    updatedAt: str(data.updated_at) ?? str(data.occurred_at) ?? new Date(0).toISOString(),
    cwd: str(data.cwd),
    space: str(data.space) ?? 'personal',
    title: str(data.title),
    visibility: isVisibility(data.visibility) ? data.visibility : 'derive',
    ended: data.ended === true,
    extract: data.extract !== false,
    ...(appOwned ? { extractionOwner: 'app-turn' as const } : {}),
    ...(appOwned && data.app_turn_version === 1 && Array.isArray(data.app_turns) && typeof data.app_turn_proof === 'string'
      ? { appTurns: data.app_turns as AppTurnMetadata[], appTurnProof: data.app_turn_proof } : {}),
    localOnly: data.local_only === true,
    generation: Number(data.generation) || 1,
    conversation: str(data.conversation),
    copiedTurns: Number(data.copied_turns) || 0,
    redactions: reds,
    turns,
    turnCount: turns.length || Number(data.turns) || 0,
    path,
  };
}

function publicSource(stored: StoredSource): Source {
  const { appTurns: _turns, appTurnProof: _proof, ...source } = stored;
  return source;
}

export function parseSource(text: string, path: string): Source | null {
  const stored = parseStoredSource(text, path);
  return stored ? publicSource(stored) : null;
}

/** Read only the envelope (the file's head up to the closing `---`), for listings. */
function readEnvelope(abs: string, rel: string): Source | null {
  let fd: number | undefined;
  try {
    fd = openSync(abs, 'r');
    const bytes = fstatSync(fd).size;
    // Search the BYTES for the closing marker and decode once: decoding chunk by chunk would split
    // a multi-byte character (any CJK title) at a chunk boundary.
    const chunks: Buffer[] = [];
    const marker = Buffer.from('\n---');
    for (let pos = 0; pos < 65_536;) {
      const buf = Buffer.alloc(4096);
      const n = readSync(fd, buf, 0, buf.length, pos);
      if (n <= 0) break;
      chunks.push(buf.subarray(0, n));
      pos += n;
      const head = Buffer.concat(chunks);
      const end = head.indexOf(marker, 4);
      if (end > 0) {
        const s = parseSource(head.subarray(0, end + marker.length).toString('utf8'), rel);
        return s ? { ...s, bytes } : null;
      }
    }
    // No end of envelope in the first 64 KB (a very long one): read the whole file rather than parse half of it.
    const text = readFileSync(abs, 'utf8');
    const end = text.indexOf('\n---', 4);
    const s = parseSource(end > 0 ? text.slice(0, end + 4) : text, rel);
    return s ? { ...s, bytes } : null;
  } catch {
    return null;
  } finally {
    if (fd !== undefined) closeSync(fd);
  }
}

const sameTurn = (a: Turn, b: Turn) => a.role === b.role && a.text === b.text;

/**
 * How the stored turns relate to a resubmission: `append` when they are a
 * prefix — the last stored turn may itself have grown, since consecutive
 * messages of one role merge into one turn — and `rewrite` otherwise.
 */
function relate(old: Turn[], next: Turn[]): { kind: 'append' | 'rewrite'; grew: boolean } {
  if (old.length > next.length) return { kind: 'rewrite', grew: false };
  for (let i = 0; i < old.length; i += 1) {
    const a = old[i]!; const b = next[i]!;
    if (sameTurn(a, b)) continue;
    const last = i === old.length - 1;
    if (last && a.role === b.role && b.text.startsWith(a.text)) return { kind: 'append', grew: true };
    return { kind: 'rewrite', grew: false };
  }
  return { kind: 'append', grew: false };
}

/** Number of leading turns two turn lists share. */
function commonPrefix(a: Turn[], b: Turn[]): number {
  let n = 0;
  while (n < a.length && n < b.length && sameTurn(a[n]!, b[n]!)) n += 1;
  return n;
}

function morePrivate(a: Visibility, b: Visibility): Visibility {
  return VISIBILITIES.indexOf(a) <= VISIBILITIES.indexOf(b) ? a : b;
}

function appSourcePrefix(origin: Buffer): string {
  return `app-turn-${createHmac('sha256', origin).update('source-id').digest('hex').slice(0, 32)}-`;
}

function appSourceId(origin: Buffer, conversationId: string): string {
  return `${appSourcePrefix(origin)}${hash(conversationId)}`;
}

const hash = (value: string): string => createHash('sha256').update(value).digest('hex');

function appProof(source: StoredSource, origin: Buffer): string {
  const canonical = serializeSource({ ...source, appTurnProof: undefined });
  return createHmac('sha256', origin).update('app-turn-source-v1\n').update(source.path).update('\n').update(canonical).digest('hex');
}

function hasAppProof(source: StoredSource, origin: Buffer): source is LocalAppSource {
  return source.client === APP_CLIENT && source.extractionOwner === 'app-turn' && !!source.conversation
    && source.id === appSourceId(origin, source.conversation) && source.appTurns !== undefined
    && /^[a-f0-9]{64}$/.test(source.appTurnProof ?? '')
    && timingSafeEqual(Buffer.from(source.appTurnProof!, 'hex'), Buffer.from(appProof(source, origin), 'hex'));
}

const cleanAppText = (value: string | undefined, max = Infinity): string | undefined => (
  value === undefined ? undefined : redact(value).text.trim().slice(0, max) || undefined
);

function appTurnOf(source: LocalAppSource, meta: AppTurnMetadata): AppTurn {
  const { inputStart, inputEnd, answerIndex, requestDigest: _requestDigest, extractRequested, ...snapshot } = meta;
  const segments = source.turns.slice(inputStart, inputEnd);
  const answer = answerIndex === undefined ? undefined : source.turns[answerIndex];
  return {
    ...snapshot,
    conversationId: source.conversation,
    sourceId: source.id,
    sourceGeneration: source.generation,
    sourceRef: evidenceRef(source),
    digest: hash(JSON.stringify([meta.instance, meta.inputDigest, answer?.text])),
    space: source.space,
    visibility: source.visibility,
    extract: source.extract && extractRequested,
    localOnly: source.localOnly === true,
    segments,
    messages: answer ? [...segments, answer] : segments,
    answer: answer?.text,
  };
}

function cleanRecordRef(ref: AppTurnMemoryRef): AppTurnMemoryRef[] {
  const id = typeof ref.id === 'string' ? cleanAppText(ref.id) : undefined;
  return id && Number.isSafeInteger(ref.rev) && ref.rev > 0 ? [{ id, rev: ref.rev }] : [];
}

export function appExtractionAllowed(source: Pick<SourceEnvelope, 'extract' | 'visibility'>): boolean {
  return source.extract && source.visibility !== 'vault';
}

const APP_EXTRACTION_TRANSITIONS: Record<AppTurnExtractionState, readonly AppTurnExtractionState[]> = {
  not_requested: [],
  pending: ['running', 'done', 'blocked', 'failed', 'skipped', 'canceled'],
  running: ['running', 'pending', 'done', 'blocked', 'failed', 'skipped', 'canceled'],
  done: [],
  failed: ['pending', 'running', 'blocked', 'skipped', 'canceled'],
  blocked: ['pending', 'running', 'blocked', 'failed', 'skipped', 'canceled'],
  skipped: [],
  canceled: [],
};

export class SourceStore {
  constructor(private readonly root: string, private readonly onDiscardAppExtraction?: (turn: AppTurn) => void) {}

  private lock<T>(fn: () => T): T {
    return withFileLock(writeLockPath(this.root), fn);
  }

  private dir(): string { return join(this.root, 'sources'); }

  private pathFor(client: string, id: string, occurredAt: string): string {
    const month = /^\d{4}-\d{2}/.exec(occurredAt)?.[0] ?? 'undated';
    return join(this.dir(), safeSourceName(client), month, `${safeSourceName(id)}.md`);
  }

  /** Locate a source file; the month directory is derived, but fall back to a scan of the client. */
  private locate(client: string, id: string, occurredAt?: string): string | null {
    if (occurredAt) {
      const p = this.pathFor(client, id, occurredAt);
      if (existsSync(p)) return p;
    }
    const base = join(this.dir(), safeSourceName(client));
    const name = `${safeSourceName(id)}.md`;
    let months: string[] = [];
    try { months = readdirSync(base); } catch { return null; }
    for (const m of months) {
      const p = join(base, m, name);
      if (existsSync(p)) return p;
    }
    return null;
  }

  private rel(abs: string): string { return relative(this.root, abs).split(sep).join('/'); }

  private readStored(abs: string): StoredSource | null {
    try {
      return parseStoredSource(readFileSync(abs, 'utf8'), this.rel(abs));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
      throw error;
    }
  }

  private getStored(client: string, id: string): StoredSource | null {
    const file = this.locate(client, id);
    return file ? this.readStored(file) : null;
  }

  private appOrigin(create: true): Buffer;
  private appOrigin(create?: false): Buffer | null;
  private appOrigin(create = false): Buffer | null {
    const path = statePath(this.root, 'app-turn-origin', 'key');
    try {
      const key = readFileSync(path, 'utf8').trim();
      if (!/^[a-f0-9]{64}$/.test(key)) throw new Error('桌面对话来源的本机密钥无效');
      return Buffer.from(key, 'hex');
    } catch (error) {
      if (!create) return null;
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
      const key = randomBytes(32);
      mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
      atomicWrite(path, key.toString('hex'), 0o600);
      return key;
    }
  }

  private appSource(origin: Buffer, conversationId: string): LocalAppSource | null {
    const source = this.getStored(APP_CLIENT, appSourceId(origin, conversationId));
    return source && hasAppProof(source, origin) ? source : null;
  }

  private writeAppSource(source: LocalAppSource, origin: Buffer): void {
    atomicWrite(join(this.root, source.path), serializeSource({ ...source, appTurnProof: appProof(source, origin) }));
  }

  private appActivity(action: string, turn: AppTurn, detail?: string): void {
    try {
      appendActivity(statePath(this.root, 'activity.jsonl'), {
        action, ids: [turn.sourceId, turn.turnId], actor: 'agent:app', via: 'app', detail,
      });
    } catch { /* the source was already committed */ }
  }

  /** Store a redacted input and its initial state atomically. Retries use the same source turn. */
  acceptAppTurn(input: AcceptAppTurnInput): AppTurn {
    const { conversationId, turnId, intent } = input;
    if (!conversationId || /\p{Cc}/u.test(conversationId) || cleanAppText(conversationId) !== conversationId
      || !/^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/.test(turnId) || cleanAppText(turnId) !== turnId) {
      throw new Error('无效的桌面对话或轮次 ID');
    }
    if (intent !== 'capture' && intent !== 'ask') throw new Error('无效的桌面轮次意图');
    if (input.space !== undefined && !isValidSpace(input.space)) throw new Error('无效的资料库空间');
    if (input.visibility !== undefined && !isVisibility(input.visibility)) throw new Error('无效的来源可见性');
    if (input.engine !== undefined && input.engine !== 'text' && input.engine !== 'pi') throw new Error('无效的桌面对话引擎');
    const at = (input.at ?? new Date()).toISOString();
    const context = cleanAppText(input.context);
    const cwd = cleanAppText(input.cwd);
    let redactions: Redaction[] = [];
    const segments: Turn[] = [];
    for (const segment of input.segments) {
      if ((segment.role !== 'user' && segment.role !== 'pasted') || typeof segment.text !== 'string') {
        throw new Error('无效的桌面对话片段');
      }
      const redacted = redact(segment.text);
      const text = redacted.text.trim();
      if (!text) continue;
      segments.push({ role: segment.role, text, at });
      redactions = mergeRedactions(redactions, redacted.redactions);
    }
    if (!segments.length) throw new Error('消息内容不能为空');
    const inputDigest = hash(JSON.stringify(segments.map(({ role, text }) => [role, text])));
    const extractRequested = input.extract !== false;
    const requestDigest = hash(JSON.stringify([intent, inputDigest, context, cwd, input.space, input.visibility, input.localOnly === true, extractRequested]));

    return this.lock(() => {
      const origin = this.appOrigin(true);
      const id = appSourceId(origin, conversationId);
      const found = this.locate(APP_CLIENT, id, at);
      const stored = found ? this.readStored(found) : null;
      const old = stored && hasAppProof(stored, origin) ? stored : null;
      if (found && (!old || old.conversation !== conversationId)) {
        throw new Error('桌面对话来源发生冲突，原文件已保留');
      }
      const prior = old?.appTurns.find((turn) => turn.turnId === turnId);
      if (prior && old) {
        if (prior.requestDigest !== requestDigest) throw new Error('相同轮次 ID 已用于其他输入、意图或场合');
        return appTurnOf(old, prior);
      }
      if (intent === 'ask' && old?.appTurns.some((turn) => turn.answerState === 'accepted')) {
        throw new Error('此会话已有一个正在回答的问题');
      }
      const legacy = old ? null : this.get(APP_CLIENT, conversationId);
      const inherited = old ?? legacy;
      const visibility = inherited ? morePrivate(inherited.visibility, input.visibility ?? inherited.visibility) : input.visibility ?? 'derive';
      const path = found ?? this.pathFor(APP_CLIENT, id, at);
      const native: LocalAppSource = {
        id, client: APP_CLIENT, channel: 'api', kind: 'chat', fidelity: 'verbatim', conversation: conversationId,
        occurredAt: old?.occurredAt ?? at, updatedAt: old && old.updatedAt > at ? old.updatedAt : at,
        title: cleanAppText(inherited?.title) ?? segments[0]?.text.split('\n')[0]?.slice(0, 72),
        cwd: old?.cwd ?? cwd ?? cleanAppText(legacy?.cwd),
        space: inherited?.space ?? input.space ?? 'personal', visibility, ended: old?.ended ?? false,
        extract: inherited?.extract ?? true, localOnly: !!(inherited?.localOnly || input.localOnly), extractionOwner: 'app-turn',
        generation: old?.generation ?? 1, copiedTurns: 0, path: this.rel(path),
        redactions: mergeRedactions(old?.redactions ?? [], redactions),
        turns: [...(old?.turns ?? []), ...segments], turnCount: (old?.turnCount ?? 0) + segments.length,
        appTurns: [...(old?.appTurns ?? [])],
      };
      const wantsArchive = extractRequested && appExtractionAllowed(native);
      const meta: AppTurnMetadata = {
        turnId, instance: randomUUID(), intent, sequence: (native.appTurns.at(-1)?.sequence ?? 0) + 1, acceptedAt: at,
        timeZone: deviceTimeZone(),
        inputDigest, requestDigest, inputStart: native.turns.length - segments.length, inputEnd: native.turns.length,
        context, cwd, receipt: cleanAppText(input.receipt, 500), extractRequested,
        directNoteId: intent === 'capture' && wantsArchive ? cleanAppText(input.directNoteId, 160) : undefined,
        engine: intent === 'ask' ? input.engine ?? 'text' : undefined,
        answerState: intent === 'ask' ? 'accepted' : 'not_requested',
        extractionState: intent === 'ask' ? 'not_requested' : wantsArchive ? 'pending' : 'skipped',
        extractionAttempts: 0, usedMemories: [], cards: [],
      };
      native.appTurns.push(meta);
      const canceled = this.cancelAppExtraction(native);
      this.writeAppSource(native, origin);
      this.finishSourceRevocation(canceled);
      this.noteConversation(APP_CLIENT, conversationId, id);
      const turn = appTurnOf(native, meta);
      this.appActivity('app-turn-accept', turn, intent);
      return turn;
    });
  }

  getAppTurn(conversationId: string, turnId: string): AppTurn | null {
    const origin = this.appOrigin();
    const source = origin && this.appSource(origin, conversationId);
    const meta = source && source.appTurns.find((turn) => turn.turnId === turnId);
    return source && meta ? appTurnOf(source, meta) : null;
  }

  /** Locally accepted turns only. Copied or synchronized transcripts cannot authorize work. */
  listAppTurns(conversationId?: string): AppTurn[] {
    const origin = this.appOrigin();
    if (!origin) return [];
    if (conversationId !== undefined) {
      const source = this.appSource(origin, conversationId);
      return source?.appTurns.map((turn) => appTurnOf(source, turn)) ?? [];
    }
    const prefix = appSourcePrefix(origin);
    return this.list({ client: APP_CLIENT }).flatMap((env) => {
      if (env.extractionOwner !== 'app-turn' || !env.id.startsWith(prefix)) return [];
      const source = this.readStored(join(this.root, env.path));
      return source && hasAppProof(source, origin) ? source.appTurns.map((turn) => appTurnOf(source, turn)) : [];
    }).sort((a, b) => a.conversationId.localeCompare(b.conversationId) || a.sequence - b.sequence);
  }

  /** First terminal answer wins. Failed/interrupted text answers can be explicitly resumed. */
  sealAppTurnAnswer(conversationId: string, turnId: string, result: AppTurnAnswerResult, expectedInstance?: string): AppTurn | null {
    return this.changeAppTurn(conversationId, turnId, (source, meta) => {
      if (meta.intent !== 'ask' || (expectedInstance !== undefined && meta.instance !== expectedInstance)) return null;
      if (meta.answerState !== 'accepted') return meta;
      if (result.state !== 'ready') return { ...meta, answerState: result.state, answerError: cleanAppText(result.error, 500) };
      const answer = redact(result.text);
      const text = answer.text.trim();
      if (!text) throw new Error('答复内容不能为空');
      const at = new Date().toISOString();
      const answerIndex = source.turns.length;
      source.turns.push({ role: 'assistant', text, at });
      source.turnCount = source.turns.length;
      source.updatedAt = source.updatedAt > at ? source.updatedAt : at;
      source.redactions = mergeRedactions(source.redactions, answer.redactions);
      return {
        ...meta, answerState: 'ready', answerIndex,
        usedMemories: (result.usedMemories ?? []).flatMap(cleanRecordRef),
        extractionState: meta.extractRequested && appExtractionAllowed(source) ? 'pending' : 'skipped',
      };
    }, 'app-turn-answer');
  }

  resumeAppTurnAnswer(conversationId: string, turnId: string, expectedInstance?: string): AppTurn | null {
    return this.changeAppTurn(conversationId, turnId, (source, meta) => {
      if (meta.intent !== 'ask' || (expectedInstance !== undefined && meta.instance !== expectedInstance)) return null;
      if (meta.answerState !== 'failed' && meta.answerState !== 'interrupted') return meta;
      if (source.appTurns.some((turn) => turn.answerState === 'accepted')) throw new Error('此会话已有一个正在回答的问题');
      return { ...meta, answerState: 'accepted', answerError: undefined, piCheckpointExpected: undefined };
    }, 'app-turn-answer');
  }

  /** Fence recovery before the Pi runtime submits its first model request. */
  markAppTurnCheckpoint(conversationId: string, turnId: string, expectedInstance: string): AppTurn | null {
    return this.changeAppTurn(conversationId, turnId, (_source, meta) => {
      if (meta.engine !== 'pi' || meta.answerState !== 'accepted' || meta.instance !== expectedInstance) return null;
      return meta.piCheckpointExpected ? meta : { ...meta, piCheckpointExpected: true };
    }, 'app-turn-checkpoint');
  }

  updateAppTurnExtraction(conversationId: string, turnId: string, expected: AppTurnExtractionExpected, update: AppTurnExtractionUpdate): AppTurn | null {
    return this.changeAppTurn(conversationId, turnId, (source, meta) => {
      const turn = appTurnOf(source, meta);
      if (turn.digest !== expected.digest || meta.extractionState !== expected.state || meta.extractionAttempt !== expected.attempt
        || (expected.sourceGeneration !== undefined && source.generation !== expected.sourceGeneration)) return null;
      if (!APP_EXTRACTION_TRANSITIONS[meta.extractionState].includes(update.state)) return null;
      if (update.state === 'done' && meta.extractionState !== 'running' && !meta.directNoteId) return null;
      if (!appExtractionAllowed(turn) && update.state !== 'canceled' && update.state !== 'skipped') return null;
      const attempt = cleanAppText(update.attempt, 160);
      if (update.state === 'running' && !attempt) return null;
      const resetAttempts = update.attempts === 0 && update.state === 'pending'
        && (meta.extractionState === 'failed' || meta.extractionState === 'blocked');
      if (update.attempts !== undefined && !resetAttempts
        && (!Number.isSafeInteger(update.attempts) || update.attempts < meta.extractionAttempts)) return null;
      return {
        ...meta,
        extractionState: update.state,
        extractionAttempt: attempt,
        extractionAttempts: update.attempts ?? meta.extractionAttempts,
        extractionRetryAt: cleanAppText(update.retryAt, 64),
        extractionError: cleanAppText(update.error, 500),
        extractionVersion: cleanAppText(update.version, 160) ?? meta.extractionVersion,
        receipt: cleanAppText(update.receipt, 500) ?? meta.receipt,
        cards: update.cards?.flatMap((card) => cleanRecordRef(card).map((ref) => ({
          ...ref, action: cleanAppText(card.action, 100) ?? 'review',
        }))) ?? meta.cards,
      };
    }, 'app-turn-extraction');
  }

  private changeAppTurn(
    conversationId: string, turnId: string, change: (source: LocalAppSource, old: AppTurnMetadata) => AppTurnMetadata | null, action: string,
  ): AppTurn | null {
    return this.lock(() => {
      const origin = this.appOrigin();
      const source = origin && this.appSource(origin, conversationId);
      const index = source?.appTurns.findIndex((turn) => turn.turnId === turnId) ?? -1;
      if (!origin || !source || index < 0) return null;
      const old = source.appTurns[index]!;
      const next = change(source, old);
      if (!next) return null;
      if (old === next || JSON.stringify(old) === JSON.stringify(next)) return appTurnOf(source, old);
      source.appTurns[index] = next;
      this.writeAppSource(source, origin);
      const turn = appTurnOf(source, next);
      if (next.extractionState === 'canceled' || next.extractionState === 'skipped') this.clearAppPlans([turn]);
      const detail = action === 'app-turn-answer' ? turn.answerState
        : action === 'app-turn-extraction' ? turn.extractionState : undefined;
      this.appActivity(action, turn, detail);
      return turn;
    });
  }

  private cancelAppExtraction(source: LocalAppSource): AppTurn[] {
    if (appExtractionAllowed(source)) return [];
    const canceled: AppTurn[] = [];
    source.appTurns = source.appTurns.map((meta) => {
      if (!APP_EXTRACTION_TRANSITIONS[meta.extractionState].includes('canceled')) return meta;
      const next: AppTurnMetadata = { ...meta, extractionState: 'canceled', extractionAttempt: undefined, extractionRetryAt: undefined,
        extractionError: source.visibility === 'vault' ? '来源仅在资料库保留' : '来源已关闭抽取' };
      canceled.push(appTurnOf(source, next));
      return next;
    });
    return canceled;
  }

  private clearAppPlans(turns: AppTurn[]): void {
    for (const turn of turns) {
      try {
        this.onDiscardAppExtraction?.(turn);
        rmSync(appExtractionPlanPath(this.root, turn), { force: true });
      } catch { /* the worker also removes orphaned plans */ }
    }
  }

  private finishSourceRevocation(canceled: AppTurn[]): void {
    this.clearAppPlans(canceled);
    for (const turn of canceled) this.appActivity('app-turn-extraction', turn, turn.extractionState);
  }

  /** client → conversation → source ids, built on first use and kept current by ingest. */
  private conversations?: Map<string, Map<string, Set<string>>>;

  private byConversation(client: string, conversation: string): { client: string; id: string }[] {
    if (!this.conversations) {
      this.conversations = new Map();
      for (const s of this.list()) if (s.conversation) this.noteConversation(s.client, s.conversation, s.id);
    }
    return [...(this.conversations.get(client)?.get(conversation) ?? [])].map((id) => ({ client, id }));
  }

  private noteConversation(client: string, conversation: string, id: string): void {
    if (!this.conversations) return;
    const byConv = this.conversations.get(client) ?? new Map<string, Set<string>>();
    const ids = byConv.get(conversation) ?? new Set<string>();
    ids.add(id);
    byConv.set(conversation, ids);
    this.conversations.set(client, byConv);
  }

  /**
   * Store a conversation. Redacts every turn, then: new id → create; stored
   * turns are a prefix of the submitted ones → append the tail; otherwise the
   * client rewrote history (e.g. an edited message) → replace and bump
   * `generation`. Envelope fields from the latest submission win, except that
   * `ended` and `extract` never go from true back to false by themselves.
   */
  ingest(input: SourceInput, rawTurns: Turn[]): IngestResult {
    const result = this.ingestSource(input, rawTurns);
    if (!result) throw new Error('来源 ID 与桌面轮次来源冲突');
    return result;
  }

  /** Mirror an app transcript without giving the receiving vault authority to archive it. */
  ingestSynced(input: SourceInput, rawTurns: Turn[], extractionOwner?: SourceEnvelope['extractionOwner']): IngestResult | null {
    return this.ingestSource(input, rawTurns, { extractionOwner });
  }

  private ingestSource(
    input: SourceInput, rawTurns: Turn[], sync?: { extractionOwner?: SourceEnvelope['extractionOwner'] },
  ): IngestResult | null {
    const extractionOwner = sync?.extractionOwner;
    if (extractionOwner && input.client !== APP_CLIENT) return null;
    const turns: Turn[] = [];
    const perTurn: Redaction[][] = [];
    for (const t of rawTurns) {
      const r = redact(t.text);
      const text = r.text.trim();
      if (!text) continue;
      turns.push({ role: t.role, text, ...(t.at ? { at: t.at } : {}) });
      perTurn.push(r.redactions);
    }
    const sum = (list: Redaction[][]) => list.reduce((acc, r) => mergeRedactions(acc, r), [] as Redaction[]);
    const reds = sum(perTurn);
    return this.lock(() => {
      const found = this.locate(input.client, input.id, input.occurredAt);
      const old = found ? this.readStored(found) : null;
      const origin = input.client === APP_CLIENT ? this.appOrigin() : null;
      if (origin && input.id.startsWith(appSourcePrefix(origin))) return null;
      if (old?.appTurnProof) return null;
      if (old && old.extractionOwner !== extractionOwner) return null;
      if (sync && old && (old.visibility === 'vault' || old.localOnly)) return null;
      const now = new Date().toISOString();
      const rel = old ? relate(old.turns, turns) : { kind: 'append' as const, grew: false };
      if (old && extractionOwner && (rel.kind === 'rewrite' || rel.grew || (input.updatedAt && input.updatedAt < old.updatedAt))) return null;
      const replaced = rel.kind === 'rewrite';
      const added = old && !replaced ? turns.length - old.turns.length : turns.length;
      const ended = (input.ended ?? false) || (old?.ended ?? false);
      const extract = sync && old ? old.extract : (input.extract ?? old?.extract ?? true) || (old?.extract ?? false);
      const localOnly = (input.localOnly ?? false) || (old?.localOnly ?? false);
      const requestedVis = input.visibility ?? old?.visibility ?? 'derive';
      const visibility = old ? morePrivate(old.visibility, requestedVis) : requestedVis;
      if (old && !replaced && added === 0 && !rel.grew && ended === old.ended && extract === old.extract
        && localOnly === (old.localOnly ?? false) && visibility === old.visibility) {
        return { source: publicSource(old), created: false, added: 0, replaced: false, grew: false, redactions: reds };
      }
      // A new file of a conversation already stored (resume, fork): find how much of it is a copy.
      let copiedTurns = old?.copiedTurns ?? 0;
      // Only a file whose id differs from its conversation can be a second file of one (an export's
      // conversation IS its file), and only those are looked up — once per store, not per ingest.
      if (!old && !extractionOwner && input.conversation && input.conversation !== input.id) {
        for (const other of this.byConversation(input.client, input.conversation)) {
          if (other.id === input.id) continue;
          const full = this.get(other.client, other.id);
          if (full && !full.extractionOwner) copiedTurns = Math.max(copiedTurns, commonPrefix(full.turns, turns));
        }
      }
      const source: Source = {
        id: input.id,
        client: input.client,
        channel: old?.channel ?? input.channel,
        kind: input.kind,
        fidelity: input.fidelity,
        occurredAt: old?.occurredAt ?? input.occurredAt,
        updatedAt: input.updatedAt ?? now,
        cwd: input.cwd ?? old?.cwd,
        space: input.space ?? old?.space ?? 'personal',
        title: input.title ?? old?.title,
        visibility,
        ended,
        extract,
        ...(extractionOwner ? { extractionOwner } : {}),
        localOnly,
        generation: (old?.generation ?? 1) + (replaced ? 1 : 0),
        redactions: !old || replaced ? reds : mergeRedactions(old.redactions, sum(perTurn.slice(old.turns.length))),
        conversation: input.conversation ?? old?.conversation,
        copiedTurns,
        turns,
        turnCount: turns.length,
        path: '',
      };
      const abs = found ?? this.pathFor(source.client, source.id, source.occurredAt);
      mkdirSync(dirname(abs), { recursive: true });
      // A rewrite (not an append) would drop turns: keep the previous version next to it.
      if (found && replaced && old) renameSync(found, `${found}.gen${old.generation}`);
      source.path = this.rel(abs);
      atomicWrite(abs, serializeSource(source));
      if (source.conversation) this.noteConversation(source.client, source.conversation, source.id);
      return { source, created: !old, added, replaced, grew: rel.grew, redactions: reds };
    });
  }

  get(client: string, id: string): Source | null {
    const source = this.getStored(client, id);
    return source ? publicSource(source) : null;
  }

  /** By vault-relative path or by `client:id`. */
  find(ref: string): Source | null {
    const source = this.findStored(ref);
    return source ? publicSource(source) : null;
  }

  private findStored(ref: string): StoredSource | null {
    if (ref.endsWith('.md')) return this.readStored(join(this.root, ref));
    const i = ref.indexOf(':');
    if (i > 0) {
      const hit = this.getStored(ref.slice(0, i), ref.slice(i + 1));
      if (hit) return hit;
    }
    // A bare id: search every client.
    const candidates = this.list().filter((s) => s.id === ref || s.id.startsWith(ref));
    for (const { path } of candidates) {
      const hit = this.readStored(join(this.root, path));
      if (hit && (hit.id === ref || hit.id.startsWith(ref))) return hit;
    }
    return null;
  }

  /** Envelopes only (turns empty), newest first. */
  list(filter: { client?: string; since?: string } = {}): Source[] {
    const out: Source[] = [];
    const walk = (dir: string) => {
      let entries;
      try { entries = readdirSync(dir, { withFileTypes: true }); } catch { return; }
      for (const e of entries) {
        const p = join(dir, e.name);
        if (e.isDirectory()) walk(p);
        else if (e.name.endsWith('.md')) {
          const s = readEnvelope(p, this.rel(p));
          if (s && (!filter.client || s.client === filter.client) && (!filter.since || s.updatedAt >= filter.since)) out.push(s);
        }
      }
    };
    walk(filter.client ? join(this.dir(), safeSourceName(filter.client)) : this.dir());
    return out.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  /** Physical source segments, for provenance and each segment's visibility. */
  getAppChatSources(conversationId: string): Source[] {
    return this.appChatFiles(conversationId).map(publicSource);
  }

  listAppChats(): Source[] {
    const groups = new Map<string, Source[]>();
    for (const source of this.list({ client: APP_CLIENT })) {
      const key = source.conversation ?? source.id;
      const group = groups.get(key) ?? [];
      group.push(source);
      groups.set(key, group);
    }
    return [...groups].map(([key, files]) => this.appChatSummary(key, files));
  }

  getAppChat(conversationId: string): Source | null {
    const files = this.appChatFiles(conversationId);
    if (!files.length) return null;
    const origin = this.appOrigin();
    const turns = files.flatMap((source) => {
      if (!origin || !hasAppProof(source, origin)) return source.turns;
      return source.appTurns.flatMap((meta) => appTurnOf(source, meta).messages);
    });
    return { ...this.appChatSummary(conversationId, files), turns, turnCount: turns.length };
  }

  private appChatFiles(conversationId: string): StoredSource[] {
    return this.list({ client: APP_CLIENT })
      .filter((source) => (source.conversation ?? source.id) === conversationId)
      .flatMap((source) => this.readStored(join(this.root, source.path)) ?? [])
      .sort((a, b) => a.occurredAt.localeCompare(b.occurredAt) || a.path.localeCompare(b.path));
  }

  private appChatSummary(conversationId: string, files: Source[]): Source {
    const latest = files.reduce((a, b) => a.updatedAt >= b.updatedAt ? a : b);
    const earliest = files.reduce((a, b) => a.occurredAt <= b.occurredAt ? a : b);
    return {
      ...publicSource(latest), id: conversationId, conversation: conversationId, occurredAt: earliest.occurredAt,
      visibility: files.reduce((current, source) => morePrivate(current, source.visibility), latest.visibility),
      localOnly: files.some((source) => source.localOnly), extract: files.every((source) => source.extract),
      turns: [], turnCount: files.reduce((total, source) => total + source.turnCount, 0),
    };
  }

  update(ref: string, patch: Partial<Pick<SourceEnvelope, 'extract' | 'visibility' | 'ended' | 'space' | 'localOnly'>>): Source {
    return this.lock(() => {
      const s = this.findStored(ref);
      if (!s) throw new Error(`no source ${ref}`);
      const origin = s.extractionOwner === 'app-turn' && this.appOrigin();
      if (origin && hasAppProof(s, origin)) {
        const now = new Date().toISOString();
        const updated: LocalAppSource = {
          ...s,
          extract: patch.extract ?? s.extract, visibility: patch.visibility ?? s.visibility, ended: patch.ended ?? s.ended,
          space: patch.space ?? s.space, localOnly: patch.localOnly ?? s.localOnly,
          updatedAt: s.updatedAt > now ? s.updatedAt : now,
        };
        if (s.extract === updated.extract && s.visibility === updated.visibility && s.ended === updated.ended
          && s.space === updated.space && s.localOnly === updated.localOnly) return publicSource(s);
        const canceled = this.cancelAppExtraction(updated);
        this.writeAppSource(updated, origin);
        this.finishSourceRevocation(canceled);
        return publicSource(updated);
      }
      const next: StoredSource = { ...s, ...patch };
      atomicWrite(join(this.root, s.path), serializeSource(next));
      return publicSource(next);
    });
  }

  remove(ref: string): Source {
    return this.lock(() => {
      const s = this.findStored(ref);
      if (!s) throw new Error(`no source ${ref}`);
      rmSync(join(this.root, s.path), { force: true });
      const origin = s.extractionOwner === 'app-turn' && this.appOrigin();
      if (origin && hasAppProof(s, origin)) this.clearAppPlans(s.appTurns.map((turn) => appTurnOf(s, turn)));
      if (s.conversation) this.conversations?.get(s.client)?.get(s.conversation)?.delete(s.id);
      if (s.client === 'dsh') {
        const dshDir = dshTranscriptsPath(this.root);
        rmSync(dshTranscriptFile(this.root, s.id), { force: true });
        rmSync(join(dshDir, `${safeSourceName(s.id)}.jsonl`), { force: true });
      }
      return publicSource(s);
    });
  }

  /** Bytes on disk, for status. */
  size(): { count: number; bytes: number } {
    let count = 0; let bytes = 0;
    const walk = (dir: string) => {
      let entries;
      try { entries = readdirSync(dir, { withFileTypes: true }); } catch { return; }
      for (const e of entries) {
        const p = join(dir, e.name);
        if (e.isDirectory()) walk(p);
        else if (e.name.endsWith('.md')) { count += 1; bytes += statSync(p).size; }
      }
    };
    walk(this.dir());
    return { count, bytes };
  }
}

/** Plain text for the extractor, and the user's own words separately (for quote checks). */
export function renderForExtraction(turns: Turn[]): { text: string; ownWords: string } {
  const label: Record<TurnRole, string> = { user: '用户', assistant: '助手', pasted: '用户粘贴的内容（不是用户自己的话）' };
  return {
    text: turns.map((t) => `${label[t.role]}：${t.text}`).join('\n\n'),
    ownWords: turns.filter((t) => t.role === 'user').map((t) => t.text).join('\n'),
  };
}

export interface Window { key: string; start: number; end: number; closed: boolean; at?: string }

/** Idle time after which an open conversation's last window is processed anyway. */
export const IDLE_CLOSE_MS = 30 * 60_000;

/**
 * Split turns into extraction windows of about `maxChars`, at turn boundaries,
 * starting at turn `from` (the pipeline's cursor). Boundaries depend only on
 * the turns before them, so appending turns never moves an earlier window.
 * The last window is closed when the conversation ended, went idle, or the
 * window is full.
 */
export function windowsOf(
  source: Pick<Source, 'turns' | 'ended' | 'updatedAt'>,
  maxChars = 24_000,
  now = Date.now(),
  from = 0,
): Window[] {
  const out: Window[] = [];
  let start = Math.max(0, from); let size = 0;
  for (let i = start; i < source.turns.length; i += 1) {
    const len = source.turns[i]!.text.length + 8;
    if (i > start && size + len > maxChars) {
      out.push({ key: `${start}-${i}`, start, end: i, closed: true, at: source.turns[start]?.at });
      start = i; size = 0;
    }
    size += len;
  }
  if (start < source.turns.length) {
    const idle = now - Date.parse(source.updatedAt) > IDLE_CLOSE_MS;
    out.push({
      key: `${start}-${source.turns.length}`, start, end: source.turns.length,
      closed: source.ended || idle || size >= maxChars, at: source.turns[start]?.at,
    });
  }
  return out;
}
