import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it, vi } from 'vitest';
import { statePath } from './layout.js';
import { embedderFromEnv } from './lib/embedClient.js';
import { loadEnvFile, modelEnvironmentForVault, updateEnvFile } from './vault.js';

it('keeps concurrent requests bound to their own vault and preserves explicit shell settings', () => {
  const root = mkdtempSync(join(tmpdir(), 'zhiwo-model-env-'));
  const first = join(root, 'first');
  const second = join(root, 'second');
  vi.stubEnv('ZHIWO_LLM_MODEL', undefined);
  vi.stubEnv('ZHIWO_EMBED_MODEL', 'shell-embed');
  try {
    updateEnvFile(first, { ZHIWO_LLM_MODEL: 'model-a', ZHIWO_EMBED_MODEL: 'embed-a' });
    const running = modelEnvironmentForVault(first);
    expect(running.ZHIWO_LLM_MODEL).toBe('model-a');
    expect(running.ZHIWO_EMBED_MODEL).toBe('shell-embed');
    expect(modelEnvironmentForVault(second).ZHIWO_LLM_MODEL).toBeUndefined();

    updateEnvFile(second, { ZHIWO_LLM_MODEL: 'model-b' });
    loadEnvFile(statePath(second, '.env'));
    expect(modelEnvironmentForVault(first).ZHIWO_LLM_MODEL).toBe('model-a');
    expect(modelEnvironmentForVault(second).ZHIWO_LLM_MODEL).toBe('model-b');
    writeFileSync(statePath(first, '.env'), 'export ZHIWO_LLM_MODEL=edited\n');
    expect(modelEnvironmentForVault(first).ZHIWO_LLM_MODEL).toBe('edited');
    expect(running.ZHIWO_LLM_MODEL).toBe('model-a');
    updateEnvFile(second, { ZHIWO_LLM_MODEL: '' });
    expect(modelEnvironmentForVault(second).ZHIWO_LLM_MODEL).toBeUndefined();
    expect(modelEnvironmentForVault(first, { ZHIWO_LLM_MODEL: 'launch-override' }).ZHIWO_LLM_MODEL).toBe('launch-override');
  } finally {
    vi.unstubAllEnvs();
    rmSync(root, { recursive: true, force: true });
  }
});

it('sends a local embedding request to the configured endpoint without following redirects', async () => {
  const calls: string[] = [];
  const embedder = embedderFromEnv({ ZHIWO_EMBED_BASE_URL: 'http://localhost:8099/v1' }, async (url, init) => {
    calls.push(String(url));
    expect(init?.redirect).toBe('error');
    return Response.json({ data: [{ index: 0, embedding: [1, 0] }] });
  });
  expect(embedder?.local).toBe(true);
  expect(await embedder?.embed(['sample'])).toEqual([new Float32Array([1, 0])]);
  expect(calls).toEqual(['http://localhost:8099/v1/embeddings']);
});
