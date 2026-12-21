// The rooms between two devices through a pretend Dropbox (package P4a, ADR 0009): a new laptop gets the same rooms,
// a move is never half of one device's and half of the other's, old change files still read, and kinds made by a
// later version are kept and passed on without being shown.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CollectionDb } from '../data/db';
import { addItem, listItems } from '../data/itemsRepo';
import { savePhoto } from '../data/photos';
import { loadRoom, saveRooms } from '../data/roomRepo';
import { createItem, emptyInput } from '../domain/item';
import { lookId, placeId, type RoomPart } from '../room/parts';
import type { Change } from './change';
import { MemoryRemote } from './memoryRemote';
import { syncPhotos } from './photoSync';
import { syncOnce } from './sync';

let laptop: CollectionDb;
let other: CollectionDb;
let remote: MemoryRemote;
beforeEach(() => {
  laptop = new CollectionDb(`test-laptop-${crypto.randomUUID()}`);
  other = new CollectionDb(`test-other-${crypto.randomUUID()}`);
  remote = new MemoryRemote();
});
afterEach(async () => {
  vi.useRealTimers();
  await laptop.delete();
  await other.delete();
});

const syncBoth = async () => {
  await syncOnce(laptop, remote);
  await syncOnce(other, remote);
  await syncOnce(laptop, remote);
};
const bookcase: RoomPart = { id: 'c0', kind: 'bookcase', room: 'lib', x: 0, name: 'By the window', width: 700, rows: [{ id: 's1', height: 152, thickness: 14 }], dividers: [] };
const at = (x: number, on = 'c0:s1') => ({ room: 'lib', on, x, pose: 'stand' });
const place = (thing: string, x: number, on?: string): RoomPart => ({ id: placeId(thing), kind: 'place', at: at(x, on) });
const byId = (parts: readonly RoomPart[]) => [...parts].sort((a, b) => (a.id < b.id ? -1 : 1));

describe('the rooms reach the other device', () => {
  it('RD2: a new laptop gets the same rooms', async () => {
    const rooms = [bookcase, place('b1', 10), { id: lookId('b1'), kind: 'look', width: 32, colour: '#5b1f22' } as RoomPart];
    await saveRooms(laptop, [], rooms);
    await syncBoth();
    expect(byId(await loadRoom(other))).toEqual(byId(rooms));
  });

  it('RD3: the same book moved on both: the later move wins whole, on both devices, never a mix', async () => {
    vi.useFakeTimers({ toFake: ['Date'] }); // moves in the same millisecond have no later one (B-016)
    vi.setSystemTime(Date.UTC(2026, 11, 18, 10, 0));
    await saveRooms(laptop, [], [bookcase, place('b1', 10)]);
    await syncBoth();
    vi.setSystemTime(Date.UTC(2026, 11, 18, 10, 1));
    await saveRooms(laptop, [bookcase, place('b1', 10)], [bookcase, place('b1', 300)]);
    vi.setSystemTime(Date.UTC(2026, 11, 18, 10, 2));
    await saveRooms(other, [bookcase, place('b1', 10)], [bookcase, place('b1', 40, 'floor')]); // made after the laptop's move
    await syncBoth();
    for (const db of [laptop, other]) expect(await loadRoom(db)).toContainEqual(place('b1', 40, 'floor'));
  });

  it('RD3: a move on one and a new colour on the other are both kept', async () => {
    const look = { id: lookId('b1'), kind: 'look', width: 30 } as RoomPart;
    await saveRooms(laptop, [], [place('b1', 10), look]);
    await syncBoth();
    await saveRooms(laptop, [place('b1', 10), look], [place('b1', 90), look]);
    await saveRooms(other, [place('b1', 10), look], [place('b1', 10), { ...look, colour: '#33462f' }]);
    await syncBoth();
    for (const db of [laptop, other]) expect(byId(await loadRoom(db))).toEqual(byId([place('b1', 90), { ...look, colour: '#33462f' }]));
  });

  it('RD3: a new width saved from a screen that has not shown a just-arrived colour of the same book yet keeps that colour', async () => {
    const look = { id: lookId('b1'), kind: 'look', width: 30 } as RoomPart;
    await saveRooms(laptop, [], [place('b1', 10), look]);
    await syncBoth();
    await saveRooms(other, [place('b1', 10), look], [place('b1', 10), { ...look, colour: '#33462f' }]);
    await syncBoth(); // the colour has arrived on the laptop, but its screen still shows the rooms from before
    await saveRooms(laptop, [place('b1', 10), look], [place('b1', 10), { ...look, width: 44 }]);
    expect(byId(await loadRoom(laptop))).toEqual(byId([place('b1', 10), { ...look, width: 44, colour: '#33462f' }]));
  });

  it('RD4: a bookcase removed on one device is removed on the other', async () => {
    await saveRooms(laptop, [], [bookcase]);
    await syncBoth();
    await saveRooms(other, [bookcase], []);
    await syncBoth();
    expect(await loadRoom(laptop)).toEqual([]);
  });

  it('own sticker pictures and spine photos reach a device that shows the rooms; the phone, which never does, does not fetch them', async () => {
    const sticker = await savePhoto(laptop, { type: 'image/png', data: new Uint8Array([7, 7, 7]).buffer });
    const spine = await savePhoto(laptop, { type: 'image/jpeg', data: new Uint8Array([8, 8]).buffer });
    await saveRooms(laptop, [], [
      { id: 'h1', kind: 'hanging', shape: 'sticker', picture: sticker, at: { room: 'lib', x: 40, y: 200 }, size: 60 },
      { id: lookId('b1'), kind: 'look', photo: spine },
    ]);
    await syncBoth();
    await syncPhotos(laptop, remote);
    await syncPhotos(other, remote);
    expect(await other.photos.count()).toBe(0);
    await syncPhotos(other, remote, { roomPictures: true });
    expect(await other.photos.get(sticker)).toBeDefined();
    expect(await other.photos.get(spine)).toBeDefined();
  });
});

describe('RD6 old and newer change files', () => {
  it('a change file from before the rooms (items only, no kind) still reads exactly as before', async () => {
    const old: Change[] = Object.entries({ type: 'Book', names: ['Dune'], creator: 'Frank Herbert', status: 'Owned', createdAt: '2026-12-01T09:00:00.000Z', updatedAt: '2026-12-01T09:00:00.000Z' }).map(
      ([field, value], i) => ({ id: `old-${i}`, itemId: 'b1', field, value, stamp: `${String(1).padStart(15, '0')}:00000:OLD`, deviceId: 'OLD', seq: i + 1 }),
    );
    await remote.write('changes/OLD/0000000001-0000000006.json', JSON.stringify(old));
    await syncOnce(laptop, remote);
    expect((await listItems(laptop)).map((i) => i.names)).toEqual([['Dune']]);
    expect(await loadRoom(laptop)).toEqual([]);
  });

  it('a kind made by a later version is kept and passed on, never shown, and touches nothing', async () => {
    const book = createItem({ ...emptyInput('Book'), names: ['Dune'], creator: 'Frank Herbert' }, new Date('2026-12-18T10:00:00Z'), 'b1');
    await addItem(laptop, book);
    const later: Change = { id: 'future-1', itemId: 'wheel', entity: 'choirWheel', field: 'order', value: ['cd1', 'cd2'], stamp: `${String(9).padStart(15, '0')}:00000:NEW`, deviceId: 'NEW', seq: 1 };
    await remote.write('changes/NEW/0000000001-0000000001.json', JSON.stringify([later]));
    await syncBoth();
    for (const db of [laptop, other]) {
      expect(await db.changes.get('future-1')).toEqual(later);
      expect(await loadRoom(db)).toEqual([]);
      expect(await listItems(db)).toEqual([book]);
    }
  });
});
