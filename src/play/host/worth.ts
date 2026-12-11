// The open tile's value hidden in play, in one window (the host panel is on stream): what masks the panel's amounts. It
// masks the tile's value and nothing else: never a question pop-up's worth, a Daily Double's wager, nor a number the host
// typed. (docs/JUST-SLIDES-SPEC.md, H.4)
import type { Game, Session } from '../../lib/model';
import { askedUp, currentClueInfo } from '../../lib/session';
import { valueHidden } from '../../lib/hidden';

/**
 * One window, a tile open and its value hidden from viewers now. Not at a Daily Double's question: what's played for
 * there is the wager, which viewers heard.
 */
export function tileWorthHidden(game: Game, session: Session, dual: boolean): boolean {
  if (dual || session.phase !== 'clue' || session.dd?.stage === 'question') return false;
  const info = currentClueInfo(session, game);
  return !!info && valueHidden(session, info.round.id, info.clue);
}

/** What's given at the tile's own value (a chip's ✔ / ✘) is masked: not under a question pop-up, judged at its own worth. */
export const worthHidden = (game: Game, session: Session, dual: boolean): boolean => !askedUp(session) && tileWorthHidden(game, session, dual);

/**
 * What goes by the Amount box is masked: its number is the tile's value (`own`: it's a number of its own, typed by the
 * host or a question pop-up's worth). Under a pop-up an empty box is no value at all.
 */
export const amountHidden = (game: Game, session: Session, dual: boolean, amount: number | null, own: boolean): boolean =>
  !own && !(amount === null && askedUp(session)) && tileWorthHidden(game, session, dual);
