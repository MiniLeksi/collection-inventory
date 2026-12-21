import { readFileSync } from 'node:fs';
import { strToU8, zipSync } from 'fflate';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { addFoundPhoto, createItem, emptyInput, type ItemInput } from '../domain/item';
import { backupFileName, buildBackup, importBackup, readBackup } from './backup';
import { CollectionDb } from './db';
import { addItem, listItems, removeItem, updateItem } from './itemsRepo';
import { savePhoto } from './photos';
import { lookId, placeId, type RoomPart } from '../room/parts';
import { loadRoom, saveRooms } from './roomRepo';
import { addTemplate, listTemplates } from './templatesRepo';

let laptop: CollectionDb;
let fresh: CollectionDb;
beforeEach(() => {
  laptop = new CollectionDb(`test-${crypto.randomUUID()}`);
  fresh = new CollectionDb(`test-${crypto.randomUUID()}`);
});
afterEach(async () => {
  await laptop.delete();
  await fresh.delete();
});

const at = new Date('2026-12-15T10:00:00.000Z');
const item = (patch: Partial<ItemInput>, id: string) => createItem({ ...emptyInput('Manga'), creator: 'A', ...patch }, at, id);
const bytes = (...v: number[]) => new Uint8Array(v).buffer;

describe('backup files (F17)', () => {
  it('names the file after the day', () => {
    expect(backupFileName(new Date(2026, 11, 5, 23, 59))).toBe('shelf-backup-2026-12-05.zip');
  });

  it('given any collection, Export makes one file that imports again with all data and photos', async () => {
    const cover = await savePhoto(laptop, { type: 'image/jpeg', data: bytes(1, 2, 3) });
    await addItem(laptop, item({ names: ['Jujutsu Kaisen', 'JJK'], volume: '1', photos: [cover], price: '9,99' }, 'j1'));
    await addItem(laptop, item({ type: 'Funko Pop', names: ['Pochita'], status: 'Wishlist', series: 'Chainsaw Man' }, 'p1'));
    await addItem(laptop, item({ names: ['Gone'] }, 'g1'));
    await updateItem(laptop, 'j1', { volume: 2 });
    await removeItem(laptop, 'g1');

    const file = await buildBackup(laptop, at);
    const backup = await readBackup(file);
    expect(backup.exportedAt).toBe('2026-12-15T10:00:00.000Z');

    expect(await importBackup(fresh, backup)).toEqual({ items: 2, photos: 1 });
    expect(await listItems(fresh)).toEqual(await listItems(laptop));
    const photo = await fresh.photos.get(cover);
    expect([...new Uint8Array(photo!.data)]).toEqual([1, 2, 3]);
  });

  it('keeps data.json readable, and the photos as normal files', async () => {
    const cover = await savePhoto(laptop, { type: 'image/jpeg', data: bytes(9) });
    await addItem(laptop, item({ names: ['Chainsaw Man'], photos: [cover] }, 'c1'));
    const { unzipSync, strFromU8 } = await import('fflate');
    const files = unzipSync(new Uint8Array(await (await buildBackup(laptop, at)).arrayBuffer()));
    expect(Object.keys(files).sort()).toEqual(['data.json', `photos/${cover}.jpg`]);
    const data = JSON.parse(strFromU8(files['data.json']!));
    expect(data).toMatchObject({ format: 'shelf-backup', version: 1, counts: { items: 1, photos: 1 }, items: [{ names: ['Chainsaw Man'] }] });
  });

  it('importing an old backup never overwrites newer edits, and importing twice changes nothing (decision 45)', async () => {
    await addItem(laptop, item({ names: ['Jujutsu Kaisen'], volume: '1' }, 'j1'));
    const old = await readBackup(await buildBackup(laptop, at));
    await importBackup(fresh, old);
    await updateItem(fresh, 'j1', { volume: 5 });

    await importBackup(fresh, old);
    await importBackup(fresh, old);
    expect((await listItems(fresh)).map((i) => i.volume)).toEqual([5]);
  });

  it('refuses files that are not Shelf backups, in plain words', async () => {
    await expect(readBackup(new Blob([new Uint8Array([1, 2, 3])]))).rejects.toThrow("This file isn't a Nevermore backup");
    const otherZip = zipSync({ 'notes.txt': strToU8('hi') });
    await expect(readBackup(new Blob([otherZip]))).rejects.toThrow("This file isn't a Nevermore backup");
    const future = zipSync({ 'data.json': strToU8(JSON.stringify({ format: 'shelf-backup', version: 99, items: [], changes: [] })) });
    await expect(readBackup(new Blob([future]))).rejects.toThrow('newer version of Nevermore');
  });

  it('B-040: a backup whose list of photos is damaged still imports its items, without those photos', async () => {
    for (const photos of ['abc', [null, 4, { file: 5 }, { hash: 'h' }], { a: 1 }]) {
      const file = zipSync({ 'data.json': strToU8(JSON.stringify({ format: 'shelf-backup', version: 1, items: [], changes: [], photos })) });
      await expect(readBackup(new Blob([file]))).resolves.toMatchObject({ photos: [] });
    }
  });

  it('skips a photo whose bytes were damaged', async () => {
    const cover = await savePhoto(laptop, { type: 'image/jpeg', data: bytes(1, 2, 3) });
    await addItem(laptop, item({ names: ['X'], photos: [cover] }, 'x'));
    const backup = await readBackup(await buildBackup(laptop, at));
    backup.photos[0]!.data[0] = 99;
    expect(await importBackup(fresh, backup)).toEqual({ items: 1, photos: 0 });
  });
});

describe('C5: a backup keeps the credit of a found picture', () => {
  it('exports and imports it with the photo', async () => {
    const cover = await savePhoto(laptop, { type: 'image/jpeg', data: bytes(5, 6, 7) });
    const input = addFoundPhoto({ ...emptyInput('Book'), names: ['Velvet Raven'], creator: 'Ada Quill' }, { hash: cover, credit: 'Cover: Open Library' });
    await addItem(laptop, createItem(input, at, 'b1'));
    await importBackup(fresh, await readBackup(await buildBackup(laptop, at)));
    expect((await fresh.items.get('b1'))?.photoCredits).toEqual({ [cover]: 'Cover: Open Library' });
    expect(await fresh.photos.get(cover)).toBeDefined();
  });
});

describe('T8: a backup keeps the own templates and their pictures', () => {
  const look = { bg: '#140e09', ink: '#f0e2c8', accent: '#f2b65e', have: '#e3c48f', miss: '#f2b49a', body: 'alegreya', heading: 'grenze', dim: 70 };

  it('exports and imports them, with the background picture', async () => {
    const picture = await savePhoto(laptop, { type: 'image/jpeg', data: bytes(4, 4, 4) });
    const made = await addTemplate(laptop, { ...look, picture }, at);
    await addTemplate(laptop, look, at);
    await importBackup(fresh, await readBackup(await buildBackup(laptop, at)));
    expect((await listTemplates(fresh)).shown).toEqual((await listTemplates(laptop)).shown);
    expect((await listTemplates(fresh)).shown.find((t) => t.id === made.id)?.picture).toBe(picture);
    expect(await fresh.photos.get(picture)).toBeDefined();
    expect(await listItems(fresh)).toEqual([]);
  });

  it('lists them readably in data.json, next to the items', async () => {
    await addTemplate(laptop, look, at);
    const file = await buildBackup(laptop, at);
    const { unzipSync, strFromU8 } = await import('fflate');
    const data = JSON.parse(strFromU8(unzipSync(new Uint8Array(await file.arrayBuffer()))['data.json']!));
    expect(data.version).toBe(1); // older app versions must still open it
    expect(data.templates).toHaveLength(1);
    expect(data.counts).toMatchObject({ items: 0, templates: 1 });
  });
});


describe('RD7, P4a: a backup keeps the rooms (ADR 0009)', () => {
  const bookcase: RoomPart = { id: 'c0', kind: 'bookcase', room: 'lib', x: 0, name: 'By the window', width: 700, rows: [{ id: 's1', height: 152, thickness: 14 }], dividers: [] };
  const byId = (parts: readonly RoomPart[]) => [...parts].sort((a, b) => (a.id < b.id ? -1 : 1));

  it('exports and imports them, with own sticker pictures and spine photos', async () => {
    const sticker = await savePhoto(laptop, { type: 'image/png', data: bytes(5, 5, 5) });
    const spine = await savePhoto(laptop, { type: 'image/jpeg', data: bytes(6, 6) });
    const rooms: RoomPart[] = [
      bookcase,
      { id: placeId('b1'), kind: 'place', at: { room: 'lib', on: 'c0:s1', x: 10, pose: 'stand' } },
      { id: lookId('b1'), kind: 'look', photo: spine },
      { id: 'h1', kind: 'hanging', shape: 'sticker', picture: sticker, at: { room: 'lib', x: 40, y: 200 }, size: 60 },
    ];
    await saveRooms(laptop, [], rooms);
    await importBackup(fresh, await readBackup(await buildBackup(laptop, at)));
    expect(byId(await loadRoom(fresh))).toEqual(byId(rooms));
    expect(await fresh.photos.get(sticker)).toBeDefined();
    expect(await fresh.photos.get(spine)).toBeDefined();
  });

  it('lists them readably in data.json, and the format stays version 1 so older versions still open it', async () => {
    await saveRooms(laptop, [], [bookcase]);
    const file = await buildBackup(laptop, at);
    const { unzipSync, strFromU8 } = await import('fflate');
    const data = JSON.parse(strFromU8(unzipSync(new Uint8Array(await file.arrayBuffer()))['data.json']!));
    expect(data.version).toBe(1);
    expect(data.rooms).toEqual([bookcase]);
    expect(data.counts).toMatchObject({ items: 0, rooms: 1 });
  });

  it('RD6: a backup made before the rooms (a saved file from the live app) still imports, with no rooms', async () => {
    const old = readFileSync('src/data/fixtures/backup-before-rooms.zip');
    const result = await importBackup(fresh, await readBackup(new Blob([old])));
    expect(result).toEqual({ items: 2, photos: 1 });
    expect((await listItems(fresh)).map((i) => i.names[0]).sort()).toEqual(['Sample book', 'Sample manga']);
    expect((await listTemplates(fresh)).shown).toHaveLength(1);
    expect(await loadRoom(fresh)).toEqual([]);
  });

  it('importing a backup over existing rooms keeps the later move', async () => {
    const place = (x: number): RoomPart => ({ id: placeId('b1'), kind: 'place', at: { room: 'lib', on: 'c0:s1', x, pose: 'stand' } });
    await saveRooms(laptop, [], [place(10)]);
    const backup = await buildBackup(laptop, at);
    await saveRooms(laptop, [place(10)], [place(90)]);
    await importBackup(laptop, await readBackup(backup));
    expect(await loadRoom(laptop)).toEqual([place(90)]);
  });
});
