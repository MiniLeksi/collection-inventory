// Filters (spec F4, decision 41): one dropdown per field, offering only values that exist in the collection.
// Values are compared ignoring case, accents and extra spaces, so "Viz" and "viz " are the same publisher.
import { FIELDS, type Item, type ItemType } from './item';
import { normalize } from './search';

export type FilterKey = 'creator' | 'publisher' | 'genre' | 'year' | 'series' | 'status' | 'edition';
export type Filters = Partial<Record<FilterKey, string>>;
export type FilterTab = 'All' | 'Wishlist' | ItemType;

/** The value meaning "items with no edition" in the Edition filter. */
export const NO_EDITION = '__none__';

export interface FilterField {
  key: FilterKey;
  label: string;
}

/** Which filters a tab offers, in display order. */
export function filterFields(tab: FilterTab): FilterField[] {
  const common: FilterField[] = [
    ...(tab === 'Wishlist' ? [] : [{ key: 'status' as const, label: 'Status' }]),
    { key: 'edition', label: 'Edition' },
  ];
  if (tab === 'All' || tab === 'Wishlist') return common;
  const f = FIELDS[tab];
  const own: FilterField[] = [];
  if (f.creator) own.push({ key: 'creator', label: f.creator });
  if (f.optional.includes('series')) own.push({ key: 'series', label: 'Series' });
  if (f.optional.includes('publisher')) own.push({ key: 'publisher', label: f.publisherLabel });
  if (f.optional.includes('genre')) own.push({ key: 'genre', label: 'Genre' });
  if (f.optional.includes('year')) own.push({ key: 'year', label: 'Year' });
  return [...own, ...common];
}

/** The comparable value of an item for a filter; undefined when the item has none. */
function valueOf(item: Item, key: FilterKey): string | undefined {
  if (key === 'edition') return item.edition ? normalize(item.edition) : NO_EDITION;
  const raw = item[key];
  return raw === undefined || raw === '' ? undefined : normalize(String(raw));
}

export interface FilterOption {
  value: string;
  label: string;
  count: number;
}

/** The choices for one filter: each value once (first spelling seen), with how many items have it, sorted. */
export function filterOptions(items: readonly Item[], key: FilterKey): FilterOption[] {
  const options = new Map<string, FilterOption>();
  for (const item of items) {
    const value = valueOf(item, key);
    if (value === undefined) continue;
    const label = value === NO_EDITION ? 'No edition' : String(item[key]).trim();
    const option = options.get(value) ?? { value, label, count: 0 };
    option.count += 1;
    options.set(value, option);
  }
  // "No edition" last; everything else alphabetical (numbers in number order, for years).
  return [...options.values()].sort(
    (a, b) => Number(a.value === NO_EDITION) - Number(b.value === NO_EDITION) || a.label.localeCompare(b.label, undefined, { numeric: true, sensitivity: 'base' }),
  );
}

/** Items matching every chosen filter. */
export function applyFilters(items: readonly Item[], filters: Filters): Item[] {
  const active = Object.entries(filters).filter(([, v]) => v) as [FilterKey, string][];
  return items.filter((item) => active.every(([key, value]) => valueOf(item, key) === value));
}
