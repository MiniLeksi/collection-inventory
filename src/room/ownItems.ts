// The collection as the Library shows it between a delete in the unpacking box (or its undo) and the moment the screen
// has read the items again (package P9, spec U6).
import type { Item } from '../domain/item';
import type { OwnItems } from './session';

let last: { items: readonly Item[]; own: OwnItems; value: readonly Item[] } | null = null;

/** The items with the rooms' own changes: deleted ones left out, brought back ones in. The same list for the same two. */
export function withOwn(items: readonly Item[], own?: OwnItems): readonly Item[] {
  if (!own) return items;
  if (last?.items === items && last.own === own) return last.value;
  const rest = items.filter((i) => !own.has(i.id));
  last = { items, own, value: [...rest, ...[...own.values()].filter((i): i is Item => !!i)] };
  return last.value;
}
