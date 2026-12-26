import { defineConfig, devices } from '@playwright/test';

// Set BASE_URL to run the same tests against a deployed site.
const liveUrl = process.env.BASE_URL;

export default defineConfig({
  testDir: 'tests/e2e',
  forbidOnly: !!process.env.CI,
  retries: 0,
  // The tests run the dice model on the processor. The machines of GitHub are too slow for two at
  // once, and with more than four a fast laptop also misses throws.
  workers: process.env.CI ? 1 : 4,
  expect: { timeout: process.env.CI ? 15_000 : 5_000 },
  timeout: process.env.CI ? 60_000 : 30_000,
  use: {
    baseURL: liveUrl ?? 'http://localhost:4173/',
    // Saving the whole site would slow down every test. Only offline.spec.ts allows it.
    serviceWorkers: 'block',
  },
  projects: [
    // Both browsers get fake cameras: a moving test image.
    {
      name: 'firefox',
      use: {
        ...devices['Desktop Firefox'],
        launchOptions: {
          firefoxUserPrefs: {
            'media.navigator.streams.fake': true,
            'media.navigator.permission.disabled': true,
          },
        },
      },
    },
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        launchOptions: {
          args: [
            '--use-fake-ui-for-media-stream',
            '--use-fake-device-for-media-stream=device-count=3',
          ],
        },
      },
    },
  ],
  webServer: liveUrl
    ? undefined
    : [
        {
          // Not over IPv6: from there, Firefox finds no addresses for a direct connection.
          command: 'npm run build && npm run preview -- --host 127.0.0.1 --port 4173 --strictPort',
          url: 'http://localhost:4173/',
          reuseExistingServer: false,
        },
        {
          command: 'node ../server/src/main.ts',
          url: 'http://127.0.0.1:8787/signal',
          reuseExistingServer: false,
        },
      ],
});
