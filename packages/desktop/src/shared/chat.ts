import type { AppApi } from '@zhiwo/app-api';

type InputsAndResults<F extends (...args: never[]) => unknown> = {
  input: Parameters<F>[0];
  result: Awaited<ReturnType<F>>;
};

export interface ChatCommands {
  submit: InputsAndResults<AppApi['submitAppTurn']>;
  get: InputsAndResults<AppApi['getAppTurn']>;
  history: InputsAndResults<AppApi['getAppChatHistory']>;
  list: { input: null; result: Awaited<ReturnType<AppApi['listAppChatHistory']>> };
  stop: InputsAndResults<AppApi['cancelAppTurn']>;
  retry: InputsAndResults<AppApi['retryAppTurn']>;
  retryExtraction: InputsAndResults<AppApi['retryAppTurnExtraction']>;
  discardIncognito: { input: { conversationId: string }; result: void };
}

export type ChatCommand = keyof ChatCommands;
export interface ScopedChatRequest<K extends ChatCommand> {
  vaultRoot: string;
  input: ChatCommands[K]['input'];
}

export interface ChatCardAction {
  vaultRoot: string;
  itemId: string;
  action: 'confirm' | 'retract' | 'forget' | 'vault' | 'pin';
}

export type ForegroundChatEvent = Parameters<NonNullable<Parameters<AppApi['submitAppTurn']>[1]>>[0];
export type ChatUpdate = ForegroundChatEvent
  | { type: 'cards.updated'; conversationId: string; turnId: string; incognito: false }
  | { type: 'chat.reconnected' | 'archive.reconnected' };

export type DesktopChatEvent = ChatUpdate & { vaultRoot: string; generation: number; sequence: number };

export interface DesktopBridge {
  invoke<T = unknown>(action: string, payload?: unknown): Promise<T>;
  streamChat<T = unknown>(opts: unknown, onDelta: (delta: string) => void): Promise<T>;
  onEvent(cb: (ev: { type: string; data?: unknown }) => void): () => void;
  submitChatTurn(request: ScopedChatRequest<'submit'>): Promise<ChatCommands['submit']['result']>;
  getChatTurn(request: ScopedChatRequest<'get'>): Promise<ChatCommands['get']['result']>;
  getChatHistory(request: ScopedChatRequest<'history'>): Promise<ChatCommands['history']['result']>;
  listChatHistory(vaultRoot: string): Promise<ChatCommands['list']['result']>;
  stopChatTurn(request: ScopedChatRequest<'stop'>): Promise<ChatCommands['stop']['result']>;
  retryChatTurn(request: ScopedChatRequest<'retry'>): Promise<ChatCommands['retry']['result']>;
  retryChatExtraction(request: ScopedChatRequest<'retryExtraction'>): Promise<ChatCommands['retryExtraction']['result']>;
  discardIncognitoChat(request: ScopedChatRequest<'discardIncognito'>): Promise<void>;
  onChatTurnEvent(callback: (event: DesktopChatEvent) => void): () => void;
  actOnChatCard(action: ChatCardAction): Promise<unknown>;
  pickPath(mode: 'dir' | 'file'): Promise<string | null>;
  openExternal(url: string): Promise<void>;
}

export type ChatWorkerKind = 'chat' | 'archive';

export type ChatWorkerRequest = {
  [K in ChatCommand]: { type: 'request'; id: number; action: K; input: ChatCommands[K]['input'] };
}[ChatCommand];

export type ChatWorkerMessage = ChatWorkerRequest
  | { type: 'open'; vaultRoot: string; kind: ChatWorkerKind }
  | { type: 'wake' | 'close' };

export type ChatWorkerReply = { type: 'ready' }
  | { type: 'event'; event: ChatUpdate }
  | { type: 'response'; id: number; result?: unknown; error?: string };
