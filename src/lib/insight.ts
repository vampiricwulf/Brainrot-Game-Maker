// A row brought into sight in the one box it scrolls in (👥 Players, the Bank), not with `scrollIntoView`: that would
// put it under a sticky head (👥 Players' title row) and scroll every box around it too, the host panel and the page
// included. Held there for a moment while its box settles (a window that gets its real place a frame after it opens, a
// fold above it that opens), until the host's first wheel, touch or key in the box: the host has the last word.

/** The nearest box around `el` that scrolls up and down (overflow-y auto or scroll), else null. */
export function scrollerOf(el: Element): HTMLElement | null {
  for (let p = el.parentElement; p; p = p.parentElement) {
    const y = getComputedStyle(p).overflowY;
    if (y === 'auto' || y === 'scroll') return p;
  }
  return null;
}

/** 'nearest' when something `height` tall fits whole in `room`, else 'start' (its top is what must show). */
export function sightBlock(height: number, room: number): 'nearest' | 'start' {
  return height <= room ? 'nearest' : 'start';
}

const px = (v: string): number => {
  const n = parseFloat(v);
  return Number.isFinite(n) ? n : 0;
};

function show(el: HTMLElement): void {
  const box = scrollerOf(el);
  if (!box) {
    el.scrollIntoView({ block: sightBlock(el.getBoundingClientRect().height, innerHeight) });
    return;
  }
  const b = box.getBoundingClientRect();
  let top = b.top + box.clientTop;
  // (Below a sticky head, which `el` would otherwise stop under.)
  for (const c of Array.from(box.children)) {
    if (c === el || c.contains(el)) continue;
    const cs = getComputedStyle(c);
    if (cs.position === 'sticky' && cs.top !== 'auto') top = Math.max(top, c.getBoundingClientRect().bottom);
  }
  const bottom = b.top + box.clientTop + box.clientHeight;
  const es = getComputedStyle(el);
  const from = top + px(es.scrollMarginTop);
  const to = bottom - px(es.scrollMarginBottom);
  const r = el.getBoundingClientRect();
  if (sightBlock(r.height, to - from) === 'start' || r.top < from) box.scrollTop += r.top - from;
  else if (r.bottom > to) box.scrollTop += r.bottom - to;
}

const STOPPERS = ['wheel', 'pointerdown', 'touchstart', 'keydown'] as const;

/**
 * Brings `el` into sight in the box it scrolls in, now; and for `hold` ms again each time that box, `el` or one of the
 * box's own children changes size (a window that gets its real place a frame after it opens, a fold above that
 * opens). The hold ends early at the host's first wheel, pointerdown, touchstart or keydown in that box. Returns what
 * stops it.
 */
export function intoSight(el: HTMLElement, hold = 0): () => void {
  show(el);
  const box = hold > 0 && typeof ResizeObserver !== 'undefined' ? scrollerOf(el) : null;
  if (!box) return () => {};
  let stopped = false;
  const ro = new ResizeObserver(() => show(el));
  ro.observe(box);
  ro.observe(el);
  for (const c of Array.from(box.children)) if (c !== el) ro.observe(c);
  const opts = { passive: true, capture: true } as const;
  const stop = (): void => {
    if (stopped) return;
    stopped = true;
    ro.disconnect();
    clearTimeout(timer);
    for (const t of STOPPERS) box.removeEventListener(t, stop, opts);
  };
  const timer = setTimeout(stop, hold);
  for (const t of STOPPERS) box.addEventListener(t, stop, opts);
  return stop;
}
