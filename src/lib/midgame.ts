// A game in progress in one window (the window on stream) is marked in localStorage, with the time: the app opened
// again after the tab was closed (or crashed) mid-game opens on the game's "Be right back" cover, not the editor with
// every clue still to play. A reload in the same tab has its own flag (App's MIDGAME_KEY, in sessionStorage); this one
// outlives the tab. Cleared when the game ends, is discarded, plays in an audience window, or the host picks the editor.

const KEY = 'brainrot.midGameAt';
/** Honoured this long: opening the app days later goes to the editor, as it would. */
export const MIDGAME_MARK_MS = 12 * 60 * 60 * 1000;

/** The mark's text says a game was left mid-way recently enough (not in the future: a clock moved back drops it). */
export function markFresh(raw: string | null, now = Date.now()): boolean {
  const at = raw && /^\d+$/.test(raw) ? Number(raw) : NaN;
  return Number.isFinite(at) && at <= now + 60_000 && now - at < MIDGAME_MARK_MS;
}

/** Mark a one-window game in progress (again: the time moves on). */
export function markMidGame(): void {
  try {
    localStorage.setItem(KEY, String(Date.now()));
  } catch {
    // No local storage: a reopened app shows the editor, as before.
  }
}

export function clearMidGameMark(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // (Nothing stored either.)
  }
}

/** A one-window game was left mid-way, recently (read as the page starts). */
export function midGameMarked(): boolean {
  try {
    return markFresh(localStorage.getItem(KEY));
  } catch {
    return false;
  }
}
