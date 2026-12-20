import { defineConfig, devices } from '@playwright/test';

const apiPort = 3101;
const frontendPort = 3100;
const reuseExistingServer = process.env.PLAYWRIGHT_REUSE_SERVER === 'true';

export default defineConfig({
  testDir: './e2e',
  // The E2E server applies the same per-IP protection as the local storefront.
  // Run the stateful, shared-database suite serially so parallel workers do not
  // collectively trip that protection and mask application regressions.
  workers: 1,
  globalSetup: './e2e/global-setup.ts',
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  timeout: 90_000,
  reporter: process.env.CI ? [['html'], ['list']] : 'list',
  use: {
    baseURL: `http://127.0.0.1:${frontendPort}`,
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], channel: undefined, launchOptions: { executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' } } },
    { name: 'mobile', use: { ...devices['iPhone 13'], launchOptions: { executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' } } },
  ],
  webServer: [
    {
      command: 'node BackEnd/scripts/start-e2e.mjs',
      cwd: '..',
      url: `http://127.0.0.1:${apiPort}/api/v1/health`,
      reuseExistingServer,
      timeout: 60_000,
      env: { E2E_DATABASE_URL: process.env.E2E_DATABASE_URL ?? '', E2E_PORT: String(apiPort), E2E_ORIGIN: `http://127.0.0.1:${frontendPort}` },
    },
    {
      command: 'next dev --port 3100',
      cwd: '.',
      url: `http://127.0.0.1:${frontendPort}/en`,
      reuseExistingServer,
      timeout: 60_000,
      env: { NEXT_PUBLIC_API_URL: `http://127.0.0.1:${apiPort}/api/v1`, NEXT_DIST_DIR: '.next-e2e' },
    },
  ],
});
