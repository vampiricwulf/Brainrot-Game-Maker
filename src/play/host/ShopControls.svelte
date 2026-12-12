<!--
  Buying from the shop on screen: pick who buys, then a token (here, or by clicking it on the stage). Short of what the
  shop charges, the host can sell it anyway (going below zero), give it free, or charge a different price. Stock can be changed on
  the spot, a shop that buys back lists what the buyer can sell, and ✕ Close shop closes it. Each question asks in the
  panel's way: Cancel first, the answer last; in a box Enter answers and Esc cancels.
-->
<script lang="ts">
  import { app, toast } from '../../lib/app.svelte';
  import { textOn } from '../../lib/colors';
  import type { Game, Session } from '../../lib/model';
  import { blip } from '../../lib/live';
  import {
    balance,
    formatPrice,
    hasToSell,
    logged,
    playerTokens,
    sell,
    sellPrice,
    setStock,
    shopPrice,
    shopSells,
    shownStock,
    statFields,
    statNumber,
    wareOf,
  } from '../../lib/toolset';
  import { authored, liveGame, tokenWords, wornCount } from '../../lib/tokens';
  import { HOST_VIEWER, MASK, PANEL_VIEWER, panelViewer, STAGE_VIEWER, statSeenBy } from '../../lib/visibility';
  import { playerName } from '../../lib/session';
  import InlineAsk from './InlineAsk.svelte';
  import { shopBuy, shopBuyer, wareName, whoBuys } from './shopops';
  import { stockAsk } from './shopask.svelte';
  import { untrack } from 'svelte';

  let {
    game,
    session,
    selected,
    dual = false,
    buyFirst = false,
  }: {
    game: Game;
    session: Session;
    selected: string[];
    /** An audience window is open: in one window this box is on stream, so a 🔒 ware is “🔒 Token 1”. */
    dual?: boolean;
    /** The Buy row before the buyer row: in a narrow box (over the blue button's column) the buyer row wraps. */
    buyFirst?: boolean;
  } = $props();
  /** The tokens as the show has them (made up during it, shown or hidden on the plates). */
  const live = $derived(liveGame(game, session));
  /** Who reads this box: in one window viewers too. */
  const viewer = $derived(panelViewer(!dual));
  /** What this box calls a ware (one window: never a 🔒 one's name). */
  const label = (item: string) => wareName(game, session, item, !dual);
  /** One window, a ware viewers don't see: its stock as the stage shows it (shownStock), never whether someone holds it. */
  const hush = (item: string): boolean => {
    const f = statFields(live).find((x) => x.id === item);
    return !dual && !!f && !statSeenBy(f, STAGE_VIEWER);
  };
  /** A price in what the shop charges ("🪙12"), or ••• in a 🔒 token in one window. */
  const price = (n: number, playerId?: string) => (shop ? formatPrice(live, shop, n, viewer, playerId) : '');
  /** A player's balance in what the shop charges, or ••• for a 🔒 token in one window. */
  const has = (playerId: string) => (shop ? price(balance(live, session, shop, playerId), playerId) : '');
  const o = $derived(app.live.overlay?.kind === 'shop' ? app.live.overlay : undefined);
  const shop = $derived(o ? game.shops?.find((s) => s.id === o.shopId) : undefined);
  const buyer = $derived(o ? (shopBuyer(o, session, selected) ?? '') : '');
  // The box asked who's buying and a number key (or a tap on a player) selected someone: they're the buyer now, as a
  // click on a name here makes them (HOST-UX-SPEC 4.3), so the stage names them and letting go of them doesn't ask again.
  $effect(() => {
    if (o && !o.buyer && selected[0] && session.players.some((p) => p.id === selected[0])) o.buyer = selected[0];
  });
  // A shop that's gone (deleted in the editor) would leave a blank dimmed screen on stream: close it.
  $effect(() => {
    if (o && !shop) {
      app.live.overlay = null;
      toast('That shop no longer exists, so it was closed');
    }
  });

  function purchase(item: string, opts: { price?: number; allowShort?: boolean } = {}): void {
    if (o) shopBuy(game, session, o, selected, item, opts, !dual);
  }

  function sellToken(tokenId: string): void {
    if (!shop || !buyer) return;
    const s = shop;
    const who = buyer;
    const f = playerTokens(live).find((x) => x.id === tokenId);
    let result: ReturnType<typeof sell> | undefined;
    const name = playerName(session, who);
    // (Kept, so by the token as the game has it: see tokens.ts bump.)
    const hush = f && !statSeenBy(authored(f), PANEL_VIEWER, who) ? `${name} sells ${tokenWords(authored(f), 1, PANEL_VIEWER, who)}` : undefined;
    logged(session, `${name} sells ${f ? tokenWords(f, 1, HOST_VIEWER) : 'a token'}`, () => (result = sell(game, session, s, who, tokenId)), undefined, hush);
    if (result) toast(result.ok ? (!dual && result.quiet) || result.text : (!dual && result.quiet) || result.error, 3000);
    if (result?.ok) blip(app.live, 'coin');
  }

  /**
   * A price for this sale, or the stock left, being typed in (asked inline: a browser dialog would show on stream), with
   * what its box starts with. Each goes into its box (typing would reach the shortcuts otherwise).
   */
  let asking = $state<{ what: 'price' | 'stock'; item: string; start: string } | null>(null);

  // A price typed in before (and still short) starts the box again. (One window, a 🔒 token charged: blank, as the price
  // in it is masked everywhere else in this box.)
  function otherPrice(item: string): void {
    asking = { what: 'price', item, start: buyer && has(buyer) === MASK ? '' : String(o?.short?.price ?? shopPrice(live, shop!, item)) };
  }

  function restock(item: string): void {
    if (!shop) return;
    const left = shownStock(session, shop, item, live, hush(item));
    asking = { what: 'stock', item, start: left === null ? '' : String(left) };
  }

  // The audience window closed with one open (one window now): a box whose number is masked there starts again as it
  // starts in one window, what was typed gone too. (Any other keeps what's typed.)
  $effect(() => {
    if (dual) return;
    untrack(() => {
      const a = asking;
      if (a?.what === 'price' && buyer && has(buyer) === MASK) otherPrice(a.item);
      else if (a?.what === 'stock' && hush(a.item)) restock(a.item);
    });
  });

  // A ware's 📦 Change the stock… from its menu on the stage: asked here, as by its 📦.
  $effect(() => {
    const item = stockAsk.item;
    if (!item) return;
    stockAsk.item = null;
    untrack(() => restock(item));
  });

  /** Sell at the price typed, or set the stock left (blank = unlimited). */
  function answer(typed: string): void {
    const a = asking;
    const v = typed === '' ? null : Number(typed);
    if (!a || !shop) return;
    asking = null;
    if (a.what === 'price') {
      if (v === null || !Number.isFinite(v) || v < 0) return void toast('That isn’t a price');
      // Short of it at that price too: it says so (Sell anyway is still there), as at the usual price.
      purchase(a.item, { price: v, allowShort: false });
      return;
    }
    if (v !== null && !Number.isFinite(v)) return void toast('That isn’t a number');
    const s = shop;
    // (Its words for one window: a 🔒 ware is “🔒 Token 1”, as the game has it, even shown on the plates now.)
    const quiet = `Restock ${wareName(game, session, a.item, true, true)}`;
    const text = `Restock ${wareName(game, session, a.item, false)}`;
    logged(session, text, () => setStock(session, s, a.item, v === null ? null : Math.max(0, Math.round(v))), undefined, quiet === text ? undefined : quiet);
  }
</script>

{#snippet buyRow()}
  {#if shop}
    <div class="row">
      <span class="muted small"
        >{shopSells(live, shop) ? 'Buy (or click it on the stage):' : 'This shop sells nothing yet (stock it in 💠 Tokens & stats).'}</span
      >
      <!-- (A token listed twice, in a save from before the editor prevented it, shows once.) -->
      {#each shop.stock as s, i (i)}
        {@const ware = wareOf(live, shop, s.item)}
        {@const left = shownStock(session, shop, s.item, live, hush(s.item))}
        {#if ware && shop.stock.findIndex((x) => x.item === s.item) === i}
          <span class="ware">
            <button class="small" disabled={left !== null && left <= 0} onclick={() => purchase(s.item)} title="Buy one for the buyer">
              {label(s.item)} · {price(shopPrice(live, shop, s.item))}{left !== null ? ` (${left})` : ''}
            </button>
            <button class="tiny ghost" onclick={() => restock(s.item)} title="Change the stock" aria-label="Change the stock of {label(s.item)}">📦</button>
          </span>
        {/if}
      {/each}
    </div>
  {/if}
{/snippet}

{#if shop && o}
  <!-- (The shop's name and the buyer on one line: in a short panel the Buy row under it stays in sight. In a narrow box,
       where that line wraps, the Buy row comes first.) -->
  {#if buyFirst}{@render buyRow()}{/if}
  <div class="row">
    <b>🛒 {shop.name}</b>
    <!-- Nobody selected and no turn to go by: it asks who's buying before the first sale (HOST-UX-SPEC 4.3). -->
    {#if buyer}<span class="muted small">Buyer:</span>{:else}<span class="small asks" data-buyer-ask>{whoBuys()}</span>{/if}
    {#each session.players as p (p.id)}
      {@const on = buyer === p.id}
      <button
        class="chip"
        style:border-color={p.color}
        style:background={on ? p.color : undefined}
        style:color={on ? textOn(p.color) : undefined}
        aria-pressed={on}
        data-player-id={p.id}
        onclick={() => ((o.buyer = p.id), (o.short = undefined))}
      >
        {p.name}
        {has(p.id)}
      </button>
    {/each}
    <span class="spacer"></span>
    <button onclick={() => (app.live.overlay = null)} title="Close the shop (Esc)">✕ Close shop</button>
  </div>
  {#if !buyFirst}{@render buyRow()}{/if}
  {#if asking?.what === 'stock'}
    {#key asking}
      <InlineAsk
        text="How many {label(asking.item)} left? Blank = unlimited"
        field="Stock left"
        placeholder="∞"
        number
        blankOk
        value={asking.start}
        ok="Set"
        onok={answer}
        oncancel={() => (asking = null)}
      />
    {/key}
  {/if}
  {#if shop.buysBack}
    <!-- (What they hold that the shop buys back: sellPrice never gives a 🔒 one, which viewers don't see.) -->
    {@const sellable = playerTokens(live).filter((f) => hasToSell(live, session, buyer, f) && sellPrice(live, shop, f.id) !== null)}
    <div class="row">
      <span class="muted small">Sell ({Math.round(shop.buysBack.rate * 100)}%):</span>
      {#each sellable as f (f.id)}
        {@const pr = sellPrice(live, shop, f.id) ?? 0}
        {@const n = statNumber(live, session, buyer, f)}
        {@const worn = wornCount(live, session, buyer, f)}
        <button class="small" onclick={() => sellToken(f.id)} title={worn >= n ? 'The one they wear' : undefined}
          >{label(f.id)}{n > 1 && !f.unique ? ` ×${n}` : ''}{worn ? ` (${worn} worn)` : ''} → {price(pr, buyer)}</button
        >
      {:else}
        <span class="muted small">Nothing to sell.</span>
      {/each}
    </div>
  {/if}
  <!-- (Worked out from the buyer's money now: an Undo, a sale or a score change can shrink the gap or close it.) -->
  {@const gap = o.short ? (o.short.price ?? shopPrice(live, shop, o.short.item)) - balance(live, session, shop, buyer) : 0}
  {#if o.short && gap > 0}
    {@const it = o.short.item}
    <!-- (Short at a price typed in: Sell anyway sells at that price.) -->
    {@const at = o.short.price}
    <!-- (One window, a 🔒 token charged: not by how much, which would give their balance away.) -->
    {@const short = has(buyer) === MASK ? `Not enough for ${label(it)}.` : `Short by ${price(gap, buyer)} for ${label(it)}.`}
    <!-- (Cancel first; Give it free and Other price… between; Sell anyway, the buyer going below zero, last. Each time
         it's asked it comes into view in the round's box, which scrolls, with the keys on Cancel, not on the item.) -->
    {#key o.short}
      <div class="small" role="alert" {@attach (el) => el.scrollIntoView({ block: 'nearest' })}>
        {#if asking?.what === 'price' && asking.item === it}
          {#key asking}
            <InlineAsk text={short} field="Price" number value={asking.start} ok="Sell" onok={answer} oncancel={() => (asking = null)} />
          {/key}
        {:else}
          <InlineAsk
            text={short}
            ok="Sell anyway"
            focusCancel
            alts={[
              { label: 'Give it free', onclick: () => purchase(it, { price: 0 }) },
              { label: 'Other price…', onclick: () => otherPrice(it) },
            ]}
            onok={() => purchase(it, { allowShort: true, price: at })}
            oncancel={() => (o.short = undefined)}
          />
        {/if}
      </div>
    {/key}
  {/if}
{/if}

<style>
  .row {
    display: flex;
    gap: 6px;
    align-items: center;
    flex-wrap: wrap;
  }
  .chip {
    border-width: 2px;
    padding: 1px 8px;
    font-size: 12px;
  }
  .ware {
    display: inline-flex;
    gap: 2px;
  }
  .small {
    font-size: 12px;
  }
  .tiny {
    font-size: 12px;
    padding: 1px 5px;
  }
  .asks {
    color: var(--accent);
    font-weight: 600;
  }
</style>
