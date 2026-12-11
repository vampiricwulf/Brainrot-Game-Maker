// What a tile's editor draws. Drawn on the server, as no page is needed to read it.
import { render } from 'svelte/server';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import ClueEditor from './ClueEditor.svelte';
import { app } from '../lib/app.svelte';
import { MAX_CARDS, newGame, newRound, textSlide, type BoardRound, type ClueCard } from '../lib/model';

describe('a tile’s editor', () => {
  const was = app.game;
  beforeEach(() => {
    app.game = newGame();
    app.game.rounds = [newRound('Round 1', 1, [200, 400])];
  });
  afterEach(() => void (app.game = was));

  it('an Empty tile has no slides or slide tools, only 📋 Question ▾ (a pasted question brings it back)', () => {
    const round = app.game.rounds[0] as BoardRound;
    const body = () => render(ClueEditor, { props: { round, pos: { cat: 0, row: 0 }, onclose: () => {} } }).body;
    expect(body()).toContain('＋ Add slide');
    expect(body().split('📋 Question ▾')).toHaveLength(2);
    round.categories[0].clues[0].empty = true;
    expect(body()).not.toContain('＋ Add slide');
    expect(body().split('📋 Question ▾')).toHaveLength(2);
  });

  it('its Question is the shared body, in a tile’s words: who a card is for by its Type, and how many a clue holds', () => {
    const round = app.game.rounds[0] as BoardRound;
    const clue = round.categories[0].clues[0];
    const body = () => render(ClueEditor, { props: { round, pos: { cat: 0, row: 0 }, onclose: () => {} } }).body;
    const card = (i: number): ClueCard => ({ ...textSlide(), id: `card${i}`, to: 'giver' });
    clue.cards = [card(0)];
    clue.type = 'partner';
    expect(body()).toContain(
      '🤫 Card 1: only the players you hand it to see it, never on stream. It starts with the describer. F2: rename it; right-click: its menu',
    );
    expect(body()).toContain('a slide only the players you hand it to see (never on stream)"');
    clue.type = 'standard';
    clue.wager = true;
    clue.cards = [{ ...card(0), to: 'playing' }];
    expect(body()).toContain('It starts with everyone playing.');
    expect(body()).toContain('offered in the host panel when this tile is played');
    clue.cards = Array.from({ length: MAX_CARDS }, (_, i) => card(i));
    expect(body()).toContain(`A clue holds ${MAX_CARDS} cards`);
  });
});
