import { execFileSync, spawn, type ChildProcess } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer, type Server, type ServerResponse } from 'node:http';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Vault, statePath } from '@zhiwo/core';
import type { AppChatHistory, AppChatTurn, AppChatTurnInput } from '@zhiwo/app-api';
import { ensureElectronNodeShim, installLocalCliCommand } from './main/cli-shim.js';
import { PrefsStore } from './main/prefs.js';
import { chatIntent, chatParts, editDraft, replaceDraft } from './renderer/chat-draft.js';
import type { DesktopChatEvent } from './shared/chat.js';

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(here, '../../..');
const cliBin = resolve(repoRoot, 'packages/cli/dist/bin.js');
const desktopEntry = resolve(repoRoot, 'packages/desktop/dist/main/entry.js');

const require = createRequire(import.meta.url);
const electronExe = require('electron') as string;

const dirs: string[] = [];
const children: ChildProcess[] = [];
const servers: Server[] = [];

function makeTempDir(prefix: string): string {
  const d = mkdtempSync(join(tmpdir(), prefix));
  dirs.push(d);
  return d;
}

afterEach(async () => {
  for (const server of servers.splice(0)) {
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
  while (children.length) {
    const child = children.pop()!;
    if (child.exitCode === null && child.signalCode === null) {
      child.kill('SIGTERM');
      await new Promise<void>((res) => {
        const timer = setTimeout(() => {
          try { child.kill('SIGKILL'); } catch { /* ignore */ }
          res();
        }, 3000);
        child.once('exit', () => { clearTimeout(timer); res(); });
      });
    }
  }
  while (dirs.length) {
    rmSync(dirs.pop()!, { recursive: true, force: true });
  }
});

async function connectRenderer(port: number) {
  const targets = await fetch(`http://127.0.0.1:${port}/json/list`).then((res) => res.json()) as
    { type: string; webSocketDebuggerUrl: string }[];
  const target = targets.find(({ type }) => type === 'page');
  if (!target) throw new Error('Renderer debugging target is not available');
  const socket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise<void>((resolve, reject) => {
    socket.addEventListener('open', () => resolve(), { once: true });
    socket.addEventListener('error', () => reject(new Error('Could not connect to the renderer')), { once: true });
  });
  let nextId = 0;
  const evaluate = <T>(expression: string) => new Promise<T>((resolve, reject) => {
    const id = ++nextId;
    const timeout = setTimeout(() => {
      socket.removeEventListener('message', onMessage);
      reject(new Error('Renderer evaluation timed out'));
    }, 5_000);
    const onMessage = (event: MessageEvent<string>) => {
      const response = JSON.parse(event.data);
      if (response.id !== id) return;
      clearTimeout(timeout);
      socket.removeEventListener('message', onMessage);
      const failure = response.error?.message ?? response.result?.exceptionDetails?.exception?.description;
      if (failure) reject(new Error(failure));
      else resolve(response.result.result.value as T);
    };
    socket.addEventListener('message', onMessage);
    socket.send(JSON.stringify({ id, method: 'Runtime.evaluate', params: { expression, awaitPromise: true, returnByValue: true } }));
  });
  return { evaluate, close: () => socket.close() };
}

describe('desktop main utilities & shims', () => {
  it('PrefsStore persists and reloads preferences atomically', () => {
    const dir = makeTempDir('zw-prefs-');
    const store = new PrefsStore(PrefsStore.pathIn(dir));
    expect(store.get().closeToTray).toBe(true);
    store.save({ vaultRoot: '/tmp/custom-vault', httpPort: 9999, closeToTray: false });

    const reloaded = new PrefsStore(PrefsStore.pathIn(dir));
    expect(reloaded.get().vaultRoot).toBe('/tmp/custom-vault');
    expect(reloaded.get().httpPort).toBe(9999);
    expect(reloaded.get().closeToTray).toBe(false);
  });

  it('installLocalCliCommand writes an executable ~/.local/bin/zhiwo wrapper', () => {
    const fakeHome = makeTempDir('zw-home-');
    const launch = ensureElectronNodeShim(fakeHome, join(fakeHome, 'zhiwo'));
    const res = installLocalCliCommand(launch, fakeHome);
    expect(res.ok).toBe(true);
    expect(res.path).toBe(join(fakeHome, '.local', 'bin', 'zhiwo'));
    const content = readFileSync(res.path!, 'utf8');
    expect(content).toContain(launch.node);
    expect(content).toContain(launch.bin);
  });

  it('recognizes typed routing and preserves paste and blockquote provenance through edits', () => {
    const draft = replaceDraft([{ kind: 'typed', text: '我' }], 0, 0, { kind: 'pasted', text: '? 同事的文字\n' });
    const edited = editDraft(draft, '? 同事的文字\n我用纸\n> 一段引用？', 20);
    const parts = chatParts(edited);
    expect(parts).toEqual([
      { kind: 'pasted', text: '? 同事的文字\n' },
      { kind: 'typed', text: '我用纸\n' },
      { kind: 'quoted', text: '> 一段引用？' },
    ]);
    expect(chatIntent(parts, 'auto', false)).toBe('capture');
    expect(chatIntent(parts, 'ask', false)).toBe('ask');
    expect(chatIntent([{ kind: 'typed', text: '我用过这个吗？' }], 'auto', false)).toBe('ask');
    expect(chatIntent([{ kind: 'typed', text: '/找 草图' }], 'ask', false)).toBe('lookup');
  });
});

describe('desktop Electron M0 & headless E2E', () => {
  it('M0: bundled Electron binary with ELECTRON_RUN_AS_NODE=1 runs @zhiwo/cli + node:sqlite end-to-end', () => {
    expect(existsSync(electronExe)).toBe(true);
    expect(existsSync(cliBin)).toBe(true);
    const home = makeTempDir('zw-m0-');
    const env = { ...process.env, ELECTRON_RUN_AS_NODE: '1', ZHIWO_HOME: home };

    execFileSync(electronExe, [cliBin, 'init'], { env, encoding: 'utf8', timeout: 15_000 });
    expect(Vault.exists(home)).toBe(true);

    execFileSync(electronExe, [cliBin, 'remember', 'Electron 作为 Node 运行时完全正常', '--facet', 'fact'], {
      env,
      encoding: 'utf8',
      timeout: 15_000,
    });
    const out = execFileSync(electronExe, [cliBin, 'recall', 'Electron'], {
      env,
      encoding: 'utf8',
      timeout: 15_000,
    });
    expect(out).toContain('Electron');
  }, 30_000);

  it('exercises the sandboxed chat bridge, independent archive worker, vault isolation and HTTP server', async () => {
    expect(existsSync(desktopEntry)).toBe(true);
    const base = makeTempDir('zw-e2e-');
    const fakeHome = join(base, 'home');
    const vaultRoot = join(fakeHome, 'zhiwo');
    const otherRoot = join(fakeHome, 'other');
    const userDataDir = join(base, 'userData');
    mkdirSync(userDataDir, { recursive: true });

    Vault.init(vaultRoot);
    Vault.init(otherRoot);
    const vault = Vault.open(vaultRoot);
    try {
      vault.remember({ body: 'Electron E2E 测试偏好：回答先给结论', facet: 'preference', space: 'personal', source: 'user' });
    } finally {
      vault.close();
    }

    const prefs = new PrefsStore(PrefsStore.pathIn(userDataDir));
    prefs.save({ vaultRoot, httpPort: 0, closeToTray: false });

    const note = '我每天用纸笔画草图';
    const archiveResponses: ServerResponse[] = [];
    let requests = 0;
    let releaseArchive = false;
    const completeArchive = () => {
      for (const response of archiveResponses.splice(0)) {
        response.writeHead(200, { 'content-type': 'application/json' });
        response.end(JSON.stringify({ choices: [{ message: { content: '{"memories":[]}' }, finish_reason: 'stop' }] }));
      }
    };
    const model = createServer((request, response) => {
      request.resume().on('end', () => {
        requests += 1;
        archiveResponses.push(response);
        if (releaseArchive) completeArchive();
      });
    });
    servers.push(model);
    await new Promise<void>((resolve) => model.listen(0, '127.0.0.1', () => resolve()));
    const modelAddress = model.address();
    if (!modelAddress || typeof modelAddress === 'string') throw new Error('Fixture model failed to bind');
    writeFileSync(statePath(vaultRoot, '.env'), [
      'ZHIWO_LLM_PROVIDER=openai',
      'ZHIWO_LLM_MODEL=electron-fixture',
      `ZHIWO_LLM_BASE_URL=http://127.0.0.1:${modelAddress.port}/v1`,
    ].join('\n'));

    const env: NodeJS.ProcessEnv = {
      ...Object.fromEntries(Object.entries(process.env).filter(([name]) => !/^(?:ELECTRON_RUN_AS_NODE|ZHIWO_LLM_|ZHIWO_EMBED_|OPENAI_API_KEY|ANTHROPIC_API_KEY|GEMINI_API_KEY)/.test(name))),
      HOME: fakeHome,
      ZHIWO_DESKTOP_HEADLESS: '1',
      ZHIWO_EMBED_OFF: '1',
    };

    const child = spawn(electronExe, [desktopEntry, `--user-data-dir=${userDataDir}`, '--remote-debugging-port=0'], {
      env,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    children.push(child);

    let stdoutBuf = '';
    let stderrBuf = '';
    let debuggerPort: number | undefined;
    const ready = await new Promise<{ httpUrl: string | null; vaultRoot: string; pid: number; ipcOk?: boolean; vaultExists?: boolean }>((resolveReady, rejectReady) => {
      const timer = setTimeout(() => {
        rejectReady(new Error(`Electron headless startup timed out.\nstdout: ${stdoutBuf}\nstderr: ${stderrBuf}`));
      }, 20_000);

      child.stdout.on('data', (chunk: Buffer) => {
        stdoutBuf += chunk.toString('utf8');
        for (const line of stdoutBuf.split('\n')) {
          if (line.startsWith('[zhiwo-desktop-ready] ')) {
            clearTimeout(timer);
            try {
              resolveReady(JSON.parse(line.slice('[zhiwo-desktop-ready] '.length)));
            } catch (e) {
              rejectReady(e);
            }
          }
        }
      });
      child.stderr.on('data', (chunk: Buffer) => {
        stderrBuf += chunk.toString('utf8');
        const match = /DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)\//.exec(stderrBuf);
        if (match) debuggerPort = Number(match[1]);
      });
      child.once('exit', (code, sig) => {
        clearTimeout(timer);
        rejectReady(new Error(`Electron exited prematurely (${code}/${sig}).\nstdout: ${stdoutBuf}\nstderr: ${stderrBuf}`));
      });
    });

    expect(ready.vaultRoot).toBe(vaultRoot);
    expect(ready.ipcOk).toBe(true);
    expect(ready.vaultExists).toBe(true);
    expect(ready.httpUrl).toMatch(/^http:\/\/127\.0\.0\.1:\d+$/);

    const healthRes = await fetch(`${ready.httpUrl}/health`);
    expect(healthRes.status).toBe(200);
    const healthJson = (await healthRes.json()) as { name: string; mcp: string };
    expect(healthJson.name).toBe('zhiwo');
    expect(healthJson.mcp).toBe(`${ready.httpUrl}/mcp`);

    await vi.waitFor(() => expect(debuggerPort).toBeGreaterThan(0));
    const renderer = await connectRenderer(debuggerPort!);
    try {
      const conversationId = 'electron-smoke';
      const submit = (input: AppChatTurnInput, root = vaultRoot) => renderer.evaluate<AppChatTurn>(
        `window.zhiwo.submitChatTurn(${JSON.stringify({ vaultRoot: root, input })})`,
      );
      const history = (root = vaultRoot, incognito = false) => renderer.evaluate<AppChatHistory>(
        `window.zhiwo.getChatHistory(${JSON.stringify({ vaultRoot: root, input: { conversationId, incognito } })})`,
      );
      const accepted: AppChatTurnInput = { conversationId, turnId: 'first', intent: 'capture', parts: [{ kind: 'typed', text: note }] };
      await renderer.evaluate(`window.chatEvents = []; window.zhiwo.onChatTurnEvent(event => window.chatEvents.push(event)); true`);
      expect(await submit(accepted)).toMatchObject({ turnId: 'first', extraction: 'pending', savedCards: [] });
      await vi.waitFor(() => expect(requests).toBe(1), { timeout: 5_000 });

      const compose = async (text: string) => {
        await renderer.evaluate(`(() => {
          const input = document.querySelector('textarea[aria-label="对话输入"]');
          Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(input, ${JSON.stringify(text)});
          input.dispatchEvent(new Event('input', { bubbles: true }));
          return true;
        })()`);
        await vi.waitFor(async () => expect(await renderer.evaluate<boolean>(`document.querySelector('.chat-compose button.pri').disabled`)).toBe(false));
        await renderer.evaluate(`document.querySelector('.chat-compose button.pri').click(); true`);
      };
      await compose('在桌面输入框试写一条速记');
      await vi.waitFor(async () => expect(await renderer.evaluate<string>(`document.querySelector('.chat-body').innerText`)).toContain('已收下'));
      await compose('后台仍在归档时发送下一条速记');

      expect(await submit({ ...accepted, turnId: 'second', parts: [{ kind: 'typed', text: '我习惯在晚上整理笔记' }] }))
        .toMatchObject({ turnId: 'second', extraction: 'pending' });
      expect((await submit(accepted)).turnId).toBe('first');
      expect((await history()).turns.map((turn) => turn.turnId)).toEqual(['first', 'second']);

      const lookup = await submit({ ...accepted, turnId: 'lookup', intent: 'lookup', parts: [{ kind: 'typed', text: '? Electron' }] });
      expect(lookup.status).toBe('ready');
      expect(lookup.usedMemories[0]?.body).toContain('回答先给结论');
      expect(requests).toBe(1);

      expect(await submit({ ...accepted, turnId: 'private', incognito: true, parts: [{ kind: 'typed', text: '临时无痕内容' }] }))
        .toMatchObject({ incognito: true });
      expect((await history(vaultRoot, true)).turns.map((turn) => turn.turnId)).toEqual(['private']);
      expect((await history()).turns.map((turn) => turn.turnId)).toEqual(['first', 'second']);
      await renderer.evaluate(`window.zhiwo.discardIncognitoChat(${JSON.stringify({ vaultRoot, input: { conversationId } })})`);
      await expect(history(vaultRoot, true)).rejects.toThrow('这次无痕对话已结束');
      await vi.waitFor(async () => expect(await renderer.evaluate<boolean>(`Boolean(document.querySelector('.chat-top input[type=checkbox]'))`)).toBe(true));
      await renderer.evaluate(`document.querySelector('.chat-top input[type=checkbox]').click(); true`);
      await vi.waitFor(async () => expect(await renderer.evaluate<boolean>(`document.querySelector('.chat-compose').innerText.includes('直接存为笔记')`)).toBe(false));

      releaseArchive = true;
      completeArchive();
      await vi.waitFor(async () => {
        expect((await history()).turns.map((turn) => turn.extraction)).toEqual(['done', 'done']);
        expect(requests).toBe(4);
      }, { timeout: 5_000 });
      const events = await renderer.evaluate<DesktopChatEvent[]>('window.chatEvents');
      expect(events.some((event) => event.type === 'turn.accepted' && event.turnId === 'first')).toBe(true);
      expect(events.some((event) => event.type === 'cards.updated' && event.turnId === 'second')).toBe(true);
      expect(events.every((event, index) => !index || event.sequence > events[index - 1]!.sequence)).toBe(true);

      const switchVault = (root: string) => renderer.evaluate(`window.zhiwo.invoke('switchVaultRoot', ${JSON.stringify({ root })})`);
      await switchVault(otherRoot);
      await expect(history()).rejects.toThrow('资料库已切换');
      expect((await history(otherRoot)).turns).toEqual([]);
      const offline = await submit({ ...accepted, turnId: 'other-note', parts: [{ kind: 'typed', text: '另一资料库的离线笔记' }] }, otherRoot);
      expect(offline.savedCards).toHaveLength(1);
      expect(requests).toBe(4);
      await switchVault(vaultRoot);
      expect((await history()).turns.map((turn) => [turn.turnId, turn.extraction])).toEqual([['first', 'done'], ['second', 'done']]);
      expect((await history(vaultRoot, true)).turns).toEqual([]);
    } finally {
      renderer.close();
    }

    // Concurrent external write while Electron watcher & HTTP server are active
    const ext = Vault.open(vaultRoot);
    try {
      ext.remember({ body: '外部 CLI 并发写入应触发桌面 watcher', facet: 'note', space: 'personal', source: 'user' });
    } finally {
      ext.close();
    }

    const exitCode = await new Promise<number | null>((res) => {
      const timer = setTimeout(() => res(null), 5000);
      child.once('exit', (code) => { clearTimeout(timer); res(code); });
      child.kill('SIGTERM');
    });
    expect(exitCode).toBe(0);
  }, 45_000);
});
