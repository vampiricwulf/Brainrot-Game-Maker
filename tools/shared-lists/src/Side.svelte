<script lang="ts">
  // Beside a chart shown alone: the titles the filters leave, so a click on a bar shows at once which titles those
  // are. A row opens to each account's score and status; the table (the Titles tab) has the rest.
  import { scoreColor } from './lib/charts';
  import { showInTable, ui } from './lib/ui.svelte';
  import { accountKey, SITE_SHORT, statusLabel, type AccountData, type Status } from './lib/types';
  import { scoreText, shownTitle, type Line } from './lib/view';

  let { lines, lists, hide }: { lines: Line[]; lists: AccountData[]; hide: () => void } = $props();

  /** Rows drawn at first, and added by "Show more". */
  const PAGE = 100;
  let limit = $state(PAGE);
  /** The row that is open. */
  let open = $state('');

  const view = $derived(ui.view);
  const counted = $derived(new Set<Status>(view.counted));

  // Back to the first rows when what's shown changes.
  let before: Line[] | null = null;
  $effect.pre(() => {
    if (lines !== before) limit = PAGE;
    before = lines;
  });

  /** The orders offered here: the table's own columns, by the names they'd be asked for. */
  const ORDERS: { by: string; dir: 1 | -1; label: string }[] = [
    { by: 'have', dir: -1, label: 'On the most lists' },
    { by: 'avg', dir: -1, label: 'Best average' },
    { by: 'avg', dir: 1, label: 'Worst average' },
    { by: 'spread', dir: -1, label: 'Most disagreed on' },
    { by: 'year', dir: -1, label: 'Newest' },
    { by: 'year', dir: 1, label: 'Oldest' },
    { by: 'title', dir: 1, label: 'A–Z' },
  ];
  /** Which of them the view is in (-1: another, set in the table). */
  const order = $derived(ORDERS.findIndex((o) => o.by === view.sortBy && o.dir === view.sortDir));

  function setOrder(at: number) {
    const o = ORDERS[at];
    if (!o) return;
    ui.view.sortBy = o.by;
    ui.view.sortDir = o.dir;
  }
</script>

<aside class="card side" aria-label="The titles shown" data-test="side">
  <header class="card-head">
    <h3>Titles<span class="total" data-test="side-count">{lines.length}</span></h3>
    <div class="tools">
      <select
        value={order}
        onchange={(e) => setOrder(Number(e.currentTarget.value))}
        aria-label="Order of the titles"
        title="The order of the titles, here and in the table"
        data-test="side-order"
      >
        {#if order < 0}<option value={-1}>As in the table</option>{/if}
        {#each ORDERS as o, i (o.label)}<option value={i}>{o.label}</option>{/each}
      </select>
      <button class="hide" onclick={hide} aria-label="Hide the titles" title="Hide the titles: the chart has the whole window">✕</button>
    </div>
  </header>
  {#if !lines.length}
    <p class="none" data-test="side-none">No title passes these filters.</p>
  {:else}
    <ol class="rows">
      {#each lines.slice(0, limit) as { row, have, avg, spread } (row.key)}
        {@const name = shownTitle(row, view.lang)}
        <li class:open={open === row.key} data-key={row.key}>
          <button class="row" onclick={() => (open = open === row.key ? '' : row.key)} aria-expanded={open === row.key} data-test="side-row">
            <span class="name">{name}</span>
            <span class="avg" style:color={scoreColor(avg)} title="The mean of the accounts’ scores">{scoreText(avg, 2) || '–'}</span>
            <span class="meta"
              ><span class="kind {row.kind}">{row.kind === 'anime' ? 'Anime' : 'Manga'}</span>
              {[row.format && row.format !== 'Manga' ? row.format : '', row.year ?? ''].filter(Boolean).join(' · ')}</span
            >
            <span class="have" title="How many of the accounts have it">{have} of {lists.length}</span>
          </button>
          {#if open === row.key}
            <div class="about" data-test="side-about">
              <ul>
                {#each lists as l (accountKey(l.account))}
                  {@const e = row.cells[accountKey(l.account)]}
                  <li class:absent={!e || !counted.has(e.status)}>
                    <span class="site {l.account.site}">{SITE_SHORT[l.account.site]}</span>
                    <span class="who">{l.display}</span>
                    {#if e}
                      <b style:color={scoreColor(e.score)}>{scoreText(e.score) || '–'}</b>
                      <span class="st st-{e.status}">{statusLabel(e.status, e.kind)}</span>
                    {:else}
                      <b></b><span class="st">not on the list</span>
                    {/if}
                  </li>
                {/each}
              </ul>
              <p>
                {#if spread !== null}<span>Scores {scoreText(spread)} apart.</span>{/if}
                <button class="link" onclick={() => showInTable(row.key)} data-test="side-table">Its row in the table →</button>
              </p>
            </div>
          {/if}
        </li>
      {/each}
    </ol>
    {#if lines.length > limit}
      <p class="more">
        The first {limit} of {lines.length}.
        <button onclick={() => (limit += PAGE * 2)}>Show more</button>
      </p>
    {/if}
  {/if}
</aside>

<style>
  .side {
    min-width: 0;
    min-height: 0;
    padding-bottom: 6px;
  }
  .total {
    margin-left: 8px;
    color: var(--muted);
    font-weight: 400;
    font-variant-numeric: tabular-nums;
  }
  select {
    min-width: 0;
    padding: 2px 6px;
    font-size: 12px;
  }
  .hide {
    flex: none;
    padding: 2px 7px;
    color: var(--muted);
    background: none;
    border-color: transparent;
  }
  .rows {
    list-style: none;
    margin: 0 -8px;
    padding: 0;
    flex: 1;
    min-height: 0;
    overflow: auto;
  }
  .row {
    width: 100%;
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 1px 10px;
    align-items: baseline;
    padding: 5px 8px;
    text-align: left;
    background: none;
    border-color: transparent;
    border-radius: 6px;
  }
  .row:hover,
  li.open > .row {
    background: var(--raised);
  }
  .name {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-weight: 500;
  }
  li.open .name {
    white-space: normal;
  }
  .avg {
    font-weight: 700;
    font-variant-numeric: tabular-nums;
  }
  .meta,
  .have {
    color: var(--muted);
    font-size: 12px;
  }
  .have {
    text-align: right;
    font-variant-numeric: tabular-nums;
  }
  .kind {
    font-size: 10px;
    font-weight: 700;
    padding: 0 5px;
    border-radius: 4px;
    color: #0b1020;
  }
  .kind.anime {
    background: #7fb2ff;
  }
  .kind.manga {
    background: #c9a2ff;
  }
  .about {
    margin: 0 8px 6px;
    padding: 6px 10px 8px;
    background: var(--bg);
    border-radius: 6px;
    font-size: 13px;
  }
  .about ul {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto auto;
    gap: 2px 8px;
    align-items: baseline;
  }
  .about li {
    display: contents;
  }
  .about li.absent > * {
    opacity: 0.45;
  }
  .who {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .about b {
    text-align: right;
    font-variant-numeric: tabular-nums;
  }
  .st {
    font-size: 12px;
  }
  .about p {
    margin: 6px 0 0;
    display: flex;
    justify-content: space-between;
    gap: 8px;
    color: var(--muted);
    font-size: 12px;
  }
  .link {
    margin-left: auto;
    padding: 0;
    background: none;
    border: none;
    color: var(--accent);
    text-decoration: underline;
    font-size: 12px;
  }
  .more {
    margin: 4px 0;
    text-align: center;
    color: var(--muted);
    font-size: 12px;
  }
  .more button {
    padding: 1px 9px;
    font-size: 12px;
  }
</style>
