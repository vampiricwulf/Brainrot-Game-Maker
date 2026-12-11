// Every account's entries, brought together into one row a title.
//
// Entries are the same title when their ids say so. A MyAnimeList entry has its id. An AniList entry has AniList's id
// and the MyAnimeList id AniList lists for it. A Kitsu entry has Kitsu's id and (most of the time) the MyAnimeList
// and AniList ids Kitsu lists for it. So "Attack on Titan" on Kitsu and "Shingeki no Kyojin" on MyAnimeList are one
// row without their names being read at all.
//
// Names are compared only for what's left: a title with no MyAnimeList id, against titles no id of its sites
// accounts for. The same name with the same kind of format and a start within a year is taken as the same title (and
// marked, so it can be undone); a near name is only suggested. Either way the answer given is kept.
import { formatsAgree, mostAlike, normTitle, numbersIn, similarity } from './titles';
import { accountKey, emptyInfo, type AccountData, type Entry, type Info, type Kind, type Site, type Status } from './types';

export type Decision = 'same' | 'different';

export interface MatchSide {
  site: Site;
  siteId: string;
  slug?: string;
  title: string;
  format: string;
  year: number | null;
}

/** Two sites' titles that go by the same name, or nearly, with no id to say they're one. */
export interface TitleMatch {
  /** Names the pair, for the answer given about it. */
  key: string;
  kind: Kind;
  /** The one with no MyAnimeList id. */
  a: MatchSide;
  b: MatchSide;
  /** The same name, formats that agree and starts within a year: one row unless answered "different". */
  sure: boolean;
  /** How alike the names are, 0 to 1. */
  score: number;
  decision: Decision | null;
  /** They are one row. */
  applied: boolean;
}

export interface Row extends Info {
  key: string;
  kind: Kind;
  title: string;
  /** '' when no site gives one that differs. */
  english: string;
  /** Every name it goes by, as compared (see normTitle): what the search looks through. */
  hay: string;
  format: string;
  year: number | null;
  malId: number | null;
  anilistId: number | null;
  kitsu: { siteId: string; slug?: string } | null;
  /** Each account's entry, by its key. */
  cells: Record<string, Entry>;
  /** Set when names, not ids, made this one row. */
  match: TitleMatch | null;
}

interface Group {
  kind: Kind;
  items: { account: string; entry: Entry }[];
  /** The ids known for it on each site. */
  ids: Record<Site, Set<string>>;
}

const NEAR = 0.85;
const LETTER: Record<Site, string> = { mal: 'm', kitsu: 'k', anilist: 'a' };
const ORDER: Site[] = ['mal', 'kitsu', 'anilist'];

/** An entry's ids, as "site letter + id". */
function idsOf(e: Entry): [Site, string][] {
  const out: [Site, string][] = [];
  if (e.malId !== null) out.push(['mal', String(e.malId)]);
  if (e.site === 'kitsu') out.push(['kitsu', e.siteId]);
  if (e.anilistId !== null) out.push(['anilist', String(e.anilistId)]);
  return out;
}

/** The accounts' entries that ids make one title. */
function groupById(lists: AccountData[]): Group[] {
  const parent = new Map<string, string>();
  const find = (x: string): string => {
    let root = x;
    while (parent.get(root) !== root) root = parent.get(root)!;
    while (parent.get(x) !== root) {
      const next = parent.get(x)!;
      parent.set(x, root);
      x = next;
    }
    return root;
  };
  const node = (kind: Kind, [site, id]: [Site, string]) => {
    const k = `${kind}:${LETTER[site]}${id}`;
    if (!parent.has(k)) parent.set(k, k);
    return k;
  };

  for (const list of lists) {
    for (const e of list.entries) {
      const [first, ...rest] = idsOf(e).map((id) => node(e.kind, id));
      for (const other of rest) parent.set(find(other), find(first));
    }
  }
  const groups = new Map<string, Group>();
  for (const list of lists) {
    const account = accountKey(list.account);
    for (const entry of list.entries) {
      const ids = idsOf(entry);
      if (!ids.length) continue;
      const root = find(node(entry.kind, ids[0]));
      let g = groups.get(root);
      if (!g) groups.set(root, (g = { kind: entry.kind, items: [], ids: { mal: new Set(), kitsu: new Set(), anilist: new Set() } }));
      g.items.push({ account, entry });
      for (const [site, id] of ids) g.ids[site].add(id);
    }
  }
  return [...groups.values()];
}

const namesOf = (g: Group): string[] => [
  ...new Set(
    g.items
      .flatMap(({ entry: e }) => [e.title, e.english, ...e.alt])
      .map(normTitle)
      .filter(Boolean),
  ),
];
const formatOf = (g: Group): string => g.items.find((i) => i.entry.format)?.entry.format ?? '';
const yearOf = (g: Group): number | null => g.items.find((i) => i.entry.year !== null)?.entry.year ?? null;

/** What names a title wherever it's met again: its MyAnimeList id, or failing that Kitsu's, or AniList's. */
function nameOf(g: Group): string {
  for (const site of ORDER) if (g.ids[site].size) return `${LETTER[site]}${[...g.ids[site]].sort()[0]}`;
  return '';
}

function side(g: Group): MatchSide {
  const e = g.items[0].entry;
  return { site: e.site, siteId: e.siteId, slug: e.slug, title: e.title, format: formatOf(g), year: yearOf(g) };
}

/** No site has an id for both: if one did, they would be two of its titles. */
const couldBeOne = (a: Group, b: Group): boolean => a !== b && a.kind === b.kind && ORDER.every((s) => !a.ids[s].size || !b.ids[s].size);

interface Candidate {
  a: Group;
  b: Group;
  sure: boolean;
  score: number;
}

/** Pairs of a title with no MyAnimeList id and another whose names say they may be the same. */
function candidates(groups: Group[]): Candidate[] {
  const open = groups.filter((g) => g.ids.mal.size === 0);
  if (!open.length) return [];

  const names = new Map<Group, string[]>();
  const byName = new Map<string, Group[]>();
  const byYear = new Map<string, Group[]>();
  const add = (map: Map<string, Group[]>, key: string, g: Group) => {
    const at = map.get(key);
    if (at) at.push(g);
    else map.set(key, [g]);
  };
  const place = new Map(groups.map((g, i) => [g, i]));
  for (const g of groups) {
    // One with an id on every site can't be anything else.
    if (ORDER.every((s) => g.ids[s].size)) continue;
    const mine = namesOf(g);
    names.set(g, mine);
    for (const n of mine) add(byName, `${g.kind}:${n}`, g);
    const y = yearOf(g);
    if (y !== null) add(byYear, `${g.kind}:${y}`, g);
  }

  const out: Candidate[] = [];
  for (const a of open) {
    const mine = names.get(a) ?? namesOf(a);
    const format = formatOf(a);
    const year = yearOf(a);
    // Two with no MyAnimeList id meet twice: taken once.
    const fits = (b: Group) => couldBeOne(a, b) && (b.ids.mal.size > 0 || place.get(a)! < place.get(b)!) && formatsAgree(a.kind, format, formatOf(b));

    // The same name.
    const same = new Set(mine.flatMap((n) => byName.get(`${a.kind}:${n}`) ?? []));
    let found = false;
    for (const b of same) {
      if (!fits(b)) continue;
      const other = yearOf(b);
      const known = year !== null && other !== null;
      // Years apart, it's another thing that goes by the name (a remake, or just a common word).
      if (known && Math.abs(year - other) > 1) continue;
      out.push({ a, b, sure: known, score: 1 });
      found = true;
    }
    if (found || year === null) continue;

    // A near name: only among those that start within a year, have a format that agrees and the same numbers.
    let best: Candidate | null = null;
    for (const y of [year - 1, year, year + 1]) {
      for (const b of byYear.get(`${a.kind}:${y}`) ?? []) {
        if (!fits(b)) continue;
        let score = 0;
        for (const x of mine) {
          if (x.length < 4) continue;
          for (const z of names.get(b)!) {
            if (z.length < 4 || mostAlike(x.length, z.length) < NEAR || numbersIn(x) !== numbersIn(z)) continue;
            score = Math.max(score, similarity(x, z));
          }
        }
        if (score >= NEAR && score > (best?.score ?? 0)) best = { a, b, sure: false, score };
      }
    }
    if (best) out.push(best);
  }
  return out;
}

const RANK: Record<Status, number> = { completed: 4, current: 3, on_hold: 2, dropped: 1, planned: 0 };

/** Of two entries an account has for one title (a site listing it twice), the one that says more. */
function better(a: Entry, b: Entry): Entry {
  if ((a.score !== null) !== (b.score !== null)) return a.score !== null ? a : b;
  if (RANK[a.status] !== RANK[b.status]) return RANK[a.status] > RANK[b.status] ? a : b;
  return b.progress > a.progress ? b : a;
}

const union = (lists: string[][]): string[] => [...new Set(lists.flat())].sort((x, y) => x.localeCompare(y));

/** The key a title's details from Kitsu are kept under, when it's on no Kitsu list ('' when no id Kitsu can look up). */
export function detailKey(row: Pick<Row, 'kind' | 'malId' | 'anilistId'>): string {
  if (row.malId !== null) return `${row.kind}:m${row.malId}`;
  return row.anilistId !== null ? `${row.kind}:a${row.anilistId}` : '';
}

function toRow(g: Group, match: TitleMatch | null, details: Record<string, Info | null>): Row {
  const entries = g.items.map((i) => i.entry);
  const from = (site: Site) => entries.find((e) => e.site === site);
  const [mal, kitsu, anilist] = ORDER.map(from);
  // MyAnimeList's names when it has the title, so a row reads the same whoever's list it came from.
  const lead = mal ?? anilist ?? kitsu!;
  const malId = mal?.malId ?? entries.find((e) => e.malId !== null)?.malId ?? null;
  const anilistId = anilist?.anilistId ?? entries.find((e) => e.anilistId !== null)?.anilistId ?? null;
  const cells: Record<string, Entry> = {};
  for (const { account, entry } of g.items) cells[account] = cells[account] ? better(cells[account], entry) : entry;

  // Genres from every site that has it; themes, studios, the magazine and the age rating in Kitsu's words alone, from
  // a Kitsu list or looked up (`details`), so they read the same for every title. (MyAnimeList's "PG-13" is Kitsu's
  // "PG": counted side by side, they would split one group in two.)
  const infos = entries.map((e) => e.info);
  const looked = (kitsu ? null : details[detailKey({ kind: g.kind, malId, anilistId })]) ?? emptyInfo();
  const kitsuSays = kitsu?.info ?? looked;
  return {
    key: `${g.kind}:${nameOf(g)}`,
    kind: g.kind,
    title: lead.title,
    // An English name from another site's entry, unless it only repeats this title.
    english: [lead, ...entries].map((e) => e.english).find((name) => name && normTitle(name) !== normTitle(lead.title)) ?? '',
    hay: namesOf(g).join(' | '),
    format: lead.format || formatOf(g),
    year: lead.year ?? yearOf(g),
    malId,
    anilistId,
    kitsu: kitsu ? { siteId: kitsu.siteId, slug: kitsu.slug } : null,
    cells,
    match,
    genres: union([...infos.map((i) => i.genres), looked.genres]),
    themes: union([...infos.map((i) => i.themes), looked.themes]),
    demo: union([...infos.map((i) => i.demo), looked.demo]),
    studios: union([kitsuSays.studios]),
    magazine: kitsuSays.magazine,
    rating: kitsuSays.rating,
    siteScore: mal?.info.siteScore ?? anilist?.info.siteScore ?? kitsuSays.siteScore,
  };
}

/**
 * The table's rows, and the pairs matched or suggested by name. `decisions`: the answers given so far, by a pair's
 * key. `details`: what Kitsu said of titles that are on no Kitsu list, by detailKey.
 */
export function buildRows(
  lists: AccountData[],
  decisions: Record<string, Decision> = {},
  details: Record<string, Info | null> = {},
): { rows: Row[]; matches: TitleMatch[] } {
  const groups = groupById(lists);
  const matches: TitleMatch[] = [];
  const joined = new Map<Group, { with: Group; match: TitleMatch }>();
  const taken = new Set<Group>();

  // The surest first; each title pairs once.
  const found = candidates(groups).sort((x, y) => Number(y.sure) - Number(x.sure) || y.score - x.score);
  for (const c of found) {
    const key = `${c.a.kind}:${nameOf(c.a)}:${nameOf(c.b)}`;
    const decision = decisions[key] ?? null;
    const match: TitleMatch = { key, kind: c.a.kind, a: side(c.a), b: side(c.b), sure: c.sure, score: c.score, decision, applied: false };
    if (decision === 'different') {
      // Listed, so the answer can be changed, and leaves both free for another pair.
      matches.push(match);
      continue;
    }
    if (taken.has(c.a) || taken.has(c.b)) continue;
    taken.add(c.a).add(c.b);
    match.applied = c.sure || decision === 'same';
    matches.push(match);
    if (match.applied) joined.set(c.a, { with: c.b, match });
  }

  const absorbed = new Set([...joined.values()].map((j) => j.with));
  const rows: Row[] = [];
  for (const g of groups) {
    if (absorbed.has(g)) continue;
    const j = joined.get(g);
    if (!j) {
      rows.push(toRow(g, null, details));
      continue;
    }
    const both: Group = {
      kind: g.kind,
      items: [...j.with.items, ...g.items],
      ids: {
        mal: new Set([...j.with.ids.mal, ...g.ids.mal]),
        kitsu: new Set([...j.with.ids.kitsu, ...g.ids.kitsu]),
        anilist: new Set([...j.with.ids.anilist, ...g.ids.anilist]),
      },
    };
    rows.push(toRow(both, j.match, details));
  }

  // Kitsu spells some studios and magazines two ways ("AlphaPolis" and "Alphapolis"): each as it's spelled most.
  const spellings = new Map<string, Map<string, number>>();
  for (const row of rows) {
    for (const name of [...row.studios, row.magazine]) {
      if (!name) continue;
      const lower = name.toLowerCase();
      const seen = spellings.get(lower) ?? spellings.set(lower, new Map()).get(lower)!;
      seen.set(name, (seen.get(name) ?? 0) + 1);
    }
  }
  const spelled = (name: string): string => {
    const seen = spellings.get(name.toLowerCase());
    return seen && seen.size > 1 ? [...seen].sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0]))[0][0] : name;
  };
  for (const row of rows) {
    row.studios = [...new Set(row.studios.map(spelled))];
    row.magazine = spelled(row.magazine);
  }
  return { rows, matches };
}

/** The titles Kitsu hasn't been asked about yet: on no Kitsu list, and with an id it can look up. Most shared first. */
export function wantDetails(rows: Row[], details: Record<string, Info | null>): Row[] {
  return rows.filter((r) => !r.kitsu && detailKey(r) && !(detailKey(r) in details)).sort((a, b) => Object.keys(b.cells).length - Object.keys(a.cells).length);
}
