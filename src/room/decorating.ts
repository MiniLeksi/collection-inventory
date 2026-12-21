// What the owner does to what hangs on the wall (package P13a, carried over from the prototype's hangNew, hangSize,
// hangStep, hangTurn, hangDrop, stickSize, stickStep, stickTilt, stickDrop and keepHang): hang one up, drag it, step
// it with the arrows, make it bigger or smaller, turn a web around, tilt a sticker, put it away. Each gives the room
// after it with the prototype's sentence; a refused move gives the room unchanged, with the reason. Hangings never
// move the wood, so nothing else is settled (the prototype saves only the hangings).
import { refused, type Built, type Furnished } from './carpentry';
import { ownShape } from './ownPictures';
import { freeWall, hangHit, hangNear, hangSize, isSticker, isWeb, specOf, tilted, wallBlocks, type HangKind, type Hanging } from './hangings';
import { boardsFor, hostSide, norm, stickFit, stickNow, stickOn } from './stickers';
import { edgesOf, holdsOn, tied, webBlocks, webHit, webSpot } from './webs';

/** The room with this hanging in place of the one with its id. */
const hung = (room: Furnished, h: Hanging, say: string): Built => ({ room: { ...room, hangings: room.hangings.map((q) => (q.id === h.id ? h : q)) }, say, changed: true });

const hangingIn = (room: Furnished, id: string): Hanging => room.hangings.find((q) => q.id === id)!;

/** Sizes in percent: a sticker can be much smaller and bigger than a poster or a web. */
export const HANG_SIZES = { sticker: [15, 500], other: [50, 220] } as const;

const UP = {
  web: 'It holds on there. Drag it to another edge if you like.',
  sticker: 'It is on the wall. Drag it onto a book, a jar, a bookcase or anything flat.',
  poster: 'It is up. Drag it anywhere the wall is free.',
};

/**
 * A new one, near `middle` (the middle of what the owner sees): a web on the nearest edge, anything else on the free
 * wall nearest, at full size or else 80 or 60 %. An own picture brings its picture and shape in `own`.
 */
export function hangUp(room: Furnished, { id, kind, middle, own }: { id: string; kind: HangKind; middle: number; own?: Pick<Hanging, 'picture' | 'w' | 'h'> }): Built {
  const h0: Hanging = { id, kind, x: middle, y: 200, size: 1, ...own };
  const h = isWeb(h0) ? webSpot(room, h0, { reach: 1e4 }) : freeWall(room, h0, { middle, sizes: [1, 0.8, 0.6] });
  if (!h) return refused(room, 'No free wall for it. Take something down first.');
  const say = isWeb(h) ? UP.web : isSticker(h) ? UP.sticker : UP.poster;
  return { room: { ...room, hangings: [...room.hangings, h] }, say, changed: true };
}

/** At size z (a fraction): a poster or sticker keeps its middle, a web its corner, a spider its thread. */
function sizedAt(h: Hanging, z: number): Hanging {
  const k = hangSize({ ...h, size: 1 });
  const d = h.size - z;
  if (!isWeb(h)) return { ...h, size: z, x: h.x + (k.w * d) / 2, y: isSticker(h) ? h.y + (k.h * d) / 2 : h.y };
  return { ...h, size: z, x: h.kind === 'spider' ? h.x + 20 * d : h.flipped ? h.x + k.w * d : h.x };
}

/** A sticker on something: as big as asked, unless its side has no room for that. */
function stickerSized(room: Furnished, h: Hanging, want: number): Built {
  const q = hostSide(room, h.on!);
  const n = { ...h, size: want / 100 };
  const f = q ? stickFit(n, q).f : 1;
  return hung(room, { ...n, size: n.size * f }, f < 0.999 ? 'That is as big as it can get there.' : 'Changed.');
}

/** Made `percent` big, or as near to it as it can get, in steps of 5. */
export function resizeHanging(room: Furnished, { id, percent }: { id: string; percent: number }): Built {
  const h = hangingIn(room, id);
  const [lo, hi] = isSticker(h) ? HANG_SIZES.sticker : HANG_SIZES.other;
  const want = Math.max(lo, Math.min(hi, percent));
  if (h.on) return stickerSized(room, h, want);
  const up = want / 100 > h.size;
  const no = whatStops(room, h);
  let why = '';
  for (let z = want; up ? z / 100 > h.size : z / 100 < h.size; z += up ? -5 : 5) {
    const q = sizedAt(h, z / 100);
    why = no(q);
    if (!why) return hung(room, isWeb(q) ? tied(q, holdsOn(q, edgesOf(room))!) : q, Math.round(q.size * 100) === want ? 'Changed.' : 'That is as big as it can get here.');
  }
  return refused(room, why ? `Any bigger and it would touch ${why}.` : '');
}

/** What would stop h where it is now, by name: for a web also letting go of its edge. */
function whatStops(room: Furnished, h: Hanging): (q: Hanging) => string {
  if (!isWeb(h)) {
    const blocks = wallBlocks(room);
    return (q) => hangHit(room, q, { blocks });
  }
  const [E, blocks] = [edgesOf(room), webBlocks(room)];
  return (q) => webHit(room, q, { blocks, list: room.hangings }) || (holdsOn(q, E) ? '' : 'the end of what it holds on to');
}

/** A sticker on something, stepped across its side; it stops at the edge. */
function stickerStep(room: Furnished, h: Hanging, { dx, dy }: { dx: number; dy: number }): Built {
  const q = hostSide(room, h.on!);
  if (!q) return refused(room, '');
  const f = stickFit(h, q);
  const t = (-q.th * Math.PI) / 180;
  const [a, b] = [dx * Math.cos(t) - dy * Math.sin(t), dx * Math.sin(t) + dy * Math.cos(t)];
  const on = { ...h.on!, u: f.u + (a * q.fl) / q.k, v: f.v + b / q.k };
  const g = stickFit({ ...h, on }, q);
  if (Math.abs(g.u - f.u) + Math.abs(g.v - f.v) < 0.01) return refused(room, 'That is the edge of it.');
  return hung(room, { ...h, on: { ...on, u: g.u, v: g.v } }, 'Moved.');
}

/** Moved by (dx, dy), as an arrow key does: a web only along what it holds on to. */
export function stepHanging(room: Furnished, { id, dx, dy }: { id: string; dx: number; dy: number }): Built {
  const h = hangingIn(room, id);
  if (h.on) return stickerStep(room, h, { dx, dy });
  const q = { ...h, x: h.x + dx, y: h.y + dy };
  if (isWeb(h)) {
    const n = webSpot(room, q, { reach: 0.5, still: true });
    return n ? hung(room, n, 'Moved.') : refused(room, 'It has to hold on to something there. Drag it to another edge.');
  }
  const why = hangHit(room, q, { blocks: wallBlocks(room) });
  return why ? refused(room, `It touches ${why}.`) : hung(room, q, 'Moved.');
}

/** A web turned around, to hold on with its other side, where it is. */
export function turnWeb(room: Furnished, { id }: { id: string }): Built {
  const h = hangingIn(room, id);
  const { flipped: _, ...q0 } = h;
  const q: Hanging = h.flipped ? q0 : { ...q0, flipped: true };
  const n = webSpot(room, q, { reach: 0.5, still: true });
  if (n && !!n.flipped === !!q.flipped) return hung(room, n, 'Turned around.');
  return refused(room, 'Turned around it would not hold on to anything here.');
}

/** A sticker tilted to `angle` degrees; on the wall it may not touch anything turned like that. */
export function tiltSticker(room: Furnished, { id, angle }: { id: string; angle: number }): Built {
  const h = hangingIn(room, id);
  const n = tilted(h, norm(angle));
  const why = h.on ? '' : hangHit(room, n, { blocks: wallBlocks(room) });
  return why ? refused(room, `Turned like that it would touch ${why}.`) : hung(room, n, 'Turned.');
}

/** Where the hand took hold of it, and where it let go, in the room's measures. */
export interface Hand {
  from: { x: number; y: number };
  to: { x: number; y: number };
}

/** A sticker let go: on what is under it, or back with the reason. */
function stickerDrop(room: Furnished, h: Hanging, { from, to }: Hand): Built {
  const p = stickNow(room, h);
  if (!p) return refused(room, '');
  const r = stickOn(room, h, { x: p.x + to.x - from.x, y: p.y + to.y - from.y, ang: p.ang, boards: boardsFor(room), blocks: wallBlocks(room) });
  if ('no' in r) return refused(room, `${r.no || 'It does not hold there.'} So it went back.`);
  return hung(room, r.h, `It sticks on: ${r.on}.${r.f < 0.99 ? ' It is smaller there, because that is all the room it has.' : ''}`);
}

/**
 * Dragged by the hand and let go: a web takes hold of the nearest edge, a poster the nearest free wall, a sticker
 * what is under it. Where it cannot, it goes back and the sentence says why.
 */
export function dropHanging(room: Furnished, { id, ...hand }: { id: string } & Hand): Built {
  const h0 = hangingIn(room, id);
  if (isSticker(h0)) return stickerDrop(room, h0, hand);
  const h = { ...h0, x: h0.x + hand.to.x - hand.from.x, y: h0.y + hand.to.y - hand.from.y };
  if (isWeb(h)) {
    const to = webSpot(room, h, { reach: 110, edges: edgesOf(room), blocks: webBlocks(room) });
    return to ? hung(room, to, 'Moved.') : refused(room, 'There is nothing to hold on to there, so it went back. Try the side of a bookcase, under a shelf, or the ceiling.');
  }
  const to = hangNear(room, h, { reach: 60 });
  return to ? hung(room, to, 'Moved.') : refused(room, `There it would touch ${hangHit(room, h, { blocks: wallBlocks(room) })}, so it went back.`);
}

/**
 * A picture of your own in place of the drawing (spec DP2). The frame takes the picture's shape when the wall has room
 * for it, else it keeps its own and the picture's edges are cut off.
 */
export function ownPicture(room: Furnished, { id, picture, ratio }: { id: string; picture: string; ratio: number }): Built {
  const now = hangingIn(room, id);
  if (isWeb(now)) return refused(room, 'A web takes no picture.');
  const kind: HangKind = isSticker(now) ? 'mine' : 'pic';
  const shape = ownShape(now.kind, ratio);
  const old = hangSize({ ...now, size: 1 });
  const up = 'Your picture is up.';
  const shaped: Hanging = { ...now, kind, picture, ...shape };
  if (now.on) return hung(room, shaped, up);
  const centred = { ...shaped, x: now.x + ((old.w - shape.w) * now.size) / 2 };
  const fits = isSticker(now) ? centred : hangNear(room, centred, { reach: 60 });
  const clear = fits && !hangHit(room, fits, { blocks: wallBlocks(room) });
  return hung(room, clear ? fits : { ...now, kind, picture, w: old.w, h: old.h }, up);
}

/** Taken down and put away; Decorate brings another one. A picture of your own stays listed (spec DP4). */
export function putAway(room: Furnished, { id }: { id: string }): Built {
  return { room: { ...room, hangings: room.hangings.filter((q) => q.id !== id) }, say: 'It is put away. Decorate brings another one.', changed: true };
}

/** Its name, for a sentence. */
export const hangName = (h: Hanging) => specOf(h).name;
