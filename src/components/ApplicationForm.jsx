import { useState } from 'react';
import { Save } from 'lucide-react';
import Modal from './Modal.jsx';
import { localDate, STATUSES, validateApplication } from '../lib/applications.js';

export default function ApplicationForm({ application, onSave, onClose, notify, saving }) {
  const [values, setValues] = useState(application || { company: '', position: '', country: '', url: '', date: localDate(), status: 'Başvurulacak', notes: '' });
  const [errors, setErrors] = useState({});
  function change(event) {
    const { name, value } = event.target;
    setValues(previous => ({ ...previous, [name]: value }));
    setErrors(previous => ({ ...previous, [name]: undefined }));
  }
  function submit(event) {
    event.preventDefault();
    if (saving) return;
    const nextErrors = validateApplication(values);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) {
      notify('Lütfen formdaki işaretli alanları kontrol edin.', 'error');
      event.currentTarget.querySelector(`[name="${Object.keys(nextErrors)[0]}"]`)?.focus();
      return;
    }
    onSave({ ...values, company: values.company.trim(), position: values.position.trim(), country: values.country.trim(), url: values.url.trim(), notes: values.notes.trim() });
  }
  const field = (name, label, options = {}) => <div className={`form-field ${options.full ? 'col-span-2' : ''}`}><label htmlFor={name}>{label}{options.required ? <span className="required"> *</span> : <span className="optional"> (isteğe bağlı)</span>}</label><input id={name} name={name} value={values[name]} onChange={change} type={options.type || 'text'} placeholder={options.placeholder} maxLength={options.maxLength} required={options.required} aria-invalid={Boolean(errors[name])} aria-describedby={errors[name] ? `${name}-error` : undefined} />{errors[name] && <p className="field-error" id={`${name}-error`}>{errors[name]}</p>}</div>;
  return <Modal wide title={application ? 'Başvuruyu düzenle' : 'Yeni bir adım at'} description={application ? 'Başvuru bilgilerini güncel tut.' : 'Başvurunu ekle, kariyer yolculuğunu takip etmeye başla.'} onClose={onClose}>
    <form noValidate onSubmit={submit}>
      <fieldset className="form-grid" disabled={saving}>
        {field('company', 'Şirket adı', { required: true, placeholder: 'Örn. şirket adı', maxLength: 100 })}
        {field('position', 'Pozisyon', { required: true, placeholder: 'Örn. Frontend Geliştirici Stajyeri', maxLength: 120 })}
        {field('country', 'Ülke', { required: true, placeholder: 'Örn. Türkiye', maxLength: 80 })}
        <div className="form-field"><label htmlFor="status">Durum <span className="required">*</span></label><select id="status" name="status" value={values.status} onChange={change}>{STATUSES.map(status => <option key={status}>{status}</option>)}</select></div>
        {field('date', 'Başvuru / planlanan tarih', { required: true, type: 'date' })}
        {field('url', 'İlan bağlantısı', { type: 'url', placeholder: 'https://...', maxLength: 2000 })}
        <div className="form-field col-span-2"><label htmlFor="notes">Notlar <span className="optional">(isteğe bağlı)</span></label><textarea id="notes" name="notes" rows={4} value={values.notes} onChange={change} maxLength={3000} placeholder="Görüşme detayları, sonraki adımlar veya kendine küçük bir not..." aria-invalid={Boolean(errors.notes)} aria-describedby={errors.notes ? 'notes-error' : undefined} />{errors.notes && <p className="field-error" id="notes-error">{errors.notes}</p>}</div>
      </fieldset>
      <div className="modal-footer"><span>* Zorunlu alanlar</span><div className="flex gap-3"><button type="button" className="button button-secondary" onClick={onClose} disabled={saving}>Vazgeç</button><button type="submit" disabled={saving} className="button button-primary"><Save size={17} />{saving ? 'Kaydediliyor…' : application ? 'Değişiklikleri kaydet' : 'Başvuruyu kaydet'}</button></div></div>
    </form>
  </Modal>;
}
