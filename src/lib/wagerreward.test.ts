// 🎁 A 💰 Everyone wagers tile gives its reward to each player judged right, on their judgment (docs/MERGES-4-SPEC.md,
// W.4, "The 🎁 reward"): the same code every tile's reward goes by, so it's given, taken back and given again with the
// judgment it rides on.
import { describe, expect, it } from 'vitest';
import { newId, type Action, type Game, type ScoreEvent, type Session, type StatField } from './model';
import {
  finalAdjustWager,
  finalJudge,
  finalTag,
  goToRound,
  redo,
  removePlayer,
  restorePlayer,
  rewardFor,
  rewardText,
  score,
  tileReward,
  toggleEvent,
  toggleUsed,
  undo,
} from './session';
import { closeWagerTile, gainSum, logged, newStatField, openWagerTile, redoAction, reopenWagerTile, settleGains, undoAction } from './toolset';
import { panelViewer } from './visibility';
import { judgeAll, toReveals, WAGER_REF, wagerShow } from './wagertile.fixtures';

const stat = (field: string, amount = 1): Action => ({ id: newId(), do: 'stat', field, op: 'add', amount });

/** The tile at its reveals, $100 each: 🎟 Tickets on the plates, one Mario, ❤ Lives (3 at most), a 🔒 Gold. */
function setup(gives: string[] = ['tix'], wagers?: Record<string, number>) {
  const show = wagerShow();
  const { game, session, clue } = show;
  game.statFields = [
    { ...newStatField('Tickets'), id: 'tix', symbol: '🎟' },
    { ...newStatField('Mario'), id: 'mario', min: 0, max: 1, unique: true, audience: 'sheet' },
    { ...newStatField('Lives'), id: 'lives', symbol: '❤', start: 3, min: 0, max: 3, audience: 'sheet' },
    { ...newStatField('Gold'), id: 'gold', audience: 'hidden' },
  ] as StatField[];
  clue.onRight = gives.map((f) => stat(f));
  toReveals(session, game, wagers);
  const judge = (id: string, right: boolean) => {
    const notes: string[] = [];
    expect(finalJudge(session, game, id, right, notes)).toBe(true);
    return notes;
  };
  /** The judgment of `id` that counts. */
  const mark = (id: string) => session.scoreLog.find((e) => !e.undone && e.playerId === id && e.clueId === finalTag(clue.id));
  /** How many of token `f` each has from rewards. */
  const has = (f: string) => ['a', 'b', 'c'].map((id) => gainSum(session, id, f));
  /** What ✔ Right says it also gives (one window: the panel is on stream). */
  const says = (id: string, dual = false) => rewardText(session, game, finalTag(clue.id), id, 0, panelViewer(!dual));
  return { ...show, judge, mark, has, says };
}

/** Each player's tokens are what their counted judgments say: settling them changes nothing and has nothing to say. */
function settled(game: Game, session: Session): void {
  const before = JSON.stringify(session.scoreLog);
  expect(settleGains(game, session)).toEqual([]);
  expect(JSON.stringify(session.scoreLog)).toBe(before);
}

describe('who gets it, and which', () => {
  it('each player judged right, on their own judgment; a wager of 0 too; wrong never, nor under “Misses cost nothing”', () => {
    const { game, session, judge, mark, has } = setup(['tix'], { a: 100, b: 0, c: 100 });
    expect([judge('a', true), judge('b', true), judge('c', false)]).toEqual([[], [], []]);
    expect(mark('a')!.gain).toEqual({ stats: [{ field: 'tix', amount: 1 }] });
    expect([mark('b')!.delta, mark('b')!.gain]).toEqual([0, { stats: [{ field: 'tix', amount: 1 }] }]);
    expect(mark('c')!.gain).toBeUndefined();
    expect(has('tix')).toEqual([1, 1, 0]);
    game.settings.missesFree = true;
    judge('c', false);
    expect([mark('c')!.delta, mark('c')!.gain]).toEqual([0, undefined]);
    settled(game, session);
  });

  it('the tile’s own, else its category’s, else its row’s; its own None gives none; the same list as a Daily Double', () => {
    const of = (own: Action[] | null | undefined, cat?: Action[], row?: Action[]) => {
      const { round, clue, judge, mark } = setup();
      const c = round.categories[WAGER_REF.cat];
      if (own === undefined) delete clue.onRight;
      else clue.onRight = own;
      if (cat) c.onRight = cat;
      round.rowOnRight = [undefined, row];
      judge('a', true);
      const gave = mark('a')!.gain?.stats;
      const list = tileReward(round, c, WAGER_REF.row, clue);
      delete clue.wager;
      clue.type = 'dailyDouble';
      expect(tileReward(round, c, WAGER_REF.row, clue)).toEqual(list);
      return gave;
    };
    expect(of([stat('tix', 3)], [stat('tix', 2)], [stat('tix')])).toEqual([{ field: 'tix', amount: 3 }]);
    expect(of(undefined, [stat('tix', 2)], [stat('tix')])).toEqual([{ field: 'tix', amount: 2 }]);
    expect(of(undefined, undefined, [stat('tix')])).toEqual([{ field: 'tix', amount: 1 }]);
    expect(of(null, undefined, [stat('tix')])).toBeUndefined();
    expect(of([], [stat('tix', 2)], [stat('tix')])).toBeUndefined();
  });

  it('a real Final gives nothing, also with a board tile’s reward about; nor is any due for its tag', () => {
    const { game, session, clue, final } = setup();
    judgeAll(session, game);
    closeWagerTile(session, game);
    goToRound(session, game, 1);
    session.intro = null;
    session.final!.wagers = { a: 10, b: 10, c: 10 };
    session.finalStep = 'reveal';
    const notes: string[] = [];
    finalJudge(session, game, 'a', true, notes);
    expect(session.scoreLog.at(-1)).toMatchObject({ clueId: finalTag(final.id), delta: 10 });
    expect([session.scoreLog.at(-1)!.gain, notes]).toEqual([undefined, []]);
    expect(rewardFor(session, game, finalTag(final.id), 'b')).toBeUndefined();
    expect(rewardText(session, game, finalTag(final.id), 'b', 0, panelViewer(false))).toBe('');
    // (Nor for the tag of a tile that isn't one now.)
    session.scoreLog = [];
    expect(rewardFor(session, game, finalTag(clue.id), 'b')).toBeDefined();
    delete clue.wager;
    expect(rewardFor(session, game, finalTag(clue.id), 'b')).toBeUndefined();
  });
});

describe('judged again', () => {
  it('right, then wrong: taken back; wrong, then right: given; right twice, or a wager halved or made 0: once', () => {
    const { game, session, judge, mark, has } = setup();
    judge('a', true);
    judge('a', false);
    expect([has('tix')[0], mark('a')!.gain]).toEqual([0, undefined]);
    judge('a', true);
    judge('a', true);
    expect(has('tix')[0]).toBe(1);
    finalAdjustWager(session, game, 'a', 'half');
    expect([mark('a')!.delta, has('tix')[0]]).toEqual([50, 1]);
    finalAdjustWager(session, game, 'a', 'zero');
    expect([mark('a')!.delta, mark('a')!.gain?.stats, has('tix')[0]]).toEqual([0, [{ field: 'tix', amount: 1 }], 1]);
    settled(game, session);
  });

  it('one of a kind: the first judged right has it, the next is told; it comes free once the first is wrong. A token at its max: left out', () => {
    const { judge, mark, has } = setup(['mario', 'lives']);
    expect(judge('a', true)).toEqual([]);
    expect(judge('b', true)).toEqual(['Ann has Mario: not given']);
    expect([has('mario'), has('lives')]).toEqual([
      [1, 0, 0],
      [0, 0, 0],
    ]);
    expect([mark('a')!.gain?.stats, mark('b')!.gain]).toEqual([[{ field: 'mario', amount: 1 }], undefined]);
    judge('a', false);
    expect(has('mario')).toEqual([0, 0, 0]);
    expect(judge('b', true)).toEqual([]);
    expect(has('mario')).toEqual([0, 1, 0]);
  });
});

describe('what ✔ Right says (rewardText)', () => {
  it('a token viewers see: by name for anyone who would get it, one judged wrong too; nothing once it was given', () => {
    const { judge, says } = setup(['tix', 'lives']);
    expect([says('a'), says('b')]).toEqual(['🎟 1', '🎟 1']);
    judge('a', true);
    judge('b', false);
    expect([says('a'), says('b'), says('c')]).toEqual(['', '🎟 1', '🎟 1']);
  });

  it('a 🔒 token is “a token” in one window, on every row not judged right yet, and never said on one that is', () => {
    const { game, judge, says } = setup(['gold']);
    Object.assign(game.statFields![3], { unique: true, min: 0, max: 1 });
    expect([says('a'), says('a', true)]).toEqual(['a token', 'Gold']);
    expect(judge('a', true)).toEqual([]);
    // (Bob couldn't have it, Ann does: the same words for him, and the note names nobody.)
    expect([says('a'), says('b'), says('c')]).toEqual(['', 'a token', 'a token']);
    expect(judge('b', true)).toEqual(['a token: not given']);
    expect([says('a'), says('b'), says('c')]).toEqual(['', '', 'a token']);
    judge('c', false);
    expect(says('c')).toBe('a token');
  });

  it('given a part of it: nothing more is said, though ✔ Right again gives what came free; given none of it, it is', () => {
    const two = setup(['tix', 'mario']);
    two.judge('a', true);
    expect(two.judge('b', true)).toEqual(['Ann has Mario: not given']);
    expect(two.mark('b')!.gain?.stats).toEqual([{ field: 'tix', amount: 1 }]);
    two.judge('a', false);
    expect(two.says('b')).toBe('');
    two.judge('b', true);
    expect([two.has('mario'), two.has('tix')]).toEqual([
      [0, 1, 0],
      [0, 1, 0],
    ]);
    const one = setup(['mario']);
    one.judge('a', true);
    one.judge('b', true);
    expect(one.says('b')).toBe('');
    one.judge('a', false);
    expect(one.says('b')).toBe('Mario');
  });
});

describe('Undo, the Log and the roster', () => {
  it('Undo and Redo of a judgment take it and give it back; of one given again, the earlier one comes back with its own', () => {
    const { game, session, judge, has } = setup();
    judge('a', true);
    undo(session);
    expect([has('tix')[0], score(session, 'a'), session.final!.results.a]).toEqual([0, 1000, undefined]);
    redo(session);
    expect([has('tix')[0], score(session, 'a'), session.final!.results.a]).toEqual([1, 1100, 'right']);
    judge('a', false);
    undo(session);
    expect([has('tix')[0], score(session, 'a'), session.final!.results.a]).toEqual([1, 1100, 'right']);
    redo(session);
    expect([has('tix')[0], score(session, 'a')]).toEqual([0, 900]);
    settled(game, session);
  });

  it('✕ Don’t count and ↩ Count again on a player judged once: gone, then back', () => {
    const { session, judge, mark, has } = setup();
    judge('a', true);
    const e = mark('a')!;
    toggleEvent(session, e.id);
    expect([has('tix')[0], score(session, 'a'), session.final!.results.a]).toEqual([0, 1000, undefined]);
    toggleEvent(session, e.id);
    expect([has('tix')[0], score(session, 'a'), session.final!.results.a]).toEqual([1, 1100, 'right']);
  });

  it('✕ Don’t count on a judgment that replaced a right one: that one counts again, with its reward and its wager’s points', () => {
    const { game, session, judge, mark, has } = setup();
    judge('a', true);
    finalAdjustWager(session, game, 'a', 'half');
    const off = (e: ScoreEvent) => (toggleEvent(session, e.id), [has('tix')[0], score(session, 'a')]);
    expect(off(mark('a')!)).toEqual([1, 1100]);
    expect(off(mark('a')!)).toEqual([0, 1000]);
    // Right, wrong, right: the last turned off leaves them judged wrong, without it.
    const b = setup();
    b.judge('a', true);
    b.judge('a', false);
    b.judge('a', true);
    toggleEvent(b.session, b.mark('a')!.id);
    expect([b.has('tix')[0], score(b.session, 'a'), b.session.final!.results.a]).toEqual([0, 900, 'wrong']);
  });

  it('a player taken out isn’t judged; one judged before they left has it again when put back', () => {
    const { session, game, judge, has } = setup();
    judge('a', true);
    removePlayer(session, 'a');
    expect(finalJudge(session, game, 'a', true)).toBe(false);
    restorePlayer(session, 'a');
    // Back in the show and at the end of the reveals, with the reward and the points.
    expect([session.players.map((p) => p.id), session.final!.order]).toEqual([
      ['b', 'c', 'a'],
      ['c', 'b', 'a'],
    ]);
    expect([has('tix')[0], score(session, 'a')]).toEqual([1, 1100]);
    // Judged again as anyone.
    judge('a', false);
    expect([has('tix')[0], score(session, 'a')]).toEqual([0, 900]);
  });
});

describe('through the tile’s own steps', () => {
  it('closing it, an Undo of the close, ↶ Reopen and the tile put back keep every judgment’s reward', () => {
    const { game, session, clue, has } = setup();
    judgeAll(session, game, ['c']);
    const all = () => (settled(game, session), has('tix'));
    expect(all()).toEqual([1, 1, 0]);
    closeWagerTile(session, game);
    expect(all()).toEqual([1, 1, 0]);
    undoAction(session, game);
    expect([all(), session.finalStep]).toEqual([[1, 1, 0], 'reveal']);
    redoAction(session, game);
    expect(all()).toEqual([1, 1, 0]);
    expect(reopenWagerTile(session, game, clue.id)).toBe(true);
    expect(all()).toEqual([1, 1, 0]);
    closeWagerTile(session, game);
    toggleUsed(session, clue.id);
    expect(all()).toEqual([1, 1, 0]);
    // Picked again: at its reveals, as it was; judging again replaces, never adds.
    openWagerTile(session, game, WAGER_REF);
    expect([session.finalStep, session.final!.results]).toEqual(['reveal', { a: 'right', b: 'right', c: 'wrong' }]);
    finalJudge(session, game, 'a', true);
    expect(all()).toEqual([1, 1, 0]);
  });

  it('“wager halved”: its Undo brings back the judgment it replaced with its reward, its Redo the new one', () => {
    const { game, session, judge, mark, has } = setup();
    judge('a', true);
    logged(session, 'Ann’s wager halved', () => void finalAdjustWager(session, game, 'a', 'half'), game);
    expect([mark('a')!.delta, has('tix')[0]]).toEqual([50, 1]);
    undoAction(session, game);
    expect([mark('a')!.delta, has('tix')[0], session.final!.wagers.a]).toEqual([100, 1, 100]);
    redoAction(session, game);
    expect([mark('a')!.delta, has('tix')[0], session.final!.wagers.a]).toEqual([50, 1, 50]);
    settled(game, session);
  });
});
