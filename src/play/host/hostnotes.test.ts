import { describe, expect, it } from 'vitest';
import { jeopardyGame } from '../../lib/testgame';
import { newSession, openClue, reveal, startTiebreaker } from '../../lib/session';
import { notesShowNow } from './hostnotes';

const REF = { round: 0, cat: 0, row: 1 };

function clueOpen() {
  const g = jeopardyGame();
  const s = newSession(g);
  s.intro = null;
  openClue(s, REF, g);
  return { g, s };
}

describe('📝 host notes on the status line in one window', () => {
  it('a ✍ clue where everyone answers: they wait for the answer, as the Final’s do', () => {
    const { s } = clueOpen();
    expect(s.phase).toBe('clue');
    expect(notesShowNow(s, true)).toBe(false);
    reveal(s);
    expect(notesShowNow(s, true)).toBe(true);
  });

  it('a buzz-in clue: at once (hosts judge by them)', () => {
    const { s } = clueOpen();
    expect(notesShowNow(s, false)).toBe(true);
  });

  it('the Final: only once its answer is up, never on its title card', () => {
    const { s } = clueOpen();
    s.phase = 'final';
    for (const step of ['wagers', 'question'] as const) {
      s.finalStep = step;
      expect(notesShowNow(s, false)).toBe(false);
    }
    for (const step of ['answer', 'reveal'] as const) {
      s.finalStep = step;
      expect(notesShowNow(s, false)).toBe(true);
    }
    s.intro = { stage: 'title', revealed: 0 };
    expect(notesShowNow(s, false)).toBe(false);
  });

  it('the tiebreaker and slides: at once', () => {
    const { s } = clueOpen();
    startTiebreaker(s);
    expect(s.phase).toBe('tiebreaker');
    expect(notesShowNow(s, true)).toBe(true);
    s.phase = 'slides';
    expect(notesShowNow(s, false)).toBe(true);
  });
});
