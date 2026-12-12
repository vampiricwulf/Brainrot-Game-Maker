// A thing on an adventure screen made a pile of a new token (tokenitem.ts makePile, through prizetoken.ts makeToken): what
// it throws away (a character's stats, a doorway's lock) is said, with Undo, as a class change says it.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { makeToken } from './prizetoken';
import { makePile, pileDrops } from './tokenitem';
import { app } from '../lib/app.svelte';
import { history, onNotify, startHistory } from '../lib/history.svelte';
import { newGame, newTextEl, type SlideElement, type StatField } from '../lib/model';
import { tokenDraft } from '../lib/newtoken';
import { newStatField } from '../lib/toolset';
import { watchGame } from '../lib/watch.svelte';

const was = app.game;
let notes: string[] = [];
let off = () => {};
beforeEach(() => {
  app.game = newGame();
  startHistory(app.game, watchGame(app.game));
  app.toast = '';
  notes = [];
  off = onNotify((e, said) => notes.push(e.label + said));
});
afterEach(() => {
  off();
  app.game = was;
  app.toast = '';
});

const oldMan = (): SlideElement => ({
  ...newTextEl('Old Man'),
  role: { class: 'npc', stats: [{ name: 'HP', value: 10 }], actions: [{ id: 'hi', do: 'score', amount: 5 }] },
});

describe('a thing made a pile of a new token', () => {
  it('names what it throws away: stats, a lock; a pile or a plain thing nothing', () => {
    expect(pileDrops(oldMan())).toEqual(['stats']);
    expect(pileDrops({ ...newTextEl('Door'), role: { class: 'doorway', locked: true } })).toEqual(['lock']);
    expect(pileDrops({ ...newTextEl('Gold'), role: { class: 'item', item: 'gold', qty: 3 } })).toEqual([]);
    expect(pileDrops(newTextEl('Gold'))).toEqual([]);
  });

  it('a character’s stats go, said with Undo; its buttons stay', () => {
    const el = oldMan();
    makeToken(
      { ...tokenDraft({ kind: 'text', text: 'Gem' }) },
      'New token “Gem” from these words: a pile here',
      (f) => makePile(el, f),
      undefined,
      pileDrops(el),
    );
    expect(el.role).toMatchObject({ class: 'item', qty: 1, actions: [{ id: 'hi' }] });
    expect(el.role?.stats).toBeUndefined();
    expect(notes).toEqual(['New token “Gem” from these words: a pile here (removed its stats)']);
    expect(history.entries.at(-1)?.label).toBe('New token “Gem” from these words: a pile here (removed its stats)');
  });

  it('a name the game has: its toast says what went', () => {
    const gem: StatField = { ...newStatField('Gem'), id: 'gem' };
    app.game.statFields = [gem];
    const el = oldMan();
    makeToken({ ...tokenDraft({ kind: 'text', text: 'gem' }) }, 'New token “gem”', (f) => makePile(el, f), gem, pileDrops(el));
    expect([el.role?.item, app.toast]).toEqual(['gem', '“Gem” is a token already: this gives it now (removed its stats)']);
  });

  it('nothing thrown away: no note, as before', () => {
    const el = newTextEl('Gem');
    makeToken(
      { ...tokenDraft({ kind: 'text', text: 'Gem' }) },
      'New token “Gem” from these words: a pile here',
      (f) => makePile(el, f),
      undefined,
      pileDrops(el),
    );
    expect([notes, history.entries.at(-1)?.label]).toEqual([[], 'New token “Gem” from these words: a pile here']);
  });
});
