// Generated from Pi 1.7.0 by scripts/pi-runtime.mjs. See THIRD_PARTY_NOTICES.txt.
interface InstrumentOptions {
    description?: string;
    unit?: string;
}
interface HistogramOptions extends InstrumentOptions {
    /** Bucket hints; callers supply finite, strictly increasing values. */
    boundaries?: readonly number[];
}
interface TelemetryCounter {
    add(value: number, attributes?: SpanAttributes): void;
}
interface TelemetryUpDownCounter {
    add(value: number, attributes?: SpanAttributes): void;
}
interface TelemetryHistogram {
    record(value: number, attributes?: SpanAttributes, context?: TelemetryContext): void;
}
/**
 * Optional adapter capability with synchronous factories and recording methods.
 * Typed inputs are trusted; callers supply finite measurements and nonnegative counter increments.
 * Malformed input behavior is unspecified.
 */
interface TelemetryMetrics {
    counter(name: string, options?: InstrumentOptions): TelemetryCounter;
    upDownCounter(name: string, options?: InstrumentOptions): TelemetryUpDownCounter;
    histogram(name: string, options?: HistogramOptions): TelemetryHistogram;
}

type AttributeValue = string | number | boolean | readonly string[] | readonly number[] | readonly boolean[];
interface SpanAttributes {
    [name: string]: AttributeValue | undefined;
}
/** Opaque, JSON-serializable adapter-owned propagation data. */
type TelemetryCarrier = Record<string, string>;
/** Optional transport capability implemented by the application's telemetry adapter. */
interface TelemetryPropagation {
    inject(context: TelemetryContext): TelemetryCarrier | undefined;
    /** Absent or unknown carriers use the root; recognized identifiers are opaque strings. */
    extract(carrier: TelemetryCarrier | undefined): TelemetryContext;
}
interface SpanLink {
    context: TelemetryContext;
    attributes?: SpanAttributes;
}
interface SpanOptions {
    name: string;
    attributes?: SpanAttributes;
    links?: readonly SpanLink[];
}
type SpanStatus = {
    status: "ok";
} | {
    status: "error";
    error?: {
        name: string;
        message: string;
    };
};
/** Adapter contract for trusted typed inputs; malformed input behavior is unspecified. */
interface TelemetryContext {
    /** Adapter capabilities remain available on child spans and extracted parents. */
    readonly metrics?: TelemetryMetrics;
    readonly propagation?: TelemetryPropagation;
    startSpan<T>(options: SpanOptions, callback: (span: TelemetrySpan) => T | Promise<T>): Promise<T>;
}
interface TelemetrySpan extends TelemetryContext {
    addLink(link: SpanLink): void;
    addEvent(name: string, attributes?: SpanAttributes): void;
    setAttributes(attributes: SpanAttributes): void;
    setStatus(status: SpanStatus): void;
}

/** Typed identity for one value carried by a {@link Context}. */
interface ContextKey<T> {
    readonly token: symbol;
    /** Type-only marker that prevents keys with different value types from being interchangeable. */
    readonly valueType?: (value: T) => T;
}
/** Immutable invocation-scoped values passed explicitly through operations. */
interface Context$1 {
    readonly abortSignal: AbortSignal | undefined;
    readonly telemetry: TelemetrySpan;
    value<T>(key: ContextKey<T>): T | undefined;
    toString(): string;
}
declare const BACKGROUND_CONTEXT: Context$1;
/**
 * Derive a context cancelled by either the parent signal or the supplied signal.
 * The parent context remains unchanged.
 */
declare function withAbortSignal(signal: AbortSignal, context: Context$1): Context$1;
/** Derive an independently cancellable child context. */
declare function withCancel(context: Context$1): {
    readonly context: Context$1;
    readonly cancel: (reason?: unknown) => void;
};

type JsonValue$1 = null | boolean | number | string | JsonValue$1[] | {
    [key: string]: JsonValue$1;
};
type IsAny$2<T> = 0 extends 1 & T ? true : false;
/** Strict-JSON representation of an application data type. Unknown payloads become JsonValue. */
type JsonRepresentation$1<T> = IsAny$2<T> extends true ? JsonValue$1 : unknown extends T ? JsonValue$1 : T extends null | boolean | number | string ? T : T extends readonly (infer TItem)[] ? JsonRepresentation$1<TItem>[] : T extends object ? {
    [TKey in keyof T]: JsonRepresentation$1<T[TKey]>;
} : never;

/** A mutable transaction-scoped view of a JSON value, preserving tuple positions. */
type Draft<T, Depth extends readonly unknown[] = []> = Depth["length"] extends 8 ? T : T extends null | boolean | number | string ? T : T extends (...args: never[]) => unknown ? T : T extends object ? {
    -readonly [Key in keyof T]: Draft<T[Key], [...Depth, unknown]>;
} : T;

type Seg = string | number;
type Path = readonly Seg[];
type NonEmptyPath = readonly [Seg, ...Seg[]];
/**
 * Tuples are the form — in memory, on the wire, on disk.
 *
 * `r` is the ONLY op that replaces a whole value. `s`/`d`/`a`/`t` cannot target
 * the root: the type forbids it. `p` and `m` may, because a tracked value can
 * itself be an array. Operation shape is not canonical: an array may be emptied by either
 * a replacement or a root splice.
 *
 * `Op` knows nothing about the path dictionary. Interning, id references and
 * omitted paths live in `WireOp` and exist only between `encode` and `decode`.
 */
type Op = readonly ["r", JsonValue$1] | readonly ["s", NonEmptyPath, JsonValue$1] | readonly ["d", NonEmptyPath] | readonly ["a", NonEmptyPath, string] | readonly ["t", NonEmptyPath, number] | readonly ["p", Path, number, number, JsonValue$1[]]
/** Reorder an array in place: `new[i] = old[permutation[i]]`. */
 | readonly ["m", Path, number[]];

/**
 * Terminal result of one watch, tagged by `kind`. A watch ends only for good; a failure its source recovers from is a
 * `failed` call (`WatchCall`), and the watch stays open.
 *
 * - `stopped`: `stop()` was called.
 * - `aborted`: the context the watch was acquired with was aborted.
 * - `ended`: the source closed (its owner ended or closed).
 * - `listener_error`: the listener threw or rejected with `error`.
 * - `failed`: the source failed for good with `error`.
 */
type WatchEnd = {
    readonly kind: "stopped" | "aborted" | "ended";
} | {
    readonly kind: "listener_error";
    readonly error: Error;
} | {
    readonly kind: "failed";
    readonly error: unknown;
};
/**
 * One call of a JSON watch's listener, and one frame a source hands its watch, tagged by `kind`:
 *
 * - `value`: the newest value, the ops that turn the previous value into it, and whether the document the watch follows
 *   was retired since the previous value call. A retirement does not end the watch: `value` is then what the address
 *   shows after it (the source decides; a Durable document keeps the last value the watch was given, with no ops), and a
 *   document created there later arrives as `[["r", value]]`, possibly in the same call.
 * - `failed`: the source cannot compute its value now, with `error`; the watch stays open, and the next value arrives as
 *   `[["r", value]]`. `WatchHandle.value` keeps the last value.
 *
 * Plain data: the frame's context is the listener's second argument, never part of the call.
 */
type WatchCall<T> = {
    readonly kind: "value";
    readonly value: T;
    readonly ops: readonly Op[];
    readonly retired: boolean;
} | {
    readonly kind: "failed";
    readonly error: unknown;
};
/**
 * Serialized observation of an immutable value: one listener call at a time; changes made meanwhile arrive folded into
 * the next call.
 */
interface WatchHandle<T> {
    /** Acquisition revision before start; latest delivered immutable revision afterward (a `failed` call keeps it). */
    readonly value: T;
    /** Install the sole asynchronous listener. Never invokes it inline. */
    start(listener: (call: WatchCall<T>, context: Context$1) => Promise<void>): void;
    /** Idempotently stop future callbacks and return this watch's terminal result. */
    stop(): Promise<WatchEnd>;
    /** Settle when the watch terminates; an already-running callback remains caller-owned. */
    readonly closed: Promise<WatchEnd>;
}

/**
 * Fold `Context.systemPrompt` and `Context.tools` into a leading system message.
 * This is the only entry point that produces a {@link TranscriptContext}; every
 * provider-facing function expects the result.
 */
declare function normalizeContext(context: Context): TranscriptContext;
/**
 * Any message list. The replay helpers only read entries whose role is `"system"`, so
 * agent transcripts that carry custom message roles can be passed without filtering.
 */
type TranscriptMessages = readonly {
    role: string;
}[];
/**
 * Replay every system message into one leading system message holding the current
 * prompt and tools. Later `content` is appended to the base prompt, `sections` are
 * patched by name, and tools are resolved with {@link getCurrentTools}.
 */
declare function getCurrentSystemMessage(messages: TranscriptMessages): SystemMessage | undefined;

/** The value type of a TypeBox schema type by its `'~kind'`, or its `Type.Unsafe` type; `unknown` for other kinds. */
type TypeBoxStatic<S> = S extends {
    readonly "~kind": infer K;
} ? KindStatic<S, K> : S extends {
    readonly "~unsafe": infer T;
} ? T : unknown;
interface Primitives {
    String: string;
    Number: number;
    Integer: number;
    Boolean: boolean;
    Null: null;
    BigInt: bigint;
    Undefined: undefined;
    Unknown: unknown;
    Any: any;
}
type KindStatic<S, K> = K extends keyof Primitives ? Primitives[K] : K extends "Literal" ? S extends {
    readonly const: infer V;
} ? V : unknown : K extends "Array" ? S extends {
    readonly items: infer I;
} ? Static<I>[] : unknown : K extends "Object" ? S extends {
    readonly properties: infer P;
} ? ObjectStatic<P> : unknown : K extends "Union" ? S extends {
    readonly anyOf: readonly (infer B)[];
} ? Static<B> : unknown : K extends "Record" ? S extends {
    readonly patternProperties: infer P;
} ? Record<RecordKey<keyof P>, Static<P[keyof P]>> : unknown : K extends "Enum" ? S extends {
    readonly enum: readonly (infer V)[];
} ? V : unknown : K extends "Tuple" ? S extends {
    readonly items: infer I extends readonly unknown[];
} ? {
    -readonly [N in keyof I]: Static<I[N]>;
} : unknown : unknown;
type Optional = {
    readonly "~optional": true;
};
type Readonly$1 = {
    readonly "~readonly": true;
};
type ObjectStatic<P> = keyof P extends never ? object : Simplify<{
    -readonly [K in keyof P as P[K] extends Optional | Readonly$1 ? never : K]: Static<P[K]>;
} & {
    -readonly [K in keyof P as P[K] extends Optional ? (P[K] extends Readonly$1 ? never : K) : never]?: Static<P[K]>;
} & {
    readonly [K in keyof P as P[K] extends Readonly$1 ? (P[K] extends Optional ? never : K) : never]: Static<P[K]>;
} & {
    readonly [K in keyof P as P[K] extends Optional ? (P[K] extends Readonly$1 ? K : never) : never]?: Static<P[K]>;
}>;
type Simplify<T> = {
    [K in keyof T]: T[K];
} & {};
type RecordKey<Pattern> = Pattern extends "^-?(?:0|[1-9][0-9]*)$" | "^-?(?:0|[1-9][0-9]*)(?:\\.[0-9]+)?$" ? number : string;

declare const STATIC: unique symbol;
/** A JSON Schema object whose valid values have type `T` (a type-level brand; nothing extra exists at run time). */
type Schema<T = unknown> = {
    readonly [keyword: string]: unknown;
} & {
    readonly [STATIC]?: T;
};
/**
 * The type of the values `S` accepts: the type a builder recorded; for a TypeBox schema (`'~kind'` or `'~unsafe'`),
 * TypeBox's static type for the common kinds (see `TypeBoxStatic`); else `unknown`.
 */
type Static<S> = S extends {
    readonly "~kind": unknown;
} | {
    readonly "~unsafe": unknown;
} ? TypeBoxStatic<S> : S extends {
    readonly [STATIC]?: infer T;
} ? unknown extends T ? unknown : T : unknown;

declare const OpenAICompletionsCompatSchema: Schema<{
    supportsStore?: boolean | undefined;
    supportsDeveloperRole?: boolean | undefined;
    supportsReasoningEffort?: boolean | undefined;
    supportsUsageInStreaming?: boolean | undefined;
    supportsFinishReason?: boolean | undefined;
    maxTokensField?: "max_completion_tokens" | "max_tokens" | undefined;
    requiresToolResultName?: boolean | undefined;
    requiresAssistantAfterToolResult?: boolean | undefined;
    requiresNonNullAssistantContent?: boolean | undefined;
    requiresToolsWithToolHistory?: boolean | undefined;
    requiresThinkingAsText?: boolean | undefined;
    requiresReasoningContentOnAssistantMessages?: boolean | undefined;
    thinkingFormat?: "ant-ling" | "baseten" | "chat-template" | "deepseek" | "openai" | "openrouter" | "qwen" | "qwen-chat-template" | "string-thinking" | "together" | "zai" | undefined;
    chatTemplateKwargs?: Record<string, string | number | boolean | {
        $var: "thinking.budget" | "thinking.effort" | "thinking.enabled";
        omitWhenOff?: boolean | undefined;
    } | null> | undefined;
    chatTemplateArgs?: Record<string, string | number | boolean | {
        $var: "thinking.budget" | "thinking.effort" | "thinking.enabled";
        omitWhenOff?: boolean | undefined;
    } | null> | undefined;
    openRouterRouting?: {
        allow_fallbacks?: boolean | undefined;
        require_parameters?: boolean | undefined;
        data_collection?: "allow" | "deny" | undefined;
        zdr?: boolean | undefined;
        enforce_distillable_text?: boolean | undefined;
        order?: string[] | undefined;
        only?: string[] | undefined;
        ignore?: string[] | undefined;
        quantizations?: string[] | undefined;
        sort?: string | {
            by?: string | undefined;
            partition?: string | null | undefined;
        } | undefined;
        max_price?: {
            prompt?: string | number | undefined;
            completion?: string | number | undefined;
            image?: string | number | undefined;
            audio?: string | number | undefined;
            request?: string | number | undefined;
        } | undefined;
        preferred_min_throughput?: number | {
            p50?: number | undefined;
            p75?: number | undefined;
            p90?: number | undefined;
            p99?: number | undefined;
        } | undefined;
        preferred_max_latency?: number | {
            p50?: number | undefined;
            p75?: number | undefined;
            p90?: number | undefined;
            p99?: number | undefined;
        } | undefined;
    } | undefined;
    vercelGatewayRouting?: {
        only?: string[] | undefined;
        order?: string[] | undefined;
    } | undefined;
    zaiToolStream?: boolean | undefined;
    thinkingTokenBudgetField?: "thinking_budget" | "thinking_budget_tokens" | "thinking_token_budget" | undefined;
    supportsThinkingTokenBudget?: boolean | undefined;
    supportsOpenAIGrammarTools?: boolean | undefined;
    supportsMidConvoSystemMessages?: boolean | undefined;
    supportsMidConvoToolAdditions?: boolean | undefined;
    supportsStrictMode?: boolean | undefined;
    cacheControlFormat?: "anthropic" | undefined;
    sendSessionAffinityHeaders?: boolean | undefined;
    sessionAffinityFormat?: "openai" | "openai-nosession" | "openrouter" | undefined;
    promptCacheKeyMode?: "auto" | "disabled" | "enabled" | undefined;
    supportsLongCacheRetention?: boolean | undefined;
    vllmPriority?: number | undefined;
}>;
declare const OpenAIResponsesCompatSchema: Schema<{
    supportsDeveloperRole?: boolean | undefined;
    supportsMidConvoSystemMessages?: boolean | undefined;
    sessionAffinityFormat?: "openai" | "openai-nosession" | "openrouter" | undefined;
    promptCacheKeyMode?: "auto" | "disabled" | "enabled" | undefined;
    supportsLongCacheRetention?: boolean | undefined;
    supportsStrictMode?: boolean | undefined;
    supportsOpenAIGrammarTools?: boolean | undefined;
    supportsAdditionalTools?: boolean | undefined;
    supportsToolSearch?: boolean | undefined;
    supportsExplicitPromptCacheMode?: boolean | undefined;
    supportsMidConvoEffort?: boolean | undefined;
    supportsMaxOutputTokens?: boolean | undefined;
}>;
declare const AnthropicMessagesCompatSchema: Schema<{
    supportsEagerToolInputStreaming?: boolean | undefined;
    supportsLongCacheRetention?: boolean | undefined;
    sendSessionAffinityHeaders?: boolean | undefined;
    sessionAffinityFormat?: "openrouter" | undefined;
    supportsCacheControlOnTools?: boolean | undefined;
    supportsTemperature?: boolean | undefined;
    forceAdaptiveThinking?: boolean | undefined;
    allowEmptySignature?: boolean | undefined;
    supportsStrictTools?: boolean | undefined;
    supportsMidConvoEffort?: boolean | undefined;
    supportsMidConvoSystemMessages?: boolean | undefined;
    supportsMidConvoToolChanges?: boolean | undefined;
    supportsMessageThreads?: boolean | undefined;
    allowedFallbackModels?: {
        provider: string;
        model: string;
        cost: {
            input: number;
            output: number;
            cacheRead: number;
            cacheWrite: number;
            imageOutput?: number | undefined;
            tiers?: {
                input: number;
                output: number;
                cacheRead: number;
                cacheWrite: number;
                inputTokensAbove: number;
            }[] | undefined;
        };
    }[] | undefined;
}>;
declare const BedrockCompatSchema: Schema<{
    supportsStrictMode?: boolean | undefined;
    supportsReasoningReplay?: boolean | undefined;
}>;
declare const MistralConversationsCompatSchema: Schema<{
    supportsMidConvoSystemMessages?: boolean | undefined;
    supportsStrictMode?: boolean | undefined;
}>;
declare const GoogleCompatSchema: Schema<{
    supportsStrictMode?: boolean | undefined;
}>;
declare const SystemOneCompatSchema: Schema<{
    imageInput?: "assets" | "images" | "state-image-urls" | undefined;
    sendImageOptInHeader?: boolean | undefined;
}>;
/** Compatibility settings for OpenAI-compatible completions APIs. */
interface OpenAICompletionsCompat extends Static<typeof OpenAICompletionsCompatSchema> {
}
/** Compatibility settings for OpenAI Responses APIs. */
interface OpenAIResponsesCompat extends Static<typeof OpenAIResponsesCompatSchema> {
}
/** Compatibility settings for Anthropic Messages-compatible APIs. */
interface AnthropicMessagesCompat extends Static<typeof AnthropicMessagesCompatSchema> {
}
/** Compatibility settings for Amazon Bedrock models. */
interface BedrockCompat extends Static<typeof BedrockCompatSchema> {
}
/** Compatibility settings for the Mistral chat API. */
interface MistralConversationsCompat extends Static<typeof MistralConversationsCompatSchema> {
}
/** Compatibility settings for the Google Generative AI and Vertex APIs. */
interface GoogleCompat extends Static<typeof GoogleCompatSchema> {
}
/** Compatibility settings for System One classifier APIs. */
interface SystemOneCompat extends Static<typeof SystemOneCompatSchema> {
}

declare const ThinkingLevelSchema: Schema<"high" | "low" | "max" | "medium" | "minimal" | "xhigh">;
declare const ModelThinkingLevelSchema: Schema<"high" | "low" | "max" | "medium" | "minimal" | "off" | "xhigh">;
declare const ModelInputModalitySchema: Schema<"image" | "text">;
declare const CacheRetentionSchema: Schema<"long" | "none" | "short">;
declare const ThinkingLevelMapSchema: Schema<{
    off?: string | null | undefined;
    minimal?: string | null | undefined;
    low?: string | null | undefined;
    medium?: string | null | undefined;
    high?: string | null | undefined;
    xhigh?: string | null | undefined;
    max?: string | null | undefined;
}>;
declare const ModelPromptCacheSchema: Schema<{
    short?: number | undefined;
    long?: number | undefined;
}>;
declare const ModelCostSchema: Schema<{
    input: number;
    output: number;
    cacheRead: number;
    cacheWrite: number;
    imageOutput?: number | undefined;
    tiers?: {
        input: number;
        output: number;
        cacheRead: number;
        cacheWrite: number;
        inputTokensAbove: number;
    }[] | undefined;
}>;
declare const ModelInputLimitsSchema: Schema<{
    maxRequestBytes?: number | undefined;
    images?: {
        resize?: {
            maxWidth?: number | undefined;
            maxHeight?: number | undefined;
            maxBytes?: number | undefined;
            jpegQuality?: number | undefined;
        } | undefined;
        maxPerMessage?: number | undefined;
        maxPerRequest?: number | undefined;
    } | undefined;
}>;
type ThinkingLevel = Static<typeof ThinkingLevelSchema>;
type ModelThinkingLevel = Static<typeof ModelThinkingLevelSchema>;
type ThinkingLevelMap = Static<typeof ThinkingLevelMapSchema>;
type ModelInputModality = Static<typeof ModelInputModalitySchema>;
type CacheRetention = Static<typeof CacheRetentionSchema>;
type ModelPromptCache = Static<typeof ModelPromptCacheSchema>;
type ModelCost = Static<typeof ModelCostSchema>;
type ModelInputLimits = Static<typeof ModelInputLimitsSchema>;

interface DiagnosticErrorInfo {
    name?: string;
    message: string;
    stack?: string;
    code?: string | number;
}
interface AssistantMessageDiagnostic {
    type: string;
    timestamp: number;
    error?: DiagnosticErrorInfo;
    details?: JsonObject$1;
}

declare class EventStream<T, R = T> implements AsyncIterable<T> {
    private queue;
    private waiting;
    protected done: boolean;
    private finalResultPromise;
    private resolveFinalResult;
    private isComplete;
    private extractResult;
    constructor(isComplete: (event: T) => boolean, extractResult: (event: T) => R);
    push(event: T): void;
    end(result?: R): void;
    [Symbol.asyncIterator](): AsyncIterator<T>;
    result(): Promise<R>;
}
/**
 * Event stream of one assistant response. It also times the response: the final message (`done` or `error` event, or
 * the result passed to `end()`) gets `durationMs`, measured with a monotonic clock from the stream's creation, unless
 * the message already has one or its `timestamp` predates the stream. A stream that forwards a response which started
 * elsewhere, such as a deferred result fetched later, therefore leaves it untimed.
 */
declare class AssistantMessageEventStream extends EventStream<AssistantMessageEvent, AssistantMessage> {
    #private;
    constructor();
    push(event: AssistantMessageEvent): void;
    end(result?: AssistantMessage): void;
}
/** Factory function for AssistantMessageEventStream (for use in extensions) */
declare function createAssistantMessageEventStream(): AssistantMessageEventStream;

/**
 * Request auth for a single model request. If a value cannot be expressed as
 * `apiKey`, `headers`, or `baseUrl`, it is provider config, not auth.
 */
interface ModelAuth {
    apiKey?: string;
    headers?: ProviderHeaders;
    baseUrl?: string;
}
/**
 * Stored api-key credential. `env` holds provider-scoped environment/config
 * values such as Cloudflare account/gateway ids.
 */
interface ApiKeyCredential {
    type: "api_key";
    key?: string;
    env?: ProviderEnv;
}
/** OAuth token data returned by extension compatibility flows. */
interface OAuthCredentials {
    refresh: string;
    access: string;
    expires: number;
    [key: string]: unknown;
}
/** Stored canonical OAuth credential. */
interface OAuthCredential extends OAuthCredentials {
    type: "oauth";
}
/** One type-tagged credential per provider — the shape of today's auth.json. */
type Credential = ApiKeyCredential | OAuthCredential;
/** Non-secret credential metadata for account/status enumeration. */
interface CredentialInfo {
    providerId: string;
    type: Credential["type"];
}
/** Optional cancellation for public auth and credential operations. */
interface AuthOperationOptions {
    signal?: AbortSignal;
}
/**
 * App-owned credential storage, keyed by `Provider.id`, one credential per
 * provider. `modify` is the only write path, so every mutation is a
 * serialized read-modify-write; `Models.getAuth()` runs OAuth refresh inside
 * `modify` so concurrent requests cannot double-refresh a rotated token. The
 * app persists a credential after login via
 * `modify(provider.id, async () => credential)`. Login/logout orchestration
 * is app-owned.
 *
 * Error semantics: `read` resolves `undefined` for missing entries. Methods
 * reject only on storage failure; `Models` wraps such rejections in
 * `ModelsError` with code "auth". Best-effort stores that serve an in-memory
 * view and record persistence errors internally (like coding-agent's
 * AuthStorage) are valid implementations.
 */
interface CredentialStore {
    /**
     * Read the stored credential, possibly expired. Display/status use;
     * resolved request auth comes from `Models.getAuth()`.
     */
    read(providerId: string, options?: AuthOperationOptions): Promise<Credential | undefined>;
    /**
     * List stored credential metadata without resolving or exposing secrets.
     * Implementations must not execute configured API-key commands while listing.
     */
    list(options?: AuthOperationOptions): Promise<readonly CredentialInfo[]>;
    /**
     * Serialized write — the only write path. `fn` sees the current credential
     * because correct writes (refresh, login-during-refresh) depend on it;
     * return the new credential, or undefined to leave the entry unchanged.
     * Mutual exclusion per provider id, cross-process too where the backing
     * store supports it (e.g. a file lock). Resolves with the post-write
     * credential. Rejections from `fn` propagate.
     */
    modify(providerId: string, fn: (current: Credential | undefined) => Promise<Credential | undefined>, options?: AuthOperationOptions): Promise<Credential | undefined>;
    /** Remove a credential (logout). Implementations serialize this against `modify`. */
    delete(providerId: string, options?: AuthOperationOptions): Promise<void>;
}
/** Environment access for auth resolution. Injectable for tests and browsers. */
interface AuthContext {
    env(name: string): Promise<string | undefined>;
    /** Check whether a file exists. Supports a leading `~`. Always false in browsers. */
    fileExists(path: string): Promise<boolean>;
}
/** Result of resolving auth for a model. */
interface AuthResult {
    auth: ModelAuth;
    /** Provider-scoped environment/config values resolved from credentials and ambient context. */
    env?: ProviderEnv;
    /** Human-readable label for status UI: "ANTHROPIC_API_KEY", "OAuth", "~/.aws/credentials". */
    source?: string;
}
interface AuthCheck {
    source?: string;
    type: "api_key" | "oauth";
}
type AuthType = "api_key" | "oauth";
/**
 * Prompt shown to the user during login. `signal` lets the flow cancel a
 * pending prompt when an out-of-band event resolves the step, e.g. a
 * `manual_code` prompt raced against a callback server, aborted when the
 * callback wins.
 */
type AuthPrompt = {
    signal?: AbortSignal;
} & ({
    type: "text";
    message: string;
    placeholder?: string;
} | {
    type: "secret";
    message: string;
    placeholder?: string;
} | {
    type: "select";
    message: string;
    options: readonly {
        id: string;
        label: string;
        description?: string;
    }[];
} | {
    type: "manual_code";
    message: string;
    placeholder?: string;
});
interface AuthInfoLink {
    url: string;
    label?: string;
}
type AuthEvent = {
    type: "info";
    message: string;
    links?: readonly AuthInfoLink[];
} | {
    type: "auth_url";
    url: string;
    instructions?: string;
} | {
    type: "device_code";
    userCode: string;
    verificationUri: string;
    /** Offer best-effort browser opening on user confirmation. Defaults to true; clients may ignore it. */
    openBrowserOnConfirm?: boolean;
    /** Offer copying of userCode on user confirmation, replacing the clipboard. Defaults to true. */
    copyCodeOnConfirm?: boolean;
    intervalSeconds?: number;
    expiresInSeconds?: number;
} | {
    type: "progress";
    message: string;
};
/**
 * Login interaction callbacks serving both api-key and OAuth flows.
 *
 * `prompt()` returns the entered/selected string (`select` returns the option
 * id). Rejects on cancel/abort. `signal` aborts the whole login flow;
 * per-prompt cancellation uses `AuthPrompt.signal`.
 */
interface AuthInteraction {
    signal?: AbortSignal;
    prompt(prompt: AuthPrompt): Promise<string>;
    notify(event: AuthEvent): void;
}
/** Normalized interaction passed to provider login implementations. */
type ProviderAuthInteraction = AuthInteraction & {
    signal: AbortSignal;
};
/**
 * Api-key auth: stored key/provider env plus ambient sources (env vars, AWS
 * profiles, ADC files). Ambient-only providers omit `login`.
 */
interface ApiKeyAuth {
    /** Display name, e.g. "Anthropic API key". */
    name: string;
    /** Interactive setup (prompt for key/provider env). Absent = ambient-only. */
    login?(interaction: ProviderAuthInteraction): Promise<ApiKeyCredential>;
    /**
     * Optional side-effect-free availability check. Use this when `resolve()` may
     * execute commands or perform other request-time work. Missing means Models
     * checks availability by resolving auth.
     */
    check?(input: {
        ctx: AuthContext;
        credential?: ApiKeyCredential;
        signal: AbortSignal;
    }): Promise<AuthCheck | undefined>;
    /**
     * Resolve auth from the stored credential and/or ambient sources, merging
     * per field (`credential.key ?? env("...")`, `credential.env?.NAME ?? env("...")`).
     * undefined = not configured. Resolution is provider-scoped; model-specific
     * endpoint preparation happens after auth has been resolved.
     */
    resolve(input: {
        ctx: AuthContext;
        credential?: ApiKeyCredential;
        signal: AbortSignal;
    }): Promise<AuthResult | undefined>;
}
/** App-supplied context for `Models.login`. */
interface LoginOptions {
    /**
     * Returns the stable ID of this app installation, e.g. sent to OpenAI as its
     * agent host ID. Called only by login flows that need it, so apps can create
     * the ID on first use and must return the same ID on every later call.
     */
    getDeviceId?: () => string;
    /**
     * Name this app introduces itself with during login, e.g. OpenAI's agent name hint and
     * Codex originator. Defaults to pi's own name.
     */
    agentName?: string;
}
/**
 * OAuth auth. The `refresh`/`toAuth` split lets `Models` own the locked
 * refresh pattern: `refresh` produces a credential, `toAuth` derives request
 * auth from whatever credential ends up stored.
 */
interface OAuthAuth {
    /** Display name, e.g. "Anthropic (Claude Pro/Max)". */
    name: string;
    /** Whether access through this auth method is backed by a provider subscription. */
    isSubscription?: boolean;
    /** Selector label for the OAuth login option, e.g. "Sign in with SuperGrok or X Premium". */
    loginLabel?: string;
    login(interaction: ProviderAuthInteraction, options?: LoginOptions): Promise<OAuthCredential>;
    /**
     * Exchange the refresh token. Network call; throws on failure
     * (invalid_grant etc.). `Models` runs this under the store lock.
     */
    refresh(credential: OAuthCredential, signal: AbortSignal): Promise<OAuthCredential>;
    /**
     * Side-effect-free derivation of request auth from a valid credential.
     * Covers per-credential baseUrl (GitHub Copilot). Async so lazy wrappers
     * can load the implementation on first use.
     */
    toAuth(credential: OAuthCredential): Promise<ModelAuth>;
}
/**
 * Provider auth. At least one of `apiKey`/`oauth` must be present: even
 * ambient-credential providers and keyless local servers provide `apiKey`
 * auth whose `resolve()` reports whether the provider is configured.
 */
interface ProviderAuth {
    apiKey?: ApiKeyAuth;
    oauth?: OAuthAuth;
}

interface AuthResolutionOverrides {
    apiKey?: string;
    env?: ProviderEnv;
    /** Require this much remaining OAuth-token validity; defaults to five minutes. */
    minOAuthValidityMs?: number;
    signal?: AbortSignal;
}

interface ModelsStoreEntry {
    /** Persisted models of every type. */
    models: readonly AnyModel[];
    /** Unix timestamp from the remote catalog's Last-Modified header. */
    lastModified?: number;
    /** Unix timestamp of the last completed remote check. */
    checkedAt?: number;
    /**
     * Opaque validator from the remote catalog's ETag header, stored verbatim
     * (quotes included) and echoed back as If-None-Match.
     */
    etag?: string;
}
interface ModelsStoreOperationOptions {
    signal?: AbortSignal;
}
/** Persistent model catalogs keyed by provider ID. */
interface ModelsStore {
    read(providerId: string, options?: ModelsStoreOperationOptions): Promise<ModelsStoreEntry | undefined>;
    write(providerId: string, entry: ModelsStoreEntry, options?: ModelsStoreOperationOptions): Promise<void>;
    delete(providerId: string, options?: ModelsStoreOperationOptions): Promise<void>;
}

interface ModelsPublication {
    /** Provider-selected persisted catalog. Omit to leave storage unchanged; null deletes it. */
    persist?: ModelsStoreEntry | null;
    /** Optional synchronous update of provider-private in-memory catalog state. */
    update?: () => void;
}
interface RefreshModelsContext {
    /** Effective configured credential. OAuth credentials are refreshed before network access. */
    credential?: Credential;
    /** Immutable provider-scoped catalog snapshot captured before this refresh phase. */
    stored?: Readonly<ModelsStoreEntry>;
    /**
     * Generation-checked publication. Persistence policy remains provider-owned;
     * the update runs synchronously only after the selected persistence mutation.
     */
    publish(publication: ModelsPublication): Promise<boolean>;
    /** False during offline/cache-only initialization. */
    allowNetwork: boolean;
    /** Bypass provider freshness checks and fetch immediately when network access is allowed. */
    force?: boolean;
    /** Always present, including when the public refresh caller omits its optional signal. */
    signal: AbortSignal;
    /**
     * Base URL of the registered provider, including configuration overrides that wrappers apply
     * outside the provider receiving this context.
     */
    baseUrl?: string;
}
interface ModelsRefreshOptions {
    allowNetwork?: boolean;
    /** Restrict refresh to these provider IDs. Unknown and static providers are ignored. */
    providers?: readonly string[];
    /** Bypass provider freshness checks and fetch immediately when network access is allowed. */
    force?: boolean;
    signal?: AbortSignal;
}
interface ModelsRefreshResult {
    aborted: boolean;
    errors: ReadonlyMap<string, Error>;
}
interface ModelsRequestTransforms {
    /** Transform fully assembled model/auth/request headers before provider dispatch. */
    transformHeaders?: (headers: ProviderHeaders) => ProviderHeaders | Promise<ProviderHeaders>;
}
type ModelsApiStreamOptions<TApi extends Api> = ApiStreamOptions<TApi> & ModelsRequestTransforms;
type ModelsSimpleStreamOptions = SimpleStreamOptions & ModelsRequestTransforms;
type ModelsDeferredFetchOptions = DeferredFetchOptions & ModelsRequestTransforms;
type ModelsDeferredCancelOptions = DeferredCancelOptions & ModelsRequestTransforms;
type ModelsImagesOptions = ImagesOptions & ModelsRequestTransforms;
type ModelsClassifierOptions = ClassifierOptions & ModelsRequestTransforms;
/** Any model a provider with chat APIs `TApi` can list. */
type ProviderModel<TApi extends Api> = Model<TApi> | ImageModel<ImageApi> | ClassifierModel<ClassifierApi>;
/**
 * A provider is the concrete runtime unit. It owns id/name/base metadata,
 * auth methods, model listing, and the operations its models support
 * (streaming, image generation, classification).
 *
 * `TApi` lets concrete provider factories declare which chat APIs their models
 * use (e.g. `openaiProvider(): Provider<"openai-responses" | "openai-completions">`),
 * giving typed chat model lists to direct factory users. Other model types use
 * their operation-specific API unions. Inside a `Models` collection providers
 * are held as `Provider<Api>`.
 */
interface Provider<TApi extends Api = Api> {
    readonly id: string;
    readonly name: string;
    readonly baseUrl?: string;
    readonly headers?: ProviderHeaders;
    /**
     * Required: at least one of `apiKey`/`oauth`. Every provider has auth
     * semantics — even providers with only ambient credentials (env vars, AWS
     * profiles, ADC files) and keyless local servers provide `apiKey` auth
     * whose `resolve()` reports whether the provider is configured.
     * `Models.getAuth()` returns undefined when the provider is unconfigured.
     */
    readonly auth: ProviderAuth;
    /**
     * Current known chat models, sync. Static providers return their catalog;
     * dynamic providers return the list as of the last `refreshModels()` (empty
     * before the first). Must not throw; `Models` treats a throwing
     * implementation as having no models.
     */
    getModels(): readonly Model<TApi>[];
    /**
     * Current known models of every type, sync, with the same contract as
     * `getModels()`. Providers with only chat models may omit it; `Models` then
     * uses `getModels()`. Model ids are unique within each type; one upstream
     * model may have separate entries for different operations.
     */
    getAllModels?(): readonly ProviderModel<TApi>[];
    /**
     * Dynamic providers only: restore `context.stored` and optionally fetch a newer list using
     * the effective credential. Implementations retain their previous list on failure, publish
     * persistence and synchronous state changes through `context.publish()`, and honor the
     * shared abort signal for blocking work.
     */
    refreshModels?(context: RefreshModelsContext): Promise<void>;
    /**
     * What the network phase of `refreshModels` needs. "credential" (the default) receives the
     * effective credential, so an expired OAuth token is refreshed first. "configured" is for catalogs
     * served by a source other than the provider, such as pi.dev: the phase still runs only when the
     * provider is configured, but OAuth is never refreshed for it and `context.credential` is undefined.
     */
    readonly refreshModelsAuth?: "credential" | "configured";
    /**
     * Optional provider policy for credential-specific model availability.
     * `getModels()` remains the complete synchronous chat catalog; `Models.getAvailable()`
     * applies this filter after confirming that provider auth is configured.
     */
    filterModels?(models: readonly Model<TApi>[], credential: Credential | undefined): readonly Model<TApi>[];
    /**
     * Optional credential-specific availability policy across every model type.
     * Without it, `Models.getAllAvailable()` applies `filterModels` to chat models
     * and keeps every other model.
     */
    filterAllModels?(models: readonly ProviderModel<TApi>[], credential: Credential | undefined): readonly ProviderModel<TApi>[];
    /** Stream a normalized transcript. `Models` normalizes the caller's `Context` before dispatching here. */
    stream<T extends TApi>(model: Model<T>, context: TranscriptContext, options?: ApiStreamOptions<T>): AssistantMessageEventStream;
    streamSimple(model: Model<TApi>, context: TranscriptContext, options?: SimpleStreamOptions): AssistantMessageEventStream;
    fetchDeferred?(model: Model<TApi>, handle: DeferredHandle, options?: DeferredFetchOptions): AssistantMessageEventStream;
    cancelDeferred?(model: Model<TApi>, handle: DeferredHandle, options?: DeferredCancelOptions): Promise<void>;
    /** Present when the provider supports dedicated image models. Never rejects. */
    generateImages?(model: ImageModel<ImageApi>, context: ImagesContext, options?: ImagesOptions): Promise<AssistantImages>;
    /** Present when the provider supports structured classifier models. Never rejects. */
    classify?(model: ClassifierModel<ClassifierApi>, context: ClassifierContext, options?: ClassifierOptions): Promise<ClassifierResult>;
}
/**
 * Runtime collection of providers plus auth application and request
 * convenience. Providers own request behavior; `Models` resolves auth and
 * delegates each request to the provider that owns the model.
 *
 * Read accessors come in three flavors: the unqualified ones (`getModels`,
 * `getModel`, `getAvailable`) return chat models, the `*OfType` accessors
 * return one model type, and `getAllModels`/`getAllAvailable` return every type.
 */
interface Models {
    getProviders(): readonly Provider[];
    getProvider(id: string): Provider | undefined;
    /**
     * Sync read of last-known chat models from one provider or all providers.
     * Best-effort: a provider whose `getModels()` throws yields no models.
     */
    getModels(provider?: string): readonly Model<Api>[];
    /**
     * Sync runtime chat model lookup against last-known lists. Dynamic model lists
     * are typed as `Model<Api>`; narrow with the `hasApi()` type guard.
     */
    getModel(provider: string, id: string): Model<Api> | undefined;
    /** Sync read of last-known models of one type from one provider or all providers. */
    getModelsOfType<TType extends ModelType>(type: TType, provider?: string): readonly ModelTypeMap[TType][];
    /** Sync runtime lookup of a model of one type against last-known lists. */
    getModelOfType<TType extends ModelType>(type: TType, provider: string, id: string): ModelTypeMap[TType] | undefined;
    /** Sync read of last-known models of every type from one provider or all providers. */
    getAllModels(provider?: string): readonly AnyModel[];
    /**
     * Refresh selected configured dynamic providers concurrently (all when `providers` is omitted).
     * Provider errors and cancellation are returned without rejecting; static, unknown, and
     * unconfigured providers are skipped.
     */
    refresh(options?: ModelsRefreshOptions): Promise<ModelsRefreshResult>;
    /** Check whether a provider has complete auth configuration without refreshing OAuth. */
    checkAuth(providerId: string, options?: AuthOperationOptions): Promise<AuthCheck | undefined>;
    /** Return chat models whose providers have complete auth configuration. */
    getAvailable(providerId?: string, options?: AuthOperationOptions): Promise<readonly Model<Api>[]>;
    /** Return models of one type whose providers have complete auth configuration. */
    getAvailableOfType<TType extends ModelType>(type: TType, providerId?: string, options?: AuthOperationOptions): Promise<readonly ModelTypeMap[TType][]>;
    /** Return models of every type whose providers have complete auth configuration. */
    getAllAvailable(providerId?: string, options?: AuthOperationOptions): Promise<readonly AnyModel[]>;
    /**
     * Resolve provider-scoped auth by provider id, or provider auth plus static
     * model headers when passed a model. Includes a source label for status UI.
     * Resolves `undefined` when the provider is unknown or unconfigured.
     * Rejects with `ModelsError`: code "oauth" when a token refresh fails (the
     * stored credential is preserved for retry; re-login fixes it), code "auth"
     * when api-key resolution or the credential store fails. Request paths
     * surface rejections as stream errors.
     */
    getAuth(providerId: string, overrides?: AuthResolutionOverrides): Promise<AuthResult | undefined>;
    getAuth(model: AnyModel, overrides?: AuthResolutionOverrides): Promise<AuthResult | undefined>;
    /** Run a provider-owned login flow and persist its returned credential. */
    login(providerId: string, type: AuthType, interaction: AuthInteraction, options?: LoginOptions): Promise<Credential>;
    /** Remove the stored credential for a provider. */
    logout(providerId: string, options?: AuthOperationOptions): Promise<void>;
    stream<TApi extends Api>(model: Model<TApi>, context: Context, options?: ModelsApiStreamOptions<TApi>): AssistantMessageEventStream;
    complete<TApi extends Api>(model: Model<TApi>, context: Context, options?: ModelsApiStreamOptions<TApi>): Promise<AssistantMessage>;
    streamSimple(model: Model<Api>, context: Context, options?: ModelsSimpleStreamOptions): AssistantMessageEventStream;
    completeSimple(model: Model<Api>, context: Context, options?: ModelsSimpleStreamOptions): Promise<AssistantMessage>;
    streamDeferred(model: Model<Api>, handle: DeferredHandle, options?: ModelsDeferredFetchOptions): AssistantMessageEventStream;
    fetchDeferred(model: Model<Api>, handle: DeferredHandle, options?: ModelsDeferredFetchOptions): Promise<AssistantMessage>;
    cancelDeferred(model: Model<Api>, handle: DeferredHandle, options?: ModelsDeferredCancelOptions): Promise<void>;
    /**
     * Generate images through the owning provider with auth resolved like
     * `stream()`. Never rejects: unknown providers, unconfigured auth, and
     * providers without `generateImages` return an error `AssistantImages`.
     */
    generateImages(model: ImageModel<ImageApi>, context: ImagesContext, options?: ModelsImagesOptions): Promise<AssistantImages>;
    /** Classify structured state through the owning provider. Never rejects. */
    classify(model: ClassifierModel<ClassifierApi>, context: ClassifierContext, options?: ModelsClassifierOptions): Promise<ClassifierResult>;
}
interface MutableModels extends Models {
    /** Upsert/replace by provider.id. Provider ids are unique. */
    setProvider(provider: Provider): void;
    deleteProvider(id: string): void;
    clearProviders(): void;
}
interface CreateModelsOptions {
    credentials?: CredentialStore;
    modelsStore?: ModelsStore;
    authContext?: AuthContext;
    /** Default identity of every request; a request's `identity` overrides it field by field. */
    identity?: ClientIdentity;
}
declare function createModels(options?: CreateModelsOptions): MutableModels;

/**
 * The `User-Agent` sent to providers:
 * - `"detailed"`: `pi/<version> (<platform>; <runtime>/<runtime version>; <arch>)`, or `pi/<version> (browser)`
 *   outside Node.js and Bun.
 * - `"short"`: `pi`.
 * - `{ custom }`: the given value.
 */
type UserAgentMode = "short" | "detailed" | {
    custom: string;
};
/** Who requests are attributed to. `getAttributionHeaders()` maps the fields to each provider's headers. */
interface ClientAttribution {
    /** App name: OpenRouter app title, NVIDIA invoke origin (first letter upper-cased), OpenCode client. */
    name: string;
    /** App URL: OpenRouter `HTTP-Referer`, the app's identity in OpenRouter's rankings, grouped by origin. */
    url: string;
    /** App categories, e.g. `["cli-agent"]`: OpenRouter `X-OpenRouter-Categories`, comma-separated. */
    categories?: string[];
}
/**
 * How pi-ai identifies the calling app to providers. Every field is optional; absent fields use pi-ai's defaults:
 * a detailed `User-Agent` with pi-ai's version and no attribution headers. Plain JSON, so it can be persisted.
 */
interface ClientIdentity {
    /** Default: `"detailed"`. */
    userAgent?: UserAgentMode;
    /** Provider attribution headers. Absent or `null`: none; `null` also turns off attribution set by a merged identity. */
    attribution?: ClientAttribution | null;
    /** Version in the detailed `User-Agent`. Default: the pi-ai version. */
    version?: string;
}

type KnownApi = "openai-completions" | "mistral-conversations" | "openai-responses" | "azure-openai-responses" | "openai-codex-responses" | "anthropic-messages" | "bedrock-converse-stream" | "google-generative-ai" | "google-vertex" | "pi-messages";
type Api = KnownApi | (string & {});
type KnownImageApi = "openrouter-images" | "pi-image";
type ImageApi = KnownImageApi | (string & {});
type KnownClassifierApi = "typesafe-system-one" | "cloudflare-workers-ai-system-one" | "llama-cpp-classify" | "openai-decisions" | "pi-decision";
type ClassifierApi = KnownClassifierApi | (string & {});
type KnownProvider = "amazon-bedrock" | "ant-ling" | "anthropic" | "google" | "google-vertex" | "openai" | "azure" | "openai-codex" | "radius" | "typesafe" | "nvidia" | "deepseek" | "github-copilot" | "xai" | "groq" | "cerebras" | "openrouter" | "vercel-ai-gateway" | "zai" | "zai-coding-cn" | "mistral" | "minimax" | "minimax-cn" | "moonshotai" | "moonshotai-cn" | "huggingface" | "fireworks" | "together" | "baseten" | "opencode" | "opencode-go" | "kimi-coding" | "meta" | "cloudflare-workers-ai" | "cloudflare-ai-gateway" | "qwen-token-plan" | "qwen-token-plan-cn" | "qwen-token-plan-individual" | "qwen-token-plan-individual-cn" | "xiaomi" | "xiaomi-token-plan-cn" | "xiaomi-token-plan-ams" | "xiaomi-token-plan-sgp";
type ProviderId = KnownProvider | string;
type ToolChoice = "auto" | "none";
type SamplingParams = Record<string, unknown>;
type SamplingParamsByThinkingLevel = Partial<Record<ModelThinkingLevel, SamplingParams>>;
/** Token budgets for each thinking level (token-based providers only) */
interface ThinkingBudgets {
    minimal?: number;
    low?: number;
    medium?: number;
    high?: number;
}
type Transport = "sse" | "websocket" | "websocket-cached" | "auto";
/** Provider-scoped environment overrides. Values take precedence over process.env. */
type ProviderEnv = Record<string, string>;
type ProviderHeaders = Record<string, string | null>;
type FetchFunction = typeof globalThis.fetch;
interface ProviderResponse {
    status: number;
    headers: Record<string, string>;
}
/** Authentication, HTTP transport, and lifecycle callbacks shared by provider requests. */
interface ProviderRequestOptions<TModel = Model<Api>> {
    signal?: AbortSignal;
    /** Explicit parent span for telemetry produced by this logical request. */
    telemetry?: TelemetrySpan;
    apiKey?: string;
    /**
     * Optional fetch implementation for provider HTTP requests.
     * Defaults to `globalThis.fetch`. Provider adapters that cannot inject a custom implementation may reject it.
     * This does not affect WebSocket transports.
     */
    fetch?: FetchFunction;
    /**
     * Provider-scoped environment values. These take precedence over process.env for
     * provider configuration such as regional settings, endpoint placeholders, and
     * proxy variables.
     */
    env?: ProviderEnv;
    /**
     * Optional callback for inspecting or replacing provider payloads before sending.
     * Return undefined to keep the payload unchanged.
     */
    onPayload?: (payload: unknown, model: TModel) => unknown | undefined | Promise<unknown | undefined>;
    /**
     * Optional callback invoked after each HTTP response is received, including error responses and
     * responses to retried attempts. Coverage depends on provider and transport: some report empty headers or
     * only some responses.
     */
    onResponse?: (response: ProviderResponse, model: TModel) => void | Promise<void>;
    /**
     * Optional custom HTTP headers to include in API requests.
     * Merged with provider defaults; caller values override default headers.
     * On AWS Bedrock these are injected via a Smithy `build`-step middleware so
     * they are covered by SigV4 signing; reserved headers (`x-amz-*`,
     * `authorization`, `host`) are silently ignored to preserve SigV4 / bearer auth.
     * A null value suppresses a provider/API default header with the same name.
     */
    headers?: ProviderHeaders;
    /**
     * How the request identifies the calling app: `User-Agent` and provider attribution headers.
     * Absent fields use pi-ai's defaults: a detailed `User-Agent` and no attribution.
     */
    identity?: ClientIdentity;
    /**
     * HTTP request timeout in milliseconds for providers/SDKs that support it.
     * For example, OpenAI and Anthropic SDK clients default to 10 minutes.
     */
    timeoutMs?: number;
    /**
     * Maximum retry attempts for providers/SDKs that support client-side retries.
     * For example, OpenAI and Anthropic SDK clients default to 2.
     */
    maxRetries?: number;
    /**
     * Maximum delay in milliseconds to wait for a retry when the server requests a long wait.
     * If the server's requested delay exceeds this value, the request fails immediately
     * with an error containing the requested delay, allowing higher-level retry logic
     * to handle it with user visibility.
     * Default: 60000 (60 seconds). Set to 0 to disable the cap.
     */
    maxRetryDelayMs?: number;
}
interface StreamOptions extends ProviderRequestOptions<Model<Api>> {
    /**
     * Optional callback invoked after each HTTP response is received, including error responses and
     * responses to retried attempts. Successful responses are reported before their body stream is consumed.
     * Coverage depends on provider and transport: some report empty headers or only some responses.
     */
    onResponse?: (response: ProviderResponse, model: Model<Api>) => void | Promise<void>;
    /**
     * Optional observer for each parsed provider stream event before Pi normalization.
     * Event data is adapter-owned and must be treated as read-only.
     * Adapter support is explicit; unsupported adapters do not invoke it.
     */
    onProviderStreamEvent?: (data: unknown, model: Model<Api>) => void | Promise<void>;
    temperature?: number;
    /**
     * Arbitrary sampling parameters merged into the request body as-is, after the named request
     * fields, so keys here override them. Lets custom OpenAI-compatible servers (llama.cpp, vLLM,
     * SGLang, ...) receive parameters pi does not model, e.g. `top_p`, `top_k`, `min_p`,
     * `repetition_penalty`. Merged over `Model.samplingParams` per key. Only applied by
     * OpenAI-compatible adapters (completions, responses, Azure responses); other APIs ignore it.
     */
    samplingParams?: SamplingParams;
    maxTokens?: number;
    /**
     * Preferred transport for providers that support multiple transports.
     * Providers that do not support this option ignore it.
     */
    transport?: Transport;
    /**
     * Prompt cache retention preference. Providers map this to their supported values.
     * Default: "short".
     */
    cacheRetention?: CacheRetention;
    /**
     * Optional session identifier for providers that support session-based caching.
     * Providers can use this to enable prompt caching, request routing, or other
     * session-aware features. Ignored by providers that don't support it.
     */
    sessionId?: string;
    /**
     * Do not use or record server-side continuation state for this request (for example
     * Anthropic message threads). Set this for replays such as cache warming, which must not
     * replace the state of the real conversation. Providers that do not keep continuation
     * state ignore it.
     */
    disableContinuation?: boolean;
    /**
     * WebSocket connect timeout in milliseconds for providers that support
     * WebSocket transports. This covers the connection/open handshake only;
     * stream idleness after connection uses timeoutMs.
     */
    websocketConnectTimeoutMs?: number;
    /**
     * Optional metadata to include in API requests.
     * Providers extract the fields they understand and ignore the rest.
     * For example, Anthropic uses `user_id` for abuse tracking and rate limiting.
     */
    metadata?: Record<string, unknown>;
}
interface DeferredFetchOptions extends ProviderRequestOptions<Model<Api>> {
    /**
     * Maximum provider long-poll duration in milliseconds.
     * Defaults to 0, which performs one status check.
     */
    wait?: number;
}
/** Request options for best-effort deferred-response cancellation. */
type DeferredCancelOptions = ProviderRequestOptions<Model<Api>>;
/**
 * Full stream options for an API. Known APIs resolve to their concrete option
 * type; custom API strings fall back to the generic shape.
 */
type ApiStreamOptions<TApi extends Api> = StreamOptions & Record<string, unknown>;
interface ClassifierOptions extends ProviderRequestOptions<ClassifierModel<ClassifierApi>> {
    /**
     * Divides the answer logits by this value before they are normalized into probabilities.
     * Values above 1 soften the distribution; values below 1 sharpen it. Must be positive.
     * APIs that cannot apply it ignore it.
     */
    temperature?: number;
}
interface ImagesOptions extends ProviderRequestOptions<ImageModel<ImageApi>> {
    /** Desired aspect ratio, e.g. `"1:1"`, `"16:9"`, `"4:3"`, `"9:16"`. Sent to the provider unchanged; supported values depend on the model. */
    aspectRatio?: string;
    /** Desired resolution, e.g. `"1K"`, `"2K"`, `"4K"`. Sent to the provider unchanged; supported values depend on the model. */
    size?: string;
    /**
     * Optional metadata to include in API requests.
     * Providers extract the fields they understand and ignore the rest.
     */
    metadata?: Record<string, unknown>;
}
interface SimpleStreamOptions extends StreamOptions {
    /** Provider-neutral tool selection for simple requests. When omitted, adapters use provider-specific behavior. */
    toolChoice?: ToolChoice;
    reasoning?: ThinkingLevel;
    /** Ask a capable provider to return a durable handle and continue the request asynchronously. */
    deferred?: boolean | {
        window?: "15m" | "1h" | "24h";
    };
    /** Custom token budgets for thinking levels (token-based providers only) */
    thinkingBudgets?: ThinkingBudgets;
}
type StreamFunction<TApi extends Api = Api, TOptions extends StreamOptions = StreamOptions> = (model: Model<TApi>, context: TranscriptContext, options?: TOptions) => AssistantMessageEventStream;
interface TextContent {
    type: "text";
    text: string;
    textSignature?: string;
}
interface ThinkingContent {
    type: "thinking";
    thinking: string;
    thinkingSignature?: string;
    /** When true, the thinking content was redacted by safety filters. The opaque
     *  encrypted payload is stored in `thinkingSignature` so it can be passed back
     *  to the API for multi-turn continuity. */
    redacted?: boolean;
}
interface ImageContent {
    type: "image";
    data: string;
    mimeType: string;
}
interface ToolCall {
    type: "toolCall";
    id: string;
    name: string;
    arguments: JsonObject$1;
    thoughtSignature?: string;
    /** OpenAI Responses namespace for calls to dynamically loaded or namespaced tools. */
    namespace?: string;
    /**
     * Set when the model's complete arguments text was not a valid JSON object. `arguments` is then `{}`.
     * Describes the problem and includes the text the model sent; tool argument validation fails with it.
     */
    argumentsError?: string;
}
interface Usage {
    input: number;
    output: number;
    cacheRead: number;
    cacheWrite: number;
    /** Subset of `cacheWrite` written with 1h retention. Only Anthropic reports this split. */
    cacheWrite1h?: number;
    /**
     * Reasoning/thinking tokens, when the provider reports them. This is a subset of
     * `output`: `output` already includes these tokens. Set to a number (possibly 0) by
     * providers that expose a reasoning breakdown; left undefined by providers that don't.
     */
    reasoning?: number;
    /**
     * Image output tokens, when the provider reports them. This is a subset of `output`,
     * like `reasoning`; the rest of `output` is text and reasoning. Left undefined by
     * providers that don't report the split.
     */
    imageOutput?: number;
    totalTokens: number;
    cost: {
        /** Catalog-derived input cost. */
        input: number;
        /** Catalog-derived output cost. */
        output: number;
        /** Catalog-derived cache-read cost. */
        cacheRead: number;
        /** Catalog-derived cache-write cost. */
        cacheWrite: number;
        /** Best available total: provider-reported billed cost when supported, otherwise the catalog estimate. */
        total: number;
        /** True when `total` is the billed cost reported by the provider. False when it is a catalog estimate; absent also means false. */
        totalFromProvider?: boolean;
    };
}
type StopReason = "pending" | "stop" | "length" | "toolUse" | "error" | "aborted" | "deferred";
type JsonValue = null | boolean | number | string | readonly JsonValue[] | JsonObject$1;
type JsonObject$1 = {
    [key: string]: JsonValue;
};
type IsAny$1<T> = 0 extends 1 & T ? true : false;
type IsExactlyJsonValue<T> = [T] extends [JsonValue] ? ([JsonValue] extends [T] ? true : false) : false;
type IsJsonProperty<T> = IsAny$1<T> extends true ? false : unknown extends T ? false : [Exclude<T, undefined>] extends [never] ? true : IsJsonCompatible<Exclude<T, undefined>>;
type InvalidJsonKeys<T extends object> = {
    [TKey in keyof T]-?: TKey extends string | number ? (IsJsonProperty<T[TKey]> extends true ? never : TKey) : TKey;
}[keyof T];
type IsJsonCompatible<T> = IsAny$1<T> extends true ? false : unknown extends T ? false : IsExactlyJsonValue<T> extends true ? true : T extends null | boolean | number | string ? true : T extends undefined ? false : T extends readonly (infer TItem)[] ? IsJsonCompatible<TItem> : T extends (...args: never[]) => unknown ? false : T extends object ? [InvalidJsonKeys<T>] extends [never] ? true : false : false;
/** The JSON representation of a typed in-memory value. Optional object properties remain optional. */
type JsonRepresentation<T> = IsAny$1<T> extends true ? JsonValue : unknown extends T ? JsonValue : [T] extends [JsonValue] ? T : T extends readonly unknown[] ? {
    [TKey in keyof T]: JsonRepresentation<Exclude<T[TKey], undefined>>;
} : T extends object ? {
    [TKey in keyof T]: JsonRepresentation<Exclude<T[TKey], undefined>>;
} : never;
interface DeferredHandle {
    provider: string;
    modelId: string;
    api: string;
    /** Provider token, such as a response id or batch id plus row id. */
    id: string;
    expiresAt?: number;
    pollAfterMs?: number;
    /** Provider conversion data required to reconstruct the final assistant message. */
    data?: JsonValue;
}
/**
 * System instructions and tool declarations at one point in the transcript.
 *
 * The leading system message is the system prompt. Later system messages change it:
 * `content` adds instructions from that point on, `sections` replace or remove named
 * prompt sections, and `toolsAdded`/`toolsRemoved` change the tool set. Replaying
 * every system message in order yields the current prompt and tools. Providers that
 * accept system messages mid-conversation send each one in place; other providers
 * rebuild the leading system message from the replayed state.
 */
interface SystemMessage {
    role: "system";
    /** Instruction text. On the leading message this is the base prompt; later, additional instructions. */
    content: string | TextContent[];
    /**
     * Named, ordered prompt sections rendered verbatim after `content`. The leading message
     * declares them; later messages replace sections by name, and `null` removes one. Keep
     * each section self-delimiting (a tag, a heading) so the model can relate an update to
     * the original. Avoid integer-like names; JSON objects reorder those.
     */
    sections?: Record<string, string | null>;
    /** Complete definitions of tools that become available at this point. */
    toolsAdded?: Tool[];
    /** Tools that stop being available at this point. */
    toolsRemoved?: ToolReference[];
    timestamp: number;
}
interface UserMessage {
    role: "user";
    content: string | (TextContent | ImageContent)[];
    timestamp: number;
}
interface AssistantMessage {
    role: "assistant";
    content: (TextContent | ThinkingContent | ToolCall)[];
    api: Api;
    provider: ProviderId;
    model: string;
    responseModel?: string;
    responseId?: string;
    /** Exact provider-native effort level used for this response. Absent for legacy or unmanaged responses. */
    providerThinkingLevel?: string;
    /** Pi thinking level the agent loop requested for this response. Absent outside the agent loop and for legacy responses. */
    thinkingLevel?: ModelThinkingLevel;
    diagnostics?: AssistantMessageDiagnostic[];
    usage: Usage;
    stopReason: StopReason;
    deferred?: DeferredHandle;
    errorMessage?: string;
    rawStopReason?: string;
    /**
     * Provider indication of whether the model explicitly ended its turn.
     * Preserved for debugging and does not currently affect agent control flow.
     */
    endTurn?: boolean;
    /** Unix timestamp in milliseconds when the request started. */
    timestamp: number;
    /**
     * Milliseconds from `timestamp` until the response ended, measured with a monotonic clock. Set by
     * `AssistantMessageEventStream` on the final message of a response it saw start; absent for legacy messages and
     * for deferred results fetched later.
     */
    durationMs?: number;
}
/** A tool call that another tool made while it ran, for example from a codemode script. */
interface NestedToolCallRecord {
    id: string;
    name: string;
    /** Omitted when over the size limits; `argumentsBytes` then gives their size. */
    arguments?: JsonObject$1;
    /** UTF-8 size of the arguments as JSON, set when `arguments` is omitted. */
    argumentsBytes?: number;
    /** `unfinished`: the call was still running when the calling tool finished. */
    status: "ok" | "error" | "unfinished";
    durationMs?: number;
    /** Error text, truncated. */
    error?: string;
}
/** Bounded record of the nested calls a tool made. Results are not recorded. */
interface NestedToolCalls {
    calls: NestedToolCallRecord[];
    /** False when calls were dropped, arguments omitted, or calls had not finished. */
    complete: boolean;
}
type ToolResultMessage<TDetails = JsonValue> = IsJsonCompatible<TDetails> extends true ? {
    role: "toolResult";
    toolCallId: string;
    toolName: string;
    content: (TextContent | ImageContent)[];
    details?: JsonRepresentation<TDetails>;
    /** Usage from the tool execution itself, if available. Not part of main LLM context accounting. */
    usage?: Usage;
    /** Calls this tool made to other tools. Kept for the session record; not sent to the model. */
    nestedCalls?: NestedToolCalls;
    isError: boolean;
    /** Unix timestamp in milliseconds when the result was created. */
    timestamp: number;
    /** Milliseconds the tool's execution took, measured with a monotonic clock. Absent for legacy results. */
    durationMs?: number;
} : never;
type Message = SystemMessage | UserMessage | AssistantMessage | ToolResultMessage;
type ImagesInputContent = TextContent | ImageContent;
type ImagesOutputContent = TextContent | ImageContent;
interface ImagesContext {
    input: ImagesInputContent[];
}
type ImagesStopReason = "stop" | "error" | "aborted";
interface AssistantImages {
    api: ImageApi;
    provider: ProviderId;
    model: string;
    output: ImagesOutputContent[];
    responseId?: string;
    usage?: Usage;
    stopReason: ImagesStopReason;
    errorMessage?: string;
    timestamp: number;
}
interface ClassifierChoiceQuestion {
    type: "choice";
    instructions: string;
    criteria: Record<string, string>;
}
interface ClassifierScoreQuestion {
    type: "score";
    instructions: string;
    criteria: string[];
}
interface ClassifierBoolQuestion {
    type: "bool";
    instructions: string;
    criteria: {
        true: string;
        false: string;
    };
}
type ClassifierQuestion = ClassifierChoiceQuestion | ClassifierScoreQuestion | ClassifierBoolQuestion;
interface ClassifierContext {
    state: JsonObject$1;
    /**
     * Images judged together with `state`. Only models whose `input` includes `"image"` accept them;
     * other models return an error result.
     */
    images?: ImageContent[];
    questions: Record<string, ClassifierQuestion>;
}
interface ClassifierChoiceAnswer {
    type: "choice";
    choice: string;
    probabilities: Record<string, number>;
    confidence: number;
}
interface ClassifierScoreAnswer {
    type: "score";
    score: number;
    confidence: number;
}
interface ClassifierBoolAnswer {
    type: "bool";
    probability: number;
}
type ClassifierAnswer = ClassifierChoiceAnswer | ClassifierScoreAnswer | ClassifierBoolAnswer;
type ClassifierStopReason = "stop" | "error" | "aborted";
interface ClassifierResult {
    api: ClassifierApi;
    provider: ProviderId;
    model: string;
    answers: Record<string, ClassifierAnswer>;
    /**
     * Token usage and its cost, when the service reports token counts. The cost is the model's catalog price,
     * or the billed amount (`cost.totalFromProvider`) when the service reports one, such as OpenRouter.
     */
    usage?: Usage;
    /** Provider-specific response identifier when the service reports one, such as OpenRouter's generation ID. */
    responseId?: string;
    stopReason: ClassifierStopReason;
    errorMessage?: string;
    timestamp: number;
}
/** OpenAI grammar variants for constrained sampling. */
type GrammarFormat = "openai_lark" | "openai_regex";
type GrammarVariants = Partial<Record<GrammarFormat, string>>;
/**
 * Optional provider-side constrained sampling configs for a tool.
 *
 * The `json_schema` value roughly maps to the concept of `strict` in APIs which is
 * implemented as json-schema constrained sampling by APIs. Grammar variants let
 * callers provide provider-specific encodings of the same intended language.
 */
type ConstrainedSamplingConfig = {
    type: "json_schema";
    strict: "prefer" | "require";
} | {
    type: "grammar";
    variants: GrammarVariants;
};
/**
 * A tool the model may call. `parameters` is the JSON Schema of its arguments: pi-schema's builders (which also type
 * the arguments, see `Static` in `@earendil-works/pi-schema`), TypeBox schemas, or any JSON Schema object.
 */
interface Tool<TParameters extends object = object> {
    name: string;
    description: string;
    parameters: TParameters;
    constrainedSampling?: false | ConstrainedSamplingConfig;
}
interface ToolReference {
    name: string;
}
/**
 * Request input accepted by the public stream entry points (`Models.stream()`,
 * `streamSimple()`, ...). `systemPrompt` and `tools` are shorthand for a leading
 * system message; `normalizeContext()` folds them into one before the request
 * reaches a provider.
 */
interface Context {
    systemPrompt?: string;
    messages: Message[];
    tools?: Tool[];
}
declare const transcriptContextBrand: unique symbol;
/**
 * Normalized request context passed to providers and API implementations. The
 * prompt and tool declarations are carried by the transcript's system messages.
 * Only `normalizeContext()` produces this type, so a raw `Context` cannot reach
 * provider code by accident.
 */
type TranscriptContext = {
    messages: Message[];
    readonly [transcriptContextBrand]: true;
};
/**
 * Event protocol for AssistantMessageEventStream.
 *
 * Successful streams emit `start` before partial updates and terminate with
 * `done`. A stream may terminate directly with `error` when request setup fails
 * before generation starts; after `start`, failures also terminate with `error`.
 * Direct `streamSimple()` calls throw synchronously when request auth is missing.
 * Updates and `done` must never appear before `start`.
 *
 * `partial` is the shared live response-so-far helper, not an event-time
 * snapshot. Text and thinking blocks are empty when their `*_start` event is
 * emitted and grow only through their corresponding `*_delta` events until the
 * authoritative `*_end`. Redacted thinking may be complete at start and emit no
 * deltas. Tool-call arguments at `toolcall_start` are provider-specific;
 * `toolcall_delta` carries subsequent JSON updates.
 */
type AssistantMessageEvent = {
    type: "start";
    partial: AssistantMessage;
} | {
    type: "text_start";
    contentIndex: number;
    partial: AssistantMessage;
} | {
    type: "text_delta";
    contentIndex: number;
    delta: string;
    partial: AssistantMessage;
} | {
    type: "text_end";
    contentIndex: number;
    content: string;
    partial: AssistantMessage;
} | {
    type: "thinking_start";
    contentIndex: number;
    partial: AssistantMessage;
} | {
    type: "thinking_delta";
    contentIndex: number;
    delta: string;
    partial: AssistantMessage;
} | {
    type: "thinking_end";
    contentIndex: number;
    content: string;
    partial: AssistantMessage;
} | {
    type: "toolcall_start";
    contentIndex: number;
    partial: AssistantMessage;
} | {
    type: "toolcall_delta";
    contentIndex: number;
    delta: string;
    partial: AssistantMessage;
} | {
    type: "toolcall_end";
    contentIndex: number;
    toolCall: ToolCall;
    partial: AssistantMessage;
} | {
    type: "done";
    reason: Extract<StopReason, "stop" | "length" | "toolUse" | "deferred">;
    message: AssistantMessage;
} | {
    type: "error";
    reason: Extract<StopReason, "aborted" | "error">;
    error: AssistantMessage;
};
/** Fields shared by every catalog entry, regardless of what you can do with it. */
interface BaseModel<TApi extends string> {
    id: string;
    name: string;
    api: TApi;
    provider: ProviderId;
    baseUrl: string;
    input: ModelInputModality[];
    /** Provider input limits and cache-safe preprocessing metadata. */
    inputLimits?: ModelInputLimits;
    cost: ModelCost;
    headers?: Record<string, string>;
}
/** Chat model: usable with `stream()` and friends. */
interface Model<TApi extends Api> extends BaseModel<TApi> {
    /**
     * Optional: chat is the default model type, so models without `type` are chat
     * models. Narrow mixed model lists with `isModelType()` instead of comparing
     * `type` directly.
     */
    type?: "chat";
    reasoning: boolean;
    /**
     * Maps pi thinking levels to provider/model-specific values.
     * Missing keys use provider defaults. null marks a level as unsupported.
     */
    thinkingLevelMap?: ThinkingLevelMap;
    /** Prompt cache lifetimes per retention tier. Unset when the provider's cache behavior is unknown. */
    promptCache?: ModelPromptCache;
    contextWindow: number;
    maxTokens: number;
    /** Default sampling parameters for this model. See {@link StreamOptions.samplingParams}; per-request keys override these. */
    samplingParams?: SamplingParams;
    /** Sampling parameter overrides selected by the effective pi thinking level. */
    samplingParamsByThinkingLevel?: SamplingParamsByThinkingLevel;
    /** Compatibility overrides for OpenAI-compatible APIs. If not set, auto-detected from baseUrl. */
    compat?: TApi extends "openai-completions" ? OpenAICompletionsCompat : TApi extends "openai-responses" | "azure-openai-responses" | "openai-codex-responses" ? OpenAIResponsesCompat : TApi extends "anthropic-messages" ? AnthropicMessagesCompat : TApi extends "bedrock-converse-stream" ? BedrockCompat : TApi extends "mistral-conversations" ? MistralConversationsCompat : TApi extends "google-generative-ai" | "google-vertex" ? GoogleCompat : never;
}
/** Image-generation model: usable with `generateImages()` only. */
interface ImageModel<TApi extends ImageApi> extends BaseModel<TApi> {
    type: "image";
    /** Output modalities. Always includes `"image"`; `"text"` means the model can also return text blocks. */
    output: ("text" | "image")[];
}
/** Structured classifier model: usable with `classify()` only. */
interface ClassifierModel<TApi extends ClassifierApi> extends BaseModel<TApi> {
    type: "classifier";
    contextWindow: number;
    /** Compatibility overrides for System One APIs. If not set, auto-detected from provider, baseUrl, and id. */
    compat?: TApi extends "typesafe-system-one" | "cloudflare-workers-ai-system-one" ? SystemOneCompat : never;
}
/** Model shape for each model type. */
interface ModelTypeMap {
    chat: Model<Api>;
    image: ImageModel<ImageApi>;
    classifier: ClassifierModel<ClassifierApi>;
}
/** What a catalog entry is for. Decides which `Models` operation accepts it. */
type ModelType = keyof ModelTypeMap;
/** Anything a provider can list. Narrow with `isModelType()`. */
type AnyModel = ModelTypeMap[ModelType];

/** Result of a fallible operation. Expected failures are returned instead of thrown. */
type Result<TValue, TError> = {
    ok: true;
    value: TValue;
} | {
    ok: false;
    error: TError;
};
type FileKind = "file" | "directory" | "symlink";
type FileErrorCode = "aborted" | "not_found" | "permission_denied" | "not_directory" | "is_directory" | "invalid" | "not_supported" | "unknown";
declare class FileError extends Error {
    code: FileErrorCode;
    path?: string;
    constructor(code: FileErrorCode, message: string, path?: string, cause?: Error);
}
type ExecutionErrorCode = "aborted" | "timeout" | "shell_unavailable" | "spawn_error" | "callback_error" | "unknown";
declare class ExecutionError extends Error {
    code: ExecutionErrorCode;
    /** Spill file of a command that timed out or was aborted after its output crossed the spill thresholds. */
    spillPath?: string;
    constructor(code: ExecutionErrorCode, message: string, cause?: Error);
}
interface FileInfo {
    name: string;
    path: string;
    kind: FileKind;
    size: number;
    mtimeMs: number;
}
interface TextLine {
    text: string;
    terminated: boolean;
}
interface TextLineReader {
    readLine(context: Context$1): Promise<Result<TextLine | undefined, FileError>>;
    close(context: Context$1): Promise<void>;
}
/** Positional reads from one opened regular file; all calls see the same file even if its path is renamed. */
interface BinaryReader {
    /** Metadata of the opened file, not of whatever its path names now. */
    info(context: Context$1): Promise<Result<FileInfo, FileError>>;
    /** Up to `length` bytes at `offset`; fewer only at end of file. */
    read(offset: number, length: number, context: Context$1): Promise<Result<Uint8Array, FileError>>;
    /**
     * One pass over the file that locates lines `[startLine, endLine)` (`endLine` absent: to the end), 0-based, where line
     * `k` starts after the `k`-th newline byte. Decoded sizes are those of the text `new TextDecoder().decode(file)` would
     * produce for that range, so a byte-order mark at the start of the file is not counted.
     */
    scanLines(options: {
        startLine: number;
        endLine?: number;
    }, context: Context$1): Promise<Result<LineScan, FileError>>;
    close(context: Context$1): Promise<void>;
}
/** A file or directory to watch. It may be missing; creating it is a change. */
interface WatchTarget {
    path: string;
    /** Watch everything below a directory, not only its entries. Symbolic links below it are not followed. */
    recursive?: boolean;
    /** Entries below `path` that are neither watched nor reported: names starting with `.`, or these names. */
    exclude?: {
        hidden?: boolean;
        names?: readonly string[];
    };
}
/**
 * What changed, tagged by `kind`:
 * - `paths`: something at or below each path may have changed (a directory path covers its whole subtree). Calls may be
 *   spurious; a change is never missed while the watcher is healthy.
 * - `overflow`: coverage was uncertain for a while (lost events, reconnect); rescan everything that is watched.
 * - `failed`: the watcher stopped with `error`, for example because the watched tree grew past the environment's limit;
 *   no calls follow.
 */
type FileChange = {
    readonly kind: "paths";
    readonly paths: string[];
} | {
    readonly kind: "overflow";
} | {
    readonly kind: "failed";
    readonly error: FileError;
};
interface FileWatcher {
    /**
     * `native`: changes are reported within about two seconds. `polling`: the environment compares snapshots, because
     * the file system does not report changes reliably (network and FUSE file systems); a change undone between two
     * snapshots can be missed.
     */
    readonly mode: "native" | "polling";
    /** Stop watching; no `onChange` call starts after this resolves. Idempotent. */
    stop(context: Context$1): Promise<void>;
}
/** Where lines of a file are, as `BinaryReader.scanLines` found them. */
interface LineScan {
    /** Newline bytes in the whole file; it has `newlines + 1` lines. */
    newlines: number;
    /**
     * Byte range of the selected lines: from the start of the first to the end of the last, without the newline that
     * ends it. A selection past the last line is empty at the end of the file.
     */
    start: number;
    end: number;
    /** Where the first selected line ends: its newline, or the end of the file. */
    firstLineEnd: number;
    /** Where the last selected line starts. */
    lastLineStart: number;
    /** UTF-8 byte length of the decoded selection and of its first line. */
    selectedBytes: number;
    firstLineBytes: number;
}
/** Pages of one directory's entries. */
interface DirReader {
    /**
     * Up to `maxEntries` entries in the order the file system returns them, continuing where the previous call stopped.
     * `done` marks the end; it may come with the last entries or with an empty page. An entry that disappears before its
     * metadata is read is skipped, as are entries of unsupported kinds. After a failed or aborted call, close the reader.
     */
    next(maxEntries: number, context: Context$1): Promise<Result<{
        entries: FileInfo[];
        done: boolean;
    }, FileError>>;
    close(context: Context$1): Promise<void>;
}
/** What `FileSystem.listFiles` lists. */
interface ListFilesOptions {
    /**
     * Include names starting with `.` (on Windows also files with the hidden attribute); default true. Entries named
     * `.git` are never listed.
     */
    hidden?: boolean;
    /**
     * Inside a git work tree, skip what git ignores: the `.gitignore` files of the directory, its subdirectories and its
     * parents, `.git/info/exclude`, and the global excludes file; default true. Unlike `git ls-files`, a tracked file that
     * matches an ignore rule is skipped too. Outside work trees, `.gitignore` files have no effect.
     */
    gitignore?: boolean;
    /** Names of entries to skip with everything below them, such as `node_modules`. */
    exclude?: readonly string[];
    /** Most entries to list; default 50 000. */
    maxEntries?: number;
    /** Most bytes of the listing: each entry's UTF-8 path plus two; default 4 MiB, at most 15.9 MiB. */
    maxBytes?: number;
    /** Time after which the listing stops; default 10 000 ms. */
    timeoutMs?: number;
}
/** One entry of a `FileListing`. */
interface FileListEntry {
    /** Relative to the listed directory, with `/` separators on every system. */
    path: string;
    /** A symbolic link is listed as such and not followed. */
    kind: FileKind;
}
interface FileListing {
    /** Depth first, parents before their entries, siblings in byte order of their names. */
    entries: FileListEntry[];
    /** A bound in `ListFilesOptions` ended the listing early. */
    truncated: boolean;
}
/** Portable filesystem capability. Operations return failures rather than throwing. */
interface FileSystem {
    /**
     * The file namespace: equal ids see the same files at the same paths, whatever their `cwd`. Every local Node
     * environment shares one id; each container or remote host has its own.
     */
    readonly id: string;
    cwd: string;
    absolutePath(path: string, context: Context$1): Promise<Result<string, FileError>>;
    joinPath(parts: string[], context: Context$1): Promise<Result<string, FileError>>;
    readTextFile(path: string, context: Context$1): Promise<Result<string, FileError>>;
    openTextLineReader(path: string, context: Context$1): Promise<Result<TextLineReader, FileError>>;
    readTextLines(path: string, options: {
        maxLines?: number;
    } | undefined, context: Context$1): Promise<Result<string[], FileError>>;
    readBinaryFile(path: string, context: Context$1): Promise<Result<Uint8Array, FileError>>;
    /**
     * Open a regular file for bounded positional reads. A directory fails with `is_directory`, other non-regular files
     * with `invalid`. With `noFollow`, a symbolic link as the final path component fails with `invalid` instead of being
     * followed; earlier components are still resolved.
     */
    openBinaryReader(path: string, options: {
        noFollow?: boolean;
    } | undefined, context: Context$1): Promise<Result<BinaryReader, FileError>>;
    writeFile(path: string, content: string | Uint8Array, context: Context$1): Promise<Result<void, FileError>>;
    appendFile(path: string, content: string | Uint8Array, context: Context$1): Promise<Result<void, FileError>>;
    /** Truncate or extend a file to exactly `size` bytes. */
    truncateFile(path: string, size: number, context: Context$1): Promise<Result<void, FileError>>;
    /** Flush file contents and metadata needed to retrieve them from an open file handle. */
    flushFile(path: string, context: Context$1): Promise<Result<void, FileError>>;
    renameFile(sourcePath: string, destinationPath: string, context: Context$1): Promise<Result<void, FileError>>;
    fileInfo(path: string, context: Context$1): Promise<Result<FileInfo, FileError>>;
    listDir(path: string, context: Context$1): Promise<Result<FileInfo[], FileError>>;
    /**
     * Optional: the files, directories and symbolic links below a directory, at any depth, for indexes such as file
     * completion. Symbolic links are not followed; other kinds of files are not listed; entries that cannot be read are
     * skipped. See `ListFilesOptions` for hidden and ignored files and for the bounds. Fails with `not_supported` when
     * the environment cannot list right now (an older remote daemon), so callers fall back to their own walk.
     */
    listFiles?(path: string, options: ListFilesOptions | undefined, context: Context$1): Promise<Result<FileListing, FileError>>;
    openDirReader(path: string, context: Context$1): Promise<Result<DirReader, FileError>>;
    /**
     * Report changes to files and directories, for hosts that load resources from the environment. When the returned
     * watcher exists, coverage is established: a host that watches before it loads cannot miss a change made during the
     * load. See `FileChange` for what is reported and `FileWatcher.mode` for how reliably.
     */
    watch(targets: readonly WatchTarget[], onChange: (change: FileChange) => void, context: Context$1): Promise<Result<FileWatcher, FileError>>;
    canonicalPath(path: string, context: Context$1): Promise<Result<string, FileError>>;
    exists(path: string, context: Context$1): Promise<Result<boolean, FileError>>;
    createDir(path: string, options: {
        recursive?: boolean;
    } | undefined, context: Context$1): Promise<Result<void, FileError>>;
    remove(path: string, options: {
        recursive?: boolean;
        force?: boolean;
    } | undefined, context: Context$1): Promise<Result<void, FileError>>;
    createTempDir(prefix: string | undefined, context: Context$1): Promise<Result<string, FileError>>;
    createTempFile(options: {
        prefix?: string;
        suffix?: string;
    } | undefined, context: Context$1): Promise<Result<string, FileError>>;
    cleanup(context: Context$1): Promise<void>;
}
/** Spill the complete output to a temporary file once it exceeds either threshold. */
interface ShellSpillOptions {
    afterBytes: number;
    /** Complete or partial lines. */
    afterLines: number;
}
interface ShellExecResult {
    exitCode: number;
    /** Temporary file holding the complete raw output, when the spill thresholds were exceeded. */
    spillPath?: string;
}
interface ShellExecOptions {
    cwd?: string;
    env?: Record<string, string>;
    inheritEnv?: boolean;
    timeout?: number;
    /**
     * Every decoded chunk of stdout and stderr as it arrives, in arrival order, with the stream it came from: raw,
     * unbounded, and unthrottled. Each stream is decoded separately, so a character split across chunks survives.
     */
    onOutput?: (text: string, context: Context$1, info: ShellOutputInfo) => void;
    spill?: ShellSpillOptions;
    /**
     * The caller keeps only this tail of the output, so the environment may omit output outside it and report the omission
     * as `info.skipped`. Without it, every chunk is delivered.
     */
    window?: ShellOutputWindow;
}
/**
 * The tail of the combined output a caller keeps, and how often it samples it. An environment that transfers output
 * over a slow link uses it to omit what the caller would drop anyway and to send no faster than the caller commits.
 */
interface ShellOutputWindow {
    /** UTF-8 bytes of decoded text kept at the end of the output. */
    maxBytes: number;
    /** Lines kept at the end of the output. */
    maxLines: number;
    /** Minimum pause between the caller's samples of the output. */
    minIntervalMs: number;
    /** Each sample also pauses the caller in proportion to its size at this rate. */
    bytesPerSecond: number;
}
/**
 * Output an environment omitted, measured on the decoded text `onOutput` would have received: every U+FFFD counts as
 * three bytes, and no sanitizing is applied.
 */
/** The shape of `OutputSkip` from `@earendil-works/chord/output`, which `OutputBuffer.push()` accepts. */
interface ShellOutputSkip {
    /** UTF-8 byte length of the omitted text. */
    bytes: number;
    /** Newlines (U+000A) in the omitted text. */
    newlines: number;
    /** Whether the omitted text ends with a newline. */
    endsWithNewline: boolean;
}
interface ShellOutputInfo {
    stream: "stdout" | "stderr";
    /**
     * Output omitted immediately before this chunk, only with `window`. The chunk then holds all output after the
     * omission up to its end, and that is more than the window by at least one byte or one line: more than
     * `window.maxBytes` bytes or more than `window.maxLines` newlines. So the omitted text can never be in the kept tail.
     * The omission and such a chunk may span both streams in arrival order; `stream` then names the chunk's last stream.
     * Callers that need the streams apart do not pass `window`.
     */
    skipped?: ShellOutputSkip;
}
interface Shell {
    /**
     * Run a command. A string runs through the environment's shell. An array runs `command[0]` directly with the rest
     * as its arguments, without a shell, so they reach the program unparsed. Aborting the context or a timeout kills
     * only this command's processes.
     */
    exec(command: string | readonly string[], options: ShellExecOptions | undefined, context: Context$1): Promise<Result<ShellExecResult, ExecutionError>>;
    /** Kill every command this environment still runs; for its owner's shutdown, never for one request. */
    cleanup(context: Context$1): Promise<void>;
}
interface ExecutionEnv extends FileSystem, Shell {
}

/** The key of one wait for a signal: JSON, used in sleeps and parks. `T` is a phantom type. */
type SignalKey<T> = {
    readonly signal: string;
    readonly key: string;
    readonly "~value"?: T;
};
/** A signal kind, built by `defineSignal()`: values of type `T` delivered under keys. */
interface SignalToken<T> {
    readonly name: string;
    readonly version: number;
    /** The key of one wait; throws for an empty key. */
    key(key: string): SignalKey<T>;
}
/** A key's state: the value delivered under it, or expired because its sleep's deadline came first. */
type SignalState<T> = {
    readonly kind: "value";
    readonly value: T;
} | {
    readonly kind: "expired";
};
/**
 * What a delivery did: `delivered` (durably accepted, not necessarily consumed), `duplicate` (the key holds a value),
 * `invalid` (not JSON, or not matching the schema), `closed` (the task ended, holds its outcome, is abort-marked, or the
 * key expired), `not_found` (no such task).
 */
type SignalResult = "delivered" | "duplicate" | "invalid" | "closed" | "not_found";

/** Why a task cannot be reserved: no registered definition can take it. Derived from the registry. */
type BlockedReason = "missing_task" | "task_too_old" | "migration_failed";

/** A live task's durable status without its checkpoint and outcome payloads (spec §9.4). */
type TaskGraphState = {
    readonly status: "pending" | "running";
    readonly phase: string;
} | {
    readonly status: "waiting";
    readonly phase: string;
    readonly on: readonly TaskId[];
    readonly policy: JoinPolicy;
}
/** Asleep until the Harness clock reaches `until`, or one of `signals` holds a value no wake used. */
 | {
    readonly status: "sleeping";
    readonly phase: string;
    readonly until?: number;
    readonly signals?: readonly {
        readonly signal: string;
        readonly key: string;
    }[];
}
/** Outcome held until its ordinary owned work drains. */
 | {
    readonly status: "completing";
    readonly outcome: TaskOutcome<JsonValue$1>["status"];
};
type TaskGraphNode = {
    readonly id: TaskId;
    readonly kind: string;
    readonly conversationId: ConversationId;
    /** Owner task; absent for a conversation-owned task. */
    readonly owner?: TaskId;
    readonly background: boolean;
    readonly abortRequested: boolean;
    readonly state: TaskGraphState;
    /**
     * Why it cannot run here, when it cannot: no registered definition takes it (`missing_task`, `task_too_old`,
     * `migration_failed`). Follows registry changes.
     */
    readonly blocked?: BlockedReason;
    /** Conversations this task owns, in ID order. */
    readonly conversations: readonly ConversationId[];
};
/** Every live task of the Session (spec §9.4). */
type TaskGraph = {
    /** Every live task, keyed by its decimal ID. */
    readonly tasks: Readonly<Record<string, TaskGraphNode>>;
};
type TaskGraphWatch = WatchHandle<TaskGraph>;

/** Ledger of one conversation's own spend: its entries, and compaction summarization attempts, which have none. */
type UsageState = {
    /** Assistant entries and summarization attempts, keyed `provider/modelId`. */
    models: Record<string, JsonRepresentation$1<Usage>>;
    /** Tool results, keyed by tool name; their usage has no model identity. */
    tools: Record<string, JsonRepresentation$1<Usage>>;
};

/** Structural view of one conversation: a window over its transcript and its built-in documents (spec §9.3). */
type ConversationView = {
    readonly conversation: ConversationRecord;
    /**
     * A window over the transcript, its fork-aware history (`Conversation.entries()`), in entry ID order. Head markers
     * such as compaction summaries sit where they were written; their `head` tells where the entries they summarize end.
     */
    readonly entries: readonly EntryRecord[];
    /** ID of the entry just before the window; absent when the window starts the transcript. */
    readonly before?: EntryId;
    /** Built-in conversation documents keyed by kind; absent documents are absent. */
    readonly docs: Readonly<Record<string, JsonObject>>;
};
/**
 * Which entries a view's window holds (spec §9.3). The window holds between `min` and `max` entries: it starts with
 * the newest `min` entries, takes appends, and once it would hold more than `max`, drops its oldest in one splice down
 * to `min`. With `from`, it starts at `from` instead when at most `max` entries are at or after it.
 */
type ConversationWindow = {
    /**
     * Where the first value's window starts, inclusive, such as right after the newest entry a client has
     * (`ConversationTranscript.resume`). It selects only that first value: every entry committed after the attachment is
     * appended, whatever its ID. A `from` past the newest entry starts the window empty, with `before` the newest entry.
     */
    readonly from?: EntryId;
    /** Default 50; an integer, at least 1. */
    readonly min?: number;
    /** Default `2 * min`; an integer, at least `min`. */
    readonly max?: number;
};

/** Provider and model ID resolved through pi-ai `Models`. */
type ModelRef = {
    readonly provider: string;
    readonly modelId: string;
};
type UserInput = UserMessage["content"];
/**
 * The entry an input is placed as, instead of `pi.user`: an application kind, and data the transcript shows, such as its
 * author. Its model message is still the input's user message.
 */
type InputEntry = {
    readonly kind: string;
    readonly data?: JsonValue$1;
};
/**
 * Host submission: user input that may start a run, a passive entry write, or a continue: a run without a new user
 * message, for an idle conversation whose context the model still owes an answer (it ends in a user message or tool
 * results, for example after a run that ended without an answer).
 */
type SubmissionDraft = {
    readonly requestId?: string;
    /**
     * When the submission settles, deliver `SubmissionSettled` (the settled record) to `notify.taskId` under
     * `notify.key`, in the settling commit; a delivery the task refuses (`closed`, `not_found`) fails nothing. A
     * submission that settles before the task sleeps on the key wakes the sleep at once.
     */
    readonly notify?: SubmissionNotify;
} & ({
    readonly type: "input";
    readonly content: UserInput;
    readonly whenBusy?: "steer" | "followUp" | "reject";
    /**
     * `reject`: an idle conversation (no run) rejects the input with `ConversationIdle` and writes nothing, so the input
     * never starts a run of its own. With `whenBusy: "steer"` it steers the current run or is refused; a run that
     * answered and waits for its `afterRun` tasks is still busy, and such an input queues and starts the next run.
     */
    readonly whenIdle?: "reject";
    /**
     * What `Conversation.abort()` and abort cascades do with the input while it is queued: `withdraw` (default)
     * settles it `unanswered` with reason `aborted`; `keep` leaves it queued, as a failed run leaves its queue under
     * `afterFailedRun: "keep"`, so the next input places it and that run answers it. For input its sender cannot
     * take back, such as another agent's message. `Submission.abort()` withdraws it either way.
     */
    readonly onAbort?: "withdraw" | "keep";
    /** Place the input as this entry; default `pi.user` without data. The kind must not start with `pi.`. */
    readonly entry?: InputEntry;
} | {
    readonly type: "write";
    readonly entry: EntryDraft;
    readonly content?: never;
    readonly whenBusy?: never;
    readonly whenIdle?: never;
} | {
    /**
     * Start a run on the context as it is, without a user message. Only when idle: a busy conversation rejects it with
     * `ConversationBusy`, and it never queues. Items kept in `pi.inbox` are placed first and join the run. A context
     * with nothing to answer (empty, or ending in an answer, also a text answer cut off at its output limit) ends the
     * run without a request, `unanswered` with `nothing_to_answer`. A cut-off answer with tool calls is continued:
     * its calls never ran, and the context ends in their error results (`missing_result`).
     */
    readonly type: "continue";
    readonly content?: never;
    readonly entry?: never;
    readonly whenBusy?: never;
    readonly whenIdle?: never;
});
type SettledSubmissionRecord = SubmissionRecord & {
    readonly status: "done" | "unanswered";
};
/** Awaitable host object for one durably admitted submission. */
interface Submission {
    readonly id: SubmissionId;
    status(context: Context$1): Promise<SubmissionRecord>;
    wait(context: Context$1): Promise<SettledSubmissionRecord>;
    abort(context: Context$1): Promise<"aborted" | "already_placed" | "settled">;
}
type SettledTask<R> = TaskRecord<JsonValue$1, JsonValue$1, R> & {
    readonly state: Extract<TaskState<JsonValue$1, R>, {
        readonly status: "terminal";
    }>;
};
/** Erased executable task definition stored in the registry. */
type AnyTask = {
    readonly definition: {
        readonly name: string;
        readonly version: number;
        readonly initial: unknown;
        readonly phases: Readonly<Record<string, unknown>>;
        readonly abort: unknown;
        readonly migrate?: unknown;
        readonly hooks?: object;
    };
};
/** Options of `Conversation.abort()`. */
type ConversationAbortOptions = {
    /**
     * Cross background boundaries: mark every live task reached ignoring the background flag when the abort is admitted,
     * withdraw the queued inputs of every conversation reached, and wait until those tasks are terminal and the
     * conversation is ordinarily idle. Background work created afterwards is neither marked nor awaited.
     */
    readonly background?: boolean;
};
/** Hook handler map declared by a task definition. */
type HooksOf<K> = K extends Task<infer _I, infer _S, infer _R, infer H> ? H : never;
/**
 * Invocation-bound conversation operations for tasks and tools. Rejects after the invocation ends. `submit` and `admit`
 * take any submission, as `Conversation.submit()` and `Conversation.admit()`: a subagent's conversation is an ordinary
 * one, so a tool may also continue it, and a task may admit a submission in the same commit as its own writes
 * (`runtime.commit()`); entries the admission appends there carry the task's `byTaskId`. `admit` also rejects once the
 * invocation is aborted.
 */
interface ConversationHandle {
    readonly id: ConversationId;
    submit(submission: SubmissionDraft, context: Context$1): Promise<Submission>;
    admit(tx: Tx, submission: SubmissionDraft): Promise<SubmissionId>;
    /** `Conversation.abort()`: withdraw queued inputs, abort the ordinary ownership scope, and wait until it is idle. */
    abort(context: Context$1, options?: ConversationAbortOptions): Promise<void>;
    /** Resolve when the conversation's ordinary ownership scope has no live non-background task. */
    waitForIdle(context: Context$1): Promise<void>;
}
/** Post-tools controls requested by a tool result. */
type ToolControl = {
    readonly addTools?: readonly string[];
    /** End the run without another model request when every result of the round sets it to `true`; `false` is a no-op. */
    readonly terminate?: boolean;
    /**
     * Start a new context with this text as its user message, as `reset(handoff)` writes, and continue the run there.
     * The last handoff in call order wins.
     */
    readonly handoff?: string;
};
/** Remark about a call for the model and the UI, such as truncation or a spill path; never part of the tool's data. */
type ToolDiagnostic = {
    readonly severity: "info" | "warn" | "error";
    readonly message: string;
    readonly code?: string;
};
/**
 * What a tool returns, on three channels: `output` for the model, `structuredOutput` for programs that call the tool
 * (`executeTool()` callers, code mode scripts), and `details` for UIs.
 */
type ToolExecutionResult<TDetails extends JsonValue$1 = JsonValue$1> = {
    /** For the model. Omitted: the retained `output()` text. */
    readonly output?: ToolResultMessage["content"];
    /**
     * For programs. Required unless `isError` when the tool declares `structuredOutputSchema`, and validated against it;
     * not allowed without one, where programs get the output itself (`NestedToolExecutionResult.structuredOutput`).
     */
    readonly structuredOutput?: JsonValue$1;
    readonly isError?: boolean;
    /** Omitted: the last `details()` value becomes the details. */
    readonly details?: TDetails;
    /** Added after those recorded through `api.diagnostic()`. */
    readonly diagnostics?: readonly ToolDiagnostic[];
    /** Spend of the execution itself, such as a model call; stored on the result and in `pi.usage.tools`. */
    readonly usage?: Usage;
    readonly control?: ToolControl;
    /** A result is no park (`ToolPark`): only parks have a `kind`. */
    readonly kind?: never;
};
/**
 * Result of a nested call, as `executeTool()` returns it. Programs read `structuredOutput`; the output for the model
 * is not kept, and `control` does not apply.
 */
type NestedToolExecutionResult = {
    /** The nested call's tool task. */
    readonly taskId: TaskId;
    /**
     * The tool's value for programs. A tool with `structuredOutputSchema`: its validated `structuredOutput`, also on an
     * error result that has one; absent otherwise, and an error's text is then in an error diagnostic. A tool without:
     * its bounded output, success or error, as a string for one text item, an `ImageContent` for one image, `""` for
     * none, and the content list otherwise. Absent on an error result the Harness wrote itself (unavailable, invalid,
     * blocked, interrupted, aborted); `diagnostics` say what went wrong.
     */
    readonly structuredOutput?: JsonValue$1;
    readonly isError: boolean;
    readonly details?: JsonValue$1;
    readonly diagnostics: readonly ToolDiagnostic[];
    readonly usage?: Usage;
    /** Execution time of the attempt that produced the result; absent when it never executed. */
    readonly durationMs?: number;
};
/**
 * What `execute()` returns instead of a result to park the call (spec suspendable §4): kind `sleep` until `until`, for
 * `signals`, or both; or kind `wait` for tasks the call's task owns (`on`). The call holds no invocation meanwhile,
 * then runs `execute()` again with the same arguments, `api.wake` saying why, and `api.checkpoint` set to `checkpoint`.
 */
type ToolPark<C extends JsonValue$1 = JsonValue$1> = NoResultFields & ({
    readonly kind: "sleep";
    readonly checkpoint?: C;
    readonly until?: number;
    readonly signals?: readonly SignalKey<unknown>[];
} | {
    readonly kind: "wait";
    readonly checkpoint?: C;
    readonly on: readonly TaskId[];
    readonly policy: JoinPolicy;
});
/** A park carries no result field, so code reading a result's fields reads none from a park. */
type NoResultFields = {
    readonly [K in Exclude<keyof ToolExecutionResult, "kind">]?: never;
};
/** Whether the tools of one round run at once or one after another in call order. */
type ToolExecutionMode = "parallel" | "sequential";
/** How many queued items of one mode a boundary places: the first, or all of them. */
type QueueMode = "all" | "one-at-a-time";
/**
 * Operations available to one tool invocation. A plain object, so a wrapper can spread it. Every operation rejects after
 * the invocation ends.
 */
interface ToolExecutionApi<TDetails extends JsonValue$1 = JsonValue$1, C extends JsonValue$1 = JsonValue$1> extends DocumentObserver, DocumentReader {
    readonly taskId: TaskId;
    readonly conversationId: ConversationId;
    readonly callId: string;
    /** Why this run started after a park; undefined on a fresh call, and in `cancel`. */
    readonly wake: WakeReason | undefined;
    /** What the call last parked with; undefined on a fresh call or after a park without one. */
    readonly checkpoint: C | undefined;
    /** The tool task's phase snapshot. */
    readonly registry: RegistrySnapshot;
    /** The calling conversation's agent, as the tool task's phase resolved it. */
    agent(context: Context$1): Promise<Agent>;
    /** The current `HarnessOptions.models`, read at each access: the catalog, credentials, and request transforms. */
    readonly models: Models;
    /** Built by `HarnessOptions.env` for this call; `undefined` without an environment. */
    readonly env: ExecutionEnv | undefined;
    /** The Harness clock (`HarnessOptions.now`), for times a rerun after a restart compares against. */
    now(): number;
    /**
     * Append running output; it becomes the result's `output` when the result omits it. `skipped` counts output
     * omitted before the chunk, as reported by an environment given `outputWindow` (`ShellOutputInfo.skipped`).
     */
    output(chunk: string | Uint8Array, skipped?: ShellOutputSkip): void;
    /**
     * The tail this call's output keeps and the pace of its progress commits, for `ShellExecOptions.window`; `undefined`
     * when the tool keeps the head of its output, which cannot accept skips. A wrapper that replaces `output` and
     * transforms text must also replace this with `undefined`, so skipped text cannot bypass its transform.
     */
    readonly outputWindow: ShellOutputWindow | undefined;
    /**
     * The output retained so far, as the model will see it when the result omits `output`, and whether earlier output was
     * dropped; for a tool that also returns that text in its `structuredOutput`.
     */
    retainedOutput(): {
        readonly text: string;
        readonly truncated: boolean;
    };
    /** Record a model-visible remark about this call. */
    diagnostic(diagnostic: ToolDiagnostic): void;
    /** Replace running details; the last value becomes the result details when the result omits `details`. */
    details(value: TDetails, context: Context$1): Promise<void>;
    /** A commit of this call's task; `options` may defer storing it (`CommitPersistence`). */
    commit<T>(change: (tx: Tx) => T | Promise<T>, context: Context$1, options?: CommitOptions): Promise<T>;
    memo<T extends JsonValue$1>(name: string, context: Context$1): Promise<T | undefined>;
    memo<T extends JsonValue$1>(name: string, candidate: T, context: Context$1): Promise<T>;
    /** A signal key's committed state in this call's task, as `TaskRuntime.readSignal()`. */
    readSignal<T>(token: SignalToken<T>, key: string, context: Context$1): Promise<SignalState<T> | undefined>;
    /**
     * Create a task in one commit. A child task of a tool that is not replay-safe defaults to `abandonOnRestart`: the
     * tool never resumes after a restart, so nothing awaits the child then. With a `key`, validated like a nested call's,
     * the task is recorded under it in the same commit, and a later call with the key, in this run, a rerun, or a run
     * after a wake, returns that task; another task kind, other input, or a key a nested call uses throws. After a wake
     * (`wake` set) a key is required.
     */
    createTask<I, S extends {
        phase: string;
    }, R, H extends object>(task: Task<I, S, R, H>, input: I, options: Omit<TaskOptions, "conversationId"> & {
        readonly key?: string;
    }, context: Context$1): Promise<TaskId<R>>;
    getTask<R>(id: TaskId<R>, context: Context$1): Promise<TaskRecord<JsonValue$1, JsonValue$1, R> | undefined>;
    waitForTask<R>(id: TaskId<R>, context: Context$1): Promise<SettledTask<R>>;
    /** Invocation-bound handle of an existing conversation, such as one this tool created in `commit()`. */
    conversation(id: ConversationId, context: Context$1): Promise<ConversationHandle | undefined>;
    /**
     * Run tool `name` as a nested call of this one and wait for its result. The nested call is its own `pi.tool` task,
     * owned by this call: it resolves the tool among the conversation's tools, validates, runs the `ToolTask` hooks (which
     * see `call.parent`), applies output limits and the tool's replay policy, and reports progress in `pi.live.nestedTools`.
     * Its result returns here instead of entering the transcript. A call that is blocked, invalid, throws, is interrupted,
     * or is aborted returns an `isError` result.
     *
     * The nested call's key names it within this call; its call ID is `<callId>/<key>`. By default the key is the call's
     * position among this invocation's nested calls, `1`, `2`, ... An explicit `key` must be non-empty, without `/`, not
     * `__proto__`, and not a positive integer, so it never collides with a default one. After a wake (`wake` set) the
     * same position may mean another call, so a key is required. A rerun of a replay-safe tool
     * that makes a call with a used key, by calling in the same order or by passing the same `key`, gets that nested call
     * back, finished or still running, instead of starting another. A nested call a crash interrupted before its result
     * committed follows its own replay policy, so this is not exactly-once execution. Reusing a key with another tool or
     * other arguments throws. A tool that is not replay-safe never reruns: after a restart, its unfinished nested calls
     * are abandoned (`TaskOptions.abandonOnRestart`) before they run again.
     *
     * `progress: false` commits no running output, details, or diagnostics to the nested call's slot, only its status;
     * the result still carries its details and diagnostics, and a schema-less tool's output as `structuredOutput`. An
     * interrupted or aborted call's result is built from its slot, so it then has none of them. Either way, programs never
     * get the partial output of an interrupted or aborted call.
     *
     * Nested calls run as soon as they are made, whatever their `executionMode`; the caller decides what runs at once by
     * what it awaits. Cancelling `context` stops only the wait; the nested call runs on. When this call settles, nested
     * calls it left running are aborted first. A nested result's `usage` is already counted under its tool; a result
     * that passes it on counts it again. Rejects, instead of returning a result, once `execute()` has returned, when this
     * call is aborted, or when the Harness closes.
     *
     * Awaiting a nested call holds this call's invocation for as long as it takes, also while it is parked; a tool that
     * starts calls with `wait: false` and parks on their tasks (`{ kind: "wait", on }`) lets the Session go idle instead.
     */
    executeTool(name: string, args: JsonObject, context: Context$1, options?: {
        readonly key?: string;
        readonly progress?: boolean;
        readonly wait?: true;
    }): Promise<NestedToolExecutionResult>;
    /** As above, but returns once the nested call is started or found, with a handle to its result. */
    executeTool(name: string, args: JsonObject, context: Context$1, options: {
        readonly key?: string;
        readonly progress?: boolean;
        readonly wait: false;
    }): Promise<NestedToolCall>;
}
/** A nested call started without waiting for it (`executeTool()` with `wait: false`). */
type NestedToolCall = {
    /** The nested call's tool task, for a park's `wait.on`. */
    readonly taskId: TaskId;
    /** The stored result once the nested call is terminal; otherwise waits for it. */
    result(context: Context$1): Promise<NestedToolExecutionResult>;
};
/**
 * The arguments type of a tool with parameter schema `TParameters`: pi-schema's `Static<TParameters>` (the builders'
 * type, TypeBox's for the common TypeBox kinds, else `unknown`), and `any` for `ToolRegistration<any>`.
 */
type ToolArgs<TParameters> = IsAny<TParameters> extends true ? any : Static<TParameters>;
type IsAny<T> = boolean extends (T extends never ? true : false) ? true : false;
/**
 * Executable tool registered in a registry. Only pi-ai `Tool` fields enter the transcript. `args` are typed by
 * `parameters` (any JSON Schema object; see {@link ToolArgs}), which the Harness validates them against before
 * `execute()`; `defineTool()` infers both generics.
 */
type ToolRegistration<TParameters extends object = object, TDetails extends JsonValue$1 = JsonValue$1, C extends JsonValue$1 = JsonValue$1> = Tool<TParameters> & {
    /** Whether an interrupted execution may rerun on recovery. Default `unsafe`. */
    readonly replay?: "safe" | "unsafe";
    /** Default: the settings' `toolExecution`. One sequential call makes its whole round sequential. */
    readonly executionMode?: ToolExecutionMode;
    /**
     * Repair arguments models commonly get wrong before validation, such as a JSON string where an array belongs. Must be
     * pure and must not mutate `args`: it runs again when a call is retried before its intent is recorded. Its result is
     * still validated against `parameters`.
     */
    prepareArguments?(args: unknown): ToolArgs<TParameters>;
    /**
     * Schema of `structuredOutput`, which programs that call the tool receive. Omitted: they receive the result's bounded
     * output, success or error, as `NestedToolExecutionResult.structuredOutput` describes.
     */
    readonly structuredOutputSchema?: object;
    /**
     * Who may call the tool: the model, other tools through `executeTool()`, or both (default). A code mode tool is
     * `["model"]`, so scripts cannot start scripts; tools behind code mode, such as MCP tools, can be `["tools"]`, so the
     * model is never offered them.
     */
    readonly callers?: readonly ("model" | "tools")[];
    /**
     * Not offered to the model until loaded: the model gets the tool only when `modelTools` names it, in its array or its
     * `add`, which `control.addTools` (from a tool such as `tool_search`) writes. Other tools can call it any time.
     */
    readonly deferred?: true;
    readonly outputLimits?: {
        readonly maxBytes?: number;
        readonly maxLines?: number;
        readonly retain?: "head" | "tail";
    };
    /** A result, or a park (`ToolPark`): the call runs `execute()` again once woken. */
    execute(args: ToolArgs<TParameters>, api: ToolExecutionApi<TDetails, C>, context: Context$1): Promise<ToolExecutionResult<TDetails> | ToolPark<C>>;
    /**
     * Clean up the external work of a call that parked, when it is aborted while no code of the tool runs (spec
     * suspendable §4.2): `api.checkpoint` is the last park's, `api.wake` undefined, and it starts no nested calls or
     * tasks. May run more than once, so idempotent. A throw is reported and the call still ends.
     */
    cancel?(args: ToolArgs<TParameters>, api: ToolExecutionApi<TDetails, C>, context: Context$1): Promise<void>;
};
/** Input to system prompt section rendering for one request preparation. */
type PromptInput<Tool extends ToolRegistration = ToolRegistration> = {
    readonly conversationId: ConversationId;
    /** The request's resolution; `agent.tools` are the tools offered in this request. */
    readonly agent: Agent<Tool>;
    /** Built by `HarnessOptions.env` for this preparation; `undefined` without an environment. */
    readonly env: ExecutionEnv | undefined;
    /** Sections already in effect after replaying the active transcript. */
    readonly shown: Readonly<Record<string, string>>;
    /** Committed document reads. */
    readonly read: DocumentReader;
};
/** One system prompt section; the agent's sections render in order before each request. */
type PromptSection<Tool extends ToolRegistration = ToolRegistration> = {
    readonly key: string;
    render(input: PromptInput<Tool>, context: Context$1): string | undefined | Promise<string | undefined>;
    /** Default true: wrap the text as `<key>\n...\n</key>`. */
    readonly tag?: boolean;
};
/** Built by `hook()`; matches tasks by name. */
type HookRegistration = {
    readonly task: string;
    readonly handlers: object;
};
/** Built by `wrapTool()` and `wrapSection()`; targets a tool name or a section key. Wrappers are pure. */
type Wrap<Tool extends ToolRegistration = ToolRegistration> = {
    readonly kind: "tool";
    readonly tool: string;
    wrap(tool: Tool): Tool;
} | {
    readonly kind: "section";
    readonly section: string;
    wrap(section: PromptSection<Tool>): PromptSection<Tool>;
};
/** Named bundle of code; installed in a registry and selected by conversations by name. */
/**
 * A named group of tools for code mode: the extension that brings the tools declares it. `description` is one line,
 * shown in the `codemode` prompt section; `instructions` is the longer how-to, returned only by `describeNamespace()`;
 * `searchTools()` searches both.
 */
type ToolNamespace = {
    readonly name: string;
    readonly description: string;
    readonly instructions?: string;
};
interface Extension<Tool extends ToolRegistration = ToolRegistration> {
    readonly name: string;
    /**
     * The code-mode namespace of this extension's tools (a tool named by several extensions belongs to the first). The
     * `codemode` section lists it while the extension is selected, also before it has any tools.
     */
    readonly namespace?: ToolNamespace;
    readonly tools?: readonly Tool[];
    readonly sections?: readonly PromptSection<Tool>[];
    readonly hooks?: readonly HookRegistration[];
    /** Apply where this extension is selected, in order. */
    readonly wraps?: readonly Wrap<Tool>[];
    /** Resolved by name for every task, whichever conversations select this extension. */
    readonly tasks?: readonly AnyTask[];
}
/** Immutable view of one published registry state. */
interface RegistrySnapshot<Tool extends ToolRegistration = ToolRegistration> {
    installed(): readonly Extension<Tool>[];
    extension(name: string): Extension<Tool> | undefined;
    /** Every installed tool with its extension, in install order. Names may repeat across extensions. */
    tools(): readonly {
        readonly extension: Extension<Tool>;
        readonly tool: Tool;
    }[];
    sections(): readonly {
        readonly extension: Extension<Tool>;
        readonly section: PromptSection<Tool>;
    }[];
    /** Built-in and installed task definitions. */
    tasks(): readonly AnyTask[];
    task(name: string): AnyTask | undefined;
}
/** Read side of a registry consumed by a Harness. */
interface RegistryReader<Tool extends ToolRegistration = ToolRegistration> {
    /** Immutable view of the whole current registry. */
    snapshot(): RegistrySnapshot<Tool>;
    /** Called synchronously after every publication; wakes the scheduler to reconsider blocked tasks. */
    subscribe(listener: () => void): () => void;
}
/** Application-owned registry of extensions. */
interface Registry<Tool extends ToolRegistration = ToolRegistration> extends RegistryReader<Tool> {
    /** Install `extension`, or replace the installed extension with its name in place. Publishes at once. */
    install(extension: Extension<Tool>): void;
    /** Remove the installed extension with `extension.name`, whichever object it is. A later install appends. */
    uninstall(extension: Extension): void;
}
/** A change to `pi.agent`: a given field replaces the stored one, `null` clears it, `undefined` changes nothing. */
type AgentChange = {
    readonly model?: ModelRef | null;
    readonly thinkingLevel?: ModelThinkingLevel | null;
    readonly extensions?: readonly Extension[] | {
        readonly add?: readonly Extension[];
        readonly remove?: readonly Extension[];
    } | null;
    readonly tools?: readonly ToolRegistration[] | {
        readonly remove: readonly ToolRegistration[];
    } | null;
    /** Replaces the stored filter as a whole; tools loaded with `control.addTools` are in its `add`. */
    readonly modelTools?: readonly ToolRegistration[] | {
        readonly remove?: readonly ToolRegistration[];
        readonly add?: readonly ToolRegistration[];
    } | null;
    readonly instructions?: string | null;
    readonly cwd?: string | null;
    /** `configure()` throws a `RangeError` unless it is an integer `1` or more (or `null`). */
    readonly maxTurns?: number | null;
    /** Replaces the stored settings as a whole; `configure()` throws a `RangeError` unless every token count is an integer `0` or more. */
    readonly compaction?: CompactionSettings | null;
};
/** A conversation's agent resolved against a registry snapshot and the settings. */
type Agent<Tool extends ToolRegistration = ToolRegistration> = {
    readonly model?: ModelRef;
    readonly thinkingLevel: ModelThinkingLevel;
    readonly extensions: readonly Extension<Tool>[];
    /** The tools a request offers, in order: enabled, callable by the model, and selected by `modelTools`. */
    readonly tools: readonly Tool[];
    /** The tools nested calls (`executeTool()`) resolve among, in order: enabled and callable by tools. */
    readonly callable: readonly Tool[];
    /** Enabled deferred tools the model may call and is not offered yet, in registry order: what `tool_search` loads. */
    readonly deferred: readonly Tool[];
    /** Extension sections, then `instructions` when set. */
    readonly sections: readonly PromptSection<Tool>[];
    readonly instructions?: string;
    readonly cwd?: string;
    /**
     * Tool rounds one run takes at most (`pi.live.run.turns`): the round that reaches it runs its tools, then the run ends
     * `unanswered` with `turn_limit`. An integer, `1` or more; unset, no limit. Task-owned children and forks inherit it.
     */
    readonly maxTurns?: number;
    /** This conversation's compaction settings over the harness's (`AgentState.compaction`). */
    readonly compaction?: CompactionSettings;
};
/**
 * Runs inside the creating commit, after the creation hook and the `agent` change. The conversation creation is already
 * a table write, so table reads here throw `ReadAfterWrite`; document access remains available.
 */
type ConversationInit = (tx: Tx, conversationId: ConversationId) => void | Promise<void>;
type ConversationCreateOptions = {
    readonly ownership: ConversationOwnership;
    /** Applied in the creating commit after the creation hook's copy, before `init`. */
    readonly agent?: AgentChange;
    readonly init?: ConversationInit;
};
/** Curated pi-ai request options; absent fields use pi-ai defaults. */
type ConversationStreamOptions = {
    transport?: Transport;
    timeoutMs?: number;
    /** WebSocket connection/open handshake timeout; stream idleness uses `timeoutMs`. */
    websocketConnectTimeoutMs?: number;
    /** Custom token budgets for thinking levels on token-based providers. */
    thinkingBudgets?: ThinkingBudgets;
    /** Provider/SDK retries inside one request attempt. */
    maxRetries?: number;
    maxRetryDelayMs?: number;
    headers?: Record<string, string>;
    metadata?: JsonObject;
    cacheRetention?: CacheRetention;
    deferred?: boolean | {
        window?: "15m" | "1h" | "24h";
    };
};
/** Durable generation attempt retries; the JSON shape of pi-ai `RetryPolicy`. */
type ConversationRetryPolicy = {
    enabled: boolean;
    maxRetries: number;
    baseDelayMs: number;
    maxAgentDelayMs?: number;
};
/** Automatic compaction thresholds (spec §8.7); manual compaction ignores `enabled`. */
type CompactionPolicy = {
    /** Threshold and overflow compaction. */
    enabled: boolean;
    /** Room kept free for the answer: generation blocks to compact above `contextWindow - reserveTokens`. */
    reserveTokens: number;
    /** Approximate size of the recent context a summary keeps verbatim. */
    keepRecentTokens: number;
    /** Background compaction starts `backgroundTokens` below the blocking threshold; `0` disables it. */
    backgroundTokens: number;
};
/**
 * Compaction settings of the harness (`HarnessSettings.compaction`) or of one conversation (`AgentState.compaction`).
 * `modelOverrides` is keyed by exact `"provider/modelId"`; each field it sets replaces the general one for that model,
 * so small- and large-window models can share a harness.
 */
type CompactionSettings = Partial<CompactionPolicy> & {
    readonly modelOverrides?: Readonly<Record<string, Partial<CompactionPolicy>>>;
};
/**
 * How often running progress is committed, and how long it may wait in memory before it is stored. Progress commits are
 * deferred (`CommitPersistence`): watches see each at once, and Storage gets them together, at the run's next phase
 * boundary or after `persistWithinMs`. A host can commit less often, so live answers and tool output appear in larger steps.
 */
type ProgressPolicy = {
    /** Minimum pause between commits of the answer being generated. */
    partialIntervalMs: number;
    /** Minimum pause between commits of running tool output; large commits also pause in proportion to their size. */
    outputIntervalMs: number;
    /**
     * How long these commits, and other deferred commits without their own `withinMs`, may stay in memory before they are
     * stored (`CommitPersistence`); a crash loses at most about this much of an answer or of tool output. Default 1,000;
     * `Infinity` stores them only at the next commit that reads or writes their document and at close.
     */
    persistWithinMs: number;
};
/**
 * `entryId` of a blocking compaction's summary, or the `submissionId` of a conversation-owned compaction's summary
 * write; both absent when nothing was compacted.
 */
type CompactionResult = {
    entryId?: EntryId;
    submissionId?: SubmissionId;
};
/** Harness-wide run policy. Read at every resolution and never copied; getters are fine. Synchronous: some readers run on the Session line. */
type HarnessSettings = {
    /** Default extension selection; absent: every installed extension, in install order. */
    readonly extensions?: readonly Extension[];
    readonly stream?: ConversationStreamOptions;
    readonly retry?: Partial<ConversationRetryPolicy>;
    readonly compaction?: CompactionSettings;
    readonly progress?: Partial<ProgressPolicy>;
    readonly toolExecution?: ToolExecutionMode;
    readonly steeringMode?: QueueMode;
    readonly followUpMode?: QueueMode;
    /**
     * How long an inactive conversation keeps its last context read in memory, so its next run reads only newer entries.
     * Inactive: idle, or with all its live work parked (sleeping, waiting, or holding an outcome). Active conversations
     * always keep it; `0` drops it once the conversation is inactive.
     */
    readonly contextRetentionMs?: number;
    /**
     * How long a loaded document that no watch observes stays in memory after its last read or write;
     * the next access loads it from Storage. Observed documents always stay. Default ten minutes; `0` drops one right
     * after use; `Infinity` keeps them. Anything else that is not a number of milliseconds means the default.
     */
    readonly documentRetentionMs?: number;
    /**
     * What a run that fails (`model_error`, `no_model`, `interrupted`, `restart_limit`, `nothing_to_answer`,
     * `turn_limit`) does with the inputs queued behind it: `keep` leaves them queued until the next input or queued write, `continue` starts the
     * next run with them, as an answer would, and `withdraw` settles them `unanswered` with reason `run_failed`. Default
     * `keep`.
     */
    readonly afterFailedRun?: AfterFailedRun;
    /**
     * How many times in a row a task may be cut off by a crash, eviction, or reset (a close does not count) without
     * changing its state before it ends instead of running again: a tool call with an error result, a compaction failed
     * into `pi.live.compactionFailure`, a run with `pi.live.runFailure` reason `restart_limit`, any other task `faulted`
     * with detail `{ reason: "restart_limit" }`. A generation's request or poll the host died during is a failed attempt
     * under `retry` first; the limit bounds it only when charging that attempt keeps being cut off. Default 5;
     * `Infinity` never ends a task for it.
     */
    readonly restartLimit?: number;
};
/**
 * What a failed run does with the inputs queued behind it (`HarnessSettings.afterFailedRun`): a run that ends with
 * `model_error`, `no_model`, `interrupted`, `restart_limit`, `nothing_to_answer`, or `turn_limit`.
 */
type AfterFailedRun = "keep" | "continue" | "withdraw";
/** Resolved settings: every field over its built-in default, object fields merged. */
type Settings = {
    /** Absent: every installed extension, in install order. */
    readonly extensions?: readonly Extension[];
    readonly stream: ConversationStreamOptions;
    readonly retry: ConversationRetryPolicy;
    /** Harness-wide policy over the defaults; per-model overrides apply where the model is known. */
    readonly compaction: CompactionPolicy & Pick<CompactionSettings, "modelOverrides">;
    readonly progress: ProgressPolicy;
    readonly toolExecution: ToolExecutionMode;
    readonly steeringMode: QueueMode;
    readonly followUpMode: QueueMode;
    readonly contextRetentionMs: number;
    readonly documentRetentionMs: number;
    readonly afterFailedRun: AfterFailedRun;
    readonly restartLimit: number;
};
/** What `HarnessOptions.env` builds an environment for. */
type EnvTarget = {
    readonly conversationId: ConversationId;
    /** The conversation's agent `cwd`. */
    readonly cwd?: string;
    readonly read: DocumentReader;
};
type HarnessOptions<Tool extends ToolRegistration = ToolRegistration> = {
    /** Host-owned adapter for content-free admission/phase telemetry; propagation and metrics are optional. */
    readonly telemetry?: TelemetryContext;
    /**
     * pi-ai model access used by generation, compaction, hooks and tools: a `Models`, or a function returning the current
     * one, called at each use, so a host can replace its model configuration without reopening the Harness.
     */
    readonly models: Models | (() => Models);
    /**
     * How model requests identify the app to providers, merged field by field over `DEFAULT_HARNESS_IDENTITY`
     * (`{ attribution: PI_ATTRIBUTION }`, provider attribution to pi). It applies to every request through the Harness's
     * models, including hooks and tools, and overrides the identity the `Models` was created with; a request's own
     * `identity` overrides it. Pass `{ attribution: null }` to send no attribution headers.
     */
    readonly identity?: ClientIdentity;
    readonly registry: RegistryReader<Tool>;
    /** Run settings, or a function returning the current ones; read at each use either way. */
    readonly settings?: HarnessSettings | (() => HarnessSettings | undefined);
    /** Builds a conversation's environment at each use. Never called on the Session line; may be async. */
    readonly env?: (target: EnvTarget, context: Context$1) => ExecutionEnv | undefined | Promise<ExecutionEnv | undefined>;
    /**
     * Runs in every commit that creates or forks a conversation, raw `tx.createConversation()` included, after the
     * built-in `pi.*` documents and before the conveniences apply `agent` and run `init`. A fork already has its copies.
     * Table reads throw `ReadAfterWrite`, as in `init`; a throw fails the creating commit.
     */
    readonly conversationCreated?: (tx: Tx, conversation: ConversationRecord) => void | Promise<void>;
    /**
     * The Harness clock, epoch milliseconds; default `Date.now`. Sleeping tasks store deadlines on it, so every process
     * that opens the same storage must use the same clock.
     */
    readonly now?: () => number;
    /**
     * Arms the timers of the Session, the scheduler, and its tasks: pacing progress commits, freeing idle memory
     * (`background`), and, without `onWake`, resuming sleeping tasks; and the timers of `TaskRuntime.setTimer()`. The
     * Node.js environment, file watcher, and image worker keep their own timers. Default `setTimeout`, with background
     * timers unreferenced, or declined in Cloudflare Workers and where they cannot be unreferenced. Tests can pass fake
     * timers; a host can keep timers off a process that should hibernate.
     */
    readonly setTimer?: SetTimer;
    /**
     * Wakes the process for sleeping tasks instead of a `setTimer` timer. Without it, while scheduling runs, a timer that
     * keeps the process alive resumes sleeping tasks when they are due. With it, the Harness arms no timer for them: it
     * calls `onWake` after open and whenever `Harness.wake()` changes, and the host arms its own wakeup, such as a
     * Durable Object alarm, and calls `resume()` when it fires. Called in a microtask the Session line never waits for,
     * after the commit that changed the value was adopted, so a host arms a recovery wakeup before calls that can start
     * work. It may call `wake()` and `resume()`, and must not block. A throw is reported, and the value is offered again
     * at the next change.
     */
    readonly onWake?: (wake: Wake) => void;
    /**
     * Receives failures that do not fail the calling operation, such as a throwing hook or listener, a task that faulted,
     * and the error that fails the Session, once: one `Report`, the `error` and what happened (`kind` and the fields of
     * its `ReportInfo`). A host can tell a failed Session (`storage_failed`, often a platform reset) from a faulted task
     * (`task_faulted`). Its own throw or rejection is dropped.
     */
    readonly onReport?: (report: Report) => void;
    /**
     * Open for reading only, as a viewer of a session that another process drives, for example a synced copy on a device
     * that only shows it. Open recovers nothing: a `running` task stays as committed. Every commit with writes rejects
     * with `ReadOnlySession` before it reaches Storage, and so does `resume()` and every call that enables scheduling;
     * the Harness stays usable for reads and watches. `wake()` is always inactive, and `onWake` is never called. Reopen
     * without it to write.
     */
    readonly readOnly?: boolean;
};
/**
 * When a Session next needs a running process (`Harness.wake()`). `active`: some task can run now or is running, or a
 * reconcile pass such as open's recovery has not landed yet, so a process that dies must be woken again soon, for
 * example by a recovery alarm. `at`: the earliest sleep not yet due,
 * when there is one. Neither: nothing needs a process until new work is submitted. Tasks blocked on a missing or
 * unmigratable definition, `completing` tasks, and waits on live tasks do not count; the work they wait for does.
 */
type Wake = {
    readonly active: boolean;
    readonly at?: number;
};
/** Live task and what the scheduler would do with it under the current registry. */
type TaskInspection = {
    readonly record: TaskRecord<JsonValue$1, JsonValue$1, JsonValue$1>;
    readonly state: {
        readonly kind: "running";
    }
    /** The next scheduling pass reserves it; `migrates` when its definition is newer and has `migrate`. */
     | {
        readonly kind: "pending";
        readonly migrates: boolean;
    }
    /**
     * Waits for these live tasks: the live part of its `on`, or, when abort-marked, its live ordinary owned work, which
     * must end before its abort handler starts.
     */
     | {
        readonly kind: "waiting";
        readonly on: readonly TaskId[];
    }
    /** Sleeps until the Harness clock reaches `until`, if set, or a signal it sleeps on arrives. */
     | {
        readonly kind: "sleeping";
        readonly until?: number;
    }
    /** Outcome held until its ordinary owned work drains. */
     | {
        readonly kind: "completing";
    }
    /** Cannot run here: no registered definition can take it (aborting it settles it as `orphaned`). */
     | {
        readonly kind: "blocked";
        readonly reason: "missing_task" | "task_too_old" | "migration_failed";
        readonly error?: unknown;
    };
};
/** Point-in-time view of live work: unfinished tasks and submissions, read on the Session line. */
type HarnessInspection = {
    readonly scheduling: "paused" | "running" | "closing";
    readonly tasks: readonly TaskInspection[];
    /** Queued and placed submissions, in ID order. */
    readonly submissions: readonly SubmissionRecord[];
};
/** Raw active transcript and derived model context. */
type ContextView = {
    /** Newest applicable head marker, if any. */
    readonly head: EntryRecord | undefined;
    /** Raw active entries: the head marker followed by non-head entries from its head through the tail. */
    readonly entries: readonly EntryRecord[];
    /** Per entry of `entries`, its model messages after edits and excluded stop reasons, before tool result ordering. */
    readonly contributions: readonly (readonly Message[])[];
    /** Model context for the next provider request. */
    readonly messages: readonly Message[];
};
/** Stateless handle for one conversation, bound to the Harness that returned it. Compare handles by `id`. */
interface Conversation {
    readonly id: ConversationId;
    /** Resolved with the current registry snapshot and settings. */
    agent(context: Context$1): Promise<Agent>;
    /** `configure()` in its own commit. */
    configure(change: AgentChange, context: Context$1): Promise<void>;
    /**
     * Durably admit user input, a passive entry write, or a continue. A busy conversation, or one with queued items,
     * queues input and writes that affect model context in `pi.inbox`; `whenBusy: "reject"` rejects input with
     * `ConversationBusy` instead and writes nothing. An idle conversation rejects `whenIdle: "reject"` input with
     * `ConversationIdle` and writes nothing. A write of only `kind` and `data` (no `model`, `head`, or `edits`)
     * is appended at once, even mid-run, as it changes nothing the model sees. A continue starts a run on the context as
     * it is, after placing queued items; a busy conversation rejects it with `ConversationBusy`, as it never queues.
     */
    submit(submission: SubmissionDraft, context: Context$1): Promise<Submission>;
    /**
     * Admit a submission inside the caller's commit `tx` (`Harness.commit()`, `Conversation.commit()`, a task's
     * `runtime.commit()`), with the same rules, and return its ID: the admission is stored with that commit, or not at all
     * when the callback throws later or the commit fails. Call it before the commit's first table write (`appendEntry()`,
     * `createTask()`, `createSubmission()`, another admission): otherwise it throws `ReadAfterWrite`, on every path.
     * Documents may be read and written before and after it. A rejection (`ConversationBusy`, `ConversationIdle`) throws
     * before any write, so the callback may catch it. Do not call `Submission` or other Harness reads inside the callback:
     * they wait for the commit holding the line. Its `pi.durable.submit` span covers the admission only, so its `result`
     * is provisional. Throws for a transaction of another Session.
     */
    admit(tx: Tx, submission: SubmissionDraft): Promise<SubmissionId>;
    /**
     * Admit a write of a `pi.reset` entry that starts a new context, carrying `handoff` as a user message when given.
     * Resolves after admission; while busy, it is placed at the next boundary.
     */
    reset(handoff: string | undefined, context: Context$1): Promise<void>;
    /**
     * Admit a manual compaction task and return its ID. It summarizes while the conversation keeps working and places its
     * summary through a write submission: at once when idle, otherwise at the next boundary (spec §8.7).
     */
    compact(instructions: string | undefined, context: Context$1): Promise<TaskId<CompactionResult>>;
    /** Session commit whose `tx.createTask()` defaults to this conversation; `options` as for `Session.commit()`. */
    commit<T>(change: (tx: Tx) => T | Promise<T>, context: Context$1, options?: CommitOptions): Promise<T>;
    /**
     * Committed raw active transcript and model context. With `at`, the context as of that visible entry: the same view
     * `fork(at)` would start with, without creating a conversation.
     */
    context(context: Context$1, options?: {
        readonly at?: EntryId;
    }): Promise<ContextView>;
    /** Fork-aware history of this conversation, newest first unless `query.order` is `ascending`. */
    entries(query: Omit<EntryQuery, "conversationId">, limit: number, cursor: Cursor | undefined, context: Context$1): Promise<Page<EntryRecord, Cursor>>;
    fork(at: EntryId, options: ConversationCreateOptions, context: Context$1): Promise<Conversation>;
    /**
     * Withdraw queued inputs (queued writes stay), mark every live non-background task of the ordinary ownership scope,
     * signal them, and resolve once the scope is idle. Background subtrees survive unless `background` is set.
     */
    abort(context: Context$1, options?: ConversationAbortOptions): Promise<void>;
    /**
     * Resolve when the ordinary ownership scope has no live non-background task: this conversation and the conversations
     * owned, transitively, by its non-background tasks.
     */
    waitForIdle(context: Context$1): Promise<void>;
    /**
     * The structural view (spec §9.3) as a serialized watch; commits made while its listener runs arrive folded. Its
     * `entries` are a window over the transcript, as `window` says: the newest 50 by default, then appends, dropping the
     * oldest past 100. Built on the same mount as `Harness.observeConversation()`.
     */
    watch(context: Context$1, window?: ConversationWindow): Promise<ConversationWatch>;
}
type ConversationWatch = WatchHandle<ConversationView>;
/** Durable agent harness over one Session. */
interface Harness$1 extends Session {
    /**
     * Enable task scheduling. Idempotent; throws after close, and `ReadOnlySession` on a read-only Harness. Calls that
     * ask for progress enable it too: `Conversation.submit()`, `Conversation.compact()`, `Conversation.abort()`,
     * `Submission.wait()`, `waitForTask()`, `Harness.waitForIdle()`, and `Conversation.waitForIdle()`. Read-only viewers
     * never do.
     */
    resume(): void;
    /**
     * When this Session next needs a running process, from the scheduler's memory: `active` while some task can run now
     * or is running, `at` for the earliest sleep. Answers also while scheduling is paused. A host that wakes the
     * process itself, such as a Durable Object alarm, arms from it and calls `resume()` when woken; see
     * `HarnessOptions.onWake`.
     */
    wake(): Wake;
    /** Return the reserved root conversation, creating it with `agent` and `init` in one commit when absent. */
    root(context: Context$1, options?: {
        readonly agent?: AgentChange;
        readonly init?: ConversationInit;
    }): Promise<Conversation>;
    conversation(id: ConversationId, context: Context$1): Promise<Conversation | undefined>;
    createConversation(options: ConversationCreateOptions, context: Context$1): Promise<Conversation>;
    getTask<R>(id: TaskId<R>, context: Context$1): Promise<TaskRecord<JsonValue$1, JsonValue$1, R> | undefined>;
    /** Live tasks and unsettled submissions. Writes nothing and runs no task code. */
    inspect(context: Context$1): Promise<HarnessInspection>;
    /** Reacquire a submission, for example after reopen. */
    submission(id: SubmissionId, context: Context$1): Promise<Submission | undefined>;
    /** `not_found` for an unknown submission or one of another conversation than `conversationId`. */
    abortSubmission(id: SubmissionId, context: Context$1, conversationId?: ConversationId): Promise<"aborted" | "already_placed" | "settled" | "not_found">;
    /**
     * Commit the abort mark, signal and join an active run invocation, and schedule the abort invocation. A task whose
     * definition cannot take it settles as `orphaned` instead.
     */
    abortTask(id: TaskId, context: Context$1): Promise<"marked" | "terminal">;
    /**
     * `tx.signal()` in a commit of its own: deliver `value` to task `taskId` under `key`. Enables scheduling, so a host
     * arms its recovery wakeup first, as before `submit()`. Checks nothing about the caller.
     */
    signal<T>(taskId: TaskId, token: SignalToken<T>, key: string, value: T, context: Context$1): Promise<SignalResult>;
    /** Resolve with the terminal receipt; cancelling `context` cancels only this wait. */
    waitForTask<R>(id: TaskId<R>, context: Context$1): Promise<SettledTask<R>>;
    /** Resolve when the ordinary ownership scope of every ownerless conversation has no live non-background task. */
    waitForIdle(context: Context$1): Promise<void>;
    /** Session total: every conversation's `pi.usage` summed. */
    usage(context: Context$1): Promise<UsageState>;
    /**
     * Every live task with its owner edge, status, and owned conversations (spec §9.4), as a serialized watch; commits
     * made while its listener runs arrive folded.
     */
    watchTaskGraph(context: Context$1): Promise<TaskGraphWatch>;
    /**
     * Attach a synchronous `Observer` to a conversation's structural view (spec §9.3), atomically on the Session line,
     * for adapters: `advance` gets each next revision with its operations as memory adopts the commit, inside Storage's
     * `adopt` for a stored one and before it is stored for a deferred one, so it only records it. `window` as for
     * `Conversation.watch()`; each observer has its own. `context` governs only the attachment.
     */
    observeConversation(id: ConversationId, observer: Observer<ConversationView>, context: Context$1, window?: ConversationWindow): Promise<Observation<ConversationView>>;
    /**
     * Attach a synchronous `Observer` to the task graph (spec §9.4), as `observeConversation()` does to a view. A
     * `blocked` reason that changes without a commit (a registry change, a failed migration) advances it on the Session
     * line outside any commit and `adopt`, with the background context.
     */
    observeTaskGraph(observer: Observer<TaskGraph>, context: Context$1): Promise<Observation<TaskGraph>>;
}
/**
 * What a hook may use: committed reads and the asking task's memos, which hooks and the task share. Hooks run off the
 * Session line, so reads see what is committed when they run; a hook rerun after a crash may see more.
 */
interface HookApi extends DocumentReader {
    readonly taskId: TaskId;
    readonly conversationId: ConversationId;
    /** The current `HarnessOptions.models`, read at each access. */
    readonly models: Models;
    memo<T extends JsonValue$1>(name: string, context: Context$1): Promise<T | undefined>;
    memo<T extends JsonValue$1>(name: string, candidate: T, context: Context$1): Promise<T>;
    /** A signal key's committed state in the asking task, as `TaskRuntime.readSignal()`. */
    readSignal<T>(token: SignalToken<T>, key: string, context: Context$1): Promise<SignalState<T> | undefined>;
    /** The Harness clock. */
    now(): number;
    /** Committed entry visible from the task's conversation, as `TaskRuntime.entry()`. */
    entry(id: EntryId, context: Context$1): Promise<EntryRecord | undefined>;
    /** Undefined when the entry is absent, not visible, or has another kind. */
    entry<D extends JsonValue$1>(token: Entry<D>, id: EntryId, context: Context$1): Promise<TypedEntry<D> | undefined>;
    /** Committed raw history of the task's conversation, as `TaskRuntime.entries()`. */
    entries(query: Omit<EntryQuery, "conversationId">, limit: number, cursor: Cursor | undefined, context: Context$1): Promise<Page<EntryRecord, Cursor>>;
}
type HookResult<T> = T | undefined | Promise<T | undefined>;
/** Hooks of the built-in generation task. */
interface GenerationHooks {
    /** Before every request attempt, including recovery; the result is used for that request only. */
    beforeRequest(request: {
        readonly messages: readonly Message[];
    }, api: HookApi, context: Context$1): HookResult<{
        readonly messages: readonly Message[];
    }>;
    /**
     * After pi-ai builds the provider request body, before it is sent; the result replaces the body for that request only.
     * Runs again whenever pi-ai rebuilds the body, such as a retry within one attempt. The body is in the provider API's
     * own format (`request.model.api`), so a hook checks the API before changing it.
     */
    beforeProviderRequest(request: {
        readonly model: Model<Api>;
        readonly payload: unknown;
    }, api: HookApi, context: Context$1): HookResult<{
        readonly payload: unknown;
    }>;
    /** Every terminal provider message, before classification. */
    afterResponse(message: AssistantMessage, api: HookApi, context: Context$1): void | Promise<void>;
    /**
     * A final answer; the first result wins. Kind `continue` appends a user message and continues the run. `tasks` decide
     * whether the answer stands (spec suspendable §6): the answer is appended, the run's inputs stay open
     * (`LiveRun.yield`), the tasks run as the generation's children, and the first in creation order that completes with
     * a `YieldDecision` holding `continue` provides the continuation; without one the run ends with the answer.
     */
    onYield(answer: AssistantMessage, api: HookApi, context: Context$1): HookResult<{
        readonly kind: "continue";
        readonly continue: UserInput;
    } | {
        readonly kind: "tasks";
        readonly tasks: readonly HookTask[];
    }>;
    /**
     * After every tool of the round is terminal; `results` are the round's result entries in call order. Requested tasks
     * of every hook, concatenated in extension order, run as the generation's children before the round ends; one that
     * completes with `{ terminate: true }` (`AfterToolsDecision`) ends the run as a round whose calls all asked to
     * terminate. A task answers the run otherwise by submitting a steer in its terminal commit.
     */
    afterTools(assistant: EntryId, results: readonly EntryId[], api: HookApi, context: Context$1): HookResult<{
        readonly tasks: readonly HookTask[];
    }>;
    /**
     * After a run answered, its answer committed and its inputs settled `done`: a final answer, or a `terminate` round;
     * not when an `onYield` continuation is taken, and never after a failure or an abort. The requested tasks of every
     * hook are created together as children of the generation, which keeps the run, and the conversation busy, until
     * they are terminal; then queued items are placed and the run ends (spec §8.3). A crash before they are created asks
     * again; once created, never again for this run.
     */
    afterRun(run: RunSummary, api: HookApi, context: Context$1): HookResult<{
        readonly tasks: readonly HookTask[];
    }>;
}
/** How a run ended, for `afterRun` hooks. Read the run's history with `api.entries({ minEntryId: first, maxEntryId: last })`. */
type RunSummary = {
    /** A final answer, or a tool round whose every call asked to `terminate`. */
    readonly reason: "answer" | "terminate";
    /**
     * The run's first entry (`LiveRun.first`): the first one the boundary that started it placed, for a continue the failed
     * run's it continues, otherwise its first tool-calling answer; the answer itself for a run that has none of these.
     */
    readonly first: EntryId;
    /** The answer, or the terminating round's tool-calling answer, whose results follow it. */
    readonly answer: EntryId;
    /** The run's last entry: the answer; for a `terminate` round its newest result, or the reset of its handoff. */
    readonly last: EntryId;
};
/** A task a hook (`afterTools`, `onYield`, `afterRun`) asks for, built by `hookTask()`. */
type HookTask = {
    readonly task: AnyTask;
    readonly input: JsonValue$1;
};

/** JSON object used as the root of every durable document. */
type JsonObject = {
    [key: string]: JsonValue$1;
};
declare const idBrand: unique symbol;
/** Erased nominal number identifying one durable record kind. */
type Id<Kind extends string, Type = unknown> = number & {
    readonly [idBrand]: {
        readonly kind: Kind;
        readonly type: Type;
    };
};
type ConversationId = Id<"conversation">;
type EntryId = Id<"entry">;
type TaskId<Result = unknown> = Id<"task", Result>;
type SubmissionId = Id<"submission">;
type DocumentId = Id<"document">;
declare const seqBrand: unique symbol;
/** Strictly increasing sequence assigned to one atomic storage commit; gaps are permitted. */
type Seq = number & {
    readonly [seqBrand]: "sequence";
};
/** Conversation document that retains only its current state. */
type LatestConversationSemantics = {
    readonly scope: "conversation";
    readonly history: "latest";
    readonly fork: "current" | "initial";
};
/** Conversation document whose history remains addressable for as-of reads. */
type RewindableConversationSemantics = {
    readonly scope: "conversation";
    readonly history: "rewindable";
    readonly fork: "asOf" | "current" | "initial";
};
/** Ownership and lifetime of a document; only conversation documents declare history and fork behavior. */
type DocumentSemantics = {
    readonly scope: "session";
    readonly history?: never;
    readonly fork?: never;
} | LatestConversationSemantics | RewindableConversationSemantics | {
    readonly scope: "task";
    readonly history?: never;
    readonly fork?: never;
};
/** Stored replay state supplied to a document's checkpoint predicate. */
type CheckpointInfo = {
    /** Deltas already stored after the newest base, excluding the change being evaluated. */
    readonly deltasSinceBase: number;
};
/** Definition fields shared by singleton documents and document families. */
type CommonDocDefinition<T extends JsonObject> = {
    /** Stable persisted kind; part of the public protocol. */
    readonly kind: string;
    /** Positive integer version of the stored value shape. */
    readonly version: number;
    initial(): T;
    migrate?(value: JsonObject, fromVersion: number): T;
    /** Required policy: return true to store this ordinary change as a complete base instead of a delta. */
    checkpointWhen(value: Readonly<T>, ops: readonly Op[], info: CheckpointInfo): boolean;
};
/** Singleton document definition. */
type DocDefinition<T extends JsonObject> = CommonDocDefinition<T> & DocumentSemantics;
/** Keyed document family definition; `initial(seed)` runs only when a member is absent. */
type DocFamilyDefinition<T extends JsonObject, I extends JsonValue$1> = Omit<CommonDocDefinition<T>, "initial"> & DocumentSemantics & {
    readonly family: true;
    initial(seed: I): T;
};
declare const docType: unique symbol;
/** Typed singleton document token passed explicitly to typed access. */
interface DocToken<T extends JsonObject, D extends DocDefinition<T>> {
    readonly definition: D;
    readonly [docType]?: T;
}
/** Typed document family token passed explicitly to typed access. */
interface DocFamilyToken<T extends JsonObject, I extends JsonValue$1, D extends DocFamilyDefinition<T, I>> {
    readonly definition: D;
    readonly [docType]?: T;
}
type SessionDocToken<T extends JsonObject> = DocToken<T, CommonDocDefinition<T> & {
    readonly scope: "session";
}>;
type ConversationDocToken<T extends JsonObject> = DocToken<T, CommonDocDefinition<T> & (LatestConversationSemantics | RewindableConversationSemantics)>;
type RewindableConversationDocToken<T extends JsonObject> = DocToken<T, CommonDocDefinition<T> & RewindableConversationSemantics>;
type TaskDocToken<T extends JsonObject> = DocToken<T, CommonDocDefinition<T> & {
    readonly scope: "task";
}>;
type SessionDocFamilyToken<T extends JsonObject, I extends JsonValue$1> = DocFamilyToken<T, I, DocFamilyDefinition<T, I> & {
    readonly scope: "session";
}>;
type ConversationDocFamilyToken<T extends JsonObject, I extends JsonValue$1> = DocFamilyToken<T, I, DocFamilyDefinition<T, I> & (LatestConversationSemantics | RewindableConversationSemantics)>;
type RewindableConversationDocFamilyToken<T extends JsonObject, I extends JsonValue$1> = DocFamilyToken<T, I, DocFamilyDefinition<T, I> & RewindableConversationSemantics>;
type TaskDocFamilyToken<T extends JsonObject, I extends JsonValue$1> = DocFamilyToken<T, I, DocFamilyDefinition<T, I> & {
    readonly scope: "task";
}>;
/** The task a report is about. */
type ReportTask = {
    readonly id: TaskId;
    /** The task's registered name. */
    readonly kind: string;
    readonly conversationId: ConversationId;
};
/**
 * A host callback, by its `HarnessOptions` name; `env` is the environment builder, `models` a provider call, and
 * `telemetry` a telemetry adapter call made while a commit is published, which must not fail it.
 */
type HostCallback = "now" | "settings" | "registry" | "env" | "models" | "setTimer" | "onWake" | "telemetry";
/**
 * What a report to `HarnessOptions.onReport` is about, by `kind` (`Report` adds the error). `extension`, where present,
 * names the extension whose code failed, when known; for a task's own code, the one that installed the definition the
 * task ran.
 * - `storage_failed`: the error failed the Session, which closes: a Storage error, often a platform reset.
 * - `task_faulted`: the task ended `faulted`: its phase threw (`reason: "threw"`), or its abort handler was cut off
 *   `settings.restartLimit` times (`reason: "restart_limit"`), as was a phase of a task of an extension's kind.
 * - `task_interrupted`: crashes ended the task: it ended itself after being cut off `settings.restartLimit` times in a
 *   row (`reason: "restart_limit"`; a tool call, a compaction, a generation), or a generation's run ended because the
 *   host kept stopping while the model answered (`reason: "interrupted"`). `restarts` is the task's count when it ended.
 * - `migration_failed`: the task's stored state could not be migrated; it is blocked until the registry changes.
 * - `task_outdated`: a running task keeps running under its old definition, which was uninstalled (`missing_task`)
 *   or replaced by one that cannot take over its state: older than the task (`task_too_old`), or newer without a
 *   `migrate` (`migration_failed`).
 * - `task_error`: the task's own `runtime.report()`, or a failure in running it.
 * - `extension_error`: a hook, a section, a wrapper, or a tool's invalid structured output; with the task that ran it,
 *   or, outside a task, the conversation whose agent was resolved.
 * - `host_error`: a host callback threw; with the task that called it, if one did.
 * - `listener_error`: a commit, close, watch, view, or document listener threw.
 */
type ReportInfo = {
    readonly kind: "storage_failed";
} | {
    readonly kind: "task_faulted";
    readonly task: ReportTask;
    readonly extension?: string;
    readonly reason: "threw" | "restart_limit";
} | {
    readonly kind: "task_interrupted";
    readonly task: ReportTask;
    readonly extension?: string;
    readonly reason: "restart_limit" | "interrupted";
    readonly restarts: number;
} | {
    readonly kind: "migration_failed";
    readonly task: ReportTask;
    readonly extension?: string;
} | {
    readonly kind: "task_outdated";
    readonly task: ReportTask;
    readonly extension?: string;
    readonly reason: "missing_task" | "task_too_old" | "migration_failed";
} | {
    readonly kind: "task_error";
    readonly task: ReportTask;
    readonly extension?: string;
} | {
    readonly kind: "extension_error";
    readonly extension?: string;
    readonly task?: ReportTask;
    readonly conversationId?: ConversationId;
} | {
    readonly kind: "host_error";
    readonly callback: HostCallback;
    readonly task?: ReportTask;
} | {
    readonly kind: "listener_error";
};
/** One report to `HarnessOptions.onReport`: what it is about (`ReportInfo`, by `kind`) and the `error` reported. */
type Report = ReportInfo & {
    readonly error: unknown;
};
/** Whose code a task's `runtime.report()` is about when not the task's own: an extension's, or a host callback. */
type ReportFrom = {
    readonly kind: "extension";
    readonly extension?: string;
} | {
    readonly kind: "host";
    readonly callback: HostCallback;
};
/**
 * A host timer, given as `HarnessOptions.setTimer`: call `callback` once, about `delayMs` from now, and return
 * a function that disarms it. `background` timers only free memory, and a host may decline one by returning
 * `undefined`, for example where a pending timer keeps the process from hibernating; the Harness then frees that memory
 * at later commits. Other timers pace or resume work: one the host throws on or declines is armed with `setTimeout`.
 * A timer should not fire early; callers check their clock again when it fires.
 */
type SetTimer = (callback: () => void, delayMs: number, options: {
    readonly background: boolean;
}) => (() => void) | undefined;
/** Live task record reserved by one invocation. */
type RunningTask<I, S, R> = TaskRecord<I, S, R> & {
    readonly state: Extract<TaskState<S, R>, {
        readonly status: "running";
    }>;
};
/**
 * Next state a task commits for itself: a replacement checkpoint, a wait on tasks, a sleep, or its outcome. A returned `terminal` state is
 * stored as `completing` while ordinary owned work below the task is live (spec §5.5). A task never writes its own
 * `wake`: a commit of the same checkpoint keeps it, any other state drops it.
 */
type NextTaskState<S, R> = {
    readonly status: "running";
    readonly checkpoint: S;
    readonly wake?: never;
    readonly outcome?: never;
} | Extract<TaskState<S, R>, {
    readonly status: "waiting" | "sleeping" | "terminal";
}>;
/**
 * Runs one checkpoint phase. It must commit a changed checkpoint or a terminal outcome through `runtime.commit()`;
 * returning without durable progress faults the task.
 */
type PhaseHandler<I, P, S, R, H extends object> = (task: RunningTask<I, P, R>, runtime: TaskRuntime<I, S, R, H>, context: Context$1) => Promise<void>;
/** Dispatches one hook of a task to every matching registered handler, in registry order of the phase snapshot. */
interface HookRunner<H extends object> {
    /**
     * Call `invoke` with each matching handler named `name`. An ordinary throw from `invoke` is reported and the next
     * handler runs; once the invocation is signalled, the error propagates. Composition happens inside `invoke`.
     */
    each<K extends keyof H>(name: K, invoke: (handler: NonNullable<H[K]>) => void | Promise<void>): Promise<void>;
}
/**
 * Operations of one task invocation. Every operation rejects after the invocation ends; watches acquired through it
 * stop at invocation end.
 */
interface TaskRuntime<I, S, R, H extends object> extends DocumentObserver, DocumentReader {
    readonly taskId: TaskId<R>;
    readonly conversationId: ConversationId;
    /**
     * Aborted when the run is signalled by `abortTask()`, the Harness closes, or the invocation ends. Work still using it
     * after the invocation ended, such as a detached wait, is cancelled; it could not write anything anyway.
     */
    readonly signal: AbortSignal;
    /** Registry snapshot of the current phase; refreshed at every phase boundary. */
    readonly registry: RegistrySnapshot;
    /** The task's conversation's agent, resolved at most once per phase, at first use, and fixed for the phase. */
    agent(context: Context$1): Promise<Agent>;
    /** `HarnessOptions.settings`, resolved at each access. */
    readonly settings: Settings;
    /** `HarnessOptions.models`, resolved at each access. */
    readonly models: Models;
    /** Calls `HarnessOptions.env` for the task's conversation; rejects with its error. */
    env(context: Context$1): Promise<ExecutionEnv | undefined>;
    /** Handlers of this task's name from the extensions its conversation selects, in extension order. */
    readonly hooks: HookRunner<H>;
    /**
     * Commit on the Session line after rereading the task. Rejects when the task is terminal, the invocation ended, the
     * Harness is closing, or, in a run invocation, the task carries an abort mark. A returned state replaces the task's
     * state in the same commit; returning nothing leaves it unchanged. `tx.createTask()` defaults to the task's
     * conversation. Inside the callback read only through `tx`: `snapshot()`, `watchDoc()`, `getTask()`, and the other Session and runtime reads may queue on the line the callback holds, and then never resolve.
     * `options.persistence` may defer storing a commit that changes only documents (`CommitPersistence`); one that returns
     * a state is immediate.
     */
    commit(change: (tx: Tx, current: RunningTask<I, S, R>) => NextTaskState<S, R> | undefined | Promise<NextTaskState<S, R> | undefined>, context: Context$1, options?: CommitOptions): Promise<void>;
    /** Read a durable memo of this task. */
    memo<T extends JsonValue$1>(name: string, context: Context$1): Promise<T | undefined>;
    /** Store `candidate` unless a memo already exists; return the durable winner. */
    memo<T extends JsonValue$1>(name: string, candidate: T, context: Context$1): Promise<T>;
    /**
     * A signal key's committed state, the value migrated to the token's version; undefined while nothing came. Throws when
     * the stored value cannot be migrated or the migrated value does not match the schema.
     */
    readSignal<T>(token: SignalToken<T>, key: string, context: Context$1): Promise<SignalState<T> | undefined>;
    /** Committed task record. */
    getTask<T>(id: TaskId<T>, context: Context$1): Promise<TaskRecord<JsonValue$1, JsonValue$1, T> | undefined>;
    /** Resolve with the task's terminal receipt; rejects when the invocation ends. */
    waitForTask<T>(id: TaskId<T>, context: Context$1): Promise<SettledTask<T>>;
    /**
     * Abort a task this task owns, as `Harness.abortTask()` does, and resolve once it is terminal. Rejects for a task
     * another owns; resolves at once for a terminal one.
     */
    abortOwned(id: TaskId, context: Context$1): Promise<void>;
    /**
     * Live tasks this task owns directly, in ID order: also those an earlier invocation created, before a restart. Tasks
     * in conversations it owns are not included. Copies of the committed records.
     */
    ownedTasks(context: Context$1): Promise<TaskRecord<JsonValue$1, JsonValue$1, JsonValue$1>[]>;
    /** Outcomes of terminal tasks, in order; rejects when one is missing or not terminal. Used after a wait. */
    outcomes<T>(ids: readonly TaskId<T>[], context: Context$1): Promise<TaskOutcome<T>[]>;
    /**
     * Invocation-bound handle of an existing conversation, for example one this task owns; `undefined` when absent. Its
     * operations and the submissions it returns reject after the invocation ends; admitted work stays durable.
     */
    conversation(id: ConversationId, context: Context$1): Promise<ConversationHandle | undefined>;
    /** Committed entry visible from the task's conversation. */
    entry(id: EntryId, context: Context$1): Promise<EntryRecord | undefined>;
    /** Undefined when the entry is absent, not visible, or has another kind. */
    entry<D extends JsonValue$1>(token: Entry<D>, id: EntryId, context: Context$1): Promise<TypedEntry<D> | undefined>;
    /**
     * Committed raw history of the task's conversation, fork-aware, as `Conversation.entries()`: every entry, also those a
     * compaction summary or reset left behind. Entries never change, so a range bounded by entry IDs reads the same
     * before and after a compaction, and in a rerun after a crash.
     */
    entries(query: Omit<EntryQuery, "conversationId">, limit: number, cursor: Cursor | undefined, context: Context$1): Promise<Page<EntryRecord, Cursor>>;
    /** Committed raw active transcript and model context, optionally cut off at the visible entry `at`. */
    context(conversationId: ConversationId, context: Context$1, options?: {
        readonly at?: EntryId;
    }): Promise<ContextView>;
    /** The Harness clock. */
    now(): number;
    /**
     * Call `callback` once after about `delayMs` on the Harness's timer (`HarnessOptions.setTimer`), for pacing work
     * inside a phase, such as throttled progress commits. Not durable: the invocation's end disarms it, and after its end
     * nothing is armed. Returns a function that disarms it. Wait for time between phases with `sleepUntil()`.
     */
    setTimer(callback: () => void, delayMs: number): () => void;
    /**
     * Forward a non-fatal failure to `HarnessOptions.onReport`, with this task in its info: a `task_error` about the
     * task's own code, or, with `from`, an `extension_error` about extension code it called, such as a section, or a
     * `host_error` about a host callback, such as the environment builder.
     */
    report(error: unknown, from?: ReportFrom): void;
    /**
     * Commit a sleep: the task holds no invocation until the Harness clock reaches `until`, then resumes at `checkpoint`.
     * Resolves once the sleep is stored, not when the time comes; the phase returns right after. Returning
     * `{ status: "sleeping", until, checkpoint }` from `commit()` is the same sleep, for one that must commit together
     * with other writes.
     */
    sleepUntil(until: number, checkpoint: S, context: Context$1): Promise<void>;
}
/** Executable durable state machine definition, registered in the registry by `name`. */
type TaskDefinition<I, S extends {
    phase: string;
}, R, H extends object> = {
    /** Registered task kind persisted in `TaskRecord.kind`. */
    readonly name: string;
    /** Definition version persisted with live input and checkpoints. */
    readonly version: number;
    /** First durable checkpoint for a newly created task. */
    initial(input: I): S;
    /** Exhaustive phase map; each handler receives the task narrowed to its phase. */
    readonly phases: {
        readonly [P in S["phase"]]: PhaseHandler<I, Extract<S, {
            phase: P;
        }>, S, R, H>;
    };
    /** Runs in a fresh invocation after an abort mark and must commit a terminal outcome. */
    abort(task: RunningTask<I, S, R>, runtime: TaskRuntime<I, S, R, H>, context: Context$1): Promise<void>;
    /** Convert a record stored by any older supported version; runs at reservation. */
    migrate?(input: JsonValue$1, checkpoint: JsonValue$1, fromVersion: number): {
        input: I;
        checkpoint: S;
    };
    readonly hooks?: H;
};
/** Typed executable task definition. */
interface Task<I, S extends {
    phase: string;
}, R, H extends object> {
    readonly definition: TaskDefinition<I, S, R, H>;
}
/** Who owns a task: its conversation (a top-level task) or another task of the same conversation (a child task). */
type TaskOwnership = {
    readonly kind: "conversation";
} | {
    readonly kind: "task";
    readonly taskId: TaskId;
};
/**
 * How a waiting task treats the tasks it waits on (spec §5.5): `allSettled` resumes once every task in `on` is terminal,
 * `failFast` too but aborts the others once one fails, `any` once at least one is terminal.
 */
type JoinPolicy = "failFast" | "allSettled" | "any";
/**
 * Why parked work runs again, as the reservation that woke it recorded: `time` (the sleep's `until`, no signals listed),
 * `expired` (`until` came before any listed signal), `signal` (the key whose value woke it; read the value with
 * `readSignal()`), `tasks` (the terminal tasks of the wait's `on` at the reservation). Kept until the task commits another
 * checkpoint, parks, or ends.
 */
type WakeReason = {
    readonly reason: "time";
} | {
    readonly reason: "expired";
} | {
    readonly reason: "signal";
    readonly signal: string;
    readonly key: string;
} | {
    readonly reason: "tasks";
    readonly ended: readonly TaskId[];
};
/** Creation options for a durable task. */
type TaskOptions = {
    /** Omitted: inherit the creator's carrier. "root": start at the adapter root without a stored carrier. */
    readonly trace?: TelemetryCarrier | "root";
    /** Immutable creation-time links, attached to the spans of this task's first invocation. */
    readonly links?: readonly TelemetryCarrier[];
    /** Required: a task always names its owner (spec §5.5). */
    readonly ownership: TaskOwnership;
    /**
     * Default: the owner task's conversation, or the transaction's bound conversation; required for conversation-owned
     * tasks created by Session commits that are not bound to a conversation.
     */
    readonly conversationId?: ConversationId;
    /** Conversation-owned tasks only: excluded from ordinary idle waits, conversation aborts, and cascades. */
    readonly background?: boolean;
    /**
     * Its creator awaits it only in memory and does not resume after a restart, so it is pointless once the Harness that
     * created it is gone. When scheduling starts in a later Harness, the task, if still live, is abort-marked with reason
     * `restart`, and the mark cascades to its ordinary owned work, before any of it runs again.
     */
    readonly abandonOnRestart?: boolean;
};
/** Ownership selected explicitly whenever a conversation is created. */
type ConversationOwnership = {
    readonly kind: "ownerless";
} | {
    readonly kind: "task";
    readonly taskId: TaskId;
};
/** Immutable identity, history ancestry, and task ownership of a transcript scope. */
type ConversationRecord = {
    readonly id: ConversationId;
    /** Fork source and inclusive parent entry through which history is inherited. */
    readonly parent?: {
        readonly conversationId: ConversationId;
        readonly at: EntryId;
    };
    /** Creator edge used for attribution, subtree abort, and subtree idle waits. */
    readonly owner?: {
        readonly conversationId: ConversationId;
        readonly taskId: TaskId;
    };
};
/** An immutable override of one visible entry's contribution to model context. */
type ContextEdit = {
    /** Entry whose model messages are omitted or replaced. */
    readonly target: EntryId;
} & ({
    readonly action: "omit";
    readonly messages?: never;
} | {
    readonly action: "replace";
    /** Messages contributed instead of the target entry's model messages. */
    readonly messages: readonly Message[];
});
/** Immutable transcript event with separate model-facing and application-facing payloads. */
type EntryRecord = {
    readonly id: EntryId;
    readonly conversationId: ConversationId;
    /** Application-defined entry discriminator. */
    readonly kind: string;
    /** Messages contributed to model context; absent for display or bookkeeping entries. */
    readonly model?: readonly Message[];
    /** JSON payload consumed by views, extensions, or bookkeeping logic. */
    readonly data?: JsonValue$1;
    /** First entry in the active context selected by this entry. */
    readonly head?: EntryId;
    /** Context-only overrides of earlier visible entries. */
    readonly edits?: readonly ContextEdit[];
    /** Task that appended this entry, when it was produced by durable work. */
    readonly byTaskId?: TaskId;
};
/** Entry content supplied before the Session assigns identity and task attribution. */
type EntryDraft = Omit<EntryRecord, "id" | "conversationId" | "byTaskId" | "head"> & {
    /** `"self"` starts active context at the newly assigned entry ID. */
    readonly head?: EntryId | "self";
};
/** Entry whose `data` has type `D`; `never` means the kind carries no data. */
type TypedEntry<D extends JsonValue$1> = Omit<EntryRecord, "data"> & ([D] extends [never] ? {
    readonly data?: never;
} : {
    readonly data: D;
});
/** Entry content of a typed kind; the token supplies `kind`. */
type TypedEntryDraft<D extends JsonValue$1> = Omit<EntryDraft, "kind" | "data"> & ([D] extends [never] ? {
    readonly data?: never;
} : {
    readonly data: D;
});
/** Typed entry kind with a narrowing guard. */
interface Entry<D extends JsonValue$1 = never> {
    readonly kind: string;
    is(entry: EntryRecord | undefined): entry is TypedEntry<D>;
}
/** Identity fields shared by every durable submission state. */
type SubmissionRecordBase = {
    /** Adapter-owned context of the admission span; absent without propagation. */
    readonly trace?: TelemetryCarrier;
    readonly id: SubmissionId;
    readonly conversationId: ConversationId;
    /** Host-provided deduplication key, scoped to the conversation. */
    readonly requestId?: string;
    /** The task to deliver `SubmissionSettled` to under `key` when the submission settles. */
    readonly notify?: SubmissionNotify;
};
/** Where a settling submission delivers `SubmissionSettled`: a task, and the key it sleeps on. */
type SubmissionNotify = {
    readonly taskId: TaskId;
    readonly key: string;
};
/** Durable lifecycle of one admitted user input, passive entry write, or continue. */
type SubmissionRecord = (SubmissionRecordBase & {
    readonly type: "input";
} & ({
    /** Admitted but not yet represented in the transcript. */
    readonly status: "queued";
    readonly entry?: never;
    readonly answer?: never;
    readonly reason?: never;
    readonly detail?: never;
} | {
    /** Added to the transcript and owned by an active run. */
    readonly status: "placed";
    readonly entry: EntryId;
    readonly answer?: never;
    readonly reason?: never;
    readonly detail?: never;
} | {
    /** Successfully answered user input. */
    readonly status: "done";
    readonly entry: EntryId;
    readonly answer: EntryId;
    readonly reason?: never;
    readonly detail?: never;
} | {
    /** Terminal input that can no longer receive an answer. */
    readonly status: "unanswered";
    readonly entry?: EntryId;
    readonly answer?: never;
    readonly reason: string;
    readonly detail?: JsonValue$1;
})) | (SubmissionRecordBase & {
    readonly type: "write";
} & ({
    /** Admitted but not yet appended to the transcript. */
    readonly status: "queued";
    readonly entry?: never;
    readonly answer?: never;
    readonly reason?: never;
    readonly detail?: never;
} | {
    /** Successfully appended passive entry. */
    readonly status: "done";
    readonly entry: EntryId;
    readonly answer?: never;
    readonly reason?: never;
    readonly detail?: never;
} | {
    /** Terminal passive write that could not be placed. */
    readonly status: "unanswered";
    readonly entry?: never;
    readonly answer?: never;
    readonly reason: string;
    readonly detail?: JsonValue$1;
})) | (SubmissionRecordBase & {
    /** A run started without a user message; it places no entry and is never queued. */
    readonly type: "continue";
} & ({
    /** Owned by an active run. */
    readonly status: "placed";
    readonly entry?: never;
    readonly answer?: never;
    readonly reason?: never;
    readonly detail?: never;
} | {
    /** The run answered. */
    readonly status: "done";
    readonly entry?: never;
    readonly answer: EntryId;
    readonly reason?: never;
    readonly detail?: never;
} | {
    /** The run ended without an answer. */
    readonly status: "unanswered";
    readonly entry?: never;
    readonly answer?: never;
    readonly reason: string;
    readonly detail?: JsonValue$1;
}));
/** Terminal status staged for a submission; identity, type, and entry come from its current record. */
type SubmissionSettlement = {
    readonly status: "done";
    readonly answer: EntryId;
} | {
    readonly status: "unanswered";
    readonly reason: string;
    readonly detail?: JsonValue$1;
};
/** Submission fields supplied before the Session assigns an ID. */
type SubmissionCreate = SubmissionRecord extends infer Record ? Record extends SubmissionRecord ? Omit<Record, "id"> : never : never;
/** JSON-safe error snapshot persisted instead of a runtime `Error` object. */
type TaskOutcomeError = {
    readonly message: string;
    /** Optional structured diagnostic data for inspection or recovery. */
    readonly detail?: JsonValue$1;
};
/** Durable reason and optional result recorded when a task becomes terminal. */
type TaskOutcome<R> = {
    readonly status: "completed";
    readonly result: R;
    readonly error?: never;
    readonly reason?: never;
}
/** Expected task or domain failure explicitly committed by its implementation. */
 | {
    readonly status: "failed";
    readonly error: TaskOutcomeError;
    readonly result?: R;
    readonly reason?: never;
}
/** Explicit cancellation handled by the task's abort protocol. */
 | {
    readonly status: "aborted";
    readonly reason?: string;
    readonly result?: R;
    readonly error?: never;
}
/** Task that cannot resume because its definition or migration is unavailable. */
 | {
    readonly status: "orphaned";
    readonly reason: string;
    readonly result?: never;
    readonly error?: never;
}
/** Runtime-detected contract failure, such as an uncaught throw or no durable progress. */
 | {
    readonly status: "faulted";
    readonly error: TaskOutcomeError;
    readonly result?: never;
    readonly reason?: never;
};
/** Complete durable execution state of a task. */
type TaskState<S, R> = {
    /** Eligible for scheduling. */
    readonly status: "pending";
    /** Complete durable state from which execution resumes. */
    readonly checkpoint: S;
    /** Why the task woke from its last wait or sleep, kept while it runs at the checkpoint it woke at. */
    readonly wake?: WakeReason;
    readonly outcome?: never;
} | {
    /** Reserved by one in-memory task invocation. */
    readonly status: "running";
    /** Complete durable state from which execution resumes. */
    readonly checkpoint: S;
    /** Why the task woke from its last wait or sleep, kept while it runs at the checkpoint it woke at. */
    readonly wake?: WakeReason;
    readonly outcome?: never;
} | {
    /** Parked without an invocation until every task in `on` is terminal; then resumes at `checkpoint`. */
    readonly status: "waiting";
    readonly checkpoint: S;
    readonly on: readonly TaskId[];
    readonly policy: JoinPolicy;
    readonly outcome?: never;
} | {
    /**
     * Parked without an invocation until the Harness clock reaches `until`, in milliseconds on the
     * `HarnessOptions.now` clock, or one of `signals` holds a value no wake used, whichever comes first; then resumes
     * at `checkpoint`. Needs `until` or a non-empty `signals`. An abort mark does not wait for it.
     */
    readonly status: "sleeping";
    readonly checkpoint: S;
    readonly until?: number;
    readonly signals?: readonly SignalKey<unknown>[];
    readonly outcome?: never;
} | {
    /** Outcome decided; becomes terminal once no ordinary owned work below is live. Runs no more code. */
    readonly status: "completing";
    readonly checkpoint?: never;
    readonly outcome: TaskOutcome<R>;
} | {
    /** Permanently settled durable result receipt. */
    readonly status: "terminal";
    readonly checkpoint?: never;
    readonly outcome: TaskOutcome<R>;
};
/** Identity, definition, and scheduling fields shared by every task state. */
type TaskRecordBase<I, R> = {
    /** Adapter-owned context that created this task; phase invocations extract it as their parent. */
    readonly trace?: TelemetryCarrier;
    /** Immutable creation-time links for the task's first invocation. */
    readonly links?: readonly TelemetryCarrier[];
    readonly id: TaskId<R>;
    readonly conversationId: ConversationId;
    /** Registered task definition name. */
    readonly kind: string;
    /** Definition version used to migrate live input and checkpoints. */
    readonly version: number;
    /** Original task input retained while the task is live or terminal. */
    readonly input: I;
    /** Owning task of a child task; absent for a task its conversation owns. Immutable. */
    readonly owner?: TaskId;
    /** Whether this conversation-owned task is excluded from ordinary idle waits, conversation aborts, and cascades. */
    readonly background: boolean;
    /** Durable abort mark checked before run-mode progress is committed. */
    readonly abortRequested: boolean;
    /**
     * Why the mark was set when not by an abort request: `restart` for a task abandoned after a restart
     * (`TaskOptions.abandonOnRestart`) or below one. Such a task waits for its definition instead of becoming `orphaned`.
     * A later abort request clears it.
     */
    readonly abortReason?: "restart";
    /** Set from `TaskOptions.abandonOnRestart`. Immutable. */
    readonly abandonOnRestart?: true;
    /**
     * Wall-clock milliseconds of the first change to `running`, stamped by the Session. Kept through waits and recovery,
     * so the span to `endedAt` includes them. Absent before the task first runs, and on records written by earlier
     * versions.
     */
    readonly startedAt?: number;
    /** Wall-clock milliseconds of the change to `terminal`, stamped by the Session; absent while live. */
    readonly endedAt?: number;
    /**
     * How many times in a row a crash, eviction, or reset cut the task off while it ran, without the task changing its
     * state since; open counts them, and a close does not. At `HarnessSettings.restartLimit` the task ends (the built-in
     * tasks end themselves, visibly; the scheduler faults any other kind), and a generation reads it to charge an
     * interrupted model request as a failed attempt.
     */
    readonly restarts?: number;
};
/** Complete replacement record for one durable task state machine. */
type TaskRecord<I, S, R> = TaskRecordBase<I, R> & ({
    readonly state: Extract<TaskState<S, R>, {
        readonly status: "pending" | "running" | "waiting" | "sleeping";
    }>;
    /** Small first-writer-wins values retained while the task can run. */
    readonly memos?: Readonly<Record<string, JsonValue$1>>;
} | {
    readonly state: Extract<TaskState<S, R>, {
        readonly status: "completing" | "terminal";
    }>;
    readonly memos?: never;
});
/** Persisted lifecycle record for one create-to-retire document incarnation. */
type DocumentRecord = {
    /** Unique incarnation ID; never reused when the same logical document is recreated. */
    readonly id: DocumentId;
    /** Stable document definition kind. */
    readonly kind: string;
    /** Family member key; absent for singleton documents. */
    readonly key?: string;
    /** Commit that created the incarnation, stamped by storage. */
    readonly createdAt: Seq;
    /** Commit that retired the incarnation; absent while it is current. */
    readonly retiredAt?: Seq;
} & ({
    readonly scope: {
        readonly kind: "session";
    };
    readonly history?: never;
    readonly fork?: never;
} | ({
    readonly scope: {
        readonly kind: "conversation";
        readonly conversationId: ConversationId;
    };
} & ({
    /** Retain only current state. */
    readonly history: "latest";
    /** Initialize a fork from current source state or the definition's initial value. */
    readonly fork: "current" | "initial";
} | {
    /** Retain history needed for as-of reads. */
    readonly history: "rewindable";
    /** Initialize a fork at its cutoff, from current state, or from the initial value. */
    readonly fork: "asOf" | "current" | "initial";
})) | {
    readonly scope: {
        readonly kind: "task";
        readonly taskId: TaskId;
    };
    readonly history?: never;
    readonly fork?: never;
});
/** Fields supplied when storage creates and stamps a new `DocumentRecord`. */
type DocumentCreate = DocumentRecord extends infer Record ? Record extends DocumentRecord ? Omit<Record, "createdAt" | "retiredAt"> : never : never;
/** One ordered scan result and its optional continuation state. */
type Page<T, C> = {
    readonly items: readonly T[];
    readonly next?: C;
};
/**
 * Backend-owned JSON continuation state that callers only round-trip to the same scan. It carries the scan's order: a
 * scan given a cursor continues in that order, and rejects a different `order` in its query.
 */
type Cursor = Readonly<Record<string, JsonValue$1>>;
/** ID order of a scan: `ascending` is oldest first, `descending` newest first. */
type ScanOrder = "ascending" | "descending";
/** Optional filters for an ordered conversation scan. */
type ConversationQuery = {
    readonly ownerConversationId?: ConversationId;
    readonly ownerTaskId?: TaskId;
    /** Default `ascending`; with a cursor, the cursor's order. */
    readonly order?: ScanOrder;
};
/** Inclusive ID bounds for a scan of one conversation's fork-aware history. */
type EntryQuery = {
    readonly conversationId: ConversationId;
    /** Oldest entry ID that may be returned. */
    readonly minEntryId?: EntryId;
    /** Newest entry ID that may be returned. */
    readonly maxEntryId?: EntryId;
    /** Default `descending`; with a cursor, the cursor's order. */
    readonly order?: ScanOrder;
};
/** Optional filters for an ordered scan of durable task records. */
type TaskQuery = {
    readonly conversationId?: ConversationId;
    readonly kind?: string;
    readonly status?: TaskState<JsonValue$1, JsonValue$1>["status"];
    readonly abortRequested?: boolean;
    readonly background?: boolean;
    /** Default `ascending`; with a cursor, the cursor's order. */
    readonly order?: ScanOrder;
};
/** Optional filters for an ordered scan of submission records. */
type SubmissionQuery = {
    readonly conversationId?: ConversationId;
    readonly status?: SubmissionRecord["status"];
    /** Default `ascending`; with a cursor, the cursor's order. */
    readonly order?: ScanOrder;
};
/** Current state or one historical commit sequence used for document membership and content reads. */
type DocumentPoint = Seq | "current";
/** Exact logical identity of a singleton or one keyed family member. */
type DocumentAddress = {
    readonly kind: string;
    readonly scope: DocumentRecord["scope"];
    /** Absent selects the singleton; present selects one family member. */
    readonly key?: string;
};
/** Ordered scan of document incarnations alive in one exact scope at one point. */
type DocumentQuery = {
    readonly scope: DocumentRecord["scope"];
    readonly at: DocumentPoint;
    readonly kind?: string;
};
/** Complete checkpoint or Chord operation batch selected by the owning Session. */
type DocumentContent = {
    readonly version: number;
    readonly kind: "base";
    readonly value: JsonObject;
} | {
    readonly version: number;
    readonly kind: "delta";
    readonly ops: readonly Op[];
};
/** Exact persisted source selected for a definition-free document copy. */
type DocumentCopySource = {
    readonly id: DocumentId;
    readonly at: DocumentPoint;
};
/** Detached materialized value and stored definition version at a selected point. */
type StoredDocument = {
    readonly record: DocumentRecord;
    readonly version: number;
    readonly value: JsonObject;
    /** Deltas replayed after the selected base to materialize `value`. */
    readonly deltasSinceBase: number;
};
/** One record or document mutation in an atomic storage commit. */
type StorageWrite = {
    readonly type: "conversation";
    readonly value: ConversationRecord;
} | {
    readonly type: "entry";
    readonly value: EntryRecord;
} | {
    readonly type: "task";
    readonly value: TaskRecord<JsonValue$1, JsonValue$1, JsonValue$1>;
} | {
    readonly type: "submission";
    readonly value: SubmissionRecord;
} | {
    readonly type: "document.create";
    readonly record: DocumentCreate;
    readonly content: Extract<DocumentContent, {
        readonly kind: "base";
    }>;
} | {
    readonly type: "document.copy";
    readonly record: DocumentCreate;
    readonly source: DocumentCopySource;
} | {
    readonly type: "document.change";
    readonly id: DocumentId;
    readonly content: DocumentContent;
} | {
    readonly type: "document.retire";
    readonly id: DocumentId;
};
/**
 * Committed change of one document incarnation: `type: "document"` with `kind: "change"` (a creation or an update) or
 * `kind: "retire"` (this commit retired the incarnation), or a `document.copy`.
 */
type DocumentCommitChange = {
    readonly type: "document";
    readonly kind: "change";
    readonly record: DocumentRecord;
    /** Conversation owning the document; task documents derive it from their task record. Undefined only for Session documents. */
    readonly conversationId: ConversationId | undefined;
    /** Definition version of `value`. */
    readonly version: number;
    /** Exact adopted immutable revision. */
    readonly value: JsonObject;
    /** Exact adopted operations for an ordinary update; empty for creation. */
    readonly ops: readonly Op[];
} | {
    readonly type: "document";
    readonly kind: "retire";
    readonly record: DocumentRecord;
    /** Conversation owning the document; task documents derive it from their task record. Undefined only for Session documents. */
    readonly conversationId: ConversationId | undefined;
} | {
    /** Definition-free child initialization; consumers hydrate through watch acquisition. */
    readonly type: "document.copy";
    readonly record: DocumentRecord;
    readonly conversationId: ConversationId;
    readonly source: DocumentCopySource;
};
/** Complete table record committed without another publication copy. */
type TableCommitChange = Extract<StorageWrite, {
    readonly type: "conversation" | "entry" | "task" | "submission";
}>;
type CommitChange = TableCommitChange | DocumentCommitChange;
/**
 * Every immutable change one Session storage transaction stored, with its `seq`. Change order is unspecified. A commit
 * held in memory (`CommitPersistence`) is published once it is stored: by the next commit that reads or writes its
 * document, alone (`seq` of its own), or with that commit, whose document change then carries the held operations
 * followed by its own.
 */
type CommitPublication = {
    readonly seq: Seq;
    readonly changes: readonly CommitChange[];
};
/**
 * Transaction surface of one Session commit callback.
 * Table reads and creation results are trusted immutable values and may be shared with internal commit state; the
 * Session may freeze them (its caches and context ranges keep them), so mutating one can throw.
 */
interface Tx {
    conversation(id: ConversationId): Promise<ConversationRecord | undefined>;
    entry(id: EntryId): Promise<EntryRecord | undefined>;
    /** Undefined when the entry is absent or has another kind. */
    entry<D extends JsonValue$1>(token: Entry<D>, id: EntryId): Promise<TypedEntry<D> | undefined>;
    task(id: TaskId): Promise<TaskRecord<JsonValue$1, JsonValue$1, JsonValue$1> | undefined>;
    scanConversations(query: ConversationQuery, limit: number, cursor?: Cursor): Promise<Page<ConversationRecord, Cursor>>;
    scanEntries(query: EntryQuery, limit: number, cursor?: Cursor): Promise<Page<EntryRecord, Cursor>>;
    /** Newest visible entry of the conversation that carries a `head`. */
    latestHeadMarker(conversationId: ConversationId): Promise<(EntryRecord & {
        readonly head: EntryId;
    }) | undefined>;
    /** ID of the newest entry visible from the conversation; `undefined` when it has none. */
    latestEntryId(conversationId: ConversationId): Promise<EntryId | undefined>;
    scanTasks(query: TaskQuery, limit: number, cursor?: Cursor): Promise<Page<TaskRecord<JsonValue$1, JsonValue$1, JsonValue$1>, Cursor>>;
    /** Committed submission record, such as one of `pi.live.run.inputs`; a placed input's `entry` is its transcript entry. */
    submission(id: SubmissionId): Promise<SubmissionRecord | undefined>;
    /** Committed submission with a conversation-scoped request ID. */
    submissionByRequest(conversationId: ConversationId, requestId: string): Promise<SubmissionRecord | undefined>;
    /** Create a conversation with explicitly selected ownership. */
    createConversation(options: {
        readonly ownership: ConversationOwnership;
    }): Promise<ConversationRecord>;
    /** Create a history fork at one concrete visible entry with explicitly selected ownership. */
    forkConversation(parentConversationId: ConversationId, at: EntryId, options: {
        readonly ownership: ConversationOwnership;
    }): Promise<ConversationRecord>;
    /** Returned records are Session-owned immutable values and may be shared with commit listeners. */
    appendEntry(conversationId: ConversationId, value: EntryDraft): Promise<EntryRecord>;
    /** The token supplies `kind` and types `data`. */
    appendEntry<D extends JsonValue$1>(token: Entry<D>, conversationId: ConversationId, value: TypedEntryDraft<NoInfer<D>>): Promise<TypedEntry<D>>;
    createTask<I, S extends {
        phase: string;
    }, R, H extends object>(task: Task<I, S, R, H>, input: I, options: TaskOptions): Promise<TaskId<R>>;
    /**
     * Create a raw submission record with a fresh ID. No admission rules apply: no busy check, no inbox queueing, no
     * placement. Use `Conversation.submit()` or a conversation handle unless the caller implements admission itself.
     */
    createSubmission(create: SubmissionCreate): Promise<SubmissionRecord>;
    /**
     * Settle a queued or placed submission; only a placed input or continue can be answered, and a settled submission stays
     * unchanged. Resolved against this transaction's latest record of the submission, so it works after table writes.
     * Run tasks settle the inputs they answer.
     */
    settleSubmission(id: SubmissionId, settlement: SubmissionSettlement): void;
    /**
     * Place a queued submission at `entry`: an input becomes `placed`, a write `done`. Resolved like
     * `settleSubmission()`. Inbox boundaries place the submissions they select.
     */
    placeSubmission(id: SubmissionId, entry: EntryId): void;
    /**
     * Deliver `value` to task `taskId` under `key`: stored in the task until a sleep on the key wakes on it, also when the
     * task does not sleep on it yet. Reads the task, so it throws `ReadAfterWrite` after the commit's first table write;
     * the result is provisional until the commit is stored. Checks nothing about the caller.
     */
    signal<T>(taskId: TaskId, token: SignalToken<T>, key: string, value: T): Promise<SignalResult>;
    doc<T extends JsonObject>(token: SessionDocToken<T>): Promise<Draft<T>>;
    doc<T extends JsonObject>(token: ConversationDocToken<T>, conversationId: ConversationId): Promise<Draft<T>>;
    doc<T extends JsonObject>(token: TaskDocToken<T>, taskId: TaskId): Promise<Draft<T>>;
    doc<T extends JsonObject, I extends JsonValue$1>(token: SessionDocFamilyToken<T, I>, key: string, seed: I): Promise<Draft<T>>;
    doc<T extends JsonObject, I extends JsonValue$1>(token: ConversationDocFamilyToken<T, I>, conversationId: ConversationId, key: string, seed: I): Promise<Draft<T>>;
    doc<T extends JsonObject, I extends JsonValue$1>(token: TaskDocFamilyToken<T, I>, taskId: TaskId, key: string, seed: I): Promise<Draft<T>>;
    retireDoc<T extends JsonObject>(token: SessionDocToken<T>): Promise<void>;
    retireDoc<T extends JsonObject>(token: ConversationDocToken<T>, conversationId: ConversationId): Promise<void>;
    retireDoc<T extends JsonObject>(token: TaskDocToken<T>, taskId: TaskId): Promise<void>;
    retireDoc<T extends JsonObject, I extends JsonValue$1>(token: SessionDocFamilyToken<T, I>, key: string): Promise<void>;
    retireDoc<T extends JsonObject, I extends JsonValue$1>(token: ConversationDocFamilyToken<T, I>, conversationId: ConversationId, key: string): Promise<void>;
    retireDoc<T extends JsonObject, I extends JsonValue$1>(token: TaskDocFamilyToken<T, I>, taskId: TaskId, key: string): Promise<void>;
}
/**
 * Watch of one document address (kind, scope, and key), from the incarnation found at acquisition on. A retirement is a
 * call with `retired` set, the last value the watch was given and no ops (a change made in the retiring commit itself
 * is not shown: that commit publishes the retirement only); the watch goes on, and a document created at the address
 * later arrives as `[["r", value]]`, folded with what is pending. It ends `ended` when its scope's owner ends: a task
 * document's watch once the retirement call of the commit that makes its task terminal returned, every watch at Session
 * close (a pending retirement dropped); `failed` with the error that failed the Session.
 */
type DocumentWatch<T extends JsonObject> = WatchHandle<Readonly<T>>;
/**
 * A synchronous observer of committed Durable state, for adapters such as a Chord source (`observeDoc()`,
 * `Harness.observeConversation()`, `Harness.observeTaskGraph()`), with the shapes of Chord's watch: `advance` gets a
 * `WatchCall`, `end` a `WatchEnd`. `advance` gets every change, unfolded, as memory adopts it: for a stored commit at its
 * publication once Storage stored it, for a deferred one before it is stored. A view or the graph gets at most one call
 * per commit, a document observer one per change at its address (two for a commit that retires and recreates it); the
 * task graph also advances outside any commit's publication, on the Session line, when a registry change or a failed
 * migration changes a
 * `blocked` reason. Durable's failures are final, so every call is a `value` call; a failure ends the observer. Calls
 * may come before the attaching promise resolves; their ops apply from `Observation.value`. `advance` must only record
 * the call, synchronously and quickly, never await, call the Session, or throw. A throw is reported as
 * `listener_error`, detaches the observer, and ends it `listener_error` with the error. `end` is called once: `ended`
 * when the observed scope's owner ends (a task document's task, after its retirement change, inside that commit's
 * `adopt`), `failed` with "session closed" when the Session closes (an adapter follows the next Session) or with the
 * error that failed the Session; never after `detach()`.
 */
type Observer<T> = {
    advance(call: WatchCall<T>, context: Context$1): void;
    end(end: WatchEnd): void;
};
/**
 * A synchronous observer of stored commits (`Session.observeCommits()`): `advance` gets each `CommitPublication`, `end`
 * the Session's close (`failed` with "session closed", or with the error that failed the Session).
 */
type CommitObserver = {
    advance(publication: CommitPublication, context: Context$1): void;
    end(end: WatchEnd): void;
};
/** An attached `CommitObserver`: how to detach it. Idempotent: no `advance` or `end` follows it. */
type CommitObservation = {
    detach(): void;
};
/** An attached `Observer`: the value at attachment, which every later `advance` starts from, and how to detach it. */
type Observation<T> = {
    readonly value: T;
    /** Idempotent: no `advance` or `end` follows it, not even for the rest of a commit underway. */
    detach(): void;
};
/** Committed document reads. */
type DocumentReader = Pick<Session, "snapshot" | "snapshotAsOf">;
/** Non-creating document watch acquisition shared by Session and later invocation APIs. */
interface DocumentObserver {
    watchDoc<T extends JsonObject>(token: SessionDocToken<T>, context: Context$1): Promise<DocumentWatch<T> | undefined>;
    watchDoc<T extends JsonObject>(token: ConversationDocToken<T>, conversationId: ConversationId, context: Context$1): Promise<DocumentWatch<T> | undefined>;
    watchDoc<T extends JsonObject>(token: TaskDocToken<T>, taskId: TaskId, context: Context$1): Promise<DocumentWatch<T> | undefined>;
    watchDoc<T extends JsonObject, I extends JsonValue$1>(token: SessionDocFamilyToken<T, I>, key: string, context: Context$1): Promise<DocumentWatch<T> | undefined>;
    watchDoc<T extends JsonObject, I extends JsonValue$1>(token: ConversationDocFamilyToken<T, I>, conversationId: ConversationId, key: string, context: Context$1): Promise<DocumentWatch<T> | undefined>;
    watchDoc<T extends JsonObject, I extends JsonValue$1>(token: TaskDocFamilyToken<T, I>, taskId: TaskId, key: string, context: Context$1): Promise<DocumentWatch<T> | undefined>;
}
/** Why a Session ended, by `kind`: `close()`, or a failed Storage call, whose error it carries. */
type SessionEnd = {
    readonly kind: "closed";
} | {
    readonly kind: "failed";
    readonly error: unknown;
};
/**
 * When a commit reaches Storage. `immediate`, the default: before `commit()` resolves. `deferred`: when every write of
 * the commit changes an existing conversation document with `history: "latest"` and `fork: "initial"` (no creation,
 * migration, or retirement), the Session adopts it in memory, shows it to watches and views, and resolves, but stores it
 * later: with the next commit that reads (`tx.doc()`) or writes that document, before the document leaves memory or
 * retires, at `close()`, and at the latest about `withinMs` after the commit (default `settings.progress.persistWithinMs`,
 * 1,000 ms; `Infinity` waits for one of the others). A commit that writes anything else is immediate. A crash loses what
 * is held, so only state whose loss is acceptable, such as streamed progress, should be deferred, and nothing durable may
 * depend on it without reading it in a commit.
 */
type CommitPersistence = {
    readonly kind: "immediate";
} | {
    readonly kind: "deferred";
    readonly withinMs?: number;
};
/** Options of one Session commit. */
type CommitOptions = {
    readonly persistence?: CommitPersistence;
};
/** Owner of one mutation line, its records, and its tracked documents. */
interface Session extends DocumentObserver {
    /**
     * Run one atomic transaction on the Session mutation line. Inside the callback read only through `tx`: `snapshot()`, `watchDoc()`, `getTask()`, and the other Session and runtime reads may queue on the line the callback holds, and then never resolve.
     * `options.persistence` may defer storing it (`CommitPersistence`). The callback may run while an earlier commit is
     * being stored: at its first read or write of what an unpublished commit wrote, it waits until that commit is stored
     * and published; code before that runs early, so act on what it computes only once the commit resolves. Resolves
     * once the commit is stored and published, after every earlier commit's outcome.
     */
    commit<T>(change: (tx: Tx) => T | Promise<T>, context: Context$1, options?: CommitOptions): Promise<T>;
    /** Seal admission, settle admitted commits, then close storage. */
    close(context: Context$1): Promise<void>;
    /**
     * Settles once the Session has closed, Storage included: after `close()`, or after the first failed Storage call,
     * which closes the Session itself. A failed Session is reopened from Storage; nothing else is left to clean up.
     */
    readonly closed: Promise<SessionEnd>;
    /**
     * Attach a synchronous `Observer` to one document address, atomically on the Session line, as `watchDoc()` acquires
     * a watch: the observation's value includes every commit before it, and `advance` gets every later one, retirements
     * and later incarnations included. `undefined` when the address is absent. `context` governs only the attachment:
     * cancelled while attaching, the promise rejects and nothing stays attached.
     */
    observeDoc<T extends JsonObject>(token: SessionDocToken<T>, observer: Observer<Readonly<T>>, context: Context$1): Promise<Observation<Readonly<T>> | undefined>;
    observeDoc<T extends JsonObject>(token: ConversationDocToken<T>, conversationId: ConversationId, observer: Observer<Readonly<T>>, context: Context$1): Promise<Observation<Readonly<T>> | undefined>;
    observeDoc<T extends JsonObject>(token: TaskDocToken<T>, taskId: TaskId, observer: Observer<Readonly<T>>, context: Context$1): Promise<Observation<Readonly<T>> | undefined>;
    observeDoc<T extends JsonObject, I extends JsonValue$1>(token: SessionDocFamilyToken<T, I>, key: string, observer: Observer<Readonly<T>>, context: Context$1): Promise<Observation<Readonly<T>> | undefined>;
    observeDoc<T extends JsonObject, I extends JsonValue$1>(token: ConversationDocFamilyToken<T, I>, conversationId: ConversationId, key: string, observer: Observer<Readonly<T>>, context: Context$1): Promise<Observation<Readonly<T>> | undefined>;
    observeDoc<T extends JsonObject, I extends JsonValue$1>(token: TaskDocFamilyToken<T, I>, taskId: TaskId, key: string, observer: Observer<Readonly<T>>, context: Context$1): Promise<Observation<Readonly<T>> | undefined>;
    /**
     * Observe stored commits, each with exactly what it stored, except that a document the commit retires is published
     * as its retirement only; a commit held in memory is published when it is stored (`CommitPublication`). Commits are
     * published in line order once Storage stored them, a macrotask apart; a publication queues one dispatch, which runs
     * a microtask later, before every wait the commit resolves and every abort it queues, and calls the observers
     * attached by then; a commit published while none was attached has no dispatch. There is no order relative to watch listeners. `advance` runs synchronously and must not block or
     * call Session APIs; a throw is reported as `listener_error`, detaches the observer, and ends it `listener_error`.
     * `end` is called once, when the Session closes (`ended`, after its last publication) or fails (`failed`), never
     * after `detach()`. Attaches synchronously; the observation has no `value`: commits are events, not a state, and the
     * Session does not know Storage's newest `seq` before its own first commit.
     */
    observeCommits(observer: CommitObserver): CommitObservation;
    /**
     * Observe close synchronously when it begins, also when a failed Storage call closes the Session. The listener must
     * not block or call Session APIs.
     */
    subscribeClose(listener: () => void): () => void;
    snapshot<T extends JsonObject>(token: SessionDocToken<T>, context: Context$1): Promise<Readonly<T> | undefined>;
    snapshot<T extends JsonObject>(token: ConversationDocToken<T>, conversationId: ConversationId, context: Context$1): Promise<Readonly<T> | undefined>;
    snapshot<T extends JsonObject>(token: TaskDocToken<T>, taskId: TaskId, context: Context$1): Promise<Readonly<T> | undefined>;
    snapshot<T extends JsonObject, I extends JsonValue$1>(token: SessionDocFamilyToken<T, I>, key: string, context: Context$1): Promise<Readonly<T> | undefined>;
    snapshot<T extends JsonObject, I extends JsonValue$1>(token: ConversationDocFamilyToken<T, I>, conversationId: ConversationId, key: string, context: Context$1): Promise<Readonly<T> | undefined>;
    snapshot<T extends JsonObject, I extends JsonValue$1>(token: TaskDocFamilyToken<T, I>, taskId: TaskId, key: string, context: Context$1): Promise<Readonly<T> | undefined>;
    snapshotAsOf<T extends JsonObject>(token: RewindableConversationDocToken<T>, conversationId: ConversationId, at: EntryId, context: Context$1): Promise<Readonly<T> | undefined>;
    snapshotAsOf<T extends JsonObject, I extends JsonValue$1>(token: RewindableConversationDocFamilyToken<T, I>, conversationId: ConversationId, key: string, at: EntryId, context: Context$1): Promise<Readonly<T> | undefined>;
}
/**
 * What `Storage.commit()` stored: the number of durable batches (`stored`: every one), and, when one was refused
 * (`refused`), why.
 */
type CommitResult = {
    readonly kind: "stored";
    readonly stored: number;
} | {
    readonly kind: "refused";
    readonly stored: number;
    readonly refused: unknown;
};
/**
 * Atomic persistence boundary for Session records.
 *
 * Storage trusts the owning Session to supply semantically valid records, references,
 * ancestry, and transitions. Implementations enforce atomicity, global ID ownership,
 * immutable conversation/entry creation, document record consistency, and detached values;
 * Session serializes commits.
 *
 * An error a method throws is final: it fails the Session, which nothing retries, so retry transient failures inside
 * the method. Two errors of a read fail only that read: a `StorageRequestError` for an invalid request (an unknown
 * conversation, a foreign or malformed cursor, history a document does not keep), which must have no durable effect, and a
 * rejection because its caller's context was aborted. Any error from `commit()` or `mintId()` is fatal.
 */
interface Storage {
    /**
     * Persist `batches` in order, each as one ordinary atomic commit with its own seq, checked against the state the
     * earlier ones left, in as few round trips as the backend can. Every batch has at least one write: a commit without
     * writes never reaches Storage, so the Session never sends an empty batch. Stops at the first batch Durable's own checks refuse
     * (global IDs, document actions, copy resolution): the batches before it are durable, it and the ones after are not.
     * Calls `receive(index, seq)` once per durable batch, in order, synchronously, after all of them are durable and
     * before the next commit starts. Resolves with the number of durable batches and the refusal, if any. Rejects for an
     * unknown outcome (connection lost, statement or commit failed); `receive` calls made before the rejection still
     * stand. `receive` is a durability receipt, not publication: the Session publishes later. Once it resolved, later
     * reads through this storage observe the stored batches.
     */
    commit(batches: readonly (readonly StorageWrite[])[], receive: (index: number, seq: Seq) => void, context: Context$1): Promise<CommitResult>;
    /**
     * Optional. Run `publish`, the Session's publication of one stored or held commit (its cache write-through,
     * adoption, and observers), inside this storage's own scope, such as a store's attached host batch, so what the
     * publication marks lands together. Call `publish` exactly once, now or soon after; the Session publishes the next
     * commit only once it ran. Without it, the Session publishes directly.
     */
    publishing?(publish: () => void, context: Context$1): void;
    /**
     * Return a fresh branded candidate from the Session-global numeric ID namespace, greater than every ID minted since
     * this storage was opened and every ID stored, also across reopen: scans order by ID as creation order, and the
     * Harness relies on it.
     */
    mintId<I extends Id<string>>(): Promise<I>;
    /** Look up one conversation by exact ID. */
    conversation(id: ConversationId, context: Context$1): Promise<ConversationRecord | undefined>;
    /** Scan conversations in `query.order` (default ascending) by ID. */
    scanConversations(query: ConversationQuery, limit: number, cursor: Cursor | undefined, context: Context$1): Promise<Page<ConversationRecord, Cursor>>;
    /** Look up one global entry and the sequence of the commit that persisted it. */
    entry(id: EntryId, context: Context$1): Promise<{
        readonly entry: EntryRecord;
        readonly commitSeq: Seq;
    } | undefined>;
    /** Look up one entry only when it is visible through the requested conversation's ancestry. */
    entry(conversationId: ConversationId, id: EntryId, context: Context$1): Promise<{
        readonly entry: EntryRecord;
        readonly commitSeq: Seq;
    } | undefined>;
    /**
     * Return the newest visible entry with a `head` at or below the optional inclusive cutoff.
     * The returned entry is the marker; its `head` value is the range's actual lower bound.
     */
    findLatestHeadMarker(conversationId: ConversationId, atOrBeforeEntryId: EntryId | undefined, context: Context$1): Promise<(EntryRecord & {
        readonly head: EntryId;
    }) | undefined>;
    /** Scan the inclusive visible range in `query.order` (default descending), returning at most `limit` entries. */
    scanEntries(query: EntryQuery, limit: number, cursor: Cursor | undefined, context: Context$1): Promise<Page<EntryRecord, Cursor>>;
    /** Look up the latest complete record for one task. */
    task(id: TaskId, context: Context$1): Promise<TaskRecord<JsonValue$1, JsonValue$1, JsonValue$1> | undefined>;
    /** Scan task records matching every supplied filter in `query.order` (default ascending) by ID. */
    scanTasks(query: TaskQuery, limit: number, cursor: Cursor | undefined, context: Context$1): Promise<Page<TaskRecord<JsonValue$1, JsonValue$1, JsonValue$1>, Cursor>>;
    /** Look up the latest complete record for one admitted submission. */
    submission(id: SubmissionId, context: Context$1): Promise<SubmissionRecord | undefined>;
    /** Scan submissions matching every supplied filter in `query.order` (default ascending) by ID. */
    scanSubmissions(query: SubmissionQuery, limit: number, cursor: Cursor | undefined, context: Context$1): Promise<Page<SubmissionRecord, Cursor>>;
    /** Find a submission by its conversation-scoped host deduplication key. */
    submissionByRequest(conversationId: ConversationId, requestId: string, context: Context$1): Promise<SubmissionRecord | undefined>;
    /** Resolve the incarnation occupying one exact logical address at the selected point. */
    findDocument(address: DocumentAddress, at: DocumentPoint, context: Context$1): Promise<DocumentRecord | undefined>;
    /** Materialize one specific incarnation by ID at the selected point without following a replacement at its address. */
    document(id: DocumentId, at: DocumentPoint, context: Context$1): Promise<StoredDocument | undefined>;
    /** Scan incarnations alive in one exact scope at the selected point. */
    scanDocuments(query: DocumentQuery, limit: number, cursor: Cursor | undefined, context: Context$1): Promise<Page<DocumentRecord, Cursor>>;
    /** Release backend resources; all later operations must reject. */
    close(context: Context$1): Promise<void>;
}

/** Provider result with any stop reason: `model` is `[AssistantMessage]`. Written by generation. */
declare const AssistantEntry: Entry<never>;

/** Identity function that types an extension. */
declare function defineExtension<Tool extends ToolRegistration = ToolRegistration>(extension: Extension<Tool>): Extension<Tool>;
/** Identity function that types a tool: `args` from `parameters`, details from what it reports, `C` its park checkpoint. */
declare function defineTool<TParameters extends object, TDetails extends JsonValue$1 = JsonValue$1, C extends JsonValue$1 = JsonValue$1>(tool: ToolRegistration<TParameters, TDetails, C>): ToolRegistration<TParameters, TDetails, C>;
/** Hook handlers for tasks with `task`'s name. */
declare function hook<K extends AnyTask>(task: K, handlers: Partial<HooksOf<K>>): HookRegistration;

/**
 * A model-issued call's result is its transcript entry; a nested call's result is in its caller's
 * `NestedCallDoc`, so the receipt stays small and the result retires with the caller. A version 1 task that was
 * already holding its outcome as `completing` when the Harness upgraded finishes with a version 1 result,
 * `{ entryId, control? }` without `kind`; treat a result without `kind` as a model-issued call's.
 */
type ToolTaskResult = {
    kind: "model";
    entryId: EntryId;
    control?: ToolControl;
} | {
    kind: "nested";
};

type GenerationInput = Record<string, never>;
type GenerationCheckpoint = {
    phase: "prepare";
    attempt: number;
    /** The blocking compaction this generation waited for; it starts no other compaction (spec §8.3). */
    compacted?: TaskId<CompactionResult>;
    /** Error text of the overflow that started `compacted`; checked once when `prepare` resumes. */
    overflow?: string;
    /** Set when the blocking threshold started `compacted`; its outcome is checked once when `prepare` resumes. */
    threshold?: true;
} | {
    phase: "request";
    attempt: number;
    compacted?: TaskId<CompactionResult>;
    model: ModelRef;
    thinkingLevel: ModelThinkingLevel;
    /** The settings' request options when preparation committed; a resend after recovery uses them unchanged. */
    streamOptions: ConversationStreamOptions;
    /** Newest entry included in the request. */
    cutoff: EntryId;
} | {
    phase: "retry";
    attempt: number;
    compacted?: TaskId<CompactionResult>;
    until: number;
    /**
     * The deferred response a poll was fetching when the host died: the next attempt polls it again instead of
     * sending another request, so the provider's job is neither lost nor paid twice. Absent otherwise.
     */
    poll?: {
        model: ModelRef;
        thinkingLevel?: ModelThinkingLevel;
        cutoff: EntryId;
        handle: DeferredHandle;
    };
} | {
    phase: "poll";
    attempt: number;
    compacted?: TaskId<CompactionResult>;
    model: ModelRef;
    /** Absent in checkpoints of earlier versions. */
    thinkingLevel?: ModelThinkingLevel;
    cutoff: EntryId;
    handle: DeferredHandle;
    pollAt: number;
} | {
    /** Waiting on the round's tool tasks, which the generation owns (spec §8.5). */
    phase: "tools";
    /** The tool-calling answer. */
    assistant: EntryId;
    /** Tool tasks created so far, in call order; grows by one per started call of a sequential round. */
    tools: TaskId<ToolTaskResult>[];
    /** Calls of a sequential round not started yet, in call order. */
    pending: string[];
} | {
    /**
     * The run answered: its answer is committed and its inputs settled, and it keeps `pi.live.run` while `afterRun`
     * hooks are asked for tasks (spec §8.3). A crash here asks them again: nothing was created yet.
     */
    phase: "finish";
    run: RunSummary;
} | {
    /** Waiting on the tasks `afterRun` hooks asked for, which the generation owns; then the run ends. */
    phase: "drain";
    answer: EntryId;
    tasks: TaskId[];
} | {
    /**
     * The round is complete and waits on the tasks `afterTools` hooks asked for, which the generation owns; then it
     * ends as the `tools` phase ends it (spec suspendable §6). A crash before they exist asks the hooks again.
     */
    phase: "afterTools";
    assistant: EntryId;
    tools: TaskId<ToolTaskResult>[];
    tasks: TaskId[];
} | {
    /**
     * The answer is appended, and the run's inputs stay open while the tasks an `onYield` hook asked for, which the
     * generation owns, decide whether it stands (`LiveRun.yield`).
     */
    phase: "yield";
    answer: EntryId;
    tasks: TaskId[];
};
type GenerationResult = {
    entryId: EntryId;
};
/**
 * Built-in generation task: prepares the positional system prompt and tool loadout, requests or polls the model,
 * retries, and classifies the response. The run's inputs live in `pi.live.run`.
 */
declare const GenerationTask: Task<GenerationInput, GenerationCheckpoint, GenerationResult, GenerationHooks>;

/** Durable agent harness over one Session. */
type Harness = Harness$1;
declare const Harness: {
    /** Open a Harness over storage. The registry may keep changing while the Harness runs. */
    open<Tool extends ToolRegistration>(storage: Storage, options: HarnessOptions<Tool>, context: Context$1): Promise<Harness>;
};

/** Create an application-owned registry holding only the built-in tasks. */
declare function createRegistry<Tool extends ToolRegistration = ToolRegistration>(): Registry<Tool>;

/** Values supported by the portable SQLite drivers. */
type SqliteValue = null | number | bigint | string | Uint8Array;
/**
 * Asynchronous SQL operations shared by a database and its transaction handles.
 *
 * `exec` runs SQL text without bindings and may contain several statements. `run`, `get`, and `all`
 * execute one statement with positional bindings. `runCounted` runs one like `run` and resolves with the rows it
 * inserted, updated or deleted, as SQLite's `changes()` counts them (index writes and rows changed by triggers do not
 * count); it may cost a statement more than `run`, so callers that need no count use `run`. Adapters may cache
 * prepared statements by SQL text, so callers pass values as bindings instead of interpolating them.
 */
interface SqliteExecutor {
    exec(sql: string): Promise<void>;
    run(sql: string, ...params: SqliteValue[]): Promise<void>;
    runCounted(sql: string, ...params: SqliteValue[]): Promise<number>;
    get<T extends object>(sql: string, ...params: SqliteValue[]): Promise<T | undefined>;
    all<T extends object>(sql: string, ...params: SqliteValue[]): Promise<T[]>;
}
/**
 * Minimal portable SQLite database facade.
 *
 * All operations are asynchronous so adapters may execute outside the caller's runtime.
 *
 * `transaction` passes the callback a transaction handle. All work in the transaction
 * must use that handle; the handle is invalid after the callback settles. Adapters must
 * queue unrelated operations and other transactions until the transaction finishes. The
 * returned promise settles after commit or rollback. Calling the database itself (including
 * `transaction` or `close`) from inside a callback therefore waits for that transaction and
 * never settles.
 *
 * When the callback rejects, the adapter must roll the transaction back before rejecting
 * with that same error. If rollback fails, it must reject with a different error (for
 * example an `AggregateError`) so callers cannot mistake the callback error for a
 * guaranteed rollback.
 */
interface SqliteDatabase extends SqliteExecutor {
    transaction<T>(callback: (transaction: SqliteExecutor) => Promise<T>): Promise<T>;
    close(): Promise<void>;
}

type StoredTask$1 = TaskRecord<JsonValue$1, JsonValue$1, JsonValue$1>;
/** A fully validated, detached state mutation whose application performs no fallible preparation. */
interface PreparedMemoryCommit {
    readonly seq: Seq;
    /** Deeply frozen detached writes for persistence. */
    readonly writes: readonly StorageWrite[];
    apply(): Seq;
}
/**
 * Detached in-memory reference implementation of `Storage`.
 *
 * Reads and retained writes are cloned intentionally to match the ownership boundary
 * of serialization-backed stores. This is backend conformance, not validation.
 */
declare class MemoryStorage implements Storage {
    private readonly state;
    private nextId;
    private nextSeq;
    private closed;
    /**
     * Apply `batches` one by one, each checked against the state the earlier ones left (`prepareCommit()`, which only
     * checks and detaches, so a batch it refuses changed nothing); stops at the first one refused. Memory is durable at
     * once; the receipts follow the last batch.
     */
    commit(batches: readonly (readonly StorageWrite[])[], receive: (index: number, seq: Seq) => void, _context: Context$1): Promise<CommitResult>;
    /** Validate and detach one commit without changing observable state. */
    prepareCommit(writes: readonly StorageWrite[], seq?: Seq): PreparedMemoryCommit;
    private resolveDocumentCopies;
    private applyPreparedCommit;
    mintId<I extends Id<string>>(): Promise<I>;
    conversation(id: ConversationId, _context: Context$1): Promise<ConversationRecord | undefined>;
    scanConversations(query: ConversationQuery, limit: number, cursor: Cursor | undefined, _context: Context$1): Promise<Page<ConversationRecord, Cursor>>;
    entry(id: EntryId, context: Context$1): Promise<{
        readonly entry: EntryRecord;
        readonly commitSeq: Seq;
    } | undefined>;
    entry(conversationId: ConversationId, id: EntryId, context: Context$1): Promise<{
        readonly entry: EntryRecord;
        readonly commitSeq: Seq;
    } | undefined>;
    findLatestHeadMarker(conversationId: ConversationId, atOrBeforeEntryId: EntryId | undefined, _context: Context$1): Promise<(EntryRecord & {
        readonly head: EntryId;
    }) | undefined>;
    scanEntries(query: EntryQuery, limit: number, cursor: Cursor | undefined, _context: Context$1): Promise<Page<EntryRecord, Cursor>>;
    task(id: TaskId, _context: Context$1): Promise<StoredTask$1 | undefined>;
    scanTasks(query: TaskQuery, limit: number, cursor: Cursor | undefined, _context: Context$1): Promise<Page<StoredTask$1, Cursor>>;
    submission(id: SubmissionId, _context: Context$1): Promise<SubmissionRecord | undefined>;
    scanSubmissions(query: SubmissionQuery, limit: number, cursor: Cursor | undefined, _context: Context$1): Promise<Page<SubmissionRecord, Cursor>>;
    submissionByRequest(conversationId: ConversationId, requestId: string, _context: Context$1): Promise<SubmissionRecord | undefined>;
    findDocument(address: DocumentAddress, at: DocumentPoint, _context: Context$1): Promise<DocumentRecord | undefined>;
    document(id: DocumentId, at: DocumentPoint, _context: Context$1): Promise<StoredDocument | undefined>;
    scanDocuments(query: DocumentQuery, limit: number, cursor: Cursor | undefined, _context: Context$1): Promise<Page<DocumentRecord, Cursor>>;
    close(_context: Context$1): Promise<void>;
    private materializeDocument;
    private visibleEntries;
    /** Visible entries oldest first: the fork chain's segments from the root conversation forward. */
    private visibleEntriesAscending;
    private checkGlobalIds;
    private prepareDocumentActions;
    private checkDocumentActions;
    private applyDocumentActions;
    private assertOpen;
}

/** Node SQLite connection settings for a database file. */
type NodeSqliteDatabaseOptions = {
    /**
     * `read-only` opens an existing file for reads (another process may write it): no directory is made, nothing is
     * configured or checkpointed, and transactions are deferred (`BEGIN`), reading one snapshot. `read-write` by default.
     */
    readonly mode?: NodeSqliteMode;
    /** SQLite WAL auto-checkpoint threshold. SQLite and this adapter default to 1,000 pages; 0 disables it. */
    readonly walAutoCheckpointPages?: number;
    /** Time SQLite waits for a competing file lock. SQLite defaults to 0; this adapter defaults to 5,000 ms. */
    readonly busyTimeoutMs?: number;
};
/** How a connection opens its file. */
type NodeSqliteMode = "read-write" | "read-only";

type StoredTask = TaskRecord<JsonValue$1, JsonValue$1, JsonValue$1>;
type SqliteStorageOptions = {
    /**
     * Prefix for every table and index in the durable schema. It must be a SQLite identifier and must not use
     * SQLite's reserved `sqlite_` prefix. Existing data is not migrated when this changes.
     */
    readonly prefix?: string;
};
/** Portable SQLite implementation of the Pico storage contract. */
declare class SqliteStorage implements Storage {
    private readonly db;
    private readonly schema;
    private nextId;
    private closed;
    private closing;
    private admittedReads;
    private readsDrained;
    private constructor();
    /** Initialize storage over an owned SQLite database facade. */
    static open(db: SqliteDatabase, options?: SqliteStorageOptions): Promise<SqliteStorage>;
    /**
     * Commit `batches` in one SQL transaction, each with its own seq. Each batch is checked before it writes anything,
     * against the state the earlier ones left, and the first one refused ends the batch: the transaction commits the ones
     * before it. No savepoints, which Durable Objects do not allow: the checks run before the writes instead. The checks
     * read the stored state of all batches up front and run in memory, and the accepted batches are written per table in
     * multi-row statements (`commit.ts`), so a call costs a few statements whatever its number of batches. A batch with a
     * copy reads the copy's source from the database: the batches before it are written first, so a call of many fork
     * batches costs a few statements per fork.
     */
    commit(batches: readonly (readonly StorageWrite[])[], receive: (index: number, seq: Seq) => void, _context: Context$1): Promise<CommitResult>;
    private readMetadata;
    private writeMetadata;
    /**
     * Durable's own checks of one batch, against what the batches before it left: its document actions, or its refusal.
     * Only these checks refuse; a failure of a database call rejects. A copy reads its source from the database, so the
     * batches before it are written first.
     */
    private checkBatch;
    mintId<I extends Id<string>>(): Promise<I>;
    conversation(id: ConversationId, _context: Context$1): Promise<ConversationRecord | undefined>;
    scanConversations(query: ConversationQuery, limit: number, cursor: Cursor | undefined, _context: Context$1): Promise<Page<ConversationRecord, Cursor>>;
    entry(id: EntryId, context: Context$1): Promise<{
        readonly entry: EntryRecord;
        readonly commitSeq: Seq;
    } | undefined>;
    entry(conversationId: ConversationId, id: EntryId, context: Context$1): Promise<{
        readonly entry: EntryRecord;
        readonly commitSeq: Seq;
    } | undefined>;
    findLatestHeadMarker(conversationId: ConversationId, atOrBeforeEntryId: EntryId | undefined, _context: Context$1): Promise<(EntryRecord & {
        readonly head: EntryId;
    }) | undefined>;
    scanEntries(query: EntryQuery, limit: number, cursor: Cursor | undefined, _context: Context$1): Promise<Page<EntryRecord, Cursor>>;
    private readEntry;
    private readLatestHeadMarker;
    private readEntries;
    /** Oldest first: the fork chain's segments from the root conversation forward, each up to its fork point. */
    private readEntriesAscending;
    task(id: TaskId, _context: Context$1): Promise<StoredTask | undefined>;
    scanTasks(query: TaskQuery, limit: number, cursor: Cursor | undefined, _context: Context$1): Promise<Page<StoredTask, Cursor>>;
    submission(id: SubmissionId, _context: Context$1): Promise<SubmissionRecord | undefined>;
    scanSubmissions(query: SubmissionQuery, limit: number, cursor: Cursor | undefined, _context: Context$1): Promise<Page<SubmissionRecord, Cursor>>;
    submissionByRequest(conversationId: ConversationId, requestId: string, _context: Context$1): Promise<SubmissionRecord | undefined>;
    findDocument(address: DocumentAddress, at: DocumentPoint, _context: Context$1): Promise<DocumentRecord | undefined>;
    document(id: DocumentId, at: DocumentPoint, _context: Context$1): Promise<StoredDocument | undefined>;
    scanDocuments(query: DocumentQuery, limit: number, cursor: Cursor | undefined, _context: Context$1): Promise<Page<DocumentRecord, Cursor>>;
    close(_context: Context$1): Promise<void>;
    private closeDatabase;
    /**
     * Run a read that issues several queries. Close waits for admitted reads, so their later queries never reach a
     * closed database. Single-query reads and transactions are already ordered before close by the database.
     */
    private admitRead;
    private readConversation;
    private materializeDocument;
    private candidateNextId;
    /** Resolve each copy to a base of its source's state before this batch, which may not change the source. */
    private resolveCopies;
    private assertOpen;
}

/** Node SQLite connection settings plus durable storage options. */
type NodeSqliteStorageOptions = NodeSqliteDatabaseOptions & SqliteStorageOptions;
/** Open or create file-backed durable storage using Node's built-in SQLite, optionally under a table prefix. */
declare function openNodeSqliteStorage(path: string, options?: NodeSqliteStorageOptions): Promise<SqliteStorage>;

export { AssistantEntry, BACKGROUND_CONTEXT, GenerationTask, Harness, MemoryStorage, createAssistantMessageEventStream, createModels, createRegistry, defineExtension, defineTool, getCurrentSystemMessage, hook, normalizeContext, openNodeSqliteStorage, withAbortSignal, withCancel };
export type { Agent, Api, AssistantMessage, AssistantMessageEvent, Context$1 as ChordContext, Context, Conversation, HarnessOptions, JsonObject$1 as JsonObject, JsonValue, Message, Model, Models, Provider, SimpleStreamOptions, Storage, StreamFunction, StreamOptions, Submission, Tool, ToolCall, ToolRegistration, TranscriptContext };
