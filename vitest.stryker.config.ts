// The unit-test settings for StrykerJS (package P4c, decision 130): the app's own settings, but only the room
// tests, as only the room rules are broken on purpose. Used by `npm run mutate:room` through stryker.config.json.
import { defineConfig } from 'vitest/config';
import base from './vite.config';

export default defineConfig({ ...base, test: { ...base.test, include: ['src/room/**/*.test.ts'] } });
