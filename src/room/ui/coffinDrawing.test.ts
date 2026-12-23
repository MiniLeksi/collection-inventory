// @vitest-environment node
// B-046: a coffin is drawn in its own shape (narrow at the top and the foot), exactly as the approved prototype draws
// it, so that the room shows where its shelves have space and where they have none.
import { describe, expect, it } from 'vitest';
import { shapeOf, type Bookcase } from '../bookcase';
import { bookcaseFrom, loadPrototype } from '../reference/prototype';
import { woodDrawing } from './woodDrawing';

/* eslint-disable @typescript-eslint/no-explicit-any -- the prototype is untyped JavaScript */
type Any = any;

/** Coffins of the prototype: its own, narrow, wide, with many rows, high, and with dividers. */
const COFFINS: Any[] = [
  { id: 'k1', x: 1400, n: 'The undead', k: 'coffin', w: 560 },
  { id: 'c1', x: 0, n: 'By the window', k: 'coffin' },
  { id: 'c2', x: 0, n: 'Narrow', k: 'coffin', w: 280 },
  { id: 'c3', x: 0, n: 'Wide', k: 'coffin', w: 1400, rows: [{ id: 's1', h: 120, t: 18 }, { id: 's2', h: 300, t: 8 }] },
  { id: 'c4', x: 0, n: 'High', k: 'coffin', rows: [1, 2, 3, 4, 5, 6].map((n) => ({ id: `s${n}`, h: 152, t: 14 })), div: [{ id: 'd1', x: 340, t: 14, a: 's1', b: 's3' }, { id: 'd2', x: 300, t: 9, a: 's5', b: 's6', k: 80 }] },
];

/** The corners of a drawn outline: "M1 2L3 4…Z". */
const corners = (d: string) => [...d.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map((m): [number, number] => [Number(m[1]), Number(m[2])]);

describe('B-046 a coffin bookcase', () => {
  it.each(COFFINS.map((c) => [c.n as string, c] as const))('%s: drawn exactly as in the approved prototype', async (_, c) => {
    const proto = (await loadPrototype('lib')) as Any;
    proto.c.setState({ cases: [c], P: {}, sh: [], hang: [] });
    const { A } = proto.c.renderVals().cases[0];
    const theirs = 'abcdefghijklm'.split('').map((k) => A[k] as string).filter((d) => d && d !== 'M0 0');
    expect(woodDrawing(shapeOf(bookcaseFrom(c)), 'coffin').map((p) => p.d)).toEqual(theirs);
  });

  it.each(COFFINS.map((c) => [c.n as string, bookcaseFrom(c)] as const))('%s: every shelf is drawn inside the coffin, as long as things may stand on it', (_, c: Bookcase) => {
    const shape = shapeOf(c);
    const pieces = woodDrawing(shape, 'coffin').map((p) => p.d);
    const boards = pieces[7]!.split('Z').filter(Boolean);
    expect(boards).toHaveLength(shape.rows.length);
    boards.forEach((d, j) => {
      const [left, right] = [Number(/^M([\d.]+)/.exec(d)![1]), Number(/H([\d.]+)/.exec(d)![1])];
      const row = shape.rows[j]!;
      expect(Math.abs(left - (60 + row.left))).toBeLessThan(13); // the shelf slants with the coffin over its own thickness
      expect(Math.abs(right - (shape.W - 60 - row.right))).toBeLessThan(13);
    });
    const outline = corners(pieces[0]!);
    const widest = Math.max(...outline.map(([x]) => x)) - Math.min(...outline.map(([x]) => x));
    expect(outline[1]![0] - outline[0]![0]).toBeLessThan(0); // from the top it goes outward to the shoulder
    expect(outline.at(-1)![0] - outline[0]![0]).toBeLessThan(widest * 0.75); // narrow at the top
  });

  it('the other looks are drawn as before', () => {
    const plain = { id: 'c', x: 0, name: 'C' };
    const paths = (look: 'wood' | 'glass' | 'stone') => woodDrawing(shapeOf({ ...plain, shape: look }), look).map((p) => p.d);
    expect(paths('glass')).toEqual(paths('wood'));
    expect(paths('stone')).toEqual(paths('wood'));
  });
});
