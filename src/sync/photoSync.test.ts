import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CollectionDb } from '../data/db';
import { addItem } from '../data/itemsRepo';
import { savePhoto } from '../data/photos';
import { createItem, emptyInput } from '../domain/item';
import { MemoryRemote } from './memoryRemote';
import { syncPhotos } from './photoSync';
import { syncOnce } from './sync';

let laptop: CollectionDb;
let phone: CollectionDb;
let remote: MemoryRemote;
beforeEach(() => {
  laptop = new CollectionDb(`test-${crypto.randomUUID()}`);
  phone = new CollectionDb(`test-${crypto.randomUUID()}`);
  remote = new MemoryRemote();
});
afterEach(async () => {
  await laptop.delete();
  await phone.delete();
});

const bytes = (...v: number[]) => new Uint8Array(v).buffer;

describe('photo sync (decision 60)', () => {
  it('a photo taken on the phone reaches the laptop, and is sent only once', async () => {
    const hash = await savePhoto(phone, { type: 'image/jpeg', data: bytes(1, 2, 3) });
    await addItem(phone, createItem({ ...emptyInput('Funko Pop'), names: ['Pochita'], photos: [hash] }, new Date(), 'p1'));

    await syncOnce(phone, remote);
    expect(await syncPhotos(phone, remote)).toEqual({ uploaded: 1, downloaded: 0 });
    expect(remote.paths()).toContain(`photos/${hash}.jpg`);

    await syncOnce(laptop, remote);
    expect(await syncPhotos(laptop, remote)).toEqual({ uploaded: 0, downloaded: 1 });
    expect([...new Uint8Array((await laptop.photos.get(hash))!.data)]).toEqual([1, 2, 3]);

    expect(await syncPhotos(phone, remote)).toEqual({ uploaded: 0, downloaded: 0 });
    expect(await syncPhotos(laptop, remote)).toEqual({ uploaded: 0, downloaded: 0 });
  });

  it('skips a damaged download and tries again next round', async () => {
    const hash = await savePhoto(phone, { type: 'image/jpeg', data: bytes(7) });
    await addItem(phone, createItem({ ...emptyInput('Funko Pop'), names: ['Pochita'], photos: [hash] }, new Date(), 'p1'));
    await syncOnce(phone, remote);
    await syncPhotos(phone, remote);
    await remote.writeBytes(`photos/${hash}.jpg`, bytes(8)); // damaged online
    await syncOnce(laptop, remote);
    expect(await syncPhotos(laptop, remote)).toEqual({ uploaded: 0, downloaded: 0 });
    expect(await laptop.photos.get(hash)).toBeUndefined();
  });
});
