// 📋 Copy question and 📋 Paste question, for every place they're offered: a tile's editor, a Final's, the tiebreaker's,
// and "Use as the Final's question" in a tile's menu. What a question is and what a paste keeps: lib/questioncopy.ts.
import { app, editedGame, toast } from '../../lib/app.svelte';
import { clipboard, holdClue } from '../../lib/clipboard.svelte';
import { step, type StepOptions } from '../../lib/history.svelte';
import { followClueText } from '../../lib/cluetext';
import type { Clue, FinalRound, Tiebreaker } from '../../lib/model';
import type { Place } from '../../lib/nav.svelte';
import { pastedWords, pasteQuestion, pasteRefused, questionAsClue, questionHasContent, type QuestionHome } from '../../lib/questioncopy';
import { addCopied } from '../../lib/roundcopy';

/** A home: what it is, what holds the question, and its name ("Memes $400", "Final Jeopardy!", "the tiebreaker"). */
export type Home = { name: string } & (
  | { home: 'tile'; holder: Clue }
  | { home: 'final'; holder: FinalRound }
  | { home: 'tiebreaker'; holder: Tiebreaker }
  /** (One of the two, as their shared editor has it.) */
  | { home: Exclude<QuestionHome, 'tile'>; holder: FinalRound | Tiebreaker }
);

/** A question is copied to paste (an ⬚ Empty tile copied whole has none). */
export const questionCopied = (): boolean => !!clipboard.clue && !clipboard.clue.empty;

/**
 * 📋 Copy question: into the one copied-clue slot, so it pastes as a clue on a tile too. A tile goes whole, as its menu's
 * 📋 Copy clue; a Final's or the tiebreaker's question goes as a Standard clue.
 */
export function copyQuestion(from: Home): void {
  if (from.home === 'tile') {
    if (from.holder.empty) return void toast('Nothing on this tile to copy');
    holdClue(editedGame(), from.holder, null, from.name);
  } else holdClue(editedGame(), questionAsClue(from.holder), from.home, from.name);
  toast(`Copied the question of ${from.name}: 📋 Paste question puts it in a tile’s, a Final’s or the tiebreaker’s editor`);
}

/** What a home keeps of its own, said at the first paste since the page opened. */
const KEEPS: Record<QuestionHome, string> = {
  tile: 'its countdown and ✍ tick are the tile’s own',
  final: 'its Think time and typed tick are the Final’s own',
  tiebreaker: 'its countdown and ✍ tick are the tiebreaker’s own',
};
/** Whether a paste has said it (an object, so a test can put it back). */
export const keeps = { told: false };

/**
 * Put a question (`clue`: a tile, or a Final's or the tiebreaker's made into one, `from`) on a home as one named step:
 * one note says all it did, with Undo when there was something to replace. False when the home refuses it. `here`: it's a
 * question of this game, not the copied one, so everything it uses is here already.
 */
export function putQuestion(
  onto: Home & { place: Place; undoPlace: Place; after?: () => void },
  { clue, from, name, here }: { clue: Clue; from: 'final' | 'tiebreaker' | null; name: string; here?: boolean },
): boolean {
  const why = pasteRefused(onto.holder);
  if (why) return (toast(why), false);
  const label = `Pasted the question of ${name} onto ${onto.name}`;
  const opts: StepOptions = { place: onto.place, undoPlace: onto.undoPlace, notify: questionHasContent(onto.holder) };
  step(
    label,
    () => {
      let came = '';
      const done = pasteQuestion(onto.holder, onto.home, clue, from, (q) => {
        if (here) return q;
        // (What the five parts use comes along: this game's own where it has the same one.)
        const settled = addCopied(editedGame(), q, clipboard, { live: !!app.editGame });
        came = settled.said;
        return settled.pasted;
      });
      // (The empty answer a tile with no answer step brings is a new one: it takes the game's clue text.)
      if (done?.noAnswer) followClueText(editedGame(), [onto.holder.answerSlide]);
      onto.after?.();
      // (Filled in once it's made: the history reads it after. What changed comes first, what stays as it was last.)
      opts.said = [...(done ? pastedWords(done) : []), came, keeps.told ? '' : KEEPS[onto.home]]
        .filter(Boolean)
        .map((w) => ` · ${w}`)
        .join('');
    },
    opts,
  );
  keeps.told = true;
  if (!opts.notify) toast(label + opts.said);
  return true;
}

/** 📋 Paste question: the copied one on this home. */
export function pasteCopiedQuestion(onto: Parameters<typeof putQuestion>[0]): boolean {
  if (!questionCopied()) return (toast('Copy a question first (📋 Copy question, or 📋 Copy clue in a tile’s menu)'), false);
  return putQuestion(onto, { clue: clipboard.clue!, from: clipboard.clueFrom, name: clipboard.clueName });
}
