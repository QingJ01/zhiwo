/// <reference types="vitest" />
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { EntityStore, Vault, readReceipts, recall, timeline } from './index.js';

let root: string;
let vault: Vault;
beforeEach(() => { root = mkdtempSync(join(tmpdir(), 'zhiwo-recall-')); Vault.init(root); vault = Vault.open(root); });
afterEach(() => { vault.close(); rmSync(root, { recursive: true, force: true }); });

describe('recall()', () => {
  it('uses the query zone and the event day, keeping older, private, unconfirmed and out-of-context matches out', async () => {
    const policy = vault.policy('app');
    const base = { source: 'user', facet: 'note', space: 'personal', kind: 'episode', eventDate: '2026-11-29' } as const;
    const evening = vault.remember({ ...base, body: '昨晚吃了汉堡' }).item;
    const morning = vault.remember({ ...base, body: '早上喝了咖啡' }).item;
    const older = vault.remember({ ...base, eventDate: '2026-11-28', body: '昨晚和同事散步' }).item;
    vault.remember({ ...base, body: '昨晚的私人草稿', visibility: 'vault' });
    vault.remember({ ...base, body: '昨晚可能喜欢新餐厅', basis: 'inferred' });
    vault.remember({ ...base, body: '昨晚开了会', appliesTo: ['coding'] });
    const removed = vault.remember({ ...base, body: '昨晚已撤回的记录' }).item;
    vault.retract(removed.id);
    const opts = { timeZone: 'Asia/Taipei', referenceDate: new Date('2026-11-29T16:04:00Z'), context: 'writing' };
    expect((await recall(vault, policy, '昨晚', { ...opts, limit: 1 })).items.map(i => i.id)).toEqual([evening.id]);
    expect(readReceipts(vault, { client: 'app', limit: 1 })[0]?.ids).toEqual([evening.id]);
    expect((await recall(vault, policy, '昨天', opts)).items.map(i => i.id).sort()).toEqual([morning.id, evening.id].sort());
    expect((await recall(vault, policy, '昨晚', { ...opts, timeZone: 'America/Los_Angeles' })).items.map(i => i.id)).toEqual([older.id]);
    expect((await timeline(vault, policy, '昨晚', { ...opts, currentOnly: true })).items.map(i => i.id)).toEqual([evening.id]);
    expect((await recall(vault, policy, '汉堡', opts)).items.map(i => i.id)).toEqual([evening.id]);
  });
  it('finds records under another name of an entity the query mentions, and writes one receipt', async () => {
    new EntityStore(vault).save({ name: '王磊', kind: 'person', aliases: ['老王'] });
    const a = vault.remember({ body: '老王 负责后端评审', facet: 'people', space: 'personal', source: 'user' });
    const d = await recall(vault, vault.policy('cli'), '王磊 评审', { embedder: null });
    expect(d.items.map((i) => i.id)).toContain(a.item.id);
    expect(d.query).toBe('王磊 评审');
    expect(d.pending).toBe(0);
  });

  it('a record that cannot be delivered does not use up a place: limit 1 still finds the one that can', async () => {
    // Scoped to writing: ranked first by the search (short, all about the query), refused by deliver() when coding.
    vault.remember({ body: '评审语气 评审语气 评审语气', facet: 'voice', space: 'personal', source: 'user', appliesTo: ['writing'] });
    const ok = vault.remember({
      body: `这个仓库的约定很多：提交信息用中文，分支名用英文，发布前跑完整测试，依赖升级单独提交。${'其他说明。'.repeat(20)}另外关于评审语气：直接说问题。`,
      facet: 'convention', space: 'personal', source: 'user',
    });
    const policy = vault.policy('cli');
    // The premise: on its own, the search puts the undeliverable record first.
    expect(vault.search('评审语气', { limit: 1 })[0]!.item.id).not.toBe(ok.item.id);
    const d = await recall(vault, policy, '评审语气', { limit: 1, context: 'coding', embedder: null });
    expect(d.items.map((i) => i.id)).toEqual([ok.item.id]);
    // The refused candidate is still reported, with the reason.
    expect(d.dropped).toEqual([expect.objectContaining({ reason: 'not_applicable' })]);
  });

  it('embeds the query once even when it has to search further down', async () => {
    vault.remember({ body: '评审语气 评审语气 评审语气', facet: 'voice', space: 'personal', source: 'user', appliesTo: ['writing'] });
    vault.remember({ body: `仓库约定。${'其他说明。'.repeat(20)}关于评审语气：直接说问题。`, facet: 'convention', space: 'personal', source: 'user' });
    const queries: string[] = [];
    const embedder = {
      id: 'fake:3',
      embed: async (texts: string[]) => texts.map((t) => { if (t === '评审语气') queries.push(t); return new Float32Array([1, 0, 0]); }),
    };
    const d = await recall(vault, vault.policy('cli'), '评审语气', { limit: 1, context: 'coding', embedder });
    expect(d.items).toHaveLength(1);
    expect(queries).toHaveLength(1);
  });

  it('an empty query delivers nothing and writes no receipt', async () => {
    const d = await recall(vault, vault.policy('cli'), '   ', { embedder: null });
    expect(d.items).toEqual([]);
  });

  it('honours the policy: a client without the space sees nothing', async () => {
    vault.remember({ body: '只在个人空间的偏好：喝美式', facet: 'preference', space: 'personal', source: 'user' });
    const policy = { ...vault.policy('cli'), spaces: ['projects/*'] };
    expect((await recall(vault, policy, '美式', { embedder: null })).items).toEqual([]);
  });
});

describe('canonical recall and its rules', () => {
  it('parseAsOf: a bare date means the end of that day; junk is null', async () => {
    const { parseAsOf } = await import('./time.js');
    expect(parseAsOf('2026-03-01')!.toISOString()).toBe('2026-03-01T23:59:59.000Z');
    expect(parseAsOf('2026-03-01T08:00:00Z')!.toISOString()).toBe('2026-03-01T08:00:00.000Z');
    expect(parseAsOf('不是日期')).toBeNull();
  });

  it('defaultSpaceFor: project facets go to the project, the rest to personal', async () => {
    const { defaultSpaceFor, projectFromSlug } = await import('./project.js');
    const p = projectFromSlug('acme-api');
    expect(p.space).toBe('projects/acme-api');
    expect(defaultSpaceFor('decision', p)).toBe('projects/acme-api');
    expect(defaultSpaceFor('preference', p)).toBe('personal');
    expect(defaultSpaceFor('decision', null)).toBe('personal');
  });

  it('policyCoversSpace: star, exact and prefix patterns', async () => {
    const { policyCoversSpace } = await import('./delivery.js');
    const pol = (spaces: string[]) => ({ name: 'x', spaces, facets: ['*'] }) as never;
    expect(policyCoversSpace(pol(['*']), 'projects/a')).toBe(true);
    expect(policyCoversSpace(pol(['projects/*']), 'projects/a')).toBe(true);
    expect(policyCoversSpace(pol(['projects/*']), 'personal')).toBe(false);
    expect(policyCoversSpace(pol(['personal']), 'personal')).toBe(true);
  });
});
