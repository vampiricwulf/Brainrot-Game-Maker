<!--
  A score plate's "+N" opened on the host's copy (docs/TOKEN-BANK-SPEC.md, Part B): the rest of that player's tokens,
  the chips their plate has no room for, in the plate's order. Drag one onto another plate (one goes, as a plate chip's
  drag), or click it for its token menu (Give to Bob…). Only what viewers may already see on the plates, never a 🔒 one.
  Drawn in the host panel's tools row, so in one window it stays in the panel, never over the stage viewers see; with
  the audience window, by the "+N" over the host's own copy of the stage. No backdrop: the plates stay live to drop on.
  It follows the plate (ScoreBar keeps `plateMore` current) and closes on Esc, a press outside it (which still does its
  own job), "+N" again, nothing hidden any more, the plates going, the controls hiding, and, in one window, a question
  in the panel's strip (one already asking keeps it shut) or a window over the panel (the 📜 Log: Play closes it).
-->
<script lang="ts">
  import { anchored, type AnchoredOptions } from '../../lib/anchored';
  import { mediaUrls } from '../../lib/media.svelte';
  import { contextMenu, dropMenu, type MenuEntry } from '../../lib/menustate.svelte';
  import type { Game, Session, StatField } from '../../lib/model';
  import { tokenOf } from '../../lib/tokens';
  import type { PlateThing } from '../../lib/toolset';
  import { touchScreen } from '../../lib/touch.svelte';
  import { modalOpen } from '../../lib/modal';
  import { isTextField } from '../../lib/undokeys';
  import { dragDone, itemDrag, plateMore } from '../dragdrop.svelte';
  import { plateWord } from '../flow';

  let {
    game,
    session,
    dual,
    menu,
  }: {
    game: Game;
    session: Session;
    /** The audience window is open: the host's copy of the stage is the host's own, and the list opens by its "+N". */
    dual: boolean;
    /** Player `who`'s token `f`'s menu (the one a right-click on a plate chip gives), asking in the panel's strip. */
    menu: (f: StatField, who: string) => MenuEntry[];
  } = $props();

  const m = $derived(plateMore.now);
  const player = $derived(m ? session.players.find((p) => p.id === m.player) : undefined);
  const heading = $derived(player ? `${player.name}’s other tokens` : '');
  /** One window: from the tools row it's in, inside the panel (scrolling in a short one); else by the "+N". */
  const place = $derived<AnchoredOptions>(dual ? { anchor: m?.anchor, side: 'above', gap: 6 } : { side: 'above', gap: 6, within: '.panel', minHeight: 64 });
  let box = $state<HTMLElement>();

  const close = () => (plateMore.now = null);
  // Here, "+N" opens the list; gone (⛶ Stage only, H), it closes, so it never comes back by itself with the controls.
  $effect(() => {
    plateMore.shown = true;
    return () => {
      plateMore.shown = false;
      plateMore.now = null;
    };
  });
  /** A line's token as the show has it (its name, emoji, picture), when it's a token. */
  const fieldOf = (t: PlateThing): StatField | undefined => (t.kind === 'token' ? tokenOf(game, session, t.id) : undefined);
  /** A token's tooltip: "🎟 Tickets 3" (one of a kind: no count). */
  const tip = (f: StatField, t: PlateThing): string =>
    [f.symbol, f.name, t.kind === 'token' && !t.unique ? t.n.toLocaleString() : ''].filter(Boolean).join(' ');

  /** A press outside it closes it, and still does its own job; a press in the open menu, or on a "+N" (its click decides), doesn't. */
  function pressed(e: PointerEvent): void {
    if (!plateMore.now) return;
    const t = e.target instanceof Element ? e.target : null;
    if (t && (box?.contains(t) || t.closest('.cm, [data-plate-more]'))) return;
    close();
  }
  /**
   * Esc closes it and nothing else (a menu open from it closes first; a box being typed in keeps its Esc; a use:modal
   * window opened over it, by a key, takes the Esc; one over the panel in one window closes it first).
   */
  function key(e: KeyboardEvent): void {
    if (e.key !== 'Escape' || !plateMore.now || contextMenu.open || modalOpen() || isTextField(e.target)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    close();
  }
</script>

<svelte:window onpointerdowncapture={pressed} onkeydowncapture={key} />

{#if m && player}
  <div class="pm" role="dialog" aria-label={heading} data-plate-more-list={m.player} bind:this={box} use:anchored={place}>
    <div class="head">
      <strong class="title">{heading}</strong>
      <button class="ghost x" title="Close (Esc)" aria-label="Close" onclick={close}>✕</button>
    </div>
    <p class="muted how">{touchScreen.on ? 'Tap one for Give to…' : 'Drag one onto a plate, or click it for Give to…'}</p>
    <ul>
      {#each m.things as t (t.id)}
        {@const f = fieldOf(t)}
        <li>
          {#if f && t.kind === 'token'}
            {@const pic = f.icon ? mediaUrls[f.icon] : undefined}
            <button
              class="line"
              draggable="true"
              data-plate-more-line
              data-token={t.id}
              title={tip(f, t)}
              ondragstart={(e) => {
                e.dataTransfer?.setData('text/plain', t.what);
                if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move';
                itemDrag.now = { from: m.player, entryId: t.id, n: 1 };
              }}
              ondragend={dragDone}
              onclick={(e) => dropMenu(e, menu(f, m.player))}
              >{#if pic}<img src={pic} alt="" draggable="false" />{:else if f.symbol}<span class="sym">{f.symbol}</span>{/if}<span class="nm">{f.name}</span
              >{#if !t.unique}<span class="n">{t.n.toLocaleString()}</span>{/if}</button
            >
          {:else}
            <!-- (A ticked Yes/no stat, or a headline round's score: shown, not handed on.) -->
            <span class="line off" data-plate-more-line><span class="nm">{plateWord(t)}</span></span>
          {/if}
        </li>
      {/each}
    </ul>
  </div>
{/if}

<style>
  .pm {
    width: 260px;
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 10px;
    box-sizing: border-box;
    background: var(--panel);
    border: 1px solid var(--border);
    border-radius: 8px;
    box-shadow: 0 10px 30px rgba(0, 0, 0, 0.5);
    overflow: auto;
    max-height: 60vh;
  }
  .pm > * {
    flex-shrink: 0;
  }
  .head {
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .title {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .x {
    padding: 2px 8px;
  }
  .how {
    margin: 0;
    font-size: 0.85em;
  }
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .line {
    width: 100%;
    box-sizing: border-box;
    display: flex;
    align-items: center;
    gap: 6px;
    min-height: 26px;
    padding: 2px 8px;
    text-align: left;
  }
  button.line {
    cursor: grab;
  }
  .line.off {
    opacity: 0.6;
    border: 1px dashed var(--border);
    border-radius: 6px;
  }
  .nm {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .n {
    font-variant-numeric: tabular-nums;
    font-weight: 700;
  }
  .line img {
    width: 20px;
    height: 20px;
    object-fit: contain;
  }
  /* A touch screen (no mouse): each line at least 32px to tap. */
  @media (hover: none) {
    .line,
    .x {
      min-height: 32px;
    }
  }
</style>
