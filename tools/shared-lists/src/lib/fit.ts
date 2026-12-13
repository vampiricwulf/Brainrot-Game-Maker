// Which distribution an account's scores follow: several are fitted, and the one that fits best is chosen.
//
// Scores aren't points on a line. An account gives 7 or 8, never 7.3 (or it gives halves, or tenths), and nothing
// under its scale's lowest or over 10. So a distribution is fitted to what it expects of each score that can be
// given: its area from half a step under the score to half a step over, with all that lies beyond the scale's ends
// counted at the lowest and the highest score (whoever would give 11 gives 10). The parameters wanted are those that
// make the scores seen the likeliest (maximum likelihood), and are found by search.
//
// The candidates are compared by AICc, Akaike's criterion with its correction for small samples: how likely each
// makes the scores, less a charge for every parameter it was free to set, so a curve with three must earn its third.
// The lowest is chosen. How well the chosen one fits at all is said apart from that, by a chi-square test and the size
// of the difference it finds.
import { between, betaTails, gammaTails, minimize, normTails, skewTails, tTails, type Tails } from './stats';

export type FamilyId = 'normal' | 't' | 'skew' | 'beta' | 'gamma';

export const FAMILY_NAME: Record<FamilyId, string> = { normal: 'Gaussian', t: 'Student’s t', skew: 'Skew-normal', beta: 'Beta', gamma: 'Gamma' };

/** The fewest scores a curve is fitted to: under it, a curve would say more than the scores do. */
export const MIN_FIT = 10;
/** A fit the scores differ from by this much or more (Cohen's w: 0.1 is small, 0.3 middling, 0.5 large) is a rough one. */
export const ROUGH = 0.3;

/** The scores an account gives: `lo`, `lo + step`, … up to `hi`. */
export interface Grid {
  step: number;
  lo: number;
  hi: number;
}

/** Where the scale starts and ends: half a step beyond its lowest and highest score. */
export const edges = (g: Grid): [low: number, high: number] => [g.lo - g.step / 2, g.hi + g.step / 2];

export interface Sample {
  n: number;
  /** 0 with no scores. */
  mean: number;
  /** The sample's standard deviation; 0 with fewer than two scores. */
  sd: number;
  /** How many different scores there are. */
  distinct: number;
  grid: Grid;
  /** How many of each of the grid's scores, lowest first. */
  counts: number[];
}

export interface Param {
  name: string;
  value: number;
  /** It is as far as the search lets it go: the scores would have it further still, and little changes past here. */
  limit?: true;
}

export interface Model {
  family: FamilyId;
  /** Its parameters, as shown. */
  params: Param[];
  /** How many of them the search was free to set. */
  free: number;
  logLik: number;
  aicc: number;
  /** How far its AICc is behind the best's (0: it is the best). */
  behind: number;
  /** The share of the scores it expects at each of the grid's scores (they add up to 1). */
  expect: number[];
  /** The share of the scores it puts where they aren't (half of what it is off by at each score, summed): 0 a perfect fit. */
  off: number;
  /**
   * Pearson's chi-square test of it against the counts (the scores it expects fewer than 5 of taken together); null
   * when that leaves too few groups to test with. A small `p` says the scores differ from it by more than chance
   * would; `w` says by how much (Cohen's w, with what chance alone would add taken off: 0 when there is no more).
   */
  chi: { value: number; df: number; p: number; w: number } | null;
}

/** Why no curve was fitted: no scores, fewer than MIN_FIT, every one the same, or only two different ones. */
export type NoFit = 'none' | 'few' | 'same' | 'two';

export interface Fitted {
  sample: Sample;
  why: NoFit | '';
  /** The distribution chosen (null: none was fitted, see `why`). */
  best: Model | null;
  /** Every candidate that was fitted, the best first. */
  models: Model[];
}

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
const clamp = (v: number, low: number, high: number): number => Math.min(high, Math.max(low, v));
/** `exp`, kept from running off to nothing or to infinity while a search wanders. */
const grow = (v: number): number => Math.exp(clamp(v, -40, 40));

/**
 * What a list of scores is, counted. Scores are read to the tenth. The grid is the steps they sit on: whole numbers,
 * halves or tenths; with three different scores or more, the widest step that reaches them all, so an account that
 * scores in stars (1, 3, 5, 7, 9) isn't taken to be leaving every other score out.
 */
export function sampleOf(scores: number[]): Sample {
  const tenths = scores.map((s) => Math.round(s * 10)).filter((t) => Number.isFinite(t) && t > 0);
  const n = tenths.length;
  if (!n) return { n: 0, mean: 0, sd: 0, distinct: 0, grid: { step: 1, lo: 1, hi: 10 }, counts: new Array<number>(10).fill(0) };
  const values = [...new Set(tenths)].sort((a, b) => a - b);
  let step = 0;
  if (values.length >= 3) for (let i = 1; i < values.length; i++) step = gcd(step, values[i] - values[i - 1]);
  else step = values.every((v) => v % 10 === 0) ? 10 : values.every((v) => v % 5 === 0) ? 5 : 1;
  // The scale runs down to 1 (lower, where a score is) and up to 10.
  const floor = values[0] >= 10 ? 10 : 1;
  let lo = values[0];
  while (lo - step >= floor) lo -= step;
  let hi = values[values.length - 1];
  while (hi + step <= 100) hi += step;
  const counts = new Array<number>((hi - lo) / step + 1).fill(0);
  for (const t of tenths) counts[(t - lo) / step]++;

  const mean = tenths.reduce((a, b) => a + b, 0) / n / 10;
  const sd = n > 1 ? Math.sqrt(tenths.reduce((sum, t) => sum + (t / 10 - mean) ** 2, 0) / (n - 1)) : 0;
  return { n, mean, sd, distinct: values.length, grid: { step: step / 10, lo: lo / 10, hi: hi / 10 }, counts };
}

/** What a search is held to: the scale's ends, and how narrow and how wide a distribution may be. */
interface Limits {
  low: number;
  high: number;
  least: number;
  most: number;
}

interface Family {
  id: FamilyId;
  free: number;
  /** Where the search starts from, given the sample's mean and standard deviation. */
  starts(mean: number, sd: number, c: Limits): number[][];
  /** The distribution at a point of the search (which runs over all numbers: a width is searched as its logarithm). */
  shape(x: number[], c: Limits): { tails: (score: number) => Tails; params: Param[] };
}

const width = (x: number, c: Limits): number => clamp(grow(x), c.least, c.most);
/** A parameter as shown, marked when it sits at an end of where it may be. */
const param = (name: string, value: number, low = -Infinity, high = Infinity): Param => ({
  name,
  value,
  ...(value <= low || value >= high ? { limit: true } : {}),
});

/** A skew-normal's location and scale for a mean, a standard deviation and a shape. */
function skewStart(mean: number, sd: number, alpha: number): number[] {
  const d = alpha / Math.sqrt(1 + alpha * alpha);
  const scale = sd / Math.sqrt(1 - (2 * d * d) / Math.PI);
  return [mean - scale * d * Math.sqrt(2 / Math.PI), Math.log(scale), alpha];
}

// The order is the order they are listed in, and which is kept of two that fit alike: the plainer first.
const FAMILIES: Family[] = [
  {
    id: 'normal',
    free: 2,
    starts: (mean, sd) => [[mean, Math.log(sd)]],
    shape(x, c) {
      const sd = width(x[1], c);
      return {
        tails: (s) => normTails((s - x[0]) / sd),
        params: [param('mean', x[0]), param('SD', sd, c.least, c.most)],
      };
    },
  },
  {
    id: 'gamma',
    free: 2,
    starts: (mean, sd) => [[Math.log(mean), Math.log(sd)]],
    // Searched as its mean and standard deviation, which the sample's own start it near; shown as its shape and scale.
    shape(x, c) {
      const mean = clamp(grow(x[0]), 0.05, 1000);
      const narrowest = Math.max(c.least, mean / 70);
      const sd = clamp(grow(x[1]), narrowest, c.most);
      const [shape, scale] = [(mean / sd) ** 2, (sd * sd) / mean];
      return {
        tails: (s) => gammaTails(shape, s / scale),
        // (At its narrowest, its shape is as large as it gets.)
        params: [param('shape', shape, -Infinity, sd <= narrowest ? shape : Infinity), param('scale', scale)],
      };
    },
  },
  {
    id: 'beta',
    free: 2,
    starts: (mean, sd, c) => {
      const f = clamp((mean - c.low) / (c.high - c.low), 0.01, 0.99);
      return [[Math.log(f / (1 - f)), Math.log(sd)]];
    },
    // Stretched over the scale, end to end. Searched as its mean (a share of the way along the scale) and its standard
    // deviation, which can't be more than a coin's between the two ends; shown as its two shapes.
    shape(x, c) {
      const span = c.high - c.low;
      const f = clamp(1 / (1 + grow(-x[0])), 1e-4, 1 - 1e-4);
      const widest = span * Math.sqrt(f * (1 - f));
      const narrowest = Math.min(c.least, 0.9 * widest);
      const sd = clamp(grow(x[1]), narrowest, 0.995 * widest);
      const sum = (widest / sd) ** 2 - 1;
      const [a, b] = [f * sum, (1 - f) * sum];
      // (At its narrowest, both shapes are as large as they get.)
      const top = (shape: number) => (sd <= narrowest ? shape : Infinity);
      return {
        tails: (s) => betaTails((s - c.low) / span, a, b),
        params: [param('α', a, -Infinity, top(a)), param('β', b, -Infinity, top(b))],
      };
    },
  },
  {
    id: 't',
    free: 3,
    starts: (mean, sd) => [
      [mean, Math.log(sd), Math.log(4)],
      [mean, Math.log(sd * 0.6), Math.log(1.5)],
    ],
    shape(x, c) {
      const scale = width(x[1], c);
      // (At 200 degrees of freedom it is the Gaussian, to the eye and to the count.)
      const df = clamp(1 + grow(x[2]), 1, 200);
      return {
        tails: (s) => tTails((s - x[0]) / scale, df),
        params: [param('centre', x[0]), param('scale', scale, c.least, c.most), param('df', df, 1, 200)],
      };
    },
  },
  {
    id: 'skew',
    free: 3,
    starts: (mean, sd) => [skewStart(mean, sd, 0), skewStart(mean, sd, -3), skewStart(mean, sd, 3)],
    shape(x, c) {
      const scale = width(x[1], c);
      const alpha = clamp(x[2], -30, 30);
      return {
        tails: (s) => skewTails((s - x[0]) / scale, alpha),
        params: [param('location', x[0]), param('scale', scale, c.least, c.most), param('shape', alpha, -30, 30)],
      };
    },
  },
];

function fitFamily(family: Family, sample: Sample, c: Limits): Model {
  const { counts, grid, n } = sample;
  const bins = counts.length;
  /** The edge under each score (the first is the scale's own, and so is the one past the last). */
  const edge = (i: number) => grid.lo + (i - 0.5) * grid.step;
  /** The edges a score that was given lies against: the only ones the search needs. */
  const wanted = counts.map((_, i) => i > 0 && (counts[i - 1] > 0 || counts[i] > 0));

  function shares(tails: (score: number) => Tails, all: boolean): number[] {
    const at = new Array<Tails>(bins + 1);
    // All that lies beyond the scale is counted at its ends.
    at[0] = [0, 1];
    at[bins] = [1, 0];
    for (let i = 1; i < bins; i++) if (all || wanted[i]) at[i] = tails(edge(i));
    return counts.map((count, i) => (all || count ? between(at[i], at[i + 1]) : 0));
  }
  /** How unlikely the scores are under the distribution at `x` (less its logarithm): what the search makes least. */
  function cost(x: number[]): number {
    const p = shares(family.shape(x, c).tails, false);
    let sum = 0;
    for (let i = 0; i < bins; i++) if (counts[i]) sum -= counts[i] * Math.log(Math.max(p[i], 1e-300));
    return sum;
  }

  let found: { at: number[]; value: number } | null = null;
  for (const start of family.starts(sample.mean, sample.sd, c)) {
    const here = minimize(cost, start);
    if (!found || here.value < found.value) found = here;
  }
  const { tails, params } = family.shape(found!.at, c);
  const expect = shares(tails, true);
  const logLik = -found!.value;
  const k = family.free;
  const aicc = 2 * k - 2 * logLik + (2 * k * (k + 1)) / (n - k - 1);
  const off = counts.reduce((sum, count, i) => sum + Math.abs(count / n - expect[i]), 0) / 2;
  return { family: family.id, params, free: k, logLik, aicc, behind: 0, expect, off, chi: chiSquare(counts, expect, n, k) };
}

/** Pearson's chi-square, over groups of neighbouring scores each expected at least 5 times. */
function chiSquare(counts: number[], expect: number[], n: number, free: number): Model['chi'] {
  const groups: { seen: number; due: number }[] = [];
  let seen = 0;
  let due = 0;
  for (let i = 0; i < counts.length; i++) {
    seen += counts[i];
    due += expect[i] * n;
    if (due >= 5) {
      groups.push({ seen, due });
      seen = due = 0;
    }
  }
  // What is left over at the top goes with the group under it.
  if (groups.length && (seen || due)) {
    groups[groups.length - 1].seen += seen;
    groups[groups.length - 1].due += due;
  }
  const df = groups.length - 1 - free;
  if (df < 1) return null;
  const value = groups.reduce((sum, g) => sum + (g.seen - g.due) ** 2 / g.due, 0);
  return { value, df, p: gammaTails(df / 2, value / 2)[1], w: Math.sqrt(Math.max(0, value - df) / n) };
}

/** The fits made, by what was counted: the same scores aren't fitted twice (a filter that changes nothing of an account's, say). */
const made = new Map<string, Fitted>();

/** A list of scores, counted, with the distribution that fits them best (when one can be fitted). */
export function fitScores(scores: number[]): Fitted {
  const sample = sampleOf(scores);
  const key = `${sample.grid.step}:${sample.grid.lo}:${sample.counts.join(',')}`;
  const before = made.get(key);
  if (before) return before;
  const fitted = fitSample(sample);
  if (made.size >= 300) made.clear();
  made.set(key, fitted);
  return fitted;
}

function fitSample(sample: Sample): Fitted {
  const none = (why: NoFit): Fitted => ({ sample, why, best: null, models: [] });
  if (!sample.n) return none('none');
  if (sample.n < MIN_FIT) return none('few');
  // However many there are of one score, there is no spread to fit.
  if (sample.distinct === 1) return none('same');
  // Two scores are met exactly by any curve drawn narrow enough between them: it would say nothing.
  if (sample.distinct === 2) return none('two');

  const [low, high] = edges(sample.grid);
  // No narrower than a quarter of a step: under that, a curve is all inside one score, and its width is anyone's guess.
  const c: Limits = { low, high, least: sample.grid.step / 4, most: 10 * (high - low) };
  // A curve with three parameters meets three scores exactly, whatever they are: it needs a fourth to be told by.
  const models = FAMILIES.filter((f) => sample.distinct > f.free).map((f) => fitFamily(f, sample, c));
  // (Stable: of two that fit alike, the one listed first, which has no more parameters, is kept.)
  models.sort((a, b) => (Math.abs(a.aicc - b.aicc) < 1e-6 ? a.free - b.free : a.aicc - b.aicc));
  for (const m of models) m.behind = Math.max(0, m.aicc - models[0].aicc);
  return { sample, why: '', best: models[0], models };
}

/** A bar of the histogram as drawn. */
export interface ScoreBar {
  from: number;
  to: number;
  /** The scores it counts: "8", "7.5", "7.6–8". */
  label: string;
  count: number;
  /** Its share of the account's scores. */
  share: number;
  /** Its share for each point of score it is wide: what it is drawn as tall as, so bars of different widths compare. */
  height: number;
  /** The share the fitted distribution expects (null without one). */
  expect: number | null;
}

const text = (score: number): string => String(Number(score.toFixed(1)));

/**
 * The histogram as drawn: a bar for each score, or for as many neighbouring scores as make it `least` wide (an
 * account that scores in tenths has five to a bar: a bar for each would be a comb).
 */
export function barsOf(sample: Sample, model: Model | null = null, least = 0.5): ScoreBar[] {
  const { counts, grid, n } = sample;
  if (!n) return [];
  const per = Math.max(1, Math.ceil(least / grid.step - 1e-9));
  const bars: ScoreBar[] = [];
  // From the top, so the highest bar is a whole one.
  for (let end = counts.length; end > 0; end -= per) {
    const start = Math.max(0, end - per);
    let count = 0;
    let expect = 0;
    for (let i = start; i < end; i++) {
      count += counts[i];
      expect += model?.expect[i] ?? 0;
    }
    const [first, last] = [grid.lo + start * grid.step, grid.lo + (end - 1) * grid.step];
    const [from, to] = [first - grid.step / 2, last + grid.step / 2];
    bars.unshift({
      from,
      to,
      label: start === end - 1 ? text(first) : `${text(first)}–${text(last)}`,
      count,
      share: count / n,
      height: count / n / (to - from),
      expect: model ? expect : null,
    });
  }
  return bars;
}

/** A point the curve as drawn passes through, and its slope there. */
export type Knot = [score: number, height: number, slope: number];

/**
 * The curve as drawn: what the fitted distribution expects of each bar, joined by a line that bends through them and
 * never beyond them (a monotone cubic: between two bars it stays between their heights). So it is compared with the
 * bars as it stands. The distribution's own density isn't: it would stand over a bar it is narrower than, and under
 * the end bars, which also count what lies beyond the scale.
 */
export function curveOf(bars: ScoreBar[]): Knot[] {
  const at = bars.filter((b) => b.expect !== null).map((b): [number, number] => [(b.from + b.to) / 2, b.expect! / (b.to - b.from)]);
  if (at.length < 2) return at.map(([x, y]): Knot => [x, y, 0]);
  /** The slope from each point to the next. */
  const rise = at.slice(1).map(([x, y], i) => (y - at[i][1]) / (x - at[i][0]));
  return at.map(([x, y], i): Knot => {
    if (i === 0) return [x, y, rise[0]];
    if (i === at.length - 1) return [x, y, rise[i - 1]];
    const [before, after] = [rise[i - 1], rise[i]];
    // A peak or a dip is level; elsewhere, a mean of the two slopes that leans to the gentler (Fritsch and Carlson's).
    if (before * after <= 0) return [x, y, 0];
    const [left, right] = [x - at[i - 1][0], at[i + 1][0] - x];
    const [w1, w2] = [2 * right + left, right + 2 * left];
    return [x, y, (w1 + w2) / (w1 / before + w2 / after)];
  });
}

/** What is said of how well a distribution fits. */
export type Quality = 'fits' | 'close' | 'rough' | 'untested';

/**
 * How well a model fits, in a word. "fits": the scores differ from it no more than chance would (the chi-square
 * test, at 5%). With many scores that test tells the smallest difference, so one that is told but small is "close",
 * and only one of some size (ROUGH) is "rough". "untested": too few scores to test with.
 */
export function quality(model: Model): Quality {
  if (!model.chi) return 'untested';
  if (model.chi.p >= 0.05) return 'fits';
  return model.chi.w < ROUGH ? 'close' : 'rough';
}

/** The share of the scores the bars and the curve differ by, as drawn (half of each bar's difference, summed); null without a curve. */
export function offBy(bars: ScoreBar[]): number | null {
  if (!bars.length || bars.some((b) => b.expect === null)) return null;
  return bars.reduce((sum, b) => sum + Math.abs(b.share - b.expect!), 0) / 2;
}
