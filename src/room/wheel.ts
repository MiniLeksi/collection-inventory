// Which CDs stand on the Choir's wheel, and in what order (package P11a, spec CH1). Pure: it reads, and changes
// nothing. The order is the owner's, saved as one part (WHEEL_ID); a CD bought since comes at the end, oldest first.
import type { Item } from '../domain/item';
import type { Home, Wheel } from './home';
import { WHEEL_ID, type RoomPart } from './parts';

const words = new Intl.Collator('en', { sensitivity: 'base', numeric: true });
const oldestFirst = (a: Item, b: Item) => words.compare(a.createdAt, b.createdAt) || words.compare(a.id, b.id);

/** The order saved on the wheel part: its strings, each once. Nothing saved, or something unreadable, is an empty list. */
export function savedWheel(parts: readonly RoomPart[]): string[] {
  const order = parts.find((p) => p.id === WHEEL_ID && p.kind === 'wheel')?.order;
  return Array.isArray(order) ? [...new Set(order.filter((k): k is string => typeof k === 'string'))] : [];
}

/**
 * The wheel of this home: every CD the owner has that stands in no room and is not in the unpacking box, in the
 * saved order, then the others oldest first. A CD only wished for is on it only where it had a saved place, as a kept
 * place (decision 176).
 */
export function wheelOf(items: readonly Item[], { parts, home }: { parts: readonly RoomPart[]; home: Home }): Wheel {
  const all = items.filter((i) => i.type === 'CD');
  const cds = all.filter((i) => i.status === 'Owned');
  const away = new Set([...Object.keys(home.here.state.spots), ...Object.keys(home.there.state.spots), ...home.here.state.box]);
  const free = new Map(cds.filter((i) => !away.has(i.id)).map((i) => [i.id, i]));
  const kept = new Set(all.filter((i) => i.status === 'Wishlist' && !away.has(i.id)).map((i) => i.id));
  const saved = savedWheel(parts).filter((k) => free.has(k) || kept.has(k));
  const missing = new Set(saved.filter((k) => !free.has(k)));
  const known = new Set(saved);
  const added = [...free.values()].filter((i) => !known.has(i.id)).sort(oldestFirst).map((i) => i.id);
  return { order: [...saved, ...added], cds: new Set([...cds.map((i) => i.id), ...missing]), missing };
}

/** The parts with the wheel's order set to this one; the wheel part's other details are kept. */
export function withWheel(parts: readonly RoomPart[], order: readonly string[]): RoomPart[] {
  const was = parts.find((p) => p.id === WHEEL_ID);
  return [...parts.filter((p) => p.id !== WHEEL_ID), { ...was, id: WHEEL_ID, kind: 'wheel', order: [...order] }];
}
