export const STATUSES = ['Başvurulacak', 'Başvuruldu', 'Mülakat', 'Teklif', 'Ret'];
export const STATUS_CLASSES = {
  Başvurulacak: 'status-planned', Başvuruldu: 'status-applied',
  Mülakat: 'status-interview', Teklif: 'status-offer', Ret: 'status-rejected',
};

export function localDate() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

export function isValidDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000')) return false;
  const date = new Date(`${value}T12:00:00Z`);
  return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value;
}

export function validateApplication(values) {
  const errors = {};
  for (const [key, label, max] of [['company', 'Şirket adı', 100], ['position', 'Pozisyon', 120], ['country', 'Ülke', 80]]) {
    if (!values[key]?.trim()) errors[key] = `${label} zorunludur.`;
    else if (values[key].trim().length > max) errors[key] = `${label} en fazla ${max} karakter olabilir.`;
  }
  if (!isValidDate(values.date)) errors.date = 'Geçerli bir başvuru tarihi seçin.';
  if (!STATUSES.includes(values.status)) errors.status = 'Geçerli bir durum seçin.';
  if (values.url?.trim()) {
    try {
      const url = new URL(values.url.trim());
      if (!['https:', 'http:'].includes(url.protocol)) throw new Error();
    } catch { errors.url = 'http:// veya https:// ile başlayan geçerli bir adres yazın.'; }
    if (values.url.length > 2000) errors.url = 'İlan adresi en fazla 2000 karakter olabilir.';
  }
  if (values.notes?.length > 3000) errors.notes = 'Notlar en fazla 3000 karakter olabilir.';
  return errors;
}

export function formatDate(value) {
  return new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(`${value}T12:00:00`));
}

export function createDemoApplications() {
  return [
    ['demo-1', 'Pusula Atölye', 'Frontend Geliştirici Stajyeri', 'Türkiye', 'Mülakat', '2026-11-18'],
    ['demo-2', 'Mavi Piksel', 'Ürün Tasarımı Stajyeri', 'Almanya', 'Başvuruldu', '2026-11-16'],
    ['demo-3', 'Yörünge Lab', 'Yazılım Geliştirici', 'Hollanda', 'Teklif', '2026-11-14'],
    ['demo-4', 'Kurgusal Teknoloji', 'Veri Analizi Stajyeri', 'Türkiye', 'Başvurulacak', '2026-11-12'],
    ['demo-5', 'Örnek Stüdyo', 'React Geliştirici Stajyeri', 'İngiltere', 'Ret', '2026-11-10'],
  ].map(([id, company, position, country, status, date]) => ({ id, company, position, country, status, date, url: '', notes: 'Bu kayıt yalnızca arayüzü denemek için oluşturulmuştur. Şirket ve başvuru tamamen kurgusaldır.', isDemo: true }));
}
