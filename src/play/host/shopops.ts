// Buying in the shop on screen, from the host panel or by clicking an item on the stage. One undoable step each.
import { app, toast } from '../../lib/app.svelte';
import { newId, type Game, type Session } from '../../lib/model';
import { blip, type Live } from '../../lib/live';
import { playerName } from '../../lib/session';
import { buy, formatPrice, itemDef, logged, shopCurrency, shopPrice, stockLeft } from '../../lib/toolset';
import { itemSeenBy, itemWords, maskedItemLabel, PANEL_VIEWER, panelViewer, statSeenBy } from '../../lib/visibility';
import type { MenuEntry } from '../../lib/menustate.svelte';

type ShopOverlay = Extract<NonNullable<Live['overlay']>, { kind: 'shop' }>;

/** The buyer: the one chosen, else the first selected player, else the first player. */
export function shopBuyer(o: ShopOverlay, session: Session, selected: string[]): string | undefined {
  const here = (id?: string) => (id && session.players.some((p) => p.id === id) ? id : undefined);
  return here(o.buyer) ?? here(selected[0]) ?? session.players[0]?.id;
}

/**
 * Who buys in a shop just opened: the first selected player, else the round's own (`own`: the RPG party's first member,
 * the board game's player whose turn it is), else the picker, else the first player.
 */
export function defaultBuyer(session: Session, selected: string[], own?: string): string | undefined {
  const here = (id?: string) => (id && session.players.some((p) => p.id === id) ? id : undefined);
  return here(selected[0]) ?? here(own) ?? here(session.currentPickerId) ?? session.players[0]?.id;
}

/** 🛒 Shop…: shop `shopId` on the stage, in any round, for defaultBuyer's buyer (a shop that's gone: nothing). */
export function openShop(game: Game, session: Session, shopId: string, selected: string[], own?: string): void {
  if (!game.shops?.some((s) => s.id === shopId)) return;
  app.live.overlay = { kind: 'shop', nonce: newId(), shopId, buyer: defaultBuyer(session, selected, own) };
}

/**
 * What the shop's box and menus call a ware: its name, or in one window (`oneWindow`: on stream) “🔒 Item 1” for a 🔒
 * secret one.
 */
export function wareName(game: Game, item: string, oneWindow: boolean): string {
  const def = itemDef(game, item);
  return def ? maskedItemLabel(game, def, panelViewer(oneWindow)) : 'an item';
}

/**
 * Buy one of an item for the buyer. Short of money, the host is asked (in the shop's box) what to do. One window
 * (`oneWindow`): what it tells the host never names a 🔒 secret item (its step's quiet words say “an item”).
 */
export function shopBuy(
  game: Game,
  session: Session,
  o: ShopOverlay,
  selected: string[],
  item: string,
  opts: { price?: number; allowShort?: boolean } = {},
  oneWindow = false,
): void {
  const shop = game.shops?.find((s) => s.id === o.shopId);
  const buyer = shopBuyer(o, session, selected);
  if (!shop || !buyer) return;
  let result: ReturnType<typeof buy> | undefined;
  const who = playerName(session, buyer);
  const quiet = itemSeenBy(itemDef(game, item), PANEL_VIEWER, buyer) ? undefined : `${who} buys ${itemWords(game, item, 1, PANEL_VIEWER)}`;
  logged(session, `${who} buys ${itemDef(game, item)?.name}`, () => (result = buy(game, session, shop, buyer, item, opts)), undefined, quiet);
  if (!result) return;
  const name = wareName(game, item, oneWindow);
  if (result.ok) {
    o.short = undefined;
    blip(app.live, 'coin');
    toast((oneWindow && result.quiet) || result.text, 3000);
  } else if (result.error === 'Sold out') toast(`${name} is sold out`);
  else {
    o.short = { item, price: opts.price };
    // (One window, a 🔒 host-only currency: not by how much, which would give their balance away.)
    const cur = shopCurrency(game, shop);
    const short = oneWindow && cur !== 'score' && !statSeenBy(cur, PANEL_VIEWER, buyer) ? 'Not enough' : result.error;
    toast(`${short} for ${name}: choose in the shop’s box`, 3000);
  }
}

/**
 * A ware's right-click menu in the shop on the stage (the host's window): 🛒 Buy for each player (the shop's buyer
 * changes to them, as its box's chip does), then 📦 Change the stock… (asked in the shop's box). One sold out can't be
 * bought. In one window (`oneWindow`) a 🔒 secret one is “🔒 Item 1”.
 */
export function wareMenu(
  game: Game,
  session: Session,
  o: ShopOverlay,
  selected: string[],
  item: string,
  { stock, oneWindow = false }: { stock: () => void; oneWindow?: boolean },
): MenuEntry[] {
  const shop = game.shops?.find((s) => s.id === o.shopId);
  const def = itemDef(game, item);
  if (!shop || !def) return [];
  const left = stockLeft(session, shop, item, game);
  const out = left !== null && left <= 0;
  return [
    {
      heading: `${wareName(game, item, oneWindow)} · ${formatPrice(game, shop, shopPrice(game, shop, item))}${left === null ? '' : out ? ' · sold out' : ` · ${left} left`}`,
    },
    ...session.players.map((p): MenuEntry => ({
      label: `🛒 Buy for ${p.name}`,
      disabled: out,
      onclick: () => {
        o.buyer = p.id;
        o.short = undefined;
        shopBuy(game, session, o, selected, item, {}, oneWindow);
      },
    })),
    { sep: true },
    { label: '📦 Change the stock…', hint: 'How many are left (blank: unlimited), asked in the shop’s box', onclick: stock },
  ];
}
