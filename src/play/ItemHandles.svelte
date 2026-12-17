<!--
  The host's handles on items: each one can be picked, dragged, resized by its handles and turned by its knob, and each
  drag is one undoable step (onstart). A click on a covered one, once it's picked, uncovers it; a double-click edits it. A
  press on the stage beside the picked one only puts it down (it doesn't also open a tile or go on); a press anywhere
  else puts it down too. Used for the stage's own items (StageItems) and for pictures placed in the editor once the
  host unlocks them (over a slide, inside its fitted area; over a board). Tab reaches each one and picks it, for the
  keys. A drag snaps the item to the stage's middle and edges and to the other items' (a guide line shows each one it
  snaps to; Alt: no snapping). Only in the host's window.
-->
<script lang="ts">
  import { getContext, onDestroy, onMount } from 'svelte';
  import type { MediaRole } from '../lib/mediactl.svelte';
  import { bounds, nearestSnap } from '../lib/layers';
  import { SLIDE_H, SLIDE_W, type Reveals, type SlideElement } from '../lib/model';
  import { STILL_PX } from '../lib/longpress';
  import { clampOnStage, coverLabel, isCovered, itemNoun, movedBy, resizedBy, rotatedTo, toStage } from '../lib/stageitems';
  import { dragEnderIs, endStageDrag, setDragEnder, stageSel, unpick } from './stagepick.svelte';

  let {
    items,
    kind = 'stage',
    role = 'single',
    reveals,
    onstart,
    onuncover,
    onedit,
    among,
  }: {
    /** The items that can be picked and moved here (in the 1920×1080 space of what this layer covers). */
    items: SlideElement[];
    /** The stage's own items ('stage': data-stage-item), or pictures placed in the editor ('placed': data-placed-item). */
    kind?: 'stage' | 'placed';
    /** The window's (as SlideView's): in one window ('single'), the host's stage is the stream. */
    role?: MediaRole;
    reveals?: Reveals;
    /** A drag begins: returns what ends it as one step (its words), or nothing when nothing moved. */
    onstart?: () => (label: string) => void;
    onuncover?: (id: string) => void;
    /** A double-click: edit its words, or the picture in the full editor. */
    onedit?: (id: string) => void;
    /** What a cover's number counts among (a slide's items, when only some of them are here): `items` when left out. */
    among?: SlideElement[];
  } = $props();

  /** Screen pixels to a pixel of this layer's 1920×1080: measured, as it may be scaled twice (the stage, a fitted slide). */
  let k = $state(1);
  const scale = () => {
    const w = layer?.getBoundingClientRect().width;
    return w ? w / SLIDE_W : 1;
  };
  const measure = () => (k = 1 / scale());
  // The stage scaled (the window resized, the panel's height changed): measured again, once laid out.
  const stage = getContext<{ scale: number } | undefined>('stage');
  $effect(() => {
    void stage?.scale;
    const f = requestAnimationFrame(measure);
    return () => cancelAnimationFrame(f);
  });
  onMount(() => {
    measure();
    const ro = layer?.parentElement && new ResizeObserver(measure);
    if (ro && layer?.parentElement) ro.observe(layer.parentElement);
    return () => ro?.disconnect();
  });
  const picked = $derived(items.find((e) => e.id === stageSel.id));
  /**
   * The items with something to press: in one window, not a covered item that's hidden (SlideView leaves it out of the
   * stream, and its outline or picked frame would show where it is). It's uncovered from 🙈 Covered or ✨ Uncover all.
   */
  const pressable = $derived(role === 'mirror' ? items : items.filter((e) => !(e.cover?.look === 'hidden' && isCovered(e, reveals))));
  /** 🔒 Locked where it is: a stage item locked from its menu. (A placed picture is here because it was unlocked in play: its editor lock doesn't hold it.) */
  const stuck = (el: SlideElement) => kind === 'stage' && !!el.locked;
  /**
   * Its name for the keys and a screen reader: what it is and its number, and its cover's label when covered (what
   * viewers see on the cover). Never its words or its file's name: in one window they'd tell what's covered.
   */
  const named = (el: SlideElement): string => {
    const noun = el.kind === 'text' ? 'Text box' : el.kind === 'video' ? 'Video' : el.kind === 'audio' ? 'Sound' : 'Picture';
    const n = items.filter((e) => e.kind === el.kind).findIndex((e) => e.id === el.id) + 1;
    const where = kind === 'stage' ? 'on the stage' : 'placed in the editor';
    const cover = isCovered(el, reveals) ? ` (covered: ${coverLabel(el, among ?? items)})` : '';
    return `${noun} ${n} ${where}${cover}`;
  };
  /** Reached with the keys (Tab), not a click: it's picked, so the arrows, Delete, Enter and the menu key act on it. */
  function focused(e: FocusEvent, el: SlideElement): void {
    const t = e.currentTarget as HTMLElement;
    if (t.matches(':focus-visible')) stageSel.id = el.id;
    // (Tab scrolls what it reaches into sight, even in a box that clips it: one hanging off the stage would shift the
    // whole stage over. Nothing in the stage's box ever scrolls.)
    const box = t.closest('[data-stage-box]');
    requestAnimationFrame(() => {
      for (let n = t.parentElement; n && box?.contains(n); n = n.parentElement) if (n.scrollLeft || n.scrollTop) n.scrollLeft = n.scrollTop = 0;
    });
  }
  /** Tab on to what's next: this one is put down, so the keys are the game's again (or the next item's, picked as it's reached). */
  const tabbed = (e: KeyboardEvent) => e.key === 'Tab' && stageSel.id && unpick();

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
    /** The pointer pressing (a second finger is no part of it), and what holds it (the item, a handle or the knob). */
    pointerId: number;
    holder: Element;
    /** A finger or a pen: it may slip further before it's a drag (as far as a long press allows). */
    touch: boolean;
    done?: (label: string) => void;
  };
  let drag: Drag | null = null;
  let layer = $state<HTMLDivElement>();

  /** How near (screen pixels) an edge or middle comes before it snaps: as the slide editor's. */
  const SNAP_PX = 6;
  /** The lines a drag snapped to (stage pixels), drawn while it lasts. */
  let guides = $state<{ x: number[]; y: number[] }>({ x: [], y: [] });
  const NO_SNAP = { off: 0, at: [] as number[] };
  /**
   * What a dragged item snaps to: the stage's edges and middle, and the other items' edges and middles (as drawn, turned).
   * Not a hidden covered one's in one window: the guide would show where it is, on stream.
   */
  function snapTargets(id: string): { xs: number[]; ys: number[] } {
    const xs = [0, SLIDE_W / 2, SLIDE_W];
    const ys = [0, SLIDE_H / 2, SLIDE_H];
    for (const o of among ?? items) {
      if (o.id === id || (role !== 'mirror' && o.cover?.look === 'hidden' && isCovered(o, reveals))) continue;
      const b = bounds(o);
      xs.push(b.x, b.x + b.w / 2, b.x + b.w);
      ys.push(b.y, b.y + b.h / 2, b.y + b.h);
    }
    return { xs, ys };
  }

  /** A point of the pointer in stage pixels. */
  function stagePoint(e: PointerEvent): { x: number; y: number } {
    const box = layer?.getBoundingClientRect();
    if (!box) return { x: 0, y: 0 };
    return toStage(box, e);
  }

  function down(e: PointerEvent, el: SlideElement, what: Drag['what'], handle?: Handle): void {
    e.stopPropagation();
    // (A second finger, a pinch or a palm, is no new drag: the first one goes on.)
    if (e.button !== 0 || !e.isPrimary) return;
    e.preventDefault();
    measure();
    // (A drag still under way, its pointer lost without a word, the item taken off under it: it ends here, as one step.
    // Another layer's too.)
    endStageDrag();
    if (drag) endDrag();
    stageSel.dragging = false;
    const wasPicked = stageSel.id === el.id;
    stageSel.id = el.id;
    const start = { x: el.x, y: el.y, w: el.w, h: el.h, rotation: el.rotation };
    const holder = e.currentTarget as Element;
    drag = {
      el,
      what,
      handle,
      sx: e.clientX,
      sy: e.clientY,
      start,
      from: stagePoint(e),
      moved: false,
      covered: isCovered(el, reveals),
      wasPicked,
      pointerId: e.pointerId,
      holder,
      touch: e.pointerType !== 'mouse',
    };
    // (From the press on, not the first move: one put down before it moved can't turn into a drag on a later hover.)
    setDragEnder(endDrag);
    try {
      holder.setPointerCapture(e.pointerId);
    } catch {
      /* (a pointer already gone) */
    }
  }

  /** This event is the drag's own pointer (not a second finger's). */
  const ours = (e: PointerEvent): boolean => !!drag && e.pointerId === drag.pointerId;

  function move(e: PointerEvent): void {
    const d = drag;
    if (!d || !ours(e)) return;
    // (A mouse with no button down isn't dragging: a release that never got here, its handle gone under it.)
    if (e.pointerType === 'mouse' && e.buttons === 0) return endDrag();
    const dx = (e.clientX - d.sx) / scale();
    const dy = (e.clientY - d.sy) / scale();
    // A finger held still drifts a little: it's no drag until it goes further than a long press allows.
    const far = Math.hypot(e.clientX - d.sx, e.clientY - d.sy);
    if (!d.moved && (d.touch ? far <= STILL_PX : far < 4)) return;
    if (d.what === 'move' && stuck(d.el)) return;
    if (!d.moved) {
      d.moved = true;
      stageSel.dragging = true;
      d.done = onstart?.();
    }
    const el = d.el;
    if (d.what === 'move') {
      // Shift: along one line only (the way it moved most), and it snaps on that line only.
      const along = e.shiftKey ? (Math.abs(dx) > Math.abs(dy) ? 'x' : 'y') : null;
      const to = movedBy(d.start, along === 'y' ? 0 : dx, along === 'x' ? 0 : dy);
      if (e.altKey) guides = { x: [], y: [] };
      else {
        const b = bounds({ ...d.start, ...to });
        const { xs, ys } = snapTargets(el.id);
        const reach = SNAP_PX / scale();
        const sx = along === 'y' ? NO_SNAP : nearestSnap([b.x, b.x + b.w / 2, b.x + b.w], xs, reach);
        const sy = along === 'x' ? NO_SNAP : nearestSnap([b.y, b.y + b.h / 2, b.y + b.h], ys, reach);
        Object.assign(to, clampOnStage({ ...d.start, x: to.x + sx.off, y: to.y + sy.off }));
        guides = { x: sx.at, y: sy.at };
      }
      Object.assign(el, to);
    } else if (d.what === 'resize' && d.handle) {
      // A picture's corner keeps its shape (Shift: it doesn't); a text box's doesn't (Shift: it does).
      const keepShape = (el.kind !== 'text') !== e.shiftKey;
      Object.assign(el, resizedBy(d.start, d.handle.hx, d.handle.hy, dx, dy, keepShape));
    } else if (d.what === 'rotate') {
      el.rotation = rotatedTo(d.start, d.from, stagePoint(e), e.shiftKey);
      // (Turned at the stage's edge, a long box could swing all off it: it moves back in, as a drag would keep it.)
      Object.assign(el, clampOnStage({ ...d.start, rotation: el.rotation }));
    }
  }

  const stepWords = (d: Drag) => `${d.what === 'move' ? 'Move' : d.what === 'resize' ? 'Resize' : 'Turn'} a ${itemNoun(d.el)}`;

  /**
   * A covered item's uncovering, waiting out a double-click: a click on it once it's picked uncovers it, but not one
   * that's half of a double-click (that edits it, still covered). The first click only picks it (to move it, say).
   */
  let uncoverSoon: ReturnType<typeof setTimeout> | undefined;
  const DOUBLE_MS = 350;

  function up(e: PointerEvent): void {
    if (drag && !ours(e)) return;
    const d = drag;
    drag = null;
    if (dragEnderIs(endDrag)) setDragEnder(null);
    stageSel.dragging = false;
    guides = { x: [], y: [] };
    if (!d) return;
    e.stopPropagation();
    if (d.moved) d.done?.(stepWords(d));
    else if (d.what === 'move' && d.covered && d.wasPicked && onuncover) {
      clearTimeout(uncoverSoon);
      const id = d.el.id;
      uncoverSoon = setTimeout(() => onuncover(id), DOUBLE_MS);
    }
  }

  /**
   * The drag ends where it is, with no click: what it moved is still one step, and a covered item isn't uncovered. Its
   * pointer is let go, so nothing it does from now on moves the item.
   */
  function endDrag(): void {
    const d = drag;
    drag = null;
    if (dragEnderIs(endDrag)) setDragEnder(null);
    stageSel.dragging = false;
    guides = { x: [], y: [] };
    clearTimeout(uncoverSoon);
    if (!d) return;
    if (d.moved) d.done?.(stepWords(d));
    try {
      if (d.holder.hasPointerCapture?.(d.pointerId)) d.holder.releasePointerCapture(d.pointerId);
    } catch {
      /* (gone already) */
    }
  }

  /** A drag cut short (the touch taken by the system, the pointer lost): what it moved is still one step. */
  function cancel(e: PointerEvent): void {
    if (ours(e)) endDrag();
  }

  /**
   * A menu opening over the item (a long press, a right-click): the press is the menu's now. The drag ends, so lifting
   * the finger doesn't uncover a covered item, and sliding to an entry doesn't move it. (It goes on to the stage's menu.)
   */
  function menuOver(): void {
    if (drag) endDrag();
  }

  function edit(e: MouseEvent, id: string): void {
    e.stopPropagation();
    clearTimeout(uncoverSoon);
    onedit?.(id);
  }

  // A press on the stage beside the picked item puts it down, and that click does nothing else (a tile stays shut).
  let swallow = false;
  function pressAnywhere(e: PointerEvent): void {
    // (A second finger, a palm beside the item, puts nothing down: the first one's drag goes on.)
    if (!e.isPrimary) return;
    if (!stageSel.id || !layer) return;
    const t = e.target instanceof Element ? e.target : null;
    // (A press on any item's hit box or handle, this layer's or another's, is that item's.)
    if (!t || t.closest('.item-handles :is(.hit, .knob, .handle)')) return;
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
  onDestroy(() => {
    // (Gone mid-drag, the stage moved on by a key: the drag ends as its step, and play is saved again.)
    if (drag) endDrag();
    if (dragEnderIs(endDrag)) setDragEnder(null);
    clearTimeout(uncoverSoon);
  });
</script>

<svelte:window onpointerdowncapture={pressAnywhere} onclickcapture={clickAnywhere} onpointerupcapture={pressOver} onpointercancelcapture={pressOver} />

<div class="item-handles" class:placed={kind === 'placed'} bind:this={layer} style:--k={k}>
  {#each pressable as el (el.id)}
    <!-- (Tab reaches it and picks it: then the keys act on it from the host's window, Delete, Enter, the arrows, the menu key.
         data-no-rescue: when what had the keys goes, a deleted item say, they never land on another item, which would pick it.) -->
    <!-- svelte-ignore a11y_no_static_element_interactions, a11y_no_noninteractive_element_interactions, a11y_click_events_have_key_events, a11y_no_noninteractive_tabindex -->
    <div
      class="hit"
      class:picked={picked?.id === el.id}
      class:locked={stuck(el)}
      data-stage-item={kind === 'stage' ? el.id : undefined}
      data-placed-item={kind === 'placed' ? el.id : undefined}
      tabindex="0"
      data-no-rescue
      role="group"
      aria-label={named(el)}
      onfocus={(e) => focused(e, el)}
      onkeydown={tabbed}
      style:left="{el.x}px"
      style:top="{el.y}px"
      style:width="{el.w}px"
      style:height="{el.h}px"
      style:transform="rotate({el.rotation}deg)"
      style:z-index={el.zIndex}
      style:--k={k}
      onpointerdown={(e) => down(e, el, 'move')}
      onpointermove={move}
      onpointerup={up}
      onpointercancel={cancel}
      onlostpointercapture={cancel}
      oncontextmenu={menuOver}
      onclick={(e) => e.stopPropagation()}
      ondblclick={(e) => edit(e, el.id)}
    >
      {#if picked?.id === el.id && !stuck(el)}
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
  <!-- (The host's only: viewers never see a drag.) -->
  {#each guides.x as x (x)}<div class="guide v" style:left="{x}px"></div>{/each}
  {#each guides.y as y (y)}<div class="guide h" style:top="{y}px"></div>{/each}
</div>

<style>
  .item-handles {
    position: absolute;
    inset: 0;
    pointer-events: none;
  }
  /* (A slide's unlocked picture: its handles over the slide's other items, a text box stacked over it too.) */
  .item-handles.placed {
    z-index: 100000;
  }
  .guide {
    position: absolute;
    z-index: 1000000;
    pointer-events: none;
    background: #ff3dcb;
  }
  .guide.v {
    top: 0;
    bottom: 0;
    width: calc(2px * var(--k));
    translate: -50% 0;
  }
  .guide.h {
    left: 0;
    right: 0;
    height: calc(2px * var(--k));
    translate: 0 -50%;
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
  /* A touch screen: each handle and the knob take a finger (32 screen pixels around the little square they show), and
     the knob sits further off, out of the top handle's way. */
  @media (hover: none) {
    .handle::before,
    .knob::before {
      content: '';
      position: absolute;
      left: 50%;
      top: 50%;
      width: calc(32px * var(--k));
      height: calc(32px * var(--k));
      translate: -50% -50%;
    }
    .knob {
      top: calc(-44px * var(--k));
    }
  }
</style>
