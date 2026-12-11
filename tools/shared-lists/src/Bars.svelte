<script lang="ts">
  // A chart of bars, one a value, longest first: how many titles have each. A bar is a button: it picks its value.
  // Among the other charts it shows the longest few. Alone (focused) it has the window: every value, in as many columns
  // as fit, in any order, or as a table of what each account has of each.
  import ByAccount from './ByAccount.svelte';
  import Expand from './Expand.svelte';
  import { scoreColor, sortBars, type Bar, type BarOrder, type Who } from './lib/charts';
  import { tip } from './lib/tip.svelte';

  let {
    title,
    chart = title,
    hint = '',
    bars,
    picked = [],
    pick,
    shown = 10,
    empty = 'Nothing to count here.',
    hue = 'var(--accent)',
    focused = false,
    expand,
    clear,
    who = [],
    ordered = false,
  }: {
    title: string;
    /** What the tests find it by. */
    chart?: string;
    hint?: string;
    bars: Bar[];
    /** The values that are picked: drawn lit. */
    picked?: string[];
    pick: (value: string) => void;
    /** How many bars before "Show all", among the other charts. */
    shown?: number;
    empty?: string;
    /** The colour it is drawn in. */
    hue?: string;
    /** It is the one chart shown: every bar, and the room to order and break them down. */
    focused?: boolean;
    /** Shows it alone, or goes back to all the charts (none: it has no button for that). */
    expand?: () => void;
    /** Lets go of every value picked here (none: it has no button for that). */
    clear?: () => void;
    /** The accounts, for what each has of every value. */
    who?: Who[];
    /** The bars come in an order of their own: it isn't offered another. */
    ordered?: boolean;
  } = $props();

  const ORDERS: [BarOrder, string, string][] = [
    ['count', 'Most titles', 'The values the most titles have, first'],
    ['avg', 'Best average', 'The values whose titles the accounts score highest, first'],
    ['name', 'A–Z', 'By name'],
  ];

  let all = $state(false);
  let find = $state('');
  let order = $state<BarOrder>('count');
  let mode = $state<'bars' | 'accounts'>('bars');

  const max = $derived(Math.max(1, ...bars.map((b) => b.count)));
  const canOrder = $derived(focused && !ordered && bars.length > 1);
  const canBreak = $derived(canOrder && who.length > 1 && bars.some((b) => b.by));
  const table = $derived(canBreak && mode === 'accounts');
  const inOrder = $derived(canOrder && order !== 'count' ? sortBars(bars, order) : bars);
  const found = $derived(find.trim() ? inOrder.filter((b) => (b.label ?? b.value).toLowerCase().includes(find.trim().toLowerCase())) : inOrder);
  // The longest, and whatever is picked further down, so a pick never drops out of sight.
  const visible = $derived(
    focused ? found : all || find.trim() ? found.slice(0, 300) : [...found.slice(0, shown), ...found.slice(shown).filter((b) => picked.includes(b.value))],
  );
  /** Alone: at most this many columns, so a few bars aren't strewn across the window. */
  const columns = $derived(Math.max(1, Math.ceil(visible.length / 12)));
  /** The bars have averages beside their counts: the room for both is kept clear of the bars' colour. */
  const noted = $derived(bars.some((b) => b.note));

  function setMode(next: 'bars' | 'accounts') {
    mode = next;
    // An account's own order is the table's.
    if (next === 'bars' && typeof order === 'number') order = 'count';
  }
</script>

<section class="card" class:focused data-chart={chart} style:--hue={hue}>
  <header class="card-head">
    <h3
      >{title}{#if focused && bars.length > 1}<span class="total">{bars.length}</span>{/if}</h3
    >
    <div class="tools">
      {#if canBreak}
        <div class="seg small" role="group" aria-label="Show {title} as">
          <button class:on={!table} aria-pressed={!table} onclick={() => setMode('bars')}>Bars</button>
          <button
            class:on={table}
            aria-pressed={table}
            onclick={() => setMode('accounts')}
            title="A table: what each account has of each, and how it scores them"
            data-test="by-account">By account</button
          >
        </div>
      {/if}
      {#if canOrder}
        <div class="seg small" role="group" aria-label="Order of {title}">
          {#each ORDERS as [value, label, tip] (value)}
            <button class:on={order === value} aria-pressed={order === value} onclick={() => (order = value)} title={tip} data-order={value}>{label}</button>
          {/each}
        </div>
      {/if}
      {#if bars.length > (focused ? 8 : 15)}
        <input type="search" bind:value={find} placeholder="Find among {bars.length}…" aria-label="Find in {title}" />
      {/if}
      {#if clear && picked.length}
        <button
          class="clear"
          onclick={clear}
          title="Take this chart’s {picked.length === 1 ? 'filter' : `${picked.length} filters`} off"
          data-test="clear-chart">Clear {picked.length}</button
        >
      {/if}
      {#if expand}<Expand {title} {focused} {expand} />{/if}
    </div>
  </header>
  {#if hint}<p class="hint">{hint}</p>{/if}
  {#if !bars.length}
    <p class="none">{empty}</p>
  {:else if table}
    <ByAccount {title} bars={visible} {who} {picked} {pick} {order} setOrder={(next) => (order = next)} {max} all={bars} />
    {#if find.trim() && !found.length}<p class="none">Nothing called that.</p>{/if}
  {:else}
    <div class="list">
      <ul class:noted style:columns={focused ? `${columns} 280px` : null}>
        {#each visible as b (b.value)}
          <li>
            <button
              class="bar"
              class:on={picked.includes(b.value)}
              aria-pressed={picked.includes(b.value)}
              onclick={() => pick(b.value)}
              use:tip={b.tip}
              style:--fill="{(b.count / max) * 100}%"
              data-value={b.value}
            >
              <span class="label">{b.label ?? b.value}</span>
              {#if b.note}<span class="note" style:color={scoreColor(b.avg)}>{b.note}</span>{/if}
              <span class="count">{b.count}</span>
            </button>
          </li>
        {/each}
      </ul>
    </div>
    {#if find.trim() && !found.length}<p class="none">Nothing called that.</p>{/if}
    {#if !focused && !find.trim() && bars.length > shown}
      <button class="more" onclick={() => (all = !all)}>{all ? 'Show fewer' : `Show all ${bars.length}`}</button>
    {/if}
  {/if}
</section>

<style>
  .card-head input {
    width: 150px;
    padding: 2px 8px;
    font-size: 12px;
  }
  .focused .card-head input {
    flex: none;
    width: 190px;
    padding: 3px 9px;
    font-size: 13px;
  }
  .total {
    margin-left: 8px;
    color: var(--muted);
    font-weight: 400;
    font-variant-numeric: tabular-nums;
  }
  .list {
    max-height: 420px;
    overflow: auto;
  }
  /* Alone, the card is as tall as the window lets it be, and the bars scroll inside it. */
  .focused .list {
    flex: 1;
    min-height: 0;
    max-height: none;
  }
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
    column-gap: 18px;
  }
  li {
    break-inside: avoid;
    padding-bottom: 3px;
  }
  .bar {
    width: 100%;
    display: flex;
    align-items: baseline;
    gap: 8px;
    padding: 3px 8px;
    text-align: left;
    border-color: transparent;
    border-radius: 5px;
    /* The bar, over the faint track it runs along. Both stop short of the numbers, which stay on the card's own colour. */
    --gutter: 46px;
    background-image:
      linear-gradient(
        to right,
        color-mix(in srgb, var(--hue) var(--from, 30%), transparent),
        color-mix(in srgb, var(--hue) var(--to, 64%), transparent) var(--fill),
        transparent var(--fill)
      ),
      linear-gradient(color-mix(in srgb, var(--hue) 8%, transparent), color-mix(in srgb, var(--hue) 8%, transparent));
    background-size: calc(100% - var(--gutter)) 100%;
    background-repeat: no-repeat;
    background-origin: border-box;
  }
  .noted .bar {
    --gutter: 104px;
  }
  .focused .bar {
    --gutter: 52px;
    padding: 6px 10px;
    font-size: 15px;
  }
  .focused .noted .bar {
    --gutter: 116px;
  }
  .bar:hover {
    border-color: var(--hue);
  }
  .bar.on {
    --from: 60%;
    --to: 95%;
    border-color: var(--hue);
    font-weight: 600;
  }
  .label {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .note {
    font-size: 12px;
    font-variant-numeric: tabular-nums;
    font-weight: 400;
  }
  .focused .note {
    font-size: 13px;
  }
  .count {
    min-width: 34px;
    text-align: right;
    font-variant-numeric: tabular-nums;
  }
  .more {
    align-self: flex-start;
    font-size: 12px;
    padding: 2px 10px;
    color: var(--muted);
  }
</style>
