// Keeping a chosen match (spec C5, decision 115): download it, check it is a real picture of a sane size, and hand it
// to `savePicture`, which shrinks and stores it like the owner's own photos (data/photos.ts, `pictureSaver`), so it
// syncs and works offline. Saving is handed in so that covers/ never imports data/ (principles section 2).
import type { FoundPhoto } from '../domain/item';
import { CoverSearchError, type CoverCandidate } from './coverTypes';
import type { Http } from './http';
import { COVER_HOSTS, safePictureUrl } from './pictureAddress';

export const MAX_PICTURE_BYTES = 10 * 1024 * 1024; // 10 MB: a cover is far smaller; more is a mistake or a trap
/** SVG is left out on purpose: it is a picture that can carry a script. */
const PICTURE_TYPES: readonly string[] = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

export interface DownloadDeps {
  http: Pick<Http, 'requestBlob'>;
  /** Shrinks and stores the picture, returning its hash. */
  savePicture(picture: Blob): Promise<string>;
}

/** True when the device's storage is full. Dexie wraps the browser's error and keeps it as `inner`. */
function isStorageFull(error: unknown): boolean {
  const named = (value: unknown) => (value as { name?: unknown } | null)?.name === 'QuotaExceededError';
  return named(error) || named((error as { inner?: unknown } | null)?.inner);
}

function savingProblem(error: unknown): CoverSearchError {
  if (isStorageFull(error)) return new CoverSearchError('no-room', error);
  // data/photos.ts throws a PhotoError when the browser cannot read the picture. It is recognised by name,
  // because covers/ does not import data/.
  if ((error as { name?: unknown } | null)?.name === 'PhotoError') return new CoverSearchError('not-a-picture', error);
  return new CoverSearchError('not-saved', error);
}

/** Downloads and saves the match. Throws a CoverSearchError with a plain message. */
export async function downloadCover(match: CoverCandidate, deps: DownloadDeps, signal: AbortSignal): Promise<FoundPhoto> {
  const url = safePictureUrl(match.pictureUrl, COVER_HOSTS);
  if (!url) throw new CoverSearchError('not-a-picture');
  const picture = await deps.http.requestBlob({ url, signal, maxBytes: MAX_PICTURE_BYTES });
  if (signal.aborted) throw new CoverSearchError('cancelled'); // closed meanwhile: store nothing
  if (picture.size === 0 || !PICTURE_TYPES.includes(picture.type.split(';')[0]?.trim().toLowerCase() ?? '')) {
    throw new CoverSearchError('not-a-picture');
  }
  try {
    return { hash: await deps.savePicture(picture), credit: match.credit };
  } catch (error) {
    throw savingProblem(error);
  }
}
