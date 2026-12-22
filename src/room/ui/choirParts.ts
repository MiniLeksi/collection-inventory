// Where the parts of an open case stand when it is taken apart (spec CH8 and CH17): the back, the discs, the booklet and
// the lid in a row. One disc stands as the prototype had it; more share a little more room and overlap, and the whole
// row is drawn smaller, so it is never wider than with one disc (spec CH9).

/** From one part to the next, in case widths. */
const STEP = 0.86;
/** From one disc to the next, and the most room all the further discs take together. */
const DISC_STEP = 0.5;
const DISC_ROOM = 1.7;

/** The middle of each part from the middle of the row, in case widths, and how much smaller the row is drawn. */
export function partsApart(discs: number): { places: number[]; scale: number } {
  const room = Math.min((discs - 1) * DISC_STEP, DISC_ROOM);
  const width = 3 * STEP + room;
  const disc = (i: number) => STEP + (discs > 1 ? (room * i) / (discs - 1) : 0);
  const from = [0, ...Array.from({ length: discs }, (_, i) => disc(i)), 2 * STEP + room, width];
  return { places: from.map((x) => x - width / 2), scale: (3 * STEP + 1) / (width + 1) };
}
