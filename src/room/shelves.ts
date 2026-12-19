// Wall shelves and plinths (package P4b stage 4b, carried over from the prototype's `freeShelf`, `shelfNew`,
// `plinthNew`, `keepShelf`, `sized2`, `roof` and the drop of a dragged shelf). What stands on a shelf moves with it.
// A shelf may go anywhere it covers nothing: no bookcase, window, poster, other shelf, or thing.
import { shapeOf } from './bookcase';
import { bumps, kept, wallHolds, layoutFor, postersOf, reach, refused, roomWidth, tell, type Built, type Furnished, type Made } from './carpentry';
import { onTop, rectOf, rowOn } from './support';
import { overlaps, type Box } from './things';
import { FLOOR, obstaclesOfWall, ROOMS, type WallShelf } from './wall';

const withShelves = (room: Furnished, shelves: readonly WallShelf[]): Furnished => ({ ...room, wall: { ...room.wall, shelves } });
const shelfIn = (room: Furnished, id: string) => room.wall.shelves.find((b) => b.id === id)!;

type Place = Omit<WallShelf, 'id' | 'name'>;

/** Every place the prototype tries, in its order: from low to high, then left to right. A plinth only on the floor. */
function placesToTry({ plinth, w, W }: { plinth: boolean; w: number; W: number }): Place[] {
  const ys = plinth ? [690] : Array.from({ length: 23 }, (_, j) => 640 - j * 20);
  const xs = Array.from({ length: Math.max(0, Math.ceil((W - w - 40) / 20)) }, (_, j) => 20 + j * 20);
  return ys.flatMap((y) => xs.map((x) => ({ x, y, w, ...(plinth ? { plinth: true } : {}) })));
}

/**
 * Free wall for a shelf (or a plinth, which stands on the floor) nearest to the middle of what the owner sees, or
 * null; the wider size first. A shelf needs room for things on it and a hand above it; a plinth, all the way down.
 */
function freeShelf(room: Furnished, { plinth, middle }: { plinth: boolean; middle: number }): Place | null {
  const W = roomWidth(room);
  const L = layoutFor(room);
  const spots = room.state.spots;
  const r = ROOMS[room.wall.room];
  const solid: Box[] = [{ ...r.hole, x: r.hole.x + room.wall.built.bay }, ...obstaclesOfWall(room.wall), ...postersOf(room), ...Object.keys(spots).map((k) => rectOf(L, spots, k))];
  const free = (b: Place) => !solid.some((o) => overlaps({ x: b.x - 8, y: b.y - 150, w: b.w + 16, h: plinth ? 988 - b.y : 198 }, o));
  const far = (b: Place) => Math.abs(b.x - middle) + Math.abs(b.y - 440) / 2;
  for (const w of plinth ? [170, 130] : [300, 220]) {
    const best = placesToTry({ plinth, w, W }).filter(free).reduce<Place | null>((m, b) => (m && far(m) <= far(b) ? m : b), null);
    if (best) return best;
  }
  return null;
}

/** A new wall shelf where the wall is free, near the middle of what the owner sees. */
export function newShelf(room: Furnished, { id, middle }: { id: string; middle: number }): Built {
  const b = freeShelf(room, { plinth: false, middle });
  if (!b) return refused(room, 'No free wall for another shelf. Move one, or add a bookcase.');
  const shelf: WallShelf = { ...b, id, name: `Wall shelf ${room.wall.shelves.length + 1}` };
  return kept(withShelves(room, [...room.wall.shelves, shelf]), 'The new shelf is up. Drag it anywhere that is free.');
}

/** A new plinth, a stone stand for one big piece; with no free floor, at the end, and the wall gets longer. */
export function newPlinth(room: Furnished, { id, middle }: { id: string; middle: number }): Built {
  const b = freeShelf(room, { plinth: true, middle }) ?? { x: roomWidth(room) + 20, y: 690, w: 170, plinth: true };
  return kept(withShelves(room, [...room.wall.shelves, { ...b, id, name: 'Plinth' }]), 'A plinth, for one big piece. Drag it along the wall.');
}

/** An empty shelf or plinth put away. */
export function putAwayShelf(room: Furnished, { id }: { id: string }): Built {
  const b = shelfIn(room, id);
  if (onTop(room.state.spots, id).length) return refused(room, 'Take the things off it first.');
  const after = withShelves(room, room.wall.shelves.filter((q) => q.id !== id));
  if (wallHolds(after)) return atTheEnd(room, after); // B-014
  return kept(after, `${b.plinth ? 'The plinth' : 'The shelf'} is put away. Decorate brings another one.`);
}

/** Refused: the wall would end where something stands on the floor (B-014). */
const atTheEnd = (room: Furnished, after: Furnished) => refused(room, `${wallHolds(after)} stands on the floor at the end of the wall. Move that first.`);

/** The highest anything reaches on the wall: a shelf dragged up stops a little below it, or at 130. */
function roof(room: Furnished): number {
  return Math.min(56, ...room.wall.bookcases.map((c) => 56 + shapeOf(c).up), ...room.wall.shelves.map((b) => b.y - 204), ...room.hangings.filter((h) => !h.on).map((h) => h.top - 12));
}

/**
 * The shelf let go at x, y (a plinth keeps its height on the floor), kept within the wall. Where it would cover
 * something it goes back.
 */
export function moveShelf(room: Furnished, { id, x: wantX, y: wantY }: { id: string; x: number; y: number }): Built {
  const b = shelfIn(room, id);
  const x = Math.max(10, Math.min(roomWidth(room) - b.w - 10, wantX));
  const y = b.plinth ? b.y : Math.max(Math.min(130, roof(room) + 74), Math.min(700, wantY));
  const after = withShelves(room, room.wall.shelves.map((s) => (s.id === id ? { ...s, x, y } : s)));
  const h = bumps(after, id);
  if (h) return refused(room, `There the shelf would cover ${h}, so it went back.`);
  if (wallHolds(after)) return atTheEnd(room, after); // B-014
  return kept(after, 'Moved.');
}

/** One measure of a shelf changed as far as it goes; what it would run into stops it. */
function shelfMeasure(room: Furnished, { id, now, want, set }: { id: string; now: number; want: number; set: (b: WallShelf, v: number) => WallShelf }): Built {
  const r = reach({ now, want, step: 1 }, (v): Made<Furnished> => {
    const after = withShelves(room, room.wall.shelves.map((b) => (b.id === id ? set(b, v) : b)));
    const h = bumps(after, id) || wallHolds(after); // B-014: nor the floor's end in under what stands there
    return h ? { why: h[0]!.toUpperCase() + h.slice(1) } : { o: after };
  });
  if (!r) return refused(room, '');
  return r.o ? kept(r.o, tell(r.why)) : refused(room, tell(r.why));
}

/** How high the shelf is above the floor. */
export function shelfHeight(room: Furnished, { id, want }: { id: string; want: number }): Built {
  return shelfMeasure(room, { id, now: FLOOR - shelfIn(room, id).y, want, set: (b, v) => ({ ...b, y: FLOOR - v }) });
}

/** How long the shelf is: never shorter than what stands on it, nor past the end of the wall. */
export function shelfLength(room: Furnished, { id, want }: { id: string; want: number }): Built {
  const b = shelfIn(room, id);
  const L = layoutFor(room);
  const end = rowOn(L, room.state.spots, L.board(id)!).reduce((m, q) => Math.max(m, q.x + q.w), 0);
  const v = Math.max(Math.ceil(end), Math.min(roomWidth(room) - b.x - 10, want));
  return shelfMeasure(room, { id, now: b.w, want: v, set: (s, w) => ({ ...s, w }) });
}

/** How thick the shelf's board is. */
export function shelfThickness(room: Furnished, { id, want }: { id: string; want: number }): Built {
  return shelfMeasure(room, { id, now: shelfIn(room, id).thickness ?? 22, want, set: (s, thickness) => ({ ...s, thickness }) });
}
