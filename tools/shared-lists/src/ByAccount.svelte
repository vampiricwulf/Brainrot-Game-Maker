<script lang="ts">
  // A chart's values as a table: a row a value, a column an account, a square how many of that account's titles have
  // the value and how it scores them. What a bar's tooltip says of one value, for all of them at once. A heading orders
  // the rows by its column; a row is a button, as its bar is.
  import { scoreColor, type Bar, type BarOrder, type Who } from './lib/charts';
  import { scoreText } from './lib/view';
  import { SITE_SHORT } from './lib/types';

  let {
    title,
    bars,
    all,
    who,
    picked,
    pick,
    order,
    setOrder,
    max,
  }: {
    title: string;
    /** The rows shown, in their order. */
    bars: Bar[];
    /** Every value, found or not: the squares are shaded against these. */
    all: Bar[];
    who: Who[];
    picked: string[];
    pick: (value: string) => void;
    order: BarOrder;
    setOrder: (order: BarOrder) => void;
    /** The most titles any value has. */
    max: number;
  } = $props();

  /** The most each account has of any one value: its squares are shaded against it, so each column shows that account's own leanings. */
  const most = $derived(who.map((_, i) => Math.max(1, ...all.map((b) => b.by?.[i]?.count ?? 0))));
  const arrow = (o: BarOrder) => (order === o ? ' ▼' : '');
  const sorted = (o: BarOrder) => (order === o ? (o === 'name' ? 'ascending' : 'descending') : 'none');

  function click(e: MouseEvent, value: string) {
    // The row's own button does its own thing.
    if ((e.target as HTMLElement).closest('button')) return;
    pick(value);
  }
</script>

<div class="scroll" data-test="by-account-table">
  <table>
    <thead>
      <tr>
        <th class="value" aria-sort={sorted('name')}><button class="sort" onclick={() => setOrder('name')}>{title}{order === 'name' ? ' ▲' : ''}</button></th>
        <th class="n" aria-sort={sorted('count')}
          ><button class="sort" onclick={() => setOrder('count')} title="How many of the titles shown have it">Titles{arrow('count')}</button></th
        >
        <th class="n" aria-sort={sorted('avg')}
          ><button class="sort" onclick={() => setOrder('avg')} title="The mean of those titles’ averages">Average{arrow('avg')}</button></th
        >
        {#each who as w, i (w.key)}
          <th class="acct" aria-sort={sorted(i)}>
            <button
              class="sort"
              onclick={() => setOrder(order === i ? 'count' : i)}
              title="{w.name} ({SITE_SHORT[w.site]}): what it has most of, first"
              data-key={w.key}><span class="site {w.site}">{SITE_SHORT[w.site]}</span><span class="who">{w.name}{arrow(i)}</span></button
            >
          </th>
        {/each}
      </tr>
    </thead>
    <tbody>
      {#each bars as b (b.value)}
        {@const on = picked.includes(b.value)}
        <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
        <tr class:on onclick={(e) => click(e, b.value)} data-value={b.value}>
          <th class="value" scope="row">
            <button class="bar" class:on aria-pressed={on} onclick={() => pick(b.value)} style:--fill="{(b.count / max) * 100}%">{b.label ?? b.value}</button>
          </th>
          <td class="n">{b.count}</td>
          <td class="n" style:color={scoreColor(b.avg)}>{scoreText(b.avg ?? null, 2)}</td>
          {#each who as w, i (w.key)}
            {@const mine = b.by?.[i]}
            <td class="cell" class:none={!mine?.count} style:--heat={(mine?.count ?? 0) / most[i]}>
              {#if mine?.count}<b>{mine.count}</b> <small style:color={scoreColor(mine.mean)}>{scoreText(mine.mean, 1) || '–'}</small>{:else}·{/if}
            </td>
          {/each}
        </tr>
      {/each}
    </tbody>
  </table>
</div>
<p class="hint">
  Each square: how many of that account’s titles have it, and its own mean score for them. The shading is against what that account has most of. Click a heading
  to order by it.
</p>

<style>
  .scroll {
    flex: 1;
    min-height: 0;
    overflow: auto;
    border: 1px solid var(--line);
    border-radius: 8px;
  }
  table {
    border-collapse: separate;
    border-spacing: 0;
    width: 100%;
  }
  th,
  td {
    padding: 3px 8px;
    border-bottom: 1px solid var(--line);
    white-space: nowrap;
    text-align: left;
    font-weight: 400;
  }
  thead th {
    position: sticky;
    top: 0;
    z-index: 2;
    background: var(--raised);
    vertical-align: bottom;
    padding: 6px 8px;
  }
  .value {
    position: sticky;
    left: 0;
    z-index: 1;
    background: var(--panel);
    border-right: 1px solid var(--line);
    width: 30%;
    min-width: min(240px, 34vw);
    max-width: 360px;
  }
  thead .value {
    z-index: 3;
    background: var(--raised);
  }
  .n {
    text-align: right;
    font-variant-numeric: tabular-nums;
  }
  .sort {
    background: none;
    border: none;
    padding: 0;
    font-weight: 600;
    text-align: inherit;
  }
  .sort:hover {
    color: var(--hue);
  }
  .acct {
    text-align: center;
  }
  .acct .sort {
    display: inline-flex;
    flex-direction: column;
    align-items: center;
    line-height: 1.2;
  }
  .who {
    max-width: 110px;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  tbody tr {
    cursor: pointer;
  }
  tbody tr:hover td,
  tbody tr:hover .value,
  tr.on td,
  tr.on .value {
    background-color: var(--raised);
  }
  .bar {
    width: 100%;
    padding: 3px 8px;
    text-align: left;
    overflow: hidden;
    text-overflow: ellipsis;
    border-color: transparent;
    border-radius: 5px;
    background-image:
      linear-gradient(
        to right,
        color-mix(in srgb, var(--hue) var(--from, 30%), transparent),
        color-mix(in srgb, var(--hue) var(--to, 64%), transparent) var(--fill),
        transparent var(--fill)
      ),
      linear-gradient(color-mix(in srgb, var(--hue) 8%, transparent), color-mix(in srgb, var(--hue) 8%, transparent));
    background-origin: border-box;
    background-repeat: no-repeat;
  }
  .bar:hover,
  .bar.on {
    border-color: var(--hue);
  }
  .bar.on {
    --from: 60%;
    --to: 95%;
    font-weight: 600;
  }
  .cell {
    text-align: center;
    font-variant-numeric: tabular-nums;
    background-image: linear-gradient(
      color-mix(in srgb, var(--hue) calc(var(--heat) * 48%), transparent),
      color-mix(in srgb, var(--hue) calc(var(--heat) * 48%), transparent)
    );
    border-left: 1px solid color-mix(in srgb, var(--line) 50%, transparent);
  }
  .cell.none {
    color: var(--line);
  }
  .cell b {
    display: inline-block;
    min-width: 24px;
    text-align: right;
  }
  .cell small {
    display: inline-block;
    min-width: 26px;
    margin-left: 6px;
    font-size: 12px;
    text-align: left;
  }
</style>
