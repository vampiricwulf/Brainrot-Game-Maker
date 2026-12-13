// What's shown of the rows: which pass the filters, in what order, and the numbers the charts draw.
import type { Row } from './merge';
import { normTitle } from './titles';
import { accountKey, statusLabel, SITE_NAME, type Account, type AccountData, type Kind, type Status } from './types';

export type FacetId = 'genre' | 'theme' | 'demo' | 'studio' | 'magazine' | 'format' | 'year' | 'rating';

/** Something titles have in common besides their name, that the charts count and the filters pick by. */
export interface Facet {
  id: FacetId;
  /** A chart's heading. */
  label: string;
  /** Before a picked value: "Genre: Action". */
  one: string;
  /** A title must have every picked value (genres: "Action" and "Comedy"), not just one of them (years: 2019 or 2020). */
  every: boolean;
  of(row: Row): string[];
}

const single = (v: string | number | null): string[] => (v === null || v === '' ? [] : [String(v)]);

export const FACETS: Facet[] = [
  { id: 'genre', label: 'Genres', one: 'Genre', every: true, of: (r) => r.genres },
  { id: 'theme', label: 'Themes and settings', one: 'Theme', every: true, of: (r) => r.themes },
  { id: 'demo', label: 'Demographic', one: 'Demographic', every: false, of: (r) => r.demo },
  { id: 'studio', label: 'Studios', one: 'Studio', every: false, of: (r) => r.studios },
  { id: 'magazine', label: 'Magazines', one: 'Magazine', every: false, of: (r) => single(r.magazine) },
  { id: 'format', label: 'Format', one: 'Format', every: false, of: (r) => single(r.format) },
  { id: 'year', label: 'Year started', one: 'Year', every: false, of: (r) => single(r.year) },
  { id: 'rating', label: 'Age rating', one: 'Rated', every: false, of: (r) => single(r.rating) },
];
export const facet = (id: FacetId): Facet => FACETS.find((f) => f.id === id)!;

/**
 * A chart of the Overview: how widely titles are shared, who shares with whom, how each account scores (its scores'
 * distribution), how two agree once each is measured on its own scale, or what a facet's values count.
 */
export type ChartId = 'spread' | 'pairs' | 'scores' | 'scale' | FacetId;
/** The charts, in the Overview's order. */
export const CHART_IDS: ChartId[] = ['spread', 'pairs', 'scores', 'scale', 'genre', 'theme', 'demo', 'studio', 'magazine', 'format', 'rating', 'year'];
/** The charts there are for a kind: studios are anime's, magazines manga's. */
export const chartsFor = (kind: ViewState['kind']): ChartId[] =>
  CHART_IDS.filter((id) => !(id === 'studio' && kind === 'manga') && !(id === 'magazine' && kind === 'anime'));

export interface ViewState {
  tab: 'overview' | 'titles';
  /** The chart the Overview shows alone, as large as the window; '' for all of them. */
  focus: ChartId | '';
  /** Beside a chart shown alone, the titles the filters leave are listed. */
  side: boolean;
  kind: 'all' | Kind;
  search: string;
  /** On at least this many accounts' lists; 0: on every account's. */
  min: number;
  /** The statuses that count as having a title (a planned one isn't seen yet). */
  counted: Status[];
  /** Accounts that must have the title ('yes') or must not ('no'). */
  need: Record<string, 'yes' | 'no'>;
  /** The values picked of each facet. */
  pick: Partial<Record<FacetId, string[]>>;
  /** An average of at least this; 0 for any. */
  minAvg: number;
  /** Which of a title's names shows. */
  lang: 'romaji' | 'english';
  /** 'title', 'format', 'year', 'have', 'avg', 'spread', 'site', or an account's key (its score). */
  sortBy: string;
  sortDir: 1 | -1;
}

export const defaultView = (): ViewState => ({
  tab: 'overview',
  focus: '',
  side: true,
  kind: 'all',
  search: '',
  min: 2,
  counted: ['current', 'completed', 'on_hold', 'dropped'],
  need: {},
  pick: {},
  minAvg: 0,
  lang: 'romaji',
  sortBy: 'have',
  sortDir: -1,
});

export interface Line {
  row: Row;
  /** How many accounts have it, with a status that counts. */
  have: number;
  /** The mean of the scores given by the accounts that have it (null: none scored it). */
  avg: number | null;
  /** The highest score less the lowest, with two or more. */
  spread: number | null;
}

export const shownTitle = (row: Row, lang: ViewState['lang']): string => (lang === 'english' && row.english) || row.title;

/** What a count leaves out, so a chart can show what picking each of its own values would give. */
export interface Skip {
  facet?: FacetId;
  min?: boolean;
  need?: boolean;
}

/** The rows that pass `view`'s filters (but for `skip`), each with its numbers. */
export function filterLines(rows: Row[], accounts: Account[], view: ViewState, skip: Skip = {}): Line[] {
  const keys = accounts.map(accountKey);
  const counted = new Set(view.counted);
  const min = skip.min ? 1 : view.min === 0 ? keys.length : Math.min(view.min, keys.length);
  const words = normTitle(view.search).split(' ').filter(Boolean);
  const picked = FACETS.filter((f) => f.id !== skip.facet && view.pick[f.id]?.length).map((f) => ({ f, values: view.pick[f.id]! }));

  const lines: Line[] = [];
  for (const row of rows) {
    if (view.kind !== 'all' && row.kind !== view.kind) continue;
    if (words.length && !words.every((w) => row.hay.includes(w))) continue;
    if (
      picked.some(({ f, values }) => {
        const mine = f.of(row);
        return f.every ? !values.every((v) => mine.includes(v)) : !values.some((v) => mine.includes(v));
      })
    )
      continue;

    let have = 0;
    const scores: number[] = [];
    let ok = true;
    for (const key of keys) {
      const e = row.cells[key];
      const mine = !!e && counted.has(e.status);
      const need = skip.need ? undefined : view.need[key];
      if ((need === 'yes' && !mine) || (need === 'no' && mine)) {
        ok = false;
        break;
      }
      if (!mine) continue;
      have++;
      if (e.score !== null) scores.push(e.score);
    }
    if (!ok || have < Math.max(min, 1)) continue;

    const avg = scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : null;
    if (view.minAvg > 0 && (avg === null || avg < view.minAvg)) continue;
    lines.push({ row, have, avg, spread: scores.length > 1 ? Math.max(...scores) - Math.min(...scores) : null });
  }
  return lines;
}

const byName = new Intl.Collator('en', { sensitivity: 'base', numeric: true });

export function sortLines(lines: Line[], view: ViewState): Line[] {
  const counted = new Set(view.counted);
  const title = (l: Line) => shownTitle(l.row, view.lang);
  const value = (l: Line): number | string | null => {
    switch (view.sortBy) {
      case 'title':
        return title(l);
      case 'format':
        return `${l.row.kind} ${l.row.format}`;
      case 'year':
        return l.row.year;
      case 'have':
        return l.have;
      case 'avg':
        return l.avg;
      case 'spread':
        return l.spread;
      case 'site':
        return l.row.siteScore;
      default: {
        const e = l.row.cells[view.sortBy];
        return e && counted.has(e.status) ? e.score : null;
      }
    }
  };
  return lines
    .map((line) => ({ line, v: value(line) }))
    .sort((a, b) => {
      // Rows with nothing to sort by go last, whichever way the rest run.
      if (a.v === null || b.v === null) {
        if (a.v !== b.v) return a.v === null ? 1 : -1;
      } else if (a.v !== b.v) {
        const d = typeof a.v === 'string' ? byName.compare(a.v, String(b.v)) : a.v - Number(b.v);
        if (d) return d * view.sortDir;
      }
      // Ties: the better average first, then by name.
      if (view.sortBy !== 'avg' && a.line.avg !== b.line.avg) return (b.line.avg ?? -1) - (a.line.avg ?? -1);
      return byName.compare(title(a.line), title(b.line));
    })
    .map((x) => x.line);
}

/** The rows that pass `view`'s filters, sorted its way. */
export const applyView = (rows: Row[], accounts: Account[], view: ViewState): Line[] => sortLines(filterLines(rows, accounts, view), view);

// The charts' numbers

const mean = (ns: number[]): number | null => (ns.length ? ns.reduce((a, b) => a + b, 0) / ns.length : null);

export interface FacetCount {
  value: string;
  /** Titles with it, among those the other filters leave. */
  count: number;
  /** The mean of those titles' averages. */
  avg: number | null;
  /** Each account's: how many of them it has, and its own mean score for them. */
  by: Record<string, { count: number; mean: number | null }>;
}

/**
 * How many of the shown titles have each value of a facet. For one where any picked value will do (years, studios),
 * the facet's own picks are left out of the count, so the other values still show what picking them would add.
 */
export function facetCounts(rows: Row[], accounts: Account[], view: ViewState, f: Facet): FacetCount[] {
  const keys = accounts.map(accountKey);
  const counted = new Set(view.counted);
  const lines = filterLines(rows, accounts, view, f.every ? {} : { facet: f.id });
  const found = new Map<string, { count: number; avgs: number[]; by: Record<string, { count: number; scores: number[] }> }>();
  for (const line of lines) {
    for (const value of f.of(line.row)) {
      let at = found.get(value);
      if (!at) found.set(value, (at = { count: 0, avgs: [], by: Object.fromEntries(keys.map((k) => [k, { count: 0, scores: [] }])) }));
      at.count++;
      if (line.avg !== null) at.avgs.push(line.avg);
      for (const key of keys) {
        const e = line.row.cells[key];
        if (!e || !counted.has(e.status)) continue;
        at.by[key].count++;
        if (e.score !== null) at.by[key].scores.push(e.score);
      }
    }
  }
  return [...found]
    .map(([value, at]) => ({
      value,
      count: at.count,
      avg: mean(at.avgs),
      by: Object.fromEntries(keys.map((k) => [k, { count: at.by[k].count, mean: mean(at.by[k].scores) }])),
    }))
    .sort((a, b) => b.count - a.count || byName.compare(a.value, b.value));
}

/** How many titles are on exactly 1, 2, … of the accounts' lists (index 0 unused), whatever "on at least" is set to. */
export function overlap(rows: Row[], accounts: Account[], view: ViewState): number[] {
  const out = new Array<number>(accounts.length + 1).fill(0);
  for (const line of filterLines(rows, accounts, view, { min: true })) out[line.have]++;
  return out;
}

export interface Pair {
  /** Titles both have (an account with itself: all it has). */
  shared: number;
  /** Of those, the ones both scored. */
  scored: number;
  /** How far apart their scores for those are, on average. */
  gap: number | null;
  /** How alike they score, -1 to 1 (Pearson's r over the titles both scored; null with fewer than 5, or all one score). */
  alike: number | null;
  /** An account with itself: its mean score. */
  mean: number | null;
}

function pearson(xs: number[], ys: number[]): number | null {
  const n = xs.length;
  if (n < 5) return null;
  const mx = mean(xs)!;
  const my = mean(ys)!;
  let sxy = 0;
  let sxx = 0;
  let syy = 0;
  for (let i = 0; i < n; i++) {
    sxy += (xs[i] - mx) * (ys[i] - my);
    sxx += (xs[i] - mx) ** 2;
    syy += (ys[i] - my) ** 2;
  }
  return sxx && syy ? sxy / Math.sqrt(sxx * syy) : null;
}

/**
 * Each two accounts' titles in common, among those the filters leave (but for "on at least" and the accounts picked,
 * which this is the picture of). `[i][j]`, by the accounts' order.
 */
export function pairs(rows: Row[], accounts: Account[], view: ViewState): Pair[][] {
  const keys = accounts.map(accountKey);
  const counted = new Set(view.counted);
  const lines = filterLines(rows, accounts, view, { min: true, need: true });
  const tally = keys.map(() => keys.map(() => ({ shared: 0, xs: [] as number[], ys: [] as number[] })));
  for (const { row } of lines) {
    const mine = keys.map((k) => (row.cells[k] && counted.has(row.cells[k].status) ? row.cells[k] : null));
    for (let i = 0; i < keys.length; i++) {
      const a = mine[i];
      if (!a) continue;
      for (let j = i; j < keys.length; j++) {
        const b = mine[j];
        if (!b) continue;
        const at = tally[i][j];
        at.shared++;
        if (a.score !== null && b.score !== null) {
          at.xs.push(a.score);
          at.ys.push(b.score);
        }
      }
    }
  }
  return keys.map((_, i) =>
    keys.map((_, j) => {
      const at = i <= j ? tally[i][j] : tally[j][i];
      const gaps = at.xs.map((x, n) => Math.abs(x - at.ys[n]));
      return {
        shared: at.shared,
        scored: at.xs.length,
        gap: i === j ? null : mean(gaps),
        alike: i === j ? null : pearson(at.xs, at.ys),
        mean: i === j ? mean(at.xs) : null,
      };
    }),
  );
}

/** A title an account has scored. */
export interface Scored {
  row: Row;
  score: number;
}

/**
 * Each account's scored titles, by the accounts' order, among those the filters leave (but for "on at least" and the
 * accounts picked: these are each account's own scores, whoever else has the title).
 */
export function scoredBy(rows: Row[], accounts: Account[], view: ViewState): Scored[][] {
  const keys = accounts.map(accountKey);
  const counted = new Set(view.counted);
  const out: Scored[][] = keys.map(() => []);
  for (const { row } of filterLines(rows, accounts, view, { min: true, need: true })) {
    for (let i = 0; i < keys.length; i++) {
      const e = row.cells[keys[i]];
      if (e && counted.has(e.status) && e.score !== null) out[i].push({ row, score: e.score });
    }
  }
  return out;
}

/** The view with no filter on: every title, by the statuses that count. */
export const unfiltered = (view: ViewState): ViewState => ({ ...defaultView(), counted: view.counted });

/** A score as shown: "8", "7.5", an average "7.67". */
export function scoreText(n: number | null, places = 1): string {
  if (n === null) return '';
  return String(Number(n.toFixed(places)));
}

const csvCell = (v: string | number | null): string => {
  const s = v === null ? '' : String(v);
  // A cell a spreadsheet would run as a formula is kept as text.
  const safe = /^[=+\-@\t\r]/.test(s) && Number.isNaN(Number(s)) ? `'${s}` : s;
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

/** The lines as a spreadsheet's CSV: a row a title, a score and a status column for each account, then its details. */
export function toCsv(lines: Line[], lists: AccountData[], view: ViewState): string {
  const counted = new Set(view.counted);
  const names = lists.map((l) => `${l.display || l.account.name} (${SITE_NAME[l.account.site]})`);
  const head = [
    'Title',
    'English title',
    'Type',
    'Format',
    'Year',
    'On lists',
    'Average score',
    'Score spread',
    ...names.flatMap((n) => [`${n} score`, `${n} status`]),
    'Site score',
    'Genres',
    'Themes',
    'Demographic',
    'Studios',
    'Magazine',
    'Age rating',
    'MyAnimeList id',
    'Kitsu id',
    'AniList id',
  ];
  const body = lines.map(({ row, have, avg, spread }) => [
    row.title,
    row.english,
    row.kind === 'anime' ? 'Anime' : 'Manga',
    row.format,
    row.year,
    have,
    scoreText(avg, 2),
    scoreText(spread),
    ...lists.flatMap((l) => {
      const e = row.cells[accountKey(l.account)];
      // As the table has it: a status that doesn't count is there, a score that didn't go into the average isn't.
      return e ? [counted.has(e.status) ? scoreText(e.score) : '', statusLabel(e.status, row.kind)] : ['', ''];
    }),
    scoreText(row.siteScore, 2),
    row.genres.join('; '),
    row.themes.join('; '),
    row.demo.join('; '),
    row.studios.join('; '),
    row.magazine,
    row.rating,
    row.malId,
    row.kitsu?.siteId ?? '',
    row.anilistId,
  ]);
  // The mark at the start has Excel read the accents and Japanese as they are.
  return '\ufeff' + [head, ...body].map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n';
}
