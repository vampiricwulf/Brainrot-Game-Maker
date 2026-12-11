<script lang="ts">
  // The one tip that shows (lib/tip.svelte.ts): under the mark it is about, or over it when there's no room under,
  // and never off the window's side.
  import { scoreColor } from './lib/charts';
  import { shown } from './lib/tip.svelte';
  import { SITE_SHORT } from './lib/types';
  import { scoreText } from './lib/view';

  let width = $state(0);
  let height = $state(0);
  let view = $state({ w: 0, h: 0 });

  const GAP = 8;
  const left = $derived(Math.max(GAP, Math.min(shown.x - width / 2, view.w - width - GAP)));
  const under = $derived(shown.bottom + GAP + height <= view.h || shown.top - GAP - height < 0);
  const top = $derived(under ? Math.min(shown.bottom + GAP, Math.max(GAP, view.h - height - GAP)) : shown.top - GAP - height);
  const scored = $derived(shown.tip?.rows?.some((row) => row.mean !== null) ?? false);

  $effect(() => {
    void shown.tip;
    view = { w: document.documentElement.clientWidth, h: document.documentElement.clientHeight };
  });
</script>

{#if shown.tip}
  {@const t = shown.tip}
  <!-- (Its words are each mark's aria-description: this is the same, for the eye.) -->
  <div
    class="tip"
    class:placed={width > 0}
    style:left="{left}px"
    style:top="{top}px"
    bind:clientWidth={width}
    bind:clientHeight={height}
    aria-hidden="true"
    data-test="tip"
  >
    <strong>{t.title}</strong>
    {#each t.lines ?? [] as line, i (i)}<p>{line}</p>{/each}
    {#if t.rows?.length}
      <table>
        <thead>
          <tr
            ><th></th><th class="n">titles</th>{#if scored}<th class="n">mean</th>{/if}</tr
          >
        </thead>
        <tbody>
          {#each t.rows as row (row.site + row.name)}
            <tr class:none={!row.count}>
              <th><span class="site {row.site}">{SITE_SHORT[row.site]}</span> {row.name}</th>
              <td class="n">{row.count}</td>
              {#if scored}<td class="n" style:color={scoreColor(row.mean)}>{scoreText(row.mean, 2)}</td>{/if}
            </tr>
          {/each}
        </tbody>
      </table>
    {/if}
    {#if t.foot}<p class="foot">{t.foot}</p>{/if}
  </div>
{/if}

<style>
  .tip {
    position: fixed;
    z-index: 30;
    max-width: min(380px, calc(100vw - 16px));
    padding: 8px 11px;
    background: #0d0e14;
    border: 1px solid var(--line);
    border-radius: 8px;
    box-shadow: 0 8px 28px rgb(0 0 0 / 0.6);
    font-size: 13px;
    line-height: 1.35;
    pointer-events: none;
    /* (Not seen until it has been measured, and so placed.) */
    visibility: hidden;
  }
  .tip.placed {
    visibility: visible;
  }
  strong {
    display: block;
    font-size: 14px;
  }
  p {
    margin: 2px 0 0;
    color: var(--muted);
  }
  .foot {
    margin-top: 6px;
    font-size: 12px;
  }
  table {
    margin-top: 6px;
    border-collapse: collapse;
  }
  th,
  td {
    padding: 1px 0;
    text-align: left;
    font-weight: 400;
    white-space: nowrap;
  }
  thead th {
    color: var(--muted);
    font-size: 11px;
  }
  tbody th {
    max-width: 220px;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .n {
    padding-left: 16px;
    text-align: right;
    font-variant-numeric: tabular-nums;
  }
  tr.none {
    opacity: 0.45;
  }
</style>
