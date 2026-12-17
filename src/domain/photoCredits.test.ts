// C5: a found picture is kept as the item's photo, with its credit ("Cover: Open Library") kept on the item.
import { describe, expect, it } from 'vitest';
import { addFoundPhoto, createItem, emptyInput, inputFromItem, itemPatch, type Item } from './item';

const now = new Date('2026-12-17T12:00:00Z');
const book = () => ({ ...emptyInput('Book'), names: ['The Raven Book'], creator: 'Ada Quill' });

describe('C5 photo credits', () => {
  it('adds a found picture as a photo and keeps its credit', () => {
    const input = addFoundPhoto(book(), { hash: 'h1', credit: 'Cover: Open Library' });
    expect(input.photos).toEqual(['h1']);
    expect(createItem(input, now, 'id1').photoCredits).toEqual({ h1: 'Cover: Open Library' });
  });

  it('adds it after the photos already there, so my own cover stays first', () => {
    const input = addFoundPhoto({ ...book(), photos: ['mine'] }, { hash: 'h1', credit: 'Cover: Open Library' });
    expect(input.photos).toEqual(['mine', 'h1']);
  });

  it('keeps the same picture once when it is picked twice', () => {
    const once = addFoundPhoto(book(), { hash: 'h1', credit: 'Cover: Open Library' });
    const twice = addFoundPhoto(once, { hash: 'h1', credit: 'Cover: Open Library' });
    expect(twice.photos).toEqual(['h1']);
  });

  it('does not change the input it was given', () => {
    const before = book();
    addFoundPhoto(before, { hash: 'h1', credit: 'Cover: Open Library' });
    expect(before.photos).toEqual([]);
    expect(before.photoCredits).toBeUndefined();
  });

  it('drops the credit when its photo is removed', () => {
    const item = createItem(addFoundPhoto(book(), { hash: 'h1', credit: 'Cover: Open Library' }), now, 'id1');
    const patch = itemPatch(item, { ...inputFromItem(item), photos: [] });
    // toStrictEqual, because toEqual would also accept an empty patch, which would leave the credit behind.
    expect(patch).toStrictEqual({ photos: undefined, photoCredits: undefined });
  });

  it('keeps the other credits when one photo of two is removed', () => {
    let input = addFoundPhoto(book(), { hash: 'h1', credit: 'Cover: Open Library' });
    input = addFoundPhoto(input, { hash: 'h2', credit: 'Disc: Cover Art Archive' });
    const item = createItem(input, now, 'id1');
    const patch = itemPatch(item, { ...inputFromItem(item), photos: ['h2'] });
    expect(patch).toEqual({ photos: ['h2'], photoCredits: { h2: 'Disc: Cover Art Archive' } });
  });

  it('keeps credits through editing: an item becomes form text and back unchanged', () => {
    const item = createItem(addFoundPhoto(book(), { hash: 'h1', credit: 'Cover: Open Library' }), now, 'id1');
    expect(itemPatch(item, inputFromItem(item))).toEqual({});
  });

  it('leaves an item from before credits existed exactly as it was', () => {
    const old: Item = { id: 'old', type: 'Book', names: ['Old'], creator: 'A', status: 'Owned', photos: ['mine'], createdAt: now.toISOString(), updatedAt: now.toISOString() };
    expect(itemPatch(old, inputFromItem(old))).toEqual({});
    expect('photoCredits' in createItem(inputFromItem(old), now, 'x')).toBe(false);
  });

  it('ignores a credit for a photo the item does not have (for example after a merge)', () => {
    const input = { ...book(), photos: ['h1'], photoCredits: { h1: 'Cover: AniList', gone: 'Cover: Open Library' } };
    expect(createItem(input, now, 'id1').photoCredits).toEqual({ h1: 'Cover: AniList' });
  });
});
