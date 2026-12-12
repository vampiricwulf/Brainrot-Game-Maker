<!--
  💠 Tokens ▾ above a slide whose items can be prizes (a tile's, a Final's, a Slides round's, a zone's screen): a token put
  on it as a 💠 Prize, its picture (or its words) already set to give it. ＋ Add new token… opens the New token box
  (TokenBox) under the button, as the Prize section's line does.
-->
<script lang="ts">
  import { tick } from 'svelte';
  import { anchored } from '../lib/anchored';
  import { topModal } from '../lib/modal';
  import { editedGame } from '../lib/app.svelte';
  import type { Slide, SlideElement, StatField } from '../lib/model';
  import { tokenDraft, type TokenDraft } from '../lib/newtoken';
  import TokenBox from '../lib/TokenBox.svelte';
  import { makeToken, prizeItem } from './prizetoken';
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

  function make(draft: TokenDraft, had?: StatField): void {
    naming = false;
    makeToken(draft, `Added token “${draft.name.trim()}” and its prize on this slide`, (f) => add(prizeItem(f, slide.elements)), had);
  }
  function cancel(): void {
    naming = false;
    void tick().then(() => root?.querySelector('button')?.focus());
  }
  /**
   * Esc puts the box away wherever the keys are (it stays open as you click around the slide), and goes no further: it
   * would close the tile's window. Not with a menu, or a window over the slide, open: Esc is theirs. Nor from what puts
   * itself away with it (a name typed in Layers, a New token box, its own or the Prize section's, 🌐 Link's): a rename
   * would be saved.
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
      <TokenBox draft={tokenDraft()} game={editedGame()} onmake={make} oncancel={cancel} />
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
