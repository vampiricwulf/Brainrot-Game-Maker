import { describe, expect, it } from 'vitest';
import { newGame, newId, type Game, type Session } from '../../lib/model';
import { newSession } from '../../lib/session';
import { newStatField, setShown, setStat, shownStock, statNumber, stockLeft } from '../../lib/toolset';
import { newLive } from '../../lib/live';
import { app } from '../../lib/app.svelte';
import type { MenuEntry } from '../../lib/menustate.svelte';
import { defaultBuyer, openShop, shopBuy, shopBuyer, wareMenu, wareName } from './shopops';
import { ensureBoard, newBoardGameRound } from '../../lib/boardgame';

function setup(): { game: Game; session: Session } {
  const game = newGame();
  game.players = [
    { id: 'a', name: 'Ann', color: '#e6194b', stats: { gold: 20 } },
    { id: 'b', name: 'Bob', color: '#3cb44b', stats: { gold: 20 } },
  ];
  game.statFields = [
    { ...newStatField('Gold'), id: 'gold', start: 5, min: 0, symbol: '🪙' },
    { ...newStatField('Potion'), id: 'potion', min: 0, price: 4, audience: 'sheet' },
    { ...newStatField('Sword'), id: 'sword', min: 0, price: 12, audience: 'sheet' },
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

/** How many of token `id` player `p` holds. */
const held = (game: Game, session: Session, p: string, id: string) =>
  statNumber(
    game,
    session,
    p,
    game.statFields!.find((f) => f.id === id)!,
  );

const lines = (items: MenuEntry[]) => items.map((i) => ('label' in i ? `${i.label}${i.disabled ? ' (greyed)' : ''}` : 'heading' in i ? i.heading : '—'));

describe('a ware’s menu in the shop on the stage', () => {
  it('buys it for each player (the shop’s buyer changes to them), then changes its stock', () => {
    const { game, session } = setup();
    const o = { kind: 'shop' as const, nonce: newId(), shopId: 'village', buyer: 'a' };
    let asked = 0;
    const menu = wareMenu(game, session, o, [], 'sword', { stock: () => asked++ });
    expect(lines(menu)).toEqual(['Sword · 🪙12 · 1 left', '🛒 Buy for Ann', '🛒 Buy for Bob', '—', '📦 Change the stock…']);
    (menu[2] as { onclick: () => void }).onclick();
    expect([o.buyer, held(game, session, 'b', 'sword')]).toEqual(['b', 1]);
    // Sold out now: the buys are greyed; unlimited stock says nothing of it.
    expect(lines(wareMenu(game, session, o, [], 'sword', { stock: () => {} })).slice(0, 2)).toEqual(['Sword · 🪙12 · sold out', '🛒 Buy for Ann (greyed)']);
    expect(lines(wareMenu(game, session, o, [], 'potion', { stock: () => {} }))[0]).toBe('Potion · 🪙3');
    (menu.at(-1) as { onclick: () => void }).onclick();
    expect(asked).toBe(1);
    expect(wareMenu(game, session, o, [], 'gone', { stock: () => {} })).toEqual([]);
  });
});

describe('a 🔒 ware in one window', () => {
  function withRing() {
    const { game, session } = setup();
    game.statFields!.push({ ...newStatField('Cursed ring'), id: 'ring', min: 0, price: 2, audience: 'hidden', symbol: '💍' });
    game.shops![0].stock.push({ item: 'ring', qty: 1 });
    return { game, session, o: { kind: 'shop' as const, nonce: newId(), shopId: 'village', buyer: 'a' } };
  }

  it('its menu’s heading is “🔒 Token 1”, and its name with the audience window', () => {
    const { game, session, o } = withRing();
    expect(lines(wareMenu(game, session, o, [], 'ring', { stock: () => {}, oneWindow: true }))[0]).toBe('🔒 Token 1 · 🪙2 · 1 left');
    expect(lines(wareMenu(game, session, o, [], 'ring', { stock: () => {} }))[0]).toBe('💍 Cursed ring · 🪙2 · 1 left');
  });

  it('one of a kind: whether someone holds it never shows (never “sold out” for that), and buying it is still refused', () => {
    const { game, session, o } = withRing();
    const ring = game.statFields!.find((f) => f.id === 'ring')!;
    ring.unique = true;
    game.shops![0].stock.find((s) => s.item === 'ring')!.qty = null;
    const shop = game.shops![0];
    expect(shownStock(session, shop, 'ring', game, true)).toBe(1);
    setStat(session, 'b', ring, 1);
    expect([stockLeft(session, shop, 'ring', game), shownStock(session, shop, 'ring', game, true)]).toEqual([0, 1]);
    expect(lines(wareMenu(game, session, o, [], 'ring', { stock: () => {}, oneWindow: true })).slice(0, 2)).toEqual([
      '🔒 Token 1 · 🪙2 · 1 left',
      '🛒 Buy for Ann',
    ]);
    // (Two windows: the host sees who holds it, and that it's gone.)
    expect(lines(wareMenu(game, session, o, [], 'ring', { stock: () => {} }))[0]).toBe('💍 Cursed ring · 🪙2 · sold out');
    app.live = newLive();
    shopBuy(game, session, o, [], 'ring', {}, true);
    expect(held(game, session, 'a', 'ring')).toBe(0);
    expect(app.toast).toBe('a token: not given');
    // (A ware everyone sees: as it is.)
    expect(shownStock(session, shop, 'ring', game, false)).toBe(0);
  });

  it('buying it is one step whose one-window words say “a token”, and so does the toast', () => {
    const { game, session, o } = withRing();
    app.live = newLive();
    shopBuy(game, session, o, [], 'ring', {}, true);
    expect(held(game, session, 'a', 'ring')).toBe(1);
    expect(session.actionLog?.at(-1)).toMatchObject({ text: 'Ann buys 1 💍 Cursed ring', quiet: 'Ann buys a token' });
    expect(app.toast).toBe('Ann bought a token for 🪙2');
  });

  it('a price in a 🔒 token is “•••” in one window', () => {
    const { game, session, o } = withRing();
    game.statFields![0].audience = 'hidden';
    expect(lines(wareMenu(game, session, o, [], 'sword', { stock: () => {}, oneWindow: true }))[0]).toBe('Sword · ••• · 1 left');
    expect(lines(wareMenu(game, session, o, [], 'sword', { stock: () => {} }))[0]).toBe('Sword · 🪙12 · 1 left');
  });

  it('short of a 🔒 host-only token, it doesn’t say by how much (their balance)', () => {
    const { game, session, o } = withRing();
    game.statFields![0].audience = 'hidden';
    shopBuy(game, session, o, [], 'sword', { price: 50 }, true);
    expect(o).toMatchObject({ short: { item: 'sword' } });
    expect(app.toast).toBe('Not enough for Sword: choose in the shop’s box');
  });
});

describe('🛒 Shop… in every round', () => {
  it('the buyer: the selected player, else whose turn it is (a board game, an adventure that takes turns, a board’s picker), else nobody: the box asks (HOST-UX-SPEC 4.3)', () => {
    const { game, session } = setup();
    expect(defaultBuyer(game, session, ['b'])).toBe('b');
    // (On a board, who's up: the picker. Nobody picking: nobody, never the first player.)
    session.currentPickerId = 'b';
    expect(defaultBuyer(game, session, [])).toBe('b');
    expect(defaultBuyer(game, session, ['gone'])).toBe('b');
    session.currentPickerId = undefined;
    expect(defaultBuyer(game, session, [])).toBeUndefined();
    // An adventure that doesn't take turns: nobody (not the party's first, nor a picker left from a board).
    session.currentPickerId = 'b';
    session.phase = 'rpg';
    expect(defaultBuyer(game, session, [])).toBeUndefined();
    // A board game: whose turn it is.
    const round = newBoardGameRound();
    game.rounds = [round];
    session.phase = 'boardgame';
    session.currentRound = 0;
    const bs = ensureBoard(session, game, round);
    bs.turn = bs.order.indexOf('b');
    expect(defaultBuyer(game, session, [])).toBe('b');
    expect(defaultBuyer(game, session, ['a'])).toBe('a');
    // An open shop's buyer: the one chosen, else the first selected; never the first player by default.
    const o = { kind: 'shop' as const, nonce: newId(), shopId: 'village' };
    expect(shopBuyer(o, session, [])).toBeUndefined();
    expect(shopBuyer(o, session, ['b'])).toBe('b');
    expect(shopBuyer({ ...o, buyer: 'a' }, session, ['b'])).toBe('a');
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

  it('a 🔒 ware shown on the plates: named in the box now, but its kept words (a Restock step’s) never name it', () => {
    const { game, session } = setup();
    game.statFields!.find((f) => f.id === 'sword')!.audience = 'hidden';
    setShown(game, session, 'sword', true);
    expect(wareName(game, session, 'sword', true)).toBe('Sword');
    expect(wareName(game, session, 'sword', true, true)).toBe('🔒 Token 1');
    // (With the audience window, the host's own words name it either way.)
    expect(wareName(game, session, 'sword', false, true)).toBe('Sword');
  });
});
