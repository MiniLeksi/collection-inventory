// End-to-end tests: a real browser opens the finished (built) app, exactly as it will be published.
// Two sizes: a laptop and a phone. Real iPhone Safari is checked by the owner (see docs/how-to/install.md).
import { defineConfig, devices } from '@playwright/test';

const PORT = 4173;

export default defineConfig({
  testDir: 'e2e',
  reporter: 'list',
  retries: process.env.CI ? 1 : 0,
  use: {
    baseURL: `http://localhost:${PORT}/`,
    serviceWorkers: 'allow', // the offline helper must be allowed to run
    trace: 'retain-on-failure',
  },
  webServer: {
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
