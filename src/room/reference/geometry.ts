// Tests only (package P4c): where everything is on a wall, worked out again here from the plain numbers of the
// approved rooms, without the room rules' own code, so the promise checks (promises.ts) do not trust what they check.
// Like the prototype's check.mjs, which measures the wall "from the plain numbers, not with the rules the app uses".
import type { Bookcase, ShelfRow } from '../bookcase';
import type { Spot, Thing } from '../things';
import type { Wall } from '../wall';

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** True when two boxes overlap by more than a pixel each way: touching is fine. */
export const meet = (a: Rect, b: Rect) => a.x < b.x + b.w - 1 && a.x + a.w > b.x + 1 && a.y < b.y + b.h - 1 && a.y + a.h > b.y + 1;

export const CEIL = -480;
export const ROOM_FLOOR = 838;
const CASE_FLOOR = 812;
const SIDE = 60;
const CRATE = { x: 1985, y: 738, w: 200, h: 100 };

/** The approved rooms' built-in parts, before the owner moves them along (`bay`). */
const BUILT = {
  lib: { shelves: [{ id: 'sill', x: 830, y: 440, w: 240 }, { id: 'chest', x: 860, y: 702, w: 240 }], solid: [[830, 440, 240, 24], [860, 702, 240, 136]], hole: [832, 86, 236, 354], feetEnd: 1082, poster: [835, 90, 230, 350] },
  crypt: { shelves: [{ id: 'tomb', x: 826, y: 690, w: 388 }], solid: [[820, 690, 400, 148]], hole: [866, 138, 308, 308], feetEnd: 1202, poster: [870, 142, 300, 300] },
} as const;

const box = ([x, y, w, h]: readonly number[]): Rect => ({ x: x!, y: y!, w: w!, h: h! });

/** A row of a bookcase as it stands: the top of its board (`y`), the top of its space, and how far it is cut back. */
export interface Row {
  id: string;
  y: number;
  top: number;
  height: number;
  thickness: number;
  left: number;
  right: number;
}

/** A coffin's half width at height y, between its top and the floor: 62 % at the top, all of it at the shoulder, 66 % at the foot. */
export function coffinHalf(w: number, top: number, y: number): number {
  const t = (y - top) / (CASE_FLOOR - top);
  return (w / 2) * (t < 0.27 ? 0.62 + (0.38 * t) / 0.27 : 1 - (0.34 * (t - 0.27)) / 0.73);
}

/** A bookcase's inside width and its rows from the top, laid from the floor up. */
export function rowsOf(c: Bookcase): { w: number; rows: Row[] } {
  const w = c.width ?? 700;
  const given: readonly ShelfRow[] = c.rows ?? [1, 2, 3, 4].map((n) => ({ id: `s${n}`, height: 152, thickness: 14 }));
  const rows: Row[] = [];
  let y = CASE_FLOOR;
  for (const r of [...given].reverse()) {
    y -= r.thickness;
    rows.unshift({ id: r.id, y, top: y - r.height, height: r.height, thickness: r.thickness, left: r.left ?? 0, right: r.right ?? 0 });
    y -= r.height;
  }
  if (c.shape === 'coffin') for (const r of rows) r.left = r.right = Math.ceil(w / 2 - Math.min(coffinHalf(w, rows[0]!.top, r.y), coffinHalf(w, rows[0]!.top, r.y + r.thickness)));
  return { w, rows };
}

/** The six corners of a coffin, clockwise from the top left. */
export function coffinOutline(c: Bookcase): Array<[number, number]> {
  const { w, rows } = rowsOf(c);
  const top = rows[0]!.top;
  const mid = c.x + SIDE + w / 2;
  const half = w / 2;
  const shoulder = top + 0.27 * (CASE_FLOOR - top);
  return [[mid - 0.62 * half, top], [mid + 0.62 * half, top], [mid + half, shoulder], [mid + 0.66 * half, CASE_FLOOR], [mid - 0.66 * half, CASE_FLOOR], [mid - half, shoulder]];
}

/** True when the point is inside the convex outline, or within 1.5 of its edge (as the prototype measures). */
export function insideOutline(l: ReadonlyArray<readonly [number, number]>, [x, y]: readonly [number, number]): boolean {
  let side = 0;
  for (let i = 0; i < l.length; i++) {
    const [ax, ay] = l[i]!;
    const [bx, by] = l[(i + 1) % l.length]!;
    const k = ((bx - ax) * (y - ay) - (by - ay) * (x - ax)) / Math.hypot(bx - ax, by - ay);
    if (Math.abs(k) < 1.5) continue;
    if (side && Math.sign(k) !== side) return false;
    side = Math.sign(k);
  }
  return true;
}

/** True when the box sticks out of the coffin's outline. */
export function outOfCoffin(c: Bookcase, r: Rect): boolean {
  const l = coffinOutline(c);
  const corners: Array<[number, number]> = [[r.x, r.y], [r.x + r.w, r.y], [r.x, r.y + r.h], [r.x + r.w, r.y + r.h]];
  return !corners.every((p) => insideOutline(l, p));
}

/** Where things stand: a row of a bookcase, a built-in shelf, the floor, or a wall shelf. */
export interface Stand {
  id: string;
  x: number;
  y: number;
  w: number;
  bookcase?: Bookcase;
}

/** How long the wall is: up to the end of the last thing on it. */
export function wallLength(wall: Wall): number {
  const { bay, box: crate } = wall.built;
  return Math.max(
    wall.bookcases.length ? 0 : 1200,
    BUILT[wall.room].feetEnd + bay + 40,
    CRATE.x + crate + CRATE.w + 40,
    ...wall.bookcases.map((c) => c.x + rowsOf(c).w + 2 * SIDE + 300),
    ...wall.shelves.map((b) => b.x + b.w + 30),
  );
}

/** Everything that things stand on, by id. */
export function standsOf(wall: Wall): Map<string, Stand> {
  const m = new Map<string, Stand>();
  for (const c of wall.bookcases) {
    const { w, rows } = rowsOf(c);
    for (const r of rows) m.set(`${c.id}:${r.id}`, { id: `${c.id}:${r.id}`, x: c.x + SIDE + r.left, y: r.y, w: w - r.left - r.right, bookcase: c });
  }
  for (const s of BUILT[wall.room].shelves) m.set(s.id, { id: s.id, x: s.x + wall.built.bay, y: s.y, w: s.w });
  m.set('floor', { id: 'floor', x: 20, y: ROOM_FLOOR, w: wallLength(wall) - 40 });
  for (const b of wall.shelves) m.set(b.id, { id: b.id, x: b.x, y: b.y, w: b.w });
  return m;
}

/** The wood of a bookcase that nothing in it may go into: its top, its two sides, the boards of its rows, its dividers. */
export function woodOf(c: Bookcase): Rect[] {
  const { w, rows } = rowsOf(c);
  const top = rows[0]!.top;
  const W = w + 2 * SIDE;
  const inner = c.x + SIDE;
  const board = (id: string) => rows.find((r) => r.id === id);
  return [
    { x: c.x, y: top - 88, w: W, h: 88 },
    { x: c.x, y: top - 88, w: SIDE, h: CASE_FLOOR - top + 88 },
    { x: inner + w, y: top - 88, w: SIDE, h: CASE_FLOOR - top + 88 },
    ...rows.map((r) => ({ x: inner + r.left, y: r.y, w: w - r.left - r.right, h: r.thickness })),
    ...(c.dividers ?? []).flatMap((d) => {
      const [a, b] = [board(d.from), board(d.to)];
      if (!a || !b) return [];
      const y = d.height == null ? a.top : a.y - Math.min(d.height, a.height);
      return [{ x: inner + d.x, y, w: d.thickness, h: b.y - y }];
    }),
  ];
}

/** What stands solid on the wall, each with a name: bookcases, the built-in parts, the window, the unpacking box, shelves. */
export function fixedOf(wall: Wall): Array<Rect & { name: string }> {
  const r = BUILT[wall.room];
  const bay = wall.built.bay;
  const moved = (q: readonly number[], name: string) => ({ ...box(q), x: q[0]! + bay, name });
  return [
    ...wall.bookcases.map((c) => {
      const { w, rows } = rowsOf(c);
      return { name: `bookcase ${c.id}`, x: c.x, y: rows[0]!.top - 88, w: w + 2 * SIDE, h: 848 - rows[0]!.top + 88 };
    }),
    ...r.solid.map((q) => moved(q, 'the built-in part')),
    moved(r.hole, 'the window'),
    { name: 'the unpacking box', x: CRATE.x + wall.built.box, y: CRATE.y - 50, w: CRATE.w, h: 150 },
    ...wall.shelves.map((b) => ({ name: `shelf ${b.id}`, x: b.x - 8, y: b.y, w: b.w + 16, h: b.plinth ? ROOM_FLOOR - b.y : (b.thickness ?? 22) })),
  ];
}

/** Where a poster may not be: over the window, as the prototype's check.mjs has it. */
export const windowForPosters = (wall: Wall): Rect => ({ ...box(BUILT[wall.room].poster), x: BUILT[wall.room].poster[0] + wall.built.bay });

/** How much of a sitting figure is below the edge it sits on; the floor has no edge. */
const hanging = (t: Thing, s: Pick<Spot, 'pose'> & { on?: string }) => (s.pose === 'stand' && s.on !== 'floor' ? t.h * (t.sit ?? 0) : 0);

/** Width and height a thing takes, as it stands: upright, cover out, lying, leaning, or a figure's pose. */
export function measure(t: Thing, s: Pick<Spot, 'pose' | 'angle' | 'view'> & { on?: string }): [number, number] {
  if (t.views) {
    const v = t.views[s.view ?? 0] ?? t.views[0]!;
    return [v.w * (t.scale ?? 1), v.h * (t.scale ?? 1)];
  }
  if (s.pose === 'flat') return [t.h, t.w];
  const w = s.pose === 'face' ? (t.cd ? t.h : Math.round(t.h * 0.68)) : t.w;
  if (!s.angle) return [w, t.h - hanging(t, s)];
  const a = (Math.abs(s.angle) * Math.PI) / 180;
  return [w * Math.cos(a) + t.h * Math.sin(a), t.h * Math.cos(a) + w * Math.sin(a)];
}

/** Can something stand on it: a book lying flat, or a Pop in its box. */
export const holdsUp = (t: Thing, s: Pick<Spot, 'pose' | 'view'>) => s.pose === 'flat' || (t.shape === 'pop' && !!(t.views?.[s.view ?? 0] ?? t.views?.[0])?.box);
