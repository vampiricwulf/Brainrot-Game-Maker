<!--
  A shop for the audience: its wares, prices, what's sold out, and who's shopping. In the host's window a ware can be
  clicked to buy it for the buyer, and right-clicked for its menu (🛒 Buy for each player, 📦 Change the stock…:
  the game screen's, through data-ware). It's the stage: a 🔒 secret ware is "🔒 Item 1" (no name, picture or
  description), and a 🔒 host-only currency's balance is •••. On a board, with the score plates in sight under it
  (`plates`), it says who's shopping without their balance when their plate already shows it (the score, or the counter
  it charges on their plate).
-->
<script lang="ts">
  import { textOn } from '../../lib/colors';
  import { mediaUrls } from '../../lib/media.svelte';
  import type { Game, Session } from '../../lib/model';
  import { balance, formatPrice, headlineField, itemDef, plateThings, shopCurrency, shopPrice, stockLeft } from '../../lib/toolset';
  import { itemSeenBy, maskedItemLabel, MASK, STAGE_VIEWER, statSeenBy } from '../../lib/visibility';

  let {
    game,
    session,
    shopId,
    buyer,
    onbuy,
    plates = false,
  }: { game: Game; session: Session; shopId: string; buyer?: string; onbuy?: (itemId: string) => void; plates?: boolean } = $props();
  const shop = $derived(game.shops?.find((s) => s.id === shopId));
  const who = $derived(session.players.find((p) => p.id === buyer));
  const cur = $derived(shop ? shopCurrency(game, shop) : 'score');
  /** The buyer's plate, in sight under the shop, already shows what they pay with: the score, or that counter. */
  const onPlate = $derived.by(() => {
    if (!plates || !who) return false;
    if (cur === 'score') return true;
    return headlineField(game, session)?.id === cur.id || plateThings(game, session, who.id).some((t) => t.kind === 'stat' && t.id === cur.id);
  });
</script>

{#if shop}
  <div class="shop">
    <h1>🛒 {shop.name}</h1>
    {#if who}
      <div class="who">
        <span class="nm-chip" style:background={who.color} style:color={textOn(who.color)}>{who.name}</span>
        {#if onPlate}is shopping{:else}has {cur === 'score' || statSeenBy(cur, STAGE_VIEWER, who.id)
            ? formatPrice(game, shop, balance(game, session, shop, who.id))
            : MASK}{/if}
      </div>
    {/if}
    <div class="wares">
      <!-- (An item listed twice, in a save from before the editor prevented it, shows once.) -->
      {#each shop.stock as s, i (i)}
        {@const def = itemDef(game, s.item)}
        {@const left = stockLeft(session, shop, s.item, game)}
        {#if def && shop.stock.findIndex((x) => x.item === s.item) === i}
          {@const out = left !== null && left <= 0}
          {@const seen = itemSeenBy(def, STAGE_VIEWER)}
          {@const name = maskedItemLabel(game, def, STAGE_VIEWER)}
          <svelte:element
            this={onbuy ? 'button' : 'div'}
            class="ware"
            class:out
            class:buy={!!onbuy}
            disabled={onbuy ? out : undefined}
            onclick={onbuy ? (e: MouseEvent) => (e.stopPropagation(), onbuy(s.item)) : undefined}
            aria-label={onbuy ? `Buy ${name}` : undefined}
            data-ware={onbuy ? s.item : undefined}
            role={onbuy ? undefined : 'listitem'}
          >
            {#if seen && def.icon && mediaUrls[def.icon]}<img src={mediaUrls[def.icon]} alt="" draggable="false" />{:else}<span class="ic"
                >{seen ? '📦' : '🔒'}</span
              >{/if}
            <div class="nm">{name}</div>
            {#if seen && def.description}<div class="desc">{def.description}</div>{/if}
            <div class="price">{formatPrice(game, shop, shopPrice(game, shop, s.item))}</div>
            {#if left !== null}<div class="left">{out ? 'SOLD OUT' : `${left} left`}</div>{/if}
          </svelte:element>
        {/if}
      {/each}
    </div>
  </div>
{/if}

<style>
  .shop {
    position: absolute;
    inset: 60px 100px;
    display: flex;
    flex-direction: column;
    gap: 24px;
    padding: 30px 40px;
    border-radius: 30px;
    background: rgba(30, 14, 0, 0.93);
    border: 8px solid #ffcc00;
    color: #fff;
  }
  h1 {
    margin: 0;
    font:
      90px 'Anton',
      'Oswald',
      sans-serif;
    color: #ffcc00;
    text-align: center;
  }
  .wares {
    display: grid;
    /* A few wares sit in the middle rather than squeezed to the left. */
    grid-template-columns: repeat(auto-fit, minmax(320px, 360px));
    justify-content: center;
    gap: 24px;
    overflow: hidden;
  }
  .ware {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
    padding: 20px;
    border-radius: 20px;
    background: rgba(255, 255, 255, 0.08);
    text-align: center;
  }
  .ware.buy {
    font: inherit;
    color: inherit;
    border: 4px solid transparent;
    cursor: pointer;
    /* Buttons don't wrap by default: a long name would spill into the next ware. */
    white-space: normal;
  }
  .ware.buy:hover:not(:disabled) {
    border-color: #ffcc00;
    background: rgba(255, 204, 0, 0.15);
  }
  .who {
    text-align: center;
    font:
      40px 'Anton',
      'Oswald',
      sans-serif;
    margin-top: -12px;
  }
  .nm-chip {
    padding: 2px 16px;
    border-radius: 10px;
  }
  /* Sold out: the ware dimmed, a bright SOLD OUT ribbon across it (never cut off at its foot). */
  .ware.out > :not(.left) {
    opacity: 0.45;
  }
  .ware img,
  .ic {
    width: 120px;
    height: 120px;
    object-fit: contain;
    font-size: 96px;
    line-height: 120px;
  }
  /* A long name takes two lines at most (in full in the panel's shop box), so price and stock always have room. */
  .nm {
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    overflow: hidden;
    font:
      44px/1.1 'Anton',
      'Oswald',
      sans-serif;
  }
  .desc {
    font-size: 24px;
    opacity: 0.8;
  }
  .price {
    font-size: 48px;
    font-weight: 800;
    color: #ffcc00;
  }
  .left {
    font-size: 26px;
    font-weight: 700;
  }
  .out .left {
    position: absolute;
    top: 38%;
    left: -12px;
    right: -12px;
    rotate: -10deg;
    padding: 4px 0;
    background: #e6194b;
    color: #fff;
    font:
      48px 'Anton',
      'Oswald',
      sans-serif;
    letter-spacing: 0.06em;
    box-shadow: 0 6px 20px rgba(0, 0, 0, 0.5);
  }
</style>
