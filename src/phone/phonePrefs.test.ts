// What the phone keeps on this phone only: Show, Group, Sort per page, and what Search looks in. Never synced.
import { describe, expect, it } from 'vitest';
import { DEFAULT_PREFS, loadPrefs, PREFS_KEY, savePrefs } from './phonePrefs';

const store = (value?: string) => {
  const data: Record<string, string> = value === undefined ? {} : { [PREFS_KEY]: value };
  return { data, getItem: (k: string) => data[k] ?? null, setItem: (k: string, v: string) => void (data[k] = v) };
};

describe('phone page choices', () => {
  it('opens with everything shown, series and author groups, and manga, figures and Pops searched', () => {
    expect(loadPrefs(store())).toEqual(DEFAULT_PREFS);
    expect(DEFAULT_PREFS).toMatchObject({ show: 'all', group: { books: 'series', cds: 'creator', figs: 'series' }, sort: { books: 'name', cds: 'name', figs: 'name' }, cats: ['manga', 'figures', 'pops'] });
  });
  it('keeps what I chose, and loads it next time', () => {
    const s = store();
    const chosen = { show: 'miss' as const, group: { books: 'creator' as const, cds: 'none' as const, figs: 'kind' as const }, sort: { books: 'creator' as const, cds: 'creator' as const, figs: 'series' as const }, cats: ['books' as const, 'cds' as const] };
    savePrefs(chosen, s);
    expect(loadPrefs(s)).toEqual(chosen);
  });
  it('falls back one setting at a time on anything odd', () => {
    const odd = JSON.stringify({ show: 'bogus', group: { books: 'kind', cds: 'none', figs: 42 }, sort: 'x', cats: ['books', 'cd', 7] });
    expect(loadPrefs(store(odd))).toEqual({ ...DEFAULT_PREFS, group: { ...DEFAULT_PREFS.group, cds: 'none' }, cats: ['books'] });
  });
  it('never leaves Search with nothing to look in', () => expect(loadPrefs(store(JSON.stringify({ cats: [] }))).cats).toEqual(DEFAULT_PREFS.cats));
  it.each(['', 'not json', 'null', '[]', '"x"', '12'])('survives %j', (v) => expect(loadPrefs(store(v))).toEqual(DEFAULT_PREFS));
  it('survives a missing or broken store', () => {
    expect(loadPrefs(undefined)).toEqual(DEFAULT_PREFS);
    expect(() => savePrefs(DEFAULT_PREFS, { setItem: () => { throw new Error('full'); } })).not.toThrow();
    expect(loadPrefs({ getItem: () => { throw new Error('denied'); } })).toEqual(DEFAULT_PREFS);
  });
  it('does not keep the words typed in a search', () => {
    const s = store();
    savePrefs({ ...DEFAULT_PREFS, query: 'him' } as never, s);
    expect(s.data[PREFS_KEY]).not.toContain('him');
  });
});
