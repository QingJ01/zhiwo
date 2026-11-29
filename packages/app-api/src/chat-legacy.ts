import { randomUUID } from 'node:crypto';
import {
  Vault, compileSessionOrPack, completeJSON, defaultSpaceFor, embedderFromEnv, extract, isLlmConfigured,
  isLlmLocal, modelEnvironmentForVault, recall, redact, renderItem, streamChat, type Item, type Turn,
} from '@zhiwo/core';
import { LOOKUP_PREFIX, lookup } from './chat-read.js';
import { resolveVaultRoot, withVault } from './context.js';
import type { AppChatEvent, AppChatTurn, AppChatTurnInput, AppRuntimeHooks, ChatMessageInput, ChatTurnResult } from './types.js';

export async function listAppChats(hooks: AppRuntimeHooks) {
  return withVault(hooks, (vault) => vault.sources.listAppChats());
}

export async function getAppChat(hooks: AppRuntimeHooks, id: string) {
  return withVault(hooks, (vault) => vault.sources.getAppChat(id));
}

export async function streamAppChat(
  hooks: AppRuntimeHooks,
  opts: {
    conversationId?: string;
    messages: ChatMessageInput[];
    incognito?: boolean;
    context?: string;
    cwd?: string;
  },
  onDelta: (delta: string) => void = () => {},
  submitNative: (input: AppChatTurnInput, onEvent?: (event: AppChatEvent) => void) => Promise<AppChatTurn>,
): Promise<ChatTurnResult> {
  const conversationId = opts.conversationId?.trim() || `chat-${new Date().toISOString().slice(0, 10)}-${randomUUID().slice(0, 8)}`;
  const incognito = Boolean(opts.incognito);
  const lastUser = redact([...opts.messages].reverse().find((m) => m.role === 'user')?.content.trim() ?? '').text;
  if (!lastUser) throw new Error('消息内容不能为空');

  if (LOOKUP_PREFIX.test(lastUser)) {
    const run = async (vault: Vault) => {
      const localOnly = !incognito && vault.sources.getAppChatSources(conversationId).some((source) => source.localOnly);
      const result = await lookup(hooks, vault, lastUser.replace(LOOKUP_PREFIX, '').trim(), { context: opts.context, incognito, localOnly });
      onDelta(result.reply);
      return {
        ...result, conversationId, savedCards: [], hypothesisCards: [],
        offlineMode: !isLlmConfigured(modelEnvironmentForVault(vault.root)), incognito,
      };
    };
    if (!incognito) return withVault(hooks, run);
    const vault = Vault.openMemoryView(resolveVaultRoot(hooks));
    try { return await run(vault); } finally { vault.close(); }
  }

  const submit = async (intent: 'ask' | 'capture') => {
    let streamed = false;
    const turn = await submitNative({
      conversationId, turnId: randomUUID(), intent, incognito,
      parts: [{ kind: 'typed', text: lastUser }], context: opts.context, cwd: opts.cwd,
    }, (event) => {
      if (event.type === 'answer.delta') {
        streamed = true;
        onDelta(event.delta);
      }
    });
    if (turn.error && !incognito) throw new Error(turn.error);
    const reply = turn.reply || turn.error || '';
    if (!streamed) onDelta(reply);
    return { ...turn, reply };
  };
  if (incognito) return submit('ask');

  return withVault(hooks, async (vault) => {
    const policy = vault.policy('app');
    const env = modelEnvironmentForVault(vault.root);

    if (vault.sources.listAppTurns(conversationId).length) return submit(isLlmConfigured(env) ? 'ask' : 'capture');

    if (!isLlmConfigured(env)) {
      const space = defaultSpaceFor('note', null);
      const saved = vault.remember({
        body: lastUser,
        facet: 'note',
        space,
        basis: 'stated',
        source: 'user',
      });
      const held = saved.item.status === 'hypothesis';
      const reply = held ? '已收下，笔记待确认。'
        : `未配置 LLM，已直接记为你的笔记（${saved.item.space} · ${saved.item.id}）。输入「? 关键词」可直接检索。`;
      onDelta(reply);
      return {
        conversationId,
        reply,
        usedMemories: [],
        savedCards: held ? [] : [saved.item],
        hypothesisCards: held ? [saved.item] : [],
        offlineMode: true,
        incognito: false,
      };
    }

    const source = vault.sources.get('app', conversationId);
    if (source && (source.visibility === 'vault' || (source.localOnly && !isLlmLocal(env)))) {
      throw new Error('当前来源的隐私设置不允许使用已配置的模型。');
    }
    const now = new Date();
    const embedder = embedderFromEnv(env, hooks.fetchImpl);
    const compiled = compileSessionOrPack(vault, policy, {
      cwd: opts.cwd,
      context: opts.context,
      receipt: false,
      now,
    });
    const recalled = await recall(vault, policy, lastUser, {
      context: opts.context,
      limit: 8,
      receipt: true,
      embedder: source?.localOnly && !embedder?.local ? null : embedder,
    });

    const compiledIds = new Set(compiled.ids);
    const extraHits = recalled.items.filter((i) => !compiledIds.has(i.id));
    const usedMap = new Map<string, Item>();
    for (const id of compiled.ids) {
      const hit = vault.get(id)?.item;
      if (hit) usedMap.set(hit.id, hit);
    }
    for (const i of recalled.items) usedMap.set(i.id, i);

    const sysParts = [
      '你是知我 Zhiwo 个人上下文助手。所有回答严格基于下面提供给你的用户档案与记忆，不得编造不存在的个人事实；回答简洁直接、符合用户的表达偏好。',
      `### 已编译的自我模型与工作集\n${compiled.text || '（暂无）'}`,
      ...(extraHits.length
        ? [`### 本轮问题召回的相关记忆\n${extraHits.map((i) => `- [${i.id}] ${renderItem(i, { now })}`).join('\n')}`]
        : []),
    ];

    const previous = source?.turns.filter((t): t is Turn & { role: 'user' | 'assistant' } => t.role !== 'pasted') ?? [];
    const res = await streamChat(
      [{ role: 'system', content: sysParts.join('\n\n') }, ...previous.map((t) => ({ role: t.role, content: t.text })), { role: 'user', content: lastUser }],
      onDelta,
      { fetchImpl: hooks.fetchImpl, env },
    );

    const savedCards: Item[] = [];
    const hypothesisCards: Item[] = [];
    const nowIso = new Date().toISOString();
    const committed = vault.locked(() => {
      const latest = vault.sources.get('app', conversationId);
      if ((source && !latest) || latest?.visibility === 'vault' || (latest?.localOnly && !isLlmLocal(env))) return null;
      const ingestRes = vault.sources.ingest({
        id: conversationId,
        client: 'app',
        channel: 'api',
        kind: 'chat',
        fidelity: 'verbatim',
        occurredAt: latest?.occurredAt ?? nowIso,
        updatedAt: nowIso,
        cwd: opts.cwd,
        space: latest?.space ?? defaultSpaceFor('note', null),
        conversation: conversationId,
        ended: false,
      }, [
        ...(latest?.turns ?? []),
        { role: 'user', text: lastUser, at: nowIso },
        ...(res.text.trim() ? [{ role: 'assistant' as const, text: res.text.trim(), at: nowIso }] : []),
      ]);
      return ingestRes.source;
    });

    if (committed?.extract) {
      try {
        const turnTranscript = `用户：${lastUser}\n助手：${res.text}`;
        const latestEnv = modelEnvironmentForVault(vault.root);
        const latest = vault.sources.get('app', conversationId);
        const policy = vault.policy('app');
        const embedder = embedderFromEnv(latestEnv, hooks.fetchImpl);
        if (!latest?.extract || latest.visibility === 'vault' || (latest.localOnly && !isLlmLocal(latestEnv))) {
          throw new Error('当前来源的隐私设置不允许归档。');
        }
        const ext = await extract(vault, turnTranscript, {
          space: latest.space,
          source: 'agent:app',
          sourceRef: `source:app:${latest.id}`,
          policy,
          heldFor: policy.trust === 'untrusted' ? 'untrusted-client:app' : policy.can?.write === false ? 'propose-only:app' : undefined,
          ownWords: lastUser,
          embedder: latest.localOnly && !embedder?.local ? null : embedder,
          llm: (prompt, o) => completeJSON(prompt, { ...o, fetchImpl: hooks.fetchImpl, env: latestEnv }),
        });
        for (const o of ext.outcomes) {
          if (!o.item) continue;
          if (o.action === 'created' && o.item.status === 'active') savedCards.push(o.item);
          else if (o.item.status === 'hypothesis') hypothesisCards.push(o.item);
        }
      } catch {
        /* extraction failure never aborts a chat turn */
      }
    }

    return {
      conversationId,
      reply: res.text,
      usedMemories: [...usedMap.values()],
      savedCards,
      hypothesisCards,
      offlineMode: false,
      incognito: false,
      degraded: recalled.degraded,
    };
  });
}
