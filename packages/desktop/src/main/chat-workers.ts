import { fileURLToPath } from 'node:url';
import type { UtilityProcess, WebContents } from 'electron';
import type {
  ChatCommand, ChatCommands, ChatUpdate, ChatWorkerKind, ChatWorkerReply, ChatWorkerRequest,
  DesktopChatEvent, ScopedChatRequest,
} from '../shared/chat.js';

const workerEntry = fileURLToPath(new URL('../worker/chat-worker.js', import.meta.url));

interface PendingRequest {
  resolve(result: unknown): void;
  reject(error: Error): void;
}

interface Selection {
  vaultRoot: string;
  workers: Partial<Record<ChatWorkerKind, UtilityProcess>>;
  requests: Map<number, PendingRequest>;
  incognitoOwners: Map<string, WebContents>;
  discardedIncognito: Set<string>;
}

function closeWorker(worker: UtilityProcess): Promise<void> {
  return new Promise((resolve) => {
    const kill = setTimeout(() => { worker.kill(); }, 1_500);
    worker.once('exit', () => {
      clearTimeout(kill);
      resolve();
    });
    try { worker.postMessage({ type: 'close' }); } catch { worker.kill(); }
  });
}

/** Binds both workers to a root for their full process lifetime. */
export class DesktopChatWorkers {
  private selected?: Selection;
  private transition = Promise.resolve();
  private generation = 0;
  private sequence = 0;
  private requestId = 0;
  private readonly windowEpochs = new WeakMap<WebContents, number>();

  constructor(
    private readonly utilityProcess: typeof import('electron').utilityProcess,
    private readonly launchEnv: NodeJS.ProcessEnv,
    private readonly onEvent: (event: DesktopChatEvent, owner?: WebContents) => void,
  ) {}

  select(vaultRoot?: string): Promise<void> {
    const previous = this.selected;
    if (previous?.vaultRoot === vaultRoot) {
      if (vaultRoot) this.wakeArchive(vaultRoot);
      return this.transition;
    }
    const next: Selection | undefined = vaultRoot
      ? { vaultRoot, workers: {}, requests: new Map(), incognitoOwners: new Map(), discardedIncognito: new Set() }
      : undefined;
    this.selected = next;
    this.generation += 1;
    if (previous) this.rejectRequests(previous, '资料库已切换');
    this.transition = this.transition.catch(() => {}).then(async () => {
      if (previous) await Promise.all(Object.values(previous.workers).map(closeWorker));
      if (next && this.selected === next) {
        this.connectWorker(next, 'chat');
        this.connectWorker(next, 'archive');
      }
    });
    return this.transition;
  }

  requireVault(vaultRoot: string): void {
    if (!vaultRoot || this.selected?.vaultRoot !== vaultRoot) throw new Error('资料库已切换');
  }

  wakeArchive(vaultRoot: string): void {
    if (this.selected?.vaultRoot !== vaultRoot) return;
    try { this.selected.workers.archive?.postMessage({ type: 'wake' }); } catch { /* archive is restarting */ }
  }

  forgetWindow(owner: WebContents): void {
    this.windowEpochs.set(owner, (this.windowEpochs.get(owner) ?? 0) + 1);
    const selection = this.selected;
    if (!selection) return;
    for (const [conversationId, current] of selection.incognitoOwners) {
      if (current === owner) this.discardIncognito(selection, conversationId);
    }
  }

  async request<K extends ChatCommand>(
    owner: WebContents,
    action: K,
    { vaultRoot, input }: ScopedChatRequest<K>,
  ): Promise<ChatCommands[K]['result']> {
    this.requireVault(vaultRoot);
    const selection = this.selected!;
    const windowEpoch = this.windowEpochs.get(owner);
    await this.transition;
    if (this.selected !== selection) throw new Error('资料库已切换');
    if (owner.isDestroyed() || this.windowEpochs.get(owner) !== windowEpoch) throw new Error('对话窗口已重载');

    if (action === 'discardIncognito') {
      const conversationId = (input as ChatCommands['discardIncognito']['input']).conversationId.trim();
      if (selection.incognitoOwners.get(conversationId) === owner) this.discardIncognito(selection, conversationId);
      return undefined as ChatCommands[K]['result'];
    }
    if (input && 'incognito' in input && input.incognito) {
      const conversationId = input.conversationId.trim();
      if (selection.discardedIncognito.has(conversationId)) throw new Error('这次无痕对话已结束');
      const current = selection.incognitoOwners.get(conversationId);
      if (current && current !== owner) throw new Error('无痕对话属于另一个窗口');
      selection.incognitoOwners.set(conversationId, owner);
    }
    const child = this.startWorker(selection, 'chat');
    const id = ++this.requestId;
    const message = { type: 'request', id, action, input } as ChatWorkerRequest;
    const result = await new Promise<unknown>((resolve, reject) => {
      selection.requests.set(id, { resolve, reject });
      try {
        child.postMessage(message);
      } catch (error) {
        selection.requests.delete(id);
        reject(error);
      }
    });
    if (action === 'retryExtraction') this.wakeArchive(vaultRoot);
    return result as ChatCommands[K]['result'];
  }

  private discardIncognito(selection: Selection, conversationId: string): void {
    selection.incognitoOwners.delete(conversationId);
    selection.discardedIncognito.add(conversationId);
    try {
      selection.workers.chat?.postMessage({
        type: 'request', id: ++this.requestId, action: 'discardIncognito', input: { conversationId },
      } satisfies ChatWorkerRequest);
    } catch { /* a dead worker has already lost its private state */ }
  }

  private rejectRequests(selection: Selection, message: string): void {
    for (const pending of selection.requests.values()) pending.reject(new Error(message));
    selection.requests.clear();
  }

  private connectWorker(selection: Selection, kind: ChatWorkerKind): void {
    if (this.selected !== selection) return;
    try { this.startWorker(selection, kind); }
    catch { setTimeout(() => this.connectWorker(selection, kind), 1_500).unref(); }
  }

  private startWorker(selection: Selection, kind: ChatWorkerKind): UtilityProcess {
    const running = selection.workers[kind];
    if (running) return running;
    const child = this.utilityProcess.fork(workerEntry, [], { serviceName: `zhiwo-${kind}`, env: this.launchEnv });
    selection.workers[kind] = child;
    child.on('message', (message: ChatWorkerReply) => {
      if (this.selected !== selection || selection.workers[kind] !== child) return;
      if (message.type === 'ready') {
        this.emit(selection, { type: kind === 'chat' ? 'chat.reconnected' : 'archive.reconnected' });
      } else if (message.type === 'event') {
        this.emit(selection, message.event);
        if ('turn' in message.event && message.event.turn.extraction === 'pending') this.wakeArchive(selection.vaultRoot);
      } else if (message.type === 'response' && kind === 'chat') {
        const pending = selection.requests.get(message.id);
        if (!pending) return;
        selection.requests.delete(message.id);
        if (message.error !== undefined) pending.reject(new Error(message.error));
        else pending.resolve(message.result);
      }
    });
    child.once('exit', () => {
      delete selection.workers[kind];
      if (this.selected !== selection) return;
      if (kind === 'chat') {
        this.generation += 1;
        selection.incognitoOwners.clear();
        selection.discardedIncognito.clear();
        this.rejectRequests(selection, '桌面对话工作进程已退出，请重连');
      }
      setTimeout(() => this.connectWorker(selection, kind), 500).unref();
    });
    child.postMessage({ type: 'open', vaultRoot: selection.vaultRoot, kind });
    return child;
  }

  private emit(selection: Selection, update: ChatUpdate): void {
    const owner = 'incognito' in update && update.incognito
      ? selection.incognitoOwners.get(update.conversationId)
      : undefined;
    if ('incognito' in update && update.incognito && !owner) return;
    this.onEvent({ ...update, vaultRoot: selection.vaultRoot, generation: this.generation, sequence: ++this.sequence }, owner);
  }
}
