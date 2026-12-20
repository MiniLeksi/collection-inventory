// Puts a made-up collection straight into the app's database, for tests of screens that cannot add things
// (the phone only looks, decision 110). No real data: these are invented items, the repo is public.
import type { Page } from '@playwright/test';

export interface SeedItem {
  id: string;
  type: 'Manga' | 'CD' | 'Figure' | 'Funko Pop' | 'Book';
  names: string[];
  creator?: string;
  volume?: number;
  series?: string;
  number?: string;
  year?: number;
  publisher?: string;
  status: 'Owned' | 'Wishlist';
  price?: number;
  /** Hashes of pictures in the photos table (e2e/helpers/manyBooks.ts stores some). */
  photos?: string[];
}

interface Run {
  name: string;
  creator: string;
  prefix: string;
  upTo: number;
  missing: number[];
  /** Spellings of volume 1, when the series has another name (a Funko Pop may know it by that). */
  names?: string[];
}

const volumes = ({ name, creator, prefix, upTo, missing, names }: Run): SeedItem[] =>
  Array.from({ length: upTo }, (_, n) => n + 1).map((v) => ({
    id: `${prefix}${v}`,
    type: 'Manga' as const,
    names: v === 1 && names ? names : [name],
    creator,
    volume: v,
    status: missing.includes(v) ? ('Wishlist' as const) : ('Owned' as const),
    ...(missing.includes(v) ? { price: 7 } : {}),
  }));

/** Berserk 13 of 14, Jujutsu Kaisen 10 of 12 (the spec's own example), a figure and Pops that join it, two HIM CDs, books. */
export function sampleCollection(): SeedItem[] {
  return [
    ...volumes({ name: 'Berserk', creator: 'Kentaro Miura', prefix: 'ber', upTo: 14, missing: [7] }),
    ...volumes({ name: 'Jujutsu Kaisen', creator: 'Gege Akutami', prefix: 'jjk', upTo: 12, missing: [7, 12], names: ['Jujutsu Kaisen', 'JJK'] }),
    { id: 'nue', type: 'Figure', names: ['Nue'], series: 'Jujutsu Kaisen', publisher: 'Good Smile', status: 'Owned' },
    { id: 'gojo', type: 'Funko Pop', names: ['Satoru Gojo'], series: 'JJK', number: '1110', status: 'Owned' },
    { id: 'pochita', type: 'Funko Pop', names: ['Pochita'], series: 'Chainsaw Man', number: '1677', status: 'Wishlist', price: 12 },
    { id: 'dracula', type: 'Book', names: ['Dracula'], creator: 'Bram Stoker', status: 'Owned' },
    { id: 'neuro', type: 'Book', names: ['Neuromancer'], creator: 'William Gibson', status: 'Wishlist', price: 8 },
    { id: 'join', type: 'CD', names: ['Join Me'], creator: 'HIM', year: 2003, status: 'Owned' },
    { id: 'razor', type: 'CD', names: ['Razorblade Romance'], creator: 'HIM', year: 2000, status: 'Owned' },
    { id: 'hounds', type: 'CD', names: ['Hounds of Love'], creator: 'Kate Bush', year: 1985, status: 'Wishlist', price: 15 },
  ];
}

/** Opens the app, writes the items into its database, and reloads so the app reads them. */
export async function seedCollection(page: Page, items: SeedItem[] = sampleCollection()): Promise<void> {
  await page.goto('./');
  await page.waitForFunction(async () => (await indexedDB.databases()).some((d) => d.name === 'collection-inventory'));
  await page.evaluate(async (items) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const r = indexedDB.open('collection-inventory');
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
    const now = '2026-12-17T10:00:00.000Z';
    const tx = db.transaction('items', 'readwrite');
    for (const item of items) tx.objectStore('items').put({ ...item, createdAt: now, updatedAt: now });
    await new Promise((resolve) => (tx.oncomplete = resolve));
    db.close();
  }, items);
  await page.reload();
}
