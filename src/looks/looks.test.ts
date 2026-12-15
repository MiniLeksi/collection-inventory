import { afterEach, describe, expect, it } from 'vitest';
import { applyLooks, DEFAULT_LOOKS, loadLooks, saveLooks, stepZoom, zoomPercent } from './looks';

const memory = () => {
  const map = new Map<string, string>();
  return { getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => void map.set(k, v) };
};

afterEach(() => {
  document.documentElement.removeAttribute('style');
  document.querySelector('meta[name="theme-color"]')?.remove();
});

describe('zoom (F8)', () => {
  it('steps by 10 % between 50 % and 200 %', () => {
    expect(stepZoom(1, 1)).toBe(1.1);
    expect(stepZoom(1.1, -1)).toBe(1);
    expect(stepZoom(0.5, -1)).toBe(0.5);
    expect(stepZoom(2, 1)).toBe(2);
    expect(stepZoom(1.7, 0)).toBe(1);
    let z = 1;
    for (let i = 0; i < 7; i++) z = stepZoom(z, 1);
    expect(z).toBe(1.7); // no 1.7000000000000002
    expect(zoomPercent(z)).toBe('170 %');
  });
});

describe('saved looks', () => {
  it('starts with the defaults: Clean Shelf, theme fonts, 100 %, effects on', () => {
    expect(loadLooks(memory())).toEqual(DEFAULT_LOOKS);
  });

  it('remembers the looks', () => {
    const storage = memory();
    saveLooks({ theme: 'gothic', font: 'comic', zoom: 1.3, effects: false, background: true }, storage);
    expect(loadLooks(storage)).toEqual({ theme: 'gothic', font: 'comic', zoom: 1.3, effects: false, background: true });
  });

  it('falls back to the default for anything damaged, one setting at a time', () => {
    const storage = memory();
    storage.setItem('shelf-looks', JSON.stringify({ theme: 'disco', font: 'papyrus', zoom: 9, effects: 'yes' }));
    expect(loadLooks(storage)).toEqual({ ...DEFAULT_LOOKS, zoom: 2 });
    storage.setItem('shelf-looks', '{not json');
    expect(loadLooks(storage)).toEqual(DEFAULT_LOOKS);
  });
});

describe('applying the looks', () => {
  it('writes the theme, font, zoom and effects onto the page, and colours the window bar', () => {
    const root = document.documentElement;
    applyLooks({ theme: 'gothic', font: 'theme', zoom: 1.5, effects: false, background: false });
    expect(root.style.getPropertyValue('--c-bg')).toBe('#0f0b0d');
    expect(root.style.getPropertyValue('--font-heading')).toContain('UnifrakturMaguntia');
    expect(root.style.getPropertyValue('--c-veil')).toBe('rgb(15 11 13 / 0.9)');
    expect(root.style.getPropertyValue('zoom')).toBe('1.5');
    expect(root.dataset.theme).toBe('gothic');
    expect(root.dataset.effects).toBe('off');
    expect(document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')?.content).toBe('#0f0b0d');

    applyLooks({ theme: 'clean-shelf', font: 'comic', zoom: 1, effects: true, background: false });
    for (const token of ['--font-heading', '--font-display', '--font-body']) expect(root.style.getPropertyValue(token)).toContain('Comic Neue');
    expect(root.dataset.effects).toBe('on');
    expect(document.querySelectorAll('meta[name="theme-color"]')).toHaveLength(1);
  });
});
