import { describe, expect, it } from 'vitest';
import { between, betaTails, gammaTails, lnGamma, minimize, normTails, owenT, skewTails, tTails } from './stats';

/** An integral, summed (Simpson's rule): what the tails are checked against. */
function area(f: (x: number) => number, from: number, to: number, steps = 4000): number {
  const h = (to - from) / steps;
  let sum = f(from) + f(to);
  for (let i = 1; i < steps; i++) sum += f(from + i * h) * (i % 2 ? 4 : 2);
  return (sum * h) / 3;
}
const bell = (z: number) => Math.exp(-0.5 * z * z) / Math.sqrt(2 * Math.PI);

describe('lnGamma', () => {
  it('is the logarithm of the factorial before, and of √π at a half', () => {
    expect(lnGamma(1)).toBeCloseTo(0, 12);
    expect(lnGamma(10)).toBeCloseTo(Math.log(362880), 10);
    expect(lnGamma(0.5)).toBeCloseTo(Math.log(Math.sqrt(Math.PI)), 12);
    expect(lnGamma(100)).toBeCloseTo(359.1342053695754, 8);
    expect(lnGamma(0.1)).toBeCloseTo(2.252712651734206, 10);
  });
});

describe('the tails', () => {
  it('of the bell curve', () => {
    expect(normTails(0)).toEqual([0.5, 0.5]);
    expect(normTails(-1)[0]).toBeCloseTo(0.15865525393145707, 13);
    expect(normTails(1.96)[1]).toBeCloseTo(0.024997895148220435, 13);
    expect(normTails(1)[0] + normTails(1)[1]).toBeCloseTo(1, 14);
    // A thin tail keeps its digits, on either side.
    expect(normTails(6)[1] / 9.865876450377e-10).toBeCloseTo(1, 9);
    expect(normTails(-8)[0] / 6.220960574271785e-16).toBeCloseTo(1, 9);
    expect(normTails(Infinity)).toEqual([1, 0]);
    expect(normTails(-Infinity)).toEqual([0, 1]);
  });

  it('of the gamma: with a shape of 1 it is the exponential', () => {
    for (const x of [0.01, 0.5, 1, 3, 20]) {
      expect(gammaTails(1, x)[0]).toBeCloseTo(1 - Math.exp(-x), 13);
      expect(gammaTails(2, x)[1]).toBeCloseTo(Math.exp(-x) * (1 + x), 13);
    }
    expect(gammaTails(3, 0)).toEqual([0, 1]);
    expect(gammaTails(3, -2)).toEqual([0, 1]);
    // A large shape: half of it is under a little less than its mean.
    expect(gammaTails(900, 900)[0]).toBeCloseTo(0.5044, 3);
    expect(gammaTails(4.2, 3)[0]).toBeCloseTo(
      area((x) => Math.exp(3.2 * Math.log(x) - x - lnGamma(4.2)), 1e-9, 3),
      8,
    );
  });

  it('of the beta', () => {
    for (const x of [0.05, 0.3, 0.5, 0.9]) {
      expect(betaTails(x, 1, 1)[0]).toBeCloseTo(x, 13);
      expect(betaTails(x, 2, 1)[0]).toBeCloseTo(x * x, 13);
      expect(betaTails(x, 2, 2)[0]).toBeCloseTo(3 * x * x - 2 * x ** 3, 13);
      // Turned about, it is its own mirror.
      expect(betaTails(x, 5.5, 2.25)[0]).toBeCloseTo(betaTails(1 - x, 2.25, 5.5)[1], 13);
    }
    expect(betaTails(0, 2, 3)).toEqual([0, 1]);
    expect(betaTails(1, 2, 3)).toEqual([1, 0]);
    expect(betaTails(-1, 2, 3)).toEqual([0, 1]);
    // Shapes under 1 (a U) and large ones.
    expect(betaTails(0.5, 0.3, 0.3)[0]).toBeCloseTo(0.5, 12);
    expect(betaTails(0.5, 800, 800)[0]).toBeCloseTo(0.5, 10);
  });

  it('of Student’s t: one degree of freedom is Cauchy’s curve, many are the bell', () => {
    for (const t of [-30, -2, -0.3, 0, 0.001, 1, 5, 400]) {
      expect(tTails(t, 1)[0]).toBeCloseTo(0.5 + Math.atan(t) / Math.PI, 12);
      expect(tTails(t, 2)[0]).toBeCloseTo(0.5 + t / (2 * Math.sqrt(2 + t * t)), 12);
      expect(tTails(t, 1)[1]).toBeCloseTo(0.5 - Math.atan(t) / Math.PI, 12);
    }
    expect(tTails(1.3, 1e7)[0]).toBeCloseTo(normTails(1.3)[0], 6);
    // (The usual table: 2.228 leaves 2.5% above with 10.)
    expect(tTails(2.228138851986274, 10)[1]).toBeCloseTo(0.025, 10);
  });

  it('of the skew-normal: the bell with a shape of 0, and the areas under its own curve otherwise', () => {
    expect(skewTails(0.7, 0)).toEqual(normTails(0.7));
    for (const alpha of [-12, -3, -0.5, 0.4, 1, 2.5]) {
      for (const z of [-2.5, -0.8, 0, 0.3, 1.7, 3]) {
        const under = area((x) => 2 * bell(x) * normTails(alpha * x)[0], -12, z);
        expect(skewTails(z, alpha)[0]).toBeCloseTo(under, 9);
        expect(skewTails(z, alpha)[1]).toBeCloseTo(1 - under, 9);
      }
    }
    // As skewed as it gets, it is the right half of the bell, twice as tall.
    expect(skewTails(-0.5, 400)[0]).toBeCloseTo(0, 12);
    expect(skewTails(0.9, 400)[0]).toBeCloseTo(1 - 2 * normTails(0.9)[1], 6);
  });

  it('give what lies between two points from whichever side is the small one', () => {
    expect(between(normTails(-1), normTails(1))).toBeCloseTo(0.6826894921370859, 13);
    expect(between(normTails(7), normTails(8)) / (normTails(7)[1] - normTails(8)[1])).toBeCloseTo(1, 12);
    expect(between(normTails(7), normTails(8))).toBeGreaterThan(1e-12);
    expect(between(normTails(2), normTails(1))).toBe(0);
  });
});

describe('owenT', () => {
  it('is known where h is 0 and where a is 1', () => {
    for (const a of [0.2, 1, 3, 40]) expect(owenT(0, a)).toBeCloseTo(Math.atan(a) / (2 * Math.PI), 13);
    for (const h of [0.1, 1, 2.5]) expect(owenT(h, 1)).toBeCloseTo(0.5 * normTails(h)[0] * normTails(h)[1], 13);
  });

  it('is even in h and odd in a', () => {
    expect(owenT(-1.2, 0.7)).toBe(owenT(1.2, 0.7));
    expect(owenT(1.2, -0.7)).toBe(-owenT(1.2, 0.7));
    expect(owenT(1.2, 0)).toBe(0);
  });
});

describe('minimize', () => {
  it('finds the bottom of a bowl', () => {
    const { at, value } = minimize((x) => (x[0] - 3) ** 2 + 2 * (x[1] + 1) ** 2 + (x[2] - 0.5) ** 2 + 7, [0, 0, 0]);
    expect(at[0]).toBeCloseTo(3, 4);
    expect(at[1]).toBeCloseTo(-1, 4);
    expect(at[2]).toBeCloseTo(0.5, 4);
    expect(value).toBeCloseTo(7, 8);
  });

  it('follows a curved valley to its end (Rosenbrock’s)', () => {
    const { at } = minimize((x) => (1 - x[0]) ** 2 + 100 * (x[1] - x[0] ** 2) ** 2, [-1.2, 1], 0.4, 2000);
    expect(at[0]).toBeCloseTo(1, 3);
    expect(at[1]).toBeCloseTo(1, 3);
  });

  it('keeps away from where the function has no value', () => {
    const { at } = minimize((x) => (x[0] < 0 ? NaN : (Math.sqrt(x[0]) - 2) ** 2), [1]);
    expect(at[0]).toBeCloseTo(4, 3);
  });
});
