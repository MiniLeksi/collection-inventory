import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createManga } from '../domain/item';
import { readBackup } from './backup';
import { getBackupState, isBackupDue, runFolderBackup, type FolderHandle } from './autoBackup';
import { CollectionDb } from './db';
import { addItem } from './itemsRepo';

let db: CollectionDb;
beforeEach(() => {
  db = new CollectionDb(`test-${crypto.randomUUID()}`);
});
afterEach(async () => {
  await db.delete();
});

/** A pretend folder that keeps files in memory and can pretend the browser wants permission again. */
function fakeFolder(initial: string[] = [], permission: PermissionState = 'granted') {
  const files = new Map<string, Blob>(initial.map((n) => [n, new Blob(['old'])]));
  const state = { permission, asked: 0 };
  const folder: FolderHandle = {
    name: 'Backups',
    async getFileHandle(name) {
      return {
        async createWritable() {
          return { write: async (data: Blob) => void files.set(name, data), close: async () => {} };
        },
      };
    },
    async removeEntry(name) {
      files.delete(name);
    },
    async *keys() {
      yield* files.keys();
    },
    async queryPermission() {
      return state.permission;
    },
    async requestPermission() {
      state.asked += 1;
      state.permission = 'granted';
      return 'granted';
    },
  };
  return { folder, files, state };
}

const day = (d: string) => new Date(`${d}T12:00:00`);

describe('weekly backup to a folder (decision 46)', () => {
  it('is due when it never ran or 7 days have passed', () => {
    expect(isBackupDue(undefined, day('2026-12-15'))).toBe(true);
    expect(isBackupDue(day('2026-12-09').toISOString(), day('2026-12-15'))).toBe(false);
    expect(isBackupDue(day('2026-12-08').toISOString(), day('2026-12-15'))).toBe(true);
  });

  it('does nothing until a folder is chosen', async () => {
    expect(await runFolderBackup(db, undefined, day('2026-12-15'))).toBe('no-folder');
  });

  it('writes a backup that can be imported, and remembers when', async () => {
    await addItem(db, createManga({ name: 'Jujutsu Kaisen', author: 'Gege Akutami', volume: '1' }, new Date(), 'j1'));
    const { folder, files } = fakeFolder();

    expect(await runFolderBackup(db, folder, day('2026-12-15'))).toBe('done');
    const file = files.get('shelf-backup-2026-12-15.zip')!;
    expect((await readBackup(file)).items.map((i) => i.names[0])).toEqual(['Jujutsu Kaisen']);
    expect((await getBackupState(db)).lastBackupAt).toBe(day('2026-12-15').toISOString());

    expect(await runFolderBackup(db, folder, day('2026-12-18'))).toBe('not-due');
    expect(await runFolderBackup(db, folder, day('2026-12-22'))).toBe('done');
  });

  it('keeps the newest 4 backups it made and never touches other files', async () => {
    const { folder, files } = fakeFolder(['shelf-backup-2026-11-10.zip', 'shelf-backup-2026-11-17.zip', 'shelf-backup-2026-11-24.zip', 'shelf-backup-2026-12-01.zip', 'tax-return.pdf']);
    await runFolderBackup(db, folder, day('2026-12-08'));
    expect([...files.keys()].sort()).toEqual(['shelf-backup-2026-11-17.zip', 'shelf-backup-2026-11-24.zip', 'shelf-backup-2026-12-01.zip', 'shelf-backup-2026-12-08.zip', 'tax-return.pdf']);
  });

  it('never asks for permission by itself; "Back up now" (a click) may ask', async () => {
    const { folder, files, state } = fakeFolder([], 'prompt');
    expect(await runFolderBackup(db, folder, day('2026-12-15'))).toBe('needs-permission');
    expect(state.asked).toBe(0);
    expect(files.size).toBe(0);

    expect(await runFolderBackup(db, folder, day('2026-12-15'), { interactive: true })).toBe('done');
    expect(state.asked).toBe(1);
    expect(files.size).toBe(1);
  });
});
