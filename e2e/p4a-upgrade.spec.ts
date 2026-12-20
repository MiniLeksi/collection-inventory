// Database version 5 (package P4a, ADR 0009) in a real browser: a device with the version-4 database of the live app,
// holding an item, a template and room changes it received from a newer device, opens the new app. Nothing may be
// lost, and the room parts must be built. (Dexie stores its version 4 as IndexedDB version 40.)
import { expect, test } from '@playwright/test';

test('a version-4 database upgrades with its item and template kept and its received rooms built', async ({ page, isMobile }) => {
  await page.goto('./manifest.webmanifest'); // same address as the app, without starting it
  await page.evaluate(async () => {
    const stamp = (n: number) => `${String(n).padStart(15, '0')}:00000:OTHER`;
    const book = { id: 'b1', type: 'Book', names: ['Dune'], creator: 'Frank Herbert', status: 'Owned', createdAt: '2026-12-15T09:00:00.000Z', updatedAt: '2026-12-15T09:00:00.000Z' };
    const template = { id: 't1', name: 'Night', bg: '#102030', ink: '#f0f0f0', accent: '#c0a060', have: '#d0d0d0', miss: '#e0a0a0', body: 'atkinson', heading: 'cinzel', dim: 70, createdAt: '2026-12-17T10:00:00.000Z' };
    const fields = (id: string, values: Record<string, unknown>, [n, entity]: [number, string?]) =>
      Object.entries(values).map(([field, value], i) => ({ id: `${id}-${field}`, itemId: id, ...(entity ? { entity } : {}), field, value, stamp: stamp(n), deviceId: 'OTHER', seq: n * 100 + i }));
    const { id: _b, ...bookFields } = book;
    const { id: _t, ...templateFields } = template;
    const changes = [
      ...fields('b1', bookFields, [1]),
      ...fields('t1', templateFields, [2, 'template']),
      ...fields('c0', { room: 'lib', x: 0, name: 'By the window', width: 700, rows: [{ id: 's1', height: 152, thickness: 14 }], dividers: [] }, [3, 'bookcase']),
      ...fields('place:b1', { at: { room: 'lib', on: 'c0:s1', x: 12, pose: 'stand' } }, [4, 'place']),
    ];
    await new Promise<void>((resolve, reject) => {
      const open = indexedDB.open('collection-inventory', 40);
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
        db.createObjectStore('templates', { keyPath: 'id' });
      };
      open.onsuccess = () => {
        const tx = open.result.transaction(['items', 'templates', 'changes'], 'readwrite');
        tx.objectStore('items').put(book);
        tx.objectStore('templates').put(template);
        for (const c of changes) tx.objectStore('changes').put(c);
        tx.oncomplete = () => (open.result.close(), resolve());
        tx.onerror = () => reject(tx.error);
      };
      open.onerror = () => reject(open.error);
    });
  });

  await page.goto('./');
  if (isMobile) {
    await page.getByRole('searchbox', { name: /Search everything/ }).fill('dune');
    await page.getByRole('group', { name: /Looking in/ }).getByRole('button', { name: 'Books' }).click();
    await expect(page.getByText('You have it')).toBeVisible();
  } else {
    await expect(page.getByRole('list', { name: 'Your items' }).getByRole('button', { name: /Dune/ })).toHaveCount(1);
  }

  const after = await page.evaluate(
    () =>
      new Promise<{ version: number; templates: number; rooms: unknown[]; changes: number }>((resolve) => {
        const open = indexedDB.open('collection-inventory');
        open.onsuccess = () => {
          const db = open.result;
          const tx = db.transaction(['templates', 'roomParts', 'changes']);
          const templates = tx.objectStore('templates').count();
          const rooms = tx.objectStore('roomParts').getAll();
          const changes = tx.objectStore('changes').count();
          tx.oncomplete = () => resolve({ version: db.version, templates: templates.result, rooms: rooms.result, changes: changes.result });
        };
      }),
  );
  expect(after.version).toBeGreaterThanOrEqual(50); // later versions (6: the rooms' mark, decision 162) upgrade on top
  expect(after.templates).toBe(1);
  expect(after.changes).toBe(23); // 6 book + 10 template + 6 bookcase + 1 place
  expect(after.rooms).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ id: 'c0', kind: 'bookcase', name: 'By the window' }),
      { id: 'place:b1', kind: 'place', at: { room: 'lib', on: 'c0:s1', x: 12, pose: 'stand' } },
    ]),
  );
});
