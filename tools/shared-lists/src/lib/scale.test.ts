import { describe, expect, it } from 'vitest';
import { agreement, agreements, bandOf, MIN_BOTH, MIN_SCALE, scaleOf, USUAL, zOf } from './scale';
import type { Scored } from './view';

/** An account's scored titles: `{ title: score }`. */
const scored = (scores: Record<string, number>): Scored[] => Object.entries(scores).map(([key, score]) => ({ row: { key } as Scored['row'], score }));
const scale = (s: Scored[]) => scaleOf(s.map((x) => x.score));

describe('scaleOf', () => {
  it('is the scores’ mean and standard deviation', () => {
    const s = scaleOf([6, 7, 7, 8, 9, 5]);
    expect(s).toMatchObject({ n: 6, why: '' });
    expect(s.mean).toBeCloseTo(7, 12);
    expect(s.sd).toBeCloseTo(Math.sqrt(10 / 5), 12);
  });

  it('says why there is none: no scores, too few, or all the same', () => {
    expect(scaleOf([])).toEqual({ n: 0, mean: 0, sd: 0, why: 'none' });
    expect(scaleOf([8])).toEqual({ n: 1, mean: 8, sd: 0, why: 'few' });
    expect(scaleOf([6, 7, 8, 9])).toMatchObject({ n: 4, why: 'few' });
    expect([6, 7, 8, 9]).toHaveLength(MIN_SCALE - 1);
    expect(scaleOf([7, 7, 7, 7, 7, 7])).toEqual({ n: 6, mean: 7, sd: 0, why: 'same' });
    // (Tenths that don't add up exactly are still all the same.)
    expect(scaleOf(new Array<number>(7).fill(7.3))).toMatchObject({ mean: 7.3, sd: 0, why: 'same' });
  });
});

describe('zOf and bandOf', () => {
  it('measure a score from the mean, in standard deviations', () => {
    const s = scaleOf([6, 7, 7, 8, 9, 5]);
    expect(zOf(s, 7)).toBe(0);
    expect(zOf(s, 7 + s.sd)).toBeCloseTo(1, 12);
    expect(zOf(s, 4)).toBeCloseTo(-3 / s.sd, 12);
  });

  it('put a score under, at or over the usual: half a standard deviation either way is the usual', () => {
    expect([-2, -USUAL - 0.01, -USUAL, 0, USUAL, USUAL + 0.01, 3].map(bandOf)).toEqual([-1, -1, 0, 0, 0, 1, 1]);
  });
});

describe('agreement', () => {
  // A harsh account and a kind one, of one mind: what the first gives 2 to 8, the second gives 7 to 10.
  const harsh = scored({ a: 2, b: 3, c: 4, d: 5, e: 6, f: 7, g: 8 });
  const kind = scored({ a: 7, b: 7.5, c: 8, d: 8.5, e: 9, f: 9.5, g: 10 });

  it('is whole between accounts that put every title the same way on their own scales, however far apart their scores', () => {
    const found = agreement(harsh, scale(harsh), kind, scale(kind));
    expect(found.both).toHaveLength(7);
    expect(found.alike).toBeCloseTo(1, 12);
    expect(found.gap).toBeCloseTo(0, 12);
    expect(found.same).toBe(1);
    expect(found.both.find((t) => t.row.key === 'a')).toMatchObject({ a: 2, b: 7, apart: 0 });
    expect(found.both.find((t) => t.row.key === 'a')!.za).toBeCloseTo(found.both.find((t) => t.row.key === 'a')!.zb, 12);
    expect(found.both.find((t) => t.row.key === 'd')).toMatchObject({ za: 0, zb: 0 });
  });

  it('is −1 between accounts that put every title the opposite way', () => {
    const contrary = scored({ a: 10, b: 9.5, c: 9, d: 8.5, e: 8, f: 7.5, g: 7 });
    const found = agreement(harsh, scale(harsh), contrary, scale(contrary));
    expect(found.alike).toBeCloseTo(-1, 12);
    // The three in the middle are both accounts' usual; the rest are over for one and under for the other.
    expect(found.same).toBeCloseTo(3 / 7, 12);
    expect(found.both.filter((t) => t.apart === 2)).toHaveLength(4);
  });

  it('measures from each account’s own usual, not from the middle of what the two share', () => {
    // They share only what the first thinks its best, and the second its worst, though both order them alike.
    const first = scored({ a: 9, b: 9, c: 10, d: 10, e: 10, v: 3, w: 4, x: 5, y: 5, z: 6 });
    const second = scored({ a: 2, b: 2, c: 3, d: 3, e: 3, m: 8, n: 9, o: 9, p: 10, q: 10 });
    const found = agreement(first, scale(first), second, scale(second));
    expect(found.both).toHaveLength(5);
    // (Pearson's r over those five alone is 1: within them, the two rise together.)
    expect(found.alike).toBeLessThan(-0.8);
    expect(found.same).toBe(0);
    expect(found.both.every((t) => t.za > USUAL && t.zb < -USUAL && t.apart === 2)).toBe(true);
    expect(found.gap).toBeGreaterThan(1.5);
  });

  it('counts one band apart when one account puts a title at its usual and the other doesn’t', () => {
    const a = scored({ a: 5, b: 6, c: 7, d: 8, e: 9, f: 7 });
    const b = scored({ a: 5, b: 6, c: 9, d: 8, e: 9, f: 7 });
    const c = agreement(a, scale(a), b, scale(b)).both.find((t) => t.row.key === 'c')!;
    expect([bandOf(c.za), bandOf(c.zb), c.apart]).toEqual([0, 1, 1]);
  });

  it('has no figure for fewer than five titles both scored, but still lists them', () => {
    const few = scored({ a: 9, b: 8, c: 7, d: 6, m: 5, n: 10, o: 8 });
    const found = agreement(harsh, scale(harsh), few, scale(few));
    expect(found.both).toHaveLength(MIN_BOTH - 1);
    expect(found).toMatchObject({ alike: null, gap: null, same: null });
  });

  it('compares nothing with an account that has no scale', () => {
    const flat = scored({ a: 7, b: 7, c: 7, d: 7, e: 7, f: 7, g: 7 });
    expect(agreement(harsh, scale(harsh), flat, scale(flat))).toEqual({ both: [], alike: null, gap: null, same: null });
    const short = scored({ a: 7, b: 8, c: 9 });
    expect(agreement(short, scale(short), harsh, scale(harsh)).both).toEqual([]);
  });

  it('takes the titles to compare from one place and the scales from another', () => {
    // Only two of the kind account's titles are shown; its scale is still its seven scores'.
    const shown = kind.slice(0, 2);
    const found = agreement(harsh, scale(harsh), shown, scale(kind));
    expect(found.both.map((t) => t.row.key)).toEqual(['a', 'b']);
    expect(found.both[0].zb).toBeCloseTo(zOf(scale(kind), 7), 12);
  });

  it('has no figure when one account puts every title both scored exactly at its mean', () => {
    const level = scored({ a: 6, b: 6, c: 6, d: 6, e: 6, m: 2, n: 10, o: 4, p: 8 });
    const found = agreement(harsh, scale(harsh), level, scale(level));
    expect(found.both).toHaveLength(5);
    expect(found.alike).toBeNull();
    expect(found.gap).toBeGreaterThan(0);
  });
});

describe('agreements', () => {
  it('compares every two accounts, each pair seen from both sides', () => {
    const lists = [scored({ a: 2, b: 3, c: 4, d: 5, e: 6, f: 9 }), scored({ a: 7, b: 8, c: 8, d: 9, e: 10, f: 6 }), scored({ a: 5, b: 5 })];
    const grid = agreements(lists, lists.map(scale));
    expect(grid.map((row) => row.map((p) => p?.both.length ?? null))).toEqual([
      [null, 6, 0],
      [6, null, 0],
      [0, 0, null],
    ]);
    expect(grid[1][0]!.alike).toBe(grid[0][1]!.alike);
    const [there, back] = [grid[0][1]!.both[0], grid[1][0]!.both[0]];
    expect([back.a, back.b, back.za, back.zb]).toEqual([there.b, there.a, there.zb, there.za]);
  });
});
