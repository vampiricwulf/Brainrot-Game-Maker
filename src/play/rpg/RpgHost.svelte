<!--
  The host's controls for an RPG round (games-maker spec §10.2), the pad first at every height: the parties, a shop and
  the map on stream; the selection line; the movement pad and the minimap; the tool on the stage (a shop, a wheel, a
  question) and the card of the object clicked on the stage (or every object here); ✎ Improvise (editing the screen,
  new screens and looks, text, drawing), folded once the host folds it; then each player's tokens and stats.
-->
<script lang="ts">
  import { onDestroy, untrack, type Snippet } from 'svelte';
  import { MediaQuery } from 'svelte/reactivity';
  import { anchored, type Rect } from '../../lib/anchored';
  import { boxFit } from './boxfit';
  import { modalOpen } from '../../lib/modal';
  import { isTextField } from '../../lib/undokeys';
  import { covering } from '../../lib/covering';
  import { contextMenu, menuItem, menuOf, showMenu } from '../../lib/menustate.svelte';
  import { app, hint, toast } from '../../lib/app.svelte';
  import { announce } from '../../lib/announce';
  import { clickWord, touchScreen } from '../../lib/touch.svelte';
  import { step } from '../../lib/history.svelte';
  import type { RunContext } from '../../lib/actions';
  import { teamsOn } from '../../lib/buzz';
  import { buzzerOn } from '../../lib/remote.svelte';
  import { offersIn } from '../host/offered.svelte';
  import { newImageEl, type Dir8, type Game, type Party, type Screen, type ScreenRef, type Session } from '../../lib/model';
  import {
    activeParty,
    addScreenBeside,
    classLabel,
    DIAGONALS_OFF,
    occupiedScreens,
    DIR_ARROW,
    DIR_NAME,
    DIR_VEC,
    DIRS,
    exitOf,
    findIn,
    focusRef,
    keepFromShow,
    moveTo,
    nameParty,
    carryObjects,
    copyLook,
    screenElements,
    screenAt,
    screenSaid,
    screenSlide,
  } from '../../lib/rpg';
  import LiveScreenEditor from './LiveScreenEditor.svelte';
  import MapJump from './MapJump.svelte';
  import DrawPad from '../../editor/slide/DrawPad.svelte';
  import Stage from '../../lib/Stage.svelte';
  import AvatarToken from '../../lib/rpg/AvatarToken.svelte';
  import SlideView from '../../lib/slide/SlideView.svelte';
  import { addMediaFile } from '../../lib/media.svelte';
  import { nameList } from '../../lib/session';
  import { lastAction, logged, stepText, wornTokens } from '../../lib/toolset';
  import { bringAlong } from '../../lib/roundcopy';
  import MapView from './MapView.svelte';
  import ObjectCard from './ObjectCard.svelte';
  import InlineAsk from '../host/InlineAsk.svelte';
  import CardOffers from '../host/CardOffers.svelte';
  import {
    addLive,
    centredOn,
    focusParty,
    hiddenNames,
    hiddenObjectsHere,
    joinPartyNow,
    liveText,
    moveChoices,
    screenShownItem,
    objectAt,
    objectMenu,
    objectRowLabel,
    objectsLine,
    onObjectsLine,
    regroupAll,
    setObjectShown,
    rpgNow,
    selectionCount,
    selectionWords,
    sendPartiesOn,
    splitOff,
    START_FIRST,
    staysWords,
    stepParty,
    toggleMap,
    type RpgAsk,
    type StagePoint,
  } from './hostops';
  import { dropHover } from '../dragdrop.svelte';
  import { editScreen, screenEdit } from './screenedit.svelte';
  import { RememberedFold } from '../../lib/fold.svelte';
  import { carryShown, hiddenNow, objectSeen } from '../../lib/hidden';
  import { showAll } from '../host/stageops';
  import { itemsOnStage, slideOnStage, stageMoment } from '../../lib/stageitems';

  let {
    game,
    session,
    selected = $bindable(),
    object = $bindable(),
    selectedObjects = $bindable([]),
    again = null,
    onclear,
    mapOpen = $bindable(false),
    mapSend = $bindable(null),
    ask = $bindable(null),
    dual,
    tools,
    chips,
    onhistory,
  }: {
    game: Game;
    session: Session;
    selected: string[];
    object: string | null;
    /** The objects selected on the stage (Shift/Ctrl+click there or in the list here, or a box): they drag with the selected players. */
    selectedObjects?: string[];
    /** ↩ Select them again: while a selection just cleared or replaced can come back (5 s). */
    again?: (() => void) | null;
    /** The selection line's Clear selection: nobody and nothing selected. */
    onclear?: () => void;
    mapOpen?: boolean;
    /** The full map was opened to send these players somewhere (from their menu or their party's). */
    mapSend?: { players: string[]; label: string } | null;
    /** A name or text being asked for (＋ Screen, a new look, ＋ Text, or text right-clicked onto the stage). */
    ask?: RpgAsk | null;
    dual: boolean;
    /** The box of the tool on the stage (a shop, a wheel or dice, a question): it goes beside the pad, with the object's card. */
    tools?: Snippet;
    /** The players' chips (HostPanel's PlayerChips): the first thing in the box's right half (HOST-UX-SPEC 4.2). `only`:
     *  just those (the "＋N more ▾" list's copy); `more`: the block's last child (that button). */
    chips?: Snippet<[{ only?: string[]; more?: Snippet }?]>;
    /** Open the 📜 Log's history. */
    onhistory?: () => void;
  } = $props();
  /**
   * ✎ Improvise: open until the host first folds it, then as they left it (this computer remembers). Its questions
   * (a name for a new screen or look, text: a stage right-click's 🔤 Text here… too) show under it either way.
   */
  const improvise = new RememberedFold('jb.improviseOpen', true);
  /** The drawpad is open (drawing an object for the screen on air). */
  let drawpad = $state(false);

  /** The finished drawing goes on the screen where it was drawn, hidden until revealed; its card opens. */
  async function insertDrawing(png: Blob, box: { x: number; y: number; w: number; h: number }): Promise<void> {
    drawpad = false;
    try {
      const ref = await addMediaFile(game, png, 'drawing.png');
      const el = newImageEl(ref.id, box.w, box.h);
      Object.assign(el, { x: box.x, y: box.y, name: 'Drawing' });
      if (addLive(game, session, el, 'Add a drawing')) object = el.id;
    } catch (e) {
      toast(e instanceof Error ? e.message : String(e), 4000);
    }
  }

  const now = $derived(rpgNow(game, session));
  const world = $derived(now.world);
  const st = $derived(now.st);
  const here = $derived(st && world ? findIn(world, focusRef(st) ?? { map: '', screen: '' }) : null);
  const party = $derived(st ? activeParty(st) : undefined);
  const ctx = $derived<RunContext>({
    game,
    session,
    live: app.live,
    world,
    st,
    selected,
    teams: buzzerOn(game.settings) && teamsOn(game.settings),
    ...offersIn(session),
  });
  const obj = $derived(object ? objectAt(game, session, object) : null);
  /** How the world's objects are seen now (what the host showed: Session.reveals, hidden.ts). */
  const seen = $derived(objectSeen(session, world?.id ?? ''));
  const objects = $derived(objectsLine(game, session));
  /** One window (viewers see this panel): what it calls the secret objects here, never their names ("🙈 Hidden object 1"). */
  const aliases = $derived(here && st && !dual ? hiddenNames(st, here.screen, seen) : new Map<string, string>());
  const last = $derived(lastAction(session, session.currentRound));
  /**
   * The screen's objects that were made hidden or are hidden now (what 🙈 Hidden here listed for them): on the Objects
   * here line each has its own 👁 (or 🙈 once shown), and ✨ Show all shows them, as the row's did (HOST-UX-SPEC 4.2).
   */
  const hiddenHere = $derived(new Map(hiddenObjectsHere(game, session).map((h) => [h.el.id, h])));
  /** The line's own hidden objects (never another party's screen's in split view, nor the stage's covered items): its ✨ Show all's. */
  const lineHidden = $derived(objects.flatMap((e) => hiddenHere.get(e.id) ?? []));
  function showAllHere(): void {
    showAll(game, session, slideOnStage(session, game), itemsOnStage(session, stageMoment(session, game)), onObjectsLine(game, session));
  }
  /** A screen picked on the host map, waiting for "Move here". */
  let picked = $state<ScreenRef | null>(null);
  const pickedFound = $derived(picked && world ? findIn(world, picked) : null);
  /** The picked screen's name, as the panel may say it (one window: viewers see it, so only one they've been to). */
  const pickedName = $derived(pickedFound ? screenSaid(st, pickedFound.map, pickedFound.screen, !dual) : '');

  const variantId = $derived(here && st?.variant?.[here.screen.id]);
  /** The look on now when it isn't the screen's own (✎ Improvise's folded line says it). */
  const variantName = $derived(here?.screen.variants?.find((v) => v.id === variantId)?.name);
  /**
   * Directions with room for a new screen next to this one that the party could then go: not a side that's blocked
   * or leads elsewhere, nor a diagonal on a map without diagonal moves.
   */
  const freeDirs = $derived(
    here
      ? DIRS.filter((d) => {
          const [dx, dy] = DIR_VEC[d];
          const c = here.screen.col + dx;
          const r = here.screen.row + dy;
          return c >= 0 && r >= 0 && !screenAt(here.map, c, r) && !here.screen.exits?.[d] && (d.length === 1 || here.map.diagonals);
        })
      : [],
  );

  // Moving on (the pad, the map, a doorway, an action) closes the card of an object left behind, and a question
  // about the screen left behind.
  let cardScreen = untrack(() => here?.screen.id);
  $effect(() => {
    const at = here?.screen.id;
    if (at === cardScreen) return;
    cardScreen = at;
    if (untrack(() => obj && obj.screen.id !== at)) object = null;
    ask = null;
    pop = null;
  });

  /**
   * What's open from the box's lines: 📝 Notes' box, or a "＋N more" list (one at a time). Closed by its button again,
   * Esc, a press outside it, and the party moving on.
   */
  let pop = $state<'notes' | 'chips' | 'objects' | null>(null);
  let notesBtn = $state<HTMLElement>();
  let chipsMoreBtn = $state<HTMLElement>();
  let objsMoreBtn = $state<HTMLElement>();
  /** What boxfit.ts folded behind the two "＋N more ▾": the players' ids and the objects' ids. */
  let folded = $state<{ chips: string[]; objects: string[] }>({ chips: [], objects: [] });
  // A list closes once nothing of its own is folded any more.
  $effect(() => {
    if ((pop === 'chips' && !folded.chips.length) || (pop === 'objects' && !folded.objects.length)) pop = null;
  });
  const openPop = (k: 'notes' | 'chips' | 'objects') => (pop = pop === k ? null : k);
  /** A press outside what's open (and its button) closes it, and still does its own job; one in an open menu doesn't. */
  function popPressed(e: PointerEvent): void {
    if (!pop) return;
    const t = e.target instanceof Element ? e.target : null;
    const mine =
      pop === 'notes'
        ? '[data-screen-notes], [data-screen-notes-box]'
        : pop === 'chips'
          ? '[data-chips-more], [data-chips-more-list]'
          : '[data-objects-more], [data-objects-more-list]';
    if (t && t.closest(`.cm, ${mine}`)) return;
    pop = null;
  }
  /** Esc closes it and nothing else (not while a menu is open, a window is over it, or a text box has the keys). */
  function popKey(e: KeyboardEvent): void {
    if (e.key !== 'Escape' || !pop || contextMenu.open || modalOpen() || isTextField(e.target)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    pop = null;
  }

  /** The round's box's content (`.rh`): what an object's card finds the panel's parts from. */
  let rhEl = $state<HTMLElement>();
  /**
   * What an object's card covers (use:covering reads it each frame, so it follows the panel as it changes). One window,
   * and with the audience window when the panel is under the stage: the round's whole box and the tools row (to the
   * Amount row's top while that's open, so points can still be given; to the box's foot with no tools row in sight,
   * folded or put away while the strip asks). With the audience window and the panel beside the stage: the host notes
   * under the stage copy, when that strip is 160px tall or more (nothing there is on stream).
   */
  function cardRect(): Rect | null {
    const act = rhEl?.closest('.act');
    if (!act) return null;
    const panel = act.closest('[data-host-panel]');
    const info = document.querySelector('[data-host-info]');
    if (dual && panel?.matches('.side') && info) {
      const r = info.getBoundingClientRect();
      if (r.height >= 160) return r;
    }
    const a = act.getBoundingClientRect();
    const award = act.querySelector('[data-award-row]');
    const tools = panel?.querySelector<HTMLElement>('[data-tools-row]');
    let bottom = a.bottom;
    if (award) bottom = award.getBoundingClientRect().top;
    else if (tools && !tools.inert) {
      const t = tools.getBoundingClientRect();
      if (t.height) bottom = t.bottom;
    }
    return { left: a.left, top: a.top, right: a.right, bottom };
  }
  /**
   * One window wider than a phone held upright: the selection line goes on the top row (the pad and the minimap get the
   * room a line of its own took). On a narrow window that row is already full (the screen's name and the party
   * buttons), so it keeps a line of its own there, where who's picked reads whole.
   */
  const notNarrow = new MediaQuery('(min-width: 601px)');
  const selOnTop = $derived(!dual && notNarrow.current);

  /** An object in the list here, in or out of the selection (Shift/Ctrl+click, as on the stage). */
  function toggleObject(id: string): void {
    selectedObjects = selectedObjects.includes(id) ? selectedObjects.filter((x) => x !== id) : [...selectedObjects, id];
  }
  /** Who and what is selected, in words (one window counts a secret object, never names it). */
  const selWords = $derived(selectionWords(game, session, selected, selectedObjects, !dual));
  /** The line's count ("Selected: 3 players · 1 object"). */
  const selCount = $derived(selectionCount(game, session, selected, selectedObjects, ctx.teams));

  /** The live editor on the screen an object is on (its current look). */
  const editObject = (screen: Screen) => editScreen(st, screen);
  // (It goes with this box: hiding the controls, or another round.)
  onDestroy(() => (screenEdit.open = null));

  function editLive(): void {
    if (here) editScreen(st, here.screen);
  }

  function addScreen(d: Dir8, name: string): void {
    ask = null;
    if (!here) return;
    const { map, screen } = here;
    let id = '';
    logged(session, `Add ${name}`, () => (id = addScreenBeside(map, screen, d, name)?.id ?? ''), game);
    // The screen as the game holds it now, so what the live editor changes shows on the stage.
    const s = map.screens.find((x) => x.id === id);
    if (!s) return void toast('There’s already a screen that way');
    const way = DIR_NAME[d].toLowerCase();
    toast(`Added “${s.name}”${exitOf(map, screen, d).kind === 'open' ? `: the party can go ${way} now` : `, but the party can’t go ${way} from here`}`, 3000);
    screenEdit.open = { screen: s, slide: s.slide, title: s.name };
  }

  /** A copy of this screen's look, under a new name: it's put on, and opens in the live editor. */
  function newLook(name: string): void {
    ask = null;
    if (!here || !st) return;
    const screen = here.screen;
    const { look, ids } = copyLook(st, screen, name);
    // One step: undoing it takes the new look away again, not only back to the old one.
    logged(
      session,
      `${screen.name}: new look “${name}”`,
      () => {
        screen.variants = [...(screen.variants ?? []), look];
        carryObjects(st, ids);
        if (world) carryShown(session, world.id, ids);
        st.variant ??= {};
        st.variant[screen.id] = look.id;
      },
      game,
    );
    screenEdit.open = { screen, slide: screen.variants!.at(-1)!.slide, title: `${screen.name} (${name})` };
  }

  function setLook(v: string): void {
    if (!here || !st) return;
    const screen = here.screen;
    if (v === '+') return void (ask = { what: 'look' });
    const name = screen.variants?.find((x) => x.id === v)?.name;
    logged(session, name ? `${screen.name}: look “${name}”` : `${screen.name}: original look`, () => {
      st.variant ??= {};
      if (v) st.variant[screen.id] = v;
      else delete st.variant[screen.id];
    });
  }

  /**
   * Typed text goes on the screen hidden: where the stage was right-clicked (kept on the stage, on that pane's screen in
   * split view), else clear of the avatars. Its card opens, as for a drawing or a dropped picture.
   */
  function addText(text: string, at?: StagePoint): void {
    ask = null;
    const el = liveText(game, session, text);
    if (at) Object.assign(el, centredOn(at, el.w, el.h));
    if (!addLive(game, session, el, `Text: ${text}`, at?.screen)) return;
    object = el.id;
    if (!at) toast('Added, hidden: reveal it from its card');
  }

  /**
   * Copy a screen as it is now (default: the one on air) into the editor's game, so it's there next time. It's a step
   * of the editor's undo history.
   */
  function keep(ref: ScreenRef | null = here ? { map: here.map.id, screen: here.screen.id } : null): void {
    if (!ref || !world) return;
    if (app.game.id !== game.id) return void toast('The editor has a different game open, so there’s nowhere to keep it');
    const w = world;
    const name = w.maps.find((m) => m.id === ref.map)?.screens.find((s) => s.id === ref.screen)?.name ?? 'the screen';
    // (With the tokens, shops and files it uses that the editor's game hasn't got: made during the show. From the show's
    // live game, so a pile dropped while its token was shown on the plates is known as dropped, and kept as the game has it.)
    toast(
      step(`Kept “${name}” from the show`, () => keepFromShow(game, session, app.game, w.id, ref, st, (kept) => bringAlong(game, app.game, kept)), {
        during: 'play',
      }),
      4000,
    );
  }

  const PAD: (Dir8 | null)[] = ['nw', 'n', 'ne', 'w', null, 'e', 'sw', 's', 'se'];

  function go(d: Dir8): void {
    const why = stepParty(game, session, d);
    // (Under the title card: a hint, gone once the round starts.)
    if (why) (why === START_FIRST ? hint : toast)(why);
  }

  /** Split view on or off; on with every party in one place, it says why the stage still shows one screen. */
  function toggleSplit(): void {
    if (!st) return;
    st.split = !st.split;
    if (st.split && occupiedScreens(st).length < 2) toast('Everyone is on this screen: split view shows each party’s screen once they’re apart', 3500);
  }

  function split(): void {
    const why = splitOff(game, session, selected);
    if (why) return void toast(why);
    selected = [];
    // The new party is the one followed now: the pad (and the keys) move it.
    const pt = st && activeParty(st);
    if (pt)
      toast(
        `${nameList(pt.members.map((m) => session.players.find((pl) => pl.id === m)?.name ?? '?'))} ${pt.members.length > 1 ? 'are' : 'is'} ${pt.name} now: the pad moves them`,
        3000,
      );
  }

  /**
   * Right-click a screen on the minimap: move the party (or some players, or another party) there, or 👁 Show it on /
   * 🙈 Hide it from the viewers' map.
   */
  function mapMenu(e: MouseEvent, ref: ScreenRef, screen: Screen): void {
    if (!st) return;
    picked = ref;
    // (One window: viewers see the menu too, so a screen they haven't been to isn't named.)
    const at = world ? findIn(world, ref) : null;
    const onMap = world ? screenShownItem(session, world, ref, !dual, (t) => toast(t)) : null;
    showMenu(
      e,
      menuOf({
        heading: at ? screenSaid(st, at.map, screen, !dual) : screen.name,
        verbs: moveChoices(session, st, selected, moveHere),
        extras: [...(onMap ? [onMap] : []), { label: '⤢ Full map…', onclick: () => ((picked = null), (mapOpen = true)) }],
      }),
    );
  }

  /** Move the party (or these players) to the screen picked on the minimap. */
  function moveHere(who?: string[], label?: string): void {
    if (session.intro) return void ((picked = null), hint(START_FIRST));
    if (!picked || !world || !st) return;
    const to = picked;
    const s = st;
    const w = world;
    const name = pickedFound?.screen.name;
    logged(session, `${label ?? party?.name ?? 'Party'} to ${name}`, () => moveTo(game, s, w, to, { players: who, session }));
    // (Screen readers hear where they are now, as after a step. Only selected players: the objects selected stay.)
    if (name) announce(`${label ?? party?.name ?? 'Party'} moved to ${name}`);
    const stays = who ? staysWords(game, session, selectedObjects, !dual) : '';
    if (stays && name) toast(`${label} → ${name} · ${stays}`, 3000);
    picked = null;
  }

  /** A click picks a screen on the minimap; a double-click moves the party there at once (as on the full map). */
  let lastPick = { id: '', at: 0 };
  function pickMini(ref: ScreenRef): void {
    const now = Date.now();
    const again = lastPick.id === ref.screen && now - lastPick.at < 400;
    lastPick = { id: ref.screen, at: now };
    picked = ref;
    if (again) moveHere();
  }

  /** The players on a minimap screen were dragged onto another: every party there goes (all the dots dragged). */
  function moveDots(from: ScreenRef, to: ScreenRef): void {
    const text = sendPartiesOn(game, session, from, to);
    if (text) (text === START_FIRST ? hint : toast)(text);
  }

  /** The players to move for one dragged: the whole selection when they're part of it. */
  const withSelected = (id: string) => (selected.includes(id) ? selected : [id]);

  /** A party chip's menu: follow it, see it in split view, gather everyone there, move it, rename it. */
  function partyMenu(e: MouseEvent, pt: Party): void {
    if (!st) return;
    const s = st;
    showMenu(
      e,
      menuOf({
        heading: `${pt.name} (${nameList(pt.members.map((m) => session.players.find((pl) => pl.id === m)?.name ?? '?'))})`,
        verbs: [
          {
            label: '🎥 Follow',
            disabled: pt.id === party?.id,
            onclick: () => focusParty(game, session, pt.id),
            hint: 'Viewers see its screen; the pad moves it',
          },
          { label: '▦ Show in split view', disabled: s.parties.length < 2 || !!s.split, onclick: () => (s.split = true) },
          { label: '🚩 Regroup everyone with this party', disabled: s.parties.length < 2, onclick: () => regroupAll(game, session, pt.id) },
          { label: `📍 Send ${pt.name} to…`, onclick: () => ((mapSend = { players: [...pt.members], label: pt.name }), (mapOpen = true)) },
        ],
        rename: menuItem.rename(() => (ask = { what: 'party', party: pt.id }), { keys: false }),
      }),
    );
  }

  function renameParty(partyId: string, name: string): void {
    ask = null;
    const pt = st?.parties.find((p) => p.id === partyId);
    if (!st || !pt || name === pt.name) return;
    const s = st;
    logged(session, `Rename ${pt.name} to ${name}`, () => nameParty(s, partyId, name));
  }

  /** A player (their card on the stats strip, their chip here) dropped on a party chip: they join it. */
  function dropOnParty(e: DragEvent, pt: Party): void {
    const id = e.dataTransfer?.getData('text/x-player');
    dropHover.at = null;
    if (!id) return;
    e.preventDefault();
    const text = joinPartyNow(game, session, withSelected(id), pt.id);
    if (text) toast(text);
  }
  /** The minimap box's width, and its map's width over height: its height follows (see .mapbox). */
  let mapW = $state(0);
  let mapRatio = $state(0);
  /** The minimap's head row and the map's title above the cells (px). */
  const MAP_HEAD = 46;
</script>

<!-- An object's button, on the Objects here line or in its "＋N more ▾" list (`fromList`: a click there closes the list). -->
{#snippet objButton(el: (typeof objects)[number], fromList: boolean)}
  {@const on = selectedObjects.includes(el.id)}
  <button
    class="small obj"
    class:secret={el.secret}
    class:picked={on}
    aria-pressed={on}
    title="{el.secret ? 'Hidden from viewers. ' : ''}Click for its card, Shift+click to select it (selected players and objects drag together on the stage)"
    onclick={(e) => (e.shiftKey || e.ctrlKey || e.metaKey ? toggleObject(el.id) : ((object = el.id), fromList && (pop = null)))}
    oncontextmenu={(e) =>
      showMenu(
        e,
        objectMenu(game, session, el.id, {
          oneWindow: !dual,
          alias: aliases.get(el.id),
          cardOpen: object === el.id,
          run: ctx,
          open: () => (object = el.id),
          edit: () => editObject(here!.screen),
          closed: () => object === el.id && (object = null),
          removed: (text) => {
            toast(text, 3000);
            if (object === el.id) object = null;
          },
        }),
      )}
  >
    <!-- (Its kind after its name, unless the name says it already: "Arrival point", not "Arrival point · Arrival point".
           One window: a secret one is numbered, never named.) -->
    {#if aliases.has(el.id)}{aliases.get(el.id)}{:else}{el.name || classLabel(el.role?.class)}{el.role &&
      el.name &&
      el.name.trim().toLowerCase() !== classLabel(el.role.class).toLowerCase()
        ? ` · ${classLabel(el.role.class)}`
        : ''}{/if}
  </button>
{/snippet}

{#snippet objEye(el: (typeof objects)[number])}
  {@const h = hiddenHere.get(el.id)}
  {#if h}
    {@const shut = hiddenNow(session, h)}
    {@const label = objectRowLabel(game, session, el.id, !dual)}
    <button
      class="small eye"
      data-hidden-object={el.id}
      aria-label={shut ? `Show ${label} to viewers` : `Hide ${label} again`}
      title={shut ? 'Show it to viewers (Q shows the next one, in order)' : 'Hide it from viewers again'}
      onclick={() => setObjectShown(game, session, el.id, shut)}>{shut ? '👁' : '🙈'}</button
    >
  {/if}
{/snippet}

<!-- What's selected, players and objects, with one Clear selection for both: a count in a slot of one width (the stage
     keeps its size as it changes). ↩ Select them again sits apart from it, so a double-click can't undo a clear. -->
{#snippet selLine()}
  {#if again}<button class="link again" onclick={again} title="Bring back what was selected">↩ Select them again</button>{/if}
  {#if selCount}
    <!-- A count in a slot of one width: picking a player never rewraps the row nor moves a chip under the pointer. Who
         and what, and how, are its tooltip (and what a screen reader says). -->
    {@const how = `drag one on the stage to move them all${touchScreen.on ? '' : ' · Esc clears'}`}
    <span class="words" title="{selWords} · {how}" aria-label="Selected: {selWords}"><b>Selected:</b> {selCount}</span>
    <button class="ghost small x" onclick={() => onclear?.()} title="Clear selection (Esc)" aria-label="Clear selection">✕</button>
  {:else if !again}
    {@const none = `Nothing selected · ${clickWord()} players, or drag a box on the stage to select several`}
    <span class="muted words" title={none}>Nothing selected</span>
  {/if}
{/snippet}

<!-- ✎ Improvise's fold button, at the end of the Objects here line (or under an object's card): its tools open under it. -->
{#snippet improvFold()}
  <button
    class="ghost small fold"
    data-improvise-fold
    aria-expanded={improvise.open}
    onclick={() => improvise.set(!improvise.open)}
    title={improvise.open
      ? 'Fold the improvising tools away (this computer remembers)'
      : 'Change this screen while the game runs: edit it, add a screen or a look, text, a drawing'}
    >{improvise.open ? '▾' : '▸'} ✎ Improvise{#if !improvise.open && variantName}<span class="muted">{' '}· 🎭 {variantName}</span>{/if}</button
  >
{/snippet}

<svelte:window onpointerdowncapture={popPressed} onkeydowncapture={popKey} />

{#if world && st}
  <div class="rh" bind:this={rhEl} use:boxFit={{ onfit: (f) => (folded = f) }}>
    <div class="lay">
      <!-- The pad and the map: the box's left column, the box's height, where it's wide (900px and up); else under the top
           row, as before. First in the markup, so first in Tab's order too. -->
      <div class="nav">
        <div class="pad" role="group" aria-label="Move the party">
          {#each PAD as d, i (i)}
            {#if d && here}
              {@const e = exitOf(here.map, here.screen, d)}
              {@const dest = e.kind === 'open' || e.kind === 'warp' ? findIn(world, e.to) : null}
              <button
                class="dir"
                class:blocked={e.kind === 'blocked'}
                disabled={e.kind === 'none'}
                onclick={() => go(d)}
                title="{DIR_NAME[d]}: {dest
                  ? screenSaid(st, dest.map, dest.screen, !dual)
                  : e.kind === 'blocked'
                    ? `blocked${e.note ? ` (${e.note})` : ''}`
                    : d.length === 2 && !here.map.diagonals
                      ? DIAGONALS_OFF
                      : 'nothing there'}"
                aria-label="Go {DIR_NAME[d]}">{e.kind === 'blocked' ? '🚫' : DIR_ARROW[d]}</button
              >
            {:else if d}
              <button class="dir" disabled aria-label="Go {DIR_NAME[d]}">{DIR_ARROW[d]}</button>
            {:else}
              <button class="dir mid" onclick={() => regroupAll(game, session)} disabled={st.parties.length < 2} title="Regroup (G)" aria-label="Regroup"
                >⊙</button
              >
            {/if}
          {/each}
        </div>

        <!-- No taller than the map needs (a small world left an empty band under it), at most 200px. -->
        <div
          class="mapbox"
          data-minimap
          bind:clientWidth={mapW}
          style:max-height={mapRatio && mapW ? `min(200px, ${Math.round(mapW / mapRatio) + MAP_HEAD}px)` : '200px'}
        >
          <div class="row mini-head">
            <span class="spacer"></span>
            <button class="small" onclick={() => (mapOpen = true)} title="J: every map, big, to jump anywhere" aria-label="⤢ Full map">⤢ Full map</button>
          </div>
          <MapView
            {world}
            {st}
            reveals={session.reveals}
            players={session.players}
            audience={false}
            hide={!dual}
            focus={focusRef(st)}
            only={here?.map.id}
            fit
            near={{ cols: 7, rows: 5 }}
            {picked}
            onpick={pickMini}
            onmenu={mapMenu}
            onmove={moveDots}
            bind:ratio={mapRatio}
          />
        </div>
      </div>
      <div class="rest">
        <!-- (One window wider than 600px: the selection line is on it, so it stays in sight at the box's top as the box scrolls,
             and the pad and the minimap get the room a line of their own took.) -->
        <div class="row top" class:withsel={selOnTop}>
          <b class="where">🗺️ {here ? `${here.map.name} · ${here.screen.name}` : 'Nowhere'}</b>
          <!-- One window: the notes' slot, there on every screen, note or none: 📝 Notes, its tooltip the notes, a click
               opening them whole. A screen's note never pushes 🗺️ Map on stream to a second line, so the buttons, the pad
               and the minimap keep their places from screen to screen. -->
          {#if !dual}
            {@const notes = [here?.screen.hostNotes, now.round?.hostNotes && `Round: ${now.round.hostNotes}`].filter(Boolean).join('\n')}
            <!-- (One width on every screen, note or none: with none, the button is there unseen, so the row's buttons keep
                 their places.) -->
            <span class="notes-slot" data-screen-notes title={notes || undefined}>
              <button
                class="small ghost notesbtn"
                aria-expanded={pop === 'notes'}
                style:visibility={notes ? undefined : 'hidden'}
                inert={!notes}
                aria-hidden={notes ? undefined : 'true'}
                bind:this={notesBtn}
                onclick={() => openPop('notes')}>📝 Notes</button
              >
            </span>
            {#if pop === 'notes' && notes}
              <!-- The notes whole, a line each: the panel shows them already (in the button's tooltip). -->
              <div
                class="notesbox"
                role="note"
                data-screen-notes-box
                use:anchored={{ anchor: notesBtn, side: 'below', align: 'start', within: '.panel', gap: 4, minHeight: 64 }}
              >
                {#if here?.screen.hostNotes}<div>📝 {here.screen.hostNotes}</div>{/if}
                {#if now.round?.hostNotes}<div>📝 Round: {now.round.hostNotes}</div>{/if}
              </div>
            {/if}
            {#if selOnTop}<span class="sel" data-rpg-sel>{@render selLine()}</span>{/if}
          {:else}
            <span class="spacer"></span>
          {/if}
          {#each st.parties as pt (pt.id)}
            {@const lead = session.players.find((pl) => pl.id === pt.members[0])}
            <button
              class="small party"
              class:on={pt.id === party?.id}
              aria-current={pt.id === party?.id ? 'true' : undefined}
              class:drop-on={dropHover.at === `party:${pt.id}`}
              style:border-color={lead?.color}
              data-party={pt.id}
              onclick={() => focusParty(game, session, pt.id)}
              oncontextmenu={(e) => partyMenu(e, pt)}
              ondragover={(e) => {
                if (!e.dataTransfer?.types.includes('text/x-player')) return;
                e.preventDefault();
                dropHover.at = `party:${pt.id}`;
              }}
              ondragleave={() => dropHover.at === `party:${pt.id}` && (dropHover.at = null)}
              ondrop={(e) => dropOnParty(e, pt)}
              title="Follow this party (the pad moves it): {nameList(
                pt.members.map((m) => session.players.find((pl) => pl.id === m)?.name ?? '?'),
              )}. Right-click for more; drop a player here to add them"
            >
              {pt.name} ({pt.members.length})
            </button>
          {/each}
          <button class="small" onclick={split} title="The selected players become their own party">✂ Split off selected</button>
          {#if st.parties.length > 1}
            <button class="small" onclick={() => regroupAll(game, session)} title="G: everyone back together, here">🚩 Regroup</button>
            <button class="small" class:on={st.split} aria-pressed={!!st.split} onclick={toggleSplit} title="Show every party's screen at once"
              >▦ Split view</button
            >
          {/if}
          <button
            class="small"
            class:on={st.mapShown}
            aria-pressed={!!st.mapShown}
            onclick={() => toggleMap(game, session)}
            title="V: show the map to viewers (on the audience's screen), or hide it">🗺️ Map on stream</button
          >
        </div>

        <!-- (With an audience window, or on a narrow window, the selection line is a row of its own here; else it's on the
             top row.) -->
        {#if !selOnTop}
          <div class="row sel" data-rpg-sel>{@render selLine()}</div>
        {/if}

        <!-- A party's new name, asked by its chip's menu: here, by the chips. -->
        {#if ask?.what === 'party'}
          {@const a = ask}
          {@const pt = st.parties.find((p) => p.id === a.party)}
          {#key a}
            <InlineAsk
              text="New name for {pt?.name ?? 'the party'}:"
              field="Party name"
              value={pt?.name ?? ''}
              ok="✎ Rename"
              onok={(name) => renameParty(a.party, name)}
              oncancel={() => (ask = null)}
            />
          {/key}
        {/if}
        <!-- A screen picked on the minimap: its buttons on a row of their own, never above the map (the map stays put
             between the two clicks of a double-click), its name whole. -->
        {#if picked && pickedFound}
          <div class="row pickrow" data-map-pick>
            <span class="name">→ <b>{pickedName}</b></span>
            <button class="small" onclick={() => moveHere()} title="Move {party?.name ?? 'the party'} to {pickedName}"
              >📍 Move {party?.name ?? 'party'} here</button
            >
            {#if selected.length}<button
                class="small"
                onclick={() => moveHere(selected, `${selected.length} selected`)}
                title="Move only the {selected.length} selected to {pickedName}">Only selected ({selected.length})</button
              >{/if}
            <button class="small ghost" onclick={() => (picked = null)} title="Pick no screen">Cancel</button>
          </div>
        {/if}
        <div class="side">
          <!-- The players' chips first (HOST-UX-SPEC 4.2): a click selects, a right-click or a long press opens their menu,
               whose turn it is wears the ★; one can be dragged onto a party to join it. -->
          {@render chips?.({ more: chipsMore })}
          {#snippet chipsMore()}
            <!-- The chips that don't fit, folded behind this (boxfit.ts writes its count and shows it). Ringed while a folded
                 player is selected: never lost from sight. -->
            <button
              class="small more"
              data-chips-more
              hidden
              aria-label="{folded.chips.length} more players"
              aria-expanded={pop === 'chips'}
              class:has-on={folded.chips.some((id) => selected.includes(id))}
              title={nameList(folded.chips.map((id) => session.players.find((pl) => pl.id === id)?.name ?? '?'))}
              bind:this={chipsMoreBtn}
              onclick={() => openPop('chips')}><span data-more-count></span></button
            >
          {/snippet}
          {#if pop === 'chips' && folded.chips.length}
            <div
              class="morebox"
              role="group"
              aria-label="More players"
              data-chips-more-list
              use:anchored={{ anchor: chipsMoreBtn, side: 'below', align: 'start', within: dual ? undefined : '.panel', gap: 4, minHeight: 64 }}
            >
              {@render chips?.({ only: folded.chips })}
            </div>
          {/if}
          <!-- The tool on the stage (a shop, a wheel, a question): beside the pad, over the object's card it came from (in one
               window, at the top of that card's box over the tools row). -->
          {#if !obj || dual}{@render tools?.()}{/if}
          {#snippet objBody(o: NonNullable<typeof obj>)}
            <ObjectCard
              el={o.el}
              screen={o.screen}
              {world}
              {st}
              {ctx}
              {dual}
              alias={dual ? undefined : hiddenNames(st, o.screen, seen).get(o.el.id)}
              onclose={() => (object = null)}
              onedit={() => editObject(o.screen)}
              onkeep={app.playerOnly ? undefined : () => keep({ map: o.map.id, screen: o.screen.id })}
            />
            <!-- (A 🤫 card its buttons offer shows here, under it.) -->
            <CardOffers {game} {session} {dual} at="object:{o.el.id}" />
          {/snippet}
          {#if obj}
            <!-- An object's card: one box fixed over what it covers (cardRect), pushing nothing in the box down. One window:
                 the whole box and the tools row (the pad and the map under it), the tool on the stage at its top; with the
                 audience window, the host notes under the stage copy. -->
            {#key obj.el.id}
              <div class="overtools" data-over-tools use:covering={{ rect: cardRect }}>
                {#if !dual}{@render tools?.()}{/if}
                {@render objBody(obj)}
              </div>
            {/key}
          {/if}
          <div class="things">
            <!-- The Objects here line: each object (a click for its card), a hidden one dashed with its own 👁 (it was 🙈
                   Hidden here's: HOST-UX-SPEC 4.2), then ✎ Improvise's fold button at its end. -->
            <div class="objs" data-objects-line>
              <span class="muted small lead">Objects here (or {clickWord()} one on the stage):</span>
              {#each objects as el (el.id)}
                <span class="objwrap" data-fold-item={el.id}>{@render objButton(el, false)}{@render objEye(el)}</span>
              {:else}
                <span class="muted small">None on this screen.</span>
              {/each}
              <!-- The objects that don't fit, folded behind this (boxfit.ts writes its count and shows it). -->
              <button
                class="small more"
                data-objects-more
                hidden
                aria-label="{folded.objects.length} more objects here"
                aria-expanded={pop === 'objects'}
                class:has-on={folded.objects.some((id) => selectedObjects.includes(id))}
                title="The rest of the objects here"
                bind:this={objsMoreBtn}
                onclick={() => openPop('objects')}><span data-more-count></span></button
              >
              {#if pop === 'objects' && folded.objects.length}
                <div
                  class="morebox"
                  role="group"
                  aria-label="More objects here"
                  data-objects-more-list
                  use:anchored={{ anchor: objsMoreBtn, side: 'below', align: 'start', within: dual ? undefined : '.panel', gap: 4, minHeight: 64 }}
                >
                  {#each objects.filter((o) => folded.objects.includes(o.id)) as el (el.id)}
                    <span class="objwrap">{@render objButton(el, true)}{@render objEye(el)}</span>
                  {/each}
                </div>
              {/if}
              {#if lineHidden.filter((h) => hiddenNow(session, h)).length > 1}
                <button class="small" onclick={showAllHere}>✨ Show all</button>
              {/if}
              <span class="spacer"></span>
              {@render improvFold()}
            </div>
            <!-- ✎ Improvise's tools, under the Objects line once its button opens them (this computer remembers); its questions
                 show here either way. -->
            {#if improvise.open || (ask && here && ask.what !== 'party')}<div class="improv-box" data-improvise>
                {#if improvise.open}<div class="row improv">
                    <button class="small" onclick={editLive} title="Change this screen while the game runs">✎ Edit screen</button>
                    <select
                      class="small"
                      aria-label="Add a screen"
                      disabled={!freeDirs.length}
                      title={freeDirs.length ? 'An empty screen next to this one' : 'No open side here without a screen'}
                      onchange={(e) => {
                        const d = e.currentTarget.value as Dir8;
                        e.currentTarget.value = '';
                        e.currentTarget.blur();
                        if (d) ask = { what: 'screen', dir: d };
                      }}
                    >
                      <option value="">＋ Screen…</option>
                      {#each freeDirs as d (d)}<option value={d}>{DIR_ARROW[d]} {DIR_NAME[d]}</option>{/each}
                    </select>
                    <select
                      class="small"
                      aria-label="Look"
                      value={variantId ?? ''}
                      onchange={(e) => {
                        const v = e.currentTarget.value;
                        e.currentTarget.value = variantId ?? '';
                        e.currentTarget.blur();
                        setLook(v);
                      }}
                      title="Other looks for this screen (the village, on fire): a new one starts as a copy of this one"
                    >
                      <option value="">🎭 Original look</option>
                      {#each here?.screen.variants ?? [] as v (v.id)}<option value={v.id}>🎭 {v.name}</option>{/each}
                      <option value="+">＋ New look…</option>
                    </select>
                    <button class="small" onclick={() => (ask = { what: 'text' })} title="Type text onto the screen">＋ Text</button>
                    <button
                      class="small"
                      onclick={() => (drawpad = true)}
                      title="Draw an object over this screen (as many strokes as it takes), then insert it: make it an item, a zone, a hazard… (or drop a picture on the stage)"
                    >
                      ✏️ Draw
                    </button>
                    <span class="muted small drop-hint">or drop a picture on the stage</span>
                    <span class="spacer"></span>
                    <!-- (An exported player-only file has no editor to keep it in.) -->
                    {#if !app.playerOnly}
                      <button
                        class="small"
                        onclick={() => keep()}
                        title="Copy this screen as it is now (its looks and added objects) into the game in the editor, so it's there next time"
                      >
                        💾 Keep for next time
                      </button>
                    {/if}
                  </div>{/if}
                {#if ask && here && ask.what !== 'party'}
                  {@const a = ask}
                  <!-- Fresh for every question, so a new one starts with its own text. -->
                  {#key a}
                    {#if a.what === 'screen'}
                      <InlineAsk
                        text="Name of the new screen {DIR_ARROW[a.dir]} (viewers see it on the map once visited):"
                        field="Screen name"
                        value="New {DIR_NAME[a.dir].toLowerCase()} of {here.screen.name}"
                        ok="＋ Add screen"
                        onok={(name) => addScreen(a.dir, name)}
                        oncancel={() => (ask = null)}
                      />
                    {:else if a.what === 'look'}
                      <InlineAsk
                        text="Name of the new look (a copy of this one to change, e.g. On fire):"
                        field="Look name"
                        value="New look"
                        ok="＋ Add look"
                        onok={newLook}
                        oncancel={() => (ask = null)}
                      />
                    {:else}
                      <InlineAsk
                        text="Text to put {a.at ? 'here' : 'on the screen'} (hidden until you reveal it):"
                        field="Text"
                        ok="＋ Add text"
                        onok={(text) => addText(text, a.at)}
                        oncancel={() => (ask = null)}
                      />
                    {/if}
                  {/key}
                {/if}
              </div>{/if}
          </div>
          {#if last}<button class="muted small last" data-last onclick={onhistory} title="Ctrl+Z undoes it · click for the whole history"
              >Last: {stepText(last, !dual)}</button
            >{/if}
        </div>
      </div>
    </div>
  </div>
  {#if drawpad && here}
    {@const scr = here.screen}
    <DrawPad title="Draw on {scr.name}" oninsert={insertDrawing} oncancel={() => (drawpad = false)}>
      {#snippet backdrop()}
        <Stage>
          <SlideView slide={{ ...screenSlide(st, scr), elements: screenElements(st, scr, false, seen) }} mode="edit" fallbackBg="#2f6b3a" />
          <!-- The players where they stand, so a drawing can go over or around them. -->
          {#each session.players.filter((pl) => st.positions[pl.id]?.screen === scr.id && !st.positions[pl.id]?.hidden) as pl (pl.id)}
            {@const pos = st.positions[pl.id]}
            <div class="pad-token" style:left="{pos.x}px" style:top="{pos.y}px">
              <AvatarToken player={pl} size={120} worn={wornTokens(game, session, pl.id)} />
            </div>
          {/each}
        </Stage>
      {/snippet}
    </DrawPad>
  {/if}
  {#if mapOpen}
    <MapJump
      {game}
      {session}
      {world}
      {st}
      {selected}
      send={mapSend}
      stays={staysWords(game, session, selectedObjects, !dual)}
      onclose={() => ((mapOpen = false), (mapSend = null))}
    />
  {/if}
  {#if screenEdit.open}
    {@const live = screenEdit.open}
    <LiveScreenEditor {world} {st} {dual} screen={live.screen} slide={live.slide} title={live.title} onclose={() => (screenEdit.open = null)} />
  {/if}
{:else}
  <!-- (The tool on the stage keeps its box here too.) -->
  {@render tools?.()}
  {#if world}
    <div class="muted">{world.name} has no screen to start on: add one to its map in the editor.</div>
  {:else}
    <div class="muted">This RPG round has no world to play (pick one in the editor).</div>
  {/if}
{/if}

<style>
  .rh {
    display: flex;
    flex-direction: column;
    gap: 8px;
    container-type: inline-size;
  }
  .improv-box {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .fold {
    flex-shrink: 0;
  }
  /* In a narrow panel the hint gives its line back (✏️ Draw's tooltip says it too): the pad and the map stay higher up. */
  @container (width < 560px) {
    .drop-hint {
      display: none;
    }
  }
  .row {
    display: flex;
    gap: 6px;
    align-items: center;
    flex-wrap: wrap;
  }
  .where {
    font-size: 14px;
  }
  /* 📝 Notes' slot: one width on every screen, note or none, so the row wraps the same way on every screen. */
  .notes-slot {
    flex: none;
    display: flex;
  }
  /* The notes whole, opened from 📝 Notes, over the box (as an object's card's background). */
  .notesbox {
    width: min(480px, calc(100vw - 32px));
    max-height: 60vh;
    overflow: hidden auto;
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding: 8px 10px;
    font-size: 12px;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    background: var(--panel);
    border: 1px solid var(--border);
    border-radius: 8px;
    box-shadow: 0 6px 18px rgba(0, 0, 0, 0.5);
  }
  .party {
    border-width: 2px;
  }
  /* A party's or an object's long name wraps instead of making the box scroll sideways (a button is one line app-wide). */
  .party,
  .obj {
    max-width: 100%;
    white-space: normal;
    overflow-wrap: anywhere;
    text-align: left;
  }
  /* A dragged player (or avatar) would join this party. */
  .party.drop-on {
    outline: 2px dashed var(--accent);
    outline-offset: 2px;
  }
  .improv select {
    padding: 2px 6px;
  }
  /* (A touch screen, no mouse: ＋ Screen… and the other menus at least 28px to tap, not 22px.) */
  @media (hover: none) {
    select {
      min-height: 28px;
    }
  }
  /* Narrow (under 900px: the audience window's column, a tablet, a phone): the top row, the selection line, then the pad
     and the map, a picked screen's row, then the chips and the objects, beside the pad when they fit. (.rh is the size
     container, which can't style itself: hence .lay.) */
  .lay {
    display: flex;
    flex-wrap: wrap;
    gap: 8px 12px;
    align-items: flex-start;
  }
  .rest {
    display: contents;
  }
  .top {
    order: 1;
    flex: 0 0 100%;
  }
  .rest > .sel {
    order: 2;
    flex: 0 0 100%;
  }
  /* (InlineAsk's root: a party's new name.) */
  .rest > :global(.ia) {
    order: 3;
    flex: 0 0 100%;
  }
  .nav {
    order: 4;
    flex: 1 1 332px;
    max-width: 552px;
    min-width: 0;
    display: flex;
    gap: 12px;
    align-items: flex-start;
  }
  .pad {
    display: grid;
    grid-template-columns: repeat(3, 38px);
    grid-auto-rows: 38px;
    gap: 3px;
    flex-shrink: 0;
    /* (Its 120px, never stretched to the map's height beside it.) */
    align-self: flex-start;
  }
  .dir {
    padding: 0;
    font-size: 18px;
    font-weight: 800;
  }
  .dir.blocked {
    font-size: 14px;
  }
  .dir.mid {
    font-size: 16px;
  }
  /* The whole map shows (it's fitted into the box), the party's screen included. Shorter on a short window, so the
     players' row below stays in sight; never taller than the map needs (its inline max-height). */
  .mapbox {
    flex: 1 1 200px;
    min-width: 0;
    max-width: 420px;
    height: clamp(110px, 20vh, 200px);
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .pad-token {
    position: absolute;
    transform: translate(-50%, -50%);
  }
  /* One line, so the map below keeps its size: just ⤢ Full map. */
  .mini-head {
    gap: 4px;
    flex-wrap: nowrap;
  }
  /* A picked screen's row: its name wraps whole, and so does the row. */
  .pickrow {
    order: 5;
    flex: 0 0 100%;
    font-size: 12px;
  }
  .pickrow .name {
    overflow-wrap: anywhere;
    min-width: 0;
  }
  .side {
    order: 6;
    flex: 1 1 320px;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .things {
    display: flex;
    flex-direction: column;
    gap: 4px;
    min-width: 0;
  }
  /* Wide (900px and up: one window from 1024 wide). The pad and the map are the box's left column, the box's height
     (--box-h, from boxFit: never what is beside them); everything else is beside them, so a top row that wraps never
     pushes the pad down. */
  @container (width >= 900px) {
    .lay {
      display: grid;
      grid-template-columns: clamp(332px, 32cqw, 480px) minmax(0, 1fr);
      gap: 12px;
      align-items: start;
    }
    /* (First, as in the markup: the narrow layout's order is for .rest's parts, which are .lay's own there.) */
    .nav {
      order: 0;
      max-width: none;
      align-items: stretch;
      height: max(120px, min(200px, var(--box-h, 200px)));
    }
    .mapbox {
      max-width: none;
      height: 100%;
      min-height: 0;
    }
    .rest {
      display: flex;
      flex-direction: column;
      gap: 8px;
      min-width: 0;
    }
    /* (The narrow layout's flex sizes are widths: in this column they'd be heights.) */
    .rest > * {
      flex: none;
    }
    .side {
      display: grid;
      grid-template-columns: minmax(0, 1.5fr) minmax(0, 1fr);
      gap: 4px 12px;
      align-content: start;
      /* (Each its own height: the chips' block stretched to the objects' beside it would stretch its chips too.) */
      align-items: start;
    }
    .side > :global(*) {
      grid-column: 1 / -1;
    }
    .side > :global([data-host-players]) {
      grid-column: 1;
      grid-row: 1;
    }
    .side > .things {
      grid-column: 2;
      grid-row: 1;
    }
  }
  .objs {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px;
  }
  .objs > .lead {
    overflow-wrap: anywhere;
  }
  /* An object with its own 👁, folded as one. */
  .objwrap {
    display: inline-flex;
    gap: 2px;
    max-width: 100%;
  }
  /* "＋N more ▾": ringed (the selected look) while one it holds is selected. */
  .more.has-on {
    border-color: #ffcc00;
    box-shadow: 0 0 0 1px #ffcc00;
    background: rgba(255, 204, 0, 0.12);
  }
  /* (The chips' copy takes the list's width and wraps in it.) */
  .morebox > :global([data-chips-copy]) {
    flex: 1 1 100%;
    min-width: 0;
  }
  /* What "＋N more ▾" holds, over the box (as an object's card's background). */
  .morebox {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    padding: 8px;
    width: min(520px, calc(100vw - 32px));
    max-height: 60vh;
    overflow: hidden auto;
    background: var(--panel);
    border: 1px solid var(--border);
    border-radius: 8px;
    box-shadow: 0 6px 18px rgba(0, 0, 0, 0.5);
  }
  .obj.secret {
    opacity: 0.6;
    border-style: dashed;
  }
  /* Selected: the one selected look in the stage's yellow (the host's copy rings it so, and a box drawn there is
     filled so). */
  .obj.picked {
    border-color: #ffcc00;
    box-shadow: 0 0 0 1px #ffcc00;
    background: rgba(255, 204, 0, 0.12);
  }
  .link {
    padding: 0;
    border: none;
    background: none;
    color: var(--accent);
    font-size: inherit;
    text-decoration: underline;
  }
  /* A count (its tooltip has who and what), 28px tall with or without ✕; a line that wraps grows, never spills. In sight as
     the box scrolls (its last resort). */
  .sel {
    position: sticky;
    top: 0;
    z-index: 3;
    background: var(--panel);
    flex-wrap: wrap;
    min-height: 28px;
    font-size: 12px;
  }
  /* One window: the selection line takes the top row's room left, between 📝 Notes' slot and the party buttons (a count:
     it wraps if it must, never cut short); the row is pinned at the box's top in its place. */
  .top.withsel {
    position: sticky;
    top: 0;
    z-index: 3;
    background: var(--panel);
  }
  .top.withsel > .sel {
    position: static;
    display: flex;
    align-items: center;
    gap: 8px;
    /* (The row's room left, whatever it says: picking a player never rewraps the row. At least room for "Selected: 8
       players · 12 objects" and ✕ on one line.) */
    flex: 2 1 0;
    min-width: 21em;
    height: auto;
  }
  .sel .words {
    flex: 1 1 auto;
    min-width: 0;
  }
  .sel .again {
    flex-shrink: 0;
  }
  .sel .x {
    flex-shrink: 0;
    margin-left: auto;
    padding: 0 8px;
  }
  /* (It wraps, never cut to "…": the 📜 Log has it whole too.) */
  .last {
    display: block;
    max-width: 100%;
    padding: 0;
    border: none;
    background: none;
    text-align: left;
    white-space: normal;
    overflow-wrap: anywhere;
  }
  .last:hover {
    text-decoration: underline;
  }
  /* A hidden object's own 👁 (or 🙈 once shown), right after it. */
  .eye {
    margin-left: -2px;
    padding-inline: 6px;
  }
  .small {
    font-size: 12px;
  }
  /* An object's card in one window (see its place above): over the Objects line and the tools row, the box's right half
     wide, scrolling when it's tall. */
  .overtools {
    display: flex;
    flex-direction: column;
    gap: 6px;
    overflow: hidden auto;
    background: var(--panel);
    border-radius: 8px;
    box-shadow: 0 6px 18px rgba(0, 0, 0, 0.5);
  }
</style>
