// The Crypt before the owner has arranged anything (spec CR3, decision 163): the approved prototype's furniture, without
// its decorations for now, and every figure and Pop put on it, one after the other, on the first place the room's own
// rules let it stand. Nothing is saved: the same things give the same room on every device.
import { DEFAULT_ROWS, rowBoardId, type Board, type Bookcase, type ShelfRow } from './bookcase';
import { Placer } from './place';
import type { Layout } from './support';
import { sizeOf, type Spot, type Spots, type Thing } from './things';
import type { Built, WallShelf } from './wall';

const rows = (heights: readonly number[], thickness = 14): ShelfRow[] => heights.map((height, i) => ({ id: `s${i + 1}`, height, thickness }));
const TALL = rows([152, 152, 152, 152, 152, 236]);
/** The graves: three compartments in each of the two lower rows. */
const GRAVES = ['s2', 's3'].flatMap((row, j) => [0, 1, 2].map((i) => ({ id: `k2d${j * 3 + i + 1}`, x: 184 + i * 196, thickness: 12, from: row, to: row })));

/** The approved prototype's Crypt: its cases, the plinth and the Crypt shelf. */
export const FIRST_CRYPT: { bookcases: readonly Bookcase[]; shelves: readonly WallShelf[]; built: Built } = {
  /** How far the tomb and the unpacking box stand along the wall. */
  built: { bay: 130, box: 1095 },
  bookcases: [
    { id: 'k0', x: 0, name: 'Behind glass', shape: 'glass', width: 560 },
    { id: 'k1', x: 1400, name: 'The undead', shape: 'coffin', width: 560 },
    { id: 'k2', x: 2130, name: 'Pop graves', shape: 'stone', width: 772, rows: [{ id: 's1', height: 140, thickness: 14 }, { id: 's2', height: 236, thickness: 14 }, { id: 's3', height: 236, thickness: 16 }], dividers: GRAVES },
    { id: 'k3', x: 3400, name: 'The gallery', shape: 'glass', width: 860, rows: TALL },
    { id: 'k4', x: 4480, name: 'The vault', shape: 'stone', width: 860, rows: TALL },
  ],
  shelves: [
    { id: 'p1', x: 726, y: 650, w: 170, name: 'Plinth', plinth: true },
    { id: 'w8', x: 3080, y: 520, w: 220, name: 'Crypt shelf' },
  ],
};

/** How far along a board a thing is tried again after it did not fit. */
const STEP = 8;
/** A board with less than this left is full: nothing is tried on it again. */
const SMALLEST = 40;

/** The first place along a board, from `from`, where the rules let a thing of width `w` stand; null when there is none. */
function firstFit(placer: Placer, spots: Spots, { id, board, from, w }: { id: string; board: Board; from: number; w: number }): Spot | null {
  for (let x = from; x + w <= board.w; x += STEP) {
    const tried: Spot = { on: board.id, x, pose: 'stand' };
    if (placer.fits({ ...spots, [id]: tried }, [id])) return tried;
  }
  return null;
}

/** Where each thing stands, in the order given: the first board and place the rules accept; what finds none is left out. */
export function fillCrypt(layout: Layout, things: readonly Thing[]): Spots {
  const placer = new Placer(layout);
  const named = FIRST_CRYPT.bookcases.flatMap((c) => (c.rows ?? DEFAULT_ROWS).map((r) => rowBoardId(c.id, r.id)));
  const boards = [...named, ...FIRST_CRYPT.shelves.map((s) => s.id)].flatMap((id) => layout.board(id) ?? []);
  const filled = new Map<string, number>(); // how far along each board is taken
  let spots: Spots = {};
  let first = 0; // the boards before it are full
  for (const thing of things) {
    const [w] = sizeOf(thing, { pose: 'stand' });
    for (let b = first; b < boards.length; b++) {
      const board = boards[b]!;
      const spot = firstFit(placer, spots, { id: thing.id, board, from: filled.get(board.id) ?? 0, w });
      filled.set(board.id, spot ? spot.x + w : board.w); // none: nothing more fits here
      if (!spot) continue;
      spots = { ...spots, [thing.id]: spot };
      break;
    }
    while (first < boards.length && (filled.get(boards[first]!.id) ?? 0) + SMALLEST > boards[first]!.w) first++;
  }
  return spots;
}
