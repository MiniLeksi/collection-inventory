// Invented pictures of a given shape for the tests: a coloured body with a light band across its top and its foot, so
// that a screenshot shows whether any of it is cut off. Written straight into the app's photos.
import type { Page } from '@playwright/test';

/** Each picture's name (what an item's `photos` holds) with its width and height. */
export async function storePictures(page: Page, sizes: Readonly<Record<string, readonly [number, number]>>): Promise<void> {
  await page.evaluate(async (sizes) => {
    const made = await Promise.all(
      Object.entries(sizes).map(async ([hash, [w, h]], i) => {
        const canvas = new OffscreenCanvas(w, h);
        const pen = canvas.getContext('2d')!;
        pen.fillStyle = `hsl(${i * 80} 55% 42%)`;
        pen.fillRect(0, 0, w, h);
        pen.fillStyle = 'hsl(40 60% 85%)';
        pen.fillRect(0, 0, w, 10);
        pen.fillRect(0, h - 10, w, 10);
        const blob = await canvas.convertToBlob({ type: 'image/png' });
        return { hash, type: 'image/png', data: await blob.arrayBuffer() };
      }),
    );
    const db = await new Promise<IDBDatabase>((resolve) => {
      const r = indexedDB.open('collection-inventory');
      r.onsuccess = () => resolve(r.result);
    });
    const tx = db.transaction('photos', 'readwrite');
    for (const picture of made) tx.objectStore('photos').put(picture);
    await new Promise((resolve) => (tx.oncomplete = resolve));
    db.close();
  }, sizes);
}

/**
 * A figure cut out of its background, 300 by 600, sitting with one leg hanging down: head, shoulders, a wide lap whose
 * lowest point is at `seat` (a share of the height), and under it a leg with a shoe. Everything else is see-through.
 */
export async function storeSittingFigure(page: Page, { name, seat }: { name: string; seat: number }): Promise<void> {
  await page.evaluate(
    async ({ name, seat }) => {
      const canvas = new OffscreenCanvas(300, 600);
      const pen = canvas.getContext('2d')!;
      const lap = seat * 600;
      const part = (colour: string, [x, y, w, h]: readonly [number, number, number, number]) => {
        pen.fillStyle = colour;
        pen.beginPath();
        pen.roundRect(x, y, w, h, Math.min(w, h) / 3);
        pen.fill();
      };
      part('hsl(230 40% 28%)', [70, 120, 160, lap - 120]);
      part('hsl(230 40% 34%)', [20, lap - 90, 260, 90]);
      part('hsl(230 40% 28%)', [150, lap - 20, 60, 600 - lap - 20]);
      part('hsl(0 60% 45%)', [130, 560, 95, 40]);
      part('hsl(25 60% 75%)', [105, 10, 90, 120]);
      const blob = await canvas.convertToBlob({ type: 'image/png' });
      const data = await blob.arrayBuffer();
      const db = await new Promise<IDBDatabase>((resolve) => {
        const r = indexedDB.open('collection-inventory');
        r.onsuccess = () => resolve(r.result);
      });
      const tx = db.transaction('photos', 'readwrite');
      tx.objectStore('photos').put({ hash: name, type: 'image/png', data });
      await new Promise((resolve) => (tx.oncomplete = resolve));
      db.close();
    },
    { name, seat },
  );
}
