import { describe, expect, it } from 'vitest';
import { MIDGAME_MARK_MS, markFresh } from './midgame';

describe('markFresh', () => {
  const now = 1_800_000_000_000;
  it('honours a mark left a moment or a few hours ago', () => {
    expect(markFresh(String(now - 5_000), now)).toBe(true);
    expect(markFresh(String(now - 3 * 60 * 60 * 1000), now)).toBe(true);
  });
  it('drops a stale mark: opening the app days later goes to the editor', () => {
    expect(markFresh(String(now - MIDGAME_MARK_MS), now)).toBe(false);
    expect(markFresh(String(now - 3 * 24 * 60 * 60 * 1000), now)).toBe(false);
  });
  it('drops a missing, garbled or future mark', () => {
    expect(markFresh(null, now)).toBe(false);
    expect(markFresh('', now)).toBe(false);
    expect(markFresh('yes', now)).toBe(false);
    expect(markFresh('12.5', now)).toBe(false);
    expect(markFresh(String(now + 24 * 60 * 60 * 1000), now)).toBe(false);
  });
});
