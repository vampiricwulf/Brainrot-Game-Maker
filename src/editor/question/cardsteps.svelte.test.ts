import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cardSteps, type CardHolder, type CardSteps } from './cardsteps.svelte';
import { app } from '../../lib/app.svelte';
import { history, redo, startHistory, undo } from '../../lib/history.svelte';
import {
  finalName,
  MAX_CARDS,
  newFinalRound,
  newGame,
  newRound,
  slideText,
  setSlideText,
  textSlide,
  type Action,
  type CardGoesTo,
  type StatField,
} from '../../lib/model';
import type { ClueSide, Place } from '../../lib/nav.svelte';
import { questionHolder } from '../../lib/ops';
import { askGoesToLabel, finalGoesToLabel, tbGoesToLabel, tileGoesToLabel } from '../../lib/partner';
import { watchGame } from '../../lib/watch.svelte';

/** Where each kind of Question keeps its cards, and what its place tells the steps. */
interface Kind {
  holder: () => CardHolder;
  name: () => string;
  start?: () => CardGoesTo;
  /** Who a new card goes to, then the step's words for another choice. */
  to: CardGoesTo;
  next: [CardGoesTo, string];
  goes: (to: CardGoesTo) => string;
  place: (side: ClueSide, slide?: string) => Place;
}
const KINDS: Record<string, () => Kind> = {
  'a tile': () => {
    const round = app.game.rounds[0];
    if (round.mode !== 'board') throw new Error('no board');
    const cat = round.categories[0];
    return {
      holder: () => cat.clues[0],
      name: () => 'Memes $200',
      to: 'picker',
      next: ['others', 'everyone else'],
      goes: (to) => tileGoesToLabel('standard', to, false),
      place: (side, slide) => ({ tab: 'round', round: round.id, part: { kind: 'clue', category: cat.id, clue: cat.clues[0].id, side, slide } }),
    };
  },
  'the Final': () => {
    const round = app.game.rounds[1];
    if (round.mode !== 'final') throw new Error('no Final');
    return {
      holder: () => round,
      name: () => finalName(round),
      start: () => 'playing',
      to: 'playing',
      next: ['nobody', 'nobody'],
      goes: (to) => finalGoesToLabel(to, false),
      place: (side, slide) => ({ tab: 'round', round: round.id, part: { kind: 'final', side, slide } }),
    };
  },
  'the tiebreaker': () => ({
    holder: () => app.game.tiebreaker!,
    name: () => 'the tiebreaker',
    start: () => 'playing',
    to: 'playing',
    next: ['nobody', 'nobody'],
    goes: (to) => tbGoesToLabel(to, false),
    place: (side, slide) => (side === 'card' ? { tab: 'tiebreaker', card: slide } : { tab: 'tiebreaker', side, slide }),
  }),
  'a question button': () => {
    const a = app.game.statFields![0].onUse![0] as Extract<Action, { do: 'question' }>;
    return {
      holder: () => questionHolder(a),
      name: () => 'the question',
      start: () => 'picker',
      to: 'picker',
      next: ['playing', 'everyone'],
      goes: (to) => askGoesToLabel(to, false),
      place: (side, slide) => ({ tab: 'stats', stat: 'potion', ask: { action: 'ask', side, slide } }),
    };
  },
};

describe.each(Object.keys(KINDS))('the card steps of %s', (which) => {
  const was = app.game;
  let kind: Kind;
  let steps: CardSteps;
  let at = 0;
  /** The card tab open (-1: the question's). */
  let open = -1;
  const cards = () => kind.holder().cards ?? [];
  const label = () => history.entries[history.index - 1]?.label;
  const top = () => history.entries[history.index - 1];

  beforeEach(() => {
    const game = newGame();
    game.rounds = [newRound('Jeopardy!', 1), newFinalRound()];
    game.tiebreaker = { questionSlide: textSlide(), answerSlide: textSlide() };
    const ask: Action = { id: 'ask', do: 'question', question: textSlide(), answer: textSlide() };
    game.statFields = [{ id: 'potion', name: 'Potion', type: 'number', onUse: [ask] } as StatField];
    game.theme.clueFont = 'Bangers';
    app.game = game;
    startHistory(app.game, watchGame(app.game));
    kind = KINDS[which]();
    at = 0;
    open = -1;
    steps = cardSteps({
      holder: kind.holder,
      name: kind.name,
      start: kind.start,
      goes: kind.goes,
      full: () => 'It is full',
      place: (id) => (id ? kind.place('card', id) : kind.place('q')),
      openPlace: () => (open < 0 ? kind.place('q') : kind.place('card', cards()[open]?.id)),
      at: () => at,
      open: (i) => ((open = i), (at = Math.max(0, i))),
    });
  });
  afterEach(() => {
    app.game = was;
    app.toast = '';
  });

  it('＋ adds one at the end, in the clue text, going to its place’s own start, and opens it', () => {
    steps.add();
    steps.add();
    expect(cards().map((c) => c.to)).toEqual([kind.to, kind.to]);
    expect(cards()[0].elements[0]).toMatchObject({ kind: 'text', font: 'Bangers' });
    expect(open).toBe(1);
    expect(label()).toBe(`Added card 2 to ${kind.name()}`);
    // Undone: the tab open before (Card 1); redone: the one it made.
    expect(top()!.undoPlace).toEqual(kind.place('card', cards()[0].id));
    expect(top()!.place).toEqual(kind.place('card', cards()[1].id));
    undo();
    expect(cards()).toHaveLength(1);
    redo();
    expect(cards()).toHaveLength(2);
  });

  it('holds six: a duplicate past that says so, ＋ does nothing', () => {
    for (let i = 0; i < MAX_CARDS + 2; i++) steps.add();
    expect(cards()).toHaveLength(MAX_CARDS);
    steps.duplicate();
    expect(cards()).toHaveLength(MAX_CARDS);
    expect(app.toast).toBe('It is full');
  });

  it('⧉ duplicates the open one right after it, ◀ ▶ move it, 🗑 deletes it', () => {
    steps.add();
    cards()[0].name = 'Tip';
    setSlideText(cards()[0], 'Psst');
    steps.add();
    at = open = 0;
    steps.duplicate();
    expect(label()).toBe(`Duplicated card “Tip” of ${kind.name()}`);
    expect(cards().map((c) => slideText(c))).toEqual(['Psst', 'Psst', '']);
    expect(new Set(cards().map((c) => c.id)).size).toBe(3);
    expect(open).toBe(1);
    steps.move(1);
    expect(label()).toBe(`Moved card “Tip” of ${kind.name()} later`);
    expect([cards().map((c) => slideText(c)), open]).toEqual([['Psst', '', 'Psst'], 2]);
    const n = history.entries.length;
    steps.move(1);
    expect(history.entries.length).toBe(n);
    steps.move(-1);
    expect(label()).toBe(`Moved card “Tip” of ${kind.name()} earlier`);
    expect(open).toBe(1);
    steps.remove();
    expect(label()).toBe(`Deleted card “Tip” of ${kind.name()}`);
    expect([cards().map((c) => slideText(c)), open]).toEqual([['Psst', ''], 1]);
    steps.remove();
    steps.remove();
    expect([cards().length, open]).toEqual([0, -1]);
    expect(top()!.place).toEqual(kind.place('q'));
    undo();
    expect(slideText(cards()[0])).toBe('Psst');
  });

  it('Goes to, and ⧉ Same as the answer, lead back to the card', () => {
    steps.add();
    const [to, words] = kind.next;
    steps.goesTo(to);
    expect(cards()[0].to).toBe(to);
    expect(label()).toBe(`Card 1 of ${kind.name()} goes to ${words}`);
    expect(top()!.place).toEqual(kind.place('card', cards()[0].id));
    setSlideText(kind.holder().answerSlide, 'Doge');
    steps.sameAsAnswer();
    expect(slideText(cards()[0])).toBe('Doge');
    expect(label()).toBe(`Copied the answer onto card 1 of ${kind.name()}`);
    expect(top()!.place).toEqual(kind.place('card', cards()[0].id));
  });
});

it('with nothing to hold cards (the tiebreaker off), the steps do nothing', () => {
  const steps = cardSteps({
    holder: () => undefined,
    name: () => 'the tiebreaker',
    goes: () => '',
    full: () => '',
    place: () => ({ tab: 'tiebreaker' }),
    openPlace: () => ({ tab: 'tiebreaker' }),
    at: () => 0,
    open: () => {
      throw new Error('opened');
    },
  });
  for (const go of [steps.add, steps.remove, steps.duplicate, steps.sameAsAnswer, () => steps.move(1), () => steps.goesTo('nobody')]) expect(go).not.toThrow();
});
