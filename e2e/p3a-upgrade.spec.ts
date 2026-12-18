// Database version 4 (decision 117) in a real browser: a device with the version-3 database of the live app, holding an
// item and template changes it received from a newer device, opens the new app. Nothing may be lost, and the template
// must be built. (Dexie stores its version 3 as IndexedDB version 30.)
import { expect, test } from '@playwright/test';

test('a version-3 database upgrades with its item kept and its received template built', async ({ page, isMobile }) => {
  await page.goto('./manifest.webmanifest'); // same address as the app, without starting it
  await page.evaluate(async () => {
    const stamp = (n: number) => `${String(n).padStart(15, '0')}:00000:OTHER`;
    const book = { id: 'b1', type: 'Book', names: ['Dune'], creator: 'Frank Herbert', status: 'Owned', createdAt: '2026-12-15T09:00:00.000Z', updatedAt: '2026-12-15T09:00:00.000Z' };
    const template = { name: 'Shop at night', bg: '#102030', ink: '#f0f0f0', accent: '#c0a060', have: '#d0d0d0', miss: '#e0a0a0', body: 'atkinson', heading: 'cinzel', dim: 70, createdAt: '2026-12-17T10:00:00.000Z' };
    const changes = [
      ...Object.entries(book).filter(([f]) => f !== 'id').map(([field, value], i) => ({ id: `ic${i}`, itemId: 'b1', field, value, stamp: stamp(1), deviceId: 'OTHER', seq: i + 1 })),
      ...Object.entries(template).map(([field, value], i) => ({ id: `tc${i}`, itemId: 't1', entity: 'template', field, value, stamp: stamp(2), deviceId: 'OTHER', seq: 100 + i })),
    ];
    await new Promise<void>((resolve, reject) => {
      const open = indexedDB.open('collection-inventory', 30);
      open.onupgradeneeded = () => {
        const db = open.result;
        const items = db.createObjectStore('items', { keyPath: 'id' });
        items.createIndex('type', 'type');
        items.createIndex('status', 'status');
        items.createIndex('createdAt', 'createdAt');
        const ch = db.createObjectStore('changes', { keyPath: 'id' });
        ch.createIndex('itemId', 'itemId');
        ch.createIndex('[deviceId+seq]', ['deviceId', 'seq']);
        db.createObjectStore('meta', { keyPath: 'key' });
        db.createObjectStore('photos', { keyPath: 'hash' });
      };
      open.onsuccess = () => {
        const tx = open.result.transaction(['items', 'changes'], 'readwrite');
        tx.objectStore('items').put(book);
        for (const c of changes) tx.objectStore('changes').put(c);
        tx.oncomplete = () => (open.result.close(), resolve());
        tx.onerror = () => reject(tx.error);
      };
      open.onerror = () => reject(open.error);
    });
  });

  await page.goto('./');
  if (isMobile) {
    // The phone: its Search finds the book that was in the old database.
    await page.getByRole('searchbox', { name: /Search everything/ }).fill('dune');
    await page.getByRole('group', { name: /Looking in/ }).getByRole('button', { name: 'Books' }).click();
    await expect(page.getByText('You have it')).toBeVisible();
  } else {
    await expect(page.getByRole('list', { name: 'Your items' }).getByRole('button', { name: /Dune/ })).toHaveCount(1);
  }

  const after = await page.evaluate(
    () =>
      new Promise<{ version: number; templates: unknown[]; changes: number }>((resolve) => {
        const open = indexedDB.open('collection-inventory');
        open.onsuccess = () => {
          const db = open.result;
          const tx = db.transaction(['templates', 'changes']);
          const templates = tx.objectStore('templates').getAll();
          const changes = tx.objectStore('changes').count();
          tx.oncomplete = () => resolve({ version: db.version, templates: templates.result, changes: changes.result });
        };
      }),
  );
  expect(after.version).toBeGreaterThanOrEqual(40); // later versions (5: the rooms) upgrade on top
  expect(after.changes).toBe(16);
  expect(after.templates).toEqual([expect.objectContaining({ id: 't1', name: 'Shop at night', bg: '#102030' })]);
});
