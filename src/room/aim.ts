// Where a thing carried by the pointer would land (package P6 stage 2, spec M9 and M10), carried over from the
// prototype's `begin`, `spots` and `track` in logic.js. Pure: given the room and where the carried thing's top left
// corner is, it says where it would land (falling onto the surface under it, as `drop` puts it), that it would go into
// the unpacking box, or why it cannot land. The numbers are the prototype's, so a drag lands where the owner approved.
import { freeOnTop, Placer, type How } from './place';
import { onTop, postsUnder, rectOf, rootOf, settle, surfaceOf, type Layout } from './support';
import { carries, posed, sizeOf, type Box, type Spot, type Spots } from './things';
import { CRATE, type Wall } from './wall';

/** A thing picked up: how it stands, the room without it (and its pile), and the pile it carries along. */
export interface Carried {
  id: string;
  how: How;
  rest: Spots;
  up: Readonly<Record<string, Spot>>;
}

/** Picks a thing up, with what lies on it; refused (with the prototype's sentence) when something lying across would fall. */
export function pickUp(L: Layout, spots: Spots, id: string): Carried | { say: string } {
  const placer = new Placer(L);
  const taken = placer.take(spots, [id]);
  if (!taken.spots) return { say: taken.say! }; // take always says why it refused
  return { id, how: posed(spots[id]!), rest: taken.spots, up: placer.up };
}

/** Where a drag would end: landed (with the room as it would stand, for the outline), in the box, or nowhere, and why. */
export type Aim = { kind: 'land'; on: string; x: number; spots: Spots } | { kind: 'box' } | { kind: 'none'; why: string };

/** The unpacking box on this wall. */
export const crateOf = (wall: Wall): Box => ({ ...CRATE, x: CRATE.x + wall.built.box });

/** How far beside a surface the middle of a carried thing may be and still land on it (the prototype's 14). */
const SIDE = 14;
/** How far below a surface the carried thing's foot may be and still land on it. */
const BELOW = 50;
/** A surface counts as close when it is this near in height; the three closest are tried. */
const CLOSE = 100;
const TRIED = 3;
/** A surface above the foot is a little further than one as far below it (things fall rather than climb). */
const ABOVE = 14;
/** Landing further than this beyond half its width from where it was let go is too far: it goes back. */
const FAR = 130;
/** The foot must be this far into the unpacking box to go into it. */
const INTO_BOX = 20;

/** `shared`: something stands on it already, with room left beside it (B-048). */
type Target = Box & { id: string; sx?: number; shared?: boolean };

/**
 * What a carried thing could land on (the prototype's `spots`): every board it is low enough for, the tops of things
 * that carry and have room left (the prototype: with nothing on them yet), and, for anything but a standing book, the tops of the standing books under x.
 */
function targets(L: Layout, c: Carried, x: number): Target[] {
  const [w, h] = sizeOf(L.thing(c.id), c.how);
  const all: Target[] = L.boards.filter((b) => h <= b.c).map((b) => ({ id: b.id, x: b.x, y: b.y, w: b.w, h: 0 }));
  all.push(...pileTops(L, c, [w, h]));
  if (c.how.pose !== 'flat' && L.thing(c.id).shape === 'book') return all;
  return [...all, ...bookTops(L, c, { x, w, h })];
}

/** The tops of things that carry and have room left, when the carried thing fits under the shelf above. */
function pileTops(L: Layout, c: Carried, [w, h]: readonly [number, number]): Target[] {
  const out: Target[] = [];
  for (const k of Object.keys(c.rest)) {
    if (!carries(L.thing(k), c.rest[k]!)) continue;
    const shared = onTop(c.rest, k).length > 0;
    if (shared && !roomBeside(L, c, { on: k, w })) continue;
    const [root, used] = rootOf(L, c.rest, k);
    const b = L.board(root);
    if (b && used + h <= b.c) out.push({ ...(surfaceOf(L, c.rest, k) as Target), shared });
  }
  return out;
}

/** Room for a thing `w` wide beside what stands on this one; lying flat it may stick out a little (place.ts has the last word). */
function roomBeside(L: Layout, c: Carried, { on, w }: { on: string; w: number }): boolean {
  const over = c.how.pose === 'flat' ? w * 0.22 : 0;
  const wide = sizeOf(L.thing(on), c.rest[on]!)[0];
  return freeOnTop(L, c.rest, { on, lo: -over, hi: wide + over }).some(([a, z]) => z - a >= w - 0.01);
}

/** Across the tops of the standing books under x, on every board but one at y 0 (as the prototype skips it). */
function bookTops(L: Layout, c: Carried, { x, w, h }: { x: number; w: number; h: number }): Target[] {
  const out: Target[] = [];
  for (const b of L.boards) {
    if (!b.y) continue;
    const m = postsUnder(L, c.rest, { on: b.id, x: x - b.x, w })[0];
    if (!m || m.h + h > b.c) continue;
    const f = surfaceOf(L, c.rest, m.k) as Target;
    out.push({ ...f, sx: f.x, x, w });
  }
  return out;
}

/**
 * Where the carried thing lands when let go with its top left corner at x, y (room units): the closest surfaces under
 * its foot are tried, nearest first, and a landing far from where it was let go does not count. Over the unpacking
 * box it goes into the box. `why` is 'air' (nothing under it), 'far', 'tall', 'wide', '' or the name of what it would cover.
 */
export function aimAt(L: Layout, c: Carried, { x, y, crate }: { x: number; y: number; crate: Box }): Aim {
  const [w, h] = sizeOf(L.thing(c.id), c.how);
  const [mid, foot] = [x + w / 2, y + h];
  if (mid > crate.x && mid < crate.x + crate.w && foot > crate.y + INTO_BOX) return { kind: 'box' };
  const near = targets(L, c, x)
    .filter((b) => mid > b.x - SIDE && mid < b.x + b.w + SIDE && foot < b.y + BELOW)
    .map((b) => ({ b, k: Math.abs(b.y - foot) + (b.y < foot ? ABOVE : 0) }))
    .sort((p, q) => p.k - q.k);
  const placer = new Placer(L);
  placer.why = near.length ? '' : 'air';
  for (const { b } of tried(near)) {
    const at = x - (b.sx ?? b.x);
    const r = placer.putAll(c.rest, { ids: [c.id], how: () => c.how, on: b.id, x: at, up: c.up });
    if (!r.done.length) continue;
    const landed = rectOf(L, r.spots, c.id);
    if (Math.abs(landed.x + landed.w / 2 - mid) > w / 2 + FAR) {
      placer.why = 'far';
      continue;
    }
    return { kind: 'land', on: b.id, x: at, spots: settle(L, r.spots)[0] };
  }
  return { kind: 'none', why: placer.why };
}

/** Those tried, nearest first: the three closest as the prototype does, and any with something on it already besides. */
function tried(near: ReadonlyArray<{ b: Target; k: number }>): ReadonlyArray<{ b: Target; k: number }> {
  const empty = near.filter((t) => !t.b.shared);
  const close = empty.filter((t) => t.k < CLOSE).slice(0, TRIED);
  const chosen = new Set(close.length ? close : empty.slice(0, 1));
  return near.filter((t) => chosen.has(t) || (t.b.shared && t.k < CLOSE));
}

/** The boxes the outline shows: these carried things, where they would land. */
export function outlineOf(L: Layout, ids: readonly string[], spots: Spots): Box[] {
  return ids.filter((k) => spots[k]).map((k) => rectOf(L, spots, k));
}
