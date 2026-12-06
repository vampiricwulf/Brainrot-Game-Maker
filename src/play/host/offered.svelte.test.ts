import { describe, expect, it } from 'vitest';
import {
  cardOffers,
  dropKeptRow,
  dropOffersBut,
  followKeptRow,
  keepRow,
  keptRow,
  offerCard,
  offerIn,
  offersAt,
  offerShownAt,
  offersIn,
  offerScore,
  confirmScore,
  pickScore,
  scoreNow,
  scoresAt,
  scoreWaits,
  showPlace,
  skipScore,
} from './offered.svelte';
import { newGame, textSlide, type Action } from '../../lib/model';
import { newSession, removePlayer, restorePlayer, score, undo } from '../../lib/session';
import { logged, redoAction, undoAction } from '../../lib/toolset';
import type { ScoreOffer } from '../../lib/actions';

const offer = (from: string) => ({ from, slide: textSlide('Psst'), to: [], until: 'round' as const });

describe('a 🤫 card an action offers', () => {
  it('shows under what offered it while that place is on screen, else with the rest at the top', () => {
    cardOffers.list = [];
    offerIn({ currentRound: 2 }, 'land')(offer('Lucky: 🤫 Card for whoever landed there'));
    offerCard(offer('Ann uses Map: 🤫 Card for whoever uses it'), 2);
    const [land, item] = cardOffers.list;
    expect([land.at, land.round, item.at]).toEqual(['land', 2, undefined]);
    // The landing box isn't on screen yet: both at the top.
    expect([offerShownAt(land), offerShownAt(item)]).toEqual(['top', 'top']);
    const gone = showPlace('land');
    expect([offerShownAt(land), offerShownAt(item)]).toEqual(['placed', 'top']);
    // Two places showing it (one going) still show it there.
    const again = showPlace('land');
    gone();
    expect(offerShownAt(land)).toBe('placed');
    again();
    expect(offerShownAt(land)).toBe('top');
  });

  it('a zone’s button’s offer is listed once, under the place of the button pressed, with its card open and the turn row up (MERGES-3-SPEC §Z.5)', () => {
    cardOffers.list = [];
    offerIn({ currentRound: 1 }, 'zone-turn')(offer('Shadow Realm: 🤫 Card for whoever’s in it'));
    offerIn({ currentRound: 1 }, 'zone:z')(offer('Shadow Realm: 🤫 Card for whoever’s in it'));
    const [row, card] = cardOffers.list;
    // Both places on screen: the turn row ('zone-turn') and the zone's card ('zone:z').
    const goes = [showPlace('zone-turn'), showPlace('zone:z')];
    /** What a CardOffers at `at` lists (CardOffers.svelte's own filter); another round's place lists nothing. */
    const listedAt = (at?: string) => offersAt(1, at).map((o) => o.key);
    expect(offersAt(2, 'zone-turn')).toEqual([]);
    expect([listedAt('zone-turn'), listedAt('zone:z'), listedAt()]).toEqual([[row.key], [card.key], []]);
    // The turn row goes (Next turn ▶): its offer joins the rest at the top, still once.
    goes[0]();
    expect([listedAt('zone:z'), listedAt()]).toEqual([[card.key], [row.key]]);
    goes[1]();
    cardOffers.list = [];
  });
});

describe('a wheel’s buttons kept under the landing box once a slice’s ↔ Move put it away (MERGES-3-SPEC §B.5)', () => {
  const coin: Action = { id: 'c', do: 'stat', field: 'coins', op: 'add', amount: 1, who: 'ask' };
  const timer: Action = { id: 't', do: 'timer', seconds: 10 };
  const keep = () =>
    keepRow({
      rows: [
        { from: 'Chance → Back 3', actions: [coin] },
        { from: 'Fate → Nothing', actions: [] },
        { from: 'Fate → Clock', actions: [timer] },
      ],
      chosen: ['b'],
      round: 1,
      turn: 't1',
    });

  it('keeps the other buttons, each set under what it came to, for the player the spin was for (a set with none goes)', () => {
    keep();
    expect(keptRow.now).toEqual({
      rows: [
        { from: 'Chance → Back 3', actions: [coin] },
        { from: 'Fate → Clock', actions: [timer] },
      ],
      chosen: ['b'],
      round: 1,
      turn: 't1',
    });
    // Nothing else on the slice: no row.
    keepRow({ rows: [{ from: 'Chance → Back 3', actions: [] }], chosen: [], round: 1, turn: 't1' });
    expect(keptRow.now).toBeNull();
  });

  it('stays through the turn, and goes at Next turn ▶, the next spin or roll, or a round change', () => {
    keep();
    followKeptRow('t1', false);
    expect(keptRow.now).not.toBeNull();
    followKeptRow('t2', false);
    expect(keptRow.now).toBeNull();
    keep();
    followKeptRow('t1', true);
    expect(keptRow.now).toBeNull();
    keep();
    dropOffersBut(1);
    expect(keptRow.now).not.toBeNull();
    dropOffersBut(2);
    expect(keptRow.now).toBeNull();
    keep();
    dropKeptRow();
    expect(keptRow.now).toBeNull();
  });
});

describe('a 💯 score card waiting under what ran it (MERGES-3-SPEC §S.3, §S.5)', () => {
  function show() {
    const game = newGame();
    game.players = ['Ann', 'Bob', 'Cy'].map((name, i) => ({ id: 'abc'[i], name, color: '#e6194b' }));
    const session = newSession(game);
    scoreWaits.list = [];
    return { game, session };
  }
  const steal = (button = 'thief', extra: Partial<ScoreOffer> = {}): ScoreOffer => ({
    button,
    action: { kind: 'steal', amount: 200 },
    reason: 'Thief: Steal $200',
    targets: ['a'],
    ...extra,
  });

  it('waits under its place while that is on screen, else at the top, in its round only', () => {
    const { session } = show();
    offersIn(session, 'space:s1').offerScore(steal());
    offersIn(session).offerScore(steal('spend'));
    const [space, top] = scoreWaits.list;
    expect([space.at, space.round, top.at]).toEqual(['space:s1', 0, undefined]);
    // The space's card isn't open: both at the top.
    expect(scoresAt(session).map((o) => o.key)).toEqual([space.key, top.key]);
    const gone = showPlace('space:s1');
    expect([scoresAt(session, 'space:s1').map((o) => o.key), scoresAt(session).map((o) => o.key)]).toEqual([[space.key], [top.key]]);
    gone();
    // Another round's place lists nothing, and a round change drops them.
    expect(scoresAt({ ...session, currentRound: 1 })).toEqual([]);
    dropOffersBut(1);
    expect(scoreWaits.list).toEqual([]);
  });

  it('pressing the same button again replaces its card there (never a second); at most four wait', () => {
    const { session } = show();
    const { offerScore: put } = offersIn(session, 'land');
    put(steal());
    pickScore(scoreWaits.list[0].key, 'b', true);
    put(steal());
    expect(scoreWaits.list).toHaveLength(1);
    // (A fresh card: who it steals from is picked again.)
    expect(scoreWaits.list[0].source).toBeUndefined();
    // The same button in another place is another card.
    offersIn(session, 'space:s1').offerScore(steal());
    expect(scoreWaits.list).toHaveLength(2);
    for (const b of ['x1', 'x2', 'x3']) put(steal(b));
    expect(scoreWaits.list.map((o) => o.button)).toEqual(['thief', 'x1', 'x2', 'x3']);
  });

  it('a swap starts with one player; Confirm is exact (below 0), one step, with its quiet words; Undo brings it back', () => {
    const { game, session } = show();
    // (Exact even with negative scores off: a plain Score would stop at 0.)
    game.settings.allowNegativeScores = false;
    offerScore({ button: 's', action: { kind: 'swapScores' }, reason: 'Swap: Swap scores', targets: ['a', 'b'] }, session, 'land');
    expect(scoreWaits.list[0].targets).toEqual(['a']);
    skipScore(scoreWaits.list[0].key);
    // Skipped: it goes, and nothing changes (no step).
    expect([scoreWaits.list, session.scoreLog, session.actionLog ?? []]).toEqual([[], [], []]);
    offerScore(steal('thief', { quiet: '? (secret): Steal $200' }), session, 'land');
    const w = scoreWaits.list[0];
    // Nobody to steal from yet: not ready, nothing changes.
    expect(scoreNow(session, w).ready).toBe(false);
    expect(confirmScore(game, session, w.key)).toBeNull();
    pickScore(w.key, 'b', true);
    expect(scoreNow(session, w)).toEqual({ deltas: { a: 200, b: -200 }, ready: true });
    const batch = confirmScore(game, session, w.key);
    expect(batch).toBeTruthy();
    expect([score(session, 'a'), score(session, 'b')]).toEqual([200, -200]);
    expect(session.scoreLog.map((e) => [e.reason, e.quiet, e.batchId])).toEqual([
      ['Thief: Steal $200', '? (secret): Steal $200', batch],
      ['Thief: Steal $200', '? (secret): Steal $200', batch],
    ]);
    // Confirmed: it's gone; an Undo of its step brings it back.
    expect(scoresAt(session, 'land')).toEqual([]);
    undo(session);
    expect(scoresAt(session, 'land').map((o) => o.key)).toEqual([w.key]);
  });

  it('belongs to the step that put it up: an Undo of that step takes it off, a Redo brings it back', () => {
    const { session } = show();
    // (The step that put it up: a ▶ Spend that spent the token.)
    logged(session, 'Ann spends Lockpick', () => void (session.used.x = true));
    const step = session.actionLog?.at(-1)?.id;
    expect(step).toBeTruthy();
    offerScore(steal('spend', { step }), session);
    expect(scoresAt(session)).toHaveLength(1);
    undoAction(session);
    expect(scoresAt(session)).toEqual([]);
    redoAction(session);
    expect(scoresAt(session)).toHaveLength(1);
  });

  it('a landing’s card goes at another turn (the next turn’s check never asks about it); other places keep theirs', () => {
    const { session } = show();
    followKeptRow('t1', false);
    offerScore(steal(), session, 'land');
    offerScore(steal('obj'), session, 'object:o1');
    followKeptRow('t1', true);
    expect(scoreWaits.list).toHaveLength(2);
    followKeptRow('t2', false);
    expect(scoreWaits.list.map((o) => o.at)).toEqual(['object:o1']);
    expect(scoresAt(session, 'land')).toEqual([]);
  });

  it('a ▶ Spend’s card is its own: a second Spend of the same token (anyone’s) adds a card; the same step, or none, replaces', () => {
    const { session } = show();
    const spend = (who: string) => {
      logged(session, `${who} spends Lockpick`, () => void (session.used[who] = true));
      return session.actionLog!.at(-1)!.id;
    };
    const ann = spend('a');
    offersIn(session).offerScore(steal('pick', { step: ann, targets: ['a'] }));
    const bob = spend('b');
    offersIn(session).offerScore(steal('pick', { step: bob, targets: ['b'] }));
    expect(scoresAt(session).map((o) => o.targets)).toEqual([['a'], ['b']]);
    // Undo of Bob's Spend takes only his card off.
    undoAction(session);
    expect(scoresAt(session).map((o) => o.targets)).toEqual([['a']]);
    redoAction(session);
    // The same step again replaces its card; so does a press with no step (free kept gear) of another with none.
    offersIn(session).offerScore(steal('pick', { step: bob, targets: ['b'] }));
    expect(scoreWaits.list).toHaveLength(2);
    offersIn(session).offerScore(steal('free'));
    offersIn(session).offerScore(steal('free'));
    expect(scoreWaits.list.map((o) => o.button)).toEqual(['pick', 'pick', 'free']);
  });

  it('the limit of four is on the cards up: one confirmed or undone goes first, never one still waiting', () => {
    const { game, session } = show();
    const put = offersIn(session, 'object:o1').offerScore;
    put(steal('w1'));
    const first = scoreWaits.list[0].key;
    for (const b of ['b2', 'b3', 'b4']) {
      put({ button: b, action: { kind: 'addPoints', amount: 100 }, reason: b, targets: ['a'] });
      expect(confirmScore(game, session, scoreWaits.list.at(-1)!.key)).toBeTruthy();
    }
    put(steal('b5'));
    expect(scoresAt(session, 'object:o1').map((o) => o.key)).toContain(first);
    expect(scoresAt(session, 'object:o1')).toHaveLength(2);
    expect(scoreWaits.list).toHaveLength(4);
    // Four up and a fifth: the oldest goes.
    scoreWaits.list = [];
    for (const b of ['x1', 'x2', 'x3', 'x4', 'x5']) put(steal(b));
    expect(scoreWaits.list.map((o) => o.button)).toEqual(['x2', 'x3', 'x4', 'x5']);
  });

  it('a landing’s card pressed alone belongs to the move that landed, not to a step between: its Undo takes it off, Redo brings it back', () => {
    const { session } = show();
    session.boardgames = { r: { positions: {}, order: ['a'], turn: 0 } };
    const bs = () => session.boardgames!.r;
    logged(session, 'Ann moves 1', () => void (bs().last = { playerId: 'a', passed: [], landed: 's1', id: 'move1' }));
    // Another button's step after the move, then the card pressed alone.
    logged(session, 'Coins +1', () => void (session.used.coin = true));
    offersIn(session, 'land', bs()).offerScore(steal());
    // (Another place, or the top of the panel, isn't a landing's.)
    offersIn(session, 'space:s1', bs()).offerScore(steal());
    offersIn(session).offerScore(steal('free'));
    expect(scoreWaits.list.map((o) => [o.step, o.land])).toEqual([
      [undefined, 'move1'],
      [undefined, undefined],
      [undefined, undefined],
    ]);
    // Ctrl+Z of the step between: the move still stands, so the card waits.
    undoAction(session);
    expect(scoresAt(session, 'land')).toHaveLength(1);
    // Ctrl+Z of the move: it goes; Redo brings it back.
    undoAction(session);
    expect(scoresAt(session, 'land')).toEqual([]);
    redoAction(session);
    expect(scoresAt(session, 'land')).toHaveLength(1);
    // A card with a step of its own (a ▶ Run all that did something) keeps it, and no landing.
    offersIn(session, 'land', bs()).offerScore(steal('run', { step: 'own' }));
    expect([scoreWaits.list.at(-1)!.step, scoreWaits.list.at(-1)!.land]).toEqual(['own', undefined]);
    // An older save's landing has no id: its card stays up, as it was.
    bs().last = { playerId: 'a', passed: [], landed: 's1' };
    offersIn(session, 'land', bs()).offerScore(steal('old'));
    expect(scoreWaits.list.at(-1)!.land).toBeUndefined();
    expect(scoresAt(session, 'land').map((o) => o.button)).toContain('old');
  });

  it('a player removed while it waits counts for nothing: not ready with nobody left, a steal’s share to the rest', () => {
    const { game, session } = show();
    offersIn(session).offerScore(steal('free', { targets: ['a'] }));
    const w = scoreWaits.list[0];
    pickScore(w.key, 'b', true);
    removePlayer(session, 'a', game);
    // Only Ann was it for: no Confirm, nothing given.
    expect(scoreNow(session, w).ready).toBe(false);
    expect(confirmScore(game, session, w.key)).toBeNull();
    // Picked for Cy too: Cy gets all $200, and Bob loses only that.
    pickScore(w.key, 'c');
    expect(scoreNow(session, w)).toEqual({ deltas: { c: 200, b: -200 }, ready: true });
    // Brought back, Ann is still picked.
    restorePlayer(session, 'a');
    expect(scoreNow(session, w).deltas).toEqual({ a: 100, c: 100, b: -200 });
  });
});
