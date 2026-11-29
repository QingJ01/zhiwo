import { ChatArchiveWorker, createAppApi, type AppApi } from '@zhiwo/app-api';
import type { ChatUpdate, ChatWorkerMessage, ChatWorkerReply, ChatWorkerRequest } from '../shared/chat.js';

const port = process.parentPort;
let api: AppApi | undefined;
let archive: ChatArchiveWorker | undefined;
let recovery = Promise.resolve();
let recoveryRetry: NodeJS.Timeout | undefined;
let closing = false;

const send = (message: ChatWorkerReply) => port?.postMessage(message);
const emit = (event: ChatUpdate) => send({ type: 'event', event });

function recover(firstAttempt = false): void {
  if (!api || closing) return;
  // Recovery scans and schedules previous answers. A busy vault owner must not block new captures or reads.
  recovery = api.recoverAppChat(emit).then(() => {
    send({ type: 'ready' });
  }, () => {
    if (closing) return;
    if (firstAttempt) send({ type: 'ready' });
    recoveryRetry = setTimeout(() => recover(), 1_500);
  });
}

async function run(request: ChatWorkerRequest): Promise<unknown> {
  await recovery;
  if (!api || closing) throw new Error('桌面对话工作进程未连接');
  switch (request.action) {
    case 'submit': return api.submitAppTurn(request.input, emit);
    case 'get': return api.getAppTurn(request.input);
    case 'history': return api.getAppChatHistory(request.input);
    case 'list': return api.listAppChatHistory();
    case 'stop': return api.cancelAppTurn(request.input);
    case 'retry': return api.retryAppTurn(request.input, emit);
    case 'retryExtraction': return api.retryAppTurnExtraction(request.input);
    case 'discardIncognito': return api.discardIncognitoChat(request.input.conversationId);
  }
}

port?.on('message', ({ data }: { data: ChatWorkerMessage }) => {
  if (data.type === 'close') {
    closing = true;
    if (recoveryRetry) clearTimeout(recoveryRetry);
    void Promise.allSettled([api?.disposeAppChat(), archive?.close()]).then(() => process.exit(0));
    return;
  }
  if (closing) return;
  if (data.type === 'open') {
    const { kind, vaultRoot } = data;
    if (kind === 'archive') {
      archive = new ChatArchiveWorker(vaultRoot, {
        onUpdate: (turn) => emit({ type: 'cards.updated', incognito: false, ...turn }),
      });
      archive.wake();
      send({ type: 'ready' });
    } else {
      api = createAppApi({ vaultRoot: () => vaultRoot, enableDurableChat: true });
      recover(true);
    }
  } else if (data.type === 'wake') {
    archive?.wake();
  } else if (data.type === 'request') {
    void run(data).then((result) => send({ type: 'response', id: data.id, result }), (error: unknown) => {
      send({ type: 'response', id: data.id, error: error instanceof Error ? error.message : '桌面对话请求失败' });
    });
  }
});
