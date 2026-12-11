// 🙈 Hidden in play, a tile's tick beside its Value (Clue.hideValue): what the editor says of it, and of the Tile shows box,
// whose words viewers see in the value's place. Nothing in a show reads the tick itself (hidden.ts' valueHidden).
import { hidWords } from '../lib/historylabel';
import { step, type StepOptions } from '../lib/history.svelte';
import type { Clue } from '../lib/model';

type Tile = Pick<Clue, 'hideValue' | 'tileFace'>;

const words = (clue: Tile): string => clue.tileFace?.text?.replace(/\s+/g, ' ').trim() ?? '';
/** Its face is its picture alone: no “?” and no number is ever drawn over it. */
const pictureOnly = (clue: Tile): boolean => !!clue.tileFace?.image && !words(clue);

/** The tick's tooltip. */
export function hideTitle(clue: Tile): string {
  if (pictureOnly(clue)) return 'The tile keeps its picture. Its value is not said anywhere until you press 👁 Show value in play; giving points shows it too.';
  const seen = words(clue) ? `“${words(clue)}” on the tile` : '“?” on the tile (or what Tile shows says)';
  return `Viewers see ${seen} until you press 👁 Show value in play. Giving points shows it too.`;
}

/** The tooltip of 🙈 Value hidden in play in the tile's menu on the board page. */
export function hideHint(clue: Tile): string {
  if (clue.hideValue) return '👁 Viewers see the value again';
  return pictureOnly(clue) ? hideTitle(clue) : `Viewers see “${words(clue) || '?'}” in its place until you show it in play`;
}

/**
 * 🙈 for a whole row or a whole category in its menu (`clues`: its tiles): which way it goes (on, unless every tile played
 * is ticked already), and whether there's a tile to tick. An Empty tile isn't one. A tile with words or a picture of its own
 * shows those, so “?” is promised alone only where none has.
 */
export function hideAll(clues: readonly (Tile & Pick<Clue, 'empty'>)[]): { on: boolean; none: boolean; hint: string } {
  const played = clues.filter((c) => !c.empty);
  const on = !played.length || !played.every((c) => c.hideValue);
  const own = played.some((c) => !!words(c) || !!c.tileFace?.image);
  const seen = own ? '“?”, or a tile’s own words or picture,' : '“?”';
  return { on, none: !played.length, hint: on ? `Viewers see ${seen} in their place until you show them in play` : 'Viewers see them again' };
}

/** The Tile shows box's tooltip: what its words do, and (the tick off) what they don't. */
export const faceTitle = (clue: Tile): string =>
  clue.hideValue
    ? 'Viewers see this on the tile until you show its value in play'
    : 'Shown on the board tile instead of the value. Only the tile changes: the value is still said once the tile opens. To hide it everywhere, tick 🙈 Hidden in play beside Value.';

/** The grey words in the Tile shows box: what the tile's face is with nothing typed there. */
export const facePlaceholder = (clue: Tile): string => (clue.tileFace?.image ? 'the picture' : clue.hideValue ? '?' : 'the value');

/** Tick (or untick) a tile's 🙈 Hidden in play, as one step. `name`: "Memes $400". */
export function setHideValue(clue: Clue, on: boolean, name: string, opts?: StepOptions): void {
  step(
    hidWords(`the value of ${name}`, on),
    () => {
      if (on) clue.hideValue = true;
      else delete clue.hideValue;
    },
    opts,
  );
}
