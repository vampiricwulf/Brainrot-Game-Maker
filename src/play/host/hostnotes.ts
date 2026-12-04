// The host panel's status line in one window (on stream): when a question's 📝 host notes may show there.

import type { AskedQuestion, Session } from '../../lib/model';

/** A question's moment, as its notes' rule reads it. */
export interface NotesMoment {
  /** Its players are typing their answers (on their phones). */
  typing: boolean;
  /** Its answer is up. */
  answerUp: boolean;
  /** Its title card is up (the Final's: viewers don't see the category yet). */
  titleCard?: boolean;
}

/**
 * In one window the status line shows a question's 📝 host notes, which viewers can read. One rule for every Question
 * (a tile, the tiebreaker, a question pop-up, the Final): while its players are typing their answers the notes wait
 * until the answer is up, as they may give it away; otherwise they show at once (hosts judge by them: "accept X too").
 * Never on a title card.
 */
export function notesShowNow(q: NotesMoment): boolean {
  return !q.titleCard && (!q.typing || q.answerUp);
}

/** An open clue's (`everyone`: a ✍ clue on the phones). */
export const clueNotes = (session: Session, everyone: boolean): NotesMoment => ({ typing: everyone, answerUp: !!session.revealed });

/** The Final's: its players always write theirs (on paper or on their phones), so the notes wait for the answer. */
export const finalNotes = (session: Session): NotesMoment => ({
  typing: true,
  answerUp: session.finalStep === 'answer' || session.finalStep === 'reveal',
  titleCard: !!session.intro,
});

/** A question pop-up's (`typed`: its ✍ answers are on the phones). */
export const askedNotes = (a: AskedQuestion, typed: boolean): NotesMoment => ({ typing: typed, answerUp: !!a.revealed });

/** The tiebreaker's (`typed`: the tied type theirs on their phones). */
export const tiebreakerNotes = (session: Session, typed: boolean): NotesMoment => ({ typing: typed, answerUp: !!session.tiebreakerRevealed });
