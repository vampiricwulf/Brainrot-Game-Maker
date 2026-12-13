import { describe, expect, it } from 'vitest';
import { barsOf, curveOf, edges, FAMILY_NAME, fitScores, MIN_FIT, offBy, quality, ROUGH, sampleOf, type FamilyId, type Fitted, type Model } from './fit';
import { between, betaTails, gammaTails, normTails, skewTails, tTails, type Tails } from './stats';

/** `count` of each score. */
const of = (counts: Record<number, number>): number[] => Object.entries(counts).flatMap(([score, count]) => new Array<number>(count).fill(Number(score)));

/**
 * `n` scores as a distribution would give them, to the nearest step: of each score, as many as it expects (all that
 * lies beyond the scale's ends given its lowest and highest score).
 */
function drawn(tails: (score: number) => Tails, n: number, step = 1, lo = 1, hi = 10): number[] {
  const scores: number[] = [];
  for (let s = lo; s <= hi + 1e-9; s += step) {
    const low: Tails = s === lo ? [0, 1] : tails(s - step / 2);
    const high: Tails = s + step > hi + 1e-9 ? [1, 0] : tails(s + step / 2);
    for (let i = Math.round(n * between(low, high)); i > 0; i--) scores.push(Number(s.toFixed(1)));
  }
  return scores;
}
const model = (f: Fitted, family: FamilyId): Model => f.models.find((m) => m.family === family)!;
const value = (m: Model, name: string): number => m.params.find((p) => p.name === name)!.value;
const families = (f: Fitted) => f.models.map((m) => m.family);

describe('sampleOf', () => {
  it('counts whole scores from 1 to 10', () => {
    const s = sampleOf(of({ 6: 2, 7: 5, 9: 3 }));
    expect(s.grid).toEqual({ step: 1, lo: 1, hi: 10 });
    expect(s.counts).toEqual([0, 0, 0, 0, 0, 2, 5, 0, 3, 0]);
    expect([s.n, s.distinct]).toEqual([10, 3]);
    expect(s.mean).toBeCloseTo(7.4, 12);
    expect(s.sd).toBeCloseTo(Math.sqrt((2 * 1.4 ** 2 + 5 * 0.4 ** 2 + 3 * 1.6 ** 2) / 9), 12);
    expect(edges(s.grid)).toEqual([0.5, 10.5]);
  });

  it('finds the step the scores are in: halves, tenths', () => {
    expect(sampleOf([7, 7.5, 9, 10]).grid).toEqual({ step: 0.5, lo: 1, hi: 10 });
    expect(sampleOf([7, 7.5, 9, 10]).counts).toHaveLength(19);
    expect(sampleOf([7.3, 8, 9.1]).grid).toEqual({ step: 0.1, lo: 1, hi: 10 });
    // To the tenth, however the number came.
    expect(sampleOf([7.04, 8, 8.96]).counts).toEqual([0, 0, 0, 0, 0, 0, 1, 1, 1, 0]);
    expect(sampleOf([7.04, 8, 8.96]).mean).toBe(8);
  });

  it('takes stars for what they are: every other score isn’t left out, it isn’t there', () => {
    const s = sampleOf(of({ 3: 1, 5: 4, 7: 6, 9: 2 }));
    expect(s.grid).toEqual({ step: 2, lo: 1, hi: 9 });
    expect(s.counts).toEqual([0, 1, 4, 6, 2]);
    expect(edges(s.grid)).toEqual([0, 10]);
  });

  it('doesn’t guess a step from two scores', () => {
    expect(sampleOf(of({ 7: 4, 9: 4 })).grid).toEqual({ step: 1, lo: 1, hi: 10 });
    expect(sampleOf([7.5, 9]).grid.step).toBe(0.5);
    expect(sampleOf([8]).grid).toEqual({ step: 1, lo: 1, hi: 10 });
  });

  it('runs under 1 where a score is', () => {
    expect(sampleOf([0.5, 3, 7.5]).grid).toEqual({ step: 0.5, lo: 0.5, hi: 10 });
  });

  it('is empty without scores, and leaves out what is no score', () => {
    expect(sampleOf([])).toMatchObject({ n: 0, mean: 0, sd: 0, distinct: 0 });
    expect(sampleOf([0, -3, NaN, 8]).n).toBe(1);
    expect(sampleOf([8]).sd).toBe(0);
  });
});

describe('fitScores: when no curve is fitted', () => {
  it('says why, and fits nothing', () => {
    expect(fitScores([])).toMatchObject({ why: 'none', best: null, models: [] });
    expect(fitScores(of({ 6: 3, 7: 3, 8: 3 }))).toMatchObject({ why: 'few', best: null });
    expect(fitScores([8])).toMatchObject({ why: 'few', best: null });
    expect(fitScores(of({ 8: 40 }))).toMatchObject({ why: 'same', best: null });
    expect(fitScores(of({ 7: 30, 8: 30 }))).toMatchObject({ why: 'two', best: null });
    expect(of({ 6: 3, 7: 3, 8: 3 })).toHaveLength(MIN_FIT - 1);
  });

  it('still counts the scores', () => {
    const f = fitScores(of({ 8: 40 }));
    expect(f.sample).toMatchObject({ n: 40, mean: 8, sd: 0, distinct: 1 });
    expect(barsOf(f.sample).filter((b) => b.count)).toEqual([{ from: 7.5, to: 8.5, label: '8', count: 40, share: 1, height: 1, expect: null }]);
    expect(curveOf(barsOf(f.sample))).toEqual([]);
  });

  it('fits three different scores with the two-parameter curves only: the others would meet them whatever they were', () => {
    const f = fitScores(of({ 6: 5, 7: 12, 8: 6 }));
    expect(families(f).sort()).toEqual(['beta', 'gamma', 'normal']);
    expect(families(fitScores(of({ 6: 5, 7: 12, 8: 6, 9: 1 }))).sort()).toEqual(['beta', 'gamma', 'normal', 'skew', 't']);
  });
});

describe('fitScores: which distribution', () => {
  it('finds a Gaussian’s mean and standard deviation from its scores, and chooses it', () => {
    const f = fitScores(drawn((s) => normTails((s - 7) / 1.5), 4000));
    expect(f.best!.family).toBe('normal');
    expect(value(f.best!, 'mean')).toBeCloseTo(7, 2);
    expect(value(f.best!, 'SD')).toBeCloseTo(1.5, 2);
    expect(f.best!.off).toBeLessThan(0.002);
    expect(quality(f.best!)).toBe('fits');
    // The others are no better, and are charged for the parameter more.
    expect(model(f, 't').behind).toBeGreaterThan(1.9);
    expect(model(f, 'skew').behind).toBeGreaterThan(1.9);
  });

  it('chooses Student’s t for heavy tails', () => {
    const f = fitScores(drawn((s) => tTails((s - 7.5) / 0.6, 2), 3000));
    expect(f.best!.family).toBe('t');
    expect(value(f.best!, 'centre')).toBeCloseTo(7.5, 1);
    expect(value(f.best!, 'scale')).toBeCloseTo(0.6, 1);
    expect(value(f.best!, 'df')).toBeCloseTo(2, 0);
    expect(model(f, 'normal').behind).toBeGreaterThan(100);
  });

  it('chooses the skew-normal for a slope on one side', () => {
    const f = fitScores(drawn((s) => skewTails((s - 9.6) / 2.6, -4), 3000));
    expect(f.best!.family).toBe('skew');
    expect(value(f.best!, 'location')).toBeCloseTo(9.6, 0);
    expect(value(f.best!, 'shape')).toBeLessThan(-2);
    expect(model(f, 'normal').behind).toBeGreaterThan(20);
  });

  it('chooses the gamma for a harsh account, whose scores pile up low and trail off high', () => {
    const f = fitScores(drawn((s) => gammaTails(4, s / 0.9), 3000));
    expect(f.best!.family).toBe('gamma');
    expect(value(f.best!, 'shape')).toBeCloseTo(4, 0);
    expect(value(f.best!, 'scale')).toBeCloseTo(0.9, 1);
  });

  it('chooses the beta, stretched over the scale, for scores hard against its top', () => {
    const f = fitScores(drawn((s) => betaTails((s - 0.5) / 10, 5, 1.2), 3000));
    expect(f.best!.family).toBe('beta');
    expect(value(f.best!, 'α')).toBeCloseTo(5, 0);
    expect(value(f.best!, 'β')).toBeCloseTo(1.2, 1);
  });

  it('lists every candidate, the best first, each by how far behind it is', () => {
    const f = fitScores(drawn((s) => normTails((s - 6.5) / 1.8), 500));
    const n = f.sample.n;
    expect(f.models).toHaveLength(5);
    expect(f.models[0]).toBe(f.best);
    expect(f.best!.behind).toBe(0);
    expect(f.models.map((m) => m.aicc)).toEqual([...f.models.map((m) => m.aicc)].sort((a, b) => a - b));
    for (const m of f.models) {
      // AICc: twice the parameters less twice the log-likelihood, and the small-sample correction.
      const k = m.free;
      expect(m.aicc).toBeCloseTo(2 * k - 2 * m.logLik + (2 * k * (k + 1)) / (n - k - 1), 6);
      expect(m.behind).toBeCloseTo(m.aicc - f.best!.aicc, 9);
      // What it expects of the scores is all of them, and is what its likelihood was counted from.
      expect(m.expect.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 9);
      expect(f.sample.counts.reduce((sum, c, i) => sum + (c ? c * Math.log(m.expect[i]) : 0), 0)).toBeCloseTo(m.logLik, 6);
      expect(FAMILY_NAME[m.family]).toBeTruthy();
    }
    expect(
      f.models
        .filter((m) => m.free === 3)
        .map((m) => m.family)
        .sort(),
    ).toEqual(['skew', 't']);
  });

  it('counts what lies beyond the scale at its ends: scores piled at 10 are a curve cut off, not a bad fit', () => {
    // An account whose usual would be 9.3 if the scale went on: nearly half its scores are 10.
    const f = fitScores(drawn((s) => normTails((s - 9.3) / 1.5), 2000));
    const gauss = model(f, 'normal');
    expect(f.sample.counts[9] / f.sample.n).toBeGreaterThan(0.4);
    expect(gauss.expect[9]).toBeCloseTo(f.sample.counts[9] / f.sample.n, 2);
    expect(value(gauss, 'mean')).toBeCloseTo(9.3, 1);
    expect(f.sample.mean).toBeLessThan(9.1);
    expect(gauss.off).toBeLessThan(0.01);
  });

  it('fits halves, tenths and stars on their own steps', () => {
    const halves = fitScores(drawn((s) => normTails((s - 6.8) / 1.6), 2000, 0.5));
    expect(halves.sample.grid.step).toBe(0.5);
    expect(value(model(halves, 'normal'), 'mean')).toBeCloseTo(6.8, 1);
    expect(value(model(halves, 'normal'), 'SD')).toBeCloseTo(1.6, 1);

    const tenths = fitScores(drawn((s) => normTails((s - 7.2) / 1.3), 3000, 0.1));
    expect(tenths.sample.grid.step).toBe(0.1);
    expect(value(model(tenths, 'normal'), 'mean')).toBeCloseTo(7.2, 1);
    expect(value(model(tenths, 'normal'), 'SD')).toBeCloseTo(1.3, 1);

    const stars = fitScores(drawn((s) => normTails((s - 6.2) / 2.1), 1000, 2, 1, 9));
    expect(stars.sample.grid).toEqual({ step: 2, lo: 1, hi: 9 });
    expect(value(model(stars, 'normal'), 'mean')).toBeCloseTo(6.2, 1);
    expect(model(stars, 'normal').off).toBeLessThan(0.01);
  });

  it('holds a curve no narrower than a quarter of a step, and says so', () => {
    // All but all in one score: the narrowest curve would still be narrower.
    const f = fitScores(of({ 6: 1, 7: 200, 8: 1, 9: 1 }));
    const sd = model(f, 'normal').params.find((p) => p.name === 'SD')!;
    expect(sd.value).toBeGreaterThanOrEqual(0.25);
    for (const m of f.models) for (const p of m.params) expect(Number.isFinite(p.value)).toBe(true);
    const skewed = fitScores(drawn((s) => skewTails((s - 9.9) / 3, -400), 600));
    expect(model(skewed, 'skew').params.find((p) => p.name === 'shape')).toMatchObject({ value: -30, limit: true });
    expect(model(fitScores(drawn((s) => normTails((s - 7) / 1.5), 4000)), 'normal').params.some((p) => p.limit)).toBe(false);
  });

  it('gives the same answer for the same scores, in whatever order, without fitting again', () => {
    const scores = drawn((s) => normTails((s - 7) / 1.2), 120);
    expect(fitScores([...scores].reverse())).toBe(fitScores(scores));
  });
});

describe('how well it fits', () => {
  it('is rough for two humps, which none of the five has', () => {
    const f = fitScores(of({ 3: 40, 4: 10, 8: 10, 9: 40, 10: 10 }));
    expect(f.best).not.toBeNull();
    expect(f.best!.off).toBeGreaterThan(0.3);
    expect(f.best!.chi!.p).toBeLessThan(0.001);
    expect(f.best!.chi!.w).toBeGreaterThan(1);
    expect(quality(f.best!)).toBe('rough');
  });

  it('is untested with too few scores to test with', () => {
    const f = fitScores(of({ 5: 1, 6: 3, 7: 4, 8: 3, 9: 1 }));
    expect(f.best).not.toBeNull();
    expect(f.best!.chi).toBeNull();
    expect(quality(f.best!)).toBe('untested');
  });

  it('is close when a great many scores tell a small difference', () => {
    // A Gaussian’s scores, but for one in thirty moved from 7 to 8.
    const scores = drawn((s) => normTails((s - 7) / 1.5), 30000);
    let moved = 1000;
    const nudged = scores.map((s) => (s === 7 && moved-- > 0 ? 8 : s));
    const gauss = model(fitScores(nudged), 'normal');
    expect(gauss.chi!.p).toBeLessThan(0.001);
    expect(gauss.chi!.w).toBeGreaterThan(0.03);
    expect(gauss.chi!.w).toBeLessThan(ROUGH);
    expect(quality(gauss)).toBe('close');
  });

  it('tests against scores taken together until five of each are expected', () => {
    const f = fitScores(drawn((s) => normTails((s - 7) / 1.5), 200));
    const gauss = model(f, 'normal');
    // 1 to 4 are one group (the Gaussian expects under 5 of them together until 4), then 5 to 9 each, and 10 with 9.
    expect(gauss.chi!.df).toBeGreaterThanOrEqual(2);
    expect(gauss.chi!.df).toBeLessThanOrEqual(5);
    expect(gauss.chi!.p).toBeGreaterThan(0.9);
    // Nothing beyond what chance alone would give.
    expect(gauss.chi!.w).toBe(0);
  });
});

describe('barsOf and curveOf', () => {
  const f = fitScores(drawn((s) => normTails((s - 7) / 1.5), 1000));

  it('draws a bar a score, as tall as its share of the scores', () => {
    const bars = barsOf(f.sample, f.best);
    expect(bars).toHaveLength(10);
    expect(bars.map((b) => b.label)).toEqual(['1', '2', '3', '4', '5', '6', '7', '8', '9', '10']);
    expect(bars[6]).toMatchObject({ from: 6.5, to: 7.5, count: f.sample.counts[6] });
    expect(bars[6].height).toBeCloseTo(f.sample.counts[6] / 1000, 12);
    expect(bars[6].expect).toBeCloseTo(f.best!.expect[6], 12);
    expect(barsOf(f.sample)[6].expect).toBeNull();
    expect(barsOf(sampleOf([]))).toEqual([]);
  });

  it('says how far the bars are from the curve, in scores', () => {
    const bars = barsOf(f.sample, f.best);
    expect(offBy(bars)).toBeCloseTo(f.best!.off, 12);
    expect(offBy(barsOf(f.sample))).toBeNull();
    expect(offBy([])).toBeNull();
    // Tenths are compared five to a bar, as they are drawn: score by score, chance alone would put far more of them out.
    const tenths = fitScores(drawn((s) => normTails((s - 7.2) / 1.3), 300, 0.1).filter((_, i) => i % 3 !== 1));
    expect(offBy(barsOf(tenths.sample, tenths.best))!).toBeLessThan(tenths.best!.off / 2);
  });

  it('makes a half-step bar twice as tall for the same share, so the bars’ areas are the shares', () => {
    const bars = barsOf(sampleOf([7, 7.5, 7.5, 9]));
    const at = bars.find((b) => b.label === '7.5')!;
    expect([at.from, at.to, at.share, at.height]).toEqual([7.25, 7.75, 0.5, 1]);
    expect(bars.reduce((sum, b) => sum + b.height * (b.to - b.from), 0)).toBeCloseTo(1, 12);
  });

  it('puts tenths five to a bar, the top bar a whole one', () => {
    const tenths = fitScores(drawn((s) => normTails((s - 7.2) / 1.3), 3000, 0.1));
    const bars = barsOf(tenths.sample, tenths.best);
    expect(bars[bars.length - 1]).toMatchObject({ label: '9.6–10', to: 10.05 });
    expect(bars[bars.length - 1].from).toBeCloseTo(9.55, 9);
    expect(bars[0].label).toBe('1');
    expect(bars.reduce((sum, b) => sum + b.count, 0)).toBe(tenths.sample.n);
    expect(bars.reduce((sum, b) => sum + b.expect!, 0)).toBeCloseTo(1, 9);
  });

  it('bends the curve through what the fit expects of each bar, level at its top, and never beyond the bars it lies between', () => {
    const bars = barsOf(f.sample, f.best);
    const knots = curveOf(bars);
    expect(knots).toHaveLength(10);
    knots.forEach(([score, height], i) => {
      expect(score).toBe(i + 1);
      expect(height).toBeCloseTo(f.best!.expect[i], 12);
    });
    const top = knots.reduce((best, k) => (k[1] > best[1] ? k : best));
    expect(top[0]).toBe(7);
    expect(top[2]).toBe(0);
    for (let i = 1; i < knots.length - 1; i++) {
      const [before, after] = [knots[i][1] - knots[i - 1][1], knots[i + 1][1] - knots[i][1]];
      // (Fritsch and Carlson's bound: a slope within three times the gentler rise keeps the line between its points.)
      expect(Math.abs(knots[i][2])).toBeLessThanOrEqual(3 * Math.min(Math.abs(before), Math.abs(after)) + 1e-12);
      if (before * after > 0) expect(Math.sign(knots[i][2])).toBe(Math.sign(before));
    }
  });

  it('keeps the curve at a narrow fit’s bars, where the distribution itself would stand over them', () => {
    // Sevens and eights: the Gaussian between them is twice as tall at 7.5 as either bar.
    const narrow = fitScores(of({ 6: 1, 7: 60, 8: 58, 9: 1 }));
    const knots = curveOf(barsOf(narrow.sample, narrow.best));
    expect(Math.max(...knots.map((k) => k[1]))).toBeLessThan(0.55);
  });
});
