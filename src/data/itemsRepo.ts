// Reading and writing items. Screens call these functions instead of talking to the database directly,
// so the storage details can change without touching any screen.
// Every write also records what changed (ADR 0006), in the same transaction: either both are saved or neither is.
import { displayTitle, type Item } from '../domain/item';
import { DELETED } from '../sync/change';
import { fieldsOf, recordChanges, type CollectionDb } from './db';

export async function addItem(db: CollectionDb, item: Item): Promise<void> {
  await db.transaction('rw', db.items, db.changes, db.meta, async (tx) => {
    await db.items.add(item);
    await recordChanges(tx, item.id, fieldsOf(item));
  });
}

/** The fields an edit may change (not the id or the creation time). `undefined` clears a field. */
export type ItemPatch = Partial<Omit<Item, 'id' | 'createdAt' | 'updatedAt'>>;

/** Changes only the given fields, and sets updatedAt to `now`. */
export async function updateItem(db: CollectionDb, id: string, patch: ItemPatch, now: Date = new Date()): Promise<void> {
  await db.transaction('rw', db.items, db.changes, db.meta, async (tx) => {
    const current = await db.items.get(id);
    if (!current) throw new Error(`No item with id ${id}`);
    const fields = { ...patch, updatedAt: now.toISOString() };
    const next: Record<string, unknown> = { ...current, ...fields };
    for (const [key, value] of Object.entries(next)) if (value === undefined) delete next[key];
    await db.items.put(next as unknown as Item);
    await recordChanges(tx, id, fields);
  });
}

/** All items, sorted by name and then by volume (fewer than 1000 items, so sorting in memory is fine). */
export async function listItems(db: CollectionDb): Promise<Item[]> {
  const items = await db.items.toArray();
  // `numeric: true` sorts "vol. 2" before "vol. 10", the way a person would.
  return items.sort((a, b) => displayTitle(a).localeCompare(displayTitle(b), undefined, { numeric: true, sensitivity: 'base' }));
}

/** Deletes the item here and records a delete marker, so other devices delete it too. */
export async function removeItem(db: CollectionDb, id: string): Promise<void> {
  await db.transaction('rw', db.items, db.changes, db.meta, async (tx) => {
    await db.items.delete(id);
    await recordChanges(tx, id, { [DELETED]: true });
  });
}

/** Undo for a delete (F1, decision 36): puts the item back and records a newer "not deleted" change, so it syncs. */
export async function restoreItem(db: CollectionDb, item: Item): Promise<void> {
  await db.transaction('rw', db.items, db.changes, db.meta, async (tx) => {
    await db.items.put(item);
    await recordChanges(tx, item.id, { [DELETED]: false });
  });
}
