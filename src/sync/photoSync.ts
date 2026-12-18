// Copying photos between devices through Dropbox (decision 60). A photo's name is the hash of its bytes, so
// "is it already there?" is just a name check, and the same photo is never sent twice.
// Background pictures of own templates (spec T5, decision 117) are sent by any device that has them, but fetched
// only for the template in use on this device, and skipped when the device's storage is full: a look can do
// without its picture, an item's own photo cannot, so for those a full storage still stops the round.
// Own pictures of the rooms (stickers, posters, photos of spines, ADR 0009) are sent by any device that has them, and
// fetched only by a device that shows the rooms: the phone never does, so its storage is not spent on them.
import type { CollectionDb } from '../data/db';
import { hashBytes } from '../data/photos';
import { picturesOf } from '../room/parts';
import type { RemoteStore } from './remote';

const ROOT = 'photos/';
const extensionFor = (type: string) => (type === 'image/png' ? 'png' : type === 'image/webp' ? 'webp' : 'jpg');
const typeFor = (path: string) => (path.endsWith('.png') ? 'image/png' : path.endsWith('.webp') ? 'image/webp' : 'image/jpeg');

export interface PhotoSyncResult {
  uploaded: number;
  downloaded: number;
}

export interface PhotoSyncOptions {
  /** This device's template choice (looks/phoneLook.ts): only its background picture is fetched. */
  chosenTemplate?: string;
  /** This device shows the rooms: fetch their own pictures too. */
  roomPictures?: boolean;
}

interface Wanted {
  /** Sent when only here, fetched when only online. */
  photos: Set<string>;
  /** Sent when only here; never fetched. */
  sendOnly: Set<string>;
  /** Fetched when only online, but skipped when the storage is full. */
  optional: Set<string>;
}

async function wantedPhotos(db: CollectionDb, options: PhotoSyncOptions): Promise<Wanted> {
  const photos = new Set((await db.items.toArray()).flatMap((i) => i.photos ?? []));
  const roomPictures = picturesOf(await db.roomParts.toArray());
  if (options.roomPictures) for (const hash of roomPictures) photos.add(hash);
  const pictures = (await db.templates.toArray()).flatMap((t) => (typeof t.picture === 'string' ? [{ id: t.id, hash: t.picture }] : []));
  const optional = new Set(pictures.filter((p) => p.id === options.chosenTemplate && !photos.has(p.hash)).map((p) => p.hash));
  const sendOnly = new Set([...pictures.map((p) => p.hash), ...roomPictures].filter((hash) => !photos.has(hash) && !optional.has(hash)));
  return { photos, sendOnly, optional };
}

async function listOnline(remote: RemoteStore): Promise<Map<string, string>> {
  const online = new Map<string, string>(); // hash → path
  for (const path of await remote.list(ROOT)) {
    const match = /^photos\/([0-9a-f]{64})\.\w+$/.exec(path);
    if (match) online.set(match[1]!, path); // the pattern has one group, so it is there
  }
  return online;
}

const isStorageFull = (error: unknown) => (error as { name?: unknown } | null)?.name === 'QuotaExceededError';

interface Fetch {
  hash: string;
  path: string;
  /** A template's picture: skipped, not an error, when the storage is full. */
  optional: boolean;
}

/** Fetches one photo; false when it came damaged (tried again next round) or, for an optional one, did not fit. */
async function fetchOne(db: CollectionDb, remote: RemoteStore, { hash, path, optional }: Fetch): Promise<boolean> {
  const data = await remote.readBytes(path);
  if ((await hashBytes(data)) !== hash) return false; // damaged on the way: try again next round
  try {
    await db.photos.put({ hash, type: typeFor(path), data });
    return true;
  } catch (error) {
    if (optional && isStorageFull(error)) return false; // the look shows without its picture (T5)
    throw error;
  }
}

export async function syncPhotos(db: CollectionDb, remote: RemoteStore, options: PhotoSyncOptions = {}): Promise<PhotoSyncResult> {
  const wanted = await wantedPhotos(db, options);
  const all = new Set([...wanted.photos, ...wanted.sendOnly, ...wanted.optional]);
  if (all.size === 0) return { uploaded: 0, downloaded: 0 };
  const online = await listOnline(remote);

  let uploaded = 0;
  let downloaded = 0;
  for (const hash of all) {
    const local = await db.photos.get(hash);
    const path = online.get(hash);
    if (local && !path) {
      await remote.writeBytes(`${ROOT}${hash}.${extensionFor(local.type)}`, local.data);
      uploaded += 1;
    } else if (!local && path && !wanted.sendOnly.has(hash)) {
      if (await fetchOne(db, remote, { hash, path, optional: wanted.optional.has(hash) })) downloaded += 1;
    }
  }
  return { uploaded, downloaded };
}
