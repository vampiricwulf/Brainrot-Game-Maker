// The host panel's status line in one window (on stream): when a question's 📝 host notes may show there.

import type { Session } from '../../lib/model';

/**
 * In one window the status line shows a question's 📝 host notes, which viewers can read. While the players are writing
 * their answers (a ✍ clue where everyone answers on their phone, `everyone`; the Final), the notes wait until the
 * answer is up: they may give it away. A buzz-in clue's show at once (hosts judge by them: "accept X too"), as slides'
 * and the tiebreaker's do (the panel decides those itself). Not the Final's on its title card (`session.intro`).
 */
export function notesShowNow(session: Session, everyone: boolean): boolean {
  if (session.phase === 'clue') return !everyone || !!session.revealed;
  if (session.phase === 'final') return !session.intro && (session.finalStep === 'answer' || session.finalStep === 'reveal');
  return true;
}
