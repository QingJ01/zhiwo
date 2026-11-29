declare module '*.css';

export interface DesktopBridge {
  invoke<T = unknown>(action: string, payload?: unknown): Promise<T>;
  streamChat<T = unknown>(opts: unknown, onDelta: (delta: string) => void, streamId: string): Promise<T>;
  stopChat(streamId: string): Promise<void>;
  onEvent(cb: (ev: { type: string; data?: unknown }) => void): () => void;
  pathForFile(file: File): string;
  pickPath(mode: 'dir' | 'file'): Promise<string | null>;
  openExternal(url: string): Promise<void>;
}

declare global {
  interface Window {
    zhiwo?: DesktopBridge;
  }
}
