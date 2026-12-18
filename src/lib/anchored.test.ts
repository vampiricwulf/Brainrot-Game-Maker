import { afterEach, describe, expect, it, vi } from 'vitest';
import { anchored, menuCols, placeInside, placePopup } from './anchored';

const view = { width: 1280, height: 600 };
const btn = (left: number, top: number, w = 100, h = 30) => ({ left, top, right: left + w, bottom: top + h });

describe('placePopup', () => {
  it('drops under its button when there is room', () => {
    const p = placePopup({ anchor: btn(100, 100), width: 300, height: 200, view });
    expect(p).toMatchObject({ side: 'below', left: 100, top: 134 });
    expect(p.maxHeight).toBeGreaterThanOrEqual(200);
  });

  it('goes over its button near the window’s foot, and fully inside the window', () => {
    const p = placePopup({ anchor: btn(100, 540), width: 300, height: 300, view });
    expect(p.side).toBe('above');
    expect(p.top).toBe(540 - 4 - 300);
    expect(p.top).toBeGreaterThanOrEqual(8);
  });

  it('keeps its preferred side above when it fits', () => {
    expect(placePopup({ anchor: btn(100, 400), width: 260, height: 200, view, side: 'above' }).side).toBe('above');
    expect(placePopup({ anchor: btn(100, 100), width: 260, height: 200, view, side: 'above' }).side).toBe('below');
  });

  it('moves in from the window’s right edge, and lines up with the right edge when asked', () => {
    expect(placePopup({ anchor: btn(1200, 100, 60), width: 300, height: 100, view }).left).toBe(1280 - 8 - 300);
    expect(placePopup({ anchor: btn(500, 100), width: 300, height: 100, view, align: 'end' }).left).toBe(300);
    expect(placePopup({ anchor: btn(0, 100), width: 300, height: 100, view, align: 'end' }).left).toBe(8);
  });

  it('scrolls inside when taller than both sides, on the side with more room', () => {
    const p = placePopup({ anchor: btn(100, 200), width: 300, height: 2000, view });
    expect(p.side).toBe('below');
    expect(p.top + p.maxHeight).toBeLessThanOrEqual(600 - 8);
    const q = placePopup({ anchor: btn(100, 450), width: 300, height: 2000, view });
    expect(q.side).toBe('above');
    expect(q.top).toBeGreaterThanOrEqual(8);
    expect(q.maxHeight).toBe(450 - 4 - 8);
  });

  it('stays in its box (the host panel) when it fits there, scrolling if it must', () => {
    // A panel under the stage, from y 230 to the window's foot; the button at its top right.
    const within = { left: 0, top: 230, right: 1280, bottom: 600 };
    const p = placePopup({ anchor: btn(1100, 240), width: 300, height: 500, view, within, align: 'end' });
    expect(p.side).toBe('below');
    expect(p.top).toBeGreaterThanOrEqual(230);
    expect(p.maxHeight).toBe(600 - 8 - 274);
    // A column beside the stage: moved in to it rather than over the stage.
    const col = { left: 860, top: 0, right: 1280, bottom: 600 };
    expect(placePopup({ anchor: btn(985, 70, 117), width: 300, height: 380, view, within: col, align: 'end' }).left).toBeGreaterThanOrEqual(860);
  });

  it('goes beside its button in its box when it fits there whole, but not under or over it', () => {
    // The host panel from y 290 to the foot; the button in its middle, with too little room under it or over it.
    const within = { left: 0, top: 290, right: 1024, bottom: 768 };
    const v = { width: 1024, height: 768 };
    const p = placePopup({ anchor: btn(58, 500, 28, 24), width: 252, height: 330, view: v, within, beside: true });
    expect(p).toMatchObject({ side: 'beside', left: 58 + 28 + 4 });
    expect(p.top).toBeGreaterThanOrEqual(294);
    expect(p.top + 330).toBeLessThanOrEqual(760);
    // Near the box's right edge: on its left.
    expect(placePopup({ anchor: btn(900, 500, 28, 24), width: 252, height: 330, view: v, within, beside: true }).left).toBe(900 - 4 - 252);
    // Without it, or when it fits under its button: as before.
    expect(placePopup({ anchor: btn(58, 500, 28, 24), width: 252, height: 330, view: v, within }).side).not.toBe('beside');
    expect(placePopup({ anchor: btn(58, 300, 28, 24), width: 252, height: 330, view: v, within, beside: true }).side).toBe('below');
    // A box too short for it on any side (a short host panel): beside it, scrolling in the box, not out over the stage.
    const short = { left: 0, top: 410, right: 1200, bottom: 712 };
    const s = placePopup({ anchor: btn(58, 563, 28, 30), width: 252, height: 346, view: v, within: short, beside: true });
    expect(s).toMatchObject({ side: 'beside', left: 58 + 28 + 4, top: 414 });
    expect(s.maxHeight).toBeLessThanOrEqual(712 - 410);
  });

  it('leaves its box when there is too little room in it', () => {
    const within = { left: 0, top: 500, right: 1280, bottom: 600 };
    const p = placePopup({ anchor: btn(100, 510), width: 300, height: 300, view, within });
    expect(p.side).toBe('above');
    expect(p.top).toBeLessThan(500);
  });

  it('never runs past a tiny window', () => {
    const p = placePopup({ anchor: btn(10, 10), width: 400, height: 900, view: { width: 320, height: 240 } });
    expect(p.maxWidth).toBe(304);
    expect(p.left).toBe(8);
    expect(p.top + Math.min(900, p.maxHeight)).toBeLessThanOrEqual(232);
  });

  it('stays on screen when its button has scrolled out of sight', () => {
    const p = placePopup({ anchor: btn(100, -200), width: 300, height: 200, view });
    expect(p.top).toBeGreaterThanOrEqual(8);
  });
});

describe('menuCols: the columns a menu too tall for its room is laid out in', () => {
  it('one when it fits, else as many as it needs, three at most, and no more than fit across', () => {
    expect(menuCols(200, 300, 240, 1200)).toBe(1);
    expect(menuCols(480, 209, 240, 1200)).toBe(3);
    expect(menuCols(480, 294, 240, 1200)).toBe(2);
    expect(menuCols(2000, 200, 240, 1200)).toBe(3);
    expect(menuCols(480, 209, 240, 400)).toBe(1);
    expect(menuCols(480, 209, 240, 500)).toBe(2);
  });
});

describe('placeInside: a menu in columns, whole inside its bounds', () => {
  const bounds = { left: 14, top: 400, right: 1266, bottom: 716 };
  it('right of the pointer, its top at the pointer’s, the bounds’ height its limit', () => {
    const p = placeInside({ width: 500, height: 200 }, { x: 100, y: 420 }, bounds);
    expect(p).toMatchObject({ left: 102, top: 420, maxHeight: 316 });
  });
  it('left of the pointer when the right edge is too near, and moved up at the foot', () => {
    const p = placeInside({ width: 500, height: 250 }, { x: 1000, y: 650 }, bounds);
    expect(p.left).toBe(1000 - 2 - 500);
    expect(p.top).toBe(716 - 250);
    expect(p.top + 250).toBeLessThanOrEqual(bounds.bottom);
  });
  it('never outside the bounds: clamped at the left, and a taller menu starts at the top', () => {
    const p = placeInside({ width: 900, height: 600 }, { x: 600, y: 500 }, bounds);
    expect(p.left).toBe(14);
    expect(p.top).toBe(400);
    expect(p.maxHeight).toBe(316);
  });
});

describe('anchored', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('a box with no place yet stays hidden until it has one, and a placed box is never hidden again', () => {
    vi.stubGlobal('requestAnimationFrame', () => 1);
    vi.stubGlobal('cancelAnimationFrame', () => {});
    vi.stubGlobal('document', { documentElement: { clientWidth: 1280, clientHeight: 720 } });
    vi.stubGlobal('innerWidth', 1280);
    vi.stubGlobal('innerHeight', 720);
    vi.stubGlobal('getComputedStyle', () => ({ maxHeight: 'none' }));
    let size = { width: 0, height: 0 };
    const button = {
      isConnected: true,
      getBoundingClientRect: () => ({ left: 100, top: 100, right: 100 + size.width, bottom: 100 + size.height, ...size }),
    };
    const style: Record<string, string> = { visibility: '' };
    const node = {
      style,
      parentElement: button,
      scrollHeight: 200,
      offsetHeight: 200,
      clientHeight: 200,
      offsetWidth: 300,
      // (Where it was put: so the one-step correction does nothing.)
      getBoundingClientRect: () => ({ left: parseFloat(style.left), top: parseFloat(style.top) }),
    } as unknown as HTMLElement;

    const a = anchored(node);
    expect(style.visibility).toBe('hidden');
    expect(style.left).toBeUndefined();
    expect(style.top).toBeUndefined();

    size = { width: 100, height: 30 };
    a.update({});
    expect(style.visibility).toBe('');
    expect(style.left).toBe('100px');
    expect(style.top).toBe('134px');

    size = { width: 0, height: 0 };
    a.update({});
    expect(style.visibility).toBe('');
    expect(style.left).toBe('100px');
    expect(style.top).toBe('134px');
    a.destroy();
  });
});
