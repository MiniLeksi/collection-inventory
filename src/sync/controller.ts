// Runs sync by itself (F16, decisions 59–61) and tells the screen how it is going.
//
// When: as soon as the app opens, 5 s after any change made on this device, every 60 s while the app is on
// screen, and when the device comes back online or the app comes back to the front. Only one round at a time;
// a request during a round runs one more round right after it.
import { getDevice, type CollectionDb, type MetaRow } from '../data/db';
import type { Change } from './change';
import { DropboxAuthError, finishSignIn, hasPendingSignIn, readRedirect, refreshToken, revokeToken, type DropboxToken } from './dropboxAuth';
import { DropboxRemote, RemoteError, type TokenSource } from './dropboxRemote';
import { syncPhotos } from './photoSync';
import type { RemoteStore } from './remote';
import { syncOnce } from './sync';

export type SyncStatus =
  | { kind: 'off' }
  | { kind: 'idle'; lastSyncedAt?: string }
  | { kind: 'syncing'; lastSyncedAt?: string }
  | { kind: 'offline'; lastSyncedAt?: string }
  | { kind: 'error'; message: string; needsConnect: boolean; lastSyncedAt?: string };

export const SOON_MS = 5_000;
export const EVERY_MS = 60_000;

interface Deps {
  db: CollectionDb;
  /** Called after changes or photos arrived from another device, so the screen reloads. */
  onReceived?: () => void;
  /** Replaced in tests by a pretend Dropbox. */
  makeRemote?: (token: TokenSource) => RemoteStore;
  fetch?: typeof fetch;
  now?: () => number;
  isOnline?: () => boolean;
  /** How long after a change to sync; shorter in tests. */
  soonMs?: number;
  /** This device's template choice, read at each round: only its background picture is fetched (T5). */
  chosenTemplate?: () => string | undefined;
  /** Whether this device shows the rooms, asked at each round: only then are their own pictures fetched (RD8). */
  showsRooms?: () => boolean;
}

export async function loadToken(db: CollectionDb): Promise<DropboxToken | undefined> {
  return (await db.meta.get('dropbox'))?.value as DropboxToken | undefined;
}

export class SyncController {
  private status: SyncStatus = { kind: 'off' };
  private listeners = new Set<() => void>();
  private running = false;
  private again = false;
  private soon: ReturnType<typeof setTimeout> | undefined;
  private every: ReturnType<typeof setInterval> | undefined;
  private ownDevice: string | undefined;
  private cleanups: (() => void)[] = [];
  private readonly fetcher: typeof fetch;
  private readonly now: () => number;
  private readonly isOnline: () => boolean;

  constructor(private readonly deps: Deps) {
    this.fetcher = deps.fetch ?? ((...args) => fetch(...args));
    this.now = deps.now ?? Date.now;
    this.isOnline = deps.isOnline ?? (() => (typeof navigator === 'undefined' ? true : navigator.onLine !== false));
  }

  // ---- For the screen (React's useSyncExternalStore) ----

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  getStatus = () => this.status;

  private set(status: SyncStatus) {
    this.status = status;
    for (const listener of this.listeners) listener();
  }

  private get last() {
    return 'lastSyncedAt' in this.status ? this.status.lastSyncedAt : undefined;
  }

  // ---- Starting and stopping ----

  /** Loads the connection and starts the timers and listeners. Call once when the app opens. */
  async start(): Promise<void> {
    const { db } = this.deps;
    // A new device gets its id only with its first change; store it now, so changes can be told apart below.
    this.ownDevice = await db.transaction('rw', db.meta, async (tx) => {
      const existing = await tx.table('meta').get('device');
      const device = await getDevice(tx);
      if (!existing) await tx.table('meta').put({ key: 'device', value: device } satisfies MetaRow);
      return device.deviceId;
    });

    // A change made on this device: sync a few seconds later (several quick edits become one round).
    const onChange = (_key: unknown, change: Change) => {
      if (change.deviceId === this.ownDevice) setTimeout(() => this.requestSoon(), 0);
    };
    db.changes.hook('creating', onChange);
    this.cleanups.push(() => db.changes.hook('creating').unsubscribe(onChange));

    if (typeof window !== 'undefined') {
      const wake = () => void this.syncNow();
      const onVisible = () => {
        if (document.visibilityState === 'visible') wake();
      };
      window.addEventListener('online', wake);
      document.addEventListener('visibilitychange', onVisible);
      this.cleanups.push(() => window.removeEventListener('online', wake), () => document.removeEventListener('visibilitychange', onVisible));
    }
    this.every = setInterval(() => {
      if (typeof document === 'undefined' || document.visibilityState !== 'hidden') void this.syncNow();
    }, EVERY_MS);

    if (await loadToken(db)) {
      this.set({ kind: 'idle' });
      await this.syncNow();
    }
  }

  stop(): void {
    clearInterval(this.every);
    clearTimeout(this.soon);
    for (const cleanup of this.cleanups.splice(0)) cleanup();
  }

  requestSoon(): void {
    if (this.status.kind === 'off') return;
    clearTimeout(this.soon);
    this.soon = setTimeout(() => void this.syncNow(), this.deps.soonMs ?? SOON_MS);
  }

  // ---- Connecting ----

  /** Finishes a sign-in after Dropbox sent the browser back. Returns a message for the owner, or null if the address held none. */
  async completeRedirect(search: string): Promise<{ ok: boolean; message: string } | null> {
    const answer = readRedirect(search);
    if (!answer || !hasPendingSignIn()) return null;
    if ('error' in answer) return { ok: false, message: `Dropbox was not connected: ${answer.error}` };
    return this.connectWithCode(answer.code, answer.state);
  }

  /** Swaps a code from Dropbox (pasted or from the address) for a connection, then syncs. */
  async connectWithCode(code: string, state?: string): Promise<{ ok: boolean; message: string }> {
    try {
      const token = await finishSignIn(code, { state, fetch: this.fetcher, now: this.now });
      await this.deps.db.meta.put({ key: 'dropbox', value: token } satisfies MetaRow);
      this.set({ kind: 'idle' });
      void this.syncNow();
      return { ok: true, message: 'Dropbox is connected. Your collection now syncs by itself.' };
    } catch (e) {
      return { ok: false, message: e instanceof DropboxAuthError ? e.message : 'Dropbox could not be connected. Please try again.' };
    }
  }

  /** Disconnects this device. The collection stays here and in Dropbox. */
  async disconnect(): Promise<void> {
    const token = await loadToken(this.deps.db);
    await this.deps.db.meta.delete('dropbox');
    clearTimeout(this.soon);
    this.set({ kind: 'off' });
    if (token) await revokeToken(token.accessToken, this.fetcher);
  }

  // ---- One round ----

  private tokenSource: TokenSource = async (fresh = false) => {
    const { db } = this.deps;
    let token = await loadToken(db);
    if (!token) throw new DropboxAuthError('Dropbox is not connected. Connect it in Settings.');
    if (fresh || token.expiresAt - 60_000 <= this.now()) {
      token = await refreshToken(token, { fetch: this.fetcher, now: this.now });
      await db.meta.put({ key: 'dropbox', value: token } satisfies MetaRow);
    }
    return token.accessToken;
  };

  async syncNow(): Promise<void> {
    if (this.status.kind === 'off') return;
    if (this.running) {
      this.again = true;
      return;
    }
    clearTimeout(this.soon);
    this.running = true;
    const lastSyncedAt = this.last;
    this.set({ kind: 'syncing', lastSyncedAt });
    try {
      const remote = (this.deps.makeRemote ?? ((t) => new DropboxRemote(t, this.fetcher)))(this.tokenSource);
      const changes = await syncOnce(this.deps.db, remote);
      if (changes.pulled > 0) this.deps.onReceived?.(); // now, not after the photos: they can take minutes (B-051)
      const wanted = { chosenTemplate: this.deps.chosenTemplate?.(), roomPictures: this.deps.showsRooms?.() };
      const photos = await syncPhotos(this.deps.db, remote, wanted);
      if (photos.downloaded > 0) this.deps.onReceived?.();
      if ((this.status.kind as SyncStatus['kind']) !== 'off') this.set({ kind: 'idle', lastSyncedAt: new Date(this.now()).toISOString() });
    } catch (e) {
      if ((this.status.kind as SyncStatus['kind']) === 'off') {
        // disconnected meanwhile: nothing to report
      } else if ((e instanceof RemoteError && e.offline) || !this.isOnline()) {
        this.set({ kind: 'offline', lastSyncedAt });
      } else if (e instanceof DropboxAuthError) {
        this.set({ kind: 'error', message: e.message, needsConnect: true, lastSyncedAt });
      } else {
        this.set({ kind: 'error', message: e instanceof Error ? e.message : 'Something went wrong while syncing.', needsConnect: false, lastSyncedAt });
      }
    } finally {
      this.running = false;
    }
    if (this.again) {
      this.again = false;
      await this.syncNow();
    }
  }
}
