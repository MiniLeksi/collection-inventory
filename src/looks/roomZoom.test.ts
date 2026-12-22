import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ROOM_ZOOM_MAX, ROOM_ZOOM_MIN, ROOM_ZOOMS, roomZoom, stepRoomZoom, wheelRoomZoom, zoomAim, zoomRooms } from './roomZoom';

beforeEach(() => localStorage.clear());
afterEach(() => vi.restoreAllMocks());

describe('how close the rooms are (spec Z1, Z4)', () => {
  it('goes step by step from 50 % to 300 % and back, and stops at either end', () => {
    const up = [ROOM_ZOOM_MIN as number];
    while (up.at(-1)! < ROOM_ZOOM_MAX) up.push(stepRoomZoom(up.at(-1)!, 1));
    expect(up).toEqual([...ROOM_ZOOMS]);
    expect(stepRoomZoom(ROOM_ZOOM_MAX, 1)).toBe(ROOM_ZOOM_MAX);
    expect(stepRoomZoom(ROOM_ZOOM_MIN, -1)).toBe(ROOM_ZOOM_MIN);
    expect(stepRoomZoom(2.5, -1)).toBe(2);
    expect(stepRoomZoom(2.5, 0)).toBe(1);
  });

  it('from between two steps goes to the nearest one that way', () => {
    expect(stepRoomZoom(1.1, 1)).toBe(1.25);
    expect(stepRoomZoom(1.1, -1)).toBe(1);
  });

  it('a notch of the wheel is a fair step, the same for every mouse; a pinch goes smoothly', () => {
    expect(wheelRoomZoom(1, -100)).toBeCloseTo(1.221, 3);
    expect(wheelRoomZoom(1, -240)).toBe(wheelRoomZoom(1, -100));
    expect(wheelRoomZoom(1.221, 100)).toBeCloseTo(1, 2);
    expect(wheelRoomZoom(1, -2)).toBeCloseTo(1.02, 3);
    expect(wheelRoomZoom(3, -100)).toBe(3);
    expect(wheelRoomZoom(0.5, 100)).toBe(0.5);
    expect(wheelRoomZoom(1.5, Number.NaN)).toBe(1.5);
  });

  it('is remembered on this device; anything damaged is the whole wall', () => {
    expect(roomZoom()).toBe(1);
    zoomRooms((z) => stepRoomZoom(z, 1));
    expect(roomZoom()).toBe(1.25);
    expect(localStorage.getItem('shelf-room-zoom')).toBe('1.25');
    for (const bad of ['', 'big', '0', '-2', '99', 'NaN', '{}']) {
      localStorage.setItem('shelf-room-zoom', bad);
      expect(roomZoom(), bad).toBe(1);
    }
  });

  it('works without storage until the app closes', () => {
    const blocked = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    zoomRooms(() => 2);
    expect(roomZoom()).toBe(2);
    blocked.mockRestore();
    zoomRooms(() => 1);
    expect(roomZoom()).toBe(1);
  });

  it('knows where the last zoom was aimed; the keys and buttons aim nowhere', () => {
    zoomRooms(() => 1.5, { x: 3, y: 4 });
    expect(zoomAim()).toEqual({ x: 3, y: 4 });
    zoomRooms(() => 2);
    expect(zoomAim()).toBeNull();
  });
});
