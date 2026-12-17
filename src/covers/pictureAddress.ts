// Which picture addresses may be used (spec C4, decision 115): only https, only the picture services' own hosts.
// Answers from the internet are data, so every address in them passes through safePictureUrl before it is used.

export const OPEN_LIBRARY_PICTURE_HOST = 'covers.openlibrary.org';
export const ANILIST_PICTURE_HOST = 's4.anilist.co';
export const COVER_ART_HOST = 'coverartarchive.org';

/** Every host a picture may come from. The services then redirect to archive.org, which the browser follows. */
export const COVER_HOSTS: readonly string[] = [OPEN_LIBRARY_PICTURE_HOST, ANILIST_PICTURE_HOST, COVER_ART_HOST];

const MAX_ADDRESS_LETTERS = 2_000; // real picture addresses are under 200; a longer one is not to be trusted

function parseAddress(raw: unknown): URL | null {
  if (typeof raw !== 'string' || raw.length === 0 || raw.length > MAX_ADDRESS_LETTERS) return null;
  try {
    return new URL(raw);
  } catch {
    return null;
  }
}

/**
 * The address as https, or null when it is not a web address on one of `allowedHosts`.
 * An http address on an allowed host is switched to https: the Cover Art Archive lists its pictures as http,
 * and a secure page may not load those. Addresses with a name or password in front of the host, or a port, are refused.
 */
export function safePictureUrl(raw: unknown, allowedHosts: readonly string[]): string | null {
  const url = parseAddress(raw);
  if (!url || (url.protocol !== 'https:' && url.protocol !== 'http:')) return null;
  if (url.username || url.password || url.port) return null;
  if (!allowedHosts.includes(url.hostname)) return null; // the URL parser has already lowered the host's case
  url.protocol = 'https:';
  return url.href;
}
