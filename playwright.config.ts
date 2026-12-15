// End-to-end tests: a real browser opens the finished (built) app, exactly as it will be published.
// Two sizes: a laptop and a phone. Real iPhone Safari is checked by the owner (see docs/how-to/install.md).
import { defineConfig, devices } from '@playwright/test';

const PORT = 4173;
// Set LIVE_URL to run the same tests against the published site instead of a local build (npm run test:live).
const LIVE_URL = process.env.LIVE_URL;

export default defineConfig({
  testDir: 'e2e',
  reporter: 'list',
  retries: process.env.CI ? 1 : 0,
  use: {
    baseURL: LIVE_URL ?? `http://localhost:${PORT}/`,
    serviceWorkers: 'allow', // the offline helper must be allowed to run
    trace: 'retain-on-failure',
  },
  webServer: LIVE_URL
    ? undefined
    : {
        // Test the real build, not the development server: only the build has the offline helper.
        command: `npm run build && npm run preview -- --port ${PORT} --strictPort`,
        url: `http://localhost:${PORT}/`,
        reuseExistingServer: !process.env.CI,
        timeout: 180_000,
      },
  projects: [
    { name: 'laptop', use: { ...devices['Desktop Chrome'] } },
    { name: 'phone', use: { ...devices['Pixel 7'] } },
  ],
});
