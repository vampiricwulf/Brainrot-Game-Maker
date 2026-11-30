// The item picked on the stage (one the host put there during the game): its frame and handles show on the host's
// stage, and Delete, the arrows and its menu act on it. Only the host's window has any of this.

/**
 * The picked item's id, or null. `dragging`: it's being dragged (moved, resized or turned) now. Play isn't saved
 * meanwhile: the drag is one step, saved once it's let go.
 */
export const stageSel = $state<{ id: string | null; dragging: boolean }>({ id: null, dragging: false });

/** Nothing picked (Esc, a click beside it, the item gone). */
export function unpick(): void {
  stageSel.id = null;
  // (One gone mid-drag, undone say, never lets go: play is saved again.)
  stageSel.dragging = false;
}
