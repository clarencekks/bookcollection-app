import { defineConfig, devices } from '@playwright/test';
import { apiUrl, appUrl, localKeys, mailUrl } from './e2e/environment.js';

const { publishable } = localKeys();
for (const [service, url] of [['Supabase Auth', apiUrl + '/auth/v1/health'], ['Mailpit', mailUrl + '/api/v1/messages']]) {
  const response = await fetch(url, { signal: AbortSignal.timeout(5000) }).catch(() => null);
  if (!response?.ok) throw new Error(service + ' is unavailable in the dedicated local E2E stack.');
}

export default defineConfig({
  testDir: './e2e',
  testMatch: '**/*.e2e.js',
  timeout: 45_000,
  expect: { timeout: 10_000 },
  workers: 1,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: { baseURL: appUrl, trace: 'retain-on-failure', screenshot: 'only-on-failure' },
  projects: [
    { name: 'chromium', testIgnore: '**/scanner.e2e.js', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile-chromium', testMatch: '**/scanner.e2e.js', use: { ...devices['Pixel 7'] } },
  ],
  webServer: {
    command: 'node server.js --dev',
    url: appUrl,
    reuseExistingServer: false,
    env: {
      DISABLE_VITE_HMR: '1',
      HOST: '127.0.0.1',
      PORT: new URL(appUrl).port,
      VITE_SUPABASE_URL: apiUrl,
      VITE_SUPABASE_PUBLISHABLE_KEY: publishable,
    },
  },
});
