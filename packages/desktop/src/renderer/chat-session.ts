import { useCallback, useEffect, useRef, useState } from 'react';
import type { AppChatHistory, AppChatIntent, AppChatTurn, AppChatTurnInput } from '@zhiwo/app-api';

interface Conversation {
  conversationId: string;
  incognito: boolean;
}

interface Submission {
  input: AppChatTurnInput;
  sentAt: string;
  error?: string;
}

interface Foreground {
  conversation: Conversation;
  turnId: string;
  intent: AppChatIntent;
}

const messageOf = (error: unknown) => error instanceof Error ? error.message : String(error);
const newConversationId = () => `chat-${crypto.randomUUID()}`;
const emptyHistory = (conversationId: string): AppChatHistory => ({ conversationId, turns: [], legacyMessages: [] });
const generating = (turn: AppChatTurn) => turn.intent === 'ask' && turn.status === 'accepted';

function mergeTurn(history: AppChatHistory, turn: AppChatTurn): AppChatHistory {
  const previous = history.turns.find((item) => item.turnId === turn.turnId);
  if (!previous) return { ...history, turns: [...history.turns, turn] };
  // A lifecycle notification can follow a newer archive read. Keep the latest cards until the next source read.
  if (turn.extraction === 'pending' && !['not_requested', 'pending'].includes(previous.extraction)) {
    return { ...history, turns: history.turns.map((item) => item !== previous ? item : {
      ...turn,
      extraction: previous.extraction,
      extractionError: previous.extractionError,
      cardRefs: previous.cardRefs,
      savedCards: previous.savedCards,
      hypothesisCards: previous.hypothesisCards,
    }) };
  }
  return { ...history, turns: history.turns.map((item) => item === previous ? turn : item) };
}

export function useChatSession(vaultRoot: string, refreshPulse: () => void) {
  const [conversation, setConversation] = useState<Conversation>(() => ({ conversationId: newConversationId(), incognito: false }));
  const [history, setHistory] = useState(() => emptyHistory(conversation.conversationId));
  const [submissions, setSubmissions] = useState<Record<string, Submission>>({});
  const [previews, setPreviews] = useState<Record<string, string>>({});
  const [pending, setPending] = useState<Foreground>();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const current = useRef(conversation);
  const mounted = useRef(false);
  const foreground = useRef<Foreground | undefined>(undefined);
  const latestRead = useRef(0);
  const generation = useRef(0);
  const sequences = useRef(new Map<string, number>());
  const lookupIds = useRef(new Set<string>());

  const isCurrent = useCallback((expected: Conversation) => mounted.current && current.current === expected, []);
  const release = useCallback((request: Foreground) => {
    if (foreground.current !== request) return;
    foreground.current = undefined;
    setPending(undefined);
  }, []);

  const applyTurn = useCallback((expected: Conversation, turn: AppChatTurn) => {
    if (!isCurrent(expected)) return;
    if (turn.intent === 'lookup' && !turn.incognito) lookupIds.current.add(turn.turnId);
    setHistory((previous) => mergeTurn(previous, turn));
    setSubmissions((previous) => {
      if (!previous[turn.turnId]) return previous;
      const next = { ...previous };
      delete next[turn.turnId];
      return next;
    });
    if (generating(turn)) return;
    const request = foreground.current;
    if (request?.turnId === turn.turnId) release(request);
    setPreviews((previous) => previous[turn.turnId] ? { ...previous, [turn.turnId]: '' } : previous);
  }, [isCurrent, release]);

  const refreshHistory = useCallback(async (expected: Conversation) => {
    const bridge = window.zhiwo;
    if (!bridge || !vaultRoot) return;
    const read = ++latestRead.current;
    try {
      const [snapshot, lookups] = await Promise.all([
        bridge.getChatHistory({ vaultRoot, input: expected }),
        Promise.all([...lookupIds.current].map((turnId) => bridge.getChatTurn({ vaultRoot, input: { ...expected, turnId } }))),
      ]);
      if (!isCurrent(expected) || latestRead.current !== read) return;
      setHistory(lookups.reduce((state, turn) => turn ? mergeTurn(state, turn) : state, snapshot));
      setSubmissions((previous) => {
        if (!snapshot.turns.some((turn) => previous[turn.turnId])) return previous;
        const next = { ...previous };
        for (const turn of snapshot.turns) delete next[turn.turnId];
        return next;
      });
      const request = foreground.current;
      if (request) {
        const found = snapshot.turns.find((turn) => turn.turnId === request.turnId);
        if (found && !generating(found)) release(request);
      }
    } catch (err) {
      if (isCurrent(expected) && latestRead.current === read) setError(messageOf(err));
    } finally {
      if (isCurrent(expected) && latestRead.current === read) setLoading(false);
    }
  }, [isCurrent, release, vaultRoot]);

  const newConversation = useCallback((incognito: boolean, conversationId = newConversationId()) => {
    const previous = current.current;
    if (previous.incognito) {
      void window.zhiwo?.discardIncognitoChat({ vaultRoot, input: { conversationId: previous.conversationId } }).catch(() => {});
    }
    const next = { conversationId, incognito };
    current.current = next;
    foreground.current = undefined;
    sequences.current.clear();
    lookupIds.current.clear();
    setConversation(next);
    setHistory(emptyHistory(conversationId));
    setSubmissions({});
    setPreviews({});
    setPending(undefined);
    setError('');
    setLoading(true);
    void refreshHistory(next);
  }, [refreshHistory, vaultRoot]);

  useEffect(() => {
    const bridge = window.zhiwo;
    if (!bridge || !vaultRoot) return;
    mounted.current = true;
    const unsubscribe = bridge.onChatTurnEvent((event) => {
      if (event.vaultRoot !== vaultRoot || event.generation < generation.current) return;
      if (event.generation > generation.current) {
        const hadConnection = generation.current > 0;
        generation.current = event.generation;
        sequences.current.clear();
        if (hadConnection) lookupIds.current.clear();
        setPreviews({});
        if (hadConnection && current.current.incognito) {
          newConversation(true);
          setError('对话工作进程已重启，请开始新的无痕对话');
        }
      }
      const expected = current.current;
      if ('conversationId' in event && (event.conversationId !== expected.conversationId || event.incognito !== expected.incognito)) return;
      const key = 'turnId' in event ? event.turnId : event.type;
      if (event.sequence <= (sequences.current.get(key) ?? 0)) return;
      sequences.current.set(key, event.sequence);
      if (event.type === 'answer.delta') {
        setPreviews((previous) => ({ ...previous, [event.turnId]: `${event.reset ? '' : previous[event.turnId] ?? ''}${event.delta}` }));
        return;
      }
      if ('turn' in event) applyTurn(expected, event.turn);
      if ('incognito' in event && !event.incognito) refreshPulse();
      void refreshHistory(expected);
    });
    // Subscribe first. A read after a lost notification still sees what actually reached the source.
    void refreshHistory(current.current);
    return () => {
      unsubscribe();
      mounted.current = false;
      latestRead.current += 1;
      const expected = current.current;
      if (expected.incognito) {
        void bridge.discardIncognitoChat({ vaultRoot, input: { conversationId: expected.conversationId } }).catch(() => {});
      }
    };
  }, [applyTurn, newConversation, refreshHistory, refreshPulse, vaultRoot]);

  const runningAsk = history.turns.find(generating);
  const busy = !vaultRoot || loading || Boolean(pending || runningAsk);

  const runTurn = async (turnId: string, intent: AppChatIntent, submission?: AppChatTurnInput) => {
    const bridge = window.zhiwo;
    if (!bridge || busy || foreground.current) return false;
    const expected = current.current;
    const request = { conversation: expected, turnId, intent };
    foreground.current = request;
    setPending(request);
    setError('');
    setPreviews((previous) => ({ ...previous, [turnId]: '' }));
    if (submission) setSubmissions((previous) => ({
      ...previous, [turnId]: { input: submission, sentAt: previous[turnId]?.sentAt ?? new Date().toISOString() },
    }));
    const key = { vaultRoot, input: { ...expected, turnId } };
    try {
      const turn = submission ? await bridge.submitChatTurn({ vaultRoot, input: submission }) : await bridge.retryChatTurn(key);
      if (turn && foreground.current === request) applyTurn(expected, turn);
      if (!turn) {
        if (isCurrent(expected)) setError('这条记录已不可用');
        release(request);
      }
    } catch (err) {
      if (!isCurrent(expected) || foreground.current !== request) return true;
      // IPC can fail after the durable write. Recover that result before offering the same-ID retry.
      const existing = await bridge.getChatTurn(key).catch(() => null);
      if (!isCurrent(expected) || foreground.current !== request) return true;
      if (existing) {
        applyTurn(expected, existing);
      } else {
        const failure = messageOf(err);
        if (submission) setSubmissions((previous) => ({ ...previous, [turnId]: { ...previous[turnId], error: failure } }));
        else setError(failure);
        release(request);
      }
    } finally {
      if (isCurrent(expected)) void refreshHistory(expected);
    }
    return true;
  };

  const send = (submission: Omit<AppChatTurnInput, 'conversationId' | 'turnId' | 'incognito'>) => {
    if (!window.zhiwo || busy || foreground.current) return false;
    const turnId = crypto.randomUUID();
    void runTurn(turnId, submission.intent, { ...current.current, ...submission, turnId });
    return true;
  };

  const stop = async (turnId: string) => {
    const expected = current.current;
    try {
      const turn = await window.zhiwo?.stopChatTurn({ vaultRoot, input: { ...expected, turnId } });
      if (turn) applyTurn(expected, turn);
      if (isCurrent(expected)) void refreshHistory(expected);
    } catch (err) {
      if (isCurrent(expected)) setError(messageOf(err));
    }
  };

  const changeExtraction = async (turnId: string, operation: 'retry' | 'cancel') => {
    const expected = current.current;
    if (expected.incognito) return;
    try {
      await window.zhiwo?.retryChatExtraction({ vaultRoot, input: { conversationId: expected.conversationId, turnId, operation } });
      if (isCurrent(expected)) void refreshHistory(expected);
    } catch (err) {
      if (isCurrent(expected)) setError(messageOf(err));
    }
  };

  return {
    conversation, history, previews, submissions, busy, loading, error, setError, newConversation,
    send, runTurn, stop, changeExtraction,
    refresh: () => refreshHistory(current.current),
    stopTurnId: pending?.intent === 'ask' ? pending.turnId : runningAsk?.turnId,
  };
}
