import { describe, expect, it } from 'vitest';
import { jeopardyGame } from './testgame';
import {
  isJustSlides,
  MAX_POINTS,
  migrateGame,
  WAGER_FLOOR,
  wagerFloor,
  newFinalRound,
  newGame,
  newId,
  newRound,
  textSlide,
  type BoardRound,
  type FinalRound,
  type Game,
  type ScoreEvent,
  type Session,
} from './model';

const board = (g: Game, i: number = 0) => g.rounds[i] as BoardRound;
import { setRowCount, addCategory, removeCategory, clone } from './ops';
import {
  askTag,
  hideAskedAnswer,
  giveTo,
  switchPast,
  applyScore,
  answerShowing,
  backToBoard,
  ddCap,
  ddShowQuestion,
  finalAdjustWager,
  finalJudge,
  toggleReveal,
  finalNext,
  finalWagerCap,
  goToRound,
  introNext,
  randomizeDailyDoubles,
  tiedLeaders,
  newSession,
  openClue,
  ownPlayers,
  partnerTonight,
  redo,
  forgetRedo,
  roundComplete,
  score,
  setScore,
  toggleEvent,
  undo,
  backToLastRound,
  finalAdvance,
  finalUnjudged,
  findClueRef,
  rebaseSession,
  removePlayer,
  restorePlayer,
  startIntro,
  stepOf,
  toggleStep,
  toggleUsed,
  usedTiles,
  describeStep,
  undoneText,
  awardOpen,
  clueMarks,
  clueScored,
  places,
  clueName,
  clueNameHere,
  clueNameHidden,
  clueNameSeen,
  clueSaid,
  valueWords,
  standings,
  finalWagersOk,
  finalWagerProblems,
  finalChoose,
  finalWagerRefused,
  finalSetWager,
  finalWagerEditable,
  wagerFromPhone,
  finalShow,
  migrateSession,
  finalStepFix,
  wagerSentBy,
  forViewers,
  blankSlide,
  toolOnlyClue,
  finalBack,
  rosterChange,
  nameList,
  coWinnersHold,
  winnerKnown,
  finalTakeNewcomers,
  finalReached,
  reveal,
  unreveal,
  finalShowAnswer,
  typedAnswer,
  finalRevealNow,
  switchVerdict,
  switchNet,
  switchChain,
  logZero,
  finalCostNothing,
  finalLetsNonPositive,
  finalSitsOutBy,
  applyRank,
} from './session';
import { finalNextStep, lastAction, logged, redoAction, revealStep, setPicker, undoAction } from './toolset';
import { timelineRows } from './timeline';
import { newRpgRound } from './rpg';
import { applyAction } from './tools';
import { scattered, type BoardName } from './placement.fixtures';

function setup(players = 3) {
  const game = jeopardyGame();
  for (let i = 0; i < players; i++) game.players.push({ id: newId(), name: `P${i + 1}`, color: `#00000${i}` });
  // These tests go by the TV rule: players with 0 or less sit out the Final.
  for (const r of game.rounds) if (r.mode === 'final') r.nonPositive = 'sit';
  const session = newSession(game);
  const [a, b, c] = session.players.map((p) => p.id);
  return { game, session, a, b, c };
}

describe('scoring', () => {
  it('awards and deducts custom amounts to any subset of players', () => {
    const { game, session, a, b, c } = setup();
    applyScore(session, game, [a, b], 350, 'x');
    applyScore(session, game, [c], -125, 'x');
    applyScore(session, game, [], 400, 'nobody');
    expect([score(session, a), score(session, b), score(session, c)]).toEqual([350, 350, -125]);
  });

  it('knows how each player was marked on a clue (since it opened, undone marks left out)', () => {
    const { game, session, a, b, c } = setup();
    applyScore(session, game, [a], 400, 'old', 'q1');
    const since = Date.now() + 1;
    for (const e of session.scoreLog) e.ts = since - 10;
    applyScore(session, game, [a], -400, 'x', 'q1');
    applyScore(session, game, [b], 400, 'x', 'q1');
    applyScore(session, game, [b], -400, 'x', 'q1');
    applyScore(session, game, [c], 400, 'x', 'q1');
    undo(session);
    applyScore(session, game, [c], 400, 'x', 'other');
    for (const e of session.scoreLog) if (e.reason === 'x') e.ts = since;
    expect(clueMarks(session, 'q1', since)).toEqual({ [a]: { right: false, delta: -400 }, [b]: { right: false, delta: 0 } });
  });

  it('clamps deductions at 0 when negative scores are off', () => {
    const { game, session, a } = setup();
    game.settings.allowNegativeScores = false;
    applyScore(session, game, [a], 100, 'x');
    applyScore(session, game, [a], -400, 'x');
    expect(score(session, a)).toBe(0);
    expect(applyScore(session, game, [a], -400, 'x')).toHaveLength(0);
  });

  it('undoes and redoes in order, and a new change clears redo', () => {
    const { game, session, a } = setup();
    applyScore(session, game, [a], 100, 'x');
    applyScore(session, game, [a], 200, 'x');
    undo(session);
    expect(score(session, a)).toBe(100);
    undo(session);
    expect(score(session, a)).toBe(0);
    redo(session);
    expect(score(session, a)).toBe(100);
    applyScore(session, game, [a], 5, 'x');
    expect(redo(session)).toEqual([]);
    expect(score(session, a)).toBe(105);
  });

  it('can toggle one specific log entry', () => {
    const { game, session, a, b } = setup();
    const [ea] = applyScore(session, game, [a], 100, 'x');
    applyScore(session, game, [b], 300, 'x');
    toggleEvent(session, ea.id);
    expect(score(session, a)).toBe(0);
    expect(score(session, b)).toBe(300);
    toggleEvent(session, ea.id);
    expect(score(session, a)).toBe(100);
  });

  it('manual score edits are logged and undoable', () => {
    const { session, a } = setup();
    setScore(session, a, 1234);
    expect(score(session, a)).toBe(1234);
    undo(session);
    expect(score(session, a)).toBe(0);
  });
});

describe('flow', () => {
  it('marks clues used and detects round completion', () => {
    const { game, session } = setup();
    const round = board(game, 0);
    setRowCount(round, 1);
    while (round.categories.length > 2) removeCategory(round, 0);
    round.categories[1].clues[0].empty = true;
    expect(roundComplete(session, game)).toBe(false);
    openClue(session, { round: 0, cat: 0, row: 0 });
    backToBoard(session, game);
    expect(roundComplete(session, game)).toBe(true);
    game.rounds.splice(1); // no Final round
    goToRound(session, game, 1);
    expect(session.phase).toBe('end');
  });

  it('halves or zeroes a Final wager in the reveals, and the points of a player already judged follow', () => {
    const { game, session, a, b } = setup();
    applyScore(session, game, [a], 1000, 'x');
    applyScore(session, game, [b], 400, 'x');
    goToRound(session, game, 1);
    session.final!.wagers[a] = 601;
    session.final!.wagers[b] = 400;
    expect(finalAdjustWager(session, game, a, 'half')).toBe(false); // not in the reveals yet
    finalNext(session, game);
    finalNext(session, game);
    finalNext(session, game);
    expect(finalAdjustWager(session, game, a, 'half')).toBe(true);
    expect(session.final!.wagers[a]).toBe(300);
    session.final!.wagerFrom = { [b]: 'phone' };
    finalAdjustWager(session, game, b, 'half');
    expect([session.final!.wagers[b], session.final!.wagerFrom?.[b]]).toEqual([200, 'phone']);
    session.final!.wagers[b] = 400;
    finalJudge(session, game, a, true);
    finalJudge(session, game, b, false);
    expect([score(session, a), score(session, b)]).toEqual([1300, 0]);
    expect(finalAdjustWager(session, game, b, 'zero')).toBe(true);
    expect(score(session, b)).toBe(400);
    expect(session.final!.results[b]).toBe('wrong');
    expect(finalAdjustWager(session, game, b, 'zero')).toBe(false); // already 0
    expect(finalAdjustWager(session, game, a, 'half')).toBe(true);
    expect(score(session, a)).toBe(1150);
    // Undo puts back the wager and the points it had; redo halves them again.
    logged(session, 'halve', () => void finalAdjustWager(session, game, a, 'half'), game);
    expect([session.final!.wagers[a], score(session, a)]).toEqual([75, 1075]);
    undoAction(session, game);
    expect([session.final!.wagers[a], score(session, a)]).toEqual([150, 1150]);
    redoAction(session, game);
    expect([session.final!.wagers[a], score(session, a)]).toEqual([75, 1075]);
  });

  it('goes through Final Jeopardy with wagers and a per-player reveal', () => {
    const { game, session, a, b, c } = setup();
    applyScore(session, game, [a], 1000, 'x');
    applyScore(session, game, [b], 400, 'x');
    goToRound(session, game, 1);
    expect([session.phase, session.finalStep]).toEqual(['final', 'wagers']);
    // c has $0 and sits out; reveal order is lowest score first.
    expect(session.final!.players).toEqual([a, b]);
    expect(session.final!.order).toEqual([b, a]);
    // Up to their score, or $2,000 if they have less.
    expect([finalWagerCap(session, game, a), finalWagerCap(session, game, b)]).toEqual([2000, 2000]);
    session.final!.wagers[a] = 600;
    session.final!.wagers[b] = 400;
    finalNext(session, game); // question
    finalNext(session, game); // answer
    finalNext(session, game); // reveal
    expect(session.final!.current).toBe(b);
    finalJudge(session, game, b, true);
    finalJudge(session, game, a, false);
    expect([score(session, a), score(session, b)]).toEqual([400, 800]);
    // Re-judging replaces the earlier result instead of stacking.
    finalJudge(session, game, a, true);
    expect(score(session, a)).toBe(1600);
    expect(score(session, c)).toBe(0);
    finalNext(session, game);
    expect(session.phase).toBe('end');
  });

  it('shows a Daily Double’s wager on stage when its question opens only with ⚖ Show the Daily Double wager', () => {
    const { game, session, a } = setup();
    const open = () => {
      session.dd = { stage: 'splash', draft: 300, draftFrom: 'phone' };
      ddShowQuestion(session, game, a, 300);
      return session.dd;
    };
    expect(open()).toMatchObject({ stage: 'question', playerId: a, wager: 300 });
    expect(session.dd?.shown).toBeFalsy();
    game.settings.ddShowWager = true;
    expect(open()).toMatchObject({ stage: 'question', wager: 300, shown: true });
    // (Never on the splash: a phone's wager stays hidden until the question.)
    session.dd = { stage: 'splash', draft: 300, draftFrom: 'phone' };
    expect(session.dd.shown).toBeUndefined();
  });

  it('caps wagers at their score, or $2,000 when they have less (Daily Doubles and the Final alike)', () => {
    const { game, session, a } = setup();
    const caps = (): number[] => [ddCap(session, game, a), finalWagerCap(session, game, a)];
    const at = (n: number): number[] => (setScore(session, a, n), caps());
    expect([at(-500), at(0), at(1500), at(2000), at(3500)]).toEqual([
      [2000, 2000],
      [2000, 2000],
      [2000, 2000],
      [2000, 2000],
      [3500, 3500],
    ]);
    // Not the round's top value any more: the board's $1,000 doesn't come into it.
    expect(game.settings.wagerFloor).toBeUndefined();
    // The game's own floor (another point scale).
    game.settings.wagerFloor = 50;
    expect([at(-500), at(0), at(30), at(80)]).toEqual([
      [50, 50],
      [50, 50],
      [50, 50],
      [80, 80],
    ]);
    // A floor of 0: their score only, and nothing to wager at 0 or less.
    game.settings.wagerFloor = 0;
    expect([at(-500), at(0), at(700)]).toEqual([
      [0, 0],
      [0, 0],
      [700, 700],
    ]);
  });

  it('gives an older game without the setting the $2,000 floor, and drops a broken one', () => {
    const old = jeopardyGame();
    delete old.settings.wagerFloor;
    expect(wagerFloor(migrateGame(JSON.parse(JSON.stringify(old))).settings)).toBe(WAGER_FLOOR);
    expect(WAGER_FLOOR).toBe(2000);
    for (const bad of [-5, 2.5, 'lots', null, Number.NaN]) {
      const g = JSON.parse(JSON.stringify(old));
      g.settings.wagerFloor = bad;
      const fixed = migrateGame(g);
      expect([fixed.settings.wagerFloor, wagerFloor(fixed.settings)]).toEqual([undefined, 2000]);
    }
    const kept = JSON.parse(JSON.stringify(old));
    kept.settings.wagerFloor = 500;
    expect(migrateGame(kept).settings.wagerFloor).toBe(500);
  });

  it('places Daily Doubles at most one per category, skipping empty tiles', () => {
    const { game } = setup();
    const round = board(game, 0);
    round.categories[0].clues.forEach((c) => (c.empty = true));
    let seed = 1;
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    expect(randomizeDailyDoubles(round, 3, rand)).toBe(3);
    const dds = round.categories.map((c) => c.clues.filter((cl) => cl.type === 'dailyDouble').length);
    expect(dds[0]).toBe(0);
    expect(dds.every((n) => n <= 1)).toBe(true);
    expect(dds.reduce((x, y) => x + y)).toBe(3);
  });

  it('puts a Daily Double on a clue with something on it when there is one (a half-built game tried out)', () => {
    const { game } = setup();
    const round = board(game, 0);
    for (const c of round.categories) for (const cl of c.clues) cl.questionSlide.elements = [];
    const written = round.categories[2].clues[1];
    written.questionSlide.elements = [{ id: 'q', kind: 'text', text: 'Hi', x: 0, y: 0, w: 10, h: 10, rotation: 0, opacity: 1 } as never];
    for (let i = 0; i < 5; i++) {
      for (const c of round.categories) for (const cl of c.clues) cl.type = 'standard';
      expect(randomizeDailyDoubles(round, 1, () => i / 5)).toBe(1);
      expect(written.type).toBe('dailyDouble');
    }
    // None written: it still places one.
    written.questionSlide.elements = [];
    written.type = 'standard';
    expect(randomizeDailyDoubles(round, 1, () => 0.5)).toBe(1);
  });

  it('only adds the missing Daily Doubles when keeping the ones placed by hand', () => {
    const { game } = setup();
    const round = board(game, 0);
    const byHand = round.categories[1].clues[0];
    byHand.type = 'dailyDouble';
    expect(randomizeDailyDoubles(round, 3, () => 0.5, { keepExisting: true })).toBe(2);
    expect(byHand.type).toBe('dailyDouble');
    const dds = round.categories.map((c) => c.clues.filter((cl) => cl.type === 'dailyDouble').length);
    expect(dds.reduce((x, y) => x + y)).toBe(3);
    expect(dds[1]).toBe(1);
    // Nothing missing: nothing moves.
    const before = JSON.stringify(round);
    expect(randomizeDailyDoubles(round, 3, () => 0.5, { keepExisting: true })).toBe(0);
    expect(JSON.stringify(round)).toBe(before);
  });

  // [the board, keepExisting (both when they give the same), the seed, the board after, how many were placed]
  it.each<[BoardName, boolean[], number, string, number]>([
    ['empty tiles', [false, true], 1, 'D-.-. .-... --D-. .-...', 2],
    ['empty tiles', [false, true], 2024, '.-.-. D-... --.-. .-D..', 2],
    ['empty tiles', [false, true], 777777, '.-.-. .-... --D-. D-...', 2],
    ['✍ tiles', [false, true], 1, 'e-... --... eDe.. -.DDD', 4],
    ['✍ tiles', [false, true], 2024, 'e-... --... eDe.D -.DD.', 4],
    ['✍ tiles', [false, true], 777777, 'e-... --... e.e.. -DDDD', 4],
    ['hand-placed', [false], 1, 'D.-_. .P._D .Dpq. .PD__', 4],
    ['hand-placed', [false], 2024, 'D.-_. .PD_. .DpD. .P.__', 4],
    ['hand-placed', [false], 777777, '..-_. .P._D DDpq. .PD__', 4],
    ['hand-placed', [true], 1, 'DDd_. .P._. ..pqD .PD__', 2],
    ['hand-placed', [true], 777777, 'D.d_. .PD_. .DpqD .P.__', 2],
    ['wager tiles', [false, true], 1, 'WWw. -W-. WDDD', 3],
    ['Just slides tiles', [false, true], 1, 'SDsD SSD- S..S', 3],
    ['Just slides tiles', [false, true], 2024, 'SDsD SS.- S.DS', 3],
    ['Just slides tiles', [false, true], 777777, 'S.sD SSD- SD.S', 3],
    ['fewer spots than the count', [false, true], 1, '__- DD- _.-', 2],
    ['fewer spots than the count', [false, true], 777777, '__- DD- _.-', 2],
  ])('places Daily Doubles on the same tiles for the same random numbers: %s, keepExisting %j, seed %i', (name, keeps, seed, grid, placed) => {
    // (The last: one random number asked for each one placed, none for a place not found.)
    for (const keep of keeps) expect(scattered(randomizeDailyDoubles, 'dailyDoubleCount')(name, keep, seed)).toEqual([grid, placed, placed]);
  });

  it('a Daily Double ticked No answer, taken off by 🔀 Randomize, leaves a 📽️ Just slides tile no other lands on', () => {
    const { game } = setup();
    const round = board(game, 0);
    round.categories.forEach((c, i) => c.clues.forEach((cl) => (i ? (cl.empty = true) : (cl.noAnswer = true))));
    const older = round.categories[0].clues[0];
    older.type = 'dailyDouble';
    expect(randomizeDailyDoubles(round, 3, () => 0.5)).toBe(0);
    expect(isJustSlides(older)).toBe(true);
  });

  it('runs the round intro steps and detects tied leaders', () => {
    const { game, session, a, b } = setup();
    goToRound(session, game, 0);
    session.phase = 'clue';
    goToRound(session, game, 0);
    expect(session.intro?.stage).toBe('title');
    introNext(session, game);
    expect(session.intro?.stage).toBe('fill');
    introNext(session, game);
    for (let i = 0; i < board(game, 0).categories.length; i++) introNext(session, game);
    expect(session.intro).toBeNull();
    applyScore(session, game, [a, b], 500, 'x');
    expect(tiedLeaders(session).map((p) => p.id)).toEqual([a, b]);
  });
});

describe('reveal / hide', () => {
  it('toggles the answer off again after an accidental reveal', () => {
    const { game, session } = setup();
    openClue(session, { round: 0, cat: 0, row: 0 }, game);
    toggleReveal(session);
    expect(answerShowing(session)).toBe(true);
    toggleReveal(session);
    expect([answerShowing(session), session.phase]).toEqual([false, 'clue']);
  });

  it('hides the final answer by stepping back to the question', () => {
    const { game, session, a } = setup();
    applyScore(session, game, [a], 100, 'x');
    goToRound(session, game, 1);
    finalNext(session, game);
    expect(session.finalStep).toBe('question');
    toggleReveal(session);
    expect(session.finalStep).toBe('answer');
    toggleReveal(session);
    expect(session.finalStep).toBe('question');
  });

  it('names final score events after the renamed final round', () => {
    const { game, session, a } = setup();
    (game.rounds[1] as FinalRound).name = 'Final Brainrot';
    applyScore(session, game, [a], 100, 'x');
    goToRound(session, game, 1);
    session.final!.wagers[a] = 50;
    finalJudge(session, game, a, true);
    finalJudge(session, game, a, false);
    expect(score(session, a)).toBe(50);
    expect(session.scoreLog.filter((e) => !e.undone).at(-1)?.reason).toBe('Final Brainrot');
  });
});

describe('multi-round games', () => {
  it('plays through 3 rounds of different sizes, then Final', () => {
    const game = jeopardyGame();
    game.players.push({ id: 'a', name: 'A', color: '#111111' });
    const sizes: [number, number][] = [
      [6, 5],
      [4, 3],
      [8, 7],
    ];
    game.rounds = [
      ...sizes.map(([cats, rows], i) =>
        newRound(
          `R${i + 1}`,
          cats,
          Array.from({ length: rows }, (_, k) => (k + 1) * 100),
        ),
      ),
      newFinalRound(),
    ];
    const session = newSession(game);
    sizes.forEach(([cats, rows], i) => {
      expect(board(game, i).categories).toHaveLength(cats);
      expect(board(game, i).categories.every((c) => c.clues.length === rows)).toBe(true);
      board(game, i).categories.forEach((c, ci) =>
        c.clues.forEach((_, row) => {
          openClue(session, { round: i, cat: ci, row }, game);
          applyScore(session, game, ['a'], 1, 'x');
          backToBoard(session, game);
        }),
      );
      expect(roundComplete(session, game, i)).toBe(true);
      goToRound(session, game, i + 1);
    });
    expect(session.phase).toBe('final');
    expect(score(session, 'a')).toBe(6 * 5 + 4 * 3 + 8 * 7);
  });
});

describe('ops', () => {
  it('keeps clue counts in sync with row count', () => {
    const game = jeopardyGame();
    const round = board(game, 0);
    setRowCount(round, 7);
    addCategory(round);
    expect(round.values).toEqual([200, 400, 600, 800, 1000, 1200, 1400]);
    expect(round.categories.every((c) => c.clues.length === 7)).toBe(true);
    setRowCount(round, 3);
    expect(round.categories.every((c) => c.clues.length === 3)).toBe(true);
  });
});

describe('undo as one step', () => {
  it('undoes and redoes a whole multi-player award', () => {
    const { game, session, a, b, c } = setup();
    applyScore(session, game, [a], 50, 'earlier');
    applyScore(session, game, [a, b, c], 200, 'x');
    expect(undo(session).map((e) => e.playerId)).toEqual([a, b, c]);
    expect([score(session, a), score(session, b), score(session, c)]).toEqual([50, 0, 0]);
    // Back in the order they happened, as undo gave them.
    expect(redo(session).map((e) => e.playerId)).toEqual([a, b, c]);
    expect([score(session, a), score(session, b), score(session, c)]).toEqual([250, 200, 200]);
    // Two undos take back both steps; one redo brings back only the earlier one.
    undo(session);
    undo(session);
    expect(score(session, a)).toBe(0);
    expect(redo(session).map((e) => e.reason)).toEqual(['earlier']);
  });

  it('a ✍ answer changed after Ctrl+Z took back its ✔ / ✘: Redo never puts that mark back beside it (the rest of its step, yes)', () => {
    const { game, session, a, b } = setup();
    applyScore(session, game, [a], 50, 'earlier', 'c0');
    applyScore(session, game, [a, b], 200, 'x', 'c1');
    undo(session);
    // (Another clue's, or another player's: nothing goes.)
    forgetRedo(session, 'c0', a);
    forgetRedo(session, 'c1', 'nobody');
    expect(session.redoStack).toHaveLength(2);
    forgetRedo(session, 'c1', a);
    expect(redo(session).map((e) => e.playerId)).toEqual([b]);
    expect([score(session, a), score(session, b)]).toEqual([50, 200]);
    // Taken back on its own, nothing is left to redo.
    applyScore(session, game, [a], 100, 'y', 'c2');
    undo(session);
    forgetRedo(session, 'c2', a);
    expect(redo(session)).toEqual([]);
    expect(score(session, a)).toBe(50);
  });

  it('treats a swap as one step', () => {
    const { game, session, a, b } = setup();
    applyScore(session, game, [a], 300, 'x');
    applyAction(session, game, { kind: 'swapScores' }, [b], a, 'Wheel');
    expect([score(session, a), score(session, b)]).toEqual([0, 300]);
    undo(session);
    expect([score(session, a), score(session, b)]).toEqual([300, 0]);
  });

  it('skips events of removed players', () => {
    const { game, session, a, b } = setup();
    applyScore(session, game, [a], 100, 'x');
    applyScore(session, game, [b], 300, 'x');
    removePlayer(session, b);
    expect(undo(session).map((e) => e.playerId)).toEqual([a]);
    expect(score(session, a)).toBe(0);
    expect(undo(session)).toEqual([]);
  });

  it('describes an undone step with points, names and reason', () => {
    const { game, session, a, b } = setup();
    applyScore(session, game, [a, b], 200, 'Memes $200');
    expect(describeStep(session, undo(session), '$')).toBe('+$200 × 2 (P1 & P2) · Memes $200');
    applyScore(session, game, [a], -400, 'Wrong');
    removePlayer(session, a);
    expect(describeStep(session, session.scoreLog.slice(-1), '$')).toBe('−$400 (P1) · Wrong');
  });

  it('toggles a whole step from the log', () => {
    const { game, session, a, b } = setup();
    const [e] = applyScore(session, game, [a, b], 100, 'x');
    toggleStep(session, stepOf(e));
    expect([score(session, a), score(session, b)]).toEqual([0, 0]);
    toggleStep(session, stepOf(e));
    expect([score(session, a), score(session, b)]).toEqual([100, 100]);
  });
});

describe('players mid-game', () => {
  it('removes a player during Final cleanly, and restores their score', () => {
    const { game, session, a, b, c } = setup();
    applyScore(session, game, [a, b, c], 400, 'x');
    session.currentPickerId = c;
    goToRound(session, game, 1);
    session.final!.wagers[c] = 100;
    removePlayer(session, c);
    expect(session.players.map((p) => p.id)).toEqual([a, b]);
    expect(session.final!.players).not.toContain(c);
    expect(session.final!.order).not.toContain(c);
    expect(session.currentPickerId).toBeUndefined();
    expect(score(session, c)).toBe(400);
    restorePlayer(session, c);
    expect(session.players.map((p) => p.id)).toEqual([a, b, c]);
    expect(session.players[2]).not.toHaveProperty('inFinal');
    expect(session.removedPlayers).toEqual([]);
    expect(score(session, c)).toBe(400);
    // Back in the final round, wager and all.
    expect(session.final!.players).toContain(c);
    expect(session.final!.order).toContain(c);
    expect(session.final!.wagers[c]).toBe(100);
  });

  it('restores a player removed during the reveals at the end of the order, result kept', () => {
    const { game, session, a, b, c } = setup();
    applyScore(session, game, [a, b, c], 400, 'x');
    goToRound(session, game, 1);
    for (let i = 0; i < 3; i++) finalNext(session, game);
    const f = session.final!;
    const first = f.order[0];
    f.wagers[first] = 0;
    finalJudge(session, game, first, true);
    removePlayer(session, first);
    restorePlayer(session, first);
    expect(f.order[f.order.length - 1]).toBe(first);
    expect(f.results[first]).toBe('right');
  });

  it('takes a player removed in another round off a Final left during its reveals, which can still finish', () => {
    const { game, session, a, b, c } = setup();
    applyScore(session, game, [a, b, c], 400, 'x');
    goToRound(session, game, 1);
    for (const id of [a, b, c]) finalSetWager(session, id, 50);
    for (let i = 0; i < 3; i++) finalNext(session, game);
    expect(session.finalStep).toBe('reveal');
    finalJudge(session, game, a, true);
    goToRound(session, game, 0);
    removePlayer(session, b);
    goToRound(session, game, 1);
    expect(session.finalStep).toBe('reveal');
    const f = session.final!;
    expect(f.players).toEqual([a, c]);
    expect(f.order).not.toContain(b);
    expect(f.wagers[b]).toBe(50);
    finalJudge(session, game, c, false);
    expect(finalUnjudged(session)).toEqual([]);
    expect(finalRevealNow(session).at).toBe('done');
    // Judging someone who's out gives nothing and logs nothing.
    const logged = session.scoreLog.length;
    expect(finalJudge(session, game, b, true)).toBe(false);
    expect(session.scoreLog.length).toBe(logged);
    expect(f.results[b]).toBeUndefined();
  });

  it('puts a player removed during the reveals and restored in another round back in them, wager and all', () => {
    const { game, session, a, b, c } = setup();
    applyScore(session, game, [a, b, c], 400, 'x');
    goToRound(session, game, 1);
    for (const id of [a, b, c]) finalSetWager(session, id, 50);
    for (let i = 0; i < 3; i++) finalNext(session, game);
    removePlayer(session, b);
    goToRound(session, game, 0);
    restorePlayer(session, b);
    goToRound(session, game, 1);
    const f = session.final!;
    expect(session.finalStep).toBe('reveal');
    expect(f.players).toContain(b);
    expect(f.order.at(-1)).toBe(b);
    expect(f.wagers[b]).toBe(50);
    expect(finalUnjudged(session)).toContain(b);
  });

  it('Undo and Redo, back at the reveals, of a player removed or restored in another round keep the reveals in step', () => {
    const { game, session, a, b, c } = setup();
    applyScore(session, game, [a, b, c], 400, 'x');
    goToRound(session, game, 1);
    for (const id of [a, b, c]) finalSetWager(session, id, 50);
    for (let i = 0; i < 3; i++) finalNext(session, game);
    goToRound(session, game, 0);
    logged(session, 'Removed', () => removePlayer(session, b), game);
    goToRound(session, game, 1);
    expect(session.final!.players).toEqual([a, c]);
    // Undo the removal: back in the reveals.
    undoAction(session, game);
    let f = session.final!;
    expect(session.players.map((p) => p.id)).toContain(b);
    expect([f.players.includes(b), f.order.includes(b), finalUnjudged(session).includes(b)]).toEqual([true, true, true]);
    // Redo it: off them again.
    redoAction(session, game);
    f = session.final!;
    expect(session.players.map((p) => p.id)).not.toContain(b);
    expect([f.players.includes(b), f.order.includes(b)]).toEqual([false, false]);
    // Undo once more: judging them counts, and the reveal finishes with them.
    undoAction(session, game);
    expect(finalJudge(session, game, b, true)).toBe(true);
    expect(score(session, b)).toBe(450);
    for (const id of [a, c]) finalJudge(session, game, id, true);
    expect(finalRevealNow(session).at).toBe('done');
  });

  it('Undo, back at the reveals, of a player restored in another round takes them off the reveals again', () => {
    const { game, session, a, b, c } = setup();
    applyScore(session, game, [a, b, c], 400, 'x');
    goToRound(session, game, 1);
    for (const id of [a, b, c]) finalSetWager(session, id, 50);
    for (let i = 0; i < 3; i++) finalNext(session, game);
    removePlayer(session, b);
    goToRound(session, game, 0);
    logged(session, 'Restored', () => restorePlayer(session, b), game);
    goToRound(session, game, 1);
    expect(session.final!.players).toContain(b);
    undoAction(session, game);
    const f = session.final!;
    expect(session.players.map((p) => p.id)).not.toContain(b);
    expect([f.players.includes(b), f.order.includes(b), finalUnjudged(session).includes(b)]).toEqual([false, false, false]);
    for (const id of [a, c]) finalJudge(session, game, id, true);
    expect(finalRevealNow(session).at).toBe('done');
  });

  it('puts a player removed in another round back in the reveals when restored there', () => {
    const { game, session, a, b, c } = setup();
    applyScore(session, game, [a, b, c], 400, 'x');
    goToRound(session, game, 1);
    for (const id of [a, b, c]) finalSetWager(session, id, 50);
    for (let i = 0; i < 3; i++) finalNext(session, game);
    goToRound(session, game, 0);
    removePlayer(session, b);
    goToRound(session, game, 1);
    expect(session.final!.players).toEqual([a, c]);
    restorePlayer(session, b);
    const f = session.final!;
    expect(f.players).toContain(b);
    expect(f.order.at(-1)).toBe(b);
    expect(finalUnjudged(session)).toContain(b);
  });

  it('leaves the final round alone when restoring a player who was never in it', () => {
    const { game, session, a, b, c } = setup();
    applyScore(session, game, [a, b], 400, 'x');
    goToRound(session, game, 1);
    expect(session.final!.players).toEqual([a, b]);
    removePlayer(session, c);
    restorePlayer(session, c);
    expect(session.final!.players).toEqual([a, b]);
  });
});

describe('the Players dialog in the history', () => {
  it('says what one change did', () => {
    const [ann, bob, cat] = [
      { id: 'a', name: 'Ann', color: '#f00', startScore: 0 },
      { id: 'b', name: 'Bob', color: '#0f0', startScore: 0 },
      { id: 'c', name: 'Cat', color: '#00f', startScore: 0 },
    ];
    const was = { players: [ann, bob] };
    expect(rosterChange(was, { players: [{ ...ann, name: 'Alice' }, bob] })).toBe('Renamed Ann to Alice');
    expect(rosterChange(was, { players: [ann, { ...bob, color: '#ff0' }] })).toBe('New color for Bob');
    expect(rosterChange(was, { players: [bob, ann] })).toBe('Swapped Bob and Ann');
    expect(rosterChange(was, { players: [ann, bob, cat] })).toBe('Added Cat');
    expect(rosterChange(was, { players: [bob], removed: [ann] })).toBe('Removed Ann');
    expect(rosterChange({ players: [bob], removed: [ann] }, { players: [bob, ann] })).toBe('Restored Ann');
    expect(rosterChange(was, { players: [{ ...ann, name: '' }, bob] })).toBe('Renamed Ann to a player');
    expect(rosterChange(was, was)).toBe('Changed the players');
  });
});

describe('host panel rules', () => {
  it('opens the award row everywhere but the Daily Double splash, a Final and the end screen (a slides round too)', () => {
    const { game, session } = setup();
    expect(awardOpen(session)).toBe(true);
    session.phase = 'slides';
    expect(awardOpen(session)).toBe(true);
    session.phase = 'board';
    const ref = { round: 0, cat: 0, row: 0 };
    board(game, 0).categories[0].clues[0].type = 'dailyDouble';
    openClue(session, ref, game);
    expect(awardOpen(session)).toBe(false);
    session.dd!.stage = 'question';
    expect(awardOpen(session)).toBe(true);
    session.phase = 'tiebreaker';
    expect(awardOpen(session)).toBe(true);
    session.phase = 'final';
    session.finalStep = 'wagers';
    expect(awardOpen(session)).toBe(false);
    session.finalStep = 'question';
    expect(awardOpen(session)).toBe(false);
    session.finalStep = 'reveal';
    expect(awardOpen(session)).toBe(false);
    session.phase = 'end';
    expect(awardOpen(session)).toBe(false);
  });

  it('knows when points were given for a clue', () => {
    const { game, session, a } = setup();
    const id = board(game, 0).categories[0].clues[0].id;
    expect(clueScored(session, id)).toBe(false);
    applyScore(session, game, [a], 200, 'x', id);
    expect(clueScored(session, id)).toBe(true);
    undo(session);
    expect(clueScored(session, id)).toBe(false);
    // What a wheel or dice tile's own wheel or dice gave counts for that tile too (not for another).
    const [e] = applyScore(session, game, [a], 100, 'Wheel: Points → +$100');
    expect(clueScored(session, id)).toBe(false);
    e.toolTile = id;
    expect(clueScored(session, id)).toBe(true);
    expect(clueScored(session, board(game, 0).categories[0].clues[1].id)).toBe(false);
    undo(session);
    expect(clueScored(session, id)).toBe(false);
  });

  it('gives tied players the same place', () => {
    const { game, session, a, b, c } = setup();
    applyScore(session, game, [a, b], 850, 'x');
    expect(places(session).map((r) => r.place)).toEqual([1, 1, 3]);
    applyScore(session, game, [c], 900, 'x');
    expect(places(session).map((r) => [r.player.id, r.place])).toEqual([
      [c, 1],
      [a, 2],
      [b, 2],
    ]);
  });

  it('a tiebreaker winner who is no longer first shares their place again', () => {
    const { game, session, a, b, c } = setup();
    applyScore(session, game, [a, b], 1000, 'x');
    session.rollOffWinner = b;
    expect(places(session).map((r) => [r.player.id, r.place])).toEqual([
      [b, 1],
      [a, 2],
      [c, 3],
    ]);
    // A score fixed later puts C ahead of both.
    applyScore(session, game, [c], 1200, 'x');
    expect(places(session).map((r) => [r.player.id, r.place])).toEqual([
      [c, 1],
      [a, 2],
      [b, 2],
    ]);
  });

  it('names image-only categories for the host', () => {
    const { game } = setup();
    const cat = board(game, 0).categories[0];
    cat.title = '';
    cat.image = 'img1';
    expect(clueName(game, { round: 0, cat: 0, row: 1 })).toBe('🖼️ Image category $400');
  });

  it('knows a wheel or dice tile with nothing to ask', () => {
    const { game } = setup();
    const clue = board(game, 0).categories[0].clues[0];
    expect(toolOnlyClue(clue)).toBe(false);
    clue.type = 'dice';
    expect(toolOnlyClue(clue)).toBe(true);
    clue.answerSlide.background.image = 'img1';
    expect(toolOnlyClue(clue)).toBe(false);
    clue.answerSlide.background.image = undefined;
    clue.questionSlide = textSlide('Roll, then answer this');
    expect([toolOnlyClue(clue), blankSlide(clue.questionSlide), blankSlide(clue.answerSlide)]).toEqual([false, false, true]);
  });

  it('writes tile values like every other amount the host sees', () => {
    const { game } = setup();
    board(game, 0).categories[0].title = 'Memes';
    expect(clueName(game, { round: 0, cat: 0, row: 4 })).toBe(`Memes $${(1000).toLocaleString()}`);
  });
});

describe('🙈 a tile whose value is hidden in play: its names', () => {
  const ref = { round: 0, cat: 0, row: 2 };
  function hiddenTile(face?: string) {
    const { game, session, a } = setup();
    const cat = board(game, 0).categories[0];
    cat.title = 'Memes';
    const clue = cat.clues[2];
    Object.assign(clue, { value: 777, hideValue: true, ...(face !== undefined && { tileFace: { text: face } }) });
    return { game, session, a, clue };
  }

  it('its hidden name has its Tile shows words, cut at 24 characters, or “?” and its row', () => {
    const name = (face?: string) => {
      const { game, clue } = hiddenTile(face);
      return [valueWords(clue), clueNameHidden(game, ref)];
    };
    expect(name()).toEqual(['?', 'Memes ? (row 3)']);
    expect(name('  ')).toEqual(['?', 'Memes ? (row 3)']);
    expect(name(' Mystery\nbox ')).toEqual(['Mystery box', 'Memes Mystery box']);
    const long = 'A value so secret nobody may ever hear it';
    expect(name(long)).toEqual([long, 'Memes A value so secret nobod…']);
    expect([...'A value so secret nobod…']).toHaveLength(24);
  });

  it('viewers hear the hidden one until it’s shown or points count; the panel the true one with the audience window open', () => {
    const { game, session, a, clue } = hiddenTile('Mystery');
    const names = () => [clueNameSeen(game, session, ref), clueNameHere(game, session, ref, false), clueNameHere(game, session, ref, true)];
    expect(clueName(game, ref)).toBe('Memes $777');
    expect(names()).toEqual(['Memes Mystery', 'Memes Mystery', 'Memes $777']);
    session.reveals = { [`value:${game.rounds[0].id}/${clue.id}`]: true };
    expect(names()).toEqual(['Memes $777', 'Memes $777', 'Memes $777']);
    session.reveals = undefined;
    applyScore(session, game, [a], 777, 'x', clue.id);
    expect(names()[0]).toBe('Memes $777');
    undo(session);
    expect(names()[0]).toBe('Memes Mystery');
    // A tile not ticked: the words stay on its face, and it's named by its value, as ever.
    clue.hideValue = undefined;
    expect(names()).toEqual(['Memes $777', 'Memes $777', 'Memes $777']);
  });

  it('points taken back leave ↷ Redo and the Undid toast without its value; a wager is said, as it isn’t the value', () => {
    const { game, session, a, clue } = hiddenTile();
    const [e] = applyScore(session, game, [a], 777, 'Jeopardy! · Memes $777', clue.id);
    const text = () => undoneText(session, game, [e], describeStep(session, [e], '$', true, game));
    expect(text()).toBe('+$777 (P1) · Jeopardy! · Memes $777');
    undo(session);
    expect(text()).toBe('+? (P1) · Jeopardy! · Memes ? (row 3)');
    Object.assign(e, { delta: -777, right: false });
    expect(text()).toBe('−? (P1) · Jeopardy! · Memes ? (row 3)');
    // (Edited since: the reason has the tile's older value.)
    clue.value = 888;
    expect(text()).toBe('−? (P1) · Memes ? (row 3)');
    Object.assign(clue, { value: 777, type: 'dailyDouble' });
    e.delta = -500;
    expect(text()).toBe('−$500 (P1) · Jeopardy! · Memes ? (row 3)');
    // Another tile's, and the host's own points, are said as ever.
    clue.hideValue = undefined;
    expect(text()).toBe('−$500 (P1) · Jeopardy! · Memes $777');
    e.clueId = undefined;
    expect(text()).toBe('−$500 (P1) · Jeopardy! · Memes $777');
  });

  it('a “$” in the category or the Tile shows words is said as it is once the points are taken back', () => {
    for (const face of ['$$$', '$&']) {
      const { game, session, a, clue } = hiddenTile(face);
      board(game, 0).categories[ref.cat].title = 'Ca$$h';
      const [e] = applyScore(session, game, [a], 777, 'Jeopardy! · Ca$$h $777', clue.id);
      const text = () => undoneText(session, game, [e], describeStep(session, [e], '$', true, game));
      undo(session);
      expect(text()).toBe(`+? (P1) · Jeopardy! · Ca$$h ${face}`);
      clue.type = 'dailyDouble';
      e.delta = 500;
      expect(text()).toBe(`+$500 (P1) · Jeopardy! · Ca$$h ${face}`);
    }
  });

  it('a step about it has quiet words by the tick alone, whether its value shows now or not', () => {
    const { game, session, clue } = hiddenTile();
    const say = () => clueSaid(game, ref, (name) => `${name} closed`);
    expect(say()).toEqual(['Memes $777 closed', 'Memes ? (row 3) closed']);
    session.reveals = { [`value:${game.rounds[0].id}/${clue.id}`]: true };
    expect(say()).toEqual(['Memes $777 closed', 'Memes ? (row 3) closed']);
    clue.hideValue = undefined;
    expect(say()).toEqual(['Memes $777 closed']);
  });
});

describe('closing and reopening tiles', () => {
  it('can close a clue without using it, and put a used tile back', () => {
    const { game, session } = setup();
    const id = board(game, 0).categories[0].clues[0].id;
    openClue(session, { round: 0, cat: 0, row: 0 }, game);
    expect(backToBoard(session, game, { markUsed: false })).toBeNull();
    expect(session.used[id]).toBeUndefined();
    openClue(session, { round: 0, cat: 0, row: 0 }, game);
    expect(backToBoard(session, game)).toBe(id);
    expect([session.used[id], session.lastClosed]).toEqual([true, id]);
    expect(usedTiles(session, game).map((t) => t.id)).toEqual([id]);
    expect(toggleUsed(session, id)).toBe(false);
    expect([session.used[id], session.lastClosed]).toEqual([undefined, null]);
    expect(toggleUsed(session, id)).toBe(true);
    expect(findClueRef(game, id)).toEqual({ round: 0, cat: 0, row: 0 });
  });

  it('a tile marked as played is the last one changed: the quick ↶ Reopen names it', () => {
    const { game, session } = setup();
    const [a, b] = board(game, 0).categories.map((c) => c.clues[0].id);
    openClue(session, { round: 0, cat: 0, row: 0 }, game);
    backToBoard(session, game);
    expect(session.lastClosed).toBe(a);
    toggleUsed(session, b);
    expect(session.lastClosed).toBe(b);
  });
});

describe('round navigation', () => {
  function twoRounds() {
    const s = setup();
    s.game.rounds.splice(1, 0, newRound('Double', 2, [400, 800]));
    startIntro(s.session, s.game);
    return s;
  }

  it('never replays an intro when going back or returning', () => {
    const { game, session } = twoRounds();
    expect(session.intro?.stage).toBe('title');
    goToRound(session, game, 1);
    expect(session.intro?.stage).toBe('title');
    goToRound(session, game, 0);
    expect(session.intro).toBeNull();
    goToRound(session, game, 1);
    expect(session.intro).toBeNull();
  });

  it('plays the intro of a round first reached backwards (Go to round past it, then back)', () => {
    const { game, session } = twoRounds();
    goToRound(session, game, 2);
    goToRound(session, game, 1);
    expect([session.phase, session.intro?.stage]).toEqual(['board', 'title']);
    goToRound(session, game, 0);
    expect(session.intro).toBeNull();
  });

  it('a game saved before rounds reached backwards were kept: the rounds clearly on screen count as shown', () => {
    const { game, session, a } = twoRounds();
    goToRound(session, game, 2);
    goToRound(session, game, 1);
    applyScore(session, game, [a], 400, 'x');
    session.used[(game.rounds[1] as BoardRound).categories[0].clues[0].id] = true;
    goToRound(session, game, 2);
    // (Saved then: Double Jeopardy!, reached backwards, wasn't kept as shown.)
    session.introducedRounds = [0, 2];
    migrateSession(session, game);
    expect(session.introducedRounds).toEqual([0, 2, 1]);
    goToRound(session, game, 1);
    expect(session.intro).toBeNull();
    // Nothing on screen there: a round still counts as never shown.
    const fresh = twoRounds();
    goToRound(fresh.session, fresh.game, 2);
    fresh.session.introducedRounds = [0, 2];
    migrateSession(fresh.session, fresh.game);
    expect(fresh.session.introducedRounds).toEqual([0, 2]);
  });

  it('puts right a saved game’s stage items, uncovered and unlocked items, and changed slides', () => {
    const game = jeopardyGame();
    const session = newSession(game);
    Object.assign(session, {
      stageItems: {
        k: {},
        board: [
          { id: 'a', kind: 'text', text: 'Hi', x: null, y: 5, w: 100, h: 50, rotation: 0, opacity: 1, zIndex: 1, cover: { look: 'nope' } },
          'x',
          { kind: 'image' },
        ],
      },
      uncovered: { a: true, b: 1 },
      looseEls: 'all',
      liveSlides: 'q:x',
    });
    migrateSession(session, game);
    expect(Object.keys(session.stageItems!)).toEqual(['board']);
    const [el] = session.stageItems!.board;
    expect(session.stageItems!.board).toHaveLength(1);
    expect(el).toMatchObject({ id: 'a', x: 0, y: 5, cover: { look: 'card' } });
    // (Uncovered items are the record's now: Session.reveals.)
    expect(session.uncovered).toBeUndefined();
    expect(session.reveals).toEqual({ 'item:a': true });
    expect(session.looseEls).toBeUndefined();
    expect(session.liveSlides).toBeUndefined();
    session.liveSlides = ['a', 'a', 3 as unknown as string, 'b'];
    migrateSession(session, game);
    expect(session.liveSlides).toEqual(['a', 'b']);
  });

  it('counts a Final as reached once its category was on stream: never from its title card, nor after backing out of it', () => {
    const { game, session } = twoRounds();
    const id = game.rounds[2].id;
    goToRound(session, game, 2);
    expect([session.phase, session.intro?.stage, finalReached(session, id)]).toEqual(['final', 'title', false]);
    // ◀ Prev round from its title card: its category was never up.
    goToRound(session, game, 1);
    expect([session.finals?.[id]?.titleOnly, finalReached(session, id)]).toEqual([true, false]);
    // Back to it: no title card this time, its wager screen (the category) is up.
    goToRound(session, game, 2);
    expect([session.intro, finalReached(session, id)]).toEqual([null, true]);
    goToRound(session, game, 1);
    expect([session.finals?.[id]?.titleOnly, finalReached(session, id)]).toEqual([undefined, true]);
    // Its title card gone (N): reached, and still once the game is over.
    const fresh = twoRounds();
    const fid = fresh.game.rounds[2].id;
    goToRound(fresh.session, fresh.game, 2);
    introNext(fresh.session, fresh.game);
    expect(finalReached(fresh.session, fid)).toBe(true);
    goToRound(fresh.session, fresh.game, 3);
    expect([fresh.session.phase, finalReached(fresh.session, fid)]).toEqual(['end', true]);
  });

  it('goes back from Final to the board and returns with the wagers kept', () => {
    const { game, session, a, b } = twoRounds();
    goToRound(session, game, 1);
    applyScore(session, game, [a, b], 500, 'x');
    goToRound(session, game, 2);
    session.final!.wagers[a] = 300;
    goToRound(session, game, 1); // the host's "◀ Back" from the Final: the round before it
    expect([session.phase, session.currentRound, session.intro]).toEqual(['board', 1, null]);
    expect(session.final!.wagers[a]).toBe(300);
    goToRound(session, game, 2);
    expect([session.phase, session.finalStep]).toEqual(['final', 'wagers']);
    expect(session.final!.wagers[a]).toBe(300);
    expect(session.final!.players).toEqual([a, b]);
  });
});

describe('final reveal with N', () => {
  it('shows wagers and moves the spotlight, but never ends the game', () => {
    const { game, session, a, b, c } = setup();
    applyScore(session, game, [a], 300, 'x');
    applyScore(session, game, [b], 200, 'x');
    applyScore(session, game, [c], 100, 'x');
    goToRound(session, game, 1);
    for (let i = 0; i < 3; i++) finalNext(session, game);
    const f = session.final!;
    for (const id of f.players) f.wagers[id] = 0;
    expect(f.current).toBe(c);
    expect(finalAdvance(session)).toBe('shown');
    expect(f.shown[c]).toBe(true);
    finalJudge(session, game, c, true);
    expect(finalAdvance(session)).toBe('next');
    expect(f.current).toBe(b);
    // Pressing on without judging skips ahead; the last player left waits to be judged.
    expect(finalAdvance(session)).toBe('shown');
    expect(finalAdvance(session)).toBe('next');
    expect(f.current).toBe(a);
    finalJudge(session, game, a, false);
    expect(finalUnjudged(session)).toEqual([b]);
    expect(finalAdvance(session)).toBe('next');
    expect(f.current).toBe(b);
    expect(finalAdvance(session)).toBe('waiting');
    finalJudge(session, game, b, true);
    expect(finalAdvance(session)).toBe('done');
    expect(session.phase).toBe('final');
  });

  it('says what N does next, as finalAdvance would do it: the answer, the wager, the verdict, the next one, done', () => {
    const { game, session, a, b, c } = setup();
    applyScore(session, game, [a], 300, 'x');
    applyScore(session, game, [b], 200, 'x');
    applyScore(session, game, [c], 100, 'x');
    goToRound(session, game, 1);
    for (let i = 0; i < 3; i++) finalNext(session, game);
    const f = session.final!;
    f.wagers[a] = 100;
    f.wagers[b] = 50;
    f.answers = { [c]: { text: 'Paris', n: 1 } };
    // C is spotlit first (lowest score): their typed answer, then their verdict (no wager: typed in their row first).
    expect(finalRevealNow(session)).toEqual({ at: 'answer', id: c, last: false });
    finalAdvance(session);
    expect(finalRevealNow(session)).toEqual({ at: 'wager', id: c, last: false });
    f.wagers[c] = 0;
    expect(finalRevealNow(session)).toEqual({ at: 'judge', id: c, last: false });
    finalJudge(session, game, c, true);
    expect(finalRevealNow(session)).toEqual({ at: 'next', id: c });
    finalAdvance(session);
    expect(finalRevealNow(session)).toEqual({ at: 'wager', id: b, last: false });
    finalJudge(session, game, a, false);
    finalAdvance(session);
    // The last one left: their verdict ends the reveals.
    expect(finalRevealNow(session)).toEqual({ at: 'judge', id: b, last: true });
    finalJudge(session, game, b, true);
    expect(finalRevealNow(session)).toEqual({ at: 'done', id: b });
  });

  it('goes back one player with Shift+N, their wager as it was', () => {
    const { game, session, a, b, c } = setup();
    applyScore(session, game, [a], 300, 'x');
    applyScore(session, game, [b], 200, 'x');
    applyScore(session, game, [c], 100, 'x');
    goToRound(session, game, 1);
    for (let i = 0; i < 3; i++) finalNext(session, game);
    const f = session.final!;
    expect(f.order).toEqual([c, b, a]);
    expect(finalBack(session)).toBe(false); // the first one has nobody before them
    finalAdvance(session);
    finalAdvance(session);
    expect(f.current).toBe(b);
    expect(finalBack(session)).toBe(true);
    expect([f.current, f.shown[c], f.shown[b]]).toEqual([c, true, undefined]);
  });

  it('goes back from the end screen to the reveals', () => {
    const { game, session, a } = setup();
    applyScore(session, game, [a], 300, 'x');
    goToRound(session, game, 1);
    for (let i = 0; i < 3; i++) finalNext(session, game);
    session.final!.wagers[a] = 0;
    finalJudge(session, game, a, true);
    finalNext(session, game);
    expect(session.phase).toBe('end');
    backToLastRound(session, game);
    expect([session.phase, session.finalStep, session.final?.results[a]]).toEqual(['final', 'reveal', 'right']);
  });

  it('keeps everyone in the reveals when going back, even players the Final took to $0', () => {
    const { game, session, a, b } = setup(2);
    applyScore(session, game, [a], 1000, 'x');
    applyScore(session, game, [b], 600, 'x');
    goToRound(session, game, 1);
    session.final!.wagers[a] = 1000;
    session.final!.wagers[b] = 0;
    for (let i = 0; i < 3; i++) finalNext(session, game);
    finalJudge(session, game, a, false);
    finalJudge(session, game, b, true);
    const { players, order, results } = structuredClone(session.final!);
    finalNext(session, game);
    expect([session.phase, score(session, a)]).toEqual(['end', 0]);
    backToLastRound(session, game);
    expect([session.finalStep, session.final!.players, session.final!.order, session.final!.results]).toEqual(['reveal', players, order, results]);
  });

  it('back from another round mid-reveals: the reveals again (not the wagers), every time', () => {
    const { game, session, a, b } = setup(2);
    applyScore(session, game, [a], 1000, 'x');
    applyScore(session, game, [b], 600, 'x');
    goToRound(session, game, 1);
    session.final!.wagers[a] = 1000;
    session.final!.wagers[b] = 0;
    for (let i = 0; i < 3; i++) finalNext(session, game);
    finalJudge(session, game, a, false);
    const { players, results } = structuredClone(session.final!);
    for (let trip = 0; trip < 2; trip++) {
      goToRound(session, game, 0);
      goToRound(session, game, 1);
      expect([session.finalStep, session.final!.players, session.final!.results]).toEqual(['reveal', players, results]);
    }
  });
});

describe('final wagers', () => {
  it('knows who is still missing a wager and who is over the max', () => {
    const { game, session, a, b } = setup();
    applyScore(session, game, [a], 1000, 'x');
    applyScore(session, game, [b], 400, 'x');
    goToRound(session, game, 1);
    session.final!.wagers[a] = 600;
    expect(finalWagerProblems(session, game)).toEqual({ missing: [b], over: [], whole: [] });
    expect(finalWagersOk(session, game)).toBe(false);
    // b has $400: up to $2,000.
    session.final!.wagers[b] = 2000;
    expect(finalWagersOk(session, game)).toBe(true);
    session.final!.wagers[b] = 2001;
    expect(finalWagerProblems(session, game)).toEqual({ missing: [], over: [b], whole: [] });
    expect([finalWagersOk(session, game), finalWagersOk(session, game, true)]).toEqual([false, true]);
    session.final!.wagers[b] = 0;
    expect(finalWagersOk(session, game)).toBe(true);
  });

  it('takes whole wagers only', () => {
    const { game, session, a, b } = setup();
    applyScore(session, game, [a, b], 1000, 'x');
    goToRound(session, game, 1);
    Object.assign(session.final!.wagers, { [a]: 100.5, [b]: 0 });
    expect(finalWagerProblems(session, game)).toEqual({ missing: [], over: [], whole: [a] });
    expect(finalWagersOk(session, game, true)).toBe(false);
    session.final!.wagers[a] = 100;
    expect(finalWagersOk(session, game)).toBe(true);
  });

  it('checks a wager typed during the reveals against the max, unless the limits are ignored', () => {
    const { game, session, a } = setup();
    applyScore(session, game, [a], 500, 'x');
    goToRound(session, game, 1);
    // $500: up to $2,000.
    expect([2000, 2001, 2.5, -1].map((v) => finalWagerRefused(session, game, a, v))).toEqual(['', 'over', 'whole', 'whole']);
    expect(finalWagerRefused(session, game, a, 9000, true)).toBe('');
    // Over $2,000: up to their whole score.
    setScore(session, a, 3500);
    expect([3500, 3501].map((v) => finalWagerRefused(session, game, a, v))).toEqual(['', 'over']);
    expect([3501, 2.5].map((v) => finalWagerRefused(session, game, a, v, true))).toEqual(['', 'whole']);
  });

  it('keeps who the host sat out or let in when the Final is left and come back to', () => {
    const { game, session, a, b, c } = setup();
    applyScore(session, game, [a], 1000, 'x');
    applyScore(session, game, [b], 400, 'x');
    goToRound(session, game, 1);
    expect(session.final!.players).toEqual([a, b]);
    finalChoose(session, game, a, false);
    goToRound(session, game, 0);
    // c is new to the Final: they play now their score lets them.
    applyScore(session, game, [c], 200, 'x');
    goToRound(session, game, 1);
    expect(session.final!.players).toEqual([b, c]);
    expect(session.final!.order).toEqual([c, b]);
    // A player let in at $0 stays in too.
    applyScore(session, game, [c], -200, 'x');
    finalChoose(session, game, c, true);
    goToRound(session, game, 0);
    goToRound(session, game, 1);
    expect(session.final!.players).toEqual([b, c]);
  });

  it('a player ticked back in goes to their place in the reveal order', () => {
    const { game, session, a, b, c } = setup();
    applyScore(session, game, [a], 300, 'x');
    applyScore(session, game, [b], 200, 'x');
    applyScore(session, game, [c], 100, 'x');
    goToRound(session, game, 1);
    finalChoose(session, game, b, false);
    finalChoose(session, game, b, true);
    expect(session.final!.order).toEqual([c, b, a]);
  });

  it('goes straight on when nobody plays the Final', () => {
    const { game, session, a } = setup();
    applyScore(session, game, [a], 300, 'x');
    goToRound(session, game, 1);
    finalChoose(session, game, a, false);
    finalNext(session, game);
    expect(session.phase).toBe(game.rounds.length > 2 ? 'board' : 'end');
  });

  it('lets players with 0 or less play a Final that goes by ⚖ Game rules (a new one), the Classic Final off', () => {
    const { game, session, a, b, c } = setup();
    for (const r of game.rounds) if (r.mode === 'final') r.nonPositive = newFinalRound().nonPositive;
    applyScore(session, game, [a], 1000, 'x');
    applyScore(session, game, [b], -200, 'x');
    goToRound(session, game, 1);
    expect([...session.final!.players].sort()).toEqual([a, b, c].sort());
  });

  it('fills in nothing for players at 0 or less: they can wager up to $2,000', () => {
    const { game, session, a, b, c } = setup();
    for (const r of game.rounds) if (r.mode === 'final') r.nonPositive = 'play';
    applyScore(session, game, [a], 1000, 'x');
    applyScore(session, game, [b], -200, 'x');
    goToRound(session, game, 1);
    expect(session.final!.wagers).toEqual({});
    Object.assign(session.final!.wagers, { [a]: 1000, [b]: 2000, [c]: 1500 });
    expect(finalWagersOk(session, game)).toBe(true);
    session.final!.wagers[b] = 2500;
    expect([finalWagerProblems(session, game).over, finalWagersOk(session, game, true)]).toEqual([[b], true]);
  });

  it('fills in a wager of 0 for players who have nothing to wager (a game whose wagers go up to their score only)', () => {
    const { game, session, a, b, c } = setup();
    game.settings.wagerFloor = 0;
    for (const r of game.rounds) if (r.mode === 'final') r.nonPositive = 'play';
    applyScore(session, game, [a], 1000, 'x');
    applyScore(session, game, [b], -200, 'x');
    goToRound(session, game, 1);
    expect(session.final!.wagers).toEqual({ [b]: 0, [c]: 0 });
    expect(finalWagerProblems(session, game)).toEqual({ missing: [a], over: [], whole: [] });
    session.final!.wagers[a] = 1000;
    expect(finalWagersOk(session, game)).toBe(true);
    // Ignoring the limits, the host can still type more for them.
    session.final!.wagers[c] = 300;
    expect([finalWagersOk(session, game), finalWagersOk(session, game, true)]).toEqual([false, true]);
  });

  it('leaves a wager that is already in (typed before going back to the round before)', () => {
    const { game, session, a, b } = setup();
    for (const r of game.rounds) if (r.mode === 'final') r.nonPositive = 'play';
    applyScore(session, game, [a], 1000, 'x');
    goToRound(session, game, 1);
    session.final!.wagers[b] = 50;
    finalNext(session, game);
    expect(session.final!.wagers[b]).toBe(50);
  });

  it('drops a filled-in 0 when the player has something to wager after going back a round; keeps who sent a wager', () => {
    const { game, session, a, b, c } = setup();
    game.settings.wagerFloor = 0;
    for (const r of game.rounds) if (r.mode === 'final') r.nonPositive = 'play';
    applyScore(session, game, [a], 1000, 'x');
    goToRound(session, game, 1);
    expect(session.final!.wagers[b]).toBe(0);
    finalSetWager(session, c, 0);
    finalSetWager(session, a, 300, 'phone', 'Al');
    // Back to the round before: b gets points, then the Final again.
    goToRound(session, game, 0);
    applyScore(session, game, [b], 400, 'x');
    goToRound(session, game, 1);
    expect(session.final!.wagers[b]).toBeUndefined();
    // (A 0 the host typed stays; so does who on the team sent theirs.)
    expect(session.final!.wagers[c]).toBe(0);
    expect(wagerSentBy(session.final, a)).toBe('Al');
  });

  it('takes the wagers as soon as the Final starts: no step before them', () => {
    const { game, session, a, b } = setup();
    applyScore(session, game, [a, b], 500, 'x');
    goToRound(session, game, 1);
    expect(session.finalStep).toBe('wagers');
    Object.assign(session.final!.wagers, { [a]: 100, [b]: 200 });
    finalNext(session, game);
    expect(session.finalStep).toBe('question');
  });

  it('takes in a player added on the wager screen if their score lets them play (not one the host ticked out)', () => {
    const { game, session, a, b, c } = setup();
    for (const r of game.rounds) if (r.mode === 'final') r.nonPositive = 'play';
    applyScore(session, game, [a], 500, 'x');
    goToRound(session, game, 1);
    finalChoose(session, game, c, false);
    const d = newId();
    session.players.push({ id: d, name: 'P4', color: '#000004', startScore: 0 });
    finalTakeNewcomers(session, game, game.rounds[1] as FinalRound, [c, d]);
    expect(session.final!.players).toEqual([a, b, d]);
    // (At $0 they can wager up to $2,000: nothing is filled in.)
    expect([session.final!.wagers[d], session.final!.wagerFrom?.[d], finalWagerCap(session, game, d)]).toEqual([undefined, undefined, 2000]);
    expect(session.final!.order.indexOf(d)).toBeLessThan(session.final!.order.indexOf(a));
    // Under the TV rule a newcomer at $0 sits out; nobody comes in once the question is up.
    (game.rounds[1] as FinalRound).nonPositive = 'sit';
    const e = newId();
    session.players.push({ id: e, name: 'P5', color: '#000005', startScore: 0 });
    finalTakeNewcomers(session, game, game.rounds[1] as FinalRound, [e]);
    expect(session.final!.players).toEqual([a, b, d]);
    applyScore(session, game, [e], 100, 'x');
    session.finalStep = 'question';
    finalTakeNewcomers(session, game, game.rounds[1] as FinalRound, [e]);
    expect(session.final!.players).toEqual([a, b, d]);
  });

  it('takes in only the players added by the change, not one whose score lets them play since', () => {
    const { game, session, a, b, c } = setup();
    applyScore(session, game, [a, b], 500, 'x');
    goToRound(session, game, 1);
    // P3 ($0) sits out under the TV rule; a score set on the wager screen doesn't bring them in by itself…
    expect(session.final!.players).toEqual([a, b]);
    applyScore(session, game, [c], 300, 'x');
    // …nor does a later change that adds someone else (a rename, a newcomer).
    const d = newId();
    session.players.push({ id: d, name: 'P4', color: '#000004', startScore: 0 });
    finalTakeNewcomers(session, game, game.rounds[1] as FinalRound, [d]);
    finalTakeNewcomers(session, game, game.rounds[1] as FinalRound, []);
    expect(session.final!.players).toEqual([a, b]);
  });

  it('a player at $0 ticked in on the wager screen can wager up to $2,000 (0 filled in when the game says up to their score)', () => {
    const { game, session, a, c } = setup();
    applyScore(session, game, [a], 500, 'x');
    goToRound(session, game, 1);
    expect(session.final!.players).toEqual([a]);
    finalChoose(session, game, c, true);
    expect([session.final!.wagers[c], finalWagerCap(session, game, c)]).toEqual([undefined, 2000]);
    finalSetWager(session, c, 2000);
    expect(finalWagerRefused(session, game, c, 2000)).toBe('');
    finalChoose(session, game, c, false);
    session.final!.wagers = {};
    game.settings.wagerFloor = 0;
    finalChoose(session, game, c, true);
    expect(session.final!.wagers[c]).toBe(0);
  });

  it('reads a session saved on the old category step as the wager screen', () => {
    const { game, session, a, c } = setup();
    game.settings.wagerFloor = 0;
    for (const r of game.rounds) if (r.mode === 'final') r.nonPositive = 'play';
    applyScore(session, game, [a], 500, 'x');
    goToRound(session, game, 1);
    session.final!.wagers = {};
    (session as { finalStep?: string }).finalStep = 'category';
    migrateSession(session, game);
    expect([session.finalStep, session.final!.wagers[c]]).toEqual(['wagers', 0]);
    // An undo that puts the old step back: N goes on from the wager screen, never into a step that's gone.
    (session as { finalStep?: string }).finalStep = 'category';
    session.final!.wagers[a] = 100;
    finalNext(session, game);
    expect(session.finalStep).toBe('question');
    (session as { finalStep?: string }).finalStep = 'category';
    finalStepFix(session, game);
    expect(session.finalStep).toBe('wagers');
  });

  it('marks a wager sent from a phone, and the host’s change makes it the host’s', () => {
    const { game, session, a, b } = setup();
    applyScore(session, game, [a, b], 500, 'x');
    goToRound(session, game, 1);
    finalSetWager(session, a, 300, 'phone');
    expect([session.final!.wagers[a], wagerFromPhone(session.final, a), wagerFromPhone(session.final, b)]).toEqual([300, true, false]);
    expect(finalWagerEditable(session, a)).toBe(true);
    finalSetWager(session, a, 250);
    expect([session.final!.wagers[a], wagerFromPhone(session.final, a)]).toEqual([250, false]);
    finalSetWager(session, b, undefined);
    expect(b in session.final!.wagers).toBe(false);
  });

  it('a wager is at most what reads on screen (a fraction is kept, to be refused as not whole)', () => {
    const { game, session, a, b } = setup();
    applyScore(session, game, [a, b], 500, 'x');
    goToRound(session, game, 1);
    finalSetWager(session, a, 1e20);
    finalSetWager(session, b, 2.5);
    expect([session.final!.wagers[a], session.final!.wagers[b]]).toEqual([MAX_POINTS, 2.5]);
    expect(finalWagerProblems(session, game, true).whole).toEqual([b]);
  });

  it('teams: says who sent a wager from their phone, until the host changes it', () => {
    const { game, session, a } = setup();
    applyScore(session, game, [a], 500, 'x');
    goToRound(session, game, 1);
    finalSetWager(session, a, 300, 'phone', 'Al');
    expect(wagerSentBy(session.final, a)).toBe('Al');
    finalSetWager(session, a, 200, 'phone');
    expect(wagerSentBy(session.final, a)).toBe('');
    finalSetWager(session, a, 250, 'phone', 'Al');
    finalSetWager(session, a, 250);
    expect([wagerSentBy(session.final, a), wagerFromPhone(session.final, a)]).toEqual(['', false]);
  });

  it('viewers get no wager that is not on screen yet', () => {
    const { game, session, a, b, c } = setup();
    applyScore(session, game, [a, b, c], 500, 'x');
    goToRound(session, game, 1);
    finalSetWager(session, a, 300, 'phone', 'Al');
    finalSetWager(session, b, 222);
    const v = forViewers(session);
    // In (a ✔ on the plate) but not how much.
    expect(v.final!.wagers).toEqual({ [a]: 0, [b]: 0 });
    expect(v.final!.wagerFrom).toBeUndefined();
    expect(v.final!.wagerBy).toBeUndefined();
    expect(session.final!.wagers[a]).toBe(300);
    finalNext(session, game);
    finalNext(session, game);
    finalNext(session, game);
    finalShow(session, a);
    expect(forViewers(session).final!.wagers).toEqual({ [a]: 300, [b]: 0 });
    // A Daily Double's wager: not the host's box, not the wager until it's shown.
    const dd = forViewers({ dd: { stage: 'question' as const, playerId: a, wager: 900, draft: 900, draftFrom: 'phone' as const, draftBy: 'Al' } }).dd;
    expect(dd).toEqual({ stage: 'question', playerId: a });
    expect(forViewers({ dd: { stage: 'question' as const, playerId: a, wager: 900, shown: true } }).dd).toEqual({
      stage: 'question',
      playerId: a,
      wager: 900,
      shown: true,
    });
  });

  it('keeps a wager editable until it is shown or judged', () => {
    const { game, session, a, b } = setup();
    applyScore(session, game, [a, b], 500, 'x');
    goToRound(session, game, 1);
    Object.assign(session.final!.wagers, { [a]: 100, [b]: 200 });
    finalNext(session, game); // question
    expect(finalWagerEditable(session, a)).toBe(false);
    finalNext(session, game); // answer
    finalNext(session, game); // reveals
    expect([finalWagerEditable(session, a), finalWagerEditable(session, b)]).toEqual([true, true]);
    finalShow(session, a);
    finalJudge(session, game, b, true);
    expect([finalWagerEditable(session, a), finalWagerEditable(session, b)]).toEqual([false, false]);
  });

  it('a player shown in the reveals with no wager yet (put back in late) can still have one typed', () => {
    const { game, session, a, b } = setup();
    applyScore(session, game, [a, b], 500, 'x');
    goToRound(session, game, 1);
    session.final!.wagers[b] = 200;
    for (let i = 0; i < 3; i++) finalNext(session, game);
    finalShow(session, a);
    expect(finalWagerEditable(session, a)).toBe(true);
    finalSetWager(session, a, 100);
    expect(finalWagerEditable(session, a)).toBe(false);
  });

  it('carries the old game setting, and the old tick, over to each Final round’s own rule', () => {
    const final = (g: Game) => g.rounds.find((r) => r.mode === 'final') as FinalRound & { allowNonPositive?: boolean };
    const old = jeopardyGame();
    delete final(old).nonPositive;
    const load = (over: Record<string, unknown>, tick?: boolean) => {
      const file = JSON.parse(JSON.stringify(old));
      Object.assign(file.settings, over);
      if (tick !== undefined) final(file).allowNonPositive = tick;
      return migrateGame(file);
    };
    // The old game setting: on, they play as ⚖ Game rules say (nothing saved); off, the Final sits them out.
    const on = load({ finalAllowNonPositive: true });
    expect([final(on).nonPositive, 'finalAllowNonPositive' in on.settings, 'allowNonPositive' in final(on)]).toEqual([undefined, false, false]);
    expect(final(load({ finalAllowNonPositive: false })).nonPositive).toBe('sit');
    // The Final's own tick (it beat the game setting): ticked, as ⚖ Game rules say; unticked, they sit it out.
    expect(final(load({ finalAllowNonPositive: false }, true)).nonPositive).toBeUndefined();
    expect(final(load({}, false)).nonPositive).toBe('sit');
    // Changed by the consolidation: a Final with neither (what a new Final saves now) goes by ⚖ Game rules; before it, a
    // game with no setting sat them out.
    expect(final(load({})).nonPositive).toBeUndefined();
    // A Final's own rule is kept as saved.
    const own = JSON.parse(JSON.stringify(old));
    final(own).nonPositive = 'play';
    expect(final(migrateGame(own)).nonPositive).toBe('play');
  });
});

describe('final typed answers', () => {
  /** Three players in the Final (reveal order c, b, a: lowest score first), with a wager of 0 each. */
  function typed() {
    const s = setup();
    applyScore(s.session, s.game, [s.a], 300, 'x');
    applyScore(s.session, s.game, [s.b], 200, 'x');
    applyScore(s.session, s.game, [s.c], 100, 'x');
    goToRound(s.session, s.game, 1);
    for (const id of s.session.final!.players) s.session.final!.wagers[id] = 0;
    return s;
  }

  it('coming back to the Final from its question keeps the answers, which are shown and the lock (for players still in)', () => {
    const { game, session, a, b } = typed();
    finalNext(session, game);
    const f = session.final!;
    f.answers = { [a]: { text: 'Fleming', n: 1 }, [b]: { text: 'Curie', n: 2, by: 'Al' } };
    f.answersLocked = true;
    f.answerShown = { [a]: true, [b]: true };
    f.chosen = { [b]: false };
    goToRound(session, game, 0);
    goToRound(session, game, 1);
    expect(session.finalStep).toBe('wagers');
    expect(session.final!.answers).toEqual({ [a]: { text: 'Fleming', n: 1 } });
    expect(session.final!.answerShown).toEqual({ [a]: true });
    expect(session.final!.answersLocked).toBe(true);
  });

  it('showing the answer locks them (R, or N from the question); a Final nobody typed in gets no lock', () => {
    const { game, session } = typed();
    finalNext(session, game);
    reveal(session);
    expect([session.finalStep, session.final!.answersLocked]).toEqual(['answer', undefined]);
    unreveal(session);
    session.final!.answers = {};
    reveal(session);
    expect([session.finalStep, session.final!.answersLocked]).toEqual(['answer', true]);
    // Hiding it again doesn't open them.
    unreveal(session);
    expect(session.final!.answersLocked).toBe(true);
    const other = typed();
    finalNext(other.session, other.game);
    other.session.final!.answers = {};
    finalNext(other.session, other.game);
    expect(other.session.final!.answersLocked).toBe(true);
  });

  it('N in the reveals puts a typed answer on screen first; the wager goes up with the judgment; one who answered out loud as before', () => {
    const { game, session, b, c } = typed();
    for (let i = 0; i < 3; i++) finalNext(session, game);
    const f = session.final!;
    f.answers = { [c]: { text: 'Fleming', n: 1 } };
    expect(f.current).toBe(c);
    expect(typedAnswer(f, c)?.text).toBe('Fleming');
    expect(finalAdvance(session)).toBe('answer');
    expect([f.answerShown, f.shown[c]]).toEqual([{ [c]: true }, undefined]);
    finalJudge(session, game, c, true);
    expect([f.shown[c], f.results[c]]).toEqual([true, 'right']);
    expect(finalAdvance(session)).toBe('next');
    expect(f.current).toBe(b);
    expect(typedAnswer(f, b)).toBeUndefined();
    expect(finalAdvance(session)).toBe('shown');
    expect(f.answerShown).toEqual({ [c]: true });
    // Show answer from their row spotlights them too.
    finalShowAnswer(session, c);
    expect(f.current).toBe(c);
  });

  it('viewers get only the answers on screen, their words alone (no count, nor who on a team sent it)', () => {
    const { game, session, a, b } = typed();
    for (let i = 0; i < 3; i++) finalNext(session, game);
    const f = session.final!;
    f.answers = {};
    expect(forViewers(session).final!.answers).toEqual({});
    f.answers = { [a]: { text: 'Fleming', n: 3, by: 'Al', pick: 'pick-a' }, [b]: { text: 'Curie', n: 1, pick: 'pick-b' } };
    f.answerShown = { [a]: true };
    const seen = forViewers(session);
    // (A multiple choice's pick goes with the words it was shown with; one not shown yet, not at all.)
    expect(seen.final!.answers).toEqual({ [a]: { text: 'Fleming', pick: 'pick-a' } });
    expect(JSON.stringify(seen)).not.toContain('pick-b');
    expect(seen.final!.answerShown).toEqual({ [a]: true });
    expect(JSON.stringify(seen)).not.toContain('Curie');
    // A Final put away is hidden the same way.
    goToRound(session, game, 0);
    expect(JSON.stringify(forViewers(session))).not.toContain('Curie');
    // A Final without typed answers has none.
    const plain = typed();
    expect('answers' in forViewers(plain.session).final!).toBe(false);
  });

  it('an Undo of each Final step leaves the answers and the lock (Ctrl+Z never takes an answer back, nor unlocks phones)', () => {
    const { game, session, a } = typed();
    finalNextStep(session, game);
    const f = session.final!;
    f.answers = { [a]: { text: 'Fleming', n: 1 } };
    revealStep(session, game);
    finalNextStep(session, game);
    expect([session.finalStep, f.answersLocked]).toEqual(['reveal', true]);
    finalAdvance(session);
    for (let i = 0; i < 3; i++) undoAction(session, game);
    expect(session.finalStep).toBe('wagers');
    expect([session.final!.answers, session.final!.answersLocked]).toEqual([{ [a]: { text: 'Fleming', n: 1 } }, true]);
    redoAction(session, game);
    expect([session.finalStep, session.final!.answersLocked]).toEqual(['question', true]);
  });
});

describe('undoing a final judgment', () => {
  function judged() {
    const { game, session, a } = setup(1);
    applyScore(session, game, [a], 500, 'x');
    goToRound(session, game, 1);
    for (let i = 0; i < 3; i++) finalNext(session, game);
    session.final!.wagers[a] = 300;
    return { game, session, a, f: session.final! };
  }

  it('takes the result off screen with its points, and Redo puts both back', () => {
    const { game, session, a, f } = judged();
    finalJudge(session, game, a, true);
    expect([score(session, a), f.results[a]]).toEqual([800, 'right']);
    undo(session);
    expect([score(session, a), f.results[a]]).toEqual([500, undefined]);
    expect(finalUnjudged(session)).toEqual([a]);
    redo(session);
    expect([score(session, a), f.results[a]]).toEqual([800, 'right']);
  });

  it('goes back to the earlier judgment after a re-judge, one step at a time', () => {
    const { game, session, a, f } = judged();
    finalJudge(session, game, a, true);
    finalJudge(session, game, a, false);
    expect([score(session, a), f.results[a]]).toEqual([200, 'wrong']);
    undo(session);
    expect([score(session, a), f.results[a]]).toEqual([800, 'right']);
    undo(session);
    expect([score(session, a), f.results[a]]).toEqual([500, undefined]);
    redo(session);
    redo(session);
    expect([score(session, a), f.results[a]]).toEqual([200, 'wrong']);
  });

  it('keeps one judgment per player when steps are toggled in the log', () => {
    const { game, session, a, f } = judged();
    finalJudge(session, game, a, true);
    const right = session.scoreLog.at(-1)!;
    finalJudge(session, game, a, false);
    const wrong = session.scoreLog.at(-1)!;
    // Restoring the first judgment takes the re-judge away.
    toggleStep(session, stepOf(right));
    expect([score(session, a), f.results[a], wrong.undone]).toEqual([800, 'right', true]);
    toggleStep(session, stepOf(right));
    expect([score(session, a), f.results[a]]).toEqual([500, undefined]);
    toggleEvent(session, wrong.id);
    expect([score(session, a), f.results[a]]).toEqual([200, 'wrong']);
  });

  it('follows the Final it belongs to after the game moved on', () => {
    const { game, session, a, f } = judged();
    finalJudge(session, game, a, false);
    finalNext(session, game);
    expect(session.phase).toBe('end');
    undo(session);
    expect([score(session, a), session.finals![f.roundId!].state.results[a]]).toEqual([500, undefined]);
  });

  it('undoes a judgment of a 0 wager too (a 0-point step that says right or wrong)', () => {
    const { game, session, a, f } = judged();
    f.wagers[a] = 0;
    finalJudge(session, game, a, true);
    const e = session.scoreLog.at(-1)!;
    expect([e.delta, e.right, describeStep(session, [e], '$')]).toEqual([0, true, '$0 (P1) · Final Jeopardy!']);
    expect([score(session, a), f.results[a]]).toEqual([500, 'right']);
    // A re-judge replaces it, and undoing that brings the first judgment back.
    finalJudge(session, game, a, false);
    expect(f.results[a]).toBe('wrong');
    undo(session);
    expect([score(session, a), f.results[a]]).toEqual([500, 'right']);
    undo(session);
    expect([score(session, a), f.results[a]]).toEqual([500, undefined]);
    redo(session);
    expect(f.results[a]).toBe('right');
  });

  it('logs a wrong answer that costs nothing (no points left to lose, negative scores off)', () => {
    const { game, session, a, f } = judged();
    game.settings.allowNegativeScores = false;
    setScore(session, a, 0);
    finalJudge(session, game, a, false);
    expect([score(session, a), f.results[a], session.scoreLog.at(-1)!.delta]).toEqual([0, 'wrong', 0]);
    undo(session);
    expect(f.results[a]).toBeUndefined();
  });
});

describe('resume with edits', () => {
  it('keeps used tiles and scores, and finds the open clue again by id', () => {
    const { game, session, a } = setup();
    const played = clone(game);
    openClue(session, { round: 0, cat: 1, row: 2 }, played);
    applyScore(session, game, [a], 600, 'x');
    const openId = board(played, 0).categories[1].clues[2].id;
    const edited = clone(played);
    const [moved] = board(edited, 0).categories.splice(1, 1);
    board(edited, 0).categories.push(moved);
    rebaseSession(session, played, edited);
    expect(session.currentClue).toEqual(findClueRef(edited, openId));
    expect(score(session, a)).toBe(600);
    const moreEdits = clone(edited);
    board(moreEdits, 0).categories.pop();
    rebaseSession(session, edited, moreEdits);
    expect([session.currentClue, session.phase]).toEqual([null, 'board']);
  });

  it('follows rounds by id when rounds are deleted or reordered', () => {
    const { game, session } = setup();
    game.rounds.splice(1, 0, newRound('Double', 2, [400, 800]), newRound('Triple', 2, [600, 1200]));
    const played = clone(game);
    session.introducedRounds = [0, 1];
    goToRound(session, played, 1);
    openClue(session, { round: 1, cat: 1, row: 0 }, played);
    const openId = board(played, 1).categories[1].clues[0].id;
    // Round 1 deleted: "Double" is now round 0.
    const edited = clone(played);
    edited.rounds.splice(0, 1);
    rebaseSession(session, played, edited);
    expect(session.currentRound).toBe(0);
    expect(session.currentClue).toEqual({ round: 0, cat: 1, row: 0 });
    expect(getClueId(edited, session.currentClue!)).toBe(openId);
    expect(session.introducedRounds).toEqual([0]);
    // On the board (no clue open), the round is still followed by id.
    backToBoard(session, edited);
    const reordered = clone(edited);
    reordered.rounds.reverse();
    rebaseSession(session, edited, reordered);
    expect(reordered.rounds[session.currentRound].name).toBe('Double');
  });

  it('moves the score log and the steps with their rounds, so History, "Last:" and the intros stay right', () => {
    const three = () => {
      const g = newGame();
      g.rounds = [newRound('Round A'), newRound('Round B'), newRound('Round C')];
      g.players.push({ id: 'a', name: 'Ann', color: '#111111' });
      const s = newSession(g);
      goToRound(s, g, 0);
      goToRound(s, g, 1);
      s.intro = null;
      applyScore(s, g, ['a'], 200, 'Ann scored in B');
      setPicker(s, 'a');
      return { g, s };
    };
    // Round A deleted: Round B is now round 0.
    const { g, s } = three();
    expect([s.scoreLog[0].round, s.actionLog?.[0].round]).toEqual([1, 1]);
    const edited = clone(g);
    edited.rounds.splice(0, 1);
    rebaseSession(s, g, edited);
    expect([s.currentRound, s.scoreLog[0].round, s.actionLog?.[0].round]).toEqual([0, 0, 0]);
    expect(lastAction(s, s.currentRound)).toBeDefined();
    const row = timelineRows(s, edited, '$').find((r) => r.kind === 'score')!;
    expect(edited.rounds[row.round!].name).toBe('Round B');
    // A reload doesn't count Round C (now round 1) as introduced: entering it plays its title card.
    const reloaded = migrateSession(JSON.parse(JSON.stringify(s)), edited);
    expect(reloaded.introducedRounds).toEqual([0]);
    goToRound(reloaded, edited, 1);
    expect(reloaded.intro).toEqual({ stage: 'title', revealed: 0 });
    // Round C dragged to the front: Round B is now round 2.
    const other = three();
    const moved = clone(other.g);
    moved.rounds = [moved.rounds[2], moved.rounds[0], moved.rounds[1]];
    rebaseSession(other.s, other.g, moved);
    expect([other.s.currentRound, other.s.scoreLog[0].round, other.s.actionLog?.[0].round]).toEqual([2, 2, 2]);
    // A step's points, and a step undone (waiting for Redo), move too.
    const third = three();
    logged(third.s, 'Ann pays', () => applyScore(third.s, third.g, ['a'], -100, 'Paid'), third.g);
    setPicker(third.s, undefined);
    undoAction(third.s, third.g);
    const thirdMoved = clone(third.g);
    thirdMoved.rounds = [thirdMoved.rounds[2], thirdMoved.rounds[0], thirdMoved.rounds[1]];
    rebaseSession(third.s, third.g, thirdMoved);
    expect(third.s.actionLog!.map((a) => [a.round, a.score?.[0].round])).toEqual([
      [2, undefined],
      [2, 2],
    ]);
    expect(third.s.actionRedo!.map((a) => a.round)).toEqual([2]);
    // The round it was in deleted: it has none any more.
    const gone = clone(other.g);
    gone.rounds.splice(1, 1);
    rebaseSession(other.s, moved, gone);
    expect([other.s.scoreLog[0].round, other.s.actionLog?.[0].round]).toEqual([undefined, undefined]);
  });
});

describe('resume with edits after deleting the round being played', () => {
  it('goes to the round now in its place (no intro), or the end with no rounds left', () => {
    const { game, session } = setup();
    goToRound(session, game, 1);
    expect(session.phase).toBe('final');
    // The Final was deleted: the board takes its place, straight to the board.
    const edited = clone(game);
    edited.rounds.splice(1, 1);
    rebaseSession(session, game, edited);
    expect([session.currentRound, session.phase, session.intro ?? null]).toEqual([0, 'board', null]);
    // The board is now an RPG round.
    const rpg = clone(edited);
    rpg.rounds = [newRpgRound(rpg)];
    rebaseSession(session, edited, rpg);
    expect([session.currentRound, session.phase]).toEqual([0, 'rpg']);
    const none = clone(rpg);
    none.rounds = [];
    rebaseSession(session, rpg, none);
    expect(session.phase).toBe('end');
  });

  it('enters a Final that took the place of a deleted board round', () => {
    const { game, session } = setup();
    startIntro(session, game);
    const edited = clone(game);
    edited.rounds.splice(0, 1);
    rebaseSession(session, game, edited);
    expect([session.currentRound, session.phase, session.finalStep]).toEqual([0, 'final', 'wagers']);
  });

  it('drops the deleted board’s intro when another board takes its place', () => {
    const { game, session } = setup();
    game.rounds.splice(1, 0, newRound('Double Jeopardy!'));
    startIntro(session, game);
    introNext(session, game);
    const edited = clone(game);
    edited.rounds.splice(0, 1);
    rebaseSession(session, game, edited);
    expect([session.currentRound, session.phase, session.intro ?? null]).toEqual([0, 'board', null]);
  });
});

function getClueId(game: ReturnType<typeof newGame>, ref: { round: number; cat: number; row: number }): string {
  return board(game, ref.round).categories[ref.cat].clues[ref.row].id;
}

describe('tiebreaker roll-off', () => {
  it('makes its winner the winner: first alone, the others they tied with share second', () => {
    const game = jeopardyGame();
    game.players = [
      { id: 'a', name: 'Ann', color: '#e6194b' },
      { id: 'b', name: 'Bob', color: '#3cb44b' },
      { id: 'c', name: 'Cat', color: '#4363d8' },
    ];
    const session = newSession(game);
    setScore(session, 'a', 500);
    setScore(session, 'b', 500);
    setScore(session, 'c', 100);
    expect(tiedLeaders(session).map((p) => p.id)).toEqual(['a', 'b']);
    session.rollOffWinner = 'b';
    expect(tiedLeaders(session)).toEqual([]);
    expect(standings(session).map((r) => r.player.id)).toEqual(['b', 'a', 'c']);
    expect(places(session).map((r) => [r.player.id, r.place])).toEqual([
      ['b', 1],
      ['a', 2],
      ['c', 3],
    ]);
    // Scores changed so the winner isn't tied for first any more: the roll-off no longer counts.
    setScore(session, 'b', 400);
    expect(standings(session)[0].player.id).toBe('a');
  });
});

describe('co-winners', () => {
  it('settle only the tie they were declared for (a score fixed into a different tie leaves that one open)', () => {
    const game = jeopardyGame();
    game.players = [
      { id: 'a', name: 'Ann', color: '#e6194b' },
      { id: 'b', name: 'Bob', color: '#3cb44b' },
      { id: 'c', name: 'Cat', color: '#4363d8' },
    ];
    const session = newSession(game);
    setScore(session, 'a', 400);
    setScore(session, 'b', 400);
    expect(winnerKnown(session)).toBe(false);
    session.coWinners = ['a', 'b'];
    expect([coWinnersHold(session), winnerKnown(session)]).toEqual([true, true]);
    // Bob fixed down: Ann wins alone.
    setScore(session, 'b', 0);
    expect([coWinnersHold(session), winnerKnown(session)]).toEqual([false, true]);
    // Cat fixed up to Ann's score: a tie nobody declared.
    setScore(session, 'c', 400);
    expect(tiedLeaders(session).map((p) => p.id)).toEqual(['a', 'c']);
    expect([coWinnersHold(session), winnerKnown(session)]).toEqual([false, false]);
    // Older saves kept no names: any tie counts as settled.
    session.coWinners = true;
    expect([coWinnersHold(session), winnerKnown(session)]).toEqual([true, true]);
  });

  it('a tiebreaker win settles only the tie it was won in (a new tie with another player is open again)', () => {
    const game = jeopardyGame();
    game.players = [
      { id: 'a', name: 'Ann', color: '#e6194b' },
      { id: 'b', name: 'Bob', color: '#3cb44b' },
      { id: 'c', name: 'Cat', color: '#4363d8' },
    ];
    const session = newSession(game);
    setScore(session, 'a', 200);
    setScore(session, 'b', 200);
    session.rollOffWinner = 'a';
    session.tieAmong = ['a', 'b'];
    expect([tiedLeaders(session), winnerKnown(session)]).toEqual([[], true]);
    expect(places(session).map((r) => [r.player.id, r.place])).toEqual([
      ['a', 1],
      ['b', 2],
      ['c', 3],
    ]);
    // Cat fixed up to $200 (she never rolled): a three-way tie, open again, everyone level.
    setScore(session, 'c', 200);
    expect(tiedLeaders(session).map((p) => p.id)).toEqual(['a', 'b', 'c']);
    expect(winnerKnown(session)).toBe(false);
    expect(places(session).map((r) => r.place)).toEqual([1, 1, 1]);
    // Bob fixed down: the tie left (Ann and Cat) wasn't the one Ann won either.
    setScore(session, 'b', 0);
    expect(tiedLeaders(session).map((p) => p.id)).toEqual(['a', 'c']);
    // Older saves kept no names: any tie with the winner in it counts as settled.
    delete session.tieAmong;
    expect([tiedLeaders(session), winnerKnown(session)]).toEqual([[], true]);
  });
});

describe('names', () => {
  it('lists players as one says them ("Ann, Bob & Cy")', () => {
    expect([[], ['Ann'], ['Ann', 'Bob'], ['Ann', 'Bob', 'Cy'], ['Ann', 'Bob', 'Cy', 'Dee']].map(nameList)).toEqual([
      '',
      'Ann',
      'Ann & Bob',
      'Ann, Bob & Cy',
      'Ann, Bob, Cy & Dee',
    ]);
  });

  it('names a group award that way in the history', () => {
    const { game, session, a, b, c } = setup();
    applyScore(session, game, [a, b, c], 200, 'Memes $200');
    expect(describeStep(session, session.scoreLog, '$')).toBe('+$200 × 3 (P1, P2 & P3) · Memes $200');
  });
});

describe('an award that made its player the picker', () => {
  it('gives the picker back when undone, and takes it again when redone', () => {
    const { game, session, a, b } = setup();
    session.currentPickerId = a;
    const events = applyScore(session, game, [b], 200, 'x');
    events[0].picker = { was: a, now: b };
    session.currentPickerId = b;
    undo(session);
    expect(session.currentPickerId).toBe(a);
    redo(session);
    expect(session.currentPickerId).toBe(b);
  });

  it('an old award undone and put back in the log leaves the picker with whoever answered since', () => {
    const { game, session, a, b, c } = setup();
    session.currentPickerId = a;
    const first = applyScore(session, game, [b], 200, 'x');
    first[0].picker = { was: a, now: b };
    session.currentPickerId = b;
    const second = applyScore(session, game, [c], 400, 'y');
    second[0].picker = { was: b, now: c };
    session.currentPickerId = c;
    toggleEvent(session, first[0].id);
    expect(session.currentPickerId).toBe(c);
    toggleEvent(session, first[0].id);
    expect(session.currentPickerId).toBe(c);
    // Undone and redone while it's still as the award left it: the picker follows.
    toggleEvent(session, second[0].id);
    expect(session.currentPickerId).toBe(b);
    toggleEvent(session, second[0].id);
    expect(session.currentPickerId).toBe(c);
  });

  it('📜 Log’s ✕ Don’t count on a step for several players gives the picker back, and ↩ Count again takes it again', () => {
    const { game, session, a, b, c } = setup();
    session.currentPickerId = a;
    // (✔ Judge all: one step for two players, the first right one picks next.)
    const both = applyScore(session, game, [b, c], 200, 'x');
    both[0].picker = { was: a, now: b };
    session.currentPickerId = b;
    toggleStep(session, stepOf(both[0]));
    expect([score(session, b), session.currentPickerId]).toEqual([0, a]);
    toggleStep(session, stepOf(both[0]));
    expect([score(session, b), session.currentPickerId]).toEqual([200, b]);
  });
});

describe('a verdict switched on a clue (✘ then ✔, or ✔ then ✘)', () => {
  /** A quick ✔ / ✘ as the chip gives it: a switch when they're marked the other way, else the verdict on top. */
  function quick(s: ReturnType<typeof setup>, id: string, right: boolean, amount = 200, since = 0) {
    const switched = switchVerdict(s.session, s.game, id, 'q1', since, right, amount, 'Memes $200');
    if (switched) return switched;
    const given = applyScore(s.session, s.game, [id], right ? amount : -amount, 'Memes $200', 'q1');
    return given.length ? given : logZero(s.session, [id], 'Memes $200', 'q1', right);
  }

  it('✘ then ✔ ends at +the value (not 0), the chip reads ✔, in one undo step back to the ✘', () => {
    const s = setup();
    const { session, a } = s;
    quick(s, a, false);
    expect(score(session, a)).toBe(-200);
    const events = quick(s, a, true);
    expect(score(session, a)).toBe(200);
    expect(clueMarks(session, 'q1')).toEqual({ [a]: { right: true, delta: 200 } });
    expect(switchNet(session, events[0])).toBe(400);
    expect(describeStep(session, events, '$')).toBe('+$400 (P1, ✘ → ✔) · Memes $200');
    expect(undo(session)).toHaveLength(1);
    expect(score(session, a)).toBe(-200);
    expect(clueMarks(session, 'q1')).toEqual({ [a]: { right: false, delta: -200 } });
    redo(session);
    expect(score(session, a)).toBe(200);
    expect(clueMarks(session, 'q1')).toEqual({ [a]: { right: true, delta: 200 } });
    // Two undos: back to before the ✘.
    undo(session);
    undo(session);
    expect(score(session, a)).toBe(0);
    expect(clueMarks(session, 'q1')).toEqual({});
  });

  it('✔ then ✘ ends at −the value, and gives the board back', () => {
    const s = setup();
    const { session, a, b } = s;
    session.currentPickerId = b;
    const right = quick(s, a, true);
    right[0].picker = { was: b, now: a };
    session.currentPickerId = a;
    const events = quick(s, a, false);
    expect(score(session, a)).toBe(-200);
    expect(clueMarks(session, 'q1')[a]).toEqual({ right: false, delta: -200 });
    expect(switchNet(session, events[0])).toBe(-400);
    expect(session.currentPickerId).toBe(b);
    undo(session);
    expect([score(session, a), session.currentPickerId]).toEqual([200, a]);
    redo(session);
    expect([score(session, a), session.currentPickerId]).toEqual([-200, b]);
  });

  it('the same verdict again, another player, or a mark from before the clue opened is no switch', () => {
    const s = setup();
    const { session, game, a } = s;
    quick(s, a, true);
    expect(switchVerdict(session, game, a, 'q1', 0, true, 200, 'x')).toBeNull();
    // A tile reopened: what was given before it opened again is left as it was.
    expect(switchVerdict(session, game, a, 'q1', Date.now() + 1000, false, 200, 'x')).toBeNull();
    expect(score(session, a)).toBe(200);
    // Ann wrong, then Bob right (another buzzer, a steal): Bob's is his own verdict, Ann's ✘ stands.
    const s2 = setup();
    quick(s2, s2.a, false);
    expect(switchVerdict(s2.session, s2.game, s2.b, 'q1', 0, true, 200, 'x')).toBeNull();
    quick(s2, s2.b, true);
    expect([score(s2.session, s2.a), score(s2.session, s2.b)]).toEqual([-200, 200]);
  });

  it('a second player is left as they were by another player’s switch, and by its undo', () => {
    const s = setup();
    const { session, a, b } = s;
    quick(s, a, false);
    quick(s, b, false);
    quick(s, a, true);
    expect([score(session, a), score(session, b)]).toEqual([200, -200]);
    expect(clueMarks(session, 'q1')).toEqual({ [a]: { right: true, delta: 200 }, [b]: { right: false, delta: -200 } });
    undo(session);
    expect([score(session, a), score(session, b)]).toEqual([-200, -200]);
  });

  it('takes back everything the mark came to (＋ Award on top too), so the chip holds the new verdict alone', () => {
    const s = setup();
    const { session, game, a } = s;
    quick(s, a, true);
    applyScore(session, game, [a], 100, 'Memes $200', 'q1');
    expect(score(session, a)).toBe(300);
    const events = quick(s, a, false);
    expect(score(session, a)).toBe(-200);
    expect(switchNet(session, events[0])).toBe(-500);
    undo(session);
    expect(score(session, a)).toBe(300);
  });

  it('with negative scores off, the new deduction counts from the score without the old mark', () => {
    const s = setup();
    const { session, game, a } = s;
    game.settings.allowNegativeScores = false;
    applyScore(session, game, [a], 100, 'earlier');
    quick(s, a, false);
    expect(score(session, a)).toBe(0);
    const right = quick(s, a, true);
    expect(score(session, a)).toBe(300);
    expect(switchNet(session, right[0])).toBe(300);
    // And back to ✘: the ✔'s $200 off, then the $100 left to take.
    quick(s, a, false);
    expect(score(session, a)).toBe(0);
    expect(clueMarks(session, 'q1')[a]).toEqual({ right: false, delta: -100 });
  });

  it('a Daily Double’s wager, and a 0 result, switch the same way', () => {
    const s = setup();
    quick(s, s.a, false, 1000);
    quick(s, s.a, true, 1000);
    expect(score(s.session, s.a)).toBe(1000);
    const s0 = setup();
    quick(s0, s0.a, false, 0);
    const zero = quick(s0, s0.a, true, 0);
    expect(clueMarks(s0.session, 'q1')).toEqual({ [s0.a]: { right: true, delta: 0 } });
    expect(switchNet(s0.session, zero[0])).toBe(0);
  });

  it('📜 Log’s ✕ Don’t count and ↩ Count again on the switch bring the old mark back and take it again', () => {
    const s = setup();
    const { session, a } = s;
    quick(s, a, false);
    const [e] = quick(s, a, true);
    toggleEvent(session, e.id);
    expect(score(session, a)).toBe(-200);
    toggleEvent(session, e.id);
    expect(score(session, a)).toBe(200);
    toggleStep(session, stepOf(e));
    expect(score(session, a)).toBe(-200);
    toggleStep(session, stepOf(e));
    expect(score(session, a)).toBe(200);
  });

  it('a mark switched again after its first switch was undone: restoring it in 📜 Log takes the later switch back', () => {
    const s = setup();
    const { session, a } = s;
    const [x] = quick(s, a, false);
    quick(s, a, true);
    undo(session);
    expect(score(session, a)).toBe(-200);
    const [later] = quick(s, a, true);
    expect(score(session, a)).toBe(200);
    // (The first switch, undone, lists the ✘ too: the later one, counted, is the one holding it.)
    expect(switchChain(session, x.id).map((e) => e.id)).toEqual([later.id]);
    toggleEvent(session, x.id);
    expect(score(session, a)).toBe(-200);
    expect(clueMarks(session, 'q1')).toEqual({ [a]: { right: false, delta: -200 } });
  });

  /** Ann & Bob − Deduct $200 together (one step G), then Ann's ✔ switches her part of it. */
  function deductThenSwitch() {
    const s = setup();
    const { session, game, a, b } = s;
    const g = applyScore(session, game, [a, b], -200, 'Memes $200', 'q1');
    const [sw] = quick(s, a, true);
    expect([score(session, a), score(session, b)]).toEqual([200, -200]);
    return { ...s, g, sw };
  }

  it('📜 Log’s ↩ Count again on a mark a switch took back takes the switch back too (never counted twice)', () => {
    const s = deductThenSwitch();
    const { session, a, b, g, sw } = s;
    toggleStep(session, stepOf(g[0]));
    expect([score(session, a), score(session, b)]).toEqual([200, 0]);
    toggleStep(session, stepOf(g[0]));
    expect([score(session, a), score(session, b)]).toEqual([-200, -200]);
    expect(sw.undone).toBe(true);
    expect(clueMarks(session, 'q1')[a]).toEqual({ right: false, delta: -200 });
    // The switch counted again takes Ann's part back again.
    toggleEvent(session, sw.id);
    expect([score(session, a), score(session, b)]).toEqual([200, -200]);
    // ↩ Count again on Ann's own row: the same.
    toggleEvent(session, g[0].id);
    expect([score(session, a), score(session, b), sw.undone]).toEqual([-200, -200, true]);
  });

  it('an Undo of the switch leaves its mark off when the host turned the rest of its step off', () => {
    const s = deductThenSwitch();
    const { session, a, b, g } = s;
    toggleStep(session, stepOf(g[0]));
    undo(session);
    expect([score(session, a), score(session, b)]).toEqual([0, 0]);
    redo(session);
    expect([score(session, a), score(session, b)]).toEqual([200, 0]);
    // With the rest still counted, an Undo brings it back as before.
    const t = deductThenSwitch();
    undo(t.session);
    expect([score(t.session, t.a), score(t.session, t.b)]).toEqual([-200, -200]);
  });

  it('an Undo of one switch brings back a mark whose step’s rest another switch took back', () => {
    const s = deductThenSwitch();
    const { session, a, b, g } = s;
    quick(s, b, true);
    expect([score(session, a), score(session, b)]).toEqual([200, 200]);
    undo(session);
    expect([score(session, a), score(session, b), g[1].undone]).toEqual([200, -200, false]);
    undo(session);
    expect([score(session, a), score(session, b)]).toEqual([-200, -200]);
  });

  it('the session keeps when the open tile opened (marks count since then, after a reload too)', () => {
    const { session, game } = setup();
    const before = Date.now();
    openClue(session, { round: 0, cat: 0, row: 0 }, game);
    expect(session.clueAt).toBeGreaterThanOrEqual(before);
    backToBoard(session, game);
    expect(session.clueAt).toBeUndefined();
  });

  it('a mark is brought back while some of the rest of its step counts', () => {
    const s = setup();
    const { session, game, a, b, c } = s;
    const g = applyScore(session, game, [a, b, c], -200, 'Memes $200', 'q1');
    quick(s, a, true);
    toggleEvent(session, g[1].id);
    undo(session);
    expect([score(session, a), score(session, b), score(session, c)]).toEqual([-200, 0, -200]);
  });

  it('✘ → ✔ → ✘: Restore on the first ✘ or the ✔ takes back the switches after it', () => {
    const s = setup();
    const { session, a } = s;
    const [x] = quick(s, a, false);
    const [s1] = quick(s, a, true);
    const [s2] = quick(s, a, false);
    expect(score(session, a)).toBe(-200);
    toggleEvent(session, x.id);
    expect([score(session, a), x.undone, s1.undone, s2.undone]).toEqual([-200, false, true, true]);
    expect(clueMarks(session, 'q1')[a]).toEqual({ right: false, delta: -200 });
    const t = setup();
    quick(t, t.a, false);
    const [t1] = quick(t, t.a, true);
    const [t2] = quick(t, t.a, false);
    toggleEvent(t.session, t1.id);
    expect([score(t.session, t.a), t2.undone]).toEqual([200, true]);
  });

  it('Restore on one part of a mark takes the switch back: its whole mark and the board come back', () => {
    const s = setup();
    const { session, game, a, b } = s;
    session.currentPickerId = b;
    const [x] = quick(s, a, false);
    applyScore(session, game, [a], -100, 'Deduct', 'q1');
    const [sw] = quick(s, a, true);
    sw.picker = { was: b, now: a };
    session.currentPickerId = a;
    expect(score(session, a)).toBe(200);
    toggleEvent(session, x.id);
    expect([score(session, a), session.currentPickerId, sw.undone]).toEqual([-300, b, true]);
  });
});

describe('Give to… and Change to ✔ / ✘ on a past score change', () => {
  it('moves the points to another player as one step that keeps the clue, its verdict and the picker', () => {
    const { game, session, a, b } = setup();
    const id = board(game, 0).categories[0].clues[0].id;
    session.currentPickerId = a;
    const [e] = applyScore(session, game, [b], 200, 'Memes $200', id);
    e.picker = { was: a, now: b };
    session.currentPickerId = b;
    const moved = giveTo(session, [e.id], a);
    expect([score(session, a), score(session, b), session.currentPickerId]).toEqual([200, 0, b]);
    expect([moved[0].clueId, moved[0].reason]).toEqual([id, 'Memes $200']);
    expect(clueMarks(session, id)).toEqual({ [a]: { right: true, delta: 200 } });
    expect(describeStep(session, moved, '$')).toBe('+$200 (P2 → P1) · Memes $200');
    // One Undo gives it back, a Redo moves it again; the picker stays either way.
    undo(session);
    expect([score(session, a), score(session, b), session.currentPickerId]).toEqual([0, 200, b]);
    redo(session);
    expect([score(session, a), score(session, b), session.currentPickerId]).toEqual([200, 0, b]);
    // Nothing to move: to the same player, or one already moved.
    expect(giveTo(session, [moved[0].id], a)).toEqual([]);
    expect(giveTo(session, [e.id], a)).toEqual([]);
    // Nor a Final's judgment (its rows re-judge it).
    const [f] = applyScore(session, game, [b], 300, 'Final', 'final:r_final');
    expect(giveTo(session, [f.id], a)).toEqual([]);
  });

  it('switches a past verdict on a clue, ✘ to ✔, as one step', () => {
    const { game, session, a } = setup();
    const id = board(game, 0).categories[0].clues[0].id;
    const [e] = applyScore(session, game, [a], -200, 'Memes $200', id);
    applyScore(session, game, [a], 100, 'Adjustment');
    switchPast(session, game, e.id);
    expect(score(session, a)).toBe(300);
    expect(clueMarks(session, id)[a]).toEqual({ right: true, delta: 200 });
    undo(session);
    expect(score(session, a)).toBe(-100);
  });
});

describe('Forge Phase 1 session fields in saved games', () => {
  function played() {
    const game = jeopardyGame();
    const session = newSession(game);
    session.players = [
      { id: 'a', name: 'Ann', color: '#e6194b', startScore: 0 },
      { id: 'b', name: 'Bob', color: '#3cb44b', startScore: 0 },
    ];
    applyScore(session, game, ['a'], 400, 'Memes $400');
    applyScore(session, game, ['b'], 0, 'Memes $400');
    return { game, session };
  }

  it('an older session loads unchanged: no stake, rank or answers wall appears', () => {
    const { game, session } = played();
    // (The round on screen counts as shown, as a session saved now has it.)
    session.introducedRounds = [0];
    const before = JSON.stringify(session);
    migrateSession(session, game);
    expect(JSON.stringify(session)).toBe(before);
    expect(before).not.toMatch(/"stake"|"rank"|"answerWall"/);
  });

  it('keeps a miss’s stake and a ranking’s place as written; anything else is dropped (the event stays)', () => {
    const { game, session } = played();
    const [a, b] = session.scoreLog;
    const extra = (o: object) => ({ ...a, ...o, id: newId() });
    session.scoreLog = [
      { ...a, stake: 400, rank: { key: 'cover:x', place: 1 } },
      { ...b, stake: 0 },
      extra({ stake: -5 }),
      extra({ stake: 2.5 }),
      extra({ stake: '400' }),
      extra({ stake: MAX_POINTS + 1 }),
      extra({ rank: { key: 'k', place: 0 } }),
      extra({ rank: { key: 'k', place: 1.5 } }),
      extra({ rank: { key: '', place: 1 } }),
      extra({ rank: { place: 2 } }),
      extra({ rank: 'first' }),
    ] as ScoreEvent[];
    migrateSession(session, game);
    expect(session.scoreLog.map((e) => [e.stake, e.rank])).toEqual([
      [400, { key: 'cover:x', place: 1 }],
      [0, undefined],
      ...Array.from({ length: 9 }, () => [undefined, undefined]),
    ]);
    expect(session.scoreLog).toHaveLength(11);
  });

  it('keeps the answers wall when it names a clue; anything else is no wall (typed answers never show by mistake)', () => {
    const { game, session } = played();
    const wall = (v: unknown) => {
      (session as { answerWall?: unknown }).answerWall = v;
      migrateSession(session, game);
      return session.answerWall;
    };
    expect(wall({ clue: 'c1' })).toEqual({ clue: 'c1' });
    expect(wall({ clue: 'c1', names: true })).toEqual({ clue: 'c1', names: true });
    expect(wall({ clue: 'c1', names: 'yes' })).toEqual({ clue: 'c1' });
    // (A question pop-up's wall names its Question's tag, its firing's.)
    expect(wall({ clue: 'ask:f1', names: true })).toEqual({ clue: 'ask:f1', names: true });
    expect(wall(null)).toBeNull();
    for (const bad of [{ clue: 5 }, { clue: '' }, { names: true }, 'c1', true]) {
      expect(wall(bad)).toBeUndefined();
      expect('answerWall' in session).toBe(false);
    }
  });
});

describe('a question pop-up’s 📺 wall', () => {
  it('🙈 Hide answer takes it down with the answer; a clue’s wall beneath stays', () => {
    const session = newSession(jeopardyGame());
    const asked = { id: 'f1', at: 0, round: 0, from: 'Riddle cat', q: { questionSlide: textSlide('?'), answerSlide: textSlide('!') }, revealed: true };
    session.asked = asked;
    session.answerWall = { clue: askTag(asked) };
    hideAskedAnswer(session, asked);
    expect(asked.revealed).toBe(false);
    expect(session.answerWall).toBeUndefined();
    asked.revealed = true;
    session.answerWall = { clue: 'c1' };
    hideAskedAnswer(session, asked);
    expect(session.answerWall).toEqual({ clue: 'c1' });
  });
});

describe('🤝 Make them normal clues (tonight only)', () => {
  it('a partner tile plays as a normal clue while the switch is on, and the game keeps it a partner clue', () => {
    const { game, session } = setup();
    const clue = board(game, 0).categories[0].clues[0];
    clue.type = 'partner';
    session.plainPartners = true;
    expect(partnerTonight(session, clue)).toBe(false);
    openClue(session, { round: 0, cat: 0, row: 0 }, game);
    expect(session.partner).toBeNull();
    expect(ownPlayers(session)).toBeNull();
    expect(clue.type).toBe('partner');

    // Off again: a partner clue as before.
    delete session.plainPartners;
    expect(partnerTonight(session, clue)).toBe(true);
    openClue(session, { round: 0, cat: 0, row: 1 }, game);
    expect(session.partner).toBeNull();
    openClue(session, { round: 0, cat: 0, row: 0 }, game);
    expect(session.partner?.clue).toBe(clue.id);
  });

  it('is one step: Undo plays them as partner clues again, Redo as normal clues', () => {
    const { game, session } = setup();
    logged(session, 'Partner clues play as normal clues tonight', () => (session.plainPartners = true), game);
    expect(session.plainPartners).toBe(true);
    undoAction(session, game);
    expect(session.plainPartners).toBeUndefined();
    redoAction(session, game);
    expect(session.plainPartners).toBe(true);
  });

  it('a saved game in progress keeps the switch; anything else there is off', () => {
    const { game, session } = setup();
    session.plainPartners = true;
    expect(migrateSession(clone(session), game).plainPartners).toBe(true);
    const bad = { ...clone(session), plainPartners: 'yes' } as unknown as Session;
    expect('plainPartners' in migrateSession(bad, game)).toBe(false);
  });
});

describe('Misses cost nothing: a forgiven miss keeps its stake', () => {
  /** A quick ✔ / ✘ as Play gives it under the rule: a switch, else a forgiven ✘ logs $0 with what was at stake. */
  function quick(s: ReturnType<typeof setup>, id: string, right: boolean, amount = 200) {
    const switched = switchVerdict(s.session, s.game, id, 'q1', 0, right, amount, 'Memes $200');
    if (switched) return switched;
    if (!right && s.game.settings.missesFree) return logZero(s.session, [id], 'Memes $200', 'q1', false, undefined, amount);
    return applyScore(s.session, s.game, [id], right ? amount : -amount, 'Memes $200', 'q1');
  }

  it('logZero keeps the stake (whole points, only when something was at stake), and clueMarks gives it', () => {
    const { session, a, b } = setup();
    const [e] = logZero(session, [a], 'Memes $200', 'q1', false, undefined, 200);
    expect([e.delta, e.stake, e.right]).toEqual([0, 200, false]);
    logZero(session, [b], 'Memes $200', 'q1', false, undefined, 0);
    expect(session.scoreLog[1].stake).toBeUndefined();
    expect(clueMarks(session, 'q1')).toEqual({ [a]: { right: false, delta: 0, stake: 200 }, [b]: { right: false, delta: 0 } });
    expect(logZero(session, [a], 'x', 'q2', false, undefined, -150.6)[0].stake).toBe(151);
  });

  it('✘ to ✔ gives the value back (+$200, not $0); ✔ to ✘ takes the ✔ back and logs $0 with the stake', () => {
    const s = setup();
    const { session, a } = s;
    s.game.settings.missesFree = true;
    const miss = quick(s, a, false);
    expect(score(session, a)).toBe(0);
    expect(describeStep(session, miss, '$')).toBe('✘ cost nothing (P1, was −$200) · Memes $200');
    const right = quick(s, a, true);
    expect(score(session, a)).toBe(200);
    expect(describeStep(session, right, '$')).toBe('+$200 (P1, ✘ → ✔) · Memes $200');
    const wrong = quick(s, a, false);
    expect(score(session, a)).toBe(0);
    expect(wrong[0].stake).toBe(200);
    expect(clueMarks(session, 'q1')[a]).toEqual({ right: false, delta: 0, stake: 200 });
    expect(describeStep(session, wrong, '$')).toBe('−$200 (P1, ✔ → ✘) · Memes $200');
    undo(session);
    expect(score(session, a)).toBe(200);
  });

  it('several players forgiven in one step are said once', () => {
    const { session, a, b } = setup();
    const events = logZero(session, [a, b], 'Memes $200', 'q1', false, undefined, 200);
    expect(describeStep(session, events, '$')).toBe('✘ cost nothing × 2 (P1 & P2, was −$200) · Memes $200');
  });

  it('Change to ✔ in 📜 Log on a forgiven miss gives the stake, and the rule is the round’s it was given in', () => {
    const { game, session, a, b } = setup();
    const id = board(game, 0).categories[0].clues[0].id;
    const [e] = logZero(session, [a], 'Memes $200', id, false, undefined, 200);
    switchPast(session, game, e.id);
    expect(score(session, a)).toBe(200);
    // ✔ to ✘ in a round whose own rule says misses cost nothing, the game's rule off: $0, with the stake.
    (game.rounds[0] as BoardRound).missesFree = true;
    const [r] = applyScore(session, game, [b], 200, 'Memes $200', id);
    session.currentRound = 1;
    const made = switchPast(session, game, r.id)!;
    expect([score(session, b), made[0].delta, made[0].stake]).toEqual([0, 0, 200]);
    // The round's own "as usual" beats the game's rule.
    const s2 = setup();
    s2.game.settings.missesFree = true;
    (s2.game.rounds[0] as BoardRound).missesFree = false;
    const [r2] = applyScore(s2.session, s2.game, [s2.a], 200, 'Memes $200', id);
    switchPast(s2.session, s2.game, r2.id);
    expect(score(s2.session, s2.a)).toBe(-200);
  });

  it('the stake survives a reload, so ⇄ still gives it after a resume', () => {
    const { game, session, a } = setup();
    const id = board(game, 0).categories[0].clues[0].id;
    const [e] = logZero(session, [a], 'Memes $200', id, false, undefined, 200);
    const back: Session = JSON.parse(JSON.stringify(session));
    migrateSession(back, game);
    expect(back.scoreLog[0].stake).toBe(200);
    switchPast(back, game, e.id);
    expect(score(back, a)).toBe(200);
  });
});

describe('Misses cost nothing in a Final', () => {
  function atReveals(free: { game?: boolean; round?: boolean }) {
    const s = setup();
    const { game, session, a } = s;
    if (free.game) game.settings.missesFree = true;
    if (free.round !== undefined) (game.rounds[1] as FinalRound).missesFree = free.round;
    applyScore(session, game, [a], 1000, 'x');
    goToRound(session, game, 1);
    session.final!.wagers[a] = 600;
    finalNext(session, game);
    finalNext(session, game);
    finalNext(session, game);
    return s;
  }

  it('a wrong Final costs nothing, with the wager at stake; judged right again it gives the wager; Undo works', () => {
    const { game, session, a } = atReveals({ game: true });
    finalJudge(session, game, a, false);
    const e = session.scoreLog.at(-1)!;
    expect([score(session, a), e.delta, e.right, e.stake]).toEqual([1000, 0, false, 600]);
    expect(finalCostNothing(session, a)).toBe(true);
    // (The audience window reads the session as viewers get it.)
    expect(finalCostNothing(forViewers(session), a)).toBe(true);
    finalJudge(session, game, a, true);
    expect(score(session, a)).toBe(1600);
    expect(finalCostNothing(session, a)).toBe(false);
    undo(session);
    expect(score(session, a)).toBe(1000);
    // (The rule turned off since: the stage still says what the judgment did.)
    delete game.settings.missesFree;
    expect(finalCostNothing(session, a)).toBe(true);
  });

  it('the Final’s own rule beats the game’s', () => {
    const asUsual = atReveals({ game: true, round: false });
    finalJudge(asUsual.session, asUsual.game, asUsual.a, false);
    expect(score(asUsual.session, asUsual.a)).toBe(400);
    const own = atReveals({ round: true });
    finalJudge(own.session, own.game, own.a, false);
    expect(score(own.session, own.a)).toBe(1000);
  });
});

describe('⚖ Game rules › classic Final: players at $0 or less sit it out (decision 18)', () => {
  function atWagers(classic: boolean) {
    const s = setup();
    const { game, session, a } = s;
    delete (game.rounds[1] as FinalRound).nonPositive;
    if (classic) game.settings.finalClassic = true;
    applyScore(session, game, [a], 500, 'x');
    return s;
  }

  it('classic sits them out of a Final that goes by ⚖ Game rules; a Final’s own rule beats it', () => {
    const round = (g: Game) => g.rounds[1] as FinalRound;
    const open = atWagers(false);
    expect(finalLetsNonPositive(open.game, round(open.game))).toBe(true);
    goToRound(open.session, open.game, 1);
    expect(open.session.final!.players).toEqual([open.a, open.b, open.c]);
    const classic = atWagers(true);
    expect(finalLetsNonPositive(classic.game, round(classic.game))).toBe(false);
    goToRound(classic.session, classic.game, 1);
    expect(classic.session.final!.players).toEqual([classic.a]);
    // The Final's own ⚖ This round's rules: Can play beats the Classic Final, Sit it out sits them out without it.
    expect([finalLetsNonPositive(classic.game, { nonPositive: 'play' }), finalSitsOutBy(classic.game, { nonPositive: 'play' })]).toEqual([true, null]);
    expect(finalSitsOutBy(classic.game, round(classic.game))).toBe('classic');
    expect([finalLetsNonPositive(open.game, { nonPositive: 'sit' }), finalSitsOutBy(open.game, { nonPositive: 'sit' })]).toEqual([false, 'round']);
    const own = atWagers(true);
    round(own.game).nonPositive = 'play';
    goToRound(own.session, own.game, 1);
    expect(own.session.final!.players).toEqual([own.a, own.b, own.c]);
  });

  it('a player the host ticks in still plays; newcomers follow the rule', () => {
    const { game, session, a, b } = atWagers(true);
    goToRound(session, game, 1);
    finalChoose(session, game, b, true);
    expect(session.final!.players).toEqual([a, b]);
    const d = newId();
    session.players.push({ id: d, name: 'P4', color: '#000004', startScore: 0 });
    finalTakeNewcomers(session, game, game.rounds[1] as FinalRound, [d]);
    expect(session.final!.players).toEqual([a, b]);
  });
});

describe('🏅 Rank: placement points as one step, ranking again replaces', () => {
  /** The rankings counted for `key`: each counted step, whole (every event of it counted). */
  function counted(session: Session, key: string): string[] {
    const steps = new Set(session.scoreLog.filter((e) => e.rank?.key === key && !e.undone).map(stepOf));
    for (const s of steps) expect(session.scoreLog.filter((e) => stepOf(e) === s).every((e) => !e.undone)).toBe(true);
    return [...steps];
  }

  it('gives N down to 1 as one step, a place with no points logged too, with no clue on it', () => {
    const { game, session, a, b, c } = setup();
    const events = applyRank(session, game, 'cover#x', 'Scenario 3', [{ id: c }, { id: a }, { id: b }]);
    expect(events.map((e) => [e.playerId, e.delta, e.rank])).toEqual([
      [c, 3, { key: 'cover#x', place: 1 }],
      [a, 2, { key: 'cover#x', place: 2 }],
      [b, 1, { key: 'cover#x', place: 3 }],
    ]);
    expect(new Set(events.map(stepOf)).size).toBe(1);
    expect(events.every((e) => e.clueId === undefined && e.right === undefined && e.reason === '🏅 Scenario 3')).toBe(true);
    expect(describeStep(session, events, '$')).toBe('🏅 Scenario 3: P3 1st +$3, P1 2nd +$2, P2 3rd +$1');
    undo(session);
    expect([score(session, a), score(session, b), score(session, c)]).toEqual([0, 0, 0]);
    redo(session);
    expect([score(session, a), score(session, b), score(session, c)]).toEqual([2, 1, 3]);
    // A 0 for a place is logged all the same (the round's table: 5/3/0).
    (game.rounds[0] as BoardRound).placement = [5, 3, 0];
    const zero = applyRank(session, game, 'round:0', 'Round 1', [{ id: a }, { id: b }, { id: c }]);
    expect(zero.map((e) => e.delta)).toEqual([5, 3, 0]);
    expect(describeStep(session, zero, '$')).toBe('🏅 Round 1: P1 1st +$5, P2 2nd +$3, P3 3rd');
  });

  it('ties share a place; a player who sat out gets no place and no event; nobody ranked gives nothing', () => {
    const { game, session, a, b, c } = setup();
    const events = applyRank(session, game, 'k', 'Debate', [{ id: a }, { id: b, tie: true }]);
    expect(events.map((e) => [e.playerId, e.rank!.place, e.delta])).toEqual([
      [a, 1, 2],
      [b, 1, 2],
    ]);
    expect(events.some((e) => e.playerId === c)).toBe(false);
    expect(applyRank(session, game, 'k', 'Debate', [])).toEqual([]);
    expect(counted(session, 'k')).toEqual([stepOf(events[0])]);
  });

  it('ranking again replaces the ranking before; Undo brings it back whole, Redo replaces it again', () => {
    const { game, session, a, b, c } = setup();
    const first = applyRank(session, game, 'k', 'Scenario 1', [{ id: a }, { id: b }, { id: c }]);
    // (The second leaves out a player the first had.)
    const second = applyRank(session, game, 'k', 'Scenario 1', [{ id: b }, { id: a }]);
    expect([score(session, a), score(session, b), score(session, c)]).toEqual([1, 2, 0]);
    expect(counted(session, 'k')).toEqual([stepOf(second[0])]);
    // (A one-player re-rank isn't told as a switched verdict.)
    expect(describeStep(session, second, '$')).toBe('🏅 Scenario 1: P2 1st +$2, P1 2nd +$1');
    undo(session);
    expect(counted(session, 'k')).toEqual([stepOf(first[0])]);
    expect([score(session, a), score(session, b), score(session, c)]).toEqual([3, 2, 1]);
    redo(session);
    expect(counted(session, 'k')).toEqual([stepOf(second[0])]);
    // Another key is another ranking: both count.
    applyRank(session, game, 'other', 'Scenario 2', [{ id: c }]);
    expect(counted(session, 'k')).toHaveLength(1);
    expect(score(session, c)).toBe(1);
  });

  it('📜 Log: restoring one event of a replaced ranking brings it back whole and takes the newer one back', () => {
    const { game, session, a, b, c } = setup();
    const first = applyRank(session, game, 'k', 'S', [{ id: a }, { id: b }, { id: c }]);
    const second = applyRank(session, game, 'k', 'S', [{ id: c }, { id: b }, { id: a }]);
    toggleEvent(session, first[1].id);
    expect(counted(session, 'k')).toEqual([stepOf(first[0])]);
    expect([score(session, a), score(session, b), score(session, c)]).toEqual([3, 2, 1]);
    // Undoing one event of a ranking takes all of it back.
    toggleEvent(session, first[2].id);
    expect(counted(session, 'k')).toEqual([]);
    // Restoring the newer ranking's step: it counts, whole, and alone.
    toggleStep(session, stepOf(second[0]));
    expect(counted(session, 'k')).toEqual([stepOf(second[0])]);
    toggleStep(session, stepOf(first[0]));
    expect(counted(session, 'k')).toEqual([stepOf(first[0])]);
  });

  it('Give to… and Change to ✔ / ✘ refuse a ranking’s points', () => {
    const { game, session, a, b } = setup();
    const [e] = applyRank(session, game, 'k', 'S', [{ id: a }]);
    expect(giveTo(session, [e.id], b)).toEqual([]);
    expect(switchPast(session, game, e.id)).toBeNull();
    expect(score(session, a)).toBe(1);
  });
});

describe('the record as saved keeps a board game’s How to win (MERGES-3-SPEC §W.3)', () => {
  it('a `win:<round>/rule` entry survives the repair; a malformed one is dropped', () => {
    const game = newGame();
    const s = JSON.parse(JSON.stringify(newSession(game))) as Session;
    s.reveals = { 'win:r1/rule': true, 'win:r2/rule': false } as Session['reveals'];
    Object.assign(s.reveals!, { 'win:r3': true, 'win:r4/other': true, 'win:/rule': true, 'win:r5/rule': 'yes' });
    migrateSession(s, game);
    expect(s.reveals).toEqual({ 'win:r1/rule': true, 'win:r2/rule': false });
  });
});
