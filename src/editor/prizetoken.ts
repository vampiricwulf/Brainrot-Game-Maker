// 💠 Prizes in a tile's editor (docs/JUST-SLIDES-SPEC.md, area G): what a picture or words that give a token say of it, and
// the one way a token is made from a tile's slide (the 💠 Prize section's "New token from this picture…", and 💠 Tokens ▾ ›
// ＋ Add new token… above the slide).
import { editedGame, toast } from '../lib/app.svelte';
import { freeSpot } from '../lib/editing';
import { step } from '../lib/history.svelte';
import type { Game, Id, SlideElement, StatField } from '../lib/model';
import { newPrizeToken, prizeProblem, prizeQty, tokenNamed } from '../lib/prizes';
import { HOST_VIEWER, tokenWords } from '../lib/visibility';
import { tokenItem } from './tokenitem';

/** Can it be a prize: a picture or a text box (model.ts repairGives). */
export const canGive = (el: SlideElement): boolean => el.kind === 'image' || el.kind === 'text';

/** What an item that gives a token wears in the editor, never in play: "💠 Mario", "💠 3 🎟 Tickets", "💠 ⚠" (it gives nothing). */
export function prizeBadge(game: Game, el: SlideElement): string | undefined {
  if (!el.gives || !canGive(el)) return undefined;
  const f = game.statFields?.find((x) => x.id === el.gives?.token);
  return f && !prizeProblem(game, el.gives) ? `💠 ${tokenWords(f, prizeQty(el, f), HOST_VIEWER)}` : '💠 ⚠';
}

/** Why a prize gives nothing, as its select's choice (as a pile's in ObjectPanel), or null: it's one of the tokens. */
export function lostPrize(game: Game, token: Id): string | null {
  const f = game.statFields?.find((x) => x.id === token);
  if (!f) return '⚠ Deleted token — pick another';
  if (f.type !== 'number') return '⚠ Not a token — pick another';
  return f.owner ? '⚠ Not a player’s token — pick another' : null;
}

/** A token as a prize on a tile's slide: its picture, or its words, set to give it, not right on top of one of `on`'s items. */
export function prizeItem(f: StatField, on: readonly SlideElement[] = []): SlideElement {
  const el: SlideElement = { ...tokenItem(f), gives: { token: f.id } };
  return Object.assign(el, freeSpot(el, [...on]));
}

/**
 * The token called `name` given to `use`: a new one (on the plates, one of a kind, with the picture `media`), in one step
 * called `label`; or the one of that name this game has, with a toast that says so. That one with no picture of its own,
 * called with a picture, takes it as its picture in the same step (HOST-UX-SPEC 1.8).
 */
export function usePrizeToken(name: string, label: string, use: (f: StatField) => void, media?: Id): void {
  const game = editedGame();
  const was = tokenNamed(game, name);
  if (!was) return step(label, () => use(newPrizeToken(game, name, media).f));
  if (media && !was.icon) {
    step(`“${was.name}” gets this picture, which gives it`, () => {
      was.icon = media;
      use(was);
    });
    return void toast(`“${was.name}” is a token already: this picture gives it now, and is its picture`);
  }
  step(null, () => use(was));
  toast(`“${was.name}” is a token already: this picture gives it now`);
}
