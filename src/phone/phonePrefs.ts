// What the phone keeps on this phone only (decision 93): Show, Group and Sort for its pages, and what Search looks in.
// Never synced. The words typed in a search are not kept. A broken or older value falls back one setting at a time.
import { GROUPS, SORTS, SHOWS, type GroupBy, type Show, type SortBy } from './phoneList';
import { CATEGORIES, DEFAULT_CATEGORIES, type Category } from './phoneSearch';
import type { Page } from './phoneModel';

/** The saved-settings key: starts with `shelf-` like every other one, and never changes (handoff section 6). */
export const PREFS_KEY = 'shelf-phone-pages';
const PAGES: readonly Page[] = ['books', 'cds', 'figs'];

export interface PagePrefs {
  show: Show;
  group: Record<Page, GroupBy>;
  sort: Record<Page, SortBy>;
  cats: Category[];
}

export const DEFAULT_PREFS: PagePrefs = {
  show: 'all',
  group: { books: 'series', cds: 'creator', figs: 'series' },
  sort: { books: 'name', cds: 'name', figs: 'name' },
  cats: [...DEFAULT_CATEGORIES],
};

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

function pick<T extends string>(value: unknown, allowed: readonly (readonly [T, string])[], fallback: T): T {
  return allowed.some(([k]) => k === value) ? (value as T) : fallback;
}

/** The categories this version knows, in their usual order; nothing if the saved value is not a list. */
function knownCategories(saved: unknown): Category[] {
  const wanted = Array.isArray(saved) ? saved : [];
  return CATEGORIES.map(([c]) => c).filter((c) => wanted.includes(c));
}

/** Reads the saved choices, taking each one only if this version knows it. */
export function loadPrefs(storage: Pick<Storage, 'getItem'> | undefined = globalThis.localStorage): PagePrefs {
  let saved: unknown;
  try {
    saved = JSON.parse(storage?.getItem(PREFS_KEY) ?? 'null');
  } catch {
    return structuredClone(DEFAULT_PREFS);
  }
  if (!isRecord(saved)) return structuredClone(DEFAULT_PREFS);
  const groups = isRecord(saved.group) ? saved.group : {};
  const sorts = isRecord(saved.sort) ? saved.sort : {};
  const cats = knownCategories(saved.cats);
  const prefs = structuredClone(DEFAULT_PREFS);
  prefs.show = pick(saved.show, SHOWS, DEFAULT_PREFS.show);
  for (const page of PAGES) {
    prefs.group[page] = pick(groups[page], GROUPS[page], DEFAULT_PREFS.group[page]);
    prefs.sort[page] = pick(sorts[page], SORTS[page], DEFAULT_PREFS.sort[page]);
  }
  if (cats.length) prefs.cats = cats;
  return prefs;
}

/** Keeps the choices; a full or blocked store is not worth a crash. */
export function savePrefs(prefs: PagePrefs, storage: Pick<Storage, 'setItem'> | undefined = globalThis.localStorage): void {
  try {
    storage?.setItem(PREFS_KEY, JSON.stringify({ show: prefs.show, group: prefs.group, sort: prefs.sort, cats: prefs.cats }));
  } catch {
    // nothing to do: the choice just is not remembered
  }
}
