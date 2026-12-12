// Who's up: one set of verbs over the board's picker and a board game's turn (picker.ts reads who it is). Each verb goes
// to the store the round has: ★ the picker on a board (and in every round that isn't a board game), 🎲 the turn in a
// board game. The two stores stay apart; P in a board game never writes the picker. Unit-tested with a fake host.
import type { Game, Id, Session } from '../lib/model';
import { upKind } from '../lib/picker';
import { START_FIRST } from './rpg/hostops';
import { FLOW } from './host/verbs';

/** What the verbs do on the game screen (each a step there). */
export interface UpHost {
  game: Game;
  session: Session;
  /** ★ Make them the picker (`how`: said after it in the log: " (roll-off)"). */
  setPicker: (id: Id, how?: string) => void;
  /** 🎲 Make it their turn. */
  setTurn: (id: Id) => void;
  /** ★ Next seat picks (Shift+P on a board, with its own hint in seat order on a clue). */
  nextPicker: () => void;
  /** Next turn ▶ through the check, as N (skips, 🔁 Roll again, the turn not played yet). */
  nextTurn: () => void;
  /** The blue button's step now: Shift+P is Next turn ▶ only while it is (`'turn'`, and its words say so). */
  mainId?: string;
  /** The blue button's words: a landing that owes only instant things is a `'turn'` step too (“▶ Coin: Coins +2 ▶ next turn”). */
  mainLabel?: string;
  /** ✎ Edit board is open (no blue button then). */
  editing?: boolean;
  /** 🏁 Everyone (or `ids`) rolls for who's up. */
  rolloff: (ids: Id[]) => void;
  hint: (msg: string) => void;
  announce: (msg: string) => void;
}

const nameOf = (session: Pick<Session, 'players'>, id: Id) => session.players.find((p) => p.id === id)?.name ?? '?';

/** What an announcement says once a player is up: "Ann picks next" on a board, "Ann’s turn" in a board game. */
export function upWords(game: Game, session: Pick<Session, 'phase' | 'currentRound' | 'players'>, id: Id): string {
  return upKind(game, session) === 'turn' ? `${nameOf(session, id)}’s turn` : `${nameOf(session, id)} picks next`;
}

/**
 * Make a player up (P then their number): ★ the picker, or 🎲 their turn in a board game, said aloud. Under a board
 * game's title card it waits, as ▶ Move does; with a tool up or ✎ Edit board open the turn changes anyway, as a click on
 * their name in the turn order does. `rolled`: a roll-off's winner, which goes in at once (the roll said who won),
 * logged "Ann picks next (roll-off)" on a board.
 */
export function makeUp(h: UpHost, id: Id, rolled = false): void {
  if (!h.session.players.some((p) => p.id === id)) return;
  if (upKind(h.game, h.session) === 'turn') {
    if (h.session.intro && !rolled) return h.hint(START_FIRST);
    h.setTurn(id);
  } else h.setPicker(id, rolled ? ' (roll-off)' : '');
  if (!rolled) h.announce(upWords(h.game, h.session, id));
}

/**
 * The 🎯 Pick a player wheel's ★ Make Ann the picker / 🎲 Make it their turn: P then their number's makeUp (under a
 * board game's title card it waits, and it's said aloud), from a box with no Next or roll-off of its own.
 */
export function wheelUp(h: Pick<UpHost, 'game' | 'session' | 'setPicker' | 'setTurn' | 'hint' | 'announce'>, id: Id): void {
  makeUp({ ...h, nextPicker: () => {}, nextTurn: () => {}, rolloff: () => {} }, id);
}

/**
 * Shift+P: pass who's up on. On a board, ★ the next seat picks. In a board game, Next turn ▶ through its check, but only
 * while the blue button is Next turn ▶: a wheel, dice or pop-up up, the round's title card, ✎ Edit board and a turn not
 * played yet (🎲 Roll ▶, ▶ Move…) each say where N goes instead.
 */
export function passUp(h: UpHost): void {
  if (upKind(h.game, h.session) === 'pick') return h.nextPicker();
  if (h.mainId === 'tool' || h.mainId === 'popreveal') return h.hint('A wheel, dice or pop-up is up: N goes on from it');
  if (h.session.intro) return h.hint('The round hasn’t started: N starts it');
  if (h.editing) return h.hint('✎ Edit board is open: Esc to play');
  if (h.mainId === 'turn' && h.mainLabel === FLOW.nextTurn.label) return h.nextTurn();
  // (The turn not played, or its space's actions not run: the blue button walks it, HOST-UX-SPEC 3.2; Skip beside it
  // passes it. Shift+P never runs a space.)
  if (h.mainId === 'turnstep' || h.mainId === 'turn') return h.hint('The turn isn’t played yet: N presses the blue button, or click Skip beside it');
}

/** O (and the turn menu's 🏁 Roll-off: who goes first): everyone rolls; the highest is up (makeUp, once it lands). */
export function rollUp(h: UpHost, ids: Id[] = h.session.players.map((p) => p.id)): void {
  h.rolloff(ids);
}
