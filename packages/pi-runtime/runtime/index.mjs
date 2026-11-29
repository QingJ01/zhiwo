// Generated from Pi 1.7.0 by scripts/pi-runtime.mjs. See THIRD_PARTY_NOTICES.txt.
// node_modules/@earendil-works/chord/dist/json.js
var DATA_DESCRIPTOR = {
  value: void 0,
  writable: true,
  enumerable: true,
  configurable: true
};
function copyJson(value2, options) {
  return copy(value2, void 0, options?.omitUndefinedProperties === true);
}
function copy(value2, ancestors, omitUndefinedProperties) {
  if (value2 === null || typeof value2 === "string" || typeof value2 === "boolean")
    return value2;
  if (typeof value2 === "number") {
    if (Number.isFinite(value2))
      return value2;
    throw new TypeError("Value contains a non-finite number and is not strict JSON");
  }
  if (typeof value2 !== "object")
    throw new TypeError(`Value contains a non-JSON ${typeof value2}; expected strict JSON`);
  const active = ancestors ?? /* @__PURE__ */ new Set();
  if (active.has(value2))
    throw new TypeError("Value contains cycles and is not strict JSON");
  active.add(value2);
  try {
    if (Array.isArray(value2)) {
      if (Object.getPrototypeOf(value2) !== Array.prototype || Reflect.ownKeys(value2).length !== value2.length + 1) {
        throw new TypeError("Value must contain strict JSON dense plain arrays");
      }
      const result2 = new Array(value2.length);
      for (let index = 0; index < value2.length; index++) {
        const descriptor = Object.getOwnPropertyDescriptor(value2, index);
        if (descriptor === void 0 || !descriptor.enumerable || !("value" in descriptor)) {
          throw new TypeError("Value must contain strict JSON enumerable indexed data properties");
        }
        defineData(result2, String(index), copy(descriptor.value, active, omitUndefinedProperties));
      }
      return result2;
    }
    const prototype = Object.getPrototypeOf(value2);
    if (prototype !== Object.prototype && prototype !== null) {
      throw new TypeError("Value must contain strict JSON plain objects or arrays");
    }
    const result = Object.create(prototype);
    for (const key of Reflect.ownKeys(value2)) {
      if (typeof key === "symbol")
        throw new TypeError("Value contains a symbol key and is not strict JSON");
      const descriptor = Object.getOwnPropertyDescriptor(value2, key);
      if (!descriptor.enumerable || !("value" in descriptor)) {
        throw new TypeError("Value must contain strict JSON enumerable data properties");
      }
      if (descriptor.value === void 0 && omitUndefinedProperties)
        continue;
      defineData(result, key, copy(descriptor.value, active, omitUndefinedProperties));
    }
    return result;
  } finally {
    active.delete(value2);
  }
}
function defineData(target, key, value2) {
  DATA_DESCRIPTOR.value = value2;
  Object.defineProperty(target, key, DATA_DESCRIPTOR);
  DATA_DESCRIPTOR.value = void 0;
}
function isJsonValue(value2) {
  return check(value2, /* @__PURE__ */ new Set());
}
function check(value2, ancestors) {
  if (value2 === null || typeof value2 === "string" || typeof value2 === "boolean")
    return true;
  if (typeof value2 === "number")
    return Number.isFinite(value2);
  if (Array.isArray(value2)) {
    if (Object.getPrototypeOf(value2) !== Array.prototype)
      return false;
    const keys = Reflect.ownKeys(value2);
    if (keys.length !== value2.length + 1 || keys.some((key) => typeof key !== "string"))
      return false;
    if (ancestors.has(value2))
      return false;
    ancestors.add(value2);
    try {
      for (let index = 0; index < value2.length; index++) {
        const descriptor = Object.getOwnPropertyDescriptor(value2, String(index));
        if (descriptor === void 0 || !descriptor.enumerable || !("value" in descriptor) || !check(descriptor.value, ancestors)) {
          return false;
        }
      }
      return true;
    } finally {
      ancestors.delete(value2);
    }
  }
  if (typeof value2 !== "object" || value2 === null)
    return false;
  const prototype = Object.getPrototypeOf(value2);
  if (prototype !== Object.prototype && prototype !== null)
    return false;
  if (Reflect.ownKeys(value2).some((key) => typeof key !== "string"))
    return false;
  if (ancestors.has(value2))
    return false;
  ancestors.add(value2);
  try {
    for (const descriptor of Object.values(Object.getOwnPropertyDescriptors(value2))) {
      if (!descriptor.enumerable || !("value" in descriptor) || !check(descriptor.value, ancestors)) {
        return false;
      }
    }
    return true;
  } finally {
    ancestors.delete(value2);
  }
}

// node_modules/@earendil-works/pi-durable/dist/ids.js
function idFromNumber(value2) {
  return value2;
}
function seqFromNumber(value2) {
  return value2;
}

// node_modules/@earendil-works/pi-durable/dist/documents.js
function defineDoc(definition) {
  validateDefinition(definition);
  return { definition };
}
function defineDocFamily(definition) {
  validateDefinition(definition);
  return { definition };
}
function validateDefinition(definition) {
  if (!Number.isSafeInteger(definition.version) || definition.version < 1) {
    throw new TypeError(`Document ${definition.kind} version must be a positive integer`);
  }
}
function resolveAddress(definition, args) {
  let index = 0;
  let scope;
  switch (definition.scope) {
    case "session":
      scope = { kind: "session" };
      break;
    case "conversation":
      scope = { kind: "conversation", conversationId: ownerId(args[index++], definition) };
      break;
    case "task":
      scope = { kind: "task", taskId: ownerId(args[index++], definition) };
      break;
  }
  const key = definition.family === true ? args[index++] : void 0;
  const address = key === void 0 ? { kind: definition.kind, scope } : { kind: definition.kind, scope, key };
  return { address, id: addressId(address), nextArgument: index };
}
function ownerId(value2, definition) {
  if (typeof value2 !== "number" || !Number.isSafeInteger(value2)) {
    throw new TypeError(`Document ${definition.kind} requires a ${definition.scope} ID`);
  }
  return idFromNumber(value2);
}
function addressId(address) {
  const owner = address.scope.kind === "session" ? null : address.scope.kind === "conversation" ? address.scope.conversationId : address.scope.taskId;
  return JSON.stringify([address.kind, address.scope.kind, owner, address.key ?? null]);
}
function documentCreate(definition, address, id) {
  const key = address.key === void 0 ? {} : { key: address.key };
  switch (address.scope.kind) {
    case "session":
      return { id, kind: address.kind, ...key, scope: address.scope };
    case "task":
      return { id, kind: address.kind, ...key, scope: address.scope };
    case "conversation":
      return {
        id,
        kind: address.kind,
        ...key,
        scope: address.scope,
        history: definition.history,
        fork: definition.fork
      };
  }
}
function checkRecordScope(definition, record) {
  if (record.scope.kind !== definition.scope || record.scope.kind === "conversation" && (record.history !== definition.history || record.fork !== definition.fork)) {
    throw new TypeError(`Document ${record.id} (${record.kind}) does not match the supplied definition semantics`);
  }
}
function checkRecordVersion(definition, record, version) {
  if (version > definition.version) {
    throw new Error(`Document ${record.id} (${record.kind}) has newer version ${version} than ${definition.version}`);
  }
  if (version < definition.version && definition.migrate === void 0) {
    throw new Error(`Document ${record.id} (${record.kind}) requires migration from version ${version}`);
  }
}
function materializeDocument(definition, stored) {
  return materializeDocumentValue(definition, stored.record, stored.version, stored.value);
}
function materializeDocumentValue(definition, record, version, value2) {
  checkRecordScope(definition, record);
  checkRecordVersion(definition, record, version);
  if (version === definition.version)
    return value2;
  return copyJson(definition.migrate(value2, version));
}

// node_modules/@earendil-works/pi-durable/dist/entries.js
function defineEntry(kind) {
  if (typeof kind !== "string" || kind.length === 0)
    throw new TypeError("Entry kind must be a non-empty string");
  return {
    kind,
    is: (entry2) => entry2 !== void 0 && entry2.kind === kind
  };
}
var UserEntry = defineEntry("pi.user");
var AssistantEntry = defineEntry("pi.assistant");
var SystemEntry = defineEntry("pi.system");
var ToolResultEntry = defineEntry("pi.tool-result");
var ResetEntry = defineEntry("pi.reset");
var CompactionEntry = defineEntry("pi.compaction");

// node_modules/@earendil-works/pi-durable/dist/errors.js
function errorMessage(error) {
  if (error instanceof Error)
    return error.message;
  try {
    return String(error);
  } catch {
    return Object.prototype.toString.call(error);
  }
}
var ReadAfterWrite = class extends Error {
  /** `operation` names the call, such as `Tx.task()`. */
  constructor(operation) {
    super(`${operation} cannot read tables after the first table write`);
    this.name = "ReadAfterWrite";
  }
};
var StorageRequestError = class extends Error {
  constructor(message) {
    super(message);
    this.name = "StorageRequestError";
  }
};
var SessionFailed = class extends Error {
  constructor(cause) {
    super("Session failed after a storage error; close and reopen it", { cause });
    this.name = "SessionFailed";
  }
};
var ReadOnlySession = class extends Error {
  constructor(what) {
    super(`Read-only Harness: ${what} refused`);
    this.name = "ReadOnlySession";
  }
};
var ConversationBusy = class extends Error {
  conversationId;
  constructor(conversationId) {
    super(`Conversation ${conversationId} is busy`);
    this.name = "ConversationBusy";
    this.conversationId = conversationId;
  }
};
var ConversationIdle = class extends Error {
  conversationId;
  constructor(conversationId) {
    super(`Conversation ${conversationId} is idle`);
    this.name = "ConversationIdle";
    this.conversationId = conversationId;
  }
};

// node_modules/@earendil-works/pi-telemetry/dist/metrics.js
function createTypedMetrics(metrics, schemas) {
  const definitions = /* @__PURE__ */ new Map();
  for (const schema of schemas) {
    for (const [name, definition] of Object.entries(schema.metrics ?? {}))
      definitions.set(name, definition);
  }
  return {
    counter: (name) => metrics.counter(name, definitions.get(name)),
    upDownCounter: (name) => metrics.upDownCounter(name, definitions.get(name)),
    histogram: (name) => metrics.histogram(name, definitions.get(name))
  };
}

// node_modules/@earendil-works/pi-telemetry/dist/noop.js
async function startNoopSpan(_options, callback) {
  return callback(noopTelemetrySpan);
}
var noopCounter = Object.freeze({ add: () => {
} });
var noopUpDownCounter = Object.freeze({ add: () => {
} });
var noopHistogram = Object.freeze({ record: () => {
} });
var NOOP_TELEMETRY_METRICS = Object.freeze({
  counter: () => noopCounter,
  upDownCounter: () => noopUpDownCounter,
  histogram: () => noopHistogram
});
var NOOP_TELEMETRY_PROPAGATION = Object.freeze({
  inject: () => void 0,
  extract: () => NOOP_TELEMETRY_CONTEXT
});
var noopTelemetrySpan = {
  metrics: NOOP_TELEMETRY_METRICS,
  propagation: NOOP_TELEMETRY_PROPAGATION,
  startSpan: startNoopSpan,
  addLink: () => {
  },
  addEvent: () => {
  },
  setAttributes: () => {
  },
  setStatus: () => {
  }
};
Object.freeze(noopTelemetrySpan);
var NOOP_TELEMETRY_CONTEXT = noopTelemetrySpan;

// node_modules/@earendil-works/pi-telemetry/dist/memory.js
var anchor = performance.timeOrigin;

// node_modules/@earendil-works/pi-telemetry/dist/index.js
function defineTelemetrySchema(schema) {
  return schema;
}
function bindTypedSpanStarter(telemetryContext) {
  const startSpan = (name, attributes, callback) => telemetryContext.startSpan({ name, attributes }, (span) => callback(span, bindTypedSpanStarter(span)));
  return startSpan;
}
function createTypedSpanStarter(telemetryContext, _schemas) {
  return bindTypedSpanStarter(telemetryContext);
}

// node_modules/@earendil-works/chord/dist/context/index.js
var ABORT_SIGNAL_CONTEXT_KEY = Object.freeze({
  token: /* @__PURE__ */ Symbol("chord.abortSignal")
});
var TELEMETRY_CONTEXT_KEY = Object.freeze({
  token: /* @__PURE__ */ Symbol("chord.telemetry")
});
var BaseContext = class {
  get abortSignal() {
    return this.value(ABORT_SIGNAL_CONTEXT_KEY);
  }
  get telemetry() {
    return this.value(TELEMETRY_CONTEXT_KEY) ?? NOOP_TELEMETRY_CONTEXT;
  }
};
var EmptyContext = class extends BaseContext {
  #name;
  constructor(name) {
    super();
    this.#name = name;
  }
  value(_key) {
    return void 0;
  }
  toString() {
    return this.#name;
  }
};
var ContextValue = class extends BaseContext {
  #parent;
  #key;
  #value;
  constructor(parent, key, value2) {
    super();
    this.#parent = parent;
    this.#key = key;
    this.#value = value2;
  }
  value(key) {
    if (key.token === this.#key.token)
      return this.#value;
    return this.#parent.value(key);
  }
  toString() {
    return `${this.#parent}.WithValue(${this.#key.token.description ?? "anonymous"})`;
  }
};
var BACKGROUND_CONTEXT = new EmptyContext("[Context BACKGROUND_CONTEXT]");
var TODO_CONTEXT = new EmptyContext("[Context TODO_CONTEXT]");
function withContextValue(key, value2, parent) {
  return new ContextValue(parent, key, value2);
}
function withTelemetry(telemetry, context) {
  return withContextValue(TELEMETRY_CONTEXT_KEY, telemetry, context);
}
function withAbortSignal(signal, context) {
  const parentSignal = context.abortSignal;
  const combined = parentSignal === void 0 ? signal : AbortSignal.any([parentSignal, signal]);
  return withContextValue(ABORT_SIGNAL_CONTEXT_KEY, combined, context);
}
function withoutAbortSignal(context) {
  return withContextValue(ABORT_SIGNAL_CONTEXT_KEY, void 0, context);
}
function withCancel(context) {
  const controller = new AbortController();
  return {
    context: withAbortSignal(controller.signal, context),
    cancel: (reason) => controller.abort(reason)
  };
}
function awaitWithContext(promise, context) {
  const signal = context.abortSignal;
  if (signal === void 0)
    return promise;
  if (signal.aborted) {
    void promise.catch(() => {
    });
    return Promise.reject(abortError(signal));
  }
  return new Promise((resolve2, reject2) => {
    const onAbort = () => reject2(abortError(signal));
    signal.addEventListener("abort", onAbort, { once: true });
    void promise.then((value2) => {
      signal.removeEventListener("abort", onAbort);
      resolve2(value2);
    }, (error) => {
      signal.removeEventListener("abort", onAbort);
      reject2(error);
    });
  });
}
function abortError(signal) {
  const reason = signal.reason;
  return reason instanceof Error ? reason : new DOMException("The operation was aborted", "AbortError");
}

// node_modules/@earendil-works/chord/dist/delta/apply-immutable-trusted.js
var DATA_DESCRIPTOR2 = {
  value: void 0,
  writable: true,
  enumerable: true,
  configurable: true
};
function applyImmutableTrusted(target, operations) {
  let root = target;
  const owned = /* @__PURE__ */ new WeakSet();
  for (const operation of operations) {
    if (operation[0] === "r") {
      root = operation[1];
      continue;
    }
    if (operation[0] === "p" || operation[0] === "m") {
      const copied2 = copyPath(root, operation[1], operation[1].length, owned);
      root = copied2.root;
      if (!Array.isArray(copied2.target))
        throw new TypeError("Trusted array operation target is not an array");
      if (operation[0] === "p")
        spliceTrusted(copied2.target, operation[2], operation[3], operation[4]);
      else
        permuteTrusted(copied2.target, operation[2]);
      continue;
    }
    const path = operation[1];
    const copied = copyPath(root, path, path.length - 1, owned);
    root = copied.root;
    const key = path[path.length - 1];
    switch (operation[0]) {
      case "s":
        defineData2(copied.target, key, operation[2]);
        break;
      case "d":
        if (Array.isArray(copied.target)) {
          if (typeof key !== "number")
            throw new TypeError("Trusted array deletion key is not numeric");
          spliceTrusted(copied.target, key, 1, []);
        } else
          Reflect.deleteProperty(copied.target, key);
        break;
      case "a": {
        const current = read(copied.target, key);
        if (typeof current !== "string")
          throw new TypeError("Trusted append target is not a string");
        defineData2(copied.target, key, `${current}${operation[2]}`);
        break;
      }
      case "t": {
        const current = read(copied.target, key);
        if (typeof current !== "string")
          throw new TypeError("Trusted truncate target is not a string");
        defineData2(copied.target, key, current.slice(operation[2]));
        break;
      }
    }
  }
  return root;
}
function copyPath(root, path, length, owned) {
  if (!isContainer(root))
    throw new TypeError("Trusted operation root is not a container");
  let copiedRoot = root;
  if (!owned.has(root)) {
    copiedRoot = shallowCopy(root);
    owned.add(copiedRoot);
  }
  let destination = copiedRoot;
  for (let index = 0; index < length; index++) {
    const segment = path[index];
    const child = read(destination, segment);
    if (!isContainer(child))
      throw new TypeError("Trusted operation path is not a container");
    if (owned.has(child)) {
      destination = child;
      continue;
    }
    const copy2 = shallowCopy(child);
    defineData2(destination, segment, copy2);
    owned.add(copy2);
    destination = copy2;
  }
  return { root: copiedRoot, target: destination };
}
function shallowCopy(value2) {
  if (Array.isArray(value2))
    return Array.from(value2);
  return Object.getPrototypeOf(value2) === null ? Object.assign(/* @__PURE__ */ Object.create(null), value2) : { ...value2 };
}
function read(target, key) {
  return target[key];
}
function defineData2(target, key, value2) {
  DATA_DESCRIPTOR2.value = value2;
  Object.defineProperty(target, key, DATA_DESCRIPTOR2);
  DATA_DESCRIPTOR2.value = void 0;
}
function spliceTrusted(target, start, remove, items) {
  const oldLength = target.length;
  const delta = items.length - remove;
  if (delta > 0) {
    target.length = oldLength + delta;
    target.copyWithin(start + items.length, start + remove, oldLength);
  } else if (delta < 0) {
    target.copyWithin(start + items.length, start + remove, oldLength);
    target.length = oldLength + delta;
  }
  for (let index = 0; index < items.length; index++)
    defineData2(target, start + index, items[index]);
}
function permuteTrusted(target, permutation) {
  if (target.length !== permutation.length)
    throw new TypeError("Trusted permutation length mismatch");
  const previous = target.slice();
  for (let index = 0; index < permutation.length; index++)
    target[index] = previous[permutation[index]];
}
function isContainer(value2) {
  return value2 !== null && typeof value2 === "object";
}

// node_modules/@earendil-works/chord/dist/delta/tracker.js
var NODE = /* @__PURE__ */ Symbol("chord.delta.overlay.node");
var PREPARED = /* @__PURE__ */ new WeakMap();
var RELEASED = {};
var ARRAY_MUTATORS = /* @__PURE__ */ new Set([
  "push",
  "pop",
  "shift",
  "unshift",
  "splice",
  "reverse",
  "sort",
  "fill",
  "copyWithin"
]);
var MAX_DELTA_OPERATIONS = 4096;
var MAX_SIMPLE_OBJECT_NODES = 128;
var DATA_DESCRIPTOR3 = {
  value: void 0,
  writable: true,
  enumerable: true,
  configurable: true
};
var PreparedImpl = class {
  #context;
  value;
  base;
  ops;
  constructor(context, value2, operations) {
    this.#context = context;
    this.value = value2;
    this.base = context.baseValue;
    this.ops = operations;
    PREPARED.set(this, context);
  }
  get baseRevision() {
    return this.#context.baseRevision;
  }
  abort() {
    abortContext(this.#context);
  }
};
var ChangeImpl = class {
  #context;
  #preparedStatus;
  #settled = false;
  constructor(context) {
    this.#context = context;
  }
  get state() {
    const state = this.#context?.root?.proxy;
    if (state === void 0)
      throw new TypeError("Cannot use a settled overlay");
    return state;
  }
  prepare() {
    if (this.#settled)
      throw new Error("Change has already been settled");
    const context = this.#context;
    assertWritable(context);
    context.status.value = "prepared";
    try {
      if (!context.replacement)
        context.ops = context.dirty.length === 0 ? [] : emitOperations(context);
      const prepared = materializePrepared(context);
      this.#preparedStatus = context.status;
      this.#settled = true;
      return prepared;
    } catch (error) {
      context.status.value = "aborted";
      clearContext(context);
      this.#settled = true;
      throw error;
    } finally {
      this.#context = void 0;
    }
  }
  abort() {
    if (this.#settled) {
      if (this.#preparedStatus?.value === "prepared")
        this.#preparedStatus.value = "aborted";
      this.#preparedStatus = void 0;
      return;
    }
    this.#settled = true;
    abortContext(this.#context);
    this.#context = void 0;
  }
};
var TrackerImpl = class {
  #owner = {};
  #open;
  #competitors;
  #selfRef;
  #value;
  #revision = 0;
  #pruneBudget = 256;
  constructor(initial) {
    this.#value = initial;
    this.#selfRef = new WeakRef(this);
  }
  get value() {
    return this.#value;
  }
  get revision() {
    return this.#revision;
  }
  beginChange() {
    const context = createContext(this.#selfRef, this.#owner, this.#revision, this.#value, false, this.#value);
    if (this.#open !== void 0)
      this.#demote(this.#open);
    this.#open = context;
    return new ChangeImpl(context);
  }
  prepareReplace(value2) {
    const context = createContext(this.#selfRef, this.#owner, this.#revision, value2, true, this.#value);
    context.status.value = "prepared";
    try {
      return materializePrepared(context);
    } catch (error) {
      context.status.value = "aborted";
      clearContext(context);
      throw error;
    }
  }
  adopt(prepared) {
    const context = PREPARED.get(prepared);
    if (context?.owner !== this.#owner)
      throw new Error("Prepared change belongs to a different tracker");
    if (context.status.value === "consumed")
      throw new Error("Prepared change has already been used");
    if (context.status.value === "aborted")
      throw new Error("Prepared change has been aborted");
    if (context.status.value === "stale")
      throw new Error("Prepared change is stale");
    if (context.status.value !== "prepared")
      throw new Error("Prepared change is not ready");
    if (context.baseRevision !== this.#revision) {
      context.status.value = "stale";
      clearContext(context);
      throw new Error("Prepared change is stale");
    }
    if (this.#value !== prepared.base) {
      context.status.value = "stale";
      throw new Error("Prepared change is stale");
    }
    this.#value = prepared.value;
    context.status.value = "consumed";
    this.#revision += 1;
    this.#invalidate(context);
  }
  releaseContext(context) {
    if (this.#open === context)
      this.#open = void 0;
    else if (context.registryRef !== void 0)
      this.#competitors?.delete(context.registryRef);
    context.registryRef = void 0;
  }
  #demote(context) {
    const reference = new WeakRef(context);
    context.registryRef = reference;
    this.#competitors ??= /* @__PURE__ */ new Set();
    this.#competitors.add(reference);
    this.#pruneBudget -= 1;
    if (this.#pruneBudget === 0) {
      for (const entry2 of this.#competitors) {
        if (entry2.deref() === void 0)
          this.#competitors.delete(entry2);
      }
      this.#pruneBudget = Math.max(256, this.#competitors.size);
    }
  }
  #invalidate(winner) {
    const open = this.#open;
    const competitors = this.#competitors;
    this.#open = void 0;
    this.#competitors = void 0;
    this.#pruneBudget = 256;
    if (open !== void 0)
      staleCompetitor(open, winner);
    if (competitors === void 0)
      return;
    for (const reference of competitors) {
      const context = reference.deref();
      if (context !== void 0)
        staleCompetitor(context, winner);
    }
  }
  replacementBase(context) {
    return context.baseRevision === this.#revision ? this.#value : void 0;
  }
};
function staleCompetitor(context, winner) {
  if (context === winner)
    return;
  if (context.status.value === "open" || context.status.value === "prepared")
    context.status.value = "stale";
  context.registryRef = void 0;
  releaseOverlayReferences(context);
}
function track(initial) {
  return new TrackerImpl(initial);
}
function appendText(draft, key, text) {
  const node = draft[NODE];
  if (node === void 0)
    throw new TypeError("appendText() needs a draft");
  assertWritable(node.context);
  const name = String(key);
  const current = Array.isArray(nodeBase(node)) || !objectHas(node, name) ? void 0 : objectValue(node, name);
  if (typeof current !== "string")
    throw new TypeError(`appendText() needs a string at ${JSON.stringify(name)}`);
  if (text.length === 0)
    return;
  const owned = ownedSlice(text, 0);
  const appended = node.appends?.get(name) ?? (hasObjectWrite(node, name) ? void 0 : "");
  setObjectWrite(node, name, current + owned);
  markDirty(node);
  if (appended !== void 0) {
    node.appends ??= /* @__PURE__ */ new Map();
    node.appends.set(name, appended + owned);
  }
}
function materializePrepared(context) {
  const operations = ensureOperations(context);
  const base = context.baseValue;
  const value2 = operations.length === 0 ? base : context.simpleObjectMaterialization ? cloneNode(context.root) : materializeOperations(base, operations);
  const prepared = new PreparedImpl(context, value2, operations);
  if (context.nodes.length > 4096)
    releaseOverlayReferences(context);
  else
    clearContext(context);
  return prepared;
}
function materializeOperations(base, operations) {
  for (const operation of operations) {
    if (operation[0] === "p" || operation[0] === "m")
      return applyImmutable(base, operations);
  }
  return applyImmutableTrusted(base, operations);
}
function createContext(tracker, owner, baseRevision, root, replacement, base) {
  const context = {
    owner,
    tracker,
    baseRevision,
    status: { value: "open" },
    root: void 0,
    bases: [],
    stored: void 0,
    dirty: [],
    nodes: [],
    rawNodes: void 0,
    ops: void 0,
    replacement,
    replacementNoop: false,
    baseValue: base,
    overlayReleased: false,
    simpleObjectMaterialization: false,
    registryRef: void 0
  };
  context.root = createNode(context, root, void 0);
  return context;
}
var sharedObjectHandler = {
  deleteProperty(target, property) {
    return deleteProperty(nodeForTarget(target), property);
  },
  defineProperty(target) {
    assertWritable(nodeForTarget(target).context);
    throw new TypeError("Defining overlay properties is not supported");
  },
  get(target, property) {
    if (property === "then") {
      const node2 = target[NODE];
      if (node2 === void 0 || isSettledContext(node2.context))
        return void 0;
    }
    const node = nodeForTarget(target);
    if (property === NODE)
      return node;
    return getProperty(node, property);
  },
  getOwnPropertyDescriptor(target, property) {
    return getDescriptor(nodeForTarget(target), property);
  },
  getPrototypeOf(target) {
    const node = nodeForTarget(target);
    assertReadable(node.context);
    return Object.getPrototypeOf(nodeBase(node));
  },
  has(target, property) {
    return hasProperty(nodeForTarget(target), property);
  },
  isExtensible(target) {
    assertReadable(nodeForTarget(target).context);
    return true;
  },
  ownKeys(target) {
    return ownKeys(nodeForTarget(target));
  },
  preventExtensions(target) {
    assertWritable(nodeForTarget(target).context);
    throw new TypeError("Overlays cannot be made non-extensible");
  },
  set(target, property, value2) {
    return setProperty(nodeForTarget(target), property, value2);
  },
  setPrototypeOf(target) {
    assertWritable(nodeForTarget(target).context);
    throw new TypeError("Changing an overlay prototype is not supported");
  }
};
var sharedArrayHandler = sharedObjectHandler;
function createNode(context, base, parent, parentKind = 0, parentKey = "", parentSource = void 0, parentPlacement = false) {
  const existing = context.rawNodes?.get(base);
  if (existing !== void 0)
    return existing;
  const target = Array.isArray(base) ? [] : {};
  const baseIndex = context.bases.length;
  const parentIndex = parent?.baseIndex ?? -1;
  context.bases.push(base);
  const node = {
    context,
    baseIndex,
    parentIndex,
    parentKind,
    parentKey,
    parentPlacement,
    target,
    proxy: target
  };
  if (parentSource !== void 0)
    node.parentSource = parentSource;
  target[NODE] = node;
  node.proxy = new Proxy(target, Array.isArray(base) ? sharedArrayHandler : sharedObjectHandler);
  if (parent !== void 0) {
    context.rawNodes ??= /* @__PURE__ */ new WeakMap();
    context.rawNodes.set(base, node);
  }
  context.nodes.push(node);
  return node;
}
function nodeBase(node) {
  return node.context.bases[node.baseIndex];
}
function nodeParent(node) {
  return node.parentIndex < 0 ? void 0 : node.context.nodes[node.parentIndex];
}
function storeValue(context, value2) {
  if (!isContainer2(value2))
    return value2;
  context.stored ??= [];
  const index = context.stored.length;
  context.stored.push(value2);
  return { index };
}
function storedValue(context, reference) {
  return typeof reference === "object" && reference !== null ? context.stored[reference.index] : reference;
}
function replaceStoredValue(context, reference, value2) {
  if (isContainer2(value2)) {
    if (typeof reference === "object" && reference !== null) {
      context.stored[reference.index] = value2;
      return reference;
    }
    return storeValue(context, value2);
  }
  if (typeof reference === "object" && reference !== null)
    context.stored[reference.index] = RELEASED;
  return value2;
}
function releaseStoredValue(context, reference) {
  if (typeof reference === "object" && reference !== null)
    context.stored[reference.index] = RELEASED;
}
function nodeForTarget(target) {
  const node = target[NODE];
  if (node === void 0)
    throw new TypeError("Cannot use a settled overlay");
  return node;
}
function isSettledContext(context) {
  return context.overlayReleased || context.status.value === "consumed" || context.status.value === "aborted" || context.status.value === "stale";
}
function assertReadable(context) {
  if (isSettledContext(context))
    throw new TypeError("Cannot use a settled overlay");
}
function assertWritable(context) {
  assertReadable(context);
  if (context.status.value !== "open")
    throw new TypeError("Prepared overlays are read-only");
}
function getProperty(node, property) {
  assertReadable(node.context);
  if (Array.isArray(nodeBase(node))) {
    const overlay = arrayOverlay(node);
    if (property === "length")
      return arrayLength(overlay);
    if (ARRAY_MUTATORS.has(property))
      return arrayMutators[property];
    const index = arrayIndex(property);
    if (index !== void 0)
      return getArrayIndex(node, index);
    return Reflect.get(Array.prototype, property, node.proxy);
  }
  if (typeof property === "symbol")
    return Reflect.get(nodeBase(node), property, node.proxy);
  const key = String(property);
  if (!objectHas(node, key)) {
    if (isObjectDeleted(node, key) || Object.hasOwn(nodeBase(node), key))
      return void 0;
    return Reflect.get(nodeBase(node), property, node.proxy);
  }
  const value2 = objectValue(node, key);
  if (!isContainer2(value2))
    return value2;
  return createNode(node.context, value2, node, 0, key, void 0, hasObjectWrite(node, key)).proxy;
}
function getArrayIndex(node, index) {
  const overlay = arrayOverlay(node);
  if (index >= arrayLength(overlay))
    return void 0;
  const piece = locatePiece(overlay, index);
  const sourceIndex = piece.start + piece.step * overlay.locatedOffset;
  const value2 = entryValueAt(node, piece, sourceIndex);
  if (!isContainer2(value2))
    return value2;
  return createNode(node.context, value2, node, piece.kind === "base" ? 1 : 2, sourceIndex, piece.kind === "insert" ? piece.source : void 0, piece.kind === "insert" || hasEntryOverrideAt(overlay, piece, sourceIndex)).proxy;
}
function setProperty(node, property, supplied) {
  assertWritable(node.context);
  if (typeof property === "symbol")
    throw new TypeError("Symbol writes are not supported");
  if (Array.isArray(nodeBase(node))) {
    if (property === "length") {
      setArrayLength(node, toArrayLength(supplied));
      return true;
    }
    const index = arrayIndex(property);
    if (index === void 0)
      throw new TypeError("Only array indices and length can be written");
    if (index > arrayLength(arrayOverlay(node)))
      throw new TypeError("Overlay arrays cannot contain holes");
    setArrayIndex(node, index, clonePlacement(supplied));
    return true;
  }
  const key = String(property);
  if (supplied === void 0)
    return deleteProperty(node, key);
  const stored = clonePlacement(supplied);
  const current = objectValue(node, key);
  const wasDeleted = isObjectDeleted(node, key);
  if (!wasDeleted && !isContainer2(stored) && current === stored)
    return true;
  node.appends?.delete(key);
  setObjectWrite(node, key, stored);
  if (wasDeleted && Object.hasOwn(nodeBase(node), key)) {
    if (node.readded === void 0)
      node.readded = /* @__PURE__ */ new Set();
    node.readded.add(key);
  }
  deleteObjectDeletion(node, key);
  markDirty(node);
  return true;
}
function deleteProperty(node, property) {
  assertWritable(node.context);
  if (typeof property === "symbol")
    throw new TypeError("Symbol writes are not supported");
  if (Array.isArray(nodeBase(node)))
    throw new TypeError("Overlay arrays cannot contain holes");
  const key = String(property);
  if (!objectHas(node, key))
    return true;
  node.appends?.delete(key);
  deleteObjectWrite(node, key);
  node.readded?.delete(key);
  setObjectDeletion(node, key);
  markDirty(node);
  return true;
}
function hasProperty(node, property) {
  assertReadable(node.context);
  if (Array.isArray(nodeBase(node))) {
    if (property === "length")
      return true;
    const index = arrayIndex(property);
    if (index !== void 0)
      return index < arrayLength(arrayOverlay(node));
    return property in Array.prototype;
  }
  return typeof property === "symbol" ? property in nodeBase(node) : objectHas(node, String(property));
}
function ownKeys(node) {
  assertReadable(node.context);
  if (Array.isArray(nodeBase(node))) {
    const length = arrayLength(arrayOverlay(node));
    const keys2 = new Array(length + 1);
    for (let index = 0; index < length; index++)
      keys2[index] = String(index);
    keys2[length] = "length";
    return keys2;
  }
  let existingKeysOnly = node.deleteKey === void 0 && node.deletes === void 0 && node.readded === void 0 && (node.writeKey === void 0 || Object.hasOwn(nodeBase(node), node.writeKey));
  if (existingKeysOnly && node.writes !== void 0) {
    for (const key of node.writes.keys()) {
      if (!Object.hasOwn(nodeBase(node), key)) {
        existingKeysOnly = false;
        break;
      }
    }
  }
  if (existingKeysOnly)
    return Object.keys(nodeBase(node));
  const keys = Object.keys(nodeBase(node)).filter((key) => !isObjectDeleted(node, key) && !node.readded?.has(key));
  const seen = new Set(keys);
  if (node.writeKey !== void 0 && !seen.has(node.writeKey)) {
    keys.push(node.writeKey);
    seen.add(node.writeKey);
  }
  if (node.writes !== void 0) {
    for (const key of node.writes.keys()) {
      if (seen.has(key))
        continue;
      keys.push(key);
      seen.add(key);
    }
  }
  const indices = [];
  const strings = [];
  for (const key of keys) {
    const index = arrayIndex(key);
    if (index === void 0)
      strings.push(key);
    else
      indices.push(index);
  }
  indices.sort((left, right) => left - right);
  return [...indices.map(String), ...strings];
}
function getDescriptor(node, property) {
  assertReadable(node.context);
  if (Array.isArray(nodeBase(node))) {
    if (property === "length") {
      const length = arrayLength(arrayOverlay(node));
      node.target.length = length;
      return Reflect.getOwnPropertyDescriptor(node.target, "length");
    }
    const index = arrayIndex(property);
    if (index === void 0 || index >= arrayLength(arrayOverlay(node)))
      return void 0;
  } else {
    if (typeof property === "symbol" || !objectHas(node, String(property)))
      return void 0;
  }
  return {
    configurable: true,
    enumerable: true,
    writable: node.context.status.value === "open",
    value: getProperty(node, property)
  };
}
function hasObjectWrite(node, key) {
  return node.writeKey === key || (node.writes?.has(key) ?? false);
}
function setObjectWrite(node, key, value2) {
  if (node.writes !== void 0) {
    const reference = node.writes.get(key);
    node.writes.set(key, reference === void 0 ? storeValue(node.context, value2) : replaceStoredValue(node.context, reference, value2));
    return;
  }
  if (node.writeKey === void 0 || node.writeKey === key) {
    node.writeKey = key;
    node.writeValue = node.writeValue === void 0 ? storeValue(node.context, value2) : replaceStoredValue(node.context, node.writeValue, value2);
    return;
  }
  node.writes = /* @__PURE__ */ new Map();
  node.writes.set(node.writeKey, node.writeValue);
  node.writes.set(key, storeValue(node.context, value2));
  node.writeKey = void 0;
  node.writeValue = void 0;
}
function deleteObjectWrite(node, key) {
  if (node.writeKey === key) {
    node.writeKey = void 0;
    releaseStoredValue(node.context, node.writeValue);
    node.writeValue = void 0;
  } else {
    const reference = node.writes?.get(key);
    if (reference !== void 0)
      releaseStoredValue(node.context, reference);
    node.writes?.delete(key);
  }
}
function isObjectDeleted(node, key) {
  return node.deleteKey === key || (node.deletes?.has(key) ?? false);
}
function setObjectDeletion(node, key) {
  if (node.deletes !== void 0) {
    node.deletes.add(key);
    return;
  }
  if (node.deleteKey === void 0 || node.deleteKey === key) {
    node.deleteKey = key;
    return;
  }
  node.deletes = /* @__PURE__ */ new Set();
  node.deletes.add(node.deleteKey);
  node.deletes.add(key);
  node.deleteKey = void 0;
}
function deleteObjectDeletion(node, key) {
  if (node.deleteKey === key)
    node.deleteKey = void 0;
  else
    node.deletes?.delete(key);
}
function objectHas(node, key) {
  if (isObjectDeleted(node, key))
    return false;
  return hasObjectWrite(node, key) || Object.hasOwn(nodeBase(node), key);
}
function objectValue(node, key) {
  if (node.writeKey === key)
    return storedValue(node.context, node.writeValue);
  const reference = node.writes?.get(key);
  if (reference !== void 0)
    return storedValue(node.context, reference);
  return nodeBase(node)[key];
}
function markDirty(node) {
  if (node.dirty)
    return;
  node.dirty = true;
  node.context.dirty.push(node);
  for (let parent = nodeParent(node); parent !== void 0; parent = nodeParent(parent))
    parent.subtreeDirty = true;
}
function arrayOverlay(node) {
  if (node.array !== void 0)
    return node.array;
  const base = nodeBase(node);
  const overlay = {
    root: void 0,
    pieces: void 0,
    baseOverrides: void 0,
    insertOverrides: void 0,
    structural: false,
    generation: 0,
    plan: void 0,
    seed: 2654435769,
    locatedOffset: 0,
    baseLocations: void 0,
    insertLocations: void 0
  };
  if (base.length > 0)
    overlay.root = createPieceNode(overlay, { kind: "base", start: 0, length: base.length, step: 1 });
  node.array = overlay;
  return overlay;
}
function baseOverridesForWrite(overlay) {
  if (overlay.baseOverrides === void 0)
    overlay.baseOverrides = /* @__PURE__ */ new Map();
  return overlay.baseOverrides;
}
function insertOverridesForWrite(overlay) {
  if (overlay.insertOverrides === void 0)
    overlay.insertOverrides = /* @__PURE__ */ new Map();
  return overlay.insertOverrides;
}
function nextPiecePriority(overlay) {
  let value2 = overlay.seed;
  value2 ^= value2 << 13;
  value2 ^= value2 >>> 17;
  value2 ^= value2 << 5;
  overlay.seed = value2 >>> 0;
  return overlay.seed;
}
function treeElements(node) {
  return node?.elements ?? 0;
}
function updatePieceNode(node) {
  node.elements = treeElements(node.left) + node.piece.length + treeElements(node.right);
}
function createPieceNode(overlay, piece) {
  return { piece, left: void 0, right: void 0, priority: nextPiecePriority(overlay), elements: piece.length };
}
function mergePieceTrees(left, right) {
  if (left === void 0)
    return right;
  if (right === void 0)
    return left;
  if (left.priority >= right.priority) {
    left.right = mergePieceTrees(left.right, right);
    updatePieceNode(left);
    return left;
  }
  right.left = mergePieceTrees(left, right.left);
  updatePieceNode(right);
  return right;
}
function splitPieceTree(overlay, root, index) {
  if (root === void 0)
    return [void 0, void 0];
  const leftLength = treeElements(root.left);
  if (index < leftLength) {
    const [left, right] = splitPieceTree(overlay, root.left, index);
    root.left = right;
    updatePieceNode(root);
    return [left, root];
  }
  const pieceEnd = leftLength + root.piece.length;
  if (index > pieceEnd) {
    const [left, right] = splitPieceTree(overlay, root.right, index - pieceEnd);
    root.right = left;
    updatePieceNode(root);
    return [root, right];
  }
  if (index === leftLength) {
    const left = root.left;
    root.left = void 0;
    updatePieceNode(root);
    return [left, root];
  }
  if (index === pieceEnd) {
    const right = root.right;
    root.right = void 0;
    updatePieceNode(root);
    return [root, right];
  }
  const offset = index - leftLength;
  const first = { ...root.piece, length: offset };
  const second = {
    ...root.piece,
    start: root.piece.start + root.piece.step * offset,
    length: root.piece.length - offset
  };
  return [
    mergePieceTrees(root.left, createPieceNode(overlay, first)),
    mergePieceTrees(createPieceNode(overlay, second), root.right)
  ];
}
function leftmostPieceNode(node) {
  while (node.left !== void 0)
    node = node.left;
  return node;
}
function rightmostPieceNode(node) {
  while (node.right !== void 0)
    node = node.right;
  return node;
}
function mergeablePieces(left, right) {
  if (left.kind !== right.kind)
    return false;
  if (left.kind === "insert" && left.source !== right.source)
    return false;
  if (left.length === 1 && right.length === 1)
    return Math.abs(right.start - left.start) === 1;
  return left.step === right.step && left.start + left.step * left.length === right.start;
}
function joinNormalized(overlay, left, right) {
  if (left === void 0)
    return right;
  if (right === void 0)
    return left;
  const leftPiece = rightmostPieceNode(left).piece;
  const rightPiece = leftmostPieceNode(right).piece;
  if (!mergeablePieces(leftPiece, rightPiece))
    return mergePieceTrees(left, right);
  const [leftRest] = splitPieceTree(overlay, left, treeElements(left) - leftPiece.length);
  const [, rightRest] = splitPieceTree(overlay, right, rightPiece.length);
  const step = leftPiece.length === 1 ? rightPiece.start - leftPiece.start : leftPiece.step;
  const combined = leftPiece.kind === "base" ? { kind: "base", start: leftPiece.start, length: leftPiece.length + rightPiece.length, step } : {
    kind: "insert",
    source: leftPiece.source,
    start: leftPiece.start,
    length: leftPiece.length + rightPiece.length,
    step
  };
  return joinNormalized(overlay, joinNormalized(overlay, leftRest, createPieceNode(overlay, combined)), rightRest);
}
function flattenPieceTree(node, output) {
  if (node === void 0)
    return;
  flattenPieceTree(node.left, output);
  output.push(node.piece);
  flattenPieceTree(node.right, output);
}
function piecesOf(overlay) {
  if (overlay.pieces === void 0) {
    overlay.pieces = [];
    flattenPieceTree(overlay.root, overlay.pieces);
  }
  return overlay.pieces;
}
function treeFromPieces(overlay, pieces) {
  mergePieces(pieces);
  let root;
  for (const piece of pieces)
    root = mergePieceTrees(root, createPieceNode(overlay, piece));
  return root;
}
function replaceAllPieces(overlay, pieces) {
  overlay.root = treeFromPieces(overlay, pieces);
  overlay.pieces = void 0;
  overlay.baseLocations = void 0;
  overlay.insertLocations = void 0;
}
function arrayLength(overlay) {
  return treeElements(overlay.root);
}
function locatePiece(overlay, index) {
  let node = overlay.root;
  while (node !== void 0) {
    const leftLength = treeElements(node.left);
    if (index < leftLength)
      node = node.left;
    else if (index >= leftLength + node.piece.length) {
      index -= leftLength + node.piece.length;
      node = node.right;
    } else {
      overlay.locatedOffset = index - leftLength;
      return node.piece;
    }
  }
  throw new RangeError("Array overlay index is out of range");
}
function arrayIndex(property) {
  if (typeof property !== "string" || property.length === 0 || property.length > 10)
    return void 0;
  if (property === "0")
    return 0;
  const first = property.charCodeAt(0);
  if (first < 49 || first > 57)
    return void 0;
  let index = first - 48;
  for (let offset = 1; offset < property.length; offset++) {
    const digit = property.charCodeAt(offset) - 48;
    if (digit < 0 || digit > 9)
      return void 0;
    index = index * 10 + digit;
    if (index >= 4294967295)
      return void 0;
  }
  return index;
}
function entryValueAt(node, piece, sourceIndex) {
  const overlay = arrayOverlay(node);
  if (piece.kind === "base") {
    const valueIndex = overlay.baseOverrides?.get(sourceIndex);
    return valueIndex === void 0 ? nodeBase(node)[sourceIndex] : storedValue(node.context, valueIndex);
  }
  const overrides = overlay.insertOverrides?.get(piece.source);
  const reference = overrides?.has(sourceIndex) ? overrides.get(sourceIndex) : piece.source.refs[sourceIndex];
  return storedValue(node.context, reference);
}
function hasEntryOverrideAt(overlay, piece, sourceIndex) {
  return piece.kind === "base" ? overlay.baseOverrides?.has(sourceIndex) ?? false : overlay.insertOverrides?.get(piece.source)?.has(sourceIndex) ?? false;
}
function extendRightmostPiece(node, amount) {
  if (node.right !== void 0)
    extendRightmostPiece(node.right, amount);
  else
    node.piece.length += amount;
  updatePieceNode(node);
}
function invalidatePieceCaches(overlay) {
  overlay.pieces = void 0;
  overlay.baseLocations = void 0;
  overlay.insertLocations = void 0;
  overlay.plan = void 0;
}
function replacePieceRange(node, index, remove, inserted) {
  if (remove === 0 && inserted.length === 0)
    return;
  const overlay = arrayOverlay(node);
  if (remove === 0 && index === arrayLength(overlay) && inserted.length === 1 && overlay.root !== void 0) {
    const addition = inserted[0];
    const tail = rightmostPieceNode(overlay.root).piece;
    if (addition.kind === "insert" && tail.kind === "insert" && tail.step === 1 && tail.start + tail.length === tail.source.refs.length) {
      for (let offset = 0; offset < addition.length; offset++) {
        tail.source.refs.push(addition.source.refs[addition.start + offset]);
      }
      extendRightmostPiece(overlay.root, addition.length);
      invalidatePieceCaches(overlay);
      overlay.structural = true;
      overlay.generation += 1;
      markDirty(node);
      return;
    }
  }
  const [left, rest] = splitPieceTree(overlay, overlay.root, index);
  const [, right] = splitPieceTree(overlay, rest, remove);
  const middle = treeFromPieces(overlay, inserted);
  overlay.root = joinNormalized(overlay, joinNormalized(overlay, left, middle), right);
  invalidatePieceCaches(overlay);
  overlay.structural = true;
  overlay.generation += 1;
  markDirty(node);
}
function mergePieces(pieces) {
  for (let index = 1; index < pieces.length; ) {
    const left = pieces[index - 1];
    const right = pieces[index];
    const sameSource = left.kind === right.kind && (left.kind === "base" || left.source === right.source);
    if (sameSource && left.length === 1 && right.length === 1 && Math.abs(right.start - left.start) === 1) {
      left.step = right.start - left.start;
      left.length = 2;
      pieces.splice(index, 1);
    } else if (sameSource && left.step === right.step && left.start + left.step * left.length === right.start) {
      left.length += right.length;
      pieces.splice(index, 1);
    } else
      index += 1;
  }
}
function insertPiece(node, items, start = 0) {
  if (items.length === start)
    return [];
  const refs = [];
  for (let index = start; index < items.length; index++)
    refs.push(storeValue(node.context, items[index]));
  return [{ kind: "insert", source: { refs }, start: 0, length: refs.length, step: 1 }];
}
function insertPlacementPiece(node, values, start = 0) {
  if (values.length === start)
    return [];
  const storedLength = node.context.stored?.length ?? 0;
  try {
    for (let index = start; index < values.length; index++)
      values[index] = storeValue(node.context, clonePlacement(values[index]));
  } catch (error) {
    if (node.context.stored !== void 0)
      node.context.stored.length = storedLength;
    throw error;
  }
  return [
    {
      kind: "insert",
      source: { refs: values },
      start,
      length: values.length - start,
      step: 1
    }
  ];
}
function setArrayIndex(node, index, stored) {
  const overlay = arrayOverlay(node);
  const length = arrayLength(overlay);
  if (index === length) {
    replacePieceRange(node, length, 0, insertPiece(node, [stored]));
    return;
  }
  const piece = locatePiece(overlay, index);
  const sourceIndex = piece.start + piece.step * overlay.locatedOffset;
  const current = entryValueAt(node, piece, sourceIndex);
  if (!isContainer2(stored) && current === stored)
    return;
  if (piece.kind === "base") {
    const existingIndex = overlay.baseOverrides?.get(sourceIndex);
    if (!isContainer2(stored) && stored === nodeBase(node)[sourceIndex]) {
      if (existingIndex !== void 0)
        releaseStoredValue(node.context, existingIndex);
      overlay.baseOverrides?.delete(sourceIndex);
    } else if (existingIndex === void 0) {
      baseOverridesForWrite(overlay).set(sourceIndex, storeValue(node.context, stored));
    } else
      overlay.baseOverrides.set(sourceIndex, replaceStoredValue(node.context, existingIndex, stored));
  } else {
    let overrides = overlay.insertOverrides?.get(piece.source);
    const existingIndex = overrides?.get(sourceIndex);
    if (!isContainer2(stored) && stored === storedValue(node.context, piece.source.refs[sourceIndex])) {
      if (existingIndex !== void 0)
        releaseStoredValue(node.context, existingIndex);
      overrides?.delete(sourceIndex);
      if (overrides?.size === 0)
        overlay.insertOverrides?.delete(piece.source);
    } else {
      if (overrides === void 0) {
        overrides = /* @__PURE__ */ new Map();
        insertOverridesForWrite(overlay).set(piece.source, overrides);
      }
      if (existingIndex === void 0)
        overrides.set(sourceIndex, storeValue(node.context, stored));
      else
        overrides.set(sourceIndex, replaceStoredValue(node.context, existingIndex, stored));
    }
  }
  markDirty(node);
}
function setArrayLength(node, next) {
  const current = arrayLength(arrayOverlay(node));
  if (next === current)
    return;
  if (next < current)
    replacePieceRange(node, next, current - next, []);
  else
    replacePieceRange(node, current, 0, insertPiece(node, Array.from({ length: next - current }, () => null)));
}
function toArrayLength(value2) {
  const number2 = Number(value2);
  if (!Number.isInteger(number2) || number2 < 0 || number2 >= 4294967296)
    throw new RangeError("Invalid array length");
  return number2;
}
function toIntegerOrInfinity(value2) {
  const number2 = Number(value2);
  if (Number.isNaN(number2) || number2 === 0)
    return 0;
  return Number.isFinite(number2) ? Math.trunc(number2) : number2;
}
function clampIndex(value2, length) {
  if (value2 === Number.NEGATIVE_INFINITY)
    return 0;
  if (value2 < 0)
    return Math.max(length + value2, 0);
  return Math.min(value2, length);
}
function mutatorNode(receiver) {
  if (!isContainer2(receiver))
    return void 0;
  const node = Reflect.get(receiver, NODE);
  if (node === void 0)
    return void 0;
  if (!Array.isArray(nodeBase(node)))
    throw new TypeError("Array mutator called on incompatible receiver");
  assertWritable(node.context);
  return node;
}
var arrayMutators = {
  push(...items) {
    const node = mutatorNode(this);
    if (node === void 0)
      return Reflect.apply(Array.prototype.push, this, items);
    const length = arrayLength(arrayOverlay(node));
    replacePieceRange(node, length, 0, insertPlacementPiece(node, items));
    return length + items.length;
  },
  pop() {
    const node = mutatorNode(this);
    if (node === void 0)
      return Reflect.apply(Array.prototype.pop, this, []);
    const length = arrayLength(arrayOverlay(node));
    if (length === 0)
      return void 0;
    const value2 = getArrayIndex(node, length - 1);
    replacePieceRange(node, length - 1, 1, []);
    return value2;
  },
  shift() {
    const node = mutatorNode(this);
    if (node === void 0)
      return Reflect.apply(Array.prototype.shift, this, []);
    const length = arrayLength(arrayOverlay(node));
    if (length === 0)
      return void 0;
    const value2 = getArrayIndex(node, 0);
    replacePieceRange(node, 0, 1, []);
    return value2;
  },
  unshift(...items) {
    const node = mutatorNode(this);
    if (node === void 0)
      return Reflect.apply(Array.prototype.unshift, this, items);
    replacePieceRange(node, 0, 0, insertPlacementPiece(node, items));
    return arrayLength(arrayOverlay(node));
  },
  splice(...args) {
    const node = mutatorNode(this);
    if (node === void 0)
      return Reflect.apply(Array.prototype.splice, this, args);
    const length = arrayLength(arrayOverlay(node));
    const start = args.length === 0 ? 0 : clampIndex(toIntegerOrInfinity(args[0]), length);
    const remove = args.length === 0 ? 0 : args.length === 1 ? length - start : Math.min(Math.max(toIntegerOrInfinity(args[1]), 0), length - start);
    const removed = Array.from({ length: remove }, (_, offset) => getArrayIndex(node, start + offset));
    const itemStart = Math.min(2, args.length);
    const itemCount = Math.max(args.length - 2, 0);
    replacePieceRange(node, start, remove, insertPlacementPiece(node, args, itemStart));
    setArrayLength(node, length - remove + itemCount);
    return removed;
  },
  reverse() {
    const node = mutatorNode(this);
    if (node === void 0)
      return Reflect.apply(Array.prototype.reverse, this, []);
    const overlay = arrayOverlay(node);
    if (arrayLength(overlay) < 2)
      return node.proxy;
    const pieces = [...piecesOf(overlay)].reverse();
    for (const piece of pieces) {
      piece.start += piece.step * (piece.length - 1);
      piece.step = piece.step === 1 ? -1 : 1;
    }
    replaceAllPieces(overlay, pieces);
    overlay.structural = true;
    overlay.generation += 1;
    overlay.plan = void 0;
    markDirty(node);
    return node.proxy;
  },
  sort(comparator) {
    const node = mutatorNode(this);
    if (node === void 0)
      return Reflect.apply(Array.prototype.sort, this, [comparator]);
    if (comparator !== void 0 && typeof comparator !== "function")
      throw new TypeError("Comparator must be a function");
    const overlay = arrayOverlay(node);
    const insertedSources = [];
    const insertedIndices = [];
    const insertedValues = [];
    const baseValues = new Array(nodeBase(node).length);
    const order = [];
    for (const piece of piecesOf(overlay)) {
      for (let offset = 0; offset < piece.length; offset++) {
        const sourceIndex = piece.start + piece.step * offset;
        if (piece.kind === "base") {
          order.push(sourceIndex);
          baseValues[sourceIndex] = publicSortValue(node, sourceIndex, insertedSources, insertedIndices);
        } else {
          insertedSources.push(piece.source);
          insertedIndices.push(sourceIndex);
          const token = -insertedSources.length;
          order.push(token);
          insertedValues.push(publicSortValue(node, token, insertedSources, insertedIndices));
        }
      }
    }
    const baseSnapshot = /* @__PURE__ */ new Map();
    for (const [index, valueIndex] of overlay.baseOverrides ?? [])
      baseSnapshot.set(index, storedValue(node.context, valueIndex));
    const insertSnapshots = /* @__PURE__ */ new Map();
    for (const [source, overrides] of overlay.insertOverrides ?? []) {
      const snapshot = /* @__PURE__ */ new Map();
      for (const [index, valueIndex] of overrides)
        snapshot.set(index, storedValue(node.context, valueIndex));
      insertSnapshots.set(source, snapshot);
    }
    const generation = overlay.generation;
    order.sort((left, right) => {
      const leftValue = left < 0 ? insertedValues[-left - 1] : baseValues[left];
      const rightValue = right < 0 ? insertedValues[-right - 1] : baseValues[right];
      if (typeof comparator === "function")
        return Number(comparator(leftValue, rightValue));
      const a = String(leftValue);
      const b = String(rightValue);
      return a < b ? -1 : a > b ? 1 : 0;
    });
    if (baseSnapshot.size > 0 || insertSnapshots.size > 0 || (overlay.baseOverrides?.size ?? 0) > 0 || (overlay.insertOverrides?.size ?? 0) > 0) {
      for (const token of order) {
        restoreSortOverride(node, token, insertedSources, insertedIndices, baseSnapshot, insertSnapshots);
      }
    }
    const comparatorWasStructural = overlay.generation !== generation;
    const currentLength = arrayLength(overlay);
    const samePrefix = currentLength >= order.length && order.every((token, index) => sameSortTokenAt(overlay, index, token, insertedSources, insertedIndices));
    if (!samePrefix) {
      replacePieceRange(node, 0, Math.min(order.length, currentLength), piecesFromSortOrder(order, insertedSources, insertedIndices));
    }
    if (comparatorWasStructural)
      deduplicateArrayEntries(node);
    return node.proxy;
  },
  fill(supplied, startArg, endArg) {
    const node = mutatorNode(this);
    if (node === void 0)
      return Reflect.apply(Array.prototype.fill, this, [supplied, startArg, endArg]);
    const length = arrayLength(arrayOverlay(node));
    const start = startArg === void 0 ? 0 : clampIndex(toIntegerOrInfinity(startArg), length);
    const end = endArg === void 0 ? length : clampIndex(toIntegerOrInfinity(endArg), length);
    if (end <= start)
      return node.proxy;
    const items = Array.from({ length: end - start }, () => clonePlacement(supplied));
    replacePieceRange(node, start, end - start, insertPiece(node, items));
    return node.proxy;
  },
  copyWithin(targetArg, startArg, endArg) {
    const node = mutatorNode(this);
    if (node === void 0)
      return Reflect.apply(Array.prototype.copyWithin, this, [targetArg, startArg, endArg]);
    const length = arrayLength(arrayOverlay(node));
    const target = clampIndex(toIntegerOrInfinity(targetArg), length);
    const start = clampIndex(toIntegerOrInfinity(startArg), length);
    const end = endArg === void 0 ? length : clampIndex(toIntegerOrInfinity(endArg), length);
    const count = Math.min(Math.max(end - start, 0), length - target);
    const values = Array.from({ length: count }, (_, offset) => clonePlacement(getArrayIndex(node, start + offset)));
    replacePieceRange(node, target, count, insertPiece(node, values));
    return node.proxy;
  }
};
function sortTokenSource(token, sources) {
  return token < 0 ? sources[-token - 1] : void 0;
}
function sortTokenIndex(token, indices) {
  return token < 0 ? indices[-token - 1] : token;
}
function publicSortValue(node, token, sources, indices) {
  const overlay = arrayOverlay(node);
  const source = sortTokenSource(token, sources);
  const sourceIndex = sortTokenIndex(token, indices);
  const overrideIndex = source === void 0 ? overlay.baseOverrides?.get(sourceIndex) : overlay.insertOverrides?.get(source)?.get(sourceIndex);
  const value2 = overrideIndex !== void 0 ? storedValue(node.context, overrideIndex) : source === void 0 ? nodeBase(node)[sourceIndex] : storedValue(node.context, source.refs[sourceIndex]);
  if (!isContainer2(value2))
    return value2;
  return createNode(node.context, value2, node, source === void 0 ? 1 : 2, sourceIndex, source, source !== void 0 || (overlay.baseOverrides?.has(sourceIndex) ?? false)).proxy;
}
function restoreSortOverride(node, token, sources, indices, baseSnapshot, insertSnapshots) {
  const overlay = arrayOverlay(node);
  const source = sortTokenSource(token, sources);
  const sourceIndex = sortTokenIndex(token, indices);
  if (source === void 0) {
    const existingIndex2 = overlay.baseOverrides?.get(sourceIndex);
    const snapshotValue2 = baseSnapshot.get(sourceIndex);
    if (snapshotValue2 !== void 0) {
      if (existingIndex2 === void 0)
        baseOverridesForWrite(overlay).set(sourceIndex, storeValue(node.context, snapshotValue2));
      else
        overlay.baseOverrides.set(sourceIndex, replaceStoredValue(node.context, existingIndex2, snapshotValue2));
    } else {
      if (existingIndex2 !== void 0)
        releaseStoredValue(node.context, existingIndex2);
      overlay.baseOverrides?.delete(sourceIndex);
    }
    return;
  }
  let overrides = overlay.insertOverrides?.get(source);
  const existingIndex = overrides?.get(sourceIndex);
  const snapshotValue = insertSnapshots.get(source)?.get(sourceIndex);
  if (snapshotValue !== void 0) {
    if (overrides === void 0) {
      overrides = /* @__PURE__ */ new Map();
      insertOverridesForWrite(overlay).set(source, overrides);
    }
    if (existingIndex === void 0)
      overrides.set(sourceIndex, storeValue(node.context, snapshotValue));
    else
      overrides.set(sourceIndex, replaceStoredValue(node.context, existingIndex, snapshotValue));
  } else {
    if (existingIndex !== void 0)
      releaseStoredValue(node.context, existingIndex);
    overrides?.delete(sourceIndex);
    if (overrides?.size === 0)
      overlay.insertOverrides?.delete(source);
  }
}
function sameSortTokenAt(overlay, logicalIndex, token, sources, indices) {
  const piece = locatePiece(overlay, logicalIndex);
  const sourceIndex = piece.start + piece.step * overlay.locatedOffset;
  const tokenSource = sortTokenSource(token, sources);
  return sourceIndex === sortTokenIndex(token, indices) && (piece.kind === "base" && tokenSource === void 0 || piece.kind === "insert" && piece.source === tokenSource);
}
function deduplicateArrayEntries(node) {
  const overlay = arrayOverlay(node);
  const seenBase = /* @__PURE__ */ new Set();
  const seenInsert = /* @__PURE__ */ new Map();
  const next = [];
  let duplicated = false;
  for (const piece of piecesOf(overlay)) {
    for (let offset = 0; offset < piece.length; offset++) {
      const sourceIndex = piece.start + piece.step * offset;
      let seen;
      if (piece.kind === "base") {
        seen = seenBase.has(sourceIndex);
        seenBase.add(sourceIndex);
      } else {
        let indices = seenInsert.get(piece.source);
        if (indices === void 0) {
          indices = /* @__PURE__ */ new Set();
          seenInsert.set(piece.source, indices);
        }
        seen = indices.has(sourceIndex);
        indices.add(sourceIndex);
      }
      if (seen) {
        duplicated = true;
        appendMergedPiece(next, insertPiece(node, [clonePlacementStored(entryValueAt(node, piece, sourceIndex), node.context)])[0]);
      } else
        appendMergedPiece(next, singletonPiece(piece, sourceIndex));
    }
  }
  if (!duplicated)
    return;
  replaceAllPieces(overlay, next);
  overlay.structural = true;
  overlay.generation += 1;
  overlay.plan = void 0;
  markDirty(node);
}
function piecesFromSortOrder(order, sources, indices) {
  const pieces = [];
  for (const token of order) {
    const source = token < 0 ? sources[-token - 1] : void 0;
    const sourceIndex = token < 0 ? indices[-token - 1] : token;
    const previous = pieces.at(-1);
    const sameSource = previous !== void 0 && (source === void 0 && previous.kind === "base" || source !== void 0 && previous.kind === "insert" && previous.source === source);
    if (previous !== void 0 && sameSource) {
      if (previous.length === 1) {
        const step = sourceIndex - previous.start;
        if (step === 1 || step === -1) {
          previous.step = step;
          previous.length = 2;
          continue;
        }
      } else if (previous.start + previous.step * previous.length === sourceIndex) {
        previous.length += 1;
        continue;
      }
    }
    pieces.push(source === void 0 ? { kind: "base", start: sourceIndex, length: 1, step: 1 } : { kind: "insert", source, start: sourceIndex, length: 1, step: 1 });
  }
  return pieces;
}
function appendMergedPiece(pieces, piece) {
  const previous = pieces.at(-1);
  const sameSource = previous !== void 0 && previous.kind === piece.kind && (previous.kind === "base" || previous.source === piece.source);
  if (previous !== void 0 && sameSource && previous.length === 1 && piece.length === 1) {
    const step = piece.start - previous.start;
    if (step === 1 || step === -1) {
      previous.step = step;
      previous.length = 2;
      return;
    }
  }
  if (previous !== void 0 && sameSource && previous.step === piece.step && previous.start + previous.step * previous.length === piece.start) {
    previous.length += piece.length;
  } else
    pieces.push(piece);
}
function singletonPiece(piece, sourceIndex) {
  return piece.kind === "base" ? { kind: "base", start: sourceIndex, length: 1, step: 1 } : { kind: "insert", source: piece.source, start: sourceIndex, length: 1, step: 1 };
}
function clonePlacement(value2) {
  const proxyNode = isContainer2(value2) ? Reflect.get(value2, NODE) : void 0;
  return proxyNode === void 0 ? copyJson(value2) : clonePlacementNode(proxyNode);
}
function cloneNode(node) {
  assertReadable(node.context);
  if (Array.isArray(nodeBase(node))) {
    const overlay = arrayOverlay(node);
    const result2 = [];
    for (const piece of piecesOf(overlay)) {
      for (let offset = 0; offset < piece.length; offset++) {
        const sourceIndex = piece.start + piece.step * offset;
        result2.push(cloneStored(entryValueAt(node, piece, sourceIndex), node.context));
      }
    }
    return result2;
  }
  const result = Object.create(Object.getPrototypeOf(nodeBase(node)));
  for (const key of ownKeys(node))
    defineData3(result, key, cloneStored(objectValue(node, key), node.context));
  return result;
}
function cloneStored(value2, context) {
  if (!isContainer2(value2))
    return value2;
  const node = context.rawNodes?.get(value2);
  return node === void 0 || !node.dirty && !node.subtreeDirty ? value2 : cloneNode(node);
}
function clonePlacementNode(node) {
  assertReadable(node.context);
  if (Array.isArray(nodeBase(node))) {
    const overlay = arrayOverlay(node);
    const result2 = [];
    for (const piece of piecesOf(overlay)) {
      for (let offset = 0; offset < piece.length; offset++) {
        const sourceIndex = piece.start + piece.step * offset;
        result2.push(clonePlacementStored(entryValueAt(node, piece, sourceIndex), node.context));
      }
    }
    return result2;
  }
  const result = Object.create(Object.getPrototypeOf(nodeBase(node)));
  for (const key of ownKeys(node))
    defineData3(result, key, clonePlacementStored(objectValue(node, key), node.context));
  return result;
}
function clonePlacementStored(value2, context) {
  if (!isContainer2(value2))
    return copyJson(value2);
  const node = context.rawNodes?.get(value2);
  return node === void 0 ? copyJson(value2) : clonePlacementNode(node);
}
function defineData3(target, key, value2) {
  DATA_DESCRIPTOR3.value = value2;
  Object.defineProperty(target, key, DATA_DESCRIPTOR3);
  DATA_DESCRIPTOR3.value = void 0;
}
function emitOperations(context) {
  const simple = emitSimpleObjectOperations(context);
  if (simple !== void 0)
    return simple;
  const operations = [];
  const forcedFolds = /* @__PURE__ */ new Map();
  const emissionPaths = /* @__PURE__ */ new Map();
  const denseIndices = /* @__PURE__ */ new Map();
  for (const node of context.dirty) {
    recordDenseArrayPosition(node, denseIndices);
    if (Array.isArray(nodeBase(node))) {
      const overlay = arrayOverlay(node);
      if (!overlay.structural && (overlay.baseOverrides?.size ?? 0) > 0) {
        let candidates = denseIndices.get(node);
        if (candidates === void 0) {
          candidates = { indices: [], bits: void 0, length: nodeBase(node).length };
          denseIndices.set(node, candidates);
        }
        for (const index of overlay.baseOverrides.keys())
          addDenseCandidate(candidates, index);
      }
    }
  }
  const denseRegions = /* @__PURE__ */ new Map();
  for (const [array, candidates] of denseIndices) {
    const path = resolvePath(array);
    if (path === void 0 || path.some((segment) => typeof segment === "string" && RESERVED_SEGMENTS.has(segment))) {
      continue;
    }
    const regions = buildDenseRegions(candidates);
    if (regions.length > 0)
      denseRegions.set(array, regions);
  }
  for (const node of context.dirty) {
    const path = resolvePath(node);
    if (path === void 0)
      continue;
    if (hasCoveringDenseRegion(node, path, denseRegions))
      continue;
    emissionPaths.set(node, path);
    if (!Array.isArray(nodeBase(node)) && hasReservedMutation(node))
      forcedFolds.set(node, path);
    const reservedAt = path.findIndex((segment) => typeof segment === "string" && RESERVED_SEGMENTS.has(segment));
    if (reservedAt >= 0) {
      let ancestor = node;
      for (let depth = path.length; depth > reservedAt; depth--)
        ancestor = nodeParent(ancestor);
      forcedFolds.set(ancestor, path.slice(0, reservedAt));
    }
  }
  for (const [node, path] of forcedFolds)
    emissionPaths.set(node, path);
  for (const node of denseRegions.keys()) {
    const path = resolvePath(node);
    if (path !== void 0 && !hasCoveringDenseRegion(node, path, denseRegions))
      emissionPaths.set(node, path);
  }
  let maxDepth = 0;
  for (const path of emissionPaths.values())
    maxDepth = Math.max(maxDepth, path.length);
  const buckets = Array.from({ length: maxDepth + 1 }, () => []);
  for (const [node, path] of emissionPaths)
    buckets[path.length].push(node);
  const folded = /* @__PURE__ */ new Set();
  for (const bucket of buckets) {
    for (const node of bucket) {
      const path = emissionPaths.get(node);
      if (hasPlacementAncestor(node) || hasFoldedAncestor(node, folded))
        continue;
      if (forcedFolds.has(node)) {
        emitSet(operations, path, cloneNode(node));
        folded.add(node);
        continue;
      }
      if (Array.isArray(nodeBase(node)))
        emitArrayOperations(node, path, operations, denseRegions.get(node));
      else
        emitObjectOperations(node, path, operations);
      if (operations.length > MAX_DELTA_OPERATIONS) {
        locatedDenseArray = void 0;
        return [["r", cloneNode(context.root)]];
      }
    }
  }
  locatedDenseArray = void 0;
  return operations;
}
function emitSimpleObjectOperations(context) {
  const nodes = [];
  for (const node of context.dirty) {
    if (Array.isArray(nodeBase(node)) || hasReservedMutation(node) || hasPlacementAncestor(node))
      return void 0;
    for (let parent = nodeParent(node); parent !== void 0; parent = nodeParent(parent)) {
      if (Array.isArray(nodeBase(parent)))
        return void 0;
    }
    const path = resolvePath(node);
    if (path === void 0)
      continue;
    for (const segment of path) {
      if (typeof segment === "string" && RESERVED_SEGMENTS.has(segment))
        return void 0;
    }
    nodes.push(node);
    if (nodes.length > MAX_SIMPLE_OBJECT_NODES)
      return void 0;
  }
  for (let index = 1; index < nodes.length; index++) {
    const node = nodes[index];
    const depth = node.preparedPath.length;
    let at = index;
    while (at > 0 && nodes[at - 1].preparedPath.length > depth) {
      nodes[at] = nodes[at - 1];
      at -= 1;
    }
    nodes[at] = node;
  }
  const operations = [];
  let canMaterializeDirectly = true;
  for (const node of nodes) {
    if (emitObjectOperations(node, node.preparedPath, operations))
      canMaterializeDirectly = false;
    if (operations.length > MAX_DELTA_OPERATIONS)
      return [["r", cloneNode(context.root)]];
  }
  context.simpleObjectMaterialization = canMaterializeDirectly;
  return operations;
}
var locatedDenseArray;
var locatedDenseIndex = 0;
function locateDenseArrayPosition(node) {
  let child = node;
  for (let parent = nodeParent(child); parent !== void 0; parent = nodeParent(child)) {
    if (Array.isArray(nodeBase(parent))) {
      const overlay = arrayOverlay(parent);
      if (child.parentKind !== 1 || overlay.structural)
        return false;
      const sourceIndex = child.parentKey;
      const valueIndex = overlay.baseOverrides?.get(sourceIndex);
      const current = valueIndex === void 0 ? nodeBase(parent)[sourceIndex] : storedValue(parent.context, valueIndex);
      if (current !== nodeBase(child))
        return false;
      locatedDenseArray = parent;
      locatedDenseIndex = sourceIndex;
      return true;
    }
    child = parent;
  }
  return false;
}
function hasCoveringDenseRegion(node, path, denseRegions) {
  for (let parent = nodeParent(node); parent !== void 0; parent = nodeParent(parent)) {
    const regions = denseRegions.get(parent);
    if (regions === void 0)
      continue;
    const parentPath = resolvePath(parent);
    if (parentPath === void 0 || path.length <= parentPath.length)
      continue;
    let matches = true;
    for (let index2 = 0; index2 < parentPath.length; index2++) {
      if (path[index2] !== parentPath[index2]) {
        matches = false;
        break;
      }
    }
    if (!matches)
      continue;
    const index = path[parentPath.length];
    if (typeof index === "number" && regionContaining(regions, index))
      return true;
  }
  return false;
}
function addDenseCandidate(candidates, index) {
  if (candidates.bits !== void 0) {
    candidates.bits[index] = 1;
    return;
  }
  candidates.indices.push(index);
  if (candidates.indices.length < 256)
    return;
  candidates.bits = new Uint8Array(candidates.length);
  for (const existing of candidates.indices)
    candidates.bits[existing] = 1;
  candidates.indices.length = 0;
}
function recordDenseArrayPosition(node, groups) {
  if (!locateDenseArrayPosition(node))
    return;
  let candidates = groups.get(locatedDenseArray);
  if (candidates === void 0) {
    candidates = { indices: [], bits: void 0, length: nodeBase(locatedDenseArray).length };
    groups.set(locatedDenseArray, candidates);
  }
  addDenseCandidate(candidates, locatedDenseIndex);
}
function buildDenseRegions(candidates) {
  if (candidates.bits === void 0)
    return [];
  const regions = [];
  const bits = candidates.bits;
  for (let at = 0; at < bits.length; ) {
    while (at < bits.length && bits[at] === 0)
      at += 1;
    if (at === bits.length)
      break;
    const start = at;
    let end = at;
    let count = 0;
    let gap = 0;
    while (at < bits.length) {
      if (bits[at] !== 0) {
        count += 1;
        end = at;
        gap = 0;
      } else if (++gap > 1)
        break;
      at += 1;
    }
    const length = end - start + 1;
    if (count >= 256 && count * 2 >= length)
      regions.push({ start, length });
  }
  return regions;
}
function regionContaining(regions, index) {
  for (const region of regions)
    if (index >= region.start && index < region.start + region.length)
      return true;
  return false;
}
function hasReservedMutation(node) {
  if (node.writeKey !== void 0 && RESERVED_SEGMENTS.has(node.writeKey))
    return true;
  if (node.deleteKey !== void 0 && RESERVED_SEGMENTS.has(node.deleteKey))
    return true;
  if (node.writes !== void 0) {
    for (const key of node.writes.keys())
      if (RESERVED_SEGMENTS.has(key))
        return true;
  }
  if (node.deletes !== void 0) {
    for (const key of node.deletes)
      if (RESERVED_SEGMENTS.has(key))
        return true;
  }
  return false;
}
function hasFoldedAncestor(node, folded) {
  for (let parent = nodeParent(node); parent !== void 0; parent = nodeParent(parent))
    if (folded.has(parent))
      return true;
  return false;
}
function hasPlacementAncestor(node) {
  for (let current = node; current !== void 0; current = nodeParent(current)) {
    if (nodeParent(current) !== void 0 && current.parentPlacement)
      return true;
  }
  return false;
}
function emitObjectWrite(node, path, operations, key, value2) {
  const nextPath = [...path, key];
  const appended = node.appends?.get(key);
  if (appended !== void 0) {
    operations.push(["a", nextPath, appended]);
    return false;
  }
  const before = node.readded?.has(key) || !Object.hasOwn(nodeBase(node), key) ? void 0 : nodeBase(node)[key];
  const after = cloneStored(value2, node.context);
  const emitted = emitChangedValue(operations, nextPath, before, after);
  return isContainer2(before) && isContainer2(after) && !emitted;
}
function emitObjectOperations(node, path, operations) {
  if (node.readded !== void 0) {
    for (const key of node.readded) {
      if (Object.hasOwn(nodeBase(node), key))
        operations.push(["d", [...path, key]]);
    }
  }
  let normalizedContainerWrite = false;
  if (node.writeKey !== void 0)
    normalizedContainerWrite = emitObjectWrite(node, path, operations, node.writeKey, objectValue(node, node.writeKey));
  if (node.writes !== void 0) {
    for (const [key, valueIndex] of node.writes) {
      if (operations.length > MAX_DELTA_OPERATIONS)
        return normalizedContainerWrite;
      if (emitObjectWrite(node, path, operations, key, storedValue(node.context, valueIndex)))
        normalizedContainerWrite = true;
    }
  }
  if (node.deleteKey !== void 0 && Object.hasOwn(nodeBase(node), node.deleteKey)) {
    operations.push(["d", [...path, node.deleteKey]]);
  }
  if (node.deletes !== void 0) {
    for (const key of node.deletes) {
      if (operations.length > MAX_DELTA_OPERATIONS)
        return normalizedContainerWrite;
      if (Object.hasOwn(nodeBase(node), key))
        operations.push(["d", [...path, key]]);
    }
  }
  return normalizedContainerWrite;
}
function buildArrayPlan(node) {
  const overlay = arrayOverlay(node);
  if (overlay.plan !== void 0)
    return overlay.plan;
  const base = nodeBase(node);
  const pieces = piecesOf(overlay);
  overlay.plan = orderedArrayPlan(base.length, pieces) ?? elementArrayPlan(base.length, pieces);
  return overlay.plan;
}
function orderedArrayPlan(baseLength, pieces) {
  const ranges = [];
  for (const piece of pieces) {
    if (piece.kind !== "base" || piece.length === 0)
      continue;
    if (piece.step !== 1 && piece.length > 1)
      return void 0;
    if (ranges.length > 0 && piece.start <= ranges[ranges.length - 1])
      return void 0;
    ranges.push(piece.start, piece.start + piece.length - 1);
  }
  const removeRuns = [];
  let end = baseLength;
  for (let index = ranges.length - 2; index >= -2; index -= 2) {
    const start = index >= 0 ? ranges[index + 1] + 1 : 0;
    if (end > start)
      removeRuns.push(start, end - start);
    if (index >= 0)
      end = ranges[index];
  }
  return { removeRuns, permutation: void 0, insertRuns: insertRunsOf(pieces) };
}
function elementArrayPlan(baseLength, pieces) {
  const retained = new Uint8Array(baseLength);
  const targetBase = [];
  for (const piece of pieces) {
    if (piece.kind !== "base")
      continue;
    for (let offset = 0; offset < piece.length; offset++) {
      const index = piece.start + piece.step * offset;
      retained[index] = 1;
      targetBase.push(index);
    }
  }
  const removeRuns = [];
  for (let end = baseLength; end > 0; ) {
    if (retained[end - 1] !== 0) {
      end -= 1;
      continue;
    }
    let start = end - 1;
    while (start > 0 && retained[start - 1] === 0)
      start -= 1;
    removeRuns.push(start, end - start);
    end = start;
  }
  const retainedBase = [];
  for (let index = 0; index < retained.length; index++)
    if (retained[index] !== 0)
      retainedBase.push(index);
  let permutation;
  if (targetBase.some((value2, index) => value2 !== retainedBase[index])) {
    const positions = new Map(retainedBase.map((value2, index) => [value2, index]));
    permutation = targetBase.map((value2) => positions.get(value2));
  }
  return { removeRuns, permutation, insertRuns: insertRunsOf(pieces) };
}
function insertRunsOf(pieces) {
  const insertRuns = [];
  let logicalIndex = 0;
  for (let pieceIndex = 0; pieceIndex < pieces.length; ) {
    const piece = pieces[pieceIndex];
    if (piece.kind === "base") {
      logicalIndex += piece.length;
      pieceIndex += 1;
      continue;
    }
    const startPiece = pieceIndex;
    while (pieceIndex < pieces.length && pieces[pieceIndex].kind === "insert") {
      logicalIndex += pieces[pieceIndex].length;
      pieceIndex += 1;
    }
    insertRuns.push(logicalIndex - rangeLength(pieces, startPiece, pieceIndex), startPiece, pieceIndex);
  }
  return insertRuns;
}
function rangeLength(pieces, start, end) {
  let length = 0;
  for (let index = start; index < end; index++)
    length += pieces[index].length;
  return length;
}
function emitArrayOperations(node, path, operations, denseRegions) {
  const overlay = arrayOverlay(node);
  const base = nodeBase(node);
  if (denseRegions !== void 0) {
    for (const region of denseRegions) {
      if (operations.length > MAX_DELTA_OPERATIONS)
        return;
      operations.push(["p", path, region.start, region.length, cloneArrayRegion(node, region)]);
    }
  }
  if (overlay.structural) {
    const plan = buildArrayPlan(node);
    for (let index = 0; index < plan.removeRuns.length; index += 2) {
      if (operations.length > MAX_DELTA_OPERATIONS)
        return;
      operations.push(["p", path, plan.removeRuns[index], plan.removeRuns[index + 1], []]);
    }
    if (plan.permutation !== void 0)
      operations.push(["m", path, plan.permutation]);
    const pieces = piecesOf(overlay);
    for (let run2 = 0; run2 < plan.insertRuns.length; run2 += 3) {
      if (operations.length > MAX_DELTA_OPERATIONS)
        return;
      const logicalIndex = plan.insertRuns[run2];
      const items = [];
      for (let pieceIndex = plan.insertRuns[run2 + 1]; pieceIndex < plan.insertRuns[run2 + 2]; pieceIndex++) {
        const piece = pieces[pieceIndex];
        for (let offset = 0; offset < piece.length; offset++) {
          const sourceIndex = piece.start + piece.step * offset;
          items.push(cloneStored(entryValueAt(node, piece, sourceIndex), node.context));
        }
      }
      operations.push(["p", path, logicalIndex, 0, items]);
    }
  }
  for (const [baseIndex, valueIndex] of overlay.baseOverrides ?? []) {
    if (operations.length > MAX_DELTA_OPERATIONS)
      return;
    const index = findEntryIndex(overlay, 1, baseIndex, void 0);
    if (index === void 0 || denseRegions !== void 0 && regionContaining(denseRegions, index))
      continue;
    emitChangedValue(operations, [...path, index], base[baseIndex], cloneStored(storedValue(node.context, valueIndex), node.context));
  }
}
function cloneArrayRegion(node, region) {
  const overlay = arrayOverlay(node);
  const result = [];
  for (let index = region.start; index < region.start + region.length; index++) {
    const piece = locatePiece(overlay, index);
    const sourceIndex = piece.start + piece.step * overlay.locatedOffset;
    result.push(cloneStored(entryValueAt(node, piece, sourceIndex), node.context));
  }
  return result;
}
function emitChangedValue(operations, path, before, after) {
  if (!isContainer2(after) && before === after)
    return false;
  if (isContainer2(before) && isContainer2(after) && equalTrustedJson(before, after))
    return false;
  if (typeof before === "string" && typeof after === "string") {
    if (after.length > before.length && after.slice(0, before.length) === before) {
      operations.push(["a", path, ownedSlice(after, before.length)]);
      return true;
    }
    const shared = overlap(before, after, 65536);
    if (shared > 0) {
      operations.push(["t", path, before.length - shared]);
      if (after.length > shared)
        operations.push(["a", path, ownedSlice(after, shared)]);
      return true;
    }
  }
  operations.push(["s", path, after]);
  return true;
}
function emitSet(operations, path, value2) {
  if (path.length === 0)
    operations.push(["r", value2]);
  else
    operations.push(["s", path, value2]);
}
function resolvePath(node) {
  if (node.preparedPath !== void 0)
    return node.preparedPath;
  const parent = nodeParent(node);
  if (parent === void 0) {
    node.preparedPath = [];
    return node.preparedPath;
  }
  const parentPath = resolvePath(parent);
  if (parentPath === void 0)
    return void 0;
  if (node.parentKind === 0) {
    const key = node.parentKey;
    if (!objectHas(parent, key) || objectValue(parent, key) !== nodeBase(node))
      return void 0;
    node.preparedPath = [...parentPath, key];
    return node.preparedPath;
  }
  const overlay = arrayOverlay(parent);
  const index = findEntryIndex(overlay, node.parentKind, node.parentKey, node.parentSource);
  if (index === void 0)
    return void 0;
  const piece = locatePiece(overlay, index);
  if (entryValueAt(parent, piece, node.parentKey) !== nodeBase(node))
    return void 0;
  node.preparedPath = [...parentPath, index];
  return node.preparedPath;
}
function ensurePieceLocations(overlay) {
  if (overlay.baseLocations !== void 0)
    return;
  overlay.baseLocations = [];
  overlay.insertLocations = /* @__PURE__ */ new Map();
  let logicalStart = 0;
  for (const piece of piecesOf(overlay)) {
    const last = piece.start + piece.step * (piece.length - 1);
    const location = {
      piece,
      logicalStart,
      minimum: Math.min(piece.start, last),
      maximum: Math.max(piece.start, last)
    };
    if (piece.kind === "base")
      overlay.baseLocations.push(location);
    else {
      let locations = overlay.insertLocations.get(piece.source);
      if (locations === void 0) {
        locations = [];
        overlay.insertLocations.set(piece.source, locations);
      }
      locations.push(location);
    }
    logicalStart += piece.length;
  }
  const byMinimum = (left, right) => left.minimum - right.minimum;
  overlay.baseLocations.sort(byMinimum);
  for (const locations of overlay.insertLocations.values())
    locations.sort(byMinimum);
}
function findEntryIndex(overlay, kind, sourceIndex, source) {
  if (kind === 1 && !overlay.structural)
    return sourceIndex;
  ensurePieceLocations(overlay);
  const locations = kind === 1 ? overlay.baseLocations : overlay.insertLocations.get(source);
  if (locations === void 0)
    return void 0;
  let low = 0;
  let high = locations.length;
  while (low < high) {
    const middle = low + high >>> 1;
    if (locations[middle].minimum <= sourceIndex)
      low = middle + 1;
    else
      high = middle;
  }
  const location = locations[low - 1];
  if (location === void 0 || sourceIndex > location.maximum)
    return void 0;
  const offset = (sourceIndex - location.piece.start) / location.piece.step;
  return offset >= 0 && offset < location.piece.length ? location.logicalStart + offset : void 0;
}
function ensureOperations(context) {
  if (context.ops !== void 0)
    return context.ops;
  assertReadable(context);
  if (context.replacement) {
    const base = context.tracker.deref()?.replacementBase(context);
    context.replacementNoop = base !== void 0 && equalTrustedJson(base, nodeBase(context.root));
    context.ops = context.replacementNoop ? [] : [["r", nodeBase(context.root)]];
  } else
    context.ops = emitOperations(context);
  return context.ops;
}
function equalTrustedJson(left, right) {
  if (left === right)
    return true;
  if (!isContainer2(left) || !isContainer2(right) || Array.isArray(left) !== Array.isArray(right))
    return false;
  if (Array.isArray(left)) {
    const other2 = right;
    if (left.length !== other2.length)
      return false;
    for (let index = 0; index < left.length; index++)
      if (!equalTrustedJson(left[index], other2[index]))
        return false;
    return true;
  }
  const other = right;
  const keys = Object.keys(left);
  if (keys.length !== Object.keys(other).length)
    return false;
  for (const key of keys)
    if (!Object.hasOwn(other, key) || !equalTrustedJson(left[key], other[key]))
      return false;
  return true;
}
function abortContext(context) {
  if (context.status.value === "aborted" || context.status.value === "consumed" || context.status.value === "stale")
    return;
  context.status.value = "aborted";
  clearContext(context);
}
function releaseOverlayReferences(context) {
  context.tracker.deref()?.releaseContext(context);
  if (locatedDenseArray?.context === context)
    locatedDenseArray = void 0;
  context.overlayReleased = true;
  context.dirty.length = 0;
  context.nodes.length = 0;
  context.rawNodes = void 0;
  context.ops = void 0;
  context.root = void 0;
  context.bases = void 0;
  context.stored = void 0;
  context.baseValue = void 0;
}
function clearContext(context) {
  context.tracker.deref()?.releaseContext(context);
  if (locatedDenseArray?.context === context)
    locatedDenseArray = void 0;
  for (const node of context.nodes) {
    if (Array.isArray(node.target))
      node.target.length = 0;
    Reflect.deleteProperty(node.target, NODE);
    node.writes?.clear();
    node.deletes?.clear();
    node.readded?.clear();
    if (node.array?.pieces !== void 0)
      node.array.pieces.length = 0;
    if (node.array !== void 0) {
      node.array.root = void 0;
      node.array.baseLocations = void 0;
      node.array.insertLocations = void 0;
    }
    node.array?.baseOverrides?.clear();
    node.array?.insertOverrides?.clear();
    node.parentSource = void 0;
    node.target = RELEASED;
    node.proxy = RELEASED;
    node.writeKey = void 0;
    node.writeValue = void 0;
    node.writes = void 0;
    node.deleteKey = void 0;
    node.deletes = void 0;
    node.readded = void 0;
    node.array = void 0;
    node.subtreeDirty = void 0;
    node.preparedPath = void 0;
  }
  context.dirty.length = 0;
  context.nodes.length = 0;
  context.rawNodes = void 0;
  context.ops = void 0;
  context.root = void 0;
  context.bases = void 0;
  context.stored = void 0;
  context.baseValue = void 0;
  context.overlayReleased = true;
}
function isContainer2(value2) {
  return value2 !== null && typeof value2 === "object";
}

// node_modules/@earendil-works/chord/dist/delta/pending.js
var MAX_PENDING_OPS = 1e4;
var EMPTY = { kind: "empty" };
var REPLACE = { kind: "replace" };
var NO_OPS = { kind: "ops", ops: [] };
var REPLACE_TAKE = { kind: "replace" };
var PendingOps = class {
  #state = EMPTY;
  /** Queue the ops of one commit. */
  push(ops) {
    if (ops.length === 0)
      return;
    const state = this.#state;
    if (ops[0][0] === "r") {
      this.#state = { kind: "batch", ops };
      return;
    }
    switch (state.kind) {
      case "empty":
        this.#state = { kind: "batch", ops };
        return;
      case "batch": {
        const folding = { kind: "folding", ops: [], leaves: /* @__PURE__ */ new Map() };
        this.#state = folding;
        if (this.#fold(state.ops, folding))
          this.#fold(ops, folding);
        return;
      }
      case "folding":
        this.#fold(ops, state);
        return;
      case "replace":
        return;
    }
  }
  /**
   * Pending ops after folding; 1 once overflowed (the replacement the owner sends). One batch is counted as received,
   * so a single commit larger than `MAX_PENDING_OPS` counts in full until a second one arrives and overflows.
   */
  get size() {
    const state = this.#state;
    if (state.kind === "empty")
      return 0;
    return state.kind === "replace" ? 1 : state.ops.length;
  }
  /** Hand over everything pending and start empty. */
  take() {
    const state = this.#state;
    this.#state = EMPTY;
    switch (state.kind) {
      case "empty":
        return NO_OPS;
      case "batch":
      case "folding":
        return { kind: "ops", ops: state.ops };
      case "replace":
        return REPLACE_TAKE;
    }
  }
  /** Fold `ops` into `folding`; false once the queue overflowed into `replace`. */
  #fold(ops, folding) {
    for (const op of ops) {
      switch (op[0]) {
        case "r":
          folding.ops.length = 0;
          folding.leaves.clear();
          break;
        case "a":
          if (mergeLeaf(op, folding))
            continue;
          break;
        case "s":
          if (isPrimitive(op[2])) {
            if (mergeLeaf(op, folding))
              continue;
          } else if (folding.leaves.size > 0)
            folding.leaves.clear();
          break;
        default:
          if (folding.leaves.size > 0)
            folding.leaves.clear();
      }
      folding.ops.push(op);
      if (folding.ops.length > MAX_PENDING_OPS) {
        this.#state = REPLACE;
        return false;
      }
    }
    return true;
  }
};
var isPrimitive = (value2) => value2 === null || typeof value2 !== "object";
function mergeLeaf(op, folding) {
  const key = pathKey(op[1]);
  const at = folding.leaves.get(key);
  if (at !== void 0) {
    const merged = merge(folding.ops[at], op);
    if (merged !== void 0) {
      folding.ops[at] = merged;
      return true;
    }
  }
  folding.leaves.set(key, folding.ops.length);
  return false;
}
function pathKey(path) {
  return JSON.stringify(path);
}
function merge(previous, next) {
  if (next[0] === "s")
    return next;
  if (previous[0] === "a")
    return ["a", previous[1], previous[2] + next[2]];
  if (typeof previous[2] === "string")
    return ["s", previous[1], previous[2] + next[2]];
  return void 0;
}

// node_modules/@earendil-works/chord/dist/delta/index.js
var isObj = (value2) => value2 !== null && typeof value2 === "object";
function overlap(a, b, scan, probe = 64, maxCandidates = 8) {
  if (a.length === 0 || b.length === 0 || scan === 0)
    return 0;
  const tail = a.length > scan ? a.slice(a.length - scan) : a;
  for (const h of [Math.min(probe, b.length), 1]) {
    const head = b.slice(0, h);
    let tried = 0;
    for (let k = tail.indexOf(head); k !== -1; k = tail.indexOf(head, k + 1)) {
      if (++tried > maxCandidates)
        break;
      const n = tail.length - k;
      if (n <= b.length && tail.slice(k) === b.slice(0, n))
        return n;
    }
    if (h === 1)
      break;
  }
  return 0;
}
function ownedSlice(text, start, end = text.length) {
  return `${text.slice(start, end)} `.slice(0, -1);
}
var RESERVED_SEGMENTS = /* @__PURE__ */ new Set(["__proto__", "constructor", "prototype"]);
var UnsafePathError = class extends Error {
  // Not a parameter property: Node's --experimental-strip-types rejects those,
  // and these files are meant to run under it directly.
  segment;
  constructor(segment) {
    super(`unsafe path segment: ${String(segment)}`);
    this.segment = segment;
    this.name = "UnsafePathError";
  }
};
function assertValidOp(op) {
  if (!Array.isArray(op) || op.length === 0)
    throw new TypeError("op is not a tuple");
  switch (op[0]) {
    case "r":
      if (op.length !== 2)
        throw new TypeError("r arity");
      return;
    case "s":
      if (op.length !== 3)
        throw new TypeError("s arity");
      assertPathArg(op[1], true);
      return;
    case "d":
      if (op.length !== 2)
        throw new TypeError("d arity");
      assertPathArg(op[1], true);
      return;
    case "a":
      if (op.length !== 3 || typeof op[2] !== "string")
        throw new TypeError("a shape");
      assertPathArg(op[1], true);
      return;
    case "t":
      if (op.length !== 3 || !Number.isInteger(op[2]) || op[2] < 0)
        throw new TypeError("t shape");
      assertPathArg(op[1], true);
      return;
    case "p": {
      if (op.length !== 5)
        throw new TypeError("p arity");
      assertPathArg(op[1]);
      if (!Number.isInteger(op[2]) || op[2] < 0)
        throw new TypeError("p index");
      if (!Number.isInteger(op[3]) || op[3] < 0)
        throw new TypeError("p remove");
      if (!Array.isArray(op[4]))
        throw new TypeError("p items");
      return;
    }
    case "m":
      if (op.length !== 3)
        throw new TypeError("m arity");
      assertPathArg(op[1]);
      assertPermutation(op[2]);
      return;
    // Silently skipping an unknown verb is how a newer producer's op vanishes.
    default:
      throw new TypeError(`unknown op verb: ${String(op[0])}`);
  }
}
function assertPathArg(p, nonEmpty = false) {
  if (!Array.isArray(p))
    throw new TypeError("path is not an array");
  if (nonEmpty && p.length === 0)
    throw new TypeError("path is empty");
  assertSafePath(p);
}
function assertPermutation(value2) {
  if (!Array.isArray(value2))
    throw new TypeError("m permutation is not an array");
  const seen = new Uint8Array(value2.length);
  for (const index of value2) {
    if (!Number.isInteger(index) || index < 0 || index >= value2.length || seen[index] !== 0) {
      throw new TypeError("m permutation is not a bijection");
    }
    seen[index] = 1;
  }
}
function assertSafePath(path) {
  for (const seg of path) {
    if (typeof seg === "string") {
      if (RESERVED_SEGMENTS.has(seg))
        throw new UnsafePathError(seg);
    } else if (!Number.isInteger(seg) || seg < 0) {
      throw new UnsafePathError(seg);
    }
  }
}
function assertIndexInRange(parent, index) {
  if (index > parent.length)
    throw new UnsafePathError(index);
}
var PathError = class extends Error {
  path;
  constructor(path) {
    super(`unresolvable path: ${JSON.stringify(path)}`);
    this.path = path;
    this.name = "PathError";
  }
};
function apply(target, ops) {
  return applyOps(target, ops);
}
function applyOps(target, ops) {
  let root = target;
  for (const op of ops) {
    assertValidOp(op);
    if (op[0] === "r") {
      root = op[1];
      continue;
    }
    const path = op[1];
    assertSafePath(path);
    if (op[0] === "p") {
      const target_ = path.length === 0 ? root : resolve(root, path);
      if (!Array.isArray(target_))
        throw new PathError(path);
      target_.splice(op[2], op[3]);
      const chunkSize = 1e4;
      for (let offset = 0; offset < op[4].length; offset += chunkSize) {
        target_.splice(op[2] + offset, 0, ...op[4].slice(offset, offset + chunkSize));
      }
      continue;
    }
    if (op[0] === "m") {
      const target_ = path.length === 0 ? root : resolve(root, path);
      if (!Array.isArray(target_) || target_.length !== op[2].length)
        throw new PathError(path);
      const previous = target_.slice();
      for (let index = 0; index < op[2].length; index++)
        target_[index] = previous[op[2][index]];
      continue;
    }
    const parent = resolve(root, path.slice(0, -1));
    const key = path[path.length - 1];
    if (Array.isArray(parent)) {
      if (typeof key !== "number")
        throw new UnsafePathError(key);
      assertIndexInRange(parent, key);
    }
    const write = (value2) => {
      Object.defineProperty(parent, key, { value: value2, writable: true, enumerable: true, configurable: true });
    };
    const read2 = () => Object.hasOwn(parent, key) ? parent[key] : void 0;
    switch (op[0]) {
      case "s":
        write(op[2]);
        break;
      case "d":
        if (Array.isArray(parent)) {
          if (typeof key !== "number" || key >= parent.length)
            throw new PathError(path);
          parent.splice(key, 1);
        } else
          delete parent[key];
        break;
      case "a": {
        const current = read2();
        if (typeof current !== "string")
          throw new PathError(path);
        write(`${current}${op[2]}`);
        break;
      }
      case "t": {
        const current = read2();
        if (typeof current !== "string")
          throw new PathError(path);
        write(current.slice(op[2]));
        break;
      }
    }
  }
  return root;
}
function applyImmutable(target, ops) {
  return applyImmutableBatches(target, [ops]);
}
function applyImmutableBatches(target, batches) {
  let root = target;
  const owned = /* @__PURE__ */ new WeakSet();
  for (const ops of batches) {
    for (const op of ops) {
      assertValidOp(op);
      if (op[0] === "r") {
        root = op[1];
        continue;
      }
      if (op[0] === "p") {
        const appended = appendCopy(root, op, owned);
        if (appended !== void 0) {
          root = appended;
          continue;
        }
      }
      root = copyContainers(root, op[0] === "p" || op[0] === "m" ? op[1] : op[1].slice(0, -1), owned);
      root = applyOps(root, [op]);
    }
  }
  return root;
}
function appendCopy(root, op, owned) {
  const [, path, index, deleteCount, items] = op;
  if (deleteCount !== 0)
    return void 0;
  let target = root;
  for (const segment of path) {
    const valid = typeof segment === "string" ? !RESERVED_SEGMENTS.has(segment) && isObj(target) && !Array.isArray(target) : Number.isInteger(segment) && segment >= 0 && Array.isArray(target);
    if (!valid || !Object.hasOwn(target, segment))
      return void 0;
    target = target[segment];
  }
  if (!Array.isArray(target) || owned.has(target) || index !== target.length)
    return void 0;
  const appended = target.concat(items);
  owned.add(appended);
  if (path.length === 0)
    return appended;
  const parentPath = path.slice(0, -1);
  const copiedRoot = copyContainers(root, parentPath, owned);
  Object.defineProperty(resolve(copiedRoot, parentPath), path[path.length - 1], {
    value: appended,
    writable: true,
    enumerable: true,
    configurable: true
  });
  return copiedRoot;
}
function copyContainers(root, path, owned) {
  const copy2 = (value2) => {
    if (Array.isArray(value2))
      return value2.slice();
    if (!isObj(value2))
      throw new PathError(path);
    return Object.getPrototypeOf(value2) === null ? Object.assign(/* @__PURE__ */ Object.create(null), value2) : { ...value2 };
  };
  if (!isObj(root))
    throw new PathError(path);
  let copiedRoot;
  if (owned.has(root))
    copiedRoot = root;
  else {
    copiedRoot = copy2(root);
    owned.add(copiedRoot);
  }
  let destination = copiedRoot;
  for (const segment of path) {
    if (!Object.hasOwn(destination, segment))
      throw new PathError(path);
    if (Array.isArray(destination) && typeof segment !== "number")
      throw new UnsafePathError(segment);
    const child = destination[segment];
    if (!isObj(child))
      throw new PathError(path);
    if (owned.has(child)) {
      destination = child;
      continue;
    }
    const copiedChild = copy2(child);
    Object.defineProperty(destination, segment, {
      value: copiedChild,
      writable: true,
      enumerable: true,
      configurable: true
    });
    owned.add(copiedChild);
    destination = copiedChild;
  }
  return copiedRoot;
}
function resolveValue(root, path) {
  let node = root;
  for (const seg of path) {
    if (!isObj(node))
      throw new PathError(path);
    if (Array.isArray(node) && typeof seg !== "number")
      throw new UnsafePathError(seg);
    if (!Object.hasOwn(node, seg))
      throw new PathError(path);
    node = node[seg];
  }
  return node;
}
function resolve(root, path) {
  const node = resolveValue(root, path);
  if (!isObj(node))
    throw new PathError(path);
  return node;
}

// node_modules/@earendil-works/chord/dist/watch.js
var STOPPED = { kind: "stopped" };
var ABORTED = { kind: "aborted" };
var ENDED = { kind: "ended" };
var WatchLifecycle = class {
  #detach;
  #report;
  #closed = Promise.withResolvers();
  #value;
  #listener;
  #started = false;
  #scheduled = false;
  #running = false;
  /** Set by `endAfterDelivery()`: the source sends nothing more; the watch ends `ended` once it delivered the rest. */
  #ending = false;
  /** Set once, by `#terminate()`. */
  #end;
  #abortSignal;
  #abortListener;
  constructor(value2, detach, report2) {
    this.#value = value2;
    this.#detach = detach;
    this.#report = report2;
  }
  get value() {
    return this.#value;
  }
  get closed() {
    return this.#closed.promise;
  }
  start(listener) {
    if (this.#started)
      throw new Error("Watch is already started");
    if (this.#end !== void 0)
      throw new Error("Watch is stopped");
    this.#started = true;
    this.#listener = listener;
    this.#schedule();
  }
  stop() {
    this.#terminate(STOPPED);
    return this.#closed.promise;
  }
  /** End the watch `aborted` when `signal` aborts; installed once. */
  observeAbort(signal) {
    if (this.#abortSignal !== void 0)
      throw new Error("Watch abort is already installed");
    if (this.#end !== void 0)
      return;
    this.#abortSignal = signal;
    this.#abortListener = () => this.abort();
    signal.addEventListener("abort", this.#abortListener, { once: true });
    if (signal.aborted)
      this.abort();
  }
  /** End the watch `aborted`: its acquisition context was aborted. */
  abort() {
    this.#terminate(ABORTED);
  }
  /**
   * End the watch with `end` at once, dropping what is pending: the source closed (`ended`), or failed for good
   * (`failed`). A failure the source may recover from is a `failed` call instead (`fail()`).
   */
  end(end) {
    this.#terminate(end);
  }
  /**
   * The source sends nothing more after its last frames, such as a retirement: take no more frames, deliver what is
   * pending, then end `ended`, after the running call returns, if one runs. Until then the watch stays attached, so
   * `end()`, `stop()`, an abort, and a throwing listener still end it first; a watch never started keeps what is
   * pending until one of them or `start()`.
   */
  endAfterDelivery() {
    if (this.#end !== void 0 || this.#ending)
      return;
    this.#ending = true;
    if (!this.#running && this.pendingContext === void 0)
      this.#terminate(ENDED);
  }
  /** Whether the watch still takes frames: it has not ended, and its source has not ended. */
  get open() {
    return this.#end === void 0 && !this.#ending;
  }
  /** Something became pending: deliver it once started, never inline. */
  pending() {
    if (this.#started)
      this.#schedule();
  }
  #schedule() {
    if (this.#scheduled || this.#running || this.#end !== void 0)
      return;
    this.#scheduled = true;
    queueMicrotask(() => {
      this.#scheduled = false;
      void this.#drain();
    });
  }
  /**
   * Deliver until nothing is pending; what arrives during a call is taken after it returns. A watch whose source ended
   * ends once it delivered the rest and its last call returned.
   */
  async #drain() {
    if (this.#running || this.#end !== void 0 || !this.#started)
      return;
    this.#running = true;
    try {
      while (this.#end === void 0) {
        const listener = this.#listener;
        if (listener === void 0)
          break;
        const frameContext = this.pendingContext;
        if (frameContext === void 0) {
          if (this.#ending)
            this.#terminate(ENDED);
          break;
        }
        const call = this.next();
        if (call.kind === "value")
          this.#value = call.value;
        try {
          await listener(call, withoutAbortSignal(frameContext));
        } catch (error) {
          if (this.#end === void 0) {
            this.#report?.(error);
            this.#terminate({ kind: "listener_error", error: toError(error) });
          }
          break;
        }
      }
    } finally {
      this.#running = false;
    }
  }
  /**
   * End the watch, once: detach, drop what is pending and every reference into the source, and settle `closed`. A
   * callback already running keeps running.
   */
  #terminate(end) {
    if (this.#end !== void 0)
      return;
    this.#end = end;
    const detach = this.#detach;
    this.#detach = void 0;
    this.#report = void 0;
    this.#listener = void 0;
    this.release();
    if (this.#abortListener !== void 0)
      this.#abortSignal?.removeEventListener("abort", this.#abortListener);
    this.#abortSignal = void 0;
    this.#abortListener = void 0;
    detach?.();
    this.#closed.resolve(end);
  }
};
function toError(error) {
  if (error instanceof Error)
    return error;
  try {
    return new Error(String(error));
  } catch {
    return new Error(Object.prototype.toString.call(error));
  }
}
var Watch = class extends WatchLifecycle {
  #ops = new PendingOps();
  /**
   * The source's call while it is the only frame pending: the call passes it on, with no allocation. A second frame
   * drops it, so its ops stay only as long as `PendingOps` keeps them (folded, or dropped by an overflow).
   */
  #lone;
  /** The newest frame's value and context, while a call is pending; the context also marks that one is. */
  #newestValue;
  #newestContext;
  /** A pending frame was a retirement. */
  #retired = false;
  /** The newest frame was a failure: the next call is this. */
  #failure;
  /** A failure came after the last value call: the next value call replaces the root, and ops are not kept. */
  #replace = false;
  /**
   * Queue the frame `call`. A value's ops turn the previous value into it, and `retired` says the document the watch
   * follows was retired, which the next value call reports however many frames it folds; a failure is `fail()`.
   */
  advance(call, context) {
    if (call.kind === "failed") {
      this.#fail(call, context);
      return;
    }
    if (!this.open)
      return;
    if (this.#replace) {
      this.#failure = void 0;
    } else {
      this.#lone = this.#newestContext === void 0 ? call : void 0;
      this.#ops.push(call.ops);
    }
    this.#newestValue = call.value;
    this.#newestContext = context;
    if (call.retired)
      this.#retired = true;
    this.pending();
  }
  /**
   * Queue a failure the source may recover from: the pending frames are dropped (`value` keeps the last delivered
   * value), the listener gets `{ kind: "failed", error }`, and the next value arrives as `[["r", value]]`.
   */
  fail(error, context) {
    this.#fail({ kind: "failed", error }, context);
  }
  #fail(call, context) {
    if (!this.open)
      return;
    this.#ops.take();
    this.#lone = void 0;
    this.#newestValue = void 0;
    this.#failure = call;
    this.#newestContext = context;
    this.#replace = true;
    this.pending();
  }
  get pendingContext() {
    return this.#newestContext;
  }
  next() {
    if (this.#replace)
      return this.#nextAfterFailure();
    const lone = this.#lone;
    const value2 = this.#newestValue;
    const batch = this.#ops.take();
    const retired = this.#retired;
    this.#lone = void 0;
    this.#newestValue = void 0;
    this.#newestContext = void 0;
    this.#retired = false;
    if (lone !== void 0)
      return lone;
    const ops = batch.kind === "ops" ? batch.ops : [["r", value2]];
    return { kind: "value", value: value2, ops, retired };
  }
  /** The pending failure, or the value after one as a root replacement (no ops were kept since the failure). */
  #nextAfterFailure() {
    const failure = this.#failure;
    this.#newestContext = void 0;
    if (failure !== void 0) {
      this.#failure = void 0;
      return failure;
    }
    const value2 = this.#newestValue;
    const retired = this.#retired;
    this.#newestValue = void 0;
    this.#retired = false;
    this.#replace = false;
    return { kind: "value", value: value2, ops: [["r", value2]], retired };
  }
  release() {
    this.#ops.take();
    this.#lone = void 0;
    this.#newestValue = void 0;
    this.#newestContext = void 0;
    this.#retired = false;
    this.#failure = void 0;
    this.#replace = false;
  }
};

// node_modules/@earendil-works/pi-durable/dist/timers.js
var MAX_TIMER_DELAY = 2147483647;
var inWorkers = typeof navigator !== "undefined" && navigator.userAgent === "Cloudflare-Workers";
var nativeTimer = (callback, delayMs, options) => {
  if (options.background && inWorkers)
    return void 0;
  const arm = (remaining) => {
    const next = setTimeout(() => {
      if (remaining > MAX_TIMER_DELAY)
        handle = arm(remaining - MAX_TIMER_DELAY);
      else
        callback();
    }, Math.min(remaining, MAX_TIMER_DELAY));
    if (options.background)
      next.unref?.();
    return next;
  };
  let handle = arm(Math.max(0, delayMs));
  if (options.background && typeof handle.unref !== "function") {
    clearTimeout(handle);
    return void 0;
  }
  return () => clearTimeout(handle);
};
function hostTimers(setTimer, report2) {
  const arm = setTimer ?? nativeTimer;
  let reported = false;
  const fallBack = (error) => {
    if (reported)
      return;
    reported = true;
    report2(error);
  };
  return {
    foreground: (callback, delayMs) => {
      try {
        const disarm = arm(callback, delayMs, { background: false });
        if (disarm !== void 0)
          return disarm;
        fallBack(new Error("HarnessOptions.setTimer declined a timer that paces work; using setTimeout"));
      } catch (error) {
        fallBack(error);
      }
      return nativeTimer(callback, delayMs, { background: false });
    },
    background: (callback, delayMs) => {
      try {
        return arm(callback, delayMs, { background: true });
      } catch (error) {
        report2(error);
        return void 0;
      }
    }
  };
}

// node_modules/@earendil-works/pi-durable/dist/session/cached-storage.js
var CachedStorage = class {
  #storage;
  #conversations = new Lru(4096);
  /** Live (non-terminal) task records, until their task ends. */
  #liveTasks = /* @__PURE__ */ new Map();
  /**
   * Tasks some task waits on, or waited on until its wait ended and it has not moved on since: how many such waits name
   * each, and its ended record once it ended.
   */
  #awaited = /* @__PURE__ */ new Map();
  /** Per task that waits, or left its wait and has not changed since: what it waited on, and whether it left. */
  #waits = /* @__PURE__ */ new Map();
  // Ended task records carry inputs and outcomes, such as a tool call's arguments, so fewer are kept.
  #tasks = new Lru(256);
  #submissions = new Lru(256);
  /** Per record with a read in flight: the reads, and how many published commits wrote it since the first began. */
  #reads = /* @__PURE__ */ new Map();
  constructor(storage) {
    this.#storage = storage;
  }
  /** The backend's own scope for a publication (`Storage.publishing`), when it has one. */
  get publishing() {
    return scopeOf(this.#storage);
  }
  /** Pass the batches through; the Session applies each one with `published()` when it publishes it. */
  commit(batches, receive, context) {
    return this.#storage.commit(batches, receive, context);
  }
  /**
   * Apply a batch `commit()` stored, when the Session publishes it. Its records are frozen in place and kept as
   * they are, no copies: the Session's components that follow the publication, such as the scheduler's live tasks,
   * hold the same objects, so a live task's record is in memory once.
   */
  published(writes) {
    for (const write of writes) {
      switch (write.type) {
        case "conversation":
          this.#wrote(write.value.id);
          this.#conversations.set(write.value.id, freeze(write.value));
          break;
        case "task":
          this.#wrote(write.value.id);
          this.#followWait(write.value);
          this.#keepTask(freeze(write.value));
          break;
        case "submission":
          this.#wrote(write.value.id);
          this.#submissions.set(write.value.id, freeze(write.value));
          break;
      }
    }
  }
  mintId() {
    return this.#storage.mintId();
  }
  conversation(id, context) {
    const cached = this.#conversations.get(id);
    if (cached !== void 0)
      return Promise.resolve(cached);
    return this.#keep(id, () => this.#storage.conversation(id, context), (record) => this.#conversations.set(id, record));
  }
  scanConversations(query, limit, cursor, context) {
    return this.#storage.scanConversations(query, limit, cursor, context);
  }
  entry(first, second, third) {
    if (third === void 0)
      return this.#storage.entry(first, second);
    return this.#storage.entry(first, second, third);
  }
  findLatestHeadMarker(conversationId, atOrBeforeEntryId, context) {
    return this.#storage.findLatestHeadMarker(conversationId, atOrBeforeEntryId, context);
  }
  scanEntries(query, limit, cursor, context) {
    return this.#storage.scanEntries(query, limit, cursor, context);
  }
  task(id, context) {
    const cached = this.#liveTasks.get(id) ?? this.#awaited.get(id)?.record ?? this.#tasks.get(id);
    if (cached !== void 0)
      return Promise.resolve(cached);
    return this.#keep(id, () => this.#storage.task(id, context), (record) => this.#keepTask(record));
  }
  scanTasks(query, limit, cursor, context) {
    return this.#storage.scanTasks(query, limit, cursor, context);
  }
  /** Cached as written only: this process writes every submission it settles, and a read one is usually settled. */
  submission(id, context) {
    const cached = this.#submissions.get(id);
    return cached === void 0 ? this.#storage.submission(id, context) : Promise.resolve(cached);
  }
  scanSubmissions(query, limit, cursor, context) {
    return this.#storage.scanSubmissions(query, limit, cursor, context);
  }
  submissionByRequest(conversationId, requestId, context) {
    return this.#storage.submissionByRequest(conversationId, requestId, context);
  }
  findDocument(address, at, context) {
    return this.#storage.findDocument(address, at, context);
  }
  document(id, at, context) {
    return this.#storage.document(id, at, context);
  }
  scanDocuments(query, limit, cursor, context) {
    return this.#storage.scanDocuments(query, limit, cursor, context);
  }
  close(context) {
    return this.#storage.close(context);
  }
  /** Records kept per table, for tests that bound memory. */
  get sizes() {
    return {
      conversations: this.#conversations.size,
      tasks: this.#tasks.size,
      liveTasks: this.#liveTasks.size,
      awaited: this.#awaited.size,
      waits: this.#waits.size,
      submissions: this.#submissions.size
    };
  }
  /** Keep a frozen task record: a live one until its task ends, an ended one in the bounded table. */
  #keepTask(record) {
    if (record.state.status === "terminal") {
      this.#liveTasks.delete(record.id);
      const awaited = this.#awaited.get(record.id);
      if (awaited !== void 0)
        awaited.record = record;
      else
        this.#tasks.set(record.id, record);
      return;
    }
    this.#tasks.delete(record.id);
    this.#liveTasks.set(record.id, record);
  }
  /**
   * Follow a task's waits from its written record: a wait holds the ended records of its `on` until the task, after
   * leaving the wait, changes again (or ends), as the phase that resumes reads their outcomes before its next commit.
   */
  #followWait(record) {
    const wait = this.#waits.get(record.id);
    if (record.state.status === "waiting") {
      if (wait !== void 0)
        this.#release(wait.on);
      const on = record.state.on;
      this.#waits.set(record.id, { on, left: false });
      for (const id of on) {
        let awaited = this.#awaited.get(id);
        if (awaited === void 0) {
          const ended = this.#tasks.get(id);
          this.#tasks.delete(id);
          awaited = ended === void 0 ? { count: 0 } : { count: 0, record: ended };
          this.#awaited.set(id, awaited);
        }
        awaited.count++;
      }
      return;
    }
    if (wait === void 0)
      return;
    if (!wait.left && record.state.status !== "terminal") {
      wait.left = true;
      return;
    }
    this.#waits.delete(record.id);
    this.#release(wait.on);
  }
  /** A wait on `on` is over: what no other wait names goes back to the bounded table. */
  #release(on) {
    for (const id of on) {
      const awaited = this.#awaited.get(id);
      if (--awaited.count > 0)
        continue;
      this.#awaited.delete(id);
      if (awaited.record !== void 0)
        this.#tasks.set(id, awaited.record);
    }
  }
  /** A published commit wrote record `id`: a read of it in flight may have missed that. */
  #wrote(id) {
    const reads = this.#reads.get(id);
    if (reads !== void 0)
      reads.version++;
  }
  /** Resolve with a read's result, frozen; keep a found record unless a commit published since wrote it. */
  async #keep(id, read2, keep) {
    let reads = this.#reads.get(id);
    if (reads === void 0) {
      reads = { count: 0, version: 0 };
      this.#reads.set(id, reads);
    }
    reads.count++;
    const version = reads.version;
    let value2;
    try {
      value2 = await read2();
    } finally {
      if (--reads.count === 0)
        this.#reads.delete(id);
    }
    if (value2 === void 0)
      return void 0;
    freeze(value2);
    if (reads.version === version)
      keep(value2);
    return value2;
  }
  /** Records with a read in flight, for tests that bound memory. */
  get readsInFlight() {
    return this.#reads.size;
  }
};
function scopeOf(storage) {
  if (storage.publishing === void 0)
    return void 0;
  return (publish2, context) => storage.publishing(publish2, context);
}
var Lru = class {
  #map = /* @__PURE__ */ new Map();
  #capacity;
  constructor(capacity) {
    this.#capacity = capacity;
  }
  get(key) {
    const value2 = this.#map.get(key);
    if (value2 === void 0)
      return void 0;
    this.#map.delete(key);
    this.#map.set(key, value2);
    return value2;
  }
  get size() {
    return this.#map.size;
  }
  delete(key) {
    this.#map.delete(key);
  }
  set(key, value2) {
    this.#map.delete(key);
    this.#map.set(key, value2);
    if (this.#map.size > this.#capacity)
      this.#map.delete(this.#map.keys().next().value);
  }
};
function freeze(value2) {
  if (value2 === null || typeof value2 !== "object" || Object.isFrozen(value2))
    return value2;
  for (const child of Object.values(value2))
    freeze(child);
  return Object.freeze(value2);
}

// node_modules/@earendil-works/pi-durable/dist/session/conversation-tails.js
var LATEST_CAPACITY = 4096;
var MARKER_CAPACITY = 256;
var ConversationTails = class {
  /** Newest entry ID per conversation, `null` for none. */
  #latest = /* @__PURE__ */ new Map();
  /** Newest head marker per conversation, `null` for none. */
  #markers = /* @__PURE__ */ new Map();
  /** The newest entry ID visible from `conversationId`, read with `read` when not known. */
  async latest(conversationId, read2) {
    const known = use(this.#latest, conversationId);
    if (known !== void 0)
      return known ?? void 0;
    const latest = await read2();
    put(this.#latest, conversationId, latest ?? null, LATEST_CAPACITY);
    return latest;
  }
  /**
   * The newest visible head marker at or before `atOrBefore` (any when `undefined`), read with `read` when not known.
   * The newest marker answers every cutoff at or after it, and no marker answers every cutoff.
   */
  async marker(conversationId, atOrBefore, read2) {
    const marker = use(this.#markers, conversationId);
    if (marker === null)
      return void 0;
    if (marker !== void 0 && (atOrBefore === void 0 || atOrBefore >= marker.id))
      return marker;
    const latest = this.#latest.get(conversationId);
    const found = await read2();
    if (atOrBefore === void 0 || latest !== void 0 && (latest ?? 0) <= atOrBefore) {
      put(this.#markers, conversationId, found === void 0 ? null : freeze2(found), MARKER_CAPACITY);
    }
    return found;
  }
  /** The newest entry ID of `conversationId` if known, without reading: `null` for none, `undefined` when unknown. */
  peek(conversationId) {
    return this.#latest.get(conversationId);
  }
  /** At a commit's publication: apply a durable batch. */
  apply(writes) {
    for (const write of writes) {
      if (write.type === "conversation") {
        if (write.value.parent !== void 0)
          continue;
        put(this.#latest, write.value.id, null, LATEST_CAPACITY);
        put(this.#markers, write.value.id, null, MARKER_CAPACITY);
      } else if (write.type === "entry") {
        const entry2 = write.value;
        put(this.#latest, entry2.conversationId, entry2.id, LATEST_CAPACITY);
        if (entry2.head !== void 0) {
          put(this.#markers, entry2.conversationId, freeze2(entry2), MARKER_CAPACITY);
        }
      }
    }
  }
  /** How many conversations have their newest entry kept, for tests that bound memory. */
  get size() {
    return this.#latest.size;
  }
  /** How many conversations have their newest head marker kept, for tests that bound memory. */
  get markers() {
    return this.#markers.size;
  }
};
function use(map2, key) {
  const value2 = map2.get(key);
  if (value2 === void 0)
    return void 0;
  map2.delete(key);
  map2.set(key, value2);
  return value2;
}
function put(map2, key, value2, capacity) {
  map2.delete(key);
  map2.set(key, value2);
  if (map2.size > capacity)
    map2.delete(map2.keys().next().value);
}
function freeze2(value2) {
  if (value2 === null || typeof value2 !== "object" || Object.isFrozen(value2))
    return value2;
  for (const child of Object.values(value2))
    freeze2(child);
  return Object.freeze(value2);
}

// node_modules/@earendil-works/pi-durable/dist/session/keys.js
function taskKey(id) {
  return `task:${id}`;
}
function conversationKey(id) {
  return `conv:${id}`;
}
function entryKey(id) {
  return `entry:${id}`;
}
function appendKey(id) {
  return `entry-append:${id}`;
}
function submissionKey(id) {
  return `sub:${id}`;
}
function requestKey(conversationId, requestId) {
  return `req:${conversationId}:${requestId}`;
}
function documentKey(addressId2) {
  return `doc:${addressId2}`;
}
function incarnationKey(id) {
  return `docid:${id}`;
}
function scopeKey(scope) {
  switch (scope.kind) {
    case "session":
      return "docscope:session";
    case "conversation":
      return `docscope:c${scope.conversationId}`;
    case "task":
      return `docscope:t${scope.taskId}`;
  }
}
function ownedKey(node) {
  return `owned:${node}`;
}
var ROOTS_KEY = "roots";
var INTENT_KEY = "intent";
var ALL_KEYS = "*";
function tableKeys(writes, keys) {
  for (const write of writes) {
    switch (write.type) {
      case "conversation":
        keys.push(conversationKey(write.value.id));
        break;
      case "entry":
        keys.push(entryKey(write.value.id), appendKey(write.value.conversationId));
        break;
      case "task":
        keys.push(taskKey(write.value.id));
        break;
      case "submission":
        keys.push(submissionKey(write.value.id));
        if (write.value.requestId !== void 0) {
          keys.push(requestKey(write.value.conversationId, write.value.requestId));
        }
        break;
    }
  }
}
var GatedStorage = class {
  #storage;
  #touch;
  constructor(storage, touch) {
    this.#storage = storage;
    this.#touch = touch;
  }
  commit(batches, receive, context) {
    return this.#storage.commit(batches, receive, context);
  }
  mintId() {
    return this.#storage.mintId();
  }
  conversation(id, context) {
    return this.#after(conversationKey(id), () => this.#storage.conversation(id, context));
  }
  scanConversations(query, limit, cursor, context) {
    return this.#after(ALL_KEYS, () => this.#storage.scanConversations(query, limit, cursor, context));
  }
  entry(first, second, third) {
    if (third === void 0) {
      const id2 = first;
      return this.#after(entryKey(id2), () => this.#storage.entry(id2, second));
    }
    const conversationId = first;
    const id = second;
    return this.#after(conversationKey(conversationId), () => this.#after(entryKey(id), () => this.#storage.entry(conversationId, id, third)));
  }
  findLatestHeadMarker(conversationId, atOrBeforeEntryId, context) {
    return this.#afterEntries(conversationId, () => this.#storage.findLatestHeadMarker(conversationId, atOrBeforeEntryId, context));
  }
  scanEntries(query, limit, cursor, context) {
    return this.#afterEntries(query.conversationId, () => this.#storage.scanEntries(query, limit, cursor, context));
  }
  task(id, context) {
    return this.#after(taskKey(id), () => this.#storage.task(id, context));
  }
  scanTasks(query, limit, cursor, context) {
    return this.#after(ALL_KEYS, () => this.#storage.scanTasks(query, limit, cursor, context));
  }
  submission(id, context) {
    return this.#after(submissionKey(id), () => this.#storage.submission(id, context));
  }
  scanSubmissions(query, limit, cursor, context) {
    return this.#after(ALL_KEYS, () => this.#storage.scanSubmissions(query, limit, cursor, context));
  }
  submissionByRequest(conversationId, requestId, context) {
    return this.#after(requestKey(conversationId, requestId), () => this.#storage.submissionByRequest(conversationId, requestId, context));
  }
  findDocument(address, at, context) {
    return this.#after(documentKey(addressId(address)), () => this.#storage.findDocument(address, at, context));
  }
  document(id, at, context) {
    return this.#after(incarnationKey(id), () => this.#storage.document(id, at, context));
  }
  scanDocuments(query, limit, cursor, context) {
    return this.#after(scopeKey(query.scope), () => this.#storage.scanDocuments(query, limit, cursor, context));
  }
  close(context) {
    return this.#storage.close(context);
  }
  /**
   * Run a read of a conversation's entries once neither its appends nor its creation has an unpublished writer: Storage
   * refuses the read of a conversation it does not have yet.
   */
  #afterEntries(conversationId, read2) {
    return this.#after(conversationKey(conversationId), () => this.#after(appendKey(conversationId), read2));
  }
  /** Run `read` once `key` has no unpublished writer. */
  #after(key, read2) {
    const gate = this.#touch(key);
    return gate === void 0 ? read2() : gate.then(read2);
  }
};

// node_modules/@earendil-works/pi-schema/dist/builders.js
function str(options = {}) {
  return { type: "string", ...options };
}
function int(options = {}) {
  return { type: "integer", ...options };
}
function lit(value2, options = {}) {
  return { const: value2, ...options };
}
function union(schemas, options = {}) {
  return { anyOf: schemas, ...options };
}
function unsafe(schema = {}) {
  return schema;
}
var Optional = class {
  schema;
  constructor(schema) {
    this.schema = schema;
  }
};
function opt(schema) {
  return new Optional(schema);
}
function obj(properties, options = {}) {
  const { open, ...annotations } = options;
  const props = {};
  const required = [];
  for (const [name, property] of Object.entries(properties)) {
    if (property instanceof Optional)
      props[name] = property.schema;
    else {
      props[name] = property;
      required.push(name);
    }
  }
  return {
    type: "object",
    properties: props,
    ...required.length > 0 ? { required } : {},
    ...open === true ? {} : { additionalProperties: false },
    ...annotations
  };
}

// node_modules/@earendil-works/pi-schema/dist/checks.js
var ALWAYS = () => true;
var NEVER = () => false;
var IS_STRING = (v) => typeof v === "string";
var IS_NUMBER = (v) => Number.isFinite(v);
var IS_INTEGER = (v) => Number.isInteger(v);
var IS_BOOLEAN = (v) => typeof v === "boolean";
var IS_NULL = (v) => v === null;
var IS_ARRAY = (v) => Array.isArray(v);
var IS_BYTES = (v) => v instanceof Uint8Array;
var IS_BIGINT = (v) => typeof v === "bigint";
var IS_UNDEFINED = (v) => v === void 0;
var IS_OBJECT = (v) => isObject(v);
function isObject(v) {
  return typeof v === "object" && v !== null && !Array.isArray(v) && !(v instanceof Uint8Array);
}
var TYPE_CHECKS = /* @__PURE__ */ new Map([
  ["string", IS_STRING],
  ["number", IS_NUMBER],
  ["integer", IS_INTEGER],
  ["boolean", IS_BOOLEAN],
  ["null", IS_NULL],
  ["array", IS_ARRAY],
  ["object", IS_OBJECT],
  ["bytes", IS_BYTES],
  ["bigint", IS_BIGINT],
  ["undefined", IS_UNDEFINED]
]);
var leaves = new WeakMap([
  [IS_STRING, [1, void 0]],
  [IS_NUMBER, [2, void 0]],
  [IS_INTEGER, [3, void 0]],
  [IS_BOOLEAN, [4, void 0]],
  [IS_NULL, [5, void 0]],
  [ALWAYS, [6, void 0]]
]);
function leafOf(check2) {
  return leaves.get(check2);
}
function leaf(code, arg, check2) {
  leaves.set(check2, [code, arg]);
  return check2;
}
var Bounds = class {
  min;
  max;
  xmin;
  xmax;
  constructor(min, max, xmin, xmax) {
    this.min = min;
    this.max = max;
    this.xmin = xmin;
    this.xmax = xmax;
  }
};
function leafOk(code, x, arg) {
  switch (code) {
    case 1:
      return typeof x === "string";
    case 2:
      return Number.isFinite(x);
    case 3:
      return Number.isInteger(x);
    case 4:
      return typeof x === "boolean";
    case 5:
      return x === null;
    case 7:
      return x === arg;
    case 8: {
      const list = arg;
      for (let i = 0; i < list.length; i++)
        if (list[i] === x)
          return true;
      return false;
    }
    case 9:
      return (typeBits(x) & arg) !== 0;
    case 10:
      return Number.isInteger(x) && inBounds(x, arg);
    case 11:
      return Number.isFinite(x) && inBounds(x, arg);
    case 12:
      return typeof x === "string" && lengthOk(x, arg.min, arg.max);
    case 13:
      return typeof x === "string" && arg.test(x);
    default:
      return true;
  }
}
function inBounds(x, b) {
  return x >= b.min && x <= b.max && x > b.xmin && x < b.xmax;
}
var GUARD_NONE = 0;
var GUARD_STRICT = 1;
var GUARD_LOOSE = 2;
var CODE = 15;
var REQUIRED = 16;
var INHERITED = 32;
function and(parts) {
  switch (parts.length) {
    case 0:
      return ALWAYS;
    case 1:
      return parts[0];
    case 2: {
      const [a, b] = parts;
      return (v) => a(v) && b(v);
    }
    case 3: {
      const [a, b, c] = parts;
      return (v) => a(v) && b(v) && c(v);
    }
    default:
      return (v) => {
        for (let i = 0; i < parts.length; i++)
          if (!parts[i](v))
            return false;
        return true;
      };
  }
}
function indirect(slot) {
  return (v) => slot.check(v);
}
function scopedCheck(scope, uri, check2) {
  return (v) => {
    scope.push(uri);
    const ok = check2(v);
    scope.pop();
    return ok;
  };
}
function typeCheck(types) {
  if (types.length === 1)
    return (typeof types[0] === "string" ? TYPE_CHECKS.get(types[0]) : void 0) ?? NEVER;
  return maskCheck(typeMask(types));
}
var TYPE_BITS = /* @__PURE__ */ new Map([
  ["string", 1],
  ["number", 2],
  ["integer", 4],
  ["boolean", 8],
  ["null", 16],
  ["array", 32],
  ["object", 64],
  ["bytes", 128],
  ["bigint", 256],
  ["undefined", 512]
]);
function typeMask(types) {
  let mask = 0;
  for (const t of types)
    if (typeof t === "string")
      mask |= TYPE_BITS.get(t) ?? 0;
  return mask;
}
function typeBits(v) {
  switch (typeof v) {
    case "string":
      return 1;
    case "number":
      return Number.isInteger(v) ? 6 : Number.isFinite(v) ? 2 : 0;
    case "boolean":
      return 8;
    case "object":
      return v === null ? 16 : Array.isArray(v) ? 32 : v instanceof Uint8Array ? 128 : 64;
    case "bigint":
      return 256;
    case "undefined":
      return 512;
    default:
      return 0;
  }
}
function maskCheck(mask) {
  return leaf(9, mask, (v) => (typeBits(v) & mask) !== 0);
}
function maskedAnyCheck(mask, checks) {
  if (checks.length === 0)
    return maskCheck(mask);
  const rest = checks.length === 1 ? checks[0] : anyCheck(checks);
  return (v) => (typeBits(v) & mask) !== 0 || rest(v);
}
function bytesCheck(min, max) {
  return (v) => v instanceof Uint8Array && v.length >= min && v.length <= max;
}
function codePoints(s) {
  let n = 0;
  for (let i = 0; i < s.length; i++, n++) {
    const c = s.charCodeAt(i);
    if (c >= 55296 && c <= 56319 && i + 1 < s.length) {
      const next = s.charCodeAt(i + 1);
      if (next >= 56320 && next <= 57343)
        i++;
    }
  }
  return n;
}
function lengthOk(s, min, max) {
  const units = s.length;
  if (units < min)
    return false;
  if (units < 2 * min && codePoints(s) < min)
    return false;
  return units <= max || codePoints(s) <= max;
}
function stringCheck(strict, min, max, re, format) {
  if (re !== void 0 && min === 0 && max === Number.POSITIVE_INFINITY && format === void 0) {
    return strict ? leaf(13, re, (v) => typeof v === "string" && re.test(v)) : (v) => typeof v !== "string" || re.test(v);
  }
  if (re === void 0 && format === void 0) {
    return strict ? leaf(12, new Bounds(min, max, 0, 0), (v) => typeof v === "string" && lengthOk(v, min, max)) : (v) => typeof v !== "string" || lengthOk(v, min, max);
  }
  return (v) => {
    if (typeof v !== "string")
      return !strict;
    return lengthOk(v, min, max) && (re === void 0 || re.test(v)) && (format === void 0 || format(v));
  };
}
function numberCheck(mode, min, max, xmin, xmax, multipleOf) {
  const check2 = (v) => {
    if (typeof v !== "number" && typeof v !== "bigint")
      return mode === 0;
    if (mode === 3 ? typeof v !== "bigint" : mode !== 0 && !Number.isFinite(v))
      return false;
    if (mode === 2 && !Number.isInteger(v))
      return false;
    return v >= min && v <= max && v > xmin && v < xmax && (multipleOf === void 0 || isMultiple(v, multipleOf));
  };
  const plain = typeof min === "number" && typeof max === "number" && typeof xmin === "number" && typeof xmax === "number";
  if (mode === 0 || mode === 3 || multipleOf !== void 0 || !plain)
    return check2;
  return leaf(mode === 2 ? 10 : 11, new Bounds(min, max, xmin, xmax), check2);
}
function isMultiple(v, d) {
  if (typeof v === "bigint" || typeof d === "bigint") {
    if (typeof v === "number" && !Number.isInteger(v) || typeof d === "number" && !Number.isInteger(d))
      return false;
    const divisor = BigInt(d);
    return divisor !== 0n && BigInt(v) % divisor === 0n;
  }
  const q = v / d;
  if (Number.isInteger(q))
    return true;
  if (!Number.isFinite(q))
    return v % d === 0;
  const [vc, ve] = decimal(v);
  const [dc, de] = decimal(d);
  return ve >= de ? vc * 10n ** BigInt(ve - de) % dc === 0n : vc % (dc * 10n ** BigInt(de - ve)) === 0n;
}
function decimal(x) {
  const [mantissa, exponent = "0"] = Math.abs(x).toString().split("e");
  const point = mantissa.indexOf(".");
  const fraction = point < 0 ? 0 : mantissa.length - point - 1;
  return [BigInt(mantissa.replace(".", "")), Number(exponent) - fraction];
}
function guardObject(inner, strict) {
  return strict ? (v) => isObject(v) && inner(v) : (v) => !isObject(v) || inner(v);
}
function guardArray(inner, strict) {
  return strict ? (v) => Array.isArray(v) && inner(v) : (v) => !Array.isArray(v) || inner(v);
}
function declaredObject(entries2, requiredCount, closed, guard) {
  const n = entries2.length;
  return (v) => {
    if (guard !== GUARD_NONE && !isObject(v))
      return guard === GUARD_LOOSE;
    const o = v;
    let required = 0;
    let next = 0;
    for (const k in o) {
      let i = next;
      if (entries2[i] !== k) {
        i = 0;
        while (i < n && entries2[i] !== k)
          i += 3;
        if (i === n) {
          if (closed)
            return false;
          continue;
        }
      }
      next = i + 3;
      const x = o[k];
      const f = entries2[i + 2];
      if (x === void 0 && !(f & REQUIRED))
        continue;
      const c = f & CODE;
      if (c !== 0 ? !leafOk(c, x, entries2[i + 1]) : !entries2[i + 1](x))
        return false;
      if (f & REQUIRED)
        required++;
    }
    return required === requiredCount;
  };
}
function openObject(entries2, keys, extraRequired, patterns, additional, guard) {
  const known = patterns.length > 0 || additional !== void 0 ? new Set(keys) : void 0;
  return (v) => {
    if (guard !== GUARD_NONE && !isObject(v))
      return guard === GUARD_LOOSE;
    const o = v;
    for (let i = 0; i < entries2.length; i += 3) {
      const k = entries2[i];
      const x = o[k];
      const f = entries2[i + 2];
      if (x === void 0 && !(f & REQUIRED && Object.hasOwn(o, k)) || f & INHERITED && !Object.hasOwn(o, k)) {
        if (f & REQUIRED)
          return false;
        continue;
      }
      const c = f & CODE;
      if (c !== 0 ? !leafOk(c, x, entries2[i + 1]) : !entries2[i + 1](x))
        return false;
    }
    for (let i = 0; i < extraRequired.length; i++)
      if (!Object.hasOwn(o, extraRequired[i]))
        return false;
    if (known === void 0)
      return true;
    for (const k of Object.keys(o)) {
      let matched = known.has(k);
      for (let i = 0; i < patterns.length; i++) {
        if (patterns[i][0].test(k)) {
          matched = true;
          if (!patterns[i][1](o[k]))
            return false;
        }
      }
      if (!matched && additional !== void 0 && !additional(o[k]))
        return false;
    }
    return true;
  };
}
function propertyNamesCheck(check2) {
  return (v) => {
    for (const k in v)
      if (!check2(k))
        return false;
    return true;
  };
}
function propertyCountCheck(min, max) {
  return (v) => {
    let n = 0;
    for (const _ in v)
      n++;
    return n >= min && n <= max;
  };
}
function dependentRequiredCheck(entries2) {
  return (v) => {
    const o = v;
    for (const [k, list] of entries2)
      if (Object.hasOwn(o, k)) {
        for (const r of list)
          if (!Object.hasOwn(o, r))
            return false;
      }
    return true;
  };
}
function dependentSchemasCheck(entries2) {
  return (v) => {
    for (const [k, check2] of entries2)
      if (Object.hasOwn(v, k) && !check2(v))
        return false;
    return true;
  };
}
var NO_LEAF = [0, void 0];
function listCheck(guard, min, max, prefix, rest) {
  const n = prefix.length;
  const [code, arg] = (rest === void 0 ? void 0 : leafOf(rest)) ?? NO_LEAF;
  return (v) => {
    if (!Array.isArray(v))
      return guard === GUARD_LOOSE;
    const length = v.length;
    if (length < min || length > max)
      return false;
    const m = length < n ? length : n;
    for (let i = 0; i < m; i++)
      if (!prefix[i](v[i]))
        return false;
    if (rest === void 0)
      return true;
    if (code !== 0) {
      for (let i = n; i < length; i++)
        if (!leafOk(code, v[i], arg))
          return false;
      return true;
    }
    for (let i = n; i < length; i++)
      if (!rest(v[i]))
        return false;
    return true;
  };
}
function itemsCheck(prefix, rest) {
  return listCheck(GUARD_NONE, 0, Number.POSITIVE_INFINITY, prefix, rest);
}
function lengthCheck(min, max) {
  return (v) => v.length >= min && v.length <= max;
}
function containsCheck(check2, min, max) {
  return (v) => {
    const list = v;
    let n = 0;
    for (let i = 0; i < list.length; i++)
      if (check2(list[i]) && ++n > max)
        return false;
    return n >= min;
  };
}
function uniqueCheck(v) {
  const list = v;
  for (let i = 1; i < list.length; i++)
    for (let j = 0; j < i; j++)
      if (deepEqual(list[i], list[j]))
        return false;
  return true;
}
function enumCheck(values) {
  const primitives = values.filter((x) => typeof x !== "object" || x === null);
  if (primitives.length === values.length && primitives.length <= 8) {
    return leaf(8, primitives, (v) => {
      for (let i = 0; i < primitives.length; i++)
        if (primitives[i] === v)
          return true;
      return false;
    });
  }
  const set = new Set(primitives);
  const objects = values.filter((x) => typeof x === "object" && x !== null);
  return (v) => set.has(v) || typeof v === "object" && objects.some((o) => deepEqual(v, o));
}
function constCheck(value2) {
  if (typeof value2 !== "object" || value2 === null)
    return leaf(7, value2, (v) => v === value2);
  return (v) => deepEqual(v, value2);
}
function anyCheck(checks) {
  return (v) => {
    for (let i = 0; i < checks.length; i++)
      if (checks[i](v))
        return true;
    return false;
  };
}
function oneCheck(checks) {
  return (v) => {
    let n = 0;
    for (let i = 0; i < checks.length; i++)
      if (checks[i](v) && ++n > 1)
        return false;
    return n === 1;
  };
}
function notCheck(check2) {
  return (v) => !check2(v);
}
function ifCheck(cond, then, otherwise) {
  return (v) => cond(v) ? then(v) : otherwise(v);
}
function taggedCheck(key, tags, checks) {
  return (v) => {
    if (!isObject(v))
      return false;
    const tag = v[key];
    for (let i = 0; i < tags.length; i++)
      if (tags[i] === tag)
        return checks[i](v);
    return false;
  };
}
function deepEqual(a, b) {
  if (a === b)
    return true;
  if (typeof a !== "object" || typeof b !== "object" || a === null || b === null)
    return false;
  const array = Array.isArray(a);
  if (array !== Array.isArray(b))
    return false;
  if (array) {
    const x2 = a;
    const y2 = b;
    if (x2.length !== y2.length)
      return false;
    for (let i = 0; i < x2.length; i++)
      if (!deepEqual(x2[i], y2[i]))
        return false;
    return true;
  }
  const x = a;
  const y = b;
  const keys = Object.keys(x);
  if (keys.length !== Object.keys(y).length)
    return false;
  for (const k of keys)
    if (!Object.hasOwn(y, k) || !deepEqual(x[k], y[k]))
      return false;
  return true;
}

// node_modules/@earendil-works/pi-schema/dist/resolver.js
var DEFAULT_BASE = "https://json-schema.invalid/root.json";
var Resolver = class {
  draft;
  /** The base URI the root schema is walked from; walkers apply the root's own `$id` through `baseFor`. */
  rootBase = DEFAULT_BASE;
  /** Schema object to the base URI it was indexed under. */
  baseOf = /* @__PURE__ */ new Map();
  /** URI (with a `#name` fragment) of every `$dynamicAnchor`, to its schema. */
  dynamicAnchors = /* @__PURE__ */ new Map();
  root;
  options;
  registry = /* @__PURE__ */ new Map();
  rejectUnresolved;
  /** The references that named nothing and resolved to `false` (with `unresolvedRefs: "reject"`). */
  unresolved = /* @__PURE__ */ new Set();
  resources = /* @__PURE__ */ new Map();
  anchors = /* @__PURE__ */ new Map();
  indexed = false;
  constructor(root, options) {
    this.draft = options.draft === "7" ? "7" : "2020-12";
    this.root = root;
    this.options = options;
    this.rejectUnresolved = options.unresolvedRefs === "reject";
  }
  /**
   * The base URI of `node`, whose parent has `base`: its `$id` changes it, unless draft 7 makes the `$id` inert. Once
   * the schema is indexed, the indexed base (a resolved reference target already has its own).
   */
  baseFor(node, base) {
    let indexed = this.baseOf.get(node);
    if (indexed !== void 0)
      return indexed;
    const id = node.$id;
    if (typeof id !== "string")
      return base;
    if (!this.indexed) {
      this.ensureIndexed();
      indexed = this.baseOf.get(node);
      if (indexed !== void 0)
        return indexed;
    }
    if (this.draft === "7" && (typeof node.$ref === "string" || id.startsWith("#")))
      return base;
    return documentOf(resolveUri(id, base));
  }
  /** Indexes the root schema and the registered documents' URIs (once). */
  ensureIndexed() {
    if (this.indexed)
      return;
    this.indexed = true;
    for (const [uri, schema] of Object.entries(this.options.schemas ?? {})) {
      this.registry.set(documentOf(resolveUri(uri, DEFAULT_BASE)), schema);
    }
    this.resources.set(DEFAULT_BASE, this.root);
    this.index(this.root, DEFAULT_BASE);
  }
  /**
   * The schema a reference names, with the base URI it compiles under. Throws if it names nothing, or, with
   * `unresolvedRefs: "reject"`, resolves to `false`, the schema no value passes.
   */
  resolve(ref, base) {
    this.ensureIndexed();
    if (!this.rejectUnresolved)
      return this.find(ref, base);
    try {
      return this.find(ref, base);
    } catch {
      this.unresolved.add(resolveUri(ref, base));
      return { node: false, base };
    }
  }
  /** Whether `ref`, from `base`, named nothing and resolved to `false`. */
  isUnresolved(ref, base) {
    return this.unresolved.has(resolveUri(ref, base));
  }
  find(ref, base) {
    const uri = resolveUri(ref, base);
    const doc = documentOf(uri);
    const fragment = uri.length > doc.length ? decodeURIComponent(uri.slice(doc.length + 1)) : "";
    const root = this.resources.has(doc) ? this.resources.get(doc) : this.load(doc);
    if (root === void 0)
      throw new Error(`Unresolved $ref ${ref} (no schema registered for ${doc})`);
    if (fragment === "")
      return { node: root, base: doc };
    if (fragment.startsWith("/"))
      return this.pointer(root, doc, fragment);
    const target = this.anchors.get(`${doc}#${fragment}`);
    if (target === void 0)
      throw new Error(`Unresolved $ref ${ref} (no anchor ${fragment} in ${doc})`);
    return { node: target, base: this.baseOf.get(target) ?? doc };
  }
  /** Whether `node` is the root of the schema resource at `base`. */
  isResource(node, base) {
    this.ensureIndexed();
    return this.resources.get(base) === node;
  }
  // Walks only keywords that hold subschemas: an `$id` inside `enum`, `const` or an unknown keyword names nothing.
  index(node, base) {
    if (!isSchemaObject(node) || this.baseOf.has(node))
      return;
    let b = base;
    const refOnly = this.draft === "7" && typeof node.$ref === "string";
    if (!refOnly && typeof node.$id === "string") {
      if (this.draft === "7" && node.$id.startsWith("#"))
        this.anchors.set(documentOf(b) + node.$id, node);
      else {
        const uri = resolveUri(node.$id, b);
        b = documentOf(uri);
        this.resources.set(b, node);
        if (uri.length > b.length + 1)
          this.anchors.set(uri, node);
      }
    }
    this.baseOf.set(node, b);
    if (refOnly)
      return;
    if (this.draft !== "7") {
      if (typeof node.$anchor === "string")
        this.anchors.set(`${b}#${node.$anchor}`, node);
      if (typeof node.$dynamicAnchor === "string") {
        this.anchors.set(`${b}#${node.$dynamicAnchor}`, node);
        this.dynamicAnchors.set(`${b}#${node.$dynamicAnchor}`, node);
      }
    }
    for (const key of SCHEMA_KEYWORDS)
      this.index(node[key], b);
    for (const key of MAP_KEYWORDS) {
      const map2 = node[key];
      if (isSchemaObject(map2))
        for (const k of Object.keys(map2))
          this.index(map2[k], b);
    }
    for (const key of ARRAY_KEYWORDS) {
      const list = node[key];
      if (Array.isArray(list))
        for (const s of list)
          this.index(s, b);
    }
  }
  load(doc) {
    const schema = this.registry.get(doc);
    if (schema === void 0)
      return void 0;
    this.resources.set(doc, schema);
    this.index(schema, doc);
    return schema;
  }
  pointer(root, base, fragment) {
    let node = root;
    let b = base;
    for (const raw of fragment.split("/").slice(1)) {
      const key = raw.replace(/~1/g, "/").replace(/~0/g, "~");
      node = typeof node === "object" && node !== null && Object.hasOwn(node, key) ? node[key] : void 0;
      if (node === void 0)
        throw new Error(`Unresolved $ref #${fragment} in ${base}`);
      if (typeof node === "object" && node !== null)
        b = this.baseOf.get(node) ?? b;
    }
    return { node, base: b };
  }
};
var SCHEMA_KEYWORDS = [
  "additionalProperties",
  "propertyNames",
  "contains",
  "not",
  "if",
  "then",
  "else",
  "unevaluatedProperties",
  "unevaluatedItems",
  "additionalItems",
  "contentSchema",
  "items"
];
var MAP_KEYWORDS = ["properties", "patternProperties", "$defs", "definitions", "dependentSchemas", "dependencies"];
var ARRAY_KEYWORDS = ["allOf", "anyOf", "oneOf", "prefixItems", "items"];
function isSchemaObject(value2) {
  return typeof value2 === "object" && value2 !== null && !Array.isArray(value2);
}
function resolveUri(ref, base) {
  try {
    return new URL(ref, base).href;
  } catch {
    return ref.startsWith("#") ? documentOf(base) + ref : ref;
  }
}
function documentOf(uri) {
  const hash = uri.indexOf("#");
  return hash < 0 ? uri : uri.slice(0, hash);
}

// node_modules/@earendil-works/pi-schema/dist/shared.js
function sharedRegex(source) {
  const hit = regexes.get(source)?.deref();
  if (hit !== void 0)
    return hit;
  let re;
  try {
    re = new RegExp(source, "u");
  } catch {
    re = new RegExp(source);
  }
  regexes.set(source, new WeakRef(re));
  regexCleanup.register(re, source);
  return re;
}
var regexes = /* @__PURE__ */ new Map();
var regexCleanup = new FinalizationRegistry((source) => {
  if (regexes.get(source)?.deref() === void 0)
    regexes.delete(source);
});

// node_modules/@earendil-works/pi-schema/dist/coerce.js
var Coercer = class {
  c;
  schema;
  /**
   * The (schema node, value) pairs pass 2 is converting through a re-entry point, as a stack. Conversion can enter
   * a node again with the same value only through a `$ref` or by wrapping a single value into an array (also for
   * schemas that cycle through shared JS objects): a recursive schema that meets a value no branch accepts would
   * convert it without end. A pair already on the stack (primitives by value, objects by reference) leaves the value
   * unchanged. Only those two points push, so schemas without references or wraps pay nothing.
   */
  entered = [];
  /** How often a re-entry was cut short in this coerce() call; results computed across one are not memoized. */
  cuts = 0;
  /**
   * Results of `$ref` targets by (node, value) within one coerce() call: a recursive union whose branches all
   * convert the same children (and all fail) would convert them once per branch, exponentially in the depth.
   */
  memo = void 0;
  constructor(compiler2, schema) {
    this.c = compiler2;
    this.schema = schema;
  }
  /** `value` coerced: a copy along the changed paths only, or `value` itself when nothing changes. */
  coerce(value2) {
    const base = this.c.r.rootBase;
    const withoutNulls = this.dropOptionalNulls(value2, this.schema, base);
    return this.coerceTypes(this.convertOnly(withoutNulls), this.schema, base);
  }
  /** Pass 2 alone, as TypeBox's `Value.Convert` (the TypeBox conformance tests run it). */
  convertOnly(value2) {
    try {
      return this.convert(this.schema, this.c.r.rootBase, value2);
    } finally {
      this.memo = void 0;
      this.cuts = 0;
    }
  }
  /** `node` converted for `value` at a re-entry point: unchanged when that pair is already being converted. */
  reenter(node, base, value2, memoize) {
    const entered = this.entered;
    for (let i = 0; i < entered.length; i += 2) {
      if (entered[i] === node && Object.is(entered[i + 1], value2)) {
        this.cuts++;
        return value2;
      }
    }
    const memo = memoize ? this.memo?.get(node) : void 0;
    if (memo?.has(value2))
      return memo.get(value2);
    const cuts = this.cuts;
    entered.push(node, value2);
    let result;
    try {
      result = this.convert(node, base, value2);
    } finally {
      entered.length -= 2;
    }
    if (memoize && this.cuts === cuts) {
      this.memo ??= /* @__PURE__ */ new Map();
      let values = this.memo.get(node);
      if (values === void 0) {
        values = /* @__PURE__ */ new Map();
        this.memo.set(node, values);
      }
      values.set(value2, result);
    }
    return result;
  }
  /** Whether `value` passes the schema `node`; undefined when `node` cannot be compiled. */
  passes(node, base, value2) {
    try {
      return this.c.check(node, this.baseOf(node, base))(value2);
    } catch {
      return void 0;
    }
  }
  baseOf(node, base) {
    return isSchemaObject(node) ? this.c.r.baseFor(node, base) : base;
  }
  // ---------------------------------------------------------------------------------------------------------------
  // Pass 1: optional nulls
  // ---------------------------------------------------------------------------------------------------------------
  dropOptionalNulls(value2, schema, base) {
    if (!isSchemaObject(schema))
      return value2;
    const b = this.baseOf(schema, base);
    if (Array.isArray(value2)) {
      return mapItems(value2, (item, i) => {
        const itemSchema = itemSchemaAt(schema, i);
        return itemSchema === void 0 ? item : this.dropOptionalNulls(item, itemSchema, b);
      });
    }
    if (!isPlainObject(value2))
      return value2;
    const properties = isSchemaObject(schema.properties) ? schema.properties : {};
    const patterns = isSchemaObject(schema.patternProperties) ? Object.entries(schema.patternProperties).map(([pattern, item]) => [sharedRegex(pattern), item]) : [];
    const additional = isSchemaObject(schema.additionalProperties) ? schema.additionalProperties : void 0;
    if (patterns.length === 0 && additional === void 0 && !isSchemaObject(schema.properties))
      return value2;
    const required = new Set(Array.isArray(schema.required) ? schema.required : []);
    let out;
    const set = (key, next) => {
      if (next === (out ?? value2)[key])
        return;
      out ??= { ...value2 };
      out[key] = next;
    };
    for (const [key, property] of Object.entries(properties)) {
      if (!Object.hasOwn(value2, key))
        continue;
      const isRef = isSchemaObject(property) && typeof property.$ref === "string";
      if (value2[key] === null && !required.has(key) && !isRef && this.passes(property, b, null) === false) {
        out ??= { ...value2 };
        delete out[key];
        continue;
      }
      set(key, this.dropOptionalNulls(value2[key], property, b));
    }
    if (patterns.length > 0 || additional !== void 0) {
      for (const key of Object.keys(value2)) {
        let matched = Object.hasOwn(properties, key);
        for (const [pattern, item] of patterns) {
          if (!pattern.test(key))
            continue;
          matched = true;
          set(key, this.dropOptionalNulls((out ?? value2)[key], item, b));
        }
        if (!matched && additional !== void 0)
          set(key, this.dropOptionalNulls(value2[key], additional, b));
      }
    }
    return out ?? value2;
  }
  // ---------------------------------------------------------------------------------------------------------------
  // Pass 2: TypeBox's conversion rules
  // ---------------------------------------------------------------------------------------------------------------
  convert(node, base, value2) {
    if (!isSchemaObject(node))
      return value2;
    const b = this.baseOf(node, base);
    if (typeof node.$ref === "string") {
      let target;
      try {
        target = this.c.r.resolve(node.$ref, b);
      } catch {
        return value2;
      }
      return isSchemaObject(target.node) ? this.reenter(target.node, target.base, value2, true) : value2;
    }
    return this.convertNode(node, b, value2);
  }
  /** One schema node's conversion: its first keyword among `const`, `enum`, the unions, `allOf` and `type`. */
  convertNode(node, b, value2) {
    if (Object.hasOwn(node, "const"))
      return convertLiteral(node.const, value2);
    if (Array.isArray(node.enum))
      return this.convertEnum(node, node.enum, b, value2);
    if (Array.isArray(node.anyOf))
      return this.convertUnion(node, node.anyOf, b, value2);
    if (Array.isArray(node.oneOf))
      return this.convertUnion(node, node.oneOf, b, value2);
    if (Array.isArray(node.allOf)) {
      let next = value2;
      for (const member of node.allOf)
        next = this.convert(member, b, next);
      return this.convertMembers(node, b, next);
    }
    switch (node.type) {
      case "string":
        return orValue(tryString(value2), value2);
      case "number":
        return orValue(tryNumber(value2), value2);
      case "integer": {
        const result = tryNumber(value2);
        return result === void 0 ? value2 : Math.trunc(result.value);
      }
      case "boolean":
        return orValue(tryBoolean(value2), value2);
      case "null":
        return orValue(tryNull(value2), value2);
      case "bigint":
        return orValue(tryBigInt(value2), value2);
      case "undefined":
        return orValue(tryUndefined(value2), value2);
      case "array":
        return this.convertArray(node, b, value2);
      case "object":
        return this.convertObject(node, b, value2);
      case void 0:
        if (node.properties !== void 0 || node.patternProperties !== void 0) {
          return this.convertObject(node, b, value2);
        }
        if (node.items !== void 0 || node.prefixItems !== void 0)
          return this.convertArray(node, b, value2);
        return value2;
      default:
        return value2;
    }
  }
  /** An enum is a union of its values: a member stays, else the first value the input converts to. */
  convertEnum(node, values, base, value2) {
    if (values.some((member) => member === value2))
      return value2;
    for (const member of values) {
      const candidate = convertLiteral(member, value2);
      if (candidate !== value2 && this.passes(node, base, candidate) === true)
        return candidate;
    }
    return value2;
  }
  /**
   * A value one branch accepts stays; else the first branch's conversion that the whole union accepts. Branches are
   * converted in order and only until one is accepted, so a later recursive branch is not entered needlessly. A node
   * that also declares members (plain JSON Schema; TypeBox's never do) converts them into each candidate before it is
   * checked, so a branch is not discarded for a sibling property that is converted after it.
   */
  convertUnion(node, branches, base, value2) {
    if (branches.some((branch) => this.passes(branch, base, value2) === true))
      return this.convertMembers(node, base, value2);
    for (const branch of branches) {
      const candidate = this.convertMembers(node, base, this.convert(branch, base, value2));
      if (this.passes(node, base, candidate) === true)
        return candidate;
    }
    return this.convertMembers(node, base, value2);
  }
  /** The object members of a union or intersection node, when it declares any. */
  convertMembers(node, base, value2) {
    const declares = node.properties !== void 0 || node.patternProperties !== void 0 || node.additionalProperties !== void 0;
    return declares ? this.convertObject(node, base, value2) : value2;
  }
  convertArray(node, base, value2) {
    const prefix = Array.isArray(node.items) ? node.items : Array.isArray(node.prefixItems) ? node.prefixItems : void 0;
    if (prefix !== void 0) {
      if (!Array.isArray(value2))
        return value2;
      const rest = Array.isArray(node.items) ? void 0 : node.items;
      return mapItems(value2, (item2, i) => {
        const schema = i < prefix.length ? prefix[i] : rest;
        return schema === void 0 ? item2 : this.convert(schema, base, item2);
      });
    }
    if (Array.isArray(value2)) {
      return node.items === void 0 ? value2 : mapItems(value2, (item2) => this.convert(node.items, base, item2));
    }
    const item = node.items;
    return [isSchemaObject(item) ? this.reenter(item, base, value2, false) : value2];
  }
  convertObject(node, base, value2) {
    if (!isPlainObject(value2))
      return value2;
    const properties = isSchemaObject(node.properties) ? node.properties : {};
    const patterns = isSchemaObject(node.patternProperties) ? Object.entries(node.patternProperties).map(([pattern, schema]) => [sharedRegex(pattern), schema]) : [];
    const additional = isSchemaObject(node.additionalProperties) ? node.additionalProperties : void 0;
    let out;
    for (const key of Object.keys(value2)) {
      if (value2[key] === void 0)
        continue;
      let next = value2[key];
      let matched = Object.hasOwn(properties, key);
      if (matched)
        next = this.convert(properties[key], base, next);
      for (const [pattern, schema] of patterns) {
        if (!pattern.test(key))
          continue;
        matched = true;
        next = this.convert(schema, base, next);
      }
      if (!matched && additional !== void 0)
        next = this.convert(additional, base, next);
      if (next !== value2[key]) {
        out ??= { ...value2 };
        out[key] = next;
      }
    }
    return out ?? value2;
  }
  // ---------------------------------------------------------------------------------------------------------------
  // Pass 3: primitive coercion by type
  // ---------------------------------------------------------------------------------------------------------------
  coerceTypes(value2, schema, base) {
    if (!isSchemaObject(schema))
      return value2;
    const b = this.baseOf(schema, base);
    let next = value2;
    if (Array.isArray(schema.allOf))
      for (const member of schema.allOf)
        next = this.coerceTypes(next, member, b);
    if (Array.isArray(schema.anyOf))
      next = this.coerceUnion(next, schema.anyOf, b);
    if (Array.isArray(schema.oneOf))
      next = this.coerceUnion(next, schema.oneOf, b);
    const types = typesOf(schema);
    const matchesUnionMember = types.length > 1 && types.some((type) => matchesType(next, type));
    if (types.length > 0 && !matchesUnionMember) {
      for (const type of types) {
        const candidate = coercePrimitive(next, type);
        if (candidate !== next) {
          next = candidate;
          break;
        }
      }
    }
    if (types.includes("object") && isPlainObject(next))
      next = this.coerceProperties(next, schema, b);
    if (types.includes("array") && Array.isArray(next))
      next = this.coerceItems(next, schema, b);
    return next;
  }
  coerceUnion(value2, branches, base) {
    for (const branch of branches)
      if (this.passes(branch, base, value2) === true)
        return value2;
    for (const branch of branches) {
      const coerced = this.coerceTypes(value2, branch, base);
      if (this.passes(branch, base, coerced) === true)
        return coerced;
    }
    return value2;
  }
  coerceProperties(value2, schema, base) {
    const properties = isSchemaObject(schema.properties) ? schema.properties : {};
    const patterns = isSchemaObject(schema.patternProperties) ? Object.entries(schema.patternProperties).map(([pattern, item]) => [sharedRegex(pattern), item]) : [];
    const additional = isSchemaObject(schema.additionalProperties) ? schema.additionalProperties : void 0;
    let out;
    const set = (key, next) => {
      if (next === (out ?? value2)[key])
        return;
      out ??= { ...value2 };
      out[key] = next;
    };
    for (const [key, property] of Object.entries(properties)) {
      if (key in value2)
        set(key, this.coerceTypes(value2[key], property, base));
    }
    for (const key of Object.keys(value2)) {
      let matched = Object.hasOwn(properties, key);
      for (const [pattern, item] of patterns) {
        if (!pattern.test(key))
          continue;
        matched = true;
        set(key, this.coerceTypes((out ?? value2)[key], item, base));
      }
      if (!matched && additional !== void 0)
        set(key, this.coerceTypes(value2[key], additional, base));
    }
    return out ?? value2;
  }
  coerceItems(value2, schema, base) {
    return mapItems(value2, (item, i) => {
      const itemSchema = itemSchemaAt(schema, i);
      return isSchemaObject(itemSchema) ? this.coerceTypes(item, itemSchema, base) : item;
    });
  }
};
function itemSchemaAt(schema, index) {
  if (Array.isArray(schema.items))
    return schema.items[index];
  if (Array.isArray(schema.prefixItems) && index < schema.prefixItems.length)
    return schema.prefixItems[index];
  return schema.items;
}
function mapItems(items, map2) {
  let out;
  for (let i = 0; i < items.length; i++) {
    const next = map2(items[i], i);
    if (next === items[i])
      continue;
    out ??= items.slice();
    out[i] = next;
  }
  return out ?? items;
}
function orValue(result, value2) {
  return result === void 0 ? value2 : result.value;
}
function convertLiteral(literal, value2) {
  if (literal === value2)
    return value2;
  const result = typeof literal === "string" ? tryString(value2) : typeof literal === "number" ? tryNumber(value2) : typeof literal === "boolean" ? tryBoolean(value2) : typeof literal === "bigint" ? tryBigInt(value2) : void 0;
  return result !== void 0 && result.value === literal ? result.value : value2;
}
function tryString(value2) {
  if (typeof value2 === "bigint" || typeof value2 === "boolean" || isFiniteNumber(value2))
    return { value: String(value2) };
  if (value2 === null)
    return { value: "null" };
  if (typeof value2 === "string")
    return { value: value2 };
  if (value2 === void 0)
    return { value: "" };
  return void 0;
}
var MAX_BIGINT = BigInt(Number.MAX_SAFE_INTEGER);
var MIN_BIGINT = BigInt(Number.MIN_SAFE_INTEGER);
function tryNumber(value2) {
  if (typeof value2 === "bigint")
    return value2 <= MAX_BIGINT && value2 >= MIN_BIGINT ? { value: Number(value2) } : void 0;
  if (typeof value2 === "boolean")
    return { value: value2 ? 1 : 0 };
  if (isFiniteNumber(value2))
    return { value: value2 };
  if (value2 === null || value2 === void 0)
    return { value: 0 };
  if (typeof value2 !== "string")
    return void 0;
  const coerced = +value2;
  if (Number.isFinite(coerced))
    return { value: coerced };
  const lowercase = value2.toLowerCase();
  if (lowercase === "false")
    return { value: 0 };
  if (lowercase === "true")
    return { value: 1 };
  const big = bigIntOfString(value2);
  return big !== void 0 && big <= MAX_BIGINT && big >= MIN_BIGINT ? { value: Number(big) } : void 0;
}
function bigIntOfString(value2) {
  if (/^-?(0|[1-9]\d*)n$/.test(value2))
    return BigInt(value2.slice(0, -1));
  if (/^-?(0|[1-9]\d*)\.\d+$/.test(value2))
    return BigInt(value2.split(".")[0]);
  if (/^-?(0|[1-9]\d*)$/.test(value2))
    return BigInt(value2);
  return void 0;
}
function tryBigInt(value2) {
  if (typeof value2 === "bigint")
    return { value: value2 };
  if (typeof value2 === "boolean")
    return { value: value2 ? 1n : 0n };
  if (isFiniteNumber(value2))
    return { value: BigInt(Math.trunc(value2)) };
  if (value2 === null || value2 === void 0)
    return { value: 0n };
  if (typeof value2 !== "string")
    return void 0;
  const big = bigIntOfString(value2);
  if (big !== void 0)
    return { value: big };
  const lowercase = value2.toLowerCase();
  return lowercase === "false" ? { value: 0n } : lowercase === "true" ? { value: 1n } : void 0;
}
function tryUndefined(value2) {
  if (value2 === void 0 || value2 === null || value2 === 0n || value2 === false || value2 === 0)
    return { value: void 0 };
  if (typeof value2 !== "string")
    return void 0;
  const lowercase = value2.toLowerCase();
  return lowercase === "undefined" || lowercase === "null" || value2 === "" || value2 === "0" ? { value: void 0 } : void 0;
}
function tryBoolean(value2) {
  if (typeof value2 === "bigint")
    return value2 === 0n ? { value: false } : value2 === 1n ? { value: true } : void 0;
  if (typeof value2 === "boolean")
    return { value: value2 };
  if (isFiniteNumber(value2))
    return value2 === 0 ? { value: false } : value2 === 1 ? { value: true } : void 0;
  if (value2 === null || value2 === void 0)
    return { value: false };
  if (typeof value2 !== "string")
    return void 0;
  const lowercase = value2.toLowerCase();
  if (lowercase === "false" || value2 === "0")
    return { value: false };
  if (lowercase === "true" || value2 === "1")
    return { value: true };
  return void 0;
}
function tryNull(value2) {
  if (typeof value2 === "bigint")
    return value2 === 0n ? { value: null } : void 0;
  if (typeof value2 === "boolean")
    return value2 === false ? { value: null } : void 0;
  if (isFiniteNumber(value2))
    return value2 === 0 ? { value: null } : void 0;
  if (value2 === null || value2 === void 0)
    return { value: null };
  if (typeof value2 !== "string")
    return void 0;
  const lowercase = value2.toLowerCase();
  return lowercase === "undefined" || lowercase === "null" || value2 === "" || value2 === "0" ? { value: null } : void 0;
}
function isFiniteNumber(value2) {
  return typeof value2 === "number" && Number.isFinite(value2);
}
function typesOf(schema) {
  if (typeof schema.type === "string")
    return [schema.type];
  if (Array.isArray(schema.type))
    return schema.type.filter((type) => typeof type === "string");
  return [];
}
function matchesType(value2, type) {
  switch (type) {
    case "number":
      return Number.isFinite(value2);
    case "integer":
      return typeof value2 === "number" && Number.isInteger(value2);
    case "boolean":
      return typeof value2 === "boolean";
    case "string":
      return typeof value2 === "string";
    case "null":
      return value2 === null;
    case "bigint":
      return typeof value2 === "bigint";
    case "undefined":
      return value2 === void 0;
    case "array":
      return Array.isArray(value2);
    case "object":
      return isPlainObject(value2);
    default:
      return false;
  }
}
function coercePrimitive(value2, type) {
  switch (type) {
    case "number":
    case "integer": {
      if (value2 === null)
        return 0;
      if (typeof value2 === "string" && value2.trim() !== "") {
        const parsed = Number(value2);
        if (type === "number" ? Number.isFinite(parsed) : Number.isInteger(parsed))
          return parsed;
      }
      if (typeof value2 === "boolean")
        return value2 ? 1 : 0;
      return value2;
    }
    case "boolean":
      if (value2 === null)
        return false;
      if (value2 === "true" || value2 === 1)
        return true;
      if (value2 === "false" || value2 === 0)
        return false;
      return value2;
    case "string":
      if (value2 === null)
        return "";
      if (typeof value2 === "number" || typeof value2 === "boolean")
        return String(value2);
      return value2;
    case "null":
      return value2 === "" || value2 === 0 || value2 === false ? null : value2;
    default:
      return value2;
  }
}
function isPlainObject(value2) {
  return typeof value2 === "object" && value2 !== null && !Array.isArray(value2);
}

// node_modules/@earendil-works/pi-schema/dist/annotations.js
function newAnnotations() {
  return { props: null, allProps: false, items: 0, allItems: false, indexes: null };
}
function merge2(a, b) {
  if (b.props !== null)
    for (const k of b.props)
      addProp(a, k);
  a.allProps ||= b.allProps;
  if (b.items > a.items)
    a.items = b.items;
  a.allItems ||= b.allItems;
  if (b.indexes !== null)
    for (const i of b.indexes)
      addIndex(a, i);
}
function addProp(a, key) {
  if (a.props === null)
    a.props = /* @__PURE__ */ new Set();
  a.props.add(key);
}
function addIndex(a, index) {
  if (a.indexes === null)
    a.indexes = /* @__PURE__ */ new Set();
  a.indexes.add(index);
}
var ANNOTATING_TRUE = () => true;
var ANNOTATING_FALSE = () => false;
function indirectAnnotating(slot) {
  return (v, a) => slot.check(v, a);
}
function ignoreAnnotations(check2) {
  return (v) => check2(v);
}
function withFreshAnnotations(check2) {
  return (v) => check2(v, newAnnotations());
}
function scopedAnnotating(scope, uri, check2) {
  return (v, a) => {
    scope.push(uri);
    const ok = check2(v, a);
    scope.pop();
    return ok;
  };
}
function isolateAnnotations(check2) {
  return (v, a) => {
    const b = newAnnotations();
    if (!check2(v, b))
      return false;
    merge2(a, b);
    return true;
  };
}
function annotateAll(plain, parts) {
  return (v, a) => {
    if (!plain(v))
      return false;
    for (let i = 0; i < parts.length; i++)
      if (!parts[i](v, a))
        return false;
    return true;
  };
}
function annotateObject(props, patterns, additional) {
  const declared = new Set(props.map(([k]) => k));
  return (v, a) => {
    if (!isObject(v))
      return true;
    const seen = [];
    for (const [k, check2] of props) {
      if (!Object.hasOwn(v, k))
        continue;
      if (!check2(v[k]))
        return false;
      seen.push(k);
    }
    for (const k of Object.keys(v)) {
      let matched = declared.has(k);
      for (const [re, check2] of patterns) {
        if (re.test(k)) {
          if (!check2(v[k]))
            return false;
          matched = true;
          seen.push(k);
        }
      }
      if (!matched && additional !== void 0) {
        if (!additional(v[k]))
          return false;
        seen.push(k);
      }
    }
    for (const k of seen)
      addProp(a, k);
    return true;
  };
}
function annotateArray(prefix, rest, contains, minContains, maxContains) {
  return (v, a) => {
    if (!Array.isArray(v))
      return true;
    const m = Math.min(v.length, prefix.length);
    for (let i = 0; i < m; i++)
      if (!prefix[i](v[i]))
        return false;
    if (rest !== void 0) {
      for (let i = prefix.length; i < v.length; i++)
        if (!rest(v[i]))
          return false;
      a.allItems = true;
    }
    if (m > a.items)
      a.items = m;
    if (contains !== void 0) {
      let n = 0;
      for (let i = 0; i < v.length; i++) {
        if (contains(v[i])) {
          n++;
          addIndex(a, i);
        }
      }
      if (n < minContains || n > maxContains)
        return false;
    }
    return true;
  };
}
function annotateAny(branches, exactlyOne) {
  return (v, a) => {
    let n = 0;
    for (const branch of branches) {
      const b = newAnnotations();
      if (branch(v, b)) {
        n++;
        merge2(a, b);
      }
    }
    return exactlyOne ? n === 1 : n > 0;
  };
}
function annotateIf(cond, then, otherwise) {
  return (v, a) => {
    const b = newAnnotations();
    if (cond(v, b)) {
      merge2(a, b);
      return then === void 0 || then(v, a);
    }
    return otherwise === void 0 || otherwise(v, a);
  };
}
function annotateDependent(key, check2) {
  return (v, a) => !isObject(v) || !Object.hasOwn(v, key) || check2(v, a);
}
function unevaluatedProperties(check2) {
  return (v, a) => {
    if (!isObject(v) || a.allProps)
      return true;
    for (const k of Object.keys(v))
      if (!(a.props?.has(k) ?? false) && !check2(v[k]))
        return false;
    a.allProps = true;
    return true;
  };
}
function unevaluatedItems(check2) {
  return (v, a) => {
    if (!Array.isArray(v) || a.allItems)
      return true;
    for (let i = a.items; i < v.length; i++)
      if (!(a.indexes?.has(i) ?? false) && !check2(v[i]))
        return false;
    a.allItems = true;
    return true;
  };
}

// node_modules/@earendil-works/pi-schema/dist/compiler.js
var RESTART = /* @__PURE__ */ Symbol("restart");
var Compiler = class {
  r;
  draft;
  formats;
  /** Whether checks track the dynamic scope (the schema has a bookended `$dynamicRef`). */
  dynamic;
  schema;
  scope;
  cache = /* @__PURE__ */ new Map();
  annotatingCache = /* @__PURE__ */ new Map();
  constructor(schema, options, dynamic) {
    this.schema = schema;
    this.r = new Resolver(schema, options);
    this.draft = this.r.draft;
    this.formats = options.formats;
    this.dynamic = dynamic;
    this.scope = [];
  }
  /** The check of the root schema. */
  root() {
    return this.check(this.schema, this.r.rootBase);
  }
  /** The check of a schema (cached by schema object; a recursive reference goes through an indirection). */
  check(node, base) {
    if (node === true)
      return ALWAYS;
    if (node === false)
      return NEVER;
    if (!isSchemaObject(node))
      throw new Error(`A schema must be an object or a boolean, got ${JSON.stringify(node)}`);
    const cached = this.cache.get(node);
    if (cached !== void 0)
      return cached;
    const bare = this.bareType(node);
    if (bare !== void 0)
      return bare;
    const slot = { check: void 0 };
    this.cache.set(node, indirect(slot));
    const check2 = this.build(node, this.r.baseFor(node, base));
    slot.check = check2;
    this.cache.set(node, check2);
    return check2;
  }
  build(node, base) {
    if (this.draft === "7" && typeof node.$ref === "string")
      return this.ref(node.$ref, base);
    if (this.draft !== "7" && (node.unevaluatedProperties !== void 0 || node.unevaluatedItems !== void 0)) {
      return withFreshAnnotations(this.annotating(node, base));
    }
    const check2 = this.plain(node, base);
    return this.dynamic && this.r.isResource(node, base) ? scopedCheck(this.scope, base, check2) : check2;
  }
  /**
   * The module-level check of a schema that is only a `type` (with annotations), `ALWAYS` for one with no assertion
   * at all; undefined for every other schema. These are the most common subschemas and cost nothing to share.
   */
  bareType(node) {
    let type;
    for (const k in node) {
      if (k === "type")
        type = node.type;
      else if (!NEUTRAL_KEYWORDS.has(k))
        return void 0;
    }
    if (type === void 0)
      return ALWAYS;
    return typeof type === "string" ? TYPE_CHECKS.get(type) : void 0;
  }
  /** Every keyword of `node`, not tracking annotations. */
  plain(node, base) {
    const parts = [];
    const types = node.type === void 0 ? void 0 : Array.isArray(node.type) ? node.type : [node.type];
    const single = types?.length === 1 ? types[0] : void 0;
    let typeInGroup = false;
    if (single === "bytes") {
      parts.push(bytesCheck(number(node.minLength) ?? 0, number(node.maxLength) ?? Number.POSITIVE_INFINITY));
      typeInGroup = true;
    } else {
      const string = this.stringGroup(node, single === "string");
      if (string !== void 0)
        parts.push(string);
      const numeric = single === "number" || single === "integer" || single === "bigint";
      const mode = single === "number" ? 1 : single === "integer" ? 2 : single === "bigint" ? 3 : 0;
      const number2 = this.numberGroup(node, mode);
      if (number2 !== void 0)
        parts.push(number2);
      const object = this.objectGroup(node, base, single === "object");
      if (object !== void 0)
        parts.push(object);
      const array = this.arrayGroup(node, base, single === "array");
      if (array !== void 0)
        parts.push(array);
      typeInGroup = single === "string" && string !== void 0 || numeric && number2 !== void 0 || single === "object" && object !== void 0 || single === "array" && array !== void 0;
    }
    if (types !== void 0 && !typeInGroup)
      parts.unshift(typeCheck(types));
    this.inPlace(node, base, parts);
    return and(parts);
  }
  // The keywords that apply to the value itself, whatever its type.
  inPlace(node, base, parts) {
    if (Array.isArray(node.enum))
      parts.push(enumCheck(node.enum));
    if (Object.hasOwn(node, "const"))
      parts.push(constCheck(node.const));
    if (Array.isArray(node.allOf))
      parts.push(and(node.allOf.map((s) => this.check(s, base))));
    if (Array.isArray(node.anyOf))
      parts.push(this.union(node.anyOf, base, false));
    if (Array.isArray(node.oneOf))
      parts.push(this.union(node.oneOf, base, true));
    if (node.not !== void 0)
      parts.push(notCheck(this.check(node.not, base)));
    if (node.if !== void 0 && (node.then !== void 0 || node.else !== void 0)) {
      const then = node.then === void 0 ? ALWAYS : this.check(node.then, base);
      const otherwise = node.else === void 0 ? ALWAYS : this.check(node.else, base);
      parts.push(ifCheck(this.check(node.if, base), then, otherwise));
    }
    if (typeof node.$ref === "string")
      parts.push(this.ref(node.$ref, base));
    if (this.draft !== "7" && typeof node.$dynamicRef === "string") {
      parts.push(this.dynamicRef(node.$dynamicRef, base));
    }
  }
  union(branches, base, exactlyOne) {
    const checks = () => branches.map((s) => this.check(s, base));
    return constUnion(branches, exactlyOne) ?? this.tagged(branches, base) ?? (exactlyOne ? oneCheck(checks()) : anyOf(checks()));
  }
  ref(ref, base) {
    const target = this.r.resolve(ref, base);
    const check2 = this.check(target.node, target.base);
    return this.dynamic && target.base !== base ? scopedCheck(this.scope, target.base, check2) : check2;
  }
  dynamicRef(ref, base) {
    const resolved = this.bookended(ref, base);
    if (resolved === void 0)
      return this.ref(ref, base);
    const { initial, name } = resolved;
    const fallback = this.check(initial.node, initial.base);
    const lookup = this.dynamicLookup(name, (node, b) => this.check(node, b));
    const scope = this.scope;
    return (v) => {
      for (let i = 0; i < scope.length; i++) {
        const check2 = lookup(scope[i]);
        if (check2 !== null)
          return check2(v);
      }
      return fallback(v);
    };
  }
  /** The initial target and anchor name of a `$dynamicRef` that resolves dynamically, or undefined for a plain ref. */
  bookended(ref, base) {
    const initial = this.r.resolve(ref, base);
    const uri = resolveUri(ref, base);
    const name = uri.slice(documentOf(uri).length + 1);
    const anchored = isSchemaObject(initial.node) && initial.node.$dynamicAnchor === name;
    if (name === "" || name.startsWith("/") || !anchored)
      return void 0;
    if (!this.dynamic)
      throw RESTART;
    return { initial, name };
  }
  // Resolved at run time against the dynamic scope, so a schema with a bookended $dynamicRef keeps its compiler.
  dynamicLookup(name, compile2) {
    const found = /* @__PURE__ */ new Map();
    return (uri) => {
      const key = `${uri}#${name}`;
      let check2 = found.get(key);
      if (check2 === void 0) {
        const target = this.r.dynamicAnchors.get(key);
        check2 = target === void 0 ? null : compile2(target, this.r.baseOf.get(target) ?? uri);
        found.set(key, check2);
      }
      return check2;
    };
  }
  /** anyOf/oneOf whose branches are all objects with a distinct required const on one key: the tag picks the branch. */
  tagged(branches, base) {
    if (branches.length < 2)
      return void 0;
    const resolved = [];
    for (const branch of branches) {
      if (!isSchemaObject(branch))
        return void 0;
      const ref = typeof branch.$ref === "string" && Object.keys(branch).length === 1 ? branch.$ref : void 0;
      const node = ref === void 0 ? branch : this.r.resolve(ref, this.r.baseFor(branch, base)).node;
      if (!isSchemaObject(node))
        return void 0;
      resolved.push(node);
    }
    const first = resolved[0].properties;
    if (!isSchemaObject(first))
      return void 0;
    for (const key of Object.keys(first)) {
      const tags = resolved.map((s) => tagOf(s, key));
      if (tags.some((t) => t === void 0) || new Set(tags).size !== tags.length)
        continue;
      return taggedCheck(key, tags, branches.map((s) => this.check(s, base)));
    }
    return void 0;
  }
  stringGroup(node, strict) {
    const min = number(node.minLength) ?? 0;
    const max = number(node.maxLength) ?? Number.POSITIVE_INFINITY;
    const re = typeof node.pattern === "string" ? sharedRegex(node.pattern) : void 0;
    const format = this.formats !== void 0 && typeof node.format === "string" && Object.hasOwn(this.formats, node.format) ? this.formats[node.format] : void 0;
    if (min === 0 && max === Number.POSITIVE_INFINITY && re === void 0 && format === void 0)
      return void 0;
    return stringCheck(strict, min, max, re, format);
  }
  numberGroup(node, mode) {
    const min = bound(node.minimum);
    const max = bound(node.maximum);
    const xmin = bound(node.exclusiveMinimum);
    const xmax = bound(node.exclusiveMaximum);
    const multipleOf = bound(node.multipleOf);
    if ([min, max, xmin, xmax, multipleOf].every((x) => x === void 0))
      return void 0;
    const inf = Number.POSITIVE_INFINITY;
    return numberCheck(mode, min ?? -inf, max ?? inf, xmin ?? -inf, xmax ?? inf, multipleOf);
  }
  objectGroup(node, base, strict) {
    const onlyCore = OBJECT_EXTRAS.every((k) => node[k] === void 0);
    const core = this.objectCore(node, base, onlyCore ? strict ? GUARD_STRICT : GUARD_LOOSE : GUARD_NONE);
    if (core !== void 0 && onlyCore)
      return core;
    const parts = core === void 0 ? [] : [core];
    if (node.propertyNames !== void 0)
      parts.push(propertyNamesCheck(this.check(node.propertyNames, base)));
    const minProperties = number(node.minProperties);
    const maxProperties = number(node.maxProperties);
    if (minProperties !== void 0 || maxProperties !== void 0) {
      parts.push(propertyCountCheck(minProperties ?? 0, maxProperties ?? Number.POSITIVE_INFINITY));
    }
    const dependentRequired = [];
    const dependentSchemas = [];
    if (this.draft !== "7") {
      for (const [k, list] of entries(node.dependentRequired))
        if (Array.isArray(list))
          dependentRequired.push([k, list]);
      for (const [k, s] of entries(node.dependentSchemas))
        dependentSchemas.push([k, this.check(s, base)]);
    }
    for (const [k, d] of entries(node.dependencies)) {
      if (Array.isArray(d))
        dependentRequired.push([k, d]);
      else
        dependentSchemas.push([k, this.check(d, base)]);
    }
    if (dependentRequired.length > 0)
      parts.push(dependentRequiredCheck(dependentRequired));
    if (dependentSchemas.length > 0)
      parts.push(dependentSchemasCheck(dependentSchemas));
    if (parts.length === 0)
      return strict ? IS_OBJECT : void 0;
    return guardObject(and(parts), strict);
  }
  objectCore(node, base, guard) {
    const properties = isSchemaObject(node.properties) ? node.properties : {};
    const required = Array.isArray(node.required) ? node.required.filter((k) => typeof k === "string") : [];
    const patterns = isSchemaObject(node.patternProperties) ? node.patternProperties : {};
    const additional = node.additionalProperties;
    const keys = Object.keys(properties);
    const patternKeys = Object.keys(patterns);
    if (keys.length + required.length + patternKeys.length === 0 && (additional === void 0 || additional === true)) {
      return void 0;
    }
    const entries2 = [];
    for (const k of keys) {
      const check2 = this.check(properties[k], base);
      const leaf2 = leafOf(check2);
      const flags = (leaf2?.[0] ?? 0) | (required.includes(k) ? REQUIRED : 0) | (k in Object.prototype ? INHERITED : 0);
      entries2.push(k, leaf2 === void 0 ? check2 : leaf2[1], flags);
    }
    const extraRequired = required.filter((k) => !Object.hasOwn(properties, k));
    const pats = patternKeys.map((p) => [sharedRegex(p), this.check(patterns[p], base)]);
    const extra = additional === void 0 || additional === true ? void 0 : this.check(additional, base);
    if (pats.length === 0 && extraRequired.length === 0 && (extra === void 0 || additional === false)) {
      const requiredCount = keys.filter((k) => required.includes(k)).length;
      return declaredObject(entries2, requiredCount, additional === false, guard);
    }
    return openObject(entries2, keys, extraRequired, pats, extra, guard);
  }
  arrayGroup(node, base, strict) {
    let prefix = [];
    let rest;
    if (Array.isArray(node.items)) {
      prefix = node.items;
      rest = node.additionalItems;
    } else {
      if (this.draft !== "7" && Array.isArray(node.prefixItems))
        prefix = node.prefixItems;
      rest = node.items;
    }
    const prefixChecks = prefix.map((s) => this.check(s, base));
    const restCheck = rest === void 0 || rest === true ? void 0 : this.check(rest, base);
    const minItems = number(node.minItems);
    const maxItems = number(node.maxItems);
    if (node.contains === void 0 && node.uniqueItems !== true && (prefixChecks.length > 0 || restCheck !== void 0)) {
      const guard = strict ? GUARD_STRICT : GUARD_LOOSE;
      return listCheck(guard, minItems ?? 0, maxItems ?? Number.POSITIVE_INFINITY, prefixChecks, restCheck);
    }
    const parts = [];
    if (prefixChecks.length > 0 || restCheck !== void 0)
      parts.push(itemsCheck(prefixChecks, restCheck));
    if (minItems !== void 0 || maxItems !== void 0) {
      parts.push(lengthCheck(minItems ?? 0, maxItems ?? Number.POSITIVE_INFINITY));
    }
    if (node.contains !== void 0) {
      const min = this.draft === "7" ? 1 : number(node.minContains) ?? 1;
      const max = this.draft === "7" ? Number.POSITIVE_INFINITY : number(node.maxContains) ?? Number.POSITIVE_INFINITY;
      parts.push(containsCheck(this.check(node.contains, base), min, max));
    }
    if (node.uniqueItems === true)
      parts.push(uniqueCheck);
    if (parts.length === 0)
      return strict ? IS_ARRAY : void 0;
    return guardArray(and(parts), strict);
  }
  /** The annotating check of a schema evaluated in place (only below `unevaluatedProperties`/`unevaluatedItems`). */
  annotating(node, base) {
    if (node === true)
      return ANNOTATING_TRUE;
    if (node === false)
      return ANNOTATING_FALSE;
    if (!isSchemaObject(node))
      throw new Error(`A schema must be an object or a boolean, got ${JSON.stringify(node)}`);
    const cached = this.annotatingCache.get(node);
    if (cached !== void 0)
      return cached;
    const slot = { check: void 0 };
    this.annotatingCache.set(node, indirectAnnotating(slot));
    const check2 = this.buildAnnotating(node, this.r.baseFor(node, base));
    slot.check = check2;
    this.annotatingCache.set(node, check2);
    return check2;
  }
  buildAnnotating(node, base) {
    const rest = {};
    let annotates = false;
    for (const k of Object.keys(node)) {
      if (ANNOTATING.has(k))
        annotates = true;
      else
        rest[k] = node[k];
    }
    const plain = this.plain(rest, base);
    const parts = [];
    if (annotates)
      this.annotatingParts(node, base, parts);
    const all = parts.length === 0 ? ignoreAnnotations(plain) : annotateAll(plain, parts);
    const own = node.unevaluatedProperties !== void 0 || node.unevaluatedItems !== void 0 ? isolateAnnotations(all) : all;
    return this.dynamic && this.r.isResource(node, base) ? scopedAnnotating(this.scope, base, own) : own;
  }
  annotatingParts(node, base, parts) {
    if (node.properties !== void 0 || node.patternProperties !== void 0 || node.additionalProperties !== void 0) {
      const props = entries(node.properties).map(([k, s]) => [k, this.check(s, base)]);
      const pats = entries(node.patternProperties).map(([p, s]) => [sharedRegex(p), this.check(s, base)]);
      const extra = node.additionalProperties === void 0 ? void 0 : this.check(node.additionalProperties, base);
      parts.push(annotateObject(props, pats, extra));
    }
    if (node.prefixItems !== void 0 || node.items !== void 0 || node.contains !== void 0) {
      const prefix = Array.isArray(node.prefixItems) ? node.prefixItems : Array.isArray(node.items) ? node.items : [];
      const rest = Array.isArray(node.items) ? node.additionalItems : node.items;
      parts.push(annotateArray(prefix.map((s) => this.check(s, base)), rest === void 0 ? void 0 : this.check(rest, base), node.contains === void 0 ? void 0 : this.check(node.contains, base), number(node.minContains) ?? 1, number(node.maxContains) ?? Number.POSITIVE_INFINITY));
    }
    if (Array.isArray(node.allOf))
      for (const s of node.allOf)
        parts.push(this.annotating(s, base));
    if (Array.isArray(node.anyOf))
      parts.push(annotateAny(node.anyOf.map((s) => this.annotating(s, base)), false));
    if (Array.isArray(node.oneOf))
      parts.push(annotateAny(node.oneOf.map((s) => this.annotating(s, base)), true));
    if (node.if !== void 0) {
      const then = node.then === void 0 ? void 0 : this.annotating(node.then, base);
      const otherwise = node.else === void 0 ? void 0 : this.annotating(node.else, base);
      parts.push(annotateIf(this.annotating(node.if, base), then, otherwise));
    }
    if (typeof node.$ref === "string")
      parts.push(this.annotatingRef(node.$ref, base));
    if (typeof node.$dynamicRef === "string")
      parts.push(this.annotatingDynamicRef(node.$dynamicRef, base));
    for (const [k, s] of entries(node.dependentSchemas))
      parts.push(annotateDependent(k, this.annotating(s, base)));
    if (node.unevaluatedProperties !== void 0) {
      parts.push(unevaluatedProperties(this.check(node.unevaluatedProperties, base)));
    }
    if (node.unevaluatedItems !== void 0)
      parts.push(unevaluatedItems(this.check(node.unevaluatedItems, base)));
  }
  annotatingRef(ref, base) {
    const target = this.r.resolve(ref, base);
    const check2 = this.annotating(target.node, target.base);
    return this.dynamic && target.base !== base ? scopedAnnotating(this.scope, target.base, check2) : check2;
  }
  annotatingDynamicRef(ref, base) {
    const resolved = this.bookended(ref, base);
    if (resolved === void 0)
      return this.annotatingRef(ref, base);
    const { initial, name } = resolved;
    const fallback = this.annotating(initial.node, initial.base);
    const lookup = this.dynamicLookup(name, (node, b) => this.annotating(node, b));
    const scope = this.scope;
    return (v, a) => {
      for (let i = 0; i < scope.length; i++) {
        const check2 = lookup(scope[i]);
        if (check2 !== null)
          return check2(v, a);
      }
      return fallback(v, a);
    };
  }
};
var NEUTRAL_KEYWORDS = /* @__PURE__ */ new Set([
  "$schema",
  "$comment",
  "title",
  "description",
  "default",
  "examples",
  "deprecated",
  "readOnly",
  "writeOnly",
  "$defs",
  "definitions",
  "contentEncoding",
  "contentMediaType",
  "minContains",
  "maxContains",
  "$vocabulary"
]);
var OBJECT_EXTRAS = [
  "propertyNames",
  "minProperties",
  "maxProperties",
  "dependentRequired",
  "dependentSchemas",
  "dependencies"
];
var ANNOTATING = /* @__PURE__ */ new Set([
  "properties",
  "patternProperties",
  "additionalProperties",
  "prefixItems",
  "items",
  "additionalItems",
  "contains",
  "minContains",
  "maxContains",
  "allOf",
  "anyOf",
  "oneOf",
  "if",
  "then",
  "else",
  "$ref",
  "$dynamicRef",
  "dependentSchemas",
  "unevaluatedProperties",
  "unevaluatedItems"
]);
function constUnion(branches, exactlyOne) {
  const values = [];
  for (const branch of branches) {
    if (!isSchemaObject(branch) || !Object.hasOwn(branch, "const"))
      return void 0;
    for (const k of Object.keys(branch))
      if (k !== "const" && !NEUTRAL_KEYWORDS.has(k))
        return void 0;
    if (typeof branch.const === "object" && branch.const !== null)
      return void 0;
    if (exactlyOne && values.includes(branch.const))
      return void 0;
    values.push(branch.const);
  }
  return enumCheck(values);
}
function anyOf(checks) {
  const types = [];
  const rest = [];
  for (const check2 of checks) {
    const type = BARE_TYPES.get(check2);
    if (type === void 0)
      rest.push(check2);
    else
      types.push(type);
  }
  return types.length === 0 ? anyCheck(rest) : maskedAnyCheck(typeMask(types), rest);
}
var BARE_TYPES = new Map([...TYPE_CHECKS].map(([type, check2]) => [check2, type]));
function tagOf(branch, key) {
  const properties = branch.properties;
  if (branch.type !== "object" || !Array.isArray(branch.required) || !branch.required.includes(key))
    return void 0;
  const tag = isSchemaObject(properties) ? properties[key] : void 0;
  if (!isSchemaObject(tag) || !Object.hasOwn(tag, "const"))
    return void 0;
  return typeof tag.const === "object" && tag.const !== null ? void 0 : tag.const;
}
function bound(value2) {
  return typeof value2 === "number" || typeof value2 === "bigint" ? value2 : void 0;
}
function number(value2) {
  return typeof value2 === "number" ? value2 : void 0;
}
function entries(value2) {
  return isSchemaObject(value2) ? Object.entries(value2) : [];
}

// node_modules/@earendil-works/pi-schema/dist/explain.js
var Explainer = class {
  c;
  schema;
  /**
   * The errors of `$ref` targets for object values, within one errors() call: a recursive union explains each branch
   * to pick the one to blame, and every branch would explain the same children again, exponentially in the depth.
   */
  memo = void 0;
  constructor(compiler2, schema) {
    this.c = compiler2;
    this.schema = schema;
    compiler2.root();
  }
  /** The errors of `value`, at least one (`value` failed the check). */
  errors(value2) {
    const out = [];
    try {
      this.walk(this.schema, this.c.r.rootBase, value2, "", out);
    } finally {
      this.memo = void 0;
    }
    if (out.length === 0)
      out.push({ path: "", keyword: "schema", message: "invalid" });
    return out;
  }
  ok(node, base, v) {
    return this.c.check(node, base)(v);
  }
  // For $dynamicRef schemas this check runs outside the original dynamic scope, so their errors are approximate.
  walk(node, base, v, path, out) {
    if (node === true)
      return;
    if (node === false) {
      out.push({ path, keyword: "false", message: "no value is allowed here" });
      return;
    }
    if (!isSchemaObject(node))
      return;
    const b = this.c.r.baseFor(node, base);
    if (this.ok(node, b, v))
      return;
    const start = out.length;
    const push = (keyword, message, at = path) => {
      out.push({ path: at, keyword, message });
    };
    if (this.c.draft === "7" && typeof node.$ref === "string") {
      this.walkRef(node.$ref, b, v, path, out);
      return;
    }
    if (node.type !== void 0) {
      const types = Array.isArray(node.type) ? node.type : [node.type];
      const checks = types.map((t) => (typeof t === "string" ? TYPE_CHECKS.get(t) : void 0) ?? NEVER);
      if (!checks.some((check2) => check2(v))) {
        push("type", `expected ${types.join(" or ")}, got ${typeName(v)}`);
        return;
      }
    }
    if (Array.isArray(node.enum) && !enumCheck(node.enum)(v))
      push("enum", `expected one of ${listValues(node.enum)}`);
    if (Object.hasOwn(node, "const") && !constCheck(node.const)(v))
      push("const", `expected ${JSON.stringify(node.const)}`);
    if (typeof v === "string" && node.type !== "bytes")
      this.walkString(node, v, push);
    if (v instanceof Uint8Array && node.type === "bytes")
      this.walkBytes(node, v, push);
    if (typeof v === "number" || typeof v === "bigint")
      this.walkNumber(node, v, push);
    if (isObject(v))
      this.walkObject(node, b, v, path, out, push);
    if (Array.isArray(v))
      this.walkArray(node, b, v, path, out, push);
    if (Array.isArray(node.allOf))
      for (const s of node.allOf)
        this.walk(s, b, v, path, out);
    if (Array.isArray(node.anyOf))
      this.walkUnion(node.anyOf, b, v, path, out, false);
    if (Array.isArray(node.oneOf))
      this.walkUnion(node.oneOf, b, v, path, out, true);
    if (node.not !== void 0 && this.ok(node.not, b, v))
      push("not", "must not match the schema in not");
    if (node.if !== void 0) {
      const branch = this.ok(node.if, b, v) ? node.then : node.else;
      if (branch !== void 0)
        this.walk(branch, b, v, path, out);
    }
    if (typeof node.$ref === "string")
      this.walkRef(node.$ref, b, v, path, out);
    if (out.length === start && (node.unevaluatedProperties !== void 0 || node.unevaluatedItems !== void 0)) {
      this.walkUnevaluated(node, b, v, path, out);
    }
    if (out.length === start && typeof node.$dynamicRef === "string") {
      push("$dynamicRef", "does not match the dynamically referenced schema");
    }
  }
  walkRef(ref, base, v, path, out) {
    const target = this.c.r.resolve(ref, base);
    if (target.node === false && this.c.r.isUnresolved(ref, base)) {
      out.push({ path, keyword: "$ref", message: `unresolved reference ${ref}` });
      return;
    }
    if (!isSchemaObject(target.node) || typeof v !== "object" || v === null) {
      this.walk(target.node, target.base, v, path, out);
      return;
    }
    this.memo ??= /* @__PURE__ */ new Map();
    let values = this.memo.get(target.node);
    const known = values?.get(v);
    if (known !== void 0 && known.path === path) {
      out.push(...known.errors);
      return;
    }
    const errors = [];
    this.walk(target.node, target.base, v, path, errors);
    if (values === void 0) {
      values = /* @__PURE__ */ new Map();
      this.memo.set(target.node, values);
    }
    values.set(v, { path, errors });
    out.push(...errors);
  }
  walkString(node, v, push) {
    const n = codePoints(v);
    if (typeof node.minLength === "number" && n < node.minLength) {
      push("minLength", `expected at least ${node.minLength} characters`);
    }
    if (typeof node.maxLength === "number" && n > node.maxLength) {
      push("maxLength", `expected at most ${node.maxLength} characters`);
    }
    if (typeof node.pattern === "string" && !sharedRegex(node.pattern).test(v)) {
      push("pattern", `expected to match ${node.pattern}`);
    }
    const formats2 = this.c.formats;
    const format = formats2 !== void 0 && typeof node.format === "string" && Object.hasOwn(formats2, node.format) ? formats2[node.format] : void 0;
    if (format !== void 0 && !format(v))
      push("format", `expected format ${node.format}`);
  }
  walkBytes(node, v, push) {
    if (typeof node.minLength === "number" && v.length < node.minLength) {
      push("minLength", `expected at least ${node.minLength} bytes`);
    }
    if (typeof node.maxLength === "number" && v.length > node.maxLength) {
      push("maxLength", `expected at most ${node.maxLength} bytes`);
    }
  }
  // Numbers and bigints alike: bounds of either kind compare with values of either kind.
  walkNumber(node, v, push) {
    const { minimum, maximum, exclusiveMinimum, exclusiveMaximum, multipleOf } = node;
    if (isBound(minimum) && v < minimum)
      push("minimum", `expected >= ${minimum}`);
    if (isBound(maximum) && v > maximum)
      push("maximum", `expected <= ${maximum}`);
    if (isBound(exclusiveMinimum) && v <= exclusiveMinimum)
      push("exclusiveMinimum", `expected > ${exclusiveMinimum}`);
    if (isBound(exclusiveMaximum) && v >= exclusiveMaximum)
      push("exclusiveMaximum", `expected < ${exclusiveMaximum}`);
    if (isBound(multipleOf) && !isMultiple(v, multipleOf))
      push("multipleOf", `expected a multiple of ${multipleOf}`);
  }
  walkObject(node, b, v, path, out, push) {
    const properties = isSchemaObject(node.properties) ? node.properties : {};
    const required = Array.isArray(node.required) ? node.required : [];
    for (const k of required) {
      if (typeof k !== "string")
        continue;
      const accepted = v[k] === void 0 && Object.hasOwn(properties, k) && this.ok(properties[k], b, void 0);
      if (!Object.hasOwn(v, k) || v[k] === void 0 && !accepted)
        push("required", "missing", pointer(path, k));
    }
    for (const k of Object.keys(properties)) {
      if (Object.hasOwn(v, k) && v[k] !== void 0)
        this.walk(properties[k], b, v[k], pointer(path, k), out);
    }
    const patterns = isSchemaObject(node.patternProperties) ? Object.entries(node.patternProperties) : [];
    for (const k of Object.keys(v)) {
      let matched = Object.hasOwn(properties, k);
      for (const [p, s] of patterns) {
        if (sharedRegex(p).test(k)) {
          matched = true;
          this.walk(s, b, v[k], pointer(path, k), out);
        }
      }
      if (!matched && node.additionalProperties !== void 0) {
        if (node.additionalProperties === false)
          push("additionalProperties", "unknown field", pointer(path, k));
        else
          this.walk(node.additionalProperties, b, v[k], pointer(path, k), out);
      }
      if (node.propertyNames !== void 0 && !this.ok(node.propertyNames, b, k)) {
        push("propertyNames", "invalid property name", pointer(path, k));
      }
    }
    const count = Object.keys(v).length;
    if (typeof node.minProperties === "number" && count < node.minProperties) {
      push("minProperties", `expected at least ${node.minProperties} properties`);
    }
    if (typeof node.maxProperties === "number" && count > node.maxProperties) {
      push("maxProperties", `expected at most ${node.maxProperties} properties`);
    }
    const dependencies = {
      ...this.c.draft === "7" || !isSchemaObject(node.dependentRequired) ? {} : node.dependentRequired,
      ...isSchemaObject(node.dependencies) ? node.dependencies : {}
    };
    for (const [k, d] of Object.entries(dependencies)) {
      if (!Object.hasOwn(v, k))
        continue;
      if (!Array.isArray(d))
        this.walk(d, b, v, path, out);
      else
        for (const r of d)
          if (!Object.hasOwn(v, r))
            push("dependentRequired", `required when ${k} is present`, pointer(path, r));
    }
    if (this.c.draft !== "7" && isSchemaObject(node.dependentSchemas)) {
      for (const [k, s] of Object.entries(node.dependentSchemas))
        if (Object.hasOwn(v, k))
          this.walk(s, b, v, path, out);
    }
  }
  walkArray(node, b, v, path, out, push) {
    let prefix = [];
    let rest;
    if (Array.isArray(node.items)) {
      prefix = node.items;
      rest = node.additionalItems;
    } else {
      if (this.c.draft !== "7" && Array.isArray(node.prefixItems))
        prefix = node.prefixItems;
      rest = node.items;
    }
    for (let i = 0; i < v.length; i++) {
      const s = i < prefix.length ? prefix[i] : rest;
      if (s !== void 0)
        this.walk(s, b, v[i], `${path}/${i}`, out);
    }
    if (typeof node.minItems === "number" && v.length < node.minItems) {
      push("minItems", `expected at least ${node.minItems} items`);
    }
    if (typeof node.maxItems === "number" && v.length > node.maxItems) {
      push("maxItems", `expected at most ${node.maxItems} items`);
    }
    if (node.uniqueItems === true && !uniqueCheck(v))
      push("uniqueItems", "expected unique items");
    if (node.contains !== void 0) {
      const draft7 = this.c.draft === "7";
      const min = draft7 || typeof node.minContains !== "number" ? 1 : node.minContains;
      const max = draft7 || typeof node.maxContains !== "number" ? Number.POSITIVE_INFINITY : node.maxContains;
      if (!containsCheck(this.c.check(node.contains, b), min, max)(v)) {
        push("contains", containsMessage(min, max));
      }
    }
  }
  walkUnion(branches, b, v, path, out, exactlyOne) {
    const matches = branches.filter((s) => this.ok(s, b, v)).length;
    if (matches === 1 || !exactlyOne && matches > 0)
      return;
    const keyword = exactlyOne ? "oneOf" : "anyOf";
    if (matches > 1) {
      out.push({ path, keyword, message: "matches more than one alternative" });
      return;
    }
    const tag = this.tagOf(branches, b);
    if (tag !== void 0 && isObject(v)) {
      const i = tag.values.indexOf(v[tag.key]);
      if (i < 0)
        out.push({
          path: pointer(path, tag.key),
          keyword,
          message: `expected one of ${listValues(tag.values)}`
        });
      else
        this.walk(branches[i], b, v, path, out);
      return;
    }
    let best;
    for (const s of branches) {
      const errors = [];
      this.walk(s, b, v, path, errors);
      if (errors.length === 0)
        continue;
      const declared = isObject(v) ? this.declaredKeys(s, b, v) : 0;
      const better = best === void 0 || declared > best.declared || declared === best.declared && errors[0].path.length > best.errors[0].path.length;
      if (better)
        best = { errors, declared };
    }
    out.push(...best?.errors ?? [{ path, keyword, message: "matches no alternative" }]);
  }
  /** How many of the keys of `v` the branch `s` (through a `$ref`) declares in `properties`. */
  declaredKeys(s, b, v) {
    const node = isSchemaObject(s) && typeof s.$ref === "string" ? this.c.r.resolve(s.$ref, this.c.r.baseFor(s, b)).node : s;
    const properties = isSchemaObject(node) && isSchemaObject(node.properties) ? node.properties : {};
    return Object.keys(v).filter((k) => Object.hasOwn(properties, k)).length;
  }
  tagOf(branches, b) {
    const resolved = branches.map((s) => isSchemaObject(s) && typeof s.$ref === "string" ? this.c.r.resolve(s.$ref, this.c.r.baseFor(s, b)).node : s);
    const first = resolved[0];
    if (!isSchemaObject(first) || !isSchemaObject(first.properties))
      return void 0;
    for (const key of Object.keys(first.properties)) {
      const values = resolved.map((s) => {
        const tag = isSchemaObject(s) && isSchemaObject(s.properties) ? s.properties[key] : void 0;
        return isSchemaObject(tag) ? tag.const : void 0;
      });
      const primitive = values.every((x) => x !== void 0 && (typeof x !== "object" || x === null));
      if (primitive && new Set(values).size === values.length)
        return { key, values };
    }
    return void 0;
  }
  walkUnevaluated(node, b, v, path, out) {
    const { unevaluatedProperties: unevaluatedProperties2, unevaluatedItems: unevaluatedItems2, $id: _id, ...rest } = node;
    const a = newAnnotations();
    this.c.annotating(rest, b)(v, a);
    if (isObject(v) && unevaluatedProperties2 !== void 0 && !a.allProps) {
      for (const k of Object.keys(v)) {
        if (a.props?.has(k))
          continue;
        if (unevaluatedProperties2 === false) {
          out.push({ path: pointer(path, k), keyword: "unevaluatedProperties", message: "unknown field" });
        } else
          this.walk(unevaluatedProperties2, b, v[k], pointer(path, k), out);
      }
    }
    if (Array.isArray(v) && unevaluatedItems2 !== void 0 && !a.allItems) {
      for (let i = a.items; i < v.length; i++) {
        if (a.indexes?.has(i))
          continue;
        if (unevaluatedItems2 === false) {
          out.push({ path: `${path}/${i}`, keyword: "unevaluatedItems", message: "unexpected item" });
        } else
          this.walk(unevaluatedItems2, b, v[i], `${path}/${i}`, out);
      }
    }
  }
};
var LISTED_VALUES = 20;
function listValues(values) {
  if (values.length <= LISTED_VALUES)
    return JSON.stringify(values);
  const listed = JSON.stringify(values.slice(0, LISTED_VALUES));
  return `${listed.slice(0, -1)}, ... and ${values.length - LISTED_VALUES} more]`;
}
function containsMessage(min, max) {
  if (max === Number.POSITIVE_INFINITY)
    return `expected at least ${min} matching ${min === 1 ? "item" : "items"}`;
  if (min === 0)
    return `expected at most ${max} matching ${max === 1 ? "item" : "items"}`;
  return `expected between ${min} and ${max} matching items`;
}
function isBound(value2) {
  return typeof value2 === "number" || typeof value2 === "bigint";
}
function pointer(path, key) {
  return `${path}/${String(key).replace(/~/g, "~0").replace(/\//g, "~1")}`;
}
function typeName(v) {
  if (v === null)
    return "null";
  if (Array.isArray(v))
    return "array";
  if (v instanceof Uint8Array)
    return "bytes";
  if (typeof v === "bigint")
    return "bigint";
  if (typeof v === "number" && Number.isInteger(v))
    return "integer";
  if (typeof v === "number" && !Number.isFinite(v))
    return String(v);
  return typeof v;
}

// node_modules/@earendil-works/pi-schema/dist/validator.js
function compile(schema, options = NO_OPTIONS) {
  const check2 = compileCheck(schema, options);
  return options.coerce === true ? new CoercingValidator(schema, options, check2) : new Validator(schema, options, check2);
}
var NO_OPTIONS = Object.freeze({});
var Validator = class {
  /** Whether `value` is valid. A plain function: it may be passed around without its validator. */
  check;
  schema;
  options;
  explainer = void 0;
  constructor(schema, options, check2) {
    this.check = check2;
    this.schema = schema;
    this.options = options;
  }
  /**
   * Why `value` is invalid: one error per failing keyword, `[]` when it is valid. Built on the first failure and
   * kept, so a validator whose values always pass never pays for it.
   */
  errors(value2) {
    if (this.check(value2))
      return [];
    this.explainer ??= new Explainer(compiler(this.schema, this.options), this.schema);
    return this.explainer.errors(value2);
  }
  /**
   * `value` itself when it is valid, else its errors: check() and errors() in one result, without coercion.
   *
   * Not TypeBox's `Value.Parse`, which also clones, fills defaults, converts and strips undeclared properties before
   * it checks. This only checks: the strict replacement where `Value.Parse` is used to validate (its other steps
   * change nothing for a valid value of a schema without defaults or extra properties). Use `parse()` with
   * `coerce: true` for conversion.
   */
  validate(value2) {
    return this.check(value2) ? { ok: true, value: value2 } : { ok: false, errors: this.errors(value2) };
  }
};
var CoercingValidator = class extends Validator {
  coercer = void 0;
  /**
   * `value` coerced towards the schema: numeric strings to numbers, `"true"` to `true`, a single value to a one-item
   * array, an optional `null` dropped, the first union branch the value converts to (the README lists every rule).
   * Only the changed paths are copied; `value` comes back itself when nothing changes, and is never modified. Values
   * that cannot be coerced stay as they are. The rules are built on the first call.
   */
  coerce(value2) {
    this.coercer ??= new Coercer(compiler(this.schema, this.options), this.schema);
    return this.coercer.coerce(value2);
  }
  /** Coerces `value`, then checks it: the coerced value when it is valid, else its errors. */
  parse(value2) {
    return this.validate(this.coerce(value2));
  }
};
function compileCheck(schema, options) {
  return compiler(schema, options).root();
}
function compiler(schema, options) {
  const plain = new Compiler(schema, options, false);
  try {
    plain.root();
    return plain;
  } catch (error) {
    if (error !== RESTART)
      throw error;
    return new Compiler(schema, options, true);
  }
}

// node_modules/@earendil-works/pi-durable/dist/signals.js
var internals = /* @__PURE__ */ new WeakMap();
function defineSignal(definition) {
  const { name, version, schema } = definition;
  if (name === "" || name.includes("/"))
    throw new TypeError(`Signal name ${JSON.stringify(name)} must be non-empty, without "/"`);
  if (!Number.isInteger(version) || version < 1)
    throw new TypeError(`Signal ${name} version must be a positive integer`);
  const nonJson = nonJsonType(schema);
  if (nonJson !== void 0)
    throw new TypeError(`Signal ${name} schema admits non-JSON values (${nonJson})`);
  const token = {
    name,
    version,
    key: (key) => {
      if (key === "")
        throw new TypeError(`Signal ${name} key must be non-empty`);
      return { signal: name, key };
    }
  };
  internals.set(token, { validator: compile(schema), migrate: definition.migrate });
  return token;
}
var SCHEMA_KEYWORDS2 = [
  "items",
  "prefixItems",
  "additionalItems",
  "unevaluatedItems",
  "contains",
  "anyOf",
  "oneOf",
  "allOf",
  "not",
  "if",
  "then",
  "else",
  "additionalProperties",
  "unevaluatedProperties",
  "propertyNames"
];
var SCHEMA_MAP_KEYWORDS = [
  "properties",
  "patternProperties",
  "dependentSchemas",
  "dependencies",
  "$defs",
  "definitions"
];
function nonJsonType(schema) {
  if (typeof schema !== "object" || schema === null)
    return void 0;
  const node = schema;
  const types = Array.isArray(node.type) ? node.type : [node.type];
  const found = types.find((type) => type === "bytes" || type === "bigint" || type === "undefined");
  if (found !== void 0)
    return found;
  const children = [];
  for (const keyword of SCHEMA_KEYWORDS2) {
    const value2 = node[keyword];
    if (Array.isArray(value2))
      children.push(...value2);
    else
      children.push(value2);
  }
  for (const keyword of SCHEMA_MAP_KEYWORDS) {
    const value2 = node[keyword];
    if (typeof value2 === "object" && value2 !== null)
      children.push(...Object.values(value2));
  }
  for (const child of children) {
    const nested = nonJsonType(child);
    if (nested !== void 0)
      return nested;
  }
  return void 0;
}
function internalsOf(token) {
  const found = internals.get(token);
  if (found === void 0)
    throw new TypeError(`Signal ${token.name} was not built by defineSignal()`);
  return found;
}
function settled(type, status, fields = {}) {
  const common = {
    id: int(),
    conversationId: int(),
    requestId: opt(str()),
    notify: opt(obj({ taskId: int(), key: str() }))
  };
  return obj({ ...common, type: lit(type), status: lit(status), ...fields }, { open: true });
}
var SubmissionSettled = defineSignal({
  name: "pi.submission-settled",
  version: 1,
  schema: unsafe(union([
    settled("input", "done", { entry: int(), answer: int() }),
    settled("write", "done", { entry: int() }),
    settled("continue", "done", { answer: int() }),
    settled("input", "unanswered", { entry: opt(int()), reason: str() }),
    settled("write", "unanswered", { reason: str() }),
    settled("continue", "unanswered", { reason: str() })
  ]))
});
function isSettled(record) {
  return record.status === "done" || record.status === "unanswered";
}
function signalMemoName(signal, key) {
  return `pi.signal.${signal}/${key}`;
}
function deliverSignal(record, token, key, value2, now) {
  if (record === void 0)
    return { result: "not_found" };
  const state = record.state;
  if (state.status === "terminal" || state.status === "completing" || record.abortRequested)
    return { result: "closed" };
  if (key === "" || !isJsonValue(value2) || !internalsOf(token).validator.check(value2))
    return { result: "invalid" };
  const name = signalMemoName(token.name, key);
  const stored = memoOf(record.memos, name);
  if (stored !== void 0)
    return { result: stored.expired === true ? "closed" : "duplicate" };
  if (state.status === "sleeping" && state.until !== void 0 && state.until <= now && state.signals?.some((listed) => listed.signal === token.name && listed.key === key) === true) {
    return { result: "closed", record: withMemos(record, { [name]: { expired: true } }) };
  }
  const memo = { version: token.version, value: value2 };
  return { result: "delivered", record: withMemos(record, { [name]: memo }) };
}
function readSignal(memos, token, key) {
  const stored = memoOf(memos, signalMemoName(token.name, key));
  if (stored === void 0)
    return void 0;
  if (stored.expired === true)
    return { kind: "expired" };
  if (stored.version === token.version)
    return { kind: "value", value: stored.value };
  if (stored.version > token.version) {
    throw new Error(`Signal ${token.name} value has version ${stored.version}, newer than ${token.version}`);
  }
  const { validator, migrate } = internalsOf(token);
  if (migrate === void 0)
    throw new Error(`Signal ${token.name} has no migration from version ${stored.version}`);
  const migrated = migrate(stored.value, stored.version);
  if (!isJsonValue(migrated) || !validator.check(migrated)) {
    throw new Error(`Signal ${token.name} migration from version ${stored.version} returned an invalid value`);
  }
  return { kind: "value", value: migrated };
}
function checkSleep(state, memos, task) {
  if (state.until === void 0 && (state.signals === void 0 || state.signals.length === 0)) {
    throw new Error(`Task ${task} cannot sleep without until or signals`);
  }
  for (const { signal, key } of state.signals ?? []) {
    const stored = memoOf(memos, signalMemoName(signal, key));
    if (stored === void 0)
      continue;
    if (stored.expired === true)
      throw new Error(`Task ${task} cannot sleep on signal ${signal} key ${key}: it expired`);
    if (stored.consumed === true) {
      throw new Error(`Task ${task} cannot sleep on signal ${signal} key ${key}: it already woke a wait`);
    }
  }
}
function sleepDue(state, memos, now) {
  return readyKey(state, memos) !== void 0 || state.until !== void 0 && state.until <= now;
}
function sleepWake(state, memos, now) {
  const ready = readyKey(state, memos);
  if (ready !== void 0) {
    const name = signalMemoName(ready.signal, ready.key);
    const consumed = { ...memoOf(memos, name), consumed: true };
    return { wake: { reason: "signal", signal: ready.signal, key: ready.key }, memos: { [name]: consumed } };
  }
  if (state.until === void 0 || state.until > now)
    return void 0;
  if (state.signals === void 0 || state.signals.length === 0)
    return { wake: { reason: "time" }, memos: {} };
  const expired = {};
  for (const { signal, key } of state.signals) {
    const name = signalMemoName(signal, key);
    if (memoOf(memos, name) === void 0)
      expired[name] = { expired: true };
  }
  return { wake: { reason: "expired" }, memos: expired };
}
function readyKey(state, memos) {
  return state.signals?.find(({ signal, key }) => {
    const stored = memoOf(memos, signalMemoName(signal, key));
    return stored !== void 0 && stored.expired !== true && stored.consumed !== true;
  });
}
function withMemos(record, memos) {
  return { ...record, memos: { ...record.memos, ...memos } };
}
function memoOf(memos, name) {
  return memos !== void 0 && Object.hasOwn(memos, name) ? memos[name] : void 0;
}

// node_modules/@earendil-works/pi-durable/dist/types.js
var ROOT_CONVERSATION_ID = 1;

// node_modules/@earendil-works/pi-durable/dist/session/forks.js
var SCAN_PAGE_SIZE = 256;
async function prepareForkDocumentCopies(storage, parentConversationId, at, childConversationId, context) {
  const entry2 = await storage.entry(parentConversationId, at, context);
  if (entry2 === void 0)
    throw new Error(`Entry ${at} is not visible from conversation ${parentConversationId}`);
  const copies = [];
  const copiedAddresses = /* @__PURE__ */ new Set();
  await collectCopies(storage, { kind: "conversation", conversationId: entry2.entry.conversationId }, entry2.commitSeq, "asOf", childConversationId, copies, copiedAddresses, context);
  await collectCopies(storage, { kind: "conversation", conversationId: parentConversationId }, "current", "current", childConversationId, copies, copiedAddresses, context);
  return copies;
}
async function collectCopies(storage, scope, at, policy, childConversationId, copies, copiedAddresses, context) {
  let cursor;
  do {
    const page3 = await storage.scanDocuments({ scope, at }, SCAN_PAGE_SIZE, cursor, context);
    for (const source of page3.items) {
      if (source.scope.kind !== "conversation" || source.fork !== policy)
        continue;
      const id = await storage.mintId();
      const identity = {
        id,
        kind: source.kind,
        ...source.key === void 0 ? {} : { key: source.key },
        scope: { kind: "conversation", conversationId: childConversationId }
      };
      const record = source.history === "latest" ? { ...identity, history: "latest", fork: source.fork } : { ...identity, history: "rewindable", fork: source.fork };
      const copyAddress = addressId(record);
      if (copiedAddresses.has(copyAddress)) {
        const member = record.key === void 0 ? record.kind : `${record.kind}/${record.key}`;
        throw new Error(`Fork selects multiple source documents for ${member}`);
      }
      copiedAddresses.add(copyAddress);
      copies.push({ record, source: { id: source.id, at } });
    }
    cursor = page3.next;
  } while (cursor !== void 0);
}

// node_modules/@earendil-works/pi-durable/dist/session/transaction.js
function applySubmissionChange(current, change) {
  if (current.status === "done" || current.status === "unanswered")
    return current;
  if (change.status === "placed") {
    if (current.status !== "queued")
      throw new Error(`Submission ${current.id} is not queued`);
    const status = current.type === "input" ? "placed" : "done";
    return { ...current, status, entry: change.entry };
  }
  if (change.status === "done" && current.status !== "placed") {
    throw new Error(`Submission ${current.id} is not a placed input or continue`);
  }
  return { ...current, ...change };
}
var INTERNAL_SCAN_PAGE_SIZE = 256;
var EMPTY_OPERATIONS = [];
var TABLE_JSON_COPY_OPTIONS = { omitUndefinedProperties: true };
var Transaction = class {
  #host;
  #context;
  #scope;
  #pendingOperations = /* @__PURE__ */ new Set();
  #sealed = false;
  #hasTableWrite = false;
  /** Atomic batch; conversation and entry writes stage eagerly, while task and document writes assemble later. */
  #writes = [];
  #createdConversationIds = /* @__PURE__ */ new Set();
  #forkSourceConversationIds = /* @__PURE__ */ new Set();
  #forkSourceDocumentIds = /* @__PURE__ */ new Set();
  /** One entry per task touched by a public read, candidate write, or document-owner lookup. */
  #tasksById = /* @__PURE__ */ new Map();
  /** Submissions created by this transaction, by ID. */
  #submissions = /* @__PURE__ */ new Map();
  /** Submission settlements and placements in staging order; resolved against the latest candidate record during assembly. */
  #submissionChanges = [];
  /** Write and publication plans of every staged incarnation, built during assembly. */
  #plans = [];
  /** Every document acquisition or retirement marker in staging order. */
  #documents = [];
  /** Latest transaction-local incarnation or retirement marker at each logical address. */
  #latestDocumentByAddress = /* @__PURE__ */ new Map();
  constructor(host, context, scope = {}) {
    this.#host = host;
    this.#context = context;
    this.#scope = scope;
  }
  /** Internal: the context of the commit this transaction belongs to. */
  get context() {
    return this.#context;
  }
  /** Internal: whether a table write was staged, after which table reads throw `ReadAfterWrite`. */
  get hasTableWrite() {
    return this.#hasTableWrite;
  }
  /**
   * Internal: whether `tx` is a transaction of a commit of the Session behind `host`. A brand check, so a proxy or
   * another wrapper of a transaction is not one.
   */
  static ownedBy(tx, host) {
    return #host in tx && tx.#host === host;
  }
  // ─── Table reads ────────────────────────────────────────────────────────
  conversation(id) {
    return this.#read("conversation", () => this.#host.storage.conversation(id, this.#context));
  }
  entry(first, second) {
    const kind = typeof first === "number" ? void 0 : first.kind;
    const id = typeof first === "number" ? first : second;
    return this.#read("entry", async () => {
      const entry2 = (await this.#host.storage.entry(id, this.#context))?.entry;
      return kind === void 0 || entry2?.kind === kind ? entry2 : void 0;
    });
  }
  task(id) {
    return this.#read("task", () => this.#committedTask(id));
  }
  scanConversations(query, limit, cursor) {
    return this.#read("scanConversations", () => this.#host.storage.scanConversations(query, limit, cursor, this.#context));
  }
  scanEntries(query, limit, cursor) {
    return this.#read("scanEntries", () => this.#host.storage.scanEntries(query, limit, cursor, this.#context));
  }
  latestHeadMarker(conversationId) {
    return this.#read("latestHeadMarker", () => this.#host.latestHeadMarker(conversationId, this.#context));
  }
  latestEntryId(conversationId) {
    return this.#read("latestEntryId", () => this.#host.latestEntryId(conversationId, this.#context));
  }
  scanTasks(query, limit, cursor) {
    return this.#read("scanTasks", () => this.#host.storage.scanTasks(query, limit, cursor, this.#context));
  }
  /** Committed submission record. */
  submission(id) {
    return this.#read("submission", () => this.#host.storage.submission(id, this.#context));
  }
  /** Committed submission with a conversation-scoped request ID. */
  submissionByRequest(conversationId, requestId) {
    return this.#read("submissionByRequest", () => this.#host.storage.submissionByRequest(conversationId, requestId, this.#context));
  }
  // ─── Table writes ───────────────────────────────────────────────────────
  createConversation(options) {
    return this.#write(() => this.#stageConversation(void 0, options.ownership));
  }
  /** Internal final-form bootstrap path for the reserved root identity. */
  createRootConversation() {
    return this.#write(() => this.#stageConversation(void 0, { kind: "ownerless" }, ROOT_CONVERSATION_ID));
  }
  forkConversation(parentConversationId, at, options) {
    return this.#write(() => this.#stageConversation({ conversationId: parentConversationId, at }, options.ownership));
  }
  async #stageConversation(parent, ownership, reservedId) {
    const ownerTaskId = ownership.kind === "task" ? ownership.taskId : void 0;
    const id = reservedId ?? await this.#host.storage.mintId();
    this.#assertOpen();
    let owner;
    if (ownerTaskId !== void 0) {
      const task = await this.#currentTask(ownerTaskId);
      this.#assertOpen();
      if (task === void 0)
        throw new Error(`Conversation owner task ${ownerTaskId} does not exist`);
      owner = { conversationId: task.conversationId, taskId: ownerTaskId };
    }
    const record = {
      id,
      ...parent === void 0 ? {} : { parent },
      ...owner === void 0 ? {} : { owner }
    };
    const copies = parent === void 0 ? [] : await prepareForkDocumentCopies(this.#host.storage, parent.conversationId, parent.at, id, this.#context);
    this.#assertOpen();
    for (const copy2 of copies) {
      this.#forkSourceDocumentIds.add(copy2.source.id);
      const entry2 = {
        addressId: addressId(copy2.record),
        address: copy2.record,
        target: { kind: "fork-copy", ...copy2 },
        retireOnCommit: false
      };
      this.#documents.push(entry2);
      this.#latestDocumentByAddress.set(entry2.addressId, entry2);
    }
    if (parent !== void 0)
      this.#forkSourceConversationIds.add(parent.conversationId);
    this.#createdConversationIds.add(id);
    this.#writes.push({ type: "conversation", value: record });
    await this.#host.conversationCreated(this, record);
    this.#assertOpen();
    return record;
  }
  appendEntry(first, second, third) {
    if (typeof first === "number")
      return this.#appendEntry(first, second);
    return this.#appendEntry(second, { ...third, kind: first.kind });
  }
  #appendEntry(conversationId, value2) {
    return this.#write(async () => {
      await this.#requireConversation(conversationId);
      this.#assertOpen();
      const id = await this.#host.storage.mintId();
      this.#assertOpen();
      const { head, ...rest } = value2;
      const record = copyJson({
        ...rest,
        id,
        conversationId,
        head: head === "self" ? id : head,
        byTaskId: this.#scope.taskId
      }, TABLE_JSON_COPY_OPTIONS);
      this.#writes.push({ type: "entry", value: record });
      return record;
    });
  }
  createTask(task, input, options) {
    return this.#write(async () => {
      if (options.submissionIds !== void 0) {
        let trace;
        let links;
        for (let index = 0; index < options.submissionIds.length; index++) {
          const id2 = options.submissionIds[index];
          const submission2 = this.#submissions.get(id2) ?? await this.#host.storage.submission(id2, this.#context);
          if (index === 0)
            trace = submission2?.trace ?? "root";
          else if (submission2?.trace !== void 0) {
            links ??= [];
            links.push(submission2.trace);
          }
        }
        options = { ...options, trace, links };
      }
      const ownership = options.ownership;
      let owner;
      if (ownership.kind === "task") {
        owner = await this.#currentTask(ownership.taskId);
        this.#assertOpen();
        if (owner === void 0)
          throw new Error(`Task owner ${ownership.taskId} does not exist`);
        if (options.background === true)
          throw new TypeError("A child task cannot be background");
        if (options.conversationId !== void 0 && options.conversationId !== owner.conversationId) {
          throw new Error(`A child task lives in its owner's conversation ${owner.conversationId}`);
        }
      }
      const conversationId = owner?.conversationId ?? options.conversationId ?? this.#scope.conversationId;
      if (conversationId === void 0)
        throw new TypeError("Tx.createTask() requires options.conversationId");
      await this.#requireConversation(conversationId);
      this.#assertOpen();
      const definition = task.definition;
      const checkpoint = definition.initial(input);
      const id = await this.#host.storage.mintId();
      this.#assertOpen();
      const record = copyJson({
        id,
        conversationId,
        kind: definition.name,
        version: definition.version,
        input,
        trace: options.trace === "root" ? void 0 : options.trace ?? this.#context.telemetry.propagation?.inject(this.#context.telemetry),
        links: options.links,
        ...owner === void 0 ? {} : { owner: owner.id },
        background: options.background ?? false,
        abortRequested: false,
        ...options.abandonOnRestart === true ? { abandonOnRestart: true } : {},
        state: { status: "pending", checkpoint }
      }, TABLE_JSON_COPY_OPTIONS);
      this.#tasksById.set(id, { write: { kind: "create", record } });
      return id;
    });
  }
  /** Create a raw submission record with a fresh ID; no admission rules apply. */
  createSubmission(create) {
    return this.#write(async () => {
      await this.#requireConversation(create.conversationId);
      this.#assertOpen();
      const id = await this.#host.storage.mintId();
      this.#assertOpen();
      const record = copyJson({ ...create, id }, TABLE_JSON_COPY_OPTIONS);
      this.#submissions.set(id, record);
      return record;
    });
  }
  /**
   * Settle a submission. Resolved during assembly against the transaction's latest candidate record, falling back to
   * committed state, so it is not a caller table read and works after the first table write.
   */
  settleSubmission(id, settlement) {
    this.#assertOpen();
    this.#hasTableWrite = true;
    this.#submissionChanges.push({ id, change: copyJson(settlement) });
  }
  /** Place a queued submission at `entry`; resolved during assembly like `settleSubmission()`. */
  placeSubmission(id, entry2) {
    this.#assertOpen();
    this.#hasTableWrite = true;
    this.#submissionChanges.push({ id, change: { status: "placed", entry: entry2 } });
  }
  /** Deliver a signal to a task (spec suspendable §3.2): a read of the task, then a write of it when the key changes. */
  signal(taskId, token, key, value2) {
    return this.#read("signal", async () => {
      const committed = await this.#committedTask(taskId);
      const record = this.#tasksById.get(taskId)?.write?.record ?? committed;
      const delivered = deliverSignal(record, token, key, value2, this.#host.now());
      if (delivered.record !== void 0)
        this.setTask(delivered.record);
      return delivered.result;
    });
  }
  /**
   * Internal: replace one task record. Tasks change their own state through their runtime. A live replacement keeps the
   * memos an earlier write of this transaction staged, so no write erases another.
   */
  setTask(value2) {
    this.#assertOpen();
    this.#hasTableWrite = true;
    this.#stageTask(value2);
  }
  /** Stage a task record over the transaction's candidate, also during assembly. */
  #stageTask(value2) {
    const task = this.#taskEntry(value2.id);
    const candidate = task.write?.record;
    if (candidate?.state.status === "terminal") {
      throw new Error(`Task ${value2.id} already has a terminal candidate`);
    }
    if (candidate !== void 0 && candidate.conversationId !== value2.conversationId) {
      throw new Error(`Task ${value2.id} cannot change conversations`);
    }
    const status = value2.state.status;
    const keeps = candidate?.memos !== void 0 && status !== "terminal" && status !== "completing";
    const composed = keeps ? { ...value2, memos: { ...candidate.memos, ...value2.memos } } : value2;
    task.write = {
      kind: task.write?.kind === "create" ? "create" : "replace",
      record: copyJson(this.#stampTimes(composed, candidate), TABLE_JSON_COPY_OPTIONS)
    };
  }
  /** Internal: candidate records of the tasks this transaction created or replaced so far. */
  stagedTasks() {
    const records = [];
    for (const task of this.#tasksById.values())
      if (task.write !== void 0)
        records.push(task.write.record);
    return records;
  }
  /** Internal: IDs of the tasks this transaction creates. */
  createdTaskIds() {
    const ids = [];
    for (const [id, task] of this.#tasksById)
      if (task.write?.kind === "create")
        ids.push(id);
    return ids;
  }
  /** Internal: conversations this transaction created or forked so far. */
  stagedConversations() {
    const records = [];
    for (const write of this.#writes)
      if (write.type === "conversation")
        records.push(write.value);
    return records;
  }
  doc(token, ...args) {
    try {
      this.#assertOpen();
      const definition = token.definition;
      const resolved = resolveAddress(definition, args);
      this.#assertTaskDocumentsOpen(resolved);
      const latest = this.#latestDocumentByAddress.get(resolved.id);
      if (latest !== void 0 && !latest.retireOnCommit) {
        if (latest.draftPromise !== void 0)
          return latest.draftPromise;
        if (latest.target?.kind === "fork-copy") {
          latest.draftPromise = this.#track(this.#acquireForkCopy(latest, definition, latest.target));
          return latest.draftPromise;
        }
      }
      const seed = definition.family === true ? copyJson(args[resolved.nextArgument]) : void 0;
      const docEntry = {
        addressId: resolved.id,
        address: resolved.address,
        definition,
        retireOnCommit: false
      };
      this.#documents.push(docEntry);
      this.#latestDocumentByAddress.set(docEntry.addressId, docEntry);
      docEntry.draftPromise = this.#track(this.#acquire(docEntry, seed, latest?.retireOnCommit === true));
      return docEntry.draftPromise;
    } catch (error) {
      return Promise.reject(error);
    }
  }
  retireDoc(token, ...args) {
    try {
      this.#assertOpen();
      const definition = token.definition;
      const resolved = resolveAddress(definition, args);
      const latest = this.#latestDocumentByAddress.get(resolved.id);
      if (latest?.retireOnCommit)
        return Promise.resolve();
      if (latest?.target?.kind === "fork-copy") {
        checkRecordScope(definition, latest.target.record);
        latest.retireOnCommit = true;
        return Promise.resolve();
      }
      if (latest?.draftPromise !== void 0) {
        latest.retireOnCommit = true;
        return this.#track(latest.draftPromise.then(() => void 0));
      }
      const entry2 = {
        addressId: resolved.id,
        address: resolved.address,
        definition,
        retireOnCommit: true
      };
      this.#documents.push(entry2);
      this.#latestDocumentByAddress.set(entry2.addressId, entry2);
      return this.#track(this.#findRetirement(entry2));
    } catch (error) {
      return Promise.reject(error);
    }
  }
  async #acquire(entry2, seed, skipLoad) {
    const definition = entry2.definition;
    const loaded = skipLoad ? void 0 : await this.#host.load(definition, entry2.addressId, entry2.address, this.#context);
    this.#assertOpen();
    if (loaded !== void 0) {
      checkRecordScope(definition, loaded.record);
      checkRecordVersion(definition, loaded.record, loaded.storedVersion);
      entry2.target = { kind: "loaded", document: loaded };
      entry2.change = loaded.tracker.beginChange();
      return entry2.change.state;
    }
    const scope = entry2.address.scope;
    if (scope.kind === "conversation")
      await this.#requireConversation(scope.conversationId);
    if (scope.kind === "task") {
      const task = await this.#currentTask(scope.taskId);
      if (task === void 0)
        throw new Error(`Task ${scope.taskId} does not exist`);
      if (task.state.status === "terminal")
        throw new Error(`Task ${scope.taskId} is terminal`);
    }
    this.#assertOpen();
    const value2 = copyJson(definition.family === true ? definition.initial(seed) : definition.initial());
    const id = await this.#host.storage.mintId();
    this.#assertOpen();
    const tracker = track(value2);
    entry2.target = {
      kind: "created",
      record: documentCreate(definition, entry2.address, id),
      version: definition.version,
      tracker
    };
    entry2.change = tracker.beginChange();
    return entry2.change.state;
  }
  async #acquireForkCopy(entry2, definition, target) {
    const stored = await this.#host.storage.document(target.source.id, target.source.at, this.#context);
    this.#assertOpen();
    if (stored === void 0) {
      throw new Error(`Fork source document ${target.source.id} cannot be read`);
    }
    if (stored.record.scope.kind !== "conversation" || stored.record.kind !== target.record.kind || stored.record.key !== target.record.key || stored.record.history !== target.record.history || stored.record.fork !== target.record.fork) {
      throw new Error(`Fork source document ${target.source.id} does not match the copied record`);
    }
    const value2 = materializeDocumentValue(definition, target.record, stored.version, stored.value);
    const tracker = track(value2);
    entry2.definition = definition;
    entry2.target = { kind: "created", record: target.record, version: definition.version, tracker };
    entry2.change = tracker.beginChange();
    return entry2.change.state;
  }
  async #findRetirement(entry2) {
    const gate = this.#host.touch(documentKey(entry2.addressId));
    if (gate !== void 0)
      await gate;
    const record = this.#host.cached(entry2.addressId)?.record ?? await this.#host.storage.findDocument(entry2.address, "current", this.#context);
    this.#assertOpen();
    if (record === void 0)
      return;
    checkRecordScope(entry2.definition, record);
    entry2.target = { kind: "retire-only", record };
  }
  // ─── Settlement ─────────────────────────────────────────────────────────
  /** Seal after callback failure: abort every change and observe every pending operation. */
  async settleFailure() {
    this.#sealed = true;
    this.#abortChanges();
    await Promise.allSettled(this.#pendingOperations);
    this.#context = BACKGROUND_CONTEXT;
  }
  /**
   * Seal after callback success, prepare every open change, and assemble the atomic batch.
   * Any failure aborts every change before Storage admission.
   */
  async settleSuccess() {
    this.#sealed = true;
    if (this.#pendingOperations.size > 0) {
      this.#abortChanges();
      await Promise.allSettled(this.#pendingOperations);
      this.#context = BACKGROUND_CONTEXT;
      throw new Error("Session commit callback settled before its pending Tx operations");
    }
    try {
      for (const document of this.#documents) {
        if (document.change !== void 0)
          document.prepared = document.change.prepare();
      }
      return await this.#assemble();
    } catch (error) {
      this.#abortChanges();
      throw error;
    } finally {
      this.#context = BACKGROUND_CONTEXT;
    }
  }
  /** Abort every prepared change after Storage failure or when no write is required. */
  discard() {
    this.#abortChanges();
  }
  /**
   * Internal: what a deferred commit holds in memory instead of storing (`CommitPersistence`), each changed incarnation
   * with its operations and whether they selected a base; `undefined` when the commit must be stored. It may be held
   * only when every write changes an existing `latest`, `initial`-fork conversation document at its stored version.
   */
  holdable() {
    if (this.#writes.some((write) => write.type !== "document.change"))
      return void 0;
    const held = [];
    for (const plan of this.#plans) {
      const { content, change } = plan;
      if (content === void 0 && !plan.retire)
        continue;
      if (plan.retire || change?.loaded === void 0 || content?.type !== "document.change")
        return void 0;
      const { loaded, prepared, version } = change;
      const record = loaded.record;
      if (record.scope.kind !== "conversation" || record.history !== "latest" || record.fork !== "initial") {
        return void 0;
      }
      if (loaded.storedVersion !== version)
        return void 0;
      held.push({ loaded, ops: prepared.ops, base: content.content.kind === "base" });
    }
    return held;
  }
  /**
   * Internal: adopt a held commit (`holdable()`) in memory only. Trackers advance by pointer swap; stored versions and
   * delta counts stay, as nothing was stored. Returns its publication for the Session's own observers.
   */
  adoptHeld() {
    const publications = [];
    for (const plan of this.#plans) {
      const { tracker, prepared, version, loaded } = plan.change;
      if (prepared.ops.length === 0) {
        prepared.abort();
        continue;
      }
      tracker.adopt(prepared);
      const record = loaded.record;
      const conversationId = plan.conversationId;
      publications.push({
        type: "document",
        kind: "change",
        record,
        conversationId,
        version,
        value: prepared.value,
        ops: prepared.ops
      });
    }
    return publications;
  }
  /**
   * Internal: store the held changes of every incarnation this commit reads or writes in front of its own, so a stored
   * document never misses an operation its later ones build on. Called right before Storage admission, after every
   * fallible step, because it empties the holds: a failure earlier keeps them. Returns the holds it took.
   */
  takeHeld(held) {
    const taken = [];
    for (const plan of this.#plans) {
      if (plan.kind === "new")
        continue;
      const hold = held(plan.record.id);
      if (hold === void 0)
        continue;
      taken.push(hold);
      const own = plan.content?.type === "document.change" ? plan.content : void 0;
      const change = plan.change;
      const value2 = change?.prepared.value ?? hold.loaded.tracker.value;
      const stored = storeHeld(hold, change?.prepared.ops ?? EMPTY_OPERATIONS, value2, hold.loaded.valueVersion);
      const content = own?.content.kind === "base" ? own.content : stored.content;
      const write = { type: "document.change", id: plan.record.id, content };
      if (own !== void 0)
        this.#writes[this.#writes.indexOf(own)] = write;
      else
        this.#insertBeforeRetirement(write);
      if (!plan.retire)
        plan.held = { ops: stored.ops, observed: own !== void 0 };
      plan.content = write;
      if (plan.record.scope.kind === "conversation")
        plan.conversationId = plan.record.scope.conversationId;
    }
    return taken;
  }
  /**
   * Internal: the keys this commit writes, once settled (and after `takeHeld()`), for the Session's unpublished write
   * set: its table records, and the address and incarnation of every document it creates, changes, or retires, with
   * the scope of every incarnation it creates or retires.
   */
  writeKeys() {
    const keys = [];
    tableKeys(this.#writes, keys);
    for (const plan of this.#plans) {
      if (plan.content === void 0 && !plan.retire)
        continue;
      keys.push(documentKey(plan.addressId), incarnationKey(plan.record.id));
      if (plan.retire || plan.kind === "new")
        keys.push(scopeKey(plan.record.scope));
    }
    return keys;
  }
  /** Stage a content write for an incarnation, before its retirement when it retires. */
  #insertBeforeRetirement(write) {
    const at = this.#writes.findIndex((candidate) => candidate.type === "document.retire" && candidate.id === write.id);
    if (at < 0)
      this.#writes.push(write);
    else
      this.#writes.splice(at, 0, write);
  }
  /** Adopt every prepared change by pointer swap after Storage success and describe the publication. */
  adopt(seq) {
    const publications = [];
    let stored;
    for (const plan of this.#plans) {
      const committed = plan.kind === "committed";
      let record = plan.kind === "committed" ? plan.record : { ...plan.record, createdAt: seq };
      if (plan.retire)
        record = { ...record, retiredAt: seq };
      const change = plan.change;
      if (change !== void 0) {
        const { tracker, prepared, loaded, version } = change;
        if (loaded === void 0 ? !plan.retire : prepared.ops.length > 0)
          tracker.adopt(prepared);
        else
          prepared.abort();
        if (loaded !== void 0) {
          if (loaded.storedVersion < version)
            loaded.storedVersion = version;
          if (plan.content?.type === "document.change") {
            if (plan.content.content.kind === "base")
              loaded.deltasSinceBase = 0;
            else
              loaded.deltasSinceBase++;
          }
        } else if (!plan.retire) {
          this.#host.install({
            addressId: plan.addressId,
            record,
            storedVersion: version,
            valueVersion: version,
            deltasSinceBase: 0,
            tracker
          });
        }
      }
      if (plan.retire && committed)
        this.#host.evict(plan.addressId, record.id);
      const publication = describe(plan, record);
      if (publication === void 0)
        continue;
      const held = plan.held;
      if (held === void 0) {
        publications.push(publication);
        stored?.push(publication);
        continue;
      }
      stored ??= [...publications];
      if (held.observed)
        publications.push(publication);
      stored.push(publication.type === "document" && publication.kind === "change" ? { ...publication, ops: held.ops } : publication);
    }
    return { observed: publications, stored: stored ?? publications };
  }
  async #assemble() {
    const storage = this.#host.storage;
    const plans = this.#plans;
    for (const document of this.#documents) {
      const plan = planDocument(document);
      if (plan !== void 0)
        plans.push(plan);
    }
    this.#rejectForkSourceWrites(plans);
    await this.#validateOwners();
    for (const [id, task] of this.#tasksById) {
      if (task.write?.kind !== "replace")
        continue;
      const committed = await this.#committedTask(id);
      if (committed === void 0)
        throw new Error(`Task ${id} does not exist`);
      if (committed.state.status === "terminal")
        throw new Error(`Task ${id} is already terminal`);
      if (committed.conversationId !== task.write.record.conversationId) {
        throw new Error(`Task ${id} cannot change conversations`);
      }
    }
    const terminalTaskIds = /* @__PURE__ */ new Set();
    for (const task of this.#tasksById.values()) {
      if (task.write?.record.state.status === "terminal")
        terminalTaskIds.add(task.write.record.id);
    }
    if (terminalTaskIds.size > 0) {
      const retiring = /* @__PURE__ */ new Set();
      for (const plan of plans) {
        const scope = plan.record.scope;
        if (scope.kind !== "task" || !terminalTaskIds.has(scope.taskId))
          continue;
        plan.retire = true;
        retiring.add(plan.record.id);
      }
      const retire = (record) => {
        if (retiring.has(record.id))
          return;
        plans.push({ kind: "committed", addressId: addressId(record), record, retire: true });
        retiring.add(record.id);
      };
      for (const taskId of terminalTaskIds) {
        if (this.#tasksById.get(taskId)?.write?.kind === "create")
          continue;
        const gate = this.#host.touch(scopeKey({ kind: "task", taskId }));
        if (gate !== void 0)
          await gate;
        const known = this.#host.taskDocuments(taskId);
        if (known !== void 0) {
          for (const record of known)
            retire(record);
          continue;
        }
        let cursor;
        do {
          const page3 = await storage.scanDocuments({ scope: { kind: "task", taskId }, at: "current" }, INTERNAL_SCAN_PAGE_SIZE, cursor, this.#context);
          for (const record of page3.items)
            retire(record);
          cursor = page3.next;
        } while (cursor !== void 0);
      }
    }
    for (const plan of plans) {
      if (!publishes(plan))
        continue;
      const scope = plan.record.scope;
      if (scope.kind === "conversation")
        plan.conversationId = scope.conversationId;
      if (scope.kind !== "task")
        continue;
      const task = this.#taskEntry(scope.taskId);
      if (task.publicationConversationId === void 0) {
        const current = await this.#currentTask(scope.taskId);
        if (current !== void 0)
          task.publicationConversationId = current.conversationId;
      }
      plan.conversationId = task.publicationConversationId;
    }
    const settling = [...this.#submissions.values()].filter(isSettled);
    for (const { id, change } of this.#submissionChanges) {
      const current = this.#submissions.get(id) ?? await storage.submission(id, this.#context);
      if (current === void 0)
        throw new Error(`Submission ${id} does not exist`);
      const next = applySubmissionChange(current, change);
      if (next === current)
        continue;
      this.#submissions.set(id, next);
      if (isSettled(next))
        settling.push(next);
    }
    for (const record of settling)
      if (record.notify !== void 0)
        await this.#notify(record, record.notify);
    const writes = this.#writes;
    for (const value2 of this.#submissions.values())
      writes.push({ type: "submission", value: value2 });
    for (const task of this.#tasksById.values()) {
      if (task.write !== void 0)
        writes.push({ type: "task", value: task.write.record });
    }
    for (const plan of plans) {
      const change = plan.change;
      if (plan.content?.type === "document.change" && plan.content.content.kind === "delta" && change?.loaded) {
        const { prepared, version } = change;
        const info = { deltasSinceBase: change.loaded.deltasSinceBase };
        if (change.definition.checkpointWhen(prepared.value, prepared.ops, info)) {
          plan.content = { ...plan.content, content: { version, kind: "base", value: prepared.value } };
        }
      }
      if (plan.content !== void 0)
        writes.push(plan.content);
      if (plan.retire)
        writes.push({ type: "document.retire", id: plan.record.id });
    }
    return writes;
  }
  // ─── Helpers ────────────────────────────────────────────────────────────
  /**
   * Deliver `SubmissionSettled` for a submission this commit settles, against the transaction's latest candidate of the
   * task; a delivery the task refuses changes nothing and fails nothing.
   */
  async #notify(record, notify) {
    const committed = await this.#committedTask(notify.taskId);
    const target = this.#tasksById.get(notify.taskId)?.write?.record ?? committed;
    const delivered = deliverSignal(target, SubmissionSettled, notify.key, record, this.#host.now());
    if (delivered.record !== void 0)
      this.#stageTask(delivered.record);
  }
  /**
   * New owned work needs a live owner, judged on the owner's final candidate: not `completing`, terminal, or
   * abort-marked. A task therefore cannot create owned work in the commit that finishes it (spec §5.5).
   */
  async #validateOwners() {
    const owners = [];
    for (const write of this.#writes) {
      if (write.type !== "conversation" || write.value.owner === void 0)
        continue;
      owners.push({ what: "Conversation owner task", taskId: write.value.owner.taskId });
    }
    for (const task of this.#tasksById.values()) {
      const record = task.write?.kind === "create" ? task.write.record : void 0;
      if (record?.owner !== void 0)
        owners.push({ what: "Task owner", taskId: record.owner });
    }
    for (const { what, taskId } of owners) {
      const task = await this.#currentTask(taskId);
      if (task === void 0)
        throw new Error(`${what} ${taskId} does not exist`);
      if (task.state.status === "terminal" || task.state.status === "completing") {
        throw new Error(`${what} ${taskId} is ${task.state.status}`);
      }
      if (task.abortRequested)
        throw new Error(`${what} ${taskId} is abort-marked`);
    }
  }
  #rejectForkSourceWrites(plans) {
    for (const plan of plans) {
      if (plan.content === void 0 && !plan.retire)
        continue;
      const record = plan.record;
      if (this.#forkSourceDocumentIds.has(record.id)) {
        throw new Error(`Cannot change fork source document ${record.id} in the fork transaction`);
      }
      const scope = plan.record.scope;
      if (scope.kind === "conversation" && this.#forkSourceConversationIds.has(scope.conversationId) && record.scope.kind === "conversation" && record.fork === "current") {
        throw new Error(`Cannot fork conversation ${scope.conversationId} while changing its current-policy documents`);
      }
    }
  }
  #abortChanges() {
    for (const document of this.#documents)
      document.change?.abort();
  }
  #assertOpen() {
    if (this.#sealed)
      throw new Error("Transaction has settled");
  }
  #assertTaskDocumentsOpen(resolved) {
    const scope = resolved.address.scope;
    if (scope.kind === "task" && this.#tasksById.get(scope.taskId)?.write?.record.state.status === "terminal") {
      throw new Error(`Task ${scope.taskId} is terminal`);
    }
  }
  /** Register an operation so callback settlement can reject and drain it. */
  #track(operation) {
    this.#pendingOperations.add(operation);
    const settle3 = () => {
      this.#pendingOperations.delete(operation);
    };
    operation.then(settle3, settle3);
    return operation;
  }
  #read(method, read2) {
    try {
      this.#assertOpen();
      if (this.#hasTableWrite)
        throw new ReadAfterWrite(`Tx.${method}()`);
      return this.#track(read2());
    } catch (error) {
      return Promise.reject(error);
    }
  }
  #write(write) {
    try {
      this.#assertOpen();
      this.#hasTableWrite = true;
      return this.#track(write());
    } catch (error) {
      return Promise.reject(error);
    }
  }
  async #requireConversation(id) {
    if (this.#createdConversationIds.has(id))
      return;
    if (await this.#host.storage.conversation(id, this.#context) === void 0) {
      throw new Error(`Conversation ${id} does not exist`);
    }
  }
  /**
   * Lifecycle times: `startedAt` on the first change to `running`, `endedAt` on the change to `terminal`. Once set,
   * they carry over from the replaced record; records written before they existed lack them.
   */
  #stampTimes(value2, candidate) {
    const status = value2.state.status;
    const now = (stamps) => stamps ? this.#host.now() : void 0;
    const startedAt = candidate?.startedAt ?? value2.startedAt ?? now(status === "running");
    const endedAt = candidate?.endedAt ?? value2.endedAt ?? now(status === "terminal");
    if (startedAt === value2.startedAt && endedAt === value2.endedAt)
      return value2;
    return {
      ...value2,
      ...startedAt === void 0 ? {} : { startedAt },
      ...endedAt === void 0 ? {} : { endedAt }
    };
  }
  #taskEntry(id) {
    let task = this.#tasksById.get(id);
    if (task === void 0) {
      task = {};
      this.#tasksById.set(id, task);
    }
    return task;
  }
  /** Latest candidate task record, falling back to committed state; not a caller table read. */
  async #currentTask(id) {
    return this.#tasksById.get(id)?.write?.record ?? await this.#committedTask(id);
  }
  #committedTask(id) {
    const task = this.#taskEntry(id);
    task.committedRead ??= this.#host.storage.task(id, this.#context);
    return task.committedRead;
  }
};
function planDocument(document) {
  const target = document.target;
  if (target === void 0)
    return void 0;
  const plan = { addressId: document.addressId, retire: document.retireOnCommit };
  switch (target.kind) {
    case "created": {
      const prepared = document.prepared;
      const { record, version, tracker } = target;
      const content = { version, kind: "base", value: prepared.value };
      return {
        ...plan,
        kind: "new",
        record,
        content: { type: "document.create", record, content },
        change: { tracker, prepared, version }
      };
    }
    case "fork-copy":
      return {
        ...plan,
        kind: "new",
        record: target.record,
        content: { type: "document.copy", record: target.record, source: target.source }
      };
    case "retire-only":
      return { ...plan, kind: "committed", record: target.record };
    case "loaded": {
      const loaded = target.document;
      const definition = document.definition;
      const prepared = document.prepared;
      const version = definition.version;
      const id = loaded.record.id;
      const content = loaded.storedVersion < version ? { type: "document.change", id, content: { version, kind: "base", value: prepared.value } } : prepared.ops.length > 0 ? { type: "document.change", id, content: { version, kind: "delta", ops: prepared.ops } } : void 0;
      const change = {
        tracker: loaded.tracker,
        prepared,
        version,
        loaded,
        definition
      };
      return {
        ...plan,
        kind: "committed",
        record: loaded.record,
        change,
        ...content === void 0 ? {} : { content }
      };
    }
  }
}
function describe(plan, record) {
  const conversationId = plan.conversationId;
  if (plan.retire)
    return { type: "document", kind: "retire", record, conversationId };
  if (plan.content?.type === "document.copy") {
    return { type: "document.copy", record, conversationId, source: plan.content.source };
  }
  const change = plan.change;
  if (change === void 0 || !publishes(plan))
    return void 0;
  const ops = change.loaded === void 0 ? EMPTY_OPERATIONS : change.prepared.ops;
  return {
    type: "document",
    kind: "change",
    record,
    conversationId,
    version: change.version,
    value: change.prepared.value,
    ops
  };
}
function storeHeld(hold, ops, value2, version) {
  hold.pending.push(ops);
  const taken = hold.pending.take();
  if (taken.kind === "replace")
    return { content: { version, kind: "base", value: value2 }, ops: [["r", value2]] };
  if (hold.base)
    return { content: { version, kind: "base", value: value2 }, ops: taken.ops };
  return { content: { version, kind: "delta", ops: taken.ops }, ops: taken.ops };
}
function publishes(plan) {
  return plan.retire || plan.change?.loaded === void 0 || plan.content !== void 0;
}

// node_modules/@earendil-works/pi-durable/dist/session/writer.js
var SESSION_FAILED = { kind: "failed" };
var Writer = class {
  #host;
  /** Admitted parts not yet sent, in line order. */
  #queue = [];
  #flight = false;
  /** Per key, the newest unpublished part that writes it. */
  #unpublished = /* @__PURE__ */ new Map();
  /** The newest admitted part that is not yet published, whose gate opens after every earlier one's. */
  #newest;
  constructor(host) {
    this.#host = host;
  }
  /** Admit a part: register its keys, queue it, and send it at once unless a call is in flight. */
  admit(spec) {
    const outcome = Promise.withResolvers();
    outcome.promise.catch(() => {
    });
    const part = {
      ...spec,
      outcome: outcome.promise,
      settle: {
        resolve: () => {
          part.done = true;
          outcome.resolve();
        },
        reject: (error) => {
          part.done = true;
          outcome.reject(error);
        }
      },
      done: false,
      gate: Promise.withResolvers()
    };
    for (const key of spec.keys)
      this.#unpublished.set(key, part);
    this.#newest = part;
    this.#queue.push(part);
    this.#pump();
    return part;
  }
  /** The gate of the newest unpublished writer of `key`, or `undefined` when it has none. */
  gate(key) {
    return this.#unpublished.get(key)?.gate.promise;
  }
  /** Opens once every part admitted so far is published or never will be. */
  drained() {
    return this.#newest?.gate.promise;
  }
  /** Keys with an unpublished writer, for tests that bound memory. */
  get unpublished() {
    return this.#unpublished.size;
  }
  #pump() {
    if (this.#flight || this.#queue.length === 0)
      return;
    this.#flight = true;
    const parts = this.#queue;
    this.#queue = [];
    void this.#flush(parts);
  }
  /**
   * Send and publish `parts`, then what was admitted meanwhile. Never rejects: a throw the writer did not expect fails
   * the Session and settles the parts (`#abandon()`), so no outcome or gate is stranded.
   */
  async #flush(parts) {
    try {
      await this.#send(parts);
    } catch (error) {
      this.#abandon(parts, error);
    }
    this.#flight = false;
    this.#pump();
  }
  /** Store `parts` in one call, then publish them in order; settles every one of them. */
  async #send(parts) {
    const stored = parts.filter((part) => part.writes !== void 0);
    const seqs = [];
    let result;
    let rejected;
    const failed = this.#host.failure();
    if (failed !== void 0) {
      for (const part of parts)
        this.#unpublish(part, new SessionFailed(failed.error));
      return;
    }
    if (stored.length > 0) {
      try {
        result = await this.#host.commit(stored.map((part) => part.writes), (index, seq) => {
          seqs[index] = seq;
        }, withoutAbortSignal(stored[0].context));
      } catch (error) {
        rejected = { error };
      }
    }
    const failedMeanwhile = this.#host.failure();
    if (failedMeanwhile !== void 0) {
      for (const part of parts)
        this.#unpublish(part, new SessionFailed(failedMeanwhile.error));
      return;
    }
    await this.#publish(parts, seqs, result, rejected);
  }
  /**
   * Publish the received parts and held ones in order, a macrotask apart, and settle every part (group commit §3.4). A
   * refusal, a rejection, or a part whose adoption or own observer throws fails the Session once the parts before it
   * are published and the host observers got the last one; the parts after it are not published, and reject with
   * `SessionFailed`. What the failure decides (the outcomes, and the gates of the parts it concerns) is settled only
   * once the Session failed, so no job waiting at such a gate, and no later outcome, goes on as if it had not.
   */
  async #publish(parts, seqs, result, rejected) {
    let stop2;
    const failing = [];
    let storedIndex = 0;
    let published = 0;
    for (const part of parts) {
      const index = part.writes === void 0 ? void 0 : storedIndex++;
      if (stop2 !== void 0) {
        const outcome = rejected !== void 0 && index !== void 0 && stop2.external !== true ? { kind: "own", error: rejected.error } : SESSION_FAILED;
        failing.push({ part, outcome, published: false });
        continue;
      }
      const seq = index === void 0 ? void 0 : seqs[index];
      if (index !== void 0 && seq === void 0) {
        const error = rejected !== void 0 ? rejected.error : index === result?.stored && result.kind === "refused" ? result.refused : new Error("Storage committed without adopting the batch");
        failing.push({ part, outcome: { kind: "own", error }, published: false });
        stop2 = { error, at: part.index };
        continue;
      }
      if (published++ > 0)
        await hop();
      let failure2;
      let external;
      const publication = this.#host.publishing(() => {
        external = this.#host.failure();
        if (external !== void 0)
          return;
        this.#unregister(part);
        try {
          if (part.writes !== void 0)
            this.#host.stored(part.writes);
          failure2 = part.publish(seq);
        } catch (error) {
          failure2 = { kind: "adoption", error };
        }
      }, part.context);
      if (publication !== void 0)
        await publication;
      if (external !== void 0) {
        stop2 = { error: external.error, at: part.index, external: true };
        failing.push({ part, outcome: SESSION_FAILED, published: false });
        continue;
      }
      if (failure2?.kind === "adoption") {
        failing.push({ part, outcome: { kind: "own", error: failure2.error }, published: true });
        stop2 = { error: failure2.error, at: part.index };
        continue;
      }
      if (rejected !== void 0) {
        if (failure2 !== void 0)
          this.#host.report(failure2.error, part.context);
        failing.push({ part, outcome: { kind: "own", error: rejected.error }, published: true });
        continue;
      }
      if (failure2 !== void 0)
        stop2 = { error: failure2.error, at: part.index };
      const failedMeanwhile = this.#host.failure();
      if (failedMeanwhile !== void 0 && failure2 === void 0) {
        part.settle.reject(new SessionFailed(failedMeanwhile.error));
      } else
        part.settle.resolve();
      this.#open(part);
    }
    if (rejected !== void 0 || stop2 !== void 0) {
      await Promise.resolve();
      const own = failing.flatMap(({ part, outcome }) => outcome.kind === "own" ? [part.index] : []);
      if (rejected !== void 0)
        this.#host.fail(rejected.error, own[0], own);
      else
        this.#host.fail(stop2.error, stop2.at, own);
    }
    for (const { part, outcome, published: stored } of failing) {
      const error = outcome.kind === "own" ? outcome.error : this.#failed(stop2.error);
      if (stored) {
        part.settle.reject(error);
        this.#open(part);
      } else
        this.#unpublish(part, error);
    }
    const failure = this.#host.failure();
    if (failure !== void 0) {
      const queued = this.#queue;
      this.#queue = [];
      for (const part of queued)
        this.#unpublish(part, new SessionFailed(failure.error));
    }
  }
  /**
   * A throw the writer itself did not expect while sending or publishing `parts` (a bug): fail the Session at the first
   * of them and settle every one not settled yet, so no outcome, gate, or close waits on it forever.
   */
  #abandon(parts, error) {
    this.#host.fail(error, parts[0].index, []);
    for (const part of parts) {
      if (!part.done)
        this.#unpublish(part, this.#failed(error));
      this.#unregister(part);
      this.#open(part);
    }
  }
  /** `SessionFailed` with the Session's failure, or with `error` until the Session records it. */
  #failed(error) {
    const failure = this.#host.failure();
    return new SessionFailed(failure !== void 0 ? failure.error : error);
  }
  /** Settle a part that will never be published: discard it, reject it with `error`, and open its gate. */
  #unpublish(part, error) {
    part.discard();
    part.settle.reject(error);
    this.#unregister(part);
    this.#open(part);
  }
  /** Drop the keys a part is still the newest writer of: it is published, or never will be. */
  #unregister(part) {
    for (const key of part.keys)
      if (this.#unpublished.get(key) === part)
        this.#unpublished.delete(key);
  }
  /** Open a part's gate: the jobs waiting for it go on. The newest part's opens `drained()` too. */
  #open(part) {
    part.gate.resolve();
    if (this.#newest === part)
      this.#newest = void 0;
  }
};
function hop() {
  if (typeof setImmediate === "function")
    return new Promise((resolve2) => setImmediate(resolve2));
  const channel = new MessageChannel();
  return new Promise((resolve2) => {
    channel.port1.onmessage = () => {
      channel.port1.close();
      resolve2();
    };
    channel.port2.postMessage(void 0);
  });
}

// node_modules/@earendil-works/pi-durable/dist/session/session.js
var NO_HOLDS = [];
var NO_OPERATIONS = [];
var NO_KEYS = [];
var MAX_OUTSTANDING = 256;
var ignore = () => {
};
var SETTLED = Promise.resolve();
var LISTENER = { kind: "listener_error" };
var TELEMETRY = { kind: "host_error", callback: "telemetry" };
var defaultRetention = 6e5;
function documentRetention(ms) {
  return typeof ms === "number" && ms >= 0 ? ms : defaultRetention;
}
var DEFAULT_PERSIST_WITHIN_MS = 1e3;
function persistWithin(ms) {
  return typeof ms === "number" && ms >= 0 ? ms : DEFAULT_PERSIST_WITHIN_MS;
}
var SessionImpl = class {
  #storage;
  /** Newest entry and head marker per conversation; none for a read-only Session, whose Storage another process writes. */
  #tails;
  /**
   * The current documents of each live task this Session created, so the commit that ends a task retires them without
   * a scan. An entry starts with its task's creation and goes when the task is terminal: bounded by live tasks.
   */
  #taskDocuments = /* @__PURE__ */ new Map();
  #documents = /* @__PURE__ */ new Map();
  /** Cached documents with no observer attached, by address, oldest use first, with the time of that use. */
  #idleDocuments = /* @__PURE__ */ new Map();
  /** Observers attached per document incarnation (record ID); a cached incarnation with any is never evicted. */
  #attachedDocuments = /* @__PURE__ */ new Map();
  #clock;
  #documentRetentionMs;
  #persistWithinMs;
  /** Documents with held changes, by incarnation (record ID); each is pinned in the cache until they are stored. */
  #holds = /* @__PURE__ */ new Map();
  #holdTimer;
  /** Refuse every commit with writes (`HarnessOptions.readOnly`). */
  #readOnly;
  #timers;
  /** The pending eviction: a timer for the oldest idle document, or a line job when the retention is 0. */
  #documentSweep;
  #sweepJobs = 0;
  /** Set once the host declined a background timer: then none is kept, and the end of each commit evicts what expired. */
  #documentTimersUnavailable = false;
  /** Host commit observers (`observeCommits()`), each behind `guardObserver()`. */
  #commitListeners = /* @__PURE__ */ new Set();
  /** The Session's own listeners, such as its scheduler's: they keep memory in step with storage, so a throw fails it. */
  #internalListeners = /* @__PURE__ */ new Set();
  #closeListeners = /* @__PURE__ */ new Set();
  #host;
  /** The record cache under the guard, which the writer applies each batch to at its publication. */
  #cached;
  #writer;
  /** The Storage jobs on the line read through: each read waits while its key has an unpublished writer. */
  #gated;
  /** The end of the last line job: the line runs one job at a time. */
  #tail = Promise.resolve();
  /** Line index of the next job; outcomes are delivered in this order. */
  #nextIndex = 0;
  /** The job on the line, while one runs: its index, and whether it waited at a gate. */
  #current;
  /** Settles once every job so far has its outcome delivered. */
  #fence = Promise.resolve();
  #lastDelivered = -1;
  /** Jobs that started on the line and have no outcome delivered yet (`MAX_OUTSTANDING`). */
  #outstanding = 0;
  #room;
  /** The line index whose outcome the failure is: every later job's outcome is `SessionFailed`, except `#ownOutcomes`. */
  #failAt;
  /** Later jobs whose outcome is their own error all the same: the other parts of a storage call that rejected. */
  #ownOutcomes = /* @__PURE__ */ new Set();
  #closing;
  #failure;
  /** Set when close reaches the backend: calls that fail from then on fail because it closes. */
  #failed = Promise.withResolvers();
  #closed = Promise.withResolvers();
  get closed() {
    return this.#closed.promise;
  }
  /** Internal: the error that failed the Session, if one did. */
  get failure() {
    return this.#failure;
  }
  /** Internal: rejects with `SessionFailed` the moment the Session fails, before work underway has ended; never resolves. */
  get failed() {
    return this.#failed.promise;
  }
  constructor(storage, now = Date.now, documentRetentionMs = () => void 0, setTimer, readOnly = false, persistWithinMs = () => void 0) {
    this.#failed.promise.catch(() => {
    });
    this.#readOnly = readOnly;
    this.#cached = readOnly ? void 0 : new CachedStorage(storage);
    this.#storage = new GuardedStorage(this.#cached ?? storage, this);
    this.#gated = new GatedStorage(this.#storage, (key) => this.touch(key));
    this.#writer = new Writer({
      commit: (batches, receive, context) => this.#storage.commit(batches, receive, context),
      stored: (writes) => {
        this.#cached?.published(writes);
        this.#tails?.apply(writes);
      },
      publishing: (publish2, context) => this.#publishing(publish2, context),
      failure: () => this.#failure,
      fail: (error, at, own) => this.fail(error, void 0, at, own),
      report: (error, context) => this.report(error, LISTENER, context)
    });
    this.#tails = readOnly ? void 0 : new ConversationTails();
    this.#timers = hostTimers(setTimer, (error) => this.report(error, { kind: "host_error", callback: "setTimer" }));
    this.#clock = () => {
      try {
        return now();
      } catch {
        return Date.now();
      }
    };
    this.#documentRetentionMs = () => {
      try {
        return documentRetention(documentRetentionMs());
      } catch {
        return documentRetention(void 0);
      }
    };
    this.#persistWithinMs = () => {
      try {
        return persistWithin(persistWithinMs());
      } catch {
        return persistWithin(void 0);
      }
    };
    this.#host = {
      storage: this.#gated,
      touch: (key) => this.touch(key),
      now,
      cached: (id) => {
        const cached = this.#documents.get(id);
        if (cached !== void 0)
          this.#touchDocument(id);
        return cached;
      },
      load: (definition, addressId2, address, context) => this.#loadDocument(definition, addressId2, address, context),
      install: (document) => {
        this.#documents.set(document.addressId, document);
        this.#touchDocument(document.addressId);
      },
      evict: (id, recordId) => {
        if (this.#documents.get(id)?.record.id === recordId)
          this.#dropDocument(id);
      },
      conversationCreated: (tx, record) => this.conversationCreated(tx, record),
      taskDocuments: (taskId) => this.#taskDocuments.get(taskId)?.values(),
      latestEntryId: (conversationId, context) => this.latestEntryId(conversationId, context),
      latestHeadMarker: (conversationId, context) => this.latestHeadMarker(conversationId, void 0, context)
    };
  }
  /** The Storage behind the failure guard; every component reads and writes through it. */
  get storage() {
    return this.#storage;
  }
  /**
   * Internal, on the Session line: the newest entry ID visible from `conversationId`. Known from the Session's own
   * commits when it owns its Storage, so it costs no Storage read after the first.
   */
  latestEntryId(conversationId, context) {
    const gate = this.#touchEntries(conversationId);
    const latest = () => {
      const read2 = async () => (await this.#storage.scanEntries({ conversationId }, 1, void 0, context)).items[0]?.id;
      return this.#tails === void 0 ? read2() : this.#tails.latest(conversationId, read2);
    };
    return gate === void 0 ? latest() : gate.then(latest);
  }
  /**
   * Internal: the newest entry ID of `conversationId` as known from the Session's commits right now, without reading;
   * `undefined` when not known (and always for a read-only Session).
   */
  knownLatestEntryId(conversationId) {
    return this.#tails?.peek(conversationId);
  }
  /**
   * Internal, on the Session line: the newest visible head marker of `conversationId` at or before `atOrBefore`, any
   * when `undefined`; known from the Session's own commits as `latestEntryId()` is.
   */
  latestHeadMarker(conversationId, atOrBefore, context) {
    const gate = this.#touchEntries(conversationId);
    const marker = () => {
      const read2 = () => this.#storage.findLatestHeadMarker(conversationId, atOrBefore, context);
      return this.#tails === void 0 ? read2() : this.#tails.marker(conversationId, atOrBefore, read2);
    };
    return gate === void 0 ? marker() : gate.then(marker);
  }
  /**
   * On the line: wait for what an unpublished commit wrote of a conversation's entries, its appends and its creation,
   * as reading them from Storage fails for a conversation not stored yet.
   */
  #touchEntries(conversationId) {
    const created = this.touch(conversationKey(conversationId));
    const appended = this.touch(appendKey(conversationId));
    if (created === void 0)
      return appended;
    return appended === void 0 ? created : Promise.all([created, appended]).then(ignore);
  }
  /**
   * Internal, on the line: wait, while `key` has an unpublished writer (for `ALL_KEYS`, while anything is unpublished),
   * until it is published, then check that the Session is healthy; `undefined` when there is nothing to wait for. A
   * job's every read touches its key first, so it never observes state an earlier job admitted and the writer has not
   * published.
   */
  touch(key) {
    const gate = key === ALL_KEYS ? this.#writer.drained() : this.#writer.gate(key);
    if (gate === void 0)
      return void 0;
    if (this.#current !== void 0)
      this.#current.hit = true;
    return gate.then(() => this.#assertHealthy());
  }
  commit(change, context, options) {
    return this.commitWith(change, context, void 0, options);
  }
  /**
   * Internal: fail the Session with `error`, the first wins, and report it once. Admission ends, and close listeners run
   * now; they read the error from `failure`. The Storage guard calls this; the Harness also calls it for a throw in its
   * scheduler's own commits. `at` is the line index of the job whose outcome the failure is, by default the job on the
   * line: later jobs' outcomes become `SessionFailed`.
   */
  fail(error, context, at, own) {
    if (this.#failure !== void 0)
      return;
    this.#failure = { error };
    this.#failAt = at ?? this.#current?.index ?? this.#lastDelivered;
    if (own !== void 0)
      for (const index of own)
        this.#ownOutcomes.add(index);
    this.#failed.reject(new SessionFailed(error));
    this.close(BACKGROUND_CONTEXT).catch(() => {
    });
    this.report(error, { kind: "storage_failed" }, context);
  }
  /**
   * Internal commit exposing the concrete transaction and its internal operations, such as the reserved-ID root
   * bootstrap and task replacement. `scope` sets the default `tx.createTask()` conversation and the task attributed to
   * appended entries.
   */
  commitWith(change, context, scope, options) {
    let withinMs;
    try {
      this.assertUsable();
      withinMs = this.#deferral(options?.persistence);
    } catch (error) {
      return Promise.reject(error);
    }
    return this.#enqueue((index) => this.#runCommit(change, context, scope, withinMs, index));
  }
  /**
   * Internal: `commitWith()` for a commit of the scheduler's own whose outcome goes only to scheduler code. When it
   * writes nothing and waited at no gate, it is equivalent to having run before every unpublished commit, so its
   * outcome is delivered at once, ahead of theirs. One that writes is never exempt: its outcome waits for its own
   * publication and every earlier outcome, so no invocation starts on a reservation that is not durable.
   */
  commitInternal(change, context) {
    try {
      this.assertUsable();
    } catch (error) {
      return Promise.reject(error);
    }
    return this.#enqueue((index) => this.#runCommit(change, context, void 0, void 0, index), true);
  }
  /**
   * Internal, on the line: call `end` once the outcome of the job on the line settles, its commit published or never to
   * be; at once off the line.
   */
  onJobEnd(end) {
    const job = this.#current;
    if (job === void 0) {
      end();
      return;
    }
    if (job.ends === void 0)
      job.ends = [end];
    else
      job.ends.push(end);
  }
  /** Internal: the Storage jobs on the line read through (`touch()`); off the line, use the plain one. */
  get lineStorage() {
    return this.#gated;
  }
  /** How long a commit may stay in memory before it is stored; `undefined` when it is immediate. */
  #deferral(persistence) {
    if (persistence?.kind !== "deferred")
      return void 0;
    const ms = persistence.withinMs;
    if (ms === void 0)
      return this.#persistWithinMs();
    if (typeof ms !== "number" || !(ms >= 0)) {
      throw new TypeError("CommitPersistence.withinMs must be a number of milliseconds, 0 or more");
    }
    return ms;
  }
  /** Internal: whether `tx` is the transaction of one of this Session's commits. */
  ownsTransaction(tx) {
    return Transaction.ownedBy(tx, this.#host);
  }
  /**
   * Internal: run a read-only job on the mutation line so multi-read derivations observe one committed state. It reads
   * through `storage`, whose reads wait for the publication of what the line admitted before; its outcome comes after
   * theirs.
   */
  readOnLine(job) {
    try {
      this.assertUsable();
    } catch (error) {
      return Promise.reject(error);
    }
    return this.#enqueue(async () => {
      this.#assertHealthy();
      return { value: await job(this.#gated) };
    });
  }
  /**
   * Internal: a conversation document's current incarnation and value, for a job already running on the line (see
   * `readOnLine()`). Absent documents are `undefined`.
   */
  async conversationDocumentOnLine(token, conversationId, context) {
    const definition = token.definition;
    const resolved = resolveAddress(definition, [conversationId, context]);
    const loaded = await this.#loadDocument(definition, resolved.id, resolved.address, context);
    if (loaded === void 0)
      return void 0;
    checkRecordScope(definition, loaded.record);
    checkRecordVersion(definition, loaded.record, loaded.storedVersion);
    return { record: loaded.record, version: loaded.valueVersion, value: loaded.tracker.value };
  }
  async snapshot(token, ...args) {
    this.assertUsable();
    const definition = token.definition;
    const resolved = resolveAddress(definition, args);
    const context = args[resolved.nextArgument];
    const cached = this.#documents.get(resolved.id);
    if (cached?.valueVersion === definition.version)
      this.#touchDocument(resolved.id);
    const loaded = cached?.valueVersion === definition.version ? cached : await this.#enqueue(async () => {
      this.#assertHealthy();
      return { value: await this.#loadDocument(definition, resolved.id, resolved.address, context) };
    });
    if (loaded === void 0)
      return void 0;
    checkRecordScope(definition, loaded.record);
    checkRecordVersion(definition, loaded.record, loaded.storedVersion);
    return loaded.tracker.value;
  }
  watchDoc(token, ...args) {
    try {
      this.assertUsable();
      const definition = token.definition;
      const resolved = resolveAddress(definition, args);
      const context = args[resolved.nextArgument];
      const signal = context.abortSignal;
      return this.#attachDocument(definition, resolved, context, (loaded) => {
        const watch = this.#observeDocument(definition, loaded, createWatch, endWatch);
        if (signal !== void 0)
          watch.observeAbort(signal);
        return watch;
      }, abortWatch);
    } catch (error) {
      return Promise.reject(error);
    }
  }
  observeDoc(token, ...args) {
    try {
      this.assertUsable();
      const definition = token.definition;
      const resolved = resolveAddress(definition, args);
      const observer = args[resolved.nextArgument];
      const context = args[resolved.nextArgument + 1];
      return this.#attachDocument(definition, resolved, context, (loaded) => {
        const guarded = this.#observeDocument(definition, loaded, (_value, detach, report2) => guardObserver(observer, detach, report2), endGuarded);
        return observation(loaded.tracker.value, guarded);
      }, detachObservation);
    } catch (error) {
      return Promise.reject(error);
    }
  }
  async snapshotAsOf(token, ...args) {
    this.assertUsable();
    const definition = token.definition;
    const resolved = resolveAddress(definition, args);
    if (resolved.address.scope.kind !== "conversation") {
      throw new TypeError("Session.snapshotAsOf() requires a conversation document");
    }
    const conversationId = resolved.address.scope.conversationId;
    const atValue = args[resolved.nextArgument];
    if (typeof atValue !== "number" || !Number.isSafeInteger(atValue)) {
      throw new TypeError("Session.snapshotAsOf() requires an entry ID");
    }
    const at = idFromNumber(atValue);
    const context = args[resolved.nextArgument + 1];
    return this.#enqueue(async () => {
      this.#assertHealthy();
      const storedEntry = await this.#gated.entry(conversationId, at, context);
      if (storedEntry === void 0) {
        throw new Error(`Entry ${at} is not visible from conversation ${conversationId}`);
      }
      const address = {
        ...resolved.address,
        scope: { kind: "conversation", conversationId: storedEntry.entry.conversationId }
      };
      const record = await this.#gated.findDocument(address, storedEntry.commitSeq, context);
      if (record === void 0)
        return { value: void 0 };
      const stored = await this.#gated.document(record.id, storedEntry.commitSeq, context);
      if (stored === void 0) {
        throw new Error(`Historical document ${record.id} (${record.kind}) cannot be read`);
      }
      return { value: materializeDocument(definition, stored) };
    });
  }
  close(context) {
    if (this.#closing === void 0) {
      const cleanup = withoutAbortSignal(context);
      this.#closing = Promise.resolve().then(() => this.beforeClose()).then(() => this.#maintain(async () => {
        await this.#drained();
        let unstored;
        if (this.#failure === void 0 && this.#holds.size > 0) {
          await this.#storeHolds(() => [...this.#holds.values()], cleanup).catch((error) => {
            unstored = { error };
          });
        }
        const observers = [...this.#commitListeners];
        this.#commitListeners.clear();
        const end = closeEnds(this.#failure).observer;
        for (const observer of observers)
          observer.end(end);
        this.#internalListeners.clear();
        this.#documents.clear();
        this.#idleDocuments.clear();
        this.#attachedDocuments.clear();
        this.#holds.clear();
        this.#taskDocuments.clear();
        try {
          await this.#storage.close(cleanup);
        } catch (error) {
          if (this.#failure === void 0) {
            this.#failure = { error };
            this.report(error, { kind: "storage_failed" });
          }
          throw error;
        }
        if (unstored !== void 0)
          throw unstored.error;
      })).finally(() => {
        const failure = this.#failure;
        this.#closed.resolve(failure === void 0 ? { kind: "closed" } : { kind: "failed", error: failure.error });
      });
      this.#notifyClose();
    }
    return awaitWithContext(this.#closing, context);
  }
  /** Run the close listeners once, each on its own: one that fails is reported, and the rest still run. */
  #notifyClose() {
    this.#documentSweep?.disarm?.();
    this.#documentSweep = void 0;
    this.#holdTimer?.disarm();
    this.#holdTimer = void 0;
    const listeners = [...this.#closeListeners];
    this.#closeListeners.clear();
    for (const listener of listeners)
      contained(listener, (error) => this.report(error));
  }
  /**
   * Internal: the Session's failure, and errors of listeners, which never fail what ran them; `info` defaults to a
   * listener. A plain Session drops them.
   */
  report(_error, _info = LISTENER, _context) {
  }
  /**
   * Runs inside every transaction that creates or forks a conversation, after the conversation record is staged. A
   * plain Session stages nothing; a Harness stages its built-in documents.
   */
  conversationCreated(_tx, _record) {
    return Promise.resolve();
  }
  /**
   * Internal, for `beforeClose()`: on the line, after every commit admitted before the seal has settled, write what
   * `writes()` returns then straight to Storage. Nothing is published, since the Session is closing; a failed Session
   * writes nothing.
   */
  writeAtClose(writes) {
    return this.#maintain(async (index) => {
      await this.#drained();
      if (this.#failure !== void 0)
        return;
      const batch = writes();
      if (batch.length === 0)
        return;
      const context = BACKGROUND_CONTEXT;
      await this.#writer.admit({
        index,
        writes: batch,
        keys: [],
        context,
        publish: () => void 0,
        discard: ignore
      }).outcome;
    });
  }
  /**
   * Keys a commit writes besides its records' (`Transaction.writeKeys()`), at its admission, on the line: a Harness
   * adds the ownership memberships its task changes write. A plain Session adds none.
   */
  membershipKeys(_tx) {
    return NO_KEYS;
  }
  /** Runs after close seals admission and before the line closes Storage; must not reject. */
  beforeClose() {
    return Promise.resolve();
  }
  /**
   * Attach a synchronous observer of every stored commit, with exactly what it stored (`CommitPublication`). Its
   * `advance` runs one microtask after the commit's publication, which follows its storage call, in line order, before
   * every wait the commit resolves and every abort it queues (in no order with watch listeners); it must not block or
   * call Session operations. A throw is reported, detaches it, and ends it `listener_error`; `end` gets the Session's
   * close after its last publication.
   */
  observeCommits(observer) {
    this.assertUsable();
    const guarded = guardObserver(observer, () => this.#commitListeners.delete(guarded), (error, context) => this.report(error, LISTENER, context));
    this.#commitListeners.add(guarded);
    return { detach: () => guarded.detach() };
  }
  /**
   * Internal: follow every commit as memory adopts it (`ObservedCommit`), for the Session's own components, whose state
   * follows memory. A throw leaves that state behind, so it fails the Session instead of being reported. They run at
   * the commit's publication, synchronously, so they call no Storage method, run no task code, and contain every host
   * callback; the waits they resolve and the aborts they queue run after host observers.
   */
  followCommits(listener) {
    this.assertUsable();
    this.#internalListeners.add(listener);
    return () => this.#internalListeners.delete(listener);
  }
  /**
   * Register a listener called synchronously when close begins, also when a failure closes the Session (`failure` is
   * then set). It must not block or call Session operations; a throw is reported.
   */
  subscribeClose(listener) {
    this.assertUsable();
    this.#closeListeners.add(listener);
    return () => this.#closeListeners.delete(listener);
  }
  /** Drop every loaded tracker on the mutation line, held changes stored first; later access cold-loads from Storage. */
  unloadDocuments() {
    return this.#maintain(async () => {
      if (this.#failure === void 0)
        await this.#storeHolds(() => [...this.#holds.values()], BACKGROUND_CONTEXT);
      this.#documents.clear();
      this.#idleDocuments.clear();
    });
  }
  /**
   * Internal, for tests: how many documents the cache holds, how many are idle, how many incarnations are pinned, how
   * many sweep jobs were queued on the line so far, how many documents have held changes, how many live tasks have
   * their documents indexed, and how many conversations have their newest entry kept.
   */
  get documentCacheSizes() {
    return {
      cached: this.#documents.size,
      idle: this.#idleDocuments.size,
      attached: this.#attachedDocuments.size,
      sweeps: this.#sweepJobs,
      held: this.#holds.size,
      taskDocuments: this.#taskDocuments.size,
      tails: this.#tails?.size ?? 0
    };
  }
  /**
   * Internal, for tests that bound memory: jobs whose outcome is not delivered yet, keys with an unpublished writer,
   * and record reads in flight in the cache. All three are 0 once the line is idle.
   */
  get lineSizes() {
    return {
      outstanding: this.#outstanding,
      unpublished: this.#writer.unpublished,
      reads: this.#cached?.readsInFlight ?? 0
    };
  }
  /** Note a use of a cached document: an unattached one becomes the newest idle one, and an eviction is scheduled. */
  #touchDocument(addressId2) {
    const cached = this.#documents.get(addressId2);
    if (cached === void 0 || this.#attachedDocuments.has(cached.record.id))
      return;
    const now = this.#clock();
    const since = this.#idleDocuments.get(addressId2);
    if (since !== void 0 && now - since < Math.min(1e3, this.#documentRetentionMs() / 10))
      return;
    this.#idleDocuments.delete(addressId2);
    this.#idleDocuments.set(addressId2, now);
    if (this.#documentSweep === void 0 || this.#documentSweep.at > now + this.#documentRetentionMs()) {
      this.#scheduleDocumentSweep();
    }
  }
  #dropDocument(addressId2) {
    this.#documents.delete(addressId2);
    this.#idleDocuments.delete(addressId2);
  }
  /**
   * Schedule the eviction of the oldest idle document: on the line at once when the retention is 0, otherwise when it
   * expires, by a background timer (`HarnessOptions.setTimer`), which never keeps the process alive. Where the host
   * declines it, as the default does in Cloudflare Workers, none is kept: the end of each commit evicts what expired.
   */
  #scheduleDocumentSweep() {
    if (this.#closing !== void 0)
      return;
    let oldest;
    for (const [addressId2, since] of this.#idleDocuments) {
      if (this.#writer.gate(documentKey(addressId2)) !== void 0)
        continue;
      oldest = since;
      break;
    }
    if (oldest === void 0)
      return;
    const at = oldest + this.#documentRetentionMs();
    if (this.#documentSweep !== void 0 && this.#documentSweep.at <= at)
      return;
    this.#documentSweep?.disarm?.();
    const sweep = { at, disarm: void 0 };
    const run2 = () => {
      this.#sweepJobs++;
      this.#maintain(async () => {
        if (this.#documentSweep === sweep)
          this.#documentSweep = void 0;
        if (this.#closing === void 0)
          this.#sweepDocuments();
      }).catch(() => {
      });
    };
    const delay = at - this.#clock();
    this.#documentSweep = sweep;
    if (delay <= 0) {
      queueMicrotask(run2);
      return;
    }
    if (this.#documentTimersUnavailable) {
      this.#documentSweep = void 0;
      return;
    }
    const disarm = this.#timers.background(run2, delay);
    if (disarm === void 0) {
      this.#documentTimersUnavailable = true;
      this.#documentSweep = void 0;
      return;
    }
    sweep.disarm = disarm;
  }
  /** On the line: evict the idle documents whose retention passed, oldest first, then schedule the next eviction. */
  #sweepDocuments() {
    const expired = this.#clock() - this.#documentRetentionMs();
    for (const [addressId2, since] of this.#idleDocuments) {
      if (since > expired)
        break;
      if (this.#writer.gate(documentKey(addressId2)) !== void 0)
        continue;
      this.#dropDocument(addressId2);
    }
    this.#scheduleDocumentSweep();
  }
  /** Pin a cached incarnation for one observer; the returned release unpins it once, idle again after the last. */
  #pinDocument(addressId2, recordId) {
    this.#attachedDocuments.set(recordId, (this.#attachedDocuments.get(recordId) ?? 0) + 1);
    this.#idleDocuments.delete(addressId2);
    let pinned = true;
    return () => {
      if (!pinned)
        return;
      pinned = false;
      const count = (this.#attachedDocuments.get(recordId) ?? 1) - 1;
      if (count > 0) {
        this.#attachedDocuments.set(recordId, count);
        return;
      }
      this.#attachedDocuments.delete(recordId);
      if (this.#documents.get(addressId2)?.record.id === recordId)
        this.#touchDocument(addressId2);
    };
  }
  async #runCommit(change, context, scope, withinMs, index) {
    this.#assertHealthy();
    context.abortSignal?.throwIfAborted();
    const tx = new Transaction(this.#host, context, scope);
    let result;
    try {
      result = await change(tx);
      this.#assertHealthy();
    } catch (error) {
      await tx.settleFailure();
      this.#sweepDocuments();
      throw error;
    }
    let writes;
    try {
      writes = await tx.settleSuccess();
    } catch (error) {
      this.#sweepDocuments();
      throw error;
    }
    if (writes.length === 0) {
      tx.discard();
      this.#sweepDocuments();
      return { value: result };
    }
    if (this.#readOnly) {
      tx.discard();
      this.#sweepDocuments();
      throw new ReadOnlySession("a commit with writes");
    }
    const discard = () => tx.discard();
    if (withinMs !== void 0) {
      const held = tx.holdable();
      if (held !== void 0) {
        const part2 = this.#writer.admit({
          index,
          writes: void 0,
          keys: tx.writeKeys(),
          context,
          publish: () => this.#hold(tx, held, withinMs, context),
          discard
        });
        this.#sweepDocuments();
        return { value: result, after: part2.outcome };
      }
    }
    let membership = this.membershipKeys(tx);
    if (!Array.isArray(membership)) {
      try {
        membership = await membership;
      } catch (error) {
        tx.discard();
        this.#sweepDocuments();
        throw error;
      }
    }
    const taken = this.#holds.size === 0 ? NO_HOLDS : tx.takeHeld((id) => this.#holds.get(id));
    const keys = tx.writeKeys();
    for (const key of membership)
      keys.push(key);
    const part = this.#writer.admit({
      index,
      writes,
      keys,
      context,
      publish: (seq) => this.#adopt(tx, writes, taken, seq, context),
      discard
    });
    this.#sweepDocuments();
    return { value: result, after: part.outcome };
  }
  /**
   * Publish a stored commit (`Writer`), after the read caches took its writes: adopt it in memory and run its
   * publication. A throw of the adoption leaves memory behind durable state; the writer fails the Session with it.
   */
  #adopt(tx, writes, taken, seq, context) {
    let documents;
    try {
      documents = tx.adopt(seq);
    } catch (error) {
      return { kind: "adoption", error };
    }
    this.#indexTaskDocuments(tx, writes, documents, seq);
    const failure = this.#publish(seq, writes, documents, context);
    if (taken.length > 0)
      this.#release(taken);
    for (const document of documents.stored)
      this.#touchDocument(addressId(document.record));
    return failure === void 0 ? void 0 : { kind: "listener", error: failure.error };
  }
  /**
   * At publication: keep `#taskDocuments` in step with a stored commit: the tasks it creates start with no documents,
   * task documents it creates join their task, ones it retires leave, and tasks it ends leave the index.
   */
  #indexTaskDocuments(tx, writes, documents, seq) {
    for (const id of tx.createdTaskIds())
      this.#taskDocuments.set(id, /* @__PURE__ */ new Map());
    if (this.#taskDocuments.size === 0)
      return;
    for (const change of documents.stored) {
      if (change.type !== "document" || change.record.scope.kind !== "task")
        continue;
      const known = this.#taskDocuments.get(change.record.scope.taskId);
      if (known === void 0)
        continue;
      if (change.kind === "retire")
        known.delete(change.record.id);
      else if (change.record.createdAt === seq)
        known.set(change.record.id, change.record);
    }
    for (const write of writes) {
      if (write.type === "task" && write.value.state.status === "terminal")
        this.#taskDocuments.delete(write.value.id);
    }
  }
  /**
   * Hold a deferred commit (`Transaction.holdable()`): adopt it in memory, queue its changes per document, pinned, by
   * the earliest deadline of the document's held commits, and show it to the Session's own observers.
   */
  #hold(tx, held, withinMs, context) {
    let documents;
    try {
      documents = tx.adoptHeld();
    } catch (error) {
      return { kind: "adoption", error };
    }
    const deadline = this.#clock() + withinMs;
    for (const { loaded, ops, base } of held) {
      const id = loaded.record.id;
      let hold = this.#holds.get(id);
      if (hold === void 0) {
        const unpin = this.#pinDocument(loaded.addressId, id);
        hold = { loaded, pending: new PendingOps(), base: false, deadline, unpin };
        this.#holds.set(id, hold);
      }
      hold.pending.push(ops);
      if (base)
        hold.base = true;
      if (deadline < hold.deadline)
        hold.deadline = deadline;
    }
    this.#armHoldTimer();
    const publication = { kind: "memory", changes: documents };
    let failure;
    for (const listener of [...this.#internalListeners]) {
      try {
        listener(publication, context);
      } catch (error) {
        failure ??= { kind: "listener", error };
      }
    }
    return failure;
  }
  /**
   * Store the held changes `select` returns in one storage transaction, through the writer, from a job on the line. A
   * barrier: they are selected once every commit admitted before is published. Memory already has them, so only
   * `observeCommits()` observers see it, published as the writer publishes it. A failure fails the Session, as every
   * Storage failure does.
   */
  async #storeHolds(select, context) {
    await this.#drained();
    const holds = select();
    if (holds.length === 0)
      return;
    const writes = [];
    const changes = [];
    const keys = [];
    for (const hold of holds) {
      const { record, tracker, valueVersion: version } = hold.loaded;
      const value2 = tracker.value;
      const stored = storeHeld(hold, NO_OPERATIONS, value2, version);
      writes.push({ type: "document.change", id: record.id, content: stored.content });
      keys.push(documentKey(hold.loaded.addressId), incarnationKey(record.id));
      const conversationId = record.scope.kind === "conversation" ? record.scope.conversationId : void 0;
      changes.push({ type: "document", kind: "change", record, conversationId, version, value: value2, ops: stored.ops });
    }
    const publish2 = (seq) => {
      for (const [index2, hold] of holds.entries()) {
        if (writes[index2].content.kind === "base")
          hold.loaded.deltasSinceBase = 0;
        else
          hold.loaded.deltasSinceBase++;
      }
      if (this.#commitListeners.size > 0)
        this.#notifyHosts({ seq, changes }, context);
      this.#release(holds);
      return void 0;
    };
    const index = this.#current.index;
    await this.#writer.admit({ index, writes, keys, context, publish: publish2, discard: ignore }).outcome;
  }
  /** After their store: forget `holds`, unpin their documents, and move the timer to the next deadline. */
  #release(holds) {
    for (const hold of holds) {
      this.#holds.delete(hold.loaded.record.id);
      hold.unpin();
    }
    this.#armHoldTimer();
  }
  /**
   * Keep a foreground timer (Workers refuse background ones) for the earliest deadline of the held documents. When it
   * fires, every held document is stored, in one storage transaction: a deadline is the latest time, and the others
   * cost little more in the same transaction. Once fired, it stays until its job ran.
   */
  #armHoldTimer() {
    if (this.#closing !== void 0)
      return;
    let at = Infinity;
    for (const hold of this.#holds.values())
      if (hold.deadline < at)
        at = hold.deadline;
    const armed = this.#holdTimer;
    if (armed !== void 0 && (armed.fired || armed.at === at))
      return;
    armed?.disarm();
    this.#holdTimer = void 0;
    if (at === Infinity)
      return;
    const timer = { at, disarm: () => {
    }, fired: false };
    const run2 = () => {
      timer.fired = true;
      this.#maintain(async () => {
        if (this.#holdTimer === timer)
          this.#holdTimer = void 0;
        if (this.#closing !== void 0 || this.#failure !== void 0)
          return;
        await this.#storeHolds(() => [...this.#holds.values()], BACKGROUND_CONTEXT);
      }).catch(() => {
      });
    };
    this.#holdTimer = timer;
    timer.disarm = this.#timers.foreground(run2, Math.max(0, at - this.#clock()));
  }
  /**
   * At publication: publish a stored commit. Its telemetry events first, then the dispatch to `observeCommits()`
   * observers, queued before the waits and aborts the observers wake, then the Session's own observers. Never throws:
   * returns the first error of an own observer, which fails the Session once its storage call settled.
   */
  #publish(seq, writes, documents, context) {
    const changes = this.#commitListeners.size > 0 || this.#internalListeners.size > 0 ? [] : void 0;
    for (const write of writes) {
      switch (write.type) {
        case "entry":
          this.#event("pi.durable.entry", { "entry.id": write.value.id, "entry.kind": write.value.kind }, context);
          changes?.push(write);
          break;
        case "submission":
          if (write.value.status === "done" || write.value.status === "unanswered") {
            this.#event("pi.durable.submission", {
              "submission.id": write.value.id,
              status: write.value.status,
              "answer.entry_id": write.value.answer
            }, context);
          }
          changes?.push(write);
          break;
        case "conversation":
        case "task":
          changes?.push(write);
      }
    }
    if (changes === void 0)
      return void 0;
    const tables = changes.length;
    for (const document of documents.observed)
      changes.push(document);
    const observed = { kind: "stored", seq, changes };
    if (this.#commitListeners.size > 0) {
      const stored = documents.stored === documents.observed ? observed : { seq, changes: [...changes.slice(0, tables), ...documents.stored] };
      this.#notifyHosts(stored, context);
    }
    let failure;
    for (const listener of [...this.#internalListeners]) {
      try {
        listener(observed, context);
      } catch (error) {
        failure ??= { error };
      }
    }
    return failure;
  }
  /** At publication: record a commit's telemetry event. A throwing adapter is reported, as publication must not throw. */
  #event(name, attributes, context) {
    try {
      context.telemetry.addEvent(name, attributes);
    } catch (error) {
      this.report(error, TELEMETRY, context);
    }
  }
  /**
   * At publication: call the `observeCommits()` observers with `publication` one microtask from now, and, queued
   * before the Session's own observers run, before the waits they resolve and the aborts they queue. The observers are
   * those attached when it runs; their guards report a throw.
   */
  #notifyHosts(publication, context) {
    void SETTLED.then(() => {
      for (const observer of [...this.#commitListeners])
        observer.advance(publication, context);
    });
  }
  /**
   * On the line, as one job: load the document at `resolved` and `attach` to it, so the attachment sees every commit
   * after the value it starts from; `undefined` when absent. Cancelling `context` meanwhile rejects, after `cancel`
   * undid an attachment made.
   */
  async #attachDocument(definition, resolved, context, attach, cancel2) {
    const signal = context.abortSignal;
    let cancelled = signal?.aborted ?? false;
    const markCancelled = () => {
      cancelled = true;
    };
    signal?.addEventListener("abort", markCancelled, { once: true });
    try {
      const attached = await this.#enqueue(async () => {
        this.#assertHealthy();
        if (cancelled)
          throw cancellationError(signal);
        const loaded = await this.#loadDocument(definition, resolved.id, resolved.address, context);
        if (cancelled)
          throw cancellationError(signal);
        return { value: loaded === void 0 ? void 0 : attach(loaded) };
      });
      if (attached === void 0)
        return void 0;
      if (cancelled) {
        cancel2(attached);
        throw cancellationError(signal);
      }
      return attached;
    } finally {
      signal?.removeEventListener("abort", markCancelled);
    }
  }
  /**
   * Follow the address of the incarnation `loaded`, after checking the definition, with the observer `create` makes
   * from its value, the idempotent detach, and the report of a listener error; returns that observer. It gets each
   * committed change there, a retirement as a `retired` change with the last value it was given and no ops (a change
   * in the retiring commit is not published), and a later incarnation as a root replacement. When the commit makes the
   * owner task of a task document terminal, no later commit can change the address: after its changes the commit
   * subscription and the pin go, and `ownerEnded` tells the observer, which stays subscribed to the Session's close
   * until it ends (its detach drops that). `end` gets the Session's close. The current incarnation is pinned in the
   * cache. The detach runs before `end`; once it ran, nothing more of the commit underway reaches the observer or pins
   * anything for it. `create` and `ownerEnded` are module functions where they can be, so a watch keeps no closure of
   * its caller.
   */
  #observeDocument(definition, loaded, create, ownerEnded) {
    checkRecordScope(definition, loaded.record);
    checkRecordVersion(definition, loaded.record, loaded.storedVersion);
    const addressId2 = loaded.addressId;
    const address = loaded.record;
    let incarnation = loaded.record.id;
    let value2 = loaded.tracker.value;
    let version = loaded.valueVersion;
    let unpin = this.#pinDocument(addressId2, incarnation);
    let unsubscribeCommit = () => {
    };
    let unsubscribeClose = () => {
    };
    let attached = true;
    const detach = () => {
      if (!attached)
        return;
      attached = false;
      unsubscribeCommit();
      unsubscribeClose();
      unpin();
    };
    const observer = create(loaded.tracker.value, detach, (error) => this.report(error));
    unsubscribeCommit = this.followCommits((publication, context) => {
      if (!attached)
        return;
      let ownerEnds = false;
      for (const change of publication.changes) {
        if (change.type === "task") {
          const scope = address.scope;
          if (scope.kind === "task" && change.value.id === scope.taskId && change.value.state.status === "terminal") {
            ownerEnds = true;
          }
          continue;
        }
        if (change.type !== "document")
          continue;
        if (change.record.id !== incarnation && !atAddress(change.record, address))
          continue;
        if (change.kind === "retire") {
          if (change.record.id !== incarnation)
            continue;
          const last = value2;
          incarnation = void 0;
          value2 = void 0;
          unpin();
          observer.advance({ kind: "value", value: last, ops: NO_OPERATIONS, retired: true }, context);
        } else if (change.record.id !== incarnation || change.version !== version) {
          if (change.record.id !== incarnation) {
            incarnation = change.record.id;
            unpin();
            unpin = this.#pinDocument(addressId2, incarnation);
          }
          version = change.version;
          value2 = change.value;
          observer.advance({ kind: "value", value: value2, ops: [["r", value2]], retired: false }, context);
        } else {
          if (change.ops.length === 0)
            continue;
          value2 = change.value;
          observer.advance({ kind: "value", value: value2, ops: change.ops, retired: false }, context);
        }
        if (!attached)
          return;
      }
      if (!ownerEnds)
        return;
      unsubscribeCommit();
      unpin();
      ownerEnded(observer);
    });
    unsubscribeClose = this.subscribeClose(() => {
      detach();
      observer.end(closeEndOf(observer, closeEnds(this.#failure)));
    });
    return observer;
  }
  async #loadDocument(definition, addressId2, address, context) {
    const gate = this.touch(documentKey(addressId2));
    if (gate !== void 0)
      await gate;
    const cached = this.#documents.get(addressId2);
    if (cached?.valueVersion === definition.version) {
      this.#touchDocument(addressId2);
      return cached;
    }
    if (cached !== void 0) {
      const id = cached.record.id;
      await this.#storeHolds(() => {
        const hold = this.#holds.get(id);
        return hold === void 0 ? NO_HOLDS : [hold];
      }, context);
      this.#dropDocument(addressId2);
    }
    const record = await this.#storage.findDocument(address, "current", context);
    if (record === void 0)
      return void 0;
    const stored = await this.#storage.document(record.id, "current", context);
    if (stored === void 0)
      throw new Error(`Current document ${record.id} (${record.kind}) cannot be read`);
    const value2 = materializeDocument(definition, stored);
    const loaded = {
      addressId: addressId2,
      record: stored.record,
      storedVersion: stored.version,
      valueVersion: definition.version,
      deltasSinceBase: stored.deltasSinceBase,
      tracker: track(value2)
    };
    this.#documents.set(addressId2, loaded);
    this.#touchDocument(addressId2);
    return loaded;
  }
  /**
   * Run `job` on the line, after the jobs before it, and deliver its outcome in line order: once the jobs before it
   * have theirs, and once its commit, if it admitted one, is published. With `exempt`, a job that admitted no commit and
   * waited at no gate is delivered as soon as it has its outcome: it is equivalent to having run before every
   * unpublished commit. A job
   * whose outcome comes after the one a failure is gets `SessionFailed` instead. At most `MAX_OUTSTANDING` jobs wait
   * for their delivery; beyond it the line waits.
   */
  #enqueue(work, exempt = false) {
    const job = { index: this.#nextIndex++, hit: false };
    const ran = this.#tail.then(async () => {
      while (this.#outstanding >= MAX_OUTSTANDING) {
        this.#room ??= Promise.withResolvers();
        await this.#room.promise;
      }
      this.#outstanding++;
      return this.#onLine(job, work);
    });
    this.#tail = ran.then(ignore, ignore);
    const outcome = ran.then((result) => {
      if (result.after === void 0) {
        this.#ended(job);
        return result.value;
      }
      return result.after.then(() => {
        this.#ended(job);
        return result.value;
      }, (error) => {
        this.#ended(job);
        throw error;
      });
    }, (error) => {
      this.#ended(job);
      throw error;
    });
    outcome.catch(ignore);
    const fence = this.#fence;
    this.#fence = fence.then(() => outcome).then(ignore, ignore);
    const index = job.index;
    const deliver = (fenced) => (fenced ? fence.then(() => outcome) : outcome).then((value2) => {
      this.#delivered(index, fenced);
      if (this.#poisoned(index))
        throw new SessionFailed(this.#failure.error);
      return value2;
    }, (error) => {
      this.#delivered(index, fenced);
      throw this.#poisoned(index) ? new SessionFailed(this.#failure.error) : error;
    });
    return exempt ? ran.then((result) => deliver(job.hit || result.after !== void 0), () => deliver(job.hit)) : deliver(true);
  }
  /** Whether job `index` comes after the failure's boundary without an outcome of its own: it gets `SessionFailed`. */
  #poisoned(index) {
    return this.#failAt !== void 0 && index > this.#failAt && !this.#ownOutcomes.has(index);
  }
  /** The job's outcome settled: run what waited for it (`onJobEnd()`). */
  #ended(job) {
    const ends = job.ends;
    if (ends === void 0)
      return;
    job.ends = void 0;
    for (const end of ends)
      end();
  }
  /** Run a job of the Session's own upkeep on the line: no outcome to deliver, so no fence and no `SessionFailed`. */
  #maintain(work) {
    const job = { index: this.#nextIndex++, hit: false };
    const ran = this.#tail.then(() => this.#onLine(job, work));
    this.#tail = ran.then(ignore, ignore);
    return ran;
  }
  /** Hold the line for job `index` until its line part, through admission, is done. Gates are its touches' own. */
  async #onLine(job, work) {
    this.#current = job;
    try {
      return await work(job.index);
    } finally {
      this.#current = void 0;
    }
  }
  /** A `*` barrier: once every part admitted so far is published, or never will be. */
  async #drained() {
    const drained = this.#writer.drained();
    if (drained !== void 0)
      await drained;
  }
  /**
   * Run one commit's publication inside the Storage's own scope (`Storage.publishing`), such as a store host's batch;
   * directly without one. `undefined` when it ran at once, else settles once it ran. A Storage that throws instead of
   * running it is reported, and the publication runs directly: the commit is stored, so it must be published.
   */
  #publishing(publish2, context) {
    const publishing = this.#storage.publishing;
    if (publishing === void 0) {
      publish2();
      return void 0;
    }
    const done = Promise.withResolvers();
    let ran = false;
    const once = () => {
      if (ran)
        return;
      ran = true;
      try {
        publish2();
      } finally {
        done.resolve();
      }
    };
    try {
      publishing(once, context);
    } catch (error) {
      this.report(error, LISTENER, context);
      once();
    }
    return done.promise;
  }
  /** Job `index` has its outcome: let the line go on past `MAX_OUTSTANDING`. */
  #delivered(index, fenced) {
    if (fenced)
      this.#lastDelivered = index;
    this.#outstanding--;
    const room = this.#room;
    if (room !== void 0 && this.#outstanding < MAX_OUTSTANDING) {
      this.#room = void 0;
      room.resolve();
    }
  }
  /** Internal: throw `SessionFailed` when failed, else an error when closing. */
  assertUsable() {
    this.#assertHealthy();
    if (this.#closing !== void 0)
      throw new Error("Session is closed");
  }
  #assertHealthy() {
    if (this.#failure !== void 0)
      throw new SessionFailed(this.#failure.error);
  }
};
function contained(callback, onError) {
  try {
    const result = callback();
    if (typeof result?.then === "function")
      Promise.resolve(result).catch(onError);
  } catch (error) {
    onError(error);
  }
}
function guardObserver(observer, detach, report2) {
  let attached = { observer, detach, report: report2 };
  const release = () => {
    const released = attached;
    attached = void 0;
    released?.detach();
    return released;
  };
  const fault = (current, error, context) => {
    current.report(error, context);
    if (release() !== void 0) {
      const end = { kind: "listener_error", error: toError2(error) };
      contained(() => current.observer.end(end), current.report);
    }
  };
  return {
    advance: (call, context) => {
      const current = attached;
      if (current === void 0)
        return;
      try {
        const result = current.observer.advance(call, context);
        if (typeof result?.then === "function") {
          Promise.resolve(result).catch((error) => fault(current, error, context));
        }
      } catch (error) {
        fault(current, error, context);
      }
    },
    end: (end) => {
      const ending = release();
      if (ending !== void 0)
        contained(() => ending.observer.end(end), ending.report);
    },
    detach: () => {
      release();
    }
  };
}
function toError2(error) {
  if (error instanceof Error)
    return error;
  try {
    return new Error(String(error));
  } catch {
    return new Error(Object.prototype.toString.call(error));
  }
}
var ENDED2 = { kind: "ended" };
function closeEnds(failure) {
  if (failure !== void 0) {
    const failed = { kind: "failed", error: failure.error };
    return { watch: failed, observer: failed };
  }
  return { watch: ENDED2, observer: { kind: "failed", error: new Error("session closed") } };
}
function closeEndOf(follower, ends) {
  return follower instanceof Watch ? ends.watch : ends.observer;
}
function observation(value2, guarded) {
  return { value: value2, detach: () => guarded.detach() };
}
function createWatch(value2, detach, report2) {
  return new Watch(value2, detach, report2);
}
function abortWatch(watch) {
  watch.abort();
}
function detachObservation(attached) {
  attached.detach();
}
function endWatch(watch) {
  watch.endAfterDelivery();
}
function endGuarded(guarded) {
  guarded.end(ENDED2);
}
function atAddress(record, address) {
  if (record.kind !== address.kind || record.key !== address.key)
    return false;
  switch (record.scope.kind) {
    case "session":
      return address.scope.kind === "session";
    case "conversation":
      return address.scope.kind === "conversation" && address.scope.conversationId === record.scope.conversationId;
    case "task":
      return address.scope.kind === "task" && address.scope.taskId === record.scope.taskId;
  }
}
function cancellationError(signal) {
  return signal.reason instanceof Error ? signal.reason : new DOMException("The operation was aborted", "AbortError");
}
var GuardedStorage = class {
  #storage;
  #latch;
  /** Backend calls underway, also those off the Session line, which close waits for before it closes the backend. */
  #underway = /* @__PURE__ */ new Set();
  #closing = false;
  constructor(storage, latch) {
    this.#storage = storage;
    this.#latch = latch;
  }
  /** The backend's own scope for a publication (`Storage.publishing`), when it has one; not a call to guard. */
  get publishing() {
    return scopeOf(this.#storage);
  }
  /**
   * Guarded like every call, but its outcome is the Session writer's to judge: it publishes the batches received first,
   * then fails the Session for a refusal or a rejection, and for a Session that failed meanwhile.
   */
  async commit(batches, receive, context) {
    this.#assertHealthy();
    if (this.#closing)
      throw new Error("Session is closed");
    const call = (async () => this.#storage.commit(batches, receive, context))();
    this.#underway.add(call);
    try {
      return await call;
    } finally {
      this.#underway.delete(call);
    }
  }
  mintId() {
    return this.#call(void 0, () => this.#storage.mintId());
  }
  conversation(id, context) {
    return this.#call(context, () => this.#storage.conversation(id, context));
  }
  scanConversations(query, limit, cursor, context) {
    return this.#call(context, () => this.#storage.scanConversations(query, limit, cursor, context));
  }
  entry(first, second, third) {
    if (third === void 0) {
      const context = second;
      return this.#call(context, () => this.#storage.entry(first, context));
    }
    return this.#call(third, () => this.#storage.entry(first, second, third));
  }
  findLatestHeadMarker(conversationId, atOrBeforeEntryId, context) {
    return this.#call(context, () => this.#storage.findLatestHeadMarker(conversationId, atOrBeforeEntryId, context));
  }
  scanEntries(query, limit, cursor, context) {
    return this.#call(context, () => this.#storage.scanEntries(query, limit, cursor, context));
  }
  task(id, context) {
    return this.#call(context, () => this.#storage.task(id, context));
  }
  scanTasks(query, limit, cursor, context) {
    return this.#call(context, () => this.#storage.scanTasks(query, limit, cursor, context));
  }
  submission(id, context) {
    return this.#call(context, () => this.#storage.submission(id, context));
  }
  scanSubmissions(query, limit, cursor, context) {
    return this.#call(context, () => this.#storage.scanSubmissions(query, limit, cursor, context));
  }
  submissionByRequest(conversationId, requestId, context) {
    return this.#call(context, () => this.#storage.submissionByRequest(conversationId, requestId, context));
  }
  findDocument(address, at, context) {
    return this.#call(context, () => this.#storage.findDocument(address, at, context));
  }
  document(id, at, context) {
    return this.#call(context, () => this.#storage.document(id, at, context));
  }
  scanDocuments(query, limit, cursor, context) {
    return this.#call(context, () => this.#storage.scanDocuments(query, limit, cursor, context));
  }
  /**
   * Close the backend once every call underway has settled, so none outlives it or fails after `closed` settles. New
   * calls are refused from here on: a paged read must not start its next page while the backend closes.
   */
  async close(context) {
    this.#closing = true;
    await Promise.allSettled([...this.#underway]);
    return this.#storage.close(context);
  }
  /**
   * Run one backend call under the guard. `read` is a read's context; `commit()` and `mintId()` pass none, so nothing
   * exempts their errors: once a batch is admitted, whether it committed is unknown. A call still underway when another
   * fails the Session ends with `SessionFailed` too, whatever it returns: nothing it read or wrote is used.
   */
  async #call(read2, run2) {
    this.#assertHealthy();
    if (this.#closing)
      throw new Error("Session is closed");
    let result;
    const call = (async () => run2())();
    this.#underway.add(call);
    try {
      result = await call;
    } catch (error) {
      this.#assertHealthy();
      const exempt = read2 !== void 0 && (error instanceof StorageRequestError || read2.abortSignal?.aborted === true);
      if (!exempt)
        this.#latch.fail(error);
      throw error;
    } finally {
      this.#underway.delete(call);
    }
    this.#assertHealthy();
    return result;
  }
  #assertHealthy() {
    const failure = this.#latch.failure;
    if (failure !== void 0)
      throw new SessionFailed(failure.error);
  }
};

// node_modules/@earendil-works/pi-durable/dist/harness/parks.js
function isPark(returned) {
  return returned.kind !== void 0;
}
var BASE_PARKS = /* @__PURE__ */ Symbol("pi.tool.baseParks");
var RESULT_FIELDS = ["output", "structuredOutput", "isError", "details", "diagnostics", "usage", "control"];
function parkError(tool, park2, api) {
  const kind = park2.kind;
  if (kind !== "sleep" && kind !== "wait")
    return `a park's kind is sleep or wait, not ${String(kind)}`;
  const field = RESULT_FIELDS.find((name) => name in park2);
  if (field !== void 0)
    return `a park has no result field, but this one has ${field}`;
  if (composites.has(tool) && api[BASE_PARKS]?.has(park2) !== true) {
    return "a wrapper returned a park its base did not return";
  }
  return void 0;
}
var composites = /* @__PURE__ */ new WeakSet();
function wrapComposite(tool, wrap) {
  const base = composites.has(tool) ? tool : {
    ...tool,
    execute: async (args, api, context) => {
      const returned = await tool.execute(args, api, context);
      if (isPark(returned))
        api[BASE_PARKS]?.add(returned);
      return returned;
    }
  };
  const composite = wrap(base);
  composites.add(composite);
  return composite;
}

// node_modules/@earendil-works/pi-durable/dist/harness/agent.js
var DEFAULT_RETRY_POLICY = {
  enabled: true,
  maxRetries: 3,
  baseDelayMs: 2e3,
  maxAgentDelayMs: 6e4
};
var DEFAULT_COMPACTION_POLICY = {
  enabled: true,
  reserveTokens: 16384,
  keepRecentTokens: 2e4,
  backgroundTokens: 32768
};
var DEFAULT_PROGRESS_POLICY = {
  partialIntervalMs: 100,
  outputIntervalMs: 100,
  persistWithinMs: 1e3
};
var INSTRUCTIONS_KEY = "instructions";
var AgentDoc = defineDoc({
  kind: "pi.agent",
  version: 1,
  scope: "conversation",
  history: "rewindable",
  fork: "asOf",
  initial: () => ({}),
  checkpointWhen: () => true
});
var DEFAULT_CONTEXT_RETENTION_MS = 6e5;
var DEFAULT_RESTART_LIMIT = 5;
function restartLimit(limit) {
  return typeof limit === "number" && limit >= 1 ? Math.floor(limit) : DEFAULT_RESTART_LIMIT;
}
function resolveSettings(settings) {
  const extensions = settings?.extensions;
  return {
    ...extensions === void 0 ? {} : { extensions },
    stream: { ...settings?.stream },
    retry: { ...DEFAULT_RETRY_POLICY, ...settings?.retry },
    compaction: { ...DEFAULT_COMPACTION_POLICY, ...settings?.compaction },
    // Field by field, so an explicitly undefined interval keeps its default.
    progress: {
      partialIntervalMs: settings?.progress?.partialIntervalMs ?? DEFAULT_PROGRESS_POLICY.partialIntervalMs,
      outputIntervalMs: settings?.progress?.outputIntervalMs ?? DEFAULT_PROGRESS_POLICY.outputIntervalMs,
      persistWithinMs: persistWithin(settings?.progress?.persistWithinMs)
    },
    toolExecution: settings?.toolExecution ?? "parallel",
    steeringMode: settings?.steeringMode ?? "one-at-a-time",
    followUpMode: settings?.followUpMode ?? "one-at-a-time",
    contextRetentionMs: settings?.contextRetentionMs ?? DEFAULT_CONTEXT_RETENTION_MS,
    documentRetentionMs: documentRetention(settings?.documentRetentionMs),
    afterFailedRun: settings?.afterFailedRun ?? "keep",
    restartLimit: restartLimit(settings?.restartLimit)
  };
}
async function configure(tx, conversationId, change) {
  const state = await tx.doc(AgentDoc, conversationId);
  applyChange(state, change);
}
async function addTools(tx, conversationId, added) {
  const state = await tx.doc(AgentDoc, conversationId);
  const tools = state.tools;
  if (Array.isArray(tools)) {
    for (const name of added)
      if (!tools.includes(name))
        tools.push(name);
  } else if (tools?.remove.some((name) => added.includes(name))) {
    state.tools = { remove: tools.remove.filter((name) => !added.includes(name)) };
  }
  const modelTools = state.modelTools;
  if (Array.isArray(modelTools)) {
    for (const name of added)
      if (!modelTools.includes(name))
        modelTools.push(name);
    return;
  }
  const remove = (modelTools?.remove ?? []).filter((name) => !added.includes(name));
  const add = [...modelTools?.add ?? []];
  for (const name of added)
    if (!add.includes(name))
      add.push(name);
  state.modelTools = { ...remove.length === 0 ? {} : { remove }, add };
}
function applyChange(state, change) {
  const set = (key, value2) => {
    if (value2 === void 0)
      return;
    if (value2 === null)
      delete state[key];
    else
      state[key] = value2;
  };
  set("model", change.model === void 0 || change.model === null ? change.model : { ...change.model });
  set("thinkingLevel", change.thinkingLevel);
  const extensions = change.extensions;
  set("extensions", extensions === void 0 || extensions === null ? extensions : isList(extensions) ? names(extensions) : {
    ...extensions.add === void 0 ? {} : { add: names(extensions.add) },
    ...extensions.remove === void 0 ? {} : { remove: names(extensions.remove) }
  });
  const tools = change.tools;
  set("tools", tools === void 0 || tools === null ? tools : isList(tools) ? names(tools) : { remove: names(tools.remove) });
  const modelTools = change.modelTools;
  set("modelTools", modelTools === void 0 || modelTools === null ? modelTools : isList(modelTools) ? names(modelTools) : {
    ...modelTools.remove === void 0 ? {} : { remove: names(modelTools.remove) },
    ...modelTools.add === void 0 ? {} : { add: names(modelTools.add) }
  });
  set("instructions", change.instructions);
  set("cwd", change.cwd);
  const maxTurns = change.maxTurns;
  if (maxTurns !== void 0 && maxTurns !== null && !(Number.isSafeInteger(maxTurns) && maxTurns >= 1)) {
    throw new RangeError(`maxTurns must be an integer 1 or more, got ${String(maxTurns)}`);
  }
  set("maxTurns", maxTurns);
  const compaction = change.compaction;
  set("compaction", compaction === void 0 || compaction === null ? compaction : compactionSettings(compaction));
}
function compactionSettings(settings) {
  const { modelOverrides, ...policy } = settings;
  if (modelOverrides === void 0)
    return compactionFields(policy);
  const overrides = Object.entries(modelOverrides).map(([key, override]) => [key, compactionFields(override)]);
  return { ...compactionFields(policy), modelOverrides: Object.fromEntries(overrides) };
}
var TOKEN_FIELDS = ["reserveTokens", "keepRecentTokens", "backgroundTokens"];
function compactionFields(policy) {
  const fields = policy.enabled === void 0 ? {} : { enabled: policy.enabled };
  for (const key of TOKEN_FIELDS) {
    const value2 = policy[key];
    if (value2 === void 0)
      continue;
    if (!(Number.isSafeInteger(value2) && value2 >= 0)) {
      throw new RangeError(`compaction.${key} must be an integer 0 or more, got ${String(value2)}`);
    }
    fields[key] = value2;
  }
  return fields;
}
function isList(value2) {
  return Array.isArray(value2);
}
function names(items) {
  return items.map((item) => item.name);
}
async function createAgent(tx, conversation) {
  if (conversation.parent !== void 0)
    return;
  const agent = await tx.doc(AgentDoc, conversation.id);
  if (conversation.owner === void 0)
    return;
  const owner = await tx.doc(AgentDoc, conversation.owner.conversationId);
  Object.assign(agent, copyJson(owner));
}
function agentHooks(agent, taskName) {
  const handlers = [];
  for (const extension of agent.extensions) {
    for (const hook2 of extension.hooks ?? []) {
      if (hook2.task === taskName)
        handlers.push({ extension: extension.name, handlers: hook2.handlers });
    }
  }
  return handlers;
}
function sectionExtension(agent, key) {
  let found;
  for (const extension of agent.extensions) {
    const provides = extension.sections?.some((section2) => section2.key === key) === true;
    const wraps = extension.wraps?.some((wrap) => wrap.kind === "section" && wrap.section === key) === true;
    if (provides || wraps)
      found = extension.name;
  }
  return found;
}
function toolExtension(agent, name) {
  let found;
  for (const extension of agent.extensions) {
    const provides = extension.tools?.some((tool) => tool.name === name) === true;
    const wraps = extension.wraps?.some((wrap) => wrap.kind === "tool" && wrap.tool === name) === true;
    if (provides || wraps)
      found = extension.name;
  }
  return found;
}
function resolveAgent(state, snapshot, settings, report2) {
  const extensions = selectExtensions(state?.extensions, snapshot, settings);
  const composed = /* @__PURE__ */ new Map();
  for (const extension of extensions)
    for (const tool of extension.tools ?? [])
      composed.set(tool.name, tool);
  const sections = /* @__PURE__ */ new Map();
  for (const extension of extensions) {
    for (const section2 of extension.sections ?? [])
      sections.set(section2.key, section2);
  }
  for (const extension of extensions) {
    for (const wrap of extension.wraps ?? []) {
      const wrapReport = (error) => report2(error, extension.name);
      if (wrap.kind === "tool")
        applyWrap(composed, wrap.tool, (tool) => wrapComposite(tool, (base) => wrap.wrap(base)), (tool) => tool.name, wrapReport);
      else
        applyWrap(sections, wrap.section, (section2) => wrap.wrap(section2), (section2) => section2.key, wrapReport);
    }
  }
  const enabled = filterTools([...composed.values()], state?.tools);
  const callableBy = (caller) => (tool) => tool.callers === void 0 || tool.callers.includes(caller);
  const modelCallable = enabled.filter(callableBy("model"));
  const tools = offeredTools(modelCallable, state?.modelTools);
  const offered = new Set(tools);
  const deferred = modelCallable.filter((tool) => tool.deferred === true && !offered.has(tool));
  const callable = enabled.filter(callableBy("tools"));
  const instructions = state?.instructions;
  const agentSections = [...sections.values()];
  if (instructions !== void 0)
    agentSections.push({ key: INSTRUCTIONS_KEY, render: () => instructions });
  const agent = {
    ...state?.model === void 0 ? {} : { model: state.model },
    thinkingLevel: state?.thinkingLevel ?? "off",
    extensions,
    tools,
    callable,
    deferred,
    sections: agentSections,
    ...instructions === void 0 ? {} : { instructions },
    ...state?.cwd === void 0 ? {} : { cwd: state.cwd },
    ...state?.maxTurns === void 0 ? {} : { maxTurns: state.maxTurns },
    ...state?.compaction === void 0 ? {} : { compaction: state.compaction }
  };
  return agent;
}
function offeredTools(tools, filter) {
  if (Array.isArray(filter))
    return filterTools(tools, filter);
  const removed = new Set(filter?.remove ?? []);
  const kept = tools.filter((tool) => tool.deferred !== true && !removed.has(tool.name));
  const byName = new Map(tools.map((tool) => [tool.name, tool]));
  const loaded = [...new Set(filter?.add ?? [])].flatMap((name) => {
    const tool = byName.get(name);
    return tool?.deferred === true && !removed.has(name) ? [tool] : [];
  });
  return [...kept, ...loaded];
}
function filterTools(tools, filter) {
  if (filter === void 0)
    return tools;
  if (Array.isArray(filter)) {
    const byName = new Map(tools.map((tool) => [tool.name, tool]));
    return [...new Set(filter)].flatMap((name) => {
      const tool = byName.get(name);
      return tool === void 0 ? [] : [tool];
    });
  }
  const removed = new Set(filter.remove);
  return tools.filter((tool) => !removed.has(tool.name));
}
function selectExtensions(stored, snapshot, settings) {
  let selected;
  if (Array.isArray(stored))
    selected = stored;
  else {
    const base = settings.extensions?.map((extension) => extension.name) ?? snapshot.installed().map((e) => e.name);
    const edit = stored;
    const removed = new Set(edit?.remove ?? []);
    selected = [...base, ...edit?.add ?? []].filter((name) => !removed.has(name));
  }
  const extensions = [];
  for (const name of new Set(selected)) {
    const extension = snapshot.extension(name);
    if (extension !== void 0)
      extensions.push(extension);
  }
  return extensions;
}
function applyWrap(items, target, wrap, nameOf, report2) {
  const item = items.get(target);
  if (item === void 0)
    return;
  try {
    const wrapped = wrap(item);
    if (nameOf(wrapped) !== target)
      throw new Error(`Wrapper renamed ${target} to ${nameOf(wrapped)}`);
    items.set(target, wrapped);
  } catch (error) {
    items.delete(target);
    report2(error);
  }
}

// node_modules/@earendil-works/pi-ai/dist/utils/text.js
function contentText(content, separator = "\n") {
  if (typeof content === "string")
    return content;
  return content.filter((block) => block.type === "text").map((block) => block.text).join(separator);
}
function getSystemMessageText(message) {
  const parts = [contentText(message.content)];
  for (const text of Object.values(message.sections ?? {})) {
    if (text !== null)
      parts.push(text);
  }
  return parts.filter((part) => part.length > 0).join("\n\n");
}
function ownedSlice2(text, start, end = text.length) {
  return `${text.slice(start, end)} `.slice(0, -1);
}

// node_modules/@earendil-works/pi-ai/dist/utils/estimate.js
var CHARS_PER_TOKEN = 3.5;
var ESTIMATED_IMAGE_CHARS = 4800;
function calculateContextTokens(usage) {
  return usage.totalTokens || usage.input + usage.output + usage.cacheRead + usage.cacheWrite;
}
function safeJsonStringify(value2) {
  try {
    return JSON.stringify(value2) ?? "undefined";
  } catch {
    return "[unserializable]";
  }
}
function estimateTextAndImageContentChars(content) {
  if (typeof content === "string")
    return content.length;
  let chars = 0;
  for (const block of content)
    chars += block.type === "text" ? block.text.length : ESTIMATED_IMAGE_CHARS;
  return chars;
}
function estimateTextTokens(text) {
  return Math.ceil(text.length / CHARS_PER_TOKEN);
}
function estimateTextAndImageContentTokens(content) {
  return Math.ceil(estimateTextAndImageContentChars(content) / CHARS_PER_TOKEN);
}
function estimateMessageTokens(message) {
  let chars = 0;
  if (message.role === "system") {
    return estimateTextTokens(getSystemMessageText(message)) + estimateToolsTokens(message.toolsAdded) + estimateToolsTokens(message.toolsRemoved);
  }
  if (message.role === "user")
    return estimateTextAndImageContentTokens(message.content);
  if (message.role === "toolResult")
    return estimateTextAndImageContentTokens(message.content);
  for (const block of message.content) {
    if (block.type === "text") {
      chars += block.text.length;
    } else if (block.type === "thinking") {
      chars += block.thinking.length;
    } else {
      chars += block.name.length + safeJsonStringify(block.arguments).length;
    }
  }
  return Math.ceil(chars / CHARS_PER_TOKEN);
}
function estimateToolsTokens(tools) {
  if (!tools || tools.length === 0)
    return 0;
  return estimateTextTokens(safeJsonStringify(tools));
}

// node_modules/@earendil-works/pi-ai/dist/utils/retry.js
function buildProviderErrorPattern(patterns) {
  return new RegExp(patterns.join("|"), "i");
}
var NON_RETRYABLE_PROVIDER_LIMIT_ERROR_PATTERN = buildProviderErrorPattern([
  // OpenCode Go/free-tier limits returned as 429 JSON error types by OpenCode's
  // Zen API. These are subscription/account limits, not transient throttles.
  "GoUsageLimitError",
  "FreeUsageLimitError",
  // OpenCode Go subscription-limit text asks users to enable available-balance
  // usage after rolling/weekly/monthly limits are reached.
  "Monthly usage limit reached",
  "available balance",
  // Generic quota/budget/billing exhaustion. `insufficient_quota` is OpenAI's
  // quota/billing error code; the other strings cover common gateway wording.
  "insufficient_quota",
  "out of budget",
  "quota exceeded",
  "billing",
  // Sign in with ChatGPT: the subscription's shared usage limit, which resets
  // after hours rather than seconds.
  "subscription_sharing_usage_limit_exceeded",
  // Sign in with ChatGPT on a ChatGPT Business plan: a usage limit set by the
  // workspace admin. Only the admin can raise it.
  "subscription_sharing_workplace_individual_usage_limit_exceeded",
  // Zhipu/Z.ai (open.bigmodel.cn) error code 1308: the plan's usage limit is
  // reached, sent as HTTP 429. It resets after hours, not seconds (#11537).
  '"code"\\s*:\\s*"?1308(?![0-9])'
]);
var RETRYABLE_PROVIDER_ERROR_PATTERN = buildProviderErrorPattern([
  // Generic provider load, HTTP status, and server-side transient failures.
  "overloaded",
  "server_busy",
  "servers are currently busy",
  "currently experiencing high demand",
  "model is at capacity",
  // A request that waited too long in the provider's queue, e.g. sference's "waited 73.4s in
  // queue, reaching this model's admission ceiling of 60s; retry after the hinted delay".
  "admission ceiling",
  "rate.?limit",
  "too many requests",
  // OpenAI 429 `slow_down` (Codex) and Alibaba Qwen throttle wording (#12240, #2952).
  "rate increased too quickly",
  // Status codes must not be part of a longer word or number, e.g. a request id or byte count (#11057).
  // 520, 524 and 525 are Cloudflare's: an unknown error, a timeout, and a failed TLS
  // handshake between Cloudflare and the provider's origin, usually while it restarts.
  "(?<![a-z0-9])(?:429|500|502|503|504|520|524|525)(?![a-z0-9])",
  // Also matches "The service is temporarily unavailable" (#10965).
  "service.?(?:is.?)?(?:temporarily.?)?unavailable",
  // Gateway wording such as "The provider is temporarily unavailable. Retry shortly." (#12227).
  // "temporarily" is required: a plain "provider unavailable" is often a lasting routing error.
  "provider.?(?:is.?)?temporarily.?unavailable",
  "server.?error",
  "internal.?error",
  // Wrapper/provider text for transient upstream failures, including OpenRouter
  // "Provider returned error" responses (#2264) and gateway wording such as
  // "The upstream provider returned an error" (#10842).
  "provider.?returned.?(?:an.?)?error",
  // Anthropic's internal error, which it sends as HTTP 500 before streaming and as an event
  // without a status once the stream has started, e.g. {"type":"error","error":{"type":
  // "api_error","message":"Unable to complete this request right now. Please try again."}}.
  // Gateways that copy Anthropic's format use it for their own upstream failures as well.
  '"type"\\s*:\\s*"api_error"',
  "exceeded request buffer limit while retrying upstream",
  // Gateway failure relaying the upstream response stream, sent as an OpenAI
  // Responses `response.failed` event without an error code (#10920).
  "unable to forward upstream",
  // Other gateway upstream failures relayed as `response.failed` error codes (#10920).
  "upstream.?request.?failed",
  "upstream_stream_read_error",
  "stream was interrupted",
  "http/?2 stream failed",
  // Network, proxy, and fetch transport failures. This includes OpenAI Codex
  // raw-fetch failures such as "upstream connect", "connection refused", and
  // "reset before headers" (#733), plus OpenRouter connection drops (#3317).
  "network.?error",
  "connection.?error",
  "connection.?refused",
  "connection.?lost",
  // A gateway's mid-stream drop, e.g. "Connection closed." (#12064).
  "connection.?closed",
  "other side closed",
  "fetch failed",
  // node-fetch system errors, e.g. the Google ADC OAuth token refresh used by
  // google-vertex. The reason is often empty (#10996).
  "request to \\S+ failed, reason:",
  "getaddrinfo",
  // Bare Node socket error codes, e.g. "read ECONNRESET", "write EPIPE", or
  // "connect ETIMEDOUT 1.2.3.4:443" when a transport reports only the code (#12128).
  // The codes must not be part of a longer identifier.
  "(?<![a-z0-9_])(?:ECONNRESET|ECONNABORTED|ECONNREFUSED|ETIMEDOUT|EPIPE)(?![a-z0-9_])",
  "connection reset by peer",
  "ENOTFOUND",
  "EAI_AGAIN",
  "upstream.?connect",
  "reset before headers",
  "socket hang up",
  "socket connection was closed",
  "timed? out",
  "timeout",
  "terminated",
  // WebSocket transports can report close/error text instead of HTTP/fetch text.
  "websocket.?closed",
  "websocket.?error",
  // Codex 60-minute WebSocket lifetime limit, as code `websocket_connection_limit_reached` or as
  // text "Responses websocket connection limit reached". A retry opens a fresh connection (#12124).
  "websocket.?connection.?limit.?reached",
  // Premature stream endings from SDKs and transports. Anthropic can throw
  // "stream ended without ..." and "Anthropic stream ended before message_stop"
  // (#4433); Bedrock/Smithy can throw an HTTP/2 no-response error (#3594).
  "ended without",
  "stream ended before message_stop",
  "stream ended before a terminal response event",
  "http2 request did not get a response",
  // An OpenAI-compatible stream that ended with `finish_reason: "error"`, which OpenRouter
  // sends when its provider fails mid-stream; see `mapStopReason` in openai-completions.ts.
  "provider finish_reason: error",
  // Mistral's `finish_reason: "error"` for a transient server failure; see `mapChatStopReason`
  // in mistral-conversations.ts (#10487).
  "provider stopped with: error",
  // OpenRouter: "Provider returned an empty response", and its wrapper for a provider that
  // gave up, e.g. "Upstream error from Relace: The model stopped before completing the response."
  "returned an empty response",
  "stopped before completing the response",
  // Codex CLI mid-stream disconnect, relayed by proxies that wrap the Codex CLI,
  // e.g. "stream disconnected before completion: stream closed before response.completed" (#11057).
  "stream disconnected before completion",
  // Magpie gateway relaying a dropped upstream Anthropic stream, e.g.
  // "Claude Code's stream from Anthropic was cut short after the reply had begun" (#11879).
  "cut short after the reply had begun",
  // Gateway mid-stream failures relayed as SSE `event: error` frames without a
  // status code, e.g. "The provider ended the response before it was complete." (#12227).
  "ended the response before it was complete",
  "connection to the provider was reset",
  "reported a failure while generating the response",
  // Node ERR_HTTP2_STREAM_CANCEL: the HTTP/2 session died before the request was
  // sent, e.g. after the Bedrock SDK's 5-minute session timeout (#10379).
  "pending stream has been canceled",
  // Provider-requested retry delay cap failures should flow through the outer
  // retry policy so callers can surface/abort the backoff (#1123).
  "retry delay",
  // Explicit retry guidance emitted mid-stream by OpenAI Responses and Bedrock
  // stream exceptions (#6019).
  "you can retry your request",
  "try your request again",
  "please retry your request",
  // recursive: "Unable to process request. Repeat the request later."
  "repeat the request later",
  // gRPC based providers (e.g. NVIDIA NIM)
  "ResourceExhausted",
  // Sign in with ChatGPT: usage or user data temporarily unavailable. Usage
  // failures can arrive mid-stream without an HTTP 503 in the message.
  "subscription_sharing_usage_unavailable",
  "subscription_sharing_user_unavailable"
]);
var DEFAULT_MAX_AGENT_RETRY_DELAY_MS = 6e4;
function retryDelayMs(policy, attempt) {
  const delay = policy.baseDelayMs * 2 ** Math.max(0, attempt - 1);
  const safeDelay = Number.isSafeInteger(delay) ? delay : Number.MAX_SAFE_INTEGER;
  return Math.min(safeDelay, policy.maxAgentDelayMs ?? DEFAULT_MAX_AGENT_RETRY_DELAY_MS);
}
function isRetryableAssistantError(message) {
  if (message.stopReason !== "error" || !message.errorMessage)
    return false;
  const errorMessage2 = message.errorMessage;
  if (NON_RETRYABLE_PROVIDER_LIMIT_ERROR_PATTERN.test(errorMessage2))
    return false;
  return RETRYABLE_PROVIDER_ERROR_PATTERN.test(errorMessage2);
}

// node_modules/@earendil-works/pi-durable/dist/tasks.js
function defineTask(definition) {
  return { definition };
}

// node_modules/@earendil-works/pi-durable/dist/harness/context.js
var SCAN_PAGE_SIZE2 = 256;
var EXCLUDED_STOP_REASONS = /* @__PURE__ */ new Set(["aborted", "error", "deferred"]);
var MISSING_RESULT_TEXT = "Tool result unavailable: history ends before this call completed.";
async function captureContextBounds(session, storage, conversationId, context, at, visible = false) {
  let tail;
  if (at === void 0) {
    tail = await session.latestEntryId(conversationId, context);
    if (tail === void 0)
      return void 0;
  } else {
    if (!visible && await storage.entry(conversationId, at, context) === void 0) {
      throw new Error(`Entry ${at} is not visible from conversation ${conversationId}`);
    }
    tail = at;
  }
  return { head: await session.latestHeadMarker(conversationId, tail, context), tail };
}
async function readContextFrom(session, storage, conversationId, context, at, previous) {
  const visible = at !== void 0 && previous !== void 0 && rangeEntry(previous, at) !== void 0;
  const bounds = await session.readOnLine((line) => captureContextBounds(session, line, conversationId, context, at, visible));
  if (bounds === void 0)
    return { view: emptyView(), range: void 0 };
  freezeJson(bounds.head);
  const current = at === void 0;
  let range;
  if (previous === void 0 || previous.bounds.head?.id !== bounds.head?.id) {
    const entries2 = freezeJson(await scanRange(storage, conversationId, rangeQuery(bounds), context));
    range = deriveRange(bounds, entries2, current);
  } else if (bounds.tail === previous.bounds.tail) {
    range = previous;
  } else if (bounds.tail < previous.bounds.tail) {
    range = deriveRange(bounds, previous.entries.filter((entry2) => entry2.id <= bounds.tail), false);
  } else {
    const minEntryId = idFromNumber(previous.bounds.tail + 1);
    const added = await scanRange(storage, conversationId, { minEntryId, maxEntryId: bounds.tail }, context);
    range = extendRange(previous, bounds, freezeJson(added), current);
  }
  if (range.current && session.knownLatestEntryId(conversationId) !== range.bounds.tail) {
    range = { ...range, current: false };
  }
  const { view: view2 } = range;
  return {
    view: {
      ...view2,
      entries: [...view2.entries],
      contributions: [...view2.contributions],
      messages: [...view2.messages]
    },
    range
  };
}
async function readContext(session, storage, conversationId, context, at) {
  const bounds = await session.readOnLine((line) => captureContextBounds(session, line, conversationId, context, at));
  return deriveContext(storage, conversationId, bounds, context);
}
async function deriveContext(storage, conversationId, bounds, context) {
  if (bounds === void 0)
    return emptyView();
  return deriveRange(bounds, await scanRange(storage, conversationId, rangeQuery(bounds), context), false).view;
}
function emptyView() {
  return { head: void 0, entries: [], contributions: [], messages: [] };
}
function rangeEntry(range, id) {
  const entries2 = range.entries;
  let low = 0;
  let high = entries2.length - 1;
  while (low <= high) {
    const middle = low + high >>> 1;
    const entry2 = entries2[middle];
    if (entry2.id === id)
      return entry2;
    if (entry2.id < id)
      low = middle + 1;
    else
      high = middle - 1;
  }
  return void 0;
}
function advanceRange(range, appended) {
  if (!range.current || appended.length === 0)
    return range;
  const added = freezeJson(appended);
  let head = range.bounds.head;
  for (const entry2 of added)
    if (entry2.head !== void 0)
      head = entry2;
  const bounds = { head, tail: added.at(-1).id };
  if (head?.id === range.bounds.head?.id)
    return extendRange(range, bounds, added, true);
  const start = head.head;
  if (range.bounds.head !== void 0 && start < range.bounds.head.head)
    return void 0;
  const entries2 = [...range.entries, ...added].filter((entry2) => entry2.id >= start);
  return deriveRange(bounds, entries2, true);
}
function deriveRange(bounds, entries2, current) {
  const edits = /* @__PURE__ */ new Map();
  for (const entry2 of entries2)
    for (const edit of entry2.edits ?? [])
      edits.set(edit.target, edit);
  const active = selectActive(bounds.head, entries2);
  const contributions = active.map((entry2) => contribute(entry2, edits.get(entry2.id)));
  const { settled: settled2, open } = settle([], contributions.flat());
  const baseline = findBaseline(bounds.head, active);
  const messages = leadWithSystem([...settled2, ...orderToolResults(open)], baseline);
  const view2 = { head: bounds.head, entries: active, contributions, messages };
  return { bounds, entries: entries2, view: view2, edited: new Set(edits.keys()), settled: settled2, open, baseline, current };
}
function extendRange(previous, bounds, added, current) {
  const entries2 = [...previous.entries, ...added];
  if (added.some((entry2) => entry2.edits !== void 0 || entry2.head !== void 0 || previous.edited.has(entry2.id))) {
    return deriveRange(bounds, entries2, current);
  }
  const contributions = added.map((entry2) => contribute(entry2, void 0));
  const { settled: settled2, open } = settle(previous.settled, [...previous.open, ...contributions.flat()]);
  const baseline = previous.baseline !== void 0 ? previous.baseline : findBaseline(bounds.head, added);
  const view2 = {
    head: bounds.head,
    entries: [...previous.view.entries, ...added],
    contributions: [...previous.view.contributions, ...contributions],
    messages: leadWithSystem([...settled2, ...orderToolResults(open)], baseline)
  };
  return { bounds, entries: entries2, view: view2, edited: previous.edited, settled: settled2, open, baseline, current };
}
function findBaseline(head, entries2) {
  for (const entry2 of entries2) {
    if (head !== void 0 && entry2.id <= head.id)
      continue;
    if (SystemEntry.is(entry2))
      return entry2.model?.find((message) => message.role === "system") ?? null;
    if (head === void 0 && carriesSystemMessage(entry2))
      return null;
  }
  return void 0;
}
function carriesSystemMessage(entry2) {
  const isSystem = (message) => message.role === "system";
  return (entry2.model?.some(isSystem) ?? false) || (entry2.edits?.some((edit) => edit.action === "replace" && edit.messages.some(isSystem)) ?? false);
}
function leadWithSystem(messages, baseline) {
  const index = messages.findIndex((message) => message.role === "system");
  if (index <= 0)
    return messages;
  const system = messages[index];
  if (system !== baseline && messages.slice(0, index).some((message) => message.role !== "user")) {
    return messages;
  }
  return [system, ...messages.slice(0, index), ...messages.slice(index + 1)];
}
function contribute(entry2, edit) {
  if (edit?.action === "omit")
    return Object.freeze([]);
  const contributed = edit?.action === "replace" ? edit.messages : entry2.model ?? [];
  return Object.freeze(contributed.filter((message) => message.role !== "assistant" || !EXCLUDED_STOP_REASONS.has(message.stopReason)));
}
var deeplyFrozen = /* @__PURE__ */ new WeakSet();
function freezeJson(value2) {
  if (value2 === null || typeof value2 !== "object" || deeplyFrozen.has(value2))
    return value2;
  for (const child of Object.values(value2))
    freezeJson(child);
  Object.freeze(value2);
  deeplyFrozen.add(value2);
  return value2;
}
function settle(settled2, open) {
  const last = open.findLastIndex((message) => message.role === "assistant");
  if (last <= 0)
    return { settled: settled2, open };
  return { settled: [...settled2, ...orderToolResults(open.slice(0, last))], open: open.slice(last) };
}
function rangeQuery(bounds) {
  const head = bounds.head;
  return head === void 0 ? { maxEntryId: bounds.tail } : { minEntryId: head.head, maxEntryId: bounds.tail };
}
async function scanRange(storage, conversationId, range, context) {
  const entries2 = [];
  let cursor;
  do {
    const page3 = await storage.scanEntries({ conversationId, ...range }, SCAN_PAGE_SIZE2, cursor, context);
    entries2.push(...page3.items);
    cursor = page3.next;
  } while (cursor !== void 0);
  return entries2.reverse();
}
function selectActive(head, range) {
  return head === void 0 ? range : [head, ...range.filter((entry2) => entry2.head === void 0)];
}
function orderToolResults(messages) {
  const ordered = [];
  for (let index = 0; index < messages.length; index++) {
    const message = messages[index];
    if (message.role === "toolResult")
      continue;
    ordered.push(message);
    if (message.role !== "assistant")
      continue;
    const calls = message.content.filter((content) => content.type === "toolCall");
    if (calls.length === 0)
      continue;
    const results = /* @__PURE__ */ new Map();
    for (let next = index + 1; next < messages.length && messages[next].role !== "assistant"; next++) {
      const candidate = messages[next];
      if (candidate.role === "toolResult" && !results.has(candidate.toolCallId)) {
        results.set(candidate.toolCallId, next);
      }
    }
    for (const call of calls) {
      const resultIndex = results.get(call.id);
      ordered.push(resultIndex === void 0 ? missingResult(call, message.timestamp) : messages[resultIndex]);
    }
  }
  return ordered;
}
function missingResult(call, timestamp) {
  return freezeJson({
    role: "toolResult",
    toolCallId: call.id,
    toolName: call.name,
    content: [{ type: "text", text: MISSING_RESULT_TEXT }],
    isError: true,
    details: { reason: "missing_result" },
    timestamp
  });
}

// node_modules/@earendil-works/pi-ai/dist/utils/overflow.js
var OVERFLOW_PATTERNS = [
  /prompt (?:is )?too long/i,
  // Anthropic and z.ai token overflow
  /prompt exceeds max length/i,
  // z.ai CN endpoint token overflow
  /(?<![a-z0-9_])request_too_large(?![a-z0-9_])/i,
  // Anthropic request byte-size error code, not a longer identifier
  /input is too long for requested model/i,
  // Amazon Bedrock
  /exceeds the context window/i,
  // OpenAI (Completions & Responses API)
  /exceeds (?:the )?(?:model'?s )?maximum context length(?: of [\d,]+ tokens?|\s*\([\d,]+\))/i,
  // OpenAI-compatible proxies (LiteLLM)
  /context window exceeded/i,
  // LiteLLM pre-call check (ContextWindowExceededError)
  /input token count.*exceeds the maximum/i,
  // Google (Gemini)
  /maximum prompt length is \d+/i,
  // xAI (Grok)
  /reduce the length of the messages/i,
  // Groq
  /maximum context length is \d+ tokens/i,
  // OpenRouter (most backends)
  /exceeds (?:the )?maximum allowed input length of [\d,]+ tokens?/i,
  // OpenRouter/Poolside
  /input \(\d+ tokens\) is longer than the model'?s context length \(\d+ tokens\)/i,
  // Together AI
  /exceeds the limit of \d+/i,
  // GitHub Copilot
  /exceeds the available context size/i,
  // llama.cpp server
  /greater than the context length/i,
  // LM Studio
  /context window exceeds limit/i,
  // MiniMax
  /exceeded model token limit/i,
  // Kimi For Coding
  /too large for model with \d+ maximum context length/i,
  // Mistral
  /prompt has [\d,]+ tokens?, but the configured context size is [\d,]+ tokens?/i,
  // DS4 server
  /model_context_window_exceeded/i,
  // z.ai non-standard finish_reason surfaced as error text
  /prompt too long; exceeded (?:max )?context length/i,
  // Ollama explicit overflow error
  /range of input length should be/i,
  // DashScope / Qwen Token Plan
  /context[_ ]length[_ ]exceeded/i,
  // Generic fallback
  /too many tokens/i,
  // Generic fallback
  /token limit exceeded/i,
  // Generic fallback
  // HTTP 413 means request-size overflow regardless of provider or body text.
  // Match raw SDK errors and formatProviderError's prefix, not a status mentioned in the body.
  /^(?:[\w -]+ API error \(413\):|413(?:\s|:|$))/i
];
var CEREBRAS_BODYLESS_OVERFLOW_PATTERN = /^4(?:00|13)\s*(?:status code)?\s*\(no body\)/i;
var NON_OVERFLOW_PATTERNS = [
  /^(Throttling error|Service unavailable):/i,
  // AWS Bedrock non-overflow errors (human-readable prefixes from formatBedrockError)
  /rate limit/i,
  // Generic rate limiting
  /too many requests/i
  // Generic HTTP 429 style
];
function isContextOverflow(message, contextWindow) {
  if (message.stopReason === "error" && message.errorMessage) {
    const isNonOverflow = NON_OVERFLOW_PATTERNS.some((p) => p.test(message.errorMessage));
    if (!isNonOverflow) {
      if (OVERFLOW_PATTERNS.some((p) => p.test(message.errorMessage))) {
        return true;
      }
      if (message.provider === "cerebras" && CEREBRAS_BODYLESS_OVERFLOW_PATTERN.test(message.errorMessage)) {
        return true;
      }
    }
  }
  if (contextWindow && message.stopReason === "stop") {
    const inputTokens = message.usage.input + message.usage.cacheRead;
    if (inputTokens > contextWindow) {
      return true;
    }
  }
  if (contextWindow && message.stopReason === "length" && message.usage.output === 0) {
    const inputTokens = message.usage.input + message.usage.cacheRead;
    if (inputTokens >= contextWindow * 0.99) {
      return true;
    }
  }
  return false;
}

// node_modules/@earendil-works/pi-ai/dist/utils/transcript.js
function createInitialSystemMessage(systemPrompt, tools) {
  const hasSystemPrompt = systemPrompt !== void 0 && systemPrompt.length > 0;
  const hasTools = tools !== void 0 && tools.length > 0;
  if (!hasSystemPrompt && !hasTools)
    return void 0;
  return {
    role: "system",
    content: systemPrompt ?? "",
    ...hasTools ? { toolsAdded: tools } : {},
    timestamp: 0
  };
}
function normalizeContext(context) {
  const initialMessage = createInitialSystemMessage(context.systemPrompt, context.tools);
  const messages = initialMessage ? [initialMessage, ...context.messages] : context.messages;
  return { messages };
}
function isSystemMessage(message) {
  return message.role === "system";
}
function getCurrentTools(messages) {
  const tools = /* @__PURE__ */ new Map();
  for (const message of messages) {
    if (!isSystemMessage(message))
      continue;
    for (const tool of message.toolsRemoved ?? [])
      tools.delete(tool.name);
    for (const tool of message.toolsAdded ?? [])
      tools.set(tool.name, tool);
  }
  return [...tools.values()];
}
function getCurrentSystemMessage(messages) {
  const content = [];
  const sections = /* @__PURE__ */ new Map();
  let timestamp;
  for (const message of messages) {
    if (!isSystemMessage(message))
      continue;
    timestamp ??= message.timestamp;
    const text = contentText(message.content);
    if (text.length > 0)
      content.push(text);
    for (const [name, value2] of Object.entries(message.sections ?? {})) {
      if (value2 === null)
        sections.delete(name);
      else
        sections.set(name, value2);
    }
  }
  const tools = getCurrentTools(messages);
  if (timestamp === void 0 && tools.length === 0)
    return void 0;
  return {
    role: "system",
    content: content.join("\n\n"),
    ...sections.size > 0 ? { sections: Object.fromEntries(sections) } : {},
    ...tools.length > 0 ? { toolsAdded: tools } : {},
    timestamp: timestamp ?? 0
  };
}
function toToolDeclaration(tool) {
  return {
    name: tool.name,
    description: tool.description,
    parameters: JSON.parse(JSON.stringify(tool.parameters)),
    ...tool.constrainedSampling === void 0 ? {} : { constrainedSampling: tool.constrainedSampling }
  };
}
function declarationsEqual(left, right) {
  return JSON.stringify(toToolDeclaration(left)) === JSON.stringify(toToolDeclaration(right));
}

// node_modules/@earendil-works/pi-durable/dist/harness/inbox.js
var InboxDoc = defineDoc({
  kind: "pi.inbox",
  version: 1,
  scope: "conversation",
  history: "latest",
  fork: "initial",
  initial: () => ({ items: [] }),
  checkpointWhen: (value2) => value2.items.length === 0
});
async function prepareBoundary(tx, conversationId, modes) {
  const head = (await tx.latestHeadMarker(conversationId))?.head;
  const inbox = await tx.doc(InboxDoc, conversationId);
  return {
    conversationId,
    inbox,
    steeringMode: modes.steeringMode,
    followUpMode: modes.followUpMode,
    head
  };
}
async function applyBoundary(tx, boundary, at, now) {
  const { conversationId, inbox } = boundary;
  const items = inbox.items;
  const reset = hasQueuedReset(items);
  const final = at === "final" || reset;
  const pick = (mode, queueMode) => {
    const indexes = items.flatMap((item, index) => item.mode === mode ? [index] : []);
    return queueMode === "all" ? indexes : indexes.slice(0, 1);
  };
  const writes = items.flatMap((item, index) => item.mode === "write" ? [index] : []);
  const users = [...pick("steer", boundary.steeringMode), ...final ? pick("followUp", boundary.followUpMode) : []];
  users.sort((a, b) => a - b);
  let first;
  for (const index of writes) {
    const item = items[index];
    const draft = item.entry;
    if (isStale(boundary, draft)) {
      tx.settleSubmission(item.id, { status: "unanswered", reason: "stale" });
      continue;
    }
    const entry2 = await tx.appendEntry(conversationId, draft);
    if (draft.head !== void 0)
      boundary.head = draft.head === "self" ? entry2.id : draft.head;
    tx.placeSubmission(item.id, entry2.id);
    first ??= entry2.id;
  }
  const placed = [];
  for (const index of users) {
    const item = items[index];
    const entry2 = await appendInput(tx, conversationId, item.content, item.entry, now);
    tx.placeSubmission(item.id, entry2.id);
    placed.push(item.id);
    first ??= entry2.id;
  }
  const removed = [...writes, ...users].sort((a, b) => b - a);
  for (const index of removed)
    items.splice(index, 1);
  return { users: placed, first, reset };
}
function appendInput(tx, conversationId, content, entry2, now) {
  const message = { role: "user", content, timestamp: now };
  if (entry2 === void 0)
    return tx.appendEntry(UserEntry, conversationId, { model: [message] });
  return tx.appendEntry(conversationId, { ...pickInputEntry(entry2), model: [message] });
}
function pickInputEntry({ kind, data }) {
  const picked = data === void 0 ? { kind } : { kind, data };
  return copyJson(picked, { omitUndefinedProperties: true });
}
function isDisplayOnly(entry2) {
  return entry2.model === void 0 && entry2.head === void 0 && entry2.edits === void 0;
}
function hasQueuedReset(items) {
  return items.some((item) => item.mode === "write" && item.entry.head === "self");
}
function isStale(boundary, entry2) {
  return typeof entry2.head === "number" && boundary.head !== void 0 && entry2.head < boundary.head;
}
async function removeInboxItem(tx, conversationId, id) {
  const items = (await tx.doc(InboxDoc, conversationId)).items;
  const index = items.findIndex((item) => item.id === id);
  if (index >= 0)
    items.splice(index, 1);
}
function withdrawAbortedInputs(tx, conversationId) {
  return withdrawInputs(tx, conversationId, "aborted", (item) => item.onAbort !== "keep");
}
function withdrawQueuedInputs(tx, conversationId, reason) {
  return withdrawInputs(tx, conversationId, reason, () => true);
}
async function withdrawInputs(tx, conversationId, reason, withdraws) {
  const items = (await tx.doc(InboxDoc, conversationId)).items;
  for (let index = items.length - 1; index >= 0; index--) {
    const item = items[index];
    if (item.mode === "write" || !withdraws(item))
      continue;
    tx.settleSubmission(item.id, { status: "unanswered", reason });
    items.splice(index, 1);
  }
}

// node_modules/@earendil-works/pi-ai/dist/utils/streaming-json.js
var MAX_REPORTED_DEPTH = 32;
var ROOT_SLOT = { kind: "root" };
var CREDIT_PER_APPEND = 256;
var CREDIT_PER_CHARACTER = 8;
var MAX_PENDING_SCALAR_LENGTH = 64;
var NUMBER = /^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?$/;
var NUMBER_WITHOUT_EXPONENT_DIGITS = /^(-?(?:0|[1-9]\d*)(?:\.\d+)?)[eE][+-]?$/;
var LITERALS = [
  ["true", true],
  ["false", false],
  ["null", null]
];
var QUOTE = 34;
var BACKSLASH = 92;
var StreamingJsonParser = class {
  #root = void 0;
  #done = false;
  #stack = [];
  #string = void 0;
  #scalar = "";
  #scalarSlot = void 0;
  /** Sum of `size + 1` over the open path: what a fresh snapshot copies. */
  #pathCost = 0;
  #credit = 0;
  #dirty = false;
  #snapshot = void 0;
  /** Changes of the piece being read. */
  #changes = [];
  /**
   * Read the next piece of text; returns the changes it made, in order. Costs time linear in `text.length`.
   */
  append(text) {
    this.#credit += CREDIT_PER_APPEND + CREDIT_PER_CHARACTER * text.length;
    this.#changes = [];
    if (this.#string !== void 0)
      this.#string.change = void 0;
    let index = 0;
    while (index < text.length && !this.#done) {
      const open = this.#string;
      if (open !== void 0)
        index = this.#readString(open, text, index);
      else if (this.#scalar !== "")
        index = this.#readScalar(text, index);
      else
        this.#structural(text[index++]);
    }
    return this.#changes;
  }
  /**
   * The value of the text read so far: `undefined` before a value starts, otherwise a plain JSON value that never
   * changes afterwards. Returns the previous snapshot while the text read since did not change the value, or while a
   * fresh copy of the open path is not yet paid for (see the module comment).
   */
  snapshot() {
    if (!this.#dirty)
      return this.#snapshot;
    const pending = this.#pendingScalar();
    const cost = this.#pathCost + (pending === void 0 ? 0 : 1);
    if (cost > this.#credit)
      return this.#snapshot;
    this.#credit -= cost;
    this.#dirty = false;
    this.#snapshot = this.#copyOpenPath(pending);
    return this.#snapshot;
  }
  /** Read string characters from `start` until the string ends or the text does; returns the next index. */
  #readString(open, text, start) {
    let runStart = start;
    for (let index = start; index < text.length; index++) {
      const code = text.charCodeAt(index);
      if (open.escape !== "") {
        if (this.#continueEscape(open, text[index])) {
          runStart = index + 1;
          continue;
        }
        runStart = index;
      }
      if (code === QUOTE) {
        if (index > runStart)
          this.#appendString(open, text.slice(runStart, index));
        this.#endString(open);
        return index + 1;
      }
      if (code === BACKSLASH) {
        if (index > runStart)
          this.#appendString(open, text.slice(runStart, index));
        open.escape = "\\";
        runStart = index + 1;
      }
    }
    if (text.length > runStart)
      this.#appendString(open, text.slice(runStart));
    return text.length;
  }
  /** Read number or literal characters from `start` up to the next delimiter; returns the delimiter's index. */
  #readScalar(text, start) {
    let end = start;
    while (end < text.length && !isDelimiter(text[end]))
      end++;
    if (end > start) {
      this.#scalar += text.slice(start, end);
      if (this.#scalarSlot !== void 0)
        this.#dirty = true;
    }
    if (end < text.length)
      this.#endScalar();
    return end;
  }
  /** Handle one character outside strings. */
  #structural(char) {
    switch (char) {
      case " ":
      case "	":
      case "\n":
      case "\r":
        return;
      case '"':
        this.#startString();
        return;
      case "{":
      case "[":
        this.#openContainer(char === "{" ? {} : []);
        return;
      case "}":
      case "]":
        this.#closeContainer();
        return;
      case ":": {
        const frame = this.#stack.at(-1);
        if (frame !== void 0 && !Array.isArray(frame.container) && frame.phase === "colon")
          frame.phase = "value";
        return;
      }
      case ",": {
        const frame = this.#stack.at(-1);
        if (frame !== void 0)
          frame.phase = Array.isArray(frame.container) ? "value" : "key";
        return;
      }
      default:
        this.#scalar = char;
        this.#scalarSlot = this.#valueSlot();
        if (this.#scalarSlot !== void 0)
          this.#dirty = true;
    }
  }
  /** Where a value starting now goes, or `undefined` when this position takes no value. */
  #valueSlot() {
    const frame = this.#stack.at(-1);
    if (frame === void 0)
      return this.#root === void 0 ? ROOT_SLOT : void 0;
    if (Array.isArray(frame.container))
      return { kind: "element", index: frame.container.length };
    if ((frame.phase === "value" || frame.phase === "colon") && frame.key !== void 0) {
      return { kind: "member", key: frame.key };
    }
    return void 0;
  }
  #startString() {
    const frame = this.#stack.at(-1);
    if (frame !== void 0 && !Array.isArray(frame.container) && (frame.phase === "key" || frame.phase === "comma")) {
      this.#string = { target: "key", slot: void 0, text: "", escape: "", path: void 0, change: void 0 };
      return;
    }
    const slot = this.#valueSlot();
    const path = this.#reportedPath(slot);
    this.#string = { target: "value", slot, text: "", escape: "", path, change: void 0 };
    this.#place(slot, "");
    if (path !== void 0)
      this.#string.change = this.#report({ kind: "set", path, value: "" });
  }
  /** The path of a value at `slot` in the innermost open container, when its changes are reported. */
  #reportedPath(slot) {
    if (slot === void 0)
      return void 0;
    if (slot.kind === "root")
      return [];
    const frame = this.#stack.at(-1);
    if (!frame.reportsInside)
      return void 0;
    return [...frame.path, slot.kind === "member" ? slot.key : slot.index];
  }
  #report(change) {
    this.#changes.push(change);
    return change;
  }
  /** Continue an escape with `char`; returns false when `char` is not part of it and must be read normally. */
  #continueEscape(open, char) {
    if (open.escape === "\\") {
      const decoded = SIMPLE_ESCAPES[char];
      if (decoded !== void 0) {
        open.escape = "";
        this.#appendString(open, decoded);
        return true;
      }
      if (char === "u") {
        open.escape = "\\u";
        return true;
      }
      open.escape = "";
      this.#appendString(open, "\\");
      return false;
    }
    if (isHexDigit(char)) {
      open.escape += char;
      if (open.escape.length < 6)
        return true;
      const decoded = String.fromCharCode(Number.parseInt(open.escape.slice(2), 16));
      open.escape = "";
      this.#appendString(open, decoded);
      return true;
    }
    const literal = open.escape;
    open.escape = "";
    this.#appendString(open, literal);
    return false;
  }
  #appendString(open, text) {
    open.text += text;
    if (open.target !== "value")
      return;
    this.#place(open.slot, open.text);
    if (open.path === void 0)
      return;
    const change = open.change;
    if (change !== void 0 && this.#changes.at(-1) === change) {
      if (change.kind === "set")
        change.value = change.value + text;
      else
        change.text += text;
      return;
    }
    open.change = this.#report({ kind: "append", path: open.path, text });
  }
  #endString(open) {
    this.#string = void 0;
    const frame = this.#stack.at(-1);
    if (open.target === "key") {
      if (frame === void 0)
        return;
      frame.key = open.text;
      frame.phase = "colon";
      return;
    }
    this.#valueEnded(frame);
  }
  #endScalar() {
    const token = this.#scalar;
    const slot = this.#scalarSlot;
    this.#scalar = "";
    this.#scalarSlot = void 0;
    const value2 = scalarValue(token);
    if (value2 !== void 0) {
      this.#place(slot, value2);
      const path = this.#reportedPath(slot);
      if (path !== void 0)
        this.#report({ kind: "set", path, value: value2 });
    }
    this.#valueEnded(this.#stack.at(-1));
  }
  /** The value of the unterminated scalar at the end of the text, if it shows. */
  #pendingScalar() {
    const slot = this.#scalarSlot;
    const token = this.#scalar;
    if (slot === void 0 || token === "" || token.length > MAX_PENDING_SCALAR_LENGTH)
      return void 0;
    const value2 = pendingScalarValue(token);
    return value2 === void 0 ? void 0 : { slot, value: value2 };
  }
  #openContainer(container) {
    const slot = this.#valueSlot();
    const path = this.#reportedPath(slot);
    this.#place(slot, container);
    this.#stack.push({
      container,
      slot,
      path,
      reportsInside: path !== void 0 && path.length < MAX_REPORTED_DEPTH,
      size: 0,
      key: void 0,
      phase: Array.isArray(container) ? "value" : "key"
    });
    this.#pathCost += 1;
    this.#dirty = true;
    if (path !== void 0)
      this.#report({ kind: "set", path, value: Array.isArray(container) ? [] : {} });
  }
  #closeContainer() {
    const frame = this.#stack.pop();
    if (frame === void 0)
      return;
    this.#pathCost -= frame.size + 1;
    this.#dirty = true;
    if (frame.path !== void 0 && !frame.reportsInside) {
      this.#report({ kind: "set", path: frame.path, value: frame.container });
    }
    this.#valueEnded(this.#stack.at(-1));
  }
  /** A value in `frame`, or the root value when there is no frame, has ended. */
  #valueEnded(frame) {
    if (frame === void 0) {
      if (this.#root !== void 0)
        this.#done = true;
      return;
    }
    frame.phase = "comma";
  }
  /** Set the value at `slot` in the open path; nothing for a value in an invalid position. */
  #place(slot, value2) {
    if (slot === void 0)
      return;
    this.#dirty = true;
    if (slot.kind === "root") {
      this.#root = value2;
      return;
    }
    const frame = this.#stack.at(-1);
    if (slot.kind === "element") {
      const elements = frame.container;
      if (slot.index === elements.length) {
        frame.size++;
        this.#pathCost++;
      }
      elements[slot.index] = value2;
      return;
    }
    const members = frame.container;
    if (!Object.hasOwn(members, slot.key)) {
      frame.size++;
      this.#pathCost++;
    }
    setMember(members, slot.key, value2);
  }
  /** A fresh snapshot: copies of the open containers, innermost first, each holding the copy of its open child. */
  #copyOpenPath(pending) {
    if (this.#stack.length === 0)
      return pending?.slot.kind === "root" ? pending.value : this.#root;
    let child;
    let childSlot;
    for (let depth = this.#stack.length - 1; depth >= 0; depth--) {
      const frame = this.#stack[depth];
      const copy2 = Array.isArray(frame.container) ? frame.container.slice() : { ...frame.container };
      if (depth === this.#stack.length - 1 && pending !== void 0)
        setSlot(copy2, pending.slot, pending.value);
      if (child !== void 0 && childSlot !== void 0)
        setSlot(copy2, childSlot, child);
      child = copy2;
      childSlot = frame.slot;
    }
    return childSlot?.kind === "root" ? child : this.#root;
  }
};
var SIMPLE_ESCAPES = {
  '"': '"',
  "\\": "\\",
  "/": "/",
  b: "\b",
  f: "\f",
  n: "\n",
  r: "\r",
  t: "	"
};
function isDelimiter(char) {
  return char === " " || char === "	" || char === "\n" || char === "\r" || char === "," || char === ":" || char === "{" || char === "}" || char === "[" || char === "]" || char === '"';
}
function isHexDigit(char) {
  return char >= "0" && char <= "9" || char >= "a" && char <= "f" || char >= "A" && char <= "F";
}
function scalarValue(token) {
  for (const [literal, value2] of LITERALS)
    if (token === literal)
      return value2;
  return NUMBER.test(token) ? Number(token) : void 0;
}
function pendingScalarValue(token) {
  for (const [literal, value2] of LITERALS)
    if (literal.startsWith(token))
      return value2;
  if (NUMBER.test(token))
    return Number(token);
  const mantissa = NUMBER_WITHOUT_EXPONENT_DIGITS.exec(token);
  return mantissa === null ? void 0 : Number(mantissa[1]);
}
function setSlot(container, slot, value2) {
  if (slot.kind === "element")
    container[slot.index] = value2;
  else if (slot.kind === "member")
    setMember(container, slot.key, value2);
}
function setMember(members, key, value2) {
  if (key === "__proto__") {
    Object.defineProperty(members, key, { value: value2, writable: true, enumerable: true, configurable: true });
  } else {
    members[key] = value2;
  }
}

// node_modules/@earendil-works/pi-durable/dist/harness/json.js
function assignJson(target, key, value2, plan) {
  if (plan?.kind === "keep")
    return;
  const slots = target;
  const current = key === "__proto__" && !Object.hasOwn(slots, key) ? void 0 : slots[key];
  const fields = plan?.kind === "fields" ? plan.fields : void 0;
  if (isRecord(current) && isRecord(value2)) {
    for (const name of Object.keys(current))
      if (!Object.hasOwn(value2, name))
        delete current[name];
    for (const [name, child] of Object.entries(value2))
      assignJson(current, name, child, fields?.get(name));
    return;
  }
  if (Array.isArray(current) && Array.isArray(value2) && current.length <= value2.length) {
    const items = current;
    for (let index = 0; index < value2.length; index++) {
      if (index < items.length)
        assignJson(items, index, value2[index], fields?.get(index));
      else
        items.push(value2[index]);
    }
    return;
  }
  if (plan?.kind === "append" && typeof current === "string" && typeof value2 === "string" && !Array.isArray(target) && current.length + plan.text.length === value2.length) {
    appendText(target, String(key), plan.text);
    return;
  }
  if (current !== value2)
    slots[key] = value2;
}
function isRecord(value2) {
  return typeof value2 === "object" && value2 !== null && !Array.isArray(value2);
}

// node_modules/@earendil-works/pi-durable/dist/harness/partial-changes.js
var PartialChanges = class {
  #text = /* @__PURE__ */ new Map();
  #toolCalls = /* @__PURE__ */ new Map();
  /** Record what `event` changed. */
  observe(event) {
    switch (event.type) {
      case "text_delta":
      case "thinking_delta": {
        const field = event.type === "text_delta" ? "text" : "thinking";
        const pending = this.#text.get(event.contentIndex);
        if (pending?.field === field)
          pending.text += event.delta;
        else
          this.#text.set(event.contentIndex, { field, text: event.delta });
        return;
      }
      case "toolcall_start":
        this.#toolCalls.set(event.contentIndex, {
          parser: new StreamingJsonParser(),
          changes: [],
          committed: false
        });
        return;
      case "toolcall_delta": {
        const call = this.#toolCalls.get(event.contentIndex);
        if (call === void 0)
          return;
        for (const change of call.parser.append(event.delta)) {
          if (change.path.length === 0 && !isRecord2(change.kind === "set" ? value(change) : null)) {
            this.#toolCalls.delete(event.contentIndex);
            return;
          }
          call.changes.push(change);
        }
        return;
      }
      case "text_end":
      case "thinking_end":
        this.#text.delete(event.contentIndex);
        return;
      case "toolcall_end":
        this.#toolCalls.delete(event.contentIndex);
        return;
    }
  }
  /**
   * Take what changed since the last call, for a commit of `message`, a copy of the partial. Clears the arguments of
   * tracked tool calls in `message`: the commit writes them from the changes. Call `restore()` if the commit fails.
   */
  take(message) {
    const blocks = /* @__PURE__ */ new Map();
    for (const [index, { field, text }] of this.#text) {
      blocks.set(index, { kind: "fields", fields: /* @__PURE__ */ new Map([[field, { kind: "append", text }]]) });
    }
    this.#text = /* @__PURE__ */ new Map();
    const toolCalls = /* @__PURE__ */ new Map();
    for (const [index, call] of this.#toolCalls) {
      const block = message.content[index];
      if (block?.type !== "toolCall")
        continue;
      toolCalls.set(index, { changes: call.changes, snapshot: block.arguments });
      block.arguments = {};
      blocks.set(index, { kind: "fields", fields: /* @__PURE__ */ new Map([["arguments", { kind: "keep" }]]) });
      call.changes = [];
    }
    return {
      plan: { kind: "fields", fields: /* @__PURE__ */ new Map([["content", { kind: "fields", fields: blocks }]]) },
      toolCalls
    };
  }
  /**
   * Write `message` with what `commit` took into `generation.message`: the message leaf by leaf with the plan, then the
   * argument changes. A tracked call whose block is new here gets its arguments from its changes, which then start at
   * its first piece; when the committed message lost a call whose changes were already committed (another writer reset
   * it), the call falls back to its snapshot from now on.
   */
  commit(generation, message, commit) {
    const committedBlocks = generation.message?.content.length ?? 0;
    const apply2 = [];
    for (const [index, { changes, snapshot }] of commit.toolCalls) {
      const call = this.#toolCalls.get(index);
      if (call === void 0)
        continue;
      const block = message.content[index];
      if (index >= committedBlocks && call.committed && block?.type === "toolCall") {
        this.#toolCalls.delete(index);
        block.arguments = snapshot;
        continue;
      }
      call.committed = true;
      apply2.push([index, changes]);
    }
    assignJson(generation, "message", message, commit.plan);
    const content = generation.message?.content ?? [];
    for (const [index, changes] of apply2) {
      const block = content[index];
      if (block?.type !== "toolCall")
        continue;
      for (const change of changes)
        applyChange2(block, change);
    }
  }
  /** Put back what a failed commit took, so the next commit applies it first. */
  restore(commit) {
    for (const [index, { changes }] of commit.toolCalls) {
      const call = this.#toolCalls.get(index);
      if (call !== void 0)
        call.changes = [...changes, ...call.changes];
    }
  }
};
function applyChange2(block, change) {
  const key = change.path.at(-1);
  if (key === void 0) {
    const root = change.kind === "set" ? value(change) : void 0;
    if (isRecord2(root))
      block.arguments = root;
    return;
  }
  let parent = block.arguments;
  for (const segment of change.path.slice(0, -1)) {
    parent = parent[segment];
  }
  const slots = parent;
  if (change.kind === "set")
    slots[key] = value(change);
  else if (Array.isArray(parent))
    slots[key] = `${slots[key]}${change.text}`;
  else
    appendText(parent, String(key), change.text);
}
function value(change) {
  return change.value;
}
function isRecord2(value2) {
  return typeof value2 === "object" && value2 !== null && !Array.isArray(value2);
}

// node_modules/@earendil-works/pi-durable/dist/harness/prompt.js
function replaySections(messages) {
  const shown = /* @__PURE__ */ new Map();
  for (const message of messages) {
    if (message.role !== "system" || message.sections === void 0)
      continue;
    for (const [key, value2] of Object.entries(message.sections)) {
      if (value2 === null)
        shown.delete(key);
      else
        shown.set(key, value2);
    }
  }
  return shown;
}
async function renderSections(sections, input, shown, report2, context) {
  const desired = /* @__PURE__ */ new Map();
  for (const section2 of sections) {
    let text;
    try {
      text = await section2.render(input, context);
    } catch (error) {
      if (context.abortSignal?.aborted)
        throw error;
      report2(error, section2);
      const kept = shown.get(section2.key);
      if (kept !== void 0)
        desired.set(section2.key, kept);
      continue;
    }
    if (text === void 0)
      continue;
    desired.set(section2.key, section2.tag === false ? text : `<${section2.key}>
${text}
</${section2.key}>`);
  }
  return desired;
}
function planSystemEntries(view2, desired, tools, timestamp) {
  const head = view2.head;
  if (head !== void 0 && !view2.entries.some((entry2) => SystemEntry.is(entry2) && entry2.id > head.id)) {
    const edits = view2.entries.filter((entry2) => SystemEntry.is(entry2)).map((entry2) => ({ target: entry2.id, action: "omit" }));
    const baseline = systemEntry(Object.fromEntries(desired), { toolsRemoved: [], toolsAdded: tools.map(toToolDeclaration) }, timestamp);
    return [edits.length === 0 ? baseline : { ...baseline, edits }];
  }
  const sections = planSections(replaySections(view2.messages), desired);
  const changes = planTools(getCurrentTools(view2.messages), tools);
  if (changes.toolsRemoved.length === 0 && changes.toolsAdded.length === 0) {
    return sections.map((patch) => systemEntry(patch, void 0, timestamp));
  }
  if (sections.length === 0)
    return [systemEntry(void 0, changes, timestamp)];
  return sections.map((patch, index) => systemEntry(patch, index === sections.length - 1 ? changes : void 0, timestamp));
}
function planTools(offered, desired) {
  const wanted = new Map(desired.map((tool) => [tool.name, tool]));
  const kept = offered.filter((tool) => {
    const next = wanted.get(tool.name);
    return next !== void 0 && declarationsEqual(tool, next);
  });
  const keptNames = new Set(kept.map((tool) => tool.name));
  const added = desired.filter((tool) => !keptNames.has(tool.name));
  const replayed = [...kept, ...added];
  if (replayed.some((tool, index) => tool.name !== desired[index].name)) {
    return {
      toolsRemoved: offered.map((tool) => ({ name: tool.name })),
      toolsAdded: desired.map(toToolDeclaration)
    };
  }
  return {
    toolsRemoved: offered.filter((tool) => !keptNames.has(tool.name)).map((tool) => ({ name: tool.name })),
    toolsAdded: added.map(toToolDeclaration)
  };
}
function planSections(shown, desired) {
  const patchedOrder = [
    ...[...shown.keys()].filter((key) => desired.has(key)),
    ...[...desired.keys()].filter((key) => !shown.has(key))
  ];
  const desiredOrder = [...desired.keys()];
  if (patchedOrder.some((key, index) => key !== desiredOrder[index])) {
    return [Object.fromEntries([...shown.keys()].map((key) => [key, null])), Object.fromEntries(desired)];
  }
  const patch = {};
  for (const [key, value2] of shown) {
    const next = desired.get(key);
    if (next !== value2)
      patch[key] = next ?? null;
  }
  for (const [key, value2] of desired)
    if (!shown.has(key))
      patch[key] = value2;
  return Object.keys(patch).length === 0 ? [] : [patch];
}
function systemEntry(sections, tools, timestamp) {
  const message = {
    role: "system",
    content: "",
    ...sections === void 0 ? {} : { sections },
    ...tools === void 0 || tools.toolsRemoved.length === 0 ? {} : { toolsRemoved: tools.toolsRemoved },
    ...tools === void 0 || tools.toolsAdded.length === 0 ? {} : { toolsAdded: tools.toolsAdded },
    timestamp
  };
  return { model: [message] };
}

// node_modules/@earendil-works/pi-ai/dist/utils/uuid.js
var MAX_UUID_V7_TIMESTAMP = 281474976710655;
var MAX_SEQUENCE = (1n << 41n) - 1n;
var lastOrdinaryTimestamp = -1;
var sequence;
function uuidv7(timestampMs) {
  const requestedTimestamp = timestampMs ?? Date.now();
  if (!Number.isInteger(requestedTimestamp) || requestedTimestamp < 0 || requestedTimestamp > MAX_UUID_V7_TIMESTAMP) {
    throw new RangeError(`UUIDv7 timestamp must be an integer between 0 and ${MAX_UUID_V7_TIMESTAMP}`);
  }
  const effectiveTimestamp = timestampMs === void 0 ? Math.max(requestedTimestamp, lastOrdinaryTimestamp) : timestampMs;
  if (timestampMs === void 0)
    lastOrdinaryTimestamp = effectiveTimestamp;
  const bytes2 = new Uint8Array(16);
  globalThis.crypto.getRandomValues(bytes2);
  if (sequence === void 0) {
    sequence = BigInt(bytes2[1]) << 32n | BigInt(bytes2[2]) << 24n | BigInt(bytes2[3]) << 16n | BigInt(bytes2[4]) << 8n | BigInt(bytes2[5]);
  } else {
    if (sequence === MAX_SEQUENCE)
      throw new RangeError("UUIDv7 generator sequence exhausted");
    sequence++;
  }
  const timestamp = BigInt(effectiveTimestamp);
  for (let index = 5; index >= 0; index--) {
    bytes2[index] = Number(timestamp >> BigInt((5 - index) * 8)) & 255;
  }
  bytes2[6] = 112 | Number(sequence >> 37n & 0x0fn);
  bytes2[7] = Number(sequence >> 29n & 0xffn);
  bytes2[8] = 128 | Number(sequence >> 23n & 0x3fn);
  bytes2[9] = Number(sequence >> 15n & 0xffn);
  bytes2[10] = Number(sequence >> 7n & 0xffn);
  bytes2[11] = Number((sequence & 0x7fn) << 1n) | bytes2[11] & 1;
  const hex = Array.from(bytes2, (byte) => byte.toString(16).padStart(2, "0"));
  return `${hex.slice(0, 4).join("")}-${hex.slice(4, 6).join("")}-${hex.slice(6, 8).join("")}-${hex.slice(8, 10).join("")}-${hex.slice(10).join("")}`;
}

// node_modules/@earendil-works/pi-durable/dist/harness/provider.js
var ProviderDoc = defineDoc({
  kind: "pi.provider",
  version: 1,
  scope: "conversation",
  history: "latest",
  fork: "initial",
  initial: () => ({ sessionId: uuidv7() }),
  checkpointWhen: () => true
});
var providerSessionsByRuntime = /* @__PURE__ */ new WeakMap();
async function ensureProviderSessionId(runtime, context) {
  const existing = await runtime.snapshot(ProviderDoc, runtime.conversationId, context);
  let sessionId = existing?.sessionId;
  if (sessionId === void 0) {
    await runtime.commit(async (tx) => {
      sessionId = (await tx.doc(ProviderDoc, runtime.conversationId)).sessionId;
      return void 0;
    }, context);
    if (sessionId === void 0)
      throw new Error(`Conversation ${runtime.conversationId} has no provider session ID`);
  }
  providerSessionsByRuntime.get(runtime).add(sessionId);
  return sessionId;
}

// node_modules/@earendil-works/pi-durable/dist/harness/telemetry.js
var entry = {
  description: "A transcript entry was committed; content remains in the transcript.",
  attributes: {
    "entry.id": { type: "number", required: true, description: "Transcript entry ID.", cardinality: "high" },
    "entry.kind": { type: "string", required: true, description: "Entry kind." }
  }
};
var reportAttributes = {
  type: {
    type: "string",
    required: true,
    description: "Report kind (`Report.kind`).",
    values: [
      "storage_failed",
      "task_faulted",
      "task_interrupted",
      "migration_failed",
      "task_outdated",
      "task_error",
      "extension_error",
      "host_error",
      "listener_error"
    ]
  },
  reason: {
    type: "string",
    required: false,
    description: "Fixed report reason, when present.",
    values: ["threw", "restart_limit", "interrupted", "missing_task", "task_too_old", "migration_failed"]
  },
  extension: { type: "string", required: false, description: "Registered extension name, when present." },
  "task.id": { type: "number", required: false, description: "Task ID, when present.", cardinality: "high" }
};
var report = {
  description: "A report was raised; no error payload is recorded.",
  attributes: reportAttributes
};
var submission = {
  description: "A submission was settled.",
  attributes: {
    "submission.id": { type: "number", required: true, description: "Submission ID.", cardinality: "high" },
    status: { type: "string", required: true, values: ["done", "unanswered"], description: "Settlement." },
    "answer.entry_id": { type: "number", required: false, description: "Answer entry ID.", cardinality: "high" }
  }
};
var DURABLE_TELEMETRY_SCHEMA = defineTelemetrySchema({
  version: 1,
  spans: {
    "pi.durable.submit": {
      description: "Public submission admission: with its commit for submit(draft, context); the admission only for submit(tx, draft), whose result is provisional (a later throw or storage failure of the caller's commit leaves no submission) and whose commit events go to the caller's commit context. Inputs and continues start root traces linked to their callers; writes are children. Internal admissions emit phase events only.",
      parents: { kind: "any" },
      startAttributes: {
        "submission.type": {
          type: "string",
          required: true,
          values: ["input", "write", "continue"],
          description: "Submission type."
        },
        "conversation.id": { type: "number", required: true, description: "Conversation ID.", cardinality: "high" }
      },
      endAttributes: {
        "submission.id": { type: "number", description: "Admitted submission ID.", cardinality: "high" },
        result: {
          type: "string",
          values: ["queued", "placed", "done"],
          description: "Admission result; stale writes report done."
        }
      },
      events: { "pi.durable.entry": entry, "pi.durable.submission": submission, "pi.durable.report": report },
      status: { default: "ok", errorWhen: "Admission failed." }
    },
    "pi.durable.phase": {
      description: "One task phase invocation, including its decision commit, never a wait or restart.",
      parents: { kind: "any" },
      startAttributes: {
        "task.id": { type: "number", required: true, description: "Task ID.", cardinality: "high" },
        "task.name": { type: "string", required: true, description: "Registered task name." },
        phase: { type: "string", required: true, description: "Invoked checkpoint phase." },
        kind: { type: "string", required: true, values: ["run", "abort"], description: "Invocation kind." },
        attempt: { type: "number", required: false, description: "Checkpoint attempt, when present." },
        resumed: {
          type: "boolean",
          required: true,
          description: "First invocation of a task loaded in this process."
        }
      },
      endAttributes: {
        outcome: { type: "string", description: "next=<phase>, waiting, sleeping, done, faulted, or aborted." },
        "tool.name": { type: "string", description: "Called tool name." },
        "tool.call_id": { type: "string", description: "Transcript tool call ID.", cardinality: "high" }
      },
      events: {
        "pi.durable.entry": entry,
        "pi.durable.submission": submission,
        "pi.durable.report": report,
        "pi.durable.checkpoint": {
          description: "The running checkpoint's phase changed while the invocation continued.",
          attributes: { phase: { type: "string", required: true, description: "Committed checkpoint phase." } }
        },
        "pi.durable.replay": {
          description: "A nested tool call was answered from its stored result.",
          attributes: { "tool.name": { type: "string", required: true, description: "Called tool name." } }
        }
      },
      status: {
        default: "ok",
        errorWhen: "Faulted, failed, and orphaned outcomes use task_faulted, task_failed, and task_orphaned with a diagnostic capped at 500 characters. Aborted outcomes keep status ok."
      }
    }
  },
  metrics: {
    "pi.durable.reports": {
      kind: "counter",
      description: "Reports raised, grouped by their fixed kind.",
      attributes: { type: reportAttributes.type }
    },
    "pi.durable.phase.duration": {
      kind: "histogram",
      unit: "ms",
      description: "Duration of a phase invocation and its decision commit.",
      attributes: {
        task: { type: "string", required: true, description: "Registered task name." },
        phase: { type: "string", required: true, description: "Invoked checkpoint phase." },
        outcome: { type: "string", required: true, description: "Phase outcome." }
      }
    },
    "pi.durable.tasks.active": {
      kind: "upDownCounter",
      description: "Live tasks held by this Harness; decremented at terminal settlement or close.",
      attributes: { task: { type: "string", required: true, description: "Registered task name." } }
    }
  }
});

// node_modules/@earendil-works/pi-durable/dist/harness/util.js
var Waiters = class {
  #sets = /* @__PURE__ */ new Map();
  add(key, context) {
    const signal = context.abortSignal;
    const waiter = Promise.withResolvers();
    waiter.promise.catch(() => {
    });
    if (signal?.aborted) {
      waiter.reject(signal.reason);
      return waiter.promise;
    }
    const set = this.#sets.get(key) ?? /* @__PURE__ */ new Set();
    this.#sets.set(key, set.add(waiter));
    if (signal !== void 0) {
      const onAbort = () => {
        set.delete(waiter);
        if (set.size === 0 && this.#sets.get(key) === set)
          this.#sets.delete(key);
        waiter.reject(signal.reason);
      };
      signal.addEventListener("abort", onAbort, { once: true });
      const detach = () => signal.removeEventListener("abort", onAbort);
      waiter.promise.then(detach, detach);
    }
    return waiter.promise;
  }
  keys() {
    return [...this.#sets.keys()];
  }
  resolve(key, value2) {
    const set = this.#sets.get(key);
    this.#sets.delete(key);
    for (const waiter of set ?? [])
      waiter.resolve(value2);
  }
  rejectAll(error) {
    const sets = [...this.#sets.values()];
    this.#sets.clear();
    for (const set of sets)
      for (const waiter of set)
        waiter.reject(error);
  }
};
async function scanAll(scan) {
  const items = [];
  let cursor;
  do {
    const page3 = await scan(cursor);
    items.push(...page3.items);
    cursor = page3.next;
  } while (cursor !== void 0);
  return items;
}
function closedError(session) {
  const failure = session.failure;
  return failure === void 0 ? new Error("Harness is closed") : new SessionFailed(failure.error);
}
function optionalExtension(extension) {
  return extension === void 0 ? {} : { extension };
}
function conversationEntries(conversationId, query) {
  return {
    conversationId,
    ...query.minEntryId === void 0 ? {} : { minEntryId: query.minEntryId },
    ...query.maxEntryId === void 0 ? {} : { maxEntryId: query.maxEntryId },
    ...query.order === void 0 ? {} : { order: query.order }
  };
}

// node_modules/@earendil-works/pi-durable/dist/harness/scheduler.js
var SCAN_PAGE_SIZE3 = 256;
var NO_KEYS2 = [];
var LIVE_STATUSES = ["pending", "running", "waiting", "sleeping", "completing"];
function blockedSubject(record) {
  return {
    id: record.id,
    kind: record.kind,
    version: record.version,
    abortRequested: record.abortRequested,
    ...record.abortReason === void 0 ? {} : { abortReason: record.abortReason },
    status: record.state.status
  };
}
var CONTINUE = { kind: "continue" };
var PROGRESS = { kind: "progress" };
var END = { kind: "end" };
var CASCADE = { kind: "cascade" };
function conversationNode(id) {
  return `c${id}`;
}
function conversationOf(node) {
  return Number(node.slice(1));
}
function parentNode(node) {
  return node.owner ?? conversationNode(node.conversationId);
}
var TaskScheduler = class {
  providerSessionIds = /* @__PURE__ */ new Set();
  #telemetry;
  #activeMetric;
  #durationMetric;
  #resumed = /* @__PURE__ */ new Set();
  #session;
  #storage;
  #registry;
  #models;
  #agent;
  #settings;
  #env;
  #now;
  #onWake;
  #timers;
  #writeAtClose;
  #report;
  #settleOutcome;
  #limitsRestarts;
  #keepsAbandoned;
  #parkedAtGate;
  #withdrawInputs;
  #conversation;
  #context;
  #live = /* @__PURE__ */ new Map();
  /**
   * Context range last read through a task runtime, per conversation: a later read, by any of its tasks, scans only
   * newer entries. `idleSince` is the Harness time it was first seen idle. Derived and never persisted; dropped at the
   * first idle check after `settings.contextRetentionMs` of idleness, and at close.
   */
  #contexts = /* @__PURE__ */ new Map();
  /**
   * The idle kept contexts by `idleSince`, oldest first: the expiry order, so neither an expiry nor finding the next one
   * scans `#contexts`. Kept sorted also when the Harness clock goes back (see `#markIdle`).
   */
  #idleOrder = /* @__PURE__ */ new Map();
  /** At least the newest `idleSince` in `#idleOrder` (drops do not lower it): an older one added means the clock went back. */
  #idleNewest = Number.NEGATIVE_INFINITY;
  /**
   * A chain load resolved what `#idle()` treats as unknown for a live task whose chain is not loaded, which can make a
   * scope idle without a task change below it; the next idle check then covers every scope.
   */
  #unknownsChanged = false;
  /** Idle checks that covered every scope (`idleState`, a test diagnostic). */
  #fullIdleChecks = 0;
  /** Background timer for the earliest expiry of an idle context, unless the host declined it (see `#scheduleExpiry`). */
  #expiry;
  #invocations = /* @__PURE__ */ new Map();
  #taskWaiters = new Waiters();
  /** Idle waiters by conversation; `undefined` waits for the whole Harness. */
  #idleWaiters = new Waiters();
  /** Definition whose migration failed per task; retried only once the registry resolves another definition. */
  #failedMigrations = /* @__PURE__ */ new Map();
  /** Owner task of each known conversation, `null` when ownerless. */
  #edges = /* @__PURE__ */ new Map();
  /** Ownership fields of the known terminal tasks, which walks pass through. */
  #settled = /* @__PURE__ */ new Map();
  /**
   * Ended tasks and conversations found unneeded, dropped by `#sweep()` at the end of the commit's publication unless
   * needed again by then: a chain load installs nodes before the work below them is listed.
   */
  #dropQueue = /* @__PURE__ */ new Set();
  /**
   * The tree downward around live work: each node's child nodes that are live tasks or have nodes listed below them.
   * A conversation's parent is its owner task; ownerless ones with work are in `#roots`.
   */
  #below = /* @__PURE__ */ new Map();
  #roots = /* @__PURE__ */ new Set();
  /** Known tasks whose chain may not be loaded; every other known task's chain is, and stays, loaded. */
  #unloaded = /* @__PURE__ */ new Set();
  /** Live tasks with cancellation intent, the sources of abort cascades (spec §5.4). */
  #intent = /* @__PURE__ */ new Set();
  /**
   * Live tasks that are not `completing`, the candidates of a reservation pass; ones found waiting leave it. A pass
   * takes the set while it plans, so a task made a candidate meanwhile is not dropped by its stale decision.
   */
  #runnable = /* @__PURE__ */ new Set();
  /**
   * `completing` tasks the next finalize pass checks: those that started holding, and holders of ended work. A pass
   * takes them before it plans, so a check asked for meanwhile stays for the next pass.
   */
  #finalizeChecks = /* @__PURE__ */ new Set();
  /** Live waiting tasks by each task in their `on`. */
  #waiters = /* @__PURE__ */ new Map();
  /**
   * `failFast` waiters the next reconcile checks for a failed task in `on`: at open, when they start waiting, and when
   * one of their tasks fails.
   */
  #failFastChecks = /* @__PURE__ */ new Set();
  /**
   * Live tasks with `abandonOnRestart` found at open, from an earlier Harness. The first reservation pass abort-marks
   * them with reason `restart`, so nothing of them or below them runs a phase again.
   */
  #abandoned = /* @__PURE__ */ new Set();
  /** Sleeping live tasks, due or not: the candidates of `#wakeDue()`. */
  #sleeping = /* @__PURE__ */ new Set();
  /** Registry publications so far: a phase that took its snapshot at an older count ran under a replaced registry. */
  #publications = 0;
  /** Sleeping calls parked at a gate that the registry or open wakes before their time (`#wakeGate()`). */
  #gateWakes = /* @__PURE__ */ new Set();
  /** Timer for the earliest sleep, without `onWake` while scheduling runs. */
  #timer;
  /** Last value given to `onWake`, so an unchanged one is not repeated. */
  #lastWake;
  #wakeScheduled = false;
  #blockedListeners = /* @__PURE__ */ new Set();
  /** A registry snapshot that threw for the task graph was reported; it is read per record, so only once. */
  #snapshotReported = false;
  #reconcileScheduled = false;
  /** Reconcile passes underway with work (they may overlap): their commits finalize held outcomes and mark cascades. */
  #reconcilingWork = 0;
  #sweepScheduled = false;
  /**
   * Nodes chain loads installed for jobs whose commits are not published yet, with how many such jobs: the sweep keeps
   * them, as work a pending commit creates below them needs them.
   */
  #pins = /* @__PURE__ */ new Map();
  /** Keys the decision region underway reads (`#region()`); set only while one runs. */
  #reading;
  #cascadePending = false;
  #unsubscribeRegistry = () => {
  };
  #enabled = false;
  #readOnly;
  #closing = false;
  /** Aborted at the seal: cancels the cleanups an abort must not cancel (`closeSignal()`). */
  #closed = new AbortController();
  #dirty = false;
  #draining = false;
  constructor(options) {
    this.#telemetry = options.telemetry ?? NOOP_TELEMETRY_CONTEXT;
    const metrics = createTypedMetrics(this.#telemetry.metrics ?? NOOP_TELEMETRY_METRICS, [DURABLE_TELEMETRY_SCHEMA]);
    this.#activeMetric = metrics.upDownCounter("pi.durable.tasks.active");
    this.#durationMetric = metrics.histogram("pi.durable.phase.duration");
    this.#session = options.session;
    this.#storage = options.storage;
    this.#registry = options.registry;
    this.#models = options.models;
    this.#agent = options.agent;
    this.#settings = options.settings;
    this.#env = options.env;
    this.#now = options.now;
    this.#onWake = options.onWake;
    this.#timers = options.timers;
    this.#writeAtClose = options.writeAtClose;
    this.#report = options.report;
    this.#settleOutcome = options.settleOutcome;
    this.#limitsRestarts = options.limitsRestarts;
    this.#keepsAbandoned = options.keepsAbandoned;
    this.#parkedAtGate = options.gated;
    this.#withdrawInputs = options.withdrawInputs;
    this.#conversation = options.conversation;
    this.#context = options.context;
    this.#readOnly = options.readOnly === true;
  }
  /**
   * Load live tasks and change surviving `running` tasks back to `pending`, counting the restart. Dispatches nothing;
   * a task cut off `settings.restartLimit` times ends when it is next reserved. Read-only, it only loads them: a
   * `running` task stays as committed, running in another process.
   */
  async open(context) {
    this.#session.followCommits((publication) => this.#observe(publication));
    this.#session.subscribeClose(() => this.#seal());
    this.#unsubscribeRegistry = this.#registry.subscribe(() => {
      this.#publications++;
      this.#notifyBlocked();
      for (const id of this.#sleeping)
        this.#wakeGate(this.#live.get(id));
      this.#kick();
    });
    await this.#session.commitWith(async (tx) => {
      await this.#published();
      const scans = [];
      for (const status of LIVE_STATUSES) {
        scans.push(await scanAll((cursor) => tx.scanTasks({ status }, SCAN_PAGE_SIZE3, cursor)));
      }
      for (const records of scans) {
        for (const record of records) {
          this.#track(void 0, record);
          this.#resumed.add(record.id);
          if (this.#readOnly)
            continue;
          this.#wakeGate(record);
          if (record.abandonOnRestart === true)
            this.#abandoned.add(record.id);
          if (record.state.status === "running") {
            const restarts = (record.restarts ?? 0) + 1;
            tx.setTask({ ...pendingAgain(record, record.state), restarts });
          }
          if (record.state.status === "waiting" && record.state.policy === "failFast") {
            this.#failFastChecks.add(record.id);
          }
        }
      }
    }, context);
    if (this.#readOnly)
      return;
    this.#cascadePending = true;
    this.#scheduleReconcile();
    this.#scheduleWake();
  }
  /**
   * Enable scheduling, and make sleeping tasks that are due runnable: a host wakeup, such as an alarm, calls this.
   * Idempotent; the kick does nothing once closing.
   */
  resume() {
    if (this.#readOnly)
      throw new ReadOnlySession("running tasks");
    this.#enabled = true;
    this.#wakeDue();
    this.#kick();
  }
  /**
   * Why a live task cannot run here, if it cannot: its definition is missing, too old, or failed to migrate. A running
   * task, an abort-marked one, and one holding its outcome are never blocked.
   */
  blockedReason(record) {
    const status = record.status;
    if (status === "running" || status === "completing" || status === "terminal")
      return void 0;
    if (record.abortRequested && record.abortReason === void 0)
      return void 0;
    let snapshot;
    try {
      snapshot = this.#registry.snapshot();
    } catch (error) {
      if (!this.#snapshotReported)
        this.#report(error, REGISTRY);
      this.#snapshotReported = true;
      return void 0;
    }
    const fit = this.#fit(record, snapshot.task(record.kind));
    if (fit.kind === "blocked")
      return fit.reason;
    return fit.migrates && fit.task.definition.migrate === void 0 ? "migration_failed" : void 0;
  }
  /** Call `listener` when blocked reasons may have changed without a commit: a registry change or a failed migration. */
  subscribeBlocked(listener) {
    this.#blockedListeners.add(listener);
    return () => this.#blockedListeners.delete(listener);
  }
  /**
   * When the Session next needs a process: `active` while some task can run now or is running, `at` for the earliest
   * sleep not yet due. Synchronous, from memory; a task whose chain is not loaded yet counts as it would alone.
   */
  wake() {
    if (this.#readOnly)
      return { active: false };
    const now = this.#now();
    const active = this.#invocations.size > 0 || this.#reconcilingWork > 0 || this.#reconcileWork() || this.#runsNow(now);
    let at;
    for (const id of this.#sleeping) {
      const record = this.#live.get(id);
      if (this.#asleep(record, now) && record.state.until !== void 0) {
        at = at === void 0 ? record.state.until : Math.min(at, record.state.until);
      }
    }
    return at === void 0 ? { active } : { active, at };
  }
  /** Whether a live task can run now: the scan `wake()` needs only while no invocation runs. */
  #runsNow(now) {
    let snapshot;
    let snapshotFailed = false;
    for (const record of this.#live.values()) {
      const state = record.state;
      if (state.status === "completing")
        continue;
      if (state.status === "waiting" && !record.abortRequested && this.#waitingOn(record, true).length > 0)
        continue;
      if (this.#asleep(record, now))
        continue;
      if (record.abortRequested && this.#waitingOn(record, true).length > 0)
        continue;
      if (!record.abortRequested || record.abortReason !== void 0) {
        if (snapshot === void 0 && !snapshotFailed) {
          try {
            snapshot = this.#registry.snapshot();
          } catch (error) {
            snapshotFailed = true;
            this.#report(error, REGISTRY);
          }
        }
        if (snapshot !== void 0 && this.#fit(record, snapshot.task(record.kind)).kind === "blocked")
          continue;
      }
      return true;
    }
    return false;
  }
  /**
   * Signal every invocation and wait for them, then write the tasks they ran back as `pending` (`writeAtClose`), as a
   * close is not a crash. Close calls this after every close listener has run, so waits, watches, and streams a task
   * holds end with the Session's reason, not as cancelled by its signal.
   */
  async join() {
    const stopped = [...this.#invocations.values()];
    for (const invocation of stopped)
      invocation.controller.abort();
    await Promise.allSettled(stopped.map((invocation) => invocation.done));
    if (stopped.length === 0)
      return;
    await this.#writeAtClose(() => stopped.flatMap((invocation) => {
      const record = this.#live.get(invocation.taskId);
      if (record?.state.status !== "running")
        return [];
      return [{ type: "task", value: pendingAgain(record, record.state) }];
    })).catch(() => {
    });
  }
  /**
   * Commit the abort mark, or settle a task that no registered definition can take as `orphaned` when nothing it owns
   * is live, then join the run invocation seen on the line; the commit listener signalled it. The abort invocation
   * starts once the task's ordinary owned work is gone. A `completing` task is only marked. A request replaces a
   * `restart` mark, so a task abandoned after a restart that waits for its definition is orphaned; with `keepRestart`,
   * as for an owner's own cleanup, such a task keeps its mark and waits on.
   */
  async abort(id, context, keepRestart = false) {
    const marked = await this.#session.commitWith(async (tx) => {
      const current = await tx.task(id);
      if (current === void 0)
        throw new Error(`Task ${id} does not exist`);
      if (current.state.status === "terminal")
        return { result: "terminal" };
      const invocation = this.#invocations.get(id);
      if (keepRestart && current.abortReason === "restart")
        return { result: "marked" };
      if (invocation === void 0 && current.state.status !== "completing") {
        await this.#loadScopes(false);
        const owns = await this.#region(() => this.#hasOwnedLive(id), this.#reloadScopes);
        const resolution = owns ? void 0 : this.#resolve(current, this.#registry.snapshot());
        if (resolution?.kind === "blocked") {
          await this.#terminate(tx, current, { status: "orphaned", reason: resolution.reason });
          return { result: "marked" };
        }
      }
      if (!current.abortRequested || current.abortReason !== void 0)
        tx.setTask(withAbortMark(current));
      return { result: "marked", run: invocation?.mode === "run" ? invocation : void 0 };
    }, context);
    if (marked.run !== void 0) {
      await awaitWithContext(Promise.race([marked.run.done, this.#session.failed]), context);
    }
    return marked.result;
  }
  async waitForTask(id, context) {
    const found = await this.#session.readOnLine(async (storage) => {
      if (this.#closing)
        throw closedError(this.#session);
      if (await this.#region(() => this.#liveRecord(id) !== void 0)) {
        return { promise: this.#taskWaiters.add(id, context) };
      }
      const record = await storage.task(id, context);
      if (record === void 0)
        throw new Error(`Task ${id} does not exist`);
      return { promise: Promise.resolve(record) };
    });
    return found.promise;
  }
  /**
   * Resolve when ordinary traversal from the conversation, or from every ownerless conversation, reaches no live
   * non-background task.
   */
  waitForIdle(conversationId, context) {
    if (this.#closing)
      return Promise.reject(closedError(this.#session));
    if (this.#idle(conversationId))
      return Promise.resolve();
    this.#scheduleReconcile();
    return this.#idleWaiters.add(conversationId, context);
  }
  /**
   * `Conversation.abort()`: in one commit, withdraw the queued inputs and mark every live non-background task that
   * ordinary traversal from the conversation reaches; resolves once the scope is idle. With `background`, traversal
   * crosses background boundaries, and the wait also covers every task it reached.
   */
  async abortConversation(conversationId, background, context) {
    const reached = await this.#session.commitWith(async (tx) => {
      await this.#published();
      const queued = await this.#loadScopes(true);
      const scope = { kind: "conversation", conversation: conversationId };
      const reached2 = [];
      const walk = this.#walkDown(conversationNode(conversationId), { crossBackground: background });
      for (const { node, live } of walk) {
        if (live === void 0 || node.background && !background)
          continue;
        reached2.push(live.id);
        if (!live.abortRequested || live.abortReason !== void 0)
          tx.setTask(withAbortMark(live));
      }
      for (const id of queued) {
        if (this.#inScope({ kind: "conversation", conversation: id }, scope, background) === true)
          await this.#withdrawInputs(tx, id);
      }
      return reached2;
    }, context);
    if (background)
      for (const id of reached)
        await this.waitForTask(id, context);
    await this.waitForIdle(conversationId, context);
  }
  /**
   * The ownership memberships a commit's task and conversation changes write (group commit §4.2), at its admission on
   * the line: for each task created or made terminal, every node from its parent up to and including the nearest live
   * task, or the root conversation, and then the roots too, conservatively, as a pending end may unlist the root a
   * creation finds listed; for each conversation created under a task, that task; and the intent set when
   * a change sets, upgrades, or clears a mark or a held or ended outcome other than `completed`. Loads the chains it
   * walks; the nodes it installs stay until the commit is published.
   */
  membershipKeys(tx) {
    const tasks = tx.stagedTasks();
    const conversations = tx.stagedConversations();
    if (tasks.length === 0 && conversations.every((record) => record.owner === void 0))
      return NO_KEYS2;
    return this.#membershipKeys(tx, tasks, conversations);
  }
  async #membershipKeys(tx, tasks, conversations) {
    const keys = /* @__PURE__ */ new Set();
    const overlay = overlayOf(tx);
    const created = new Set(tx.createdTaskIds());
    const reached = /* @__PURE__ */ new Map();
    for (const record of tasks) {
      if (intentChanges(this.#live.get(record.id), record))
        keys.add(INTENT_KEY);
      if (!created.has(record.id) && record.state.status !== "terminal")
        continue;
      await this.#loadChain(parentOf(record), overlay);
      if (await this.#chainKeys(parentNode(record), overlay, keys, reached) !== void 0)
        keys.add(ROOTS_KEY);
    }
    for (const conversation of conversations) {
      const owner = conversation.owner?.taskId;
      if (owner === void 0)
        continue;
      await this.#loadChain({ kind: "task", task: owner }, overlay);
      await this.#chainKeys(owner, overlay, keys, reached);
    }
    return [...keys];
  }
  /**
   * Add the memberships from `start` up to and including the nearest live task, or the root conversation, which it
   * returns. `reached` keeps, per node walked, where its walk ended, so a chain several tasks of a commit share is
   * walked once. Whether an ancestor is live can change under a pending commit, so it is read after a touch of the
   * ancestor's record: a pending end must not stop the chain early. Ownership fields are immutable, so not keyed.
   */
  async #chainKeys(start, overlay, keys, reached) {
    const walked = [];
    let root;
    let node = start;
    while (node !== void 0 && node !== null) {
      const key = ownedKey(node);
      if (reached.has(key)) {
        root = reached.get(key);
        break;
      }
      keys.add(key);
      walked.push(key);
      if (typeof node === "string") {
        const conversation = conversationOf(node);
        node = this.#edge(conversation, overlay);
        if (node === null)
          root = conversation;
        continue;
      }
      let record = overlay.tasks.get(node);
      if (record === void 0) {
        const gate = this.#session.touch(taskKey(node));
        if (gate !== void 0) {
          await gate;
          await this.#loadChain({ kind: "task", task: node }, overlay);
        }
        record = this.#live.get(node);
      }
      if (record !== void 0 && record.state.status !== "terminal")
        break;
      const above = record ?? this.#settled.get(node);
      node = above === void 0 ? void 0 : parentNode(above);
    }
    for (const key of walked)
      reached.set(key, root);
    return root;
  }
  // ─── Scheduling ────────────────────────────────────────────────────────
  #observe(publication) {
    if (publication.kind === "memory")
      return;
    this.#advanceContexts(publication);
    const updated = [];
    const failed = [];
    let changed = false;
    let dirty = /* @__PURE__ */ new Set();
    for (const change of publication.changes) {
      if (change.type === "conversation" && !this.#edges.has(change.value.id)) {
        this.#setEdge(change.value.id, change.value.owner?.taskId ?? null);
      }
    }
    for (const change of publication.changes) {
      if (change.type !== "task")
        continue;
      changed = true;
      const record = change.value;
      const previous = this.#live.get(record.id);
      if (failedOutcome(record) && (previous === void 0 || !failedOutcome(previous)))
        failed.push(record.id);
      this.#track(previous, record);
      const liveness = previous === void 0 || record.state.status === "terminal" || parked(previous) !== parked(record);
      if (liveness && dirty !== void 0 && !this.#addScopesAbove(record, dirty))
        dirty = void 0;
      if (record.state.status === "terminal") {
        this.#failedMigrations.delete(record.id);
        this.#failFastChecks.delete(record.id);
        this.#taskWaiters.resolve(record.id, record);
        this.#scheduleReconcile();
        continue;
      }
      if (record.abortRequested && previous?.abortRequested !== true) {
        this.#cascadePending = true;
        const invocation = this.#invocations.get(record.id);
        if (invocation?.mode === "run")
          queueMicrotask(() => invocation.controller.abort());
      }
      if (previous?.abortReason !== void 0 && record.abortReason === void 0)
        this.#cascadePending = true;
      const status = record.state.status;
      if (status === "completing" && previous?.state.status !== "completing") {
        if (cancellationIntent(record))
          this.#cascadePending = true;
        this.#scheduleReconcile();
      }
      if (status === "waiting" && record.state.policy === "failFast" && previous?.state.status !== "waiting") {
        this.#failFastChecks.add(record.id);
        this.#scheduleReconcile();
      }
      if (previous === void 0)
        updated.push(record);
    }
    for (const id of failed) {
      for (const waiter of this.#waiters.get(id) ?? []) {
        const state = this.#live.get(waiter)?.state;
        if (state?.status === "waiting" && state.policy === "failFast") {
          this.#failFastChecks.add(waiter);
          this.#scheduleReconcile();
        }
      }
    }
    for (const change of publication.changes) {
      if (change.type !== "submission" || change.value.status !== "queued" || change.value.type !== "input")
        continue;
      if (this.#intent.size === 0)
        continue;
      const conversation = change.value.conversationId;
      if (!this.#known(conversationNode(conversation)) || this.#belowCancelled({ kind: "conversation", conversation })) {
        this.#cascadePending = true;
      }
    }
    for (const record of updated) {
      if (this.#unloaded.has(record.id))
        this.#scheduleReconcile();
      else if (!record.background && !record.abortRequested && this.#belowCancelled(parentOf(record))) {
        this.#cascadePending = true;
      }
    }
    if (this.#cascadePending)
      this.#scheduleReconcile();
    this.#sweep();
    if (!changed)
      return;
    this.#settleIdle(dirty);
    this.#kick();
  }
  /**
   * Add the conversations above `record` to `scopes`: those whose idleness a change of it can change. False when an
   * owner edge or owner task on the way up is not known. A conversation already in `scopes` has everything above it
   * there too.
   */
  #addScopesAbove(record, scopes) {
    let conversation = record.conversationId;
    while (!scopes.has(conversation)) {
      scopes.add(conversation);
      const owner = this.#edge(conversation);
      if (owner === void 0)
        return false;
      if (owner === null)
        return true;
      const node = this.#node(owner);
      if (node === void 0)
        return false;
      conversation = node.conversationId;
    }
    return true;
  }
  /**
   * Extend each kept context range with the entries a stored commit appended to its conversation, so a later read
   * needs no Storage scan. Entries are published in ID order.
   */
  #advanceContexts(publication) {
    if (this.#contexts.size === 0)
      return;
    let appended;
    for (const change of publication.changes) {
      if (change.type !== "entry" || !this.#contexts.has(change.value.conversationId))
        continue;
      appended ??= /* @__PURE__ */ new Map();
      const entries2 = appended.get(change.value.conversationId);
      if (entries2 === void 0)
        appended.set(change.value.conversationId, [change.value]);
      else
        entries2.push(change.value);
    }
    if (appended === void 0)
      return;
    for (const [conversationId, entries2] of appended) {
      const kept = this.#contexts.get(conversationId);
      if (kept.idleSince !== void 0 && kept.expiresAt !== void 0 && kept.expiresAt <= this.#now()) {
        this.#dropContext(conversationId);
        continue;
      }
      const range = advanceRange(kept.range, entries2);
      if (range === void 0)
        this.#dropContext(conversationId);
      else
        kept.range = range;
    }
  }
  /**
   * `settings.contextRetentionMs`, or 0 when the host's settings throw. Kept contexts are only a cache, so dropping them
   * is safe, while a throw here would escape commit listeners, reconciliation, and the expiry timer.
   */
  #contextRetentionMs() {
    try {
      return this.#settings().contextRetentionMs;
    } catch (error) {
      this.#report(error, SETTINGS);
      return 0;
    }
  }
  /**
   * After task changes below the conversations in `scopes` (every conversation when undefined): resolve their idle
   * waiters and the Harness-wide ones, drop the kept contexts whose idle period passed the retention, then start or end
   * the idle periods of the kept contexts in `scopes`. A task change can change the idleness only of the conversations
   * above it, so no check visits every conversation.
   */
  #settleIdle(scopes) {
    const all = scopes === void 0 || this.#unknownsChanged;
    this.#unknownsChanged = false;
    if (all)
      this.#fullIdleChecks++;
    this.#resolveIdleWaiters(all ? void 0 : scopes);
    const now = this.#now();
    const retention = this.#contextRetentionMs();
    this.#expireContexts(now, retention);
    for (const conversationId of all ? [...this.#contexts.keys()] : scopes) {
      const kept = this.#contexts.get(conversationId);
      if (kept === void 0)
        continue;
      if (!this.#inactive(conversationId)) {
        if (kept.idleSince === void 0)
          continue;
        kept.idleSince = void 0;
        this.#idleOrder.delete(conversationId);
      } else if (retention <= 0) {
        this.#dropContext(conversationId);
      } else if (kept.idleSince === void 0) {
        kept.idleSince = now;
        kept.expiresAt = now + retention;
        this.#markIdle(conversationId, now);
      }
    }
    this.#scheduleExpiry();
  }
  /** Resolve the idle waiters of the conversations in `scopes` (all when undefined) and the Harness-wide ones. */
  #resolveIdleWaiters(scopes) {
    for (const conversationId of this.#idleWaiters.keys()) {
      if (conversationId !== void 0 && scopes !== void 0 && !scopes.has(conversationId))
        continue;
      if (this.#idle(conversationId))
        this.#idleWaiters.resolve(conversationId);
    }
  }
  /**
   * Drop the kept contexts idle for at least `retention`, oldest first, with the retention setting of now; with no
   * retention, every idle one, also those whose idle period a clock that went back makes start after now.
   */
  #expireContexts(now, retention) {
    for (const [conversationId, idleSince] of this.#idleOrder) {
      if (retention > 0 && now - idleSince < retention)
        return;
      this.#dropContext(conversationId);
    }
  }
  /**
   * Start the idle period of a kept context in the expiry order. An idle period older than the newest one kept, which
   * a clock that went back starts, sorts the order again, and the newest is taken from what is kept then.
   */
  #markIdle(conversationId, idleSince) {
    this.#idleOrder.delete(conversationId);
    this.#idleOrder.set(conversationId, idleSince);
    if (this.#idleOrder.size === 1 || idleSince >= this.#idleNewest) {
      this.#idleNewest = idleSince;
      return;
    }
    const sorted = [...this.#idleOrder].sort((a, b) => a[1] - b[1]);
    this.#idleOrder.clear();
    for (const [id, since] of sorted)
      this.#idleOrder.set(id, since);
    this.#idleNewest = sorted.at(-1)[1];
  }
  /** Forget a kept context, idle or not, and its place in the expiry order. */
  #dropContext(conversationId) {
    this.#contexts.delete(conversationId);
    this.#idleOrder.delete(conversationId);
  }
  /**
   * Drop the expired contexts when the earliest idle context expires, on a background timer, which never keeps the
   * process alive. Where the host declines it, as the default does in Cloudflare Workers, none is kept: a pending timer
   * could keep a Durable Object from being evicted, and eviction frees the contexts. There, task changes alone check
   * expiry.
   */
  #scheduleExpiry() {
    const oldest = this.#idleOrder.values().next();
    const at = oldest.done === true ? void 0 : oldest.value + this.#contextRetentionMs();
    if (this.#expiry !== void 0 && this.#expiry.at === at)
      return;
    this.#expiry?.disarm();
    this.#expiry = void 0;
    if (at === void 0 || this.#closing)
      return;
    const disarm = this.#timers.background(() => {
      this.#expiry = void 0;
      this.#expireContexts(this.#now(), this.#contextRetentionMs());
      this.#scheduleExpiry();
    }, at - this.#now());
    if (disarm !== void 0)
      this.#expiry = { at, disarm };
  }
  // ─── Ownership ───────────────────────────────────────────────────────────
  #scheduleReconcile() {
    if (this.#reconcileScheduled || this.#closing || this.#readOnly)
      return;
    this.#reconcileScheduled = true;
    queueMicrotask(() => void this.#reconcile());
  }
  /**
   * One commit that applies what committed records imply: abort marks below live owners with cancellation intent
   * (spec §5.4), `failFast` marks (spec §5.5), withdrawn queued inputs below cancelled owners, and the final terminal
   * record of every `completing` task whose ordinary owned work is gone. The durable records are the intent, so this
   * also repairs whatever a crash left unapplied. Resolves idle waiters that the loaded edges decide.
   */
  async #reconcile() {
    this.#reconcileScheduled = false;
    const work = this.#reconcileWork();
    if (work)
      this.#reconcilingWork++;
    try {
      await this.#session.commitInternal(async (tx) => {
        if (this.#closing)
          return;
        const cascade = this.#cascadePending;
        const queued = await this.#loadScopes(cascade);
        if (cascade)
          this.#cascadePending = false;
        const marks = await this.#marks();
        for (const { record, reason } of marks.values())
          tx.setTask(withAbortMark(record, reason));
        const withdrawn = await this.#region(() => queued.filter((id) => this.#belowCancelled({ kind: "conversation", conversation: id })), this.#reloadScopes);
        for (const id of withdrawn)
          await this.#withdrawInputs(tx, id);
        await this.#finalize(tx);
      }, this.#context);
    } catch (error) {
      this.#failSession(error);
    }
    if (work)
      this.#reconcilingWork--;
    this.#scheduleWake();
    if (this.#unknownsChanged) {
      this.#settleIdle(void 0);
      return;
    }
    this.#resolveIdleWaiters(void 0);
    this.#expireContexts(this.#now(), this.#contextRetentionMs());
    this.#scheduleExpiry();
  }
  /**
   * The abort marks committed records imply (spec §5.4, §5.5): every live foreground task below a live owner with
   * cancellation intent, which is its nearest one (a walk down from each owner with intent does not enter another,
   * whose own walk covers what is below it), and every other live task in the `on` of a `failFast` waiter one of whose
   * tasks failed. A cascade from an abandoned owner passes its `restart` reason on; any other intent marks, or upgrades
   * a `restart` mark, as a request. Collected first, so a request wins over a `restart` mark of the same pass. Derived
   * again on every pass, as loading edges can reveal a cancelled owner. Takes the `failFast` checks once its decision
   * stands.
   */
  async #marks() {
    const ended = /* @__PURE__ */ new Map();
    for (; ; ) {
      const plan = await this.#region(() => this.#planMarks(ended), this.#reloadScopes);
      if (plan.kind === "missing") {
        for (const id of plan.missing)
          ended.set(id, await this.#session.lineStorage.task(id, this.#context) ?? null);
        continue;
      }
      for (const id of plan.checked)
        this.#failFastChecks.delete(id);
      return plan.marks;
    }
  }
  /** `#marks()`' decision region; the `failFast` members it needs from Storage first, when `ended` lacks them. */
  #planMarks(ended) {
    const marks = /* @__PURE__ */ new Map();
    const mark = (found, reason) => {
      const record = this.#liveRecord(found.id);
      const staged = marks.get(record.id);
      if (staged !== void 0 && staged.reason === void 0)
        return;
      if (record.abortRequested && (record.abortReason === void 0 || reason !== void 0))
        return;
      marks.set(record.id, { record, reason });
    };
    this.#record(INTENT_KEY);
    for (const id of this.#intent) {
      const owner = this.#liveRecord(id);
      const restart = owner.abortReason === "restart" && !failedOutcome(owner);
      for (const { node, live } of this.#walkDown(id, { enter: (below) => !this.#intent.has(below) })) {
        if (live !== void 0 && !node.background)
          mark(live, restart ? "restart" : void 0);
      }
    }
    const checked = [...this.#failFastChecks];
    const missing = [];
    for (const id of checked) {
      const waiter = this.#liveRecord(id);
      if (waiter?.state.status !== "waiting")
        continue;
      let failed = false;
      for (const member of waiter.state.on) {
        const record = this.#liveRecord(member) ?? ended.get(member);
        if (record === void 0)
          missing.push(member);
        else if (record !== null && failedOutcome(record))
          failed = true;
      }
      if (!failed)
        continue;
      for (const member of waiter.state.on) {
        const record = this.#liveRecord(member);
        if (record !== void 0 && !failedOutcome(record))
          mark(record, void 0);
      }
    }
    return missing.length > 0 ? { kind: "missing", missing } : { kind: "marks", marks, checked };
  }
  /** Whether a reconcile pass would have work: a cascade to derive, held outcomes to check, or `failFast` waits. */
  #reconcileWork() {
    return this.#cascadePending || this.#finalizeChecks.size > 0 || this.#failFastChecks.size > 0;
  }
  /**
   * Write the terminal record of every `completing` task without live ordinary owned work. Finalizing one can free its
   * owner, so this repeats over the commit's candidates until nothing changes. A held scheduler outcome gets its
   * Harness cleanup here. In rounds, one decision region each: the holders the tasks of one round free are checked once,
   * in the next, so a holder of many tasks that end together is walked once, not once per task. The first round takes
   * the `completing` tasks to check once its decision stands.
   */
  async #finalize(tx) {
    const done = /* @__PURE__ */ new Set();
    const overlay = overlayOf(tx);
    let round = [...this.#finalizeChecks];
    this.#finalizeChecks.clear();
    for (; ; ) {
      const ids = round;
      const plan = await this.#region(() => this.#planRound(ids, overlay, done), this.#reloadScopes);
      for (const { record, terminal } of plan.finalized) {
        tx.setTask(terminal);
        overlay.tasks.set(record.id, terminal);
        done.add(record.id);
        const outcome = record.state.outcome;
        if (outcome.status === "faulted" || outcome.status === "orphaned") {
          await this.#settleOutcome(tx, record, outcome);
        }
      }
      if (plan.next.length === 0)
        return;
      round = plan.next;
    }
  }
  /**
   * One finalize round's decision: which of `ids` are `completing` without live ordinary owned work below them, in the
   * commit's candidates with the round's own finalizations applied in order, and the holders above them to check next.
   * Tasks finalized have no live work below them, so walks down skip them. It applies the round's terminal records to
   * `overlay` while it decides and takes them back before it returns, so a run again starts from the same candidates.
   */
  #planRound(ids, overlay, finalized) {
    const tasks = overlay.tasks;
    const round = /* @__PURE__ */ new Set();
    const done = { has: (id) => round.has(id) || finalized.has(id) };
    const ended = [];
    const next = /* @__PURE__ */ new Set();
    try {
      for (const id of ids) {
        const staged = tasks.get(id);
        const record = staged ?? this.#liveRecord(id);
        if (record?.state.status !== "completing" || done.has(id))
          continue;
        if (this.#hasOwnedLive(id, overlay, done))
          continue;
        const terminal = withState(record, { status: "terminal", outcome: record.state.outcome });
        tasks.set(id, terminal);
        round.add(id);
        ended.push({ record, terminal, staged: staged !== void 0 });
        const above = this.#nearestLiveAbove(record, overlay);
        if (above?.state.status === "completing")
          next.add(above.id);
      }
    } finally {
      for (const { record, staged } of ended) {
        if (staged)
          tasks.set(record.id, record);
        else
          tasks.delete(record.id);
      }
    }
    return { finalized: ended, next: [...next] };
  }
  /**
   * Load the owner chains of the tasks in `#unloaded` and, with `queued`, of every conversation with queued inputs,
   * on the Session line; returns the latter. Reads through the line's Storage, so it may run inside a commit callback.
   */
  async #loadScopes(queued) {
    for (const id of [...this.#unloaded]) {
      if (this.#unloaded.has(id))
        await this.#loadChain({ kind: "task", task: id });
    }
    if (!queued)
      return [];
    const submissions = await scanAll((cursor) => this.#session.lineStorage.scanSubmissions({ status: "queued" }, SCAN_PAGE_SIZE3, cursor, this.#context));
    const inputs = submissions.filter((submission2) => submission2.type === "input");
    const conversations = [...new Set(inputs.map((submission2) => submission2.conversationId))];
    for (const id of conversations)
      await this.#loadChain({ kind: "conversation", conversation: id });
    return conversations;
  }
  /**
   * Load the owner edges and task nodes from `start` up to its ownerless root. A known task outside `#unloaded` ends the
   * walk, as its chain is loaded; the `#unloaded` tasks passed have a loaded chain afterwards. Loading a node can reveal
   * a cancelled owner, so it makes the next reconcile derive cascade marks. The nodes it installs stay until the job's
   * commit is published (`#pin()`).
   */
  async #loadChain(start, overlay) {
    const passed = [];
    let installed = false;
    let at = start;
    try {
      while (at !== void 0) {
        if (at.kind === "task") {
          const id = at.task;
          let node = this.#live.get(id) ?? this.#settled.get(id);
          if (node === void 0 && overlay?.tasks.has(id) === true)
            break;
          if (node !== void 0 && !this.#unloaded.has(id))
            break;
          if (node === void 0) {
            const record = await this.#session.lineStorage.task(id, this.#context);
            if (record === void 0)
              return;
            node = nodeOf(record);
            if (record.state.status === "terminal") {
              this.#settle(id, node);
              this.#pin(id);
              installed = true;
            }
            this.#scheduleReconcile();
          }
          passed.push(id);
          at = parentOf(node);
        } else {
          let edge = this.#edge(at.conversation, overlay);
          if (edge === void 0) {
            const record = await this.#session.lineStorage.conversation(at.conversation, this.#context);
            edge = record?.owner?.taskId ?? null;
            this.#setEdge(at.conversation, edge);
            this.#pin(conversationNode(at.conversation));
            installed = true;
            this.#scheduleReconcile();
          }
          at = edge === null ? void 0 : { kind: "task", task: edge };
        }
      }
    } finally {
      if (passed.some((id) => this.#live.has(id)) || installed && this.#liveUnloaded()) {
        this.#unknownsChanged = true;
        this.#scheduleReconcile();
      }
    }
    for (const id of passed)
      this.#unloaded.delete(id);
  }
  /** Whether a live task's chain is not loaded yet: one `#idle()` counts as inside every scope it may be in. */
  #liveUnloaded() {
    for (const id of this.#unloaded)
      if (this.#live.has(id))
        return true;
    return false;
  }
  #setEdge(conversationId, owner) {
    this.#edges.set(conversationId, owner);
    this.#relist(conversationNode(conversationId));
    this.#dropIfUnneeded(conversationNode(conversationId));
  }
  /** Know a terminal task a chain load read, so walks pass through it; its own chain is not loaded yet. */
  #settle(id, node) {
    this.#settled.set(id, node);
    this.#unloaded.add(id);
    this.#relist(id);
    this.#dropIfUnneeded(id);
  }
  /** Queue an ended task or a conversation for the sweep when nothing is listed below it. */
  #dropIfUnneeded(node) {
    if (typeof node !== "string" && this.#live.has(node))
      return;
    if (this.#below.has(node))
      return;
    this.#dropQueue.add(node);
    this.#scheduleSweep();
  }
  /**
   * Sweep in a job of its own on the Session line, after the operation underway: a rejected commit, one with nothing to
   * write, and a read publish nothing, so the sweep at the end of `#observe` would not run for what they loaded.
   */
  #scheduleSweep() {
    if (this.#sweepScheduled || this.#closing)
      return;
    this.#sweepScheduled = true;
    this.#session.readOnLine(async () => {
      this.#sweepScheduled = false;
      this.#sweep();
    }).catch(() => {
    });
  }
  /**
   * Drop the queued nodes that are still unneeded: not live, nothing listed below. Runs once a publication is fully
   * tracked, and as a job of its own on the line, never inside an operation: work a commit creates below a chain its
   * own callback loaded keeps that chain. A flat loop: unlisting already queued every node on the way up that lost its
   * last listed node.
   */
  #sweep() {
    for (const node of this.#dropQueue) {
      if (this.#below.has(node) || this.#pins.has(node))
        continue;
      if (typeof node === "string") {
        this.#edges.delete(conversationOf(node));
        this.#roots.delete(conversationOf(node));
      } else if (!this.#live.has(node)) {
        this.#settled.delete(node);
        this.#unloaded.delete(node);
      }
    }
    this.#dropQueue.clear();
  }
  /**
   * Run `decide`, a decision region (group commit §6): synchronous, reading scheduler memory and recording the keys it
   * reads, staging nothing and changing no scheduler state. When a key it read has an unpublished writer, its result,
   * or its error, is dropped: once that writer is published, `refresh` reloads what the region needs and it runs
   * again. A waiting job holds the line, so unpublished writes only shrink, and the runs converge. What a region read
   * that had no unpublished writer gets none for the rest of the job, so its result stands while the job applies it.
   */
  async #region(decide, refresh) {
    for (; ; ) {
      const keys = /* @__PURE__ */ new Set();
      this.#reading = keys;
      let result;
      try {
        result = { kind: "value", value: decide() };
      } catch (error) {
        result = { kind: "error", error };
      } finally {
        this.#reading = void 0;
      }
      const gates = [];
      for (const key of keys) {
        const gate = this.#session.touch(key);
        if (gate !== void 0)
          gates.push(gate);
      }
      if (gates.length === 0) {
        if (result.kind === "error")
          throw result.error;
        return result.value;
      }
      await Promise.all(gates);
      await refresh?.();
    }
  }
  /** Load the chains a region walks, again after it waited: what was published meanwhile may list new work. */
  #reloadScopes = () => this.#loadScopes(false);
  /** In a decision region, note that it reads `key`; anywhere else, nothing. */
  #record(key) {
    this.#reading?.add(key);
  }
  /** A live task's committed record, read by a decision region. */
  #liveRecord(id) {
    this.#record(taskKey(id));
    return this.#live.get(id);
  }
  /**
   * Keep `node`, which a chain load of the job on the line installed, until that job's commit is published or fails:
   * work it creates below the node needs it, and the sweep would drop it as unneeded before then.
   */
  #pin(node) {
    this.#pins.set(node, (this.#pins.get(node) ?? 0) + 1);
    this.#session.onJobEnd(() => {
      const count = this.#pins.get(node) - 1;
      if (count > 0) {
        this.#pins.set(node, count);
        return;
      }
      this.#pins.delete(node);
      this.#dropIfUnneeded(node);
    });
  }
  /**
   * Bring the scheduler's sets in line with a task's committed record. A task that ended may free the nearest live task
   * above it: one holding its outcome finalizes, an abort-marked one runs its abort handler; its waiters may run.
   */
  #track(previous, record) {
    const id = record.id;
    const invocation = this.#invocations.get(id);
    if (invocation !== void 0)
      invocation.record = record;
    if (record.state.status === "terminal") {
      if (previous !== void 0 && !this.#closing)
        this.#countActive(-1, record.kind);
      this.#resumed.delete(id);
    } else if (previous === void 0 && !this.#closing) {
      this.#countActive(1, record.kind);
    }
    if (previous?.state.status === "waiting")
      for (const on of previous.state.on)
        deleteFrom(this.#waiters, on, id);
    if (record.state.status === "terminal") {
      const node = nodeOf(record);
      this.#live.delete(id);
      this.#sleeping.delete(id);
      this.#gateWakes.delete(id);
      this.#intent.delete(id);
      this.#runnable.delete(id);
      this.#finalizeChecks.delete(id);
      this.#settled.set(id, node);
      this.#release(node);
      for (const waiter of this.#waiters.get(id) ?? [])
        this.#runnable.add(waiter);
      this.#relist(id);
      this.#dropIfUnneeded(id);
      return;
    }
    this.#live.set(id, record);
    if (previous === void 0) {
      if (!this.#known(parentNode(record)))
        this.#unloaded.add(id);
      this.#relist(id);
    }
    if (cancellationIntent(record))
      this.#intent.add(id);
    else
      this.#intent.delete(id);
    if (record.state.status === "completing") {
      this.#runnable.delete(id);
      this.#finalizeChecks.add(id);
    } else {
      this.#runnable.add(id);
    }
    if (record.state.status === "waiting")
      for (const on of record.state.on)
        addTo(this.#waiters, on, id);
    if (record.state.status === "sleeping")
      this.#sleeping.add(id);
    else {
      this.#sleeping.delete(id);
      this.#gateWakes.delete(id);
    }
  }
  /** The nearest live task above ended ordinary work may be free now: one holding its outcome, or an aborting one. */
  #release(node, overlay) {
    const above = this.#nearestLiveAbove(node, overlay);
    if (above?.state.status === "completing")
      this.#finalizeChecks.add(above.id);
    else if (above?.abortRequested === true)
      this.#runnable.add(above.id);
    return above;
  }
  /**
   * List `start` under its parent node in `#below` while it is a live task or has nodes listed below it, and unlist it
   * otherwise; then its parent, as far up as that changes. So `#below` holds exactly the tree around live work; a
   * parent that loses its last listed node is queued for the sweep. A loop, as ownership chains can be deeper than the
   * call stack.
   */
  #relist(start) {
    let node = start;
    for (; ; ) {
      const needed = typeof node !== "string" && this.#live.has(node) || this.#below.has(node);
      let parent;
      if (typeof node === "string") {
        parent = this.#edges.get(conversationOf(node));
      } else {
        const known = this.#live.get(node) ?? this.#settled.get(node);
        if (known === void 0)
          return;
        parent = parentNode(known);
      }
      if (parent === void 0)
        return;
      if (parent === null) {
        const root = conversationOf(node);
        if (needed)
          this.#roots.add(root);
        else
          this.#roots.delete(root);
        return;
      }
      if (this.#below.get(parent)?.has(node) === true === needed)
        return;
      if (needed) {
        const first = !this.#below.has(parent);
        addTo(this.#below, parent, node);
        if (!first)
          return;
      } else {
        deleteFrom(this.#below, parent, node);
        if (this.#below.has(parent))
          return;
        this.#dropIfUnneeded(parent);
      }
      node = parent;
    }
  }
  /**
   * The nearest live task above ended ordinary work `node`, in the overlay's view: the one that work held, if any. Work
   * at or below a background task holds nothing above it.
   */
  #nearestLiveAbove(node, overlay) {
    this.#record(INTENT_KEY);
    for (let current = node; !current.background; ) {
      const owner = current.owner ?? this.#edge(current.conversationId, overlay);
      if (owner === void 0 || owner === null)
        return void 0;
      const record = overlay?.tasks.get(owner) ?? this.#liveRecord(owner);
      if (record !== void 0 && record.state.status !== "terminal")
        return record;
      const above = record ?? this.#settled.get(owner);
      if (above === void 0)
        return void 0;
      current = above;
    }
    return void 0;
  }
  /** Whether the chain above `node` is loaded, without walking: known tasks outside `#unloaded` have a loaded chain. */
  #known(node) {
    if (typeof node !== "string") {
      return (this.#live.has(node) || this.#settled.has(node)) && !this.#unloaded.has(node);
    }
    const owner = this.#edges.get(conversationOf(node));
    return owner === null || owner !== void 0 && this.#known(owner);
  }
  /** Owner task of a conversation, `null` when ownerless, `undefined` while not loaded. */
  #edge(id, overlay) {
    if (overlay?.edges.has(id) === true)
      return overlay.edges.get(id);
    this.#record(conversationKey(id));
    return this.#edges.get(id);
  }
  #node(id, overlay) {
    return overlay?.tasks.get(id) ?? this.#live.get(id) ?? this.#settled.get(id);
  }
  /** Walk up from `start`: owner tasks and conversations, ending at an ownerless root or an edge not loaded yet. */
  *#above(start, overlay) {
    let at = start;
    while (at !== void 0) {
      if (at.kind === "task") {
        const node = this.#node(at.task, overlay);
        if (node === void 0) {
          yield { kind: "unknown" };
          return;
        }
        yield { kind: "task", task: at.task, node };
        at = parentOf(node);
      } else {
        yield { kind: "conversation", conversation: at.conversation };
        const edge = this.#edge(at.conversation, overlay);
        if (edge === void 0) {
          yield { kind: "unknown" };
          return;
        }
        at = edge === null ? void 0 : { kind: "task", task: edge };
      }
    }
  }
  /**
   * The tasks below `start` that a walk down reaches: those `#below` lists and, under an overlay, the commit's new tasks,
   * with its candidates in place of committed records. Background tasks are reached but not entered, unless
   * `crossBackground`, and neither are the tasks `enter` rejects. A loop, as chains can be deeper than the call stack.
   */
  *#walkDown(start, options = {}) {
    const { overlay, crossBackground = false, enter } = options;
    const links = overlay === void 0 ? void 0 : this.#links(overlay);
    const pending = [start];
    for (let at = pending.pop(); at !== void 0; at = pending.pop()) {
      this.#record(ownedKey(at));
      for (const children of [this.#below.get(at), links?.get(at)]) {
        for (const child of children ?? []) {
          if (typeof child === "string") {
            pending.push(child);
            continue;
          }
          const record = overlay?.tasks.get(child) ?? this.#live.get(child);
          const node = record ?? this.#settled.get(child);
          if (node === void 0)
            continue;
          const live = record !== void 0 && record.state.status !== "terminal" ? record : void 0;
          yield { id: child, node, live };
          if ((crossBackground || !node.background) && (enter === void 0 || enter(child)))
            pending.push(child);
        }
      }
    }
  }
  /**
   * The links walks down need for the commit's new tasks: each one under its parent node, then each node above it that
   * `#below` does not list yet, until one it lists, a live task (always listed), or the chain's end.
   */
  #links(overlay) {
    if (overlay.links !== void 0)
      return overlay.links;
    const links = /* @__PURE__ */ new Map();
    for (const record of overlay.tasks.values()) {
      if (this.#live.has(record.id) || this.#settled.has(record.id))
        continue;
      let child = record.id;
      let parent = parentNode(record);
      while (parent !== void 0 && parent !== null && links.get(parent)?.has(child) !== true) {
        addTo(links, parent, child);
        if (typeof parent !== "string" && (this.#live.has(parent) || overlay.tasks.has(parent)))
          break;
        let above;
        if (typeof parent === "string") {
          above = this.#edge(conversationOf(parent), overlay);
        } else {
          const fields = this.#settled.get(parent);
          above = fields === void 0 ? void 0 : parentNode(fields);
        }
        if (above !== void 0 && above !== null && this.#below.get(above)?.has(parent) === true)
          break;
        child = parent;
        parent = above;
      }
    }
    overlay.links = links;
    return links;
  }
  /**
   * The live ordinary owned work of `owner` (spec §5.5): the live non-background tasks below it that a walk down reaches
   * without entering a background task; with `first`, only the first. Candidates in `overlay` replace committed records;
   * the walk does not enter tasks in `done`, which have none. Owner chains must be loaded.
   */
  #ownedLive(owner, options = {}) {
    const { overlay, first = false, done } = options;
    const found = [];
    const walk = this.#walkDown(owner, {
      ...overlay === void 0 ? {} : { overlay },
      ...done === void 0 ? {} : { enter: (id) => !done.has(id) }
    });
    for (const { id, node, live } of walk) {
      if (live === void 0 || node.background)
        continue;
      found.push(id);
      if (first)
        break;
    }
    return found;
  }
  #hasOwnedLive(owner, overlay, done) {
    const options = {
      first: true,
      ...overlay === void 0 ? {} : { overlay },
      ...done === void 0 ? {} : { done }
    };
    return this.#ownedLive(owner, options).length > 0;
  }
  /**
   * Whether ordinary traversal from `scope` reaches `start`: walking up reaches the scope's conversation, or an
   * ownerless one for `roots`, without crossing a background owner, unless `crossBackground`. `undefined` while an
   * edge is not loaded.
   */
  #inScope(start, scope, crossBackground = false) {
    this.#record(INTENT_KEY);
    for (const step of this.#above(start)) {
      if (step.kind === "unknown")
        return void 0;
      if (step.kind === "conversation") {
        if (scope.kind === "conversation" && step.conversation === scope.conversation)
          return true;
      } else if (step.node.background && !crossBackground) {
        return false;
      }
    }
    return scope.kind === "roots";
  }
  /**
   * Whether a live owner's cancellation intent reaches `start`: walking up finds an owner with intent before a
   * background owner without it. Terminal owners never cascade (spec §5.4).
   */
  #belowCancelled(start) {
    return this.#cancellingOwner(start) !== void 0;
  }
  /** The nearest live owner above `start` whose cancellation intent reaches it, if any; see `#belowCancelled`. */
  #cancellingOwner(start) {
    this.#record(INTENT_KEY);
    if (this.#intent.size === 0)
      return void 0;
    for (const step of this.#above(start)) {
      if (step.kind === "unknown")
        return void 0;
      if (step.kind !== "task")
        continue;
      const live = this.#live.get(step.task);
      if (live !== void 0 && cancellationIntent(live))
        return live;
      if (step.node.background)
        return void 0;
    }
    return void 0;
  }
  /**
   * Count a task in or out of `pi.durable.tasks.active`. Commit observers count at a commit's publication, which must not
   * throw, so a throwing adapter is reported.
   */
  #countActive(delta, kind) {
    try {
      this.#activeMetric.add(delta, { task: kind });
    } catch (error) {
      this.#report(error, TELEMETRY2);
    }
  }
  /** Fail the Session, which reports it, for a throw in one of the scheduler's own commits; ignored once closing. */
  #failSession(error, context) {
    if (!this.#closing)
      this.#session.fail(error, context);
  }
  /** Close listener: runs synchronously once admission is sealed, before `join()`, or when the Session fails. */
  #seal() {
    for (const record of this.#live.values())
      this.#countActive(-1, record.kind);
    this.#resumed.clear();
    this.#closing = true;
    this.#closed.abort(closedError(this.#session));
    try {
      this.#unsubscribeRegistry();
    } catch (error2) {
      this.#report(error2, REGISTRY);
    }
    const error = closedError(this.#session);
    this.#taskWaiters.rejectAll(error);
    this.#idleWaiters.rejectAll(error);
    this.#contexts.clear();
    this.#idleOrder.clear();
    this.#expiry?.disarm();
    this.#expiry = void 0;
    this.#timer?.disarm();
    this.#timer = void 0;
  }
  /**
   * Recompute the wake in a microtask the line never waits for, with no order relative to host commit listeners (one
   * already queued serves later changes too): arm the built-in timer, or tell `onWake` of a change.
   */
  #scheduleWake() {
    if (this.#wakeScheduled || this.#closing || this.#readOnly)
      return;
    this.#wakeScheduled = true;
    queueMicrotask(() => {
      this.#wakeScheduled = false;
      if (this.#closing)
        return;
      const wake = this.wake();
      if (this.#onWake === void 0) {
        this.#armTimer(this.#enabled ? wake.at : void 0);
        return;
      }
      const last = this.#lastWake;
      if (last !== void 0 && last.active === wake.active && last.at === wake.at)
        return;
      try {
        this.#onWake(wake);
        this.#lastWake = wake;
      } catch (error) {
        this.#report(error, ON_WAKE);
      }
    });
  }
  /**
   * Keep the timer for the earliest sleep. It keeps the process alive, unlike the context expiry timer: a process with a
   * sleeping task has work left, such as a retry backoff. Rechecks the clock when it fires, so a wake before `until`
   * only arms it again.
   */
  #armTimer(at) {
    if (this.#timer !== void 0 && this.#timer.at === at)
      return;
    this.#timer?.disarm();
    this.#timer = void 0;
    if (at === void 0 || this.#closing)
      return;
    const disarm = this.#timers.foreground(() => {
      this.#timer = void 0;
      this.#wakeDue();
      this.#kick();
    }, at - this.#now());
    this.#timer = { at, disarm };
  }
  /** A sleeping record that cannot wake yet (`asleep()`), unless a gate wake runs it before its time. */
  #asleep(record, now) {
    return asleep(record, now) && !this.#gateWakes.has(record.id);
  }
  /**
   * Wake a call parked at a gate, so its gates are asked again; a sleep whose deadline passed takes the deadline path
   * when reserved (`#woke()`). Other records are left alone.
   */
  #wakeGate(record) {
    if (!this.#parkedAtGate(record))
      return;
    this.#gateWakes.add(record.id);
    this.#runnable.add(record.id);
  }
  /** Make every sleeping task whose time has come a reservation candidate. */
  #wakeDue() {
    for (const id of this.#sleeping) {
      if (!this.#asleep(this.#live.get(id), this.#now()))
        this.#runnable.add(id);
    }
  }
  /**
   * The report info of a task's failure, with the extension that installed its definition: the code that failed is
   * that extension's. Built-in tasks have none.
   */
  /** What a report about `task`'s code says of it: the task, and `extension`, which installed the definition that ran. */
  #aboutTask(task, extension) {
    return { task: reportTask(task), ...optionalExtension(extension) };
  }
  /** What a report about `task` says of it: the task, and the extension that installed its current definition. */
  #aboutCurrentTask(task) {
    let extension;
    try {
      const snapshot = this.#registry.snapshot();
      extension = installerOf(snapshot, snapshot.task(task.kind));
    } catch {
    }
    return this.#aboutTask(task, extension);
  }
  /** `settings.restartLimit`, or the default when the host's settings throw. */
  #restartLimit() {
    try {
      return this.#settings().restartLimit;
    } catch (error) {
      this.#report(error, SETTINGS);
      return DEFAULT_RESTART_LIMIT;
    }
  }
  #notifyBlocked() {
    for (const listener of [...this.#blockedListeners]) {
      try {
        listener();
      } catch (error) {
        this.#report(error, { kind: "listener_error" });
      }
    }
  }
  #kick() {
    this.#scheduleWake();
    this.#dirty = true;
    if (this.#draining || !this.#enabled || this.#closing)
      return;
    this.#draining = true;
    queueMicrotask(() => void this.#drain());
  }
  async #drain() {
    try {
      while (this.#dirty && this.#enabled && !this.#closing) {
        this.#dirty = false;
        for (const reservation of await this.#reserve())
          this.#start(reservation);
      }
    } catch (error) {
      this.#failSession(error);
    } finally {
      this.#draining = false;
      if (this.#dirty)
        this.#kick();
    }
  }
  /**
   * Reserve every eligible task in one commit; orphan abort-marked tasks no definition can take, unless abandoned after
   * a restart. The first pass after open only abort-marks the abandoned tasks, so later passes see the marks.
   */
  async #reserve() {
    const reservations = [];
    const faulted = [];
    let abandoned = [];
    try {
      await this.#session.commitInternal(async (tx) => {
        if (!this.#enabled || this.#closing)
          return;
        if (this.#abandoned.size > 0) {
          const ids = [...this.#abandoned];
          const unmarked = await this.#region(() => ids.map((id) => this.#liveRecord(id)).filter((record) => {
            if (record === void 0 || record.abortRequested)
              return false;
            const owner = record.owner === void 0 ? void 0 : this.#liveRecord(record.owner);
            return owner === void 0 || !this.#keepsAbandoned(owner);
          }));
          for (const record of unmarked)
            tx.setTask(withAbortMark(record, "restart"));
          abandoned = ids;
          return;
        }
        await this.#loadScopes(false);
        this.#wakeDue();
        const plan = await this.#planCandidates(this.#now());
        if (plan.cascade) {
          this.#cascadePending = true;
          this.#scheduleReconcile();
        }
        let snapshot;
        let publication = 0;
        for (const { record, woke } of plan.ready) {
          const id = record.id;
          const mode = record.abortRequested ? "abort" : "run";
          const cutOff = record.restarts !== void 0 && record.restarts >= this.#restartLimit();
          if (cutOff && (mode === "abort" || !this.#limitsRestarts(record.kind))) {
            const message = mode === "abort" ? `Abort handler of task ${id} (${record.kind}) was cut off ${record.restarts} times` : `Task ${id} (${record.kind}) was cut off ${record.restarts} times without progress`;
            await this.#terminate(tx, record, {
              status: "faulted",
              error: { message, detail: { reason: "restart_limit" } }
            });
            faulted.push({ record, message });
            continue;
          }
          if (snapshot === void 0) {
            publication = this.#publications;
            snapshot = this.#registry.snapshot();
          }
          const resolution = this.#resolve(record, snapshot);
          if (resolution.kind === "blocked") {
            if (mode === "abort" && record.abortReason === void 0) {
              await this.#terminate(tx, record, { status: "orphaned", reason: resolution.reason });
            }
            continue;
          }
          if (resolution.record !== record || record.state.status !== "running") {
            tx.setTask(reserved(resolution.record, woke));
          }
          this.#runnable.delete(id);
          const invocation = this.#createInvocation(record, mode, installerOf(snapshot, resolution.task));
          reservations.push({ invocation, task: resolution.task, snapshot, publication });
        }
      }, this.#context);
    } catch (error) {
      for (const { invocation } of reservations) {
        this.#invocations.delete(invocation.taskId);
        this.#runnable.add(invocation.taskId);
        invocation.finish();
      }
      throw error;
    }
    for (const { record, message } of faulted) {
      this.#report(new Error(message), {
        kind: "task_faulted",
        ...this.#aboutCurrentTask(recordTask(record)),
        reason: "restart_limit"
      });
    }
    for (const id of abandoned)
      this.#abandoned.delete(id);
    if (abandoned.length > 0)
      this.#dirty = true;
    return reservations;
  }
  /**
   * Plan a reservation pass over the candidates, taken out of `#runnable` while it plans: a task made a candidate
   * meanwhile, such as a waiter whose last task ended, lands in the fresh set, so the pass's decision to drop it cannot
   * erase that. The candidates not dropped go back in front of the fresh set, unless they ended or hold meanwhile.
   */
  async #planCandidates(now) {
    const candidates = this.#runnable;
    this.#runnable = /* @__PURE__ */ new Set();
    let dropped = /* @__PURE__ */ new Set();
    try {
      const plan = await this.#region(() => this.#planReservation(candidates, now), this.#reloadScopes);
      dropped = new Set(plan.dropped);
      return plan;
    } finally {
      const merged = /* @__PURE__ */ new Set();
      for (const id of candidates) {
        const status = this.#live.get(id)?.state.status;
        if (!dropped.has(id) && status !== void 0 && status !== "completing")
          merged.add(id);
      }
      for (const id of this.#runnable)
        merged.add(id);
      this.#runnable = merged;
    }
  }
  /**
   * A reservation pass's decision region: the candidates it drops (gone, holding, waiting, asleep, or with an
   * invocation), whether one waits for a cascade, and the runnable records to resolve. Iterating the candidates is not
   * keyed: a pass that misses a task a pending commit makes runnable only delays it, as does skipping one with an
   * invocation without reading its record, or a waiter's check whether what it waits on is still live.
   */
  #planReservation(candidates, now) {
    const dropped = [];
    const ready = [];
    let cascade = false;
    for (const id of candidates) {
      if (this.#invocations.has(id)) {
        dropped.push(id);
        continue;
      }
      const record = this.#liveRecord(id);
      if (record === void 0 || record.state.status === "completing" || this.#waitingOn(record, true).length > 0 || this.#asleep(record, now)) {
        dropped.push(id);
        continue;
      }
      if (!record.abortRequested && !record.background && this.#belowCancelled(parentOf(record))) {
        cascade = true;
        continue;
      }
      ready.push({ record, woke: this.#woke(record, now) });
    }
    return { dropped, cascade, ready };
  }
  /**
   * How a run-mode reservation ends a record's wait or sleep (spec suspendable §2.4): a wait's wake names the terminal
   * tasks of its `on` (all of them unless `any`), read as task records; a sleep's, the key that woke it, consumed, or
   * its deadline, with the keys that hold nothing expired. None for an abort, or for a record that neither waits nor
   * sleeps.
   */
  #woke(record, now) {
    const state = record.state;
    if (record.abortRequested)
      return void 0;
    if (state.status === "waiting") {
      const ended = state.policy === "any" ? state.on.filter((id) => this.#liveRecord(id) === void 0) : state.on;
      return { wake: { reason: "tasks", ended }, memos: {} };
    }
    return state.status === "sleeping" ? sleepWake(state, record.memos, now) : void 0;
  }
  /**
   * Live tasks a task waits for before its next invocation: its live ordinary owned work when abort-marked, since
   * abort runs bottom-up, otherwise the live part of the `on` of a wait; none for an `any` wait one of whose tasks ended.
   */
  #waitingOn(record, first = false) {
    if (record.abortRequested)
      return this.#ownedLive(record.id, { first });
    if (record.state.status !== "waiting")
      return [];
    const on = record.state.on;
    if (record.state.policy === "any" && !on.every((id) => this.#live.has(id)))
      return [];
    if (!first)
      return on.filter((id) => this.#live.has(id));
    const live = on.find((id) => this.#live.has(id));
    return live === void 0 ? [] : [live];
  }
  /** Resolve the record's definition by kind, migrating an older stored version. */
  #resolve(record, snapshot) {
    const fit = this.#fit(record, snapshot.task(record.kind));
    if (fit.kind === "blocked")
      return { kind: "blocked", reason: fit.reason };
    if (!fit.migrates)
      return { kind: "ready", task: fit.task, record };
    const definition = erased(fit.task);
    try {
      if (definition.migrate === void 0)
        throw missingMigration(record, definition);
      const migrated = definition.migrate(record.input, record.state.checkpoint, record.version);
      const state = { ...record.state, checkpoint: copyJson(migrated.checkpoint) };
      const migratedRecord = { ...record, version: definition.version, input: copyJson(migrated.input), state };
      return { kind: "ready", task: fit.task, record: migratedRecord };
    } catch (error) {
      this.#failedMigrations.set(record.id, { task: fit.task, error });
      queueMicrotask(() => this.#notifyBlocked());
      this.#scheduleWake();
      const extension = installerOf(snapshot, fit.task);
      this.#report(error, { kind: "migration_failed", ...this.#aboutTask(recordTask(record), extension) });
      return { kind: "blocked", reason: "migration_failed" };
    }
  }
  #fit(record, task) {
    if (task === void 0)
      return { kind: "blocked", reason: "missing_task" };
    const version = task.definition.version;
    if (version === record.version)
      return { kind: "fits", task, migrates: false };
    if (version < record.version)
      return { kind: "blocked", reason: "task_too_old" };
    const failed = this.#failedMigrations.get(record.id);
    if (failed?.task === task)
      return { kind: "blocked", reason: "migration_failed", error: failed.error };
    return { kind: "fits", task, migrates: true };
  }
  /** Sizes of the ownership indexes, for tests that bound the scheduler's memory. */
  get indexSizes() {
    let below = 0;
    for (const children of this.#below.values())
      below += children.size;
    return {
      live: this.#live.size,
      settled: this.#settled.size,
      edges: this.#edges.size,
      below,
      roots: this.#roots.size,
      unloaded: this.#unloaded.size,
      dropQueue: this.#dropQueue.size,
      pins: this.#pins.size
    };
  }
  /**
   * The kept contexts' idle state, for tests (a diagnostic, computed on demand): how many are kept and how many are
   * idle, how many disagree with a full recompute (an idle period without `#inactive()`, or `#inactive()` without one; an
   * expiry order that differs from the idle periods, or is not sorted), and how many idle checks covered every scope.
   */
  get idleState() {
    let mismatches = 0;
    let idle = 0;
    for (const [conversationId, kept] of this.#contexts) {
      if (kept.idleSince !== void 0)
        idle++;
      if (kept.idleSince !== void 0 !== this.#inactive(conversationId))
        mismatches++;
      if (this.#idleOrder.get(conversationId) !== kept.idleSince)
        mismatches++;
    }
    let previous = Number.NEGATIVE_INFINITY;
    for (const [conversationId, idleSince] of this.#idleOrder) {
      if (idleSince < previous || this.#contexts.get(conversationId)?.idleSince !== idleSince)
        mismatches++;
      previous = idleSince;
    }
    return {
      contexts: this.#contexts.size,
      idleContexts: idle,
      idleMismatches: mismatches,
      fullIdleChecks: this.#fullIdleChecks
    };
  }
  /**
   * Scheduling state and every live task with its derived state, read on the Session line. Runs no task code: a
   * pending migration shows as `ready` with `migrates`, and only a migration the scheduler already tried, or one that
   * cannot exist, shows as failed.
   */
  async inspect(snapshot) {
    await this.#published();
    await this.#loadScopes(false);
    const tasks = [];
    for (const record of this.#live.values())
      tasks.push({ record, state: this.#inspectTask(record, snapshot) });
    const scheduling = this.#closing ? "closing" : this.#enabled ? "running" : "paused";
    return { scheduling, tasks };
  }
  #inspectTask(record, snapshot) {
    if (this.#invocations.has(record.id))
      return { kind: "running" };
    if (record.state.status === "completing")
      return { kind: "completing" };
    const on = this.#waitingOn(record);
    if (on.length > 0)
      return { kind: "waiting", on };
    if (this.#asleep(record, this.#now())) {
      const until = record.state.until;
      return until === void 0 ? { kind: "sleeping" } : { kind: "sleeping", until };
    }
    const fit = this.#fit(record, snapshot.task(record.kind));
    if (fit.kind === "blocked")
      return fit;
    if (fit.migrates && fit.task.definition.migrate === void 0) {
      return { kind: "blocked", reason: "migration_failed", error: missingMigration(record, erased(fit.task)) };
    }
    return { kind: "pending", migrates: fit.migrates };
  }
  #createInvocation(record, mode, extension) {
    const controller = new AbortController();
    const { promise: done, resolve: finish } = Promise.withResolvers();
    const invocation = {
      taskId: record.id,
      kind: record.kind,
      extension,
      conversationId: record.conversationId,
      mode,
      controller,
      links: record.startedAt === void 0 ? record.links : void 0,
      context: withAbortSignal(controller.signal, this.#context),
      record,
      watches: /* @__PURE__ */ new Set(),
      timers: /* @__PURE__ */ new Set(),
      ended: false,
      done,
      finish: () => finish()
    };
    this.#invocations.set(record.id, invocation);
    return invocation;
  }
  #start(reservation) {
    const invocation = reservation.invocation;
    void (async () => {
      try {
        if (invocation.mode === "run")
          await this.#run(reservation);
        else
          await this.#runAbort(reservation);
      } catch (error) {
        this.#report(error, { kind: "task_error", ...this.#aboutTask(invocation, invocation.extension) }, invocation.context);
      } finally {
        this.#end(invocation);
        invocation.record = void 0;
        invocation.links = void 0;
        invocation.fault = void 0;
        invocation.finish();
        this.#kick();
      }
    })();
  }
  /** Run phase handlers, each preceded by a step that decides on the line whether the invocation continues. */
  async #run(reservation) {
    const invocation = reservation.invocation;
    const state = {
      task: reservation.task,
      snapshot: reservation.snapshot,
      publication: reservation.publication,
      reported: void 0
    };
    const phase = { snapshot: () => state.snapshot, task: () => state.task, agent: void 0 };
    const runtime = this.#runtime(invocation, phase);
    const progress = (tx, current2) => this.#progress(tx, current2, state, invocation.extension, invocation.context);
    let current = await this.#step(invocation, (task) => this.#rules(task, void 0), progress);
    while (current !== void 0 && !this.#closing) {
      const task = current;
      current = await this.#phase(invocation, task, async () => {
        const checkpoint = task.state.checkpoint;
        phase.agent = void 0;
        let previous;
        try {
          await erased(state.task).phases[checkpoint.phase](task, runtime, invocation.context);
          previous = { checkpoint };
        } catch (error) {
          previous = { checkpoint, failure: { error } };
        }
        return this.#step(invocation, (next) => this.#rules(next, previous), progress);
      });
    }
    const record = this.#live.get(invocation.taskId);
    if (record !== void 0 && this.#publications !== state.publication) {
      this.#wakeGate(record);
      this.#kick();
    }
  }
  /** A phase owns its decision commit, not the next handler, a durable wait, or recovery. */
  #phase(invocation, task, run2) {
    const parent = task.trace === void 0 ? this.#telemetry : this.#telemetry.propagation?.extract(task.trace) ?? this.#telemetry;
    const checkpoint = task.state.checkpoint;
    const attempt = checkpoint.attempt;
    const resumed = this.#resumed.delete(task.id);
    return createTypedSpanStarter(parent, [DURABLE_TELEMETRY_SCHEMA])("pi.durable.phase", {
      "task.id": task.id,
      "task.name": task.kind,
      phase: checkpoint.phase,
      kind: invocation.mode,
      resumed,
      ...attempt === void 0 ? {} : { attempt }
    }, async (span) => {
      if (span.propagation !== void 0 && invocation.links !== void 0) {
        for (const carrier of invocation.links)
          span.addLink({ context: span.propagation.extract(carrier) });
      }
      const previous = invocation.context;
      invocation.context = withTelemetry(span, previous);
      const started = performance.now();
      try {
        return await run2();
      } finally {
        invocation.context = previous;
        const state = invocation.record.state;
        const terminal = invocation.fault ?? (state.status === "terminal" || state.status === "completing" ? state.outcome : void 0);
        const outcome = terminal !== void 0 ? terminal.status === "completed" ? "done" : terminal.status === "aborted" ? "aborted" : "faulted" : state.status === "waiting" || state.status === "sleeping" ? state.status : invocation.ended || this.#closing ? "aborted" : `next=${state.checkpoint.phase}`;
        span.setAttributes({ outcome });
        if (terminal?.status === "faulted" || terminal?.status === "failed" || terminal?.status === "orphaned") {
          const message = terminal.status === "orphaned" ? terminal.reason : terminal.error.message;
          span.setStatus({
            status: "error",
            error: { name: `task_${terminal.status}`, message: ownedSlice(message, 0, 500) }
          });
        } else if (outcome === "aborted") {
          span.setStatus({ status: "ok" });
        }
        this.#durationMetric.record(performance.now() - started, { task: task.kind, phase: checkpoint.phase, outcome }, span);
      }
    });
  }
  /**
   * Precedence rules for a run invocation, a decision region of its step. Rules 1 (terminal, `completing`, `waiting`, or
   * `sleeping`) and 2 (closing) are applied by `#step`. Progress (rule 5) is decided by `#progress()` once the decision
   * stands, as it takes a registry snapshot.
   */
  #rules(current, previous) {
    if (current.abortRequested)
      return END;
    if (!current.background && this.#belowCancelled(parentOf(current)))
      return CASCADE;
    if (previous === void 0)
      return CONTINUE;
    if (previous.failure !== void 0)
      return { kind: "fault", error: previous.failure.error };
    if (jsonEqual(current.state.checkpoint, previous.checkpoint)) {
      const message = `Task ${current.kind} phase ${previous.checkpoint.phase} returned without durable progress`;
      return { kind: "fault", error: new Error(message) };
    }
    return PROGRESS;
  }
  /**
   * Rule 5, progress: refresh the snapshot; hand over to a replacement definition that can take the task, writing it
   * back as `pending`, or keep running under the old one, reported once per resolved definition. Returns whether the
   * invocation continues.
   */
  #progress(tx, current, state, extension, context) {
    state.publication = this.#publications;
    state.snapshot = this.#registry.snapshot();
    const next = state.snapshot.task(current.kind);
    if (next === state.task)
      return true;
    if (next !== void 0 && canReserve(next, current)) {
      tx.setTask(pendingAgain(current, current.state));
      return false;
    }
    if (state.reported === void 0 || state.reported.task !== next) {
      state.reported = { task: next };
      this.#report(new Error(`Task ${current.id} keeps running under its old ${current.kind} definition`), {
        kind: "task_outdated",
        ...this.#aboutTask(recordTask(current), extension),
        reason: outdatedReason(next, current)
      }, context);
    }
    return true;
  }
  /** Run the abort handler once; rules 1, 2, and 4 apply, and returning without an outcome faults. */
  async #runAbort(reservation) {
    const invocation = reservation.invocation;
    const current = this.#live.get(invocation.taskId);
    if (current === void 0 || this.#closing)
      return;
    await this.#phase(invocation, current, async () => {
      let failure;
      try {
        const phase = {
          snapshot: () => reservation.snapshot,
          task: () => reservation.task,
          agent: void 0
        };
        const runtime = this.#runtime(invocation, phase);
        await erased(reservation.task).abort(current, runtime, invocation.context);
      } catch (error) {
        failure = { error };
      }
      const message = `Abort handler of task ${invocation.taskId} returned without a terminal outcome`;
      await this.#step(invocation, () => ({ kind: "fault", error: failure?.error ?? new Error(message) }));
    });
  }
  /**
   * One decision on the Session line, before a phase: a decision region (`#region()`) that reads the task's record. A
   * task that is no longer running (rule 1: terminal, `completing`, `waiting`, or `sleeping`) or a closing Harness (rule
   * 2) ends the invocation without a write; otherwise `plan` decides, and a decision that stands is applied: the
   * invocation continues, with `progress` for rule 5, or ends, with a fault written. Ending happens inside the callback,
   * before a fault's Harness cleanup. A rejected step, such as admission after close, also ends the invocation. Its
   * outcome goes to the invocation only, so it is a scheduler commit (`commitInternal()`).
   */
  async #step(invocation, plan, progress) {
    let fault;
    try {
      const continued = await this.#session.commitInternal(async (tx) => {
        const decided = await this.#region(() => {
          const found = this.#liveRecord(invocation.taskId);
          if (found?.state.status !== "running" || this.#closing)
            return { plan: END };
          const current2 = found;
          return { current: current2, plan: plan(current2) };
        });
        const { current } = decided;
        const step = decided.plan;
        if (step.kind === "continue")
          return current;
        if (step.kind === "progress" && progress(tx, current))
          return current;
        this.#end(invocation);
        if (step.kind === "cascade") {
          this.#cascadePending = true;
          this.#scheduleReconcile();
        }
        if (step.kind === "fault") {
          fault = { error: step.error };
          const message = errorMessage(step.error);
          invocation.fault = { status: "faulted", error: { message } };
          await this.#terminate(tx, current, invocation.fault);
        }
        return void 0;
      }, withoutAbortSignal(invocation.context));
      if (fault !== void 0)
        this.#report(fault.error, { kind: "task_faulted", ...this.#aboutTask(invocation, invocation.extension), reason: "threw" }, invocation.context);
      return continued;
    } catch (error) {
      this.#end(invocation);
      this.#failSession(error, invocation.context);
      return void 0;
    }
  }
  /**
   * Write an outcome the scheduler decided. While the task's ordinary owned work is live it holds as `completing` and
   * its Harness cleanup waits for the final commit (spec §5.5, rule 4); otherwise it is terminal with its cleanup.
   */
  async #terminate(tx, record, outcome) {
    await this.#loadScopes(false);
    if (await this.#region(() => this.#hasOwnedLive(record.id, overlayOf(tx)), this.#reloadScopes)) {
      tx.setTask(withState(record, { status: "completing", outcome }));
      return;
    }
    tx.setTask(withState(record, { status: "terminal", outcome }));
    await this.#settleOutcome(tx, record, outcome);
  }
  /**
   * Replace a running task's state with what it committed. A terminal state holds as `completing` while ordinary owned
   * work is live, judged on the commit's candidates, so work the same commit creates below the task counts. A wait is
   * validated first.
   */
  async #commitState(tx, invocation, current, next) {
    if (next.status === "waiting")
      await this.#validateWait(tx, invocation, current, next.on, next.policy);
    if (next.status === "sleeping")
      validateSleep(invocation, current, next);
    if (next.status === "terminal") {
      const overlay = overlayOf(tx);
      await this.#loadScopes(false);
      for (const record of overlay.tasks.values())
        await this.#loadChain(parentOf(record), overlay);
      if (await this.#region(() => this.#hasOwnedLive(current.id, overlayOf(tx)), this.#reloadScopes)) {
        tx.setTask(withState(progressed(current), { status: "completing", outcome: next.outcome }));
        return;
      }
    }
    const { wake: _wake, ...was } = current.state;
    const same = jsonEqual(was, next);
    const state = same ? current.state : next;
    tx.setTask(withState(same ? current : progressed(current), state));
  }
  /**
   * A wait names existing tasks, and `failFast` only tasks the waiter owns. It may not close a cycle in the wait-for
   * graph, whose edges run from each task to what it waits on and to its live ordinary owned work (spec §5.5); waiting
   * on itself or on an owner holding it are the shortest such cycles. An abort handler cannot wait.
   *
   * Invariant: the wait-for graph is acyclic. Only a wait adds an edge between existing tasks, as a new task has only
   * incoming edges, so checking each wait maintains it.
   */
  async #validateWait(tx, invocation, current, on, policy) {
    if (invocation.mode === "abort")
      throw new Error(`Abort handler of task ${current.id} cannot wait`);
    await this.#loadScopes(false);
    const ended = /* @__PURE__ */ new Map();
    for (; ; ) {
      const checked = await this.#region(() => this.#checkWait(current, on, policy, overlayOf(tx), ended), this.#reloadScopes);
      if (checked === void 0)
        return;
      if (checked.kind === "missing") {
        for (const id of checked.missing)
          ended.set(id, await this.#session.lineStorage.task(id, this.#context) ?? null);
        continue;
      }
      throw checked.error;
    }
  }
  /**
   * `#validateWait()`'s decision region: why the wait is refused, `undefined` when it may be stored, or the tasks in
   * `on` it needs from Storage first, when `ended` lacks them.
   */
  #checkWait(current, on, policy, overlay, ended) {
    const targets = [];
    const missing = [];
    for (const id of on) {
      const member = overlay.tasks.get(id) ?? this.#liveRecord(id) ?? ended.get(id);
      if (member === void 0) {
        missing.push(id);
        continue;
      }
      if (member === null)
        return { kind: "refused", error: new Error(`Task ${id} does not exist`) };
      if (policy === "failFast" && member.owner !== current.id) {
        return {
          kind: "refused",
          error: new Error(`Task ${current.id} can wait failFast only on tasks it owns; ${id} is not one`)
        };
      }
      if (member.state.status !== "terminal" && member.owner !== current.id)
        targets.push(id);
    }
    if (missing.length > 0)
      return { kind: "missing", missing };
    if (targets.length === 0)
      return void 0;
    const cycle = this.#waitCycle(current.id, targets, overlay);
    if (cycle === void 0)
      return void 0;
    return {
      kind: "refused",
      error: new Error(`Task ${current.id} cannot wait on ${cycle[0]}: ${[current.id, ...cycle].join(" -> ")} is a wait cycle`)
    };
  }
  /**
   * The path from a member of `on` back to `task` in the wait-for graph, if the wait would close a cycle (spec §5.1).
   * An edge X -> Y means X cannot settle before Y: Y is in the `on` of waiting X that is not abort-marked, or Y is live
   * ordinary owned work of X, which holds X as `completing`. Each task is visited once and each subtree walked once,
   * so a check is bounded by the live work it reaches. Part of a decision region: it records every record it reads.
   * Owned work is found by walks down, which need the chains of every live task loaded.
   */
  #waitCycle(task, on, overlay) {
    const from = /* @__PURE__ */ new Map();
    const walked = /* @__PURE__ */ new Set();
    const pending = [];
    const reach = (id, via) => {
      if (from.has(id))
        return;
      from.set(id, via);
      pending.push(id);
    };
    const path = (end) => {
      const steps = [];
      for (let at = end; at !== void 0; at = from.get(at))
        steps.unshift(at);
      return steps;
    };
    for (const id of on)
      reach(id, void 0);
    for (let id = pending.pop(); id !== void 0; id = pending.pop()) {
      if (id === task)
        return path(id);
      const record = overlay.tasks.get(id) ?? this.#liveRecord(id);
      if (record === void 0 || record.state.status === "terminal")
        continue;
      if (record.state.status === "waiting" && !record.abortRequested) {
        for (const member of record.state.on)
          reach(member, id);
      }
      if (walked.has(id))
        continue;
      walked.add(id);
      const found = [];
      const walk = this.#walkDown(id, { overlay, enter: (below) => !walked.has(below) });
      for (const { id: below, node, live } of walk) {
        if (live === void 0 || node.background)
          continue;
        found.push(below);
        reach(below, id);
      }
      for (const below of found)
        walked.add(below);
    }
    return void 0;
  }
  /** End an invocation: its runtime operations reject from now on, its signal aborts, its watches stop, and its task is free. */
  #end(invocation) {
    if (invocation.ended)
      return;
    invocation.ended = true;
    if (this.#invocations.get(invocation.taskId) === invocation) {
      this.#invocations.delete(invocation.taskId);
      if (this.#live.has(invocation.taskId))
        this.#runnable.add(invocation.taskId);
    }
    for (const watch of invocation.watches)
      void watch.stop();
    for (const disarm of invocation.timers)
      disarm();
    invocation.timers.clear();
    invocation.controller.abort(endedError(invocation));
  }
  /** No live non-background task in the scope; a task whose owner edges are not loaded yet counts as inside. */
  #idle(conversationId) {
    return this.#quiet(conversationId, () => true);
  }
  /**
   * Whether a kept context's conversation is inactive (spec suspendable §8): idle, or with all its live work parked
   * (`parked()`), which holds no invocation however long it waits.
   */
  #inactive(conversationId) {
    return this.#quiet(conversationId, (record) => !parked(record));
  }
  /** No live non-background task in the scope that `counts`; one whose owner edges are not loaded yet counts as inside. */
  #quiet(conversationId, counts) {
    const scope = conversationId === void 0 ? { kind: "roots" } : { kind: "conversation", conversation: conversationId };
    if (conversationId === void 0)
      this.#record(ROOTS_KEY);
    for (const id of this.#unloaded) {
      const record = this.#live.get(id);
      if (record !== void 0 && !record.background && counts(record) && this.#inScope(parentOf(record), scope) !== false) {
        return false;
      }
    }
    const starts = conversationId === void 0 ? this.#roots : [conversationId];
    for (const start of starts) {
      for (const { node, live } of this.#walkDown(conversationNode(start))) {
        if (live !== void 0 && !node.background && counts(live))
          return false;
      }
    }
    return true;
  }
  // ─── Invocation runtime ──────────────────────────────────────────────────
  #runtime(invocation, phase) {
    const agent = () => {
      if (invocation.ended)
        return Promise.reject(endedError(invocation));
      if (phase.agent === void 0) {
        phase.agent = this.#agent(invocation.conversationId, phase.snapshot(), invocation.context);
        phase.agent.catch(() => {
        });
      }
      return phase.agent;
    };
    const hooks = {
      each: async (name, invoke) => {
        for (const { extension, handlers } of agentHooks(await agent(), phase.task().definition.name)) {
          const handler = handlers[name];
          if (typeof handler !== "function")
            continue;
          try {
            await invoke(handler.bind(handlers));
          } catch (error) {
            if (invocation.controller.signal.aborted)
              throw error;
            this.#report(error, { kind: "extension_error", extension, task: reportTask(invocation) }, invocation.context);
          }
        }
      }
    };
    const settings = this.#settings;
    const models = this.#models;
    const runtime = {
      taskId: invocation.taskId,
      conversationId: invocation.conversationId,
      signal: invocation.controller.signal,
      get models() {
        return models();
      },
      agent: (context) => invocation.ended ? Promise.reject(endedError(invocation)) : awaitWithContext(agent(), context),
      get settings() {
        return settings();
      },
      env: (context) => this.#read(invocation, () => this.#env(invocation.conversationId, context)),
      hooks,
      get registry() {
        return phase.snapshot();
      },
      commit: async (change, context, options) => {
        let checkpoint;
        let interrupted2;
        await this.#gated(invocation, async (tx, current) => {
          const next = await change(tx, current);
          if (next !== void 0)
            await this.#commitState(tx, invocation, current, next);
          if (next?.status === "running" && current.state.checkpoint.phase !== next.checkpoint.phase) {
            checkpoint = next.checkpoint.phase;
          }
          if (next?.status === "terminal") {
            const restarts = current.restarts ?? 0;
            const reason = next.outcome.status === "failed" ? interruptionOf(next.outcome.error) : void 0;
            if (reason !== void 0 && next.outcome.status === "failed") {
              interrupted2 = { message: next.outcome.error.message, reason, restarts };
            } else {
              const message = endedByCrashesStates.get(next);
              if (message !== void 0)
                interrupted2 = { message, reason: "restart_limit", restarts };
            }
          }
        }, context, options);
        if (interrupted2 !== void 0) {
          this.#report(new Error(interrupted2.message), {
            kind: "task_interrupted",
            ...this.#aboutTask(invocation, invocation.extension),
            reason: interrupted2.reason,
            restarts: interrupted2.restarts
          }, invocation.context);
        }
        if (checkpoint !== void 0) {
          invocation.context.telemetry.addEvent("pi.durable.checkpoint", {
            phase: checkpoint
          });
        }
      },
      memo: ((name, ...rest) => {
        if (rest.length === 1) {
          return this.#read(invocation, async () => memoOf2(this.#live.get(invocation.taskId), name));
        }
        const candidate = rest[0];
        return this.#gated(invocation, (tx, current) => {
          const winner = memoOf2(current, name);
          if (winner !== void 0)
            return winner;
          tx.setTask({ ...current, memos: { ...current.memos, [name]: candidate } });
          return candidate;
        }, rest[1]);
      }),
      readSignal: ((token, key, _context) => this.#read(invocation, async () => readSignal(this.#live.get(invocation.taskId)?.memos, token, key))),
      sleepUntil: (until, checkpoint, context) => this.#gated(invocation, (tx, current) => this.#commitState(tx, invocation, current, { status: "sleeping", checkpoint, until }), context),
      watchDoc: ((...args) => this.#watchDoc(invocation, args)),
      snapshot: ((...args) => this.#read(invocation, () => sessionMethod(this.#session, "snapshot")(...args))),
      snapshotAsOf: ((...args) => this.#read(invocation, () => sessionMethod(this.#session, "snapshotAsOf")(...args))),
      getTask: ((id, context) => this.#read(invocation, () => this.#session.readOnLine((storage) => storage.task(id, context)))),
      waitForTask: ((id, context) => this.#read(invocation, () => this.waitForTask(id, withAbortSignal(invocation.controller.signal, context)))),
      ownedTasks: (context) => this.#read(invocation, () => this.#session.readOnLine(async () => {
        if (invocation.ended)
          throw endedError(invocation);
        context.abortSignal?.throwIfAborted();
        const owned = await this.#region(() => {
          this.#record(ownedKey(invocation.taskId));
          const records = [];
          for (const node of this.#below.get(invocation.taskId) ?? []) {
            const record = typeof node === "string" ? void 0 : this.#liveRecord(node);
            if (record?.owner === invocation.taskId)
              records.push(record);
          }
          return records;
        });
        return owned.sort((a, b) => a.id - b.id).map((record) => copyJson(record));
      })),
      abortOwned: (id, context) => this.#read(invocation, async () => {
        const bound2 = withAbortSignal(invocation.controller.signal, context);
        const record = await this.#session.readOnLine((storage) => storage.task(id, bound2));
        if (record?.owner !== invocation.taskId) {
          throw new Error(`Task ${id} is not owned by task ${invocation.taskId}`);
        }
        if (record.state.status === "terminal")
          return;
        await this.abort(id, bound2, true);
        await this.waitForTask(id, bound2);
      }),
      outcomes: ((ids, context) => this.#read(invocation, () => this.#session.readOnLine(async (storage) => {
        const outcomes = [];
        for (const id of ids) {
          const state = (await storage.task(id, context))?.state;
          if (state?.status !== "terminal")
            throw new Error(`Task ${id} is not terminal`);
          outcomes.push(state.outcome);
        }
        return outcomes;
      }))),
      conversation: (id, context) => this.#read(invocation, () => this.#conversation(id, {
        signal: invocation.controller.signal,
        check: () => {
          if (invocation.ended)
            throw endedError(invocation);
        }
      }, context)),
      entry: ((...args) => {
        const [token, id, context] = args.length === 2 ? [void 0, args[0], args[1]] : [args[0], args[1], args[2]];
        return this.#read(invocation, async () => {
          const kept = this.#contexts.get(invocation.conversationId);
          const entry2 = (kept === void 0 ? void 0 : rangeEntry(kept.range, id)) ?? (await this.#session.readOnLine((storage) => storage.entry(invocation.conversationId, id, context)))?.entry;
          return token === void 0 || entry2?.kind === token.kind ? entry2 : void 0;
        });
      }),
      entries: (query, limit, cursor, context) => this.#read(invocation, () => this.#session.readOnLine((storage) => storage.scanEntries(conversationEntries(invocation.conversationId, query), limit, cursor, context))),
      context: (conversationId, context, options) => this.#read(invocation, async () => {
        const read2 = await readContextFrom(this.#session, this.#storage, conversationId, context, options?.at, this.#contexts.get(conversationId)?.range);
        const { view: view2 } = read2;
        const range = read2.range?.current === true && this.#session.knownLatestEntryId(conversationId) !== read2.range.bounds.tail ? { ...read2.range, current: false } : read2.range;
        const kept = this.#contexts.get(conversationId);
        if (range !== void 0 && !this.#closing && !invocation.ended && (kept === void 0 || kept.range.bounds.tail <= range.bounds.tail)) {
          if (!this.#inactive(conversationId)) {
            this.#contexts.set(conversationId, { range, idleSince: void 0 });
            this.#idleOrder.delete(conversationId);
          } else if (this.#contextRetentionMs() > 0) {
            const idleSince = kept?.idleSince ?? this.#now();
            const expiresAt = kept?.idleSince !== void 0 && kept.expiresAt !== void 0 ? kept.expiresAt : idleSince + this.#contextRetentionMs();
            this.#contexts.set(conversationId, { range, idleSince, expiresAt });
            if (kept?.idleSince === void 0)
              this.#markIdle(conversationId, idleSince);
            this.#scheduleExpiry();
          }
        }
        return view2;
      }),
      now: () => {
        if (invocation.ended)
          throw endedError(invocation);
        return this.#now();
      },
      setTimer: (callback, delayMs) => {
        if (invocation.ended)
          return () => {
          };
        const disarm = this.#timers.foreground(() => {
          invocation.timers.delete(disarm);
          if (!invocation.ended)
            callback();
        }, delayMs);
        invocation.timers.add(disarm);
        return () => {
          invocation.timers.delete(disarm);
          disarm();
        };
      },
      report: (error, from) => {
        if (invocation.ended)
          throw endedError(invocation);
        const task = reportTask(invocation);
        this.#report(error, from === void 0 ? { kind: "task_error", ...this.#aboutTask(invocation, invocation.extension) } : from.kind === "extension" ? { kind: "extension_error", task, ...optionalExtension(from.extension) } : { kind: "host_error", callback: from.callback, task }, invocation.context);
      }
    };
    providerSessionsByRuntime.set(runtime, this.providerSessionIds);
    closeSignals.set(runtime, this.#closed.signal);
    return runtime;
  }
  /**
   * On the line: wait until every commit admitted before is published, for a decision that reads what cannot be keyed,
   * every live task (open, inspection) or every task a conversation abort reaches.
   */
  async #published() {
    const gate = this.#session.touch(ALL_KEYS);
    if (gate !== void 0)
      await gate;
  }
  /** Run a committed-state read unless the invocation has ended. */
  async #read(invocation, read2) {
    if (invocation.ended)
      throw endedError(invocation);
    return read2();
  }
  /** Commit after rereading the task on the line and gating the invocation. */
  #gated(invocation, change, context, options) {
    if (invocation.ended)
      return Promise.reject(endedError(invocation));
    return this.#session.commitWith(async (tx) => {
      if (invocation.ended)
        throw endedError(invocation);
      if (this.#closing)
        throw closedError(this.#session);
      const current = await this.#region(() => {
        const found = this.#liveRecord(invocation.taskId);
        if (found === void 0)
          throw new Error(`Task ${invocation.taskId} is terminal`);
        if (found.state.status !== "running")
          throw new Error(`Task ${invocation.taskId} is ${found.state.status}`);
        if (invocation.mode === "run" && found.abortRequested) {
          throw new Error(`Task ${invocation.taskId} has a durable abort mark`);
        }
        return found;
      });
      if (invocation.ended)
        throw endedError(invocation);
      return change(tx, current);
    }, context, { conversationId: invocation.conversationId, taskId: invocation.taskId }, options);
  }
  async #watchDoc(invocation, args) {
    if (invocation.ended)
      throw endedError(invocation);
    const watch = await sessionMethod(this.#session, "watchDoc")(...args);
    if (watch === void 0)
      return void 0;
    if (invocation.ended) {
      void watch.stop();
      throw endedError(invocation);
    }
    invocation.watches.add(watch);
    void watch.closed.then(() => invocation.watches.delete(watch));
    return watch;
  }
};
var closeSignals = /* @__PURE__ */ new WeakMap();
function closeSignal(runtime) {
  return closeSignals.get(runtime);
}
var REGISTRY = { kind: "host_error", callback: "registry" };
var SETTINGS = { kind: "host_error", callback: "settings" };
var ON_WAKE = { kind: "host_error", callback: "onWake" };
var TELEMETRY2 = { kind: "host_error", callback: "telemetry" };
function installerOf(snapshot, task) {
  if (task === void 0)
    return void 0;
  return snapshot.installed().findLast((installed) => installed.tasks?.includes(task) === true)?.name;
}
function reportTask(task) {
  return { id: task.taskId, kind: task.kind, conversationId: task.conversationId };
}
function recordTask(record) {
  return { taskId: record.id, kind: record.kind, conversationId: record.conversationId };
}
var endedByCrashesStates = /* @__PURE__ */ new WeakMap();
function endedByCrashes(state, message) {
  endedByCrashesStates.set(state, message);
  return state;
}
function interruptionOf(error) {
  const detail = error.detail;
  if (typeof detail !== "object" || detail === null || Array.isArray(detail))
    return void 0;
  return detail.reason === "restart_limit" || detail.reason === "interrupted" ? detail.reason : void 0;
}
function withAbortMark(record, reason) {
  const { abortReason: _reason, restarts: _restarts, ...rest } = record;
  return { ...rest, abortRequested: true, ...reason === void 0 ? {} : { abortReason: reason } };
}
function cancellationIntent(record) {
  return record.state.status !== "terminal" && (record.abortRequested || failedOutcome(record));
}
function intentChanges(previous, next) {
  return (previous?.abortRequested ?? false) !== next.abortRequested || previous?.abortReason !== next.abortReason || (previous !== void 0 && failedOutcome(previous)) !== failedOutcome(next) || (previous !== void 0 && cancellationIntent(previous)) !== cancellationIntent(next);
}
function failedOutcome(record) {
  const state = record.state;
  return (state.status === "completing" || state.status === "terminal") && state.outcome.status !== "completed";
}
function parentOf(node) {
  return node.owner !== void 0 ? { kind: "task", task: node.owner } : { kind: "conversation", conversation: node.conversationId };
}
function nodeOf(record) {
  return {
    conversationId: record.conversationId,
    ...record.owner === void 0 ? {} : { owner: record.owner },
    background: record.background
  };
}
function overlayOf(tx) {
  const tasks = new Map(tx.stagedTasks().map((record) => [record.id, record]));
  const edges = new Map(tx.stagedConversations().map((record) => [record.id, record.owner?.taskId ?? null]));
  return { tasks, edges };
}
function addTo(map2, key, value2) {
  const values = map2.get(key);
  if (values === void 0)
    map2.set(key, /* @__PURE__ */ new Set([value2]));
  else
    values.add(value2);
}
function deleteFrom(map2, key, value2) {
  const values = map2.get(key);
  if (values === void 0)
    return;
  values.delete(value2);
  if (values.size === 0)
    map2.delete(key);
}
function memoOf2(record, name) {
  const memos = record?.memos;
  return memos !== void 0 && Object.hasOwn(memos, name) ? memos[name] : void 0;
}
function sessionMethod(session, name) {
  return session[name].bind(session);
}
function missingMigration(record, definition) {
  return new Error(`Task ${record.kind} version ${definition.version} has no migration from ${record.version}`);
}
function erased(task) {
  return task.definition;
}
function endedError(invocation) {
  return new Error(`Task ${invocation.taskId} invocation has ended`);
}
function progressed(record) {
  if (record.restarts === void 0)
    return record;
  const { restarts: _restarts, ...rest } = record;
  return rest;
}
function withState(record, state) {
  if (state.status !== "terminal" && state.status !== "completing")
    return { ...record, state };
  const { memos: _memos, restarts: _restarts, ...rest } = record;
  return { ...rest, state };
}
function outdatedReason(task, record) {
  if (task === void 0)
    return "missing_task";
  return task.definition.version < record.version ? "task_too_old" : "migration_failed";
}
function canReserve(task, record) {
  const definition = task.definition;
  return definition.version === record.version || definition.version > record.version && definition.migrate !== void 0;
}
function validateSleep(invocation, current, next) {
  if (invocation.mode === "abort")
    throw new Error(`Abort handler of task ${current.id} cannot sleep`);
  const until = next.until;
  if (until !== void 0 && (typeof until !== "number" || !Number.isFinite(until) || until < 0)) {
    throw new Error(`Task ${current.id} cannot sleep until ${until}: not a time in milliseconds`);
  }
  checkSleep(next, current.memos, current.id);
}
function parked(record) {
  const status = record.state.status;
  return status === "sleeping" || status === "waiting" || status === "completing";
}
function asleep(record, now) {
  const state = record.state;
  return state.status === "sleeping" && !record.abortRequested && !sleepDue(state, record.memos, now);
}
function reserved(record, woke) {
  const state = record.state;
  if (woke !== void 0) {
    const woken = { ...record, memos: { ...record.memos, ...woke.memos } };
    return withState(woken, { status: "running", checkpoint: state.checkpoint, wake: woke.wake });
  }
  if (state.status === "pending" || state.status === "running")
    return withState(record, { ...state, status: "running" });
  return withState(record, { status: "running", checkpoint: state.checkpoint });
}
function pendingAgain(record, running) {
  return withState(record, { ...running, status: "pending" });
}
function jsonEqual(left, right) {
  if (left === right)
    return true;
  if (typeof left !== "object" || typeof right !== "object" || left === null || right === null)
    return false;
  if (Array.isArray(left) || Array.isArray(right)) {
    if (!Array.isArray(left) || !Array.isArray(right) || left.length !== right.length)
      return false;
    return left.every((value2, index) => jsonEqual(value2, right[index]));
  }
  const keys = Object.keys(left);
  if (keys.length !== Object.keys(right).length)
    return false;
  return keys.every((key) => Object.hasOwn(right, key) && jsonEqual(left[key], right[key]));
}

// node_modules/@earendil-works/chord/dist/output.js
var NEWLINE = 10;
var INVALID_OUTPUT = /[\x00-\x08\x0b-\x1f\ufff9-\ufffb]/g;
var ESCAPE_SEQUENCE = /\x1b[\]PX^_][^\x07\x1b]*(?:\x07|\x1b\\)|\x1b\[[\x30-\x3f]*[\x20-\x2f]*[\x40-\x7e]|\x1b[\x20-\x2f]*[\x30-\x7e]/g;
var encoder = new TextEncoder();
var decoder = new TextDecoder("utf-8", { ignoreBOM: true });
function sanitizeOutput(text) {
  return text.replace(ESCAPE_SEQUENCE, "").replace(INVALID_OUTPUT, "");
}
function boundOutput(text, limits) {
  const bytes2 = encoder.encode(text);
  const [from, to] = limits.retain === "head" ? headRange(bytes2, limits) : tailRange(bytes2, limits);
  const kept = bytes2.subarray(from, to);
  return {
    text: kept.length === bytes2.length ? text : decoder.decode(kept),
    bytes: kept.length,
    droppedBytes: bytes2.length - kept.length,
    droppedLines: lineCount(bytes2) - lineCount(kept)
  };
}
function headRange(bytes2, limits) {
  if (limits.maxLines === 0 || limits.maxBytes === 0)
    return [0, 0];
  let end = bytes2.length;
  let lines2 = 0;
  for (let index = bytes2.indexOf(NEWLINE); index !== -1; index = bytes2.indexOf(NEWLINE, index + 1)) {
    if (++lines2 === limits.maxLines) {
      end = index + 1;
      break;
    }
  }
  if (end > limits.maxBytes) {
    const newline = bytes2.lastIndexOf(NEWLINE, limits.maxBytes - 1);
    end = newline === -1 ? characterEnd(bytes2, limits.maxBytes) : newline + 1;
  }
  return [0, end];
}
function tailRange(bytes2, limits) {
  if (limits.maxLines === 0 || limits.maxBytes === 0)
    return [bytes2.length, bytes2.length];
  const last = bytes2[bytes2.length - 1] === NEWLINE ? bytes2.length - 2 : bytes2.length - 1;
  let start = 0;
  let lines2 = 1;
  for (let index = last < 0 ? -1 : bytes2.lastIndexOf(NEWLINE, last); index !== -1; ) {
    if (lines2 === limits.maxLines) {
      start = index + 1;
      break;
    }
    lines2++;
    index = index === 0 ? -1 : bytes2.lastIndexOf(NEWLINE, index - 1);
  }
  if (bytes2.length - start > limits.maxBytes) {
    const from = bytes2.length - limits.maxBytes;
    const newline = bytes2.indexOf(NEWLINE, from - 1);
    start = newline !== -1 && newline + 1 < bytes2.length ? newline + 1 : characterStart(bytes2, from);
  }
  return [start, bytes2.length];
}
function characterEnd(bytes2, index) {
  let end = index;
  while (end > 0 && ((bytes2[end] ?? 0) & 192) === 128)
    end--;
  return end;
}
function characterStart(bytes2, index) {
  let start = index;
  while (start < bytes2.length && ((bytes2[start] ?? 0) & 192) === 128)
    start++;
  return start;
}
function lineCount(bytes2) {
  if (bytes2.length === 0)
    return 0;
  let newlines = 0;
  for (let index = bytes2.indexOf(NEWLINE); index !== -1; index = bytes2.indexOf(NEWLINE, index + 1))
    newlines++;
  return newlines + (bytes2[bytes2.length - 1] === NEWLINE ? 0 : 1);
}
var OutputBuffer = class {
  #limits;
  /**
   * Decoder of byte chunks. A string chunk or a skip ends an incomplete character of earlier bytes (it becomes U+FFFD);
   * the next byte chunk then starts a new character. As in `StreamDecoder`, only a byte-order mark at the very start of
   * the output is dropped, never a U+FEFF later in it.
   */
  #decoder = new TextDecoder("utf-8", { ignoreBOM: true });
  #started = false;
  /** Stored chunks: for head the start of the stream, for tail a suffix that still contains the next window. */
  #chunks = [];
  #storedBytes = 0;
  #storedNewlines = 0;
  #full = false;
  #totalBytes = 0;
  #totalNewlines = 0;
  #endsWithNewline = true;
  constructor(limits) {
    this.#limits = limits;
  }
  /** Bytes currently held; bounded by the limits plus one chunk. */
  get storedBytes() {
    return this.#storedBytes;
  }
  /**
   * Accept a chunk; returns whether anything was accepted. `skipped` is output omitted right before the chunk, which
   * must be more than the tail window by at least one byte or line; only tail retention accepts it.
   */
  push(chunk, skipped) {
    const pending = typeof chunk === "string" || skipped !== void 0 ? this.#decoder.decode() : "";
    let text = typeof chunk === "string" ? chunk : this.#decoder.decode(chunk, { stream: true });
    const first = !this.#started && pending === "" && skipped === void 0;
    if (pending !== "" || text !== "" || skipped !== void 0)
      this.#started = true;
    if (first && typeof chunk !== "string" && text.startsWith("\uFEFF"))
      text = text.slice(1);
    if (skipped === void 0)
      return this.#accept(pending + text);
    if (this.#limits.retain !== "tail")
      throw new Error("Skipped output requires tail retention");
    this.#accept(pending);
    this.#skip(skipped);
    this.#accept(text);
    return true;
  }
  /** Count omitted output; nothing stored before it can be in the window once the text after it arrives. */
  #skip(skipped) {
    if (skipped.bytes === 0)
      return;
    this.#totalBytes += skipped.bytes;
    this.#totalNewlines += skipped.newlines;
    this.#endsWithNewline = skipped.endsWithNewline;
    this.#chunks = [];
    this.#storedBytes = 0;
    this.#storedNewlines = 0;
  }
  /** Flush an incomplete trailing character as a replacement character; call when the stream ends. */
  end() {
    this.#accept(this.#decoder.decode());
  }
  #accept(text) {
    if (text.length === 0)
      return false;
    const bytes2 = utf8ByteLength(text);
    const newlines = countNewlines(text);
    this.#totalBytes += bytes2;
    this.#totalNewlines += newlines;
    this.#endsWithNewline = text.endsWith("\n");
    if (this.#full)
      return true;
    this.#chunks.push({ text, bytes: bytes2, newlines });
    this.#storedBytes += bytes2;
    this.#storedNewlines += newlines;
    if (this.#limits.retain === "head") {
      this.#full = this.#storedBytes > this.#limits.maxBytes || this.#storedNewlines >= this.#limits.maxLines;
      return true;
    }
    while (this.#chunks.length > 1) {
      const first = this.#chunks[0];
      const bytesAfter = this.#storedBytes - first.bytes;
      const newlinesAfter = this.#storedNewlines - first.newlines;
      if (bytesAfter <= this.#limits.maxBytes + 1 && newlinesAfter <= this.#limits.maxLines + 1)
        break;
      this.#chunks.shift();
      this.#storedBytes = bytesAfter;
      this.#storedNewlines = newlinesAfter;
    }
    return true;
  }
  /** Retained, sanitized output and what the limits dropped from the whole stream. */
  snapshot() {
    const stored = this.#chunks.length === 1 ? this.#chunks[0].text : this.#chunks.map((chunk) => chunk.text).join("");
    const kept = boundOutput(stored, this.#limits);
    const storedLines = lines(this.#storedNewlines, stored === "" || stored.endsWith("\n"));
    const keptLines = storedLines - kept.droppedLines;
    if (this.#limits.retain === "tail" || this.#chunks.length > 1) {
      const text = this.#limits.retain === "tail" ? tailMargin(stored, this.#limits) : stored;
      const bytes2 = this.#limits.retain === "tail" ? utf8ByteLength(text) : this.#storedBytes;
      this.#chunks = text === "" ? [] : [{ text, bytes: bytes2, newlines: countNewlines(text) }];
      this.#storedBytes = bytes2;
      this.#storedNewlines = this.#chunks[0]?.newlines ?? 0;
    }
    return {
      text: sanitizeOutput(kept.text),
      droppedBytes: this.#totalBytes - kept.bytes,
      droppedLines: lines(this.#totalNewlines, this.#endsWithNewline) - keptLines
    };
  }
};
function tailMargin(text, limits) {
  const bytes2 = encoder.encode(text);
  const byteStart = bytes2.length > limits.maxBytes ? characterEnd(bytes2, bytes2.length - limits.maxBytes - 1) : 0;
  let lineStart = 0;
  let newlines = 0;
  for (let index = bytes2.lastIndexOf(NEWLINE); index !== -1; index = bytes2.lastIndexOf(NEWLINE, index - 1)) {
    if (++newlines > limits.maxLines) {
      lineStart = index;
      break;
    }
    if (index === 0)
      break;
  }
  const start = Math.max(byteStart, lineStart);
  return start === 0 ? text : decoder.decode(bytes2.subarray(start));
}
function lines(newlines, terminated) {
  return newlines + (terminated ? 0 : 1);
}
var runtimeBuffer = globalThis.Buffer;
var nonAsciiPattern = /[^\x00-\x7f]/;
function utf8ByteLength(content) {
  if (runtimeBuffer)
    return runtimeBuffer.byteLength(content, "utf8");
  const firstNonAscii = content.search(nonAsciiPattern);
  if (firstNonAscii === -1)
    return content.length;
  let bytes2 = firstNonAscii;
  for (let i = firstNonAscii; i < content.length; i++) {
    const code = content.charCodeAt(i);
    if (code <= 127)
      bytes2 += 1;
    else if (code <= 2047)
      bytes2 += 2;
    else if (code >= 55296 && code <= 56319 && i + 1 < content.length) {
      const next = content.charCodeAt(i + 1);
      if (next >= 56320 && next <= 57343) {
        bytes2 += 4;
        i++;
      } else
        bytes2 += 3;
    } else
      bytes2 += 3;
  }
  return bytes2;
}
function countNewlines(text) {
  let count = 0;
  for (let index = text.indexOf("\n"); index !== -1; index = text.indexOf("\n", index + 1))
    count++;
  return count;
}
var PROGRESS_BYTES_PER_SECOND = 100 * 1024;
var SYSTEM_CLOCK = {
  now: () => Date.now(),
  setTimer: (callback, delayMs) => {
    const timer = setTimeout(callback, delayMs);
    return () => clearTimeout(timer);
  }
};
var Progress = class {
  #write;
  #onError;
  #minIntervalMs;
  #clock;
  #waiters = [];
  #timer;
  #inFlight;
  #nextAt = 0;
  #dirty = false;
  #stopped = false;
  constructor(write, onError, minIntervalMs, clock = SYSTEM_CLOCK) {
    this.#write = write;
    this.#onError = onError;
    this.#minIntervalMs = minIntervalMs;
    this.#clock = clock;
  }
  /** Schedule a commit. */
  mark() {
    this.#dirty = true;
    this.#schedule();
  }
  /** Schedule a commit; the promise settles with the commit that includes this change. */
  markAndWait() {
    const waiter = Promise.withResolvers();
    this.#waiters.push(waiter);
    this.mark();
    return waiter.promise;
  }
  /** Stop committing and wait for the commit in flight; returns the waiters the final commit must settle. */
  async stop() {
    this.#stopped = true;
    this.#timer?.();
    this.#timer = void 0;
    await this.#inFlight;
    return this.#waiters.splice(0);
  }
  #schedule() {
    if (this.#stopped || this.#timer !== void 0 || this.#inFlight !== void 0)
      return;
    const wait = this.#nextAt - this.#clock.now();
    if (wait <= 0)
      this.#flush();
    else
      this.#timer = this.#clock.setTimer(() => {
        this.#timer = void 0;
        this.#schedule();
      }, wait);
  }
  #flush() {
    if (this.#stopped || !this.#dirty)
      return;
    this.#dirty = false;
    const waiters = this.#waiters.splice(0);
    const started = this.#clock.now();
    this.#inFlight = this.#write().then((bytes2) => {
      this.#nextAt = started + Math.max(this.#minIntervalMs, bytes2 * 1e3 / PROGRESS_BYTES_PER_SECOND);
      for (const waiter of waiters)
        waiter.resolve();
    }, (error) => {
      this.#nextAt = started + this.#minIntervalMs;
      for (const waiter of waiters)
        waiter.reject(error);
      this.#onError(error);
    }).finally(() => {
      this.#inFlight = void 0;
      if (this.#dirty)
        this.#schedule();
    });
  }
};

// node_modules/@earendil-works/pi-schema/dist/formats/typebox/date.js
var DAYS = [0, 31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
var DATE = /^(\d\d\d\d)-(\d\d)-(\d\d)$/;
function IsLeapYear(year) {
  return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
}
function IsDate(value2) {
  const matches = DATE.exec(value2);
  if (!matches)
    return false;
  const year = +matches[1];
  const month = +matches[2];
  const day = +matches[3];
  return month >= 1 && month <= 12 && day >= 1 && day <= (month === 2 && IsLeapYear(year) ? 29 : DAYS[month]);
}

// node_modules/@earendil-works/pi-schema/dist/formats/typebox/time.js
var TIME = /^(\d\d):(\d\d):(\d\d)(?:\.\d+)?(?:([Zz])|([+-])(\d\d):(\d\d))?$/;
function IsTime(value2, strictTimeZone = true) {
  const matches = TIME.exec(value2);
  if (!matches)
    return false;
  if (strictTimeZone && !matches[4] && !matches[5])
    return false;
  const hr = +matches[1];
  const min = +matches[2];
  const sec = +matches[3];
  if (hr > 23 || min > 59 || sec > 60)
    return false;
  if (matches[5]) {
    const tzH2 = +matches[6];
    const tzM2 = +matches[7];
    if (tzH2 > 23 || tzM2 > 59)
      return false;
  }
  if (sec < 60)
    return true;
  const tzSign = matches[5] === "-" ? -1 : 1;
  const tzH = +(matches[6] || 0);
  const tzM = +(matches[7] || 0);
  const totalUtcMin = hr * 60 + min - tzSign * (tzH * 60 + tzM);
  return (totalUtcMin % 1440 + 1440) % 1440 === 1439;
}

// node_modules/@earendil-works/pi-schema/dist/formats/typebox/date_time.js
function IsDateTime(value2) {
  const dateTime = value2.split(/T/i);
  return dateTime.length === 2 && IsDate(dateTime[0]) && IsTime(dateTime[1]);
}

// node_modules/@earendil-works/pi-schema/dist/formats/typebox/duration.js
var Duration = /^P((\d+Y(\d+M(\d+D)?)?|\d+M(\d+D)?|\d+D)(T(\d+H(\d+M(\d+S)?)?|\d+M(\d+S)?|\d+S))?|T(\d+H(\d+M(\d+S)?)?|\d+M(\d+S)?|\d+S)|\d+W)$/;
function IsDuration(value2) {
  return Duration.test(value2);
}

// node_modules/@earendil-works/pi-schema/dist/formats/typebox/email.js
var Email = /^(?:[a-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[a-z0-9!#$%&'*+/=?^_`{|}~-]+)*|"(?:[^"\\]|\\[\x20-\x7e])*")@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)*|\[(?:IPv6:[a-f0-9:]+|(?:25[0-5]|2[0-4][0-9]|1[0-9]{2}|[1-9]?[0-9])(?:\.(?:25[0-5]|2[0-4][0-9]|1[0-9]{2}|[1-9]?[0-9])){3})\])$/i;
function IsEmail(value2) {
  return Email.test(value2);
}

// node_modules/@earendil-works/pi-schema/dist/formats/typebox/idna/pattern/pattern.js
var RE_RULE_HYPHEN_PLACEMENT = /^(?!-).*(?<!-)$/;
var RE_RULE_NOT_RESERVED_ACE = /^(?!..--)/;
var RE_ASCII_LDH = /^[a-zA-Z0-9-]*$/;
var RE_ASCII = new RegExp("^\\p{ASCII}*$", "u");
var RE_NON_ASCII = /[^\p{ASCII}]/u;
var RE_ASCII_DIGIT = /[0-9]/;
var RE_ARABIC_INDIC_DIGIT = /[\u{0660}-\u{0669}]/u;
var RE_EXT_ARABIC_INDIC_DIGIT = /[\u{06f0}-\u{06f9}]/u;
var RE_COMMON_SEPARATOR = /[\u{002e}\u{002c}\u{003a}\u{002f}]/u;
var RE_EUROPEAN_SEPARATOR = /[\u{002d}\u{002b}]/u;
var RE_MARK_NONSPACING = new RegExp("\\p{Mn}", "u");
var RE_MARK_SPACING_COMBINING = new RegExp("\\p{Mc}", "u");
var RE_MARK_ENCLOSING = new RegExp("\\p{Me}", "u");
var RE_COMBINING_MARK = /[\p{Mn}\p{Mc}\p{Me}]/u;
var RE_LETTER = new RegExp("\\p{L}", "u");
var RE_NUMBER_DECIMAL = new RegExp("\\p{Nd}", "u");
var RE_SCRIPT_GREEK = new RegExp("\\p{Script=Greek}", "u");
var RE_SCRIPT_HEBREW = new RegExp("\\p{Script=Hebrew}", "u");
var RE_SCRIPT_JAPANESE = /[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}]/u;
var RE_SCRIPT_ARABIC_LETTER = /[\p{Script=Arabic}\p{Script=Syriac}\p{Script=Thaana}\p{Script=Mandaic}]/u;
var RE_VIRAMA = /[\u{094d}\u{09cd}\u{0a4d}\u{0acd}\u{0b4d}\u{0bcd}\u{0c4d}\u{0ccd}\u{0d3b}\u{0d3c}\u{0d4d}\u{0dca}\u{1b44}\u{1baa}\u{1bab}\u{a9c0}\u{11046}\u{1107f}\u{110b9}\u{11133}\u{11134}\u{111c0}\u{11235}\u{1134d}\u{11442}\u{114c2}\u{115bf}\u{1163f}\u{116b6}\u{11c3f}\u{11d44}\u{11d45}]/u;
var RE_RFC5892_DISALLOWED = /[\u{0640}\u{07fa}\u{302e}\u{302f}\u{3031}\u{3032}\u{3033}\u{3034}\u{3035}\u{303b}]/u;
var RE_CONTEXTO_EXCEPTIONS = /[\u{00b7}\u{0375}\u{05f3}\u{05f4}\u{200c}\u{200d}\u{30fb}]/u;
var RE_PVALID_EXCEPTIONS = /[\u{00df}\u{03c2}\u{06fd}\u{06fe}\u{0f0b}\u{3007}]/u;
var RE_EUROPEAN_NUMBER = new RegExp([RE_ASCII_DIGIT, RE_EXT_ARABIC_INDIC_DIGIT].map((regexp) => regexp.source).join("|"), "u");
var RE_PERMITTED_CATEGORY = new RegExp([
  RE_LETTER,
  RE_EUROPEAN_SEPARATOR,
  RE_COMMON_SEPARATOR,
  RE_NUMBER_DECIMAL,
  RE_MARK_NONSPACING,
  RE_MARK_SPACING_COMBINING,
  RE_CONTEXTO_EXCEPTIONS,
  RE_PVALID_EXCEPTIONS
].map((regexp) => regexp.source).join("|"), "u");

// node_modules/@earendil-works/pi-schema/dist/formats/typebox/idna/label/ascii.js
function IsAsciiLabel(value2) {
  return RE_RULE_HYPHEN_PLACEMENT.test(value2) && RE_RULE_NOT_RESERVED_ACE.test(value2) && RE_ASCII_LDH.test(value2);
}

// node_modules/@earendil-works/pi-schema/dist/formats/typebox/idna/format/puny.js
var PUNYCODE_BASE = 36;
var PUNYCODE_TMIN = 1;
var PUNYCODE_TMAX = 26;
var PUNYCODE_SKEW = 38;
var PUNYCODE_DAMP = 700;
var PUNYCODE_INITIAL_BIAS = 72;
var PUNYCODE_INITIAL_N = 128;
function ThrowDontCare() {
  throw null;
}
function IsAcePrefixed(value2) {
  return value2.toLowerCase().startsWith("xn--");
}
function Adapt(delta, numPoints, firstTime) {
  delta = firstTime ? Math.floor(delta / PUNYCODE_DAMP) : delta >> 1;
  delta += Math.floor(delta / numPoints);
  let k = 0;
  while (delta > (PUNYCODE_BASE - PUNYCODE_TMIN) * PUNYCODE_TMAX >> 1) {
    delta = Math.floor(delta / (PUNYCODE_BASE - PUNYCODE_TMIN));
    k += PUNYCODE_BASE;
  }
  return k + Math.floor((PUNYCODE_BASE - PUNYCODE_TMIN + 1) * delta / (delta + PUNYCODE_SKEW));
}
function Decode(value2) {
  const output = [];
  let n = PUNYCODE_INITIAL_N;
  let i = 0;
  let bias = PUNYCODE_INITIAL_BIAS;
  const delimIdx = value2.lastIndexOf("-");
  if (delimIdx > 0) {
    for (let j = 0; j < delimIdx; j++) {
      const cp = value2.charCodeAt(j);
      if (cp >= 128)
        ThrowDontCare();
      output.push(cp);
    }
  }
  let inIdx = delimIdx < 0 ? 0 : delimIdx + 1;
  while (inIdx < value2.length) {
    const oldi = i;
    let w = 1;
    let k = PUNYCODE_BASE;
    while (true) {
      if (inIdx >= value2.length)
        ThrowDontCare();
      const ch = value2.charCodeAt(inIdx++);
      let digit;
      if (ch >= 97 && ch <= 122)
        digit = ch - 97;
      else if (ch >= 48 && ch <= 57)
        digit = ch - 48 + 26;
      else
        ThrowDontCare();
      i += digit * w;
      const t = k <= bias ? PUNYCODE_TMIN : k >= bias + PUNYCODE_TMAX ? PUNYCODE_TMAX : k - bias;
      if (digit < t)
        break;
      w *= PUNYCODE_BASE - t;
      k += PUNYCODE_BASE;
    }
    const outLen = output.length + 1;
    bias = Adapt(i - oldi, outLen, oldi === 0);
    n += Math.floor(i / outLen);
    i %= outLen;
    output.splice(i, 0, n);
    i++;
  }
  return String.fromCodePoint(...output);
}
function DigitToChar(digit) {
  return digit < 26 ? String.fromCharCode(digit + 97) : String.fromCharCode(digit - 26 + 48);
}
var RE_REPLACE_NON_ASCII = new RegExp(RE_NON_ASCII.source, "gu");
function Encode(input) {
  const basic = input.replace(RE_REPLACE_NON_ASCII, "");
  const basicLength = basic.length;
  const result = basicLength > 0 ? [basic, "-"] : [];
  const codePoints2 = Array.from(input, (char) => char.codePointAt(0));
  let n = PUNYCODE_INITIAL_N;
  let delta = 0;
  let bias = PUNYCODE_INITIAL_BIAS;
  let handledCPCount = basicLength;
  while (handledCPCount < codePoints2.length) {
    let m = Infinity;
    for (const cp of codePoints2) {
      if (cp >= n && cp < m)
        m = cp;
    }
    delta += (m - n) * (handledCPCount + 1);
    n = m;
    for (const cp of codePoints2) {
      if (cp < n)
        delta++;
      if (cp === n) {
        let q = delta;
        for (let k = PUNYCODE_BASE; ; k += PUNYCODE_BASE) {
          const t = k <= bias ? PUNYCODE_TMIN : k >= bias + PUNYCODE_TMAX ? PUNYCODE_TMAX : k - bias;
          if (q < t)
            break;
          const digit = t + (q - t) % (PUNYCODE_BASE - t);
          result.push(DigitToChar(digit));
          q = Math.floor((q - t) / (PUNYCODE_BASE - t));
        }
        result.push(DigitToChar(q));
        bias = Adapt(delta, handledCPCount + 1, handledCPCount === basicLength);
        delta = 0;
        handledCPCount++;
      }
    }
    delta++;
    n++;
  }
  return result.join("");
}

// node_modules/@earendil-works/pi-schema/dist/formats/typebox/idna/format/bidi.js
var RE_RTL_ALLOWED = /^(?:R|AL|AN|EN|ES|CS|ET|ON|BN|NSM)$/;
var RE_LTR_ALLOWED = /^(?:L|EN|ES|CS|ET|ON|BN|NSM)$/;
var RE_RTL_CLASSES = /^(?:R|AL|AN)$/;
function HasBidiChars(value2) {
  if (IsAcePrefixed(value2)) {
    try {
      return HasRightToLeftCharacters(Decode(value2.slice(4).toLowerCase()));
    } catch {
      return false;
    }
  }
  return HasRightToLeftCharacters(value2);
}
function GetBidiClass(codePoint) {
  const char = String.fromCodePoint(codePoint);
  return RE_EUROPEAN_NUMBER.test(char) ? "EN" : RE_ARABIC_INDIC_DIGIT.test(char) ? "AN" : (
    // Pattern.RE_EUROPEAN_SEPARATOR.test(char) ? 'ES' : // (no-spec-coverage)
    // Pattern.RE_COMMON_SEPARATOR.test(char) ? 'CS' : // (no-spec-coverage)
    RE_MARK_NONSPACING.test(char) ? "NSM" : RE_SCRIPT_HEBREW.test(char) ? "R" : RE_SCRIPT_ARABIC_LETTER.test(char) ? "AL" : RE_LETTER.test(char) ? "L" : "ON"
  );
}
function HasRightToLeftCharacters(value2) {
  for (const ch of value2)
    if (RE_RTL_CLASSES.test(GetBidiClass(ch.codePointAt(0))))
      return true;
  return false;
}
function SatisfiesBidiRule(value2) {
  let isRtl = false;
  let allowed = RE_LTR_ALLOWED;
  let sawEN = false;
  let sawAN = false;
  let isFirst = true;
  for (const ch of value2) {
    const bidiClass = GetBidiClass(ch.codePointAt(0));
    if (isFirst) {
      if (bidiClass !== "L" && bidiClass !== "R" && bidiClass !== "AL")
        return false;
      isRtl = bidiClass === "R" || bidiClass === "AL";
      allowed = isRtl ? RE_RTL_ALLOWED : RE_LTR_ALLOWED;
      isFirst = false;
    }
    if (!allowed.test(bidiClass))
      return false;
    if (bidiClass === "EN")
      sawEN = true;
    else if (bidiClass === "AN")
      sawAN = true;
  }
  if (isRtl && sawEN && sawAN)
    return false;
  return true;
}

// node_modules/@earendil-works/pi-schema/dist/formats/typebox/idna/label/unicode.js
function ExceedsMaxALabelLength(value2) {
  return RE_NON_ASCII.test(value2) && Encode(value2).length + 4 > 63;
}
function HasInvalidHyphens(chars) {
  if (chars[0] === "-" || chars[chars.length - 1] === "-")
    return true;
  return chars.slice(2).join("").startsWith("--");
}
function IsUnicodeLabel(value2) {
  if (ExceedsMaxALabelLength(value2))
    return false;
  if (HasRightToLeftCharacters(value2) && !SatisfiesBidiRule(value2))
    return false;
  const chars = [...value2];
  const codePoints2 = chars.map((c) => c.codePointAt(0));
  const length = codePoints2.length;
  if (HasInvalidHyphens(chars))
    return false;
  if (RE_COMBINING_MARK.test(chars[0]))
    return false;
  let hasJapanese = false;
  for (let i = 0; i < length; i++) {
    const codePoint = codePoints2[i];
    const char = chars[i];
    if (RE_RFC5892_DISALLOWED.test(char))
      return false;
    if (!RE_PERMITTED_CATEGORY.test(char))
      return false;
    if (RE_SCRIPT_JAPANESE.test(char))
      hasJapanese = true;
    const prev = codePoints2[i - 1], next = codePoints2[i + 1];
    switch (codePoint) {
      case 183:
        if (prev !== 108 || next !== 108)
          return false;
        break;
      // MIDDLE DOT (Catalan)
      case 885:
        if (!next || !RE_SCRIPT_GREEK.test(chars[i + 1]))
          return false;
        break;
      // Greek KERAIA
      case 1523:
      case 1524:
        if (!prev || !RE_SCRIPT_HEBREW.test(chars[i - 1]))
          return false;
        break;
      // Hebrew GERESH
      case 8204:
        if (!prev || prev < 128 && !RE_VIRAMA.test(chars[i - 1]))
          return false;
        break;
      case 8205:
        if (!prev || !RE_VIRAMA.test(chars[i - 1]))
          return false;
        break;
      case 12539:
        break;
    }
  }
  if (value2.includes("\u30FB") && !hasJapanese)
    return false;
  return true;
}

// node_modules/@earendil-works/pi-schema/dist/formats/typebox/idna/label/puny.js
function IsPunyLabel(value2) {
  if (!IsAcePrefixed(value2))
    return false;
  try {
    const body = value2.slice(4).toLowerCase();
    if (body.lastIndexOf("-") === 0)
      return false;
    const decoded = Decode(body);
    if (!RE_NON_ASCII.test(decoded))
      return false;
    return IsUnicodeLabel(decoded);
  } catch {
    return false;
  }
}

// node_modules/@earendil-works/pi-schema/dist/formats/typebox/idna/hostname.js
function IsValidLabelLength(value2) {
  return value2.length > 0 && value2.length <= 63;
}
function IsLabel(value2) {
  return IsValidLabelLength(value2) && (IsPunyLabel(value2) || IsAsciiLabel(value2));
}
function IsHostname(value2) {
  if (value2.length === 0 || value2.length > 253)
    return false;
  if (value2.charCodeAt(value2.length - 1) === 46)
    return false;
  return value2.split(".").every((label) => IsLabel(label));
}

// node_modules/@earendil-works/pi-schema/dist/formats/typebox/idna/idn-hostname.js
function IsValidLabelLength2(value2) {
  return value2.length > 0 && value2.length <= 63;
}
function IsLabel2(value2) {
  return IsValidLabelLength2(value2) && (IsPunyLabel(value2) || IsUnicodeLabel(value2));
}
function NormalizeHostname(value2) {
  return value2.replace(/[\uff01-\uff5e]/g, (char) => String.fromCharCode(char.charCodeAt(0) - 65248)).normalize("NFC").replace(/[\u00ad\u034f\u180b-\u180d\u200b\ufe00-\ufe0f\u{e0100}-\u{e01ef}]/gu, "").replace(/[\u002E\u3002\uFF0E\uFF61]/g, ".");
}
function IsIdnHostname(value2) {
  if (value2.length === 0 || value2.includes(" "))
    return false;
  const normalized = NormalizeHostname(value2);
  if (normalized.length > 253)
    return false;
  const labels = normalized.split(".");
  const hasBidiChars = labels.some((label) => HasBidiChars(label));
  return labels.every((label) => IsLabel2(label) && (!hasBidiChars || SatisfiesBidiRule(label)));
}

// node_modules/@earendil-works/pi-schema/dist/formats/typebox/hostname.js
function IsHostname2(value2) {
  return IsHostname(value2);
}

// node_modules/@earendil-works/pi-schema/dist/formats/typebox/idn_email.js
var IdnEmail = /^(?:[A-Za-z0-9!#$%&'*+/=?^_`{|}~\u{0080}-\u{10FFFF}-]+(?:\.[A-Za-z0-9!#$%&'*+/=?^_`{|}~\u{0080}-\u{10FFFF}-]+)*|"(?:[^"\\]|\\.)*")@[\p{L}\p{N}](?:[\p{L}\p{N}-]{0,62})(?<!-)(?:\.[\p{L}\p{N}](?:[\p{L}\p{N}-]{0,62})(?<!-))*$/iu;
function IsIdnEmail(value2) {
  return IdnEmail.test(value2.normalize("NFC"));
}

// node_modules/@earendil-works/pi-schema/dist/formats/typebox/idn_hostname.js
function IsIdnHostname2(value2) {
  return IsIdnHostname(value2);
}

// node_modules/@earendil-works/pi-schema/dist/formats/typebox/ipv4.js
var IPv4 = /^(?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.){3}(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)$/;
function IsIPv4(value2) {
  return IPv4.test(value2);
}

// node_modules/@earendil-works/pi-schema/dist/formats/typebox/ipv6.js
var IPv6 = /^(?:(?:(?:[0-9a-f]{1,4}:){6}|::(?:[0-9a-f]{1,4}:){5}|(?:[0-9a-f]{1,4})?::(?:[0-9a-f]{1,4}:){4}|(?:(?:[0-9a-f]{1,4}:)?[0-9a-f]{1,4})?::(?:[0-9a-f]{1,4}:){3}|(?:(?:[0-9a-f]{1,4}:){0,2}[0-9a-f]{1,4})?::(?:[0-9a-f]{1,4}:){2}|(?:(?:[0-9a-f]{1,4}:){0,3}[0-9a-f]{1,4})?::[0-9a-f]{1,4}:|(?:(?:[0-9a-f]{1,4}:){0,4}[0-9a-f]{1,4})?::)(?:[0-9a-f]{1,4}:[0-9a-f]{1,4}|(?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.){3}(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d))|(?:(?:[0-9a-f]{1,4}:){0,5}[0-9a-f]{1,4})?::[0-9a-f]{1,4}|(?:(?:[0-9a-f]{1,4}:){0,6}[0-9a-f]{1,4})?::)$/i;
function IsIPv6(value2) {
  return IPv6.test(value2);
}

// node_modules/@earendil-works/pi-schema/dist/formats/typebox/iri.js
var IpvFutureMatchMaxLength = 2048;
var IpvFutureMatch = /\[[vV][0-9a-fA-F]+\.[^\]]+\]/;
var InvalidIriChars = /[\x00-\x20<>^`{|}\\]/;
var InvalidPercentEncoding = /%(?![0-9a-fA-F]{2})/;
function NarrowIpvFuture(value2) {
  return value2.length < IpvFutureMatchMaxLength ? value2.replace(IpvFutureMatch, "[::1]") : value2;
}
function IsIri(value2) {
  if (InvalidIriChars.test(value2))
    return false;
  if (InvalidPercentEncoding.test(value2))
    return false;
  return URL.canParse(NarrowIpvFuture(value2));
}

// node_modules/@earendil-works/pi-schema/dist/formats/typebox/iri_reference.js
var InvalidIriChars2 = /[\x00-\x20\x7F\\]|%(?![0-9a-fA-F]{2})/;
var MalformedScheme = /^[a-zA-Z][a-zA-Z0-9+\-.]*\/\//;
function IsIriReference(value2) {
  return !InvalidIriChars2.test(value2) && !MalformedScheme.test(value2) && URL.canParse(value2, "http://example.com");
}

// node_modules/@earendil-works/pi-schema/dist/formats/typebox/json_pointer.js
var JsonPointer = /^(?:\/(?:[^~/]|~0|~1)*)*$/;
function IsJsonPointer(value2) {
  return JsonPointer.test(value2);
}

// node_modules/@earendil-works/pi-schema/dist/formats/typebox/json_pointer_uri_fragment.js
var JsonPointerUriFragment = /^#(?:\/(?:[a-z0-9_\-.!$&'()*+,;:=@]|%[0-9a-f]{2}|~0|~1)*)*$/i;
function IsJsonPointerUriFragment(value2) {
  return JsonPointerUriFragment.test(value2);
}

// node_modules/@earendil-works/pi-schema/dist/formats/typebox/regex.js
function IsRegex(value2) {
  try {
    new RegExp(value2, "u");
    return true;
  } catch {
    return false;
  }
}

// node_modules/@earendil-works/pi-schema/dist/formats/typebox/relative_json_pointer.js
var RelativeJsonPointer = /^(?:0|[1-9][0-9]*)(?:#|(?:\/(?:[^~/]|~0|~1)*)*)$/;
function IsRelativeJsonPointer(value2) {
  return RelativeJsonPointer.test(value2);
}

// node_modules/@earendil-works/pi-schema/dist/formats/typebox/uri.js
var Uri = /^[a-z][a-z0-9+\-.]*:(?:\/\/(?:(?:[-a-z0-9._~!$&'()*+,;=:]|%[0-9a-f]{2})*@)?(?:\[(?:(?:(?:[\da-f]{1,4}:){6}(?:[\da-f]{1,4}:[\da-f]{1,4}|(?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.){3}(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d))|::(?:[\da-f]{1,4}:){5}(?:[\da-f]{1,4}:[\da-f]{1,4}|(?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.){3}(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d))|(?:[\da-f]{1,4})?::(?:[\da-f]{1,4}:){4}(?:[\da-f]{1,4}:[\da-f]{1,4}|(?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.){3}(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d))|(?:(?:[\da-f]{1,4}:){0,1}[\da-f]{1,4})?::(?:[\da-f]{1,4}:){3}(?:[\da-f]{1,4}:[\da-f]{1,4}|(?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.){3}(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d))|(?:(?:[\da-f]{1,4}:){0,2}[\da-f]{1,4})?::(?:[\da-f]{1,4}:){2}(?:[\da-f]{1,4}:[\da-f]{1,4}|(?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.){3}(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d))|(?:(?:[\da-f]{1,4}:){0,3}[\da-f]{1,4})?::[\da-f]{1,4}:(?:[\da-f]{1,4}:[\da-f]{1,4}|(?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.){3}(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d))|(?:(?:[\da-f]{1,4}:){0,4}[\da-f]{1,4})?::(?:[\da-f]{1,4}:[\da-f]{1,4}|(?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.){3}(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d))|(?:(?:[\da-f]{1,4}:){0,5}[\da-f]{1,4})?::[\da-f]{1,4}|(?:(?:[\da-f]{1,4}:){0,6}[\da-f]{1,4})?::)|v[0-9a-f]+\.[-a-z0-9._~!$&'()*+,;=:]+)\]|(?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.){3}(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)|(?:[-a-z0-9._~!$&'()*+,;=]|%[0-9a-f]{2})*)(?::\d*)?(?:\/(?:[-a-z0-9._~!$&'()*+,;=:@]|%[0-9a-f]{2})*)*|\/(?:(?:[-a-z0-9._~!$&'()*+,;=:@]|%[0-9a-f]{2})+(?:\/(?:[-a-z0-9._~!$&'()*+,;=:@]|%[0-9a-f]{2})*)*)?|(?:[-a-z0-9._~!$&'()*+,;=:@]|%[0-9a-f]{2})+(?:\/(?:[-a-z0-9._~!$&'()*+,;=:@]|%[0-9a-f]{2})*)*)?(?:\?(?:[-a-z0-9._~!$&'()*+,;=:@/?]|%[0-9a-f]{2})*)?(?:#(?:[-a-z0-9._~!$&'()*+,;=:@/?]|%[0-9a-f]{2})*)?$/i;
function IsUri(value2) {
  return Uri.test(value2);
}

// node_modules/@earendil-works/pi-schema/dist/formats/typebox/uri_reference.js
var UriReference = /^(?:[a-z][a-z0-9+\-.]*:(?:\/\/(?:(?:[-a-z0-9._~!$&'()*+,;=:]|%[0-9a-f]{2})*@)?(?:\[(?:(?:(?:[\da-f]{1,4}:){6}(?:[\da-f]{1,4}:[\da-f]{1,4}|(?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.){3}(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d))|::(?:[\da-f]{1,4}:){5}(?:[\da-f]{1,4}:[\da-f]{1,4}|(?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.){3}(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d))|(?:[\da-f]{1,4})?::(?:[\da-f]{1,4}:){4}(?:[\da-f]{1,4}:[\da-f]{1,4}|(?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.){3}(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d))|(?:(?:[\da-f]{1,4}:){0,1}[\da-f]{1,4})?::(?:[\da-f]{1,4}:){3}(?:[\da-f]{1,4}:[\da-f]{1,4}|(?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.){3}(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d))|(?:(?:[\da-f]{1,4}:){0,2}[\da-f]{1,4})?::(?:[\da-f]{1,4}:){2}(?:[\da-f]{1,4}:[\da-f]{1,4}|(?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.){3}(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d))|(?:(?:[\da-f]{1,4}:){0,3}[\da-f]{1,4})?::[\da-f]{1,4}:(?:[\da-f]{1,4}:[\da-f]{1,4}|(?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.){3}(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d))|(?:(?:[\da-f]{1,4}:){0,4}[\da-f]{1,4})?::(?:[\da-f]{1,4}:[\da-f]{1,4}|(?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.){3}(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d))|(?:(?:[\da-f]{1,4}:){0,5}[\da-f]{1,4})?::[\da-f]{1,4}|(?:(?:[\da-f]{1,4}:){0,6}[\da-f]{1,4})?::)|v[0-9a-f]+\.[-a-z0-9._~!$&'()*+,;=:]+)\]|(?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.){3}(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)|(?:[-a-z0-9._~!$&'()*+,;=]|%[0-9a-f]{2})*)(?::\d*)?(?:\/(?:[-a-z0-9._~!$&'()*+,;=:@]|%[0-9a-f]{2})*)*|\/(?:(?:[-a-z0-9._~!$&'()*+,;=:@]|%[0-9a-f]{2})+(?:\/(?:[-a-z0-9._~!$&'()*+,;=:@]|%[0-9a-f]{2})*)*)?|(?:[-a-z0-9._~!$&'()*+,;=:@]|%[0-9a-f]{2})+(?:\/(?:[-a-z0-9._~!$&'()*+,;=:@]|%[0-9a-f]{2})*)*)?|(?:\/\/(?:(?:[-a-z0-9._~!$&'()*+,;=:]|%[0-9a-f]{2})*@)?(?:\[(?:(?:(?:[\da-f]{1,4}:){6}(?:[\da-f]{1,4}:[\da-f]{1,4}|(?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.){3}(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d))|::(?:[\da-f]{1,4}:){5}(?:[\da-f]{1,4}:[\da-f]{1,4}|(?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.){3}(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d))|(?:[\da-f]{1,4})?::(?:[\da-f]{1,4}:){4}(?:[\da-f]{1,4}:[\da-f]{1,4}|(?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.){3}(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d))|(?:(?:[\da-f]{1,4}:){0,1}[\da-f]{1,4})?::(?:[\da-f]{1,4}:){3}(?:[\da-f]{1,4}:[\da-f]{1,4}|(?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.){3}(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d))|(?:(?:[\da-f]{1,4}:){0,2}[\da-f]{1,4})?::(?:[\da-f]{1,4}:){2}(?:[\da-f]{1,4}:[\da-f]{1,4}|(?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.){3}(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d))|(?:(?:[\da-f]{1,4}:){0,3}[\da-f]{1,4})?::[\da-f]{1,4}:(?:[\da-f]{1,4}:[\da-f]{1,4}|(?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.){3}(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d))|(?:(?:[\da-f]{1,4}:){0,4}[\da-f]{1,4})?::(?:[\da-f]{1,4}:[\da-f]{1,4}|(?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.){3}(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d))|(?:(?:[\da-f]{1,4}:){0,5}[\da-f]{1,4})?::[\da-f]{1,4}|(?:(?:[\da-f]{1,4}:){0,6}[\da-f]{1,4})?::)|v[0-9a-f]+\.[-a-z0-9._~!$&'()*+,;=:]+)\]|(?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.){3}(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)|(?:[-a-z0-9._~!$&'()*+,;=]|%[0-9a-f]{2})*)(?::\d*)?(?:\/(?:[-a-z0-9._~!$&'()*+,;=:@]|%[0-9a-f]{2})*)*|\/(?:(?:[-a-z0-9._~!$&'()*+,;=:@]|%[0-9a-f]{2})+(?:\/(?:[-a-z0-9._~!$&'()*+,;=:@]|%[0-9a-f]{2})*)*)?|(?:[-a-z0-9._~!$&'()*+,;=@]|%[0-9a-f]{2})+(?:\/(?:[-a-z0-9._~!$&'()*+,;=:@]|%[0-9a-f]{2})*)*)?)(?:\?(?:[-a-z0-9._~!$&'()*+,;=:@/?]|%[0-9a-f]{2})*)?(?:#(?:[-a-z0-9._~!$&'()*+,;=:@/?]|%[0-9a-f]{2})*)?$/i;
function IsUriReference(value2) {
  return UriReference.test(value2);
}

// node_modules/@earendil-works/pi-schema/dist/formats/typebox/uri_template.js
var UriTemplate = /^(?:(?:[^\x00-\x20"<>%\\^`{|}\x7f]|%[0-9a-f]{2})|\{[+#./;?&=,!@|]?(?:[a-z0-9_]|%[0-9a-f]{2})+(?:\.(?:[a-z0-9_]|%[0-9a-f]{2})+)*(?::[1-9]\d{0,3}|\*)?(?:,(?:[a-z0-9_]|%[0-9a-f]{2})+(?:\.(?:[a-z0-9_]|%[0-9a-f]{2})+)*(?::[1-9]\d{0,3}|\*)?)*\})*$/i;
function IsUriTemplate(value2) {
  return UriTemplate.test(value2);
}

// node_modules/@earendil-works/pi-schema/dist/formats/typebox/url.js
function IsUrl(value2) {
  return URL.canParse(value2);
}

// node_modules/@earendil-works/pi-schema/dist/formats/typebox/uuid.js
var Uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
function IsUuid(value2) {
  return Uuid.test(value2);
}

// node_modules/@earendil-works/pi-schema/dist/formats/index.js
var formats = Object.freeze({
  date: IsDate,
  "date-time": IsDateTime,
  duration: IsDuration,
  email: IsEmail,
  hostname: IsHostname2,
  "idn-email": IsIdnEmail,
  "idn-hostname": IsIdnHostname2,
  ipv4: IsIPv4,
  ipv6: IsIPv6,
  iri: IsIri,
  "iri-reference": IsIriReference,
  "json-pointer": IsJsonPointer,
  "json-pointer-uri-fragment": IsJsonPointerUriFragment,
  regex: IsRegex,
  "relative-json-pointer": IsRelativeJsonPointer,
  time: IsTime,
  uri: IsUri,
  "uri-reference": IsUriReference,
  "uri-template": IsUriTemplate,
  url: IsUrl,
  uuid: IsUuid
});

// node_modules/@earendil-works/pi-ai/dist/utils/validation.js
var validatorCache = /* @__PURE__ */ new WeakMap();
function getValidator(schema) {
  const cached = validatorCache.get(schema);
  if (cached) {
    return cached;
  }
  const validator = compile(schema, { formats, coerce: true, unresolvedRefs: "reject" });
  validatorCache.set(schema, validator);
  return validator;
}
function formatValidationPath(pointer2) {
  if (pointer2 === "")
    return "root";
  return pointer2.slice(1).split("/").map((segment) => segment.replace(/~1/g, "/").replace(/~0/g, "~")).join(".");
}
function validateToolArguments(tool, toolCall) {
  if (toolCall.argumentsError) {
    throw new Error(`Invalid arguments for tool "${toolCall.name}": ${toolCall.argumentsError}`);
  }
  const result = getValidator(tool.parameters).parse(structuredClone(toolCall.arguments));
  if (result.ok) {
    return result.value;
  }
  const errors = result.errors.map((error) => `  - ${formatValidationPath(error.path)}: ${error.message}`).join("\n");
  const errorMessage2 = `Validation failed for tool "${toolCall.name}":
${errors}

Received arguments:
${JSON.stringify(toolCall.arguments, null, 2)}`;
  throw new Error(errorMessage2);
}

// node_modules/@earendil-works/pi-durable/dist/truncate.js
var DEFAULT_MAX_LINES = 2e3;
var DEFAULT_MAX_BYTES = 50 * 1024;

// node_modules/@earendil-works/pi-durable/dist/harness/usage.js
var UsageDoc = defineDoc({
  kind: "pi.usage",
  version: 1,
  scope: "conversation",
  history: "latest",
  fork: "initial",
  initial: () => ({ models: {}, tools: {} }),
  checkpointWhen: () => true
});
async function recordUsage(tx, conversationId, bucket, key, usage) {
  const totals = (await tx.doc(UsageDoc, conversationId))[bucket];
  const total = Object.hasOwn(totals, key) ? totals[key] : void 0;
  if (total === void 0)
    totals[key] = copyJson(usage, { omitUndefinedProperties: true });
  else
    addUsage(total, usage);
}
function addUsage(total, usage) {
  total.input += usage.input;
  total.output += usage.output;
  total.cacheRead += usage.cacheRead;
  total.cacheWrite += usage.cacheWrite;
  total.totalTokens += usage.totalTokens;
  if (usage.cacheWrite1h !== void 0)
    total.cacheWrite1h = (total.cacheWrite1h ?? 0) + usage.cacheWrite1h;
  if (usage.reasoning !== void 0)
    total.reasoning = (total.reasoning ?? 0) + usage.reasoning;
  if (usage.imageOutput !== void 0)
    total.imageOutput = (total.imageOutput ?? 0) + usage.imageOutput;
  total.cost.input += usage.cost.input;
  total.cost.output += usage.cost.output;
  total.cost.cacheRead += usage.cost.cacheRead;
  total.cost.cacheWrite += usage.cost.cacheWrite;
  total.cost.total += usage.cost.total;
}
function addUsageState(sum, state) {
  for (const bucket of ["models", "tools"]) {
    for (const [key, usage] of Object.entries(state[bucket])) {
      const total = Object.hasOwn(sum[bucket], key) ? sum[bucket][key] : void 0;
      if (total !== void 0)
        addUsage(total, usage);
      else
        Object.defineProperty(sum[bucket], key, {
          value: structuredClone(usage),
          enumerable: true,
          writable: true
        });
    }
  }
}

// node_modules/@earendil-works/pi-durable/dist/harness/tool.js
var MADE_NESTED_CALLS = "pi.tool.madeNestedCalls";
var NestedCallDoc = defineDocFamily({
  kind: "pi.tool.nested-call",
  version: 1,
  scope: "task",
  family: true,
  initial: () => ({}),
  // The document retires with its task.
  checkpointWhen: () => false
});
var ToolTask = defineTask({
  name: "pi.tool",
  version: 4,
  initial: () => ({ phase: "call" }),
  // Version 1 had only model-issued calls, without `kind`; version 3 added `unoffered`, absent in version 2 inputs;
  // version 4 added `parked` and the optional fields of `execute`, absent in older checkpoints.
  migrate: (input, checkpoint, fromVersion) => ({
    input: fromVersion === 1 ? { kind: "model", ...input } : input,
    checkpoint
  }),
  phases: {
    call: async (task, runtime, context) => {
      const call = await readCall(runtime, task.input, context);
      if (cutOffTooOften(task, runtime))
        return endCutOff(runtime, task, call, context);
      const tool = isUnoffered(task.input) ? void 0 : await resolveTool(runtime, task.input, call.name, context);
      if (tool === void 0) {
        const error = harnessError("tool_unavailable", `Tool ${call.name} is not available`);
        return reject(runtime, task.input, call, void 0, error, context);
      }
      const prepared = prepare(tool, call.arguments);
      const checked = prepared.kind === "invalid" ? prepared : validate(tool, call, prepared.args);
      if (checked.kind === "invalid")
        return reject(runtime, task.input, call, tool, invalid(checked.error), context);
      let args = checked.args;
      let block;
      let sleep;
      await runtime.hooks.each("beforeTool", async (hook2) => {
        if (block !== void 0 || sleep !== void 0)
          return;
        try {
          const decision = await hook2({ ...call, arguments: args }, runtime, context);
          if (decision?.block !== void 0)
            block = decision.block;
          else if (decision?.sleep !== void 0)
            sleep = decision.sleep;
          else if (decision?.arguments !== void 0)
            args = decision.arguments;
        } catch (error) {
          if (runtime.signal.aborted)
            throw error;
          block = errorMessage(error);
        }
      });
      if (block !== void 0) {
        const blocked = harnessError("blocked", `Tool call blocked: ${block}`);
        return reject(runtime, task.input, call, tool, blocked, context);
      }
      if (sleep !== void 0)
        return parkAtGate(runtime, task.input, call, tool, sleep, context);
      const validated = validate(tool, call, args);
      if (validated.kind === "invalid")
        return reject(runtime, task.input, call, tool, invalid(validated.error), context);
      const final = copyJson(validated.args, { omitUndefinedProperties: true });
      await commitIntent(runtime, { phase: "execute", arguments: final, replay: tool.replay ?? "unsafe" }, context);
      await run(runtime, task.input, call, tool, final, {}, context);
    },
    /**
     * Woken from a park: resolve the tool again, record intent with the wake, and run `execute()` again. A tool that
     * no longer resolves cannot run or clean up; the call ends `failed`, so what it owns is aborted.
     */
    parked: async (task, runtime, context) => {
      const { arguments: args, checkpoint } = task.state.checkpoint;
      const wake = task.state.wake;
      const call = await readCall(runtime, task.input, context);
      if (cutOffTooOften(task, runtime))
        return endCutOff(runtime, task, call, context);
      const tool = await resolveTool(runtime, task.input, call.name, context);
      if (tool === void 0) {
        const message = `Tool ${call.name} is not available`;
        runtime.report(new Error(`${message}: its parked call ${call.id} cannot run again`));
        const ending = { status: "failed", message };
        return settleFromSlot(runtime, task.input, call, { tool }, ending, "tool_unavailable", message, context);
      }
      const intent = {
        phase: "execute",
        arguments: args,
        replay: tool.replay ?? "unsafe",
        ...wake === void 0 ? {} : { wake },
        ...checkpoint === void 0 ? {} : { checkpoint }
      };
      await commitIntent(runtime, intent, context);
      await run(runtime, task.input, call, tool, args, { wake, checkpoint }, context);
    },
    /** Recovery after intent: rerun only when the stored and the current policy both say `safe`. */
    execute: async (task, runtime, context) => {
      const { arguments: args, replay, wake, checkpoint } = task.state.checkpoint;
      const call = await readCall(runtime, task.input, context);
      if (cutOffTooOften(task, runtime))
        return endCutOff(runtime, task, call, context);
      const tool = await resolveTool(runtime, task.input, call.name, context);
      if (replay === "safe" && tool?.replay === "safe") {
        await runtime.commit(async (tx) => {
          const found = findSlot(await tx.doc(LiveDoc, runtime.conversationId), runtime.taskId);
          if (found !== void 0) {
            if (wake === void 0)
              clearProgress(found.slot);
            else
              clearOutput(found.slot);
            found.slot.status = "running";
            if (found.kind === "nested")
              found.slot.arguments = args;
          }
          return void 0;
        }, context);
        return run(runtime, task.input, call, tool, args, { wake, checkpoint }, context);
      }
      if (wake !== void 0 && tool !== void 0)
        await cancel(runtime, task.input, call, tool, args, checkpoint, context);
      const message = `Tool ${call.name} was interrupted and may have partially run`;
      const ending = { status: "failed", message };
      await settleFromSlot(runtime, task.input, call, { tool }, ending, "interrupted", message, context);
    }
  },
  abort: async (task, runtime, context) => {
    const call = await readCall(runtime, task.input, context);
    const checkpoint = task.state.checkpoint;
    const [code, message] = isUnoffered(task.input) ? ["tool_unavailable", `Tool ${call.name} is not available`] : task.abortReason !== "restart" ? ["aborted", `Tool ${call.name} was aborted`] : checkpoint.phase === "execute" ? ["interrupted", `Tool ${call.name} was interrupted by a restart and may have partially run`] : checkpoint.phase === "parked" ? ["abandoned", `Tool ${call.name} was parked: its caller ended with a restart`] : ["abandoned", `Tool ${call.name} was not started: its caller ended with a restart`];
    const tool = await toolForLimits(runtime, task.input, call.name, context);
    if (checkpoint.phase === "parked" || checkpoint.phase === "execute" && checkpoint.wake !== void 0) {
      if (tool !== void 0) {
        await cancel(runtime, task.input, call, tool, checkpoint.arguments, checkpoint.checkpoint, context);
      } else {
        runtime.report(new Error(`Tool ${call.name} is not available: its parked call ${call.id} was not cancelled`));
      }
    }
    const hooks = (task.restarts ?? 0) < runtime.settings.restartLimit - 1 ? { tool } : void 0;
    await settleFromSlot(runtime, task.input, call, hooks, { status: "aborted" }, code, message, context);
  }
});
async function parkAtGate(runtime, input, call, tool, { until, signals }, context) {
  try {
    await runtime.commit(async (tx) => {
      const slot = toolSlot(await tx.doc(LiveDoc, runtime.conversationId), runtime.taskId);
      if (slot !== void 0)
        slot.status = "sleeping";
      return {
        status: "sleeping",
        checkpoint: { phase: "call" },
        ...until === void 0 ? {} : { until },
        ...signals === void 0 ? {} : { signals }
      };
    }, context);
  } catch (error) {
    if (runtime.signal.aborted || closeSignal(runtime).aborted)
      throw error;
    const invalid2 = harnessError("invalid_park", `Tool call ${call.id} cannot wait at its gates: ${errorMessage(error)}`);
    await reject(runtime, input, call, tool, invalid2, context);
  }
}
function gatedCall(record) {
  return record.kind === ToolTask.definition.name && record.state.status === "sleeping" && record.state.checkpoint.phase === "call";
}
function keepsChildren(record) {
  if (record.kind !== ToolTask.definition.name)
    return false;
  const phase = record.state.checkpoint?.phase;
  return phase === "call" || phase === "parked";
}
async function commitIntent(runtime, intent, context) {
  await runtime.commit(async (tx) => {
    const found = findSlot(await tx.doc(LiveDoc, runtime.conversationId), runtime.taskId);
    if (found !== void 0)
      found.slot.status = "running";
    if (found?.kind === "nested")
      found.slot.arguments = intent.arguments;
    return void 0;
  }, context, PROGRESS_COMMIT);
  await runtime.commit(() => ({ status: "running", checkpoint: intent }), context);
}
async function endCutOff(runtime, task, call, context) {
  const message = `Tool ${call.name} was interrupted ${cutOffCount(task)}; it is not run again`;
  const ending = { status: "failed", message, reason: "restart_limit" };
  const hooks = salvageable(task, runtime) ? { tool: await toolForLimits(runtime, task.input, call.name, context) } : void 0;
  await settleFromSlot(runtime, task.input, call, hooks, ending, "restart_limit", message, context);
}
async function reject(runtime, input, call, tool, result, context) {
  const settled2 = await afterHarnessResult(runtime, input, call, tool, result, void 0, context);
  await settle2(runtime, input, call, COMPLETED, settled2, context);
}
async function settleFromSlot(runtime, input, call, hooks, ending, code, message, context) {
  const live = await runtime.snapshot(LiveDoc, runtime.conversationId, context);
  const { result, truncation } = fromSlot(live === void 0 ? void 0 : toolSlot(live, runtime.taskId), code, message);
  const settled2 = hooks !== void 0 ? await afterHarnessResult(runtime, input, call, hooks.tool, result, truncation, context) : truncation === void 0 ? result : { ...result, diagnostics: [...result.diagnostics ?? [], truncation] };
  await settle2(runtime, input, call, ending, settled2, context);
}
async function toolForLimits(runtime, input, name, context) {
  if (isUnoffered(input))
    return void 0;
  return resolveTool(runtime, input, name, context).catch(() => void 0);
}
function isUnoffered(input) {
  return input.kind === "model" && input.unoffered === true;
}
async function resolveTool(runtime, input, name, context) {
  const agent = await runtime.agent(context);
  return (input.kind === "model" ? agent.tools : agent.callable).find((tool) => tool.name === name);
}
function outputLimits(tool) {
  return {
    maxBytes: tool?.outputLimits?.maxBytes ?? DEFAULT_MAX_BYTES,
    maxLines: tool?.outputLimits?.maxLines ?? DEFAULT_MAX_LINES,
    retain: tool?.outputLimits?.retain ?? "head"
  };
}
async function readCall(runtime, input, context) {
  if (input.kind === "nested") {
    context.telemetry.setAttributes({
      "tool.name": input.call.name,
      "tool.call_id": input.call.id
    });
    return { ...input.call, parent: { taskId: input.parent, callId: input.parentCallId } };
  }
  const entry2 = await runtime.entry(AssistantEntry, input.assistant, context);
  const message = entry2?.model?.[0];
  const call = message?.role === "assistant" ? message.content.find((content) => content.type === "toolCall" && content.id === input.callId) : void 0;
  if (call === void 0)
    throw new Error(`Entry ${input.assistant} has no tool call ${input.callId}`);
  context.telemetry.setAttributes({
    "tool.name": call.name,
    "tool.call_id": call.id
  });
  return call;
}
function prepare(tool, args) {
  if (tool.prepareArguments === void 0)
    return { kind: "valid", args };
  try {
    return { kind: "valid", args: tool.prepareArguments(args) };
  } catch (error) {
    return { kind: "invalid", error: errorMessage(error) };
  }
}
function validate(tool, call, args) {
  try {
    return { kind: "valid", args: validateToolArguments(tool, { ...call, arguments: args }) };
  } catch (error) {
    return { kind: "invalid", error: errorMessage(error) };
  }
}
function invalid(message) {
  return harnessError("invalid_arguments", message);
}
async function run(runtime, input, call, tool, args, resumed, context) {
  const attempt = await startAttempt(runtime, input, call, tool, resumed, context);
  let returned;
  let ending = COMPLETED;
  let measured;
  try {
    attempt.env = await runtime.env(context);
    const startedAt = performance.now();
    try {
      returned = await tool.execute(args, attempt.api, context);
    } finally {
      measured = Math.round(performance.now() - startedAt);
    }
  } catch (error) {
    if (runtime.signal.aborted) {
      attempt.ended = true;
      for (const waiter of await attempt.progress.stop())
        waiter.reject(error);
      throw error;
    }
    returned = { isError: true, diagnostics: [toolDiagnostic("tool_error", errorMessage(error))] };
    ending = { status: "failed", message: `Tool ${call.name} threw` };
  }
  const pending = await attempt.end();
  try {
    if (isPark(returned)) {
      const invalid2 = await park(runtime, input, call, tool, args, returned, attempt, context);
      if (invalid2 === void 0) {
        for (const waiter of pending)
          waiter.resolve();
        return;
      }
      returned = harnessError("invalid_park", `Tool ${call.name} returned an invalid park: ${invalid2}`);
      ending = { status: "failed", message: `Tool ${call.name} returned an invalid park` };
    }
    const settled2 = await finalResult(runtime, input, call, tool, returned, attempt.reported, context);
    await settle2(runtime, input, call, ending, settled2, context, measured);
  } catch (error) {
    for (const waiter of pending)
      waiter.reject(error);
    throw error;
  }
  for (const waiter of pending)
    waiter.resolve();
}
async function startAttempt(runtime, input, call, tool, resumed, context) {
  const limits = outputLimits(tool);
  const streams = input.kind === "model" || input.progress !== false;
  const live = resumed.wake !== void 0 && streams ? await runtime.snapshot(LiveDoc, runtime.conversationId, context) : void 0;
  const kept = live === void 0 ? void 0 : toolSlot(live, runtime.taskId);
  const reported = {
    output: new OutputBuffer(limits),
    limits,
    diagnostics: [...kept?.diagnostics ?? []],
    details: kept?.details
  };
  const progress = publishProgress(runtime, reported, streams, context);
  const admissions = [];
  const resumes = tool.replay === "safe";
  let sequence2 = 0;
  let madeNestedMemo;
  const assertLive = () => {
    if (attempt.ended)
      throw new Error(`Tool call ${call.id} has settled`);
  };
  const defaultKey = () => {
    if (resumed.wake !== void 0)
      throw new Error(`Tool call ${call.id} needs explicit keys after a wake`);
    return String(++sequence2);
  };
  const api = {
    [BASE_PARKS]: /* @__PURE__ */ new Set(),
    taskId: runtime.taskId,
    conversationId: runtime.conversationId,
    callId: call.id,
    wake: resumed.wake,
    checkpoint: resumed.checkpoint,
    registry: runtime.registry,
    agent: runtime.agent,
    get models() {
      return runtime.models;
    },
    get env() {
      return attempt.env;
    },
    now: () => runtime.now(),
    output: (chunk, skipped) => {
      assertLive();
      if (reported.output.push(chunk, skipped))
        progress.mark();
    },
    outputWindow: limits.retain === "tail" ? {
      maxBytes: limits.maxBytes,
      maxLines: limits.maxLines,
      minIntervalMs: runtime.settings.progress.outputIntervalMs,
      bytesPerSecond: PROGRESS_BYTES_PER_SECOND
    } : void 0,
    retainedOutput: () => {
      assertLive();
      const retained = reported.output.snapshot();
      return { text: retained.text, truncated: retained.droppedBytes > 0 };
    },
    diagnostic: (diagnostic) => {
      assertLive();
      reported.diagnostics.push(copyJson(diagnostic, { omitUndefinedProperties: true }));
      progress.mark();
    },
    details: async (value2, detailsContext) => {
      assertLive();
      detailsContext.abortSignal?.throwIfAborted();
      reported.details = copyJson(value2, { omitUndefinedProperties: true });
      const committed = progress.markAndWait();
      committed.catch(() => {
      });
      return awaitWithContext(committed, detailsContext);
    },
    commit: async (change, commitContext, options) => {
      let result;
      await runtime.commit(async (tx) => {
        result = await change(tx);
        return void 0;
      }, commitContext, options);
      return result;
    },
    memo: runtime.memo,
    readSignal: runtime.readSignal,
    createTask: async (task, taskInput, { key, ...options }, taskContext) => {
      if (key !== void 0)
        checkKey(key);
      else if (resumed.wake !== void 0)
        throw new Error(`Tool call ${call.id} needs explicit keys after a wake`);
      const child = options.ownership.kind === "task" && !resumes ? { abandonOnRestart: true, ...options } : options;
      let id;
      await runtime.commit(async (tx) => {
        if (key === void 0) {
          id = await tx.createTask(task, taskInput, child);
          return void 0;
        }
        const member = await tx.doc(NestedCallDoc, runtime.taskId, key, null);
        if (member.taskId !== void 0) {
          const existing = member.kind === "task" ? await tx.task(member.taskId) : void 0;
          const same = existing?.kind === task.definition.name && jsonEqual2(existing.input, copyJson(taskInput, { omitUndefinedProperties: true }));
          if (!same)
            throw new Error(`Key ${key} of tool call ${call.id} was already used for another call or task`);
          id = member.taskId;
          return void 0;
        }
        id = await tx.createTask(task, taskInput, child);
        member.kind = "task";
        member.taskId = id;
        return void 0;
      }, taskContext);
      return id;
    },
    getTask: runtime.getTask,
    waitForTask: runtime.waitForTask,
    conversation: runtime.conversation,
    snapshot: runtime.snapshot,
    snapshotAsOf: runtime.snapshotAsOf,
    watchDoc: runtime.watchDoc,
    executeTool: (async (name, toolArgs, callContext, options = {}) => {
      assertLive();
      const key = options.key ?? defaultKey();
      if (options.key !== void 0)
        checkKey(options.key);
      madeNestedMemo ??= runtime.memo(MADE_NESTED_CALLS, true, callContext).catch((error) => {
        madeNestedMemo = void 0;
        throw error;
      });
      const admission = madeNestedMemo.then(() => startNestedCall(runtime, call.id, name, toolArgs, { key, progress: options.progress, abandonOnRestart: !resumes }, callContext));
      admissions.push(admission);
      const id = await admission;
      const nested = {
        taskId: id,
        result: async (resultContext) => {
          const settled2 = await runtime.waitForTask(id, resultContext);
          const stored = (await runtime.snapshot(NestedCallDoc, runtime.taskId, key, resultContext))?.result;
          return stored === void 0 ? fallbackResult(id, name, settled2.state.outcome) : copyJson(stored);
        }
      };
      return options.wait === false ? nested : nested.result(callContext);
    })
  };
  const attempt = {
    api,
    reported,
    progress,
    env: void 0,
    ended: false,
    end: async () => {
      attempt.ended = true;
      await Promise.allSettled(admissions);
      reported.output.end();
      return progress.stop();
    }
  };
  return attempt;
}
async function park(runtime, input, call, tool, args, returned, attempt, context) {
  const { api, reported } = attempt;
  const shape = parkError(tool, returned, api);
  if (shape !== void 0)
    return shape;
  if (returned.kind === "wait") {
    for (const id of returned.on) {
      if ((await runtime.getTask(id, context))?.owner !== runtime.taskId)
        return `task ${id} is not owned by the call`;
    }
  }
  const { checkpoint } = returned;
  const parked2 = {
    phase: "parked",
    arguments: args,
    replay: tool.replay ?? "unsafe",
    ...checkpoint === void 0 ? {} : { checkpoint }
  };
  const streams = input.kind === "model" || input.progress !== false;
  try {
    await runtime.commit(async (tx) => {
      const slot = toolSlot(await tx.doc(LiveDoc, runtime.conversationId), runtime.taskId);
      if (slot !== void 0) {
        if (streams && reported.details !== void 0)
          assignJson(slot, "details", reported.details);
        if (streams && reported.diagnostics.length > 0)
          assignJson(slot, "diagnostics", reported.diagnostics);
        clearOutput(slot);
        slot.status = returned.kind === "sleep" ? "sleeping" : "waiting";
      }
      if (returned.kind === "sleep") {
        const { until, signals } = returned;
        return {
          status: "sleeping",
          checkpoint: parked2,
          ...until === void 0 ? {} : { until },
          ...signals === void 0 ? {} : { signals }
        };
      }
      return { status: "waiting", checkpoint: parked2, on: returned.on, policy: returned.policy };
    }, context);
  } catch (error) {
    if (!runtime.signal.aborted && !closeSignal(runtime).aborted)
      return errorMessage(error);
    const cleanup = withAbortSignal(closeSignal(runtime), withoutAbortSignal(context));
    if ((await runtime.getTask(runtime.taskId, cleanup))?.abortRequested === true) {
      await cancel(runtime, input, call, tool, args, checkpoint, cleanup);
    }
    throw error;
  }
  return void 0;
}
async function cancel(runtime, input, call, tool, args, checkpoint, context) {
  if (tool.cancel === void 0)
    return;
  const attempt = await startAttempt(runtime, input, call, tool, checkpoint === void 0 ? {} : { checkpoint }, context);
  const refused = () => {
    throw new Error(`Tool ${call.name} cannot start nested calls or tasks in cancel`);
  };
  try {
    attempt.env = await runtime.env(context);
    await tool.cancel(args, { ...attempt.api, executeTool: refused, createTask: refused }, context);
  } catch (error) {
    if (context.abortSignal?.aborted === true)
      throw error;
    await reportToolError(runtime, tool, error, context);
  }
  for (const waiter of await attempt.end())
    waiter.resolve();
}
function progressClock(runtime) {
  let last = 0;
  return {
    now: () => {
      try {
        last = runtime.now();
      } catch {
      }
      return last;
    },
    setTimer: (callback, delayMs) => runtime.setTimer(callback, delayMs)
  };
}
function publishProgress(runtime, reported, enabled, context) {
  let written = { text: "", details: reported.details, diagnostics: reported.diagnostics.length };
  return new Progress(async () => {
    if (!enabled)
      return 0;
    const snapshot = reported.output.snapshot();
    const current = { text: snapshot.text, details: reported.details, diagnostics: reported.diagnostics.length };
    const added = reported.diagnostics.slice(written.diagnostics, current.diagnostics);
    const detailsChanged = current.details !== written.details;
    let bytes2 = 0;
    if (snapshot.text !== written.text) {
      const shared = snapshot.text.startsWith(written.text) ? written.text.length : overlap(written.text, snapshot.text, 65536);
      bytes2 += utf8ByteLength(snapshot.text.slice(shared));
    }
    if (detailsChanged)
      bytes2 += utf8ByteLength(JSON.stringify(current.details ?? null));
    if (added.length > 0)
      bytes2 += utf8ByteLength(JSON.stringify(added));
    await runtime.commit(async (tx) => {
      const slot = toolSlot(await tx.doc(LiveDoc, runtime.conversationId), runtime.taskId);
      if (slot === void 0)
        return void 0;
      if ((slot.output ?? "") !== snapshot.text)
        slot.output = snapshot.text;
      if (snapshot.droppedBytes > 0)
        slot.droppedBytes = snapshot.droppedBytes;
      if (snapshot.droppedLines > 0)
        slot.droppedLines = snapshot.droppedLines;
      if (detailsChanged && current.details !== void 0) {
        assignJson(slot, "details", current.details);
      }
      if (added.length > 0) {
        if (slot.diagnostics === void 0)
          slot.diagnostics = [];
        for (const diagnostic of added)
          slot.diagnostics.push(diagnostic);
      }
      return void 0;
    }, context, PROGRESS_COMMIT);
    written = current;
    return bytes2;
  }, (error) => {
    if (!runtime.signal.aborted)
      runtime.report(error);
  }, runtime.settings.progress.outputIntervalMs, progressClock(runtime));
}
async function finalResult(runtime, input, call, tool, result, reported, context) {
  const harness = [];
  const retained = result.output === void 0 ? reported.output.snapshot() : void 0;
  const output = retained === void 0 ? result.output : retained.text === "" ? [] : [{ type: "text", text: retained.text }];
  let final = {
    ...result,
    output,
    details: result.details === void 0 ? reported.details : result.details,
    diagnostics: [...reported.diagnostics, ...result.diagnostics ?? []]
  };
  await runtime.hooks.each("afterTool", async (hook2) => {
    final = await hook2(call, final, runtime, context) ?? final;
  });
  if (retained !== void 0 && retained.droppedBytes > 0 && final.output === output) {
    harness.push(truncated(retained, reported.limits.retain));
  }
  const bounded = boundContent(final.output ?? [], reported.limits);
  if (bounded.droppedBytes > 0)
    harness.push(truncated(bounded, reported.limits.retain));
  const broken = structuredOutputError(tool, final);
  if (broken !== void 0) {
    const { structuredOutput: _dropped, ...rest } = final;
    if (input.kind === "nested") {
      final = { ...rest, isError: true };
      harness.push(toolDiagnostic("invalid_structured_output", broken));
    } else {
      final = rest;
      await reportToolError(runtime, tool, new Error(broken), context);
    }
  }
  if (input.kind === "nested" && tool.structuredOutputSchema === void 0) {
    final = { ...final, structuredOutput: outputValue(bounded.content) };
  }
  if (input.kind === "nested" && tool.structuredOutputSchema !== void 0 && final.isError === true && final.structuredOutput === void 0 && ![...final.diagnostics ?? [], ...harness].some((diagnostic) => diagnostic.severity === "error")) {
    const text = bounded.content.flatMap((item) => item.type === "text" ? [item.text] : []).join("\n");
    if (text !== "")
      harness.push(toolDiagnostic("tool_error", text));
  }
  return { ...final, output: bounded.content, diagnostics: [...final.diagnostics ?? [], ...harness] };
}
async function reportToolError(runtime, tool, error, context) {
  const extension = await runtime.agent(context).then((agent) => toolExtension(agent, tool.name), () => void 0);
  runtime.report(error, { kind: "extension", ...optionalExtension(extension) });
}
async function afterHarnessResult(runtime, input, call, tool, result, truncation, context) {
  let final = result;
  await runtime.hooks.each("afterTool", async (hook2) => {
    final = await hook2(call, final, runtime, context) ?? final;
  });
  const harness = [];
  if (truncation !== void 0 && final.output === result.output)
    harness.push(truncation);
  const limits = outputLimits(tool);
  const bounded = boundContent(final.output ?? [], limits);
  if (bounded.droppedBytes > 0)
    harness.push(truncated(bounded, limits.retain));
  const { structuredOutput: _dropped, ...rest } = final;
  const value2 = input.kind === "nested" && final.isError !== true && tool?.structuredOutputSchema === void 0 ? { structuredOutput: outputValue(bounded.content) } : {};
  return { ...rest, ...value2, output: bounded.content, diagnostics: [...rest.diagnostics ?? [], ...harness] };
}
var structuredValidators = /* @__PURE__ */ new WeakMap();
function structuredOutputError(tool, result) {
  const schema = tool.structuredOutputSchema;
  const value2 = result.structuredOutput;
  if (schema === void 0) {
    return value2 === void 0 ? void 0 : `Tool ${tool.name} returned structuredOutput but declares no structuredOutputSchema`;
  }
  if (value2 === void 0) {
    return result.isError === true ? void 0 : `Tool ${tool.name} returned no structuredOutput`;
  }
  let validator = structuredValidators.get(schema);
  if (validator === void 0) {
    validator = compile(schema, { formats, unresolvedRefs: "reject" });
    structuredValidators.set(schema, validator);
  }
  if (validator.check(value2))
    return void 0;
  const [first] = validator.errors(value2);
  const path = first?.path.slice(1).split("/").map((segment) => segment.replace(/~1/g, "/").replace(/~0/g, "~")).join(".") || "root";
  return `Tool ${tool.name} returned structuredOutput that does not match its schema: ${path}: ${first?.message ?? "invalid"}`;
}
async function settle2(runtime, input, call, ending, result, context, measured) {
  const nestedIds = (await runtime.ownedTasks(context)).filter((record) => record.kind === ToolTask.definition.name && record.input.kind === "nested").map((record) => record.id);
  const madeNested = await runtime.memo(MADE_NESTED_CALLS, context) === true;
  await Promise.all(nestedIds.map((id) => runtime.abortOwned(id, context)));
  await runtime.commit(async (tx, current) => {
    const conversationId = runtime.conversationId;
    const durationMs = current.startedAt === void 0 ? measured : runtime.now() - current.startedAt;
    const live = await tx.doc(LiveDoc, conversationId);
    const found = findSlot(live, runtime.taskId);
    let settled2;
    if (input.kind === "nested") {
      const nested = nestedResult(runtime.taskId, result, durationMs);
      if (nested.usage !== void 0)
        await recordUsage(tx, conversationId, "tools", call.name, nested.usage);
      const state = await tx.doc(NestedCallDoc, input.parent, input.key, null);
      if (state.taskId !== runtime.taskId)
        throw new Error(`Nested call ${call.id} is not in its caller's index`);
      state.result = nested;
      if (found?.kind === "nested") {
        finishSlot(found.slot);
        found.slot.summary = summaryOf(nested, result.output ?? []);
      }
      settled2 = { kind: "nested" };
    } else {
      const timing = { timestamp: runtime.now(), durationMs };
      const entry2 = await appendToolResult(tx, conversationId, call, result, timing);
      if (found?.kind === "model") {
        finishSlot(found.slot);
        found.slot.entry = entry2.id;
      }
      const control = result.control === void 0 || ending.status !== "completed" ? {} : { control: copyJson(result.control, { omitUndefinedProperties: true }) };
      settled2 = { kind: "model", entryId: entry2.id, ...control };
    }
    if (madeNested)
      removeNestedSlots(live, runtime.taskId);
    if (ending.status === "aborted")
      return { status: "terminal", outcome: { status: "aborted", result: settled2 } };
    if (ending.status === "failed") {
      const error = {
        message: ending.message,
        ...ending.reason === void 0 ? {} : { detail: { reason: ending.reason } }
      };
      return { status: "terminal", outcome: { status: "failed", error, result: settled2 } };
    }
    return { status: "terminal", outcome: { status: "completed", result: settled2 } };
  }, context);
}
function nestedResult(taskId, result, durationMs) {
  const nested = {
    taskId,
    structuredOutput: result.structuredOutput,
    isError: result.isError ?? false,
    details: result.details,
    diagnostics: result.diagnostics ?? [],
    usage: result.usage,
    durationMs
  };
  return copyJson(nested, {
    omitUndefinedProperties: true
  });
}
async function startNestedCall(runtime, parentCallId, name, args, options, context) {
  const key = options.key;
  const call = {
    type: "toolCall",
    id: `${parentCallId}/${key}`,
    name,
    arguments: copyJson(args, { omitUndefinedProperties: true })
  };
  let id;
  let replayed = false;
  await runtime.commit(async (tx) => {
    const state = await tx.doc(NestedCallDoc, runtime.taskId, key, null);
    const existing = state.taskId;
    if (existing !== void 0) {
      const input2 = state.kind === "task" ? void 0 : (await tx.task(existing))?.input;
      const same = input2?.kind === "nested" && input2.call.name === name && jsonEqual2(input2.call.arguments, call.arguments);
      if (!same)
        throw new Error(`Nested call ${call.id} was already made with another tool or other arguments`);
      id = existing;
      replayed = state.result !== void 0;
      return void 0;
    }
    const input = {
      kind: "nested",
      parent: runtime.taskId,
      parentCallId,
      key,
      call,
      ...options.progress === false ? { progress: false } : {}
    };
    const created = await tx.createTask(ToolTask, input, {
      ownership: { kind: "task", taskId: runtime.taskId },
      abandonOnRestart: options.abandonOnRestart
    });
    state.kind = "nested";
    state.taskId = created;
    const live = await tx.doc(LiveDoc, runtime.conversationId);
    live.nestedTools ??= [];
    const slot = {
      callId: call.id,
      parentCallId,
      parentTaskId: runtime.taskId,
      name,
      taskId: created,
      arguments: call.arguments,
      status: "pending"
    };
    live.nestedTools.push(slot);
    id = created;
    return void 0;
  }, context);
  if (replayed) {
    context.telemetry.addEvent("pi.durable.replay", { "tool.name": name });
  }
  return id;
}
function outputValue(output) {
  if (output.length === 0)
    return "";
  if (output.length > 1)
    return output;
  const [only] = output;
  return only.type === "text" ? only.text : only;
}
function fallbackResult(taskId, name, outcome) {
  const message = outcome.status === "faulted" ? `Tool ${name} failed: ${outcome.error.message}` : outcome.status === "orphaned" ? `Tool ${name} could not resume: ${outcome.reason}` : `Tool ${name} ended without a result`;
  const error = harnessError(outcome.status, message);
  return { taskId, isError: true, diagnostics: error.diagnostics ?? [] };
}
var COMPLETED = { status: "completed" };
function fromSlot(slot, code, message) {
  const droppedBytes = slot?.droppedBytes ?? 0;
  const result = {
    output: slot?.output === void 0 || slot.output === "" ? [] : [{ type: "text", text: slot.output }],
    isError: true,
    ...slot?.details === void 0 ? {} : { details: slot.details },
    diagnostics: [...slot?.diagnostics ?? [], toolDiagnostic(code, message)]
  };
  if (droppedBytes === 0)
    return { result };
  return { result, truncation: truncated({ droppedBytes, droppedLines: slot?.droppedLines ?? 0 }) };
}
function harnessError(code, message) {
  return { output: [], isError: true, diagnostics: [toolDiagnostic(code, message)] };
}
function toolDiagnostic(code, message) {
  return { severity: "error", code, message };
}
function truncated(dropped, retain) {
  const kept = retain === void 0 ? "" : ` to its ${retain === "head" ? "beginning" : "end"}`;
  return {
    severity: "warn",
    code: "truncated",
    message: `Output truncated${kept}: ${dropped.droppedLines} lines, ${dropped.droppedBytes} bytes dropped`
  };
}
var MAX_SUMMARY_ERROR_CHARS = 500;
function summaryOf(result, output) {
  const error = result.isError ? ownedSlice(errorTextOf(result, output), 0, MAX_SUMMARY_ERROR_CHARS) : "";
  return {
    isError: result.isError,
    ...result.durationMs === void 0 ? {} : { durationMs: result.durationMs },
    ...result.usage === void 0 ? {} : { usage: result.usage },
    ...error === "" ? {} : { error }
  };
}
function errorTextOf(result, output) {
  const errors = result.diagnostics.filter((diagnostic) => diagnostic.severity === "error");
  if (errors.length > 0)
    return errors.map((diagnostic) => diagnostic.message).join("\n");
  return output.flatMap((item) => item.type === "text" ? [item.text] : []).join("\n");
}
async function appendToolResult(tx, conversationId, call, result, meta) {
  const { timestamp, durationMs } = meta;
  const diagnostics = [...result.diagnostics ?? []];
  const content = [...result.output ?? []];
  if (diagnostics.length > 0)
    content.push({ type: "text", text: renderDiagnostics(diagnostics) });
  const message = {
    role: "toolResult",
    toolCallId: call.id,
    toolName: call.name,
    content,
    ...result.details === void 0 ? {} : { details: result.details },
    ...result.usage === void 0 ? {} : { usage: result.usage },
    isError: result.isError ?? false,
    ...durationMs === void 0 ? {} : { durationMs },
    timestamp
  };
  if (result.usage !== void 0)
    await recordUsage(tx, conversationId, "tools", call.name, result.usage);
  return tx.appendEntry(ToolResultEntry, conversationId, { model: [message], data: { diagnostics } });
}
function renderDiagnostics(diagnostics) {
  return `<harness>
${diagnostics.map((diagnostic) => `[${diagnostic.severity}] ${diagnostic.message}`).join("\n")}
</harness>`;
}
function boundContent(content, limits) {
  const texts = content.filter((item) => item.type === "text");
  const bounded = boundOutput(texts.map((item) => item.text).join(""), limits);
  if (bounded.droppedBytes === 0)
    return { content, droppedBytes: 0, droppedLines: 0 };
  const keep = limits.retain === "head" ? texts[0] : texts.at(-1);
  const result = [];
  for (const item of content) {
    if (item.type !== "text")
      result.push(item);
    else if (item === keep)
      result.push({ ...item, text: bounded.text });
  }
  return { content: result, droppedBytes: bounded.droppedBytes, droppedLines: bounded.droppedLines };
}
function checkKey(key) {
  if (key === "" || key.includes("/") || key === "__proto__" || /^[1-9][0-9]*$/.test(key)) {
    throw new Error(`Nested call key ${JSON.stringify(key)} must be non-empty, without "/", not "__proto__", and not a positive integer`);
  }
}
function jsonEqual2(a, b) {
  if (a === b)
    return true;
  if (typeof a !== "object" || typeof b !== "object" || a === null || b === null)
    return false;
  if (Array.isArray(a) || Array.isArray(b)) {
    return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((item, i) => jsonEqual2(item, b[i]));
  }
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every((key) => Object.hasOwn(b, key) && jsonEqual2(a[key], b[key]));
}

// node_modules/@earendil-works/pi-durable/dist/harness/generation.js
var DEFAULT_POLL_AFTER_MS = 5e3;
var GenerationTask = defineTask({
  name: "pi.generation",
  version: 3,
  initial: () => ({ phase: "prepare", attempt: 1 }),
  // Version 2 leaves calls to tools not offered in a sequential round's `pending`, flagged `unoffered` in their slots.
  // A version 1 Harness would start their tool tasks unflagged, resolving the name, so it leaves version 2 blocked
  // instead. Version 3 adds the `afterTools` and `yield` phases. Older checkpoints are kept as they are.
  migrate: (input, checkpoint) => ({
    input,
    checkpoint
  }),
  phases: {
    /**
     * Render the system prompt and tool loadout and append the positional `pi.system` entries they need, then move to
     * `request`. The agent and settings resolved here are fixed for this request. Only the Harness writes model
     * context to a busy conversation, so the context read here is still current at the commit; display-only entries
     * may land meanwhile.
     */
    prepare: async (task, runtime, context) => {
      if (cutOffTooOften(task, runtime))
        return endCutOff2(runtime, task, context);
      const { conversationId } = runtime;
      const agent = await runtime.agent(context);
      const settings = runtime.settings;
      const { model: model2, thinkingLevel } = agent;
      const resolved = model2 === void 0 ? void 0 : runtime.models.getModel(model2.provider, model2.modelId);
      if (model2 === void 0 || resolved === void 0)
        return failNoModel(runtime, model2, context);
      const { attempt, compacted, overflow, threshold: blocked } = task.state.checkpoint;
      if (compacted !== void 0 && overflow !== void 0) {
        const [outcome] = await runtime.outcomes([compacted], context);
        if (outcome?.status !== "completed" || outcome.result.entryId === void 0) {
          return failModelError(runtime, overflow, context);
        }
      }
      if (compacted !== void 0 && blocked === true) {
        const [outcome] = await runtime.outcomes([compacted], context);
        if (outcome !== void 0 && outcome.status !== "completed") {
          return failModelError(runtime, compactionFailure(outcome), context);
        }
      }
      const view2 = await runtime.context(conversationId, context);
      const last = view2.messages.findLast((message) => message.role !== "system");
      if (last?.role !== "user" && last?.role !== "toolResult")
        return failNothingToAnswer(runtime, context);
      const shown = replaySections(view2.messages);
      let env;
      try {
        env = await runtime.env(context);
      } catch (error) {
        if (context.abortSignal?.aborted)
          throw error;
        runtime.report(error, { kind: "host", callback: "env" });
      }
      const input = { conversationId, agent, env, shown: Object.fromEntries(shown), read: runtime };
      const desired = await renderSections(agent.sections, input, shown, (error, section2) => runtime.report(error, {
        kind: "extension",
        ...optionalExtension(sectionExtension(agent, section2.key))
      }), context);
      const entries2 = planSystemEntries(view2, desired, agent.tools, runtime.now());
      const threshold = compacted === void 0 ? thresholdCompaction(view2, entries2, resolved.contextWindow, compactionPolicy(settings, model2, agent.compaction)) : void 0;
      if (threshold === "blocking") {
        await runtime.commit(async (tx) => {
          const child = await createCompaction(tx, conversationId, { reason: "threshold" }, runtime.taskId);
          const checkpoint = { phase: "prepare", attempt, compacted: child, threshold: true };
          return { status: "waiting", checkpoint, on: [child], policy: "allSettled" };
        }, context);
        return;
      }
      await runtime.commit(async (tx) => {
        let cutoff = await tx.latestEntryId(conversationId);
        for (const entry2 of entries2)
          cutoff = (await tx.appendEntry(SystemEntry, conversationId, entry2)).id;
        if (threshold === "background" && (await tx.doc(LiveDoc, conversationId)).compactions === void 0) {
          await createCompaction(tx, conversationId, { reason: "threshold" });
        }
        const request2 = {
          attempt,
          ...compacted === void 0 ? {} : { compacted },
          model: model2,
          thinkingLevel,
          streamOptions: settings.stream,
          cutoff
        };
        return { status: "running", checkpoint: { phase: "request", ...request2 } };
      }, context);
    },
    request: async (task, runtime, context) => {
      if (cutOffTooOften(task, runtime))
        return endCutOff2(runtime, task, context);
      if (task.restarts !== void 0)
        return interrupted(runtime, task.state.checkpoint, context);
      const { attempt, compacted, model: ref, thinkingLevel, streamOptions, cutoff } = task.state.checkpoint;
      const conversationId = runtime.conversationId;
      await runtime.commit(async (tx) => {
        const live = await tx.doc(LiveDoc, conversationId);
        await convertPartial(tx, live, conversationId);
        live.generation = { attempt };
        return void 0;
      }, context, PROGRESS_COMMIT);
      const model2 = runtime.models.getModel(ref.provider, ref.modelId);
      if (model2 === void 0)
        return failNoModel(runtime, ref, context);
      const view2 = await runtime.context(conversationId, context, { at: cutoff });
      let messages = view2.messages;
      await runtime.hooks.each("beforeRequest", async (hook2) => {
        const replaced = await hook2({ messages }, runtime, context);
        if (replaced !== void 0)
          messages = replaced.messages;
      });
      const options = {
        ...streamOptions,
        signal: runtime.signal,
        telemetry: context.telemetry,
        sessionId: await ensureProviderSessionId(runtime, context),
        ...thinkingLevel === "off" ? {} : { reasoning: thinkingLevel },
        onPayload: (payload) => providerPayload(runtime, model2, payload, context)
      };
      const message = await streamResponse(runtime, model2, messages, options, attempt, context);
      const request2 = { attempt, compacted, model: ref, thinkingLevel, cutoff, messages: view2.messages };
      await classify(runtime, request2, message, context);
    },
    /** After the backoff's sleep; a run before `until` (an early wake, or a record of an earlier version) sleeps again. */
    retry: async (task, runtime, context) => {
      const { attempt, compacted, until, poll } = task.state.checkpoint;
      if (cutOffTooOften(task, runtime))
        return endCutOff2(runtime, task, context);
      if (until > runtime.now())
        return runtime.sleepUntil(until, task.state.checkpoint, context);
      await runtime.commit(async (tx) => {
        const live = await tx.doc(LiveDoc, runtime.conversationId);
        const kept = compacted === void 0 ? {} : { compacted };
        if (poll !== void 0) {
          const pollAt = runtime.now();
          live.generation = { attempt: attempt + 1, deferred: { pollAt } };
          return {
            status: "running",
            checkpoint: { phase: "poll", attempt: attempt + 1, ...kept, ...poll, pollAt }
          };
        }
        live.generation = { attempt: attempt + 1 };
        return { status: "running", checkpoint: { phase: "prepare", attempt: attempt + 1, ...kept } };
      }, context);
    },
    /** After the sleep until `pollAt`; a run before it (an early wake, or a record of an earlier version) sleeps again. */
    poll: async (task, runtime, context) => {
      const { attempt, compacted, model: ref, thinkingLevel, cutoff, handle, pollAt } = task.state.checkpoint;
      if (cutOffTooOften(task, runtime))
        return endCutOff2(runtime, task, context);
      if (task.restarts !== void 0)
        return interrupted(runtime, task.state.checkpoint, context);
      if (pollAt > runtime.now())
        return runtime.sleepUntil(pollAt, task.state.checkpoint, context);
      const model2 = runtime.models.getModel(ref.provider, ref.modelId);
      if (model2 === void 0)
        return failNoModel(runtime, ref, context);
      const message = await runtime.models.fetchDeferred(model2, handle, {
        signal: runtime.signal,
        telemetry: context.telemetry
      });
      const request2 = { attempt, compacted, model: ref, thinkingLevel, cutoff, pollAt };
      await classify(runtime, request2, message, context);
    },
    tools: async (task, runtime, context) => {
      if (cutOffTooOften(task, runtime))
        return endCutOff2(runtime, task, context);
      const { assistant, tools, pending } = task.state.checkpoint;
      const [next, ...rest] = pending;
      if (next === void 0)
        return finishToolRound(runtime, assistant, tools, context);
      await runtime.commit(async (tx) => {
        const live = await tx.doc(LiveDoc, runtime.conversationId);
        const slot = live.tools?.find((slot2) => slot2.callId === next && slot2.taskId === void 0);
        const taskId = await createToolTask(tx, runtime, assistant, next, slot?.unoffered);
        if (slot !== void 0)
          slot.taskId = taskId;
        const checkpoint = {
          phase: "tools",
          assistant,
          tools: [...tools, taskId],
          pending: rest
        };
        return { status: "waiting", checkpoint, on: [taskId], policy: "allSettled" };
      }, context);
    },
    /**
     * Ask the `afterRun` hooks for tasks and create them, as the generation's children, in the commit that moves to
     * `drain`; without any, end the run now.
     */
    finish: async (task, runtime, context) => {
      const { run: run2 } = task.state.checkpoint;
      if (cutOffTooOften(task, runtime))
        return endAnsweredCutOff(runtime, task, run2.answer, context);
      const prepared = [];
      await runtime.hooks.each("afterRun", async (hook2) => {
        const asked = await hook2(run2, runtime, context);
        if (asked !== void 0)
          prepareHookTasks(runtime, asked.tasks, prepared);
      });
      if (prepared.length === 0)
        return endAnsweredRun(runtime, run2.answer, context);
      await runtime.commit(async (tx) => {
        const tasks = await createHookTasks(tx, runtime, prepared);
        const live = await tx.doc(LiveDoc, runtime.conversationId);
        if (live.run?.taskId === runtime.taskId && live.run.afterRun !== void 0)
          live.run.afterRun.tasks = tasks;
        const checkpoint = { phase: "drain", answer: run2.answer, tasks };
        return { status: "waiting", checkpoint, on: tasks, policy: "allSettled" };
      }, context);
    },
    /** The after-run tasks are terminal, whatever their outcomes: end the run. */
    drain: async (task, runtime, context) => {
      const { answer: answer2 } = task.state.checkpoint;
      if (cutOffTooOften(task, runtime))
        return endAnsweredCutOff(runtime, task, answer2, context);
      return endAnsweredRun(runtime, answer2, context);
    },
    /** The `afterTools` tasks are terminal: end the round, the run too when one asked to terminate. */
    afterTools: async (task, runtime, context) => {
      if (cutOffTooOften(task, runtime))
        return endCutOff2(runtime, task, context);
      const { assistant, tools, tasks } = task.state.checkpoint;
      let terminate = false;
      const outcomes = await runtime.outcomes(tasks, context);
      for (const [index, outcome] of outcomes.entries()) {
        if (outcome.status !== "completed")
          continue;
        const decision = afterToolsDecision(outcome.result);
        if (decision?.terminate === true)
          terminate = true;
        if (decision !== void 0)
          continue;
        const kind = (await runtime.getTask(tasks[index], context))?.kind;
        const extension = runtime.registry.installed().findLast((installed) => installed.tasks?.some((each) => each.definition.name === kind) === true)?.name;
        const error = new Error(`afterTools task ${tasks[index]} (${kind}) completed with no AfterToolsDecision`);
        runtime.report(error, { kind: "extension", ...optionalExtension(extension) });
      }
      return endToolRound(runtime, assistant, tools, terminate, context);
    },
    /**
     * The `onYield` tasks are terminal: the first in creation order that completed with a continuation continues the
     * run, as a hook's `continue` does; otherwise the answer stands and the run ends with it.
     */
    yield: async (task, runtime, context) => {
      const { answer: answer2, tasks } = task.state.checkpoint;
      if (cutOffTooOften(task, runtime))
        return endAnsweredCutOff(runtime, task, answer2, context);
      const outcomes = await runtime.outcomes(tasks, context);
      const continuation = outcomes.map(yieldContinuation).find((input) => input !== void 0);
      const afterRun = await asksAfterRun(runtime, context);
      await runtime.commit(async (tx) => {
        const boundary = await prepareBoundary(tx, runtime.conversationId, runtime.settings);
        const live = await tx.doc(LiveDoc, runtime.conversationId);
        if (live.run?.taskId === runtime.taskId)
          delete live.run.yield;
        return concludeAnswer(tx, runtime, live, boundary, answer2, continuation, afterRun);
      }, context);
    }
  },
  abort: async (task, runtime, context) => {
    const checkpoint = task.state.checkpoint;
    const polled = deferredOf(checkpoint);
    if (polled !== void 0)
      await cancelDeferred(runtime, polled, context);
    const conversationId = runtime.conversationId;
    const unstarted = checkpoint.phase === "tools" ? await readCalls(runtime, checkpoint.assistant, checkpoint.pending, context) : [];
    await runtime.commit(async (tx) => {
      const live = await tx.doc(LiveDoc, conversationId);
      await convertPartial(tx, live, conversationId);
      for (const call of unstarted) {
        const unoffered = live.tools?.find((slot) => slot.callId === call.id)?.unoffered === true;
        const result = unoffered ? harnessError("tool_unavailable", `Tool ${call.name} is not available`) : harnessError("aborted", `Tool ${call.name} was aborted`);
        await appendToolResult(tx, conversationId, call, result, { timestamp: runtime.now() });
      }
      endRun(tx, live, runtime.taskId, checkpoint.phase === "yield" ? { status: "done", answer: checkpoint.answer } : { status: "unanswered", reason: "aborted" });
      return { status: "terminal", outcome: { status: "aborted" } };
    }, context);
  }
});
async function readCalls(runtime, assistant, callIds, context) {
  const message = (await runtime.entry(AssistantEntry, assistant, context))?.model?.[0];
  const calls = message?.role === "assistant" ? message.content.filter((content) => content.type === "toolCall") : [];
  return callIds.flatMap((id) => calls.filter((call) => call.id === id).slice(0, 1));
}
function createToolTask(tx, runtime, assistant, callId, unoffered) {
  return tx.createTask(ToolTask, { kind: "model", assistant, callId, ...unoffered === void 0 ? {} : { unoffered } }, { ownership: { kind: "task", taskId: runtime.taskId } });
}
function thresholdCompaction(view2, planned, contextWindow, policy) {
  if (!policy.enabled || contextWindow <= 0)
    return void 0;
  const tokens = estimateContext(view2, planned.flatMap((entry2) => entry2.model ?? []));
  const blocking = contextWindow - policy.reserveTokens;
  const background = blocking - policy.backgroundTokens;
  const over = tokens > blocking ? "blocking" : policy.backgroundTokens > 0 && tokens > background ? "background" : void 0;
  if (over === void 0 || selectCut(view2, policy.keepRecentTokens) === void 0)
    return void 0;
  return over;
}
function compactionFailure(outcome) {
  switch (outcome.status) {
    case "failed":
    case "faulted":
      return `Compaction failed: ${outcome.error.message}`;
    case "orphaned":
      return `Compaction failed: ${outcome.reason}`;
    case "aborted":
      return "Compaction was aborted";
  }
}
async function failModelError(runtime, text, context) {
  await runtime.commit(async (tx) => {
    const failure = await prepareFailure(tx, runtime);
    const live = await tx.doc(LiveDoc, runtime.conversationId);
    await endFailedRun(tx, runtime, live, failure, { status: "unanswered", reason: "model_error", detail: text });
    return {
      status: "terminal",
      outcome: { status: "failed", error: { message: text, detail: { reason: "model_error" } } }
    };
  }, context);
}
async function interrupted(runtime, checkpoint, context) {
  const { attempt, compacted } = checkpoint;
  const policy = runtime.settings.retry;
  const retry = policy.enabled && attempt <= policy.maxRetries;
  const until = retry ? runtime.now() + retryDelayMs(policy, attempt) : 0;
  const polled = checkpoint.phase === "poll" ? checkpoint : void 0;
  const text = polled === void 0 ? `The host stopped while the model was answering, on attempt ${attempt}` : `The host stopped while the deferred answer was fetched, on attempt ${attempt}`;
  if (!retry && polled !== void 0)
    await cancelDeferred(runtime, polled, context);
  await runtime.commit(async (tx) => {
    const failure = retry ? void 0 : await prepareFailure(tx, runtime);
    const live = await tx.doc(LiveDoc, runtime.conversationId);
    await convertPartial(tx, live, runtime.conversationId);
    if (failure === void 0) {
      live.generation = { attempt, retry: { at: until, error: text } };
      const poll = polled === void 0 ? {} : {
        poll: {
          model: polled.model,
          ...polled.thinkingLevel === void 0 ? {} : { thinkingLevel: polled.thinkingLevel },
          cutoff: polled.cutoff,
          handle: polled.handle
        }
      };
      const next = { phase: "retry", attempt, ...compacted === void 0 ? {} : { compacted }, until, ...poll };
      return { status: "sleeping", checkpoint: next, until };
    }
    await endFailedRun(tx, runtime, live, failure, { status: "unanswered", reason: "interrupted", detail: text });
    return {
      status: "terminal",
      outcome: { status: "failed", error: { message: text, detail: { reason: "interrupted" } } }
    };
  }, context);
}
async function endCutOff2(runtime, task, context) {
  const checkpoint = task.state.checkpoint;
  const text = `The generation was interrupted ${cutOffCount(task)} in its ${checkpoint.phase} phase`;
  const salvage = salvageable(task, runtime);
  const polled = deferredOf(checkpoint);
  if (salvage && polled !== void 0)
    await cancelDeferred(runtime, polled, context);
  await runtime.commit(async (tx) => {
    const failure = await prepareFailure(tx, runtime);
    const live = await tx.doc(LiveDoc, runtime.conversationId);
    if (salvage)
      await convertPartial(tx, live, runtime.conversationId);
    await endFailedRun(tx, runtime, live, failure, { status: "unanswered", reason: "restart_limit", detail: text });
    return {
      status: "terminal",
      outcome: { status: "failed", error: { message: text, detail: { reason: "restart_limit" } } }
    };
  }, context);
}
function deferredOf(checkpoint) {
  if (checkpoint.phase === "poll")
    return checkpoint;
  return checkpoint.phase === "retry" ? checkpoint.poll : void 0;
}
async function cancelDeferred(runtime, checkpoint, context) {
  const model2 = runtime.models.getModel(checkpoint.model.provider, checkpoint.model.modelId);
  if (model2 === void 0)
    return;
  try {
    await runtime.models.cancelDeferred(model2, checkpoint.handle, {
      signal: runtime.signal,
      telemetry: context.telemetry
    });
  } catch (error) {
    runtime.report(error, { kind: "host", callback: "models" });
  }
}
async function failNoModel(runtime, ref, context) {
  const message = ref === void 0 ? "No model is configured" : `Model ${ref.provider}/${ref.modelId} is not available`;
  await runtime.commit(async (tx) => {
    const failure = await prepareFailure(tx, runtime);
    const live = await tx.doc(LiveDoc, runtime.conversationId);
    await endFailedRun(tx, runtime, live, failure, {
      status: "unanswered",
      reason: "no_model",
      detail: message,
      settlement: { status: "unanswered", reason: "no_model" }
    });
    return { status: "terminal", outcome: { status: "failed", error: { message, detail: { reason: "no_model" } } } };
  }, context);
}
async function failNothingToAnswer(runtime, context) {
  const message = "The conversation has nothing to answer";
  await runtime.commit(async (tx) => {
    const failure = await prepareFailure(tx, runtime);
    const live = await tx.doc(LiveDoc, runtime.conversationId);
    await endFailedRun(tx, runtime, live, failure, { status: "unanswered", reason: "nothing_to_answer" });
    const error = { message, detail: { reason: "nothing_to_answer" } };
    return { status: "terminal", outcome: { status: "failed", error } };
  }, context);
}
async function prepareFailure(tx, runtime) {
  const settings = runtime.settings;
  const policy = settings.afterFailedRun;
  if (policy !== "continue")
    return { policy };
  return { policy, boundary: await prepareBoundary(tx, runtime.conversationId, settings) };
}
async function endFailedRun(tx, runtime, live, failure, end) {
  const conversationId = runtime.conversationId;
  endRun(tx, live, runtime.taskId, end);
  if (failure.policy === "withdraw")
    await withdrawQueuedInputs(tx, conversationId, "run_failed");
  if (failure.boundary === void 0)
    return;
  const { users, first } = await applyBoundary(tx, failure.boundary, "final", runtime.now());
  if (users.length > 0)
    await startRun(tx, conversationId, live, { inputs: users, first }, { keepFailure: true });
}
async function convertPartial(tx, live, conversationId) {
  const partial = live.generation?.message;
  if (partial === void 0)
    return;
  const message = copyJson(partial);
  await appendAssistant(tx, conversationId, { ...message, stopReason: "aborted" });
}
async function providerPayload(runtime, model2, payload, context) {
  let current = payload;
  await runtime.hooks.each("beforeProviderRequest", async (hook2) => {
    const replaced = await hook2({ model: model2, payload: current }, runtime, context);
    if (replaced !== void 0)
      current = replaced.payload;
  });
  return current;
}
async function streamResponse(runtime, model2, messages, options, attempt, context) {
  const interval = runtime.settings.progress.partialIntervalMs;
  let pending;
  let timer;
  let inFlight;
  let stopped = false;
  const changes = new PartialChanges();
  const flush = () => {
    timer = void 0;
    const partial = pending;
    pending = void 0;
    if (partial === void 0 || stopped)
      return;
    inFlight = (async () => {
      const message = copyJson(partial, { omitUndefinedProperties: true });
      const taken = changes.take(message);
      try {
        await runtime.commit(async (tx) => {
          const live = await tx.doc(LiveDoc, runtime.conversationId);
          live.generation ??= { attempt };
          changes.commit(live.generation, message, taken);
          return void 0;
        }, context, PROGRESS_COMMIT);
      } catch (error) {
        changes.restore(taken);
        throw error;
      }
    })().catch((error) => {
      if (!runtime.signal.aborted)
        runtime.report(error);
    }).finally(() => {
      inFlight = void 0;
      if (pending !== void 0 && !stopped)
        timer = runtime.setTimer(flush, interval);
    });
  };
  try {
    const events = runtime.models.streamSimple(model2, { messages: [...messages] }, options);
    for await (const event of events) {
      if (event.type === "done" || event.type === "error" || event.partial.content.length === 0)
        continue;
      changes.observe(event);
      pending = event.partial;
      if (timer === void 0 && inFlight === void 0)
        timer = runtime.setTimer(flush, interval);
    }
    return await events.result();
  } finally {
    stopped = true;
    timer?.();
    await inFlight;
  }
}
async function classify(runtime, request2, message, context) {
  runtime.signal.throwIfAborted();
  const conversationId = runtime.conversationId;
  const { attempt, compacted, model: ref, thinkingLevel, cutoff } = request2;
  if (thinkingLevel !== void 0)
    message.thinkingLevel = thinkingLevel;
  if (message.stopReason === "deferred" && message.deferred !== void 0) {
    const handle = message.deferred;
    const pollAt = Math.max(runtime.now() + (handle.pollAfterMs ?? DEFAULT_POLL_AFTER_MS), request2.pollAt === void 0 ? Number.NEGATIVE_INFINITY : request2.pollAt + 1);
    await runtime.commit(async (tx) => {
      (await tx.doc(LiveDoc, conversationId)).generation = { attempt, deferred: { pollAt } };
      const checkpoint = {
        phase: "poll",
        attempt,
        ...compacted === void 0 ? {} : { compacted },
        model: ref,
        ...thinkingLevel === void 0 ? {} : { thinkingLevel },
        cutoff,
        handle,
        pollAt
      };
      return { status: "sleeping", checkpoint, until: pollAt };
    }, context);
    return;
  }
  await runtime.hooks.each("afterResponse", (hook2) => hook2(message, runtime, context));
  const calls = message.content.filter((content) => content.type === "toolCall");
  if (message.stopReason === "toolUse" && calls.length > 0) {
    return startToolRound(runtime, request2, message, calls, context);
  }
  if (message.stopReason === "stop" || message.stopReason === "length" || message.stopReason === "toolUse") {
    return answer(runtime, message, context);
  }
  const settings = runtime.settings;
  const overflow = message.stopReason === "error" && isContextOverflow(message);
  const compaction = overflow && compacted === void 0 ? compactionPolicy(settings, ref, (await runtime.agent(context)).compaction) : void 0;
  if (compaction?.enabled === true) {
    const view2 = await runtime.context(conversationId, context, { at: cutoff });
    if (selectCut(view2, compaction.keepRecentTokens) !== void 0) {
      const text = message.errorMessage ?? "Context overflow";
      await runtime.commit(async (tx) => {
        const live = await tx.doc(LiveDoc, conversationId);
        await appendAssistant(tx, conversationId, message);
        delete live.generation;
        const child = await createCompaction(tx, conversationId, { reason: "overflow" }, runtime.taskId);
        const checkpoint = { phase: "prepare", attempt, compacted: child, overflow: text };
        return { status: "waiting", checkpoint, on: [child], policy: "allSettled" };
      }, context);
      return;
    }
  }
  const policy = settings.retry;
  const retry = message.stopReason === "error" && !overflow && isRetryableAssistantError(message) && policy.enabled && attempt <= policy.maxRetries;
  const until = retry ? runtime.now() + retryDelayMs(policy, attempt) : 0;
  await runtime.commit(async (tx) => {
    const failure = retry ? void 0 : await prepareFailure(tx, runtime);
    const live = await tx.doc(LiveDoc, conversationId);
    await appendAssistant(tx, conversationId, message);
    if (failure === void 0) {
      live.generation = { attempt, retry: { at: until, error: message.errorMessage ?? "" } };
      const checkpoint = {
        phase: "retry",
        attempt,
        ...compacted === void 0 ? {} : { compacted },
        until
      };
      return { status: "sleeping", checkpoint, until };
    }
    const text = message.errorMessage ?? `Model response ended with stop reason ${message.stopReason}`;
    await endFailedRun(tx, runtime, live, failure, { status: "unanswered", reason: "model_error", detail: text });
    return {
      status: "terminal",
      outcome: { status: "failed", error: { message: text, detail: { reason: "model_error" } } }
    };
  }, context);
}
async function answer(runtime, message, context) {
  let decided = false;
  let continuation;
  const prepared = [];
  await runtime.hooks.each("onYield", async (hook2) => {
    if (decided)
      return;
    const decision = await hook2(message, runtime, context);
    if (decision === void 0)
      return;
    decided = true;
    if (decision.kind === "tasks")
      prepareHookTasks(runtime, decision.tasks, prepared);
    else
      continuation = decision.continue;
  });
  const conversationId = runtime.conversationId;
  if (prepared.length > 0) {
    await runtime.commit(async (tx) => {
      const live = await tx.doc(LiveDoc, conversationId);
      const entry2 = await appendAssistant(tx, conversationId, message);
      const tasks = await createHookTasks(tx, runtime, prepared);
      delete live.generation;
      if (live.run?.taskId === runtime.taskId)
        live.run.yield = { answer: entry2.id, tasks };
      const checkpoint = { phase: "yield", answer: entry2.id, tasks };
      return { status: "waiting", checkpoint, on: tasks, policy: "allSettled" };
    }, context);
    return;
  }
  const afterRun = await asksAfterRun(runtime, context);
  await runtime.commit(async (tx) => {
    const boundary = await prepareBoundary(tx, conversationId, runtime.settings);
    const live = await tx.doc(LiveDoc, conversationId);
    const entry2 = await appendAssistant(tx, conversationId, message);
    return concludeAnswer(tx, runtime, live, boundary, entry2.id, continuation, afterRun);
  }, context);
}
async function concludeAnswer(tx, runtime, live, boundary, answer2, continuation, afterRun) {
  const conversationId = runtime.conversationId;
  const result = { status: "terminal", outcome: { status: "completed", result: { entryId: answer2 } } };
  const continues = takesContinuation(continuation, boundary) ? continuation : void 0;
  if (continues === void 0 && afterRun) {
    const held = holdRun(tx, live, runtime, { reason: "answer", answer: answer2, last: answer2 });
    if (held !== void 0)
      return held;
  }
  const { users, first } = await applyBoundary(tx, boundary, "final", runtime.now());
  if (continues !== void 0) {
    const user = { role: "user", content: continues, timestamp: runtime.now() };
    await tx.appendEntry(UserEntry, conversationId, { model: [user] });
    if (live.run?.taskId === runtime.taskId)
      live.run.turns = 0;
    handOver(live, runtime.taskId, await createGeneration(tx, conversationId));
    delete live.generation;
    return result;
  }
  endRun(tx, live, runtime.taskId, { status: "done", answer: answer2 });
  if (users.length > 0)
    await startRun(tx, conversationId, live, { inputs: users, first });
  return result;
}
function yieldContinuation(outcome) {
  if (outcome.status !== "completed" || !isRecord3(outcome.result))
    return void 0;
  const input = outcome.result.continue;
  if (typeof input === "string")
    return input;
  const content = Array.isArray(input) && input.length > 0 && input.every(isUserContent);
  return content ? input : void 0;
}
function isUserContent(item) {
  if (!isRecord3(item))
    return false;
  if (item.type === "text")
    return typeof item.text === "string";
  return item.type === "image" && typeof item.data === "string" && typeof item.mimeType === "string";
}
function afterToolsDecision(result) {
  if (result === null)
    return {};
  if (!isRecord3(result))
    return void 0;
  const keys = Object.keys(result);
  return keys.every((key) => key === "terminate") && (keys.length === 0 || result.terminate === true) ? result : void 0;
}
function isRecord3(value2) {
  return typeof value2 === "object" && value2 !== null && !Array.isArray(value2);
}
async function asksAfterRun(runtime, context) {
  const hooks = agentHooks(await runtime.agent(context), GenerationTask.definition.name);
  return hooks.some(({ handlers }) => typeof handlers.afterRun === "function");
}
function holdRun(tx, live, runtime, end) {
  const run2 = live.run;
  if (run2?.taskId !== runtime.taskId)
    return void 0;
  for (const id of run2.inputs)
    tx.settleSubmission(id, { status: "done", answer: end.answer });
  run2.inputs = [];
  run2.afterRun = {};
  delete live.generation;
  delete live.tools;
  delete live.nestedTools;
  const summary = { ...end, first: run2.first ?? end.answer };
  return { status: "running", checkpoint: { phase: "finish", run: summary } };
}
function prepareHookTasks(runtime, requests, prepared) {
  const rejected = [];
  for (const request2 of requests) {
    try {
      const name = request2.task.definition.name;
      if (name.startsWith("pi."))
        throw new Error(`A hook cannot start the built-in task ${name}`);
      const installed = runtime.registry.task(name);
      if (installed === void 0)
        throw new Error(`Task ${name} is not installed`);
      const input = copyJson(request2.input, { omitUndefinedProperties: true });
      const definition = installed.definition;
      const checkpoint = copyJson(definition.initial(input), { omitUndefinedProperties: true });
      if (!Object.hasOwn(definition.phases, checkpoint.phase)) {
        throw new Error(`Task ${name} starts at the unknown phase ${String(checkpoint.phase)}`);
      }
      prepared.push({ task: { definition: { ...definition, initial: () => checkpoint } }, input });
    } catch (error) {
      rejected.push(error);
    }
  }
  if (rejected.length === 1)
    throw rejected[0];
  if (rejected.length > 1)
    throw new AggregateError(rejected, `${rejected.length} hook task requests were rejected`);
}
async function createHookTasks(tx, runtime, prepared) {
  const tasks = [];
  for (const { task, input } of prepared) {
    tasks.push(await tx.createTask(task, input, { ownership: { kind: "task", taskId: runtime.taskId } }));
  }
  return tasks;
}
async function endAnsweredRun(runtime, answer2, context) {
  const conversationId = runtime.conversationId;
  await runtime.commit(async (tx) => {
    const boundary = await prepareBoundary(tx, conversationId, runtime.settings);
    const live = await tx.doc(LiveDoc, conversationId);
    const { users, first } = await applyBoundary(tx, boundary, "final", runtime.now());
    endRun(tx, live, runtime.taskId, { status: "done", answer: answer2 });
    if (users.length > 0)
      await startRun(tx, conversationId, live, { inputs: users, first });
    return { status: "terminal", outcome: { status: "completed", result: { entryId: answer2 } } };
  }, context);
}
async function endAnsweredCutOff(runtime, task, answer2, context) {
  const text = `The generation was interrupted ${cutOffCount(task)} in its ${task.state.checkpoint.phase} phase`;
  await runtime.commit(async (tx) => {
    const live = await tx.doc(LiveDoc, runtime.conversationId);
    endRun(tx, live, runtime.taskId, { status: "done", answer: answer2 });
    const completed = { status: "terminal", outcome: { status: "completed", result: { entryId: answer2 } } };
    return endedByCrashes(completed, text);
  }, context);
}
function takesContinuation(continuation, boundary) {
  const items = boundary.inbox.items;
  return continuation !== void 0 && !items.some((item) => item.mode === "steer" || item.mode === "followUp") && !hasQueuedReset(items);
}
async function startToolRound(runtime, request2, message, calls, context) {
  const conversationId = runtime.conversationId;
  const messages = request2.messages ?? (await runtime.context(conversationId, context, { at: request2.cutoff })).messages;
  const offered = new Set(getCurrentTools(messages).map((tool) => tool.name));
  const tools = (await runtime.agent(context)).tools;
  const sequential = runtime.settings.toolExecution === "sequential" || calls.some((call) => offered.has(call.name) && tools.find((tool) => tool.name === call.name)?.executionMode === "sequential");
  await runtime.commit(async (tx) => {
    const live = await tx.doc(LiveDoc, conversationId);
    const entry2 = await appendAssistant(tx, conversationId, message);
    const slots = [];
    const tools2 = [];
    const pending = [];
    for (const call of calls) {
      const unoffered = offered.has(call.name) ? {} : { unoffered: true };
      if (sequential && tools2.length > 0) {
        pending.push(call.id);
        slots.push({ callId: call.id, name: call.name, status: "pending", ...unoffered });
        continue;
      }
      const taskId = await createToolTask(tx, runtime, entry2.id, call.id, unoffered.unoffered);
      tools2.push(taskId);
      slots.push({ callId: call.id, name: call.name, taskId, status: "pending", ...unoffered });
    }
    delete live.generation;
    live.tools = slots;
    if (live.run?.taskId === runtime.taskId) {
      live.run.turns += 1;
      live.run.first ??= entry2.id;
    }
    const checkpoint = { phase: "tools", assistant: entry2.id, tools: tools2, pending };
    return { status: "waiting", checkpoint, on: tools2, policy: "allSettled" };
  }, context);
}
async function finishToolRound(runtime, assistant, tools, context) {
  const { results } = await roundSlots(runtime, context);
  const prepared = [];
  await runtime.hooks.each("afterTools", async (hook2) => {
    const asked = await hook2(assistant, results, runtime, context);
    if (asked !== void 0)
      prepareHookTasks(runtime, asked.tasks, prepared);
  });
  if (prepared.length === 0)
    return endToolRound(runtime, assistant, tools, false, context);
  await runtime.commit(async (tx) => {
    const tasks = await createHookTasks(tx, runtime, prepared);
    const checkpoint = { phase: "afterTools", assistant, tools, tasks };
    return { status: "waiting", checkpoint, on: tasks, policy: "allSettled" };
  }, context);
}
async function roundSlots(runtime, context) {
  const slots = (await runtime.snapshot(LiveDoc, runtime.conversationId, context))?.tools ?? [];
  return { slots, results: slots.flatMap((slot) => slot.entry === void 0 ? [] : [slot.entry]) };
}
async function endToolRound(runtime, assistant, tools, taskTerminates, context) {
  const conversationId = runtime.conversationId;
  const controls = /* @__PURE__ */ new Map();
  const outcomes = await runtime.outcomes(tools, context);
  tools.forEach((id, index) => {
    const outcome = outcomes[index];
    controls.set(id, outcome.status === "completed" && outcome.result.kind !== "nested" ? outcome.result.control : void 0);
  });
  const { slots, results } = await roundSlots(runtime, context);
  const ordered = slots.map((slot) => slot.taskId === void 0 ? void 0 : controls.get(slot.taskId));
  const terminate = taskTerminates || slots.length > 0 && ordered.every((control) => control?.terminate === true);
  const added = ordered.flatMap((control) => control?.addTools ?? []);
  const handoff = ordered.findLast((control) => control?.handoff !== void 0)?.handoff;
  const maxTurns = (await runtime.agent(context)).maxTurns;
  const afterRun = terminate && await asksAfterRun(runtime, context);
  await runtime.commit(async (tx) => {
    const boundary = await prepareBoundary(tx, conversationId, runtime.settings);
    if (added.length > 0)
      await addTools(tx, conversationId, added);
    const live = await tx.doc(LiveDoc, conversationId);
    const now = runtime.now();
    let last = results.reduce((newest, id) => id > newest ? id : newest, assistant);
    if (handoff !== void 0) {
      const message = { role: "user", content: handoff, timestamp: now };
      const entry2 = await tx.appendEntry(ResetEntry, conversationId, { head: "self", model: [message] });
      boundary.head = entry2.id;
      last = entry2.id;
    }
    const turns = live.run?.taskId === runtime.taskId ? live.run.turns : 0;
    const held = afterRun ? holdRun(tx, live, runtime, { reason: "terminate", answer: assistant, last }) : void 0;
    if (held !== void 0)
      return held;
    if (terminate) {
      const { users, first } = await applyBoundary(tx, boundary, "final", now);
      endRun(tx, live, runtime.taskId, { status: "done", answer: assistant });
      if (users.length > 0)
        await startRun(tx, conversationId, live, { inputs: users, first });
    } else if (maxTurns !== void 0 && turns >= maxTurns) {
      const policy = runtime.settings.afterFailedRun;
      const failure = { policy, ...policy === "continue" ? { boundary } : {} };
      await endFailedRun(tx, runtime, live, failure, {
        status: "unanswered",
        reason: "turn_limit",
        detail: turns === 1 ? "1 turn" : `${turns} turns`
      });
    } else {
      const { users, first, reset } = await applyBoundary(tx, boundary, "postTools", now);
      if (reset) {
        endRun(tx, live, runtime.taskId, { status: "unanswered", reason: "reset" });
        if (users.length > 0) {
          await startRun(tx, conversationId, live, { inputs: users, first }, { keepFailure: true });
        }
      } else {
        delete live.tools;
        delete live.nestedTools;
        if (live.run?.taskId === runtime.taskId)
          live.run.inputs.push(...users);
        handOver(live, runtime.taskId, await createGeneration(tx, conversationId));
      }
    }
    return { status: "terminal", outcome: { status: "completed", result: { entryId: assistant } } };
  }, context);
}
async function appendAssistant(tx, conversationId, message) {
  await recordUsage(tx, conversationId, "models", `${message.provider}/${message.model}`, message.usage);
  return tx.appendEntry(AssistantEntry, conversationId, { model: [message] });
}
async function startRun(tx, conversationId, live, run2, options) {
  const { inputs, first } = run2;
  const taskId = await createGeneration(tx, conversationId, { submissionIds: inputs });
  live.run = { taskId, inputs, turns: 0, ...first === void 0 ? {} : { first } };
  if (options?.keepFailure !== true)
    delete live.runFailure;
}
function createGeneration(tx, conversationId, telemetry = {}) {
  return tx.createTask(GenerationTask, {}, { ownership: { kind: "conversation" }, conversationId, ...telemetry });
}
function handOver(live, from, to) {
  if (live.run?.taskId === from)
    live.run.taskId = to;
}

// node_modules/@earendil-works/pi-durable/dist/harness/live.js
var LiveDoc = defineDoc({
  kind: "pi.live",
  version: 3,
  scope: "conversation",
  history: "latest",
  fork: "initial",
  initial: () => ({}),
  // Version 1 named a compaction's trigger `reason`, in `compactions` and `compactionFailure`. Versions 1 and 2 (as
  // builds before `run.turns` stored it) may lack `run.turns`: a run in flight across the upgrade counts its turns
  // from 0. Version 2 already names the trigger `trigger`, so renaming leaves it alone.
  migrate: (value2) => {
    const live = value2;
    const { run: run2, compactions, compactionFailure: compactionFailure2 } = live;
    return {
      ...value2,
      ...run2 === void 0 ? {} : { run: { ...run2, turns: typeof run2.turns === "number" ? run2.turns : 0 } },
      ...compactions === void 0 ? {} : { compactions: compactions.map(renameReason) },
      ...compactionFailure2 === void 0 ? {} : { compactionFailure: renameReason(compactionFailure2) }
    };
  },
  // REMINDER: a complete base whenever nothing runs (spec §8.2): no generation and no running tool slot. That holds
  // while idle, in the commit handing a generation over to its tool round, and between tools, so the delta chain
  // spans at most one generation or the overlapping execution of one round's tools. A slot holds output only while
  // running, so every base is small; a nested call's result lives in its caller's task documents, never here. Do not
  // add a delta-count bound; the tool output benchmark checks this rule.
  checkpointWhen: (value2) => value2.generation === void 0 && !(value2.tools ?? []).some((slot) => slot.status === "running") && !(value2.nestedTools ?? []).some((slot) => slot.status === "running")
});
function renameReason(value2) {
  return Object.fromEntries(Object.entries(value2).map(([key, field]) => [key === "reason" ? "trigger" : key, field]));
}
var PROGRESS_COMMIT = { persistence: { kind: "deferred" } };
var RUN_TASK_KINDS = /* @__PURE__ */ new Set(["pi.generation"]);
var TOOL_TASK_KIND = "pi.tool";
var COMPACTION_TASK_KIND = "pi.compaction";
var LIMITS_RESTARTS = /* @__PURE__ */ new Set([...RUN_TASK_KINDS, TOOL_TASK_KIND, COMPACTION_TASK_KIND]);
function cutOffTooOften(task, runtime) {
  return task.restarts !== void 0 && task.restarts >= runtime.settings.restartLimit;
}
function salvageable(task, runtime) {
  return (task.restarts ?? 0) <= runtime.settings.restartLimit;
}
function cutOffCount(task) {
  const restarts = task.restarts ?? 0;
  return restarts === 1 ? "once" : `${restarts} times in a row`;
}
function endRun(tx, live, taskId, end) {
  if (live.run?.taskId === taskId) {
    const inputs = [...live.run.inputs];
    const { first } = live.run;
    if (end.status === "done") {
      for (const id of inputs)
        tx.settleSubmission(id, { status: "done", answer: end.answer });
    } else if (live.run.afterRun === void 0) {
      const { reason, detail } = end;
      const settlement = end.settlement ?? {
        status: "unanswered",
        reason,
        ...detail === void 0 ? {} : { detail }
      };
      for (const id of inputs)
        tx.settleSubmission(id, settlement);
      live.runFailure = {
        taskId,
        inputs,
        reason,
        ...detail === void 0 ? {} : { detail },
        ...first === void 0 ? {} : { first }
      };
    }
    delete live.run;
  }
  delete live.generation;
  delete live.tools;
  delete live.nestedTools;
}
function addCompactionStatus(live, status) {
  live.compactions ??= [];
  live.compactions.push(status);
}
function compactionStatus(live, taskId) {
  return live.compactions?.find((status) => status.taskId === taskId);
}
function removeCompactionStatus(live, taskId) {
  const statuses = live.compactions;
  if (statuses === void 0)
    return;
  const index = statuses.findIndex((status) => status.taskId === taskId);
  if (index >= 0)
    statuses.splice(index, 1);
  if (statuses.length === 0)
    delete live.compactions;
}
function failCompactionStatus(live, taskId, error) {
  const status = compactionStatus(live, taskId);
  if (status !== void 0)
    live.compactionFailure = { taskId: status.taskId, trigger: status.trigger, error };
  removeCompactionStatus(live, taskId);
}
function toolSlot(live, taskId) {
  return live.tools?.find((each) => each.taskId === taskId) ?? nestedSlot(live, taskId);
}
function findSlot(live, taskId) {
  const slot = live.tools?.find((each) => each.taskId === taskId);
  if (slot !== void 0)
    return { kind: "model", slot };
  const nested = nestedSlot(live, taskId);
  return nested === void 0 ? void 0 : { kind: "nested", slot: nested };
}
function nestedSlot(live, taskId) {
  const nested = live.nestedTools;
  if (nested === void 0)
    return void 0;
  let low = 0;
  let high = nested.length - 1;
  while (low <= high) {
    const middle = low + high >>> 1;
    const candidate = nested[middle];
    if (candidate.taskId === taskId)
      return candidate;
    if (candidate.taskId < taskId)
      low = middle + 1;
    else
      high = middle - 1;
  }
  return void 0;
}
function finishSlot(slot) {
  slot.status = "done";
  clearProgress(slot);
}
function removeNestedSlots(live, taskId) {
  const nested = live.nestedTools;
  if (nested === void 0)
    return;
  const removed = /* @__PURE__ */ new Set([taskId]);
  for (const slot of nested)
    if (removed.has(slot.parentTaskId))
      removed.add(slot.taskId);
  for (let index = nested.length - 1; index >= 0; index--) {
    if (removed.has(nested[index].parentTaskId))
      nested.splice(index, 1);
  }
  if (nested.length === 0)
    delete live.nestedTools;
}
function clearProgress(slot) {
  clearOutput(slot);
  delete slot.details;
  delete slot.diagnostics;
}
function clearOutput(slot) {
  delete slot.output;
  delete slot.droppedBytes;
  delete slot.droppedLines;
}
async function settleSchedulerOutcome(tx, record, outcome) {
  if (record.kind === TOOL_TASK_KIND) {
    const live2 = await tx.doc(LiveDoc, record.conversationId);
    const slot = toolSlot(live2, record.id);
    if (slot !== void 0)
      finishSlot(slot);
    removeNestedSlots(live2, record.id);
    return;
  }
  const detail = outcome.status === "faulted" ? outcome.error.detail : void 0;
  const cutOff = typeof detail === "object" && detail !== null && !Array.isArray(detail) && detail.reason === "restart_limit";
  if (record.kind === COMPACTION_TASK_KIND) {
    const live2 = await tx.doc(LiveDoc, record.conversationId);
    if (cutOff)
      removeCompactionStatus(live2, record.id);
    else
      failCompactionStatus(live2, record.id, outcome.status === "faulted" ? outcome.error.message : outcome.reason);
    return;
  }
  if (!RUN_TASK_KINDS.has(record.kind))
    return;
  const live = await tx.doc(LiveDoc, record.conversationId);
  if (live.run?.taskId !== record.id)
    return;
  const answered = live.run.yield?.answer;
  if (answered !== void 0)
    return endRun(tx, live, record.id, { status: "done", answer: answered });
  if (!cutOff)
    await convertPartial(tx, live, record.conversationId);
  endRun(tx, live, record.id, outcome.status === "faulted" ? { status: "unanswered", reason: cutOff ? "aborted" : "faulted", detail: outcome.error.message } : {
    status: "unanswered",
    reason: "orphaned",
    detail: outcome.reason,
    settlement: { status: "unanswered", reason: outcome.reason }
  });
}

// node_modules/@earendil-works/pi-durable/dist/harness/submissions.js
var Submissions = class {
  #telemetry;
  #session;
  #now;
  /** Read at each admission, on the Session line. */
  #queueModes;
  /** Enable task scheduling; submitting or waiting asks for progress. */
  #resume;
  #waiters = new Waiters();
  #closed = false;
  constructor(session, now, queueModes, resume, telemetry = NOOP_TELEMETRY_CONTEXT) {
    this.#telemetry = telemetry;
    this.#session = session;
    this.#now = now;
    this.#queueModes = queueModes;
    this.#resume = resume;
    session.followCommits((publication) => this.#observe(publication));
    session.subscribeClose(() => {
      this.#closed = true;
      this.#waiters.rejectAll(closedError(this.#session));
    });
  }
  /** Admit a submission in one commit; see `admitSubmission()`. */
  async submit(conversationId, draft, context) {
    const { id } = await this.#traced(conversationId, draft, context, (span) => this.#session.commitWith((tx) => admitSubmission(tx, conversationId, draft, this.#now(), this.#queueModes(), span), withTelemetry(span, context)));
    return new SubmissionHandle(id, this);
  }
  /**
   * Admit a submission inside the caller's commit `tx`, with the rules of `submit()`. The admission is stored or lost
   * with that commit. It must come before the commit's first table write, another admission's included.
   */
  async admit(tx, conversationId, draft) {
    if (!this.#session.ownsTransaction(tx))
      throw new Error("The transaction belongs to another Session");
    if (tx.hasTableWrite)
      throw new ReadAfterWrite("submit(tx, draft)");
    const admission = await this.#traced(conversationId, draft, tx.context, (span) => admitSubmission(tx, conversationId, draft, this.#now(), this.#queueModes(), span));
    return admission.id;
  }
  /** Run one admission in its `pi.durable.submit` span, asking for progress first, as the run it starts needs it. */
  #traced(conversationId, draft, context, admit) {
    this.#resume();
    const startsRun = draft.type !== "write";
    const parent = startsRun ? this.#telemetry : context.telemetry;
    return createTypedSpanStarter(parent, [DURABLE_TELEMETRY_SCHEMA])("pi.durable.submit", {
      "submission.type": draft.type,
      "conversation.id": conversationId
    }, async (span) => {
      if (startsRun)
        span.addLink({ context: context.telemetry });
      try {
        const admission = await admit(span);
        span.setAttributes({ "submission.id": admission.id, result: admission.status });
        return admission;
      } catch (error) {
        span.setStatus({ status: "error" });
        throw error;
      }
    });
  }
  /** Handle for an existing submission, or `undefined`. */
  async get(id, context) {
    const record = await this.#session.readOnLine((storage) => storage.submission(id, context));
    return record === void 0 ? void 0 : new SubmissionHandle(record.id, this);
  }
  async status(id, context) {
    const record = await this.#session.readOnLine((storage) => storage.submission(id, context));
    if (record === void 0)
      throw new Error(`Submission ${id} does not exist`);
    return record;
  }
  async wait(id, context) {
    this.#resume();
    const found = await this.#session.readOnLine(async (storage) => {
      const record = await storage.submission(id, context);
      if (record === void 0)
        throw new Error(`Submission ${id} does not exist`);
      if (isSettled(record))
        return { promise: Promise.resolve(record) };
      if (this.#closed)
        throw closedError(this.#session);
      return { promise: this.#waiters.add(id, context) };
    });
    return found.promise;
  }
  /** Withdraw a queued submission and remove its inbox item; placed inputs and settled submissions are reported. */
  abort(id, context, conversationId) {
    return this.#session.commitWith(async (tx) => {
      const record = await tx.submission(id);
      if (record === void 0 || conversationId !== void 0 && record.conversationId !== conversationId) {
        return "not_found";
      }
      if (record.status === "queued") {
        tx.settleSubmission(id, { status: "unanswered", reason: "aborted" });
        await removeInboxItem(tx, record.conversationId, id);
        return "aborted";
      }
      return record.status === "placed" ? "already_placed" : "settled";
    }, context);
  }
  #observe(publication) {
    if (publication.kind === "memory")
      return;
    for (const change of publication.changes) {
      if (change.type !== "submission" || !isSettled(change.value))
        continue;
      this.#waiters.resolve(change.value.id, change.value);
    }
  }
};
var SubmissionHandle = class {
  id;
  #submissions;
  constructor(id, submissions) {
    this.id = id;
    this.#submissions = submissions;
  }
  status(context) {
    return this.#submissions.status(this.id, context);
  }
  wait(context) {
    return this.#submissions.wait(this.id, context);
  }
  async abort(context) {
    const result = await this.#submissions.abort(this.id, context);
    if (result === "not_found")
      throw new Error(`Submission ${this.id} does not exist`);
    return result;
  }
};
function checkInputEntry(entry2) {
  const { kind } = entry2;
  if (typeof kind !== "string" || kind.length === 0 || kind.startsWith("pi.")) {
    throw new TypeError(`An input entry's kind must be a non-empty string not starting with "pi.", got ${String(kind)}`);
  }
}
async function admitSubmission(tx, conversationId, draft, now, queueModes, span) {
  if (draft.type === "input" && draft.entry !== void 0)
    checkInputEntry(draft.entry);
  if (draft.requestId !== void 0) {
    const existing = await tx.submissionByRequest(conversationId, draft.requestId);
    if (existing !== void 0) {
      if (existing.type !== draft.type) {
        throw new Error(`Request ${draft.requestId} already identifies a submission of type ${existing.type}`);
      }
      return { id: existing.id, status: existing.status === "unanswered" ? "done" : existing.status };
    }
  }
  const fields = {
    conversationId,
    requestId: draft.requestId,
    trace: span?.propagation?.inject(span),
    notify: draft.notify
  };
  if (draft.type === "write" && isDisplayOnly(draft.entry) && !hasQueuedReset((await tx.doc(InboxDoc, conversationId)).items)) {
    const entry3 = await tx.appendEntry(conversationId, draft.entry);
    const write = { ...fields, type: "write", status: "done", entry: entry3.id };
    return { id: (await tx.createSubmission(write)).id, status: "done" };
  }
  const live = await tx.doc(LiveDoc, conversationId);
  const busy = live.run !== void 0;
  if (draft.type === "input" && draft.whenBusy === "steer" && live.run !== void 0 && span?.propagation !== void 0) {
    const run2 = await tx.task(live.run.taskId);
    if (run2?.trace !== void 0)
      span.addLink({ context: span.propagation.extract(run2.trace) });
  }
  if (busy && draft.type === "input" && draft.whenBusy === "reject")
    throw new ConversationBusy(conversationId);
  if (!busy && draft.type === "input" && draft.whenIdle === "reject")
    throw new ConversationIdle(conversationId);
  if (draft.type === "continue") {
    if (busy)
      throw new ConversationBusy(conversationId);
    const boundary2 = await prepareBoundary(tx, conversationId, queueModes);
    const { id: id2 } = await tx.createSubmission({ ...fields, type: "continue", status: "placed" });
    const { users, first } = await applyBoundary(tx, boundary2, "final", now);
    await startRun(tx, conversationId, live, { inputs: [...users, id2], first: live.runFailure?.first ?? first });
    return { id: id2, status: "placed" };
  }
  const boundary = busy ? void 0 : await prepareBoundary(tx, conversationId, queueModes);
  if (boundary === void 0 || boundary.inbox.items.length > 0) {
    const { id: id2 } = await tx.createSubmission({
      ...fields,
      type: draft.type,
      status: "queued"
    });
    const value2 = copyJson(draft.type === "write" ? draft.entry : draft.content, {
      omitUndefinedProperties: true
    });
    const items = (boundary?.inbox ?? await tx.doc(InboxDoc, conversationId)).items;
    if (draft.type === "write")
      items.push({ id: id2, mode: "write", entry: value2 });
    else {
      const mode = draft.whenBusy === "steer" ? "steer" : "followUp";
      const content = value2;
      const entry3 = draft.entry === void 0 ? {} : { entry: pickInputEntry(draft.entry) };
      items.push({ id: id2, mode, content, ...entry3, ...draft.onAbort === "keep" ? { onAbort: "keep" } : {} });
    }
    if (boundary === void 0)
      return { id: id2, status: "queued" };
    const { users, first } = await applyBoundary(tx, boundary, "final", now);
    if (users.length > 0)
      await startRun(tx, conversationId, live, { inputs: users, first });
    return { id: id2, status: draft.type === "write" ? "done" : users.at(-1) === id2 ? "placed" : "queued" };
  }
  if (draft.type === "write") {
    if (isStale(boundary, draft.entry)) {
      const stale = { status: "unanswered", reason: "stale" };
      return {
        id: (await tx.createSubmission({ ...fields, type: "write", ...stale })).id,
        status: "done"
      };
    }
    const entry3 = await tx.appendEntry(conversationId, draft.entry);
    const write = { ...fields, type: "write", status: "done", entry: entry3.id };
    return { id: (await tx.createSubmission(write)).id, status: "done" };
  }
  const entry2 = await appendInput(tx, conversationId, draft.content, draft.entry, now);
  const input = { ...fields, type: "input", status: "placed", entry: entry2.id };
  const { id } = await tx.createSubmission(input);
  await startRun(tx, conversationId, live, { inputs: [id], first: entry2.id });
  return { id, status: "placed" };
}

// node_modules/@earendil-works/pi-durable/dist/harness/compaction.js
var TOOL_RESULT_MAX_CHARS = 2e3;
var SUMMARY_PREFIX = "The conversation history before this point was compacted into the following summary:\n\n<summary>\n";
var SUMMARY_SUFFIX = "\n</summary>";
var SUMMARIZATION_SYSTEM_PROMPT = `You are a context summarization assistant. Your task is to read a conversation between a user and an AI assistant, then produce a structured summary following the exact format specified.

Do NOT continue the conversation. Do NOT respond to any questions in the conversation. ONLY output the structured summary.`;
var SUMMARIZATION_PROMPT = `The messages above are a conversation to summarize. Create a structured context checkpoint summary that another LLM will use to continue the work. If the conversation starts with an earlier summary, preserve its information and fold the newer messages into it.

Use this EXACT format:

## Goal
[What is the user trying to accomplish? Can be multiple items if the session covers different tasks.]

## Constraints & Preferences
- [Any constraints, preferences, or requirements mentioned by user]
- [Or "(none)" if none were mentioned]

## Progress
### Done
- [x] [Completed tasks/changes]

### In Progress
- [ ] [Current work]

### Blocked
- [Issues preventing progress, if any]

## Key Decisions
- **[Decision]**: [Brief rationale]

## Next Steps
1. [Ordered list of what should happen next]

## Critical Context
- [Any data, examples, or references needed to continue]
- [Or "(none)" if not applicable]

Keep each section concise. Preserve exact file paths, function names, and error messages.`;
var CompactionTask = defineTask({
  name: "pi.compaction",
  version: 1,
  initial: () => ({ phase: "select" }),
  phases: {
    select: async (task, runtime, context) => {
      if (cutOffTooOften(task, runtime))
        return failCutOff(runtime, task, context);
      const { conversationId } = runtime;
      const agent = await runtime.agent(context);
      const settings = runtime.settings;
      const ref = agent.model;
      const model2 = ref === void 0 ? void 0 : runtime.models.getModel(ref.provider, ref.modelId);
      if (ref === void 0 || model2 === void 0)
        return failNoModel2(runtime, ref, context);
      const policy = compactionPolicy(settings, ref, agent.compaction);
      const view2 = await runtime.context(conversationId, context);
      const cut = selectCut(view2, policy.keepRecentTokens);
      if (cut === void 0)
        return complete(runtime, context);
      const firstKept = view2.entries[cut].id;
      const { reason, instructions } = task.input;
      const compaction = {
        reason,
        entries: view2.entries.slice(0, cut),
        messages: summarizedMessages(view2, cut),
        firstKept,
        ...instructions === void 0 ? {} : { instructions }
      };
      let decision;
      await runtime.hooks.each("beforeCompact", async (hook2) => {
        if (decision === void 0)
          decision = await hook2(compaction, runtime, context);
      });
      if (decision?.kind === "decline")
        return complete(runtime, context);
      if (decision?.kind === "summary")
        return place(runtime, firstKept, decision.summary, context);
      const request2 = {
        attempt: 1,
        model: ref,
        thinkingLevel: agent.thinkingLevel,
        streamOptions: settings.stream,
        maxTokens: Math.min(Math.floor(0.8 * policy.reserveTokens), model2.maxTokens > 0 ? model2.maxTokens : Number.POSITIVE_INFINITY),
        tail: view2.entries.reduce((tail, entry2) => entry2.id > tail ? entry2.id : tail, firstKept),
        firstKept
      };
      await runtime.commit(() => ({ status: "running", checkpoint: { phase: "summarize", ...request2 } }), context);
    },
    summarize: async (task, runtime, context) => {
      if (cutOffTooOften(task, runtime))
        return failCutOff(runtime, task, context);
      const { phase: _, ...request2 } = task.state.checkpoint;
      const { model: ref, thinkingLevel, streamOptions, maxTokens, tail, firstKept, attempt } = request2;
      const model2 = runtime.models.getModel(ref.provider, ref.modelId);
      if (model2 === void 0)
        return failNoModel2(runtime, ref, context);
      const view2 = await runtime.context(runtime.conversationId, context, { at: tail });
      const cut = view2.entries.findIndex((entry2) => entry2.id === firstKept);
      const now = runtime.now();
      const messages = [
        { role: "system", content: SUMMARIZATION_SYSTEM_PROMPT, timestamp: now },
        {
          role: "user",
          content: [{ type: "text", text: summaryPrompt(summarizedMessages(view2, cut), task.input.instructions) }],
          timestamp: now
        }
      ];
      const { deferred: _deferred, ...forwarded } = streamOptions;
      const options = {
        ...forwarded,
        cacheRetention: "none",
        maxTokens,
        signal: runtime.signal,
        telemetry: context.telemetry,
        sessionId: await ensureProviderSessionId(runtime, context),
        ...thinkingLevel === "off" ? {} : { reasoning: thinkingLevel }
      };
      const message = await runtime.models.completeSimple(model2, { messages }, options);
      runtime.signal.throwIfAborted();
      const summary = summaryText(message);
      const policy = runtime.settings.retry;
      const retry = message.stopReason === "error" && isRetryableAssistantError(message) && policy.enabled && attempt <= policy.maxRetries;
      const until = retry ? runtime.now() + retryDelayMs(policy, attempt) : 0;
      await runtime.commit(async (tx, current) => {
        await recordUsage(tx, runtime.conversationId, "models", `${message.provider}/${message.model}`, message.usage);
        const live = await tx.doc(LiveDoc, runtime.conversationId);
        if (summary !== void 0)
          return placeSummary(tx, runtime, current, live, firstKept, summary);
        if (retry) {
          const status = compactionStatus(live, runtime.taskId);
          if (status !== void 0)
            status.retry = { at: until, error: message.errorMessage ?? "" };
          const checkpoint = { phase: "retry", ...request2, until };
          return { status: "sleeping", checkpoint, until };
        }
        const text = summaryFailure(message);
        failCompactionStatus(live, runtime.taskId, text);
        return {
          status: "terminal",
          outcome: { status: "failed", error: { message: text, detail: { reason: "model_error" } } }
        };
      }, context);
    },
    /** After the backoff's sleep; a run before `until` (an early wake, or a record of an earlier version) sleeps again. */
    retry: async (task, runtime, context) => {
      const { phase: _, until, ...request2 } = task.state.checkpoint;
      if (cutOffTooOften(task, runtime))
        return failCutOff(runtime, task, context);
      if (until > runtime.now())
        return runtime.sleepUntil(until, task.state.checkpoint, context);
      const attempt = request2.attempt + 1;
      await runtime.commit(async (tx) => {
        const status = compactionStatus(await tx.doc(LiveDoc, runtime.conversationId), runtime.taskId);
        if (status !== void 0) {
          status.attempt = attempt;
          delete status.retry;
        }
        return { status: "running", checkpoint: { phase: "summarize", ...request2, attempt } };
      }, context);
    }
  },
  abort: async (_task, runtime, context) => {
    await runtime.commit(async (tx) => {
      removeCompactionStatus(await tx.doc(LiveDoc, runtime.conversationId), runtime.taskId);
      return { status: "terminal", outcome: { status: "aborted" } };
    }, context);
  }
});
async function createCompaction(tx, conversationId, input, owner) {
  const ownership = owner === void 0 ? { kind: "conversation" } : { kind: "task", taskId: owner };
  const background = owner === void 0 && input.reason !== "manual";
  const taskId = await tx.createTask(CompactionTask, input, { ownership, conversationId, background });
  const status = { taskId, trigger: input.reason, blocking: owner !== void 0, attempt: 1 };
  addCompactionStatus(await tx.doc(LiveDoc, conversationId), status);
  return taskId;
}
function compactionPolicy(settings, model2, conversation) {
  const key = `${model2.provider}/${model2.modelId}`;
  const { modelOverrides, ...harness } = settings.compaction;
  const conversationModel = conversation?.modelOverrides?.[key];
  const layers = [
    conversationModel,
    modelOverrides?.[key],
    conversation
  ];
  const field = (name) => layers.find((layer) => layer?.[name] !== void 0)?.[name] ?? harness[name];
  return {
    enabled: conversationModel?.enabled ?? (conversation?.enabled === false ? false : field("enabled")),
    reserveTokens: field("reserveTokens"),
    keepRecentTokens: field("keepRecentTokens"),
    backgroundTokens: field("backgroundTokens")
  };
}
function selectCut(view2, keepRecentTokens) {
  const { contributions } = view2;
  const start = view2.head === void 0 ? 0 : 1;
  const candidates = [];
  for (let index = start; index < contributions.length; index++) {
    if (isCandidate(contributions, index))
      candidates.push(index);
  }
  let kept = 0;
  let cut;
  for (let index = contributions.length - 1; index >= start; index--) {
    for (const message of contributions[index])
      kept += estimateMessageTokens(message);
    if (kept < keepRecentTokens)
      continue;
    cut = candidates.find((candidate) => candidate >= index) ?? candidates.at(-1);
    break;
  }
  if (cut === void 0)
    return void 0;
  for (let index = start; index < cut; index++)
    if (contributions[index].length > 0)
      return cut;
  return void 0;
}
function isCandidate(contributions, index) {
  const first = contributions[index][0];
  if (first?.role === "assistant")
    return true;
  if (first?.role !== "user")
    return false;
  let calls = /* @__PURE__ */ new Set();
  for (let before = index - 1; before >= 0; before--) {
    const assistant = contributions[before].findLast((message) => message.role === "assistant");
    if (assistant === void 0)
      continue;
    calls = new Set(assistant.content.flatMap((content) => content.type === "toolCall" ? [content.id] : []));
    break;
  }
  if (calls.size === 0)
    return true;
  for (let after = index; after < contributions.length; after++) {
    for (const [position, message] of contributions[after].entries()) {
      if (message.role === "assistant" && (after > index || position > 0))
        return true;
      if (message.role === "toolResult" && calls.has(message.toolCallId))
        return false;
    }
  }
  return true;
}
function summarizedMessages(view2, cut) {
  return orderToolResults(view2.contributions.slice(0, cut).flat());
}
function estimateContext(view2, extra) {
  let measured;
  const after = view2.head?.id ?? Number.NEGATIVE_INFINITY;
  for (let index = view2.entries.length - 1; index >= 0 && measured === void 0; index--) {
    if (view2.entries[index].id <= after)
      continue;
    measured = view2.contributions[index].findLast((message) => message.role === "assistant" && calculateContextTokens(message.usage) > 0);
  }
  const from = measured === void 0 ? 0 : view2.messages.lastIndexOf(measured) + 1;
  let tokens = measured === void 0 ? 0 : calculateContextTokens(measured.usage);
  for (const message of view2.messages.slice(from))
    tokens += estimateMessageTokens(message);
  for (const message of extra)
    tokens += estimateMessageTokens(message);
  return tokens;
}
function summaryText(message) {
  if (message.stopReason !== "stop" || message.content.some((content) => content.type === "toolCall"))
    return void 0;
  const text = message.content.flatMap((content) => content.type === "text" ? [content.text] : []).join("\n").trim();
  return text.length === 0 ? void 0 : text;
}
function summaryFailure(message) {
  if (message.stopReason === "error" || message.stopReason === "aborted") {
    return `Summarization failed: ${message.errorMessage ?? message.stopReason}`;
  }
  if (message.stopReason === "length")
    return "Summarization hit the token limit; the summary is incomplete";
  if (message.content.some((content) => content.type === "toolCall"))
    return "Summarization attempted to call a tool";
  return "Summarization produced no text";
}
function summaryPrompt(messages, instructions) {
  const focus = instructions === void 0 ? "" : `

Additional focus: ${instructions}`;
  return `<conversation>
${serializeConversation(messages)}
</conversation>

${SUMMARIZATION_PROMPT}${focus}`;
}
function serializeConversation(messages) {
  const parts = [];
  for (const message of messages) {
    if (message.role === "user") {
      const text = contentText2(message.content);
      if (text.length > 0)
        parts.push(`[User]: ${text}`);
    } else if (message.role === "assistant") {
      const text = message.content.flatMap((content) => content.type === "text" ? [content.text] : []);
      const calls = message.content.flatMap((content) => content.type === "toolCall" ? [
        `${content.name}(${Object.entries(content.arguments).map(([key, value2]) => `${key}=${JSON.stringify(value2)}`).join(", ")})`
      ] : []);
      if (text.length > 0)
        parts.push(`[Assistant]: ${text.join("\n")}`);
      if (calls.length > 0)
        parts.push(`[Assistant tool calls]: ${calls.join("; ")}`);
    } else if (message.role === "toolResult") {
      const text = contentText2(message.content);
      if (text.length > 0)
        parts.push(`[Tool result]: ${truncate(text, TOOL_RESULT_MAX_CHARS)}`);
    }
  }
  return parts.join("\n\n");
}
function contentText2(content) {
  if (typeof content === "string")
    return content;
  return content.flatMap((block) => block.type === "text" && block.text !== void 0 ? [block.text] : []).join("\n");
}
function truncate(text, maxChars) {
  if (text.length <= maxChars)
    return text;
  return `${text.slice(0, maxChars)}

[... ${text.length - maxChars} more characters truncated]`;
}
async function place(runtime, firstKept, summary, context) {
  await runtime.commit(async (tx, current) => placeSummary(tx, runtime, current, await tx.doc(LiveDoc, runtime.conversationId), firstKept, summary), context);
}
async function placeSummary(tx, runtime, current, live, firstKept, summary) {
  removeCompactionStatus(live, runtime.taskId);
  delete live.compactionFailure;
  const text = `${SUMMARY_PREFIX}${summary}${SUMMARY_SUFFIX}`;
  const entry2 = {
    kind: CompactionEntry.kind,
    head: firstKept,
    model: [{ role: "user", content: [{ type: "text", text }], timestamp: runtime.now() }],
    data: { reason: current.input.reason }
  };
  const result = current.owner === void 0 ? {
    submissionId: (await admitSubmission(tx, runtime.conversationId, { type: "write", requestId: `compaction:${runtime.taskId}`, entry: entry2 }, runtime.now(), runtime.settings)).id
  } : { entryId: (await tx.appendEntry(runtime.conversationId, entry2)).id };
  return { status: "terminal", outcome: { status: "completed", result } };
}
async function complete(runtime, context) {
  await runtime.commit(async (tx) => {
    removeCompactionStatus(await tx.doc(LiveDoc, runtime.conversationId), runtime.taskId);
    return { status: "terminal", outcome: { status: "completed", result: {} } };
  }, context);
}
async function failCutOff(runtime, task, context) {
  const message = `Compaction was interrupted ${cutOffCount(task)}`;
  await runtime.commit(async (tx) => {
    failCompactionStatus(await tx.doc(LiveDoc, runtime.conversationId), runtime.taskId, message);
    return {
      status: "terminal",
      outcome: { status: "failed", error: { message, detail: { reason: "restart_limit" } } }
    };
  }, context);
}
async function failNoModel2(runtime, ref, context) {
  const message = ref === void 0 ? "No model is configured" : `Model ${ref.provider}/${ref.modelId} is not available`;
  await runtime.commit(async (tx) => {
    failCompactionStatus(await tx.doc(LiveDoc, runtime.conversationId), runtime.taskId, message);
    return { status: "terminal", outcome: { status: "failed", error: { message, detail: { reason: "no_model" } } } };
  }, context);
}

// node_modules/@earendil-works/pi-durable/dist/harness/define.js
function defineExtension(extension) {
  return extension;
}
function defineTool(tool) {
  return tool;
}
function hook(task, handlers) {
  return { task: task.definition.name, handlers };
}

// node_modules/@earendil-works/pi-ai/dist/session-resources.js
var sessionResourceCleanups = /* @__PURE__ */ new Set();
function cleanupSessionResources(sessionId) {
  const errors = [];
  for (const cleanup of sessionResourceCleanups) {
    try {
      cleanup(sessionId);
    } catch (error) {
      errors.push(error);
    }
  }
  if (errors.length > 0) {
    throw new AggregateError(errors, "Failed to cleanup session resources");
  }
}

// node_modules/@earendil-works/pi-ai/dist/utils/identity.js
var PI_ATTRIBUTION = { name: "pi", url: "https://pi.dev", categories: ["cli-agent"] };
var OPENCODE_HOST = "opencode.ai";
function mergeClientIdentity(...sources) {
  let merged;
  for (const source of sources) {
    if (!source)
      continue;
    merged = { ...merged };
    if (source.userAgent !== void 0)
      merged.userAgent = source.userAgent;
    if (source.attribution !== void 0)
      merged.attribution = source.attribution;
    if (source.version !== void 0)
      merged.version = source.version;
  }
  return merged;
}
function matchesHost(baseUrl, expectedHost) {
  try {
    return new URL(baseUrl).hostname === expectedHost;
  } catch {
    return false;
  }
}
function isOpenCode(target) {
  return target.provider === "opencode" || target.provider === "opencode-go" || matchesHost(target.baseUrl, OPENCODE_HOST);
}
function getOpenCodeSessionHeaders(target, sessionId) {
  return sessionId && isOpenCode(target) ? { "x-opencode-session": sessionId } : void 0;
}
function isMutableModels(models) {
  return "setProvider" in models && "deleteProvider" in models && "clearProviders" in models;
}
function withClientIdentity(models, identity) {
  const withIdentity = (options) => ({ ...options, identity: mergeClientIdentity(identity, options?.identity) });
  const wrapped = {
    getProviders: () => models.getProviders(),
    getProvider: (id) => models.getProvider(id),
    getModels: (provider2) => models.getModels(provider2),
    getModel: (provider2, id) => models.getModel(provider2, id),
    getModelsOfType: (type, provider2) => models.getModelsOfType(type, provider2),
    getModelOfType: (type, provider2, id) => models.getModelOfType(type, provider2, id),
    getAllModels: (provider2) => models.getAllModels(provider2),
    refresh: (options) => models.refresh(options),
    checkAuth: (providerId, options) => models.checkAuth(providerId, options),
    getAvailable: (providerId, options) => models.getAvailable(providerId, options),
    getAvailableOfType: (type, providerId, options) => models.getAvailableOfType(type, providerId, options),
    getAllAvailable: (providerId, options) => models.getAllAvailable(providerId, options),
    getAuth: models.getAuth.bind(models),
    login: (providerId, type, interaction, options) => models.login(providerId, type, interaction, options),
    logout: (providerId, options) => models.logout(providerId, options),
    stream: (model2, context, options) => models.stream(model2, context, withIdentity(options)),
    complete: (model2, context, options) => models.complete(model2, context, withIdentity(options)),
    streamSimple: (model2, context, options) => models.streamSimple(model2, context, withIdentity(options)),
    completeSimple: (model2, context, options) => models.completeSimple(model2, context, withIdentity(options)),
    streamDeferred: (model2, handle, options) => models.streamDeferred(model2, handle, withIdentity(options)),
    fetchDeferred: (model2, handle, options) => models.fetchDeferred(model2, handle, withIdentity(options)),
    cancelDeferred: (model2, handle, options) => models.cancelDeferred(model2, handle, withIdentity(options)),
    generateImages: (model2, context, options) => models.generateImages(model2, context, withIdentity(options)),
    classify: (model2, context, options) => models.classify(model2, context, withIdentity(options))
  };
  if (!isMutableModels(models))
    return wrapped;
  const mutable = {
    ...wrapped,
    setProvider: (provider2) => models.setProvider(provider2),
    deleteProvider: (id) => models.deleteProvider(id),
    clearProviders: () => models.clearProviders()
  };
  return mutable;
}

// node_modules/@earendil-works/pi-durable/dist/harness/registry.js
var SECTION_KEY = /^[a-z][a-z0-9_-]*$/;
var BUILTIN_TASKS = [GenerationTask, ToolTask, CompactionTask];
var RegistryState = class {
  #extensions;
  #byName;
  #tasks;
  constructor(extensions) {
    this.#extensions = extensions;
    this.#byName = new Map(extensions.map((extension) => [extension.name, extension]));
    const tasks = /* @__PURE__ */ new Map();
    for (const task of BUILTIN_TASKS)
      tasks.set(task.definition.name, task);
    for (const extension of extensions) {
      for (const task of extension.tasks ?? []) {
        const name = task.definition.name;
        if (tasks.has(name))
          throw new Error(`Task ${name} of extension ${extension.name} is already installed`);
        tasks.set(name, task);
      }
    }
    this.#tasks = tasks;
  }
  installed() {
    return this.#extensions;
  }
  extension(name) {
    return this.#byName.get(name);
  }
  tools() {
    return this.#extensions.flatMap((extension) => (extension.tools ?? []).map((tool) => ({ extension, tool })));
  }
  sections() {
    return this.#extensions.flatMap((extension) => (extension.sections ?? []).map((section2) => ({ extension, section: section2 })));
  }
  tasks() {
    return [...this.#tasks.values()];
  }
  task(name) {
    return this.#tasks.get(name);
  }
};
var RegistryImpl = class {
  #current = new RegistryState([]);
  #listeners = /* @__PURE__ */ new Set();
  snapshot() {
    return this.#current;
  }
  subscribe(listener) {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }
  install(extension) {
    validateExtension(extension);
    const current = this.#current.installed();
    const index = current.findIndex((installed) => installed.name === extension.name);
    const next = index < 0 ? [...current, extension] : current.map((installed, at) => at === index ? extension : installed);
    this.#publish(next);
  }
  uninstall(extension) {
    const current = this.#current.installed();
    if (!current.some((installed) => installed.name === extension.name))
      return;
    this.#publish(current.filter((installed) => installed.name !== extension.name));
  }
  /** Build and validate the next state, which throws on a task name collision, then publish it synchronously. */
  #publish(extensions) {
    this.#current = new RegistryState(extensions);
    for (const listener of [...this.#listeners])
      listener();
  }
};
function validateExtension(extension) {
  const tools = /* @__PURE__ */ new Set();
  for (const tool of extension.tools ?? []) {
    if (tools.has(tool.name))
      throw new Error(`Extension ${extension.name} has two tools named ${tool.name}`);
    tools.add(tool.name);
  }
  const sections = /* @__PURE__ */ new Set();
  for (const { key } of extension.sections ?? []) {
    if (!SECTION_KEY.test(key))
      throw new TypeError(`Section key ${JSON.stringify(key)} must match ${SECTION_KEY}`);
    if (key === INSTRUCTIONS_KEY)
      throw new Error(`Section key ${key} is reserved for the agent's instructions`);
    if (sections.has(key))
      throw new Error(`Extension ${extension.name} has two sections with key ${key}`);
    sections.add(key);
  }
}
function createRegistry() {
  return new RegistryImpl();
}

// node_modules/@earendil-works/pi-durable/dist/harness/task-graph.js
var LIVE_STATUSES2 = ["pending", "running", "waiting", "sleeping", "completing"];
var SCAN_PAGE_SIZE4 = 256;
var TaskGraphView = class {
  #session;
  #blocking;
  #mount;
  #closed = false;
  constructor(session, blocking) {
    this.#session = session;
    this.#blocking = blocking;
    session.followCommits((publication, context) => {
      if (this.#mount === void 0 || publication.kind === "memory")
        return;
      advance(this.#mount, publication, context, blocking.blocked, (error) => session.report(error));
    });
    blocking.subscribeBlocked(() => this.#refreshBlocked());
    session.subscribeClose(() => {
      this.#closed = true;
      const ends = closeEnds(this.#session.failure);
      for (const observer of [...this.#mount?.observers ?? []]) {
        contained(() => observer.end(closeEndOf(observer, ends)), (error) => session.report(error));
      }
      this.#mount = void 0;
    });
  }
  /**
   * Attach a synchronous observer of the graph (`Harness.observeTaskGraph()`), behind `guardObserver()`; `context`
   * governs only the attachment.
   */
  async observe(observer, context) {
    let value2;
    const attached = await this.#attach((current, release) => {
      value2 = current;
      return guardObserver(observer, release, (error) => this.#session.report(error));
    }, context);
    const signal = context.abortSignal;
    if (signal?.aborted) {
      attached.detach();
      throw signal.reason;
    }
    return observation(value2, attached.observer);
  }
  /** A serialized watch of the graph, an observer of its mount; aborting `context` ends it `aborted`. */
  async watch(context) {
    const { observer } = await this.#attach((value2, release) => new Watch(value2, release, (error) => this.#session.report(error)), context);
    const signal = context.abortSignal;
    if (signal?.aborted) {
      observer.abort();
      throw signal.reason;
    }
    if (signal !== void 0)
      observer.observeAbort(signal);
    return observer;
  }
  /** Register an observer created from the current revision, atomically on the Session line. */
  #attach(create, context) {
    return this.#session.readOnLine(async (storage) => {
      const mount = this.#mount ?? {
        ...await this.#build(storage, context),
        observers: /* @__PURE__ */ new Set()
      };
      const detach = () => {
        mount.observers.delete(observer);
        if (mount.observers.size === 0 && this.#mount === mount)
          this.#mount = void 0;
      };
      const observer = create(mount.value, detach);
      if (this.#closed)
        throw closedError(this.#session);
      context.abortSignal?.throwIfAborted();
      this.#mount = mount;
      mount.observers.add(observer);
      return { observer, detach };
    });
  }
  /** On the Session line: derive every node's blocked reason again, and publish the ones that changed. */
  #refreshBlocked() {
    if (this.#mount === void 0 || this.#closed)
      return;
    this.#session.readOnLine(async () => {
      const mount = this.#mount;
      if (mount === void 0)
        return;
      const ops = [];
      for (const [key, record] of mount.records) {
        const blocked = this.#blocking.blocked(record);
        if (blocked === mount.value.tasks[key]?.blocked)
          continue;
        ops.push(blocked === void 0 ? ["d", ["tasks", key, "blocked"]] : ["s", ["tasks", key, "blocked"], blocked]);
      }
      publish(mount, ops, BACKGROUND_CONTEXT, (error) => this.#session.report(error));
    }).catch(() => {
    });
  }
  /** Read the graph on the line, through the line's `storage`. */
  async #build(storage, context) {
    const tasks = {};
    const live = /* @__PURE__ */ new Map();
    const records = [];
    for (const status of LIVE_STATUSES2) {
      records.push(...await scanAll((cursor) => storage.scanTasks({ status }, SCAN_PAGE_SIZE4, cursor, context)));
    }
    records.sort((a, b) => a.id - b.id);
    for (const record of records) {
      const owned = await scanAll((cursor) => storage.scanConversations({ ownerTaskId: record.id }, SCAN_PAGE_SIZE4, cursor, context));
      const conversations = owned.map((conversation) => conversation.id).sort((a, b) => a - b);
      const subject = blockedSubject(record);
      tasks[String(record.id)] = nodeOf2(record, conversations, this.#blocking.blocked(subject));
      live.set(String(record.id), subject);
    }
    return { value: { tasks }, records: live };
  }
};
function advance(mount, publication, context, blocked, report2) {
  const ops = [];
  const changed = /* @__PURE__ */ new Map();
  const node = (key) => changed.has(key) ? changed.get(key) : mount.value.tasks[key];
  for (const change of publication.changes) {
    if (change.type !== "task")
      continue;
    const record = change.value;
    const key = String(record.id);
    const previous = node(key);
    if (record.state.status === "terminal") {
      mount.records.delete(key);
      if (previous === void 0)
        continue;
      ops.push(["d", ["tasks", key]]);
      changed.set(key, void 0);
      continue;
    }
    const subject = blockedSubject(record);
    mount.records.set(key, subject);
    const next = nodeOf2(record, previous?.conversations ?? [], blocked(subject));
    if (previous !== void 0 && JSON.stringify(next) === JSON.stringify(previous))
      continue;
    ops.push(["s", ["tasks", key], next]);
    changed.set(key, next);
  }
  const created = /* @__PURE__ */ new Map();
  for (const change of publication.changes) {
    if (change.type !== "conversation" || change.value.owner === void 0)
      continue;
    const key = String(change.value.owner.taskId);
    if (node(key) !== void 0)
      created.set(key, [...created.get(key) ?? [], change.value.id]);
  }
  for (const [key, ids] of created) {
    const conversations = [...node(key).conversations, ...ids].sort((a, b) => a - b);
    ops.push(["s", ["tasks", key, "conversations"], conversations]);
  }
  publish(mount, ops, context, report2);
}
function publish(mount, ops, context, report2) {
  if (ops.length === 0)
    return;
  mount.value = applyImmutable(mount.value, ops);
  const frameContext = withoutAbortSignal(context);
  const call = { kind: "value", value: mount.value, ops, retired: false };
  for (const observer of [...mount.observers])
    contained(() => observer.advance(call, frameContext), report2);
}
function nodeOf2(record, conversations, blocked) {
  return {
    id: record.id,
    kind: record.kind,
    conversationId: record.conversationId,
    ...record.owner === void 0 ? {} : { owner: record.owner },
    background: record.background,
    abortRequested: record.abortRequested,
    state: stateOf(record),
    conversations,
    ...blocked === void 0 ? {} : { blocked }
  };
}
function stateOf(record) {
  const state = record.state;
  switch (state.status) {
    case "pending":
    case "running":
      return { status: state.status, phase: phaseOf(state.checkpoint) };
    case "waiting":
      return { status: "waiting", phase: phaseOf(state.checkpoint), on: [...state.on], policy: state.policy };
    case "sleeping":
      return {
        status: "sleeping",
        phase: phaseOf(state.checkpoint),
        ...state.until === void 0 ? {} : { until: state.until },
        ...state.signals === void 0 ? {} : { signals: state.signals.map(({ signal, key }) => ({ signal, key })) }
      };
    // Terminal records never reach here: they leave the graph.
    case "completing":
    case "terminal":
      return { status: "completing", outcome: state.outcome.status };
  }
}
function phaseOf(checkpoint) {
  return checkpoint.phase;
}

// node_modules/@earendil-works/pi-durable/dist/harness/view.js
var DEFAULT_WINDOW_MIN = 50;
var MOUNTED = [
  AgentDoc,
  LiveDoc,
  InboxDoc,
  ProviderDoc,
  UsageDoc
];
var MOUNTED_KINDS = new Set(MOUNTED.map((token) => token.definition.kind));
var SCAN_PAGE_SIZE5 = 256;
var VIEWS = /* @__PURE__ */ new WeakMap();
function resolveWindow(window) {
  const min = window?.min ?? DEFAULT_WINDOW_MIN;
  if (!Number.isSafeInteger(min) || min < 1)
    throw new RangeError(`Window min must be an integer >= 1, got ${min}`);
  const max = window?.max ?? 2 * min;
  if (!Number.isSafeInteger(max) || max < min) {
    throw new RangeError(`Window max must be an integer >= min (${min}), got ${max}`);
  }
  const from = window?.from;
  if (from !== void 0 && !Number.isSafeInteger(from)) {
    throw new RangeError(`Window from must be an entry ID, got ${from}`);
  }
  return { from, min, max };
}
var ConversationViews = class {
  #session;
  #mounts = /* @__PURE__ */ new Map();
  #closed = false;
  constructor(session) {
    this.#session = session;
    VIEWS.set(session, this);
    session.followCommits((publication, context) => {
      for (const [id, mount] of this.#mounts)
        advance2(id, mount, publication, context, (error) => this.report(error));
    });
    session.subscribeClose(() => {
      this.#closed = true;
      const ends = closeEnds(this.#session.failure);
      for (const mount of this.#mounts.values())
        for (const windowed of [...mount.observers]) {
          contained(() => windowed.observer.end(closeEndOf(windowed.observer, ends)), (error) => this.report(error));
        }
      this.#mounts.clear();
    });
  }
  /** Report an observer's listener error through the Harness. */
  report(error) {
    this.#session.report(error);
  }
  /**
   * Attach a synchronous observer of the view (`Harness.observeConversation()`), behind `guardObserver()`; `context`
   * governs only the attachment.
   */
  async observe(id, observer, context, window) {
    let value2;
    const attached = await this.attach(id, window, (current, release) => {
      value2 = current;
      return guardObserver(observer, release, (error) => this.report(error));
    }, context);
    const signal = context.abortSignal;
    if (signal?.aborted) {
      attached.detach();
      throw signal.reason;
    }
    return observation(value2, attached.observer);
  }
  /** A serialized watch of the view, an observer of its mount; aborting `context` ends it `aborted`. */
  async watch(id, context, window) {
    const { observer } = await this.attach(id, window, (value2, release) => new Watch(value2, release, (error) => this.#session.report(error)), context);
    const signal = context.abortSignal;
    if (signal?.aborted) {
      observer.abort();
      throw signal.reason;
    }
    if (signal !== void 0)
      observer.observeAbort(signal);
    return observer;
  }
  /**
   * Register an observer created from its window's first revision, atomically on the Session line: it sees every later
   * publication and nothing earlier. `release` drops it, and the mount with its last observer.
   */
  async attach(id, window, create, context) {
    const bounds = resolveWindow(window);
    return this.#session.readOnLine(async (storage) => {
      const mount = this.#mounts.get(id) ?? await this.#build(storage, id, context);
      const { entries: entries2, before } = await loadWindow(storage, id, bounds, context);
      const value2 = view(mount.conversation, entries2, before, mount.docs);
      let windowed;
      const detach = () => {
        if (windowed !== void 0)
          mount.observers.delete(windowed);
        if (mount.observers.size === 0 && this.#mounts.get(id) === mount)
          this.#mounts.delete(id);
      };
      const observer = create(value2, detach);
      if (this.#closed)
        throw closedError(this.#session);
      context.abortSignal?.throwIfAborted();
      windowed = { min: bounds.min, max: bounds.max, value: value2, observer };
      this.#mounts.set(id, mount);
      mount.observers.add(windowed);
      return { observer, detach };
    });
  }
  /** Hydrate a mount on the line, through the line's `storage`. */
  async #build(storage, id, context) {
    const conversation = await storage.conversation(id, context);
    if (conversation === void 0)
      throw new Error(`Conversation ${id} does not exist`);
    const docs = {};
    const incarnations = /* @__PURE__ */ new Map();
    for (const token of MOUNTED) {
      const loaded = await this.#session.conversationDocumentOnLine(token, id, context);
      if (loaded === void 0)
        continue;
      docs[token.definition.kind] = loaded.value;
      incarnations.set(token.definition.kind, { id: loaded.record.id, version: loaded.version });
    }
    return { conversation, docs, incarnations, observers: /* @__PURE__ */ new Set() };
  }
};
function view(conversation, entries2, before, docs) {
  return before === void 0 ? { conversation, entries: entries2, docs } : { conversation, entries: entries2, before, docs };
}
async function loadWindow(storage, conversationId, bounds, context) {
  const { from, min, max } = bounds;
  if (from !== void 0) {
    const since = await scanUpTo(storage, { conversationId, minEntryId: from, order: "ascending" }, max + 1, context);
    if (since.length <= max) {
      const query = { conversationId, maxEntryId: idFromNumber(from - 1) };
      const previous = (await storage.scanEntries(query, 1, void 0, context)).items[0];
      return { entries: since, before: previous?.id };
    }
  }
  const newest = await scanUpTo(storage, { conversationId }, min + 1, context);
  const before = newest.length > min ? newest.pop().id : void 0;
  return { entries: newest.reverse(), before };
}
async function scanUpTo(storage, query, limit, context) {
  const entries2 = [];
  let cursor;
  do {
    const page3 = await storage.scanEntries(query, Math.min(SCAN_PAGE_SIZE5, limit - entries2.length), cursor, context);
    entries2.push(...page3.items);
    cursor = page3.next;
  } while (cursor !== void 0 && entries2.length < limit);
  return entries2;
}
function advance2(id, mount, publication, context, report2) {
  const docOps = [];
  const appended = [];
  for (const change of publication.changes) {
    if (change.type === "entry" && change.value.conversationId === id) {
      appended.push(change.value);
      continue;
    }
    if (change.type !== "document" || change.conversationId !== id)
      continue;
    const kind = change.record.kind;
    if (!MOUNTED_KINDS.has(kind) || change.record.key !== void 0)
      continue;
    const path = ["docs", kind];
    const mounted = mount.incarnations.get(kind);
    if (change.kind === "retire") {
      if (mounted?.id !== change.record.id)
        continue;
      mount.incarnations.delete(kind);
      docOps.push(["d", path]);
    } else if (mounted?.id === change.record.id && mounted.version === change.version) {
      for (const op of change.ops)
        docOps.push(prefixed(op, path));
    } else {
      mount.incarnations.set(kind, { id: change.record.id, version: change.version });
      docOps.push(["s", path, change.value]);
    }
  }
  if (docOps.length === 0 && appended.length === 0)
    return;
  if (docOps.length > 0)
    mount.docs = applyImmutable({ docs: mount.docs }, docOps).docs;
  const frameContext = withoutAbortSignal(context);
  const inserted = appended;
  for (const windowed of [...mount.observers]) {
    const previous = windowed.value;
    let entries2 = previous.entries;
    let before = previous.before;
    let ops = docOps;
    if (appended.length > 0) {
      ops = [...docOps, ["p", ["entries"], entries2.length, 0, inserted]];
      entries2 = entries2.concat(appended);
      if (entries2.length > windowed.max) {
        const drop = entries2.length - windowed.min;
        before = entries2[drop - 1].id;
        entries2 = entries2.slice(drop);
        ops.push(["p", ["entries"], 0, drop, []], ["s", ["before"], before]);
      }
    }
    windowed.value = view(mount.conversation, entries2, before, mount.docs);
    const call = { kind: "value", value: windowed.value, ops, retired: false };
    contained(() => windowed.observer.advance(call, frameContext), report2);
  }
}
function prefixed(op, prefix) {
  const at = (path) => [...prefix, ...path];
  switch (op[0]) {
    case "r":
      return ["s", prefix, op[1]];
    case "p":
      return ["p", at(op[1]), op[2], op[3], op[4]];
    case "m":
      return ["m", at(op[1]), op[2]];
    case "s":
      return ["s", at(op[1]), op[2]];
    case "d":
      return ["d", at(op[1])];
    case "a":
      return ["a", at(op[1]), op[2]];
    case "t":
      return ["t", at(op[1]), op[2]];
  }
}

// node_modules/@earendil-works/pi-durable/dist/harness/harness.js
var SCAN_PAGE_SIZE6 = 256;
var SCHEDULER_INDEX_SIZES = /* @__PURE__ */ Symbol.for("pi-durable.schedulerIndexSizes");
var SCHEDULER_IDLE_STATE = /* @__PURE__ */ Symbol.for("pi-durable.schedulerIdleState");
var ConversationImpl = class {
  id;
  #host;
  constructor(id, host) {
    this.id = id;
    this.#host = host;
  }
  agent(context) {
    return this.#host.harness.resolveAgent(this.id, void 0, context);
  }
  configure(change, context) {
    return this.#host.harness.commitWith((tx) => configure(tx, this.id, change), context);
  }
  submit(submission2, context) {
    return this.#host.submissions.submit(this.id, submission2, context);
  }
  admit(tx, submission2) {
    return this.#host.submissions.admit(tx, this.id, submission2);
  }
  async compact(instructions, context) {
    this.#host.tasks.resume();
    const input = { reason: "manual", ...instructions === void 0 ? {} : { instructions } };
    return this.#host.harness.commitWith((tx) => createCompaction(tx, this.id, input), context);
  }
  async reset(handoff, context) {
    const model2 = handoff === void 0 ? {} : { model: [{ role: "user", content: handoff, timestamp: this.#host.now() }] };
    const entry2 = { kind: ResetEntry.kind, head: "self", ...model2 };
    await this.#host.submissions.submit(this.id, { type: "write", entry: entry2 }, context);
  }
  commit(change, context, options) {
    return this.#host.harness.commitWith(change, context, { conversationId: this.id }, options);
  }
  context(context, options) {
    return readContext(this.#host.harness, this.#host.storage, this.id, context, options?.at);
  }
  entries(query, limit, cursor, context) {
    const scan = conversationEntries(this.id, query);
    return this.#host.harness.readOnLine((storage) => storage.scanEntries(scan, limit, cursor, context));
  }
  fork(at, options, context) {
    return this.#host.create({ kind: "fork", parentId: this.id, at, ownership: options.ownership }, options, context);
  }
  async abort(context, options) {
    this.#host.tasks.resume();
    return this.#host.tasks.abortConversation(this.id, options?.background === true, context);
  }
  async waitForIdle(context) {
    this.#host.tasks.resume();
    return this.#host.tasks.waitForIdle(this.id, context);
  }
  watch(context, window) {
    return this.#host.views.watch(this.id, context, window);
  }
};
var DEFAULT_HARNESS_IDENTITY = { attribution: PI_ATTRIBUTION };
function currentModels(models, identity) {
  const merged = mergeClientIdentity(DEFAULT_HARNESS_IDENTITY, identity) ?? DEFAULT_HARNESS_IDENTITY;
  if (typeof models === "function")
    return () => withClientIdentity(models(), merged);
  const wrapped = withClientIdentity(models, merged);
  return () => wrapped;
}
function currentSettings(settings) {
  return typeof settings === "function" ? settings : () => settings;
}
var HarnessImpl = class extends SessionImpl {
  #options;
  #hostSettings;
  #report;
  #host;
  #tasks;
  #submissions;
  #taskGraph;
  constructor(rawStorage, options, context) {
    const report2 = safeReport(options.onReport, options.telemetry ?? NOOP_TELEMETRY_CONTEXT);
    const now = safeNow(options.now, report2);
    const hostSettings = currentSettings(options.settings);
    super(rawStorage, now, () => hostSettings()?.documentRetentionMs, options.setTimer, options.readOnly === true, () => hostSettings()?.progress?.persistWithinMs);
    const storage = this.storage;
    this.#options = options;
    this.#report = report2;
    this.#hostSettings = hostSettings;
    const settings = () => resolveSettings(hostSettings());
    this.#tasks = new TaskScheduler({
      telemetry: options.telemetry,
      session: this,
      storage,
      registry: options.registry,
      models: currentModels(options.models, options.identity),
      agent: (id, snapshot, callContext) => this.resolveAgent(id, snapshot, callContext),
      settings,
      env: (id, callContext) => this.buildEnv(id, callContext),
      now,
      onWake: options.onWake,
      timers: hostTimers(options.setTimer, (error) => report2(error, { kind: "host_error", callback: "setTimer" })),
      writeAtClose: (writes) => this.writeAtClose(writes),
      report: this.#report,
      limitsRestarts: (kind) => LIMITS_RESTARTS.has(kind),
      keepsAbandoned: keepsChildren,
      gated: gatedCall,
      settleOutcome: settleSchedulerOutcome,
      withdrawInputs: withdrawAbortedInputs,
      conversation: async (id, binding, callContext) => {
        const record = await this.readOnLine((line) => line.conversation(id, callContext));
        return record === void 0 ? void 0 : boundConversation(id, binding, this.#submissions, this.#tasks);
      },
      context: withoutAbortSignal(context),
      readOnly: options.readOnly === true
    });
    this.#submissions = new Submissions(this, now, settings, () => this.#tasks.resume(), options.telemetry);
    this.#taskGraph = new TaskGraphView(this, {
      blocked: (record) => this.#tasks.blockedReason(record),
      subscribeBlocked: (listener) => this.#tasks.subscribeBlocked(listener)
    });
    this.#host = {
      harness: this,
      storage,
      tasks: this.#tasks,
      submissions: this.#submissions,
      views: new ConversationViews(this),
      now,
      create: (target, createOptions, context2) => this.#create(target, createOptions, context2)
    };
  }
  /** Resolve a conversation's committed `pi.agent` against `snapshot`, or the current one, and the current settings. */
  async resolveAgent(id, snapshot, context) {
    const registry = snapshot ?? this.#options.registry.snapshot();
    const state = await this.snapshot(AgentDoc, id, context);
    return resolveAgent(state, registry, resolveSettings(this.#hostSettings()), (error, extension) => this.#report(error, { kind: "extension_error", conversationId: id, extension }, context));
  }
  /** Build a conversation's environment from its current `cwd`; `undefined` without an `env` option. */
  async buildEnv(id, context) {
    const build = this.#options.env;
    if (build === void 0)
      return void 0;
    const cwd = (await this.snapshot(AgentDoc, id, context))?.cwd;
    return build({ conversationId: id, ...cwd === void 0 ? {} : { cwd }, read: this }, context);
  }
  /** Reconcile surviving `running` tasks to `pending`; part of open. */
  openTasks(context) {
    return this.#tasks.open(context);
  }
  resume() {
    this.assertUsable();
    this.#tasks.resume();
  }
  wake() {
    this.assertUsable();
    return this.#tasks.wake();
  }
  getTask(id, context) {
    return this.readOnLine((storage) => storage.task(id, context));
  }
  /** Internal, for tests: sizes of the scheduler's ownership indexes. */
  get [SCHEDULER_INDEX_SIZES]() {
    return this.#tasks.indexSizes;
  }
  /** Internal, for tests: the kept contexts' idle state and its disagreements with a full recompute. */
  get [SCHEDULER_IDLE_STATE]() {
    return this.#tasks.idleState;
  }
  inspect(context) {
    return this.readOnLine(async (storage) => {
      const { scheduling, tasks } = await this.#tasks.inspect(this.#options.registry.snapshot());
      const scan = (status) => scanAll((cursor) => storage.scanSubmissions({ status }, SCAN_PAGE_SIZE6, cursor, context));
      const submissions = [...await scan("queued"), ...await scan("placed")].sort((a, b) => a.id - b.id);
      return { scheduling, tasks, submissions };
    });
  }
  submission(id, context) {
    return this.#submissions.get(id, context);
  }
  abortSubmission(id, context, conversationId) {
    return this.#submissions.abort(id, context, conversationId);
  }
  abortTask(id, context) {
    return this.#tasks.abort(id, context);
  }
  async signal(taskId, token, key, value2, context) {
    this.#tasks.resume();
    return this.commitWith((tx) => tx.signal(taskId, token, key, value2), context);
  }
  async waitForTask(id, context) {
    this.#tasks.resume();
    return this.#tasks.waitForTask(id, context);
  }
  async waitForIdle(context) {
    this.#tasks.resume();
    return this.#tasks.waitForIdle(void 0, context);
  }
  /** Sum every conversation's committed `pi.usage`. Each document is read at its own point; totals only grow. */
  async usage(context) {
    const conversations = await this.readOnLine((storage) => scanAll((cursor) => storage.scanConversations({}, SCAN_PAGE_SIZE6, cursor, context)));
    const total = UsageDoc.definition.initial();
    for (const { id } of conversations) {
      const state = await this.snapshot(UsageDoc, id, context);
      if (state !== void 0)
        addUsageState(total, state);
    }
    return total;
  }
  watchTaskGraph(context) {
    return this.#taskGraph.watch(context);
  }
  async observeTaskGraph(observer, context) {
    this.assertUsable();
    return this.#taskGraph.observe(observer, context);
  }
  async observeConversation(id, observer, context, window) {
    this.assertUsable();
    return this.#host.views.observe(id, observer, context, window);
  }
  root(context, options) {
    return this.#create({ kind: "root" }, options ?? {}, context);
  }
  async conversation(id, context) {
    this.assertUsable();
    const record = await this.readOnLine((storage) => storage.conversation(id, context));
    return record === void 0 ? void 0 : new ConversationImpl(record.id, this.#host);
  }
  createConversation(options, context) {
    return this.#create({ kind: "independent", ownership: options.ownership }, options, context);
  }
  report(error, info = { kind: "listener_error" }, context) {
    this.#report(error, info, context);
  }
  /** The ownership memberships a commit's task changes write, from the scheduler's index. */
  membershipKeys(tx) {
    return this.#tasks.membershipKeys(tx);
  }
  /** Join task invocations before releasing provider resources, so none close while in use or outlive the Harness. */
  beforeClose() {
    const joined = this.#tasks.join();
    if (this.#tasks.providerSessionIds.size === 0)
      return joined;
    return joined.then(() => {
      for (const sessionId of this.#tasks.providerSessionIds) {
        contained(() => cleanupSessionResources(sessionId), (error) => this.#report(error, { kind: "host_error", callback: "models" }));
      }
      this.#tasks.providerSessionIds.clear();
    });
  }
  async #create(target, options, context) {
    this.assertUsable();
    const id = await this.commitWith(async (tx) => {
      if (target.kind === "root" && await tx.conversation(ROOT_CONVERSATION_ID) !== void 0) {
        return ROOT_CONVERSATION_ID;
      }
      const record = target.kind === "root" ? await tx.createRootConversation() : target.kind === "fork" ? await tx.forkConversation(target.parentId, target.at, { ownership: target.ownership }) : await tx.createConversation({ ownership: target.ownership });
      if (options.agent !== void 0)
        await configure(tx, record.id, options.agent);
      if (options.init !== void 0)
        await options.init(tx, record.id);
      return record.id;
    }, context);
    return new ConversationImpl(id, this.#host);
  }
  /**
   * The built-in creation hook, in every commit that creates or forks a conversation: empty `pi.live`, `pi.inbox`, and
   * `pi.usage`, a fresh `pi.provider`, the conversation's `pi.agent` (see `createAgent()`), then
   * `HarnessOptions.conversationCreated`.
   */
  async conversationCreated(tx, record) {
    await tx.doc(LiveDoc, record.id);
    await tx.doc(InboxDoc, record.id);
    await tx.doc(UsageDoc, record.id);
    await tx.doc(ProviderDoc, record.id);
    await createAgent(tx, record);
    await this.#options.conversationCreated?.(tx, record);
  }
};
function safeReport(onReport, telemetry) {
  const reports = createTypedMetrics(telemetry.metrics ?? NOOP_TELEMETRY_METRICS, [DURABLE_TELEMETRY_SCHEMA]).counter("pi.durable.reports");
  return (error, info, context) => {
    if (onReport !== void 0) {
      contained(() => onReport({ ...info, error }), () => {
      });
    }
    const attributes = {
      type: info.kind
    };
    switch (info.kind) {
      case "task_faulted":
      case "task_interrupted":
      case "task_outdated":
        attributes.reason = info.reason;
        attributes.extension = info.extension;
        attributes["task.id"] = info.task.id;
        break;
      case "migration_failed":
      case "task_error":
      case "extension_error":
        attributes.extension = info.extension;
        attributes["task.id"] = info.task?.id;
        break;
      case "host_error":
        attributes["task.id"] = info.task?.id;
        break;
    }
    try {
      reports.add(1, { type: info.kind });
      context?.telemetry.addEvent("pi.durable.report", attributes);
    } catch {
    }
  };
}
function safeNow(now, report2) {
  if (now === void 0)
    return Date.now;
  let reported = false;
  return () => {
    try {
      return now();
    } catch (error) {
      if (!reported) {
        reported = true;
        report2(error, { kind: "host_error", callback: "now" });
      }
      return Date.now();
    }
  };
}
function boundConversation(id, binding, submissions, tasks) {
  const bind = (context) => withAbortSignal(binding.signal, context);
  const bound2 = (operation) => {
    return async (context) => {
      binding.check();
      return operation(bind(context));
    };
  };
  const submit = async (draft, context) => {
    binding.check();
    const submission2 = await submissions.submit(id, draft, bind(context));
    return {
      id: submission2.id,
      status: bound2((callContext) => submission2.status(callContext)),
      wait: bound2((callContext) => submission2.wait(callContext)),
      abort: bound2((callContext) => submission2.abort(callContext))
    };
  };
  return {
    id,
    submit,
    admit: async (tx, draft) => {
      binding.check();
      binding.signal.throwIfAborted();
      return submissions.admit(tx, id, draft);
    },
    abort: async (context, options) => {
      binding.check();
      return tasks.abortConversation(id, options?.background === true, bind(context));
    },
    waitForIdle: bound2((callContext) => tasks.waitForIdle(id, callContext))
  };
}
var Harness = {
  /** Open a Harness over storage. The registry may keep changing while the Harness runs. */
  async open(storage, options, context) {
    context.abortSignal?.throwIfAborted();
    const snapshot = options.registry.snapshot();
    const missing = BUILTIN_TASKS.filter((task) => snapshot.task(task.definition.name) === void 0);
    if (missing.length > 0) {
      const names2 = missing.map((task) => task.definition.name).join(", ");
      throw new Error(`Registry lacks built-in tasks ${names2}; create it with createRegistry()`);
    }
    const harness = new HarnessImpl(storage, options, context);
    try {
      await harness.openTasks(context);
    } catch (error) {
      await harness.close(withoutAbortSignal(context)).catch(() => {
      });
      throw error;
    }
    return harness;
  }
};

// node_modules/@earendil-works/pi-durable/dist/storage/scan.js
function scanStart(requested, cursor, fallback) {
  if (requested !== void 0 && requested !== "ascending" && requested !== "descending") {
    throw new StorageRequestError(`Invalid scan order: ${String(requested)}`);
  }
  if (cursor === void 0)
    return { order: requested ?? fallback, after: void 0 };
  const { after, order: stored } = cursor;
  if (typeof after !== "number" || !Number.isSafeInteger(after))
    throw new StorageRequestError("Invalid storage cursor");
  if (stored !== void 0 && stored !== "ascending" && stored !== "descending") {
    throw new StorageRequestError("Invalid storage cursor");
  }
  const order = stored ?? fallback;
  if (requested !== void 0 && requested !== order) {
    throw new StorageRequestError(`The cursor continues a ${order} scan; the query asks for ${requested}`);
  }
  return { order, after };
}
function nextCursor(id, order) {
  return { after: id, order };
}

// node_modules/@earendil-works/pi-durable/dist/storage/memory.js
function* documentDeltaBatches(id, version, revisions, start) {
  for (let index = start; index < revisions.length; index++) {
    const revision = revisions[index];
    if (revision.kind !== "delta" || revision.version !== version) {
      throw new Error(`Document ${id} crosses a stored version boundary without a base`);
    }
    yield revision.ops;
  }
}
var clone = (value2) => {
  if (value2 === null || typeof value2 !== "object")
    return value2;
  if (Array.isArray(value2))
    return value2.map((item) => clone(item));
  const source = value2;
  const nullPrototype = Object.getPrototypeOf(value2) === null;
  const result = nullPrototype ? /* @__PURE__ */ Object.create(null) : {};
  for (const key of Object.keys(source)) {
    const copied = clone(source[key]);
    if (!nullPrototype && key in result) {
      Object.defineProperty(result, key, {
        value: copied,
        writable: true,
        enumerable: true,
        configurable: true
      });
    } else {
      result[key] = copied;
    }
  }
  return result;
};
var freeze3 = (value2) => {
  if (value2 === null || typeof value2 !== "object" || Object.isFrozen(value2))
    return value2;
  for (const child of Object.values(value2))
    freeze3(child);
  return Object.freeze(value2);
};
var cursorId = (cursor) => {
  const after = cursor?.after;
  if (after === void 0)
    return void 0;
  if (typeof after !== "number" || !Number.isSafeInteger(after))
    throw new StorageRequestError("Invalid storage cursor");
  return idFromNumber(after);
};
var lowerBound = (ids, target) => {
  let low = 0;
  let high = ids.length;
  while (low < high) {
    const middle = low + high >>> 1;
    if (ids[middle] < target)
      low = middle + 1;
    else
      high = middle;
  }
  return low;
};
var upperBound = (ids, target) => {
  let low = 0;
  let high = ids.length;
  while (low < high) {
    const middle = low + high >>> 1;
    if (ids[middle] <= target)
      low = middle + 1;
    else
      high = middle;
  }
  return low;
};
var insertSorted = (ids, id) => {
  if (ids.length === 0 || ids[ids.length - 1] < id)
    ids.push(id);
  else
    ids.splice(lowerBound(ids, id), 0, id);
};
var removeSorted = (ids, id) => {
  const index = lowerBound(ids, id);
  if (ids[index] === id)
    ids.splice(index, 1);
};
var insertMapId = (index, key, id) => {
  let ids = index.get(key);
  if (ids === void 0) {
    ids = [];
    index.set(key, ids);
  }
  insertSorted(ids, id);
};
var scopeKey2 = (scope) => {
  switch (scope.kind) {
    case "session":
      return JSON.stringify(["session"]);
    case "conversation":
      return JSON.stringify(["conversation", scope.conversationId]);
    case "task":
      return JSON.stringify(["task", scope.taskId]);
  }
};
var addressKey = (address) => JSON.stringify([
  address.kind,
  scopeKey2(address.scope),
  address.key === void 0 ? ["singleton"] : ["family", address.key]
]);
var recordAddressKey = (record) => addressKey({ kind: record.kind, scope: record.scope, key: record.key });
var isAliveAt = (record, at) => {
  if (at === "current")
    return record.retiredAt === void 0;
  return record.createdAt <= at && (record.retiredAt === void 0 || at < record.retiredAt);
};
var isCurrentOnly = (record) => record.scope.kind !== "conversation" || record.history === "latest";
var tableContaining = (state, id) => state.recordTypes.get(id);
var page = (values, limit, order = "ascending") => {
  const items = values.slice(0, limit);
  if (values.length <= limit)
    return { items: clone(items) };
  return { items: clone(items), next: nextCursor(items.at(-1).id, order) };
};
function* scanIndexes(ids, start) {
  if (start.order === "ascending") {
    const first = start.after === void 0 ? 0 : upperBound(ids, start.after);
    for (let index = first; index < ids.length; index++)
      yield index;
  } else {
    const end = start.after === void 0 ? ids.length : lowerBound(ids, start.after);
    for (let index = end - 1; index >= 0; index--)
      yield index;
  }
}
var MemoryStorage = class {
  state = {
    recordTypes: /* @__PURE__ */ new Map(),
    conversations: /* @__PURE__ */ new Map(),
    conversationIds: [],
    conversationIdsByOwnerConversation: /* @__PURE__ */ new Map(),
    conversationIdsByOwnerTask: /* @__PURE__ */ new Map(),
    entries: /* @__PURE__ */ new Map(),
    entryIds: /* @__PURE__ */ new Map(),
    headEntryIds: /* @__PURE__ */ new Map(),
    entryCommitSeqs: /* @__PURE__ */ new Map(),
    tasks: /* @__PURE__ */ new Map(),
    taskIds: [],
    taskIdsByStatus: { pending: [], running: [], waiting: [], sleeping: [], completing: [], terminal: [] },
    submissions: /* @__PURE__ */ new Map(),
    submissionIds: [],
    submissionIdsByStatus: { queued: [], placed: [], done: [], unanswered: [] },
    submissionIdsByRequest: /* @__PURE__ */ new Map(),
    documents: /* @__PURE__ */ new Map(),
    documentAddresses: /* @__PURE__ */ new Map(),
    documentIdsByScope: /* @__PURE__ */ new Map()
  };
  nextId = 2;
  nextSeq = 1;
  closed = false;
  /**
   * Apply `batches` one by one, each checked against the state the earlier ones left (`prepareCommit()`, which only
   * checks and detaches, so a batch it refuses changed nothing); stops at the first one refused. Memory is durable at
   * once; the receipts follow the last batch.
   */
  async commit(batches, receive, _context) {
    this.assertOpen();
    const seqs = [];
    let refused;
    try {
      for (const writes of batches) {
        let prepared;
        try {
          prepared = this.prepareCommit(writes);
        } catch (error) {
          refused = { error };
          break;
        }
        seqs.push(prepared.apply());
      }
    } finally {
      for (const [index, seq] of seqs.entries())
        receive(index, seq);
    }
    return refused === void 0 ? { kind: "stored", stored: seqs.length } : { kind: "refused", stored: seqs.length, refused: refused.error };
  }
  /** Validate and detach one commit without changing observable state. */
  prepareCommit(writes, seq = seqFromNumber(this.nextSeq)) {
    this.assertOpen();
    if (!Number.isSafeInteger(seq) || seq < this.nextSeq) {
      throw new Error(`Commit sequence ${seq} does not strictly increase`);
    }
    const detachedWrites = freeze3(this.resolveDocumentCopies(writes.map((write) => clone(write))));
    this.checkGlobalIds(detachedWrites);
    const documentActions = this.prepareDocumentActions(detachedWrites);
    this.checkDocumentActions(documentActions);
    let applied = false;
    return {
      seq,
      writes: detachedWrites,
      apply: () => {
        if (!applied) {
          applied = true;
          this.applyPreparedCommit(detachedWrites, documentActions, seq);
        }
        return seq;
      }
    };
  }
  resolveDocumentCopies(writes) {
    if (!writes.some((write) => write.type === "document.copy"))
      return writes;
    const changedDocumentIds = /* @__PURE__ */ new Set();
    for (const write of writes) {
      if (write.type === "document.create" || write.type === "document.copy") {
        changedDocumentIds.add(write.record.id);
      } else if (write.type === "document.change" || write.type === "document.retire") {
        changedDocumentIds.add(write.id);
      }
    }
    return writes.map((write) => {
      if (write.type !== "document.copy")
        return write;
      try {
        if (changedDocumentIds.has(write.source.id)) {
          throw new Error(`Fork source document ${write.source.id} is changed in the copy batch`);
        }
        const stored = this.materializeDocument(write.source.id, write.source.at);
        if (stored === void 0)
          throw new Error(`Fork source document ${write.source.id} cannot be read`);
        if (stored.record.scope.kind !== "conversation" || write.record.scope.kind !== "conversation" || stored.record.kind !== write.record.kind || stored.record.key !== write.record.key || stored.record.history !== write.record.history || stored.record.fork !== write.record.fork) {
          throw new Error(`Fork source document ${write.source.id} does not match the copied record`);
        }
        return {
          type: "document.create",
          record: write.record,
          content: { kind: "base", version: stored.version, value: stored.value }
        };
      } catch (error) {
        throw new Error(`Document copy ${write.record.id} was rejected`, { cause: error });
      }
    });
  }
  applyPreparedCommit(prepared, documentActions, seq) {
    for (const write of prepared) {
      switch (write.type) {
        case "conversation": {
          this.state.recordTypes.set(write.value.id, "conversation");
          this.state.conversations.set(write.value.id, write.value);
          insertSorted(this.state.conversationIds, write.value.id);
          const owner = write.value.owner;
          if (owner !== void 0) {
            insertMapId(this.state.conversationIdsByOwnerConversation, owner.conversationId, write.value.id);
            insertMapId(this.state.conversationIdsByOwnerTask, owner.taskId, write.value.id);
          }
          this.nextId = Math.max(this.nextId, write.value.id + 1);
          break;
        }
        case "entry": {
          this.state.recordTypes.set(write.value.id, "entry");
          this.state.entries.set(write.value.id, write.value);
          this.state.entryCommitSeqs.set(write.value.id, seq);
          let ids = this.state.entryIds.get(write.value.conversationId);
          if (ids === void 0) {
            ids = [];
            this.state.entryIds.set(write.value.conversationId, ids);
          }
          insertSorted(ids, write.value.id);
          if (write.value.head !== void 0) {
            let headIds = this.state.headEntryIds.get(write.value.conversationId);
            if (headIds === void 0) {
              headIds = [];
              this.state.headEntryIds.set(write.value.conversationId, headIds);
            }
            insertSorted(headIds, write.value.id);
          }
          this.nextId = Math.max(this.nextId, write.value.id + 1);
          break;
        }
        case "task": {
          this.state.recordTypes.set(write.value.id, "task");
          const previous = this.state.tasks.get(write.value.id);
          if (previous === void 0) {
            insertSorted(this.state.taskIds, write.value.id);
            insertSorted(this.state.taskIdsByStatus[write.value.state.status], write.value.id);
          } else if (previous.state.status !== write.value.state.status) {
            removeSorted(this.state.taskIdsByStatus[previous.state.status], write.value.id);
            insertSorted(this.state.taskIdsByStatus[write.value.state.status], write.value.id);
          }
          this.state.tasks.set(write.value.id, write.value);
          this.nextId = Math.max(this.nextId, write.value.id + 1);
          break;
        }
        case "submission": {
          this.state.recordTypes.set(write.value.id, "submission");
          const previous = this.state.submissions.get(write.value.id);
          if (previous === void 0) {
            insertSorted(this.state.submissionIds, write.value.id);
            insertSorted(this.state.submissionIdsByStatus[write.value.status], write.value.id);
          } else if (previous.status !== write.value.status) {
            removeSorted(this.state.submissionIdsByStatus[previous.status], write.value.id);
            insertSorted(this.state.submissionIdsByStatus[write.value.status], write.value.id);
          }
          if (previous?.requestId !== void 0) {
            const previousRequests = this.state.submissionIdsByRequest.get(previous.conversationId);
            if (previousRequests?.get(previous.requestId) === write.value.id) {
              previousRequests.delete(previous.requestId);
              if (previousRequests.size === 0)
                this.state.submissionIdsByRequest.delete(previous.conversationId);
            }
          }
          this.state.submissions.set(write.value.id, write.value);
          if (write.value.requestId !== void 0) {
            let requests = this.state.submissionIdsByRequest.get(write.value.conversationId);
            if (requests === void 0) {
              requests = /* @__PURE__ */ new Map();
              this.state.submissionIdsByRequest.set(write.value.conversationId, requests);
            }
            requests.set(write.value.requestId, write.value.id);
          }
          this.nextId = Math.max(this.nextId, write.value.id + 1);
          break;
        }
        case "document.copy":
          throw new Error("Prepared document copy was not resolved");
        case "document.create":
        case "document.change":
        case "document.retire":
          break;
      }
    }
    this.applyDocumentActions(documentActions, seq);
    this.nextSeq = seq + 1;
    return seq;
  }
  async mintId() {
    this.assertOpen();
    if (!Number.isSafeInteger(this.nextId))
      throw new Error("ID space is exhausted");
    return idFromNumber(this.nextId++);
  }
  async conversation(id, _context) {
    this.assertOpen();
    const value2 = this.state.conversations.get(id);
    return value2 === void 0 ? void 0 : clone(value2);
  }
  async scanConversations(query, limit, cursor, _context) {
    this.assertOpen();
    const ids = query.ownerTaskId !== void 0 ? this.state.conversationIdsByOwnerTask.get(query.ownerTaskId) ?? [] : query.ownerConversationId !== void 0 ? this.state.conversationIdsByOwnerConversation.get(query.ownerConversationId) ?? [] : this.state.conversationIds;
    const start = scanStart(query.order, cursor, "ascending");
    const values = [];
    for (const index of scanIndexes(ids, start)) {
      if (values.length > limit)
        break;
      const value2 = this.state.conversations.get(ids[index]);
      if (query.ownerConversationId !== void 0 && value2.owner?.conversationId !== query.ownerConversationId) {
        continue;
      }
      values.push(value2);
    }
    return page(values, limit, start.order);
  }
  async entry(idOrConversationId, idOrContext, context) {
    this.assertOpen();
    if (context === void 0) {
      const id2 = idFromNumber(idOrConversationId);
      const entry3 = this.state.entries.get(id2);
      if (entry3 === void 0)
        return void 0;
      return { entry: clone(entry3), commitSeq: this.state.entryCommitSeqs.get(id2) };
    }
    if (typeof idOrContext !== "number")
      throw new StorageRequestError("Storage.entry() requires an entry ID");
    const conversationId = idFromNumber(idOrConversationId);
    const id = idFromNumber(idOrContext);
    const entry2 = this.visibleEntries(conversationId, id, id).next().value;
    if (entry2 === void 0)
      return void 0;
    return { entry: clone(entry2), commitSeq: this.state.entryCommitSeqs.get(id) };
  }
  async findLatestHeadMarker(conversationId, atOrBeforeEntryId, _context) {
    this.assertOpen();
    if (!this.state.conversations.has(conversationId)) {
      throw new StorageRequestError(`Unknown conversation: ${conversationId}`);
    }
    let currentId = conversationId;
    let upperEntryId = atOrBeforeEntryId ?? Number.POSITIVE_INFINITY;
    while (true) {
      const ids = this.state.headEntryIds.get(currentId) ?? [];
      const index = upperBound(ids, upperEntryId) - 1;
      if (index >= 0) {
        const entry2 = this.state.entries.get(ids[index]);
        return clone({ ...entry2, head: entry2.head });
      }
      const conversation = this.state.conversations.get(currentId);
      if (conversation.parent === void 0)
        return void 0;
      upperEntryId = Math.min(upperEntryId, conversation.parent.at);
      currentId = conversation.parent.conversationId;
    }
  }
  async scanEntries(query, limit, cursor, _context) {
    this.assertOpen();
    const { order, after } = scanStart(query.order, cursor, "descending");
    let minEntryId = query.minEntryId;
    let maxEntryId = query.maxEntryId;
    if (after !== void 0 && order === "descending")
      maxEntryId = Math.min(maxEntryId ?? after, after - 1);
    if (after !== void 0 && order === "ascending")
      minEntryId = Math.max(minEntryId ?? after, after + 1);
    const visible = [];
    const entries2 = order === "descending" ? this.visibleEntries(query.conversationId, minEntryId, maxEntryId) : this.visibleEntriesAscending(query.conversationId, minEntryId, maxEntryId);
    for (const entry2 of entries2) {
      visible.push(entry2);
      if (visible.length > limit)
        break;
    }
    return page(visible, limit, order);
  }
  async task(id, _context) {
    this.assertOpen();
    const value2 = this.state.tasks.get(id);
    return value2 === void 0 ? void 0 : clone(value2);
  }
  async scanTasks(query, limit, cursor, _context) {
    this.assertOpen();
    const start = scanStart(query.order, cursor, "ascending");
    const ids = query.status === void 0 ? this.state.taskIds : this.state.taskIdsByStatus[query.status];
    const values = [];
    for (const index of scanIndexes(ids, start)) {
      if (values.length > limit)
        break;
      const value2 = this.state.tasks.get(ids[index]);
      if (query.conversationId !== void 0 && value2.conversationId !== query.conversationId)
        continue;
      if (query.kind !== void 0 && value2.kind !== query.kind)
        continue;
      if (query.abortRequested !== void 0 && value2.abortRequested !== query.abortRequested)
        continue;
      if (query.background !== void 0 && value2.background !== query.background)
        continue;
      values.push(value2);
    }
    return page(values, limit, start.order);
  }
  async submission(id, _context) {
    this.assertOpen();
    const value2 = this.state.submissions.get(id);
    return value2 === void 0 ? void 0 : clone(value2);
  }
  async scanSubmissions(query, limit, cursor, _context) {
    this.assertOpen();
    const start = scanStart(query.order, cursor, "ascending");
    const ids = query.status === void 0 ? this.state.submissionIds : this.state.submissionIdsByStatus[query.status];
    const values = [];
    for (const index of scanIndexes(ids, start)) {
      if (values.length > limit)
        break;
      const value2 = this.state.submissions.get(ids[index]);
      if (query.conversationId !== void 0 && value2.conversationId !== query.conversationId)
        continue;
      values.push(value2);
    }
    return page(values, limit, start.order);
  }
  async submissionByRequest(conversationId, requestId, _context) {
    this.assertOpen();
    const id = this.state.submissionIdsByRequest.get(conversationId)?.get(requestId);
    if (id === void 0)
      return void 0;
    return clone(this.state.submissions.get(id));
  }
  async findDocument(address, at, _context) {
    this.assertOpen();
    const index = this.state.documentAddresses.get(addressKey(address));
    if (at === "current") {
      return index?.currentId === void 0 ? void 0 : clone(this.state.documents.get(index.currentId).record);
    }
    for (const id of index?.ids ?? []) {
      const record = this.state.documents.get(id).record;
      if (isAliveAt(record, at))
        return clone(record);
    }
    return void 0;
  }
  async document(id, at, _context) {
    this.assertOpen();
    const stored = this.materializeDocument(id, at);
    return stored === void 0 ? void 0 : {
      record: clone(stored.record),
      version: stored.version,
      value: clone(stored.value),
      deltasSinceBase: stored.deltasSinceBase
    };
  }
  async scanDocuments(query, limit, cursor, _context) {
    this.assertOpen();
    const ids = this.state.documentIdsByScope.get(scopeKey2(query.scope)) ?? [];
    const after = cursorId(cursor);
    const start = after === void 0 ? 0 : upperBound(ids, after);
    const values = [];
    for (let index = start; index < ids.length && values.length <= limit; index++) {
      const record = this.state.documents.get(ids[index]).record;
      if (query.kind !== void 0 && record.kind !== query.kind)
        continue;
      if (isAliveAt(record, query.at))
        values.push(record);
    }
    return page(values, limit);
  }
  async close(_context) {
    this.closed = true;
  }
  materializeDocument(id, at) {
    const stored = this.state.documents.get(id);
    if (stored === void 0)
      return void 0;
    if (at !== "current" && isCurrentOnly(stored.record)) {
      throw new StorageRequestError(`Document ${id} does not retain historical content`);
    }
    if (!isAliveAt(stored.record, at))
      return void 0;
    const revisions = at === "current" ? stored.revisions : stored.revisions.filter((revision) => revision.seq <= at);
    let baseIndex = revisions.length - 1;
    while (baseIndex >= 0 && revisions[baseIndex].kind !== "base")
      baseIndex--;
    const base = revisions[baseIndex];
    if (base?.kind !== "base")
      throw new Error(`Document ${id} is missing a required base`);
    const value2 = applyImmutableBatches(base.value, documentDeltaBatches(id, base.version, revisions, baseIndex + 1));
    return { record: stored.record, version: base.version, value: value2, deltasSinceBase: revisions.length - baseIndex - 1 };
  }
  *visibleEntries(conversationId, minEntryId = Number.NEGATIVE_INFINITY, maxEntryId = Number.POSITIVE_INFINITY) {
    if (!this.state.conversations.has(conversationId)) {
      throw new StorageRequestError(`Unknown conversation: ${conversationId}`);
    }
    let currentId = conversationId;
    let upperEntryId = maxEntryId;
    while (true) {
      const ids = this.state.entryIds.get(currentId) ?? [];
      for (let index = upperBound(ids, upperEntryId) - 1; index >= 0; index--) {
        const id = ids[index];
        if (id < minEntryId)
          break;
        yield this.state.entries.get(id);
      }
      const conversation = this.state.conversations.get(currentId);
      if (conversation.parent === void 0)
        break;
      upperEntryId = Math.min(upperEntryId, conversation.parent.at);
      if (upperEntryId < minEntryId)
        break;
      currentId = conversation.parent.conversationId;
    }
  }
  /** Visible entries oldest first: the fork chain's segments from the root conversation forward. */
  *visibleEntriesAscending(conversationId, minEntryId = Number.NEGATIVE_INFINITY, maxEntryId = Number.POSITIVE_INFINITY) {
    if (!this.state.conversations.has(conversationId)) {
      throw new StorageRequestError(`Unknown conversation: ${conversationId}`);
    }
    const segments = [];
    let currentId = conversationId;
    let upperEntryId = maxEntryId;
    while (true) {
      segments.push({ conversationId: currentId, upper: upperEntryId });
      const conversation = this.state.conversations.get(currentId);
      if (conversation.parent === void 0)
        break;
      upperEntryId = Math.min(upperEntryId, conversation.parent.at);
      if (upperEntryId < minEntryId)
        break;
      currentId = conversation.parent.conversationId;
    }
    for (const segment of segments.reverse()) {
      const ids = this.state.entryIds.get(segment.conversationId) ?? [];
      for (let index = lowerBound(ids, minEntryId); index < ids.length; index++) {
        const id = ids[index];
        if (id > segment.upper)
          break;
        yield this.state.entries.get(id);
      }
    }
  }
  checkGlobalIds(writes) {
    const claimed = /* @__PURE__ */ new Map();
    for (const write of writes) {
      if (write.type === "document.change" || write.type === "document.retire")
        continue;
      const document = write.type === "document.create" || write.type === "document.copy";
      const table = document ? "document" : write.type;
      const id = document ? write.record.id : write.value.id;
      const existing = tableContaining(this.state, id);
      const earlier = claimed.get(id);
      if (table === "conversation" || table === "entry" || table === "document") {
        if (existing !== void 0)
          throw new Error(`ID ${id} already belongs to ${existing}`);
        if (earlier !== void 0)
          throw new Error(`ID ${id} is written more than once`);
      } else {
        if (existing !== void 0 && existing !== table) {
          throw new Error(`ID ${id} already belongs to ${existing}`);
        }
        if (earlier !== void 0 && earlier !== table)
          throw new Error(`ID ${id} is written as two record types`);
      }
      claimed.set(id, table);
    }
  }
  prepareDocumentActions(writes) {
    const actions = /* @__PURE__ */ new Map();
    for (const write of writes) {
      if (write.type !== "document.create" && write.type !== "document.change" && write.type !== "document.retire") {
        continue;
      }
      const id = write.type === "document.create" ? write.record.id : write.id;
      let action = actions.get(id);
      if (action === void 0) {
        action = { retire: false };
        actions.set(id, action);
      }
      switch (write.type) {
        case "document.create":
          if (action.create !== void 0 || action.content !== void 0) {
            throw new Error(`Document ${id} has more than one content command`);
          }
          action.create = write.record;
          action.content = write.content;
          break;
        case "document.change":
          if (action.content !== void 0)
            throw new Error(`Document ${id} has more than one content command`);
          action.content = write.content;
          break;
        case "document.retire":
          if (action.retire)
            throw new Error(`Document ${id} is retired more than once`);
          action.retire = true;
          break;
      }
    }
    return actions;
  }
  checkDocumentActions(actions) {
    const liveCounts = /* @__PURE__ */ new Map();
    for (const [id, action] of actions) {
      const existing = this.state.documents.get(id);
      if (action.create === void 0 && existing === void 0)
        throw new Error(`Unknown document: ${id}`);
      if (action.create !== void 0 && existing !== void 0)
        throw new Error(`Document ${id} already exists`);
      if (existing?.record.retiredAt !== void 0)
        throw new Error(`Document ${id} is retired`);
      const previous = existing?.revisions.at(-1);
      if (action.content?.kind === "delta") {
        if (previous === void 0)
          throw new Error(`Document ${id} delta has no base`);
        if (previous.version !== action.content.version) {
          throw new Error(`Document ${id} version transition requires a base`);
        }
      }
      const key = action.create === void 0 ? recordAddressKey(existing.record) : recordAddressKey(action.create);
      const currentId = this.state.documentAddresses.get(key)?.currentId;
      let live = liveCounts.get(key);
      if (live === void 0)
        live = currentId === void 0 ? 0 : 1;
      if (action.retire && currentId === id)
        live--;
      if (action.create !== void 0 && !action.retire)
        live++;
      liveCounts.set(key, live);
    }
    for (const live of liveCounts.values()) {
      if (live > 1)
        throw new Error(`Document address already has a current incarnation`);
    }
  }
  applyDocumentActions(actions, seq) {
    for (const [id, action] of actions) {
      let stored = this.state.documents.get(id);
      if (action.create !== void 0) {
        const record = {
          ...action.create,
          createdAt: seq,
          ...action.retire ? { retiredAt: seq } : {}
        };
        stored = { record, revisions: [{ ...action.content, seq }] };
        this.state.recordTypes.set(id, "document");
        this.state.documents.set(id, stored);
        const key = recordAddressKey(record);
        let address = this.state.documentAddresses.get(key);
        if (address === void 0) {
          address = { ids: [] };
          this.state.documentAddresses.set(key, address);
        }
        insertSorted(address.ids, id);
        let scopeIds = this.state.documentIdsByScope.get(scopeKey2(record.scope));
        if (scopeIds === void 0) {
          scopeIds = [];
          this.state.documentIdsByScope.set(scopeKey2(record.scope), scopeIds);
        }
        insertSorted(scopeIds, id);
        this.nextId = Math.max(this.nextId, id + 1);
      } else if (action.content !== void 0) {
        const revision = { ...action.content, seq };
        if (revision.kind === "base" && isCurrentOnly(stored.record))
          stored.revisions = [revision];
        else
          stored.revisions.push(revision);
      }
      if (action.retire && action.create === void 0)
        stored.record = { ...stored.record, retiredAt: seq };
      if (action.retire && isCurrentOnly(stored.record))
        stored.revisions = [];
      if (action.create !== void 0 || action.retire) {
        const address = this.state.documentAddresses.get(recordAddressKey(stored.record));
        if (action.retire && address.currentId === id)
          delete address.currentId;
        if (action.create !== void 0 && !action.retire)
          address.currentId = id;
      }
    }
  }
  assertOpen() {
    if (this.closed)
      throw new Error("MemoryStorage is closed");
  }
};

// node_modules/@earendil-works/chord/dist/sqlite/schema.js
function validateSqliteSchemaPrefix(prefix) {
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(prefix)) {
    throw new Error(`Invalid SQLite schema prefix ${JSON.stringify(prefix)}`);
  }
  if (prefix.toLowerCase().startsWith("sqlite_")) {
    throw new Error(`SQLite schema prefix ${JSON.stringify(prefix)} is reserved`);
  }
}

// node_modules/@earendil-works/chord/dist/sqlite/migrations.js
async function applySqliteMigrations(database, migrations, options) {
  const { table } = options;
  validateSqliteSchemaPrefix(table);
  for (let index = 0; index < migrations.length; index++) {
    if (migrations[index]?.version !== index + 1) {
      throw new Error("SQLite migrations must have contiguous versions starting at 1");
    }
  }
  await database.transaction(async (transaction) => {
    await transaction.exec(`CREATE TABLE IF NOT EXISTS ${table} (
			singleton INTEGER PRIMARY KEY CHECK (singleton = 1),
			version INTEGER NOT NULL CHECK (version >= 0)
		) STRICT`);
    await transaction.run(`INSERT OR IGNORE INTO ${table} (singleton, version) VALUES (1, 0)`);
    const row = await transaction.get(`SELECT version FROM ${table} WHERE singleton = 1`);
    if (row === void 0)
      throw new Error("SQLite schema metadata is missing");
    const currentVersion = migrations.at(-1)?.version ?? 0;
    if (row.version > currentVersion) {
      throw new Error(`SQLite schema version ${row.version} is newer than supported version ${currentVersion}`);
    }
    for (const migration of migrations) {
      if (migration.version <= row.version)
        continue;
      for (const statement of migration.statements)
        await transaction.exec(statement);
      await transaction.run(`UPDATE ${table} SET version = ? WHERE singleton = 1`, migration.version);
    }
  });
}

// node_modules/@earendil-works/chord/dist/sqlite/node.js
import { mkdir } from "node:fs/promises";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";
var DEFAULT_WAL_AUTO_CHECKPOINT_PAGES = 1e3;
var DEFAULT_BUSY_TIMEOUT_MS = 5e3;
var ignore2 = () => {
};
var SerialOperationQueue = class {
  tail = Promise.resolve();
  pending = 0;
  run(operation) {
    if (this.pending > 0)
      return this.enqueue(operation);
    try {
      return Promise.resolve(operation());
    } catch (error) {
      return Promise.reject(error);
    }
  }
  runAsync(operation) {
    if (this.pending > 0)
      return this.enqueue(operation);
    this.pending++;
    const { promise: barrier, resolve: releaseBarrier } = Promise.withResolvers();
    this.tail = barrier;
    let started;
    try {
      started = operation();
    } catch (error) {
      started = Promise.reject(error);
    }
    return started.finally(() => {
      this.pending--;
      releaseBarrier();
    });
  }
  enqueue(operation) {
    this.pending++;
    return this.release(this.tail.then(operation));
  }
  release(operation) {
    const settled2 = operation.finally(() => {
      this.pending--;
    });
    this.tail = settled2.then(ignore2, ignore2);
    return settled2;
  }
};
var STATEMENT_CACHE_LIMIT = 256;
var NodeSqliteExecutor = class {
  database;
  statements;
  constructor(database, statements) {
    this.database = database;
    this.statements = statements;
  }
  exec(sql) {
    return this.runOperation(() => {
      this.database.exec(sql);
    });
  }
  run(sql, ...params) {
    return this.runOperation(() => {
      this.statement(sql).run(...params);
    });
  }
  runCounted(sql, ...params) {
    return this.runOperation(() => Number(this.statement(sql).run(...params).changes));
  }
  get(sql, ...params) {
    return this.runOperation(() => this.statement(sql).get(...params));
  }
  all(sql, ...params) {
    return this.runOperation(() => this.statement(sql).all(...params));
  }
  statement(sql) {
    const statements = this.statements;
    let statement = statements.get(sql);
    if (statement !== void 0) {
      if (statements.size > STATEMENT_CACHE_LIMIT / 2) {
        statements.delete(sql);
        statements.set(sql, statement);
      }
      return statement;
    }
    statement = this.database.prepare(sql);
    statements.set(sql, statement);
    if (statements.size > STATEMENT_CACHE_LIMIT)
      statements.delete(statements.keys().next().value);
    return statement;
  }
};
var NodeSqliteTransaction = class extends NodeSqliteExecutor {
  scope;
  constructor(database, statements, scope) {
    super(database, statements);
    this.scope = scope;
  }
  async runOperation(operation) {
    if (!this.scope.active)
      throw new Error("SQLite transaction handle is no longer active");
    return operation();
  }
};
var NodeSqliteDatabase = class extends NodeSqliteExecutor {
  access = new SerialOperationQueue();
  mode;
  closed = false;
  constructor(database, mode = "read-write") {
    super(database, /* @__PURE__ */ new Map());
    this.mode = mode;
  }
  transaction(callback) {
    return this.access.runAsync(async () => {
      this.database.exec(this.mode === "read-only" ? "BEGIN" : "BEGIN IMMEDIATE");
      const scope = { active: true };
      try {
        const result = await callback(new NodeSqliteTransaction(this.database, this.statements, scope));
        scope.active = false;
        this.database.exec("COMMIT");
        return result;
      } catch (error) {
        scope.active = false;
        try {
          this.database.exec("ROLLBACK");
        } catch (rollbackError) {
          throw new AggregateError([error, rollbackError], "SQLite transaction failed and rollback failed");
        }
        throw error;
      }
    });
  }
  close() {
    return this.access.run(() => {
      if (this.closed)
        return;
      this.closed = true;
      this.statements.clear();
      try {
        if (this.mode === "read-write")
          this.database.exec("PRAGMA wal_checkpoint(TRUNCATE)");
      } finally {
        this.database.close();
      }
    });
  }
  runOperation(operation) {
    return this.access.run(operation);
  }
};
async function openNodeSqliteDatabase(path, options = {}) {
  const checkpointPages = options.walAutoCheckpointPages ?? DEFAULT_WAL_AUTO_CHECKPOINT_PAGES;
  const timeout = options.busyTimeoutMs ?? DEFAULT_BUSY_TIMEOUT_MS;
  if (options.mode === "read-only")
    return new NodeSqliteDatabase(new DatabaseSync(path, { timeout, readOnly: true }), "read-only");
  if (path !== ":memory:")
    await mkdir(dirname(path), { recursive: true });
  const database = new DatabaseSync(path, { timeout });
  const adapter = new NodeSqliteDatabase(database);
  try {
    await adapter.exec("PRAGMA journal_mode = WAL");
    await adapter.exec("PRAGMA synchronous = NORMAL");
    await adapter.exec(`PRAGMA wal_autocheckpoint = ${checkpointPages}`);
    return adapter;
  } catch (error) {
    try {
      await adapter.close();
    } catch {
    }
    throw error;
  }
}

// node_modules/@earendil-works/pi-durable/dist/storage/sqlite/rows.js
var parseJson = (value2) => JSON.parse(value2);
var encodeJson = (value2) => JSON.stringify(value2);
var encodeIndexedString = (value2) => JSON.stringify(value2);
var scopeColumns = (scope) => {
  switch (scope.kind) {
    case "session":
      return { scopeKind: "session", ownerId: 0 };
    case "conversation":
      return { scopeKind: "conversation", ownerId: scope.conversationId };
    case "task":
      return { scopeKind: "task", ownerId: scope.taskId };
  }
};
var addressParts = (address) => {
  const scope = scopeColumns(address.scope);
  return {
    kind: encodeIndexedString(address.kind),
    ...scope,
    family: address.key === void 0 ? 0 : 1,
    keyValue: encodeIndexedString(address.key ?? "")
  };
};
var addressColumnsKey = (kind, scopeKind, ownerId2, family, keyValue) => JSON.stringify([kind, scopeKind, ownerId2, family, keyValue]);
var addressKey2 = (address) => {
  const parts = addressParts(address);
  return addressColumnsKey(parts.kind, parts.scopeKind, parts.ownerId, parts.family, parts.keyValue);
};
var isCurrentOnly2 = (record) => record.scope.kind !== "conversation" || record.history === "latest";
function documentRow(record) {
  const parts = addressParts(record);
  return [
    record.id,
    parts.kind,
    parts.family,
    parts.keyValue,
    parts.scopeKind,
    parts.ownerId,
    record.createdAt,
    record.retiredAt ?? null,
    encodeJson(record)
  ];
}

// node_modules/@earendil-works/pi-durable/dist/storage/sqlite/statements.js
async function readRows(executor, sql, values) {
  const rows = [];
  for (const array of jsonArrays(values.map((value2) => JSON.stringify(value2)))) {
    rows.push(...await executor.all(sql, array));
  }
  return rows;
}
async function runForEach(executor, sql, values) {
  for (const array of jsonArrays(values.map((value2) => JSON.stringify(value2))))
    await executor.run(sql, array);
}
var LARGE_ROW_CHARACTERS = 8 * 1024;
async function insertRows(executor, table, columns, rows, conflict = "") {
  const small = [];
  const large = [];
  for (const row of rows) {
    let text = 0;
    for (const cell of row)
      if (typeof cell === "string")
        text += cell.length;
    if (text > LARGE_ROW_CHARACTERS)
      large.push(row);
    else
      small.push(JSON.stringify(row));
  }
  const names2 = columns.join(", ");
  if (small.length > 0) {
    const cells = columns.map((_, index) => `json_extract(item.value, '$[${index}]')`).join(", ");
    const sql = `INSERT INTO ${table} (${names2}) SELECT ${cells} FROM json_each(?) AS item WHERE true ${conflict}`;
    for (const array of jsonArrays(small))
      await executor.run(sql, array);
  }
  await insertBound(executor, `INSERT INTO ${table} (${names2}) VALUES`, columns.length, large, conflict);
}
var MAX_PARAMETERS = 100;
async function insertBound(executor, head, width, rows, conflict) {
  const row = `(${new Array(width).fill("?").join(", ")})`;
  let size = 1;
  while (size * 2 * width <= MAX_PARAMETERS)
    size *= 2;
  for (let start = 0; start < rows.length; start += size) {
    while (size > rows.length - start)
      size /= 2;
    const chunk = rows.slice(start, start + size);
    await executor.run(`${head} ${new Array(size).fill(row).join(", ")} ${conflict}`, ...chunk.flat());
  }
}
var MAX_ARRAY_CHARACTERS = 512 * 1024;
function jsonArrays(parts) {
  const arrays = [];
  let chunk = [];
  let length = 2;
  for (const part of parts) {
    if (chunk.length > 0 && length + 1 + part.length > MAX_ARRAY_CHARACTERS) {
      arrays.push(`[${chunk.join(",")}]`);
      chunk = [];
      length = 2;
    }
    length += (chunk.length > 0 ? 1 : 0) + part.length;
    chunk.push(part);
  }
  if (chunk.length > 0)
    arrays.push(`[${chunk.join(",")}]`);
  return arrays;
}

// node_modules/@earendil-works/pi-durable/dist/storage/sqlite/commit.js
var claimOf = (write) => {
  switch (write.type) {
    case "conversation":
    case "entry":
    case "task":
    case "submission":
      return { id: write.value.id, table: write.type };
    case "document.create":
    case "document.copy":
      return { id: write.record.id, table: "document" };
    case "document.change":
    case "document.retire":
      return void 0;
  }
};
function prepareDocumentActions(writes) {
  const actions = /* @__PURE__ */ new Map();
  for (const write of writes) {
    if (write.type !== "document.create" && write.type !== "document.copy" && write.type !== "document.change" && write.type !== "document.retire") {
      continue;
    }
    const id = write.type === "document.create" || write.type === "document.copy" ? write.record.id : write.id;
    let action = actions.get(id);
    if (action === void 0) {
      action = { retire: false };
      actions.set(id, action);
    }
    switch (write.type) {
      case "document.create":
        if (action.create !== void 0 || action.content !== void 0 || action.copy !== void 0) {
          throw new Error(`Document ${id} has more than one content command`);
        }
        action.create = write.record;
        action.content = write.content;
        break;
      case "document.copy":
        if (action.create !== void 0 || action.content !== void 0 || action.copy !== void 0) {
          throw new Error(`Document ${id} has more than one content command`);
        }
        action.create = write.record;
        action.copy = write.source;
        break;
      case "document.change":
        if (action.content !== void 0 || action.copy !== void 0) {
          throw new Error(`Document ${id} has more than one content command`);
        }
        action.content = write.content;
        break;
      case "document.retire":
        if (action.retire)
          throw new Error(`Document ${id} is retired more than once`);
        action.retire = true;
        break;
    }
  }
  return actions;
}
var CommitState = class _CommitState {
  /** The table of each claimed ID; absent: unclaimed. */
  #recordIds;
  /** Each touched document's record; absent: no such document. */
  #documents;
  /** The version of each delta-changed document's latest revision; absent: no revision. */
  #versions;
  /** The current incarnation of each created address (`addressKey`); `undefined`: none. */
  #current;
  constructor(recordIds, documents, versions, current) {
    this.#recordIds = recordIds;
    this.#documents = documents;
    this.#versions = versions;
    this.#current = current;
  }
  /** Reads the stored state the checks of `batches` need: one statement per kind of state (split only by size). */
  static async read(executor, tables, batches) {
    const ids = /* @__PURE__ */ new Set();
    const documentIds = /* @__PURE__ */ new Set();
    const deltaIds = /* @__PURE__ */ new Set();
    const addresses = /* @__PURE__ */ new Map();
    for (const writes of batches) {
      for (const write of writes) {
        const claim = claimOf(write);
        if (claim !== void 0)
          ids.add(claim.id);
        switch (write.type) {
          case "document.create":
          case "document.copy":
            documentIds.add(write.record.id);
            addresses.set(addressKey2(write.record), addressParts(write.record));
            break;
          case "document.change":
            documentIds.add(write.id);
            if (write.content.kind === "delta")
              deltaIds.add(write.id);
            break;
          case "document.retire":
            documentIds.add(write.id);
            break;
          default:
            break;
        }
      }
    }
    const recordIds = /* @__PURE__ */ new Map();
    for (const row of await readRows(executor, `SELECT id, record_type FROM ${tables.recordIds} WHERE id IN (SELECT value FROM json_each(?))`, [...ids])) {
      recordIds.set(row.id, row.record_type);
    }
    const documents = /* @__PURE__ */ new Map();
    for (const row of await readRows(executor, `SELECT record FROM ${tables.documents} WHERE id IN (SELECT value FROM json_each(?))`, [...documentIds])) {
      const record = parseJson(row.record);
      documents.set(record.id, record);
    }
    const versions = /* @__PURE__ */ new Map();
    for (const row of await readRows(executor, `SELECT requested.value AS document_id, (
				SELECT version FROM ${tables.documentRevisions} WHERE document_id = requested.value ORDER BY seq DESC LIMIT 1
			) AS version FROM json_each(?) AS requested`, [...deltaIds])) {
      if (row.version !== null)
        versions.set(row.document_id, row.version);
    }
    return new _CommitState(recordIds, documents, versions, await readCurrent(executor, tables, addresses));
  }
  /** Durable's own checks of one batch that need no copy source: throws the refusal. */
  check(writes, actions) {
    this.#checkIds(writes);
    this.#checkDocuments(actions);
  }
  /** Advances the state past an accepted batch stored at `seq`, its copies resolved to their content. */
  apply(writes, actions, seq) {
    for (const write of writes) {
      const claim = claimOf(write);
      if (claim !== void 0)
        this.#recordIds.set(claim.id, claim.table);
    }
    for (const [id, action] of actions) {
      if (action.create !== void 0) {
        const record = { ...action.create, createdAt: seq, ...action.retire ? { retiredAt: seq } : {} };
        this.#documents.set(id, record);
        if (!action.retire)
          this.#current.set(addressKey2(record), id);
      } else if (action.retire) {
        const record = { ...this.#documents.get(id), retiredAt: seq };
        this.#documents.set(id, record);
        const key = addressKey2(record);
        if (this.#current.get(key) === id)
          this.#current.set(key, void 0);
      }
      if (action.content !== void 0)
        this.#versions.set(id, action.content.version);
    }
  }
  /** A document's record as the accepted batches left it. */
  document(id) {
    return this.#documents.get(id);
  }
  #checkIds(writes) {
    const claimed = /* @__PURE__ */ new Map();
    for (const write of writes) {
      const claim = claimOf(write);
      if (claim === void 0)
        continue;
      const { id, table } = claim;
      const existing = this.#recordIds.get(id);
      const earlier = claimed.get(id);
      if (table === "conversation" || table === "entry" || table === "document") {
        if (existing !== void 0)
          throw new Error(`ID ${id} already belongs to ${existing}`);
        if (earlier !== void 0)
          throw new Error(`ID ${id} is written more than once`);
      } else {
        if (existing !== void 0 && existing !== table)
          throw new Error(`ID ${id} already belongs to ${existing}`);
        if (earlier !== void 0 && earlier !== table)
          throw new Error(`ID ${id} is written as two record types`);
      }
      claimed.set(id, table);
    }
  }
  #checkDocuments(actions) {
    const liveCounts = /* @__PURE__ */ new Map();
    for (const [id, action] of actions) {
      if (action.copy !== void 0 && actions.has(action.copy.id)) {
        throw new Error(`Document copy ${id} source is changed in the copy batch`);
      }
      const existing = this.#documents.get(id);
      if (action.create === void 0 && existing === void 0)
        throw new Error(`Unknown document: ${id}`);
      if (action.create !== void 0 && existing !== void 0)
        throw new Error(`Document ${id} already exists`);
      if (existing?.retiredAt !== void 0)
        throw new Error(`Document ${id} is retired`);
      if (action.content?.kind === "delta") {
        const previous = this.#versions.get(id);
        if (previous === void 0)
          throw new Error(`Document ${id} delta has no base`);
        if (previous !== action.content.version)
          throw new Error(`Document ${id} version transition requires a base`);
      }
      if (action.create === void 0 && !action.retire)
        continue;
      const key = addressKey2(action.create ?? existing);
      let live = liveCounts.get(key);
      if (live === void 0)
        live = this.#current.get(key) === void 0 ? 0 : 1;
      if (action.retire && existing !== void 0)
        live--;
      if (action.create !== void 0 && !action.retire)
        live++;
      liveCounts.set(key, live);
    }
    for (const live of liveCounts.values()) {
      if (live > 1)
        throw new Error("Document address already has a current incarnation");
    }
  }
};
async function readCurrent(executor, tables, addresses) {
  const current = /* @__PURE__ */ new Map();
  for (const key of addresses.keys())
    current.set(key, void 0);
  const rows = await readRows(executor, `SELECT document.id, document.kind, document.scope_kind, document.owner_id, document.family, document.key_value
			FROM json_each(?) AS address JOIN ${tables.documents} AS document
			ON document.kind = json_extract(address.value, '$[0]') AND document.scope_kind = json_extract(address.value, '$[1]')
			AND document.owner_id = json_extract(address.value, '$[2]') AND document.family = json_extract(address.value, '$[3]')
			AND document.key_value = json_extract(address.value, '$[4]')
			WHERE document.retired_at IS NULL`, [...addresses.values()].map((part) => [part.kind, part.scopeKind, part.ownerId, part.family, part.keyValue]));
  for (const row of rows) {
    current.set(addressColumnsKey(row.kind, row.scope_kind, row.owner_id, row.family, row.key_value), row.id);
  }
  return current;
}
var PendingWrites = class {
  #recordIds = /* @__PURE__ */ new Map();
  #conversations = [];
  #entries = [];
  #tasks = /* @__PURE__ */ new Map();
  #submissions = /* @__PURE__ */ new Map();
  /** Each created or retired document's record. */
  #documents = /* @__PURE__ */ new Map();
  /** The documents whose stored revisions go. */
  #cleared = /* @__PURE__ */ new Set();
  /** Each document's new revisions, in seq order. */
  #revisions = /* @__PURE__ */ new Map();
  /** Adds a batch stored at `seq`, after `state` applied it. */
  add(writes, actions, seq, state) {
    for (const write of writes)
      this.#addWrite(write, seq);
    for (const [id, action] of actions)
      this.#addDocument(id, action, seq, state.document(id));
  }
  #addWrite(write, seq) {
    const claim = claimOf(write);
    if (claim !== void 0)
      this.#recordIds.set(claim.id, claim.table);
    switch (write.type) {
      case "conversation":
        this.#conversations.push([
          write.value.id,
          write.value.owner?.conversationId ?? null,
          write.value.owner?.taskId ?? null,
          encodeJson(write.value)
        ]);
        break;
      case "entry":
        this.#entries.push([
          write.value.id,
          write.value.conversationId,
          write.value.head ?? null,
          seq,
          encodeJson(write.value)
        ]);
        break;
      case "task":
        this.#tasks.set(write.value.id, [
          write.value.id,
          write.value.conversationId,
          encodeIndexedString(write.value.kind),
          write.value.state.status,
          write.value.abortRequested ? 1 : 0,
          write.value.background ? 1 : 0,
          encodeJson(write.value)
        ]);
        break;
      case "submission":
        this.#submissions.set(write.value.id, [
          write.value.id,
          write.value.conversationId,
          write.value.requestId === void 0 ? null : encodeIndexedString(write.value.requestId),
          write.value.status,
          encodeJson(write.value)
        ]);
        break;
      default:
        break;
    }
  }
  #addDocument(id, action, seq, record) {
    if (action.create !== void 0 || action.retire)
      this.#documents.set(id, record);
    const content = action.content;
    if (content !== void 0) {
      if (content.kind === "base" && isCurrentOnly2(record))
        this.#clear(id);
      const encoded = content.kind === "base" ? encodeJson(content.value) : encodeJson(content.ops);
      let revisions = this.#revisions.get(id);
      if (revisions === void 0) {
        revisions = [];
        this.#revisions.set(id, revisions);
      }
      revisions.push([id, seq, content.kind, content.version, encoded]);
    }
    if (action.retire && isCurrentOnly2(record))
      this.#clear(id);
  }
  /** Drops a document's revisions: the pending ones, and the stored ones when written. */
  #clear(id) {
    this.#cleared.add(id);
    this.#revisions.delete(id);
  }
  /** Writes everything pending, a few statements per table (`insertRows`), and forgets it. */
  async flush(executor, tables) {
    await insertRows(executor, tables.recordIds, ["id", "record_type"], [...this.#recordIds].map(([id, table]) => [id, table]), "ON CONFLICT(id) DO NOTHING");
    await insertRows(executor, tables.conversations, ["id", "owner_conversation_id", "owner_task_id", "record"], this.#conversations);
    await insertRows(executor, tables.entries, ["id", "conversation_id", "head", "commit_seq", "record"], this.#entries);
    await insertRows(executor, tables.tasks, ["id", "conversation_id", "kind", "status", "abort_requested", "background", "record"], [...this.#tasks.values()], `ON CONFLICT(id) DO UPDATE SET conversation_id = excluded.conversation_id, kind = excluded.kind,
				status = excluded.status, abort_requested = excluded.abort_requested,
				background = excluded.background, record = excluded.record`);
    await insertRows(executor, tables.submissions, ["id", "conversation_id", "request_id", "status", "record"], [...this.#submissions.values()], `ON CONFLICT(id) DO UPDATE SET conversation_id = excluded.conversation_id,
				request_id = excluded.request_id, status = excluded.status, record = excluded.record`);
    await insertRows(executor, tables.documents, ["id", "kind", "family", "key_value", "scope_kind", "owner_id", "created_at", "retired_at", "record"], [...this.#documents.values()].map(documentRow), "ON CONFLICT(id) DO UPDATE SET retired_at = excluded.retired_at, record = excluded.record");
    await runForEach(executor, `DELETE FROM ${tables.documentRevisions} WHERE document_id IN (SELECT value FROM json_each(?))`, [...this.#cleared]);
    await insertRows(executor, tables.documentRevisions, ["document_id", "seq", "kind", "version", "content"], [...this.#revisions.values()].flat());
    this.#recordIds.clear();
    this.#conversations.length = 0;
    this.#entries.length = 0;
    this.#tasks.clear();
    this.#submissions.clear();
    this.#documents.clear();
    this.#cleared.clear();
    this.#revisions.clear();
  }
};

// node_modules/@earendil-works/pi-durable/dist/storage/sqlite/schema.js
var TABLE_NAMES = {
  durableSchema: "durable_schema",
  durableMetadata: "durable_metadata",
  recordIds: "record_ids",
  conversations: "conversations",
  entries: "entries",
  tasks: "tasks",
  submissions: "submissions",
  documents: "documents",
  documentRevisions: "document_revisions"
};
var INDEX_NAMES = {
  conversationsByOwnerConversation: "conversations_by_owner_conversation",
  conversationsByOwnerTask: "conversations_by_owner_task",
  entriesByConversation: "entries_by_conversation",
  entryHeadsByConversation: "entry_heads_by_conversation",
  tasksByStatus: "tasks_by_status",
  tasksByConversation: "tasks_by_conversation",
  tasksByKind: "tasks_by_kind",
  tasksByAbortRequested: "tasks_by_abort_requested",
  tasksByBackground: "tasks_by_background",
  submissionsByRequest: "submissions_by_request",
  submissionsByConversation: "submissions_by_conversation",
  submissionsByStatus: "submissions_by_status",
  documentsByAddress: "documents_by_address",
  documentsByScope: "documents_by_scope",
  documentsByScopeKind: "documents_by_scope_kind",
  documentRevisionsByKind: "document_revisions_by_kind"
};
function prefixIdentifiers(names2, prefix) {
  return Object.fromEntries(Object.entries(names2).map(([key, name]) => [key, `${prefix}${name}`]));
}
function createSqliteSchema(prefix) {
  if (prefix !== void 0)
    validateSqliteSchemaPrefix(prefix);
  const actualPrefix = prefix ?? "";
  return {
    tables: prefixIdentifiers(TABLE_NAMES, actualPrefix),
    indexes: prefixIdentifiers(INDEX_NAMES, actualPrefix)
  };
}
var DEFAULT_SQLITE_SCHEMA = createSqliteSchema();

// node_modules/@earendil-works/pi-durable/dist/storage/sqlite/migrations.js
function createSqliteMigrations(schema) {
  const { tables, indexes } = schema;
  const initialSchema = [
    `CREATE TABLE ${tables.durableMetadata} (
			singleton INTEGER PRIMARY KEY CHECK (singleton = 1),
			next_id TEXT NOT NULL,
			next_seq INTEGER NOT NULL
		) STRICT`,
    `INSERT INTO ${tables.durableMetadata} (singleton, next_id, next_seq) VALUES (1, '2', 1)`,
    `CREATE TABLE ${tables.recordIds} (
			id INTEGER PRIMARY KEY,
			record_type TEXT NOT NULL CHECK (record_type IN ('conversation', 'entry', 'task', 'submission', 'document'))
		) STRICT`,
    `CREATE TABLE ${tables.conversations} (
			id INTEGER PRIMARY KEY,
			owner_conversation_id INTEGER,
			owner_task_id INTEGER,
			record TEXT NOT NULL CHECK (json_valid(record))
		) STRICT`,
    `CREATE INDEX ${indexes.conversationsByOwnerConversation} ON ${tables.conversations} (owner_conversation_id, id)`,
    `CREATE INDEX ${indexes.conversationsByOwnerTask} ON ${tables.conversations} (owner_task_id, id)`,
    `CREATE TABLE ${tables.entries} (
			id INTEGER PRIMARY KEY,
			conversation_id INTEGER NOT NULL,
			head INTEGER,
			commit_seq INTEGER NOT NULL,
			record TEXT NOT NULL CHECK (json_valid(record))
		) STRICT`,
    `CREATE INDEX ${indexes.entriesByConversation} ON ${tables.entries} (conversation_id, id DESC)`,
    `CREATE INDEX ${indexes.entryHeadsByConversation} ON ${tables.entries} (conversation_id, id DESC) WHERE head IS NOT NULL`,
    `CREATE TABLE ${tables.tasks} (
			id INTEGER PRIMARY KEY,
			conversation_id INTEGER NOT NULL,
			kind TEXT NOT NULL,
			status TEXT NOT NULL CHECK (status IN ('pending', 'running', 'waiting', 'completing', 'terminal')),
			abort_requested INTEGER NOT NULL CHECK (abort_requested IN (0, 1)),
			background INTEGER NOT NULL CHECK (background IN (0, 1)),
			record TEXT NOT NULL CHECK (json_valid(record))
		) STRICT`,
    `CREATE INDEX ${indexes.tasksByStatus} ON ${tables.tasks} (status, id)`,
    `CREATE INDEX ${indexes.tasksByConversation} ON ${tables.tasks} (conversation_id, id)`,
    `CREATE INDEX ${indexes.tasksByKind} ON ${tables.tasks} (kind, id)`,
    `CREATE INDEX ${indexes.tasksByAbortRequested} ON ${tables.tasks} (abort_requested, id)`,
    `CREATE INDEX ${indexes.tasksByBackground} ON ${tables.tasks} (background, id)`,
    `CREATE TABLE ${tables.submissions} (
			id INTEGER PRIMARY KEY,
			conversation_id INTEGER NOT NULL,
			request_id TEXT,
			status TEXT NOT NULL CHECK (status IN ('queued', 'placed', 'done', 'unanswered')),
			record TEXT NOT NULL CHECK (json_valid(record))
		) STRICT`,
    `CREATE INDEX ${indexes.submissionsByRequest} ON ${tables.submissions} (conversation_id, request_id)`,
    `CREATE INDEX ${indexes.submissionsByConversation} ON ${tables.submissions} (conversation_id, id)`,
    `CREATE INDEX ${indexes.submissionsByStatus} ON ${tables.submissions} (status, id)`,
    `CREATE TABLE ${tables.documents} (
			id INTEGER PRIMARY KEY,
			kind TEXT NOT NULL,
			family INTEGER NOT NULL CHECK (family IN (0, 1)),
			key_value TEXT NOT NULL,
			scope_kind TEXT NOT NULL CHECK (scope_kind IN ('session', 'conversation', 'task')),
			owner_id INTEGER NOT NULL,
			created_at INTEGER NOT NULL,
			retired_at INTEGER,
			record TEXT NOT NULL CHECK (json_valid(record))
		) STRICT`,
    `CREATE INDEX ${indexes.documentsByAddress}
			ON ${tables.documents} (kind, scope_kind, owner_id, family, key_value, created_at DESC, retired_at)`,
    `CREATE INDEX ${indexes.documentsByScope} ON ${tables.documents} (scope_kind, owner_id, id)`,
    `CREATE INDEX ${indexes.documentsByScopeKind} ON ${tables.documents} (scope_kind, owner_id, kind, id)`,
    `CREATE TABLE ${tables.documentRevisions} (
			document_id INTEGER NOT NULL,
			seq INTEGER NOT NULL,
			kind TEXT NOT NULL CHECK (kind IN ('base', 'delta')),
			version INTEGER NOT NULL,
			content TEXT NOT NULL CHECK (json_valid(content)),
			PRIMARY KEY (document_id, seq)
		) STRICT`,
    `CREATE INDEX ${indexes.documentRevisionsByKind} ON ${tables.documentRevisions} (document_id, kind, seq DESC)`
  ];
  const rebuiltTasks = `${tables.tasks}_v2`;
  const sleepingStatus = [
    `CREATE TABLE ${rebuiltTasks} (
			id INTEGER PRIMARY KEY,
			conversation_id INTEGER NOT NULL,
			kind TEXT NOT NULL,
			status TEXT NOT NULL CHECK (status IN ('pending', 'running', 'waiting', 'sleeping', 'completing', 'terminal')),
			abort_requested INTEGER NOT NULL CHECK (abort_requested IN (0, 1)),
			background INTEGER NOT NULL CHECK (background IN (0, 1)),
			record TEXT NOT NULL CHECK (json_valid(record))
		) STRICT`,
    `INSERT INTO ${rebuiltTasks} (id, conversation_id, kind, status, abort_requested, background, record)
			SELECT id, conversation_id, kind, status, abort_requested, background, record FROM ${tables.tasks}`,
    `DROP TABLE ${tables.tasks}`,
    `ALTER TABLE ${rebuiltTasks} RENAME TO ${tables.tasks}`,
    `CREATE INDEX ${indexes.tasksByStatus} ON ${tables.tasks} (status, id)`,
    `CREATE INDEX ${indexes.tasksByConversation} ON ${tables.tasks} (conversation_id, id)`,
    `CREATE INDEX ${indexes.tasksByKind} ON ${tables.tasks} (kind, id)`,
    `CREATE INDEX ${indexes.tasksByAbortRequested} ON ${tables.tasks} (abort_requested, id)`,
    `CREATE INDEX ${indexes.tasksByBackground} ON ${tables.tasks} (background, id)`
  ];
  return [
    { version: 1, statements: initialSchema },
    { version: 2, statements: sleepingStatus }
  ];
}
var SQLITE_MIGRATIONS = createSqliteMigrations(DEFAULT_SQLITE_SCHEMA);
var CURRENT_SQLITE_SCHEMA_VERSION = SQLITE_MIGRATIONS.at(-1)?.version ?? 0;
async function applySqliteMigrationsForSchema(database, schema, migrations = createSqliteMigrations(schema)) {
  await applySqliteMigrations(database, migrations, { table: schema.tables.durableSchema });
}

// node_modules/@earendil-works/pi-durable/dist/storage/sqlite/storage.js
var cursorId2 = (cursor) => {
  const after = cursor?.after;
  if (after === void 0)
    return void 0;
  if (typeof after !== "number" || !Number.isSafeInteger(after))
    throw new StorageRequestError("Invalid storage cursor");
  return idFromNumber(after);
};
var page2 = (values, limit, order = "ascending") => {
  const items = values.slice(0, limit);
  if (values.length <= limit)
    return { items };
  return { items, next: nextCursor(items.at(-1).id, order) };
};
var scanSql = (start) => start.order === "ascending" ? { clause: "id > ?", param: start.after ?? -1, direction: "ASC" } : { clause: "id < ?", param: start.after ?? Number.MAX_SAFE_INTEGER, direction: "DESC" };
var isAliveAt2 = (record, at) => {
  if (at === "current")
    return record.retiredAt === void 0;
  return record.createdAt <= at && (record.retiredAt === void 0 || at < record.retiredAt);
};
function watchCalls(executor, calls) {
  const watched = async (call) => {
    try {
      return await call();
    } catch (error) {
      calls.failed = true;
      throw error;
    }
  };
  return {
    exec: (sql) => watched(() => executor.exec(sql)),
    run: (sql, ...params) => watched(() => executor.run(sql, ...params)),
    runCounted: (sql, ...params) => watched(() => executor.runCounted(sql, ...params)),
    get: (sql, ...params) => watched(() => executor.get(sql, ...params)),
    all: (sql, ...params) => watched(() => executor.all(sql, ...params))
  };
}
var SqliteStorage = class _SqliteStorage {
  db;
  schema;
  nextId;
  closed = false;
  closing;
  admittedReads = 0;
  readsDrained;
  constructor(db, schema, nextId) {
    this.db = db;
    this.schema = schema;
    this.nextId = nextId;
  }
  /** Initialize storage over an owned SQLite database facade. */
  static async open(db, options = {}) {
    try {
      const schema = createSqliteSchema(options.prefix);
      await applySqliteMigrationsForSchema(db, schema);
      const metadata = await db.get(`SELECT next_id, next_seq FROM ${schema.tables.durableMetadata} WHERE singleton = 1`);
      if (metadata === void 0)
        throw new Error("Durable SQLite metadata is missing");
      return new _SqliteStorage(db, schema, Number(metadata.next_id));
    } catch (error) {
      try {
        await db.close();
      } catch {
      }
      throw error;
    }
  }
  /**
   * Commit `batches` in one SQL transaction, each with its own seq. Each batch is checked before it writes anything,
   * against the state the earlier ones left, and the first one refused ends the batch: the transaction commits the ones
   * before it. No savepoints, which Durable Objects do not allow: the checks run before the writes instead. The checks
   * read the stored state of all batches up front and run in memory, and the accepted batches are written per table in
   * multi-row statements (`commit.ts`), so a call costs a few statements whatever its number of batches. A batch with a
   * copy reads the copy's source from the database: the batches before it are written first, so a call of many fork
   * batches costs a few statements per fork.
   */
  async commit(batches, receive, _context) {
    this.assertOpen();
    const seqs = [];
    let refused;
    let candidateNextId = this.nextId;
    await this.db.transaction(async (transaction) => {
      const metadata = await this.readMetadata(transaction);
      let next = metadata.next_seq;
      const state = await CommitState.read(transaction, this.schema.tables, batches);
      const pending = new PendingWrites();
      for (const writes of batches) {
        const checked = await this.checkBatch(transaction, state, pending, writes);
        if (checked.kind === "refused") {
          refused = { error: checked.refused };
          break;
        }
        const seq = seqFromNumber(next++);
        state.apply(writes, checked.actions, seq);
        pending.add(writes, checked.actions, seq, state);
        seqs.push(seq);
        candidateNextId = Math.max(candidateNextId, this.candidateNextId(writes));
      }
      await pending.flush(transaction, this.schema.tables);
      if (seqs.length > 0) {
        await this.writeMetadata(transaction, Math.max(Number(metadata.next_id), candidateNextId), next);
      }
    });
    this.nextId = Math.max(this.nextId, candidateNextId);
    for (const [index, seq] of seqs.entries())
      receive(index, seq);
    return refused === void 0 ? { kind: "stored", stored: seqs.length } : { kind: "refused", stored: seqs.length, refused: refused.error };
  }
  async readMetadata(executor) {
    const metadata = await executor.get(`SELECT next_id, next_seq FROM ${this.schema.tables.durableMetadata} WHERE singleton = 1`);
    if (metadata === void 0)
      throw new Error("Durable SQLite metadata is missing");
    return metadata;
  }
  async writeMetadata(executor, nextId, nextSeq) {
    await executor.run(`UPDATE ${this.schema.tables.durableMetadata} SET next_id = ?, next_seq = ? WHERE singleton = 1`, String(nextId), nextSeq);
  }
  /**
   * Durable's own checks of one batch, against what the batches before it left: its document actions, or its refusal.
   * Only these checks refuse; a failure of a database call rejects. A copy reads its source from the database, so the
   * batches before it are written first.
   */
  async checkBatch(transaction, state, pending, writes) {
    let actions;
    try {
      actions = prepareDocumentActions(writes);
      state.check(writes, actions);
    } catch (error) {
      return { kind: "refused", refused: error };
    }
    if (![...actions.values()].some((action) => action.copy !== void 0))
      return { kind: "checked", actions };
    await pending.flush(transaction, this.schema.tables);
    const calls = { failed: false };
    try {
      await this.resolveCopies(watchCalls(transaction, calls), actions);
    } catch (error) {
      if (calls.failed)
        throw error;
      return { kind: "refused", refused: error };
    }
    return { kind: "checked", actions };
  }
  async mintId() {
    this.assertOpen();
    if (!Number.isSafeInteger(this.nextId))
      throw new Error("ID space is exhausted");
    return idFromNumber(this.nextId++);
  }
  async conversation(id, _context) {
    this.assertOpen();
    const row = await this.db.get(`SELECT record FROM ${this.schema.tables.conversations} WHERE id = ?`, id);
    return row === void 0 ? void 0 : parseJson(row.record);
  }
  async scanConversations(query, limit, cursor, _context) {
    this.assertOpen();
    const start = scanStart(query.order, cursor, "ascending");
    const scan = scanSql(start);
    const clauses = [scan.clause];
    const params = [scan.param];
    if (query.ownerConversationId !== void 0) {
      clauses.push("owner_conversation_id = ?");
      params.push(query.ownerConversationId);
    }
    if (query.ownerTaskId !== void 0) {
      clauses.push("owner_task_id = ?");
      params.push(query.ownerTaskId);
    }
    params.push(limit + 1);
    const rows = await this.db.all(`SELECT record FROM ${this.schema.tables.conversations} WHERE ${clauses.join(" AND ")} ORDER BY id ${scan.direction} LIMIT ?`, ...params);
    return page2(rows.map((row) => parseJson(row.record)), limit, start.order);
  }
  entry(idOrConversationId, idOrContext, context) {
    return this.admitRead(() => this.readEntry(idOrConversationId, idOrContext, context));
  }
  findLatestHeadMarker(conversationId, atOrBeforeEntryId, _context) {
    return this.admitRead(() => this.readLatestHeadMarker(conversationId, atOrBeforeEntryId));
  }
  scanEntries(query, limit, cursor, _context) {
    return this.admitRead(() => this.readEntries(query, limit, cursor));
  }
  async readEntry(idOrConversationId, idOrContext, context) {
    const id = context === void 0 ? idFromNumber(idOrConversationId) : typeof idOrContext === "number" ? idFromNumber(idOrContext) : void 0;
    if (id === void 0)
      throw new StorageRequestError("Storage.entry() requires an entry ID");
    let conversation;
    if (context !== void 0) {
      const conversationId = idFromNumber(idOrConversationId);
      conversation = await this.readConversation(conversationId);
      if (conversation === void 0)
        throw new StorageRequestError(`Unknown conversation: ${conversationId}`);
    }
    const row = await this.db.get(`SELECT record, commit_seq FROM ${this.schema.tables.entries} WHERE id = ?`, id);
    if (row === void 0)
      return void 0;
    const entry2 = parseJson(row.record);
    if (conversation !== void 0) {
      let upperEntryId = Number.POSITIVE_INFINITY;
      while (conversation.id !== entry2.conversationId) {
        if (conversation.parent === void 0)
          return void 0;
        upperEntryId = Math.min(upperEntryId, conversation.parent.at);
        conversation = await this.readConversation(conversation.parent.conversationId);
      }
      if (entry2.id > upperEntryId)
        return void 0;
    }
    return { entry: entry2, commitSeq: seqFromNumber(row.commit_seq) };
  }
  async readLatestHeadMarker(conversationId, atOrBeforeEntryId) {
    let conversation = await this.readConversation(conversationId);
    if (conversation === void 0)
      throw new StorageRequestError(`Unknown conversation: ${conversationId}`);
    let upper = atOrBeforeEntryId;
    while (true) {
      const row = upper === void 0 ? await this.db.get(`SELECT record FROM ${this.schema.tables.entries} WHERE conversation_id = ? AND head IS NOT NULL ORDER BY id DESC LIMIT 1`, conversation.id) : await this.db.get(`SELECT record FROM ${this.schema.tables.entries} WHERE conversation_id = ? AND head IS NOT NULL AND id <= ? ORDER BY id DESC LIMIT 1`, conversation.id, upper);
      if (row !== void 0)
        return parseJson(row.record);
      if (conversation.parent === void 0)
        return void 0;
      upper = upper === void 0 ? conversation.parent.at : Math.min(upper, conversation.parent.at);
      conversation = await this.readConversation(conversation.parent.conversationId);
    }
  }
  async readEntries(query, limit, cursor) {
    const { order, after } = scanStart(query.order, cursor, "descending");
    if (order === "ascending")
      return this.readEntriesAscending(query, limit, after);
    let conversation = await this.readConversation(query.conversationId);
    if (conversation === void 0)
      throw new StorageRequestError(`Unknown conversation: ${query.conversationId}`);
    let upper = query.maxEntryId;
    if (after !== void 0)
      upper = Math.min(upper ?? Number.MAX_SAFE_INTEGER, after - 1);
    const values = [];
    while (true) {
      const clauses = ["conversation_id = ?"];
      const params = [conversation.id];
      if (query.minEntryId !== void 0) {
        clauses.push("id >= ?");
        params.push(query.minEntryId);
      }
      if (upper !== void 0) {
        clauses.push("id <= ?");
        params.push(upper);
      }
      params.push(limit + 1 - values.length);
      const rows = await this.db.all(`SELECT record FROM ${this.schema.tables.entries} WHERE ${clauses.join(" AND ")} ORDER BY id DESC LIMIT ?`, ...params);
      values.push(...rows.map((row) => parseJson(row.record)));
      if (values.length > limit || conversation.parent === void 0)
        break;
      upper = upper === void 0 ? conversation.parent.at : Math.min(upper, conversation.parent.at);
      if (query.minEntryId !== void 0 && upper < query.minEntryId)
        break;
      conversation = await this.readConversation(conversation.parent.conversationId);
    }
    return page2(values, limit, "descending");
  }
  /** Oldest first: the fork chain's segments from the root conversation forward, each up to its fork point. */
  async readEntriesAscending(query, limit, after) {
    const segments = [];
    let conversation = await this.readConversation(query.conversationId);
    if (conversation === void 0)
      throw new StorageRequestError(`Unknown conversation: ${query.conversationId}`);
    let upper = query.maxEntryId;
    while (true) {
      segments.push({ conversationId: conversation.id, upper });
      if (conversation.parent === void 0)
        break;
      upper = upper === void 0 ? conversation.parent.at : Math.min(upper, conversation.parent.at);
      if (query.minEntryId !== void 0 && upper < query.minEntryId)
        break;
      conversation = await this.readConversation(conversation.parent.conversationId);
    }
    let lower = query.minEntryId;
    if (after !== void 0)
      lower = Math.max(lower ?? after + 1, after + 1);
    const values = [];
    for (const segment of segments.reverse()) {
      const clauses = ["conversation_id = ?"];
      const params = [segment.conversationId];
      if (lower !== void 0) {
        clauses.push("id >= ?");
        params.push(lower);
      }
      if (segment.upper !== void 0) {
        clauses.push("id <= ?");
        params.push(segment.upper);
      }
      params.push(limit + 1 - values.length);
      const rows = await this.db.all(`SELECT record FROM ${this.schema.tables.entries} WHERE ${clauses.join(" AND ")} ORDER BY id ASC LIMIT ?`, ...params);
      values.push(...rows.map((row) => parseJson(row.record)));
      if (values.length > limit)
        break;
    }
    return page2(values, limit, "ascending");
  }
  async task(id, _context) {
    this.assertOpen();
    const row = await this.db.get(`SELECT record FROM ${this.schema.tables.tasks} WHERE id = ?`, id);
    return row === void 0 ? void 0 : parseJson(row.record);
  }
  async scanTasks(query, limit, cursor, _context) {
    this.assertOpen();
    const start = scanStart(query.order, cursor, "ascending");
    const scan = scanSql(start);
    const clauses = [scan.clause];
    const params = [scan.param];
    if (query.conversationId !== void 0) {
      clauses.push("conversation_id = ?");
      params.push(query.conversationId);
    }
    if (query.kind !== void 0) {
      clauses.push("kind = ?");
      params.push(encodeIndexedString(query.kind));
    }
    if (query.status !== void 0) {
      clauses.push("status = ?");
      params.push(query.status);
    }
    if (query.abortRequested !== void 0) {
      clauses.push("abort_requested = ?");
      params.push(query.abortRequested ? 1 : 0);
    }
    if (query.background !== void 0) {
      clauses.push("background = ?");
      params.push(query.background ? 1 : 0);
    }
    params.push(limit + 1);
    const rows = await this.db.all(`SELECT record FROM ${this.schema.tables.tasks} WHERE ${clauses.join(" AND ")} ORDER BY id ${scan.direction} LIMIT ?`, ...params);
    return page2(rows.map((row) => parseJson(row.record)), limit, start.order);
  }
  async submission(id, _context) {
    this.assertOpen();
    const row = await this.db.get(`SELECT record FROM ${this.schema.tables.submissions} WHERE id = ?`, id);
    return row === void 0 ? void 0 : parseJson(row.record);
  }
  async scanSubmissions(query, limit, cursor, _context) {
    this.assertOpen();
    const start = scanStart(query.order, cursor, "ascending");
    const scan = scanSql(start);
    const clauses = [scan.clause];
    const params = [scan.param];
    if (query.conversationId !== void 0) {
      clauses.push("conversation_id = ?");
      params.push(query.conversationId);
    }
    if (query.status !== void 0) {
      clauses.push("status = ?");
      params.push(query.status);
    }
    params.push(limit + 1);
    const rows = await this.db.all(`SELECT record FROM ${this.schema.tables.submissions} WHERE ${clauses.join(" AND ")} ORDER BY id ${scan.direction} LIMIT ?`, ...params);
    return page2(rows.map((row) => parseJson(row.record)), limit, start.order);
  }
  async submissionByRequest(conversationId, requestId, _context) {
    this.assertOpen();
    const row = await this.db.get(`SELECT record FROM ${this.schema.tables.submissions} WHERE conversation_id = ? AND request_id = ?`, conversationId, encodeIndexedString(requestId));
    return row === void 0 ? void 0 : parseJson(row.record);
  }
  async findDocument(address, at, _context) {
    this.assertOpen();
    const parts = addressParts(address);
    const sql = at === "current" ? `SELECT record FROM ${this.schema.tables.documents}
					WHERE kind = ? AND scope_kind = ? AND owner_id = ? AND family = ? AND key_value = ?
					AND retired_at IS NULL ORDER BY created_at DESC LIMIT 1` : `SELECT record FROM ${this.schema.tables.documents}
					WHERE kind = ? AND scope_kind = ? AND owner_id = ? AND family = ? AND key_value = ?
					AND created_at <= ? AND (retired_at IS NULL OR retired_at > ?)
					ORDER BY created_at DESC LIMIT 1`;
    const params = [parts.kind, parts.scopeKind, parts.ownerId, parts.family, parts.keyValue];
    if (at !== "current")
      params.push(at, at);
    const row = await this.db.get(sql, ...params);
    return row === void 0 ? void 0 : parseJson(row.record);
  }
  async document(id, at, _context) {
    this.assertOpen();
    return this.db.transaction((transaction) => this.materializeDocument(transaction, id, at));
  }
  async scanDocuments(query, limit, cursor, _context) {
    this.assertOpen();
    const scope = scopeColumns(query.scope);
    const clauses = ["scope_kind = ?", "owner_id = ?", "id > ?"];
    const params = [scope.scopeKind, scope.ownerId, cursorId2(cursor) ?? -1];
    if (query.kind !== void 0) {
      clauses.push("kind = ?");
      params.push(encodeIndexedString(query.kind));
    }
    if (query.at === "current") {
      clauses.push("retired_at IS NULL");
    } else {
      clauses.push("created_at <= ?", "(retired_at IS NULL OR retired_at > ?)");
      params.push(query.at, query.at);
    }
    params.push(limit + 1);
    const rows = await this.db.all(`SELECT record FROM ${this.schema.tables.documents} WHERE ${clauses.join(" AND ")} ORDER BY id LIMIT ?`, ...params);
    return page2(rows.map((row) => parseJson(row.record)), limit);
  }
  close(_context) {
    if (this.closing === void 0) {
      this.closed = true;
      this.closing = this.closeDatabase();
    }
    return this.closing;
  }
  async closeDatabase() {
    if (this.admittedReads > 0) {
      await new Promise((resolve2) => {
        this.readsDrained = resolve2;
      });
    }
    await this.db.close();
  }
  /**
   * Run a read that issues several queries. Close waits for admitted reads, so their later queries never reach a
   * closed database. Single-query reads and transactions are already ordered before close by the database.
   */
  async admitRead(read2) {
    this.assertOpen();
    this.admittedReads++;
    try {
      return await read2();
    } finally {
      if (--this.admittedReads === 0)
        this.readsDrained?.();
    }
  }
  async readConversation(id) {
    const row = await this.db.get(`SELECT record FROM ${this.schema.tables.conversations} WHERE id = ?`, id);
    return row === void 0 ? void 0 : parseJson(row.record);
  }
  async materializeDocument(executor, id, at) {
    const row = await executor.get(`SELECT record FROM ${this.schema.tables.documents} WHERE id = ?`, id);
    if (row === void 0)
      return void 0;
    const record = parseJson(row.record);
    if (at !== "current" && isCurrentOnly2(record)) {
      throw new StorageRequestError(`Document ${id} does not retain historical content`);
    }
    if (!isAliveAt2(record, at))
      return void 0;
    const upper = at === "current" ? Number.MAX_SAFE_INTEGER : at;
    const base = await executor.get(`SELECT seq, kind, version, content FROM ${this.schema.tables.documentRevisions}
				WHERE document_id = ? AND kind = 'base' AND seq <= ? ORDER BY seq DESC LIMIT 1`, id, upper);
    if (base === void 0)
      throw new Error(`Document ${id} is missing a required base`);
    let value2 = parseJson(base.content);
    const tail = await executor.all(`SELECT seq, kind, version, content FROM ${this.schema.tables.documentRevisions}
				WHERE document_id = ? AND seq > ? AND seq <= ? ORDER BY seq`, id, base.seq, upper);
    for (const revision of tail) {
      if (revision.kind !== "delta" || revision.version !== base.version) {
        throw new Error(`Document ${id} crosses a stored version boundary without a base`);
      }
      value2 = apply(value2, parseJson(revision.content));
    }
    return { record, version: base.version, value: value2, deltasSinceBase: tail.length };
  }
  candidateNextId(writes) {
    let nextId = this.nextId;
    for (const write of writes) {
      const id = claimOf(write)?.id;
      if (id !== void 0)
        nextId = Math.max(nextId, id + 1);
    }
    return nextId;
  }
  /** Resolve each copy to a base of its source's state before this batch, which may not change the source. */
  async resolveCopies(executor, actions) {
    for (const [id, action] of actions) {
      if (action.copy === void 0)
        continue;
      try {
        const stored = await this.materializeDocument(executor, action.copy.id, action.copy.at);
        if (stored === void 0)
          throw new Error(`Fork source document ${action.copy.id} cannot be read`);
        const create = action.create;
        if (stored.record.scope.kind !== "conversation" || create.scope.kind !== "conversation" || stored.record.kind !== create.kind || stored.record.key !== create.key || stored.record.history !== create.history || stored.record.fork !== create.fork) {
          throw new Error(`Fork source document ${action.copy.id} does not match the copied record`);
        }
        action.content = { kind: "base", version: stored.version, value: stored.value };
      } catch (error) {
        throw new Error(`Document copy ${id} was rejected`, { cause: error });
      }
    }
  }
  assertOpen() {
    if (this.closed)
      throw new Error("SqliteStorage is closed");
  }
};

// node_modules/@earendil-works/pi-durable/dist/storage/sqlite/node.js
async function openNodeSqliteStorage(path, options = {}) {
  const { prefix, ...databaseOptions } = options;
  if (prefix !== void 0)
    validateSqliteSchemaPrefix(prefix);
  return SqliteStorage.open(await openNodeSqliteDatabase(path, databaseOptions), { prefix });
}

// node_modules/@earendil-works/pi-ai/dist/utils/event-stream.js
var FifoQueue = class {
  incoming = [];
  outgoing = [];
  get length() {
    return this.incoming.length + this.outgoing.length;
  }
  enqueue(value2) {
    this.incoming.push(value2);
  }
  dequeue() {
    if (this.outgoing.length === 0) {
      while (this.incoming.length > 0) {
        this.outgoing.push(this.incoming.pop());
      }
    }
    return this.outgoing.pop();
  }
};
var EventStream = class {
  queue = new FifoQueue();
  waiting = new FifoQueue();
  done = false;
  finalResultPromise;
  resolveFinalResult;
  isComplete;
  extractResult;
  constructor(isComplete, extractResult) {
    this.isComplete = isComplete;
    this.extractResult = extractResult;
    this.finalResultPromise = new Promise((resolve2) => {
      this.resolveFinalResult = resolve2;
    });
  }
  push(event) {
    if (this.done)
      return;
    if (this.isComplete(event)) {
      this.done = true;
      this.resolveFinalResult(this.extractResult(event));
    }
    const waiter = this.waiting.dequeue();
    if (waiter) {
      waiter({ value: event, done: false });
    } else {
      this.queue.enqueue(event);
    }
  }
  end(result) {
    this.done = true;
    if (result !== void 0) {
      this.resolveFinalResult(result);
    }
    while (this.waiting.length > 0) {
      const waiter = this.waiting.dequeue();
      waiter({ value: void 0, done: true });
    }
  }
  async *[Symbol.asyncIterator]() {
    while (true) {
      if (this.queue.length > 0) {
        yield this.queue.dequeue();
      } else if (this.done) {
        return;
      } else {
        const result = await new Promise((resolve2) => this.waiting.enqueue(resolve2));
        if (result.done)
          return;
        yield result.value;
      }
    }
  }
  result() {
    return this.finalResultPromise;
  }
};
var AssistantMessageEventStream = class extends EventStream {
  #startedAt = Date.now();
  #startedAtMonotonic = performance.now();
  constructor() {
    super((event) => event.type === "done" || event.type === "error", (event) => {
      if (event.type === "done") {
        return event.message;
      } else if (event.type === "error") {
        return event.error;
      }
      throw new Error("Unexpected event type for final result");
    });
  }
  push(event) {
    if (event.type === "done")
      this.#time(event.message);
    else if (event.type === "error")
      this.#time(event.error);
    super.push(event);
  }
  end(result) {
    if (result !== void 0)
      this.#time(result);
    super.end(result);
  }
  #time(message) {
    if (this.done || message.durationMs !== void 0 || message.timestamp < this.#startedAt)
      return;
    message.durationMs = Math.max(0, Math.round(performance.now() - this.#startedAtMonotonic));
  }
};
function createAssistantMessageEventStream() {
  return new AssistantMessageEventStream();
}

// node_modules/@earendil-works/pi-ai/dist/api/lazy.js
function createSetupErrorMessage(model2, error, timestamp, stopReason) {
  return {
    role: "assistant",
    content: [],
    api: model2.api,
    provider: model2.provider,
    model: model2.id,
    usage: {
      input: 0,
      output: 0,
      cacheRead: 0,
      cacheWrite: 0,
      totalTokens: 0,
      cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 }
    },
    stopReason,
    errorMessage: error instanceof Error ? error.message : String(error),
    timestamp
  };
}
function hasResult(source) {
  return typeof source.result === "function";
}
async function forwardStream(target, source, observer, observeResult) {
  let result;
  for await (const event of source) {
    target.push(event);
    observer?.onEvent?.(event);
    if (event.type === "done")
      result = event.message;
    else if (event.type === "error")
      result = event.error;
  }
  if (hasResult(source))
    result = await source.result();
  target.end(result);
  observeResult(result);
}
function lazyStream(model2, setup, observer, signal) {
  const startedAt = Date.now();
  const outer = new AssistantMessageEventStream();
  let observedResult = false;
  const observeResult = (result) => {
    if (observedResult)
      return;
    observedResult = true;
    observer?.onResult?.(result);
  };
  setup().then((inner) => forwardStream(outer, inner, observer, observeResult)).catch((error) => {
    const reason = signal?.aborted ? "aborted" : "error";
    const message = createSetupErrorMessage(model2, error, startedAt, reason);
    const event = { type: "error", reason, error: message };
    outer.push(event);
    observer?.onEvent?.(event);
    outer.end(message);
    observeResult(message);
  });
  return outer;
}

// node_modules/@earendil-works/pi-ai/dist/auth/context.js
function getProcessEnv() {
  const proc = globalThis.process;
  return proc?.env;
}
function defaultProviderAuthContext() {
  return {
    async env(name) {
      const value2 = getProcessEnv()?.[name];
      return typeof value2 === "string" && value2.trim().length > 0 ? value2 : void 0;
    },
    async fileExists(path) {
      try {
        const fs = await import("node:fs/promises");
        let resolved = path;
        if (resolved.startsWith("~")) {
          const os = await import("node:os");
          resolved = os.homedir() + resolved.slice(1);
        }
        await fs.access(resolved);
        return true;
      } catch {
        return false;
      }
    }
  };
}

// node_modules/@earendil-works/pi-ai/dist/utils/abort.js
function abortReason(signal) {
  if (signal.reason !== void 0)
    return signal.reason;
  const error = new Error("The operation was aborted");
  error.name = "AbortError";
  return error;
}
function operationSignal(signal) {
  return signal ?? new AbortController().signal;
}
function raceWithAbortSignal(operation, signal) {
  if (signal.aborted) {
    void operation.catch(() => {
    });
    return Promise.reject(abortReason(signal));
  }
  return new Promise((resolve2, reject2) => {
    let settled2 = false;
    const cleanup = () => signal.removeEventListener("abort", onAbort);
    const onAbort = () => {
      if (settled2)
        return;
      settled2 = true;
      cleanup();
      reject2(abortReason(signal));
    };
    signal.addEventListener("abort", onAbort, { once: true });
    void operation.then((value2) => {
      if (settled2)
        return;
      settled2 = true;
      cleanup();
      resolve2(value2);
    }, (error) => {
      if (settled2)
        return;
      settled2 = true;
      cleanup();
      reject2(error);
    });
    if (signal.aborted)
      onAbort();
  });
}

// node_modules/@earendil-works/pi-ai/dist/auth/credential-store.js
var InMemoryCredentialStore = class {
  credentials = /* @__PURE__ */ new Map();
  chains = /* @__PURE__ */ new Map();
  /** Serialize tasks per provider id without releasing the chain before active work settles. */
  enqueue(providerId, task, options) {
    const signal = operationSignal(options?.signal);
    const previous = this.chains.get(providerId) ?? Promise.resolve();
    const queued = (async () => {
      await previous.catch(() => {
      });
      signal.throwIfAborted();
      return task();
    })();
    const tail = queued.catch(() => {
    });
    this.chains.set(providerId, tail);
    void tail.then(() => {
      if (this.chains.get(providerId) === tail)
        this.chains.delete(providerId);
    });
    return raceWithAbortSignal(queued, signal);
  }
  async read(providerId, options) {
    options?.signal?.throwIfAborted();
    return this.credentials.get(providerId);
  }
  async list(options) {
    options?.signal?.throwIfAborted();
    return [...this.credentials].map(([providerId, credential]) => ({ providerId, type: credential.type }));
  }
  modify(providerId, fn, options) {
    return this.enqueue(providerId, async () => {
      const current = this.credentials.get(providerId);
      const next = await fn(current);
      options?.signal?.throwIfAborted();
      if (next !== void 0)
        this.credentials.set(providerId, next);
      return next ?? current;
    }, options);
  }
  delete(providerId, options) {
    return this.enqueue(providerId, async () => {
      this.credentials.delete(providerId);
    }, options);
  }
};

// node_modules/@earendil-works/pi-ai/dist/utils/diagnostics.js
function formatThrownValue(value2) {
  if (value2 instanceof Error)
    return value2.message || value2.name;
  if (typeof value2 === "string")
    return value2;
  return String(value2);
}

// node_modules/@earendil-works/pi-ai/dist/utils/models-error.js
var ModelsError = class extends Error {
  code;
  constructor(code, message, options) {
    super(withCauseDetail(message, options?.cause), options);
    this.name = "ModelsError";
    this.code = code;
  }
};
function withCauseDetail(message, cause) {
  if (cause === void 0 || cause === null)
    return message;
  const detail = formatThrownValue(cause).trim();
  if (!detail || message.includes(detail))
    return message;
  return `${message}: ${detail}`;
}

// node_modules/@earendil-works/pi-ai/dist/auth/resolve.js
function resolveProviderAuth(provider2, credentials, authContext, overrides) {
  const signal = operationSignal(overrides?.signal);
  return raceWithAbortSignal(resolveProviderAuthWithSignal(provider2, credentials, authContext, overrides, signal), signal);
}
async function resolveProviderAuthWithSignal(provider2, credentials, authContext, overrides, signal) {
  signal.throwIfAborted();
  const requestAuthContext = overrides?.env ? overlayEnvAuthContext(authContext, overrides.env) : authContext;
  if (overrides?.apiKey !== void 0 && provider2.auth.apiKey) {
    return resolveApiKey(requestAuthContext, provider2.auth.apiKey, provider2.id, {
      type: "api_key",
      key: overrides.apiKey,
      env: overrides.env
    }, signal);
  }
  const stored = await readCredential(credentials, provider2.id, signal);
  if (stored) {
    if (stored.type === "oauth" && provider2.auth.oauth) {
      return resolveStoredOAuth(credentials, provider2.id, provider2.auth.oauth, stored, signal, overrides?.minOAuthValidityMs);
    }
    if (stored.type === "api_key" && provider2.auth.apiKey) {
      const credential = overrides?.env ? { ...stored, env: { ...stored.env, ...overrides.env } } : stored;
      return resolveApiKey(requestAuthContext, provider2.auth.apiKey, provider2.id, credential, signal);
    }
    return void 0;
  }
  return provider2.auth.apiKey ? resolveApiKey(requestAuthContext, provider2.auth.apiKey, provider2.id, void 0, signal) : void 0;
}
function overlayEnvAuthContext(base, env) {
  return {
    env: async (name) => env[name] || await base.env(name),
    fileExists: (path) => base.fileExists(path)
  };
}
var DEFAULT_OAUTH_MINIMUM_VALIDITY_MS = 5 * 60 * 1e3;
var DEFAULT_OAUTH_REFRESH_TIMEOUT_MS = 15e3;
async function refreshStoredOAuthCredential(credentials, providerId, oauth, needsRefresh, signal) {
  let post;
  const lockWait = new AbortController();
  const cancelLockWait = () => lockWait.abort(signal.reason);
  signal.addEventListener("abort", cancelLockWait, { once: true });
  if (signal.aborted)
    cancelLockWait();
  try {
    post = await credentials.modify(providerId, async (current) => {
      signal.removeEventListener("abort", cancelLockWait);
      signal.throwIfAborted();
      if (current?.type !== "oauth")
        return void 0;
      if (!needsRefresh(current))
        return void 0;
      try {
        return await oauth.refresh(current, AbortSignal.timeout(DEFAULT_OAUTH_REFRESH_TIMEOUT_MS));
      } catch (error) {
        throw new ModelsError("oauth", `OAuth refresh failed for ${providerId}`, { cause: error });
      }
    }, { signal: lockWait.signal });
  } catch (error) {
    if (error instanceof ModelsError)
      throw error;
    signal.throwIfAborted();
    throw new ModelsError("auth", `Credential store modify failed for ${providerId}`, { cause: error });
  } finally {
    signal.removeEventListener("abort", cancelLockWait);
  }
  return post?.type === "oauth" ? post : void 0;
}
async function resolveStoredOAuth(credentials, providerId, oauth, stored, signal, minOAuthValidityMs) {
  const minimumValidityMs = Math.max(DEFAULT_OAUTH_MINIMUM_VALIDITY_MS, minOAuthValidityMs ?? 0);
  const expiresSoon = (credential2) => Date.now() + minimumValidityMs >= credential2.expires;
  let credential = stored;
  if (expiresSoon(credential)) {
    const post = await refreshStoredOAuthCredential(credentials, providerId, oauth, expiresSoon, signal);
    if (!post)
      return void 0;
    credential = post;
    if (minOAuthValidityMs !== void 0 && expiresSoon(credential)) {
      throw new ModelsError("oauth", `OAuth refresh returned a token that expires too soon for ${providerId}`);
    }
  }
  try {
    return { auth: await oauth.toAuth(credential), source: "OAuth" };
  } catch (error) {
    throw new ModelsError("oauth", `OAuth auth derivation failed for ${providerId}`, { cause: error });
  }
}
async function resolveApiKey(authContext, apiKey, providerId, credential, signal) {
  try {
    return await apiKey.resolve({ ctx: authContext, credential, signal });
  } catch (error) {
    throw new ModelsError("auth", `API key auth failed for provider ${providerId}`, { cause: error });
  }
}
async function readCredential(credentials, providerId, signal) {
  try {
    return await credentials.read(providerId, { signal });
  } catch (error) {
    throw new ModelsError("auth", `Credential store read failed for ${providerId}`, { cause: error });
  }
}

// node_modules/@earendil-works/pi-ai/dist/models-store.js
var InMemoryModelsStore = class {
  entries = /* @__PURE__ */ new Map();
  async read(providerId, options) {
    options?.signal?.throwIfAborted();
    const entry2 = this.entries.get(providerId);
    return entry2 ? structuredClone(entry2) : void 0;
  }
  async write(providerId, entry2, options) {
    options?.signal?.throwIfAborted();
    this.entries.set(providerId, structuredClone(entry2));
  }
  async delete(providerId, options) {
    options?.signal?.throwIfAborted();
    this.entries.delete(providerId);
  }
};

// node_modules/@earendil-works/pi-ai/dist/telemetry.js
var provider = { type: "string", description: "Provider identifier.", required: true };
var model = { type: "string", description: "Requested model identifier.", required: true };
var stop = {
  type: "string",
  description: "Normalized stop reason.",
  values: ["pending", "stop", "length", "toolUse", "error", "aborted", "deferred"]
};
var request = {
  description: "One logical model request, including authentication and provider setup.",
  parents: { kind: "any" },
  startAttributes: {
    provider,
    api: { type: "string", description: "API identifier.", required: true },
    model,
    reasoning: { type: "string", description: "Scalar requested reasoning level.", required: false }
  },
  endAttributes: {
    stop,
    "usage.input": { type: "number", description: "Uncached input tokens." },
    "usage.output": { type: "number", description: "Output tokens." },
    "usage.cache_read": { type: "number", description: "Cache-read tokens." },
    "usage.cache_write": { type: "number", description: "Cache-write tokens." },
    "cost.total": { type: "number", description: "Total request cost in USD." },
    "response.id": { type: "string", description: "Provider response identifier.", cardinality: "high" }
  },
  events: {
    "pi.ai.first_chunk": { description: "First normalized stream event delivered.", attributes: {} },
    "pi.ai.block": {
      description: "A completed content block; content is never recorded.",
      attributes: {
        type: {
          type: "string",
          description: "Block kind.",
          values: ["text", "thinking", "tool_call"],
          required: true
        },
        index: { type: "number", description: "Content block index.", required: true },
        chars: { type: "number", description: "UTF-16 character count.", required: true },
        tool: { type: "string", description: "Tool name, for tool-call blocks only.", required: false }
      }
    }
  },
  status: {
    default: "ok",
    errorWhen: "Stop reason is error: provider_error with at most 500 error-message characters. Aborted stays ok."
  }
};
var AI_TELEMETRY_SCHEMA = defineTelemetrySchema({
  version: 1,
  spans: {
    "pi.ai.request": request,
    "pi.ai.poll": { ...request, description: "One deferred-response poll, not the deferred request's lifetime." }
  },
  metrics: {
    "pi.ai.request.duration": {
      kind: "histogram",
      description: "Logical request or poll duration.",
      unit: "ms",
      attributes: { provider, model, stop: { ...stop, required: true } }
    },
    "pi.ai.first_chunk.duration": {
      kind: "histogram",
      description: "Time to the first normalized stream event.",
      unit: "ms",
      attributes: { provider, model }
    },
    "pi.ai.tokens": {
      kind: "counter",
      description: "Reported model token usage; pending and deferred polls are excluded.",
      unit: "token",
      attributes: {
        provider,
        model,
        kind: {
          type: "string",
          description: "Token usage category.",
          values: ["input", "output", "cache_read", "cache_write"],
          required: true
        }
      }
    },
    "pi.ai.cost": {
      kind: "counter",
      description: "Reported model cost; pending and deferred polls are excluded.",
      unit: "USD",
      attributes: { provider, model }
    }
  }
});
function createInstruments(adapter) {
  const metrics = createTypedMetrics(adapter, [AI_TELEMETRY_SCHEMA]);
  return {
    requestDuration: metrics.histogram("pi.ai.request.duration"),
    firstChunkDuration: metrics.histogram("pi.ai.first_chunk.duration"),
    tokens: metrics.counter("pi.ai.tokens"),
    cost: metrics.counter("pi.ai.cost")
  };
}
var instrumentCache = /* @__PURE__ */ new WeakMap();
function observeModelRequest(requestedModel, options, poll) {
  const started = performance.now();
  const attributes = { provider: requestedModel.provider, model: requestedModel.id };
  const adapter = options?.telemetry?.metrics ?? NOOP_TELEMETRY_METRICS;
  let instruments = instrumentCache.get(adapter);
  if (!instruments) {
    instruments = createInstruments(adapter);
    instrumentCache.set(adapter, instruments);
  }
  const { requestDuration, firstChunkDuration, tokens, cost } = instruments;
  let span;
  let finish;
  let first = true;
  const toolChars = /* @__PURE__ */ new Map();
  const finished = new Promise((resolve2) => {
    finish = resolve2;
  });
  const run2 = (activeSpan) => {
    span = activeSpan;
    return finished;
  };
  const startAttributes = {
    ...attributes,
    api: requestedModel.api,
    ...typeof options?.reasoning === "string" ? { reasoning: options.reasoning } : {}
  };
  const start = createTypedSpanStarter(options?.telemetry ?? NOOP_TELEMETRY_CONTEXT, [AI_TELEMETRY_SCHEMA]);
  if (poll)
    void start("pi.ai.poll", startAttributes, run2);
  else
    void start("pi.ai.request", startAttributes, run2);
  return {
    onEvent(event) {
      if (first) {
        first = false;
        span.addEvent("pi.ai.first_chunk");
        firstChunkDuration.record(performance.now() - started, attributes, span);
      }
      if (event.type === "toolcall_delta") {
        toolChars.set(event.contentIndex, (toolChars.get(event.contentIndex) ?? 0) + event.delta.length);
      } else if (event.type === "text_end" || event.type === "thinking_end") {
        span.addEvent("pi.ai.block", {
          type: event.type === "text_end" ? "text" : "thinking",
          index: event.contentIndex,
          chars: event.content.length
        });
      } else if (event.type === "toolcall_end") {
        const chars = toolChars.get(event.contentIndex) ?? 0;
        toolChars.delete(event.contentIndex);
        span.addEvent("pi.ai.block", {
          type: "tool_call",
          index: event.contentIndex,
          chars,
          tool: event.toolCall.name
        });
      }
    },
    onResult(message) {
      if (message) {
        span.setAttributes({
          stop: message.stopReason,
          "usage.input": message.usage.input,
          "usage.output": message.usage.output,
          "usage.cache_read": message.usage.cacheRead,
          "usage.cache_write": message.usage.cacheWrite,
          "cost.total": message.usage.cost.total,
          "response.id": message.responseId
        });
        if (message.stopReason === "error") {
          span.setStatus({
            status: "error",
            error: { name: "provider_error", message: ownedSlice2(message.errorMessage ?? "", 0, 500) }
          });
        }
        requestDuration.record(performance.now() - started, { ...attributes, stop: message.stopReason }, span);
        if (!poll || message.stopReason !== "pending" && message.stopReason !== "deferred") {
          tokens.add(message.usage.input, { ...attributes, kind: "input" });
          tokens.add(message.usage.output, { ...attributes, kind: "output" });
          tokens.add(message.usage.cacheRead, { ...attributes, kind: "cache_read" });
          tokens.add(message.usage.cacheWrite, { ...attributes, kind: "cache_write" });
          cost.add(message.usage.cost.total, attributes);
        }
      }
      finish();
    }
  };
}

// node_modules/@earendil-works/pi-ai/dist/utils/model-operations.js
function getModelType(model2) {
  return model2.type ?? "chat";
}
function isModelType(model2, type) {
  return getModelType(model2) === type;
}
function assertChatModel(model2) {
  if (!isModelType(model2, "chat")) {
    throw new ModelsError("provider", `Model ${model2.provider}/${model2.id} is not a chat model`);
  }
}
function assertImageModel(model2) {
  if (!isModelType(model2, "image")) {
    throw new ModelsError("provider", `Model ${model2.provider}/${model2.id} is not an image model`);
  }
}
function assertClassifierModel(model2) {
  if (!isModelType(model2, "classifier")) {
    throw new ModelsError("provider", `Model ${model2.provider}/${model2.id} is not a classifier model`);
  }
}
function assertClassifierInputSupported(model2, context) {
  if (context.images?.length && !model2.input.includes("image")) {
    throw new ModelsError("provider", `Model ${model2.provider}/${model2.id} does not accept image input`);
  }
}
function imageErrorResult(model2, error, aborted = false) {
  return {
    api: model2.api,
    provider: model2.provider,
    model: model2.id,
    output: [],
    stopReason: aborted ? "aborted" : "error",
    errorMessage: error instanceof Error ? error.message : String(error),
    timestamp: Date.now()
  };
}
function classifierErrorResult(model2, error, aborted = false) {
  return {
    api: model2.api,
    provider: model2.provider,
    model: model2.id,
    answers: {},
    stopReason: aborted ? "aborted" : "error",
    errorMessage: error instanceof Error ? error.message : String(error),
    timestamp: Date.now()
  };
}

// node_modules/@earendil-works/pi-ai/dist/models.js
var KNOWN_MODEL_TYPES = { chat: true, image: true, classifier: true };
function hasKnownModelType(model2) {
  return Object.hasOwn(KNOWN_MODEL_TYPES, getModelType(model2));
}
function withKnownModelTypes(entry2) {
  return { ...entry2, models: entry2.models.filter(hasKnownModelType) };
}
function mergeHeaders(base, override) {
  if (!base && !override)
    return void 0;
  const merged = { ...base };
  for (const [name, value2] of Object.entries(override ?? {})) {
    const lowerName = name.toLowerCase();
    for (const existingName of Object.keys(merged)) {
      if (existingName.toLowerCase() === lowerName)
        delete merged[existingName];
    }
    merged[name] = value2;
  }
  return merged;
}
var ModelsImpl = class {
  providers = /* @__PURE__ */ new Map();
  credentials;
  modelsStore;
  authContext;
  identity;
  refreshGenerations = /* @__PURE__ */ new Map();
  refreshControllers = /* @__PURE__ */ new Map();
  publicationChains = /* @__PURE__ */ new Map();
  constructor(options) {
    this.credentials = options?.credentials ?? new InMemoryCredentialStore();
    this.modelsStore = options?.modelsStore ?? new InMemoryModelsStore();
    this.authContext = options?.authContext ?? defaultProviderAuthContext();
    this.identity = options?.identity;
  }
  setProvider(provider2) {
    this.supersedeProviderRefresh(provider2.id);
    this.providers.set(provider2.id, provider2);
  }
  deleteProvider(id) {
    this.supersedeProviderRefresh(id);
    this.providers.delete(id);
  }
  clearProviders() {
    for (const id of /* @__PURE__ */ new Set([...this.providers.keys(), ...this.refreshControllers.keys()])) {
      this.supersedeProviderRefresh(id);
    }
    this.providers.clear();
  }
  getProviders() {
    return Array.from(this.providers.values());
  }
  getProvider(id) {
    return this.providers.get(id);
  }
  getModels(provider2) {
    if (provider2 !== void 0) {
      const entry2 = this.providers.get(provider2);
      if (!entry2)
        return [];
      try {
        return entry2.getModels();
      } catch {
        return [];
      }
    }
    const models = [];
    for (const entry2 of this.providers.values()) {
      try {
        models.push(...entry2.getModels());
      } catch {
      }
    }
    return models;
  }
  getAllModels(provider2) {
    if (provider2 !== void 0) {
      const entry2 = this.providers.get(provider2);
      if (!entry2)
        return [];
      try {
        return entry2.getAllModels?.() ?? entry2.getModels();
      } catch {
        return [];
      }
    }
    const models = [];
    for (const entry2 of this.providers.values()) {
      try {
        models.push(...entry2.getAllModels?.() ?? entry2.getModels());
      } catch {
      }
    }
    return models;
  }
  getModelsOfType(type, provider2) {
    return this.getAllModels(provider2).filter((model2) => isModelType(model2, type));
  }
  getModel(provider2, id) {
    return this.getModels(provider2).find((model2) => model2.id === id);
  }
  getModelOfType(type, provider2, id) {
    return this.getModelsOfType(type, provider2).find((model2) => model2.id === id);
  }
  supersedeProviderRefresh(providerId) {
    const generation = (this.refreshGenerations.get(providerId) ?? 0) + 1;
    this.refreshGenerations.set(providerId, generation);
    const previous = this.refreshControllers.get(providerId);
    if (previous) {
      this.refreshControllers.delete(providerId);
      previous.abort();
    }
    return generation;
  }
  beginProviderRefresh(providerId) {
    const generation = this.supersedeProviderRefresh(providerId);
    const controller = new AbortController();
    this.refreshControllers.set(providerId, controller);
    return { generation, controller };
  }
  publishProviderModels(providerId, generation, signal, publication) {
    const previous = this.publicationChains.get(providerId) ?? Promise.resolve();
    const queued = (async () => {
      await previous.catch(() => {
      });
      if (signal.aborted || this.refreshGenerations.get(providerId) !== generation)
        return false;
      if (publication.persist === null) {
        await this.modelsStore.delete(providerId, { signal });
      } else if (publication.persist !== void 0) {
        await this.modelsStore.write(providerId, structuredClone(publication.persist), { signal });
      }
      if (signal.aborted || this.refreshGenerations.get(providerId) !== generation)
        return false;
      publication.update?.();
      return true;
    })();
    const tail = queued.catch(() => {
    });
    this.publicationChains.set(providerId, tail);
    void tail.then(() => {
      if (this.publicationChains.get(providerId) === tail)
        this.publicationChains.delete(providerId);
    });
    return raceWithAbortSignal(queued, signal);
  }
  async runProviderRefreshPhase(provider2, credential, allowNetwork, force, generation, signal) {
    const stored = await this.modelsStore.read(provider2.id, { signal });
    await provider2.refreshModels({
      credential,
      stored: stored ? withKnownModelTypes(structuredClone(stored)) : void 0,
      publish: (publication) => this.publishProviderModels(provider2.id, generation, signal, publication),
      allowNetwork,
      force: allowNetwork ? force : void 0,
      signal,
      baseUrl: provider2.baseUrl
    });
  }
  async refresh(options = {}) {
    const allowNetwork = options.allowNetwork ?? true;
    const callerSignal = operationSignal(options.signal);
    const errors = /* @__PURE__ */ new Map();
    if (callerSignal.aborted)
      return { aborted: true, errors };
    const selected = options.providers ? new Set(options.providers) : void 0;
    const refreshable = Array.from(this.providers.values()).filter((provider2) => provider2.refreshModels !== void 0 && (!selected || selected.has(provider2.id)));
    const refresh = Promise.all(refreshable.map(async (provider2) => {
      const { generation, controller } = this.beginProviderRefresh(provider2.id);
      const signal = AbortSignal.any([callerSignal, controller.signal]);
      const operation = (async () => {
        let storedCredential;
        let credentialError;
        try {
          storedCredential = await this.readCredential(provider2.id, signal);
        } catch (error) {
          credentialError = error;
        }
        await this.runProviderRefreshPhase(provider2, storedCredential, false, void 0, generation, signal);
        if (credentialError !== void 0)
          throw credentialError;
        if (!allowNetwork || signal.aborted)
          return;
        const network = await this.resolveNetworkRefresh(provider2, storedCredential, signal);
        if (!network)
          return;
        await this.runProviderRefreshPhase(provider2, network.credential, true, options.force, generation, signal);
      })();
      try {
        await raceWithAbortSignal(operation, signal);
      } catch (error) {
        if (!signal.aborted) {
          errors.set(provider2.id, error instanceof Error ? error : new ModelsError("model_source", `Model refresh failed for ${provider2.id}`, { cause: error }));
        }
      } finally {
        if (this.refreshControllers.get(provider2.id) === controller) {
          this.refreshControllers.delete(provider2.id);
        }
      }
    }));
    try {
      await raceWithAbortSignal(refresh, callerSignal);
    } catch (error) {
      if (!callerSignal.aborted)
        throw error;
    }
    return { aborted: callerSignal.aborted, errors: new Map(errors) };
  }
  /** The credential for the network refresh phase, or undefined when the provider is not configured. */
  async resolveNetworkRefresh(provider2, stored, signal) {
    if (provider2.refreshModelsAuth === "configured") {
      return await this.checkProviderAuth(provider2, stored, signal) ? {} : void 0;
    }
    const credential = await this.resolveRefreshCredential(provider2, stored, signal);
    return credential ? { credential } : void 0;
  }
  async resolveRefreshCredential(provider2, stored, signal) {
    if (stored?.type === "oauth") {
      const oauth = provider2.auth.oauth;
      if (!oauth)
        return void 0;
      if (Date.now() < stored.expires)
        return stored;
      if (signal.aborted)
        return void 0;
      return refreshStoredOAuthCredential(this.credentials, provider2.id, oauth, (current) => Date.now() >= current.expires, signal);
    }
    const apiKey = provider2.auth.apiKey;
    if (!apiKey)
      return void 0;
    const credential = stored?.type === "api_key" ? stored : void 0;
    const result = await apiKey.resolve({ ctx: this.authContext, credential, signal });
    if (!result)
      return void 0;
    return { type: "api_key", key: result.auth.apiKey, env: result.env };
  }
  async readCredential(providerId, signal) {
    try {
      return await this.credentials.read(providerId, { signal });
    } catch (error) {
      throw new ModelsError("auth", `Credential store read failed for ${providerId}`, { cause: error });
    }
  }
  async checkProviderAuth(provider2, credential, signal) {
    if (credential?.type === "oauth") {
      return provider2.auth.oauth ? { source: "OAuth", type: "oauth" } : void 0;
    }
    const apiKey = provider2.auth.apiKey;
    if (!apiKey)
      return void 0;
    if (apiKey.check) {
      try {
        return await apiKey.check({
          ctx: this.authContext,
          credential: credential?.type === "api_key" ? credential : void 0,
          signal
        });
      } catch (error) {
        throw new ModelsError("auth", `API key auth check failed for provider ${provider2.id}`, { cause: error });
      }
    }
    const resolution = await resolveProviderAuth(provider2, this.credentials, this.authContext, { signal });
    return resolution ? { source: resolution.source, type: "api_key" } : void 0;
  }
  checkAuth(providerId, options) {
    const signal = operationSignal(options?.signal);
    const check2 = (async () => {
      signal.throwIfAborted();
      const provider2 = this.providers.get(providerId);
      if (!provider2)
        return void 0;
      return this.checkProviderAuth(provider2, await this.readCredential(providerId, signal), signal);
    })();
    return raceWithAbortSignal(check2, signal);
  }
  async getAuthenticatedProviders(providerId, signal) {
    signal.throwIfAborted();
    const providers = providerId ? [this.providers.get(providerId)].filter((entry2) => entry2 !== void 0) : this.getProviders();
    const checks = await Promise.all(providers.map(async (provider2) => {
      const credential = await this.readCredential(provider2.id, signal);
      return { provider: provider2, credential, auth: await this.checkProviderAuth(provider2, credential, signal) };
    }));
    return checks.filter((entry2) => entry2.auth !== void 0);
  }
  getAvailable(providerId, options) {
    const signal = operationSignal(options?.signal);
    const available = (async () => {
      const providers = await this.getAuthenticatedProviders(providerId, signal);
      return providers.flatMap(({ provider: provider2, credential }) => {
        const models = provider2.getModels();
        return provider2.filterModels?.(models, credential) ?? models;
      });
    })();
    return raceWithAbortSignal(available, signal);
  }
  async getAvailableOfType(type, providerId, options) {
    return (await this.getAllAvailable(providerId, options)).filter((model2) => isModelType(model2, type));
  }
  getAllAvailable(providerId, options) {
    const signal = operationSignal(options?.signal);
    const available = (async () => {
      const providers = await this.getAuthenticatedProviders(providerId, signal);
      return providers.flatMap(({ provider: provider2, credential }) => {
        const models = provider2.getAllModels?.() ?? provider2.getModels();
        if (provider2.filterAllModels)
          return provider2.filterAllModels(models, credential);
        if (!provider2.filterModels)
          return models;
        const availableChatIds = new Set(provider2.filterModels(provider2.getModels(), credential).map((model2) => model2.id));
        return models.filter((model2) => !isModelType(model2, "chat") || availableChatIds.has(model2.id));
      });
    })();
    return raceWithAbortSignal(available, signal);
  }
  async getAuth(providerOrModel, overrides) {
    const signal = operationSignal(overrides?.signal);
    const providerId = typeof providerOrModel === "string" ? providerOrModel : providerOrModel.provider;
    const provider2 = this.providers.get(providerId);
    if (!provider2)
      return void 0;
    const result = await resolveProviderAuth(provider2, this.credentials, this.authContext, { ...overrides, signal });
    if (!result || typeof providerOrModel === "string" || !providerOrModel.headers)
      return result;
    return {
      ...result,
      auth: {
        ...result.auth,
        headers: mergeHeaders(result.auth.headers, providerOrModel.headers)
      }
    };
  }
  async login(providerId, type, interaction, options) {
    const signal = operationSignal(interaction.signal);
    signal.throwIfAborted();
    const provider2 = this.providers.get(providerId);
    if (!provider2)
      throw new ModelsError("provider", `Unknown provider: ${providerId}`);
    const method = type === "oauth" ? provider2.auth.oauth : provider2.auth.apiKey;
    if (!method?.login) {
      throw new ModelsError("auth", `${provider2.name} does not support ${type} login`);
    }
    const loginOperation = method.login({ ...interaction, signal }, options);
    const credential = await raceWithAbortSignal(loginOperation, signal);
    let mutationStarted = false;
    let markMutationStarted;
    const started = new Promise((resolve2) => {
      markMutationStarted = resolve2;
    });
    const mutation = this.credentials.modify(providerId, async () => {
      mutationStarted = true;
      markMutationStarted?.();
      return credential;
    }, { signal });
    void mutation.catch(() => {
    });
    try {
      await new Promise((resolve2, reject2) => {
        const onAbort = () => {
          if (!mutationStarted)
            reject2(signal.reason);
        };
        signal.addEventListener("abort", onAbort, { once: true });
        void Promise.race([started, mutation]).then(() => {
          signal.removeEventListener("abort", onAbort);
          resolve2();
        }, (error) => {
          signal.removeEventListener("abort", onAbort);
          reject2(error);
        });
        if (signal.aborted)
          onAbort();
      });
      await mutation;
    } catch (error) {
      signal.throwIfAborted();
      throw new ModelsError("auth", `Credential store modify failed for ${providerId}`, { cause: error });
    }
    return credential;
  }
  async logout(providerId, options) {
    const signal = operationSignal(options?.signal);
    signal.throwIfAborted();
    try {
      await this.credentials.delete(providerId, { signal });
    } catch (error) {
      signal.throwIfAborted();
      throw new ModelsError("auth", `Credential store delete failed for ${providerId}`, { cause: error });
    }
  }
  requireProvider(model2) {
    const provider2 = this.providers.get(model2.provider);
    if (!provider2) {
      throw new ModelsError("provider", `Unknown provider: ${model2.provider}`);
    }
    return provider2;
  }
  requireChatProvider(model2) {
    assertChatModel(model2);
    return this.requireProvider(model2);
  }
  async applyAuth(model2, options) {
    this.requireProvider(model2);
    const resolution = await this.getAuth(model2, {
      apiKey: options?.apiKey,
      env: options?.env,
      signal: options?.signal
    });
    if (!resolution) {
      throw new ModelsError("auth", `Provider is not configured: ${model2.provider}`);
    }
    const auth = resolution.auth;
    const apiKey = options?.apiKey ?? auth.apiKey;
    const requestModel = auth.baseUrl ? { ...model2, baseUrl: auth.baseUrl } : model2;
    const sessionId = options && "sessionId" in options && typeof options.sessionId === "string" ? options.sessionId : void 0;
    let headers = mergeHeaders(mergeHeaders(getOpenCodeSessionHeaders(requestModel, sessionId), auth.headers), options?.headers);
    if (options?.transformHeaders)
      headers = await options.transformHeaders(headers ?? {});
    const env = resolution.env || options?.env ? { ...resolution.env ?? {}, ...options?.env ?? {} } : void 0;
    const identity = mergeClientIdentity(this.identity, options?.identity);
    const { transformHeaders: _transformHeaders, ...providerOptions } = options ?? {};
    const requestOptions = {
      ...providerOptions,
      apiKey,
      headers,
      env,
      ...identity === void 0 ? {} : { identity }
    };
    return { requestModel, requestOptions };
  }
  stream(model2, context, options) {
    const transcript = normalizeContext(context);
    return lazyStream(model2, async () => {
      const provider2 = this.requireChatProvider(model2);
      const { requestModel, requestOptions } = await this.applyAuth(model2, options);
      return provider2.stream(requestModel, transcript, requestOptions);
    }, observeModelRequest(model2, options, false), options?.signal);
  }
  async complete(model2, context, options) {
    return this.stream(model2, context, options).result();
  }
  streamSimple(model2, context, options) {
    const transcript = normalizeContext(context);
    return lazyStream(model2, async () => {
      const provider2 = this.requireChatProvider(model2);
      const { requestModel, requestOptions } = await this.applyAuth(model2, options);
      return provider2.streamSimple(requestModel, transcript, requestOptions);
    }, observeModelRequest(model2, options, false), options?.signal);
  }
  async completeSimple(model2, context, options) {
    return this.streamSimple(model2, context, options).result();
  }
  streamDeferred(model2, handle, options) {
    return lazyStream(model2, async () => {
      const provider2 = this.requireChatProvider(model2);
      if (!provider2.fetchDeferred) {
        throw new ModelsError("provider", `Provider ${model2.provider} does not support deferred responses`);
      }
      const { requestModel, requestOptions } = await this.applyAuth(model2, options);
      return provider2.fetchDeferred(requestModel, handle, requestOptions);
    }, observeModelRequest(model2, options, true), options?.signal);
  }
  async fetchDeferred(model2, handle, options) {
    return this.streamDeferred(model2, handle, options).result();
  }
  async cancelDeferred(model2, handle, options) {
    const provider2 = this.requireChatProvider(model2);
    if (!provider2.cancelDeferred) {
      throw new ModelsError("provider", `Provider ${model2.provider} does not support deferred responses`);
    }
    const { requestModel, requestOptions } = await this.applyAuth(model2, options);
    await provider2.cancelDeferred(requestModel, handle, requestOptions);
  }
  async generateImages(model2, context, options) {
    try {
      assertImageModel(model2);
      const provider2 = this.requireProvider(model2);
      if (!provider2.generateImages) {
        throw new ModelsError("provider", `Provider ${model2.provider} does not support image generation`);
      }
      const { requestModel, requestOptions } = await this.applyAuth(model2, options);
      return await provider2.generateImages(requestModel, context, requestOptions);
    } catch (error) {
      return imageErrorResult(model2, error, options?.signal?.aborted);
    }
  }
  async classify(model2, context, options) {
    try {
      assertClassifierModel(model2);
      assertClassifierInputSupported(model2, context);
      const provider2 = this.requireProvider(model2);
      if (!provider2.classify) {
        throw new ModelsError("provider", `Provider ${model2.provider} does not support classification`);
      }
      const { requestModel, requestOptions } = await this.applyAuth(model2, options);
      return await provider2.classify(requestModel, context, requestOptions);
    } catch (error) {
      return classifierErrorResult(model2, error, options?.signal?.aborted);
    }
  }
};
function createModels(options) {
  return new ModelsImpl(options);
}
export {
  AssistantEntry,
  BACKGROUND_CONTEXT,
  GenerationTask,
  Harness,
  MemoryStorage,
  createAssistantMessageEventStream,
  createModels,
  createRegistry,
  defineExtension,
  defineTool,
  getCurrentSystemMessage,
  hook,
  normalizeContext,
  openNodeSqliteStorage,
  withAbortSignal,
  withCancel
};
