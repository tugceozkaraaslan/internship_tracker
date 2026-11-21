import { authStorageKey } from '../src/services/authStorageKey.js';

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const jwt = /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;

export class CheckError extends Error {}

export function isLoopback(hostname) {
  return ['127.0.0.1', 'localhost', '[::1]'].includes(hostname);
}

export function storedSession(storage, projectUrl) {
  try {
    const key = authStorageKey(new URL(projectUrl).hostname);
    return JSON.parse(storage.getItem(key));
  } catch {
    return null;
  }
}

function sessionClaims(session) {
  const token = session?.access_token;
  if (typeof token !== 'string' || token.length > 8192 || !jwt.test(token)) {
    throw new CheckError('Geçerli biçimde bir yerel oturum bulunamadı. Önce uygulamada giriş yap.');
  }
  let claims;
  try {
    claims = JSON.parse(atob(token.split('.')[1].replaceAll('-', '+').replaceAll('_', '/')));
  } catch {
    throw new CheckError('Oturumun JWT biçimi okunamadı.');
  }
  if (typeof claims?.sub !== 'string' || !uuid.test(claims.sub) || !Number.isInteger(claims.exp)) {
    throw new CheckError('Oturumun kullanıcı veya süre bilgisi geçersiz.');
  }
  if (claims.exp <= Date.now() / 1000) {
    throw new CheckError('Oturumun süresi doldu. Uygulama sekmesine dön ve oturum yenilendikten sonra tekrar dene.');
  }
  return claims.sub.toLowerCase();
}

export async function checkIsolation({ apiUrl, session, role, reference = '', report = () => {}, fetcher = fetch }) {
  let api;
  try {
    api = new URL(apiUrl);
    if (!isLoopback(api.hostname) || !['http:', 'https:'].includes(api.protocol)
      || api.username || api.password || api.pathname !== '/' || api.search || api.hash) throw new Error();
  } catch {
    throw new CheckError('Test için FastAPI adresi yerel bir loopback adresi olmalı.');
  }
  const subject = sessionClaims(session);
  const [id, nonce, ownerDigest] = reference.trim().split(':');
  const identityDigest = async salt => {
    const bytes = new TextEncoder().encode(`${salt}:${subject}`);
    const digest = await crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
  };
  if (role === 'B' && (!uuid.test(id) || !/^[0-9a-f]{32}$/.test(nonce)
    || !/^[0-9a-f]{64}$/.test(ownerDigest) || reference.trim().split(':').length !== 3)) {
    throw new CheckError('A oturumunda üretilen test referansını yapıştır.');
  }

  async function get(path, label, expected) {
    let response;
    try {
      response = await fetcher(api.origin + path, {
        method: 'GET',
        headers: { Authorization: `Bearer ${session.access_token}` },
        redirect: 'error',
        credentials: 'omit',
        cache: 'no-store',
      });
    } catch {
      throw new CheckError('Yerel FastAPI’ye ulaşılamadı. Backend’in çalıştığını ve CORS adresini kontrol et.');
    }
    report(`${role} · GET ${label} → ${response.status} (beklenen ${expected})`);
    if (response.status === 401) {
      throw new CheckError('API oturumu reddetti (401). Yanıt, reddin ayrıntılı nedenini açıklamıyor.');
    }
    if (response.status !== expected) throw new CheckError('Beklenmeyen HTTP yanıtı. Test durduruldu.');
    return response;
  }

  const listing = await get('/applications', '/applications', 200);
  const rows = await listing.json();
  if (!Array.isArray(rows)) throw new CheckError('Başvuru listesi beklenen biçimde değil.');
  if (role === 'A') {
    const record = rows.find(row => uuid.test(row?.id))?.id?.toLowerCase();
    if (!record) throw new CheckError('A hesabında okunabilecek mevcut başvuru bulunamadı.');
    await get(`/applications/${record}`, '/applications/{id}', 200);
    const salt = Array.from(crypto.getRandomValues(new Uint8Array(16)), byte =>
      byte.toString(16).padStart(2, '0')).join('');
    return `${record}:${salt}:${await identityDigest(salt)}`;
  }
  // Treat the JWT subject as an identity only after FastAPI has accepted it.
  if (await identityDigest(nonce) === ownerDigest) {
    throw new CheckError('A ve B oturumları aynı Supabase kullanıcısına ait. Farklı bir hesap aç.');
  }
  if (rows.some(row => row?.id?.toLowerCase() === id.toLowerCase())) {
    throw new CheckError('B listesinde A’nın test kaydı göründü. Test durduruldu.');
  }
  report('A ve B farklı kullanıcılar. A’nın test kaydı B listesinde yok.');
  await get(`/applications/${id.toLowerCase()}`, '/applications/{id}', 404);
  return '';
}
