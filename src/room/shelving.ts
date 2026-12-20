// The Library before the owner has arranged anything (spec L2, decision 131): the approved room's three bookcases,
// one more for every four shelves the books still need, and the books put on them left to right in the order given.
// Nothing is saved: the same books give the same room on every device.
import { DEFAULT_ROWS, rowBoardId, shapeOf, type Bookcase } from './bookcase';
import { sizeOf, type Spot, type Thing } from './things';

const APPROVED: readonly Bookcase[] = [
  { id: 'c1', x: 0, name: 'By the window' },
  { id: 'c2', x: 1100, name: 'Late nights' },
  { id: 'c3', x: 2420, name: 'By the door' },
];
/** From one added bookcase to the next: 820 of bookcase and 100 of wall, as between the approved ones. */
const STEP = 920;

/** The i-th bookcase of a first Library, counting from 0. */
function bookcase(i: number): Bookcase {
  return APPROVED[i] ?? { id: `c${i + 1}`, x: APPROVED[2]!.x + (i - 2) * STEP, name: `Bookcase ${i + 1}` };
}

export interface ToShelve {
  thing: Thing;
  faceOut: boolean;
}

export interface Shelved {
  bookcases: Bookcase[];
  spots: Record<string, Spot>;
}

/** Books on the shelves in order: a shelf is filled left to right, then the next one down, then the next bookcase. */
export function shelve(books: readonly ToShelve[]): Shelved {
  const width = shapeOf(APPROVED[0]!).w;
  const rows = DEFAULT_ROWS.length;
  const spots: Record<string, Spot> = {};
  let shelf = 0;
  let x = 0;
  for (const { thing, faceOut } of books) {
    const pose = faceOut ? 'face' : 'stand';
    const [w] = sizeOf(thing, { pose });
    if (x + w > width) [shelf, x] = [shelf + 1, 0];
    spots[thing.id] = { on: rowBoardId(bookcase(Math.floor(shelf / rows)).id, DEFAULT_ROWS[shelf % rows]!.id), x, pose };
    x += w;
  }
  const count = Math.max(APPROVED.length, Math.floor(shelf / rows) + 1);
  return { bookcases: Array.from({ length: count }, (_, i) => bookcase(i)), spots };
}
