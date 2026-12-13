<script lang="ts">
  // The accounts' scores, each measured on its own scale (lib/scale.ts): how far over or under its account's usual a
  // score is, in that account's spreads (a z-score). The grid says how far each two accounts agree on what both scored;
  // an account's own square is its scale. A square is a button: alone (focused), its two accounts' titles are laid out
  // under the grid, each where the one puts it against where the other does, and listed with both scores.
  import Expand from './Expand.svelte';
  import { alikeColor } from './lib/charts';
  import { BAND_NAME, bandOf, MIN_BOTH, MIN_SCALE, USUAL, type Agreement, type Both, type Scale } from './lib/scale';
  import { tip, type Tip } from './lib/tip.svelte';
  import { accountKey, SITE_SHORT, type AccountData } from './lib/types';
  import { scoreText, shownTitle, type ViewState } from './lib/view';

  let {
    lists,
    scales,
    grid,
    pair,
    pick,
    open,
    lang,
    hue = 'var(--accent)',
    focused = false,
    expand,
  }: {
    lists: AccountData[];
    /** Each account's scale, in the accounts' order. */
    scales: Scale[];
    /** Each two accounts' agreement, `[i][j]` (an account with itself: null). */
    grid: (Agreement | null)[][];
    /** The two accounts (their keys) whose titles are laid out; null: none. */
    pair: [string, string] | null;
    pick: (a: string, b: string) => void;
    /** Goes to a title's row in the table. */
    open: (key: string) => void;
    lang: ViewState['lang'];
    hue?: string;
    focused?: boolean;
    expand?: () => void;
  } = $props();

  /** Rows listed at first, and added by "Show more". */
  const PAGE = 60;
  /** How many spreads either way the plot of two accounts runs: what lies further out is drawn at its edge. */
  const REACH = 3;
  type Order = 'apart' | 'near' | 'name';
  const ORDERS: [Order, string, string][] = [
    ['apart', 'Furthest apart', 'The titles the two disagree on most, first'],
    ['near', 'Closest', 'The titles the two agree on most, first'],
    ['name', 'A–Z', 'By name'],
  ];

  let order = $state<Order>('apart');
  let limit = $state(PAGE);
  /** The square under the pointer (or with the keys): its two accounts' names are lit. */
  let at = $state<[number, number] | null>(null);

  const keys = $derived(lists.map((l) => accountKey(l.account)));
  /** The two accounts picked, by their places (null: none, or one of them is gone). */
  const picked = $derived.by((): [number, number] | null => {
    if (!pair) return null;
    const [i, j] = [keys.indexOf(pair[0]), keys.indexOf(pair[1])];
    return i < 0 || j < 0 || i === j ? null : [Math.min(i, j), Math.max(i, j)];
  });
  const lit = (i: number, j: number) => !!picked && ((picked[0] === i && picked[1] === j) || (picked[0] === j && picked[1] === i));
  const chosen = $derived(picked ? (grid[picked[0]]?.[picked[1]] ?? null) : null);

  const byName = new Intl.Collator('en', { sensitivity: 'base', numeric: true });
  const gap = (t: Both) => Math.abs(t.za - t.zb);
  const titles = $derived.by(() => {
    const all = [...(chosen?.both ?? [])];
    if (order === 'name') return all.sort((a, b) => byName.compare(shownTitle(a.row, lang), shownTitle(b.row, lang)));
    return all.sort((a, b) => (order === 'apart' ? gap(b) - gap(a) : gap(a) - gap(b)) || byName.compare(shownTitle(a.row, lang), shownTitle(b.row, lang)));
  });
  /** The two picked, in a line: how many titles, how far they agree. */
  const summary = $derived(
    chosen
      ? [
          `${chosen.both.length} both scored`,
          chosen.alike !== null ? `${Math.round(chosen.alike * 100)}% agreement` : `too few for a figure (it takes ${MIN_BOTH})`,
          chosen.gap !== null ? `${chosen.gap.toFixed(2)} of a spread apart on average` : '',
        ]
          .filter(Boolean)
          .join(' · ')
      : '',
  );
  /** How many titles the two put 0, 1 and 2 bands apart. */
  const tally = $derived([0, 1, 2].map((n) => (chosen?.both ?? []).filter((t) => t.apart === n).length));

  // Back to the first rows when other titles are listed.
  let before: Agreement | null = null;
  $effect.pre(() => {
    if (chosen !== before) limit = PAGE;
    before = chosen;
  });
  // Two accounts' titles come into sight when they are picked: under a grid of many accounts they are out of it.
  let detail = $state<HTMLElement>();
  $effect(() => {
    void pair;
    detail?.scrollIntoView({ block: 'nearest' });
  });

  /** The titles as dots: one for each pair of scores given, as large as the titles it stands for are many. */
  const dots = $derived.by(() => {
    const found = new Map<string, { t: Both; names: string[] }>();
    for (const t of chosen?.both ?? []) {
      const key = `${t.a}|${t.b}`;
      let dot = found.get(key);
      if (!dot) found.set(key, (dot = { t, names: [] }));
      dot.names.push(shownTitle(t.row, lang));
    }
    // The largest first, so a small one beside it is drawn over it and stays in reach.
    return [...found.values()].sort((a, b) => b.names.length - a.names.length);
  });

  const signed = (z: number) => `${z < 0 ? '−' : '+'}${Math.abs(z).toFixed(1)}`;
  const percent = (share: number) => `${Math.round(share * 100)}%`;
  const place = (z: number) => `${((Math.min(REACH, Math.max(-REACH, z)) + REACH) / (2 * REACH)) * 100}%`;
  const VERDICT = ['same way', 'near', 'opposite'];
  const MARK = { [-1]: '▼', 0: '●', 1: '▲' };

  /** Why an account's scores can't be put on a scale. */
  function lacks(name: string, s: Scale): string {
    if (s.why === 'none') return `${name} has scored nothing.`;
    if (s.why === 'few') return `${name} has only ${s.n} score${s.n === 1 ? '' : 's'}: too few to take a scale from (it takes ${MIN_SCALE}).`;
    return `${name} scores everything ${scoreText(s.mean)}: there is no spread to measure by.`;
  }

  /** What a square says when pointed at. */
  function about(i: number, j: number): Tip {
    const [a, b] = [lists[i].display, lists[j].display];
    if (i === j) {
      const s = scales[i];
      if (s.why) return { title: a, lines: [lacks(a, s)] };
      return {
        title: `${a}’s scale`,
        lines: [
          `Its usual score is ${scoreText(s.mean, 2)}: the mean of the ${s.n} it has given.`,
          `Its spread is ${scoreText(s.sd, 2)}: their standard deviation.`,
          `So ${scoreText(s.mean - USUAL * s.sd, 1)} to ${scoreText(s.mean + USUAL * s.sd, 1)} is its usual, and ${scoreText(s.mean + s.sd, 1)} is +1.`,
        ],
      };
    }
    const without = [i, j].filter((n) => scales[n].why);
    if (without.length) return { title: `${a} and ${b}`, lines: without.map((n) => lacks(lists[n].display, scales[n])) };
    const p = grid[i][j];
    const n = p?.both.length ?? 0;
    const lines = [`${n} title${n === 1 ? '' : 's'} both scored, among those shown.`];
    if (p && p.alike !== null) {
      lines.push(`${percent(p.alike)} agreement: 100% when each title is as far over or under the one’s usual as the other’s, 0% when unrelated.`);
    } else if (n < MIN_BOTH) {
      lines.push(`Too few for a figure (it takes ${MIN_BOTH}).`);
    }
    if (p && p.same !== null && p.gap !== null) {
      lines.push(`They put ${percent(p.same)} of them the same way (under, at or over their own usual), ${p.gap.toFixed(2)} of a spread apart on average.`);
    }
    return { title: `${a} and ${b}`, lines, foot: n ? 'Click for the titles, each on both scales.' : undefined };
  }

  /** What a dot says when pointed at. */
  function dotTip(dot: { t: Both; names: string[] }, a: string, b: string): Tip {
    const { t, names } = dot;
    return {
      title: `${a} ${scoreText(t.a)} · ${b} ${scoreText(t.b)}`,
      lines: [
        `${a}: ${BAND_NAME[bandOf(t.za)]} (${signed(t.za)}).`,
        `${b}: ${BAND_NAME[bandOf(t.zb)]} (${signed(t.zb)}).`,
        `${names.length} title${names.length === 1 ? '' : 's'}: ${names.slice(0, 4).join(', ')}${names.length > 4 ? '…' : ''}`,
      ],
    };
  }
</script>

{#snippet onScale(score: number, z: number)}
  {@const band = bandOf(z)}
  <span class="z b{band + 1}" title="{scoreText(score)}: {BAND_NAME[band]} ({signed(z)} of its spreads)"
    ><i aria-hidden="true">{MARK[band]}</i><b>{scoreText(score)}</b><small>{signed(z)}</small></span
  >
{/snippet}

<section class="card" class:wide2={lists.length > 4} class:focused data-chart="scale" style:--hue={hue}>
  <header class="card-head">
    <h3>On their own scales</h3>
    <div class="tools">
      {#if picked}
        <button class="clear" onclick={() => pick(keys[picked[0]], keys[picked[1]])} title="Let the two accounts go" data-test="clear-chart">Clear 1</button>
      {/if}
      {#if expand}<Expand title="On their own scales" {focused} {expand} />{/if}
    </div>
  </header>
  <p class="hint"
    >Each score measured from its own account’s usual (its mean), in that account’s spreads (its standard deviation): a 7 from one can be the 9 of another. A
    square is how far two accounts agree on what both scored: 100% the same, 0% unrelated, below 0 opposite. Click one for the titles.</p
  >
  {#if lists.length < 2}
    <p class="none">Add a second account to compare.</p>
  {:else}
    <div class="body">
      <div class="scroll">
        <div class="grid" style:--n={lists.length}>
          <span></span>
          {#each lists as l, j (accountKey(l.account))}
            <span class="head top" class:lit={at?.[1] === j} title="{l.display} ({SITE_SHORT[l.account.site]})">{l.display}</span>
          {/each}
          {#each lists as l, i (accountKey(l.account))}
            <span class="head" class:lit={at?.[0] === i} title="{l.display} ({SITE_SHORT[l.account.site]})"
              ><span class="site {l.account.site}">{SITE_SHORT[l.account.site]}</span> {l.display}</span
            >
            {#each lists as m, j (accountKey(m.account))}
              {@const p = grid[i]?.[j]}
              {@const s = scales[i]}
              {#if i === j}
                <span class="cell own" use:tip={about(i, i)} data-scale={keys[i]}>
                  {#if s && !s.why}<b>{scoreText(s.mean, 2)}</b><small class="of">± {scoreText(s.sd, 2)}</small>{:else}<b>–</b><small class="of">no scale</small
                    >{/if}
                </span>
              {:else}
                <button
                  class="cell"
                  class:on={lit(i, j)}
                  aria-pressed={lit(i, j)}
                  disabled={!p?.both.length}
                  style:--heat={Math.max(0, p?.alike ?? 0)}
                  use:tip={about(i, j)}
                  onclick={() => pick(keys[i], keys[j])}
                  onpointerenter={() => (at = [i, j])}
                  onpointerleave={() => (at = null)}
                  onfocus={() => (at = [i, j])}
                  onblur={() => (at = null)}
                  data-pair="{keys[i]}|{keys[j]}"
                >
                  {#if p && p.alike !== null}<b style:color={alikeColor(p.alike)}>{percent(p.alike)}</b>{:else}<b class="no">–</b>{/if}
                  <small class="of">{p?.both.length ?? 0} title{p?.both.length === 1 ? '' : 's'}</small>
                  {#if focused && p && p.same !== null}<small class="of">{percent(p.same)} the same way</small>{/if}
                </button>
              {/if}
            {/each}
          {/each}
        </div>
      </div>

      {#if focused && picked && chosen}
        {@const [a, b] = [lists[picked[0]].display, lists[picked[1]].display]}
        <div class="pair" bind:this={detail} data-test="pair">
          <h4>{a} and {b}<span class="total">{summary}</span></h4>
          <p class="tally" data-test="tally">
            <span class="v0">{tally[0]} the same way</span>
            <span class="v1">{tally[1]} near (one at its usual, the other not)</span>
            <span class="v2">{tally[2]} opposite (over for one, under for the other)</span>
          </p>
          <div class="detail">
            <div class="field-box">
              <div class="field" style:--usual={USUAL / (2 * REACH)} data-test="field">
                <i class="band x"></i><i class="band y"></i><i class="line"></i>
                {#each dots as dot (`${dot.t.a}|${dot.t.b}`)}
                  <i
                    class="dot v{dot.t.apart}"
                    style:left={place(dot.t.za)}
                    style:bottom={place(dot.t.zb)}
                    style:--size="{Math.min(30, 5 + 4 * Math.sqrt(dot.names.length))}px"
                    use:tip={dotTip(dot, a, b)}
                  ></i>
                {/each}
                <span class="axis x">← under · {a} · over →</span>
                <span class="axis y">← under · {b} · over →</span>
              </div>
              <p class="hint"
                >A dot is the titles given one pair of scores: across, where {a} puts them by its usual; up, where {b} does. Along the line the two agree; the shaded
                bands are each one’s usual.</p
              >
            </div>
            <div class="titles">
              <div class="seg small" role="group" aria-label="Order of the titles">
                {#each ORDERS as [value, label, title] (value)}
                  <button class:on={order === value} aria-pressed={order === value} onclick={() => (order = value)} {title} data-order={value}>{label}</button>
                {/each}
              </div>
              <ol class="rows">
                <li class="names" aria-hidden="true"><span></span><span>{a}</span><span>{b}</span><span></span></li>
                {#each titles.slice(0, limit) as t (t.row.key)}
                  <li data-key={t.row.key}>
                    <button class="title" onclick={() => open(t.row.key)} title="Its row in the table">{shownTitle(t.row, lang)}</button>
                    {@render onScale(t.a, t.za)}
                    {@render onScale(t.b, t.zb)}
                    <span class="verdict v{t.apart}">{VERDICT[t.apart]}</span>
                  </li>
                {/each}
              </ol>
              {#if titles.length > limit}
                <p class="more">
                  The first {limit} of {titles.length}.
                  <button onclick={() => (limit += PAGE * 2)}>Show more</button>
                </p>
              {/if}
            </div>
          </div>
        </div>
      {:else if focused}
        <p class="hint">Click two accounts’ square to see what both scored, each title where the one puts it and where the other does.</p>
      {/if}
    </div>
  {/if}
</section>

<style>
  .body {
    display: flex;
    flex-direction: column;
    gap: 12px;
    min-width: 0;
  }
  /* Alone, the card is as tall as the window lets it be, and what is under its heading scrolls inside it. */
  .focused .body {
    flex: 1;
    min-height: 0;
    overflow: auto;
  }
  .scroll {
    overflow-x: auto;
    flex: none;
  }
  .grid {
    display: grid;
    grid-template-columns: minmax(90px, max-content) repeat(var(--n), minmax(64px, 1fr));
    gap: 3px;
    align-items: stretch;
  }
  .focused .grid {
    max-width: calc(var(--n) * 170px + 220px);
    grid-template-columns: minmax(90px, max-content) repeat(var(--n), minmax(96px, 1fr));
    gap: 4px;
  }
  .head {
    font-size: 12px;
    color: var(--muted);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    align-self: center;
    max-width: 150px;
  }
  .head.top {
    text-align: center;
    max-width: none;
    padding: 0 2px 2px;
  }
  .focused .head {
    font-size: 13px;
    max-width: 240px;
    color: var(--text);
  }
  .focused .head.top {
    max-width: none;
  }
  .head.lit {
    color: var(--hue);
  }
  .cell {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 5px 2px;
    min-height: 44px;
    border-radius: 5px;
    border: 1px solid transparent;
    background: color-mix(in srgb, var(--hue) calc(var(--heat) * 40%), var(--raised));
    line-height: 1.15;
    font-variant-numeric: tabular-nums;
  }
  .focused .cell {
    min-height: 58px;
    line-height: 1.25;
  }
  .focused .cell b {
    font-size: 17px;
  }
  .cell b {
    /* A colour of its own, kept readable over the square's shading. */
    text-shadow: 0 0 3px rgb(0 0 0 / 0.7);
  }
  .cell b.no {
    color: var(--muted);
    text-shadow: none;
  }
  .cell.own {
    background: none;
    border-color: var(--line);
    color: var(--muted);
  }
  .cell.own b {
    text-shadow: none;
  }
  button.cell:hover:not(:disabled),
  .cell.on {
    border-color: var(--text);
  }
  .cell.on {
    outline: 2px solid var(--hue);
  }
  small.of {
    font-size: 11px;
    opacity: 0.8;
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  /* Two accounts' titles. */
  .pair {
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding-top: 10px;
    border-top: 1px solid var(--line);
  }
  h4 {
    margin: 0;
    font-size: 15px;
  }
  .total {
    margin-left: 10px;
    color: var(--muted);
    font-size: 13px;
    font-weight: 400;
  }
  .tally {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 16px;
    margin: 0;
    font-size: 13px;
  }
  .v0 {
    color: var(--good);
  }
  .v1 {
    color: var(--warn);
  }
  .v2 {
    color: var(--bad);
  }
  .detail {
    display: flex;
    flex-wrap: wrap;
    gap: 16px 24px;
    align-items: flex-start;
  }
  .field-box {
    flex: 0 1 300px;
    min-width: min(240px, 100%);
    display: flex;
    flex-direction: column;
    gap: 22px;
    /* (Room for the name up its side.) */
    padding-left: 20px;
  }
  /* The plot of the two: across, where the first puts a title; up, where the second does. */
  .field {
    position: relative;
    aspect-ratio: 1;
    border: 1px solid var(--line);
    border-radius: 4px;
    background: var(--bg);
  }
  .field i {
    position: absolute;
  }
  /* Each one's usual: half a spread either side of its mean. */
  .band {
    background: color-mix(in srgb, var(--muted) 12%, transparent);
  }
  .band.x {
    inset: 0 calc((0.5 - var(--usual)) * 100%);
  }
  .band.y {
    inset: calc((0.5 - var(--usual)) * 100%) 0;
  }
  .line {
    inset: 0;
    /* (From the foot's left to the top's right: where both put a title the same.) */
    background: linear-gradient(to top left, transparent calc(50% - 0.6px), var(--muted) 50%, transparent calc(50% + 0.6px));
    opacity: 0.5;
  }
  .dot {
    width: var(--size);
    height: var(--size);
    margin: 0 0 calc(var(--size) / -2) calc(var(--size) / -2);
    border-radius: 50%;
    opacity: 0.8;
    border: 1px solid rgb(0 0 0 / 0.5);
  }
  .dot.v0 {
    background: var(--good);
  }
  .dot.v1 {
    background: var(--warn);
  }
  .dot.v2 {
    background: var(--bad);
  }
  .dot:hover {
    opacity: 1;
    border-color: var(--text);
    z-index: 1;
  }
  .axis {
    position: absolute;
    font-size: 11px;
    color: var(--muted);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .axis.x {
    top: calc(100% + 4px);
    left: 0;
    right: 0;
    text-align: center;
  }
  .axis.y {
    right: calc(100% + 4px);
    top: 0;
    bottom: 0;
    writing-mode: vertical-rl;
    transform: rotate(180deg);
    text-align: center;
  }
  .titles {
    flex: 1 1 380px;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 6px;
    align-items: flex-start;
  }
  .rows {
    list-style: none;
    margin: 0;
    padding: 0;
    width: 100%;
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto auto auto;
    gap: 1px 14px;
    align-items: baseline;
    font-size: 13px;
  }
  .rows li {
    display: contents;
  }
  .names span {
    font-size: 11px;
    color: var(--muted);
    max-width: 110px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .title {
    padding: 2px 0;
    background: none;
    border: none;
    border-radius: 0;
    text-align: left;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .title:hover {
    color: var(--accent);
    text-decoration: underline;
  }
  .z {
    display: inline-flex;
    align-items: baseline;
    gap: 5px;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
  .z i {
    font-style: normal;
    font-size: 9px;
  }
  .z b {
    min-width: 22px;
    text-align: right;
  }
  .z small {
    min-width: 28px;
    font-size: 12px;
    opacity: 0.85;
  }
  /* Under its account's usual, at it, over it. */
  .z.b0 {
    color: var(--bad);
  }
  .z.b1 {
    color: var(--muted);
  }
  .z.b2 {
    color: var(--good);
  }
  .verdict {
    font-size: 12px;
  }
  .more {
    margin: 4px 0;
    color: var(--muted);
    font-size: 12px;
  }
  .more button {
    padding: 1px 9px;
    font-size: 12px;
  }
</style>
