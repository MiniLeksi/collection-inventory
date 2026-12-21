// How the Choir's wheel turns (package P11a, spec CH5 and CH6).
import { describe, expect, it } from 'vitest';
import { angleOf, frontTwo, fromFront, OPEN, settled, spokeAt, spun, stepped, turnedTo } from './wheelTurn';

const fifty = Array.from({ length: 50 }, (_, i) => `c${i}`);

describe('CH5 the two in front', () => {
  it('standing at j + 0.5, place j is left of the pole and j + 1 right; past the end it goes round', () => {
    expect(frontTwo(fifty, 0.5)).toEqual(['c0', 'c1']);
    expect(frontTwo(fifty, 49.5)).toEqual(['c49', 'c0']);
    expect(frontTwo(fifty, -0.5)).toEqual(['c49', 'c0']);
    expect(frontTwo(['solo'], 0.5)).toEqual(['solo']);
    expect(frontTwo([], 0.5)).toEqual([]);
  });

  it('the two in front open OPEN degrees each way, the rest share the circle behind, the farthest pointing away', () => {
    expect(angleOf(-0.5, 50)).toBe(-OPEN);
    expect(angleOf(0.5, 50)).toBe(OPEN);
    expect(angleOf(25, 50)).toBeCloseTo(180);
    expect(angleOf(-25, 50)).toBeCloseTo(-180);
    expect(angleOf(1.5, 50)).toBeGreaterThan(OPEN);
    expect(fromFront(0, 0.5, 50)).toBe(-0.5);
    expect(fromFront(1, 0.5, 50)).toBe(0.5);
    expect(fromFront(49, 0.5, 50)).toBe(-1.5);
  });

  it('only the two in front take a click, and the farther a CD is, the darker it is', () => {
    expect([spokeAt(-0.5, 50).near, spokeAt(0.5, 50).near, spokeAt(1.5, 50).near]).toEqual([true, true, false]);
    expect(spokeAt(0.5, 50).dark).toBe(0);
    expect(spokeAt(20, 50).dark).toBeGreaterThan(spokeAt(2, 50).dark);
  });
});

describe('CH6 every CD can be reached', () => {
  it('fifty steps on, one CD at a time, bring every CD of fifty to the front, and the fifty-first is the first again', () => {
    let to = 0.5;
    const seen = new Set<string>();
    for (let n = 0; n < 50; n++) {
      seen.add(frontTwo(fifty, to)[1]!);
      to = stepped(to, 1);
    }
    expect(seen.size).toBe(50);
    expect(frontTwo(fifty, to)).toEqual(['c0', 'c1']);
    expect(stepped(to, -1)).toBe(to - 1);
  });

  it('turning to a CD takes the short way, and brings it in front: from the left when it was back along the order', () => {
    for (const id of fifty) expect(frontTwo(fifty, turnedTo(fifty, 0.5, id))).toContain(id);
    const right = turnedTo(fifty, 0.5, 'c5');
    expect(frontTwo(fifty, right)[1]).toBe('c5');
    expect(right).toBe(4.5);
    const left = turnedTo(fifty, 0.5, 'c45');
    expect(frontTwo(fifty, left)[0]).toBe('c45');
    expect(left).toBe(-4.5);
    expect(turnedTo(fifty, 0.5, 'c1')).toBe(0.5);
    expect(turnedTo(fifty, 0.7, 'gone')).toBe(0.7);
  });

  it('stands still on a half place, and a scroll turns at most one and a half CDs', () => {
    expect(settled(3.9)).toBe(3.5);
    expect(settled(-0.2)).toBe(-0.5);
    expect(spun({ dx: 0, dy: 100, mode: 0 })).toBe(1);
    expect(spun({ dx: 0, dy: -900, mode: 0 })).toBe(-1.5);
    expect(spun({ dx: 50, dy: 10, mode: 0 })).toBe(0.5);
    expect(spun({ dx: 0, dy: 3, mode: 1 })).toBe(0.99);
  });
});
