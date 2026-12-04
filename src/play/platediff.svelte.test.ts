import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync } from 'svelte';
import type { BoardRound, StatField } from '../lib/model';
import { newSession } from '../lib/session';
import { jeopardyGame } from '../lib/testgame';
import { setShown, setStat, undoAction } from '../lib/toolset';
import { BLIP_MS, BlipWatch, changeWords, KEEP_MS, plateDiffs, popParts, popWords, sameStep } from './platediff.svelte';

function setup() {
  const game = jeopardyGame();
  game.players = [
    { id: 'a', name: 'Ann', color: '#ff0000' },
    { id: 'b', name: 'Bo', color: '#00ff00' },
  ];
  const tix: StatField = { id: 'tix', name: 'Tickets', type: 'number', start: 2, symbol: '🎟', audience: 'sheet', display: 'counter', onPlates: true };
  const doom: StatField = { id: 'doom', name: 'Doom', type: 'number', start: 7, audience: 'hidden', display: 'counter', onPlates: true };
  const mario: StatField = {
    id: 'mario',
    name: 'Mario',
    type: 'number',
    start: 0,
    min: 0,
    audience: 'sheet',
    display: 'counter',
    onPlates: true,
    unique: true,
  };
  // (A 🔒 host-only token held like a thing: off the plates, as repair keeps it.)
  const ring: StatField = { id: 'ring', name: 'Cursed ring', type: 'number', start: 0, min: 0, audience: 'hidden', display: 'counter', spendCost: 1 };
  game.statFields = [tix, doom, mario, ring];
  const session = newSession(game);
  return { game, session, tix, doom, mario, ring };
}

describe('what changes on the score plates (plateDiffs)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    plateDiffs.reset();
  });
  afterEach(() => vi.useRealTimers());

  it('says nothing on a first look, then each change as viewers see it: never a host-only token', () => {
    const { game, session, tix, doom, mario, ring } = setup();
    plateDiffs.feed(game, session);
    expect(plateDiffs.recent).toEqual([]);
    setStat(session, 'a', tix, 3);
    setStat(session, 'a', doom, 9);
    setStat(session, 'b', ring, 1);
    plateDiffs.feed(game, session);
    expect(plateDiffs.recent.map((c) => [c.playerId, c.parts])).toEqual([['a', ['🎟 +1']]]);
    // Fed again from elsewhere in the window: nothing new.
    plateDiffs.feed(game, session);
    expect(plateDiffs.recent.length).toBe(1);
    setStat(session, 'b', mario, 1);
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

  it('a change a step later (a purchase while a win’s pop is up) never joins that pop: it blips on its own', () => {
    const { game, session, tix } = setup();
    plateDiffs.feed(game, session);
    const t = Date.now();
    const cleanup = $effect.root(() => {
      const w = new BlipWatch();
      $effect(() => w.watch(true, (_, at) => sameStep(t, at)));
      flushSync();
      vi.advanceTimersByTime(1000);
      setStat(session, 'a', tix, 1);
      plateDiffs.feed(game, session);
      flushSync();
      expect(popParts('a', t, plateDiffs.recent)).toEqual([]);
      expect(w.shown.a?.parts).toEqual(['🎟 −1']);
      w.stop();
    });
    cleanup();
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

  it('a pop the host put its reward on says it in a window that saw nothing change (the ▭ scores window opened after the award)', () => {
    const { game, session, tix, mario } = setup();
    // (This window's first look is already after the award: nothing said.)
    setStat(session, 'a', tix, 4);
    setStat(session, 'a', mario, 1);
    plateDiffs.feed(game, session);
    expect(plateDiffs.recent).toEqual([]);
    const moves = [
      { id: 'tix', what: '🎟', d: 2 },
      { id: 'mario', what: 'Mario', d: 1 },
    ];
    expect(popWords({ playerId: 'a', at: Date.now(), moves }, plateDiffs.recent)).toEqual(['🎟 +2', 'Mario +1']);
    // The plates leave out the round's headline token.
    expect(popWords({ playerId: 'a', at: Date.now(), moves }, plateDiffs.recent, 'tix')).toEqual(['Mario +1']);
    // A window that saw a change in the same step says what it saw (a change that isn't the reward too), not the host's
    // words; so does an older host's pop (no moves).
    setStat(session, 'a', tix, 5);
    plateDiffs.feed(game, session);
    expect(popWords({ playerId: 'a', at: Date.now(), moves }, plateDiffs.recent)).toEqual(['🎟 +1']);
    expect(popWords({ playerId: 'a', at: Date.now() }, plateDiffs.recent)).toEqual(['🎟 +1']);
    // The reward turned off (📜 Log) while its pop is up, in a window that saw both: nothing, not the host's "🎟 +2".
    setStat(session, 'a', tix, 4);
    plateDiffs.feed(game, session);
    expect(popWords({ playerId: 'a', at: Date.now(), moves }, plateDiffs.recent)).toEqual([]);
    // A pop with no player says nothing more.
    expect(popWords({ at: Date.now(), moves }, plateDiffs.recent)).toEqual([]);
  });

  it('a new game starts from its own plates: after reset, the same players’ tokens say nothing', () => {
    const { game, session, tix } = setup();
    setStat(session, 'a', tix, 9);
    plateDiffs.feed(game, session);
    plateDiffs.reset();
    const again = setup();
    plateDiffs.feed(again.game, again.session);
    expect(plateDiffs.recent).toEqual([]);
    expect(plateDiffs.near('a', Date.now())).toEqual([]);
  });
  it('a phone’s result keeps the change made with it, whatever changes after; a ＋1 and its Ctrl+Z on a pop say nothing', () => {
    const { game, session, tix } = setup();
    plateDiffs.feed(game, session);
    const t = Date.now();
    setStat(session, 'a', tix, 3);
    plateDiffs.feed(game, session);
    vi.advanceTimersByTime(3000);
    setStat(session, 'a', tix, 5);
    plateDiffs.feed(game, session);
    expect(plateDiffs.near('a', t)).toEqual(['🎟 +1']);
    expect(plateDiffs.near('a', Date.now())).toEqual(['🎟 +2']);
    // (The pop of the last step: its ＋2, then a Ctrl+Z of it while the pop is up.)
    const at = Date.now();
    vi.advanceTimersByTime(300);
    setStat(session, 'a', tix, 3);
    plateDiffs.feed(game, session);
    expect(popParts('a', at, plateDiffs.recent)).toEqual([]);
  });

  it('the round’s headline token: kept (the foot of the stage and a phone say it), the plates leaving it out', () => {
    const { game, session, tix, mario } = setup();
    Object.assign(game.rounds[0], { headline: tix.id });
    plateDiffs.feed(game, session);
    const t = Date.now();
    setStat(session, 'a', tix, 3);
    setStat(session, 'a', mario, 1);
    plateDiffs.feed(game, session);
    const [c] = plateDiffs.recent;
    expect(c.parts).toEqual(['🎟 +1', 'Mario +1']);
    expect(plateDiffs.near('a', t)).toEqual(['🎟 +1', 'Mario +1']);
    expect(changeWords(c, tix.id)).toEqual(['Mario +1']);
    expect(popParts('a', t, plateDiffs.recent, tix.id)).toEqual(['Mario +1']);
    // (A round without it: no change.)
    Object.assign(game.rounds[0], { headline: undefined });
    plateDiffs.feed(game, session);
    expect(plateDiffs.recent.length).toBe(1);
  });

  it('a token shown on the plates mid-show simply appears: no “+3” on the plates or a phone; a hide and its Undo say nothing', () => {
    const { game, session, ring } = setup();
    setStat(session, 'a', ring, 3);
    plateDiffs.feed(game, session);
    const t = Date.now();
    expect(setShown(game, session, ring.id, true)).toBe(true);
    plateDiffs.feed(game, session);
    expect(plateDiffs.recent).toEqual([]);
    expect(plateDiffs.near('a', t)).toEqual([]);
    // Fed again from elsewhere in the window: still nothing.
    plateDiffs.feed(game, session);
    expect(plateDiffs.recent).toEqual([]);
    // From then on, its changes are said as any other's.
    setStat(session, 'a', ring, 4);
    plateDiffs.feed(game, session);
    expect(plateDiffs.recent.map((c) => c.parts)).toEqual([['Cursed ring +1']]);
    vi.advanceTimersByTime(KEEP_MS + 10);
    // Hidden again: it goes, nothing said.
    expect(setShown(game, session, ring.id, false)).toBe(true);
    plateDiffs.feed(game, session);
    expect(plateDiffs.recent).toEqual([]);
    // Its Undo shows it again: nothing said either.
    expect(undoAction(session, game)).toBeTruthy();
    expect(session.shown).toEqual({ ring: true });
    const u = Date.now();
    plateDiffs.feed(game, session);
    expect(plateDiffs.recent).toEqual([]);
    expect(plateDiffs.near('a', u)).toEqual([]);
  });

  it('a round whose plates carry a token the last one didn’t: it simply appears, no “+3” and nothing on a phone', () => {
    const { game, session } = setup();
    const gold: StatField = { id: 'gold', name: 'Gold', type: 'number', start: 0, symbol: '🪙', audience: 'sheet', display: 'counter' };
    game.statFields!.push(gold);
    setStat(session, 'a', gold, 3);
    plateDiffs.feed(game, session);
    // (⚖ This round’s rules › The plates show: only Tickets and Gold, as a new round or a change mid-game would.)
    (game.rounds[0] as BoardRound).plates = ['tix', 'gold'];
    const t = Date.now();
    plateDiffs.feed(game, session);
    expect(plateDiffs.recent).toEqual([]);
    expect(plateDiffs.near('a', t)).toEqual([]);
    // From then on its changes are said.
    setStat(session, 'a', gold, 5);
    plateDiffs.feed(game, session);
    expect(plateDiffs.recent.map((c) => c.parts)).toEqual([['🪙 +2']]);
  });
});
