import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { REVEAL_MS, hoverReveal } from './hoverreveal';

describe('hoverReveal', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  function watch() {
    const seen: boolean[] = [];
    const r = hoverReveal((v) => seen.push(v));
    return { r, seen };
  }

  it('shows nothing until the mouse moves', () => {
    const { seen } = watch();
    vi.advanceTimersByTime(REVEAL_MS * 3);
    expect(seen).toEqual([]);
  });

  it('a single mousemove (the window opened or uncovered under a still cursor) shows nothing', () => {
    const { r, seen } = watch();
    r.move(10, 10);
    vi.advanceTimersByTime(REVEAL_MS);
    expect(seen).toEqual([]);
  });

  it('shows on a move and hides once the mouse has been still for REVEAL_MS', () => {
    const { r, seen } = watch();
    r.move(10, 10);
    r.move(12, 10);
    expect(seen).toEqual([true]);
    vi.advanceTimersByTime(REVEAL_MS - 1);
    expect(seen).toEqual([true]);
    vi.advanceTimersByTime(1);
    expect(seen).toEqual([true, false]);
  });

  it('each move keeps it a while longer, without saying so again', () => {
    const { r, seen } = watch();
    r.move(10, 10);
    r.move(11, 10);
    vi.advanceTimersByTime(REVEAL_MS - 100);
    r.move(12, 10);
    vi.advanceTimersByTime(REVEAL_MS - 100);
    expect(seen).toEqual([true]);
    vi.advanceTimersByTime(100);
    expect(seen).toEqual([true, false]);
  });

  it('a mousemove at the same point (the page moved under a still cursor) neither shows it nor keeps it', () => {
    const { r, seen } = watch();
    r.move(10, 10);
    r.move(11, 10);
    vi.advanceTimersByTime(REVEAL_MS);
    r.move(11, 10);
    expect(seen).toEqual([true, false]);
    vi.advanceTimersByTime(REVEAL_MS);
    r.move(12, 10);
    expect(seen).toEqual([true, false, true]);
  });

  it('hides at once when the pointer leaves the window; coming back, the first event only says where it is', () => {
    const { r, seen } = watch();
    r.move(5, 5);
    r.move(6, 5);
    r.leave();
    expect(seen).toEqual([true, false]);
    vi.advanceTimersByTime(REVEAL_MS * 2);
    r.move(6, 5);
    expect(seen).toEqual([true, false]);
    r.move(7, 5);
    expect(seen).toEqual([true, false, true]);
  });

  it('dispose stops the timer', () => {
    const { r, seen } = watch();
    r.move(1, 1);
    r.move(2, 1);
    r.dispose();
    vi.advanceTimersByTime(REVEAL_MS * 2);
    expect(seen).toEqual([true]);
  });
});
