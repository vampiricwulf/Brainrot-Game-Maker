import { describe, expect, it } from 'vitest';
import { newGame, newId, type Game, type Session } from '../../lib/model';
import { newSession } from '../../lib/session';
import { inventory, newStatField } from '../../lib/toolset';
import { newLive } from '../../lib/live';
import { app } from '../../lib/app.svelte';
import type { MenuEntry } from '../../lib/menustate.svelte';
import { defaultBuyer, openShop, shopBuy, wareMenu } from './shopops';

function setup(): { game: Game; session: Session } {
  const game = newGame();
  game.players = [
    { id: 'a', name: 'Ann', color: '#e6194b', stats: { gold: 20 } },
    { id: 'b', name: 'Bob', color: '#3cb44b', stats: { gold: 20 } },
  ];
  game.statFields = [{ ...newStatField('Gold'), id: 'gold', start: 5, min: 0, currency: true, symbol: '🪙' }];
  game.items = [
    { id: 'potion', name: 'Potion', stackable: true, price: 4 },
    { id: 'sword', name: 'Sword', stackable: false, price: 12 },
  ];
  game.shops = [
    {
      id: 'village',
      name: 'Village',
      currency: 'gold',
      stock: [
        { item: 'sword', qty: 1 },
        { item: 'potion', price: 3, qty: null },
      ],
    },
  ];
  return { game, session: newSession(game) };
}

const lines = (items: MenuEntry[]) => items.map((i) => ('label' in i ? `${i.label}${i.disabled ? ' (greyed)' : ''}` : 'heading' in i ? i.heading : '—'));

describe('a ware’s menu in the shop on the stage', () => {
  it('buys it for each player (the shop’s buyer changes to them), then changes its stock', () => {
    const { game, session } = setup();
    const o = { kind: 'shop' as const, nonce: newId(), shopId: 'village', buyer: 'a' };
    let asked = 0;
    const menu = wareMenu(game, session, o, [], 'sword', { stock: () => asked++ });
    expect(lines(menu)).toEqual(['Sword · 🪙12 · 1 left', '🛒 Buy for Ann', '🛒 Buy for Bob', '—', '📦 Change the stock…']);
    (menu[2] as { onclick: () => void }).onclick();
    expect([o.buyer, inventory(session, 'b').map((e) => e.item)]).toEqual(['b', ['sword']]);
    // Sold out now: the buys are greyed; unlimited stock says nothing of it.
    expect(lines(wareMenu(game, session, o, [], 'sword', { stock: () => {} })).slice(0, 2)).toEqual(['Sword · 🪙12 · sold out', '🛒 Buy for Ann (greyed)']);
    expect(lines(wareMenu(game, session, o, [], 'potion', { stock: () => {} }))[0]).toBe('Potion · 🪙3');
    (menu.at(-1) as { onclick: () => void }).onclick();
    expect(asked).toBe(1);
    expect(wareMenu(game, session, o, [], 'gone', { stock: () => {} })).toEqual([]);
  });
});

describe('a 🔒 secret ware in one window', () => {
  function withRing() {
    const { game, session } = setup();
    game.items!.push({ id: 'ring', name: 'Cursed ring', stackable: false, secret: true, price: 2 });
    game.shops![0].stock.push({ item: 'ring', qty: 1 });
    return { game, session, o: { kind: 'shop' as const, nonce: newId(), shopId: 'village', buyer: 'a' } };
  }

  it('its menu’s heading is “🔒 Item 1”, and its name with the audience window', () => {
    const { game, session, o } = withRing();
    expect(lines(wareMenu(game, session, o, [], 'ring', { stock: () => {}, oneWindow: true }))[0]).toBe('🔒 Item 1 · 🪙2 · 1 left');
    expect(lines(wareMenu(game, session, o, [], 'ring', { stock: () => {} }))[0]).toBe('Cursed ring · 🪙2 · 1 left');
  });

  it('buying it is one step whose one-window words say “an item”', () => {
    const { game, session, o } = withRing();
    app.live = newLive();
    shopBuy(game, session, o, [], 'ring', {}, true);
    expect(inventory(session, 'a').map((e) => e.item)).toEqual(['ring']);
    expect(session.actionLog?.at(-1)).toMatchObject({ text: 'Ann buys Cursed ring', quiet: 'Ann buys an item' });
  });

  it('short of a 🔒 host-only currency, it doesn’t say by how much (their balance)', () => {
    const { game, session, o } = withRing();
    game.statFields![0].audience = 'hidden';
    shopBuy(game, session, o, [], 'sword', { price: 50 }, true);
    expect(o).toMatchObject({ short: { item: 'sword' } });
    expect(app.toast).toBe('Not enough for Sword: choose in the shop’s box');
  });
});

describe('🛒 Shop… in every round', () => {
  it('the buyer: the selected player, else the round’s own (the party’s, whose turn), else the picker, else the first', () => {
    const { session } = setup();
    expect(defaultBuyer(session, ['b'], 'a')).toBe('b');
    expect(defaultBuyer(session, [], 'b')).toBe('b');
    session.currentPickerId = 'b';
    expect(defaultBuyer(session, [])).toBe('b');
    expect(defaultBuyer(session, ['gone'], 'gone')).toBe('b');
    session.currentPickerId = undefined;
    expect(defaultBuyer(session, [])).toBe('a');
  });

  it('opens the shop on the stage for that buyer (a shop that’s gone: nothing)', () => {
    const { game, session } = setup();
    app.live = newLive();
    openShop(game, session, 'village', ['b']);
    expect(app.live.overlay).toMatchObject({ kind: 'shop', shopId: 'village', buyer: 'b' });
    app.live.overlay = null;
    openShop(game, session, 'gone', []);
    expect(app.live.overlay).toBeNull();
  });
});
