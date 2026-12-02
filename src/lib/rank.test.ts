import { describe, expect, it } from 'vitest';
import { newGame, newRound } from './model';
import { medal, ordinal, placementPoints, placementTable, placementWords, rankKey, rankText, readPlacement, type Ranked } from './rank';

function game(own?: number[], game?: number[]) {
  const g = newGame();
  const board = newRound('Round 1');
  if (own) board.placement = own;
  if (game) g.settings.placement = game;
  g.rounds = [board];
  return g;
}

describe('the placement table', () => {
  it('left out everywhere: N down to 1', () => {
    expect(placementTable(game(), 0, 4)).toEqual([4, 3, 2, 1]);
    expect(placementTable(game(), undefined, 2)).toEqual([2, 1]);
    expect(placementTable(game(), 0, 0)).toEqual([]);
  });

  it('the round’s own beats the game’s; places past the table’s end get 0', () => {
    expect(placementTable(game(undefined, [5, 3, 2, 1, 0]), 0, 3)).toEqual([5, 3, 2]);
    expect(placementTable(game([10, 6], [5, 3, 2, 1, 0]), 0, 4)).toEqual([10, 6, 0, 0]);
    expect(placementTable(game([10, 6], [5, 3]), undefined, 3)).toEqual([5, 3, 0]);
  });
});

describe('placement points', () => {
  const table = [5, 3, 2, 1];
  const order = (...ids: string[]): Ranked[] => ids.map((s) => (s.startsWith('=') ? { id: s.slice(1), tie: true } : { id: s }));

  it('best first, one place each', () => {
    expect(placementPoints(table, order('c', 'a', 'd', 'b'))).toEqual([
      { id: 'c', place: 1, points: 5 },
      { id: 'a', place: 2, points: 3 },
      { id: 'd', place: 3, points: 2 },
      { id: 'b', place: 4, points: 1 },
    ]);
  });

  it('= ties a player with the one before: they share the higher place, and the next place is skipped', () => {
    expect(placementPoints(table, order('c', 'a', '=d', 'b'))).toEqual([
      { id: 'c', place: 1, points: 5 },
      { id: 'a', place: 2, points: 3 },
      { id: 'd', place: 2, points: 3 },
      { id: 'b', place: 4, points: 1 },
    ]);
  });

  it('split: tied players share out the places they fill, rounded to whole points', () => {
    expect(placementPoints(table, order('c', '=a', 'd', '=b', '=e'), 'split')).toEqual([
      { id: 'c', place: 1, points: 4 },
      { id: 'a', place: 1, points: 4 },
      { id: 'd', place: 3, points: 1 },
      { id: 'b', place: 3, points: 1 },
      { id: 'e', place: 3, points: 1 },
    ]);
  });

  it('a tie on the first player is no tie; a player who sat out isn’t ranked (no place, no points)', () => {
    expect(placementPoints(table, order('=a', 'b'))).toEqual([
      { id: 'a', place: 1, points: 5 },
      { id: 'b', place: 2, points: 3 },
    ]);
    expect(placementPoints([4, 3, 2, 1].slice(0, 3), order('a', 'b', 'c')).map((r) => r.points)).toEqual([4, 3, 2]);
    expect(placementPoints(table, [])).toEqual([]);
    // 4 players, Bob sat out: 3 ranked, paid N down to 1 for N = 3; Bob gets nothing.
    const ranked = order('c', 'a', 'd');
    expect(placementPoints(placementTable(game(), 0, ranked.length), ranked)).toEqual([
      { id: 'c', place: 1, points: 3 },
      { id: 'a', place: 2, points: 2 },
      { id: 'd', place: 3, points: 1 },
    ]);
  });
});

describe('the words', () => {
  it('ordinals and medals', () => {
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 23, 101, 111].map(ordinal)).toEqual([
      '1st',
      '2nd',
      '3rd',
      '4th',
      '11th',
      '12th',
      '13th',
      '21st',
      '22nd',
      '23rd',
      '101st',
      '111th',
    ]);
    expect([1, 2, 3, 4].map(medal)).toEqual(['🥇', '🥈', '🥉', '']);
  });

  it('a ranking is one log line, with who sat out', () => {
    const names: Record<string, string> = { a: 'Ann', b: 'Bob', c: 'Cat', d: 'Dan' };
    const results = placementPoints([4, 3, 0], [{ id: 'c' }, { id: 'a' }, { id: 'd' }]);
    expect(rankText('Scenario 3', results, (id) => names[id], '', ['b'])).toBe('Scenario 3: Cat 1st +4, Ann 2nd +3, Dan 3rd, Bob sat out');
    expect(rankText('Task', results.slice(0, 1), (id) => names[id], '$')).toBe('Task: Cat 1st +$4');
  });

  it('a ranking’s key: a cover on a clue, a clue, or the round; never empty', () => {
    expect(rankKey({ clue: 'c1', cover: 'el9' })).toBe('c1#el9');
    expect(rankKey({ clue: 'c1' })).toBe('c1');
    expect(rankKey({ cover: 'el9' })).toBe('cover#el9');
    expect(rankKey({ round: 2 })).toBe('round:2');
    expect(rankKey({})).toBe('round:0');
  });
});

describe('a placement table as typed (⚖ Game rules, a round’s rules)', () => {
  it('reads "5, 3, 2, 1, 0", blank as the default, and refuses what can’t be one', () => {
    expect(readPlacement('5, 3, 2, 1, 0')).toEqual([5, 3, 2, 1, 0]);
    expect(readPlacement(' 10 5  2 ')).toEqual([10, 5, 2]);
    expect(readPlacement('5/3/1')).toEqual([5, 3, 1]);
    expect(readPlacement('  ')).toBeUndefined();
    for (const bad of ['5, x, 1', '5, -1', '2.5', '5,,3']) expect(readPlacement(bad)).toBeNull();
    // At most 20 places (MAX_PLAYERS), as loading keeps it.
    expect(readPlacement(Array.from({ length: 25 }, () => '1').join(','))).toHaveLength(20);
    expect(placementWords([5, 3, 2, 1, 0])).toBe('5, 3, 2, 1, 0');
    expect(placementWords(undefined)).toBe('');
  });
});
