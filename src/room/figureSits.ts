// Figures made to sit on the edge or to stand again, and how far one hangs down (spec FP8 and FP9, decision 207). Each is
// one action, so one Undo. Sitting always fits, as it takes less room; standing up needs the whole height again.
import { saved, type RoomState } from './actions';
import type { Act } from './editing';
import type { FigureKit } from './figureLooks';
import { allOf, because, farthest, onThem, refused, saidOfSizes } from './looksTogether';
import { relaid, withThings, type Why } from './relay';
import { rootOf, type Layout } from './support';
import { FIGURE_HANGS, looked, type Look, type Spots, type Thing } from './things';

/** How much hangs down when the picture does not say where it sits. */
const USUAL = 0.4;
const { min, max } = FIGURE_HANGS;

interface SitKit extends FigureKit {
  /** The share of its picture that hangs below the seat, or undefined when it has no picture or no seat in it. */
  seatOf: (id: string) => number | undefined;
}

/** How far it hangs down as saved, in %; 0 when it stands. */
export const hangOf = (look?: Look) => Math.round((look?.sit ?? 0) * 100);

/** The look of one made to sit, in the shape of its picture, or to stand. */
function seated(look: Look | undefined, { seat, ratio }: { seat: number; ratio?: number } | { seat: 0; ratio?: undefined }): Look {
  const { sit: _, ...rest } = look ?? {};
  return seat ? { ...rest, ...(ratio ? { ratio } : {}), sit: Math.round(seat * 100) / 100 } : rest;
}

const isEmpty = (look: Look) => !Object.keys(look).length;
const withLook = (looks: RoomState['looks'], id: string, look: Look): Record<string, Look> => {
  const { [id]: _, ...others } = looks ?? {};
  return isEmpty(look) ? others : { ...others, [id]: look };
};

/** Its shelf with this one looking so, or why that cannot be. In the unpacking box there is nothing in its way. */
function tried(L: Layout, spots: Spots, thing: Thing): { spots: Spots } | { why: Why } {
  if (!spots[thing.id]) return { spots };
  return relaid(L, spots, { board: rootOf(L, spots, thing.id)[0], things: new Map([[thing.id, thing]]) });
}

interface Told {
  all: number;
  /** How many stay sitting for want of room, and why. */
  left: number;
  why?: Why;
  sits: boolean;
}

function saidOfSeats({ all, left, why, sits }: Told): string {
  if (all === 1 && left) return `There is no room for it to stand: ${because(why!, 1)}.`;
  if (all === 1) return sits ? 'It sits on the edge.' : 'It stands again.';
  const now = sits ? 'sit on the edge' : 'stand again';
  if (!left) return `${allOf(all)} ${now}.`;
  if (left === all) return 'There is no room for them to stand.';
  return `${all - left} of ${all} ${all - left === 1 ? 'stands again' : now}. There is no room for the other${left === 1 ? ' one' : 's'} to stand.`;
}

/** The figures among them on the edge, or standing again; one without room for its whole height stays sitting. */
export const sitAll = ({ ids, sits, bases, ratioOf, seatOf }: SitKit & { ids: readonly string[]; sits: boolean }): Act =>
  onThem(ids.filter((id) => bases.get(id)?.shape === 'figure'), (L, state, { all }) => {
    const things = new Map<string, Thing>();
    let [spots, looks, left] = [state.spots, state.looks, 0];
    let why: Why | undefined;
    for (const id of all.filter((k) => !!state.looks?.[k]?.sit !== sits)) {
      const look = seated(looks?.[id], sits ? { seat: seatOf(id) ?? USUAL, ratio: ratioOf(id) } : { seat: 0 });
      const thing = looked(bases.get(id)!, look);
      const r = tried(withThings(L, things), spots, thing);
      if ('why' in r) [why, left] = [r.why, left + 1];
      else {
        [spots, looks] = [r.spots, withLook(looks, id, look)];
        things.set(id, thing);
      }
    }
    if (!things.size && !left) return refused(state, '');
    const say = saidOfSeats({ all: all.length, left, why, sits });
    return things.size ? saved(withThings(L, things), { ...state, spots, looks, push: '' }, say) : refused(state, say);
  });

/** How far one that sits hangs down, in % of its height; raised without room, as far as it can. */
export const hangBy = ({ id, percent, bases }: Pick<FigureKit, 'bases'> & { id: string; percent: number }): Act =>
  onThem([id], (L, state) => {
    const [look, base] = [state.looks?.[id], bases.get(id)];
    const [now, want] = [hangOf(look), Math.max(min, Math.min(max, Math.round(percent)))];
    if (!base || !now || now === want) return refused(state, '');
    const r = farthest(Math.abs(want - now), (n) => {
      const sat = seated(look, { seat: (now + Math.sign(want - now) * n) / 100 });
      const thing = looked(base, sat);
      const t = tried(L, state.spots, thing);
      return 'why' in t ? t : { got: { spots: t.spots, look: sat, thing } };
    });
    const say = saidOfSizes({ all: 1, short: r.got && hangOf(r.got.look) === want ? 0 : 1, why: r.why, changed: !!r.got });
    if (!r.got) return refused(state, say);
    const { spots, look: sat, thing } = r.got;
    return saved(withThings(L, new Map([[id, thing]])), { ...state, spots, looks: withLook(state.looks, id, sat), push: '' }, say);
  });
