// @vitest-environment node
// What hangs on the wall gives exactly what the approved prototype gives (package P13a, spec DE1 to DE7): posters,
// webs, spiders and stickers hung up, dragged, stepped, sized, turned, tilted and put away, at random, with carpentry
// in between so the webs have to go along and the stickers come loose. After every step the room, the sentence, the
// edges a web can hold on to, and where each sticker lies must agree.
import { describe, expect, it } from 'vitest';
import { takeAway } from './along';
import { dropHanging, hangUp, putAway, resizeHanging, stepHanging, tiltSticker, turnWeb } from './decorating';
import { hangSize, isSticker, isWeb, type HangKind, type Hanging } from './hangings';
import { compareCut, furnishedFrom, type Cut, type Seen } from './reference/carpentry';
import { pick, randomCut } from './reference/cuts';
import { loadPrototype, type Prototype } from './reference/prototype';
import { handStep, numbers } from './reference/steps';
import { pose } from './actions';
import { layoutFor } from './carpentry';
import { boardsFor, sideOf, stickNow, stickPlace } from './stickers';
import { edgesOf } from './webs';

/* eslint-disable @typescript-eslint/no-explicit-any -- the prototype is untyped JavaScript */
type Any = any;
type Rnd = (n: number) => number;

const KINDS: HangKind[] = ['him', 'pic', 'nosferatu', 'raven', 'memento', 'moons', 'web', 'spider', 'sbat', 'sskull', 'sheart'];

const r2 = (v: unknown): unknown =>
  typeof v === 'number' ? Math.round(v * 100) / 100 : Array.isArray(v) ? v.map(r2) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, r2(x)])) : v;

/** Where the hand holds it: a sticker by its middle, a web near its corner, a poster by its middle. */
function handle(room: Seen['room'], h: Hanging): { x: number; y: number } | null {
  if (isSticker(h)) return stickNow(room, h);
  if (isWeb(h)) return { x: h.x + 10, y: h.y + 10 };
  const z = hangSize(h);
  return { x: h.x + z.w / 2, y: h.y + z.h / 2 };
}

/** Hung up near x, as Decorate does: the prototype's new id is given to ours. */
function upCut(proto: Prototype, R: Rnd): Cut {
  const c = proto.c;
  const kind = pick(R, KINDS);
  const cx = R(3400);
  let middle = 0;
  return {
    what: `a ${kind} hung up near ${cx}`,
    theirs: () => {
      c.state = { ...c.state, cx, cy: 300, sel: '' };
      const v = c.view();
      middle = (v.x0 + v.x1) / 2;
      (proto as Any).hangNew(c, kind);
    },
    mine: (r) => hangUp(r, { id: c.state.sel || 'none', kind, middle }),
  };
}

/** Dragged by the hand to (x, y) and let go: over the box it is put away. */
function dragTo(proto: Prototype, { seen, h, x, y }: { seen: Seen; h: Hanging; x: number; y: number }): Cut {
  const c = proto.c;
  const P = proto as Any;
  const from = handle(seen.room, h)!;
  const k = c.crate();
  const box = x > k.x && x < k.x + k.w && y > k.y - 50 && y < k.y + k.h;
  return {
    what: `${h.id} (${h.kind}) dragged to ${x}, ${y}`,
    theirs: () => {
      const at = c.at;
      c.at = () => ({ x, y });
      c.d = { hang: h.id, wx: from.x, wy: from.y, B: Infinity };
      try {
        P.hangMove(c, { clientY: 0 });
        P.hangDrop(c, c.d);
      } finally {
        c.at = at;
        c.d = null;
      }
    },
    mine: (r) => (box ? putAway(r, { id: h.id }) : dropHanging(r, { id: h.id, from, to: { x, y } })),
  };
}

/** Dragged somewhere at random: a sticker often onto a thing, now and then into the box. */
function dragCut(proto: Prototype, R: Rnd, { seen, h }: { seen: Seen; h: Hanging }): Cut {
  const c = proto.c;
  const from = handle(seen.room, h)!;
  let [x, y] = [from.x + R(900) - 450, R(1200) - 400];
  const placed = Object.keys(c.state.P);
  if (isSticker(h) && R(3) && placed.length) {
    const r = c.rect(c.state.P, pick(R, placed));
    [x, y] = [r.x + R(Math.ceil(r.w)), r.y + R(Math.ceil(r.h))];
  }
  if (R(12) === 0) {
    const k = c.crate();
    [x, y] = [k.x + 100, k.y + 40];
  }
  return dragTo(proto, { seen, h, x, y });
}

/** The panel's controls and the arrows on one hanging. */
function changeCut(proto: Prototype, R: Rnd, h: Hanging): Cut {
  const c = proto.c;
  const P = proto as Any;
  const own = () => c.state.hang.find((q: Any) => q.id === h.id);
  const panel = () => {
    c.state = { ...c.state, sel: h.id };
    return c.renderVals().hg;
  };
  const w = R(5);
  if (w === 0) {
    const v = 15 + R(300);
    return { what: `${h.id} sized ${v}`, theirs: () => P.hangSize(c, own(), v), mine: (r) => resizeHanging(r, { id: h.id, percent: v }) };
  }
  if (w === 1 && h.kind === 'web') return { what: `${h.id} turned around`, theirs: () => panel().turn(), mine: (r) => turnWeb(r, { id: h.id }) };
  if (w === 2 && isSticker(h)) {
    const a = R(73) * 5 - 180;
    return { what: `${h.id} tilted ${a}`, theirs: () => panel().tilt({ target: { value: a } }), mine: (r) => tiltSticker(r, { id: h.id, angle: a }) };
  }
  if (w === 3) return { what: `${h.id} put away`, theirs: () => P.keepHang(c, own()), mine: (r) => putAway(r, { id: h.id }) };
  const [dx, dy] = [R(13) - 6, R(13) - 6];
  return { what: `${h.id} stepped ${dx}, ${dy}`, theirs: () => P.hangStep(c, own(), dx, dy), mine: (r) => stepHanging(r, { id: h.id, dx, dy }) };
}

/** Something done to a thing in the room: put in the box, turned, laid down, leaned or nudged (stickers go along). */
function thingCut(proto: Prototype, R: Rnd): Cut | null {
  const placed = Object.keys(proto.c.state.P);
  if (!placed.length) return null;
  const id = pick(R, placed);
  proto.c.state.sel = id;
  const step = handStep(proto, R, { id, kind: 5 + R(7) });
  return {
    what: step.what,
    theirs: step.theirs,
    mine: (r) => {
      const o = step.mine(layoutFor(r), r.state);
      return { room: { ...r, state: o.state }, say: o.say, changed: o.changed };
    },
  };
}

/** One random step: mostly something on the wall, sometimes carpentry or a thing moved. */
function decorCut(proto: Prototype, R: Rnd, seen: Seen): Cut {
  const w = R(10);
  const hs = seen.room.hangings;
  if (w === 0 || !hs.length) return hs.length < 16 ? upCut(proto, R) : randomCut(proto, R, { seen });
  if (w < 4) return randomCut(proto, R, { seen });
  if (w === 4) return thingCut(proto, R) ?? upCut(proto, R);
  const h = pick(R, hs);
  // A sticker on a thing in the box cannot be taken hold of (the prototype's test skips it too).
  return w < 7 && handle(seen.room, h) ? dragCut(proto, R, { seen, h }) : changeCut(proto, R, h);
}

/** What else must agree after a step: the edges, and where each sticker lies. */
function sameAround(proto: Prototype, room: Seen['room'], where: string) {
  const P = proto as Any;
  const theirEdges = P.edgesOf(proto.c).map((e: Any) => ({ id: e.id, ...(e.y != null ? { y: e.y } : { x: e.x, left: e.left }), a: e.a, b: e.b, name: e.n }));
  const ours = edgesOf(room).map((e) => ({ id: e.id, ...(e.y != null ? { y: e.y } : { x: e.x, left: e.left }), a: e.a, b: e.b, name: e.name }));
  expect([where, r2(ours)]).toEqual([where, r2(theirEdges)]);
  for (const h of room.hangings.filter((q) => q.on)) {
    const theirs = P.stickPlace(proto.c, proto.c.state.hang.find((q: Any) => q.id === h.id));
    expect([where, h.id, r2(stickPlace(room, h))]).toEqual([where, h.id, r2(theirs)]);
  }
}

function lockstep(proto: Prototype, { steps, seed }: { steps: number; seed: number }): Record<string, number> {
  const R = numbers(seed);
  let seen: Seen = { room: furnishedFrom(proto), wish: null };
  const said: Record<string, number> = {};
  for (let t = 0; t < steps; t++) {
    const cut = decorCut(proto, R, seen);
    const out = compareCut(proto, seen, { cut, t });
    seen = out;
    sameAround(proto, seen.room, `step ${t}: ${cut.what}`);
    said[out.say] = (said[out.say] ?? 0) + 1;
  }
  return said;
}

describe('what hangs on the wall, compared with the prototype', { timeout: 300_000 }, () => {
  it('800 random steps in the Library', async () => {
    const said = lockstep(await loadPrototype('lib'), { steps: 800, seed: 13 });
    const seen = Object.keys(said).join(' | ');
    for (const s of ['It holds on there.', 'It sticks on:', 'Moved.', 'Turned around.', 'Turned.', 'put away', 'nothing to hold on to']) expect(seen).toContain(s);
  });
  it('every bookcase of the Library taken away: the web and the sticker on them come loose or take hold elsewhere', async () => {
    const p = await loadPrototype('lib');
    const c = p.c;
    let seen: Seen = { room: furnishedFrom(p), wish: null };
    const said: string[] = [];
    for (const [t, id] of (c.state.cases as Any[]).map((q) => q.id as string).entries()) {
      const cut: Cut = { what: `${id} taken away`, theirs: () => (p as Any).caseDown(c, id, true), mine: (r) => takeAway(r, { id, yes: true }) };
      const out = compareCut(p, seen, { cut, t });
      seen = out;
      sameAround(p, seen.room, cut.what);
      said.push(out.say);
    }
    expect(said.join(' ')).toContain('The skull sticker came loose and is put away.');
    expect(seen.room.hangings.filter(isWeb).length).toBeGreaterThan(0);
  });
  it('800 random steps in the Crypt', async () => {
    const said = lockstep(await loadPrototype('crypt'), { steps: 800, seed: 29 });
    expect(Object.keys(said).join(' | ')).toContain('It sticks on:');
  });
});

/** Cuts made one after another on both sides; returns the sentences. Each next cut is made from what is seen then. */
function inTurn(proto: Prototype, cuts: Array<(seen: Seen) => Cut | null>, until = (_say: string) => false): string[] {
  let seen: Seen = { room: furnishedFrom(proto), wish: null };
  const said: string[] = [];
  for (const [t, make] of cuts.entries()) {
    const cut = make(seen);
    if (!cut) continue;
    const out = compareCut(proto, seen, { cut, t });
    seen = out;
    sameAround(proto, seen.room, `step ${t}: ${cut.what}`);
    said.push(out.say);
    if (until(out.say)) break;
  }
  return said;
}

/** The one of this kind on the wall now, hung up first when there is none. */
function oneOf(proto: Prototype, kind: HangKind): string {
  const c = proto.c;
  const there = (c.state.hang as Any[]).find((q) => q.k === kind && !q.on);
  if (there) return there.id;
  c.state = { ...c.state, cx: 1500, cy: 300 };
  (proto as Any).hangNew(c, kind);
  return c.state.sel;
}

/** A thing turned round, or upside down, with the prototype's pose. */
function turnCut(proto: Prototype, id: string): Cut {
  const c = proto.c;
  const f = !c.state.P[id].f;
  return {
    what: `${id} turned round`,
    theirs: () => {
      c.state = { ...c.state, sel: id };
      c.pose({ f });
    },
    mine: (r) => {
      const o = pose(layoutFor(r), r.state, { id, change: { flipped: f } });
      return { room: { ...r, state: o.state }, say: o.say, changed: o.changed };
    },
  };
}

/** Points around a box: its edges and corners, exactly `d` outside it and one more. */
function around(b: { x: number; y: number; w: number; h: number }, d: number): Array<[number, number]> {
  const [mx, my] = [b.x + b.w / 2, b.y + b.h / 2];
  return [d, d + 1].flatMap((e) => [
    [mx, b.y - e], [mx, b.y + b.h + e], [b.x - e, my], [b.x + b.w + e, my], [b.x - e, b.y - e], [b.x + b.w + e, b.y + b.h + e],
  ] as Array<[number, number]>);
}

describe('what hangs on the wall, everywhere on the wall, compared with the prototype', { timeout: 600_000 }, () => {
  for (const home of ['lib', 'crypt'] as const) {
    for (const kind of ['web', 'spider', 'raven', 'sskull'] as const) {
      it(`${home}: a ${kind} dragged all over the wall`, async () => {
        const p = await loadPrototype(home);
        const id = oneOf(p, kind);
        const W = p.c.W();
        const points: Array<[number, number]> = [];
        for (let y = -470; y < 800; y += 61) for (let x = 0; x < W + 80; x += 71) points.push([x, y]);
        const said = inTurn(p, points.map(([x, y]) => (seen) => {
          const h = seen.room.hangings.find((q) => q.id === id);
          return h ? dragTo(p, { seen, h, x, y }) : null;
        }));
        expect(said.some((s) => s === 'Moved.' || s.startsWith('It sticks on'))).toBe(true);
      });
    }
    // The Library's wall is full after 20 (one hung smaller after 14); the Crypt's takes 42 and adds nothing new.
    it.runIf(home === 'lib')(`${home}: posters hung up until the wall is full`, async () => {
      const p = await loadPrototype(home);
      const said = inTurn(p, Array.from({ length: 70 }, (_, j) => () => {
        const c = p.c;
        const kind = (['him', 'moons', 'raven', 'pic'] as const)[j % 4]!;
        let middle = 0;
        return {
          what: `a ${kind} hung up`,
          theirs: () => {
            c.state = { ...c.state, cx: (j * 397) % c.W(), cy: 300, sel: '' };
            const v = c.view();
            middle = (v.x0 + v.x1) / 2;
            (p as Any).hangNew(c, kind);
          },
          mine: (r) => hangUp(r, { id: c.state.sel || 'none', kind, middle }),
        };
      }), (s) => s.startsWith('No free wall'));
      expect(said).toContain('No free wall for it. Take something down first.');
    });
    it(`${home}: a sticker let go right at the edges of every flat thing and board, and on things turned round`, async () => {
      const p = await loadPrototype(home);
      const c = p.c;
      const id = oneOf(p, 'sbat');
      const room = furnishedFrom(p);
      // Every decoration, and four Pops in their boxes (the Crypt has forty, all alike).
      const placed = Object.keys(c.state.P);
      const boxed = placed.filter((k) => room.thing(k).views && sideOf(room.thing(k), room.state.spots[k]!)).slice(0, 4);
      const flat = [...placed.filter((k) => room.thing(k).shape === 'decoration'), ...boxed];
      const onThings: Array<[number, number]> = [];
      for (const k of flat) {
        const r = c.rect(c.state.P, k);
        for (let y = r.y - 2; y <= r.y + r.h + 2; y += 7) for (let x = r.x - 2; x <= r.x + r.w + 2; x += 5) onThings.push([x, y]);
      }
      const targets = [...onThings];
      for (const b of boardsFor(room)) targets.push(...around({ x: b.X - (b.bw * b.k) / 2, y: b.Y - (b.bh * b.k) / 2, w: b.bw * b.k, h: b.bh * b.k }, b.reach));
      const drag = ([x, y]: [number, number]) => (seen: Seen) => dragTo(p, { seen, h: seen.room.hangings.find((q) => q.id === id)!, x, y });
      const turns = flat.map((k) => () => turnCut(p, k));
      const r0 = c.rect(c.state.P, flat[0]!);
      const step = (dx: number) => () => ({
        what: `the sticker stepped ${dx}`,
        theirs: () => (p as Any).hangStep(c, c.state.hang.find((q: Any) => q.id === id), dx, 0),
        mine: (r: Seen['room']) => stepHanging(r, { id, dx, dy: 0 }),
      });
      const edge = [drag([r0.x + r0.w / 2, r0.y + r0.h / 2]), ...Array.from({ length: 30 }, () => step(6)), ...Array.from({ length: 30 }, () => step(-6))];
      const said = inTurn(p, [...targets.map(drag), ...turns, ...onThings.map(drag), ...edge]);
      for (const s of ['It sticks on:', 'It only holds on the smooth part of that.', 'That is the edge of it.']) expect(said.join(' | ')).toContain(s);
    });
  }
});
