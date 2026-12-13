<!--
  A token's row (docs/HOST-UX-SPEC.md 2.5): its look (its picture, or its emoji), its name, who sees it, On the plates
  and One of a kind, each as 💠 Tokens & stats has them. The page puts its grip before, Whose and Start in the middle,
  and ▸ More and ⋯ after (`before`, `middle`, `after`); ✎ This token…'s box shows the row alone (TokenRowPop). A rename
  takes along the piles that say the token's name (rpg.ts pilesFollowing), in the same step.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { app } from '../lib/app.svelte';
  import { nameStep } from '../lib/history.svelte';
  import { mediaUrls } from '../lib/media.svelte';
  import { mediaDrop } from '../lib/mediadrop';
  import type { StatField } from '../lib/model';
  import { followTo, pilesFollowing, renameWords, type PileFollow } from '../lib/rpg';
  import MediaPicker from './slide/MediaPicker.svelte';
  import StatShows from './StatShows.svelte';
  import { setUnique } from './tokenrow';

  let {
    f,
    before,
    middle,
    after,
    ondragicon,
  }: {
    f: StatField;
    before?: Snippet;
    middle?: Snippet;
    after?: Snippet;
    /** Its picture dragged (its id), or let go (null): a player's own token's picture drags onto a shop to sell it there. */
    ondragicon?: (id: string | null) => void;
  } = $props();
  const game = $derived(app.game);
  const own = $derived(!f.owner);
  let picking = $state(false);

  // A rename: the piles that say its name as the typing starts follow it, keystroke by keystroke, in the typing's step.
  let follow: PileFollow[] | null = null;
  let was = '';
  function start(): void {
    was = f.name;
    follow = pilesFollowing(game, f);
  }
  function typed(v: string): void {
    if (!follow) start();
    f.name = v;
    followTo(follow!, v);
  }
  function renamed(): void {
    if (follow?.length && f.name.trim() !== was.trim()) nameStep(renameWords(was, f.name, follow.length));
    follow = null;
  }
</script>

{#snippet unique()}
  <label class="check small" title="Only one in the whole game (a character, a crown): giving it to someone else moves it"
    ><input type="checkbox" checked={!!f.unique} onchange={(e) => setUnique(game, f, e.currentTarget.checked)} data-unique /> One of a kind</label
  >
{/snippet}

<div class="line">
  {@render before?.()}
  <!-- Its picture (or its emoji): a player's own token's drags onto a shop to sell it there. -->
  <div class="pop">
    <button
      class="icon"
      onclick={() => (picking = true)}
      use:mediaDrop={{ kind: 'image', onpick: (id) => (f.icon = id) }}
      aria-label="Picture for {f.name}"
      title={own && ondragicon ? 'Its picture (or drop one here) · drag it onto a shop to sell it there' : 'Its picture (or drop one here)'}
      draggable={own && !!ondragicon}
      ondragstart={(e) => {
        if (!own || !ondragicon) return;
        ondragicon(f.id);
        e.dataTransfer?.setData('text/x-token', f.id);
        if (e.dataTransfer) e.dataTransfer.effectAllowed = 'copy';
      }}
      ondragend={() => ondragicon?.(null)}
    >
      {#if f.icon && mediaUrls[f.icon]}<img src={mediaUrls[f.icon]} alt="" draggable="false" />{:else}{f.symbol || '💠'}{/if}
    </button>
    {#if picking}<MediaPicker kind="image" onpick={(id) => ((f.icon = id), (picking = false))} onclose={() => (picking = false)} />{/if}
  </div>
  <input class="sym" bind:value={f.symbol} placeholder="🎟" aria-label="{f.name} symbol" title="Shown before its number, e.g. 🪙 or $" />
  <input
    class="name"
    value={f.name}
    onfocus={start}
    oninput={(e) => typed(e.currentTarget.value)}
    onchange={renamed}
    onblur={() => (follow = null)}
    aria-label="Token name"
  />
  {@render middle?.()}
  <!-- (One of a kind under On the plates, in one column: the row stays one line on a laptop, whatever the font.) -->
  <StatShows {f} ticks={own ? unique : undefined} />
  {@render after?.()}
</div>

<style>
  /* A row's fields on one line where they fit, wrapping on a narrow window; ⋯ 🗑 at its end. */
  .line {
    display: flex;
    gap: 8px;
    align-items: flex-end;
    flex-wrap: wrap;
  }
  /* Ticks, grips and small buttons sit on the fields' line (under the labels above them). */
  .line > :global(:is(.drag-grip, button.small, .row-tools)) {
    margin-bottom: 5px;
  }
  .line > :global(.row-tools) {
    margin-left: auto;
  }
  .line :global(select) {
    min-width: 0;
    max-width: 100%;
  }
  /* On a narrow window a name gives way (with ▸ More's summary), so ⋯ and 🗑 stay on its line. */
  .name {
    width: 170px;
    flex: 1 1 110px;
    max-width: 170px;
    min-width: 90px;
  }
  .sym {
    width: 48px;
    margin-bottom: 0;
  }
  .icon {
    width: 36px;
    height: 36px;
    padding: 0;
    display: grid;
    place-items: center;
    overflow: hidden;
    font-size: 20px;
  }
  .icon img {
    width: 100%;
    height: 100%;
    object-fit: contain;
  }
  .pop {
    position: relative;
  }
</style>
