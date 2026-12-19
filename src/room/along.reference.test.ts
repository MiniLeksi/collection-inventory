// @vitest-environment node
// Bookcases, wall shelves and plinths along the wall give exactly what the approved prototype gives (package P4b
// stage 4b): moved a step (pressed again to go past), dropped, trading places, taken away, new, Compact; shelves and
// plinths new, dropped, put away, higher, longer, thicker; mixed with carpentry on one bookcase, in both rooms.
import { describe, expect, it } from 'vitest';
import { compareCut, furnishedFrom, plainWalls, type Seen } from './reference/carpentry';
import { randomCut } from './reference/cuts';
import { loadPrototype, type Prototype } from './reference/prototype';
import { numbers } from './reference/steps';
import { compact, takeAway, trade } from './along';
import type { Cut } from './reference/carpentry';
import { bookcaseCut, dropCut, newShelfCut, shelfCut, shelfDropCut, stepCut } from './reference/wallcuts';

/* eslint-disable @typescript-eslint/no-explicit-any -- the prototype is untyped JavaScript */
type Any = any;

/** The last thing on the floor moved right to the end of the wall (the wall's length leaves the floor out). */
function thingAtTheEnd(proto: Prototype): string {
  const c = proto.c;
  const at = (P: Any, k: string) => c.rect(P, k).x + c.rect(P, k).w;
  const id = (c.kids(c.state.P, 'floor') as string[]).sort((a, b) => at(c.state.P, b) - at(c.state.P, a))[0]!;
  const P = { ...c.state.P, [id]: { ...c.state.P[id], x: c.state.P[id].x + (c.W() - 12 - at(c.state.P, id)) } };
  expect(at(P, id)).toBeGreaterThan(c.W() - 19);
  c.state = { ...c.state, P };
  return proto.item(id).n;
}

/** Random changes along the wall (and now and then to one bookcase), one after another; the sentences seen. */
function lockstep(proto: Prototype, { steps, seed }: { steps: number; seed: number }): Set<string> {
  const R = numbers(seed);
  plainWalls(proto);
  let seen: Seen = { room: furnishedFrom(proto), wish: null };
  const said = new Set<string>();
  for (let t = 0; t < steps; t++) {
    const k = R(5);
    const cut = k < 2 ? bookcaseCut(proto, R) : k < 4 ? shelfCut(proto, R) : randomCut(proto, R, { seen });
    const out = compareCut(proto, seen, { cut, t });
    seen = out;
    said.add(out.say);
  }
  return said;
}

/** Changes made one after another on both sides; the sentences they gave. */
function inTurn(proto: Prototype, cuts: ReadonlyArray<() => Cut>): string[] {
  let seen: Seen = { room: furnishedFrom(proto), wish: null };
  return cuts.map((cut, t) => {
    const out = compareCut(proto, seen, { cut: cut(), t });
    seen = out;
    return out.say;
  });
}

/** Every bookcase pressed along the wall one way and then the other: it stops at what it touches, goes past on the
 * second press, trades places with the next bookcase, and stops at the end of the wall. */
function pressEveryWay(proto: Prototype, { dx }: { dx: number }): Set<string> {
  plainWalls(proto);
  const c = proto.c;
  const ids = (c.state.cases as Array<{ id: string }>).map((q) => q.id);
  const presses = ids.flatMap((id) => [1, -1].flatMap((d) => Array.from({ length: 30 }, () => () => stepCut(proto, { id, dx: d * dx }))));
  // The wall grows to the right as far as a bookcase goes, so its end is only ever met on the left.
  const first = () => [...(c.state.cases as Array<{ id: string; x: number }>)].sort((a, b) => a.x - b.x)[0]!.id;
  const last = [0, 1].map(() => () => stepCut(proto, { id: first(), dx: -dx }));
  return new Set(inTurn(proto, [...presses, ...last]).map((s) => s.replace(/touches .*\. Press/, 'touches X. Press').replace(/places with .*\. Every/, 'places with X. Every')));
}

describe('along the wall, compared with the prototype', { timeout: 300_000 }, () => {
  it('something on the floor at the end of the wall: nothing may make the wall shorter than where it stands', async () => {
    const p = await loadPrototype('lib');
    const P = p as Any;
    const c = p.c;
    plainWalls(p);
    const ids = () => [...(c.state.cases as Any[])].sort((a, b) => a.x - b.x).map((q) => q.id as string);
    const [first] = ids();
    // First a gap for Compact to close: the first bookcase taken away.
    expect(inTurn(p, [() => ({ what: 'the first one taken away', theirs: () => P.caseDown(c, first, true), mine: (r) => takeAway(r, { id: first!, yes: true }) })])).toEqual(['It is gone, and its place stays empty. Compact closes the gap.']);
    const name = thingAtTheEnd(p);
    const [one, last] = ids() as [string, string];
    const said = inTurn(p, [
      () => stepCut(p, { id: last, dx: -14 }),
      () => ({ what: 'the last one taken away', theirs: () => P.caseDown(c, last, true), mine: (r) => takeAway(r, { id: last, yes: true }) }),
      () => ({ what: `${one} trades with the last`, theirs: () => P.caseDrop(c, { kase: one, to: { swap: last } }), mine: (r) => trade(r, { id: one, other: last }) }),
      () => ({ what: 'Compact', theirs: () => P.compact(c), mine: (r) => compact(r) }),
    ]);
    expect(said).toEqual([
      `${name} is in the way.`,
      `${name} stands on the floor at the end of the wall. Move that first.`,
      `They cannot trade places: ${name} is in the way.`,
      `${name} is in the way there. Move that first.`,
    ]);
  });
  it('bookcases taken away one by one in the Crypt, until the last one has to stay', async () => {
    const p = await loadPrototype('crypt');
    plainWalls(p);
    const ids = (p.c.state.cases as Any[]).map((q) => q.id as string);
    const down = (id: string, yes: boolean) => (): Cut => ({ what: `${id} taken away`, theirs: () => (p as Any).caseDown(p.c, id, yes), mine: (r) => takeAway(r, { id, yes }) });
    const said = inTurn(p, ids.flatMap((id) => [down(id, false), down(id, true)]));
    expect(said[said.length - 1]).toBe('One bookcase has to stay.');
    expect(said.filter((s) => s === 'It is gone, and its place stays empty. Compact closes the gap.')).toHaveLength(ids.length - 1);
  });
  it('every bookcase dropped all along the wall, into every gap, wide enough or not', async () => {
    for (const home of ['lib', 'crypt'] as const) {
      const p = await loadPrototype(home);
      plainWalls(p);
      const W = p.c.W();
      const ids = (p.c.state.cases as Any[]).map((q) => q.id as string);
      const said = inTurn(p, ids.flatMap((id) => Array.from({ length: Math.ceil((W + 600) / 137) }, (_, j) => () => dropCut(p, { id, want: j * 137 - 300 }))));
      expect(said).toContain('No free wall there, so it stayed.');
    }
  });
  it('new wall shelves until the wall is full, then plinths, in both rooms', async () => {
    for (const home of ['lib', 'crypt'] as const) {
      const p = await loadPrototype(home);
      plainWalls(p);
      const said = inTurn(p, [...Array.from({ length: 40 }, () => () => newShelfCut(p, { plinth: false })), ...Array.from({ length: 6 }, () => () => newShelfCut(p, { plinth: true }))]);
      expect(said).toContain('No free wall for another shelf. Move one, or add a bookcase.');
    }
  });
  it('a wall shelf dragged as high as it goes, all along the Crypt, with a poster hung near the ceiling', async () => {
    const p = await loadPrototype('crypt');
    plainWalls(p);
    // Above the tallest bookcase, so the poster, not the bookcase, sets how high a shelf may go.
    const [h, ...rest] = p.c.state.hang as Any[];
    p.c.state = { ...p.c.state, hang: [{ ...h, y: -440 }, ...rest] };
    expect(p.c.roof()).toBe(-452);
    const id = (p.c.state.sh as Any[]).find((b) => b.k !== 'plinth').id as string;
    const said = inTurn(p, Array.from({ length: Math.ceil(p.c.W() / 97) }, (_, j) => () => shelfDropCut(p, { id, x: j * 97, y: -2000 })));
    expect(said).toContain('Moved.');
  });
  it('every bookcase pressed both ways in the Library: it stops, goes past, trades places, and stops at the end', async () => {
    const said = pressEveryWay(await loadPrototype('lib'), { dx: 200 });
    expect(said).toContain('It touches X. Press again to go past.');
    expect(said).toContain('It went past. Everything on it came along.');
    expect(said).toContain('It traded places with X. Everything came along.');
    expect(said).toContain('That is the end of the wall.');
  });
  it('every bookcase pressed both ways in the Crypt, in small steps', async () => {
    pressEveryWay(await loadPrototype('crypt'), { dx: 90 });
  });
  it('500 random changes in the Library', async () => {
    const said = lockstep(await loadPrototype('lib'), { steps: 500, seed: 7 });
    expect([...said].length).toBeGreaterThan(15);
  });
  it('500 random changes in the Crypt', async () => {
    lockstep(await loadPrototype('crypt'), { steps: 500, seed: 19 });
  });
});
