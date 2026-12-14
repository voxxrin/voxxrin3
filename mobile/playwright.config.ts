import { defineConfig } from '@playwright/test';

/**
 * E2E tests run against a locally started stack (`npm run dev` from repository root):
 * vite dev server on :5173 + firebase emulators (with imported data, containing snowcamp27 event).
 *
 * Tests are run sequentially: firestore emulator rules engine tends to choke when
 * several browsers hammer it in parallel.
 */
export default defineConfig({
  testDir: './tests/e2e/specs',
  testMatch: '**/*.e2e.ts',
  outputDir: './tests/e2e/.results',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 90_000,
  expect: { timeout: 15_000 },
  reporter: [['list'], ['html', { outputFolder: './tests/e2e/.report', open: 'never' }]],
  use: {
    baseURL: process.env.E2E_BASE_URL || 'http://localhost:5173',
    viewport: { width: 400, height: 850 },
    actionTimeout: 10_000,
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'chromium', use: { browserName: 'chromium' } },
    { name: 'firefox', use: { browserName: 'firefox' } },
    { name: 'webkit', use: { browserName: 'webkit' } },
  ],
});
