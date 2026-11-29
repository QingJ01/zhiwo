import { useCallback, useEffect, useRef, useState } from 'react';
import { Wordmark } from './Wordmark';
import { Icon } from './Icon';
import { rpc } from './api';
import { ChatView } from './views/ChatView';
import { ConnectView } from './views/ConnectView';
import { GovernanceView } from './views/GovernanceView';
import { MemoryView } from './views/MemoryView';
import { SettingsModal } from './views/SettingsModal';

type Tab = 'chat' | 'governance' | 'memories' | 'connect';

export default function App() {
  const [tab, setTab] = useState<Tab>('chat');
  const [connectionSub, setConnectionSub] = useState<string>();
  const [govSub, setGovSub] = useState<string>('inbox');
  const [pulse, setPulse] = useState<any>(null);
  const [oauthRequests, setOauthRequests] = useState<any[]>([]);
  const [chatKey, setChatKey] = useState(0);
  const [historyId, setHistoryId] = useState<string>();
  const [recents, setRecents] = useState<{ id: string; title?: string }[]>([]);
  const [searchOpen, setSearchOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [results, setResults] = useState<{ id: string; title: string }[]>([]);
  const [personalEntry, setPersonalEntry] = useState(0);
  const [memorySpace, setMemorySpace] = useState("");
  const [memoryId, setMemoryId] = useState<string>();
  const [theme, setTheme] = useState(() => localStorage.getItem('zhiwo-theme') || 'system');
  const searchDialog = useRef<HTMLDialogElement>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [onboardingProfile, setOnboardingProfile] = useState(false);
  const profileDialog = useRef<HTMLDialogElement>(null);
  const [intro, setIntro] = useState({ identity: '', work: '', preference: '' });
  useEffect(() => { if (onboardingProfile) profileDialog.current?.showModal(); }, [onboardingProfile]);
  const [busyInit, setBusyInit] = useState(false);
  const [err, setErr] = useState('');

  const refreshPulse = useCallback(async () => {
    try {
      const p = await rpc<any>('getPulse');
      setPulse(p);
      if (p?.vaultExists) void rpc<typeof recents>('listAppChats').then(setRecents).catch(() => setRecents([]));
      if (p?.pendingOAuthCount > 0) {
        const c = await rpc<any>('getConnectorOverview');
        setOauthRequests(c.pendingRequests ?? []);
      } else {
        setOauthRequests([]);
      }
      setErr('');
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    }
  }, []);

  useEffect(() => {
    void refreshPulse();
    if (!window.zhiwo?.onEvent) return;
    return window.zhiwo.onEvent((ev) => {
      if (ev.type === 'pulse' || ev.type === 'worker' || ev.type === 'oauth-request' || ev.type === 'tunnel' || ev.type === 'proxy') {
        void refreshPulse();
      }
    });
  }, [refreshPulse]);

  const navigate = (nextTab: Tab, sub?: string) => {
    setSettingsOpen(false);
    setTab(nextTab);
    if (nextTab === 'connect') setConnectionSub(sub);
    if (nextTab === 'governance' && sub) setGovSub(sub);
  };

  const resolveOAuth = async (id: string, decision: 'approve' | 'deny') => {
    try {
      await rpc('resolveConnectorAuth', { id, decision });
      await refreshPulse();
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    }
  };

  const pages = [
    ['chat', '对话', 'chat'], ['governance', '治理与观测', 'inbox'],
    ['memories', '记忆', 'book'], ['connect', '连接', 'plug'],
  ] as const;
  function newChat() {
    setHistoryId(undefined);
    setChatKey((value) => value + 1);
    navigate('chat');
  }
  useEffect(() => {
    const bind = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        const overlays = document.querySelectorAll<HTMLElement>('.overlay');
        if (overlays.length && !document.querySelector('dialog[open]')) {
          overlays[overlays.length - 1]?.click();
          event.preventDefault();
        }
      }
      if (!(event.ctrlKey || event.metaKey) || event.isComposing) return;
      if (event.key.toLowerCase() === 'k') { event.preventDefault(); setSearch(''); setSearchOpen(true); }
      if (event.key.toLowerCase() === 'n') { event.preventDefault(); if (!document.querySelector('dialog[open]')) newChat(); }
    };
    window.addEventListener('keydown', bind);
    return () => window.removeEventListener('keydown', bind);
  }, []);
  useEffect(() => {
    const font = localStorage.getItem('zhiwo-reading');
    const size = Number(localStorage.getItem('zhiwo-reading-size'));
    document.documentElement.style.setProperty('--reading-font', font === 'sans' ? 'var(--sans)' : 'var(--serif)');
    if ([16, 19, 22, 25].includes(size)) document.documentElement.style.setProperty('--reading-size', size + 'px');
    if (theme === 'system') delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = theme;
    localStorage.setItem('zhiwo-theme', theme);
  }, [theme]);
  useEffect(() => {
    if (searchOpen && !searchDialog.current?.open) searchDialog.current?.showModal();
    else searchDialog.current?.close();
  }, [searchOpen]);
  useEffect(() => {
    setResults([]);
    if (!search.trim() || !searchOpen || !pulse?.vaultExists) return;
    let active = true;
    const timer = setTimeout(() => {
      void rpc<any>('queryMemories', { query: search.trim(), limit: 6 })
        .then((value) => { if (active) setResults((value.items ?? []).map((row: any) => row.item ?? row)); })
        .catch((error) => { if (active) setErr(String(error)); });
    }, 180);
    return () => { active = false; clearTimeout(timer); };
  }, [search, searchOpen, pulse?.vaultExists]);
  useEffect(() => {
    const selector = 'button:not(:disabled), input:not(:disabled), textarea:not(:disabled), select:not(:disabled), a[href], [tabindex="0"]';
    let panel: HTMLElement | undefined;
    let trigger: HTMLElement | null;
    const change = () => {
      const next = Array.from(document.querySelectorAll<HTMLElement>('.overlay > .drawer, .overlay > .modal')).at(-1);
      if (next === panel) return;
      if (!panel && next) trigger = document.activeElement as HTMLElement | null;
      panel = next;
      if (next) {
        next.setAttribute('role', 'dialog');
        next.setAttribute('aria-modal', 'true');
        if (!next.hasAttribute('aria-label')) next.setAttribute('aria-label', next.querySelector('h2, h3')?.textContent || '详情');
        (next.querySelector<HTMLElement>(selector) ?? next).focus();
      } else if (trigger?.isConnected) trigger.focus();
    };
    const trap = (event: KeyboardEvent) => {
      if (event.key !== 'Tab' || !panel || document.querySelector('dialog[open]')) return;
      const controls = Array.from(panel.querySelectorAll<HTMLElement>(selector)).filter((el) => el.getClientRects().length > 0);
      const first = controls[0], last = controls.at(-1);
      if (!first || !last) return;
      if (!panel.contains(document.activeElement) || (event.shiftKey ? document.activeElement === first : document.activeElement === last)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      }
    };
    const observer = new MutationObserver(change);
    observer.observe(document.getElementById('root')!, { childList: true, subtree: true });
    document.addEventListener('keydown', trap);
    return () => { observer.disconnect(); document.removeEventListener('keydown', trap); };
  }, []);
  const warnings = (pulse?.pendingCount ?? 0) + (pulse?.queueFailed ?? 0) + (pulse?.pipelineFailed ?? 0) + (pulse?.securityAlertsRecent ?? 0);

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand"><h1 aria-label="zhiwo"><Wordmark/></h1><small>知我</small></div>
        <button className="nav-btn btn" aria-label="新对话" onClick={newChat}><span><Icon name="plus"/><span className="nav-label">新对话</span></span><kbd>Ctrl N</kbd></button>
        <button className="nav-btn sidebar-search" aria-label="搜索" onClick={() => { setSearch(''); setSearchOpen(true); }}><span><Icon name="search"/><span className="nav-label">搜索</span></span><kbd>Ctrl K</kbd></button>
        <div className="sidebar-label workspace-label">工作空间</div>
        <nav className="nav-list" aria-label="主导航">
          {pages.map(([id, label, icon]) => <button key={id} aria-label={label} aria-current={!settingsOpen && tab === id ? 'page' : undefined}
            className={`nav-btn ${!settingsOpen && tab === id ? 'active' : ''}`} onClick={() => { setSettingsOpen(false); setMemoryId(undefined); if (id === 'memories') setPersonalEntry(0); navigate(id, id === 'governance' ? 'inbox' : undefined); }}>
            <span><Icon name={icon}/><span className="nav-label">{label}</span></span>
            {id === 'governance' && warnings > 0 && <span className="badge">{warnings}</span>}
            {id === 'connect' && (pulse?.outdatedTools?.length || oauthRequests.length) > 0 && <span className="badge">{(pulse?.outdatedTools?.length ?? 0) + oauthRequests.length}</span>}
          </button>)}
        </nav>
        <div className="sidebar-label">最近对话</div>
        <div className="sidebar-recents">{recents.slice(0, 20).map((item) => <button className={`nav-btn ${historyId === item.id ? 'active' : ''}`} key={item.id}
          onClick={() => { setSettingsOpen(false); setHistoryId(item.id); setChatKey((value) => value + 1); navigate('chat'); }}>{item.title || item.id}</button>)}</div>
        <div className="sidebar-foot"><button className={`nav-btn ${settingsOpen ? 'active' : ''}`} aria-label="设置" onClick={() => setSettingsOpen(true)}><span><Icon name="settings"/><span className="nav-label">设置</span></span></button><button type="button" className="personal-space" aria-label="个人空间" aria-current={!settingsOpen && tab === 'memories' && memorySpace === 'personal' ? 'location' : undefined} onClick={() => {
          setMemoryId(undefined);
          setPersonalEntry((value) => value + 1);
          navigate('memories');
        }}><span aria-hidden="true">知</span><span>个人空间</span></button></div>
      </aside>

      <main className="main-area">
        <header className="topbar"><span>知我</span><Icon name="chev" size={14}/><strong>{settingsOpen ? '设置' : pages.find(([id]) => tab === id)?.[1]}</strong><button className="theme-shortcut btn sm" aria-label="切换主题" onClick={() => setTheme(getComputedStyle(document.documentElement).colorScheme === 'dark' ? 'light' : 'dark')}><Icon name={theme === 'dark' ? 'sun' : 'moon'}/></button></header>
        {oauthRequests.length > 0 && (
          <div className="oauth-banner">
            <div>
              <strong>{oauthRequests[0].clientName}</strong> 请求接入你的 Zhiwo 资料库
              <span className="muted" style={{ marginLeft: 8 }}>{oauthRequests[0].redirectUri}</span>
            </div>
            <div className="row">
              <button className="btn pri sm" onClick={() => void resolveOAuth(oauthRequests[0].id, 'approve')}>批准并连接</button>
              <button className="btn danger sm" onClick={() => void resolveOAuth(oauthRequests[0].id, 'deny')}>拒绝</button>
            </div>
          </div>
        )}

        {err && <div style={{ padding: '8px 18px' }}><span className="pill bad">{err}</span></div>}

        {settingsOpen ? <SettingsModal onClose={() => setSettingsOpen(false)} onRefreshPulse={() => void refreshPulse()} theme={theme} onTheme={setTheme}/> : pulse && !pulse.vaultExists ? (
          <div className="content-scroll">
            <div className="page-wrap" style={{ maxWidth: 640, marginTop: 40 }}>
              <div className="card col">
                <h2 className="title-lg">欢迎使用知我 Zhiwo 桌面端</h2>
                <div className="muted">
                  你的记忆、对话原文与规则完全保存在本机纯文本资料库中，不锁定厂商，由你掌控每一次被 AI 读取的权限。
                </div>
                <div className="card-flat col">
                  <strong>当前资料库路径</strong>
                  <code>{pulse.vaultRoot}</code>
                  <span className="muted">点击下方按钮即可初始化并自动开启本机 MCP / Connector 服务。</span>
                </div>
                <div className="row">
                  <button
                    className="btn pri"
                    disabled={busyInit}
                    onClick={() => void (async () => {
                      setBusyInit(true);
                      try {
                        await rpc('switchVaultRoot', { root: pulse.vaultRoot, createIfMissing: true });
                        await refreshPulse();
                        setOnboardingProfile(true);
                      } catch (e) {
                        setErr(e instanceof Error ? e.message : String(e));
                      } finally {
                        setBusyInit(false);
                      }
                    })()}
                  >{busyInit ? '正在初始化…' : '创建并启用资料库'}</button>
                  <button
                    className="btn"
                    disabled={busyInit}
                    onClick={() => void (async () => {
                      const picked = await window.zhiwo?.pickPath('dir');
                      if (!picked) return;
                      setBusyInit(true);
                      try {
                        await rpc('switchVaultRoot', { root: picked, createIfMissing: true });
                        await refreshPulse();
                      } catch (e) {
                        setErr(e instanceof Error ? e.message : String(e));
                      } finally {
                        setBusyInit(false);
                      }
                    })()}
                  >选择其他目录…</button>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <>
            {tab === 'chat' && <ChatView key={chatKey} initialHistoryId={historyId} pulse={pulse} onRefreshPulse={() => void refreshPulse()} onNavigate={navigate} />}
            {tab === 'governance' && <GovernanceView initialSub={govSub} onRefreshPulse={() => void refreshPulse()} />}
            {tab === 'memories' && <MemoryView key={memoryId ?? "list:" + personalEntry} initialMemoryId={memoryId} initialSpace={personalEntry && !memoryId ? "personal" : undefined} onSpaceChange={setMemorySpace} onRefreshPulse={() => void refreshPulse()} />}
            {tab === 'connect' && <ConnectView key={connectionSub ?? "agents"} initialSub={connectionSub} onRefreshPulse={() => void refreshPulse()} />}
          </>
        )}
      </main>

      {onboardingProfile && <dialog className="modal command-dialog" aria-label="先认识一下你" ref={profileDialog} onCancel={() => setOnboardingProfile(false)}>
        <h2 className="title-lg">先认识一下你</h2>
        <p className="muted">可选。将你的回答写入新资料库的 me.md。</p>
        {([['identity','你是谁'],['work','最近在做什么'],['preference','希望 AI 怎样与你交流']] as const).map(([field, label]) =>
          <label className="col" key={field}>{label}<textarea className="input" value={intro[field]} maxLength={1000} onChange={(event) => setIntro({ ...intro, [field]: event.target.value })}/></label>)}
        {err && <p role="alert">{err}</p>}
        <div className="row">
          <button className="btn pri" disabled={busyInit || !Object.values(intro).some((value) => value.trim())} onClick={() => void (async () => {
            setBusyInit(true);
            setErr('');
            try {
              await rpc('saveDoc', { name: 'me', content: '# 关于我\n\n' + Object.values(intro).map((value) => value.trim()).filter(Boolean).join('\n\n') + '\n' });
              setOnboardingProfile(false);
            } catch (error) { setErr(String(error)); }
            finally { setBusyInit(false); }
          })()}>保存并继续</button>
          <button className="btn" disabled={busyInit} onClick={() => setOnboardingProfile(false)}>跳过</button>
        </div>
      </dialog>}
      {searchOpen && <dialog className="modal command-dialog" aria-label="搜索" ref={searchDialog} onCancel={() => setSearchOpen(false)} onClose={() => setSearchOpen(false)}>
        <form className="between" method="dialog"><strong>搜索记忆或跳转功能</strong><button className="btn sm">关闭</button></form>
        <input className="input" aria-label="搜索关键词" autoFocus value={search} onChange={(event) => setSearch(event.target.value)} onKeyDown={(event) => {
          if (event.nativeEvent.isComposing || !['ArrowDown','Enter'].includes(event.key)) return;
          const first = searchDialog.current?.querySelector<HTMLButtonElement>('.nav-btn');
          if (!first) return;
          event.preventDefault();
          if (event.key === 'Enter') first.click();
          else first.focus();
        }}/>
        <div className="col" onKeyDown={(event) => {
          if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
          const buttons = Array.from(event.currentTarget.querySelectorAll('button'));
          const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
          if (index < 0) return;
          event.preventDefault();
          if (event.key === 'ArrowUp' && index === 0) searchDialog.current?.querySelector('input')?.focus();
          else buttons[(index + (event.key === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length]?.focus();
        }}>
          {pages.filter(([, label]) => label.includes(search)).map(([id, label]) => <button className="nav-btn" key={id} onClick={() => { setSearchOpen(false); navigate(id); }}>{label}</button>)}
          {results.map((item) => <button key={item.id} className="nav-btn" onClick={() => { setSearchOpen(false); setPersonalEntry(0); setMemoryId(item.id); navigate('memories'); }}>{item.title}</button>)}
        </div>
      </dialog>}
    </div>
  );
}
