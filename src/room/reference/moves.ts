// Tests only (package P4c): every action the owner can take in the rooms, as a move made of plain numbers, so
// fast-check can make them at random and shrink a failing list to the shortest one. The numbers pick what is acted on
// in the room as it is then (`pick`), so any list of moves can be made in any home. This file: things and the door;
// woodwork.ts: the carpentry.
import { drop, lean, nudge, pack, pose, settleIn, toBoard, type Outcome, type PoseChange, type RoomState } from '../actions';
import { layoutFor, type Built, type Furnished } from '../carpentry';
import { actedHere, carry, walk, type Home } from '../home';
import type { How } from '../place';
import { withLooks } from '../saving';
import { plain, resize, type SizeKey } from '../size';
import { towerOf, type Layout } from '../support';
import type { Thing } from '../things';

/** One move: what kind, and the numbers that say what it is done to and how far. */
export interface Move {
  kind: string;
  n: readonly number[];
}

/** What a move did: the home after it, and whether anything changed. */
export interface Done {
  home: Home;
  changed: boolean;
  say: string;
}

/** Everything a move may need besides the home: how things are at first. */
export interface Kit {
  base: (id: string) => Thing;
}

export type Doer = (home: Home, n: readonly number[], kit: Kit) => Done | null;

/** The item at n, going round the list; undefined for an empty list. */
export const pick = <T>(l: readonly T[], n: number): T | undefined => (l.length ? l[n % l.length] : undefined);
/** A number from lo to hi. */
export const span = (n: number, [lo, hi]: readonly [number, number]) => lo + (n % (hi - lo + 1));

/** The home after a room changed; both rooms see its box and looks, and every thing is measured with its look. */
export function after(home: Home, here: Furnished, kit: Kit): Home {
  const h = actedHere({ ...home, here }, here.state);
  const thing = withLooks(kit.base, here.state.looks);
  return { here: { ...h.here, thing }, there: { ...h.there, thing } };
}

const byOutcome = (home: Home, o: Outcome, kit: Kit): Done => ({ home: after(home, { ...home.here, state: o.state }, kit), changed: o.changed, say: o.say });
export const byBuilt = (home: Home, b: Built, kit: Kit): Done => ({ home: after(home, b.room, kit), changed: b.changed, say: b.say || (b.ask?.question ?? '') });

/** One of the owner's actions on things, in the room here. */
export const inRoom = (home: Home, kit: Kit, f: (L: Layout, s: RoomState) => Outcome): Done => byOutcome(home, f(layoutFor(home.here), home.here.state), kit);
const placed = (home: Home) => Object.keys(home.here.state.spots);
const movable = (home: Home) => [...placed(home), ...home.here.state.box];
/** One to `most` different things from the list. */
const some = (l: readonly string[], n: readonly number[], most: number) => [...new Set(n.slice(1, 1 + span(n[0]!, [1, most])).map((k) => pick(l, k)!))].filter(Boolean);

/** The pose changes the owner's buttons make. */
export const POSE_CHANGES: readonly PoseChange[] = [{ pose: 'stand' }, { pose: 'flat', angle: 0 }, { pose: 'face' }, { flipped: true }, { flipped: false }, { pose: 'stand', angle: 10 }, { view: 1 }, { view: 0 }];
/** How a dropped thing lands: as it stood (null), or another way. */
const DROP_HOW: ReadonlyArray<How | null> = [null, null, { pose: 'stand' }, { pose: 'flat' }, { pose: 'face' }, { pose: 'stand', angle: 10 }, { pose: 'stand', angle: -14 }, { pose: 'stand', view: 1 }];
const REACH = [1e4, 40, 8];
const SIZE_STEPS = [1, 3, 8, 20, 60];

function dropMove(home: Home, n: readonly number[], kit: Kit): Done | null {
  const id = pick(movable(home), n[0]!);
  if (!id) return null;
  const L = layoutFor(home.here);
  const spots = home.here.state.spots;
  const mine = spots[id] ? towerOf(L, spots, id) : [];
  const on = pick([...L.boards.map((b) => b.id), ...placed(home).filter((k) => !mine.includes(k))], n[1]!)!;
  const how = DROP_HOW[n[2]! % DROP_HOW.length] ?? (spots[id] ? { pose: spots[id]!.pose, ...(spots[id]!.angle ? { angle: spots[id]!.angle } : {}) } : { pose: 'stand' as const });
  const x = spots[on] ? span(n[3]!, [-40, 50]) : span(n[3]!, [-60, 2000]);
  return inRoom(home, kit, (L2, s) => drop(L2, s, { id, how, on, x, reach: REACH[n[4]! % 3]! }));
}

/** The size of a thing now: a book's width or height, anything else's scale in %. */
function sizeNow(home: Home, { id, key }: { id: string; key: SizeKey }): number {
  return key === 'k' ? Math.round((home.here.state.looks?.[id]?.k || 1) * 100) : home.here.thing(id)[key];
}

function sizeMove(home: Home, n: readonly number[], kit: Kit): Done | null {
  const id = pick(placed(home), n[0]!);
  if (!id) return null;
  const base = kit.base(id);
  if (n[1]! % 4 === 0 && home.here.state.looks?.[id]) return inRoom(home, kit, (L, s) => plain(L, s, { id, base }));
  const key: SizeKey = base.shape !== 'book' ? 'k' : n[2]! % 2 ? 'w' : 'h';
  const step = SIZE_STEPS[n[4]! % 5]! * (key === 'k' ? 5 : 1);
  const want = sizeNow(home, { id, key }) + (n[3]! % 2 ? step : -step);
  return inRoom(home, kit, (L, s) => resize(L, s, { id, key, want, base }));
}

/** The moves of things, and walking through the door. */
export const THING_MOVES: Record<string, Doer> = {
  toBoard: (home, n, kit) => {
    const ids = some(movable(home), n, 5);
    const board = pick(layoutFor(home.here).boards, n[6]!)!;
    return ids.length ? inRoom(home, kit, (L, s) => toBoard(L, s, { ids, board: board.id })) : null;
  },
  pack: (home, n, kit) => {
    const ids = some(placed(home), n, 3);
    return ids.length ? inRoom(home, kit, (L, s) => pack(L, s, ids)) : null;
  },
  drop: dropMove,
  pose: (home, n, kit) => {
    const id = pick(placed(home), n[0]!);
    return id ? inRoom(home, kit, (L, s) => pose(L, s, { id, change: POSE_CHANGES[n[1]! % POSE_CHANGES.length]! })) : null;
  },
  lean: (home, n, kit) => {
    const id = pick(placed(home), n[0]!);
    return id ? inRoom(home, kit, (L, s) => lean(L, s, { id, angle: span(n[1]!, [-9, 9]) * 2 })) : null;
  },
  nudge: (home, n, kit) => {
    const id = pick(placed(home), n[0]!);
    if (!id) return null;
    const d = n[1]! % 2 ? 1 : -1;
    const run = n[2]! % 5 === 0;
    let done = inRoom(home, kit, (L, s) => nudge(L, s, { id, d, run }));
    let changed = done.changed;
    for (let t = span(n[3]!, [1, 3]); t > 1; t--) {
      done = inRoom(done.home, kit, (L, s) => nudge(L, s, { id, d, run }));
      changed ||= done.changed;
    }
    return { ...done, changed };
  },
  settleIn: (home, n, kit) => {
    const id = pick(home.here.state.box, n[0]!);
    return id ? inRoom(home, kit, (L, s) => settleIn(L, s, { id, middle: span(n[1]!, [0, 5000]) })) : null;
  },
  size: sizeMove,
  walk: (home, _n, kit) => ({ home: after(walk(home), walk(home).here, kit), changed: true, say: '' }),
  carry: (home, n, kit) => {
    const ids = some(movable(home), n, 3);
    if (!ids.length) return null;
    const w = carry(home, ids);
    return { home: after(w.home, w.home.here, kit), changed: w.changed, say: w.say };
  },
};
