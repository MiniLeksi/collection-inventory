// The look of several chosen books changed at once (spec K13 to K16, decision 202): one thickness, one height, one pose
// and one pair of colours for all of them, and back to how they came. Each is one action, so one Undo. How a shelf makes
// room is relay.ts. Those waiting in the unpacking box take part, except in how they stand; those gone are left out.
import { pose, saved, type Outcome, type RoomState } from './actions';
import type { Paint } from './bookLooks';
import { layoutFor } from './carpentry';
import { withLooks } from './dye';
import type { Act } from './editing';
import { actedHere } from './home';
import { sameValue } from './parts';
import { isLoaded, relaid, withThings, type Why } from './relay';
import { clampSize } from './size';
import { bridges, legsOf, rootOf, type Layout } from './support';
import { posed, type Look, type Pose, type Spots, type Thing } from './things';

/** Said when all of them went elsewhere a moment ago. */
export const NONE_HERE = 'They are no longer here, so nothing changed.';

/** What stopped it: said of one, then of several. */
const BECAUSE: Record<Why, readonly [string, string]> = {
  full: ['there is no more room on its shelf', 'there is no more room on their shelf'],
  tall: ['the shelf above it is in the way', 'the shelf above them is in the way'],
  across: ['something lies across the top of it', 'something lies across the top of them'],
  tip: ['it would not stand firm any more', 'what lies on them would fall'],
};
export const because = (why: Why, n: number) => BECAUSE[why][n === 1 ? 0 : 1];

export const refused = (state: RoomState, say: string): Outcome => ({ state, say, changed: false });
export const allOf = (n: number) => (n === 2 ? 'Both' : `All ${n}`);
const changedAll = (n: number) => (n === 1 ? 'Changed.' : `${allOf(n)} are changed.`);

/** An action on those of them that are here: on the shelves, or in the box. */
export const onThem = (ids: readonly string[], f: (L: Layout, state: RoomState, here: { shelved: string[]; all: string[] }) => Outcome): Act => (home) => {
  const { state } = home.here;
  const boxed = new Set(state.box);
  const shelved = ids.filter((id) => state.spots[id]);
  const all = ids.filter((id) => state.spots[id] || boxed.has(id));
  const o = all.length ? f(layoutFor(home.here), state, { shelved, all }) : refused(state, NONE_HERE);
  return { home: actedHere(home, o.state), say: o.say, changed: o.changed };
};

/** The chosen ones by the shelf they stand on, also those on something else there, in the order they stand. */
export function byShelf(L: Layout, spots: Spots, ids: readonly string[]): Map<string, string[]> {
  const out = new Map<string, string[]>();
  for (const id of ids.toSorted((p, q) => spots[p]!.x - spots[q]!.x)) {
    const [board] = rootOf(L, spots, id);
    out.set(board, [...(out.get(board) ?? []), id]);
  }
  return out;
}

/** The largest number from 1 to `most` that works, found by halving, with what it gave, and what stopped it going further. */
export function farthest<T>(most: number, attempt: (n: number) => { got: T } | { why: Why }): { got?: T; n: number; why?: Why } {
  const all = attempt(most);
  if ('got' in all) return { got: all.got, n: most };
  let best: { got?: T; n: number; why: Why } = { n: 0, why: all.why };
  let stop = most;
  while (stop - best.n > 1) {
    const n = (best.n + stop) >> 1;
    const tried = attempt(n);
    if ('got' in tried) best = { ...best, got: tried.got, n };
    else [best, stop] = [{ ...best, why: tried.why }, n];
  }
  return best;
}

interface Resize {
  key: 'w' | 'h';
  want: number;
}

/** Those on one shelf as near to the size wanted as all of them can be. */
function resizedOn(L: Layout, spots: Spots, { board, ids, key, want }: Resize & { board: string; ids: readonly string[] }) {
  const size = (id: string) => L.thing(id)[key];
  const steps = Math.max(...ids.map((id) => Math.abs(want - size(id))));
  if (!steps) return { got: undefined, why: undefined };
  return farthest(Math.ceil(steps), (n) => {
    const things = new Map(ids.map((id): [string, Thing] => [id, { ...L.thing(id), [key]: Math.round(size(id) + ((want - size(id)) * n) / Math.ceil(steps)) }]));
    const r = relaid(L, spots, { board, things });
    return 'spots' in r ? { got: { spots: r.spots, things } } : r;
  });
}

export function saidOfSizes({ all, short, why, changed }: { all: number; short: number; why?: Why; changed: boolean }): string {
  if (!short) return changed ? changedAll(all) : '';
  const they = all === 1 ? 'It' : 'They';
  if (!changed) return `${they} cannot go any further: ${because(why!, all)}.`;
  const rest = short === all ? they : `${all - short} of ${all} ${all - short === 1 ? 'is' : 'are'} changed. The others`;
  return `${rest} went as far as ${they.toLowerCase()} could: ${because(why!, all)}.`;
}

/** Every shelf with some of them laid out again: who is another size now, where all stand, and what stopped some short. */
function resizedShelves(L: Layout, state: RoomState, { shelved, key, want }: Resize & { shelved: readonly string[] }) {
  const changed = new Map<string, Thing>();
  let [now, spots, why] = [L, state.spots, undefined as Why | undefined];
  for (const [board, ids] of byShelf(L, spots, shelved)) {
    const r = resizedOn(now, spots, { board, ids, key, want });
    why = r.why ?? why;
    if (!r.got) continue;
    spots = r.got.spots;
    for (const [id, thing] of r.got.things) if (thing[key] !== L.thing(id)[key]) changed.set(id, thing);
    now = withThings(L, changed);
  }
  return { changed, spots, why };
}

/** One thickness (`w`) or height (`h`) for all; on a shelf without room for that, as far as all of them on it can go. */
export const resizeAll = ({ ids, key, want: asked }: { ids: readonly string[] } & Resize): Act =>
  onThem(ids, (L, state, { shelved, all }) => {
    const want = clampSize(key, asked);
    const { changed, spots, why } = resizedShelves(L, state, { shelved, key, want });
    for (const id of all) if (!state.spots[id] && L.thing(id)[key] !== want) changed.set(id, { ...L.thing(id), [key]: want });
    const end = withThings(L, changed);
    const say = saidOfSizes({ all: all.length, short: all.filter((id) => end.thing(id)[key] !== want).length, why, changed: changed.size > 0 });
    if (!changed.size) return refused(state, say);
    const looks = { ...state.looks };
    for (const [id, thing] of changed) looks[id] = { ...looks[id], [key]: thing[key] };
    return saved(end, { ...state, spots, looks, push: '' }, say);
  });

const STAND: Record<Pose, string> = { stand: 'stand upright now', face: 'show their covers now', flat: 'lie flat now' };
const STANDS: Record<Pose, string> = { stand: 'stands upright now', face: 'shows its cover now', flat: 'lies flat now' };

function saidOfPoses({ all, left, to }: { all: number; left: number; to: Pose }): string {
  const did = all - left;
  if (left) return `${did} of ${all} ${(did === 1 ? STANDS : STAND)[to]}. There is no room for the others.`;
  return all === 1 ? `It ${STANDS[to]}.` : `${allOf(all)} ${STAND[to]}.`;
}

/** Those on one shelf that stand on it with nothing on them, from the left as many as fit in this pose. */
function posedOn(L: Layout, spots: Spots, { board, ids, to }: { board: string; ids: readonly string[]; to: Pose }): Spots {
  const free = ids.filter((id) => spots[id]!.on === board && spots[id]!.pose !== to && !isLoaded(L, spots, id) && !bridges(L, spots).some((k) => legsOf(L, spots, k).some((q) => q.k === id)));
  if (!free.length) return spots;
  const { got } = farthest(free.length, (n) => {
    const r = relaid(L, spots, { board, hows: new Map(free.slice(0, n).map((id) => [id, posed({ ...spots[id]!, pose: to, angle: 0 })])) });
    return 'spots' in r ? { got: r.spots } : r;
  });
  return got ?? spots;
}

/** How high in its pile a thing is: 0 on the shelf itself. */
const depth = (spots: Spots, id: string): number => (spots[spots[id]!.on] ? 1 + depth(spots, spots[id]!.on) : 0);

/** All upright, cover out or lying flat, each on its own shelf, as many as there is room for. */
export const poseAll = ({ ids, pose: to }: { ids: readonly string[]; pose: Pose }): Act =>
  onThem(ids, (L, state, { shelved }) => {
    const others = () => shelved.filter((id) => now.spots[id]!.pose !== to);
    let now = state;
    if (!others().length) return refused(state, '');
    for (const [board, on] of byShelf(L, state.spots, shelved)) now = { ...now, spots: posedOn(L, now.spots, { board, ids: on, to }) };
    // What lies on another, or carries something, one by one from the top of the pile, as for one book.
    for (const id of others().toSorted((p, q) => depth(state.spots, q) - depth(state.spots, p))) {
      const one = pose(L, now, { id, change: { pose: to, angle: 0 } });
      if (one.changed) now = one.state;
    }
    if (now === state || now.spots === state.spots) return refused(state, 'There is no room for that where they stand.');
    return saved(L, { ...now, push: '' }, saidOfPoses({ all: shelved.length, left: others().length, to }));
  });

/** All upside down; when all are already, all the right way up. */
export const flipAll = ({ ids }: { ids: readonly string[] }): Act =>
  onThem(ids, (L, state, { shelved }) => {
    if (!shelved.length) return refused(state, NONE_HERE);
    const flipped = !shelved.every((id) => state.spots[id]!.flipped);
    const spots = { ...state.spots };
    for (const id of shelved) spots[id] = { ...posed({ ...spots[id]!, flipped }), on: spots[id]!.on, x: spots[id]!.x };
    return saved(L, { ...state, spots, push: '' }, `They are ${flipped ? 'upside down' : 'the right way up'} now.`);
  });

/** The colours of all of them; an empty value takes theirs away. */
export const paintAll = ({ ids, change }: { ids: readonly string[]; change: Pick<Paint, 'colour' | 'ink'> }): Act =>
  onThem(ids, (_L, state, { all }) => {
    const looks = withLooks(state.looks, all, (look) => Object.fromEntries(Object.entries({ ...look, ...change }).filter(([, v]) => v !== '')) as Look);
    return sameValue(looks, state.looks ?? {}) ? refused(state, '') : { state: { ...state, looks, push: '' }, say: changedAll(all.length), changed: true };
  });

/** What is left of a look when there is no room for the first size. */
const SIZES = ['w', 'h', 'k', 'ratio', 'sit'] as const;
/** Only what says how much room it takes. */
const onlySize = (look: Look): Look => Object.fromEntries(SIZES.flatMap((k) => (look[k] ? [[k, look[k]]] : [])));

function saidOfPlain(all: number, kept: number): string {
  if (all === 1) return kept ? 'It keeps its size: there is no room for its old one.' : 'It looks as it did at first.';
  return kept ? `The old look is back, but ${kept} keep their size: there is no room for their old one.` : 'They look as they did at first.';
}

/** All as they came: first size, colours, words and spine. On a shelf without room for that, all but their size. */
export const plainAll = ({ ids, bases }: { ids: readonly string[]; bases: ReadonlyMap<string, Thing> }): Act =>
  onThem(ids, (L, state, { shelved, all }) => {
    const own = (id: string) => !!state.looks?.[id] && bases.has(id);
    if (!all.some(own)) return refused(state, '');
    const back = new Map<string, Thing>();
    const keep = new Set<string>();
    let spots = state.spots;
    for (const [board, on] of byShelf(L, spots, shelved.filter(own))) {
      const things = new Map(on.map((id) => [id, bases.get(id)!]));
      const r = relaid(withThings(L, back), spots, { board, things });
      if ('spots' in r) {
        spots = r.spots;
        for (const [id, thing] of things) back.set(id, thing);
      } else for (const id of on) keep.add(id);
    }
    const looks = withLooks(state.looks, all.filter(own), (look) => look);
    for (const id of all.filter(own)) {
      const rest = keep.has(id) ? onlySize(looks[id]!) : {};
      if (Object.keys(rest).length) looks[id] = rest;
      else delete looks[id];
    }
    const kept = [...keep].filter((id) => looks[id]).length;
    return saved(withThings(L, back), { ...state, spots, looks, push: '' }, saidOfPlain(all.length, kept));
  });
