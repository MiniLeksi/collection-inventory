// Forgiving search (spec F5, decision 22) and the duplicate check (F14). Our own small function, no library:
//  - text is compared without case, accents or punctuation ("Kyōgen" = "kyogen");
//  - every typed word must match some word of the item;
//  - a typed word of 5+ letters may have typos: it matches at 80% similarity or more;
//  - a shorter typed word must match the start of a word ("poc" finds "Pochita").
import type { Item, ItemInput } from './item';

const FUZZY_FROM = 5;
const MIN_SIMILARITY = 0.8;

/** Lower case, no accents, only letters and digits separated by single spaces. */
export function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** The number of single-letter edits (add, remove, swap) that turn a into b (Levenshtein distance). */
function editDistance(a: string, b: string): number {
  let previous = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const current = [i];
    for (let j = 1; j <= b.length; j++) {
      current[j] = Math.min(previous[j]! + 1, current[j - 1]! + 1, previous[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    previous = current;
  }
  return previous[b.length]!;
}

/** 1 for equal words, lower for each edit needed, relative to the longer word. */
export function similarity(a: string, b: string): number {
  const longest = Math.max(a.length, b.length);
  return longest === 0 ? 1 : 1 - editDistance(a, b) / longest;
}

/**
 * True when a and b are similar enough. Words whose lengths alone differ too much are turned away before counting the
 * edits, which takes long for a long word (B-037): at least the difference in length is needed, so the answer is the same.
 */
function close(a: string, b: string): boolean {
  const longest = Math.max(a.length, b.length);
  if (longest > 0 && 1 - Math.abs(a.length - b.length) / longest < MIN_SIMILARITY) return false;
  return similarity(a, b) >= MIN_SIMILARITY;
}

function wordMatches(typed: string, word: string): boolean {
  if (word.startsWith(typed)) return true;
  if (typed.length < FUZZY_FROM) return false;
  // Also compare with the word's start, so a typo in an unfinished word still matches ("chainsw" ~ "chainsaw").
  return close(typed, word) || close(typed, word.slice(0, typed.length));
}

function matchesWords(query: string, text: string): boolean {
  const typed = normalize(query).split(' ').filter(Boolean);
  if (typed.length === 0) return true;
  const words = normalize(text).split(' ');
  return typed.every((t) => words.some((w) => wordMatches(t, w)));
}

/** Search finds names (all spellings), series, creator, edition and type. */
export function matchesQuery(item: Item, query: string): boolean {
  return matchesWords(query, [...item.names, item.series, item.creator, item.edition, item.type].filter(Boolean).join(' '));
}

/**
 * Items the owner may be adding a second time (F14): same type, same volume and edition, and a name that matches
 * any name being typed. Wishlist items count too. Only a warning: saving is never blocked (decision 12).
 */
export function findDuplicates(items: readonly Item[], input: ItemInput, exceptId?: string): Item[] {
  const typedNames = input.names.map((n) => n.trim()).filter((n) => normalize(n).length >= 3);
  if (typedNames.length === 0) return [];
  const volume = input.volume.trim() ? Number(input.volume.trim()) : undefined;
  const edition = normalize(input.edition);
  return items.filter(
    (item) =>
      item.id !== exceptId &&
      item.type === input.type &&
      (input.type !== 'Manga' || item.volume === volume) &&
      normalize(item.edition ?? '') === edition &&
      typedNames.some((name) => matchesWords(name, item.names.join(' '))),
  );
}
