// Scores on each account's own scale. One account's 7 is praise and another's is a shrug: a score says what its
// account makes of a title only beside what that account usually gives. So each score is measured from its account's
// mean, in its account's standard deviations (a z-score): 0 is that account's usual, +1 is one of its spreads above.
// Two accounts are then compared by the titles both scored: does each put a title on the same side of its own usual?
import type { Scored } from './view';

/** The fewest scores an account's scale is taken from. */
export const MIN_SCALE = 5;
/** The fewest titles two accounts must both have scored for a figure of how they agree (what "Who with whom" asks too). */
export const MIN_BOTH = 5;
/** A score within this many standard deviations of its account's mean is that account's usual. */
export const USUAL = 0.5;

export interface Scale {
  n: number;
  mean: number;
  /** The sample's standard deviation. */
  sd: number;
  /** Why nothing can be measured by it: no scores, fewer than MIN_SCALE, or every score the same ('' when it can). */
  why: '' | 'none' | 'few' | 'same';
}

/** An account's scale, from its scores. */
export function scaleOf(scores: number[]): Scale {
  const n = scores.length;
  if (!n) return { n, mean: 0, sd: 0, why: 'none' };
  const mean = scores.reduce((a, b) => a + b, 0) / n;
  const sd = n > 1 ? Math.sqrt(scores.reduce((sum, s) => sum + (s - mean) ** 2, 0) / (n - 1)) : 0;
  if (n < MIN_SCALE) return { n, mean, sd, why: 'few' };
  // (Asked of the scores themselves: a sum of equal numbers needn't come back to them exactly.)
  if (scores.every((s) => s === scores[0])) return { n, mean: scores[0], sd: 0, why: 'same' };
  return { n, mean, sd, why: '' };
}

/** A score on its account's scale: how many of its standard deviations it is over (or, below 0, under) its mean. */
export const zOf = (scale: Scale, score: number): number => (score - scale.mean) / scale.sd;

/** Where a score stands by its account's usual: under it (-1), at it (0), over it (1). */
export type Band = -1 | 0 | 1;
export const bandOf = (z: number): Band => (z > USUAL ? 1 : z < -USUAL ? -1 : 0);
export const BAND_NAME: Record<Band, string> = { [-1]: 'below its usual', 0: 'its usual', 1: 'above its usual' };

/** A title two accounts both scored. */
export interface Both {
  row: Scored['row'];
  /** Each one's score, and that score on its own scale. */
  a: number;
  b: number;
  za: number;
  zb: number;
  /** How far apart the two put it: 0 the same band, 1 one of them at its usual and the other not, 2 above for one and below for the other. */
  apart: 0 | 1 | 2;
}

export interface Agreement {
  /** The titles both scored, each on both scales (none when either has no scale). */
  both: Both[];
  /**
   * How far they agree, -1 to 1: the correlation of their z-scores, taken about each account's own usual (0 on its
   * scale) and not about the middle of what the two share. 1: every title is as far over or under the one's usual as
   * the other's; 0: the one says nothing of the other; -1: what one puts over its usual, the other puts as far under.
   * Null with fewer than MIN_BOTH titles, or when one of them has every one of them exactly at its mean.
   */
  alike: number | null;
  /** How far apart their z-scores for a title are, on average. */
  gap: number | null;
  /** The share of the titles both put in the same band (under, at or over their own usual). */
  same: number | null;
}

/** How two accounts agree: `a` and `b` are their scored titles (those to compare), `sa` and `sb` their scales. */
export function agreement(a: Scored[], sa: Scale, b: Scored[], sb: Scale): Agreement {
  const both: Both[] = [];
  if (!sa.why && !sb.why) {
    const mine = new Map(a.map((s) => [s.row.key, s.score]));
    for (const { row, score } of b) {
      const other = mine.get(row.key);
      if (other === undefined) continue;
      const [za, zb] = [zOf(sa, other), zOf(sb, score)];
      both.push({ row, a: other, b: score, za, zb, apart: Math.abs(bandOf(za) - bandOf(zb)) as Both['apart'] });
    }
  }
  if (both.length < MIN_BOTH) return { both, alike: null, gap: null, same: null };
  let ab = 0;
  let aa = 0;
  let bb = 0;
  let gap = 0;
  for (const t of both) {
    ab += t.za * t.zb;
    aa += t.za ** 2;
    bb += t.zb ** 2;
    gap += Math.abs(t.za - t.zb);
  }
  return {
    both,
    alike: aa && bb ? Math.max(-1, Math.min(1, ab / Math.sqrt(aa * bb))) : null,
    gap: gap / both.length,
    same: both.filter((t) => t.apart === 0).length / both.length,
  };
}

/** Every two accounts' agreement, `[i][j]` by the accounts' order (`[i][i]` null: an account with itself). */
export function agreements(scored: Scored[][], scales: Scale[]): (Agreement | null)[][] {
  const out: (Agreement | null)[][] = scored.map(() => scored.map(() => null));
  for (let i = 0; i < scored.length; i++) {
    for (let j = i + 1; j < scored.length; j++) {
      const found = agreement(scored[i], scales[i], scored[j], scales[j]);
      out[i][j] = found;
      // The same, seen from the other account.
      out[j][i] = { ...found, both: found.both.map((t) => ({ ...t, a: t.b, b: t.a, za: t.zb, zb: t.za })) };
    }
  }
  return out;
}
