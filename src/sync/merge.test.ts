import { describe, expect, it } from 'vitest';
import type { Change } from './change';
import { materialize } from './merge';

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
