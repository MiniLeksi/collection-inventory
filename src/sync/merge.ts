// Merging (ADR 0006): an item is rebuilt from all its changes. For each field the change with the latest
// stamp wins. This is a pure function: the same changes, in any order and even repeated, give the same item.
import type { Item } from '../domain/item';
import { DELETED, type Change } from './change';

/** The item as it stands after all its changes, or null if it is deleted or its creation hasn't arrived yet. */
export function materialize(itemId: string, changes: readonly Change[]): Item | null {
  const winners = new Map<string, Change>();
  for (const change of changes) {
    if (change.itemId !== itemId) continue;
    const current = winners.get(change.field);
    if (!current || change.stamp > current.stamp) winners.set(change.field, change);
  }

  if (winners.get(DELETED)?.value === true) return null;
  if (!winners.has('type') || !winners.has('names')) return null;

  const item: Record<string, unknown> = { id: itemId };
  for (const [field, change] of winners) {
    if (field === DELETED || change.value === null || change.value === undefined) continue;
    item[field] = change.value;
  }
  return item as unknown as Item;
}
