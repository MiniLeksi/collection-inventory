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
