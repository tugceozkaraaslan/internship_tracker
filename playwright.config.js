import { defineConfig } from '@playwright/test';

const api = 'http://127.0.0.1:18022';
const frontend = 'http://127.0.0.1:15174';
const python = process.env.TRACKER_TEST_PYTHON || 'python';

export default defineConfig({
  testDir: './tests/browser',
  workers: 1,
  use: { baseURL: frontend, channel: process.env.TRACKER_TEST_BROWSER || undefined },
  webServer: [
    {
      command: `"${python}" -m tests.browser.api_fixture`,
      env: { TRACKER_ENV: 'development', TRACKER_HOST: '127.0.0.1', TRACKER_PORT: '18022',
        TRACKER_CORS_ORIGINS: frontend, DATA_STORE: 'memory', DATABASE_URL: '',
        SUPABASE_URL: 'https://test.invalid', SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_fixture' },
      url: `${api}/health`,
    },
    {
      command: 'npm run dev -- --port 15174 --strictPort',
      env: { VITE_DATA_MODE: 'api', VITE_API_URL: api, VITE_SUPABASE_URL: 'https://test.invalid',
        VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_fixture' },
      url: frontend,
    },
  ],
});
