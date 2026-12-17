// C1 and C4 for Open Library: books, and manga volumes in English. Sample answers have the real shape
// (checked live on 2026-12-17, decision 115) with made-up titles.
import { describe, expect, it, vi } from 'vitest';
import { createOpenLibrarySource, openLibrarySearchUrl, readOpenLibraryAnswer } from './openLibrary';

const answer = {
  numFound: 3,
  docs: [
    { key: '/works/OL1W', title: 'The Raven Book', author_name: ['Ada Quill'], cover_i: 6460287 },
    { key: '/works/OL2W', title: 'No Cover Here', author_name: ['Someone'] },
    { key: '/works/OL3W', title: 'Second Raven', cover_i: 42 },
  ],
};

describe('C1 Open Library: the question', () => {
  it('asks by title and author', () => {
    const url = new URL(openLibrarySearchUrl({ type: 'Book', title: 'The Raven Book', creator: 'Ada Quill' }));
    expect(url.origin + url.pathname).toBe('https://openlibrary.org/search.json');
    expect(url.searchParams.get('title')).toBe('The Raven Book');
    expect(url.searchParams.get('author')).toBe('Ada Quill');
  });

  it('adds the volume number to a manga title', () => {
    const url = new URL(openLibrarySearchUrl({ type: 'Manga', title: 'Night Tales', creator: 'K. Mori', volume: 3 }));
    expect(url.searchParams.get('title')).toBe('Night Tales 3');
  });

  it('keeps volume 0', () => {
    const url = new URL(openLibrarySearchUrl({ type: 'Manga', title: 'Night Tales', volume: 0 }));
    expect(url.searchParams.get('title')).toBe('Night Tales 0');
  });

  it('leaves out an empty author', () => {
    const url = new URL(openLibrarySearchUrl({ type: 'Book', title: 'X', creator: '  ' }));
    expect(url.searchParams.has('author')).toBe(false);
  });

  it('carries Japanese letters and emoji safely', () => {
    const url = new URL(openLibrarySearchUrl({ type: 'Manga', title: 'ベルセルク 🦅' }));
    expect(url.searchParams.get('title')).toBe('ベルセルク 🦅');
  });

  it('cuts a 200-letter title to 100 letters', () => {
    const url = new URL(openLibrarySearchUrl({ type: 'Book', title: 'é'.repeat(200) }));
    expect([...(url.searchParams.get('title') ?? '')]).toHaveLength(100);
  });
});

describe('C1 and C4 Open Library: reading the answer', () => {
  it('makes one match per book with a cover, with picture, preview, label and credit', () => {
    const found = readOpenLibraryAnswer(answer);
    expect(found).toHaveLength(2);
    expect(found[0]).toEqual({
      id: 'openlibrary:6460287',
      source: 'Open Library',
      side: 'cover',
      pictureUrl: 'https://covers.openlibrary.org/b/id/6460287-L.jpg',
      previewUrl: 'https://covers.openlibrary.org/b/id/6460287-M.jpg',
      label: 'The Raven Book · Ada Quill',
      credit: 'Cover: Open Library',
    });
    expect(found[1]?.label).toBe('Second Raven');
  });

  it('gives no matches for an empty answer', () => {
    expect(readOpenLibraryAnswer({ numFound: 0, docs: [] })).toEqual([]);
  });

  it.each([null, 'text', 42, {}, { docs: 'x' }, { docs: [null, 1, 'a', []] }])('skips an answer in the wrong shape: %j', (odd) => {
    expect(readOpenLibraryAnswer(odd)).toEqual([]);
  });

  it.each([-1, 0, 1.5, '123', 'abc', null])('skips a cover number that is not a positive whole number: %j', (cover) => {
    expect(readOpenLibraryAnswer({ docs: [{ title: 'X', cover_i: cover }] })).toEqual([]);
  });

  it('keeps a match whose title is missing, with a plain label', () => {
    expect(readOpenLibraryAnswer({ docs: [{ cover_i: 7 }] })[0]?.label).toBe('Untitled');
  });

  it('cuts a very long title in the label', () => {
    const [found] = readOpenLibraryAnswer({ docs: [{ title: 'x'.repeat(5_000), cover_i: 7 }] });
    expect(found?.label.length).toBeLessThanOrEqual(200);
  });

  it('keeps each cover once, even if the answer repeats it', () => {
    expect(readOpenLibraryAnswer({ docs: [{ cover_i: 7 }, { cover_i: 7 }] })).toHaveLength(1);
  });
});

describe('C1 Open Library: the source', () => {
  it('has pictures for books and manga only', () => {
    const source = createOpenLibrarySource({ requestJson: vi.fn() });
    expect(['Book', 'Manga', 'CD', 'Figure', 'Funko Pop'].map((type) => source.supports(type as never))).toEqual([true, true, false, false, false]);
  });

  it('asks once and returns the matches', async () => {
    const requestJson = vi.fn(async () => answer);
    const source = createOpenLibrarySource({ requestJson });
    const signal = new AbortController().signal;
    const found = await source.search({ type: 'Book', title: 'The Raven Book' }, signal);
    expect(found).toHaveLength(2);
    expect(requestJson).toHaveBeenCalledTimes(1);
    expect(requestJson).toHaveBeenCalledWith(expect.objectContaining({ signal }));
  });
});
