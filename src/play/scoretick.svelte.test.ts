import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ScoreTicker, TICK_MS, tickAt } from './scoretick.svelte';

describe('a score counting to its new value', () => {
  it('starts where it was, ends on the new score, whole numbers on the way, faster at first', () => {
    expect(tickAt(0, 400, 0)).toBe(0);
    expect(tickAt(0, 400, TICK_MS)).toBe(400);
    expect(tickAt(0, 400, TICK_MS * 5)).toBe(400);
    const mid = tickAt(0, 400, TICK_MS / 2);
    expect(Number.isInteger(mid) && mid > 200 && mid < 400).toBe(true);
    // Down, and below 0.
    const down = tickAt(200, -200, TICK_MS / 2);
    expect(down < 0 && down > -200).toBe(true);
    expect(tickAt(5, 5, 10)).toBe(5);
  });
});

describe('the plates’ scores', () => {
  let frames: FrameRequestCallback[] = [];
  let clock = 0;
  const run = (ms: number) => {
    clock += ms;
    const now = frames;
    frames = [];
    for (const f of now) f(clock);
  };
  beforeEach(() => {
    frames = [];
    clock = 0;
    vi.stubGlobal('requestAnimationFrame', (f: FrameRequestCallback) => frames.push(f));
    vi.stubGlobal('cancelAnimationFrame', () => (frames = []));
    vi.spyOn(performance, 'now').mockImplementation(() => clock);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('show a score as it is at first, then count to a new one', () => {
    const t = new ScoreTicker(() => false);
    t.to({ a: 100 });
    expect(t.at('a', 100)).toBe(100);
    t.to({ a: 500 });
    expect(t.at('a', 500)).toBe(100);
    run(TICK_MS / 2);
    const mid = t.at('a', 500);
    expect(mid > 100 && mid < 500).toBe(true);
    run(TICK_MS);
    expect(t.at('a', 500)).toBe(500);
    expect(frames.length).toBe(0);
    t.stop();
  });

  it('a new game (nothing scored yet) shows its scores as they are, not counting from the last game’s', () => {
    const last = new ScoreTicker(() => false);
    last.to({ d: 3000 });
    last.stop();
    const t = new ScoreTicker(() => false);
    expect(t.at('d', 0, true)).toBe(0);
    t.to({ d: 0 }, true);
    expect(t.at('d', 0)).toBe(0);
    expect(frames.length).toBe(0);
    t.stop();
  });

  it('with motion reduced, change at once', () => {
    const t = new ScoreTicker(() => true);
    t.to({ b: 100 });
    t.to({ b: 900 });
    expect(t.at('b', 900)).toBe(900);
    expect(frames.length).toBe(0);
  });

  it('plates drawn again (the board back after a clue) count on from what was shown last', () => {
    const first = new ScoreTicker(() => false);
    first.to({ c: 200 });
    first.stop();
    const again = new ScoreTicker(() => false);
    // (Before its effect runs: the last score shown, not the new one.)
    expect(again.at('c', 600)).toBe(200);
    again.to({ c: 600 });
    run(TICK_MS + 1);
    expect(again.at('c', 600)).toBe(600);
    again.stop();
  });
});
