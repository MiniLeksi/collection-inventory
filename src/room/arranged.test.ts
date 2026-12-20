// The home as the screen shows it (package P6, spec M1 and M6): the first arrangement, and what cannot stand where it
// was saved, without anything written.
import { describe, expect, it } from 'vitest';
import type { Item } from '../domain/item';
import { savedArrangement } from './arranged';
import { libraryHome } from './library';
import { BOX_ID, placeId, type RoomPart } from './parts';
import { book } from './reference/homes';

const item = (id: string, patch: Partial<Item> = {}): Item => ({ id, type: 'Manga', names: ['Berserk'], status: 'Owned', createdAt: '', updatedAt: '', ...patch });
const at = (thing: string, x: number, room = 'lib'): RoomPart => ({ id: placeId(thing), kind: 'place', at: { room, on: 'c1:s1', x, pose: 'stand' } });
const oak: RoomPart = { id: 'c1', kind: 'bookcase', room: 'lib', x: 0, name: 'Oak' };

describe('M1 the home the owner acts on', () => {
  it('a Library never arranged: shown on the first arrangement, saved as nothing', () => {
    const { basis, shown, hidden } = libraryHome([item('b1', { volume: 1 }), item('b2', { volume: 2 })], []);
    expect(basis.here.wall.bookcases).toEqual([]);
    expect(basis.here.state.spots).toEqual({});
    expect(shown.here.wall.bookcases.map((c) => c.id)).toEqual(['c1', 'c2', 'c3']);
    expect(Object.keys(shown.here.state.spots).sort()).toEqual(['b1', 'b2']);
    expect(hidden).toEqual([]);
  });

  it('M6: of two things on one spot, one is shown and the other waits in the box; a wish only loses its kept place', () => {
    const items = [item('b1'), item('b2'), item('w1', { status: 'Wishlist' }), item('w2', { status: 'Wishlist' })];
    const { basis, shown, hidden } = libraryHome(items, [oak, at('b1', 0), at('b2', 0), at('w1', 200), at('w2', 200)]);
    expect([...hidden].sort()).toEqual(['b2', 'w2']);
    expect(Object.keys(shown.here.state.spots).sort()).toEqual(['b1', 'w1']);
    expect(shown.here.state.box).toEqual(['b2']);
    expect(shown.there.state.box).toEqual(['b2']); // both rooms see the same box
    expect(Object.keys(basis.here.state.spots)).toHaveLength(4); // the saved home is left as it is
  });

  it('M6: a thing both placed and in the box counts as placed; the box keeps the rest in its order', () => {
    const { shown } = savedArrangement([oak, at('a', 0), { id: BOX_ID, kind: 'box', order: ['z', 'a', 'y'] }], book);
    expect(shown.here.state.box).toEqual(['z', 'y']);
  });

  it('what cannot stand in the other room is counted, not tidied', () => {
    const crypt: RoomPart = { id: 'k1', kind: 'bookcase', room: 'crypt', x: 0, name: 'Stone' };
    const parts = [oak, crypt, { ...at('a', 0, 'crypt'), at: { room: 'crypt', on: 'k1:s1', x: 0, pose: 'stand' } }, { ...at('b', 0, 'crypt'), at: { room: 'crypt', on: 'k1:s1', x: 0, pose: 'stand' } }];
    const { shown, hidden } = savedArrangement(parts, book);
    expect(hidden).toEqual(['b']);
    expect(Object.keys(shown.there.state.spots).sort()).toEqual(['a', 'b']);
    expect(shown.here.state.box).toEqual([]);
  });
});
