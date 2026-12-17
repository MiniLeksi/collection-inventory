// CDs (spec C1, decision 109): MusicBrainz finds the album, the Cover Art Archive has its pictures, sometimes a
// photo of the disc. Both free and keyless. MusicBrainz allows one question a second (http.ts keeps to it).
import type { ItemType } from '../domain/item';
import { CoverSearchError, type CoverCandidate, type CoverQuery, type CoverSource } from './coverTypes';
import type { JsonAsker } from './http';
import { COVER_ART_HOST, safePictureUrl } from './pictureAddress';
import { asArray, asPositiveWholeNumber, asRecord, asText, cutLetters, firstText, labelOf, MAX_QUERY_LETTERS, uniqueBy } from './shape';

const SEARCH_ADDRESS = 'https://musicbrainz.org/ws/2/release-group/';
const ALBUMS_ASKED = 8;
const ALBUMS_WITH_PICTURES_ASKED = 4; // each costs one more question, at one a second
const SOURCE = 'Cover Art Archive';
/** A MusicBrainz id. It goes into an address, so nothing else is accepted. */
const MUSICBRAINZ_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** One album ("release group") found by the search. */
export interface ReleaseGroup {
  id: string;
  title: string;
  artist: string;
}

/** Quotes and backslashes are escaped, so a name stays a name inside the search words. */
function quoted(text: string): string {
  return `"${cutLetters(text.trim(), MAX_QUERY_LETTERS).replace(/[\\"]/g, (letter) => `\\${letter}`)}"`;
}

/** The search address: the album's name and, when known, its artist. */
export function musicBrainzSearchUrl(query: CoverQuery): string {
  const artist = query.creator?.trim();
  const words = `releasegroup:${quoted(query.title)}${artist ? ` AND artist:${quoted(artist)}` : ''}`;
  const url = new URL(SEARCH_ADDRESS);
  url.searchParams.set('query', words);
  url.searchParams.set('fmt', 'json');
  url.searchParams.set('limit', String(ALBUMS_ASKED));
  return url.href;
}

/** The albums in a MusicBrainz answer, with checked ids; anything in the wrong shape is skipped. Never throws. */
export function readReleaseGroups(answer: unknown): ReleaseGroup[] {
  return asArray(asRecord(answer)?.['release-groups']).flatMap((entry) => {
    const record = asRecord(entry);
    const id = record?.id;
    if (typeof id !== 'string' || !MUSICBRAINZ_ID.test(id)) return [];
    const artists = asArray(record?.['artist-credit']).map((credit) => asRecord(credit)?.name);
    return [{ id, title: asText(record?.title) ?? 'Untitled', artist: firstText(artists) ?? '' }];
  });
}

/** The biggest picture that is safe, preferring 1200 pixels: originals can be huge scans. */
function bestPicture(image: Record<string, unknown>, thumbnails: Record<string, unknown> | null): string | null {
  for (const address of [thumbnails?.['1200'], thumbnails?.['500'], image.image]) {
    const safe = safePictureUrl(address, [COVER_ART_HOST]);
    if (safe) return safe;
  }
  return null;
}

function smallPicture(thumbnails: Record<string, unknown> | null): string | null {
  for (const address of [thumbnails?.['250'], thumbnails?.small, thumbnails?.['500']]) {
    const safe = safePictureUrl(address, [COVER_ART_HOST]);
    if (safe) return safe;
  }
  return null;
}

/** "cover" for the front, "disc" for a photo of the disc (type "Medium"); the back and booklet are not offered. */
function sideOf(image: Record<string, unknown>): 'cover' | 'disc' | null {
  const types = asArray(image.types);
  if (image.front === true || types.includes('Front')) return 'cover';
  return types.includes('Medium') ? 'disc' : null;
}

function candidateOf(entry: unknown, group: ReleaseGroup): CoverCandidate | null {
  const image = asRecord(entry);
  if (!image || image.approved !== true) return null;
  const id = asPositiveWholeNumber(image.id);
  const side = sideOf(image);
  const thumbnails = asRecord(image.thumbnails);
  const picture = bestPicture(image, thumbnails);
  if (id === null || !side || !picture) return null;
  const label = labelOf(group.title, group.artist);
  return {
    id: `coverartarchive:${id}`,
    source: SOURCE,
    side,
    pictureUrl: picture,
    previewUrl: smallPicture(thumbnails) ?? picture,
    label: side === 'disc' ? `${label} (disc)` : label,
    credit: `${side === 'disc' ? 'Disc' : 'Cover'}: ${SOURCE}`,
  };
}

/** The cover and disc matches in a Cover Art Archive answer for one album. Never throws. */
export function readCoverArtAnswer(answer: unknown, group: ReleaseGroup): CoverCandidate[] {
  const found = asArray(asRecord(answer)?.images).map((entry) => candidateOf(entry, group));
  return found.filter((match): match is CoverCandidate => match !== null);
}

/** No internet, or a cancelled search, ends the whole search; any other failure only skips that album. */
function endsTheSearch(error: unknown): boolean {
  return error instanceof CoverSearchError && (error.problem === 'offline' || error.problem === 'cancelled');
}

async function picturesOf(asker: JsonAsker, group: ReleaseGroup, signal: AbortSignal): Promise<CoverCandidate[]> {
  try {
    return readCoverArtAnswer(await asker.requestJson({ url: `https://${COVER_ART_HOST}/release-group/${group.id}`, signal }), group);
  } catch (error) {
    if (endsTheSearch(error)) throw error;
    return []; // an album without pictures answers 404
  }
}

/** The CD source: one search, then the pictures of the first 4 albums, one after another. */
export function createMusicBrainzSource(asker: JsonAsker): CoverSource {
  const supports = (type: ItemType) => type === 'CD';
  return {
    name: 'MusicBrainz',
    supports,
    async search(query, signal) {
      if (!supports(query.type)) return [];
      const groups = readReleaseGroups(await asker.requestJson({ url: musicBrainzSearchUrl(query), signal }));
      const found: CoverCandidate[] = [];
      for (const group of groups.slice(0, ALBUMS_WITH_PICTURES_ASKED)) found.push(...(await picturesOf(asker, group, signal)));
      return uniqueBy(found, (match) => match.id);
    },
  };
}
