// What masks the panel's amounts in one window while the open tile's value is hidden in play (worth.ts).
import { describe, expect, it } from 'vitest';
import { jeopardyGame } from '../../lib/testgame';
import type { BoardRound } from '../../lib/model';
import { applyScore, newSession, openClue } from '../../lib/session';
import { revealKey } from '../../lib/hidden';
import { amountHidden, tileWorthHidden, worthHidden } from './worth';

function setup() {
  const g = jeopardyGame();
  g.players = ['Ann', 'Bob'].map((name) => ({ id: name[0].toLowerCase(), name, color: '#e6194b' }));
  const round = g.rounds[0] as BoardRound;
  const clue = round.categories[0].clues[1];
  Object.assign(clue, { value: 777, hideValue: true });
  const s = newSession(g);
  s.intro = null;
  openClue(s, { round: 0, cat: 0, row: 1 }, g);
  /** [a chip's amounts, the Amount box's] as the panel asks. */
  const masked = (dual = false, amount: number | null = 777, own = false) => [worthHidden(g, s, dual), amountHidden(g, s, dual, amount, own)];
  return { g, s, round, clue, masked };
}

describe('the open tile’s value on the panel', () => {
  it('is masked in one window only, until the value is shown or points count on the tile', () => {
    const { g, s, round, clue, masked } = setup();
    expect(masked()).toEqual([true, true]);
    expect(masked(true)).toEqual([false, false]);
    s.reveals = { [revealKey({ kind: 'value', round: round.id, clue })]: true };
    expect(masked()).toEqual([false, false]);
    s.reveals = {};
    const [e] = applyScore(s, g, ['b'], -777, 'x', clue.id);
    expect(masked()).toEqual([false, false]);
    e.undone = true;
    expect(masked()).toEqual([true, true]);
    clue.hideValue = undefined;
    expect(masked()).toEqual([false, false]);
  });

  it('a number the host typed is said; a chip’s ✔ / ✘ still give the tile’s value, so they stay masked', () => {
    const { masked } = setup();
    expect(masked(false, 50, true)).toEqual([true, false]);
  });

  it('a question pop-up is judged at its own worth: nothing of it is masked', () => {
    const { g, s, clue, masked } = setup();
    const q = { questionSlide: clue.questionSlide, answerSlide: clue.answerSlide };
    s.asked = { id: 'q1', at: 5, round: 0, from: 'Riddle', value: 200, q };
    expect(masked(false, 200, true)).toEqual([false, false]);
    expect(masked(false, null)).toEqual([false, false]);
    // (One worth nothing leaves the tile's value in the Amount box: that's still the tile's.)
    delete s.asked.value;
    expect(masked()).toEqual([false, true]);
    expect(tileWorthHidden(g, s, false)).toBe(true);
  });

  it('a Daily Double masks the tile’s value until its question, where what counts is the wager', () => {
    const { s, clue, masked } = setup();
    clue.type = 'dailyDouble';
    s.dd = { stage: 'splash', playerId: 'a' };
    expect(masked()).toEqual([true, true]);
    s.dd = { stage: 'question', playerId: 'a', wager: 500 };
    expect(masked(false, 500)).toEqual([false, false]);
  });

  it('nothing is masked with no tile open', () => {
    const { s, masked } = setup();
    s.phase = 'board';
    expect(masked(false, null)).toEqual([false, false]);
  });
});
