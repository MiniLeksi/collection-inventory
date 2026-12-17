// One question at a time per picture service, with a minimum gap between them (spec C2, decision 115).
// The services ask apps to go slowly (MusicBrainz: one question a second), so questions queue, never burst.
import { CoverSearchError } from './coverTypes';

/** The time, handed in so tests can use fake timers instead of waiting. */
export interface Clock {
  now(): number;
  /** Waits `ms` milliseconds; rejects with "cancelled" if the signal is cancelled first. */
  wait(ms: number, signal?: AbortSignal): Promise<void>;
}

function cancelled(): CoverSearchError {
  return new CoverSearchError('cancelled');
}

function wait(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(cancelled());
    if (ms <= 0) return resolve(); // no timer at all: even a zero timer waits a millisecond
    const onAbort = () => {
      clearTimeout(timer);
      reject(cancelled());
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

export const realClock: Clock = { now: () => Date.now(), wait };

/** Waits for `promise`, but rejects with "cancelled" as soon as the signal is cancelled. */
function untilDoneOrCancelled(promise: Promise<void>, signal?: AbortSignal): Promise<void> {
  if (!signal) return promise;
  if (signal.aborted) return Promise.reject(cancelled());
  return new Promise((resolve, reject) => {
    const onAbort = () => reject(cancelled());
    signal.addEventListener('abort', onAbort, { once: true });
    void promise.then(() => {
      signal.removeEventListener('abort', onAbort);
      resolve();
    });
  });
}

/** Which queue a question joins (one per host), how far apart questions must start, and its cancel signal. */
export interface Slot {
  key: string;
  gapMs: number;
  signal?: AbortSignal;
}

export interface RateLimiter {
  /** Runs `task` when its turn comes. Tasks of one key never overlap and start at least `gapMs` apart. */
  run<T>(slot: Slot, task: () => Promise<T>): Promise<T>;
}

interface Lane {
  /** Settles when every task queued so far is finished or dropped. */
  tail: Promise<void>;
  lastStart: number;
}

/** A queue per host. A task cancelled while it waits is dropped and does not delay the ones behind it. */
export function createRateLimiter(clock: Clock): RateLimiter {
  const lanes = new Map<string, Lane>();
  const laneOf = (key: string) => lanes.get(key) ?? lanes.set(key, { tail: Promise.resolve(), lastStart: -Infinity }).get(key)!; // set() returns the map, so get() finds what was just set

  return {
    async run(slot, task) {
      const lane = laneOf(slot.key);
      const previous = lane.tail;
      let release = () => {};
      lane.tail = new Promise<void>((resolve) => (release = resolve));
      try {
        await untilDoneOrCancelled(previous, slot.signal);
        await clock.wait(lane.lastStart + slot.gapMs - clock.now(), slot.signal);
        lane.lastStart = clock.now();
        return await task();
      } finally {
        // The next task waits for this one AND the one before it, so a dropped task never lets two overlap.
        void previous.then(release);
      }
    },
  };
}
