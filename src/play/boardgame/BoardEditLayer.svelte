<!--
  ✎ Edit board, on the host's stage: over the board, it takes the clicks and drags. Click a space or a link to pick it,
  drag a space to move it, Shift+click spaces to select several (dragged together, deleted together; on a touch screen,
  ☑ Select several in the panel makes a tap do it), Alt+drag from a
  space to another to connect them (or 🔗 Connect to…, then click), Ctrl+click or double-click an empty spot to add a
  space (or ＋ Space, then click), right-click for more: the editor's gestures, so a host used to one isn't surprised
  by the other on stream. Its marks are quiet (a dashed ring, a dashed
  link): in a single window, viewers see them, so there (`hide`) a secret space not revealed yet is “? (secret)” in its
  menu and in what the edits say.
-->
<script lang="ts">
  import { clampToBoard, nameShown, spaceById, spaceSaid } from '../../lib/boardgame';
  import { linkAt } from '../../lib/boardedit';
  import { showMenu } from '../../lib/menustate.svelte';
  import { SLIDE_H, SLIDE_W, type BoardGameRound, type BoardSpace, type Game, type Session } from '../../lib/model';
  import {
    boardEdit,
    editAdd,
    editAllNames,
    editBothWays,
    editConnect,
    editDelete,
    editDeleteAll,
    editDisconnect,
    editDrag,
    editFocus,
    editIdle,
    editPick,
    editPicked,
    editReverse,
    editShowName,
    editStart,
    editToggle,
  } from './boardedit.svelte';
  import { boardNow } from './bgops';

  let { game, session, round, hide = false }: { game: Game; session: Session; round: BoardGameRound; hide?: boolean } = $props();
  const said = (s: BoardSpace | undefined) => {
    const { seen } = boardNow(game, session);
    return seen ? spaceSaid(seen, s, hide) : (s?.name ?? '?');
  };

  const R = 58;
  let el = $state<HTMLDivElement>();
  /** The pointer, on the board (for the line Connect to… and Alt+drag draw). */
  let hover = $state<{ x: number; y: number } | null>(null);
  /** A drag of the selected spaces (from where each was), started on `id`. */
  let drag: { id: string; sx: number; sy: number; at: Map<string, { x: number; y: number }>; end: (() => void) | null } | null = null;
  /** Alt+drag from a space: a link drawn to where the pointer is let go. */
  let wire = $state<string | null>(null);
  /**
   * ☑ Select several: the space a finger (or a click) is on, added or left out when it's let go there. Not at once: a
   * long press on it opens its menu instead (with the ones selected kept, so 🗑 Delete N spaces is in it).
   */
  let tapping: string | null = null;

  function toBoard(e: MouseEvent): { x: number; y: number } {
    const r = el!.getBoundingClientRect();
    return { x: ((e.clientX - r.left) * SLIDE_W) / (r.width || 1), y: ((e.clientY - r.top) * SLIDE_H) / (r.height || 1) };
  }
  /** A touch screen (no hover): a menu's hints say taps. */
  const touch = () => typeof matchMedia === 'function' && matchMedia('(hover: none)').matches;
  const spaceAt = (p: { x: number; y: number }) => [...round.spaces].reverse().find((s) => Math.hypot(s.x - p.x, s.y - p.y) <= R + 6);

  function down(e: PointerEvent): void {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    const p = toBoard(e);
    const s = spaceAt(p);
    if (s) {
      const from = boardEdit.sel;
      if (from && from !== s.id && boardEdit.connecting) return editConnect(game, session, from, s.id, hide);
      if (e.altKey) {
        editPick(s.id);
        boardEdit.link = null;
        boardEdit.adding = false;
        boardEdit.connecting = false;
        wire = s.id;
        hover = p;
        capture(e);
        return;
      }
      if (e.shiftKey) return editToggle(s.id);
      if (boardEdit.several) {
        tapping = s.id;
        capture(e);
        return;
      }
      // (A press on one of several selected keeps them all: they drag together. A click without a drag picks just it.)
      if (!editPicked().includes(s.id)) editPick(s.id);
      boardEdit.link = null;
      boardEdit.adding = false;
      boardEdit.connecting = false;
      const ids = editPicked();
      const at = new Map(
        ids
          .map((id) => spaceById(round, id))
          .filter((x) => !!x)
          .map((x) => [x.id, { x: x.x, y: x.y }]),
      );
      drag = { id: s.id, sx: p.x, sy: p.y, at, end: null };
      capture(e);
      return;
    }
    if (boardEdit.adding || e.ctrlKey || e.metaKey) return editAdd(game, session, p);
    const l = linkAt(round, p);
    if (l) {
      boardEdit.link = l;
      editPick(null);
      boardEdit.connecting = false;
      return;
    }
    editIdle();
  }

  function capture(e: PointerEvent): void {
    try {
      el?.setPointerCapture(e.pointerId);
    } catch {
      // (A synthetic pointer can't be captured: the drag still works over the board.)
    }
  }

  function move(e: PointerEvent): void {
    const p = toBoard(e);
    hover = p;
    if (!drag) return;
    if (!drag.end && Math.abs(p.x - drag.sx) + Math.abs(p.y - drag.sy) < 6) return;
    drag.end ??= editDrag(game, session, drag.id, drag.at.size);
    // As far as keeps every one of them on the board, so they keep their shape.
    const was = [...drag.at.values()];
    const lo = clampToBoard(-Infinity, -Infinity);
    const hi = clampToBoard(Infinity, Infinity);
    const dx = Math.max(lo.x - Math.min(...was.map((w) => w.x)), Math.min(hi.x - Math.max(...was.map((w) => w.x)), p.x - drag.sx));
    const dy = Math.max(lo.y - Math.min(...was.map((w) => w.y)), Math.min(hi.y - Math.max(...was.map((w) => w.y)), p.y - drag.sy));
    for (const [id, w] of drag.at) {
      const s = spaceById(round, id);
      if (!s) continue;
      s.x = Math.round(w.x + dx);
      s.y = Math.round(w.y + dy);
    }
  }

  function up(e: PointerEvent): void {
    if (tapping) {
      const id = tapping;
      tapping = null;
      if (spaceAt(toBoard(e))?.id === id) editToggle(id);
      return;
    }
    if (wire) {
      const from = wire;
      wire = null;
      const to = spaceAt(toBoard(e));
      if (to && to.id !== from) editConnect(game, session, from, to.id, hide);
      return;
    }
    // A click (no drag) on one of several selected picks just that one.
    if (drag && !drag.end && drag.at.size > 1) editPick(drag.id);
    drag?.end?.();
    drag = null;
  }

  function dbl(e: MouseEvent): void {
    // (Two quick Ctrl+clicks, or clicks while ＋ adding, already added a space each: no third.)
    if (boardEdit.adding || e.ctrlKey || e.metaKey) return;
    const p = toBoard(e);
    if (!spaceAt(p) && !linkAt(round, p)) editAdd(game, session, p);
  }

  /** Right-click: a space's, a link's or the board's edits. */
  function menu(e: MouseEvent): void {
    e.preventDefault();
    e.stopPropagation();
    // (A long press: the finger still down on a space. Letting it go adds or picks nothing, and moves nothing more.)
    tapping = null;
    drag?.end?.();
    drag = null;
    const p = toBoard(e);
    const s = spaceAt(p);
    const l = s ? null : linkAt(round, p);
    if (s) {
      // (Picked, so Rename and Connect to… are its own; one of several selected keeps the rest with it.)
      editFocus(s.id);
      boardEdit.link = null;
      const all = editPicked();
      return showMenu(e, [
        { heading: said(s) },
        { label: '✎ Rename', keys: 'F2', onclick: () => document.querySelector<HTMLInputElement>('[data-edit-name]')?.select() },
        {
          label: '🔗 Connect to…',
          hint: touch() ? 'Then tap the space it leads to' : 'Then click the space it leads to (or Alt+drag from it)',
          onclick: () => (boardEdit.connecting = true),
        },
        { label: '🏁 Make it the start', disabled: (round.start ?? round.spaces[0]?.id) === s.id, onclick: () => editStart(game, session, s.id) },
        nameShown(s)
          ? { label: '⊘ Hide name', hint: 'Viewers don’t see its name', onclick: () => editShowName(game, session, s.id, false) }
          : { label: '👁 Show name', hint: 'Viewers see its name under it', onclick: () => editShowName(game, session, s.id, true) },
        { label: '＋ Add a space after it', onclick: () => editAdd(game, session, { x: s.x + 160, y: s.y }) },
        { sep: true },
        // (With several selected, the Delete key deletes them all: its entry is the one that says so.)
        { label: '🗑 Delete space', danger: true, keys: all.length > 1 ? undefined : 'Delete', onclick: () => editDelete(game, session, s.id, hide) },
        ...(all.length > 1
          ? [{ label: `🗑 Delete ${all.length} spaces`, danger: true, keys: 'Delete', onclick: () => editDeleteAll(game, session, all, hide) }]
          : []),
      ]);
    }
    if (l) {
      boardEdit.link = l;
      editPick(null);
      const both = !!spaceById(round, l.to)?.next.includes(l.from);
      return showMenu(e, [
        { label: both ? '→ One way only' : '↔ Both ways', onclick: () => editBothWays(game, session, l) },
        { label: '↺ Reverse', disabled: both, onclick: () => editReverse(game, session, l) },
        { sep: true },
        { label: '✂ Disconnect', danger: true, keys: 'Delete', onclick: () => editDisconnect(game, session, l) },
      ]);
    }
    const sel = spaceById(round, boardEdit.sel ?? undefined);
    showMenu(e, [
      { label: sel ? `＋ Add a space here (after ${said(sel)})` : '＋ Add a space here', onclick: () => editAdd(game, session, p) },
      { sep: true },
      { label: '👁 Show all space names', disabled: round.spaces.every(nameShown), onclick: () => editAllNames(game, session, true) },
      { label: '⊘ Hide all space names', disabled: !round.spaces.some(nameShown), onclick: () => editAllNames(game, session, false) },
    ]);
  }

  const sel = $derived(spaceById(round, boardEdit.sel ?? undefined));
  /** The others selected with it (a ring each, as the picked one's). */
  const also = $derived(boardEdit.also.map((id) => spaceById(round, id)).filter((s) => !!s && s.id !== boardEdit.sel) as BoardSpace[]);
  const wired = $derived(wire ? spaceById(round, wire) : undefined);
  const link = $derived.by(() => {
    const l = boardEdit.link;
    const a = l && spaceById(round, l.from);
    const b = l && spaceById(round, l.to);
    return a && b ? { a, b } : null;
  });
</script>

<div
  class="edit-layer"
  class:adding={boardEdit.adding}
  bind:this={el}
  onpointerdown={down}
  onpointermove={move}
  onpointerup={up}
  onpointercancel={() => {
    // (Cut off, not let go: no link made, nothing added or left out; a drag so far is kept as a step.)
    wire = null;
    tapping = null;
    drag?.end?.();
    drag = null;
  }}
  onpointerleave={() => (hover = null)}
  ondblclick={dbl}
  oncontextmenu={menu}
  role="application"
  aria-label="Editing the board"
  data-board-edit
>
  <svg viewBox="0 0 {SLIDE_W} {SLIDE_H}" aria-hidden="true">
    {#if link}
      <line x1={link.a.x} y1={link.a.y} x2={link.b.x} y2={link.b.y} class="picked-link" data-picked-link="{link.a.id}>{link.b.id}" />
    {/if}
    {#each also as s (s.id)}
      <circle cx={s.x} cy={s.y} r={R + 16} class="picked" data-picked-space={s.id} />
    {/each}
    {#if wired && hover}
      <line x1={wired.x} y1={wired.y} x2={hover.x} y2={hover.y} class="wire" />
    {/if}
    {#if sel}
      <circle cx={sel.x} cy={sel.y} r={R + 16} class="picked" data-picked-space={sel.id} />
      {#if boardEdit.connecting && hover}
        <line x1={sel.x} y1={sel.y} x2={hover.x} y2={hover.y} class="wire" />
      {/if}
    {/if}
  </svg>
</div>

<style>
  .edit-layer {
    position: absolute;
    inset: 0;
    z-index: 15;
    cursor: default;
    touch-action: none;
  }
  .edit-layer.adding {
    cursor: crosshair;
  }
  svg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
  }
  /* Quiet marks (viewers may see them): a dashed ring, a dashed link. */
  .picked {
    fill: none;
    stroke: #ffcc00;
    stroke-width: 6;
    stroke-dasharray: 14 10;
  }
  .picked-link {
    stroke: #ffcc00;
    stroke-width: 10;
    stroke-dasharray: 18 12;
  }
  .wire {
    stroke: #ffcc00;
    stroke-width: 6;
    stroke-dasharray: 10 10;
  }
</style>
