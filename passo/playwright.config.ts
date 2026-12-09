import { defineConfig, devices } from '@playwright/test';

/**
 * Test end-to-end sul build di produzione (npm run build prima), su un telefono emulato.
 * Avvio: npm run e2e
 */
export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  retries: process.env.CI ? 1 : 0,
  reporter: 'list',
  use: {
    ...devices['Pixel 7'],
    baseURL: 'http://localhost:4174',
    locale: 'it-IT',
    timezoneId: 'Europe/Rome',
    trace: 'off',
  },
  webServer: {
    command: 'npx vite preview --port 4174 --strictPort',
    url: 'http://localhost:4174',
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});
