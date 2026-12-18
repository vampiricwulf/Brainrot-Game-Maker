/**
 * The blue button and the check before going on (docs/SPEC.md §6.2). The blue button (the host panel's main button) is
 * the show's next step only, a Next or a Reveal (mainStep); a box's actions (a spin, the buzzers, points, a card) are
 * in their box. Pressing it (a click, N, Enter where Enter means Next, a click on the stage that would go on) with
 * something left that going on would skip or lose (leftNow) opens the check: what's left, a quick button per fix, a
 * quiet "… anyway" and Not yet. Pure: Play owns the check's state and gives this its own state and functions (GoCtx),
 * never a box's, so it works with the host panel hidden too.
 *
 * No blue button (null): a board with tiles left, an RPG round, ✎ Edit board, and the end screen (a tie is settled in its
 * box). A board game's blue button walks its turn (HOST-UX-SPEC 3.2): the roll, the move, the way, what the move owes,
 * then Next turn ▶.
 */
import { describeAction as actionWords, scoreWords } from '../../lib/actions';
import { currentPlayer, HOP_MS, raceWonNow, spaceById, spaceShown, turnPlayed, waysOn } from '../../lib/boardgame';
import { spaceSeen } from '../../lib/hidden';
import { buzzNeverOpened, type BuzzState } from '../../lib/buzz';
import { leftText, overlayDoneAt, tileToolUp, toolOverlay, type Live, type Overlay } from '../../lib/live';
import { pickOf, rightChoice, usableChoices } from '../../lib/choices';
import {
  formatPoints,
  isBoard,
  isBoardGame,
  playsNoAnswer,
  roundName,
  type Action,
  type AskedQuestion,
  type Game,
  type Id,
  type Player,
  type ScoreAction,
  type Session,
} from '../../lib/model';
import { cardDone, draftDeltas, scoreCards, scoreCardsLeft, scoreDraft, wheelSpentUp, type ScoreCard } from '../../lib/overlay';
import { prizeGivenTo } from '../../lib/prizes';
import { partnerCandidates, partnerChoiceLabel, partnerPickStep, sidesOn } from '../../lib/partner';
import {
  answerShowing,
  coWinnersHold,
  currentClueInfo,
  currentFinal,
  ddCap,
  finalRevealNow,
  finalWagerCap,
  finalWagerProblems,
  nameList,
  playerName,
  roundComplete,
  askedPosition,
  slidePosition,
  tiebreakHolds,
  tiedForFirst,
  toolOnlyClue,
  answerless,
  typedAnswer,
  askedUp,
  askTag,
  wagerTile,
} from '../../lib/session';
import { isRespin, needsSource, sliceLabel } from '../../lib/tools';
import { boardNow, decidingAction, isMover, landingRan, moverDiceName, moverResult, passOwed, passRan, selfRuns, zoneOf, zoneRollOf } from '../boardgame/bgops';
import { resultHead, resultWords, rollRow } from './rollresult';
import { rpgTurns, whosUp } from '../../lib/picker';
import { awardJob } from '../flow';
import { CHECK_GUARD_MS, KEY_GUARD_MS } from './guard';
import type { FlowPlace } from './slots.svelte';
import { CHECK, FLOW, VERBS, type FlowVerb, type Verb } from './verbs';
import { keyNote } from '../../lib/touch.svelte';

/** Keys and clicks on the check are ignored this long after it opens (Esc isn't): a fast N, N or a double-click can't skip it. */
export { CHECK_GUARD_MS };

/**
 * The kinds of item a host can tell the check not to ask about again this game. (A show kept with a board game's
 * 'landing' or 'roll' ticked reads them: they mean nothing since its blue button walks the turn, HOST-UX-SPEC 3.2.)
 */
export type QuietKind = Exclude<NonNullable<Session['goonQuiet']>[number], 'landing' | 'roll'>;
/** A kind the check can still be told not to ask about (not a board game's old 'landing' or 'roll'). */
export const liveQuiet = (k: NonNullable<Session['goonQuiet']>[number]): k is QuietKind => k !== 'landing' && k !== 'roll';

/** A fix in the check: it does a box's action, then goes on (`go`), closes the check (`close`), or stays (`keep`). */
export type Quick = {
  /** "✔ Right Ann $200 ▶ board", "＋ Give Ann $300 ▶ board". */
  label: string;
  /** Its key cap, and the key that presses it in the check: '⇧⏎', 'U', 'O', 'T', '⇧T', '1'…'9'. */
  key?: string;
  /** Enter presses it too, and it shows ⏎ (only the first item's main one does). */
  enter?: boolean;
  /** A second key that presses it in the check (the Final's C / X beside ⏎ / ⇧⏎), said in its tooltip only. */
  also?: string;
  then: 'go' | 'close' | 'keep';
  tone?: 'good' | 'bad';
  /** A Play function (never a box's). False: it waited, and said why (the check stays as it is). */
  run: () => void | false;
  /** What the status line says after a `close`: "Buzzers open… then 👁 Reveal answer (N)". */
  after?: string;
  /** Greyed, with why. */
  why?: string;
  /** Its whole meaning, for screen readers. */
  aria?: string;
  /** One of several players' lines (several picked): whose. */
  line?: string;
  /** It wears the ring (the Final's likely verdict): the box's own ring, carried into the check. */
  ring?: boolean;
};

/** One thing left. */
export type LeftItem = {
  /** Stable: an item done elsewhere keeps its line (mergeItems). */
  id: string;
  /** 'first': the box's normal next step ("First:"); 'loss': going on would lose something ("Before you go on"). */
  kind: 'first' | 'loss';
  /** The show can't go on without it: no "anyway". */
  must?: boolean;
  text: string;
  quick: Quick[];
  /**
   * The box button that does it (it wears the ring while it's due): 'buzzers', 'rolltie', 'judgeall', 'card:<id>', the
   * 🤝 box's 'partnerspin', 'describerspin' and 'handout', a wheel's or dice's 'toolslot' (Spin! / Roll!), the Final's
   * spotlit row's likely verdict ('verdict:right' / 'verdict:wrong').
   */
  box?: string;
  /** It can be silenced for the game. */
  quiet?: QuietKind;
  /** What Not yet puts the keys on (and flashes): a selector. */
  focus?: string;
  /** What "… anyway" loses: "no points". */
  lost?: string;
  /** "… anyway"'s whole words, where they aren't the step's ("Show question without it"). */
  anyway?: string;
  /** It can't be done once the step is taken (a score effect): with the controls hidden in one window it holds too. */
  hold?: boolean;
  /** What Enter says when this item has no ⏎ button. */
  enterSay?: string;
  /** Set by mergeItems once it's done elsewhere: its ticked line. */
  done?: string;
};

/**
 * 'close': the 🤝 partner wheel's Next ▶; 'tool': what's over the stage goes (a tile's own wheel or dice: its question,
 * or the board); 'popreveal': a question pop-up's answer; 'ddshow': a Daily Double's question. The Final: 'finalshow',
 * its question (from the wagers); 'finalreveal', its answer; 'reveals', the reveals start; 'spot', the spotlit player's
 * answer or wager, or the next player; 'finish', on past the Final. The tiebreaker's 'results': back to them. A board
 * game's 'turn': the next player's (what the move owes first, when all of it is instant); 'turnstep': the turn's own
 * steps, which never ask (the roll, the move, the way, what the move owes that waits for the host).
 */
export type StepId =
  | 'intro'
  | 'slide'
  | 'nextround'
  | 'reveal'
  | 'done'
  | 'question'
  | 'close'
  | 'tool'
  | 'popreveal'
  | 'ddshow'
  | 'finalshow'
  | 'finalreveal'
  | 'reveals'
  | 'spot'
  | 'finish'
  | 'results'
  | 'turn'
  | 'turnstep';

/** A quiet button beside the blue one: ◀ Previous turn, a board game's Skip. */
export type Also = { verb: Verb; run: () => void };

/** The blue button's step: its words (FLOW only), what it does, and how its keys go. */
export type Step = {
  id: StepId;
  verb: FlowVerb;
  run: () => void;
  /** Its key cap; none where N doesn't press it. */
  key?: 'N';
  /** N only says to click it (leaving a round: a played-out board's or a slides round's last slide's Next: <round> ▶). */
  clickOnly?: boolean;
  /** Enter on the focused blue button is this step (the intro, a slides round). */
  enterIsNext?: boolean;
  /** It shows an answer: N never takes "anyway" (R does). */
  reveals?: boolean;
  /** Greyed while something plays out ("Still spinning"). */
  busy?: string;
  /** Its place in the clue's row of buttons (that row doesn't show it twice). */
  flow?: FlowPlace;
  /** A tile's own wheel or dice not spun or rolled yet (Enter says so: "Spin the wheel first: W"). */
  tool?: 'spin' | 'roll';
  /** What's over the stage, in words, where the step puts it away ("question" for a pop-up): the teach line's Esc. */
  what?: string;
  /** Quiet buttons beside it, another flow step and not a copy: ◀ Previous turn beside Next turn ▶, a turn's Skip. */
  also?: Also[];
  /** The check's heading once nothing's left, where it isn't "✓ Nothing left": "✓ Ann’s turn is played". */
  nothing?: string;
  /** A slice's or a face's ↔ Move that puts the tool away, in its button's words ("Back 3 spaces"): its "… without it". */
  away?: string;
};

/** What the host's own functions do, for the steps and the fixes. */
export type GoActs = {
  intro: () => void;
  slide: () => void;
  nextRound: () => void;
  reveal: () => void;
  back: () => void;
  /**
   * Points to `ids` (`keep`: the others picked stay picked). `verdict`: a fix that says ✔ Right / ✘ Wrong, as the green
   * and red buttons do (the other one on a player already marked switches their verdict).
   */
  award: (sign: 1 | -1, ids: Id[], amount: number, keep?: boolean, verdict?: boolean) => void;
  openBuzzers: () => void;
  rollTie: () => void;
  /** This player answers (picked, as their number does). */
  pick: (id: Id) => void;
  /** 10 more seconds on the countdown (Shift+T), or (none up) start one (T). */
  clock: (more: boolean) => void;
  judgeAll: () => void;
  /** ✘ on each of these answers, as their rows' ✘ do, in one step. */
  wrongRest: (ids: Id[]) => void;
  /** The keys to this player's answer row, flashed. */
  toRow: (id: Id) => void;
  sendCard: (cardId: Id) => void;
  // A 🤝 partner clue: PARTNER UP!'s choices, then its question's.
  /** Who picked it (their number does the same). */
  partnerPicker: (id: Id) => void;
  /** 🎡 Spin for a partner (W). */
  partnerSpin: () => void;
  /** This player is the partner (their number does the same). */
  partnerChoose: (id: Id) => void;
  /** 🎡 Spin for the describer (W), and one of the team chosen to describe. */
  memberSpin: () => void;
  describer: (id: string) => void;
  /** Sides with nobody on the other one: this player goes onto it. */
  partnerSide: (id: Id) => void;
  /** Nobody else to partner with: the picker plays it alone (Solo). */
  partnerSolo: () => void;
  /** ↩ Put back (keep tile). */
  putBack: () => void;
  /** Show question ▶ on PARTNER UP!, and the partner wheel put away (its landing is the partner). */
  partnerShow: () => void;
  closeWheel: () => void;
  /** 📤 Send and start or ⏱️ Start the countdown (false: a moment after the question it waits, saying so). */
  partnerClock: () => void | false;
  /** 📋 Copy a card's words (or picture), to paste to its players: never on screen. */
  copyCard: (cardId: Id) => void;
  /** ✔ Got it or ✘ Missed (false: the keys' guards held it, saying so). Each for themselves: `winner`, who got it. */
  partnerJudge: (got: boolean, winner?: Id) => void | false;
  // What's over the stage: a wheel, dice, the scores, a sheet, a roll-off, a pop-up.
  /** It goes, as the blue button's step (a tile's own wheel or dice: its question, or the board). */
  closeTool: () => void;
  /** Spin! / ↻ Spin again (W), Roll! / Roll again (D). */
  spin: () => void;
  roll: () => void;
  /** A question pop-up's answer goes on screen. */
  revealPopup: () => void;
  /** A score effect given, to whom its box says. */
  scoreCard: (key: string) => void;
  /** The keys to this (a selector), flashed: a score effect's row. */
  focusOn: (sel: string) => void;
  /** A Daily Double's question, with its wager; typed values missing, the keys stay in the Wager box (ddWaits). */
  ddShow: () => void;
  // The Final, the tiebreaker.
  /** The Final's question, from the wagers (a wager missing: the keys go to its box, finalWaits). */
  finalShow: () => void;
  /** The Final's next step: the reveals start, or on past it (the next round, or the results). */
  finalOn: () => void;
  /** The reveals' N: the spotlit player's answer or wager (none in: the keys go to their row), or the next player. */
  finalNext: () => void;
  /** ✔ Right or ✘ Wrong for this player (their answer and wager go up with it), as C and X do. */
  judge: (id: Id, right: boolean) => void;
  /** ↩ Back to results, from the tiebreaker. */
  tbBack: () => void;
  /** 🏆 This player won the tiebreaker (no points: as ＋ Give with 0). */
  tbWin: (id: Id) => void;
  // A board game's turn.
  /** Next turn ▶, ◀ Previous turn. */
  nextTurn: () => void;
  prevTurn: () => void;
  /** 🎲 Roll (D): the round's own dice, or its movement wheel. */
  boardRoll: () => void;
  /** ▶ Move: whoever's turn it is (at a fork, the one there) this many spaces, the way `way` first. */
  boardMove: (steps: number, way?: Id) => void;
  /**
   * What the turn's move owes, for whoever moved: the passed spaces' "when passed" lists not run yet, each its own step,
   * then the landing's actions (as its ▶ Run all or ▶ Start does); `next`: then the next turn, once nothing is owed.
   */
  boardOwed: (next?: boolean) => void;
  /** Skip: the next turn, what's owed not run; `said`: the toast that says so (“Coin’s actions didn’t run”). */
  skipTurn: (said: string | null) => void;
  /** The turn of a player in a zone: the zone's own roll (its first 🎲 Roll dice or 🎡 Spin), for them (D). */
  zoneRoll: () => void;
  /** Dice with results landed: their total's row runs, the dice go (no row: they go, the stage says the roll). */
  rollResult: () => void;
  /** 🏅 Rank opens on this ranked cover (as uncovering it did). */
  rank: (cover: Id) => void;
};

/** A board game's turn as the check reads it: this screen's state (the host panel's turn box is H's to hide). */
export type BoardNow = {
  /** ✎ Edit board is open: no blue button (✓ Done editing is in its panel). */
  editing: boolean;
  /** The Steps box: rolled or typed (null: empty). */
  steps: number | null;
  /** The movement wheel landed on a slice that names no number (“Lose a turn”): no move this turn. */
  noNumber: string | null;
  /** A question worth points that came up this turn (a space's, a slice's), and when. */
  question: { value: number; at: number } | null;
  /** The turn's player is in a zone and its roll was made this turn (the panel's memory): the blue button is Next turn ▶. */
  zoneRolled?: boolean;
};

/** The Final, the tiebreaker: what they read beyond the session (their parts' state, never a box's). */
export type FinalNow = {
  /** Phone buzzer teams: "Next team ▶". */
  teams: boolean;
  /** Who can send their wager from a phone now (the wagers: "Waiting on Bob’s phone"). */
  wagerPhones: Id[];
  /** The countdown: up (running or paused, its seconds left), run out, or none. */
  clock: { left: number; running: boolean } | 'out' | null;
};

/**
 * A 🤝 partner clue that's open, as the check reads it: Play's and lib's state, never the 🤝 box's (H hides the box).
 * The rest (who picked it, the partner, the stage) is the session's.
 */
export type PartnerNow = {
  /** The partner (or describer) wheel over the stage: 'turning' until it lands. */
  wheel: 'turning' | 'landed' | null;
  /** Phone buzzer teams: "Which team picked it?". */
  teams: boolean;
  /** Teams, the picker's own team playing it: the people on it with a phone here, one of them to describe. */
  people: { id: string; name: string }[];
  /** What the giver does, in the clue's game's words ("describes"). */
  giverVerb: string;
  /** How many 🤫 cards the clue has. */
  cards: number;
  /** Handing them out: those still to send to phones, with who they go to ("Card 1", never what's on it). */
  send: { name: string; to: Id[] }[];
  /**
   * Those to copy by hand (no phone gets cards, or one of their players has none here: `phoneless`), what of them copies,
   * and whether 📋 was pressed for them (for who gets it now).
   */
  copy: { id: Id; name: string; to: Id[]; phoneless: boolean; what: 'words' | 'picture' | null; copied?: boolean }[];
  /** 📤 Send and start won't fit in the buzzer room: why. */
  full?: string;
  /** What ⏱️ Start the countdown counts down from. */
  secs: number;
  /** The countdown: up (running or paused, its seconds left), run out, or none. */
  clock: { left: number; running: boolean } | 'out' | null;
  /** Both of the two have their mark. */
  judged: boolean;
  /** What ✔ Got it and ✘ Missed give, in words ("Cat +$200 · Ann +$100"). */
  got: string;
  missed: string;
  /** ✘ Missed lets the others steal it. */
  stealOn: boolean;
  /** A steal open, the answer hidden and the clock not run out: who can still steal it. */
  stealers: Id[];
  /** Who plays it, the giver first (Solo: the one). */
  pair: Id[];
  /**
   * ✔ is for one of them: each for themselves (PartnerRules.rivals), the others playing against each other; a race, or
   * only whoever answered scores on a clue that buzzes (answererOnly), the guessers.
   */
  rivals?: boolean;
  /** Who can still get it (not marked yet), in the players' order. */
  rivalIds?: Id[];
  /** One of them is marked right already (a plain ✔ Got it finishes it, the rest 0). */
  rivalWon?: boolean;
  /** The guessers buzz in, and every one of them left has passed (at least one passed): ✘ Missed is next. */
  passed?: boolean;
  /**
   * The guessers buzz in on their phones (partnerBuzz, phone buzzers on): who the buzzers open for as the countdown
   * starts ("Bob, Cat & Dan"), or `host` when ⚖ Buzzers open is on the host's key (U opens them).
   */
  buzzers?: { who: string; host: boolean };
};

/** A score card waiting under the landing box, as the check reads it (GoCtx.landScores). */
export type LandScore = {
  /** Its key in the offers (its card is `[data-score-card="wait-<key>"]`). */
  key: number;
  /** What ran it, as the panel says it (one window: a secret space not shown yet is “? (secret)”). */
  from: string;
  action: ScoreAction;
  /** Who it's for now, and what Confirm would change (whether it can be given yet). */
  targets: Id[];
  deltas: Record<Id, number>;
  ready: boolean;
  /** Its card's Confirm and Skip. */
  confirm: () => void;
  skip: () => void;
};

/** What the check reads: Play's state and lib's, never a box's. */
export type GoCtx = {
  session: Session;
  game: Game;
  /** An audience window is open (this panel is off stream). */
  dual: boolean;
  /** What's on stage over the moment (a tool, the scores, a sheet, a pop-up), and the time it's read at (a spin landing). */
  live: Live;
  now: number;
  selected: Id[];
  amount: number | null;
  /** The open clue's marks since it opened. */
  marks: Record<Id, { right: boolean; delta: number }>;
  /** Phone buzzers on this clue, and the room in reach. */
  buzzing: boolean;
  buzz: BuzzState | null;
  /** A buzzer tie the room left to the host. */
  tie: Id[];
  /** Players who passed on this clue from their phone (the room's, for its round of passes; left out: none). */
  passed?: Id[];
  /** A ✍ clue: its answers from phones (the room's, for this clue), and who has a phone connected. */
  everyone: boolean;
  answers: { seats: Record<Id, { text: string; pick?: Id }>; locked: boolean } | null;
  /**
   * A ✍ question pop-up's or the ✍ tiebreaker's typed answer round (onair.ts' `round`): its Question's tag, who is asked
   * (`ids`, in seat order), what their phones sent, and whether phones can still send (`open`). Left out: none (a ✍
   * clue's is `answers`).
   */
  round?: { tag: string; ids: Id[]; seats: Record<Id, { text: string; pick?: Id }>; open: boolean } | null;
  phones: Id[];
  /** Who ✔ Judge all would mark now (a ✍ multiple-choice clue, locked), else null. */
  judgeAll: { right: Id[]; wrong: Id[] } | null;
  /** A countdown is up (Shift+T adds to it). */
  clockUp: boolean;
  /** The open tile's 🤫 cards not sent yet, to phones that get cards, with who each goes to; `full`: why it can't go now. */
  cards: { id: Id; name: string; to: Id[]; full?: string }[];
  /** One window: a Daily Double wager sent from a phone, not on screen yet. */
  ddHidden: boolean;
  /**
   * One window, and the Amount is the open tile's value, hidden in play (worth.ts amountHidden): the lines say "+?" and
   * "−?", never it. (A pop-up's worth, a Daily Double's wager and a number the host typed are said.)
   */
  worthHidden: boolean;
  /** Misses cost nothing now (the round's rule, else the game's): a − on a question marks it wrong and takes nothing. */
  missFree?: boolean;
  /** "Ignore the limit" is ticked: a Daily Double's or the Final's wager may be over the max. */
  wagerLimitsOff: boolean;
  /** Who found the Daily Double has a phone here that can send their wager. */
  ddPhone: boolean;
  /** The open 🤝 partner clue (null: none). */
  partner: PartnerNow | null;
  /** The Final's and the tiebreaker's. */
  final: FinalNow;
  /** A board game's turn (null outside one). */
  board: BoardNow | null;
  /**
   * A board game's score cards waiting under the landing box (MERGES-3-SPEC §S.5): a landing's 💯 card button put them up
   * (offered.svelte.ts, on the host's computer only), with their Confirm and Skip. Left out: none.
   */
  landScores?: LandScore[];
  /** 🏅 The ranked covers shown on stage with no placements given (rankops.ts unrankedCovers; left out: none). */
  unranked?: { id: Id; label: string }[];
  /**
   * The controls hidden (H): what's said goes in a toast (with an audience window; in one window, on air, none
   * shows), with no box under it, so it names whom it waits on (left out: the controls show).
   */
  controlsHidden?: boolean;
  act: GoActs;
};

/**
 * Where going on was asked from. `esc`: Esc (or a tool box's ✕) on a wheel or dice with its score effect not given: it
 * asks about that only, and a second Esc in it is "… without it". `r`: R on a wheel or dice tile before its question:
 * it asks about that only (the tool first), and R again is 👁 Reveal anyway. `away`: a slice's or a face's ↔ Move in the
 * tool's box, which puts the tool away (MERGES-3-SPEC §B.5): it asks about the score effect only, as Esc does, but it
 * was a click, so Esc there is Not yet and N again is the move without it.
 */
export type GoSource = 'main' | 'shift' | 'n' | 'enter' | 'stage' | 'menu' | 'flow' | 'esc' | 'r' | 'away';

/** The open check. */
export type Check = {
  step: Step;
  /** As shown: merged by id, a done item keeping its line. */
  items: LeftItem[];
  openedBy: GoSource;
  /** When it opened (the guard). */
  at: number;
  /** When "✓ Nothing left" came (its step button ignores clicks a moment). */
  nothingAt?: number;
  /** Opened with the controls hidden in one window: nothing on stream changed. */
  held?: boolean;
};

// ---------- The blue button ----------

const n = (verb: FlowVerb, id: StepId, run: () => void, more: Partial<Step> = {}): Step => ({ id, verb, run, key: 'N', ...more });

/**
 * Leaving the round at `at`: one name wherever it shows (the blue button, RoundNav's ▶, the stage menu, the strip's
 * answer, the Final's): Next: <the next round's name> ▶, or 🏆 Results ▶ after the last.
 */
export function onVerb(game: Game, at: number): FlowVerb {
  const r = game.rounds[at + 1];
  return r ? FLOW.nextNamed(roundName(r, at + 1)) : FLOW.results;
}

/**
 * A board game's race won (HOST-UX-SPEC 3.2): the first press of the blue button after it (N, Enter, a click) runs
 * nothing and says where to click (“Ann has won: click 🏆 Results ▶”), the round's way out staying a click. `said`: the
 * win it said that for (the panel's own, never saved). Null: no race won, or said already, so the press plays on.
 */
export function raceFirstPress(game: Game, session: Session, said: string | null): { key: string; text: string } | null {
  const won = raceWonNow(game, session);
  if (!won) return null;
  const key = `${game.rounds[session.currentRound]?.id}:${won.playerId}`;
  if (said === key) return null;
  const name = session.players.find((p) => p.id === won.playerId)?.name ?? '?';
  return { key, text: `${name} has won: click ${onVerb(game, session.currentRound).label}` };
}

/**
 * What's over the stage as the blue button sees it: the overlay up (the scores, if they're over a wheel), and whether
 * it's the open tile's own wheel or dice. None for a shop (its ✕ Close shop), the open 🤝 partner clue's wheel (its
 * own Next ▶) or a board game's own roll (part of the turn: Next turn ▶).
 */
export function toolOf(c: GoCtx): { o: Overlay; own: boolean; question: boolean; busy: boolean } | null {
  const o = c.live.overlay;
  const s = c.session;
  if (!o || o.kind === 'shop') return null;
  if (o.kind === 'wheel' && o.partnerFor && s.partner?.clue === o.partnerFor) return null;
  const round = c.game.rounds[s.currentRound];
  if (
    (o.kind === 'dice' && o.mover) ||
    (o.kind === 'wheel' && s.phase === 'boardgame' && isBoardGame(round) && round.mover.kind === 'wheel' && o.wheelId === round.mover.wheel)
  )
    return null;
  const info = s.phase === 'clue' ? currentClueInfo(s, c.game) : undefined;
  const own = o.kind !== 'scoreboard' && !!info && tileToolUp(c.live, info.clue);
  const turns = o.kind === 'wheel' || o.kind === 'dice' || o.kind === 'rolloff';
  return { o, own, question: own && !!info && !toolOnlyClue(info.clue), busy: turns && c.now < overlayDoneAt(o) };
}

/** What's over the stage, in the teach line's words ("Esc on the question goes on without asking"). */
const TOOL_WORD: Record<Overlay['kind'], string> = {
  wheel: 'wheel',
  dice: 'dice',
  rolloff: 'roll-off',
  scoreboard: 'standings',
  popup: 'pop-up',
  sheet: 'sheet',
  shop: 'shop',
};

/** A question pop-up (Session.asked): 👁 Reveal answer, then Next ▶, which puts it away (the check asks first). */
function askedStep(c: GoCtx, a: AskedQuestion): Step {
  // (Several question slides: the next one first, as a clue's.)
  const pos = askedPosition(a);
  if (!a.revealed && pos && pos.at < pos.of) return n(FLOW.nextSlide(pos.at, pos.of), 'slide', c.act.slide, { flow: 'pager' });
  if (!a.revealed)
    return n({ ...FLOW.reveal, title: 'Its answer goes on screen (R shows or hides it at once) · or click it' }, 'popreveal', c.act.revealPopup, {
      reveals: true,
    });
  return n(FLOW.next, 'tool', c.act.closeTool, { what: 'question' });
}

/**
 * The blue button over what's over the stage: a tile's own wheel or dice, Show question ▶ (a tile with no question:
 * ▦ Done ▶ board); a question pop-up, 👁 Reveal answer, then Next ▶; anything else (a tool from the tools row, the
 * scores, a sheet, a roll-off), Next ▶, which only puts it away. Greyed while it turns.
 */
function toolStep(c: GoCtx, t: NonNullable<ReturnType<typeof toolOf>>): Step {
  const { o } = t;
  const dice = o.kind === 'dice';
  const busy = t.busy ? { busy: `Still ${dice || o.kind === 'rolloff' ? 'rolling' : 'spinning'}: wait for it to land` } : {};
  const what = { what: TOOL_WORD[o.kind] };
  // A roll's results (HOST-UX-SPEC 3.4): the total's row, “▶ 5 or more: Send to Bonus”; none: Next ▶ puts them away.
  const res = rollRow(o);
  if (res && !t.own) {
    // Still rolling: nothing that tells the total (in one window the panel is on stream), as the move roll's.
    if (t.busy) return n({ label: '🎲 Rolling…' }, 'tool', c.act.rollResult, { ...busy, ...what });
    if (!res.row) return n(FLOW.next, 'tool', c.act.rollResult, { ...busy, ...what });
    const words = resultWords(c.game, c.session, res.row, !c.dual);
    return n({ label: `▶ ${resultHead(res.row)}: ${words}`, title: 'Run this result, and the dice go' }, 'tool', c.act.rollResult, { ...busy, ...what });
  }
  if (!t.own) return n(FLOW.next, 'tool', c.act.closeTool, { ...busy, ...what });
  const fresh = (o.kind === 'wheel' && !o.spin && !wheelSpentUp(o, c.session, c.game)) || (o.kind === 'dice' && !o.roll);
  const word = dice ? 'dice go' : 'wheel goes';
  const verb = t.question
    ? { ...FLOW.showQuestion, title: `The ${word}, and the question goes on screen` }
    : { ...FLOW.done, title: `The ${word}: back to the board, the tile used` };
  return n(verb, 'tool', c.act.closeTool, {
    ...busy,
    ...what,
    ...(t.question ? {} : { flow: 'done' as const }),
    ...(fresh && !t.busy ? { tool: dice ? ('roll' as const) : ('spin' as const) } : {}),
  });
}

/** A Daily Double's splash: Show question ▶, never greyed (who picked it and the wager are typed: see ddWaits). */
const ddStep = (c: GoCtx): Step =>
  n({ ...FLOW.showQuestion, title: 'The question goes on screen, for their wager' }, 'ddshow', c.act.ddShow, { enterIsNext: true });

/** The blue button's step now (null: no blue button: a board with tiles left, the end screen, an RPG round, ✎ Edit board). */
export function mainStep(c: GoCtx): Step | null {
  const s = c.session;
  const tool = toolOf(c);
  if (tool) return toolStep(c, tool);
  // A question pop-up with no tool over it (a shop over it has its own ✕ Close shop).
  const asked = c.live.overlay ? null : askedUp(s);
  if (asked) return askedStep(c, asked);
  if (s.intro) {
    const round = c.game.rounds[s.currentRound];
    const i = s.intro;
    const verb =
      i.stage === 'title'
        ? isBoard(round)
          ? FLOW.showBoard
          : FLOW.startRound
        : i.stage === 'fill'
          ? FLOW.revealCategories
          : FLOW.revealCategory(i.revealed + 1, isBoard(round) ? round.categories.length : 0);
    return n(verb, 'intro', c.act.intro, { enterIsNext: true });
  }
  if (s.phase === 'slides') {
    const pos = slidePosition(s, c.game);
    if (pos && pos.at < pos.of) return n(FLOW.nextSlide(pos.at, pos.of), 'slide', c.act.slide, { enterIsNext: true, flow: 'pager' });
    // Its last slide goes on only from a click, as a played-out board (N and Enter say to click it).
    return { id: 'nextround', verb: onVerb(c.game, s.currentRound), run: c.act.nextRound, clickOnly: true };
  }
  if (s.phase === 'boardgame') return turnStep(c);
  if (s.phase === 'rpg') return rpgTurnStep(c);
  // A board played out goes on only from a click (N mashed after the last clue mustn't jump on stream).
  if (s.phase === 'board')
    return roundComplete(s, c.game) ? { id: 'nextround', verb: onVerb(c.game, s.currentRound), run: c.act.nextRound, clickOnly: true } : null;
  if (s.phase === 'clue') return clueStep(c);
  if (s.phase === 'final') return finalStepOf(c);
  if (s.phase === 'tiebreaker') return tiebreakerStep(c);
  // (The end screen has none: a tie is settled in its box. N says so.)
  return null;
}

/** On past the Final: the next round by its name, or 🏆 Results ▶. From a 💰 wager tile: ▦ Done ▶ board. */
const finishVerb = (c: GoCtx): FlowVerb =>
  // (Not the clue's whole tooltip: Esc doesn't close a wager tile.)
  wagerTile(c.session, c.game) ? { ...FLOW.done, title: 'Back to the board, the tile used' } : onVerb(c.game, c.session.currentRound);

/**
 * The Final's step: Show question ▶ (the wagers; nobody plays: on past it), its question slides, 👁 Reveal answer, Start
 * player reveals ▶, then the reveals one by one (Show their answer ▶, Show their wager ▶, Next player ▶) and 🏆 Results ▶ (or
 * Next: <round> ▶). With the spotlit player's verdict due, it's what comes after it: Next player ▶, or for the last one
 * 🏆 Results ▶ (it asks for the verdict first). A 💰 wager tile's are the same, with ▦ Done ▶ board at the end.
 */
function finalStepOf(c: GoCtx): Step | null {
  const s = c.session;
  const f = s.final;
  if (!f) return null;
  const noun = c.final.teams ? 'team' : 'player';
  const step = s.finalStep ?? 'wagers';
  if (step === 'wagers')
    return f.players.length
      ? n({ ...FLOW.showQuestion, title: 'The question goes on screen, for the wagers in' }, 'finalshow', c.act.finalShow, { enterIsNext: true })
      : // (Nobody plays it: N twice goes on, as at the reveals' end; a click at once.)
        n(
          { ...finishVerb(c), title: wagerTile(s, c.game) ? 'Nobody plays this tile: back to the board' : 'Nobody plays this Final: on past it' },
          'finalshow',
          c.act.finalShow,
        );
  if (step === 'question') {
    const pos = slidePosition(s, c.game);
    if (pos && pos.at < pos.of) return n(FLOW.nextSlide(pos.at, pos.of), 'slide', c.act.slide, { flow: 'pager' });
    return n({ ...FLOW.reveal, title: 'The answer goes on screen (R shows or hides it at once) · or click the question' }, 'finalreveal', c.act.reveal, {
      reveals: true,
      flow: 'reveal',
    });
  }
  if (step === 'answer') return n(FLOW.startReveals(noun), 'reveals', c.act.finalOn);
  const r = finalRevealNow(s);
  if (r.at === 'answer') return n(FLOW.showAnswer, 'spot', c.act.finalNext);
  if (r.at === 'wager') return n(FLOW.showWager, 'spot', c.act.finalNext);
  if (r.at === 'next' || (r.at === 'judge' && !r.last)) return n(FLOW.nextPlayer(noun), 'spot', c.act.finalNext);
  return n(finishVerb(c), 'finish', c.act.finalOn);
}

/** The tiebreaker clue's step: its slides, 👁 Reveal answer, then ↩ Back to results. */
function tiebreakerStep(c: GoCtx): Step | null {
  const s = c.session;
  const pos = slidePosition(s, c.game);
  if (pos && !answerShowing(s) && pos.at < pos.of) return n(FLOW.nextSlide(pos.at, pos.of), 'slide', c.act.slide, { flow: 'pager' });
  if (!answerShowing(s)) return n(FLOW.reveal, 'reveal', c.act.reveal, { reveals: true, flow: 'reveal' });
  return n(FLOW.backToResults, 'results', c.act.tbBack, { flow: 'done' });
}

/** An open clue's step: PARTNER UP!'s, its question slides, the answer, then back to the board. */
function clueStep(c: GoCtx, done = false): Step | null {
  const s = c.session;
  const info = currentClueInfo(s, c.game);
  if (!info || toolOf(c)) return null;
  if (s.dd?.stage === 'splash') return done ? null : ddStep(c);
  const pt = s.partner?.clue === info.clue.id ? s.partner : null;
  // (Without the partner clue's state, nothing to go on with.)
  if (pt && !c.partner) return null;
  // PARTNER UP!: the question (Enter too), or, while the partner wheel is up, Next ▶: it goes and the pair shows.
  if (pt?.stage === 'pick') {
    if (done) return null;
    const w = c.partner?.wheel;
    if (w)
      return n({ ...FLOW.next, title: 'The wheel goes, and the pair shows on PARTNER UP!' }, 'close', c.act.closeWheel, {
        enterIsNext: true,
        ...(w === 'turning' ? { busy: 'Still spinning: wait for it to land' } : {}),
      });
    return n({ ...FLOW.showQuestion, title: 'The question goes on screen (nothing is sent to anyone)' }, 'question', c.act.partnerShow, { enterIsNext: true });
  }
  const doneStep = n(FLOW.done, 'done', c.act.back, { flow: 'done' });
  if (done) return doneStep;
  const pos = slidePosition(s, c.game);
  if (pos && !answerShowing(s) && pos.at < pos.of) return n(FLOW.nextSlide(pos.at, pos.of), 'slide', c.act.slide, { flow: 'pager' });
  if (!answerless(info.clue) && !s.revealed) return n(FLOW.reveal, 'reveal', c.act.reveal, { reveals: true, flow: 'reveal' });
  return doneStep;
}

/** 👁 Reveal answer as R takes it on a wheel or dice tile before its question (the blue button is the tool's step then). */
export const revealStep = (c: GoCtx): Step => n(FLOW.reveal, 'reveal', c.act.reveal, { reveals: true });

/**
 * R on a wheel or dice tile with its question not up yet (its wheel or dice over the stage): the tool comes first. Not
 * spun or rolled, 🎡 Spin! / 🎲 Roll!; still turning, nothing to press; landed, Show question ▶ (once its score effect is
 * given or skipped: its box). Never silenced: a quieted "tool" kind must not let R put the answer up mid-spin. With
 * the scores (S) over it too: each fix puts them away first.
 */
export function toolGateItems(c: GoCtx): LeftItem[] {
  const s = c.session;
  const info = s.phase === 'clue' ? currentClueInfo(s, c.game) : undefined;
  const o = toolOverlay(c.live);
  if (!info || s.revealed || toolOnlyClue(info.clue) || !tileToolUp(c.live, info.clue) || (o?.kind !== 'wheel' && o?.kind !== 'dice')) return [];
  // (closeTool on the scores only puts them away, showing the tool again.)
  const off = (run: () => void) => (c.live.overlay?.kind === 'scoreboard' ? () => (c.act.closeTool(), run()) : run);
  const dice = o.kind === 'dice';
  const base = { id: 'toolgate', kind: 'first' as const, box: 'toolslot' };
  if (o.kind === 'wheel' ? !o.spin : !o.roll)
    return [
      {
        ...base,
        text: dice ? 'Roll first (D): the question comes after.' : 'Spin first (W): the question comes after.',
        quick: [
          dice
            ? { label: VERBS.roll.label, key: 'D', enter: true, then: 'close' as const, run: off(c.act.roll) }
            : { label: VERBS.spin.label, key: 'W', enter: true, then: 'close' as const, run: off(c.act.spin) },
        ],
      },
    ];
  if (c.now < overlayDoneAt(o)) return [{ ...base, text: `Still ${dice ? 'rolling' : 'spinning'}: wait for it to land.`, quick: [] }];
  const left = scoreCards(o, c.now).some((card) => !cardDone(o, c.session, card.key));
  return [
    {
      ...base,
      text: `Close the ${dice ? 'dice' : 'wheel'} first (Esc): the question’s next.`,
      quick: [
        {
          label: FLOW.showQuestion.label,
          enter: true,
          then: 'close',
          run: off(c.act.closeTool),
          ...(left ? { why: `Give or skip its score effect first, in the ${dice ? 'dice' : 'wheel'}’s box` } : {}),
        },
      ],
    },
  ];
}

/**
 * A step the check can ask before (the others never do: an intro, a slide, the next round, a Daily Double's question,
 * the Final's reveals starting).
 */
export const mayAsk = (st: Step): boolean =>
  ['reveal', 'popreveal', 'done', 'tool', 'finalshow', 'finalreveal', 'spot', 'finish', 'results', 'turn'].includes(st.id);

/**
 * ▦ Done ▶ board as a skip (the clue's row, while the blue button is 👁 Reveal answer), or the tiebreaker's ↩ Back to
 * results there: it asks as the blue one would.
 */
export const doneStep = (c: GoCtx): Step | null =>
  c.session.phase === 'tiebreaker' ? n(FLOW.backToResults, 'results', c.act.tbBack, { flow: 'done' }) : clueStep(c, true);

/**
 * The words of the steps the blue button takes while a clue's flow row has its places (the tiebreaker's too): Next
 * slide ▶ (with more than one question slide), 👁 Reveal answer, then ▦ Done ▶ board (↩ Back to results). The panel
 * gives the button the room of the widest, so the row beside it never shifts as it goes from one to the next. (A tile's
 * own tool's Show question ▶ and a tool's Next ▶ are narrower than 👁 Reveal answer.)
 */
export const flowSteps = (tiebreaker: boolean, paged: boolean): string[] => [
  ...(paged ? [FLOW.nextSlide(1, 2).label] : []),
  FLOW.reveal.label,
  (tiebreaker ? FLOW.backToResults : FLOW.done).label,
];

// ---------- What's left ----------

const sym = (c: GoCtx) => c.game.settings.currencySymbol;
const name = (c: GoCtx, id: Id) => playerName(c.session, id);
const named = (c: GoCtx, ids: Id[]) => nameList(ids.map((id) => name(c, id)));

/** How each player was judged on a clue (its score log, any play of it): 1 right, -1 wrong. The ✍ rows read it too. */
export function judgedOn(session: Pick<Session, 'scoreLog'>, clueId: string): Record<Id, 1 | -1> {
  const out: Record<Id, 1 | -1> = {};
  for (const e of session.scoreLog) if (!e.undone && e.clueId === clueId) out[e.playerId] = (e.right ?? e.delta > 0) ? 1 : -1;
  return out;
}

/** The selector of a ✍ clue's answer row's ✔ (where the keys go to judge it). */
export const answerRow = (id: Id): string => `.play .panel [data-answer-row="${id}"] button.good`;

/**
 * A fix's job, as the green and red buttons say theirs (flow.ts awardJob): a verdict for one player at the clue's value
 * (or the Double's wager), ✔ Right / ✘ Wrong; else ＋ Give / − Take, on top.
 */
const jobOf = (c: GoCtx, id: Id): boolean =>
  awardJob(c.session, c.game, [id], c.amount != null && Number.isFinite(c.amount) ? Math.abs(c.amount) : null) === 'verdict';
/** The + of a quick pair: "✔ Right Ann $200", or "＋ Give Ann $300" on top. */
const plus = (who: string, pts: string, verdict: boolean) => `${verdict ? '✔ Right' : '＋ Give'} ${who} ${pts}`;
/** Its words for a screen reader. */
const plusAria = (who: string, pts: string, verdict: boolean) => (verdict ? `${who} is right, ${pts}` : `Give ${who} ${pts}`);
/**
 * The − of a quick pair while a question is up: "✘ Wrong Ann −$200" (a hidden wager: "✘ Wrong Ann (wager hidden)") or
 * "− Take Ann $300", or under Misses cost nothing (GoCtx.missFree) what pressing it does, "✘ Wrong Ann $0" (wrong, and it
 * takes nothing).
 */
const minus = (c: GoCtx, who: string, pts: string, verdict = false) =>
  c.missFree ? `✘ Wrong ${who} ${formatPoints(0, sym(c))}` : verdict ? `✘ Wrong ${who} ${pts.startsWith('(') ? pts : `−${pts}`}` : `− Take ${who} ${pts}`;
/** Its word alone, on a line already naming who. */
const minusWord = (c: GoCtx) => (c.missFree ? '✘ Wrong' : '− Take');
/** Its words for a screen reader. */
const minusAria = (c: GoCtx, who: string, pts: string, verdict = false) =>
  c.missFree ? `Mark ${who} wrong (it costs nothing)` : verdict ? `${who} is wrong, minus ${pts}` : `Take ${pts} from ${who}`;

/** The points `a` as a line's + and − say them, and read aloud: the tile's value not while it's hidden (GoCtx.worthHidden). */
const ptsSaid = (c: GoCtx, a: number): { up: string; down: string; aria: string } => {
  if (c.worthHidden) return { up: '+?', down: '?', aria: 'the tile’s value' };
  const pts = formatPoints(a, sym(c));
  return { up: pts, down: pts, aria: pts };
};
/** The points ✔ / ✘ would give now: the Amount box's, else the tile's value. */
const amountNow = (c: GoCtx, value: number): number => (c.amount != null && Number.isFinite(c.amount) ? Math.abs(c.amount) : value);

/** Points not given before the tile closes: a Daily Double's player, the players picked (3.4 A). */
function scoreItems(c: GoCtx): LeftItem[] {
  const s = c.session;
  const info = currentClueInfo(s, c.game);
  if (!info || toolOnlyClue(info.clue)) return [];
  const out: LeftItem[] = [];
  const dd = s.dd?.stage === 'question' ? s.dd : null;
  const ddId = dd?.playerId;
  if (dd && ddId && !c.marks[ddId]) {
    const who = name(c, ddId);
    const w = dd.wager ?? 0;
    const pts = c.ddHidden ? '(wager hidden)' : formatPoints(w, sym(c));
    const said = c.ddHidden ? 'the wager' : formatPoints(w, sym(c));
    out.push({
      id: 'dd',
      kind: 'loss',
      text: `${who} hasn’t been judged on this Daily Double.`,
      lost: 'no points',
      quick: [
        {
          label: `${plus(who, pts, true)} ▶ board`,
          enter: true,
          then: 'go',
          tone: 'good',
          run: () => c.act.award(1, [ddId], w, false, true),
          aria: `${plusAria(who, said, true)}, then back to the board`,
        },
        {
          label: `${minus(c, who, pts, true)} ▶ board`,
          key: '⇧⏎',
          then: 'go',
          tone: 'bad',
          run: () => c.act.award(-1, [ddId], w, false, true),
          aria: `${minusAria(c, who, said, true)}, then back to the board`,
        },
      ],
    });
  }
  // (One handed a 💠 Prize on this visit got what the tile had for them.)
  const picked = c.selected.filter((id) => id !== ddId && !c.marks[id] && !prizeGivenTo(s, info.clue.id, id) && s.players.some((p) => p.id === id));
  if (!picked.length) return out;
  const a = amountNow(c, info.value);
  // (A tile with no answer step: a pick there is often just whose go it is, so it's asked about only with points to give.)
  const stepless = playsNoAnswer(info.clue);
  if (stepless && a === 0) return out;
  const { up, down, aria } = ptsSaid(c, a);
  if (picked.length === 1) {
    const id = picked[0];
    const who = name(c, id);
    const v = jobOf(c, id);
    out.push({
      id: 'picked',
      kind: 'loss',
      text: stepless ? `${who} is picked and has no points for this tile yet.` : `${who} is answering and has no points for this clue yet.`,
      lost: 'no points',
      quick: [
        {
          label: `${plus(who, up, v)} ▶ board`,
          enter: true,
          then: 'go',
          tone: 'good',
          run: () => c.act.award(1, [id], a, false, v),
          aria: `${plusAria(who, aria, v)}, then back to the board`,
        },
        {
          label: `${minus(c, who, down, v)} ▶ board`,
          key: '⇧⏎',
          then: 'go',
          tone: 'bad',
          run: () => c.act.award(-1, [id], a, false, v),
          aria: `${minusAria(c, who, aria, v)}, then back to the board`,
        },
      ],
    });
  } else
    // (Several: one line each, no ⏎. Usually only one of them was right, so there's no ＋ Give for the group.)
    out.push({
      id: 'picked',
      kind: 'loss',
      text: `${named(c, picked)} are picked, with no points yet.`,
      lost: 'no points',
      enterSay: 'Several are picked: ＋ or − on each line (1–9 changes who)',
      quick: picked.flatMap((id): Quick[] => {
        const who = name(c, id);
        return [
          { line: who, label: `＋ Give ${up}`, then: 'keep', tone: 'good', run: () => c.act.award(1, [id], a, true), aria: `Give ${who} ${aria}` },
          { line: who, label: minusWord(c), then: 'keep', tone: 'bad', run: () => c.act.award(-1, [id], a, true), aria: minusAria(c, who, aria) },
        ];
      }),
    });
  return out;
}

/** A ✍ clue's answers in and not judged, at ▦ Done ▶ board (3.4 C): names and counts, never the words. */
function judgeItems(c: GoCtx): LeftItem[] {
  const info = currentClueInfo(c.session, c.game);
  if (!c.everyone || !c.answers || !info) return [];
  const judged = judgedOn(c.session, info.clue.id);
  const inIds = c.session.players.filter((p) => c.answers?.seats[p.id]).map((p) => p.id);
  const left = inIds.filter((id) => !judged[id]);
  if (!left.length) return [];
  const some = inIds.length > left.length;
  const who = named(c, left);
  const all = c.judgeAll;
  const covers = !!all && left.every((id) => all.right.includes(id) || all.wrong.includes(id));
  const quick: Quick[] = [];
  if (all)
    quick.push({
      label: covers ? '✔ Judge all ▶ board' : '✔ Judge all',
      enter: true,
      then: covers ? 'go' : 'keep',
      tone: 'good',
      run: c.act.judgeAll,
      aria: covers ? 'Judge all by the right choice, then back to the board' : 'Judge all by the right choice',
    });
  if (!covers)
    quick.push({
      label: '✍ Judge them',
      enter: !all,
      then: 'close',
      run: () => c.act.toRow(left[0]),
      aria: 'Judge them: the keys go to the first answer to judge',
    });
  // (Only once one is judged: it marks answers the host may not have read, so no key.)
  if (!all && some)
    quick.push({
      label: `✘ The rest are wrong (${who}) ▶ board`,
      then: 'go',
      tone: 'bad',
      run: () => c.act.wrongRest(left),
      aria: `Mark ${who} wrong, then back to the board`,
    });
  return [
    {
      id: 'judge',
      kind: 'loss',
      text: some ? `Not judged yet: ${who}.` : `Nobody’s answer is judged yet (${inIds.length} ${inIds.length === 1 ? 'is' : 'are'} in).`,
      lost: some ? `${who} ${left.length === 1 ? 'gets' : 'get'} no points` : 'nobody gets points',
      quick,
      ...(all ? { box: 'judgeall' } : {}),
      focus: answerRow(left[0]),
    },
  ];
}

/**
 * A ✍ clue's answers still coming in, at 👁 Reveal answer (3.4 C); a ✍ question pop-up's and the ✍ tiebreaker's too
 * (their asked players: a pop-up's Who answers, the tied). A pop-up's says which it is, as the host panel says it (one
 * window: a secret space's quiet words, "? (secret)").
 */
function answersItems(c: GoCtx): LeftItem[] {
  const r = c.round;
  if (r) {
    if (!r.open) return [];
    const a = askedUp(c.session);
    const head = a && r.tag === askTag(a) ? `❓ ${c.dual ? a.from : (a.quiet ?? a.from)}: ` : '';
    return comingItems(c, (id) => !!r.seats[id], r.ids, FLOW.reveal.label).map((i) => ({ ...i, text: `${head}${i.text}` }));
  }
  const ans = c.answers;
  if (!c.everyone || !ans || ans.locked || c.session.revealed) return [];
  return comingItems(
    c,
    (id) => !!ans.seats[id],
    c.session.players.map((p) => p.id),
    FLOW.reveal.label,
  );
}

/**
 * A ✍ question pop-up's answers still coming in, at its 👁 Reveal answer: only its own round's. A pop-up asked out loud
 * over a ✍ clue or the ✍ tiebreaker asks nothing (revealing its answer locks nothing of theirs).
 */
function popAnswersItems(c: GoCtx): LeftItem[] {
  const a = askedUp(c.session);
  return a && c.round?.tag === askTag(a) ? answersItems(c) : [];
}

/**
 * The Final's typed answers still coming in, at 👁 Reveal answer (3.4 I): those playing it with a phone here. Only while
 * their time runs (or no clock was started: its ⏱️ starts one). Once the clock has run out or is paused, N goes on and
 * the answers lock, as the clock's own line does: asked again, its ⏱️ would only start the clock over, so with a phone
 * that never sends, the blue button, N and Enter would never get to the answer.
 */
function finalAnswersItems(c: GoCtx): LeftItem[] {
  const f = c.session.final;
  const ans = f?.answers;
  const t = c.final.clock;
  if (!f || !ans || f.answersLocked || c.session.finalStep !== 'question') return [];
  if (t === 'out' || (t && (!t.running || t.left <= 0))) return [];
  const items = comingItems(c, (id) => !!ans[id], f.players, FLOW.reveal.label);
  // (The countdown running: ⏸️ Pause the countdown (T), as in the countdown's own check. Its ⏱️ 10 more seconds is ⇧T then.)
  return t && c.clockUp ? items.map((i) => ({ ...i, quick: [...i.quick, pauseQuick(c)] })) : items;
}

/** ⏸️ Pause the countdown (T) in the Final's checks at 👁 Reveal answer: paused, the next 👁 Reveal answer goes on at once. */
const pauseQuick = (c: GoCtx): Quick => ({
  label: '⏸️ Pause the countdown',
  key: 'T',
  then: 'close',
  run: () => c.act.clock(false),
  after: `Countdown paused: ${FLOW.reveal.label}${keyNote('N')} shows it now`,
});

/**
 * The Final's think clock still running, at 👁 Reveal answer: the answer would cut it short. ⏱️ Let it run (⏎) closes the
 * check, the countdown going on; ⏸️ Pause the countdown (T, as outside) closes it with the countdown paused, so the next 👁 Reveal
 * answer goes on at once; 👁 Reveal anyway (R) shows it. Stopped or run out: it goes on at once.
 */
function finalClockItems(c: GoCtx): LeftItem[] {
  const t = c.final.clock;
  if (c.session.finalStep !== 'question' || !t || t === 'out' || !t.running || t.left <= 0) return [];
  return [
    {
      id: 'clock',
      kind: 'first',
      text: `The countdown is still running (${leftText(t.left)} left).`,
      anyway: FLOW.reveal.anyway,
      quick: [
        { label: '⏱️ Let it run', enter: true, then: 'close', run: () => {}, after: `The countdown runs… then ${FLOW.reveal.label}${keyNote('N')}` },
        pauseQuick(c),
      ],
    },
  ];
}

/**
 * The answers typed on phones, counted one way wherever the host reads them (the ✍ box's head, the check at 👁 Reveal
 * answer): of `ids`, in the players' order, those with a phone here or whose answer is in can answer from one; the rest
 * answer out loud. “1 of 2 phones answered · Cat answers out loud” (teams: “1 of 2 teams answered”); names and counts
 * only, never the words. `missing`: those who can and haven't yet.
 */
export function phoneAnswers(
  players: readonly { id: Id; name: string }[],
  ids: readonly Id[],
  phones: readonly Id[],
  sent: (id: Id) => boolean,
  teams = false,
): { count: string; loud: string; missing: string[] } {
  const listed = players.filter((p) => ids.includes(p.id));
  const can = listed.filter((p) => phones.includes(p.id) || sent(p.id));
  const out = listed.filter((p) => !can.includes(p));
  const noun = teams ? (can.length === 1 ? 'team' : 'teams') : can.length === 1 ? 'phone' : 'phones';
  return {
    count: can.length ? `${can.filter((p) => sent(p.id)).length} of ${can.length} ${noun} answered` : teams ? 'No team has a phone here' : 'No phones here',
    // (Past three, a count: the line stays one line however few phones there are.)
    loud: !out.length
      ? ''
      : out.length > 1 && !can.length
        ? 'everyone answers out loud'
        : out.length > 3
          ? `${out.length} ${teams ? 'teams' : 'players'} answer out loud`
          : `${nameList(out.map((p) => p.name))} ${out.length === 1 ? 'answers' : 'answer'} out loud`,
    missing: can.filter((p) => !sent(p.id)).map((p) => p.name),
  };
}

/**
 * The ✍ answers box's rows: of `ids`, those still in the game, in the players' order; or `asGiven`, in the order given
 * (a 🤝 partner clue's guessers: the side's lead first, as the parts line names them).
 */
export function answerRows<P extends { id: Id }>(players: readonly P[], ids: readonly Id[], asGiven = false): P[] {
  return asGiven ? ids.flatMap((id) => players.find((p) => p.id === id) ?? []) : players.filter((p) => ids.includes(p.id));
}

/**
 * The ✍ box's count, “1 of 2 phones answered · Cat answers out loud”: of `ids` (its rows, in answerRows' order, so the
 * names said out loud follow the rows, a 🤝 partner clue's in their side's order), those stillAnswering, as phoneAnswers
 * counts them.
 */
export function answersTally(
  players: readonly { id: Id; name: string }[],
  ids: readonly Id[],
  o: { asGiven?: boolean; sent: (id: Id) => boolean; closed: readonly Id[]; open: boolean; phones: readonly Id[]; teams?: boolean },
): string {
  const a = phoneAnswers(answerRows(players, ids, o.asGiven), stillAnswering(ids, o.sent, o.closed, o.open, o.phones), o.phones, o.sent, o.teams);
  return a.count + (a.loud ? ` · ${a.loud}` : '');
}

/**
 * Who the ✍ box's count still counts (phoneAnswers' `ids`): while the box is `open`, a seat whose phone box has closed
 * already (`closed`: a 🤝 racer judged) with no answer in is left out, so the count stops waiting for them. Closed, or
 * with no phone and no answer left among the rest, all of them (never "No phones here" with phones connected).
 */
export function stillAnswering(ids: readonly Id[], sent: (id: Id) => boolean, closed: readonly Id[], open: boolean, phones: readonly Id[]): Id[] {
  if (!open) return [...ids];
  const left = ids.filter((id) => sent(id) || !closed.includes(id));
  return left.some((id) => sent(id) || phones.includes(id)) ? left : [...ids];
}

/**
 * The ✍ answers box (AnswersHost): whether its words may show, and what its heading adds once answers close. A
 * host-panel secrecy rule: in one window (`dual` false) the panel is on stream, so the words wait.
 * - `wordsUp` given (a 🤝 partner clue's guesses, whose ask closes at the verdict, before the answer is up): the words
 *   show while it holds (the answer on screen), and hide again when it doesn't.
 * - Left out: once answers have closed (a tile, a pop-up, the tiebreaker), never for the Final (`hideUntilShown`: each
 *   shows as it's revealed).
 * - `locked`: " · locked (the answer is showing)" or "… was on screen)", while closed; never with `neverLocks` (a
 *   partner guess never locks: hiding the answer again reopens an unjudged guesser's box).
 */
export function answersBoxWords(o: {
  dual: boolean;
  open: boolean;
  hideUntilShown?: boolean;
  wordsUp?: boolean;
  /** The answer is on screen now. */
  showing: boolean;
  neverLocks?: boolean;
}): { words: boolean; locked: string } {
  const words = o.dual || (o.wordsUp !== undefined ? o.wordsUp : !o.open && !o.hideUntilShown);
  const locked = o.open || o.neverLocks ? '' : o.showing ? ' · locked (the answer is showing)' : ' · locked (the answer was on screen)';
  return { words, locked };
}

/**
 * Answers still coming from phones, of `ids` (those with a phone here, or whose answer is in): ⏱️ 10 more seconds (or a
 * countdown). Names and counts only, never the words, counted as the ✍ box counts them (phoneAnswers).
 */
function comingItems(c: GoCtx, sent: (id: Id) => boolean, ids: Id[], step: string): LeftItem[] {
  const a = phoneAnswers(c.session.players, ids, c.phones, sent, c.final.teams);
  if (!a.missing.length) return [];
  const verb = c.clockUp ? '⏱️ 10 more seconds' : '⏱️ Start the countdown';
  return [
    {
      id: 'answers',
      kind: 'first',
      quiet: 'answers',
      text: `${a.count} (${nameList(a.missing)} ${a.missing.length === 1 ? 'hasn’t' : 'haven’t'} yet)${a.loud ? ` · ${a.loud}` : ''}.`,
      lost: 'the answers lock',
      quick: [
        {
          label: verb,
          key: c.clockUp ? '⇧T' : 'T',
          enter: true,
          then: 'close',
          run: () => c.act.clock(c.clockUp),
          after: `${c.clockUp ? '10 more seconds' : 'The countdown is on'}… then ${step}${keyNote('N')}`,
        },
      ],
    },
  ];
}

/** The last answer in with the check open: said as the ✍ box counts them (phoneAnswers), “All phones answered” (teams: “All teams answered”), never “all answers” while some answer out loud. */
const allAnswered = (c: GoCtx): string => (c.final.teams ? 'All teams answered' : 'All phones answered');

/** Every answer expected from `ids` (those with a phone here, or whose answer is in) is in, and there is one at least. */
function allIn(c: GoCtx, sent: (id: Id) => boolean, ids: Id[]): boolean {
  const can = ids.filter((id) => c.phones.includes(id) || sent(id));
  return can.length > 0 && can.every(sent);
}

/** Phone buzzers at 👁 Reveal answer: never opened, or a tie left to the host (3.4 B). */
function buzzItems(c: GoCtx): LeftItem[] {
  if (!c.buzzing) return [];
  const then = `then ${FLOW.reveal.label}${keyNote('N')}`;
  if (c.tie.length >= 2)
    return [
      {
        id: 'tie',
        kind: 'first',
        box: 'rolltie',
        text: `${named(c, c.tie)} buzzed at the same moment.`,
        quick: [
          {
            label: VERBS.rollForIt.label,
            key: 'O',
            enter: true,
            then: 'close',
            run: c.act.rollTie,
            after: `Rolling for it… ${then}`,
            aria: 'Roll-off: the tied players roll for who answers',
          },
          ...c.tie.map((id): Quick => {
            const at = c.session.players.findIndex((p) => p.id === id) + 1;
            return { label: `${name(c, id)} answers`, ...(at && at <= 9 ? { key: String(at) } : {}), then: 'close', run: () => c.act.pick(id) };
          }),
        ],
      },
    ];
  // (Everyone passed: nobody would buzz in, opened or not.)
  if (buzzNeverOpened(c.buzz) && !c.selected.length && !Object.keys(c.marks).length && !everyonePassed(c))
    return [
      {
        id: 'buzzers',
        kind: 'first',
        quiet: 'buzzers',
        box: 'buzzers',
        text: 'The buzzers were never opened: nobody could buzz in.',
        quick: [{ label: '🔔 Open the buzzers', key: 'U', enter: true, then: 'close', run: c.act.openBuzzers, after: `Buzzers open… ${then}` }],
      },
    ];
  return [];
}

/**
 * A tile's 🤫 cards not sent, at 👁 Reveal answer (3.4 D), or the Final's at Show question ▶ (3.4 I): the card's name and
 * who it's for, never its words.
 */
function cardItems(c: GoCtx, final = false): LeftItem[] {
  const then = final ? FLOW.showQuestion.label : FLOW.reveal.label;
  return c.cards.map((k) => ({
    id: `card:${k.id}`,
    kind: 'first',
    box: `card:${k.id}`,
    text: `${final ? `The ${wagerTile(c.session, c.game) ? 'tile' : 'Final'}’s ${k.name.charAt(0).toLowerCase()}${k.name.slice(1)}` : k.name} hasn’t gone to ${named(c, k.to)} yet.`,
    quick: [
      {
        label: '📤 Send it',
        enter: true,
        then: 'close',
        run: () => c.act.sendCard(k.id),
        after: `Sent… then ${then}${keyNote('N')}`,
        ...(k.full ? { why: k.full } : {}),
        aria: `Send ${k.name} to ${named(c, k.to)}`,
      },
    ],
  }));
}

/** A player's number key, as a key cap (1–9 only). */
function numKey(c: GoCtx, id: Id): { key?: string } {
  const at = c.session.players.findIndex((p) => p.id === id) + 1;
  return at && at <= 9 ? { key: String(at) } : {};
}

/** "Cat’s phone", "Cat & Dan’s phones". */
const phonesOf = (c: GoCtx, ids: Id[]) => `${named(c, ids)}’s phone${ids.length === 1 ? '' : 's'}`;

/** The open partner clue (its state, and Play's for it), if any. */
function partnerOf(c: GoCtx) {
  const s = c.session.partner;
  const info = currentClueInfo(c.session, c.game);
  return s && c.partner && info && s.clue === info.clue.id ? { s, p: c.partner } : null;
}

/** What follows a send or the clock, said in the status line (with their keys, but on a touch screen). */
const PLAYING = (): string => `✔ Got it${keyNote('Enter')} or ✘ Missed${keyNote('Shift+Enter')} once they’ve played`;

/** Sides with nobody on the other one: these players, each put onto it by name or number (never moved on, as a chip would). */
function sideQuicks(c: GoCtx, players: Player[], next: string): Quick[] {
  return players.map((pl): Quick => ({
    label: `${pl.name} → the other side`,
    ...numKey(c, pl.id),
    then: 'close',
    run: () => c.act.partnerSide(pl.id),
    after: `${pl.name} is on the other side · ${next}`,
    aria: `${pl.name} goes on the other side`,
  }));
}

/**
 * PARTNER UP!, at Show question ▶ (3.4 H): who picked it, the partner (or who describes), and with nobody to partner
 * with, Solo or ↩ Put back. Each must be done first: no "anyway". Names and parts only.
 */
function pickItems(c: GoCtx): LeftItem[] {
  const x = partnerOf(c);
  if (!x || x.s.stage !== 'pick') return [];
  const { s, p } = x;
  const step = partnerPickStep(c.session, s, p.people.length);
  if (step === 'picker') {
    const who = p.teams ? 'Which team' : 'Who';
    return [
      {
        id: 'picker',
        kind: 'first',
        must: true,
        text: `${who} picked it?`,
        enterSay: `${who} picked it? Press their number, or click their name`,
        quick: c.session.players.map((pl): Quick => ({
          label: pl.name,
          ...numKey(c, pl.id),
          then: 'keep',
          run: () => c.act.partnerPicker(pl.id),
          aria: `${pl.name} picked it`,
        })),
      },
    ];
  }
  const picker = name(c, s.pickerId ?? '');
  const next = `${FLOW.showQuestion.label}${keyNote('N')} next`;
  // The picker against everyone has no wheel: with all the others left out, one comes back by name.
  if (step === 'spin' && s.sides === 'everyone')
    return [
      {
        id: 'partner',
        kind: 'first',
        must: true,
        text: 'Nobody is on the other side.',
        enterSay: `Nobody is on the other side: press a player’s number, or click their name`,
        quick: sideQuicks(c, partnerCandidates(c.session, s), next),
      },
    ];
  if (step === 'spin')
    return [
      {
        id: 'partner',
        kind: 'first',
        must: true,
        box: 'partnerspin',
        text: `${picker} needs a partner.`,
        quick: [
          {
            label: VERBS.partnerSpin.label,
            key: 'W',
            enter: true,
            then: 'close',
            run: c.act.partnerSpin,
            after: `Spinning… then ${FLOW.next.label} shows the pair`,
            aria: 'Spin for a partner: the wheel spins over the other players',
          },
          ...partnerCandidates(c.session, s).map((pl): Quick => {
            const solo = pl.id === s.pickerId;
            return {
              label: solo ? `${pl.name} (Solo)` : pl.name,
              ...numKey(c, pl.id),
              then: 'close',
              run: () => c.act.partnerChoose(pl.id),
              after: solo ? `${pl.name} plays it alone · ${next}` : `${pl.name} partners ${picker} · ${next}`,
              aria: solo ? `${pl.name} plays it alone` : `${pl.name} is ${picker}’s partner`,
            };
          }),
        ],
      },
    ];
  if (step === 'describer')
    return [
      {
        id: 'describer',
        kind: 'first',
        must: true,
        box: 'describerspin',
        text: `Who ${p.giverVerb} for ${picker}?`,
        quick: [
          {
            label: VERBS.describerSpin.label,
            key: 'W',
            enter: true,
            then: 'close',
            run: c.act.memberSpin,
            after: `Spinning… then ${FLOW.next.label} shows who ${p.giverVerb}`,
            aria: `Spin for who ${p.giverVerb}: the wheel spins over the people on ${picker}`,
          },
          ...p.people.map((m): Quick => ({
            label: m.name,
            then: 'close',
            run: () => c.act.describer(m.id),
            after: `${m.name} ${p.giverVerb} for ${picker} · ${next}`,
            aria: `${m.name} ${p.giverVerb} for ${picker}`,
          })),
        ],
      },
    ];
  // Sides: never Solo. Everyone is on the picker's side (or there's nobody else): a player for the other side, or Put back.
  if (step === 'nobody' && sidesOn(s)) {
    const others = c.session.players.filter((pl) => pl.id !== s.pickerId);
    return [
      {
        id: 'nobody',
        kind: 'first',
        must: true,
        text: 'Nobody is on the other side.',
        enterSay: others.length
          ? `Nobody is on the other side: press a player’s number, or click their name`
          : `Nobody else is playing: ${VERBS.putBack.label} · ⇧Esc`,
        quick: [
          ...sideQuicks(c, others, next),
          { label: VERBS.putBack.label, key: '⇧Esc', then: 'close', run: c.act.putBack, aria: 'Put back: the tile goes back on the board, unused' },
        ],
      },
    ];
  }
  if (step === 'nobody')
    return [
      {
        id: 'nobody',
        kind: 'first',
        must: true,
        text: `Nobody else can be ${picker}’s partner.`,
        quick: [
          { label: partnerChoiceLabel(picker, true), enter: true, then: 'close', run: c.act.partnerSolo, after: `${picker} plays it alone · ${next}` },
          { label: VERBS.putBack.label, key: '⇧Esc', then: 'close', run: c.act.putBack, aria: 'Put back: the tile goes back on the board, unused' },
        ],
      },
    ];
  return [];
}

/**
 * A partner clue's question up, at 👁 Reveal answer (3.4 H): the cards not handed out or the clock not started, the
 * pair still playing, or a steal open. They haven't had their go: R or a click reveals anyway, never N. Card names and
 * who they're for, never their words.
 */
function partnerPlayItems(c: GoCtx): LeftItem[] {
  const x = partnerOf(c);
  if (!x || x.s.stage === 'pick' || c.session.revealed) return [];
  const { s, p } = x;
  const pair = named(c, p.pair);
  if (p.judged) {
    if (!p.stealers.length) return [];
    const info = currentClueInfo(c.session, c.game);
    const a = c.amount != null && Number.isFinite(c.amount) ? Math.abs(c.amount) : (info?.value ?? 0);
    const on = c.selected.find((id) => p.stealers.includes(id));
    // (One picked to steal it, with their number: right or wrong next.)
    if (on) {
      const who = name(c, on);
      const { up, down, aria } = ptsSaid(c, a);
      // (A steal open: right or wrong at the clue's value, as the green and red buttons say; another amount on top.)
      const v = a === (info?.value ?? 0);
      return [
        {
          id: 'steal',
          kind: 'first',
          text: `${who} is stealing it: right or wrong?`,
          lost: 'nobody steals it',
          quick: [
            {
              label: `${plus(who, up, v)} ▶ reveal`,
              enter: true,
              then: 'go',
              tone: 'good',
              run: () => c.act.award(1, [on], a, false, v),
              aria: `${plusAria(who, aria, v)}, then the answer`,
            },
            {
              label: minus(c, who, down, v),
              key: '⇧⏎',
              then: 'keep',
              tone: 'bad',
              run: () => c.act.award(-1, [on], a, false, v),
              aria: minusAria(c, who, aria, v),
            },
          ],
        },
      ];
    }
    return [
      {
        id: 'steal',
        kind: 'first',
        text: `A steal is open: ${named(c, p.stealers)} can still steal it.`,
        lost: 'nobody steals it',
        quick: p.stealers.map((id): Quick => ({
          label: `${name(c, id)} steals it`,
          ...numKey(c, id),
          then: 'close',
          run: () => c.act.pick(id),
          after: `${name(c, id)} steals it: Enter if right, Shift+Enter if wrong`,
        })),
      },
    ];
  }
  // (T too, as outside: it starts the clock and makes the clue live. Never on 📤 Send and start: T there isn't a send.)
  // (The guessers buzz in: the step says when the buzzers open, "…the countdown starts and the buzzers open for Bob,
  // Cat & Dan", on the host's key "…the countdown starts; U opens the buzzers".)
  const buzzersOpen = !p.buzzers ? '' : p.buzzers.host ? '; U opens the buzzers' : ` and the buzzers open for ${p.buzzers.who}`;
  const buzzersAfter = !p.buzzers ? '' : p.buzzers.host ? ' (U opens the buzzers)' : `, buzzers open for ${p.buzzers.who}`;
  const clockQ = (): Quick => ({
    label: VERBS.startClock(p.secs).label,
    key: 'T',
    enter: true,
    then: 'close',
    run: c.act.partnerClock,
    after: `Countdown running${buzzersAfter}: ${PLAYING()}`,
    ...(p.buzzers ? { aria: `Start the countdown${buzzersOpen}` } : {}),
  });
  // (A ✓ once it was copied, for who gets it now.)
  const copyQ = p.copy.flatMap((k): Quick[] =>
    k.what
      ? [
          {
            label: `📋 Copy ${k.name}’s ${k.what}${k.copied ? ' ✓' : ''}`,
            then: 'keep',
            run: () => c.act.copyCard(k.id),
            aria: `Copy ${k.name}’s ${k.what}, to paste to ${named(c, k.to)}${k.copied ? ' (copied)' : ''}`,
          },
        ]
      : [],
  );
  const hand = { id: 'handout', kind: 'first', box: 'handout', lost: 'they haven’t played' } as const;
  if (s.stage === 'distribute') {
    const running = typeof p.clock === 'object' && !!p.clock?.running;
    if (p.send.length) {
      const to = [...new Set(p.send.flatMap((k) => k.to))];
      const many = p.send.length > 1;
      const cards = nameList(p.send.map((k) => k.name));
      const copied = p.copy.length
        ? ` ${nameList(p.copy.map((k) => k.name))} ${p.copy.length > 1 ? 'are' : 'is'} to copy by hand for ${named(c, [...new Set(p.copy.flatMap((k) => k.to))])} (no phone here).`
        : '';
      const verb = running ? VERBS.sendCards : VERBS.sendAndStart;
      return [
        {
          ...hand,
          // (The room full: Enter says why, as the greyed 📤 does.)
          ...(p.full ? { enterSay: p.full } : {}),
          text: `${cards} ${many ? 'haven’t' : 'hasn’t'} gone to ${phonesOf(c, to)}${running ? ' yet, though the countdown is running' : ', and the countdown hasn’t started: they haven’t played yet'}.${copied}`,
          quick: [
            {
              label: verb.label,
              enter: true,
              then: 'close',
              run: c.act.partnerClock,
              after: `${many ? 'Cards' : 'Card'} sent, countdown running${buzzersAfter}: ${PLAYING()}`,
              ...(p.full ? { why: p.full } : {}),
              aria: running ? `Send ${cards} to their phones (the countdown goes on)` : `Send ${cards} to their phones and start the countdown${buzzersOpen}`,
            },
            ...copyQ,
          ],
        },
      ];
    }
    if (p.copy.length) {
      const many = p.copy.length > 1;
      const to = [...new Set(p.copy.flatMap((k) => k.to))];
      const none = p.copy.some((k) => k.phoneless) ? ' (no phone here)' : '';
      return [
        {
          ...hand,
          text: `${nameList(p.copy.map((k) => k.name))} ${many ? 'are' : 'is'} for ${named(c, to)}${none}: copy ${many ? 'each to its player' : 'it to them'}, then start the countdown.`,
          quick: [clockQ(), ...copyQ],
        },
      ];
    }
    return [{ ...hand, text: 'The countdown hasn’t started: they haven’t played yet.', quick: [clockQ()] }];
  }
  // Live: the pair still playing. (Time's up: revealing doesn't ask, they can still be judged after. Every guesser
  // passed: ✘ Missed is next, whatever the countdown.)
  if (p.clock === 'out' && !p.passed) return [];
  if (!p.clock && !p.cards && !p.passed) return [{ ...hand, text: 'The countdown hasn’t started: they haven’t played yet.', quick: [clockQ()] }];
  const one = p.pair.length === 1;
  // (Each for themselves: a ✔ for each of the others, by their number: they alone get it.)
  const gotQ: Quick[] =
    p.rivals && !p.rivalWon
      ? (p.rivalIds ?? []).map((id) => ({
          label: `✔ ${name(c, id)} got it ▶ reveal`,
          ...numKey(c, id),
          // (Their number picks them, as outside: then Enter is them getting it.)
          ...(c.selected.length === 1 && c.selected[0] === id ? { enter: true } : {}),
          then: 'go' as const,
          tone: 'good' as const,
          run: () => c.act.partnerJudge(true, id),
          aria: `${name(c, id)} got it, then the answer`,
        }))
      : [
          {
            label: `✔ Got it (${p.got}) ▶ reveal`,
            enter: true,
            then: 'go',
            tone: 'good',
            run: () => c.act.partnerJudge(true),
            aria: `Got it: ${p.got}, then the answer`,
          },
        ];
  return [
    {
      id: 'playing',
      kind: 'first',
      ...(p.passed ? { box: 'partnermissed' } : {}),
      text: p.passed
        ? 'Everyone passed: not judged yet.'
        : p.clock && p.clock !== 'out'
          ? `${pair} ${one ? 'is' : 'are'} still playing (${leftText(p.clock.left)} left).`
          : p.rivals && !p.rivalWon
            ? `Not judged yet: who got it?`
            : `Not judged yet: did ${pair} get it?`,
      quick: [
        ...gotQ,
        p.stealOn
          ? {
              label: '✘ Missed: a steal opens',
              key: '⇧⏎',
              then: 'close',
              tone: 'bad',
              run: () => c.act.partnerJudge(false),
              after: 'A steal: the others can answer it',
              aria: `Missed: ${p.missed}, and the others can steal it`,
            }
          : {
              label: `✘ Missed (${p.missed}) ▶ reveal`,
              key: '⇧⏎',
              then: 'go',
              tone: 'bad',
              run: () => c.act.partnerJudge(false),
              aria: `Missed: ${p.missed}, then the answer`,
            },
      ],
    },
  ];
}

/** A partner clue not judged, at ▦ Done ▶ board (3.4 H): going on gives the pair no points. */
function partnerJudgeItems(c: GoCtx): LeftItem[] {
  const x = partnerOf(c);
  if (!x || x.s.stage === 'pick' || x.p.judged) return [];
  const { p } = x;
  // (Each for themselves: a ✔ for each of the others, by their number.)
  const gotQ: Quick[] =
    p.rivals && !p.rivalWon
      ? (p.rivalIds ?? []).map((id) => ({
          label: `✔ ${name(c, id)} got it ▶ board`,
          ...numKey(c, id),
          // (Their number picks them, as outside: then Enter is them getting it.)
          ...(c.selected.length === 1 && c.selected[0] === id ? { enter: true } : {}),
          then: 'go' as const,
          tone: 'good' as const,
          run: () => c.act.partnerJudge(true, id),
          aria: `${name(c, id)} got it, then back to the board`,
        }))
      : [
          {
            label: '✔ Got it ▶ board',
            enter: true,
            then: 'go',
            tone: 'good',
            run: () => c.act.partnerJudge(true),
            aria: `Got it: ${p.got}, then back to the board`,
          },
        ];
  return [
    {
      id: 'judged',
      kind: 'loss',
      text: p.rivals && !p.rivalWon ? `Not judged yet: who got it?` : `Not judged yet: did ${named(c, p.pair)} get it?`,
      lost: 'no points',
      quick: [
        ...gotQ,
        {
          label: '✘ Missed ▶ board',
          key: '⇧⏎',
          then: 'go',
          tone: 'bad',
          run: () => c.act.partnerJudge(false),
          aria: `Missed: ${p.missed}, then back to the board`,
        },
      ],
    },
  ];
}

/**
 * What's over the stage, at the blue button's step that puts it away (3.4 F, G, M): a tile's own wheel or dice not spun
 * or rolled, or landed on "Spin again"; a score effect not given; a question pop-up's player picked with no points.
 * Whether a tool from the tools row spun never asks: a host who opened one to look just wants it gone.
 */
function toolItems(c: GoCtx): LeftItem[] {
  // (A question pop-up with nothing over it.)
  const asked = c.live.overlay ? null : askedUp(c.session);
  if (asked) return popupItems(c, asked);
  const t = toolOf(c);
  if (!t || t.busy) return [];
  const { o } = t;
  if (o.kind === 'popup') return [];
  const out: LeftItem[] = [];
  const then = t.own
    ? t.question
      ? `then ${FLOW.showQuestion.label}${keyNote('N')}`
      : `then ${FLOW.done.label}${keyNote('N')}`
    : `then ${FLOW.next.label}${keyNote('N')}`;
  if (t.own && o.kind === 'wheel' && !wheelSpentUp(o, c.session, c.game)) {
    const spin = (label: string): Quick => ({ label, key: 'W', enter: true, then: 'close', run: c.act.spin, after: `Spinning… ${then}` });
    if (!o.spin)
      out.push({
        id: 'tool',
        kind: 'first',
        quiet: 'tool',
        box: 'toolslot',
        text: t.question ? 'The wheel hasn’t spun yet: its question comes after.' : 'The wheel hasn’t spun yet.',
        ...(t.question ? {} : { anyway: 'Close without spinning (the tile stays on the board)' }),
        quick: [spin(VERBS.spin.label)],
      });
    else if (o.result !== null && isRespin(o.segments[o.result]))
      out.push({
        id: 'again',
        kind: 'first',
        box: 'toolslot',
        text: `It landed on “${sliceLabel(o.segments[o.result], o.result)}”.`,
        quick: [spin(VERBS.spinAgain.label)],
      });
  }
  if (t.own && o.kind === 'dice' && !o.roll)
    out.push({
      id: 'tool',
      kind: 'first',
      quiet: 'tool',
      box: 'toolslot',
      text: t.question ? 'The dice haven’t been rolled yet: the question comes after.' : 'The dice haven’t been rolled yet.',
      ...(t.question ? {} : { anyway: 'Close without rolling (the tile stays on the board)' }),
      quick: [{ label: VERBS.roll.label, key: 'D', enter: true, then: 'close', run: c.act.roll, after: `Rolling… ${then}` }],
    });
  // A score effect that landed, neither given nor skipped (its box's Confirm and Skip): lost once it goes.
  const to = t.own ? (t.question ? '▶ question' : '▶ board') : 'and put it away';
  const without = t.own
    ? t.question
      ? `${FLOW.showQuestion.label.replace(/ ▶$/, '')} without it`
      : `${FLOW.done.label.replace(/ ▶ board$/, '')} without it`
    : `${FLOW.next.label} without it`;
  for (const card of scoreCards(o, c.now)) if (!cardDone(o, c.session, card.key)) out.push(scoreItem(c, card, to, without));
  return out;
}

/**
 * A slice's or a face's ↔ Move pressed in a board-game round, which puts the wheel or dice away (MERGES-3-SPEC §B.5): a
 * score card of the spin neither given nor skipped is asked about first, never dropped unseen. 'check': the check asks,
 * with the blue button's step over the tool (`st`, its "… without it"), and the move follows once the card is given,
 * skipped or passed; 'hint': no tool step to ask in (a board game's own roll or movement wheel), so the status line says
 * so, and a second press (`said`: the cards it said) goes on without it; 'go': nothing left.
 */
export function beforeToolGoes(c: GoCtx, st: Step | null, said: string): { do: 'go' } | { do: 'check' } | { do: 'hint'; left: string } {
  const left = scoreCardsLeft(c.live.overlay, c.session, c.now).join();
  if (!left) return { do: 'go' };
  if (st?.id === 'tool') return { do: 'check' };
  return left === said ? { do: 'go' } : { do: 'hint', left };
}

/** A score effect not given: give it to whom its box says (a steal, a swap or nobody chosen yet: choose in the box). */
function scoreItem(c: GoCtx, card: ScoreCard, to: string, without: string): LeftItem {
  const noun = card.kind === 'dice' ? 'roll' : 'wheel';
  const what = `“${scoreWords(card.action, sym(c))}”`;
  const d = scoreDraft(c.live, c.game, c.session, card);
  const { deltas, ready } = draftDeltas(c.live, c.game, c.session, card);
  const sel = `.play .panel [data-score-card="${card.key}"] button:not(:disabled)`;
  const base = { id: `score:${card.key}`, kind: 'loss' as const, hold: true, anyway: without, focus: sel };
  const box = `the ${card.kind === 'dice' ? 'dice' : 'wheel'}’s box`;
  if (needsSource(card.action) || !ready)
    return {
      ...base,
      text: d.targets.length
        ? `The ${noun}’s ${what} for ${named(c, d.targets)} isn’t given yet: choose who in ${box}.`
        : `The ${noun}’s ${what} isn’t given yet: choose who in ${box}.`,
      quick: [
        {
          label: 'Choose in the box',
          enter: true,
          then: 'close',
          run: () => c.act.focusOn(sel),
          aria: `Choose who in ${box}: the keys go to its score effect`,
        },
      ],
    };
  const gives = Object.entries(deltas)
    .map(([id, v]) => `${name(c, id)} ${v > 0 ? '+' : '−'}${formatPoints(Math.abs(v), sym(c))}`)
    .join(' · ');
  return {
    ...base,
    text: `The ${noun}’s ${what} for ${named(c, d.targets)} isn’t given yet.`,
    quick: [
      { label: `✔ Give ${gives} ${to}`, enter: true, then: 'go', tone: 'good', run: () => c.act.scoreCard(card.key), aria: `Give ${gives}, then ${t2(to)}` },
    ],
  };
}
/** "▶ question" → "the question", for screen readers. */
const t2 = (to: string) => (to === '▶ question' ? 'the question' : to === '▶ board' ? 'back to the board' : 'put it away');

/** A question pop-up's answer up, at Next ▶ (3.4 M): who's picked and has no points for it since it came up. */
function popupItems(c: GoCtx, o: AskedQuestion): LeftItem[] {
  if (!o.revealed) return [];
  const since = o.at;
  const has = (id: Id) => c.session.scoreLog.some((e) => !e.undone && e.playerId === id && e.ts >= since);
  const picked = c.selected.filter((id) => !has(id) && c.session.players.some((p) => p.id === id));
  const a = c.amount != null && Number.isFinite(c.amount) ? Math.abs(c.amount) : (o.value ?? 0);
  if (!picked.length || !a) return [];
  const { up, down, aria } = ptsSaid(c, a);
  if (picked.length === 1) {
    const id = picked[0];
    const who = name(c, id);
    // (At its worth: ✔ Right / ✘ Wrong, a verdict, as Enter's; another amount: ＋ Give / − Take.)
    const verdict = !!o.value && a === o.value;
    return [
      {
        id: 'popup',
        kind: 'loss',
        text: `${who} is picked and has no points for this question.`,
        lost: 'no points',
        quick: [
          {
            label: `${plus(who, up, verdict)} and close it`,
            enter: true,
            then: 'go',
            tone: 'good',
            run: () => c.act.award(1, [id], a, false, verdict),
            aria: `${plusAria(who, aria, verdict)}, then the question goes`,
          },
          {
            label: `${minus(c, who, down, verdict)} and close it`,
            key: '⇧⏎',
            then: 'go',
            tone: 'bad',
            run: () => c.act.award(-1, [id], a, false, verdict),
            aria: `${minusAria(c, who, aria, verdict)}, then the question goes`,
          },
        ],
      },
    ];
  }
  return [
    {
      id: 'popup',
      kind: 'loss',
      text: `${named(c, picked)} are picked, with no points for this question yet.`,
      lost: 'no points',
      enterSay: 'Several are picked: ＋ or − on each line (1–9 changes who)',
      quick: picked.flatMap((id): Quick[] => {
        const who = name(c, id);
        return [
          { line: who, label: `＋ Give ${up}`, then: 'keep', tone: 'good', run: () => c.act.award(1, [id], a, true), aria: `Give ${who} ${aria}` },
          { line: who, label: minusWord(c), then: 'keep', tone: 'bad', run: () => c.act.award(-1, [id], a, true), aria: minusAria(c, who, aria) },
        ];
      }),
    },
  ];
}

/**
 * A Daily Double's splash, at Show question ▶ (3.4 E): who picked it and their wager are typed, so no check opens: the
 * keys stay in the Wager box, the names (or the box) flash, and the status line says what's missing. Null: it can go.
 * In one window a wager sent from a phone is never said.
 */
export function ddWaits(c: GoCtx): { say: string; at: 'names' | 'wager' } | null {
  const dd = c.session.dd;
  if (dd?.stage !== 'splash') return null;
  const id = dd.playerId && c.session.players.some((p) => p.id === dd.playerId) ? dd.playerId : undefined;
  if (!id) return { say: 'Who picked it? Click their name (the keys stay in the Wager box)', at: 'names' };
  const who = name(c, id);
  const cap = formatPoints(ddCap(c.session, c.game, id), sym(c));
  const w = dd.draft;
  if (typeof w !== 'number')
    return {
      say: c.ddPhone
        ? `Waiting on ${who}’s phone: type their wager here if it doesn’t come`
        : `Type a wager (${who} can wager up to ${cap}), or True Daily Double`,
      at: 'wager',
    };
  if (w < 0) return { say: 'A wager can’t be below 0: type 0 or more', at: 'wager' };
  if (!c.wagerLimitsOff && w > ddCap(c.session, c.game, id)) return { say: `Over ${who}’s max (${cap}): type less, or tick Ignore the limit`, at: 'wager' };
  return null;
}

/**
 * The Final's typed values (3.1, 3.4 I): a wager missing, not a whole number or over the max, at Show question ▶; the
 * spotlit player with no wager, at Show their wager ▶. No check opens: the keys go to the first box to fill (`at`), its row
 * flashes (`row`), and the status line says what to do. Null: it can go. In one window a phone's wager is never said.
 * At the wagers the box's first line (wagersLine) names whose, right under the status line, so this says only what to
 * do; with the controls hidden (a toast, no box) it names them too.
 */
export function finalWaits(c: GoCtx): { say: string; at: string; row: string } | null {
  const s = c.session;
  const f = s.final;
  if (s.phase !== 'final' || !f) return null;
  const box = (id: Id) => ({ at: `.play .panel input[data-wager="${id}"]`, row: `.play .panel .wrow[data-player="${id}"]` });
  if ((s.finalStep ?? 'wagers') === 'wagers') {
    const { missing, whole, over } = finalWagerProblems(s, c.game, c.wagerLimitsOff);
    const rows = s.players.map((p) => p.id).filter((id) => f.players.includes(id));
    const first = rows.find((id) => missing.includes(id) || whole.includes(id) || over.includes(id));
    if (!first) return null;
    const one = missing.length === 1;
    if (missing.length && !c.controlsHidden)
      return { say: `Type ${one ? 'their wager in the box' : 'their wagers in the boxes'} below, or untick them to sit out`, ...box(first) };
    if (missing.length)
      return {
        say: `Waiting on ${waitingOn(s, missing, c.final.wagerPhones)}: type ${one ? 'their wager' : 'their wagers'}, or untick them to sit out`,
        ...box(first),
      };
    if (whole.length && !c.controlsHidden) return { say: 'Type a whole number, 0 or more', ...box(first) };
    if (whole.length) return { say: `Not a whole number: ${named(c, whole)} (type a whole number, 0 or more)`, ...box(first) };
    if (!c.controlsHidden) return { say: 'Type less, or tick Ignore the limit', ...box(first) };
    if (over.length === 1)
      return {
        say: `Over ${name(c, over[0])}’s max (${formatPoints(finalWagerCap(s, c.game, over[0]), sym(c))}): type less, or tick Ignore the limit`,
        ...box(first),
      };
    return { say: `Over the max: ${named(c, over)} (type less, or tick Ignore the limit)`, ...box(first) };
  }
  const r = s.finalStep === 'reveal' ? finalRevealNow(s) : null;
  if (r?.at !== 'wager' || !r.id || typeof f.wagers[r.id] === 'number') return null;
  return {
    say: `${name(c, r.id)} has no wager yet: type it in their row (it’s never taken as 0)`,
    at: `.play .panel input[data-reveal-wager="${r.id}"]`,
    row: `.play .panel .pl[data-row="${r.id}"]`,
  };
}

/**
 * Whose Final wager is missing, in the players' order: "Bob’s phone & Cat" (a phone that can still send it says so).
 * Names only, never an amount.
 */
function waitingOn(s: Session, missing: Id[], phones: readonly Id[]): string {
  const locked = !!s.final?.phonesLocked;
  return nameList(s.players.filter((p) => missing.includes(p.id)).map((p) => (phones.includes(p.id) && !locked ? `${p.name}’s phone` : p.name)));
}

/**
 * The Final's wager box's first line: whose wager it waits on ("Waiting on Bob’s phone & Cat"), one typed that isn't a
 * whole number or is over the max, or with every wager in, that the blue button is next ("✓ All 3 wagers in: Show
 * question ▶ (N)"). Names only, never an amount. Null outside the wagers, or with nobody playing.
 */
export function wagersLine(s: Session, game: Game, phones: readonly Id[], limitsOff: boolean): { text: string; ok: boolean } | null {
  const f = s.final;
  if (s.phase !== 'final' || !f || (s.finalStep ?? 'wagers') !== 'wagers' || !f.players.length) return null;
  const { missing, whole, over } = finalWagerProblems(s, game, limitsOff);
  const names = (ids: Id[]) => nameList(s.players.filter((p) => ids.includes(p.id)).map((p) => p.name));
  if (missing.length) return { text: `Waiting on ${waitingOn(s, missing, phones)}`, ok: false };
  if (whole.length) return { text: `Not a whole number: ${names(whole)}`, ok: false };
  if (over.length) return { text: `Over the max: ${names(over)}`, ok: false };
  const n = f.players.length;
  return { text: `✓ ${n === 1 ? 'The wager is in' : `All ${n} wagers in`}: ${FLOW.showQuestion.label}${keyNote('N')}`, ok: true };
}

/**
 * The Final's spotlit player not judged yet, at Next player ▶ or 🏆 Results ▶ (3.4 I): a must, ✔ Right (C) or ✘ Wrong
 * (X), each closing the check, so the verdict, the wager and the new score land on stream before N goes on. The likely
 * one (a multiple choice's pick) wears the ring. No answer words, no wager.
 */
function verdictItems(c: GoCtx, step: Step): LeftItem[] {
  const r = finalRevealNow(c.session);
  if (r.at !== 'judge' || !r.id) return [];
  const id = r.id;
  const who = name(c, id);
  const likely = likelyVerdict(c, id);
  const next = `${step.verb.label}${keyNote('N')} next`;
  return [
    {
      id: 'verdict',
      kind: 'first',
      must: true,
      text: `${who} isn’t judged yet: judge them, then ${step.verb.label}.`,
      enterSay: 'Enter: right · Shift+Enter: wrong (C / X too)',
      ...(likely ? { box: `verdict:${likely}` } : {}),
      quick: [
        {
          label: VERBS.right(who).label,
          enter: true,
          also: 'C',
          then: 'close',
          tone: 'good',
          run: () => c.act.judge(id, true),
          after: `${who} judged · ${next}`,
          aria: `${who} is right`,
          ...(likely === 'right' ? { ring: true } : {}),
        },
        {
          label: VERBS.wrong(who).label,
          key: '⇧⏎',
          also: 'X',
          then: 'close',
          tone: 'bad',
          run: () => c.act.judge(id, false),
          after: `${who} judged · ${next}`,
          aria: `${who} is wrong`,
          ...(likely === 'wrong' ? { ring: true } : {}),
        },
      ],
    },
  ];
}

/**
 * The verdict a multiple choice's pick points to (one choice marked ✔ Right): right or wrong, for the ring on it. Only
 * once their answer is on screen in one window (viewers see the panel). Null otherwise.
 */
export function likelyVerdict(c: Pick<GoCtx, 'session' | 'game' | 'dual'>, id: Id): 'right' | 'wrong' | null {
  const f = c.session.final;
  const choices = usableChoices(currentFinal(c.session, c.game)?.choices);
  const right = rightChoice(choices);
  if (!f || !right || (!c.dual && !f.answerShown?.[id])) return null;
  const a = typedAnswer(f, id);
  const picked = a ? pickOf(a, choices) : null;
  return picked ? (picked === right.id ? 'right' : 'wrong') : null;
}

/**
 * The tiebreaker with nobody its winner while they're still tied, at ↩ Back to results (3.4 J): 🏆 each tied player
 * won it (the one picked shows ⏎: "1, Enter").
 */
function tieItems(c: GoCtx): LeftItem[] {
  const s = c.session;
  const tied = tiedForFirst(s);
  if (
    s.phase !== 'tiebreaker' ||
    tied.length < 2 ||
    tiebreakHolds(
      s,
      tied.map((p) => p.id),
    ) ||
    coWinnersHold(s)
  )
    return [];
  const one = c.selected.length === 1 ? c.selected[0] : null;
  return [
    {
      id: 'tie',
      kind: 'loss',
      text: `Nobody has won the tiebreaker: ${nameList(tied.map((p) => p.name))} are still tied.`,
      enterSay: 'Who won? Click their 🏆, or press their number then Enter',
      quick: tied.map((p): Quick => ({
        label: `🏆 ${p.name} won ▶ results`,
        // (No number cap: their number picks them, then Enter, as outside.)
        ...(p.id === one ? { enter: true } : {}),
        then: 'go',
        tone: 'good',
        run: () => c.act.tbWin(p.id),
        aria: `${p.name} won the tiebreaker, then back to the results`,
      })),
    },
  ];
}

// ---------- A board game's turn (3.4 L) ----------

/**
 * The board game's turn now, as the check reads it: whose, where they are, their roll (on screen, rolling, or the Steps
 * box's count), whether they moved this turn and their piece is still on its way. Null outside one, or under its title card.
 */
function turnOf(c: GoCtx) {
  const s = c.session;
  if (s.phase !== 'boardgame' || s.intro || !c.board) return null;
  const { round, bs } = boardNow(c.game, s);
  if (!round || !bs) return null;
  const id = currentPlayer(bs);
  const o = toolOverlay(c.live);
  // (A roll made for another player, one whose turn was skipped after it, isn't this one's move.)
  const theirs = !!o && (o.kind === 'dice' || o.kind === 'wheel') && (!o.tagged?.length || (!!id && o.tagged.includes(id)));
  const up = o && theirs && isMover(round, o) && (o.kind === 'dice' ? !!o.roll : o.kind === 'wheel' && !!o.spin) ? o : null;
  const rolling = !!up && c.now < overlayDoneAt(up);
  const result = up && !rolling ? moverResult(c.game, round, up) : null;
  const last = bs.last;
  const hop = bs.hop;
  return {
    round,
    bs,
    id,
    wheel: round.mover.kind === 'wheel',
    /** Where they stand (none: in a zone, or off the board). */
    at: id ? bs.positions[id]?.space : undefined,
    rolling,
    /** The count to move: the Steps box's, or the roll that landed. */
    count: c.board.steps ?? result,
    /** It's the roll that landed (not typed). */
    rolled: result !== null && (c.board.steps ?? result) === result,
    moved: turnPlayed(bs),
    last,
    /** Their piece still stepping along on stream. */
    moving: !!hop && hop.playerId === id && c.now - hop.at < HOP_MS * (hop.path.length - 1),
  };
}
type Turn = NonNullable<ReturnType<typeof turnOf>>;

/** A space's name as the panel may say it (one window: a secret one not revealed yet is “?”). */
const spaceSay = (c: GoCtx, t: Turn, id: Id) => spaceShown(t.round, spaceSeen(c.session, t.round.id), id, !c.dual);

/** What an owed action does, for the blue button: “Coins +2” (to everyone or to the picker said; to whoever moved, not). */
function owedSay(c: GoCtx, t: Turn, a: Action, on: 'land' | 'pass'): string {
  const what = actionWords(c.game, a, on, false, c.dual ? undefined : spaceSeen(c.session, t.round.id));
  if (a.do !== 'score' && a.do !== 'stat' && a.do !== 'item') return what;
  return a.who === 'all' ? `${what} to everyone` : a.who === 'picker' ? `${what} to the picker` : what;
}

/** The blue button names what a space owes in at most this many characters (more: “▶ Coin: its 3 actions”). */
export const OWED_MAX = 40;

/**
 * What the turn's move owes, not run yet (HOST-UX-SPEC 3.2): the "when passed" lists of the spaces it passed (in the
 * order passed), then its landing's actions; whether every one of them is instant; and the words the blue button and
 * its Skip say. Null when nothing's owed (none, all run, a move by hand, at a fork unless `atFork`: there only the spaces
 * passed so far, for its Skip's words).
 */
function owedOf(c: GoCtx, t: Turn, atFork = false) {
  const last = t.last;
  // (A piece put there by hand owes nothing: its buttons are listed, never run by the blue button.)
  if (!last || (t.bs.fork && !atFork) || last.byHand) return null;
  const sp = last.landed ? spaceById(t.round, last.landed) : undefined;
  const landList = sp && !landingRan(c.session, last) ? (sp.onLand ?? []) : [];
  const passes = passOwed(t.round, { last });
  if (!landList.length && !passes.length) return null;
  /** A space as the panel may say it: one window, a secret space not shown yet is “?”. */
  const shownOf = (id: string) => spaceSay(c, t, id);
  const passLists = passes.map((s) => (s.onPass ?? []).filter((a) => !passRan(last, s, a)));
  const all = [...passLists.flat(), ...landList];
  // (One space owes: its name. Several: whoever moved owes them.)
  const owing = [...passes.map((s) => s.id), ...(landList.length && sp && !passes.some((s) => s.id === sp.id) ? [sp.id] : [])];
  const one = owing.length === 1 ? shownOf(owing[0]) : null;
  // (Actions that need no judgment run, and the turn goes on, in one press: bgops selfRuns, as Spaces act by themselves.)
  const allInstant = all.every((a) => selfRuns(a, c.game));
  const who = name(c, last.playerId);
  // (An action for the players picked, with nobody picked: their number first.)
  const pick = all.some((a) => 'who' in a && a.who === 'selected') && !c.selected.length;
  const things = [
    ...passLists.flatMap((l) => l.filter((a) => a.do !== 'note').map((a) => owedSay(c, t, a, 'pass'))),
    ...landList.filter((a) => a.do !== 'note').map((a) => owedSay(c, t, a, 'land')),
  ];
  const count = all.filter((a) => a.do !== 'note').length || all.length;
  const what = one === null ? null : one === '?' ? '?' : one;
  // The blue button: “▶ Coin: Coins +2 ▶ next turn”, “▶ ?: its actions ▶ next turn”, “▶ Run what Ann owes (3) ▶ next
  // turn”; something that waits for the host: “▶ Start Coin”.
  const head = !allInstant
    ? what === null
      ? `▶ Start what ${who} owes (${count})`
      : `▶ Start ${what === '?' ? 'the space' : what}`
    : what === null
      ? `▶ Run what ${who} owes (${count})`
      : what === '?' || !things.length
        ? `▶ ${what}: its actions`
        : `▶ ${what}: ${things.join(', ')}`.length > OWED_MAX
          ? `▶ ${what}: its ${count} action${count === 1 ? '' : 's'}`
          : `▶ ${what}: ${things.join(', ')}`;
  // (A token's ▶ Spend moved them before their roll, HOST-UX-SPEC 3.4: the landing runs, then the turn's roll, not the next
  // turn. A ↔ Move ±N among them moves the piece on: where it lands is owed next, so no “▶ next turn” either.)
  const goesOn = !(last.extra && !last.played) && !all.some((a) => a.do === 'steps');
  const label = allInstant && goesOn ? `${head} ▶ next turn` : head;
  const does = what === null ? `what ${who} owes` : what === '?' ? 'what the space does' : `what ${what} does`;
  const title = allInstant && goesOn ? `Run ${does}, then the next player’s turn` : `Run ${does}`;
  // Skip: “Skip Coin” (a secret space: “Skip the space”; several: “Skip them”), and what its toast says didn't run.
  const whose = owing.map((id) => (shownOf(id) === '?' ? 'a space’s' : `${shownOf(id)}’s`));
  const didnt = andList([...new Set(whose)]);
  return {
    label,
    title,
    instant: allInstant,
    goesOn,
    pick,
    skip: {
      label: what === null ? 'Skip them' : what === '?' ? 'Skip the space' : `Skip ${what}`,
      title: `The next turn without running ${what === null ? 'their' : what === '?' ? 'the space’s' : `${what}’s`} actions`,
      said: `${didnt.charAt(0).toUpperCase()}${didnt.slice(1)} actions didn’t run`,
    },
  };
}

/** The blue button's hint at a fork (and on a one-space board with several ways on). */
/** A press of a board game's blue button that ran its step: when, and what the button said then. */
export type BoardPress = { at: number; label: string };

/**
 * N or Enter on a board game's blue button at `now` (HOST-UX-SPEC 3.2): within KEY_GUARD_MS of the press that ran the
 * step before (`was`), with the button saying something else since, the press only says what it is now (true), so a
 * key held a moment too long never runs a space's actions unseen. A greyed button, or the check open, never asks.
 */
export const boardKeyAsks = (was: BoardPress | null, now: number, step: Pick<Step, 'busy' | 'verb'>, checkOpen: boolean): boolean =>
  !step.busy && !checkOpen && !!was && now - was.at < KEY_GUARD_MS && was.label !== step.verb.label;

export const PICK_WAY = 'Pick the way: an arrow key, its button, or its space on the stage';

/**
 * An adventure that takes turns (HOST-UX-SPEC 3.4): Next turn ▶ (N), ◀ Previous turn (Shift+N) beside it. None without
 * the round's rule: an adventure's way on is its own click. Leaving it stays that click.
 */
function rpgTurnStep(c: GoCtx): Step | null {
  if (!rpgTurns(c.game, c.session) || !c.session.players.length) return null;
  const up = whosUp(c.game, c.session);
  const who = up ? name(c, up) : null;
  return n(FLOW.nextTurn, 'turn', c.act.nextTurn, {
    also: [{ verb: VERBS.prevTurn, run: c.act.prevTurn }],
    ...(who ? { nothing: `✓ ${who}’s turn is played` } : {}),
  });
}

/**
 * A board game's turn (HOST-UX-SPEC 3.2): the blue button walks it. 🎲 Roll ▶ (🎡 Spin ▶), 🎲 Rolling…, ▶ Move Ann: 5,
 * Moving…, Pick the way, then what the move owes (“▶ Coin: Coins +2 ▶ next turn”, or “▶ Start Coin” for what waits for
 * the host), then Next turn ▶. ◀ Previous turn quiet beside it, and Skip (“Skip Coin”, “Skip the turn”) where there's
 * something to skip. None while ✎ Edit board is open (✓ Done editing is in its panel), nor under the round's title card.
 */
function turnStep(c: GoCtx): Step | null {
  const t = turnOf(c);
  if (!t || c.board?.editing) return null;
  const prev = { verb: VERBS.prevTurn, run: c.act.prevTurn };
  const who = t.id ? name(c, t.id) : null;
  const next = n(FLOW.nextTurn, 'turn', c.act.nextTurn, { also: [prev], ...(who ? { nothing: `✓ ${who}’s turn is played` } : {}) });
  if (!t.id || !who) return next;
  const skipTurn: Also = { verb: VERBS.skipTurn, run: () => c.act.skipTurn(null) };
  /** A step of the turn: no check, its own words; `busy`: greyed, a press says it; `skip`: Skip beside it (null: none). */
  const part = (verb: FlowVerb, run: () => void, busy?: string, skip: Also | null = skipTurn): Step =>
    n(verb, 'turnstep', run, { also: skip ? [prev, skip] : [prev], ...(busy ? { busy } : {}) });
  const fork = t.bs.fork;
  if (fork) {
    // (What the move passed before the fork, not run yet: Skip the turn says it didn't run, as a landing's Skip does.)
    const passed = owedOf(c, t, true);
    const skip: Also = passed ? { verb: { label: VERBS.skipTurn.label, title: passed.skip.title }, run: () => c.act.skipTurn(passed.skip.said) } : skipTurn;
    return part({ label: 'Pick the way' }, () => {}, PICK_WAY, skip);
  }
  const owed = owedOf(c, t);
  if (owed) {
    const skip: Also = { verb: { label: owed.skip.label, title: owed.skip.title }, run: () => c.act.skipTurn(owed.skip.said) };
    if (t.moving) return part({ label: 'Moving…' }, () => {}, 'Still moving', skip);
    if (owed.instant && !owed.pick && owed.goesOn)
      return n({ label: owed.label, title: owed.title }, 'turn', () => c.act.boardOwed(true), {
        also: [prev, skip],
        nothing: `✓ ${who}’s turn is played`,
      });
    return part({ label: owed.label, title: owed.title }, () => c.act.boardOwed(), owed.pick ? 'Pick who it’s for first (1–9)' : undefined, skip);
  }
  if (t.moving) return part({ label: 'Moving…' }, () => {}, 'Still moving', null);
  if (t.moved) return next;
  const { round, bs } = t;
  // In a zone (HOST-UX-SPEC 3.4): its own roll, once a turn (🎲 Roll: Shadow Realm ▶); none, or made: Next turn ▶.
  const zone = zoneOf(round, bs, t.id);
  const zr = zone && !c.board?.zoneRolled ? zoneRollOf(zone) : undefined;
  if (zone && zr) {
    const dice = zr.do === 'dice';
    return part(
      {
        label: `${dice ? '🎲 Roll' : '🎡 Spin'}: ${zone.name} ▶`,
        title: `${dice ? 'Roll the zone’s dice' : 'Spin the zone’s wheel'} for ${who} (D)`,
      },
      c.act.zoneRoll,
    );
  }
  // (Off the board or in a zone, a slice with no number (“Lose a turn”), nowhere to go: that's their turn.)
  if (!t.at) return next;
  const ways = waysOn(round, t.at, bs.prev?.[t.id]);
  if (!ways.length) return next;
  if (round.mover.kind === 'step') {
    if (ways.length > 1) return part({ label: 'Pick the way' }, () => {}, PICK_WAY);
    return part({ label: `▶ Move ${who}: 1`, title: `Move ${who} 1 space (Enter)` }, () => c.act.boardMove(1, ways[0]));
  }
  if (t.rolling) {
    const verb = t.wheel ? '🎡 Spinning…' : '🎲 Rolling…';
    return part({ label: verb }, () => {}, `Still ${t.wheel ? 'spinning' : 'rolling'}: wait for it to land`);
  }
  const count = t.count;
  if (count) {
    const back = count < 0;
    const k = Math.abs(count);
    return part(
      { label: `${back ? `⤺ Move ${who} back` : `▶ Move ${who}`}: ${k}`, title: `Move ${who} ${back ? 'back ' : ''}${k} space${k === 1 ? '' : 's'} (Enter)` },
      () => c.act.boardMove(count),
    );
  }
  if (c.board?.noNumber !== null && c.board?.noNumber !== undefined) return next;
  return part(
    t.wheel ? { label: '🎡 Spin ▶', title: `Spin for ${who}’s move (D)` } : { label: '🎲 Roll ▶', title: `Roll for ${who}’s move (D)` },
    c.act.boardRoll,
  );
}

/** Spaces in a sentence: “Start”, “Start and Coin”, “Start, Bank and Coin” (never “&”: it reads as one name). */
const andList = (xs: string[]): string => (xs.length < 2 ? (xs[0] ?? '') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`);

/** A board game's turn at Next turn ▶: a question nobody got points for (the turn's own steps are the blue button's). */
function turnItems(c: GoCtx): LeftItem[] {
  const t = turnOf(c);
  return t?.id ? questionItems(c, t) : [];
}

/**
 * A landing's score card waiting under the landing box (MERGES-3-SPEC §S.5, the owner's answer (c)): Next turn ▶ asks
 * about it, with its Confirm (once who it's for, and from whom, are chosen) and its Skip; skipped, it's dealt with. Going
 * on anyway, it goes (a landing's card is that turn's). In one window it's said in its quiet words.
 */
function landScoreItems(c: GoCtx): LeftItem[] {
  return (c.landScores ?? []).map((w): LeftItem => {
    const sel = `.play .panel [data-score-card="wait-${w.key}"] button:not(:disabled)`;
    // (A player removed from the show is still picked on the card, for a restore, but counts for nothing: not named.)
    const who = w.targets.filter((id) => c.session.players.some((p) => p.id === id));
    const what = `“${w.from}”${who.length ? ` for ${named(c, who)}` : ''}`;
    const base = { id: `wait:${w.key}`, kind: 'loss' as const, hold: true, focus: sel, lost: 'its card', anyway: `${FLOW.nextTurn.anyway}: its card goes` };
    const skip: Quick = { label: 'Skip it ▶ next turn', then: 'go', run: w.skip, aria: 'Skip the card, then the next turn' };
    if (!w.ready)
      return {
        ...base,
        text: `${what} isn’t confirmed yet: choose who on its card.`,
        quick: [
          { label: 'Choose on the card', enter: true, then: 'close', run: () => c.act.focusOn(sel), aria: 'Choose who on the card: the keys go to it' },
          skip,
        ],
      };
    const gives = Object.entries(w.deltas)
      .map(([id, v]) => `${name(c, id)} ${v > 0 ? '+' : '−'}${formatPoints(Math.abs(v), sym(c))}`)
      .join(' · ');
    return {
      ...base,
      text: `${what} isn’t confirmed yet.`,
      quick: [{ label: `✔ Give ${gives} ▶ next turn`, enter: true, then: 'go', tone: 'good', run: w.confirm, aria: `Give ${gives}, then the next turn` }, skip],
    };
  });
}

/** A question worth points that came up this turn and is put away, nobody given any since (as 3.4 A). */
function questionItems(c: GoCtx, t: Turn): LeftItem[] {
  const q = c.board?.question;
  if (!q || q.value <= 0 || askedUp(c.session) || c.session.scoreLog.some((e) => !e.undone && e.ts >= q.at)) return [];
  const l = t.last;
  // (Another player put on a space by hand, its buttons not run: the question was the turn's, not theirs.)
  const lander = l && !(l.byHand && l.playerId !== t.id && !landingRan(c.session, l)) ? l : undefined;
  const sp = lander?.landed ? spaceById(t.round, lander.landed) : undefined;
  const on = sp?.onLand?.some((a) => a.do === 'question') ? ` on ${spaceSay(c, t, sp.id)}` : '';
  const a = c.amount != null && Number.isFinite(c.amount) && c.amount ? Math.abs(c.amount) : q.value;
  const pts = formatPoints(a, sym(c));
  const picked = c.selected.filter((id) => c.session.players.some((p) => p.id === id));
  const ids = picked.length ? picked : lander ? [lander.playerId] : t.id ? [t.id] : [];
  if (!ids.length) return [];
  const base = { id: 'question', kind: 'loss' as const, text: `The question${on} is worth ${pts}, and nobody got points.`, lost: 'no points' };
  if (ids.length === 1) {
    const id = ids[0];
    const who = name(c, id);
    // (At its value, right or wrong, as on a clue; another amount goes on top.)
    const v = a === q.value;
    return [
      {
        ...base,
        quick: [
          {
            label: `${plus(who, pts, v)} ▶ next turn`,
            enter: true,
            then: 'go',
            tone: 'good',
            run: () => c.act.award(1, [id], a),
            aria: `${plusAria(who, pts, v)}, then the next turn`,
          },
          {
            label: `${minus(c, who, pts, v)} ▶ next turn`,
            key: '⇧⏎',
            then: 'go',
            tone: 'bad',
            run: () => c.act.award(-1, [id], a),
            aria: `${minusAria(c, who, pts, v)}, then the next turn`,
          },
        ],
      },
    ];
  }
  return [
    {
      ...base,
      enterSay: 'Several are picked: ＋ or − on each line (1–9 changes who)',
      quick: ids.flatMap((id): Quick[] => {
        const who = name(c, id);
        return [
          { line: who, label: `＋ Give ${pts}`, then: 'keep', tone: 'good', run: () => c.act.award(1, [id], a, true), aria: `Give ${who} ${pts}` },
          { line: who, label: minusWord(c), then: 'keep', tone: 'bad', run: () => c.act.award(-1, [id], a, true), aria: minusAria(c, who, pts) },
        ];
      }),
    },
  ];
}

/**
 * What a line of the check says once it's done, where that says more than “✓ Done”: a board game's turn, walked
 * (“✓ Ann rolled 4”), the Final's clock (“✓ Time’s up”). Undefined: the plain tick.
 */
export function doneSay(c: GoCtx, id: string): string | undefined {
  // (The Final's clock, stopped or run out while the check was open.)
  // (At 0 s it's run out, a moment before the clock says so.)
  if (id === 'clock') {
    const t = c.final.clock;
    return t === 'out' || (t?.running && t.left <= 0) ? 'Time’s up' : 'The countdown stopped';
  }
  // (The Final's answers still coming, their time up while the check was open: N shows the answer now.)
  if (id === 'answers' && c.session.phase === 'final') {
    const t = c.final.clock;
    if (t === 'out' || (t?.running && t.left <= 0)) return 'Time’s up';
    const f = c.session.final;
    if (f && allIn(c, (p) => !!f.answers?.[p], f.players)) return allAnswered(c);
    if (t && !t.running) return 'The countdown is paused';
  }
  // (A ✍ clue's answers, a pop-up's or the tiebreaker's: the last one came in while the check was open.)
  if (id === 'answers' && c.session.phase !== 'final') {
    const r = c.round ?? (c.answers ? { ids: c.session.players.map((p) => p.id), seats: c.answers.seats } : null);
    if (r && allIn(c, (p) => !!r.seats[p], r.ids)) return allAnswered(c);
  }
  if (id === 'question') return 'Points given';
  return undefined;
}

/** What going on by `step` would skip or lose now, but the kinds silenced this game. */
export function leftNow(c: GoCtx, step: Step): LeftItem[] {
  return allLeft(c, step).filter((i) => !quieted(c, i));
}

/** What going on by `step` would skip or lose now, the silenced kinds too. */
function allLeft(c: GoCtx, step: Step): LeftItem[] {
  const all =
    step.id === 'reveal'
      ? [...toolGateItems(c), ...partnerPlayItems(c), ...buzzItems(c), ...answersItems(c), ...cardItems(c)]
      : step.id === 'done'
        ? [...partnerJudgeItems(c), ...scoreItems(c), ...judgeItems(c), ...rankItems(c)]
        : step.id === 'popreveal'
          ? popAnswersItems(c)
          : step.id === 'slide' || step.id === 'nextround'
            ? rankItems(c)
            : step.id === 'question'
              ? pickItems(c)
              : step.id === 'tool'
                ? toolItems(c)
                : step.id === 'finalshow'
                  ? finalWaits(c) || !c.session.final?.players.length
                    ? []
                    : cardItems(c, true)
                  : step.id === 'finalreveal'
                    ? finalRevealItems(c)
                    : step.id === 'spot' || step.id === 'finish'
                      ? verdictItems(c, step)
                      : step.id === 'results'
                        ? tieItems(c)
                        : step.id === 'turn'
                          ? [...turnItems(c), ...landScoreItems(c), ...rankItems(c)]
                          : [];
  return all;
}

/**
 * 🏅 A ranked cover shown with no placements given (going on to the next slide, round, turn or the board would leave
 * it): "Scenario 4 shown, no placements given", with 🏅 Rank it (the Rank row opens on it, the check closes).
 */
function rankItems(c: GoCtx): LeftItem[] {
  return (c.unranked ?? []).map((u): LeftItem => ({
    id: `rank:${u.id}`,
    kind: 'loss',
    text: rankPending(u.label),
    lost: 'its placement points',
    quick: [{ label: `🏅 Rank ${u.label}`, then: 'close', run: () => c.act.rank(u.id), aria: `Rank the players on ${u.label}` }],
  }));
}

/** What's said of a 🏅 ranked cover shown with nobody placed on it yet (by its heading as viewers see it). */
export const rankPending = (label: string): string => `${label} shown, no placements given`;

/** Its kind silenced this game. */
const quieted = (c: GoCtx, i: LeftItem): boolean => !!i.quiet && (c.session.goonQuiet ?? []).includes(i.quiet);

/**
 * The Final's 👁 Reveal answer: typed answers still coming (their ⏱️ 10 more seconds says the clock's part), else the
 * clock still running. One at a time: the panel's room for the check is small in one window.
 */
function finalRevealItems(c: GoCtx): LeftItem[] {
  const answers = finalAnswersItems(c).filter((i) => !quieted(c, i));
  return answers.length ? answers : finalClockItems(c);
}

/** The box button that wears the ring now: the first item left with one (null: none). */
export const ringOf = (items: LeftItem[]): string | null => items.find((i) => !i.done && i.box)?.box ?? null;

/**
 * Phone buzzers: every player still able to buzz on the open clue has passed (and at least one did; the rest missed
 * it), nobody answering, picked or right, the answer not up. Nobody will take it: the answer comes next.
 */
export function everyonePassed(c: Pick<GoCtx, 'session' | 'buzzing' | 'buzz' | 'selected' | 'passed'>): boolean {
  const b = c.buzz;
  const passed = c.passed ?? [];
  if (!c.buzzing || !b || b.phase === 'lobby' || b.phase === 'answering' || b.done || c.selected.length || c.session.revealed || c.session.phase !== 'clue')
    return false;
  const ids = c.session.players.map((p) => p.id);
  return ids.some((id) => passed.includes(id) && !b.lockedOut.includes(id)) && ids.every((id) => passed.includes(id) || b.lockedOut.includes(id));
}

/**
 * What wears the ring now (one at a time): a box's button with something left (ringOf), else, once everyone passed,
 * the blue button's 👁 Reveal answer ('main'), the moment's next step; a board game's race won, the round's way out
 * ('wayout': RoundNav's Next: … ▶ or 🏆 Results ▶, still a click, HOST-UX-SPEC 3.2).
 */
export function ringNow(c: GoCtx, step: Step | null, items: LeftItem[]): string | null {
  return ringOf(items) ?? (step?.id === 'reveal' && everyonePassed(c) ? 'main' : raceWonNow(c.game, c.session) ? 'wayout' : null);
}

// ---------- Going on ----------

/**
 * What pressing the blue button does: `run` the step, `open` the check, or `hold` (the controls hidden in one window:
 * nothing on stream changes, the pill pulses). Shift+click skips all but must items. With the controls hidden in one
 * window, what can be done later goes on (points not given: ↶ Reopen; a tile's wheel not spun); an answer shown early, a
 * must item or one lost for good (a score effect) holds.
 */
export function goOnDecision(source: GoSource, step: Step, items: LeftItem[], hidden: boolean, dual: boolean): 'run' | 'open' | 'hold' {
  const ask = asked(source, items);
  if (!ask.length) return 'run';
  if (hidden && !dual) return step.reveals || ask.some((i) => i.must || i.hold) ? 'hold' : 'run';
  return 'open';
}

/**
 * The items the check asks about for this press: Shift+click, the must ones only; Esc (and a slice's ↔ Move), a score effect not given only (a
 * wheel not spun yet never asks on Esc); R, the tool before the question only (the reveal's own items, the buzzers or
 * answers, never ask on R).
 */
export const asked = (source: GoSource, items: LeftItem[]): LeftItem[] =>
  source === 'shift'
    ? items.filter((i) => i.must)
    : source === 'esc' || source === 'away'
      ? items.filter((i) => i.id.startsWith('score:'))
      : source === 'r'
        ? items.filter((i) => i.id === 'toolgate')
        : items;

/**
 * The check's items as they are now: the shown ones keep their places (one done elsewhere stays, ticked, its buttons
 * inert), changed ones are redrawn in place, new ones join at the end.
 */
export function mergeItems(shown: LeftItem[], now: LeftItem[], say?: (id: string) => string | undefined): LeftItem[] {
  const fresh = new Map(now.map((i) => [i.id, i]));
  // (A line that says what was done: “✓ Ann rolled 4”, see doneSay.)
  const done = (i: LeftItem): LeftItem => {
    const t = say?.(i.id);
    return t ? { ...i, done: '✓', text: t } : { ...i, done: CHECK.done };
  };
  const out = shown.map((i) => fresh.get(i.id) ?? (i.done ? i : done(i)));
  for (const i of now) if (!shown.some((x) => x.id === i.id)) out.push(i);
  return out;
}

/** The items still to do. */
export const todo = (items: LeftItem[]): LeftItem[] => items.filter((i) => !i.done);

/** Its heading: "First:", "Before you go on" (any loss left), or "✓ Nothing left". */
export function headingOf(items: LeftItem[]): 'first' | 'loss' | 'nothing' {
  const t = todo(items);
  return !t.length ? 'nothing' : t.some((i) => i.kind === 'loss') ? 'loss' : 'first';
}

/** The fix Enter presses: the first item still to do's ⏎ button (at most one shows ⏎). */
export function enterQuick(items: LeftItem[]): Quick | null {
  const first = todo(items)[0];
  return first?.quick.find((q) => q.enter && !q.why) ?? null;
}

/** The check's strongest button: the first item still to do's first fix. */
export const mainQuick = (items: LeftItem[]): Quick | null => todo(items)[0]?.quick[0] ?? null;

/** "… anyway": the step's words and what it loses ("▦ Done anyway: no points"). */
export function anywayLabel(check: Pick<Check, 'step' | 'items'>): string {
  // (A slice's ↔ Move: the move goes, not the step over the tool: "Back 3 spaces without it".)
  if (check.step.away) return `${check.step.away} without it`;
  // (The first item's own words, where it has them: "Show question without it".)
  const own = todo(check.items).find((i) => !i.must)?.anyway;
  if (own) return own;
  const lost = todo(check.items).find((i) => !i.must && i.lost)?.lost;
  const word = check.step.verb.anyway ?? `${check.step.verb.label.replace(/ ▶$/, '')} anyway`;
  return lost ? `${word}: ${lost}` : word;
}

/** The words in the blue button's spot: the step that waits for the card ("Back 3 spaces" for a slice's ↔ Move). */
export const spotLabel = (step: Pick<Step, 'verb' | 'away'>): string => step.away ?? step.verb.label;

/** The quiet kinds the check can be told not to ask about again, among what's left. */
export const quietKinds = (items: LeftItem[]): QuietKind[] => [...new Set(todo(items).flatMap((i) => (i.quiet ? [i.quiet] : [])))];

/**
 * The teach line: the direct keys that skip this next time. Opened by Esc, it says first what Esc again does ("Esc
 * again: Show question without it").
 */
export function teachLine(check: Pick<Check, 'step' | 'items'> & Partial<Pick<Check, 'openedBy'>>): string {
  // (A slice's ↔ Move: no key skips it, and Shift+click on the blue button would close the wheel with no move.)
  if (check.openedBy === 'away') return '';
  const parts: string[] = [];
  if (check.step.reveals) parts.push('R reveals at once');
  // (Esc on the clue or on what's over the stage, with no card open: on this card Esc is Not yet, or opened by Esc, "…
  // without it". Not with a score effect left: Esc asks about it too.)
  if (check.step.id === 'done') parts.push('Esc on the clue closes it without asking');
  else if (check.step.id === 'tool' && !todo(check.items).some((i) => i.hold)) parts.push(`Esc on the ${check.step.what ?? 'stage'} goes on without asking`);
  if (!todo(check.items).every((i) => i.must)) parts.push('Shift+click on the blue button skips this');
  const next = parts.length ? `Next time: ${parts.join(' · ')}` : '';
  if (check.openedBy !== 'esc' || !todo(check.items).length) return next;
  return [`Esc again: ${anywayLabel(check)}`, next].filter(Boolean).join(' · ');
}

/** A key pressed while the check is open. */
/**
 * A key pressed in the check. `awards`: Enter outside it would give points to the players selected now (someone selected, the
 * award row up), as "1–9 then Enter" does.
 */
export type KeyIn = { key: string; shift?: boolean; ctrl?: boolean; repeat?: boolean; awards?: boolean };

/** What a key does in the open check (3.6). */
export type Inside =
  | { do: 'quick'; quick: Quick }
  | { do: 'anyway' }
  | { do: 'step' }
  | { do: 'notyet' }
  | { do: 'flash'; say?: string }
  /** Within the guard: nothing, but what it would do after lights up (`then`). */
  | { do: 'swallow'; then: Inside }
  /** As outside, the check staying open (1–9, K, B, M, Space, ←/→, F). */
  | { do: 'pass' }
  /** The browser's own (Tab moves through its buttons). */
  | { do: 'native' }
  /** Close it as Not yet, then as outside (?, L, A, H, Ctrl+Z…). */
  | { do: 'leave' }
  | { do: 'ignore' };

/** The fix showing `cap` among what's still to do. */
const byKey = (items: LeftItem[], cap: string): Quick | null =>
  todo(items)
    .flatMap((i) => i.quick)
    .find((q) => (q.key === cap || q.also === cap) && !q.why) ?? null;

/** The check as `inside` reads it: who opened it (Esc: a second Esc is "… anyway"), and whether it's held. */
export type CheckIn = Pick<Check, 'step' | 'items' | 'at'> & Partial<Pick<Check, 'openedBy' | 'held'>>;

/**
 * What `k` does in `check` at `now`. Held (the controls hidden in one window), a key that would go on "anyway" with a
 * score effect still to do only pulses the pill: H shows the check, and only its buttons go on without it.
 */
export function inside(k: KeyIn, check: CheckIn, now: number): Inside {
  const r = insideNow(k, check, now);
  return check.held && r.do === 'anyway' && todo(check.items).some((i) => i.hold) ? { do: 'flash' } : r;
}

function insideNow(k: KeyIn, check: CheckIn, now: number): Inside {
  if (k.repeat) return { do: 'ignore' };
  const key = k.key.length === 1 ? k.key.toLowerCase() : k.key;
  if (k.ctrl) return key === 'z' || key === 'y' ? { do: 'leave' } : { do: 'ignore' };
  // Esc is harmless: never held back. (In a check Esc opened, Esc again is its "… anyway": through the guard, as N.)
  const escAgain = key === 'Escape' && !k.shift && check.openedBy === 'esc';
  if (key === 'Escape' && !k.shift && !escAgain) return { do: 'notyet' };
  if (key === 'Tab') return { do: 'native' };
  if (now - check.at < CHECK_GUARD_MS) {
    const then = inside(k, check, check.at + CHECK_GUARD_MS);
    return then.do === 'quick' || then.do === 'anyway' || then.do === 'step' ? { do: 'swallow', then } : { do: 'ignore' };
  }
  const left = todo(check.items);
  const nothing = !left.length;
  const must = left.some((i) => i.must);
  const enter = enterQuick(check.items);
  switch (key) {
    case 'Enter': {
      if (k.shift) return pressed(byKey(check.items, '⇧⏎')) ?? { do: 'flash', say: left[0]?.enterSay ?? 'Shift+Enter: nothing to take here' };
      // (Nothing left once a number key picked someone, the buzzers never opened or a tie: "2, Enter" awards Bob, as
      // outside, never 👁 Reveal answer. N, R and a click still take the step.)
      if (nothing) return k.awards && !check.step.enterIsNext ? { do: 'leave' } : { do: 'step' };
      if (enter) return { do: 'quick', quick: enter };
      return { do: 'flash', say: left[0]?.enterSay ?? `Click a button in the check, or Esc` };
    }
    case 'n':
      if (k.shift) return { do: 'ignore' };
      if (nothing) return { do: 'step' };
      if (must) return { do: 'flash', say: 'This must be done first: use a button in the check, or Esc' };
      if (check.step.reveals) return { do: 'flash', say: `${enter ? `Enter: ${enter.label} · ` : ''}R: ${anywayLabel(check)}` };
      return { do: 'anyway' };
    case 'r':
      if (!check.step.reveals || must) return { do: 'flash', say: 'R: answer the check first, or Esc' };
      return nothing ? { do: 'step' } : { do: 'anyway' };
    case 'Escape':
      // (Opened by Esc: "… without it", or with nothing left, the step.)
      if (escAgain) return nothing ? { do: 'step' } : must ? { do: 'flash', say: 'This must be done first: use a button in the check' } : { do: 'anyway' };
      // (Shift+Esc: ↩ Put back where the check offers it, else as outside.)
      return pressed(byKey(check.items, '⇧Esc')) ?? { do: 'leave' };
    case 't':
      return pressed(byKey(check.items, k.shift ? '⇧T' : 'T')) ?? { do: 'ignore' };
    case 'w':
    case 'd':
    case 'u':
    case 'o':
    case 'c':
    case 'x':
      return pressed(byKey(check.items, key.toUpperCase())) ?? { do: 'ignore' };
    case 'k':
    case 'b':
    case 'm':
    case 'f':
    case ' ':
    case 'ArrowLeft':
    case 'ArrowRight':
      return { do: 'pass' };
    case '?':
    case 'l':
    case 'a':
    case 'h':
      return { do: 'leave' };
  }
  // A player's number: a fix that closes the check and wears it as its key cap presses (a tie's “Ann answers 1”, a
  // steal's, a partner's), as its cap says; else as outside, the check staying open.
  if (/^[0-9]$/.test(key)) {
    const q = byKey(check.items, key);
    return q?.then === 'close' ? { do: 'quick', quick: q } : { do: 'pass' };
  }
  return { do: 'ignore' };
}

/** A fix to press, if any. */
const pressed = (q: Quick | null): Inside | null => (q ? { do: 'quick', quick: q } : null);

/**
 * Esc right after Not yet (or another Esc) does nothing: a bounced Esc never closes the clue. `otherAt`: when the host
 * last pressed another key or clicked; once they have since Not yet, the Esc is theirs (Esc, Enter for ✔ Judge all,
 * then Esc back to the board is no bounce, however quick).
 */
export const escBounce = (notYetAt: number, now: number, otherAt = 0): boolean => now - notYetAt < CHECK_GUARD_MS && otherAt <= notYetAt;

/** What the swallowed press would have done, in the status line's words ("N again: ▦ Done anyway: no points"). */
export function swallowSay(k: KeyIn, then: Inside, check: Pick<Check, 'step' | 'items'>): string {
  const what = then.do === 'quick' ? then.quick.label : then.do === 'anyway' ? anywayLabel(check) : check.step.verb.label;
  const key = k.key === 'Enter' ? (k.shift ? 'Shift+Enter' : 'Enter') : k.key === 'Escape' ? 'Esc' : k.key.length === 1 ? k.key.toUpperCase() : k.key;
  return `${key} again: ${what}`;
}

/** What the host panel gets from Play: the blue button's step, the open check, and what its buttons do. */
export type GoPanel = {
  /** The blue button's step (null: none now). */
  step: Step | null;
  check: Check | null;
  /** What's left first, for the blue button's tooltip ("first: Ann has no points…"). */
  first: string | null;
  /** The box button that wears the ring (none while the check is open: its strongest button has it). */
  ring: string | null;
  /** A press the guard held back: the words of what it will press. */
  lit: string | null;
  /** Goes up to flash the check. */
  flash: number;
  /** The blue button clicked (`shift`: with Shift, going on without asking), or Enter (or N) where it's Next (a wager box). */
  main: (source: 'main' | 'shift' | 'enter' | 'n') => void;
  /** The clue's row's ▦ Done ▶ board (a skip, while the blue button is 👁 Reveal answer). */
  flowDone: () => void;
  quick: (q: Quick) => void;
  anyway: () => void;
  /** "✓ Nothing left": its step. */
  takeStep: () => void;
  notYet: () => void;
  quiet: (kind: QuietKind) => void;
  /** A press in the panel outside the check: it closes as Not yet first. */
  away: () => void;
  /** A click on its empty parts: it only flashes. */
  flashIt: () => void;
};
