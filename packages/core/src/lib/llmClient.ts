/**
 * SDK-free model configuration, JSON completion and text chat.
 *
 * Ported from Rememly's `services/llmClient.ts` and changed for Zhiwo:
 *  - no SDK dependencies: every provider is one `fetch` call;
 *  - adds Anthropic; "openai" covers any OpenAI-compatible endpoint (OpenAI,
 *    DashScope, DeepSeek, a local Ollama at http://localhost:11434/v1, …);
 *  - configuration is read lazily from `ZHIWO_LLM_*`, falling back to the
 *    providers' usual key variables.
 *
 * `completeJSON(prompt)` returns parsed JSON. When nothing is configured it
 * throws a typed `LlmNotConfiguredError`, which callers use for deterministic fallback.
 */

export type LlmProvider = 'anthropic' | 'openai' | 'gemini';

/** Getters, not values: read late so a dotenv load order can never matter. */
export function llmConfigForEnv(vars?: NodeJS.ProcessEnv) {
  const env = (name: string): string => (vars ?? process.env)[name]?.trim() ?? '';
  return {
    get provider(): LlmProvider | '' {
      const explicit = env('ZHIWO_LLM_PROVIDER').toLowerCase();
      if (explicit === 'anthropic' || explicit === 'openai' || explicit === 'gemini') return explicit;
      if (explicit === 'ollama') return 'openai';
      if (explicit) return '';
      if (env('ZHIWO_LLM_BASE_URL')) return 'openai';
      if (env('ANTHROPIC_API_KEY')) return 'anthropic';
      if (env('OPENAI_API_KEY')) return 'openai';
      if (env('GEMINI_API_KEY')) return 'gemini';
      return '';
    },
    get model(): string { return env('ZHIWO_LLM_MODEL'); },
    get baseUrl(): string { return env('ZHIWO_LLM_BASE_URL').replace(/\/+$/, ''); },
    get noJsonMode(): boolean { return env('ZHIWO_LLM_NO_JSON_MODE') === '1'; },
    /** Floor for the output budget. Reasoning models spend it on thinking before they answer. */
    get minMaxTokens(): number {
      const n = Number.parseInt(env('ZHIWO_LLM_MAX_TOKENS'), 10);
      return Number.isFinite(n) && n > 0 ? n : 0;
    },
    /** Extra JSON merged into the provider request body. */
    get extraBody(): Record<string, unknown> {
      try {
        const v = JSON.parse(env('ZHIWO_LLM_EXTRA_BODY') || '{}');
        return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
      } catch { return {}; }
    },
    apiKey(provider: LlmProvider): string {
      const own = env('ZHIWO_LLM_API_KEY');
      if (own) return own;
      if (provider === 'anthropic') return env('ANTHROPIC_API_KEY');
      if (provider === 'gemini') return env('GEMINI_API_KEY');
      return env('OPENAI_API_KEY');
    },
  };
}

export const LLM_CONFIG = llmConfigForEnv();

const DEFAULT_MODEL: Record<LlmProvider, string> = {
  anthropic: 'claude-haiku-5-5',
  openai: 'gpt-4o-mini',
  gemini: 'gemini-2.0-flash',
};

const DEFAULT_BASE_URL: Record<LlmProvider, string> = {
  anthropic: 'https://api.anthropic.com',
  openai: 'https://api.openai.com/v1',
  gemini: 'https://generativelanguage.googleapis.com',
};

/** Raised when no provider/key is usable. */
export class LlmNotConfiguredError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'LlmNotConfiguredError';
  }
}

export interface CompleteOptions {
  maxTokens?: number;
  signal?: AbortSignal;
  timeoutMs?: number;
  /** Configuration scoped to this invocation; the default is the current environment. */
  env?: NodeJS.ProcessEnv;
  /** Keep the completeJSON prompt when the provider extra body also declares messages or contents. */
  protectInput?: boolean;
  /** Injectable for tests. */
  fetchImpl?: typeof fetch;
}

/** True when `url` points at loopback (`localhost`, `*.localhost`, `127.x.x.x`, `::1`). */
export function isLocalEndpoint(url: string): boolean {
  if (!url) return false;
  try {
    const u = new URL(url);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return false;
    const host = u.hostname.toLowerCase();
    return host === 'localhost' || host.endsWith('.localhost') || host === '::1' || host === '[::1]'
      || /^127\.\d+\.\d+\.\d+$/.test(host);
  } catch {
    return false;
  }
}

function llmCredentials(config: ReturnType<typeof llmConfigForEnv>) {
  const provider = config.provider;
  if (!provider) return undefined;
  const key = config.apiKey(provider);
  const baseUrl = config.baseUrl;
  const local = isLocalEndpoint(baseUrl);
  // A local OpenAI-compatible server can accept requests without a key.
  if (!key && (provider !== 'openai' || !local)) return undefined;
  return { provider, key, baseUrl: baseUrl || DEFAULT_BASE_URL[provider], local };
}

export function isLlmConfigured(env?: NodeJS.ProcessEnv): boolean {
  return llmCredentials(llmConfigForEnv(env)) !== undefined;
}

/** True when the configured LLM talks only to a local endpoint on this machine. */
export function isLlmLocal(env?: NodeJS.ProcessEnv): boolean {
  return llmCredentials(llmConfigForEnv(env))?.local ?? false;
}

function llmConnection(env?: NodeJS.ProcessEnv) {
  const config = llmConfigForEnv(env);
  const credentials = llmCredentials(config);
  if (!credentials) return undefined;
  const { provider, key, baseUrl, local } = credentials;
  const headers: Record<string, string> = {};
  if (provider === 'anthropic') {
    headers['x-api-key'] = key;
    headers['anthropic-version'] = '2023-06-01';
  } else if (provider === 'gemini') {
    headers['x-goog-api-key'] = key;
  } else if (key) {
    headers.authorization = `Bearer ${key}`;
  }
  return {
    provider, baseUrl, local, headers,
    model: config.model || DEFAULT_MODEL[provider],
    minMaxTokens: config.minMaxTokens,
    noJsonMode: config.noJsonMode,
    extraBody: config.extraBody,
  };
}

type LlmConnection = NonNullable<ReturnType<typeof llmConnection>>;

function requestUrl(connection: LlmConnection, stream: boolean): string {
  const { provider, baseUrl, model } = connection;
  if (provider === 'anthropic') return `${baseUrl}/v1/messages`;
  if (provider === 'gemini') {
    const action = stream ? 'streamGenerateContent?alt=sse' : 'generateContent';
    return `${baseUrl}/v1beta/models/${encodeURIComponent(model)}:${action}`;
  }
  return `${baseUrl}/chat/completions`;
}

/** Request snapshot for the model transport. The headers may contain credentials. */
export function llmChatRequestFromEnv(env?: NodeJS.ProcessEnv) {
  const connection = llmConnection(env);
  if (connection) return { ...connection, url: requestUrl(connection, true) };
}

export function stripModelThinking(text: string): string {
  return text.replace(/<think\b[^>]*>[\s\S]*?(?:<\/think\s*>|$)/gi, '');
}

/** Keep the request credential in memory, including when filtering a split preview. */
export function modelOutputSanitizer(headers: Readonly<Record<string, string>>) {
  const key = headers.authorization?.slice('Bearer '.length) ?? headers['x-api-key'] ?? headers['x-goog-api-key'];
  const placeholder = '[已隐去:api-key]';
  const shortKey = key && key.length < 8
    ? new RegExp('(?<![\\w-])' + key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![\\w-])', 'g')
    : undefined;
  const redactCredential = (text: string) => shortKey ? text.replace(shortKey, placeholder) : key ? text.split(key).join(placeholder) : text;
  const preview = (onDelta: (delta: string) => void) => {
    let tagTail = '';
    let keyTail = '';
    let thinking = false;
    const emit = (text: string, flush = false) => {
      let safe = redactCredential(keyTail + text);
      if (key) {
        let keep = flush ? 0 : Math.min(key.length - 1, safe.length);
        while (keep && !key.startsWith(safe.slice(-keep))) keep--;
        keyTail = keep ? safe.slice(-keep) : '';
        if (keep) safe = safe.slice(0, -keep);
      }
      if (safe) onDelta(safe);
    };
    return {
      push(delta: string) {
        tagTail += delta;
        for (;;) {
          const match = (thinking ? /<\/think\s*>/i : /<think\b[^>]*>/i).exec(tagTail);
          if (!match) break;
          if (!thinking) emit(tagTail.slice(0, match.index));
          tagTail = tagTail.slice(match.index + match[0].length);
          thinking = !thinking;
        }
        const start = tagTail.lastIndexOf('<');
        const suffix = start < 0 ? '' : tagTail.slice(start).toLowerCase();
        const prefix = thinking ? '</think' : '<think';
        const incompleteTag = start >= 0 && (prefix.startsWith(suffix) || (thinking ? /^<\/think\s*$/ : /^<think\b[^>]*$/).test(suffix));
        if (!thinking) emit(incompleteTag ? tagTail.slice(0, start) : tagTail);
        tagTail = incompleteTag ? tagTail.slice(start) : '';
      },
      end() { emit(thinking ? '' : tagTail, true); },
    };
  };
  return { redactCredential, preview, text: (text: string) => redactCredential(stripModelThinking(text)) };
}

/** The model answered, but not with usable output (cut off, or empty). */
export class LlmOutputError extends Error {
  constructor(message: string, readonly truncated: boolean) {
    super(message);
    this.name = 'LlmOutputError';
  }
}

/**
 * Parse a model text response into JSON. Tolerates what real models wrap
 * around it: `<think>` blocks, ```json fences, and prose before or after.
 */
export function parseJson(text: string): unknown {
  const cleaned = String(text ?? '')
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '')
    .trim();
  if (!cleaned) throw new LlmOutputError('the model returned no content', false);
  try {
    return JSON.parse(cleaned);
  } catch (err) {
    // Last resort: the outermost JSON value inside surrounding prose.
    const start = cleaned.search(/[{[]/);
    const end = Math.max(cleaned.lastIndexOf('}'), cleaned.lastIndexOf(']'));
    if (start >= 0 && end > start) {
      try { return JSON.parse(cleaned.slice(start, end + 1)); } catch { /* fall through */ }
    }
    throw new LlmOutputError(`the model did not return valid JSON (${(err as Error).message})`, false);
  }
}

/** Empty or cut-off output: say which, so the caller can retry with more room. */
function usable(text: string, truncated: boolean): string {
  if (truncated) {
    throw new LlmOutputError('the model ran out of output tokens before finishing (reasoning models think first; raise ZHIWO_LLM_MAX_TOKENS)', true);
  }
  if (!String(text ?? '').trim()) throw new LlmOutputError('the model returned no content', true);
  return text;
}

async function post(
  url: string,
  headers: Record<string, string>,
  body: unknown,
  options: CompleteOptions,
): Promise<any> {
  const signals = [options.signal, options.timeoutMs ? AbortSignal.timeout(options.timeoutMs) : undefined]
    .filter((s): s is AbortSignal => !!s);
  const res = await (options.fetchImpl ?? fetch)(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: JSON.stringify(body),
    ...(isLocalEndpoint(url) ? { redirect: 'error' as const } : {}),
    signal: signals.length > 1 ? AbortSignal.any(signals) : signals[0],
  });
  if (!res.ok) {
    // Never echo the response body verbatim past a short prefix: it can contain the prompt.
    const detail = (await res.text().catch(() => '')).slice(0, 200);
    throw new Error(`LLM request failed: ${res.status} ${res.statusText}${detail ? ` — ${detail}` : ''}`);
  }
  return res.json();
}

/**
 * Single completion call that returns parsed JSON. The prompt is expected to
 * instruct the model to emit JSON. Throws LlmNotConfiguredError when the
 * provider/key is missing, and lets JSON/transport errors propagate.
 *
 * Reasoning models spend the output budget on thinking before the answer, and
 * how much varies run to run (measured: 2,000–4,100 tokens for one prompt). If
 * the answer comes back cut off or empty, the call is retried once with double
 * the budget before giving up.
 */
export async function completeJSON(prompt: string, options: CompleteOptions = {}): Promise<unknown> {
  options.signal?.throwIfAborted();
  const connection = llmConnection(options.env);
  if (!connection) {
    throw new LlmNotConfiguredError('No LLM configured. Set ZHIWO_LLM_PROVIDER and ZHIWO_LLM_API_KEY (or ZHIWO_LLM_BASE_URL for a local model).');
  }
  const budget = Math.max(options.maxTokens ?? 2000, connection.minMaxTokens);
  let result: unknown;
  try {
    result = await completeOnce(connection, prompt, budget, options);
  } catch (err) {
    if (!(err instanceof LlmOutputError) || !err.truncated) throw err;
    result = await completeOnce(connection, prompt, Math.min(budget * 2, 32_000), options);
  }
  return cleanCompletion(result, modelOutputSanitizer(connection.headers).text);
}

function cleanCompletion(value: unknown, clean: (value: string) => string): unknown {
  if (typeof value === 'string') return clean(value);
  if (Array.isArray(value)) return value.map((entry) => cleanCompletion(entry, clean));
  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, cleanCompletion(item, clean)]));
  }
  return value;
}

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

async function readSse(res: Response, onData: (payload: unknown) => void): Promise<void> {
  const ctype = (res.headers.get('content-type') ?? '').toLowerCase();
  if (!res.body || ctype.includes('application/json')) {
    const raw = await res.text();
    if (raw.trim()) {
      try { onData(JSON.parse(raw)); } catch { /* ignore */ }
    }
    return;
  }
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buf = '';
  for (;;) {
    // eslint-disable-next-line no-await-in-loop
    const { done, value } = await reader.read();
    if (done) break;
    buf += decoder.decode(value, { stream: true });
    for (;;) {
      const idx = buf.indexOf('\n');
      if (idx === -1) break;
      const line = buf.slice(0, idx).replace(/\r$/, '');
      buf = buf.slice(idx + 1);
      if (!line.startsWith('data:')) continue;
      const payload = line.slice(5).trim();
      if (!payload || payload === '[DONE]') continue;
      try { onData(JSON.parse(payload)); } catch { /* ignore partial keepalive */ }
    }
  }
  if (buf.trim().startsWith('data:')) {
    const payload = buf.trim().slice(5).trim();
    if (payload && payload !== '[DONE]') {
      try { onData(JSON.parse(payload)); } catch { /* ignore */ }
    }
  }
}

/**
 * Stream a multi-turn chat reply across Anthropic / OpenAI-compatible / Gemini endpoints.
 * Falls back gracefully when a compatible provider answers with non-streaming JSON.
 */
export async function streamChat(
  messages: ChatMessage[],
  onDelta: (delta: string) => void,
  options: CompleteOptions = {},
): Promise<{ text: string; provider: LlmProvider; model: string }> {
  options.signal?.throwIfAborted();
  const connection = llmChatRequestFromEnv(options.env);
  if (!connection) {
    throw new LlmNotConfiguredError('No LLM configured. Set ZHIWO_LLM_PROVIDER and ZHIWO_LLM_API_KEY (or ZHIWO_LLM_BASE_URL for a local model).');
  }
  const { url, local, headers, provider, model, minMaxTokens, extraBody: extra } = connection;
  const maxTokens = Math.max(options.maxTokens ?? 2000, minMaxTokens);
  const signals = [options.signal, options.timeoutMs ? AbortSignal.timeout(options.timeoutMs) : undefined]
    .filter((s): s is AbortSignal => !!s);
  const signal = signals.length > 1 ? AbortSignal.any(signals) : signals[0];
  const fetchFn = options.fetchImpl ?? fetch;
  const sanitizer = modelOutputSanitizer(headers);
  const preview = sanitizer.preview(onDelta);

  let text = '';
  const push = (chunk: unknown) => {
    if (typeof chunk === 'string' && chunk) {
      text += chunk;
      preview.push(chunk);
    }
  };

  let body: unknown;
  if (provider === 'anthropic') {
    const sys = messages.filter((m) => m.role === 'system').map((m) => m.content).join('\n\n');
    const chat = messages.filter((m) => m.role !== 'system').map((m) => ({ role: m.role, content: m.content }));
    body = { model, max_tokens: maxTokens, ...(sys ? { system: sys } : {}), messages: chat, stream: true, ...extra };
  } else if (provider === 'gemini') {
    const sys = messages.filter((m) => m.role === 'system').map((m) => m.content).join('\n\n');
    const contents = messages
      .filter((m) => m.role !== 'system')
      .map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] }));
    body = { ...(sys ? { systemInstruction: { parts: [{ text: sys }] } } : {}), contents, generationConfig: { maxOutputTokens: maxTokens }, ...extra };
  } else {
    body = { model, max_tokens: maxTokens, messages, stream: true, ...extra };
  }
  const res = await fetchFn(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: JSON.stringify(body),
    ...(local ? { redirect: 'error' as const } : {}),
    signal,
  });
  if (!res.ok) {
    const detail = (await res.text().catch(() => '')).slice(0, 200);
    throw new Error(`LLM request failed: ${res.status} ${res.statusText}${detail ? ` — ${detail}` : ''}`);
  }
  await readSse(res, (ev: any) => {
    if (provider === 'anthropic') {
      if (ev?.type === 'content_block_delta' && ev?.delta?.type === 'text_delta') push(ev.delta.text);
      else if (Array.isArray(ev?.content)) push(ev.content.filter((b: any) => b?.type === 'text').map((b: any) => b.text).join(''));
    } else if (provider === 'gemini') {
      push((ev?.candidates?.[0]?.content?.parts ?? []).filter((p: any) => p?.thought !== true).map((p: any) => p?.text ?? '').join(''));
    } else {
      const ch = ev?.choices?.[0];
      push(ch?.delta?.content ?? ch?.message?.content);
    }
  });
  preview.end();
  return { text: sanitizer.text(text), provider, model };
}

async function completeOnce(
  connection: LlmConnection,
  prompt: string,
  maxTokens: number,
  options: CompleteOptions,
): Promise<unknown> {
  const { provider, model, headers, extraBody: extra, noJsonMode } = connection;
  const url = requestUrl(connection, false);
  const requestBody = (body: Record<string, unknown>, input: 'messages' | 'contents') => ({
    ...body, ...extra, ...(options.protectInput ? { [input]: body[input] } : {}),
  });

  if (provider === 'anthropic') {
    const json = await post(url, headers, requestBody({ model, max_tokens: maxTokens, messages: [{ role: 'user', content: prompt }] }, 'messages'), options);
    const text = (json?.content ?? []).filter((b: any) => b?.type === 'text').map((b: any) => b.text).join('');
    return parseJson(usable(text, json?.stop_reason === 'max_tokens'));
  }

  if (provider === 'gemini') {
    const json = await post(url, headers, requestBody({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: { responseMimeType: 'application/json', maxOutputTokens: maxTokens },
    }, 'contents'), options);
    const cand = json?.candidates?.[0];
    const text = (cand?.content?.parts ?? []).filter((p: any) => p?.thought !== true).map((p: any) => p?.text ?? '').join('');
    return parseJson(usable(text, cand?.finishReason === 'MAX_TOKENS'));
  }

  const json = await post(url, headers, requestBody({
    model,
    max_tokens: maxTokens,
    ...(noJsonMode ? {} : { response_format: { type: 'json_object' } }),
    messages: [{ role: 'user', content: prompt }],
  }, 'messages'), options);
  const choice = json?.choices?.[0];
  // `reasoning_content` (thinking) is deliberately ignored: only the answer is parsed.
  return parseJson(usable(choice?.message?.content ?? '', choice?.finish_reason === 'length'));
}
