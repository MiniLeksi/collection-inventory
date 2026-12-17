// C1 and C4 for AniList: manga series covers. Sample answers have the real shape (checked live on
// 2026-12-17, decision 115) with made-up titles.
import { describe, expect, it, vi } from 'vitest';
import { aniListRequest, createAniListSource, readAniListAnswer } from './aniList';

const media = (id: number, title: Record<string, string | null>, file = `bx${id}-abc.jpg`) => ({
  id,
  title,
  coverImage: {
    extraLarge: `https://s4.anilist.co/file/anilistcdn/media/manga/cover/large/${file}`,
    large: `https://s4.anilist.co/file/anilistcdn/media/manga/cover/medium/${file}`,
  },
});
const answer = { data: { Page: { media: [media(1, { english: 'Night Tales', romaji: 'Yoru no Hanashi', native: '夜の話' }), media(2, { english: null, romaji: 'Kage', native: '影' })] } } };

describe('C1 AniList: the question', () => {
  it('asks by series name, for manga only', () => {
    const request = aniListRequest({ type: 'Manga', title: 'Night Tales', volume: 4 });
    expect(request.url).toBe('https://graphql.anilist.co');
    const body = JSON.parse(request.body) as { query: string; variables: { search: string } };
    expect(body.variables.search).toBe('Night Tales');
    expect(body.query).toContain('type: MANGA');
  });

  it('sends the name as a variable, never inside the query text', () => {
    const request = aniListRequest({ type: 'Manga', title: 'x") { evil }' });
    const body = JSON.parse(request.body) as { query: string; variables: { search: string } };
    expect(body.query).not.toContain('evil');
    expect(body.variables.search).toBe('x") { evil }');
  });

  it('cuts a 200-letter name to 100 letters and keeps Japanese letters', () => {
    const long = JSON.parse(aniListRequest({ type: 'Manga', title: '夜'.repeat(200) }).body) as { variables: { search: string } };
    expect([...long.variables.search]).toHaveLength(100);
  });
});

describe('C1 and C4 AniList: reading the answer', () => {
  it('makes one match per series, labelled with the English name, else the romaji, else the native one', () => {
    const found = readAniListAnswer(answer);
    expect(found.map((match) => match.label)).toEqual(['Night Tales', 'Kage']);
    expect(found[0]).toMatchObject({
      id: 'anilist:1',
      source: 'AniList',
      side: 'cover',
      pictureUrl: 'https://s4.anilist.co/file/anilistcdn/media/manga/cover/large/bx1-abc.jpg',
      previewUrl: 'https://s4.anilist.co/file/anilistcdn/media/manga/cover/medium/bx1-abc.jpg',
      credit: 'Cover: AniList',
    });
  });

  it('uses the big picture as the preview when there is no smaller one', () => {
    const [found] = readAniListAnswer({ data: { Page: { media: [{ id: 3, title: { romaji: 'A' }, coverImage: { extraLarge: 'https://s4.anilist.co/a.jpg' } }] } } });
    expect(found?.previewUrl).toBe('https://s4.anilist.co/a.jpg');
  });

  it('skips a picture on another host', () => {
    const odd = { data: { Page: { media: [{ id: 3, title: { romaji: 'A' }, coverImage: { extraLarge: 'https://example.com/a.jpg' } }] } } };
    expect(readAniListAnswer(odd)).toEqual([]);
  });

  it.each([null, {}, { data: null }, { data: { Page: { media: 'x' } } }, { errors: [{ message: 'Too Many Requests' }] }])('skips an answer in the wrong shape: %j', (odd) => {
    expect(readAniListAnswer(odd)).toEqual([]);
  });

  it('gives no matches for an empty answer', () => {
    expect(readAniListAnswer({ data: { Page: { media: [] } } })).toEqual([]);
  });
});

describe('C1 AniList: the source', () => {
  it('has pictures for manga only', () => {
    const source = createAniListSource({ requestJson: vi.fn() });
    expect(['Manga', 'Book', 'CD', 'Figure', 'Funko Pop'].map((type) => source.supports(type as never))).toEqual([true, false, false, false, false]);
  });

  it('asks once, as a POST with a JSON body', async () => {
    const requestJson = vi.fn(async () => answer);
    const found = await createAniListSource({ requestJson }).search({ type: 'Manga', title: 'Night Tales' }, new AbortController().signal);
    expect(found).toHaveLength(2);
    expect(requestJson).toHaveBeenCalledWith(expect.objectContaining({ url: 'https://graphql.anilist.co', method: 'POST' }));
  });
});
