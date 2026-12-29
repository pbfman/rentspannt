import { defineConfig, devices } from '@playwright/test';

// Mit E2E_URL laufen die Tests gegen einen schon laufenden Server, zum Beispiel den Docker-Container.
const extern = process.env.E2E_URL;

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : 4,
  use: { baseURL: extern ?? 'http://localhost:4174/', locale: 'de-DE', trace: 'retain-on-failure' },
  webServer: extern
    ? undefined
    : {
        command: 'npx vite preview --port 4174 --strictPort',
        url: 'http://localhost:4174/',
        reuseExistingServer: false,
      },
  projects: [
    { name: 'handy', use: { ...devices['Desktop Chrome'], viewport: { width: 390, height: 844 }, hasTouch: true } },
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
  ],
});
