import type { Session } from '../../lib/model';
import { askedUp } from '../../lib/session';

/**
 * Where a countdown fits, the status line has ⏱️ (Start, its seconds box): a clue (a Daily Double's, a partner clue's
 * too), the Final's wagers (phones show the time over the wager box) and question, the tiebreaker, a board game's turns
 * and a question pop-up (in an RPG round too). Elsewhere (a round's title card, the board, a slides round, even with a
 * pop-up up, an RPG round, Game over) the line is for what to do next: T and the stage menu still start one, and while
 * one is up (`timerUp`) its ⏱️ is there to pause or put it away.
 */
export function clockFits(session: Pick<Session, 'phase' | 'intro' | 'finalStep' | 'asked' | 'currentRound'>, timerUp: boolean): boolean {
  if (timerUp) return true;
  if (session.intro || session.phase === 'slides') return false;
  return (
    session.phase === 'clue' ||
    session.phase === 'tiebreaker' ||
    session.phase === 'boardgame' ||
    (session.phase === 'final' && (session.finalStep === 'wagers' || session.finalStep === 'question')) ||
    !!askedUp(session)
  );
}
