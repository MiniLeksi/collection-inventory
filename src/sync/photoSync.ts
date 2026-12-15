// Copying photos between devices through Dropbox (decision 60). A photo's name is the hash of its bytes, so
// "is it already there?" is just a name check, and the same photo is never sent twice.
import type { CollectionDb } from '../data/db';
import { hashBytes } from '../data/photos';
import type { RemoteStore } from './remote';

const ROOT = 'photos/';
const extensionFor = (type: string) => (type === 'image/png' ? 'png' : type === 'image/webp' ? 'webp' : 'jpg');
const typeFor = (path: string) => (path.endsWith('.png') ? 'image/png' : path.endsWith('.webp') ? 'image/webp' : 'image/jpeg');

export interface PhotoSyncResult {
  uploaded: number;
  downloaded: number;
}

export async function syncPhotos(db: CollectionDb, remote: RemoteStore): Promise<PhotoSyncResult> {
  const needed = new Set((await db.items.toArray()).flatMap((i) => i.photos ?? []));
  if (needed.size === 0) return { uploaded: 0, downloaded: 0 };

  const online = new Map<string, string>(); // hash → path
  for (const path of await remote.list(ROOT)) {
    const match = /^photos\/([0-9a-f]{64})\.\w+$/.exec(path);
    if (match) online.set(match[1]!, path);
  }

  let uploaded = 0;
  let downloaded = 0;
  for (const hash of needed) {
    const local = await db.photos.get(hash);
    if (local && !online.has(hash)) {
      await remote.writeBytes(`${ROOT}${hash}.${extensionFor(local.type)}`, local.data);
      uploaded += 1;
    } else if (!local && online.has(hash)) {
      const path = online.get(hash)!;
      const data = await remote.readBytes(path);
      if ((await hashBytes(data)) !== hash) continue; // damaged on the way: try again next round
      await db.photos.put({ hash, type: typeFor(path), data });
      downloaded += 1;
    }
  }
  return { uploaded, downloaded };
}
