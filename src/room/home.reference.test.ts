// @vitest-environment node
// Walking through the door and carrying things to the other room give exactly what the approved prototype gives
// (package P4b stage 4c): both rooms and the shared unpacking box are compared after every step, with the sentence.
import { describe, expect, it } from 'vitest';
import { toBoard } from './actions';
import { layoutFor } from './carpentry';
import { actedHere, carry, walk, type Home, type Walked } from './home';
import { furnishedFrom, plainWalls } from './reference/carpentry';
import { loadPrototype, ours, type Prototype } from './reference/prototype';
import { numbers, toBoardTheirs } from './reference/steps';

/* eslint-disable @typescript-eslint/no-explicit-any -- the prototype is untyped JavaScript */
type Any = any;

/** Both of the prototype's rooms, the one the owner is in first. */
function homeFrom(proto: Prototype): Home {
  const c = proto.c;
  return { here: furnishedFrom(proto), there: c.as((proto as Any).around(c.state), () => furnishedFrom(proto)) };
}

const r2 = (v: unknown): unknown =>
  typeof v === 'number' ? Math.round(v * 100) / 100 : Array.isArray(v) ? v.map(r2) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, r2(x)])) : v;
const picture = (home: Home) => r2([home.here, home.there].map((r) => ({ room: r.wall.room, wall: r.wall, spots: r.state.spots, box: r.state.box, hangings: r.hangings })));

interface Step {
  what: string;
  theirs: () => void;
  mine: (home: Home) => Walked;
}

/** One step: through the door, carrying some things over, or unpacking some of the box onto a board here. */
function homeStep(proto: Prototype, R: (n: number) => number): Step {
  const P = proto as Any;
  const c = proto.c;
  const k = R(4);
  if (k === 0) return { what: 'through the door', theirs: () => P.enter(c, {}), mine: (h) => ({ home: walk(h), say: '', changed: true }) };
  const here = Object.keys(c.state.P);
  if (k < 3 && here.length) {
    const ids = [...new Set([0, 1, 2].slice(0, 1 + R(3)).map(() => (R(4) || !c.state.box.length ? here[R(here.length)]! : c.state.box[R(c.state.box.length)])))];
    return { what: `carry ${ids.join(' ')}`, theirs: () => P.carry(c, ids), mine: (h) => carry(h, ids) };
  }
  const boards = c.boards();
  const b = boards[R(boards.length)];
  const ids = (c.state.box as string[]).slice(0, 1 + R(3));
  const board = ours(proto).ids.get(b.id) ?? b.id;
  return {
    what: `unpack ${ids.join(' ')} to ${b.id}`,
    theirs: () => toBoardTheirs(proto, ids, b.id),
    mine: (h) => {
      const o = toBoard(layoutFor(h.here), h.here.state, { ids, board });
      return { home: actedHere(h, o.state), say: o.say, changed: o.changed };
    },
  };
}

/** Random steps through both rooms, compared after each; the sentences seen. */
function lockstep(proto: Prototype, { steps, seed }: { steps: number; seed: number }): Set<string> {
  const R = numbers(seed);
  plainWalls(proto);
  let home = homeFrom(proto);
  const said = new Set<string>();
  for (let t = 0; t < steps; t++) {
    const step = homeStep(proto, R);
    proto.c.state = { ...proto.c.state, say: '' };
    step.theirs();
    const got = step.mine(home);
    const where = `step ${t}: ${step.what}`;
    expect([where, got.say]).toEqual([where, proto.c.state.say]);
    expect([where, picture(got.home)]).toEqual([where, picture(homeFrom(proto))]);
    home = got.home;
    said.add(got.say);
  }
  return said;
}

describe('the two rooms, compared with the prototype', { timeout: 300_000 }, () => {
  it('walking and carrying from the Library, 300 steps', async () => {
    const said = lockstep(await loadPrototype('lib'), { steps: 300, seed: 3 });
    expect(said).toContain('It is in the unpacking box. Drag it to a place here.');
    expect(said).toContain('They are in the unpacking box. Drag them to a place here.');
  });
  it('walking and carrying from the Crypt, 300 steps', async () => {
    lockstep(await loadPrototype('crypt'), { steps: 300, seed: 29 });
  });
  it('walking there and back changes nothing in either room', async () => {
    const p = await loadPrototype('crypt');
    const home = homeFrom(p);
    expect(walk(walk(home))).toEqual({ here: { ...home.here, state: { ...home.here.state, push: '' } }, there: { ...home.there, state: { ...home.there.state, push: '' } } });
  });
});
