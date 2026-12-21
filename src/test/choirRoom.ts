// Shared by the Choir's tests (packages P11a and P11b): a few CDs, and the state layer over a real database.
import { addItem } from '../data/itemsRepo';
import type { CollectionDb } from '../data/db';
import { roomStore, saveRooms } from '../data/roomRepo';
import type { Item } from '../domain/item';
import { choirOf } from '../room/choir';
import { libraryHome, libraryOf } from '../room/library';
import { withOwn } from '../room/ownItems';
import type { RoomPart } from '../room/parts';
import { RoomSession } from '../room/session';

export const cd = (id: string, createdAt: string, extra: Partial<Item> = {}): Item => ({ id, type: 'CD', names: [`Album ${id}`], creator: 'HIM', status: 'Owned', createdAt, updatedAt: createdAt, ...extra });
export const CDS = [cd('c1', '2026-01-01'), cd('c2', '2026-02-01'), cd('c3', '2026-03-01'), cd('c4', '2026-04-01')];

/** The items and parts put into the database, and the session over them: the wheel, the box, and reading it all again. */
export async function openChoir(db: CollectionDb, items: readonly Item[], parts: readonly RoomPart[] = []) {
  for (const i of items) await addItem(db, i);
  if (parts.length) await saveRooms(db, [], parts);
  let read = await db.items.toArray();
  const arranging = (p: readonly RoomPart[], own?: Parameters<typeof withOwn>[1]) => libraryHome(withOwn(read, own), p);
  const session = new RoomSession(roomStore(db), arranging);
  await session.open();
  const view = () => {
    const v = session.current;
    if (v.kind !== 'open') throw new Error('not open');
    return v;
  };
  const mine = () => withOwn(read, view().own);
  const cases = () => choirOf(mine(), view().parts).wheel;
  const wheel = () => cases().map((c) => c.id);
  const box = () => libraryOf(mine(), view().parts).box.map((t) => t.id);
  /** The items are read again, as after a sync or an edit in the list. */
  const reread = async () => {
    read = await db.items.toArray();
    await session.open((p, own) => libraryHome(withOwn(read, own), p));
  };
  return { session, view, cases, wheel, box, reread };
}
