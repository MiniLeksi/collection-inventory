// Runs before every test file.
import '@testing-library/jest-dom/vitest'; // adds readable checks such as toBeInTheDocument()
import 'fake-indexeddb/auto'; // an in-memory IndexedDB, so data tests never touch a real browser database
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

// Remove whatever a screen test rendered, so tests cannot affect each other.
afterEach(() => cleanup());
