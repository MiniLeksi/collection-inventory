// A "hybrid logical clock" (ADR 0006): it gives every change a stamp that
//  - follows real time when the device clock is right,
//  - never goes backwards, even if a device clock is wrong or set back,
//  - always moves past any stamp seen from another device.
// So "the later edit wins" works the same way on every device.

export interface Clock {
  /** Milliseconds since 1970, from the device clock or from a newer stamp seen elsewhere. */
  wall: number;
  /** Counts edits within the same millisecond. */
  counter: number;
}

/** The clock for a new local edit at device time `now`. */
export function tick(clock: Clock, now: number): Clock {
  if (now > clock.wall) return { wall: now, counter: 0 };
  return { wall: clock.wall, counter: clock.counter + 1 };
}

/** The clock after seeing a stamp from another device, so the next local edit sorts after it. */
export function receive(clock: Clock, seen: Clock, now: number): Clock {
  const wall = Math.max(clock.wall, seen.wall, now);
  if (wall === clock.wall && wall === seen.wall) return { wall, counter: Math.max(clock.counter, seen.counter) + 1 };
  if (wall === clock.wall) return { wall, counter: clock.counter + 1 };
  if (wall === seen.wall) return { wall, counter: seen.counter + 1 };
  return { wall, counter: 0 };
}

/**
 * Text form of a stamp: "000001765792800000:00042:device-id". Fixed-width numbers make plain text sorting
 * match time order; the device id at the end breaks exact ties the same way everywhere.
 */
export function formatStamp(clock: Clock, deviceId: string): string {
  return `${String(clock.wall).padStart(15, '0')}:${String(clock.counter).padStart(5, '0')}:${deviceId}`;
}

export function parseStamp(stamp: string): { clock: Clock; deviceId: string } {
  const [wall, counter, ...rest] = stamp.split(':');
  return { clock: { wall: Number(wall), counter: Number(counter) }, deviceId: rest.join(':') };
}
