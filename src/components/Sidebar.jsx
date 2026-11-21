import { useEffect, useState } from 'react';
import { BriefcaseBusiness, LayoutDashboard, ListChecks, MessagesSquare, CircleHelp, ShieldCheck, PanelLeftClose, PanelLeftOpen } from 'lucide-react';

export default function Sidebar({ view, setView, count, interviews, onHelp, open, setOpen, apiMode }) {
  const [compact, setCompact] = useState(() => window.matchMedia('(max-width: 760px)').matches);
  useEffect(() => {
    const media = window.matchMedia('(max-width: 760px)');
    const update = () => setCompact(media.matches);
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);
  const items = [
    { id: 'dashboard', label: 'Genel bakış', icon: LayoutDashboard },
    { id: 'applications', label: 'Başvurularım', icon: ListChecks, count },
    { id: 'interviews', label: 'Mülakatlar', icon: MessagesSquare, count: interviews },
  ];
  return <>
    {open && <button className="sidebar-backdrop" aria-label="Menüyü kapat" onClick={() => setOpen(false)} />}
    <aside className={`sidebar ${open ? 'sidebar-open' : ''}`} inert={compact && !open ? true : undefined} onKeyDown={event => { if (event.key === 'Escape') setOpen(false); }}>
      <a href="#" className="brand" onClick={event => { event.preventDefault(); setView('dashboard'); setOpen(false); }}><span className="brand-symbol"><BriefcaseBusiness size={23} strokeWidth={1.8} /></span><span>internship<span className="brand-light">tracker</span><span className="brand-dot">.</span></span></a>
      <button className="mobile-close icon-button" onClick={() => setOpen(false)} aria-label="Menüyü kapat"><PanelLeftClose size={20} /></button>
      <div className="workspace-label">KİŞİSEL ÇALIŞMA ALANI</div>
      <nav aria-label="Ana menü">{items.map(item => <button key={item.id} className={`nav-item ${view === item.id ? 'active' : ''}`} onClick={() => { setView(item.id); setOpen(false); }} aria-current={view === item.id ? 'page' : undefined}><item.icon size={20} /><span>{item.label}</span>{item.count !== undefined && <span className="nav-count">{item.count}</span>}</button>)}</nav>
      <div className="sidebar-bottom"><div className="journey-card"><span className="journey-icon">✦</span><h3>Her başvuru, yeni bir ihtimal.</h3><p>Küçük adımlar, büyük başlangıçlara dönüşür.</p><div className="journey-line"><span /><span /><span /></div></div><button className="nav-item help-button" onClick={onHelp}><CircleHelp size={20} /><span>Yardım ve bilgiler</span></button><div className="local-indicator"><ShieldCheck size={16} /><span>{apiMode ? 'Başvurular hesabına bağlı' : 'Verilerin bu tarayıcıda saklanır'}</span></div></div>
    </aside>
  </>;
}

export function MenuButton({ onClick }) { return <button className="mobile-menu icon-button" onClick={onClick} aria-label="Menüyü aç"><PanelLeftOpen size={22} /></button>; }
