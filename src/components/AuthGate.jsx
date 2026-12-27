import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { BriefcaseBusiness, LogIn, UserRoundPlus } from 'lucide-react';
import { apiMode, supabase } from '../services/supabaseAuth.js';
import { isUsableSession, signOutSession, submitCredentials } from '../services/authActions.js';

const App = lazy(() => import('../App.jsx'));

export default function AuthGate() {
  return <Suspense fallback={<p role="status">Panel yükleniyor…</p>}><SessionGate /></Suspense>;
}

function SessionGate() {
  if (!apiMode) return <App />;
  if (!supabase) {
    return <AuthLayout><p role="alert">Giriş için Supabase proje adresini ve publishable anahtarını yapılandırın.</p></AuthLayout>;
  }
  return <Account />;
}

function Account() {
  const [session, setSession] = useState(null);
  const [initializing, setInitializing] = useState(true);
  const [rejectedTokens, setRejectedTokens] = useState(() => new Map());
  const [notice, setNotice] = useState('');
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event, next) => {
      setSession(isUsableSession(next) ? next : null);
      setInitializing(false);
      if (event === 'SIGNED_OUT') setRejectedTokens(new Map());
    });
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session?.expires_at) return;
    const delay = Math.max(0, session.expires_at * 1000 - Date.now());
    const timer = setTimeout(() => {
      setSession(current => current === session ? null : current);
      setNotice('Oturum süreniz doldu. Devam etmek için yeniden giriş yapın.');
    }, Math.min(delay, 2_147_483_647));
    return () => clearTimeout(timer);
  }, [session]);

  const userId = session?.user.id;
  const getAccessToken = useCallback(async () => {
    try {
      const { data, error } = await supabase.auth.getSession();
      if (error || !userId || !isUsableSession(data.session) || data.session.user.id !== userId) return null;
      return data.session.access_token;
    } catch {
      return null;
    }
  }, [userId]);

  const onUnauthorized = useCallback((token, message = 'Oturum doğrulanamadı. Devam etmek için yeniden giriş yapın.') => {
    if (token) setRejectedTokens(current => new Map(current).set(token, message));
    else {
      setSession(current => current?.user.id === userId ? null : current);
      setNotice(message);
    }
  }, [userId]);

  async function logout() {
    setSigningOut(true);
    setNotice('');
    try {
      await signOutSession(supabase.auth);
      setSession(null);
    } catch {
      setNotice('Çıkış tamamlanamadı. Yeniden deneyin.');
    } finally {
      setSigningOut(false);
    }
  }

  if (initializing) return <AuthLayout><p role="status">Oturum kontrol ediliyor…</p></AuthLayout>;
  if (signingOut) return <AuthLayout><p role="status">Oturum kapatılıyor…</p></AuthLayout>;
  if (!session || rejectedTokens.has(session.access_token)) {
    const message = session ? rejectedTokens.get(session.access_token) : notice;
    return <SignInForm notice={message} onSession={next => {
      setNotice('');
      setSession(current => current === session ? next : current);
    }} />;
  }
  return <App key={userId} getAccessToken={getAccessToken} onUnauthorized={onUnauthorized}
    onLogout={logout} signingOut={signingOut} accountNotice={notice} />;
}

function AuthLayout({ children }) {
  return (
    <main className="grid min-h-screen place-items-center">
      <section className="applications-card w-full max-w-md p-7 sm:p-9" aria-labelledby="auth-title">
        <div className="brand mb-5">
          <span className="brand-symbol"><BriefcaseBusiness size={21} /></span>
          <span>internship<span className="brand-light">tracker</span><span className="brand-dot">.</span></span>
        </div>
        <h1 id="auth-title" className="mb-5 text-2xl font-semibold">Hesabın</h1>
        {children}
      </section>
    </main>
  );
}

function SignInForm({ notice, onSession }) {
  const [register, setRegister] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    const values = new FormData(event.currentTarget);
    setBusy(true);
    setResult(null);
    try {
      const { session, needsConfirmation } = await submitCredentials(
        supabase.auth, register ? 'register' : 'login', values.get('email'), values.get('password'),
        window.location.origin,
      );
      if (session) onSession(session);
      else if (needsConfirmation) setResult({ message: 'E-posta doğrulaması gerekiyor. Gelen kutunuzdaki bağlantıyı açın, ardından giriş yapın.' });
    } catch (error) {
      const message = error.code === 'email_not_confirmed'
        ? 'Giriş yapmadan önce e-posta adresinizi doğrulayın.'
        : register ? 'Kayıt tamamlanamadı. E-posta ve şifreyi kontrol edip yeniden deneyin.'
          : 'Giriş yapılamadı. E-posta ve şifrenizi kontrol edip yeniden deneyin.';
      setResult({ error: true, message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout>
      {notice && <p role="status" className="mb-4 text-sm">{notice}</p>}
      <form onSubmit={submit}>
        <fieldset disabled={busy} className="space-y-4">
          <div className="form-field">
            <label htmlFor="auth-email">E-posta</label>
            <input id="auth-email" name="email" type="email" autoComplete="email" required />
          </div>
          <div className="form-field">
            <label htmlFor="auth-password">Şifre</label>
            <input key={register} id="auth-password" name="password" type="password"
              autoComplete={register ? 'new-password' : 'current-password'} minLength={register ? 6 : undefined} required />
          </div>
          <button type="submit" className="button button-primary w-full">
            {register ? <UserRoundPlus size={18} /> : <LogIn size={18} />}
            {busy ? 'İşleniyor…' : register ? 'Hesap oluştur' : 'Giriş yap'}
          </button>
        </fieldset>
      </form>
      {result && <p role={result.error ? 'alert' : 'status'} className="mt-4 text-sm">{result.message}</p>}
      <button type="button" className="text-button mt-3" disabled={busy}
        onClick={() => { setRegister(value => !value); setResult(null); }}>
        {register ? 'Zaten hesabın var mı? Giriş yap' : 'Yeni hesap oluştur'}
      </button>
    </AuthLayout>
  );
}
