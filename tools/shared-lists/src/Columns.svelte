<script lang="ts">
  // A chart of columns along a line of years: how many titles started in each. A column is a button: it picks its
  // year, and with Shift every year from the last one picked to it. It labels as many years, and writes as many
  // counts, as its width has room for; alone (focused) it is as tall as the window.
  import Expand from './Expand.svelte';
  import type { Bar } from './lib/charts';
  import { tip } from './lib/tip.svelte';

  let {
    title,
    chart = title,
    hint = '',
    bars,
    picked = [],
    pick,
    hue = 'var(--accent)',
    focused = false,
    expand,
    clear,
  }: {
    title: string;
    chart?: string;
    hint?: string;
    bars: Bar[];
    picked?: string[];
    pick: (values: string[], on: boolean) => void;
    hue?: string;
    focused?: boolean;
    expand?: () => void;
    clear?: () => void;
  } = $props();

  let last: number | null = null;
  /** The plot's width, in pixels. */
  let width = $state(0);

  // Every year from the first to the last, the empty ones too, so the line is to scale.
  const years = $derived.by(() => {
    const known = new Map(bars.map((b) => [Number(b.value), b]));
    const all = [...known.keys()].filter(Number.isFinite);
    if (!all.length) return [];
    const out: { year: number; bar: Bar | null }[] = [];
    for (let y = Math.min(...all); y <= Math.max(...all); y++) out.push({ year: y, bar: known.get(y) ?? null });
    return out;
  });
  const max = $derived(Math.max(1, ...bars.map((b) => b.count)));
  /** A column's width. */
  const per = $derived(years.length ? width / years.length : 0);
  /** A year is named every so many: all of them when there's room for it. */
  const every = $derived(per >= 34 ? 1 : per >= 17 ? 2 : per >= 7 ? 5 : 10);
  /** Each column's count is written over it, with the room. */
  const counted = $derived(per >= 24);
  const total = $derived(bars.reduce((n, b) => n + b.count, 0));
  const span = $derived(picked.length ? `${picked.length} year${picked.length === 1 ? '' : 's'} picked` : '');

  function click(e: MouseEvent, year: number) {
    const on = !picked.includes(String(year));
    if (e.shiftKey && last !== null && last !== year) {
      const [from, to] = [Math.min(last, year), Math.max(last, year)];
      pick(
        years.filter((y) => y.year >= from && y.year <= to && y.bar).map((y) => String(y.year)),
        true,
      );
    } else {
      pick([String(year)], on);
    }
    last = year;
  }
</script>

<section class="card wide" class:focused data-chart={chart} style:--hue={hue}>
  <header class="card-head">
    <h3
      >{title}{#if years.length}<span class="total">{years[0].year}–{years[years.length - 1].year}{span ? ` · ${span}` : ''}</span>{/if}</h3
    >
    <div class="tools">
      {#if clear && picked.length}
        <button class="clear" onclick={clear} title="Take the years picked off" data-test="clear-chart">Clear {picked.length}</button>
      {/if}
      {#if expand}<Expand {title} {focused} {expand} />{/if}
    </div>
  </header>
  {#if hint}<p class="hint">{hint}</p>{/if}
  {#if !years.length}
    <p class="none">No years to count here.</p>
  {:else}
    <div class="plot" class:counted style:--n={years.length} bind:clientWidth={width} data-test="plot">
      {#each years as { year, bar } (year)}
        <button
          class="col"
          class:on={picked.includes(String(year))}
          class:none={!bar}
          disabled={!bar}
          aria-pressed={picked.includes(String(year))}
          aria-label="{year}: {bar?.count ?? 0} titles"
          use:tip={bar?.tip ?? `${year}\nNone of the titles shown.`}
          onclick={(e) => click(e, year)}
          data-value={year}
        >
          <span class="fill" style:height="{bar ? Math.max(3, (bar.count / max) * 100) : 0}%" style:--share={bar ? bar.count / max : 0}
            >{#if counted && bar}<span class="num">{bar.count}</span>{/if}</span
          >
        </button>
      {/each}
    </div>
    <div class="ticks" style:--n={years.length} aria-hidden="true">
      {#each years as { year } (year)}<span class:mark={year % every === 0}>{year % every === 0 ? year : ''}</span>{/each}
    </div>
    {#if focused}<p class="hint">{total} titles with a year, the most in one year {max}.</p>{/if}
  {/if}
</section>

<style>
  .total {
    margin-left: 8px;
    color: var(--muted);
    font-weight: 400;
    font-variant-numeric: tabular-nums;
  }
  .plot {
    display: grid;
    grid-template-columns: repeat(var(--n), minmax(0, 1fr));
    gap: 1px;
    height: 140px;
    border-bottom: 1px solid var(--line);
  }
  /* Room over the tallest column for its count. */
  .plot.counted {
    padding-top: 16px;
  }
  .focused .plot {
    flex: 1;
    height: auto;
    min-height: 180px;
    gap: 2px;
  }
  .ticks {
    display: grid;
    grid-template-columns: repeat(var(--n), minmax(0, 1fr));
    gap: 1px;
    font-size: 10px;
    color: var(--muted);
    margin-top: -4px;
  }
  .focused .ticks {
    gap: 2px;
    font-size: 11px;
  }
  .ticks span {
    white-space: nowrap;
    overflow: visible;
    font-variant-numeric: tabular-nums;
  }
  .col {
    display: flex;
    height: 100%;
    align-items: flex-end;
    padding: 0;
    border: none;
    border-radius: 0;
    background: none;
    opacity: 1;
    min-width: 0;
  }
  .col:hover:not(:disabled) {
    background: var(--raised);
  }
  .fill {
    position: relative;
    width: 100%;
    /* The fuller the year, the stronger its colour. */
    background: color-mix(in srgb, var(--hue) calc(34% + var(--share) * 40%), var(--raised));
    border-radius: 2px 2px 0 0;
  }
  .num {
    position: absolute;
    bottom: 100%;
    left: 50%;
    transform: translateX(-50%);
    font-size: 10px;
    line-height: 14px;
    color: var(--muted);
    font-variant-numeric: tabular-nums;
  }
  .col:hover .fill {
    background: var(--hue);
  }
  .col.on .fill {
    background: var(--hue);
    box-shadow: 0 0 0 1px var(--text);
  }
  .col:hover .num,
  .col.on .num {
    color: var(--text);
  }
</style>
