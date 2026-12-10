// Comparing titles by their names: only used where ids can't say two sites' entries are the same thing.

/** A title as compared: no accents, case or punctuation ("Shin Seiki Evangelion!" → "shin seiki evangelion"). */
export function normTitle(s: string): string {
  return s
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

/** Each name's pairs of letters, kept: the same few thousand names are compared again whenever the lists change. */
const kept = new Map<string, Map<string, number>>();

function bigrams(s: string): Map<string, number> {
  const had = kept.get(s);
  if (had) return had;
  if (kept.size > 100_000) kept.clear();
  const out = new Map<string, number>();
  kept.set(s, out);
  for (let i = 0; i < s.length - 1; i++) {
    const g = s.slice(i, i + 2);
    out.set(g, (out.get(g) ?? 0) + 1);
  }
  return out;
}

/** How alike two normalised titles are, 0 to 1 (Dice's coefficient over pairs of letters): 1 only when equal. */
export function similarity(a: string, b: string): number {
  if (a === b) return a ? 1 : 0;
  if (a.length < 2 || b.length < 2) return 0;
  const x = bigrams(a);
  const y = bigrams(b);
  let both = 0;
  for (const [g, n] of x) both += Math.min(n, y.get(g) ?? 0);
  return (2 * both) / (a.length - 1 + (b.length - 1));
}

/** The most alike two names of these lengths could be: names of very different lengths needn't be compared. */
export const mostAlike = (a: number, b: number): number => (a < 2 || b < 2 ? 0 : (2 * (Math.min(a, b) - 1)) / (a + b - 2));

/** The numbers in a title, in order: "Kingdom 2" and "Kingdom 3" are near in letters and not the same thing. */
export function numbersIn(s: string): string {
  return (s.match(/\d+/g) ?? []).join(',');
}

const ANIME_NEAR: Record<string, string[]> = {
  TV: ['ONA'],
  ONA: ['TV', 'OVA', 'Special'],
  OVA: ['ONA', 'Special'],
  Special: ['ONA', 'OVA'],
};
const PROSE = new Set(['Novel']);

/**
 * Could these two formats be one title, listed a little differently by two sites? An unknown one could be anything; a
 * web series is "TV" on one site and "ONA" on another; a novel is never its manga.
 */
export function formatsAgree(kind: 'anime' | 'manga', a: string, b: string): boolean {
  if (!a || !b || a === b) return true;
  if (kind === 'manga') return PROSE.has(a) === PROSE.has(b);
  return ANIME_NEAR[a]?.includes(b) ?? false;
}

const FORMATS: Record<string, string> = {
  tv: 'TV',
  tv_short: 'TV',
  one_shot: 'One-shot',
  movie: 'Movie',
  ova: 'OVA',
  ona: 'ONA',
  special: 'Special',
  'tv special': 'Special',
  cm: 'Special',
  pv: 'Special',
  music: 'Music',
  manga: 'Manga',
  manhwa: 'Manhwa',
  manhua: 'Manhua',
  'one-shot': 'One-shot',
  oneshot: 'One-shot',
  doujin: 'Doujin',
  doujinshi: 'Doujin',
  novel: 'Novel',
  'light novel': 'Novel',
  oel: 'OEL',
};

/** A site's word for a format, as this tool says it ('' when unknown). */
export const formatName = (s: unknown): string => FORMATS[String(s ?? '').toLowerCase()] ?? '';
