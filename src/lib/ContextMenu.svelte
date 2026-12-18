<!-- The open right-click menu (see menustate.svelte.ts): kept on screen, closed by a click elsewhere, Esc or scrolling. -->
<script lang="ts">
  import { tick } from 'svelte';
  import { menuCols, placeInside, placePopup, type Rect } from './anchored';
  import { closeMenu, contextMenu, gaveBack, menuKeys, type MenuEntry } from './menustate.svelte';
  import { audience } from './sync.svelte';

  let box = $state<HTMLDivElement>();
  /** "Ctrl+" reads "⌘" on a Mac, "Alt+" "⌥" and "Shift+" "⇧". */
  const mac = /Mac|iPhone|iPad/.test(navigator.platform);
  const keysText = (k: string) => menuKeys(k, mac);
  let pos = $state<{ x: number; y: number; maxHeight?: number }>({ x: 0, y: 0 });
  /** Its columns: 1, or 2 or 3 for a menu that would otherwise scroll in its room (menuCols). */
  let cols = $state(1);
  /** The `.cols` box: the items, in columns when there are several. */
  let colsEl = $state<HTMLDivElement>();

  $effect(() => {
    const m = contextMenu.open;
    if (!m) return;
    // (Measured at the window's left first: by the right edge it would wrap narrower. One column first.)
    pos = { x: 0, y: m.y };
    cols = 1;
    tick().then(async () => {
      if (!box) return;
      // Under the pointer, or a dropped menu under its button; over it when there's more room above (see anchored.ts),
      // moved in from the window's sides, and scrolling inside on a short window.
      const r = m.from?.getBoundingClientRect();
      // In a single window, a menu opened in the host panel (or a window held in its place, 👥 Players…) stays in it,
      // scrolling there if it must, as the panel's other pop-ups do: the stage beside it is what viewers see. (One opened
      // on the stage stays where it was opened.)
      const panel = audience.open ? null : (m.from ?? m.at ?? m.back)?.closest('.play .panel, .in-panel');
      const p = placePopup({
        anchor: r ?? { left: m.x, top: m.y, right: m.x, bottom: m.y },
        width: box.offsetWidth,
        height: box.scrollHeight + box.offsetHeight - box.clientHeight,
        view: { width: innerWidth, height: innerHeight },
        within: panel?.getBoundingClientRect(),
        beside: !!panel,
        gap: r ? 2 : 0,
        margin: 4,
      });
      pos = { x: p.left, y: p.top, maxHeight: p.maxHeight };
      // Too tall for its room: in two or three columns instead of scrolling, placed again once (all in one frame: ticks
      // are microtasks). Its room is the panel's (a menu kept in it) or the window's, not the room on one side of the
      // pointer: a wider menu may go on another side. In the panel, the second placing stays whole inside it, never
      // over the stage (placePopup would try the window); elsewhere, as before. Still too tall at three, it scrolls.
      const tall = box.scrollHeight + box.offsetHeight - box.clientHeight;
      if (tall > p.maxHeight) {
        const pr = panel?.getBoundingClientRect();
        const b: Rect = pr
          ? {
              left: Math.max(4, pr.left + 4),
              top: Math.max(4, pr.top + 4),
              right: Math.min(innerWidth - 4, pr.right - 4),
              bottom: Math.min(innerHeight - 4, pr.bottom - 4),
            }
          : { left: 4, top: 4, right: innerWidth - 4, bottom: innerHeight - 4 };
        // (b: the bounds 4 px in at each edge, so its height and width are theirs less 8.)
        const n = menuCols(tall, b.bottom - b.top, box.offsetWidth, b.right - b.left);
        if (n > 1) {
          cols = n;
          pos = { x: 0, y: pos.y };
          await tick();
          if (!box || contextMenu.open !== m) return;
        }
        const width = box.offsetWidth;
        const height = box.scrollHeight + box.offsetHeight - box.clientHeight;
        // (Elsewhere, by the pointer as before, unless that leaves it scrolling where its room would hold it whole: a
        // menu that fits the window, too tall for either side of the pointer, then goes over the pointer instead.)
        const by = panel
          ? null
          : placePopup({
              anchor: r ?? { left: m.x, top: m.y, right: m.x, bottom: m.y },
              width,
              height,
              view: { width: innerWidth, height: innerHeight },
              gap: r ? 2 : 0,
              margin: 4,
            });
        const q = by && by.maxHeight >= height ? by : placeInside({ width, height }, { x: r ? r.left : m.x, y: r ? r.bottom : m.y }, b);
        pos = { x: q.left, y: q.top, maxHeight: q.maxHeight };
      }
      box.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus();
    });
  });

  /**
   * ← or → in a menu in columns: the button in the next column that way whose middle is nearest in height. A button's
   * column goes by its left edge (a row's buttons side by side, ↶ Undo · ↷ Redo, are one column). Nothing past the first
   * or the last column, nor with one column.
   */
  function sideways(buttons: HTMLButtonElement[], from: HTMLButtonElement | undefined, dir: 1 | -1): void {
    if (cols < 2 || !colsEl || !from) return;
    const c = colsEl.getBoundingClientRect();
    const colOf = (b: HTMLElement) => Math.floor((b.getBoundingClientRect().left - c.left) / ((c.width + 8) / cols));
    const want = colOf(from) + dir;
    if (want < 0 || want >= cols) return;
    const mid = (b: HTMLElement) => {
      const r = b.getBoundingClientRect();
      return r.top + r.height / 2;
    };
    const y = mid(from);
    const there = buttons.filter((b) => colOf(b) === want);
    there.sort((a, b) => Math.abs(mid(a) - y) - Math.abs(mid(b) - y))[0]?.focus();
  }

  /** The keys back where they were (a name box given them so isn't being typed in: its next right-click is its menu). */
  function giveBack(el: HTMLElement): void {
    el.focus({ preventScroll: true });
    gaveBack(el);
  }

  function run(fn: () => void): void {
    // The focus goes back first (a dropped menu's button, else what had it or was right-clicked), so a window the item
    // opens returns it there on close, and the keys go on working there after.
    const back = contextMenu.open?.back;
    closeMenu();
    if (back?.isConnected) giveBack(back);
    fn();
    // A move to a later place (▶ Move right, ▼ Move down) takes that button out of the page and back, which drops the
    // focus: it goes back again once drawn (unless the item put it somewhere, a window it opened).
    void tick().then(() => {
      if (back?.isConnected && (!document.activeElement || document.activeElement === document.body)) giveBack(back);
    });
  }

  /** A row's name pressed (`onrow`): the menu it gives, in this one's place, at the same spot (and the same way back). */
  function swap(items: MenuEntry[]): void {
    const m = contextMenu.open;
    if (m && items.some((i) => 'label' in i)) contextMenu.open = { ...m, items };
  }

  function key(e: KeyboardEvent): void {
    if (!contextMenu.open) return;
    // Tab closes the menu too (the focus goes back to where it came from), so it can't stay open behind the focus.
    if (e.key === 'Escape' || e.key === 'Tab') {
      e.preventDefault();
      e.stopImmediatePropagation();
      const back = contextMenu.open.back;
      closeMenu();
      // The focus goes back (to a dropped menu's button, or what had it or was right-clicked).
      if (back?.isConnected) giveBack(back);
      return;
    }
    // Every other key is the menu's too: Delete, Ctrl+Z and the like never reach what's under it (the arrows aren't a
    // nudge for what's selected in a slide editor). Enter and Space do their usual job on the focused item.
    e.stopImmediatePropagation();
    if (e.key === 'Enter' || e.key === ' ') return;
    e.preventDefault();
    const buttons = [...(box?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)') ?? [])];
    if (e.key === 'Home' || e.key === 'End') return void buttons[e.key === 'Home' ? 0 : buttons.length - 1]?.focus();
    const at = buttons.indexOf(document.activeElement as HTMLButtonElement);
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') return sideways(buttons, buttons[at], e.key === 'ArrowRight' ? 1 : -1);
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    buttons[(at + (e.key === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length]?.focus();
  }
</script>

<!--
  A press elsewhere closes the menu first, so a board space or slide item that keeps its presses to itself can't leave
  it open. A press on the button a menu dropped from leaves it to that button's click, which closes it (see dropMenu).
  The focus leaving it for anything else closes it too, so it never stays open behind the keys.
-->
<svelte:window
  onkeydowncapture={key}
  onpointerdowncapture={(e) => contextMenu.open && !box?.contains(e.target as Node) && !contextMenu.open.from?.contains(e.target as Node) && closeMenu()}
  onblur={closeMenu}
  onresize={closeMenu}
  onwheel={() => contextMenu.open && closeMenu()}
/>

{#if contextMenu.open}
  <div
    class="cm"
    role="menu"
    data-over-modal
    tabindex="-1"
    bind:this={box}
    style:left="{pos.x}px"
    style:top="{pos.y}px"
    style:max-height={pos.maxHeight === undefined ? undefined : `${pos.maxHeight}px`}
    style:--cols={cols}
    oncontextmenu={(e) => e.preventDefault()}
    onfocusout={(e) => e.relatedTarget instanceof Node && !box?.contains(e.relatedTarget) && !contextMenu.open?.from?.contains(e.relatedTarget) && closeMenu()}
  >
    <!-- (The columns are on a box of their own with no height limit, so they balance; the limit and the last-resort
      scroll stay on .cm: a multi-column box with a height limit would overflow sideways.) -->
    <div class="cols" class:multi={cols > 1} style:column-count={cols > 1 ? cols : undefined} bind:this={colsEl}>
      {#each contextMenu.open.items as item, i (i)}
        {#if 'sep' in item}
          <div class="sep" role="separator"></div>
        {:else if 'heading' in item}
          <div class="heading">{item.heading}</div>
        {:else if 'row' in item}
          <!-- (A counter's verbs on one line: its name, then each, read out with the name. With no name, a pair sharing the
          line, each with its key: ↶ Undo · ↷ Redo.) -->
          <div class="mrow" class:bare={!item.row} role="group" aria-label={item.row || undefined}>
            {#if item.row && item.onrow}
              {@const more = item.onrow}
              <!-- (Its name opens its own menu here, in this one's place.) -->
              <button role="menuitem" class="rname named" aria-haspopup="menu" title={item.rowHint} onclick={() => swap(more())}>{item.row}</button>
            {:else if item.row}<span class="rname">{item.row}</span>{/if}
            {#each item.items as it, j (j)}
              <button
                role="menuitem"
                class="rbtn"
                title={it.hint}
                aria-label={item.row ? `${item.row}: ${it.label}` : undefined}
                disabled={it.disabled}
                onclick={() => run(it.onclick)}
                ><span class="label">{it.label}</span>{#if it.keys}<kbd aria-hidden="true">{keysText(it.keys)}</kbd>{/if}</button
              >
            {/each}
          </div>
        {:else}
          <!-- (A second line says what it does: read after its name, not as part of it.) -->
          <button
            role="menuitem"
            class:danger={item.danger}
            class:detailed={!!item.detail}
            disabled={item.disabled}
            title={item.hint}
            aria-label={item.detail ? item.label : undefined}
            aria-describedby={item.detail ? `cm-detail-${i}` : undefined}
            onclick={() => run(item.onclick)}
          >
            {#if item.detail}
              <span class="line"
                ><span class="label">{item.label}</span>{#if item.keys}<kbd aria-hidden="true">{keysText(item.keys)}</kbd>{/if}</span
              >
              <span class="detail" id="cm-detail-{i}">{item.detail}</span>
            {:else}
              <span class="label">{item.label}</span>{#if item.keys}<kbd aria-hidden="true">{keysText(item.keys)}</kbd>{/if}
            {/if}
          </button>
        {/if}
      {/each}
    </div>
  </div>
{/if}

<style>
  .cm {
    position: fixed;
    /* Over any window (a right-click in the clue editor). */
    z-index: var(--z-menu);
    min-width: 190px;
    /* (A column is 320px at most: two or three side by side for a menu in columns.) */
    max-width: calc(var(--cols, 1) * 320px + 8px);
    overflow: hidden auto;
    padding: 4px;
    background: var(--panel);
    border: 1px solid var(--border);
    border-radius: 8px;
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.45);
  }
  .cols {
    display: flex;
    flex-direction: column;
  }
  /* A menu too tall for its room, in columns: down each, then the next; an item, a heading with what follows it and a
     row are never split. */
  .cols.multi {
    display: block;
    column-gap: 8px;
    column-rule: 1px solid var(--border);
  }
  .cols.multi > :global(*) {
    break-inside: avoid;
  }
  .cols.multi > .heading {
    break-after: avoid;
  }
  /* (A button shrinks to its words outside a flex column.) */
  .cols.multi > :is(button, .mrow) {
    width: 100%;
    box-sizing: border-box;
  }
  button {
    display: flex;
    align-items: center;
    text-align: left;
    border: none;
    background: transparent;
    padding: 5px 10px;
    border-radius: 5px;
    font-size: 13px;
    /* (A long line wraps, never cut to "…" nor scrolling the menu sideways.) */
    white-space: normal;
  }
  .label {
    overflow-wrap: anywhere;
    min-width: 0;
  }
  /* An item with its explanation under it: the name and key on one line, the words wrapping below, muted. */
  button.detailed {
    flex-direction: column;
    align-items: stretch;
    white-space: normal;
  }
  .line {
    display: flex;
    align-items: center;
  }
  .detail {
    font-size: 12px;
    line-height: 1.3;
    color: var(--muted);
    /* (It can name a step or a player: a long name with no spaces breaks too, never scrolling the menu sideways.) */
    overflow-wrap: anywhere;
  }
  kbd {
    white-space: nowrap;
    flex: none;
    margin-left: auto;
    padding-left: 16px;
    font-family: inherit;
    font-size: 12px;
    color: var(--muted);
  }
  button:hover:not(:disabled) {
    background: rgba(79, 124, 255, 0.25);
  }
  /* The item in focus: a clear ring, not only a tint (keyboard users follow it). */
  button:focus-visible {
    background: rgba(79, 124, 255, 0.25);
    outline: 2px solid var(--accent);
    outline-offset: -2px;
  }
  .danger {
    color: var(--bad);
  }
  .sep {
    height: 1px;
    margin: 4px 2px;
    background: var(--border);
  }
  .mrow {
    display: flex;
    align-items: center;
    gap: 2px;
    padding-left: 10px;
    font-size: 13px;
  }
  .rname {
    flex: 1;
    min-width: 0;
    margin-right: 8px;
    overflow-wrap: anywhere;
  }
  .rbtn {
    padding: 4px 8px;
  }
  /* A name that opens its own menu: a button that reads as the name, ringed and tinted like any item. */
  .rname.named {
    display: block;
    margin-left: -6px;
    padding: 4px 6px;
    text-align: left;
  }
  /* A pair with no name: each takes half the line, its key after its words. */
  .mrow.bare {
    padding-left: 0;
  }
  .bare .rbtn {
    flex: 1;
    padding: 5px 10px;
  }
  .rbtn kbd {
    padding-left: 10px;
  }
  .heading {
    padding: 4px 10px 2px;
    font-size: 12px;
    font-weight: 700;
    opacity: 0.7;
  }
</style>
