import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CollectionDb } from './db';
import { hashBytes, loadPhoto, PhotoError, pictureSaver, savePhoto, shrinkImage } from './photos';

let db: CollectionDb;
beforeEach(() => {
  db = new CollectionDb(`test-${crypto.randomUUID()}`);
});
afterEach(async () => {
  await db.delete();
});

const bytes = (...values: number[]) => new Uint8Array(values).buffer;

describe('photos (F2, decision 34)', () => {
  it('names a photo by the hash of its bytes', async () => {
    expect(await hashBytes(bytes(1, 2, 3))).toBe('039058c6f2c0cb492c533b0a4d14ef77cc0f78abccced5287d84a1a2011cfb81');
  });

  it('stores a photo and loads it back by its hash', async () => {
    const hash = await savePhoto(db, { type: 'image/jpeg', data: bytes(1, 2, 3) });
    const row = await loadPhoto(db, hash);
    expect(row?.type).toBe('image/jpeg');
    expect([...new Uint8Array(row!.data)]).toEqual([1, 2, 3]);
  });

  it('stores the same picture only once', async () => {
    const a = await savePhoto(db, { type: 'image/jpeg', data: bytes(9, 9) });
    const b = await savePhoto(db, { type: 'image/jpeg', data: bytes(9, 9) });
    expect(a).toBe(b);
    expect(await db.photos.count()).toBe(1);
  });

  it('keeps the original bytes where the browser cannot resize', async () => {
    const photo = await shrinkImage(new Blob([new Uint8Array([7, 8])], { type: 'image/png' }));
    expect(photo.type).toBe('image/png');
    expect([...new Uint8Array(photo.data)]).toEqual([7, 8]);
  });
});

describe('pictureSaver: keeping a found picture (C5)', () => {
  it('stores a downloaded picture like an own photo and returns its hash', async () => {
    const hash = await pictureSaver(db)(new Blob([new Uint8Array([4, 5, 6])], { type: 'image/jpeg' }));
    expect(hash).toBe(await hashBytes(bytes(4, 5, 6)));
    expect((await loadPhoto(db, hash))?.type).toBe('image/jpeg');
  });

  it('stores the same picture once when it is picked twice', async () => {
    const save = pictureSaver(db);
    const picture = () => new Blob([new Uint8Array([1, 1, 2])], { type: 'image/png' });
    expect(await save(picture())).toBe(await save(picture()));
    expect(await db.photos.count()).toBe(1);
  });
});

describe('PhotoError', () => {
  it('names itself, so code that cannot import it can still recognise it', () => {
    expect(new PhotoError('x').name).toBe('PhotoError');
  });
});
