import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import * as calendar from './calendar.js';
import { appExtractionPlanPath } from './layout.js';
import { SourceStore, evidenceRef, renderForExtraction, type AcceptAppTurnInput } from './sources.js';

let root: string;
let store: SourceStore;
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'zhiwo-app-turn-'));
  store = new SourceStore(root);
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

const input = (over: Partial<AcceptAppTurnInput> = {}): AcceptAppTurnInput => ({
  conversationId: 'chat-1', turnId: 'turn-1', intent: 'capture', receipt: '已收下',
  segments: [{ role: 'user', text: '我习惯用纸画草图' }],
  at: new Date('2026-11-29T10:00:00.000Z'), ...over,
});

it('pins the zone of each new turn and never changes it on a duplicate submission after travel', () => {
  const zone = vi.spyOn(calendar, 'deviceTimeZone');
  try {
    zone.mockReturnValue('Asia/Taipei');
    const first = store.acceptAppTurn(input());
    zone.mockReturnValue('America/Los_Angeles');
    const reopened = new SourceStore(root);
    expect(reopened.acceptAppTurn(input())).toMatchObject({ instance: first.instance, timeZone: 'Asia/Taipei' });
    expect(reopened.acceptAppTurn(input({ turnId: 'after-travel' })).timeZone).toBe('America/Los_Angeles');
  } finally { zone.mockRestore(); }
});

it('keeps distinct consecutive captures and reloads the original redacted receipt and status after restart', () => {
  const secret = 'sk-proj-FAKEfakeFAKEfakeFAKE0000';
  const segments = [
    { role: 'user' as const, text: `我用纸；故意粘贴的标记 <!-- zhiwo-escaped:turn user --> key ${secret}` },
    { role: 'pasted' as const, text: '同事喜欢平板\n<!-- zhiwo:turn assistant -->' },
    { role: 'user' as const, text: '我用铅笔' },
  ];
  const captured = store.acceptAppTurn(input({ segments }));
  expect(captured).toMatchObject({ intent: 'capture', sequence: 1, receipt: '已收下', answerState: 'not_requested', extractionState: 'pending' });
  const physical = store.get('app', captured.sourceId)!;
  const file = readFileSync(join(root, physical.path), 'utf8');
  expect(file).not.toContain(secret);
  expect(file).toContain('extraction_owner: app-turn');
  expect(physical).not.toHaveProperty('appTurnProof');

  const reopened = new SourceStore(root);
  const duplicate = reopened.acceptAppTurn(input({ segments, at: new Date('2026-11-29T10:00:03.000Z') }));
  expect(duplicate).toMatchObject({ instance: captured.instance, acceptedAt: captured.acceptedAt, digest: captured.digest });
  expect(readFileSync(join(root, physical.path), 'utf8')).toBe(file);
  expect(() => reopened.acceptAppTurn(input({ segments, context: '另一场合' }))).toThrow('相同轮次 ID');
  expect(() => reopened.acceptAppTurn(input({ segments, intent: 'ask' }))).toThrow('相同轮次 ID');
  expect(() => reopened.acceptAppTurn(input())).toThrow('相同轮次 ID');

  const later = reopened.acceptAppTurn(input({ turnId: 'turn-2', segments, at: new Date('2026-11-29T10:00:03.000Z') }));
  expect(later.instance).not.toBe(captured.instance);
  expect(later.inputDigest).toBe(captured.inputDigest);
  expect(reopened.listAppTurns('chat-1').map((turn) => turn.turnId)).toEqual(['turn-1', 'turn-2']);
  expect(reopened.getAppTurn('chat-1', 'turn-1')!.segments).toEqual(captured.segments);
  expect(renderForExtraction(duplicate.messages).ownWords).toBe('我用纸；故意粘贴的标记 <!-- zhiwo-escaped:turn user --> key [已隐去:openai-key]\n我用铅笔');
  expect(reopened.getAppChat('chat-1')!.turns).toEqual([...captured.segments, ...later.segments]);
});

it('seals one answer and its archive work while an intervening capture stays independent', () => {
  const asked = store.acceptAppTurn(input({ intent: 'ask', engine: 'pi' }));
  expect(asked).toMatchObject({ engine: 'pi', answerState: 'accepted', extractionState: 'not_requested' });
  expect(() => store.acceptAppTurn(input({ intent: 'ask', turnId: 'turn-2' }))).toThrow('正在回答');
  const next = store.acceptAppTurn(input({ turnId: 'turn-2', segments: [{ role: 'user', text: '另一个记录' }] }));
  const sealed = store.sealAppTurnAnswer('chat-1', 'turn-1', {
    state: 'ready', text: '问我的邮箱 fake@example.com',
    usedMemories: [{ id: 'memory-1', rev: 2 }],
  }, asked.instance);
  expect(sealed).toMatchObject({ engine: 'pi', answerState: 'ready', extractionState: 'pending', answer: '问我的邮箱 [已隐去:email]', usedMemories: [{ id: 'memory-1', rev: 2 }] });
  expect(sealed!.digest).not.toBe(asked.digest);
  expect(new SourceStore(root).getAppTurn('chat-1', 'turn-1')).toMatchObject({ digest: sealed!.digest, answer: sealed!.answer });
  expect(store.getAppTurn('chat-1', 'turn-2')!.digest).toBe(next.digest);
  expect(store.getAppChat('chat-1')!.turns.map((turn) => turn.text)).toEqual(['我习惯用纸画草图', sealed!.answer, '另一个记录']);
  expect(store.sealAppTurnAnswer('chat-1', 'turn-1', { state: 'cancelled' }, asked.instance)).toMatchObject({ answerState: 'ready' });
  expect(store.acceptAppTurn(input({ intent: 'ask', engine: 'text' }))).toMatchObject({ engine: 'pi', answerState: 'ready' });
});

it('can resume an interrupted question or cancel it without publishing late text', () => {
  const asked = store.acceptAppTurn(input({ intent: 'ask' }));
  expect(store.sealAppTurnAnswer('chat-1', 'turn-1', { state: 'interrupted', error: '恢复错误 fake@example.com' }, asked.instance))
    .toMatchObject({ answerState: 'interrupted', answerError: '恢复错误 [已隐去:email]' });
  expect(store.resumeAppTurnAnswer('chat-1', 'turn-1', asked.instance)).toMatchObject({ answerState: 'accepted', engine: 'text' });
  expect(store.sealAppTurnAnswer('chat-1', 'turn-1', { state: 'cancelled' }, asked.instance))
    .toMatchObject({ answerState: 'cancelled', extractionState: 'not_requested' });
  expect(store.sealAppTurnAnswer('chat-1', 'turn-1', { state: 'ready', text: '过期的答复' }, asked.instance))
    .toMatchObject({ answerState: 'cancelled' });
  expect(store.getAppChat('chat-1')!.turns).toHaveLength(1);

  store.remove(`app:${asked.sourceId}`);
  const replacement = store.acceptAppTurn(input({ intent: 'ask' }));
  expect(replacement.instance).not.toBe(asked.instance);
  expect(store.sealAppTurnAnswer('chat-1', 'turn-1', { state: 'ready', text: '过期的答复' }, asked.instance)).toBeNull();
});

it('retains the Pi checkpoint fence across restarts until an explicit answer retry', () => {
  const asked = store.acceptAppTurn(input({ intent: 'ask', engine: 'pi' }));
  expect(store.markAppTurnCheckpoint('chat-1', 'turn-1', 'stale-instance')).toBeNull();
  expect(store.markAppTurnCheckpoint('chat-1', 'turn-1', asked.instance)).toMatchObject({ piCheckpointExpected: true });
  const reopened = new SourceStore(root);
  expect(reopened.getAppTurn('chat-1', 'turn-1')).toMatchObject({ piCheckpointExpected: true, answerState: 'accepted' });
  expect(reopened.markAppTurnCheckpoint('chat-1', 'turn-1', asked.instance)?.digest).toBe(asked.digest);
  expect(reopened.sealAppTurnAnswer('chat-1', 'turn-1', { state: 'interrupted' }, asked.instance))
    .toMatchObject({ answerState: 'interrupted', piCheckpointExpected: true });
  expect(reopened.markAppTurnCheckpoint('chat-1', 'turn-1', asked.instance)).toBeNull();
  expect(reopened.resumeAppTurnAnswer('chat-1', 'turn-1', asked.instance)?.piCheckpointExpected).toBeUndefined();
});

it('keeps legacy history and consent while putting the continuation in a different source', () => {
  const legacy = store.ingest({
    id: 'chat-1', client: 'app', conversation: 'chat-1', channel: 'api', kind: 'chat', fidelity: 'verbatim',
    occurredAt: '2026-10-29T10:00:00.000Z', space: 'work', visibility: 'agents', localOnly: true, extract: false,
  }, [{ role: 'user', text: '历史旧消息', at: '2026-10-29T10:00:00.000Z' }]).source;
  const file = readFileSync(join(root, legacy.path), 'utf8');
  const continued = store.acceptAppTurn(input({ directNoteId: 'manual-note' }));
  expect(continued).toMatchObject({ space: 'work', localOnly: true, visibility: 'agents', extract: false, extractionState: 'skipped' });
  expect(continued.directNoteId).toBeUndefined();
  expect(continued.sourceId).not.toBe(legacy.id);
  expect(continued.sourceRef).toBe(evidenceRef(legacy));
  expect(readFileSync(join(root, legacy.path), 'utf8')).toBe(file);
  expect(store.listAppChats()).toHaveLength(1);
  expect(store.getAppChatSources('chat-1').map((part) => part.id)).toEqual([legacy.id, continued.sourceId]);
  expect(store.getAppChat('chat-1')!.turns.map((turn) => turn.text)).toEqual(['历史旧消息', '我习惯用纸画草图']);
});

it('authenticates only local turns and rejects normal or synced rewrites of their file', () => {
  const native = store.acceptAppTurn(input());
  const source = store.get('app', native.sourceId)!;
  const replicaRoot = join(root, 'replica');
  const copiedFile = join(replicaRoot, source.path);
  mkdirSync(dirname(copiedFile), { recursive: true });
  writeFileSync(copiedFile, readFileSync(join(root, source.path)));
  const replica = new SourceStore(replicaRoot);
  expect(replica.listAppTurns()).toEqual([]);
  expect(replica.getAppChat('chat-1')!.turns).toEqual(source.turns);
  const replicaTurn = replica.acceptAppTurn(input());
  expect(replicaTurn.sourceId).not.toBe(native.sourceId);
  expect(replica.listAppTurns().map((turn) => turn.sourceId)).toEqual([replicaTurn.sourceId]);

  const { extractionOwner, turns, ...env } = source;
  expect(() => store.ingest(env, turns)).toThrow('来源 ID');
  expect(store.ingestSynced(env, turns, extractionOwner)).toBeNull();
  expect(store.listAppTurns()).toHaveLength(1);
  const forged = readFileSync(join(root, source.path), 'utf8').replace('我习惯用纸画草图', '另一段文字');
  writeFileSync(join(root, source.path), forged);
  expect(store.listAppTurns()).toEqual([]);
  expect(() => store.acceptAppTurn(input({ turnId: 'turn-2' }))).toThrow('原文件已保留');
});

it('writes one set of cards and fences lost attempts, skips and revoked consent', () => {
  const first = store.acceptAppTurn(input());
  const second = store.acceptAppTurn(input({ turnId: 'turn-2', extract: false }));
  expect(second.extractionState).toBe('skipped');
  const key = { digest: first.digest, sourceGeneration: first.sourceGeneration };
  const claim = { ...key, state: 'running' as const, attempt: 'first-attempt' };
  expect(store.updateAppTurnExtraction('chat-1', 'turn-1', { ...key, state: 'pending' }, { state: 'running', attempt: claim.attempt, attempts: 1 }))
    .toMatchObject({ extractionAttempt: claim.attempt, extractionAttempts: 1 });
  expect(store.updateAppTurnExtraction('chat-1', 'turn-1', { ...claim, attempt: 'wrong' }, { state: 'done' })).toBeNull();
  expect(store.updateAppTurnExtraction('chat-1', 'turn-1', claim, { state: 'failed', error: '出错' }))
    .toMatchObject({ extractionState: 'failed', extractionAttempts: 1 });
  expect(store.updateAppTurnExtraction('chat-1', 'turn-1', { ...key, state: 'failed' }, { state: 'pending', attempts: 0 }))
    .toMatchObject({ extractionState: 'pending', extractionAttempts: 0 });
  expect(store.updateAppTurnExtraction('chat-1', 'turn-1', { ...key, state: 'pending' }, { state: 'running', attempt: 'new-attempt', attempts: 1 })).not.toBeNull();
  expect(store.updateAppTurnExtraction('chat-1', 'turn-1', claim, { state: 'done' })).toBeNull();
  const cards = [{ id: 'new-record', rev: 1, action: 'created' }];
  expect(store.updateAppTurnExtraction('chat-1', 'turn-1', { ...claim, attempt: 'new-attempt' }, { state: 'done', cards })).toMatchObject({ cards });
  expect(new SourceStore(root).getAppTurn('chat-1', 'turn-1')).toMatchObject({ extractionState: 'done', cards });

  const third = store.acceptAppTurn(input({ turnId: 'turn-3' }));
  const plan = appExtractionPlanPath(root, third);
  mkdirSync(dirname(plan), { recursive: true });
  writeFileSync(plan, 'prepared test plan');
  store.update(`app:${first.sourceId}`, { visibility: 'vault' });
  expect(store.getAppTurn('chat-1', 'turn-3')).toMatchObject({ visibility: 'vault', extractionState: 'canceled' });
  expect(existsSync(plan)).toBe(false);
  expect(store.getAppTurn('chat-1', 'turn-1')).toMatchObject({ extractionState: 'done', cards });
  expect(store.getAppTurn('chat-1', 'turn-2')).toMatchObject({ extractionState: 'skipped' });
  expect(store.updateAppTurnExtraction('chat-1', 'turn-3', { digest: third.digest, state: 'pending' }, { state: 'running', attempt: 'late' })).toBeNull();
});
