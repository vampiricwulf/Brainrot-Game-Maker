import { describe, expect, it } from 'vitest';
import { jeopardyGame } from '../../lib/testgame';
import { textSlide, type AskedQuestion } from '../../lib/model';
import { newSession, openClue, reveal, startTiebreaker } from '../../lib/session';
import { askedNotes, clueNotes, finalNotes, notesShowNow, tiebreakerNotes } from './hostnotes';

const REF = { round: 0, cat: 0, row: 1 };

function clueOpen() {
  const g = jeopardyGame();
  const s = newSession(g);
  s.intro = null;
  openClue(s, REF, g);
  return { g, s };
}

describe('📝 host notes on the status line in one window: one rule for every Question', () => {
  it('a ✍ clue where everyone answers: they wait for the answer, as the Final’s do', () => {
    const { s } = clueOpen();
    expect(s.phase).toBe('clue');
    expect(notesShowNow(clueNotes(s, true))).toBe(false);
    reveal(s);
    expect(notesShowNow(clueNotes(s, true))).toBe(true);
  });

  it('a buzz-in clue: at once (hosts judge by them)', () => {
    const { s } = clueOpen();
    expect(notesShowNow(clueNotes(s, false))).toBe(true);
  });

  it('the Final: only once its answer is up, never on its title card', () => {
    const { s } = clueOpen();
    s.phase = 'final';
    for (const step of ['wagers', 'question'] as const) {
      s.finalStep = step;
      expect(notesShowNow(finalNotes(s))).toBe(false);
    }
    for (const step of ['answer', 'reveal'] as const) {
      s.finalStep = step;
      expect(notesShowNow(finalNotes(s))).toBe(true);
    }
    s.intro = { stage: 'title', revealed: 0 };
    expect(notesShowNow(finalNotes(s))).toBe(false);
  });

  it('the tiebreaker: at once by buzz-in or out loud; typed on phones, once its answer is up', () => {
    const { s } = clueOpen();
    startTiebreaker(s);
    expect(s.phase).toBe('tiebreaker');
    expect(notesShowNow(tiebreakerNotes(s, false))).toBe(true);
    expect(notesShowNow(tiebreakerNotes(s, true))).toBe(false);
    s.tiebreakerRevealed = true;
    expect(notesShowNow(tiebreakerNotes(s, true))).toBe(true);
  });

  it('a question pop-up: at once out loud; typed on phones, once its answer is up', () => {
    const a: AskedQuestion = { id: 'p', at: 1, round: 0, from: 'Riddle cat', q: { questionSlide: textSlide('Q'), answerSlide: textSlide('A') } };
    expect(notesShowNow(askedNotes(a, false))).toBe(true);
    expect(notesShowNow(askedNotes(a, true))).toBe(false);
    a.revealed = true;
    expect(notesShowNow(askedNotes(a, true))).toBe(true);
  });
});
