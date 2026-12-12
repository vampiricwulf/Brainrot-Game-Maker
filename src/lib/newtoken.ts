// One "make a token" box (docs/HOST-UX-SPEC.md, Package 2): what a new token starts as, made from a thing (a picture, a
// text box, a board space) or from a bare name, and what stands in its way. The box is TokenBox.svelte, the same in the
// editor and in a show; this is its logic.
import type { Game, Id, StatField } from './model';
import { newStatField, nextTokenColor, playerTokens } from './toolset';
import { HOST_VIEWER, statSeenBy, type Viewer } from './visibility';

/**
 * What a new token is made from: a picture (`media`, its file, left out when the file is gone; `name`, a name the host
 * typed for it, never a file's), a text box (its words), a board space (its name, picture or emoji), or nothing (a bare
 * name: the Bank, a player's card, a list's ＋ New token…).
 */
export type TokenSource =
  { kind: 'image'; media?: Id; name?: string } | { kind: 'text'; text: string } | { kind: 'space'; name: string; icon?: Id; mark?: string } | null | undefined;

/**
 * A token being made, as the box holds it. `look`: what it looks like, from what it's made of: this picture (`icon`), its
 * words (no picture), a space's emoji (`symbol`), or an emoji the host types (`symbol`, may stay empty).
 */
export interface TokenDraft {
  name: string;
  look: 'picture' | 'words' | 'mark' | 'emoji';
  icon?: Id;
  symbol?: string;
  /** One of a kind: one player holds it at a time. */
  unique: boolean;
  /** On the plates: shows on its holder's score plate. */
  onPlates: boolean;
  /** 🔒 Host only: viewers never see it, or who holds it. */
  hidden: boolean;
}

/** A name's longest start taken from a text box's words. */
export const DRAFT_NAME_MAX = 40;

/** A text box's words as a name: their first line with words in it, to 40 letters. */
export function wordsName(text: string): string {
  const line =
    text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .find(Boolean) ?? '';
  return [...line].slice(0, DRAFT_NAME_MAX).join('').trim();
}

/**
 * The box as it opens for `from`. Its name is only ever words the host typed (a text box's, an object's Name, a space's
 * name), never a file's. Made from a thing it starts one of a kind and on the plates; from a bare name, a count on the
 * plates. 🔒 Host only starts off.
 */
export function tokenDraft(from?: TokenSource): TokenDraft {
  const ticks = { unique: !!from, onPlates: true, hidden: false };
  if (!from) return { name: '', look: 'emoji', symbol: '', ...ticks };
  if (from.kind === 'text') return { name: wordsName(from.text), look: 'words', ...ticks };
  if (from.kind === 'image')
    return from.media
      ? { name: from.name?.trim() ?? '', look: 'picture', icon: from.media, ...ticks }
      : { name: from.name?.trim() ?? '', look: 'emoji', symbol: '', ...ticks };
  if (from.icon) return { name: from.name.trim(), look: 'picture', icon: from.icon, ...ticks };
  if (from.mark?.trim()) return { name: from.name.trim(), look: 'mark', symbol: from.mark.trim(), ...ticks };
  return { name: from.name.trim(), look: 'emoji', symbol: '', ...ticks };
}

/**
 * The box as it opens on token `f` to change it (a token made in a show: its ✎ This token…): its name, its picture (or
 * its emoji, which may be changed) and its ticks as they are.
 */
export function draftOf(f: StatField): TokenDraft {
  const ticks = { unique: !!f.unique, onPlates: !!f.onPlates, hidden: f.audience === 'hidden' };
  return f.icon ? { name: f.name, look: 'picture', icon: f.icon, ...ticks } : { name: f.name, look: 'emoji', symbol: f.symbol ?? '', ...ticks };
}

/**
 * The player token called `name` in this game (any case), or else the one whose words the app writes for it, its emoji
 * (💠 without one) before its name ("🪙 Gold", "💠 Peach": a pile's or a prize's words, made a token again).
 */
export function tokenNamed(game: Pick<Game, 'statFields'>, name: string): StatField | undefined {
  const key = name.trim().toLowerCase();
  if (!key) return undefined;
  const all = playerTokens(game as Game);
  const own = (f: StatField) => f.name.trim().toLowerCase();
  return all.find((f) => own(f) === key) ?? all.find((f) => `${f.symbol || '💠'} ${own(f)}`.toLowerCase() === key);
}

/**
 * The token a draft makes: each player's own, from 0 and never below, seen on the player sheet (🔒: never), on the plates
 * (not a 🔒 one) and one of a kind as ticked, with its picture or its emoji, in the next color `game` has free. Not added to anything.
 */
export function tokenFrom(draft: TokenDraft, game: Pick<Game, 'statFields'>): StatField {
  const symbol = draft.look === 'picture' || draft.look === 'words' ? '' : (draft.symbol ?? '').trim();
  return {
    ...newStatField(draft.name.trim()),
    min: 0,
    audience: draft.hidden ? 'hidden' : 'sheet',
    // (Never a 🔒 one: the plates are on stream.)
    ...(draft.onPlates && !draft.hidden ? { onPlates: true as const } : {}),
    ...(draft.unique ? { unique: true as const } : {}),
    ...(draft.look === 'picture' && draft.icon ? { icon: draft.icon } : {}),
    ...(symbol ? { symbol } : {}),
    color: nextTokenColor(game),
  };
}

/** The draft's token added to the game's tokens (the one in it, to change further). (No step: inside the caller's.) */
export function addToken(game: Game, draft: TokenDraft): StatField {
  game.statFields = [...(game.statFields ?? []), tokenFrom(draft, game)];
  return game.statFields.at(-1)!;
}

/**
 * What stands in a draft's way: no name yet ('empty': nothing can be made), a name the game has ('use': the box gives that
 * token instead, its own ticks kept), or, for `viewer` (the panel in one window), a name of a token it may not say
 * ('refused': a 🔒 one masked to it, or one `heldBack` says viewers haven't seen, a prize not out yet). Null: it can be made.
 * `self`: the token the box changes (its ✎ This token…): its own name is no problem, and another's is refused, as a
 * rename can't become another token ("“Crown” is a token already").
 */
export type DraftProblem = { kind: 'empty'; say: string } | { kind: 'use'; f: StatField; say: string } | { kind: 'refused'; say: string };

export function draftProblem(
  game: Pick<Game, 'statFields'>,
  draft: Pick<TokenDraft, 'name'>,
  viewer: Viewer = HOST_VIEWER,
  heldBack?: (f: StatField) => boolean,
  self?: Id,
): DraftProblem | null {
  const name = draft.name.trim();
  if (!name) return { kind: 'empty', say: 'Type its name first' };
  const f = tokenNamed(game, name);
  if (!f || f.id === self) return null;
  if (!statSeenBy(f, viewer) || heldBack?.(f)) return { kind: 'refused', say: 'Pick another name' };
  if (self) return { kind: 'refused', say: `“${f.name}” is a token already` };
  return { kind: 'use', f, say: `“${f.name}” is a token already: this uses it` };
}
