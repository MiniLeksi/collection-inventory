// C1 and C4 for CDs: MusicBrainz finds the album, the Cover Art Archive has its pictures, sometimes of the disc too.
// Sample answers have the real shape (checked live on 2026-12-17, decision 115) with made-up names.
import { describe, expect, it, vi } from 'vitest';
import { CoverSearchError } from './coverTypes';
import { createMusicBrainzSource, musicBrainzSearchUrl, readCoverArtAnswer, readReleaseGroups } from './musicBrainz';

const GROUP_A = '17cb76c8-851a-3c15-ac6c-273d5131dfc7';
const GROUP_B = '0a1b2c3d-0000-4000-8000-000000000002';
const groups = {
  count: 2,
  'release-groups': [
    { id: GROUP_A, title: 'Velvet Hours', 'artist-credit': [{ name: 'The Ravens', artist: { name: 'The Ravens' } }] },
    { id: GROUP_B, title: 'Velvet Hours (Live)', 'artist-credit': [{ name: 'The Ravens' }] },
  ],
};
const picture = (id: number, types: string[], front: boolean) => ({
  approved: true,
  front,
  id,
  image: `http://coverartarchive.org/release/r1/${id}.jpg`,
  thumbnails: {
    '1200': `http://coverartarchive.org/release/r1/${id}-1200.jpg`,
    '250': `http://coverartarchive.org/release/r1/${id}-250.jpg`,
    '500': `http://coverartarchive.org/release/r1/${id}-500.jpg`,
  },
  types,
});
const coverArt = { release: 'https://musicbrainz.org/release/r1', images: [picture(11, ['Front'], true), picture(12, ['Back'], false), picture(13, ['Medium'], false)] };

describe('C1 MusicBrainz: the question', () => {
  it('asks for the album by name and artist, as JSON', () => {
    const url = new URL(musicBrainzSearchUrl({ type: 'CD', title: 'Velvet Hours', creator: 'The Ravens' }));
    expect(url.origin + url.pathname).toBe('https://musicbrainz.org/ws/2/release-group/');
    expect(url.searchParams.get('query')).toBe('releasegroup:"Velvet Hours" AND artist:"The Ravens"');
    expect(url.searchParams.get('fmt')).toBe('json');
  });

  it('asks by album name alone when there is no artist', () => {
    const url = new URL(musicBrainzSearchUrl({ type: 'CD', title: 'Velvet Hours' }));
    expect(url.searchParams.get('query')).toBe('releasegroup:"Velvet Hours"');
  });

  it('escapes quotes and backslashes, so a name cannot change the question', () => {
    const url = new URL(musicBrainzSearchUrl({ type: 'CD', title: 'Say "Hi" \\ Bye', creator: 'A"B' }));
    expect(url.searchParams.get('query')).toBe('releasegroup:"Say \\"Hi\\" \\\\ Bye" AND artist:"A\\"B"');
  });

  it('cuts a 200-letter album name to 100 letters', () => {
    const query = new URL(musicBrainzSearchUrl({ type: 'CD', title: 'ä'.repeat(200) })).searchParams.get('query') ?? '';
    expect(query).toBe(`releasegroup:"${'ä'.repeat(100)}"`);
  });
});

describe('C1 and C4 MusicBrainz: reading the answers', () => {
  it('reads the albums with their id, name and artist', () => {
    expect(readReleaseGroups(groups)).toEqual([
      { id: GROUP_A, title: 'Velvet Hours', artist: 'The Ravens' },
      { id: GROUP_B, title: 'Velvet Hours (Live)', artist: 'The Ravens' },
    ]);
  });

  it('skips an album whose id is not a MusicBrainz id, because the id goes into an address', () => {
    expect(readReleaseGroups({ 'release-groups': [{ id: '../../evil', title: 'X' }, { id: GROUP_A.toUpperCase(), title: 'Y' }] })).toEqual([]);
  });

  it('makes a cover match from the front picture and a disc match from the disc picture, over https', () => {
    const found = readCoverArtAnswer(coverArt, { id: GROUP_A, title: 'Velvet Hours', artist: 'The Ravens' });
    expect(found).toEqual([
      {
        id: 'coverartarchive:11',
        source: 'Cover Art Archive',
        side: 'cover',
        pictureUrl: 'https://coverartarchive.org/release/r1/11-1200.jpg',
        previewUrl: 'https://coverartarchive.org/release/r1/11-250.jpg',
        label: 'Velvet Hours · The Ravens',
        credit: 'Cover: Cover Art Archive',
      },
      expect.objectContaining({ id: 'coverartarchive:13', side: 'disc', label: 'Velvet Hours · The Ravens (disc)', credit: 'Disc: Cover Art Archive' }),
    ]);
  });

  it('uses the 500 picture, then the original, when a bigger one is missing', () => {
    const only500 = { images: [{ ...picture(21, ['Front'], true), thumbnails: { '500': 'http://coverartarchive.org/r/21-500.jpg' } }] };
    expect(readCoverArtAnswer(only500, { id: GROUP_A, title: 'T', artist: '' })[0]?.pictureUrl).toBe('https://coverartarchive.org/r/21-500.jpg');
    const original = { images: [{ ...picture(22, ['Front'], true), thumbnails: {} }] };
    expect(readCoverArtAnswer(original, { id: GROUP_A, title: 'T', artist: '' })[0]?.pictureUrl).toBe('https://coverartarchive.org/release/r1/22.jpg');
  });

  it('skips pictures that are not approved or on another host', () => {
    const odd = { images: [{ ...picture(31, ['Front'], true), approved: false }, { ...picture(32, ['Front'], true), image: 'https://example.com/x.jpg', thumbnails: {} }] };
    expect(readCoverArtAnswer(odd, { id: GROUP_A, title: 'T', artist: '' })).toEqual([]);
  });

  it.each([null, {}, { images: 'x' }, { images: [null, 4, { types: 'Front' }] }])('skips an answer in the wrong shape: %j', (odd) => {
    expect(readReleaseGroups(odd)).toEqual([]);
    expect(readCoverArtAnswer(odd, { id: GROUP_A, title: 'T', artist: '' })).toEqual([]);
  });
});

describe('C1 MusicBrainz: the source', () => {
  /** A fake asker: the search answers with `searchAnswer`, each album's pictures come from `pictures`. */
  function asker(searchAnswer: unknown, pictures: Record<string, unknown | Error>) {
    return vi.fn(async ({ url }: { url: string }) => {
      if (url.startsWith('https://musicbrainz.org/')) return searchAnswer;
      const answer = pictures[url.split('/').pop() ?? ''];
      if (answer instanceof Error) throw answer;
      return answer;
    });
  }

  it('has pictures for CDs only', () => {
    const source = createMusicBrainzSource({ requestJson: vi.fn() });
    expect(['CD', 'Book', 'Manga', 'Figure', 'Funko Pop'].map((type) => source.supports(type as never))).toEqual([true, false, false, false, false]);
  });

  it('asks the Cover Art Archive for each album found and skips one with no pictures', async () => {
    const requestJson = asker(groups, { [GROUP_A]: coverArt, [GROUP_B]: new CoverSearchError('failed') });
    const found = await createMusicBrainzSource({ requestJson }).search({ type: 'CD', title: 'Velvet Hours' }, new AbortController().signal);
    expect(found.map((match) => match.id)).toEqual(['coverartarchive:11', 'coverartarchive:13']);
    expect(requestJson.mock.calls.map(([request]) => request.url)).toEqual([
      expect.stringContaining('https://musicbrainz.org/ws/2/release-group/'),
      `https://coverartarchive.org/release-group/${GROUP_A}`,
      `https://coverartarchive.org/release-group/${GROUP_B}`,
    ]);
  });

  it('asks about the first 4 albums only, to stay polite', async () => {
    const many = { 'release-groups': Array.from({ length: 8 }, (_, index) => ({ id: `00000000-0000-4000-8000-00000000000${index}`, title: `T${index}` })) };
    const requestJson = asker(many, {});
    await createMusicBrainzSource({ requestJson }).search({ type: 'CD', title: 'T' }, new AbortController().signal);
    expect(requestJson).toHaveBeenCalledTimes(1 + 4);
  });

  it.each(['offline', 'cancelled'] as const)('stops at once when the pictures cannot be asked for: %s', async (problem) => {
    const requestJson = asker(groups, { [GROUP_A]: new CoverSearchError(problem), [GROUP_B]: coverArt });
    await expect(createMusicBrainzSource({ requestJson }).search({ type: 'CD', title: 'Velvet Hours' }, new AbortController().signal)).rejects.toMatchObject({ problem });
    expect(requestJson).toHaveBeenCalledTimes(2);
  });
});
