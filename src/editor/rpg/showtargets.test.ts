// The hidden slide items a 👁 Show / 🙈 Hide button's picker offers. Drawn on the server, as no page is needed to read it.
import { render } from 'svelte/server';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import ActionListEditor from './ActionListEditor.svelte';
import { app } from '../../lib/app.svelte';
import { newGame, newImageEl, newRound, type Action, type BoardRound, type Clue } from '../../lib/model';

describe('a 👁 Show button’s picker', () => {
  const was = app.game;
  afterEach(() => void (app.game = was));
  let clue: Clue;
  beforeEach(() => {
    const game = newGame();
    game.rounds = [newRound('Round 1', 1, [200, 400])];
    app.game = game;
    clue = (app.game.rounds[0] as BoardRound).categories[0].clues[0];
    const covered = (id: string) => Object.assign(newImageEl('pic'), { id, cover: { look: 'card' } });
    clue.questionSlide.elements.push(covered('onSlide'));
    clue.answerSlide.elements.push(covered('onAnswer'));
  });
  /** The items offered to a button aimed at `item`, and what its select says it aims at when that is gone. */
  const offered = (item: string) => {
    const actions = [{ id: 'b', do: 'reveal', item }] as Action[];
    const html = render(ActionListEditor, { props: { actions } }).body;
    const select = /<select[^>]*data-show-target.*?<\/select>/s.exec(html)?.[0] ?? '';
    return [...select.matchAll(/<option value="i:([^"]*)"/g)].map((m) => m[1]);
  };

  it('leaves out one on the answer slide a 📽️ Just slides tile keeps, but for the button already aimed at it', () => {
    expect(offered('onSlide')).toEqual(['onSlide', 'onAnswer']);
    clue.noAnswer = true;
    expect(offered('onSlide')).toEqual(['onSlide']);
    expect(offered('onAnswer')).toEqual(['onSlide', 'onAnswer']);
  });
});
