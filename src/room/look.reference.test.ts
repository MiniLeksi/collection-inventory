// @vitest-environment node
// A bookcase's look gives exactly what the approved prototype gives (package P4b): to a coffin only when everything
// fits inside, with the prototype's sentences; mixed with carpentry, so stepped rows and dividers meet a coffin too.
import { describe, expect, it } from 'vitest';
import { changeLook, type BookcaseLook } from './look';
import { compareCut, furnishedFrom, plainWalls, type Cut, type Seen } from './reference/carpentry';
import { pick, randomCut } from './reference/cuts';
import { dividerFrom } from './reference/prototype';
import { newDivider, setDivider } from './dividers';
import { loadPrototype, type Prototype } from './reference/prototype';
import { numbers } from './reference/steps';

/* eslint-disable @typescript-eslint/no-explicit-any -- the prototype is untyped JavaScript */
type Any = any;

const LOOKS: BookcaseLook[] = ['wood', 'glass', 'stone', 'coffin'];

function lookCut(proto: Prototype, { id, look }: { id: string; look: BookcaseLook }): Cut {
  return { what: `${id} as ${look}`, theirs: () => (proto as Any).lookGo(proto.c, id, look), mine: (r) => changeLook(r, { id, look }) };
}

/** Looks and carpentry at random, one after another; the sentences seen. */
function lockstep(proto: Prototype, { steps, seed }: { steps: number; seed: number }): Set<string> {
  const R = numbers(seed);
  plainWalls(proto);
  let seen: Seen = { room: furnishedFrom(proto), wish: null };
  const said = new Set<string>();
  for (let t = 0; t < steps; t++) {
    const id = pick(R, proto.c.state.cases as Any[]).id as string;
    const cut = R(2) ? lookCut(proto, { id, look: pick(R, LOOKS) }) : randomCut(proto, R, { seen, only: id });
    const out = compareCut(proto, seen, { cut, t });
    seen = out;
    said.add(out.say);
  }
  return said;
}

describe('a bookcase in another look, compared with the prototype', { timeout: 300_000 }, () => {
  it('looks and carpentry at random in both rooms: a coffin only when everything fits', async () => {
    const said = new Set([...lockstep(await loadPrototype('lib'), { steps: 400, seed: 13 }), ...lockstep(await loadPrototype('crypt'), { steps: 400, seed: 37 })]);
    for (const s of ['It is a coffin now.', 'It is wood now.', 'It is glass now.', 'It is stone now.']) expect(said).toContain(s);
    expect([...said].some((s) => s.endsWith('would stick out. A coffin is narrow at the top and the foot.'))).toBe(true);
  });
  it('a divider at the very end of the rows: no bookcase can become a coffin', async () => {
    const p = await loadPrototype('crypt');
    const c = p.c;
    plainWalls(p);
    let seen: Seen = { room: furnishedFrom(p), wish: null };
    const said: string[] = [];
    let t = 0;
    const step = (cut: () => Cut) => {
      seen = compareCut(p, seen, { cut: cut(), t: t++ });
      said.push((seen as Any).say);
    };
    for (const id of (c.state.cases as Any[]).filter((q) => q.k !== 'coffin').map((q) => q.id as string)) {
      const n = (c.kase(id).rows ?? [1, 2, 3, 4]).length;
      step(() => ({ what: `a divider in ${id}`, theirs: () => c.newDiv(id, 0, n - 1), mine: (r) => newDivider(r, { id, ja: 0, jb: n - 1, middle: (c.view().x0 + c.view().x1) / 2 }) }));
      const d = () => c.kase(id).div.at(-1);
      step(() => ({ what: `${id}'s divider to the end`, theirs: () => c.divSet(id, { ...d(), x: 0 }, 'place'), mine: (r) => setDivider(r, { id, d: { ...dividerFrom(d()), x: 0 }, key: 'place' }) }));
      step(() => lookCut(p, { id, look: 'coffin' }));
    }
    expect(said).toContain('A divider would stick out. A coffin is narrow at the top and the foot.');
  });
});
