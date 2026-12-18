// The board-game host's moves, shared by the host panel, the stage and the keyboard shortcuts. Every change is one
// undoable step.
import { describeAction, givesUnique, holdScores, needsCheck, needsPlayers, onCard, runAction, stepWords, uniqueAsk, type RunContext } from '../../lib/actions';
import {
  clampSteps,
  currentPlayer,
  moveInOrder,
  movePlayer,
  moverPreset,
  moverWheelNoNumbers,
  moverWords,
  nextTurn,
  markByHand,
  sendTo,
  spaceById,
  spaceSaid,
  spaceShown,
  stepsIn,
  turnPlayed,
  unrevealed,
} from '../../lib/boardgame';
import {
  isBoardGame,
  type Action,
  type BoardGameRound,
  type BoardGameState,
  type BoardSpace,
  type BoardZone,
  type Game,
  type Mover,
  type Session,
} from '../../lib/model';
import { askedUp, nameList, stepOf } from '../../lib/session';
import { logged } from '../../lib/toolset';
import { setShown, spaceSeen, winHidden, type SpaceSeen } from '../../lib/hidden';
import { openWheel, quickDice, rollDice, spinWheel, wheelSpentUp } from '../../lib/overlay';
import { isRespin, parseDice, sliceLabel } from '../../lib/tools';
import { overlayDoneAt, toolOverlay, type Live, type Overlay } from '../../lib/live';
import { announce } from '../../lib/announce';
import { offersIn } from '../host/offered.svelte';
import { teamsOn } from '../../lib/buzz';
import { buzzerOn } from '../../lib/remote.svelte';

/** The board-game round being played and its state (undefined outside one). */
export function boardNow(game: Game, session: Session) {
  const round = game.rounds[session.currentRound];
  if (session.phase !== 'boardgame' || !isBoardGame(round)) return {};
  // goToRound set the state up (reading only: this runs inside derived values).
  return { round, bs: session.boardgames?.[round.id], seen: spaceSeen(session, round.id) };
}

/**
 * A question pop-up up in a board-game round, with no tool over it: whose turn it is, for the pill on its band (the
 * pop-up covers the board, and the turn box on it).
 */
export function askedTurn(game: Game, session: Session, overlay: unknown): string | undefined {
  if (overlay || !askedUp(session)) return undefined;
  const { bs } = boardNow(game, session);
  return bs ? currentPlayer(bs) : undefined;
}

export const playerName = (session: Session, id: string | undefined) => session.players.find((p) => p.id === id)?.name ?? '?';

/** The turn order for the log: "Cy → Ann → Bob". */
export const turnOrder = (session: Session, order: string[]) => order.map((id) => playerName(session, id)).join(' → ');

/** The zones on screen or with players in them. */
export function busyZones(round: BoardGameRound, bs: BoardGameState): BoardZone[] {
  return round.zones.filter((z) => bs.zoneShown === z.id || bs.order.some((id) => bs.positions[id]?.zone === z.id));
}

/**
 * Move whoever's turn it is (or `playerId`) `steps` spaces; `choose` picks the way at a fork. `hide`: one window (the
 * line is on stream), so a secret space not revealed yet is named “? (secret)”.
 */
export function moveNow(game: Game, session: Session, steps: number, choose?: string, playerId?: string, hide = false): string {
  const { round, bs, seen } = boardNow(game, session);
  if (!round || !bs || !seen) return 'No board';
  const who = playerId ?? bs.fork?.playerId ?? currentPlayer(bs);
  if (!who) return 'No players';
  steps = clampSteps(steps);
  if (!steps) return 'How many spaces? Roll first, or type a number';
  // (A fork's next leg goes on with the steps left: its Undo puts nothing in the Steps box, the first leg's Undo the count.)
  const leg = bs.fork?.playerId === who;
  const top = session.actionLog?.at(-1)?.id;
  let msg = '';
  logged(
    session,
    `${playerName(session, who)} ${steps < 0 ? 'goes back' : 'moves'} ${Math.abs(steps)}`,
    () => (msg = movePlayer(round, bs, who, steps, choose, hide, seen)),
  );
  const step = session.actionLog?.at(-1)?.id;
  if (step && step !== top && !leg) moveCounts.set(step, steps);
  return `${playerName(session, who)}: ${msg}`;
}

/**
 * A player on no space (in a zone, say) can't be moved by a count: what to tell the host (“Ann is in Shadow Realm: 📍
 * Send them to a space first”), else null.
 */
export function offBoard(session: Session, round: BoardGameRound, bs: BoardGameState, who: string): string | null {
  const at = bs.positions[who];
  if (at?.space) return null;
  const zone = at?.zone ? round.zones.find((z) => z.id === at.zone)?.name : undefined;
  return `${playerName(session, who)} ${zone ? `is in ${zone}` : 'isn’t on the board'}: 📍 Send them to a space first`;
}

/**
 * A one-space board where the player whose turn it is has a choice: “Which way? → Space 4 or → Space 9 (or click the
 * space)”. In one window a secret way not revealed yet is “?”.
 */
export function stepWaysHint(round: BoardGameRound, seen: SpaceSeen, ways: string[], dual: boolean): string {
  return `Which way? ${ways.map((w) => `→ ${spaceShown(round, seen, w, !dual)}`).join(' or ')} (or click ${dual ? 'a marked space' : 'the space'})`;
}

/** The count each move was made with, by its undo step's id: an Undo of the move puts it back in the Steps box. */
export const moveCounts = new Map<string, number>();

/**
 * Teleport players to a space or a zone (the ones not there already). Returns the log line (`hide`: one window, a secret
 * space not revealed yet is “? (secret)” in it).
 */
export function sendNow(game: Game, session: Session, who: string[], to: { space?: string; zone?: string }, hide = false): string | null {
  const { round, bs, seen } = boardNow(game, session);
  const space = round && !to.zone ? spaceById(round, to.space) : undefined;
  const zone = to.zone ? round?.zones.find((z) => z.id === to.zone)?.name : undefined;
  const moving = who.filter((id) => (to.zone ? bs?.positions[id]?.zone !== to.zone : bs?.positions[id]?.space !== to.space));
  if (!bs || !seen || !(zone || space) || !moving.length) return null;
  // (Its step says it both ways: one window shows the quiet one, whichever window sent them.)
  const [text, quiet] = [false, true].map((h) => `${nameList(moving.map((w) => playerName(session, w)))} → ${zone ?? spaceSaid(seen, space, h)}`);
  // One piece put on a space by hand: its space's buttons are listed, never run (HOST-UX-SPEC 3.2). Not while a move
  // this turn still owes something, the mover's own included (a correction of where they stand): that list and the blue
  // button stay as they were (the piece's space has its card).
  const last = bs.last;
  const owing = !!last && !last.byHand && (last.turn ?? 0) === (bs.turns ?? 0) && !!round && moveOwes(session, round, last);
  const byHand = space && moving.length === 1 && !owing ? space.id : null;
  logged(
    session,
    text,
    () => {
      sendTo(bs, moving, to);
      if (byHand) markByHand(bs, moving[0], byHand);
    },
    undefined,
    quiet,
  );
  return hide ? quiet : text;
}

/**
 * A space's action button as its step and points say it ("Trap Door: Send to Treasure"), and again with a secret space
 * not revealed yet as “? (secret)”, for one window (runAction keeps both; with `session`, a screen the party hasn't
 * stood on is "? (not visited)" there, stepWords).
 */
export function spaceActText(
  game: Game,
  seen: SpaceSeen,
  s: BoardSpace,
  a: Action,
  on: 'land' | 'pass',
  teams: boolean,
  session?: Pick<Session, 'worlds'>,
): [text: string, quiet: string] {
  // A space named for what it does says it once: “Roll again”, not “Roll again: Roll again”.
  const said = (name: string, what: string) => (name === what ? what : `${name}: ${what}`);
  return [said(s.name, describeAction(game, a, on, teams)), said(spaceSaid(seen, s, true), stepWords(game, a, on, teams, seen, session))];
}

/** A zone's button as its step says it ("Shadow Realm: Roll 1d6"), and again for one window (see runZoneAction). */
export function zoneActText(
  game: Game,
  seen: SpaceSeen,
  z: BoardZone,
  a: Action,
  teams: boolean,
  session?: Pick<Session, 'worlds'>,
): [text: string, quiet: string] {
  return [`${z.name}: ${describeAction(game, a, 'zone', teams)}`, `${z.name}: ${stepWords(game, a, 'zone', teams, seen, session)}`];
}

/**
 * Where a zone's button's 🤫 offer (and a score card, MERGES-3-SPEC §S) waits: under the zone's card (`zone:<id>`), or
 * under the row of its buttons on the turn of a player in it (`'zone-turn'`), as a space's waits under its card or the
 * landing box. The place of the button pressed: one place mounted by both would draw each offer twice.
 */
export type ZonePlace = `zone:${string}` | 'zone-turn';

/**
 * Run an off-board zone's button (MERGES-3-SPEC §Z.5) for `who` (the players picked, else whoever's turn it is; the
 * turn row's: the player in it whose turn it is), as one step named with the zone ("Shadow Realm: Roll 1d6 (Ann)"). A
 * zone's name is never secret: in one window (`hide`) its step and what the host is told still say “?” for a secret
 * space it names. It is never the turn's landing, so Next turn ▶'s check doesn't wait for it. Its 🤫 offer waits at
 * `at`. Returns what to tell the host.
 */
export function runZoneAction(
  game: Game,
  session: Session,
  live: Live,
  z: BoardZone,
  a: Action,
  who: string[],
  selected: string[],
  hide: boolean,
  at: ZonePlace,
  anyway = false,
): string {
  const { round, bs, seen } = boardNow(game, session);
  if (!round || !bs || !seen) return 'No board';
  if (needsPlayers(a, game) && !who.length) return 'Pick who it’s for first';
  // (For the players picked: nobody picked, it does nothing.)
  if ('who' in a && a.who === 'selected' && !selected.length) return 'Pick who it’s for first (1–9)';
  const teams = buzzerOn(game.settings) && teamsOn(game.settings);
  // (`anyway`: Shift+click, one that needs a token runs without it, HOST-UX-SPEC 4.5.)
  const ctx: RunContext = {
    game,
    session,
    live,
    board: round,
    bs,
    hide,
    selected,
    chosen: who,
    teams,
    ...(anyway ? { anyway: true } : {}),
    ...offersIn(session, at),
  };
  // (A one of a kind for several players: who gets it is picked first, HOST-UX-SPEC 1.10.)
  return uniqueAsk(ctx, a) ?? runAction(ctx, a, ...zoneActText(game, seen, z, a, teams, session));
}

/**
 * A space's landing or passing buttons the host panel shows: in one window (`hide`: viewers see the panel), a secret
 * space not revealed yet keeps its 📝 notes back until 👁 Show to viewers, as its name and its notes field (they're the
 * host's own words).
 */
export function actsShown(seen: SpaceSeen, s: BoardSpace, list: Action[] | undefined, hide: boolean): Action[] {
  return hide && unrevealed(seen, s) ? (list ?? []).filter((a) => a.do !== 'note') : (list ?? []);
}

/**
 * Show a space to viewers (`shown`), or hide it (a space that was never secret hides as a “?” tile too, and takes a
 * secret space's masks from then on), as one step. Its quiet text never names it: it's hidden on one side of the step
 * (an Undo of a Show hides it again).
 */
export function setSpaceShown(session: Session, round: BoardGameRound, s: BoardSpace, shown = true): void {
  if (unrevealed(spaceSeen(session, round.id), s) !== shown) return;
  const verb = shown ? 'Show' : 'Hide';
  setShown(session, { kind: 'space', round: round.id, space: s }, shown, [`${verb} ${s.name}`, `${verb} ? (secret)`]);
}

/** Show a hidden space to viewers, as one step (see setSpaceShown). */
export const revealSpace = (session: Session, round: BoardGameRound, s: BoardSpace): void => setSpaceShown(session, round, s, true);

/** The host panel's 🏆 How to win line (winLine). */
export type WinLine = {
  /** What it prints: "🏆 <rule>", with " (secret)" while hidden; in one window while hidden "🏆 How to win (secret)". */
  text: string;
  /** Its tooltip (never the rule's words). */
  title: string;
  /** One window, hidden: the rule's words wait behind 🫣 Peek (they're not in `text`). */
  peek: boolean;
  /** What it offers: 👁 Show to viewers while it's hidden, 🙈 Hide from viewers while it's shown. */
  verb: 'show' | 'hide';
};

/**
 * The host panel's How to win line (MERGES-3-SPEC §W.5), or null when the round has none. `dual`: two windows (the
 * panel isn't on stream). In one window a rule viewers don't see is "How to win (secret)", its words behind 🫣 Peek: the
 * line never holds them then.
 */
export function winLine(round: BoardGameRound, session: Pick<Session, 'reveals'>, dual: boolean): WinLine | null {
  const rule = round.winNotes?.trim();
  if (!rule) return null;
  if (!winHidden(session, round)) return { text: `🏆 ${rule}`, title: 'Shown on the board', peek: false, verb: 'hide' };
  if (dual) return { text: `🏆 ${rule} (secret)`, title: 'Only you see this: viewers don’t until you show it', peek: false, verb: 'show' };
  return {
    text: '🏆 How to win (secret)',
    title: 'Viewers don’t see it until you show it: hold 🫣 Peek to read it here (viewers see it too while you hold it)',
    peek: true,
    verb: 'show',
  };
}

/**
 * Show a round's How to win to viewers (`shown`), or hide it, as one step, for tonight only (the editor's "Show it on
 * the board" says how it starts). Its words never quote the rule. Nothing when it's that way already, or has no text.
 */
export function setWinShown(session: Session, round: BoardGameRound, shown: boolean): void {
  if (!round.winNotes?.trim() || winHidden(session, round) !== shown) return;
  setShown(session, { kind: 'win', round }, shown, [shown ? 'Show How to win to viewers' : 'Hide How to win from viewers']);
}

/** Make it a player's turn (a way to pick at a fork, and a pending Roll again, are dropped). */
export function setTurn(game: Game, session: Session, playerId: string): void {
  const { bs } = boardNow(game, session);
  const i = bs?.order.indexOf(playerId) ?? -1;
  if (!bs || i < 0 || i === bs.turn) return;
  logged(session, `${playerName(session, playerId)}’s turn`, () => {
    bs.turn = i;
    bs.fork = undefined;
    // The turn given away: the one before doesn't roll again after it, and their landing buttons go.
    bs.again = undefined;
    bs.last = undefined;
    delete bs.before;
    delete bs.after;
  });
}

/** Move a player to another place in the turn order; whoever's turn it is keeps it. */
export function reorderTurns(game: Game, session: Session, from: number, to: number): void {
  const { bs } = boardNow(game, session);
  if (!bs || from === to || to < 0 || to >= bs.order.length) return;
  const order = [...bs.order];
  order.splice(to, 0, ...order.splice(from, 1));
  logged(session, `Turn order: ${turnOrder(session, order)}`, () => moveInOrder(bs, from, to));
}

/**
 * Run a space's landing (or passing) actions for some players, as one step, as if they'd just landed there. Returns
 * what to tell the host (`hide`: one window, a secret space not revealed yet is “? (secret)” in it, and in the log). A
 * 🤫 card it offers shows under the landing box when it's where the turn landed, else under the space's card. `picked`:
 * the players the host picked, when they aren't `who` (the check runs the turn's landing for whoever landed, and an
 * action “for the players picked” goes to those picked, as the landing box's own button does).
 */
export function runSpace(
  game: Game,
  session: Session,
  live: Live,
  space: BoardSpace,
  who: string[],
  which: 'onLand' | 'onPass' = 'onLand',
  hide = false,
  picked?: string[],
): string {
  const { round, bs, seen } = boardNow(game, session);
  // (Passing: what of its list a button in the turn box ran already doesn't run twice.)
  const list = (space[which] ?? []).filter((a) => which === 'onLand' || !passRan(bs?.last, space, a));
  if (!round || !bs || !seen || !list.length) return `${space.name} has no actions`;
  const at = spacePlace(bs, space);
  // A roll, a spin or a question decides what comes next (a fight: win or lose): only that runs, and the host presses
  // the outcome it came to (running them all would win and lose at once).
  const decides = list.find(decidingAction);
  const run = decides ? [decides] : list;
  let said: string[] = [];
  const ctx: RunContext = {
    game,
    session,
    live,
    board: round,
    bs,
    hide,
    selected: picked ?? who,
    chosen: who,
    teams: buzzerOn(game.settings) && teamsOn(game.settings),
    ...offersIn(session, at, bs),
  };
  // (A one of a kind for several players: who gets it is picked first, HOST-UX-SPEC 1.10.)
  const ask = run.map((a) => uniqueAsk(ctx, a)).find(Boolean);
  if (ask) return ask;
  // (One that needs a token nobody it's for holds, or that two hold: nothing runs, nor counts as run, and it says why.
  // Its own button runs it once that's settled, or Shift+click overrules: HOST-UX-SPEC 4.5. Nothing runs half.)
  const gates = run.map((a) => needsCheck(ctx, a));
  const shut = gates.find((g) => g && !g.ok);
  if (shut && !shut.ok) return shut.text;
  // (One run for its holder, not for every one of `who`: the stage's line leaves it out, the step's words say who.)
  const forOthers = run.filter((_, i) => {
    const g = gates[i];
    return !!g?.ok && g.forHolder && !(who.length === 1 && g.holder === who[0]);
  });
  const on = which === 'onPass' ? 'pass' : 'land';
  // (Its step says it both ways: one window shows the quiet one, whichever window ran it. Neither that nor what one
  // window tells the host says a 📝 note of a secret space not revealed yet: see actsShown.)
  const [text, quiet] = [false, true].map(
    (h) =>
      `${spaceSaid(seen, space, h)}: ${actsShown(seen, space, run, h)
        .map((a) => (h ? stepWords(game, a, on, !!ctx.teams, seen, session) : describeAction(game, a, on, !!ctx.teams)))
        .join(', ')}`,
  );
  const go = () =>
    logged(
      session,
      text,
      () => {
        const shown = actsShown(seen, space, run, hide);
        // (A one of a kind someone else holds isn't given, "Ann has Crown: not given": the line leaves it out.)
        const notGiven: Action[] = [];
        said = run.flatMap((a) => {
          const r = runAction(ctx, a, ...spaceActText(game, seen, space, a, on, !!ctx.teams, session));
          if (r && r.split(' · ').every((part) => part.endsWith(': not given'))) notGiven.push(a);
          return shown.includes(a) ? [r] : [];
        });
        // (The stage's line, in viewers' words, HOST-UX-SPEC 3.3: with the step, so its Undo takes it away.)
        const line = spaceLine(
          game,
          session,
          spaceSeen(session, round.id),
          space,
          run.filter((a) => !forOthers.includes(a) && !notGiven.includes(a)),
          who,
          on,
          !!ctx.teams,
        );
        if (line && bs.last) bs.last.said = line;
        // (Passed in the last move: its passing ran, so the check before Next turn ▶ no longer asks, and the turn box's
        // buttons for it are ticked. In the step: an Undo takes the mark back with what ran.)
        if (which === 'onPass' && bs.last && (bs.last.passed.includes(space.id) || bs.last.landed === space.id)) markPassRan(bs, space);
      },
      undefined,
      quiet,
    );
  // (A score card a button puts up waits with the step: an Undo of the run takes it off too.)
  holdScores(session, ctx.offerScore, (offerScore) => {
    ctx.offerScore = offerScore;
    if (which === 'onLand') runLanding(game, session, space, go);
    else go();
  });
  return decides ? `${said.join(' · ')}: then press the outcome` : said.join(' · ');
}

/** The zone a player is in (none: on a space, or off the board). */
export function zoneOf(round: BoardGameRound, bs: Pick<BoardGameState, 'positions'>, id: string | undefined): BoardZone | undefined {
  const z = id ? bs.positions[id]?.zone : undefined;
  return z ? round.zones.find((x) => x.id === z) : undefined;
}

/** A zone's own roll (HOST-UX-SPEC 3.4): the first 🎲 Roll dice or 🎡 Spin in its Buttons list (none: undefined). */
export function zoneRollOf(z: BoardZone): Extract<Action, { do: 'dice' | 'wheel' }> | undefined {
  return (z.actions ?? []).find((a): a is Extract<Action, { do: 'dice' | 'wheel' }> => a.do === 'dice' || a.do === 'wheel');
}

/** The stage's line is cut to this many characters, with "…" (HOST-UX-SPEC 3.3). */
export const SAID_MAX = 60;

/** A line for the stage, cut to SAID_MAX with "…". */
export const cutSaid = (t: string): string => (t.length > SAID_MAX ? `${t.slice(0, SAID_MAX - 1).trimEnd()}…` : t);

/**
 * What a space did, as the stage says it under the turn banner (HOST-UX-SPEC 3.3), in words viewers may read (the step's
 * quiet words): "Ann: Coins +2", "Ann passed Start: +$200", "Bob skips a turn", "Roll again", "Ann goes back 3"; a
 * secret space not shown yet "?", a 🔒 token "a token". Only what happened at once is said: a 📝 note, a sound, a score
 * card, a roll, a question, a shop or a pop-up says nothing ("": the line stays as it was, and no step is made for it).
 */
export function spaceLine(
  game: Game,
  session: Session,
  seen: SpaceSeen,
  space: BoardSpace,
  run: Action[],
  who: string[],
  on: 'land' | 'pass',
  teams: boolean,
): string {
  // (What happened at once: a score card waits for the host, and a roll, a question, a shop or a pop-up shows itself.)
  const acts = run.filter((a) => SELF_RUN.has(a.do) && a.do !== 'note' && a.do !== 'sound' && !onCard(a));
  if (!acts.length) return '';
  if (unrevealed(seen, space)) return '?';
  const names = nameList(who.map((id) => playerName(session, id)));
  const one = who.length === 1;
  const a = acts.length === 1 ? acts[0] : null;
  if (a?.do === 'skip') return cutSaid(`${names} ${one ? 'skips' : 'skip'} ${(a.turns ?? 1) > 1 ? `${a.turns} turns` : 'a turn'}`);
  if (a?.do === 'again') return 'Roll again';
  if (a?.do === 'steps') return cutSaid(`${names} ${one ? 'goes' : 'go'} ${a.steps < 0 ? 'back' : 'forward'} ${Math.abs(a.steps)}`);
  const words = acts
    .map((x) => stepWords(game, x, on, teams, seen, session))
    .join(', ')
    .replace(/\ba (token|stat) changed\b/g, 'a $1');
  return cutSaid(on === 'pass' ? `${names} passed ${space.name}: ${words}` : `${names}: ${words}`);
}

/**
 * Where what a space's buttons put up waits: under the landing box when it's where the turn's move landed ('land': Next
 * turn ▶ asks about a score card left there, and it goes at the next turn), else under the space's card.
 */
export const spacePlace = (bs: Pick<BoardGameState, 'last'>, space: Pick<BoardSpace, 'id'>): string =>
  bs.last?.landed === space.id ? 'land' : `space:${space.id}`;

/**
 * Run a space's landing actions with `run`, whichever way: its landing row's buttons in the host panel, its card's (▶ Run
 * all, ▶ Start), the stage's menu (▶ Run its landing actions), the check before Next turn ▶. When it's where the turn's
 * move landed, that landing is marked run (`last.ran`), so the check doesn't ask about it. The mark goes with what the run
 * did, its undo step or its points, so an Undo of that takes it back too. (Not when the run moved them on: that landing
 * is still to run.)
 */
export function runLanding<T>(game: Game, session: Session, space: BoardSpace, run: () => T): T {
  const { bs } = boardNow(game, session);
  const last = bs?.last;
  const top = session.actionLog?.at(-1)?.id;
  const scored = session.scoreLog.length;
  const out = run();
  if (!bs || !last || last.landed !== space.id || bs.last !== last) return out;
  const step = session.actionLog?.at(-1);
  const points = session.scoreLog.slice(scored).find((e) => !e.undone);
  last.ran = step && step.id !== top ? `step:${step.id}` : points ? `score:${stepOf(points)}` : true;
  return out;
}

/**
 * After a landing's own list ran (HOST-UX-SPEC 1.11): it put a question up (the one up isn't `before`, the asked id
 * before the run) that everyone may answer, and nobody is selected, so the lander is to be picked: ✔ marks them at once.
 * Null leaves the selection as it is (a host who wants someone else presses their number, as before).
 */
export function landerToPick(session: Session, before: string | undefined, lander: string | undefined, selected: readonly string[]): string[] | null {
  const q = askedUp(session);
  return q && q.id !== before && !q.who?.length && !selected.length && lander ? [lander] : null;
}

/** The turn's landing actions were run, and what ran them isn't undone (see runLanding). */
/** A move still owes something: its landing's actions not run, or a space it passed whose "when passed" list hasn't. */
export function moveOwes(session: Session, round: BoardGameRound, last: NonNullable<BoardGameState['last']>): boolean {
  const sp = last.landed ? spaceById(round, last.landed) : undefined;
  return (!!sp?.onLand?.length && !landingRan(session, last)) || passOwed(round, { last }).length > 0;
}

export function landingRan(session: Session, last: BoardGameState['last']): boolean {
  const r = last?.ran;
  if (!r) return false;
  if (r === true) return true;
  const id = r.slice(r.indexOf(':') + 1);
  return r.startsWith('score:') ? session.scoreLog.some((e) => !e.undone && stepOf(e) === id) : !!session.actionLog?.some((a) => a.id === id);
}

/** What the last move's `ranPass` holds (a show saved before it, or with something else there, holds nothing). */
const ranPassOf = (last: BoardGameState['last']): string[] =>
  Array.isArray(last?.ranPass) ? last.ranPass.filter((x): x is string => typeof x === 'string') : [];

/**
 * One of `s`'s "when passed" actions ran in the last move: its whole list from the check or its card (runSpace), or that
 * button in the turn box's landing row (`<space>/<action>`).
 */
export function passRan(last: BoardGameState['last'], s: Pick<BoardSpace, 'id'>, a: Pick<Action, 'id'>): boolean {
  const ran = ranPassOf(last);
  return ran.includes(s.id) || ran.includes(`${s.id}/${a.id}`);
}

/**
 * Mark `s`'s passing list (or with `a`, that one action of it) run in the last move. Call it inside the step that ran
 * them: an Undo of that step takes the mark back with it.
 */
export function markPassRan(bs: BoardGameState, s: Pick<BoardSpace, 'id'>, a?: Pick<Action, 'id'>): void {
  const last = bs.last;
  if (!last) return;
  const key = a ? `${s.id}/${a.id}` : s.id;
  const ran = ranPassOf(last);
  if (!ran.includes(key)) last.ranPass = [...ran, key];
}

/**
 * The spaces the last move passed whose "when passed" actions haven't all run, in the order passed: those the turn box's
 * landing row shows as "Passed …", then the space landed on when landing there counts as passing (landing on Start
 * still pays). None after a move back (it passes nothing).
 */
export function passOwed(round: BoardGameRound, bs: Pick<BoardGameState, 'last'>): BoardSpace[] {
  const last = bs.last;
  // (Put there by hand: nothing passed, and the space isn't passed by landing on it.)
  if (!last || last.back || last.byHand) return [];
  const ids = [...last.passed.filter((id) => id !== last.landed), ...(last.landed ? [last.landed] : [])];
  return ids.map((id) => spaceById(round, id)).filter((s): s is BoardSpace => !!s?.onPass?.length && s.onPass.some((a) => !passRan(last, s, a)));
}

/**
 * The kinds of action that need no judgment (HOST-UX-SPEC 3.3): points, tokens and stats, a sound, a 📝 note, 👁 Show
 * and 🙈 Hide, skip a turn, roll again, move forward or back, send to a space or a zone.
 */
const SELF_RUN = new Set<Action['do']>(['score', 'stat', 'item', 'sound', 'note', 'reveal', 'hide', 'skip', 'again', 'steps', 'goto']);

/**
 * An action that runs by itself in a board game whose spaces act by themselves, and that the blue button runs and goes
 * on with in one press: one of SELF_RUN's kinds, not a score card (the host confirms it), not for "the selected
 * players", not one that needs a token, and not a one of a kind for "Host picks who" (who gets it is the host's to say, HOST-UX-SPEC 1.10).
 */
export function selfRuns(a: Action, game?: Game): boolean {
  // (One that needs a token waits too: who holds it is the host's to see, HOST-UX-SPEC 4.5.)
  if (!SELF_RUN.has(a.do) || onCard(a) || a.needs) return false;
  if ('who' in a && a.who === 'selected') return false;
  return !givesUnique(a, game);
}

/** After this many moves in a row made by spaces in one turn, the rest waits on the blue button (HOST-UX-SPEC 3.3). */
export const SELF_RUN_MOVES = 5;

/** What the stop after SELF_RUN_MOVES says. */
export const SELF_RUN_STOP = `Stopped after ${SELF_RUN_MOVES} moves in a row: the rest is on the blue button`;

/**
 * The lists the turn's last move owes that run by themselves now (HOST-UX-SPEC 3.3), in order: each passed space's "when
 * passed" list not run yet, then the landing's, up to the first that waits (one with anything in it that isn't
 * selfRuns: nothing runs half, nor out of order). None when the round's spaces don't act by themselves, at a fork, or
 * for a piece put there by hand.
 */
export function selfRunDue(game: Game, session: Session, round: BoardGameRound, bs: BoardGameState): { space: BoardSpace; which: 'onPass' | 'onLand' }[] {
  const last = bs.last;
  if (!round.selfRun || !last || last.byHand || bs.fork) return [];
  const out: { space: BoardSpace; which: 'onPass' | 'onLand' }[] = [];
  for (const s of passOwed(round, bs)) {
    if (!(s.onPass ?? []).filter((a) => !passRan(last, s, a)).every((a) => selfRuns(a, game))) return out;
    out.push({ space: s, which: 'onPass' });
  }
  const sp = last.landed ? spaceById(round, last.landed) : undefined;
  if (sp?.onLand?.length && !landingRan(session, last) && sp.onLand.every((a) => selfRuns(a, game))) out.push({ space: sp, which: 'onLand' });
  return out;
}

/**
 * Run what the turn's last move owes that runs by itself (selfRunDue), each list its own step, for whoever moved.
 * Returns what to tell the host (`hide`: one window's words) and whether a list moved the piece on (its new landing is
 * the next to run, once it comes to rest).
 */
export function selfRunNow(game: Game, session: Session, live: Live, hide: boolean): { said: string[]; moved: boolean } {
  const { round, bs } = boardNow(game, session);
  const last = bs?.last;
  if (!round || !bs || !last) return { said: [], moved: false };
  const said: string[] = [];
  for (const d of selfRunDue(game, session, round, bs)) {
    // (A passing list that moved the piece on: the space it left no longer lands.)
    if (bs.last !== last) break;
    said.push(runSpace(game, session, live, d.space, [last.playerId], d.which, hide));
  }
  return { said, moved: bs.last !== last };
}

/** A roll, a spin or a question: what follows depends on how it comes out. */
export function decidingAction(a: Action): boolean {
  return a.do === 'dice' || a.do === 'wheel' || a.do === 'question';
}

/**
 * Next (or with -1, the turn before). Returns what to tell the host when it isn't simply the next player's turn (someone
 * skipped, or a Roll again), else null (screen readers are still told whose turn it is).
 */
export function turnNow(game: Game, session: Session, delta = 1): string | null {
  const { bs } = boardNow(game, session);
  if (!bs) return null;
  // The log says whose turn it is now (“Ann’s turn”), as Make it their turn does.
  const after = { ...bs };
  const skipped = nextTurn(after, delta);
  const again = delta > 0 && bs.again && currentPlayer(after) === bs.again ? ' again' : '';
  const skips = skipped.length ? ` (${nameList(skipped.map((id) => playerName(session, id)))} ${skipped.length === 1 ? 'skips' : 'skip'} a turn)` : '';
  const text = `${playerName(session, currentPlayer(after))}’s turn${again}${skips}`;
  // (Back to the turn before, or on again straight after: its move and landing buttons come back with it.)
  logged(session, text, () => nextTurn(bs, delta));
  if (again || skips) return text;
  announce(text);
  return null;
}

/** The name the round's movement dice roll under (a saved preset's, else what the round says: "2d6"). */
export function moverDiceName(game: Game, round: BoardGameRound): string | undefined {
  const m = round.mover;
  if (m.kind !== 'dice') return undefined;
  return moverPreset(game, round)?.name ?? (parseDice(m.dice) ? m.dice.trim() : 'd6');
}

/** The round's own dice or movement wheel (not a space's roll, the Pick-a-player wheel nor the 🎲 tool's). */
export function isMover(round: BoardGameRound, o: Overlay | null | undefined): boolean {
  return !!o && ((o.kind === 'dice' && !!o.mover) || (o.kind === 'wheel' && round.mover.kind === 'wheel' && o.wheelId === round.mover.wheel));
}

/**
 * The round's own roll (or its movement wheel) is `o`, in a board game: its turn box rolls again (🎲 Roll), and it's the
 * turn player's, so the tool box has no ↻ Roll again nor "Who was it for?".
 */
export function moverUp(game: Game, session: Session, o: Overlay | null | undefined): boolean {
  const { round } = boardNow(game, session);
  return !!round && isMover(round, o);
}

/**
 * Side dice or a side wheel on screen in a board game (under the scores too): not the move's but a space's "🎲 Roll d6",
 * 🎲 Dice or a saved wheel. D rolls side dice, W spins a side wheel, and the move waits until they're put away.
 */
export function sideTool(game: Game, session: Session, live: Live): Extract<Overlay, { kind: 'dice' | 'wheel' }> | null {
  const o = toolOverlay(live);
  if (!boardNow(game, session).round || (o?.kind !== 'dice' && o?.kind !== 'wheel') || moverUp(game, session, o)) return null;
  return o;
}

/**
 * With side dice or a side wheel up, what the move's roll says instead (D rolls those, W spins it): "Put the 🎲 d20 away
 * first (Esc or Next ▶): then the move". Null with none up.
 */
export function sideWaits(game: Game, session: Session, live: Live): string | null {
  const side = sideTool(game, session, live);
  return side ? `Put the ${side.kind === 'dice' ? '🎲' : '🎡'} ${side.name} away first (Esc or Next ▶): then the move` : null;
}

/**
 * The number of spaces the round's own dice or movement wheel just gave (a slice or a die's face labeled "3", "Move 3"
 * or "Back 2"), or null. Other dice and wheels on screen (a space's "Roll d20", the Pick-a-player wheel, the 🎲 tool)
 * don't count.
 */
export function moverResult(game: Game, round: BoardGameRound, o: Live['overlay']): number | null {
  const m = round.mover;
  // A die's own face that names a number ("Back 2") moves by it, as viewers see; any other by the number it came up on.
  if (o?.kind === 'dice' && o.roll && o.mover && m.kind === 'dice') return o.roll.dice.reduce((t, d) => t + (stepsIn(d.face?.label ?? '') ?? d.value), 0);
  if (o?.kind === 'wheel' && o.spin && o.result !== null && m.kind === 'wheel' && o.wheelId === m.wheel) return stepsIn(o.segments[o.result]?.label ?? '');
  return null;
}

/**
 * The round's movement wheel landed, but none of its slices names a number ("One", "Lose a turn"): the slice it landed
 * on, as the host's panel names it, for telling the host to type the steps. Else null.
 */
export function moverSliceNoNumber(game: Game, round: BoardGameRound, o: Live['overlay']): string | null {
  const m = round.mover;
  if (o?.kind !== 'wheel' || !o.spin || o.result === null || m.kind !== 'wheel' || o.wheelId !== m.wheel || !moverWheelNoNumbers(game, round)) return null;
  return sliceLabel(o.segments[o.result], o.result);
}

/**
 * The round's movement wheel landed on a slice that names no number (“Lose a turn”; not a “Spin again”), whatever its
 * other slices say: that slice, as the host's panel names it. Else null.
 */
export function moverSliceWords(round: BoardGameRound, o: Live['overlay']): string | null {
  const m = round.mover;
  if (o?.kind !== 'wheel' || !o.spin || o.result === null || m.kind !== 'wheel' || o.wheelId !== m.wheel) return null;
  const seg = o.segments[o.result];
  return stepsIn(seg?.label ?? '') === null && !isRespin(seg) ? sliceLabel(seg, o.result) : null;
}

/** Roll the round's dice, or spin its wheel, for a move. Returns why it couldn't, or null. */
export function rollMover(game: Game, session: Session, live: Live): string | null {
  const { round } = boardNow(game, session);
  if (!round) return 'No board';
  // Still rolling or spinning: D again waits for it, like Roll again. Under the scores too, with a word why (nothing on
  // screen says).
  const o = live.overlay;
  const going = toolOverlay(live);
  if ((going?.kind === 'dice' || going?.kind === 'wheel') && Date.now() < overlayDoneAt(going))
    return going === o ? null : `Still ${going.kind === 'wheel' ? 'spinning' : 'rolling'}: wait for it to land`;
  const m = round.mover;
  if (m.kind === 'step') return 'This board moves one space at a time: pick the way in the host panel';
  // Side dice or a side wheel up (a space's roll, 🎲 Dice): the move waits until they're put away, so it can't replace
  // them unseen (D rolls them, W spins it).
  const side = sideWaits(game, session, live);
  if (side) return side;
  // At a fork: the way first (a roll now would do nothing). This turn's move made: a roll now would be moved again by
  // Enter (an extra move: type the number of spaces). The same for a wheel as for dice.
  const { bs } = boardNow(game, session);
  if (bs?.fork) return `${playerName(session, bs.fork.playerId)} is at a fork: pick which way first (${Math.abs(bs.fork.stepsLeft)} to go)`;
  const last = bs?.last;
  if (bs && last && turnPlayed(bs))
    return `${playerName(session, currentPlayer(bs) ?? '')} already moved this turn: N for the next turn (or type a number to move again)`;
  if (m.kind === 'wheel') {
    const w = game.wheels.find((x) => x.id === m.wheel);
    if (!w) return 'The movement wheel no longer exists: pick one in the editor';
    // One press spins it (opened afresh, unless it's on screen waiting for a spin).
    if (!(o?.kind === 'wheel' && o.wheelId === w.id && !o.spin)) openWheel(live, session, w);
    const on = live.overlay;
    if (on?.kind === 'wheel' && wheelSpentUp(on, session, game)) return 'Every slice of the movement wheel has landed: Restore them to spin again';
    spinWheel(live, session, game);
    return forTurn(session, live, bs);
  }
  const preset = moverPreset(game, round);
  if (preset) rollDice(live, session, preset, true);
  else {
    const d = parseDice(m.dice) ?? { sides: 6, count: 1 };
    rollDice(live, session, quickDice(d.sides, d.count, moverDiceName(game, round)), true);
  }
  return forTurn(session, live, bs);
}

/**
 * The round's own roll or spin on screen (under the scores too) put away: Move by changed what it was rolled for. With
 * `also`, a spin that is the movement wheel's under that mover goes too (a side wheel that Move by makes the move's).
 */
export function putMoverAway(round: BoardGameRound, live: Live, also?: Mover): void {
  const o = toolOverlay(live);
  if (!isMover(round, o) && !(also && isMover({ ...round, mover: also }, o))) return;
  if (live.overlay === o) live.overlay = null;
  else if (live.overlay?.kind === 'scoreboard') live.overlay.under = undefined;
}

/**
 * The host's Move by, mid-game (SEVEN-CHANGES-SPEC §1.5): what the round moves by from now to its end (tonight only),
 * one step. The round's own roll or spin on screen is put away, as a move puts it away (a side roll stays). Why not, or
 * null.
 */
export function setMover(game: Game, session: Session, live: Live, mover: Mover): string | null {
  const { round } = boardNow(game, session);
  if (!round) return 'No board';
  if (JSON.stringify(mover) === JSON.stringify(round.mover)) return null;
  // The round's own roll or spin, under the mover as it is or as it will be: a side spin of the wheel it changes to
  // would be the move's (Steps filled from it, the piece moved by itself), so it waits to land and goes too.
  const o = toolOverlay(live);
  if ((isMover(round, o) || isMover({ ...round, mover }, o)) && o && Date.now() < overlayDoneAt(o))
    return `Still ${o.kind === 'wheel' ? 'spinning' : 'rolling'}: wait for it to land`;
  const text = `Move by: ${moverWords(game, mover)} (was ${moverWords(game, round.mover)})`;
  // (Read with the round's mover as it is now: after the change a roll on screen would count as something else.)
  putMoverAway(round, live, mover);
  logged(session, text, () => (round.mover = mover), game);
  announce(text);
  return null;
}

/** The move's roll (or spin) is the turn player's: the roll log says so, as "This was for" would (null, for rollMover). */
function forTurn(session: Session, live: Live, bs: BoardGameState | undefined): null {
  const o = live.overlay;
  const turn = bs && currentPlayer(bs);
  const e = o && 'rollId' in o ? session.rollLog?.find((r) => r.id === o.rollId) : undefined;
  if (turn && e && (o?.kind === 'dice' || o?.kind === 'wheel')) {
    e.playerIds = [turn];
    o.tagged = [turn];
  }
  return null;
}
