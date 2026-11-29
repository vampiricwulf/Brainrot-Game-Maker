// The item picked on the stage (one the host put there during the game): its frame and handles show on the host's
// stage, and Delete, the arrows and its menu act on it. Only the host's window has any of this.

/** The picked item's id, or null. */
export const stageSel = $state<{ id: string | null }>({ id: null });

/** Nothing picked (Esc, a click beside it, the item gone). */
export function unpick(): void {
  stageSel.id = null;
}
