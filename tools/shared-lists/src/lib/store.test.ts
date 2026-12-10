import { describe, expect, it } from 'vitest';
import { fileDate, parseSaved, toSaved } from './store';
import { defaultView } from './view';
import { emptyInfo, type AccountData } from './types';

const lists: AccountData[] = [
  {
    account: { site: 'kitsu', name: 'KanashiiWolf' },
    display: 'KanashiiWolf',
    fetchedAt: 1700000000000,
    entries: [
      {
        kind: 'manga',
        site: 'kitsu',
        siteId: '40',
        malId: 700,
        anilistId: 9,
        via: 'anilist',
        title: 'Peerless Dad',
        english: '',
        alt: ['천하제일 아빠'],
        format: 'Manhwa',
        year: 2017,
        status: 'current',
        score: 7.5,
        progress: 30,
        total: null,
        slug: 'peerless-dad',
        info: { ...emptyInfo(), genres: ['Action'], themes: ['Martial Arts'], magazine: 'KakaoPage', rating: 'PG', siteScore: 7.9 },
      },
    ],
    error: '',
    note: '',
  },
];

describe('a saved comparison', () => {
  it('reads back as it was written', () => {
    const details = { 'anime:m1': { ...emptyInfo(), themes: ['Space'], studios: ['Sunrise'] }, 'manga:a9': null };
    const saved = toSaved(
      lists,
      { 'manga:k40:m700': 'different' },
      details,
      {
        ...defaultView(),
        tab: 'titles',
        focus: 'studio',
        side: false,
        search: 'dad',
        need: { 'kitsu:kanashiiwolf': 'yes' },
        pick: { genre: ['Action'], year: ['2017', '2018'] },
      },
      123,
    );
    expect(parseSaved(JSON.stringify(saved))).toEqual(saved);
  });

  it('keeps which accounts are turned off', () => {
    const saved = toSaved([{ ...lists[0], off: true }, ...lists.slice(1)], {}, {}, defaultView(), 123);
    const got = parseSaved(JSON.stringify(saved));
    expect(got).toEqual(saved);
    expect(got.lists.map((l) => l.off ?? false)).toEqual([true, ...lists.slice(1).map(() => false)]);
    // (Only this tool's own “off” turns one off.)
    expect(parseSaved(JSON.stringify({ ...saved, lists: [{ ...lists[0], off: 'yes' }] })).lists[0]).not.toHaveProperty('off');
  });

  it('refuses other files, saying what they aren’t', () => {
    expect(() => parseSaved('{"rounds":[]}')).toThrow(/isn’t a comparison/);
    expect(() => parseSaved('[1,2')).toThrow(/cut off or damaged/);
    expect(() => parseSaved(JSON.stringify({ ...toSaved([], {}, {}, defaultView()), version: 99 }))).toThrow(/newer version/);
  });

  it('keeps only what it knows: no unknown sites or statuses, no addresses of the file’s own', () => {
    const got = parseSaved(
      JSON.stringify({
        format: 'shared-lists',
        version: 1,
        lists: [
          { account: { site: 'crunchyroll', name: 'x' }, entries: [] },
          {
            account: { site: 'mal', name: 'Ann' },
            entries: [
              { kind: 'anime', site: 'mal', siteId: '1', malId: 1, title: 'Fine', status: 'completed', score: 11, url: 'javascript:alert(1)' },
              { kind: 'anime', site: 'mal', siteId: '2', title: 'Odd status', status: 'burned' },
              { kind: 'film', site: 'mal', siteId: '3', title: 'Odd kind', status: 'completed' },
              'not an entry',
            ],
          },
        ],
        decisions: { a: 'same', b: 'maybe' },
        details: { 'anime:m1': { themes: ['Space', 7], siteScore: 99 }, 'anime:m2': null, __proto__: {}, elsewhere: {} },
        view: {
          kind: 'films',
          min: -3,
          counted: ['completed', 'burned'],
          sortDir: 5,
          lang: 'klingon',
          pick: { genre: ['Action', 3], colour: ['red'] },
          tab: 'charts',
          focus: 'colour',
        },
      }),
    );
    expect(got.lists).toHaveLength(1);
    expect(got.lists[0].entries).toHaveLength(1);
    expect(got.lists[0].entries[0]).toMatchObject({ title: 'Fine', score: null, alt: [], english: '', info: emptyInfo() });
    expect(got.lists[0].entries[0]).not.toHaveProperty('url');
    expect(got.decisions).toEqual({ a: 'same' });
    expect(got.details).toEqual({ 'anime:m1': { ...emptyInfo(), themes: ['Space'] }, 'anime:m2': null });
    expect(got.view).toMatchObject({
      kind: 'all',
      min: 0,
      counted: ['completed'],
      sortDir: -1,
      lang: 'romaji',
      pick: { genre: ['Action'] },
      tab: 'overview',
      focus: '',
      side: true,
    });
  });
});

describe('fileDate', () => {
  it('is the day, for a file’s name', () => {
    expect(fileDate(new Date(2025, 5, 1))).toBe('2025-06-01');
  });
});
