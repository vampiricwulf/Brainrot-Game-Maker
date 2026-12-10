import { describe, expect, it } from 'vitest';
import { ago, stale } from './when';

const now = Date.UTC(2025, 5, 15, 12);
const back = (ms: number) => ago(now - ms, now);
const [minute, hour, day] = [60_000, 3_600_000, 86_400_000];

describe('ago', () => {
  it('says how long ago in the largest unit that fits', () => {
    expect(back(20_000)).toBe('just now');
    expect(back(minute)).toBe('1 minute ago');
    expect(back(59 * minute)).toBe('59 minutes ago');
    expect(back(hour)).toBe('1 hour ago');
    expect(back(23 * hour)).toBe('23 hours ago');
    expect(back(day)).toBe('yesterday');
    expect(back(6 * day)).toBe('6 days ago');
    expect(back(13 * day)).toBe('13 days ago');
    expect(back(14 * day)).toBe('2 weeks ago');
    expect(back(59 * day)).toBe('8 weeks ago');
    expect(back(60 * day)).toBe('1 month ago');
    expect(back(200 * day)).toBe('6 months ago');
    expect(back(364 * day)).toBe('11 months ago');
    expect(back(365 * day)).toBe('1 year ago');
    expect(back(800 * day)).toBe('2 years ago');
  });

  it('takes a time ahead of the clock as now', () => {
    expect(back(-5 * hour)).toBe('just now');
  });
});

describe('stale', () => {
  it('is a day or more', () => {
    expect(stale(now - 23 * hour, now)).toBe(false);
    expect(stale(now - day, now)).toBe(true);
  });
});
