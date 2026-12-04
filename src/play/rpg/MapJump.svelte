<!--
  The host's full map (J, or ⤢ on the minimap): every map of the world, big. Pick a screen to see it, then move the
  party (or only the selected players, or another party) there. Double-click a screen to move the party at once,
  right-click it to choose who goes, or drag a screen's players onto another. Opened to send some players (from their
  menu), it moves those instead.
-->
<script lang="ts">
  import { modal } from '../../lib/modal';
  import { getContext, tick, untrack } from 'svelte';
  import { hint, toast } from '../../lib/app.svelte';
  import { showMenu } from '../../lib/menustate.svelte';
  import type { Game, Screen, ScreenRef, Session, World, WorldState } from '../../lib/model';
  import { activeParty, findIn, focusRef, moveTo, screenElements, screenSlide } from '../../lib/rpg';
  import { objectSeen } from '../../lib/hidden';
  import SlideView from '../../lib/slide/SlideView.svelte';
  import { nameList } from '../../lib/session';
  import { logged } from '../../lib/toolset';
  import { moveChoices, sendPartiesOn, START_FIRST } from './hostops';
  import MapView from './MapView.svelte';
  import { PANEL_AREA, type PanelPlace } from '../host/panelarea';

  let {
    game,
    session,
    world,
    st,
    selected,
    send = null,
    stays = '',
    onclose,
  }: {
    game: Game;
    session: Session;
    world: World;
    st: WorldState;
    selected: string[];
    /** Opened to send these players somewhere (their name for the buttons), instead of the party. */
    send?: { players: string[]; label: string } | null;
    /** What stays behind when some players go, not the whole party (the objects selected: "Sword stays on Start"). */
    stays?: string;
    onclose: () => void;
  } = $props();

  // One window: over the host panel only (it waits for the panel's box), never the stage viewers see: the host's map
  // names screens nobody has found yet.
  const place = getContext<PanelPlace | undefined>(PANEL_AREA);
  const at = $derived(place?.() ?? { dual: true, box: null });
  const area = $derived(at.dual ? null : at.box);

  const here = $derived(focusRef(st));
  // Opens on the party's map; the tabs change it from there.
  let mapId = $state(untrack(() => focusRef(st)?.map ?? world.maps[0]?.id));
  let picked = $state<ScreenRef | null>(null);
  const found = $derived(picked ? findIn(world, picked) : null);
  const party = $derived(activeParty(st));
  /** Who the main button and a double-click move: the players it was opened for, else the followed party. */
  const who = $derived(send?.label ?? party?.name ?? 'the party');
  const there = $derived(found ? session.players.filter((p) => st.positions[p.id]?.screen === found.screen.id) : []);
  let lastClick = { id: '', at: 0 };

  let boxW = $state(0);
  const scale = $derived(boxW / 1920 || 0.2);

  function pick(ref: ScreenRef): void {
    const now = Date.now();
    const again = lastClick.id === ref.screen && now - lastClick.at < 400;
    lastClick = { id: ref.screen, at: now };
    picked = ref;
    if (again) go(send?.players, send?.label);
  }

  /** Right-click a screen: choose who goes there. */
  function menu(e: MouseEvent, ref: ScreenRef, screen: Screen): void {
    picked = ref;
    showMenu(e, [
      { heading: screen.name },
      ...(send ? [{ label: `📍 Move ${send.label} here`, onclick: () => go(send.players, send.label) }, { sep: true as const }] : []),
      ...moveChoices(session, st, selected, go),
    ]);
  }

  /** The players on a screen were dragged onto another: every party there goes (all the dots dragged). */
  function moveDots(from: ScreenRef, to: ScreenRef): void {
    const text = sendPartiesOn(game, session, from, to);
    // (Under the title card: a hint, gone once the round starts.)
    if (text) (text === START_FIRST ? hint : toast)(text);
  }

  /**
   * Opened, or on the party's map's tab: the party's screen in sight in the map's box, which scrolls (a 3 × 3 map is
   * taller than the box in one window, and the party may be on its bottom row). Only the box moves, never the panel or
   * the stage. (Not again as the party moves: a drag of their dots leaves the map where it is.)
   */
  async function showHere(grid: HTMLElement, map: string | undefined): Promise<void> {
    // (Once the map's tab has drawn its screens.)
    await tick();
    const at = untrack(() => here);
    if (!at || at.map !== map) return;
    const cell = grid.querySelector<HTMLElement>(`[data-screen="${at.screen}"]`);
    if (!cell) return;
    const g = grid.getBoundingClientRect();
    const c = cell.getBoundingClientRect();
    if (c.bottom > g.bottom) grid.scrollTop += Math.min(c.bottom - g.bottom, c.top - g.top);
    else if (c.top < g.top) grid.scrollTop += c.top - g.top;
    if (c.right > g.right) grid.scrollLeft += Math.min(c.right - g.right, c.left - g.left);
    else if (c.left < g.left) grid.scrollLeft += c.left - g.left;
  }

  /** Move the party (or these players) to the picked screen, then close. */
  function go(players?: string[], label?: string): void {
    // (Not under the round's title card: nobody would see them move.)
    if (session.intro) return void hint(START_FIRST);
    if (!picked || !found) return;
    const to = picked;
    const who = players ?? party?.members ?? [];
    if (!who.length) return void toast('Nobody to move');
    logged(session, `${label ?? party?.name ?? 'Party'} to ${found.screen.name}`, () =>
      moveTo(game, st, world, to, { players: players, reveals: session.reveals }),
    );
    toast(`${label ?? party?.name ?? 'Party'} → ${found.screen.name}${players && stays ? ` · ${stays}` : ''}`);
    onclose();
  }
</script>

<svelte:window
  onkeydown={(e) => {
    if (e.key === 'Escape' || (e.key.toLowerCase() === 'j' && !(e.target as HTMLElement).closest('input, textarea, select'))) {
      e.stopImmediatePropagation();
      e.preventDefault();
      onclose();
    }
  }}
/>

{#if at.dual || area}
  <div
    class="backdrop"
    class:in-panel={!!area}
    style:top={area ? `${area.top}px` : undefined}
    style:left={area ? `${area.left}px` : undefined}
    style:width={area ? `${area.width}px` : undefined}
    style:height={area ? `${area.height}px` : undefined}
    role="presentation"
    onclick={(e) => e.target === e.currentTarget && onclose()}
  >
    <div class="modal" role="dialog" aria-label="Full map" use:modal>
      <div class="row head">
        <b class="modal-title">🗺️ Jump to a screen</b>
        <div class="tabs" role="tablist" aria-label="Maps">
          {#each world.maps as m (m.id)}
            <button role="tab" aria-selected={m.id === mapId} class:on={m.id === mapId} onclick={() => (mapId = m.id)}>
              {m.name}{m.id === here?.map ? ' •' : ''}
            </button>
          {/each}
        </div>
        <button class="ghost modal-x" onclick={onclose} aria-label="Close" title="Close (Esc / J)">✕</button>
        <!-- On a line of its own under the title, so the ✕ stays at the top right however narrow the window. -->
        <span class="muted small hint">
          {send ? `Sending ${send.label}: click a screen, then Move.` : 'Click a screen, then choose who goes.'} Double-click to move {who} there.
        </span>
      </div>
      <div class="body">
        <div class="grid" {@attach (grid) => void showHere(grid, mapId)}>
          <MapView
            {world}
            {st}
            players={session.players}
            audience={false}
            focus={here}
            only={mapId}
            big
            {picked}
            onpick={pick}
            onmenu={menu}
            onmove={moveDots}
          />
        </div>
        <aside class="side">
          {#if found && picked}
            <div class="preview" bind:clientWidth={boxW} style:height="{1080 * scale}px">
              <div class="slide" style:transform="scale({scale})">
                <SlideView
                  slide={{ ...screenSlide(st, found.screen), elements: screenElements(st, found.screen, false, objectSeen(session, world.id)) }}
                  mode="edit"
                  fallbackBg="#2f6b3a"
                />
              </div>
            </div>
            <b>{found.map.name} · {found.screen.name}</b>
            <span class="muted small">
              {st.knowledge[found.screen.id] === 'visited'
                ? 'Visited'
                : st.knowledge[found.screen.id] === 'discovered'
                  ? 'Discovered, not visited'
                  : 'Not discovered yet'}
              {#if there.length}· here: {nameList(there.map((p) => p.name))}{/if}
            </span>
            {#if found.screen.hostNotes}<span class="notes">📝 {found.screen.hostNotes}</span>{/if}
            {#if send}
              <button onclick={() => go(send.players, send.label)}>📍 Move {send.label} here</button>
            {:else}
              <button onclick={() => go()}>📍 Move {party?.name ?? 'party'} here</button>
              {#if selected.length}
                <button onclick={() => go(selected, `${selected.length} selected`)}>Only the selected ({selected.length})</button>
              {/if}
              {#each st.parties.filter((pt) => pt.id !== party?.id) as pt (pt.id)}
                <button onclick={() => go(pt.members, pt.name)}>📍 Move {pt.name} here</button>
              {/each}
              {#if st.parties.length > 1}
                <button
                  onclick={() =>
                    go(
                      session.players.map((p) => p.id),
                      'Everyone',
                    )}>Everyone here</button
                >
              {/if}
            {/if}
          {:else}
            <p class="muted small">
              Pick a screen on the map{send ? ` to send ${send.label} there` : ''}. The yellow outline is where {party?.name ?? 'the party'} is now; faded screens
              aren’t discovered yet.
            </p>
          {/if}
        </aside>
      </div>
    </div>
  </div>
{/if}

<style>
  .backdrop {
    position: fixed;
    inset: 0;
    z-index: 150;
    background: rgba(0, 0, 0, 0.6);
    display: grid;
    /* One cell the size of the window (not of what's in it: a big map would push the dialog off screen). */
    grid-template: minmax(0, 1fr) / minmax(0, 1fr);
    place-items: center;
    padding: 16px;
  }
  /* Over the host panel: the screen's card beside the map, as over the stage, where there's room (the panel under the
     stage); under it where there isn't (beside the stage the panel is narrow). */
  .backdrop.in-panel {
    inset: auto;
    padding: 8px;
  }
  .in-panel .modal {
    container: mapjump / inline-size;
  }
  @container mapjump (width < 700px) {
    .in-panel .body {
      flex-direction: column;
      overflow: auto;
    }
    .in-panel .grid {
      flex: none;
      max-height: 70%;
    }
    .in-panel .side {
      width: auto;
      flex-shrink: 0;
      overflow: visible;
    }
  }
  .modal {
    width: min(1500px, 100%);
    height: min(900px, 100%);
    min-width: 0;
    min-height: 0;
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 12px;
    background: var(--panel);
    border: 1px solid var(--border);
    border-radius: 10px;
  }
  .row {
    display: flex;
    gap: 8px;
    align-items: center;
    flex-wrap: wrap;
  }
  .tabs {
    display: flex;
    gap: 4px;
    flex-wrap: wrap;
  }
  .head .modal-x {
    margin-left: auto;
  }
  .head .hint {
    flex-basis: 100%;
  }
  .body {
    flex: 1;
    min-height: 0;
    display: flex;
    gap: 12px;
  }
  .grid {
    flex: 1;
    min-width: 0;
    overflow: auto;
  }
  .side {
    width: 340px;
    flex-shrink: 0;
    display: flex;
    flex-direction: column;
    gap: 6px;
    overflow: auto;
  }
  .preview {
    position: relative;
    width: 100%;
    overflow: hidden;
    border-radius: 6px;
    border: 1px solid var(--border);
  }
  .slide {
    position: absolute;
    left: 0;
    top: 0;
    width: 1920px;
    height: 1080px;
    transform-origin: 0 0;
  }
  .notes {
    background: var(--panel-2);
    padding: 2px 8px;
    border-radius: 6px;
    font-size: 12px;
  }
  .small {
    font-size: 12px;
  }
</style>
