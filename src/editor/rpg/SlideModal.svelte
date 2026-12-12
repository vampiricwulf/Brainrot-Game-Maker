<!--
  Edit a slide in a dialog (pop-up slides, dialogue, question and answer slides of actions). A 🤫 Send a card button's
  own card (`phone`: its game) gets 📱 On their phone in its head, off at first as in the editor's 🤫 Cards: the card as
  a phone gets it, laid out as 🤫 Cards lay it out: beside the slide editor when the window has room for the slide, its
  inspector and a phone's width, else above the inspector so the slide keeps its size (MERGES-2-SPEC §K.5, K3). In one
  window its Edit card… is off, so this never opens there. `quiet`: viewers see this window (one window: a live ✎ Edit
  screen's dialogue or pop-up slide, a board game's ⚙ Buttons… pop-up), so its layers and pickers name no file.
-->
<script lang="ts">
  import { modal } from '../../lib/modal';
  import type { Game, Slide, SlideElement } from '../../lib/model';
  import SlideEditor from '../slide/SlideEditor.svelte';
  import PhoneCardPreview from '../PhoneCardPreview.svelte';
  import PrizeAdd from '../PrizeAdd.svelte';

  let {
    slide,
    title,
    onclose,
    fallbackBg,
    phone,
    gives = false,
    quiet = false,
  }: {
    slide: Slide;
    title: string;
    onclose: () => void;
    /** What shows with no background set, as on stage (a board game's zone has its own color). */
    fallbackBg?: string;
    /** A 🤫 card's: the game it's in (its files), for 📱 On their phone. */
    phone?: Game;
    /** Its pictures and words can be 💠 Prizes, handed out in play (a board game zone's screen), with 💠 Tokens ▾. */
    gives?: boolean;
    /** Viewers see this window: no file named (its layers, pickers and toasts), as the slide editor's `quiet`. */
    quiet?: boolean;
  } = $props();
  let box = $state<HTMLDivElement>();
  let phoneView = $state(false);
  /** Beside the slide editor from this width of the window's body, as SavedCardEditor's (🤫 Cards) rule. */
  const BESIDE_MIN = 1080;
  let bodyWidth = $state(0);
  const beside = $derived(bodyWidth >= BESIDE_MIN);

  /** Esc closes it (the slide editor takes an Esc that deselects first), unless it's for a picker open inside. */
  function key(e: KeyboardEvent): void {
    if (e.key !== 'Escape' || (e.target as HTMLElement).closest?.('input, textarea, select')) return;
    const dialogs = document.querySelectorAll('[role="dialog"]');
    if (dialogs[dialogs.length - 1] !== box) return;
    e.stopImmediatePropagation();
    onclose();
  }
</script>

<svelte:window onkeydown={key} />

<div class="modal-backdrop" role="presentation" onclick={(e) => e.target === e.currentTarget && onclose()}>
  <div class="modal slide-modal" role="dialog" aria-modal="true" aria-label={title} use:modal bind:this={box}>
    <div class="modal-head">
      <h2 class="modal-title">✎ {title}</h2>
      {#if phone}
        <button
          class="small"
          class:on={phoneView}
          aria-pressed={phoneView}
          onclick={() => (phoneView = !phoneView)}
          title="The card exactly as a player’s phone gets it: its words, then its pictures and videos one under another, and what won’t reach a phone"
          >📱 On their phone</button
        >
      {/if}
      <button class="primary" onclick={onclose}>Done</button>
      <button class="ghost modal-x" onclick={onclose} aria-label="Close" title="Close (Esc)">✕</button>
    </div>
    <!-- (📱 On their phone sits beside the slide editor, or above its inspector, as in 🤫 Cards, never over its toolbar
         or inspector.) -->
    <div class="body" bind:clientWidth={bodyWidth}>
      <SlideEditor
        {slide}
        fill
        placeholder="Click to type"
        {fallbackBg}
        {gives}
        {quiet}
        tools={gives ? prizeTools : undefined}
        sidetop={phone && phoneView && !beside ? preview : undefined}
      />
      {#if phone && phoneView && beside}{@render preview()}{/if}
    </div>
    {#snippet preview()}<PhoneCardPreview game={phone!} card={slide} />{/snippet}
    {#snippet prizeTools(add: (el: SlideElement) => void)}<PrizeAdd {slide} {add} />{/snippet}
  </div>
</div>

<style>
  .slide-modal {
    width: min(1400px, 100%);
    height: min(860px, 100%);
    overflow: hidden;
  }
  .body {
    flex: 1;
    min-height: 0;
    display: flex;
    gap: 8px;
  }
  .body > :global(.se) {
    min-width: 0;
  }
  /* Above the inspector, as in 🤫 Cards: a tall card scrolls inside it, so the inspector keeps its height. */
  .body :global(.sidecol > .phone-preview) {
    flex: none;
    max-height: min(30vh, 280px);
  }
  /* (A narrow window: the slide, 📱 On their phone and the inspector one under another, scrolling to reach them.) */
  @media (max-width: 900px) {
    .body {
      flex-direction: column;
      overflow-x: hidden;
      overflow-y: auto;
    }
  }
</style>
