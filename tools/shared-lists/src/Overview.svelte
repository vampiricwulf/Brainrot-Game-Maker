<script lang="ts">
  // What the accounts have in common, drawn: how widely titles are shared, who shares with whom, how each scores (and
  // how two agree, each on its own scale), and what the shared titles are (genres, themes, studios…). Every chart
  // counts the titles the filters leave, and every bar is a filter.
  //
  // The charts show together, as many across as the window is wide; or one alone (the view's `focus`), as large as
  // the window, where it shows everything it has. The row of names over them goes from one to another.
  import Bars from './Bars.svelte';
  import Columns from './Columns.svelte';
  import Distribution from './Distribution.svelte';
  import Expand from './Expand.svelte';
  import Matrix from './Matrix.svelte';
  import Scale from './Scale.svelte';
  import Side from './Side.svelte';
  import { CHART_NAMES, hue, type Bar, type Who } from './lib/charts';
  import { fitScores } from './lib/fit';
  import type { Row } from './lib/merge';
  import { agreements, scaleOf } from './lib/scale';
  import { focusChart, needOnly, pickPair, showInTable, toggleDrawn, toggleHidden, togglePick, ui } from './lib/ui.svelte';
  import { accountKey, type AccountData } from './lib/types';
  import {
    chartsFor,
    facet,
    FACETS,
    facetCounts,
    overlap,
    pairs,
    scoredBy,
    scoreText,
    unfiltered,
    type ChartId,
    type FacetCount,
    type FacetId,
    type Line,
  } from './lib/view';

  let { rows, lists, lines, filling }: { rows: Row[]; lists: AccountData[]; lines: Line[]; filling: string } = $props();

  /** How many titles the filters leave. */
  const shown = $derived(lines.length);
  /** The Overview's width: with the room, the titles are beside a chart shown alone; without, under it. */
  let width = $state(0);
  const beside = $derived(width >= 940);

  const accounts = $derived(lists.map((l) => l.account));
  const who = $derived(lists.map((l): Who => ({ key: accountKey(l.account), name: l.display, site: l.account.site })));
  const view = $derived(ui.view);
  const n = $derived(lists.length);

  /** The charts there are (studios are anime's, magazines manga's), and the one shown alone, if it is one of them. */
  const charts = $derived(chartsFor(view.kind));
  const focus = $derived<ChartId | ''>(view.focus && charts.includes(view.focus) ? view.focus : '');

  // How widely shared
  const spread = $derived(overlap(rows, accounts, view));
  const least = $derived(view.min === 0 ? n : Math.min(view.min, n));
  const spreadBars = $derived(
    Array.from({ length: n }, (_, i) => n - i).map((k): Bar => {
      const orMore = spread.slice(k).reduce((a, b) => a + b, 0);
      return {
        value: String(k),
        label: k === n && n > 1 ? `All ${n} lists` : `${k} list${k === 1 ? '' : 's'}`,
        count: spread[k] ?? 0,
        tip: {
          title: k === n && n > 1 ? `On all ${n} lists` : `On exactly ${k} list${k === 1 ? '' : 's'}`,
          lines: [`${spread[k] ?? 0} title${spread[k] === 1 ? '' : 's'}${k < n ? `; ${orMore} on ${k} or more` : ''}.`],
          foot: `Click to show titles on at least ${k}.`,
        },
      };
    }),
  );
  const setLeast = (value: string) => (ui.view.min = Number(value) === n ? 0 : Number(value));

  // Who shares with whom
  const grid = $derived(pairs(rows, accounts, view));

  // How each scores: its scores among the titles shown, counted and fitted.
  const scored = $derived(scoredBy(rows, accounts, view));
  const fits = $derived(scored.map((mine) => fitScores(mine.map((s) => s.score))));
  /** Showing one account alone in that plot: the others are left out. */
  const showOnly = (key: string) => (ui.hidden = who.map((w) => w.key).filter((k) => k !== key));

  // On their own scales. An account's scale is taken from everything it has scored, whatever the filters: it is the
  // account's, not the titles'. The filters choose which titles the accounts are compared on.
  const everything = $derived(unfiltered(view));
  const scales = $derived(scoredBy(rows, accounts, everything).map((mine) => scaleOf(mine.map((s) => s.score))));
  const agreed = $derived(agreements(scored, scales));
  /** Picks two accounts, and shows the chart alone: their titles need the room. */
  function compare(a: string, b: string) {
    pickPair(a, b);
    if (ui.pair) ui.view.focus = 'scale';
  }

  // What the titles are
  const counts = $derived(Object.fromEntries(FACETS.map((f) => [f.id, facetCounts(rows, accounts, view, f)])) as Record<FacetId, FacetCount[]>);

  function bars(id: FacetId): Bar[] {
    return counts[id].map((c) => ({
      value: c.value,
      count: c.count,
      note: c.avg !== null ? `avg ${scoreText(c.avg, 1)}` : '',
      avg: c.avg,
      by: lists.map((l) => c.by[accountKey(l.account)]),
      tip: {
        title: c.value,
        lines: [`${c.count} title${c.count === 1 ? '' : 's'}${c.avg !== null ? `, averaging ${scoreText(c.avg, 2)}` : ''}.`],
        rows: lists.map((l) => ({ site: l.account.site, name: l.display, ...c.by[accountKey(l.account)] })),
        foot: 'Click to show only these; again to let it go.',
      },
    }));
  }

  function pickYears(values: string[], on: boolean) {
    const now = new Set(ui.view.pick.year ?? []);
    for (const v of values) on ? now.add(v) : now.delete(v);
    if (now.size) ui.view.pick.year = [...now].sort();
    else delete ui.view.pick.year;
  }

  const HINTS: Partial<Record<FacetId, string>> = {
    genre: 'Pick two and the titles must be both.',
    theme: 'Kitsu’s finer categories. Pick two and the titles must be both.',
    studio: 'Anime only.',
    magazine: 'Manga only: where it ran.',
    rating: 'As Kitsu rates them.',
  };
  const missing = $derived(filling ? 'Still reading details from Kitsu…' : 'None of the titles shown has one.');

  /** How many filters a chart has on: said beside its name. */
  function picks(id: ChartId): number {
    if (id === 'spread' || id === 'scores' || id === 'scale') return 0;
    if (id === 'pairs') return Object.keys(view.need).length;
    return view.pick[id]?.length ?? 0;
  }

  /** The row of the charts' names. In a window too narrow for it, it scrolls sideways. */
  let strip = $state<HTMLElement>();
  /** There are names out of sight on that side: the row fades out there, to say so. */
  let more = $state({ left: false, right: false });

  function measure() {
    if (!strip) return;
    more = { left: strip.scrollLeft > 2, right: strip.scrollLeft + strip.clientWidth < strip.scrollWidth - 2 };
  }
  $effect(() => {
    if (!strip) return;
    const watch = new ResizeObserver(measure);
    watch.observe(strip);
    return () => watch.disconnect();
  });
  // The name of the chart shown stays in sight.
  $effect(() => {
    void focus;
    void charts;
    strip?.querySelector('.on')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    measure();
  });

  /** A mouse's wheel moves the row sideways (it has no other way to), until the row's end. */
  function wheel(e: WheelEvent) {
    if (!strip || e.deltaX || e.ctrlKey) return;
    const before = strip.scrollLeft;
    strip.scrollLeft += e.deltaY;
    if (strip.scrollLeft !== before) e.preventDefault();
  }

  /** Esc goes back to all the charts; ← and → go to the chart before and after the one shown. */
  function key(e: KeyboardEvent) {
    if (!focus || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
    const at = e.target as HTMLElement | null;
    if (document.querySelector('dialog[open]')) return;
    if (e.key === 'Escape') {
      // (In a box with something typed, Esc clears that.)
      if (!(at instanceof HTMLInputElement && at.value)) focusChart('');
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      // (Where the arrows have a meaning of their own, they keep it.)
      if (at?.closest('input, select, textarea')) return;
      const next = charts[charts.indexOf(focus) + (e.key === 'ArrowRight' ? 1 : -1)];
      if (!next) return;
      ui.view.focus = next;
      e.preventDefault();
    }
  }
</script>

<svelte:window onkeydown={key} />

{#snippet chart(id: ChartId, focused: boolean)}
  {#if id === 'spread'}
    <section class="card lead" class:focused data-chart="spread" style:--hue={hue(id)}>
      <header class="card-head">
        <h3>How widely shared</h3>
        <div class="tools"><Expand title="How widely shared" {focused} expand={() => focusChart(id)} /></div>
      </header>
      <p class="big"
        ><strong data-test="shown">{shown}</strong> title{shown === 1 ? '' : 's'}
        {n > 1 ? (least === n ? `on all ${n} lists` : `on at least ${least} of the ${n} lists`) : 'on the list'}</p
      >
      <Bars
        title="On exactly"
        hint="Click a bar to ask for at least that many lists."
        bars={spreadBars}
        picked={spreadBars.filter((b) => Number(b.value) >= least).map((b) => b.value)}
        pick={setLeast}
        shown={focused ? 99 : 12}
        hue={hue(id)}
        ordered
      />
    </section>
  {:else if id === 'pairs'}
    <Matrix {lists} {grid} need={view.need} pick={needOnly} hue={hue(id)} {focused} expand={() => focusChart(id)} clear={() => (ui.view.need = {})} />
  {:else if id === 'scores'}
    <Distribution
      {lists}
      {fits}
      hidden={ui.hidden}
      toggle={toggleHidden}
      only={showOnly}
      showAll={() => (ui.hidden = [])}
      draw={ui.draw}
      toggleDraw={toggleDrawn}
      hue={hue(id)}
      {focused}
      expand={() => focusChart(id)}
    />
  {:else if id === 'scale'}
    <Scale
      {lists}
      {scales}
      grid={agreed}
      pair={ui.pair}
      pick={compare}
      open={showInTable}
      lang={view.lang}
      hue={hue(id)}
      {focused}
      expand={() => focusChart(id)}
    />
  {:else if id === 'year'}
    <Columns
      title="Year started"
      chart={id}
      hint="Click a year; Shift-click another for every year between."
      bars={bars(id)}
      picked={view.pick.year ?? []}
      pick={pickYears}
      hue={hue(id)}
      {focused}
      expand={() => focusChart(id)}
      clear={() => delete ui.view.pick[id]}
    />
  {:else}
    <Bars
      title={facet(id).label}
      chart={id}
      hint={HINTS[id]}
      bars={bars(id)}
      picked={view.pick[id] ?? []}
      pick={(value) => togglePick(id, value)}
      empty={missing}
      hue={hue(id)}
      {focused}
      expand={() => focusChart(id)}
      clear={() => delete ui.view.pick[id]}
      {who}
    />
  {/if}
{/snippet}

<div class="overview" class:focused={!!focus} class:stacked={!!focus && view.side && !beside} data-test="overview" data-focus={focus} bind:clientWidth={width}>
  <nav class="strip" class:left={more.left} class:right={more.right} aria-label="Charts">
    <div class="names" bind:this={strip} onscroll={measure} onwheel={wheel}>
      <button class="all" class:on={!focus} aria-pressed={!focus} onclick={() => focusChart('')} title="Every chart, side by side" data-test="all-charts"
        >All charts</button
      >
      {#each charts as id (id)}
        <button
          class:on={focus === id}
          aria-pressed={focus === id}
          style:--hue={hue(id)}
          onclick={() => (ui.view.focus = id)}
          title="Show {CHART_NAMES[id]} alone, as large as the window (then ← and → go from chart to chart)"
          data-focus={id}
          ><i></i>{CHART_NAMES[id]}{#if picks(id)}<span class="n" title="Filters on">{picks(id)}</span>{/if}</button
        >
      {/each}
    </div>
    {#if focus}
      <button
        class="titles"
        class:on={view.side}
        aria-pressed={view.side}
        onclick={() => (ui.view.side = !ui.view.side)}
        title={view.side ? 'Hide the titles: the chart has the whole window' : 'List the titles shown, beside the chart'}
        data-test="side-toggle">Titles <span class="n">{shown}</span></button
      >
    {/if}
  </nav>

  {#if focus}
    <div class="solo">
      {@render chart(focus, true)}
      {#if view.side}<Side {lines} {lists} hide={() => (ui.view.side = false)} />{/if}
    </div>
  {:else}
    <div class="grid">
      {#each charts as id (id)}{@render chart(id, false)}{/each}
    </div>
  {/if}
</div>

<style>
  .overview {
    min-height: 100%;
    display: flex;
    flex-direction: column;
  }
  /* One chart alone is exactly as tall as the window leaves: what's too long for that scrolls inside the chart. */
  .overview.focused {
    height: 100%;
  }
  /* (But with the titles under the chart, in a narrow window, the two are as long as they are, and the page scrolls.) */
  .overview.stacked {
    height: auto;
  }

  /* The charts' names: from one to another, and back to all of them. */
  .strip {
    position: sticky;
    top: 0;
    left: 0;
    z-index: 4;
    flex: none;
    display: flex;
    align-items: center;
    background: var(--bg);
    border-bottom: 1px solid var(--line);
    --fade-left: 0px;
    --fade-right: 0px;
  }
  /* Whether the titles are listed with the chart: at the row's end, whatever of the names is in sight. */
  .strip .titles {
    margin: 0 12px 0 6px;
    border-radius: 6px;
    --hue: var(--accent);
  }
  .strip .titles .n {
    background: var(--raised);
    color: var(--text);
    font-weight: 400;
  }
  .strip .titles.on .n {
    background: var(--accent);
    color: #0b1020;
    font-weight: 700;
  }
  .strip.left {
    --fade-left: 36px;
  }
  .strip.right {
    --fade-right: 36px;
  }
  .names {
    flex: 1;
    min-width: 0;
    display: flex;
    gap: 5px;
    padding: 8px 12px;
    overflow-x: auto;
    scrollbar-width: none;
    mask-image: linear-gradient(to right, transparent, #000 var(--fade-left), #000 calc(100% - var(--fade-right)), transparent);
  }
  .strip button {
    flex: none;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 3px 11px;
    border-radius: 14px;
    font-size: 13px;
    color: var(--muted);
    background: none;
  }
  .strip button:hover {
    color: var(--text);
    border-color: var(--hue, var(--accent));
  }
  .strip button.on {
    color: var(--text);
    font-weight: 600;
    border-color: var(--hue, var(--accent));
    background: color-mix(in srgb, var(--hue, var(--accent)) 26%, transparent);
  }
  .strip i {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: var(--hue);
  }
  .strip .n {
    min-width: 17px;
    padding: 0 5px;
    border-radius: 9px;
    background: var(--hue);
    color: #0b1020;
    font-size: 11px;
    font-weight: 700;
    line-height: 16px;
    text-align: center;
  }

  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(330px, 100%), 1fr));
    gap: 12px;
    padding: 12px;
    align-items: start;
    /* A chart too wide for the room left in a row goes to the next, and a later one fills the room. */
    grid-auto-flow: dense;
  }
  .grid :global(.wide) {
    grid-column: 1 / -1;
  }
  /* The grid of accounts, once there are too many for one column's width. */
  @media (min-width: 760px) {
    .grid :global(.wide2) {
      grid-column: span 2;
    }
  }

  /* One chart alone, and beside it (with the room) the titles it is counting. */
  .solo {
    flex: 1;
    min-height: 0;
    display: flex;
    gap: 12px;
    padding: 12px;
  }
  .solo > :global(.card:not(.side)) {
    flex: 1 1 0;
    min-width: 0;
    /* In a window too short for it, the whole chart scrolls rather than being squeezed flat. */
    min-height: 300px;
    padding: 14px 18px;
    gap: 10px;
  }
  .solo > :global(.card:not(.side) > .card-head h3) {
    font-size: 17px;
  }
  .solo > :global(.side) {
    flex: 0 0 clamp(300px, 30%, 400px);
  }
  /* Under it, in a narrow window: the chart keeps a height it can be read at, and the titles follow, as many as there are. */
  .stacked .solo {
    flex: none;
    flex-direction: column;
  }
  .stacked .solo > :global(.card:not(.side)) {
    flex: none;
    height: clamp(320px, 64vh, 600px);
  }
  .stacked .solo > :global(.side) {
    flex: none;
  }
  .stacked .solo > :global(.side .rows) {
    overflow: visible;
  }

  .big {
    margin: 0;
    font-size: 15px;
    color: var(--muted);
  }
  .big strong {
    font-size: 28px;
    color: var(--text);
    margin-right: 4px;
  }
  .lead.focused .big strong {
    font-size: 40px;
  }
  /* The bars inside the first card are part of it, not a card of their own. */
  .lead :global(.card) {
    border: none;
    padding: 0;
    background: none;
  }
  .lead :global(.card h3) {
    font-size: 12px;
    color: var(--muted);
    font-weight: 400;
  }
  .lead :global(.card h3::before) {
    display: none;
  }
  .lead.focused :global(.card) {
    max-width: 900px;
  }
  .lead.focused :global(.card .bar) {
    padding: 7px 10px;
    font-size: 15px;
  }
</style>
