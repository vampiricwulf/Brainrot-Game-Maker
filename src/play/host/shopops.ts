// Buying in the shop on screen, from the host panel or by clicking a ware on the stage. One undoable step each.
import { app, toast } from '../../lib/app.svelte';
import { newId, type Game, type Session } from '../../lib/model';
import { blip, type Live } from '../../lib/live';
import { playerName } from '../../lib/session';
import { whoFor } from '../../lib/actions';
import { whosUp } from '../../lib/picker';
import { touchScreen } from '../../lib/touch.svelte';
import { buy, formatPrice, logged, shopCurrency, shopPrice, shownStock, statFields, wareOf } from '../../lib/toolset';
import { authored, liveGame, maskedTokenLabel, tokenHeading, tokenWords } from '../../lib/tokens';
import { HOST_VIEWER, PANEL_VIEWER, panelViewer, STAGE_VIEWER, statSeenBy } from '../../lib/visibility';
import type { MenuEntry } from '../../lib/menustate.svelte';

type ShopOverlay = Extract<NonNullable<Live['overlay']>, { kind: 'shop' }>;

/**
 * The buyer: the one chosen, else the first selected player; else nobody yet, and the shop's box asks who's buying before
 * the first sale (HOST-UX-SPEC 4.3: never the first player by default).
 */
export function shopBuyer(o: ShopOverlay, session: Session, selected: string[]): string | undefined {
  const here = (id?: string) => (id && session.players.some((p) => p.id === id) ? id : undefined);
  return here(o.buyer) ?? here(selected[0]);
}

/** The shop's box asking who's buying: a number key picks them, or on a touch screen a tap on a name. */
export const whoBuys = (): string => (touchScreen.on ? 'Who’s buying? Tap a name' : 'Who’s buying? (1–9)');

/**
 * Who buys in a shop just opened (HOST-UX-SPEC 4.3, whoFor's rule): the first selected player, else whose turn it is (a
 * board game's; an adventure's that takes turns; on a board, the picker's: who's up); else nobody yet, and the shop's
 * box asks. (Never the party's first or the first player by default.)
 */
export function defaultBuyer(game: Game, session: Session, selected: string[]): string | undefined {
  return whoFor(game, session, selected).ids[0] ?? (session.phase === 'rpg' ? undefined : whosUp(game, session));
}

/** 🛒 Shop…: shop `shopId` on the stage, in any round, for defaultBuyer's buyer (a shop that's gone: nothing). */
export function openShop(game: Game, session: Session, shopId: string, selected: string[]): void {
  if (!game.shops?.some((s) => s.id === shopId)) return;
  app.live.overlay = { kind: 'shop', nonce: newId(), shopId, buyer: defaultBuyer(game, session, selected) };
}

/**
 * What the shop's box and menus call a ware (a token, as the show has it: `session`): its heading ("🧪 Potion"), or in
 * one window (`oneWindow`: on stream) "🔒 Token 1" for a 🔒 one. `asAuthored`: by the game's own visibility, even shown
 * on the plates now (a step's quiet words, kept for good: they may be said after it's hidden again).
 */
export function wareName(game: Game, session: Session | null | undefined, item: string, oneWindow: boolean, asAuthored = false): string {
  const live = liveGame(game, session);
  const f = (live.statFields ?? []).find((x) => x.id === item && x.type === 'number');
  return f ? maskedTokenLabel(live, asAuthored ? authored(f) : f, panelViewer(oneWindow), tokenHeading(f)) : 'a token';
}

/**
 * Buy one of a token for the buyer. Short of what the shop charges, the host is asked (in the shop's box) what to do.
 * One window (`oneWindow`): what it tells the host never names a 🔒 token (its step's quiet words say "a token"), nor
 * how short a 🔒 charge leaves them.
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
  if (shop && !buyer) return void toast(whoBuys(), 3000);
  if (!shop || !buyer) return;
  const live = liveGame(game, session);
  const f = wareOf(live, shop, item);
  let result: ReturnType<typeof buy> | undefined;
  const who = playerName(session, buyer);
  // (Kept, so by the token as the game has it: see tokens.ts bump.)
  const quiet = !f || statSeenBy(authored(f), PANEL_VIEWER, buyer) ? undefined : `${who} buys ${tokenWords(authored(f), 1, PANEL_VIEWER, buyer)}`;
  logged(
    session,
    `${who} buys ${f ? tokenWords(f, 1, HOST_VIEWER) : 'a token'}`,
    () => (result = buy(game, session, shop, buyer, item, opts)),
    undefined,
    quiet,
  );
  if (!result) return;
  const name = wareName(game, session, item, oneWindow);
  if (result.ok) {
    o.short = undefined;
    blip(app.live, 'coin');
    toast((oneWindow && result.quiet) || result.text, 3000);
  } else if (result.error === 'Sold out') toast(`${name} is sold out`);
  else if (!/^Short by /.test(result.error)) toast((oneWindow && result.quiet) || result.error, 3000);
  else {
    o.short = { item, price: opts.price };
    // (One window, a 🔒 token charged: not by how much, which would give their balance away.)
    const cur = shopCurrency(live, shop);
    const short = oneWindow && cur !== 'score' && !statSeenBy(cur, PANEL_VIEWER, buyer) ? 'Not enough' : result.error;
    toast(`${short} for ${name}: choose in the shop’s box`, 3000);
  }
}

/**
 * A ware's right-click menu in the shop on the stage (the host's window): 🛒 Buy for each player (the shop's buyer
 * changes to them, as its box's chip does), then 📦 Change the stock… (asked in the shop's box). One sold out can't be
 * bought. In one window (`oneWindow`) a 🔒 one is "🔒 Token 1", and a price in a 🔒 token "•••".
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
  const live = liveGame(game, session);
  if (!shop || !wareOf(live, shop, item)) return [];
  // (One window, a ware viewers don't see: its stock as the stage shows it, never whether someone holds it.)
  const ware = statFields(live).find((x) => x.id === item);
  const left = shownStock(session, shop, item, live, oneWindow && !!ware && !statSeenBy(ware, STAGE_VIEWER));
  const out = left !== null && left <= 0;
  const price = formatPrice(live, shop, shopPrice(live, shop, item), panelViewer(oneWindow));
  return [
    {
      heading: `${wareName(game, session, item, oneWindow)} · ${price}${left === null ? '' : out ? ' · sold out' : ` · ${left} left`}`,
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
