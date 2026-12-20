// A book is drawn again only when what it shows changes (decision 143): with 2,000 books, drawing all of them again
// after each step of an arrow was a third of the step. Each detail of a thing must count.
import type { Item } from '../../domain/item';
import { describe, expect, it } from 'vitest';
import { libraryOf, type LibraryThing } from '../library';
import { sameThing } from './BookButton';

const item: Item = { id: 'b1', type: 'Manga', names: ['Berserk'], status: 'Owned', createdAt: '', updatedAt: '' };
const thing = (): LibraryThing => ({
  id: 'b1',
  item,
  spot: { on: 'c1:s1', x: 10, pose: 'stand' },
  box: { x: 10, y: 100, w: 30, h: 120 },
  board: 'By the window, top shelf',
  boardId: 'c1:s1',
  bookcase: 'c1',
  column: 0,
  owned: true,
  spine: { title: 'Berserk', name: 'Berserk', number: '1', colour: '#111', ink: '#eee', emblem: 'M0 0' },
  size: { w: 30, h: 120 },
});

describe('the same thing, drawn again or not', () => {
  it('a thing made anew with the same details is the same: it is not drawn again', () => {
    expect(sameThing(thing(), thing())).toBe(true);
  });

  it('every detail of a thing counts, so a change of any one of them draws it again', () => {
    const changes: Array<(t: LibraryThing) => LibraryThing> = [
      (t) => ({ ...t, id: 'b2' }),
      (t) => ({ ...t, item: { ...item } }),
      (t) => ({ ...t, spot: { ...t.spot, x: 14 } }),
      (t) => ({ ...t, spot: { ...t.spot, angle: 6 } }),
      (t) => ({ ...t, box: { ...t.box, y: 101 } }),
      (t) => ({ ...t, board: 'By the window, second shelf' }),
      (t) => ({ ...t, owned: false }),
      (t) => ({ ...t, spine: { ...t.spine, colour: '#222' } }),
      (t) => ({ ...t, spine: { ...t.spine, ownPhoto: 'h1' } }),
      (t) => ({ ...t, size: { ...t.size, w: 31 } }),
    ];
    for (const change of changes) expect(sameThing(thing(), change(thing()))).toBe(false);
    // A detail added to LibraryThing later must be added to sameThing too, or its change would never show. The board's
    // id, its bookcase and its column (P7a) are not drawn: they only count things per row and order the page. The series
    // (P8, and a look when one is chosen) is for the book panel: what either changes on the book is in its spine and size.
    expect(Object.keys(libraryOf([item], []).things[0]!).sort()).toEqual(['board', 'boardId', 'bookcase', 'box', 'column', 'id', 'item', 'owned', 'series', 'size', 'spine', 'spot']);
  });
});
