<!--
  Layers list for a slide (or the board's images): top-most first. Click to select (Shift/Ctrl adds),
  drag to restack, 👁 hides an item while editing (never in the game), 🔒 locks it in place, and
  double-click or F2 renames an item. A right-click on a row (or Shift+F10 on it) selects it and opens the item's menu,
  the same as on the slide.
-->
<script lang="ts">
  import { tick } from 'svelte';
  import { itemFileMissing, mediaUrls } from '../../lib/media.svelte';
  import type { Game, SlideElement } from '../../lib/model';
  import { itemsNamed, layerIcon, layerLabel } from '../../lib/layerlabel';
  import { itemFileDeleted } from '../../lib/usage';
  import { offStage } from '../../lib/layers';
  import { announce } from '../../lib/announce';
  import { isMenuKey } from '../../lib/menustate.svelte';
  import { slideNouns } from './nouns';

  let {
    elements,
    game,
    card = false,
    quiet = false,
    selected = $bindable(),
    hidden = $bindable([]),
    hovered = $bindable(null),
    renaming = $bindable(null),
    onedit,
    onmenu,
  }: {
    elements: SlideElement[];
    game: Game;
    /** On a 🤫 card (Sound only isn't used there). */
    card?: boolean;
    /** Viewers see this window: a picture, video or sound is never named by its file (layerLabel). */
    quiet?: boolean;
    selected: string[];
    /** Items hidden in the editor only. */
    hidden?: string[];
    /** Item under the mouse in this list (the canvas outlines it). */
    hovered?: string | null;
    /** The item whose row is being renamed (F2 on the slide renames it here too). */
    renaming?: string | null;
    /**
     * Makes each discrete change (restack, lock) by calling `change`, so an undo history can record it
     * as one step (`label`: its name, when the change alone can't say it). Hiding while editing isn't a change to the
     * slide and never goes through here.
     */
    onedit?: (change: () => void, label?: string) => void;
    /** A row's menu (right-click, Shift+F10): at x/y in the window, `from` the row's name, which gets the keys back. */
    onmenu?: (m: { x: number; y: number; from: HTMLElement }) => void;
  } = $props();
  /** The words of the editor it's in (a screen's objects, a board's pictures, a slide's items). */
  const words = slideNouns();
  const say = $derived(words());
  const edit = (change: () => void, label?: string) => (onedit ? onedit(change, label) : change());

  const top = $derived([...elements].sort((a, b) => b.zIndex - a.zIndex));
  let listEl = $state<HTMLDivElement>();
  // The selected item's row stays in sight when it's picked on the slide (a click, Tab): the list scrolls just far
  // enough. (Not while the keys are in the list: ↑/↓ there move the focus, which the browser keeps in sight.)
  $effect(() => {
    const id = selected[selected.length - 1];
    void top;
    if (!id || !listEl || listEl.contains(document.activeElement)) return;
    const row = listEl.querySelector<HTMLElement>(`[data-layer="${id}"]`);
    if (!row) return;
    const box = listEl.getBoundingClientRect();
    const r = row.getBoundingClientRect();
    if (r.top < box.top) listEl.scrollTop -= box.top - r.top;
    else if (r.bottom > box.bottom) listEl.scrollTop += r.bottom - box.bottom;
  });
  function pick(e: MouseEvent, el: SlideElement): void {
    if (e.shiftKey || e.ctrlKey || e.metaKey) selected = selected.includes(el.id) ? selected.filter((x) => x !== el.id) : [...selected, el.id];
    else selected = [el.id];
  }

  function toggleHidden(el: SlideElement): void {
    hidden = hidden.includes(el.id) ? hidden.filter((x) => x !== el.id) : [...hidden, el.id];
    if (hidden.includes(el.id)) selected = selected.filter((x) => x !== el.id);
  }

  function toggleLock(el: SlideElement): void {
    edit(() => (el.locked = el.locked ? undefined : true));
  }

  /** Restack: `order` is top-most first. `label` names it ("Brought shape “Star” forward"). */
  function apply(order: SlideElement[], label?: string): void {
    edit(() => order.forEach((el, i) => (el.zIndex = order.length - 1 - i)), label);
  }

  /**
   * Move an item one place up or down the list. Reordering the rows drops keyboard focus, so it goes
   * back to the moved row's `refocus` control (its name if that control is now disabled), letting
   * Alt+↑/↓ or ▲▼ repeat and keeping arrow keys in the list.
   */
  function nudge(el: SlideElement, dir: -1 | 1, refocus = '.name'): void {
    const order = [...top];
    const i = order.indexOf(el);
    const j = i + dir;
    if (j < 0 || j >= order.length) return;
    [order[i], order[j]] = [order[j], order[i]];
    apply(order, `${dir < 0 ? 'Brought' : 'Sent'} ${itemsNamed([el], game, card, undefined, quiet)} ${dir < 0 ? 'forward' : 'backward'}`);
    announce(`${layerLabel(el, game, card, quiet)} moved to ${j + 1} of ${order.length} in Layers`);
    tick().then(() => {
      const row = listEl?.querySelector(`[data-layer="${el.id}"]`);
      const target = row?.querySelector<HTMLButtonElement>(refocus);
      (target && !target.disabled ? target : row?.querySelector<HTMLElement>('.name'))?.focus();
    });
  }

  // ---------- Drag to restack ----------
  let dragId = $state<string | null>(null);
  let dropAt = $state<{ id: string; after: boolean } | null>(null);

  function over(e: DragEvent, el: SlideElement): void {
    if (!dragId) return;
    e.preventDefault();
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    dropAt = { id: el.id, after: e.clientY > r.top + r.height / 2 };
  }

  function drop(e: DragEvent): void {
    e.preventDefault();
    const moving = top.find((x) => x.id === dragId);
    if (moving && dropAt && dropAt.id !== dragId) {
      const order = top.filter((x) => x !== moving);
      const at = order.findIndex((x) => x.id === dropAt!.id);
      order.splice(at + (dropAt.after ? 1 : 0), 0, moving);
      const up = order.indexOf(moving) < top.indexOf(moving);
      apply(order, `${up ? 'Brought' : 'Sent'} ${itemsNamed([moving], game, card, undefined, quiet)} ${up ? 'forward' : 'backward'}`);
      selected = [moving.id];
    }
    dragId = null;
    dropAt = null;
  }

  // ---------- Renaming in place (double-click or F2): Enter saves, Esc cancels, empty goes back to the automatic label ----------
  /**
   * Its row takes the focus back (Enter, Esc, a click on nothing), but not from a field or another row clicked: the next
   * key goes there, not to the row, where Backspace would delete the item.
   */
  function rename(el: SlideElement, name: string | null, refocus = true): void {
    renaming = null;
    const want = name?.trim() || undefined;
    // The box opens on the label shown: left as it was, an unnamed item keeps following its text or file (no step).
    const unchanged = want === el.name || (el.name === undefined && want === layerLabel(el, game, card, quiet));
    if (name !== null && !unchanged) edit(() => (el.name = want));
    if (refocus) tick().then(() => listEl?.querySelector<HTMLElement>(`[data-layer="${el.id}"] .name`)?.focus());
  }
  const focusAll = (input: HTMLInputElement) => {
    input.focus();
    input.select();
  };

  /** A row's menu: the item it's for is selected first (one already among several selected keeps them all). */
  function menuAt(el: SlideElement, x: number, y: number, from: HTMLElement): void {
    if (!onmenu) return;
    if (!selected.includes(el.id)) selected = [el.id];
    onmenu({ x, y, from });
  }

  function rowKey(e: KeyboardEvent, el: SlideElement): void {
    if (isMenuKey(e) && onmenu) {
      e.preventDefault();
      e.stopPropagation();
      const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
      return menuAt(el, r.left + 8, r.bottom + 2, e.currentTarget as HTMLElement);
    }
    if (e.key === 'F2') {
      e.preventDefault();
      renaming = el.id;
      return;
    }
    // Alt+↑/↓ restacks the focused item; ↑/↓ alone moves the selection through the list.
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
    e.preventDefault();
    e.stopPropagation();
    const dir = e.key === 'ArrowUp' ? -1 : 1;
    if (e.altKey) {
      nudge(el, dir);
      return;
    }
    const next = top[top.indexOf(el) + dir];
    if (!next) return;
    selected = [next.id];
    listEl?.querySelector<HTMLElement>(`[data-layer="${next.id}"] .name`)?.focus();
  }
</script>

<div class="layers" role="list" aria-label="Layers" bind:this={listEl}>
  <!-- (Each row's buttons say which item they're for: a screen reader hears "Lock: cover.png", not "Lock" five times.) -->
  {#each top as el, i (el.id)}
    {@const isSel = selected.includes(el.id)}
    {@const isHidden = hidden.includes(el.id)}
    {@const thumb = el.kind === 'image' ? mediaUrls[el.editedMedia ?? el.media] : undefined}
    {@const name = layerLabel(el, game, card, quiet)}
    <div
      class="row"
      class:sel={isSel}
      class:hl={hovered === el.id && !isSel}
      class:off={isHidden}
      class:drop-before={dropAt?.id === el.id && !dropAt.after}
      class:drop-after={dropAt?.id === el.id && dropAt.after}
      class:dragging={dragId === el.id}
      data-layer={el.id}
      data-place="el:{el.id}"
      role="listitem"
      draggable={renaming !== el.id}
      ondragstart={(e) => {
        dragId = el.id;
        e.dataTransfer?.setData('text/x-layer', el.id);
        if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move';
      }}
      ondragover={(e) => over(e, el)}
      ondrop={drop}
      ondragend={() => ((dragId = null), (dropAt = null))}
      onpointerenter={() => (hovered = el.id)}
      onpointerleave={() => hovered === el.id && (hovered = null)}
      oncontextmenu={(e) => {
        if (!onmenu || renaming === el.id) return;
        e.preventDefault();
        e.stopPropagation();
        const name = (e.currentTarget as HTMLElement).querySelector<HTMLElement>('.name');
        if (name) menuAt(el, e.clientX, e.clientY, name);
      }}
    >
      <span class="grip" aria-hidden="true">⋮⋮</span>
      {#if renaming === el.id}
        <span class="name">
          {#if thumb}<img src={thumb} alt="" draggable="false" />{:else}<span class="ic">{layerIcon(el)}</span>{/if}
          <input
            value={el.name ?? layerLabel(el, game, card, quiet)}
            aria-label="Layer name"
            title="Enter saves, Esc cancels. Empty goes back to the automatic name."
            use:focusAll
            onkeydown={(e) => {
              e.stopPropagation();
              if (e.key === 'Enter') rename(el, e.currentTarget.value);
              else if (e.key === 'Escape') rename(el, null);
            }}
            onblur={(e) => renaming === el.id && rename(el, e.currentTarget.value, !e.relatedTarget)}
          />
        </span>
      {:else}
        <button
          class="name"
          onclick={(e) => {
            pick(e, el);
            // (Safari and Firefox on a Mac don't focus a clicked button: it takes the keys, not a row renamed.)
            e.currentTarget.focus();
          }}
          ondblclick={() => (renaming = el.id)}
          onkeydown={(e) => rowKey(e, el)}
          aria-pressed={isSel}
          title="Click to select (Shift/Ctrl adds). Double-click or F2 to rename. Drag to restack; Alt+↑/↓ moves it up or down. Right-click or Shift+F10: its menu."
        >
          {#if thumb}<img src={thumb} alt="" draggable="false" />{:else}<span class="ic">{layerIcon(el)}</span>{/if}
          <!-- Its file was deleted in 🖼️ Media (it still shows here, but isn't saved with the game), as 🔊 Sounds marks it. -->
          {#if itemFileDeleted(game, el)}<span class="gone" title="Its file was deleted (Undo in 🕘 History)"
              >⚠<span class="sr-only">{' '}Its file was deleted:</span></span
            >{:else if itemFileMissing(game, el)}<!-- (Its file isn't here: opened from a .json, or a damaged pack.) --><span
              class="gone"
              title="Its file is missing (🔗 Find missing files… in 🖼️ Media)">⚠<span class="sr-only">{' '}Its file is missing:</span></span
            >{/if}
          <span class="txt">{layerLabel(el, game, card, quiet)}</span>
          <!-- (Nowhere on the slide: this list is the only way to find it.) -->
          {#if offStage(el)}<span class="off-slide" title="Off the {say.page}: players won't see it. Move it back with the X and Y fields."
              >⚠ off the {say.page}</span
            >{/if}
        </button>
      {/if}
      <button
        class="ico"
        class:on={!isHidden}
        onclick={() => toggleHidden(el)}
        aria-label={`${isHidden ? 'Show while editing' : 'Hide while editing'}: ${name}`}
        title={isHidden ? 'Show while editing' : 'Hide while editing (still shows in the game)'}
      >
        {isHidden ? '◌' : '👁'}
      </button>
      <button
        class="ico"
        class:on={!!el.locked}
        onclick={() => toggleLock(el)}
        aria-label={`${el.locked ? 'Unlock' : 'Lock'}: ${name}`}
        aria-pressed={!!el.locked}
        title={el.locked ? 'Unlock' : `Lock: clicks on the ${say.page} go through it to what is underneath`}
      >
        {el.locked ? '🔒' : '🔓'}
      </button>
      <span class="updown">
        <button class="ico up" onclick={() => nudge(el, -1, '.up')} disabled={i === 0} aria-label="Bring forward: {name}" title="Bring forward">▲</button>
        <button class="ico down" onclick={() => nudge(el, 1, '.down')} disabled={i === top.length - 1} aria-label="Send backward: {name}" title="Send backward"
          >▼</button
        >
      </span>
    </div>
  {:else}
    <p class="muted small empty">Nothing here yet.</p>
  {/each}
</div>

<style>
  .layers {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .row {
    display: flex;
    align-items: center;
    gap: 2px;
    padding: 2px 4px;
    border-radius: 6px;
    border: 1px solid transparent;
    background: var(--panel-2);
    position: relative;
  }
  .row:hover,
  .row.hl {
    border-color: var(--border);
  }
  .row.hl {
    border-style: dashed;
    border-color: var(--accent);
  }
  .row.sel {
    border-color: var(--accent);
    background: var(--sel-bg);
  }
  .row.off .txt,
  .row.off img,
  .row.off .ic {
    opacity: 0.45;
  }
  .row.dragging {
    opacity: 0.5;
  }
  .row.drop-before::before,
  .row.drop-after::after {
    content: '';
    position: absolute;
    left: 0;
    right: 0;
    height: 2px;
    background: var(--accent);
  }
  .row.drop-before::before {
    top: -2px;
  }
  .row.drop-after::after {
    bottom: -2px;
  }
  .grip {
    cursor: grab;
    color: var(--muted);
    font-size: 12px;
    letter-spacing: -2px;
    padding: 0 3px 0 0;
  }
  .name {
    flex: 1;
    min-width: 0;
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 3px 4px;
    background: none;
    border: none;
    text-align: left;
    font-size: 12px;
  }
  .name input {
    flex: 1;
    min-width: 0;
    padding: 1px 4px;
    font-size: 12px;
  }
  .name img {
    width: 28px;
    height: 18px;
    object-fit: cover;
    border-radius: 3px;
    flex: none;
  }
  .ic {
    width: 28px;
    text-align: center;
    flex: none;
  }
  .txt {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .gone {
    flex: none;
    color: var(--warn);
  }
  .off-slide {
    flex: none;
    font-size: 12px;
    color: var(--warn);
  }
  .ico {
    padding: 2px 4px;
    background: none;
    border: none;
    font-size: 12px;
    opacity: 0.55;
    line-height: 1;
  }
  .ico.on,
  .ico:hover:not(:disabled) {
    opacity: 1;
  }
  .ico:disabled {
    opacity: 0.2;
  }
  .updown {
    display: flex;
    flex-direction: column;
  }
  .updown .ico {
    font-size: 8px; /* glyph: the tiny ▲▼ pair, not text */
    padding: 1px 3px;
  }
  .empty {
    margin: 4px 0;
  }
</style>
