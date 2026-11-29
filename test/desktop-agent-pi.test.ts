import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { AppChatTurnInput, AppChatTurnKey } from '@zhiwo/app-api';
import { DATA_NOTICE, readReceipts, statePath, Vault } from '@zhiwo/core';
import { expect, it, vi } from 'vitest';
import { filesContaining, makeWorkspace, startBackend, startModel, type ModelCall } from './desktop-agent-support.js';

function beginStream({ response }: ModelCall) {
  response.writeHead(200, { 'content-type': 'text/event-stream' });
  const emit = (delta: object, stop: string | null = null) => response.write(`data: ${JSON.stringify({
    id: 'fixture-model-response', object: 'chat.completion.chunk', created: 1700000000, model: 'fixture-local-model',
    choices: [{ index: 0, delta, finish_reason: stop }],
  })}\n\n`);
  return {
    emit,
    end(stop = 'stop') {
      emit({}, stop);
      response.end('data: [DONE]\n\n');
    },
  };
}

function respond(call: ModelCall, text: string) {
  const stream = beginStream(call);
  stream.emit({ role: 'assistant', content: text });
  stream.end();
}

function respondWithRecall(call: ModelCall, query: string) {
  const stream = beginStream(call);
  stream.emit({ role: 'assistant', tool_calls: [{
    index: 0, id: 'call_fixture_recall', type: 'function', function: { name: 'recall', arguments: '{"que' },
  }] });
  stream.emit({ tool_calls: [{ index: 0, function: { arguments: `ry":${JSON.stringify(query)}}` } }] });
  stream.end('tool_calls');
}

function sentModelText(call: ModelCall, role?: string) {
  return call.body.messages.filter((message) => !role || role === message.role).map((message) => message.content).join('\n');
}

const ask = (key: AppChatTurnKey, text: string): AppChatTurnInput => ({
  ...key, intent: 'ask', parts: [{ kind: 'typed', text }], sourceOnly: true,
});

it('restarts a Pi ask from a committed read-only tool result and records each physical delivery', async () => {
  const workspace = makeWorkspace();
  const vault = Vault.open(workspace.root);
  const record = vault.remember({ body: '画草图时习惯用纸夹固定描图纸', facet: 'preference', space: 'personal', source: 'user' }).item;
  const unrelated = vault.remember({ body: '山岚库存迁移里程碑', facet: 'fact', space: 'projects/old-inventory', source: 'user' }).item;
  vault.close();
  const model = await startModel();
  const settings = { endpoint: model.baseUrl, durable: true };
  const key = { conversationId: 'pi-acceptance', turnId: 'pi-recall' };
  const question = '我画草图时用什么固定描图纸？';
  const answer = '你画草图时用纸夹固定描图纸。';
  const redactedAnswer = `${answer}\n[已隐去:github-token]`;

  const beforeCrash = startBackend(workspace, settings);
  const interrupted = beforeCrash.call('submit', ask(key, question)).catch((error: Error) => error);
  const first = await model.call(0);
  expect(first.body.stream).toBe(true);
  expect(first.body.tools?.map(({ function: fn }) => fn?.name).sort()).toEqual(['recall', 'timeline']);
  expect(sentModelText(first)).toContain(question);
  expect(sentModelText(first)).not.toContain(record.body);
  expect(sentModelText(first)).not.toContain(unrelated.body);
  expect(await beforeCrash.call('searchCalls')).toBe(0);
  respondWithRecall(first, '画草图');

  const held = await model.call(1);
  const toolOutput = sentModelText(held, 'tool');
  expect(toolOutput).toContain(record.body);
  expect(toolOutput).toContain(DATA_NOTICE);
  expect(toolOutput).not.toContain(unrelated.body);
  expect(await beforeCrash.call('searchCalls')).toBeGreaterThan(0);
  const partial = beginStream(held);
  const oldDraft = '旧尝试的未完成片段';
  const syntheticCredential = 'ghp_FixtureOnlyNeverARealCredential0123456789';
  partial.emit({ role: 'assistant', content: `${oldDraft} ${syntheticCredential.slice(0, 9)}` });
  partial.emit({ content: syntheticCredential.slice(9) });
  await vi.waitFor(() => expect(JSON.stringify(beforeCrash.events)).toContain(oldDraft));
  expect(filesContaining(workspace.root, syntheticCredential)).toEqual([]);
  expect(await beforeCrash.kill()).toBe('SIGKILL');
  expect(await interrupted).toBeInstanceOf(Error);

  const afterCrash = startBackend(workspace, settings);
  const recovery = afterCrash.call('recover').catch((error: Error) => error);
  const replayed = await model.call(2);
  expect(replayed.body.messages.filter((message) => message.role === 'tool')).toHaveLength(1);
  expect(sentModelText(replayed, 'tool')).toBe(toolOutput);
  expect(sentModelText(replayed)).not.toContain(oldDraft);
  const final = beginStream(replayed);
  final.emit({ role: 'assistant', content: `${answer}\n${syntheticCredential.slice(0, 9)}` });
  final.emit({ content: syntheticCredential.slice(9) });
  final.end();
  expect(await recovery).not.toBeInstanceOf(Error);
  await vi.waitFor(async () => {
    expect(await afterCrash.call('get', key)).toMatchObject({ reply: redactedAnswer, status: 'ready', extraction: 'skipped' });
  });
  expect(await afterCrash.call('submit', ask(key, question))).toMatchObject({ reply: redactedAnswer, status: 'ready' });
  expect((await afterCrash.call('history', { conversationId: key.conversationId })).turns).toHaveLength(1);
  expect(await afterCrash.call('searchCalls')).toBe(0);
  expect(model.calls).toHaveLength(3);
  expect(filesContaining(workspace.root, syntheticCredential)).toEqual([]);

  const audit = Vault.open(workspace.root);
  try {
    const deliveries = readReceipts(audit).filter((entry) => entry.appChat?.turnId === key.turnId);
    expect(deliveries).toHaveLength(2);
    expect(deliveries.map((entry) => entry.versions)).toEqual([
      [`${record.id}@${record.rev}`], [`${record.id}@${record.rev}`],
    ]);
    expect(new Set(deliveries.map((entry) => entry.appChat?.attempt)).size).toBe(2);
    expect(deliveries.map((entry) => entry.appChat?.toolCallId)).toEqual(['call_fixture_recall', 'call_fixture_recall']);
  } finally {
    audit.close();
  }
}, 25_000);

it('uses an in-memory lookup during incognito ask without persisting content, index updates or receipts', async () => {
  const workspace = makeWorkspace();
  const vault = Vault.open(workspace.root);
  const before = '桌上有铜质资料盒';
  const edited = '桌上有珐琅资料盒';
  const record = vault.remember({ body: before, facet: 'fact', space: 'personal', source: 'user' }).item;
  const path = join(workspace.root, vault.get(record.id)!.path);
  vault.close();
  // A hand edit is newer than the on-disk index. Incognito can see it in an in-memory index.
  writeFileSync(path, readFileSync(path, 'utf8').replaceAll(before, edited));
  const index = statePath(workspace.root, 'index.sqlite');
  const previousIndex = readFileSync(index);
  const previousStateFiles = readdirSync(statePath(workspace.root)).sort();

  const model = await startModel();
  const backend = startBackend(workspace, { endpoint: model.baseUrl, durable: true });
  const key = { conversationId: 'private-acceptance', turnId: 'private-first', incognito: true };
  const privateInput = 'INCOGNITO_QUESTION_FIXTURE，请查我桌上的资料盒。';
  const privateAnswer = 'INCOGNITO_ANSWER_FIXTURE，你桌上是珐琅资料盒。';
  const privateTurn = backend.call('submit', ask(key, privateInput));
  const call = await model.call(0);
  expect(sentModelText(call)).toContain(privateInput);
  expect(sentModelText(call)).not.toContain(edited);
  respondWithRecall(call, '珐琅资料盒');
  const fetched = await model.call(1);
  expect(sentModelText(fetched, 'tool')).toContain(edited);
  respond(fetched, privateAnswer);
  expect(await privateTurn).toMatchObject({ reply: privateAnswer, incognito: true, status: 'ready' });

  expect((await backend.call('history', { conversationId: key.conversationId, incognito: true })).turns).toHaveLength(1);
  expect(readFileSync(index)).toEqual(previousIndex);
  expect(readdirSync(statePath(workspace.root)).sort()).toEqual(previousStateFiles);
  expect(filesContaining(workspace.root, 'INCOGNITO_')).toEqual([]);
  expect(existsSync(statePath(workspace.root, 'receipts.jsonl'))).toBe(false);
  expect((await backend.call('history', { conversationId: key.conversationId })).turns).toEqual([]);

  const normal = backend.call('submit', ask({ conversationId: 'public-acceptance', turnId: 'public-first' }, '请把下班后散步半小时写短一点。'));
  const normalCall = await model.call(2);
  expect(sentModelText(normalCall)).not.toContain('INCOGNITO_');
  expect(sentModelText(normalCall)).not.toContain(edited);
  respond(normalCall, '下班散步半小时。');
  expect(await normal).toMatchObject({ reply: '下班散步半小时。', usedMemories: [] });
  expect(existsSync(statePath(workspace.root, 'receipts.jsonl'))).toBe(false);
  expect(filesContaining(workspace.root, 'INCOGNITO_')).toEqual([]);
}, 25_000);
