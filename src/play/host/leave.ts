/**
 * Leaving a round early (RoundNav's ▶ and its Go to round list): the panel's strip question, its text and its two
 * answers. The answer names where it goes, as the blue button does: Next: <round> ▶ for the next round (picked in the
 * list too), 🏆 Results ▶ after the last, and Go to <round> ▶ only for a jump to another round. Only names: safe on
 * stream.
 */
import { VERBS } from './verbs';

export type LeaveAsk = {
  /** A board round (it counts its clues left). */
  board: boolean;
  /** Its clues not played yet (a board). */
  left: number;
  /** The round being left, by its name. */
  here: string;
  /** Where it goes: a round's name, or null for the results (no round after this one). */
  to: string | null;
  /** That round is the next one (RoundNav's ▶, or the next round picked in the list), not a jump. */
  next: boolean;
};

/** (No full stop after a name that ends in its own: "left in Jeopardy! Go on to …".) */
const stop = (name: string): string => (/[.!?]$/.test(name) ? name : `${name}.`);

/** The strip's question for leaving a round early: { text, ok, cancel }. */
export function leaveAsk(a: LeaveAsk): { text: string; ok: string; cancel: string } {
  const ok = a.to === null ? VERBS.results.label : a.next ? VERBS.nextNamed(a.to).label : VERBS.goToRound(a.to).label;
  const lefts = `${a.left} clue${a.left === 1 ? ' is' : 's are'} left`;
  let text: string;
  if (a.board && !a.left) text = `Go to ${a.to ?? 'the results'}?`;
  else if (a.board)
    text = a.to === null ? `Go to the results now? ${lefts} in ${stop(a.here)}` : `${lefts} in ${stop(a.here)} ${a.next ? 'Go on to' : 'Go to'} ${a.to}?`;
  else text = `Leave ${a.here} for ${a.to ?? 'the results'}?`;
  return { text, ok, cancel: a.board && !a.left ? 'Stay' : VERBS.keepPlaying.label };
}
