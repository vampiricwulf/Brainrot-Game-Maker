<!-- The open right-click menu (see menustate.svelte.ts): kept on screen, closed by a click elsewhere, Esc or scrolling. -->
<script lang="ts">
  import { tick } from 'svelte';
  import { placePopup } from './anchored';
  import { closeMenu, contextMenu, gaveBack, menuKeys, type MenuEntry } from './menustate.svelte';
  import { audience } from './sync.svelte';

  let box = $state<HTMLDivElement>();
  /** "Ctrl+" reads "⌘" on a Mac, "Alt+" "⌥" and "Shift+" "⇧". */
  const mac = /Mac|iPhone|iPad/.test(navigator.platform);
  const keysText = (k: string) => menuKeys(k, mac);
  let pos = $state<{ x: number; y: number; maxHeight?: number }>({ x: 0, y: 0 });

  $effect(() => {
    const m = contextMenu.open;
    if (!m) return;
    // (Measured at the window's left first: by the right edge it would wrap narrower.)
    pos = { x: 0, y: m.y };
    tick().then(() => {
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
      box.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus();
    });
  });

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
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    const at = buttons.indexOf(document.activeElement as HTMLButtonElement);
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
    oncontextmenu={(e) => e.preventDefault()}
    onfocusout={(e) => e.relatedTarget instanceof Node && !box?.contains(e.relatedTarget) && !contextMenu.open?.from?.contains(e.relatedTarget) && closeMenu()}
  >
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
{/if}

<style>
  .cm {
    position: fixed;
    /* Over any window (a right-click in the clue editor). */
    z-index: var(--z-menu);
    min-width: 190px;
    max-width: 320px;
    overflow-y: auto;
    padding: 4px;
    display: flex;
    flex-direction: column;
    background: var(--panel);
    border: 1px solid var(--border);
    border-radius: 8px;
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.45);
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
    white-space: nowrap;
  }
  .label {
    overflow: hidden;
    text-overflow: ellipsis;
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
    white-space: nowrap;
  }
  .detail {
    font-size: 12px;
    line-height: 1.3;
    color: var(--muted);
    /* (It can name a step or a player: a long name with no spaces breaks too, never scrolling the menu sideways.) */
    overflow-wrap: anywhere;
  }
  kbd {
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
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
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
