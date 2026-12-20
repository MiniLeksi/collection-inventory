// Delete in the unpacking box and its undo, through the state layer and the real database (package P9, spec U1, U6 and
// U7): what is deleted, what comes back, what another device's changes stop, and that nothing else writes an item.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CollectionDb } from '../data/db';
import { addItem, removeItem, updateItem } from '../data/itemsRepo';
import { ROOM_UNDO_KEY, roomStore, saveRooms } from '../data/roomRepo';
import type { Item } from '../domain/item';
import { formatStamp } from '../sync/clock';
import { materialize } from '../sync/merge';
import { BACK_ELSEWHERE, ITEM_GONE, PUT_BACK, REDO_ITEM_CHANGED, UNDO_CHANGED_SINCE, UNDO_ITEM_CHANGED } from './editing';
import { libraryHome, libraryOf } from './library';
import { stepAlong } from './moving';
import { withOwn } from './ownItems';
import { BOX_ID, placeId, type RoomPart } from './parts';
import { anotherDeviceChanges } from './reference/otherDevice';
import { RoomSession, SAVE_FAILED } from './session';
import { deleteFromBox, moveInBox, putOn } from './unpacking';

let db: CollectionDb;
beforeEach(() => {
  db = new CollectionDb(`box-${crypto.randomUUID()}`);
});
afterEach(async () => {
  vi.restoreAllMocks();
  await db.delete();
});

const item = (id: string, createdAt = '2026-01-01'): Item => ({ id, type: 'Manga', names: ['Berserk'], status: 'Owned', createdAt, updatedAt: createdAt, publisher: `about ${id}`, photos: [`h-${id}`] });
const oak: RoomPart = { id: 'c1', kind: 'bookcase', room: 'lib', x: 0, name: 'Oak' };
const b1At: RoomPart = { id: placeId('b1'), kind: 'place', at: { room: 'lib', on: 'c1:s1', x: 0, pose: 'stand' } };
const all = [item('b1'), item('p1', '2026-02-01'), item('p2', '2026-03-01')];

/** The items, an arranged room with b1 on a shelf (no box saved yet), and a session on them as the screen makes it. */
async function room() {
  for (const i of all) await addItem(db, i);
  await saveRooms(db, [], [oak, b1At]);
  return screen();
}

/** The screen opened on what is stored now. */
async function screen() {
  const items = await db.items.toArray();
  const session = new RoomSession(roomStore(db), (parts, own) => libraryHome(withOwn(items, own), parts));
  await session.open();
  /** What the box shows now, as the screen works it out. */
  const box = () => {
    const view = session.current;
    if (view.kind !== 'open') return null;
    return libraryOf(withOwn(items, view.own), view.parts).box.map((t) => t.id);
  };
  const remove = (id: string) => session.act(deleteFromBox({ id, name: id }), { items: [id] });
  return { session, box, remove };
}

const ids = async () => (await db.items.toArray()).map((i) => i.id).sort();
const stored = async (id: string) => materialize(id, await db.changes.where('itemId').equals(id).toArray());
const savedOrder = async () => (await db.roomParts.get(BOX_ID))?.order;
const itemChanges = async () => (await db.changes.toArray()).filter((c) => !c.entity).length;

describe('U6 delete from the box', () => {
  it('asks the store for the item, deletes it, records it for sync, and undo brings it back as it was', async () => {
    const { session, box, remove } = await room();
    expect(box()).toEqual(['p1', 'p2']);
    expect(await remove('p1')).toMatchObject({ say: 'p1 is deleted.', changed: true });
    expect(await ids()).toEqual(['b1', 'p2']);
    expect(await stored('p1')).toBeNull();
    expect(box()).toEqual(['p2']); // before the screen has read the items again
    expect(await session.undo()).toMatchObject({ say: PUT_BACK, changed: true });
    expect(await db.items.get('p1')).toEqual(all[1]);
    expect(await stored('p1')).toEqual(all[1]);
    expect(box()).toEqual(['p1', 'p2']);
  });

  it('what it said stays while the app reads the collection again after it, but not the time after', async () => {
    const { session, remove } = await room();
    const said = () => (session.current.kind === 'open' ? session.current.say : null);
    const readAgain = async () => {
      const items = await db.items.toArray();
      await session.open((parts, own) => libraryHome(withOwn(items, own), parts));
    };
    await remove('p1');
    await readAgain();
    expect(said()).toBe('p1 is deleted.');
    await readAgain();
    expect(said()).toBe('');
    await session.undo();
    await readAgain();
    expect(said()).toBe(PUT_BACK);
  });

  it('survives closing the app: undo after a reload, then redo deletes it again', async () => {
    const first = await room();
    await first.remove('p2');
    const later = await screen();
    expect(later.box()).toEqual(['p1']);
    expect(await later.session.undo()).toMatchObject({ say: PUT_BACK });
    expect(await ids()).toEqual(['b1', 'p1', 'p2']);
    const again = await screen();
    expect(again.box()).toEqual(['p1', 'p2']);
    expect(await again.session.redo()).toMatchObject({ say: 'Done again.' });
    expect(await ids()).toEqual(['b1', 'p1']);
    expect(await again.session.undo()).toMatchObject({ say: PUT_BACK });
    expect(await ids()).toEqual(['b1', 'p1', 'p2']);
  });

  it('keeps its place in the box, also in the middle, after other changes of the box and new books', async () => {
    const { session, remove } = await room();
    await session.act(moveInBox({ id: 'p2', before: 'p1' }));
    await session.act(moveInBox({ id: 'p1', before: 'p2' }));
    await remove('p1');
    await addItem(db, item('n1', '2026-04-01'));
    const later = await screen();
    await later.session.act(stepAlong({ id: 'b1', d: 1, held: false })); // writes the box as shown, with n1
    await later.session.undo();
    expect(await later.session.undo()).toMatchObject({ say: PUT_BACK });
    expect(later.box()).toEqual(['p1', 'p2', 'n1']);
  });

  it('a Library whose box was never saved: deleting the only new book can be undone', async () => {
    await addItem(db, item('p1'));
    await saveRooms(db, [], [oak]);
    const { session, box, remove } = await screen();
    await remove('p1');
    expect(await savedOrder()).toBeUndefined();
    expect(await session.undo()).toMatchObject({ say: PUT_BACK });
    expect(await ids()).toEqual(['p1']);
    expect(box()).toEqual(['p1']);
  });

  it('a Library never arranged: the first delete saves the shelves without the deleted book', async () => {
    for (const i of all) await addItem(db, i);
    await saveRooms(db, [], [{ id: BOX_ID, kind: 'box', order: ['p1'] }]);
    const { session, remove } = await screen();
    await remove('p1');
    const places = (await db.roomParts.toArray()).filter((p) => p.kind === 'place').map((p) => p.id);
    expect(places.sort()).toEqual([placeId('b1'), placeId('p2')]);
    await session.undo();
    expect((await screen()).box()).toEqual(['p1']);
  });

  it('what another device edited between the delete and the undo is kept', async () => {
    const { session, remove } = await room();
    await remove('p1');
    const stamp = formatStamp({ wall: Date.now() + 10_000, counter: 0 }, 'other');
    await db.changes.add({ id: 'x', itemId: 'p1', field: 'publisher', value: 'from the other laptop', stamp, deviceId: 'other', seq: 1 });
    await session.undo();
    expect(await db.items.get('p1')).toEqual({ ...all[1], publisher: 'from the other laptop' });
    expect(await db.items.get('p1')).toEqual(await stored('p1'));
  });
});

describe('U6, U7 never by accident', () => {
  it('an item gone already is not deleted again, and nothing is written', async () => {
    const { remove } = await room();
    await removeItem(db, 'p1'); // another tab, or a sync the screen has not read yet
    const changes = await db.changes.count();
    expect(await remove('p1')).toEqual({ say: ITEM_GONE, changed: false, push: '' });
    expect(await db.changes.count()).toBe(changes);
  });

  it('undo of a delete that another device also made is refused and forgotten', async () => {
    const { session, remove } = await room();
    await remove('p1');
    await db.changes.add({ id: 'x', itemId: 'p1', field: '_deleted', value: true, stamp: 'z', deviceId: 'other', seq: 1 });
    expect(await session.undo()).toEqual({ say: UNDO_ITEM_CHANGED, changed: false, push: '' });
    expect(await ids()).toEqual(['b1', 'p2']);
    expect(session.current).toMatchObject({ canUndo: false });
  });

  it('redo of a delete is refused once the item was edited again', async () => {
    const { session, remove } = await room();
    await remove('p1');
    await session.undo();
    await updateItem(db, 'p1', { edition: 'signed copy' });
    expect(await session.redo()).toEqual({ say: REDO_ITEM_CHANGED, changed: false, push: '' });
    expect(await ids()).toEqual(['b1', 'p1', 'p2']);
  });

  // B-029: an undo step is the only place a deleted thing is kept, so another device's changes never lose it.
  it('when the box changed on another device, undo of a delete still brings it back, into the box', async () => {
    const { session, box, remove } = await room();
    await session.act(moveInBox({ id: 'p2', before: 'p1' }));
    await remove('p1');
    await anotherDeviceChanges(db, BOX_ID, () => ({ id: BOX_ID, kind: 'box', order: [] }));
    expect(await session.undo()).toMatchObject({ say: BACK_ELSEWHERE, changed: true });
    expect(await ids()).toEqual(['b1', 'p1', 'p2']);
    expect(await stored('p1')).toEqual(all[1]);
    expect(await savedOrder()).toEqual(['p1']);
    expect(box()).toContain('p1');
  });

  it('a clash on a later change forgets that far back, but never a step that holds a deleted thing', async () => {
    const { session, remove } = await room();
    await remove('p1');
    await session.act(stepAlong({ id: 'b1', d: 1, held: false }));
    await anotherDeviceChanges(db, placeId('b1'), () => ({ ...b1At, at: { room: 'lib', on: 'c1:s1', x: 500, pose: 'stand' } }) as RoomPart);
    expect(await session.undo()).toMatchObject({ say: UNDO_CHANGED_SINCE, changed: false });
    expect(await session.undo()).toMatchObject({ changed: true });
    expect(await ids()).toEqual(['b1', 'p1', 'p2']);
    expect((await db.roomParts.get(placeId('b1'))) as unknown).toMatchObject({ at: { x: 500 } });
  });

  it('a clash found for another deleted thing keeps the older deleted one too', async () => {
    const { session, remove } = await room();
    await remove('p1');
    await remove('p2');
    await db.changes.add({ id: 'x', itemId: 'p2', field: '_deleted', value: true, stamp: 'z', deviceId: 'other', seq: 1 });
    expect(await session.undo()).toMatchObject({ say: UNDO_ITEM_CHANGED, changed: false });
    expect(await session.undo()).toMatchObject({ changed: true });
    expect(await ids()).toEqual(['b1', 'p1']);
  });

  it('a delete that cannot be saved deletes nothing', async () => {
    const { box, remove } = await room();
    vi.spyOn(db.meta, 'put').mockRejectedValueOnce(new Error('storage full'));
    expect((await remove('p1')).say).toBe(SAVE_FAILED);
    expect(await ids()).toEqual(['b1', 'p1', 'p2']);
    expect(await stored('p1')).toEqual(all[1]);
    expect(box()).toEqual(['p1', 'p2']);
  });

  it('every other move in the box, and its undo and redo, writes no item', async () => {
    const { session } = await room();
    const [items, changes] = [await db.items.toArray(), await itemChanges()];
    await session.act(moveInBox({ id: 'p2', before: 'p1' }));
    await session.act(putOn({ ids: ['p2', 'p1'], board: 'c1:s2' }));
    await session.undo();
    await session.undo();
    await session.redo();
    expect(await db.items.toArray()).toEqual(items);
    expect(await itemChanges()).toBe(changes);
  });

  it('U1: opening, and reading again, write nothing', async () => {
    const { session } = await room();
    const changes = await db.changes.count();
    await session.open();
    expect(await db.changes.count()).toBe(changes);
    expect(await savedOrder()).toBeUndefined();
  });

  it('damaged undo steps with a deleted item are forgotten', async () => {
    const { remove } = await room();
    await remove('p1');
    const row = (await db.meta.get(ROOM_UNDO_KEY))!;
    const steps = row.value as unknown as { past: Array<{ items: unknown }> };
    steps.past[0]!.items = [{ id: 'p1' }];
    await db.meta.put(row);
    expect((await screen()).session.current).toMatchObject({ canUndo: false });
  });
});
