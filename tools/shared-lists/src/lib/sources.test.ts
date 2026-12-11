import { describe, expect, it } from 'vitest';
import {
  anilistEntry,
  anilistToMal,
  fetchAccount,
  fetchAniList,
  fetchKitsu,
  fetchMal,
  kitsuDetails,
  kitsuUser,
  malEntry,
  malYear,
  SourceError,
  type Fetch,
  type Net,
} from './sources';
import type { Info } from './types';

const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });

/** A net whose every request goes to `answer`, with what was asked kept. */
function fakeNet(answer: (url: string, init?: RequestInit) => Response | Promise<Response>, native = true) {
  const asked: string[] = [];
  const fetch: Fetch = async (url, init) => {
    asked.push(decodeURIComponent(url));
    return answer(url, init);
  };
  const net: Net = { page: fetch, native: native ? fetch : null, wait: async () => {} };
  return { net, asked };
}

const malRow = (id: number, over: Record<string, unknown> = {}) => ({
  status: 2,
  score: 8,
  num_watched_episodes: 12,
  anime_title: `Title ${id}`,
  anime_title_eng: `English ${id}`,
  anime_num_episodes: 12,
  anime_id: id,
  anime_media_type_string: 'TV',
  anime_start_date_string: '04-07-18',
  ...over,
});

describe('malYear', () => {
  const now = new Date(2026, 0, 1);
  it('reads the century from two digits', () => {
    expect(malYear('10-20-99', now)).toBe(1999);
    expect(malYear('04-07-18', now)).toBe(2018);
    expect(malYear('00-00-04', now)).toBe(2004);
    expect(malYear('01-01-28', now)).toBe(2028);
    expect(malYear('01-01-63', now)).toBe(1963);
  });
  it('is null when there’s no date', () => {
    expect(malYear(null)).toBeNull();
    expect(malYear('00-00-00')).toBeNull();
    expect(malYear('soon')).toBeNull();
  });
});

describe('malEntry', () => {
  it('reads a row, with 0 as not scored', () => {
    expect(malEntry(malRow(21, { score: 0, status: 6 }), 'anime')).toMatchObject({
      site: 'mal',
      siteId: '21',
      malId: 21,
      title: 'Title 21',
      english: 'English 21',
      format: 'TV',
      year: 2018,
      status: 'planned',
      score: null,
      progress: 12,
      total: 12,
    });
  });
  it('takes a title that comes as a number (“86”)', () => {
    expect(malEntry(malRow(41457, { anime_title: 86, anime_title_eng: '86 Eighty-Six' }), 'anime')?.title).toBe('86');
  });
  it('leaves out an English title that only repeats the title', () => {
    expect(malEntry(malRow(1, { anime_title: 'One Piece', anime_title_eng: 'One Piece' }), 'anime')?.english).toBe('');
  });
  it('reads manga’s own fields', () => {
    const row = {
      status: 1,
      score: 9,
      num_read_chapters: 74,
      manga_title: 'Kingdom',
      manga_english: '',
      manga_num_chapters: 0,
      manga_id: 16765,
      manga_media_type_string: 'Light Novel',
      manga_start_date_string: '01-26-06',
    };
    expect(malEntry(row, 'manga')).toMatchObject({ kind: 'manga', status: 'current', score: 9, progress: 74, total: null, format: 'Novel', year: 2006 });
  });
  it('reads what the title is: genres, demographic, age rating and the site’s score', () => {
    const row = malRow(1, {
      genres: [
        { id: 1, name: 'Action' },
        { id: 24, name: 'Sci-Fi' },
      ],
      demographics: [{ id: 27, name: 'Shounen' }],
      anime_mpaa_rating_string: 'R',
      anime_score_val: 8.75,
    });
    expect(malEntry(row, 'anime')?.info).toEqual({
      genres: ['Action', 'Sci-Fi'],
      themes: [],
      demo: ['Shounen'],
      studios: [],
      magazine: '',
      rating: 'R',
      siteScore: 8.75,
    });
    expect(malEntry(malRow(2, { genres: null, anime_score_val: 0 }), 'anime')?.info).toMatchObject({ genres: [], siteScore: null });
  });
  it('skips a row it can’t place', () => {
    expect(malEntry(malRow(1, { status: 5 }), 'anime')).toBeNull();
    expect(malEntry({ status: 2 }, 'anime')).toBeNull();
  });
});

describe('fetchMal', () => {
  it('asks for 300 at a time until a short page', async () => {
    const { net, asked } = fakeNet((url) => {
      const offset = Number(new URL(url).searchParams.get('offset'));
      return json(Array.from({ length: offset === 600 ? 5 : 300 }, (_, i) => malRow(offset + i + 1)));
    });
    const said: string[] = [];
    const got = await fetchMal('MadeUpMal', 'anime', net, (s) => said.push(s));
    expect(got).toHaveLength(605);
    expect(asked).toEqual([0, 300, 600].map((o) => `https://myanimelist.net/animelist/MadeUpMal/load.json?offset=${o}&status=7`));
    expect(said.at(-1)).toBe('605 anime');
  });
  it('stops at a list that is a whole number of pages', async () => {
    const { net, asked } = fakeNet((url) => json(new URL(url).searchParams.get('offset') === '0' ? Array.from({ length: 300 }, (_, i) => malRow(i + 1)) : []));
    expect(await fetchMal('MadeUpMal', 'anime', net)).toHaveLength(300);
    expect(asked).toHaveLength(2);
  });
  it('says a name or a private list is the trouble on a 400', async () => {
    const { net } = fakeNet(() => json({ errors: [{ message: 'invalid request' }] }, 400));
    await expect(fetchMal('Nobody', 'manga', net)).rejects.toThrow(/no public manga list for “Nobody”/);
  });
  it('says to wait when refused', async () => {
    const { net } = fakeNet(() => new Response('<html>busy</html>', { status: 405 }));
    await expect(fetchMal('MadeUpMal', 'anime', net)).rejects.toThrow(/HTTP 405/);
  });
  it('in a browser, says the desktop app reads MyAnimeList', async () => {
    const { net } = fakeNet(() => {
      throw new TypeError('Failed to fetch');
    }, false);
    await expect(fetchMal('MadeUpMal', 'anime', net)).rejects.toThrow(/desktop app/);
    await expect(fetchMal('MadeUpMal', 'anime', net)).rejects.toBeInstanceOf(SourceError);
  });
  it('in the desktop app, says the site couldn’t be reached', async () => {
    const { net } = fakeNet(() => {
      throw new Error('dns error');
    });
    await expect(fetchMal('MadeUpMal', 'anime', net)).rejects.toThrow(/couldn’t be reached \(dns error\)/);
  });
});

const kitsuPage = (next?: string) => ({
  data: [
    {
      id: '1',
      type: 'libraryEntries',
      attributes: { status: 'completed', ratingTwenty: 17, progress: 25 },
      relationships: { anime: { data: { type: 'anime', id: '7442' } } },
    },
    {
      id: '2',
      type: 'libraryEntries',
      attributes: { status: 'on_hold', ratingTwenty: null, progress: 3 },
      relationships: { anime: { data: { type: 'anime', id: '99' } } },
    },
    {
      id: '3',
      type: 'libraryEntries',
      attributes: { status: 'completed', ratingTwenty: 10, progress: 1 },
      relationships: { anime: { data: { type: 'anime', id: 'gone' } } },
    },
  ],
  included: [
    {
      id: '7442',
      type: 'anime',
      attributes: {
        canonicalTitle: 'Attack on Titan',
        titles: { en: 'Attack on Titan', en_jp: 'Shingeki no Kyojin', ja_jp: '進撃の巨人', ru_ru: 'Атака титанов' },
        abbreviatedTitles: ['AoT'],
        subtype: 'TV',
        startDate: '2013-04-07',
        slug: 'attack-on-titan',
        episodeCount: 25,
        ageRating: 'R',
        averageRating: '84.92',
      },
      relationships: {
        mappings: {
          data: [
            { type: 'mappings', id: 'a' },
            { type: 'mappings', id: 'b' },
          ],
        },
        categories: { data: ['c1', 'c2', 'c3', 'c4', 'c5', 'c6'].map((id) => ({ type: 'categories', id })) },
        animeProductions: {
          data: [
            { type: 'animeProductions', id: 'p1' },
            { type: 'animeProductions', id: 'p2' },
          ],
        },
      },
    },
    { id: 'c1', type: 'categories', attributes: { title: 'Action' } },
    { id: 'c2', type: 'categories', attributes: { title: 'Science Fiction' } },
    { id: 'c3', type: 'categories', attributes: { title: 'Shounen' } },
    { id: 'c4', type: 'categories', attributes: { title: 'Military' } },
    { id: 'c5', type: 'categories', attributes: { title: 'Earth' } },
    { id: 'c6', type: 'categories', attributes: { title: 'Thriller' } },
    { id: 'p1', type: 'animeProductions', attributes: { role: 'studio' }, relationships: { producer: { data: { type: 'producers', id: 'w' } } } },
    { id: 'p2', type: 'animeProductions', attributes: { role: 'licensor' }, relationships: { producer: { data: { type: 'producers', id: 'f' } } } },
    { id: 'w', type: 'producers', attributes: { name: 'Wit Studio' } },
    { id: 'f', type: 'producers', attributes: { name: 'Funimation' } },
    { id: 'a', type: 'mappings', attributes: { externalSite: 'myanimelist/anime', externalId: '16498' } },
    { id: 'b', type: 'mappings', attributes: { externalSite: 'anilist/anime', externalId: '16498' } },
    {
      id: '99',
      type: 'anime',
      attributes: {
        canonicalTitle: 'Only on Kitsu',
        titles: {},
        abbreviatedTitles: null,
        subtype: 'ONA',
        startDate: null,
        slug: 'only-on-kitsu',
        episodeCount: null,
      },
      relationships: { mappings: { data: [{ type: 'mappings', id: 'c' }] } },
    },
    { id: 'c', type: 'mappings', attributes: { externalSite: 'anilist/anime', externalId: '555' } },
  ],
  links: next ? { next } : {},
});

describe('fetchKitsu', () => {
  it('reads entries with their titles and what they are on other sites', async () => {
    const { net, asked } = fakeNet(() => json(kitsuPage()));
    const got = await fetchKitsu('990000002', 'anime', net);
    expect(asked[0]).toContain('filter[userId]=990000002');
    expect(asked[0]).toContain('include=anime,anime.mappings,anime.categories,anime.animeProductions.producer');
    // Kitsu's categories sorted into genres (by MyAnimeList's names), demographics and themes; headings left out.
    expect(got[0].info).toEqual({
      genres: ['Action', 'Sci-Fi', 'Suspense'],
      themes: ['Military'],
      demo: ['Shounen'],
      studios: ['Wit Studio'],
      magazine: '',
      rating: 'R',
      siteScore: 8.5,
    });
    expect(got[1].info).toMatchObject({ genres: [], themes: [], studios: [], siteScore: null });
    // The third entry's title wasn't sent: left out.
    expect(got).toHaveLength(2);
    expect(got[0]).toMatchObject({
      site: 'kitsu',
      siteId: '7442',
      malId: 16498,
      anilistId: 16498,
      title: 'Shingeki no Kyojin',
      english: 'Attack on Titan',
      format: 'TV',
      year: 2013,
      status: 'completed',
      score: 8.5,
      progress: 25,
      total: 25,
      slug: 'attack-on-titan',
    });
    expect(got[0].alt).toEqual(['進撃の巨人', 'AoT']);
    expect(got[1]).toMatchObject({ title: 'Only on Kitsu', english: '', malId: null, anilistId: 555, score: null, year: null, status: 'on_hold' });
  });
  it('follows Kitsu’s next page, and no other site’s', async () => {
    const pages = [kitsuPage('https://kitsu.app/api/edge/library-entries?page[offset]=500'), kitsuPage('https://elsewhere.example/next')];
    const { net, asked } = fakeNet(() => json(pages.shift()));
    expect(await fetchKitsu('990000002', 'anime', net)).toHaveLength(4);
    expect(asked).toHaveLength(2);
  });
  it('says what Kitsu said when refused', async () => {
    const { net } = fakeNet(() => json({ errors: [{ title: 'Bad', detail: 'filter is not allowed' }] }, 400));
    await expect(fetchKitsu('990000002', 'anime', net)).rejects.toThrow(/HTTP 400: filter is not allowed/);
  });
});

describe('kitsuUser', () => {
  it('looks by the address’s name, then by the shown name', async () => {
    const { net, asked } = fakeNet((url) =>
      json({ data: decodeURIComponent(url).includes('filter[name]') ? [{ id: '36947', type: 'users', attributes: { name: 'Kanashii Wolf' } }] : [] }),
    );
    expect(await kitsuUser('Kanashii Wolf', net)).toEqual({ id: '36947', display: 'Kanashii Wolf' });
    expect(asked).toHaveLength(2);
  });
  it('finds a profile with no name of its own by the number in its address', async () => {
    const { net, asked } = fakeNet((url) =>
      json({
        data: decodeURIComponent(url).includes('filter[id]=990000001')
          ? [{ id: '990000001', type: 'users', attributes: { name: 'Made-up Reader', slug: null } }]
          : [],
      }),
    );
    expect(await kitsuUser('990000001', net)).toEqual({ id: '990000001', display: 'Made-up Reader' });
    expect(asked.map((u) => /filter\[(\w+)\]/.exec(u)![1])).toEqual(['slug', 'id']);
  });
  it('says when there’s no such user', async () => {
    const { net } = fakeNet(() => json({ data: [] }));
    await expect(kitsuUser('nobody', net)).rejects.toThrow(/no user called “nobody”/);
  });
});

describe('kitsuDetails', () => {
  it('asks which Kitsu title each id is, then what those are, 20 at a time', async () => {
    const { net, asked } = fakeNet((url) => {
      const u = decodeURIComponent(url);
      if (u.includes('/mappings?')) {
        const ids = /filter\[externalId\]=([\d,]+)/.exec(u)![1].split(',');
        // As Kitsu does: which title a mapping is for is only said when the title is asked for with it.
        const item = (id: string) => (u.includes('include=item') ? { data: { type: 'anime', id: `k${id}` } } : { links: {} });
        // Kitsu doesn't have the odd ones.
        return json({
          data: ids
            .filter((id) => Number(id) % 2 === 0)
            .map((id) => ({ id: `map${id}`, type: 'mappings', attributes: { externalId: id }, relationships: { item: item(id) } })),
        });
      }
      const ids = /filter\[id\]=([\w,]+)/.exec(u)![1].split(',');
      return json({
        data: ids.map((id) => ({
          id,
          type: 'anime',
          attributes: { ageRating: 'PG', averageRating: '70.4' },
          relationships: { categories: { data: [{ type: 'categories', id: 'c' }] } },
        })),
        included: [{ id: 'c', type: 'categories', attributes: { title: 'Isekai' } }],
      });
    });
    const found = new Map<number, Info | null>();
    await kitsuDetails(
      'myanimelist',
      Array.from({ length: 25 }, (_, i) => i + 1),
      'anime',
      net,
      (batch) => batch.forEach((v, k) => found.set(k, v)),
    );
    expect(found.size).toBe(25);
    expect(found.get(1)).toBeNull();
    expect(found.get(2)).toMatchObject({ themes: ['Isekai'], rating: 'PG', siteScore: 7 });
    // Two batches, each a lookup and a read.
    expect(asked.filter((u) => u.includes('/mappings?'))).toHaveLength(2);
    expect(asked.filter((u) => u.includes('/anime?'))).toHaveLength(2);
    expect(asked[0]).toContain('filter[externalSite]=myanimelist/anime');
  });
  it('asks by AniList ids too, and reads nothing when Kitsu knows none of them', async () => {
    const { net, asked } = fakeNet(() => json({ data: [] }));
    const found = new Map<number, Info | null>();
    await kitsuDetails('anilist', [5, 6], 'manga', net, (batch) => batch.forEach((v, k) => found.set(k, v)));
    expect([...found]).toEqual([
      [5, null],
      [6, null],
    ]);
    expect(asked).toHaveLength(1);
    expect(asked[0]).toContain('filter[externalSite]=anilist/manga');
  });
});

const anilistRow = (id: number, over: Record<string, unknown> = {}, media: Record<string, unknown> = {}) => ({
  status: 'COMPLETED',
  score: 8.5,
  progress: 24,
  media: {
    id,
    idMal: id + 1000,
    title: { romaji: 'Akame ga Kill!', english: 'Akame ga Kill!', native: 'アカメが斬る！' },
    synonyms: ['Akame ga Kiru!'],
    format: 'TV',
    countryOfOrigin: 'JP',
    startDate: { year: 2014 },
    episodes: 24,
    chapters: null,
    genres: ['Action', 'Psychological', 'Thriller', 'Mahou Shoujo'],
    tags: [
      { name: 'Assassins', category: 'Theme-Other-Organisations' },
      { name: 'Shounen', category: 'Demographic' },
    ],
    averageScore: 74,
    ...media,
  },
  ...over,
});
const anilistLists = (lists: unknown[], hasNextChunk = false) => json({ data: { MediaListCollection: { hasNextChunk, user: { name: 'MadeUpAni' }, lists } } });

describe('anilistEntry', () => {
  it('reads an entry, with AniList’s genres by the other sites’ names', () => {
    expect(anilistEntry(anilistRow(20613), 'anime')).toEqual({
      kind: 'anime',
      site: 'anilist',
      siteId: '20613',
      malId: 21613,
      anilistId: 20613,
      title: 'Akame ga Kill!',
      english: '',
      alt: ['アカメが斬る！', 'Akame ga Kiru!'],
      format: 'TV',
      year: 2014,
      status: 'completed',
      score: 8.5,
      progress: 24,
      total: 24,
      info: {
        genres: ['Action', 'Suspense'],
        themes: ['Psychological', 'Magical Girl'],
        demo: ['Shounen'],
        studios: [],
        magazine: '',
        rating: '',
        siteScore: 7.4,
      },
    });
  });
  it('reads its statuses, an unscored 0, and a Korean comic as a manhwa', () => {
    expect(anilistEntry(anilistRow(1, { status: 'PAUSED', score: 0 }), 'anime')).toMatchObject({ status: 'on_hold', score: null });
    expect(anilistEntry(anilistRow(1, { status: 'REPEATING' }), 'anime')?.status).toBe('current');
    expect(anilistEntry(anilistRow(1, {}, { format: 'MANGA', countryOfOrigin: 'KR', idMal: null }), 'manga')).toMatchObject({ format: 'Manhwa', malId: null });
    expect(anilistEntry(anilistRow(1, {}, { format: 'TV_SHORT' }), 'anime')?.format).toBe('TV');
    expect(anilistEntry(anilistRow(1, { status: 'WISHED' }), 'anime')).toBeNull();
  });
});

describe('fetchAniList', () => {
  it('reads every status list once, leaving custom lists’ repeats', async () => {
    const bodies: string[] = [];
    const { net } = fakeNet((_url, init) => {
      bodies.push(String(init?.body));
      return anilistLists([
        { isCustomList: false, entries: [anilistRow(1), anilistRow(2)] },
        { isCustomList: true, entries: [anilistRow(1), anilistRow(3)] },
        { isCustomList: false, entries: [anilistRow(4, { status: 'DROPPED' })] },
      ]);
    });
    const got = await fetchAniList('madeupani', 'anime', net);
    expect(got.display).toBe('MadeUpAni');
    expect(got.entries.map((e) => e.siteId)).toEqual(['1', '2', '4']);
    expect(JSON.parse(bodies[0]).variables).toEqual({ name: 'madeupani', type: 'ANIME', chunk: 1 });
  });
  it('asks for the next 500 while there are more', async () => {
    let chunk = 0;
    const { net, asked } = fakeNet(() => anilistLists([{ isCustomList: false, entries: [anilistRow(++chunk)] }], chunk < 3));
    expect((await fetchAniList('x1', 'manga', net)).entries).toHaveLength(3);
    expect(asked).toHaveLength(3);
  });
  it('says when there’s no such user, a private one, or too many requests', async () => {
    const answer = (status: number, message: string) => fakeNet(() => json({ errors: [{ message, status }], data: { MediaListCollection: null } }, status)).net;
    await expect(fetchAniList('nobody', 'anime', answer(404, 'User not found'))).rejects.toThrow(/no user called “nobody”/);
    await expect(fetchAniList('shy', 'anime', answer(400, 'Private User'))).rejects.toThrow(/private/);
    await expect(fetchAniList('busy', 'anime', answer(429, 'Too Many Requests.'))).rejects.toThrow(/limiting requests/);
    await expect(fetchAniList('odd', 'anime', answer(500, 'Internal'))).rejects.toThrow(/HTTP 500: Internal/);
  });
});

describe('anilistToMal', () => {
  it('asks 50 ids at a time and keeps the ones with a MyAnimeList id', async () => {
    const bodies: string[] = [];
    const { net } = fakeNet((_url, init) => {
      bodies.push(String(init?.body));
      const ids = /id_in:\[([\d,]+)\]/.exec(String(init?.body))![1].split(',').map(Number);
      return json({ data: { Page: { media: ids.map((id) => ({ id, idMal: id % 2 ? id + 1000 : null })) } } });
    });
    const got = await anilistToMal(
      Array.from({ length: 60 }, (_, i) => i + 1),
      'manga',
      net,
    );
    expect(bodies).toHaveLength(2);
    expect(bodies[0]).toContain('type:MANGA');
    expect(got.size).toBe(30);
    expect(got.get(1)).toBe(1001);
    expect(got.has(2)).toBe(false);
  });
});

describe('fetchAccount', () => {
  it('reads a MyAnimeList account’s anime then manga', async () => {
    const { net, asked } = fakeNet((url) => json(url.includes('/animelist/') ? [malRow(1), malRow(2)] : []));
    const got = await fetchAccount({ site: 'mal', name: 'MadeUpMal' }, net);
    expect(got.entries.map((e) => e.siteId)).toEqual(['1', '2']);
    expect(asked.map((u) => u.split('/')[3])).toEqual(['animelist', 'mangalist']);
  });

  it('reads an AniList account’s anime then manga', async () => {
    const { net } = fakeNet((_url, init) =>
      anilistLists(
        String(init?.body).includes('"ANIME"')
          ? [{ isCustomList: false, entries: [anilistRow(1)] }]
          : [{ isCustomList: false, entries: [anilistRow(2, {}, { format: 'NOVEL' })] }],
      ),
    );
    const got = await fetchAccount({ site: 'anilist', name: 'madeupani' }, net);
    expect(got.display).toBe('MadeUpAni');
    expect(got.entries.map((e) => [e.kind, e.format])).toEqual([
      ['anime', 'TV'],
      ['manga', 'Novel'],
    ]);
  });

  const kitsuAnswers = (anilist: () => Response) => (url: string) => {
    if (url.includes('graphql.anilist.co')) return anilist();
    if (url.includes('/users?')) return json({ data: [{ id: '990000002', type: 'users', attributes: { name: 'MadeUpKit' } }] });
    return json(decodeURIComponent(url).includes('filter[kind]=anime') ? kitsuPage() : { data: [], links: {} });
  };

  it('fills in a Kitsu title’s MyAnimeList id from AniList', async () => {
    const { net } = fakeNet(kitsuAnswers(() => json({ data: { Page: { media: [{ id: 555, idMal: 4321 }] } } })));
    const got = await fetchAccount({ site: 'kitsu', name: 'madeupkit' }, net);
    expect(got.display).toBe('MadeUpKit');
    expect(got.note).toBe('');
    expect(got.entries.find((e) => e.siteId === '99')).toMatchObject({ malId: 4321, via: 'anilist' });
    expect(got.entries.find((e) => e.siteId === '7442')?.via).toBeUndefined();
  });
  it('still gives the list when AniList can’t be asked, with a note', async () => {
    const { net } = fakeNet(kitsuAnswers(() => new Response('down', { status: 503 })));
    const got = await fetchAccount({ site: 'kitsu', name: 'madeupkit' }, net);
    expect(got.entries).toHaveLength(2);
    expect(got.entries.find((e) => e.siteId === '99')?.malId).toBeNull();
    expect(got.note).toMatch(/AniList couldn’t be asked/);
  });
});
