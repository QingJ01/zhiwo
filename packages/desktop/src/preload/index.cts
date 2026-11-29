import electron = require('electron');
import type { ChatCommand, ChatCommands, DesktopBridge, DesktopChatEvent, ScopedChatRequest } from '../shared/chat.js' with { 'resolution-mode': 'import' };

const { contextBridge, ipcRenderer } = electron;

const chatRequest = <K extends ChatCommand>(action: K, request: ScopedChatRequest<K>): Promise<ChatCommands[K]['result']> =>
  ipcRenderer.invoke('zhiwo:chat-turn', action, request);

const bridge: DesktopBridge = {
  invoke: (action, payload) => ipcRenderer.invoke('zhiwo:invoke', action, payload),
  streamChat: async (opts, onDelta) => {
    const streamId = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    const listener = (_event: unknown, msg: { streamId?: string; delta?: string }) => {
      if (msg?.streamId === streamId && typeof msg.delta === 'string') {
        onDelta(msg.delta);
      }
    };
    ipcRenderer.on('zhiwo:chat-delta', listener);
    try {
      return await ipcRenderer.invoke('zhiwo:chat-stream', streamId, opts);
    } finally {
      ipcRenderer.removeListener('zhiwo:chat-delta', listener);
    }
  },
  onEvent: (cb) => {
    const listener = (_event: unknown, payload: { type: string; data?: unknown }) => {
      if (payload && typeof payload.type === 'string') cb(payload);
    };
    ipcRenderer.on('zhiwo:event', listener);
    return () => { ipcRenderer.removeListener('zhiwo:event', listener); };
  },
  submitChatTurn: (request) => chatRequest('submit', request),
  getChatTurn: (request) => chatRequest('get', request),
  getChatHistory: (request) => chatRequest('history', request),
  listChatHistory: (vaultRoot) => chatRequest('list', { vaultRoot, input: null }),
  stopChatTurn: (request) => chatRequest('stop', request),
  retryChatTurn: (request) => chatRequest('retry', request),
  retryChatExtraction: (request) => chatRequest('retryExtraction', request),
  discardIncognitoChat: (request) => chatRequest('discardIncognito', request),
  onChatTurnEvent: (cb) => {
    const listener = (_event: unknown, event: DesktopChatEvent) => {
      if (event && typeof event.type === 'string') cb(event);
    };
    ipcRenderer.on('zhiwo:chat-turn-event', listener);
    return () => { ipcRenderer.removeListener('zhiwo:chat-turn-event', listener); };
  },
  actOnChatCard: (action) => ipcRenderer.invoke('zhiwo:chat-card', action),
  pickPath: (mode) => ipcRenderer.invoke('zhiwo:pick-path', mode),
  openExternal: (url) => ipcRenderer.invoke('zhiwo:open-external', url),
};

contextBridge.exposeInMainWorld('zhiwo', bridge);
