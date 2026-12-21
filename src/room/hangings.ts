// What hangs on the wall (package P13a, carried over from the prototype's walls.js): posters, a picture of your own,
// spider webs, spiders and stickers. A poster never covers anything flat: the window, wood against the wall, another
// poster. Things stand in front of the wall, so a figure on a shelf or a plinth may have a poster behind it (request
// 70). A web may touch wood, but it stays off posters, and it always holds on to something (webs.ts). A sticker lies
// flat on a thing or a board, or on the bare wall (stickers.ts).
import type { Box } from './things';
import { CEILING, obstaclesOfWall, ROOMS, wallWidth, type Obstacle, type Wall } from './wall';

/** One kind of hanging: its own size, its name, and whether it is a web (or spider) or a sticker. */
interface HangSpec {
  w: number;
  h: number;
  name: string;
  web?: boolean;
  stick?: boolean;
}

/** Every kind there is, at size 1. */
export const HANG = {
  him: { w: 120, h: 172, name: 'HIM poster' },
  pic: { w: 128, h: 134, name: 'Picture' },
  nosferatu: { w: 120, h: 172, name: 'Nosferatu poster' },
  raven: { w: 120, h: 160, name: 'Raven poster' },
  memento: { w: 120, h: 160, name: 'Skull poster' },
  moons: { w: 170, h: 78, name: 'Moon poster' },
  web: { w: 120, h: 120, name: 'Spider web', web: true },
  spider: { w: 40, h: 152, name: 'Spider', web: true },
  sbat: { w: 56, h: 56, name: 'Bat sticker', stick: true },
  sskull: { w: 56, h: 56, name: 'Skull sticker', stick: true },
  sheart: { w: 56, h: 56, name: 'Heart sticker', stick: true },
  mine: { w: 56, h: 56, name: 'Your sticker', stick: true },
} as const satisfies Record<string, HangSpec>;

export type HangKind = keyof typeof HANG;
export const isHangKind = (k: unknown): k is HangKind => typeof k === 'string' && Object.hasOwn(HANG, k);

/** Where a sticker lies: the thing or board, which side of it, and the sticker's middle from that side's corner. */
export interface StuckOn {
  id: string;
  side: string;
  u: number;
  v: number;
  /** On a board of the room (a poster, a wall shelf, the chest, a bookcase's frame), not on a thing. */
  wall?: boolean;
}

/** What a web or spider holds on to: an edge (webs.ts) and how far along it. */
export interface Holds {
  edge: string;
  along: number;
}

export interface Hanging {
  id: string;
  kind: HangKind;
  /** The top left corner, before it is tilted. Not used for a sticker on something. */
  x: number;
  y: number;
  /** 1 is the kind's own size. */
  size: number;
  /** Turned around: a web holds on with its other side. */
  flipped?: boolean;
  /** A sticker's tilt, in degrees. */
  tilt?: number;
  /** The shape of the owner's own picture, at size 1. */
  w?: number;
  h?: number;
  /** The owner's own picture, by its hash. */
  picture?: string;
  holds?: Holds;
  on?: StuckOn;
}

export const specOf = (h: Pick<Hanging, 'kind'>): HangSpec => HANG[h.kind];
export const isWeb = (h: Pick<Hanging, 'kind'>) => !!specOf(h).web;
export const isSticker = (h: Pick<Hanging, 'kind'>) => !!specOf(h).stick;
/** A poster or picture: flat, and never covering anything flat on the wall. */
export const isPoster = (h: Pick<Hanging, 'kind'>) => !isWeb(h) && !isSticker(h);

/** Its width and height now. */
export function hangSize(h: Pick<Hanging, 'kind' | 'w' | 'h' | 'size'>): { w: number; h: number } {
  const k = specOf(h);
  return { w: (h.w ?? k.w) * h.size, h: (h.h ?? k.h) * h.size };
}

/** The room it takes on the wall, tilted, with the name used when something would touch it. */
export function hangBox(h: Hanging): Obstacle {
  const { w, h: H } = hangSize(h);
  const t = ((h.tilt ?? 0) * Math.PI) / 180;
  const [c, s] = [Math.abs(Math.cos(t)), Math.abs(Math.sin(t))];
  const W = w * c + H * s;
  const K = H * c + w * s;
  return { id: h.id, name: `the ${specOf(h).name.toLowerCase()}`, x: h.x + (w - W) / 2, y: h.y + (H - K) / 2, w: W, h: K };
}

/** The lowest a hanging may reach: above the skirting, a little higher than where things stand. */
export const HANG_FLOOR = 776;

/** The room as the hangings see it. */
export interface WallWithHangings {
  wall: Wall;
  hangings: readonly Hanging[];
}

/** On the wall itself: not stuck on anything. */
export const onWall = (room: WallWithHangings) => room.hangings.filter((h) => !h.on);

/** The posters on the wall, as things the wood and the shelves must keep clear of. */
export const posterBoxes = (room: WallWithHangings): Obstacle[] => onWall(room).filter(isPoster).map(hangBox);

/** How long the wall is, what hangs on it included. */
export const roomWidth = (room: WallWithHangings) => Math.max(wallWidth(room.wall), ...onWall(room).map((h) => { const r = hangBox(h); return r.x + r.w + 10; }));

/** The window or rose window, where it is now. */
export function holeOf(wall: Wall): Obstacle {
  const h = ROOMS[wall.room].hole;
  return { ...h, x: h.x + wall.built.bay };
}

/** Everything a poster has to stay clear of, except other hangings. Things are not in it: they stand in front. */
export const wallBlocks = (room: WallWithHangings): Obstacle[] => [...obstaclesOfWall(room.wall), holeOf(room.wall)];

const crosses = (a: Box, b: Box) => a.x < b.x + b.w - 1 && a.x + a.w > b.x + 1 && a.y < b.y + b.h - 1 && a.y + a.h > b.y + 1;

/** What is in the way of h on the wall, by name, or '' if it can hang there. */
export function hangHit(room: WallWithHangings, h: Hanging, { blocks, list = room.hangings }: { blocks: readonly Obstacle[]; list?: readonly Hanging[] }): string {
  const r = hangBox(h);
  if (r.x < 0 || r.x + r.w > roomWidth(room)) return 'the end of the wall';
  if (r.y < CEILING + 4) return 'the ceiling';
  if (r.y + r.h > HANG_FLOOR) return 'the floor';
  const o = [...blocks, ...list.filter((q) => q.id !== h.id && !q.on).map(hangBox)].find((b) => crosses(r, b));
  return o ? o.name : '';
}

/** The name of a poster that wood or a shelf now covers, or that is past the wall; '' when every one is free. */
export function hangFlaw(room: WallWithHangings): string {
  const blocks = wallBlocks(room);
  const flat = room.hangings.filter((q) => !isWeb(q));
  const h = flat.find((q) => !q.on && hangHit(room, q, { blocks, list: flat }));
  return h ? hangBox(h).name : '';
}

/** The nearest free place within reach, going round in circles of `step`; null when there is none. */
export function hangNear(room: WallWithHangings, h: Hanging, { reach, step = 6, blocks = wallBlocks(room) }: { reach: number; step?: number; blocks?: readonly Obstacle[] }): Hanging | null {
  for (let d = 0; d <= reach; d += step) {
    const q = ring(h, d).find((p) => !hangHit(room, p, { blocks }));
    if (q) return q;
  }
  return null;
}

/** The places `d` away from h, in sixteen directions (only h itself when d is 0). */
const ring = (h: Hanging, d: number): Hanging[] =>
  Array.from({ length: d ? 16 : 1 }, (_, a) => ({ ...h, x: Math.round(h.x + d * Math.cos((a * Math.PI) / 8)), y: Math.round(h.y + d * Math.sin((a * Math.PI) / 8)) }));

/** Free wall near `middle` (the middle of what the owner sees), at the first size that fits; null when the wall is full. */
export function freeWall(room: WallWithHangings, h: Hanging, { middle, sizes }: { middle: number; sizes: readonly number[] }): Hanging | null {
  const blocks = wallBlocks(room);
  for (const size of sizes) {
    const best = nearestFree(room, { ...h, size }, { middle, blocks });
    if (best) return best;
  }
  return null;
}

/** The free place nearest to `middle` (and to 180 high), on a grid of 15, at h's size. */
function nearestFree(room: WallWithHangings, h: Hanging, { middle, blocks }: { middle: number; blocks: readonly Obstacle[] }): Hanging | null {
  const W = roomWidth(room);
  const w = hangSize(h).w;
  const across = Math.ceil((W - 10) / 15);
  let best: { h: Hanging; far: number } | null = null;
  for (let k = 0; k < 36 * across; k++) {
    const [x, y] = [10 + (k % across) * 15, 70 + Math.floor(k / across) * 15];
    const far = Math.abs(x + w / 2 - middle) + Math.abs(y - 180) / 2;
    if (best && far >= best.far) continue;
    const q = { ...h, x, y };
    if (!hangHit(room, q, { blocks })) best = { h: q, far };
  }
  return best && best.h;
}

/** Moved along the wall by dx (the wood it was by moved). A sticker on something goes with that instead. */
export const shifted = (h: Hanging, dx: number): Hanging => (h.on || !dx ? h : { ...h, x: h.x + dx });

/** Turned `a` degrees; straight (0) keeps no tilt, as it is saved. */
export const tilted = ({ tilt: _, ...h }: Hanging, a: number): Hanging => (a ? { ...h, tilt: a } : h);

/** Its middle along the wall. */
export const middleOf = (h: Hanging) => h.x + hangSize(h).w / 2;
