// C5: keeping a chosen match. The download and the saving are fakes; the real saver is tested in data/photos.test.ts.
import { describe, expect, it, vi } from 'vitest';
import { CoverSearchError, type CoverCandidate } from './coverTypes';
import { downloadCover, MAX_PICTURE_BYTES } from './downloadCover';
import { fakeCandidate } from './fakeCoverSource';

const match: CoverCandidate = { ...fakeCandidate('ol', 'https://covers.openlibrary.org/b/id/7-L.jpg'), credit: 'Cover: Open Library' };
const signal = () => new AbortController().signal;

function depsWith(blob: Blob | Error, savePicture = vi.fn(async () => 'hash-1')) {
  const requestBlob = vi.fn(async () => {
    if (blob instanceof Error) throw blob;
    return blob;
  });
  return { http: { requestBlob }, savePicture };
}

describe('C5 downloadCover', () => {
  it('downloads the picture, saves it, and returns its hash with the credit', async () => {
    const deps = depsWith(new Blob([new Uint8Array(100)], { type: 'image/jpeg' }));
    await expect(downloadCover(match, deps, signal())).resolves.toEqual({ hash: 'hash-1', credit: 'Cover: Open Library' });
    expect(deps.http.requestBlob).toHaveBeenCalledWith(expect.objectContaining({ url: match.pictureUrl, maxBytes: MAX_PICTURE_BYTES }));
    expect(MAX_PICTURE_BYTES).toBe(10 * 1024 * 1024);
  });

  it('saves nothing when it was cancelled while the picture arrived (the form was closed)', async () => {
    const stopper = new AbortController();
    const savePicture = vi.fn(async () => 'hash-1');
    const requestBlob = vi.fn(async () => {
      stopper.abort(); // cancelled just as the answer arrives, from a download that ignores cancelling
      return new Blob([new Uint8Array(10)], { type: 'image/jpeg' });
    });
    await expect(downloadCover(match, { http: { requestBlob }, savePicture }, stopper.signal)).rejects.toMatchObject({ problem: 'cancelled' });
    expect(savePicture).not.toHaveBeenCalled();
  });

  it('refuses a match whose address is not a known picture service, without downloading', async () => {
    const deps = depsWith(new Blob([], { type: 'image/jpeg' }));
    const odd = { ...match, pictureUrl: 'https://example.com/x.jpg' };
    await expect(downloadCover(odd, deps, signal())).rejects.toMatchObject({ problem: 'not-a-picture' });
    expect(deps.http.requestBlob).not.toHaveBeenCalled();
  });

  // SVG is refused too: it is a picture that can carry a script.
  it.each(['text/html', 'application/json', '', 'image/svg+xml'])('refuses an answer of type "%s"', async (type) => {
    const deps = depsWith(new Blob(['<html></html>'], { type }));
    await expect(downloadCover(match, deps, signal())).rejects.toMatchObject({ problem: 'not-a-picture' });
    expect(deps.savePicture).not.toHaveBeenCalled();
  });

  it('refuses an empty picture', async () => {
    const deps = depsWith(new Blob([], { type: 'image/jpeg' }));
    await expect(downloadCover(match, deps, signal())).rejects.toMatchObject({ problem: 'not-a-picture' });
  });

  it.each(['too-big', 'offline', 'timeout', 'cancelled'] as const)('passes on "%s" from the download', async (problem) => {
    const deps = depsWith(new CoverSearchError(problem));
    await expect(downloadCover(match, deps, signal())).rejects.toMatchObject({ problem });
  });

  it('says "no room" in plain words when the device storage is full', async () => {
    const full = Object.assign(new Error('QuotaExceededError'), { name: 'QuotaExceededError' });
    const deps = depsWith(new Blob([new Uint8Array(10)], { type: 'image/png' }), vi.fn(async () => Promise.reject(full)));
    await expect(downloadCover(match, deps, signal())).rejects.toMatchObject({ problem: 'no-room' });
  });

  it('also sees a full device when the database wraps the error (Dexie keeps it as `inner`)', async () => {
    const wrapped = Object.assign(new Error('AbortError'), { name: 'AbortError', inner: { name: 'QuotaExceededError' } });
    const deps = depsWith(new Blob([new Uint8Array(10)], { type: 'image/png' }), vi.fn(async () => Promise.reject(wrapped)));
    await expect(downloadCover(match, deps, signal())).rejects.toMatchObject({ problem: 'no-room' });
  });

  it('says "the picture could not be read" when it is not a real image', async () => {
    const unreadable = Object.assign(new Error("This photo can't be read here."), { name: 'PhotoError' });
    const deps = depsWith(new Blob([new Uint8Array(10)], { type: 'image/jpeg' }), vi.fn(async () => Promise.reject(unreadable)));
    await expect(downloadCover(match, deps, signal())).rejects.toMatchObject({ problem: 'not-a-picture' });
  });
});
