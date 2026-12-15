// The weekly automatic backup on the laptop (decision 46). The owner picks a folder once; from then on, when
// 7 days have passed, the app writes a new backup file there and keeps the newest 4 it made.
// Only browsers with folder access (Edge and Chrome on a computer) can do this; the iPhone uses Export instead.
import { backupFileName, buildBackup } from './backup';
import type { BackupState, CollectionDb, MetaRow } from './db';

/** The parts of the browser's folder handle that the backup uses. */
export interface FolderHandle {
  name: string;
  getFileHandle(name: string, options?: { create?: boolean }): Promise<{ createWritable(): Promise<{ write(data: Blob): Promise<void>; close(): Promise<void> }> }>;
  removeEntry(name: string): Promise<void>;
  keys(): AsyncIterable<string>;
  queryPermission?(descriptor: { mode: 'readwrite' }): Promise<PermissionState>;
  requestPermission?(descriptor: { mode: 'readwrite' }): Promise<PermissionState>;
}

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
const KEEP = 4;
const OWN_FILE = /^shelf-backup-\d{4}-\d{2}-\d{2}\.zip$/;

/** True where this browser lets the app write into a chosen folder. */
export function canBackUpToFolder(): boolean {
  return typeof window !== 'undefined' && 'showDirectoryPicker' in window;
}

/** Asks the owner to pick a folder (must be called from a click). */
export async function pickFolder(): Promise<FolderHandle> {
  const picker = (window as unknown as { showDirectoryPicker(o: object): Promise<FolderHandle> }).showDirectoryPicker;
  return picker({ id: 'shelf-backup', mode: 'readwrite', startIn: 'documents' });
}

export async function getBackupState(db: CollectionDb): Promise<BackupState> {
  return ((await db.meta.get('backup'))?.value as BackupState | undefined) ?? {};
}

async function saveBackupState(db: CollectionDb, state: BackupState): Promise<void> {
  await db.meta.put({ key: 'backup', value: state } satisfies MetaRow);
}

export async function setBackupFolder(db: CollectionDb, folder: FolderHandle | undefined): Promise<void> {
  const state = await getBackupState(db);
  await saveBackupState(db, { ...state, folder });
}

export function isBackupDue(lastBackupAt: string | undefined, now: Date): boolean {
  return !lastBackupAt || now.getTime() - new Date(lastBackupAt).getTime() >= WEEK_MS;
}

export type BackupRun = 'no-folder' | 'not-due' | 'needs-permission' | 'done';

/**
 * Writes a backup into the chosen folder (the one stored with setBackupFolder; passed in so tests can use a pretend one) if one is due (or always, with `force`). Without `interactive` it never
 * asks the owner for permission; it reports 'needs-permission' so the app can offer a "Back up now" button.
 */
export async function runFolderBackup(
  db: CollectionDb,
  folder: FolderHandle | undefined,
  now: Date,
  options: { force?: boolean; interactive?: boolean } = {},
): Promise<BackupRun> {
  if (!folder) return 'no-folder';
  const state = await getBackupState(db);
  if (!options.force && !isBackupDue(state.lastBackupAt, now)) return 'not-due';

  let permission = (await folder.queryPermission?.({ mode: 'readwrite' })) ?? 'granted';
  if (permission !== 'granted' && options.interactive) permission = (await folder.requestPermission?.({ mode: 'readwrite' })) ?? 'denied';
  if (permission !== 'granted') return 'needs-permission';

  const name = backupFileName(now);
  const writable = await (await folder.getFileHandle(name, { create: true })).createWritable();
  await writable.write(await buildBackup(db, now));
  await writable.close();

  // Keep the newest 4 backup files this app made; never touch anything else in the folder.
  const ours: string[] = [];
  for await (const entry of folder.keys()) if (OWN_FILE.test(entry)) ours.push(entry);
  for (const old of ours.sort().reverse().slice(KEEP)) await folder.removeEntry(old);

  await saveBackupState(db, { ...(await getBackupState(db)), lastBackupAt: now.toISOString() });
  return 'done';
}
