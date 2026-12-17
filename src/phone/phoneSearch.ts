// The phone's Search page (spec P1 and P9, decisions 93 and 95). One big answer to "do I own this?", the volumes
// of a series, and what Search looks in. The rule that matters most: it must never say "Not in your list" when the
// thing is in the collection but in a category that is switched off; it says where it is instead.
import { formatPrice, type Item } from '../domain/item';
import { matchesQuery, normalize } from '../domain/search';
import { buildSeries, missingText, missingVolumes, type Series } from '../domain/series';
import { buildPage, PAGE_TITLES } from './phoneList';
import type { Page, PhoneRow } from './phoneModel';

export type Category = 'manga' | 'books' | 'cds' | 'figures' | 'pops';
export const CATEGORIES: readonly (readonly [Category, string])[] = [['manga', 'Manga'], ['books', 'Books'], ['cds', 'CDs'], ['figures', 'Figures'], ['pops', 'Funko Pops']];
/** What Search looks in until the owner changes it (request 80). */
export const DEFAULT_CATEGORIES: readonly Category[] = ['manga', 'figures', 'pops'];

const CATEGORY_OF = { Manga: 'manga', Book: 'books', CD: 'cds', Figure: 'figures', 'Funko Pop': 'pops' } as const;
export const categoryOf = (item: Item): Category => CATEGORY_OF[item.type];

export interface VolumeChip {
  id: string;
  /** The volume number, or a dot for a one-shot. */
  label: string;
  have: boolean;
  /** The one volume that was searched for, when it was just one. */
  current: boolean;
}

export interface SearchGroup {
  key: string;
  heading: string;
  count: string;
  rows: PhoneRow[];
}

export interface SearchResult {
  asked: boolean;
  big: string;
  line: string;
  /** yes: I have it. no: I do not. maybe: several things, or a series with gaps. Empty before anything is typed. */
  verdict: 'yes' | 'no' | 'maybe' | '';
  volumes?: { name: string; chips: VolumeChip[] };
  groups: SearchGroup[];
  /** Switched-off categories that hold a match: the screen offers to switch each on. */
  offered: Category[];
}

const nameOf = (c: Category) => CATEGORIES.find(([k]) => k === c)![1];
function phrase(cats: readonly Category[]): string {
  const names = cats.map(nameOf);
  return names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : (names[0] ?? '');
}

/** The things a typed word finds: by name and detail, plus the whole series of any manga that matched (ADR 0007). */
function matching(items: readonly Item[], query: string, series: Map<string, Series>): Item[] {
  const direct = items.filter((i) => matchesQuery(i, query));
  const wanted = new Set(direct.map((i) => i.id));
  for (const i of direct) {
    const s = i.type === 'Manga' ? series.get(i.id) : undefined;
    if (s) for (const m of [...s.manga, ...s.figures, ...s.funko]) wanted.add(m.id);
  }
  return items.filter((i) => wanted.has(i.id));
}

function chipsOf(s: Series, current: string | undefined): VolumeChip[] {
  return s.manga.map((m) => ({ id: m.id, label: m.volume === undefined ? '•' : String(m.volume), have: m.status === 'Owned', current: m.id === current }));
}

type Answer = Pick<SearchResult, 'big' | 'line' | 'verdict' | 'volumes'>;
const owned = (i: Item) => i.status === 'Owned';

function oneAnswer(one: Item, series: Map<string, Series>): Answer {
  const s = one.type === 'Manga' ? series.get(one.id) : undefined;
  const volumes = s && { name: s.name, chips: chipsOf(s, one.id) };
  if (owned(one)) return { big: 'You have it', line: one.creator ?? '', verdict: 'yes', volumes };
  const line = one.price === undefined ? 'It is on your list.' : `It is on your list. Buy it up to ${formatPrice(one.price)}.`;
  return { big: 'You don’t have it', line, verdict: 'no', volumes };
}

function seriesAnswer(s: Series): Answer {
  const mine = s.manga.filter(owned).length;
  const missing = missingText(missingVolumes(s.manga));
  return {
    big: `You have ${mine} of ${s.manga.length}`,
    line: missing ? `${missing}.` : 'Nothing is missing.',
    verdict: mine === s.manga.length ? 'yes' : 'maybe',
    volumes: { name: s.name, chips: chipsOf(s, undefined) },
  };
}

function answerFor(hits: readonly Item[], series: Map<string, Series>): Answer {
  if (hits.length === 1) return oneAnswer(hits[0]!, series);
  const first = series.get(hits.find((h) => h.type === 'Manga')?.id ?? '');
  if (first && hits.every((h) => series.get(h.id) === first)) return seriesAnswer(first);
  const mine = hits.filter(owned).length;
  return { big: `${hits.length} matches`, line: mine === hits.length ? 'You have all of them.' : `You have ${mine} of them. Type a little more to narrow it down.`, verdict: 'maybe' };
}

function groupsOf(hits: readonly Item[]): SearchGroup[] {
  return (['books', 'cds', 'figs'] as Page[]).flatMap((page) => {
    const rows = buildPage(hits, page, { show: 'all', group: 'none', sort: 'name' }).groups[0]?.rows ?? [];
    return rows.length ? [{ key: `find:${page}`, heading: PAGE_TITLES[page], count: `${rows.filter((r) => r.have).length} of ${rows.length}`, rows }] : [];
  });
}

/** Everything Search shows for what was typed, looking only in the switched-on categories. */
export function searchEverywhere(items: readonly Item[], query: string, cats: readonly Category[]): SearchResult {
  const none: SearchResult = { asked: false, big: '', line: '', verdict: '', groups: [], offered: [] };
  if (!normalize(query)) return none;
  const series = new Map<string, Series>();
  for (const s of buildSeries(items)) for (const i of [...s.manga, ...s.figures, ...s.funko]) series.set(i.id, s);
  const found = matching(items, query, series);
  const on = new Set(cats);
  const hits = found.filter((i) => on.has(categoryOf(i)));
  const offered = CATEGORIES.map(([c]) => c).filter((c) => !on.has(c) && found.some((i) => categoryOf(i) === c));
  if (!hits.length) {
    if (!offered.length) return { ...none, asked: true, big: 'Not in your list', line: 'Nothing you own or want has that name. Check the spelling once.', verdict: 'no' };
    if (!cats.length) return { ...none, asked: true, big: 'Nothing to look in', line: `Switch on ${phrase(offered)} to look.`, verdict: 'maybe', offered };
    return { ...none, asked: true, big: `Not in ${phrase(cats)}`, line: `But there is something like it in ${phrase(offered)}.`, verdict: 'maybe', offered };
  }
  const answer = answerFor(hits, series);
  const more = offered.length ? `More in ${phrase(offered)}, which you turned off.` : '';
  return { asked: true, ...answer, line: `${answer.line} ${more}`.trim(), groups: groupsOf(hits), offered };
}
