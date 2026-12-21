// The haunting's switches and what may happen by itself (spec HA2, HA3 and HA5, package P13b).
import { describe, expect, it } from 'vitest';
import { ALL_ON, loadHaunting, PARTS, saveHaunting, turnsFor } from './haunting';

const store = (value: string | null) => ({ getItem: () => value, setItem: () => {} });

describe('the haunting’s switches', () => {
  it('HA3: everything is on until the owner says otherwise, and an unreadable note counts as nothing said', () => {
    for (const saved of [null, '', '{', '7', 'null', '[]', '{"bats":"no"}']) expect(loadHaunting(store(saved))).toEqual(ALL_ON);
  });

  it('HA3: a switch turned off stays off', () => {
    let kept = '';
    saveHaunting({ setItem: (_, v) => void (kept = v) }, { ...ALL_ON, bats: false, sound: false });
    expect(loadHaunting(store(kept))).toEqual({ ...ALL_ON, bats: false, sound: false });
  });

  it('HA3: a storage that refuses to keep it does not break the room', () => {
    const full = { setItem: () => { throw new Error('full'); } };
    expect(() => saveHaunting(full, ALL_ON)).not.toThrow();
  });
});

describe('what happens by itself', () => {
  const calm = { inView: true, soundReady: true, still: false };

  it('HA2: bats and the visitor twice as often as a noise', () => {
    expect(turnsFor(ALL_ON, calm)).toEqual(['bats', 'bats', 'guest', 'guest', 'noise']);
  });

  it('HA2: the visitor only while the window is seen; a noise only once a click has allowed sound', () => {
    expect(turnsFor(ALL_ON, { ...calm, inView: false, soundReady: false })).toEqual(['bats', 'bats']);
  });

  it('HA5: asked for less movement, nothing moves but sounds still come', () => {
    expect(turnsFor(ALL_ON, { ...calm, still: true })).toEqual(['noise']);
  });

  it('HA3: nothing at all when everything is off', () => {
    expect(turnsFor(Object.fromEntries(PARTS.map((k) => [k, false])) as unknown as typeof ALL_ON, calm)).toEqual([]);
  });
});
