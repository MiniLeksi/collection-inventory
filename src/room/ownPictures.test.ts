// Your pictures as saved parts, and the shape a picture gives what it hangs on (spec DP1 to DP3).
import { describe, expect, it } from 'vitest';
import { listed, ownPictureId, ownPicturePart, ownPicturesFrom, ownShape } from './ownPictures';
import type { RoomPart } from './parts';

const hash = 'a'.repeat(64);

describe('ownShape', () => {
  it('a sticker of your own has its longer side 56, in the picture’s shape', () => {
    expect(ownShape('mine', 1)).toEqual({ w: 56, h: 56 });
    expect(ownShape('mine', 2)).toEqual({ w: 56, h: 28 });
    expect(ownShape('mine', 0.5)).toEqual({ w: 28, h: 56 });
  });
  it('a very long or very tall picture is not made thinner than a seventh', () => {
    expect(ownShape('mine', 50)).toEqual({ w: 56, h: 8 });
    expect(ownShape('mine', 0.001)).toEqual({ w: 8, h: 56 });
  });
  it('a poster keeps the wall the kind takes (its area) in the picture’s shape', () => {
    const square = ownShape('pic', 1);
    const wide = ownShape('pic', 2);
    expect(Math.round((wide.w * wide.h) / (square.w * square.h) * 10)).toBe(10);
    expect(wide.w / wide.h).toBeCloseTo(2, 1);
  });
  it('a poster is never thinner than 0.3 or wider than 3.4', () => {
    const [flat, tall] = [ownShape('him', 100), ownShape('him', 0.0001)];
    expect(flat.w / flat.h).toBeCloseTo(3.4, 1);
    expect(tall.w / tall.h).toBeCloseTo(0.3, 1);
  });
});

describe('Your pictures', () => {
  const part = ownPicturePart({ picture: hash, ratio: 1.5, use: 'poster', added: 5 });

  it('is a part of its own kind, named by the photo and the use', () => {
    expect(part).toEqual({ id: ownPictureId(hash, 'poster'), kind: 'picture', picture: hash, ratio: 1.5, use: 'poster', added: 5 });
    expect(ownPictureId(hash, 'sticker')).not.toBe(ownPictureId(hash, 'poster'));
  });
  it('lists the oldest first, and leaves out what cannot be read', () => {
    const newer = ownPicturePart({ picture: 'b'.repeat(64), ratio: 1, use: 'sticker', added: 9 });
    const parts: RoomPart[] = [
      newer,
      part,
      { id: 'own-x', kind: 'picture', picture: hash, ratio: 0, use: 'poster' },
      { id: 'own-y', kind: 'picture', picture: hash, ratio: 1, use: 'a-newer-use' },
      { id: 'own-z', kind: 'picture', ratio: 1, use: 'poster' },
    ];
    expect(ownPicturesFrom(parts).map((p) => p.id)).toEqual([part.id, newer.id]);
  });
  it('the same picture added twice is listed once, where it was', () => {
    const once = listed([part], { picture: hash, ratio: 2, use: 'poster', added: 99 });
    expect(once).toEqual([part]);
    expect(listed([], { picture: hash, ratio: 1.5, use: 'poster', added: 5 })).toEqual([part]);
  });
  it('their photos are kept in backups and copied between devices', async () => {
    const { picturesOf } = await import('./parts');
    expect(picturesOf([part])).toEqual([hash]);
  });
});
