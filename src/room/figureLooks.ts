// The size of figures and Pops, and a Pop in or out of its box (spec FP2 to FP7, decisions 203 and 204), for one or for
// all that are chosen. Each is one action, so one Undo. How a shelf makes room is relay.ts, as for books.
import { saved, type RoomState } from './actions';
import type { Act } from './editing';
import { allOf, because, byShelf, farthest, onThem, refused, saidOfSizes } from './looksTogether';
import { relaid, withThings, type Why } from './relay';
import { onTop, rootOf, type Layout } from './support';
import { FIGURE_SCALE, looked, posed, type Look, type Spots, type Thing } from './things';

const { min, max, step } = FIGURE_SCALE;

/** What a new size needs to know: each at its first size, and the shape of its picture once that has been seen. */
export interface FigureKit {
  bases: ReadonlyMap<string, Thing>;
  /** Width by height, or undefined when it has no picture. */
  ratioOf: (id: string) => number | undefined;
}

const toStep = (percent: number) => Math.round(percent / step) * step;
/** The size as saved, in %. */
export const percentOf = (look?: Look) => Math.round((look?.k || 1) * 100);

/** The look of one with its size `part` of the way (0 to 1) from what it is to `want`, and its picture's own shape. */
function resized({ look, base, ratio }: { look?: Look; base: Thing; ratio?: number }, want: number, part: number): Look {
  const now = percentOf(look);
  const shape = ratio && base.shape === 'figure' ? { ratio } : {};
  return { ...look, ...shape, k: toStep(now + (want - now) * part) / 100 };
}

interface Scaling extends FigureKit {
  want: number;
}

/** Those on one shelf as near to the size wanted as all of them can be, and what stopped them. */
function scaledOn(L: Layout, { spots, looks }: Pick<RoomState, 'spots' | 'looks'>, { board, ids, want, bases, ratioOf }: Scaling & { board: string; ids: readonly string[] }) {
  const steps = Math.ceil(Math.max(...ids.map((id) => Math.abs(want - percentOf(looks?.[id])))) / step);
  if (!steps) return { got: undefined, why: undefined };
  return farthest(steps, (n) => {
    const now = new Map(ids.map((id) => [id, resized({ look: looks?.[id], base: bases.get(id)!, ratio: ratioOf(id) }, want, n / steps)]));
    const things = new Map(ids.map((id) => [id, looked(bases.get(id)!, now.get(id))]));
    const r = relaid(L, spots, { board, things });
    return 'spots' in r ? { got: { spots: r.spots, things, looks: now } } : r;
  });
}

/** One size for all of them, 50 to 200 %; on a shelf without room for that, as far as all of them on it can go. */
export const scaleAll = ({ ids, percent, bases, ratioOf }: FigureKit & { ids: readonly string[]; percent: number }): Act =>
  onThem(ids.filter((id) => bases.has(id)), (L, state, { shelved, all }) => {
    const want = Math.max(min, Math.min(max, toStep(percent)));
    const things = new Map<string, Thing>();
    const looks: Record<string, Look> = { ...state.looks };
    let [spots, why] = [state.spots, undefined as Why | undefined];
    const other = (id: string) => percentOf(state.looks?.[id]) !== want;
    for (const [board, on] of byShelf(L, spots, shelved.filter(other))) {
      const r = scaledOn(withThings(L, things), { spots, looks: state.looks }, { board, ids: on, want, bases, ratioOf });
      why = r.why ?? why;
      if (!r.got) continue;
      spots = r.got.spots;
      for (const [id, look] of r.got.looks) looks[id] = look;
      for (const [id, thing] of r.got.things) things.set(id, thing);
    }
    for (const id of all) if (!state.spots[id] && other(id)) looks[id] = resized({ look: looks[id], base: bases.get(id)!, ratio: ratioOf(id) }, want, 1);
    const changed = all.some((id) => looks[id] !== state.looks?.[id]);
    const say = saidOfSizes({ all: all.length, short: all.filter((id) => percentOf(looks[id]) !== want).length, why, changed });
    return changed ? saved(withThings(L, things), { ...state, spots, looks, push: '' }, say) : refused(state, say);
  });

const isBoxed = (spots: Spots, id: string) => !spots[id]!.view;

type Placed = { spots: Spots } | { why: Why };

/** Out of its box, smaller, in the middle of where the box was: that always fits, unless something stands on the box. */
function takenOut(L: Layout, spots: Spots, id: string): Placed {
  if (onTop(spots, id).length) return { why: 'across' };
  const s = spots[id]!;
  const [boxed, loose] = L.thing(id).views!;
  const x = s.x + ((boxed!.w - loose!.w) * (L.thing(id).scale ?? 1)) / 2;
  return { spots: { ...spots, [id]: { ...posed({ ...s, view: 1 }), on: s.on, x } } };
}

/** Back in its box, the others on that shelf making room for it, or why that cannot be. */
function putBack(L: Layout, spots: Spots, id: string): Placed {
  return relaid(L, spots, { board: rootOf(L, spots, id)[0], hows: new Map([[id, posed({ ...spots[id]!, view: 0 })]]) });
}

interface Boxes {
  all: number;
  /** How many stayed as they were, and why. */
  left: number;
  why?: Why;
  out: boolean;
}

function saidOfBox({ left, out, why }: Boxes): string {
  if (!left) return out ? 'It is out of its box.' : 'It is back in its box.';
  return out ? 'Something stands on its box. Move that first.' : `There is no room for its box: ${because(why!, 1)}.`;
}

function saidOfBoxes(boxes: Boxes): string {
  const { all, left, out } = boxes;
  if (all === 1) return saidOfBox(boxes);
  const where = out ? 'out of their boxes' : 'back in their boxes';
  if (!left) return `${allOf(all)} are ${where}.`;
  if (left === all) return out ? 'Something stands on their boxes. Move that first.' : 'There is no room for their boxes where they stand.';
  return `${all - left} of ${all} ${all - left === 1 ? 'is' : 'are'} ${where}. ${out ? 'Something stands on the others.' : 'There is no room for the other boxes.'}`;
}

/** The Pops among them out of their boxes, or back in; one with something on its box stays in, one without room stays out. */
export const boxAll = ({ ids, out }: { ids: readonly string[]; out: boolean }): Act =>
  onThem(ids, (L, state, { shelved }) => {
    const pops = shelved.filter((id) => L.thing(id).views);
    let [spots, why, left] = [state.spots, undefined as Why | undefined, 0];
    for (const id of pops.filter((k) => isBoxed(spots, k) === out)) {
      const r = out ? takenOut(L, spots, id) : putBack(L, spots, id);
      if ('spots' in r) spots = r.spots;
      else [why, left] = [r.why, left + 1];
    }
    if (spots === state.spots && !left) return refused(state, '');
    const say = saidOfBoxes({ all: pops.length, left, out, why });
    return spots === state.spots ? refused(state, say) : saved(L, { ...state, spots, push: '' }, say);
  });
