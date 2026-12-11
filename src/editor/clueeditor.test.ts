// What a tile's editor draws. Drawn on the server, as no page is needed to read it.
import { render } from 'svelte/server';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import ClueEditor from './ClueEditor.svelte';
import { app } from '../lib/app.svelte';
import { newGame, newRound, type BoardRound } from '../lib/model';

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
});
