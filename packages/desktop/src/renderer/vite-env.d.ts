declare module '*.css';

import type { DesktopBridge } from '../shared/chat';

declare global {
  interface Window {
    zhiwo?: DesktopBridge;
  }
}
