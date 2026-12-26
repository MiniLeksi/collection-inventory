// The collection's core rules, with no screens and no database: easy to test and reuse.
// Spec section 2 lists every field per type; FIELDS below is the single place that says which type has which.

export type ItemType = 'Manga' | 'CD' | 'Figure' | 'Funko Pop' | 'Book';
export type Status = 'Owned' | 'Wishlist';
export const ITEM_TYPES: readonly ItemType[] = ['Manga', 'CD', 'Figure', 'Funko Pop', 'Book'];

/** One thing in the collection (glossary: "Item"). Stored as-is in the local database. Empty fields are left out. */
export interface Item {
  /** A random unique id, so two devices can create items without ever clashing (ADR 0006). */
  id: string;
  type: ItemType;
  /** The main name first, then any alternative spellings. Always at least one. */
  names: string[];
  /** Author for manga and books, artist for CDs. Figures and Funko Pops have none (decision 3). */
  creator?: string;
  /** Manga volume number; empty for one-shots (decision 21). */
  volume?: number;
  /** Figures and Funko Pops (decision 32). */
  series?: string;
  edition?: string;
  /** Publisher, or manufacturer for figures and Funko Pops. */
  publisher?: string;
  genre?: string;
  year?: number;
  /** Funko Pop box number. Text, because some have letters. */
  number?: string;
  status: Status;
  /** Euros: the price paid, or the most I'd pay for a wishlist item (decision 15). */
  price?: number;
  /** Photo content hashes (ADR 0006); the first is the cover. */
  photos?: string[];
  /**
   * Where a found picture came from, by photo hash: "Cover: Open Library" (spec C5, decision 115). Only photos found
   * through Find a picture have one. Older items and older app versions simply have none, so no data change is needed.
   */
  photoCredits?: Record<string, string>;
  /** ISO 8601 timestamps. */
  createdAt: string;
  updatedAt: string;
}

/**
 * The shape a thing's picture is shown in on every page (spec F18): a CD's is square, a figure's or a Pop's is seen
 * whole whatever its shape (B-053), a book's fills a tall card.
 */
export type PictureShape = 'square' | 'whole' | 'tall';

export function pictureShape(type: ItemType): PictureShape {
  if (type === 'CD') return 'square';
  return type === 'Figure' || type === 'Funko Pop' ? 'whole' : 'tall';
}

/** Optional text fields a type can have, besides names, status, edition, price and photos (which all types have). */
type OptionalField = 'volume' | 'series' | 'publisher' | 'genre' | 'year' | 'number';

/** Which fields each type has (spec section 2). `creator` is the label of the required creator field, if any. */
export const FIELDS: Record<ItemType, { creator?: 'Author' | 'Artist'; optional: OptionalField[]; publisherLabel: string }> = {
  Manga: { creator: 'Author', optional: ['volume', 'genre', 'publisher', 'year'], publisherLabel: 'Publisher' },
  CD: { creator: 'Artist', optional: ['genre', 'year'], publisherLabel: 'Publisher' },
  Figure: { optional: ['series', 'publisher'], publisherLabel: 'Manufacturer' },
  'Funko Pop': { optional: ['series', 'number', 'publisher'], publisherLabel: 'Manufacturer' },
  Book: { creator: 'Author', optional: ['publisher', 'genre'], publisherLabel: 'Publisher' },
};

/** What the add and edit form holds: raw text, exactly as typed. */
export interface ItemInput {
  type: ItemType;
  /** Main name first, then alternatives. Blank ones are dropped on save. */
  names: string[];
  creator: string;
  volume: string;
  series: string;
  edition: string;
  publisher: string;
  genre: string;
  year: string;
  number: string;
  status: Status;
  price: string;
  photos: string[];
  /** Credits of found pictures, by photo hash. Left out when there are none. */
  photoCredits?: Record<string, string>;
}

/** A picture found and saved through Find a picture (src/covers/downloadCover.ts). */
export interface FoundPhoto {
  hash: string;
  credit: string;
}

export type InputErrors = Partial<Record<'name' | 'creator' | 'volume' | 'year' | 'price', string>>;

export function emptyInput(type: ItemType): ItemInput {
  return { type, names: [''], creator: '', volume: '', series: '', edition: '', publisher: '', genre: '', year: '', number: '', status: 'Owned', price: '', photos: [] };
}

/** "12", "9,99", "9.99" → a number; anything else → NaN. */
export function parsePrice(text: string): number {
  const t = text.trim().replace(',', '.');
  return /^\d+(\.\d{1,2})?$/.test(t) ? Number(t) : NaN;
}

/** 12 → "12 €", 9.99 → "9,99 €" (decision 35). */
export function formatPrice(value: number): string {
  return `${value.toFixed(2).replace('.', ',').replace(/,00$/, '')} €`;
}

/** Returns one plain-language message per problem; an empty object means the input is fine. */
export function validateItem(input: ItemInput): InputErrors {
  const errors: InputErrors = {};
  const fields = FIELDS[input.type];
  if (!input.names[0]?.trim()) errors.name = 'Please enter a name.';
  if (fields.creator && !input.creator.trim()) errors.creator = `Please enter the ${fields.creator.toLowerCase()}.`;
  const volume = input.volume.trim();
  if (fields.optional.includes('volume') && volume && !/^(0|[1-9]\d*)$/.test(volume)) errors.volume = 'Volume must be a whole number, 0 or more.';
  const year = input.year.trim();
  if (fields.optional.includes('year') && year && !/^\d{4}$/.test(year)) errors.year = 'Year must have 4 digits, like 2020.';
  if (input.price.trim() && Number.isNaN(parsePrice(input.price))) errors.price = 'Price must be a number, like 12 or 9,99.';
  return errors;
}

/** The stored fields (everything except id and timestamps) that the input describes; empty ones are undefined. */
function fieldsFromInput(input: ItemInput): Omit<Item, 'id' | 'createdAt' | 'updatedAt'> {
  const has = (f: OptionalField) => FIELDS[input.type].optional.includes(f);
  const text = (value: string, allowed = true) => (allowed && value.trim() ? value.trim() : undefined);
  const num = (value: string, allowed: boolean) => (allowed && value.trim() ? Number(value.trim()) : undefined);
  return {
    type: input.type,
    names: input.names.map((n) => n.trim()).filter(Boolean),
    creator: text(input.creator, !!FIELDS[input.type].creator),
    volume: num(input.volume, has('volume')),
    series: text(input.series, has('series')),
    edition: text(input.edition),
    publisher: text(input.publisher, has('publisher')),
    genre: text(input.genre, has('genre')),
    year: num(input.year, has('year')),
    number: text(input.number, has('number')),
    status: input.status,
    price: input.price.trim() ? parsePrice(input.price) : undefined,
    photos: input.photos.length ? [...input.photos] : undefined,
    // A credit lives only as long as its photo: removing the photo drops it (C5).
    photoCredits: creditsOf(input.photos, input.photoCredits),
  };
}

/** The credits of the photos the item still has, in photo order; undefined when there are none. */
function creditsOf(photos: string[], credits: Record<string, string> | undefined): Record<string, string> | undefined {
  if (!credits) return undefined;
  const kept = photos.filter((hash) => typeof credits[hash] === 'string').map((hash) => [hash, credits[hash]!] as const); // filtered just above
  return kept.length ? Object.fromEntries(kept) : undefined;
}

const withoutEmpty = <T extends object>(obj: T): T => Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined)) as T;

/**
 * Turns valid form input into an Item. `now` and `id` are passed in (not read inside)
 * so tests can pin them and get the same result every time.
 */
export function createItem(input: ItemInput, now: Date, id: string): Item {
  if (Object.keys(validateItem(input)).length > 0) throw new Error('Invalid item input');
  const stamp = now.toISOString();
  return withoutEmpty({ id, ...fieldsFromInput(input), createdAt: stamp, updatedAt: stamp });
}

/** Slice 1's shortcut, still used by tests: an owned manga from name, author and volume. */
export function createManga(m: { name: string; author: string; volume: string }, now: Date, id: string): Item {
  return createItem({ ...emptyInput('Manga'), names: [m.name], creator: m.author, volume: m.volume }, now, id);
}

/** An item as form text, for editing. */
export function inputFromItem(item: Item): ItemInput {
  const s = (v: string | number | undefined) => (v === undefined ? '' : String(v));
  return {
    type: item.type,
    names: item.names.length ? [...item.names] : [''],
    creator: s(item.creator),
    volume: s(item.volume),
    series: s(item.series),
    edition: s(item.edition),
    publisher: s(item.publisher),
    genre: s(item.genre),
    year: s(item.year),
    number: s(item.number),
    status: item.status,
    price: item.price === undefined ? '' : String(item.price).replace('.', ','),
    photos: [...(item.photos ?? [])],
    ...(item.photoCredits ? { photoCredits: { ...item.photoCredits } } : {}),
  };
}

/**
 * The form with a found picture added after the photos already there (so an own cover stays first), and its credit.
 * The same picture picked twice is kept once. The given input is not changed.
 */
export function addFoundPhoto(input: ItemInput, found: FoundPhoto): ItemInput {
  const photos = input.photos.includes(found.hash) ? [...input.photos] : [...input.photos, found.hash];
  return { ...input, photos, photoCredits: { ...input.photoCredits, [found.hash]: found.credit } };
}

/**
 * Only the fields an edit changed (undefined = cleared). Saving just these, not the whole item,
 * is what lets edits to different fields on two devices both survive (ADR 0006).
 */
export function itemPatch(item: Item, input: ItemInput): Partial<Item> {
  const next = fieldsFromInput({ ...input, type: item.type });
  const patch: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(next)) {
    if (JSON.stringify(value) !== JSON.stringify(item[key as keyof Item])) patch[key] = value;
  }
  return patch as Partial<Item>;
}

/** The form after "Save and add next volume" (decision 38). */
export function nextVolumeInput(saved: ItemInput): ItemInput {
  const volume = /^\d+$/.test(saved.volume.trim()) ? String(Number(saved.volume) + 1) : '';
  return { ...emptyInput('Manga'), names: [...saved.names], creator: saved.creator, publisher: saved.publisher, volume };
}

/** The name shown on screen, for example "Jujutsu Kaisen, vol. 7". */
export function displayTitle(item: Item): string {
  const name = item.names[0] ?? '';
  return item.volume !== undefined ? `${name}, vol. ${item.volume}` : name; // vol. 0 exists (decision 66)
}

/** The shop-check answer on every card (F13): "Owned" or "On wishlist · max 12 €". */
export function statusLabel(item: Item): string {
  if (item.status === 'Owned') return 'Owned';
  return item.price === undefined ? 'On wishlist' : `On wishlist · max ${formatPrice(item.price)}`;
}

/** The small line under a title: edition, then the creator or the series. */
export function subtitle(item: Item): string {
  return [item.edition ? `${item.edition} edition` : '', item.creator ?? item.series ?? ''].filter(Boolean).join(' · ');
}

/** Tab names in the plural (spec F3). */
export const TYPE_PLURAL: Record<ItemType, string> = { Manga: 'Manga', CD: 'CDs', Figure: 'Figures', 'Funko Pop': 'Funko Pops', Book: 'Books' };
