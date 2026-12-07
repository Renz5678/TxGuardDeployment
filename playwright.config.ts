import { defineConfig, devices } from '@playwright/test';

const LIVE_LEDGER_E2E = process.env['VITE_ENABLE_LIVE_LEDGER'] === 'true';
const PREVIEW_PORT = LIVE_LEDGER_E2E ? 4174 : 4173;
const SERVER_COMMAND = LIVE_LEDGER_E2E
  ? `npm run typecheck && npx vite build --outDir dist-ledger && npm run preview -- --outDir dist-ledger --port ${PREVIEW_PORT} --strictPort`
  : `npm run build && npm run preview -- --port ${PREVIEW_PORT} --strictPort`;

export default defineConfig({
  testDir: './e2e',
  testMatch: /.*\.spec\.ts/,
  testIgnore: LIVE_LEDGER_E2E ? undefined : /live-ledger\.spec\.ts/,
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  // Keep one Chromium worker so Docker containers never starve Monaco lazy loads.
  workers: 1,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: `http://127.0.0.1:${PREVIEW_PORT}`,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1280, height: 800 },
      },
    },
  ],
  webServer: {
    command: SERVER_COMMAND,
    url: `http://127.0.0.1:${PREVIEW_PORT}`,
    // Pin flag explicitly so a developer's local .env never leaks into offline E2E runs.
    env: {
      VITE_ENABLE_LIVE_LEDGER: LIVE_LEDGER_E2E ? 'true' : 'false',
    },
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
