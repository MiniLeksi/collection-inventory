// Spider webs and spiders hold on to something (package P13a, carried over from the prototype's webs.js): a web grows
// where wood meets the wall, so one straight edge of it lies along a wall shelf's underside, a bookcase's side, the
// window or the ceiling. A spider hangs by its thread from the underside of something. When the wood moves, they go
// with it; when it is gone, they find the nearest other hold, or come loose and are put away (settleWall).
import { shapeOf } from './bookcase';
import { hangBox, hangSize, isWeb, roomWidth, type Hanging, type WallWithHangings } from './hangings';
import type { Box } from './things';
import { HANG_FLOOR } from './hangings';
import { CEILING, CRATE, depthOf, type RoomName } from './wall';

/** Something to hold on to: along the wall (y, from a to b) or up and down (x, from a to b, on its left or right). */
export interface Edge {
  id: string;
  y?: number;
  x?: number;
  /** An upright edge: the web lies to its left. */
  left?: boolean;
  a: number;
  b: number;
  name: string;
}

type Named = Box & { name: string };

/** What each room has built in: where a web can hold, and what it may not grow over (before the bay is moved). */
const BUILT: Record<RoomName, { edges: Edge[]; webs: Named[] }> = {
  lib: {
    edges: [
      { id: 'sill', y: 470, a: 842, b: 1058, name: 'the window sill' },
      { id: 'win:l', x: 834, left: true, a: 214, b: 440, name: 'the window' },
      { id: 'win:r', x: 1066, left: false, a: 214, b: 440, name: 'the window' },
    ],
    webs: [
      { name: 'the window', x: 834, y: 92, w: 232, h: 378 },
      { name: 'the chest', x: 858, y: 702, w: 244, h: 110 },
    ],
  },
  crypt: {
    edges: [],
    webs: [
      { name: 'the rose window', x: 866, y: 138, w: 308, h: 308 },
      { name: 'the tomb', x: 820, y: 690, w: 400, h: 122 },
    ],
  },
};

/** Every edge a web can hold on to now. */
export function edgesOf(room: WallWithHangings): Edge[] {
  const { wall } = room;
  const bay = wall.built.bay;
  return [
    { id: 'top', y: CEILING, a: 0, b: roomWidth(room), name: 'the ceiling' },
    ...wall.shelves.filter((b) => !b.plinth).map((b) => ({ id: b.id, y: b.y + (b.thickness ?? 22), a: b.x - 8, b: b.x + b.w + 8, name: 'a wall shelf' })),
    ...wall.bookcases
      .filter((c) => c.shape !== 'coffin')
      .flatMap((c) => {
        const g = shapeOf(c);
        const o = { a: 152 + g.up, b: 812, name: c.name };
        return [
          { ...o, id: `${c.id}:l`, x: c.x + 24, left: true },
          { ...o, id: `${c.id}:r`, x: c.x + g.W - 24, left: false },
        ];
      }),
    ...BUILT[wall.room].edges.map((e) => (e.x == null ? { ...e, a: e.a + bay, b: e.b + bay } : { ...e, x: e.x + bay })),
  ];
}

/** What a web may not grow over. */
export function webBlocks(room: WallWithHangings): Named[] {
  const { wall } = room;
  const bay = wall.built.bay;
  const crate = { x: CRATE.x + wall.built.box, y: CRATE.y, w: CRATE.w, h: CRATE.h };
  return [
    ...wall.bookcases.map((q) => {
      const g = shapeOf(q);
      return { name: 'the bookcase', x: q.x + 24, y: 112 + g.up, w: g.W - 48, h: 714 - g.up };
    }),
    ...wall.shelves.map((b) => ({ name: b.plinth ? 'a plinth' : 'a wall shelf', x: b.x - 8, y: b.y, w: b.w + 16, h: depthOf(b) })),
    ...BUILT[wall.room].webs.map((q) => ({ ...q, x: q.x + bay })),
    { name: 'the unpacking box', x: crate.x, y: crate.y - 50, w: crate.w, h: crate.h + 50 },
  ];
}

const crosses = (a: Box, b: Box) => a.x < b.x + b.w - 1 && a.x + a.w > b.x + 1 && a.y < b.y + b.h - 1 && a.y + a.h > b.y + 1;

/** What may be in a web's way: the blocks, and the other hangings on the wall. */
export interface WebWay {
  blocks: readonly Named[];
  list: readonly Hanging[];
}

/** What the web would grow over, by name, or '' when it may hang there. */
export function webHit(room: WallWithHangings, h: Hanging, { blocks, list }: WebWay): string {
  const r = hangBox(h);
  if (r.x < 0 || r.x + r.w > roomWidth(room)) return 'the end of the wall';
  if (r.y < CEILING) return 'the ceiling';
  if (r.y + r.h > HANG_FLOOR) return 'the floor';
  const o = [...blocks, ...list.filter((q) => q.id !== h.id && !q.on).map(hangBox)].find((b) => crosses(r, b));
  return o ? o.name : '';
}

/** Hanging under an edge along the wall: a web's top on it, a spider's thread from it. */
function under(h: Hanging, r: Box, e: Edge): boolean {
  if (Math.abs(r.y - e.y!) >= 1) return false;
  const t = 20 * h.size;
  return h.kind === 'spider' ? r.x + t > e.a && r.x + t < e.b : r.x > e.a - 0.6 && r.x + r.w < e.b + 0.6;
}

/** A web beside an upright edge, turned towards it. */
const beside = (h: Hanging, r: Box, e: Edge) =>
  h.kind === 'web' && !!h.flipped === e.left && Math.abs((e.left ? r.x + r.w : r.x) - e.x!) < 1 && r.y > e.a - 0.6 && r.y + r.h < e.b + 0.6;

/** The edge it holds on to where it is, if any. */
export function holdsOn(h: Hanging, edges: readonly Edge[]): Edge | undefined {
  const r = hangBox(h);
  return edges.find((e) => (e.y != null ? under(h, r, e) : beside(h, r, e)));
}

/** Turned to hold on with its left side (false: its right side); only `true` is kept, as it is saved. */
const facing = ({ flipped: _, ...h }: Hanging, left: boolean): Hanging => (left ? { ...h, flipped: true } : h);

/** Tied to the edge: it remembers how far along, so it goes along when the edge moves. */
export const tied = (h: Hanging, e: Edge): Hanging => ({ ...h, holds: { edge: e.id, along: e.y != null ? h.x - e.a : 0 } });

/** Where to look: how far, and (worked out once, for many looks) the edges and what is in the way. */
export interface Around extends Partial<WebWay> {
  reach: number;
  edges?: readonly Edge[];
  /** Only along the edge it is on: no turning round into a corner (a step with the keys). */
  still?: boolean;
}

/** The part of an edge it can hold on to, from lo to hi (x along the wall, or y up and down); null when none. */
function spanOf(h: Hanging, e: Edge): { lo: number; hi: number; flat: boolean } | null {
  const { w, h: H } = hangSize(h);
  const flat = e.y != null;
  const spider = h.kind === 'spider';
  if (spider && !flat) return null;
  const t = 20 * h.size;
  const lo = flat && spider ? e.a + 4 - t : e.a;
  const hi = !flat ? e.b - H : spider ? e.b - 4 - t : e.b - w;
  return hi < lo ? null : { lo, hi, flat };
}

/** How far the edge is from where it is now, across the edge. */
const across = (h: Hanging, e: Edge) => (e.y != null ? Math.abs(e.y - h.y) : Math.abs(e.x! - h.x - (e.left ? hangSize(h).w : 0)));

const fit = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** The search for the nearest spot: the best one found so far. */
class Nearest {
  best: { far: number; h: Hanging } | null = null;
  constructor(
    private readonly room: WallWithHangings,
    private readonly h: Hanging,
    readonly o: Required<Omit<Around, 'still'>> & Pick<Around, 'still'>,
  ) {}

  /** Taken when it is nearer than the best so far (a corner counts `bonus` nearer) and nothing is in its way. */
  test(q: Hanging, e: Edge, bonus = 0) {
    const far = Math.hypot(q.x - this.h.x, q.y - this.h.y);
    if (far > this.o.reach || (this.best && far - bonus >= this.best.far) || webHit(this.room, q, this.o)) return;
    this.best = { far: far - bonus, h: tied(q, e) };
  }

  /** Along one edge, outwards from the nearest point, ten at a time. */
  along(e: Edge, s: { lo: number; hi: number; flat: boolean }) {
    const h = this.h;
    const w = hangSize(h).w;
    const at = (v: number): Hanging => (s.flat ? { ...h, x: v, y: e.y! } : { ...facing(h, !!e.left), x: e.x! - (e.left ? w : 0), y: v });
    const from = fit(s.flat ? h.x : h.y, s.lo, s.hi);
    for (let d = 0; d <= Math.min(this.o.reach, s.hi - s.lo); d += 10) {
      for (const v of d ? [from - d, from + d] : [from]) if (v >= s.lo && v <= s.hi) this.test(at(v), e);
      if (this.best && d > this.best.far + 12) break;
    }
  }

  /** Right into a corner, where an edge along the wall meets an upright one. */
  corners(e: Edge, s: { lo: number; hi: number }) {
    const { w, h: H } = hangSize(this.h);
    for (const c of this.o.edges.filter((q) => q.y == null)) {
      const x = c.x! - (c.left ? w : 0);
      if (e.y! > c.a - 1 && e.y! + H < c.b && x >= s.lo - 0.5 && x <= s.hi + 0.5) this.test({ ...facing(this.h, !!c.left), x, y: e.y! }, e, 16);
    }
  }
}

/** Where to look, with the edges and what is in the way worked out when they were not given. */
const filledIn = (room: WallWithHangings, o: Around) => ({ ...o, edges: o.edges ?? edgesOf(room), blocks: o.blocks ?? webBlocks(room), list: o.list ?? room.hangings });

/** The nearest spot within reach where it can hold on, or null. Close to a corner it goes right into the corner. */
export function webSpot(room: WallWithHangings, h: Hanging, o: Around): Hanging | null {
  const n = new Nearest(room, h, filledIn(room, o));
  const corners = h.kind !== 'spider' && !o.still;
  for (const e of n.o.edges) {
    const s = across(h, e) <= o.reach ? spanOf(h, e) : null;
    if (!s) continue;
    n.along(e, s);
    if (s.flat && corners) n.corners(e, s);
  }
  return n.best && n.best.h;
}

/** Where it is after the edge it holds on to has moved; null when that edge is gone. */
export function webGoes(h: Hanging, edges: readonly Edge[]): Hanging | null {
  const e = h.holds && edges.find((q) => q.id === h.holds!.edge);
  if (!e) return null;
  const { w, h: H } = hangSize(h);
  if (e.y != null) return { ...h, x: e.id === 'top' ? h.x : e.a + h.holds!.along, y: e.y };
  return { ...h, x: e.x! - (e.left ? w : 0), y: Math.max(e.a, Math.min(e.b - H, h.y)) };
}

/** The webs gone along with their edges. */
export function websAlong(room: WallWithHangings): Hanging[] {
  const E = edgesOf(room);
  return room.hangings.map((h) => (isWeb(h) ? (webGoes(h, E) ?? h) : h));
}
