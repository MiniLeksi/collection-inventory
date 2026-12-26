// One wall of a room: its bookcases, wall shelves and plinths, what is built into the room, and the floor (package
// P4b, carried over from the prototype's ROOMS, `boardsOf`, `wallW` and `stands`). Gives every board things can stand
// on, and every solid thing on the wall that nothing may cover.
import { boardsOfBookcase, shapeOf, type Board, type Bookcase } from './bookcase';
import type { Box } from './things';

export type RoomName = 'lib' | 'crypt';

/** A shelf on the wall, or a plinth: a stone stand on the floor for one big piece. */
export interface WallShelf {
  id: string;
  x: number;
  /** The top of the board. */
  y: number;
  w: number;
  name: string;
  /** Board thickness (22 when not given). */
  thickness?: number;
  plinth?: boolean;
}

/** How far the owner moved the window or tomb (`bay`) and the unpacking box (`box`) along the wall. */
export interface Built {
  bay: number;
  box: number;
}

/** The underside of the ceiling. */
export const CEILING = -480;
/** The floor of the room, where things on the floor stand. */
export const FLOOR = 838;
/** The floor in front of the furniture: how low the feet of a sitting figure may hang (spec FP10). */
export const FRONT = FLOOR + 24;
/** The free wall after the last bookcase. */
const END = 300;
/** The unpacking box, before the owner moves it. */
export const CRATE = { x: 1985, y: 738, w: 200, h: 100 };

interface BuiltShelf {
  id: string;
  x: number;
  y: number;
  w: number;
  c: number;
  name: string;
}

/** What is built into each room and cannot be taken away. */
export const ROOMS: Record<RoomName, { shelves: BuiltShelf[]; solid: Array<Box & { name: string }>; feet: [number, number]; hole: Box & { name: string }; mid: number }> = {
  lib: {
    shelves: [
      { id: 'sill', x: 830, y: 440, w: 240, c: 300, name: 'Window sill' },
      { id: 'chest', x: 860, y: 702, w: 240, c: 260, name: 'Chest' },
    ],
    solid: [
      { name: 'the window sill', x: 830, y: 440, w: 240, h: 24 },
      { name: 'the chest', x: 860, y: 702, w: 240, h: 136 },
    ],
    feet: [838, 1082],
    hole: { name: 'the window', x: 832, y: 86, w: 236, h: 354 },
    mid: 950,
  },
  crypt: {
    shelves: [{ id: 'tomb', x: 826, y: 690, w: 388, c: 300, name: 'Tomb' }],
    solid: [{ name: 'the tomb', x: 820, y: 690, w: 400, h: 148 }],
    feet: [798, 1202],
    hole: { name: 'the rose window', x: 866, y: 138, w: 308, h: 308 },
    mid: 1010,
  },
};

export interface Wall {
  room: RoomName;
  bookcases: readonly Bookcase[];
  shelves: readonly WallShelf[];
  built: Built;
}

/** How long the wall is: up to the end of the last thing on it. */
export function wallWidth(wall: Wall): number {
  const r = ROOMS[wall.room];
  return Math.max(
    wall.bookcases.length ? 0 : 1200,
    r.feet[1] + wall.built.bay + 40,
    CRATE.x + wall.built.box + CRATE.w + 40,
    ...wall.bookcases.map((c) => c.x + shapeOf(c).W + END),
    ...wall.shelves.map((b) => b.x + b.w + 30),
  );
}

/** How far down a wall shelf is solid: its board, or for a plinth all the way to the floor. */
export const depthOf = (b: WallShelf) => (b.plinth ? FLOOR - b.y : (b.thickness ?? 22));

/** Every board of the wall: the bookcases' rows, the built-in shelves, the floor, then the wall shelves. */
export function boardsOfWall(wall: Wall): Board[] {
  const r = ROOMS[wall.room];
  const { bay, box } = wall.built;
  const crate = CRATE.x + box;
  // Where nothing may stand on the floor, measured from the floor's left end (20). The prototype gives the strip
  // under the window or tomb in wall measures; kept as it is, so the rooms stay exactly as approved.
  const blocked: Array<readonly [number, number]> = [
    ...wall.bookcases.map((c) => [c.x - 20, c.x + shapeOf(c).W - 20] as const),
    [r.feet[0] + bay, r.feet[1] + bay],
    [crate - 24, crate + CRATE.w - 16],
    ...wall.shelves.filter((b) => b.plinth).map((b) => [b.x - 28, b.x + b.w - 12] as const),
  ];
  return [
    ...wall.bookcases.flatMap(boardsOfBookcase),
    ...r.shelves.map((s) => ({ ...s, x: s.x + bay })),
    { id: 'floor', x: 20, y: FLOOR, w: wallWidth(wall) - 40, c: 500, name: 'Floor', blocked },
    ...wall.shelves.map((b) => ({ ...b, c: Math.min(Math.max(b.y - 60, 190), b.y - CEILING - 14) })),
  ];
}

/** A solid thing on the wall, with the name used when something would cover it. */
export type Obstacle = Box & { id?: string; name: string };

/** Everything solid on the wall that nothing standing in the room may cover (posters are added by the caller). */
export function obstaclesOfWall(wall: Wall): Obstacle[] {
  const r = ROOMS[wall.room];
  return [
    ...wall.bookcases.map((c) => {
      const s = shapeOf(c);
      return { id: c.id, name: `“${c.name}”`, x: c.x, y: 60 + s.up, w: s.W, h: 788 - s.up };
    }),
    ...r.solid.map((s) => ({ ...s, x: s.x + wall.built.bay })),
    { name: 'the unpacking box', x: CRATE.x + wall.built.box, y: CRATE.y - 50, w: CRATE.w, h: 150 },
    ...wall.shelves.map((b) => ({ id: b.id, name: b.plinth ? 'a plinth' : 'a wall shelf', x: b.x - 8, y: b.y, w: b.w + 16, h: depthOf(b) })),
  ];
}
