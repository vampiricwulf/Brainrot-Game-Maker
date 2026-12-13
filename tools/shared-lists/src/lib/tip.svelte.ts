// What a chart's bar, column or square says of itself when pointed at: shown at once (a browser's own `title` waits
// a second, and never shows for the keyboard or a finger), with each account's numbers in columns. One is shown at a
// time, by Tip.svelte, from what is kept here.
import { untrack } from 'svelte';
import type { Site } from './types';

export interface Tip {
  title: string;
  /** Under the title, a line each. */
  lines?: string[];
  /** A row an account: how many it has, and its own mean score for them. */
  rows?: { site: Site; name: string; count: number; mean: number | null }[];
  /** What a click does. */
  foot?: string;
}

/** The tip that shows (null: none), and where what it is about is: the pointer's x, and the mark's top and bottom. */
export const shown = $state<{ tip: Tip | null; x: number; top: number; bottom: number }>({ tip: null, x: 0, top: 0, bottom: 0 });

const asTip = (said: Tip | string): Tip => {
  if (typeof said !== 'string') return said;
  const [title, ...lines] = said.split('\n');
  return { title, lines };
};

/** A tip in a line, for a screen reader. */
export const tipText = (said: Tip | string): string => {
  const t = asTip(said);
  return [
    t.title,
    ...(t.lines ?? []),
    ...(t.rows ?? []).map((row) => `${row.name}: ${row.count}${row.mean !== null ? `, mean ${Number(row.mean.toFixed(2))}` : ''}`),
  ]
    .filter(Boolean)
    .join('. ');
};

/** Pointed at for this long, a mark's tip shows; going from one mark to the next, at once. */
const WAIT = 140;
/** A finger held this long shows a mark's tip instead of clicking it. */
const HOLD = 450;

let owner: HTMLElement | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
let hidden = 0;
let watching = false;

function show(node: HTMLElement, said: Tip | string, x?: number) {
  const at = node.getBoundingClientRect();
  owner = node;
  shown.tip = asTip(said);
  shown.x = x ?? at.left + Math.min(at.width / 2, 140);
  shown.top = at.top;
  shown.bottom = at.bottom;
}

/** Hides the tip that shows. */
function put() {
  if (owner) hidden = Date.now();
  owner = null;
  // (A mark taken off the page while it has the focus loses it there and then, in the middle of the page's own
  // update, which lets nothing be changed that it is following: this isn't.)
  untrack(() => (shown.tip = null));
}

/** Hides the tip, and forgets one that was about to show (a mark's own only, when one is given). */
export function hideTip(node?: HTMLElement) {
  clearTimeout(timer);
  if (!node || owner === node) put();
}

/** What moves the page under a tip, or asks it to go, hides it. */
function watch() {
  if (watching) return;
  watching = true;
  // (A tip about to show still does, if the pointer is still on its mark once the page has moved.)
  window.addEventListener('scroll', put, { capture: true, passive: true });
  window.addEventListener('keydown', (e) => e.key === 'Escape' && hideTip());
  window.addEventListener('blur', () => hideTip());
}

/**
 * Gives an element a tip: `use:tip={what}`. Under a mouse it shows after a moment and follows it along the mark; with
 * the keyboard, when the mark has the focus; under a finger, when held (and that touch then doesn't click).
 */
export function tip(node: HTMLElement, said: Tip | string | undefined) {
  let now = said;
  let x = 0;
  let held = false;
  watch();
  const describe = () => (now ? node.setAttribute('aria-description', tipText(now)) : node.removeAttribute('aria-description'));
  describe();

  const enter = (e: PointerEvent) => {
    if (e.pointerType === 'touch' || !now) return;
    x = e.clientX;
    clearTimeout(timer);
    timer = setTimeout(() => now && node.matches(':hover') && show(node, now, x), Date.now() - hidden < 300 ? 0 : WAIT);
  };
  const move = (e: PointerEvent) => {
    if (e.pointerType === 'touch') return;
    x = e.clientX;
    if (owner === node) shown.x = x;
  };
  const leave = () => hideTip(node);
  const focus = () => now && node.matches(':focus-visible') && show(node, now);
  const down = (e: PointerEvent) => {
    held = false;
    if (e.pointerType !== 'touch' || !now) return;
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (!now) return;
      held = true;
      show(node, now, e.clientX);
    }, HOLD);
  };
  const up = (e: PointerEvent) => {
    if (e.pointerType !== 'touch') return;
    clearTimeout(timer);
    // (Long enough to read, once the finger is off it.)
    if (held) timer = setTimeout(() => hideTip(node), 4000);
  };
  const click = (e: MouseEvent) => {
    if (!held) return;
    held = false;
    e.preventDefault();
    e.stopImmediatePropagation();
  };

  node.addEventListener('pointerenter', enter);
  node.addEventListener('pointermove', move);
  node.addEventListener('pointerleave', leave);
  node.addEventListener('focus', focus);
  node.addEventListener('blur', leave);
  node.addEventListener('pointerdown', down);
  node.addEventListener('pointerup', up);
  node.addEventListener('pointercancel', up);
  node.addEventListener('click', click, true);
  // (A finger held on a mark is for its tip, not the system's menu.)
  const menu = (e: Event) => held && e.preventDefault();
  node.addEventListener('contextmenu', menu);

  return {
    update(next: Tip | string | undefined) {
      now = next;
      describe();
      if (owner !== node) return;
      if (now) shown.tip = asTip(now);
      else hideTip(node);
    },
    destroy() {
      hideTip(node);
      node.removeEventListener('pointerenter', enter);
      node.removeEventListener('pointermove', move);
      node.removeEventListener('pointerleave', leave);
      node.removeEventListener('focus', focus);
      node.removeEventListener('blur', leave);
      node.removeEventListener('pointerdown', down);
      node.removeEventListener('pointerup', up);
      node.removeEventListener('pointercancel', up);
      node.removeEventListener('click', click, true);
      node.removeEventListener('contextmenu', menu);
    },
  };
}
