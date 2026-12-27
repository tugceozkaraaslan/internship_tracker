import test from 'node:test';
import assert from 'node:assert/strict';
import { createDemoApplications, isValidDate, validateApplication } from './applications.js';
import { STORAGE_KEY, clearApplications, loadApplications, saveApplications } from '../services/applicationStorage.js';

const valid = { id: 'one', company: 'Deneme', position: 'Stajyer', country: 'Türkiye', date: '2026-11-20', status: 'Başvurulacak', url: '', notes: '' };
function memoryStorage() {
  const data = new Map();
  return { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value), removeItem: key => data.delete(key) };
}

test('Zorunlu alanları, imkânsız tarihleri ve güvenli olmayan URL protokollerini reddeder', () => {
  assert.deepEqual(validateApplication(valid), {});
  assert.equal(isValidDate('2024-02-29'), true);
  assert.equal(isValidDate('0000-01-01'), false);
  assert.equal(isValidDate('2026-02-29'), false);
  assert.equal(isValidDate('2026-02-30'), false);
  const errors = validateApplication({ ...valid, company: ' ', position: '', country: '', date: 'bozuk', status: 'Bilinmeyen', url: 'javascript:alert(1)' });
  assert.deepEqual(Object.keys(errors).sort(), ['company', 'country', 'date', 'position', 'status', 'url']);
  assert.deepEqual(validateApplication({ ...valid, url: 'https://example.com/jobs' }), {});
});

test('Boş depo, ekleme, güncelleme, silme ve yeniden yükleme çalışır', () => {
  const storage = memoryStorage();
  assert.deepEqual(loadApplications(storage), []);
  saveApplications([valid], storage);
  assert.deepEqual(loadApplications(storage), [valid]);
  const updated = { ...valid, status: 'Mülakat', notes: 'İlk görüşme' };
  saveApplications([updated], storage);
  assert.deepEqual(loadApplications(storage), [updated]);
  saveApplications([], storage);
  assert.deepEqual(loadApplications(storage), []);
  clearApplications(storage);
  assert.equal(storage.getItem(STORAGE_KEY), null);
});

test('Bozuk veya uyumsuz veri üzerine yazılmadan hata verir', () => {
  const storage = memoryStorage();
  for (const raw of ['bozuk json', 'null', '{"version":2,"applications":[]}', JSON.stringify({ version: 1, applications: [{ ...valid, company: 42 }] }), JSON.stringify({ version: 1, applications: [valid, valid] })]) {
    storage.setItem(STORAGE_KEY, raw);
    assert.throws(() => loadApplications(storage));
    assert.equal(storage.getItem(STORAGE_KEY), raw);
  }
});

test('Depolama izin ve kota hatalarını çağırana iletir', () => {
  const storage = { getItem() { throw new Error('SecurityError'); }, setItem() { throw new Error('QuotaExceededError'); }, removeItem() { throw new Error('SecurityError'); } };
  assert.throws(() => loadApplications(storage), /SecurityError/);
  assert.throws(() => saveApplications([valid], storage), /QuotaExceededError/);
  assert.throws(() => clearApplications(storage), /SecurityError/);
});

test('Örneklerin tümü açıkça kurgusal ve geçerlidir', () => {
  const records = createDemoApplications();
  assert.equal(records.length, 5);
  records.forEach(record => { assert.equal(record.isDemo, true); assert.deepEqual(validateApplication(record), {}); assert.match(record.notes, /kurgusal/); });
});
