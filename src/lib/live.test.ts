import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  addTime,
  codeOnCover,
  clockText,
  isLong,
  LONG_SOUND_S,
  leftText,
  clockWords,
  newLive,
  playSound,
  soonLeft,
  SOON_NOW_MS,
  startTimer,
  tileToolUp,
  timerBack,
  TIMER_BACK_MS,
  timerRemaining,
  timerResumed,
  toggleTimer,
  type Overlay,
} from './live';

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(1_000_000);
});
afterEach(() => vi.useRealTimers());

describe('the countdown', () => {
  it('remembers the seconds it was started with, for ↺ Restart, whatever +10/−10 did since', () => {
    const live = newLive();
    startTimer(live, 30);
    addTime(live, 10);
    addTime(live, 10);
    expect([live.timer!.total, live.timer!.start]).toEqual([50, 30]);
  });

  it('gets more or less time without restarting, paused or not', () => {
    const live = newLive();
    startTimer(live, 30);
    vi.advanceTimersByTime(12_000);
    addTime(live, 10);
    expect(timerRemaining(live.timer!)).toBe(28);
    toggleTimer(live);
    addTime(live, -10);
    expect([timerRemaining(live.timer!), live.timer!.startedAt]).toEqual([18, null]);
    // Never below nothing left.
    addTime(live, -60);
    expect(timerRemaining(live.timer!)).toBe(0);
  });

  it('says the time left once, for screen readers, after each change', () => {
    const live = newLive();
    startTimer(live, 30);
    expect(clockWords(live.timer!, 'start')).toBe('Countdown: 30 s');
    vi.advanceTimersByTime(1500);
    toggleTimer(live);
    expect(clockWords(live.timer!, 'start')).toBe('Countdown paused at 29 s');
    addTime(live, 10);
    expect(clockWords(live.timer!, 'more')).toBe('+10 s: 39 s left');
    addTime(live, -10);
    expect(clockWords(live.timer!, 'less')).toBe('−10 s: 29 s left');
  });

  it('shows whole seconds under a minute, then m:ss (300 s is 5:00)', () => {
    expect([0, 0.2, 9, 45, 59.1].map(clockText)).toEqual(['0', '1', '9', '45', '1:00']);
    expect([60, 61, 90, 300, 599, 3600].map(clockText)).toEqual(['1:00', '1:01', '1:30', '5:00', '9:59', '60:00']);
    // (The check's words say the same: "23 s left", "4:59 left".)
    expect([23, 299].map(leftText)).toEqual(['23 s', '4:59']);
  });

  it('runs again when time is added after it ran out', () => {
    const live = newLive();
    startTimer(live, 5);
    // As the host's watcher marks it.
    Object.assign(live.timer!, { elapsed: 5, startedAt: null, expired: true, expiredAt: Date.now() });
    addTime(live, -10);
    expect(live.timer!.expired).toBe(true);
    addTime(live, 10);
    expect([live.timer!.expired, timerRemaining(live.timer!)]).toEqual([false, 10]);
    // Its next run-out is a new moment for TIME'S UP (the old one's time is forgotten).
    expect(live.timer!.expiredAt).toBeUndefined();
    vi.advanceTimersByTime(4000);
    expect(timerRemaining(live.timer!)).toBe(6);
  });

  it('comes back after an Undo with the time it had left, paused or not', () => {
    const live = newLive();
    startTimer(live, 30);
    vi.advanceTimersByTime(12_000);
    // A right answer took it off here…
    const stopped = { ...live.timer! };
    const at = Date.now();
    vi.advanceTimersByTime(20_000);
    // …and the Undo puts it back: 18 seconds left, running from now.
    const back = timerResumed(stopped, at);
    expect([timerRemaining(back), back.start]).toEqual([18, 30]);
    vi.advanceTimersByTime(3000);
    expect(timerRemaining(back)).toBe(15);
    // Paused when it was taken off: still paused, with what it had left.
    startTimer(live, 30);
    vi.advanceTimersByTime(10_000);
    toggleTimer(live);
    const held = timerResumed({ ...live.timer! }, Date.now());
    vi.advanceTimersByTime(5000);
    expect([timerRemaining(held), held.startedAt]).toEqual([20, null]);
  });

  it('kept with the game, comes back after a reload with the time it had left: running after a moment, else paused', () => {
    const live = newLive();
    startTimer(live, 30);
    vi.advanceTimersByTime(12_000);
    // The page went away here, with 18 seconds left…
    const kept = { ...live.timer! };
    const left = Date.now();
    // …and came back a few seconds later: it runs on from 18.
    vi.advanceTimersByTime(4000);
    const back = timerBack(kept, left, false);
    expect([timerRemaining(back), back.startedAt]).toEqual([18, Date.now()]);
    // Back covered (viewers saw a cover meanwhile), or after a long gap: paused at 18 (the host starts it again).
    const covered = timerBack(kept, left, true);
    expect([timerRemaining(covered), covered.startedAt, covered.expired]).toEqual([18, null, false]);
    vi.advanceTimersByTime(TIMER_BACK_MS);
    const late = timerBack(kept, left, false);
    expect([timerRemaining(late), late.startedAt, late.expired]).toEqual([18, null, false]);
    expect(late.start).toBe(30);
    // Paused when the page went away: still paused, with what it had left.
    startTimer(live, 30);
    vi.advanceTimersByTime(10_000);
    toggleTimer(live);
    const pausedAt = Date.now();
    vi.advanceTimersByTime(5000);
    const paused = timerBack({ ...live.timer! }, pausedAt, false);
    expect([timerRemaining(paused), paused.startedAt]).toEqual([20, null]);
    // No time left as it went away: back run out, its TIME'S UP moment long past (never again on stream).
    startTimer(live, 5);
    vi.advanceTimersByTime(5000);
    const outAt = Date.now();
    vi.advanceTimersByTime(3000);
    const out = timerBack({ ...live.timer! }, outAt, false);
    expect([timerRemaining(out), out.startedAt, out.expired, out.expiredAt]).toEqual([0, null, true, outAt]);
    // Run out already: as it was.
    const done = { ...out, expiredAt: 123 };
    expect(timerBack(done, outAt, false)).toEqual(done);
  });
});

describe('the “Starting soon” countdown', () => {
  it('counts down in whole seconds, then says “Starting now!” (0) for a while, then goes (null)', () => {
    const at = 1_000_000;
    expect(soonLeft(undefined, at)).toBeNull();
    expect(soonLeft(at, at - 60_000)).toBe(60);
    expect(soonLeft(at, at - 1_500)).toBe(2);
    expect(soonLeft(at, at)).toBe(0);
    expect(soonLeft(at, at + SOON_NOW_MS - 1)).toBe(0);
    expect(soonLeft(at, at + SOON_NOW_MS)).toBeNull();
    expect(soonLeft(at, at + 10 * 60_000)).toBeNull();
    expect(SOON_NOW_MS).toBe(30_000);
  });
});

describe('a wheel or dice tile', () => {
  const wheel = (nonce: string): Overlay => ({ kind: 'wheel', nonce, name: 'Wheel', segments: [], rotation: 0, spin: null, result: null });
  const clue = { id: 'q1', type: 'wheel' };

  it('waits for its own tool only, under the scores too', () => {
    const live = newLive();
    live.overlay = wheel('a');
    // A wheel opened over another clue's question (W), not the tile's own.
    expect(tileToolUp(live, clue)).toBe(false);
    live.toolTile = 'q1';
    expect(tileToolUp(live, clue)).toBe(true);
    // Spun and landed, it's still up: its question comes once it's closed.
    if (live.overlay?.kind === 'wheel') live.overlay.spin = { from: 0, to: 1, startedAt: 0, duration: 500 };
    expect(tileToolUp(live, clue)).toBe(true);
    live.overlay = { kind: 'scoreboard', nonce: 's', under: live.overlay };
    expect(tileToolUp(live, clue)).toBe(true);
    // Dice rolled over the wheel: the question no longer waits on a wheel.
    live.overlay = {
      kind: 'dice',
      nonce: 'd',
      name: 'd6',
      preset: { id: 'd6', name: 'd6', showTotal: false, dice: [] },
      roll: null,
      startedAt: 0,
      duration: 0,
    };
    expect(tileToolUp(live, clue)).toBe(false);
    live.overlay = null;
    expect(tileToolUp(live, clue)).toBe(false);
  });
});

describe('codeOnCover', () => {
  it('reads which code the cover shows, an older app’s true as the new code', () => {
    expect([codeOnCover({}), codeOnCover({ coverCode: 'join' }), codeOnCover({ coverCode: 'new' }), codeOnCover({ coverCode: true })]).toEqual([
      null,
      'join',
      'new',
      'new',
    ]);
  });
});

describe('Playing now: which game sounds are long', () => {
  it('a button’s sound once its length is known to be 8 s or more, or unknown or endless (a stream)', () => {
    expect(LONG_SOUND_S).toBe(8);
    expect(isLong({ role: 'sound' }, 8)).toBe(true);
    expect(isLong({ role: 'sound' }, 7.9)).toBe(false);
    expect(isLong({}, 2)).toBe(false);
    expect(isLong({ role: 'sound' }, Infinity)).toBe(true);
    expect(isLong({}, NaN)).toBe(true);
  });

  it('the round intro’s and the Final’s think music always (they may go on a while)', () => {
    expect(isLong({ role: 'intro' }, 1)).toBe(true);
    expect(isLong({ role: 'think' }, 3)).toBe(true);
  });

  it('playSound keeps what its row is called (a short cue has none)', () => {
    const live = newLive();
    playSound(live, 'm_intro', true, 0.5, 'builtin:roundIntro', 'intro');
    expect(live.sound).toMatchObject({ media: 'm_intro', cut: true, volume: 0.5, fallback: 'builtin:roundIntro', role: 'intro' });
    playSound(live, 'builtin:right');
    expect(live.sound && 'role' in live.sound).toBe(false);
  });
});
