import { useEffect, useRef, useState } from 'react';
import { Icon } from '../Icon';
import { FACET_LABELS, VISIBILITY_LABELS, fmtTime, rpc } from '../api';

interface ChatTurn {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  usedMemories?: any[];
  savedCards?: any[];
  hypothesisCards?: any[];
  cardActions?: Record<string, string>;
  degraded?: string;
}

interface ChatViewProps {
  initialHistoryId?: string;
  pulse: any;
  onRefreshPulse: () => void;
  onNavigate: (tab: 'chat' | 'governance' | 'memories' | 'connect', sub?: string) => void;
}

export function ChatView({ initialHistoryId, pulse, onRefreshPulse, onNavigate }: ChatViewProps) {
  const [conversationId, setConversationId] = useState<string | undefined>(undefined);
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [input, setInput] = useState('');
  const [incognito, setIncognito] = useState(false);
  const [contextFilter, setContextFilter] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [streamText, setStreamText] = useState('');
  const [expandedMemTurn, setExpandedMemTurn] = useState<Record<string, boolean>>({});
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyList, setHistoryList] = useState<any[]>([]);
  const [discover, showDiscover] = useState(() => localStorage.getItem('zhiwo-hide-discovery') !== '1');
  const [editing, setEditing] = useState<{ id: string; body: string }>();
  const [editBusy, setEditBusy] = useState(false);
  const editDialog = useRef<HTMLDialogElement>(null);
  const [commands, setCommands] = useState(false);
  const composing = useRef(false);
  const composer = useRef<HTMLTextAreaElement>(null);
  const streamId = useRef<string | undefined>(undefined);
  const follow = useRef(true);
  const [err, setErr] = useState('');
  const bodyRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (follow.current && bodyRef.current) bodyRef.current.scrollTop = bodyRef.current.scrollHeight;
  }, [turns, streamText]);

  const loadHistory = async () => {
    try {
      const list = await rpc<any[]>('listAppChats');
      setHistoryList(list);
    } catch { /* ignore */ }
  };

  const openChatSession = async (id: string) => {
    try {
      const src = await rpc<any>('getAppChat', id);
      if (!src) return;
      setConversationId(id);
      setTurns(
        (src.turns ?? []).map((t: any, idx: number) => ({
          id: `${id}-${idx}`,
          role: t.role === 'assistant' ? 'assistant' : 'user',
          content: t.text,
        })),
      );
      setHistoryOpen(false);
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    }
  };

  useEffect(() => {
    if (initialHistoryId) void openChatSession(initialHistoryId);
    return () => { if (streamId.current) void window.zhiwo?.stopChat(streamId.current); };
  }, [initialHistoryId]);

  const handleNewChat = () => {
    if (streamId.current) return;
    setConversationId(undefined);
    setIncognito(false);
    setTurns([]);
    setStreamText('');
    setErr('');
    setHistoryOpen(false);
  };

  const sendMessage = async (overrideText?: string) => {
    const text = (overrideText ?? input).trim();
    if (!text || streamId.current) return;
    if (text === '/') { setCommands(true); return; }
    if (/^\/remember\s+/.test(text)) { await quickSaveNote(text.replace(/^\/remember\s+/, '')); return; }
    if (text === '/import') { onNavigate('connect', 'sources'); return; }
    if (!window.zhiwo) {
      setErr('桌面通信桥接未就绪');
      return;
    }

    setErr('');
    if (!overrideText) setInput('');
    const userTurn: ChatTurn = { id: `u-${Date.now()}`, role: 'user', content: text };
    const nextTurns = [...turns, userTurn];
    setTurns(nextTurns);
    const id = crypto.randomUUID();
    streamId.current = id;
    let received = '';
    follow.current = true;
    setStreaming(true);
    setStreamText('');

    try {
      const payload = {
        conversationId,
        messages: nextTurns.map((t) => ({ role: t.role, content: t.content })),
        incognito,
        context: contextFilter.trim() || undefined,
      };
      const res = await window.zhiwo.streamChat<any>(payload, (delta) => {
        received += delta;
        setStreamText(received);
      }, id);
      setConversationId(res.conversationId);
      setTurns((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: res.reply || received,
          usedMemories: res.usedMemories ?? [],
          savedCards: res.savedCards ?? [],
          hypothesisCards: res.hypothesisCards ?? [],
          degraded: res.degraded,
        },
      ]);
      onRefreshPulse();
    } catch (e) {
      if (String(e).includes('Chat generation cancelled')) {
        if (received) setTurns((prev) => [...prev, { id, role: 'assistant', content: received + '\n\n（已停止生成）' }]);
      } else setErr(e instanceof Error ? e.message : String(e));
    } finally {
      streamId.current = undefined;
      setStreaming(false);
      setStreamText('');
    }
  };

  const quickSaveNote = async (value = input) => {
    const body = value.trim();
    if (!body || streaming) return;
    if (incognito) { setErr('无痕模式不会写入资料库。退出无痕后可直接保存。'); return; }
    setErr('');
    try {
      const res = await rpc<any>('createMemory', {
        body,
        facet: 'note',
        visibility: incognito ? 'vault' : 'agents',
      });
      setInput('');
      setTurns((prev) => [
        ...prev,
        {
          id: `note-${Date.now()}`,
          role: 'assistant',
          content: `已保存笔记到 ${res.item.space}：${res.item.title}`,
          savedCards: [res.item],
        },
      ]);
      onRefreshPulse();
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    }
  };

  const actCard = async (turnId: string, itemId: string, action: 'confirm' | 'retract' | 'forget' | 'vault' | 'pin') => {
    try {
      if (action === 'vault') await rpc('updateMemory', { id: itemId, visibility: 'vault' });
      else if (action === 'pin') await rpc('pinMemory', { id: itemId });
      else if (action === 'forget') await rpc('forgetMemory', { id: itemId });
      else await rpc('actGovernance', { action, id: itemId });
      const labels: Record<string, string> = {
        confirm: '已确认',
        retract: '已撤回',
        forget: '已撤销并遗忘',
        vault: '已转为仅归档',
        pin: '已置顶',
      };
      setTurns((prev) => prev.map((t) => (
        t.id === turnId
          ? { ...t, cardActions: { ...(t.cardActions ?? {}), [itemId]: labels[action]! } }
          : t
      )));
      onRefreshPulse();
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    }
  };

  useEffect(() => {
    if (editing) editDialog.current?.showModal();
  }, [editing?.id]);

  async function saveEdit() {
    if (!editing || !editing.body.trim() || editBusy) return;
    setEditBusy(true);
    setErr('');
    try {
      const updated = await rpc<any>('updateMemory', { id: editing.id, body: editing.body.trim() });
      setTurns((previous) => previous.map((turn) => ({
        ...turn,
        savedCards: turn.savedCards?.map((item) => item.id === editing.id ? updated : item),
      })));
      setEditing(undefined);
      onRefreshPulse();
    } catch (error) {
      setErr(String(error));
    } finally {
      setEditBusy(false);
    }
  }

  const llmConfigured = Boolean(pulse?.llmConfigured);

  return (
    <div className={`chat-shell ${turns.length === 0 && !streaming ? 'empty-chat' : ''}`}>
      {historyOpen && (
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
                    key={s.id}
                    className="card-flat col"
                    style={{ textAlign: 'left', cursor: 'pointer' }}
                    onClick={() => void openChatSession(s.id)}
                  >
                    <div className="between">
                      <strong>{s.title || s.id}</strong>
                      <span className="muted">{fmtTime(s.updatedAt)}</span>
                    </div>
                    <div className="muted">{s.id} · {s.space ?? 'personal'}</div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      <div className="chat-body" ref={bodyRef} onScroll={(event) => { const el = event.currentTarget; follow.current = el.scrollHeight - el.scrollTop - el.clientHeight < 72; }}>
        <div className="chat-center">
          {turns.length === 0 && !streaming && (
            <div className="welcome">
              <h1>今天，想聊点什么？</h1>
              <p>从你的记忆出发，继续未完成的思考。</p>
              <div className="pulse">
                <button onClick={() => onNavigate('governance', 'obs')}><Icon name="file" size={15}/>今日采集 <b>{pulse?.capturedToday ?? '—'}</b></button>
                <button onClick={() => onNavigate('governance', 'obs')}><Icon name="eye" size={15}/>AI 读取 <b>{pulse?.readsToday ?? '—'}</b> 次</button>
                <button onClick={() => onNavigate('governance', 'inbox')}><Icon name="inbox" size={15}/>待处理 <b>{pulse?.pendingCount ?? '—'}</b> 项 <Icon name="chev" size={13}/></button>
              </div>
              {discover && (pulse?.unconnectedTools?.length > 0 || pulse?.outdatedTools?.length > 0) && (
                <div className="discover"><Icon name="plug"/>有本机工具待接入或修复。<button className="btn sm" onClick={() => onNavigate('connect')}>查看</button><button className="btn sm" aria-label="不再提示" onClick={() => { showDiscover(false); localStorage.setItem('zhiwo-hide-discovery', '1'); }}><Icon name="close" size={14}/></button></div>
              )}
            </div>
          )}

          {turns.map((turn) => (
            <div key={turn.id} className="col" style={{ gap: 6 }}>
              <div className={turn.role === 'user' ? 'msg-user' : 'msg-assistant'}>{turn.content}</div>

              {turn.role === 'assistant' && turn.degraded && (
                <div className="muted">检索降级提示：{turn.degraded}</div>
              )}

              {turn.role === 'assistant' && turn.usedMemories && turn.usedMemories.length > 0 && (
                <div>
                  <button
                    className="btn sm"
                    onClick={() => setExpandedMemTurn((p) => ({ ...p, [turn.id]: !p[turn.id] }))}
                  >
                    <Icon name="book" size={15}/> 用到了 {turn.usedMemories.length} 条记忆 <Icon name="down" size={14}/>
                  </button>
                  {expandedMemTurn[turn.id] && (
                    <div className="overlay" onClick={() => setExpandedMemTurn({})}>
                    <div className="drawer" role="dialog" aria-modal="true" aria-label="本轮上下文" onClick={(event) => event.stopPropagation()}>
                      <div className="between"><h2 className="title-lg">本轮上下文</h2><button autoFocus aria-label="关闭" className="btn sm" onClick={() => setExpandedMemTurn({})}><Icon name="close"/></button></div>
                      <button className="btn sm" onClick={() => onNavigate('governance', 'obs')}>查看完整回执</button>
                      {turn.usedMemories.map((m) => (
                        <div key={m.id} className="card-flat col">
                          <div className="between">
                            <div className="row">
                              <strong>{m.title}</strong><code>rev {m.rev ?? 1}</code>
                              <span className="pill muted">{FACET_LABELS[m.facet] ?? m.facet}</span>
                              <span className="pill muted">{m.space}</span>
                              <span className="pill muted">{VISIBILITY_LABELS[m.visibility] ?? m.visibility}</span>
                            </div>
                            <div className="row">
                              {turn.cardActions?.[`used-${m.id}`] ? (
                                <span className="pill ok">{turn.cardActions[`used-${m.id}`]}</span>
                              ) : (
                                <>
                                  <button
                                    className="btn sm"
                                    onClick={() => void rpc('pinMemory', { id: m.id }).then(() => {
                                      setTurns((prev) => prev.map((t) => (t.id === turn.id ? { ...t, cardActions: { ...(t.cardActions ?? {}), [`used-${m.id}`]: '已置顶' } } : t)));
                                      onRefreshPulse();
                                    }).catch((error) => setErr(String(error)))}
                                  >置顶</button>
                                  <button
                                    className="btn sm"
                                    onClick={() => void rpc('updateMemory', { id: m.id, visibility: 'vault' }).then(() => {
                                      setTurns((prev) => prev.map((t) => (t.id === turn.id ? { ...t, cardActions: { ...(t.cardActions ?? {}), [`used-${m.id}`]: '已设为仅归档' } } : t)));
                                      onRefreshPulse();
                                    }).catch((error) => setErr(String(error)))}
                                  >仅归档 vault</button>
                                </>
                              )}
                            </div>
                          </div>
                          <div>{m.body}</div>
                        </div>
                      ))}
                    </div></div>
                  )}
                </div>
              )}

              {turn.savedCards?.map((item) => {
                const done = turn.cardActions?.[item.id];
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
                          <button className="btn sm" onClick={() => { setErr(''); setEditing({ id: item.id, body: item.body }); }}>修改</button>
                          <button className="btn sm" onClick={() => void actCard(turn.id, item.id, 'vault')}>仅自己看</button>
                          <button className="btn danger sm" onClick={() => void actCard(turn.id, item.id, 'forget')}>撤销</button>
                        </div>
                      )}
                    </div>
                    <div className="muted">{item.body}</div>
                  </div>
                );
              })}

              {turn.hypothesisCards?.map((item) => {
                const done = turn.cardActions?.[item.id];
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
                          <button className="btn sm" onClick={() => onNavigate('governance', 'inbox')}>稍后再理</button>
                        </div>
                      )}
                    </div>
                    <div>{item.body}</div>
                  </div>
                );
              })}
            </div>
          ))}

          {streaming && (
            <div className="msg-assistant">{streamText || '正在检索资料库并生成回答…'}</div>
          )}
          {err && <div className="pill bad">{err}</div>}
        </div>
      </div>

      {editing && <dialog className="modal command-dialog" aria-label="修改记忆" ref={editDialog} onCancel={() => setEditing(undefined)}>
        <h2 className="title-md">修改记忆</h2>
        <label className="col">记忆正文<textarea autoFocus className="input" value={editing.body} onChange={(event) => setEditing({ ...editing, body: event.target.value })}/></label>
        {err && <div className="pill bad" role="alert">{err}</div>}
        <div className="row"><button className="btn pri" disabled={editBusy || !editing.body.trim()} onClick={() => void saveEdit()}>保存修改</button><button className="btn" onClick={() => setEditing(undefined)}>取消</button></div>
      </dialog>}
      <div className="chat-compose">
        <div className="chat-compose-inner"><div className="composer-surface">
          <textarea
            className="input"
            ref={composer}
            aria-label="消息"
            rows={2}
            placeholder={llmConfigured ? '说点什么，或输入 / 查看快捷指令…' : '快速记录，或输入 ? 搜索记忆…'}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onCompositionStart={() => { composing.current = true; }}
            onCompositionEnd={() => { composing.current = false; }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && !composing.current && e.keyCode !== 229) {
                e.preventDefault();
                void sendMessage();
              }
            }}
          />
          <div className="between">
            <div className="row">
              <button className="btn quiet sm" aria-label="导入资料" onClick={() => onNavigate('connect', 'sources')}><Icon name="plus"/></button>
              <button className="btn quiet sm" onClick={() => setCommands(!commands)} aria-expanded={commands}>/ 指令</button>
              <span className="muted">{llmConfigured ? '默认模型' : '离线记录'}</span>
            </div>
            <div className="row">
              <button className="btn quiet sm" aria-pressed={incognito} disabled={streaming} onClick={() => {
                if (turns.length) handleNewChat();
                setIncognito(!incognito);
              }}><Icon name="lock" size={14}/> {incognito ? '无痕开启' : '无痕'}</button>
              {streaming ? <button className="btn pri" onClick={() => { if (streamId.current) void window.zhiwo?.stopChat(streamId.current); }}>停止生成</button>
                : <button className="btn pri send" aria-label="发送" disabled={!input.trim()} onClick={() => void sendMessage()}><Icon name="arrow"/></button>}
            </div>
          </div>
          {commands && <div className="row">
            {['/remember', '/recall', '/import', '?'].map((command) => <button className="btn sm" key={command} onClick={() => {
              setCommands(false);
              if (command === '/import') onNavigate('connect', 'sources');
              else { setInput(command + ' '); composer.current?.focus(); }
            }}>{command}</button>)}
          </div>}
        </div>
        <div className="muted chat-foot">{incognito ? '无痕对话 · 不写入来源层' : '记忆读取可追溯，写入可撤销。'}</div>
        <details className="muted"><summary>会话选项</summary><div className="row">
          <input className="input" placeholder="情境标签（可选）" value={contextFilter} onChange={(e) => setContextFilter(e.target.value)}/>
          <button className="btn sm" onClick={() => { setHistoryOpen(true); void loadHistory(); }}>历史会话</button>
          <button className="btn sm" disabled={!input.trim() || streaming || incognito} onClick={() => void quickSaveNote()}>直接存为笔记</button>
        </div></details>
        </div>
      </div>
    </div>
  );
}
