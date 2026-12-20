// End-to-end tests: a real browser opens the finished (built) app, exactly as it will be published.
// Two sizes: a laptop and a phone. Real iPhone Safari is checked by the owner (see docs/how-to/install.md).
import { defineConfig, devices } from '@playwright/test';

const PORT = 4173;
// Set LIVE_URL to run the same tests against the published site instead of a local build (npm run test:live).
const LIVE_URL = process.env.LIVE_URL;
const SPEED = /@speed/;
const laptop = { ...devices['Desktop Chrome'] };
const phone = { ...devices['Pixel 7'] };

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
  // The speed tests (tag @speed) measure the app, so nothing else may run beside them: they come after all the
  // others, one at a time (decision 133). To run one quickly by itself: npx playwright test <file> --no-deps.
  projects: [
    { name: 'laptop', grepInvert: SPEED, use: laptop },
    { name: 'phone', grepInvert: SPEED, use: phone },
    { name: 'laptop-speed', grep: SPEED, use: laptop, workers: 1, dependencies: ['laptop', 'phone'] },
    { name: 'phone-speed', grep: SPEED, use: phone, workers: 1, dependencies: ['laptop-speed'] },
  ],
});
