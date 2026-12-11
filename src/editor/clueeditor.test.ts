// What a tile's editor draws. Drawn on the server, as no page is needed to read it.
import { render } from 'svelte/server';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import CardBar from './CardBar.svelte';
import ClueEditor from './ClueEditor.svelte';
import { app } from '../lib/app.svelte';
import { MAX_CARDS, newGame, newRound, setSlideText, textSlide, type BoardRound, type Clue, type ClueCard } from '../lib/model';
import RoundEditor from './RoundEditor.svelte';
import { NO_TYPED } from './tiletype';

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

  /** The round's first tile, with these fields, and what its window and the board page draw (tags out: words alone). */
  const first = (more: Partial<Clue> = {}) => {
    const round = app.game.rounds[0] as BoardRound;
    const clue = Object.assign(round.categories[0].clues[0], more);
    const window = () => render(ClueEditor, { props: { round, pos: { cat: 0, row: 0 }, onclose: () => {} } }).body;
    const words = (html: string) =>
      html
        .replace(/<!--.*?-->/gs, '')
        .replace(/<[^>]+>/g, ' ')
        .replace(/\s+/g, ' ');
    const page = () => render(RoundEditor, { props: { round } }).body;
    /** The tile on the board page: its spoken label, and its drawing. */
    const tile = () => {
      const html = /<button[^>]*data-tile="0,0".*?<\/button>/s.exec(page())?.[0] ?? '';
      return { label: /aria-label="([^"]*)"/.exec(html)?.[1] ?? '', words: words(html), html };
    };
    return { clue, window, words: () => words(window()), tile };
  };

  it('a 📽️ Just slides tile: no No answer tick, no Answer tab or box, and a line that says how it plays', () => {
    const { clue, window, words } = first();
    expect(window()).toMatch(/>📽️ Just slides<\/option>.*?<\/select>/s);
    expect(window()).not.toContain('No answer');
    expect(window()).toContain('data-field="a"');
    clue.noAnswer = true;
    clue.cards = [{ ...textSlide(), id: 'card', to: 'picker' }];
    const line = '📽️ Just slides: no answer slide. After the last slide, Next (N) goes back to the board.';
    expect(words()).toContain(line);
    for (const gone of ['data-field="a"', 'Same as the answer', 'Hidden until revealed', 'data-answer-step']) expect(window()).not.toContain(gone);
    expect(window()).toContain('Type what the slide says…');
    expect(window()).toContain('Add a slide after this one');
    expect(window()).toContain('Points a ✔ Right gives here. At 0, ▦ Done never asks about a picked player’s points.');
    // What its phones do: nothing without phone buzzers, then U. Its kept answer is said last.
    expect(words()).not.toMatch(/Phone buzzers stay off|is kept/);
    app.game.settings.buzzer = true;
    expect(words()).toContain(`${line} Phone buzzers stay off until you press U.`);
    setSlideText(clue.answerSlide, 'Doge');
    expect(words()).toContain(`${line} Phone buzzers stay off until you press U. Its answer slide is kept: pick another Type to get it back.`);
    clue.empty = true;
    expect(words()).not.toContain(line);
  });

  it('✍ Everyone answers is greyed and unticked on a 📽️ Just slides tile, with why; its tick and choices are kept for another Type', () => {
    const { clue, window, words, tile } = first({ everyone: true });
    clue.choices = [
      { id: '1', text: 'Shiba', right: true },
      { id: '2', text: 'Corgi' },
    ];
    /** ✍'s box and 🚫 No Pass's, as drawn, and ✍'s tooltip. */
    const drawn = () => {
      const html = window();
      const box = (name: string) => new RegExp(`<input[^>]*aria-label="${name}[^>]*>`).exec(html)?.[0] ?? '';
      const [typed, pass] = [box('✍ Everyone answers'), box('🚫 No Pass')];
      const title = /title="(✍ Everyone answers[^"]*)"/.exec(html)?.[1] ?? '';
      return { ticked: / checked/.test(typed), greyed: / disabled/.test(typed), passFixed: / disabled/.test(pass), choices: html.includes('Shiba'), title };
    };
    expect(drawn()).toMatchObject({ ticked: true, greyed: false, passFixed: true, choices: true });
    expect(tile().label).toContain(', everyone answers, multiple choice');
    clue.noAnswer = true;
    expect(drawn()).toEqual({ ticked: false, greyed: true, passFixed: false, choices: false, title: NO_TYPED.title });
    expect(NO_TYPED.title).toMatch(/no answer to judge .*A Standard tile has it/);
    expect(tile().label).not.toMatch(/everyone answers|multiple choice/);
    expect(tile().html).not.toContain('✍');
    // Unticked there before: greyed all the same.
    delete clue.everyone;
    expect(drawn()).toMatchObject({ ticked: false, greyed: true });
    clue.everyone = true;
    delete clue.noAnswer;
    expect(drawn()).toMatchObject({ ticked: true, greyed: false, choices: true });
    expect(words()).not.toContain('📽️ Just slides: no answer slide');
  });

  it('a card’s bar says when it shows the answer, and compares with none on a tile that has no answer step', () => {
    const card: ClueCard = { ...textSlide(), id: 'card', to: 'picker', name: 'Doge' };
    const answer = textSlide();
    setSlideText(card, 'Doge');
    setSlideText(answer, 'Doge');
    const rest = { index: 0, goesList: [], goesTo: () => '', goesTitle: '', phoneView: false, ongoes: () => {}, ondone: () => {} };
    const bar = (shown?: typeof answer) => render(CardBar, { props: { ...rest, card, question: [], answer: shown } }).body;
    expect(bar(answer)).toContain('This card shows the answer');
    expect(bar(answer)).toContain('what’s on the card, the question or the answer');
    expect(bar()).toContain('what’s on the card or the tile’s slides');
    expect(bar()).not.toContain('answer');
  });

  it('an older Daily Double ticked No answer says so, with a button to give it an answer step', () => {
    const { clue, window, words } = first({ type: 'dailyDouble', noAnswer: true });
    expect(words()).toContain(
      'This ⭐ Daily Double was ticked No answer in an earlier version: it has no answer step, and Next after its last slide goes back to the board.',
    );
    expect(window()).toContain('data-answer-step');
    expect(window()).not.toContain('data-field="a"');
    for (const [type, name] of [
      ['partner', '🤝 partner clue'],
      ['dice', '🎲 dice tile'],
      ['wheel', '🎡 wheel tile'],
    ] as const) {
      clue.type = type;
      setSlideText(clue.questionSlide, 'Who?');
      expect(words()).toContain(`This ${name} was ticked No answer`);
    }
    // (A wheel with nothing to ask: the mark means nothing there.)
    setSlideText(clue.questionSlide, '');
    expect(words()).not.toContain('was ticked No answer');
    setSlideText(clue.questionSlide, 'Who?');
    delete clue.noAnswer;
    expect(words()).not.toContain('was ticked No answer');
    expect(window()).toContain('data-field="a"');
  });

  it('on the board page: 📽️ and never a red No answer; an older one says No answer step', () => {
    const { clue, tile } = first();
    setSlideText(clue.questionSlide, 'Pick a box');
    expect([tile().words.includes('No answer'), tile().label.endsWith(', no answer')]).toEqual([true, true]);
    clue.noAnswer = true;
    clue.extraSlides = ['x1', 'x2'].map((id) => ({ ...textSlide(), id }));
    expect(tile().html).toContain('title="Just slides: its slides alone, no answer to reveal"');
    expect(tile().html).toContain('title="3 slides, shown in order"');
    expect(tile().words).not.toContain('No answer');
    expect(tile().label).toMatch(/, just slides, 3 slides: Pick a box$/);
    setSlideText(clue.questionSlide, '');
    expect(tile().words).toContain('Nothing on its slide yet');
    expect(tile().label).toMatch(/: nothing on its slide yet$/);
    clue.type = 'dailyDouble';
    setSlideText(clue.questionSlide, 'Pick a box');
    expect(tile().html).not.toContain('📽️');
    expect(tile().words).toContain('No answer step');
    expect(tile().label).toMatch(/: Pick a box, no answer step$/);
    clue.empty = true;
    expect(tile().words).not.toContain('No answer');
  });
});
