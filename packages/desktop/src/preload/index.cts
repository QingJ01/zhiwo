import electron = require('electron');

const { contextBridge, ipcRenderer, webUtils } = electron;

export interface DesktopBridge {
  invoke<T = unknown>(action: string, payload?: unknown): Promise<T>;
  streamChat<T = unknown>(opts: unknown, onDelta: (delta: string) => void, streamId: string): Promise<T>;
  stopChat(streamId: string): Promise<void>;
  onEvent(cb: (ev: { type: string; data?: unknown }) => void): () => void;
  pathForFile(file: File): string;
  pickPath(mode: 'dir' | 'file'): Promise<string | null>;
  openExternal(url: string): Promise<void>;
}

const bridge: DesktopBridge = {
  invoke: (action, payload) => ipcRenderer.invoke('zhiwo:invoke', action, payload),
  stopChat: (streamId) => ipcRenderer.invoke('zhiwo:chat-stop', streamId),
  streamChat: async (opts, onDelta, streamId) => {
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
  pathForFile: (file) => webUtils.getPathForFile(file),
  pickPath: (mode) => ipcRenderer.invoke('zhiwo:pick-path', mode),
  openExternal: (url) => ipcRenderer.invoke('zhiwo:open-external', url),
};

contextBridge.exposeInMainWorld('zhiwo', bridge);
