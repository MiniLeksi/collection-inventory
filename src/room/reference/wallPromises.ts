// Tests only (package P4c, check R5): the promises about the wall itself, from the plain numbers (geometry.ts): the
// wood within its limits, dividers on their rows and clear of each other, nothing fixed over anything fixed, and the
// posters on free wall, as the prototype's check.mjs measures them.
import type { Bookcase, Divider } from '../bookcase';
import type { Furnished } from '../carpentry';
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
  out.push(...posterFaults(room));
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

/** Posters stay on the free wall: under the ceiling, above the floor, not behind wood, shelves, the window or each other. */
function posterFaults(room: Furnished): string[] {
  const { wall } = room;
  const out: string[] = [];
  const posters = room.hangings.filter((h) => !h.on && !h.web);
  const shelves = wall.shelves.map((b) => ({ x: b.x - 8, y: b.y, w: b.w + 16, h: b.plinth ? 838 - b.y : (b.thickness ?? 22) }));
  const tops = wall.bookcases.map((c) => {
    const { w, rows } = rowsOf(c);
    const tip = rows[0]!.top - 114;
    return { x: c.x, y: tip + 26, w: w + 120, h: 812 - tip };
  });
  for (const p of posters) {
    const r = p.box;
    if (r.y < CEIL || r.y + r.h > 790) out.push(`poster ${p.id} is off the wall`);
    if ([...tops, ...shelves, windowForPosters(wall)].some((o) => meet(r, o))) out.push(`poster ${p.id} is covered`);
    if (posters.some((q) => q.id < p.id && meet(q.box, r))) out.push(`poster ${p.id} is over another poster`);
  }
  return out;
}
