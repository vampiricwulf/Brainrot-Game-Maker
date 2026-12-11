// Structural edits to a Game that must keep rounds/categories/clues consistent.
import {
  boardRounds,
  cardSlides,
  dailyDoublesPlaced,
  fitRowOnRight,
  gameRules,
  partnerTilesPlaced,
  isBoard,
  isBoardGame,
  isFinal,
  isSlides,
  isWagerTile,
  newCategory,
  newClue,
  newId,
  newTextEl,
  playsNoAnswer,
  questionSlides,
  textSlide,
  type Action,
  type Category,
  type Clue,
  type ClueCard,
  type ExtraSlide,
  type QuestionParts,
  type Game,
  type BoardRound,
  type ClueType,
  type Round,
  type Slide,
  type SlidesRound,
  type TextEl,
} from './model';
import { cardKept, newCard, partnerRules, partnerSpot, sameAsAnswer, startingCards } from './partner';
import { scatter, type PlacedKind } from './placement';
import { answerCopied, clueSlides } from './cluetext';
import { CLUE_LOOK_KEYS } from './theme';
import { slideHasContent } from './usage';
import { boardActions } from './boardlists';

/** Something was written or added to this clue (a new clue has none of it): its 🤫 cards' too (a card's name counts). */
export function clueHasContent(clue: Clue): boolean {
  return clueClearable(clue) || cardSlides(clue).some(cardKept);
}

/**
 * What ⌫ Clear clue takes out (clearClue): something on its slides or its 🤫 cards, its host notes or tile face, or a
 * multiple choice with words. A card's name doesn't count: clearing keeps it.
 */
export function clueClearable(clue: Clue): boolean {
  return (
    questionSlides(clue).some(slideHasContent) ||
    slideHasContent(clue.answerSlide) ||
    cardSlides(clue).some(slideHasContent) ||
    !!clue.hostNotes?.trim() ||
    !!clue.tileFace?.text ||
    !!clue.tileFace?.image ||
    !!clue.choices?.some((c) => c.text.trim())
  );
}

/** A name the board made up ("Category 3", "New category"), which nobody wants to keep. */
export const madeUpCategoryName = (t: string): boolean => /^(Category \d+|New category( \d+)?)$/.test(t.trim());

/** A category with clues, an image or its own name (not the "Category 3" or "New category" it started with). */
export function categoryHasContent(cat: Category): boolean {
  return !!cat.image || (!!cat.title.trim() && !madeUpCategoryName(cat.title)) || cat.clues.some(clueHasContent);
}

/**
 * The next clue `d` steps along the clue editor's walk (down a category, then on to the next one), skipping
 * empty tiles, or null past either end.
 */
export function stepClue(round: BoardRound, pos: { cat: number; row: number }, d: 1 | -1): { cat: number; row: number } | null {
  const rows = round.values.length;
  for (let idx = pos.cat * rows + pos.row + d; idx >= 0 && idx < round.categories.length * rows; idx += d) {
    const at = { cat: Math.floor(idx / rows), row: idx % rows };
    if (!round.categories[at.cat].clues[at.row]?.empty) return at;
  }
  return null;
}

/**
 * The clue next to `pos` on the board, `dc` categories across or `dr` rows down (the clue editor's Alt+arrows),
 * skipping empty tiles, or null past the edge.
 */
export function neighbourClue(round: BoardRound, pos: { cat: number; row: number }, dc: number, dr: number): { cat: number; row: number } | null {
  for (let cat = pos.cat + dc, row = pos.row + dr; cat >= 0 && cat < round.categories.length && row >= 0 && row < round.values.length; cat += dc, row += dr)
    if (!round.categories[cat].clues[row]?.empty) return { cat, row };
  return null;
}

/** A tile on the board. */
export interface TilePos {
  cat: number;
  row: number;
}

/**
 * Swap the clues of two tiles: slides, type, value, face, timer, notes and whether it's empty all go with the clue.
 * The row values stay put (they belong to the row).
 */
export function swapClues(round: BoardRound, a: TilePos, b: TilePos): void {
  const ca = round.categories[a.cat].clues;
  const cb = round.categories[b.cat].clues;
  const x = ca[a.row];
  ca[a.row] = cb[b.row];
  cb[b.row] = x;
}

/** A copy of a clue with fresh ids (its own, its extra slides' and cards', and their items'). */
export function copyClue(clue: Clue): Clue {
  const copy = clone(clue);
  copy.id = newId();
  for (const e of [...copy.questionSlide.elements, ...copy.answerSlide.elements]) e.id = newId();
  for (const sl of [...(copy.extraSlides ?? []), ...cardSlides(copy)]) {
    sl.id = newId();
    for (const e of sl.elements) e.id = newId();
  }
  return copy;
}

/**
 * ⧉ Same as the answer: the answer slide's items (and its background) copied onto the card (a tile's or a Final's),
 * once, with fresh ids. From then on the card is its own: changing the answer doesn't change it.
 */
export function cardFromAnswer(holder: Pick<Clue, 'answerSlide'>, card: ClueCard): void {
  const copy = clone(holder.answerSlide);
  // (A card is never covered in play: its answer slide's covers stay behind.)
  for (const e of copy.elements) {
    e.id = newId();
    delete e.cover;
  }
  card.background = copy.background;
  card.elements = copy.elements;
  // (A copy, the answer's look and all: a new clue's clue text doesn't restyle it.)
  answerCopied(copy.elements.map((e) => e.id));
}

// ---------- A clue's question slides ----------
// A clue shows its question slides in order (questionSlide, then extraSlides), then its answer. These work on that list
// by position (0: the first question slide), keeping the first one in questionSlide and the others, with ids, after it.

/** Put a clue's question slides back in this order (the first one is questionSlide). */
/** A board clue or the tiebreaker: question slides (the first, then more), then the answer. */
export type SlideHolder = Pick<Clue, 'questionSlide' | 'extraSlides'>;

/**
 * An "❓ Ask a question" button's slides as a clue's (`question` its questionSlide, `answer` its answerSlide), so the
 * clue's slide steps (addClueSlide…) work on it: every read, write and delete goes to the button itself.
 */
export function questionHolder(a: Extract<Action, { do: 'question' }>): SlideHolder & QuestionParts & { answerSlide: Slide } {
  const key = (k: string | symbol) => (k === 'questionSlide' ? 'question' : k === 'answerSlide' ? 'answer' : k);
  const own = a as unknown as Record<string | symbol, unknown>;
  return new Proxy({} as SlideHolder & QuestionParts & { answerSlide: Slide }, {
    get: (_, k) => own[key(k)],
    set: (_, k, v) => ((own[key(k)] = v), true),
    deleteProperty: (_, k) => delete own[key(k)],
    has: (_, k) => key(k) in own,
  });
}

function setQuestionSlides(clue: SlideHolder, list: Slide[]): void {
  const [first, ...rest] = list;
  if ('id' in first) delete (first as Partial<ExtraSlide>).id;
  if (clue.questionSlide !== first) clue.questionSlide = first;
  for (const sl of rest as ExtraSlide[]) if (typeof sl.id !== 'string' || !sl.id) sl.id = newId();
  if (rest.length) clue.extraSlides = rest as ExtraSlide[];
  else delete clue.extraSlides;
}

/**
 * A new question slide right after slide `at`, in the look of that one (its background, and its main text box where it
 * was and as it was styled, empty). Returns where it is.
 */
export function addClueSlide(clue: SlideHolder, at: number): number {
  const list = questionSlides(clue);
  const from = list[Math.min(Math.max(0, at), list.length - 1)];
  const slide = textSlide();
  slide.background = clone(from.background);
  const main = from.elements.find((e): e is TextEl => e.kind === 'text');
  if (main) {
    // (Its look only: what it gives as a 💠 prize stays on its own slide.)
    const box: TextEl = { ...clone(main), id: newId(), text: '' };
    delete box.gives;
    slide.elements = [box];
  }
  const i = list.indexOf(from) + 1;
  list.splice(i, 0, slide);
  setQuestionSlides(clue, list);
  return i;
}

/** A copy of question slide `at` (with fresh ids), right after it. Returns where it is. */
export function duplicateClueSlide(clue: SlideHolder, at: number): number {
  const list = questionSlides(clue);
  if (!list[at]) return at;
  const copy = clone(list[at]);
  delete (copy as Partial<ExtraSlide>).id;
  for (const e of copy.elements) e.id = newId();
  list.splice(at + 1, 0, copy);
  setQuestionSlides(clue, list);
  return at + 1;
}

/**
 * `slide` (a copied one, its ids fresh) as a question slide right after slide `at` (-1: first; past the last: at the
 * end). Returns where it is.
 */
export function insertClueSlide(clue: SlideHolder, at: number, slide: Slide): number {
  const list = questionSlides(clue);
  const i = Math.min(Math.max(0, at + 1), list.length);
  const s: Slide = { background: slide.background, elements: slide.elements };
  list.splice(i, 0, s);
  setQuestionSlides(clue, list);
  return i;
}

/** Take question slide `at` out (never the only one: a clue always has one). Returns the slide to show then. */
export function deleteClueSlide(clue: SlideHolder, at: number): number {
  const list = questionSlides(clue);
  if (list.length < 2 || !list[at]) return Math.min(at, list.length - 1);
  list.splice(at, 1);
  setQuestionSlides(clue, list);
  return Math.min(at, list.length - 1);
}

/** Move question slide `at` one place earlier (-1) or later (1). Returns where it is now. */
export function moveClueSlide(clue: SlideHolder, at: number, d: -1 | 1): number {
  const list = questionSlides(clue);
  const to = at + d;
  if (!list[at] || to < 0 || to >= list.length) return at;
  [list[at], list[to]] = [list[to], list[at]];
  setQuestionSlides(clue, list);
  return to;
}

/** A slide with nothing on it and no 💠 prize, keeping the look of its main text (so a restyled board stays restyled). */
function clearSlide(slide: Slide): void {
  const main = slide.elements.find((e): e is TextEl => e.kind === 'text');
  if (main) {
    main.text = '';
    delete main.gives;
  }
  slide.elements = [main ?? newTextEl()];
  slide.background = {};
}

/**
 * Take out what was written or added to a clue (its slides, host notes, tile face, multiple choices). Its type and value
 * stay, and so do its 🤫 cards, emptied, with who they go to and their names, and the partner rules.
 */
export function clearClue(clue: Clue): void {
  clearSlide(clue.questionSlide);
  clearSlide(clue.answerSlide);
  for (const card of cardSlides(clue)) clearSlide(card);
  delete clue.extraSlides;
  delete clue.hostNotes;
  delete clue.tileFace;
  delete clue.choices;
}

/**
 * A new row of clues at `at` (0: the top). The row values stay where they are (they belong to the positions), and
 * the board gets one more at the bottom, like adding a row with the count. At most 10 rows.
 */
export function insertRow(round: BoardRound, at: number): boolean {
  if (round.values.length >= 10) return false;
  const n = round.values.length;
  round.values.push((round.values[n - 1] ?? 0) + rowStep(round.values));
  // (🎁 Row rewards belong to the positions too: the new bottom row has none.)
  fitRowOnRight(round);
  for (const cat of round.categories) cat.clues.splice(at, 0, newClue());
  return true;
}

/**
 * Making this tile a 🤝 partner clue by hand (its Type, the tile menu, a paste) puts a copy of its answer on Card 1, as
 * 🔀 Randomize does: a tile with an answer and no card written on or named, in a round whose 🤫 Card choice is a copy
 * of the answer (not "empty, to fill in").
 */
export function answerCardDue(round: BoardRound, clue: Clue): boolean {
  return (round.partnerCardFrom ?? 'answer') === 'answer' && slideHasContent(clue.answerSlide) && !cardSlides(clue).some(cardKept);
}

/** What a toast says when it did (one Ctrl+Z takes the copy back with the type). */
export const CARD_COPIED = 'Card 1 is a copy of the answer · ↶ Undo takes it back';

/** A partner clue's game's starting cards, the first one a copy of its answer (`cardFrom` 'answer') or all empty. */
function partnerStartCards(clue: Clue, cardFrom: 'answer' | 'empty'): void {
  const cards = startingCards(partnerRules(clue).game);
  if (cardFrom === 'answer') {
    // (Custom has no starting card: the copy goes to its giver.)
    const first = cards[0] ?? newCard('giver');
    cardFromAnswer(clue, first);
    cards[0] = first;
  }
  if (cards.length) clue.cards = cards;
  else delete clue.cards;
}

/**
 * Why 🚫 No Pass (everyone must play) is always on for this clue, when it is ('' when it's the author's to set): a Daily
 * Double, a partner clue, a 💰 wager tile and a ✍ clue are played by everyone in them, so their phones never offer Pass.
 */
export function noPassFixed(clue: Clue): string {
  if (clue.type === 'dailyDouble') return 'a Daily Double is played by the player who picked it';
  if (clue.type === 'partner') return 'a partner clue is played by its two partners';
  if (isWagerTile(clue)) return 'everyone plays an Everyone wagers tile';
  if (clue.type === 'standard' && clue.everyone) return 'everyone answers a ✍ clue';
  return '';
}

/** Whether the board shows a tile's 🚫 No Pass badge: the author ticked it, on a tile where it's theirs to set. */
export const noPassBadge = (clue: Clue): boolean => !!clue.mustPlay && !clue.empty && !noPassFixed(clue);

/** 🚫 No Pass on a clue (one step in the history): on, or off again (the field taken away, as in older games). */
export function setNoPass(clue: Clue, on: boolean): void {
  if (on) clue.mustPlay = true;
  else delete clue.mustPlay;
}

/**
 * Make a tile a Daily Double (or a standard, wheel, dice or partner tile). The board's ⭐ Daily Doubles and 🤝 Partner
 * clues boxes go up with the ones placed by hand, so they never say fewer than the board has. A partner clue starts as
 * Describe it (a 45 s countdown when it has none) with its starting card, a copy of its answer when answerCardDue; one
 * made a partner clue before gets its rules and cards back. One only tried (its cards all empty, none named) loses them
 * when it stops being one, and with them rules that are a game's own and the 45 s countdown it started with (whichever
 * game it was moved to after): a card the host wrote or named, or rules they changed, stay. Returns whether Card 1 is a
 * copy of the answer now.
 *
 * `wager`: 💰 Everyone wagers, a standard tile with Clue.wager (so `type` is 'standard'); any other choice takes it off.
 * Its cards go to everyone playing or nobody, as a Final's: one that goes to someone the tile doesn't have now goes to
 * nobody, either way. Its ✍, No Pass and 🎁 are left alone.
 *
 * `slides`: 📽️ Just slides, a standard tile with Clue.noAnswer; any other choice takes it off. Its answer slide is never
 * touched: it's kept for when the Type changes again.
 */
export function setClueType(
  round: BoardRound,
  clue: Clue,
  type: ClueType,
  { wager = false, slides = false }: { wager?: boolean; slides?: boolean } = {},
): boolean {
  if (wager || slides) type = 'standard';
  const was = clue.type;
  const playing = (c: ClueCard) => c.to === 'playing';
  for (const c of cardSlides(clue)) if (wager ? !playing(c) : playing(c)) c.to = 'nobody';
  if (wager) clue.wager = true;
  else delete clue.wager;
  if (slides) clue.noAnswer = true;
  else delete clue.noAnswer;
  const copy = type === 'partner' && was !== 'partner' && answerCardDue(round, clue);
  clue.type = type;
  if (type === 'partner') {
    if (!clue.partner) {
      clue.partner = gameRules('describe');
      clue.timerSeconds ??= 45;
    }
    if (copy) partnerStartCards(clue, 'answer');
    else if (!clue.cards?.length) {
      const cards = startingCards(clue.partner.game);
      if (cards.length) clue.cards = cards;
    }
  } else if (was === 'partner' && !cardSlides(clue).some(cardKept)) {
    // (Else the tile would keep an empty card to finish, offered in play, and a countdown no other tile has.)
    delete clue.cards;
    const p = clue.partner;
    if (p && JSON.stringify(canon(p)) === JSON.stringify(canon(gameRules(p.game)))) {
      delete clue.partner;
      // (Not only for a game with a countdown: one moved to Help a friend or Split clue keeps Describe it's.)
      if (clue.timerSeconds === 45) delete clue.timerSeconds;
    }
  }
  followDailyDoubles(round);
  return copy;
}

/**
 * Whether a 🤝 partner clue pasted or copied onto a tile of this round gets a copy of its answer on Card 1, as one made
 * by hand does (answerCardDue): one with no cards yet, or whose Card 1 goes to the giver (on a card set up for the
 * guesser or the others, the answer would show to them). Never one with no answer step: the answer it keeps isn't seen.
 */
export function pastedCardDue(round: BoardRound, clue: Clue): boolean {
  if (clue.type !== 'partner' || clue.empty || playsNoAnswer(clue) || !answerCardDue(round, clue)) return false;
  const first = cardSlides(clue)[0];
  return !first || first.to === 'giver';
}

/**
 * Put that copy on (pastedCardDue): on its Card 1, the cards it was set up with staying as they are (who each goes to,
 * their phone lines), or on its game's starting cards when it has none. Returns whether it did.
 */
export function pastedPartnerCard(round: BoardRound, clue: Clue): boolean {
  if (!pastedCardDue(round, clue)) return false;
  const first = cardSlides(clue)[0];
  if (first) cardFromAnswer(clue, first);
  else partnerStartCards(clue, 'answer');
  return true;
}

/** The partner games a tile placed at random gets a 45 s countdown for (when it has none of its own). */
const TIMED_GAMES = new Set(['describe', 'draw', 'act']);

/**
 * Make a tile a 🤝 partner clue as 🔀 Randomize (or Start game) places one: with its own rules and cards when it has them
 * (it was one before), else the round's (BoardRound.partnerGame, Describe it when left out, with a 45 s countdown for
 * Describe it, Draw it and Act it out when it has none), and a first card that's a copy of the tile's answer (as
 * ⧉ Same as the answer makes it) or, with `cardFrom` 'empty' (the round's partnerCardFrom), an empty one to fill in.
 */
export function placePartner(round: BoardRound, clue: Clue, cardFrom: 'answer' | 'empty' = round.partnerCardFrom ?? 'answer'): void {
  clue.type = 'partner';
  if (!clue.partner) {
    clue.partner = gameRules(round.partnerGame ?? 'describe');
    if (TIMED_GAMES.has(clue.partner.game)) clue.timerSeconds ??= 45;
  }
  if (cardSlides(clue).some(cardKept)) return;
  partnerStartCards(clue, cardFrom);
}

/** Plain data with its keys in one order (left-out keys dropped), to compare two of them whatever order they were made in. */
function canon(x: unknown): unknown {
  if (Array.isArray(x)) return x.map(canon);
  if (!x || typeof x !== 'object') return x;
  const o = x as Record<string, unknown>;
  return Object.fromEntries(
    Object.keys(o)
      .filter((k) => o[k] !== undefined)
      .sort()
      .map((k) => [k, canon(o[k])]),
  );
}

/**
 * A partner tile 🔀 Randomize moves off goes back to a standard tile without what placing it gave it (placePartner gives
 * it again if it's picked again): its card when that's only a copy of its answer or empty, then its rules when they're
 * the game's own, and with them its 45 s countdown when placing it could have given it one (its game or the round's has
 * a countdown). Else the tile would keep a countdown no other standard tile has, a card offered in play, and a copy of
 * an answer the host may change before it's picked again. A card the host wrote or named, rules they changed, and a
 * 45 s the host gave a tile in a round of Help a friend or Split clue, stay for when it's a partner clue again.
 */
function unplacePartner(round: BoardRound, clue: Clue): void {
  clue.type = 'standard';
  if (!cardSlides(clue).every((c) => !c.name?.trim() && (!slideHasContent(c) || sameAsAnswer(clue, c)))) return;
  delete clue.cards;
  const p = clue.partner;
  if (!p || JSON.stringify(canon(p)) !== JSON.stringify(canon(gameRules(p.game)))) return;
  delete clue.partner;
  // (Or the round's: a tile placed as Describe it, then moved to Help a friend or Split clue, has the 45 s it got then.)
  if (clue.timerSeconds === 45 && (TIMED_GAMES.has(p.game) || TIMED_GAMES.has(round.partnerGame ?? 'describe'))) delete clue.timerSeconds;
}

/**
 * A 🤝 partner clue placed at random: on a tile with a written question and answer (partnerSpot), in a category with the
 * fewest so far. (Made for each scatter: `cardFrom`, its first card, is that scatter's.)
 */
const partnerKind = (cardFrom?: 'answer' | 'empty'): PlacedKind => ({
  is: (cl) => cl.type === 'partner',
  mayLand: partnerSpot,
  takeOff: unplacePartner,
  spot: (cat, row) => ({ cat, row }),
  choose: (open, { perCat }, rand) => {
    if (!open.length) return null;
    const fewest = Math.min(...open.map((x) => perCat[x.cat]));
    const pool = open.filter((x) => perCat[x.cat] === fewest);
    return pool[Math.min(pool.length - 1, Math.floor(rand() * pool.length))];
  },
  give: (round, cl) => placePartner(round, cl, cardFrom),
});

/**
 * Scatter `count` 🤝 partner clues over a board (🔀 Randomize; Start game with `keepExisting`, for the ones missing):
 * only on tiles with a written question and answer (partnerSpot: never a Daily Double), spread over the categories (one
 * with the fewest first). Each gets its own rules and cards, or the round's (placePartner; `cardFrom`: their first
 * card, the round's choice when left out). Without `keepExisting` the ones on the board go back to standard tiles first
 * (unplacePartner: a card the host wrote, and rules they changed, are kept for when they're picked again). Returns how
 * many were placed.
 */
export function randomizePartnerTiles(
  round: BoardRound,
  count: number,
  rand = Math.random,
  { keepExisting = false, cardFrom }: { keepExisting?: boolean; cardFrom?: 'answer' | 'empty' } = {},
): number {
  return scatter(round, count, rand, partnerKind(cardFrom), keepExisting);
}

/**
 * More Daily Doubles or 🤝 partner clues on the board than ⭐ Daily Doubles or 🤝 Partner clues says (one made by hand,
 * copied, pasted, used again): the box follows.
 */
export function followDailyDoubles(round: BoardRound): void {
  const placed = dailyDoublesPlaced(round);
  if (placed > (round.dailyDoubleCount ?? 1)) round.dailyDoubleCount = placed;
  followPartners(round);
}

/** More 🤝 partner clues on the board than 🤝 Partner clues says (made by hand, pasted): the box follows. */
export function followPartners(round: BoardRound): void {
  const placed = partnerTilesPlaced(round);
  if (placed > (round.partnerCount ?? 0)) round.partnerCount = placed;
}

/** Delete a row of clues: the ones below move up, and the bottom row value goes. At least 1 row stays. */
export function deleteRow(round: BoardRound, at: number): boolean {
  if (round.values.length <= 1 || at < 0 || at >= round.values.length) return false;
  round.values.pop();
  fitRowOnRight(round);
  for (const cat of round.categories) cat.clues.splice(at, 1);
  return true;
}

/** Move a row of clues (every category's) to another row; the row values stay by position. */
export function moveRow(round: BoardRound, from: number, to: number): boolean {
  const n = round.values.length;
  if (from === to || from < 0 || to < 0 || from >= n || to >= n) return false;
  for (const cat of round.categories) {
    const [c] = cat.clues.splice(from, 1);
    cat.clues.splice(to, 0, c);
  }
  return true;
}

/**
 * How much each new row adds to the one above: the board's most common step between rows (on a tie, the bottom row's),
 * or the one row's value (100 for none). The same whether a row is inserted or the Rows box goes up.
 */
export function rowStep(values: readonly number[]): number {
  if (values.length < 2) return values[0] || 100;
  const seen = new Map<number, number>();
  for (let i = 1; i < values.length; i++) seen.set(values[i] - values[i - 1], (seen.get(values[i] - values[i - 1]) ?? 0) + 1);
  let best = values[values.length - 1] - values[values.length - 2];
  for (const [d, n] of seen) if (n > seen.get(best)!) best = d;
  return best;
}

export function setRowCount(round: BoardRound, rows: number): void {
  rows = Math.max(1, Math.min(10, Math.floor(rows)));
  const cur = round.values.length;
  if (rows > cur) {
    const step = rowStep(round.values);
    for (let i = cur; i < rows; i++) round.values.push((round.values[i - 1] ?? 0) + step);
  } else {
    round.values.length = rows;
  }
  fitRowOnRight(round);
  for (const cat of round.categories) {
    while (cat.clues.length < rows) cat.clues.push(newClue());
    cat.clues.length = rows;
  }
}

/**
 * A new category at `at`. At the end it's "Category 7" (its position, else the next number not taken); one put
 * between others is a "New category" (numbered, "New category 2", when that's taken), not a number out of place.
 */
export function addCategory(round: BoardRound, at = round.categories.length): void {
  if (round.categories.length >= 10) return;
  const taken = new Set(round.categories.map((c) => c.title.trim()));
  const free = (name: (n: number) => string, from: number) => {
    let n = from;
    while (taken.has(name(n))) n++;
    return name(n);
  };
  const title =
    at >= round.categories.length ? free((n) => `Category ${n}`, round.categories.length + 1) : free((n) => (n > 1 ? `New category ${n}` : 'New category'), 1);
  round.categories.splice(at, 0, newCategory(round.values.length, title));
}

export function removeCategory(round: BoardRound, index: number): void {
  if (round.categories.length <= 1) return;
  round.categories.splice(index, 1);
}

export function moveCategory(round: BoardRound, from: number, to: number): void {
  if (to < 0 || to >= round.categories.length) return;
  const [c] = round.categories.splice(from, 1);
  round.categories.splice(to, 0, c);
}

export function duplicateCategory(round: BoardRound, index: number): void {
  if (round.categories.length >= 10) return;
  const copy = clone(round.categories[index]);
  copy.id = newId();
  // Every clue, and its slides' items, with ids of its own (as a copied clue has).
  copy.clues = copy.clues.map(copyClue);
  if (copy.title.trim()) copy.title += ' (copy)';
  round.categories.splice(index + 1, 0, copy);
}

/**
 * A copied category pasted over column `ci`: its name, picture, 🎁 reward and clues (each with ids of its own), the
 * column keeping its place and its id. A row it has no clue for is left empty. Returns how many of its clues didn't fit
 * (it had more rows than this board).
 */
export function pasteCategory(round: BoardRound, ci: number, from: Category): number {
  const cat = round.categories[ci];
  if (!cat) return 0;
  const copy = clone(from);
  cat.title = copy.title;
  if (copy.onRight?.length) copy.onRight = copy.onRight.map((a) => ({ ...a, id: newId() }));
  else delete copy.onRight;
  for (const k of ['image', 'imageFit', 'showTitleOverImage', 'onRight'] as const) {
    if (copy[k] === undefined) delete cat[k];
    else (cat as Record<typeof k, unknown>)[k] = copy[k];
  }
  const rows = round.values.length;
  cat.clues = Array.from({ length: rows }, (_, i) => (copy.clues[i] ? copyClue(copy.clues[i]) : newClue()));
  return Math.max(0, copy.clues.length - rows);
}

/** Multiply all row values of a round (e.g. ×2 for Double Jeopardy). */
export function scaleValues(round: BoardRound, factor: number): void {
  round.values = round.values.map((v) => Math.round(v * factor));
  // Tiles with a value of their own go with them.
  for (const c of round.categories) for (const cl of c.clues) if (cl.value !== null && cl.value !== undefined) cl.value = Math.round(cl.value * factor);
}

/**
 * 🙈 Hide (or stop hiding) in play the value of every tile of a row or a category: each playable tile is ticked by itself
 * (Clue.hideValue), so a row added later isn't hidden. Empty tiles are left as they are. Returns how many changed.
 */
export function setValuesHidden(round: BoardRound, where: { row: number } | { cat: number }, on: boolean): number {
  const clues = 'row' in where ? round.categories.map((c) => c.clues[where.row]) : (round.categories[where.cat]?.clues ?? []);
  let n = 0;
  for (const cl of clues) {
    if (!cl || cl.empty || !!cl.hideValue === on) continue;
    if (on) cl.hideValue = true;
    else delete cl.hideValue;
    n++;
  }
  return n;
}

/** Deep copy of plain game data (works on Svelte state proxies, unlike structuredClone). */
export function clone<T>(v: T): T {
  return JSON.parse(JSON.stringify(v));
}

// ---------- Slide text styles ----------

/** A text's style: its font and color, and the rest of its look (what 🎨 Theme → Clue text keeps, theme.ts). */
export const STYLE_KEYS = ['font', 'color', ...CLUE_LOOK_KEYS] as const;

export function copyTextStyle(from: TextEl, to: TextEl): void {
  // Optional effects (outline, glow, background box) are undefined when off; clone() can't copy that.
  for (const k of STYLE_KEYS) (to as unknown as Record<string, unknown>)[k] = from[k] === undefined ? undefined : clone(from[k]);
}

/**
 * The main text elements that "Use this style elsewhere" would restyle (never `from` itself).
 * scope: `${'cat' | 'round' | 'game'}-${'q' | 'a' | 'qa'}`; 'cat' needs the category (or finds nothing). 'game-qa',
 * "Everything in the whole game", makes the style the game's clue text: every slide that takes it, 🤫 cards included.
 */
export function textStyleTargets(
  game: Game,
  round: BoardRound | null,
  from: TextEl,
  scope: string,
  category?: Category | null,
  slidesOnly?: SlidesRound,
): TextEl[] {
  const mainOf = (s: Slide) => s.elements.find((e): e is TextEl => e.kind === 'text');
  // (Every slide the clue text reaches: the push makes them all follow it again.)
  if (scope === 'game-qa')
    return clueSlides(game)
      .flatMap((s) => mainOf(s) ?? [])
      .filter((t) => t !== from);
  const [where, which] = scope.split('-');
  const cats =
    where === 'cat' || slidesOnly ? (category ? [category] : []) : (where === 'game' || !round ? boardRounds(game) : [round]).flatMap((r) => r.categories);
  const slides: Slide[] = [];
  for (const c of cats)
    for (const cl of c.clues) {
      if (which.includes('q')) slides.push(...questionSlides(cl));
      if (which.includes('a')) slides.push(cl.answerSlide);
    }
  if (where === 'game')
    for (const r of [...game.rounds.filter(isFinal), ...(game.tiebreaker ? [game.tiebreaker] : [])]) {
      if (which.includes('q')) slides.push(...questionSlides(r));
      if (which.includes('a')) slides.push(r.answerSlide);
    }
  // Slides rounds' slides go with the questions (the whole game's, or this slides round's own: `round` is a board).
  if (which.includes('q')) for (const r of game.rounds.filter(isSlides)) if (where === 'game' || slidesOnly?.id === r.id) slides.push(...questionSlides(r));
  const out: TextEl[] = [];
  for (const s of slides) {
    const t = mainOf(s);
    if (t && t !== from) out.push(t);
  }
  return out;
}

/**
 * "This round" for a Final round or the tiebreaker: the main text of its own question slides and/or its answer (never
 * `from` itself). scope as for textStyleTargets.
 */
export function ownTextTargets(holder: Pick<Clue, 'questionSlide' | 'extraSlides' | 'answerSlide'>, from: TextEl, scope: string): TextEl[] {
  const which = scope.split('-')[1] ?? '';
  const slides = [...(which.includes('q') ? questionSlides(holder) : []), ...(which.includes('a') ? [holder.answerSlide] : [])];
  return slides.flatMap((s) => s.elements.find((e): e is TextEl => e.kind === 'text') ?? []).filter((t) => t !== from);
}

/** Copy `from`'s style onto `targets`. Returns a function that puts their previous styles back. */
export function restyle(from: TextEl, targets: TextEl[]): () => void {
  const before = targets.map((t) => clone(t));
  for (const t of targets) copyTextStyle(from, t);
  return () => targets.forEach((t, i) => copyTextStyle(before[i], t));
}

/** Fresh ids for a copied round and everything in it (categories, clues, slide elements, decor). */
export function reidRound<R extends Round>(round: R, ids = new Map<string, string>()): R {
  const reSlide = (s: Slide) =>
    s.elements.forEach((e) => {
      const n = newId();
      ids.set(e.id, n);
      e.id = n;
    });
  round.id = newId();
  if (isBoard(round)) {
    for (const c of round.categories) {
      c.id = newId();
      for (const cl of c.clues) {
        cl.id = newId();
        reSlide(cl.questionSlide);
        reSlide(cl.answerSlide);
        for (const sl of [...(cl.extraSlides ?? []), ...cardSlides(cl)]) {
          sl.id = newId();
          reSlide(sl);
        }
      }
    }
    for (const d of round.decor ?? []) d.id = newId();
  } else if (isFinal(round)) {
    reSlide(round.questionSlide);
    // (Its 🤫 cards too: two Finals with one card's id would mix up Find, undo places and a card sent by reference.)
    for (const sl of [...(round.extraSlides ?? []), ...cardSlides(round)]) {
      sl.id = newId();
      reSlide(sl);
    }
    reSlide(round.answerSlide);
  } else if (isSlides(round)) {
    reSlide(round.questionSlide);
    for (const sl of round.extraSlides ?? []) {
      sl.id = newId();
      reSlide(sl);
    }
  } else if (isBoardGame(round)) {
    // A copy gets its own spaces and zones (and its own board state in play); links and Send to buttons follow the new
    // ids (a zone renamed in the copy is named so there, not by the original's name).
    const spaces = new Map(round.spaces.map((sp) => [sp.id, newId()]));
    for (const [from, to] of spaces) ids.set(from, to);
    const zones = new Map(round.zones.map((z) => [z.id, newId()]));
    for (const z of round.zones) z.id = zones.get(z.id)!;
    for (const sp of round.spaces) {
      sp.id = spaces.get(sp.id)!;
      sp.next = sp.next.map((n) => spaces.get(n) ?? n);
    }
    // (Every button of the round, its spaces' and its zones'.)
    for (const a of boardActions(round)) {
      a.id = newId();
      if (a.do === 'goto' && a.space) a.space = spaces.get(a.space) ?? a.space;
      if (a.do === 'goto' && a.zone) a.zone = zones.get(a.zone) ?? a.zone;
    }
    if (round.start) round.start = spaces.get(round.start) ?? round.start;
    reSlide(round.slide);
    for (const z of round.zones) reSlide(z.slide);
  }
  // 👁 Show / 🙈 Hide buttons anywhere in it (a space's, a tile's reward, a slide's button) aim at the copy's own items
  // and spaces. (`ids` keeps every new id by its old one: a round copied into a game retargets the wheels it brings too.)
  retargetShows(round, ids);
  return round;
}

/** 👁 Show / 🙈 Hide buttons anywhere in `what` aimed at a slide item or a space of `ids` (old id → new) aim at the new one. */
export function retargetShows(what: unknown, ids: ReadonlyMap<string, string>): void {
  if (!ids.size || !what || typeof what !== 'object') return;
  if (Array.isArray(what)) return what.forEach((x) => retargetShows(x, ids));
  const o = what as Record<string, unknown>;
  if (o.do === 'reveal' || o.do === 'hide')
    for (const k of ['item', 'space'] as const) {
      const id = o[k];
      if (typeof id === 'string' && ids.has(id)) o[k] = ids.get(id);
    }
  for (const v of Object.values(o)) retargetShows(v, ids);
}
