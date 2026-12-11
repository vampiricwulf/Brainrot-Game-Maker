// Host drags that end on something else in the window: an avatar onto a screen (on a map, or a split-view pane) or a
// party, a piece onto a space or a zone, a token onto a player (or an RPG screen). What's under the pointer lights up while
// dragging. Only the host's window has any of this: the audience window never takes pointer input.

import type { PlateThing } from '../lib/toolset';
import type { BankResult } from './rpg/hostops';

/**
 * What a drag is over now, as '<kind>:<id>' ('screen:…', 'party:…', 'player:…', 'space:…', 'zone:…', 'bank:…': a name
 * in the 🏦 Bank), or null.
 */
export const dropHover = $state<{ at: string | null }>({ at: null });

/**
 * An avatar dragged off the stage (onto the minimap or a party's chip): the stage clips it, so a small copy follows the
 * pointer over the host panel (window coordinates).
 */
export const dragGhost = $state<{ now: { x: number; y: number; player: { name: string; color: string; avatar?: string } } | null }>({ now: null });

/**
 * A token dragged out of the 🏦 Bank (Bank.svelte): from nobody (`from: null`), `n` of it (its How many box), and
 * `give`, the Bank's own give to the one player it's dropped on (`move`: Shift held at the drop), which says what to
 * toast or what to ask (hostops.ts bankGive). Dropped on a name in the Bank, a score plate (the tools row's backdrop
 * takes that drop: ToolLauncher), or a card in 👥 Players; nowhere else (never an RPG screen).
 */
export type BankDrag = { from: null; entryId: string; n: number; give: (to: string, move: boolean) => BankResult };

/**
 * A token being dragged from a player's card or score plate (browser drag and drop, which can't read what's dragged
 * until the drop): whose it is, which token (`entryId`: its id), and how many go. Or one from the 🏦 Bank: `from` null.
 */
export const itemDrag = $state<{ now: { from: string; entryId: string; n: number } | BankDrag | null }>({ now: null });

/**
 * A score plate's "+N" opened on the host's copy (PlateMore.svelte): whose plate, the "+N" chip it opened from, and the
 * chips it stands for, kept current by the plate's bar (`bar`: which ScoreBar opened it). Not drawn inside the bar (the
 * stage is scaled, and in one window it's what viewers see): Play draws it in the host panel's tools row. `shown`: a
 * PlateMore is there to draw it (not with the controls hidden), so "+N" opens it; else a click on it picks, as before.
 */
export const plateMore = $state<{ now: { player: string; anchor: HTMLElement; things: PlateThing[]; bar: symbol } | null; shown: boolean }>({
  now: null,
  shown: false,
});

/**
 * The RPG stage's menu's ▭ Select in a box: the next press-and-drag on a screen draws a box, even from a player or an
 * object, with no key held (Esc puts it away).
 */
export const boxNext = $state<{ on: boolean }>({ on: false });

/** A drag is over (dropped, or let go anywhere): nothing is lit up any more. */
export function dragDone(): void {
  itemDrag.now = null;
  dropHover.at = null;
}

/**
 * The topmost element under a point that is (or is inside) one matching `selector`, skipping the element being
 * dragged: it follows the pointer, so it's under it too.
 */
export function dropTarget(x: number, y: number, selector: string, dragged?: Element | null): HTMLElement | null {
  for (const el of document.elementsFromPoint(x, y)) {
    if (dragged?.contains(el)) continue;
    const t = el.closest<HTMLElement>(selector);
    if (t) return t;
  }
  return null;
}
