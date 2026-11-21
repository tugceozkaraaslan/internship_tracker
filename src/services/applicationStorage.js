import { validateApplication } from '../lib/applications.js';

export const STORAGE_KEY = 'internship-tracker.applications.v1';

function validateRecords(records) {
  const ids = new Set();
  return Array.isArray(records) && records.every(record => {
    if (!record || typeof record !== 'object' || typeof record.id !== 'string' || !record.id || ids.has(record.id)) return false;
    ids.add(record.id);
    if (!['company', 'position', 'country', 'date', 'status', 'url', 'notes'].every(key => typeof record[key] === 'string')) return false;
    return Object.keys(validateApplication(record)).length === 0;
  });
}

// Backend geçişinde yalnızca bu veri erişim katmanı değiştirilebilir.
export function loadApplications(storage = window.localStorage) {
  const raw = storage.getItem(STORAGE_KEY);
  if (raw === null) return [];
  const data = JSON.parse(raw);
  if (data.version !== 1 || !validateRecords(data.applications)) throw new Error('Geçersiz kayıt biçimi');
  return data.applications;
}

export function saveApplications(applications, storage = window.localStorage) {
  if (!validateRecords(applications)) throw new Error('Geçersiz kayıt');
  storage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, applications }));
}

export function clearApplications(storage = window.localStorage) {
  storage.removeItem(STORAGE_KEY);
}
