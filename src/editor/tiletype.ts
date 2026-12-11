// A tile's Type as its maker picks it: the Type box in its window, and Make it a… in its menu on the board page. Two of
// the seven are Standard tiles with a mark of their own in the model: 💰 Everyone wagers (Clue.wager) and 📽️ Just slides
// (Clue.noAnswer).
import { app, toast } from '../lib/app.svelte';
import { followNewClueText } from '../lib/cluetext';
import { step, type StepOptions } from '../lib/history.svelte';
import { cardSlides, isJustSlides, isWagerTile, playsNoAnswer, type BoardRound, type Clue, type ClueType } from '../lib/model';
import { answerCardDue, CARD_COPIED, setClueType } from '../lib/ops';
import { toolOnlyClue } from '../lib/session';
import { slideHasContent } from '../lib/usage';

export type TileType = ClueType | 'wager' | 'slides';

/** The tile's Type. (One ticked No answer before 📽️ Just slides was a Type has its other type here: olderStepless.) */
export const tileType = (clue: Clue): TileType => (isWagerTile(clue) ? 'wager' : isJustSlides(clue) ? 'slides' : clue.type);

/**
 * A tile of another Type (a Daily Double, a partner clue, a wheel or dice tile with something to ask) ticked No answer
 * before 📽️ Just slides was a Type: it keeps both, and plays with no answer step, till its maker gives it one or
 * changes its Type.
 */
export const olderStepless = (clue: Clue): boolean => playsNoAnswer(clue) && !isJustSlides(clue) && !toolOnlyClue(clue);

const WORDS: Record<TileType, string> = {
  standard: 'a standard tile',
  dailyDouble: 'a Daily Double',
  wheel: 'a wheel tile',
  dice: 'a dice tile',
  partner: 'a partner clue',
  wager: 'an Everyone wagers tile',
  slides: 'a Just slides tile',
};

export const ANSWER_KEPT = 'The answer slide is kept, not shown: pick another Type to get it back';

/**
 * Why ✍ Everyone answers is greyed on a 📽️ Just slides tile (its tick, if it has one, is kept with no effect: takesTyped):
 * its box's tooltip in the tile's window, and its line's in the tile's menu.
 */
export const NO_TYPED = {
  title:
    '✍ Everyone answers: not on a Just slides tile, as there’s no answer to judge the typed ones against. A Standard tile has it (a tick set before is kept for then).',
  hint: 'Not on a Just slides tile: there’s no answer to judge the typed ones against. A Standard tile has it',
};

/**
 * Make the tile (`name`: "Memes $400") one of these, in one step (with the ⭐ Daily Doubles count it raises). A partner
 * clue made from a tile with an answer gets a copy of it on Card 1, as 🔀 Randomize gives one (the round's 🤫 Card
 * choice). A toast says that, and what became of the answer slide: kept unused, or an older tile's step back.
 */
export function makeTile(round: BoardRound, clue: Clue, kind: TileType, name: string, opts?: StepOptions): void {
  const type = kind === 'wager' || kind === 'slides' ? 'standard' : kind;
  const card = type === 'partner' && clue.type !== 'partner' && answerCardDue(round, clue);
  const said = [
    kind !== 'slides' && olderStepless(clue) ? `${name} has an answer step again` : '',
    card ? CARD_COPIED : '',
    kind === 'slides' && slideHasContent(clue.answerSlide) ? ANSWER_KEPT : '',
  ].filter(Boolean);
  step(
    `Made ${name} ${WORDS[kind]}${card ? ' (card: a copy of the answer)' : ''}`,
    // (A partner clue's starting cards take the theme's clue text, as new clues do: only the new ones, and not a Card 1
    // copied from the answer, which keeps the answer's look.)
    () =>
      followNewClueText(
        app.game,
        () => cardSlides(clue),
        () => setClueType(round, clue, type, { wager: kind === 'wager', slides: kind === 'slides' }),
      ),
    opts,
  );
  if (said.length) toast(said.join('. '));
}
