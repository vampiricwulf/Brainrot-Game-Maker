import { describe, expect, it } from 'vitest';
import { buildRows } from './merge';
import { applyView, defaultView, facet, facetCounts, overlap, pairs, scoredBy, scoreText, toCsv, unfiltered, type ViewState } from './view';
import { emptyInfo, type AccountData, type Entry, type Info, type Site, type Status } from './types';

type Over = Partial<Omit<Entry, 'info'>> & { info?: Partial<Info> };
const e = (site: Site, id: number, title: string, score: number | null, status: Status = 'completed', over: Over = {}): Entry => ({
  kind: 'anime',
  site,
  siteId: site === 'mal' ? String(id) : `k${id}`,
  malId: id,
  anilistId: null,
  title,
  english: '',
  alt: [],
  format: 'TV',
  year: 2010,
  status,
  score,
  progress: 1,
  total: null,
  ...over,
  info: { ...emptyInfo(), ...over.info },
});
const list = (site: Site, name: string, entries: Entry[]): AccountData => ({
  account: { site, name },
  display: name,
  fetchedAt: 1,
  entries,
  error: '',
  note: '',
});

const lists = [
  list('mal', 'Ann', [
    e('mal', 1, 'Cowboy Bebop', 10, 'completed', { info: { genres: ['Action', 'Sci-Fi'], siteScore: 8.75 } }),
    e('mal', 2, 'Monster', 9, 'completed', { info: { genres: ['Drama', 'Mystery'] } }),
    e('mal', 3, 'Naruto', 6, 'dropped', { info: { genres: ['Action'], demo: ['Shounen'] } }),
    e('mal', 4, 'Berserk', null, 'planned'),
    e('mal', 6, 'Mushishi', 8, 'completed', { format: 'Movie' }),
  ]),
  list('kitsu', 'Bo', [
    e('kitsu', 1, 'Cowboy Bebop', 8.5),
    e('kitsu', 2, 'Monster', null),
    e('kitsu', 4, 'Berserk', 9),
    e('kitsu', 5, 'Vinland Saga', 9, 'completed', { kind: 'manga', format: 'Manga', english: 'Vinland Saga (EN)', alt: ['ヴィンランド・サガ'] }),
  ]),
  list('mal', 'Cy', [e('mal', 1, 'Cowboy Bebop', 7), e('mal', 3, 'Naruto', 8), e('mal', 5, 'Vinland Saga', 10, 'current', { kind: 'manga', format: 'Manga' })]),
];
const accounts = lists.map((l) => l.account);
const { rows } = buildRows(lists);
const view = (over: Partial<ViewState> = {}): ViewState => ({ ...defaultView(), ...over });
const titles = (v: ViewState) => applyView(rows, accounts, v).map((l) => l.row.title);

describe('applyView', () => {
  it('shows what at least two accounts have, most shared first, a planned title not counting', () => {
    expect(titles(view())).toEqual(['Cowboy Bebop', 'Vinland Saga', 'Monster', 'Naruto']);
  });

  it('works out the average and spread from the accounts that scored it', () => {
    const lines = applyView(rows, accounts, view());
    expect(lines[0]).toMatchObject({ have: 3, avg: 8.5, spread: 3 });
    // Bo has Monster, unscored: Ann's score alone.
    expect(lines.find((l) => l.row.title === 'Monster')).toMatchObject({ have: 2, avg: 9, spread: null });
  });

  it('counts planned titles when asked to', () => {
    expect(titles(view({ counted: ['current', 'completed', 'on_hold', 'dropped', 'planned'] }))).toContain('Berserk');
  });
  it('can leave dropped ones out', () => {
    expect(titles(view({ counted: ['current', 'completed'] }))).not.toContain('Naruto');
  });

  it('“every account” and a number above the accounts mean all of them', () => {
    expect(titles(view({ min: 0 }))).toEqual(['Cowboy Bebop']);
    expect(titles(view({ min: 9 }))).toEqual(['Cowboy Bebop']);
    // Berserk too: Ann only plans it, but Bo has seen it.
    expect(titles(view({ min: 1 }))).toHaveLength(6);
  });

  it('filters by kind, format and average', () => {
    expect(titles(view({ kind: 'manga' }))).toEqual(['Vinland Saga']);
    expect(titles(view({ min: 1, pick: { format: ['Movie'] } }))).toEqual(['Mushishi']);
    expect(titles(view({ minAvg: 9 }))).toEqual(['Vinland Saga', 'Monster']);
  });

  it('searches every name a title goes by, whatever the accents or case', () => {
    expect(titles(view({ search: 'BEBOP cowboy' }))).toEqual(['Cowboy Bebop']);
    expect(titles(view({ search: 'vinland (en)' }))).toEqual(['Vinland Saga']);
    expect(titles(view({ search: 'ヴィンランド' }))).toEqual(['Vinland Saga']);
    expect(titles(view({ search: 'nothing like it' }))).toEqual([]);
  });

  it('can ask for what one account has and another hasn’t', () => {
    expect(titles(view({ need: { 'mal:ann': 'yes', 'kitsu:bo': 'no' } }))).toEqual(['Naruto']);
    // A title Ann only plans is one Ann hasn't.
    expect(titles(view({ min: 1, need: { 'mal:ann': 'no' } }))).toEqual(['Vinland Saga', 'Berserk']);
  });

  it('sorts by any column either way, with nothing-to-sort-by last', () => {
    expect(titles(view({ sortBy: 'title', sortDir: 1 }))).toEqual(['Cowboy Bebop', 'Monster', 'Naruto', 'Vinland Saga']);
    expect(titles(view({ sortBy: 'avg', sortDir: -1 }))).toEqual(['Vinland Saga', 'Monster', 'Cowboy Bebop', 'Naruto']);
    expect(titles(view({ sortBy: 'avg', sortDir: 1 }))).toEqual(['Naruto', 'Cowboy Bebop', 'Monster', 'Vinland Saga']);
    // Monster has one score, so no spread: last both ways.
    expect(titles(view({ sortBy: 'spread', sortDir: -1 })).at(-1)).toBe('Monster');
    expect(titles(view({ sortBy: 'spread', sortDir: 1 })).at(-1)).toBe('Monster');
    // By Bo's scores: Vinland Saga 9, Cowboy Bebop 8.5, then the unscored and the ones Bo hasn't.
    expect(titles(view({ sortBy: 'kitsu:bo', sortDir: -1 })).slice(0, 2)).toEqual(['Vinland Saga', 'Cowboy Bebop']);
  });

  it('shows the English name when asked and there is one', () => {
    const lines = applyView(rows, accounts, view({ lang: 'english', sortBy: 'title', sortDir: 1 }));
    expect(lines.map((l) => l.row.english || l.row.title)).toEqual(['Cowboy Bebop', 'Monster', 'Naruto', 'Vinland Saga (EN)']);
  });

  it('shows nothing with no accounts', () => {
    expect(applyView([], [], view())).toEqual([]);
  });
});

describe('picking by what titles are', () => {
  it('asks for every picked genre, but any one of the picked years or formats', () => {
    expect(titles(view({ pick: { genre: ['Action'] } }))).toEqual(['Cowboy Bebop', 'Naruto']);
    expect(titles(view({ pick: { genre: ['Action', 'Sci-Fi'] } }))).toEqual(['Cowboy Bebop']);
    expect(titles(view({ min: 1, pick: { format: ['Movie', 'Manga'] } }))).toEqual(['Vinland Saga', 'Mushishi']);
    expect(titles(view({ pick: { genre: ['Action'], demo: ['Shounen'] } }))).toEqual(['Naruto']);
  });
});

describe('facetCounts', () => {
  it('counts the shown titles with each value, with their mean average and each account’s own', () => {
    const counts = facetCounts(rows, accounts, view(), facet('genre'));
    expect(counts.map((c) => [c.value, c.count])).toEqual([
      ['Action', 2],
      ['Drama', 1],
      ['Mystery', 1],
      ['Sci-Fi', 1],
    ]);
    // Cowboy Bebop averages 8.5 and Naruto 7.
    expect(counts[0].avg).toBe(7.75);
    expect(counts[0].by).toEqual({ 'mal:ann': { count: 2, mean: 8 }, 'kitsu:bo': { count: 1, mean: 8.5 }, 'mal:cy': { count: 2, mean: 7.5 } });
  });

  it('with genres picked, counts within them: what else those titles are', () => {
    const counts = facetCounts(rows, accounts, view({ pick: { genre: ['Sci-Fi'] } }), facet('genre'));
    expect(counts.map((c) => [c.value, c.count])).toEqual([
      ['Action', 1],
      ['Sci-Fi', 1],
    ]);
  });

  it('with a format picked, still counts the other formats: what picking them too would add', () => {
    const counts = facetCounts(rows, accounts, view({ min: 1, pick: { format: ['Movie'] } }), facet('format'));
    expect(counts.map((c) => [c.value, c.count])).toEqual([
      ['TV', 4],
      ['Manga', 1],
      ['Movie', 1],
    ]);
  });

  it('follows the other filters', () => {
    expect(facetCounts(rows, accounts, view({ kind: 'manga' }), facet('genre'))).toEqual([]);
    expect(facetCounts(rows, accounts, view({ min: 0 }), facet('genre')).map((c) => c.value)).toEqual(['Action', 'Sci-Fi']);
  });
});

describe('overlap', () => {
  it('counts the titles on exactly so many lists, whatever “on at least” says', () => {
    // Mushishi and Berserk on one, Monster, Naruto and Vinland Saga on two, Cowboy Bebop on all three.
    expect(overlap(rows, accounts, view())).toEqual([0, 2, 3, 1]);
    expect(overlap(rows, accounts, view({ min: 0 }))).toEqual([0, 2, 3, 1]);
    expect(overlap(rows, accounts, view({ kind: 'manga' }))).toEqual([0, 0, 1, 0]);
  });
});

describe('pairs', () => {
  it('counts what each two accounts share, and how far apart their scores are', () => {
    const p = pairs(rows, accounts, view());
    // Ann has five that count (Berserk is only planned), Bo four, Cy three.
    expect(p.map((r, i) => r[i].shared)).toEqual([4, 4, 3]);
    expect(p[0][1]).toMatchObject({ shared: 2, scored: 1, gap: 1.5, alike: null });
    expect(p[1][0]).toEqual(p[0][1]);
    expect(p[0][2]).toMatchObject({ shared: 2, scored: 2, gap: 2.5 });
    expect(p[1][2]).toMatchObject({ shared: 2, scored: 2, gap: 1.25 });
    expect(p[0][0].mean).toBe(8.25);
  });

  it('leaves “on at least” and the accounts picked out, being the picture of them', () => {
    expect(pairs(rows, accounts, view({ min: 0, need: { 'mal:ann': 'no' } }))).toEqual(pairs(rows, accounts, view()));
  });

  it('says how alike two accounts score once they’ve both scored five', () => {
    const scores = [
      [10, 9],
      [8, 8],
      [6, 7],
      [4, 3],
      [2, 2],
    ];
    const two = [
      list(
        'mal',
        'A',
        scores.map(([a], i) => e('mal', i + 1, `T${i}`, a)),
      ),
      list(
        'mal',
        'B',
        scores.map(([, b], i) => e('mal', i + 1, `T${i}`, b)),
      ),
    ];
    const p = pairs(
      buildRows(two).rows,
      two.map((l) => l.account),
      view(),
    );
    expect(p[0][1].alike).toBeGreaterThan(0.9);
    expect(p[0][1].gap).toBeCloseTo(0.6);
  });
});

describe('scoredBy', () => {
  const scores = (v: ViewState) => scoredBy(rows, accounts, v).map((mine) => mine.map((s) => s.score).sort((a, b) => a - b));
  const everyone = [
    [6, 8, 9, 10],
    [8.5, 9, 9],
    [7, 8, 10],
  ];

  it('is each account’s scores, with a status that counts, whoever else has the title', () => {
    // Ann's Mushishi is on her list alone; her planned Berserk and Bo's Monster have no score.
    expect(scores(view())).toEqual(everyone);
    expect(
      scoredBy(rows, accounts, view())[1]
        .map((s) => s.row.title)
        .sort(),
    ).toEqual(['Berserk', 'Cowboy Bebop', 'Vinland Saga']);
  });

  it('leaves “on at least” and the accounts picked out: the scores are each account’s own', () => {
    expect(scores(view({ min: 0, need: { 'mal:ann': 'no' } }))).toEqual(everyone);
  });

  it('follows the other filters, and which statuses count', () => {
    expect(scores(view({ kind: 'manga' }))).toEqual([[], [9], [10]]);
    expect(scores(view({ search: 'bebop' }))).toEqual([[10], [8.5], [7]]);
    expect(scores(view({ counted: ['completed'] }))).toEqual([
      [8, 9, 10],
      [8.5, 9, 9],
      [7, 8],
    ]);
  });

  it('with no filter on, is everything they have scored', () => {
    const narrow = view({
      kind: 'manga',
      search: 'saga',
      minAvg: 9,
      pick: { genre: ['Action'] },
      need: { 'mal:cy': 'yes' },
      counted: ['completed', 'current'],
    });
    expect(unfiltered(narrow)).toEqual({ ...defaultView(), counted: ['completed', 'current'] });
    expect(scores(unfiltered(narrow))).toEqual([
      [8, 9, 10],
      [8.5, 9, 9],
      [7, 8, 10],
    ]);
  });
});

describe('scoreText', () => {
  it('shows whole scores whole and averages to two places', () => {
    expect(scoreText(8)).toBe('8');
    expect(scoreText(8.5)).toBe('8.5');
    expect(scoreText(23 / 3, 2)).toBe('7.67');
    expect(scoreText(null)).toBe('');
  });
});

describe('toCsv', () => {
  it('writes a row a title with each account’s score and status', () => {
    const csv = toCsv(applyView(rows, accounts, view()), lists, view());
    const [head, first, second] = csv.replace('\ufeff', '').split('\r\n');
    expect(head).toBe(
      'Title,English title,Type,Format,Year,On lists,Average score,Score spread,Ann (MyAnimeList) score,Ann (MyAnimeList) status,Bo (Kitsu) score,Bo (Kitsu) status,Cy (MyAnimeList) score,Cy (MyAnimeList) status,Site score,Genres,Themes,Demographic,Studios,Magazine,Age rating,MyAnimeList id,Kitsu id,AniList id',
    );
    expect(first).toBe('Cowboy Bebop,,Anime,TV,2010,3,8.5,3,10,Completed,8.5,Completed,7,Completed,8.75,Action; Sci-Fi,,,,,,1,k1,');
    expect(second).toBe('Vinland Saga,Vinland Saga (EN),Manga,Manga,2010,2,9.5,1,,,9,Completed,10,Reading,,,,,,,,5,k5,');
  });
  it('quotes commas and quotes, and keeps a would-be formula as text', () => {
    const odd = [list('mal', 'A', [e('mal', 1, 'Yes, "No"', 5), e('mal', 2, '=SUM(A1)', 5), e('mal', 3, '-1', 5)])];
    const csv = toCsv(applyView(buildRows(odd).rows, [odd[0].account], view({ min: 1, sortBy: 'title', sortDir: 1 })), odd, view());
    expect(csv).toContain('"Yes, ""No"""');
    expect(csv).toContain("'=SUM(A1)");
    expect(csv).toContain('\r\n-1,');
  });
});
