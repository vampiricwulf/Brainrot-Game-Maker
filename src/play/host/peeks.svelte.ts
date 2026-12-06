// 🫣 Peek (Peek.svelte): the one way, in one window (the host panel on stream), to see here what the panel keeps masked: a player's
// 🔒 tokens and stats, a hidden object's card, a 🤫 card's typed words, a secret space's name and buttons, the Final's
// typed wagers, a question button's answer, the 📝 notes still waiting, the RPG full map's screen names, a board game's
// How to win viewers don't see yet. Held (on while pressed) or a toggle where the
// host types or clicks behind it (on until its box closes or its selection moves). Every peek open lights the status
// line's ⚠ Viewers see this (HostPanel's viewersSee), wherever it sits: this count, not the panel's slots.

import { untrack } from 'svelte';

/** How a 🫣 Peek works: held to see, or pressed on and off. */
export type PeekMode = 'hold' | 'toggle';

/** What happened to a 🫣 Peek button. */
export type PeekEvent = 'down' | 'up' | 'leave' | 'cancel' | 'blur' | 'keydown' | 'keyup' | 'click';

/** The peeks open now (any 🫣 Peek on, anywhere). */
export const peeks = $state({ open: 0 });

/** One peek opens: counted until the function it gives back is called (once; again does nothing). */
export function peekOpened(): () => void {
  // (Untracked: an effect opens it, and must not read the count it writes.)
  untrack(() => peeks.open++);
  let shut = false;
  return () => {
    if (shut) return;
    shut = true;
    untrack(() => peeks.open--);
  };
}

/** In a component (an effect): counts its peek while `on()` holds, and stops counting it when the component goes. */
export function countPeek(on: () => boolean): void {
  $effect(() => {
    if (on()) return peekOpened();
  });
}

/**
 * Whether a 🫣 Peek is on after `ev`. Held: on while the pointer is down or Space/Enter is held, off on up, leave,
 * cancel, blur or the key's up. A toggle: a click turns it over (the keys click it); nothing else changes it.
 */
export function peekAfter(mode: PeekMode, on: boolean, ev: PeekEvent): boolean {
  if (mode === 'toggle') return ev === 'click' ? !on : on;
  if (ev === 'down' || ev === 'keydown') return true;
  if (ev === 'click') return on;
  return false;
}
