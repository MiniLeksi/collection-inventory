// Browsers, the iPhone above all, may clear a website's stored data when the device runs low on space.
// Asking for "persistent" storage tells the browser this data matters (ADR 0004). The browser may still say no;
// then the data is only "best effort", and later the Dropbox copy (ADR 0005) is what brings it back.

type StorageLike = Pick<StorageManager, 'persisted' | 'persist'>;
export type PersistResult = 'persistent' | 'best-effort' | 'unsupported';

export async function requestPersistentStorage(storage: StorageLike | undefined = globalThis.navigator?.storage): Promise<PersistResult> {
  if (!storage?.persisted || !storage.persist) return 'unsupported';
  try {
    if (await storage.persisted()) return 'persistent';
    return (await storage.persist()) ? 'persistent' : 'best-effort';
  } catch {
    return 'unsupported';
  }
}
