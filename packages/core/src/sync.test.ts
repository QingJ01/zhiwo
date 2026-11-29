import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it, vi } from 'vitest';
import { recordDigest } from './markdown.js';
import { applySyncBundle, collectSyncBundle } from './sync.js';
import type { Item, RecordOperation } from './types.js';
import { Vault, type RememberInput } from './vault.js';

it('holds a partial archive replacement back until both revisions can be synced', () => {
  const root = mkdtempSync(join(tmpdir(), 'zhiwo-sync-stage-'));
  const first = join(root, 'first');
  const second = join(root, 'second');
  Vault.init(first);
  Vault.init(second);
  const sender = Vault.open(first);
  const receiver = Vault.open(second);
  try {
    const oldAt = '2026-01-01T00:00:00.000Z';
    const cutAt = '2026-01-02T00:00:00.000Z';
    const finishedAt = '2026-01-03T00:00:00.000Z';
    const old = sender.remember({
      body: '我通常用白板画草图', space: 'personal', facet: 'preference', source: 'user',
    }, new Date(oldAt)).item;
    const dependent = sender.remember({
      body: '白板放在办公桌旁', space: 'personal', facet: 'note', source: 'user', evidence: [{ ref: `item:${old.id}` }],
    }, new Date(oldAt)).item;
    const input: RememberInput = {
      body: '以后改用纸画草图', supersedes: old.id, space: 'personal', facet: 'preference', source: 'agent:app',
    };
    const operation = {
      key: 'e'.repeat(64), id: '20260102-aabbccdd', replacement: { id: old.id, rev: old.rev ?? 1, digest: recordDigest(old) },
    };
    const original = collectSyncBundle(sender);
    applySyncBundle(receiver, original);

    // Stop after the target and dependent writes, before the staged replacement is published.
    const writer = sender as unknown as { write(item: Item, path: string, action?: string, marker?: Pick<RecordOperation, 'action' | 'key'>): void };
    const write = writer.write.bind(writer);
    const stop = vi.spyOn(writer, 'write').mockImplementation((item, path, action, marker) => {
      write(item, path, action, marker);
      if (marker?.action === 'dependency-review') throw new Error('test cut');
    });
    try {
      expect(() => sender.rememberOnce(input, operation, new Date(cutAt))).toThrow('test cut');
    } finally { stop.mockRestore(); }
    expect(sender.get(old.id)?.item.status).toBe('superseded');
    expect(sender.get(dependent.id)?.item.needsReview).toBe(true);
    expect(sender.get(operation.id)?.item).toMatchObject({ status: 'hypothesis', visibility: 'vault' });

    const during = collectSyncBundle(sender, { since: oldAt });
    expect(during.records).toHaveLength(0);
    expect(during.serverTime < cutAt).toBe(true);
    expect(collectSyncBundle(sender, { since: finishedAt }).serverTime).toBe(during.serverTime);
    expect(receiver.get(old.id)?.item.status).toBe('active');
    expect(receiver.get(dependent.id)?.item.needsReview).toBeFalsy();

    expect(sender.rememberOnce(input, operation, new Date(finishedAt)).action).toBe('superseded');
    const finished = collectSyncBundle(sender, { since: during.serverTime });
    expect(finished.records.map((entry) => entry.id).sort()).toEqual([old.id, operation.id, dependent.id].sort());
    applySyncBundle(receiver, finished);
    expect(receiver.get(old.id)?.item.status).toBe('superseded');
    expect(receiver.get(dependent.id)?.item.needsReview).toBe(true);
    expect(receiver.get(operation.id)?.item).toMatchObject({ status: 'active', visibility: 'agents' });
  } finally {
    sender.close();
    receiver.close();
    rmSync(root, { recursive: true, force: true });
  }
});
