// C4 as promises (principles section 1, point 3): whatever a picture service answers, reading it never crashes,
// and every match points to an https picture on a known service. fast-check prints the seed and the shortest
// failing answer. Every fc.assert is awaited: in fast-check 5 it returns a promise (decision 114).
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { readAniListAnswer } from './aniList';
import type { CoverCandidate } from './coverTypes';
import { readCoverArtAnswer, readReleaseGroups } from './musicBrainz';
import { readOpenLibraryAnswer } from './openLibrary';
import { COVER_HOSTS } from './pictureAddress';

const RUNS = 1_000;
const GROUP = { id: '17cb76c8-851a-3c15-ac6c-273d5131dfc7', title: 'T', artist: 'A' };

/** Text that is sometimes an address on a known host, sometimes on another, sometimes nonsense. */
const addressLike = fc.oneof(
  fc.constantFrom(...COVER_HOSTS).map((host) => `https://${host}/x.jpg`),
  fc.constantFrom(...COVER_HOSTS).map((host) => `http://${host}/x.jpg`),
  fc.webUrl(),
  fc.string(),
);
/** Any value, with a good share of address-like text and numbers, the kinds the readers look for. */
const anyValue = fc.oneof(fc.jsonValue(), addressLike, fc.integer(), fc.constant(null));

const readers: [string, (answer: unknown) => CoverCandidate[], fc.Arbitrary<unknown>][] = [
  ['Open Library', readOpenLibraryAnswer, fc.record({ docs: fc.array(fc.record({ title: anyValue, author_name: anyValue, cover_i: fc.oneof(fc.integer(), anyValue) }, { requiredKeys: [] })) })],
  ['AniList', readAniListAnswer, fc.record({ data: fc.record({ Page: fc.record({ media: fc.array(fc.record({ id: fc.oneof(fc.integer(), anyValue), title: fc.dictionary(fc.constantFrom('english', 'romaji', 'native'), anyValue), coverImage: fc.dictionary(fc.constantFrom('extraLarge', 'large'), addressLike) }, { requiredKeys: [] })) }) }) })],
  ['the Cover Art Archive', (answer) => readCoverArtAnswer(answer, GROUP), fc.record({ images: fc.array(fc.record({ id: fc.oneof(fc.integer(), anyValue), approved: anyValue, front: fc.boolean(), types: fc.array(fc.constantFrom('Front', 'Back', 'Medium', 'Booklet', '')), image: addressLike, thumbnails: fc.dictionary(fc.constantFrom('1200', '500', '250', 'large', 'small'), addressLike) }, { requiredKeys: [] })) })],
];

function isSafeAddress(address: string): boolean {
  const url = new URL(address);
  return url.protocol === 'https:' && COVER_HOSTS.includes(url.hostname);
}

describe('C4 reading any answer', () => {
  it.each(readers)('%s: never crashes on any value at all', async (_name, read) => {
    await fc.assert(fc.property(fc.anything(), (answer) => void read(answer)), { numRuns: RUNS });
  });

  it.each(readers)('%s: answers shaped almost right give only safe pictures and short labels', async (_name, read, almostRight) => {
    await fc.assert(
      fc.property(almostRight, (answer) => {
        for (const match of read(answer)) {
          expect(isSafeAddress(match.pictureUrl) && isSafeAddress(match.previewUrl)).toBe(true);
          expect(match.label.length).toBeLessThanOrEqual(200);
        }
      }),
      { numRuns: RUNS },
    );
  });

  it('MusicBrainz albums: any answer gives only ids that are safe inside an address', async () => {
    await fc.assert(
      fc.property(fc.record({ 'release-groups': fc.array(fc.record({ id: fc.oneof(fc.uuid(), anyValue), title: anyValue }, { requiredKeys: [] })) }), (answer) => {
        for (const group of readReleaseGroups(answer)) expect(group.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
      }),
      { numRuns: RUNS },
    );
  });
});
