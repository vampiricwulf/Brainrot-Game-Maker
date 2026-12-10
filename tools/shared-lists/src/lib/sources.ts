// Reading an account's lists from MyAnimeList, Kitsu and AniList.
//
// - Kitsu: its public API (kitsu.app/api/edge), open to web pages. Each title comes with Kitsu's own table of what it
//   is on other sites, MyAnimeList among them.
// - MyAnimeList: the list its own list pages load (…/animelist/Name/load.json), 300 titles a request. It answers
//   without a key, but not to a web page on another site (no CORS headers): the desktop app reads it natively.
// - Kitsu again, for a title that is only on MyAnimeList lists: its themes and studios, looked up by its MyAnimeList
//   id, so every title has the same details whichever site's list it came from.
// - AniList: its public API (graphql.anilist.co), open to web pages, 30 requests a minute. A whole list comes in one
//   request, each title with its MyAnimeList id. It is also asked which MyAnimeList id an AniList id is, for a Kitsu
//   title Kitsu has an AniList id for but no MyAnimeList one.
import { formatName } from './titles';
import { emptyInfo, SITE_NAME, STATUSES, type Account, type Entry, type Info, type Kind, type Status } from './types';

export type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

export interface Net {
  /** The page's own fetch: only sites that allow other sites' pages answer it. */
  page: Fetch;
  /** The desktop app's fetch, which any site answers; null in a browser. */
  native: Fetch | null;
  wait(ms: number): Promise<void>;
}

/** A read that failed, said in plain words for the account's row. */
export class SourceError extends Error {}

const MAL_PAGE = 300;
/** Between two requests for one MyAnimeList list. */
const MAL_GAP = 400;
const KITSU = 'https://kitsu.app/api/edge';
const ANILIST = 'https://graphql.anilist.co';
/** (A page of 500 Kitsu anime with their categories and studios is a few MB.) */
const TIMEOUT = 60_000;

async function getJson(fetch: Fetch, url: string, site: string, init: RequestInit = {}): Promise<{ status: number; data: unknown }> {
  let res: Response;
  try {
    res = await fetch(url, { ...init, signal: AbortSignal.timeout(TIMEOUT) });
  } catch (e) {
    throw new SourceError(`${site} couldn’t be reached (${(e as Error)?.message || e}). Check the connection and refresh.`);
  }
  let data: unknown = null;
  try {
    data = await res.json();
  } catch {
    if (res.ok) throw new SourceError(`${site} sent something that isn’t a list. Refresh in a minute.`);
  }
  return { status: res.status, data };
}

// MyAnimeList

const MAL_STATUS: Record<number, Status> = { 1: 'current', 2: 'completed', 3: 'on_hold', 4: 'dropped', 6: 'planned' };

/** The year of "10-20-99" (month, day, two digits of the year; "00" for an unknown month or day). */
export function malYear(date: unknown, now = new Date()): number | null {
  const m = /^(\d\d)-(\d\d)-(\d\d)$/.exec(String(date ?? ''));
  if (!m || (m[1] === '00' && m[2] === '00' && m[3] === '00')) return null;
  const yy = Number(m[3]);
  // Two digits: a title announced for a year or two from now is this century's, anything later is last century's.
  return yy <= (now.getFullYear() % 100) + 3 ? 2000 + yy : 1900 + yy;
}

type Json = Record<string, unknown>;
const text = (v: unknown): string => (v === null || v === undefined ? '' : String(v));
const count = (v: unknown): number => (Number.isFinite(Number(v)) && Number(v) > 0 ? Math.floor(Number(v)) : 0);

const names = (v: unknown): string[] => (Array.isArray(v) ? v.map((x) => text((x as Json | null)?.name)).filter(Boolean) : []);

/** One row of load.json. (A title that is all digits, like "86", comes as a number.) */
export function malEntry(row: Json, kind: Kind): Entry | null {
  const anime = kind === 'anime';
  const id = Number(row[`${kind}_id`]);
  const status = MAL_STATUS[Number(row.status)];
  if (!Number.isInteger(id) || id <= 0 || !status) return null;
  const title = text(row[`${kind}_title`]);
  const english = text(row[anime ? 'anime_title_eng' : 'manga_english']);
  const score = Number(row.score);
  return {
    kind,
    site: 'mal',
    siteId: String(id),
    malId: id,
    anilistId: null,
    title,
    english: english !== title ? english : '',
    alt: [],
    format: formatName(row[`${kind}_media_type_string`]),
    year: malYear(row[`${kind}_start_date_string`]),
    status,
    score: score > 0 ? score : null,
    progress: count(row[anime ? 'num_watched_episodes' : 'num_read_chapters']),
    total: count(row[anime ? 'anime_num_episodes' : 'manga_num_chapters']) || null,
    info: {
      ...emptyInfo(),
      genres: names(row.genres),
      demo: names(row.demographics),
      rating: anime ? text(row.anime_mpaa_rating_string) : '',
      siteScore: Number(row[`${kind}_score_val`]) > 0 ? Number(row[`${kind}_score_val`]) : null,
    },
  };
}

export async function fetchMal(name: string, kind: Kind, net: Net, progress: (said: string) => void = () => {}): Promise<Entry[]> {
  const site = SITE_NAME.mal;
  const fetch = net.native ?? net.page;
  const out: Entry[] = [];
  for (let offset = 0; ; offset += MAL_PAGE) {
    if (offset) await net.wait(MAL_GAP);
    const url = `https://myanimelist.net/${kind}list/${encodeURIComponent(name)}/load.json?offset=${offset}&status=7`;
    let got: Awaited<ReturnType<typeof getJson>>;
    try {
      got = await getJson(fetch, url, site);
    } catch (e) {
      // A browser refuses the answer (MyAnimeList sends no CORS headers), which looks like any failed request.
      if (!net.native) throw new SourceError(`${site} doesn’t let web pages read lists. Use the desktop app (Shared Lists.exe) for ${site} accounts.`);
      throw e;
    }
    if (got.status === 400 || got.status === 404) {
      throw new SourceError(`${site} has no public ${kind} list for “${name}”. Check the spelling; a private list can’t be read.`);
    }
    if (got.status !== 200 || !Array.isArray(got.data)) {
      throw new SourceError(`${site} refused the request (HTTP ${got.status}). It may be busy or limiting requests: refresh in a minute.`);
    }
    for (const row of got.data) {
      const e = row && typeof row === 'object' ? malEntry(row as Json, kind) : null;
      if (e) out.push(e);
    }
    progress(`${out.length} ${kind}`);
    if (got.data.length < MAL_PAGE) return out;
  }
}

// Kitsu

interface Resource {
  id: string;
  type: string;
  attributes?: Json;
  relationships?: Record<string, { data?: { type: string; id: string } | { type: string; id: string }[] | null }>;
}
interface Doc {
  data?: Resource[];
  included?: Resource[];
  links?: { next?: string };
  errors?: { title?: string; detail?: string }[];
}

const KITSU_HEADERS = { Accept: 'application/vnd.api+json' };

async function kitsuGet(net: Net, url: string): Promise<Doc> {
  const site = SITE_NAME.kitsu;
  const { status, data } = await getJson(net.page, url, site, { headers: KITSU_HEADERS });
  const doc = (data ?? {}) as Doc;
  if (status !== 200 || !Array.isArray(doc.data)) {
    const why = doc.errors?.[0]?.detail ?? doc.errors?.[0]?.title;
    throw new SourceError(`${site} refused the request (HTTP ${status}${why ? `: ${why}` : ''}). Refresh in a minute.`);
  }
  return doc;
}

/**
 * The user a name means: by the name in its profile's address, by its number (a profile with no name of its own has
 * the number in its address), or failing those by the name it shows.
 */
export async function kitsuUser(name: string, net: Net): Promise<{ id: string; display: string }> {
  for (const by of /^\d+$/.test(name) ? ['slug', 'id', 'name'] : ['slug', 'name']) {
    const q = new URLSearchParams({ [`filter[${by}]`]: name, 'fields[users]': 'name,slug' });
    const doc = await kitsuGet(net, `${KITSU}/users?${q}`);
    const user = doc.data?.[0];
    if (user) return { id: user.id, display: text(user.attributes?.name) || name };
  }
  throw new SourceError(`${SITE_NAME.kitsu} has no user called “${name}”. Check the spelling (the name in the profile’s address).`);
}

/** Kitsu's categories that are MyAnimeList's genres, by MyAnimeList's names. */
const GENRES: Record<string, string> = {
  Action: 'Action',
  Adventure: 'Adventure',
  Comedy: 'Comedy',
  Drama: 'Drama',
  Ecchi: 'Ecchi',
  Fantasy: 'Fantasy',
  Horror: 'Horror',
  Mystery: 'Mystery',
  Romance: 'Romance',
  'Science Fiction': 'Sci-Fi',
  'Slice of Life': 'Slice of Life',
  Sports: 'Sports',
  Supernatural: 'Supernatural',
  Thriller: 'Suspense',
  Cooking: 'Gourmet',
  Yaoi: 'Boys Love',
  'Shounen Ai': 'Boys Love',
  Yuri: 'Girls Love',
  'Shoujo Ai': 'Girls Love',
};
const DEMOGRAPHICS = ['Kids', 'Shounen', 'Shoujo', 'Seinen', 'Josei'];
/** Categories that say nothing of a title: the headings the rest sit under, and what nearly every title has. */
const NOT_THEMES = new Set([
  'Themes',
  'Elements',
  'Setting',
  'Dynamic',
  'Content Indicators',
  'Target Demographics',
  'Earth',
  'Asia',
  'Plot Continuity',
  'Stereotypes',
  'Tone Changes',
  'Anime Influenced',
]);

type Included = Map<string, Resource>;
const refs = (r: Resource | undefined, rel: string): { type: string; id: string }[] => {
  const data = r?.relationships?.[rel]?.data;
  return Array.isArray(data) ? data : data ? [data] : [];
};

/** What Kitsu says a title is: its categories (sorted into genres, demographics and themes), studios and the rest. */
export function kitsuInfo(media: Resource, included: Included, kind: Kind): Info {
  const m = media.attributes ?? {};
  const info = emptyInfo();
  for (const ref of refs(media, 'categories')) {
    const title = text(included.get(`categories:${ref.id}`)?.attributes?.title).trim();
    if (!title || NOT_THEMES.has(title)) continue;
    const list = GENRES[title] ? info.genres : DEMOGRAPHICS.includes(title) ? info.demo : info.themes;
    const value = GENRES[title] ?? title;
    if (!list.includes(value)) list.push(value);
  }
  for (const ref of refs(media, 'animeProductions')) {
    const made = included.get(`animeProductions:${ref.id}`);
    if (made?.attributes?.role !== 'studio') continue;
    const studio = text(included.get(`producers:${refs(made, 'producer')[0]?.id}`)?.attributes?.name).trim();
    if (studio && !info.studios.includes(studio)) info.studios.push(studio);
  }
  info.magazine = kind === 'manga' ? text(m.serialization).trim() : '';
  info.rating = text(m.ageRating);
  const average = Number(m.averageRating);
  info.siteScore = average > 0 ? Math.round(average) / 10 : null;
  return info;
}

/** Asked of Kitsu for a title's details, with its list entry or on its own. */
const detailFields = (kind: Kind): Record<string, string> => ({
  'fields[categories]': 'title',
  ...(kind === 'anime' ? { 'fields[animeProductions]': 'role,producer', 'fields[producers]': 'name' } : {}),
});
const DETAIL_ATTRS: Record<Kind, string> = {
  anime: 'ageRating,averageRating,categories,animeProductions',
  manga: 'ageRating,averageRating,serialization,categories',
};
const detailIncludes = (kind: Kind, under = ''): string => [`${under}categories`, ...(kind === 'anime' ? [`${under}animeProductions.producer`] : [])].join(',');

/** Kitsu's names for a title that are worth keeping: romanised, English, and the original's. */
const ROMAJI = ['en_jp', 'en_kr', 'en_cn'];
const ENGLISH = ['en', 'en_us'];
const NATIVE = ['ja_jp', 'ko_kr', 'zh_cn'];

export function kitsuEntry(entry: Resource, media: Resource, included: Included, kind: Kind): Entry | null {
  const mappings = refs(media, 'mappings')
    .map((r) => included.get(`mappings:${r.id}`)?.attributes)
    .filter((x): x is Json => !!x);
  const a = entry.attributes ?? {};
  const m = media.attributes ?? {};
  const status = text(a.status) as Status;
  if (!STATUSES.includes(status)) return null;
  const titles = (m.titles ?? {}) as Record<string, unknown>;
  const first = (keys: string[]) => keys.map((k) => text(titles[k])).find(Boolean) ?? '';
  const canonical = text(m.canonicalTitle);
  const title = first(ROMAJI) || canonical || first(ENGLISH) || first(NATIVE);
  if (!title) return null;
  const english = first(ENGLISH);
  const others = [
    canonical,
    ...[...ROMAJI, ...ENGLISH, ...NATIVE].map((k) => text(titles[k])),
    ...(Array.isArray(m.abbreviatedTitles) ? m.abbreviatedTitles.map(text) : []),
  ];
  const site = (name: string) => {
    const id = Number(mappings.find((x) => x.externalSite === `${name}/${kind}`)?.externalId);
    return Number.isInteger(id) && id > 0 ? id : null;
  };
  const rating = Number(a.ratingTwenty);
  const year = /^(\d{4})-/.exec(text(m.startDate));
  return {
    kind,
    site: 'kitsu',
    siteId: media.id,
    malId: site('myanimelist'),
    anilistId: site('anilist'),
    title,
    english: english !== title ? english : '',
    alt: [...new Set(others.filter((t) => t && t !== title && t !== english))],
    format: formatName(m.subtype),
    year: year ? Number(year[1]) : null,
    status,
    score: rating > 0 ? rating / 2 : null,
    progress: count(a.progress),
    total: count(m[kind === 'anime' ? 'episodeCount' : 'chapterCount']) || null,
    slug: text(m.slug) || undefined,
    info: kitsuInfo(media, included, kind),
  };
}

export async function fetchKitsu(userId: string, kind: Kind, net: Net, progress: (said: string) => void = () => {}): Promise<Entry[]> {
  const q = new URLSearchParams({
    'filter[userId]': userId,
    'filter[kind]': kind,
    include: `${kind},${kind}.mappings,${detailIncludes(kind, `${kind}.`)}`,
    'fields[libraryEntries]': `status,ratingTwenty,progress,${kind}`,
    [`fields[${kind}]`]: `canonicalTitle,titles,abbreviatedTitles,subtype,startDate,slug,${kind === 'anime' ? 'episodeCount' : 'chapterCount'},mappings,${DETAIL_ATTRS[kind]}`,
    'fields[mappings]': 'externalSite,externalId',
    ...detailFields(kind),
    'page[limit]': '500',
  });
  const out: Entry[] = [];
  let url: string | undefined = `${KITSU}/library-entries?${q}`;
  // (A list of 20,000 titles is 40 pages: more than that is a loop.)
  for (let page = 0; url && page < 100; page++) {
    // Only ever Kitsu's own next page.
    if (!url.startsWith(`${KITSU}/`)) break;
    const doc: Doc = await kitsuGet(net, url);
    const included = new Map((doc.included ?? []).map((r) => [`${r.type}:${r.id}`, r]));
    for (const entry of doc.data ?? []) {
      const ref = entry.relationships?.[kind]?.data;
      const media = ref && !Array.isArray(ref) ? included.get(`${kind}:${ref.id}`) : undefined;
      if (!media) continue;
      const e = kitsuEntry(entry, media, included, kind);
      if (e) out.push(e);
    }
    progress(`${out.length} ${kind}`);
    url = doc.links?.next;
  }
  return out;
}

/** How many titles Kitsu takes in one request for these, and how many requests run at once. */
const DETAIL_PAGE = 20;
const DETAIL_LANES = 3;

/**
 * What Kitsu says of titles known only by another site's ids (titles on no Kitsu list here): each id's details, or
 * null when Kitsu doesn't have the title. `told`: called with each batch of ids as it's done.
 */
export async function kitsuDetails(
  from: 'myanimelist' | 'anilist',
  ids: number[],
  kind: Kind,
  net: Net,
  told: (found: Map<number, Info | null>) => void = () => {},
): Promise<void> {
  const pages: number[][] = [];
  for (let i = 0; i < ids.length; i += DETAIL_PAGE) pages.push(ids.slice(i, i + DETAIL_PAGE));

  const one = async (ids: number[]) => {
    // Which Kitsu title each id is… (Kitsu says which only when the title is asked for along with it.)
    const q = new URLSearchParams({
      'filter[externalSite]': `${from}/${kind}`,
      'filter[externalId]': ids.join(','),
      include: 'item',
      'fields[mappings]': 'externalId,item',
      [`fields[${kind}]`]: 'slug',
      'page[limit]': String(DETAIL_PAGE),
    });
    const mapped = await kitsuGet(net, `${KITSU}/mappings?${q}`);
    const kitsuId = new Map<number, string>();
    for (const m of mapped.data ?? []) {
      const item = refs(m, 'item')[0];
      if (item?.type === kind) kitsuId.set(Number(m.attributes?.externalId), item.id);
    }
    // …then what those are.
    const infos = new Map<string, Info>();
    if (kitsuId.size) {
      const d = new URLSearchParams({
        'filter[id]': [...new Set(kitsuId.values())].join(','),
        include: detailIncludes(kind),
        [`fields[${kind}]`]: DETAIL_ATTRS[kind],
        ...detailFields(kind),
        'page[limit]': String(DETAIL_PAGE),
      });
      const doc = await kitsuGet(net, `${KITSU}/${kind}?${d}`);
      const included: Included = new Map((doc.included ?? []).map((r) => [`${r.type}:${r.id}`, r]));
      for (const media of doc.data ?? []) infos.set(media.id, kitsuInfo(media, included, kind));
    }
    told(new Map(ids.map((id) => [id, infos.get(kitsuId.get(id) ?? '') ?? null])));
  };

  let next = 0;
  const lane = async () => {
    while (next < pages.length) await one(pages[next++]);
  };
  await Promise.all(Array.from({ length: DETAIL_LANES }, lane));
}

// AniList

interface AniListAnswer {
  data?: { MediaListCollection?: Json | null; Page?: { media?: { id?: number; idMal?: number | null }[] } } | null;
  errors?: { message?: string; status?: number }[];
}

async function anilistAsk(net: Net, query: string, variables: Json = {}): Promise<{ status: number; answer: AniListAnswer }> {
  const { status, data } = await getJson(net.page, ANILIST, SITE_NAME.anilist, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ query, variables }),
  });
  if (status === 429) throw new SourceError(`${SITE_NAME.anilist} is limiting requests (30 a minute). Refresh in a minute.`);
  return { status, answer: (data ?? {}) as AniListAnswer };
}

const ANILIST_STATUS: Record<string, Status> = {
  CURRENT: 'current',
  REPEATING: 'current',
  COMPLETED: 'completed',
  PAUSED: 'on_hold',
  DROPPED: 'dropped',
  PLANNING: 'planned',
};
/** AniList's genres that MyAnimeList names another way, and the ones that are themes by Kitsu's names. */
const ANILIST_GENRE: Record<string, string> = { Thriller: 'Suspense' };
const ANILIST_THEME: Record<string, string> = { Psychological: 'Psychological', Mecha: 'Mecha', 'Mahou Shoujo': 'Magical Girl', Music: 'Music' };

const LIST_QUERY = `query($name:String,$type:MediaType,$chunk:Int){MediaListCollection(userName:$name,type:$type,chunk:$chunk,perChunk:500){hasNextChunk user{name} lists{isCustomList entries{status score(format:POINT_10_DECIMAL) progress media{id idMal title{romaji english native} synonyms format countryOfOrigin startDate{year} episodes chapters genres tags{name category} averageScore}}}}}`;

/** One entry of an AniList list. (Its themes and studios come from Kitsu, like a MyAnimeList title's: one set of names for all.) */
export function anilistEntry(row: Json, kind: Kind): Entry | null {
  const media = (row.media ?? {}) as Json;
  const id = Number(media.id);
  const status = ANILIST_STATUS[text(row.status)];
  const titles = (media.title ?? {}) as Json;
  const title = text(titles.romaji) || text(titles.english) || text(titles.native);
  if (!Number.isInteger(id) || id <= 0 || !status || !title) return null;
  const english = text(titles.english);
  const malId = Number(media.idMal);
  const score = Number(row.score);
  const year = Number((media.startDate as Json | null)?.year);
  const country = text(media.countryOfOrigin);
  // A comic is "MANGA" wherever it's from: Korea's and China's by their own names, as the other sites have them.
  const format =
    media.format === 'MANGA' && country === 'KR'
      ? 'Manhwa'
      : media.format === 'MANGA' && (country === 'CN' || country === 'TW')
        ? 'Manhua'
        : formatName(media.format);
  const genres = Array.isArray(media.genres) ? media.genres.map(text) : [];
  const tags = Array.isArray(media.tags) ? (media.tags as Json[]) : [];
  const average = Number(media.averageScore);
  return {
    kind,
    site: 'anilist',
    siteId: String(id),
    malId: Number.isInteger(malId) && malId > 0 ? malId : null,
    anilistId: id,
    title,
    english: english !== title ? english : '',
    alt: [
      ...new Set([text(titles.native), ...(Array.isArray(media.synonyms) ? media.synonyms.map(text) : [])].filter((t) => t && t !== title && t !== english)),
    ].slice(0, 12),
    format,
    year: Number.isInteger(year) && year > 0 ? year : null,
    status,
    score: score > 0 ? score : null,
    progress: count(row.progress),
    total: count(media[kind === 'anime' ? 'episodes' : 'chapters']) || null,
    info: {
      ...emptyInfo(),
      genres: [...new Set(genres.filter((g) => g && !ANILIST_THEME[g]).map((g) => ANILIST_GENRE[g] ?? g))],
      themes: genres.map((g) => ANILIST_THEME[g]).filter(Boolean),
      demo: tags.filter((t) => t.category === 'Demographic' && DEMOGRAPHICS.includes(text(t.name))).map((t) => text(t.name)),
      siteScore: average > 0 ? average / 10 : null,
    },
  };
}

export async function fetchAniList(
  name: string,
  kind: Kind,
  net: Net,
  progress: (said: string) => void = () => {},
): Promise<{ display: string; entries: Entry[] }> {
  const site = SITE_NAME.anilist;
  const seen = new Map<string, Entry>();
  let display = name;
  // (500 a request: 40 would be a list of 20,000.)
  for (let chunk = 1; chunk <= 40; chunk++) {
    if (chunk > 1) await net.wait(700);
    const { status, answer } = await anilistAsk(net, LIST_QUERY, { name, type: kind.toUpperCase(), chunk });
    const lists = answer.data?.MediaListCollection;
    if (!lists) {
      const why = answer.errors?.[0]?.message ?? '';
      if (status === 404 || /not found/i.test(why)) throw new SourceError(`${site} has no user called “${name}”. Check the spelling.`);
      if (/private/i.test(why)) throw new SourceError(`“${name}”’s ${site} profile is private, so its lists can’t be read.`);
      throw new SourceError(`${site} refused the request (HTTP ${status}${why ? `: ${why}` : ''}). Refresh in a minute.`);
    }
    display = text((lists.user as Json | null)?.name) || display;
    for (const list of Array.isArray(lists.lists) ? (lists.lists as Json[]) : []) {
      // A custom list repeats entries the status lists already have.
      if (list.isCustomList) continue;
      for (const row of Array.isArray(list.entries) ? (list.entries as Json[]) : []) {
        const e = anilistEntry(row, kind);
        if (e && !seen.has(e.siteId)) seen.set(e.siteId, e);
      }
    }
    progress(`${seen.size} ${kind}`);
    if (!lists.hasNextChunk) break;
  }
  return { display, entries: [...seen.values()] };
}

/** AniList ids → MyAnimeList ids, for the ones AniList has one for. 50 a request. */
export async function anilistToMal(ids: number[], kind: Kind, net: Net): Promise<Map<number, number>> {
  const out = new Map<number, number>();
  const wanted = [...new Set(ids)].filter((n) => Number.isInteger(n) && n > 0);
  for (let i = 0; i < wanted.length; i += 50) {
    if (i) await net.wait(700);
    const query = `{Page(perPage:50){media(id_in:[${wanted.slice(i, i + 50).join(',')}],type:${kind.toUpperCase()}){id idMal}}}`;
    const { status, answer } = await anilistAsk(net, query);
    const media = answer.data?.Page?.media;
    if (status !== 200 || !Array.isArray(media)) throw new SourceError(`AniList refused the request (HTTP ${status}).`);
    for (const m of media) if (Number.isInteger(m.id) && Number.isInteger(m.idMal) && m.idMal! > 0) out.set(m.id!, m.idMal!);
  }
  return out;
}

// An account

export interface Fetched {
  display: string;
  entries: Entry[];
  note: string;
}

/** Both of an account's lists, read afresh. Throws a SourceError when either can't be read. */
export async function fetchAccount(account: Account, net: Net, progress: (said: string) => void = () => {}): Promise<Fetched> {
  if (account.site === 'mal') {
    const anime = await fetchMal(account.name, 'anime', net, progress);
    await net.wait(MAL_GAP);
    const manga = await fetchMal(account.name, 'manga', net, (said) => progress(`${anime.length} anime, ${said}`));
    return { display: account.name, entries: [...anime, ...manga], note: '' };
  }

  if (account.site === 'anilist') {
    const anime = await fetchAniList(account.name, 'anime', net, progress);
    await net.wait(700);
    const manga = await fetchAniList(account.name, 'manga', net, (said) => progress(`${anime.entries.length} anime, ${said}`));
    return { display: anime.display, entries: [...anime.entries, ...manga.entries], note: '' };
  }

  const user = await kitsuUser(account.name, net);
  const said: Record<Kind, string> = { anime: '', manga: '' };
  const tell = (kind: Kind) => (now: string) => {
    said[kind] = now;
    progress([said.anime, said.manga].filter(Boolean).join(', '));
  };
  const [anime, manga] = await Promise.all([fetchKitsu(user.id, 'anime', net, tell('anime')), fetchKitsu(user.id, 'manga', net, tell('manga'))]);

  // What Kitsu has no MyAnimeList id for, AniList may.
  let note = '';
  for (const list of [anime, manga]) {
    const unknown = list.filter((e) => e.malId === null && e.anilistId !== null);
    if (!unknown.length) continue;
    progress(`Asking AniList about ${unknown.length} ${list[0].kind}`);
    try {
      const found = await anilistToMal(
        unknown.map((e) => e.anilistId!),
        list[0].kind,
        net,
      );
      for (const e of unknown) {
        const id = found.get(e.anilistId!);
        if (id) Object.assign(e, { malId: id, via: 'anilist' });
      }
    } catch {
      note = 'AniList couldn’t be asked, so a few titles may not be matched to MyAnimeList’s. Refresh to try again.';
    }
  }
  return { display: user.display, entries: [...anime, ...manga], note };
}
