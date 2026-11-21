import test from 'node:test';
import assert from 'node:assert/strict';
import { checkIsolation, storedSession } from '../../tools/live-isolation.js';

const id = '00000000-0000-4000-8000-000000000010';
const userA = '00000000-0000-4000-8000-000000000001';
const userB = '00000000-0000-4000-8000-000000000002';
const apiUrl = 'http://127.0.0.1:8000';
const session = (sub, exp = Math.floor(Date.now() / 1000) + 600, suffix = 'fixture') => ({
  access_token: `header.${Buffer.from(JSON.stringify({ sub, exp })).toString('base64url')}.${suffix}`,
});

test('Oturumu mevcut Supabase saklama anahtarından yalnızca okur', () => {
  const saved = session(userA);
  const storage = { getItem(key) {
    assert.equal(key, 'internship-tracker.auth.example.supabase.co');
    return JSON.stringify(saved);
  } };
  assert.deepEqual(storedSession(storage, 'https://example.supabase.co'), saved);
});

test('A kendi kaydını okur; B listeyi alır ve A kayıt isteğinde 404 alır', async () => {
  const requests = [];
  const statuses = [];
  const fixtureA = session(userA);
  const fetcher = async (url, options) => {
    requests.push(new URL(url).pathname);
    assert.equal(new URL(url).origin, apiUrl);
    assert.equal(options.method, 'GET');
    assert.equal(options.redirect, 'error');
    const isA = options.headers.Authorization === `Bearer ${fixtureA.access_token}`;
    if (new URL(url).pathname === '/applications') return Response.json(isA ? [{ id }] : []);
    return Response.json({}, { status: isA ? 200 : 404 });
  };
  const reference = await checkIsolation({ apiUrl, role: 'A', session: fixtureA, fetcher });
  assert.equal(reference.split(':')[0], id);
  assert.ok(!reference.includes(fixtureA.access_token) && !reference.includes(userA));
  await checkIsolation({ apiUrl, role: 'B', session: session(userB), reference, fetcher,
    report: message => statuses.push(message) });
  assert.deepEqual(requests, ['/applications', `/applications/${id}`, '/applications', `/applications/${id}`]);
  assert.match(statuses[2], /404/);
});

test('Farklı tokenı olan aynı hesabı reddeder; ayrı hesap saymaz', async () => {
  const fixtureA = session(userA);
  const fake = async () => Response.json([{ id }]);
  const reference = await checkIsolation({ apiUrl, role: 'A', session: fixtureA, fetcher: fake });
  let requests = 0;
  await assert.rejects(checkIsolation({ apiUrl, role: 'B', reference, session: session(userA, undefined, 'other'),
    fetcher: (...args) => { requests++; return fake(...args); } }), /aynı Supabase kullanıcısına/);
  assert.equal(requests, 1);
});

test('Süresi dolmuş oturum ve yerel olmayan API adresi ağ isteği yapmaz', async () => {
  const fetcher = () => assert.fail('A request must not be sent');
  await assert.rejects(checkIsolation({ apiUrl, role: 'A', session: session(userA, 1), fetcher }), /süresi doldu/);
  await assert.rejects(checkIsolation({ apiUrl: 'https://test.invalid', role: 'A',
    session: session(userA), fetcher }), /loopback/);
});

test('401 yanıtını yalnızca güvenli kategori ve durum koduyla bildirir', async () => {
  const results = [];
  await assert.rejects(checkIsolation({ apiUrl, role: 'A', session: session(userA),
    fetcher: async () => Response.json({ detail: 'private fixture' }, { status: 401 }),
    report: value => results.push(value) }), /API oturumu reddetti/);
  assert.deepEqual(results, ['A · GET /applications → 401 (beklenen 200)']);
});
