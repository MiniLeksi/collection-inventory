// The words of "Find a picture" (spec C1 to C5, decision 115): what is asked, what comes back, and what can go wrong.
// Types and plain messages only; the behaviour lives in the other files of src/covers/.
import type { ItemType } from '../domain/item';

/** What the owner is looking for. Built from the item form. */
export interface CoverQuery {
  type: ItemType;
  /** The item's main name: a book's title, a manga's series name, a CD's album. */
  title: string;
  /** Author for books and manga, artist for CDs. */
  creator?: string;
  /** A manga volume number. */
  volume?: number;
}

/** Which side of the thing a picture shows. CDs may also have a photo of the disc. */
export type CoverSide = 'cover' | 'disc';

/** One match a service offered. Every text in it came from outside: show it as text, never as HTML. */
export interface CoverCandidate {
  /** Unique within one search, for lists on screen. */
  id: string;
  /** The service's name, for the credit. */
  source: string;
  side: CoverSide;
  /** The picture to keep (https, on the service's own host). */
  pictureUrl: string;
  /** A smaller picture for the grid of matches; the same as pictureUrl when there is none. */
  previewUrl: string;
  /** Pixels, when the service says. */
  width?: number;
  height?: number;
  /** What matched, for example "Berserk, Vol. 1 · Kentaro Miura". */
  label: string;
  /** The line kept on the item, for example "Cover: Open Library". */
  credit: string;
}

/** A picture service (Open Library, AniList, MusicBrainz, or a fake in tests). Every one keeps the same promises. */
export interface CoverSource {
  name: string;
  /** Whether this service has pictures for this kind of item. */
  supports(type: ItemType): boolean;
  /** The matches for the query, best first. Throws a CoverSearchError; an empty list means nothing was found. */
  search(query: CoverQuery, signal: AbortSignal): Promise<CoverCandidate[]>;
}

/** Everything that can go wrong, as kinds, so screens can choose what to show. */
export type CoverProblem = 'offline' | 'timeout' | 'busy' | 'failed' | 'cancelled' | 'too-big' | 'not-a-picture' | 'no-room' | 'not-saved';

/** What the owner reads for each problem: what happened and what to do. */
export const COVER_PROBLEM_TEXT: Record<CoverProblem, string> = {
  offline: 'No internet. Try again when you are online.',
  timeout: 'The picture service took too long to answer. Try again in a moment.',
  busy: 'The picture service is busy right now. Try again in a minute.',
  failed: 'The picture service could not be reached. Try again later, or use your own photo.',
  cancelled: 'The search was stopped.',
  'too-big': 'This picture is too big to keep (over 10 MB). Pick another one.',
  'not-a-picture': 'This match is not a picture that can be kept. Pick another one.',
  'no-room': 'There is no room left on this device for the picture. Free up some space, then try again.',
  'not-saved': 'The picture could not be saved. Try again.',
};

/** A failure with its kind and a plain message. */
export class CoverSearchError extends Error {
  readonly problem: CoverProblem;

  constructor(problem: CoverProblem, cause?: unknown) {
    super(COVER_PROBLEM_TEXT[problem], { cause });
    this.name = 'CoverSearchError';
    this.problem = problem;
  }
}
