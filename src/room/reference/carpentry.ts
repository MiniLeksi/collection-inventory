// Tests only: carpentry made on the prototype and on ours, side by side (package P4b stage 4). The prototype's room
// is turned into ours with its posters; after each change, the bookcases, wall shelves, what the owner moved along
// the wall, where every thing stands, the unpacking box, the posters, the sentence and any question must agree.
// Cobwebs and stickers come too (P13a): they follow the wood, and a sticker lies on its thing or board.
import { expect } from 'vitest';
import type { Built, Furnished, Hanging, Wish } from '../carpentry';
import { dividerFrom, ours, spotsFrom, boardIds as idsOf, wallFrom, type Prototype } from './prototype';

/* eslint-disable @typescript-eslint/no-explicit-any -- the prototype is untyped JavaScript */
type Any = any;

/** One piece of carpentry, for both sides. */
export interface Cut {
  what: string;
  theirs: () => void;
  mine: (room: Furnished) => Built;
}

/** The prototype's sticker place as ours: a board of the room (not a thing) is marked `wall`. */
function stuckFrom(proto: Prototype, on: Any, state: Any): Hanging['on'] {
  const isThing = !!(proto as Any).IT[on.id] || !!state.P[on.id] || !!state.box?.includes(on.id);
  return { id: on.id, side: on.s, u: on.u, v: on.v, ...(isThing ? {} : { wall: true as const }) };
}

/** One of the prototype's hangings as ours. */
export function hangingFrom(proto: Prototype, h: Any, state: Any = proto.c.state): Hanging {
  return {
    id: h.id,
    kind: h.k,
    x: h.x,
    y: h.y,
    size: h.z,
    ...(h.f ? { flipped: true } : {}),
    ...(h.a ? { tilt: h.a } : {}),
    ...(h.w ? { w: h.w } : {}),
    ...(h.h ? { h: h.h } : {}),
    ...(h.p ? { picture: String(h.p) } : {}),
    ...(h.at ? { holds: { edge: h.at.e, along: h.at.d } } : {}),
    ...(h.on ? { on: stuckFrom(proto, h.on, state) } : {}),
  };
}

/** The prototype's hangings as ours. */
export function hangingsFrom(proto: Prototype, hang: Any[] = proto.c.state.hang, state: Any = proto.c.state): Hanging[] {
  return hang.map((h) => hangingFrom(proto, h, state));
}

/** The prototype as it is: cobwebs and stickers stay since P13a, so this changes nothing. */
export const plainWalls = (proto: Prototype): Prototype => proto;

/** Our room as the prototype stands now. */
export function furnishedFrom(proto: Prototype): Furnished {
  const s = proto.c.state;
  const { L, spots } = ours(proto);
  return { wall: wallFrom(s), state: { spots, box: [...s.box], looks: { ...s.look } }, hangings: hangingsFrom(proto), thing: L.thing };
}

const r2 = (v: unknown): unknown =>
  typeof v === 'number' ? Math.round(v * 100) / 100 : Array.isArray(v) ? v.map(r2) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, r2(x)])) : v;

/** Everything carpentry may change, in one comparable value. */
function picture(room: Furnished) {
  return r2({ wall: room.wall, spots: room.state.spots, box: room.state.box, hangings: room.hangings });
}

/** The outline shown after a cut: the one it gives, or none after a change, or the one before after a refusal. */
const wishAfter = (got: Built, was: Wish | null): Wish | null => (got.wish !== undefined ? got.wish : got.changed ? null : was);
const theirWish = (s: Any): Wish | null => (s.wish ? { bookcase: s.wish.cid, divider: dividerFrom(s.wish.d) } : null);

/** What the owner sees between two cuts: the room, and the outline of a divider wished for. */
export interface Seen {
  room: Furnished;
  wish: Wish | null;
}

/**
 * The cut made on both sides from the same room; they must agree. Returns what we see after it (equal to theirs),
 * and the sentence, so a sweep can collect what it saw.
 */
export function compareCut(proto: Prototype, seen: Seen, { cut, t }: { cut: Cut; t: number }): Seen & { say: string } {
  const c = proto.c;
  c.state = { ...c.state, say: '', ask: null };
  cut.theirs();
  const got = cut.mine(seen.room);
  const wish = wishAfter(got, seen.wish);
  const s = c.state;
  const theirs: Furnished = { wall: wallFrom(s), state: { spots: spotsFrom(s.P, idsOf(s)), box: [...s.box] }, hangings: hangingsFrom(proto), thing: seen.room.thing };
  const where = `step ${t}: ${cut.what}`;
  expect([where, picture(got.room)]).toEqual([where, picture(theirs)]);
  expect([where, got.say, got.ask?.question ?? '', r2(wish), got.room.state.push ?? '']).toEqual([where, s.say, s.ask?.t ?? '', r2(theirWish(s)), c.push ?? '']);
  return { room: got.room, wish, say: got.say || (got.ask?.question ?? '') };
}
