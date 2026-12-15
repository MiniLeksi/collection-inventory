import { describe, expect, it } from 'vitest';
import { formatStamp, parseStamp, receive, tick, type Clock } from './clock';

const start: Clock = { wall: 0, counter: 0 };

describe('hybrid logical clock (ADR 0006)', () => {
  it('follows the device time when it moves forward', () => {
    expect(tick(start, 1000)).toEqual({ wall: 1000, counter: 0 });
  });

  it('still moves forward when two edits happen in the same millisecond', () => {
    const a = tick(start, 1000);
    expect(tick(a, 1000)).toEqual({ wall: 1000, counter: 1 });
  });

  it('never goes backwards, even if the device clock is set back', () => {
    const a = tick(start, 5000);
    expect(tick(a, 1000)).toEqual({ wall: 5000, counter: 1 });
  });

  it('jumps ahead of a newer stamp received from another device', () => {
    const local = tick(start, 1000);
    expect(receive(local, { wall: 9000, counter: 3 }, 2000)).toEqual({ wall: 9000, counter: 4 });
  });

  it('ignores an older received stamp', () => {
    const local = tick(start, 5000);
    expect(receive(local, { wall: 1000, counter: 7 }, 5000)).toEqual({ wall: 5000, counter: 1 });
  });
});

describe('stamps', () => {
  it('sort as text in the same order as time, with the device id breaking exact ties', () => {
    const stamps = [
      formatStamp({ wall: 20, counter: 0 }, 'b'),
      formatStamp({ wall: 3, counter: 12 }, 'a'),
      formatStamp({ wall: 3, counter: 2 }, 'z'),
      formatStamp({ wall: 20, counter: 0 }, 'a'),
    ];
    expect([...stamps].sort()).toEqual([stamps[2], stamps[1], stamps[3], stamps[0]]);
  });

  it('round-trip through text', () => {
    const s = formatStamp({ wall: 1765792800000, counter: 42 }, 'dev-1');
    expect(parseStamp(s)).toEqual({ clock: { wall: 1765792800000, counter: 42 }, deviceId: 'dev-1' });
  });
});
