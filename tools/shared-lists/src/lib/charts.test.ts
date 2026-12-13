import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { alikeColor, CHART_NAMES, scoreColor, sortBars, whoColor, type Bar } from './charts';
import { CHART_IDS } from './view';

const bar = (value: string, count: number, avg: number | null, by: number[] = []): Bar => ({
  value,
  count,
  avg,
  by: by.map((n) => ({ count: n, mean: null })),
});
const bars = [bar('Drama', 5, 8.1, [5, 0]), bar('Action', 9, 7.2, [2, 7]), bar('comedy', 5, null, [1, 4]), bar('Sci-Fi', 2, 9, [2, 2])];
const names = (order: Parameters<typeof sortBars>[1]) => sortBars(bars, order).map((b) => b.value);

describe('sortBars', () => {
  it('puts the most titles first, the same count by name', () => {
    expect(names('count')).toEqual(['Action', 'comedy', 'Drama', 'Sci-Fi']);
  });

  it('puts the best average first, and what has none last', () => {
    expect(names('avg')).toEqual(['Sci-Fi', 'Drama', 'Action', 'comedy']);
  });

  it('orders by name, whatever the case', () => {
    expect(names('name')).toEqual(['Action', 'comedy', 'Drama', 'Sci-Fi']);
  });

  it('orders by what one account has most of', () => {
    expect(names(0)).toEqual(['Drama', 'Action', 'Sci-Fi', 'comedy']);
    expect(names(1)).toEqual(['Action', 'comedy', 'Sci-Fi', 'Drama']);
  });

  it('orders by the label shown, when there is one, and leaves what it was given as it was', () => {
    const given = [
      { value: '2', label: 'B', count: 1 },
      { value: '1', label: 'C', count: 1 },
      { value: '3', label: 'A', count: 1 },
    ];
    expect(sortBars(given, 'name').map((b) => b.value)).toEqual(['3', '2', '1']);
    expect(given.map((b) => b.value)).toEqual(['2', '1', '3']);
  });
});

describe('the colours', () => {
  const hueOf = (c: string) => Number(/hsl\((\d+)/.exec(c)?.[1]);

  it('run from red for a low score to green for a high one', () => {
    expect(hueOf(scoreColor(1))).toBe(0);
    expect(hueOf(scoreColor(10))).toBe(160);
    expect([5, 6, 7, 7.5, 8, 9].map((s) => hueOf(scoreColor(s)))).toEqual([12, 32, 55, 75, 95, 135]);
    // (What no site gives, but a file might.)
    expect(hueOf(scoreColor(14))).toBe(160);
    expect(hueOf(scoreColor(0))).toBe(0);
  });

  it('leave what has no score the colour it had', () => {
    expect(scoreColor(null)).toBe('inherit');
    expect(scoreColor(undefined)).toBe('inherit');
  });

  it('run from red for opposite tastes to green for the same', () => {
    expect(hueOf(alikeColor(-1))).toBe(0);
    expect(hueOf(alikeColor(1))).toBe(150);
    expect(hueOf(alikeColor(0.5))).toBeGreaterThan(hueOf(alikeColor(0)));
  });

  it('tell eight accounts apart, and come round again for the ninth', () => {
    const eight = Array.from({ length: 8 }, (_, i) => whoColor(i));
    expect(new Set(eight).size).toBe(8);
    expect(whoColor(8)).toBe(whoColor(0));
  });
});

describe('the charts', () => {
  it('each have a name', () => {
    expect(Object.keys(CHART_NAMES).sort()).toEqual([...CHART_IDS].sort());
  });

  it('each have a colour in app.css', () => {
    const css = readFileSync(new URL('../app.css', import.meta.url), 'utf8');
    for (const id of CHART_IDS) expect(css).toMatch(new RegExp(`--c-${id}: #[0-9a-f]{6};`));
  });
});
