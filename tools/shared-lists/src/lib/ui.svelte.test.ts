// What the two score charts are set to (ui.svelte.ts): the accounts hidden, the bars and curves, the two accounts picked.
import { beforeEach, describe, expect, it } from 'vitest';
import { pickPair, toggleDrawn, toggleHidden, ui } from './ui.svelte';

beforeEach(() => {
  ui.hidden = [];
  ui.draw = { bars: true, curves: true };
  ui.pair = null;
});

describe('the score distribution’s plot', () => {
  it('starts with every account, the bars and the curves', () => {
    expect($state.snapshot(ui.hidden)).toEqual([]);
    expect($state.snapshot(ui.draw)).toEqual({ bars: true, curves: true });
  });

  it('hides an account, and shows it again', () => {
    toggleHidden('mal:ann');
    toggleHidden('kitsu:bo');
    expect($state.snapshot(ui.hidden)).toEqual(['mal:ann', 'kitsu:bo']);
    toggleHidden('mal:ann');
    expect($state.snapshot(ui.hidden)).toEqual(['kitsu:bo']);
  });

  it('puts the bars or the curves away, each by itself, and brings them back', () => {
    toggleDrawn('bars');
    expect($state.snapshot(ui.draw)).toEqual({ bars: false, curves: true });
    toggleDrawn('curves');
    expect($state.snapshot(ui.draw)).toEqual({ bars: false, curves: false });
    toggleDrawn('bars');
    expect($state.snapshot(ui.draw)).toEqual({ bars: true, curves: false });
  });
});

describe('the two accounts picked', () => {
  it('are picked by a square, let go by the same square from either side, and changed by another', () => {
    pickPair('mal:ann', 'kitsu:bo');
    expect($state.snapshot(ui.pair)).toEqual(['mal:ann', 'kitsu:bo']);
    pickPair('mal:ann', 'mal:cy');
    expect($state.snapshot(ui.pair)).toEqual(['mal:ann', 'mal:cy']);
    pickPair('mal:cy', 'mal:ann');
    expect(ui.pair).toBeNull();
  });
});
