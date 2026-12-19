// @vitest-environment node
// What the owner does to a room gives exactly what the approved prototype gives (package P4b): the prototype and the
// new rules make the same random moves side by side, and after each one where everything stands (in the same order),
// what is in the box, and the sentence shown must be the same. Then every action is tried on every thing in rooms
// random moves seldom reach.
import { describe, expect, it } from 'vitest';
import { everyActionOn, lockstep } from './reference/compare';
import { loadPrototype } from './reference/prototype';
import { boardIds, stepped, withBridges } from './reference/steps';

/* eslint-disable @typescript-eslint/no-explicit-any -- the prototype is untyped JavaScript */
type Any = any;

describe('the same moves as the prototype', { timeout: 120_000 }, () => {
  it('600 random moves in the Library: boards, box, drops, poses, leaning, nudging, packing', async () => {
    const said = lockstep(await loadPrototype('lib'), { steps: 600, seed: 5 });
    expect(said).toBeGreaterThan(300);
  });
  it('600 random moves in the Crypt, with figures, Pops on plinths and the coffin', async () => {
    lockstep(await loadPrototype('crypt'), { steps: 600, seed: 9 });
  });
  it('another 600 in the Library, from another start', async () => {
    lockstep(await loadPrototype('lib'), { steps: 600, seed: 77 });
  });
});

describe('every action on every thing, in rooms random moves seldom reach', { timeout: 300_000 }, () => {
  it('books lying across books on the wall shelves', async () => {
    const p = await loadPrototype('lib');
    const shelves = boardIds(p, (b) => !b.c0 && b.y);
    for (const b of shelves) withBridges(p, b);
    expect(Object.keys(p.c.state.P).filter((k) => p.c.br(p.c.state.P, k)).length).toBeGreaterThan(2);
    expect(everyActionOn(p, shelves)).toBeGreaterThan(500);
  });
  it('piles on the sill, the chest and the floor', async () => {
    const p = await loadPrototype('lib');
    expect(everyActionOn(p, ['sill', 'chest', 'floor'])).toBeGreaterThan(300);
  });
  it('figures, Pops and their boxes in the Crypt, and the coffin', async () => {
    const p = await loadPrototype('crypt');
    const odd = boardIds(p, (b) => b.odd);
    expect(odd.length).toBeGreaterThan(0);
    expect(everyActionOn(p, [...odd, ...boardIds(p, (b) => !b.c0)])).toBeGreaterThan(300);
  });
  it('a bookcase with stepped rows (cut back at the sides) and dividers, things moved onto every row', async () => {
    const { p, boards } = await stepped();
    expect(p.c.boards().some((b: Any) => b.cuts?.length)).toBe(true);
    expect(everyActionOn(p, boards)).toBeGreaterThan(300);
  });
});
