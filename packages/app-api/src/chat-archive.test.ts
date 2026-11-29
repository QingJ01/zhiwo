import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Vault, readReceipts, statePath, updateEnvFile, type AppTurn } from '@zhiwo/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ChatArchiveWorker, retryChatExtraction, type ChatArchiveUpdate } from './chat-archive.js';
import { createAppApi } from './index.js';

let root: string;
const workers: ChatArchiveWorker[] = [];
const sentence = '我每天都用纸笔画草图';

beforeEach(() => {
  for (const key of ['ZHIWO_LLM_PROVIDER', 'ZHIWO_LLM_BASE_URL', 'ZHIWO_LLM_API_KEY', 'ZHIWO_LLM_MODEL',
    'ZHIWO_LLM_NO_JSON_MODE', 'ZHIWO_LLM_EXTRA_BODY', 'ANTHROPIC_API_KEY', 'OPENAI_API_KEY', 'GEMINI_API_KEY']) {
    vi.stubEnv(key, undefined);
  }
  root = mkdtempSync(join(tmpdir(), 'zhiwo-chat-archive-'));
  Vault.init(root);
});

afterEach(async () => {
  await Promise.all(workers.splice(0).map((worker) => worker.close()));
  rmSync(root, { recursive: true, force: true });
  vi.unstubAllEnvs();
});

function withVault<T>(run: (vault: Vault) => T): T {
  const vault = Vault.open(root);
  try { return run(vault); } finally { vault.close(); }
}

function accept(conversationId = 'test-chat', turnId = 'turn-1', localOnly = false, text = sentence): AppTurn {
  return withVault((vault) => vault.sources.acceptAppTurn({
    conversationId, turnId, intent: 'capture', segments: [{ role: 'user', text }], localOnly,
  }));
}

function get({ conversationId, turnId }: ChatArchiveUpdate): AppTurn | null {
  return withVault((vault) => vault.sources.getAppTurn(conversationId, turnId));
}

function key(turn: AppTurn): ChatArchiveUpdate {
  return { conversationId: turn.conversationId, turnId: turn.turnId };
}

function worker(fetchImpl: typeof fetch, onUpdate?: (update: ChatArchiveUpdate) => void): ChatArchiveWorker {
  const instance = new ChatArchiveWorker(root, { fetchImpl, onUpdate });
  workers.push(instance);
  instance.wake();
  return instance;
}

function model(baseUrl = 'http://127.0.0.1:3210/v1'): void {
  updateEnvFile(root, { ZHIWO_LLM_PROVIDER: 'openai', ZHIWO_LLM_BASE_URL: baseUrl, ZHIWO_LLM_API_KEY: 'fake-local-test-key' });
}

function completion(memories: unknown[] = []): Response {
  return Response.json({ choices: [{ message: { content: JSON.stringify({ memories }) }, finish_reason: 'stop' }] });
}

const preference = {
  title: sentence, content: sentence, facet: 'preference', kind: 'trait', basis: 'stated',
  relation: 'new', source_excerpt: sentence,
};

const answerDetail = 'ZXQFixture 专属参考记录';

function askUsingMemory() {
  return withVault((vault) => {
    const record = vault.remember({ body: answerDetail, source: 'user', facet: 'note', space: 'personal' }).item;
    const accepted = vault.sources.acceptAppTurn({
      conversationId: 'ask-archive', turnId: 'answer-1', intent: 'ask', segments: [{ role: 'user', text: sentence }],
    });
    const turn = vault.sources.sealAppTurnAnswer(accepted.conversationId, accepted.turnId, {
      state: 'ready', text: `引用内容 ${answerDetail}`, usedMemories: [{ id: record.id, rev: record.rev ?? 1 }],
    });
    return { record, turn: turn! };
  });
}

describe('desktop archive worker', () => {
  it('recalls a quoted paraphrase of a capture and holds both long-term generalizations for confirmation', async () => {
    model();
    vi.stubEnv('ZHIWO_EMBED_OFF', '1');
    const input = 'codex 很蠢';
    const opinion = {
      title: '用户认为 codex 很蠢',
      content: '用户直接表达了对工具 codex 的负面评价：认为它很蠢。',
      facet: 'thinking', kind: 'fact', basis: 'stated', relation: 'new', source_excerpt: input,
    };
    const inferredThinking = {
      ...opinion, title: '用户习惯从单次失误评价工具', content: '用户一贯会根据 codex 的一次失误否定整个工具。',
      kind: 'trait', basis: 'inferred',
    };
    const overstatedPreference = {
      ...opinion, title: '用户长期拒绝 AI 编程助手', content: '用户认为 codex 很蠢，并且长期拒绝使用任何 AI 编程助手。',
      facet: 'fact',
    };
    const fetch = vi.fn<typeof globalThis.fetch>(async () => completion([opinion, inferredThinking, overstatedPreference]));
    const api = createAppApi({ vaultRoot: () => root, fetchImpl: fetch });
    const turn = { conversationId: 'capture-opinion', turnId: 'opinion' };

    expect(await api.submitAppTurn({ ...turn, intent: 'capture', parts: [{ kind: 'typed', text: input }] })).toMatchObject({
      input, extraction: 'pending', savedCards: [], hypothesisCards: [],
    });
    expect(fetch).not.toHaveBeenCalled();
    worker(fetch);

    const archived = await vi.waitFor(async () => {
      const current = await api.getAppTurn(turn);
      expect(current?.extraction).toBe('done');
      return current!;
    });
    expect(archived.savedCards).toMatchObject([{
      title: opinion.title, body: opinion.content, status: 'active', basis: 'stated',
      evidence: [{ ref: `source:app:${turn.conversationId}`, quote: input }],
    }]);
    expect(archived.hypothesisCards).toHaveLength(2);
    expect(archived.hypothesisCards).toEqual(expect.arrayContaining([
      expect.objectContaining({ body: inferredThinking.content, status: 'hypothesis', basis: 'inferred' }),
      expect.objectContaining({ body: overstatedPreference.content, status: 'hypothesis', basis: 'inferred' }),
    ]));

    const lookup = await api.submitAppTurn({
      conversationId: turn.conversationId, turnId: 'opinion-lookup', intent: 'lookup',
      parts: [{ kind: 'typed', text: '? codex' }],
    });
    expect(lookup.usedMemories.map((memory) => memory.id)).toEqual(archived.savedCards.map((memory) => memory.id));
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('requires a loopback model for local-only turns and keeps untrusted writes held on retry', async () => {
    model('https://remote-model.example/v1');
    const turn = accept('restricted-chat', 'secure-turn', true);
    const fetch = vi.fn<typeof globalThis.fetch>(async (_input, init) => {
      expect(init?.redirect).toBe('error');
      return completion([preference]);
    });
    const archive = worker(fetch);
    await vi.waitFor(() => expect(get(turn)?.extractionState).toBe('blocked'));
    expect(get(turn)?.extractionError).toMatch(/本地模型/);
    expect(fetch).not.toHaveBeenCalled();

    model();
    withVault((vault) => vault.setTrust('app', 'untrusted'));
    withVault((vault) => retryChatExtraction(vault, turn.conversationId, turn.turnId));
    archive.wake();
    await vi.waitFor(() => expect(get(turn)?.extractionState).toBe('done'));
    const [card] = get(turn)!.cards;
    expect(fetch).toHaveBeenCalledExactlyOnceWith('http://127.0.0.1:3210/v1/chat/completions', expect.anything());
    expect(card?.action).toBe('held');
    expect(withVault((vault) => vault.get(card!.id)?.item)).toMatchObject({ status: 'hypothesis', heldFor: 'untrusted-client:app' });
  });

  it('fences a competing worker and cancels a running request without waiting for the transport', async () => {
    model();
    const turn = accept();
    const next = accept(turn.conversationId, 'turn-2', false, '我习惯晚上整理笔记');
    const events: ChatArchiveUpdate[] = [];
    let signal: AbortSignal | null | undefined;
    const originalFetch = vi.fn<typeof globalThis.fetch>(async (_input, init) => {
      if (!signal) {
        signal = init?.signal;
        return new Promise<Response>(() => {});
      }
      return completion();
    });
    const original = worker(originalFetch, (update) => events.push(update));
    await vi.waitFor(() => expect(originalFetch).toHaveBeenCalledTimes(1));
    expect(get(turn)?.extractionState).toBe('running');
    expect(get(next)?.extractionState).toBe('pending');
    expect(existsSync(statePath(root, 'app-extract.lock'))).toBe(true);

    const peerFetch = vi.fn<typeof globalThis.fetch>(async () => completion());
    const peer = worker(peerFetch);
    // The proposed owner is already active and a second wake must not send the same turn.
    peer.wake();
    await new Promise((resolve) => setTimeout(resolve, 25));
    expect(peerFetch).not.toHaveBeenCalled();
    withVault((vault) => retryChatExtraction(vault, turn.conversationId, turn.turnId, 'cancel'));
    original.wake();
    await vi.waitFor(() => expect(get(next)?.extractionState).toBe('done'));
    expect(signal?.aborted).toBe(true);
    expect(get(turn)?.extractionState).toBe('canceled');
    expect(get(next)?.cards).toEqual([]);
    expect(events).toContainEqual(key(next));
    expect(originalFetch).toHaveBeenCalledTimes(2);
    expect(peerFetch).not.toHaveBeenCalled();
    await original.close();
    expect(existsSync(statePath(root, 'app-extract.lock'))).toBe(false);
  });

  it('uses fresh source visibility and rejects permission changes before applying prepared candidates', async () => {
    model();
    const turn = accept();
    let respond: undefined | ((response: Response) => void);
    const fetch = vi.fn<typeof globalThis.fetch>(() => new Promise((resolve) => { respond = resolve; }));
    const archive = worker(fetch);
    await vi.waitFor(() => expect(fetch).toHaveBeenCalledTimes(1));
    withVault((vault) => vault.setClientPolicy('app', { preset: 'strict-readonly' }));
    respond!(completion([preference]));
    // This path needs no new IPC wake to notice the policy changed in flight.
    await vi.waitFor(() => expect(get(turn)?.extractionState).toBe('blocked'));
    expect(withVault((vault) => vault.list({}))).toEqual([]);

    withVault((vault) => {
      vault.setClientPolicy('app', { preset: 'full' });
      retryChatExtraction(vault, turn.conversationId, turn.turnId);
    });
    archive.wake();
    await vi.waitFor(() => expect(fetch).toHaveBeenCalledTimes(2));
    withVault((vault) => vault.sources.update(`app:${turn.sourceId}`, { visibility: 'vault' }));
    respond!(completion([preference]));
    await vi.waitFor(() => expect(get(turn)?.extractionState).toBe('canceled'));
    await archive.close();
    expect(withVault((vault) => vault.list({}))).toEqual([]);
    expect(existsSync(statePath(root, 'app-extract'))).toBe(false);
  });

  it('leaves a failed conversation head in order while another conversation can finish', async () => {
    model();
    const broken = accept('first', 'turn-1');
    const second = accept('first', 'turn-2', false, '稍后再整理这条');
    const other = accept('second', 'turn-1', false, '可以先整理另一个会话');
    const secretInError = 'token=fixture-only-should-not-be-stored';
    const fetch = vi.fn<typeof globalThis.fetch>(async (_input, init) => (
      String(init?.body).includes(sentence) ? new Response(secretInError, { status: 400 }) : completion()
    ));
    const archive = worker(fetch);
    await vi.waitFor(() => expect(get(other)?.extractionState).toBe('done'));
    expect(get(broken)).toMatchObject({ extractionState: 'failed', extractionError: '归档模型请求失败（HTTP 400）。' });
    expect(get(second)?.extractionState).toBe('pending');
    expect(fetch).toHaveBeenCalledTimes(2);

    withVault((vault) => retryChatExtraction(vault, broken.conversationId, broken.turnId, 'cancel'));
    archive.wake();
    await vi.waitFor(() => expect(get(second)?.extractionState).toBe('done'));
    expect(fetch).toHaveBeenCalledTimes(3);
  });

  it('persists the backoff deadline and retries a transient model response', async () => {
    model();
    const turn = accept();
    const fetch = vi.fn<typeof globalThis.fetch>(async () => completion());
    fetch.mockResolvedValueOnce(new Response('slow down', { status: 429 }));
    worker(fetch);
    await vi.waitFor(() => expect(get(turn)).toMatchObject({
      extractionState: 'failed', extractionAttempts: 1, extractionRetryAt: expect.any(String),
    }));
    expect(Date.parse(get(turn)!.extractionRetryAt!)).toBeGreaterThan(Date.now());
    await vi.waitFor(() => expect(get(turn)).toMatchObject({ extractionState: 'done', extractionAttempts: 2 }), { timeout: 3000 });
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('records only the available record version admitted to the model request', async () => {
    model();
    const { visible, privateItem } = withVault((vault) => ({
      visible: vault.remember({ body: sentence, title: '已分享纸笔习惯', space: 'personal', facet: 'preference', source: 'user' }).item,
      privateItem: vault.remember({ body: sentence, title: '内部草图记号', space: 'personal', facet: 'note', visibility: 'vault', source: 'user' }).item,
    }));
    const turn = accept();
    const fetch = vi.fn<typeof globalThis.fetch>(async (_input, init) => {
      expect(String(init?.body)).toContain(visible.title);
      expect(String(init?.body)).not.toContain(privateItem.title);
      return completion();
    });
    worker(fetch);
    await vi.waitFor(() => expect(get(turn)?.extractionState).toBe('done'));
    expect(withVault((vault) => readReceipts(vault))).toEqual([expect.objectContaining({
      ids: [visible.id], versions: [`${visible.id}@${visible.rev}`], tool: 'app-extract', appChat: expect.objectContaining(key(turn)),
    })]);
  });

  it('keeps the archive prompt and redacts an opaque credential echoed by the model', async () => {
    model();
    const override = 'fixture override of archive input';
    const fixtureCredential = 'fake-local-test-key';
    updateEnvFile(root, { ZHIWO_LLM_EXTRA_BODY: JSON.stringify({ messages: [{ role: 'user', content: override }], temperature: 0.1 }) });
    const turn = accept();
    const fetch = vi.fn<typeof globalThis.fetch>(async (_input, init) => {
      expect(String(init?.body)).toContain(sentence);
      expect(String(init?.body)).not.toContain(override);
      expect(JSON.parse(String(init?.body)).temperature).toBe(0.1);
      return completion([{ ...preference, title: fixtureCredential, content: fixtureCredential }]);
    });
    worker(fetch);
    await vi.waitFor(() => expect(get(turn)?.extractionState).toBe('done'));
    const [card] = get(turn)!.cards;
    const item = withVault((vault) => vault.get(card!.id)?.item);
    expect(item?.status).toBe('hypothesis');
    expect(item?.body).toContain('[已隐去:api-key]');
    expect(JSON.stringify(item)).not.toContain(fixtureCredential);
  });

  it('archives only the original user segments when the stored answer has a withdrawn dependency', async () => {
    model();
    const { turn, record } = askUsingMemory();
    withVault((vault) => vault.updateItem(record.id, { visibility: 'vault' }));
    const fetch = vi.fn<typeof globalThis.fetch>(async (_input, init) => {
      expect(String(init?.body)).toContain(sentence);
      expect(String(init?.body)).not.toContain(answerDetail);
      return completion([preference]);
    });
    worker(fetch);
    await vi.waitFor(() => expect(get(turn)?.extractionState).toBe('done'));
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(get(turn)?.cards).toHaveLength(1);
    expect(withVault((vault) => readReceipts(vault))).toEqual([]);
  });

  it('omits an answer after a record was hand-edited with the original revision number', async () => {
    model();
    const { turn, record } = askUsingMemory();
    const path = withVault((vault) => join(root, vault.getCurrent(record.id)!.path));
    writeFileSync(path, readFileSync(path, 'utf8').replaceAll(answerDetail, '更新后的资料内容'));
    const fetch = vi.fn<typeof globalThis.fetch>(async (_input, init) => {
      expect(String(init?.body)).toContain(sentence);
      expect(String(init?.body)).not.toContain(answerDetail);
      return completion();
    });
    worker(fetch);
    await vi.waitFor(() => expect(get(turn)?.extractionState).toBe('done'));
    expect(withVault((vault) => vault.getCurrent(record.id)?.item.rev)).toBe(record.rev);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('drops results from an answer whose dependency changes in flight and retries with the user input', async () => {
    model();
    const { turn, record } = askUsingMemory();
    let respond: undefined | ((response: Response) => void);
    const fetch = vi.fn<typeof globalThis.fetch>(async (_input, init) => {
      expect(String(init?.body)).not.toContain(answerDetail);
      return completion();
    });
    fetch.mockImplementationOnce((_input, init) => {
      expect(String(init?.body)).toContain(answerDetail);
      return new Promise((resolve) => { respond = resolve; });
    });
    worker(fetch);
    await vi.waitFor(() => expect(fetch).toHaveBeenCalledTimes(1));
    withVault((vault) => vault.updateItem(record.id, { visibility: 'vault' }));
    respond!(completion([preference]));
    await vi.waitFor(() => expect(get(turn)).toMatchObject({ extractionState: 'failed', extractionError: expect.stringContaining('引用') }));
    await vi.waitFor(() => expect(get(turn)?.extractionState).toBe('done'), { timeout: 3000 });
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(get(turn)?.cards).toEqual([]);
    expect(withVault((vault) => readReceipts(vault)).map((receipt) => receipt.ids)).toEqual([[record.id]]);
  });

  it('rechecks answer dependencies when resuming a manifest saved before its first effect', async () => {
    model();
    const { turn, record } = askUsingMemory();
    const effect = vi.spyOn(Vault.prototype, 'rememberOnce').mockImplementationOnce(() => { throw new Error('test interrupted during apply'); });
    const fetch = vi.fn<typeof globalThis.fetch>(async () => completion([preference]));
    const first = worker(fetch);
    try {
      await vi.waitFor(() => expect(get(turn)?.extractionState).toBe('failed'));
    } finally {
      effect.mockRestore();
      await first.close();
    }
    withVault((vault) => {
      vault.updateItem(record.id, { visibility: 'vault' });
      retryChatExtraction(vault, turn.conversationId, turn.turnId);
    });
    worker(fetch);
    await vi.waitFor(() => expect(get(turn)).toMatchObject({ extractionState: 'blocked', extractionError: expect.stringContaining('引用') }));
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(get(turn)?.cards).toEqual([]);
  });
});
