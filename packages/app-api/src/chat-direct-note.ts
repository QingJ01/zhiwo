import { createHash } from 'node:crypto';
import { appExtractionAllowed, policyCovers, type AppTurn, type Vault } from '@zhiwo/core';

/** Reconcile a user's explicit note or a no-model capture without a model, even after a crash. */
export function finishDirectAppNote(vault: Vault, turn: AppTurn): AppTurn | null {
  return vault.locked(() => {
    const { conversationId, turnId } = turn;
    const current = vault.sources.getAppTurn(conversationId, turnId);
    if (!current || current.instance !== turn.instance) return null;
    if (!current.directNoteId || current.extractionState !== 'pending') return current;
    const state = {
      digest: current.digest, state: current.extractionState, attempt: current.extractionAttempt, sourceGeneration: current.sourceGeneration,
    };
    const policy = vault.policy('app');
    if (!appExtractionAllowed(current)) {
      return vault.sources.updateAppTurnExtraction(conversationId, turnId, state, {
        state: 'canceled', error: '来源已关闭归档。',
      });
    }
    if (!policy.write || !policyCovers(policy, current.space, 'note')) {
      return vault.sources.updateAppTurnExtraction(conversationId, turnId, state, {
        state: 'blocked', error: '目前的来源或应用权限不允许保存为笔记。',
      });
    }

    const ownWords = current.segments.filter((part) => part.role === 'user').map((part) => part.text).join('\n');
    const reported = current.segments.some((part) => part.role === 'pasted');
    const body = current.segments.map((part) => part.role === 'pasted' ? `引述或粘贴：\n${part.text}` : part.text).join('\n');
    const heldFor = policy.trust === 'untrusted' ? 'untrusted-client:app'
      : policy.can?.write === false ? 'propose-only:app' : undefined;
    const key = createHash('sha256').update(`app-direct-note:${current.instance}`).digest('hex');
    const record = vault.rememberOnce({
      body,
      facet: 'note',
      space: current.space,
      basis: reported ? 'observed' : 'stated',
      source: reported || heldFor ? 'agent:app' : 'user',
      evidence: [{ ref: current.sourceRef, quote: ownWords || undefined, at: current.acceptedAt }],
      heldFor,
      observedAt: current.acceptedAt,
    }, { key, id: current.directNoteId });

    if (!record.recordId || !record.revision) {
      return vault.sources.updateAppTurnExtraction(conversationId, turnId, state, {
        state: 'blocked', error: '笔记已修改或移除，待核对。',
      });
    }
    const receipt = record.item?.status === 'hypothesis' || record.action === 'held' ? '已收下，笔记待确认。' : '已存为笔记。';
    return vault.sources.updateAppTurnExtraction(conversationId, turnId, state, {
      state: 'done', receipt,
      cards: [{ id: record.recordId, rev: record.revision, action: record.action }],
    });
  });
}
