// The wall walks along while a book is carried near its left or right edge (package P6 stage 2, spec M13; the
// prototype's `edges`: 70 pixels from the edge, 16 pixels every 24 ms). Runs on the browser's frames, at the same speed
// whatever their rate, and stops at either end of the wall.
import { overBoxAt } from './boxDrop';
import type { Point } from './gesture';

/** How close to the room's left or right edge the pointer walks the wall, in CSS pixels. */
export const EDGE_PX = 70;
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
    const way = room && at && !overBoxAt(root(), at, '') ? walkWay(room.getBoundingClientRect(), at) : 0;
    if (room && way) {
      const was = room.scrollLeft;
      room.scrollLeft += way * WALK_PX_PER_MS * Math.min(LONGEST_FRAME_MS, before ? now - before : 16);
      if (room.scrollLeft !== was) onWalk();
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
