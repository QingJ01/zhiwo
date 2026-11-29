import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { LlmNotConfiguredError, LlmOutputError, completeJSON, isLlmConfigured, isLlmLocal, parseJson, streamChat } from './llmClient.js';

const KEYS = ['ZHIWO_LLM_PROVIDER', 'ZHIWO_LLM_MODEL', 'ZHIWO_LLM_API_KEY', 'ZHIWO_LLM_BASE_URL', 'ZHIWO_LLM_MAX_TOKENS', 'ZHIWO_LLM_EXTRA_BODY',
  'ZHIWO_LLM_NO_JSON_MODE', 'ANTHROPIC_API_KEY', 'OPENAI_API_KEY', 'GEMINI_API_KEY'];
let saved: Record<string, string | undefined>;
beforeEach(() => { saved = Object.fromEntries(KEYS.map((k) => [k, process.env[k]])); for (const k of KEYS) delete process.env[k]; });
afterEach(() => { for (const k of KEYS) { if (saved[k] === undefined) delete process.env[k]; else process.env[k] = saved[k]; } });

const fake = (reply: unknown, seen: { url?: string; init?: RequestInit } = {}) => (async (url: any, init: any) => {
  seen.url = String(url); seen.init = init;
  return new Response(JSON.stringify(reply), { status: 200 });
}) as typeof fetch;

describe('llmClient', () => {
  it('throws a typed error when nothing is configured', async () => {
    expect(isLlmConfigured()).toBe(false);
    await expect(completeJSON('x')).rejects.toBeInstanceOf(LlmNotConfiguredError);
  });

  it('tolerates fenced JSON', () => {
    expect(parseJson('```json\n{"a":1}\n```')).toEqual({ a: 1 });
  });

  it('calls Anthropic', async () => {
    process.env.ANTHROPIC_API_KEY = 'k';
    const seen: any = {};
    const out = await completeJSON('p', { fetchImpl: fake({ content: [{ type: 'text', text: '{"ok":true}' }] }, seen) });
    expect(out).toEqual({ ok: true });
    expect(seen.url).toBe('https://api.anthropic.com/v1/messages');
    expect(seen.init.headers['x-api-key']).toBe('k');
  });

  it('calls an OpenAI-compatible local endpoint without a key', async () => {
    process.env.ZHIWO_LLM_BASE_URL = 'http://localhost:11434/v1/';
    process.env.ZHIWO_LLM_MODEL = 'qwen3';
    const seen: any = {};
    const out = await completeJSON('p', { fetchImpl: fake({ choices: [{ message: { content: '{"n":2}' } }] }, seen) });
    expect(out).toEqual({ n: 2 });
    expect(seen.url).toBe('http://localhost:11434/v1/chat/completions');
    expect(seen.init.headers.authorization).toBeUndefined();
    expect(JSON.parse(seen.init.body).model).toBe('qwen3');
  });

  it('calls Gemini', async () => {
    process.env.GEMINI_API_KEY = 'g';
    const out = await completeJSON('p', { fetchImpl: fake({ candidates: [{ content: { parts: [{ text: '[1]' }] } }] }) });
    expect(out).toEqual([1]);
  });

  it('surfaces HTTP errors without the full body', async () => {
    process.env.OPENAI_API_KEY = 'k';
    const f = (async () => new Response('x'.repeat(1000), { status: 401, statusText: 'Unauthorized' })) as typeof fetch;
    await expect(completeJSON('p', { fetchImpl: f })).rejects.toThrow(/401/);
  });

  it('parses JSON wrapped in think blocks or prose', () => {
    expect(parseJson('<think>let me see {not json}</think>\n{"a":1}')).toEqual({ a: 1 });
    expect(parseJson('Here you go:\n{"memories":[{"content":"x"}]}\nHope that helps.')).toEqual({ memories: [{ content: 'x' }] });
    expect(() => parseJson('')).toThrow(LlmOutputError);
    expect(() => parseJson('no json here')).toThrow(/valid JSON/);
  });

  it('retries once with double the budget when a reasoning model runs out of room', async () => {
    process.env.OPENAI_API_KEY = 'k';
    const budgets: number[] = [];
    const f = (async (_url: any, init: any) => {
      const max = JSON.parse(init.body).max_tokens;
      budgets.push(max);
      const cut = budgets.length === 1;
      return new Response(JSON.stringify({ choices: [{
        finish_reason: cut ? 'length' : 'stop',
        message: { content: cut ? '' : '{"ok":true}', reasoning_content: 'thinking…' },
      }] }), { status: 200 });
    }) as typeof fetch;
    expect(await completeJSON('p', { fetchImpl: f, maxTokens: 3000 })).toEqual({ ok: true });
    expect(budgets).toEqual([3000, 6000]);
  });

  it('gives up with a clear error if it is still cut off', async () => {
    process.env.OPENAI_API_KEY = 'k';
    const f = (async () => new Response(JSON.stringify({ choices: [{ finish_reason: 'length', message: { content: '' } }] }), { status: 200 })) as typeof fetch;
    await expect(completeJSON('p', { fetchImpl: f })).rejects.toThrow(/ZHIWO_LLM_MAX_TOKENS/);
  });

  it('honours the output floor and extra body', async () => {
    process.env.OPENAI_API_KEY = 'k';
    process.env.ZHIWO_LLM_MAX_TOKENS = '9000';
    process.env.ZHIWO_LLM_EXTRA_BODY = '{"reasoning_effort":"low"}';
    const seen: any = {};
    await completeJSON('p', { fetchImpl: fake({ choices: [{ message: { content: '{}' } }] }, seen), maxTokens: 2000 });
    expect(JSON.parse(seen.init.body)).toMatchObject({ max_tokens: 9000, reasoning_effort: 'low' });
  });

  it('isolates explicit request configuration and blocks redirects for local model payloads', async () => {
    const capture: { url?: string; init?: RequestInit } = {};
    const chat: typeof capture = {};
    const local = { ZHIWO_LLM_MODEL: 'local-fixture', ZHIWO_LLM_BASE_URL: 'http://127.0.0.1:3134/v1' };
    const remote = { ZHIWO_LLM_MODEL: 'remote-fixture', GEMINI_API_KEY: 'synthetic-gemini-key' };
    const [json, text] = await Promise.all([
      completeJSON('fixture', { env: local, fetchImpl: fake({ choices: [{ message: { content: '{}' } }] }, capture) }),
      streamChat([{ role: 'user', content: 'fixture' }], () => {}, {
        env: remote, fetchImpl: async (url, init) => {
          chat.url = String(url);
          chat.init = init;
          return Response.json({ candidates: [{ content: { parts: [{ text: 'answer' }] } }] });
        },
      }),
    ]);
    expect(json).toEqual({});
    expect(text).toMatchObject({ text: 'answer', model: 'remote-fixture', provider: 'gemini' });
    expect(capture.url).toContain('127.0.0.1');
    expect(capture.init?.redirect).toBe('error');
    expect(chat.url).toContain('models/remote-fixture:streamGenerateContent');
    expect(new Headers(chat.init?.headers).get('x-goog-api-key')).toBe('synthetic-gemini-key');
    let localChat: RequestInit | undefined;
    await streamChat([{ role: 'user', content: 'fixture' }], () => {}, {
      env: local, fetchImpl: async (_url, init) => {
        localChat = init;
        return Response.json({ choices: [{ message: { content: 'local answer' } }] });
      },
    });
    expect(localChat?.redirect).toBe('error');
    expect(isLlmLocal(local)).toBe(true);
    expect(isLlmLocal(remote)).toBe(false);
    expect(isLlmConfigured()).toBe(false);
  });

  it('keeps fragmented model credentials and thinking out of text chat output and previews', async () => {
    const key = 'synthetic-model-answer-key';
    const deltas = [
      'Before <th', 'ink>synthetic-private-thought</thi', 'nk> After ' + key.slice(0, 9), key.slice(9) + '.',
    ];
    const sse = deltas.map((content) => 'data: ' + JSON.stringify({ choices: [{ delta: { content } }] })).join('\n\n');
    const visible: string[] = [];
    const result = await streamChat([{ role: 'user', content: 'fixture' }], (delta) => visible.push(delta), {
      env: { OPENAI_API_KEY: key },
      fetchImpl: async () => new Response(sse, { headers: { 'content-type': 'text/event-stream' } }),
    });
    expect(result.text).toBe('Before  After [已隐去:api-key].');
    expect(visible.join('')).toBe(result.text);
    expect(visible[0]).toBe('Before ');
  });

  it('protects an extraction prompt and removes echoed credentials from parsed JSON', async () => {
    const key = 'synthetic-extraction-key';
    const seen: { init?: RequestInit } = {};
    const result = await completeJSON('real prompt', {
      env: { OPENAI_API_KEY: key, ZHIWO_LLM_EXTRA_BODY: '{"messages":[],"temperature":0.1}' },
      protectInput: true,
      fetchImpl: fake({ choices: [{ message: { content: JSON.stringify({ data: [
        { body: 'Key ' + key, note: 'visible <think>synthetic reasoning' },
      ] }) } }] }, seen),
    });
    expect(result).toEqual({ data: [{ body: 'Key [已隐去:api-key]', note: 'visible ' }] });
    expect(JSON.parse(seen.init?.body as string)).toMatchObject({
      messages: [{ role: 'user', content: 'real prompt' }], temperature: 0.1,
    });
  });
});
