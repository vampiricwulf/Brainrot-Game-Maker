<!--
  What a board-game round shows (games-maker spec §7.13): the board with its spaces, the players' pieces stepping
  along them, whose turn it is, who is stuck in an off-board zone, and the stats strip. Or a zone's own screen. The
  host's copy takes clicks (a piece selects its player, a space opens its card or, at a fork, is the way to go) and
  drags (a piece onto a space or a zone sends its player there), and the keys: the board is one Tab stop, the arrows go
  to the nearest space that way, and Enter (or Space) opens its card, only once the keys took it there (a click on the
  board leaves the keys where they were: D, a click, then Enter still moves the piece). Shift+F10 opens its menu.
-->
<script lang="ts">
  import { getContext, onDestroy, onMount, tick } from 'svelte';
  import { fade } from '../../lib/motion.svelte';
  import { textOn } from '../../lib/colors';
  import { currentPlayer, HOP_MS, placeTokens, raceWinner, shownSpace, spaceById, spaceToward, waysNow } from '../../lib/boardgame';
  import BoardSpaces from '../../lib/boardgame/BoardSpaces.svelte';
  import type { MediaRole } from '../../lib/mediactl.svelte';
  import { SLIDE_H, type Game, type Session } from '../../lib/model';
  import AvatarToken from '../../lib/rpg/AvatarToken.svelte';
  import SlideView from '../../lib/slide/SlideView.svelte';
  import { nameList } from '../../lib/session';
  import { wornTokens } from '../../lib/tokens';
  import StatsStrip from '../rpg/StatsStrip.svelte';
  import { dropHover, dropTarget } from '../dragdrop.svelte';
  import { boardNow } from './bgops';
  import { winHidden } from '../../lib/hidden';
  import { aboveStrip } from '../stagefit';
  import BoardEditLayer from './BoardEditLayer.svelte';
  import { boardEdit } from './boardedit.svelte';

  let {
    game,
    session,
    role,
    selected = [],
    ontoken,
    onspace,
    onspacecard,
    onzonecard,
  }: {
    game: Game;
    session: Session;
    role: MediaRole;
    /** Host: the selected players (ringed in the host's copy in dual mode, never on stream). */
    selected?: string[];
    /** Host: a token was clicked (no drop), or dragged onto a space or a zone. */
    ontoken?: (playerId: string, to?: { space?: string; zone?: string }) => void;
    /** Host: a space was clicked. */
    onspace?: (spaceId: string) => void;
    /** Host: Enter (or Space) on a space the keys went to: its card. */
    onspacecard?: (spaceId: string) => void;
    /** Host: a zone's label was clicked (no piece in hand): its card (MERGES-3-SPEC §Z.2). */
    onzonecard?: (zoneId: string) => void;
  } = $props();
  const now_ = $derived(boardNow(game, session));
  const round = $derived(now_.round);
  const bs = $derived(now_.bs);
  const audience = $derived(role !== 'mirror');
  const turnId = $derived(bs ? currentPlayer(bs) : undefined);
  const turn = $derived(session.players.find((p) => p.id === turnId));
  const zone = $derived(round?.zones.find((z) => z.id === bs?.zoneShown));
  const bar = $derived(game.theme?.scoreBar ?? 'bottom');

  // Ticks while a move animates, so pieces step space by space.
  let now = $state(Date.now());
  let raf = 0;
  $effect(() => {
    const h = bs?.hop;
    if (!h) return;
    const end = h.at + h.path.length * HOP_MS;
    const tick = () => {
      now = Date.now();
      if (now < end) raf = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(raf);
  });
  onDestroy(() => cancelAnimationFrame(raf));

  /** The height of the label row (whose turn, how to win, zones), and of the stats strip, in stage pixels. */
  let labelsH = $state(0);
  let stripH = $state(0);
  /** The board is scaled into the room the stats strip leaves, so the strip never covers a space (see stagefit.ts). */
  const area = $derived(aboveStrip(bar === 'hidden' ? 0 : stripH, bar));
  /**
   * The board eases into a new fit when the strip changes (a player joins, the strip moves), not as the stage first
   * shows: the strip isn't measured yet then, so it would shrink into place in front of viewers.
   */
  let fitEases = $state(false);
  onMount(() => {
    let raf2 = requestAnimationFrame(() => (raf2 = requestAnimationFrame(() => (fitEases = true))));
    return () => cancelAnimationFrame(raf2);
  });
  /** Room for the label row, in the board's own pixels. */
  const labelRoom = $derived((20 + labelsH + 8) / area.scale);
  /** Along the top, tokens stay below the label row (unless the labels are at the bottom, with the strip at the top). */
  const clearTop = $derived(bar === 'top' ? 8 : labelRoom);
  /** Along the bottom, tokens stay above the edge (or the label row, when the strip is at the top). */
  const clearBottom = $derived(bar === 'top' ? labelRoom : 8);

  /** Each token on the board and where it's drawn (keyed by player, so a move slides from space to space). */
  /** Who won the race, once their piece stands on the finish on screen (raceWinner): the banner says so. */
  const winner = $derived.by(() => {
    const won = round && bs ? raceWinner(round, bs) : undefined;
    if (!won || !bs || shownSpace(bs, won.playerId, now) !== won.space.id) return undefined;
    return session.players.find((p) => p.id === won.playerId);
  });
  const tokens = $derived.by(() => {
    if (!bs || !round) return [];
    const groups = new Map<string, string[]>();
    for (const p of session.players) {
      const s = shownSpace(bs, p.id, now);
      if (s) groups.set(s, [...(groups.get(s) ?? []), p.id]);
    }
    const out: { id: string; x: number; y: number; r: number }[] = [];
    for (const [spaceId, ids] of groups) {
      const sp = spaceById(round, spaceId);
      if (!sp) continue;
      // On a space near the top (boards made before spaces started lower), a token that would slip under the turn
      // banner, the win notes or the stats strip comes down just enough to stay in sight; near the bottom, it goes up
      // above the stats strip; at a side, a crowd moves in. A crowd next to another space keeps off it (smaller tokens).
      // The board itself stays as it is.
      const { r, spots } = placeTokens(
        sp.x,
        sp.y,
        ids.length,
        clearTop,
        SLIDE_H - clearBottom,
        round.spaces.filter((o) => o.id !== sp.id),
      );
      ids.forEach((id, i) => out.push({ id, ...spots[i], r }));
    }
    return out;
  });
  const inZone = (id: string) => session.players.filter((p) => bs?.positions[p.id]?.zone === id);
  /**
   * The spaces to pick now glow: on the host's copy a one-space board's ways too; a fork's for viewers as well (no
   * secret: a secret space glows as the "?" it shows, HOST-UX-SPEC 3.2).
   */
  const mirror = $derived(role === 'mirror');
  const ways = $derived((mirror || bs?.fork) && round && bs ? (waysNow(round, bs)?.ways ?? []) : []);

  const stage = getContext<{ scale: number } | undefined>('stage');
  /** A token being dragged by the host: where it is now on the board. */
  let drag = $state<{ id: string; sx: number; sy: number; ox: number; oy: number; x: number; y: number; moved: boolean } | null>(null);

  function tokenDown(e: PointerEvent, t: { id: string; x: number; y: number }): void {
    if (!ontoken || e.button !== 0) return;
    e.stopPropagation();
    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch {
      // Synthetic pointers can't be captured; the drag still works over the stage.
    }
    drag = { id: t.id, sx: e.clientX, sy: e.clientY, ox: t.x, oy: t.y, x: t.x, y: t.y, moved: false };
  }

  /** The space or zone a dragged token is over. */
  const tokenOver = (e: PointerEvent) => dropTarget(e.clientX, e.clientY, '[data-space], [data-zone]', e.currentTarget as Element);
  const where = (t: HTMLElement | null) => (t?.dataset.space ? { space: t.dataset.space } : t?.dataset.zone ? { zone: t.dataset.zone } : undefined);

  function tokenMove(e: PointerEvent): void {
    if (!drag) return;
    const s = (stage?.scale || 1) * area.scale;
    const moved = drag.moved || Math.abs(e.clientX - drag.sx) + Math.abs(e.clientY - drag.sy) > 4;
    drag = { ...drag, x: Math.round(drag.ox + (e.clientX - drag.sx) / s), y: Math.round(drag.oy + (e.clientY - drag.sy) / s), moved };
    const to = moved ? where(tokenOver(e)) : undefined;
    dropHover.at = to?.space ? `space:${to.space}` : to?.zone ? `zone:${to.zone}` : null;
  }

  /** The browser took the pointer away (a touch gesture, say): the token goes back where it was. */
  function tokenCancel(): void {
    drag = null;
    dropHover.at = null;
  }

  function tokenUp(e: PointerEvent): void {
    const d = drag;
    tokenCancel();
    if (!d) return;
    if (!d.moved) return ontoken?.(d.id);
    // Anywhere else, it goes back where it was.
    const to = where(tokenOver(e));
    if (to) ontoken?.(d.id, to);
  }

  /** A click on a space (the host's copy). */
  function boardClick(e: MouseEvent): void {
    const id = (e.target as HTMLElement).closest<HTMLElement>('[data-space]')?.dataset.space;
    if (id) onspace?.(id);
  }

  /** ✎ Edit board: the host's copy takes the edits (the audience window's never does). */
  const editing = $derived(boardEdit.on && !!onspace);

  // ---------- The keys (the host's copy) ----------
  /** The spaces take the keys: the host's copy, while playing (✎ Edit board has its own). */
  const keyed = $derived(!!onspacecard && !editing && !zone);
  /** The space the keys were last on (Tab comes back to it), else where the turn player stands, else Start. */
  let rover = $state<string | null>(null);
  const tabStop = $derived.by(() => {
    if (!round) return null;
    if (rover && spaceById(round, rover)) return rover;
    const at = turnId ? bs?.positions[turnId]?.space : undefined;
    return at ?? round.start ?? round.spaces[0]?.id ?? null;
  });
  /** The space with the keys got there by the keys (Tab, the arrows), not left there before a click on the board. */
  let byKeys = false;
  let layerEl = $state<HTMLElement>();
  const ARROWS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

  function spaceKey(e: KeyboardEvent): void {
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-space]');
    if (!keyed || !el || !round || e.ctrlKey || e.metaKey || e.altKey) return;
    const d = ARROWS[e.key];
    // (A fork waiting: the arrows pick its way, Play's keys, HOST-UX-SPEC 3.2. They're the board's again once it's picked.)
    if (d && !e.shiftKey && !bs?.fork) {
      // The arrows are the board's here (not the media's ← → seek).
      e.preventDefault();
      e.stopPropagation();
      const from = spaceById(round, el.dataset.space);
      const to = from && spaceToward(round, from, ...d);
      if (!to) return;
      rover = to.id;
      byKeys = true;
      void tick().then(() => layerEl?.querySelector<HTMLElement>(`[data-space="${to.id}"]`)?.focus());
    } else if ((e.key === 'Enter' || e.key === ' ') && !e.shiftKey && byKeys) {
      e.preventDefault();
      e.stopPropagation();
      onspacecard?.(el.dataset.space!);
    }
  }
  /** Tab (or the arrows) brought the keys to a space: Enter opens its card. */
  function spaceFocus(e: FocusEvent): void {
    const id = (e.target as HTMLElement).closest<HTMLElement>('[data-space]')?.dataset.space;
    if (id) rover = id;
  }
  // A Tab onto the board counts as the keys taking it there; any press of the pointer doesn't, and lets the space go.
  function keyDownAnywhere(e: KeyboardEvent): void {
    if (e.key === 'Tab') byKeys = true;
  }
  function pointerDownAnywhere(): void {
    byKeys = false;
    const a = document.activeElement;
    if (a instanceof HTMLElement && a.matches('[data-space]') && layerEl?.contains(a)) a.blur();
  }

  const lit = $derived(dropHover.at?.startsWith('space:') ? dropHover.at.slice(6) : null);
  /** What the last space did, for the line under the banner (bgops spaceLine: viewers' words, set with its step). */
  const said = $derived.by(() => {
    // (No move this turn: what a roll's results came to, for a player in a zone, HOST-UX-SPEC 3.4.)
    const t = bs?.last ? bs.last.said : bs?.said;
    return typeof t === 'string' ? t.trim() : '';
  });
</script>

<svelte:window onkeydowncapture={keyed ? keyDownAnywhere : undefined} onpointerdowncapture={keyed ? pointerDownAnywhere : undefined} />

<div class="bg">
  {#if round && bs}
    <div class="play-area" class:eases={fitEases} style:transform="translate({area.x}px, {area.y}px) scale({area.scale})">
      {#if zone}
        {#key zone.id}
          <div class="layer" in:fade={{ duration: 300 }}>
            <SlideView slide={zone.slide} mode="play" {role} fallbackBg="#2a0845" />
            <div class="zone-players">
              {#each inZone(zone.id) as p (p.id)}
                <div class="tok"><AvatarToken player={p} size={130} worn={wornTokens(game, session, p.id)} /></div>
              {/each}
            </div>
          </div>
        {/key}
      {:else}
        <div
          class="layer"
          class:clickable={!!onspace}
          bind:this={layerEl}
          onclick={onspace ? boardClick : undefined}
          onkeydown={keyed ? spaceKey : undefined}
          onfocusin={keyed ? spaceFocus : undefined}
          role="presentation"
        >
          <SlideView slide={round.slide} mode="play" {role} fallbackBg="#1d5e3a" />
          <BoardSpaces {round} {audience} reveals={session.reveals} marked={ways} {lit} allNames={editing} keys={keyed} {tabStop} />
          {#each tokens as t (t.id)}
            {@const p = session.players.find((x) => x.id === t.id)}
            {@const d = drag?.id === t.id ? drag : null}
            {#if p}
              <div
                class="tok on-board"
                class:current={t.id === turnId}
                class:grab={!!ontoken}
                class:dragging={!!d?.moved}
                class:picked={mirror && selected.includes(p.id)}
                class:drop-on={dropHover.at === `player:${p.id}`}
                style:left="{d ? d.x : t.x}px"
                style:top="{d ? d.y : t.y}px"
                data-player={p.name}
                data-player-id={p.id}
                onpointerdown={(e) => tokenDown(e, t)}
                onpointermove={tokenMove}
                onpointerup={tokenUp}
                onpointercancel={tokenCancel}
                role="presentation"
              >
                <AvatarToken player={p} size={t.r * 2} worn={wornTokens(game, session, p.id)} name={false} />
              </div>
            {/if}
          {/each}
          {#if editing}<BoardEditLayer {game} {session} {round} hide={audience} />{/if}
        </div>
      {/if}
    </div>
    <!-- Whose turn, how to win, who's in a zone: one thin row along the top (the bottom when the stats strip is at the top). -->
    <div class="labels" class:low={bar === 'top'} bind:clientHeight={labelsH}>
      <!-- The banner, and under it what the last space did (HOST-UX-SPEC 3.3): the step's words viewers may read. -->
      <div class="turn-col">
        {#if winner}
          <!-- The race is won (HOST-UX-SPEC 3.2): in the turn banner's place, the winner's colour, while they stand on the
               finish (once their piece is there on screen). -->
          <div class="turn-banner" data-race-won style:background={winner.color} style:color={textOn(winner.color)}>🏁 {winner.name} wins the race</div>
        {:else if turn}
          <!-- (Its sign is how the round moves: 🎲 dice, 🎡 a wheel, none for one space a turn.) -->
          <div class="turn-banner" style:background={turn.color} style:color={textOn(turn.color)}>
            {round.mover.kind === 'dice' ? '🎲 ' : round.mover.kind === 'wheel' ? '🎡 ' : ''}{turn.name}’s turn
          </div>
        {/if}
        {#if said && !editing}<div class="said" data-stage-said>{said}</div>{/if}
      </div>
      <!-- (How to win: shown as the editor's tick says, or the host showed or hid it tonight: hidden.ts.) -->
      {#if round.winNotes?.trim() && !winHidden(session, round)}<div class="win" data-win>🏆 {round.winNotes}</div>{/if}
      <span class="spacer"></span>
      <!-- While the host drags a token in their own copy (dual mode), every zone is there to drop it on. -->
      {#if (round.zones.some((z) => inZone(z.id).length) || (mirror && drag?.moved)) && !zone}
        <div class="zones">
          {#each round.zones as z (z.id)}
            {#if inZone(z.id).length || (mirror && drag?.moved)}
              {@const label = `🌀 ${z.name}${inZone(z.id).length ? `: ${nameList(inZone(z.id).map((p) => p.name))}` : ''}`}
              {#if onzonecard && !boardEdit.on}
                <!-- (The host's: a click with no piece in hand opens its card; a piece let go on it is a drop. No Tab stop:
                     the board stays one, and 📍 Spaces… opens a zone's card from the keyboard. A press doesn't take the
                     keys: in one window a focus ring would show on stream once a key is pressed, and so would a tooltip
                     (no title). While ✎ Edit board is on it is the plain label, as a space's click goes to the editing
                     then.) -->
                <button
                  tabindex="-1"
                  class="zone target"
                  class:drop-on={dropHover.at === `zone:${z.id}`}
                  data-zone={z.id}
                  onmousedown={(e) => e.preventDefault()}
                  onclick={() => !drag && onzonecard(z.id)}>{label}</button
                >
              {:else}
                <div class="zone" class:target={!!ontoken} class:drop-on={dropHover.at === `zone:${z.id}`} data-zone={z.id}>{label}</div>
              {/if}
            {/if}
          {/each}
        </div>
      {/if}
    </div>
    {#if bar !== 'hidden'}
      <div class="strip bar-{bar}" bind:clientHeight={stripH}><StatsStrip {game} {session} players={session.players} host={!!ontoken} /></div>
    {/if}
  {:else}
    <div class="empty">Starting…</div>
  {/if}
</div>

<style>
  .bg,
  .layer {
    position: absolute;
    inset: 0;
    overflow: hidden;
  }
  .bg {
    /* Its own layers: avatars and the strip stay under tool overlays (wheels, pop-ups) and the cover. */
    isolation: isolate;
    background: #000;
  }
  .tok {
    display: flex;
    flex-direction: column;
    align-items: center;
    filter: drop-shadow(0 6px 8px rgba(0, 0, 0, 0.6));
  }
  .on-board {
    position: absolute;
    transform: translate(-50%, -50%);
    transition:
      left 0.3s ease,
      top 0.3s ease;
    z-index: 10;
  }
  .on-board.current {
    z-index: 11;
    filter: drop-shadow(0 0 12px #ffcc00);
  }
  .on-board.grab {
    cursor: grab;
    touch-action: none;
  }
  /* Following the pointer (no easing behind it). */
  .on-board.dragging {
    cursor: grabbing;
    transition: none;
    z-index: 12;
  }
  /* Selected (the host's copy in dual mode only), or what a dragged item would go to. */
  .on-board.picked::before,
  .on-board.drop-on::before {
    content: '';
    position: absolute;
    inset: -10px;
    border-radius: 50%;
    border: 6px solid #ffcc00;
    box-shadow: 0 0 18px #ffcc00;
    pointer-events: none;
  }
  .on-board.drop-on::before {
    border-style: dashed;
    border-color: #fff;
  }
  .layer.clickable :global([data-space]) {
    cursor: pointer;
  }
  /* The board (or a zone's screen), scaled into the room above or below the stats strip. */
  .play-area {
    position: absolute;
    left: 0;
    top: 0;
    width: 1920px;
    height: 1080px;
    transform-origin: 0 0;
    overflow: hidden;
  }
  .play-area.eases {
    transition: transform 0.3s ease;
  }
  /* A zone on screen: its players along the bottom. A crowd (12 tokens are wider than the board) wraps upward. */
  .zone-players {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 60px;
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 16px 40px;
    padding: 0 40px;
  }
  /* Labels over the board never catch clicks meant for the tokens and spaces under them. */
  .labels {
    position: absolute;
    left: 30px;
    right: 30px;
    top: 20px;
    display: flex;
    align-items: flex-start;
    gap: 16px;
    z-index: 20;
    pointer-events: none;
  }
  .labels.low {
    top: auto;
    bottom: 20px;
    align-items: flex-end;
  }
  /* (The line under the banner takes no room in the row: the row's height places the pieces, which mustn't jump.) */
  .turn-col {
    position: relative;
    flex: none;
  }
  /* What the last space did: one short line under the banner (60 characters at most, bgops cutSaid); over it when the
     labels are along the bottom. */
  .said {
    position: absolute;
    left: 0;
    top: calc(100% + 8px);
    max-width: 1100px;
    padding: 4px 16px;
    border-radius: 10px;
    background: rgba(0, 0, 0, 0.78);
    color: #fff;
    font:
      30px 'Anton',
      'Oswald',
      sans-serif;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .labels.low .said {
    top: auto;
    bottom: calc(100% + 8px);
  }
  .turn-banner {
    padding: 4px 20px;
    border-radius: 12px;
    border: 4px solid #000;
    font:
      38px 'Anton',
      'Oswald',
      sans-serif;
    white-space: nowrap;
  }
  .zones {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  /* The host can drop tokens on the zones (the labels row lets every other click through). */
  .zone.target {
    pointer-events: auto;
  }
  .zone.drop-on {
    outline: 5px dashed #ffcc00;
    outline-offset: 3px;
  }
  /* The host's zone label is a button (it opens the zone's card): it looks and wraps as the viewers' label does, with no
     hover change (in one window viewers see it). */
  button.zone {
    white-space: normal;
    text-align: inherit;
  }
  button.zone:hover {
    background: rgba(42, 8, 69, 0.9);
  }
  .zone,
  .win {
    margin: 0;
    padding: 6px 18px;
    border-radius: 12px;
    background: rgba(42, 8, 69, 0.9);
    border: 3px solid #b388ff;
    color: #fff;
    font:
      28px 'Anton',
      'Oswald',
      sans-serif;
  }
  .win {
    align-self: center;
    background: rgba(0, 0, 0, 0.75);
    border-color: #ffcc00;
  }
  .strip {
    position: absolute;
    left: 0;
    right: 0;
    z-index: 30;
  }
  .strip.bar-bottom {
    bottom: 0;
  }
  .strip.bar-top {
    top: 0;
  }
  .empty {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    color: #fff;
    font-size: 60px;
  }
</style>
