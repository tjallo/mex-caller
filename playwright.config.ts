import { defineConfig, devices } from '@playwright/test';

// Set BASE_URL to run the same tests against a deployed site.
const liveUrl = process.env.BASE_URL;

export default defineConfig({
  testDir: 'tests/e2e',
  forbidOnly: !!process.env.CI,
  retries: 0,
  use: { baseURL: liveUrl ?? 'http://localhost:4173/mex-caller/' },
  projects: [
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
  ],
  webServer: liveUrl
    ? undefined
    : {
        command: 'npm run build && npm run preview -- --port 4173 --strictPort',
        url: 'http://localhost:4173/mex-caller/',
        reuseExistingServer: false,
      },
});
