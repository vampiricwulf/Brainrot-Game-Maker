import { describe, expect, it } from 'vitest';
import { newFinalRound, newGame, newRound, newSlidesRound, type BoardRound, type FinalRound } from './model';
import { floored, missesFree, missesFreeNow, missLoss, type ScoreSource } from './rules';
import { gameRulesGist, roundOverrides, roundRulesGist, roundRulesTip, roundsOwning } from './rulesgist';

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

describe('the rules in a line (rulesgist.ts): ⚖ Game rules’ gist, a round’s fold, the ⚖ tooltip, the notes', () => {
  const plate = (id: string, name: string, audience: 'sheet' | 'hidden') => ({ id, name, type: 'number' as const, default: 0, audience });

  it('⚖ Game rules’ gist names every rule that isn’t the default', () => {
    const g = newGame();
    expect(gameRulesGist(g.settings)).toBe('No countdown · 8 players at most · Negative scores');
    Object.assign(g.settings, { missesFree: true, placement: [5, 3, 1], picker: 'seat', finalClassic: true, partnerSteal: true, deductOnWrong: false });
    expect(gameRulesGist(g.settings, { teams: true, hasFinal: true })).toBe(
      'No countdown · 8 teams at most · Negative scores · Misses cost nothing · 🏅 5, 3, 1 · In seat order · Classic Final · Partner steals · No quick ✔/✘',
    );
    // (No Final: the Classic Final isn't said.)
    expect(gameRulesGist(g.settings)).not.toContain('Classic Final');
    const more = newGame();
    Object.assign(more.settings, { currencySymbol: 'pts', defaultTimerSeconds: 20, timerAutoStart: false });
    more.settings.roundIntro.categoryReveal = 'off';
    expect(gameRulesGist(more.settings)).toBe(
      '20 s countdown · 8 players at most · Negative scores · Points: 100 pts · Countdown started by hand · Round intro changed',
    );
    // Phone buzzers on: "Buzzers open on U" when that's set (with the clue, the default, says nothing; phones off, nothing).
    more.settings.buzzArm = 'host';
    expect(gameRulesGist(more.settings, { phones: true })).toContain('Countdown started by hand · Buzzers open on U · Passes are final · Round intro changed');
    expect(gameRulesGist(more.settings)).not.toContain('Buzzers open');
    more.settings.buzzArm = undefined;
    expect(gameRulesGist(more.settings, { phones: true })).not.toContain('Buzzers open');
    // A final pass (a new game's): said only with phone buzzers on and the rule on.
    expect(gameRulesGist(more.settings)).not.toContain('Passes are final');
    delete more.settings.passFinal;
    expect(gameRulesGist(more.settings, { phones: true })).not.toContain('Passes are final');
  });

  it('a round’s fold: its own rules, then the rest as ⚖ Game rules have them', () => {
    const g = game(true);
    const board = g.rounds[0] as BoardRound;
    expect(roundRulesGist(g, board)).toBe('As ⚖ Game rules: misses cost nothing · 🏅 1 for last, +1 each place up · whoever scores picks next');
    board.missesFree = false;
    board.picker = 'alternate';
    expect(roundRulesGist(g, board)).toBe('Misses cost points · Whoever scores, else the next seat · as ⚖ Game rules: 🏅 1 for last, +1 each place up');
    board.placement = [3, 2, 1];
    expect(roundRulesGist(g, board)).toBe('Misses cost points · 🏅 3, 2, 1 · Whoever scores, else the next seat');
    // A Final: misses, and who at 0 or less plays (as the Classic Final says, else its own).
    const final = g.rounds[2] as FinalRound;
    expect(roundRulesGist(g, final)).toBe('As ⚖ Game rules: misses cost nothing · at 0 or less: can play');
    g.settings.finalClassic = true;
    expect(roundRulesGist(g, final)).toBe('As ⚖ Game rules: misses cost nothing · at 0 or less: sit it out');
    final.nonPositive = 'play';
    expect(roundRulesGist(g, final)).toBe('At 0 or less: can play · as ⚖ Game rules: misses cost nothing');
  });

  it('the big number is named only when viewers can see it (on stream in one window)', () => {
    const g = game(false);
    g.statFields = [plate('s', 'Stars', 'sheet'), plate('h', 'Secret', 'hidden')];
    const board = g.rounds[0] as BoardRound;
    board.headline = 's';
    expect(roundRulesGist(g, board)).toContain('Big number: Stars');
    board.headline = 'h';
    expect(roundRulesGist(g, board)).toContain('Big number: ⚠ a token viewers can’t see');
    expect(roundRulesGist(g, board)).not.toContain('Secret');
    expect(roundRulesTip(g, board)).not.toContain('Secret');
    board.headline = 'gone';
    expect(roundRulesGist(g, board)).toContain('Big number: ⚠ a deleted token');
  });

  it('what the plates show is said only when the round has its own, naming only what viewers see', () => {
    const g = game(false);
    g.statFields = [plate('s', 'Stars', 'sheet'), plate('h', 'Secret', 'hidden'), { ...plate('p', 'Pot', 'sheet'), symbol: '🏦', owner: 'game' }];
    const board = g.rounds[0] as BoardRound;
    expect(roundRulesGist(g, board)).not.toContain('On the plates');
    board.plates = 'none';
    expect(roundRulesGist(g, board)).toContain('On the plates: nothing but the score');
    expect(roundRulesTip(g, board)).toContain('on the plates: nothing but the score');
    board.plates = ['h', 'p', 's'];
    expect(roundRulesGist(g, board)).toContain('On the plates: Stars, 🏦 Pot');
    expect(roundRulesGist(g, board)).not.toContain('Secret');
    // (An empty list is none picked, not nothing but the score: a token shown with 👁 still comes.)
    board.plates = [];
    expect(roundRulesGist(g, board)).toContain('On the plates: none picked');
    // (Not a rule ⚖ Game rules has: no note beside one.)
    expect(roundOverrides(g, board)).toEqual({});
  });

  it('the ⚖ tooltip and the notes beside ⚖ Game rules: what the round sets otherwise', () => {
    const g = game(false, true);
    expect(roundRulesTip(g, g.rounds[0])).toBe('This round: misses cost nothing');
    expect(roundRulesTip(g, g.rounds[1])).toBe('This round: as ⚖ Game rules say');
    expect(roundRulesTip(g, undefined)).toBe('This round: as ⚖ Game rules say');
    (g.rounds[0] as BoardRound).picker = 'seat';
    expect(roundOverrides(g, g.rounds[0])).toEqual({ missesFree: 'this round: misses cost nothing', picker: 'this round: in seat order' });
    (g.rounds[2] as FinalRound).nonPositive = 'sit';
    expect(roundOverrides(g, g.rounds[2])).toEqual({ finalClassic: 'this round: at 0 or less: sit it out' });
    expect(roundOverrides(g, undefined)).toEqual({});
  });

  it('before the game: under each rule, the rounds that set their own, by name only', () => {
    const g = game(false);
    expect(roundsOwning(g)).toEqual({});
    const board = g.rounds[0] as BoardRound;
    board.missesFree = true;
    board.picker = 'seat';
    const second = newRound('Double Trouble');
    second.missesFree = true;
    g.rounds.splice(1, 0, second);
    (g.rounds[3] as FinalRound).nonPositive = 'sit';
    expect(roundsOwning(g)).toEqual({
      missesFree: 'Round 1 & Double Trouble set their own',
      picker: 'Round 1 sets its own',
      finalClassic: 'Final Jeopardy! sets its own',
    });
  });
});
