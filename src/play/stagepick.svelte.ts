// The item picked on the stage (one the host put there during the game): its frame and handles show on the host's
// stage, and Delete, the arrows and its menu act on it. Only the host's window has any of this.

/**
 * The picked item's id, or null. `dragging`: it's being dragged (moved, resized or turned) now. Play isn't saved
 * meanwhile: the drag is one step, saved once it's let go.
 */
export const stageSel = $state<{ id: string | null; dragging: boolean }>({ id: null, dragging: false });

/**
 * What ends the drag under way (the handles' own, set as an item is pressed): one at a time, and ended at once, so
 * whatever comes next (the item put down, an Undo, the stage moving on) finds the drag closed as its own step.
 */
let ender: (() => void) | null = null;
export function setDragEnder(fn: (() => void) | null): void {
  ender = fn;
}
/** The drag's ender is still this one (so only its own handles clear it). */
export const dragEnderIs = (fn: () => void): boolean => ender === fn;
/** End the drag under way, if any, where it is: what it moved is one step, and its pointer moves nothing more. */
export function endStageDrag(): void {
  const end = ender;
  ender = null;
  end?.();
}

/** Nothing picked (Esc, a click beside it, the item gone). */
export function unpick(): void {
  // (Its handles go with it, and the pointer they held: a drag by one of them ends here, not on a later hover.)
  endStageDrag();
  stageSel.id = null;
  // (One gone mid-drag, undone say, never lets go: play is saved again.)
  stageSel.dragging = false;
}
