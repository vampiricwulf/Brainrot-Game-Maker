<!--
  The pictures and text boxes the host put on the stage during the game, over whatever moment is on (stageitems.ts). In
  the host's window (`host`), each one can be picked, dragged, resized by its handles and turned by its knob: each drag
  is one undoable step. A click on a covered one uncovers it; a double-click edits it. A press on the stage beside the
  picked one only puts it down (it doesn't also open a tile or go on). Viewers' windows just draw them.
-->
<script lang="ts">
  import { getContext, onDestroy } from 'svelte';
  import type { MediaRole } from '../lib/mediactl.svelte';
  import type { SlideElement } from '../lib/model';
  import SlideView from '../lib/slide/SlideView.svelte';
  import { isCovered, itemNoun, movedBy, resizedBy, rotatedTo } from '../lib/stageitems';
  import { stageSel, unpick } from './stagepick.svelte';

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

  const stage = getContext<{ scale: number } | undefined>('stage');
  const scale = () => stage?.scale || 1;
  const slide = $derived({ background: {}, elements: items });
  const picked = $derived(host ? items.find((e) => e.id === stageSel.id) : undefined);

  type Handle = { hx: -1 | 0 | 1; hy: -1 | 0 | 1 };
  const HANDLES: Handle[] = [
    { hx: -1, hy: -1 },
    { hx: 0, hy: -1 },
    { hx: 1, hy: -1 },
    { hx: 1, hy: 0 },
    { hx: 1, hy: 1 },
    { hx: 0, hy: 1 },
    { hx: -1, hy: 1 },
    { hx: -1, hy: 0 },
  ];

  type Drag = {
    el: SlideElement;
    what: 'move' | 'resize' | 'rotate';
    handle?: Handle;
    sx: number;
    sy: number;
    start: { x: number; y: number; w: number; h: number; rotation: number };
    /** Where the press was, in stage pixels (turning measures from it). */
    from: { x: number; y: number };
    moved: boolean;
    covered: boolean;
    /** It was the picked one before this press (a covered one uncovers on a click only then). */
    wasPicked: boolean;
    done?: (label: string) => void;
  };
  let drag: Drag | null = null;
  let layer = $state<HTMLDivElement>();

  /** A point of the pointer in stage pixels. */
  function stagePoint(e: PointerEvent): { x: number; y: number } {
    const box = layer?.getBoundingClientRect();
    if (!box) return { x: 0, y: 0 };
    return { x: ((e.clientX - box.left) / box.width) * 1920, y: ((e.clientY - box.top) / box.height) * 1080 };
  }

  function down(e: PointerEvent, el: SlideElement, what: Drag['what'], handle?: Handle): void {
    e.stopPropagation();
    if (e.button !== 0) return;
    e.preventDefault();
    const wasPicked = stageSel.id === el.id;
    stageSel.id = el.id;
    const start = { x: el.x, y: el.y, w: el.w, h: el.h, rotation: el.rotation };
    drag = { el, what, handle, sx: e.clientX, sy: e.clientY, start, from: stagePoint(e), moved: false, covered: isCovered(el, uncovered), wasPicked };
    try {
      (e.currentTarget as Element).setPointerCapture(e.pointerId);
    } catch {
      /* (a pointer already gone) */
    }
  }

  function move(e: PointerEvent): void {
    const d = drag;
    if (!d) return;
    const dx = (e.clientX - d.sx) / scale();
    const dy = (e.clientY - d.sy) / scale();
    if (!d.moved && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < 4) return;
    if (d.what === 'move' && d.el.locked) return;
    if (!d.moved) {
      d.moved = true;
      d.done = onstart?.();
    }
    const el = d.el;
    if (d.what === 'move')
      Object.assign(el, movedBy(d.start, e.shiftKey ? (Math.abs(dx) > Math.abs(dy) ? dx : 0) : dx, e.shiftKey ? (Math.abs(dy) >= Math.abs(dx) ? dy : 0) : dy));
    else if (d.what === 'resize' && d.handle) {
      // A picture's corner keeps its shape (Shift: it doesn't); a text box's doesn't (Shift: it does).
      const keepShape = (el.kind !== 'text') !== e.shiftKey;
      Object.assign(el, resizedBy(d.start, d.handle.hx, d.handle.hy, dx, dy, keepShape));
    } else if (d.what === 'rotate') el.rotation = rotatedTo(d.start, d.from, stagePoint(e), e.shiftKey);
  }

  const stepWords = (d: Drag) => `${d.what === 'move' ? 'Move' : d.what === 'resize' ? 'Resize' : 'Turn'} a ${itemNoun(d.el)}`;

  /**
   * A covered item's uncovering, waiting out a double-click: a click on it once it's picked uncovers it, but not one
   * that's half of a double-click (that edits it, still covered). The first click only picks it (to move it, say).
   */
  let uncoverSoon: ReturnType<typeof setTimeout> | undefined;
  const DOUBLE_MS = 350;

  function up(e: PointerEvent): void {
    const d = drag;
    drag = null;
    if (!d) return;
    e.stopPropagation();
    if (d.moved) d.done?.(stepWords(d));
    else if (d.what === 'move' && d.covered && d.wasPicked && onuncover) {
      clearTimeout(uncoverSoon);
      const id = d.el.id;
      uncoverSoon = setTimeout(() => onuncover(id), DOUBLE_MS);
    }
  }

  /** A drag cut short (the touch taken by the system, the pointer lost): what it moved is still one step. */
  function cancel(): void {
    const d = drag;
    drag = null;
    if (d?.moved) d.done?.(stepWords(d));
  }

  function edit(e: MouseEvent, id: string): void {
    e.stopPropagation();
    clearTimeout(uncoverSoon);
    onedit?.(id);
  }

  // A press on the stage beside the picked item puts it down, and that click does nothing else (a tile stays shut).
  let swallow = false;
  function pressAnywhere(e: PointerEvent): void {
    if (!host || !stageSel.id || !layer) return;
    const t = e.target instanceof Element ? e.target : null;
    if (!t || t.closest('.stage-items .hit, .stage-items .knob, .stage-items .handle')) return;
    // A press anywhere else (the host panel, a menu) puts it down too, so the keys are the game's again (Enter awards, the
    // arrows seek…); only one on the stage goes no further.
    const box = layer.closest('[data-stage-box]');
    if (t.closest('.cm[role="menu"]')) return;
    unpick();
    if (!box?.contains(t) || e.button !== 0) return;
    swallow = true;
    e.stopPropagation();
    e.preventDefault();
  }
  function clickAnywhere(e: MouseEvent): void {
    if (!swallow) return;
    swallow = false;
    e.stopPropagation();
    e.preventDefault();
  }
  // A press that never became a click (let go off the window, a touch that became a scroll): the next click is a click.
  const pressOver = () => swallow && setTimeout(() => (swallow = false), 0);
  // The picked item gone (undone, deleted, another moment): nothing is picked.
  $effect(() => {
    if (host && stageSel.id && !items.some((e) => e.id === stageSel.id)) unpick();
  });
  onDestroy(() => {
    clearTimeout(uncoverSoon);
    if (host) unpick();
  });
</script>

<svelte:window onpointerdowncapture={pressAnywhere} onclickcapture={clickAnywhere} onpointerupcapture={pressOver} onpointercancelcapture={pressOver} />

<div class="stage-items" class:host bind:this={layer} data-stage-items>
  <!-- (Each item's own cover and uncovering: SlideView, as on a slide.) -->
  <SlideView {slide} {role} fallbackBg="transparent" {uncovered} />
  {#if host}
    {#each items as el (el.id)}
      <!-- (A pointer's: the keys act on the picked item from the host's window, Delete and the arrows.) -->
      <!-- svelte-ignore a11y_no_static_element_interactions, a11y_click_events_have_key_events -->
      <div
        class="hit"
        class:picked={picked?.id === el.id}
        class:locked={el.locked}
        data-stage-item={el.id}
        style:left="{el.x}px"
        style:top="{el.y}px"
        style:width="{el.w}px"
        style:height="{el.h}px"
        style:transform="rotate({el.rotation}deg)"
        style:z-index={el.zIndex}
        style:--k={1 / scale()}
        onpointerdown={(e) => down(e, el, 'move')}
        onpointermove={move}
        onpointerup={up}
        onpointercancel={cancel}
        onlostpointercapture={() => drag && cancel()}
        onclick={(e) => e.stopPropagation()}
        ondblclick={(e) => edit(e, el.id)}
      >
        {#if picked?.id === el.id && !el.locked}
          {#each HANDLES as h (`${h.hx},${h.hy}`)}
            <span
              class="handle"
              style:left="{(h.hx + 1) * 50}%"
              style:top="{(h.hy + 1) * 50}%"
              style:cursor={h.hx && h.hy ? (h.hx === h.hy ? 'nwse-resize' : 'nesw-resize') : h.hx ? 'ew-resize' : 'ns-resize'}
              onpointerdown={(e) => down(e, el, 'resize', h)}
              onpointermove={move}
              onpointerup={up}
              onpointercancel={cancel}
            ></span>
          {/each}
          <span
            class="knob"
            title="Turn it (Shift: in steps of 15°)"
            onpointerdown={(e) => down(e, el, 'rotate')}
            onpointermove={move}
            onpointerup={up}
            onpointercancel={cancel}
          ></span>
        {/if}
      </div>
    {/each}
  {/if}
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
  .hit {
    position: absolute;
    box-sizing: border-box;
    pointer-events: auto;
    cursor: grab;
    touch-action: none;
  }
  .hit.locked {
    cursor: default;
  }
  .hit:hover {
    outline: calc(2px * var(--k)) dashed rgba(255, 255, 255, 0.6);
  }
  .hit.picked {
    outline: calc(2px * var(--k)) solid #4da3ff;
  }
  .handle {
    position: absolute;
    width: calc(14px * var(--k));
    height: calc(14px * var(--k));
    translate: -50% -50%;
    background: #fff;
    border: calc(2px * var(--k)) solid #4da3ff;
    border-radius: 3px;
    box-sizing: border-box;
  }
  .knob {
    position: absolute;
    left: 50%;
    top: calc(-28px * var(--k));
    width: calc(16px * var(--k));
    height: calc(16px * var(--k));
    translate: -50% -50%;
    border-radius: 50%;
    background: #4da3ff;
    border: calc(2px * var(--k)) solid #fff;
    cursor: grab;
  }
</style>
