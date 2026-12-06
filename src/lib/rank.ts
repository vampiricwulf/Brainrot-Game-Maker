// 🏅 Rank (Forge Phase 1): placement points for 1st, 2nd, 3rd…, ties, players who sat out, and how a ranking is told.
// Pure functions, unit-tested in rank.test.ts.
import { formatPoints, savedPlacement, type Game, type Id, type Placement, type RoundRules } from './model';

/**
 * Round `roundIdx`'s placement table for `places` places: its own (RoundRules.placement), else the game's (⚖ Game
 * rules), else N down to 1 (N: `places`, the players ranked: one who sat out isn't counted, so 4 players with 1 sat
 * out are paid 3, 2, 1). Places past the table's end get 0.
 */
export function placementTable(game: Game, roundIdx: number | undefined, places: number): number[] {
  const n = Math.max(0, Math.floor(places) || 0);
  const round = roundIdx === undefined ? undefined : (game.rounds[roundIdx] as RoundRules | undefined);
  const table = round?.placement ?? game.settings.placement;
  return Array.from({ length: n }, (_, i) => (table ? (table[i] ?? 0) : n - i));
}

/** One player (or team) in a ranking, best first; `tie`: level with the one before (the host's =). */
export interface Ranked {
  id: Id;
  tie?: boolean;
}

/** How tied players are paid: each the points of the place they share, or the places they fill split evenly. */
export type TieRule = 'share' | 'split';

/**
 * Each ranked player's place (1st on; tied players share the higher one, and the next place after them is skipped: 1,
 * 1, 3) and points from `table`. Ties 'split' share out the points of the places they fill, rounded to whole points.
 * Players who sat out aren't in `order`: no place, no points.
 */
export function placementPoints(table: readonly number[], order: readonly Ranked[], ties: TieRule = 'share'): { id: Id; place: number; points: number }[] {
  const out: { id: Id; place: number; points: number }[] = [];
  for (let i = 0; i < order.length;) {
    let end = i + 1;
    while (end < order.length && order[end].tie) end++;
    const pay = Array.from({ length: end - i }, (_, k) => table[i + k] ?? 0);
    const points = ties === 'split' ? Math.round(pay.reduce((a, b) => a + b, 0) / pay.length) : pay[0];
    for (let k = i; k < end; k++) out.push({ id: order[k].id, place: i + 1, points });
    i = end;
  }
  return out;
}

/**
 * What a ranking is kept as (ScoreEvent.rank.key): ranking the same thing again replaces it. A cover on a clue's slide
 * ("clue#cover"; on a question pop-up's, by its firing: "ask:<firing>#cover"), any other cover ("cover#id": an item put on the stage is always this, in a clue or not), a clue, or
 * else the round ("round:1"). Never empty.
 */
export function rankKey({ clue, cover, round }: { clue?: Id | null; cover?: Id | null; round?: number }): string {
  if (clue) return cover ? `${clue}#${cover}` : clue;
  return cover ? `cover#${cover}` : `round:${round ?? 0}`;
}

/** "1st", "2nd", "3rd", "4th", "11th", "21st". */
export function ordinal(n: number): string {
  const tens = n % 100;
  const suffix = tens >= 11 && tens <= 13 ? 'th' : (['th', 'st', 'nd', 'rd'][n % 10] ?? 'th');
  return `${n}${suffix}`;
}

/** 🥇, 🥈 or 🥉 for the first three places, else nothing. */
export const medal = (place: number): string => ['🥇', '🥈', '🥉'][place - 1] ?? '';

/**
 * A ranking as one log line: "Scenario 3: Cat 1st +4, Ann 2nd +3, Dan 4th, Bob sat out" (`name`: a player's name;
 * `sym`: the points' symbol).
 */
export function rankText(
  heading: string,
  results: readonly { id: Id; place: number; points: number }[],
  name: (id: Id) => string,
  sym = '',
  satOut: readonly Id[] = [],
): string {
  const parts = [
    ...results.map((r) => `${name(r.id)} ${ordinal(r.place)}${r.points ? ` ${r.points > 0 ? '+' : ''}${formatPoints(r.points, sym)}` : ''}`),
    ...satOut.map((id) => `${name(id)} sat out`),
  ];
  return `${heading}: ${parts.join(', ')}`;
}

/**
 * A placement table as typed in ⚖ Game rules or a round's rules ("5, 3, 2, 1, 0"; spaces or slashes do too): its points
 * (at most MAX_PLAYERS places, as loading keeps it), `undefined` when blank (the default), or null when it can't be one
 * (a place that isn't a whole number, 0 or more).
 */
export function readPlacement(text: string): Placement | undefined | null {
  const t = text.trim();
  if (!t) return undefined;
  const parts = t.split(/\s*[,/]\s*|\s+/);
  if (parts.some((p) => !/^\d+$/.test(p))) return null;
  return savedPlacement(parts.map(Number)) ?? null;
}

/** A placement table as the boxes show it ("5, 3, 2, 1, 0"; none: ''). */
export const placementWords = (table: readonly number[] | undefined): string => (table ? table.join(', ') : '');

/** The placement points with no table set (N down to 1, N those placed), in words a host reads at a glance. */
export const PLACEMENT_DEFAULT = '1 for last, +1 each place up';
