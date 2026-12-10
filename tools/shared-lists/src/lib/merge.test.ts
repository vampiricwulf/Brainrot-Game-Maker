import { describe, expect, it } from 'vitest';
import { buildRows, detailKey, wantDetails } from './merge';
import { accountKey, emptyInfo, type AccountData, type Entry, type Info, type Site } from './types';

let next = 1;
function entry(site: Site, over: Partial<Omit<Entry, 'info'>> & { info?: Partial<Info> } = {}): Entry {
  const id = String(over.siteId ?? next++);
  return {
    kind: 'anime',
    site,
    siteId: id,
    malId: site === 'mal' ? Number(id) : null,
    anilistId: site === 'anilist' ? Number(id) : null,
    title: `Title ${id}`,
    english: '',
    alt: [],
    format: 'TV',
    year: 2010,
    status: 'completed',
    score: 7,
    progress: 12,
    total: 12,
    ...over,
    info: { ...emptyInfo(), ...over.info },
  };
}
const list = (site: Site, name: string, entries: Entry[]): AccountData => ({
  account: { site, name },
  display: name,
  fetchedAt: 1,
  entries,
  error: '',
  note: '',
});
const key = (site: Site, name: string) => accountKey({ site, name });

describe('buildRows: by id', () => {
  it('puts a Kitsu entry and a MyAnimeList entry in one row by Kitsu’s MyAnimeList id, whatever they’re called', () => {
    const { rows, matches } = buildRows([
      list('mal', 'A', [entry('mal', { siteId: '16498', title: 'Shingeki no Kyojin', english: 'Attack on Titan', score: 9 })]),
      list('kitsu', 'B', [entry('kitsu', { siteId: '7442', malId: 16498, title: 'Attack on Titan', slug: 'attack-on-titan', score: 8.5 })]),
    ]);
    expect(rows).toHaveLength(1);
    expect(matches).toEqual([]);
    expect(rows[0]).toMatchObject({
      key: 'anime:m16498',
      title: 'Shingeki no Kyojin',
      english: 'Attack on Titan',
      malId: 16498,
      kitsu: { siteId: '7442', slug: 'attack-on-titan' },
      match: null,
    });
    expect(rows[0].cells[key('mal', 'A')].score).toBe(9);
    expect(rows[0].cells[key('kitsu', 'B')].score).toBe(8.5);
    expect(rows[0].hay).toContain('attack on titan');
    expect(rows[0].hay).toContain('shingeki no kyojin');
  });

  it('takes an English name from another site’s entry, unless it only repeats the title', () => {
    const fma = (title: string, english: string) => [
      list('mal', 'A', [entry('mal', { siteId: '5114', title })]),
      list('kitsu', 'B', [entry('kitsu', { siteId: '3936', malId: 5114, title: 'Hagane no Renkinjutsushi', english })]),
    ];
    expect(buildRows(fma('Fullmetal Alchemist: Brotherhood', 'Fullmetal Alchemist: Brotherhood')).rows[0].english).toBe('');
    expect(buildRows(fma('Trigun', 'TRIGUN')).rows[0].english).toBe('');
    expect(buildRows(fma('Shingeki no Kyojin', 'Attack on Titan')).rows[0].english).toBe('Attack on Titan');
  });

  it('puts two Kitsu accounts’ entries in one row by Kitsu’s id, with no MyAnimeList id at all', () => {
    const { rows } = buildRows([
      list('kitsu', 'A', [entry('kitsu', { siteId: '50', title: 'Hardcore Leveling Warrior' })]),
      list('kitsu', 'B', [entry('kitsu', { siteId: '50', title: 'Hardcore Leveling Warrior' })]),
    ]);
    expect(rows).toHaveLength(1);
    expect(rows[0].key).toBe('anime:k50');
    expect(Object.keys(rows[0].cells)).toHaveLength(2);
  });

  it('keeps anime and manga with one number apart', () => {
    const { rows } = buildRows([list('mal', 'A', [entry('mal', { siteId: '21' }), entry('mal', { siteId: '21', kind: 'manga', format: 'Manga' })])]);
    expect(rows.map((r) => r.key).sort()).toEqual(['anime:m21', 'manga:m21']);
  });

  it('joins through an id from AniList the same way', () => {
    const { rows } = buildRows([
      list('mal', 'A', [entry('mal', { siteId: '300' })]),
      list('kitsu', 'B', [entry('kitsu', { siteId: '9', malId: 300, via: 'anilist', anilistId: 77 })]),
    ]);
    expect(rows).toHaveLength(1);
  });

  it('shows one entry an account when a site lists a title twice: the one that says more', () => {
    const { rows } = buildRows([
      list('kitsu', 'B', [
        entry('kitsu', { siteId: '1', malId: 300, status: 'planned', score: null }),
        entry('kitsu', { siteId: '2', malId: 300, status: 'completed', score: 6 }),
      ]),
    ]);
    expect(rows).toHaveLength(1);
    expect(rows[0].cells[key('kitsu', 'B')]).toMatchObject({ siteId: '2', score: 6 });
  });
});

describe('buildRows: by name, where ids can’t tell', () => {
  const malSide = (over: Partial<Omit<Entry, 'info'>> = {}) =>
    list('mal', 'A', [entry('mal', { siteId: '700', kind: 'manga', format: 'Manhwa', title: 'Peerless Dad', year: 2017, ...over })]);
  const kitsuSide = (over: Partial<Omit<Entry, 'info'>> = {}) =>
    list('kitsu', 'B', [entry('kitsu', { siteId: '40', kind: 'manga', format: 'Manhwa', title: 'Peerless Dad', year: 2017, ...over })]);

  it('takes the same name, a like format and a start within a year as one title, and marks it', () => {
    const { rows, matches } = buildRows([malSide(), kitsuSide({ title: 'Peerless Dad!', format: 'Manga', year: 2018 })]);
    expect(rows).toHaveLength(1);
    expect(matches).toHaveLength(1);
    expect(matches[0]).toMatchObject({ key: 'manga:k40:m700', sure: true, applied: true, decision: null, score: 1 });
    expect(rows[0].match).toBe(matches[0]);
    expect(rows[0]).toMatchObject({ key: 'manga:m700', malId: 700, kitsu: { siteId: '40' } });
    expect(Object.keys(rows[0].cells)).toHaveLength(2);
  });

  it('finds the name among a title’s other names', () => {
    const { rows } = buildRows([malSide({ title: 'Mujeok Appa', english: 'Peerless Dad' }), kitsuSide({ title: 'Cheonhajeil Appa', alt: ['Peerless Dad'] })]);
    expect(rows).toHaveLength(1);
  });

  it('splits them again when answered “different”, still listing the pair', () => {
    const { rows, matches } = buildRows([malSide(), kitsuSide()], { 'manga:k40:m700': 'different' });
    expect(rows).toHaveLength(2);
    expect(matches[0]).toMatchObject({ applied: false, decision: 'different' });
    expect(rows.every((r) => r.match === null)).toBe(true);
  });

  it('doesn’t take a same-named title from years away', () => {
    const { rows, matches } = buildRows([malSide({ title: 'Kingdom', year: 2006 }), kitsuSide({ title: 'Kingdom', year: 2019 })]);
    expect(rows).toHaveLength(2);
    expect(matches).toEqual([]);
  });

  it('doesn’t take a novel for its manga, or a film for its series', () => {
    expect(buildRows([malSide({ format: 'Novel' }), kitsuSide({ format: 'Manga' })]).rows).toHaveLength(2);
    const film = list('mal', 'A', [entry('mal', { siteId: '700', title: 'Digimon Adventure', format: 'Movie', year: 1999 })]);
    const series = list('kitsu', 'B', [entry('kitsu', { siteId: '40', title: 'Digimon Adventure', format: 'TV', year: 1999 })]);
    expect(buildRows([film, series]).rows).toHaveLength(2);
  });

  it('only suggests the same name when a year is unknown', () => {
    const lists = [malSide(), kitsuSide({ year: null })];
    const { rows, matches } = buildRows(lists);
    expect(rows).toHaveLength(2);
    expect(matches[0]).toMatchObject({ sure: false, applied: false, score: 1 });
    expect(buildRows(lists, { 'manga:k40:m700': 'same' }).rows).toHaveLength(1);
  });

  it('only suggests a near name, until answered “same”', () => {
    const lists = [malSide({ title: 'Juui-san no Oshigoto in Isekai' }), kitsuSide({ title: 'Jui-san no Oshigoto in Isekai' })];
    const { rows, matches } = buildRows(lists);
    expect(rows).toHaveLength(2);
    expect(matches).toHaveLength(1);
    expect(matches[0]).toMatchObject({ sure: false, applied: false });
    expect(matches[0].score).toBeGreaterThan(0.85);
    const answered = buildRows(lists, { [matches[0].key]: 'same' });
    expect(answered.rows).toHaveLength(1);
    expect(answered.rows[0].match).toMatchObject({ applied: true, decision: 'same' });
  });

  it('never suggests a sequel for another', () => {
    const { matches } = buildRows([malSide({ title: 'Peerless Dad Season 2' }), kitsuSide({ title: 'Peerless Dad Season 3' })]);
    expect(matches).toEqual([]);
  });

  it('doesn’t compare names when Kitsu already says which MyAnimeList title it is', () => {
    const { rows, matches } = buildRows([malSide(), kitsuSide({ malId: 999 })]);
    expect(rows).toHaveLength(2);
    expect(matches).toEqual([]);
  });

  it('leaves a MyAnimeList title that someone’s Kitsu list accounts for out of the comparison', () => {
    const { rows, matches } = buildRows([
      malSide(),
      list('kitsu', 'B', [entry('kitsu', { siteId: '41', kind: 'manga', format: 'Manhwa', title: 'Peerless Dad (Kitsu’s own)', malId: 700, year: 2017 })]),
      list('kitsu', 'C', [entry('kitsu', { siteId: '40', kind: 'manga', format: 'Manhwa', title: 'Peerless Dad', year: 2017 })]),
    ]);
    expect(matches).toEqual([]);
    expect(rows).toHaveLength(2);
  });

  it('pairs each title once', () => {
    const { rows, matches } = buildRows([
      list('mal', 'A', [entry('mal', { siteId: '700', title: 'Same Name', year: 2017 }), entry('mal', { siteId: '701', title: 'Same Name', year: 2018 })]),
      list('kitsu', 'B', [entry('kitsu', { siteId: '40', title: 'Same Name', year: 2017 })]),
    ]);
    expect(matches).toHaveLength(1);
    expect(rows).toHaveLength(2);
  });
});

describe('buildRows: three sites', () => {
  it('joins an AniList entry to a MyAnimeList one by AniList’s MyAnimeList id, and to a Kitsu one by either id', () => {
    const { rows, matches } = buildRows([
      list('mal', 'A', [entry('mal', { siteId: '22199', title: 'Akame ga Kill!' })]),
      list('anilist', 'B', [entry('anilist', { siteId: '20613', malId: 22199, title: 'Akame ga Kill!' })]),
      // Kitsu has no MyAnimeList id for it, only AniList's.
      list('kitsu', 'C', [entry('kitsu', { siteId: '8270', anilistId: 20613, title: 'Akame ga Kill!', slug: 'akame-ga-kill' })]),
    ]);
    expect(matches).toEqual([]);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ key: 'anime:m22199', malId: 22199, anilistId: 20613, kitsu: { siteId: '8270', slug: 'akame-ga-kill' } });
    expect(Object.keys(rows[0].cells).sort()).toEqual(['anilist:b', 'kitsu:c', 'mal:a']);
  });

  it('compares an AniList title with no MyAnimeList id by name, with the other sites’', () => {
    const { rows, matches } = buildRows([
      list('anilist', 'B', [entry('anilist', { siteId: '900', kind: 'manga', format: 'Manhwa', title: 'Peerless Dad', year: 2017 })]),
      list('mal', 'A', [entry('mal', { siteId: '700', kind: 'manga', format: 'Manhwa', title: 'Peerless Dad', year: 2017 })]),
    ]);
    expect(rows).toHaveLength(1);
    expect(matches[0]).toMatchObject({
      key: 'manga:a900:m700',
      sure: true,
      applied: true,
      a: { site: 'anilist', siteId: '900' },
      b: { site: 'mal', siteId: '700' },
    });
  });

  it('pairs two titles with no MyAnimeList id once, not once from each side', () => {
    const { rows, matches } = buildRows([
      list('anilist', 'B', [entry('anilist', { siteId: '900', title: 'Only Here', year: 2017 })]),
      list('kitsu', 'C', [entry('kitsu', { siteId: '40', title: 'Only Here', year: 2017 })]),
    ]);
    expect(matches).toHaveLength(1);
    expect(rows).toHaveLength(1);
  });

  it('never joins two of one site’s titles by name', () => {
    const { rows, matches } = buildRows([
      list('kitsu', 'B', [entry('kitsu', { siteId: '40', title: 'Same Name', year: 2017 })]),
      list('kitsu', 'C', [entry('kitsu', { siteId: '41', title: 'Same Name', year: 2017 })]),
    ]);
    expect(matches).toEqual([]);
    expect(rows).toHaveLength(2);
  });
});

describe('buildRows: what a title is', () => {
  const kitsuInfo = { genres: ['Action', 'Fantasy'], themes: ['Isekai', 'Magic'], demo: ['Shounen'], studios: ['White Fox'], rating: 'R', siteScore: 8.2 };

  it('has every site’s genres, Kitsu’s themes, studios and rating, and MyAnimeList’s score first', () => {
    const { rows } = buildRows([
      list('mal', 'A', [entry('mal', { siteId: '1', info: { genres: ['Action', 'Award Winning'], demo: ['Shounen'], rating: 'PG-13', siteScore: 8.7 } })]),
      list('kitsu', 'B', [entry('kitsu', { siteId: '9', malId: 1, info: kitsuInfo })]),
      list('anilist', 'C', [entry('anilist', { siteId: '5', malId: 1, info: { genres: ['Suspense'], themes: ['Psychological'], siteScore: 8.4 } })]),
    ]);
    expect(rows[0]).toMatchObject({
      genres: ['Action', 'Award Winning', 'Fantasy', 'Suspense'],
      themes: ['Isekai', 'Magic', 'Psychological'],
      demo: ['Shounen'],
      studios: ['White Fox'],
      rating: 'R',
      siteScore: 8.7,
    });
  });

  it('for a title on no Kitsu list, takes what Kitsu said when asked, by its MyAnimeList or AniList id', () => {
    const lists = [
      list('mal', 'A', [entry('mal', { siteId: '1', info: { genres: ['Action'] } })]),
      list('anilist', 'C', [entry('anilist', { siteId: '77', info: { genres: ['Comedy'] } })]),
    ];
    const bare = buildRows(lists).rows;
    expect(bare.map((r) => r.themes)).toEqual([[], []]);
    expect(wantDetails(bare, {}).map(detailKey)).toEqual(['anime:m1', 'anime:a77']);

    const details = { 'anime:m1': { ...emptyInfo(), ...kitsuInfo }, 'anime:a77': null };
    const { rows } = buildRows(lists, {}, details);
    expect(rows[0]).toMatchObject({ genres: ['Action', 'Fantasy'], themes: ['Isekai', 'Magic'], studios: ['White Fox'], rating: 'R', siteScore: 8.2 });
    expect(rows[1]).toMatchObject({ genres: ['Comedy'], themes: [], studios: [] });
    // Asked once, found or not.
    expect(wantDetails(rows, details)).toEqual([]);
  });

  it('spells a studio or a magazine one way, the way it’s spelled most', () => {
    const mag = (id: string, magazine: string) => entry('kitsu', { siteId: id, kind: 'manga', info: { magazine, studios: [magazine] } });
    const { rows } = buildRows([
      list('kitsu', 'B', [mag('1', 'AlphaPolis Web Manga'), mag('2', 'Alphapolis Web Manga'), mag('3', 'AlphaPolis Web Manga'), mag('4', 'Young Ace')]),
    ]);
    expect(rows.map((r) => r.magazine)).toEqual(['AlphaPolis Web Manga', 'AlphaPolis Web Manga', 'AlphaPolis Web Manga', 'Young Ace']);
    expect(rows[1].studios).toEqual(['AlphaPolis Web Manga']);
  });

  it('doesn’t ask about a title a Kitsu list already tells of', () => {
    const { rows } = buildRows([list('kitsu', 'B', [entry('kitsu', { siteId: '9', malId: 1, info: kitsuInfo })])]);
    expect(wantDetails(rows, {})).toEqual([]);
  });
});
