// Runs before every test file.
import '@testing-library/jest-dom/vitest'; // adds readable checks such as toBeInTheDocument()
import 'fake-indexeddb/auto'; // an in-memory IndexedDB, so data tests never touch a real browser database
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

// Remove whatever a screen test rendered, so tests cannot affect each other.
afterEach(() => cleanup());

// Showing a stored photo needs an object URL. jsdom has none, and Vitest's own stand-in fails on jsdom Blobs,
// so screen tests use this simple one (they never load the picture itself).
let urlCount = 0;
URL.createObjectURL = () => `blob:test/${(urlCount += 1)}`;
URL.revokeObjectURL = () => {};

// Look settings live on the page itself and in localStorage (slice 7): start every test from the defaults.
// Tests of the pure room rules run without a page (`@vitest-environment node`), so there is nothing to reset there.
afterEach(() => {
  if (typeof document === 'undefined') return;
  localStorage.clear();
  const root = document.documentElement;
  root.removeAttribute('style');
  delete root.dataset.theme;
  delete root.dataset.effects;
  document.querySelectorAll('.confetti, meta[name="theme-color"]').forEach((n) => n.remove());
});
