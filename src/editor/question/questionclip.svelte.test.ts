import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { copyQuestion, keeps, pasteCopiedQuestion, putQuestion, questionCopied } from './questionclip';
import { app } from '../../lib/app.svelte';
import { clipboard } from '../../lib/clipboard.svelte';
import { history, onNotify, redo, startHistory, undo } from '../../lib/history.svelte';
import {
  newFinalRound,
  newGame,
  newImageEl,
  newRound,
  setSlideText,
  slideText,
  textSlide,
  type BoardRound,
  type Clue,
  type ClueCard,
  type FinalRound,
  type MediaRef,
} from '../../lib/model';
import type { Place } from '../../lib/nav.svelte';
import { watchGame } from '../../lib/watch.svelte';

const was = app.game;
let notes: string[] = [];
let off = () => {};
const card = (to: ClueCard['to'], name?: string): ClueCard => ({ ...textSlide(), id: `card-${to}`, to, ...(name ? { name } : {}) });

/** A board, a Final and a tiebreaker, as a game the history watches. */
function open(): void {
  const game = newGame();
  game.rounds = [newRound('Round 1', 1, [200, 400]), newFinalRound()];
  game.tiebreaker = { questionSlide: textSlide(), answerSlide: textSlide() };
  app.game = game;
  startHistory(app.game, watchGame(app.game));
  app.toast = '';
  notes = [];
}
const tile = (row = 0): Clue => (app.game.rounds[0] as BoardRound).categories[0].clues[row];
const final = () => app.game.rounds[1] as FinalRound;
const at: Place = { tab: 'history' };
const onto = {
  tile: (row = 0) => ({ home: 'tile' as const, holder: tile(row), name: `Memes $${row ? 400 : 200}`, place: at, undoPlace: at }),
  final: () => ({ home: 'final' as const, holder: final(), name: 'Final Jeopardy!', place: at, undoPlace: at }),
  tiebreaker: () => ({ home: 'tiebreaker' as const, holder: app.game.tiebreaker!, name: 'the tiebreaker', place: at, undoPlace: at }),
};

describe('📋 Copy question and 📋 Paste question', () => {
  beforeEach(() => {
    off = onNotify((e, said) => notes.push(e.label + said));
    open();
    keeps.told = false; // (As the page just opened, whatever ran before.)
    Object.assign(clipboard, { clue: null, clueFrom: null, clueName: '', media: [], wheels: [], dice: [], shops: [], statFields: [], cards: [] });
  });
  afterEach(() => {
    off();
    app.game = was;
  });

  it('a tile’s question onto a Final: one step, its note says it all, and one undo takes it back', () => {
    setSlideText(tile().questionSlide, 'Who?');
    tile().cards = [card('picker', 'Leader hint'), card('nobody')];
    setSlideText(final().answerSlide, 'Old answer');
    copyQuestion(onto.tile());
    expect(clipboard).toMatchObject({ clueFrom: null, clueName: 'Memes $200', clue: { id: tile().id } });
    expect(pasteCopiedQuestion(onto.final())).toBe(true);
    // (The first paste since the page opened says, last, what stays the Final's own. The History's line is the name alone.)
    expect(notes).toEqual([
      'Pasted the question of Memes $200 onto Final Jeopardy! · 1 card now goes to nobody: Leader hint · its Think time and typed tick are the Final’s own',
    ]);
    expect(history.entries.at(-1)).toMatchObject({ label: 'Pasted the question of Memes $200 onto Final Jeopardy!', place: at });
    expect([slideText(final().questionSlide), slideText(final().answerSlide), final().cards!.length]).toEqual(['Who?', '', 2]);
    undo();
    expect([slideText(final().questionSlide), slideText(final().answerSlide), final().cards]).toEqual(['', 'Old answer', undefined]);
    redo();
    expect(slideText(final().questionSlide)).toBe('Who?');
  });

  it('onto a home with nothing in it: a toast, no Undo note; what stays its own isn’t said again', () => {
    // (An earlier paste has said it.)
    copyQuestion(onto.tile());
    pasteCopiedQuestion(onto.tiebreaker());
    open();
    setSlideText(final().questionSlide, 'Last one');
    final().cards = [card('playing')];
    copyQuestion(onto.final());
    expect(clipboard).toMatchObject({ clueFrom: 'final', clueName: 'Final Jeopardy!', clue: { type: 'standard', value: null } });
    pasteCopiedQuestion(onto.tiebreaker());
    expect(notes).toEqual([]);
    expect(app.toast).toBe('Pasted the question of Final Jeopardy! onto the tiebreaker');
    expect(app.game.tiebreaker!.cards![0].to).toBe('playing');
  });

  it('nothing to paste: none copied, or a tile that’s Empty; an Empty tile copies none', () => {
    expect(pasteCopiedQuestion(onto.final())).toBe(false);
    expect(app.toast).toContain('Copy a question first');
    tile().empty = true;
    copyQuestion(onto.tile());
    expect(app.toast).toBe('Nothing on this tile to copy');
    expect(clipboard.clue).toBeNull();
    clipboard.clue = JSON.parse(JSON.stringify(tile()));
    expect(questionCopied()).toBe(false);
    expect(pasteCopiedQuestion(onto.final())).toBe(false);
  });

  it('a partner clue refuses it, and nothing changes', () => {
    copyQuestion(onto.tile());
    tile(1).type = 'partner';
    const before = JSON.stringify(app.game);
    expect(pasteCopiedQuestion(onto.tile(1))).toBe(false);
    expect(app.toast).toBe('A partner clue’s cards are its game: make the tile Standard first');
    expect(JSON.stringify(app.game)).toBe(before);
  });

  it('a 📽️ Just slides tile’s question leaves its kept answer behind, the empty one in the game’s clue text', () => {
    app.game.theme.clueFont = 'Bangers';
    setSlideText(tile().questionSlide, 'Pick a box');
    setSlideText(tile().answerSlide, 'Kept');
    tile().noAnswer = true;
    copyQuestion(onto.tile());
    pasteCopiedQuestion(onto.final());
    expect(app.toast).toContain(' · no answer came with it (a Just slides tile)');
    expect([slideText(final().questionSlide), slideText(final().answerSlide)]).toEqual(['Pick a box', '']);
    expect(final().answerSlide.elements[0]).toMatchObject({ kind: 'text', font: 'Bangers' });
  });

  it('a question with an answer onto a 📽️ Just slides tile makes it Standard, in the one step', () => {
    setSlideText(final().answerSlide, 'Maxwell');
    copyQuestion(onto.final());
    setSlideText(tile(1).questionSlide, 'Old words');
    tile(1).noAnswer = true;
    pasteCopiedQuestion(onto.tile(1));
    expect(notes.at(-1)).toContain(' · the tile is Standard now: the question has an answer');
    expect([tile(1).noAnswer, slideText(tile(1).answerSlide)]).toEqual([undefined, 'Maxwell']);
    undo();
    expect([tile(1).noAnswer, slideText(tile(1).questionSlide)]).toEqual([true, 'Old words']);
  });

  it('between two games its picture comes along, and one undo takes it out again', () => {
    app.game.media.push({ id: 'pic', name: 'cat.png', kind: 'image', mime: 'image/png', size: 1 } as MediaRef);
    tile().questionSlide.elements.push(newImageEl('pic'));
    copyQuestion(onto.tile());
    open();
    pasteCopiedQuestion(onto.final());
    expect(app.game.media.map((m) => m.id)).toEqual(['pic']);
    undo();
    expect(app.game.media).toEqual([]);
  });

  it('put straight on the Final, it leaves what was copied as it is', () => {
    copyQuestion(onto.final());
    putQuestion(onto.final(), { clue: tile(), from: null, name: 'Memes $200', here: true });
    expect(clipboard.clueName).toBe('Final Jeopardy!');
  });
});
