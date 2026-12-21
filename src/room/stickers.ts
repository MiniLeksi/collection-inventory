// Stickers lie flat on a surface (package P13a, carried over from the prototype's stickers.js): a book, a jar, a Pop
// in its box, a bookcase's frame, a wall shelf, the chest, a poster or the bare wall. On a thing it keeps the side it
// lies on and where on that side its middle is, so it moves, tilts and turns with the thing. It is never bigger than
// its side and never over its edge, whatever size the thing has now.
import { shapeOf } from './bookcase';
import type { Furnished } from './carpentry';
import { hangHit, hangNear, hangSize, isPoster, posterBoxes, specOf, tilted, type Hanging, type StuckOn } from './hangings';
import { layoutOf, rectOf } from './support';
import { faceWidth, viewOf, type Box, type Spot, type Thing } from './things';
import { FLOOR, type Obstacle, type RoomName } from './wall';

/** One flat side something can lie on: its own size (bw, bh) at scale k, mirrored (fl), turned (th), and the smooth part r. */
export interface Side {
  id: string;
  side: string;
  name: string;
  bw: number;
  bh: number;
  k: number;
  fl: 1 | -1;
  th: number;
  /** The smooth part: x, y, width, height, in the side's own measures. */
  r: readonly [number, number, number, number];
}

/** A side where it is in the room: its middle, and how near a sticker let go must be to take hold (boards only). */
export type PlacedSide = Side & { X: number; Y: number; reach: number };

/** The flat part of each decoration that takes a sticker, in its own measures (the prototype's SIDE). */
const DECORATION_SIDES: Record<string, Side['r']> = {
  eyejar: [8, 34, 38, 38],
  headjar: [8, 34, 62, 60],
  brainjar: [8, 34, 56, 40],
  bottle: [8, 42, 24, 24],
  cauldron: [16, 24, 56, 34],
  orb: [10, 9, 42, 42],
  roses: [25, 88, 25, 28],
  lantern: [10, 29, 36, 56],
};

const turned = (x: number, y: number, deg: number): [number, number] => {
  const t = (deg * Math.PI) / 180;
  return [x * Math.cos(t) - y * Math.sin(t), x * Math.sin(t) + y * Math.cos(t)];
};

/** An angle between -180 and 180, in whole degrees. */
export const norm = (a: number) => {
  const r = ((((Math.round(a) + 180) % 360) + 360) % 360) - 180;
  return r === -180 ? 180 : r;
};

/** A book's spine, or its cover when it stands cover out. It turns as the book leans, lies or stands upside down. */
function bookSide(thing: Thing, spot: Pick<Spot, 'pose' | 'angle' | 'flipped'>): Side {
  const out = spot.pose === 'face';
  const bw = out ? faceWidth(thing) : thing.w;
  const th = (spot.pose === 'flat' ? -90 : (spot.angle ?? 0)) + (spot.flipped ? 180 : 0);
  return { id: thing.id, side: out ? 'cover' : 'spine', name: `${thing.name}${out ? ', on the cover' : ', on the spine'}`, bw, bh: thing.h, k: 1, fl: 1, th, r: [0, 0, bw, thing.h] };
}

/** The front of a Pop's box; a loose figure has no flat side. */
function boxSide(thing: Thing, spot: Pick<Spot, 'view'>): Side | null {
  const q = viewOf(thing, spot)!;
  return q.box ? { id: thing.id, side: 'box', name: `${thing.name}, on the box`, bw: q.w, bh: q.h, k: thing.scale ?? 1, fl: 1, th: 0, r: [0, 0, q.w, q.h] } : null;
}

/** The flat part of a decoration (a jar's label, a lantern's glass), mirrored when it is turned round. */
function decorationSide(thing: Thing, spot: Pick<Spot, 'flipped'>): Side | null {
  const r = thing.art ? DECORATION_SIDES[thing.art] : undefined;
  if (!r) return null;
  const k = thing.scale ?? 1;
  return { id: thing.id, side: '', name: thing.name, bw: thing.w / k, bh: thing.h / k, k, fl: spot.flipped ? -1 : 1, th: 0, r };
}

/** The side of a thing, as it stands, that takes a sticker; null when nothing holds on it (a loose figure). */
export function sideOf(thing: Thing, spot: Pick<Spot, 'pose' | 'angle' | 'flipped' | 'view'>): Side | null {
  if (thing.shape === 'book') return bookSide(thing, spot);
  return thing.views ? boxSide(thing, spot) : decorationSide(thing, spot);
}

/** A flat piece of the room at x, y, w, h (in room measures). */
const board = ({ id, side = '', name, x, y, w, h, k = 1, reach = 0 }: { id: string; side?: string; name: string; x: number; y: number; w: number; h: number; k?: number; reach?: number }): PlacedSide => ({
  id,
  side,
  name,
  bw: w / k,
  bh: h / k,
  k,
  fl: 1,
  th: 0,
  r: [0, 0, w / k, h / k],
  X: x + w / 2,
  Y: y + h / 2,
  reach,
});

/** The flat pieces built into each room (before the bay is moved). */
const FLATS: Record<RoomName, Array<{ id: string; side?: string; name: string; x: number; y: number; w: number; h: number }>> = {
  lib: [{ id: 'chest', name: 'Chest', x: 866, y: 730, w: 228, h: 70 }],
  crypt: [
    { id: 'tomb', name: 'Tomb, left side', side: 'l', x: 846, y: 722, w: 104, h: 92 },
    { id: 'tomb', name: 'Tomb, right side', side: 'r', x: 1090, y: 722, w: 104, h: 92 },
  ],
};

/** Every flat piece that is not a thing: posters, wall shelves and plinths, the chest or tomb, a bookcase's frame. */
export function boardsFor(room: Pick<Furnished, 'wall' | 'hangings'>): PlacedSide[] {
  const { wall } = room;
  const bay = wall.built.bay;
  return [
    ...room.hangings.filter(isPoster).map((h) => {
      const z = hangSize(h);
      return board({ id: h.id, name: specOf(h).name, x: h.x, y: h.y, w: z.w, h: z.h, k: h.size });
    }),
    ...wall.shelves.map((b) =>
      b.plinth
        ? board({ id: b.id, name: 'Plinth', x: b.x + 8, y: b.y + 26, w: b.w - 16, h: FLOOR - b.y - 54 })
        : board({ id: b.id, name: 'Wall shelf', x: b.x - 8, y: b.y, w: b.w + 16, h: (b.thickness ?? 22) - 7, reach: 8 }),
    ),
    ...FLATS[wall.room].map((f) => board({ ...f, x: f.x + bay })),
    ...wall.bookcases
      .filter((q) => q.shape !== 'coffin')
      .flatMap((q) => {
        const g = shapeOf(q);
        const u = g.up;
        const y = 154 + u;
        const half = g.W / 2 - 108;
        const frame = [board({ id: q.id, side: 'l', name: q.name, x: q.x + 25, y, w: 24, h: 654 - u, reach: 14 }), board({ id: q.id, side: 'r', name: q.name, x: q.x + g.W - 49, y, w: 24, h: 654 - u, reach: 14 })];
        const tops =
          half > 130 && (q.shape ?? 'wood') === 'wood'
            ? [board({ id: q.id, side: 'tl', name: q.name, x: q.x + 100, y: 118 + u, w: half - 100, h: 22, reach: 8 }), board({ id: q.id, side: 'tr', name: q.name, x: q.x + g.W - half, y: 118 + u, w: half - 100, h: 22, reach: 8 })]
          : [];
        return [...frame, ...tops];
      }),
  ];
}

/** The side a sticker lies on, where it is now; null when that side is gone (or not seen: a book turned round). */
export function hostSide(room: Furnished, on: StuckOn, boards?: readonly PlacedSide[]): PlacedSide | null {
  const spot = room.state.spots[on.id];
  if (!spot) return (boards ?? boardsFor(room)).find((b) => b.id === on.id && b.side === on.side) ?? null;
  const q = sideOf(room.thing(on.id), spot);
  if (!q || q.side !== on.side) return null;
  const r = rectOf(layoutOf(room.wall, room.thing, posterBoxes(room)), room.state.spots, on.id);
  return { ...q, X: r.x + r.w / 2, Y: r.y + r.h / 2, reach: 0 };
}

/** Its size and middle on that side: never bigger than the side and never over its edge. `f` is how much it shrank. */
export function stickFit(h: Hanging, q: Side): { w: number; h: number; f: number; u: number; v: number } {
  const z = hangSize(h);
  const [a, b] = turned(1, 0, h.tilt ?? 0).map(Math.abs) as [number, number];
  const W = q.r[2] * q.k;
  const H = q.r[3] * q.k;
  const bw = z.w * a + z.h * b;
  const bh = z.h * a + z.w * b;
  const f = Math.min(1, W / bw, H / bh);
  const hold = (v: number, half: number, all: number) => Math.max(half, Math.min(all - half, v));
  return { w: z.w * f, h: z.h * f, f, u: hold(h.on!.u * q.k, (bw * f) / 2, W) / q.k, v: hold(h.on!.v * q.k, (bh * f) / 2, H) / q.k };
}

/** Where a sticker on something is in the room: its middle, size and angle; null when its side is gone. */
export function stickPlace(room: Furnished, h: Hanging, boards?: readonly PlacedSide[]): { x: number; y: number; w: number; h: number; ang: number } | null {
  const q = hostSide(room, h.on!, boards);
  if (!q) return null;
  const f = stickFit(h, q);
  const [dx, dy] = turned((q.r[0] + f.u - q.bw / 2) * q.k * q.fl, (q.r[1] + f.v - q.bh / 2) * q.k, q.th);
  return { x: q.X + dx, y: q.Y + dy, w: f.w, h: f.h, ang: q.th + (h.tilt ?? 0) };
}

/** What a sticker let go at (x, y) does: how it lies there and on what, or why it does not hold. */
export type Stuck = { h: Hanging; on: string; f: number } | { no: string };

const THINGS_FIRST = 'It does not hold on that. Try a book, a jar, a Pop in its box or something flat.';

/** Where a sticker is let go: the point in the room, and how it is turned there. */
export interface Letgo {
  x: number;
  y: number;
  ang: number;
}

/** The point in the side's own measures. */
function into(q: PlacedSide, { x, y }: Letgo): [number, number] {
  const [a, b] = turned(x - q.X, y - q.Y, -q.th);
  return [(a * q.fl) / q.k + q.bw / 2, b / q.k + q.bh / 2];
}

/** The sticker on side q at (u, v) of it, made to fit; `wall` when q is a board of the room, not a thing. */
function stick(h: Hanging, { q, at: [u, v], ang, wall }: { q: PlacedSide; at: [number, number]; ang: number; wall: boolean }): Stuck {
  const { on: _, ...free } = h;
  const n: Hanging = { ...tilted(free, norm(q.fl < 0 ? ang : ang - q.th)), on: { id: q.id, side: q.side, u: u - q.r[0], v: v - q.r[1], ...(wall ? { wall: true } : {}) } };
  const f = stickFit(n, q);
  return { h: { ...n, on: { ...n.on!, u: f.u, v: f.v } }, on: q.name, f: f.f };
}

/** Outside the side, or off its smooth part by more than 8. */
const outside = (q: Side, [u, v]: [number, number], by = 0) => u < q.r[0] - by || u > q.r[0] + q.r[2] + by || v < q.r[1] - by || v > q.r[1] + q.r[3] + by;

/** The point is in the box. */
const holds = (r: Box, { x, y }: Letgo) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;

/** Past the edge of the whole side. */
const offSide = (q: Side, [u, v]: [number, number]) => u < 0 || u > q.bw || v < 0 || v > q.bh;

/** On the thing under the point, if there is one: the sticker, why it does not hold, or null for no thing there. */
function onThing(room: Furnished, h: Hanging, p: Letgo): Stuck | null {
  const L = layoutOf(room.wall, room.thing, posterBoxes(room));
  const spots = room.state.spots;
  for (const id of Object.keys(spots)) {
    const r = rectOf(L, spots, id);
    if (!holds(r, p)) continue;
    const q = sideOf(room.thing(id), spots[id]!);
    if (!q) return { no: THINGS_FIRST };
    const me: PlacedSide = { ...q, X: r.x + r.w / 2, Y: r.y + r.h / 2, reach: 0 };
    const at = into(me, p);
    if (offSide(q, at)) continue;
    if (outside(q, at, 8)) return { no: 'It only holds on the smooth part of that.' };
    return stick(h, { q: me, at, ang: p.ang, wall: false });
  }
  return null;
}

/** The board of the room nearest the point, within its reach. */
function nearestBoard(boards: readonly PlacedSide[], { x, y }: Letgo): PlacedSide | null {
  let best: { d: number; q: PlacedSide } | null = null;
  for (const q of boards) {
    const d = Math.max(Math.max(0, Math.abs(x - q.X) - (q.bw * q.k) / 2), Math.max(0, Math.abs(y - q.Y) - (q.bh * q.k) / 2));
    if (d <= q.reach && (!best || d < best.d)) best = { d, q };
  }
  return best && best.q;
}

/** Inside a bookcase, off its frame and off anything in it. */
const inBookcase = (room: Furnished, { x, y }: Letgo) =>
  room.wall.bookcases.some((k) => {
    const g = shapeOf(k);
    return x > k.x + 20 && x < k.x + g.W - 20 && y > 70 + g.up && y < 826;
  });

/** The sticker as it would lie under the point (x, y), turned `ang` in the room. */
export function stickOn(room: Furnished, h: Hanging, { boards, blocks, ...p }: Letgo & { boards: readonly PlacedSide[]; blocks: readonly Obstacle[] }): Stuck {
  const thing = onThing(room, h, p);
  if (thing) return thing;
  const q = nearestBoard(boards, p);
  if (q) return stick(h, { q, at: into(q, p), ang: p.ang, wall: true });
  if (inBookcase(room, p)) return { no: 'There it would hang in the air. It holds on the frame of the bookcase, or on a thing in it.' };
  const { on: _, ...free } = h;
  const z = hangSize(h);
  const loose: Hanging = { ...tilted(free, norm(p.ang)), x: p.x - z.w / 2, y: p.y - z.h / 2 };
  const n = hangNear(room, loose, { reach: 30, step: 6, blocks });
  return n ? { h: n, on: 'the wall', f: 1 } : { no: `There it would touch ${hangHit(room, loose, { blocks })}.` };
}

/** A sticker's middle, size and angle in the room, on something or on the wall. */
export function stickNow(room: Furnished, h: Hanging) {
  if (h.on) return stickPlace(room, h);
  const z = hangSize(h);
  return { x: h.x + z.w / 2, y: h.y + z.h / 2, w: z.w, h: z.h, ang: h.tilt ?? 0 };
}
