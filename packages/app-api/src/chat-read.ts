import { deliver, deviceTimeZone, embedderFromEnv, modelEnvironmentForVault, recall, type AppTurnMemoryRef, type Item, type Vault } from '@zhiwo/core';
import type { AppRuntimeHooks } from './types.js';

export const LOOKUP_PREFIX = /^(?:[?？]\s*|\/(?:找|recall|search)(?:\s+|$))/i;

export function lookupReply(query: string, items: Item[]): string {
  if (!query) return '输入关键词即可检索记忆。';
  if (!items.length) return `没有找到和「${query}」相关的记忆。`;
  return [`找到 ${items.length} 条相关记忆：`, '', ...items.map((i) => `- **${i.title}**（${i.space} · ${i.facet}）：${i.body}`)].join('\n');
}

export async function lookup(hooks: AppRuntimeHooks, vault: Vault, query: string, opts: {
  timeZone?: string;
  referenceDate?: Date;
  incognito?: boolean;
  context?: string;
  localOnly?: boolean;
}) {
  const env = modelEnvironmentForVault(vault.root);
  const embedder = opts.incognito ? null : embedderFromEnv(env, hooks.fetchImpl);
  const found = await recall(vault, vault.policy('app'), query, {
    timeZone: opts.timeZone ?? deviceTimeZone(),
    referenceDate: opts.referenceDate,
    context: opts.context,
    limit: 8,
    receipt: false,
    embedder: opts.localOnly && !embedder?.local ? null : embedder,
  });
  const refs = found.items.map((item) => ({ id: item.id, rev: item.rev ?? 1 }));
  const usedMemories = visibleReads(vault, refs, opts.context, {
    tool: 'recall', query: found.query, receipt: !opts.incognito && Boolean(found.query),
  });
  return {
    usedMemories,
    reply: lookupReply(query, usedMemories),
    degraded: found.degraded ? '向量检索暂不可用，已使用关键词检索。' : undefined,
  };
}

export function visibleReads(vault: Vault, refs: AppTurnMemoryRef[], context?: string, opts?: { tool: string; query?: string; receipt: boolean }): Item[] {
  if (!refs.length && !opts?.receipt) return [];
  const hits = refs.flatMap((ref) => {
    const hit = vault.getCurrent(ref.id);
    return hit && (hit.item.rev ?? 1) === ref.rev ? [{ ...hit, score: 0 }] : [];
  });
  return deliver(vault, vault.policy('app'), hits, { tool: 'app-chat-history', context, receipt: false, ...opts }).items;
}
