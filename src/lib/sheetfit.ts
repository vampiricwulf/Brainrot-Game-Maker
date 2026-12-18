// 📺 Show their sheet (PlayerSheet.svelte): every token line fits. Up to 7 or so lines, one column at 38 px, as it
// always was; with more, the lines go into columns and get smaller in steps until all of them fit. Past the last step
// (20 px, the smallest that still reads on a 720p stream), the lines that fit whole show and the last place says
// "+N more". A line is never cut. Pure: the component measures, this picks.

export interface SheetStep {
  cols: number;
  size: number;
}
export interface SheetFit extends SheetStep {
  shown: number;
}

/** The steps to try, in order. `wide`: the player has no stats, so the tokens have the whole sheet. */
export function sheetSteps(wide: boolean): SheetStep[] {
  const steps: [number, number][] = wide
    ? [
        [1, 38],
        [2, 38],
        [3, 38],
        [3, 30],
        [4, 30],
        [4, 24],
        [4, 20],
        [5, 20],
      ]
    : [
        [1, 38],
        [1, 30],
        [2, 30],
        [2, 24],
        [2, 20],
        [3, 20],
      ];
  return steps.map(([cols, size]) => ({ cols, size }));
}

/**
 * The first step at which all `n` lines fit; else the last step with as many lines as fit beside a "+N more" line
 * (`shown < n`). `overflows(step, shown)` lays that out and says whether anything runs past its box.
 */
export function fitSheet(steps: SheetStep[], n: number, overflows: (step: SheetStep, shown: number) => boolean): SheetFit {
  for (const step of steps) if (!overflows(step, n)) return { ...step, shown: n };
  const last = steps[steps.length - 1];
  // (Fitting is monotone: fewer lines never overflow where more didn't.)
  let lo = 0;
  let hi = n - 1;
  let best = 0;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (overflows(last, mid)) hi = mid - 1;
    else {
      best = mid;
      lo = mid + 1;
    }
  }
  return { ...last, shown: best };
}
