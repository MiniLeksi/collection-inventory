// Which saved places can be drawn (spec L3, plan section 4: "invalid is shown, not rewritten"). After two devices are
// merged, or an item is deleted, a saved place can be impossible. Such a thing is left out here and counted in the
// unpacking box; nothing is written, so every device shows the same and the saved room is left as it was.
import { Placer } from './place';
import type { Layout } from './support';
import type { Spots } from './things';

/** The highest pile looked into, as a guard against a loop in damaged data. */
const DEEPEST = 40;

/** How many things are under this one, down to a board; Infinity when it never reaches one. */
function depthOf(L: Layout, spots: Spots, id: string): number {
  let on = spots[id]!.on;
  for (let depth = 0; depth < DEEPEST; depth++) {
    if (L.board(on)) return depth;
    const below = spots[on];
    if (!below) break;
    on = below.on;
  }
  return Infinity;
}

/**
 * The places that can be drawn, and what was left out: what stands on nothing, and what would cover another thing,
 * the wood or the side of its bookcase. Of two on one spot the one lower in its pile stays, then the first by id.
 */
export function drawable(L: Layout, spots: Spots): { spots: Spots; hidden: string[] } {
  const depth = new Map(Object.keys(spots).map((id) => [id, depthOf(L, spots, id)]));
  const order = [...depth.keys()].sort((a, b) => depth.get(a)! - depth.get(b)! || (a < b ? -1 : 1));
  let shown: Spots = {};
  const hidden: string[] = [];
  for (const id of order) {
    const spot = spots[id]!;
    const held = !!L.board(spot.on) || !!shown[spot.on];
    const trial = { ...shown, [id]: spot };
    if (held && new Placer(L).fits(trial, [id])) shown = trial;
    else hidden.push(id);
  }
  return { spots: shown, hidden };
}
