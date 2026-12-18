// What a typed word finds on the phone, used by the Search page and by each page's own search (spec P1 and P8),
// and which series every item belongs to (ADR 0007).
import type { Item } from '../domain/item';
import { matchesQuery } from '../domain/search';
import { buildSeries, type Series } from '../domain/series';

/** Item id → its series. Build it once per screen: working it out for one item looks at all of them. */
export function seriesOf(items: readonly Item[]): Map<string, Series> {
  const by = new Map<string, Series>();
  for (const s of buildSeries(items)) for (const i of [...s.manga, ...s.figures, ...s.funko]) by.set(i.id, s);
  return by;
}

/** By name and detail, plus the whole series of any manga that matched, with its figures and Pops. */
export function matching(items: readonly Item[], query: string, series: Map<string, Series>): Item[] {
  const direct = items.filter((i) => matchesQuery(i, query));
  const wanted = new Set(direct.map((i) => i.id));
  for (const i of direct) {
    const s = i.type === 'Manga' ? series.get(i.id) : undefined;
    if (s) for (const m of [...s.manga, ...s.figures, ...s.funko]) wanted.add(m.id);
  }
  return items.filter((i) => wanted.has(i.id));
}
