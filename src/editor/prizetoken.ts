// 💠 Prizes in a tile's editor (docs/JUST-SLIDES-SPEC.md, area G): what a picture or words that give a token say of it, and
// the one way a token is made from a tile's slide (the 💠 Prize section's "New token from this picture…").
import { editedGame, toast } from '../lib/app.svelte';
import { step } from '../lib/history.svelte';
import type { Game, Id, SlideElement, StatField } from '../lib/model';
import { newPrizeToken, prizeProblem, prizeQty, tokenNamed } from '../lib/prizes';
import { HOST_VIEWER, tokenWords } from '../lib/visibility';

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

/**
 * The token called `name` given to `use`: a new one (on the plates, one of a kind, with the picture `media`), in one step
 * called `label`; or the one of that name this game has, with a toast that says so.
 */
export function usePrizeToken(name: string, label: string, use: (f: StatField) => void, media?: Id): void {
  const game = editedGame();
  const was = tokenNamed(game, name);
  if (!was) return step(label, () => use(newPrizeToken(game, name, media).f));
  step(null, () => use(was));
  toast(`“${was.name}” is a token already: this picture gives it now`);
}
