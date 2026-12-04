// A score typed by the host ("1,000", "$500", "500 pts"): one rule for the host panel's score chip, its strip's
// "Ann’s score:" question (✎ Set the score… on a player's menu) and 👥 Players' score chip.
import { toast } from '../../lib/app.svelte';
import { announce } from '../../lib/announce';
import { formatPoints, typedPoints, type Session } from '../../lib/model';
import { setScore } from '../../lib/session';

/**
 * Sets player `id`'s score to what was typed (nothing typed: left as it was). False when it isn't a number: it says so
 * ("“x” isn’t a number: type one, like 1500") and the box should stay open.
 */
export function setTypedScore(session: Session, id: string, value: string, sym: string): boolean {
  if (value.trim() === '') return true;
  // (Whole points, within what reads on screen: "1,000", "$500" or "500 pts" read too.)
  const n = typedPoints(value);
  if (n === null) {
    toast(`“${value.trim()}” isn’t a number: type one, like 1500`);
    return false;
  }
  setScore(session, id, n);
  announce(`${session.players.find((p) => p.id === id)?.name ?? 'Player'} now ${formatPoints(n, sym)}`);
  return true;
}
