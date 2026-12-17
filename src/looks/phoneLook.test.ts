// The phone's look choice (spec T3, decision 117): which template, text size and picture size. Kept on this device
// only, under its own key, and never touching the laptop's looks ("shelf-looks").
import { describe, expect, it } from 'vitest';
import { DEFAULT_PHONE_LOOK, loadPhoneLook, PHONE_LOOK_KEY, savePhoneLook } from './phoneLook';
import { loadLooks, saveLooks, DEFAULT_LOOKS } from './looks';

function memory(start: Record<string, string> = {}) {
  const data = { ...start };
  return { data, getItem: (k: string) => data[k] ?? null, setItem: (k: string, v: string) => void (data[k] = v) };
}

describe('the phone look choice', () => {
  it('starts as Crypt, 100 % and big pictures', () => {
    expect(DEFAULT_PHONE_LOOK).toEqual({ template: 'crypt', zoom: 100, pictures: 'big' });
    expect(loadPhoneLook(memory())).toEqual(DEFAULT_PHONE_LOOK);
  });

  it('is kept under its own "shelf-" key and read back', () => {
    const storage = memory();
    savePhoneLook({ template: 'some-own-id', zoom: 130, pictures: 'small' }, storage);
    expect(Object.keys(storage.data)).toEqual([PHONE_LOOK_KEY]);
    expect(PHONE_LOOK_KEY).toMatch(/^shelf-/);
    expect(loadPhoneLook(storage)).toEqual({ template: 'some-own-id', zoom: 130, pictures: 'small' });
  });

  it.each([
    ['nonsense text', 'not json'],
    ['null', 'null'],
    ['a list', '[]'],
    ['wrong kinds', JSON.stringify({ template: 42, zoom: 'big', pictures: 'huge' })],
    ['a text size out of range', JSON.stringify({ template: 'moon', zoom: 500, pictures: 'off' })],
    ['a text size between steps', JSON.stringify({ template: 'moon', zoom: 103, pictures: 'off' })],
    ['a very long template id', JSON.stringify({ template: 'x'.repeat(500), zoom: 100, pictures: 'off' })],
  ])('falls back one setting at a time for %s', (_case, raw) => {
    const look = loadPhoneLook(memory({ [PHONE_LOOK_KEY]: raw }));
    expect(look.zoom).toBe(raw.includes('"zoom":103') ? 105 : 100);
    expect(['big', 'small', 'off']).toContain(look.pictures);
    expect(look.template.length).toBeLessThanOrEqual(100);
    if (raw.includes('moon')) expect(look.template).toBe('moon');
  });

  it.each([80, 85, 160])('keeps the text size %s %%', (zoom) => {
    expect(loadPhoneLook(memory({ [PHONE_LOOK_KEY]: JSON.stringify({ zoom }) })).zoom).toBe(zoom);
  });

  it('does not fail when the storage is full or blocked', () => {
    const blocked = { getItem: () => null, setItem: () => { throw new Error('quota'); } };
    expect(() => savePhoneLook(DEFAULT_PHONE_LOOK, blocked)).not.toThrow();
  });

  it('T7: leaves the laptop looks ("shelf-looks") exactly as they were', () => {
    const storage = memory();
    const laptop = { ...DEFAULT_LOOKS, theme: 'gothic' as const, zoom: 1.2 };
    saveLooks(laptop, storage);
    const before = storage.data['shelf-looks'];
    savePhoneLook({ template: 'moon', zoom: 140, pictures: 'off' }, storage);
    expect(storage.data['shelf-looks']).toBe(before);
    expect(loadLooks(storage)).toEqual(laptop);
  });
});
