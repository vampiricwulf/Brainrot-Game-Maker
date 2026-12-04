import { describe, expect, it } from 'vitest';
import { flushSync } from 'svelte';
import { countPeek, peekAfter, peekOpened, peeks } from './peeks.svelte';

describe('🫣 Peek: held or a toggle, every one counted while it is on', () => {
  it('held: on while pressed (the pointer or Space/Enter), off on up, leave, cancel, blur or the key up', () => {
    expect(peekAfter('hold', false, 'down')).toBe(true);
    expect(peekAfter('hold', false, 'keydown')).toBe(true);
    for (const ev of ['up', 'leave', 'cancel', 'blur', 'keyup'] as const) expect(peekAfter('hold', true, ev), ev).toBe(false);
    // (A click after the press changes nothing: it was the press.)
    expect(peekAfter('hold', true, 'click')).toBe(true);
  });

  it('a toggle: a click turns it over; blur and the pointer leaving keep it as it was', () => {
    expect(peekAfter('toggle', false, 'click')).toBe(true);
    expect(peekAfter('toggle', true, 'click')).toBe(false);
    for (const ev of ['down', 'up', 'leave', 'cancel', 'blur', 'keydown', 'keyup'] as const) {
      expect(peekAfter('toggle', true, ev), ev).toBe(true);
      expect(peekAfter('toggle', false, ev), ev).toBe(false);
    }
  });

  it('counts the peeks open: up and down with hold and toggle, once each, and none left when they go', () => {
    const start = peeks.open;
    const held = $state({ on: false });
    const toggled = $state({ on: false });
    const stop = $effect.root(() => {
      countPeek(() => held.on);
      countPeek(() => toggled.on);
    });
    flushSync();
    expect(peeks.open).toBe(start);
    held.on = peekAfter('hold', held.on, 'down');
    flushSync();
    expect(peeks.open).toBe(start + 1);
    toggled.on = peekAfter('toggle', toggled.on, 'click');
    flushSync();
    expect(peeks.open).toBe(start + 2);
    held.on = peekAfter('hold', held.on, 'up');
    flushSync();
    expect(peeks.open).toBe(start + 1);
    // (Its box closes with it on: the component goes, and so does its count.)
    stop();
    expect(peeks.open).toBe(start);
    // A peek's own close is once only.
    const close = peekOpened();
    expect(peeks.open).toBe(start + 1);
    close();
    close();
    expect(peeks.open).toBe(start);
  });
});
