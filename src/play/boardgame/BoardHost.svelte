<!--
  The host's controls for a board-game round, the turn first: the turn box (its first line says what to do; one slot,
  🎲 Roll then ▶ Move in the same place, beside the Steps box, ⤺ Move back and 📍 Send to…), the round's own dice or wheel
  under it, a fork's ways (the passed and landed spaces' buttons are by the blue button: OwedList). Beside the stage that part
  sits at the column's foot, by the blue button. Then the card of a space clicked on the stage; the turn order in one
  line (✎ Change unfolds it: drag to reorder, click a name for their turn, 🔀 Shuffle); ✎ Edit board, the spaces' cards,
  what's on screen and the shops; and each player's tokens and stats. Next turn ▶ is the panel's blue button (the
  play screen's, goon.ts), never here.
-->
<script lang="ts">
  import { tick, type Snippet } from 'svelte';
  import { app, hint, toast } from '../../lib/app.svelte';
  import { textOn } from '../../lib/colors';
  import { clickWord, keyNote, touchScreen } from '../../lib/touch.svelte';
  import { describeAction, needsTail, overruleHint, picksWho, screenTargetWords, whoArrow, type ActionOn, type RunContext } from '../../lib/actions';
  import { teamsOn } from '../../lib/buzz';
  import { buzzerOn } from '../../lib/remote.svelte';
  import {
    ARROW_SIGN,
    clampSteps,
    currentPlayer,
    forkArrows,
    MAX_STEPS,
    moverWords,
    spaceById,
    spaceListShown,
    spaceShown,
    turnPlayed,
    unrevealed,
    waysOn,
  } from '../../lib/boardgame';
  import { spaceSeen } from '../../lib/hidden';
  import { DragOrder } from '../../lib/dragorder.svelte';
  import { type Action, type BoardZone, type Game, type Mover, type Session } from '../../lib/model';
  import MoveBy from '../../lib/MoveBy.svelte';
  import { anchored } from '../../lib/anchored';
  import { liveGame } from '../../lib/tokens';
  import { lastAction, logged, stepText } from '../../lib/toolset';
  import { overlayDoneAt, toolOverlay } from '../../lib/live';
  import {
    boardNow,
    busyZones,
    isMover,
    moveOwes,
    moveNow,
    moverDiceName,
    offBoard,
    playerName,
    reorderTurns,
    rollMover,
    runZoneAction,
    setMover,
    sideWaits,
    sendNow,
    setTurn,
    setWinShown,
    turnOrder,
    winLine,
    zoneRollOf,
  } from './bgops';
  import SpaceCard from './SpaceCard.svelte';
  import { START_FIRST, type TokenAskReq } from '../rpg/hostops';
  import { offerMenu, step as nextStep, type NextAction } from '../host/slots.svelte';
  import { stepItem, type StageItem } from '../host/stagemenu';
  import StepButton from '../host/StepButton.svelte';
  import { VERBS } from '../host/verbs';
  import { offersIn } from '../host/offered.svelte';
  import { boardEdit, setEditing } from './boardedit.svelte';
  import { markZoneRolled, zoneRolled } from './zoneturn.svelte';
  import BoardEditPanel from './BoardEditPanel.svelte';
  import CardOffers from '../host/CardOffers.svelte';
  import { RememberedFold } from '../../lib/fold.svelte';
  import { oneShot } from '../../lib/oneshot';
  import Peek from '../host/Peek.svelte';
  import GiveRow from '../host/GiveRow.svelte';

  let {
    game,
    session,
    selected = $bindable(),
    steps = $bindable(null),
    space = $bindable(null),
    dual,
    ring = null,
    side = false,
    mover,
    onhistory,
    onwhofirst,
    onmoveby,
    onasktoken,
  }: {
    game: Game;
    session: Session;
    selected: string[];
    /** The steps to move, typed or rolled (Enter moves them too). The play screen fills and empties it (H hides this panel). */
    steps?: number | null;
    /**
     * The space whose card is open (clicked on the stage), or `zone:<id>` for an off-board zone's (its label on the stage,
     * its line in 📍 Spaces…, its entry on the notes row): one card at a time, Esc closing either.
     */
    space?: string | null;
    dual: boolean;
    /** The box button that wears the ring (the check's first thing left): 'turnslot', the slot or the only way on. */
    ring?: string | null;
    /** Beside the stage (a wide window): the turn box and the landing go at the column's foot, by the blue button. */
    side?: boolean;
    /** The round's own dice or movement wheel's box, once rolled or spun: it goes under the turn box. */
    mover?: Snippet;
    /** Open the 📜 Log's history. */
    onhistory?: () => void;
    /** 🏁 Roll-off: who goes first (O): everyone rolls, the highest's turn. */
    onwhofirst?: () => void;
    /** 🎲 Move by… on the stage's menu (Shift+D): Move by in the turn box, focused. */
    onmoveby?: () => void;
    /** A zone's screen's 💠 Give: a one-of-a-kind token someone else holds, the panel's strip asks to move it. */
    onasktoken?: (a: TokenAskReq) => void;
  } = $props();

  const now_ = $derived(boardNow(game, session));
  const round = $derived(now_.round);
  const bs = $derived(now_.bs);
  const turnId = $derived(bs ? currentPlayer(bs) : undefined);
  const turnName = $derived(playerName(session, turnId));
  const fork = $derived(bs?.fork);
  const forkSpace = $derived(round && fork ? spaceById(round, fork.at) : undefined);
  /** The ways on from the fork, as the move saw them (backwards when it was going back). */
  const forkWays = $derived(round && bs && fork ? waysOn(round, fork.at, fork.came ?? bs.prev?.[fork.playerId], fork.stepsLeft < 0) : []);
  /** The arrow key that picks each of them (HOST-UX-SPEC 3.2). */
  const forkArrowsNow = $derived(round && fork ? forkArrows(round, { at: fork.at, ways: forkWays }) : {});
  const last = $derived(bs?.last);
  const landed = $derived(round && last?.landed ? spaceById(round, last.landed) : undefined);
  /** One-space boards: where the player whose turn it is can go (not straight back along a two-way link). */
  const turnSpace = $derived(turnId ? bs?.positions[turnId]?.space : undefined);
  const stepWays = $derived(round && bs && turnSpace ? waysOn(round, turnSpace, turnId ? bs.prev?.[turnId] : undefined) : []);
  // (A 🤫 card its landing box's buttons offer shows under the turn, where they were pressed.)
  const ctx = $derived<RunContext>({
    game,
    session,
    live: app.live,
    board: round,
    bs,
    hide: !dual,
    selected,
    teams: buzzerOn(game.settings) && teamsOn(game.settings),
    ...offersIn(session, 'land', bs),
  });
  const recent = $derived(lastAction(session, session.currentRound));
  /** How its spaces are seen now (what the host showed: Session.reveals, hidden.ts). */
  const seen = $derived(spaceSeen(session, round?.id ?? ''));
  /** The 🏆 How to win line: its words (one window, hidden: behind 🫣 Peek) and its 👁 Show / 🙈 Hide (bgops winLine). */
  const win = $derived(round ? winLine(round, session, dual) : null);
  /** Its 🫣 Peek is held (one window, a rule viewers don't see yet). */
  let winHeld = $state(false);
  /** Zones with players in them, or on screen: their notes (how to escape…) are worth having at hand. */
  const zones = $derived(round && bs ? busyZones(round, bs) : []);
  /**
   * The off-board zone the player whose turn it is stands in, when it has buttons (MERGES-3-SPEC §Z.5): they show in the
   * turn box, under its first line, for that player.
   */
  const turnZone = $derived.by(() => {
    const at = turnId ? bs?.positions[turnId]?.zone : undefined;
    const z = at ? round?.zones.find((x) => x.id === at) : undefined;
    return z?.actions?.length ? z : undefined;
  });
  /** The turn's player is in a zone: no move roll (the zone's own is the blue button's, HOST-UX-SPEC 3.4). */
  const inZone = $derived(!!turnId && !!bs?.positions[turnId]?.zone);
  /** This turn's move is made (or there's nothing to roll: a fork to pick). */
  const moved = $derived(!!bs && (!!bs.fork || turnPlayed(bs)));
  /** Several ways on, not moved yet: the arrow key that picks each, as at a fork (Pick the way, HOST-UX-SPEC 3.2). */
  const stepArrows = $derived(round && turnSpace && stepWays.length > 1 && !moved ? forkArrows(round, { at: turnSpace, ways: stepWays }) : {});
  /** A space's name here: in one window (on stream), a secret one not revealed yet is “?”, as on the board. */
  const shown = (id: string | undefined) => (round && bs ? spaceShown(round, seen, id, !dual) : '?');
  /** (A button's words, as the show has its tokens: one shown on the plates mid-show by name. A step's words, kept, go by the game's: `g`.) */
  const liveNow = $derived(liveGame(game, session));
  // (One window: a Show / Hide of a map screen names it only once the party has stood on it.)
  const actText = (a: Action, on: ActionOn, g: Game = liveNow) =>
    (!dual && screenTargetWords(g, session, a)) || describeAction(g, a, on, ctx.teams, dual ? undefined : seen);
  /** Goes up once the round's own dice (or movement wheel) land: the slot wakes. */
  let landedTick = $state(0);
  $effect(() => {
    const o = toolOverlay(app.live);
    if (o?.kind !== 'dice' && o?.kind !== 'wheel') return;
    const wait = overlayDoneAt(o) - Date.now();
    if (wait <= 0) return;
    const t = setTimeout(() => landedTick++, wait + 20);
    return () => clearTimeout(t);
  });
  /** The round's own dice (or movement wheel) still going on stream (under the scores too). */
  const rolling = $derived.by(() => {
    void landedTick;
    const o = toolOverlay(app.live);
    return !!round && !!o && isMover(round, o) && Date.now() < overlayDoneAt(o);
  });
  const rollWords = $derived(round?.mover.kind === 'wheel' ? VERBS.boardSpin.label : `${VERBS.boardRoll.label} ${round ? moverDiceName(game, round) : ''}`);
  /**
   * The turn box's one slot: 🎲 Roll (D), then ▶ Move (Enter) once there's a count, in the same place; greyed while the
   * dice roll, at a fork (the way first) and, with no key, while side dice or a side wheel are up (D rolls those). A
   * one-space board has its ways instead.
   */
  const slot = $derived.by((): NextAction | null => {
    if (!round || round.mover.kind === 'step') return null;
    const what = round.mover.kind === 'dice' ? moverDiceName(game, round) : 'the movement wheel';
    if (fork) return nextStep({ label: rollWords, key: 'D' }, roll, { disabled: true, title: 'Pick the way first: below, or the space on the stage' });
    if (rolling)
      return nextStep({ label: rollWords, key: 'D' }, roll, { disabled: true, title: `Still ${round.mover.kind === 'wheel' ? 'spinning' : 'rolling'}…` });
    if (steps) {
      const n = steps;
      return nextStep({ label: `${n < 0 ? `⤺ Move ${turnName} back` : `▶ Move ${turnName}`}: ${Math.abs(n)}`, key: '⏎' }, () => move(n), {
        title: `Enter: move ${turnName} ${n < 0 ? 'back ' : ''}${Math.abs(n)} space${Math.abs(n) === 1 ? '' : 's'}`,
      });
    }
    const side = sideWaits(game, session, app.live);
    if (side) return nextStep({ label: rollWords }, roll, { disabled: true, title: side });
    return nextStep({ label: rollWords, key: 'D' }, roll, { title: `D: ${what}` });
  });
  /** The turn box's first line: what to do next, in words a mouse host can follow (on a touch screen, taps, no keys). */
  const firstLine = $derived.by(() => {
    if (!round || !bs) return '';
    if (fork) return `${playerName(session, fork.playerId)} is at a fork: pick the way below first, or ${clickWord()} the space on the stage.`;
    // (In a zone with a roll of its own, not made yet: the blue button makes it, HOST-UX-SPEC 3.4.)
    const zr = turnZone && !moved && !zoneRolled(session.currentRound, bs) ? zoneRollOf(turnZone) : undefined;
    if (turnZone && zr) return `${turnName} is in ${turnZone.name}: the blue button ${zr.do === 'dice' ? 'rolls its dice' : 'spins its wheel'}${keyNote('D')}.`;
    const off = turnId ? offBoard(session, round, bs, turnId) : null;
    if (off) return `${off}.`;
    if (moved) {
      // (The landing's actions not run yet: the blue button names them and runs them, their buttons above it. A piece put
      // on a space by hand owes nothing.)
      const left = !!last && !last.byHand && moveOwes(session, round, last);
      if (left)
        return landed
          ? `${turnName} landed on ${shown(landed.id)}: the blue button runs what it does${keyNote('N')}.`
          : `${turnName}’s move owes what a space does: the blue button runs it${keyNote('N')}.`;
      // (A Roll again run: Next turn comes back to them.)
      return bs.again && bs.again === turnId
        ? `${turnName} rolls again: Next turn ▶${keyNote('N')}.`
        : `${turnName}’s turn is played: Next turn ▶${keyNote('N')}.`;
    }
    if (round.mover.kind === 'step')
      return stepWays.length
        ? `${turnName}’s turn: → the way on (${touchScreen.on ? 'or tap' : 'Enter, or click'} the space on the stage).`
        : `${turnName}’s turn: no way on from here.`;
    return round.mover.kind === 'wheel'
      ? `${turnName}’s turn: ${VERBS.boardSpin.label}, then ▶ Move (or ${clickWord()} the wheel).`
      : `${turnName}’s turn: 🎲 Roll, then ▶ Move (or ${clickWord()} the dice).`;
  });
  // The stage's menu: the turn box's own actions (its slot, or the one way on), then ✎ Edit board and 🔀 Shuffle the turn order. (Next
  // turn ▶ is the blue button's step: the moment's own.)
  offerMenu('turn', () => {
    if (!bs || !round) return [];
    if (boardEdit.on)
      return [
        stepItem(
          nextStep(VERBS.doneEditing, () => setEditing(false)),
          'edit',
        ),
      ];
    const out: StageItem[] = [];
    if (slot) out.push(stepItem(slot, steps ? 'move' : 'roll'));
    else if (stepWays.length === 1 && !moved && !fork)
      out.push(
        stepItem(
          nextStep(VERBS.stepTo(shown(stepWays[0])), () => move(1, stepWays[0], turnId)),
          'move',
        ),
      );
    out.push(
      { id: 'edit', label: '✎ Edit board', keys: 'E', onclick: () => setEditing(true) },
      ...(onmoveby
        ? [{ label: '🎲 Move by…', keys: 'Shift+D', hint: 'Change what this round moves by (dice, a wheel, one space a turn)', onclick: onmoveby }]
        : []),
      { label: '🔀 Shuffle the turn order', hint: 'The turn order, shuffled (whose turn it is stays theirs)', onclick: shuffle },
    );
    // (Not while dice, a wheel or a roll-off is still going: O waits for it too.)
    const o = toolOverlay(app.live);
    const busy = (o?.kind === 'dice' || o?.kind === 'wheel' || o?.kind === 'rolloff') && Date.now() < overlayDoneAt(o);
    if (onwhofirst && !busy)
      out.push({ label: '🏁 Roll-off: who goes first', keys: 'O', hint: 'Everyone rolls a die: the highest’s turn', onclick: onwhofirst });
    return out;
  });

  const card = $derived(round && space && !space.startsWith('zone:') ? spaceById(round, space) : undefined);
  /** The off-board zone whose card is open (MERGES-3-SPEC §Z.2). */
  const zoneCard = $derived(round && space?.startsWith('zone:') ? round.zones.find((z) => `zone:${z.id}` === space) : undefined);
  /**
   * The spaces' names in the lists below (a name that repeats says where it is: “Bonus (after Space 6)”). In one window
   * (on stream) a secret one not revealed yet is “? (secret)”, as on the board.
   */
  const listNames = $derived(round && bs ? spaceListShown(round, seen, !dual) : new Map<string, string>());

  /** Move by in the turn box: what the round moves by from now to its end (tonight only), one step. */
  function changeMover(m: Mover): void {
    if (!round || JSON.stringify(m) === JSON.stringify(round.mover)) return;
    const text = `Move by: ${moverWords(game, m)} (was ${moverWords(game, round.mover)})`;
    const why = setMover(game, session, app.live, m);
    if (why) return void hint(why);
    // (One space a turn has no Steps box, and the keys box would go on saying “▶ Move Ann: 5” from its count.)
    if (m.kind === 'step') steps = null;
    hint(`${text} · ${app.playerOnly ? 'this game only' : 'tonight only (💾 Keep for next time is in ✎ Edit board)'}`);
  }

  function roll(): void {
    // (As D: under the round's title card nobody would see it.)
    if (session.intro) return void hint(START_FIRST);
    const why = rollMover(game, session, app.live);
    // (Each says what to do first: it goes once that's done, or the next turn starts.)
    if (why) hint(why);
  }

  function move(n: number | null, choose?: string, who?: string): void {
    // (Nor a move: the piece would go unseen, and the turn be used up.)
    if (session.intro) return void hint(START_FIRST);
    // A whole number, at most MAX_STEPS (a typo of 100000 isn't walked).
    n = n === null ? null : clampSteps(n);
    if (!n) return void hint('How many spaces? Roll first, or type a number');
    // (Under the scores too: the move would end them unseen.)
    const o = toolOverlay(app.live);
    if ((o?.kind === 'dice' || o?.kind === 'wheel') && Date.now() < overlayDoneAt(o)) return void hint('Still rolling…');
    // Not on a space (in a zone): the roll stays on screen and in the Steps box (for the zone's escape, say).
    const mover = who ?? fork?.playerId ?? turnId;
    const off = round && bs && mover ? offBoard(session, round, bs, mover) : null;
    if (off) return void hint(off);
    toast(moveNow(game, session, n, choose, who, !dual), 3000);
    app.live.overlay = null;
    // Moved: the count is used up (a fork goes on with the steps left, not these).
    steps = null;
  }

  /**
   * A button of the zone the turn's player is in, for them: its 🤫 offer waits under the row ('zone-turn'). `anyway`
   * (Shift+click): one that needs a token runs without it.
   */
  function runTurnZone(z: BoardZone, a: Action, anyway = false): void {
    if (!turnId) return;
    // (Its own roll, from here: made for the turn, as the blue button's, HOST-UX-SPEC 3.4.)
    if (bs && a === zoneRollOf(z)) markZoneRolled(session.currentRound, bs);
    toast(overruleHint(runZoneAction(game, session, app.live, z, a, [turnId], selected, !dual, 'zone-turn', anyway)), 3000);
  }

  function send(to: string): void {
    if (!to) return;
    const who = selected.length ? selected : turnId ? [turnId] : [];
    const [k, id] = [to.slice(0, 1), to.slice(2)];
    sendNow(game, session, who, k === 'z' ? { zone: id } : { space: id }, !dual);
  }

  /**
   * Move a player one place earlier or later in the turn order. Focus goes back to the moved chip's `refocus` button
   * (its name if that one is now disabled), so ◀▶ or Alt+←/→ can repeat.
   */
  function reorder(i: number, d: number, refocus = '.nm'): void {
    const id = bs?.order[i];
    if (!id) return;
    reorderTurns(game, session, i, i + d);
    tick().then(() => {
      const chip = orderEl?.querySelector(`[data-player-id="${id}"]`);
      const target = chip?.querySelector<HTMLButtonElement>(refocus);
      (target && !target.disabled ? target : chip?.querySelector<HTMLElement>('.nm'))?.focus();
    });
  }

  let orderEl = $state<HTMLElement>();
  const turnDrag = new DragOrder(true);
  /** The turn order's chips (✎ Change): folded to one line until the host opens them, and remembered. */
  const orderFold = new RememberedFold('jb.turnOrderOpen');
  /** Whose turns, in order, for the folded line (and its tooltip): skips and Roll again marked. */
  const orderLine = $derived(
    (bs?.order ?? []).map((id) => {
      const p = session.players.find((x) => x.id === id);
      const skips = bs?.skips?.[id];
      return { id, name: p?.name ?? '?', marks: `${skips ? `⏭${skips > 1 ? skips : ''}` : ''}${bs?.again === id ? '🔁' : ''}` };
    }),
  );

  function shuffle(): void {
    if (!bs) return;
    const b = bs;
    const o = [...b.order];
    for (let i = o.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [o[i], o[j]] = [o[j], o[i]];
    }
    // Whose turn it is stays theirs (now wherever they are in the order).
    const now = b.order[b.turn];
    logged(session, `Shuffle the turn order: ${turnOrder(session, o)}`, () => {
      b.order = o;
      delete b.before;
      delete b.after;
      b.turn = Math.max(0, now ? o.indexOf(now) : 0);
    });
  }

  let cardEl = $state<HTMLElement>();
  /** The fork's "which way?" row: brought into view when a move stops there (a long turn order can push it down). */
  let forkEl = $state<HTMLElement>();
  $effect(() => {
    if (forkEl) forkEl.scrollIntoView({ block: 'nearest' });
  });

  /**
   * Open a space's card from the Spaces… list (or a zone's, `zone:<id>`), and go into it (its first button), so the
   * keyboard carries on there. Not while ✎ Edit board is on: the card would wait unseen and pop up when editing ends.
   */
  function openCard(id: string): void {
    if (boardEdit.on) return;
    space = id;
    tick().then(() => cardEl?.querySelector<HTMLElement>('button')?.focus());
  }
  /** The blue button: a zone's card opens above it in one window. */
  let nextEl = $state<HTMLElement | null>(null);
</script>

{#if round && bs}
  <div class="bh" class:side>
    {#if boardEdit.on}
      <BoardEditPanel {game} {session} {round} {bs} {dual} />
      <!-- (The turn box waits while you edit; the round's dice or wheel keeps its box.) -->
      {@render mover?.()}
    {:else if !side}
      {@render turnPart()}
    {/if}

    {#if card && !boardEdit.on}
      <div bind:this={cardEl} {@attach (el) => el.scrollIntoView({ block: 'nearest' })}>
        {#key card.id}
          <SpaceCard {game} {session} space={card} {round} {bs} {selected} {turnId} {dual} onclose={() => (space = null)} onpick={(p) => (selected = p)} />
        {/key}
        <!-- (A 🤫 card its buttons offer shows here, under it.) -->
        <CardOffers {game} {session} {dual} at="space:{card.id}" />
      </div>
    {:else if zoneCard && !boardEdit.on}
      {#snippet zoneBody(z: BoardZone)}
        {#key z.id}
          <SpaceCard {game} {session} zone={z} {round} {bs} {selected} {turnId} {dual} onclose={() => (space = null)} />
        {/key}
        <!-- (A 🤫 card its buttons offer shows here, under it: the turn row's go under the turn, 'zone-turn'.) -->
        <CardOffers {game} {session} {dual} at="zone:{z.id}" />
      {/snippet}
      {#if !dual && !side}
        <!-- One window: over the blue button's column, above the button, never over the chips nor pushing the box down
             (HOST-UX-SPEC 4.2). -->
        <div
          bind:this={cardEl}
          class="overcell"
          data-over-cell
          {@attach (el) => void (nextEl = el.closest('[data-host-panel]')?.querySelector<HTMLElement>('[data-next]') ?? null)}
          use:anchored={{ anchor: nextEl, side: 'above', align: 'end', within: '.act', gap: 8, minHeight: 48 }}
        >
          {@render zoneBody(zoneCard)}
        </div>
      {:else}
        <div bind:this={cardEl} {@attach (el) => el.scrollIntoView({ block: 'nearest' })}>
          {@render zoneBody(zoneCard)}
        </div>
      {/if}
    {/if}

    <!-- One small row (HOST-UX-SPEC 4.2): the turn order and ✎ Change, then ✎ Edit board, 📍 Spaces…, 📺 The board and Last:
         (they wrap when Last: is long). The players' chips are the panel's, above the box. -->
    <div class="row oneline" data-board-row>
      <!-- The turn order, one line: ✎ Change opens its chips (drag, Alt+←/→ or ◀ ▶ to reorder, a click for their turn)
         and 🔀 Shuffle, remembered. ✎ Change stays at the line's end on its first row, so a second click never lands on
         a chip. -->
      <div class="row order-row" class:open={orderFold.open} data-turn-order>
        <span class="muted small">Turn order:</span>
        {#if orderFold.open}
          <span class="body">
            <span class="order" role="list" aria-label="Turn order" bind:this={orderEl}>
              {#each bs.order as id, i (id)}
                {@const p = session.players.find((x) => x.id === id)}
                {#if p}
                  {@const line = turnDrag.lineAt(id)}
                  <span
                    class="ord"
                    class:cur={id === turnId}
                    class:drop-before={line === 'before'}
                    class:drop-after={line === 'after'}
                    class:dragging={turnDrag.dragging === id}
                    style:border-color={p.color}
                    data-player-id={id}
                    role="listitem"
                    draggable="true"
                    ondragstart={(e) => turnDrag.start(e, id)}
                    ondragover={(e) => turnDrag.over(e, id)}
                    ondrop={(e) => {
                      const m = turnDrag.drop(e, bs.order);
                      if (m) reorderTurns(game, session, m.from, m.to);
                    }}
                    ondragend={() => turnDrag.end()}
                  >
                    <span class="grip" aria-hidden="true">⋮⋮</span>
                    <button
                      class="ghost tiny earlier"
                      onclick={() => reorder(i, -1, '.earlier')}
                      disabled={i === 0}
                      aria-label="{p.name} earlier in the turn order">◀</button
                    >
                    <button
                      class="nm"
                      style:background={id === turnId ? p.color : undefined}
                      style:color={id === turnId ? textOn(p.color) : undefined}
                      aria-current={id === turnId ? 'true' : undefined}
                      onclick={() => setTurn(game, session, id)}
                      onkeydown={(e) => {
                        // Alt+←/→ moves them in the order.
                        if (!e.altKey || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
                        e.preventDefault();
                        e.stopPropagation();
                        reorder(i, e.key === 'ArrowLeft' ? -1 : 1);
                      }}
                      title={id === turnId
                        ? `${p.name}’s turn · drag (or Alt+←/→) to move them in the order`
                        : `Click: ${p.name}’s turn · drag (or Alt+←/→) to move them in the order`}>{p.name}</button
                    >
                    {#if bs.skips?.[id]}<span
                        class="mark"
                        role="img"
                        aria-label="Misses {bs.skips[id] === 1 ? 'their next turn' : `${bs.skips[id]} turns`}"
                        title="Misses {bs.skips[id] === 1 ? 'their next turn' : `${bs.skips[id]} turns`}">⏭{bs.skips[id] > 1 ? bs.skips[id] : ''}</span
                      >{/if}
                    {#if bs.again === id}<span class="mark" role="img" aria-label="Rolls again" title="Rolls again: Next turn comes back to them">🔁</span>{/if}
                    <button
                      class="ghost tiny later"
                      onclick={() => reorder(i, 1, '.later')}
                      disabled={i === bs.order.length - 1}
                      aria-label="{p.name} later in the turn order">▶</button
                    >
                  </span>
                {/if}
              {/each}
            </span>
            <button class="ghost small" onclick={shuffle} title="The turn order, shuffled (whose turn it is stays theirs)">🔀 Shuffle</button>
          </span>
        {:else}
          {@const said = orderLine.map((o) => `${o.name}${o.marks ? ` ${o.marks}` : ''}`).join(' → ')}
          <!-- (Cut short where narrow: its tooltip has it whole. Whose turn it is, in bold.) -->
          <span class="seq" title={said}
            >{#each orderLine as o, i (o.id)}{i ? ' → ' : ''}{#if o.id === turnId}<b>{o.name}</b>{:else}{o.name}{/if}{o.marks ? ` ${o.marks}` : ''}{/each}</span
          >
        {/if}
        <button
          class="ghost small change"
          class:on={orderFold.open}
          aria-expanded={orderFold.open}
          use:oneShot
          onclick={() => orderFold.set(!orderFold.open)}
          title={orderFold.open ? 'Fold the turn order back to one line' : 'Change the turn order: drag a name, or 🔀 Shuffle; click a name for their turn'}
          >✎ Change</button
        >
      </div>

      <!-- The rest: ✎ Edit board, the spaces' cards, what's on screen and the shops; then the last step. -->
      <div class="row more">
        <button
          class="small"
          class:on={boardEdit.on}
          aria-pressed={boardEdit.on}
          onclick={() => setEditing(!boardEdit.on)}
          title={boardEdit.on ? 'E or Esc: back to playing' : 'E: add, move, delete and connect spaces while you play (this game only, unless you keep it)'}
          >✎ Edit board <kbd aria-hidden="true">E</kbd></button
        >
        {#if !boardEdit.on}
          <!-- A space's card (its actions, Put … here, Reveal) without the mouse: the same as clicking it on the stage. -->
          <select
            class="small"
            aria-label="Open a space's card"
            onchange={(e) => {
              const v = e.currentTarget.value;
              e.currentTarget.value = '';
              if (v) openCard(v);
            }}
          >
            <option value="">📍 Spaces…</option>
            {#each round.spaces as s (s.id)}<option value={s.id}>{listNames.get(s.id)}{dual && unrevealed(seen, s) ? ' (secret)' : ''}</option>{/each}
            <!-- (Then the off-board zones: each opens its card.) -->
            {#each round.zones as z (z.id)}<option value="zone:{z.id}">🌀 {z.name}</option>{/each}
          </select>
          <select
            class="small"
            aria-label="On screen"
            value={bs.zoneShown ?? ''}
            onchange={(e) => {
              const v = e.currentTarget.value;
              e.currentTarget.blur();
              bs.zoneShown = v || null;
            }}
          >
            <option value="">📺 The board</option>
            {#each round.zones as z (z.id)}<option value={z.id}>📺 {z.name}</option>{/each}
          </select>
          <!-- (A zone's screen on: the prizes on it, given as a tile's are.) -->
          {#if bs.zoneShown}<GiveRow {game} {session} {selected} {dual} {onasktoken} />{/if}
        {/if}
        {#if recent}<button class="muted small last" onclick={onhistory} title="Ctrl+Z undoes it · click for the whole history"
            >Last: {stepText(recent, !dual)}</button
          >{/if}
      </div>
    </div>

    {#if win || (round.hostNotes && !dual) || (!dual && zones.some((z) => z.hostNotes))}
      <div class="row">
        <!-- 🏆 How to win, with 👁 Show / 🙈 Hide (one undo step, tonight only). One window, while viewers don't see it:
             "How to win (secret)", its words not in the page (no tooltip, nothing for screen readers) till 🫣 Peek is held. -->
        {#if win}<span class="notes" title={win.title} data-win-line
            >{win.text}{#if win.peek}{' '}<Peek
                mode="hold"
                bind:on={winHeld}
                what="Hold to read How to win (🫣 Peek)"
                title="Hold to read How to win: viewers see it too while you hold it"
              />{#if winHeld}{' '}{round.winNotes}{/if}{/if}</span
          >{#if win.verb === 'show'}<button class="small ghost" data-win-verb="show" onclick={() => setWinShown(session, round, true)}>👁 Show to viewers</button
            >{:else}<button
              class="small ghost"
              data-win-verb="hide"
              onclick={() => setWinShown(session, round, false)}
              title="Takes it off the board for tonight (Ctrl+Z puts it back)">🙈 Hide from viewers</button
            >{/if}{/if}
        {#if round.hostNotes && !dual}<span class="notes">📝 {round.hostNotes}</span>{/if}
        {#if !dual}
          <!-- (A zone's entry opens its card: its buttons are there.) -->
          {#each zones.filter((z) => z.hostNotes) as z (z.id)}<button
              class="notes zone-notes"
              data-zone-notes={z.id}
              onclick={() => openCard(`zone:${z.id}`)}
              title="Open {z.name}’s card">🌀 {z.name}: 📝 {z.hostNotes}</button
            >{/each}
        {/if}
      </div>
    {/if}
    <!-- Beside the stage: the turn's part at the column's foot, by the blue button (it stays in sight as the rest scrolls). -->
    {#if side && !boardEdit.on}
      {@render turnPart()}
    {/if}
  </div>
{/if}

<!-- The turn: its box (first line, the one slot or the ways, Steps, ⤺ Move back, 📍 Send to…), the round's own dice or wheel
     once rolled, a fork's ways, then the landing box. -->
{#snippet turnPart()}
  {#if round && bs}
    <div class="turn" data-turn-part>
      <div class="row move" data-turn-box>
        <!-- The first line: what to do next (one line, cut short where narrow: the whole of it in its tooltip; beside the
             stage two lines, where the column has the room). -->
        <span class="first" title={firstLine} data-turn-next>{firstLine}</span>
        <!-- Move by: what the round moves by, changed mid-game (before the slot: beside the stage a line of its own, so the
             slot stays by the blue button). -->
        <span data-move-by>
          <MoveBy
            small
            {game}
            mover={round.mover}
            disabled={rolling ? `Still ${round.mover.kind === 'wheel' ? 'spinning' : 'rolling'}…` : undefined}
            title="What this round moves by, from now to the end of the round ({app.playerOnly ? 'this game only' : 'tonight only'}). Shift+D"
            onpick={changeMover}
          />
        </span>
        {#if round.mover.kind === 'step'}
          <!-- One space per turn: the player picks which way. -->
          {#if !fork && stepWays.length}
            {#each stepWays as w (w)}{@const dir = stepArrows[w]}
              <!-- (The only way on is Enter's, until they've moved. Several: each with the arrow key that picks it.) -->
              <button
                class="good"
                class:ring={ring === 'turnslot' && stepWays.length === 1}
                title={dir ? `The ${dir} arrow key` : undefined}
                onclick={() => move(1, w, turnId)}
                >{dir ? ARROW_SIGN[dir] : '→'}
                {shown(w)}{#if stepWays.length === 1 && !moved}
                  <kbd aria-hidden="true">⏎</kbd>{/if}</button
              >
            {/each}
          {/if}
        {:else if slot && !inZone}
          <!-- The one slot: 🎲 Roll, then ▶ Move in the same place (ringed while it's what's next). -->
          <StepButton step={slot} ring={ring === 'turnslot'} />
          <label class="small" title="How many spaces to move (a minus count goes back). Wrong count? Ctrl+Z puts it back">
            Steps
            <input
              type="number"
              class="n"
              bind:value={steps}
              aria-label="Steps"
              min={-MAX_STEPS}
              max={MAX_STEPS}
              step="1"
              onkeydown={(e) => {
                if (e.key !== 'Enter') return;
                // At a fork the move goes on with the steps it has left: these would replace them.
                if (fork) return void hint(`${playerName(session, fork.playerId)} is at a fork: pick the way first`);
                move(steps);
                e.currentTarget.blur();
              }}
            />
          </label>
          <!-- (A negative count, typed or a wheel's "Back 2", moves back: the buttons say which way they go.) -->
          <button class="small" disabled={!steps || !!fork} onclick={() => move(-(steps ?? 0))}
            >{steps && steps < 0 ? '▶ Forward' : '⤺ Move back'} {steps ? Math.abs(steps) : ''}</button
          >
        {/if}
        <span class="spacer"></span>
        <select
          class="small send"
          aria-label="Send to"
          onchange={(e) => {
            const v = e.currentTarget.value;
            e.currentTarget.value = '';
            e.currentTarget.blur();
            send(v);
          }}
          title="Teleport the selected players (or whoever's turn it is)"
        >
          <option value="">📍 Send {selected.length ? `selected (${selected.length})` : turnName} to…</option>
          {#each round.spaces as s (s.id)}<option value="s:{s.id}">{listNames.get(s.id)}</option>{/each}
          {#each round.zones as z (z.id)}<option value="z:{z.id}">🌀 {z.name}</option>{/each}
        </select>
      </div>

      <!-- The round's own dice or wheel, once rolled or spun: what they came to, under the turn they're for. -->
      {@render mover?.()}

      {#if fork && forkSpace}
        <div class="row fork" role="alert" bind:this={forkEl}>
          <b>{playerName(session, fork.playerId)} is at {shown(forkSpace.id)}: which way? ({Math.abs(fork.stepsLeft)} to go)</b>
          <span class="muted small">(or {clickWord()} the space on the stage)</span>
          <!-- (Each with the arrow key that picks it: ← Shop · → Again. One no arrow reaches has none.) -->
          {#each forkWays as n (n)}{@const dir = forkArrowsNow[n]}
            <button class="good" title={dir ? `The ${dir} arrow key` : undefined} onclick={() => move(fork.stepsLeft, n)}
              >{dir ? `${ARROW_SIGN[dir]} ` : ''}{shown(n)}</button
            >
          {/each}
        </div>
      {/if}

      {#if turnZone && turnId}
        <!-- The turn of a player in a zone: its buttons, for them, where a landing's show (its 🤫 offers under them, at a
             place of their own: the zone's open card has another, so none is drawn twice). -->
        <div class="row acts" data-zone-turn>
          <span class="small">In <b>🌀 {turnZone.name}</b> ({turnName}):</span>
          <!-- (A "Host picks who" one says who it's for, the turn's player: → Ann, HOST-UX-SPEC 4.3.) -->
          {#each turnZone.actions ?? [] as a (a.id)}<button
              class="small"
              title={a.needs ? 'Shift+click runs it without the token it needs' : undefined}
              onclick={(e) => runTurnZone(turnZone, a, e.shiftKey)}
              >{actText(a, 'zone')}{needsTail(game, session, a, !dual)}{picksWho(a, game) ? whoArrow(session, { by: 'picked', ids: [turnId] }) : ''}</button
            >{/each}
        </div>
        <CardOffers {game} {session} {dual} {selected} at="zone-turn" />
      {/if}

      <!-- A 🤫 card the landing's buttons (by the blue button, OwedList) offered, sent only by its 📤 Send; then a wheel's or
           dice's buttons kept once a slice's ↔ Move put it away. -->
      <CardOffers {game} {session} {dual} {selected} at="land" />
    </div>
  {/if}
{/snippet}

<style>
  .bh {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .turn {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  /* Beside the stage: the box fills the column, its turn part at the foot, by the blue button, in sight as the rest
     scrolls (on the panel's own background, so what scrolls under it doesn't show through). */
  .bh.side {
    flex: 1 0 auto;
  }
  .bh.side > .turn {
    margin-top: auto;
    position: sticky;
    bottom: 0;
    z-index: 1;
    padding-top: 6px;
    background: var(--panel);
    box-shadow: 0 -6px 6px -6px rgba(0, 0, 0, 0.6);
  }
  /* The box's one small row: the turn order takes the room the rest leaves (opened, a line of its own), then the rest. */
  .oneline {
    align-items: flex-start;
    column-gap: 12px;
  }
  .oneline > .order-row {
    flex: 1 1 220px;
    min-width: 0;
  }
  .oneline > .order-row.open {
    flex-basis: 100%;
  }
  .oneline > .more {
    flex: 0 1 auto;
    min-width: 0;
  }
  /* The turn order: one line, ✎ Change at its end on the first row whatever the chips do. */
  .order-row {
    flex-wrap: nowrap;
    align-items: flex-start;
  }
  .order-row > .muted {
    flex-shrink: 0;
    line-height: 24px;
  }
  .order-row .body {
    flex: 1 1 auto;
    min-width: 0;
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    align-items: center;
  }
  .seq {
    flex: 1 1 auto;
    min-width: 0;
    font-size: 12px;
    line-height: 24px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .change {
    flex-shrink: 0;
    margin-left: auto;
  }
  .row {
    display: flex;
    gap: 6px;
    align-items: center;
    flex-wrap: wrap;
  }
  .order {
    display: inline-flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  .ord {
    position: relative;
    display: inline-flex;
    align-items: center;
    border: 2px solid;
    border-radius: 8px;
    font-size: 12px;
  }
  .ord.dragging {
    opacity: 0.5;
  }
  /* Where a dragged chip goes. */
  .ord.drop-before::before,
  .ord.drop-after::after {
    content: '';
    position: absolute;
    top: -2px;
    bottom: -2px;
    width: 2px;
    background: var(--accent);
  }
  .ord.drop-before::before {
    left: -5px;
  }
  .ord.drop-after::after {
    right: -5px;
  }
  .grip {
    cursor: grab;
    color: var(--muted);
    font-size: 12px;
    letter-spacing: -2px;
    padding: 0 2px 0 3px;
  }
  .ord .nm {
    padding: 1px 6px;
    border: none;
    border-radius: 4px;
    background: none;
    font-size: 12px;
    font-weight: 700;
  }
  .mark {
    font-size: 12px;
    padding-right: 2px;
  }
  .n {
    width: 64px;
  }
  /* Move by and its typing box wrap together; beside the stage a line of its own (the slot stays by the blue button). */
  [data-move-by] {
    display: inline-flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
  }
  .bh.side [data-move-by] {
    flex: 1 0 100%;
  }
  /* Under the stage the turn part is at the top of the box: Move by goes after the slot, Steps and ⤺ Move back (before 📍
     Send … to…), so on a narrow window, where it takes a line, the slot stays first, in sight. */
  .bh:not(.side) [data-move-by] {
    order: 1;
  }
  .bh:not(.side) .move > :is(.spacer, .send) {
    order: 2;
  }
  /* (Under 640px tall the column beside the stage has no room for a line above the slot: Move by's line goes to the
     row's end instead, so the slot stays in sight by the blue button, as .first's one line below.) */
  @media (max-height: 640px) {
    .bh.side [data-move-by] {
      order: 1;
    }
  }
  /* The turn box's first line: the row's whole width, one line (cut short where narrow). */
  .first {
    flex: 1 0 100%;
    min-width: 0;
    font-weight: 600;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }
  /* Beside the stage there's room above the foot-pinned turn part, so a long line ('… landed on Roll again: its
     buttons are below, then Next turn ▶ (N).') wraps to a second line rather than losing its end. */
  .bh.side .first {
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    white-space: normal;
  }
  /* (Under 640px tall, a phone on its side, the column has no such room: one line, as under the stage, so the turn part
     stays whole by the blue button.) */
  @media (max-height: 640px) {
    .bh.side .first {
      display: block;
      white-space: nowrap;
    }
  }
  .fork {
    padding: 6px 8px;
    border: 1px solid var(--warn);
    border-radius: 8px;
  }
  /* The landing box. */
  .acts {
    padding: 4px 8px;
    border: 1px solid var(--accent);
    border-radius: 8px;
    background: rgba(79, 124, 255, 0.08);
  }
  .notes {
    background: var(--panel-2);
    padding: 2px 8px;
    border-radius: 6px;
    font-size: 12px;
  }
  /* A zone's entry is a button (it opens the zone's card), and still reads as a note. */
  button.zone-notes {
    border: 1px solid transparent;
    color: inherit;
    font-weight: normal;
    text-align: left;
    white-space: normal;
  }
  button.zone-notes:hover {
    border-color: var(--accent);
  }
  .last {
    padding: 0;
    border: none;
    background: none;
    max-width: 300px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .last:hover {
    text-decoration: underline;
  }
  select.small {
    padding: 2px 6px;
  }
  /* (A touch screen, no mouse: 📍 Send to…, 📍 Spaces… and the other menus at least 28px to tap, not 22px.) */
  @media (hover: none) {
    select.small {
      min-height: 28px;
    }
  }
  .small {
    font-size: 12px;
  }
  .tiny {
    font-size: 12px;
    padding: 0 4px;
  }
  kbd {
    font:
      10px/1 ui-monospace,
      monospace;
    padding: 1px 3px;
    margin-left: 3px;
    border: 1px solid currentColor;
    border-radius: 4px;
    opacity: 0.7;
  }
  /* (The turn order unfolded. ✎ Edit board pressed has the one selected look.) */
  .change.on {
    outline: 2px solid var(--accent);
  }
  /* Whose turn: their color, as the player's chips are. */
  .nm {
    border-color: var(--control-border);
  }
  /* A zone's card in one window (see its place above): the blue button's column wide, scrolling when it's tall. */
  .overcell {
    width: min(380px, 30vw);
    max-height: 60vh;
    overflow: auto;
    background: var(--panel);
    border-radius: 8px;
    box-shadow: 0 6px 18px rgba(0, 0, 0, 0.5);
  }
</style>
