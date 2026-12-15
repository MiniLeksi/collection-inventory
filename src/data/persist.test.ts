import { describe, expect, it, vi } from 'vitest';
import { requestPersistentStorage } from './persist';

describe('requestPersistentStorage', () => {
  it('does nothing more when storage is already persistent', async () => {
    const storage = { persisted: vi.fn(async () => true), persist: vi.fn(async () => true) };
    expect(await requestPersistentStorage(storage)).toBe('persistent');
    expect(storage.persist).not.toHaveBeenCalled();
  });

  it('asks the browser to keep the data when it is not yet persistent', async () => {
    const storage = { persisted: vi.fn(async () => false), persist: vi.fn(async () => true) };
    expect(await requestPersistentStorage(storage)).toBe('persistent');
    expect(storage.persist).toHaveBeenCalledOnce();
  });

  it('reports a refusal instead of failing (sync will restore the data, ADR 0004)', async () => {
    const storage = { persisted: async () => false, persist: async () => false };
    expect(await requestPersistentStorage(storage)).toBe('best-effort');
  });

  it('copes with browsers that have no storage manager or that throw', async () => {
    expect(await requestPersistentStorage(undefined)).toBe('unsupported');
    const broken = { persisted: async () => Promise.reject(new Error('nope')), persist: async () => true };
    expect(await requestPersistentStorage(broken)).toBe('unsupported');
  });
});
