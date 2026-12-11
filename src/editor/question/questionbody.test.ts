// The one Question editor body in the Final's page and the tiebreaker's: each keeps its own words (a question button's
// window: questionwindow.test.ts). Drawn on the server, as no page is needed to read them.
import { render } from 'svelte/server';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import FinalEditor from '../FinalEditor.svelte';
import TiebreakerEditor from '../TiebreakerEditor.svelte';
import { app } from '../../lib/app.svelte';
import { newFinalRound, newGame, textSlide, type ClueCard, type FinalRound } from '../../lib/model';

describe('the Question editor’s body', () => {
  const was = app.game;
  const card = (): ClueCard => ({ ...textSlide(), id: 'card', to: 'playing', name: 'Tip' });
  beforeEach(() => {
    const game = newGame();
    game.rounds = [{ ...newFinalRound(), cards: [card()] }];
    game.tiebreaker = { questionSlide: textSlide(), answerSlide: textSlide(), cards: [card()] };
    app.game = game;
  });
  afterEach(() => void (app.game = was));

  it('in the Final’s page: its placeholders, its notes’ own field, its cards for the players', () => {
    const body = render(FinalEditor, { props: { round: app.game.rounds[0] as FinalRound } }).body;
    expect(body).toContain('Type the final question…');
    expect(body).toContain('data-field="round-notes"');
    expect(body).toContain('🤫 Tip: only the players you send it to see it, never on stream. It starts with everyone playing');
    expect(body).not.toContain('••••');
    expect(body).toContain('📋 Question ▾');
  });

  it('in the tiebreaker’s: for the tied players; off, there is none', () => {
    const page = () => render(TiebreakerEditor).body;
    expect(page()).toContain('Type the tiebreaker question…');
    expect(page()).toContain('📋 Question ▾');
    expect(page()).toContain('🤫 Tip: only the tied players you send it to see it, never on stream. It starts with the tied players');
    delete app.game.tiebreaker;
    expect(page()).toContain('No tiebreaker in this game.');
    expect(page()).not.toContain('role="tab"');
    expect(page()).not.toContain('📋 Question ▾');
  });
});
