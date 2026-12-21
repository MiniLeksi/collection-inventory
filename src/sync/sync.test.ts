// Two devices syncing through a pretend Dropbox (slice 3a). The real Dropbox plugs into the same RemoteStore later (3b).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CollectionDb } from '../data/db';
import { addItem, listItems, removeItem, updateItem } from '../data/itemsRepo';
import { addFoundPhoto, createItem, createManga, displayTitle, emptyInput, inputFromItem, itemPatch } from '../domain/item';
import { MemoryRemote } from './memoryRemote';
import { syncOnce } from './sync';

let laptop: CollectionDb;
let phone: CollectionDb;
let remote: MemoryRemote;

beforeEach(() => {
  laptop = new CollectionDb(`test-laptop-${crypto.randomUUID()}`);
  phone = new CollectionDb(`test-phone-${crypto.randomUUID()}`);
  remote = new MemoryRemote();
});
afterEach(async () => {
  vi.useRealTimers();
  await laptop.delete();
  await phone.delete();
});

const at = new Date('2026-12-15T10:00:00.000Z');
const manga = (name: string, volume: string, id: string) => createManga({ name, author: 'A', volume }, at, id);
const titles = async (db: CollectionDb) => (await listItems(db)).map(displayTitle);
/** Laptop syncs, then phone, then laptop again: after this both have seen everything. */
const syncBoth = async () => {
  await syncOnce(laptop, remote);
  await syncOnce(phone, remote);
  await syncOnce(laptop, remote);
};

describe('syncOnce', () => {
  it('does nothing harmful when there is nothing to sync', async () => {
    expect(await syncOnce(laptop, remote)).toEqual({ pushed: 0, pulled: 0 });
    expect(remote.paths()).toEqual([]);
  });

  it('F16: an item added on the phone shows up on the laptop', async () => {
    await addItem(phone, manga('Chainsaw Man', '1', 'c1'));
    await syncBoth();
    expect(await titles(laptop)).toEqual(['Chainsaw Man, vol. 1']);
  });

  it('B-041: a damaged change file in the sync folder neither stops the sync nor spoils the items; its sound changes still count', async () => {
    await addItem(phone, manga('Chainsaw Man', '1', 'c1'));
    await syncOnce(phone, remote);
    const [path] = remote.paths();
    const sound = JSON.parse(await remote.read(path!)) as unknown[];
    await remote.write(path!, JSON.stringify([null, 4, 'x', { id: 'c9' }, { ...(sound[0] as object), stamp: 7 }, ...sound]));
    await remote.write('changes/other-device/0000000001-0000000001.json', 'not json{');
    await remote.write('changes/third-device/0000000001-0000000001.json', '{"a":1}');
    await expect(syncOnce(laptop, remote)).resolves.toBeDefined();
    expect(await titles(laptop)).toEqual(['Chainsaw Man, vol. 1']);
  });

  it('merges items added on both devices while offline', async () => {
    await addItem(laptop, manga('Jujutsu Kaisen', '1', 'j1'));
    await addItem(phone, manga('Chainsaw Man', '1', 'c1'));
    await syncBoth();
    expect(await titles(laptop)).toEqual(['Chainsaw Man, vol. 1', 'Jujutsu Kaisen, vol. 1']);
    expect(await titles(phone)).toEqual(await titles(laptop));
  });

  it('F16: edits to different fields on both devices both survive', async () => {
    await addItem(laptop, manga('Jujutsu Kaisen', '1', 'j1'));
    await syncBoth();
    await updateItem(laptop, 'j1', { volume: 7 });
    await updateItem(phone, 'j1', { creator: 'Gege Akutami' });
    await syncBoth();
    for (const db of [laptop, phone]) {
      expect(await listItems(db)).toEqual([expect.objectContaining({ volume: 7, creator: 'Gege Akutami' })]);
    }
  });

  it('a clash on the same field ends the same on both devices: the later edit wins', async () => {
    await addItem(laptop, manga('Jujutsu Kaisen', '1', 'j1'));
    await syncBoth();
    vi.useFakeTimers({ toFake: ['Date'] }); // the devices' clocks are set by hand (B-016)
    vi.setSystemTime(Date.now() + 1000);
    await updateItem(laptop, 'j1', { volume: 5 });
    vi.setSystemTime(Date.now() + 1000); // the phone edits a moment later
    await updateItem(phone, 'j1', { volume: 6 });
    await syncBoth();
    expect((await listItems(laptop))[0]?.volume).toBe(6);
    expect((await listItems(phone))[0]?.volume).toBe(6);
  });

  it('a delete on one device removes the item on the other', async () => {
    await addItem(laptop, manga('Jujutsu Kaisen', '1', 'j1'));
    await syncBoth();
    await removeItem(phone, 'j1');
    await syncBoth();
    expect(await titles(laptop)).toEqual([]);
  });

  it('after a sync, a new local edit wins over what was just received, even if this device clock is behind', async () => {
    await addItem(phone, manga('Jujutsu Kaisen', '1', 'j1'));
    await syncBoth();
    // The phone edits; the laptop then edits the same field later in real life.
    await updateItem(phone, 'j1', { volume: 2 });
    await syncBoth();
    await updateItem(laptop, 'j1', { volume: 3 });
    await syncBoth();
    expect((await listItems(phone))[0]?.volume).toBe(3);
  });

  it('sends each change once and never re-reads files it has already applied', async () => {
    await addItem(laptop, manga('Jujutsu Kaisen', '1', 'j1'));
    expect(await syncOnce(laptop, remote)).toEqual({ pushed: 7, pulled: 0 });
    expect(await syncOnce(laptop, remote)).toEqual({ pushed: 0, pulled: 0 });
    expect(await syncOnce(phone, remote)).toEqual({ pushed: 0, pulled: 7 });
    expect(await syncOnce(phone, remote)).toEqual({ pushed: 0, pulled: 0 });
  });

  it('writes only to its own folder, so two devices never write the same file (ADR 0006)', async () => {
    await addItem(laptop, manga('Jujutsu Kaisen', '1', 'j1'));
    await addItem(phone, manga('Chainsaw Man', '1', 'c1'));
    await syncBoth();
    const folders = new Set(remote.paths().map((p) => p.split('/')[1]));
    expect(folders.size).toBe(2);
    expect(remote.paths().every((p) => /^changes\/[^/]+\/\d{10}-\d{10}\.json$/.test(p))).toBe(true);
  });

  it('survives a failed upload: nothing is lost and the next sync sends it', async () => {
    await addItem(laptop, manga('Jujutsu Kaisen', '1', 'j1'));
    remote.failNextWrite = true;
    await expect(syncOnce(laptop, remote)).rejects.toThrow('network down');
    expect(await syncOnce(laptop, remote)).toEqual({ pushed: 7, pulled: 0 });
    await syncOnce(phone, remote);
    expect(await titles(phone)).toEqual(['Jujutsu Kaisen, vol. 1']);
  });
});

describe('C5: the credit of a found picture syncs like any other detail', () => {
  const foundCover = { hash: 'h-cover', credit: 'Cover: Open Library' };
  const bookWithFoundCover = () => createItem(addFoundPhoto({ ...emptyInput('Book'), names: ['Velvet Raven'], creator: 'Ada Quill' }, foundCover), at, 'b1');

  it('reaches the other device', async () => {
    await addItem(laptop, bookWithFoundCover());
    await syncBoth();
    expect((await phone.items.get('b1'))?.photoCredits).toEqual({ 'h-cover': 'Cover: Open Library' });
  });

  it('survives an edit of another detail on the other device (as an older app version would make)', async () => {
    await addItem(laptop, bookWithFoundCover());
    await syncBoth();
    await updateItem(phone, 'b1', { price: 12 });
    await syncBoth();
    expect(await laptop.items.get('b1')).toMatchObject({ price: 12, photoCredits: { 'h-cover': 'Cover: Open Library' } });
  });

  it('is gone on both devices when the photo is removed on one', async () => {
    await addItem(laptop, bookWithFoundCover());
    await syncBoth();
    const item = (await laptop.items.get('b1'))!; // added just above
    await updateItem(laptop, 'b1', itemPatch(item, { ...inputFromItem(item), photos: [] }));
    await syncBoth();
    const onPhone = await phone.items.get('b1');
    expect(onPhone?.photos).toBeUndefined();
    expect(onPhone?.photoCredits).toBeUndefined();
  });
});

