// A box laid over a rectangle of the page (an adventure object's card over the round's box and the tools row): fixed to
// the window, so no scrolling or clipping box around it cuts it off, and kept there while it's open, as the panel
// changes. It starts at the rectangle's left and top, is as wide as it, and no taller (it scrolls inside past that).
// Placed as anchored.ts places a pop-up: no transition, a frame loop that places it again only when something moved,
// corrected for a parent that moves fixed boxes.
import type { Rect } from './anchored';

/** Where the box goes for a rectangle to cover: 4 px in from its edges, never outside the window. */
export function coverPlace(rect: Rect, view: { width: number; height: number }): { left: number; top: number; width: number; maxHeight: number } {
  const left = Math.max(4, rect.left + 4);
  const top = Math.max(4, rect.top + 4);
  const right = Math.min(view.width - 4, rect.right - 4);
  const bottom = Math.min(view.height - 4, rect.bottom - 4);
  return { left: Math.round(left), top: Math.round(top), width: Math.max(0, Math.round(right - left)), maxHeight: Math.max(0, Math.floor(bottom - top)) };
}

export interface CoveringOptions {
  /** The rectangle to cover, read each frame (so it follows what it covers); null leaves the box where it was. */
  rect: () => Rect | null;
  /** Its stacking level (by default var(--z-card): over the panel, under any window opened while it's open). */
  z?: string;
}

/** `use:covering={{ rect }}`: fixed to the window over `rect()` (its left, top and width; no taller than it), kept there while open. */
export function covering(node: HTMLElement, opts: CoveringOptions): { update: (o: CoveringOptions) => void; destroy: () => void } {
  let o = opts;
  let key = '';
  let frame = 0;
  const s = node.style;
  s.position = 'fixed';
  s.right = s.bottom = 'auto';
  s.margin = '0';
  // (No sliding into place: a move under way would be measured as a parent's offset, as in anchored.ts.)
  s.transition = 'none';

  function place(): void {
    const r = o.rect();
    if (!r) return;
    const view = { width: document.documentElement.clientWidth || innerWidth, height: document.documentElement.clientHeight || innerHeight };
    const k = [r.left, r.top, r.right, r.bottom, view.width, view.height].join();
    if (k === key) return;
    key = k;
    const p = coverPlace(r, view);
    s.left = `${p.left}px`;
    s.top = `${p.top}px`;
    s.width = `${p.width}px`;
    s.maxHeight = `${p.maxHeight}px`;
    // Inside something that moves `position: fixed` (a transform, a filter): placed by where it really landed.
    const at = node.getBoundingClientRect();
    const dx = at.left - p.left;
    const dy = at.top - p.top;
    if (Math.abs(dx) > 0.5) s.left = `${p.left - dx}px`;
    if (Math.abs(dy) > 0.5) s.top = `${p.top - dy}px`;
  }

  function loop(): void {
    place();
    frame = requestAnimationFrame(loop);
  }
  s.zIndex = o.z ?? 'var(--z-card)';
  place();
  frame = requestAnimationFrame(loop);

  return {
    update(next) {
      o = next;
      s.zIndex = o.z ?? 'var(--z-card)';
      key = '';
      place();
    },
    destroy() {
      cancelAnimationFrame(frame);
    },
  };
}
