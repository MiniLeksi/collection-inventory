// Sample answers of the three picture services, for tests: the real shape (checked live on 2026-12-17,
// decision 115) with made-up titles, so no service's data is copied into this public repo.

export const openLibrarySampleAnswer = {
  numFound: 2,
  docs: [
    { key: '/works/OL1W', title: 'Velvet Raven', author_name: ['Ada Quill'], cover_i: 6460287 },
    { key: '/works/OL2W', title: 'Velvet Raven, Part Two', author_name: ['Ada Quill'], cover_i: 6460288 },
  ],
};

export const aniListSampleAnswer = {
  data: {
    Page: {
      media: [
        {
          id: 30002,
          title: { english: 'Velvet Raven', romaji: 'Kuro no Karasu', native: '黒の烏' },
          coverImage: {
            extraLarge: 'https://s4.anilist.co/file/anilistcdn/media/manga/cover/large/bx30002-abc.jpg',
            large: 'https://s4.anilist.co/file/anilistcdn/media/manga/cover/medium/bx30002-abc.jpg',
          },
        },
      ],
    },
  },
};

const SAMPLE_GROUP_ID = '17cb76c8-851a-3c15-ac6c-273d5131dfc7';

const musicBrainzSampleGroups = {
  count: 1,
  'release-groups': [{ id: SAMPLE_GROUP_ID, title: 'Velvet Raven', 'artist-credit': [{ name: 'The Quills' }] }],
};

const coverArtSampleAnswer = {
  release: 'https://musicbrainz.org/release/b1600af1-e780-4a7c-bb89-03a642d912ec',
  images: [
    {
      approved: true,
      front: true,
      id: 21846775397,
      types: ['Front'],
      image: 'http://coverartarchive.org/release/b1600af1/21846775397.jpg',
      thumbnails: {
        '1200': 'http://coverartarchive.org/release/b1600af1/21846775397-1200.jpg',
        '250': 'http://coverartarchive.org/release/b1600af1/21846775397-250.jpg',
      },
    },
  ],
};

/** The MusicBrainz search answer for a search address, the Cover Art Archive answer for a picture address. */
export function musicBrainzSampleAnswers(url: string): unknown {
  return url.startsWith('https://musicbrainz.org/') ? musicBrainzSampleGroups : coverArtSampleAnswer;
}
