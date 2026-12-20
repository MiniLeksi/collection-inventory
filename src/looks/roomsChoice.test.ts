import { afterEach, describe, expect, it, vi } from 'vitest';
import { saveTryRooms, showsRooms } from './roomsChoice';

const narrow = (matches: boolean) => vi.stubGlobal('matchMedia', () => ({ matches }));

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});

describe('showsRooms (RD8, L1)', () => {
  it('only when the switch is on and the window is not the phone\'s', () => {
    narrow(false);
    expect(showsRooms()).toBe(false);
    saveTryRooms(true);
    expect(showsRooms()).toBe(true);
    narrow(true);
    expect(showsRooms()).toBe(false);
  });
});
