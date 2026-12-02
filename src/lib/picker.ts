// Who picks the next tile (Forge Phase 1): a board round's picker policy, the seat order, and who picks once a clue
// closes. Pure functions over Game and Session, unit-tested in picker.test.ts; play asks here (nothing else decides).
import type { Game, Id, PickerPolicy, Session } from './model';

/**
 * Round `roundIdx`'s picker policy: its own (a board's `picker`), else as the game's "Scorer picks next"
 * (pickerFollowsAward, on unless it says false) has it: the scorer picks ('award'), or the pick stays put ('stay').
 */
export function pickerPolicy(game: Game, roundIdx: number): PickerPolicy {
  const r = game.rounds[roundIdx];
  const own = r?.mode === 'board' ? r.picker : undefined;
  return own ?? (game.settings.pickerFollowsAward !== false ? 'award' : 'stay');
}

/** The seats in turn order: the players (a team is one seat) as they're listed. */
export const turnOrderOf = (session: Pick<Session, 'players'>): Id[] => session.players.map((p) => p.id);

/** The seat after `current` in `order`, wrapping round; the first seat when `current` isn't one (or there's none). */
export function nextInTurn(order: readonly Id[], current: Id | null | undefined): Id | undefined {
  if (!order.length) return undefined;
  const i = current ? order.indexOf(current) : -1;
  return order[(i + 1) % order.length];
}

/** A right answer takes the pick in round `roundIdx` ('award', and 'alternate', where the scorer picks). */
export function awardMovesPicker(game: Game, roundIdx: number): boolean {
  const p = pickerPolicy(game, roundIdx);
  return p === 'award' || p === 'alternate';
}

/**
 * Who picks once the open clue closes (`anyRight`: someone got it right on it). 'seat': the seat after whoever picked
 * this tile (Session.tilePicker; in an older save, the picker now). 'alternate': the scorer picks (the award moved the
 * pick already), and when nobody got it right, the seat after whoever picked it. 'award' and 'stay': the picker now.
 * Whoever picked it gone (removePlayer passed the pick on to the seat after them): the picker now, so no seat is skipped.
 */
export function pickerAfterClose(
  game: Game,
  session: Pick<Session, 'players' | 'currentRound' | 'currentPickerId' | 'tilePicker'>,
  anyRight: boolean,
): Id | undefined {
  const policy = pickerPolicy(game, session.currentRound);
  if (policy !== 'seat' && !(policy === 'alternate' && !anyRight)) return session.currentPickerId;
  const order = turnOrderOf(session);
  // (Whoever picked it left while it was open: their leaving passed the pick to the seat after them already.)
  if (session.tilePicker && !order.includes(session.tilePicker)) return session.currentPickerId;
  return nextInTurn(order, session.tilePicker ?? session.currentPickerId);
}

/** Who picks first in round `roundIdx` when its policy says so (the first seat, in a 'seat' round), else nobody yet. */
export function firstPicker(game: Game, session: Pick<Session, 'players'>, roundIdx: number): Id | undefined {
  return pickerPolicy(game, roundIdx) === 'seat' ? turnOrderOf(session)[0] : undefined;
}

/**
 * The host panel's line for the picker and the rule: "Ann picks" (the scorer picks next, as ever), "Ann picks (keeps the
 * pick)", "Ann picks (in seat order: Bob next)", "Ann picks (a right answer takes the pick, else Bob)". Null with no picker.
 */
export function pickerSays(game: Game, session: Pick<Session, 'players' | 'currentRound' | 'currentPickerId'>): string | null {
  const id = session.currentPickerId;
  const name = session.players.find((p) => p.id === id)?.name;
  if (!name) return null;
  const next = session.players.find((p) => p.id === nextInTurn(turnOrderOf(session), id))?.name;
  const policy = pickerPolicy(game, session.currentRound);
  if (policy === 'stay') return `${name} picks (keeps the pick)`;
  if (policy === 'seat') return `${name} picks (in seat order${next && next !== name ? `: ${next} next` : ''})`;
  if (policy === 'alternate') return `${name} picks (a right answer takes the pick${next && next !== name ? `, else ${next}` : ''})`;
  return `${name} picks`;
}
