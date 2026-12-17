// Asking a picture service (spec C2, decision 115): a 10 second limit per question, patient retries on
// "slow down" (429) and "busy" (503), an at-once answer with no internet, and cancelling that is never mistaken
// for a time-out. MusicBrainz really does answer 503 with Retry-After at busy times (seen on 2026-12-17).
import { CoverSearchError } from './coverTypes';
import { createRateLimiter, realClock, type Clock, type RateLimiter } from './rateLimiter';

export const TIME_LIMIT_MS = 10_000;
const MAX_RETRIES = 3;
const FIRST_RETRY_WAIT_MS = 1_000; // then 2 and 4 seconds
const LONGEST_RETRY_WAIT_MS = 30_000; // a service that asks for longer is treated as busy
const DEFAULT_GAP_MS = 1_000; // MusicBrainz's rule, kept for every service out of politeness
const GAP_MS_BY_HOST: Record<string, number> = { 'graphql.anilist.co': 2_000 }; // AniList: 30 questions a minute

/** The browser's fetch, or a fake in tests. */
export type FetchLike = (url: string, init?: RequestInit) => Promise<Response>;

export interface HttpRequest {
  url: string;
  signal: AbortSignal;
  method?: 'GET' | 'POST';
  body?: string;
  headers?: Record<string, string>;
}

export interface BlobRequest extends HttpRequest {
  /** A bigger answer is refused as "too-big", by its size header when it has one, before it is read. */
  maxBytes: number;
}

export interface Http {
  /** The answer read as JSON. Throws a CoverSearchError. */
  requestJson(request: HttpRequest): Promise<unknown>;
  /** The answer as a picture file. Throws a CoverSearchError. */
  requestBlob(request: BlobRequest): Promise<Blob>;
}

/** The part of Http that the picture sources need. */
export type JsonAsker = Pick<Http, 'requestJson'>;

export interface HttpDeps {
  fetch: FetchLike;
  limiter: RateLimiter;
  clock: Clock;
  isOnline: () => boolean;
}

type Attempt<T> = { kind: 'done'; value: T } | { kind: 'retry'; waitMs: number | null };

/** The wait a 429 or 503 answer asks for, in ms (Retry-After as seconds or as a date), or null if it names none. */
function retryAfterMs(response: Response, now: number): number | null {
  const header = response.headers.get('retry-after')?.trim();
  if (!header) return null;
  if (/^\d+$/.test(header)) return Number(header) * 1_000;
  const at = Date.parse(header);
  return Number.isNaN(at) ? null : Math.max(0, at - now);
}

interface Why {
  timedOut: boolean;
  cancelled: boolean;
  online: boolean;
}

/** Turns whatever went wrong into one of the plain problem kinds. */
function problemOf(error: unknown, why: Why): CoverSearchError {
  if (error instanceof CoverSearchError) return error;
  if (why.cancelled) return new CoverSearchError('cancelled', error);
  if (why.timedOut) return new CoverSearchError('timeout', error);
  if (!why.online) return new CoverSearchError('offline', error);
  return new CoverSearchError('failed', error);
}

/** One question with the 10 second limit. The answer is read inside the limit too. */
async function askOnce<T>(deps: HttpDeps, request: HttpRequest, read: (response: Response) => Promise<T>): Promise<Attempt<T>> {
  const stopper = new AbortController();
  let timedOut = false;
  const stop = () => stopper.abort();
  request.signal.addEventListener('abort', stop, { once: true });
  const timer = setTimeout(() => {
    timedOut = true;
    stopper.abort();
  }, TIME_LIMIT_MS);
  try {
    const { url, method = 'GET', body, headers } = request;
    // No cookies and no referrer: the services learn nothing about the owner.
    const response = await deps.fetch(url, { method, body, headers, signal: stopper.signal, credentials: 'omit', referrerPolicy: 'no-referrer' });
    if (response.status === 429 || response.status === 503) return { kind: 'retry', waitMs: retryAfterMs(response, deps.clock.now()) };
    if (!response.ok) throw new CoverSearchError('failed');
    return { kind: 'done', value: await read(response) };
  } catch (error) {
    throw problemOf(error, { timedOut, cancelled: request.signal.aborted, online: deps.isOnline() });
  } finally {
    clearTimeout(timer);
    request.signal.removeEventListener('abort', stop);
  }
}

function hostOf(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    throw new CoverSearchError('failed');
  }
}

/** Asks, in the host's queue, and asks again after a wait on 429 or 503, up to 3 more times. */
async function askPatiently<T>(deps: HttpDeps, request: HttpRequest, read: (response: Response) => Promise<T>): Promise<T> {
  if (!deps.isOnline()) throw new CoverSearchError('offline');
  const host = hostOf(request.url);
  const slot = { key: host, gapMs: GAP_MS_BY_HOST[host] ?? DEFAULT_GAP_MS, signal: request.signal };
  for (let retry = 0; ; retry += 1) {
    const attempt = await deps.limiter.run(slot, () => askOnce(deps, request, read));
    if (attempt.kind === 'done') return attempt.value;
    const waitMs = attempt.waitMs ?? FIRST_RETRY_WAIT_MS * 2 ** retry;
    if (retry >= MAX_RETRIES || waitMs > LONGEST_RETRY_WAIT_MS) throw new CoverSearchError('busy');
    await deps.clock.wait(waitMs, request.signal);
  }
}

async function readJson(response: Response): Promise<unknown> {
  return response.json();
}

function blobReader(maxBytes: number) {
  return async (response: Response): Promise<Blob> => {
    if (Number(response.headers.get('content-length') ?? 0) > maxBytes) throw new CoverSearchError('too-big');
    const blob = await response.blob();
    if (blob.size > maxBytes) throw new CoverSearchError('too-big');
    return blob;
  };
}

/** The asker used by the sources and the download, built on the given fetch, queue and clock. */
export function createHttp(deps: HttpDeps): Http {
  return {
    requestJson: (request) => askPatiently(deps, request, readJson),
    requestBlob: (request) => askPatiently(deps, request, blobReader(request.maxBytes)),
  };
}

let browserHttpInstance: Http | null = null;

/** The app's one asker, with one queue per host shared by every search, so two searches never double the pace. */
export function browserHttp(): Http {
  browserHttpInstance ??= createHttp({
    fetch: (url, init) => fetch(url, init),
    limiter: createRateLimiter(realClock),
    clock: realClock,
    isOnline: () => navigator.onLine,
  });
  return browserHttpInstance;
}
