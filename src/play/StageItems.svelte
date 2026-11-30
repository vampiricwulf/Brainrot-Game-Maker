<!--
  The pictures and text boxes the host put on the stage during the game, over whatever moment is on (stageitems.ts). In
  the host's window (`host`), each one can be picked, dragged, resized by its handles and turned by its knob: each drag
  is one undoable step. A click on a covered one uncovers it; a double-click edits it. A press on the stage beside the
  picked one only puts it down (it doesn't also open a tile or go on). Viewers' windows just draw them.
-->
<script lang="ts">
  import type { MediaRole } from '../lib/mediactl.svelte';
  import type { SlideElement } from '../lib/model';
  import SlideView from '../lib/slide/SlideView.svelte';
  import ItemHandles from './ItemHandles.svelte';

  let {
    items,
    uncovered,
    role,
    host = false,
    onstart,
    onuncover,
    onedit,
  }: {
    items: SlideElement[];
    uncovered?: Record<string, true>;
    role: MediaRole;
    /** The host's window: items can be picked and moved. */
    host?: boolean;
    /** A drag begins: returns what ends it as one step (its words), or nothing when nothing moved. */
    onstart?: () => (label: string) => void;
    onuncover?: (id: string) => void;
    /** A double-click: edit its words, or the picture in the full editor. */
    onedit?: (id: string) => void;
  } = $props();

  const slide = $derived({ background: {}, elements: items });
</script>

<div class="stage-items" class:host data-stage-items>
  <!-- (Each item's own cover and uncovering: SlideView, as on a slide.) -->
  <SlideView {slide} {role} fallbackBg="transparent" {uncovered} />
  {#if host}<ItemHandles {items} {role} {uncovered} {onstart} {onuncover} {onedit} />{/if}
</div>

<style>
  /* Its own layer: over the moment (the board, a slide, its caption and dots), under a tool, the countdown and the cover. */
  .stage-items {
    position: absolute;
    inset: 0;
    z-index: 20;
    pointer-events: none;
  }
  .stage-items :global(.slide) {
    pointer-events: none;
  }
</style>
