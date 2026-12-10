// What the tool knows of an account's list, in one shape for both sites.

export type Site = 'mal' | 'kitsu' | 'anilist';
export type Kind = 'anime' | 'manga';
export type Status = 'current' | 'completed' | 'on_hold' | 'dropped' | 'planned';

export const SITES: Site[] = ['mal', 'kitsu', 'anilist'];
export const KINDS: Kind[] = ['anime', 'manga'];
export const STATUSES: Status[] = ['current', 'completed', 'on_hold', 'dropped', 'planned'];

export const SITE_NAME: Record<Site, string> = { mal: 'MyAnimeList', kitsu: 'Kitsu', anilist: 'AniList' };
/** As a column's heading or a link has room for. */
export const SITE_SHORT: Record<Site, string> = { mal: 'MAL', kitsu: 'Kitsu', anilist: 'AniList' };

export interface Account {
  site: Site;
  /** As the site's addresses spell it (MyAnimeList's or AniList's user name; Kitsu's slug, or its number for a profile without one). */
  name: string;
}

/** One account, however its name's letters are cased. */
export const accountKey = (a: Account): string => `${a.site}:${a.name.toLowerCase()}`;

/** What a site says a title is, beyond its names: what accounts can have in common besides the title itself. */
export interface Info {
  /** Broad genres, by MyAnimeList's names for them ("Sci-Fi", "Slice of Life"). */
  genres: string[];
  /** Kitsu's finer categories: themes, elements and settings ("Isekai", "School Life", "Mecha"). */
  themes: string[];
  /** Shounen, Seinen, Shoujo, Josei, Kids. */
  demo: string[];
  /** An anime's animation studios. */
  studios: string[];
  /** The magazine a manga runs in ('' unknown). */
  magazine: string;
  /** The site's age rating ('' unknown): MyAnimeList's G, PG, PG-13, R, R+, Rx; Kitsu's G, PG, R, R18. */
  rating: string;
  /** The site's own average score for it, out of 10. */
  siteScore: number | null;
}

export const emptyInfo = (): Info => ({ genres: [], themes: [], demo: [], studios: [], magazine: '', rating: '', siteScore: null });

/** One title on one account's list. */
export interface Entry {
  kind: Kind;
  site: Site;
  /** The title's id on its own site. */
  siteId: string;
  /** Its MyAnimeList id: a MyAnimeList entry's own, AniList's for an AniList entry, Kitsu's (or AniList's, `via`) for a Kitsu entry. */
  malId: number | null;
  /** Its AniList id: an AniList entry's own, a Kitsu entry's by Kitsu's mapping. */
  anilistId: number | null;
  /** Where a Kitsu entry's MyAnimeList id came from, when not from Kitsu itself. */
  via?: 'anilist';
  /** The romanised title, as near as the site gives one. */
  title: string;
  /** The English title, when the site has one that differs. */
  english: string;
  /** Its other names (Japanese, abbreviations…): searched, and compared when ids can't match two sites' entries. */
  alt: string[];
  /** TV, Movie, OVA, ONA, Special, Music; Manga, Manhwa, Manhua, One-shot, Doujin, Novel, OEL; '' unknown. */
  format: string;
  /** The year it started. */
  year: number | null;
  status: Status;
  /** Out of 10 (Kitsu's can be halves); null: not scored. */
  score: number | null;
  /** Episodes watched or chapters read. */
  progress: number;
  /** Episodes or chapters in all, when known. */
  total: number | null;
  /** Kitsu's name for the title in its addresses. */
  slug?: string;
  /** What the site says the title is. */
  info: Info;
}

export interface AccountData {
  account: Account;
  /** The name as the site shows it. */
  display: string;
  /** When its lists were last read (ms); null: never yet. */
  fetchedAt: number | null;
  entries: Entry[];
  /** Why the last read failed ('' when it worked): the entries are then the read before's. */
  error: string;
  /** Something the last read couldn't do that leaves the list usable ('' when nothing). */
  note: string;
  /** Left out of the comparison (its titles aren't counted, it has no column), but kept, with its list as last read. */
  off?: boolean;
}

/** The list with the item at `from` moved to `to` (a new array; as it was when either is out of range). */
export function moved<T>(items: T[], from: number, to: number): T[] {
  const out = [...items];
  if (from === to || from < 0 || to < 0 || from >= out.length || to >= out.length) return out;
  out.splice(to, 0, ...out.splice(from, 1));
  return out;
}

/** The accounts that are compared: all but those turned off. */
export const compared = (lists: AccountData[]): AccountData[] => lists.filter((l) => !l.off);

/** A page for a title, built from its id (never from an address a site or a saved file gave). */
export function entryUrl(e: Pick<Entry, 'site' | 'kind' | 'siteId' | 'slug'>): string {
  if (e.site === 'mal') return `https://myanimelist.net/${e.kind}/${encodeURIComponent(e.siteId)}`;
  if (e.site === 'anilist') return `https://anilist.co/${e.kind}/${encodeURIComponent(e.siteId)}`;
  return `https://kitsu.app/${e.kind}/${encodeURIComponent(e.slug || e.siteId)}`;
}

export function profileUrl(a: Account): string {
  const name = encodeURIComponent(a.name);
  return { mal: `https://myanimelist.net/profile/${name}`, kitsu: `https://kitsu.app/users/${name}`, anilist: `https://anilist.co/user/${name}` }[a.site];
}

/** "Watching" for anime, "Reading" for manga. */
export function statusLabel(s: Status, kind: Kind): string {
  if (s === 'current') return kind === 'anime' ? 'Watching' : 'Reading';
  return { completed: 'Completed', on_hold: 'On hold', dropped: 'Dropped', planned: 'Planned' }[s];
}
