// Vite builds the app; Vitest (configured in the `test` block) runs the unit tests with the same settings.
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  // Relative paths, so the built app also works from a sub-folder such as GitHub Pages (ADR 0004).
  base: './',
  plugins: [
    react(),
    // Makes the app installable (Edge on Windows, Home Screen on iPhone) and able to open with no internet:
    // a "service worker" keeps a copy of every app file on the device and serves it when offline.
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: false, // registered by src/data/appUpdate.ts, which also reloads onto a new version (B-005)
      pwaAssets: { config: true, overrideManifestIcons: true }, // icons from pwa-assets.config.ts
      manifest: {
        name: 'Nevermore · Collection Inventory',
        short_name: 'Nevermore',
        description: 'Never buy the same thing twice.',
        lang: 'en',
        start_url: './',
        scope: './',
        display: 'standalone',
        theme_color: '#0E6B58',
        background_color: '#F3F4F1',
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2}'],
        // Keep installs small: Latin letter sets only. Other scripts still show, in the device's font (decision 53).
        // icon.png is only the source of the icon sizes (pwa-assets.config.ts); no page uses it, so devices do not keep it.
        globIgnores: ['**/*-{cyrillic,cyrillic-ext,greek,greek-ext,vietnamese,hebrew,math,symbols}-*.woff2', 'icon.png'],
        cleanupOutdatedCaches: true,
        // A new version takes over open windows at once, instead of waiting until every Shelf window is closed (B-005).
        skipWaiting: true,
        clientsClaim: true,
      },
    }),
  ],
  test: {
    // jsdom is a pretend browser, so screens can be tested without opening a real one.
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}', 'scripts/**/*.test.ts'], // browser tests in e2e/ run with Playwright instead
    // `npm run coverage` (spec G5): how much of the code the unit tests run. The summary is attached to each GitHub run.
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/**/*.test.{ts,tsx}', 'src/test/**', 'src/main.tsx', 'src/vite-env.d.ts'],
      reporter: ['text-summary', 'json-summary'],
      reportsDirectory: 'coverage',
      // The room rules (package P4) must be tested almost completely: they decide where the owner's things stand.
      // Applies once src/room/ exists.
      // On GitHub the unit tests run in parts (decision 173): a part (COVERAGE_PART) covers only some of the code, so the
      // limits are applied only when the parts are added up.
      thresholds: process.env.COVERAGE_PART ? {} : { 'src/room/**': { lines: 90, functions: 90, branches: 90, statements: 90 } },
    },
  },
});
