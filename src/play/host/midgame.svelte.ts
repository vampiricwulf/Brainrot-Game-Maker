/**
 * Players mid-game, and a board game's moves from the keys (moved out of Play.svelte, which calls createMidgame once,
 * where this code was): the 👥 Players dialog and its undoable steps, a player taken out of the game, a card's
 * question worth points, Enter's move in a board game, Next turn, and ✎ Edit board's keys. Play's own state comes in
 * through `host`, as getters, setters and functions.
 */
import { app, hint, toast } from '../../lib/app.svelte';
import { blankName } from '../../lib/model';
import { askedUp, playerName, removePlayer, rosterChange } from '../../lib/session';
import { overlayDoneAt, toolOverlay, type Overlay } from '../../lib/live';
import { sidesOn } from '../../lib/partner';
import { startStep } from '../../lib/toolset';
import { step } from '../../lib/history.svelte';
import { fixedPlayers, playerFixes, type RosterRow } from '../roster';
import { regroupAll, rpgNow, rpgTurnNow } from '../rpg/hostops';
import { rpgTurns } from '../../lib/picker';
import { currentPlayer, HOP_MS, turnPlayed, wayToward, waysNow, waysOn, type ArrowWay } from '../../lib/boardgame';
import { spaceSeen } from '../../lib/hidden';
import {
  boardNow,
  isMover,
  landerToPick,
  landingRan,
  moveNow,
  moveOwes,
  moverResult,
  moverUp,
  offBoard,
  passOwed,
  runSpace,
  runZoneAction,
  SELF_RUN_MOVES,
  SELF_RUN_STOP,
  selfRunNow,
  stepWaysHint,
  turnNow,
  zoneOf,
  zoneRollOf,
} from '../boardgame/bgops';
import { rollRow, rowSelfRuns, runRollResult } from './rollresult';
import { markZoneRolled, zoneRolled } from '../boardgame/zoneturn.svelte';
import { teamsOn } from '../../lib/buzz';
import { buzzerOn } from '../../lib/remote.svelte';
import { boardEdit, editDeleteAll, editDisconnect, editIdle, editPicked, setEditing } from '../boardgame/boardedit.svelte';
import type { Game, Player, Session } from '../../lib/model';
import { tick, untrack } from 'svelte';

/** What this part reads from (and does through) the rest of the host screen: Play's own, live. */
export interface MidgameHost {
  readonly game: Game;
  readonly session: Session;
  readonly partner: Session['partner'] | null;
  readonly dual: boolean;
  readonly pregameTeams: boolean;
  readonly showLog: boolean;
  /** The board game's turn the Amount box is for. */
  readonly bgAmountKey: string;
  /** A board game's mover result that has no number (a slice's words). */
  readonly bgNoNumber: string | null;
  /** Who's selected, the Steps box, the 👥 Players dialog and the hidden controls (Play keeps them). */
  selected: string[];
  bgSteps: number | null;
  showPlayers: boolean;
  hideControls: boolean;
  /** The Amount box holds a question pop-up's worth. */
  askAmount(worth: number): void;
  /** The Amount box holds the open tile's value again (a Daily Double's wager at its question). */
  tileAmountBack(): void;
  catchUp(added?: string[]): void;
  dropPartnerWheel(): void;
  stopPairClock(): void;
}

export type Midgame = ReturnType<typeof createMidgame>;

/** Call once, from Play's script (its effects belong to Play). */
export function createMidgame(host: MidgameHost) {
  const game = $derived(host.game);
  const session = $derived(host.session);
  const partner = $derived(host.partner);
  const dual = $derived(host.dual);
  const pregameTeams = $derived(host.pregameTeams);
  const showLog = $derived(host.showLog);
  const bgAmountKey = $derived(host.bgAmountKey);
  const bgNoNumber = $derived(host.bgNoNumber);
  const selected = $derived(host.selected);
  const bgSteps = $derived(host.bgSteps);
  const { catchUp, dropPartnerWheel, stopPairClock } = host;
  // ---------- Players mid-game ----------

  /** Player whose ✕ was pressed in the Players dialog: it asks inline (a browser dialog would show on stream). */
  let removing = $state<string | null>(null);
  const removingPlayer = $derived(session.players.find((p) => p.id === removing));
  /** The Players dialog (for the keys after a removal, a Keep or a Restore). */
  let playersBox = $state<HTMLElement>();

  // A question pop-up ("worth 100", Session.asked): its value goes in the Amount box, as a tile's does when it opens.
  // (Once per firing: by its id, so a reload or an Undo that brings it back doesn't type over the box again.)
  let askedId = untrack(() => session.asked?.id ?? '');
  /** Its worth took the open tile's place there: once it's put away the Amount is the tile's again (its worth, should it come back). */
  let askedOverTile = untrack(() => typeof askedUp(session)?.value === 'number' && session.phase === 'clue');
  /**
   * A board game: the question worth points that came up this turn (a space's, a slice's), for the check before Next
   * turn ▶: the last firing on this turn, kept once it's put away.
   */
  let bgQuestion = $state<{ id: string; value: number; at: number; turn: string } | null>(null);
  $effect(() => {
    const a = askedUp(session);
    if (!a) {
      if (!askedOverTile) return;
      askedOverTile = false;
      if (untrack(() => session.phase) !== 'clue') return;
      askedId = '';
      return untrack(() => host.tileAmountBack());
    }
    if (a.id === askedId) return;
    askedId = a.id;
    askedOverTile = typeof a.value === 'number' && untrack(() => session.phase === 'clue');
    if (typeof a.value === 'number') untrack(() => host.askAmount(a.value!));
    if (session.phase === 'boardgame' && typeof a.value === 'number' && a.value > 0)
      bgQuestion = { id: a.id, value: a.value, at: a.at, turn: a.turn ?? untrack(() => bgAmountKey) };
  });

  /** G / Numpad 5: everyone back together (with one party there's nothing to do: it says so). */
  function regroupKey(): void {
    if ((rpgNow(game, session).st?.parties.length ?? 0) < 2) return void toast('Everyone is already together');
    regroupAll(game, session);
  }

  function removeFromGame(id: string): void {
    removing = null;
    const at = session.players.findIndex((p) => p.id === id);
    // (A running game keeps at least one: its turns, parties and scoreboard need someone. 👥 Players and the player's
    // menu grey it; this is for any other way here.)
    if (at >= 0 && session.players.length <= 1) return void toast(`The game needs at least one ${pregameTeams ? 'team' : 'player'}: add another first`);
    // Their sheet on stage: it goes too (viewers were left with a dimmed, empty stage). Under the scores too: S or Esc
    // would bring it back empty.
    const o = app.live.overlay;
    if (o?.kind === 'sheet' && o.playerId === id) app.live.overlay = null;
    else if (o?.kind === 'scoreboard' && o.under?.kind === 'sheet' && o.under.playerId === id) o.under = undefined;
    // The partner clue's picker or partner: it goes back to choosing (PARTNER UP! on stream again, its countdown gone).
    // With sides, the partner's side's lead leaving while others are on it doesn't: the next one leads and the clue
    // goes on, its countdown and wheel too (the same test removePlayer makes).
    const back = !!partner && (!sidesOn(partner) || partner.pickerId === id || !partner.partnerSide?.length);
    const pt =
      partner && (partner.pickerId === id || partner.partnerId === id) && back
        ? { picker: partner.pickerId === id, name: playerName(session, id), stage: partner.stage }
        : null;
    const sideLead = !!partner && !back && partner.partnerId === id ? playerName(session, id) : null;
    if (pt) dropPartnerWheel();
    removePlayer(session, id, game);
    host.selected = selected.filter((x) => x !== id);
    if (sideLead && session.partner?.partnerId) toast(`${sideLead} left: ${playerName(session, session.partner.partnerId)} leads the other side now`, 5000);
    if (pt) {
      if (pt.stage !== 'pick') stopPairClock();
      const now = session.partner;
      toast(
        pt.picker
          ? `${pt.name} left: who picked it? (press their number)`
          : now?.partnerId
            ? `${pt.name} left: ${playerName(session, now.partnerId)} is the only partner now`
            : `${pt.name} left: choose another partner`,
        5000,
      );
    }
    // The keys go on from the next row's − (or ＋ Add player: the last one left can't be removed), as a removal before the
    // game does, not from the page.
    void tick().then(() => {
      const dels = playersBox?.querySelectorAll<HTMLButtonElement>('.rows button.del:not(:disabled)');
      (dels?.[Math.min(at, dels.length - 1)] ?? playersBox?.querySelector<HTMLButtonElement>('button.add'))?.focus();
    });
  }

  /** Keep (or Esc) on "Remove …?": the keys go back to that player's −, where they were. */
  function keepPlayer(): void {
    const id = removing;
    removing = null;
    void tick().then(() => playersBox?.querySelector<HTMLElement>(`[data-place="player:${id}"] button.del`)?.focus());
  }

  // Each change in the Players dialog (a name or a color set, a player moved, added, removed or restored) is one
  // undoable step: the step under way ends with the click or the change that made it, and the next one begins.
  let rosterStep: ((text: string) => void) | null = null;
  let rosterBefore: { players: Player[]; removed: Player[] } = { players: [], removed: [] };

  function beginRoster(): void {
    rosterBefore = { players: $state.snapshot(session.players), removed: $state.snapshot(session.removedPlayers ?? []) };
    rosterStep = startStep(session);
  }

  /**
   * `clicked`: what was clicked, when a click ends the step (see fillNames). `reopen: false` ends the step and opens none
   * (beginRoster opens the next): a score set in 👥 Players is then a step of its own, not "Changed the players".
   */
  function commitRoster(clicked?: EventTarget | null, o: { reopen?: boolean } = {}): void {
    if (!rosterStep) return;
    // (A click in a name box cleared to retype it: the step goes on until the box is left.)
    if (!fillNames(clicked)) return;
    // The round's party or turn order takes the change in with it, so its Undo puts them back too (a Final: the players
    // added or restored by this change).
    const had = new Set(rosterBefore.players.map((p) => p.id));
    catchUp(session.players.filter((p) => !had.has(p.id)).map((p) => p.id));
    rosterStep(rosterChange(rosterBefore, { players: session.players, removed: session.removedPlayers }));
    keepFixes();
    if (o.reopen === false) rosterStep = null;
    else beginRoster();
  }

  /**
   * A name, color or picture fixed in 👥 Players during the show, for a player the game already has, is kept with the
   * game as well, in the editor's copy as one step of its own (as a rule changed mid-show is): next week's show has it
   * right. Only what changed in this 👥 step (rosterBefore to now): a show-side ↶ Undo later (outside the dialog) takes
   * back the show's step only, and a click after it writes nothing back. Players added or removed tonight stay tonight's
   * (the results screen asks about them). Not in a player-only file, nor ▶ Test this round.
   */
  function keepFixes(): void {
    if (app.playerOnly || app.test) return;
    const row = ({ id, name, color, avatar }: Player): RosterRow => ({ id, name, color, ...(avatar ? { avatar } : {}) });
    const fixes = playerFixes(rosterBefore.players.map(row), $state.snapshot(session.players).map(row));
    if (!fixes.length) return;
    const fix = (g: Game) => {
      const next = fixedPlayers($state.snapshot(g.players), fixes);
      if (next) g.players = next;
    };
    if (app.game.id !== game.id) return fix(game);
    // (The game played may be the editor's own copy: then the step makes the change.)
    if (app.game !== game) fix(game);
    if (fixedPlayers($state.snapshot(app.game.players), fixes)) step('Players fixed during the show', () => fix(app.game), { during: 'play' });
  }

  /**
   * A name left blank goes back to the one it had (a new row: "Player N", as at Start game), so viewers never see a
   * nameless player. Not the box clicked in: it's being retyped (leaving it, Done or Esc fills it). False while that one
   * is still blank.
   */
  function fillNames(clicked?: EventTarget | null): boolean {
    const typing = clicked instanceof HTMLInputElement && clicked.matches('input.name') ? clicked.closest('[data-place]')?.getAttribute('data-place') : null;
    const had = new Map([...rosterBefore.players, ...rosterBefore.removed].map((p) => [p.id, p.name]));
    let filled = true;
    session.players.forEach((p, i) => {
      if (!blankName(p.name)) return;
      if (typing === `player:${p.id}`) return void (filled = false);
      const was = had.get(p.id);
      p.name = was && !blankName(was) ? was : `${pregameTeams ? 'Team' : 'Player'} ${i + 1}`;
    });
    return filled;
  }

  function openPlayers(): void {
    removing = null;
    host.showPlayers = true;
    beginRoster();
  }

  function closePlayers(): void {
    commitRoster();
    rosterStep = null;
    host.showPlayers = false;
  }

  /** Esc in the Players dialog: out of a name box first, then away from the "Remove?" question, then the dialog closes. */
  function playersEsc(e: KeyboardEvent): void {
    e.preventDefault();
    // (Its Bank's new token name waiting for who gets it: Esc drops that first, as its ✕.)
    const wait = document.querySelector<HTMLButtonElement>('[data-bank="players"] [data-bank-wait] button');
    if (e.target instanceof HTMLElement && e.target.matches('input, select')) e.target.blur();
    else if (wait) wait.click();
    else if (removing) keepPlayer();
    else closePlayers();
  }

  /**
   * Enter in a board-game round with nobody selected (or no amount typed): move the steps in the host panel's box, or on
   * a board that moves one space at a time, take the only way on. At a fork it says to pick the way. False when there's
   * nothing to move (Enter then awards, as anywhere else).
   */
  function boardEnter(): boolean {
    const { round, bs } = boardNow(game, session);
    if (!round || !bs) return false;
    // A space's question up (worth points, or with an answer): Enter judges whoever answered, as on a clue. (Not one
    // left up from an earlier turn: Enter moves the next player, as the main button says.)
    const q = askedUp(session);
    if (q && q.turn === bgAmountKey) return false;
    if (bs.fork) {
      hint(`${playerName(session, bs.fork.playerId)} is at a fork: pick the way first (on the stage, or in the host panel)`);
      return true;
    }
    // D then Enter at once: the dice (or the wheel) are still going on screen, and the move would end them early (the
    // count isn't in the Steps box until they've landed). Under the scores too.
    const o = toolOverlay(app.live);
    if (round.mover.kind !== 'step' && (o?.kind === 'dice' || o?.kind === 'wheel') && Date.now() < overlayDoneAt(o)) {
      toast(`Still ${o.kind === 'dice' ? 'rolling' : 'spinning'}: Enter again once it lands`);
      return true;
    }
    let steps = bgSteps;
    let way: string | undefined;
    if (round.mover.kind === 'step') {
      const id = currentPlayer(bs);
      // One space a turn: once they've moved, Enter doesn't move them on (the panel's → buttons still can, on purpose).
      if (id && turnPlayed(bs)) {
        // (A player picked: Enter is their award.)
        if (selected.length) return false;
        hint('Moved this turn: N for the next turn');
        return true;
      }
      const at = id ? bs.positions[id]?.space : undefined;
      const ways = id && at ? waysOn(round, at, bs.prev?.[id]) : [];
      if (ways.length !== 1) {
        // (A player picked: Enter is their award.)
        if (selected.length) return false;
        hint(
          ways.length
            ? stepWaysHint(round, spaceSeen(session, round.id), ways, dual)
            : at
              ? 'No way on from here: N for the next turn'
              : `${playerName(session, id ?? '')} isn’t on the board: N for the next turn`,
        );
        return true;
      }
      [steps, way] = [1, ways[0]];
    }
    if (!steps) {
      // (A player picked: Enter is their award.)
      if (selected.length) return false;
      // Nothing to move (it used to fall through to the award, which asked for a player).
      const id = currentPlayer(bs);
      const moved = !!id && turnPlayed(bs);
      hint(
        moved
          ? 'Moved this turn: N for the next turn'
          : bgNoNumber !== null
            ? `No number on “${bgNoNumber}”: N for the next turn, or type the steps`
            : `${round.mover.kind === 'wheel' ? 'Spin' : 'Roll'} first (D), or type the steps`,
      );
      return true;
    }
    // Not on a space (in a zone): the roll stays on screen and in the Steps box (for the zone's escape, say).
    const who = currentPlayer(bs);
    const off = who ? offBoard(session, round, bs, who) : null;
    if (off) {
      hint(off);
      return true;
    }
    toast(moveNow(game, session, steps, way, undefined, !dual), 3000);
    app.live.overlay = null;
    host.bgSteps = null;
    return true;
  }

  /**
   * An arrow key while a fork waits, or on a one-space board's turn with more than one way on (HOST-UX-SPEC 3.2: the
   * blue button says Pick the way): the move goes on the way that lies that way; two ways that way, or none, the hint
   * says so. False: neither (the arrows do what they did).
   */
  function boardArrow(dir: ArrowWay): boolean {
    const { round, bs } = boardNow(game, session);
    if (!round || !bs || boardEdit.on) return false;
    const now = waysNow(round, bs);
    const at = bs.fork?.at ?? (now ? bs.positions[now.playerId]?.space : undefined);
    if (!now || !at || (!bs.fork && now.ways.length < 2)) return false;
    const w = wayToward(round, { at, ways: now.ways }, dir);
    if (!w) {
      hint('No way lies that way');
      return true;
    }
    if ('tie' in w) {
      hint(`${w.tie.length === 2 ? 'Two' : w.tie.length} ways lie that way: click one`);
      return true;
    }
    toast(moveNow(game, session, now.steps, w.way, now.playerId, !dual), 3000);
    app.live.overlay = null;
    host.bgSteps = null;
    return true;
  }

  /** The round's own dice or movement wheel (on stream, over the board). */
  function boardMover(o: Overlay | null): boolean {
    return moverUp(game, session, o);
  }

  /** Next turn ▶ (◀ Previous turn: -1): a skip or a Roll again is said, it isn't simply the next player's turn. */
  function boardTurn(delta: 1 | -1): void {
    // (An adventure that takes turns, HOST-UX-SPEC 3.4: the next seat's turn, one step.)
    if (rpgTurns(game, session)) return rpgTurnNow(session, delta);
    const t = turnNow(game, session, delta);
    // (Next turn ▶ back into a turn ◀ Previous turn took back brings its landing back: seen, never run by itself.)
    seeLanding();
    if (t) toast(t, 4000);
  }

  /** The check's ▶ Move (or a way): whoever's turn it is (the one at a fork) `steps` spaces, the way `way` first. */
  function boardMoveBy(steps: number, way?: string): void {
    const { round, bs } = boardNow(game, session);
    if (!round || !bs) return;
    // (As Enter: the dice still going on screen, and a player in a zone, wait.)
    const o = toolOverlay(app.live);
    if ((o?.kind === 'dice' || o?.kind === 'wheel') && Date.now() < overlayDoneAt(o))
      return hint(`Still ${o.kind === 'dice' ? 'rolling' : 'spinning'}: wait for it to land`);
    const who = bs.fork?.playerId ?? currentPlayer(bs);
    const off = who ? offBoard(session, round, bs, who) : null;
    if (off) return hint(off);
    toast(moveNow(game, session, steps, way, undefined, !dual), 3000);
    app.live.overlay = null;
    host.bgSteps = null;
  }

  /**
   * The blue button's ▶ Run (or ▶ Start): what the turn's move owes, for whoever moved. First the passed spaces' "when
   * passed" lists not run yet, in the order passed, each its own step; then the landing's actions, as the space's ▶ Run
   * all does. An action for the players picked goes to those picked, as the landing's own button does (the blue button
   * waits for a pick). `next`: then the next turn, once nothing's owed (a one of a kind asking who gets it keeps the turn).
   */
  function boardOwed(next = false): void {
    const { round, bs } = boardNow(game, session);
    const last = bs?.last;
    if (!round || !bs || !last) return;
    const said: string[] = [];
    for (const s of passOwed(round, bs)) said.push(runSpace(game, session, app.live, s, [last.playerId], 'onPass', !dual, selected));
    const sp = last.landed ? round.spaces.find((x) => x.id === last.landed) : undefined;
    const asked = session.asked?.id;
    // (Not after a passing action moved the piece on: the blue button names where it is now.)
    if (sp?.onLand?.length && bs.last === last && !landingRan(session, last))
      said.push(runSpace(game, session, app.live, sp, [last.playerId], 'onLand', !dual, selected));
    // (A question it put up, for everyone: the lander picked, so ✔ marks them.)
    const pick = landerToPick(session, asked, last.playerId, selected);
    if (pick) host.selected = pick;
    if (said.length) toast(said.join(' · '), 3000);
    const owes = bs.last !== last || (!!sp?.onLand?.length && !landingRan(session, last)) || passOwed(round, bs).length > 0;
    if (next && !owes) boardTurn(1);
  }

  // ---------- Spaces act by themselves (HOST-UX-SPEC 3.3) ----------

  /** After the move roll lands, the beat before the piece moves by itself: viewers read the total first. */
  const SELF_MOVE_MS = 600;

  /**
   * The round's own roll landed (Play fills the Steps box with it): in a round whose spaces act by themselves the piece
   * moves that many by itself, a beat later, as Enter would, one undo step. Not when the count was typed over since, the
   * roll isn't the turn player's, they moved already, a fork waits, they're off the board, ✎ Edit board is open, or the
   * turn is one the host took back (◀ Previous turn).
   */
  function selfMove(): void {
    const nonce = toolOverlay(app.live)?.nonce;
    setTimeout(() => {
      const { round, bs } = boardNow(game, session);
      if (!round?.selfRun || !bs || boardEdit.on || bs.fork || bs.after || session.intro || turnPlayed(bs)) return;
      const o = toolOverlay(app.live);
      if (!o || o.nonce !== nonce || !isMover(round, o) || Date.now() < overlayDoneAt(o)) return;
      const steps = moverResult(game, round, o);
      const who = currentPlayer(bs);
      if (!steps || steps !== host.bgSteps || !who || offBoard(session, round, bs, who)) return;
      if ((o.kind === 'dice' || o.kind === 'wheel') && o.tagged?.length && !o.tagged.includes(who)) return;
      toast(moveNow(game, session, steps, undefined, undefined, !dual), 3000);
      app.live.overlay = null;
      host.bgSteps = null;
    }, SELF_MOVE_MS);
  }

  /**
   * The landings seen so far (BoardGameState.last.id): a landing is the self-run's only the first time it's seen, so an
   * Undo or a Redo (which bring back one seen before), ◀ Previous turn, or a show resumed in the middle of a turn never
   * runs a space by itself. The one there as this screen starts counts as seen, as does the one a board round has as it
   * comes up (back into a round played before), and one an Undo, a Redo or a turn brings back (seeLanding: this screen
   * may not have seen it arrive, started since, say back from the editor).
   */
  const seenLandings = new Set<string>(untrack(() => [boardNow(game, session).bs?.last?.id ?? ''].filter(Boolean)));
  /** The board round being played as the effect last looked (undefined: none). */
  let landingRound = untrack(() => boardNow(game, session).round?.id);
  /** The landing there now is seen (called straight after an Undo, a Redo or a turn restores one, before effects run). */
  function seeLanding(): void {
    const id = boardNow(game, session).bs?.last?.id;
    if (id) seenLandings.add(id);
  }
  /** A landing not run yet, and how many moves in a row spaces made this turn to get there. */
  let selfDue = $state<{ id: string; moves: number } | null>(null);
  /** Moves made by a self-run, by the landing they made: the next landing's count. */
  const selfMoves = new Map<string, number>();
  /** Ticks when the piece comes to rest. */
  let restTick = $state(0);
  $effect(() => {
    const { round, bs } = boardNow(game, session);
    const id = bs?.last?.id;
    // (A board round come up, or back: its landing then is an old one.)
    if (round?.id !== landingRound) {
      landingRound = round?.id;
      if (id) seenLandings.add(id);
      return;
    }
    if (!round?.selfRun || !bs?.last || !id || seenLandings.has(id)) return;
    seenLandings.add(id);
    // (By hand, or in a turn taken back with ◀ Previous turn: never by itself.)
    if (bs.last.byHand || bs.after) return;
    selfDue = { id, moves: selfMoves.get(id) ?? 0 };
  });
  $effect(() => {
    const due = selfDue;
    if (!due) return;
    const { round, bs } = boardNow(game, session);
    const last = bs?.last;
    if (!round?.selfRun || !bs || !last || last.id !== due.id) return void (selfDue = null);
    // (A question, a tool, a pop-up, the scores or ✎ Edit board: it runs once that's put away.)
    if (boardEdit.on || app.live.overlay || askedUp(session) || session.intro) return;
    void restTick;
    const hop = bs.hop;
    const rest = hop && hop.playerId === last.playerId ? hop.at + HOP_MS * (hop.path.length - 1) : 0;
    const wait = rest - Date.now();
    if (wait > 0) {
      const t = setTimeout(() => restTick++, wait + 20);
      return () => clearTimeout(t);
    }
    untrack(() => {
      selfDue = null;
      const r = selfRunNow(game, session, app.live, !dual);
      if (r.said.length) toast(r.said.join(' · '), 3000);
      const now = boardNow(game, session).bs?.last;
      if (!r.moved || !now?.id) return;
      const moves = due.moves + 1;
      if (moves < SELF_RUN_MOVES) return void selfMoves.set(now.id, moves);
      // (The rest waits on the blue button: the landing is seen, so it never runs by itself.)
      seenLandings.add(now.id);
      if (moveOwes(session, round, now)) toast(SELF_RUN_STOP, 5000);
    });
  });

  // ---------- A roll's results, a zone's turn (HOST-UX-SPEC 3.4) ----------

  const teamsNow = () => buzzerOn(game.settings) && teamsOn(game.settings);

  /** The turn of a player in a zone: its own roll, for them (the blue button, D). False: none to make. */
  function zoneRoll(): boolean {
    const { round, bs } = boardNow(game, session);
    const id = bs ? currentPlayer(bs) : undefined;
    const z = round && bs ? zoneOf(round, bs, id) : undefined;
    const a = z ? zoneRollOf(z) : undefined;
    if (!bs || !id || !z || !a || zoneRolled(session.currentRound, bs)) return false;
    markZoneRolled(session.currentRound, bs);
    toast(runZoneAction(game, session, app.live, z, a, [id], host.selected, !dual, 'zone-turn'), 3000);
    return true;
  }

  /** Dice with results landed: their total's row runs and they go (no row: they go, and the stage says the roll). */
  function rollResult(): void {
    const said = runRollResult({ game, session, live: app.live, selected: host.selected, teams: teamsNow(), dual });
    if (said) toast(said, 3000);
  }

  /** The rolls whose row ran by itself (by the dice's nonce): once each. */
  const resultsRun = new Set<string>();
  let resultTick = $state(0);
  // Spaces act by themselves: a row that needs no judgment runs a beat after the dice land.
  $effect(() => {
    void resultTick;
    const r = rollRow(app.live.overlay);
    if (!r?.row || resultsRun.has(r.o.nonce) || boardEdit.on || !boardNow(game, session).round?.selfRun || !rowSelfRuns(game, r.row)) return;
    const wait = overlayDoneAt(r.o) + SELF_MOVE_MS - Date.now();
    if (wait > 0) {
      const t = setTimeout(() => resultTick++, wait + 20);
      return () => clearTimeout(t);
    }
    untrack(() => {
      resultsRun.add(r.o.nonce);
      rollResult();
    });
  });

  /**
   * ✎ Edit board's keys: E starts (and ends) it; while editing, Esc lets go of what's picked (then ends it), Delete
   * deletes the picked space or link, F2 renames, and the round's moves (D, Enter, N) wait. True when the key was used.
   */
  function boardEditKey(e: KeyboardEvent, k: string): boolean {
    if (!boardEdit.on) {
      host.hideControls = false;
      setEditing(true);
      return true;
    }
    if (k === 'e' && !e.shiftKey) setEditing(false);
    // Esc closes the 📜 Log or a dice/wheel overlay first, as anywhere (the board stays in edit mode).
    else if (k === 'escape' && (showLog || app.live.overlay)) return false;
    else if (k === 'escape') {
      if (boardEdit.sel || boardEdit.link || boardEdit.adding || boardEdit.connecting) {
        if (boardEdit.adding || boardEdit.connecting) [boardEdit.adding, boardEdit.connecting] = [false, false];
        else editIdle();
      } else setEditing(false);
    } else if (k === 'delete' || k === 'backspace') {
      if (boardEdit.sel) editDeleteAll(game, session, editPicked(), !dual);
      else if (boardEdit.link) editDisconnect(game, session, boardEdit.link);
    } else if (k === 'f2') {
      host.hideControls = false;
      void tick().then(() => document.querySelector<HTMLInputElement>('[data-edit-name]')?.select());
    } else if (k === 'd' || k === 'enter' || k === 'n') toast('Editing the board: press Esc (or ✓ Done editing) to play on');
    else return false;
    return true;
  }

  return {
    get removing() {
      return removing;
    },
    set removing(id: string | null) {
      removing = id;
    },
    get removingPlayer() {
      return removingPlayer;
    },
    get playersBox() {
      return playersBox;
    },
    set playersBox(el: HTMLElement | undefined) {
      playersBox = el;
    },
    get bgQuestion() {
      return bgQuestion;
    },
    regroupKey,
    removeFromGame,
    keepPlayer,
    commitRoster,
    beginRoster,
    openPlayers,
    closePlayers,
    playersEsc,
    boardArrow,
    boardEnter,
    boardMover,
    boardTurn,
    boardMoveBy,
    boardOwed,
    boardEditKey,
    selfMove,
    seeLanding,
    zoneRoll,
    rollResult,
  };
}
