import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e', timeout: 90_000, retries: 0, workers: 1, reporter: 'list', expect: { timeout: 10_000 },
  use: {
    baseURL: `http://localhost:${process.env.E2E_PORT ?? 3100}`, locale: 'it-IT', trace: 'on-first-retry', actionTimeout: 6_000, ...devices['Desktop Chrome'],
    launchOptions: { executablePath: process.env.PW_CHROMIUM || undefined },
  },
  webServer: { command: 'node scripts/e2e-server.mjs', url: `http://localhost:${process.env.E2E_PORT ?? 3100}/api/health`, timeout: 60_000, reuseExistingServer: false },
});
