// 📺 Show their sheet fits every token line (seven-changes spec §6.4): the steps, and the fit picked from them.
import { describe, expect, it } from 'vitest';
import { fitSheet, sheetSteps, type SheetStep } from './sheetfit';

/** A fake layout: each step holds `rows` lines per column at its size; a "+N more" line takes a place too. */
const fake = (n: number) => {
  const cap = (s: SheetStep) => s.cols * Math.floor(380 / (s.size * 1.5));
  return { cap, overflows: (s: SheetStep, shown: number) => shown + (shown < n ? 1 : 0) > cap(s) };
};

describe('sheetSteps', () => {
  it('both start as the sheet always was, one column at 38 px; sizes never rise and none is under 20', () => {
    for (const wide of [false, true]) {
      const steps = sheetSteps(wide);
      expect(steps[0]).toEqual({ cols: 1, size: 38 });
      for (let i = 1; i < steps.length; i++) expect(steps[i].size).toBeLessThanOrEqual(steps[i - 1].size);
      expect(Math.min(...steps.map((s) => s.size))).toBeGreaterThanOrEqual(20);
    }
    expect(sheetSteps(false).at(-1)).toEqual({ cols: 3, size: 20 });
    expect(sheetSteps(true).at(-1)).toEqual({ cols: 5, size: 20 });
  });
});

describe('fitSheet', () => {
  const steps = sheetSteps(false);

  it('3 lines: one column at 38 px, all shown', () => {
    expect(fitSheet(steps, 3, fake(3).overflows)).toEqual({ cols: 1, size: 38, shown: 3 });
  });

  it('more than the first step holds: the first step that holds them all', () => {
    const { cap, overflows } = fake(15);
    expect(cap(steps[0])).toBeLessThan(15);
    const fit = fitSheet(steps, 15, overflows);
    const first = steps.find((s) => cap(s) >= 15)!;
    expect(fit).toEqual({ ...first, shown: 15 });
  });

  it('more than the last step holds: the last step, as many as fit beside the “+N more” line', () => {
    const { cap, overflows } = fake(200);
    const last = steps.at(-1)!;
    expect(fitSheet(steps, 200, overflows)).toEqual({ ...last, shown: cap(last) - 1 });
  });

  it('no lines: the first step, none shown', () => {
    expect(fitSheet(steps, 0, fake(0).overflows)).toEqual({ cols: 1, size: 38, shown: 0 });
  });

  it('nothing fits even alone: none shown, at the last step', () => {
    expect(fitSheet(steps, 5, () => true)).toEqual({ ...steps.at(-1)!, shown: 0 });
  });
});
