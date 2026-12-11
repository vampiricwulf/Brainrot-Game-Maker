// A whole question copied between its homes: a tile, a Final and the tiebreaker (MERGES-4-SPEC.md area C). A question is
// five parts: its question slides, its answer slide, its host notes, its multiple choices and its 🤫 cards. Everything
// else a home has (a tile's Type and Value, a Final's Think time, each one's countdown and typed-answers tick) is its own
// and never travels. The copy is kept as a clue (clipboard.clue), so one copy pastes as a clue on a tile too.
import {
  cardSlides,
  clueCardName,
  finalName,
  isFinal,
  MAX_CARDS,
  newClue,
  newId,
  playsNoAnswer,
  questionSlides,
  type CardGoesTo,
  type Clue,
  type ClueCard,
  type FinalRound,
  type Round,
  type Slide,
  type Tiebreaker,
} from './model';
import { clone, retargetShows } from './ops';
import { cardKept, FINAL_GOES_TO, TB_GOES_TO, TILE_GOES_TO } from './partner';
import { slideHasContent } from './usage';

/** The five parts. */
export type Question = Pick<Clue, 'questionSlide' | 'extraSlides' | 'answerSlide' | 'hostNotes' | 'choices' | 'cards'>;

/** Where a question is. */
export type QuestionHome = 'tile' | 'final' | 'tiebreaker';

/** A home a question is pasted onto: its five parts, and what of its own the paste reads (a tile's two marks, its ticks). */
export type QuestionTarget = Question &
  Partial<Pick<Clue, 'type' | 'wager' | 'everyone' | 'empty' | 'noAnswer'>> &
  Pick<Partial<FinalRound>, 'phoneAnswersOff'>;

/** What a paste changed besides the five parts, for its note. */
export interface PastedQuestion {
  /** The cards that go to nobody now, by name: this home has no one they went to. */
  nobody: string[];
  /** Cards left out: a question holds MAX_CARDS. */
  left: number;
  /** A tile's marks taken off: a question with an answer arrived. */
  marks: ('Empty' | 'No answer')[];
  /** Its choices wait: for this home's ✍ tick, or (a Daily Double, a wheel…) for a Standard tile with it. */
  waiting?: 'tick' | 'standard';
}

export const PARTNER_REFUSES = 'A partner clue’s cards are its game: make the tile Standard first';
/** Why a question can't be pasted there ('': it can). */
export const pasteRefused = (target: Partial<QuestionTarget>): string => (target.type === 'partner' ? PARTNER_REFUSES : '');

/** Players type their answers there (a tile's ✍ works on a Standard tile only; a Final's is on unless unticked). */
function typed(h: QuestionTarget, home: QuestionHome): boolean {
  if (home === 'final') return !h.phoneAnswersOff;
  return !!h.everyone && (home !== 'tile' || h.type === 'standard');
}

/** Who a card can start with there. (A 💰 Everyone wagers tile's go to everyone playing, as a Final's.) */
export function goesToIn(home: QuestionHome, target?: Pick<QuestionTarget, 'type'> & { wager?: true }): readonly CardGoesTo[] {
  if (home === 'tile') return target?.type === 'standard' && target.wager === true ? FINAL_GOES_TO : TILE_GOES_TO;
  return home === 'final' ? FINAL_GOES_TO : TB_GOES_TO;
}

/** Who a card goes to in a home whose choices are `allowed`: the same, or nobody when that home hasn't got it. */
export const mapCardTo = (to: CardGoesTo, allowed: readonly CardGoesTo[]): CardGoesTo => (allowed.includes(to) ? to : 'nobody');

/** Each card by mapCardTo, in place. Returns the names of those that go to nobody now and didn't. */
export function mapCards(cards: readonly ClueCard[], allowed: readonly CardGoesTo[]): string[] {
  return cards.flatMap((c, i) => {
    const to = mapCardTo(c.to, allowed);
    if (to === c.to) return [];
    c.to = to;
    return [clueCardName(c, i)];
  });
}

/** A copy of `h`'s five parts, its choices only when players type their answers there (elsewhere the maker never sees them). */
function partsOf(h: Question, withChoices: boolean): Question {
  const { questionSlide, extraSlides, answerSlide, hostNotes, choices, cards } = h;
  return clone({
    questionSlide,
    answerSlide,
    ...(extraSlides?.length ? { extraSlides } : {}),
    ...(hostNotes ? { hostNotes } : {}),
    ...(withChoices && choices?.length ? { choices } : {}),
    ...(cards?.length ? { cards } : {}),
  });
}

/**
 * A Final's or the tiebreaker's question as a Standard clue, for the copied-clue slot: its five parts, with no countdown,
 * no ✍ tick and no value of its own (they are its home's). Its choices come only while its own typed-answers tick is on.
 */
export function questionAsClue(holder: FinalRound | Tiebreaker): Clue {
  const home = 'mode' in holder ? 'final' : 'tiebreaker';
  return { ...newClue(), ...partsOf(holder, typed(holder, home)) };
}

/** New ids for everything in it; a 👁 Show / 🙈 Hide button on its slides aims at the copy's own items. */
function freshIds(q: Question): void {
  const ids = new Map<string, string>();
  const items = (s: Slide) => {
    for (const e of s.elements) {
      const id = newId();
      ids.set(e.id, id);
      e.id = id;
    }
  };
  items(q.questionSlide);
  items(q.answerSlide);
  for (const s of [...(q.extraSlides ?? []), ...cardSlides(q)]) {
    s.id = newId();
    items(s);
  }
  for (const c of q.choices ?? []) c.id = newId();
  retargetShows(q, ids);
}

/** Something was written or added to its five parts (what a paste over it replaces). */
export function questionHasContent(q: Question): boolean {
  return (
    [...questionSlides(q), q.answerSlide].some(slideHasContent) ||
    !!q.hostNotes?.trim() ||
    !!q.choices?.some((c) => c.text.trim()) ||
    cardSlides(q).some(cardKept)
  );
}

/**
 * 📋 Paste question: `target`'s five parts become copies of the copied `clue`'s, with fresh ids. The rest of `target` stays
 * as it is, but for a tile's ⬚ Empty and No answer, taken off as a question with an answer arrives. Its first MAX_CARDS
 * cards come, each going where it went when this home has it, else to nobody. `from`: the copy is a Final's or the
 * tiebreaker's (null: a tile's). `settle`: the parts on their way in, for what they use to come along (addCopied).
 * Returns what else it changed, or null for a tile that refuses it (a 🤝 partner clue).
 */
export function pasteQuestion(
  target: QuestionTarget,
  home: QuestionHome,
  clue: Clue,
  from: 'final' | 'tiebreaker' | null,
  settle: (q: Question) => Question = (q) => q,
): PastedQuestion | null {
  if (pasteRefused(target)) return null;
  // (A Final's or the tiebreaker's choices are in the copy only when its tick was on: questionAsClue.)
  let q = partsOf(clue, !!from || typed(clue, 'tile'));
  const all = cardSlides(q);
  const cards = all.slice(0, MAX_CARDS);
  if (cards.length) q.cards = cards;
  for (const c of cards) {
    // (A partner clue's line over the card, and covers: nothing else shows the one or takes the other off in play.)
    delete c.hint;
    for (const e of c.elements) delete e.cover;
  }
  const nobody = mapCards(cards, goesToIn(home, target));
  freshIds(q);
  q = settle(q);

  target.questionSlide = q.questionSlide;
  target.answerSlide = q.answerSlide;
  for (const k of ['extraSlides', 'hostNotes', 'choices', 'cards'] as const) {
    if (q[k] === undefined) delete target[k];
    else (target as Record<typeof k, unknown>)[k] = q[k];
  }
  const marks: PastedQuestion['marks'] = [];
  if (target.empty) marks.push('Empty');
  delete target.empty;
  // (A No answer tile's question brings no answer: the mark stays right. A 💰 wager tile's kept one was unused: not said.)
  if (target.noAnswer && !playsNoAnswer(clue)) {
    if (playsNoAnswer(target)) marks.push('No answer');
    delete target.noAnswer;
  }
  const out: PastedQuestion = { nobody, left: all.length - cards.length, marks };
  if (q.choices && !typed(target, home)) out.waiting = home === 'tile' && target.type !== 'standard' ? 'standard' : 'tick';
  return out;
}

/** The game's Finals, to pick one by name: two of one name say which round each is ("Final Jeopardy! (round 5)"). */
export function finalsNamed(rounds: readonly Round[]): { round: FinalRound; name: string }[] {
  const finals = rounds.flatMap((round, i) => (isFinal(round) ? [{ round, name: finalName(round), at: i + 1 }] : []));
  return finals.map(({ round, name, at }) => ({ round, name: finals.filter((f) => f.name === name).length > 1 ? `${name} (round ${at})` : name }));
}

/** "2 cards now go to nobody: Leader hint, Card 2" ('' for none). */
export const nobodyWords = (names: readonly string[]): string =>
  names.length ? `${names.length === 1 ? '1 card now goes' : `${names.length} cards now go`} to nobody: ${names.join(', ')}` : '';

/** What a paste changed, as its note says it, a part each. */
export function pastedWords(p: PastedQuestion): string[] {
  return [
    nobodyWords(p.nobody),
    p.left ? `${p.left} card${p.left === 1 ? '' : 's'} left out (a question holds ${MAX_CARDS})` : '',
    p.marks.length ? `the tile is no longer ${p.marks.join(' or ')}` : '',
    p.waiting === 'tick' ? 'its choices show once ✍ is ticked' : p.waiting ? 'its choices show once the tile is Standard with ✍ ticked' : '',
  ].filter(Boolean);
}
