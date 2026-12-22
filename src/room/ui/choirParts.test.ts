// Where the parts of an open case stand (spec CH8, CH9 and CH17).
import { describe, expect, it } from 'vitest';
import { MOST_DISCS } from '../choir';
import { partsApart } from './choirParts';

describe('CH17 the parts of an open case, side by side', () => {
  it('one disc stands as it always did', () => {
    const { places, scale } = partsApart(1);
    expect(places.map((x) => +x.toFixed(2))).toEqual([-1.29, -0.43, 0.43, 1.29]);
    expect(scale).toBe(1);
  });

  it('with any number of discs they stand in order round the middle, no wider than with one, each disc partly in sight', () => {
    for (let discs = 1; discs <= MOST_DISCS; discs++) {
      const { places, scale } = partsApart(discs);
      expect(places).toHaveLength(discs + 3);
      expect(places[0]! + places.at(-1)!).toBeCloseTo(0);
      const steps = places.slice(1).map((x, i) => (x - places[i]!) * scale);
      expect(Math.min(...steps), `${discs} discs`).toBeGreaterThan(0.1);
      expect((places.at(-1)! - places[0]! + 1) * scale).toBeCloseTo(3.58);
    }
  });
});
