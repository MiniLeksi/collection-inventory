// The picture services the Find a picture screen uses, handed down like the database (DbContext.ts) so that tests can
// give it a fake service and the browser tests need no live internet. Without a provider, the real services are used.
import { createContext, useContext } from 'react';
import { createAniListSource } from '../covers/aniList';
import type { CoverSource } from '../covers/coverTypes';
import { browserHttp, type Http } from '../covers/http';
import { createMusicBrainzSource } from '../covers/musicBrainz';
import { createOpenLibrarySource } from '../covers/openLibrary';

export interface CoverServices {
  sources: readonly CoverSource[];
  http: Pick<Http, 'requestBlob'>;
  /** Shrinks and stores a downloaded picture, returning its hash. When left out, the device database does it. */
  savePicture?: (picture: Blob) => Promise<string>;
}

export const CoverServicesContext = createContext<CoverServices | null>(null);

let realServices: CoverServices | null = null;

/** The three real services on the app's one polite asker (created on first use, then shared). */
function realCoverServices(): CoverServices {
  if (!realServices) {
    const http = browserHttp();
    realServices = { sources: [createOpenLibrarySource(http), createAniListSource(http), createMusicBrainzSource(http)], http };
  }
  return realServices;
}

export function useCoverServices(): CoverServices {
  return useContext(CoverServicesContext) ?? realCoverServices();
}
