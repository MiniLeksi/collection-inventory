// @vitest-environment node
// Where a dragged thing lands (package P6 stage 2, spec M9 and M10), compared with the approved prototype: its own
// `begin` and `track` run on its own rooms, at thousands of pointer places, and must give the same landing (the room
// as it would stand), the same "into the box", or the same reason for going back.
import { describe, expect, it } from 'vitest';
import { aimAt, crateOf, pickUp, type Aim } from './aim';
import { apart, lockstep } from './reference/compare';
import { loadPrototype, ours, wallFrom, type Prototype } from './reference/prototype';
import { thingFaults } from './reference/promises';
import { furnishedFrom } from './reference/carpentry';
import { numbers } from './reference/steps';
import { onTop } from './support';

/* eslint-disable @typescript-eslint/no-explicit-any -- the prototype is untyped JavaScript */
type Any = any;

interface At {
  id: string;
  x: number;
  y: number;
}

/** The prototype's own drag, without a screen: picked up, then the pointer put at x, y (the thing's top left corner). */
function theirAim(p: Prototype, { id, x, y }: At): Aim | { say: string } {
  const c = p.c;
  const say = c.state.say;
  c.edges = () => undefined; // the prototype walks the wall on a timer while dragging; not wanted here
  c.at = () => ({ x, y });
  const d: Any = { id, ids: [id], box: false, B: Infinity, ox: 0, oy: 0 };
  c.d = d;
  c.begin(d);
  if (!c.d) {
    const refused = { say: c.state.say };
    c.state = { ...c.state, say };
    return refused;
  }
  c.track({ clientY: 0 });
  c.d = null;
  if (d.toBox) return { kind: 'box' };
  return d.N ? { kind: 'land', on: '', x: 0, spots: ours(p, c.settle(d.N.N)[0]).spots } : { kind: 'none', why: d.why };
}

function myAim(p: Prototype, { id, x, y }: At): Aim | { say: string } {
  const { L, spots } = ours(p);
  const carried = pickUp(L, spots, id);
  return 'say' in carried ? carried : aimAt(L, carried, { x, y, crate: crateOf(wallFrom(p.c.state)) });
}

/**
 * True when it lands beside something on one lying book, which the prototype's drag never offers (B-048, decision 197).
 * Then the room it gives is checked by the promises instead.
 */
function landsBeside(p: Prototype, { id }: At, mine: Aim | { say: string }): boolean {
  if (!('kind' in mine) || mine.kind !== 'land') return false;
  const { spots } = ours(p);
  if (!spots[mine.on] || !onTop(spots, mine.on).some((k) => k !== id)) return false;
  const room = furnishedFrom(p);
  const was = new Set(thingFaults(room));
  expect(thingFaults({ ...room, state: { ...room.state, spots: mine.spots } }).filter((f) => !was.has(f))).toEqual([]);
  return true;
}

/** The answers side by side, with only the things that differ. */
function compareAt(p: Prototype, at: At) {
  const theirs = theirAim(p, at);
  const mine = myAim(p, at);
  if (landsBeside(p, at, mine)) return 'beside';
  const shown = (a: Aim | { say: string }, b: Aim | { say: string }) =>
    'kind' in a && a.kind === 'land' ? { kind: 'land', ...apart(a.spots, 'kind' in b && b.kind === 'land' ? b.spots : null) } : a;
  expect({ ...at, ...shown(mine, theirs) }).toEqual({ ...at, ...shown(theirs, mine) });
  return 'kind' in theirs ? theirs.kind + ('why' in theirs ? ` ${theirs.why || 'gap'}` : '') : 'refused';
}

/** Pointer places for every thing: anywhere on the wall, and close above every board, where drops really happen. */
function placesFor(p: Prototype, R: (n: number) => number, count: number): At[] {
  const c = p.c;
  const placed = Object.keys(c.state.P);
  const boards: Any[] = c.boards();
  return Array.from({ length: count }, () => {
    const id = placed[R(placed.length)]!;
    if (R(3) === 0) return { id, x: R(c.W() + 200) - 100, y: R(1000) - 100 };
    const b = boards[R(boards.length)];
    return { id, x: b.x + R(b.w + 80) - 60, y: b.y - 150 + R(160) };
  });
}

function sweep(p: Prototype, { seed, count }: { seed: number; count: number }): Record<string, number> {
  const seen: Record<string, number> = {};
  for (const at of placesFor(p, numbers(seed), count)) {
    const k = compareAt(p, at);
    seen[k] = (seen[k] ?? 0) + 1;
  }
  return seen;
}

describe('where a dragged thing lands, as the prototype', { timeout: 300_000 }, () => {
  it('M9, M10: in the approved Library, at 3,000 pointer places', async () => {
    const seen = sweep(await loadPrototype('lib'), { seed: 7, count: 3000 });
    // Every kind of answer happened, so each was really compared.
    expect(Object.keys(seen)).toEqual(expect.arrayContaining(['land', 'box', 'none air', 'none far', 'beside']));
    expect(seen.beside).toBeLessThan(150); // the rest was compared
  });

  it('M9, M10: in Libraries shaken by random actions (piles, lying and leaning books, things across books)', async () => {
    for (const seed of [1, 2, 3, 4]) {
      const p = await loadPrototype('lib');
      lockstep(p, { steps: 40, seed });
      sweep(p, { seed: seed + 100, count: 600 });
    }
  });

  it('M9, M10: in the Crypt, with figures, Pops on their boxes and plinths', async () => {
    const seen = sweep(await loadPrototype('crypt'), { seed: 11, count: 1500 });
    expect(seen.land).toBeGreaterThan(100);
  });
});
