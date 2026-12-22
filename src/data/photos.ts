// Photos (spec F2, decision 34). A picked image is shrunk on the device, then stored once under the hash of its
// bytes (ADR 0006): the same picture added twice is stored once, and sync can later copy it by that name.
import type { CollectionDb, PhotoRow } from './db';

/** A photo that can't be read (for example a HEIC file on Windows) or saved. The message is shown as-is. */
export class PhotoError extends Error {
  // Named, so code that may not import this file (src/covers/) can still recognise it (decision 115).
  override name = 'PhotoError';
}

const MAX_SIDE = 1600;
const QUALITY = 0.85;

/** The SHA-256 of the bytes, as 64 hex characters. */
export async function hashBytes(data: ArrayBuffer): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', data);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Stores the bytes (once) and returns their hash, which is what an item keeps in its `photos` list. */
export async function savePhoto(db: CollectionDb, photo: { type: string; data: ArrayBuffer }): Promise<string> {
  const hash = await hashBytes(photo.data);
  if (!(await db.photos.get(hash))) await db.photos.put({ hash, type: photo.type, data: photo.data });
  return hash;
}

/**
 * Saves a downloaded picture (Find a picture, spec C5) exactly like an own photo: shrunk, then stored once by its hash.
 * Returns the hash. Throws a PhotoError if the browser cannot read it, or the database's error if storage is full.
 */
export function pictureSaver(db: CollectionDb): (picture: Blob) => Promise<string> {
  return async (picture) => savePhoto(db, await shrinkImage(picture));
}

type Rows = Map<string, PhotoRow>;

/** The question being gathered for each database: the hashes asked for in this moment, and its answer. */
const gathering = new WeakMap<CollectionDb, { hashes: Set<string>; rows: Promise<Rows> }>();

async function readTogether(db: CollectionDb, hashes: ReadonlySet<string>): Promise<Rows> {
  await Promise.resolve(); // everyone who asks in this moment is in `hashes` by now
  gathering.delete(db);
  const rows = await db.photos.bulkGet([...hashes]);
  return new Map(rows.flatMap((row) => (row ? [[row.hash, row] as const] : [])));
}

/**
 * The picture stored under this hash. Pictures asked for in the same moment are read in one go and arrive together:
 * the covers of a stretch of the Library's wall are then drawn once, not once for each cover (B-033).
 */
export async function loadPhoto(db: CollectionDb, hash: string): Promise<PhotoRow | undefined> {
  let asked = gathering.get(db);
  if (!asked) {
    const hashes = new Set<string>();
    asked = { hashes, rows: readTogether(db, hashes) };
    gathering.set(db, asked);
  }
  asked.hashes.add(hash);
  return (await asked.rows).get(hash);
}

function readBytes(file: Blob): Promise<ArrayBuffer> {
  if (typeof file.arrayBuffer === 'function') return file.arrayBuffer();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as ArrayBuffer);
    reader.onerror = () => reject(reader.error);
    reader.readAsArrayBuffer(file);
  });
}

/**
 * Shrinks a picked image so its longest side is at most 1600 px (or maxSide), as JPEG. A phone photo of 3–5 MB becomes about
 * 0.3 MB. Where the browser can't resize (the test environment), the original bytes are kept.
 */
export async function shrinkImage(file: Blob, maxSide: number = MAX_SIDE): Promise<{ type: string; data: ArrayBuffer }> {
  if (typeof createImageBitmap !== 'function' || typeof document === 'undefined' || !('toBlob' in HTMLCanvasElement.prototype)) {
    return { type: file.type || 'image/jpeg', data: await readBytes(file) };
  }
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new PhotoError("This photo can't be read here. Try a JPG or PNG picture.");
  }
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const context = canvas.getContext('2d');
  if (!context) throw new PhotoError("This photo can't be read here. Try a JPG or PNG picture.");
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', QUALITY));
  if (!blob) throw new PhotoError("This photo can't be read here. Try a JPG or PNG picture.");
  return { type: 'image/jpeg', data: await readBytes(blob) };
}
