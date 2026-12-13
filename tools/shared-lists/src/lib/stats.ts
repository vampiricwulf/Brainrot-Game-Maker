// The mathematics the fits are made of (lib/fit.ts): how much of a distribution lies below a point and above it, for
// the bell curve and its kin (none of them has a formula for that), and a search for the parameters that suit a set of
// numbers best. Plain functions of numbers: nothing here knows what a score is.

/** How much of a distribution lies below a point, and above it. Both: taken from 1, a thin tail would lose its digits. */
export type Tails = [below: number, above: number];

/** What a division is kept clear of. */
const TINY = 1e-300;
const unit = (p: number): number => Math.min(1, Math.max(0, p));

const LANCZOS = [
  0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012,
  9.9843695780195716e-6, 1.5056327351493116e-7,
];

/** The logarithm of the gamma function, for x over 0 (Lanczos' sum). */
export function lnGamma(x: number): number {
  if (x < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * x)) - lnGamma(1 - x);
  const at = x - 1;
  let sum = LANCZOS[0];
  for (let i = 1; i < LANCZOS.length; i++) sum += LANCZOS[i] / (at + i);
  const t = at + 7.5;
  return 0.5 * Math.log(2 * Math.PI) + (at + 0.5) * Math.log(t) - t + Math.log(sum);
}

/** A gamma distribution's tails at x, its shape `a` and its scale 1 (the regularised incomplete gamma functions P and Q). */
export function gammaTails(a: number, x: number): Tails {
  if (!(x > 0)) return [0, 1];
  if (x === Infinity) return [1, 0];
  const lead = Math.exp(a * Math.log(x) - x - lnGamma(a));
  if (x < a + 1) {
    // Below: a series.
    let term = 1 / a;
    let sum = term;
    for (let n = 1; n < 20000; n++) {
      term *= x / (a + n);
      sum += term;
      if (term < sum * 1e-16) break;
    }
    const below = unit(sum * lead);
    return [below, 1 - below];
  }
  // Above: a continued fraction (Lentz's way).
  let b = x + 1 - a;
  let c = 1 / TINY;
  let d = 1 / b;
  let h = d;
  for (let i = 1; i < 20000; i++) {
    const an = -i * (i - a);
    b += 2;
    d = an * d + b;
    if (Math.abs(d) < TINY) d = TINY;
    c = b + an / c;
    if (Math.abs(c) < TINY) c = TINY;
    d = 1 / d;
    const by = d * c;
    h *= by;
    if (Math.abs(by - 1) < 1e-15) break;
  }
  const above = unit(lead * h);
  return [1 - above, above];
}

/** The standard bell curve's tails at z. */
export function normTails(z: number): Tails {
  if (Number.isNaN(z)) return [NaN, NaN];
  const tail = 0.5 * gammaTails(0.5, (z * z) / 2)[1];
  return z < 0 ? [tail, 1 - tail] : [1 - tail, tail];
}

/** The continued fraction of the incomplete beta function (Lentz's way). */
function betaFraction(x: number, a: number, b: number): number {
  const ab = a + b;
  let c = 1;
  let d = 1 - (ab * x) / (a + 1);
  if (Math.abs(d) < TINY) d = TINY;
  d = 1 / d;
  let h = d;
  for (let m = 1; m < 20000; m++) {
    const m2 = 2 * m;
    let aa = (m * (b - m) * x) / ((a - 1 + m2) * (a + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < TINY) d = TINY;
    c = 1 + aa / c;
    if (Math.abs(c) < TINY) c = TINY;
    d = 1 / d;
    h *= d * c;
    aa = (-(a + m) * (ab + m) * x) / ((a + m2) * (a + 1 + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < TINY) d = TINY;
    c = 1 + aa / c;
    if (Math.abs(c) < TINY) c = TINY;
    d = 1 / d;
    const by = d * c;
    h *= by;
    if (Math.abs(by - 1) < 1e-15) break;
  }
  return h;
}

/** A beta distribution's tails at x (0 to 1), its shapes `a` and `b` (the regularised incomplete beta function). */
export function betaTails(x: number, a: number, b: number): Tails {
  if (!(x > 0)) return [0, 1];
  if (x >= 1) return [1, 0];
  const lead = Math.exp(lnGamma(a + b) - lnGamma(a) - lnGamma(b) + a * Math.log(x) + b * Math.log1p(-x));
  // The fraction is quick on its own side of the middle; the other side is what's left.
  if (x < (a + 1) / (a + b + 2)) {
    const below = unit((lead * betaFraction(x, a, b)) / a);
    return [below, 1 - below];
  }
  const above = unit((lead * betaFraction(1 - x, b, a)) / b);
  return [1 - above, above];
}

/** Student's t's tails at t, with `df` degrees of freedom. */
export function tTails(t: number, df: number): Tails {
  if (Number.isNaN(t)) return [NaN, NaN];
  const tt = t * t;
  // (Whichever of the two ratios is the small one is the one that keeps its digits.)
  const tail = 0.5 * (tt < df ? betaTails(tt / (df + tt), 0.5, df / 2)[1] : betaTails(df / (df + tt), df / 2, 0.5)[0]);
  return t < 0 ? [tail, 1 - tail] : [1 - tail, tail];
}

/** Where a sum of `n` points stands in for an integral from −1 to 1, and each one's weight (Gauss and Legendre's). */
function gaussPoints(n: number): { at: number[]; weight: number[] } {
  const at: number[] = [];
  const weight: number[] = [];
  for (let i = 0; i < n; i++) {
    let z = Math.cos((Math.PI * (i + 0.75)) / (n + 0.5));
    let slope = 0;
    for (let turn = 0; turn < 60; turn++) {
      let p0 = 1;
      let p1 = 0;
      for (let j = 0; j < n; j++) {
        const p2 = p1;
        p1 = p0;
        p0 = ((2 * j + 1) * z * p1 - j * p2) / (j + 1);
      }
      slope = (n * (z * p0 - p1)) / (z * z - 1);
      const dz = p0 / slope;
      z -= dz;
      if (Math.abs(dz) < 1e-15) break;
    }
    at.push(z);
    weight.push(2 / ((1 - z * z) * slope * slope));
  }
  return { at, weight };
}
const GAUSS = gaussPoints(32);

/** Owen's T where `a` is 0 to 1: its integral, summed. */
function owenSum(h: number, a: number): number {
  const hh = -0.5 * h * h;
  let sum = 0;
  for (let i = 0; i < GAUSS.at.length; i++) {
    const x = (a * (GAUSS.at[i] + 1)) / 2;
    sum += (GAUSS.weight[i] * Math.exp(hh * (1 + x * x))) / (1 + x * x);
  }
  return (sum * a) / (4 * Math.PI);
}

/** Owen's T function: what a skewed bell curve's tails differ from the plain one's by. */
export function owenT(h: number, a: number): number {
  if (a === 0 || Number.isNaN(h)) return 0;
  if (a < 0) return -owenT(h, -a);
  const up = Math.abs(h);
  if (a <= 1) return owenSum(up, a);
  // Past 1, by the T of 1/a (which is under 1), in the tails' own terms so nothing small is taken from 1.
  const qh = normTails(up)[1];
  const qa = normTails(a * up)[1];
  return 0.5 * qh + 0.5 * qa - qh * qa - owenSum(a * up, 1 / a);
}

/** A skew-normal's tails at z (its location 0 and scale 1), its shape `alpha` (0: the plain bell curve). */
export function skewTails(z: number, alpha: number): Tails {
  if (Number.isNaN(z)) return [NaN, NaN];
  const [below, above] = normTails(z);
  const t = 2 * owenT(z, alpha);
  return [unit(below - t), unit(above + t)];
}

/** How much lies between two points, from their tails (the lower point's first). */
export function between(low: Tails, high: Tails): number {
  // From whichever side the two are small on.
  return Math.max(0, low[0] < 0.5 ? high[0] - low[0] : low[1] - high[1]);
}

/**
 * The point where a function of several numbers is least, searched for from `start` (Nelder and Mead's simplex: no
 * slopes are asked of the function). `reach` is how far from the start the first tries are.
 */
export function minimize(f: (x: number[]) => number, start: number[], reach = 0.4, tries = 500): { at: number[]; value: number } {
  const n = start.length;
  const value = (x: number[]): number => {
    const v = f(x);
    return Number.isFinite(v) ? v : Infinity;
  };
  let used = 0;
  let best = { at: [...start], value: value(start) };
  // Twice: a search that stopped short is taken up again from where it stopped, with room to move.
  for (let round = 0; round < 2; round++) {
    const points = [best, ...start.map((_, i) => best.at.map((v, j) => (j === i ? v + reach : v))).map((at) => ({ at, value: value(at) }))];
    used += n;
    const budget = used + tries;
    while (used < budget) {
      points.sort((a, b) => a.value - b.value);
      const [low, high] = [points[0], points[n]];
      if (Math.abs(high.value - low.value) <= 1e-10 * (Math.abs(low.value) + 1e-10) && low.at.every((v, j) => Math.abs(v - high.at[j]) < 1e-6)) break;
      const mid = low.at.map((_, j) => points.slice(0, n).reduce((sum, p) => sum + p.at[j], 0) / n);
      const toward = (by: number) => {
        const at = mid.map((m, j) => m + by * (high.at[j] - m));
        used++;
        return { at, value: value(at) };
      };
      const over = toward(-1);
      if (over.value < low.value) {
        const further = toward(-2);
        points[n] = further.value < over.value ? further : over;
      } else if (over.value < points[n - 1].value) {
        points[n] = over;
      } else {
        const nearer = toward(over.value < high.value ? -0.5 : 0.5);
        if (nearer.value < Math.min(over.value, high.value)) {
          points[n] = nearer;
        } else {
          // Nothing along that line is better: everything closes in on the best.
          for (let i = 1; i <= n; i++) {
            const at = points[i].at.map((v, j) => low.at[j] + 0.5 * (v - low.at[j]));
            points[i] = { at, value: value(at) };
          }
          used += n;
        }
      }
    }
    points.sort((a, b) => a.value - b.value);
    best = points[0];
  }
  return best;
}
