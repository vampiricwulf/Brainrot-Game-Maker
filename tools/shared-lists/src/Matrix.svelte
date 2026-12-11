<script lang="ts">
  // Who shares with whom: each two accounts' titles in common, as a grid. A square is a button: it shows what those two
  // both have; an account's own square, what it has. Alone (focused) the squares grow with the window, and each also
  // says how much of the row's account's list the shared titles are.
  import Expand from './Expand.svelte';
  import { alikeColor } from './lib/charts';
  import { tip, type Tip } from './lib/tip.svelte';
  import type { Pair } from './lib/view';
  import { scoreText } from './lib/view';
  import { accountKey, SITE_SHORT, type AccountData } from './lib/types';

  let {
    lists,
    grid,
    need,
    pick,
    hue = 'var(--accent)',
    focused = false,
    expand,
    clear,
  }: {
    lists: AccountData[];
    grid: Pair[][];
    need: Record<string, 'yes' | 'no'>;
    pick: (keys: string[]) => void;
    hue?: string;
    focused?: boolean;
    expand?: () => void;
    clear?: () => void;
  } = $props();

  /** The square under the pointer (or with the keys): its two accounts' names are lit, so a square deep in the grid is easy to read off. */
  let at = $state<[number, number] | null>(null);
  const asked = $derived(Object.keys(need).length);

  const keys = $derived(lists.map((l) => accountKey(l.account)));
  /** The most any two share: the squares' shading is against it. */
  const most = $derived(Math.max(1, ...grid.flatMap((row, i) => row.filter((_, j) => j !== i).map((p) => p.shared))));
  const wanted = $derived(Object.keys(need).filter((k) => need[k] === 'yes'));
  const lit = (i: number, j: number) =>
    wanted.length === (i === j ? 1 : 2) && Object.keys(need).length === wanted.length && wanted.includes(keys[i]) && wanted.includes(keys[j]);

  const percent = (part: number, whole: number) => (whole ? `${Math.round((part / whole) * 100)}%` : '0%');

  /** What a square says when pointed at. */
  function about(i: number, j: number): Tip {
    const p = grid[i][j];
    const [a, b] = [lists[i].display, lists[j].display];
    if (i === j) {
      return {
        title: a,
        lines: [`${p.shared} titles here${p.mean !== null ? `, mean score ${scoreText(p.mean, 2)}` : ''}.`],
        foot: `Click for what ${a} has.`,
      };
    }
    const lines = [`${p.shared} titles shared: ${percent(p.shared, grid[i][i].shared)} of ${a}’s, ${percent(p.shared, grid[j][j].shared)} of ${b}’s.`];
    if (p.scored) lines.push(`Both scored ${p.scored} of them, ${scoreText(p.gap, 2)} apart on average.`);
    if (p.alike !== null) lines.push(`${Math.round(p.alike * 100)}% alike in taste.`);
    return { title: `${a} and ${b}`, lines, foot: 'Click for what they both have.' };
  }
</script>

<section class="card" class:wide2={lists.length > 4} class:focused data-chart="pairs" style:--hue={hue}>
  <header class="card-head">
    <h3>Who shares with whom</h3>
    <div class="tools">
      {#if clear && asked}
        <button class="clear" onclick={clear} title="Take the accounts picked off" data-test="clear-chart">Clear {asked}</button>
      {/if}
      {#if expand}<Expand title="Who shares with whom" {focused} {expand} />{/if}
    </div>
  </header>
  <p class="hint"
    >Titles each two accounts both have. Under it, how alike they score them (100% the same taste, 0% unrelated, below 0 opposite){focused
      ? ', and how much of the list of the account at the row’s start those titles are'
      : ''}.</p
  >
  {#if lists.length < 2}
    <p class="none">Add a second account to compare.</p>
  {:else}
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
            {#if p}
              <button
                class="cell"
                class:own={i === j}
                class:on={lit(i, j)}
                aria-pressed={lit(i, j)}
                style:--heat={i === j ? 0 : p.shared / most}
                use:tip={about(i, j)}
                onclick={() => pick(i === j ? [keys[i]] : [keys[i], keys[j]])}
                onpointerenter={() => (at = [i, j])}
                onpointerleave={() => (at = null)}
                onfocus={() => (at = [i, j])}
                onblur={() => (at = null)}
                data-pair="{keys[i]}|{keys[j]}"
              >
                <b>{p.shared}</b>
                {#if i !== j && p.alike !== null}<small style:color={alikeColor(p.alike)}>{Math.round(p.alike * 100)}%{focused ? ' alike' : ''}</small>{/if}
                {#if focused}
                  {#if i !== j}<small class="of">{percent(p.shared, grid[i][i].shared)} of list</small>
                  {:else if p.mean !== null}<small class="of">mean {scoreText(p.mean, 2)}</small>{/if}
                {/if}
              </button>
            {/if}
          {/each}
        {/each}
      </div>
    </div>
  {/if}
</section>

<style>
  .scroll {
    overflow: auto;
  }
  .grid {
    display: grid;
    grid-template-columns: minmax(90px, max-content) repeat(var(--n), minmax(54px, 1fr));
    gap: 3px;
    align-items: stretch;
  }
  /* Alone: the squares take the window's width and height, up to a size that still reads as a grid. */
  .focused .scroll {
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
  }
  .focused .grid {
    flex: 1 1 auto;
    width: 100%;
    max-width: calc(var(--n) * 170px + 220px);
    max-height: calc(var(--n) * 120px + 30px);
    grid-template-columns: minmax(90px, max-content) repeat(var(--n), minmax(78px, 1fr));
    grid-template-rows: auto repeat(var(--n), minmax(58px, 1fr));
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
  /* (The colour only: a heavier name would be wider, and move the grid.) */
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
    border-color: transparent;
    background: color-mix(in srgb, var(--hue) calc(var(--heat) * 62%), var(--raised));
    line-height: 1.15;
    font-variant-numeric: tabular-nums;
  }
  .focused .cell {
    line-height: 1.25;
  }
  .focused .cell b {
    font-size: 19px;
  }
  .cell.own {
    background: none;
    border-color: var(--line);
    color: var(--muted);
  }
  .cell:hover,
  .cell.on {
    border-color: var(--text);
  }
  .cell.on {
    outline: 2px solid var(--hue);
  }
  small {
    font-size: 11px;
    font-weight: 600;
    /* A colour of its own, kept readable over the square's shading. */
    text-shadow: 0 0 3px rgb(0 0 0 / 0.7);
  }
  .focused small {
    font-size: 12px;
  }
  small.of {
    font-weight: 400;
    opacity: 0.8;
    text-shadow: none;
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
</style>
