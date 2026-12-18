import { describe, expect, it } from 'vitest';
import { coverPlace } from './covering';

describe('coverPlace: where a box covering a rectangle goes', () => {
  const view = { width: 1280, height: 720 };
  it('inside the rectangle, 4 px in from its edges', () => {
    expect(coverPlace({ left: 14, top: 450, right: 1266, bottom: 657 }, view)).toEqual({ left: 18, top: 454, width: 1244, maxHeight: 199 });
  });
  it('clamped to the window', () => {
    expect(coverPlace({ left: -50, top: 600, right: 1400, bottom: 900 }, view)).toEqual({ left: 4, top: 604, width: 1272, maxHeight: 112 });
  });
  it('a rectangle with no room gives a box of none, never a negative size', () => {
    expect(coverPlace({ left: 100, top: 100, right: 104, bottom: 102 }, view)).toEqual({ left: 104, top: 104, width: 0, maxHeight: 0 });
  });
});
