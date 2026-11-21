import { useEffect, useRef } from 'react';
import { CheckCircle2, AlertCircle, X } from 'lucide-react';

export default function Toast({ toast, onClose }) {
  const ref = useRef(null);
  useEffect(() => {
    // Popover üst katmanı, bildirimleri açık dialog pencerelerinin üzerinde tutar.
    if (toast) ref.current?.showPopover();
    else ref.current?.hidePopover();
  }, [toast]);
  return <div ref={ref} popover="manual" className="toast-region" aria-live="polite" aria-atomic="true">{toast && <div key={toast.id} className={`toast ${toast.type}`} role={toast.type === 'error' ? 'alert' : 'status'}>{toast.type === 'error' ? <AlertCircle size={21} /> : <CheckCircle2 size={21} />}<span>{toast.message}</span><button className="icon-button" onClick={onClose} aria-label="Bildirimi kapat"><X size={17} /></button></div>}</div>;
}
