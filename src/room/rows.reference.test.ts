// @vitest-environment node
// Carpentry on one bookcase gives exactly what the approved prototype gives (package P4b stage 4): rows higher,
// lower, thicker, shorter, cut at the other end, added, taken out, the board between two rows dragged, the whole
// bookcase wider, narrower, higher and lower; at random, one change after another, in both rooms.
import { describe, expect, it } from 'vitest';
import { compareCut, furnishedFrom, plainWalls, type Seen } from './reference/carpentry';
import { randomCut } from './reference/cuts';
import { addRow } from './rows';
import { loadPrototype, type Prototype } from './reference/prototype';
import { numbers, stepped } from './reference/steps';

/* eslint-disable @typescript-eslint/no-explicit-any -- the prototype is untyped JavaScript */
type Any = any;

/** Random carpentry, one change after another; returns the sentences seen. */
function lockstep(proto: Prototype, { steps, seed, only }: { steps: number; seed: number; only?: string }): Set<string> {
  const R = numbers(seed);
  plainWalls(proto);
  let seen: Seen = { room: furnishedFrom(proto), wish: null };
  const said = new Set<string>();
  for (let t = 0; t < steps; t++) {
    const out = compareCut(proto, seen, { cut: randomCut(proto, R, { seen, only }), t });
    seen = out;
    said.add(out.say);
  }
  return said;
}

describe('carpentry on one bookcase, compared with the prototype', { timeout: 300_000 }, () => {
  it('600 random changes in the Library', async () => {
    const said = lockstep(await loadPrototype('lib'), { steps: 600, seed: 5 });
    expect([...said].length).toBeGreaterThan(8);
  });
  it('600 random changes in the Crypt: glass, stone and the coffin', async () => {
    lockstep(await loadPrototype('crypt'), { steps: 600, seed: 11 });
  });
  it('a wall shelf, with things on it, just above a bookcase: the bookcase may not grow into it', async () => {
    const p = await loadPrototype('lib');
    const c = p.c;
    const top = 60 + (p as Any).geo(c.kase('c1')).up;
    const [b, ...rest] = c.state.sh as Any[];
    const P = Object.fromEntries(Object.entries(c.state.P).filter(([, v]: Any) => c.root(c.state.P, v.s)[0] !== b.id));
    c.state = { ...c.state, P, sh: [{ ...b, x: c.kase('c1').x + 200, y: top - 52, w: 240 }, ...rest] };
    expect(c.bump(c.state.sh, b.id)).toBe('');
    const said = lockstep(p, { steps: 300, seed: 3, only: 'c1' });
    expect([...said]).toContain('The wall shelf above is in the way.');
  });
  it('a bookcase of low rows filled up to eight, then one more', async () => {
    const p = await loadPrototype('lib');
    const c = p.c;
    const rows = Array.from({ length: 7 }, (_, j) => ({ id: `s${j + 1}`, h: 70, t: 10 }));
    const P = Object.fromEntries(Object.entries(c.state.P).filter(([, v]: Any) => !String(c.root(c.state.P, v.s)[0]).startsWith('c0')));
    c.state = { ...c.state, P, cases: c.state.cases.map((q: Any) => (q.id === 'c0' ? { ...q, rows } : q)) };
    plainWalls(p);
    let seen: Seen = { room: furnishedFrom(p), wish: null };
    const says: string[] = [];
    for (const [t, j] of [0, 3].entries()) {
      seen = compareCut(p, seen, { cut: { what: `a row added at ${j}`, theirs: () => c.addRow('c0', j), mine: (r) => addRow(r, { id: 'c0', j }) }, t });
      says.push(c.state.say);
    }
    expect(says).toEqual(['A new empty row, at the top.', 'A bookcase has 8 rows at most.']);
    lockstep(p, { steps: 200, seed: 9, only: 'c0' });
  });
  it('a poster just above a bookcase: the bookcase may not grow into it', async () => {
    const p = await loadPrototype('lib');
    const c = p.c;
    const top = 60 + (p as Any).geo(c.kase('c1')).up;
    c.state = { ...c.state, hang: c.state.hang.map((h: Any, j: number) => (j ? h : { ...h, x: c.kase('c1').x + 200, y: top - (p as Any).hangSizeOf(h).h - 20 })) };
    expect((p as Any).hangHit(c, c.state.hang[0], (p as Any).wallBlocks(c))).toBe('');
    const said = lockstep(p, { steps: 300, seed: 4, only: 'c1' });
    expect([...said].filter((s) => /^The [a-z ]+ is in the way\.$/.test(s) && !s.startsWith('The wall shelf'))).not.toEqual([]);
  });
  it('two dividers in the same place (two devices each put one in): nothing else may change until one is moved', async () => {
    const p = await loadPrototype('lib');
    const c = p.c;
    const div = [
      { id: 'c0d1', x: 300, t: 14, a: 's2', b: 's3' },
      { id: 'c0d2', x: 306, t: 14, a: 's3', b: 's3' },
    ];
    const P = Object.fromEntries(Object.entries(c.state.P).filter(([, v]: Any) => !String(c.root(c.state.P, v.s)[0]).startsWith('c0')));
    c.state = { ...c.state, P, cases: c.state.cases.map((q: Any) => (q.id === 'c0' ? { ...q, div } : q)) };
    const said = lockstep(p, { steps: 200, seed: 13, only: 'c0' });
    expect([...said]).toContain('Another divider is in the way.');
  });
  it('a bookcase with stepped rows and dividers', async () => {
    lockstep((await stepped()).p, { steps: 400, seed: 23 });
  });
});
