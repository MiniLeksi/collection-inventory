// The unpacking box without a screen (package P9, spec U1, U2, U4, U5 and U6): which things wait in it, in which
// order, and what the owner's moves in it do to the home. Saving, undo and deleting from the collection are in
// session.box.test.ts.
import { describe, expect, it } from 'vitest';
import type { Item } from '../domain/item';
import { crateOf } from './aim';
import type { Home } from './home';
import { libraryHome, libraryOf } from './library';
import { BOX_ID, placeId, type RoomPart } from './parts';
import { rectOf } from './support';
import { layoutFor } from './carpentry';
import { deleteFromBox, dropFromBox, moveInBox, NOT_IN_BOX, packAt, putOn, stepInBox } from './unpacking';

const item = (id: string, patch: Partial<Item> = {}): Item => ({ id, type: 'Manga', names: ['Berserk'], status: 'Owned', createdAt: '', updatedAt: '', ...patch });
const oak: RoomPart = { id: 'c1', kind: 'bookcase', room: 'lib', x: 0, name: 'Oak' };
const at = (thing: string, on: string, x: number): RoomPart => ({ id: placeId(thing), kind: 'place', at: { room: 'lib', on, x, pose: 'stand' } });
const order = (...ids: string[]): RoomPart => ({ id: BOX_ID, kind: 'box', order: ids });

const shelved = [item('b1', { volume: 1 }), item('b2', { volume: 2 })];
const arranged = [oak, at('b1', 'c1:s1', 0), at('b2', 'c1:s1', 40)];
const inBox = (items: readonly Item[], parts: readonly RoomPart[]) => libraryOf(items, parts).box.map((t) => t.id);
const onShelves = (items: readonly Item[], parts: readonly RoomPart[]) => libraryOf(items, parts).things.map((t) => [t.id, t.spot.on, t.spot.x]);
const boxOf = (home: Home) => home.here.state.box;
const act = (items: readonly Item[], parts: readonly RoomPart[]) => libraryHome(items, parts).shown;

describe('U1 what is in the box', () => {
  const later = [
    item('n2', { createdAt: '2026-03-01' }),
    item('n1', { createdAt: '2026-02-01', type: 'Book', names: ['Dracula'] }),
    item('n3', { createdAt: '2026-03-01' }),
    item('cd', { type: 'CD' }),
    item('fig', { type: 'Figure' }),
    item('pop', { type: 'Funko Pop' }),
    item('wish', { status: 'Wishlist' }),
  ];

  it('in an arranged Library, new books wait oldest first; CDs, figures, Pops and wishes do not arrive; the shelves stay', () => {
    expect(inBox([...shelved, ...later], arranged)).toEqual(['n1', 'n2', 'n3']);
    expect(onShelves([...shelved, ...later], arranged)).toEqual(onShelves(shelved, arranged));
    expect(libraryOf([...shelved, ...later], arranged).boxed).toBe(3);
  });

  it('what the owner put in comes first, in that order, then what cannot stand where it was saved, then new ones', () => {
    const items = [...shelved, item('p1'), item('p2'), item('lost'), item('n', { createdAt: '2026-01-01' })];
    const parts = [...arranged, order('p2', 'p1'), at('lost', 'gone:s1', 0)];
    expect(inBox(items, parts)).toEqual(['p2', 'p1', 'lost', 'n']);
  });

  it('a Library never arranged shelves every book as before; only what was packed is in the box', () => {
    const items = [...shelved, item('n1', { createdAt: '2026-02-01' })];
    expect(inBox(items, [])).toEqual([]);
    expect(onShelves(items, []).map(([id]) => id).sort()).toEqual(['b1', 'b2', 'n1']);
    expect(inBox(items, [order('n1')])).toEqual(['n1']);
  });

  it('a packed figure shows; a wish, a deleted item, an unknown id and a doubled id do not, and stay in the saved order', () => {
    const items = [...shelved, item('fig', { type: 'Figure' }), item('wish', { status: 'Wishlist' }), item('p')];
    const parts = [...arranged, order('wish', 'fig', 'nobody', 'p', 'p', 'b1')];
    expect(inBox(items, parts)).toEqual(['fig', 'p']); // b1 stands on a shelf: placed wins
    expect(boxOf(act(items, parts))).toEqual(['wish', 'fig', 'nobody', 'p']);
  });

  it('each thing in the box has its own size and spine, and says it is in the box', () => {
    const [t] = libraryOf([...shelved, item('n', { volume: 7 })], [...arranged, { id: 'look:n', kind: 'look', w: 40 }]).box;
    expect(t).toMatchObject({ id: 'n', box: { x: 0, y: 0, w: 40, h: 146 }, spot: { pose: 'stand' }, board: 'The unpacking box', owned: true });
    expect(t!.spine.number).toBe('7');
  });

  it('U2: counts the saved pieces this version cannot read, and nothing else', () => {
    const bad: RoomPart[] = [
      { id: 'c9', kind: 'bookcase', room: 'lib', x: 'far', name: 'Odd' },
      { id: placeId('n'), kind: 'place', at: { room: 'lib', on: 'c1:s1', x: 0, pose: 'hover' } },
      { id: 'series:berserk', kind: 'series', roman: 'yes' },
    ];
    expect(libraryOf(shelved, arranged).unread).toBe(0);
    expect(libraryOf([...shelved, item('n')], [...arranged, ...bad]).unread).toBe(2);
    expect(inBox([...shelved, item('n')], [...arranged, ...bad])).toEqual(['n']);
  });
});

const three = [...shelved, item('p1'), item('p2'), item('p3')];
const packed = [...arranged, order('p1', 'p2', 'p3')];

describe('U4 the order in the box', () => {
  it('a thing goes before another, or to the end', () => {
    expect(boxOf(moveInBox({ id: 'p3', before: 'p1' })(act(three, packed)).home)).toEqual(['p3', 'p1', 'p2']);
    expect(boxOf(moveInBox({ id: 'p1', before: null })(act(three, packed)).home)).toEqual(['p2', 'p3', 'p1']);
    expect(moveInBox({ id: 'p1', before: 'nobody' })(act(three, packed))).toMatchObject({ changed: true, say: 'Moved in the box.' });
  });

  it('put where it already is, nothing changes and nothing is said', () => {
    for (const before of ['p3', 'p2']) expect(moveInBox({ id: 'p2', before })(act(three, packed))).toMatchObject({ changed: false, say: '' });
  });

  it('one place at a time, past what is not on screen; at an end nothing changes', () => {
    const among = ['p1', 'p3'];
    const home = act(three, packed);
    expect(boxOf(stepInBox({ id: 'p3', d: -1, among })(home).home)).toEqual(['p3', 'p1', 'p2']);
    expect(boxOf(stepInBox({ id: 'p1', d: 1, among })(home).home)).toEqual(['p2', 'p3', 'p1']);
    expect(stepInBox({ id: 'p1', d: -1, among })(home)).toMatchObject({ changed: false, say: '' });
    expect(stepInBox({ id: 'p3', d: 1, among })(home)).toMatchObject({ changed: false, say: '' });
  });

  it('a thing no longer in the box is refused', () => {
    for (const a of [moveInBox({ id: 'b1', before: null }), stepInBox({ id: 'b1', d: 1, among: ['b1', 'p1'] }), deleteFromBox({ id: 'b1', name: 'x' })])
      expect(a(act(three, packed))).toMatchObject({ changed: false, say: NOT_IN_BOX });
  });
});

describe('U5 out into the room', () => {
  const rows = (home: Home) => Object.fromEntries(Object.entries(home.here.state.spots).map(([k, s]) => [k, [s.on, s.x]]));

  it('puts one on a shelf, after what stands there', () => {
    const done = putOn({ ids: ['p2'], board: 'c1:s1' })(act(three, packed));
    expect(done).toMatchObject({ changed: true, say: 'It is on: Oak, top shelf.' });
    expect(rows(done.home).p2).toEqual(['c1:s1', 68]);
    expect(boxOf(done.home)).toEqual(['p1', 'p3']);
  });

  it('puts all of them on, and what does not fit stays in the box, in order', () => {
    const many = Array.from({ length: 30 }, (_, i) => item(`m${String(i).padStart(2, '0')}`));
    const ids = many.map((m) => m.id);
    const done = putOn({ ids, board: 'c1:s2' })(act([...shelved, ...many], arranged));
    const fitted = Object.keys(done.home.here.state.spots).length - 2;
    expect(fitted).toBeGreaterThan(20);
    expect(fitted).toBeLessThan(30);
    expect(done.say).toBe(`${fitted} books are on: Oak, second shelf. ${30 - fitted} did not fit and ${30 - fitted === 1 ? 'is' : 'are'} in the box.`);
    expect(boxOf(done.home)).toEqual(ids.slice(fitted));
  });

  it('says so when none fits, and refuses ids no longer in the box', () => {
    const wall = Array.from({ length: 25 }, (_, i) => item(`w${i}`)); // 700 units of books: the shelf is full
    const full = [...arranged.slice(0, 1), ...wall.map((w, i) => at(w.id, 'c1:s1', i * 28)), order('p1')];
    expect(putOn({ ids: ['p1'], board: 'c1:s1' })(act([...wall, item('p1')], full))).toMatchObject({ changed: false, say: 'No gap wide enough on that one.' });
    expect(putOn({ ids: ['b1'], board: 'c1:s2' })(act(three, packed))).toMatchObject({ changed: false, say: NOT_IN_BOX });
    expect(putOn({ ids: ['p1'], board: 'c9:s1' })(act(three, packed))).toMatchObject({ changed: false, say: 'That shelf is no longer there.' });
  });

  const shelfTop = () => rectOf(layoutFor(act(three, packed).here), act(three, packed).here.state.spots, 'b1');

  it('a dragged thing lands on the shelf under it, or stays in the box and says why', () => {
    const b1 = shelfTop();
    const landed = dropFromBox({ id: 'p2', x: b1.x + 200, y: b1.y - 5 })(act(three, packed));
    expect(landed).toMatchObject({ changed: true, say: 'Moved.' });
    expect(rows(landed.home).p2).toEqual(['c1:s1', 200]);
    expect(boxOf(landed.home)).toEqual(['p1', 'p3']);
    const air = dropFromBox({ id: 'p2', x: -3000, y: b1.y })(act(three, packed));
    expect(air).toMatchObject({ changed: false, say: 'There is nothing under it there, so it went back.' });
    const crate = crateOf(act(three, packed).here.wall);
    expect(dropFromBox({ id: 'p2', x: crate.x + 80, y: crate.y })(act(three, packed))).toMatchObject({ changed: false, say: '' });
    expect(dropFromBox({ id: 'b1', x: 0, y: 0 })(act(three, packed))).toMatchObject({ changed: false, say: NOT_IN_BOX });
  });

  it('a book from a shelf goes into the box at the place it was let go', () => {
    const done = packAt({ id: 'b1', before: 'p2' })(act(three, packed));
    expect(done).toMatchObject({ changed: true, say: 'It is in the unpacking box.' });
    expect(boxOf(done.home)).toEqual(['p1', 'b1', 'p2', 'p3']);
    expect(boxOf(packAt({ id: 'b1', before: null })(act(three, packed)).home)).toEqual(['p1', 'p2', 'p3', 'b1']);
    expect(packAt({ id: 'p1', before: null })(act(three, packed))).toMatchObject({ changed: false });
  });
});

describe('U6 delete from the box', () => {
  it('takes it out of the box and names it as gone from the collection', () => {
    const done = deleteFromBox({ id: 'p2', name: 'Berserk 2' })(act(three, packed));
    expect(done).toMatchObject({ changed: true, say: 'Berserk 2 is deleted.', gone: ['p2'] });
    expect(boxOf(done.home)).toEqual(['p1', 'p3']);
    expect(done.home.here.state.spots).toEqual(act(three, packed).here.state.spots);
  });
});
