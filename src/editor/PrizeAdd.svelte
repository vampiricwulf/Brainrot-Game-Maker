<!--
  💠 Tokens ▾ above a tile's question slide: a token put on it as a 💠 Prize, its picture (or its words) already set to give
  it. ＋ Add new token… asks its name first, in a box under the button, as the Prize section's "New token from this picture…"
  does: both make the same kind of token.
-->
<script lang="ts">
  import { tick } from 'svelte';
  import { anchored } from '../lib/anchored';
  import { topModal } from '../lib/modal';
  import type { Slide, SlideElement } from '../lib/model';
  import { prizeItem, usePrizeToken } from './prizetoken';
  import TokenNameBox from './TokenNameBox.svelte';
  import TokensAdd from './TokensAdd.svelte';

  let {
    slide,
    add,
  }: {
    /** The slide it goes on. */
    slide: Slide;
    /** Puts an item on it (the slide editor's). */
    add: (el: SlideElement) => void;
  } = $props();
  let root = $state<HTMLElement>();
  let naming = $state(false);

  function make(name: string): void {
    naming = false;
    usePrizeToken(name, `Added token “${name}” and its prize on this slide`, (f) => add(prizeItem(f, slide.elements)));
  }
  function cancel(): void {
    naming = false;
    void tick().then(() => root?.querySelector('button')?.focus());
  }
  /**
   * Esc puts the box away wherever the keys are (it stays open as you click around the slide), and goes no further: it
   * would close the tile's window. Not with a menu, or a window over the slide, open: Esc is theirs. Nor from what puts
   * itself away with it (a name typed in Layers, the Prize section's name box, 🌐 Link's): a rename would be saved.
   */
  function onesc(e: KeyboardEvent): void {
    if (!naming || e.key !== 'Escape' || document.querySelector('[role="menu"]')) return;
    const top = topModal();
    if (top && root && !top.contains(root)) return;
    if ((e.target as HTMLElement).closest?.('[data-layer] input, [data-token-name], .linkbox')) return;
    e.stopImmediatePropagation();
    cancel();
  }
</script>

<svelte:window onkeydowncapture={onesc} />

<div class="pop" bind:this={root}>
  <TokensAdd
    add={(el) => ((naming = false), add(el))}
    make={(f) => prizeItem(f, slide.elements)}
    onnew={() => (naming = true)}
    title="Put a token’s picture on this slide as a 💠 Prize: you hand it out in play"
    hint="Name it, and it goes onto this slide as a prize"
  />
  {#if naming}
    <div class="box" use:anchored role="dialog" aria-label="New token" data-takes-esc>
      <TokenNameBox hint="One of a kind, on the plates. Its picture and the rest: 💠 Tokens & stats." onmake={make} oncancel={cancel} />
    </div>
  {/if}
</div>

<style>
  .pop {
    position: relative;
  }
  .box {
    width: 280px;
    max-height: 60vh;
    overflow: auto;
    padding: 10px;
    border: 1px solid var(--border);
    border-radius: 8px;
    background: var(--panel);
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.45);
  }
</style>
