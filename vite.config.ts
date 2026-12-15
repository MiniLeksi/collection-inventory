// Vite builds the app; Vitest (configured in the `test` block) runs the tests with the same settings.
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  // Relative paths, so the built app also works from a sub-folder such as GitHub Pages (ADR 0004).
  base: './',
  plugins: [react()],
  test: {
    // jsdom is a pretend browser, so screens can be tested without opening a real one.
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
  },
});
