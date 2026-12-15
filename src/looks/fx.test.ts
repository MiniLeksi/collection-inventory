import { afterEach, describe, expect, it, vi } from 'vitest';
import { confetti, createFx, SOUND_GAP_MS } from './fx';

afterEach(() => {
  document.documentElement.removeAttribute('data-effects');
  document.querySelectorAll('.confetti').forEach((c) => c.remove());
});

function setup(randoms: number[]) {
  let t = 100_000;
  const play = vi.fn();
  const fx = createFx({ random: () => randoms.shift() ?? 0, now: () => t, play });
  return { fx, play, advance: (ms: number) => (t += ms) };
}

describe('sounds (F12)', () => {
  it('stay silent until the first click or key press', () => {
    const { fx, play } = setup([0, 0]);
    expect(fx.react('add')).toBe(false);
    fx.arm();
    expect(fx.react('add')).toBe(true);
    expect(play).toHaveBeenCalledTimes(1);
  });

  it('play about 1 action in 8, and never twice within 8 seconds', () => {
    const { fx, play, advance } = setup([0.5, 0.01, 0, 0.01, 0, 0.01, 0]);
    fx.arm();
    expect(fx.react('add')).toBe(false); // 0.5: not this time
    expect(fx.react('bought')).toBe(true); // 0.01: yes
    advance(SOUND_GAP_MS - 1);
    expect(fx.react('add')).toBe(false); // too soon, whatever the dice say
    advance(1);
    expect(fx.react('delete')).toBe(true);
    expect(play).toHaveBeenCalledTimes(2);
  });

  it('never play when Effects is off', () => {
    const { fx, play } = setup([0, 0, 0, 0]);
    fx.arm();
    fx.setEnabled(false);
    expect(fx.react('add')).toBe(false);
    expect(play).not.toHaveBeenCalled();
  });
});

describe('confetti (F12)', () => {
  it('bursts when effects are on, and cleans up after itself', () => {
    vi.useFakeTimers();
    document.documentElement.dataset.effects = 'on';
    confetti(100, 100);
    expect(document.querySelectorAll('.confetti span').length).toBeGreaterThan(10);
    vi.advanceTimersByTime(1200);
    expect(document.querySelector('.confetti')).toBeNull();
    vi.useRealTimers();
  });

  it('does nothing when effects are off', () => {
    document.documentElement.dataset.effects = 'off';
    confetti(100, 100);
    expect(document.querySelector('.confetti')).toBeNull();
  });
});
