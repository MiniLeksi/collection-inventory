// Tests only: random changes along the wall, made the same way on the prototype and on ours (package P4b stage 4b).
// Where the prototype acts through a drag or a button that check.mjs does not reach, the few lines that glue its
// rules together are copied here, and the rules themselves are still the prototype's.
import { compact, dropBookcase, newBookcase, stepBookcase, takeAway, trade } from '../along';
import { CEILING } from '../wall';
import { moveShelf, newPlinth, newShelf, putAwayShelf, shelfHeight, shelfLength, shelfThickness } from '../shelves';
import { compareCut, furnishedFrom, plainWalls, type Cut, type Seen } from './carpentry';
import { pick } from './cuts';
import { loadPrototype, type Prototype } from './prototype';

/* eslint-disable @typescript-eslint/no-explicit-any -- the prototype is untyped JavaScript */
type Any = any;

const middleOf = (c: Any) => {
  const v = c.view();
  return (v.x0 + v.x1) / 2;
};
const newest = (c: Any, list: 'cases' | 'sh') => c.state[list][c.state[list].length - 1].id as string;

/** A bookcase let go with its left side at `want`, as the prototype's drag by the name plate ends. */
function dropTheirs(proto: Prototype, { id, want }: { id: string; want: number }) {
  const P = proto as Any;
  const c = proto.c;
  const at = c.at;
  c.at = () => ({ x: want - c.kase(id).x, y: 0 });
  c.d = { kase: id, wx: 0 };
  try {
    P.caseDrag(c, {});
  } finally {
    c.at = at;
  }
  const d = c.d;
  c.d = null;
  P.caseDrop(c, d);
}

/** A shelf let go at x, y, as the prototype's shelf drag ends (its clamps, then `bump`). */
function shelfDropTheirs(proto: Prototype, { id, x, y }: { id: string; x: number; y: number }) {
  const c = proto.c;
  const b = c.state.sh.find((q: Any) => q.id === id);
  const X = Math.max(10, Math.min(c.W() - b.w - 10, x));
  const Y = b.k === 'plinth' ? b.y : Math.max(Math.min(130, c.roof() + 74), Math.min(700, y));
  const sh = c.state.sh.map((s: Any) => (s.id === id ? { ...s, x: X, y: Y } : s));
  const h = c.bump(sh, id) || (aboveCeiling(proto, { sh, id, y: Y }) ? 'the ceiling' : '');
  if (h) c.setState({ say: `There the shelf would cover ${h}, so it went back.` });
  else c.save({ sh });
}

/**
 * The prototype lets a dragged shelf rise past its own last height again and again, through the ceiling. The app
 * keeps a shelf and its things under the ceiling, as placing does (bug B-010), and so the prototype is told to.
 */
function aboveCeiling(proto: Prototype, { sh, id, y }: { sh: Any[]; id: string; y: number }): boolean {
  const c = proto.c;
  return c.as({ ...c.state, sh }, () => {
    const P = c.state.P;
    const tops = Object.keys(P).filter((k) => c.root(P, P[k].s)[0] === id).map((k) => c.rect(P, k).y as number);
    return [y, ...tops].some((v) => v < CEILING + 14 - 0.01);
  });
}

/** The prototype's `shelfNew` and `keepShelf`, which check.mjs does not export. */
function shelfNewTheirs(proto: Prototype) {
  const c = proto.c;
  const b = (proto as Any).freeShelf(c);
  if (!b) c.setState({ say: 'No free wall for another shelf. Move one, or add a bookcase.' });
  else c.save({ sh: [...c.state.sh, { ...b, id: `w${c.state.sh.length + 100}`, c: 150, n: `Wall shelf ${c.state.sh.length + 1}` }] }, 'The new shelf is up. Drag it anywhere that is free.');
}
function keepShelfTheirs(proto: Prototype, id: string) {
  const c = proto.c;
  const b = c.state.sh.find((q: Any) => q.id === id);
  if (c.kids(c.state.P, id).length) c.setState({ say: 'Take the things off it first.' });
  else c.save({ sh: c.state.sh.filter((q: Any) => q.id !== id) }, `${b.k ? 'The plinth' : 'The shelf'} is put away. Decorate brings another one.`);
}

/** One step of a bookcase (a key press, or held down when `run`). */
export function stepCut(proto: Prototype, { id, dx, run }: { id: string; dx: number; run?: boolean }): Cut {
  const c = proto.c;
  return { what: `${id} a step of ${dx}${run ? ', held' : ''}`, theirs: () => (proto as Any).caseStep(c, id, dx, run), mine: (r) => stepBookcase(r, { id, dx, run }) };
}

/** The bookcase let go with its left side at `want`. */
export function dropCut(proto: Prototype, { id, want }: { id: string; want: number }): Cut {
  return { what: `${id} dropped at ${want}`, theirs: () => dropTheirs(proto, { id, want }), mine: (r) => dropBookcase(r, { id, want }) };
}

/** A new wall shelf, or a new plinth, near the middle of what the owner sees. */
export function newShelfCut(proto: Prototype, { plinth }: { plinth: boolean }): Cut {
  const c = proto.c;
  const middle = middleOf(c);
  return plinth
    ? { what: 'a new plinth', theirs: () => (proto as Any).plinthNew(c), mine: (r) => newPlinth(r, { id: newest(c, 'sh'), middle }) }
    : { what: 'a new shelf', theirs: () => shelfNewTheirs(proto), mine: (r) => newShelf(r, { id: newest(c, 'sh'), middle }) };
}

/** A shelf let go at x, y. */
export function shelfDropCut(proto: Prototype, { id, x, y }: { id: string; x: number; y: number }): Cut {
  return { what: `${id} dropped at ${x}, ${y}`, theirs: () => shelfDropTheirs(proto, { id, x, y }), mine: (r) => moveShelf(r, { id, x, y }) };
}

/** One random change to the bookcases along the wall. */
export function bookcaseCut(proto: Prototype, R: (n: number) => number): Cut {
  const P = proto as Any;
  const c = proto.c;
  const q = pick(R, c.state.cases as Any[]);
  const id: string = q.id;
  const other = pick(R, (c.state.cases as Any[]).filter((k) => k.id !== id).concat([q])).id as string;
  const kinds: Array<() => Cut> = [
    () => stepCut(proto, { id, dx: pick(R, [-200, -14, -14, 14, 14, 200]), run: R(5) === 0 }),
    () => ({ what: `${id} trades places with ${other}`, theirs: () => P.caseDrop(c, { kase: id, to: { swap: other } }), mine: (r) => trade(r, { id, other }) }),
    () => dropCut(proto, { id, want: q.x + pick(R, [-2000, -700, -300, -100, -20, 20, 100, 300, 700, 2000]) }),
    () => ({ what: 'Compact', theirs: () => P.compact(c), mine: (r) => compact(r) }),
    () => {
      const yes = R(2) === 1;
      return { what: `${id} taken away${yes ? ', yes' : ''}`, theirs: () => P.caseDown(c, id, yes), mine: (r) => takeAway(r, { id, yes }) };
    },
    () => ({ what: 'a new bookcase', theirs: () => P.caseNew(c), mine: (r) => newBookcase(r, { id: newest(c, 'cases') }) }),
  ];
  return kinds[R(kinds.length)]!();
}

/** One random change to the wall shelves and plinths. */
export function shelfCut(proto: Prototype, R: (n: number) => number): Cut {
  const c = proto.c;
  const sh = c.state.sh as Any[];
  if (!sh.length || R(6) === 0) return newShelfCut(proto, { plinth: R(2) === 0 });
  const b = pick(R, sh);
  const id: string = b.id;
  const kinds: Array<() => Cut> = [
    () => {
      // Far up and far down too: dragged past the highest and the lowest a shelf may go.
      const [x, y] = [b.x + pick(R, [-900, -300, -40, 0, 40, 300, 900]), b.y + pick(R, [-1200, -400, -100, -30, 0, 30, 100, 400, 600])];
      return shelfDropCut(proto, { id, x, y });
    },
    () => ({ what: `${id} put away`, theirs: () => keepShelfTheirs(proto, id), mine: (r) => putAwayShelf(r, { id }) }),
    () => {
      const v = pick(R, [10, 100, 200, 300, 400, 600, 900]);
      return { what: `${id} ${v} above the floor`, theirs: () => c.sized2(b).uGo({ target: { value: v } }), mine: (r) => shelfHeight(r, { id, want: v }) };
    },
    () => {
      const v = pick(R, [20, 100, 170, 240, 300, 500, 1200]);
      return { what: `${id} ${v} long`, theirs: () => c.sized2(b).lGo({ target: { value: v } }), mine: (r) => shelfLength(r, { id, want: v }) };
    },
    () => {
      const v = pick(R, [8, 14, 22, 30, 60, 120]);
      return { what: `${id} ${v} thick`, theirs: () => c.sized2(b).tGo({ target: { value: v } }), mine: (r) => shelfThickness(r, { id, want: v }) };
    },
  ];
  return kinds[R(kinds.length)]!();
}

/** Changes made one after another on both sides; the sentences they gave. */
export function inTurn(proto: Prototype, cuts: ReadonlyArray<() => Cut>): string[] {
  let seen: Seen = { room: furnishedFrom(proto), wish: null };
  return cuts.map((cut, t) => {
    const out = compareCut(proto, seen, { cut: cut(), t });
    seen = out;
    return out.say;
  });
}

/** New wall shelves until the wall is full, then plinths, in one room; the sentences they gave. */
export async function shelvesUntilFull(home: 'lib' | 'crypt'): Promise<string[]> {
  const p = await loadPrototype(home);
  plainWalls(p);
  return inTurn(p, [...Array.from({ length: 40 }, () => () => newShelfCut(p, { plinth: false })), ...Array.from({ length: 6 }, () => () => newShelfCut(p, { plinth: true }))]);
}
