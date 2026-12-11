// The game's clue text (🎨 Theme → Clue text): one style for the main text of every question and answer slide (board
// clues and their 🤫 cards, Final rounds and theirs, slides rounds, the tiebreaker and its): a font, a color and the rest of a
// whole look (size, weight, outline…: Theme.clueLook). A clue whose text was given a look of its own keeps it, field by
// field: one with its own size still takes a new color.
import {
  cardSlides,
  isBoard,
  isFinal,
  isSlides,
  newTextEl,
  questionSlides,
  slidesOfClue,
  type Action,
  type Clue,
  type Game,
  type Slide,
  type TextEl,
} from './model';
import { cardTitle } from './phonecard';
import { CLUE_LOOK_KEYS, type ClueLook, type ClueLookKey, type Theme } from './theme';

const FACTORY = newTextEl();
/** The font and colour a new text box has. */
export const FACTORY_FONT = FACTORY.font;
export const FACTORY_COLOR = FACTORY.color;

/** A board clue's slides that take the clue text: its question slides, its answer and its 🤫 cards. */
export const textSlidesOf = (clue: Clue): Slide[] => [...slidesOfClue(clue), ...cardSlides(clue)];

/** The question and answer slides of the game: board clues, Final rounds and the tiebreaker (and their cards), slides rounds. */
export function clueSlides(game: Game): Slide[] {
  const out: Slide[] = [];
  for (const r of game.rounds) {
    if (isBoard(r)) for (const c of r.categories) for (const cl of c.clues) out.push(...textSlidesOf(cl));
    else if (isFinal(r)) out.push(...slidesOfClue(r), ...cardSlides(r));
    else if (isSlides(r)) out.push(...questionSlides(r));
  }
  if (game.tiebreaker) out.push(...slidesOfClue(game.tiebreaker), ...cardSlides(game.tiebreaker));
  return out;
}

const mainText = (s: Slide) => s.elements.find((e): e is TextEl => e.kind === 'text');

/** The 🤫 cards the clue text reaches: a tile's, a Final's and the tiebreaker's. */
function clueCards(game: Game): Slide[] {
  const out: Slide[] = [];
  for (const r of game.rounds) {
    if (isBoard(r)) for (const c of r.categories) for (const cl of c.clues) out.push(...cardSlides(cl));
    else if (isFinal(r)) out.push(...cardSlides(r));
  }
  if (game.tiebreaker) out.push(...cardSlides(game.tiebreaker));
  return out;
}

/**
 * Restyle the game's main texts (`write`) without changing a 🤫 card's title on the phones, its largest short line
 * (phoneCard): a card whose title would move to another of its texts keeps its main text's size (it reads as a size of
 * its own). The rest of the look still lands, and a card with one text takes the size too.
 */
export function keepCardTitles(game: Game, write: () => void): void {
  const before = clueCards(game).map((s) => ({ s, t: mainText(s), size: mainText(s)?.size, title: cardTitle(s)?.id }));
  write();
  for (const b of before) if (b.t && b.size !== undefined && cardTitle(b.s)?.id !== b.title) b.t.size = b.size;
}

/** A style field of the clue text: its font, its color or one of its look's. */
type Field = 'font' | 'color' | ClueLookKey;
const FIELDS: readonly Field[] = ['font', 'color', ...CLUE_LOOK_KEYS];
type Values = Record<Field, unknown>;

/** The same value (colors and fonts in any case; an effect by what it holds; none whether null or left out). */
function same(a: unknown, b: unknown): boolean {
  a ??= null;
  b ??= null;
  if (typeof a === 'string' && typeof b === 'string') return a.toLowerCase() === b.toLowerCase();
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    const [x, y] = [a as Record<string, unknown>, b as Record<string, unknown>];
    const keys = new Set([...Object.keys(x), ...Object.keys(y)]);
    return [...keys].every((k) => same(x[k], y[k]));
  }
  return a === b;
}

/** A new text box's value of each field. */
const FACTORY_VALUES = Object.fromEntries(FIELDS.map((k) => [k, FACTORY[k] ?? null])) as Values;

/** Does the look hold this field (else: each clue's own)? */
const holds = (look: ClueLook | undefined, k: ClueLookKey) => !!look && Object.hasOwn(look, k) && look[k] !== undefined;

/** What the clue text is, field by field: the theme's, else a new text box's. */
function themeValues(t: Pick<Theme, 'clueFont' | 'clueColor' | 'clueLook'> | undefined): Values {
  const out = { ...FACTORY_VALUES, font: t?.clueFont ?? FACTORY.font, color: t?.clueColor ?? FACTORY.color };
  for (const k of CLUE_LOOK_KEYS) if (holds(t?.clueLook, k)) out[k] = t!.clueLook![k];
  return out;
}

/** Put one field on a text (a copy: one effect object is never shared by two texts; none: taken off). */
function write(t: TextEl, k: Field, v: unknown): void {
  (t as unknown as Record<string, unknown>)[k] = v === null || v === undefined ? undefined : typeof v === 'object' ? JSON.parse(JSON.stringify(v)) : v;
}

/**
 * The game's main texts that still follow the clue text take `now`, field by field. A text follows a field while its
 * value is `was`'s; for the font and the colour, a new text box's too (an older game's clues, from before a default was
 * set). Not for the rest of the look: there a new box's value (bold, centred, its drop shadow) is a choice of its own as
 * often as not. Returns how many texts changed.
 */
function follow(game: Game, was: Values, now: Values, fields: readonly Field[]): number {
  let n = 0;
  keepCardTitles(game, () => {
    for (const s of clueSlides(game)) {
      const t = mainText(s);
      if (!t) continue;
      let changed = false;
      for (const k of fields) {
        const v = t[k];
        if ((same(v, was[k]) || ((k === 'font' || k === 'color') && same(v, FACTORY_VALUES[k]))) && !same(v, now[k])) {
          write(t, k, now[k]);
          changed = true;
        }
      }
      if (changed) n++;
    }
  });
  return n;
}

/**
 * Change the default: every main text with the old default (or a new text box's font or colour) takes the new one.
 * Returns how many changed. `to` undefined: back to a new text box's look.
 */
export function setClueText(game: Game, key: 'font' | 'color', to: string | undefined): number {
  const was = themeValues(game.theme);
  game.theme[key === 'font' ? 'clueFont' : 'clueColor'] = to;
  return follow(game, was, themeValues(game.theme), [key]);
}

/**
 * Change the rest of the look (✕ Reset look, a theme put on): every main text that follows a field takes its new value.
 * Returns how many changed. `to` undefined (or empty): each clue's own, a new text box's look.
 */
export function setClueLook(game: Game, to: ClueLook | undefined): number {
  const was = themeValues(game.theme);
  game.theme.clueLook = to && Object.keys(to).length ? (JSON.parse(JSON.stringify(to)) as ClueLook) : undefined;
  return follow(game, was, themeValues(game.theme), CLUE_LOOK_KEYS);
}

/** A text's look, every field of it (an effect it hasn't: null), as the theme keeps it. */
export function lookOf(t: TextEl): ClueLook {
  const look: Record<string, unknown> = {};
  for (const k of CLUE_LOOK_KEYS) look[k] = t[k] === undefined ? null : JSON.parse(JSON.stringify(t[k]));
  return look as ClueLook;
}

/**
 * Use this style elsewhere › Everything in the whole game: `from`'s font, color and whole look become the game's clue
 * text (the caller copies it onto every main text, so all of them follow it again).
 */
export function makeClueText(game: Game, from: TextEl): void {
  game.theme.clueFont = from.font;
  game.theme.clueColor = from.color;
  game.theme.clueLook = lookOf(from);
}

/**
 * A new main text takes the clue text (its fields still with a new text box's look). `theme` may be missing (a stage
 * drawn before a game is in).
 */
export function followClueLook(theme: Pick<Theme, 'clueFont' | 'clueColor' | 'clueLook'> | undefined, t: TextEl): void {
  if (!theme) return;
  const now = themeValues(theme);
  const set = (k: Field) => (k === 'font' ? !!theme.clueFont : k === 'color' ? !!theme.clueColor : holds(theme.clueLook, k));
  for (const k of FIELDS) if (set(k) && same(t[k], FACTORY_VALUES[k]) && !same(t[k], now[k])) write(t, k, now[k]);
}

/** New question and answer slides take the default (their main text still has a new text box's look). */
export function followClueText(game: Game, slides: Slide[] = clueSlides(game)): void {
  const { clueFont, clueColor, clueLook } = game.theme;
  if (!clueFont && !clueColor && !clueLook) return;
  for (const s of slides) {
    const t = mainText(s);
    if (t) followClueLook(game.theme, t);
  }
}

/**
 * ❓ Ask a question buttons just made: their question and answer take the clue text, this once (clueSlides leaves
 * buttons out, so a later Theme change doesn't reach them). Only for new ones: pass none that was there before.
 */
export function followQuestionButtons(game: Game, actions: readonly Action[]): void {
  followClueText(
    game,
    actions.flatMap((a) => (a.do === 'question' ? [a.question, a.answer] : [])),
  );
}

/**
 * Make a change that may add slides (a row, a category, an import, a partner clue's cards), then give the clue text to
 * the main texts it made: the ones `slides` had before keep the look they have, one styled by hand included (a bold
 * clue in a look that isn't stays bold). By the text's id, as a step may put in copies of the slides it had. A card the
 * change made a copy of its answer (answerCopied) keeps the answer's look too.
 */
export function followNewClueText<T>(game: Game, slides: () => Slide[], change: () => T): T {
  const had = new Set(slides().flatMap((s) => mainText(s)?.id ?? []));
  const was = answerCopies;
  const copies = (answerCopies = new Set());
  let out: T;
  try {
    out = change();
  } finally {
    answerCopies = was;
  }
  followClueText(
    game,
    slides().filter((s) => {
      const t = mainText(s);
      return !!t && !had.has(t.id) && !copies.has(t.id);
    }),
  );
  return out;
}

/** While followNewClueText makes its change: the ids of the texts copied from an answer then (answerCopied). */
let answerCopies: Set<string> | null = null;

/**
 * A card made a copy of the answer (⧉ Same as the answer, a partner clue's Card 1) is new, but its texts keep the
 * answer's look as it is, one styled by hand included: followNewClueText leaves them out.
 */
export function answerCopied(ids: Iterable<string>): void {
  if (answerCopies) for (const id of ids) answerCopies.add(id);
}

/**
 * A whole theme for the game (a preset, a saved or shared theme, another game's): its clue text font, color and look
 * restyle the questions and answers as the Clue text box would (the ones still with the old default's look).
 */
export function setTheme(game: Game, next: Theme): void {
  const { clueFont, clueColor, clueLook } = next;
  game.theme = { ...next, clueFont: game.theme.clueFont, clueColor: game.theme.clueColor, clueLook: game.theme.clueLook };
  setClueText(game, 'font', clueFont);
  setClueText(game, 'color', clueColor);
  setClueLook(game, clueLook);
}

const ALIGN_WORDS = { left: 'left', center: 'centred', right: 'right' } as const;
/** The Theme page's line for the look: "Look: 72, bold, outline, shadow, centred", or "Look: each clue's own". */
export function lookWords(look: ClueLook | undefined): string {
  if (!look || !Object.keys(look).length) return 'Look: each clue’s own';
  const words: string[] = [];
  if (typeof look.size === 'number') words.push(String(Math.round(look.size)));
  if (typeof look.weight === 'number') words.push(look.weight >= 700 ? 'bold' : 'not bold');
  if (look.italic) words.push('italic');
  if (look.underline) words.push('underlined');
  if (look.uppercase) words.push('all caps');
  if (look.stroke) words.push('outline');
  if (look.shadow) words.push('shadow');
  if (look.glow) words.push('glow');
  if (look.background) words.push('box');
  if (look.align) words.push(ALIGN_WORDS[look.align]);
  if (look.vAlign === 'top' || look.vAlign === 'bottom') words.push(`at the ${look.vAlign}`);
  if (typeof look.lineHeight === 'number' && look.lineHeight !== FACTORY.lineHeight) words.push(`line height ${look.lineHeight}`);
  if (typeof look.letterSpacing === 'number' && look.letterSpacing !== FACTORY.letterSpacing) words.push(`spacing ${look.letterSpacing}`);
  if (look.autoFit) words.push('shrinks to fit');
  return `Look: ${words.length ? words.join(', ') : 'plain'}`;
}
