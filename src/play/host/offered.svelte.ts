// 🤫 Cards that actions offered (partner-clues spec §12.1, §12.2): an RPG object's, an item's, a wheel slice's, a die
// face's or a board space's 🤫 Send a card button ran, and the host panel asks who gets the card. Nothing goes to a phone
// until the host presses 📤 Send on the offer. Kept here, on the host's computer only: never in the session or the live
// state, which the audience and scores windows get.
import type { CardOffer, ScoreOffer } from '../../lib/actions';
import type { Action, BoardGameState, Game, Id, Session } from '../../lib/model';
import { cardDeltas, pickedFor } from '../../lib/overlay';
import { applyAction } from '../../lib/tools';

export interface OpenOffer extends CardOffer {
  key: number;
  /** The round it was offered in: it's dropped when the round changes. */
  round: number;
  /**
   * What offered it, as a place in the panel (a board game's landing box 'land', a space's card 'space:<id>', a zone's
   * card 'zone:<id>', the row of a zone's buttons on the turn of a player in it 'zone-turn', an RPG object's card
   * 'object:<id>', the tool on the stage 'tool'): it shows under that while it's on screen, else at the top of the panel
   * with the rest.
   */
  at?: string;
}

/** At most this many wait at once (the oldest goes). */
const MAX_OFFERS = 4;
let next = 1;

export const cardOffers = $state<{ list: OpenOffer[] }>({ list: [] });

/** An action's card, offered in the host panel (RunContext.offerCard), under `at` (see OpenOffer). */
export function offerCard(offer: CardOffer, round: number, at?: string): void {
  cardOffers.list = [...cardOffers.list, { ...offer, key: next++, round, ...(at ? { at } : {}) }].slice(-MAX_OFFERS);
}

/** RunContext.offerCard for a button run now: its card is offered in the round being played, under `at`. */
export const offerIn =
  (session: Pick<Session, 'currentRound'>, at?: string) =>
  (offer: CardOffer): void =>
    offerCard(offer, session.currentRound, at);

/** The places in the panel showing their own offers now (how many of each: a CardOffers with `at` is on screen). */
const offerPlaces = $state<Record<string, number>>({});

/** A place shows its own offers (from a CardOffers with `at`): returns what takes it away again. */
export function showPlace(at: string): () => void {
  offerPlaces[at] = (offerPlaces[at] ?? 0) + 1;
  return () => {
    offerPlaces[at] = (offerPlaces[at] ?? 1) - 1;
    if (offerPlaces[at] <= 0) delete offerPlaces[at];
  };
}

/** Where an offer shows: under its place while that's on screen ('placed'), else with the rest ('top'). */
export const offerShownAt = (o: Pick<OpenOffer, 'at'>, places: Record<string, number> = offerPlaces): 'placed' | 'top' =>
  o.at && (places[o.at] ?? 0) > 0 ? 'placed' : 'top';

/** What a CardOffers at `at` lists in this round: the offers made there, or (none) the rest, shown at the top. */
export const offersAt = (round: number, at?: string): OpenOffer[] =>
  cardOffers.list.filter((o) => o.round === round && (at ? o.at === at : offerShownAt(o) === 'top'));

/** Offers that have come into view once (a new one takes the keys; one moving to another place doesn't). */
export const arrived = new Set<number>();

/** Sent or skipped: the offer goes. */
export function dropOffer(key: number): void {
  cardOffers.list = cardOffers.list.filter((o) => o.key !== key);
}

/** Offers made in another round go (the round changed); none at all with no round (play ended). The kept row and the waiting score cards too. */
export function dropOffersBut(round: number | null): void {
  if (cardOffers.list.some((o) => o.round !== round)) cardOffers.list = cardOffers.list.filter((o) => o.round === round);
  if (scoreWaits.list.some((o) => o.round !== round)) scoreWaits.list = scoreWaits.list.filter((o) => o.round === round);
  if (keptRow.now && keptRow.now.round !== round) dropKeptRow();
}

/**
 * A 💯 Change the score button's card, waiting under what ran it (MERGES-3-SPEC §S.3): a Score with "Host confirms as a
 * card", or a kind (steal, swap, set, multiply), pressed in a list other than a wheel slice's or a die face's. The host
 * picks who it's for (and from whom) on it, then Confirms or Skips. Kept here, on the host's computer only, as the 🤫
 * offers are: gone on a reload or a round change (pressing the button again brings it back).
 */
export interface WaitingScore extends ScoreOffer {
  key: number;
  /** The round it was put up in. */
  round: number;
  /** Where it waits, as a 🤫 offer's `at` (none: the top of the panel, a token's ▶ Spend's). */
  at?: string;
  /** Who it steals from or swaps with, once picked. */
  source?: Id;
  /** Confirmed: the score step it made. An Undo of that step brings the card back, as a wheel's does. */
  done?: string;
  /**
   * A landing's card with no step of its own: the landing it belongs to (the board's `last.id`, offersIn). It's up while
   * that landing is still the board's last move or one the same turn's later moves carry on (`last.was`: a Back 1, a second
   * Move): an Undo of the move takes it off, a Redo brings it back.
   */
  land?: string;
}

/** The score cards waiting (at most MAX_OFFERS: see offerScore). */
export const scoreWaits = $state<{ list: WaitingScore[] }>({ list: [] });

/**
 * A score card put up under `at` (RunContext.offerScore). Pressing a button whose card already waits there replaces that
 * card, never stacks a second; but a ▶ Spend's card (at the top, with its step) is its own: each Spend cost a token, so a
 * second Spend of the same token, by anyone, adds a card. At most MAX_OFFERS are kept: one that isn't up (confirmed, or
 * its step undone: kept for an Undo or a Redo) goes first, else the oldest.
 */
export function offerScore(
  offer: ScoreOffer & Pick<WaitingScore, 'land'>,
  session: Pick<Session, 'currentRound' | 'actionLog' | 'scoreLog' | 'boardgames'>,
  at?: string,
): void {
  const round = session.currentRound;
  // (Who it's for starts as whoever set it off; a swap is with one of them.)
  const targets = offer.action.kind === 'swapScores' ? offer.targets.slice(0, 1) : [...offer.targets];
  const list = scoreWaits.list.filter((o) => !(o.button === offer.button && o.at === at && o.round === round && (!!at || o.step === offer.step)));
  // (The limit is on the cards that wait: one not up goes before one the host can see.)
  while (list.length >= MAX_OFFERS) {
    const i = list.findIndex((o) => !scoreUp(o, session));
    list.splice(i < 0 ? 0 : i, 1);
  }
  scoreWaits.list = [...list, { ...offer, targets, key: next++, round, ...(at ? { at } : {}) }];
}

/**
 * A run's 🤫 offers and score cards, under `at` in the round being played (RunContext.offerCard and offerScore). A
 * landing's card with no step of its own (a button pressed alone, a ▶ Run all that did nothing else) belongs to the move
 * that landed (`bs`'s last move, read when it's put up), whatever was pressed between: an Undo of the move takes the card
 * off, a Redo brings it back (WaitingScore.land).
 */
export const offersIn = (
  session: Pick<Session, 'currentRound' | 'actionLog' | 'scoreLog' | 'boardgames'>,
  at?: string,
  bs?: Pick<BoardGameState, 'last'>,
): { offerCard: (o: CardOffer) => void; offerScore: (o: ScoreOffer) => void } => ({
  offerCard: offerIn(session, at),
  offerScore: (o: ScoreOffer) => {
    const land = at === 'land' && !o.step ? bs?.last?.id : undefined;
    offerScore(land ? { ...o, land } : o, session, at);
  },
});

/**
 * Whether a waiting card is up: its step (a ▶ Spend, a landing's ▶ Run all) is in the log, and the landing it belongs to
 * (`land`) is still a board's last move or one of the turn's carried on in it (`was`: a player moving again in the turn
 * doesn't take it off; an Undo of either takes the card off, a Redo brings it back), and it isn't confirmed (or its score
 * step was undone).
 */
export const scoreUp = (o: WaitingScore, session: Pick<Session, 'actionLog' | 'scoreLog' | 'boardgames'>): boolean =>
  (!o.step || !!session.actionLog?.some((e) => e.id === o.step)) &&
  (!o.land || Object.values(session.boardgames ?? {}).some((b) => b?.last?.id === o.land || !!b?.last?.was?.includes(o.land!))) &&
  (!o.done || !session.scoreLog.some((e) => e.batchId === o.done && !e.undone));

/** The score cards a CardOffers at `at` draws in this round: those put up there, or (none) the rest, at the top. */
export const scoresAt = (session: Pick<Session, 'currentRound' | 'actionLog' | 'scoreLog' | 'boardgames'>, at?: string): WaitingScore[] =>
  scoreWaits.list.filter((o) => o.round === session.currentRound && (at ? o.at === at : offerShownAt(o) === 'top') && scoreUp(o, session));

/** The host picks who a waiting card is for (`id` on or off), or who it steals from or swaps with (`source`). */
export function pickScore(key: number, id: Id, source = false): void {
  const o = scoreWaits.list.find((x) => x.key === key);
  if (!o) return;
  const d = pickedFor(o.action, o, id, source);
  o.targets = d.targets;
  if (d.source) o.source = d.source;
}

/** What a waiting card would change now (player → points), and whether it can be given. */
export const scoreNow = (session: Session, o: WaitingScore): { deltas: Record<Id, number>; ready: boolean } => cardDeltas(session, o.action, o);

/**
 * Confirm a waiting card: one score step for the whole change, exact (it can go below 0: a Bankrupt or a swap works), its
 * reason the button's words, and in one window its quiet words (a secret space, a 🔒 token, a hidden object). Returns the
 * step, or null (not ready, or gone).
 */
export function confirmScore(game: Game, session: Session, key: number): string | null {
  const o = scoreWaits.list.find((x) => x.key === key);
  if (!o || !scoreUp(o, session) || !scoreNow(session, o).ready) return null;
  const batch = applyAction(session, game, o.action, o.targets, o.source, o.reason);
  if (o.quiet && o.quiet !== o.reason) for (const e of session.scoreLog) if (e.batchId === batch) e.quiet = o.quiet;
  o.done = batch;
  return batch;
}

/** Skip a waiting card: it goes, and nothing changes (no step). */
export function skipScore(key: number): void {
  scoreWaits.list = scoreWaits.list.filter((o) => o.key !== key);
}

/** The turn a landing's score cards (at 'land') were put up in: another turn, and they go (followKeptRow). */
let landTurn: string | null = null;

/**
 * A wheel's or dice's buttons kept once a slice's (or a face's) ↔ Move put the tool away (MERGES-3-SPEC §B.5): the
 * other buttons it showed, each set under what it came to ("From Chance → Back 3:"), for the player the spin was for.
 * They wait in a row under the landing box until Next turn ▶, the next spin or a round change. Kept here, on the host's
 * computer only, as the offers are.
 */
export interface KeptRow {
  /** Each slice's or face's buttons, by what it came to ("Chance → Back 3"), as the tool's box named it. */
  rows: { from: string; actions: Action[] }[];
  /** Who the spin was for (spinFor): the buttons are for them, as in the tool's box. */
  chosen: string[];
  /** The round it was kept in. */
  round: number;
  /** The board game's turn it was kept in (`turn.turns`): another turn and it goes. */
  turn: string;
}

export const keptRow = $state<{ now: KeptRow | null }>({ now: null });

/** Keep a tool's other buttons under the landing box (one row at a time: a newer one replaces it). Rows with none go. */
export function keepRow(row: KeptRow): void {
  const rows = row.rows.filter((r) => r.actions.length);
  keptRow.now = rows.length ? { ...row, rows } : null;
}

/** The kept row goes (Next turn ▶, the next spin, a round change). */
export function dropKeptRow(): void {
  keptRow.now = null;
}

/**
 * The kept row follows the board: it goes once the turn is another (`turn`, as KeptRow has it) or a wheel or dice is up
 * again (`tool`: the next spin or roll, the board's own included). A landing's waiting score cards go at another turn.
 */
export function followKeptRow(turn: string, tool: boolean): void {
  if (keptRow.now && (tool || keptRow.now.turn !== turn)) dropKeptRow();
  // (A landing's score cards are that landing's: the next turn's check never asks about an older one. MERGES-3-SPEC §S.5.)
  if (landTurn !== null && landTurn !== turn && scoreWaits.list.some((o) => o.at === 'land')) scoreWaits.list = scoreWaits.list.filter((o) => o.at !== 'land');
  landTurn = turn;
}
