// The collection's core rules, with no screens and no database: easy to test and reuse.
// Spec section 2 lists every field; this slice only needs what a manga requires.

export type ItemType = 'Manga' | 'CD' | 'Figure' | 'Funko Pop' | 'Book';
export type Status = 'Owned' | 'Wishlist';

/** One thing in the collection (glossary: "Item"). Stored as-is in the local database. */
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
  status: Status;
  /** ISO 8601 timestamps. */
  createdAt: string;
  updatedAt: string;
}

/** What the add form hands over: raw text, exactly as typed. */
export interface MangaInput {
  name: string;
  author: string;
  volume: string;
}

export type MangaErrors = Partial<Record<keyof MangaInput, string>>;

/** Returns one plain-language message per problem; an empty object means the input is fine. */
export function validateManga(input: MangaInput): MangaErrors {
  const errors: MangaErrors = {};
  if (!input.name.trim()) errors.name = 'Please enter a name.';
  if (!input.author.trim()) errors.author = 'Please enter the author.';
  const volume = input.volume.trim();
  if (volume && !/^[1-9]\d*$/.test(volume)) errors.volume = 'Volume must be a whole number, 1 or more.';
  return errors;
}

/**
 * Turns valid form input into an Item. `now` and `id` are passed in (not read inside)
 * so tests can pin them and get the same result every time.
 */
export function createManga(input: MangaInput, now: Date, id: string): Item {
  if (Object.keys(validateManga(input)).length > 0) throw new Error('Invalid manga input');
  const stamp = now.toISOString();
  const volume = input.volume.trim();
  return {
    id,
    type: 'Manga',
    names: [input.name.trim()],
    creator: input.author.trim(),
    ...(volume ? { volume: Number(volume) } : {}),
    status: 'Owned',
    createdAt: stamp,
    updatedAt: stamp,
  };
}

/** The name shown on screen, for example "Jujutsu Kaisen, vol. 7". */
export function displayTitle(item: Item): string {
  const name = item.names[0] ?? '';
  return item.volume ? `${name}, vol. ${item.volume}` : name;
}
