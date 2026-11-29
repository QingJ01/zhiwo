import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { atomicWrite } from './fsutil.js';
import { scanMemoryText } from './guard.js';
import { contentHash } from './history.js';
import { spaceOfPath } from './index-db.js';
import { statePath } from './layout.js';
import { parseItem, serializeItem, stripRecordOperations } from './markdown.js';
import type { Channel, Fidelity, SourceEnvelope, Turn } from './sources.js';
import { isValidSpace, type Item } from './types.js';
import type { Vault } from './vault.js';

/**
 * Cross-device incremental sync over HTTP (`zhiwo sync` + `/v1/sync/*`):
 * transfers signed-token JSON bundles of non-`vault` Markdown records and
 * non-`local_only` sources rather than attempting to git-merge binary SQLite DBs.
 */

export interface SyncRecordEntry {
  id: string;
  relPath: string;
  updated: string;
  rev: number;
  hash: string;
  text: string;
}

export interface SyncSourceEntry {
  id: string;
  client: string;
  channel: Channel;
  kind: 'session' | 'doc' | 'chat';
  fidelity: Fidelity;
  occurredAt: string;
  updatedAt: string;
  space: string;
  visibility: 'derive' | 'agents' | 'public';
  ended: boolean;
  extract: boolean;
  title?: string;
  conversation?: string;
  extractionOwner?: SourceEnvelope['extractionOwner'];
  turns: Turn[];
}

export interface SyncBundle {
  version: 1;
  serverTime: string;
  records: SyncRecordEntry[];
  sources?: SyncSourceEntry[];
  /** Dedicated to marked sources so an old receiver cannot process them as ordinary sources. */
  appTurnSources?: SyncSourceEntry[];
}

export interface SyncApplyResult {
  created: number;
  updated: number;
  unchanged: number;
  keptLocal: number;
  heldOnScan: number;
  skippedInvalid: number;
  sourcesAdded: number;
}

export interface SyncRunResult {
  url: string;
  dryRun: boolean;
  pulled?: SyncApplyResult & { count: number };
  pushed?: SyncApplyResult & { count: number };
}

interface SyncCursor {
  lastPull?: string;
  lastPush?: string;
  lastAppTurnPull?: string;
  lastAppTurnPush?: string;
}

type SyncState = Record<string, SyncCursor>;

export const APP_TURN_SYNC_HEADER = 'x-zhiwo-app-turn-sources';
export const APP_TURN_SYNC_CURSOR = 'app_turn_since';

const SYNC_FILE = 'sync.json';
const STATUSES_TO_SYNC = ['active', 'hypothesis', 'superseded', 'retracted', 'forgotten'];

function readSyncState(root: string): SyncState {
  try {
    const raw = JSON.parse(readFileSync(statePath(root, SYNC_FILE), 'utf8'));
    return raw && typeof raw === 'object' && !Array.isArray(raw) ? raw as SyncState : {};
  } catch {
    return {};
  }
}

function archiveRevisionMarker(item: Item) {
  return item.recordOperations?.find(({ action, rev }) => rev === item.rev && (action === 'replaced' || action === 'dependency-review'));
}

/** An archive replacement can be interrupted after writing the old side and its dependents. */
function isPendingArchiveRevision(vault: Vault, item: Item, pending: Map<string, boolean>): boolean {
  const marker = archiveRevisionMarker(item);
  if (!marker) return false;
  const cached = pending.get(marker.key);
  if (cached !== undefined) return cached;
  const replaced = (target?: Item) => target?.recordOperations?.some(({ key, action }) => key === marker.key && action === 'replaced');
  const target = marker.action === 'replaced' ? item : item.evidence
    .filter(({ ref }) => ref.startsWith('item:'))
    .map(({ ref }) => vault.getCurrent(ref.slice('item:'.length))?.item)
    .find(replaced);
  const replacementId = target?.supersededBy;
  if (!replacementId) return false;
  const finalized = (replacement?: Item | null) => replacement?.recordOperations?.some(({ action, key }) => key === marker.key && action === 'superseded');
  const incomplete = !finalized(vault.getCurrent(replacementId)?.item) && !vault.revisions(replacementId)
    .some(({ text, path }) => finalized(parseItem(text, spaceOfPath(path) ?? item.space)));
  pending.set(marker.key, incomplete);
  return incomplete;
}

export function collectSyncBundle(
  vault: Vault,
  opts: { since?: string; includeSources?: boolean; appTurnSince?: string } = {},
): SyncBundle {
  const since = opts.since?.trim() || undefined;
  // An empty app-turn cursor requests a first full fetch. Its inclusive bound also covers writes
  // in the same millisecond as the snapshot, or after the ordinary cursor already advanced.
  const appTurnSince = opts.appTurnSince?.trim();
  let serverTime = new Date().toISOString();
  const records: SyncRecordEntry[] = [];
  const pendingArchives = new Map<string, boolean>();
  for (const h of vault.list({ statuses: STATUSES_TO_SYNC, limit: 100_000 })) {
    if (h.item.visibility === 'vault') continue;
    if (since && h.item.updated <= since && !archiveRevisionMarker(h.item)) continue;
    let text: string;
    try { text = readFileSync(join(vault.root, h.path), 'utf8'); } catch { continue; }
    const current = parseItem(text, h.item.space);
    if (!current || current.id !== h.item.id || current.visibility === 'vault' || !STATUSES_TO_SYNC.includes(current.status)) continue;
    if (isPendingArchiveRevision(vault, current, pendingArchives)) {
      // The old and dependent revisions keep their original timestamps after recovery.
      // The ordinary cursor is exclusive, so pin it just before this revision.
      const timestamp = Date.parse(current.updated);
      if (Number.isFinite(timestamp)) {
        const before = new Date(timestamp - 1).toISOString();
        if (before < serverTime) serverTime = before;
      }
      continue;
    }
    if (since && current.updated <= since) continue;
    if (current.recordOperations?.length || text.includes('record_operations')) text = stripRecordOperations(text);
    records.push({
      id: current.id,
      relPath: h.path,
      updated: current.updated,
      rev: current.rev ?? 1,
      hash: contentHash(text),
      text,
    });
  }
  const sources: SyncSourceEntry[] = [];
  const appTurnSources: SyncSourceEntry[] = [];
  if (opts.includeSources) {
    const eligible = (s: SourceEnvelope): boolean => s.visibility !== 'vault' && !s.localOnly
      && (s.extractionOwner ? appTurnSince === undefined || s.updatedAt >= appTurnSince : !since || s.updatedAt > since);
    for (const env of vault.sources.list()) {
      if (!eligible(env)) continue;
      if (env.extractionOwner && appTurnSince === undefined) {
        // Old clients track a single cursor. Hold it at the oldest deferred source
        // so replay remains possible after upgrading, even if other data was sent.
        if (env.turnCount && env.updatedAt < serverTime) serverTime = env.updatedAt;
        continue;
      }
      const full = vault.sources.get(env.client, env.id);
      if (!full || !full.turns.length || !eligible(full) || full.extractionOwner !== env.extractionOwner) continue;
      const target = full.extractionOwner ? appTurnSources : sources;
      target.push({
        id: full.id,
        client: full.client,
        channel: full.channel,
        kind: full.kind,
        fidelity: full.fidelity,
        occurredAt: full.occurredAt,
        updatedAt: full.updatedAt,
        space: full.space,
        visibility: full.visibility as 'derive' | 'agents' | 'public',
        ended: full.ended,
        extract: full.extract,
        ...(full.title ? { title: full.title } : {}),
        ...(full.conversation ? { conversation: full.conversation } : {}),
        ...(full.extractionOwner ? { extractionOwner: full.extractionOwner } : {}),
        turns: full.turns.map(({ role, text, at }) => ({ role, text, ...(at ? { at } : {}) })),
      });
    }
  }
  return {
    version: 1, serverTime, records,
    ...(opts.includeSources ? { sources, ...(appTurnSince !== undefined ? { appTurnSources } : {}) } : {}),
  };
}

function validSyncTurn(t: Turn): boolean {
  return !!t && (t.role === 'user' || t.role === 'assistant' || t.role === 'pasted') && typeof t.text === 'string'
    && (t.at === undefined || (typeof t.at === 'string' && /^\S+$/.test(t.at)));
}

function applySyncSources(
  vault: Vault,
  out: SyncApplyResult,
  sources: SyncSourceEntry[] | undefined,
  extractionOwner?: SourceEnvelope['extractionOwner'],
): void {
  if (!Array.isArray(sources)) return;
  for (const s of sources) {
    if (!s || typeof s.id !== 'string' || !s.id || typeof s.client !== 'string' || !s.client
      || s.extractionOwner !== extractionOwner || (extractionOwner && s.client !== 'app')
      || !Array.isArray(s.turns) || !s.turns.length || !s.turns.every(validSyncTurn)
      || !['derive', 'agents', 'public'].includes(s.visibility) || (s as { localOnly?: boolean }).localOnly
      || typeof s.occurredAt !== 'string' || typeof s.updatedAt !== 'string' || typeof s.space !== 'string' || !isValidSpace(s.space)) {
      out.skippedInvalid += 1;
      continue;
    }
    const r = vault.sources.ingestSynced({
      id: s.id, client: s.client, channel: s.channel, kind: s.kind, fidelity: s.fidelity,
      occurredAt: s.occurredAt, updatedAt: s.updatedAt, space: s.space, visibility: s.visibility,
      ended: s.ended, extract: s.extract, title: s.title, conversation: s.conversation,
    }, s.turns, extractionOwner);
    if (!r) out.keptLocal += 1;
    else if (r.created || r.added > 0) out.sourcesAdded += 1;
  }
}

export function applySyncBundle(vault: Vault, bundle: SyncBundle): SyncApplyResult {
  const out: SyncApplyResult = {
    created: 0, updated: 0, unchanged: 0, keptLocal: 0, heldOnScan: 0, skippedInvalid: 0, sourcesAdded: 0,
  };
  if (!bundle || !Array.isArray(bundle.records)) return out;
  vault.batch(() => {
    for (const entry of bundle.records) {
      if (!entry || typeof entry.relPath !== 'string' || typeof entry.text !== 'string') {
        out.skippedInvalid += 1;
        continue;
      }
      const rel = entry.relPath.replace(/\\/g, '/').replace(/^\/+/, '');
      if (rel.includes('..') || !rel.startsWith('spaces/')) {
        out.skippedInvalid += 1;
        continue;
      }
      const space = spaceOfPath(rel);
      if (!space || !isValidSpace(space)) {
        out.skippedInvalid += 1;
        continue;
      }
      let parsed = parseItem(entry.text, space);
      if (!parsed || parsed.id !== entry.id || parsed.visibility === 'vault') {
        out.skippedInvalid += 1;
        continue;
      }
      let rawText = entry.text;
      if (parsed.recordOperations?.length || rawText.includes('record_operations')) {
        rawText = stripRecordOperations(rawText);
        parsed = { ...parsed, recordOperations: undefined };
      }
      if (!parsed.heldFor) {
        const hit = scanMemoryText([parsed.title, parsed.body, ...parsed.evidence.map((e) => e.quote ?? '')].join('\n'))[0];
        if (hit) {
          parsed = { ...parsed, status: 'hypothesis', heldFor: `injection:${hit.pattern}` };
          rawText = serializeItem(parsed);
          out.heldOnScan += 1;
        }
      }
      const status = vault.applySyncedItem(rawText, parsed, rel);
      if (status === 'created') out.created += 1;
      else if (status === 'updated') out.updated += 1;
      else if (status === 'unchanged') out.unchanged += 1;
      else out.keptLocal += 1;
    }
  });
  applySyncSources(vault, out, bundle.sources);
  applySyncSources(vault, out, bundle.appTurnSources, 'app-turn');
  if (out.created || out.updated || out.sourcesAdded) {
    vault.activity({
      action: 'sync',
      detail: `新增 ${out.created}，更新 ${out.updated}，来源 ${out.sourcesAdded}${out.heldOnScan ? `，扣住 ${out.heldOnScan}` : ''}`,
    });
  }
  return out;
}

export async function syncWithRemote(
  vault: Vault,
  opts: {
    url?: string;
    token?: string;
    direction?: 'both' | 'pull' | 'push';
    includeSources?: boolean;
    dryRun?: boolean;
    fetchImpl?: typeof fetch;
  } = {},
): Promise<SyncRunResult> {
  const rawUrl = (opts.url ?? process.env.ZHIWO_SYNC_URL ?? '').trim().replace(/\/+$/, '');
  if (!rawUrl || !/^https?:\/\//i.test(rawUrl)) {
    throw new Error('需要同步服务地址（zhiwo sync https://<服务器> 或设置 ZHIWO_SYNC_URL）');
  }
  const token = (opts.token ?? process.env.ZHIWO_TOKEN ?? '').trim();
  if (!token) throw new Error('需要访问 token（--token 或 ZHIWO_TOKEN，由 zhiwo token create 生成）');
  const fetchFn = opts.fetchImpl ?? fetch;
  const direction = opts.direction ?? 'both';
  const includeSources = opts.includeSources === true;
  const dryRun = opts.dryRun === true;
  const cur = readSyncState(vault.root)[rawUrl] ?? {};
  const progress: SyncCursor = {};
  const result: SyncRunResult = { url: rawUrl, dryRun };
  const headers = { authorization: `Bearer ${token}`, 'content-type': 'application/json' };
  let peerSupportsAppTurns: boolean | undefined;

  if (direction === 'both' || direction === 'pull') {
    const qs = new URLSearchParams();
    if (cur.lastPull) qs.set('since', cur.lastPull);
    if (includeSources) {
      qs.set('include_sources', '1');
      qs.set(APP_TURN_SYNC_CURSOR, cur.lastAppTurnPull ?? '');
    }
    const resp = await fetchFn(`${rawUrl}/v1/sync/pull?${qs}`, { headers });
    if (!resp.ok) throw new Error(`同步拉取失败（HTTP ${resp.status}）：${await resp.text()}`);
    const bundle = await resp.json() as SyncBundle;
    peerSupportsAppTurns = resp.headers.get(APP_TURN_SYNC_HEADER) === '1';
    if (!includeSources) bundle.sources = undefined;
    if (!includeSources || !peerSupportsAppTurns) bundle.appTurnSources = undefined;
    if (dryRun) {
      result.pulled = {
        count: bundle.records.length,
        created: bundle.records.filter((r) => !vault.get(r.id)).length,
        updated: bundle.records.filter((r) => !!vault.get(r.id)).length,
        unchanged: 0, keptLocal: 0, heldOnScan: 0, skippedInvalid: 0,
        sourcesAdded: (bundle.sources?.length ?? 0) + (bundle.appTurnSources?.length ?? 0),
      };
    } else {
      const applied = applySyncBundle(vault, bundle);
      result.pulled = { count: bundle.records.length, ...applied };
      progress.lastPull = bundle.serverTime;
      if (Array.isArray(bundle.appTurnSources)) progress.lastAppTurnPull = bundle.serverTime;
    }
  }

  if (direction === 'both' || direction === 'push') {
    const { appTurnSources, ...ordinaryBundle } = collectSyncBundle(vault, {
      since: cur.lastPush, includeSources, appTurnSince: includeSources ? cur.lastAppTurnPush ?? '' : undefined,
    });
    const pushUrl = `${rawUrl}/v1/sync/push`;
    if (peerSupportsAppTurns === undefined && appTurnSources?.length) {
      const capabilities = await fetchFn(pushUrl, { method: 'OPTIONS' }).catch(() => null);
      peerSupportsAppTurns = !!capabilities?.ok && capabilities.headers.get(APP_TURN_SYNC_HEADER) === '1';
    }
    const bundle: SyncBundle = { ...ordinaryBundle, ...(peerSupportsAppTurns && appTurnSources ? { appTurnSources } : {}) };
    if (dryRun) {
      result.pushed = {
        count: bundle.records.length, created: 0, updated: bundle.records.length,
        unchanged: 0, keptLocal: 0, heldOnScan: 0, skippedInvalid: 0,
        sourcesAdded: (bundle.sources?.length ?? 0) + (bundle.appTurnSources?.length ?? 0),
      };
    } else {
      const resp = await fetchFn(pushUrl, {
        method: 'POST', headers, body: JSON.stringify(bundle),
      });
      if (!resp.ok) throw new Error(`同步推送失败（HTTP ${resp.status}）：${await resp.text()}`);
      const ack = await resp.json() as { serverTime: string; apply: SyncApplyResult };
      result.pushed = { count: bundle.records.length, ...ack.apply };
      progress.lastPush = ack.serverTime < bundle.serverTime ? ack.serverTime : bundle.serverTime;
      // This lane's timestamps belong to this vault. A remote clock can run ahead of ours.
      if (bundle.appTurnSources && resp.headers.get(APP_TURN_SYNC_HEADER) === '1') progress.lastAppTurnPush = bundle.serverTime;
    }
  }

  if (!dryRun) {
    vault.locked(() => {
      const state = readSyncState(vault.root);
      state[rawUrl] = { ...state[rawUrl], ...progress };
      atomicWrite(statePath(vault.root, SYNC_FILE), `${JSON.stringify(state, null, 2)}\n`);
    });
  }
  return result;
}
