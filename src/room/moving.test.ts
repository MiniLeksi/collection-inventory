// The owner's moves on screen (package P6, spec M1, M4, M9 and M10): what is asked before a book goes into the box,
// and where a dragged book lands when let go.
import { describe, expect, it } from 'vitest';
import type { Item } from '../domain/item';
import { libraryHome } from './library';
import { aimAt, crateOf, pickUp } from './aim';
import { layoutFor } from './carpentry';
import type { Home } from './home';
import { boxQuestion, dropAt, intoBox, NOT_THERE, stepAlong } from './moving';
import { rectOf } from './support';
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

describe('M9, M10 letting go of a dragged book', () => {
  const items = [item('b1', { volume: 1 }), item('b2', { volume: 2 }), item('b3', { volume: 3 })];
  const parts = [oak, at('b1', { on: 'c1:s1', x: 0 }), at('b2', { on: 'c1:s1', x: 40 }), at('b3', { on: 'c1:s1', x: 80 })];
  const shown = (p: RoomPart[] = parts) => libraryHome(items, p).shown;
  const L = layoutFor(shown().here);
  const board = (id: string) => L.board(id)!;
  const box = (home: Home, id: string) => rectOf(layoutFor(home.here), home.here.state.spots, id);
  /** Let go with the book's foot a little above the board, `x` along it. */
  const above = (id: string, { on, x }: { on: string; x: number }) => {
    const b = board(on);
    return { id, x: b.x + x, y: b.y - box(shown(), id).h - 10 };
  };

  it('lands where its outline showed: on the shelf under it, saved as a move', () => {
    const home = shown();
    const where = above('b2', { on: 'c1:s2', x: 200 });
    const carried = pickUp(L, home.here.state.spots, 'b2');
    if ('say' in carried) throw new Error(carried.say);
    const aim = aimAt(L, carried, { ...where, crate: crateOf(home.here.wall) });
    const done = dropAt(where)(home);
    expect(done).toMatchObject({ say: 'Moved.', changed: true });
    expect(done.home.here.state.spots.b2).toMatchObject({ on: 'c1:s2', x: 200 });
    expect(aim.kind === 'land' && aim.spots.b2).toEqual(done.home.here.state.spots.b2);
  });

  it('falls onto the shelf when let go above it, and onto the board below rather than one far above', () => {
    const b = board('c1:s2');
    const done = dropAt({ id: 'b2', x: b.x + 300, y: b.y - 200 })(shown());
    expect(done.home.here.state.spots.b2?.on).toBe('c1:s2');
  });

  it('let go where nothing could hold it, it goes back and says why; nothing changes', () => {
    const home = shown();
    const done = dropAt({ id: 'b2', x: -900, y: -900 })(home);
    expect(done).toEqual({ home, say: 'There is nothing under it there, so it went back.', changed: false });
  });

  it('let go over the unpacking box, it goes into the box', () => {
    const home = shown();
    const crate = crateOf(home.here.wall);
    const done = dropAt({ id: 'b3', x: crate.x + 80, y: crate.y })(home);
    expect(done).toMatchObject({ say: 'It is in the unpacking box.', changed: true });
    expect(done.home.here.state.box).toContain('b3');
    expect(done.home.here.state.spots.b3).toBeUndefined();
  });

  it('let go where it stood, nothing changes and nothing is said; a little further along the same shelf, it moves', () => {
    const home = shown();
    const r = box(home, 'b3');
    expect(dropAt({ id: 'b3', x: r.x, y: r.y })(home)).toEqual({ home, say: '', changed: false });
    const done = dropAt({ id: 'b3', x: r.x + 60, y: r.y })(home);
    expect(done).toMatchObject({ say: 'Moved.', changed: true });
    expect(done.home.here.state.spots.b3).toMatchObject({ on: 'c1:s1', x: 140 });
  });

  it('what lies on it comes along, where it lay on it', () => {
    const pile = [oak, at('b1', { on: 'c1:s1', x: 0, pose: 'flat' }), at('b2', { on: 'b1', x: 6, pose: 'flat' }), at('b3', { on: 'c1:s1', x: 300 })];
    const home = shown(pile);
    const b = board('c1:s3');
    const done = dropAt({ id: 'b1', x: b.x + 100, y: b.y - box(home, 'b1').h - 5 })(home);
    expect(done.changed).toBe(true);
    expect(done.home.here.state.spots.b1).toMatchObject({ on: 'c1:s3', pose: 'flat' });
    expect(done.home.here.state.spots.b2).toEqual(home.here.state.spots.b2);
  });

  it('a leaning book let go with nothing to lean on stands straight, and says so', () => {
    const leaning = [oak, at('b1', { on: 'c1:s1', x: 0 }), { ...at('b2', { on: 'c1:s1', x: 30 }), at: { room: 'lib', on: 'c1:s1', x: 30, pose: 'stand', angle: -10 } } as RoomPart];
    const home = shown(leaning);
    expect(home.here.state.spots.b2?.angle).toBe(-10);
    const done = dropAt(above('b2', { on: 'c1:s3', x: 300 }))(home);
    expect(done.say).toContain('nothing to lean on now');
    expect(done.home.here.state.spots.b2?.angle ?? 0).toBe(0);
  });

  it('a book no longer on the shelves is refused, changing nothing', () => {
    const home = shown();
    expect(dropAt({ id: 'gone', x: 0, y: 0 })(home)).toEqual({ home, say: NOT_THERE, changed: false });
  });
});
