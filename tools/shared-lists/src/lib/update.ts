// Is a newer Shared Lists out? It comes in the app's releases (every push to main is one, numbered for both), so a
// release is only offered when it, or one in between, has a "Shared Lists: " line in its notes: most change only
// Brainrot Games Maker. Plain TypeScript, tested in Node: GitHub's fetch, the storage and the version are passed in
// (update.svelte.ts passes the real ones), so no test reaches the network.
import { isNewer } from '../../../../src/shared/semver';
import { releaseFrom, toApi, type Release } from '../../../../src/shared/release';

export type { Release };

export const REPO = 'vampiricwulf/Brainrot-Game-Maker';
export const RELEASES = `https://github.com/${REPO}/releases`;
/** How many recent releases it reads: about a week of pushes (each push to main is a release, 2-4 a day). */
export const PER_PAGE = 15;
/** Recent releases, newest first: each one's notes say whether it changed Shared Lists. */
export const API = `https://api.github.com/repos/${REPO}/releases?per_page=${PER_PAGE}`;
/** Shared Lists' files in each release, by their exact names (build.yml). Never rename them. */
export const ASSETS = { html: 'shared-lists.html', exe: 'shared-lists-portable.exe', sig: 'shared-lists-portable.exe.sig' };
/** Its own keys: never Brainrot's jb.* (two HTML files opened from file:// can share one storage). */
export const KEYS = { cache: 'sl.update', skip: 'sl.updateSkip', off: 'sl.checkUpdates', test: 'sl.updateCheck' };

export interface Change {
  version: string;
  section: string;
  text: string;
}

export interface Found {
  /** The newest published release (null: none). */
  latest: Release | null;
  /** Shared Lists' lines in the releases newer than this copy, newest release first. */
  changes: Change[];
  /** Every release since this copy was in the list (false: more came out than it holds). */
  complete: boolean;
}

export type Store = Pick<Storage, 'getItem' | 'setItem'>;

const UNREADABLE = "GitHub's answer couldn't be read: try again in a while";
/** A line of a release's notes that is for Shared Lists, as the changelog writes it (or with the label in bold). */
const OURS = /^- (?:\*\*|__)?Shared Lists:(?:\*\*|__)?\s+/;
/** Commit hashes in brackets, as entryKey in src/shared/semver.ts finds them: "(abc1234)", "(abc1234, def5678)". */
const HASHES = /\(\s*(?:[0-9a-f]{7,40}[,;\s]*)+\)/g;

/** A change's words as they read: no commit hashes, backticks or bold, no space before a full stop. */
function plain(text: string): string {
  return text
    .replace(HASHES, '')
    .replace(/`/g, '')
    .replace(/\*\*/g, '')
    .replace(/\s+([.,;:])/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Shared Lists' lines in a release's notes, under their sections (Added, Changed, Fixed…). */
export function changesIn(body: string): { section: string; text: string }[] {
  const out: { section: string; text: string }[] = [];
  let section = '';
  let current: { section: string; text: string } | null = null;
  for (const line of body.split(/\r?\n/)) {
    if (line.trim() === '**Downloads**') break;
    if (line.startsWith('### ')) {
      section = line.slice(4).trim();
      current = null;
    } else if (OURS.test(line)) {
      current = { section, text: line.replace(OURS, '') };
      out.push(current);
    } else if (current && /^\s+\S/.test(line)) current.text += ' ' + line.trim();
    else current = null;
  }
  return out.map((c) => ({ section: c.section, text: plain(c.text) })).filter((c) => c.text);
}

/** What GitHub's list of releases says to this copy (`current`). Throws when the answer isn't a list. */
export function found(list: unknown, current: string): Found {
  if (!Array.isArray(list)) throw new Error(UNREADABLE);
  const releases = list.map((item) => releaseFrom(item, RELEASES)).filter((r): r is Release => !!r);
  // (Highest version first: GitHub's order is by date, which isn't trusted.)
  const sorted = [...releases].sort((a, b) => (isNewer(a.version, b.version) ? -1 : isNewer(b.version, a.version) ? 1 : 0));
  const newer = sorted.filter((r) => isNewer(r.version, current));
  return {
    latest: sorted[0] ?? null,
    changes: newer.flatMap((r) => changesIn(r.notes).map((c) => ({ version: r.version, ...c }))),
    complete: newer.length < sorted.length || list.length < PER_PAGE,
  };
}

/**
 * Is a newer version offered? Only when one of the releases since this copy changed Shared Lists, or when the list
 * can't reach back to this copy (it can't tell what changed: the newest is offered).
 */
export function offers(f: Found | null, current: string): boolean {
  return !!f?.latest && isNewer(f.latest.version, current) && (f.changes.length > 0 || !f.complete);
}

/**
 * What an offer goes by (Not now, the screen readers' word, the hourly check's "is this new?"): the newest release with
 * a Shared Lists line, else (the list can't reach back) the newest. Not the newest release itself: every push is a
 * release, and most change only Brainrot, so a Not now keyed on it would last only until the next push.
 */
export function offerKey(f: Found | null): string {
  return f?.changes[0]?.version ?? f?.latest?.version ?? '';
}

/**
 * Asks GitHub for its recent releases and keeps what they say. `fetchFn` is required, with no default: Node has a
 * fetch of its own, and a test that forgot to pass one would reach GitHub. Throws, worded for ⓘ About, when it can't.
 */
export async function askGitHub(fetchFn: typeof fetch, store: Store, current: string, now: number): Promise<Found> {
  const res = await fetchFn(API, { headers: { Accept: 'application/vnd.github+json' }, cache: 'no-store' });
  // (No release at all is an empty list: a 404 means the project itself wasn't found, an error like any other.)
  if (!res.ok) throw new Error(res.status === 403 || res.status === 429 ? 'GitHub is busy: try again in a while' : `GitHub answered ${res.status}`);
  let json: unknown;
  try {
    json = await res.json();
  } catch {
    throw new Error(UNREADABLE);
  }
  const f = found(json, current);
  try {
    store.setItem(KEYS.cache, JSON.stringify({ at: now, latest: f.latest, changes: f.changes, complete: f.complete }));
  } catch {
    // Storage off: nothing kept for an offline start.
  }
  return f;
}

/** What GitHub said last time (kept for a start when it can't be reached). Null when nothing (readable) was kept. */
export function lastHeard(store: Store): { at: number; found: Found } | null {
  try {
    const kept = JSON.parse(store.getItem(KEYS.cache) ?? 'null') as { at?: unknown; latest?: unknown; changes?: unknown; complete?: unknown } | null;
    if (!kept || typeof kept.at !== 'number' || !Array.isArray(kept.changes)) return null;
    const changes = (kept.changes as Partial<Change>[]).filter(
      (c): c is Change => !!c && typeof c.version === 'string' && typeof c.section === 'string' && typeof c.text === 'string',
    );
    const latest = kept.latest ? releaseFrom(toApi(kept.latest as Release), RELEASES) : null;
    return {
      at: kept.at,
      found: { latest, changes: changes.map(({ version, section, text }) => ({ version, section, text })), complete: kept.complete !== false },
    };
  } catch {
    return null;
  }
}

/** A failed check, in words: fetch's own failures (offline, blocked) are TypeErrors, worded differently in each browser. */
export function networkError(err: unknown): string {
  return err instanceof Error && !(err instanceof TypeError) ? err.message : "Couldn't reach GitHub (offline?)";
}

/** Shared Lists' files in a release, by their exact names: nothing else in it (Brainrot's files) ever counts. */
export function pick(release: Release): { html?: string; exe?: string; sig?: string } {
  return { html: release.files[ASSETS.html], exe: release.files[ASSETS.exe], sig: release.files[ASSETS.sig] };
}
