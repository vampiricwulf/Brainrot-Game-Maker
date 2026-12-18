import { describe, expect, it } from 'vitest';
import { fitKey, fitLists, type FoldList } from './boxfit';

/** A made-up box: each part's height, summed against `room`. */
function made(room: number, parts: { last: number; objs: number[]; chips: number[] }) {
  let last = true;
  let o = parts.objs.length;
  let c = parts.chips.length;
  // (A "＋N more" button takes a line's height of its own, 30.)
  const height = () =>
    (last ? parts.last : 0) +
    parts.objs.slice(0, o).reduce((a, b) => a + b, 0) +
    (o < parts.objs.length ? 30 : 0) +
    parts.chips.slice(0, c).reduce((a, b) => a + b, 0) +
    (c < parts.chips.length ? 30 : 0);
  const list = (n: number, set: (k: number) => void): FoldList => ({ n, show: set });
  return fitLists(
    () => height() - room,
    (on) => (last = on),
    list(parts.objs.length, (k) => (o = k)),
    list(parts.chips.length, (k) => (c = k)),
  );
}

describe('fitLists', () => {
  it('folds nothing when everything fits', () => {
    expect(made(1000, { last: 20, objs: [30, 30], chips: [40, 40] })).toEqual({ last: true, objects: 2, chips: 2 });
  });
  it('puts Last: away first, and that alone can be enough', () => {
    expect(made(140, { last: 20, objs: [30, 30], chips: [40, 40] })).toEqual({ last: false, objects: 2, chips: 2 });
  });
  it('folds the objects down to one, then the chips', () => {
    // 4 objects of 30 and 4 chips of 40: room for one object, its button, and two chips with theirs.
    expect(made(30 + 30 + 80 + 30, { last: 20, objs: [30, 30, 30, 30], chips: [40, 40, 40, 40] })).toEqual({ last: false, objects: 1, chips: 2 });
  });
  it('gives the objects back when the chips were the tall ones', () => {
    // Folding the objects to one isn't enough; folding the chips leaves room for every object again (their button gone).
    expect(made(80 + 80 + 30, { last: 10, objs: [20, 20, 20, 20], chips: [80, 80, 80] })).toEqual({ last: false, objects: 4, chips: 1 });
  });
  it('gives some of the objects back, as many as fit', () => {
    expect(made(60 + 30 + 80 + 30, { last: 10, objs: [20, 20, 20, 20, 20], chips: [80, 80, 80] })).toEqual({ last: false, objects: 3, chips: 1 });
  });
  it('keeps one of each when nothing fits, and says so', () => {
    expect(made(10, { last: 20, objs: [40, 40, 40], chips: [40, 40, 40] })).toEqual({ last: false, objects: 1, chips: 1 });
  });
  it('gives back what folded without helping (a list beside something taller than the box)', () => {
    // Side by side: the box is as tall as the taller column, here a 300px column of its own, never fitting in 200.
    let o = 3;
    let c = 4;
    let last = true;
    const over = () => Math.max(300, o * 30 + (o < 3 ? 30 : 0), c * 40 + (c < 4 ? 30 : 0)) + (last ? 20 : 0) - 200;
    const r = fitLists(over, (on) => (last = on), { n: 3, show: (k) => (o = k) }, { n: 4, show: (k) => (c = k) });
    expect(r).toEqual({ last: false, objects: 3, chips: 4 });
  });
  it('takes lists with nothing in them, and no Last: line', () => {
    let shown = -1;
    const r = fitLists(() => 1, null, { n: 0, show: (k) => (shown = k) }, { n: 0, show: () => {} });
    expect(r).toEqual({ last: false, objects: 0, chips: 0 });
    expect(shown).toBe(0);
  });
});

describe('fitKey', () => {
  it('differs for another screen with as many objects and as much text', () => {
    // (Walking from a screen with a Key and a Map to one with a Cup and a Hat: the same counts, the same text length.)
    const a = fitKey('400x300 600/2 380', ['p1', 'p2'], ['key', 'map'], 'Objects here: Key Map');
    const b = fitKey('400x300 600/2 380', ['p1', 'p2'], ['cup', 'hat'], 'Objects here: Cup Hat');
    expect(a).not.toBe(b);
    expect(fitKey('400x300 600/2 380', ['p1', 'p2'], ['key', 'map'], 'Objects here: Key Map')).toBe(a);
  });
  it('differs when the players listed change, or the text, at the same lengths', () => {
    const a = fitKey('s', ['p1', 'p2'], ['o'], 'abc');
    expect(fitKey('s', ['p1', 'p3'], ['o'], 'abc')).not.toBe(a);
    expect(fitKey('s', ['p1', 'p2'], ['o'], 'abd')).not.toBe(a);
    // (Ids that join to the same string are still told apart.)
    expect(fitKey('s', ['a b'], [], '')).not.toBe(fitKey('s', ['a', 'b'], [], ''));
  });
});
