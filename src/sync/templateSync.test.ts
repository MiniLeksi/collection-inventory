// Own templates between two devices through a pretend Dropbox (spec T1, T2, T4, T5, T7; decision 117).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CollectionDb } from '../data/db';
import { addItem, listItems } from '../data/itemsRepo';
import { savePhoto } from '../data/photos';
import { addTemplate, listTemplates, removeTemplate, updateTemplate } from '../data/templatesRepo';
import { createItem, emptyInput } from '../domain/item';
import { resolveTemplate, type TemplateLook } from '../domain/template';
import { MemoryRemote } from './memoryRemote';
import { syncPhotos } from './photoSync';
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

const look: TemplateLook = { bg: '#140e09', ink: '#f0e2c8', accent: '#f2b65e', have: '#e3c48f', miss: '#f2b49a', body: 'alegreya', heading: 'grenze', dim: 70 };
const at = (n: number) => new Date(Date.UTC(2026, 11, 17, 10, n));
const syncBoth = async () => {
  await syncOnce(laptop, remote);
  await syncOnce(phone, remote);
  await syncOnce(laptop, remote);
};
const shownIds = async (db: CollectionDb) => (await listTemplates(db)).shown.map((t) => t.id);

describe('T1 own templates sync', () => {
  it('a template made on the laptop is in the phone list, as it is', async () => {
    const made = await addTemplate(laptop, look, at(0));
    await syncBoth();
    expect((await listTemplates(phone)).shown).toEqual([made]);
  });

  it('edits of different details on both devices are both kept; the later edit of the same detail wins on both', async () => {
    // The devices' clocks are set by hand: left to run, two edits can fall in the same millisecond, where neither is
    // the later one and the device's name decides (B-016). Only the clock is faked, not the timers.
    vi.useFakeTimers({ toFake: ['Date'] });
    const editedAt = (minute: number) => vi.setSystemTime(at(minute));
    editedAt(0);
    const made = await addTemplate(laptop, look, at(0));
    await syncBoth();
    editedAt(1);
    await updateTemplate(phone, made.id, { accent: '#aa0000', ink: '#eeeeee' });
    editedAt(2);
    await updateTemplate(laptop, made.id, { name: 'Shop at night', bg: '#111111' });
    editedAt(3);
    await updateTemplate(phone, made.id, { bg: '#222222' }); // later than the laptop's: the phone's colour wins
    editedAt(4);
    await updateTemplate(laptop, made.id, { ink: '#dddddd' }); // later than the phone's: the laptop's colour wins
    await syncBoth();
    const both = { accent: '#aa0000', name: 'Shop at night', bg: '#222222', ink: '#dddddd' };
    for (const db of [laptop, phone]) expect((await listTemplates(db)).shown[0]).toMatchObject(both);
  });

  it('T7: a template never shows up as an item, and items still sync next to templates', async () => {
    await addTemplate(laptop, look, at(0));
    await addItem(laptop, createItem({ ...emptyInput('Book'), names: ['Dune'], creator: 'Frank Herbert' }, at(1), 'b1'));
    await syncBoth();
    expect((await listItems(phone)).map((i) => i.id)).toEqual(['b1']);
    expect(await phone.items.count()).toBe(1);
  });
});

describe('T2 six at most, even after a merge', () => {
  it('two devices that made eight before syncing show the same six, keep the other two, and refuse a ninth', async () => {
    for (let i = 0; i < 4; i += 1) await addTemplate(laptop, look, at(i * 2)); // minutes 0, 2, 4, 6
    for (let i = 0; i < 4; i += 1) await addTemplate(phone, look, at(i * 2 + 1)); // minutes 1, 3, 5, 7
    await syncBoth();

    const onLaptop = await listTemplates(laptop);
    expect(onLaptop.shown).toHaveLength(6);
    expect(onLaptop.waiting).toHaveLength(2);
    expect(await shownIds(phone)).toEqual(await shownIds(laptop));
    await expect(addTemplate(phone, look, at(9))).rejects.toThrow('You can keep 6 templates. Delete one first.');

    // Deleting one of the six brings a waiting one back, on both devices.
    const [firstShown] = onLaptop.shown;
    await removeTemplate(laptop, firstShown!.id);
    await syncBoth();
    expect(await shownIds(laptop)).toHaveLength(6);
    expect(await shownIds(laptop)).toContain(onLaptop.waiting[0]!.id);
    expect(await shownIds(phone)).toEqual(await shownIds(laptop));
  });

  it('sync never deletes a template to keep the limit', async () => {
    for (let i = 0; i < 4; i += 1) await addTemplate(laptop, look, at(i));
    for (let i = 0; i < 4; i += 1) await addTemplate(phone, look, at(i + 10));
    await syncBoth();
    expect(await laptop.templates.count()).toBe(8);
    expect(await phone.templates.count()).toBe(8);
  });
});

describe('T4 deleted elsewhere', () => {
  it('a template in use on the phone and deleted on the laptop: the phone falls back to Crypt', async () => {
    const made = await addTemplate(laptop, look, at(0));
    await syncBoth();
    expect(resolveTemplate(made.id, (await listTemplates(phone)).shown)).toMatchObject({ kind: 'own' });
    await removeTemplate(laptop, made.id);
    await syncBoth();
    expect(resolveTemplate(made.id, (await listTemplates(phone)).shown)).toEqual({ kind: 'ready', id: 'crypt' });
  });

  it('an edit on the phone of a template the laptop deleted does not bring it back half-made', async () => {
    const made = await addTemplate(laptop, look, at(0));
    await syncBoth();
    await removeTemplate(laptop, made.id);
    await updateTemplate(phone, made.id, { name: 'Still here?' });
    await syncBoth();
    // Latest change per detail wins: the delete marker is the only change to "_deleted", so it stays deleted.
    expect((await listTemplates(laptop)).shown).toEqual([]);
    expect((await listTemplates(phone)).shown).toEqual([]);
  });
});

describe('T5 background picture only where it is used', () => {
  const bytes = (...v: number[]) => new Uint8Array(v).buffer;

  it('the device that chose the picture sends it; the other fetches it only when that template is picked', async () => {
    const picture = await savePhoto(laptop, { type: 'image/jpeg', data: bytes(9, 8, 7) });
    const made = await addTemplate(laptop, { ...look, picture }, at(0));
    await syncBoth();

    expect(await syncPhotos(laptop, remote)).toEqual({ uploaded: 1, downloaded: 0 });
    expect(await syncPhotos(phone, remote, { chosenTemplate: 'crypt' })).toEqual({ uploaded: 0, downloaded: 0 });
    expect(await phone.photos.get(picture)).toBeUndefined();

    expect(await syncPhotos(phone, remote, { chosenTemplate: made.id })).toEqual({ uploaded: 0, downloaded: 1 });
    expect([...new Uint8Array((await phone.photos.get(picture))!.data)]).toEqual([9, 8, 7]);
  });

  it('a picture that does not fit in the storage is skipped; the rest of the photos still arrive', async () => {
    const picture = await savePhoto(laptop, { type: 'image/jpeg', data: bytes(1, 1, 1) });
    const cover = await savePhoto(laptop, { type: 'image/jpeg', data: bytes(2, 2, 2) });
    const made = await addTemplate(laptop, { ...look, picture }, at(0));
    await addItem(laptop, createItem({ ...emptyInput('Book'), names: ['Dune'], creator: 'Frank Herbert', photos: [cover] }, at(1), 'b1'));
    await syncBoth();
    await syncPhotos(laptop, remote);

    const put = phone.photos.put.bind(phone.photos);
    phone.photos.put = ((row: Parameters<typeof put>[0]) => {
      if (row.hash === picture) return Promise.reject(Object.assign(new Error('full'), { name: 'QuotaExceededError' }));
      return put(row);
    }) as typeof phone.photos.put;

    const result = await syncPhotos(phone, remote, { chosenTemplate: made.id });
    expect(result.downloaded).toBe(1);
    expect(await phone.photos.get(cover)).toBeDefined();
    expect(await phone.photos.get(picture)).toBeUndefined();
  });

  it('an own photo that does not fit still stops the round, as before (it must not be lost silently)', async () => {
    const cover = await savePhoto(laptop, { type: 'image/jpeg', data: bytes(3, 3, 3) });
    await addItem(laptop, createItem({ ...emptyInput('Book'), names: ['Dune'], creator: 'Frank Herbert', photos: [cover] }, at(1), 'b1'));
    await syncBoth();
    await syncPhotos(laptop, remote);
    phone.photos.put = (() => Promise.reject(Object.assign(new Error('full'), { name: 'QuotaExceededError' }))) as unknown as typeof phone.photos.put;
    await expect(syncPhotos(phone, remote)).rejects.toThrow('full');
  });
});
