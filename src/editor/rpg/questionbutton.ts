// What ＋ Add button › ❓ Ask a question adds.
import { followQuestionButtons } from '../../lib/cluetext';
import { textSlide, type Action, type Game, type Id } from '../../lib/model';

/** A new ❓ Ask a question button, worth 100: its question and answer, still empty, start in the game's clue text. */
export function newQuestionButton(game: Game, id: Id): Action {
  const a: Action = { id, do: 'question', question: textSlide(''), answer: textSlide(''), value: 100 };
  followQuestionButtons(game, [a]);
  return a;
}
