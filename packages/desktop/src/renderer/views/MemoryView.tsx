import { Drawer, Entry, InnerTitle, Subnav } from '../Workspace';
import { Icon } from '../Icon';
import { useCallback, useEffect, useState } from 'react';
import { FACET_LABELS, PROFICIENCY_LABELS, VISIBILITY_LABELS, fmtTime, rpc } from '../api';

interface MemoryViewProps {
  initialMemoryId?: string;
  initialSpace?: string;
  onSpaceChange: (space: string) => void;
  onRefreshPulse: () => void;
}

const categories = [
  ['overview', '概览', 'book'], ['docs', '个人手稿', 'file'], ['portrait', '自我画像', 'user'],
  ['scenes', '场合上下文', 'layers'], ['assets', '实体与技能', 'link'],
  ['timeline', '全部记忆', 'clock'], ['journal', '日记', 'calendar'],
] as const;
type Category = typeof categories[number][0];

export function MemoryView({ initialMemoryId, initialSpace, onSpaceChange, onRefreshPulse }: MemoryViewProps) {
  const [subTab, setSubTab] = useState<Category>((initialMemoryId || initialSpace) ? 'timeline' : 'overview');
  const [facetSheet, setFacetSheet] = useState<string>();
  const [docOpen, setDocOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [spaces, setSpaces] = useState<string[]>(['personal', 'work']);
  const [space, setSpace] = useState(initialSpace ?? '');
  useEffect(() => { onSpaceChange(space); }, [space, onSpaceChange]);
  const [facet, setFacet] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [query, setQuery] = useState('');
  const [asOf, setAsOf] = useState('');
  const [degraded, setDegraded] = useState('');

  const [portrait, setPortrait] = useState<any>(null);
  const [journalData, setJournalData] = useState<any>(null);
  const [journalDate, setJournalDate] = useState('');
  const [voiceContext, setVoiceContext] = useState('');
  const [items, setItems] = useState<any[]>([]);
  const [pins, setPins] = useState<Record<string, string[]>>({});
  const [docName, setDocName] = useState<'me' | 'now' | 'glossary'>('me');
  const [docDraft, setDocDraft] = useState('');
  const [selectedSamples, setSelectedSamples] = useState<Record<number, boolean>>({});
  const [entityDetail, setEntityDetail] = useState<any>(null);
  const [newEntityName, setNewEntityName] = useState('');
  const [newEntityKind, setNewEntityKind] = useState('topic');
  const [newEntityAliases, setNewEntityAliases] = useState('');
  const [newSkillMd, setNewSkillMd] = useState('');
  const [showSkillForm, setShowSkillForm] = useState(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newBody, setNewBody] = useState('');
  const [newFacet, setNewFacet] = useState('preference');
  const [newProficiency, setNewProficiency] = useState('');
  const [newSpace, setNewSpace] = useState('');
  const [newVis, setNewVis] = useState('agents');

  const [detail, setDetail] = useState<any>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editBody, setEditBody] = useState('');
  const [editVis, setEditVis] = useState('agents');
  const [editFacet, setEditFacet] = useState('note');
  const [editProficiency, setEditProficiency] = useState('');

  const [notice, setNotice] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const loadSpaces = useCallback(async () => {
    try {
      const list = await rpc<string[]>('listSpaces');
      setSpaces(list);
    } catch { /* ignore */ }
  }, []);

  const loadPortrait = useCallback(async () => {
    try {
      const p = await rpc<any>('getPortrait', { voiceContext: voiceContext || undefined });
      setPortrait(p);
      setPins(p.pins ?? {});
      setDocDraft(p.docs?.[docName] ?? '');
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    }
  }, [docName, voiceContext]);

  const loadJournal = useCallback(async (targetDate?: string) => {
    try {
      const d = await rpc<any>('getJournalOverview', {
        date: (targetDate ?? journalDate) || undefined,
        space: space || undefined,
        days: 60,
      });
      setJournalData(d);
      if (!targetDate && !journalDate && d.selectedDate) setJournalDate(d.selectedDate);
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    }
  }, [journalDate, space]);

  const loadItems = useCallback(async () => {
    try {
      const res = await rpc<any>('queryMemories', {
        query: query.trim() || undefined,
        space: space || undefined,
        facet: facet || undefined,
        status: statusFilter || undefined,
        asOf: asOf.trim() || undefined,
        limit: 100,
      });
      setItems(res.items ?? []);
      setDegraded(res.degraded ?? '');
      setPins(res.pins ?? {});
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    }
  }, [query, space, facet, statusFilter, asOf]);

  useEffect(() => {
    void loadSpaces();
  }, [loadSpaces]);

  useEffect(() => {
    if (subTab === 'journal') void loadJournal();
    else if (subTab === 'timeline' || subTab === 'overview') void loadItems();
    else void loadPortrait();
  }, [subTab, loadPortrait, loadJournal, loadItems]);

  useEffect(() => {
    if (portrait?.docs) setDocDraft(portrait.docs[docName] ?? '');
  }, [docName, portrait]);

  const pinnedSet = new Set<string>(Object.values(pins).flat());

  const openDetail = async (id: string) => {
    setErr('');
    try {
      const d = await rpc<any>('getMemoryDetail', id);
      setDetail(d);
      setEditTitle(d.item.title ?? '');
      setEditBody(d.item.body ?? '');
      setEditVis(d.item.visibility ?? 'agents');
      setEditFacet(d.item.facet ?? 'note');
      setEditProficiency(d.item.proficiency ?? '');
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    }
  };

  useEffect(() => { if (initialMemoryId) void openDetail(initialMemoryId); }, [initialMemoryId]);

  const runMemAction = async (msg: string, fn: () => Promise<any>) => {
    setBusy(true);
    setErr('');
    setNotice('');
    try {
      const res = await fn();
      setNotice(msg);
      if (subTab === 'journal') await loadJournal();
      else if (subTab === 'overview' || subTab === 'timeline') await loadItems();
      else await loadPortrait();
      await loadSpaces();
      onRefreshPulse();
      return res;
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
      return null;
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="content-scroll">
      <div className="page-wrap refined memory-page">
        <div className="between"><h1 className="title-lg">记忆</h1>
          <button className="btn pri" onClick={() => setCreateOpen(true)}><Icon name="plus" size={15}/> 新建记忆</button>
        </div>
        <div className="subshell">
          <Subnav items={categories} active={subTab} onSelect={setSubTab}/>
          <div className="subbody">
        <div className="searchline">
          <label className="searchfield"><Icon name="search"/><input className="input" aria-label="搜索记忆" placeholder="搜索记忆…"
            value={query} onChange={(e) => { setQuery(e.target.value); if (e.target.value.trim()) setSubTab('timeline'); }}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) setSubTab('timeline'); }}/></label>
          <button className="btn sm" aria-expanded={filtersOpen} onClick={() => setFiltersOpen(!filtersOpen)}><Icon name="settings" size={15}/> 筛选</button>
        </div>
        {space && <div className="row filter-line"><span className="pill" role="status">当前空间 · {space === "personal" ? "个人空间" : space}</span><button className="btn sm quiet" onClick={() => setSpace("")}>清除空间筛选</button></div>}
        {filtersOpen && <div className="row filter-line">
          <select className="input" aria-label="记忆空间" value={space} onChange={(e) => { setSpace(e.target.value); setSubTab('timeline'); }}>
            <option value="">全部空间</option>
            {spaces.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <label className="row">
            <span className="muted">📅 那天</span>
            <input
              type="date"
              aria-label="历史日期"
              className="input"
              value={asOf}
              onChange={(e) => { setAsOf(e.target.value); setSubTab('timeline'); }}
            />
            {asOf && <button className="btn sm" onClick={() => setAsOf('')}>清除</button>}
          </label>
        </div>}
        {subTab === 'overview' && <>
          <InnerTitle title="你的记忆空间" description="从个人手稿到日常积累，逐渐形成完整的自我模型。"/>
          <div className="memory-summary"><div><strong>{items.length}{items.length >= 100 ? '+' : ''}</strong><small>可查看记忆</small></div><div><strong>{new Set(items.map((item) => item.facet)).size}</strong><small>画像维度</small></div><div><strong>{new Set(items.map((item) => item.space)).size}</strong><small>活跃空间</small></div></div>
          <div className="quiet-section"><div className="between"><h3>最近记下的内容</h3><button className="btn sm quiet" onClick={() => setSubTab('timeline')}>查看全部</button></div>
            {items.slice(0, 3).map((item) => <Entry key={item.id} icon="book" title={item.title} hint={item.space} onOpen={() => void openDetail(item.id)}/>)}
            {!items.length && <p className="muted">还没有记忆。记录会出现在这里。</p>}
          </div>
          <div className="quiet-section"><h3>关于自己</h3><Entry icon="file" title="个人手稿" hint="身份、近况与个人词汇" onOpen={() => setSubTab('docs')}/><Entry icon="user" title="自我画像" hint="六个维度的理解与依据" onOpen={() => setSubTab('portrait')}/></div>
        </>}
        {notice && <div className="pill ok">{notice}</div>}
        {err && <div className="pill bad">{err}</div>}

        {subTab === 'docs' && portrait && <>
          <InnerTitle title="个人手稿" description="由你亲自维护的身份、近况和词汇。"/>
          {(['me', 'now', 'glossary'] as const).map((name) => <Entry key={name} title={name + '.md'} hint={{me:'身份与长期偏好',now:'正在推进的工作',glossary:'个人术语与约定'}[name]} icon="file" onOpen={() => { setDocName(name); setDocOpen(true); }}/>)}
          {docOpen && <Drawer notice={notice} error={err} title={docName + '.md'} onClose={() => setDocOpen(false)}>

              <div className="between">
                <div className="row">
                  <strong>自传档案文档</strong>
                  <div className="tabs">
                    {(['me', 'now', 'glossary'] as const).map((n) => (
                      <button key={n} className={`tab-btn ${docName === n ? 'active' : ''}`} onClick={() => setDocName(n)}>
                        {n}.md
                      </button>
                    ))}
                  </div>
                </div>
                <button
                  className="btn pri sm"
                  disabled={busy}
                  onClick={() => void runMemAction(`已保存 ${docName}.md`, () => rpc('saveDoc', { name: docName, content: docDraft }))}
                >保存 {docName}.md</button>
              </div>
              <div className="muted">可在文档内用 &lt;!-- private --&gt; ... &lt;!-- /private --&gt; 包裹仅自己可见、永不发给 AI 的段落；保存前会自动备份 .bak.md。</div>
              <textarea
                className="input"
                rows={8}
                style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontSize: 12.5 }}
                value={docDraft}
                onChange={(e) => setDocDraft(e.target.value)}
              />
          </Drawer>}
        </>}
        {subTab === 'portrait' && portrait && <><InnerTitle title="自我画像" description="查看六个维度及声音样本的依据。"/><div className="quiet-section">

              <div className="between">
                <div>
                  <strong>自我模型（6 个核心维度）</strong>
                  <div className="muted">置顶后的记忆在会话启动与 L5 上下文包中都会最优先交付。</div>
                </div>
                <label className="row">
                  <input
                    type="checkbox"
                    checked={Boolean(portrait.contextPacksEnabled)}
                    onChange={(e) => void runMemAction('已切换默认 L5 上下文包设置', () => rpc('pinMemory', { contextPacksEnabled: e.target.checked }))}
                  />
                  <span>默认启用 L5 上下文包</span>
                </label>
              </div>
          {(portrait.selfFacets ?? []).map((code: string) => <Entry key={code} icon="user" title={FACET_LABELS[code] ?? code}
            hint={(portrait.byFacet?.[code]?.length ?? 0) + ' 条记忆'} onOpen={() => setFacetSheet(code)}/>)}
          {facetSheet && <Drawer notice={notice} error={err} title={FACET_LABELS[facetSheet] ?? facetSheet} onClose={() => setFacetSheet(undefined)}>
            <div className="detail-fields">
              <button className="btn sm" onClick={() => { setFacet(facetSheet); setFacetSheet(undefined); setSubTab('timeline'); }}>查看该维度的全部记忆</button>
              {(portrait.byFacet?.[facetSheet] ?? []).map((item: any) => <div key={item.id} className="between">
                <Entry icon="book" title={item.title} hint={item.proficiency ? PROFICIENCY_LABELS[item.proficiency] ?? item.proficiency : item.space}
                  onOpen={() => { setFacetSheet(undefined); void openDetail(item.id); }}/>
                <button className="btn sm" onClick={() => void runMemAction(pinnedSet.has(item.id) ? '已取消置顶' : '已置顶', () => rpc('pinMemory', { id: item.id, unpin: pinnedSet.has(item.id) }))}>
                  {pinnedSet.has(item.id) ? '取消置顶' : '置顶'}
                </button>
              </div>)}
              {!portrait.byFacet?.[facetSheet]?.length && <p className="muted">暂无记录。</p>}
            </div>
          </Drawer>}
        </div><details className="progressive"><summary>语言风格与原句样本</summary><div className="detail-fields">

              <div className="between">
                <div>
                  <strong>语言风格卡（Voice）</strong>
                  <div className="muted">
                    仅统计你自己输入的消息{voiceContext ? `（场合：${voiceContext}）` : '（全局）'}：已测 {portrait.voice?.messages ?? 0} 条发言 · {portrait.voice?.conversations ?? 0} 段对话
                  </div>
                </div>
                <div className="row">
                  <select
                    className="input"
                    value={voiceContext}
                    onChange={(e) => { setVoiceContext(e.target.value); setSelectedSamples({}); }}
                  >
                    <option value="">全部对话（全局风格卡）</option>
                    {Array.from(new Set([
                      ...((portrait.voiceContexts ?? []).map((c: any) => c.context as string)),
                      'writing/twitter', 'chat/wechat', 'work/meeting', 'writing/doc', 'coding',
                    ])).map((ctx) => {
                      const stat = (portrait.voiceContexts ?? []).find((c: any) => c.context === ctx);
                      return (
                        <option key={ctx} value={ctx}>
                          {ctx}{stat ? ` (${stat.messages} 条)` : ''}
                        </option>
                      );
                    })}
                  </select>
                  <button
                    className="btn sm"
                    disabled={busy}
                    onClick={() => void runMemAction(
                      voiceContext ? `已生成「${voiceContext}」风格卡与派生页` : '已生成并更新全局风格卡',
                      () => rpc('generateVoiceCard', { context: voiceContext || undefined }),
                    )}
                  >分析并写入风格卡</button>
                </div>
              </div>
              {portrait.voice?.text ? <pre className="code">{portrait.voice.text}</pre> : <div className="muted">当前场合的原话样本还不够统计（需要至少 {voiceContext ? 5 : 20} 条用户消息）。</div>}
              {portrait.voice?.samples?.length > 0 && (
                <div className="col">
                  <div className="between">
                    <span className="muted">候选原句样本（勾选并批准后才会写入记录交付给 AI 模仿）：</span>
                    <button
                      className="btn pri sm"
                      disabled={busy || !Object.values(selectedSamples).some(Boolean)}
                      onClick={() => {
                        const chosen = portrait.voice.samples.filter((_: any, i: number) => selectedSamples[i]);
                        void runMemAction(`已批准 ${chosen.length} 条原句样本`, async () => {
                          await rpc('acceptVoiceCardSamples', { samples: chosen, context: voiceContext || undefined });
                          setSelectedSamples({});
                        });
                      }}
                    >批准选中样本</button>
                  </div>
                  {portrait.voice.samples.map((s: any, idx: number) => (
                    <label key={idx} className="switch-row" style={{ cursor: 'pointer' }}>
                      <span>{s.text}</span>
                      <input
                        type="checkbox"
                        checked={Boolean(selectedSamples[idx])}
                        onChange={(e) => setSelectedSamples((p) => ({ ...p, [idx]: e.target.checked }))}
                      />
                    </label>
                  ))}
                </div>
              )}
        </div></details></>}
        {subTab === 'scenes' && portrait && <><InnerTitle title="场合上下文" description="管理会话启动时使用的真实上下文和当前置顶。"/>
          <label className="switch-row"><span>默认启用 L5 上下文包</span><input type="checkbox" checked={Boolean(portrait.contextPacksEnabled)} onChange={(e) => void runMemAction('已切换默认 L5 上下文包设置', () => rpc('pinMemory', { contextPacksEnabled: e.target.checked }))}/></label>
          {Object.entries(pins).map(([scope, ids]) => <div className="quiet-section" key={scope}><h3>{scope}</h3>{ids.map((id) => <Entry key={id} title={id} hint="置顶记忆" icon="pin" onOpen={() => void openDetail(id)}/>)}</div>)}
          {!Object.keys(pins).length && <p className="muted">暂无置顶。打开任意记忆详情即可置顶。</p>}
        </>}
        {subTab === 'assets' && portrait && <><InnerTitle title="实体与技能" description="按需要查看和维护知识资产。"/>
          <details className="progressive"><summary>实体图谱与页面</summary><div className="detail-fields">
              <div className="between">
                <div>
                  <strong>实体图谱与页面（Entities）</strong>
                  <div className="muted">人名、项目、工具合并别名；支持自动识别候选与跨对话特征归纳。</div>
                </div>
                <button
                  className="btn sm"
                  disabled={busy}
                  onClick={() => void runMemAction('已完成跨对话实体特征归纳', () => rpc('runConsolidateEntities', {}))}
                >跨对话归纳特征</button>
              </div>
              <div className="row">
                <input className="input" placeholder="新实体名（如 小王 / Zhiwo）" value={newEntityName} onChange={(e) => setNewEntityName(e.target.value)} />
                <select className="input" value={newEntityKind} onChange={(e) => setNewEntityKind(e.target.value)}>
                  <option value="person">person</option>
                  <option value="project">project</option>
                  <option value="tool">tool</option>
                  <option value="place">place</option>
                  <option value="org">org</option>
                  <option value="topic">topic</option>
                </select>
                <input className="input" placeholder="别名，逗号分隔" value={newEntityAliases} onChange={(e) => setNewEntityAliases(e.target.value)} />
                <button
                  className="btn sm"
                  disabled={busy || !newEntityName.trim()}
                  onClick={() => void runMemAction(`已保存实体 ${newEntityName}`, async () => {
                    await rpc('saveEntity', {
                      name: newEntityName.trim(),
                      kind: newEntityKind,
                      aliases: newEntityAliases.split(/[,，]/).map((s) => s.trim()).filter(Boolean),
                    });
                    setNewEntityName('');
                    setNewEntityAliases('');
                  })}
                >添加实体</button>
              </div>

              {portrait.entitySuggestions?.length > 0 && (
                <div className="row">
                  <span className="muted">发现高频未建实体：</span>
                  {portrait.entitySuggestions.map((sg: any) => (
                    <button
                      key={sg.name}
                      className="btn sm"
                      onClick={() => void runMemAction(`已收录实体 ${sg.name}`, () => rpc('saveEntity', { name: sg.name, kind: sg.kind, aliases: sg.aliases }))}
                    >+ {sg.name} ({sg.records})</button>
                  ))}
                </div>
              )}

              <div className="row">
                {(portrait.entities ?? []).map((ent: any) => (
                  <button
                    key={ent.slug}
                    className="btn sm"
                    onClick={() => void rpc('getEntityDetail', ent.name).then(setEntityDetail)}
                  >{ent.name} · {ent.kind}</button>
                ))}
              </div>

              {entityDetail && (
                <div className="card-flat col">
                  <div className="between">
                    <strong>{entityDetail.entity?.name || '实体页'}</strong>
                    <div className="row">
                      {entityDetail.entity && (
                        <button
                          className="btn sm"
                          onClick={() => void runMemAction(`已生成并写入 pages/${entityDetail.entity.slug}.md`, () => rpc('saveEntity', { name: entityDetail.entity.name, writePage: true }))}
                        >写入实体页面文件</button>
                      )}
                      <button className="btn sm" onClick={() => setEntityDetail(null)}>关闭</button>
                    </div>
                  </div>
                  <pre className="code">{entityDetail.page?.text}</pre>
                </div>
              )}
          </div></details>
          <details className="progressive"><summary>技能库</summary><div className="detail-fields">
              <div className="between">
                <strong>技能库（Skills · {(portrait.skills ?? []).length}）</strong>
                <button className="btn sm" onClick={() => setShowSkillForm((v) => !v)}>
                  {showSkillForm ? '收起新建' : '+ 新建技能 Markdown'}
                </button>
              </div>
              {showSkillForm && (
                <div className="col">
                  <textarea
                    className="input"
                    rows={5}
                    placeholder={'---\nname: code-review\ndescription: 我的代码审查标准\n---\n- 先看边界与锁安全…'}
                    value={newSkillMd}
                    onChange={(e) => setNewSkillMd(e.target.value)}
                  />
                  <div>
                    <button
                      className="btn pri sm"
                      disabled={busy || !newSkillMd.trim()}
                      onClick={() => void runMemAction('已保存技能并立即生效', async () => {
                        await rpc('saveUserSkill', newSkillMd);
                        setNewSkillMd('');
                        setShowSkillForm(false);
                      })}
                    >保存技能</button>
                  </div>
                </div>
              )}
              {(portrait.skills ?? []).length === 0 ? (
                <div className="muted">还没有已生效技能。</div>
              ) : (
                <div className="col">
                  {(portrait.skills ?? []).map((sk: any) => (
                    <div key={sk.slug} className="card-flat between">
                      <div>
                        <strong>{sk.name}</strong>
                        <span className="pill muted" style={{ marginLeft: 8 }}>{sk.status}</span>
                        <div className="muted">{sk.description}</div>
                      </div>
                      {sk.status === 'active' && (
                        <button className="btn danger sm" onClick={() => void runMemAction(`已移除技能 ${sk.slug}`, () => rpc('removeUserSkill', sk.slug))}>删除</button>
                      )}
                    </div>
                  ))}
                </div>
              )}
          </div></details>
        </>}
        {subTab === 'journal' && (
          <div className="card col">
            <div className="between">
              <div>
                <strong>L1 每日经历视图（Journal · {(journalData?.days ?? []).length} 天）</strong>
                <div className="muted">按发生日期（event_date）汇总 episode 经历与带日期决定；可一键同步派生到 journal/yyyy/mm/dd.md。</div>
              </div>
              <button
                className="btn sm"
                disabled={busy}
                onClick={() => void runMemAction('已刷新并写入 journal/yyyy/mm/dd.md 文件', () => rpc('exportJournalFiles', { space: space || undefined }))}
              >生成/刷新 journal 文件</button>
            </div>
            {(journalData?.days ?? []).length === 0 ? (
              <div className="card-flat">还没有按日期归档的经历或带日期的决定。导入对话、会议记录或记录带日期的事件后会自动出现。</div>
            ) : (
              <>
                <div className="row" style={{ flexWrap: 'wrap' }}>
                  {(journalData?.days ?? []).map((d: any) => (
                    <button
                      key={d.date}
                      className={`btn sm ${journalData?.selectedDate === d.date ? 'pri' : ''}`}
                      onClick={() => {
                        setJournalDate(d.date);
                        void loadJournal(d.date);
                      }}
                    >{d.date} ({d.count})</button>
                  ))}
                </div>
                {journalData?.active?.text ? (
                  <pre className="code">{journalData.active.text}</pre>
                ) : (
                  <div className="muted">选择上方日期查看当日经 Delivery 权限过滤后的 L1 经历视图。</div>
                )}
              </>
            )}
          </div>
        )}

        {subTab === 'timeline' && (
          <div className="card col">
            <div className="between">
              <div className="row">
                <select className="input" value={facet} onChange={(e) => setFacet(e.target.value)}>
                  <option value="">全部维度</option>
                  {Object.entries(FACET_LABELS).map(([k, v]) => <option key={k} value={k}>{v} ({k})</option>)}
                </select>
                <select className="input" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                  <option value="">默认（成立 + 假设）</option>
                  <option value="active">仅成立 (active)</option>
                  <option value="hypothesis">仅假设 (hypothesis)</option>
                  <option value="superseded">已被替代 (superseded)</option>
                  <option value="retracted">已撤回 (retracted)</option>
                  <option value="forgotten">已忘掉 (forgotten)</option>
                </select>
              </div>
              <span className="muted">
                {asOf ? `时间旅行视图：${asOf} 当天生效的记忆（${items.length} 条）` : `共 ${items.length} 条记录`}
              </span>
            </div>

            {degraded && <div className="pill warn">检索降级提示：{degraded}</div>}

            {items.length === 0 ? (
              <div className="card-flat">当前筛选条件下没有找到记忆。</div>
            ) : (
              <div className="col">
                {items.map((item) => (
                  <div
                    key={item.id}
                    className="card-flat col"
                    style={{ cursor: 'pointer' }}
                    onClick={() => void openDetail(item.id)}
                  >
                    <div className="between">
                      <div className="row">
                        <strong>{item.title}</strong>
                        {pinnedSet.has(item.id) && <span className="pill">已置顶</span>}
                        <span className="pill muted">{item.space}</span>
                        <span className="pill muted">{FACET_LABELS[item.facet] ?? item.facet}</span>
                        {item.proficiency && (
                          <span className="pill">{PROFICIENCY_LABELS[item.proficiency] ?? item.proficiency}</span>
                        )}
                        {item.needsReview && <span className="pill warn">待核实</span>}
                        <span className={`pill ${item.visibility === 'vault' ? 'warn' : 'muted'}`}>
                          {VISIBILITY_LABELS[item.visibility] ?? item.visibility}
                        </span>
                        <span className={`pill ${item.status === 'active' ? 'ok' : 'warn'}`}>{item.status}</span>
                      </div>
                      <span className="muted">{item.id} · rev {item.rev ?? 1} · {fmtTime(item.updated)}</span>
                    </div>
                    <div>{item.body}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
          </div>
        </div>
      </div>

      {createOpen && (
        <div className="overlay center" onClick={() => setCreateOpen(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="between">
              <h3 className="title-md">记一条新记忆</h3>
              <button className="btn sm" onClick={() => setCreateOpen(false)}>关闭</button>
            </div>
            <input className="input" placeholder="标题（可选，留空自动提取首句）" value={newTitle} onChange={(e) => setNewTitle(e.target.value)} />
            <textarea className="input" rows={4} placeholder="写下明确的偏好、事实、决定或想法…" value={newBody} onChange={(e) => setNewBody(e.target.value)} />
            <div className="grid-3">
              <select className="input" value={newFacet} onChange={(e) => setNewFacet(e.target.value)}>
                {Object.entries(FACET_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
              <input className="input" placeholder="空间（留空按维度自动归类）" value={newSpace} onChange={(e) => setNewSpace(e.target.value)} />
              <select className="input" value={newVis} onChange={(e) => setNewVis(e.target.value)}>
                {Object.entries(VISIBILITY_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </div>
            {newFacet === 'knowledge' && (
              <select className="input" value={newProficiency} onChange={(e) => setNewProficiency(e.target.value)}>
                <option value="">知识熟练度（可选，默认未标注）</option>
                {Object.entries(PROFICIENCY_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            )}
            <div className="row">
              <button
                className="btn pri"
                disabled={busy || !newBody.trim()}
                onClick={() => void runMemAction('新记忆已记入资料库', async () => {
                  await rpc('createMemory', {
                    title: newTitle.trim() || undefined,
                    body: newBody.trim(),
                    facet: newFacet,
                    proficiency: newFacet === 'knowledge' && newProficiency ? newProficiency : undefined,
                    space: newSpace.trim() || undefined,
                    visibility: newVis,
                  });
                  setNewTitle('');
                  setNewBody('');
                  setNewProficiency('');
                  setCreateOpen(false);
                })}
              >保存记忆</button>
            </div>
          </div>
        </div>
      )}

      {detail && (
        <div className="overlay" onClick={() => setDetail(null)}>
          <div className="drawer" onClick={(e) => e.stopPropagation()}>
            <div className="between">
              <div>
                <h3 className="title-md">{detail.item.title}</h3>
                <div className="muted">{detail.item.id} · {detail.item.space} · rev {detail.item.rev ?? 1}</div>
              </div>
              <button className="btn sm" onClick={() => setDetail(null)}>关闭</button>
            </div>

            {detail.item.needsReview && (
              <div className="pill warn">待核实：{detail.item.reviewReason || '依据已变化，待复核'}</div>
            )}

            <div className="col">
              <input className="input" value={editTitle} onChange={(e) => setEditTitle(e.target.value)} />
              <textarea className="input" rows={5} value={editBody} onChange={(e) => setEditBody(e.target.value)} />
              <div className="grid-2">
                <select className="input" value={editFacet} onChange={(e) => setEditFacet(e.target.value)}>
                  {Object.entries(FACET_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
                <select className="input" value={editVis} onChange={(e) => setEditVis(e.target.value)}>
                  {Object.entries(VISIBILITY_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
              </div>
              {editFacet === 'knowledge' && (
                <select className="input" value={editProficiency} onChange={(e) => setEditProficiency(e.target.value)}>
                  <option value="">知识熟练度（未标注）</option>
                  {Object.entries(PROFICIENCY_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
              )}
              <div className="row">
                <button
                  className="btn pri sm"
                  disabled={busy}
                  onClick={() => void runMemAction('修改已保存（旧版已进历史）', async () => {
                    await rpc('updateMemory', {
                      id: detail.item.id,
                      title: editTitle,
                      body: editBody,
                      facet: editFacet,
                      proficiency: editFacet === 'knowledge' ? (editProficiency || null) : null,
                      visibility: editVis,
                    });
                    await openDetail(detail.item.id);
                  })}
                >保存修改</button>
                <button
                  className="btn sm"
                  disabled={busy}
                  onClick={() => void runMemAction(pinnedSet.has(detail.item.id) ? '已取消置顶' : '已置顶', () => rpc('pinMemory', { id: detail.item.id, unpin: pinnedSet.has(detail.item.id) }))}
                >{pinnedSet.has(detail.item.id) ? '取消置顶' : '置顶此记忆'}</button>
                <button
                  className="btn sm"
                  disabled={busy}
                  onClick={() => void runMemAction(
                    detail.item.needsReview ? '已取消待核实标记' : '已标为待核实',
                    async () => {
                      await rpc('actGovernance', detail.item.needsReview
                        ? { action: 'unflag', id: detail.item.id }
                        : { action: 'flag', id: detail.item.id, reason: '桌面端手动标为待核实' });
                      await openDetail(detail.item.id);
                    },
                  )}
                >{detail.item.needsReview ? '取消待核实' : '标为待核实'}</button>
                <button
                  className="btn danger sm"
                  disabled={busy}
                  onClick={() => void runMemAction('已忘掉此记忆', async () => {
                    await rpc('forgetMemory', { id: detail.item.id });
                    setDetail(null);
                  })}
                >忘掉</button>
              </div>
            </div>

            {detail.sourceQuotes?.length > 0 && (
              <div className="card-flat col">
                <strong>来源原话与依据（{detail.sourceQuotes.length}）</strong>
                {detail.sourceQuotes.map((sq: any, idx: number) => (
                  <div key={idx} className="col" style={{ gap: 2 }}>
                    <span className="muted">{sq.ref}</span>
                    {sq.quote && <div>「{sq.quote}」</div>}
                    {sq.excerpt && <pre className="code">{sq.excerpt}</pre>}
                  </div>
                ))}
              </div>
            )}

            {detail.receipts?.length > 0 && (
              <div className="card-flat col">
                <strong>被 AI 读取回执（{detail.receipts.length}）</strong>
                {detail.receipts.slice(0, 8).map((r: any, idx: number) => (
                  <div key={idx} className="muted">
                    {fmtTime(r.ts)} · {r.client} ({r.tool}) {(r.versions ?? r.ids ?? []).join(', ')}
                  </div>
                ))}
              </div>
            )}

            {detail.timeline?.length > 1 && (
              <div className="card-flat col">
                <strong>同主题演进时间线</strong>
                {detail.timeline.map((t: any) => (
                  <div key={t.id} className="muted">
                    {fmtTime(t.eventDate || t.validFrom || t.created)} · [{t.status}] {t.title} ({t.id})
                  </div>
                ))}
              </div>
            )}

            <div className="card-flat col">
              <div className="between">
                <strong>修订历史（{detail.revisions?.length ?? 0} 版）</strong>
                {(detail.revisions?.length ?? 0) > 1 && (
                  <button
                    className="btn sm"
                    disabled={busy}
                    onClick={() => void runMemAction('已回滚到上一版本', async () => {
                      await rpc('undoMemory', { id: detail.item.id });
                      await openDetail(detail.item.id);
                    })}
                  >回滚上一版</button>
                )}
              </div>
              {(detail.revisions ?? []).slice(0, 10).map((rev: any) => (
                <div key={rev.rev} className="between">
                  <span className="muted">rev {rev.rev} · {fmtTime(rev.at)} · {rev.reason || 'edit'}</span>
                  <button
                    className="btn sm"
                    disabled={busy}
                    onClick={() => void runMemAction(`已回滚到 rev ${rev.rev}`, async () => {
                      await rpc('undoMemory', { id: detail.item.id, toRev: rev.rev });
                      await openDetail(detail.item.id);
                    })}
                  >恢复此版</button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
