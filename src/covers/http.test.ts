// C2: asking a picture service: the 10 second limit, retries on "slow down" and "busy", no internet, cancelling.
// The fetch is a fake that answers from a script, so no test touches the real network.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createHttp, type FetchLike } from './http';
import { createRateLimiter, realClock } from './rateLimiter';

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(Date.UTC(2026, 11, 17, 12, 0, 0));
});
afterEach(() => vi.useRealTimers());

const json = (body: unknown, init: ResponseInit = {}) =>
  new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' }, ...init });
const status = (code: number, headers: Record<string, string> = {}) => new Response('{}', { status: code, headers });

/** A fake fetch that gives the scripted answers in order and records when each call was made. */
function scriptedFetch(...answers: (Response | Error)[]) {
  const calls: number[] = [];
  const fetch: FetchLike = async () => {
    calls.push(Date.now());
    const answer = answers.shift();
    if (!answer) throw new Error('No more scripted answers');
    if (answer instanceof Error) throw answer;
    return answer;
  };
  return { fetch, calls };
}

/** A fetch that never answers, but stops when its signal is cancelled, like a real one. */
const hangingFetch: FetchLike = (_url, init) =>
  new Promise((_resolve, reject) => init?.signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError'))));

function httpWith(fetch: FetchLike, isOnline = () => true) {
  return createHttp({ fetch, limiter: createRateLimiter(realClock), clock: realClock, isOnline });
}

const MB = 'https://musicbrainz.org/ws/2/release-group/?query=x&fmt=json';

describe('C2 http: answers', () => {
  it('returns the answer read as JSON', async () => {
    const { fetch } = scriptedFetch(json({ ok: 1 }));
    await expect(httpWith(fetch).requestJson({ url: MB, signal: new AbortController().signal })).resolves.toEqual({ ok: 1 });
  });

  it('says "failed" for an answer that is not JSON', async () => {
    const { fetch } = scriptedFetch(new Response('<html>oops</html>', { status: 200 }));
    await expect(httpWith(fetch).requestJson({ url: MB, signal: new AbortController().signal })).rejects.toMatchObject({ problem: 'failed' });
  });

  it.each([400, 404, 500])('says "failed" for status %i, without asking again', async (code) => {
    const { fetch, calls } = scriptedFetch(status(code), json({}));
    await expect(httpWith(fetch).requestJson({ url: MB, signal: new AbortController().signal })).rejects.toMatchObject({ problem: 'failed' });
    expect(calls).toHaveLength(1);
  });
});

describe('C2 http: no internet', () => {
  it('answers at once with "offline" and asks nothing', async () => {
    const { fetch, calls } = scriptedFetch(json({}));
    await expect(httpWith(fetch, () => false).requestJson({ url: MB, signal: new AbortController().signal })).rejects.toMatchObject({ problem: 'offline' });
    expect(calls).toHaveLength(0);
  });

  it('says "offline" when the connection drops during the question', async () => {
    let online = true;
    const fetch: FetchLike = async () => {
      online = false;
      throw new TypeError('Failed to fetch');
    };
    await expect(httpWith(fetch, () => online).requestJson({ url: MB, signal: new AbortController().signal })).rejects.toMatchObject({ problem: 'offline' });
  });

  it('says "failed" when the service cannot be reached but the internet is there', async () => {
    const { fetch } = scriptedFetch(new TypeError('Failed to fetch'));
    await expect(httpWith(fetch).requestJson({ url: MB, signal: new AbortController().signal })).rejects.toMatchObject({ problem: 'failed' });
  });
});

describe('C2 http: slow down and busy', () => {
  it('waits the seconds that Retry-After names, then asks again', async () => {
    const { fetch, calls } = scriptedFetch(status(429, { 'retry-after': '2' }), json({ ok: 1 }));
    const answer = httpWith(fetch).requestJson({ url: MB, signal: new AbortController().signal });
    await vi.advanceTimersByTimeAsync(1_999);
    expect(calls).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(1);
    await expect(answer).resolves.toEqual({ ok: 1 });
    expect(calls[1]! - calls[0]!).toBe(2_000); // two calls exist: checked just above
  });

  it('reads Retry-After written as a date', async () => {
    const later = new Date(Date.now() + 3_000).toUTCString();
    const { fetch, calls } = scriptedFetch(status(503, { 'retry-after': later }), json({ ok: 1 }));
    const answer = httpWith(fetch).requestJson({ url: MB, signal: new AbortController().signal });
    await vi.advanceTimersByTimeAsync(3_000);
    await expect(answer).resolves.toEqual({ ok: 1 });
    expect(calls[1]! - calls[0]!).toBe(3_000); // two calls exist: the answer above needed the second
  });

  it('waits longer each time without Retry-After (1, 2, 4 seconds), then says "busy" after 3 more tries', async () => {
    const { fetch, calls } = scriptedFetch(status(503), status(503), status(503), status(503), json({}));
    const answer = httpWith(fetch).requestJson({ url: MB, signal: new AbortController().signal });
    const caught = expect(answer).rejects.toMatchObject({ problem: 'busy' });
    await vi.advanceTimersByTimeAsync(20_000);
    await caught;
    expect(calls.map((at) => at - calls[0]!)).toEqual([0, 1_000, 3_000, 7_000]);
  });

  it('gives up at once when the service asks for a wait of over 30 seconds', async () => {
    const { fetch, calls } = scriptedFetch(status(429, { 'retry-after': '3600' }), json({}));
    await expect(httpWith(fetch).requestJson({ url: MB, signal: new AbortController().signal })).rejects.toMatchObject({ problem: 'busy' });
    expect(calls).toHaveLength(1);
  });

  it('treats a nonsense Retry-After as no wait given', async () => {
    const { fetch, calls } = scriptedFetch(status(429, { 'retry-after': 'soon' }), json({ ok: 1 }));
    const answer = httpWith(fetch).requestJson({ url: MB, signal: new AbortController().signal });
    await vi.advanceTimersByTimeAsync(1_000);
    await expect(answer).resolves.toEqual({ ok: 1 });
    expect(calls[1]! - calls[0]!).toBe(1_000); // two calls exist: the answer above needed the second
  });
});

describe('C2 http: time limit and cancelling', () => {
  it('gives up after 10 seconds with "timeout"', async () => {
    const answer = httpWith(hangingFetch).requestJson({ url: MB, signal: new AbortController().signal });
    const caught = expect(answer).rejects.toMatchObject({ problem: 'timeout' });
    await vi.advanceTimersByTimeAsync(10_000);
    await caught;
  });

  it('says "cancelled", not "timeout", when the owner stops the search', async () => {
    const controller = new AbortController();
    const answer = httpWith(hangingFetch).requestJson({ url: MB, signal: controller.signal });
    const caught = expect(answer).rejects.toMatchObject({ problem: 'cancelled' });
    await vi.advanceTimersByTimeAsync(500);
    controller.abort();
    await caught;
  });

  it('asks nothing more when cancelled while waiting to ask again', async () => {
    const controller = new AbortController();
    const { fetch, calls } = scriptedFetch(status(503, { 'retry-after': '5' }), json({ ok: 1 }));
    const answer = httpWith(fetch).requestJson({ url: MB, signal: controller.signal });
    const caught = expect(answer).rejects.toMatchObject({ problem: 'cancelled' });
    await vi.advanceTimersByTimeAsync(1_000);
    controller.abort();
    await vi.advanceTimersByTimeAsync(10_000);
    await caught;
    expect(calls).toHaveLength(1);
  });
});

describe('C2 http: politeness per service', () => {
  it.each([
    ['MusicBrainz', 'https://musicbrainz.org/ws/2/x', 1_000],
    ['Open Library', 'https://openlibrary.org/search.json?q=x', 1_000],
    ['AniList', 'https://graphql.anilist.co', 2_000],
  ])('asks %s one question at a time, with the gap between them', async (_name, url, gapMs) => {
    const { fetch, calls } = scriptedFetch(json({}), json({}));
    const http = httpWith(fetch);
    const both = Promise.all([0, 1].map(() => http.requestJson({ url, signal: new AbortController().signal })));
    await vi.advanceTimersByTimeAsync(5_000);
    await both;
    expect(calls[1]! - calls[0]!).toBe(gapMs); // two calls exist: both answers arrived
  });
});

describe('C5 http: downloading a picture', () => {
  const picture = (bytes: number, type = 'image/jpeg', headers: Record<string, string> = {}) =>
    new Response(new Uint8Array(bytes), { status: 200, headers: { 'content-type': type, ...headers } });
  const COVER = 'https://covers.openlibrary.org/b/id/1-L.jpg';

  it('returns the picture with its type', async () => {
    const { fetch } = scriptedFetch(picture(1_000));
    const blob = await httpWith(fetch).requestBlob({ url: COVER, signal: new AbortController().signal, maxBytes: 10_000_000 });
    expect(blob.size).toBe(1_000);
    expect(blob.type).toBe('image/jpeg');
  });

  it('refuses a picture whose size header says it is too big, before reading it', async () => {
    const { fetch } = scriptedFetch(picture(10, 'image/jpeg', { 'content-length': '20000000' }));
    await expect(httpWith(fetch).requestBlob({ url: COVER, signal: new AbortController().signal, maxBytes: 10_000_000 })).rejects.toMatchObject({ problem: 'too-big' });
  });

  it('refuses a picture that turns out too big without a size header', async () => {
    const { fetch } = scriptedFetch(picture(2_000));
    await expect(httpWith(fetch).requestBlob({ url: COVER, signal: new AbortController().signal, maxBytes: 1_000 })).rejects.toMatchObject({ problem: 'too-big' });
  });
});
