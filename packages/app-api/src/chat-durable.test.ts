import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { embedderFromEnv, embedText, readReceipts, statePath, Vault, VectorCache } from '@zhiwo/core';
import { supportsPiRuntime } from '@zhiwo/pi-runtime/host';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { claimDurableChat, runDurableChat } from './chat-durable.js';

const ENV = {
  ZHIWO_LLM_PROVIDER: 'openai',
  ZHIWO_LLM_BASE_URL: 'http://localhost:14892/v1',
  ZHIWO_LLM_MODEL: 'mock-scripted-model',
};
const reply = '这一轮经过脚本模型回答。';

function modelToolCall(): Response {
  return Response.json({ choices: [{
    index: 0, finish_reason: 'tool_calls', message: { role: 'assistant', tool_calls: [{
      type: 'function', id: 'call_scripted', function: { name: 'recall', arguments: '{"query":"草图"}' },
    }] },
  }] });
}

describe.skipIf(!supportsPiRuntime())('Pi handoff checkpoints', () => {
  let root: string;
  let release: (() => void) | null;

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'zhiwo-durable-handoff-'));
    Vault.init(root);
    release = claimDurableChat(root);
    expect(release).toBeTypeOf('function');
  });

  afterEach(() => {
    release?.();
    rmSync(root, { recursive: true, force: true });
  });

  function fixture() {
    const fetchImpl = vi.fn<typeof fetch>(async () => Response.json({
      choices: [{ index: 0, message: { role: 'assistant', content: reply }, finish_reason: 'stop' }],
    }));
    const options: Parameters<typeof runDurableChat>[0] = {
      root,
      conversationId: 'test-conversation',
      turnId: 'test-turn',
      instance: 'test-source-instance',
      incognito: false,
      env: () => ENV,
      fetchImpl,
      signal: new AbortController().signal,
      onDelta: () => {},
      prepareRequest: () => ({
        messages: [
          { role: 'user', content: 'assistant_previous_history_id_0483177' },
          { role: 'assistant', content: '此前已回答。' },
          { role: 'user', content: '简洁地回答这一轮' },
        ],
        localOnly: true,
      }),
      onReady: () => { throw new Error('simulated source write failure'); },
    };
    return { fetchImpl, options };
  }

  function runtimeFiles(): string {
    const path = statePath(root, 'app-runtime');
    const dirs = readdirSync(path);
    expect(dirs).toHaveLength(1);
    return join(path, dirs[0]!);
  }

  it('explains incompatible reasoning with a tool request and keeps its contents out of storage', async () => {
    const { options } = fixture();
    const hidden = 'synthetic-reasoning-for-this-test';
    const fetchImpl = vi.fn<typeof fetch>(async () => {
      const body = await modelToolCall().json() as { choices: { message: Record<string, unknown> }[] };
      body.choices[0]!.message.reasoning_content = hidden;
      return Response.json(body);
    });
    await expect(runDurableChat({ ...options, fetchImpl })).rejects.toThrow('模型随工具调用返回了推理内容');
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    for (const entry of readdirSync(root, { recursive: true, withFileTypes: true })) {
      if (entry.isFile()) expect(readFileSync(join(entry.parentPath, entry.name)).includes(hidden)).toBe(false);
    }
  });

  it('preserves an already-complete reply for handoff after model settings are removed', async () => {
    const { fetchImpl, options } = fixture();
    await expect(runDurableChat(options)).rejects.toThrow('回答已经生成');
    const database = readFileSync(join(runtimeFiles(), 'session.sqlite'));
    expect(database.includes(Buffer.from('assistant_previous_history_id_0483177'))).toBe(false);
    expect(database.includes(Buffer.from(ENV.ZHIWO_LLM_MODEL))).toBe(false);
    expect(database.includes(Buffer.from(ENV.ZHIWO_LLM_BASE_URL))).toBe(false);
    expect(fetchImpl).toHaveBeenCalledTimes(1);

    release?.();
    release = claimDurableChat(root);
    const onReady = vi.fn(() => true);
    await runDurableChat({
      ...options,
      env: () => ({}),
      prepareRequest: (handoff) => {
        expect(handoff?.allowLocalOnly).toBe(true);
        return options.prepareRequest(handoff);
      },
      onReady,
    });
    expect(onReady).toHaveBeenCalledWith({ reply, usedMemories: [], sentToCloud: false });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(readdirSync(statePath(root, 'app-runtime'))).toEqual([]);
  });

  it('marks a missing started checkpoint interrupted before the provider can run', async () => {
    const { fetchImpl, options } = fixture();
    await expect(runDurableChat(options)).rejects.toThrow('回答已经生成');
    rmSync(join(runtimeFiles(), 'session.sqlite'));
    await expect(runDurableChat(options)).rejects.toMatchObject({ state: 'interrupted' });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('detects a completely removed runtime folder and only restarts after an explicit retry', async () => {
    const { fetchImpl, options } = fixture();
    const { conversationId, turnId } = options;
    const vault = Vault.open(root);
    try {
      const turn = vault.sources.acceptAppTurn({
        conversationId, turnId, intent: 'ask', engine: 'pi', extract: false,
        segments: [{ role: 'user', text: '简洁地回答这一轮' }],
      });
      const withSource = {
        ...options,
        instance: turn.instance,
        prepareRequest: (handoff?: { allowLocalOnly: boolean }) => ({
          ...options.prepareRequest(handoff),
          checkpointExpected: vault.sources.getAppTurn(conversationId, turnId)?.piCheckpointExpected,
        }),
        onCheckpoint: () => Boolean(vault.sources.markAppTurnCheckpoint(conversationId, turnId, turn.instance)),
      };
      await expect(runDurableChat(withSource)).rejects.toThrow('回答已经生成');
      expect(vault.sources.getAppTurn(conversationId, turnId)?.piCheckpointExpected).toBe(true);
      rmSync(runtimeFiles(), { recursive: true });
      await expect(runDurableChat(withSource)).rejects.toMatchObject({ state: 'interrupted' });
      expect(fetchImpl).toHaveBeenCalledTimes(1);

      vault.sources.sealAppTurnAnswer(conversationId, turnId, { state: 'interrupted' }, turn.instance);
      vault.sources.resumeAppTurnAnswer(conversationId, turnId, turn.instance);
      await runDurableChat({
        ...withSource,
        onReady: ({ reply, usedMemories }) => Boolean(vault.sources.sealAppTurnAnswer(
          conversationId, turnId, { state: 'ready', text: reply, usedMemories }, turn.instance,
        )),
      });
      expect(vault.sources.getAppTurn(conversationId, turnId)?.answerState).toBe('ready');
      expect(fetchImpl).toHaveBeenCalledTimes(2);
    } finally {
      vault.close();
    }
  });

  it('gates resumed sends and their derived arguments after a memory version is withdrawn', async () => {
    const { options } = fixture();
    const vault = Vault.open(root);
    const record = vault.remember({
      source: 'user', facet: 'preference', space: 'personal', body: '草图存放在纸盒',
    }).item;
    const abort = new AbortController();
    let secondPayload!: (body: string) => void;
    const reachedSecond = new Promise<string>((resolve) => { secondPayload = resolve; });
    const fetchImpl = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(modelToolCall())
      .mockImplementation((_url, init) => new Promise<Response>((_resolve, reject) => {
        const signal = init?.signal;
        secondPayload(String(init?.body));
        signal?.addEventListener('abort', () => reject(signal.reason), { once: true });
      }));
    const session = runDurableChat({ ...options, fetchImpl, signal: abort.signal });
    try {
      expect(await reachedSecond).toContain(record.body);
      abort.abort();
      await session;
      vault.updateItem(record.id, { visibility: 'vault' });
      await expect(runDurableChat({ ...options, fetchImpl })).rejects.toMatchObject({ state: 'interrupted' });
      expect(fetchImpl).toHaveBeenCalledTimes(2);
      expect(readReceipts(vault, { tool: 'recall' })).toHaveLength(1);
    } finally {
      abort.abort();
      await session.catch(() => {});
      vault.close();
    }
  });

  it.each([false, true])('embeds only one query and honors local-only dialogue ancestry (%s)', async (localHistory) => {
    const { options } = fixture();
    const env = {
      ...ENV,
      ZHIWO_EMBED_BASE_URL: 'https://scripted-embedding.test/v1',
      ZHIWO_EMBED_API_KEY: 'fake-test-embedding-credential',
    };
    const vault = Vault.open(root);
    const item = vault.remember({ source: 'user', facet: 'preference', space: 'personal', body: '草图存档用黑色活页夹' }).item;
    vault.remember({ source: 'user', facet: 'fact', space: 'work', body: '另一个项目的候选只在本地' });
    const vectors = VectorCache.for(vault);
    try { vectors.put(embedderFromEnv(env)!.id, embedText(item), Float32Array.of(1, 0)); }
    finally { vectors.close(); vault.close(); }

    let modelRequests = 0;
    const embeddingPayloads: unknown[] = [];
    const fetchImpl = vi.fn<typeof fetch>(async (url, init) => {
      if (String(url).endsWith('/embeddings')) {
        embeddingPayloads.push(JSON.parse(String(init?.body)).input);
        return Response.json({ data: [{ index: 0, embedding: [1, 0] }] });
      }
      if (modelRequests++ === 0) return modelToolCall();
      return Response.json({ choices: [{ index: 0, message: { role: 'assistant', content: reply }, finish_reason: 'stop' }] });
    });
    const onReady = vi.fn(() => true);
    await runDurableChat({
      ...options,
      env: () => env,
      prepareRequest: (handoff) => ({ ...options.prepareRequest(handoff), localOnly: false, embeddingsLocalOnly: localHistory }),
      fetchImpl,
      onReady,
    });
    expect(modelRequests).toBe(2);
    expect(embeddingPayloads).toEqual(localHistory ? [] : [['草图']]);
    expect(onReady).toHaveBeenCalledWith({ reply, usedMemories: [{ id: item.id, rev: item.rev }], sentToCloud: !localHistory });
  });
});
