// The owner's moves on screen (package P6, spec M1 and M4): what is asked before a book goes into the box.
import { describe, expect, it } from 'vitest';
import type { Item } from '../domain/item';
import { libraryHome } from './library';
import { boxQuestion, intoBox, NOT_THERE, stepAlong } from './moving';
import { placeId, type RoomPart } from './parts';

const item = (id: string, patch: Partial<Item> = {}): Item => ({ id, type: 'Manga', names: ['Berserk'], status: 'Owned', createdAt: '', updatedAt: '', ...patch });
const at = (thing: string, { on, x, pose = 'stand' }: { on: string; x: number; pose?: string }): RoomPart => ({ id: placeId(thing), kind: 'place', at: { room: 'lib', on, x, pose } });
const oak: RoomPart = { id: 'c1', kind: 'bookcase', room: 'lib', x: 0, name: 'Oak' };

describe('M4 putting a book in the box', () => {
  it('asks for a book the owner has, saying what lies on top goes along', () => {
    const items = [item('b1', { volume: 1 }), item('b2', { volume: 2 })];
    const home = libraryHome(items, [oak, at('b1', { on: 'c1:s1', x: 0, pose: 'flat' }), at('b2', { on: 'b1', x: 10, pose: 'flat' })]).shown;
    expect(boxQuestion(home, { id: 'b2', name: 'Berserk 2' })).toBe('Put Berserk 2 in the unpacking box?');
    expect(boxQuestion(home, { id: 'b1', name: 'Berserk 1' })).toBe('Put Berserk 1 in the unpacking box? What lies on top goes along.');
  });

  it('does not ask for a kept place of a wish, nor for a thing that is not on the shelves', () => {
    const home = libraryHome([item('w1', { status: 'Wishlist' })], [oak, at('w1', { on: 'c1:s1', x: 0 })]).shown;
    expect(boxQuestion(home, { id: 'w1', name: 'Berserk' })).toBeNull();
    expect(boxQuestion(home, { id: 'nowhere', name: 'Berserk' })).toBeNull();
  });

  it('a move or a box for a thing no longer on the shelves is refused, changing nothing', () => {
    const home = libraryHome([item('b1')], [oak, at('b1', { on: 'c1:s1', x: 0 })]).shown;
    expect(intoBox('gone')(home)).toEqual({ home, say: NOT_THERE, changed: false });
    expect(stepAlong({ id: 'gone', d: 1, held: false })(home)).toEqual({ home, say: NOT_THERE, changed: false });
  });
});
