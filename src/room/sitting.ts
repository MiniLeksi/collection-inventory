// A figure that sits on the edge of a shelf (spec FP8 to FP10, decision 207): how far its picture hangs down, the box it
// is drawn in, and the seat looked for in a picture. For the room rules it is only as high as what is above the edge
// (sizeOf in things.ts); what hangs down is in front of everything and stands in nobody's way. Pure.
import type { Box, Thing } from './things';
import { FIGURE_HANGS } from './things';
import { FRONT } from './wall';

interface Drawn {
  /** The room it takes on its shelf. */
  box: Box;
  /** How large its picture is. */
  size: Pick<Thing, 'w' | 'h'>;
  drop?: number;
}

/** How far the picture goes below the shelf, no lower than the floor in front of it; undefined when nothing hangs. */
export function dropOf({ box, size }: Drawn): number | undefined {
  const hangs = size.h - box.h;
  return hangs > 0.01 ? Math.min(hangs, Math.max(0, FRONT - box.y - box.h)) : undefined;
}

/** Where its picture is on the wall: its box, or for one that sits its whole height, down over the edge. */
export const drawnBox = ({ box, size, drop }: Drawn): Box => (drop === undefined ? box : { ...box, y: box.y + box.h + drop - size.h, h: size.h });

/** Legs are narrower than this share of the widest place. */
const LEGS = 0.6;

/**
 * The share of a picture that hangs below the seat, from how wide it is in each of its rows, top to bottom: under the
 * lowest place that is still wide there are only legs. Undefined when nothing hangs, as in a photo with its background.
 */
export function seatIn(widths: readonly number[]): number | undefined {
  const most = Math.max(0, ...widths);
  if (!most) return undefined;
  const seat = widths.findLastIndex((w) => w >= most * LEGS);
  const share = (widths.length - 1 - seat) / widths.length;
  return share * 100 >= FIGURE_HANGS.min && share * 100 <= FIGURE_HANGS.max ? share : undefined;
}
