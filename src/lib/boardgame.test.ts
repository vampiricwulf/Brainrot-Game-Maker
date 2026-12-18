import { describe, expect, it } from 'vitest';
import { linkMoverDice, migrateGame, newGame, type BoardGameRound, type BoardGameState, type Game } from './model';
import { goToRound, newSession, rebaseSession } from './session';
import { newDice, newWheel } from './tools';
import type { SpaceSeen } from './hidden';
import {
  waysOn,
  ensureBoard,
  movePlayer,
  moveInOrder,
  newBoardGameRound,
  newBoardSpace,
  nextSpaceName,
  nextTurn,
  skipTurns,
  sendTo,
  shownSpace,
  HOP_MS,
  walk,
  waysNow,
  currentPlayer,
  boardGameProblems,
  closeUpOver,
  moverPreset,
  moverPick,
  moverTyped,
  moverValue,
  moverWords,
  moverWheelNoNumbers,
  nameShown,
  setNameShown,
  nameShownLabel,
  setAllNamesShown,
  allNamesLabel,
  rimSpots,
  spaceNumber,
  spaceToward,
  wayToward,
  forkArrows,
  markByHand,
  turnPlayed,
  clampSteps,
  stepsIn,
  MAX_STEPS,
  placeTokens,
  tokenRadius,
  spaceListShown,
  newSpaceSpot,
  endSpace,
  raceLine,
  raceWinner,
  raceWonNow,
  SPACE_LOOKS,
  spaceHiddenInPlay,
  setSpaceHiddenInPlay,
} from './boardgame';
import { hiddenLook } from './hidden';

/** A loop of 12 plus a fork: space 3 can also go to a shortcut that rejoins at space 6. */
function setup(): { game: Game; round: BoardGameRound; ids: string[] } {
  const game = newGame();
  game.players = [
    { id: 'a', name: 'Ann', color: '#e6194b' },
    { id: 'b', name: 'Bob', color: '#3cb44b' },
  ];
  const round = newBoardGameRound('Board');
  const ids = round.spaces.map((s) => s.id);
  const cut = newBoardSpace(900, 540, 'Shortcut');
  cut.next = [ids[5]];
  round.spaces.push(cut);
  round.spaces[2].next.push(cut.id);
  round.zones.push({ id: 'shadow', name: 'Shadow Realm', slide: { background: {}, elements: [] } });
  game.rounds.push(round);
  return { game, round, ids };
}

describe('board game: Spaces act by themselves (HOST-UX-SPEC 3.3)', () => {
  it('a new board has the rule; a round saved without it keeps confirming, and a wrong value goes', () => {
    expect(newBoardGameRound('Board').selfRun).toBe(true);
    const game = newGame();
    const old = newBoardGameRound('Old');
    delete old.selfRun;
    const odd = { ...newBoardGameRound('Odd'), selfRun: 'yes' } as unknown as BoardGameRound;
    game.rounds.push(old, odd, newBoardGameRound('New'));
    const out = migrateGame(JSON.parse(JSON.stringify(game)));
    expect(out.rounds.map((r) => (r as BoardGameRound).selfRun)).toEqual([undefined, undefined, true]);
  });
});

describe('board game: moving', () => {
  it('starts everyone on Start, in player order', () => {
    const { game, round, ids } = setup();
    const session = newSession(game);
    const bs = ensureBoard(session, game, round);
    expect(bs.positions).toEqual({ a: { space: ids[0] }, b: { space: ids[0] } });
    expect(bs.order).toEqual(['a', 'b']);
    expect(currentPlayer(bs)).toBe('a');
    nextTurn(bs);
    nextTurn(bs);
    expect(currentPlayer(bs)).toBe('a');
    nextTurn(bs, -1);
    expect(currentPlayer(bs)).toBe('b');
  });

  it('◀ Previous turn then ▶ Next turn keeps a 🔁 Roll again the turn left had earned', () => {
    const { game, round } = setup();
    game.players.push({ id: 'c', name: 'Cy', color: '#4363d8' });
    const bs = ensureBoard(newSession(game), game, round);
    expect(bs.order).toEqual(['a', 'b', 'c']);
    nextTurn(bs);
    bs.again = 'b'; // Bob lands on 🔁 Roll again.
    nextTurn(bs, -1);
    expect(currentPlayer(bs)).toBe('a');
    expect(bs.again).toBeUndefined();
    nextTurn(bs);
    expect(currentPlayer(bs)).toBe('b');
    expect(bs.again).toBe('b');
    nextTurn(bs);
    expect(currentPlayer(bs)).toBe('b');
    nextTurn(bs);
    expect(currentPlayer(bs)).toBe('c');
  });

  it('◀ Previous turn gives back a 🔁 Roll again the turn before used up', () => {
    const { game, round } = setup();
    game.players.push({ id: 'c', name: 'Cy', color: '#4363d8' });
    const bs = ensureBoard(newSession(game), game, round);
    bs.again = 'a'; // Ann rolls again.
    nextTurn(bs);
    expect(currentPlayer(bs)).toBe('a');
    nextTurn(bs, -1);
    expect(currentPlayer(bs)).toBe('a');
    expect(bs.again).toBe('a');
    nextTurn(bs);
    expect(currentPlayer(bs)).toBe('a');
    expect(bs.again).toBeUndefined();
    nextTurn(bs);
    expect(currentPlayer(bs)).toBe('b');
  });

  it("counts a move for its turn only: a lone player's next turn (or 🔁 Roll again) has its move to make", () => {
    const { game, round } = setup();
    const bs = ensureBoard(newSession(game), game, round);
    movePlayer(round, bs, 'a', 2);
    expect(bs.last?.turn).toBe(bs.turns ?? 0);
    nextTurn(bs);
    expect(bs.last?.turn).not.toBe(bs.turns);
  });

  it('steps along the loop, remembering the spaces passed and the one landed on', () => {
    const { game, round, ids } = setup();
    const session = newSession(game);
    const bs = ensureBoard(session, game, round);
    // Start is the 12th step around: from space 10, 4 steps pass 11, 12 and Start, and land on space 2.
    sendTo(bs, ['a'], { space: ids[9] });
    expect(movePlayer(round, bs, 'a', 4)).toBe('Landed on Space 2');
    expect(bs.last).toEqual({ playerId: 'a', passed: [ids[10], ids[11], ids[0]], landed: ids[1], turn: 0, id: expect.any(String) });
    expect(bs.hop?.path).toEqual([ids[9], ids[10], ids[11], ids[0], ids[1]]);
  });

  it('stops at a fork and goes on the way the host picks', () => {
    const { game, round, ids } = setup();
    const session = newSession(game);
    const bs = ensureBoard(session, game, round);
    const cut = round.spaces.at(-1)!;
    expect(movePlayer(round, bs, 'a', 5)).toBe('At Space 3: which way? (3 to go)');
    expect(bs.fork).toEqual({ playerId: 'a', at: ids[2], stepsLeft: 3 });
    expect(bs.positions.a.space).toBe(ids[2]);
    expect(movePlayer(round, bs, 'a', bs.fork!.stepsLeft, cut.id)).toBe('Landed on Space 7');
    expect(bs.fork).toBeUndefined();
    // Passed on the whole move: Space 2, Space 3 (the fork), the Shortcut, Space 6.
    expect(bs.last).toEqual({ playerId: 'a', passed: [ids[1], ids[2], cut.id, ids[5]], landed: ids[6], turn: 0, id: expect.any(String) });
  });

  it('going back into a space two ways lead to, asks which way back and goes that way', () => {
    const { game, round, ids } = setup();
    const session = newSession(game);
    const bs = ensureBoard(session, game, round);
    const cut = round.spaces.at(-1)!;
    sendTo(bs, ['a'], { space: ids[5] });
    expect(movePlayer(round, bs, 'a', -1)).toBe('At Space 6: which way? (1 to go)');
    expect(bs.fork).toEqual({ playerId: 'a', at: ids[5], stepsLeft: -1 });
    // The host panel offers the ways the move saw: back to Space 5, or back along the Shortcut.
    expect(waysOn(round, ids[5], bs.prev?.a, bs.fork!.stepsLeft < 0)).toEqual([ids[4], cut.id]);
    expect(movePlayer(round, bs, 'a', bs.fork!.stepsLeft, cut.id)).toBe('Landed on Shortcut');
    expect(bs.fork).toBeUndefined();
  });

  it('moves backwards, and shows the move one space at a time', () => {
    const { game, round, ids } = setup();
    const session = newSession(game);
    const bs = ensureBoard(session, game, round);
    movePlayer(round, bs, 'b', -2);
    expect(bs.positions.b.space).toBe(ids[10]);
    const at = bs.hop!.at;
    expect(shownSpace(bs, 'b', at)).toBe(ids[0]);
    expect(shownSpace(bs, 'b', at + HOP_MS)).toBe(ids[11]);
    expect(shownSpace(bs, 'b', at + HOP_MS * 5)).toBe(ids[10]);
    expect(walk(round, ids[0], 0).path).toEqual([]);
  });

  it('a move back says so: landing on Start that way doesn’t count as passing it', () => {
    const { game, round, ids } = setup();
    const session = newSession(game);
    const bs = ensureBoard(session, game, round);
    movePlayer(round, bs, 'a', 2);
    expect(bs.last).toEqual({ playerId: 'a', passed: [ids[1]], landed: ids[2], turn: 0, id: expect.any(String) });
    const first = bs.last!.id;
    // Space 3 says "Back 2": exactly onto Start (the turn's first landing goes on with it).
    movePlayer(round, bs, 'a', -2);
    expect(bs.last).toEqual({ playerId: 'a', passed: [], landed: ids[0], turn: 0, back: true, id: expect.any(String), was: [first] });
    movePlayer(round, bs, 'a', 1);
    expect(bs.last?.back).toBeUndefined();
  });

  it('sends players to an off-board zone and back', () => {
    const { game, round, ids } = setup();
    const session = newSession(game);
    const bs = ensureBoard(session, game, round);
    sendTo(bs, ['a', 'b'], { zone: 'shadow' });
    expect(bs.positions.a).toEqual({ zone: 'shadow' });
    expect(movePlayer(round, bs, 'a', 3)).toMatch(/aren’t on the board/);
    sendTo(bs, ['a'], { space: ids[4] });
    expect(bs.positions.a).toEqual({ space: ids[4] });
  });

  it('keeps the turn with the same player when players join or leave', () => {
    const { game, round } = setup();
    const session = newSession(game);
    const bs = ensureBoard(session, game, round);
    nextTurn(bs);
    session.players = session.players.filter((p) => p.id !== 'a');
    session.players.push({ id: 'c', name: 'Cat', color: '#4363d8', startScore: 0 });
    ensureBoard(session, game, round);
    expect(bs.order).toEqual(['b', 'c']);
    expect(currentPlayer(bs)).toBe('b');
  });

  it('passes the turn on when the player whose turn it is leaves', () => {
    const { game, round } = setup();
    game.players.push({ id: 'c', name: 'Cat', color: '#4363d8' });
    const session = newSession(game);
    const bs = ensureBoard(session, game, round);
    nextTurn(bs);
    session.players = session.players.filter((p) => p.id !== 'b');
    ensureBoard(session, game, round);
    expect(currentPlayer(bs)).toBe('c');
    // The last in the order: the turn goes round to the first.
    session.players.push({ id: 'd', name: 'Dee', color: '#f58231', startScore: 0 });
    ensureBoard(session, game, round);
    nextTurn(bs);
    expect(currentPlayer(bs)).toBe('d');
    session.players = session.players.filter((p) => p.id !== 'd');
    ensureBoard(session, game, round);
    expect(currentPlayer(bs)).toBe('a');
  });

  it('flags a board that is too small, and paths that end', () => {
    const { game, round } = setup();
    expect(boardGameProblems(game, round, 'Board', 1)).toEqual([]);
    // One end is the finish (a race to it): fine.
    round.spaces.at(-1)!.next = [];
    expect(boardGameProblems(game, round, 'Board', 1)).toEqual([]);
    // Two, and players get stuck at one: the line names them and goes to the first.
    round.spaces[8].next = [];
    expect(boardGameProblems(game, round, 'Board', 1)).toEqual([
      {
        text: 'Board: the path ends at “Space 9” and “Shortcut” (players stop there)',
        tab: 1,
        level: 'info',
        place: { tab: 'round', round: round.id, part: { kind: 'space', space: round.spaces[8].id } },
      },
    ]);
  });

  it('links the movement dice by id: a rename keeps them, a delete is on the checklist', () => {
    const { game, round } = setup();
    game.dice.push({ id: 'big', name: 'Big dice', showTotal: true, dice: [{ id: 'd', sides: 6, count: 2 }] });
    // A game saved before: the dice by name. Opening it links them, once.
    round.mover = { kind: 'dice', dice: 'Big dice' };
    linkMoverDice(game);
    expect(round.mover).toEqual({ kind: 'dice', dice: 'Big dice', diceId: 'big' });
    game.dice[0].name = 'Huge dice';
    expect(moverPreset(game, round)?.name).toBe('Huge dice');
    linkMoverDice(game);
    expect(round.mover).toEqual({ kind: 'dice', dice: 'Big dice', diceId: 'big' });
    expect(boardGameProblems(game, round, 'Board', 1)).toEqual([]);
    game.dice = [];
    expect(moverPreset(game, round)).toBeUndefined();
    expect(boardGameProblems(game, round, 'Board', 1).map((p) => p.text)).toEqual(['Board: the movement dice no longer exist (pick others in Move by)']);
    // Standard dice typed in aren't linked to anything.
    round.mover = { kind: 'dice', dice: '2d6' };
    linkMoverDice(game);
    expect(round.mover).toEqual({ kind: 'dice', dice: '2d6' });
    expect(boardGameProblems(game, round, 'Board', 1)).toEqual([]);
    // Old games that named the dice by id link them too.
    game.dice.push({ id: 'old', name: 'Old', showTotal: false, dice: [{ id: 'd', sides: 4, count: 1 }] });
    round.mover = { kind: 'dice', dice: 'old' };
    linkMoverDice(game);
    expect(round.mover).toEqual({ kind: 'dice', dice: 'Old', diceId: 'old' });
  });

  it('flags a movement wheel whose slices name no number (a spin can’t fill in the steps)', () => {
    const { game, round } = setup();
    const wheel = newWheel('Move', ['One', 'Two', 'Lose a turn']);
    game.wheels.push(wheel);
    round.mover = { kind: 'wheel', wheel: wheel.id };
    expect(moverWheelNoNumbers(game, round)).toBe(true);
    expect(boardGameProblems(game, round, 'Board', 1)).toEqual([
      {
        text: 'Board: the movement wheel’s slices have no numbers, so a spin won’t fill in the steps (name them “3”, “Move 3”, “Back 2”)',
        tab: 1,
        level: 'warn',
        place: { tab: 'round', round: round.id },
      },
    ]);
    // One with a number will do (the rest can be words on purpose), as will ＋ Add wheel…'s “Option 1”…
    wheel.segments[1].label = 'Back 2';
    expect(moverWheelNoNumbers(game, round)).toBe(false);
    expect(moverWheelNoNumbers(game, { ...round, mover: { kind: 'dice', dice: 'd6' } })).toBe(false);
    expect(boardGameProblems(game, round, 'Board', 1)).toEqual([]);
  });

  it('flags Send to buttons whose space or zone was deleted', () => {
    const { game, round, ids } = setup();
    round.spaces[4].onLand = [
      { id: 'z', do: 'goto', zone: 'shadow', who: 'ask' },
      { id: 's', do: 'goto', space: ids[7], who: 'ask' },
    ];
    expect(boardGameProblems(game, round, 'Board', 1)).toEqual([]);
    round.zones = [];
    round.spaces = round.spaces.filter((s) => s.id !== ids[7]);
    expect(boardGameProblems(game, round, 'Board', 1).map((p) => p.text)).toContain('Board: 2 buttons on spaces point nowhere (on “Space 5”)');
    round.spaces[4].onLand!.pop();
    expect(boardGameProblems(game, round, 'Board', 1).find((p) => p.text.includes('button'))).toEqual({
      text: 'Board: a button on “Space 5” points nowhere',
      tab: 1,
      level: 'warn',
      place: { tab: 'round', round: round.id, part: { kind: 'space', space: ids[4] } },
    });
  });

  it('flags a zone’s own button that points nowhere, going to the zone (MERGES-3-SPEC §Z.5)', () => {
    const { game, round, ids } = setup();
    round.zones[0].actions = [
      { id: 'e', do: 'goto', space: ids[0], who: 'ask' },
      { id: 'w', do: 'wheel', wheel: 'gone' },
    ];
    expect(boardGameProblems(game, round, 'Board', 1).find((p) => p.text.includes('button'))).toEqual({
      text: 'Board: a button on “Shadow Realm” points nowhere',
      tab: 1,
      level: 'warn',
      place: { tab: 'round', round: round.id, part: { kind: 'zone', zone: 'shadow' } },
    });
    round.spaces = round.spaces.filter((s) => s.id !== ids[0]);
    expect(boardGameProblems(game, round, 'Board', 1).map((p) => p.text)).toContain('Board: 2 buttons on zones point nowhere (on “Shadow Realm”)');
    // (Sending a player to a zone, and back, is as it was.)
    const session = newSession(game);
    const bs = ensureBoard(session, game, round);
    sendTo(bs, ['a'], { zone: 'shadow' });
    expect(bs.positions.a).toEqual({ zone: 'shadow' });
    sendTo(bs, ['a'], { space: ids[3] });
    expect(bs.positions.a).toEqual({ space: ids[3] });
  });

  it('names new spaces with a number no space has yet', () => {
    const { round } = setup();
    expect(nextSpaceName(round)).toBe('Space 14'); // 12 around the loop, plus the shortcut
    round.spaces = round.spaces.filter((s) => s.name !== 'Space 3' && s.name !== 'Shortcut');
    expect(nextSpaceName(round)).toBe('Space 13');
  });
});

describe('board game: two-way links and one space at a time', () => {
  /** A line A ↔ B ↔ C, with C also leading on to D. */
  function line() {
    const game = newGame();
    game.players = [{ id: 'a', name: 'Ann', color: '#e6194b' }];
    const round = newBoardGameRound('Line');
    const [A, B, C, D] = ['A', 'B', 'C', 'D'].map((n, i) => newBoardSpace(200 + i * 300, 500, n));
    A.next = [B.id];
    B.next = [A.id, C.id];
    C.next = [B.id, D.id];
    round.spaces = [A, B, C, D];
    round.mover = { kind: 'step' };
    game.rounds.push(round);
    const session = newSession(game);
    return { round, bs: ensureBoard(session, game, round), A, B, C, D };
  }

  it('never walks straight back along a two-way link unless it is the only way', () => {
    const { round, bs, A, B, C, D } = line();
    expect(movePlayer(round, bs, 'a', 2)).toBe('Landed on C');
    expect(waysOn(round, C.id, bs.prev?.a)).toEqual([D.id]);
    // From D (a dead end) nothing; sent back to B from A's side, the only onward way is C.
    expect(waysOn(round, B.id, A.id)).toEqual([C.id]);
    // Teleported: every way is open again.
    sendTo(bs, ['a'], { space: B.id });
    expect(waysOn(round, B.id, bs.prev?.a)).toEqual([A.id, C.id]);
    // One space, picking the way.
    expect(movePlayer(round, bs, 'a', 1, A.id)).toBe('Landed on A');
    // At A the only link is back to B, so it may turn around.
    expect(waysOn(round, A.id, bs.prev?.a)).toEqual([B.id]);
  });

  it('a deleted space’s ways on go to the spaces before it, not back to themselves', () => {
    const { round, A, B, C, D } = line();
    // C leads back to B and on to D: B now leads back to A and on to D.
    expect(closeUpOver(round, C)).toBe(true);
    expect(B.next).toEqual([A.id, D.id]);
    // A dead end: the space before it is one now.
    expect(closeUpOver(round, D)).toBe(false);
    expect(B.next).toEqual([A.id]);
    // A fork (Space 3 leads to Space 4 and the Shortcut): Space 2 leads both ways now, so the loop isn't cut.
    const { round: loop, ids } = setup();
    closeUpOver(loop, loop.spaces[2]);
    expect(loop.spaces[1].next).toEqual([ids[3], loop.spaces[12].id]);
  });

  it('knows which spaces the host can click to move on: a one-space board’s ways, or a fork’s', () => {
    const { round, bs, A, B, C } = line();
    // One space a turn, from A: only B.
    expect(waysNow(round, bs)).toEqual({ playerId: 'a', steps: 1, ways: [B.id] });
    movePlayer(round, bs, 'a', 1, B.id);
    // Moved this turn: none (a click opens the space's card), until their next turn.
    expect(waysNow(round, bs)).toBeNull();
    nextTurn(bs);
    expect(waysNow(round, bs)?.ways).toEqual([C.id]);
    // A dice board has none, until a move stops at a fork.
    round.mover = { kind: 'dice', dice: 'd6' };
    expect(waysNow(round, bs)).toBeNull();
    sendTo(bs, ['a'], { space: B.id });
    movePlayer(round, bs, 'a', 3);
    expect(waysNow(round, bs)).toEqual({ playerId: 'a', steps: 3, ways: [A.id, C.id] });
  });
});

describe('board game: turn order', () => {
  it('moves a player to another place in the order, and whoever’s turn it is keeps it', () => {
    const { game, round } = setup();
    game.players.push({ id: 'c', name: 'Cat', color: '#4363d8' }, { id: 'd', name: 'Dan', color: '#f58231' });
    const bs = ensureBoard(newSession(game), game, round);
    nextTurn(bs);
    expect(currentPlayer(bs)).toBe('b');
    moveInOrder(bs, 3, 0);
    expect(bs.order).toEqual(['d', 'a', 'b', 'c']);
    expect(currentPlayer(bs)).toBe('b');
    moveInOrder(bs, 2, 3);
    expect(bs.order).toEqual(['d', 'a', 'c', 'b']);
    expect(currentPlayer(bs)).toBe('b');
    // Out of range: nothing moves.
    moveInOrder(bs, 0, 4);
    expect(bs.order).toEqual(['d', 'a', 'c', 'b']);
  });
});

describe('board game: skipped turns and rolling again', () => {
  const state = () => ({ positions: {}, order: ['a', 'b', 'c'], turn: 0 }) as BoardGameState;

  it('passes over players who skip, one turn each time', () => {
    const bs = state();
    skipTurns(bs, ['b'], 2);
    expect(nextTurn(bs)).toEqual(['b']);
    expect(bs.turn).toBe(2);
    expect(bs.skips).toEqual({ b: 1 });
    nextTurn(bs);
    expect(nextTurn(bs)).toEqual(['b']);
    expect(bs.turn).toBe(2);
    expect(bs.skips).toBeUndefined();
    // Going back is the turn before (a's), and the skip that turn used up is owed again (with the one added since).
    skipTurns(bs, ['b']);
    nextTurn(bs, -1);
    expect([bs.turn, bs.skips]).toEqual([0, { b: 2 }]);
    // Back again (nothing remembered further): just the player before.
    nextTurn(bs, -1);
    expect(bs.turn).toBe(2);
  });

  it('goes back to the turn before a Roll again, with its move', () => {
    const bs = state();
    bs.last = { playerId: 'a', passed: [], landed: 'x', turn: 0 };
    bs.again = 'a';
    nextTurn(bs);
    expect(bs.turn).toBe(0);
    nextTurn(bs, -1);
    expect([bs.turn, bs.again, bs.last?.playerId]).toEqual([0, 'a', 'a']);
  });

  it('never loops forever when everyone skips', () => {
    const bs = state();
    skipTurns(bs, ['a', 'b', 'c']);
    nextTurn(bs);
    expect(bs.skips).toBeUndefined();
  });

  it('gives the turn back to a player who rolls again, before any skips', () => {
    const bs = state();
    bs.again = 'a';
    skipTurns(bs, ['b']);
    expect(nextTurn(bs)).toEqual([]);
    expect([bs.turn, bs.again]).toEqual([0, undefined]);
    expect(nextTurn(bs)).toEqual(['b']);
  });
});

describe('board game: tokens on a space', () => {
  it('sit along the top of its rim, clear of its number and name, and apart from each other', () => {
    for (const [n, r] of [
      [1, 42],
      [2, 42],
      [3, 42],
      [4, 32],
      [6, 32],
      [8, 32],
    ]) {
      const spots = rimSpots(n, r);
      expect(spots).toHaveLength(n);
      for (const s of spots) {
        // Out past the space's middle (its number), and never below its sides (its name is under it).
        expect(Math.hypot(s.dx, s.dy)).toBeGreaterThanOrEqual(58 + r - 13);
        expect(s.dy).toBeLessThanOrEqual(r);
      }
      for (let i = 1; i < n; i++) expect(Math.hypot(spots[i].dx - spots[i - 1].dx, spots[i].dy - spots[i - 1].dy)).toBeGreaterThanOrEqual(2 * r - 1);
    }
    expect(rimSpots(1, 42)[0]).toEqual({ dx: 0, dy: -88 });
  });

  it('keep off a space nearby: 7 or 8 on the 20-space loop’s Start stay clear of Space 2, smaller, along the rim', () => {
    const near = [
      { x: 489, y: 250 },
      { x: 300, y: 443 },
    ];
    for (const n of [7, 8]) {
      const { r, spots } = placeTokens(300, 250, n, 0, 1080, near);
      for (const s of spots) {
        // (A token may tuck over a space's rim, as over its own.)
        for (const o of near) expect(Math.hypot(s.x - o.x, s.y - o.y)).toBeGreaterThanOrEqual(58 + r - 12);
        expect(Math.hypot(s.x - 300, s.y - 250)).toBeGreaterThanOrEqual(58 + r - 13);
        expect(s.y - 250).toBeLessThanOrEqual(r);
      }
    }
    // Nothing near, or far enough (280 apart): today's spots.
    const today = rimSpots(8, 32).map((s) => ({ x: 300 + s.dx, y: 250 + s.dy }));
    expect(placeTokens(300, 250, 8, 0, 1080)).toEqual({ r: 32, spots: today });
    expect(placeTokens(300, 250, 8, 0, 1080, [{ x: 580, y: 250 }])).toEqual({ r: 32, spots: today });
  });
});

describe('board game: moving back where ways split or meet', () => {
  it('goes back the way the player came, not along the other way into the space', () => {
    const { game, round, ids } = setup();
    const session = newSession(game);
    const bs = ensureBoard(session, game, round);
    const cut = round.spaces.at(-1)!;
    // Start → Space 3 (the fork), then along the Shortcut to Space 6, where it meets the main way.
    movePlayer(round, bs, 'a', 2);
    expect(movePlayer(round, bs, 'a', 2, cut.id)).toBe('Landed on Space 6');
    expect(movePlayer(round, bs, 'a', -1)).toBe('Landed on Shortcut');
    // Two back from Space 6 the other time, after coming along the main way.
    sendTo(bs, ['b'], { space: ids[2] });
    movePlayer(round, bs, 'b', 3, ids[3]);
    expect(bs.positions.b.space).toBe(ids[5]);
    expect(movePlayer(round, bs, 'b', -2)).toBe('Landed on Space 4');
  });

  it('after a move back onto a fork, the next move forward asks which way again', () => {
    const { game, round, ids } = setup();
    const session = newSession(game);
    const bs = ensureBoard(session, game, round);
    sendTo(bs, ['a'], { space: ids[2] });
    expect(movePlayer(round, bs, 'a', 1, ids[3])).toBe('Landed on Space 4');
    expect(movePlayer(round, bs, 'a', -1)).toBe('Landed on Space 3');
    expect(movePlayer(round, bs, 'a', 2)).toBe('At Space 3: which way? (2 to go)');
    expect(waysNow(round, bs)?.ways).toEqual([ids[3], round.spaces.at(-1)!.id]);
  });
});

describe('board game: 🙈 Hidden in play, as ? or blurred', () => {
  it('the editor’s select: Not hidden, Hidden as ?, Hidden, blurred; every hidden look is secret', () => {
    expect(SPACE_LOOKS.map(([, l]) => l)).toEqual(['Not hidden', 'Hidden as ?', 'Hidden, blurred']);
    const s = newBoardSpace(0, 0, 'Trap');
    expect(spaceHiddenInPlay(s)).toBe('');
    setSpaceHiddenInPlay(s, 'blur');
    expect([s.secret, s.hiddenLook, spaceHiddenInPlay(s)]).toEqual([true, 'blur', 'blur']);
    expect(hiddenLook({ kind: 'space', round: 'r', space: s })).toBe('blur');
    setSpaceHiddenInPlay(s, 'tile');
    expect([s.secret, 'hiddenLook' in s, spaceHiddenInPlay(s)]).toEqual([true, false, 'tile']);
    expect(hiddenLook({ kind: 'space', round: 'r', space: s })).toBe('tile');
    setSpaceHiddenInPlay(s, 'blur');
    setSpaceHiddenInPlay(s, '');
    expect(['secret' in s, 'hiddenLook' in s, spaceHiddenInPlay(s)]).toEqual([false, false, '']);
  });

  it('a game file’s look is kept only as the blur, on a secret space', () => {
    const { game, round } = setup();
    const [a, b, c] = round.spaces;
    Object.assign(a, { secret: true, hiddenLook: 'blur' });
    Object.assign(b, { hiddenLook: 'blur' });
    Object.assign(c, { secret: true, hiddenLook: 'gone' });
    const back = migrateGame(JSON.parse(JSON.stringify(game)));
    const spaces = (back.rounds.find((r) => r.id === round.id) as BoardGameRound).spaces;
    expect(spaces.slice(0, 3).map((x) => [x.secret, x.hiddenLook])).toEqual([
      [true, 'blur'],
      [undefined, undefined],
      [true, undefined],
    ]);
  });
});

describe('board game: what spaces show', () => {
  it('numbers only spaces named “Space N”', () => {
    expect(spaceNumber('Space 12')).toBe('12');
    expect(spaceNumber('Move +3')).toBeUndefined();
    expect(spaceNumber('Back 4')).toBeUndefined();
    expect(spaceNumber('Start')).toBeUndefined();
  });

  it('notes spaces the turn banner can cover on stream: along the top, or the bottom with the scores at the top', () => {
    const { game, round } = setup();
    // The new board's loop starts clear of it.
    expect(boardGameProblems(game, round, 'Board', 1)).toEqual([]);
    round.spaces[1].y = 60;
    expect(boardGameProblems(game, round, 'Board', 1)).toEqual([
      {
        text: 'Board: “Space 2” can be hidden under the turn banner on stream (move it down a little)',
        tab: 1,
        level: 'info',
        place: { tab: 'round', round: round.id, part: { kind: 'space', space: round.spaces[1].id } },
      },
    ]);
    game.theme.scoreBar = 'top';
    round.spaces[1].y = 300;
    expect(boardGameProblems(game, round, 'Board', 1)).toEqual([]);
    round.spaces[7].y = 1040;
    round.spaces[8].y = 1000;
    expect(boardGameProblems(game, round, 'Board', 1).map((p) => p.text)).toEqual([
      'Board: “Space 8” and “Space 9” can be hidden under the turn banner on stream (move them up a little)',
    ]);
  });
});

describe('board game editor: the arrow keys', () => {
  it('go to the nearest space that way', () => {
    const round = newBoardGameRound('Board');
    const sp = (name: string, x: number, y: number) => ({ ...newBoardSpace(x, y, name) });
    const mid = sp('Mid', 500, 500);
    const right = sp('Right', 700, 520);
    const farRight = sp('Far right', 1200, 500);
    const upRight = sp('Up right', 560, 200);
    const down = sp('Down', 480, 800);
    round.spaces = [mid, right, farRight, upRight, down];
    const go = (from: typeof mid, dx: number, dy: number) => spaceToward(round, from, dx, dy)?.name;
    expect(go(mid, 1, 0)).toBe('Right');
    expect(go(right, 1, 0)).toBe('Far right');
    expect(go(farRight, 1, 0)).toBeUndefined();
    expect(go(mid, 0, -1)).toBe('Up right');
    expect(go(mid, 0, 1)).toBe('Down');
    expect(go(right, -1, 0)).toBe('Mid');
    // Something straight ahead comes before something nearer but well off to the side.
    round.spaces.push(sp('Off to the side', 560, 700));
    expect(go(mid, 1, 0)).toBe('Right');
  });
});

describe('board game: a fork’s way by an arrow key (HOST-UX-SPEC 3.2)', () => {
  const round = newBoardGameRound('Board');
  const sp = (name: string, x: number, y: number) => ({ ...newBoardSpace(x, y, name) });
  const fork = sp('Fork', 500, 500);
  const east = sp('East', 800, 540);
  const north = sp('North', 470, 150);
  const west = sp('West', 150, 500);
  const south = sp('South', 520, 900);
  round.spaces = [fork, east, north, west, south];
  const pick = (ways: string[], dir: 'left' | 'right' | 'up' | 'down') => {
    const w = wayToward(round, { at: fork.id, ways }, dir);
    const name = (id: string) => round.spaces.find((s) => s.id === id)?.name;
    return w === null ? null : 'tie' in w ? `tie ${w.tie.map(name).join(' ')}` : name(w.way);
  };

  it('each of four directions picks the way that lies that way', () => {
    const all = [east.id, north.id, west.id, south.id];
    expect([pick(all, 'right'), pick(all, 'up'), pick(all, 'left'), pick(all, 'down')]).toEqual(['East', 'North', 'West', 'South']);
  });

  it('two ways within 15° of each other that way: a tie, picking neither; well apart, the nearer', () => {
    const near = sp('Near east', 800, 470);
    const ne = sp('North-east', 800, 260);
    round.spaces.push(near, ne);
    expect(pick([east.id, near.id], 'right')).toBe('tie Near east East');
    // (East is 7.6° below the arrow's line, North-east 38.7° above it: East.)
    expect(pick([east.id, ne.id], 'right')).toBe('East');
    expect(pick([east.id, ne.id], 'up')).toBe('North-east');
    round.spaces = round.spaces.filter((s) => s !== near && s !== ne);
  });

  it('no way within 60° of the arrow: none', () => {
    expect(pick([east.id], 'left')).toBeNull();
    expect(pick([east.id], 'up')).toBeNull();
    expect(pick([], 'right')).toBeNull();
  });

  it('each way’s button carries the arrow that picks it (the nearer when two do), none for a way no arrow reaches', () => {
    const ne = sp('North-east', 800, 200);
    round.spaces.push(ne);
    expect(forkArrows(round, { at: fork.id, ways: [east.id, ne.id, west.id] })).toEqual({ [east.id]: 'right', [ne.id]: 'up', [west.id]: 'left' });
    round.spaces = round.spaces.filter((s) => s !== ne);
  });
});

describe('board game: a piece put on a space by hand (HOST-UX-SPEC 3.2)', () => {
  it('lists its space as the last move, owing nothing; the turn played before stays played, else it isn’t', () => {
    const { game, round, ids } = setup();
    const s = newSession(game);
    const bs = ensureBoard(s, game, round);
    expect(turnPlayed(bs)).toBe(false);
    markByHand(bs, 'a', ids[4]);
    expect(bs.last).toMatchObject({ playerId: 'a', passed: [], landed: ids[4], byHand: true, turn: 0 });
    expect([bs.last?.played, turnPlayed(bs)]).toEqual([undefined, false]);
    // Ann moves (her turn's own), then Bob is put somewhere by hand: her turn stays played, her landing in `was`.
    movePlayer(round, bs, 'a', 2);
    const hers = bs.last?.id;
    expect(turnPlayed(bs)).toBe(true);
    markByHand(bs, 'b', ids[1]);
    expect([bs.last?.playerId, bs.last?.played, bs.last?.was?.includes(hers!), turnPlayed(bs)]).toEqual(['b', true, true, true]);
    // The next turn: a hand move then plays nothing.
    nextTurn(bs);
    markByHand(bs, 'b', ids[2]);
    expect([bs.last?.played, bs.last?.was, turnPlayed(bs)]).toEqual([undefined, undefined, false]);
  });
});

describe('board game: a typo in the steps', () => {
  it('moves a whole number of steps, at most MAX_STEPS either way, and never shows a long move step by step', () => {
    const { game, round, ids } = setup();
    const session = newSession(game);
    const bs = ensureBoard(session, game, round);
    expect([clampSteps(2.5), clampSteps(-2.4), clampSteps(1e6), clampSteps(-1e6), clampSteps(NaN)]).toEqual([3, -2, MAX_STEPS, -MAX_STEPS, 0]);
    // Around the loop from Space 4 (past the fork at Space 3), 2.5 steps are 3.
    sendTo(bs, ['a'], { space: ids[3] });
    expect(movePlayer(round, bs, 'a', 2.5)).toBe('Landed on Space 7');
    // A million steps take no time: 99 of them, round and round the loop of 12 (99 = 8 laps and 3; no shortcut now).
    round.spaces[2].next = [ids[3]];
    sendTo(bs, ['a'], { space: ids[3] });
    const t0 = Date.now();
    expect(movePlayer(round, bs, 'a', 1e6)).toBe('Landed on Space 7');
    expect(Date.now() - t0).toBeLessThan(500);
    // It jumps straight there on screen, and each space passed is listed once.
    expect(bs.hop?.path).toEqual([ids[3], ids[6]]);
    expect(new Set(bs.last!.passed).size).toBe(bs.last!.passed.length);
    expect(shownSpace(bs, 'a', bs.hop!.at + HOP_MS)).toBe(ids[6]);
    // A short move still steps.
    expect(movePlayer(round, bs, 'a', 2)).toBe('Landed on Space 9');
    expect(bs.hop?.path).toHaveLength(3);
    expect(movePlayer(round, bs, 'a', 0.2)).toBe('No steps to move');
  });
});

describe('board game: the steps a wheel slice or a die face says', () => {
  it('reads the number, going back when the label says back, points left or has a minus', () => {
    const says = (labels: string[]) => labels.map((l) => stepsIn(l));
    expect(says(['3', 'Move 3', '+2', 'Forward 4', '→ 2'])).toEqual([3, 3, 2, 4, 2]);
    expect(says(['Back 2', 'Move back 2', 'Go back 2', '2 back', 'Backtrack 3', '← 2', '◀ 2', '◀️ 2', '⬅ 2', '↩ 3', '-2', '−2'])).toEqual([
      -2, -2, -2, -2, -3, -2, -2, -2, -2, -3, -2, -2,
    ]);
    // "back" inside a word isn't back; no number is null.
    expect(says(['Payback 3', 'Feedback 1', 'Back to Start', 'Lose a turn', ''])).toEqual([3, 1, null, null, null]);
  });
});

describe('board game: resuming after spaces were deleted', () => {
  it('puts players on a deleted space (or zone) back on Start, and forgets the deleted spaces', () => {
    const { game, round, ids } = setup();
    const session = newSession(game);
    goToRound(session, game, 0);
    const bs = session.boardgames![round.id];
    sendTo(bs, ['b'], { zone: 'shadow' });
    movePlayer(round, bs, 'a', 5);
    expect(bs.fork?.at).toBe(ids[2]);
    session.reveals = { [`space:${round.id}/${ids[2]}`]: true, [`space:${round.id}/${ids[3]}`]: true };
    const edited = JSON.parse(JSON.stringify(game)) as Game;
    const r2 = edited.rounds[0] as BoardGameRound;
    r2.spaces = r2.spaces.filter((s) => s.id !== ids[2] && s.id !== ids[1]);
    r2.zones = [];
    rebaseSession(session, game, edited);
    expect(bs.positions).toEqual({ a: { space: ids[0] }, b: { space: ids[0] } });
    expect([bs.fork, bs.hop, bs.prev?.a]).toEqual([undefined, undefined, undefined]);
    // (What the host showed of a deleted space is forgotten; the others' stays.)
    expect(session.reveals).toEqual({ [`space:${round.id}/${ids[3]}`]: true });
    expect(bs.last?.passed.includes(ids[1])).toBe(false);
    // (Moving on from Start needs Space 2, deleted: that's the board's own business, on the editor's checklist.)
    sendTo(bs, ['a'], { space: ids[3] });
    expect(movePlayer(r2, bs, 'a', 1)).toBe('Landed on Space 5');
  });
});

describe('board game: a crowd on one space', () => {
  it('stands in rows of small tokens that don’t cover each other, and stays on the board', () => {
    for (const n of [9, 12, 20, 30]) {
      const r = tokenRadius(n);
      expect(r).toBeLessThan(32);
      const spots = rimSpots(n, r);
      for (let i = 0; i < n; i++)
        for (let j = i + 1; j < n; j++) expect(Math.hypot(spots[i].dx - spots[j].dx, spots[i].dy - spots[j].dy)).toBeGreaterThanOrEqual(2 * r);
      // About as wide as the gap to the next space (300 apart on a new board), not into it.
      for (const s of spots) expect(Math.abs(s.dx) + r).toBeLessThanOrEqual(185);
    }
    // At the left edge, near the top (under the turn banner): moved in and down, all of them.
    const { r, spots } = placeTokens(40, 60, 20, 100, 1000);
    for (const s of spots) {
      expect(s.x - r).toBeGreaterThanOrEqual(8);
      expect(s.y - r).toBeGreaterThanOrEqual(100);
    }
    // A few along the rim, at the right edge.
    for (const s of placeTokens(1900, 500, 3, 100, 1000).spots) expect(s.x + 42).toBeLessThanOrEqual(1912);
  });
});

describe('board game: space names', () => {
  it('are hidden by default, for new boards and spaces and in games saved before the setting existed', () => {
    const round = newBoardGameRound('Board');
    expect(round.spaces.some(nameShown)).toBe(false);
    expect(nameShown(newBoardSpace(10, 10, 'Bonus'))).toBe(false);
    // An older game's spaces have no flag: still hidden after loading.
    const game = newGame();
    game.rounds.push(round);
    const old = JSON.parse(JSON.stringify(game));
    for (const s of old.rounds.at(-1).spaces) expect('showName' in s).toBe(false);
    const loaded = migrateGame(old);
    expect((loaded.rounds.at(-1) as BoardGameRound).spaces.some(nameShown)).toBe(false);
  });

  it('show one at a time, or all; hiding stores no flag', () => {
    const round = newBoardGameRound('Board');
    const [start, two] = round.spaces;
    setNameShown(two, true);
    expect(round.spaces.filter(nameShown).map((s) => s.name)).toEqual(['Space 2']);
    expect(nameShown(start)).toBe(false);
    setNameShown(two, false);
    expect(JSON.parse(JSON.stringify(two)).showName).toBeUndefined();
    expect(setAllNamesShown(round, true)).toBe(12);
    expect(round.spaces.every(nameShown)).toBe(true);
    expect(setAllNamesShown(round, true)).toBe(0);
    expect(setAllNamesShown(round, false)).toBe(12);
    expect(round.spaces.some(nameShown)).toBe(false);
  });

  it('name their undo steps', () => {
    expect(nameShownLabel({ name: 'Bonus' }, true)).toBe('Showed the name of “Bonus”');
    expect(nameShownLabel({ name: 'Nap time' }, false)).toBe('Hid the name of “Nap time”');
    expect(allNamesLabel(true)).toBe('Showed all space names');
    expect(allNamesLabel(false)).toBe('Hid all space names');
  });
});

describe('the host’s lists of spaces', () => {
  it('in one window say “? (secret)” for a secret space not revealed yet, and where it is when there are more', () => {
    const round = newBoardGameRound('Board');
    Object.assign(round.spaces[2], { name: 'Trap Door', secret: true });
    Object.assign(round.spaces[7], { name: 'Treasure', secret: true });
    const seen: SpaceSeen = { round: round.id };
    const hidden = spaceListShown(round, seen, true);
    expect([hidden.get(round.spaces[2].id), hidden.get(round.spaces[7].id), hidden.get(round.spaces[3].id)]).toEqual([
      '? (secret) (after Space 2)',
      '? (secret) (after Space 7)',
      'Space 4',
    ]);
    expect([...hidden.values()].join()).not.toMatch(/Trap Door|Treasure/);
    // With an audience window, or once revealed: the names.
    expect(spaceListShown(round, seen, false).get(round.spaces[2].id)).toBe('Trap Door');
    seen.reveals = { [`space:${round.id}/${round.spaces[2].id}`]: true };
    expect(spaceListShown(round, seen, true).get(round.spaces[2].id)).toBe('Trap Door');
    expect(spaceListShown(round, seen, true).get(round.spaces[7].id)).toBe('? (secret)');
  });
});

describe('board game editor: where ＋ Add space puts one', () => {
  it('beside the space it goes after, where there is room and on the board; in the middle with none', () => {
    const round = newBoardGameRound('Board');
    round.spaces = [];
    expect(newSpaceSpot(round)).toEqual({ x: 960, y: 540 });
    const a = newBoardSpace(400, 300, 'A');
    round.spaces.push(a);
    expect(newSpaceSpot(round, a)).toEqual({ x: 560, y: 300 });
    // Taken to the right: below; at the right edge, not off the board.
    round.spaces.push(newBoardSpace(560, 300, 'B'));
    expect(newSpaceSpot(round, a)).toEqual({ x: 400, y: 460 });
    const edge = newBoardSpace(1860, 1020, 'Edge');
    round.spaces = [edge];
    expect(newSpaceSpot(round, edge)).toEqual({ x: 1700, y: 1020 });
  });
});

describe('a race to the finish', () => {
  /** Start → A → Finish, with Ann, Bob and Cat on Start, playing it. */
  function race() {
    const game = newGame();
    game.players = ['Ann', 'Bob', 'Cat'].map((name, i) => ({ id: 'abc'[i], name, color: '#e6194b' }));
    const round = newBoardGameRound('Race');
    const [start, a, fin] = [newBoardSpace(0, 0, 'Start'), newBoardSpace(100, 0, 'A'), newBoardSpace(200, 0, 'Finish')];
    start.next = [a.id];
    a.next = [fin.id];
    fin.next = [];
    round.spaces = [start, a, fin];
    round.start = start.id;
    game.rounds = [round];
    const session = newSession(game);
    goToRound(session, game, 0);
    delete session.intro;
    const bs = session.boardgames![round.id];
    return { game, session, round, bs, fin };
  }

  it('a board’s finish is its one end space; a loop, or two ends, has none', () => {
    const { round, fin } = race();
    expect(endSpace(round)?.id).toBe(fin.id);
    expect(endSpace(newBoardGameRound('Loop'))).toBeUndefined();
    const two = race().round;
    two.spaces[1].next = [...two.spaces[1].next, 'x'];
    two.spaces.push({ ...newBoardSpace(300, 0, 'Other end'), id: 'x', next: [] });
    expect(endSpace(two)).toBeUndefined();
    // (A one-space board: Start is no finish.)
    const one = race().round;
    one.spaces = [one.spaces[0]];
    one.spaces[0].next = [];
    expect(endSpace(one)).toBeUndefined();
  });

  it('is won once a player stands on it: the first in the turn order, said with the space’s name', () => {
    const { game, session, round, bs, fin } = race();
    expect(raceWinner(round, bs)).toBeUndefined();
    expect(raceWonNow(game, session)).toBeUndefined();
    sendTo(bs, ['c', 'b'], { space: fin.id });
    bs.order = ['a', 'b', 'c'];
    expect(raceWinner(round, bs)).toEqual({ playerId: 'b', space: fin });
    const won = raceWonNow(game, session)!;
    expect(raceLine(session, round, won, false)).toBe('🏁 Bob reached Finish');
    // A secret finish not revealed yet: one window says “? (secret)”.
    fin.secret = true;
    expect(raceLine(session, round, won, true)).toBe('🏁 Bob reached ? (secret)');
    expect(raceLine(session, round, won, false)).toBe('🏁 Bob reached Finish');
    // Under the round's title card, or in another round: nothing.
    session.intro = { stage: 'title', revealed: 0 };
    expect(raceWonNow(game, session)).toBeUndefined();
    // Back off it (Ctrl+Z on the move): not won any more.
    delete session.intro;
    sendTo(bs, ['b', 'c'], { space: round.spaces[1].id });
    expect(raceWonNow(game, session)).toBeUndefined();
  });
});

describe('Move by', () => {
  function game() {
    const g = newGame();
    const big = newDice('Big Dice', 12, 2);
    const six = newDice('d6', 6, 1);
    const wheel = newWheel('Steps wheel', ['1', '2', '3']);
    g.dice = [big, six];
    g.wheels = [wheel];
    return { g, big, six, wheel };
  }
  const dice = (d: string, diceId?: string) => ({ kind: 'dice' as const, dice: d, ...(diceId ? { diceId } : {}) });

  it("moverValue: the select's value for each mover", () => {
    const { g, big, wheel } = game();
    expect(moverValue(g, { kind: 'step' })).toBe('step');
    expect(moverValue(g, { kind: 'wheel', wheel: wheel.id })).toBe(wheel.id);
    expect(moverValue(g, { kind: 'wheel', wheel: 'gone' })).toBe('gone');
    expect(moverValue(g, dice('Big Dice', big.id))).toBe(`id:${big.id}`);
    expect(moverValue(g, dice('Old', 'gone'))).toBe('id:gone');
    expect(moverValue(g, dice('d6'))).toBe('std:d6');
    expect(moverValue(g, dice('D6 '))).toBe('std:d6');
    expect(moverValue(g, dice('2d6'))).toBe('std:2d6');
    expect(moverValue(g, dice('3d4'))).toBe('own');
    expect(moverValue(g, dice('banana'))).toBe('own');
  });

  it('moverPick: the mover a picked value means', () => {
    const { g, big, six, wheel } = game();
    expect(moverPick(g, 'step')).toEqual({ kind: 'step' });
    expect(moverPick(g, `id:${big.id}`)).toEqual(dice('Big Dice', big.id));
    expect(moverPick(g, 'id:none')).toBeNull();
    expect(moverPick(g, 'std:2d6')).toEqual(dice('2d6'));
    // Linked as a load would: the game has saved dice named "d6".
    expect(moverPick(g, 'std:d6')).toEqual(dice('d6', six.id));
    expect(moverPick(g, wheel.id)).toEqual({ kind: 'wheel', wheel: wheel.id });
    expect(moverPick(g, 'nonsense')).toBeNull();
  });

  it('moverTyped: typed dice, checked', () => {
    const { g, big, six } = game();
    expect(moverTyped(g, '3D4')).toEqual(dice('3d4'));
    // "1d6" is d6, linked by exact name to the saved "d6".
    expect(moverTyped(g, '1d6')).toEqual(dice('d6', six.id));
    expect(moverTyped(g, ' big dice ')).toEqual(dice('Big Dice', big.id));
    for (const t of ['banana', '0d6', '21d6', 'd1', 'd1001', '']) expect(moverTyped(g, t), t).toBeNull();
  });

  it('moverWords: what a step and a toast call it', () => {
    const { g, big, wheel } = game();
    expect(moverWords(g, dice('2d6'))).toBe('🎲 2d6');
    expect(moverWords(g, dice('Big Dice', big.id))).toBe('🎲 Big Dice');
    big.name = 'Huge Dice';
    expect(moverWords(g, dice('Big Dice', big.id))).toBe('🎲 Huge Dice');
    expect(moverWords(g, dice('Old', 'gone'))).toBe('🎲 deleted dice');
    expect(moverWords(g, { kind: 'step' })).toBe('👣 One space a turn');
    expect(moverWords(g, { kind: 'wheel', wheel: wheel.id })).toBe('🎡 Steps wheel');
    expect(moverWords(g, { kind: 'wheel', wheel: 'gone' })).toBe('🎡 deleted wheel');
    expect(moverWords(g, dice('banana'))).toBe('🎲 d6');
  });
});
