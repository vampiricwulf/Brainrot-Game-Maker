<!--
  What an RPG round shows (games-maker spec §10): the focused screen (or a 2×2 split view of every party), avatars,
  the stats strip and the map overlay, with a flip-screen transition when the party moves. The host's copy can click
  objects (Shift+click selects them) and drag avatars and objects, the selected ones together (avatars to another
  screen or party too), or drag a box on a screen to select the players and things inside it; viewers never get secret
  objects, hotspots or host notes drawn.
-->
<script lang="ts">
  import { getContext, onDestroy, onMount } from 'svelte';
  import { app } from '../../lib/app.svelte';
  import { caughtBy, type Catchable } from '../../lib/layers';
  import { STILL_PX } from '../../lib/longpress';
  import { fade, fly } from '../../lib/motion.svelte';
  import type { MediaRole } from '../../lib/mediactl.svelte';
  import type { LiveMusic } from '../../lib/live';
  import { mediaUrls } from '../../lib/media.svelte';
  import { isRpg, SLIDE_H, SLIDE_W, type Game, type Position, type Screen, type ScreenRef, type Session, type SlideElement } from '../../lib/model';
  import SlideView from '../../lib/slide/SlideView.svelte';
  import AvatarToken from '../../lib/rpg/AvatarToken.svelte';
  import {
    activeParty,
    DIR_VEC,
    findIn,
    focusRef,
    musicAt,
    neverShown,
    occupiedScreens,
    screenElements,
    screenSlide,
    screenStage,
    worldById,
  } from '../../lib/rpg';
  import { objectSeen } from '../../lib/hidden';
  import { wornTokens } from '../../lib/tokens';
  import { boxNext, dragGhost, dropHover, dropTarget } from '../dragdrop.svelte';
  import {
    avatarRange,
    avatarSpot,
    fillsScreen,
    groupDelta,
    objectName,
    objectRange,
    wayOffEdge,
    type AvatarDrop,
    type BandPick,
    type GroupItem,
  } from './hostops';
  import MapView from './MapView.svelte';
  import MusicPlayer from './MusicPlayer.svelte';
  import StatsStrip from './StatsStrip.svelte';
  import { aboveStrip } from '../stagefit';
  import { textOn } from '../../lib/colors';
  import { rpgTurns, whosUp } from '../../lib/picker';

  let {
    game,
    session,
    role,
    selected = [],
    selectedObjects = [],
    onobject,
    onavatar,
    onobjectmove,
    onpickup,
    ongroupmove,
    onband,
    music: musicSet,
  }: {
    game: Game;
    session: Session;
    role: MediaRole;
    /** What the host set for the music in Playing now (Live.music): paused, how loud, a track silenced. */
    music?: LiveMusic;
    /** Host: the selected players (ringed in the host's copy in dual mode, never on stream). */
    selected?: string[];
    /** Host: the objects selected on the stage (Shift/Ctrl+click), ringed in the host's copy. */
    selectedObjects?: string[];
    /** Host: an object on the stage was clicked (`toggle`: with Shift or Ctrl, in or out of the selection). */
    onobject?: (elId: string, toggle?: boolean) => void;
    /** Host: an avatar was dragged somewhere (a spot, another screen, a party), or clicked (no drop). */
    onavatar?: (playerId: string, drop?: AvatarDrop) => void;
    /** Host: an object was dragged to a new spot on its screen. */
    onobjectmove?: (elId: string, at: { x: number; y: number }) => void;
    /** Host: a pile of tokens was dropped on a player (they pick it up). */
    onpickup?: (elId: string, playerId: string) => void;
    /** Host: selected players and objects were dragged together to new spots on their screen (by id). */
    ongroupmove?: (players: Record<string, { x: number; y: number }>, objects: Record<string, { x: number; y: number }>) => void;
    /** Host: a box drawn on a screen, as it's drawn and when let go (a click on an empty spot: an empty one). */
    onband?: (b: BandPick) => void;
  } = $props();

  const round = $derived.by(() => {
    const r = game.rounds[session.currentRound];
    return isRpg(r) ? r : undefined;
  });
  const world = $derived(worldById(game, round?.world));
  const st = $derived(world ? session.worlds?.[world.id] : undefined);
  /** How the world's objects are seen now (what the host showed: Session.reveals, hidden.ts). */
  const seen = $derived(objectSeen(session, world?.id ?? ''));
  /** The host's copy (dual mode) sees secret objects faded; everyone else (viewers, single window) never sees them. */
  const hostCopy = $derived(role === 'mirror');
  /**
   * The host's stage takes the keys only from Tab: a press on the screen gives them back to what had them (so no ring
   * goes round the stage on stream once a key is pressed after a click).
   */
  let pressing = false;
  /** What had the keys before a press on the screen took them (null: nothing did). */
  let giveBack: HTMLElement | null | undefined;
  function stageFocus(e: FocusEvent): void {
    if (pressing && e.target === e.currentTarget) giveBack = e.relatedTarget instanceof HTMLElement ? e.relatedTarget : null;
  }
  /** The press is over (a drag too): the keys go back. (Not during it: that would end a drag that just began.) */
  function pressDone(): void {
    pressing = false;
    if (giveBack === undefined) return;
    const to = giveBack;
    giveBack = undefined;
    if (document.activeElement !== rpgEl) return;
    if (to?.isConnected) to.focus({ preventScroll: true });
    else rpgEl?.blur();
  }
  const panes = $derived.by((): ScreenRef[] => {
    if (!st) return [];
    if (st.split) return occupiedScreens(st).slice(0, 4);
    const f = focusRef(st);
    return f ? [f] : [];
  });
  const split = $derived(panes.length > 1);
  const party = $derived(st ? activeParty(st) : undefined);
  const stripPlayers = $derived(session.players.length > 12 && party ? session.players.filter((p) => party.members.includes(p.id)) : session.players);
  const bar = $derived(game.theme?.scoreBar ?? 'bottom');
  const placeCaption = $derived(!!game.settings.stream?.placeCaption);
  /** Whose turn it is, in an adventure that takes turns (HOST-UX-SPEC 3.4): “Cat’s turn” at the stage's top. */
  const turn = $derived(rpgTurns(game, session) ? session.players.find((p) => p.id === whosUp(game, session)) : undefined);
  /** The track playing now (the first pane's screen's, else its map's): the host works it out the same way. */
  const music = $derived(musicAt(game, session));

  /** Split view: each screen at half size, in a 2×2 grid; two side by side in the middle, a third centred below. */
  function paneAt(i: number, n: number): string {
    const x = n === 3 && i === 2 ? 25 : (i % 2) * 50;
    const y = n === 2 ? 25 : Math.floor(i / 2) * 50;
    return `translate(${x}%, ${y}%) scale(0.5)`;
  }

  /** Where the incoming screen slides in from (the flip-screen effect), by the direction of the last move. */
  function enter(node: Element, { map }: { map: string }) {
    const m = world?.maps.find((x) => x.id === map);
    const dir = st?.lastMove?.dir;
    if (m?.transition === 'cut' || !st?.lastMove || Date.now() - st.lastMove.at > 1500) return { duration: 0 };
    if (m?.transition === 'fade' || dir === 'warp' || !dir) return fade(node, { duration: 350 });
    const [dx, dy] = DIR_VEC[dir];
    return fly(node, { x: dx * SLIDE_W, y: dy * SLIDE_H, duration: 450, opacity: 1 });
  }

  const stage = getContext<{ scale: number } | undefined>('stage');
  /** The stage, and its stats strip (a dropped avatar stays clear of it). */
  let rpgEl = $state<HTMLElement>();
  let stripEl = $state<HTMLElement>();
  /** The strip's height: the screens are scaled into the room above (or below) it, so it never covers them. */
  let stripH = $state(0);
  const area = $derived(aboveStrip(bar === 'hidden' ? 0 : stripH, bar));
  /**
   * The screens ease into a new fit when the strip changes (a player joins, the strip moves), not as the stage first
   * shows: the strip isn't measured yet then, so they'd shrink into place in front of viewers (and under a first drag).
   */
  let fitEases = $state(false);
  onMount(() => {
    let raf = requestAnimationFrame(() => (raf = requestAnimationFrame(() => (fitEases = true))));
    return () => cancelAnimationFrame(raf);
  });
  // Leaving the round mid-drag leaves nothing lit up or following the pointer.
  onDestroy(() => {
    dragGhost.now = null;
    dropHover.at = null;
    boxNext.on = false;
    clearTimeout(flashTimer);
    removeEventListener('keyup', altUp, true);
  });

  /** The dragged thing keeps the pointer, even over the host panel (a screen on the minimap, a party's chip). */
  function capture(e: PointerEvent): void {
    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch {
      // Synthetic pointers can't be captured; the drag still works over the stage.
    }
  }

  /** Where the pointer has taken something dragged from (ox, oy) on its screen: split view draws each screen at half size. */
  function dragged<T extends { sx: number; sy: number; ox: number; oy: number; x: number; y: number; moved: boolean }>(d: T, e: PointerEvent): T {
    const s = (stage?.scale || 1) * area.scale * (split ? 0.5 : 1);
    const moved = d.moved || Math.abs(e.clientX - d.sx) + Math.abs(e.clientY - d.sy) > 4;
    return { ...d, x: Math.round(d.ox + (e.clientX - d.sx) / s), y: Math.round(d.oy + (e.clientY - d.sy) / s), moved };
  }

  /**
   * What the host is dragging (an avatar or an object), where it is now on its screen, and what goes with it: pressed
   * while it's selected, the rest of the selection on its screen (players and objects) moves with it by as much.
   * `pick`: a pile of tokens dragged on its own, which can be dropped on a player.
   */
  type Drag = {
    kind: 'avatar' | 'object';
    id: string;
    sx: number;
    sy: number;
    ox: number;
    oy: number;
    x: number;
    y: number;
    moved: boolean;
    pick: boolean;
    players: string[];
    objects: string[];
  };
  let drag = $state<Drag | null>(null);
  /** How far the dragged things have gone (the same for each of them). */
  const dx = $derived(drag ? drag.x - drag.ox : 0);
  const dy = $derived(drag ? drag.y - drag.oy : 0);
  const groupOf = (d: Drag) => d.players.length + d.objects.length;

  /**
   * The selected players and objects on the stage, when the thing pressed is one of them (else just it): in split view,
   * the ones on the other panes' screens too (each moves on its own screen, by as much).
   */
  function withGroup(kind: 'avatar' | 'object', id: string): { players: string[]; objects: string[] } {
    const inSel = kind === 'avatar' ? selected.includes(id) : selectedObjects.includes(id);
    if (!inSel) return kind === 'avatar' ? { players: [id], objects: [] } : { players: [], objects: [id] };
    const shown = new Set(panes.map((r) => r.screen));
    const players = selected.filter((p) => shown.has(st?.positions[p]?.screen ?? '') && !st?.positions[p].hidden);
    // (Not one that can't move: 🔒 locked, or as big as its screen. It stays, as a locked item does in the editors.)
    return { players, objects: selectedObjects.filter((o) => movable(stageObject(o)?.el)) };
  }
  const movable = (el: SlideElement | undefined) => !!el && !el.locked && !fillsScreen(el);

  function avatarDown(e: PointerEvent, id: string, pos: Position): void {
    if (!onavatar || e.button !== 0) return;
    e.stopPropagation();
    // Alt (or the menu's ▭ Select in a box): a box, even from a player. (A click is still a click on them.)
    if ((e.altKey || boxNext.on) && boxOK(e) && pressOn(e, { kind: 'avatar', id })) return;
    capture(e);
    drag = {
      kind: 'avatar',
      id,
      sx: e.clientX,
      sy: e.clientY,
      ox: pos.x,
      oy: pos.y,
      x: pos.x,
      y: pos.y,
      moved: false,
      pick: false,
      ...withGroup('avatar', id),
    };
  }

  /** What a dragged avatar is over: a screen (on a map, or another split-view pane) or a party chip, else its own pane. */
  const avatarOver = (e: PointerEvent) => dropTarget(e.clientX, e.clientY, '[data-screen], [data-party]', e.currentTarget as Element);

  function avatarMove(e: PointerEvent): void {
    if (drag?.kind !== 'avatar') return;
    drag = dragged(drag, e);
    if (!drag.moved) return;
    const t = avatarOver(e);
    const screen = t?.dataset.screen;
    dropHover.at = t?.dataset.party ? `party:${t.dataset.party}` : screen && screen !== st?.positions[drag.id]?.screen ? `screen:${screen}` : null;
    // Off the stage (over the host panel): a copy follows the pointer.
    const r = rpgEl?.getBoundingClientRect();
    const off = !!r && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom);
    const player = session.players.find((p) => p.id === drag?.id);
    dragGhost.now = off && player ? { x: e.clientX, y: e.clientY, player } : null;
  }

  /** The browser took the pointer away (a touch gesture, say): what was dragged goes back where it was. */
  function dragCancel(): void {
    drag = null;
    dropHover.at = null;
    dragGhost.now = null;
  }

  function avatarUp(e: PointerEvent): void {
    const d = drag?.kind === 'avatar' ? drag : null;
    dragCancel();
    const pos = d && st?.positions[d.id];
    if (!d || !pos || !world) return;
    if (!d.moved) return onavatar?.(d.id);
    // Onto a party, another screen or through a way out, the selected players go with it (objects stay on their screen).
    const t = avatarOver(e);
    if (t?.dataset.party) return onavatar?.(d.id, { party: t.dataset.party });
    const screen = t?.dataset.screen;
    const pane = t?.classList.contains('pane');
    if (t && screen && screen !== pos.screen) {
      const to = { map: t.dataset.map!, screen };
      // On another split-view pane: where it was dropped there.
      if (!pane) return onavatar?.(d.id, { to });
      const r = t.getBoundingClientRect();
      return onavatar?.(d.id, { to, at: spotOn(t, ((e.clientX - r.left) / r.width) * SLIDE_W, ((e.clientY - r.top) / r.height) * SLIDE_H) });
    }
    // Its own screen on a map, or far from the stage over nothing it can go to: it goes back where it was.
    const near = d.x > -SLIDE_W / 4 && d.x < SLIDE_W * 1.25 && d.y > -SLIDE_H / 4 && d.y < SLIDE_H * 1.25;
    if ((t && screen && !pane) || !near) return;
    // Just past an edge of its screen: through the way out there, like the pad. Where there's none, it stays inside.
    const way = wayOffEdge(world, pos, d.x, d.y);
    const paneEl = (e.currentTarget as HTMLElement).closest('.pane');
    if (way) return onavatar?.(d.id, way);
    if (groupOf(d) > 1) return groupDrop(d);
    onavatar?.(d.id, { spot: spotOn(paneEl, d.x, d.y) });
  }

  /** The stats strip's edges in a pane's own 1920×1080 (in split view it only covers the panes along it). */
  function stripBounds(pane: Element | null): { top: number; bottom: number } {
    const r = pane?.getBoundingClientRect();
    const s = stripEl?.getBoundingClientRect();
    if (!r?.height || !s?.height) return { top: 0, bottom: SLIDE_H };
    const k = SLIDE_H / r.height;
    return bar === 'top' ? { top: Math.max(0, (s.bottom - r.top) * k), bottom: SLIDE_H } : { top: 0, bottom: Math.min(SLIDE_H, (s.top - r.top) * k) };
  }

  /** Where an avatar dropped at (x, y) on a pane's screen stands: all of it on the screen, clear of the stats strip. */
  function spotOn(pane: Element | null, x: number, y: number): { x: number; y: number } {
    const b = stripBounds(pane);
    return avatarSpot(x, y, b.top, b.bottom);
  }

  /**
   * A screen's objects on this stage: the host's copy has every one (the hidden faded); viewers' (one window: the host's
   * stage too) has what they see, and a hidden one under its numbered card or blur (screenStage).
   */
  const paneElements = (screen: Screen): SlideElement[] => (hostCopy ? screenElements(st, screen, false, seen) : screenStage(st, screen, seen));

  /** The objects on the stage now (where they stand, and their size), by id, and the screen each is on. */
  function stageObject(id: string): { el: SlideElement; screen: string } | undefined {
    for (const ref of panes) {
      const found = world && findIn(world, ref);
      const el = found ? paneElements(found.screen).find((x) => x.id === id) : undefined;
      if (el) return { el, screen: ref.screen };
    }
    return undefined;
  }

  /** The pane showing a screen. */
  const paneOf = (screen: string) => rpgEl?.querySelector(`.pane[data-screen="${CSS.escape(screen)}"]`) ?? null;

  /**
   * A group dropped: each moves by as much as the others on its own screen (in split view, the panes' screens), as far
   * as keeps all of them on their screens (the avatars clear of the stats strip), so the group keeps its shape.
   */
  function groupDrop(d: Drag): void {
    const items: { id: string; player: boolean; at: GroupItem }[] = [];
    for (const id of d.players) {
      const p = st?.positions[id];
      const b = p && stripBounds(paneOf(p.screen));
      if (p && b) items.push({ id, player: true, at: avatarRange(p.x, p.y, b.top, b.bottom) });
    }
    for (const id of d.objects) {
      const el = stageObject(id)?.el;
      if (el) items.push({ id, player: false, at: objectRange(el.x, el.y, el.w, el.h) });
    }
    const g = groupDelta(
      items.map((i) => i.at),
      d.x - d.ox,
      d.y - d.oy,
    );
    const players: Record<string, { x: number; y: number }> = {};
    const objects: Record<string, { x: number; y: number }> = {};
    for (const i of items) (i.player ? players : objects)[i.id] = { x: i.at.x + g.dx, y: i.at.y + g.dy };
    ongroupmove?.(players, objects);
  }

  function objDown(e: PointerEvent, el: SlideElement): void {
    e.stopPropagation();
    if (e.button !== 0) return;
    // Alt, the menu's ▭ Select in a box, or an object that doesn't move (🔒 locked, or as big as its screen): a box, as
    // on an empty spot. A click still opens its card (Shift or Ctrl: in or out of the selection).
    if ((!movable(el) || ((e.altKey || boxNext.on) && boxOK(e))) && pressOn(e, { kind: 'object', id: el.id })) return;
    capture(e);
    const group = withGroup('object', el.id);
    const pick = !!onpickup && el.role?.class === 'item' && group.players.length + group.objects.length === 1;
    drag = { kind: 'object', id: el.id, sx: e.clientX, sy: e.clientY, ox: el.x, oy: el.y, x: el.x, y: el.y, moved: false, pick, ...group };
  }

  /** The player a dragged pile of tokens is over (their avatar, or their card on the stats strip). */
  const pickerOver = (e: PointerEvent) =>
    drag?.pick ? dropTarget(e.clientX, e.clientY, '[data-player-id]', e.currentTarget as Element)?.dataset.playerId : undefined;

  function objMove(e: PointerEvent): void {
    if (drag?.kind !== 'object') return;
    drag = dragged(drag, e);
    const on = drag.moved ? pickerOver(e) : undefined;
    dropHover.at = on ? `player:${on}` : null;
  }
  function objUp(e: PointerEvent): void {
    const d = drag?.kind === 'object' ? drag : null;
    const on = d?.moved ? pickerOver(e) : undefined;
    dragCancel();
    if (!d) return;
    if (on && onpickup) onpickup(d.id, on);
    else if (d.moved && groupOf(d) > 1) groupDrop(d);
    else if (d.moved && onobjectmove) {
      // On its own, kept on its screen the same way.
      const el = stageObject(d.id)?.el;
      const g = el ? groupDelta([objectRange(d.ox, d.oy, el.w, el.h)], d.x - d.ox, d.y - d.oy) : { dx: d.x - d.ox, dy: d.y - d.oy };
      onobjectmove(d.id, { x: d.ox + g.dx, y: d.oy + g.dy });
    } else onobject?.(d.id, e.shiftKey || e.ctrlKey || e.metaKey);
  }

  // ---------- A box drawn on a screen: the players and the things that move in play inside it are selected ----------

  /**
   * A press that becomes a box once it moves (4 px; a finger 10, which also stops the long press's menu): on an empty
   * spot (`from` null), or on an avatar or object (Alt, ▭ Select in a box, or one that doesn't move) where it's a click
   * when it doesn't. `keys`: Shift, Ctrl or ⌘ held; `add`: the box adds to the selection (those keys, or a touch).
   */
  type Press = {
    id: number;
    sx: number;
    sy: number;
    touch: boolean;
    keys: boolean;
    add: boolean;
    box: boolean;
    from: { kind: 'avatar' | 'object'; id: string } | null;
  };
  let press: Press | null = null;
  /** The box being drawn, in the window's coordinates, and what it can catch (the drawn targets, as they were when it began). */
  let band = $state<{ x0: number; y0: number; x1: number; y1: number } | null>(null);
  let targets: (Catchable & { id: string })[] = [];
  /** One window: the selection outlined on the stage while a box is drawn, and a moment after (nothing stays at rest). */
  let flash = $state(false);
  let flashTimer: ReturnType<typeof setTimeout> | undefined;

  /** A box starts on a screen, never on the stats strip or the map on stream, under ⬛ Be right back, nor while ✎ Edit screen or a window is open over the game. */
  const boxOK = (e: PointerEvent) =>
    !app.live.cover && !app.editGame && !document.querySelector('.modal[role="dialog"]') && !!(e.target as Element).closest?.('.pane');

  /** A press that may become a box (or stays a click). False when it isn't the host's left button. */
  function pressOn(e: PointerEvent, from: Press['from']): boolean {
    if (!onband || e.button !== 0 || !e.isPrimary) return false;
    const box = boxOK(e);
    if (box) boxNext.on = false;
    const touch = e.pointerType === 'touch';
    const keys = e.shiftKey || e.ctrlKey || e.metaKey;
    press = { id: e.pointerId, sx: e.clientX, sy: e.clientY, touch, keys, add: keys || touch, box, from };
    // Firefox opens its menu bar when Alt is let go: not after an Alt+drag here.
    if (e.altKey) addEventListener('keyup', altUp, true);
    return true;
  }
  function altUp(e: KeyboardEvent): void {
    if (e.key !== 'Alt') return;
    e.preventDefault();
    removeEventListener('keyup', altUp, true);
  }

  /** A press on an empty part of a screen (avatars and objects take their own; the stats strip and the map aren't one). */
  function screenDown(e: PointerEvent): void {
    if ((e.target as Element).closest?.('.pane')) pressOn(e, null);
  }

  /** The players' tokens and the objects' click targets drawn on the screens now, with what a box needs to know of each. */
  function drawnTargets(): (Catchable & { id: string })[] {
    const out: (Catchable & { id: string })[] = [];
    const box = (el: Element) => {
      const r = el.getBoundingClientRect();
      return { x: r.left, y: r.top, w: r.width, h: r.height };
    };
    for (const a of rpgEl?.querySelectorAll<HTMLElement>('.pane .avatar[data-player-id]') ?? [])
      out.push({ id: `p:${a.dataset.playerId}`, avatar: true, rect: box(a.querySelector('.body') ?? a) });
    for (const h of rpgEl?.querySelectorAll<HTMLElement>('.pane .hit[data-object]') ?? []) {
      const el = stageObject(h.dataset.object ?? '')?.el;
      if (el) out.push({ id: `o:${el.id}`, class: el.role?.class, locked: el.locked, neverShown: neverShown(el), rect: box(h) });
    }
    return out;
  }

  function tell(phase: BandPick['phase']): void {
    const b = band;
    const got = b ? caughtBy(targets, { x: b.x0, y: b.y0 }, { x: b.x1, y: b.y1 }).map((t) => t.id) : [];
    onband?.({
      players: got.filter((t) => t.startsWith('p:')).map((t) => t.slice(2)),
      objects: got.filter((t) => t.startsWith('o:')).map((t) => t.slice(2)),
      add: !!press?.add,
      phase,
    });
  }

  function bandMove(e: PointerEvent): void {
    const p = press;
    if (!p || e.pointerId !== p.id || !p.box) return;
    if (!band) {
      const dx = e.clientX - p.sx;
      const dy = e.clientY - p.sy;
      if (p.touch ? Math.hypot(dx, dy) <= STILL_PX : Math.abs(dx) + Math.abs(dy) <= 4) return;
      targets = drawnTargets();
      try {
        rpgEl?.setPointerCapture(e.pointerId);
      } catch {
        // (A synthetic pointer: the box still follows it over the stage.)
      }
      clearTimeout(flashTimer);
      flash = true;
    }
    band = { x0: p.sx, y0: p.sy, x1: e.clientX, y1: e.clientY };
    tell('move');
  }

  /** Let go: the box's last say; or, with no box, a click (an object's card, an avatar in or out, an empty spot clears). */
  function bandUp(e: PointerEvent): void {
    const p = press;
    if (!p || e.pointerId !== p.id) return;
    if (band) {
      tell('end');
      band = null;
      press = null;
      flashTimer = setTimeout(() => (flash = false), 1500);
      return;
    }
    press = null;
    if (p.from?.kind === 'object') onobject?.(p.from.id, p.keys);
    else if (p.from?.kind === 'avatar') onavatar?.(p.from.id);
    // (A tap clears too; Shift, Ctrl or ⌘ with a click keeps what's selected.)
    else if (p.touch || !p.keys) onband?.({ players: [], objects: [], add: false, phase: 'end' });
  }

  /** Esc (or the browser taking the pointer, or a menu opening) while a box is drawn: no box, the selection as it was. */
  function bandCancel(): void {
    const drawn = !!band;
    press = null;
    band = null;
    if (!drawn) return;
    clearTimeout(flashTimer);
    flash = false;
    onband?.({ players: [], objects: [], add: false, phase: 'cancel' });
  }
  function bandKey(e: KeyboardEvent): void {
    if (!band || e.key !== 'Escape') return;
    // (Before the game screen's own Esc: it would clear the selection, or close the card.)
    e.preventDefault();
    e.stopPropagation();
    bandCancel();
  }

  /** The box on the stage, in the stage's own pixels. */
  const bandBox = $derived.by(() => {
    if (!band || !rpgEl) return null;
    const r = rpgEl.getBoundingClientRect();
    const k = r.width ? rpgEl.offsetWidth / r.width : 1;
    return {
      left: (Math.min(band.x0, band.x1) - r.left) * k,
      top: (Math.min(band.y0, band.y1) - r.top) * k,
      width: Math.abs(band.x1 - band.x0) * k,
      height: Math.abs(band.y1 - band.y0) * k,
    };
  });
  /** One window: outlined on the stage (the box's catch while it's drawn and a moment after, or the group a pressed member drags). */
  const outlined = (kind: 'players' | 'objects', id: string) =>
    !hostCopy && ((flash && (kind === 'players' ? selected : selectedObjects).includes(id)) || (!!drag && groupOf(drag) > 1 && drag[kind].includes(id)));
</script>

<svelte:window onkeydowncapture={onband ? bandKey : undefined} />

{#snippet screenPane(ref: ScreenRef, screen: Screen)}
  {@const els = paneElements(screen)}
  <SlideView slide={{ ...screenSlide(st, screen), elements: els }} mode="play" {role} fallbackBg="#2f6b3a" />
  <!-- (Not a hidden one's: under its card or blur viewers see no stats, nor its name. The host's copy has them all.) -->
  {@const shownIds = hostCopy ? null : new Set(screenElements(st, screen, true, seen).map((e) => e.id))}
  {#each els.filter((e) => e.role?.statsShown && (!shownIds || shownIds.has(e.id))) as el (el.id)}
    {@const stats = st?.objects[el.id]?.stats ?? el.role?.stats ?? []}
    {#if stats.length}
      <div class="npc-stats" style:left="{el.x + el.w / 2}px" style:top="{el.y}px">
        {#each stats as s, i (i)}<span>{s.name} <b>{s.value}</b></span>{/each}
      </div>
    {/if}
  {/each}
  {#if onobject}
    <!-- A picture or text box with no name or class that viewers see: a target for the right-click alone (its menu's
         💠 Make it a token…, HOST-UX-SPEC 2.6), under the objects' own; a press or click goes on to the screen, as before.
         None for a hidden one (faded on the host's copy, carded or blurred in one window). -->
    {#each els.filter((el) => !(el.role || el.name) && (el.kind === 'image' || el.kind === 'text') && !el.secret && !el.cover) as el (el.id)}
      <div
        class="thing"
        style:left="{el.x}px"
        style:top="{el.y}px"
        style:width="{el.w}px"
        style:height="{el.h}px"
        style:transform="rotate({el.rotation}deg)"
        style:z-index={Math.min(el.zIndex, 4999)}
        data-thing={el.id}
        role="presentation"
      ></div>
    {/each}
    <!-- Click targets over objects with a name or class (the host's copy only: viewers never get these). -->
    {#each els.filter((e) => e.role || e.name) as el (el.id)}
      {@const d = drag?.objects.includes(el.id) ? drag : null}
      <button
        class="hit"
        class:dragging={!!d?.moved}
        class:picked={hostCopy && selectedObjects.includes(el.id)}
        class:outlined={outlined('objects', el.id)}
        style:left="{el.x + (d ? dx : 0)}px"
        style:top="{el.y + (d ? dy : 0)}px"
        style:width="{el.w}px"
        style:height="{el.h}px"
        style:transform="rotate({el.rotation}deg)"
        data-object={el.id}
        onpointerdown={(e) => objDown(e, el)}
        onpointermove={objMove}
        onpointerup={objUp}
        onpointercancel={dragCancel}
        onclick={(e) => {
          e.stopPropagation();
          // From the keyboard (Enter or Space: a click with no pointer), its card; a pointer's click is handled on release.
          if (e.detail === 0) onobject(el.id);
        }}
        aria-pressed={hostCopy ? selectedObjects.includes(el.id) : undefined}
        aria-label="Object: {el.cover ? 'a hidden object' : objectName(el)}"
        title="{el.cover
          ? 'A hidden object'
          : objectName(el)}: click for its card, Shift+click to select it (selected players and objects drag together), {movable(el)
          ? `drag to move it${el.role?.class === 'item' ? ' (onto a player: they pick it up)' : ''}`
          : 'drag on it to draw a box'}"
      ></button>
    {/each}
  {/if}
  {#each session.players.filter((p) => st?.positions[p.id]?.screen === ref.screen && !st?.positions[p.id]?.hidden) as p (p.id)}
    {@const pos = st!.positions[p.id]}
    {@const d = drag?.players.includes(p.id) ? drag : null}
    <div
      class="avatar"
      data-player-id={p.id}
      class:down={pos.down}
      class:draggable={!!onavatar}
      class:dragging={!!d?.moved}
      class:picked={hostCopy && selected.includes(p.id)}
      class:outlined={outlined('players', p.id)}
      class:drop-on={dropHover.at === `player:${p.id}`}
      style:left="{pos.x + (d ? dx : 0)}px"
      style:top="{pos.y + (d ? dy : 0)}px"
      onpointerdown={(e) => avatarDown(e, p.id, pos)}
      onpointermove={avatarMove}
      onpointerup={avatarUp}
      onpointercancel={dragCancel}
      role="presentation"
    >
      <AvatarToken player={p} size={120} worn={wornTokens(game, session, p.id)} />
    </div>
  {/each}
{/snippet}

<!-- The host's copy is one Tab stop (its objects each another): Shift+F10 on it opens the selected player's or object's
     menu, or the round's own. A click on the screen itself leaves the keys where they were. A press on an empty spot
     there draws a box (see pressOn). -->
<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<div
  class="rpg"
  class:split
  class:host={!!onavatar}
  bind:this={rpgEl}
  tabindex={onavatar ? 0 : undefined}
  role={onavatar ? 'group' : undefined}
  aria-label={onavatar ? 'Stage (Shift+F10: its menu)' : undefined}
  onpointerdowncapture={onavatar ? () => (pressing = true) : undefined}
  onpointerdown={onavatar ? screenDown : undefined}
  onpointermove={onavatar ? bandMove : undefined}
  onpointerup={onavatar ? (e) => (bandUp(e), pressDone()) : undefined}
  onpointercancel={onavatar ? bandCancel : undefined}
  oncontextmenucapture={onavatar ? bandCancel : undefined}
  ondragend={onavatar ? pressDone : undefined}
  onfocus={onavatar ? stageFocus : undefined}
>
  {#if world && st}
    <div class="play-area" class:eases={fitEases} style:transform="translate({area.x}px, {area.y}px) scale({area.scale})">
      {#each panes as ref, i (ref.screen)}
        {@const found = findIn(world, ref)}
        {#if found}
          <!-- Its screen: the host's right-click or drop puts things on the screen under the pointer. -->
          <div
            class="pane"
            class:drop-on={dropHover.at === `screen:${ref.screen}`}
            style:transform={split ? paneAt(i, panes.length) : undefined}
            data-map={ref.map}
            data-screen={ref.screen}
          >
            {#key ref.screen}
              <div class="screen" in:enter={{ map: ref.map }}>{@render screenPane(ref, found.screen)}</div>
            {/key}
            {#if split}
              <div class="pane-label">
                {st.parties.find((pt) => pt.members.some((m) => st.positions[m]?.screen === ref.screen))?.name ?? ''}
                {#if hostCopy || placeCaption}· {found.screen.name}{/if}
              </div>
            {:else if placeCaption}
              <!-- Where the party is, for viewers (an option on the pre-game screen). -->
              <div class="pane-label place" class:low={bar === 'top'}>📍 {found.screen.name}</div>
            {/if}
          </div>
        {/if}
      {/each}
    </div>
    {#if bandBox}
      <div
        class="band"
        class:mirror={hostCopy}
        style:left="{bandBox.left}px"
        style:top="{bandBox.top}px"
        style:width="{bandBox.width}px"
        style:height="{bandBox.height}px"
        aria-hidden="true"
      ></div>
    {/if}
    {#if bar !== 'hidden'}
      <div class="strip bar-{bar}" bind:this={stripEl} bind:clientHeight={stripH}
        ><StatsStrip {game} {session} players={stripPlayers} host={!!onavatar} draggable={!!onavatar} /></div
      >
    {/if}
    {#if turn}
      <!-- (At the top in the middle, over the screen and clear of a pane's name at the top left; at the bottom when the strip is
           at the top.) -->
      <div class="turn-banner" class:low={bar === 'top'} data-rpg-turn style:background={turn.color} style:color={textOn(turn.color)}>
        {turn.name}’s turn
      </div>
    {/if}
    {#if st.mapShown}
      <div class="map-ov bar-{bar}" style:--strip="{stripH}px" transition:fade={{ duration: 200 }}>
        <MapView {world} {st} reveals={session.reveals} players={session.players} audience fit focus={panes[0]} />
      </div>
    {/if}
  {:else}
    <!-- A world is only started (the state made) once it has a screen to start on. -->
    <div class="empty">{world ? `${world.name} has no screen to start on yet.` : 'This round has no world yet.'}</div>
  {/if}
</div>
{#if role !== 'mirror'}<MusicPlayer src={music && mediaUrls[music.media]} media={music?.media} from={music?.from} music={musicSet} {role} />{/if}

<style>
  .rpg {
    /* Its own layers: avatars and the strip stay under tool overlays (wheels, pop-ups) and the cover. */
    isolation: isolate;
    position: absolute;
    inset: 0;
    overflow: hidden;
    background: #000;
  }
  /* The screens, scaled into the room the stats strip leaves (see stagefit.ts). */
  .play-area {
    position: absolute;
    left: 0;
    top: 0;
    width: 1920px;
    height: 1080px;
    transform-origin: 0 0;
  }
  .play-area.eases {
    transition: transform 0.3s ease;
  }
  .pane {
    position: absolute;
    left: 0;
    top: 0;
    width: 1920px;
    height: 1080px;
    transform-origin: 0 0;
    overflow: hidden;
  }
  .split .pane {
    outline: 6px solid #000;
  }
  .screen {
    position: absolute;
    inset: 0;
  }
  .pane-label {
    position: absolute;
    left: 24px;
    top: 20px;
    padding: 6px 18px;
    border-radius: 8px;
    background: rgba(0, 0, 0, 0.7);
    color: #fff;
    font:
      48px 'Anton',
      'Oswald',
      sans-serif;
  }
  .turn-banner {
    position: absolute;
    left: 50%;
    transform: translateX(-50%);
    top: 20px;
    z-index: 20;
    padding: 4px 20px;
    border-radius: 12px;
    border: 4px solid #000;
    font:
      38px 'Anton',
      'Oswald',
      sans-serif;
    white-space: nowrap;
    pointer-events: none;
  }
  .turn-banner.low {
    top: auto;
    bottom: 20px;
  }
  .pane-label.place {
    z-index: 20;
    font-size: 40px;
    pointer-events: none;
  }
  .pane-label.place.low {
    top: auto;
    bottom: 20px;
  }
  .thing {
    position: absolute;
  }
  .hit {
    position: absolute;
    padding: 0;
    border: none;
    background: transparent;
    cursor: pointer;
    z-index: 5000;
    /* (A finger's drag is the host's, never the page's scroll.) */
    touch-action: none;
  }
  .host .pane {
    touch-action: none;
  }
  /* A box being drawn. One window (on stream): thin and dashed. The host's own copy (two windows): yellow, a faint fill. */
  .band {
    position: absolute;
    z-index: 6800;
    border: 4px dashed rgba(255, 255, 255, 0.9);
    pointer-events: none;
  }
  .band.mirror {
    border: 6px dashed #ffcc00;
    background: rgba(255, 204, 0, 0.12);
  }
  /* One window: what the box caught, or the group a pressed one drags, outlined a moment (nothing stays at rest). */
  .hit.outlined {
    outline: 4px dashed #ffcc00;
  }
  .hit.dragging {
    outline: 3px dashed #ffcc00;
    cursor: grabbing;
  }
  /* Selected (Shift/Ctrl+click): it drags with the rest of the selection. */
  .hit.picked {
    outline: 4px solid #ffcc00;
    box-shadow: 0 0 18px #ffcc00;
  }
  /* (Not the buttons' hover colour: it would cover the object, for viewers too in a single window.) */
  .hit:hover {
    outline: 3px solid rgba(255, 204, 0, 0.8);
    background: transparent;
  }
  .npc-stats {
    position: absolute;
    transform: translate(-50%, -110%);
    display: flex;
    gap: 10px;
    padding: 4px 14px;
    border-radius: 10px;
    background: rgba(0, 0, 0, 0.75);
    border: 3px solid #ffcc00;
    color: #fff;
    font:
      30px 'Anton',
      'Oswald',
      sans-serif;
    white-space: nowrap;
    z-index: 5500;
    pointer-events: none;
  }
  .npc-stats b {
    color: #ffcc00;
  }
  .avatar {
    position: absolute;
    transform: translate(-50%, -50%);
    display: flex;
    flex-direction: column;
    align-items: center;
    z-index: 6000;
    transition:
      left 0.25s ease,
      top 0.25s ease;
    filter: drop-shadow(0 6px 8px rgba(0, 0, 0, 0.6));
  }
  .avatar.draggable {
    cursor: grab;
    touch-action: none;
  }
  /* Following the pointer (no easing behind it). */
  .avatar.dragging {
    cursor: grabbing;
    transition: none;
    z-index: 6500;
  }
  .avatar.down {
    filter: grayscale(1) brightness(0.7);
    transform: translate(-50%, -50%) rotate(90deg);
  }
  /* Selected (the host’s copy in dual mode only), or what a dragged pile of tokens would go to. */
  .avatar.picked::before,
  .avatar.outlined::before,
  .avatar.drop-on::before {
    content: '';
    position: absolute;
    left: 50%;
    top: 60px;
    width: 150px;
    height: 150px;
    transform: translate(-50%, -50%);
    border-radius: 50%;
    border: 8px solid #ffcc00;
    box-shadow: 0 0 24px #ffcc00;
    pointer-events: none;
  }
  .avatar.outlined::before {
    border-width: 6px;
    border-style: dashed;
    box-shadow: none;
  }
  .avatar.drop-on::before {
    border-style: dashed;
    border-color: #fff;
  }
  /* A screen a dragged avatar would go to (split view). */
  .pane.drop-on::after {
    content: '';
    position: absolute;
    inset: 0;
    border: 16px dashed #ffcc00;
    pointer-events: none;
    z-index: 6900;
  }
  .strip {
    position: absolute;
    left: 0;
    right: 0;
    z-index: 7000;
  }
  .strip.bar-bottom {
    bottom: 0;
  }
  .strip.bar-top {
    top: 0;
  }
  /* Clear of the stats strip, wherever it is; solid, so the screen behind doesn't show through on a compressed stream. */
  .map-ov {
    position: absolute;
    inset: 40px 60px calc(var(--strip, 180px) + 20px);
    z-index: 8000;
    padding: 30px;
    border-radius: 24px;
    background: #00000f;
    border: 4px solid #ffcc00;
    overflow: hidden;
  }
  .map-ov.bar-top {
    inset: calc(var(--strip, 180px) + 20px) 60px 40px;
  }
  .map-ov.bar-hidden {
    inset: 60px 80px;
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
