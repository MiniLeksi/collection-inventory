// The background picture of this device (F10, decision 54). Shrunk on the device and kept in the database,
// next to the collection but never in it: it is not in backups or sync (decision 50).
import { shrinkImage } from '../data/photos';
import type { BackgroundState, CollectionDb, MetaRow } from '../data/db';

const MAX_SIDE = 2400;

export async function setBackground(db: CollectionDb, file: Blob): Promise<void> {
  const picture = await shrinkImage(file, MAX_SIDE);
  await db.meta.put({ key: 'background', value: picture } satisfies MetaRow);
}

export async function loadBackground(db: CollectionDb): Promise<BackgroundState | undefined> {
  return (await db.meta.get('background'))?.value as BackgroundState | undefined;
}

export async function removeBackground(db: CollectionDb): Promise<void> {
  await db.meta.delete('background');
}
