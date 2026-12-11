// A question button's window opened in a show (✎ Edit board) works on the game being played: its parts read that game,
// never the editor's copy. Here: the countdown's default and a card's name check (drawn on the server: these run with no
// page). The slide tabs' 📋 Paste slide, whose files go into that game, and the quick boxes' words, which take its clue
// text, are checked in tests/e2e/boardedit.mjs.
import { render } from 'svelte/server';
import { afterEach, describe, expect, it } from 'vitest';
import CardBar from '../CardBar.svelte';
import QuestionOptions from './QuestionOptions.svelte';
import { app } from '../../lib/app.svelte';
import { newGame, textSlide, type ClueCard } from '../../lib/model';

describe('the shared question parts read the game being edited', () => {
  const was = app.game;
  afterEach(() => {
    app.game = was;
    app.editGame = null;
  });
  const countdown = () => /placeholder="([^"]*)"/.exec(render(QuestionOptions, { props: { q: {}, only: ['countdown'] } }).body)?.[1];

  it('the countdown’s default is the played game’s in a show, the editor’s game’s otherwise', () => {
    app.game = newGame();
    app.game.settings.defaultTimerSeconds = 20;
    expect(countdown()).toBe('20');
    app.editGame = newGame();
    app.editGame.settings.defaultTimerSeconds = 45;
    expect(countdown()).toBe('45');
    app.editGame.settings.defaultTimerSeconds = null;
    expect(countdown()).toBe('none');
  });

  it('a card’s name is checked against the played game’s files', () => {
    const card: ClueCard = { ...textSlide(), id: 'c', to: 'picker', name: 'Golden crown' };
    card.elements = [{ id: 'pic', kind: 'image', media: 'm1', x: 0, y: 0, w: 10, h: 10 } as ClueCard['elements'][number]];
    const repeats = () =>
      render(CardBar, {
        props: {
          card,
          index: 0,
          goesList: ['picker'],
          goesTo: (to: string) => to,
          goesTitle: '',
          question: [],
          answer: textSlide(),
          phoneView: false,
          ongoes: () => {},
          ondone: () => {},
        },
      }).body.includes('data-name-repeats');
    app.game = newGame();
    expect(repeats()).toBe(false);
    app.editGame = newGame();
    app.editGame.media.push({ id: 'm1', name: 'golden crown.png', kind: 'image', mime: 'image/png', size: 1 } as (typeof app.editGame.media)[number]);
    expect(repeats()).toBe(true);
  });
});
