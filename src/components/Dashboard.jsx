import { BriefcaseBusiness, Send, MessagesSquare, PartyPopper, CircleX, Sparkles } from 'lucide-react';
import { STATUSES, STATUS_CLASSES } from '../lib/applications.js';

const stats = [
  { label: 'Toplam başvuru', status: null, icon: BriefcaseBusiness, color: 'slate', caption: 'Kariyer yolculuğundaki tüm adımlar' },
  { label: 'Başvuruldu', status: 'Başvuruldu', icon: Send, color: 'blue', caption: 'Yanıt bekleyen başvurular' },
  { label: 'Mülakat', status: 'Mülakat', icon: MessagesSquare, color: 'amber', caption: 'Tanışmak için yeni fırsatlar' },
  { label: 'Teklif', status: 'Teklif', icon: PartyPopper, color: 'green', caption: 'Emeğinin güzel karşılığı' },
  { label: 'Ret', status: 'Ret', icon: CircleX, color: 'rose', caption: 'Yeni fırsatlara yer açıldı' },
];

export default function Dashboard({ applications, onFilter }) {
  const counts = Object.fromEntries(STATUSES.map(status => [status, applications.filter(item => item.status === status).length]));
  return <>
    <section className="stats-grid" aria-label="Başvuru istatistikleri">{stats.map(stat => <button key={stat.label} className="stat-card" onClick={() => onFilter(stat.status || 'Tümü')} aria-label={`${stat.label}: ${stat.status ? counts[stat.status] : applications.length}. Başvuruları göster.`}><div className="stat-top"><span>{stat.label}</span><span className={`stat-icon ${stat.color}`}><stat.icon size={19} /></span></div><strong>{stat.status ? counts[stat.status] : applications.length}<span className="stat-unit">başvuru</span></strong><p>{stat.caption}</p></button>)}</section>
    <section className="overview-grid">
      <div className="pipeline-card"><div className="section-title"><div><h2>Başvuru yolculuğun</h2><p>Her aşamada nerede olduğunu gör.</p></div><span className="subtle-tag">Anlık görünüm</span></div><div className="pipeline-track" aria-label="Başvuruların durum dağılımı">{applications.length ? STATUSES.filter(status => counts[status]).map(status => <div key={status} className={STATUS_CLASSES[status]} style={{ flex: counts[status] }} title={`${status}: ${counts[status]}`} />) : <div className="pipeline-empty" />}</div><div className="pipeline-legend">{STATUSES.map(status => <button key={status} onClick={() => onFilter(status)}><span className={`legend-dot ${STATUS_CLASSES[status]}`} /><span>{status}</span><strong>{counts[status]}</strong></button>)}</div></div>
      <div className="note-card"><div className="note-symbol"><Sparkles size={22} /></div><div><span className="eyebrow">KÜÇÜK BİR HATIRLATMA</span><h2>Bir sonraki fırsatına<br />bir adım daha yakınsın.</h2><p>Başvurularını güncel tut, sürecin kontrolü sende olsun.</p></div><span className="decorative-orbit" aria-hidden="true" /></div>
    </section>
  </>;
}
