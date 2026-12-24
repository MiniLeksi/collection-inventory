// Tests only (package P4c, checks R1 to R8): the promises the rooms keep after every action, checked from the plain
// numbers (geometry.ts), the way the prototype's own unit-rooms.mjs checks them (`room()` and `bad()`). Each broken
// promise is one sentence naming the thing, so a failing random run says what went wrong.
import type { Bookcase } from '../bookcase';
import type { Furnished } from '../carpentry';
import type { Home } from '../home';
import type { Spot, Thing } from '../things';
import { CEIL, fixedOf, holdsUp, measure, meet, outOfCoffin, rowsOf, standsOf, woodOf, type Rect, type Stand } from './geometry';
import { wallFaults } from './wallPromises';

/** The highest a pile may be, as a guard against a loop in broken data. */
const DEEPEST = 40;

interface Seen {
  room: Furnished;
  spots: Readonly<Record<string, Spot>>;
  stands: Map<string, Stand>;
  rects: Map<string, Rect | null>;
  kids: Map<string, string[]>;
  out: string[];
}

function rectOf(s: Seen, k: string, depth = 0): Rect | null {
  if (s.rects.has(k)) return s.rects.get(k)!;
  const spot = s.spots[k]!;
  const under = s.stands.get(spot.on) ?? (s.spots[spot.on] && depth < DEEPEST ? rectOf(s, spot.on, depth + 1) : null);
  const [w, h] = measure(s.room.thing(k), spot);
  const r = under ? { x: under.x + spot.x, y: under.y - h, w, h } : null;
  s.rects.set(k, r);
  return r;
}

/** The box a thing really fills: a leaning book is as tall as it is, not as the box around it. */
function solidOf(s: Seen, k: string): Rect {
  const r = rectOf(s, k)!;
  const spot = s.spots[k]!;
  const h = s.room.thing(k).h;
  return spot.angle && spot.pose !== 'flat' && h > r.h ? { ...r, y: r.y + r.h - h, h } : r;
}

const thingOf = (s: Seen, k: string): Thing => s.room.thing(k);
/** Lying across the tops of books, rather than on something that holds things up. */
const across = (s: Seen, k: string) => !!s.spots[s.spots[k]!.on] && !holdsUp(thingOf(s, s.spots[k]!.on), s.spots[s.spots[k]!.on]!);
const onTopOf = (s: Seen, k: string) => (s.kids.get(k) ?? []).filter((q) => !across(s, q));

/** A thing and everything on it, also what stands side by side (B-048), up to what lies across books. */
function pileOf(s: Seen, k: string, depth = 0): string[] {
  return depth > DEEPEST ? [k] : [k, ...onTopOf(s, k).flatMap((q) => pileOf(s, q, depth + 1))];
}

/** True when the weighed middle of these pieces is well inside lo to hi (a decoration weighs less than a book). */
function centred(s: Seen, pieces: readonly string[], [lo, hi]: readonly [number, number]): boolean {
  let [mass, c] = [0, 0];
  for (const k of pieces) {
    const r = rectOf(s, k)!;
    const g = r.w * r.h * (thingOf(s, k).shape === 'decoration' ? 0.4 : 1);
    mass += g;
    c += g * (r.x + r.w / 2);
  }
  const e = Math.min(10, (hi - lo) * 0.15);
  return c / mass >= lo + e - 1e-6 && c / mass <= hi - e + 1e-6;
}

/** What a thing lying across books stands on: the straight books under it as tall as the tallest, give or take 4. */
function legsOf(s: Seen, k: string, least: number): { lo: number; hi: number; on: boolean } | null {
  const u = s.spots[k]!.on;
  const r = rectOf(s, k)!;
  const posts = Object.keys(s.spots).filter((q) => {
    const p = s.spots[q]!;
    if (p.on !== s.spots[u]!.on || p.pose !== 'stand' || p.angle || thingOf(s, q).shape !== 'book') return false;
    const b = rectOf(s, q)!;
    return Math.min(b.x + b.w, r.x + r.w) - Math.max(b.x, r.x) > least;
  });
  if (!posts.length) return null;
  const tall = Math.max(...posts.map((q) => thingOf(s, q).h));
  const legs = posts.filter((q) => thingOf(s, q).h >= tall - 4).map((q) => rectOf(s, q)!);
  return { lo: Math.min(...legs.map((b) => b.x)), hi: Math.max(...legs.map((b) => b.x + b.w)), on: thingOf(s, u).h >= tall - 1.01 };
}

/** Why a thing lying across books would fall off them, or ''. A book counts when more than `least` of it is under. */
function offItsLegs(s: Seen, base: string, least: number): string {
  const r = rectOf(s, base)!;
  const legs = legsOf(s, base, least);
  if (!legs || !legs.on) return `${base} lies across books but not on the tallest`;
  const span: [number, number] = [Math.max(r.x, legs.lo), Math.min(r.x + r.w, legs.hi)];
  return span[1] - span[0] < r.w * 0.45 || !centred(s, pileOf(s, base), span) ? `${base} would fall off the books it lies across` : '';
}

/** Why a pile from this thing up would fall, or ''. */
function tipping(s: Seen, base: string): string {
  const t = pileOf(s, base);
  if (across(s, base)) {
    // Exactly 2 under it, give or take rounding, may be read either way.
    const [strict, loose] = [offItsLegs(s, base, 2 + 1e-6), offItsLegs(s, base, 2 - 1e-6)];
    if (strict && loose) return strict;
  }
  for (const k of t.slice(1)) {
    const under = s.spots[k]!.on;
    const [a, b] = [rectOf(s, under)!, rectOf(s, k)!];
    const span: [number, number] = [Math.max(a.x, b.x), Math.min(a.x + a.w, b.x + b.w)];
    if (span[1] <= span[0] || !centred(s, pileOf(s, k), span)) return `${k} would tip off ${under}`;
  }
  return '';
}

/** The stand under a thing, however high its pile. */
function standUnder(s: Seen, k: string): Stand | undefined {
  let q = s.spots[k]!.on;
  for (let n = 0; s.spots[q] && n < DEEPEST; n++) q = s.spots[q]!.on;
  return s.stands.get(q);
}

/** On a board: the thing and the pile on it within the board's ends. */
function onBoard(s: Seen, k: string, stand: Stand): void {
  const l = pileOf(s, k).map((q) => rectOf(s, q)!);
  if (Math.min(...l.map((r) => r.x)) < stand.x - 0.5 || Math.max(...l.map((r) => r.x + r.w)) > stand.x + stand.w + 0.5) s.out.push(`${k} is past the end of ${stand.id}`);
}

/**
 * On a thing: across the tops of straight books, or on something that holds it up, its middle over it. Two may
 * stand side by side on one lying book, as in the approved design; the crowding check keeps them apart.
 */
function onThing(s: Seen, k: string, u: string): void {
  if (across(s, k)) {
    const p = s.spots[u]!;
    if (p.pose !== 'stand' || p.angle || thingOf(s, u).shape !== 'book') s.out.push(`${k} lies across ${u}, which is not a straight book`);
    return;
  }
  const [r, q] = [rectOf(s, k)!, rectOf(s, u)!];
  if (r.x + r.w / 2 < q.x - 1 || r.x + r.w / 2 > q.x + q.w + 1) s.out.push(`${k} hangs off ${u}`);
}

/** How it stands on what is under it. */
function standing(s: Seen, k: string): void {
  const on = s.spots[k]!.on;
  const stand = s.stands.get(on);
  if (stand) onBoard(s, k, stand);
  else onThing(s, k, on);
}

/** The box around a pile: from its leftmost to its rightmost thing, up to the top of the highest. */
function outline(l: readonly Rect[]): Rect {
  const [x, y] = [Math.min(...l.map((b) => b.x)), Math.min(...l.map((b) => b.y))];
  return { ...l[0]!, x, y, w: Math.max(...l.map((b) => b.x + b.w)) - x };
}

/**
 * A leaning book needs something on the side it leans to, within 6: a neighbour at least 78 % as tall (not a
 * decoration), a divider, or the side of its bookcase. On top of something, nothing leans.
 */
function leaning(s: Seen, k: string): void {
  const spot = s.spots[k]!;
  if (!spot.angle || spot.pose === 'flat') return;
  const stand = s.stands.get(spot.on);
  const own = rectOf(s, k)!;
  const pile = outline(pileOf(s, k).map((t) => rectOf(s, t)!)); // a pile leans as one: its widest piece meets the neighbour
  const r = { ...own, x: pile.x, w: pile.w };
  const right = spot.angle > 0;
  const gap = (o: Rect) => (right ? o.x - (r.x + r.w) : r.x - (o.x + o.w));
  const tall = (o: Rect) => o.y <= r.y + r.h - thingOf(s, k).h * 0.78 + 0.01;
  const touches = (o: Rect) => gap(o) >= -1 && gap(o) <= 6; // -1: two things overlap only past 1 (meet), B-019
  const neighbours = Object.keys(s.spots).filter((q) => q !== k && s.spots[q]!.on === spot.on && thingOf(s, q).shape !== 'decoration');
  // A neighbour's pile is tall enough as a whole, and held against by any piece of it: its top may reach over the leaning
  // one (nothing overlaps up there) while the piece beside it is what it leans on (B-032).
  const piles = neighbours.map((q) => {
    const pieces = pileOf(s, q).map((t) => rectOf(s, t)!);
    return { tall: tall(outline(pieces)), pieces };
  });
  const wood = stand?.bookcase ? woodOf(stand.bookcase).filter((_o, i) => i !== 0 && i !== 3 + rowsOf(stand.bookcase!).rows.findIndex((q) => `${stand.bookcase!.id}:${q.id}` === spot.on)) : [];
  const held = piles.some((p) => p.tall && p.pieces.some(touches)) || wood.some((o) => touches(o) && tall(o));
  if (!stand || !held) s.out.push(`${k} leans on nothing`);
}

/** In a bookcase: inside it, clear of its wood, and in a coffin inside its outline. */
function inBookcase(s: Seen, k: string, { c, r }: { c: Bookcase; r: Rect }): void {
  const inner = c.x + 60;
  if (r.x < inner - 0.5 || r.x + r.w > inner + rowsOf(c).w + 0.5 || woodOf(c).some((w) => meet(r, w))) s.out.push(`${k} sticks into the wood of ${c.id}`);
  if (c.shape === 'coffin' && outOfCoffin(c, r)) s.out.push(`${k} sticks out of the coffin ${c.id}`);
}

/** Under the ceiling; in a bookcase as inBookcase says; anywhere else, covering nothing fixed. */
function furniture(s: Seen, ks: readonly string[]): void {
  const fixed = fixedOf(s.room.wall).filter((f) => f.name !== 'the window');
  for (const k of ks) {
    const r = solidOf(s, k);
    if (r.y < CEIL - 0.01) s.out.push(`${k} goes through the ceiling`);
    const c = standUnder(s, k)?.bookcase;
    const hit = !c && fixed.find((f) => meet(r, f));
    if (c) inBookcase(s, k, { c, r });
    else if (hit) s.out.push(`${k} covers ${hit.name}`);
  }
}

/** No two things fill the same place (sorted along the wall, so 2,000 books stay quick). */
function crowding(s: Seen, ks: readonly string[]): void {
  const l = ks.map((k) => ({ k, r: solidOf(s, k) })).sort((a, b) => a.r.x - b.r.x);
  for (let i = 0; i < l.length; i++)
    for (let j = i + 1; j < l.length && l[j]!.r.x < l[i]!.r.x + l[i]!.r.w; j++) if (meet(l[i]!.r, l[j]!.r)) s.out.push(`${l[i]!.k} and ${l[j]!.k} fill the same place`);
}

/** Every promise about what stands in one room: R1 nothing floats, R2 nothing overlaps, R3 nothing tips, R4 nothing sticks out. */
export function thingFaults(room: Furnished): string[] {
  const spots = room.state.spots;
  const s: Seen = { room, spots, stands: standsOf(room.wall), rects: new Map(), kids: new Map(), out: [] };
  for (const k of Object.keys(spots)) s.kids.set(spots[k]!.on, [...(s.kids.get(spots[k]!.on) ?? []), k]);
  const ks = Object.keys(spots).filter((k) => rectOf(s, k) || !s.out.push(`${k} stands on nothing`));
  if (s.out.length) return s.out;
  for (const k of ks) {
    standing(s, k);
    leaning(s, k);
  }
  for (const k of ks.filter((q) => s.stands.has(spots[q]!.on) || across(s, q))) {
    const why = tipping(s, k);
    if (why) s.out.push(why);
  }
  furniture(s, ks);
  crowding(s, ks);
  return s.out;
}

/**
 * The promises across both rooms (R6): two different rooms sharing one box and one set of looks; each thing the
 * owner has in exactly one place, a room or the box; a kept place or a decoration never in the box, and in one room
 * at most; and every promise of each room.
 */
export function brokenPromises(home: Home, owned: ReadonlySet<string>): string[] {
  const { here, there } = home;
  const out: string[] = [];
  if (here.wall.room === there.wall.room) out.push('the same room twice');
  const names = (r: Furnished) => [...r.wall.bookcases, ...r.wall.shelves].map((o) => o.id);
  for (const id of names(here).filter((k) => names(there).includes(k))) out.push(`${id} is the name of something in both rooms`);
  if (JSON.stringify(here.state.box) !== JSON.stringify(there.state.box)) out.push('the two rooms see different boxes');
  if (JSON.stringify(here.state.looks ?? {}) !== JSON.stringify(there.state.looks ?? {})) out.push('the two rooms see different looks');
  out.push(...countFaults(home, owned));
  for (const room of [here, there]) out.push(...[...thingFaults(room), ...wallFaults(room)].map((q) => `${room.wall.room}: ${q}`));
  return out;
}

/** Each thing the owner has in exactly one place; a kept place or decoration never in the box, at most in one room. */
function countFaults({ here, there }: Home, owned: ReadonlySet<string>): string[] {
  const count = new Map<string, number>();
  for (const k of [...Object.keys(here.state.spots), ...Object.keys(there.state.spots), ...here.state.box]) count.set(k, (count.get(k) ?? 0) + 1);
  const bad = (k: string, n: number) => (owned.has(k) ? n !== 1 : n > 1 || here.state.box.includes(k));
  return [...new Set([...owned, ...count.keys()])].filter((k) => bad(k, count.get(k) ?? 0)).map((k) => `${k} is there ${count.get(k) ?? 0} times`);
}
