// Reading and writing items. Screens call these functions instead of talking to the database directly,
// so the storage details can change (for example when sync arrives) without touching any screen.
import { displayTitle, type Item } from '../domain/item';
import type { CollectionDb } from './db';

export async function addItem(db: CollectionDb, item: Item): Promise<void> {
  await db.items.add(item);
}

/** All items, sorted by name and then by volume (fewer than 1000 items, so sorting in memory is fine). */
export async function listItems(db: CollectionDb): Promise<Item[]> {
  const items = await db.items.toArray();
  // `numeric: true` sorts "vol. 2" before "vol. 10", the way a person would.
  return items.sort((a, b) => displayTitle(a).localeCompare(displayTitle(b), undefined, { numeric: true, sensitivity: 'base' }));
}

export async function removeItem(db: CollectionDb, id: string): Promise<void> {
  await db.items.delete(id);
}
