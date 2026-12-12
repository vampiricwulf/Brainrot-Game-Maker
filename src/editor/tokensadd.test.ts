// 💠 Tokens ▾, the add button above a slide: what its menu offers, and what an RPG screen puts down with it. Drawn on the
// server (no page is needed): the screen's slide editor is only its tools row here, and the button it mounts there is kept,
// to be pressed by hand.
import { render } from 'svelte/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ScreenEditor from './rpg/ScreenEditor.svelte';
import { tokensMenu, type TokensAddProps } from './TokensAdd.svelte';
import { tokenItem } from './tokenitem';
import { app } from '../lib/app.svelte';
import type { MenuEntry } from '../lib/menustate.svelte';
import { newGame, newImageEl, newTextEl, type Screen, type SlideElement, type StatField, type World } from '../lib/model';
import { tokenDraft, type TokenDraft } from '../lib/newtoken';
import { newScreen, newWorld, type Box } from '../lib/rpg';
import { newStatField } from '../lib/toolset';

type Draw = (out: unknown, props: Record<string, unknown>) => void;
const mounted = vi.hoisted(() => ({
  button: null as unknown,
  placed: [] as unknown[],
  /** Press ＋ New token… as the button is drawn, so that the box it opens is drawn after it. */
  open: false,
  box: null as null | { draft: TokenDraft; onmake: (draft: TokenDraft) => void },
  /** The item selected on the slide. */
  sel: undefined as SlideElement | undefined,
}));
vi.mock('./TokensAdd.svelte', async (orig) => ({
  ...(await orig<typeof import('./TokensAdd.svelte')>()),
  default: ((_, props) => {
    mounted.button = props;
    if (mounted.open) (props.onnew as () => void)();
  }) satisfies Draw,
}));
vi.mock('./TokenPop.svelte', () => ({ default: ((_, props) => void (mounted.box = props as typeof mounted.box)) satisfies Draw }));
vi.mock('./slide/SlideEditor.svelte', async (orig) => ({
  ...(await orig<typeof import('./slide/SlideEditor.svelte')>()),
  default: ((out, { tools }) =>
    (tools as (out: unknown, add: unknown, sel: unknown) => void)(out, (el: unknown) => mounted.placed.push(el), mounted.sel)) satisfies Draw,
}));

const was = app.game;
beforeEach(() => void (app.game = newGame()));
afterEach(() => {
  app.game = was;
  app.editGame = null;
});

/** A menu's items as [words, tooltip]; its headings and lines as words. */
const said = (items: MenuEntry[]) => items.map((i) => ('label' in i ? [i.label, i.hint] : 'heading' in i ? i.heading : '—'));
const press = (items: MenuEntry[], label: string) => {
  const item = items.find((i) => 'label' in i && i.label === label);
  if (!item || !('label' in item)) throw new Error(`no “${label}” in the menu`);
  item.onclick();
};
const ticket = (more: Partial<StatField> = {}): StatField => ({ ...newStatField('Ticket'), symbol: '🎟', ...more });

describe('a token put on a slide', () => {
  it('is its picture, named after it, with nothing said of what it’s for', () => {
    const el = tokenItem(ticket({ icon: 'm1' }));
    expect(el).toMatchObject({ kind: 'image', media: 'm1', w: 200, h: 200, name: 'Ticket' });
    expect(el.role).toBeUndefined();
  });

  it('is its emoji and name as text with no picture; 💠 with no emoji', () => {
    expect(tokenItem(ticket())).toMatchObject({ kind: 'text', text: '🎟 Ticket', name: 'Ticket', x: 760, y: 480, w: 400, h: 120, size: 60 });
    expect(tokenItem(newStatField('Mario'))).toMatchObject({ kind: 'text', text: '💠 Mario', name: 'Mario' });
  });
});

describe('the 💠 Tokens ▾ menu', () => {
  const props = () => ({ add: vi.fn(), make: vi.fn(tokenItem), onnew: vi.fn(), hint: 'Onto this slide' });

  it('lists the tokens players hold, then a new one: a stat and the game’s own token aren’t in it', () => {
    app.game.statFields = [ticket(), newStatField('Mario'), newStatField('Team', 'text'), { ...newStatField('Pot'), owner: 'game' }];
    const p = props();
    const menu = tokensMenu(p);
    expect(said(menu)).toEqual([['🎟 Ticket', undefined], ['Mario', undefined], '—', ['＋ New token…', 'Onto this slide']]);
    press(menu, 'Mario');
    expect(p.make).toHaveBeenCalledExactlyOnceWith(app.game.statFields[1]);
    expect(p.add).toHaveBeenCalledExactlyOnceWith(p.make.mock.results[0].value);
    press(menu, '＋ New token…');
    expect(p.onnew).toHaveBeenCalledOnce();
    expect(p.add).toHaveBeenCalledOnce();
  });

  it('with none yet: a new one, or 💠 Tokens & stats, which a game being played has no way to', () => {
    expect(said(tokensMenu(props()))).toEqual(['No tokens yet', ['＋ New token…', 'Onto this slide'], ['💠 Go to Tokens & stats', undefined]]);
    app.editGame = newGame();
    expect(said(tokensMenu(props()))).toEqual(['No tokens yet', ['＋ New token…', 'Onto this slide']]);
  });
});

describe('on an RPG screen', () => {
  let world: World;
  let screen: Screen;
  /** The button as the screen's editor mounts it. */
  const button = (avatars: Box[] = []): TokensAddProps => {
    // (Drawn when its body is read.)
    void render(ScreenEditor, { props: { world, screen, avatars } }).body;
    return mounted.button as TokensAddProps;
  };
  const placed = () => mounted.placed.at(-1) as SlideElement;
  const HINT = 'A new token, and a pile of it on this screen (a picture or text box selected that has no class yet becomes its pile)';
  beforeEach(() => {
    Object.assign(mounted, { placed: [], open: false, box: null, sel: undefined });
    world = newWorld();
    screen = newScreen(0, 0, 'Cave');
  });

  it('keeps its words', () => {
    const p = button();
    expect(p.title).toBe('Put a pile of a token on this screen, for players to pick up');
    expect(said(tokensMenu(p))).toEqual(['No tokens yet', ['＋ New token…', HINT], ['💠 Go to Tokens & stats', undefined]]);
    app.game.statFields = [ticket()];
    expect(said(tokensMenu(p))).toEqual([['🎟 Ticket', undefined], '—', ['＋ New token…', HINT]]);
  });

  it('puts down a pile of one to pick up, and no prize', () => {
    const f = ticket();
    app.game.statFields = [f];
    press(tokensMenu(button()), '🎟 Ticket');
    expect(placed()).toMatchObject({ kind: 'text', text: '🎟 Ticket', name: 'Ticket', x: 760, y: 480, role: { class: 'item', item: f.id, qty: 1 } });
    expect(placed()).not.toHaveProperty('gives');
  });

  it('clear of the players standing on it (edited live)', () => {
    app.game.statFields = [ticket()];
    const player: Box = { x: 800, y: 500, w: 100, h: 100 };
    press(tokensMenu(button([player])), '🎟 Ticket');
    const el = placed();
    expect(el.x + el.w <= player.x || player.x + player.w <= el.x || el.y + el.h <= player.y || player.y + player.h <= el.y).toBe(true);
  });

  it('＋ New token… opens the New token box, a bare name’s, making nothing yet: “Token N” is gone (HOST-UX-SPEC 2.3)', () => {
    app.game.statFields = [ticket()];
    mounted.open = true;
    button();
    expect(mounted.box?.draft).toEqual(tokenDraft());
    expect([app.game.statFields.length, mounted.placed]).toEqual([1, []]);
  });

  it('a name typed there: the token as the box has it, and a pile of it, its emoji and name as words', () => {
    mounted.open = true;
    button();
    mounted.box!.onmake({ ...mounted.box!.draft, name: 'Gold', symbol: '🪙' });
    const f = app.game.statFields!.at(-1)!;
    expect(f).toMatchObject({ name: 'Gold', symbol: '🪙', min: 0, audience: 'sheet', onPlates: true });
    expect([f.unique, f.price]).toEqual([undefined, undefined]);
    expect(placed()).toMatchObject({ text: '🪙 Gold', role: { class: 'item', item: f.id, qty: 1 } });
  });

  it('with a picture or a text box selected, it’s made from that thing, which becomes its pile', () => {
    app.game.media = [{ id: 'm1', name: 'boss.png', kind: 'image' } as (typeof app.game.media)[number]];
    mounted.sel = { ...newImageEl('m1'), name: 'boss' };
    mounted.open = true;
    button();
    // (Named after its file: no name offered.)
    expect(mounted.box?.draft).toEqual({ ...tokenDraft({ kind: 'image', media: 'm1' }), name: '' });
    mounted.box!.onmake({ ...mounted.box!.draft, name: 'Boss' });
    const f = app.game.statFields!.at(-1)!;
    expect(f).toMatchObject({ name: 'Boss', icon: 'm1', unique: true, onPlates: true });
    expect([mounted.sel.role, mounted.placed]).toEqual([{ class: 'item', item: f.id, qty: 1 }, []]);
    mounted.sel = { ...newTextEl('Old Key\nrusty') };
    button();
    expect(mounted.box?.draft).toMatchObject({ name: 'Old Key', look: 'words' });
    mounted.box!.onmake(mounted.box!.draft);
    expect(mounted.sel.role).toEqual({ class: 'item', item: app.game.statFields!.at(-1)!.id, qty: 1 });
  });

  it('with a thing that has a class selected (a pile, a character), a bare name’s box, and a new pile goes down', () => {
    const npc = { ...newTextEl('Old Man'), role: { class: 'npc' as const, stats: [{ name: 'HP', value: 3 }], actions: [] } };
    for (const sel of [npc, { ...newTextEl('🪙 Gold'), role: { class: 'item' as const, item: 'gold', qty: 2 } }]) {
      const was = structuredClone(sel.role);
      Object.assign(mounted, { placed: [], sel, open: true });
      button();
      expect(mounted.box?.draft).toEqual(tokenDraft());
      mounted.box!.onmake({ ...tokenDraft(), name: `Silver ${sel.text}` });
      expect([sel.role, placed().role?.item]).toEqual([was, app.game.statFields!.at(-1)!.id]);
    }
  });
});
