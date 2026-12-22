// The wall walks along while a book is carried near the room's left or right edge (spec M13).
import { describe, expect, it } from 'vitest';
import { CLIMB_PX, climbWay, EDGE_PX, walkWay } from './edgeWalk';

const room = { left: 100, right: 900, top: 50, bottom: 450 };

describe('which way the wall walks', () => {
  it(`walks left within ${EDGE_PX} px of the left edge, right within ${EDGE_PX} px of the right edge, and not in between`, () => {
    expect(walkWay(room, { x: 100 + EDGE_PX - 1, y: 200 })).toBe(-1);
    expect(walkWay(room, { x: 100 + EDGE_PX, y: 200 })).toBe(0);
    expect(walkWay(room, { x: 500, y: 200 })).toBe(0);
    expect(walkWay(room, { x: 900 - EDGE_PX, y: 200 })).toBe(0);
    expect(walkWay(room, { x: 900 - EDGE_PX + 1, y: 200 })).toBe(1);
  });

  it('keeps walking when the pointer is past the edge, but not when it is above or below the room', () => {
    expect(walkWay(room, { x: 20, y: 200 })).toBe(-1);
    expect(walkWay(room, { x: 1200, y: 200 })).toBe(1);
    expect(walkWay(room, { x: 20, y: 40 })).toBe(0);
    expect(walkWay(room, { x: 1200, y: 460 })).toBe(0);
  });

  it(`Z4: goes up within ${CLIMB_PX} px of the top edge and down within ${CLIMB_PX} px of the bottom one, over the room only`, () => {
    expect(climbWay(room, { x: 500, y: 50 + CLIMB_PX - 1 })).toBe(-1);
    expect(climbWay(room, { x: 500, y: 50 + CLIMB_PX })).toBe(0);
    expect(climbWay(room, { x: 500, y: 450 - CLIMB_PX })).toBe(0);
    expect(climbWay(room, { x: 500, y: 450 - CLIMB_PX + 1 })).toBe(1);
    for (const out of [{ x: 500, y: 49 }, { x: 500, y: 451 }, { x: 99, y: 60 }, { x: 901, y: 440 }]) expect(climbWay(room, out)).toBe(0);
  });
});
