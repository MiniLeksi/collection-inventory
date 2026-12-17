// C1, C2 and C3: asking every service that has pictures for the item, keeping what worked, and letting
// the newest search win.
import { describe, expect, it } from 'vitest';
import type { CoverCandidate } from './coverTypes';
import { createFakeCoverSource, fakeCandidate } from './fakeCoverSource';
import { createLatestSearch, findCovers } from './findCovers';

const signal = () => new AbortController().signal;
const ids = (candidates: CoverCandidate[]) => candidates.map((candidate) => candidate.id);

describe('C1 findCovers: which services', () => {
  it('asks only the services that have pictures for the type, and keeps their order', async () => {
    const volumes = createFakeCoverSource({ name: 'Volumes', types: ['Manga', 'Book'], answer: [fakeCandidate('v1'), fakeCandidate('v2')] });
    const series = createFakeCoverSource({ name: 'Series', types: ['Manga'], answer: [fakeCandidate('s1')] });
    const discs = createFakeCoverSource({ name: 'Discs', types: ['CD'], answer: [fakeCandidate('d1')] });
    const result = await findCovers({ type: 'Manga', title: 'Night Tales' }, [volumes, series, discs], signal());
    expect(result).toEqual({ kind: 'ready', candidates: expect.any(Array), problems: [] });
    expect(result.kind === 'ready' && ids(result.candidates)).toEqual(['v1', 'v2', 's1']);
    expect(discs.questions).toEqual([]);
  });

  it('says a figure has no picture service, and asks nobody', async () => {
    const any = createFakeCoverSource({ name: 'Any', types: ['Book'], answer: [] });
    await expect(findCovers({ type: 'Figure', title: 'Raven Knight' }, [any], signal())).resolves.toEqual({ kind: 'unsupported' });
    expect(any.questions).toEqual([]);
  });

  it.each(['', '   '])('asks nobody when the name is empty ("%s")', async (title) => {
    const any = createFakeCoverSource({ name: 'Any', types: ['Book'], answer: [fakeCandidate('a')] });
    await expect(findCovers({ type: 'Book', title }, [any], signal())).resolves.toEqual({ kind: 'needs-title' });
    expect(any.questions).toEqual([]);
  });

  it('shows the same picture once when two services offer it', async () => {
    const one = createFakeCoverSource({ name: 'One', types: ['Book'], answer: [fakeCandidate('a', 'https://covers.openlibrary.org/b/id/1-L.jpg')] });
    const two = createFakeCoverSource({ name: 'Two', types: ['Book'], answer: [fakeCandidate('b', 'https://covers.openlibrary.org/b/id/1-L.jpg')] });
    const result = await findCovers({ type: 'Book', title: 'X' }, [one, two], signal());
    expect(result.kind === 'ready' && ids(result.candidates)).toEqual(['a']);
  });

  it('gives an empty list, not an error, when nothing is found', async () => {
    const none = createFakeCoverSource({ name: 'None', types: ['Book'], answer: [] });
    await expect(findCovers({ type: 'Book', title: 'X' }, [none], signal())).resolves.toEqual({ kind: 'ready', candidates: [], problems: [] });
  });
});

describe('C2 findCovers: when a service fails', () => {
  it('keeps the matches of the services that worked, with a note about the one that failed', async () => {
    const working = createFakeCoverSource({ name: 'Working', types: ['Manga'], answer: [fakeCandidate('w')] });
    const busy = createFakeCoverSource({ name: 'Busy', types: ['Manga'], answer: 'busy' });
    const result = await findCovers({ type: 'Manga', title: 'X' }, [busy, working], signal());
    expect(result).toEqual({ kind: 'ready', candidates: [expect.objectContaining({ id: 'w' })], problems: [{ source: 'Busy', problem: 'busy' }] });
  });

  it('is an error when every service failed, naming "offline" first because it says what to do', async () => {
    const busy = createFakeCoverSource({ name: 'Busy', types: ['Book'], answer: 'busy' });
    const offline = createFakeCoverSource({ name: 'Offline', types: ['Book'], answer: 'offline' });
    await expect(findCovers({ type: 'Book', title: 'X' }, [busy, offline], signal())).resolves.toEqual({ kind: 'error', problem: 'offline' });
  });

  it('turns an unexpected error into "failed" rather than crashing', async () => {
    const broken = createFakeCoverSource({ name: 'Broken', types: ['Book'], answer: new Error('surprise') });
    await expect(findCovers({ type: 'Book', title: 'X' }, [broken], signal())).resolves.toEqual({ kind: 'error', problem: 'failed' });
  });
});

describe('C3 the newest search wins', () => {
  it('cancels the older search and never shows its late answer', async () => {
    const source = createFakeCoverSource({ name: 'Slow', types: ['Book'], answer: [fakeCandidate('x')], held: true, ignoresCancel: true });
    const latest = createLatestSearch((query, abort) => findCovers(query, [source], abort));
    const older = latest.search({ type: 'Book', title: 'Old' });
    const newer = latest.search({ type: 'Book', title: 'New' });
    expect(source.questions.map((question) => question.signal.aborted)).toEqual([true, false]);
    source.release(1); // the newer answer arrives first
    source.release(0); // then the older one, late
    await expect(newer).resolves.toMatchObject({ kind: 'ready' });
    await expect(older).resolves.toEqual({ kind: 'superseded' });
  });

  it('keeps only the last of many quick searches', async () => {
    const source = createFakeCoverSource({ name: 'Fake', types: ['Book'], answer: [fakeCandidate('x')] });
    const latest = createLatestSearch((query, abort) => findCovers(query, [source], abort));
    const results = await Promise.all(['a', 'ab', 'abc', 'abcd'].map((title) => latest.search({ type: 'Book', title })));
    expect(results.map((result) => result.kind)).toEqual(['superseded', 'superseded', 'superseded', 'ready']);
  });

  it('stops the running search when the screen closes', async () => {
    const source = createFakeCoverSource({ name: 'Slow', types: ['Book'], answer: [fakeCandidate('x')], held: true });
    const latest = createLatestSearch((query, abort) => findCovers(query, [source], abort));
    const running = latest.search({ type: 'Book', title: 'A' });
    latest.stop();
    await expect(running).resolves.toEqual({ kind: 'superseded' });
    expect(source.questions[0]?.signal.aborted).toBe(true);
  });
});
