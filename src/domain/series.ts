// Series (ADR 0007): a series is a shared name. A manga's name is its series title; figures and Funko Pops
// carry a Series field. Names match ignoring case and accents, and a manga's alternative names count too,
// so a figure with series "JJK" joins "Jujutsu Kaisen". Used by the series page (F7) and missing volumes (F15).
import type { Item } from './item';
import { normalize } from './search';

export interface Series {
  /** Stable id for the series page: the normalized main name. */
  key: string;
  /** Shown name: the manga's spelling if there is a manga, otherwise the first spelling seen. */
  name: string;
  /** Manga in volume order (one-shots last). */
  manga: Item[];
  figures: Item[];
  funko: Item[];
}

/** Maps every normalized manga name and alternative name to the normalized main name. */
function aliasMap(items: readonly Item[]): Map<string, string> {
  const aliases = new Map<string, string>();
  for (const item of items) {
    if (item.type !== 'Manga' || !item.names[0]) continue;
    const main = normalize(item.names[0]);
    for (const name of item.names) if (!aliases.has(normalize(name))) aliases.set(normalize(name), main);
  }
  return aliases;
}

function rawSeriesName(item: Item): string | undefined {
  if (item.type === 'Manga') return item.names[0];
  if (item.type === 'Figure' || item.type === 'Funko Pop') return item.series;
  return undefined;
}

function keyWith(aliases: Map<string, string>, item: Item): string | undefined {
  const raw = rawSeriesName(item);
  if (!raw || !normalize(raw)) return undefined;
  const key = normalize(raw);
  return item.type === 'Manga' ? key : (aliases.get(key) ?? key);
}

/** The series an item belongs to (its key), or undefined for CDs, books and items without one. */
export function seriesKeyOf(items: readonly Item[], item: Item): string | undefined {
  return keyWith(aliasMap(items), item);
}

const byVolume = (a: Item, b: Item) => (a.volume ?? Infinity) - (b.volume ?? Infinity) || (a.edition ?? '').localeCompare(b.edition ?? '');
const byName = (a: Item, b: Item) => (a.names[0] ?? '').localeCompare(b.names[0] ?? '');

/** Every series in the collection, sorted by name. */
export function buildSeries(items: readonly Item[]): Series[] {
  const aliases = aliasMap(items);
  const groups = new Map<string, Series>();
  for (const item of items) {
    const key = keyWith(aliases, item);
    if (!key) continue;
    let group = groups.get(key);
    if (!group) {
      group = { key, name: rawSeriesName(item)!.trim(), manga: [], figures: [], funko: [] };
      groups.set(key, group);
    }
    if (item.type === 'Manga') {
      if (group.manga.length === 0) group.name = item.names[0]!.trim();
      group.manga.push(item);
    } else if (item.type === 'Figure') group.figures.push(item);
    else group.funko.push(item);
  }
  for (const group of groups.values()) {
    group.manga.sort(byVolume);
    group.figures.sort(byName);
    group.funko.sort(byName);
  }
  return [...groups.values()].sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
}

export interface MissingVolume {
  volume: number;
  onWishlist: boolean;
}

/** Volume numbers from 1 to the highest owned one that I don't own (decision 42). */
export function missingVolumes(manga: readonly Item[]): MissingVolume[] {
  const owned = new Set(manga.filter((m) => m.status === 'Owned' && m.volume !== undefined).map((m) => m.volume!));
  const wished = new Set(manga.filter((m) => m.status === 'Wishlist' && m.volume !== undefined).map((m) => m.volume!));
  if (owned.size === 0) return [];
  const missing: MissingVolume[] = [];
  // From 1: a missing volume 0 is not a gap, many series have none (decision 66).
  for (let v = 1; v < Math.max(...owned); v++) if (!owned.has(v)) missing.push({ volume: v, onWishlist: wished.has(v) });
  return missing;
}

/** "Missing: 1, 3–9, 12 (on wishlist)": runs of 3 or more plain numbers become a range. Empty when nothing is missing. */
export function missingText(missing: readonly MissingVolume[]): string {
  if (missing.length === 0) return '';
  const parts: string[] = [];
  let run: number[] = [];
  const flush = () => {
    if (run.length >= 3) parts.push(`${run[0]}–${run[run.length - 1]}`);
    else parts.push(...run.map(String));
    run = [];
  };
  for (const m of missing) {
    if (m.onWishlist) {
      flush();
      parts.push(`${m.volume} (on wishlist)`);
    } else {
      if (run.length && m.volume !== run[run.length - 1]! + 1) flush();
      run.push(m.volume);
    }
  }
  flush();
  return `Missing: ${parts.join(', ')}`;
}
