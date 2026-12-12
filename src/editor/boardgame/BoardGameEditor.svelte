<!--
  A board-game round (games-maker spec §7.13): the spaces on the board and their links (a loop or a path, forks
  allowed), what each space does when passed or landed on, the backdrop, off-board zones (listed beside the board while
  nothing is selected, each set up in the same panel as a space: its name, notes, screen and Buttons list), how a turn's
  move is decided, and how to win. The board is one tab stop: the arrow keys go from space to space, and the keys work like
  the RPG map's (Alt+arrows move the selected spaces, Ctrl+C / Ctrl+V, Ctrl+D, F2, Delete).
-->
<script lang="ts">
  import Tips from '../Tips.svelte';
  import { onDestroy, tick, untrack } from 'svelte';
  import { app, toast } from '../../lib/app.svelte';
  import { take } from '../../lib/nav.svelte';
  import { begin, step } from '../../lib/history.svelte';
  import { clipboard, holdUsedBy } from '../../lib/clipboard.svelte';
  import { addCopied } from '../../lib/roundcopy';
  import { DragOrder, rowKeys } from '../../lib/dragorder.svelte';
  import { clearOffset, copyActions, copySpaces, copyZone, moveTo, unlinkGotos } from '../../lib/listedit';
  import { menuItem, menuOf, showMenu, type MenuEntry } from '../../lib/menustate.svelte';
  import RowTools from '../RowTools.svelte';
  import { copyIsTheBrowsers, isTextField } from '../../lib/undokeys';
  import {
    addFork,
    allNamesLabel,
    applySpaceKind,
    clampToBoard,
    closeUpOver,
    spaceKindOf,
    linkName,
    SPACE_KINDS,
    type SpaceKind,
    moverDiceGone,
    moverDiceUnknown,
    moverWheelNoNumbers,
    nameShown,
    newSpaceSpot,
    nameShownLabel,
    setAllNamesShown,
    setNameShown,
    moverPreset,
    nextSpaceName,
    spaceById,
    spaceToward,
    SPACE_LOOKS,
    spaceHiddenInPlay,
    setSpaceHiddenInPlay,
    type SpaceLook,
  } from '../../lib/boardgame';
  import { addLiveSpace, connectSpaces, linkAfter, disconnectSpaces, reverseLink, toggleBothWays } from '../../lib/boardedit';
  import BoardSpaces from '../../lib/boardgame/BoardSpaces.svelte';
  import ColorBox from '../../lib/ColorBox.svelte';
  import { mediaUrls } from '../../lib/media.svelte';
  import { linkMoverDice, newId, SLIDE_H, SLIDE_W, textSlide, type BoardGameRound, type BoardSpace, type BoardZone, type StatField } from '../../lib/model';
  import { followQuestionButtons } from '../../lib/cluetext';
  import { clone } from '../../lib/ops';
  import SlideView from '../../lib/slide/SlideView.svelte';
  import { newShop, numberStat } from '../../lib/rpgpresets';
  import ActionListEditor from '../rpg/ActionListEditor.svelte';
  import { tokenDraft, type TokenDraft } from '../../lib/newtoken';
  import { makeToken } from '../prizetoken';
  import TokenPop from '../TokenPop.svelte';
  import SlideModal from '../rpg/SlideModal.svelte';
  import MediaPicker from '../slide/MediaPicker.svelte';
  import { fittingFile, hasFiles, isGameDrop, mediaDrop, useFile } from '../../lib/mediadrop';
  import SlideEditor from '../slide/SlideEditor.svelte';
  import { BACKDROP_NOUNS } from '../slide/nouns';
  import { RememberedFold } from '../../lib/fold.svelte';
  import ToolPopup, { freeName, newTool } from '../tools/ToolPopup.svelte';
  import { newWheel } from '../../lib/tools';
  import RoundRulesFields from '../RoundRulesFields.svelte';

  let { round }: { round: BoardGameRound } = $props();
  const game = $derived(app.game);

  /** The wheel a turn's move spins, if it does. */
  const moverWheel = $derived(round.mover.kind === 'wheel' ? round.mover.wheel : null);

  /** The saved dice a turn's move rolls, if it does (linked by id: renaming them keeps them). */
  const moverDice = $derived(moverPreset(game, round));
  /** The tick Spaces act by themselves: what it does (HOST-UX-SPEC 3.3). */
  const SELF_RUN_HINT =
    'On: after a roll the piece moves, and points, tokens, moves, skipped turns and “roll again” happen as it passes or lands. Each is one step Ctrl+Z takes back. Questions, shops, rolls and anything that needs a player picked still wait for you. Off: you run each from the blue button.';
  /** What Move by shows: the wheel's id, or the kind of move. */
  const moverValue = () => (round.mover.kind === 'wheel' ? round.mover.wheel : round.mover.kind);

  /** Dice typed in Move by: saved dice when it's their name, else standard dice ("2d6"). */
  function setMoverDice(text: string): void {
    const m = round.mover;
    if (m.kind !== 'dice') return;
    // (Its name in any case: "big dice" is "Big Dice".)
    const d = game.dice.find((x) => x.name.trim().toLowerCase() === text.trim().toLowerCase());
    m.dice = text;
    if (d) m.diceId = d.id;
    else delete m.diceId;
  }
  /** The wheel or dice open over the board (one made from Move by, or ✎ Edit). */
  let tool = $state<{ kind: 'wheel' | 'dice'; id: string } | null>(null);
  const NEW_WHEEL = 'new-wheel';
  const NEW_DICE = 'new-dice';
  /** ＋ Add wheel… / ＋ Add dice… in Move by: make one, move by it (one step), and open it. */
  function newMover(kind: 'wheel' | 'dice'): void {
    if (kind === 'wheel') {
      // (Slices that say how far, not “Option 1”…: the steps are read from them.)
      const w = newWheel(freeName('Wheel', game.wheels), ['1', '2', '3', '4', '5', '6']);
      step(`Move by: new wheel “${w.name}”`, () => {
        game.wheels.push(w);
        round.mover = { kind: 'wheel', wheel: w.id };
      });
      tool = { kind, id: w.id };
    } else {
      const d = newTool('dice');
      step(`Move by: new dice “${d.name}”`, () => {
        game.dice.push(d);
        round.mover = { kind: 'dice', dice: d.name, diceId: d.id };
      });
      tool = { kind, id: d.id };
    }
  }

  let view = $state<'spaces' | 'backdrop'>('spaces');
  /** ⬤ Spaces over it: the path drawn faint over the backdrop being edited (this computer remembers; on at first). */
  const pathShown = new RememberedFold('jb.backdropPath', true);
  /** The selected spaces (Shift+click or a box adds more), the last one picked last. */
  let selIds = $state<string[]>([]);
  const picked = $derived(selIds.map((id) => spaceById(round, id)).filter((s): s is BoardSpace => !!s));
  /** The one space selected, whose settings the side panel shows. */
  const sel = $derived(picked.length === 1 ? picked[0] : undefined);

  /**
   * ＋ Token on this space… (HOST-UX-SPEC 2.4): the 💠 New token box with the space's picture or emoji and name, and, in
   * the same step, a landing button that gives one to whoever lands there.
   */
  let spaceToken = $state<{ space: string; anchor: HTMLElement } | null>(null);
  function madeSpaceToken(draft: TokenDraft, had?: StatField): void {
    const sp = round.spaces.find((x) => x.id === spaceToken?.space);
    spaceToken = null;
    if (!sp) return;
    makeToken(
      draft,
      `New token “${draft.name.trim()}”: landing on ${sp.name} gives it`,
      (f) => (sp.onLand = [...(sp.onLand ?? []), { id: newId(), do: 'stat', field: f.id, op: 'add', amount: 1, who: 'ask' }]),
      had,
    );
  }
  const selectOnly = (id: string | null) => (selIds = id ? [id] : []);
  /** The next space clicked is connected from (or disconnected from) the selected one. */
  let linking = $state(false);
  /**
   * The link picked (a click on its line, as in ✎ Edit board in play): its settings show beside the board, and Delete
   * disconnects it. Picking a space lets go of it.
   */
  let linkPick = $state<{ from: string; to: string } | null>(null);
  const link = $derived.by(() => {
    const a = linkPick && !selIds.length ? spaceById(round, linkPick.from) : undefined;
    const b = linkPick && spaceById(round, linkPick.to);
    return a && b && a.next.includes(b.id) ? { a, b, both: b.next.includes(a.id) } : null;
  });
  let pickingIcon = $state(false);
  let zoneSlide = $state<string | null>(null);
  /**
   * The off-board zone selected (its row's name in the list beside the board): the side panel shows its settings, as a
   * space's. Selecting a space or a link lets go of it; so do Esc in its panel or on the board, and a click on the board.
   */
  let zoneSel = $state<string | null>(null);
  const zonePicked = $derived(round.zones.find((z) => z.id === zoneSel));
  $effect(() => {
    if (selIds.length || linkPick) untrack(() => (zoneSel = null));
  });

  // An undo or redo here shows the view it changed: the space selected, the backdrop, the zone (and its screen).
  const handled = { seq: 0 };
  $effect(() => {
    const place = take(handled);
    if (place?.tab !== 'round' || place.round !== untrack(() => round.id) || !place.part) return;
    const part = place.part;
    if (part.kind === 'space') {
      view = 'spaces';
      selectOnly(part.space);
    } else if (part.kind === 'backdrop') view = 'backdrop';
    else if (part.kind === 'zone') {
      // (A zone is set up beside the board, in the Spaces view: selected, its panel shows. A step on the list itself, a
      // zone added, deleted, moved or duplicated, shows the list, its row flashing.)
      view = 'spaces';
      selIds = [];
      linkPick = null;
      zoneSel = part.inList ? null : part.zone;
      if (part.inSlide) zoneSlide = part.zone;
    }
  });

  let boxW = $state(0);
  const scale = $derived(boxW / SLIDE_W || 1);
  /** Spaces being dragged: where the press began, and where each of them was then. */
  let drag: { from: { x: number; y: number }; at: Map<string, { x: number; y: number }>; moved: boolean; only: string } | null = null;
  /** A link being drawn from a space (Alt+drag, or its ⊕ handle), to where the pointer is. */
  let wire = $state<{ from: string; x: number; y: number } | null>(null);
  /** A selection box being dragged on the empty board (`add`: Shift keeps the ones selected). */
  let box = $state<{ x0: number; y0: number; x1: number; y1: number; add: boolean } | null>(null);
  let canvas = $state<HTMLDivElement>();
  let root = $state<HTMLDivElement>();

  // ---------- Undo: the game's history (Ctrl+Z / Ctrl+Shift+Z are the editor's) ----------
  // A drag is one step, and so is a delete.
  let endDrag: (() => void) | null = null;
  onDestroy(() => endDrag?.());

  // ---------- The keyboard: the board is one tab stop ----------
  // One space at a time can take the focus by Tab (the last one selected, else the last one in focus, else Start); the
  // arrow keys go from space to space, and Tab goes on to the space's settings.

  /** The space last in focus. */
  let focusId = $state<string | null>(null);
  /** The space Tab goes to on the board. */
  const rover = $derived.by(() => {
    const has = (id: string | null | undefined) => !!id && round.spaces.some((s) => s.id === id);
    const last = selIds[selIds.length - 1];
    return has(last) ? last : has(focusId) ? focusId : (spaceById(round, round.start) ?? round.spaces[0])?.id;
  });
  /** A press with the pointer, or the focus moved by the arrows: the focus coming to a space doesn't select it then. */
  let pressing = false;
  let quiet = false;
  let nameField = $state<HTMLInputElement>();
  let side = $state<HTMLElement>();

  const spaceEl = (id: string) => canvas?.querySelector<HTMLElement>(`[data-space="${CSS.escape(id)}"]`);
  /** Put the focus on a space (or on the board itself), without selecting anything. */
  function focusSpace(id: string | null | undefined): void {
    quiet = true;
    (id ? spaceEl(id) : canvas)?.focus({ preventScroll: true });
    quiet = false;
  }
  /** After a change that redraws the spaces: the focus on this one, if the focus was on the board. */
  function refocus(id: string | null | undefined, always = false): void {
    if (!always && !canvas?.contains(document.activeElement)) return;
    void tick().then(() => focusSpace(id));
  }
  /** Tab came to a space: it's selected, so its settings show beside the board (Tab goes on to them). */
  function boardFocus(e: FocusEvent): void {
    const id = (e.target as HTMLElement).closest<HTMLElement>('[data-space]')?.dataset.space;
    if (!id) return;
    focusId = id;
    if (!quiet && !pressing && !selIds.includes(id)) selectOnly(id);
  }

  function toBoard(e: MouseEvent): { x: number; y: number } {
    const r = canvas!.getBoundingClientRect();
    return { x: (e.clientX - r.left) / scale, y: (e.clientY - r.top) / scale };
  }

  function capture(e: PointerEvent): void {
    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch {
      // A synthetic pointer (tests, some pens) can't be captured: dragging still works while over the board.
    }
  }

  const SPACE_R = 58;

  /** The space under a point of the board (the topmost). */
  function spaceAt(p: { x: number; y: number }): BoardSpace | undefined {
    return [...round.spaces].reverse().find((s) => Math.hypot(s.x - p.x, s.y - p.y) <= SPACE_R);
  }

  /** Connect `from` to `to`, or disconnect them when it already leads there (named as ✎ Edit board in play names it). */
  function toggleLink(from: BoardSpace, to: BoardSpace): void {
    if (from.next.includes(to.id)) return disconnect(from.id, to.id);
    step(`Connected ${from.name} → ${to.name}`, () => connectSpaces(round, from.id, to.id));
  }

  /** A link both ways becomes one way (from → to), or one way becomes both ways. */
  function bothWays(from: string, to: string): void {
    const both = !!spaceById(round, to)?.next.includes(from);
    step(`Made ${linkName(round, from, to)} ${both ? 'one way' : 'both ways'}`, () => toggleBothWays(round, from, to));
  }

  function reverse(from: string, to: string): void {
    step(`Reversed ${linkName(round, from, to)}`, () => reverseLink(round, from, to));
    if (linkPick?.from === from && linkPick.to === to) linkPick = { from: to, to: from };
  }

  /** Take a link away (both ways). Done at once: the note at the bottom offers Undo. */
  function disconnect(from: string, to: string): void {
    step(`Disconnected ${linkName(round, from, to)}`, () => disconnectSpaces(round, from, to), { notify: true });
    if (linkPick && [linkPick.from, linkPick.to].includes(from) && [linkPick.from, linkPick.to].includes(to)) linkPick = null;
  }

  function spaceDown(e: PointerEvent, s: BoardSpace): void {
    e.stopPropagation();
    pressing = true;
    if (e.button !== 0) return;
    linkPick = null;
    if (linking && sel && sel.id !== s.id) {
      toggleLink(sel, s);
      linking = false;
      return;
    }
    if (e.altKey) return void startWire(e, s);
    if (e.shiftKey) {
      selIds = selIds.includes(s.id) ? selIds.filter((x) => x !== s.id) : [...selIds, s.id];
      return;
    }
    if (!selIds.includes(s.id)) selectOnly(s.id);
    drag = { from: toBoard(e), at: new Map(picked.map((x) => [x.id, { x: x.x, y: x.y }])), moved: false, only: s.id };
    endDrag?.();
    endDrag = begin(picked.length > 1 ? `Moved ${picked.length} spaces` : `Moved space “${s.name}”`);
    capture(e);
  }

  /** Start drawing a link from a space (it's made where the pointer is let go). */
  function startWire(e: PointerEvent, s: BoardSpace): void {
    e.stopPropagation();
    e.preventDefault();
    selectOnly(s.id);
    wire = { from: s.id, ...toBoard(e) };
    capture(e);
  }

  function boardMove(e: PointerEvent): void {
    if (wire) return void Object.assign(wire, toBoard(e));
    if (box) {
      const p = toBoard(e);
      box.x1 = p.x;
      box.y1 = p.y;
      return;
    }
    if (!drag) return;
    const p = toBoard(e);
    if (Math.abs(p.x - drag.from.x) + Math.abs(p.y - drag.from.y) > 2) drag.moved = true;
    shift(drag.at, p.x - drag.from.x, p.y - drag.from.y);
  }

  /** Move spaces from where they were by as much of (dx, dy) as keeps all of them on the board (in shape). */
  function shift(at: Map<string, { x: number; y: number }>, dx: number, dy: number): void {
    const was = [...at.values()];
    const lo = clampToBoard(-Infinity, -Infinity);
    const hi = clampToBoard(Infinity, Infinity);
    dx = Math.round(Math.max(lo.x - Math.min(...was.map((w) => w.x)), Math.min(hi.x - Math.max(...was.map((w) => w.x)), dx)));
    dy = Math.round(Math.max(lo.y - Math.min(...was.map((w) => w.y)), Math.min(hi.y - Math.max(...was.map((w) => w.y)), dy)));
    for (const [id, w] of at) {
      const s = spaceById(round, id);
      if (!s) continue;
      s.x = w.x + dx;
      s.y = w.y + dy;
    }
  }

  /** The pointer let go: a drag is one step, a link is made, a box selects what's in it. */
  function pointerUp(e: PointerEvent): void {
    pressing = false;
    endDrag?.();
    endDrag = null;
    // A click (no drag) on one of several selected spaces picks just that one.
    if (drag && !drag.moved && drag.at.size > 1) selectOnly(drag.only);
    drag = null;
    if (wire) {
      const from = spaceById(round, wire.from);
      const to = canvas && spaceAt(toBoard(e));
      wire = null;
      if (from && to && to.id !== from.id) toggleLink(from, to);
    }
    if (box) {
      const b = box;
      box = null;
      const [x0, x1] = [Math.min(b.x0, b.x1), Math.max(b.x0, b.x1)];
      const [y0, y1] = [Math.min(b.y0, b.y1), Math.max(b.y0, b.y1)];
      // (A click without a drag only deselects.)
      const inside = x1 - x0 + (y1 - y0) < 8 ? [] : round.spaces.filter((s) => s.x >= x0 && s.x <= x1 && s.y >= y0 && s.y <= y1).map((s) => s.id);
      selIds = b.add ? [...selIds, ...inside.filter((id) => !selIds.includes(id))] : inside;
    }
  }

  /** The spaces selected before a press on the empty board (a double-click's first click deselects them), and when. */
  let selBefore: string[] = [];
  let lastDown = { t: -Infinity, x: 0, y: 0 };

  /**
   * Ctrl+click (⌘+click) on the board adds a space after the selected one; a click on a link picks it; a drag on the
   * empty board draws a box that selects the spaces in it (a plain click deselects).
   */
  function boardDown(e: PointerEvent): void {
    pressing = true;
    if (e.button !== 0) return;
    const el = e.target as HTMLElement;
    const line = el.closest?.('[data-link]')?.getAttribute('data-link')?.split('>');
    if (e.target !== e.currentTarget && !el.closest('.backdrop') && !line) return;
    linking = false;
    // (Not the second click of a double-click: the first one has deselected them.)
    if (e.timeStamp - lastDown.t > 600 || Math.hypot(e.clientX - lastDown.x, e.clientY - lastDown.y) > 8) selBefore = selIds;
    lastDown = { t: e.timeStamp, x: e.clientX, y: e.clientY };
    if (e.ctrlKey || e.metaKey) return addSpaceAt(toBoard(e));
    if (line && !e.shiftKey) {
      linkPick = { from: line[0], to: line[1] };
      selIds = [];
      return;
    }
    linkPick = null;
    zoneSel = null;
    const p = toBoard(e);
    box = { x0: p.x, y0: p.y, x1: p.x, y1: p.y, add: e.shiftKey };
    capture(e);
  }

  /** Double-click: on the empty board, a space there (after the space selected before); on a space, rename it. */
  function boardDbl(e: MouseEvent): void {
    // (Two quick Ctrl+clicks already added a space each: the double-click adds no third.)
    if (e.ctrlKey || e.metaKey) return;
    const el = e.target as HTMLElement;
    if (el.closest('[data-space]')) return openPanel(true);
    if (e.target !== e.currentTarget && !el.closest('.backdrop')) return;
    selIds = selBefore.filter((id) => spaceById(round, id));
    addSpaceAt(toBoard(e));
  }

  /** A new space (one step), after the selected one: it takes over where that one led (so a loop stays a loop). */
  function addSpaceAt(at: { x: number; y: number }, after = sel): void {
    const name = nextSpaceName(round);
    const s = step(`Added space “${name}”${after ? ` after “${after.name}”` : ''}`, () => addLiveSpace(round, at, after));
    linkPick = null;
    selectOnly(s.id);
    refocus(s.id);
  }

  /**
   * ＋ Add space (the board's tools row) and a space's ＋ Add a space after it: after the selected space (none: after
   * the last one, so the path grows), beside it where there's room, and selected.
   */
  function addSpaceAfter(after: BoardSpace | undefined = sel ?? round.spaces.at(-1)): void {
    addSpaceAt(newSpaceSpot(round, after), after);
  }

  /** A copy of a space (its look, buttons, secret and notes), next to it and after it on the path. */
  function duplicateSpace(s: BoardSpace): void {
    const at = clampToBoard(s.x + 160, s.y);
    const copy: BoardSpace = { ...$state.snapshot(s), id: newId(), name: nextSpaceName(round), x: at.x, y: at.y, next: [] };
    if (s.onPass) copy.onPass = copyActions(s.onPass);
    if (s.onLand) copy.onLand = copyActions(s.onLand);
    step(`Duplicated space “${s.name}”`, () => {
      linkAfter(round, s, copy);
      round.spaces.splice(round.spaces.indexOf(s) + 1, 0, copy);
    });
    selectOnly(copy.id);
    refocus(copy.id);
  }

  /**
   * Ctrl+D: one space is copied after it on the path; several are copied together (the links between them too),
   * a little down and right, and the copies are selected.
   */
  function duplicateSpaces(list: BoardSpace[]): void {
    if (list.length === 1) return duplicateSpace(list[0]);
    if (!list.length) return;
    const src = $state.snapshot(list) as BoardSpace[];
    const d = clearOffset(round, src);
    const copies = copySpaces(round, src, d, d);
    step(`Duplicated ${list.length} spaces`, () => round.spaces.push(...copies));
    selIds = copies.map((c) => c.id);
    refocus(copies.at(-1)?.id);
  }

  // ---------- Copy and paste (in this board, another board, or another game) ----------

  function copySpacesToClipboard(list: BoardSpace[]): void {
    if (!list.length) return;
    clipboard.spaces = clone($state.snapshot(list) as BoardSpace[]);
    // Their buttons' wheels, dice and files come along, so they paste into another game.
    holdUsedBy(game, clipboard.spaces);
    const what = list.length === 1 ? list[0].name : `${list.length} spaces`;
    toast(`Copied ${what}: paste on any board (Ctrl+V)`);
  }

  /** Paste the copied spaces: where they were (a little down and right if that's taken), or with the first at `at`. */
  function pasteSpaces(at?: { x: number; y: number }): void {
    const src = clipboard.spaces;
    if (!src.length) return void toast('Copy a space first (right-click it, or Ctrl+C)');
    const d = clearOffset(round, src);
    const copies = copySpaces(round, src, at ? at.x - src[0].x : d, at ? at.y - src[0].y : d);
    let said = '';
    step(copies.length === 1 ? `Pasted space “${copies[0].name}”` : `Pasted ${copies.length} spaces`, () => {
      // (What their buttons use comes along: this game's own where it has the same one, MERGES-3-SPEC §X.2.)
      const settled = addCopied(game, copies, clipboard, { live: !!app.editGame });
      said = settled.said;
      round.spaces.push(...settled.pasted);
    });
    selIds = copies.map((c) => c.id);
    refocus(copies.at(-1)?.id, true);
    if (said) toast(said);
  }

  /** F2 or Enter: the settings beside the board (F2: the name, selected to type over). */
  function openPanel(rename: boolean): void {
    void tick().then(() => {
      const field = sel ? nameField : side?.querySelector<HTMLElement>('input, select, textarea, button');
      field?.focus();
      if (rename && field instanceof HTMLInputElement) field.select();
    });
  }

  /** A link's menu (right-click its line, which picks it): both ways or one, reversed, or gone (as in play). */
  function linkMenu(e: MouseEvent, a: BoardSpace, b: BoardSpace): void {
    const both = b.next.includes(a.id);
    linkPick = { from: a.id, to: b.id };
    selIds = [];
    showMenu(
      e,
      menuOf({
        heading: linkName(round, a.id, b.id),
        verbs: [
          { label: both ? `→ One way only (${a.name} → ${b.name})` : '↔ Both ways', onclick: () => bothWays(a.id, b.id) },
          { label: '↺ Reverse', disabled: both, onclick: () => reverse(a.id, b.id) },
        ],
        delete: { label: '✂ Disconnect', onclick: () => disconnect(a.id, b.id), keys: 'Delete' },
      }),
    );
  }

  /** Right-click: a space's menu, or the board's (add a space there). */
  function boardMenu(e: MouseEvent): void {
    const target = e.target as HTMLElement;
    const el = target.closest<HTMLElement>('[data-space]');
    const s = el ? spaceById(round, el.dataset.space) : undefined;
    const link = target.closest<Element>('[data-link]')?.getAttribute('data-link')?.split('>');
    const [la, lb] = link ? [spaceById(round, link[0]), spaceById(round, link[1])] : [];
    const at = toBoard(e as PointerEvent);
    const pasteItem = menuItem.paste(() => pasteSpaces(at), {
      label:
        clipboard.spaces.length > 1
          ? `📋 Paste ${clipboard.spaces.length} spaces here`
          : clipboard.spaces.length
            ? `📋 Paste “${clipboard.spaces[0].name}” here`
            : '📋 Paste here',
      disabled: !clipboard.spaces.length,
      hint: clipboard.spaces.length ? undefined : 'Copy a space first (right-click it, or Ctrl+C)',
    });
    if (s && picked.length > 1 && selIds.includes(s.id)) {
      const list = picked;
      showMenu(
        e,
        menuOf({
          heading: `${list.length} spaces`,
          verbs: [
            {
              label: list.every((x) => x.secret) ? '👁 Not hidden' : '🙈 Hide them in play',
              hint: list.every((x) => x.secret) ? 'Viewers see them as they are' : 'Viewers see a “?” in their place until you show them in play',
              onclick: () => {
                const on = !list.every((x) => x.secret);
                setAll(on ? 'Hidden in play' : 'Not hidden', (x) => setSpaceHiddenInPlay(x, on ? spaceHiddenInPlay(x) || 'tile' : ''));
              },
            },
            {
              label: list.every(nameShown) ? '⊘ Hide their names' : '👁 Show their names',
              onclick: () => {
                const on = !list.every(nameShown);
                namesOf(list, on);
              },
            },
          ],
          duplicate: menuItem.duplicate(() => duplicateSpaces(list), { label: '⧉ Duplicate them' }),
          copy: menuItem.copy(() => copySpacesToClipboard(list), { label: `📋 Copy ${list.length} spaces` }),
          delete: menuItem.delete(`${list.length} spaces`, () => removeSpaces(list)),
        }),
      );
    } else if (s) {
      selectOnly(s.id);
      showMenu(
        e,
        menuOf({
          heading: s.name,
          verbs: [
            { label: '🔗 Connect to…', onclick: () => (linking = true), hint: 'Then click the space it leads to (or Alt+drag from it)' },
            { label: '🏁 Make it the start', onclick: () => makeStart(s), disabled: (round.start ?? round.spaces[0]?.id) === s.id },
            nameShown(s)
              ? { label: '⊘ Hide name', hint: 'Viewers don’t see its name', onclick: () => showName(s, false) }
              : { label: '👁 Show name', hint: 'Viewers see its name under it', onclick: () => showName(s, true) },
          ],
          kinds: { heading: 'Make it a…', items: SPACE_KINDS.map((k) => ({ label: k.label, hint: k.hint, onclick: () => makeKind(s, k.kind) })) },
          rename: menuItem.rename(() => openPanel(true)),
          duplicate: menuItem.duplicate(() => duplicateSpace(s), { label: '⧉ Duplicate space' }),
          copy: menuItem.copy(() => copySpacesToClipboard([s]), { label: '📋 Copy space' }),
          paste: pasteItem,
          insert: [
            { label: '＋ Add a space after it', onclick: () => addSpaceAfter(s) },
            { label: '⑂ Add a fork here', onclick: () => fork(s), hint: 'A second way on from it: the host picks the way in play' },
          ],
          delete: menuItem.delete('space', () => removeSpace(s)),
        }),
      );
    } else if (la && lb) linkMenu(e, la, lb);
    else
      showMenu(
        e,
        menuOf({
          verbs: [{ label: sel ? `＋ Add a space here (after ${sel.name})` : '＋ Add a space here', onclick: () => addSpaceAt(at) }],
          paste: pasteItem,
          extras: [
            { label: '👁 Show all space names', disabled: round.spaces.every(nameShown), onclick: () => allNames(true) },
            { label: '⊘ Hide all space names', disabled: !round.spaces.some(nameShown), onclick: () => allNames(false) },
            { label: 'Select all', onclick: () => (selIds = round.spaces.map((x) => x.id)), keys: 'Ctrl+A' },
            { label: 'Clear selection', onclick: () => selectOnly(null), disabled: !selIds.length, keys: 'Esc' },
          ],
        }),
      );
  }

  const ARROWS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

  /**
   * On the board (a space or the board itself in focus), the keys work like the RPG map's: the arrows go to the
   * nearest space that way (Shift: adding it to the selection; while linking, only the focus moves and Enter links),
   * Alt+arrows move the selected spaces (Shift+Alt: further), Enter opens the selected space's settings (on an empty
   * board it adds a space), F2 renames, Ctrl+C / Ctrl+V copy and paste, Ctrl+D duplicates, Ctrl+A selects them all,
   * Delete / Backspace deletes, Esc deselects (a zone too). Tab always leaves the board. Not while a dialog or menu is open.
   */
  function key(e: KeyboardEvent): void {
    if (e.defaultPrevented || document.querySelector('[role="dialog"], [role="menu"]')) return;
    const k = e.key.toLowerCase();
    const mod = e.ctrlKey || e.metaKey;
    const v = ARROWS[e.key];
    const here = spaceById(round, (document.activeElement as HTMLElement | null)?.closest?.<HTMLElement>('[data-space]')?.dataset.space);
    if (v && e.altKey && !mod) {
      // (Alt+← is the browser's Back button on Windows.) Joined into one step with the next nudges.
      e.preventDefault();
      if (!picked.length) return;
      const d = e.shiftKey ? 50 : 10;
      shift(new Map(picked.map((x) => [x.id, { x: x.x, y: x.y }])), v[0] * d, v[1] * d);
    } else if (v && !mod) {
      e.preventDefault();
      const from = here ?? spaceById(round, rover ?? undefined);
      const to = here || !from ? from && spaceToward(round, from, ...v) : from;
      if (!to) return;
      if (!linking) selIds = e.shiftKey ? [...selIds.filter((id) => id !== to.id), to.id] : [to.id];
      focusSpace(to.id);
    } else if (k === 'enter' && !mod && !e.altKey) {
      e.preventDefault();
      if (linking && sel && here && here.id !== sel.id) {
        toggleLink(sel, here);
        linking = false;
      } else if (!round.spaces.length) addSpaceAt({ x: SLIDE_W / 2, y: SLIDE_H / 2 });
      else if (picked.length) openPanel(false);
    } else if (k === 'f2' && sel) {
      e.preventDefault();
      openPanel(true);
    } else if (mod && !e.altKey && k === 'a') {
      e.preventDefault();
      selIds = round.spaces.map((s) => s.id);
    } else if (mod && !e.altKey && k === 'c') {
      if (!picked.length || copyIsTheBrowsers(document.activeElement, window.getSelection())) return;
      e.preventDefault();
      copySpacesToClipboard(picked);
    } else if (mod && !e.altKey && k === 'v') {
      if (!clipboard.spaces.length) return;
      e.preventDefault();
      pasteSpaces();
    } else if (mod && !e.altKey && k === 'd') {
      e.preventDefault();
      duplicateSpaces(picked);
    } else if ((k === 'delete' || k === 'backspace') && !mod && !e.altKey && picked.length) {
      e.preventDefault();
      removeSpaces(picked);
    } else if ((k === 'delete' || k === 'backspace') && !mod && !e.altKey && link) {
      e.preventDefault();
      disconnect(link.a.id, link.b.id);
    } else if (k === 'escape' && (linking || wire || selIds.length || link || zoneSel)) {
      e.preventDefault();
      if (linking || wire) {
        linking = false;
        wire = null;
      } else if (link) linkPick = null;
      else if (selIds.length) selectOnly(null);
      else zoneSel = null; // (The focus stays on the board, as for a space.)
    }
  }

  // A picture dropped on a space is its icon; dropped on the empty board, it's the backdrop's background picture.
  /** Where a dragged file would go: a space's id, or 'board'. */
  let fileOver = $state<string | null>(null);
  const spaceUnder = (e: DragEvent) => spaceById(round, (e.target as HTMLElement).closest<HTMLElement>('[data-space]')?.dataset.space);
  function fileDragOver(e: DragEvent): void {
    if (!hasFiles(e)) return;
    e.preventDefault();
    fileOver = spaceUnder(e)?.id ?? 'board';
  }
  function fileDrop(e: DragEvent): void {
    fileOver = null;
    // (A game or theme file goes on to the editor, which opens it.)
    if (isGameDrop(e)) return;
    const file = fittingFile(Array.from(e.dataTransfer?.files ?? []), 'image');
    if (!hasFiles(e) || !file) return;
    e.preventDefault();
    const s = spaceUnder(e);
    if (s) selectOnly(s.id);
    void useFile(file, { kind: 'image', onpick: (id) => (s ? (s.icon = id) : (round.slide.background.image = id)) });
  }

  function removeSpace(s: BoardSpace): void {
    removeSpaces([s]);
  }

  /** Delete spaces in one step, the path closing up over each (in the list's order, so a run of them bridges too). */
  function removeSpaces(list: BoardSpace[]): void {
    if (!list.length) return;
    const what = list.length === 1 ? list[0].name : `${list.length} spaces`;
    const focused = !!canvas?.contains(document.activeElement);
    // Done at once: the note at the bottom offers Undo.
    step(
      list.length === 1 ? `Deleted space “${what}”` : `Deleted ${what}`,
      () => {
        for (const s of list) {
          // Spaces that led here now lead everywhere it led (a deleted fork moves back one space).
          closeUpOver(round, s);
          round.spaces = round.spaces.filter((x) => x.id !== s.id);
          if (round.start === s.id) round.start = undefined;
          unlinkGotos(round, { space: s.id });
        }
      },
      { notify: true },
    );
    selectOnly(null);
    // (The board keeps the focus, for the next key.)
    if (focused) refocus(null, true);
  }

  function makeStart(s: BoardSpace): void {
    step(`Made “${s.name}” Start`, () => (round.start = s.id));
  }

  /** Make it a shop, a boss, a question…: its landing buttons, color and emoji (a shop space opens a new shop if there's none). */
  function makeKind(s: BoardSpace, kind: SpaceKind): void {
    const k = SPACE_KINDS.find((x) => x.kind === kind);
    if (!k) return;
    step(
      `Made “${s.name}” a ${k.label.replace(/^\S+\s/, '')} space`,
      () => {
        const shop = kind === 'shop' ? (game.shops?.[0] ?? newShop(game)).id : undefined;
        // (A ❓ Question space's button starts in the clue text.)
        followQuestionButtons(game, applySpaceKind(s, kind, { shop, hp: numberStat(game, 'HP')?.id, dice: game.dice }));
        // (Its landing buttons were replaced: the note offers Undo.)
      },
      { notify: !!s.onLand?.length },
    );
  }

  /** ⑂ A second way on from a space: a new space beside the first way, picked to set up. */
  function fork(s: BoardSpace): void {
    const f = step(`Added a fork at “${s.name}”`, () => addFork(round, s));
    selectOnly(f.id);
    refocus(f.id);
  }

  /** Show or hide one space's name on the board, as a named step. */
  function showName(s: BoardSpace, on: boolean): void {
    step(nameShownLabel(s, on), () => setNameShown(s, on));
  }

  /** Show or hide the names of several spaces. */
  function namesOf(list: BoardSpace[], on: boolean): void {
    step(`${on ? 'Showed' : 'Hid'} the names of ${list.length} spaces`, () => list.forEach((x) => setNameShown(x, on)));
  }

  /** Show or hide every space's name. */
  function allNames(on: boolean): void {
    step(allNamesLabel(on), () => setAllNamesShown(round, on));
  }

  /** The same colour, or secret or not, for all the selected spaces. */
  function setAll(what: string, fn: (s: BoardSpace) => void): void {
    step(`${what} for ${picked.length} spaces`, () => picked.forEach(fn));
  }

  /** ＋ Add zone: a new zone, selected, its name selected in its panel to type over. */
  function addZone(): void {
    const name = round.zones.length ? `Zone ${round.zones.length + 1}` : 'Shadow Realm';
    const slide = textSlide(name);
    slide.background = { color: '#2a0845' };
    const id = newId();
    round.zones = [...round.zones, { id, name, slide }];
    openZone(id, true);
  }

  let zoneNameField = $state<HTMLInputElement>();
  /** Select a zone: its settings show beside the board (a space or link selected is let go), the focus in its Name. */
  function openZone(id: string, rename = false): void {
    selIds = [];
    linkPick = null;
    linking = false;
    zoneSel = id;
    void tick().then(() => {
      zoneNameField?.focus();
      if (rename) zoneNameField?.select();
    });
  }

  /** Let go of the zone selected: the zone list shows again, the focus on that zone's row. */
  function closeZone(): void {
    const id = zoneSel;
    zoneSel = null;
    void tick().then(() => side?.querySelector<HTMLElement>(`[data-place="zone:${id}"] [data-zone-open]`)?.focus());
  }

  /** Done at once (with its screen and buttons): the note at the bottom offers Undo. */
  function removeZone(z: BoardZone): void {
    if (zoneSel === z.id) zoneSel = null;
    step(
      `Deleted zone “${z.name}”`,
      () => {
        round.zones = round.zones.filter((x) => x.id !== z.id);
        unlinkGotos(round, { zone: z.id });
      },
      { notify: true },
    );
  }

  const zone = $derived(round.zones.find((z) => z.id === zoneSlide));

  /** Zones reorder (the order of the host's Send to list) by a drag or Alt+↑/↓. */
  const zoneRows = new DragOrder();
  function moveZone(from: number, to: number): void {
    const z = round.zones[from];
    if (!z || to < 0 || to >= round.zones.length || to === from) return;
    step(`Moved zone “${z.name}” ${to < from ? 'up' : 'down'}`, () => moveTo(round.zones, from, to));
  }

  /** A copy right after it, with its own screen and buttons (selected, when it was: the copy is). */
  function duplicateZone(z: BoardZone): void {
    const copy = copyZone(
      z,
      round.zones.map((x) => x.name),
    );
    step(`Duplicated zone “${z.name}”`, () => round.zones.splice(round.zones.indexOf(z) + 1, 0, copy));
    if (zoneSel === z.id) openZone(copy.id);
  }

  /**
   * Esc in a zone's panel (not one a box or a menu in it took): back to the zone list. Not while a dialog or a menu is
   * open (a button's slide, card, question or sound picker, opened from the panel): that Esc is theirs.
   */
  function zoneKey(e: KeyboardEvent): void {
    if (e.key !== 'Escape' || e.defaultPrevented || e.target instanceof HTMLSelectElement) return;
    if (document.querySelector('[role="dialog"], [role="menu"]')) return;
    e.preventDefault();
    closeZone();
  }

  /** A zone's menu: its ⋯, a right-click on its row, Shift+F10 in it. */
  function zoneItems(z: BoardZone, i: number): MenuEntry[] {
    return menuOf({
      heading: z.name,
      open: [{ label: '✎ Edit its screen…', onclick: () => (zoneSlide = z.id) }],
      duplicate: menuItem.duplicate(() => duplicateZone(z)),
      move: [menuItem.up(() => moveZone(i, i - 1), { disabled: i === 0 }), menuItem.down(() => moveZone(i, i + 1), { disabled: i === round.zones.length - 1 })],
      delete: menuItem.delete('zone', () => removeZone(z), { keys: false }),
    });
  }
  function zoneMenu(e: MouseEvent, z: BoardZone, i: number): void {
    if (!isTextField(e.target)) showMenu(e, zoneItems(z, i));
  }
</script>

<!-- A drag ends wherever the pointer is let go (it's one undo step). -->
<svelte:window onpointerup={pointerUp} onpointercancel={pointerUp} />

<div class="bge" bind:this={root}>
  <div class="row settings">
    <label class="field">Round name<input bind:value={round.name} data-round-name /></label>
    <label class="field">
      Move by
      <select
        aria-label="Move by"
        value={moverValue()}
        onchange={(e) => {
          const v = e.currentTarget.value;
          if (v === NEW_WHEEL || v === NEW_DICE) {
            newMover(v === NEW_WHEEL ? 'wheel' : 'dice');
            // (Moving by dice already, the box wouldn't change by itself: it would go on saying "＋ Add dice…".)
            e.currentTarget.value = moverValue();
            return;
          }
          step(`Move by: ${e.currentTarget.selectedOptions[0]?.text}`, () => {
            round.mover = v === 'dice' ? { kind: 'dice', dice: 'd6' } : v === 'step' ? { kind: 'step' } : { kind: 'wheel', wheel: v };
            // (Its “d6” is linked to saved dice of that name, as typing it there links it.)
            linkMoverDice({ dice: game.dice, rounds: [round] });
          });
        }}
      >
        {#if moverWheel && !game.wheels.some((w) => w.id === moverWheel)}<option value={moverWheel}>⚠ Deleted wheel — pick another</option>{/if}
        <option value="dice">🎲 Dice</option>
        <option value="step">👣 One space a turn (pick the way)</option>
        {#each game.wheels as w (w.id)}<option value={w.id}>🎡 {w.name}</option>{/each}
        <option value={NEW_WHEEL}>＋ Add wheel…</option>
        <option value={NEW_DICE}>＋ Add dice…</option>
      </select>
    </label>
    {#if moverWheel && game.wheels.some((w) => w.id === moverWheel)}
      <button class="small ghost" onclick={() => (tool = { kind: 'wheel', id: moverWheel })} title="Change this wheel's slices">✎ Edit wheel</button>
      {#if moverWheelNoNumbers(game, round)}
        <span class="warn small" role="status">⚠ Its slices have no numbers: a spin won’t fill in the steps (name them “3”, “Move 3”, “Back 2”)</span>
      {/if}
    {/if}
    {#if round.mover.kind === 'dice'}
      <label class="field">
        Dice<input
          class="n"
          value={moverDice?.name ?? round.mover.dice}
          oninput={(e) => setMoverDice(e.currentTarget.value)}
          placeholder="d6, 2d6"
          list="bg-dice"
          title="Standard dice (d6, 2d6…), or the name of dice saved in 🎡 Wheels, dice & deals"
        />
      </label>
      <datalist id="bg-dice"
        >{#each game.dice as d (d.id)}<option value={d.name}></option>{/each}</datalist
      >
      {#if moverDice}
        <button class="small ghost" onclick={() => (tool = { kind: 'dice', id: moverDice.id })} title="Change these dice">✎ Edit dice</button>
      {:else if moverDiceGone(game, round)}
        <span class="warn small" role="status">⚠ These dice were deleted: pick others</span>
      {:else if moverDiceUnknown(round)}
        <span class="warn small" role="status">⚠ Not dice the app knows: it rolls a d6 (try “2d6”, or pick saved dice)</span>
      {/if}
    {/if}
    <label class="field">
      Start
      <select bind:value={round.start} aria-label="Start space">
        <option value={undefined}>— first space —</option>
        {#each round.spaces as s (s.id)}<option value={s.id}>{s.name}</option>{/each}
      </select>
    </label>
    <!-- The round's rule (HOST-UX-SPEC 3.3): on for every board game made from now on; one made before keeps confirming. -->
    <label class="check small" title={SELF_RUN_HINT}
      ><input
        type="checkbox"
        checked={!!round.selfRun}
        data-self-run
        onchange={(e) => {
          const on = e.currentTarget.checked;
          step(`Spaces act by themselves: ${on ? 'on' : 'off'}`, () => {
            if (on) round.selfRun = true;
            else delete round.selfRun;
          });
        }}
      /> Spaces act by themselves</label
    >
  </div>
  <div class="row settings">
    <label class="field grow"
      >How to win<input bind:value={round.winNotes} data-field="win-notes" placeholder="e.g. Own 3 Flamingos and get back to Start" /></label
    >
    <label class="check small"><input type="checkbox" bind:checked={round.winPublic} /> Show it on the board</label>
    <label class="field grow">Host notes (off stream, except in a single window)<input bind:value={round.hostNotes} data-field="round-notes" /></label>
  </div>
  <RoundRulesFields {round} />

  <!-- Which part of the board to edit: buttons that say which is shown (not tabs, which promise arrow keys). -->
  <div class="tabs" role="group" aria-label="Edit">
    <button aria-pressed={view === 'spaces'} class:on={view === 'spaces'} onclick={() => (view = 'spaces')}>⬤ Spaces ({round.spaces.length})</button>
    <button aria-pressed={view === 'backdrop'} class:on={view === 'backdrop'} onclick={() => (view = 'backdrop')}>🖼️ Board backdrop</button>
    {#if view === 'backdrop' && round.spaces.length}
      <button
        class="small path-toggle"
        class:on={pathShown.open}
        aria-pressed={pathShown.open}
        onclick={() => pathShown.set(!pathShown.open)}
        title="The spaces and links, faint over the backdrop while you edit it, so a river or a castle lines up with the path (clicks go through them; viewers see the board as always)"
        data-path-toggle>⬤ Spaces over it</button
      >
    {/if}
  </div>

  {#if view === 'spaces'}
    <div class="row tools">
      {#if linking}
        <span class="warn small" role="status"
          >Click the space {sel?.name} should lead to (again to disconnect), or go to it with the arrow keys and press Enter · Esc stops</span
        >
      {:else}
        <!-- One line (the panel beside the board says more), so the board starts higher up on a small screen. -->
        <span
          class="hint"
          title="Ctrl+click or double-click adds a space (after the selected one) · Alt+drag or ⊕ connects · click a link to pick it · Shift+click or a box selects several · right-click for more"
        >
          Ctrl+click adds a space · Alt+drag connects · Shift+click selects several · right-click for more
        </span>
      {/if}
      <span class="spacer"></span>
      <button
        class="small"
        data-add-space
        onclick={() => addSpaceAfter()}
        title="A new space after the selected one ({sel
          ? `“${sel.name}”`
          : round.spaces.length
            ? 'none selected: after the last one'
            : 'the first one'}), selected to set up (Ctrl+click on the board adds one where you click)">＋ Add space</button
      >
      <span class="names small" title="Viewers see a space's name only when it's shown (here you always see it, dimmed when they don't)">
        Names on the board:
        <button class="small" data-names-all="show" disabled={!round.spaces.length || round.spaces.every(nameShown)} onclick={() => allNames(true)}
          >Show all</button
        >
        <button class="small" data-names-all="hide" disabled={!round.spaces.some(nameShown)} onclick={() => allNames(false)}>Hide all</button>
      </span>
    </div>
    <div class="main">
      <div class="canvas-box" class:media-drop={fileOver === 'board'} bind:clientWidth={boxW} style:height="{SLIDE_H * scale}px">
        <!-- The board is an application role with roving focus: its spaces are the buttons the arrow keys go between. -->
        <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
        <div
          class="canvas"
          bind:this={canvas}
          style:transform="scale({scale})"
          onpointerdown={boardDown}
          ondblclick={boardDbl}
          oncontextmenu={boardMenu}
          onpointermove={boardMove}
          onkeydown={key}
          onfocusin={boardFocus}
          ondragover={fileDragOver}
          ondragleave={(e) => !e.currentTarget.contains(e.relatedTarget as Node | null) && (fileOver = null)}
          ondrop={fileDrop}
          role="application"
          aria-label="Board: arrow keys go from space to space, Enter opens its settings"
          aria-roledescription="board"
          tabindex={round.spaces.length ? -1 : 0}
        >
          <div class="backdrop"><SlideView slide={round.slide} mode="edit" fallbackBg="#1d5e3a" /></div>
          <BoardSpaces {round} selected={selIds} marked={fileOver && fileOver !== 'board' ? [fileOver] : []} ondown={spaceDown} tabStop={rover} allNames />
          {#if sel && !wire}
            <!-- Drag from it to the space this one should lead to. -->
            <div
              class="link-handle"
              style:left="{sel.x + SPACE_R * 0.72}px"
              style:top="{sel.y - SPACE_R * 0.72}px"
              onpointerdown={(e) => startWire(e, sel)}
              role="button"
              tabindex="-1"
              aria-label="Connect {sel.name} to…"
              title="Drag to the space it leads to (onto a connected one to disconnect)"
            >
              ⊕
            </div>
          {/if}
          {#if link}
            <svg class="overlay" viewBox="0 0 {SLIDE_W} {SLIDE_H}" aria-hidden="true">
              <line x1={link.a.x} y1={link.a.y} x2={link.b.x} y2={link.b.y} class="picked-link" data-picked-link="{link.a.id}>{link.b.id}" />
            </svg>
          {/if}
          {#if wire}
            {@const from = spaceById(round, wire.from)}
            {#if from}
              <svg class="overlay" viewBox="0 0 {SLIDE_W} {SLIDE_H}" aria-hidden="true">
                <line x1={from.x} y1={from.y} x2={wire.x} y2={wire.y} class="wire" />
              </svg>
            {/if}
          {/if}
          {#if box}
            <div
              class="box"
              style:left="{Math.min(box.x0, box.x1)}px"
              style:top="{Math.min(box.y0, box.y1)}px"
              style:width="{Math.abs(box.x1 - box.x0)}px"
              style:height="{Math.abs(box.y1 - box.y0)}px"
            ></div>
          {/if}
        </div>
      </div>
      <aside class="side" bind:this={side}>
        {#if picked.length > 1}
          {@const colors = new Set(picked.map((x) => x.color))}
          {@const secret = picked.filter((x) => x.secret).length}
          <h4>{picked.length} spaces selected</h4>
          <!-- (Their actions first, as one space's are under its name.) -->
          <div class="row" data-space-actions>
            <button class="small" onclick={() => duplicateSpaces(picked)} title="Ctrl+D">⧉ Duplicate</button>
            <button class="small" onclick={() => copySpacesToClipboard(picked)} title="Ctrl+C">📋 Copy</button>
            <!-- (Clear selection and 🗑 go to the next line together when the panel is too narrow, so 🗑 stays last at the
              right end, never alone under ⧉ Duplicate.) -->
            <span class="row end">
              <button class="ghost small" onclick={() => (selIds = [])} title="Esc">Clear selection</button>
              <button class="ghost small danger del" onclick={() => removeSpaces(picked)} title="Delete them (Delete key; Undo brings them back)"
                >🗑 Delete {picked.length} spaces</button
              >
            </span>
          </div>
          <p class="muted small">Drag one to move them all, or nudge them with Alt+arrows. Shift+click a space to add or leave it out.</p>
          <label class="check small">
            Color
            <ColorBox
              value={colors.size === 1 ? picked[0].color : '#888888'}
              onchange={(e) => {
                const c = e.currentTarget.value;
                setAll('Color', (x) => (x.color = c));
              }}
              aria-label="Color of the selected spaces"
            />
            {#if colors.size > 1}<span class="muted">(mixed)</span>{/if}
          </label>
          {@const blurred = picked.filter((x) => spaceHiddenInPlay(x) === 'blur').length}
          <div class="row">
            <label class="check small">
              <input
                type="checkbox"
                checked={secret === picked.length}
                indeterminate={secret > 0 && secret < picked.length}
                onchange={(e) => {
                  const on = e.currentTarget.checked;
                  setAll(on ? 'Hidden in play' : 'Not hidden', (x) => setSpaceHiddenInPlay(x, on ? spaceHiddenInPlay(x) || 'tile' : ''));
                }}
              />
              🙈 Hidden in play
            </label>
            {#if secret}
              <select
                value={blurred === secret ? 'blur' : blurred ? '' : 'tile'}
                onchange={(e) => {
                  const look = e.currentTarget.value as SpaceLook;
                  if (look)
                    setAll(look === 'blur' ? 'Hidden, blurred' : 'Hidden as ?', (x) => {
                      if (x.secret) setSpaceHiddenInPlay(x, look);
                    });
                }}
                aria-label="How the hidden ones look"
              >
                {#if blurred && blurred < secret}<option value="" disabled>(mixed)</option>{/if}
                <option value="tile">as ?</option>
                <option value="blur">blurred</option>
              </select>
            {/if}
          </div>
          {@const named = picked.filter(nameShown).length}
          <label class="check small">
            <input
              type="checkbox"
              checked={named === picked.length}
              indeterminate={named > 0 && named < picked.length}
              onchange={(e) => {
                const on = e.currentTarget.checked;
                namesOf(picked, on);
              }}
            />
            Show names on the board
          </label>
        {:else if sel}
          <h4>Space</h4>
          <label class="field">Name<input bind:value={sel.name} bind:this={nameField} aria-label="Space name" /></label>
          <!-- (Its actions right under its name, in view without scrolling; 🗑 apart at the end.) -->
          <div class="row" data-space-actions>
            <button class="small" onclick={() => makeStart(sel)} disabled={(round.start ?? round.spaces[0]?.id) === sel.id}>🏁 Make it the start</button>
            <button class="small" onclick={() => addSpaceAfter(sel)} title="A new space after this one on the path, selected to set up"
              >＋ Add a space after it</button
            >
            <button class="small" onclick={() => duplicateSpace(sel)} title="A copy of this space after it on the path (Ctrl+D)">⧉ Duplicate</button>
            <span class="spacer"></span>
            <button class="ghost small danger" onclick={() => removeSpace(sel)} title="Delete this space (Delete key; Undo brings it back)"
              >🗑 Delete space</button
            >
          </div>
          <label class="check small" title="Viewers see its name under it (here you always see it, dimmed when they don't)">
            <input type="checkbox" data-show-name checked={nameShown(sel)} onchange={(e) => showName(sel, e.currentTarget.checked)} />
            Show name on the board
          </label>
          <div class="row">
            <label class="check small">Color <ColorBox bind:value={sel.color} aria-label="Space color" /></label>
            <div class="pop">
              <button class="small" onclick={() => (pickingIcon = !pickingIcon)} use:mediaDrop={{ kind: 'image', onpick: (id) => sel && (sel.icon = id) }}>
                {#if sel.icon && mediaUrls[sel.icon]}<img class="ic" src={mediaUrls[sel.icon]} alt="" draggable="false" />{:else}🖼️{/if} Icon
              </button>
              {#if pickingIcon}
                <MediaPicker kind="image" onpick={(id) => ((sel.icon = id), (pickingIcon = false))} onclose={() => (pickingIcon = false)} />
              {/if}
            </div>
            {#if sel.icon}<button class="ghost small" title="Take the picture icon off this space" onclick={() => (sel.icon = undefined)}
                >⌫ Take off icon</button
              >{/if}
            {#if sel.mark && !sel.icon}
              <span class="muted small" title="Drawn in the circle">{sel.mark}</span>
              <button
                class="ghost small"
                onclick={() => step(`Took the emoji off “${sel.name}”`, () => (sel.mark = undefined))}
                title="Take the emoji off this space">⌫ Take off emoji</button
              >
            {/if}
          </div>
          <label class="field">
            Make it a…
            <select
              data-space-kind
              aria-label="Make it a…"
              title="Fills in what landing on it does, its color and an emoji in it (its landing buttons are replaced: Undo brings them back)"
              value={spaceKindOf(sel) ?? ''}
              onchange={(e) => {
                const v = e.currentTarget.value as SpaceKind | '';
                if (v) makeKind(sel, v);
              }}
            >
              <!-- A space with landing buttons no kind has (a "Roll again") says so rather than "Choose…". -->
              <option value="" disabled={!!sel.onLand?.length}>{sel.onLand?.length ? '⚙ Its own landing buttons' : '✨ Choose a kind of space…'}</option>
              {#each SPACE_KINDS as k (k.kind)}<option value={k.kind} title={k.hint}>{k.label}</option>{/each}
            </select>
          </label>
          {@const into = round.spaces.filter((x) => x.next.includes(sel.id) && !sel.next.includes(x.id))}
          <div class="row" data-leads>
            <span class="muted small">Leads to:</span>
            {#each sel.next as n (n)}
              {@const other = spaceById(round, n)}
              {@const both = !!other?.next.includes(sel.id)}
              <span class="chip">
                {both ? '↔' : '→'}
                {other?.name ?? '?'}
                <button
                  class="ghost tiny"
                  class:on={both}
                  aria-pressed={both}
                  onclick={() => bothWays(sel.id, n)}
                  aria-label="Both ways with {other?.name}"
                  title={both ? 'Both ways: click for one way only' : 'Make it both ways (back and forth)'}>↔</button
                >
                <button class="ghost tiny" onclick={() => disconnect(sel.id, n)} aria-label="Disconnect {sel.name} from {other?.name ?? '?'}" title="Disconnect"
                  >✂</button
                >
              </span>
            {:else}
              <span class="muted small">nothing (the path ends)</span>
            {/each}
            {#if into.length}
              <span class="muted small">· From:</span>
              {#each into as f (f.id)}
                <span class="chip">
                  ← {f.name}
                  <button class="ghost tiny" onclick={() => disconnect(f.id, sel.id)} aria-label="Disconnect {f.name} from {sel.name}" title="Disconnect"
                    >✂</button
                  >
                </span>
              {/each}
            {/if}
          </div>
          <div class="row">
            <button
              class="small"
              class:on={linking}
              aria-pressed={!!linking}
              onclick={() => (linking = !linking)}
              title="Then click the space it leads to; two or more ways make a fork">🔗 Connect to…</button
            >
            <select
              class="small"
              aria-label="Connect {sel.name} to"
              onchange={(e) => {
                const to = spaceById(round, e.currentTarget.value);
                e.currentTarget.value = '';
                if (to) toggleLink(sel, to);
              }}
            >
              <option value="">→ Connect to a space…</option>
              {#each round.spaces.filter((x) => x.id !== sel.id && !sel.next.includes(x.id)) as x (x.id)}<option value={x.id}>{x.name}</option>{/each}
            </select>
          </div>
          <div class="row">
            <button
              class="small"
              onclick={() => fork(sel)}
              title="A new space beside the way on, as a second way: two or more ways make a fork (the host picks the way in play)">⑂ Add a fork here</button
            >
            {#if sel.next.length > 1}<span class="muted small">A fork: the host picks the way in play.</span>{/if}
          </div>
          <h5>When passed <span class="muted small">(landing on it counts too · e.g. Start: +2 gold)</span></h5>
          <ActionListEditor bind:actions={sel.onPass} board={round} passing addLabel="＋ Add button (when passed)" />
          <h5>When landed on</h5>
          <ActionListEditor bind:actions={sel.onLand} board={round} addLabel="＋ Add button (when landed on)" />
          <div class="row">
            <button
              class="small"
              onclick={(e) => (spaceToken = { space: sel.id, anchor: e.currentTarget })}
              title="A new token that landing here gives"
              data-space-token>＋ Token on this space…</button
            >
          </div>
          {#if spaceToken?.space === sel.id}
            <TokenPop
              draft={tokenDraft({ kind: 'space', name: sel.name, icon: sel.icon, mark: sel.mark })}
              anchor={spaceToken.anchor}
              onmake={madeSpaceToken}
              oncancel={() => (spaceToken = null)}
            />
          {/if}
          <label class="field" title="Viewers see a “?” (or it blurred) in its place until you show it in play"
            >🙈 Hidden in play<select
              value={spaceHiddenInPlay(sel)}
              onchange={(e) => setSpaceHiddenInPlay(sel!, e.currentTarget.value as SpaceLook)}
              data-space-hidden
            >
              {#each SPACE_LOOKS as [v, l] (v)}<option value={v}>{l}</option>{/each}
            </select></label
          >
          <label class="field"
            >Host notes (off stream, except in a single window)<textarea rows="2" data-field="space-notes" bind:value={sel.hostNotes}></textarea></label
          >
        {:else if link}
          {@const k = link}
          <h4>Link</h4>
          <div class="row" data-edit-link><b>{k.a.name} {k.both ? '↔' : '→'} {k.b.name}</b></div>
          <div class="row">
            <button class="small" onclick={() => bothWays(k.a.id, k.b.id)}>{k.both ? '→ One way only' : '↔ Both ways'}</button>
            <button class="small" disabled={k.both} onclick={() => reverse(k.a.id, k.b.id)}>↺ Reverse</button>
            <span class="spacer"></span>
            <button class="ghost small danger" onclick={() => disconnect(k.a.id, k.b.id)} title="Delete">✂ Disconnect</button>
          </div>
          <p class="muted small">Delete disconnects it, Esc lets go of it. Click a space to set it up.</p>
        {:else if zonePicked}
          {@const z = zonePicked}
          <!-- An off-board zone: the space's panel without what only a space has (colour, picture, mark, the ways on,
               hidden in play, the name on the board). Esc goes back to the zone list. -->
          <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
          <section class="zone-panel" data-place="zone:{z.id}" data-zone-panel aria-label="Zone: {z.name}" onkeydown={zoneKey}>
            <h4>🌀 Off-board zone</h4>
            <label class="field">Name<input bind:value={z.name} bind:this={zoneNameField} aria-label="Zone name" /></label>
            <div class="row" data-zone-actions>
              <button class="small" onclick={() => (zoneSlide = z.id)} title="What viewers see while it's on screen">✎ Edit its screen…</button>
              <button class="small" onclick={() => duplicateZone(z)} title="A copy of this zone after it, with its own screen and buttons">⧉ Duplicate</button>
              <span class="spacer"></span>
              <button class="ghost small danger" onclick={() => removeZone(z)} title="Delete this zone (Undo brings it back)">🗑 Delete zone</button>
            </div>
            <h5>Buttons <span class="muted small">(on its card in play, and on the turn of a player in it · e.g. Escape: roll dice)</span></h5>
            <ActionListEditor bind:actions={zonePicked.actions} board={round} zone />
            <!-- (Off: a player sent out of it on their turn then rolls and moves, as before it. HOST-UX-SPEC 3.4.) -->
            <label class="check small" title="On: a player sent out of here on their turn doesn’t also roll and move"
              ><input
                type="checkbox"
                checked={!!zonePicked.leaveEndsTurn}
                data-leave-ends-turn
                onchange={(e) => {
                  const on = e.currentTarget.checked;
                  const zp = zonePicked;
                  step(`${zp.name}: Leaving ends the turn: ${on ? 'on' : 'off'}`, () => {
                    if (on) zp.leaveEndsTurn = true;
                    else delete zp.leaveEndsTurn;
                  });
                }}
              /> Leaving ends the turn</label
            >
            <label class="field"
              >Host notes (off stream, except in a single window)<textarea
                rows="2"
                data-field="zone-notes"
                bind:value={zonePicked.hostNotes}
                placeholder="How to escape…"></textarea></label
            >
            <div class="row">
              <button class="ghost small" onclick={closeZone} title="Esc" data-zone-back>← All zones</button>
            </div>
          </section>
        {:else}
          {@render zoneList()}
          <Tips id="board-game" hint="Click a space to set it up.">
            <ul>
              <li>New spaces go after the selected space, so you can draw the path in order.</li>
              <li>Drag spaces (or Alt+arrows) to move them. Drop a picture on a space for its icon, or on the board for its backdrop.</li>
              <li>
                Keys: Tab to the board, then the arrows go from space to space, Enter opens its settings, Alt+arrows move it, F2 renames, Ctrl+D duplicates,
                Ctrl+C / Ctrl+V copy and paste, Delete deletes, Esc deselects. Shift+arrows, Shift+click or a box picks several.
              </li>
            </ul>
          </Tips>
        {/if}
      </aside>
    </div>
  {:else if view === 'backdrop'}
    <div class="se-wrap">
      <SlideEditor slide={round.slide} placeholder="Click to type" fill fallbackBg="#1d5e3a" nouns={BACKDROP_NOUNS}>
        {#snippet overlay()}
          {#if pathShown.open}<div class="path" data-backdrop-path><BoardSpaces {round} allNames /></div>{/if}
        {/snippet}
      </SlideEditor>
    </div>
  {/if}
</div>
<!-- 🌀 Off-board zones, beside the board while nothing is selected (above Tips): one row each, the list pattern's (⋮⋮ to
     drag, its name to open it, ⋯ for its menu, 🗑); Alt+↑/↓, Ctrl+D and Shift+F10 work from its row. -->
{#snippet zoneList()}
  <section class="zones" data-zone-list aria-label="Off-board zones">
    <h4>🌀 Off-board zones ({round.zones.length})</h4>
    <p class="muted small">
      Places off the board (the Shadow Realm) where players get sent until they escape: send them there from a space's buttons or the host panel. Click one to
      set it up (its screen, notes and buttons). Drag ⋮⋮ (or Alt+↑/↓) to reorder: the host's Send to list follows.
    </p>
    {#if round.zones.length}
      <div class="zone-list" role="list" aria-label="Zones">
        {#each round.zones as z, i (z.id)}
          {@const line = zoneRows.lineAt(z.id)}
          <div
            class="row zone drag-row"
            class:drop-before={line === 'before'}
            class:drop-after={line === 'after'}
            class:dragging={zoneRows.dragging === z.id}
            data-place="zone:{z.id}"
            role="listitem"
            ondragover={(e) => zoneRows.over(e, z.id)}
            ondrop={(e) => {
              const m = zoneRows.drop(
                e,
                round.zones.map((x) => x.id),
              );
              if (m) moveZone(m.from, m.to);
            }}
            oncontextmenu={(e) => zoneMenu(e, z, i)}
            use:rowKeys={{ move: (d) => moveZone(i, i + d), duplicate: () => duplicateZone(z), menu: () => zoneItems(z, i) }}
          >
            <span
              class="drag-grip"
              draggable="true"
              ondragstart={(e) => zoneRows.start(e, z.id, (e.currentTarget as HTMLElement).parentElement)}
              ondragend={() => zoneRows.end()}
              aria-hidden="true"
              title="Drag to reorder (or Alt+↑/↓)">⋮⋮</span
            >
            <button class="ghost small zone-name grow" data-zone-open onclick={() => openZone(z.id)} title="Set it up: its name, notes, screen and buttons"
              >🌀 {z.name}{z.actions?.length ? ` · ${z.actions.length} button${z.actions.length === 1 ? '' : 's'}` : ''}</button
            >
            <RowTools menu={() => zoneItems(z, i)} name="zone {z.name}" remove={() => removeZone(z)} deleteLabel="Delete zone {z.name}" />
          </div>
        {/each}
      </div>
    {/if}
    <div class="row"><button class="small" onclick={addZone}>＋ Add zone</button></div>
  </section>
{/snippet}
{#if tool}<ToolPopup kind={tool.kind} id={tool.id} onclose={() => (tool = null)} />{/if}
{#if zone}
  <!-- (Its pictures and words can be 💠 Prizes, handed out in play while it's on screen.) -->
  <SlideModal slide={zone.slide} title={zone.name} onclose={() => (zoneSlide = null)} fallbackBg="#2a0845" gives />
{/if}

<style>
  .bge {
    display: flex;
    flex-direction: column;
    gap: 8px;
    height: 100%;
    min-height: 0;
  }
  .row {
    display: flex;
    gap: 8px;
    align-items: center;
    flex-wrap: wrap;
  }
  .settings .field {
    min-width: 120px;
  }
  .grow {
    flex: 1;
  }
  .n {
    width: 80px;
  }
  /* (On a phone they wrap rather than make the page scroll sideways; Spaces over it stays at the end of the last line.) */
  .tabs {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
    border-bottom: 1px solid var(--border);
  }
  .tabs button {
    border-radius: 6px 6px 0 0;
  }
  .tabs .path-toggle {
    margin-left: auto;
    align-self: center;
    border-radius: 6px;
  }
  /* Faint: the backdrop being edited is what's looked at. */
  .path {
    position: absolute;
    inset: 0;
    opacity: 0.4;
  }
  .main {
    display: flex;
    gap: 12px;
    align-items: flex-start;
    min-height: 0;
  }
  .canvas-box {
    flex: 1;
    min-width: 0;
    position: relative;
    overflow: hidden;
    border: 1px solid var(--border);
    border-radius: 6px;
  }
  .canvas {
    position: absolute;
    left: 0;
    top: 0;
    width: 1920px;
    height: 1080px;
    transform-origin: 0 0;
    cursor: crosshair;
  }
  .canvas:focus-visible {
    outline: 6px solid var(--accent);
    outline-offset: -6px;
  }
  .backdrop {
    position: absolute;
    inset: 0;
  }
  /* (Board px: the canvas is scaled.) */
  .link-handle {
    position: absolute;
    width: 56px;
    height: 56px;
    margin: -28px 0 0 -28px;
    border-radius: 50%;
    display: grid;
    place-items: center;
    background: #ffcc00;
    color: #000;
    border: 4px solid #000;
    font-size: 38px;
    line-height: 1;
    cursor: crosshair;
    touch-action: none;
  }
  .overlay {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
  }
  .picked-link {
    stroke: #ffcc00;
    stroke-width: 10;
    stroke-dasharray: 18 12;
  }
  .wire {
    stroke: #ffcc00;
    stroke-width: 8;
    stroke-dasharray: 20 12;
  }
  .box {
    position: absolute;
    border: 4px dashed #ffcc00;
    background: rgba(255, 204, 0, 0.12);
    pointer-events: none;
  }
  .side {
    width: 340px;
    flex-shrink: 0;
    display: flex;
    flex-direction: column;
    gap: 6px;
    max-height: 70vh;
    overflow: auto;
  }
  h4,
  h5 {
    margin: 4px 0 0;
  }
  .chip {
    display: inline-flex;
    align-items: center;
    gap: 2px;
    padding: 1px 6px;
    border-radius: 6px;
    background: var(--panel-2);
    font-size: 12px;
  }
  .ic {
    width: 18px;
    height: 18px;
    object-fit: contain;
    vertical-align: middle;
  }
  .pop {
    position: relative;
  }
  .se-wrap {
    flex: 1;
    min-height: 480px;
    display: flex;
    flex-direction: column;
  }
  .zones,
  .zone-list,
  .zone-panel {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .zones {
    margin-bottom: 8px;
  }
  .zone-list .zone {
    flex-wrap: nowrap;
  }
  /* A zone's name: its row's button, the room it has (a long one cut short: its panel has it whole). */
  .zone-name {
    min-width: 0;
    text-align: left;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  /* 🗑 last, a little apart from the rest, so a slip doesn't delete. */
  .del {
    margin-left: 8px;
  }
  .end {
    flex-wrap: nowrap;
    margin-left: auto;
  }
</style>
