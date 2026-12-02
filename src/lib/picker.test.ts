import { describe, expect, it } from 'vitest';
import { newGame, newRound, newSlidesRound, type PickerPolicy, type Player, type Session } from './model';
import { awardMovesPicker, firstPicker, nextInTurn, pickerAfterClose, pickerPolicy, pickerSays, turnOrderOf } from './picker';

const PLAYERS: Player[] = [
  { id: 'a', name: 'Ann', color: '#e6194b', startScore: 0 },
  { id: 'b', name: 'Bob', color: '#3cb44b', startScore: 0 },
  { id: 'c', name: 'Cy', color: '#4363d8', startScore: 0 },
];

function game(picker?: PickerPolicy, follows?: boolean) {
  const g = newGame();
  const board = newRound('Round 1');
  if (picker) board.picker = picker;
  g.rounds = [board, newSlidesRound()];
  if (follows !== undefined) g.settings.pickerFollowsAward = follows;
  return g;
}
const session = (over: Partial<Pick<Session, 'players' | 'currentPickerId' | 'tilePicker'>> = {}) => ({
  players: PLAYERS,
  currentRound: 0,
  currentPickerId: 'a',
  ...over,
});

describe('the picker policy: the round’s, else as "Scorer picks next" says', () => {
  it('no policy of its own: the scorer picks with pickerFollowsAward on (or left out), the pick stays put with it off', () => {
    expect(pickerPolicy(game(), 0)).toBe('award');
    expect(pickerPolicy(game(undefined, true), 0)).toBe('award');
    expect(pickerPolicy(game(undefined, false), 0)).toBe('stay');
    const old = game();
    delete (old.settings as { pickerFollowsAward?: boolean }).pickerFollowsAward;
    expect(pickerPolicy(old, 0)).toBe('award');
  });

  it('a round’s own policy wins; a round that isn’t a board, or none, follows the game', () => {
    expect(pickerPolicy(game('seat', true), 0)).toBe('seat');
    expect(pickerPolicy(game('award', false), 0)).toBe('award');
    expect(pickerPolicy(game('seat', false), 1)).toBe('stay');
    expect(pickerPolicy(game('seat'), 9)).toBe('award');
  });

  it.each([
    ['award', true],
    ['alternate', true],
    ['stay', false],
    ['seat', false],
  ] as const)('a right answer takes the pick in a %s round: %s', (p, moves) => {
    expect(awardMovesPicker(game(p), 0)).toBe(moves);
  });

  it('an old game picks as it did: the award moves the pick with pickerFollowsAward on, not with it off', () => {
    expect(awardMovesPicker(game(undefined, true), 0)).toBe(true);
    expect(awardMovesPicker(game(undefined, false), 0)).toBe(false);
    expect(pickerAfterClose(game(undefined, true), session({ currentPickerId: 'b', tilePicker: 'a' }), true)).toBe('b');
    expect(pickerAfterClose(game(undefined, false), session({ tilePicker: 'a' }), false)).toBe('a');
  });
});

describe('seat order', () => {
  it('the next seat wraps round; a seat that isn’t one (left, or nobody) is followed by the first; no seats, nobody', () => {
    const order = turnOrderOf({ players: PLAYERS });
    expect(order).toEqual(['a', 'b', 'c']);
    expect(nextInTurn(order, 'a')).toBe('b');
    expect(nextInTurn(order, 'c')).toBe('a');
    expect(nextInTurn(order, 'gone')).toBe('a');
    expect(nextInTurn(order, undefined)).toBe('a');
    expect(nextInTurn([], 'a')).toBeUndefined();
    expect(nextInTurn(['a'], 'a')).toBe('a');
  });

  it('a seat round: the seat after whoever picked the tile, whoever scored; an older save counts from the picker now', () => {
    const g = game('seat');
    expect(pickerAfterClose(g, session({ currentPickerId: 'c', tilePicker: 'a' }), true)).toBe('b');
    expect(pickerAfterClose(g, session({ currentPickerId: 'c', tilePicker: 'c' }), false)).toBe('a');
    expect(pickerAfterClose(g, session({ currentPickerId: 'b' }), false)).toBe('c');
    expect(pickerAfterClose(g, session({ currentPickerId: undefined, tilePicker: null }), false)).toBe('a');
    expect(pickerAfterClose(g, session({ players: [] }), false)).toBeUndefined();
  });

  it('whoever picked the tile left while it was open: the pick their leaving passed on stays (no seat skipped)', () => {
    const left = PLAYERS.filter((p) => p.id !== 'b');
    expect(pickerAfterClose(game('seat'), session({ players: left, currentPickerId: 'c', tilePicker: 'b' }), false)).toBe('c');
    expect(pickerAfterClose(game('alternate'), session({ players: left, currentPickerId: 'c', tilePicker: 'b' }), false)).toBe('c');
    // (The last seat left: the first picks.)
    expect(pickerAfterClose(game('seat'), session({ players: PLAYERS.slice(0, 2), currentPickerId: 'a', tilePicker: 'c' }), false)).toBe('a');
  });

  it('alternate: the scorer keeps the pick the award gave; when nobody got it right, the next seat picks', () => {
    const g = game('alternate');
    expect(pickerAfterClose(g, session({ currentPickerId: 'c', tilePicker: 'a' }), true)).toBe('c');
    expect(pickerAfterClose(g, session({ currentPickerId: 'a', tilePicker: 'a' }), false)).toBe('b');
  });

  it('award and stay leave the pick where it is when a clue closes', () => {
    expect(pickerAfterClose(game('award'), session({ currentPickerId: 'c', tilePicker: 'a' }), false)).toBe('c');
    expect(pickerAfterClose(game('stay'), session({ tilePicker: 'a' }), true)).toBe('a');
  });

  it('only a seat round has a first picker: the first seat', () => {
    expect(firstPicker(game('seat'), { players: PLAYERS }, 0)).toBe('a');
    expect(firstPicker(game('seat'), { players: [] }, 0)).toBeUndefined();
    for (const p of ['award', 'stay', 'alternate'] as const) expect(firstPicker(game(p), { players: PLAYERS }, 0)).toBeUndefined();
  });
});

describe('pickerSays: the picker and the rule', () => {
  it.each([
    [undefined, 'Ann picks'],
    ['stay', 'Ann picks (keeps the pick)'],
    ['seat', 'Ann picks (in seat order: Bob next)'],
    ['alternate', 'Ann picks (a right answer takes the pick, else Bob)'],
  ] as const)('%s: %s', (p, line) => {
    expect(pickerSays(game(p), session())).toBe(line);
  });

  it('nobody picks: nothing to say; alone, no "next"', () => {
    expect(pickerSays(game('seat'), session({ currentPickerId: undefined }))).toBeNull();
    expect(pickerSays(game('seat'), session({ players: [PLAYERS[0]] }))).toBe('Ann picks (in seat order)');
  });
});
