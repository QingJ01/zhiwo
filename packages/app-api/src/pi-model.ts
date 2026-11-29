import { createHash } from 'node:crypto';
import { llmChatRequestFromEnv } from '@zhiwo/core';
import type { Api, Model } from '@zhiwo/pi-runtime';

export const THINKING_TOOL_ERROR = 'LLM thinking mode requires the text chat route';

// Pi can reopen a finished submission even when the model has been removed from settings.
// The concrete endpoint, model and credentials belong only to the outbound request.
export const PI_MODEL: Model<Api> = {
  api: 'zhiwo-fetch', provider: 'zhiwo', id: 'zhiwo-desktop', name: 'Zhiwo', baseUrl: '',
  input: ['text'], reasoning: false, contextWindow: 32_000, maxTokens: 2000,
  cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
};

const CONTROLLED_FIELDS = {
  openai: ['model', 'messages', 'tools', 'functions', 'function_call', 'tool_choice', 'response_format'],
  anthropic: ['model', 'messages', 'system', 'tools', 'tool_choice', 'mcp_servers'],
  gemini: ['contents', 'systemInstruction', 'system_instruction', 'tools', 'toolConfig', 'tool_config', 'cachedContent', 'cached_content'],
};

type Config = NonNullable<ReturnType<typeof llmChatRequestFromEnv>>;

function object(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : undefined;
}

function supportsTools(config: Config): boolean {
  const { provider, extraBody: extra, model } = config;
  if (CONTROLLED_FIELDS[provider].some((key) => Object.hasOwn(extra, key))) return false;
  if (extra.stream !== undefined && typeof extra.stream !== 'boolean') return false;

  const thinking = object(extra.thinking)?.type;
  if (extra.thinking !== undefined && thinking !== 'disabled') return false;
  if (provider === 'anthropic') return !object(extra.output_config)?.format;
  if (provider === 'gemini') {
    const generation = object(extra.generationConfig);
    const modalities = generation?.responseModalities;
    return !Object.hasOwn(extra, 'generation_config')
      && (generation?.candidateCount === undefined || generation.candidateCount === 1)
      && (!generation?.responseMimeType || generation.responseMimeType === 'text/plain')
      && !generation?.responseSchema && !generation?.responseJsonSchema
      && (modalities === undefined || (Array.isArray(modalities) && modalities.every((modality) => modality === 'TEXT')));
  }

  if (extra.n !== undefined && extra.n !== 1) return false;
  // Compatible services can require exact replay of reasoning text. Native OpenAI's effort
  // setting does not expose that text. DeepSeek's newer defaults can enable it implicitly.
  const nativeOpenAI = new URL(config.baseUrl).hostname === 'api.openai.com';
  const disabled = thinking === 'disabled' || extra.reasoning_effort === 'none';
  const modelId = model.split('/').at(-1)!;
  if (extra.include_reasoning || extra.return_reasoning || extra.enable_thinking || extra.reasoning) return false;
  if (!nativeOpenAI && extra.reasoning_effort !== undefined && !disabled) return false;
  if (/^(?:(?:deepseek[-_])?r1(?:[.:-]|$)|deepseek-reasoner|deepseek-v3\.2-speciale|o1-(?:preview|mini)(?:-|$))/i.test(modelId)) return false;
  if (/^(?:gemini-[3-9]|kimi-k[23].*thinking)/i.test(modelId)) return false;
  return disabled || !/^deepseek-(?:v[4-9]|flash)/i.test(modelId);
}

export function piRequestFromEnv(env: NodeJS.ProcessEnv) {
  const config = llmChatRequestFromEnv(env);
  if (!config) return undefined;
  try {
    const base = new URL(config.baseUrl);
    if (!['http:', 'https:'].includes(base.protocol) || base.username || base.password || base.search || base.hash) return undefined;
  } catch {
    return undefined;
  }
  if (!supportsTools(config)) return undefined;
  const { provider, url, model, minMaxTokens, extraBody } = config;
  const fingerprint = createHash('sha256').update(JSON.stringify([provider, url, model, minMaxTokens, extraBody])).digest('hex');
  return { ...config, fingerprint };
}

export function supportsPiProvider(env: NodeJS.ProcessEnv): boolean {
  return piRequestFromEnv(env) !== undefined;
}

export function piProviderFingerprint(env: NodeJS.ProcessEnv): string | undefined {
  return piRequestFromEnv(env)?.fingerprint;
}
