// Game over › ▶ Next game… (EndControls): Play hands the way there down through the host panel by context. And what
// 🚪 Exit does with the game it leaves (App's exitPlay), which at the end of the show keeps the results as Next game does.

import type { Session } from '../../lib/model';

/** The context key: its value is the function that leaves for the next game (none in a player-only file). */
export const NEXT_GAME = Symbol('next-game');

/**
 * What leaving a game (🚪 Exit) does with it: at the end of the show its results stay viewable from the editor
 * (`'results'`: "🏁 Finished game: … View results", as ▶ Next game… leaves them; only that line's Discard throws them
 * away); mid-game, Keep & leave keeps it to resume (`'kept'`) and Discard & leave throws it away (`'gone'`).
 */
export function exitKeeps(phase: Session['phase'], keep: boolean): 'results' | 'kept' | 'gone' {
  if (phase === 'end') return 'results';
  return keep ? 'kept' : 'gone';
}

/** 🚪 Exit's question on the results screen (nothing is lost: not in red). */
export const LEAVE_RESULTS = 'Leave the results? They stay in the editor (🏁 Finished game › View results)';

/** The same in a player-only file, which has no editor: the results wait on its start screen until New game. */
export const LEAVE_RESULTS_HERE = 'Leave the results? They stay here (View results) until you press New game';

/** 🚪 Exit's question on the results screen, for this copy: `playerOnly` (an exported player-only file) or not. */
export function leaveResultsAsk(playerOnly: boolean): string {
  return playerOnly ? LEAVE_RESULTS_HERE : LEAVE_RESULTS;
}
