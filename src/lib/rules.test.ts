import { describe, expect, it } from 'vitest';
import { newFinalRound, newGame, newRound, newSlidesRound } from './model';
import { floored, missesFree, missesFreeNow, missLoss, type ScoreSource } from './rules';

function game(gameRule: boolean, roundRule?: boolean) {
  const g = newGame();
  if (gameRule) g.settings.missesFree = true;
  const board = newRound('Round 1');
  if (roundRule !== undefined) board.missesFree = roundRule;
  g.rounds = [board, newSlidesRound(), newFinalRound()];
  return g;
}

describe('Misses cost nothing: the round says, else the game', () => {
  it.each([
    // game, round, free?
    [false, undefined, false],
    [true, undefined, true],
    [false, true, true],
    [true, false, false],
    [true, true, true],
    [false, false, false],
  ] as const)('game %s, round %s: %s', (g, r, free) => {
    expect(missesFree(game(g, r), 0)).toBe(free);
  });

  it('a Final can say otherwise too; a slides round, and no round (the tiebreaker), follow the game', () => {
    const g = game(true);
    expect(missesFree(g, 1)).toBe(true);
    expect(missesFree(g, 2)).toBe(true);
    (g.rounds[2] as ReturnType<typeof newFinalRound>).missesFree = false;
    expect(missesFree(g, 2)).toBe(false);
    expect(missesFree(g)).toBe(true);
    expect(missesFree(g, 99)).toBe(true);
  });

  it('now: the round being played, and the game’s rule for the tiebreaker clue', () => {
    const g = game(true, false);
    expect(missesFreeNow(g, { phase: 'clue', currentRound: 0 })).toBe(false);
    expect(missesFreeNow(g, { phase: 'tiebreaker', currentRound: 0 })).toBe(true);
    expect(missesFreeNow(game(false), { phase: 'board', currentRound: 0 })).toBe(false);
  });

  it('a miss takes its stake, or nothing when free', () => {
    expect(missLoss(200, false)).toBe(200);
    expect(missLoss(-200, false)).toBe(200);
    expect(missLoss(200, true)).toBe(0);
    expect(missLoss(0, false)).toBe(0);
  });
});

describe('floored: never down from play, spending allowed', () => {
  const sources: ScoreSource[] = ['judge', 'rule', 'host', 'spend'];

  it.each(sources)('%s: going up is never held back', (s) => {
    expect(floored(5, 0, { min: 0, neverDown: true }, s)).toBe(5);
  });

  it.each([
    // source, neverDown, min, before, delta → taken
    ['judge', true, undefined, 10, -3, 0],
    ['rule', true, undefined, 10, -3, 0],
    ['host', true, undefined, 10, -3, -3],
    ['spend', true, undefined, 10, -3, -3],
    ['judge', false, undefined, 10, -3, -3],
    ['rule', false, 0, 2, -3, -2],
    ['host', false, 0, 2, -3, -2],
    ['spend', false, 0, 2, -3, -3],
    ['host', false, 0, -1, -3, 0],
    ['host', true, 0, 2, -3, -2],
  ] as const)('%s, neverDown %s, min %s, from %s by %s: %s', (source, neverDown, min, before, delta, taken) => {
    expect(floored(delta, before, { min, neverDown }, source)).toBe(taken);
  });
});
