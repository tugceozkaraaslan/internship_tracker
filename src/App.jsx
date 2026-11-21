import { useEffect, useRef, useState } from 'react';
import { Plus, CalendarDays, ChevronRight, ShieldCheck, AlertTriangle, RotateCcw, Trash2, Heart, LogOut } from 'lucide-react';
import Sidebar, { MenuButton } from './components/Sidebar.jsx';
import Dashboard from './components/Dashboard.jsx';
import ApplicationList from './components/ApplicationList.jsx';
import ApplicationForm from './components/ApplicationForm.jsx';
import Modal from './components/Modal.jsx';
import Toast from './components/Toast.jsx';
import useApplications from './hooks/useApplications.js';
import { createDemoApplications } from './lib/applications.js';

export default function App({ getAccessToken, onUnauthorized, onLogout, signingOut, accountNotice }) {
  const [view, setView] = useState('dashboard');
  const [menuOpen, setMenuOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('Tümü');
  const [modal, setModal] = useState(null);
  const [toast, setToast] = useState(null);
  const toastTimer = useRef(null);
  function notify(message, type = 'success') {
    clearTimeout(toastTimer.current);
    setToast({ message, type, id: Date.now() });
    toastTimer.current = setTimeout(() => setToast(null), type === 'error' ? 10000 : 5500);
  }
  useEffect(() => () => clearTimeout(toastTimer.current), []);
  const { apiMode, applications, storageError, loading, loadError, saving, save, remove, retry, reset, loadDemo } = useApplications(notify, getAccessToken, onUnauthorized);
  function navigate(next) { setView(next); setStatus(next === 'interviews' ? 'Mülakat' : 'Tümü'); setQuery(''); }
  function filter(next) { setStatus(next); document.getElementById('applications-title')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
  const normalizedQuery = query.trim().toLocaleLowerCase('tr-TR');
  const filtered = applications.filter(item => (status === 'Tümü' || item.status === status) && `${item.company} ${item.country}`.toLocaleLowerCase('tr-TR').includes(normalizedQuery)).sort((a, b) => b.date.localeCompare(a.date));
  async function saveForm(values) {
    if (await save(values, modal.application?.id)) setModal(null);
  }
  function closeModal() {
    if (!saving) setModal(null);
  }
  const today = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date());
  return <div className="app-shell">
    <Sidebar apiMode={apiMode} view={view} setView={navigate} count={applications.length} interviews={applications.filter(item => item.status === 'Mülakat').length} onHelp={() => setModal({ type: 'help' })} open={menuOpen} setOpen={setMenuOpen} />
    <div className="main-shell"><header className="topbar"><div className="breadcrumb"><MenuButton onClick={() => setMenuOpen(true)} /><span>Çalışma alanım</span><ChevronRight size={14} /><strong>{view === 'dashboard' ? 'Genel bakış' : view === 'applications' ? 'Başvurularım' : 'Mülakatlar'}</strong></div><div className="topbar-right"><span className="today"><CalendarDays size={16} />{today}</span>{onLogout && <button className="icon-button" aria-label="Oturumu kapat" title="Oturumu kapat" onClick={onLogout} disabled={signingOut}><LogOut size={19} /></button>}<div className="profile-avatar" title="Kişisel çalışma alanı">S</div></div></header>
      <main><div className="page-heading"><div><div className="eyebrow">KARİYER YOLCULUĞUN</div><h1>{view === 'dashboard' ? 'Büyük başlangıçlar, küçük adımlarla.' : view === 'applications' ? 'Bir sonraki fırsatın burada.' : 'Tanışma zamanı.'}<span className="heading-dot">.</span></h1><p>{view === 'interviews' ? 'Mülakat aşamasındaki başvurularını takip et, görüşmelerine hazırlan.' : 'Başvurularını düzenle, gelişimini gör ve sıradaki fırsata odaklan.'}</p></div><button className="button button-primary add-button" onClick={() => setModal({ type: 'form' })} disabled={storageError || loading || Boolean(loadError) || saving}><Plus size={19} />Yeni başvuru</button></div>
        {storageError && <div className="storage-alert" role="alert"><AlertTriangle size={23} /><div><strong>Yerel kayıtların okunamadı.</strong><p>Tarayıcı depolama izni kapalı veya kayıtlar bozulmuş olabilir. Mevcut verilerin üzerine yazılmadı.</p><div className="flex flex-wrap gap-3"><button className="text-button" onClick={retry}><RotateCcw size={15} />Yeniden dene</button><button className="text-button danger-text" onClick={() => setModal({ type: 'reset' })}>Yerel verileri sıfırla</button></div></div></div>}
        {accountNotice && <p className="storage-alert" role="alert">{accountNotice}</p>}
        {loading && <p className="storage-alert" role="status">Başvurular yükleniyor…</p>}
        {loadError && <div className="storage-alert" role="alert"><AlertTriangle size={23} /><div><strong>API kayıtları yüklenemedi.</strong><p>{loadError}</p><button className="text-button" onClick={retry}><RotateCcw size={15} />Yeniden dene</button></div></div>}
        {view === 'dashboard' && <Dashboard applications={applications} onFilter={filter} />}
        {!loading && !loadError && <ApplicationList applications={applications} filtered={filtered} query={query} setQuery={setQuery} status={status} setStatus={setStatus} onAdd={() => setModal({ type: 'form' })} onEdit={application => setModal({ type: 'form', application })} onDelete={application => setModal({ type: 'delete', application })} onDemo={apiMode ? undefined : () => setModal({ type: 'demo' })} view={view} />}
        <footer className="page-footer"><span><ShieldCheck size={15} />{apiMode ? 'API modu · Başvurular hesabına bağlı.' : 'Sadece bu tarayıcıda, senin kontrolünde.'}</span><span>Bir sonraki adımın için tasarlandı <Heart size={13} /></span></footer>
      </main>
    </div>
    {modal?.type === 'form' && <ApplicationForm application={modal.application} onSave={saveForm} onClose={closeModal} notify={notify} saving={saving} />}
    {modal?.type === 'delete' && <Modal title="Başvuru silinsin mi?" description="Bu işlem geri alınamaz." onClose={closeModal}><div className="confirm-content"><span className="confirm-icon"><Trash2 size={25} /></span><p><strong>{modal.application.company}</strong> şirketindeki <strong>{modal.application.position}</strong> başvurusunu silmek üzeresin.</p></div><div className="modal-footer justify-end"><button className="button button-secondary" onClick={closeModal} disabled={saving}>Vazgeç</button><button className="button button-danger" disabled={saving} onClick={async () => { if (await remove(modal.application.id)) setModal(null); }}>{saving ? 'Siliniyor…' : 'Başvuruyu sil'}</button></div></Modal>}
    {modal?.type === 'demo' && <Modal title="Kurgusal örneklerle keşfet" description="Gerçek ilan veya doğrulanmış başvuru içermez." onClose={() => setModal(null)}><div className="help-content"><p>Beş farklı durumda, tamamen kurgusal şirket ve başvurular eklenir. Bu kayıtlar “Örnek” etiketi taşır; istediğin zaman düzenleyebilir veya silebilirsin.</p></div><div className="modal-footer justify-end"><button className="button button-secondary" onClick={() => setModal(null)}>Vazgeç</button><button className="button button-primary" onClick={() => { if (loadDemo(createDemoApplications())) setModal(null); }}>Örnekleri ekle</button></div></Modal>}
    {modal?.type === 'reset' && <Modal title="Yerel veriler sıfırlansın mı?" description="Bu uygulamanın tarayıcıdaki tüm başvuru kayıtları silinir." onClose={() => setModal(null)}><div className="help-content"><p>Bu işlem geri alınamaz. Bozulmuş kayıtlar dahil, bu uygulamaya ait yerel başvuru verileri kaldırılır.</p></div><div className="modal-footer justify-end"><button className="button button-secondary" onClick={() => setModal(null)}>Vazgeç</button><button className="button button-danger" onClick={() => { if (reset()) setModal(null); }}>Verileri sıfırla</button></div></Modal>}
    {modal?.type === 'help' && <Modal title="Kariyer yolculuğuna küçük bir rehber" onClose={() => setModal(null)}><div className="help-content"><h3>Başvurunu ekle ve güncel tut</h3><p>Şirket, pozisyon, ülke, tarih ve durum alanları zorunludur. İlan bağlantısı ve kişisel notlarını da ekleyebilirsin. Başvurulacak kayıtları için planladığın tarihi seç.</p><h3>Her adımı takip et</h3><p>İstatistik kartları ve durum etiketleri listeyi filtreler. Şirket veya ülke aramasıyla başvurularına hızla ulaşabilirsin. Kalem simgesiyle bilgilerini ve notlarını düzenle.</p><h3>Verilerin nerede?</h3><p>{apiMode ? 'API modunda yalnızca kendi hesabına ait kayıtları görebilirsin. Tarayıcıdaki yerel kayıtların bu moddan ayrıdır.' : 'Yerel modda kayıtlar bu tarayıcının localStorage alanında saklanır. Tarayıcı verilerini temizlersen kayıtların silinir. Aynı anda tek sekmede çalışmanı öneririz.'}</p>{!apiMode && <><h3>Örnek kayıtlar</h3><p>İsteğe bağlı örnekler tamamen kurgusaldır. Gerçek şirket ilanlarını veya doğrulanmış başvuruları temsil etmez.</p></>}</div><div className="modal-footer justify-end"><button className="button button-primary" onClick={() => setModal(null)}>Anladım</button></div></Modal>}
    <Toast toast={toast} onClose={() => setToast(null)} />
  </div>;
}
