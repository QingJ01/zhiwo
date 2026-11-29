import type { LlmProvider } from '@zhiwo/core';
import type { AssistantMessage } from '@zhiwo/pi-runtime';

export class PiRequestError extends Error {}

type Data = Record<string, unknown>;
export function record(value: unknown): Data | undefined {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Data : undefined;
}

function requiredRecord(value: unknown): Data {
  const result = record(value);
  if (!result) throw new PiRequestError('LLM response was malformed');
  return result;
}

function list(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function string(value: unknown): string | undefined {
  return typeof value === 'string' ? value : undefined;
}

function index(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : undefined;
}

type Frame = { value: Data; json: boolean } | 'done';
const MAX_BODY_SIZE = 8 * 1024 * 1024;

function frame(payload: string, json: boolean, event?: string): Frame {
  if (payload.trim() === '[DONE]' && !json) return 'done';
  let value: unknown;
  try { value = JSON.parse(payload); } catch { throw new PiRequestError('LLM response was malformed'); }
  const data = requiredRecord(value);
  if (event === 'error' && !data.error) return { value: { type: 'error', error: data }, json };
  return { value: data, json };
}

/** Decode UTF-8 and group SSE data lines across arbitrary fetch chunks. */
async function* frames(response: Response, signal: AbortSignal | undefined): AsyncGenerator<Frame> {
  if (!response.body) throw new PiRequestError('LLM response incomplete');
  const reader = response.body.getReader();
  const abort = () => { void reader.cancel().catch(() => {}); };
  signal?.addEventListener('abort', abort, { once: true });
  const decoder = new TextDecoder();
  const mime = (response.headers.get('content-type') ?? '').toLowerCase();
  let mode = /[+/]json(?:;|$)/i.test(mime) ? 'json' : mime.includes('text/event-stream') ? 'sse' : undefined;
  let buffer = '';
  let lines: string[] = [];
  let event: string | undefined;
  let bytes = 0;
  let eof = false;
  try {
    while (!eof) {
      signal?.throwIfAborted();
      const result = await reader.read();
      signal?.throwIfAborted();
      eof = result.done;
      bytes += result.value?.byteLength ?? 0;
      if (bytes > MAX_BODY_SIZE) throw new PiRequestError('LLM response exceeded the size limit');
      buffer += decoder.decode(result.value, { stream: !eof });
      if (!mode && buffer.trim()) mode = buffer.trimStart().startsWith('{') ? 'json' : 'sse';
      if (mode !== 'sse') continue;

      while (buffer) {
        const end = buffer.search(/[\r\n]/);
        if (!eof && (end < 0 || (end === buffer.length - 1 && buffer[end] === '\r'))) break;
        const separator = buffer.slice(end, end + 2) === '\r\n' ? 2 : 1;
        const line = end < 0 ? buffer : buffer.slice(0, end);
        buffer = end < 0 ? '' : buffer.slice(end + separator);
        if (line.startsWith('data:')) lines.push(line.slice(5).replace(/^ /, ''));
        if (line.startsWith('event:')) event = line.slice(6).trim();
        if (!line) {
          const payload = lines.join('\n');
          lines = [];
          if (payload.trim()) yield frame(payload, false, event);
          event = undefined;
        }
      }
    }
    if (mode === 'json' && buffer.trim()) yield frame(buffer, true);
    const payload = lines.join('\n');
    if (payload.trim()) yield frame(payload, false, event);
  } finally {
    signal?.removeEventListener('abort', abort);
    if (!eof) abort();
    reader.releaseLock();
  }
}

export type DraftBlock =
  | { type: 'text'; text: string; signature?: unknown }
  | { type: 'toolCall'; id?: string; name?: string; fragments?: string; args?: unknown; signature?: unknown };
type ToolDraft = Extract<DraftBlock, { type: 'toolCall' }>;
type Usage = AssistantMessage['usage'];
type Reason = 'stop' | 'toolUse' | 'length';
export type DraftResponse = { blocks: DraftBlock[]; reason: Reason; usage: Usage; rawThinking: boolean };
type Preview = (text: string) => void;

export function emptyUsage(): Usage {
  return {
    input: 0, output: 0, cacheRead: 0, cacheWrite: 0, totalTokens: 0,
    cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 },
  };
}

function total(usage: Usage): void {
  usage.totalTokens = usage.input + usage.cacheRead + usage.cacheWrite + usage.output;
}

function providerError(body: Data): void {
  if (body.type !== 'error' && !body.error) return;
  const error = record(body.error);
  if (error?.type === 'overloaded_error') throw new PiRequestError('LLM overloaded');
  if (error?.type === 'api_error') throw new PiRequestError('LLM server error');
  if (error?.type === 'rate_limit_error') throw new PiRequestError('LLM rate limited');
  const status = index(error?.code);
  if (status && status >= 400 && status <= 599) throw new PiRequestError('LLM request failed (HTTP ' + status + ')');
  throw new PiRequestError('LLM response reported an error');
}

function textDelta(block: Extract<DraftBlock, { type: 'text' }>, value: unknown, preview: Preview): void {
  if (typeof value !== 'string' || !value) return;
  block.text += value;
  preview(value);
}

function appendArgs(call: ToolDraft, fragment: unknown): void {
  if (fragment === undefined) return;
  if (typeof fragment !== 'string') throw new PiRequestError('LLM tool arguments invalid');
  call.fragments = (call.fragments ?? '') + fragment;
}

function hasThinking(value: unknown): boolean {
  return Array.isArray(value) ? value.length > 0 : Boolean(value);
}

function ordered<T>(blocks: Map<number, T>): T[] {
  return [...blocks].sort(([a], [b]) => a - b).map(([, block]) => block);
}

function finishReason(finish: unknown, reasons: Record<string, Reason | undefined>): Reason {
  if (typeof finish !== 'string') throw new PiRequestError('LLM response incomplete');
  const reason = Object.hasOwn(reasons, finish) ? reasons[finish] : undefined;
  if (reason) return reason;
  throw new PiRequestError('LLM response ended without a usable result');
}

async function openAI(input: AsyncIterable<Frame>, preview: Preview): Promise<DraftResponse> {
  const text: Extract<DraftBlock, { type: 'text' }> = { type: 'text', text: '' };
  const calls = new Map<number, ToolDraft>();
  const indices = new Map<string, number>();
  const usage = emptyUsage();
  let finish: string | undefined;
  let rawThinking = false;
  for await (const packet of input) {
    if (packet === 'done') break;
    const body = packet.value;
    providerError(body);
    const counts = record(body.usage);
    if (counts) {
      usage.cacheRead = index(record(counts.prompt_tokens_details)?.cached_tokens) ?? usage.cacheRead;
      usage.input = Math.max(0, (index(counts.prompt_tokens) ?? usage.input + usage.cacheRead) - usage.cacheRead);
      usage.output = index(counts.completion_tokens) ?? usage.output;
      usage.reasoning = index(record(counts.completion_tokens_details)?.reasoning_tokens);
      total(usage);
    }
    const choice = list(body.choices).map(record).find((entry) => entry && (entry.index === undefined || entry.index === 0));
    if (!choice) continue;
    const full = record(choice.message);
    const delta = record(choice.delta) ?? full;
    if (delta) {
      textDelta(text, delta.content, preview);
      rawThinking ||= [delta.reasoning, delta.reasoning_content, delta.reasoning_details, delta.thinking].some(hasThinking);
      const chunks = list(delta.tool_calls);
      for (const [position, value] of chunks.entries()) {
        const chunk = requiredRecord(value);
        const id = string(chunk.id);
        const known = id ? indices.get(id) : undefined;
        const slot = index(chunk.index) ?? known ?? (full || (id && !calls.has(position)) ? position : undefined);
        if (slot === undefined || (known !== undefined && known !== slot) || (chunk.type && chunk.type !== 'function')) {
          throw new PiRequestError('LLM tool call invalid');
        }
        const call = calls.get(slot) ?? { type: 'toolCall' as const };
        if (id) {
          if (call.id && call.id !== id) throw new PiRequestError('LLM tool call invalid');
          call.id = id;
          indices.set(id, slot);
        }
        const fn = record(chunk.function);
        const name = string(fn?.name);
        if (name) call.name = !call.name || name.startsWith(call.name) ? name : call.name + name;
        appendArgs(call, fn?.arguments);
        calls.set(slot, call);
      }
    }
    const next = string(choice.finish_reason) ?? (packet.json && full ? (calls.size ? 'tool_calls' : 'stop') : undefined);
    if (finish && next && finish !== next) throw new PiRequestError('LLM response was malformed');
    finish ??= next;
  }
  const reason = finishReason(finish, { stop: 'stop', tool_calls: 'toolUse', length: 'length' });
  return { blocks: [...(text.text ? [text] : []), ...ordered(calls)], reason, usage, rawThinking };
}

type AnthropicBlock = DraftBlock | 'thinking';

function anthropicBlock(value: unknown, preview: Preview): AnthropicBlock {
  const block = requiredRecord(value);
  if (block.type === 'text') {
    const text: Extract<DraftBlock, { type: 'text' }> = { type: 'text', text: '' };
    textDelta(text, block.text, preview);
    return text;
  }
  if (block.type === 'tool_use') return { type: 'toolCall', id: string(block.id), name: string(block.name), args: block.input };
  if (block.type === 'thinking' || block.type === 'redacted_thinking') return 'thinking';
  throw new PiRequestError('LLM returned an unsupported content block');
}

function anthropicUsage(usage: Usage, value: unknown): void {
  const counts = record(value);
  if (!counts) return;
  usage.input = index(counts.input_tokens) ?? usage.input;
  usage.cacheRead = index(counts.cache_read_input_tokens) ?? usage.cacheRead;
  usage.cacheWrite = index(counts.cache_creation_input_tokens) ?? usage.cacheWrite;
  usage.output = index(counts.output_tokens) ?? usage.output;
  total(usage);
}

async function anthropic(input: AsyncIterable<Frame>, preview: Preview): Promise<DraftResponse> {
  const blocks = new Map<number, AnthropicBlock>();
  const open = new Set<number>();
  const usage = emptyUsage();
  let finish: string | undefined;
  let ended = false;
  for await (const packet of input) {
    if (packet === 'done') break;
    const body = packet.value;
    providerError(body);
    if (packet.json || body.type === 'message') {
      for (const [slot, value] of list(body.content).entries()) blocks.set(slot, anthropicBlock(value, preview));
      anthropicUsage(usage, body.usage);
      finish = string(body.stop_reason) ?? (packet.json && blocks.size ? 'end_turn' : undefined);
      ended = true;
      break;
    }
    if (body.type === 'message_start') anthropicUsage(usage, record(body.message)?.usage);
    if (body.type === 'message_delta') {
      finish ??= string(record(body.delta)?.stop_reason);
      anthropicUsage(usage, body.usage);
    }
    if (body.type === 'message_stop') {
      ended = open.size === 0;
      break;
    }
    if (body.type !== 'content_block_start' && body.type !== 'content_block_delta' && body.type !== 'content_block_stop') continue;
    const slot = index(body.index);
    if (slot === undefined) throw new PiRequestError('LLM response was malformed');
    if (body.type === 'content_block_start') {
      if (blocks.has(slot)) throw new PiRequestError('LLM response was malformed');
      blocks.set(slot, anthropicBlock(body.content_block, preview));
      open.add(slot);
      continue;
    }
    const block = blocks.get(slot);
    if (!block || !open.has(slot)) throw new PiRequestError('LLM response was malformed');
    if (body.type === 'content_block_stop') open.delete(slot);
    if (body.type === 'content_block_delta' && block !== 'thinking') {
      const delta = requiredRecord(body.delta);
      if (delta.type === 'text_delta' && block.type === 'text') textDelta(block, delta.text, preview);
      if (delta.type === 'input_json_delta' && block.type === 'toolCall') appendArgs(block, delta.partial_json);
    }
  }
  if (!ended) throw new PiRequestError('LLM response incomplete');
  const content = ordered(blocks);
  const reason = finishReason(finish, { end_turn: 'stop', stop_sequence: 'stop', tool_use: 'toolUse', max_tokens: 'length' });
  return { blocks: content.filter((block) => block !== 'thinking'), reason, usage, rawThinking: content.includes('thinking') };
}

async function gemini(input: AsyncIterable<Frame>, preview: Preview): Promise<DraftResponse> {
  const blocks: DraftBlock[] = [];
  const usage = emptyUsage();
  let finish: string | undefined;
  for await (const packet of input) {
    if (packet === 'done') break;
    const body = packet.value;
    providerError(body);
    const counts = record(body.usageMetadata);
    if (counts) {
      usage.cacheRead = index(counts.cachedContentTokenCount) ?? usage.cacheRead;
      usage.input = Math.max(0, (index(counts.promptTokenCount) ?? usage.input + usage.cacheRead) - usage.cacheRead);
      usage.reasoning = index(counts.thoughtsTokenCount) ?? usage.reasoning;
      usage.output = (index(counts.candidatesTokenCount) ?? Math.max(0, usage.output - (usage.reasoning ?? 0))) + (usage.reasoning ?? 0);
      total(usage);
    }
    const candidate = list(body.candidates).map(record).find((entry) => entry && (entry.index === undefined || entry.index === 0));
    if (!candidate) continue;
    for (const value of list(record(candidate.content)?.parts)) {
      const part = requiredRecord(value);
      const call = record(part.functionCall);
      const signature = part.thoughtSignature ?? part.thought_signature;
      if (part.thought === true) continue;
      if (call) {
        if (call.partialArgs || call.willContinue) throw new PiRequestError('LLM returned an unsupported function stream');
        blocks.push({ type: 'toolCall', id: string(call.id), name: string(call.name), args: call.args ?? {}, signature });
      } else if (typeof part.text === 'string') {
        const previous = blocks.at(-1);
        const block = previous?.type === 'text' && previous.signature === undefined && signature === undefined
          ? previous
          : { type: 'text' as const, text: '', signature };
        if (block !== previous) blocks.push(block);
        textDelta(block, part.text, preview);
      } else if (signature !== undefined) {
        blocks.push({ type: 'text', text: '', signature });
      } else {
        throw new PiRequestError('LLM returned an unsupported content block');
      }
    }
    finish = string(candidate.finishReason) ?? (packet.json && blocks.length ? 'STOP' : undefined);
    if (finish) break;
  }
  const stopped = blocks.some((block) => block.type === 'toolCall') ? 'toolUse' : 'stop';
  const reason = finishReason(finish, { STOP: stopped, MAX_TOKENS: 'length' });
  return { blocks, reason, usage, rawThinking: false };
}

export function readPiResponse(response: Response, provider: LlmProvider, signal: AbortSignal | undefined, preview: Preview): Promise<DraftResponse> {
  const input = frames(response, signal);
  if (provider === 'anthropic') return anthropic(input, preview);
  if (provider === 'gemini') return gemini(input, preview);
  return openAI(input, preview);
}
