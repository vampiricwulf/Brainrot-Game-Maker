// Every list of tokens ends with ＋ New token… (docs/HOST-UX-SPEC.md 2.4): a button's 💠 Give or take tokens, a 🎁 reward's,
// a pile's token. Drawn on the server, as no page is needed to read them. (Pressed in the page: tests/e2e/tokenbox.mjs.)
import { render } from 'svelte/server';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import ActionListEditor from './rpg/ActionListEditor.svelte';
import ObjectPanel from './rpg/ObjectPanel.svelte';
import { app } from '../lib/app.svelte';
import { newGame, newTextEl, type Action, type ObjectRole, type StatField } from '../lib/model';
import { newWorld } from '../lib/rpg';
import { newStatField } from '../lib/toolset';
import { PANEL_VIEWER } from '../lib/visibility';

const was = app.game;
const gold = (): StatField => ({ ...newStatField('Gold'), id: 'gold', symbol: '🪙' });
beforeEach(() => void (app.game = newGame()));
afterEach(() => void (app.game = was));

/** The options of the select labelled `label`, in order. */
const options = (html: string, label: string): string[] => {
  const select = new RegExp(`<select[^>]*aria-label="${label}"[^>]*>(.*?)</select>`, 's').exec(html)?.[1] ?? '';
  return [...select.matchAll(/<option[^>]*>([^<]*)<\/option>/g)].map((m) => m[1].trim());
};

describe('a button’s 💠 Give or take tokens', () => {
  const give = (field: string): Action[] => [{ id: 'b', do: 'stat', field, op: 'add', amount: 1, who: 'ask' }];

  it('lists the tokens, then ＋ New token…; with none yet, “— choose —” and no word of 💠 Tokens & stats', () => {
    app.game.statFields = [gold()];
    expect(options(render(ActionListEditor, { props: { actions: give('gold') } }).body, 'Token')).toEqual(['🪙 Gold', '＋ New token…']);
    app.game.statFields = [];
    const none = render(ActionListEditor, { props: { actions: give('') } }).body;
    expect(options(none, 'Token')).toEqual(['— choose —', '＋ New token…']);
    expect(none).not.toContain('Add a token in');
  });

  it('a 🎁 reward’s too; in one window (the panel on stream) no ＋ New token…', () => {
    app.game.statFields = [gold()];
    expect(options(render(ActionListEditor, { props: { actions: give('gold'), reward: true } }).body, 'Token')).toEqual(['🪙 Gold', '＋ New token…']);
    expect(options(render(ActionListEditor, { props: { actions: give('gold'), viewer: PANEL_VIEWER } }).body, 'Token')).toEqual(['🪙 Gold']);
  });
});

describe('a pile’s token', () => {
  const pile = (role: ObjectRole) => {
    const el = { ...newTextEl('🪙 Gold'), role };
    return options(render(ObjectPanel, { props: { el, world: newWorld(), slide: { background: {}, elements: [el] } } }).body, 'Token');
  };

  it('lists the tokens, then ＋ New token…, and no “One named after it”', () => {
    app.game.statFields = [gold()];
    expect(pile({ class: 'item', item: 'gold', qty: 1 })).toEqual(['🪙 Gold', '＋ New token…']);
  });

  it('one saved with no token reads “None yet (made up when picked up)” until one is picked', () => {
    app.game.statFields = [gold()];
    expect(pile({ class: 'item', qty: 1 })).toEqual(['None yet (made up when picked up)', '🪙 Gold', '＋ New token…']);
    expect(pile({ class: 'item', qty: 1, nothing: true })).toEqual(['Nothing (it gives nothing)', '🪙 Gold', '＋ New token…']);
  });
});
