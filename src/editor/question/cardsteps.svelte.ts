// The steps on a Question's 🤫 cards (＋ 🤫 Card, 🗑 Delete, ⧉ Duplicate, ◀ ▶, Goes to, ⧉ Same as the answer), each one
// named step in the history, written once for every place a Question is edited. The place says what it's called, where
// an undo leads and how its tabs open.
import { editedGame, toast } from '../../lib/app.svelte';
import { followClueText } from '../../lib/cluetext';
import { step } from '../../lib/history.svelte';
import type { Place } from '../../lib/nav.svelte';
import { cardSlides, clueCardWords, MAX_CARDS, type CardGoesTo, type Clue, type ClueCard, type Id } from '../../lib/model';
import { cardFromAnswer } from '../../lib/ops';
import { addCard, deleteCard, duplicateCard, moveCard } from '../../lib/partner';

/** What has the cards: a Final, the tiebreaker, a question button dressed as a clue (questionHolder), a tile. */
export type CardHolder = Pick<Clue, 'cards' | 'answerSlide'> & Partial<Pick<Clue, 'type'>>;

/** A place's own side of the steps. (Functions: each is read when a step is made.) */
export interface CardHome {
  holder: () => CardHolder | undefined;
  /** What the steps call it: "Final Jeopardy!", "the tiebreaker", "the question". */
  name: () => string;
  /** Who a new card starts with (left out: the tile's own start, addCard's). */
  start?: () => CardGoesTo | undefined;
  /** Who a card goes to, in a step's few words ("everyone playing"). */
  goes: (to: CardGoesTo) => string;
  /** Said when it can't hold another: "A Final holds 6 cards". */
  full: () => string;
  /** Where one of its cards is, or with none its question: where an undo or a redo leads. */
  place: (card?: Id) => Place;
  /** Where the tab open now is. */
  openPlace: () => Place;
  /** The card open (0: Card 1). */
  at: () => number;
  /** Open card `i` (-1: none left, the question). */
  open: (i: number) => void;
}

export interface CardSteps {
  /** ＋ 🤫 Card: a new card at the end, in the clue text. */
  add: () => void;
  /** 🗑 Delete card. */
  remove: () => void;
  /** ⧉ Duplicate card: a copy right after it, open. */
  duplicate: () => void;
  /** ◀ ▶: one place earlier or later among the cards (its number changes with it). */
  move: (d: -1 | 1) => void;
  /** Goes to: who the open card starts with. */
  goesTo: (to: CardGoesTo) => void;
  /** ⧉ Same as the answer: a copy of the answer slide on the open card, once. */
  sameAsAnswer: () => void;
}

export function cardSteps(home: CardHome): CardSteps {
  const cards = (): ClueCard[] => {
    const h = home.holder();
    return h ? cardSlides(h) : [];
  };
  /**
   * A change to the cards as one named step; the card it returns opens (-1: none left, the question opens). Undone, the
   * tab open before shows again; redone, the card it opened.
   */
  function change(label: string, fn: (h: CardHolder) => number, notify = false): void {
    const h = home.holder();
    if (!h) return;
    const undoPlace = home.openPlace();
    const place = { ...undoPlace };
    const to = step(
      label,
      () => {
        const i = fn(h);
        // (Filled in once it's made: the history reads the place after.)
        for (const k of Object.keys(place)) delete (place as Record<string, unknown>)[k];
        Object.assign(place, home.place(cardSlides(h)[i]?.id));
        return i;
      },
      { place, undoPlace, notify },
    );
    home.open(to);
  }
  return {
    add() {
      const n = cards().length;
      if (n >= MAX_CARDS) return;
      change(`Added card ${n + 1} to ${home.name()}`, (h) => {
        addCard(h, home.start?.());
        // (The card as the holder has it now, not the plain one it was given.)
        followClueText(editedGame(), cardSlides(h).slice(n));
        return n;
      });
    },
    remove() {
      const at = home.at();
      const c = cards()[at];
      if (c) change(`Deleted ${clueCardWords(c, at)} of ${home.name()}`, (h) => deleteCard(h, at), true);
    },
    duplicate() {
      const at = home.at();
      const c = cards()[at];
      if (!c) return;
      if (cards().length >= MAX_CARDS) return void toast(home.full());
      change(`Duplicated ${clueCardWords(c, at)} of ${home.name()}`, (h) => duplicateCard(h, at));
    },
    move(d) {
      const at = home.at();
      const c = cards()[at];
      if (!c || !cards()[at + d]) return;
      change(`Moved ${clueCardWords(c, at)} of ${home.name()} ${d < 0 ? 'earlier' : 'later'}`, (h) => moveCard(h, at, d));
    },
    goesTo(to) {
      const at = home.at();
      const c = cards()[at];
      if (c) step(`${clueCardWords(c, at, true)} of ${home.name()} goes to ${home.goes(to)}`, () => (c.to = to), { place: home.place(c.id) });
    },
    sameAsAnswer() {
      const h = home.holder();
      const at = home.at();
      const c = cards()[at];
      if (h && c) step(`Copied the answer onto ${clueCardWords(c, at)} of ${home.name()}`, () => cardFromAnswer(h, c), { place: home.place(c.id) });
    },
  };
}
