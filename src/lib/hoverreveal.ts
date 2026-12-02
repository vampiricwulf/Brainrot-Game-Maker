// When the desktop app's frameless audience window shows its own controls (✕ Close, the strip to drag it by): only
// while the mouse is over it and has moved in the last moments. The window is captured on stream, so nothing shows
// while the cursor is still or away.

/** How long the controls stay after the mouse last moved. */
export const REVEAL_MS = 2000;

export interface HoverReveal {
  /**
   * A mousemove at screen point (x, y). Only a move from another point counts: the first one after start or a leave only
   * says where the pointer is (Windows sends one when the window opens or is uncovered under a still cursor), and one at
   * the same point as the last (the page moved under a still cursor) doesn't count either.
   */
  move(x: number, y: number): void;
  /** The pointer left the window: hide now. */
  leave(): void;
  /** Stop the timer (the window's page goes away). */
  dispose(): void;
}

/** Calls `onChange` with whether the controls show, each time that changes. */
export function hoverReveal(onChange: (shown: boolean) => void, ms = REVEAL_MS): HoverReveal {
  let shown = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let last: { x: number; y: number } | null = null;
  const set = (v: boolean) => {
    if (v === shown) return;
    shown = v;
    onChange(v);
  };
  return {
    move(x, y) {
      const from = last;
      last = { x, y };
      if (!from || (from.x === x && from.y === y)) return;
      set(true);
      clearTimeout(timer);
      timer = setTimeout(() => set(false), ms);
    },
    leave() {
      clearTimeout(timer);
      last = null;
      set(false);
    },
    dispose() {
      clearTimeout(timer);
    },
  };
}
