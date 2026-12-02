import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync } from 'svelte';
import type { StatField } from '../lib/model';
import { newSession } from '../lib/session';
import { jeopardyGame } from '../lib/testgame';
import { giveItem, setStat } from '../lib/toolset';
import { BLIP_MS, BlipWatch, KEEP_MS, plateDiffs, popParts } from './platediff.svelte';

function setup() {
  const game = jeopardyGame();
  game.players = [
    { id: 'a', name: 'Ann', color: '#ff0000' },
    { id: 'b', name: 'Bo', color: '#00ff00' },
  ];
  const tix: StatField = { id: 'tix', name: 'Tickets', type: 'number', start: 2, symbol: '🎟', audience: 'hud', display: 'counter', onPlates: true };
  const doom: StatField = { id: 'doom', name: 'Doom', type: 'number', start: 7, audience: 'hidden', display: 'counter', onPlates: true };
  game.statFields = [tix, doom];
  game.items = [
    { id: 'mario', name: 'Mario', stackable: false },
    { id: 'ring', name: 'Cursed ring', stackable: false, secret: true },
  ];
  const session = newSession(game);
  return { game, session, tix, doom };
}

describe('what changes on the score plates (plateDiffs)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    plateDiffs.reset();
  });
  afterEach(() => vi.useRealTimers());

  it('says nothing on a first look, then each change as viewers see it: never a host-only counter or a secret item', () => {
    const { game, session, tix, doom } = setup();
    plateDiffs.feed(game, session);
    expect(plateDiffs.recent).toEqual([]);
    setStat(session, 'a', tix, 3);
    setStat(session, 'a', doom, 9);
    giveItem(game, session, 'b', 'ring');
    plateDiffs.feed(game, session);
    expect(plateDiffs.recent.map((c) => [c.playerId, c.parts])).toEqual([['a', ['🎟 +1']]]);
    // Fed again from elsewhere in the window: nothing new.
    plateDiffs.feed(game, session);
    expect(plateDiffs.recent.length).toBe(1);
    giveItem(game, session, 'b', 'mario');
    plateDiffs.feed(game, session);
    expect(plateDiffs.recent.map((c) => c.parts)).toEqual([['🎟 +1'], ['Mario +1']]);
    vi.advanceTimersByTime(KEEP_MS + 10);
    expect(plateDiffs.recent).toEqual([]);
  });

  it('a change joins a pop of the same step; a phone’s result names the one made with it', () => {
    const { game, session, tix } = setup();
    plateDiffs.feed(game, session);
    const t = Date.now();
    setStat(session, 'a', tix, 3);
    plateDiffs.feed(game, session);
    expect(popParts('a', t, plateDiffs.recent)).toEqual(['🎟 +1']);
    expect(popParts('b', t, plateDiffs.recent)).toEqual([]);
    // A pop well after it: not the same step.
    expect(popParts('a', t + 5000, plateDiffs.recent)).toEqual([]);
    expect(plateDiffs.near('a', t)).toEqual(['🎟 +1']);
    expect(plateDiffs.near('a', t - 5000)).toEqual([]);
  });

  it('a blip shows each new change for its moment, never one from before it started watching', () => {
    const { game, session, tix } = setup();
    plateDiffs.feed(game, session);
    setStat(session, 'a', tix, 3);
    plateDiffs.feed(game, session);
    const cleanup = $effect.root(() => {
      const w = new BlipWatch();
      $effect(() => w.watch());
      flushSync();
      // (Made before it watched: not said again.)
      expect(Object.keys(w.shown)).toEqual([]);
      setStat(session, 'b', tix, 5);
      plateDiffs.feed(game, session);
      flushSync();
      expect(w.shown.b?.parts).toEqual(['🎟 +3']);
      vi.advanceTimersByTime(BLIP_MS + 10);
      expect(w.shown.b).toBeUndefined();
      w.stop();
    });
    cleanup();
  });

  it('a change for a player whose pop is up joins the pop: no blip then, nor after it', () => {
    const { game, session, tix } = setup();
    plateDiffs.feed(game, session);
    const cleanup = $effect.root(() => {
      const w = new BlipWatch();
      let popUp = true;
      $effect(() => w.watch(true, () => popUp));
      flushSync();
      setStat(session, 'a', tix, 3);
      plateDiffs.feed(game, session);
      flushSync();
      expect(w.shown.a).toBeUndefined();
      popUp = false;
      setStat(session, 'a', tix, 4);
      plateDiffs.feed(game, session);
      flushSync();
      expect(w.shown.a?.parts).toEqual(['🎟 +1']);
      w.stop();
    });
    cleanup();
  });

  it('a new game starts from its own plates: after reset, the same players’ counters say nothing', () => {
    const { game, session, tix } = setup();
    setStat(session, 'a', tix, 9);
    plateDiffs.feed(game, session);
    plateDiffs.reset();
    const again = setup();
    plateDiffs.feed(again.game, again.session);
    expect(plateDiffs.recent).toEqual([]);
    expect(plateDiffs.near('a', Date.now())).toEqual([]);
  });
});
