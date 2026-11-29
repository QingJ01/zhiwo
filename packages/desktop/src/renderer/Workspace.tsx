import type { ReactNode } from 'react';
import { Icon } from './Icon';

type IconName = Parameters<typeof Icon>[0]['name'];
type Category<T extends string> = readonly [id: T, label: string, icon: IconName];

export function Subnav<T extends string>({ items, active, onSelect }: {
  items: readonly Category<T>[]; active: T; onSelect: (id: T) => void;
}) {
  return <nav className="subnav" aria-label="页面分类">
    {items.map(([id, label, icon]) => <button type="button" key={id} className="subnav-btn"
      aria-current={id === active ? 'page' : undefined} onClick={() => onSelect(id)}>
      <Icon name={icon}/><span>{label}</span>
    </button>)}
  </nav>;
}

export function InnerTitle({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return <div className="innerhead"><div><h2>{title}</h2>{description && <p>{description}</p>}</div>{action}</div>;
}

export function Entry({ title, hint, icon, onOpen }: { title: string; hint?: string; icon: IconName; onOpen: () => void }) {
  return <button className="entry" type="button" onClick={onOpen}>
    <span className="entryicon"><Icon name={icon}/></span>
    <span className="entrytext"><strong>{title}</strong>{hint && <small>{hint}</small>}</span><Icon name="chev" size={15}/>
  </button>;
}

export function Drawer({ title, onClose, children, notice, error }: { title: string; onClose: () => void; children: ReactNode; notice?: string; error?: string }) {
  return <div className="overlay" onClick={onClose}>
    <section className="drawer detail-sheet" role="dialog" aria-modal="true" aria-label={title} onClick={(event) => event.stopPropagation()}>
      <header className="drawer-heading"><h2>{title}</h2><button className="btn sm" aria-label="关闭" onClick={onClose}><Icon name="close"/></button></header>
      <div className="drawer-content">{notice && <p className="pill ok" role="status">{notice}</p>}{error && <p className="pill bad" role="alert">{error}</p>}{children}</div>
    </section>
  </div>;
}
