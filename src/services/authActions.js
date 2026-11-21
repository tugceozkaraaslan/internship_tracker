export function isUsableSession(session) {
  return typeof session?.access_token === 'string' && Boolean(session.access_token.trim())
    && typeof session.user?.id === 'string' && Boolean(session.user.id.trim())
    && Number.isFinite(session.expires_at) && session.expires_at > Date.now() / 1000;
}

export async function submitCredentials(auth, action, email, password, callbackUrl) {
  const credentials = { email: email.trim(), password };
  const { data, error } = action === 'register'
    ? await auth.signUp({
      ...credentials, options: { emailRedirectTo: callbackUrl },
    })
    : await auth.signInWithPassword(credentials);
  if (error) throw error;
  if (isUsableSession(data?.session)) return { session: data.session, needsConfirmation: false };
  if (action === 'register' && data?.user && data.session == null) {
    return { session: null, needsConfirmation: true };
  }
  throw new Error('Supabase geçerli bir oturum döndürmedi.');
}

export async function signOutSession(auth) {
  const { error } = await auth.signOut({ scope: 'local' });
  if (error) throw error;
}
