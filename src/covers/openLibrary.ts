// Open Library (spec C1, decision 109): covers of books, and of manga volumes published in English.
// Free and keyless. Its cover addresses redirect to archive.org, which allows the app to fetch them (checked 2026-12-17).
import type { ItemType } from '../domain/item';
import type { CoverCandidate, CoverQuery, CoverSource } from './coverTypes';
import type { JsonAsker } from './http';
import { OPEN_LIBRARY_PICTURE_HOST } from './pictureAddress';
import { asArray, asPositiveWholeNumber, asRecord, asText, cutLetters, firstText, labelOf, MAX_QUERY_LETTERS, uniqueBy } from './shape';

const SEARCH_ADDRESS = 'https://openlibrary.org/search.json';
const FIELDS = 'key,title,author_name,cover_i'; // only what is used, so the answer stays small
const MATCHES_ASKED = 12;
const SOURCE = 'Open Library';
const TYPES: readonly ItemType[] = ['Book', 'Manga'];

/** The search address: title (with the volume number for a manga) and author, each cut to 100 letters. */
export function openLibrarySearchUrl(query: CoverQuery): string {
  const url = new URL(SEARCH_ADDRESS);
  const title = cutLetters(query.title.trim(), MAX_QUERY_LETTERS);
  url.searchParams.set('title', query.volume === undefined ? title : `${title} ${query.volume}`);
  const author = query.creator?.trim();
  if (author) url.searchParams.set('author', cutLetters(author, MAX_QUERY_LETTERS));
  url.searchParams.set('fields', FIELDS);
  url.searchParams.set('limit', String(MATCHES_ASKED));
  return url.href;
}

/** One match from one book of the answer, or null when it has no usable cover number. */
function candidateOf(book: unknown): CoverCandidate | null {
  const record = asRecord(book);
  const cover = asPositiveWholeNumber(record?.cover_i);
  if (!record || cover === null) return null;
  // The address is built from a checked number, never copied from the answer.
  const address = (size: 'L' | 'M') => `https://${OPEN_LIBRARY_PICTURE_HOST}/b/id/${cover}-${size}.jpg`;
  return {
    id: `openlibrary:${cover}`,
    source: SOURCE,
    side: 'cover',
    pictureUrl: address('L'),
    previewUrl: address('M'),
    label: labelOf(asText(record.title) ?? 'Untitled', firstText(record.author_name)),
    credit: `Cover: ${SOURCE}`,
  };
}

/** The matches in an Open Library answer; anything in the wrong shape is skipped. Never throws. */
export function readOpenLibraryAnswer(answer: unknown): CoverCandidate[] {
  const found = asArray(asRecord(answer)?.docs).map(candidateOf);
  return uniqueBy(
    found.filter((match): match is CoverCandidate => match !== null),
    (match) => match.id,
  );
}

/** The Open Library source, asking through `asker` (the shared, polite http). */
export function createOpenLibrarySource(asker: JsonAsker): CoverSource {
  const supports = (type: ItemType) => TYPES.includes(type);
  return {
    name: SOURCE,
    supports,
    async search(query, signal) {
      if (!supports(query.type)) return [];
      return readOpenLibraryAnswer(await asker.requestJson({ url: openLibrarySearchUrl(query), signal }));
    },
  };
}
