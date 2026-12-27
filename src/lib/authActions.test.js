import test from 'node:test';
import assert from 'node:assert/strict';
import { signOutSession, submitCredentials } from '../services/authActions.js';
import { createApplicationApi } from '../services/applicationApi.js';

function activeSession() {
  return { user: { id: 'fixture-user' }, access_token: 'fixture-token', expires_at: Date.now() / 1000 + 3600 };
}

test('Kayıt isteği onay bağlantısını iletir ve e-posta doğrulaması bekleniyorsa bildirir', async () => {
  const auth = {
    async signUp(values) {
      assert.deepEqual(values, {
        email: 'test@example.invalid', password: 'test-only',
        options: { emailRedirectTo: 'http://127.0.0.1:5173' },
      });
      return { data: { user: { id: 'fixture-user' }, session: null }, error: null };
    },
  };
  assert.deepEqual(await submitCredentials(auth, 'register', ' test@example.invalid ', 'test-only',
    'http://127.0.0.1:5173'), { session: null, needsConfirmation: true });
});

test('E-posta onayı kapalıyken kayıt oturumu dashboard için döndürülür', async () => {
  const session = activeSession();
  const auth = { signUp: async () => ({ data: { user: session.user, session }, error: null }) };
  assert.deepEqual(await submitCredentials(auth, 'register', 'test@example.invalid', 'test-only'),
    { session, needsConfirmation: false });
});

test('Eksik, süresi dolmuş veya hatalı oturum giriş başarısı olarak dönmez', async () => {
  const session = activeSession();
  for (const data of [
    { user: session.user, session: null },
    { user: session.user, session: { ...session, expires_at: 0 } },
    { user: session.user, session: { ...session, access_token: '' } },
  ]) {
    const auth = { signInWithPassword: async () => ({ data, error: null }) };
    await assert.rejects(submitCredentials(auth, 'login', 'test@example.invalid', 'test-only'), /geçerli bir oturum/);
  }
  const error = new Error('Kayıt reddedildi.');
  const auth = { signUp: async () => ({ data: { session }, error }) };
  await assert.rejects(submitCredentials(auth, 'register', 'test@example.invalid', 'test-only'), error);
});

test('Giriş şifre akışını, çıkış mevcut oturum kapsamını kullanır ve hatayı iletir', async () => {
  const session = activeSession();
  const auth = {
    async signInWithPassword(values) {
      assert.equal(values.email, 'test@example.invalid');
      return { data: { session }, error: null };
    },
    async signOut(options) {
      assert.deepEqual(options, { scope: 'local' });
      return { error: new Error('test-only') };
    },
  };
  assert.deepEqual(await submitCredentials(auth, 'login', 'test@example.invalid', 'test-only'), { session, needsConfirmation: false });
  await assert.rejects(signOutSession(auth), /test-only/);
  auth.signOut = async () => ({ error: null });
  await signOutSession(auth);
});

test('API Bearer token ile istek yapar, 401 yanıtını yeniden denemez', async t => {
  let rejected;
  const request = t.mock.method(globalThis, 'fetch', async (_url, options) => {
    assert.equal(options.headers.Authorization, 'Bearer fixture-token');
    return new Response(null, { status: 401 });
  });
  const api = createApplicationApi('http://test.invalid', async () => 'fixture-token', token => { rejected = token; });
  await assert.rejects(api.list(), { status: 401 });
  assert.equal(rejected, 'fixture-token');
  assert.equal(request.mock.callCount(), 1);
});
test('Geçici Auth kesintisinden sonra aynı oturum listeyi yeniden yükleyebilir', async t => {
  let available = false;
  t.mock.method(globalThis, 'fetch', async () => available
    ? Response.json([])
    : Response.json({ detail: { code: 'AUTH_UNAVAILABLE' } }, { status: 503 }));
  const api = createApplicationApi('https://test.invalid', async () => 'fixture', () => assert.fail('Oturum reddedildi'));
  await assert.rejects(api.list(), { status: 503 });
  available = true;
  assert.deepEqual(await api.list(), []);
});
