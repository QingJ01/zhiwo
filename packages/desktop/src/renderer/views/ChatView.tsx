import { useEffect, useRef, useState } from 'react';
import type { AppChatPart, AppChatSummary, AppChatTurn, AppChatTurnInput } from '@zhiwo/app-api';
import { FACET_LABELS, VISIBILITY_LABELS, fmtTime, rpc } from '../api';
import { chatIntent, chatParts, draftText, editDraft, replaceDraft, type ChatComposeMode } from '../chat-draft';
import { useChatSession } from '../chat-session';
import type { ChatCardAction } from '../../shared/chat';

interface ChatTurn {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  result?: AppChatTurn;
  input?: AppChatTurnInput;
  error?: string;
}

interface ChatViewProps {
  pulse: any;
  onRefreshPulse: () => void;
  onNavigate: (tab: 'chat' | 'governance' | 'memories' | 'connect', sub?: string) => void;
}

function ArchiveStatus({ turn, onAction }: { turn: AppChatTurn; onAction: (operation: 'retry' | 'cancel') => void }) {
  if (turn.incognito) return null;
  const { extraction, extractionError, cardRefs, savedCards, hypothesisCards } = turn;
  const hasCards = savedCards.length > 0 || hypothesisCards.length > 0;
  const waiting = extraction === 'pending' || extraction === 'running';
  const retryable = extraction === 'failed' || extraction === 'blocked';
  const label: Record<AppChatTurn['extraction'], string> = {
    pending: '待归档',
    running: '正在归档…',
    done: hasCards ? '' : cardRefs.length ? '原归档卡片已变更' : '已整理，没有新增记忆',
    failed: '归档失败',
    blocked: '归档受阻',
    skipped: hasCards ? '' : '仅保存来源',
    canceled: '已跳过归档',
    not_requested: '',
  };
  if (!label[extraction]) return null;
  return (
    <div className="row" aria-live="polite">
      <span className={retryable ? 'pill warn' : 'muted'}>{label[extraction]}</span>
      {extractionError && <span className="muted">{extractionError}</span>}
      {retryable && <button className="btn sm" onClick={() => onAction('retry')}>重试归档</button>}
      {(waiting || retryable) && <button className="btn sm" onClick={() => onAction('cancel')}>跳过归档</button>}
    </div>
  );
}

export function ChatView({ pulse, onRefreshPulse, onNavigate }: ChatViewProps) {
  const vaultRoot: string = pulse?.vaultRoot ?? '';
  const chat = useChatSession(vaultRoot, onRefreshPulse);
  const { conversation, history, busy, previews, submissions } = chat;
  const { incognito } = conversation;
  const [draft, setDraft] = useState<AppChatPart[]>([]);
  const [contextFilter, setContextFilter] = useState('');
  const [expandedMemTurn, setExpandedMemTurn] = useState<Record<string, boolean>>({});
  const [cardActions, setCardActions] = useState<Record<string, string>>({});
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyList, setHistoryList] = useState<AppChatSummary[]>([]);
  const [connectBusy, setConnectBusy] = useState<string | null>(null);
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const currentConversation = useRef(conversation);
  currentConversation.current = conversation;
  const input = draftText(draft);

  useEffect(() => {
    bodyRef.current?.scrollTo({ top: bodyRef.current.scrollHeight, behavior: 'smooth' });
  }, [history, previews, submissions]);

  const loadHistory = async () => {
    if (!vaultRoot || incognito) return;
    const expected = currentConversation.current;
    try {
      const list = await window.zhiwo?.listChatHistory(vaultRoot);
      if (list && currentConversation.current === expected) setHistoryList(list);
    } catch (e) {
      if (currentConversation.current === expected) chat.setError(e instanceof Error ? e.message : String(e));
    }
  };

  const switchConversation = (nextIncognito = incognito, id?: string) => {
    chat.newConversation(nextIncognito, id);
    setDraft([]);
    setContextFilter('');
    setCardActions({});
    setExpandedMemTurn({});
    setHistoryOpen(false);
  };

  const sendMessage = (suggestion?: { text: string; intent: 'ask' | 'lookup' }, mode: ChatComposeMode | 'note' = 'auto') => {
    const parts: AppChatPart[] = suggestion ? [{ kind: 'typed', text: suggestion.text }] : chatParts(draft);
    if (!draftText(parts).trim() || (incognito && (mode === 'note' || mode === 'source'))) return;
    const followUp = history.turns.at(-1)?.intent === 'ask';
    const intent = suggestion?.intent ?? (mode === 'note' ? 'capture' : chatIntent(parts, mode, followUp));
    const sent = chat.send({
      parts,
      intent,
      context: contextFilter.trim() || undefined,
      sourceOnly: intent === 'capture' && mode === 'source',
      directNote: mode === 'note',
    });
    if (sent && !suggestion) setDraft([]);
  };

  const actCard = async (turnId: string, itemId: string, action: ChatCardAction['action']) => {
    if (incognito) return;
    const expected = currentConversation.current;
    try {
      await window.zhiwo?.actOnChatCard({ vaultRoot, itemId, action });
      if (currentConversation.current !== expected) return;
      const labels: Record<ChatCardAction['action'], string> = {
        confirm: '已确认',
        retract: '已撤回',
        forget: '已撤销并遗忘',
        vault: '已转为仅归档',
        pin: '已置顶',
      };
      setCardActions((previous) => ({ ...previous, [`${turnId}:${itemId}`]: labels[action] }));
      onRefreshPulse();
      void chat.refresh();
    } catch (e) {
      if (currentConversation.current === expected) chat.setError(e instanceof Error ? e.message : String(e));
    }
  };

  const quickConnect = async (target: string) => {
    setConnectBusy(target);
    try {
      await rpc('applyAgentConnect', { target });
      onRefreshPulse();
    } catch (e) {
      chat.setError(e instanceof Error ? e.message : String(e));
    } finally {
      setConnectBusy(null);
    }
  };

  const llmConfigured = Boolean(pulse?.llmConfigured);
  const turns: ChatTurn[] = history.legacyMessages.map((message, index) => ({ ...message, id: `legacy-${index}` }));
  const entries = [
    ...history.turns.map((result) => ({ turnId: result.turnId, sentAt: result.acceptedAt, result })),
    ...Object.values(submissions).map((submission) => ({ turnId: submission.input.turnId, ...submission })),
  ];
  for (const entry of entries.sort((a, b) => a.sentAt.localeCompare(b.sentAt))) {
    if ('result' in entry) {
      const result = entry.result;
      turns.push({ id: `u-${result.turnId}`, role: 'user', content: result.input });
      const content = result.reply || result.error || previews[result.turnId] || (
        result.status === 'accepted' && result.intent === 'ask' ? '正在生成回答…'
          : result.status === 'cancelled' ? '已停止回答' : '已收下'
      );
      turns.push({ id: result.turnId, role: 'assistant', content, result });
    } else {
      turns.push({ id: `u-${entry.turnId}`, role: 'user', content: draftText(entry.input.parts) });
      const waiting = entry.input.intent === 'ask' ? '正在发送问题…' : entry.input.intent === 'lookup' ? '正在检索…' : '正在收下…';
      turns.push({ id: entry.turnId, role: 'assistant', content: previews[entry.turnId] || waiting, input: entry.input, error: entry.error });
    }
  }

  return (
    <div className="chat-shell">
      <div className="chat-top">
        <div className="row">
          <button className="btn sm" onClick={() => switchConversation()}>+ 新对话</button>
          <button
            className="btn sm"
            disabled={incognito || !vaultRoot}
            onClick={() => {
              const next = !historyOpen;
              setHistoryOpen(next);
              if (next) void loadHistory();
            }}
          >历史会话</button>
          <input
            className="input"
            style={{ width: 150, padding: '4px 8px', fontSize: 12 }}
            placeholder="情境标签（可选）"
            value={contextFilter}
            onChange={(e) => setContextFilter(e.target.value)}
          />
        </div>
        <div className="row">
          <span className={`pill ${llmConfigured ? 'ok' : 'muted'}`}>
            {llmConfigured ? (pulse?.llmLocal ? '本地 LLM' : '对话模式') : '无 LLM 笔记/检索模式'}
          </span>
          <label className="row" style={{ cursor: 'pointer' }}>
            <input type="checkbox" checked={incognito} onChange={(e) => switchConversation(e.target.checked)} />
            <span className="muted" style={{ fontWeight: incognito ? 700 : 400, color: incognito ? 'var(--warn)' : undefined }}>
              {incognito ? '无痕开启' : '无痕'}
            </span>
          </label>
        </div>
      </div>

      {historyOpen && !incognito && (
        <div className="overlay" onClick={() => setHistoryOpen(false)}>
          <div className="drawer" onClick={(e) => e.stopPropagation()}>
            <div className="between">
              <h3 className="title-md">桌面端历史对话（app）</h3>
              <button className="btn sm" onClick={() => setHistoryOpen(false)}>关闭</button>
            </div>
            {historyList.length === 0 ? (
              <div className="muted">还没有保存过桌面对话。</div>
            ) : (
              <div className="col">
                {historyList.map((s) => (
                  <button
                    key={s.conversationId}
                    className="card-flat col"
                    style={{ textAlign: 'left', cursor: 'pointer' }}
                    onClick={() => switchConversation(false, s.conversationId)}
                  >
                    <div className="between">
                      <strong>{s.title || s.conversationId}</strong>
                      <span className="muted">{fmtTime(s.updatedAt)}</span>
                    </div>
                    <div className="muted">{s.turnCount} 条</div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      <div className="chat-body" ref={bodyRef}>
        <div className="chat-center">
          {chat.loading && <div className="muted">正在读取会话…</div>}
          {turns.length === 0 && !chat.loading && (
            <>
              <div className="col" style={{ marginTop: 10 }}>
                <h2 className="title-lg">你好，我是知我 Zhiwo</h2>
                <div className="muted">随手记下想法，或从本机资料库查找过往的记忆。</div>
              </div>

              <div className="grid-3">
                <div className="card col" style={{ cursor: 'pointer' }} onClick={() => onNavigate('governance', 'inbox')}>
                  <div className="muted">今日采集</div>
                  <div style={{ fontSize: 22, fontWeight: 700 }}>{pulse?.capturedToday ?? 0} 段对话</div>
                  <div className="muted">{pulse?.pendingCount ?? 0} 条待确认 / 待治理 →</div>
                </div>
                <div className="card col" style={{ cursor: 'pointer' }} onClick={() => onNavigate('governance', 'obs')}>
                  <div className="muted">今日被读取</div>
                  <div style={{ fontSize: 22, fontWeight: 700 }}>{pulse?.readsToday ?? 0} 次</div>
                  <div className="muted">来自 {pulse?.clientsToday ?? 0} 个 AI 客户端 · 查看审计 →</div>
                </div>
                <div className="card col" style={{ cursor: 'pointer' }} onClick={() => onNavigate('memories')}>
                  <div className="muted">状态与队列</div>
                  <div style={{ fontSize: 22, fontWeight: 700 }}>
                    {pulse?.queuePending || pulse?.pipelinePending ? `${(pulse?.queuePending ?? 0) + (pulse?.pipelinePending ?? 0)} 待抽` : '全部就绪'}
                  </div>
                  <div className="muted">
                    {pulse?.proposedNow ? '有一份 now.md 更新建议' : pulse?.nowStale ? 'now.md 已超过 7 天未更新' : '资料库运转正常'}
                  </div>
                </div>
              </div>

              {(pulse?.unconnectedTools?.length > 0 || pulse?.outdatedTools?.length > 0) && (
                <div className="card col" style={{ borderColor: 'var(--brand)' }}>
                  <div className="between">
                    <div>
                      <strong>发现本机已安装的 AI 工具尚未接入 Zhiwo</strong>
                      <div className="muted">点击一下即可写入 MCP / 上下文注入与采集配置，无需手动编辑 JSON。</div>
                    </div>
                    <button className="btn sm" onClick={() => onNavigate('connect')}>前往连接中心</button>
                  </div>
                  <div className="row">
                    {(pulse.unconnectedTools ?? []).map((t: any) => (
                      <button
                        key={t.target}
                        className="btn pri sm"
                        disabled={connectBusy === t.target}
                        onClick={() => void quickConnect(t.target)}
                      >{connectBusy === t.target ? '接入中…' : `一键接入 ${t.label}`}</button>
                    ))}
                    {(pulse.outdatedTools ?? []).map((label: string) => (
                      <span key={label} className="pill warn">{label} 路径过期</span>
                    ))}
                  </div>
                </div>
              )}

              <div className="row">
                <button className="btn sm" onClick={() => setDraft([{ kind: 'typed', text: '我习惯先用纸画草图' }])}>试写一条速记</button>
                <button className="btn sm" disabled={busy} onClick={() => sendMessage({ text: '回顾一下我最近在推进的项目决定与偏好', intent: 'ask' })}>回顾最近推进与偏好</button>
                <button className="btn sm" disabled={busy} onClick={() => sendMessage({ text: '? 决定', intent: 'lookup' })}>? 检索最近决定</button>
              </div>
            </>
          )}

          {turns.map((turn) => (
            <div key={turn.id} className="col" style={{ gap: 6 }}>
              <div className={turn.role === 'user' ? 'msg-user' : 'msg-assistant'}>{turn.error ? '发送未确认' : turn.content}</div>
              {turn.error && turn.input && (
                <div className="row">
                  <span className="pill warn">{turn.error}</span>
                  <button className="btn sm" disabled={busy} onClick={() => void chat.runTurn(turn.id, turn.input!.intent, turn.input)}>重试发送</button>
                </div>
              )}
              {turn.result?.intent === 'ask' && ['interrupted', 'failed'].includes(turn.result.status) && (
                <div className="row">
                  {!turn.result.error && <span className="muted">{turn.result.status === 'interrupted' ? '回答已中断' : '回答失败'}</span>}
                  <button className="btn sm" disabled={busy} onClick={() => void chat.runTurn(turn.id, 'ask')}>重试回答</button>
                </div>
              )}
              {turn.result?.degraded && <div className="muted">检索降级提示：{turn.result.degraded}</div>}
              {turn.result && <ArchiveStatus turn={turn.result} onAction={(operation) => void chat.changeExtraction(turn.id, operation)} />}

              {Boolean(turn.result?.usedMemories.length) && (
                <div>
                  <button
                    className="btn sm"
                    onClick={() => setExpandedMemTurn((p) => ({ ...p, [turn.id]: !p[turn.id] }))}
                  >
                    {expandedMemTurn[turn.id] ? '⌃' : '⌄'} {turn.result?.intent === 'lookup' ? '检索到' : '用到了'} {turn.result?.usedMemories.length} 条记忆
                  </button>
                  {expandedMemTurn[turn.id] && (
                    <div className="col" style={{ marginTop: 6 }}>
                      {turn.result?.usedMemories.map((m) => (
                        <div key={m.id} className="card-flat col">
                          <div className="between">
                            <div className="row">
                              <strong>{m.title}</strong>
                              <span className="pill muted">{FACET_LABELS[m.facet] ?? m.facet}</span>
                              <span className="pill muted">{m.space}</span>
                              <span className="pill muted">{VISIBILITY_LABELS[m.visibility] ?? m.visibility}</span>
                            </div>
                            {!incognito && <div className="row">
                              {cardActions[`${turn.id}:${m.id}`] ? (
                                <span className="pill ok">{cardActions[`${turn.id}:${m.id}`]}</span>
                              ) : (
                                <>
                                  <button
                                    className="btn sm"
                                    onClick={() => void actCard(turn.id, m.id, 'pin')}
                                  >置顶</button>
                                  <button
                                    className="btn sm"
                                    onClick={() => void actCard(turn.id, m.id, 'vault')}
                                  >仅归档 vault</button>
                                </>
                              )}
                            </div>}
                          </div>
                          <div>{m.body}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {turn.result?.savedCards.map((item) => {
                const done = cardActions[`${turn.id}:${item.id}`];
                return (
                  <div key={item.id} className="inline-card">
                    <div className="between">
                      <div className="row">
                        <span className="pill ok">已记下</span>
                        <strong>{item.title}</strong>
                        <span className="muted">{item.space} · {FACET_LABELS[item.facet] ?? item.facet}</span>
                      </div>
                      {done ? <span className="pill muted">{done}</span> : (
                        <div className="row">
                          <button className="btn sm" onClick={() => void actCard(turn.id, item.id, 'vault')}>仅自己看</button>
                          <button className="btn danger sm" onClick={() => void actCard(turn.id, item.id, 'forget')}>撤销</button>
                        </div>
                      )}
                    </div>
                    <div className="muted">{item.body}</div>
                  </div>
                );
              })}

              {turn.result?.hypothesisCards.map((item) => {
                const done = cardActions[`${turn.id}:${item.id}`];
                return (
                  <div key={item.id} className="inline-card">
                    <div className="between">
                      <div className="row">
                        <span className="pill warn">我注意到…</span>
                        <strong>{item.title}</strong>
                        <span className="muted">{item.space} · {FACET_LABELS[item.facet] ?? item.facet}</span>
                      </div>
                      {done ? <span className="pill muted">{done}</span> : (
                        <div className="row">
                          <button className="btn ok sm" onClick={() => void actCard(turn.id, item.id, 'confirm')}>是这样</button>
                          <button className="btn danger sm" onClick={() => void actCard(turn.id, item.id, 'retract')}>不是</button>
                        </div>
                      )}
                    </div>
                    <div>{item.body}</div>
                  </div>
                );
              })}
            </div>
          ))}

          {chat.error && <div className="pill bad" role="status">{chat.error}</div>}
        </div>
      </div>

      <div className="chat-compose">
        <div className="chat-compose-inner">
          <textarea
            className="input"
            rows={2}
            placeholder="写下一条速记，或用「? 关键词」查记忆（Enter 发送，Shift+Enter 换行）"
            aria-label="对话输入"
            value={input}
            onChange={(e) => {
              const { value, selectionEnd } = e.currentTarget;
              const inputType = (e.nativeEvent as InputEvent).inputType;
              const pasted = inputType === 'insertFromPaste' || inputType === 'insertFromDrop'
                || inputType === 'historyUndo' || inputType === 'historyRedo';
              setDraft((previous) => editDraft(previous, value, selectionEnd, pasted ? 'pasted' : 'typed'));
            }}
            onPaste={(e) => {
              const text = e.clipboardData.getData('text/plain').replace(/\r\n?/g, '\n');
              if (!text) return;
              e.preventDefault();
              const target = e.currentTarget;
              const { selectionStart, selectionEnd } = target;
              setDraft((previous) => replaceDraft(previous, selectionStart, selectionEnd, { kind: 'pasted', text }));
              requestAnimationFrame(() => target.setSelectionRange(selectionStart + text.length, selectionStart + text.length));
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                sendMessage();
              }
            }}
          />
          <div className="between">
            <span className="muted">
              {incognito ? '输入只保留在本次无痕会话' : '速记收下后会在后台归档'}
            </span>
            <div className="row">
              {!incognito && <button className="btn sm" disabled={!input.trim() || busy} onClick={() => sendMessage(undefined, 'source')}>只存来源</button>}
              {!incognito && <button className="btn sm" disabled={!input.trim() || busy} onClick={() => sendMessage(undefined, 'note')}>直接存为笔记</button>}
              <button className="btn sm" disabled={!input.trim() || busy} onClick={() => sendMessage(undefined, 'ask')}>提问</button>
              {chat.stopTurnId && <button className="btn sm" onClick={() => void chat.stop(chat.stopTurnId!)}>停止回答</button>}
              <button className="btn pri" disabled={!input.trim() || busy} onClick={() => sendMessage()}>
                发送
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
