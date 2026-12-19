// @vitest-environment node
// Changing a thing's size gives exactly what the approved prototype gives (package P4b): every thing on crowded
// shelves made every size it may be, and made smaller, crowded in, then put back to its first look.
import { describe, expect, it } from 'vitest';
import { clampSize, plain, resize, type SizeKey } from './size';
import { everyActionOn } from './reference/compare';
import { loadPrototype, thingFrom, type Prototype } from './reference/prototype';
import { boardIds, plainTheirs, stepped, withBridges, without, type Step } from './reference/steps';
import { looked, SIZE_LIMITS } from './things';
import { nudge } from './actions';

/* eslint-disable @typescript-eslint/no-explicit-any -- the prototype is untyped JavaScript */
type Any = any;

/** The size keys a thing has: a book its width and height, anything else its scale. */
const keysOf = (proto: Prototype, id: string): SizeKey[] => (proto.item(id).k === 'book' ? ['w', 'h'] : ['k']);

/** One resize, for both sides. */
function resizing(proto: Prototype, { id, key, want }: { id: string; key: SizeKey; want: number }): Step {
  const base = thingFrom(proto.base(id));
  return { what: `resize ${id} ${key} to ${want}`, theirs: () => proto.c.resize(id, key, want), mine: (L, s) => resize(L, s, { id, key, want, base }) };
}

/** Every size from below the smallest to above the largest, in big steps, each from the same room. */
function everySize(proto: Prototype, { id }: { id: string }): Step[][] {
  return keysOf(proto, id).flatMap((key) => {
    const [lo, hi] = SIZE_LIMITS[key];
    const step = key === 'k' ? 15 : key === 'w' ? 6 : 7;
    return Array.from({ length: Math.ceil((hi - lo + 20) / step) }, (_, j) => [resizing(proto, { id, key, want: lo - 10 + j * step })]);
  });
}

/** Made a size, asked for the same size again (nothing changes), the other size, then the far limit (part way). */
function again(proto: Prototype, { id }: { id: string }): Step[][] {
  const keys = keysOf(proto, id);
  return keys.map((key, j) => {
    const [lo, hi] = SIZE_LIMITS[key];
    const other = keys[(j + 1) % keys.length]!;
    const mid = key === 'k' ? 130 : Math.round(lo + (hi - lo) * 0.6);
    const step = (k: SizeKey, want: number) => resizing(proto, { id, key: k, want });
    return [step(key, mid), step(key, mid), step(other, SIZE_LIMITS[other][0] + 6), step(key, hi), step(key, lo)];
  });
}

/** Made smaller, a neighbour pushed into the room it left, then back to the first look (which may not fit now). */
function shrinkCrowdBack(proto: Prototype, { id }: { id: string }): Step[][] {
  const c = proto.c;
  const P = c.state.P;
  const next = Object.keys(P).find((k) => k !== id && P[k].s === P[id].s && P[k].x > P[id].x && !c.tower(P, id).includes(k));
  const base = thingFrom(proto.base(id));
  return keysOf(proto, id).map((key) => {
    const now = key === 'k' ? 100 : proto.item(id)[key];
    const smaller = resizing(proto, { id, key, want: now - (key === 'k' ? 30 : 10) });
    const push: Step[] = next ? Array.from({ length: 3 }, () => ({ what: `nudge ${next} left`, theirs: () => ((c.state.sel = next), c.nudge(-1)), mine: (L, s) => nudge(L, s, { id: next, d: -1 }) })) : [];
    const back: Step = { what: `plain ${id}`, theirs: () => plainTheirs(proto, id), mine: (L, s) => plain(L, s, { id, base }) };
    return [smaller, ...push, back];
  });
}

/** The boards where something stands on something else. */
function withPiles(proto: Prototype): string[] {
  const P = proto.c.state.P;
  return [...new Set(Object.keys(P).filter((k) => P[P[k].s]).map((k) => proto.c.root(P, P[k].s)[0] as string))];
}

describe('changing sizes, compared with the prototype', { timeout: 300_000 }, () => {
  it('sizes are rounded and kept within the limits', () => {
    expect([clampSize('w', 3), clampSize('w', 30.4), clampSize('w', 99), clampSize('h', 89), clampSize('h', 151), clampSize('k', 62), clampSize('k', 63), clampSize('k', 999)]).toEqual([14, 30, 64, 90, 150, 60, 65, 170]);
  });
  it('a look changes only the sizes it names', () => {
    const book = { id: 'b', shape: 'book' as const, name: 'B', w: 30, h: 140 };
    const pop = { id: 'p', shape: 'pop' as const, name: 'P', w: 40, h: 80, scale: 2 };
    expect([looked(book, { w: 20 }), looked(book, { h: 0 }), looked(pop, { k: 1.5 }), looked(pop, {})]).toEqual([
      { ...book, w: 20 },
      book,
      { ...pop, w: 60, h: 120, scale: 1.5 },
      { id: 'p', shape: 'pop', name: 'P', w: 40, h: 80 },
    ]);
  });
  it('every size of every thing on crowded bookcase rows, wall shelves and piles in the Library', async () => {
    const p = await loadPrototype('lib');
    const boards = ['c1:s2', 'c1:s3', 'c2:s1'].map((b) => b.replace(':', '')).concat(boardIds(p, (b: Any) => !b.c0));
    expect(everyActionOn(p, boards, everySize)).toBeGreaterThan(1500);
  });
  it('the same size twice, then the other size, then as far as it goes, keeping what was changed before', async () => {
    const p = await loadPrototype('lib');
    expect(everyActionOn(p, ['c1s2', 'c2s1', 'w1', 'sill'], again)).toBeGreaterThan(300);
    const q = await loadPrototype('crypt');
    expect(everyActionOn(q, boardIds(q, (b: Any) => !b.c0 || b.odd), again)).toBeGreaterThan(100);
  });
  it('books lying across books: the ones under can not change, the ones across must still reach both', async () => {
    const p = await loadPrototype('lib');
    const shelves = boardIds(p, (b: Any) => !b.c0 && b.y);
    for (const b of shelves) withBridges(p, b);
    const said: string[] = [];
    const set = p.c.setState.bind(p.c);
    p.c.setState = (o: Any) => (o.say && said.push(o.say), set(o));
    expect(everyActionOn(p, shelves, everySize)).toBeGreaterThan(300);
    expect(said).toContain('Something lies across the top of it. Move that first.');
  });
  it('a pile of books lying flat, each further out than the one under it: with the bottom one shorter, it tips', async () => {
    const p = await loadPrototype('lib');
    const c = p.c;
    const books = c.state.box.filter((k: string) => p.item(k).k === 'book');
    let P: Any = without(p, ['sill', 'floor']);
    const put = (id: string, on: string, x: number) => ((P = c.put(P, id, { p: 'flat' }, on, x, {}, 60) ?? P), P[id]?.s === on);
    // Piles of three, the upper books pushed as far right as they will balance. Lying flat, none counts as wider than
    // what is under it, so only the balance of the whole pile can stop the bottom book getting shorter.
    const piles = [0, 3, 6].filter((j) => put(books[j], 'sill', j * 90) && put(books[j + 1], books[j], 999) && put(books[j + 2], books[j + 1], 999));
    expect(piles.length).toBeGreaterThan(0);
    c.state = { ...c.state, P, box: c.state.box.filter((k: string) => !(k in P)) };
    const said: string[] = [];
    const [set, save] = [c.setState.bind(c), c.save.bind(c)];
    c.setState = (o: Any) => (o.say && said.push(o.say), set(o));
    c.save = (o: Any, say: string) => (say && said.push(say), save(o, say));
    expect(everyActionOn(p, ['sill'], everySize)).toBeGreaterThan(50);
    expect(said).toContain('Any smaller and it would tip over.');
  });
  it('a bookcase with stepped rows and dividers, every size', async () => {
    const { p, boards } = await stepped();
    expect(everyActionOn(p, boards, everySize)).toBeGreaterThan(200);
  });
  it('every size of every figure, Pop and decoration in the Crypt', async () => {
    const p = await loadPrototype('crypt');
    expect(everyActionOn(p, boardIds(p, (b: Any) => !b.c0 || b.odd), everySize)).toBeGreaterThan(400);
  });
  it('things on things, every size: what tops a pile, growing past what is under it', async () => {
    const p = await loadPrototype('lib');
    expect(everyActionOn(p, withPiles(p), everySize)).toBeGreaterThan(200);
  });
  it('a Pop on a Pop box, and figures on books lying flat, off the bookcases: too wide for it, tipping over', async () => {
    const p = await loadPrototype('crypt');
    const c = p.c;
    const pops = Object.keys(c.state.P).filter((k) => p.item(k).k === 'pop').sort((a, b) => p.item(a).w - p.item(b).w); // narrowest first
    // The widest figures on the shortest books, so that grown far enough they stick out past the book and tip.
    const figs = Object.keys(c.state.P).filter((k) => p.item(k).k === 'fig').sort((a, b) => p.item(b).w - p.item(a).w);
    const books = c.state.box.filter((k: string) => p.item(k).k === 'book').sort((a: string, b: string) => p.item(a).h - p.item(b).h);
    const open = ['w8', 'tomb', 'p1', 'floor'];
    let P: Any = without(p, open);
    const put = (id: string, how: Any, [on, x]: readonly [string, number]) => {
      const N = c.put(P, id, how, on, x, {}, 60);
      if (N) P = N;
      return !!N;
    };
    // A Pop in its box on another Pop's box, somewhere with headroom: it may stick out a little, and grown more it would not stand.
    const [base, top] = [pops[0]!, pops[1]!];
    const spot = open.flatMap((b) => [0, 400, 800, 1600, 2400, 3200, 4800].map((x) => [b, x] as const)).find(([b, x]) => {
      const P0 = P;
      if (!put(base, { p: 'stand' }, [b, x]) || !put(top, { p: 'stand' }, [base, 0])) return (P = P0), false;
      c.state = { ...c.state, P };
      c.resize(top, 'k', 170);
      const wide = c.state.say === 'Any bigger and it would not stand on what is under it.';
      c.save({ look: {} }, '');
      return wide || ((P = P0), false);
    });
    expect(spot).toBeDefined();
    const placed = figs.slice(0, 3).filter((f, j) => ['tomb', 'p1', 'floor'].some((b) => put(books[j], { p: 'flat' }, [b, 20 + j * 300])) && put(f, { p: 'stand' }, [books[j], 20]));
    expect(placed.length).toBeGreaterThan(0);
    c.state = { ...c.state, P, box: c.state.box.filter((k: string) => !(k in P)) };
    const said: string[] = [];
    const [set, save] = [c.setState.bind(c), c.save.bind(c)];
    c.setState = (o: Any) => (o.say && said.push(o.say), set(o));
    c.save = (o: Any, say: string) => (say && said.push(say), save(o, say));
    expect(everyActionOn(p, open, everySize)).toBeGreaterThan(50);
    expect(said).toContain('Any bigger and it would not stand on what is under it.');
    expect(said).toContain('Any bigger and it would tip over.');
    expect(said).toContain('Any smaller and it would tip over.');
  });
  it('a thing in the box takes its new size at once', async () => {
    const p = await loadPrototype('lib');
    const id = p.c.state.box.find((k: string) => p.item(k).k === 'book');
    expect(everyActionOn(p, [], () => [])).toBe(0);
    const { compareStep } = await import('./reference/compare');
    const { ours } = await import('./reference/prototype');
    const r = compareStep(p, { spots: ours(p).spots, box: [...p.c.state.box], looks: {} }, { step: resizing(p, { id, key: 'w', want: 40 }), t: 0 });
    expect(r.state.looks?.[id]).toEqual({ w: 40 });
  });
  it('made smaller, crowded in, and back to its first look: with no room, it keeps its size', async () => {
    const p = await loadPrototype('lib');
    const boards = ['c1s2', 'c1s3', 'c2s1', 'w1', 'w2'];
    const said: string[] = [];
    const save = p.c.save.bind(p.c);
    p.c.save = (o: Any, say: string, key?: string) => (said.push(say), save(o, say, key));
    expect(everyActionOn(p, boards, shrinkCrowdBack)).toBeGreaterThan(100);
    expect(said).toContain('The old look is back, but there is no room for its old size.');
    expect(said).toContain('It looks as it did at first.');
  });
});
