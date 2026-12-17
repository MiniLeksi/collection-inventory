// Contract tests (principles section 2, L): every picture service keeps the same promises, the fake included.
// A new service is added to SOURCES below and must pass the whole list.
import { describe, expect, it, vi } from 'vitest';
import { ITEM_TYPES, type ItemType } from '../domain/item';
import { aniListSampleAnswer, musicBrainzSampleAnswers, openLibrarySampleAnswer } from './coverSamples';
import { createAniListSource } from './aniList';
import { CoverSearchError, type CoverSource } from './coverTypes';
import { createFakeCoverSource, fakeCandidate } from './fakeCoverSource';
import type { JsonAsker } from './http';
import { createMusicBrainzSource } from './musicBrainz';
import { createOpenLibrarySource } from './openLibrary';
import { COVER_HOSTS } from './pictureAddress';

type Answering = 'normal' | 'odd' | 'cancelled';

/** An asker that gives a normal answer, an answer in the wrong shape, or "cancelled", for every question. */
function askerThat(answering: Answering, normal: (url: string) => unknown): JsonAsker {
  return {
    requestJson: vi.fn(async ({ url }: { url: string }) => {
      if (answering === 'cancelled') throw new CoverSearchError('cancelled');
      return answering === 'odd' ? { surprise: [1, null, 'x'] } : normal(url);
    }),
  };
}

const SOURCES: { name: string; type: ItemType; make: (answering: Answering) => { source: CoverSource; asker?: JsonAsker } }[] = [
  {
    name: 'Open Library',
    type: 'Book',
    make: (answering) => {
      const asker = askerThat(answering, () => openLibrarySampleAnswer);
      return { source: createOpenLibrarySource(asker), asker };
    },
  },
  {
    name: 'AniList',
    type: 'Manga',
    make: (answering) => {
      const asker = askerThat(answering, () => aniListSampleAnswer);
      return { source: createAniListSource(asker), asker };
    },
  },
  {
    name: 'MusicBrainz',
    type: 'CD',
    make: (answering) => {
      const asker = askerThat(answering, musicBrainzSampleAnswers);
      return { source: createMusicBrainzSource(asker), asker };
    },
  },
  {
    name: 'the fake',
    type: 'Book',
    make: (answering) => ({
      source: createFakeCoverSource({ name: 'Fake', types: ['Book'], answer: answering === 'cancelled' ? 'cancelled' : answering === 'odd' ? [] : [fakeCandidate('f1'), fakeCandidate('f2')] }),
    }),
  },
];

describe.each(SOURCES)('Picture service contract: $name', ({ type, make }) => {
  const query = { type, title: 'Velvet Raven', creator: 'Ada Quill' };

  it('says for every kind of item whether it has pictures, without asking anything', () => {
    const { source, asker } = make('normal');
    expect(ITEM_TYPES.map((each) => typeof source.supports(each))).toEqual(ITEM_TYPES.map(() => 'boolean'));
    expect(source.supports(type)).toBe(true);
    expect(source.supports('Figure')).toBe(false);
    if (asker) expect(asker.requestJson).not.toHaveBeenCalled(); // the fake has no network to ask
  });

  it('gives no matches for a kind it does not have, without asking anything', async () => {
    const { source, asker } = make('normal');
    await expect(source.search({ ...query, type: 'Figure' }, new AbortController().signal)).resolves.toEqual([]);
    if (asker) expect(asker.requestJson).not.toHaveBeenCalled(); // the fake has no network to ask
  });

  it('gives matches whose pictures are https on a known picture host, with a label, a credit and a unique id', async () => {
    const { source } = make('normal');
    const found = await source.search(query, new AbortController().signal);
    expect(found.length).toBeGreaterThan(0);
    for (const match of found) {
      for (const address of [match.pictureUrl, match.previewUrl]) {
        const url = new URL(address);
        expect(url.protocol).toBe('https:');
        expect(COVER_HOSTS).toContain(url.hostname);
      }
      expect(match.label.trim().length).toBeGreaterThan(0);
      expect(match.label.length).toBeLessThanOrEqual(200);
      expect(match.credit).toMatch(/^(Cover|Disc): /);
    }
    expect(new Set(found.map((match) => match.id)).size).toBe(found.length);
  });

  it('gives no matches, and does not crash, for an answer in the wrong shape', async () => {
    const { source } = make('odd');
    await expect(source.search(query, new AbortController().signal)).resolves.toEqual([]);
  });

  it('passes on "cancelled"', async () => {
    const { source } = make('cancelled');
    await expect(source.search(query, new AbortController().signal)).rejects.toMatchObject({ problem: 'cancelled' });
  });

  it('copes with a 200-letter name in Japanese letters', async () => {
    const { source } = make('normal');
    await expect(source.search({ ...query, title: '夜'.repeat(200) }, new AbortController().signal)).resolves.toBeInstanceOf(Array);
  });
});
