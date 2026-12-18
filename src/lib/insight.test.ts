// intoSight (seven-changes spec §6.2): a row brought into sight in the one box it scrolls in, below a sticky head and
// clear of its scroll margins, and held there while the box settles until the host's first touch.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { intoSight, sightBlock } from './insight';

describe('sightBlock', () => {
  it('nearest when it fits whole, start when it is taller than the room', () => {
    expect(sightBlock(160, 300)).toBe('nearest');
    expect(sightBlock(255, 209)).toBe('start');
    expect(sightBlock(200, 200)).toBe('nearest');
  });
});

type Listener = () => void;

/**
 * A scroller at y 100..400 (300 px of room) holding `el`, whose place in the scroller's content is `offset` (its rect
 * follows the scroller's scrollTop), and, when `sticky`, a sticky head 40 px tall at the box's top.
 */
function setup(o: { offset: number; height: number; mt?: number; mb?: number; sticky?: boolean }) {
  const listeners = new Map<string, Set<Listener>>();
  const head = {
    kind: 'head',
    contains: () => false,
    getBoundingClientRect: () => ({ top: 100, bottom: 140, height: 40 }),
  };
  const other = { kind: 'other', contains: () => false, getBoundingClientRect: () => ({ top: 0, bottom: 0, height: 0 }) };
  const box: Record<string, unknown> & { scrollTop: number } = {
    kind: 'box',
    scrollTop: 0,
    clientTop: 0,
    clientHeight: 300,
    parentElement: null,
    getBoundingClientRect: () => ({ top: 100, bottom: 400, height: 300 }),
    addEventListener: (t: string, f: Listener) => {
      if (!listeners.has(t)) listeners.set(t, new Set());
      listeners.get(t)!.add(f);
    },
    removeEventListener: (t: string, f: Listener) => listeners.get(t)?.delete(f),
  };
  const state = { offset: o.offset };
  const el = {
    kind: 'el',
    parentElement: box,
    contains: () => false,
    getBoundingClientRect: () => {
      const top = 100 + state.offset - box.scrollTop;
      return { top, bottom: top + o.height, height: o.height };
    },
    scrollIntoView: vi.fn(),
  };
  box.children = o.sticky ? [head, el, other] : [el, other];
  vi.stubGlobal('getComputedStyle', (n: { kind: string }) => {
    if (n.kind === 'box') return { overflowY: 'auto', position: 'static', top: 'auto' };
    if (n.kind === 'head') return { overflowY: 'visible', position: 'sticky', top: '-18px' };
    if (n.kind === 'el')
      return { overflowY: 'visible', position: 'static', top: 'auto', scrollMarginTop: `${o.mt ?? 0}px`, scrollMarginBottom: `${o.mb ?? 0}px` };
    return { overflowY: 'visible', position: 'static', top: 'auto' };
  });
  const observers: { cb: () => void; observed: unknown[]; disconnect: ReturnType<typeof vi.fn> }[] = [];
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observed: unknown[] = [];
      disconnect = vi.fn();
      constructor(public cb: () => void) {
        observers.push(this);
      }
      observe(n: unknown) {
        this.observed.push(n);
      }
    },
  );
  const count = () => [...listeners.values()].reduce((n, s) => n + s.size, 0);
  return { box, el: el as unknown as HTMLElement, state, head, other, observers, listeners, count };
}

describe('intoSight', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('below the box: its bottom lands at the box’s bottom less its bottom margin', () => {
    const t = setup({ offset: 500, height: 50, mb: 28 });
    intoSight(t.el);
    expect(t.el.getBoundingClientRect().bottom).toBe(400 - 28);
  });

  it('above the box: its top lands at the box’s top plus its top margin', () => {
    const t = setup({ offset: 100, height: 50, mt: 4 });
    t.box.scrollTop = 300;
    intoSight(t.el);
    expect(t.el.getBoundingClientRect().top).toBe(100 + 4);
  });

  it('already whole in sight: nothing scrolls', () => {
    const t = setup({ offset: 120, height: 50, mt: 4, mb: 28 });
    t.box.scrollTop = 20;
    intoSight(t.el);
    expect(t.box.scrollTop).toBe(20);
  });

  it('taller than the room: its top is what shows', () => {
    const t = setup({ offset: 600, height: 500, mt: 4 });
    intoSight(t.el);
    expect(t.el.getBoundingClientRect().top).toBe(104);
  });

  it('a sticky head at the box’s top: lands under it, not behind it', () => {
    const t = setup({ offset: 100, height: 50, mt: 4, sticky: true });
    t.box.scrollTop = 300;
    intoSight(t.el);
    expect(t.el.getBoundingClientRect().top).toBe(140 + 4);
  });

  it('held: brought back when its box changes size, until the timer, stop() or the host’s pointer', () => {
    const t = setup({ offset: 500, height: 50 });
    const stop = intoSight(t.el, 1200);
    expect(t.observers).toHaveLength(1);
    const ro = t.observers[0];
    expect(new Set(ro.observed)).toEqual(new Set([t.box, t.el, t.other]));
    expect(t.count()).toBe(4);
    // Something above it grew: it moved down 80 px, and is brought back.
    t.state.offset += 80;
    ro.cb();
    expect(t.el.getBoundingClientRect().bottom).toBe(400);
    vi.advanceTimersByTime(1200);
    expect(ro.disconnect).toHaveBeenCalled();
    expect(t.count()).toBe(0);
    expect(() => {
      stop();
      stop();
    }).not.toThrow();
  });

  it('stop() ends the hold', () => {
    const t = setup({ offset: 500, height: 50 });
    const stop = intoSight(t.el, 1200);
    stop();
    expect(t.observers[0].disconnect).toHaveBeenCalledTimes(1);
    expect(t.count()).toBe(0);
    stop();
    expect(t.observers[0].disconnect).toHaveBeenCalledTimes(1);
  });

  it('the host’s pointerdown in the box ends the hold', () => {
    const t = setup({ offset: 500, height: 50 });
    intoSight(t.el, 1200);
    [...t.listeners.get('pointerdown')!][0]();
    expect(t.observers[0].disconnect).toHaveBeenCalled();
    expect(t.count()).toBe(0);
  });

  it('no hold: nothing observed', () => {
    const t = setup({ offset: 500, height: 50 });
    intoSight(t.el);
    expect(t.observers).toHaveLength(0);
    expect(t.count()).toBe(0);
  });
});
