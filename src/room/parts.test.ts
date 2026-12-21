// The rooms' saved parts (package P4a, ADR 0009): their ids, and turning "the rooms before" and "the rooms after"
// into the few edits that are saved and synced. The rules of what may stand where are P4b.
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { applyEdits, BOX_ID, isRoomKind, lookId, placeId, ROOM_KINDS, roomEdits, roomSettingsId, seriesLookId, thingOf, type RoomPart } from './parts';

const shelf = (id: string, height = 152) => ({ id, height, thickness: 14 });
const bookcase = (id: string, x: number): RoomPart => ({ id, kind: 'bookcase', room: 'lib', x, name: 'By the window', width: 700, rows: [shelf('s1'), shelf('s2')], dividers: [] });
const place = (thing: string, x: number): RoomPart => ({ id: placeId(thing), kind: 'place', at: { room: 'lib', on: 'c0:s1', x, pose: 'stand' } });

describe('the ids of room parts', () => {
  it('a thing’s place and look have ids of their own, never the thing’s id, and lead back to it', () => {
    const book = crypto.randomUUID();
    expect(placeId(book)).not.toBe(book);
    expect(lookId(book)).not.toBe(placeId(book));
    expect(thingOf(placeId(book))).toBe(book);
    expect(thingOf(lookId(book))).toBe(book);
  });
  it('a decoration’s place leads back to the decoration, whatever its id holds', () => expect(thingOf(placeId('candle:7'))).toBe('candle:7'));
  it('the two rooms, the box and a series have fixed ids, so two devices make the same one', () => {
    expect(roomSettingsId('lib')).toBe('room:lib');
    expect(roomSettingsId('crypt')).toBe('room:crypt');
    expect(BOX_ID).toBe('box');
    expect(seriesLookId('Jujutsu  Kaisen')).toBe(seriesLookId('jujutsu kaisen'));
  });
  it('knows its kinds, and no kind is an item’s or a template’s', () => {
    expect(ROOM_KINDS).toEqual(['room', 'bookcase', 'wallShelf', 'place', 'look', 'decoration', 'hanging', 'box', 'series', 'wheel', 'picture']);
    expect(isRoomKind('place')).toBe(true);
    expect(isRoomKind('template')).toBe(false);
    expect(isRoomKind(undefined)).toBe(false);
  });
});

describe('what is saved for a change in the rooms', () => {
  it('nothing, when nothing changed', () => expect(roomEdits([bookcase('c0', 0)], [bookcase('c0', 0)])).toEqual([]));
  it('a moved book: only its place, as one whole value', () => {
    expect(roomEdits([place('b1', 10), place('b2', 40)], [place('b1', 10), place('b2', 60)])).toEqual([
      { kind: 'place', id: placeId('b2'), details: { at: { room: 'lib', on: 'c0:s1', x: 60, pose: 'stand' } } },
    ]);
  });
  it('a renamed bookcase: only its name', () => {
    expect(roomEdits([bookcase('c0', 0)], [{ ...bookcase('c0', 0), name: 'Late nights' }])).toEqual([{ kind: 'bookcase', id: 'c0', details: { name: 'Late nights' } }]);
  });
  it('a new part: all of it, marked as not deleted, so it comes back after an earlier delete', () => {
    expect(roomEdits([], [place('b1', 10)])).toEqual([{ kind: 'place', id: placeId('b1'), details: { _deleted: false, at: { room: 'lib', on: 'c0:s1', x: 10, pose: 'stand' } } }]);
  });
  it('a part that is gone: a delete marker, and its details cleared, so putting it back later brings no old detail with it', () =>
    expect(roomEdits([place('b1', 10)], [])).toEqual([{ kind: 'place', id: placeId('b1'), details: { _deleted: true, at: null } }]));
  it('a detail taken away: cleared', () => {
    const tilted: RoomPart = { id: lookId('b1'), kind: 'look', width: 30, height: 120 };
    expect(roomEdits([tilted], [{ id: lookId('b1'), kind: 'look', width: 30 }])).toEqual([{ kind: 'look', id: lookId('b1'), details: { height: null } }]);
  });
  it('refuses a detail name that would confuse an item, a template or the change log', () => {
    for (const name of ['type', 'names', '_deleted'])
      expect(() => roomEdits([], [{ id: 'd1', kind: 'decoration', shape: 'candle', [name]: 'x' } as RoomPart])).toThrow(/detail/);
  });
  it('refuses a part of a kind that does not exist, being taken away too', () => {
    const odd = { id: 'd1', kind: 'chair', x: 1 } as unknown as RoomPart;
    expect(() => roomEdits([], [odd])).toThrow(/kind/);
    expect(() => roomEdits([odd], [])).toThrow(/kind/);
  });
});

const hex = fc.integer({ min: 0, max: 5 }).map((n) => `t${n}`);
const value = fc.oneof(fc.integer({ min: -5, max: 900 }), fc.constantFrom('lib', 'crypt', 'Late nights'), fc.record({ room: fc.constantFrom('lib', 'crypt'), x: fc.integer({ min: 0, max: 900 }) }), fc.array(fc.integer(), { maxLength: 3 }));
const part = fc.record({
  thing: hex,
  kind: fc.constantFrom('place', 'look', 'bookcase'),
  details: fc.dictionary(fc.constantFrom('at', 'x', 'width', 'name', 'rows', 'room'), value, { maxKeys: 4 }),
});
const rooms = fc.array(part, { maxLength: 8 }).map((list) => {
  const byId = new Map<string, RoomPart>();
  for (const p of list) byId.set(`${p.kind}:${p.thing}`, { ...p.details, id: `${p.kind}:${p.thing}`, kind: p.kind } as RoomPart);
  return [...byId.values()];
});
const sorted = (parts: readonly RoomPart[]) => [...parts].sort((a, b) => (a.id < b.id ? -1 : 1));

describe('promises', () => {
  it('applying the edits to the rooms before gives exactly the rooms after (promise)', async () => {
    await fc.assert(
      fc.property(rooms, rooms, (before, after) => {
        expect(sorted(applyEdits(before, roomEdits(before, after)))).toEqual(sorted(after));
      }),
    );
  });
  it('the edits name each part at most once, and only parts that changed (promise)', async () => {
    await fc.assert(
      fc.property(rooms, rooms, (before, after) => {
        const edits = roomEdits(before, after);
        expect(new Set(edits.map((e) => e.id)).size).toBe(edits.length);
        expect(roomEdits(after, after)).toEqual([]);
      }),
    );
  });
});
