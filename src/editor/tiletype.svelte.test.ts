import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ANSWER_KEPT, makeTile, olderStepless, tileType, type TileType } from './tiletype';
import { app } from '../lib/app.svelte';
import { history, startHistory, undo } from '../lib/history.svelte';
import { newGame, newRound, setSlideText, slideText, type BoardRound, type Clue, type ClueType } from '../lib/model';
import { CARD_COPIED } from '../lib/ops';
import { watchGame } from '../lib/watch.svelte';

const was = app.game;
const round = () => app.game.rounds[0] as BoardRound;
const clue = (): Clue => round().categories[0].clues[0];
const steps = () => history.entries.map((e) => e.label);
const make = (kind: TileType) => makeTile(round(), clue(), kind, 'Memes $200');

/** A board whose first tile has a question and an answer, and these fields, as a game the history watches. */
function open(more: Partial<Clue> = {}): void {
  const game = newGame();
  game.rounds = [newRound('Round 1', 1, [200, 400])];
  app.game = game;
  setSlideText(clue().questionSlide, 'Who?');
  setSlideText(clue().answerSlide, 'Doge');
  Object.assign(clue(), more);
  startHistory(app.game, watchGame(app.game));
  app.toast = '';
}

describe('a tile’s Type', () => {
  beforeEach(() => open());
  afterEach(() => void (app.game = was));

  it('is one of seven: an older tile ticked No answer beside another type shows that type', () => {
    expect(tileType(clue())).toBe('standard');
    expect(tileType({ ...clue(), wager: true })).toBe('wager');
    expect(tileType({ ...clue(), noAnswer: true })).toBe('slides');
    for (const type of ['dailyDouble', 'partner', 'wheel', 'dice'] as ClueType[]) {
      const old = { ...clue(), type, noAnswer: true as const };
      expect([tileType(old), olderStepless(old), olderStepless({ ...old, noAnswer: undefined })]).toEqual([type, true, false]);
    }
    expect(olderStepless({ ...clue(), noAnswer: true })).toBe(false);
    // (A wheel with nothing to ask has no answer step whatever its mark says.)
    open({ type: 'wheel', noAnswer: true });
    setSlideText(clue().questionSlide, '');
    setSlideText(clue().answerSlide, '');
    expect(olderStepless(clue())).toBe(false);
  });

  it('made Just slides: one step, a toast that the answer is kept, and one Undo', () => {
    make('slides');
    expect(steps()).toEqual(['Made Memes $200 a Just slides tile']);
    expect(app.toast).toBe(ANSWER_KEPT);
    expect([tileType(clue()), slideText(clue().answerSlide)]).toEqual(['slides', 'Doge']);
    undo();
    expect([tileType(clue()), 'noAnswer' in clue()]).toEqual(['standard', false]);
  });

  it('says nothing of an answer that was never written, nor as a Just slides tile gets its answer back', () => {
    setSlideText(clue().answerSlide, '');
    make('slides');
    expect(app.toast).toBe('');
    open({ noAnswer: true });
    make('standard');
    expect([steps(), app.toast, tileType(clue()), slideText(clue().answerSlide)]).toEqual([['Made Memes $200 a standard tile'], '', 'standard', 'Doge']);
  });

  it('a Just slides tile made a partner clue has its answer copied to Card 1, as any tile with an answer', () => {
    open({ noAnswer: true });
    make('partner');
    expect([steps(), app.toast]).toEqual([['Made Memes $200 a partner clue (card: a copy of the answer)'], CARD_COPIED]);
    expect(slideText(clue().cards![0])).toBe('Doge');
  });

  it('an older tile with no answer step has one again once its Type changes, and a toast says so', () => {
    open({ type: 'dailyDouble', noAnswer: true });
    make('wheel');
    expect([tileType(clue()), 'noAnswer' in clue(), app.toast]).toEqual(['wheel', false, 'Memes $200 has an answer step again']);
    // (Both toasts in one: only one shows at a time.)
    open({ type: 'dailyDouble', noAnswer: true });
    make('partner');
    expect(app.toast).toBe(`Memes $200 has an answer step again. ${CARD_COPIED}`);
    // (Made Just slides, it has none still.)
    open({ type: 'dailyDouble', noAnswer: true });
    make('slides');
    expect([tileType(clue()), app.toast]).toEqual(['slides', ANSWER_KEPT]);
  });
});
