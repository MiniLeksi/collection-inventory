// AniList (spec C1, decision 109): manga series covers, for a volume that has no cover of its own on Open Library.
// Free and keyless; at the moment it allows 30 questions a minute, so http.ts asks it once every 2 seconds.
import type { ItemType } from '../domain/item';
import type { CoverCandidate, CoverQuery, CoverSource } from './coverTypes';
import type { JsonAsker } from './http';
import { ANILIST_PICTURE_HOST, safePictureUrl } from './pictureAddress';
import { asArray, asPositiveWholeNumber, asRecord, asText, cutLetters, labelOf, MAX_QUERY_LETTERS, uniqueBy } from './shape';

const ADDRESS = 'https://graphql.anilist.co';
const MATCHES_ASKED = 8;
const SOURCE = 'AniList';
// The name is sent as a variable, never written into the query text, so no name can change the question.
const SEARCH_QUERY = `query ($search: String) { Page(perPage: ${MATCHES_ASKED}) { media(search: $search, type: MANGA) { id title { english romaji native } coverImage { extraLarge large } } } }`;

/** The question as an address and a JSON body. Only the series name is asked: AniList has no volume covers. */
export function aniListRequest(query: CoverQuery): { url: string; body: string } {
  const search = cutLetters(query.title.trim(), MAX_QUERY_LETTERS);
  return { url: ADDRESS, body: JSON.stringify({ query: SEARCH_QUERY, variables: { search } }) };
}

/** The series' name: English if it has one, else the romaji, else the original. */
function nameOf(title: Record<string, unknown> | null): string {
  return asText(title?.english) ?? asText(title?.romaji) ?? asText(title?.native) ?? 'Untitled';
}

/** The big picture (the extra large one, else the large one) and a smaller one for the grid, or null. */
function picturesOf(coverImage: unknown): { big: string; small: string } | null {
  const cover = asRecord(coverImage);
  const large = safePictureUrl(cover?.large, [ANILIST_PICTURE_HOST]);
  const big = safePictureUrl(cover?.extraLarge, [ANILIST_PICTURE_HOST]) ?? large;
  return big ? { big, small: large ?? big } : null;
}

function candidateOf(series: unknown): CoverCandidate | null {
  const record = asRecord(series);
  const id = asPositiveWholeNumber(record?.id);
  const pictures = picturesOf(record?.coverImage);
  if (!record || id === null || !pictures) return null;
  return {
    id: `anilist:${id}`,
    source: SOURCE,
    side: 'cover',
    pictureUrl: pictures.big,
    previewUrl: pictures.small,
    label: labelOf(nameOf(asRecord(record.title))),
    credit: `Cover: ${SOURCE}`,
  };
}

/** The matches in an AniList answer; anything in the wrong shape is skipped. Never throws. */
export function readAniListAnswer(answer: unknown): CoverCandidate[] {
  const page = asRecord(asRecord(asRecord(answer)?.data)?.Page);
  const found = asArray(page?.media).map(candidateOf);
  return uniqueBy(
    found.filter((match): match is CoverCandidate => match !== null),
    (match) => match.id,
  );
}

/** The AniList source, for manga only, asking through `asker`. */
export function createAniListSource(asker: JsonAsker): CoverSource {
  const supports = (type: ItemType) => type === 'Manga';
  return {
    name: SOURCE,
    supports,
    async search(query, signal) {
      if (!supports(query.type)) return [];
      const { url, body } = aniListRequest(query);
      const headers = { 'Content-Type': 'application/json', Accept: 'application/json' };
      return readAniListAnswer(await asker.requestJson({ url, method: 'POST', body, headers, signal }));
    },
  };
}
