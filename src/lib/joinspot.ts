// Where the phone buzzers' join code goes on a slide (1920×1080 stage coordinates): a corner with nothing of the slide
// under it, so it never covers a word or a picture. Full size first, then just the code; nowhere free, not at all.
import type { Reveals, Slide, SlideElement } from './model';
import { hiddenLook, itemHidden } from './hidden';
import { textBleed } from './textfx';

export type Corner = 'br' | 'tr' | 'tl' | 'bl';
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}
/** Each text box's words, measured on the stage: their top and height inside its frame (slide px). */
export type Ink = Record<string, { y: number; h: number }>;

const W = 1920;
const H = 1080;
const EDGE = 24;
/** The badge's size: with "📱 Join on your phone" (or "📱 Players’ buzzers"), the code and the link; and just "📱 CODE". */
export const BADGE_FULL = { w: 440, h: 140 };
export const BADGE_SMALL = { w: 300, h: 76 };
/** The order corners are tried in: the usual one first. */
const CORNERS: Corner[] = ['br', 'tr', 'tl', 'bl'];

/**
 * What viewers see of an item, as a box around it (turned items: the box around the turned one). A hidden one whose look
 * is gone (hidden.ts, by `reveals`: what the host showed) is no obstacle; under a numbered card or a blur it is.
 */
function seen(e: SlideElement, reveals?: Reveals): Rect | null {
  if (e.secret || e.opacity <= 0) return null;
  if (e.cover && itemHidden(reveals, e) && hiddenLook({ kind: 'item', el: e }) === 'gone') return null;
  if (e.kind === 'text' && !e.text.trim()) return null;
  if (e.kind === 'audio' && !e.visible) return null;
  const r = ((e.rotation % 360) * Math.PI) / 180;
  const c = Math.abs(Math.cos(r));
  const s = Math.abs(Math.sin(r));
  const w = e.w * c + e.h * s;
  const h = e.w * s + e.h * c;
  return { x: e.x + e.w / 2 - w / 2, y: e.y + e.h / 2 - h / 2, w, h };
}

export const overlaps = (a: Rect, b: Rect) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/**
 * What viewers see of `slide`'s items, as boxes on the stage: a text box with no fill by its words (`ink`; `unmeasured`
 * says what one not measured yet counts as: its whole frame, or nothing), drawn smaller by `scale` toward the middle of
 * the line `originY` px down. An item filling (nearly) the whole stage is a backdrop and isn't one.
 */
export function slideBoxes(slide: Slide | undefined, ink: Ink = {}, scale = 1, originY = H, unmeasured: 'frame' | 'none' = 'frame', reveals?: Reveals): Rect[] {
  return (slide?.elements ?? []).flatMap((e) => {
    let b = seen(e, reveals);
    if (!b) return [];
    // A text box with no fill shows only its words: the empty rest of its frame (a new box's is nearly the whole slide) is free.
    const w = ink[e.id];
    const bare = e.kind === 'text' && !e.background && e.rotation % 360 === 0;
    if (bare && !w && unmeasured === 'none') return [];
    if (w && bare) {
      const m = textBleed(e) + 8;
      const y0 = Math.max(e.y, e.y + w.y - m);
      const y1 = Math.min(e.y + e.h, e.y + w.y + w.h + m);
      if (y1 <= y0) return [];
      b = { x: e.x, y: y0, w: e.w, h: y1 - y0 };
    }
    const x0 = Math.max(0, b.x);
    const y0 = Math.max(0, b.y);
    const x1 = Math.min(W, b.x + b.w);
    const y1 = Math.min(H, b.y + b.h);
    if (x1 <= x0 || y1 <= y0 || (x1 - x0) * (y1 - y0) >= 0.85 * W * H) return [];
    // Drawn smaller towards the middle of originY's line.
    return [{ x: W / 2 + (x0 - W / 2) * scale, y: originY + (y0 - originY) * scale, w: (x1 - x0) * scale, h: (y1 - y0) * scale }];
  });
}

/**
 * Nothing viewers see of `slide` reaches `rect` (the countdown's corner): it can go over the slide, which then stays
 * full size. A text box not measured yet counts as clear (its words are most often in the middle; once measured, a
 * slide whose words do reach the corner moves down under it).
 */
export function clearOf(slide: Slide | undefined, rect: Rect, ink: Ink = {}, scale = 1, originY = H, reveals?: Reveals): boolean {
  return !slideBoxes(slide, ink, scale, originY, 'none', reveals).some((b) => overlaps(b, rect));
}

export function cornerRect(corner: Corner, size: { w: number; h: number }): Rect {
  return {
    x: corner.endsWith('r') ? W - EDGE - size.w : EDGE,
    y: corner.startsWith('b') ? H - EDGE - size.h : EDGE,
    ...size,
  };
}

/**
 * The first free corner for the badge on `slide`, full size or small. `scale`: the slide drawn smaller toward the middle
 * of the line `originY` px down the stage (the bottom: under a countdown; higher with a multiple choice strip under it,
 * slideFit). `taken`: other things on screen there (the caption, the slide dots, the countdown, the choices). `ink`:
 * where text boxes' words are, when measured. An item filling (nearly) the whole stage is a backdrop, not something the
 * badge would hide. `full`: the full badge's size, wider than BADGE_FULL when its words are (a wide board font).
 */
export function joinSpot(
  slide: Slide | undefined,
  taken: Rect[] = [],
  scale = 1,
  ink: Ink = {},
  originY = H,
  full: { w: number; h: number } = BADGE_FULL,
  reveals?: Reveals,
): { corner: Corner; small: boolean } | null {
  const boxes = slideBoxes(slide, ink, scale, originY, 'frame', reveals);
  const all = [...boxes, ...taken];
  for (const small of [false, true]) {
    for (const corner of CORNERS) {
      const r = cornerRect(corner, small ? BADGE_SMALL : full);
      if (!all.some((b) => overlaps(r, b))) return { corner, small };
    }
  }
  return null;
}
