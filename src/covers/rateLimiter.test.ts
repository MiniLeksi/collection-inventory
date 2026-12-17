// C2: each service gets one question at a time, with a minimum gap between them.
// Fake timers stand in for the clock, so the tests are exact and quick (principles section 6: no sleeping).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CoverSearchError } from './coverTypes';
import { createRateLimiter, realClock } from './rateLimiter';

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(0);
});
afterEach(() => vi.useRealTimers());

/** A task that records when it started and finished, and takes `ms` to do its work. */
function timedTask(log: string[], name: string, ms = 0) {
  return async () => {
    log.push(`${name} start ${Date.now()}`);
    if (ms) await new Promise((resolve) => setTimeout(resolve, ms));
    log.push(`${name} end ${Date.now()}`);
    return name;
  };
}

describe('C2 rate limiter', () => {
  it('runs tasks for one host one at a time, at least the gap apart', async () => {
    const limiter = createRateLimiter(realClock);
    const log: string[] = [];
    const first = limiter.run({ key: 'musicbrainz.org', gapMs: 1_000 }, timedTask(log, 'a', 300));
    const second = limiter.run({ key: 'musicbrainz.org', gapMs: 1_000 }, timedTask(log, 'b'));
    await vi.advanceTimersByTimeAsync(5_000);
    await expect(Promise.all([first, second])).resolves.toEqual(['a', 'b']);
    expect(log).toEqual(['a start 0', 'a end 300', 'b start 1000', 'b end 1000']);
  });

  it('waits for a slow task to finish even when the gap has passed', async () => {
    const limiter = createRateLimiter(realClock);
    const log: string[] = [];
    void limiter.run({ key: 'h', gapMs: 1_000 }, timedTask(log, 'slow', 2_500));
    void limiter.run({ key: 'h', gapMs: 1_000 }, timedTask(log, 'next'));
    await vi.advanceTimersByTimeAsync(10_000);
    expect(log).toEqual(['slow start 0', 'slow end 2500', 'next start 2500', 'next end 2500']);
  });

  it('lets different hosts run at the same time', async () => {
    const limiter = createRateLimiter(realClock);
    const log: string[] = [];
    void limiter.run({ key: 'openlibrary.org', gapMs: 1_000 }, timedTask(log, 'ol', 500));
    void limiter.run({ key: 'graphql.anilist.co', gapMs: 2_000 }, timedTask(log, 'al', 500));
    await vi.advanceTimersByTimeAsync(1_000);
    expect(log.filter((line) => line.endsWith(' start 0'))).toEqual(['ol start 0', 'al start 0']);
  });

  it('keeps going after a task fails', async () => {
    const limiter = createRateLimiter(realClock);
    const failing = limiter.run({ key: 'h', gapMs: 100 }, async () => {
      throw new Error('broken');
    });
    const next = limiter.run({ key: 'h', gapMs: 100 }, async () => 'fine');
    const caught = expect(failing).rejects.toThrow('broken');
    await vi.advanceTimersByTimeAsync(1_000);
    await caught;
    await expect(next).resolves.toBe('fine');
  });

  it('drops a waiting task that is cancelled: it never runs and does not hold up the next one', async () => {
    const limiter = createRateLimiter(realClock);
    const log: string[] = [];
    const controller = new AbortController();
    void limiter.run({ key: 'h', gapMs: 1_000 }, timedTask(log, 'a'));
    const cancelled = limiter.run({ key: 'h', gapMs: 1_000, signal: controller.signal }, timedTask(log, 'b'));
    const third = limiter.run({ key: 'h', gapMs: 1_000 }, timedTask(log, 'c'));
    const caught = expect(cancelled).rejects.toMatchObject({ problem: 'cancelled' });
    controller.abort();
    await vi.advanceTimersByTimeAsync(5_000);
    await caught;
    await expect(third).resolves.toBe('c');
    expect(log).toEqual(['a start 0', 'a end 0', 'c start 1000', 'c end 1000']);
  });

  it('refuses at once when the signal is already cancelled', async () => {
    const limiter = createRateLimiter(realClock);
    const task = vi.fn(async () => 'x');
    await expect(limiter.run({ key: 'h', gapMs: 0, signal: AbortSignal.abort() }, task)).rejects.toBeInstanceOf(CoverSearchError);
    expect(task).not.toHaveBeenCalled();
  });

  it('keeps 50 tasks in order and spaced, with no burst', async () => {
    const limiter = createRateLimiter(realClock);
    const starts: number[] = [];
    const runs = Array.from({ length: 50 }, (_, index) =>
      limiter.run({ key: 'musicbrainz.org', gapMs: 1_000 }, async () => {
        starts.push(Date.now());
        return index;
      }),
    );
    await vi.advanceTimersByTimeAsync(60_000);
    await expect(Promise.all(runs)).resolves.toEqual(Array.from({ length: 50 }, (_, index) => index));
    expect(starts).toEqual(Array.from({ length: 50 }, (_, index) => index * 1_000));
  });
});
