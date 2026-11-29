import { ChatArchiveWorker, createAppApi } from '@zhiwo/app-api';
import { Vault } from '@zhiwo/core';

const [root, crashAfterEffect, crashBeforeNotification, durable] = process.argv.slice(2);
const endpoint = process.env.ZHIWO_LLM_BASE_URL;
const fetchImpl = (input, init) => {
  if (!endpoint || String(input) !== `${endpoint}/chat/completions`) {
    throw new Error('Unexpected network request in desktop agent fixture');
  }
  return fetch(input, init);
};

if (crashAfterEffect) {
  const write = Vault.prototype.write;
  Vault.prototype.write = function (...args) {
    const result = write.apply(this, args);
    // Interrupt after the real Markdown write, before the activity and archive outcome are recorded.
    if (args[0].body === crashAfterEffect) process.kill(process.pid, 'SIGKILL');
    return result;
  };
}

let searchCalls = 0;
const search = Vault.prototype.search;
Vault.prototype.search = function (...args) {
  searchCalls += 1;
  return search.apply(this, args);
};

let archive;
const api = createAppApi({
  vaultRoot: () => root,
  homeDir: () => process.env.HOME,
  fetchImpl,
  enableDurableChat: durable === 'durable',
  wakeAppArchive: () => archive?.wake(),
});

const actions = {
  archiveWake() {
    archive ??= new ChatArchiveWorker(root, {
      fetchImpl,
      onUpdate: (key) => {
        if (key.turnId !== crashBeforeNotification) return;
        const vault = Vault.open(root);
        try {
          const turn = vault.sources.getAppTurn(key.conversationId, key.turnId);
          if (turn?.extractionState === 'done') process.kill(process.pid, 'SIGKILL');
        } finally {
          vault.close();
        }
      },
    });
    archive.wake();
  },
  get: (input) => api.getAppTurn(input),
  history: (input) => api.getAppChatHistory(input),
  recover: () => api.recoverAppChat(),
  retryExtraction: (input) => api.retryAppTurnExtraction(input),
  searchCalls: () => searchCalls,
  submit: (input) => api.submitAppTurn(input, (event) => process.send({ event })),
};

process.on('message', async ({ id, action, input }) => {
  try {
    const result = await actions[action](input);
    process.send({ id, result });
  } catch (error) {
    process.send({ id, error: String(error) });
  }
});
