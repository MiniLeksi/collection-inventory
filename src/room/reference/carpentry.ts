// Tests only: carpentry made on the prototype and on ours, side by side (package P4b stage 4). The prototype's room
// is turned into ours with its posters; after each change, the bookcases, wall shelves, what the owner moved along
// the wall, where every thing stands, the unpacking box, the posters, the sentence and any question must agree.
// Cobwebs and stickers are taken out of the prototype's rooms first: they follow the wood in P13a.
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

/** The prototype's hangings as ours. */
export function hangingsFrom(proto: Prototype, hang: Any[] = proto.c.state.hang): Hanging[] {
  const P = proto as Any;
  return hang.map((h) => {
    const b = P.hangBox(h);
    return { id: h.id, name: b.n, box: { x: b.x, y: b.y, w: b.w, h: b.h }, top: h.y, ...(P.HANG[h.k].web ? { web: true } : {}), ...(h.on ? { on: String(h.on.id ?? h.on) } : {}) };
  });
}

/** The prototype without its cobwebs and stickers. */
export function plainWalls(proto: Prototype): Prototype {
  const P = proto as Any;
  proto.c.state = { ...proto.c.state, hang: proto.c.state.hang.filter((h: Any) => !P.HANG[h.k].web && !h.on) };
  return proto;
}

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
