// A very large invented Library for the tests of package P5b (spec L11 and L12): thousands of manga, their pictures,
// and, when asked, the room saved with every book in its place. No real data: the repo is public.
import type { Page } from '@playwright/test';
import type { Item } from '../../src/domain/item';
import { libraryOf } from '../../src/room/library';
import { placeId, type RoomPart } from '../../src/room/parts';
import { seedCollection, type SeedItem } from './seedCollection';

const NAMES = ['Berserk', 'Monster', 'Vagabond', 'Frieren', 'Dandadan', 'Blame', 'Pluto', 'Akira', 'Hellsing', 'Chainsaw Man'];
/** Volumes in each invented series. */
const VOLUMES = 30;
/** How many different pictures there are; volume 1 of each series has one, so it stands cover out. */
const PICTURES = 12;

/** `n` owned manga in series of 30 volumes; each first volume has a picture. */
export function manyBooks(n: number): SeedItem[] {
  return Array.from({ length: n }, (_, i) => ({
    id: `m${i}`,
    type: 'Manga' as const,
    names: [`${NAMES[Math.floor(i / VOLUMES) % NAMES.length]} ${Math.floor(i / (VOLUMES * NAMES.length)) + 1}`],
    volume: (i % VOLUMES) + 1,
    status: 'Owned' as const,
    ...(i % VOLUMES === 0 ? { photos: [`picture-${Math.floor(i / VOLUMES) % PICTURES}`] } : {}),
  }));
}

/** How many books stand cover out with a picture among `n` books. */
export const coversAmong = (n: number) => Math.ceil(n / VOLUMES);

/** The same books saved where a first Library puts them: every bookcase and every place a saved part. */
export function savedRoom(books: readonly SeedItem[]): RoomPart[] {
  const items = books.map((b): Item => ({ ...b, createdAt: '', updatedAt: '' }));
  const { wall, things } = libraryOf(items, []);
  return [
    ...wall.bookcases.map((c): RoomPart => ({ id: c.id, kind: 'bookcase', room: 'lib', x: c.x, name: c.name })),
    ...things.map((t): RoomPart => ({ id: placeId(t.id), kind: 'place', at: { room: 'lib', ...t.spot } })),
  ];
}

/** Writes room parts and the pictures straight into the app's database. */
async function store(page: Page, parts: readonly RoomPart[]): Promise<void> {
  await page.evaluate(
    async ({ parts, pictures }) => {
      const db = await new Promise<IDBDatabase>((resolve) => {
        const r = indexedDB.open('collection-inventory');
        r.onsuccess = () => resolve(r.result);
      });
      // Each picture a different colour with a light band, so that a screenshot shows which are drawn.
      const made = await Promise.all(
        Array.from({ length: pictures }, async (_, i) => {
          const canvas = new OffscreenCanvas(120, 180);
          const pen = canvas.getContext('2d')!;
          pen.fillStyle = `hsl(${i * 30} 55% 40%)`;
          pen.fillRect(0, 0, 120, 180);
          pen.fillStyle = 'hsl(40 60% 85%)';
          pen.fillRect(0, 70, 120, 30);
          const blob = await canvas.convertToBlob({ type: 'image/png' });
          return { hash: `picture-${i}`, type: 'image/png', data: await blob.arrayBuffer() };
        }),
      );
      const tx = db.transaction(['roomParts', 'photos'], 'readwrite');
      for (const p of parts) tx.objectStore('roomParts').put(p);
      for (const p of made) tx.objectStore('photos').put(p);
      await new Promise((resolve) => (tx.oncomplete = resolve));
      db.close();
    },
    { parts, pictures: PICTURES },
  );
}

/**
 * Opens the app with `n` books (saved in their places, or never arranged), the new rooms switched on. With `waiting`,
 * that many of a saved room's books have no place yet, so they wait in the unpacking box.
 */
export async function openWithManyBooks(page: Page, { n, saved, waiting = 0 }: { n: number; saved: boolean; waiting?: number }): Promise<void> {
  const books = manyBooks(n);
  await seedCollection(page, books);
  await store(page, saved ? savedRoom(books.slice(0, n - waiting)) : []);
  await page.evaluate(() => localStorage.setItem('shelf-rooms', 'on'));
  await page.reload();
}
