// 💠 Tokens ▾ above a tile's question slide (PrizeAdd): what a token becomes there, and how a new one is made. Drawn on the
// server, the button and the New token box it mounts kept, to be pressed by hand. (Pressed in the page: tests/e2e/prizes.mjs.)
import { render } from 'svelte/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ClueEditor from './ClueEditor.svelte';
import { tokensMenu, type TokensAddProps } from './TokensAdd.svelte';
import { app } from '../lib/app.svelte';
import type { MenuEntry } from '../lib/menustate.svelte';
import { newGame, newRound, type BoardRound, type Clue, type SlideElement, type StatField } from '../lib/model';
import { tokenDraft, type TokenDraft } from '../lib/newtoken';
import { newStatField } from '../lib/toolset';

type Draw = (out: unknown, props: Record<string, unknown>) => void;
const mounted = vi.hoisted(() => ({
  button: null as unknown,
  box: null as null | { draft: TokenDraft; onmake: (draft: TokenDraft) => void },
  placed: [] as unknown[],
  /** Press ＋ Add new token… as the button is drawn, so that the box it opens is drawn after it. */
  open: false,
}));
vi.mock('./TokensAdd.svelte', async (orig) => ({
  ...(await orig<typeof import('./TokensAdd.svelte')>()),
  default: ((_, props) => {
    mounted.button = props;
    if (mounted.open) (props.onnew as () => void)();
  }) satisfies Draw,
}));
vi.mock('../lib/TokenBox.svelte', () => ({ default: ((_, props) => void (mounted.box = props as typeof mounted.box)) satisfies Draw }));
vi.mock('./slide/SlideEditor.svelte', async (orig) => ({
  ...(await orig<typeof import('./slide/SlideEditor.svelte')>()),
  default: ((out, { tools }) => (tools as ((out: unknown, add: unknown) => void) | undefined)?.(out, (el: unknown) => mounted.placed.push(el))) satisfies Draw,
}));

const was = app.game;
const mario = (more: Partial<StatField> = {}): StatField => ({ ...newStatField('Mario'), id: 'mario', unique: true, ...more });
beforeEach(() => {
  app.game = newGame();
  app.game.rounds = [newRound('Round 1', 1, [200])];
  Object.assign(mounted, { button: null, box: null, placed: [], open: false });
});
afterEach(() => {
  app.game = was;
  app.toast = '';
});

/** The button as the tile's editor mounts it, or null: there's none on its slide. */
const button = (more: Partial<Clue> = {}): TokensAddProps | null => {
  const round = app.game.rounds[0] as BoardRound;
  Object.assign(round.categories[0].clues[0], more);
  // (Drawn when its body is read.)
  void render(ClueEditor, { props: { round, pos: { cat: 0, row: 0 }, onclose: () => {} } }).body;
  return mounted.button as TokensAddProps | null;
};
const press = (items: MenuEntry[], label: string) => {
  const item = items.find((i) => 'label' in i && i.label === label);
  if (!item || !('label' in item)) throw new Error(`no “${label}” in the menu`);
  item.onclick();
};
const placed = () => mounted.placed.at(-1) as SlideElement;

describe('💠 Tokens ▾ on a tile’s question slide', () => {
  it('is there, but not on an Everyone wagers tile', () => {
    expect(button()?.title).toBe('Put a token’s picture on this slide as a 💠 Prize: you hand it out in play');
    mounted.button = null;
    expect(button({ type: 'standard', wager: true })).toBeNull();
  });

  it('puts down the token’s picture set to give it: a prize, no pile', () => {
    app.game.statFields = [mario({ icon: 'm1' })];
    press(tokensMenu(button()!), 'Mario');
    expect(placed()).toMatchObject({ kind: 'image', media: 'm1', name: 'Mario', gives: { token: 'mario' } });
    expect(placed()).not.toHaveProperty('role');
  });

  it('clear of the same spot on a second press', () => {
    app.game.statFields = [mario({ icon: 'm1' })];
    const menu = tokensMenu(button()!);
    press(menu, 'Mario');
    const first = placed();
    (app.game.rounds[0] as BoardRound).categories[0].clues[0].questionSlide.elements.push(first);
    press(menu, 'Mario');
    expect([placed().x, placed().y]).not.toEqual([first.x, first.y]);
  });
});

describe('＋ Add new token… there', () => {
  const named = (name: string, more: Partial<TokenDraft> = {}) => {
    mounted.open = true;
    button();
    mounted.box!.onmake({ ...mounted.box!.draft, name, ...more });
  };

  it('asks its name first, in the New token box of a bare name: nothing is made by opening it', () => {
    mounted.open = true;
    button();
    expect(mounted.box?.draft).toEqual(tokenDraft());
    expect([app.game.statFields ?? [], mounted.placed]).toEqual([[], []]);
  });

  it('makes a count on the plates, with a color and no picture, and puts its words down as a prize (HOST-UX-SPEC 2.2)', () => {
    named('Peach');
    const f = app.game.statFields!.at(-1)!;
    expect(f).toMatchObject({ name: 'Peach', type: 'number', onPlates: true });
    expect(f.unique).toBeUndefined();
    expect(f.color).toBeTruthy();
    expect(f.icon).toBeUndefined();
    expect(placed()).toMatchObject({ kind: 'text', text: '💠 Peach', gives: { token: f.id } });
  });

  it('with its ticks and its emoji as the box has them', () => {
    named('Shroom', { symbol: '🍄', unique: true, hidden: true });
    const f = app.game.statFields!.at(-1)!;
    expect(f).toMatchObject({ name: 'Shroom', symbol: '🍄', unique: true, audience: 'hidden' });
    expect(placed()).toMatchObject({ kind: 'text', text: '🍄 Shroom', gives: { token: f.id } });
  });

  it('a name the game has: that token is put down, none made, and a toast says so', () => {
    app.game.statFields = [mario()];
    named('mario');
    expect(app.game.statFields).toHaveLength(1);
    expect(placed()).toMatchObject({ gives: { token: 'mario' } });
    expect(app.toast).toContain('“Mario” is a token already');
  });
});
