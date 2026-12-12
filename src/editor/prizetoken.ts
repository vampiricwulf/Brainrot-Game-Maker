// 💠 Prizes in a tile's editor (docs/JUST-SLIDES-SPEC.md, area G): what a picture or words that give a token say of it; and
// the one way the editor makes a token from the New token box (TokenBox.svelte: a tile's prize, a screen's pile, a list's
// ＋ New token…).
import { app, editedGame, toast } from '../lib/app.svelte';
import { freeSpot } from '../lib/editing';
import { step } from '../lib/history.svelte';
import type { Game, Id, SlideElement, StatField } from '../lib/model';
import { addToken, tokenNamed, type TokenDraft } from '../lib/newtoken';
import { prizeProblem, prizeQty } from '../lib/prizes';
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
 * The token a New token box made (`draft`, or `had`, the one of its name the game has: TokenBox's onmake) given to `use`:
 * a new one added to the game being edited, in one step called `label`; or the one of that name this game has, with a
 * toast that says so. That one with no picture of its own, given a draft with a picture, takes it as its picture in the
 * same step (HOST-UX-SPEC 1.8). Live in play (✎ Edit screen) there's no editor history: no step. `lost`: what `use`
 * throws away (a thing made a pile: tokenitem.ts pileDrops), said as a class change says it, "(removed its stats)", with
 * Undo (live in play, where there is no Undo, in a toast). Returns the token.
 */
export function makeToken(draft: TokenDraft, label: string, use: (f: StatField) => void, had?: StatField, lost: readonly string[] = []): StatField {
  const game = editedGame();
  const removed = lost.length ? ` (removed its ${lost.join(', ')})` : '';
  const run = <T>(name: string | null, fn: () => T): T => {
    if (!app.editGame) return step(name, fn, name && removed ? { notify: true } : undefined);
    const r = fn();
    if (name && removed) toast(name);
    return r;
  };
  const was = had ?? tokenNamed(game, draft.name);
  if (!was)
    return run(label + removed, () => {
      const f = addToken(game, draft);
      use(f);
      return f;
    });
  const media = draft.look === 'picture' ? draft.icon : undefined;
  if (media && !was.icon) {
    run(`“${was.name}” gets this picture, which gives it${removed}`, () => {
      was.icon = media;
      use(was);
    });
    toast(`“${was.name}” is a token already: this picture gives it now, and is its picture${removed}`);
    return was;
  }
  run(null, () => use(was));
  toast(`“${was.name}” is a token already: this ${draft.look === 'picture' ? 'picture gives' : 'gives'} it now${removed}`);
  return was;
}
