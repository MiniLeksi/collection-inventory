// Tests only (package P4c, check R5): the promises about the wall itself, from the plain numbers (geometry.ts): the
// wood within its limits, dividers on their rows and clear of each other, nothing fixed over anything fixed, and the
// posters on free wall, as the prototype's check.mjs measures them; and nothing floats (P13a): every web and spider
// holds on to an edge, every sticker lies on something that is there.
import type { Bookcase, Divider } from '../bookcase';
import type { Furnished, Hanging } from '../carpentry';
import { CEIL, fixedOf, meet, outOfCoffin, rowsOf, windowForPosters, woodOf, type Row } from './geometry';

/** The wood within its limits, dividers on their rows, nothing fixed covering anything fixed, posters clear (R5). */
export function wallFaults(room: Furnished): string[] {
  const { wall } = room;
  const out: string[] = [];
  for (const c of wall.bookcases) {
    const { w, rows } = rowsOf(c);
    if (w < 240 || w > 1400 || rows.length < 1 || rows.length > 8) out.push(`${c.id} is past the limits of its size`);
    if (rows[0]!.top - 114 < CEIL) out.push(`${c.id} goes through the ceiling`);
    rows.forEach((r, j) => {
      if (r.height < 60 || r.height > 420 || r.thickness < 8 || r.thickness > 42 || w - r.left - r.right < 60) out.push(`${c.id} row ${r.id} is past its limits`);
      if (j === rows.length - 1 && c.shape !== 'coffin' && (r.left || r.right)) out.push(`${c.id} has its bottom row cut back`);
    });
    out.push(...dividerFaults(c));
  }
  const fixed = fixedOf(wall);
  for (let i = 0; i < fixed.length; i++) for (let j = i + 1; j < fixed.length; j++) if (meet(fixed[i]!, fixed[j]!)) out.push(`${fixed[i]!.name} covers ${fixed[j]!.name}`);
  out.push(...posterFaults(room), ...floatFaults(room));
  return out;
}

/** Each divider on its row, within its limits, clear of the other dividers and inside a coffin. */
function dividerFaults(c: Bookcase): string[] {
  const { w, rows } = rowsOf(c);
  const out: string[] = [];
  const ds = c.dividers ?? [];
  const wood = woodOf(c).slice(3 + rows.length);
  ds.forEach((d, i) => {
    if (offRow({ w, rows }, d)) out.push(`divider ${d.id} is not on its row`);
    if (pastLimits(d)) out.push(`divider ${d.id} is past its limits`);
    const me = wood[i];
    if (me && wood.some((o, j) => j > i && meet(me, o))) out.push(`divider ${d.id} is in another divider`);
    if (me && c.shape === 'coffin' && outOfCoffin(c, me)) out.push(`divider ${d.id} sticks out of the coffin`);
  });
  return out;
}

/** Thicker or thinner than a board may be, or shorter than the shortest divider. */
const pastLimits = (d: Divider) => d.thickness < 8 || d.thickness > 42 || (d.height != null && d.height < 24);

/** True when a divider's rows are gone or upside down, or it stands past the ends of the row it stands on. */
function offRow({ w, rows }: { w: number; rows: readonly Row[] }, d: Divider): boolean {
  const [a, b] = [rows.findIndex((r) => r.id === d.from), rows.findIndex((r) => r.id === d.to)];
  const foot = rows[b];
  return a < 0 || b < a || !foot || d.x < foot.left - 0.01 || d.x + d.thickness > w - foot.right + 0.01;
}

/** The poster kinds and their own sizes, written out again here so this check does not lean on hangings.ts. */
const POSTERS: Partial<Record<Hanging['kind'], [number, number]>> = { him: [120, 172], pic: [128, 134], nosferatu: [120, 172], raven: [120, 160], memento: [120, 160], moons: [170, 78] };

/** The box a poster fills on the wall, tilted. */
function posterBox(h: Hanging) {
  const [w0, h0] = POSTERS[h.kind]!;
  const [w, H] = [(h.w ?? w0) * h.size, (h.h ?? h0) * h.size];
  const t = ((h.tilt ?? 0) * Math.PI) / 180;
  const [c, s] = [Math.abs(Math.cos(t)), Math.abs(Math.sin(t))];
  const [W, K] = [w * c + H * s, H * c + w * s];
  return { id: h.id, x: h.x + (w - W) / 2, y: h.y + (H - K) / 2, w: W, h: K };
}

/** Posters stay on the free wall: under the ceiling, above the floor, not behind wood, shelves, the window or each other. */
function posterFaults(room: Furnished): string[] {
  const { wall } = room;
  const out: string[] = [];
  const posters = room.hangings.filter((h) => !h.on && POSTERS[h.kind]).map(posterBox);
  const shelves = wall.shelves.map((b) => ({ x: b.x - 8, y: b.y, w: b.w + 16, h: b.plinth ? 838 - b.y : (b.thickness ?? 22) }));
  const tops = wall.bookcases.map((c) => {
    const { w, rows } = rowsOf(c);
    const tip = rows[0]!.top - 114;
    return { x: c.x, y: tip + 26, w: w + 120, h: 812 - tip };
  });
  for (const p of posters) {
    const r = p;
    if (r.y < CEIL || r.y + r.h > 790) out.push(`poster ${p.id} is off the wall`);
    if ([...tops, ...shelves, windowForPosters(wall)].some((o) => meet(r, o))) out.push(`poster ${p.id} is covered`);
    if (posters.some((q) => q.id < p.id && meet(q, r))) out.push(`poster ${p.id} is over another poster`);
  }
  return out;
}

/** A web or spider at its size, written out again here so this check does not lean on webs.ts. */
const WEBS: Partial<Record<Hanging['kind'], [number, number]>> = { web: [120, 120], spider: [40, 152] };

/** The edges along the wall (y, from a to b) and up and down (x, from a to b, the web on its left when `left`). */
function edgesFor(room: Furnished): Array<{ y?: number; x?: number; left?: boolean; a: number; b: number }> {
  const { wall } = room;
  const bay = wall.built.bay;
  const window = wall.room === 'lib' ? [{ y: 470, a: 842 + bay, b: 1058 + bay }, { x: 834 + bay, left: true, a: 214, b: 440 }, { x: 1066 + bay, left: false, a: 214, b: 440 }] : [];
  return [
    { y: CEIL, a: -Infinity, b: Infinity },
    ...wall.shelves.filter((b) => !b.plinth).map((b) => ({ y: b.y + (b.thickness ?? 22), a: b.x - 8, b: b.x + b.w + 8 })),
    ...wall.bookcases.filter((c) => c.shape !== 'coffin').flatMap((c) => {
      const W = rowsOf(c).w + 120;
      return [{ x: c.x + 24, left: true, a: -Infinity, b: 812 }, { x: c.x + W - 24, left: false, a: -Infinity, b: 812 }];
    }),
    ...window,
  ];
}

type Edge = ReturnType<typeof edgesFor>[number];

/** A web's top on an edge along the wall, or a spider's thread from it. */
function hangsUnder(h: Hanging, w: number, e: Edge): boolean {
  const thread = h.x + 20 * h.size;
  return Math.abs(h.y - e.y!) < 1 && (h.kind === 'spider' ? thread > e.a && thread < e.b : h.x > e.a - 1 && h.x + w < e.b + 1);
}

/** A web beside an upright edge, turned towards it. */
const hangsBeside = (h: Hanging, [w, H]: [number, number], e: Edge) =>
  h.kind === 'web' && !!h.flipped === e.left && Math.abs((e.left ? h.x + w : h.x) - e.x!) < 1 && h.y > e.a - 1 && h.y + H < e.b + 1;

/** Webs hold on to an edge; stickers lie on a thing, or on wood, a poster or the chest or tomb that is there. */
function floatFaults(room: Furnished): string[] {
  const out: string[] = [];
  const edges = edgesFor(room);
  for (const h of room.hangings) {
    const size = WEBS[h.kind];
    if (size && !h.on) {
      const [w, H] = [size[0] * h.size, size[1] * h.size];
      if (!edges.some((e) => (e.y != null ? hangsUnder(h, w, e) : hangsBeside(h, [w, H], e)))) out.push(`${h.kind} ${h.id} holds on to nothing`);
    }
    if (h.on && !lies(room, h.on)) out.push(`sticker ${h.id} lies on nothing`);
  }
  return out;
}

/** True while what a sticker lies on is there. A sticker on a thing goes wherever the thing goes, even to the other room. */
function lies(room: Furnished, on: NonNullable<Hanging['on']>): boolean {
  if (!on.wall) return true;
  const built = room.wall.room === 'lib' ? ['chest'] : ['tomb'];
  return built.includes(on.id) || [...room.wall.shelves, ...room.wall.bookcases.filter((c) => c.shape !== 'coffin'), ...room.hangings].some((q) => q.id === on.id);
}
