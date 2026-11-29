import { execFile, fork } from 'node:child_process';
import { once } from 'node:events';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { createServer, type ServerResponse } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import type { AppApi } from '@zhiwo/app-api';
import { Vault } from '@zhiwo/core';
import { afterEach, expect, vi } from 'vitest';

const fixture = fileURLToPath(new URL('./fixtures/desktop-agent-process.mjs', import.meta.url));
const cli = fileURLToPath(new URL('../packages/cli/dist/bin.js', import.meta.url));
const run = promisify(execFile);
const cleanup: (() => unknown | Promise<unknown>)[] = [];

afterEach(async () => {
  while (cleanup.length) await cleanup.pop()!();
});

export function makeWorkspace() {
  const dir = mkdtempSync(join(tmpdir(), 'zhiwo-agent-'));
  cleanup.push(() => rmSync(dir, { recursive: true, force: true }));
  const home = join(dir, 'home');
  const root = join(dir, 'vault');
  mkdirSync(home);
  Vault.init(root);
  return { home, root };
}

type Workspace = ReturnType<typeof makeWorkspace>;

function testEnv(workspace: Workspace, endpoint?: string): NodeJS.ProcessEnv {
  return {
    HOME: workspace.home,
    ZHIWO_HOME: workspace.root,
    ZHIWO_EMBED_OFF: '1',
    ZHIWO_NO_SPAWN: '1',
    ...(endpoint && { ZHIWO_LLM_PROVIDER: 'openai', ZHIWO_LLM_BASE_URL: endpoint, ZHIWO_LLM_MODEL: 'fixture-local-model' }),
  };
}

type Actions = {
  submit: AppApi['submitAppTurn'];
  get: AppApi['getAppTurn'];
  history: AppApi['getAppChatHistory'];
  retryExtraction: AppApi['retryAppTurnExtraction'];
  recover: AppApi['recoverAppChat'];
  archiveWake: () => void;
  searchCalls: () => number;
};

export function startBackend(workspace: Workspace, opts: {
  endpoint?: string;
  crashAfterEffect?: string;
  crashBeforeNotification?: string;
  durable?: boolean;
  timeZone?: string;
} = {}) {
  const env = { ...testEnv(workspace, opts.endpoint), ...(opts.timeZone && { TZ: opts.timeZone }) };
  const child = fork(fixture, [workspace.root, opts.crashAfterEffect ?? '', opts.crashBeforeNotification ?? '', opts.durable ? 'durable' : ''], {
    cwd: workspace.home, env, execArgv: [], stdio: ['ignore', 'ignore', 'pipe', 'ipc'],
  });
  let stderr = '';
  child.stderr!.setEncoding('utf8').on('data', (chunk: string) => { stderr += chunk; });
  const pending = new Map<number, { resolve: (value: unknown) => void; reject: (err: Error) => void }>();
  let nextId = 0;
  const events: unknown[] = [];
  let exitError: Error | undefined;
  child.on('message', (raw) => {
    const message = raw as { id?: number; error?: string; result?: unknown; event?: unknown };
    if (message.id === undefined) {
      events.push(message.event);
      return;
    }
    const waiter = pending.get(message.id);
    pending.delete(message.id);
    if (!waiter) return;
    if (message.error) waiter.reject(new Error(message.error));
    else waiter.resolve(message.result);
  });

  const exited = new Promise<NodeJS.Signals | null>((resolve) => {
    const onExit = (message: string, signal: NodeJS.Signals | null) => {
      exitError = new Error(`${message}\n${stderr}`);
      for (const waiter of pending.values()) waiter.reject(exitError);
      pending.clear();
      resolve(signal);
    };
    child.once('error', (err) => onExit(`Fixture subprocess failed: ${err.message}`, null));
    child.once('exit', (code, signal) => onExit(`Fixture subprocess exited (${code ?? signal})`, signal));
  });

  function call<K extends keyof Actions>(action: K, ...args: Parameters<Actions[K]>): Promise<Awaited<ReturnType<Actions[K]>>> {
    if (exitError) return Promise.reject(exitError);
    const id = ++nextId;
    return new Promise<unknown>((resolve, reject) => {
      pending.set(id, { resolve, reject });
      child.send({ id, action, input: args[0] }, (err) => {
        if (err && pending.delete(id)) reject(err);
      });
    }) as Promise<Awaited<ReturnType<Actions[K]>>>;
  }

  const kill = () => {
    if (!exitError) child.kill('SIGKILL');
    return exited;
  };
  cleanup.push(kill);
  return { call, events, exited, kill };
}

type ModelMessage = { role: string; content?: string; tool_calls?: { id: string }[]; tool_call_id?: string };
type ModelRequest = {
  stream?: boolean;
  messages: ModelMessage[];
  tools?: { function?: { name: string } }[];
};
export type ModelCall = { body: ModelRequest; response: ServerResponse };

export async function startModel() {
  const calls: ModelCall[] = [];
  const server = createServer(async (request, response) => {
    if (request.method !== 'POST' || request.url !== '/v1/chat/completions') {
      response.writeHead(404).end();
      return;
    }
    try {
      const chunks: Buffer[] = [];
      for await (const chunk of request) chunks.push(chunk);
      const body: ModelRequest = JSON.parse(Buffer.concat(chunks).toString('utf8'));
      calls.push({ body, response });
    } catch {
      response.writeHead(400).end();
    }
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  cleanup.push(() => new Promise<void>((resolve) => {
    server.close(() => resolve());
    server.closeAllConnections();
  }));
  const address = server.address()!;
  if (typeof address === 'string') throw new Error('Expected TCP address');
  return {
    baseUrl: `http://127.0.0.1:${address.port}/v1`,
    calls,
    call: (index: number) => vi.waitFor(() => {
      expect(calls[index], `model call ${index + 1}`).toBeDefined();
      return calls[index]!;
    }, { timeout: 7000 }),
  };
}

export async function connectMcp(workspace: Workspace, identity = 'codex') {
  const client = new Client({ name: 'Desktop acceptance client', version: '0.0.0' });
  await client.connect(new StdioClientTransport({
    command: process.execPath,
    args: [cli, 'mcp', '--client', identity, '--home', workspace.root],
    cwd: workspace.home,
    env: testEnv(workspace) as Record<string, string>,
    stderr: 'pipe',
  }));
  cleanup.push(() => client.close());
  return client;
}

export function runManualArchive(workspace: Workspace, endpoint: string) {
  return run(process.execPath, [cli, 'process', '--include-backfill', '--home', workspace.root], {
    cwd: workspace.home, env: testEnv(workspace, endpoint), timeout: 6000,
  });
}

export function filesContaining(root: string, marker: string): string[] {
  return readdirSync(root, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && readFileSync(join(entry.parentPath, entry.name)).includes(marker))
    .map((entry) => join(entry.parentPath, entry.name));
}
