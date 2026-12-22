// The wall walks along while a book is carried near its left or right edge (package P6 stage 2, spec M13; the
// prototype's `edges`: 70 pixels from the edge, 16 pixels every 24 ms). Runs on the browser's frames, at the same speed
// whatever their rate, and stops at either end of the wall. Zoomed in, the top and bottom edges do the same (spec Z4).
import { overBoxAt } from './boxDrop';
import { isTall } from './closer';
import type { Point } from './gesture';

/** How close to the room's left or right edge the pointer walks the wall, in CSS pixels. */
export const EDGE_PX = 70;
/** How close to its top or bottom edge, less: the shelves there are to be reached too. */
export const CLIMB_PX = 45;
/** How fast it walks: the prototype's 16 pixels every 24 ms. */
export const WALK_PX_PER_MS = 16 / 24;
/** A frame after a long pause (a hidden tab) walks no further than this. */
const LONGEST_FRAME_MS = 50;

/** Which way to walk for a pointer at `at` over a room at `r`: -1, 0 or 1. */
export function walkWay(r: Pick<DOMRect, 'left' | 'right' | 'top' | 'bottom'>, at: Point): -1 | 0 | 1 {
  if (at.y < r.top || at.y > r.bottom) return 0;
  if (at.x < r.left + EDGE_PX) return -1;
  return at.x > r.right - EDGE_PX ? 1 : 0;
}

/** Which way to go up (-1) or down (1) for a pointer at `at` over a room at `r`, or 0. */
export function climbWay(r: Pick<DOMRect, 'left' | 'right' | 'top' | 'bottom'>, at: Point): -1 | 0 | 1 {
  if (at.x < r.left || at.x > r.right || at.y < r.top || at.y > r.bottom) return 0;
  if (at.y < r.top + CLIMB_PX) return -1;
  return at.y > r.bottom - CLIMB_PX ? 1 : 0;
}

/** One step of `by` pixels towards the edge the pointer is near, if any. True when the wall moved. */
function walked(room: HTMLElement, { at, by }: { at: Point; by: number }): boolean {
  const r = room.getBoundingClientRect();
  const [way, climb] = [walkWay(r, at), isTall(room) ? climbWay(r, at) : 0];
  const [left, top] = [room.scrollLeft, room.scrollTop];
  if (way) room.scrollLeft += way * by;
  if (climb) room.scrollTop += climb * by;
  return room.scrollLeft !== left || room.scrollTop !== top;
}

/**
 * Walks the wall while the pointer (`last`) is near an edge, on the browser's frames, until stopped; `onWalk` is told
 * after each step, as the wall has moved under the pointer.
 */
export function edgeWalker(root: () => HTMLElement | null, { last, onWalk }: { last: { current: Point | null }; onWalk: () => void }) {
  let frame = 0;
  let before = 0;
  const step = (now: number) => {
    const room = root()?.querySelector<HTMLElement>('.room');
    const at = last.current;
    // Over the open unpacking box, beside the room, the wall stays: the owner is putting it there, not walking.
    if (room && at && !overBoxAt(root(), at, '')) {
      const by = WALK_PX_PER_MS * Math.min(LONGEST_FRAME_MS, before ? now - before : 16);
      if (walked(room, { at, by })) onWalk();
    }
    before = now;
    frame = requestAnimationFrame(step);
  };
  return {
    start: () => {
      cancelAnimationFrame(frame);
      before = 0;
      frame = requestAnimationFrame(step);
    },
    stop: () => cancelAnimationFrame(frame),
  };
}
