// Export, import and backup files (spec F17, decisions 44 and 45).
//
// A backup is one ZIP file, "shelf-backup-YYYY-MM-DD.zip", that any computer can open:
//   data.json          every item, own template and part of the rooms in readable form, the list of photos, and the full change log
//   photos/<hash>.jpg  each picture as a normal image file, named by the hash of its bytes (ADR 0006)
// Importing merges the change log with the device's own by the sync rule, so it never wipes newer edits.
import { strFromU8, strToU8, unzipSync, Zip, ZipDeflate, ZipPassThrough } from 'fflate';
import type { Item } from '../domain/item';
import type { Template } from '../domain/template';
import { picturesOf, type RoomPart } from '../room/parts';
import { isChange, type Change } from '../sync/change';
import { newHere, passOnLater } from '../sync/passOn';
import { mergeChanges } from '../sync/sync';
import type { CollectionDb } from './db';
import { hashBytes } from './photos';

const FORMAT = 'shelf-backup';
const VERSION = 1;

/** A file that can't be imported. The message is shown to the owner as-is. */
export class BackupError extends Error {}

interface PhotoEntry {
  hash: string;
  type: string;
  file: string;
}

interface DataJson {
  format: typeof FORMAT;
  version: number;
  app: string;
  exportedAt: string;
  counts: { items: number; photos: number; templates?: number; rooms?: number };
  items: Item[];
  /** Readable copy only (decision 117): importing rebuilds templates from the change log. Missing in older backups. */
  templates?: Template[];
  /** Readable copy only (ADR 0009): importing rebuilds the rooms from the change log. Missing in older backups. */
  rooms?: RoomPart[];
  photos: PhotoEntry[];
  changes: Change[];
}

export interface Backup {
  exportedAt: string;
  items: Item[];
  changes: Change[];
  photos: { hash: string; type: string; data: Uint8Array }[];
}

/** "shelf-backup-2026-12-15.zip", using the device's own date. */
export function backupFileName(now: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `shelf-backup-${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}.zip`;
}

const extensionFor = (type: string) => (type === 'image/png' ? 'png' : type === 'image/webp' ? 'webp' : 'jpg');

/**
 * Builds the backup file. Photos are added one at a time and stored without re-compressing (JPEGs are already
 * compressed), so even a large collection never needs one giant piece of memory.
 */
export async function buildBackup(db: CollectionDb, now: Date = new Date()): Promise<Blob> {
  const [items, changes, templates, rooms] = await Promise.all([db.items.toArray(), db.changes.toArray(), db.templates.toArray(), db.roomParts.toArray()]);
  // Background pictures of own templates go in too (T8), so a restored template has its picture.
  const hashes = [...new Set([...items.flatMap((i) => i.photos ?? []), ...templates.flatMap((t) => (t.picture ? [t.picture] : [])), ...picturesOf(rooms)])];

  const chunks: Uint8Array[] = [];
  let failure: Error | null = null;
  const zip = new Zip((err, chunk) => {
    if (err) failure = err;
    else chunks.push(chunk);
  });

  const photos: PhotoEntry[] = [];
  for (const hash of hashes) {
    const row = await db.photos.get(hash);
    if (!row) continue; // its bytes haven't reached this device yet (they will come with sync)
    const file = `photos/${hash}.${extensionFor(row.type)}`;
    const entry = new ZipPassThrough(file);
    zip.add(entry);
    entry.push(new Uint8Array(row.data), true);
    photos.push({ hash, type: row.type, file });
  }

  const data: DataJson = {
    format: FORMAT,
    version: VERSION,
    app: 'Nevermore · Collection Inventory',
    exportedAt: now.toISOString(),
    counts: { items: items.length, photos: photos.length, templates: templates.length, rooms: rooms.length },
    items,
    templates,
    rooms,
    photos,
    changes: changes.sort((a, b) => (a.stamp < b.stamp ? -1 : a.stamp > b.stamp ? 1 : 0)),
  };
  const json = new ZipDeflate('data.json', { level: 6 });
  zip.add(json);
  json.push(strToU8(JSON.stringify(data, null, 1)), true);
  zip.end();

  if (failure) throw failure;
  return new Blob(chunks as BlobPart[], { type: 'application/zip' });
}

async function bytesOf(file: Blob): Promise<Uint8Array> {
  if (typeof file.arrayBuffer === 'function') return new Uint8Array(await file.arrayBuffer());
  return new Uint8Array(
    await new Promise<ArrayBuffer>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as ArrayBuffer);
      reader.onerror = () => reject(reader.error);
      reader.readAsArrayBuffer(file);
    }),
  );
}

/** Opens and checks a backup file; throws a BackupError with a plain message if it can't be used. */
export async function readBackup(file: Blob): Promise<Backup> {
  let files: Record<string, Uint8Array>;
  try {
    files = unzipSync(await bytesOf(file));
  } catch {
    throw new BackupError("This file isn't a Nevermore backup. Choose a file named like shelf-backup-2026-12-15.zip.");
  }
  const raw = files['data.json'];
  if (!raw) throw new BackupError("This file isn't a Nevermore backup. Choose a file named like shelf-backup-2026-12-15.zip.");

  let data: DataJson;
  try {
    data = JSON.parse(strFromU8(raw)) as DataJson;
  } catch {
    throw new BackupError('This backup is damaged and cannot be read.');
  }
  if (data?.format !== FORMAT) throw new BackupError("This file isn't a Nevermore backup. Choose a file named like shelf-backup-2026-12-15.zip.");
  if (data.version > VERSION) throw new BackupError('This backup was made by a newer version of Nevermore. Open the app online so it updates, then try again.');
  if (!Array.isArray(data.changes) || !Array.isArray(data.items)) throw new BackupError('This backup is damaged and cannot be read.');

  return {
    exportedAt: String(data.exportedAt ?? ''),
    items: data.items,
    changes: data.changes.filter(isChange),
    // A damaged list of photos loses only those photos, as a damaged photo does (B-040).
    photos: (Array.isArray(data.photos) ? data.photos : []).flatMap((p) => {
      if (typeof p !== 'object' || p === null || typeof p.file !== 'string' || typeof p.hash !== 'string') return [];
      const bytes = Object.hasOwn(files, p.file) ? files[p.file] : undefined;
      return bytes ? [{ hash: p.hash, type: String(p.type ?? ''), data: bytes }] : [];
    }),
  };
}

export interface ImportResult {
  items: number;
  photos: number;
}

/** Merges a backup into the device (decision 45). Photos whose bytes don't match their name are skipped. */
export async function importBackup(db: CollectionDb, backup: Backup): Promise<ImportResult> {
  let photos = 0;
  for (const photo of backup.photos) {
    const data = photo.data.slice().buffer as ArrayBuffer;
    if ((await hashBytes(data)) !== photo.hash) continue;
    if (!(await db.photos.get(photo.hash))) await db.photos.put({ hash: photo.hash, type: photo.type, data });
    photos += 1;
  }
  await db.transaction('rw', db.items, db.templates, db.roomParts, db.changes, db.meta, async (tx) => {
    const fresh = await newHere(tx, backup.changes);
    await mergeChanges(db, tx, backup.changes);
    await passOnLater(tx, fresh); // so the other devices get them too (B-050)
  });
  return { items: backup.items.length, photos };
}
