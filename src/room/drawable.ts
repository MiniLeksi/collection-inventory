// Which saved places can be drawn (spec L3, plan section 4: "invalid is shown, not rewritten"). After two devices are
// merged, or an item is deleted, a saved place can be impossible. Such a thing is left out here and counted in the
// unpacking box; nothing is written, so every device shows the same and the saved room is left as it was.
// Each place is checked only against the things standing near it (package P5b, spec L11), so 2,000 books take about
// as long per book as 20 do; the answer is the same as checking against every other thing (drawable.test.ts).
import { Placer } from './place';
import { rootOf, type Layout } from './support';
import { overlaps, type Box, type Spot, type Spots } from './things';

/** The highest pile looked into, as a guard against a loop in damaged data. */
const DEEPEST = 40;
/** The width of one stretch of wall in the index, in the room's units: about seven standing books. */
const STRETCH = 200;
/** A thing wider than this many stretches (only damaged sizes are) is checked against everything, and everything against it. */
const WIDEST = 50;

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
 * The things already shown, by the stretches of wall they cover. Two things that overlap share a stretch, since
 * `overlaps` needs them to cover more than one unit of the same width; so the things near a box are all it can cover.
 */
class Nearby {
  private readonly stretches = new Map<number, string[]>();
  private readonly wide: string[] = [];

  /** The stretches a box covers, or null when there are too many to list. */
  private static of(box: Box): number[] | null {
    const [first, last] = [Math.floor(box.x / STRETCH), Math.floor((box.x + box.w) / STRETCH)];
    if (!(last - first <= WIDEST)) return null; // also catches a size that is not a number
    return Array.from({ length: last - first + 1 }, (_, i) => first + i);
  }

  add(id: string, box: Box): void {
    const stretches = Nearby.of(box);
    if (!stretches) this.wide.push(id);
    for (const s of stretches ?? []) {
      const here = this.stretches.get(s);
      if (here) here.push(id);
      else this.stretches.set(s, [id]);
    }
  }

  /** Every thing that may overlap the box: those sharing a stretch with it, and the very wide ones; null for all. */
  around(box: Box): Set<string> | null {
    const stretches = Nearby.of(box);
    if (!stretches) return null;
    return new Set([...this.wide, ...stretches.flatMap((s) => this.stretches.get(s) ?? [])]);
  }
}

/** The things shown that `ids` stand on, down to the board, with those things themselves: all a box is worked out from. */
function withWhatHoldsThem(shown: Spots, ids: Iterable<string>): Record<string, Spot> {
  const out: Record<string, Spot> = {};
  for (const id of ids) for (let k = id; shown[k] && !out[k]; k = shown[k]!.on) out[k] = shown[k]!;
  return out;
}

/**
 * Placer.fits for one thing among things already shown, given their solid boxes, which never change once they are
 * shown: what they stand on is shown too, and stays (decision 162). The same answer as `fits` on the shown things
 * `others` with the thing added (drawable.test.ts), without working out their boxes again for every thing tried.
 */
function fitsAmong(placer: Placer, { shown, solids }: { shown: Spots; solids: ReadonlyMap<string, Box> }, { spot, box, others }: { spot: Spot; box: Box; others: Iterable<string> }): boolean {
  const { L } = placer;
  const B = L.board(rootOf(L, shown, spot.on)[0])!; // what it stands on is shown, so this is where `fits` ends too
  if (B.bookcase && !placer.inside(B, box)) return false;
  for (const k of others) if (overlaps(box, solids.get(k)!)) return false;
  return !!B.bookcase || !L.obstacles.some((o) => overlaps(box, o));
}

/**
 * The places that can be drawn, and what was left out: what stands on nothing, and what would cover another thing,
 * the wood or the side of its bookcase. Of two on one spot the one lower in its pile stays, then the first by id.
 */
export function drawable(L: Layout, spots: Spots): { spots: Spots; hidden: string[] } {
  const depth = new Map(Object.keys(spots).map((id) => [id, depthOf(L, spots, id)]));
  const order = [...depth.keys()].sort((a, b) => depth.get(a)! - depth.get(b)! || (a < b ? -1 : 1));
  const placer = new Placer(L);
  const nearby = new Nearby();
  const shown: Record<string, Spot> = {};
  const solids = new Map<string, Box>();
  const hidden: string[] = [];
  for (const id of order) {
    const spot = spots[id]!;
    if (!L.board(spot.on) && !shown[spot.on]) {
      hidden.push(id);
      continue;
    }
    const box = placer.solid({ ...withWhatHoldsThem(shown, [spot.on]), [id]: spot }, id);
    // Only the things near it: whatever it could cover shares a stretch of wall with it. Their boxes are known already,
    // so what they stand on is not needed to work them out (decision 162).
    const others = nearby.around(box) ?? Object.keys(shown);
    if (!fitsAmong(placer, { shown, solids }, { spot, box, others })) {
      hidden.push(id);
      continue;
    }
    shown[id] = spot;
    solids.set(id, box);
    nearby.add(id, box);
  }
  return { spots: shown, hidden };
}
