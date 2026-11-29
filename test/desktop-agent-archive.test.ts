import { execFileSync } from 'node:child_process';
import type { AppChatTurnInput, AppChatTurnKey } from '@zhiwo/app-api';
import type { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { readReceipts, Vault } from '@zhiwo/core';
import { expect, it, vi } from 'vitest';
import { connectMcp, makeWorkspace, runManualArchive, startBackend, startModel, type ModelCall } from './desktop-agent-support.js';

const reported = '同事推荐改为平板';
const paper = '我习惯用纸画草图';
const pencil = '我在桌上常备木铅笔';
const utterance = `${reported}，${paper}。${pencil}。`;
const wrong = '画草图时偏好平板';

function preference(content: string, quote: string, relation = 'new') {
  return { title: content, content, facet: 'preference', kind: 'trait', basis: 'stated', relation, source_excerpt: quote };
}

function complete({ response }: ModelCall, memories: unknown[]) {
  response.writeHead(200, { 'content-type': 'application/json' });
  response.end(JSON.stringify({ choices: [{ message: { content: JSON.stringify({ memories }) }, finish_reason: 'stop' }] }));
}

const capture = (key: AppChatTurnKey, text: string): AppChatTurnInput => ({
  ...key, intent: 'capture', parts: [{ kind: 'typed', text }],
});

it('retains the capture zone when another process archives after travel and after midnight', async () => {
  const workspace = makeWorkspace();
  const core = new URL('../packages/core/dist/index.js', import.meta.url).href;
  execFileSync(process.execPath, ['--input-type=module', '-e', `
    const { Vault } = await import(process.argv[1]);
    const vault = Vault.open(process.argv[2]);
    try {
      vault.sources.acceptAppTurn({ conversationId: 'travel', turnId: 'meal', intent: 'capture',
        at: new Date('2026-11-29T16:04:00Z'), segments: [{ role: 'user', text: '昨晚吃了汉堡' }] });
    } finally { vault.close(); }
  `, core, workspace.root], { env: { HOME: workspace.home, TZ: 'Asia/Taipei' } });
  const model = await startModel();
  const backend = startBackend(workspace, { endpoint: model.baseUrl, timeZone: 'America/Los_Angeles' });
  await backend.call('archiveWake');
  const call = await model.call(0);
  expect(call.body.messages.at(-1)?.content).toContain('recorded on 2026-11-30 in Asia/Taipei');
  complete(call, [{ title: '2026-11-28 ate a hamburger', content: 'On 2026-11-28, the user ate a hamburger.',
    basis: 'stated', kind: 'episode', facet: 'note', eventDate: '2026-11-28', source_excerpt: 'ate a hamburger' }]);
  await vi.waitFor(async () => {
    const turn = await backend.call('get', { conversationId: 'travel', turnId: 'meal' });
    expect(turn?.savedCards).toHaveLength(1);
    expect(turn?.savedCards[0]).toMatchObject({ body: '昨晚吃了汉堡', eventDate: '2026-11-29', status: 'active' });
  });
});

it('recovers the original archive cards after hard exits and exposes only established memories to permitted MCP clients', async () => {
  const workspace = makeWorkspace();
  const model = await startModel();
  const endpoint = model.baseUrl;
  const key = { conversationId: 'archive-acceptance', turnId: 'archive-first' };
  const nextKey = { conversationId: key.conversationId, turnId: 'archive-second' };
  const nextText = '这是一条可以在后台整理期间继续提交的速记。';
  const initial = Vault.open(workspace.root);
  const old = initial.remember({
    title: '白板草图', body: '画草图时偏好白板', facet: 'preference', space: 'personal', source: 'user',
  }).item;
  const work = initial.remember({ body: '展台上画草图时使用模板线框', facet: 'fact', space: 'work', source: 'user' }).item;
  initial.setClientPolicy('cursor', { spaces: ['work'], permissions: ['read'] });
  initial.close();

  const first = startBackend(workspace, { endpoint });
  const accepted = await first.call('submit', capture(key, utterance));
  expect(accepted).toMatchObject({ ...key, status: 'ready', extraction: 'pending', input: utterance, savedCards: [] });
  expect(await first.call('submit', capture(key, utterance))).toEqual(accepted);
  await expect(first.call('submit', capture(key, '同一轮次不能换文字。'))).rejects.toThrow();
  const beforeWake = Vault.open(workspace.root);
  expect(readReceipts(beforeWake)).toEqual([]);
  beforeWake.close();
  expect(model.calls).toHaveLength(0);
  expect(await first.call('searchCalls')).toBe(0);

  const recall = async (client: Client) => {
    const reply = await client.callTool({ name: 'recall', arguments: { query: '画草图' } });
    expect(reply.isError).not.toBe(true);
    return JSON.stringify(reply.content);
  };
  const before = await connectMcp(workspace);
  expect(await recall(before)).not.toContain(paper);
  await before.close();
  await runManualArchive(workspace, endpoint);
  expect(model.calls).toHaveLength(0);
  expect(await first.kill()).toBe('SIGKILL');

  const draining = startBackend(workspace, { endpoint });
  expect(await draining.call('get', key)).toEqual(accepted);
  await draining.call('archiveWake');
  const held = await model.call(0);
  expect(held.body.stream).not.toBe(true);
  expect(held.body.messages.map((m) => m.content).join('\n')).toContain(utterance);
  const second = await draining.call('submit', capture(nextKey, nextText));
  expect(second).toMatchObject({ ...nextKey, extraction: 'pending', input: nextText });
  expect((await draining.call('history', { conversationId: key.conversationId })).turns.map((turn) => turn.input)).toEqual([utterance, nextText]);
  expect(model.calls).toHaveLength(1);
  expect(await draining.kill()).toBe('SIGKILL');

  const applying = startBackend(workspace, { endpoint, crashAfterEffect: paper });
  await applying.call('archiveWake');
  const resumed = await model.call(1);
  expect(resumed.body.messages.map((m) => m.content).join('\n')).toContain(utterance);
  resumed.response.writeHead(400).end('Scripted model failure');
  await vi.waitFor(async () => {
    expect(await applying.call('get', key)).toMatchObject({ extraction: 'failed', extractionError: expect.any(String) });
  });
  expect((await applying.call('get', nextKey))?.extraction).toBe('pending');
  const retries = await Promise.all([applying.call('retryExtraction', key), applying.call('retryExtraction', key)]);
  for (const result of retries) expect(result?.extraction).toMatch(/^(pending|running)$/);
  const retried = await model.call(2);
  const existing = retried.body.messages.map((m) => m.content).join('\n').match(/^\[(\d+)\] 白板草图/m);
  expect(existing).not.toBeNull();
  complete(retried, [
    preference(paper, paper),
    preference(pencil, pencil),
    preference(wrong, '改为平板', `updates:${existing![1]}`),
    preference(reported, '改为平板'),
  ]);
  expect(await applying.exited).toBe('SIGKILL');

  const partial = Vault.open(workspace.root);
  const written = partial.list({ spaces: ['personal'] }).map((r) => r.item).find((item) => item.body === paper)!;
  expect(written).toMatchObject({ status: 'active', evidence: [expect.objectContaining({ quote: paper })] });
  expect(partial.list({ spaces: ['personal'] }).some((r) => r.item.body === pencil)).toBe(false);
  partial.close();

  const noNotification = startBackend(workspace, { endpoint, crashBeforeNotification: key.turnId });
  await noNotification.call('archiveWake');
  expect(await noNotification.exited).toBe('SIGKILL');
  expect(model.calls.filter((call) => call.body.messages.some((m) => m.content?.includes(utterance)))).toHaveLength(3);

  const reopened = startBackend(workspace, { endpoint });
  const recovered = await reopened.call('get', key);
  expect(recovered).toMatchObject({ status: 'ready', extraction: 'done', input: utterance });
  expect(recovered?.savedCards.map((item) => item.body).sort()).toEqual([paper, pencil, reported].sort());
  expect(recovered?.savedCards.find((item) => item.body === paper)).toMatchObject({ id: written.id, rev: written.rev });
  expect(recovered?.savedCards.find((item) => item.body === reported)?.facet).toBe('fact');
  await reopened.call('archiveWake');
  const next = await model.call(3);
  expect(next.body.messages.map((m) => m.content).join('\n')).toContain(nextText);
  complete(next, []);
  await vi.waitFor(async () => {
    expect(await reopened.call('get', nextKey)).toMatchObject({ extraction: 'done', savedCards: [], hypothesisCards: [] });
  });
  await reopened.call('retryExtraction', key);
  await runManualArchive(workspace, endpoint);

  const audit = Vault.open(workspace.root);
  try {
    const personal = audit.list({ spaces: ['personal'], statuses: ['active', 'hypothesis'] }).map((r) => r.item);
    expect(personal.filter((item) => item.body === paper)).toHaveLength(1);
    expect(audit.get(written.id)?.item.evidence).toEqual([{
      ref: `source:app:${key.conversationId}`, quote: paper, at: accepted.acceptedAt,
    }]);
    expect(audit.readActivity({ id: written.id }).filter((entry) => entry.action === 'remember')).toHaveLength(1);
    expect(personal.find((item) => item.id === old.id)?.status).toBe('active');
    expect(personal.some((item) => item.body === wrong && item.status === 'active')).toBe(false);
    expect(model.calls).toHaveLength(4);

    const mcp = await connectMcp(workspace);
    const otherScope = await connectMcp(workspace, 'cursor');
    const scoped = await recall(otherScope);
    expect(scoped).toContain(work.body);
    expect(scoped).not.toContain(paper);
    const found = await recall(mcp);
    expect(found).toContain(paper);
    expect(found).not.toContain(wrong);
    const source = await mcp.callTool({ name: 'lookup_source', arguments: { query: reported } });
    expect(JSON.stringify(source.content)).not.toContain(reported);

    audit.updateItem(written.id, { visibility: 'vault' });
    await vi.waitFor(async () => expect(await recall(mcp)).not.toContain(paper));
  } finally {
    audit.close();
  }
}, 35_000);

it('saves a no-model capture once and keeps explicit lookup local with or without a configured model', async () => {
  const workspace = makeWorkspace();
  const offline = startBackend(workspace);
  const key = { conversationId: 'offline-acceptance', turnId: 'offline-note' };
  const note = '蓝色网格本适合线稿计划';
  const written = await offline.call('submit', capture(key, note));
  expect(written.extraction).toBe('done');
  expect(written.savedCards).toHaveLength(1);
  expect(written.savedCards[0]?.body).toBe(note);
  expect(await offline.call('submit', capture(key, note))).toEqual(written);

  const lookup = capture({ ...key, turnId: 'lookup-shortcut' }, '? 蓝色网格本');
  const before = await offline.call('submit', lookup);
  expect(before.intent).toBe('lookup');
  expect(before.usedMemories.map((item) => item.id)).toContain(written.savedCards[0]?.id);
  await offline.kill();

  const model = await startModel();
  const online = startBackend(workspace, { endpoint: model.baseUrl });
  expect(await online.call('submit', capture(key, note))).toEqual(written);
  const after = await online.call('submit', lookup);
  expect(after.usedMemories.map((item) => item.id)).toEqual(before.usedMemories.map((item) => item.id));
  const disk = Vault.open(workspace.root);
  try {
    expect(disk.sources.listAppTurns(key.conversationId).map((turn) => turn.turnId)).toEqual([key.turnId]);
  } finally {
    disk.close();
  }
  expect(model.calls).toHaveLength(0);
}, 15_000);
