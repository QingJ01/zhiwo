import { randomUUID } from 'node:crypto';
import { modelOutputSanitizer, redact, stripModelThinking } from '@zhiwo/core';
import {
  createAssistantMessageEventStream, getCurrentSystemMessage,
  type AssistantMessage, type JsonObject, type JsonValue, type Message, type SimpleStreamOptions,
  type StreamFunction, type Tool, type ToolCall,
} from '@zhiwo/pi-runtime';
import { PI_MODEL, THINKING_TOOL_ERROR, piRequestFromEnv } from './pi-model.js';
import { emptyUsage, PiRequestError, readPiResponse, record, type DraftBlock, type DraftResponse } from './pi-provider-response.js';

type Request = NonNullable<ReturnType<typeof piRequestFromEnv>>;
type Text = Extract<AssistantMessage['content'][number], { type: 'text' }>;
type Result = Extract<Message, { role: 'toolResult' }>;
type AssistantRound = { assistant: (ToolCall | Text)[]; results: Map<string, Result> };
type Dialogue = { user: string } | AssistantRound;
type Clean = (text: string) => string;

const GENERATED_GEMINI_ID = 'zhiwo_gemini_';

function plain(content: string | readonly { type: string; text?: string }[]): string {
  if (typeof content === 'string') return content;
  if (content.some((part) => part.type !== 'text')) throw new PiRequestError('LLM request requires text-only input');
  return content.map((part) => part.text ?? '').join('');
}

function dialogue(messages: Message[]): Dialogue[] {
  const output: Dialogue[] = [];
  for (const message of messages) {
    if (message.role === 'user') output.push({ user: plain(message.content) });
    if (message.role === 'assistant' && ['stop', 'length', 'toolUse'].includes(message.stopReason)) {
      const assistant = message.content.filter((part) => part.type === 'text' || part.type === 'toolCall');
      if (assistant.length) output.push({ assistant, results: new Map() });
    }
    if (message.role === 'toolResult') {
      const leading = output.at(-1);
      const matching = leading && 'assistant' in leading && leading.assistant.some((part) =>
        part.type === 'toolCall' && part.id === message.toolCallId && part.name === message.toolName);
      if (!matching || leading.results.has(message.toolCallId)) throw new PiRequestError('LLM tool history is invalid');
      leading.results.set(message.toolCallId, message);
    }
  }
  return output;
}

function resultFor(round: AssistantRound, call: ToolCall): Result {
  const result = round.results.get(call.id);
  if (!result) throw new PiRequestError('LLM tool history is incomplete');
  return result;
}

function tokens(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0 ? value : undefined;
}

function buildBody(
  config: Request, messages: Message[], stream: SimpleStreamOptions | undefined, ceiling: number | undefined, system: string, tools: Tool[],
): Record<string, unknown> {
  const history = dialogue(messages);
  const { extraBody: extra, provider, model, minMaxTokens } = config;
  const temperature = stream?.temperature === undefined ? {} : { temperature: stream.temperature };
  const budget = (configured: unknown) =>
    Math.min(tokens(ceiling) ?? Infinity, Math.max(tokens(configured) ?? tokens(stream?.maxTokens) ?? 2000, tokens(minMaxTokens) ?? 0));

  if (provider === 'openai') {
    const { max_tokens, max_completion_tokens, ...extras } = extra;
    const modernModel = /(?:^|\/)(?:o[1-9]|gpt-5)(?:[.-]|$)/i.test(model);
    const limit = modernModel || max_completion_tokens !== undefined ? 'max_completion_tokens' : 'max_tokens';
    const systemRole = modernModel && new URL(config.baseUrl).hostname === 'api.openai.com' ? 'developer' : 'system';
    const chat: Record<string, unknown>[] = system ? [{ role: systemRole, content: system }] : [];
    for (const entry of history) {
      if ('user' in entry) {
        chat.push({ role: 'user', content: entry.user });
        continue;
      }
      const text = entry.assistant.filter((part) => part.type === 'text').map((part) => part.text).join('');
      const calls = entry.assistant.filter((part) => part.type === 'toolCall');
      const toolCalls = calls.map((call) => ({
        id: call.id, type: 'function', function: { name: call.name, arguments: JSON.stringify(call.arguments) },
      }));
      chat.push({ role: 'assistant', content: text || null, ...(calls.length ? { tool_calls: toolCalls } : {}) });
      for (const call of calls) chat.push({ role: 'tool', tool_call_id: call.id, content: plain(resultFor(entry, call).content) });
    }
    return {
      ...temperature, stream: true, ...extras, model, messages: chat, [limit]: budget(max_completion_tokens ?? max_tokens),
      ...(tools.length ? { tools: tools.map(({ name, description, parameters }) => ({
        type: 'function', function: { name, description, parameters },
      })) } : {}),
    };
  }

  if (provider === 'anthropic') {
    const chat: Record<string, unknown>[] = [];
    for (const entry of history) {
      if ('user' in entry) {
        chat.push({ role: 'user', content: entry.user });
        continue;
      }
      chat.push({ role: 'assistant', content: entry.assistant.map((part) => part.type === 'text'
        ? { type: 'text', text: part.text }
        : { type: 'tool_use', id: part.id, name: part.name, input: part.arguments }) });
      const results = entry.assistant.filter((part) => part.type === 'toolCall').map((call) => {
        const result = resultFor(entry, call);
        return { type: 'tool_result', tool_use_id: call.id, content: plain(result.content), ...(result.isError ? { is_error: true } : {}) };
      });
      if (results.length) chat.push({ role: 'user', content: results });
    }
    return {
      ...temperature, stream: true, ...extra, model, messages: chat, max_tokens: budget(extra.max_tokens),
      ...(system ? { system } : {}),
      ...(tools.length ? { tools: tools.map(({ name, description, parameters }) => ({ name, description, input_schema: parameters })) } : {}),
    };
  }

  const contents: Record<string, unknown>[] = [];
  for (const entry of history) {
    if ('user' in entry) {
      contents.push({ role: 'user', parts: [{ text: entry.user }] });
      continue;
    }
    const wireId = (id: string) => id.startsWith(GENERATED_GEMINI_ID) ? {} : { id };
    contents.push({ role: 'model', parts: entry.assistant.map((part) => part.type === 'text'
      ? { text: part.text, ...(part.textSignature ? { thoughtSignature: part.textSignature } : {}) }
      : {
        functionCall: { ...wireId(part.id), name: part.name, args: part.arguments },
        ...(part.thoughtSignature ? { thoughtSignature: part.thoughtSignature } : {}),
      }) });
    const results = entry.assistant.filter((part) => part.type === 'toolCall').map((call) => {
      const result = resultFor(entry, call);
      const text = plain(result.content);
      return { functionResponse: { ...wireId(call.id), name: call.name, response: result.isError ? { error: text } : { output: text } } };
    });
    if (results.length) contents.push({ role: 'user', parts: results });
  }
  const generation = record(extra.generationConfig);
  return {
    ...extra, contents,
    generationConfig: {
      ...temperature, ...generation, maxOutputTokens: budget(generation?.maxOutputTokens),
      ...(generation?.thinkingConfig ? { thinkingConfig: { ...record(generation.thinkingConfig), includeThoughts: false } } : {}),
    },
    ...(system ? { systemInstruction: { parts: [{ text: system }] } } : {}),
    ...(tools.length ? { tools: [{
      functionDeclarations: tools.map(({ name, description, parameters }) => ({ name, description, parametersJsonSchema: parameters })),
    }] } : {}),
  };
}

function cleanJson(value: unknown, clean: Clean): JsonValue {
  if (typeof value === 'string') return clean(value);
  if (typeof value === 'boolean' || value === null) return value;
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (Array.isArray(value)) return value.map((part) => cleanJson(part, clean));
  const fields = record(value);
  if (!fields) throw new PiRequestError('LLM tool arguments invalid');
  const result = new Map<string, JsonValue>();
  for (const [name, raw] of Object.entries(fields)) {
    const key = clean(name);
    if (result.has(key) || ['__proto__', 'prototype', 'constructor'].includes(key)) {
      throw new PiRequestError('LLM tool arguments invalid');
    }
    const assignment = redact(name + '="test-value"');
    const secret = assignment.redactions.some((entry) => entry.kind === 'secret-assignment');
    result.set(key, secret ? '[已隐去:secret-assignment]' : cleanJson(raw, clean));
  }
  return Object.fromEntries(result);
}

function opaqueSignature(value: unknown, clean: Clean): string | undefined {
  if (typeof value === 'string' && /^[A-Za-z0-9+/_-]+={0,2}$/.test(value) && clean(value) === value) return value;
  return undefined;
}

function normalizeCall(block: Extract<DraftBlock, { type: 'toolCall' }>, config: Request, tools: Tool[], clean: Clean): ToolCall {
  const { name } = block;
  const id = block.id ?? (config.provider === 'gemini' ? GENERATED_GEMINI_ID + randomUUID() : '');
  if (!name || !tools.some((tool) => tool.name === name) || !/^[\w.:-]{1,192}$/.test(id)
    || clean(id) !== id || (block.id && block.id.startsWith(GENERATED_GEMINI_ID))) {
    throw new PiRequestError('LLM tool call invalid');
  }
  let raw = block.args;
  if (block.fragments) {
    try { raw = JSON.parse(block.fragments); } catch { throw new PiRequestError('LLM tool arguments invalid'); }
  }
  if (!record(raw)) throw new PiRequestError('LLM tool arguments invalid');
  const args = cleanJson(raw, clean) as JsonObject;
  const thoughtSignature = opaqueSignature(block.signature, clean);
  if (block.signature !== undefined && (!thoughtSignature || JSON.stringify(raw) !== JSON.stringify(args))) {
    throw new PiRequestError('LLM signed tool call cannot be replayed safely');
  }
  return { type: 'toolCall', id, name, arguments: args, ...(thoughtSignature ? { thoughtSignature } : {}) };
}

function normalize(draft: DraftResponse, config: Request, tools: Tool[], clean: Clean): AssistantMessage['content'] {
  const content: AssistantMessage['content'] = [];
  const ids = new Set<string>();
  let text: Extract<DraftBlock, { type: 'text' }>[] = [];
  let rawThinking = draft.rawThinking;
  const flush = () => {
    const raw = text.map((part) => part.text).join('');
    const visible = stripModelThinking(raw);
    rawThinking ||= visible !== raw;
    const redacted = clean(visible);
    if (redacted !== raw) {
      if (redacted) content.push({ type: 'text', text: redacted });
    } else {
      for (const part of text) {
        const textSignature = opaqueSignature(part.signature, clean);
        if (part.text || textSignature) content.push({ type: 'text', text: part.text, ...(textSignature ? { textSignature } : {}) });
      }
    }
    text = [];
  };
  for (const block of draft.blocks) {
    if (block.type === 'text') {
      text.push(block);
      continue;
    }
    if (draft.reason === 'length') continue;
    if (draft.reason !== 'toolUse') throw new PiRequestError('LLM tool call did not finish');
    flush();
    const call = normalizeCall(block, config, tools, clean);
    if (ids.has(call.id)) throw new PiRequestError('LLM tool call was duplicated');
    ids.add(call.id);
    content.push(call);
  }
  flush();
  if (draft.reason === 'toolUse') {
    if (!ids.size) throw new PiRequestError('LLM response missing tool calls');
    if (rawThinking) throw new PiRequestError(THINKING_TOOL_ERROR);
    const first = content.find((part) => part.type === 'toolCall');
    if (config.provider === 'gemini' && /(?:^|\/)gemini-[3-9]/i.test(config.model) && !first?.thoughtSignature) {
      throw new PiRequestError('LLM response missing tool signature');
    }
  } else if (!content.some((part) => part.type === 'text' && part.text.trim())) {
    throw new PiRequestError(draft.reason === 'length' ? 'LLM output limit reached' : 'LLM response was empty');
  }
  return content;
}

interface PiProviderOptions {
  fetchImpl?: typeof fetch;
  currentEnv?: () => NodeJS.ProcessEnv;
  /** Last authorization and accounting gate before transport, after preparing the transcript. */
  beforeRequest?: () => void | Promise<void>;
  maxTokens?: number;
  timeoutMs?: number;
  /** In-memory display of answer deltas while the persisted response is buffered for redaction. */
  onPreview?: (delta: string) => void;
}

function publish(
  stream: ReturnType<typeof createAssistantMessageEventStream>, message: AssistantMessage,
  content: AssistantMessage['content'], reason: DraftResponse['reason'],
): void {
  const partial = () => structuredClone(message);
  stream.push({ type: 'start', partial: partial() });
  for (const block of content) {
    const contentIndex = message.content.length;
    if (block.type === 'text') {
      message.content.push({ type: 'text', text: '' });
      stream.push({ type: 'text_start', contentIndex, partial: partial() });
      message.content[contentIndex] = block;
      if (block.text) stream.push({ type: 'text_delta', contentIndex, delta: block.text, partial: partial() });
      stream.push({ type: 'text_end', contentIndex, content: block.text, partial: partial() });
    } else if (block.type === 'toolCall') {
      message.content.push({ ...block, arguments: {} });
      stream.push({ type: 'toolcall_start', contentIndex, partial: partial() });
      message.content[contentIndex] = block;
      stream.push({ type: 'toolcall_delta', contentIndex, delta: JSON.stringify(block.arguments), partial: partial() });
      stream.push({ type: 'toolcall_end', contentIndex, toolCall: block, partial: partial() });
    }
  }
  message.stopReason = reason;
  stream.push({ type: 'done', reason, message });
}

/** Register this stream implementation as both Pi stream entry points. */
export function createPiProvider(env: NodeJS.ProcessEnv, options: PiProviderOptions = {}) {
  const fingerprint = piRequestFromEnv(env)?.fingerprint;
  if (!fingerprint) return undefined;
  const currentRequest = () => {
    const request = piRequestFromEnv(options.currentEnv?.() ?? env);
    if (!request || request.fingerprint !== fingerprint) throw new PiRequestError('LLM settings changed during the request');
    return request;
  };
  const streamFn: StreamFunction<typeof PI_MODEL.api, SimpleStreamOptions> = (model, context, requestOptions) => {
    const stream = createAssistantMessageEventStream();
    const message: AssistantMessage = {
      role: 'assistant', api: model.api, provider: model.provider, model: model.id,
      content: [], usage: emptyUsage(), timestamp: Date.now(), stopReason: 'pending',
    };
    const timeoutMs = tokens(options.timeoutMs) ?? tokens(requestOptions?.timeoutMs);
    const timeout = timeoutMs && timeoutMs <= 2_147_483_647 ? AbortSignal.timeout(timeoutMs) : undefined;
    const cancel = requestOptions?.signal;
    const signal = cancel && timeout ? AbortSignal.any([cancel, timeout]) : cancel ?? timeout;

    const run = async () => {
      signal?.throwIfAborted();
      const config = currentRequest();
      const system = getCurrentSystemMessage(context.messages);
      const prompt = !system ? '' : [plain(system.content), ...Object.values(system.sections ?? {}).filter((part) => part !== null)]
        .filter(Boolean).join('\n\n');
      const tools = requestOptions?.toolChoice === 'none' ? [] : system?.toolsAdded ?? [];
      const body = JSON.stringify(buildBody(config, context.messages, requestOptions, options.maxTokens, prompt, tools));
      try { await options.beforeRequest?.(); } catch { throw new PiRequestError('LLM request blocked'); }
      signal?.throwIfAborted();
      const current = currentRequest();
      const response = await (options.fetchImpl ?? requestOptions?.fetch ?? fetch)(current.url, {
        method: 'POST', headers: { 'content-type': 'application/json', ...current.headers }, body, signal,
        redirect: 'error',
      });
      if (!response.ok) {
        void response.body?.cancel().catch(() => {});
        const label = response.status === 529 ? 'LLM overloaded' : response.status === 408 ? 'LLM request timed out' : 'LLM request failed';
        throw new PiRequestError(label + ' (HTTP ' + response.status + ')');
      }
      const sanitizer = modelOutputSanitizer(current.headers);
      const preview = sanitizer.preview((delta) => {
        try { options.onPreview?.(redact(delta).text); } catch { /* A disconnected display does not fail the request. */ }
      });
      const draft = await readPiResponse(response, config.provider, signal, preview.push);
      signal?.throwIfAborted();
      const content = normalize(draft, current, tools, (text) => redact(sanitizer.redactCredential(text)).text);
      preview.end();
      signal?.throwIfAborted();
      message.usage = draft.usage;
      publish(stream, message, content, draft.reason);
    };
    void run().catch((error: unknown) => {
      const reason = cancel?.aborted ? 'aborted' : 'error';
      message.stopReason = reason;
      message.errorMessage = cancel?.aborted ? 'LLM request cancelled'
        : timeout?.aborted ? 'LLM request timed out'
        : error instanceof PiRequestError ? error.message : 'LLM fetch failed';
      stream.push({ type: 'error', reason, error: message });
    }).finally(() => stream.end());
    return stream;
  };
  return { model: PI_MODEL, streamFn };
}
