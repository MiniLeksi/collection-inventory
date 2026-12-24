// @vitest-environment node
// W15 and W16: glass and stone bookcases, and the light inside glass, are drawn exactly as in the approved prototype.
import { describe, expect, it } from 'vitest';
import { shapeOf } from '../bookcase';
import { bookcaseFrom, loadPrototype } from '../reference/prototype';
import { doorsOf, lightsOf } from './glassDrawing';
import { woodDrawing, type BookcaseLook } from './woodDrawing';

/* eslint-disable @typescript-eslint/no-explicit-any -- the prototype is untyped JavaScript */
type Any = any;

/** Bookcases as the prototype keeps them: plain, narrow, wide, stepped, low, high and with dividers. */
const CASES: Any[] = [
  { n: 'plain' },
  { n: 'narrow', w: 280 },
  { n: 'wide', w: 1400 },
  { n: 'one low row', rows: [{ id: 's1', h: 60, t: 18 }] },
  { n: 'stepped', w: 900, rows: [{ id: 's1', h: 152, t: 14, r: 420 }, { id: 's2', h: 152, t: 9, l: 200, side: 'l' }, { id: 's3', h: 200, t: 24 }] },
  { n: 'high, with dividers', w: 772, rows: [1, 2, 3, 4, 5].map((i) => ({ id: `s${i}`, h: 170, t: 14 })), div: [{ id: 'd1', x: 340, t: 14, a: 's1', b: 's3' }, { id: 'd2', x: 150, t: 9, a: 's4', b: 's5', k: 80 }, { id: 'd3', x: 500, t: 9, a: 's5', b: 's5' }] },
];
const all = (look: BookcaseLook) => CASES.map((c) => [`${look}, ${c.n}`, { id: 'c1', x: 0, ...c, ...(look === 'wood' ? {} : { k: look }) }] as const);

/** Left, top, width and height of a style written by the prototype. */
const measured = (style: string) => ['left', 'top', 'width', 'height'].map((k) => Number(new RegExp(`(?:^|;)${k}:(-?[\\d.]+)px`).exec(style)![1]));

async function theirs(c: Any): Promise<Any> {
  const proto = (await loadPrototype('lib')) as Any;
  proto.c.setState({ cases: [c], P: {}, sh: [], hang: [] });
  return proto.c.renderVals().cases[0];
}

describe('W15 each kind of bookcase', () => {
  it.each([...all('wood'), ...all('glass'), ...all('stone')])('%s: drawn exactly as in the approved prototype', async (_, c) => {
    const { A, F } = await theirs(c);
    const drawn = 'abcdefghijklm'.split('').filter((k) => A[k] && A[k] !== 'M0 0');
    const look = (c as Any).k ?? 'wood';
    const mine = woodDrawing(shapeOf(bookcaseFrom(c)), look);
    expect(mine.map((p) => p.d)).toEqual(drawn.map((k) => A[k]));
    expect(mine.map((p) => p.stroke ?? p.fill)).toEqual(drawn.map((k) => F[k]));
  });
});

describe('W16 the light in a glass cabinet', () => {
  it.each(all('glass'))('%s: from the top of every row, where the prototype has it', async (_, c) => {
    const { lights } = await theirs(c);
    const boxes = (lights as Any[]).map(({ style }) => measured(style));
    expect(lightsOf(shapeOf(bookcaseFrom(c))).map((l) => [l.left, l.top, l.width, l.height])).toEqual(boxes);
    expect(boxes).toHaveLength(((c as Any).rows ?? [1, 2, 3, 4]).length);
  });
});

describe('W16 the doors of a glass cabinet', () => {
  it.each(all('glass'))('%s: both where the prototype has them', async (_, c) => {
    const proto = (await loadPrototype('lib')) as Any;
    proto.c.setState({ cases: [c], P: {}, sh: [], hang: [] });
    const [pane] = proto.c.renderVals().panes as Any[];
    expect(doorsOf(shapeOf(bookcaseFrom(c))).map((d) => [d.left, d.top, d.width, d.height])).toEqual([measured(pane.l), measured(pane.r)]);
  });
});
