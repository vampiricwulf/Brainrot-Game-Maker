import { describe, expect, it } from 'vitest';
import type { MenuItem } from './menustate.svelte';
import { migrateGame, newGame, newRound, newSlidesRound, type Game, type PickerPolicy, type Player, type Session } from './model';
import { ensureBoard, newBoardGameRound } from './boardgame';
import { newRpgRound } from './rpg';
import { newSession } from './session';
import {
  awardMovesPicker,
  firstPicker,
  nextInTurn,
  pickerAfterClose,
  pickerMenu,
  pickerPolicy,
  pickerSays,
  turnOrderOf,
  upKind,
  whoPickedTile,
  whosUp,
} from './picker';

const PLAYERS: Player[] = [
  { id: 'a', name: 'Ann', color: '#e6194b', startScore: 0 },
  { id: 'b', name: 'Bob', color: '#3cb44b', startScore: 0 },
  { id: 'c', name: 'Cy', color: '#4363d8', startScore: 0 },
];

/** A board (its own policy `picker`) and a slides round, the game's Who picks next `rule`. */
function game(picker?: PickerPolicy, rule?: PickerPolicy) {
  const g = newGame();
  const board = newRound('Round 1');
  if (picker) board.picker = picker;
  g.rounds = [board, newSlidesRound()];
  if (rule) g.settings.picker = rule;
  return g;
}
/** An older game, saved with "Player who gets points picks next" on or off (or without it), as it loads now. */
function older(follows?: boolean): Game {
  const file = JSON.parse(JSON.stringify(game())) as Game & { settings: { pickerFollowsAward?: boolean } };
  if (follows !== undefined) file.settings.pickerFollowsAward = follows;
  return migrateGame(file);
}
const session = (over: Partial<Pick<Session, 'players' | 'currentPickerId' | 'tilePicker' | 'dd' | 'partner'>> = {}) => ({
  players: PLAYERS,
  currentRound: 0,
  currentPickerId: 'a',
  ...over,
});

describe('the picker policy: the round’s, else ⚖ Game rules’ Who picks next', () => {
  it('no policy of its own: as the game’s rule, whoever scores when it has none', () => {
    expect(pickerPolicy(game(), 0)).toBe('award');
    for (const p of ['award', 'stay', 'seat', 'alternate'] as const) expect(pickerPolicy(game(undefined, p), 0)).toBe(p);
  });

  it('an older game’s "Player who gets points picks next": on (or left out) is whoever scores, off the pick staying put', () => {
    expect([older(true), older(), older(false)].map((g) => [g.settings.picker, pickerPolicy(g, 0)])).toEqual([
      [undefined, 'award'],
      [undefined, 'award'],
      ['stay', 'stay'],
    ]);
    for (const g of [older(true), older(false)]) expect('pickerFollowsAward' in g.settings).toBe(false);
    // (Loading it again changes nothing.)
    expect(migrateGame(JSON.parse(JSON.stringify(older(false)))).settings.picker).toBe('stay');
  });

  it('a round’s own policy wins; a round that isn’t a board, or none, goes by the game’s, whoever scores for a board-only one', () => {
    expect(pickerPolicy(game('seat', 'award'), 0)).toBe('seat');
    expect(pickerPolicy(game('award', 'stay'), 0)).toBe('award');
    expect(pickerPolicy(game('seat', 'stay'), 1)).toBe('stay');
    expect(pickerPolicy(game(undefined, 'seat'), 1)).toBe('award');
    expect(pickerPolicy(game(undefined, 'alternate'), 1)).toBe('award');
    expect(pickerPolicy(game('seat'), 9)).toBe('award');
  });

  it('a saved rule that isn’t one, or whoever scores (the default), isn’t kept', () => {
    for (const v of ['random', 'award', 7]) {
      const file = JSON.parse(JSON.stringify(game())) as Game;
      (file.settings as unknown as Record<string, unknown>).picker = v;
      expect('picker' in migrateGame(file).settings).toBe(false);
    }
  });

  it.each([
    ['award', true],
    ['alternate', true],
    ['stay', false],
    ['seat', false],
  ] as const)('a right answer takes the pick in a %s round: %s', (p, moves) => {
    expect(awardMovesPicker(game(p), 0)).toBe(moves);
  });

  it('a right answer never takes the pick in a board game, whatever the rule; other rounds still go by the game’s', () => {
    for (const p of ['award', 'alternate', 'stay', 'seat'] as const) {
      const g = game(undefined, p);
      g.rounds.push(newBoardGameRound());
      expect(awardMovesPicker(g, 2), p).toBe(false);
      // (A slides round goes by the game's: whoever scores, unless it keeps the pick.)
      expect(awardMovesPicker(g, 1), p).toBe(p !== 'stay');
    }
  });

  it('nor in an adventure whose players take turns: points never change whose turn it is; without turns, the game’s rule', () => {
    const g = game(undefined, 'award');
    const r = newRpgRound(g);
    g.rounds.push(r);
    expect(awardMovesPicker(g, 2)).toBe(true);
    r.turns = true;
    expect(awardMovesPicker(g, 2)).toBe(false);
  });

  it('an old game picks as it did: the award moves the pick with "Player who gets points picks next" on, not with it off', () => {
    expect(awardMovesPicker(older(true), 0)).toBe(true);
    expect(awardMovesPicker(older(false), 0)).toBe(false);
    expect(pickerAfterClose(older(true), session({ currentPickerId: 'b', tilePicker: 'a' }), true)).toBe('b');
    expect(pickerAfterClose(older(false), session({ tilePicker: 'a' }), false)).toBe('a');
  });

  it('the game’s seat order plays a board as a round’s own does: the first seat picks first, the close passes it on', () => {
    const g = game(undefined, 'seat');
    expect(firstPicker(g, { players: PLAYERS }, 0)).toBe('a');
    expect(firstPicker(g, { players: PLAYERS }, 1)).toBeUndefined();
    expect(pickerAfterClose(g, session({ currentPickerId: 'a', tilePicker: 'a' }), true)).toBe('b');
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

  it('nobody was picking as it opened and nobody was named: the seat after the picker now, as ever (never a silent first seat)', () => {
    expect(pickerAfterClose(game('seat'), session({ currentPickerId: 'b', tilePicker: null }), false)).toBe('c');
    expect(pickerAfterClose(game('alternate'), session({ currentPickerId: undefined, tilePicker: null }), false)).toBe('a');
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

describe('the ★ picker chip’s menu', () => {
  const items = (g: Game, over: Parameters<typeof session>[0] = {}, roll = true) => {
    const calls: string[] = [];
    const menu = pickerMenu(g, session(over), {
      make: (id) => calls.push(`make ${id}`),
      next: () => calls.push('next'),
      clear: () => calls.push('clear'),
      roll: roll ? () => calls.push('roll') : undefined,
    });
    return { menu, calls, item: (label: string) => menu.find((e): e is MenuItem => 'label' in e && e.label === label)! };
  };

  it('★ each player (the picker’s own line clears it), ★ Next seat picks, 🏁 Roll-off: who picks, and the rule as a note', () => {
    const { menu, calls, item } = items(game('seat'));
    expect(
      menu.map((e) => ('label' in e ? `${e.label}${e.keys ? ` [${e.keys}]` : ''}${e.disabled ? ' (greyed)' : ''}` : 'heading' in e ? `# ${e.heading}` : '—')),
    ).toEqual([
      '# Who picks',
      '★ Ann picks now · ☆ Clear',
      '★ Bob [P, 2]',
      '★ Cy [P, 3]',
      '—',
      '★ Next seat picks (Bob) [Shift+P]',
      '🏁 Roll-off: who picks [O]',
      '—',
      '# Rule: in seat order (this round)',
    ]);
    item('★ Cy').onclick();
    item('★ Next seat picks (Bob)').onclick();
    item('🏁 Roll-off: who picks').onclick();
    item('★ Ann picks now · ☆ Clear').onclick();
    expect(calls).toEqual(['make c', 'next', 'roll', 'clear']);
  });

  it('★ Next seat picks in every policy; nobody picks yet: ★ First seat picks; no roll where it can’t be used; the game’s rule named so', () => {
    const { menu, item } = items(game(undefined, 'stay'), { currentPickerId: undefined }, false);
    expect(item('★ First seat picks (Ann)').disabled).toBeFalsy();
    expect(menu.some((e) => 'label' in e && e.label.startsWith('★ Next seat picks'))).toBe(false);
    expect(menu.some((e) => 'label' in e && e.label.startsWith('🏁'))).toBe(false);
    expect(menu.at(-1)).toEqual({ heading: 'Rule: the picker keeps the pick (⚖ Game rules)' });
    // Alone: nobody to pass to.
    expect(items(game(), { players: [PLAYERS[0]] }).item('★ Next seat picks (Ann)').disabled).toBe(true);
  });
});

describe('who’s up: the board’s picker, a board game’s turn', () => {
  /** A board, a board game, a slides round and a Final; Ann picks, Bob has the board game's turn. */
  function show() {
    const g = game();
    const bg = newBoardGameRound();
    g.rounds = [g.rounds[0], bg, newSlidesRound()];
    g.players = PLAYERS.map(({ id, name, color }) => ({ id, name, color }));
    const s = newSession(g);
    s.players = PLAYERS.map((p) => ({ ...p }));
    const bs = ensureBoard(s, g, bg);
    bs.order = ['a', 'b', 'c'];
    bs.turn = 1;
    s.currentPickerId = 'a';
    return { g, s, bs };
  }

  it('on a board (and on a clue) it’s the picker; nobody picking: nobody', () => {
    const { g, s } = show();
    for (const phase of ['board', 'clue'] as const) {
      s.phase = phase;
      expect([upKind(g, s), whosUp(g, s)]).toEqual(['pick', 'a']);
    }
    s.currentPickerId = undefined;
    expect(whosUp(g, s)).toBeUndefined();
  });

  it('in a board game it’s whose turn it is, never a picker left over; a player who left is nobody', () => {
    const { g, s, bs } = show();
    s.phase = 'boardgame';
    s.currentRound = 1;
    expect([upKind(g, s), whosUp(g, s)]).toEqual(['turn', 'b']);
    s.players = s.players.filter((p) => p.id !== 'b');
    expect(whosUp(g, s)).toBeUndefined();
    bs.turn = 2;
    expect(whosUp(g, s)).toBe('c');
  });

  it('every other round (slides, an RPG, the Final) keeps the game’s picker', () => {
    const { g, s } = show();
    s.currentRound = 2;
    for (const phase of ['slides', 'rpg', 'final'] as const) {
      s.phase = phase;
      expect([upKind(g, s), whosUp(g, s)]).toEqual(['pick', 'a']);
    }
  });
});

describe('who picked the open tile: one read, for the close and a tile card', () => {
  const dd = (playerId?: string): Session['dd'] => ({ stage: 'question', ...(playerId ? { playerId } : {}) });
  const partner = (pickerId?: string): Session['partner'] => ({ clue: 'q', stage: 'live', giver: 'partner', ...(pickerId ? { pickerId } : {}) });

  it('a Daily Double’s player, else a partner clue’s picker, else the tile’s note (nobody counts), else the picker now', () => {
    expect(whoPickedTile(session({ tilePicker: 'a', dd: dd('c') }))).toBe('c');
    expect(whoPickedTile(session({ tilePicker: 'a', partner: partner('b') }))).toBe('b');
    expect(whoPickedTile(session({ tilePicker: 'b' }))).toBe('b');
    expect(whoPickedTile(session({ tilePicker: null }))).toBeNull();
    expect(whoPickedTile(session({ tilePicker: null, dd: dd('c') }))).toBe('c');
    // (An older save, from before the note was kept: the picker now.)
    expect(whoPickedTile(session({ currentPickerId: 'b' }))).toBe('b');
    // A Daily Double or partner clue naming nobody (or a player who has left): the next line of the read.
    expect(whoPickedTile(session({ tilePicker: 'a', dd: dd() }))).toBe('a');
    expect(whoPickedTile(session({ tilePicker: 'a', dd: dd('gone'), partner: partner('gone') }))).toBe('a');
    expect(whoPickedTile(session({ tilePicker: 'a', partner: partner() }))).toBe('a');
  });

  it('seat order: Ann picked a plain tile, the seat after Ann; a Daily Double the host gave to Cy, the seat after Cy', () => {
    const g = game('seat');
    expect(pickerAfterClose(g, session({ currentPickerId: 'a', tilePicker: 'a' }), false)).toBe('b');
    expect(pickerAfterClose(g, session({ currentPickerId: 'a', tilePicker: 'a', dd: dd('c') }), true)).toBe('a');
    expect(pickerAfterClose(g, session({ currentPickerId: 'a', tilePicker: 'b', dd: dd('c') }), false)).toBe('a');
  });

  it('nobody was picking, a Daily Double opened and the host named Bob: the seat after Bob, not the first seat', () => {
    expect(pickerAfterClose(game('seat'), session({ currentPickerId: undefined, tilePicker: null, dd: dd('b') }), false)).toBe('c');
    expect(pickerAfterClose(game('alternate'), session({ currentPickerId: undefined, tilePicker: null, dd: dd('b') }), false)).toBe('c');
  });

  it('a partner clue goes by its picker as the host changed it, from a plain note or nobody', () => {
    expect(pickerAfterClose(game('seat'), session({ tilePicker: 'a', partner: partner('b') }), true)).toBe('c');
    expect(pickerAfterClose(game('seat'), session({ currentPickerId: undefined, tilePicker: null, partner: partner('b') }), false)).toBe('c');
  });

  it('Ann picked it and left, the ★ went to Bob, the host gave the Daily Double to Cy: Bob, the pick passed on once', () => {
    // (Four seats, so the seat after Cy is Dan, not Bob: counting on from Cy would pass the pick on a second time.)
    const left = [...PLAYERS.filter((p) => p.id !== 'a'), { id: 'd', name: 'Dan', color: '#f58231', startScore: 0 }];
    expect(pickerAfterClose(game('seat'), session({ players: left, currentPickerId: 'b', tilePicker: 'a', dd: dd('c') }), false)).toBe('b');
    expect(pickerAfterClose(game('alternate'), session({ players: left, currentPickerId: 'b', tilePicker: 'a', dd: dd('c') }), false)).toBe('b');
  });

  it('the player the host named left too: the tile’s note', () => {
    const left = PLAYERS.filter((p) => p.id !== 'c');
    expect(pickerAfterClose(game('seat'), session({ players: left, tilePicker: 'a', dd: dd('c') }), false)).toBe('b');
  });

  it('keeps the pick, or a right answer takes it: the ★ as it is, whoever the host named', () => {
    expect(pickerAfterClose(game('stay'), session({ currentPickerId: 'a', tilePicker: 'a', dd: dd('c') }), false)).toBe('a');
    expect(pickerAfterClose(game('award'), session({ currentPickerId: 'b', tilePicker: 'a', dd: dd('c') }), true)).toBe('b');
    expect(pickerAfterClose(game('alternate'), session({ currentPickerId: 'c', tilePicker: 'a', dd: dd('c') }), true)).toBe('c');
  });
});
