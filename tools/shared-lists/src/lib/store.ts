// Keeping a comparison: the file Save writes and Open reads, and the copy the page keeps between visits.
import { get, set } from 'idb-keyval';
import type { Decision } from './merge';
import { inTauri } from './net';
import { CHART_IDS, defaultView, FACETS, type ChartId, type ViewState } from './view';
import { emptyInfo, KINDS, SITES, STATUSES, type AccountData, type Entry, type Info } from './types';

export const FILE_FORMAT = 'shared-lists';
export const FILE_VERSION = 1;

/**
 * A comparison as saved: the accounts with their lists as last read, the answers about names, what Kitsu said of
 * titles on no Kitsu list, and the view.
 */
export interface Saved {
  format: typeof FILE_FORMAT;
  version: number;
  savedAt: number;
  lists: AccountData[];
  decisions: Record<string, Decision>;
  details: Record<string, Info | null>;
  view: ViewState;
}

export function toSaved(
  lists: AccountData[],
  decisions: Record<string, Decision>,
  details: Record<string, Info | null>,
  view: ViewState,
  now = Date.now(),
): Saved {
  return { format: FILE_FORMAT, version: FILE_VERSION, savedAt: now, lists, decisions, details, view };
}

const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const str = (v: unknown, max = 500): string => (typeof v === 'string' ? v.slice(0, max) : '');
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);

const strings = (v: unknown, most: number): string[] =>
  Array.isArray(v)
    ? v
        .filter((t): t is string => typeof t === 'string')
        .slice(0, most)
        .map((t) => t.slice(0, 100))
    : [];

function info(v: unknown): Info {
  if (!isObject(v)) return emptyInfo();
  const score = num(v.siteScore);
  return {
    genres: strings(v.genres, 40),
    themes: strings(v.themes, 80),
    demo: strings(v.demo, 10),
    studios: strings(v.studios, 20),
    magazine: str(v.magazine, 100),
    rating: str(v.rating, 10),
    siteScore: score !== null && score > 0 && score <= 10 ? score : null,
  };
}

function entry(v: unknown): Entry | null {
  if (!isObject(v)) return null;
  const { kind, site, status } = v as Partial<Entry>;
  const siteId = str(v.siteId, 40);
  const title = str(v.title);
  if (!KINDS.includes(kind!) || !SITES.includes(site!) || !STATUSES.includes(status!) || !siteId || !title) return null;
  const score = num(v.score);
  return {
    kind: kind!,
    site: site!,
    siteId,
    malId: num(v.malId),
    anilistId: num(v.anilistId),
    ...(v.via === 'anilist' ? { via: 'anilist' as const } : {}),
    title,
    english: str(v.english),
    alt: strings(v.alt, 30).map((t) => t),
    format: str(v.format, 20),
    year: num(v.year),
    status: status!,
    score: score !== null && score > 0 && score <= 10 ? score : null,
    progress: num(v.progress) ?? 0,
    total: num(v.total),
    ...(str(v.slug, 200) ? { slug: str(v.slug, 200) } : {}),
    info: info(v.info),
  };
}

function list(v: unknown): AccountData | null {
  if (!isObject(v) || !isObject(v.account)) return null;
  const site = v.account.site as AccountData['account']['site'];
  const name = str(v.account.name, 60);
  if (!SITES.includes(site) || !name) return null;
  return {
    account: { site, name },
    display: str(v.display, 100) || name,
    fetchedAt: num(v.fetchedAt),
    entries: (Array.isArray(v.entries) ? v.entries : []).map(entry).filter((e): e is Entry => !!e),
    error: str(v.error),
    note: str(v.note),
    ...(v.off === true ? { off: true } : {}),
  };
}

function viewOf(v: unknown): ViewState {
  const base = defaultView();
  if (!isObject(v)) return base;
  const need: ViewState['need'] = {};
  if (isObject(v.need)) for (const [k, n] of Object.entries(v.need)) if (n === 'yes' || n === 'no') need[k] = n;
  const pick: ViewState['pick'] = {};
  if (isObject(v.pick)) {
    for (const f of FACETS) {
      const values = strings(v.pick[f.id], 50);
      if (values.length) pick[f.id] = values;
    }
  }
  return {
    tab: v.tab === 'titles' ? 'titles' : 'overview',
    focus: CHART_IDS.includes(v.focus as ChartId) ? (v.focus as ChartId) : '',
    side: v.side !== false,
    kind: v.kind === 'anime' || v.kind === 'manga' ? v.kind : 'all',
    search: str(v.search, 200),
    min: Math.max(0, Math.floor(num(v.min) ?? base.min)),
    counted: Array.isArray(v.counted) ? STATUSES.filter((s) => (v.counted as unknown[]).includes(s)) : base.counted,
    need,
    pick,
    minAvg: Math.min(10, Math.max(0, num(v.minAvg) ?? 0)),
    lang: v.lang === 'english' ? 'english' : 'romaji',
    sortBy: str(v.sortBy, 80) || base.sortBy,
    sortDir: v.sortDir === 1 ? 1 : -1,
  };
}

/** A saved comparison from what a file (or the page's own copy) holds, keeping only what this tool wrote. */
export function readSaved(data: unknown): Saved {
  if (!isObject(data) || data.format !== FILE_FORMAT || !Array.isArray(data.lists)) {
    throw new Error('This file isn’t a comparison saved by Shared Lists.');
  }
  if (typeof data.version === 'number' && data.version > FILE_VERSION) {
    throw new Error('This file was saved by a newer version of Shared Lists.');
  }
  const decisions: Record<string, Decision> = {};
  if (isObject(data.decisions)) {
    for (const [k, d] of Object.entries(data.decisions)) if (d === 'same' || d === 'different') decisions[k.slice(0, 120)] = d;
  }
  const details: Record<string, Info | null> = {};
  if (isObject(data.details)) {
    for (const [k, d] of Object.entries(data.details)) if (/^(anime|manga):[ma]\d+$/.test(k)) details[k] = d === null ? null : info(d);
  }
  const lists = data.lists.map(list).filter((l): l is AccountData => !!l);
  return { format: FILE_FORMAT, version: FILE_VERSION, savedAt: num(data.savedAt) ?? 0, lists, decisions, details, view: viewOf(data.view) };
}

export function parseSaved(text: string): Saved {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('This file can’t be read: it may be cut off or damaged.');
  }
  return readSaved(data);
}

// The page's own copy, so a comparison is still there the next time the page (or the app) is opened.

const KEPT = 'shared-lists.state';

export async function keep(saved: Saved): Promise<void> {
  try {
    await set(KEPT, saved);
  } catch {
    // Storage is off or full: Save… still writes a file.
  }
}

export async function kept(): Promise<Saved | null> {
  try {
    const data = await get(KEPT);
    return data ? readSaved(data) : null;
  } catch {
    return null;
  }
}

// Files

type SavePicker = (opts: { suggestedName: string; types?: { description: string; accept: Record<string, string[]> }[] }) => Promise<{
  name: string;
  createWritable(): Promise<{ write(data: Blob): Promise<void>; close(): Promise<void> }>;
}>;

/**
 * Writes a file the user keeps, where they choose: through the desktop app's Save dialog, or the browser's when it has
 * one (Chrome, Edge); else as a download. Returns what to say; null when the question was closed.
 */
export async function saveFile(name: string, text: string, type: string, description: string): Promise<string | null> {
  if (inTauri()) {
    const { invoke } = await import('@tauri-apps/api/core');
    const path = await invoke<string | null>('save_file', { name, text });
    return path ? `Saved to ${path}` : null;
  }
  const blob = new Blob([text], { type });
  const pick = (globalThis as { showSaveFilePicker?: SavePicker }).showSaveFilePicker;
  if (pick) {
    const ext = name.slice(name.lastIndexOf('.'));
    try {
      const handle = await pick({ suggestedName: name, types: [{ description, accept: { [blob.type.split(';')[0]]: [ext] } }] });
      const out = await handle.createWritable();
      await out.write(blob);
      await out.close();
      return `Saved ${handle.name}`;
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return null;
      // It can't ask here: a download instead.
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return `Download started: ${name}`;
}

export function pickFile(accept: string): Promise<File | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = accept;
    input.onchange = () => resolve(input.files?.[0] ?? null);
    input.oncancel = () => resolve(null);
    input.click();
  });
}

/** "2025-06-01" for a file's name, by the computer's clock. */
export function fileDate(now = new Date()): string {
  const two = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
}
