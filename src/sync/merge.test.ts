import { describe, expect, it } from 'vitest';
import type { Change } from './change';
import { materialize, materializeRoomPart } from './merge';

let n = 0;
/** A change with a readable stamp: `at` orders them, `dev` breaks ties. */
function ch(field: string, value: unknown, at: number, dev = 'A', itemId = 'i1'): Change {
  n += 1;
  return { id: `c${n}`, itemId, field, value, stamp: `${String(at).padStart(15, '0')}:00000:${dev}`, deviceId: dev, seq: n };
}

const created = (at = 1, dev = 'A') => [
  ch('type', 'Manga', at, dev),
  ch('names', ['Jujutsu Kaisen'], at, dev),
  ch('creator', 'Gege Akutami', at, dev),
  ch('volume', 7, at, dev),
  ch('status', 'Owned', at, dev),
  ch('createdAt', '2026-12-15T10:00:00.000Z', at, dev),
  ch('updatedAt', '2026-12-15T10:00:00.000Z', at, dev),
];

describe('materialize: building an item from its changes', () => {
  it('rebuilds the item that was created', () => {
    expect(materialize('i1', created())).toEqual({
      id: 'i1',
      type: 'Manga',
      names: ['Jujutsu Kaisen'],
      creator: 'Gege Akutami',
      volume: 7,
      status: 'Owned',
      createdAt: '2026-12-15T10:00:00.000Z',
      updatedAt: '2026-12-15T10:00:00.000Z',
    });
  });

  it('keeps edits to different fields from two devices (price on one, genre on the other)', () => {
    const item = materialize('i1', [...created(), ch('volume', 8, 5, 'A'), ch('creator', 'G. Akutami', 6, 'B')]);
    expect(item).toMatchObject({ volume: 8, creator: 'G. Akutami' });
  });

  it('lets the later edit win when both devices changed the same field', () => {
    const item = materialize('i1', [...created(), ch('volume', 9, 7, 'B'), ch('volume', 8, 5, 'A')]);
    expect(item?.volume).toBe(9);
  });

  it('breaks an exact tie the same way on every device (by device id)', () => {
    const item = materialize('i1', [...created(), ch('volume', 8, 5, 'A'), ch('volume', 9, 5, 'B')]);
    expect(item?.volume).toBe(9);
  });

  it('gives the same result whatever order the changes arrive in', () => {
    const changes = [...created(), ch('volume', 8, 5, 'A'), ch('volume', 9, 7, 'B'), ch('creator', 'X', 6, 'A'), ch('_deleted', true, 4, 'B')];
    const expected = materialize('i1', changes);
    for (let i = 0; i < 20; i++) {
      const shuffled = [...changes].sort(() => Math.random() - 0.5);
      expect(materialize('i1', shuffled)).toEqual(expected);
    }
  });

  it('ignores a change that arrives twice', () => {
    const changes = [...created(), ch('volume', 8, 5)];
    expect(materialize('i1', [...changes, ...changes])).toEqual(materialize('i1', changes));
  });

  it('removes a deleted item, and an older edit cannot bring it back', () => {
    expect(materialize('i1', [...created(), ch('_deleted', true, 5, 'A'), ch('volume', 9, 3, 'B')])).toBeNull();
  });

  it('keeps it deleted even if the other device edited it later, without touching the delete marker', () => {
    expect(materialize('i1', [...created(), ch('_deleted', true, 5, 'A'), ch('volume', 9, 8, 'B')])).toBeNull();
  });

  it('brings it back only through a newer "not deleted" change (the future Undo)', () => {
    expect(materialize('i1', [...created(), ch('_deleted', true, 5), ch('_deleted', false, 6)])).not.toBeNull();
  });

  it('clears a field set to null, for example a removed volume', () => {
    const item = materialize('i1', [...created(), ch('volume', null, 5)]);
    expect(item).not.toHaveProperty('volume');
  });

  it('returns nothing for an item whose creation has not arrived yet', () => {
    expect(materialize('i1', [ch('volume', 3, 5)])).toBeNull();
  });
});

describe('room parts (ADR 0009)', () => {
  const change = (entity: string | undefined, [field, value]: [string, unknown], n: number) =>
    ({ id: `r${n}`, itemId: 'p1', ...(entity ? { entity } : {}), field, value, stamp: `${String(n).padStart(15, '0')}:00000:D`, deviceId: 'D', seq: n }) as Change;

  it('rebuilds a part from the changes of its own kind only', () => {
    const changes = [change('look', ['width', 30], 1), change('place', ['width', 99], 2), change(undefined, ['width', 77], 3), change('template', ['width', 55], 4)];
    expect(materializeRoomPart('look', 'p1', changes)).toEqual({ id: 'p1', kind: 'look', width: 30 });
  });
  it('is gone after its delete marker, and back after a later "not deleted"', () => {
    expect(materializeRoomPart('look', 'p1', [change('look', ['width', 30], 1), change('look', ['_deleted', true], 2)])).toBeNull();
    expect(materializeRoomPart('look', 'p1', [change('look', ['width', 30], 1), change('look', ['_deleted', true], 2), change('look', ['_deleted', false], 3)])).toEqual({ id: 'p1', kind: 'look', width: 30 });
  });
});

// Found by the P14 "try to break it" pass (B-038): a change file whose field is named "__proto__" gave the rebuilt item
// hidden details, inherited instead of its own, which are lost when it is saved.
describe('B-038 a field named __proto__ in a change file', () => {
  it('is left out, so nothing is inherited by the item or by a room part', () => {
    const item = materialize('i1', [...created(), ch('__proto__', { price: 99, polluted: true }, 5)]) as unknown as Record<string, unknown>;
    expect(Object.getPrototypeOf(item)).toBe(Object.prototype);
    expect(item.polluted).toBeUndefined();
    expect(item.price).toBeUndefined();
    const part = materializeRoomPart('place', 'p1', [{ ...ch('__proto__', { x: 4 }, 1, 'A', 'p1'), entity: 'place' }]) as unknown as Record<string, unknown>;
    expect(Object.getPrototypeOf(part)).toBe(Object.prototype);
    expect(part.x).toBeUndefined();
  });
});

// Found by the P14 "try to break it" pass (B-039): an item whose names were not a list of words (from a damaged backup
// or change file) was stored as it was, and the whole app stayed blank on every opening.
describe('B-039 a change whose value is the wrong kind for its field', () => {
  it('is passed over, so the last sound value stays', () => {
    const item = materialize('i1', [...created(), ch('names', 5, 5), ch('volume', 'seven', 6), ch('price', Infinity, 7), ch('photos', 'abc', 8), ch('creator', ['x'], 9), ch('photoCredits', 'Open Library', 10)]);
    expect(item).toMatchObject({ names: ['Jujutsu Kaisen'], volume: 7, creator: 'Gege Akutami' });
    expect(item).not.toHaveProperty('price');
    expect(item).not.toHaveProperty('photos');
    expect(item).not.toHaveProperty('photoCredits');
  });

  it('a list of names with something that is not a word in it, or an empty list, is passed over too', () => {
    expect(materialize('i1', [...created(), ch('names', ['A', 3], 5)])?.names).toEqual(['Jujutsu Kaisen']);
    expect(materialize('i1', [...created(), ch('names', [], 5)])?.names).toEqual(['Jujutsu Kaisen']);
  });

  it('an item that never had sound names is not made', () => {
    expect(materialize('i2', [ch('type', 'Manga', 1, 'A', 'i2'), ch('names', 'Berserk', 1, 'A', 'i2')])).toBeNull();
  });

  it('a field this version does not know, and a type or status it does not know, are kept for a newer version', () => {
    const item = materialize('i1', [...created(), ch('shelfColour', 'red', 5), ch('type', 'Vinyl', 6), ch('status', 'Lent', 7)]);
    expect(item).toMatchObject({ shelfColour: 'red', type: 'Vinyl', status: 'Lent' });
  });
});
