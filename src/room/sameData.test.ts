// Telling that two readings of the rooms hold the same data (decision 143).
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { sameData } from './sameData';

describe('the same data', () => {
  it('is the same for equal plain data in any key order, and different for any difference', () => {
    expect(sameData({ a: 1, b: [1, { c: 'x' }] }, { b: [1, { c: 'x' }], a: 1 })).toBe(true);
    expect(sameData(NaN, NaN)).toBe(true);
    const differ: Array<[unknown, unknown]> = [
      [{ a: 1 }, { a: 2 }],
      [{ a: 1 }, { a: 1, b: 1 }],
      [{ a: undefined }, { b: undefined }],
      [{ a: undefined }, {}],
      [[1, 2], [2, 1]],
      [[1], { 0: 1 }],
      [null, {}],
      [0, '0'],
      [new Date(1), new Date(1)],
      [{ at: { x: 1 } }, { at: { x: 1.5 } }],
    ];
    for (const [a, b] of differ) expect([a, b, sameData(a, b)]).toEqual([a, b, false]);
  });

  it('agrees with a deep comparison on random data (promise)', async () => {
    const data = fc.jsonValue({ maxDepth: 3 });
    await fc.assert(
      fc.asyncProperty(data, data, async (a, b) => {
        expect(sameData(a, structuredClone(a))).toBe(true);
        expect(sameData(a, b)).toBe(JSON.stringify(sortKeys(a)) === JSON.stringify(sortKeys(b)));
      }),
    );
  });
});

/** The same value with every object's keys in order, so JSON text can compare it. */
function sortKeys(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(sortKeys);
  if (v && typeof v === 'object') return Object.fromEntries(Object.keys(v).sort().map((k) => [k, sortKeys((v as Record<string, unknown>)[k])]));
  return v;
}
