import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

function httpsOrigin(value, name) {
  let url;
  try { url = new URL(value); } catch { /* Report the setting without its value. */ }
  if (!url || url.protocol !== 'https:' || url.origin !== value?.replace(/\/$/, '')) {
    throw new Error(`${name} için tam bir HTTPS origin gerekli.`);
  }
  return url.origin;
}

export default defineConfig(({ mode }) => {
  const plugins = [react(), tailwindcss()];
  if (mode === 'hosted' || process.env.CF_PAGES === '1') {
    const env = loadEnv(mode, process.cwd(), 'VITE_');
    if (env.VITE_DATA_MODE !== 'api' || !/^sb_publishable_[\w-]+$/.test(env.VITE_SUPABASE_PUBLISHABLE_KEY || '')) {
      throw new Error('Canlı build için API modu ve Supabase publishable anahtarı gerekli.');
    }
    const api = httpsOrigin(env.VITE_API_URL, 'VITE_API_URL');
    const auth = httpsOrigin(env.VITE_SUPABASE_URL, 'VITE_SUPABASE_URL');
    plugins.push({
      name: 'pages-security-headers',
      generateBundle() {
        this.emitFile({ type: 'asset', fileName: '_headers', source: [
          '/*',
          `  Content-Security-Policy: default-src 'self'; connect-src 'self' ${api} ${auth}; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'self'`,
          '  X-Content-Type-Options: nosniff',
          '  Referrer-Policy: no-referrer',
          '  Permissions-Policy: camera=(), microphone=(), geolocation=()',
          '  X-Frame-Options: DENY',
          '',
        ].join('\n') });
      },
    });
  }
  return { plugins };
});
