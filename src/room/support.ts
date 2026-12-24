// What stands on what (package P4b, carried over from the prototype's `surf`, `rect`, `root`, `ext`, `row`, `gaps`,
// `tower`, `br`, `posts`, `legs`, `stable`, `leans` and `settle`). Questions about one room's spots, never changes:
// placing is in place.ts. The numbers are the prototype's, so the rooms behave exactly as approved.
import type { Board } from './bookcase';
import { carries, posed, sizeOf, type Box, type Spot, type Spots, type Thing } from './things';
import { boardsOfWall, obstaclesOfWall, type Obstacle, type Wall } from './wall';

/**
 * A room's fixed parts, worked out once per wall: its boards, what stands solid on the wall (bookcases, shelves, the
 * built-in sill, chest or tomb, the unpacking box), the posters, and how to look up a thing.
 */
export interface Layout {
  boards: readonly Board[];
  board: (id: string) => Board | undefined;
  thing: (id: string) => Thing;
  obstacles: readonly Obstacle[];
  /** Posters on the wall: things on the floor and on wall shelves may stand in front of them (decision 86). */
  posters: readonly Obstacle[];
}

/** The same room with one thing looking different (its size changed). */
export function withThing(L: Layout, t: Thing): Layout {
  return { ...L, thing: (k) => (k === t.id ? t : L.thing(k)) };
}

export function layoutOf(wall: Wall, thing: (id: string) => Thing, posters: readonly Obstacle[] = []): Layout {
  const boards = boardsOfWall(wall);
  const byId = new Map(boards.map((b) => [b.id, b]));
  return { boards, board: (id) => byId.get(id), thing, obstacles: obstaclesOfWall(wall), posters };
}

/** How close (in height) the books under something lying across must be to count as its legs. */
const LEVEL = 4;
/** Piles are at most this high, as a guard against a loop in damaged data. */
const MAX_PILE = 40;

/** What a thing stands on: a board, or the top of another thing. */
export type Surface = Board | (Box & { id: string; on: true });
const isOnThing = (s: Surface): s is Box & { id: string; on: true } => 'on' in s;

const index = new WeakMap<Spots, Record<string, string[]>>();

/** What stands directly on a board or thing, in the order the spots were made. */
export function onTop(spots: Spots, id: string): readonly string[] {
  let m = index.get(spots);
  if (!m) {
    m = {};
    for (const k of Object.keys(spots)) (m[spots[k]!.on] ??= []).push(k);
    index.set(spots, m);
  }
  return m[id] ?? [];
}

export function sizeIn(L: Layout, spots: Spots, id: string): [number, number] {
  return sizeOf(L.thing(id), spots[id]!);
}

export function surfaceOf(L: Layout, spots: Spots, on: string): Surface {
  const board = L.board(on);
  if (board) return board;
  const r = rectOf(L, spots, on);
  return { id: on, x: r.x, y: r.y, w: r.w, h: r.h, on: true };
}

/** Where a thing is on the wall. */
export function rectOf(L: Layout, spots: Spots, id: string): Box {
  const spot = spots[id]!;
  const b = surfaceOf(L, spots, spot.on);
  const [w, h] = sizeOf(L.thing(id), spot);
  return { x: b.x + spot.x, y: b.y - h, w, h };
}

/** The board a pile stands on, and how high the pile is up to `on`. */
export function rootOf(L: Layout, spots: Spots, on: string): [string, number] {
  let s = on;
  let h = 0;
  for (let n = 0; spots[s] && n < 30; n++) {
    h += sizeIn(L, spots, s)[1];
    s = spots[s]!.on;
  }
  return [s, h];
}

/** The board under a thing, however high its pile. */
export const boardUnder = (L: Layout, spots: Spots, id: string) => L.board(rootOf(L, spots, spots[id]!.on)[0])!;

/** How far a thing and everything on it reach, left and right of its own left side, and how high it is. */
export function pileExtent(L: Layout, spots: Spots, { id, how }: { id: string; how: Spot }): Extent {
  const [w, h] = sizeOf(L.thing(id), how);
  return carries(L.thing(id), how) ? withTop(L, spots, { id, own: { l: 0, r: w, h }, deep: 0 }) : { l: 0, r: w, h };
}

interface Extent {
  l: number;
  r: number;
  h: number;
}

/** A thing's own extent, widened by all that stands on it: several may stand side by side on one lying book (B-048). */
function withTop(L: Layout, spots: Spots, { id, own, deep }: { id: string; own: Extent; deep: number }): Extent {
  const out = { ...own };
  if (deep > MAX_PILE) return out;
  for (const k of onTop(spots, id)) {
    const [w, h] = sizeIn(L, spots, k);
    const e = withTop(L, spots, { id: k, own: { l: 0, r: w, h }, deep: deep + 1 });
    out.l = Math.min(out.l, spots[k]!.x + e.l);
    out.r = Math.max(out.r, spots[k]!.x + e.r);
    out.h = Math.max(out.h, own.h + e.h);
  }
  return out;
}

/** What stands on a board, as stretches from the left end, in order. */
export function rowOn(L: Layout, spots: Spots, board: Board): Array<{ k: string; x: number; w: number }> {
  return onTop(spots, board.id)
    .map((k) => {
      const e = pileExtent(L, spots, { id: k, how: spots[k]! });
      return { k, x: spots[k]!.x + e.l, w: e.r - e.l };
    })
    .sort((a, b) => a.x - b.x);
}

/** The free stretches of a board, from its left end. */
export function gapsOn(L: Layout, spots: Spots, board: Board): Array<[number, number]> {
  const taken = [...rowOn(L, spots, board), ...(board.blocked ?? []).map(([a, b]) => ({ x: a, w: b - a }))].sort((a, b) => a.x - b.x);
  const gaps: Array<[number, number]> = [];
  let end = 0;
  for (const r of taken) {
    if (r.x - end > 1) gaps.push([end, r.x]);
    end = Math.max(end, r.x + r.w);
  }
  if (board.w - end > 1) gaps.push([end, board.w]);
  return gaps;
}

/** How many more standard books fit on a board. */
export const roomFor = (L: Layout, spots: Spots, board: Board) => gapsOn(L, spots, board).reduce((t, [a, b]) => t + Math.floor((b - a + 0.01) / 29), 0);

/** True when it lies across the tops of standing books rather than on something that carries. */
export function isBridge(L: Layout, spots: Spots, id: string): boolean {
  const under = spots[spots[id]!.on];
  return !!under && !carries(L.thing(spots[id]!.on), under);
}

/**
 * A thing and everything that stands or lies on it, and on those: several may stand side by side on one lying book
 * (B-034, B-048; the prototype follows the first only). Things lying across books are left out.
 */
export function loadOf(L: Layout, spots: Spots, id: string): string[] {
  const out = [id];
  for (let i = 0; i < out.length && out.length < MAX_PILE; i++) out.push(...onTop(spots, out[i]!).filter((k) => !isBridge(L, spots, k)));
  return out;
}

const bridgeCache = new WeakMap<Spots, string[]>();
/** Every thing lying across the tops of books. */
export function bridges(L: Layout, spots: Spots): string[] {
  let a = bridgeCache.get(spots);
  if (!a) {
    a = Object.keys(spots).filter((k) => isBridge(L, spots, k));
    bridgeCache.set(spots, a);
  }
  return a;
}

export interface Post {
  k: string;
  x: number;
  w: number;
  h: number;
}

/** The straight standing books on a board under the stretch x to x + w, tallest first, then nearest. */
export function postsUnder(L: Layout, spots: Spots, { on, x, w }: { on: string; x: number; w: number }): Post[] {
  const mid = x + w / 2;
  return onTop(spots, on)
    .filter((k) => spots[k]!.pose === 'stand' && !spots[k]!.angle && L.thing(k).shape === 'book')
    .map((k) => ({ k, x: spots[k]!.x, w: L.thing(k).w, h: L.thing(k).h }))
    .filter((q) => Math.min(q.x + q.w, x + w) - Math.max(q.x, x) > 2)
    .sort((a, b) => b.h - a.h || Math.abs(a.x + a.w / 2 - mid) - Math.abs(b.x + b.w / 2 - mid) || (a.k < b.k ? -1 : 1));
}

/** The books a thing lying across stands on: the tallest under it, and those nearly as tall. */
export function legsOf(L: Layout, spots: Spots, id: string): Post[] {
  const m = spots[spots[id]!.on]!;
  const l = postsUnder(L, spots, { on: m.on, x: m.x + spots[id]!.x, w: sizeIn(L, spots, id)[0] });
  return l.filter((q) => q.h >= l[0]!.h - LEVEL);
}

/** What lies across the tops of books and stands on this one. */
export const restingOn = (L: Layout, spots: Spots, id: string) => bridges(L, spots).filter((k) => legsOf(L, spots, k).some((q) => q.k === id));

/** True when a thing stays where it is: each piece of its pile, with all on it, balances on the one under it. */
export function isStable(L: Layout, spots: Spots, id: string): boolean {
  let b = id;
  while (spots[spots[b]!.on] && !isBridge(L, spots, b)) b = spots[b]!.on;
  if (isBridge(L, spots, b) && !bridgeBalances(L, spots, b)) return false;
  return loadOf(L, spots, b).slice(1).every((k) => balances(L, spots, k));
}

/** True when a thing on another, with all on it, has its weight over what holds it up. */
function balances(L: Layout, spots: Spots, k: string): boolean {
  const [r, under] = [rectOf(L, spots, k), rectOf(L, spots, spots[k]!.on)];
  const lo = Math.max(r.x, under.x);
  const hi = Math.min(r.x + r.w, under.x + under.w);
  return hi > lo && steady(L, spots, { id: k, lo, hi });
}

type Weighed = Box & { m: number };

/** A thing and what lies on it, with how much each weighs: a decoration less than a book. */
const weighed = (L: Layout, spots: Spots, id: string): Weighed[] =>
  loadOf(L, spots, id).map((k) => ({ ...rectOf(L, spots, k), m: L.thing(k).shape === 'decoration' ? 0.4 : 1 }));

/**
 * True when a thing with all on it has its weight well between lo and hi, and keeps it there when things are taken off
 * it: a pile from the top down (B-049), and any of those side by side (B-048).
 */
function steady(L: Layout, spots: Spots, { id, lo, hi }: { id: string; lo: number; hi: number }): boolean {
  const pieces = weighed(L, spots, id);
  const sideBySide = loadOf(L, spots, id).some((k) => onTop(spots, k).length > 1);
  if (sideBySide) return centreBetween(pieces, lo, hi) && steadyWithoutAny(pieces, lo, hi);
  return pieces.every((_, i) => centreBetween(pieces.slice(0, i + 1), lo, hi));
}

/**
 * With things side by side on it: steady also when any of them is taken away, so that two never only hold each other in
 * balance (B-048). The worst that can be left are the pieces that pull to one side, without those that pull back.
 */
function steadyWithoutAny([own, ...rest]: readonly Weighed[], lo: number, hi: number): boolean {
  const e = Math.min(10, (hi - lo) * 0.15);
  const pull = (q: Weighed, side: 1 | -1) => side * q.w * q.h * q.m * (q.x + q.w / 2 - (side > 0 ? hi - e : lo + e));
  return ([1, -1] as const).every((side) => rest.reduce((sum, q) => sum + Math.max(0, pull(q, side)), pull(own!, side)) <= 0);
}

/** True when the weighted middle of the pieces lies well between lo and hi. */
function centreBetween(pieces: readonly Weighed[], lo: number, hi: number): boolean {
  let mass = 0;
  let c = 0;
  for (const q of pieces) {
    const g = q.w * q.h * q.m;
    mass += g;
    c += g * (q.x + q.w / 2);
  }
  c /= mass;
  const e = Math.min(10, (hi - lo) * 0.15);
  return c >= lo + e && c <= hi - e;
}

/** Something lying across books balances when it rests on enough of their tops and its middle is over them. */
function bridgeBalances(L: Layout, spots: Spots, b: string): boolean {
  const r = rectOf(L, spots, b);
  const legs = legsOf(L, spots, b);
  const boardX = L.board(spots[spots[b]!.on]!.on)!.x;
  if (!legs.length || L.thing(spots[b]!.on).h < legs[0]!.h - 1.01) return false;
  const lo = Math.max(r.x, boardX + Math.min(...legs.map((q) => q.x)));
  const hi = Math.min(r.x + r.w, boardX + Math.max(...legs.map((q) => q.x + q.w)));
  return hi - lo >= r.w * 0.45 && steady(L, spots, { id: b, lo, hi });
}

/** A leaning book needs something close enough, and tall enough, on the side it leans to. */
export function leansOn(L: Layout, spots: Spots, id: string): boolean {
  const p = spots[id]!;
  const b = surfaceOf(L, spots, p.on);
  if (isOnThing(b)) return false;
  const right = (p.angle ?? 0) > 0;
  const row = rowOn(L, spots, b);
  const j = row.findIndex((r) => r.k === id);
  const [x, e] = [row[j]!.x, row[j]!.x + row[j]!.w];
  const tall = L.thing(id).h * 0.78;
  /** How far something is from the leaning side, from its left end x0 and its width. */
  const gapTo = (x0: number, w: number) => (right ? x0 - e : x - x0 - w);
  const divider = (b.dividers ?? []).find((o) => gapTo(o.x, o.w) > -0.6 && gapTo(o.x, o.w) <= 6);
  if (divider) return divider.h >= tall;
  const q = row[j + (right ? 1 : -1)];
  if (q && gapTo(q.x, q.w) <= 6) return canLeanOn(L.thing(q.k), spots[q.k]!, p) && pileExtent(L, spots, { id: q.k, how: spots[q.k]! }).h >= tall;
  return leansOnSide(b, right, [x, e]);
}

/** The side of a bookcase holds a leaning book that touches it, unless the row is cut back there. */
function leansOnSide(b: Board, right: boolean, [x, e]: readonly [number, number]): boolean {
  if (!b.bookcase) return false;
  return right ? !b.openRight && b.w - e <= 6 : !b.openLeft && x <= 6;
}

/** A neighbour can be leaned on unless it is a decoration, a loose figure, or itself leaning the same way. */
function canLeanOn(neighbour: Thing, o: Spot, p: Spot): boolean {
  if (neighbour.shape === 'decoration') return false;
  if (neighbour.views && !carries(neighbour, o)) return false;
  return !(o.pose !== 'flat' && o.angle && o.angle * (p.angle ?? 0) > 0);
}

/** Books that lean on nothing any more stand straight, keeping their foot where it was. Returns who changed. */
export function settle(L: Layout, spots: Spots): [Spots, string[]] {
  let next = spots;
  const changed: string[] = [];
  for (let n = 0; n < MAX_PILE; n++) {
    const k = Object.keys(next).find((q) => next[q]!.angle && next[q]!.pose !== 'flat' && !leansOn(L, next, q));
    if (!k) break;
    const o = next[k]!;
    const i = L.thing(k);
    const straight = posed({ ...o, angle: 0 });
    next = { ...next, [k]: { ...straight, on: o.on, x: o.x + ((o.angle ?? 0) < 0 ? sizeOf(i, o)[0] - sizeOf(i, straight)[0] : 0) } };
    changed.push(k);
  }
  return [next, changed];
}
