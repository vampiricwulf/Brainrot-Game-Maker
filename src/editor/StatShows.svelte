<!--
  A token's or a stat's Shows (who sees it) and On the plates, on its row in 💠 Tokens & stats and in ✎ This token…'s
  box (tokenrow.ts). Set through visibility.ts: a 🔒 one is never on the plates, which are on stream. A game's or an
  opponent's has no holder: everyone, or host only. A token's own ticks (One of a kind) go under On the plates, in one
  column (`ticks`).
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { StatField } from '../lib/model';
  import { counterName } from '../lib/toolset';
  import { locked, OWNED_SHOWS, setPlates, setWhere, SHOWS, whereOf, type Where } from './tokenrow';

  let {
    f,
    ticks,
  }: {
    f: StatField;
    /** More ticks, under On the plates in one column (a token's One of a kind), so a token's row stays one line on a laptop. */
    ticks?: Snippet;
  } = $props();
</script>

<label
  class="field who"
  title={f.owner
    ? 'Everyone sees it (its plate, its chip, its changes), or only you'
    : 'Everyone (on the player sheet, and on the plates when it’s ticked On the plates), only the player holding it (on their phone), or only you'}
  >Shows<select value={whereOf(f)} onchange={(e) => setWhere(f, e.currentTarget.value as Where)} aria-label="{counterName(f)}: who sees it" data-shows>
    {#each f.owner ? OWNED_SHOWS : SHOWS as [v, words] (v)}<option value={v}>{words}</option>{/each}
  </select></label
>
{#snippet plates()}
  <label
    class="check small"
    title={locked(f)
      ? 'A 🔒 one never goes on the plates: they’re on stream'
      : f.owner
        ? 'A plate of its own after the players’ (in every round), a card of its own in RPG and board game rounds'
        : f.type === 'text' || f.type === 'tags'
          ? 'On the cards in RPG and board game rounds (the thin plates have no room for words)'
          : 'On the players’ plates in every round: under the score on a board, on their card in RPG and board game rounds. ⚖ This round’s rules can pick others'}
    ><input type="checkbox" checked={!!f.onPlates && !locked(f)} disabled={locked(f)} onchange={(e) => setPlates(f, e.currentTarget.checked)} data-on-plates />
    On the plates</label
  >
{/snippet}
{#if ticks}
  <span class="ticks">{@render plates()}{@render ticks()}</span>
{:else}
  {@render plates()}
{/if}

<style>
  .who,
  .who select {
    min-width: 0;
    max-width: 100%;
  }
  /* (On the fields' line, under the labels above them.) */
  .check {
    margin-bottom: 5px;
  }
  /* The ticks one above the other, as tall as a field with its label: the last one on the fields' line. */
  .ticks {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 4px;
    margin-bottom: 5px;
  }
  .ticks > .check {
    margin-bottom: 0;
  }
</style>
