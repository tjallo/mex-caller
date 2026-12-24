import { defineConfig, devices } from '@playwright/test';

// Set BASE_URL to run the same tests against a deployed site.
const liveUrl = process.env.BASE_URL;

export default defineConfig({
  testDir: 'tests/e2e',
  forbidOnly: !!process.env.CI,
  retries: 0,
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
    : {
        command: 'npm run build && npm run preview -- --port 4173 --strictPort',
        url: 'http://localhost:4173/',
        reuseExistingServer: false,
      },
});
