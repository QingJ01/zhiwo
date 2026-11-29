import type { Message, SimpleStreamOptions, Tool } from '@zhiwo/pi-runtime';
import { supportsPiRuntime } from '@zhiwo/pi-runtime/host';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { piProviderFingerprint, supportsPiProvider } from './pi-model.js';

const supported = supportsPiRuntime();
let createPiProvider!: typeof import('./pi-provider.js').createPiProvider;
let normalizeContext!: typeof import('@zhiwo/pi-runtime').normalizeContext;
beforeAll(async () => {
  if (!supported) return;
  [{ createPiProvider }, { normalizeContext }] = await Promise.all([import('./pi-provider.js'), import('@zhiwo/pi-runtime')]);
});

const LOCAL = { ZHIWO_LLM_BASE_URL: 'http://localhost:8132/v1/', ZHIWO_LLM_MODEL: 'fixture-model' };
const KEY = 'synthetic-fixture-model-key';
const CTX = [{ role: 'user', content: '我用什么做草图？', timestamp: 1 }] satisfies Message[];
const TOOLS = ['recall', 'timeline'].map((name): Tool => ({
  name, description: 'Read saved memories', parameters: { type: 'object', properties: { query: { type: 'string' } }, required: ['query'] },
}));

function sse(...frames: (Record<string, unknown> | string)[]): Response {
  const text = frames.map((frame) => typeof frame === 'string' ? frame : 'data: ' + JSON.stringify(frame) + '\r\n\r\n').join('');
  const bytes = new TextEncoder().encode(text);
  let position = 0;
  return new Response(new ReadableStream({
    pull(controller) {
      if (position >= bytes.length) return controller.close();
      controller.enqueue(bytes.slice(position, position + 7));
      position += 7;
    },
  }), { headers: { 'content-type': 'text/event-stream; charset=utf-8' } });
}

function openAI(delta: unknown, finish_reason?: string) {
  return { choices: [{ index: 0, delta, finish_reason }] };
}

function openAIText(text: string): Response {
  return Response.json({ choices: [{ message: { content: text }, finish_reason: 'stop' }] });
}

async function output(
  provider: NonNullable<ReturnType<typeof createPiProvider>>,
  messages: Message[] = CTX,
  options?: SimpleStreamOptions,
) {
  const stream = provider.streamFn(provider.model, normalizeContext({ messages, systemPrompt: 'Use supplied memories.', tools: TOOLS }), options);
  const events = [];
  for await (const event of stream) events.push(event);
  return { events, result: await stream.result() };
}

function toolResult(id: string, name: string, text: string): Message {
  return { role: 'toolResult', toolCallId: id, toolName: name, content: [{ type: 'text', text }], isError: false, timestamp: 3 };
}

describe.skipIf(!supported)('SDK-free OpenAI-compatible provider', () => {
  it('assembles interleaved tool fragments and sends paired replies using the original call IDs', async () => {
    const completed = sse(
      ': keepalive\r\n\r\n',
      openAI({ tool_calls: [{ index: 1, id: 'call-timeline', type: 'function', function: { name: 'timeline', arguments: '{"query":"换' } }] }),
      openAI({ tool_calls: [{ index: 0, id: 'call-recall', type: 'function', function: { name: 'recall', arguments: '{"query":"纸' } }] }),
      openAI({ tool_calls: [{ id: 'call-timeline', function: { arguments: '笔时间"}' } }] }),
      openAI({ tool_calls: [{ index: 0, function: { arguments: '画草图"}' } }] }),
      'data: {"choices":\r\ndata: [{"index":0,"delta":{},"finish_reason":"tool_calls"}]}\r\n\r\n',
      { choices: [], usage: { prompt_tokens: 9, completion_tokens: 3, prompt_tokens_details: { cached_tokens: 2 } } },
      'data: [DONE]\r\n\r\n',
    );
    const seen = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(completed)
      .mockResolvedValueOnce(sse(openAI({ content: '用纸笔。' }), openAI({}, 'stop')));
    const provider = createPiProvider({ ...LOCAL, ZHIWO_LLM_EXTRA_BODY: '{"temperature":0.2,"max_tokens":4500}', ZHIWO_LLM_MAX_TOKENS: '4000' }, {
      fetchImpl: seen, maxTokens: 800,
    })!;
    const first = await output(provider);
    expect(first.result).toMatchObject({ stopReason: 'toolUse', usage: { input: 7, output: 3, cacheRead: 2, totalTokens: 12 } });
    expect(first.result.content).toEqual([
      { type: 'toolCall', id: 'call-recall', name: 'recall', arguments: { query: '纸画草图' } },
      { type: 'toolCall', id: 'call-timeline', name: 'timeline', arguments: { query: '换笔时间' } },
    ]);
    expect(first.events.map(({ type }) => type)).toEqual([
      'start', 'toolcall_start', 'toolcall_delta', 'toolcall_end', 'toolcall_start', 'toolcall_delta', 'toolcall_end', 'done',
    ]);
    const second = await output(provider, [
      ...CTX, first.result, toolResult('call-timeline', 'timeline', '时间线'), toolResult('call-recall', 'recall', '纸笔'),
    ]);
    const [url, request] = seen.mock.calls[1]!;
    expect(url).toBe('http://localhost:8132/v1/chat/completions');
    expect(request?.redirect).toBe('error');
    expect(new Headers(request?.headers).has('authorization')).toBe(false);
    expect(JSON.parse(request?.body as string)).toMatchObject({
      model: 'fixture-model', max_tokens: 800, temperature: 0.2,
      tools: [{ type: 'function', function: { name: 'recall' } }, { type: 'function', function: { name: 'timeline' } }],
      messages: [
        { role: 'system', content: 'Use supplied memories.' }, { role: 'user', content: CTX[0]!.content },
        { role: 'assistant', tool_calls: [{ id: 'call-recall' }, { id: 'call-timeline' }] },
        { role: 'tool', tool_call_id: 'call-recall', content: '纸笔' }, { role: 'tool', tool_call_id: 'call-timeline', content: '时间线' },
      ],
    });
    expect(second.result.content).toEqual([{ type: 'text', text: '用纸笔。' }]);
  });

  it('redacts completed event data and masks a configured credential across preview chunks', async () => {
    const display: string[] = [];
    const provider = createPiProvider({ ...LOCAL, ZHIWO_LLM_API_KEY: KEY }, {
      onPreview: (delta) => display.push(delta),
      fetchImpl: async () => sse(
        openAI({ content: '地址 is user@exa' }), openAI({ content: 'mple.test. Key is ' + KEY.slice(0, 12) }),
        openAI({ content: KEY.slice(12) + '.' }), openAI({}, 'stop'),
      ),
    })!;
    const streamed = await output(provider);
    expect(streamed.result.content).toEqual([{ type: 'text', text: '地址 is [已隐去:email]. Key is [已隐去:api-key].' }]);
    expect(JSON.stringify(streamed.events)).not.toContain('user@example.test');
    expect(JSON.stringify(streamed.events)).not.toContain(KEY);
    expect(display.join('')).not.toContain(KEY);
    expect(display[0]).toBe('地址 is user@exa');
  });

  it('does not pass malformed or incompletely stopped tool calls to Pi', async () => {
    const call = { index: 0, id: 'call-recall', function: { name: 'recall', arguments: '{"query":"synthetic-secret' } };
    for (const response of [
      sse(openAI({ tool_calls: [call] }), openAI({}, 'tool_calls')),
      sse(openAI({ tool_calls: [{ ...call, function: { ...call.function, arguments: '{"query":"完整"}' } }] })),
      sse(openAI({ tool_calls: [call] }), openAI({}, 'tool_calls'), 'event: error\r\ndata: {"message":"synthetic-secret"}\r\n\r\n'),
      sse(openAI({ tool_calls: [{ ...call, function: { ...call.function, arguments: '{}' } }], reasoning_content: 'synthetic-secret' }),
        openAI({}, 'tool_calls')),
      Response.json({ error: { message: 'synthetic-secret' } }, { status: 401, statusText: 'synthetic-secret' }),
      Response.json({ error: { message: 'synthetic-secret' } }),
    ]) {
      const provider = createPiProvider(LOCAL, { fetchImpl: async () => response })!;
      const { events, result } = await output(provider);
      expect(result.stopReason).toBe('error');
      expect(result.content).toEqual([]);
      expect(events.map((event) => event.type)).toEqual(['error']);
      expect(result.errorMessage).not.toContain('synthetic-secret');
    }
  });

  it('restricts an oversized result to text and strips inline thinking from the persisted result', async () => {
    const provider = createPiProvider(LOCAL, { fetchImpl: async () => sse(
      openAI({ content: '<thi' }), openAI({ content: 'nk>synthetic-private-thought</think>Short reply' }),
      openAI({ tool_calls: [{ index: 0, id: 'call-recall', function: { name: 'recall', arguments: '{"query":' } }] }),
      openAI({}, 'length'),
    ) })!;
    const { events, result } = await output(provider);
    expect(result.stopReason).toBe('length');
    expect(result.content).toEqual([{ type: 'text', text: 'Short reply' }]);
    expect(JSON.stringify(events)).not.toContain('synthetic-private-thought');
    expect(events.filter((event) => event.type === 'done')).toHaveLength(1);
  });

  it('accepts non-stream JSON and refreshes credentials after the final gate', async () => {
    const stage = { ...LOCAL, ZHIWO_LLM_API_KEY: 'synthetic-old-key', ZHIWO_LLM_EXTRA_BODY: '{"stream":false}' };
    const fetchImpl = vi.fn<typeof fetch>().mockResolvedValueOnce(openAIText('Complete.'));
    const provider = createPiProvider(stage, {
      fetchImpl, currentEnv: () => stage,
      beforeRequest: async () => { stage.ZHIWO_LLM_API_KEY = 'synthetic-rotated-key'; },
    })!;
    const { result } = await output(provider);
    expect(result.content).toEqual([{ type: 'text', text: 'Complete.' }]);
    expect(new Headers(fetchImpl.mock.calls[0]?.[1]?.headers).get('authorization')).toBe('Bearer synthetic-rotated-key');
    expect(JSON.parse(fetchImpl.mock.calls[0]?.[1]?.body as string).stream).toBe(false);
    expect(JSON.stringify(provider.model)).not.toContain(stage.ZHIWO_LLM_BASE_URL);

    const changed = createPiProvider(stage, {
      fetchImpl, currentEnv: () => stage,
      beforeRequest: async () => { stage.ZHIWO_LLM_MODEL = 'different-model'; },
    })!;
    const failed = await output(changed);
    expect(failed.result.errorMessage).toMatch(/settings changed/);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('cancels a pending response body and emits one sanitized abort', async () => {
    const controller = new AbortController();
    const cancel = vi.fn();
    const bytes = new TextEncoder().encode('data: ' + JSON.stringify(openAI({ content: 'Draft' })) + '\n\n');
    const response = new Response(new ReadableStream({ start: (body) => body.enqueue(bytes), cancel }));
    const fetchImpl = vi.fn<typeof fetch>().mockResolvedValueOnce(response);
    const provider = createPiProvider(LOCAL, {
      fetchImpl, onPreview: () => controller.abort(new Error('synthetic cancellation detail')),
    })!;
    const { events, result } = await output(provider, CTX, { signal: controller.signal });
    expect(fetchImpl.mock.calls[0]?.[1]?.signal).toBe(controller.signal);
    expect(cancel).toHaveBeenCalledOnce();
    expect(result).toMatchObject({ stopReason: 'aborted', errorMessage: 'LLM request cancelled', content: [] });
    expect(events.map(({ type }) => type)).toEqual(['error']);
  });
});

describe.skipIf(!supported)('native Messages and GenerateContent protocols', () => {
  it('streams Anthropic tool input and sends grouped tool_result with native IDs', async () => {
    const toolStart = (index: number, id: string, name: string) => ({
      type: 'content_block_start', index, content_block: { type: 'tool_use', id, name, input: {} },
    });
    const args = (index: number, partial_json: string) => ({ type: 'content_block_delta', index, delta: { type: 'input_json_delta', partial_json } });
    const fetchImpl = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(sse(
        { type: 'message_start', message: { usage: { input_tokens: 7, cache_read_input_tokens: 2 } } },
        toolStart(0, 'toolu_recall', 'recall'), toolStart(1, 'toolu_timeline', 'timeline'),
        args(0, '{"query":"草'), args(1, '{"query":"上次"}'), args(0, '图"}'),
        { type: 'content_block_stop', index: 0 }, { type: 'content_block_stop', index: 1 },
        { type: 'message_delta', delta: { stop_reason: 'tool_use' }, usage: { output_tokens: 8 } },
        { type: 'message_stop' },
      ))
      .mockResolvedValueOnce(Response.json({ type: 'message', content: [{ type: 'text', text: '使用纸笔。' }], stop_reason: 'end_turn' }));
    const provider = createPiProvider({ ZHIWO_LLM_PROVIDER: 'anthropic', ZHIWO_LLM_API_KEY: KEY, ZHIWO_LLM_BASE_URL: 'https://llm.example.invalid/claude' }, { fetchImpl })!;
    const first = await output(provider);
    expect(first.result).toMatchObject({ stopReason: 'toolUse', usage: { input: 7, cacheRead: 2, output: 8, totalTokens: 17 } });
    expect(first.result.content).toEqual([
      { type: 'toolCall', id: 'toolu_recall', name: 'recall', arguments: { query: '草图' } },
      { type: 'toolCall', id: 'toolu_timeline', name: 'timeline', arguments: { query: '上次' } },
    ]);
    const second = await output(provider, [
      ...CTX, first.result, toolResult('toolu_recall', 'recall', '纸笔'), toolResult('toolu_timeline', 'timeline', '上周'),
    ]);
    const [url, req] = fetchImpl.mock.calls[1]!;
    expect(url).toBe('https://llm.example.invalid/claude/v1/messages');
    expect(new Headers(req?.headers).get('x-api-key')).toBe(KEY);
    expect(JSON.parse(req?.body as string)).toMatchObject({
      system: 'Use supplied memories.',
      tools: [{ name: 'recall', input_schema: { type: 'object' } }, { name: 'timeline' }],
      messages: [
        { role: 'user' },
        { role: 'assistant', content: [{ type: 'tool_use', id: 'toolu_recall' }, { type: 'tool_use', id: 'toolu_timeline' }] },
        { role: 'user', content: [
          { type: 'tool_result', tool_use_id: 'toolu_recall', content: '纸笔' },
          { type: 'tool_result', tool_use_id: 'toolu_timeline', content: '上周' },
        ] },
      ],
    });
    expect(second.result.content).toEqual([{ type: 'text', text: '使用纸笔。' }]);
  });

  it('retains Gemini tool signatures and sends ordered responses for native and id-less calls', async () => {
    const signature = 'c3R1Yi1vcGFxdWUtc2lnbmF0dXJl';
    const partOne = { functionCall: { id: 'fc_a', name: 'recall', args: { query: '纸笔' } }, thoughtSignature: signature };
    const partTwo = { functionCall: { name: 'recall', args: { query: '草图' } } };
    const fetchImpl = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(sse(
        { candidates: [{ content: { parts: [{ text: 'synthetic-private-thought', thought: true }, partOne] } }] },
        { candidates: [{ content: { parts: [partTwo] }, finishReason: 'STOP' }] },
      ))
      .mockResolvedValueOnce(Response.json({ candidates: [{ content: { parts: [{ text: '是纸笔。' }] }, finishReason: 'STOP' }] }));
    const provider = createPiProvider({ ZHIWO_LLM_PROVIDER: 'gemini', ZHIWO_LLM_API_KEY: KEY, ZHIWO_LLM_MODEL: 'gemini-3-fixture' }, { fetchImpl })!;
    const first = await output(provider);
    expect(first.result.stopReason).toBe('toolUse');
    expect(first.result.content[0]).toMatchObject({ id: 'fc_a', thoughtSignature: signature });
    expect(JSON.stringify(first.events)).not.toContain('synthetic-private-thought');
    const secondCall = first.result.content[1];
    if (secondCall?.type !== 'toolCall') throw new Error('Missing second Gemini tool call');
    await output(provider, [
      ...CTX, first.result, toolResult(secondCall.id, 'recall', '第二件'), toolResult('fc_a', 'recall', '第一件'),
    ]);
    const [url, req] = fetchImpl.mock.calls[1]!;
    expect(url).toContain('/v1beta/models/gemini-3-fixture:streamGenerateContent?alt=sse');
    expect(new Headers(req?.headers).get('x-goog-api-key')).toBe(KEY);
    const body = JSON.parse(req?.body as string);
    expect(body.contents[1]).toEqual({ role: 'model', parts: [partOne, partTwo] });
    expect(body.contents[2]).toEqual({ role: 'user', parts: [
      { functionResponse: { id: 'fc_a', name: 'recall', response: { output: '第一件' } } },
      { functionResponse: { name: 'recall', response: { output: '第二件' } } },
    ] });
  });

  it('rejects signed arguments when replay would differ after redaction', async () => {
    const provider = createPiProvider({ ZHIWO_LLM_PROVIDER: 'gemini', ZHIWO_LLM_API_KEY: KEY, ZHIWO_LLM_MODEL: 'gemini-3-fixture' }, {
      fetchImpl: async () => Response.json({ candidates: [{ content: { parts: [{
        functionCall: { name: 'recall', args: { query: 'person@example.test' } }, thoughtSignature: 'c2lnbmF0dXJl',
      }] }, finishReason: 'STOP' }] }),
    })!;
    const { result, events } = await output(provider);
    expect(result).toMatchObject({ stopReason: 'error', errorMessage: 'LLM signed tool call cannot be replayed safely' });
    expect(events.map(({ type }) => type)).toEqual(['error']);
    expect(JSON.stringify(events)).not.toContain('person@example.test');
  });
});

it('preflights unsupported modes and keeps credential rotation out of the model fingerprint', () => {
  expect(supportsPiProvider({})).toBe(false);
  expect(supportsPiProvider({ ...LOCAL, ZHIWO_LLM_PROVIDER: 'responses' })).toBe(false);
  expect(supportsPiProvider({ ...LOCAL, ZHIWO_LLM_BASE_URL: 'https://user:pass@example.invalid/v1', ZHIWO_LLM_API_KEY: KEY })).toBe(false);
  expect(supportsPiProvider({ ...LOCAL, ZHIWO_LLM_EXTRA_BODY: '{"tools":[]}' })).toBe(false);
  expect(supportsPiProvider({ ...LOCAL, ZHIWO_LLM_MODEL: 'deepseek-v4-pro' })).toBe(false);
  expect(supportsPiProvider({ ...LOCAL, ZHIWO_LLM_MODEL: 'deepseek-v4-pro', ZHIWO_LLM_EXTRA_BODY: '{"thinking":{"type":"disabled"}}' })).toBe(true);
  expect(supportsPiProvider({ ZHIWO_LLM_PROVIDER: 'anthropic', ZHIWO_LLM_API_KEY: KEY, ZHIWO_LLM_EXTRA_BODY: '{"thinking":{"type":"adaptive"}}' })).toBe(false);
  expect(piProviderFingerprint({ ...LOCAL, ZHIWO_LLM_API_KEY: KEY })).toBe(piProviderFingerprint(LOCAL));
  expect(piProviderFingerprint({ ...LOCAL, ZHIWO_LLM_MODEL: 'other' })).not.toBe(piProviderFingerprint(LOCAL));
});
