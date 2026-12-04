import { describe, expect, it } from 'vitest';
import { newGame, newSlidesRound, type AskedQuestion, type Session } from '../../lib/model';
import { newSession } from '../../lib/session';
import { clockFits } from './clock';

const ask = (s: Session): AskedQuestion => ({
  id: 'p',
  at: 1,
  round: s.currentRound,
  from: 'Riddle cat',
  q: { questionSlide: { background: {}, elements: [] }, answerSlide: { background: {}, elements: [] } },
});

describe('clockFits: where the status line has ⏱️', () => {
  it('a clue, the tiebreaker, a board game, the Final’s wagers and question, a question pop-up', () => {
    const s = newSession(newGame());
    for (const phase of ['clue', 'tiebreaker', 'boardgame'] as const) expect(clockFits({ ...s, phase }, false)).toBe(true);
    expect(clockFits({ ...s, phase: 'final', finalStep: 'wagers' }, false)).toBe(true);
    expect(clockFits({ ...s, phase: 'final', finalStep: 'reveal' }, false)).toBe(false);
    expect(clockFits({ ...s, phase: 'board' }, false)).toBe(false);
    expect(clockFits({ ...s, phase: 'rpg' }, false)).toBe(false);
    expect(clockFits({ ...s, phase: 'rpg', asked: ask(s) }, false)).toBe(true);
    expect(clockFits({ ...s, phase: 'board', asked: ask(s) }, false)).toBe(true);
    // (A pop-up of another round is put away: no box for it.)
    expect(clockFits({ ...s, phase: 'board', asked: { ...ask(s), round: s.currentRound + 1 } }, false)).toBe(false);
    // (A countdown up: always, to pause it or put it away.)
    expect(clockFits({ ...s, phase: 'end' }, true)).toBe(true);
  });

  it('guard: a slides round never has the box, a pop-up up or not (decision 11)', () => {
    const game = newGame();
    game.rounds.unshift(newSlidesRound());
    const s = newSession(game);
    expect(clockFits({ ...s, phase: 'slides' }, false)).toBe(false);
    expect(clockFits({ ...s, phase: 'slides', asked: ask(s) }, false)).toBe(false);
  });
});
