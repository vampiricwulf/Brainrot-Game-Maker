import { describe, expect, it, vi } from 'vitest';
import { announce } from '../../lib/announce';
import { spaceSeen } from '../../lib/hidden';
import { newGame } from '../../lib/model';
import { addScreenBeside, ensureWorld, newRpgRound } from '../../lib/rpg';
import { newLive } from '../../lib/live';
import { currentPlayer, ensureBoard, movePlayer, newBoardGameRound, spaceSaid, spaceShown, turnPlayed } from '../../lib/boardgame';
import { spendToken } from '../../lib/tokens';
import { PANEL_VIEWER } from '../../lib/visibility';
import { goToRound, migrateSession, newSession, removePlayer, restorePlayer, score } from '../../lib/session';
import { newWheel } from '../../lib/tools';
import { forgetGameParts, newStatField, redoAction, setStat, statNumber, stepText, undoAction } from '../../lib/toolset';
import { overruleHint, runAction, type CardOffer } from '../../lib/actions';
import { PLAYER_WHEEL, textSlide, type Action } from '../../lib/model';
import { prefs } from '../../lib/prefs.svelte';
import {
  askedTurn,
  decidingAction,
  actsShown,
  landerToPick,
  landingRan,
  moveCounts,
  moveNow,
  moveOwes,
  moverResult,
  moverSliceNoNumber,
  moverSliceWords,
  moverUp,
  moverDiceName,
  putMoverAway,
  setMover,
  offBoard,
  markPassRan,
  passOwed,
  passRan,
  reorderTurns,
  revealSpace,
  setSpaceShown,
  setWinShown,
  rollMover,
  runLanding,
  runSpace,
  runZoneAction,
  SAID_MAX,
  cutSaid,
  spaceLine,
  SELF_RUN_MOVES,
  SELF_RUN_STOP,
  selfRunDue,
  selfRunNow,
  selfRuns,
  sendNow,
  setTurn,
  sideTool,
  sideWaits,
  spaceActText,
  spacePlace,
  stepWaysHint,
  turnNow,
  winLine,
  zoneActText,
} from './bgops';
import { cardOffers, offersIn, scoresAt, scoreWaits } from '../host/offered.svelte';
import { describeStep, undo } from '../../lib/session';
import { openDice, openPlayerWheel, openWheel, quickDice, rollDice, spinWheel, toggleScoreboard } from '../../lib/overlay';

// (What screen readers are told.)
vi.mock('../../lib/announce', async (real) => ({ ...(await real<typeof import('../../lib/announce')>()), announce: vi.fn() }));

describe('board game: a question pop-up', () => {
  it('its band names whose turn it is, while it’s up with no tool over it', () => {
    const game = newGame();
    game.players = [
      { id: 'a', name: 'Ann', color: '#e6194b' },
      { id: 'b', name: 'Bob', color: '#3cb44b' },
    ];
    game.rounds.push(newBoardGameRound('Board'));
    const session = newSession(game);
    goToRound(session, game, 0);
    expect(askedTurn(game, session, null)).toBeUndefined();
    const live = newLive();
    const q: Action = { id: 'q', do: 'question', question: textSlide('2 + 2?'), answer: textSlide('4') };
    runAction({ game, session, live, selected: [] }, q);
    const turn = session.boardgames![game.rounds[0].id].order[session.boardgames![game.rounds[0].id].turn];
    expect(askedTurn(game, session, null)).toBe(turn);
    expect(askedTurn(game, session, { kind: 'wheel' })).toBeUndefined();
    session.asked = null;
    expect(askedTurn(game, session, null)).toBeUndefined();
  });

  it('a question a landing put up, for everyone, with nobody selected: the lander is to be picked (HOST-UX-SPEC 1.11)', () => {
    const game = newGame();
    game.players = [
      { id: 'a', name: 'Ann', color: '#e6194b' },
      { id: 'b', name: 'Bob', color: '#3cb44b' },
    ];
    game.rounds.push(newBoardGameRound('Board'));
    const session = newSession(game);
    goToRound(session, game, 0);
    const q: Action = { id: 'q', do: 'question', question: textSlide('2 + 2?'), answer: textSlide('4') };
    expect(landerToPick(session, undefined, 'b', [])).toBeNull();
    runAction({ game, session, live: newLive(), selected: [] }, q);
    expect(landerToPick(session, undefined, 'b', [])).toEqual(['b']);
    // (Someone selected already, the same question as before, or one for who set it off: left as it is.)
    expect(landerToPick(session, undefined, 'b', ['a'])).toBeNull();
    expect(landerToPick(session, session.asked!.id, 'b', [])).toBeNull();
    session.asked!.who = ['b'];
    expect(landerToPick(session, undefined, 'b', [])).toBeNull();
  });
});

describe('board game: the round’s mover', () => {
  it('a wheel move is one per turn, as a dice one is; a slice saying “Back 2” moves back', () => {
    const game = newGame();
    game.players = [{ id: 'a', name: 'Ann', color: '#e6194b' }];
    const wheel = newWheel('Move', ['Back 2']);
    game.wheels.push(wheel);
    const round = newBoardGameRound('Board');
    round.mover = { kind: 'wheel', wheel: wheel.id };
    game.rounds.push(round);
    const session = newSession(game);
    goToRound(session, game, 0);
    const live = newLive();
    rollMover(game, session, live);
    expect(moverResult(game, round, live.overlay)).toBe(-2);
    const bs = session.boardgames![round.id];
    movePlayer(round, bs, 'a', 3);
    const o = live.overlay;
    if (o?.kind === 'wheel' && o.spin) o.spin.startedAt -= o.spin.duration;
    expect(rollMover(game, session, live)).toMatch(/already moved this turn/);
  });

  it('a movement wheel whose slices name no number fills in nothing, and says which slice it landed on', () => {
    const game = newGame();
    game.players = [{ id: 'a', name: 'Ann', color: '#e6194b' }];
    const wheel = newWheel('Move', ['Three']);
    game.wheels.push(wheel);
    const round = newBoardGameRound('Board');
    round.mover = { kind: 'wheel', wheel: wheel.id };
    game.rounds.push(round);
    const session = newSession(game);
    goToRound(session, game, 0);
    const live = newLive();
    rollMover(game, session, live);
    expect(moverResult(game, round, live.overlay)).toBeNull();
    expect(moverSliceNoNumber(game, round, live.overlay)).toBe('Three');
    // One slice with a number: the others are words on purpose (“Lose a turn”), nothing to say.
    wheel.segments[0].label = 'Move 3';
    expect(moverSliceNoNumber(game, round, live.overlay)).toBeNull();
  });

  it('knows when the movement wheel landed on a slice with no number (Enter says so), not a “Spin again”', () => {
    const game = newGame();
    game.players = [{ id: 'a', name: 'Ann', color: '#e6194b' }];
    const wheel = newWheel('Move', ['Lose a turn', '2']);
    game.wheels.push(wheel);
    const round = newBoardGameRound('Board');
    round.mover = { kind: 'wheel', wheel: wheel.id };
    game.rounds.push(round);
    const session = newSession(game);
    goToRound(session, game, 0);
    const live = newLive();
    rollMover(game, session, live);
    const o = live.overlay;
    if (o?.kind !== 'wheel') throw new Error('no wheel');
    o.result = 0;
    expect([moverSliceNoNumber(game, round, o), moverSliceWords(round, o)]).toEqual([null, 'Lose a turn']);
    o.result = 1;
    expect(moverSliceWords(round, o)).toBeNull();
    o.segments[1].label = 'Spin again';
    expect(moverSliceWords(round, o)).toBeNull();
    // Another wheel on screen (a space's own) says nothing here.
    o.wheelId = 'other';
    o.result = 0;
    expect(moverSliceWords(round, o)).toBeNull();
  });

  it('spins the movement wheel with one press of D', () => {
    const game = newGame();
    game.players = [{ id: 'a', name: 'Ann', color: '#e6194b' }];
    const wheel = newWheel('Move', ['1', '2', '3']);
    game.wheels.push(wheel);
    const round = newBoardGameRound('Board');
    round.mover = { kind: 'wheel', wheel: wheel.id };
    game.rounds.push(round);
    const session = newSession(game);
    goToRound(session, game, 0);
    const live = newLive();
    expect(rollMover(game, session, live)).toBeNull();
    const opened = live.overlay;
    expect(opened?.kind === 'wheel' && !!opened.spin).toBe(true);
    expect(session.rollLog?.at(-1)?.playerIds).toEqual(['a']);
    // Its slice is the count to move.
    expect(moverResult(game, round, live.overlay)).toBe(opened?.kind === 'wheel' ? Number(opened.segments[opened.result!].label) : null);
    const spin = live.overlay?.kind === 'wheel' ? live.overlay.spin : undefined;
    expect(spin).toBeTruthy();
    // Mid-spin, D again waits for it.
    rollMover(game, session, live);
    expect(live.overlay).toBe(opened);
    expect(live.overlay?.kind === 'wheel' && live.overlay.spin).toBe(spin);
    // Once it has landed, D opens it afresh for the next move.
    spin!.startedAt -= spin!.duration;
    rollMover(game, session, live);
    expect(live.overlay).not.toBe(opened);
  });

  it('waits for the dice to land before D rolls again', () => {
    const game = newGame();
    game.players = [{ id: 'a', name: 'Ann', color: '#e6194b' }];
    game.rounds.push(newBoardGameRound('Board'));
    const session = newSession(game);
    goToRound(session, game, 0);
    const live = newLive();
    rollMover(game, session, live);
    const rolled = live.overlay;
    expect(rolled?.kind === 'dice' && !!rolled.roll).toBe(true);
    // (The turn player's roll: the log says so, as "This was for" would.)
    expect(session.rollLog?.[0].playerIds).toEqual(['a']);
    rollMover(game, session, live);
    expect(live.overlay).toBe(rolled);
    expect(session.rollLog).toHaveLength(1);
    // The scores put up over them (S): they're still rolling under there, and come back with S.
    toggleScoreboard(live);
    expect(rollMover(game, session, live)).toMatch(/Still rolling/);
    expect(session.rollLog).toHaveLength(1);
    toggleScoreboard(live);
    expect(live.overlay).toBe(rolled);
    if (rolled?.kind === 'dice') rolled.startedAt -= rolled.duration;
    rollMover(game, session, live);
    expect(session.rollLog).toHaveLength(2);
  });

  it('side dice or a side wheel up: the move waits until they’re put away (moverUp tells the move’s own apart)', () => {
    const game = newGame();
    game.players = [{ id: 'a', name: 'Ann', color: '#e6194b' }];
    const other = newWheel('Prizes', ['Cake', 'Pie']);
    game.wheels.push(other);
    game.rounds.push(newBoardGameRound('Board'));
    const session = newSession(game);
    goToRound(session, game, 0);
    const live = newLive();
    // A space's 🎲 Roll d6 (rolled and landed): not the move's.
    rollDice(live, session, quickDice(6, 1));
    const side = live.overlay;
    if (side?.kind === 'dice') side.startedAt -= side.duration;
    expect([moverUp(game, session, side), sideTool(game, session, live)]).toEqual([false, side]);
    expect(rollMover(game, session, live)).toBe('Put the 🎲 d6 away first (Esc or Next ▶): then the move');
    // (The turn box's 🎲 Roll says the same, greyed with no D: D rolls the d6.)
    expect(sideWaits(game, session, live)).toBe('Put the 🎲 d6 away first (Esc or Next ▶): then the move');
    expect([live.overlay, session.rollLog]).toEqual([side, [expect.anything()]]);
    // Under the scores too.
    toggleScoreboard(live);
    expect(rollMover(game, session, live)).toMatch(/^Put the 🎲 d6 away first/);
    toggleScoreboard(live);
    // A side wheel the same.
    openWheel(live, session, other);
    expect(rollMover(game, session, live)).toBe('Put the 🎡 Prizes away first (Esc or Next ▶): then the move');
    // Put away: the move rolls, and it is the move's own.
    live.overlay = null;
    expect(sideWaits(game, session, live)).toBeNull();
    expect(rollMover(game, session, live)).toBeNull();
    expect([moverUp(game, session, live.overlay), sideTool(game, session, live)]).toEqual([true, null]);
    // Dice up ready (not rolled yet) are side dice too; outside a board game nothing is either.
    openDice(live, quickDice(20, 1));
    expect(sideTool(game, session, live)?.name).toBe('d20');
    session.phase = 'board';
    expect([sideTool(game, session, live), moverUp(game, session, live.overlay)]).toEqual([null, false]);
  });
});

describe('board game: the host’s moves on the stage', () => {
  /** A board with three players and a Shadow Realm, being played. */
  function playing() {
    const game = newGame();
    game.players = ['Ann', 'Bob', 'Cat'].map((name, i) => ({ id: 'abc'[i], name, color: '#e6194b' }));
    const round = newBoardGameRound('Board');
    round.zones.push({ id: 'shadow', name: 'Shadow Realm', slide: { background: {}, elements: [] } });
    game.rounds.push(round);
    const session = newSession(game);
    goToRound(session, game, 0);
    const bs = () => session.boardgames![round.id];
    /** How its spaces are seen now (Session.reveals). */
    const seen = () => spaceSeen(session, round.id);
    return { game, session, round, bs, seen };
  }

  it('sends players dropped on a space or a zone there, as one step', () => {
    const { game, session, round, bs } = playing();
    const s5 = round.spaces[4];
    expect(sendNow(game, session, ['a', 'b'], { space: s5.id })).toBe('Ann & Bob → Space 5');
    expect([bs().positions.a, bs().positions.b]).toEqual([{ space: s5.id }, { space: s5.id }]);
    expect(sendNow(game, session, ['c'], { zone: 'shadow' })).toBe('Cat → Shadow Realm');
    expect(bs().positions.c).toEqual({ zone: 'shadow' });
    expect(sendNow(game, session, ['c'], { space: 'gone' })).toBeNull();
    // Already there: nothing to do (dropped back on their own space).
    expect(sendNow(game, session, ['a'], { space: s5.id })).toBeNull();
    expect(sendNow(game, session, ['a', 'c'], { zone: 'shadow' })).toBe('Ann → Shadow Realm');
    undoAction(session, game);
    undoAction(session, game);
    expect(bs().positions.c).toEqual({ space: round.spaces[0].id });
  });

  it('a piece put on a space by hand lists its buttons, owing nothing; a list another player’s move still owes stays', () => {
    const { game, session, round, bs } = playing();
    const coin = Object.assign(round.spaces[4], { name: 'Coin' });
    coin.onLand = [{ id: 'l', do: 'score', amount: 30, who: 'ask' }];
    coin.onPass = [{ id: 'p', do: 'score', amount: 5, who: 'ask' }];
    sendNow(game, session, ['a'], { space: coin.id });
    expect(bs().last).toMatchObject({ playerId: 'a', landed: coin.id, passed: [], byHand: true });
    // (Landing by hand isn't passing it, and nothing ran.)
    expect([passOwed(round, bs()), landingRan(session, bs().last), session.scoreLog]).toEqual([[], false, []]);
    undoAction(session, game);
    expect(bs().last).toBeUndefined();
    // Ann's move this turn owes Coin's landing: Bob put somewhere by hand leaves her list as it is; Ann put back, hers stays too.
    sendNow(game, session, ['a'], { space: round.spaces[2].id });
    moveNow(game, session, 2);
    expect(bs().last).toMatchObject({ playerId: 'a', landed: coin.id });
    expect(bs().last?.byHand).toBeUndefined();
    sendNow(game, session, ['b'], { space: round.spaces[7].id });
    expect([bs().last?.playerId, bs().last?.landed, bs().positions.b]).toEqual(['a', coin.id, { space: round.spaces[7].id }]);
    sendNow(game, session, ['a'], { space: round.spaces[6].id });
    expect(bs().last).toMatchObject({ playerId: 'a', landed: coin.id });
    expect([bs().last?.byHand, bs().positions.a]).toEqual([undefined, { space: round.spaces[6].id }]);
    // Once her move owes nothing, a piece put somewhere by hand lists its space's buttons, the turn still played.
    Object.assign(bs().last!, { ran: true, ranPass: [coin.id] });
    sendNow(game, session, ['a'], { space: round.spaces[5].id });
    expect(bs().last).toMatchObject({ playerId: 'a', landed: round.spaces[5].id, byHand: true, played: true });
    // Several at once: nobody's buttons listed for it.
    sendNow(game, session, ['b', 'c'], { space: round.spaces[9].id });
    expect(bs().last?.landed).toBe(round.spaces[5].id);
  });

  it('a kept show’s hand-move marks that aren’t true are dropped', () => {
    const { game, session, round, bs } = playing();
    bs().last = { playerId: 'a', passed: [], landed: round.spaces[1].id, byHand: 'yes' as unknown as true, played: 1 as unknown as true };
    migrateSession(session, game);
    expect([bs().last?.byHand, bs().last?.played, bs().last?.landed]).toEqual([undefined, undefined, round.spaces[1].id]);
  });

  it('makes it someone’s turn, and reorders the turns keeping whose turn it is', () => {
    const { game, session, bs } = playing();
    setTurn(game, session, 'c');
    expect(bs().order[bs().turn]).toBe('c');
    expect(session.actionLog?.at(-1)?.text).toBe('Cat’s turn');
    reorderTurns(game, session, 2, 0);
    expect(bs().order).toEqual(['c', 'a', 'b']);
    expect(bs().order[bs().turn]).toBe('c');
    expect(session.actionLog?.at(-1)?.text).toBe('Turn order: Cat → Ann → Bob');
    undoAction(session, game);
    expect(bs().order).toEqual(['a', 'b', 'c']);
  });

  it('keeps the count each move was made with, by its undo step (for the Steps box after an Undo of it)', () => {
    const { game, session, round, bs } = playing();
    // A fork at Space 3: on to Space 4, or straight to Space 7.
    round.spaces[2].next.push(round.spaces[6].id);
    moveNow(game, session, 5);
    expect(bs().fork).toMatchObject({ playerId: 'a', stepsLeft: 3 });
    const first = session.actionLog!.at(-1)!.id;
    expect(moveCounts.get(first)).toBe(5);
    // The fork's next leg goes on with the steps left: its Undo gives back nothing (the fork's buttons have them).
    moveNow(game, session, 3, round.spaces[6].id);
    const leg = session.actionLog!.at(-1)!.id;
    expect(leg).not.toBe(first);
    expect(moveCounts.has(leg)).toBe(false);
    // A move that changes nothing is no step: nothing is kept for it.
    sendNow(game, session, ['b'], { zone: 'shadow' });
    const sent = session.actionLog!.at(-1)!.id;
    moveNow(game, session, 2, undefined, 'b');
    expect([session.actionLog!.at(-1)!.id, moveCounts.has(sent)]).toEqual([sent, false]);
    // A move back says so in the history.
    moveNow(game, session, -2, undefined, 'c');
    expect(session.actionLog!.at(-1)!.text).toBe('Cat goes back 2');
  });

  it('a player in a zone isn’t moved by a count: the host is told to send them to a space first', () => {
    const { game, session, round, bs } = playing();
    sendNow(game, session, ['c'], { zone: 'shadow' });
    expect(offBoard(session, round, bs(), 'c')).toBe('Cat is in Shadow Realm: 📍 Send them to a space first');
    expect(offBoard(session, round, bs(), 'a')).toBeNull();
  });

  it('a zone’s button runs for the players picked, else whoever’s turn it is, as one step that is no landing (MERGES-3-SPEC §Z.5)', () => {
    const { game, session, round, bs } = playing();
    const z = round.zones[0];
    const pts: Action = { id: 'p', do: 'score', amount: 100, who: 'ask' };
    const card: Action = { id: 'k', do: 'card', slide: textSlide('Psst'), to: 'trigger' };
    z.actions = [pts, card];
    sendNow(game, session, ['c'], { zone: z.id });
    // (Ann's turn has a landing not run yet.)
    moveNow(game, session, 2);
    expect(runZoneAction(game, session, newLive(), z, pts, ['c'], [], false, `zone:${z.id}`)).toContain('Shadow Realm: ');
    expect(session.scoreLog.map((e) => [e.playerId, e.delta])).toEqual([['c', 100]]);
    expect(session.scoreLog.at(-1)?.reason).toMatch(/^Shadow Realm: /);
    // Never the turn's landing: Next turn ▶'s check isn't changed by it.
    expect([bs().last?.landed, landingRan(session, bs().last)]).toEqual([round.spaces[2].id, false]);
    // Nobody to run it for: the host is told to pick.
    expect(runZoneAction(game, session, newLive(), z, pts, [], [], false, 'zone-turn')).toBe('Pick who it’s for first');
    // One Undo takes it back.
    undo(session);
    expect(session.scoreLog.filter((e) => !e.undone)).toEqual([]);
    // Its 🤫 card waits under the place of the button pressed: the card's, or the turn row's.
    cardOffers.list = [];
    runZoneAction(game, session, newLive(), z, card, ['c'], [], false, `zone:${z.id}`);
    runZoneAction(game, session, newLive(), z, card, ['c'], [], false, 'zone-turn');
    expect(cardOffers.list.map((o) => o.at)).toEqual([`zone:${z.id}`, 'zone-turn']);
    cardOffers.list = [];
  });

  it('a zone’s button that gives a one of a kind to several players asks who first (HOST-UX-SPEC 1.10)', () => {
    const { game, session, round } = playing();
    const z = round.zones[0];
    game.statFields = [{ ...newStatField('Crown'), id: 'crown', min: 0, max: 1, unique: true, audience: 'sheet' }];
    const crown: Action = { id: 'c', do: 'stat', field: 'crown', op: 'add', amount: 1, who: 'ask' };
    const steps = session.actionLog?.length ?? 0;
    expect(runZoneAction(game, session, newLive(), z, crown, ['a', 'c'], ['a', 'c'], false, `zone:${z.id}`)).toBe('Pick who gets Crown first');
    expect(session.actionLog?.length ?? 0).toBe(steps);
    runZoneAction(game, session, newLive(), z, crown, ['c'], ['c'], false, `zone:${z.id}`);
    expect(statNumber(game, session, 'c', game.statFields[0])).toBe(1);
  });

  it('a zone’s button’s words name the zone, and “?” for a secret space it sends to in one window', () => {
    const { game, session, round, seen } = playing();
    const z = round.zones[0];
    const secret = round.spaces[3];
    secret.secret = true;
    const go: Action = { id: 'g', do: 'goto', space: secret.id, who: 'party' };
    const [text, quiet] = zoneActText(game, seen(), z, go, false, session);
    expect(text).toContain(`Shadow Realm: `);
    expect(text).toContain(secret.name);
    expect(quiet).toMatch(/^Shadow Realm: /);
    expect(quiet).not.toContain(secret.name);
  });

  it('one window: a secret space not revealed yet is “?” in the move’s line and the way to pick (the name with an audience window)', () => {
    const { game, session, round, seen } = playing();
    Object.assign(round.spaces[2], { name: 'Trap Door', secret: true });
    expect(moveNow(game, session, 2, undefined, 'a', true)).toBe('Ann: Landed on ? (secret)');
    expect(moveNow(game, session, 2, undefined, 'b')).toBe('Bob: Landed on Trap Door');
    // A one-space board's fork, the way to Trap Door being one of them.
    const ways = [round.spaces[2].id, round.spaces[5].id];
    expect(stepWaysHint(round, seen(), ways, false)).toBe('Which way? → ? or → Space 6 (or click the space)');
    expect(stepWaysHint(round, seen(), ways, true)).toBe('Which way? → Trap Door or → Space 6 (or click a marked space)');
    // Revealed: named everywhere.
    session.reveals = { [`space:${round.id}/${round.spaces[2].id}`]: true };
    expect(moveNow(game, session, 2, undefined, 'c', true)).toBe('Cat: Landed on Trap Door');
  });

  it('one window: a space’s button, a send or a drop onto a secret space says “? (secret)” too, in the toast and the log', () => {
    const { game, session, round, bs, seen } = playing();
    const trap = Object.assign(round.spaces[2], { name: 'Trap Door', secret: true });
    const s5 = round.spaces[4];
    s5.onLand = [{ id: 'k', do: 'steps', steps: -2 }];
    sendNow(game, session, ['a'], { space: s5.id });
    expect(runSpace(game, session, newLive(), s5, ['a'], 'onLand', true)).toBe('Space 5: Back 2 spaces: Ann · Landed on ? (secret)');
    expect(
      runAction({ game, session, live: newLive(), board: round, bs: bs(), hide: true, selected: [], chosen: ['b'] }, { id: 'f', do: 'steps', steps: 2 }),
    ).toBe('Forward 2 spaces: Bob · Landed on ? (secret)');
    // A Send to there: the button, its toast and the log.
    s5.onLand = [{ id: 'g', do: 'goto', space: trap.id, who: 'ask' }];
    expect(runSpace(game, session, newLive(), s5, ['c'], 'onLand', true)).toBe('Space 5: Send to ? (secret): Cat');
    expect(stepText(session.actionLog!.at(-1)!, true)).toBe('Space 5: Send to ? (secret)');
    // A token dropped on it (or 📍 Send to).
    sendNow(game, session, ['a'], { space: s5.id });
    expect(sendNow(game, session, ['a'], { space: trap.id }, true)).toBe('Ann → ? (secret)');
    // With an audience window, the names.
    sendNow(game, session, ['a', 'b', 'c'], { space: s5.id });
    expect(runSpace(game, session, newLive(), s5, ['c'])).toBe('Space 5: Send to Trap Door: Cat');
    expect(sendNow(game, session, ['a'], { space: trap.id })).toBe('Ann → Trap Door');
  });

  it('one window: a secret space’s 📝 note waits for 👁 Show to viewers, on its buttons, in the toast of ▶ Run (the check’s too) and in the log', () => {
    const { game, session, round, bs, seen } = playing();
    const trap = Object.assign(round.spaces[2], {
      name: 'Trap Door',
      secret: true,
      onLand: [
        { id: 'p', do: 'score', amount: -100, who: 'party' },
        { id: 'n', do: 'note', text: 'Trap door! They fall to the Dungeon' },
      ] as Action[],
    });
    expect(actsShown(seen(), trap, trap.onLand, true).map((a) => a.do)).toEqual(['score']);
    // (Two windows: viewers don't see the panel.)
    expect(actsShown(seen(), trap, trap.onLand, false).map((a) => a.do)).toEqual(['score', 'note']);
    sendNow(game, session, ['a'], { space: trap.id });
    expect(runSpace(game, session, newLive(), trap, ['a'], 'onLand', true)).toBe('? (secret): −$100: Ann');
    const ran = session.actionLog!.at(-1)!;
    expect([stepText(ran, false), stepText(ran, true)]).toEqual(['Trap Door: −$100, 📝 Trap door! They fall to the Dungeon', '? (secret): −$100']);
    // Two windows: the host reads it.
    expect(runSpace(game, session, newLive(), trap, ['a'])).toBe('Trap Door: −$100: Ann · Trap door! They fall to the Dungeon');
    expect(stepText(session.actionLog!.at(-1)!, true)).toBe('? (secret): −$100');
    // Revealed: its note shows, as its name does.
    revealSpace(session, round, trap);
    expect(actsShown(seen(), trap, trap.onLand, true).map((a) => a.do)).toEqual(['score', 'note']);
    expect(runSpace(game, session, newLive(), trap, ['a'], 'onLand', true)).toBe('Trap Door: −$100: Ann · Trap door! They fall to the Dungeon');
  });

  it('a 🚪 Go to a screen’s words: in one window, the screen once the party has stood on it (MERGES-3-SPEC §D.4)', () => {
    const { game, session, round, seen } = playing();
    const rpg = newRpgRound(game);
    game.rounds.push(rpg);
    const world = game.worlds![0];
    const map = world.maps[0];
    const cave = addScreenBeside(map, map.screens[0], 'e', 'Cave')!;
    const go: Action = { id: 'go', do: 'move', to: { map: map.id, screen: cave.id }, who: 'party' };
    const portal = Object.assign(round.spaces[8], { name: 'Portal' });
    // (With the show at hand; without it, never named.)
    expect(spaceActText(game, seen(), portal, go, 'land', false, session)).toEqual(['Portal: Go to Cave', 'Portal: Go to ? (not visited)']);
    expect(spaceActText(game, seen(), portal, go, 'land', false)).toEqual(['Portal: Go to Cave', 'Portal: Go to a screen']);
    const st = ensureWorld(session, game, rpg)!;
    st.knowledge[cave.id] = 'visited';
    expect(spaceActText(game, seen(), portal, go, 'land', false, session)[1]).toBe('Portal: Go to Cave');
  });

  it('a step, points or a card offer made with the audience window open still say “? (secret)” once one window is left', () => {
    const { game, session, round, bs, seen } = playing();
    const trap = Object.assign(round.spaces[2], { name: 'Trap Door', secret: true, onLand: [{ id: 'p', do: 'score', amount: 100, who: 'party' }] as Action[] });
    const s5 = round.spaces[4];
    s5.onLand = [{ id: 'g', do: 'goto', space: trap.id, who: 'ask' }];
    // Two windows: the host is told the names…
    sendNow(game, session, ['a', 'b', 'c'], { space: s5.id });
    expect(runSpace(game, session, newLive(), s5, ['c'])).toBe('Space 5: Send to Trap Door: Cat');
    const sent = session.actionLog!.at(-1)!;
    expect([stepText(sent, false), stepText(sent, true)]).toEqual(['Space 5: Send to Trap Door', 'Space 5: Send to ? (secret)']);
    expect(sendNow(game, session, ['a'], { space: trap.id })).toBe('Ann → Trap Door');
    expect(stepText(session.actionLog!.at(-1)!, true)).toBe('Ann → ? (secret)');
    // …and the points its landing gives: the 📜 Log and Undo say it the quiet way in one window.
    runSpace(game, session, newLive(), trap, ['a']);
    const points = session.scoreLog.filter((e) => !e.undone).slice(-1);
    expect(describeStep(session, points, '$')).toBe('+$100 (Ann) · Trap Door: +$100');
    expect(describeStep(session, points, '$', true)).toBe('+$100 (Ann) · ? (secret): +$100');
    // A space's button run from the landing row or its card (runAction with both words).
    const card: Action = { id: 'c', do: 'card', slide: textSlide('Psst'), to: 'trigger' };
    const offers: CardOffer[] = [];
    const ctx = { game, session, live: newLive(), board: round, bs: bs(), selected: [], chosen: ['b'], offerCard: (o: CardOffer) => offers.push(o) };
    expect(runAction(ctx, card, ...spaceActText(game, seen(), trap, card, 'land', false))).toBe('Trap Door: 🤫 Card for whoever landed there');
    expect(offers[0]).toMatchObject({ from: 'Trap Door: 🤫 Card for whoever landed there', quiet: '? (secret): 🤫 Card for whoever landed there' });
    expect(runAction({ ...ctx, hide: true }, card, ...spaceActText(game, seen(), trap, card, 'land', false))).toBe(
      '? (secret): 🤫 Card for whoever landed there',
    );
    // A space named for what it does says it once; a secret one not revealed keeps its “? (secret)”.
    const again: Action = { id: 'r', do: 'again' };
    expect(spaceActText(game, seen(), Object.assign(round.spaces[6], { name: 'Roll again' }), again, 'land', false)).toEqual(['Roll again', 'Roll again']);
    expect(spaceActText(game, seen(), Object.assign(round.spaces[7], { name: 'Roll again', secret: true }), again, 'land', false)).toEqual([
      'Roll again',
      '? (secret): Roll again',
    ]);
    // A space's 🙈 Hide of a plain one viewers see now: hidden after the step, so one window's words never name it.
    const treasure = Object.assign(round.spaces[5], { name: 'Treasure' });
    const hideIt: Action = { id: 'h', do: 'hide', space: treasure.id };
    runAction(ctx, hideIt, ...spaceActText(game, seen(), s5, hideIt, 'land', false));
    const hid = session.actionLog!.at(-1)!;
    expect([stepText(hid, false), stepText(hid, true)]).toEqual(['Space 5: Hide Treasure', 'Space 5: Hide ? (secret)']);
    undoAction(session);
    // Its landing run too (one step for the space's buttons), in either window.
    s5.onLand = [hideIt];
    expect(runSpace(game, session, newLive(), s5, ['c'], 'onLand', true)).toBe('Space 5: Hide ? (secret)');
    const ranHide = session.actionLog!.at(-1)!;
    expect([stepText(ranHide, false), stepText(ranHide, true)]).toEqual(['Space 5: Hide Treasure', 'Space 5: Hide ? (secret)']);
    undoAction(session);
    // Revealing it: its step says so without the name (an Undo hides it again).
    revealSpace(session, round, trap);
    expect(stepText(session.actionLog!.at(-1)!, true)).toBe('Show ? (secret)');
    expect(session.reveals).toEqual({ [`space:${round.id}/${trap.id}`]: true });
  });

  it('🙈 Hide from viewers on any space: a plain one hides as a “?” tile, takes the secret masks, and Ctrl+Z shows it again', () => {
    const { game, session, round, seen } = playing();
    const road = round.spaces[3];
    setSpaceShown(session, round, road, true);
    expect(session.actionLog ?? []).toEqual([]);
    setSpaceShown(session, round, road, false);
    expect(session.reveals).toEqual({ [`space:${round.id}/${road.id}`]: false });
    const step = session.actionLog!.at(-1)!;
    expect([stepText(step, false), stepText(step, true)]).toEqual([`Hide ${road.name}`, 'Hide ? (secret)']);
    // One window: its name is “?” from then on, as a secret space's.
    expect([spaceShown(round, seen(), road.id, true), spaceSaid(seen(), road, true), spaceSaid(seen(), road, false)]).toEqual(['?', '? (secret)', road.name]);
    // Hidden already: a second Hide is no step.
    setSpaceShown(session, round, road, false);
    expect(session.actionLog!.length).toBe(1);
    undoAction(session, game);
    expect(session.reveals).toBeUndefined();
    expect(spaceShown(round, seen(), road.id, true)).toBe(road.name);
    // A secret one shown, then hidden again: back as it was made, so the record forgets it.
    const trap = Object.assign(round.spaces[5], { secret: true });
    setSpaceShown(session, round, trap, true);
    setSpaceShown(session, round, trap, false);
    expect(session.reveals).toBeUndefined();
    expect(stepText(session.actionLog!.at(-1)!, true)).toBe('Hide ? (secret)');
  });

  it('🏆 How to win: 👁 Show / 🙈 Hide as one step that never quotes the rule, and the panel’s line in each window (MERGES-3-SPEC §W.5)', () => {
    const { game, session, round } = playing();
    const rule = 'Own three Zebras and get back to Start';
    // No text: no line, no verbs.
    expect(winLine(round, session, true)).toBeNull();
    setWinShown(session, round, true);
    expect(session.actionLog ?? []).toEqual([]);
    // Only spaces, even ticked: still no line, no step (the stage draws nothing for it either).
    round.winNotes = '  ';
    round.winPublic = true;
    expect(winLine(round, session, true)).toBeNull();
    expect(winLine(round, session, false)).toBeNull();
    setWinShown(session, round, false);
    expect(session.actionLog ?? []).toEqual([]);
    round.winPublic = undefined;
    round.winNotes = rule;
    // Not ticked: hidden. Two windows: the line with “(secret)”; one window: never the rule's words.
    expect(winLine(round, session, true)).toEqual({ text: `🏆 ${rule} (secret)`, title: expect.any(String), peek: false, verb: 'show' });
    const quiet = winLine(round, session, false)!;
    expect(quiet).toMatchObject({ text: '🏆 How to win (secret)', peek: true, verb: 'show' });
    expect(JSON.stringify(quiet)).not.toContain('Zebras');
    // Shown: one step, its words the same in both windows, never the rule's.
    setWinShown(session, round, true);
    expect(session.reveals).toEqual({ [`win:${round.id}/rule`]: true });
    const shown = session.actionLog!.at(-1)!;
    expect([stepText(shown, false), stepText(shown, true)]).toEqual(['Show How to win to viewers', 'Show How to win to viewers']);
    for (const dual of [true, false]) expect(winLine(round, session, dual)).toMatchObject({ text: `🏆 ${rule}`, peek: false, verb: 'hide' });
    // Shown already: a second Show is no step.
    setWinShown(session, round, true);
    expect(session.actionLog!.length).toBe(1);
    // Undo takes it off again.
    undoAction(session, game);
    expect(session.reveals).toBeUndefined();
    expect(winLine(round, session, false)!.peek).toBe(true);
    // Ticked: shown, and 🙈 Hide from viewers takes it off for tonight (the owner's answer (b)).
    round.winPublic = true;
    for (const dual of [true, false]) expect(winLine(round, session, dual)).toMatchObject({ text: `🏆 ${rule}`, verb: 'hide' });
    setWinShown(session, round, false);
    expect(session.reveals).toEqual({ [`win:${round.id}/rule`]: false });
    expect(stepText(session.actionLog!.at(-1)!, true)).toBe('Hide How to win from viewers');
    expect(winLine(round, session, false)).toMatchObject({ text: '🏆 How to win (secret)', peek: true, verb: 'show' });
    expect(winLine(round, session, true)).toMatchObject({ text: `🏆 ${rule} (secret)`, peek: false, verb: 'show' });
    // Shown again: back as it was made, so the record forgets it.
    setWinShown(session, round, true);
    expect(session.reveals).toBeUndefined();
    // The game is never written to.
    expect(round.winPublic).toBe(true);
  });

  it('says whose turn it is in the history, going on or back', () => {
    const { game, session, bs } = playing();
    turnNow(game, session);
    expect([bs().order[bs().turn], session.actionLog?.at(-1)?.text]).toEqual(['b', 'Bob’s turn']);
    turnNow(game, session, -1);
    turnNow(game, session, -1);
    // Back from the first player: the last one's turn.
    expect([bs().order[bs().turn], session.actionLog?.at(-1)?.text]).toEqual(['c', 'Cat’s turn']);
  });

  it('◀ Previous turn then Next turn ▶ comes back to the turn as it was, its move made (afresh once the order changed)', () => {
    const { game, session, bs } = playing();
    moveNow(game, session, 2);
    turnNow(game, session);
    moveNow(game, session, 3);
    const bobs = bs().last;
    turnNow(game, session, -1);
    expect(bs().last?.playerId).toBe('a');
    turnNow(game, session);
    expect([bs().order[bs().turn], bs().last]).toEqual(['b', bobs]);
    // As often as wanted.
    turnNow(game, session, -1);
    turnNow(game, session);
    expect(bs().last).toEqual(bobs);
    // Back to Ann's turn, then Cat put before Bob in the order: on is Cat's turn, afresh (not with Bob's move).
    turnNow(game, session, -1);
    reorderTurns(game, session, 2, 1);
    turnNow(game, session);
    expect([bs().order[bs().turn], bs().last]).toEqual(['c', undefined]);
  });

  it('◀ Previous turn then Next turn ▶ keeps the 🔁 Roll again the turn left had earned, and says so only when it’s used', () => {
    const { game, session, bs } = playing();
    turnNow(game, session);
    // Bob lands on 🔁 Roll again.
    bs().again = 'b';
    turnNow(game, session, -1);
    // Ann's turn: Bob's Roll again isn't hers to use.
    expect([bs().order[bs().turn], bs().again]).toEqual(['a', undefined]);
    // Back on to Bob: just his turn, as it was (not “again”).
    expect(turnNow(game, session)).toBeNull();
    expect([bs().order[bs().turn], bs().again, session.actionLog?.at(-1)?.text]).toEqual(['b', 'b', 'Bob’s turn']);
    // Undo and Redo of that ▶ keep it too.
    undoAction(session, game);
    expect([bs().order[bs().turn], bs().again]).toEqual(['a', undefined]);
    redoAction(session, game);
    expect([bs().order[bs().turn], bs().again]).toEqual(['b', 'b']);
    // Now he rolls again, then it's Cat's turn.
    expect(turnNow(game, session)).toBe('Bob’s turn again');
    expect(bs().order[bs().turn]).toBe('b');
    expect(turnNow(game, session)).toBeNull();
    expect(bs().order[bs().turn]).toBe('c');
  });

  it('Start (or Run all) on a space with a roll in it runs just the roll: the host presses the outcome', () => {
    const { game, session, round } = playing();
    const sp = round.spaces[2];
    sp.onLand = [
      { id: 'd', do: 'dice', dice: '1d6' },
      { id: 'w', do: 'score', amount: 200, who: 'ask' },
      { id: 'l', do: 'score', amount: -100, who: 'ask' },
    ];
    const live = newLive();
    expect(runSpace(game, session, live, sp, ['a'])).toMatch(/then press the outcome$/);
    expect(live.overlay?.kind).toBe('dice');
    expect(session.scoreLog).toEqual([]);
  });

  it('Start on a space whose 🎲 Roll dice button names saved dice since renamed: it rolls them, by their name now', () => {
    const { game, session, round } = playing();
    game.dice = [{ id: 'fate', name: 'Chaos dice', showTotal: true, dice: [{ id: 'fd', sides: 6, count: 4 }] }];
    const sp = round.spaces[2];
    sp.onLand = [
      { id: 'd', do: 'dice', dice: 'Fate dice', diceId: 'fate' },
      { id: 'w', do: 'score', amount: 200, who: 'ask' },
    ];
    const live = newLive();
    expect(runSpace(game, session, live, sp, ['a'])).toBe(`${sp.name}: Roll Chaos dice: then press the outcome`);
    expect(live.overlay?.kind === 'dice' && live.overlay.preset.id).toBe('fate');
    // (Deleted since: it says so, and nothing rolls.)
    game.dice = [];
    const none = newLive();
    expect(runSpace(game, session, none, sp, ['a'])).toContain('Those dice no longer exist');
    expect(none.overlay).toBeNull();
  });

  it('Start on a space whose 🎯 wheel spins: “Pick a team” on stream with phone buzzer Teams on', () => {
    const { game, session, round } = playing();
    const sp = round.spaces[2];
    sp.onLand = [
      { id: 'w', do: 'wheel', wheel: PLAYER_WHEEL },
      { id: 's', do: 'score', amount: 200, who: 'ask' },
    ];
    const name = (live: ReturnType<typeof newLive>) => (live.overlay?.kind === 'wheel' ? live.overlay.name : null);
    const live = newLive();
    expect(runSpace(game, session, live, sp, ['a'])).toBe(`${sp.name}: Spin Pick a player: then press the outcome`);
    expect(name(live)).toBe('Pick a player');
    const was = prefs.buzzerServer;
    prefs.buzzerServer = 'https://buzz.example.workers.dev';
    game.settings.buzzer = true;
    game.settings.buzzTeams = true;
    let said = '';
    try {
      said = runSpace(game, session, live, sp, ['a']);
    } finally {
      prefs.buzzerServer = was;
    }
    expect(name(live)).toBe('Pick a team');
    // What the host is told says so too.
    expect(said).toBe(`${sp.name}: Spin Pick a team: then press the outcome`);
  });

  it('going back past Start is no pass of it; a player who left takes their last move’s buttons with them', () => {
    const { game, session, round, bs } = playing();
    const start = round.spaces[0];
    start.onPass = [{ id: 'p', do: 'score', amount: 200, who: 'ask' }];
    bs().positions.a = { space: round.spaces[1].id };
    movePlayer(round, bs(), 'a', -3);
    expect(bs().last?.passed ?? []).not.toContain(start.id);
    session.players = session.players.filter((p) => p.id !== 'a');
    ensureBoard(session, game, round);
    expect(bs().last).toBeUndefined();
  });

  it('after “Resume with my edits”, the steps forget the boards and screens they kept (Undo leaves the edits alone)', () => {
    const { session } = playing();
    session.actionLog = [
      {
        id: 's',
        ts: 0,
        text: 'x',
        before: JSON.stringify({ 'board:r': { spaces: [] }, 'screen:w/m/s': {}, 'map:w/m': {}, stats: { a: 1 } }),
        after: JSON.stringify({ 'board:r': { spaces: [1] }, stats: { a: 2 } }),
      },
    ];
    forgetGameParts(session);
    expect(JSON.parse(session.actionLog[0].before)).toEqual({ stats: { a: 1 } });
    expect(JSON.parse(session.actionLog[0].after!)).toEqual({ stats: { a: 2 } });
  });

  it('runs a space’s landing actions for some players as one step', () => {
    const { game, session, round } = playing();
    const sp = round.spaces[2];
    expect(runSpace(game, session, newLive(), sp, ['a'])).toBe('Space 3 has no actions');
    sp.onLand = [
      { id: 'x', do: 'score', amount: 100, who: 'ask' },
      { id: 'y', do: 'score', amount: 50, who: 'ask' },
    ];
    runSpace(game, session, newLive(), sp, ['a', 'b']);
    expect(session.scoreLog.map((e) => [e.playerId, e.delta])).toEqual([
      ['a', 100],
      ['b', 100],
      ['a', 50],
      ['b', 50],
    ]);
    expect(session.actionLog?.at(-1)?.text).toBe('Space 3: +$100, +$50');
    // One Undo takes the lot back.
    undoAction(session, game);
    expect(session.scoreLog).toEqual([]);
  });

  it('moves players by some spaces, makes them miss turns and lets them roll again, each undoable', () => {
    const { game, session, round, bs } = playing();
    const run = (a: Action, chosen: string[] = []) => runAction({ game, session, live: newLive(), board: round, bs: bs(), selected: [], chosen }, a);
    // Ann is on Start; forward 3 then back 1 (unset who: whoever's turn it is).
    expect(run({ id: '1', do: 'steps', steps: 3 })).toBe('Forward 3 spaces: Ann · Landed on Space 4');
    expect(bs().positions.a).toEqual({ space: round.spaces[3].id });
    run({ id: '2', do: 'steps', steps: -1, who: 'party' });
    expect(bs().positions.a).toEqual({ space: round.spaces[2].id });
    // Back past Start goes round the loop.
    run({ id: '3', do: 'steps', steps: -2, who: 'ask' }, ['b']);
    expect(bs().positions.b).toEqual({ space: round.spaces[10].id });
    undoAction(session, game);
    expect(bs().positions.b).toEqual({ space: round.spaces[0].id });
    redoAction(session, game);
    expect(bs().positions.b).toEqual({ space: round.spaces[10].id });

    // Bob misses his next turn: Ann's ends, and it's Cat's.
    expect(run({ id: '4', do: 'skip', who: 'ask' }, ['b'])).toBe('Skip next turn: Bob');
    // (What the host is told: it isn't simply the next player's turn.)
    expect(turnNow(game, session)).toBe('Cat’s turn (Bob skips a turn)');
    expect(bs().order[bs().turn]).toBe('c');
    expect(session.actionLog?.at(-1)?.text).toBe('Cat’s turn (Bob skips a turn)');
    expect(bs().skips).toBeUndefined();
    // Undoing the turn puts the skip back.
    undoAction(session, game);
    expect([bs().order[bs().turn], bs().skips]).toEqual(['a', { b: 1 }]);
    turnNow(game, session);

    // Cat rolls again: Next turn stays with her, once.
    expect(run({ id: '5', do: 'again' })).toBe('Roll again: Cat');
    expect(turnNow(game, session)).toBe('Cat’s turn again');
    expect([bs().order[bs().turn], session.actionLog?.at(-1)?.text]).toEqual(['c', 'Cat’s turn again']);
    // An ordinary next turn: nothing to say (screen readers are still told whose turn it is).
    expect(turnNow(game, session)).toBeNull();
    expect(bs().order[bs().turn]).toBe('a');
    expect(announce).toHaveBeenLastCalledWith('Ann’s turn');
  });

  it('marks the turn’s landing run, whichever way it ran, and an Undo of what ran it takes the mark back', () => {
    const { game, session, round, bs } = playing();
    const sp = round.spaces[2];
    sp.onLand = [
      { id: 'x', do: 'score', amount: 100, who: 'ask' },
      { id: 'y', do: 'skip', who: 'ask' },
    ];
    moveNow(game, session, 2);
    const ran = () => landingRan(session, bs().last);
    expect([bs().last?.landed, ran()]).toEqual([sp.id, false]);
    // ▶ Run all on its card, or the stage's menu (runSpace): one step, the mark with it.
    runSpace(game, session, newLive(), sp, ['a']);
    expect(ran()).toBe(true);
    undoAction(session, game);
    expect([session.scoreLog.length, ran()]).toEqual([0, false]);
    redoAction(session, game);
    expect(ran()).toBe(true);
    undoAction(session, game);
    // One of its buttons on the landing row (or its card): points only, no step. Undoing the points takes the mark back.
    const ctx = { game, session, live: newLive(), board: round, bs: bs(), selected: [], chosen: ['a'] };
    runLanding(game, session, sp, () => runAction(ctx, sp.onLand![0], 'Space 3: +$100'));
    expect(ran()).toBe(true);
    undo(session);
    expect(ran()).toBe(false);
    // A step of its own (Skip next turn): its Undo takes the mark back, a Redo puts it back.
    runLanding(game, session, sp, () => runAction(ctx, sp.onLand![1], 'Space 3: Skip next turn'));
    expect(ran()).toBe(true);
    undoAction(session, game);
    expect(ran()).toBe(false);
    redoAction(session, game);
    expect(ran()).toBe(true);
    // Nothing to undo (a wheel put up): it stays run.
    undoAction(session, game);
    runLanding(game, session, sp, () => runAction(ctx, { id: 'w', do: 'wheel', wheel: PLAYER_WHEEL }, 'Space 3: Spin'));
    expect([bs().last?.ran, ran()]).toEqual([true, true]);
    // Another space's actions, or a landing that's gone (the next turn), mark nothing.
    bs().last = { ...bs().last!, ran: undefined };
    runSpace(game, session, newLive(), round.spaces[5], ['a']);
    expect(ran()).toBe(false);
    turnNow(game, session);
    runSpace(game, session, newLive(), sp, ['b']);
    expect(bs().last).toBeUndefined();
  });

  it('the check’s ▶ Run gives an action for the players picked to those picked, and one for whoever landed to them', () => {
    const { game, session, round } = playing();
    const thief = Object.assign(round.spaces[1], {
      name: 'Thief',
      onLand: [
        { id: 't', do: 'score', amount: -100, who: 'selected' },
        { id: 'g', do: 'score', amount: 50, who: 'ask' },
      ] as Action[],
    });
    moveNow(game, session, 1);
    // Ann landed; the host picked Bob (2), as the landing box's own −$100 button would take it from Bob.
    expect(runSpace(game, session, newLive(), thief, ['a'], 'onLand', false, ['b'])).toBe('Thief: −$100: Bob · Thief: +$50: Ann');
    const got = (id: string) => session.scoreLog.filter((e) => !e.undone && e.playerId === id).reduce((n, e) => n + e.delta, 0);
    expect([got('a'), got('b')]).toEqual([50, -100]);
    // ▶ Run all on its card: nobody else picked, so whoever it's for gets both.
    undoAction(session, game);
    runSpace(game, session, newLive(), thief, ['a']);
    expect([got('a'), got('b')]).toEqual([-50, 0]);
  });

  it('▶ Run all with a score card gives the rest, puts the card up under the landing and marks it run; ▶ Start leaves it a button (MERGES-3-SPEC §S.5)', () => {
    const { game, session, round, bs } = playing();
    game.statFields = [{ ...newStatField('Coins'), id: 'coins', min: 0 }];
    const thief = Object.assign(round.spaces[2], {
      name: 'Thief',
      onLand: [
        { id: 'coin', do: 'stat', field: 'coins', op: 'add', amount: 1, who: 'ask' },
        { id: 'steal', do: 'score', amount: 0, card: true, effect: { kind: 'steal', amount: 200 } },
      ] as Action[],
    });
    // A card isn't a deciding action: no ▶ Start for it.
    expect(thief.onLand.some(decidingAction)).toBe(false);
    scoreWaits.list = [];
    moveNow(game, session, 2);
    expect(runSpace(game, session, newLive(), thief, ['a'])).toBe('Thief: Coins +1: Ann · Thief: Steal $200: confirm it on its card');
    expect(session.stats?.a?.coins).toBe(1);
    expect(scoresAt(session, 'land').map((o) => [o.reason, o.targets, o.step])).toEqual([['Thief: Steal $200', ['a'], session.actionLog!.at(-1)!.id]]);
    expect(landingRan(session, bs().last)).toBe(true);
    expect(session.scoreLog).toEqual([]);
    // The card belongs to the run: its Undo takes the card off with the token, a Redo brings both back.
    undoAction(session, game);
    expect([scoresAt(session, 'land'), landingRan(session, bs().last)]).toEqual([[], false]);
    redoAction(session, game);
    expect(scoresAt(session, 'land')).toHaveLength(1);
    // ▶ Start on [roll, card]: the roll alone, the card stays a button the host presses.
    scoreWaits.list = [];
    thief.onLand = [{ id: 'd', do: 'dice', dice: 'd6' }, thief.onLand[1]];
    expect(runSpace(game, session, newLive(), thief, ['a'])).toBe('Thief: Roll d6: then press the outcome');
    expect(scoreWaits.list).toEqual([]);
  });

  it('a landing’s card run alone belongs to the move that landed: its Undo takes the card off; the landed space’s own card puts it there too', () => {
    const { game, session, round, bs } = playing();
    const thief = Object.assign(round.spaces[2], {
      name: 'Thief',
      onLand: [{ id: 'steal', do: 'score', amount: 0, card: true, effect: { kind: 'steal', amount: 200 } }] as Action[],
    });
    scoreWaits.list = [];
    moveNow(game, session, 2);
    const move = bs().last!.id;
    expect(move).toBeTruthy();
    // (Where its buttons put a card: the landing box for the space the turn landed on, else the space's own card.)
    expect([spacePlace(bs(), thief), spacePlace(bs(), round.spaces[3])]).toEqual(['land', `space:${round.spaces[3].id}`]);
    // ▶ Run all (or the check's ▶ Run) with only the card: no step of its own, so the move's.
    runSpace(game, session, newLive(), thief, ['a']);
    expect(scoresAt(session, 'land').map((o) => [o.step, o.land])).toEqual([[undefined, move]]);
    undoAction(session, game);
    expect(scoresAt(session, 'land')).toEqual([]);
    redoAction(session, game);
    expect(scoresAt(session, 'land')).toHaveLength(1);
  });

  it('a landing’s card pressed alone after another button’s step is still the move’s: an Undo of that step leaves it up', () => {
    const { game, session, round, bs } = playing();
    game.statFields = [{ ...newStatField('Coins'), id: 'coins', min: 0 }];
    const coin: Action = { id: 'coin', do: 'stat', field: 'coins', op: 'add', amount: 1, who: 'ask' };
    const steal: Action = { id: 'steal', do: 'score', amount: 0, card: true, effect: { kind: 'steal', amount: 200 } };
    const treasure = Object.assign(round.spaces[2], { name: 'Treasure', onLand: [coin, steal] as Action[] });
    /** A landing box's button pressed (BoardHost run): for Ann, as the landing's own. */
    const press = (a: Action) =>
      runLanding(game, session, treasure, () =>
        runAction({ game, session, live: newLive(), board: round, bs: bs(), selected: ['a'], chosen: ['a'], ...offersIn(session, 'land', bs()) }, a),
      );
    scoreWaits.list = [];
    moveNow(game, session, 2);
    // Coins +1 (a step), then Steal $200 (none): the card is the move's, not the coin's.
    press(coin);
    press(steal);
    expect(scoresAt(session, 'land').map((o) => [o.step, o.land])).toEqual([[undefined, bs().last!.id]]);
    // Ctrl+Z of the coin: Ann is still on Treasure and nobody skipped the card, so it waits (Next turn ▶ asks).
    undoAction(session, game);
    expect([session.stats?.a?.coins ?? 0, bs().positions.a.space]).toEqual([0, treasure.id]);
    expect(scoresAt(session, 'land')).toHaveLength(1);
    // Ctrl+Z of the move: it goes; Redo: it's back.
    undoAction(session, game);
    expect(scoresAt(session, 'land')).toEqual([]);
    redoAction(session, game);
    expect(scoresAt(session, 'land')).toHaveLength(1);
    // Undone and made again onto the same space: a new landing, so the old card stays off.
    undoAction(session, game);
    moveNow(game, session, 2);
    expect(bs().positions.a.space).toBe(treasure.id);
    expect(scoresAt(session, 'land')).toEqual([]);
  });

  it('a landing’s card pressed alone stays up when its player moves again in the turn (Back 1, a second Move), till the first move is undone', () => {
    const { game, session, round, bs } = playing();
    const steal: Action = { id: 'steal', do: 'score', amount: 0, card: true, effect: { kind: 'steal', amount: 200 } };
    const back: Action = { id: 'back', do: 'steps', steps: -1, who: 'ask' };
    const thief = Object.assign(round.spaces[2], { name: 'Thief', onLand: [steal, back] as Action[] });
    /** A landing box's button pressed (BoardHost run), for `chosen`. */
    const press = (a: Action, chosen = ['a']) =>
      runLanding(game, session, thief, () =>
        runAction({ game, session, live: newLive(), board: round, bs: bs(), selected: chosen, chosen, ...offersIn(session, 'land', bs()) }, a),
      );
    scoreWaits.list = [];
    moveNow(game, session, 2);
    const landing = bs().last!.id;
    press(steal);
    expect(scoresAt(session, 'land').map((o) => o.land)).toEqual([landing]);
    // Back 1: Ann is on Space 2 now, and nobody confirmed or skipped the card, so it waits (Next turn ▶ asks).
    press(back);
    expect([bs().positions.a.space, bs().last!.id === landing]).toEqual([round.spaces[1].id, false]);
    expect(scoresAt(session, 'land').map((o) => o.land)).toEqual([landing]);
    // A second ▶ Move by hand in the same turn, and a Move for Bob and Ann at once (Ann last or not): still up.
    moveNow(game, session, 1);
    expect(scoresAt(session, 'land')).toHaveLength(1);
    press(back, ['b', 'a']);
    expect(scoresAt(session, 'land')).toHaveLength(1);
    // Undo of the later moves leaves it; Undo of the move that landed takes it off, Redo brings it back.
    undoAction(session, game);
    undoAction(session, game);
    undoAction(session, game);
    expect([bs().last!.id, scoresAt(session, 'land')]).toEqual([landing, [expect.objectContaining({ land: landing })]]);
    undoAction(session, game);
    expect(bs().last).toBeUndefined();
    expect(scoresAt(session, 'land')).toEqual([]);
    redoAction(session, game);
    redoAction(session, game);
    expect(scoresAt(session, 'land')).toHaveLength(1);
    // The next turn's moves carry nothing of it.
    turnNow(game, session);
    moveNow(game, session, 1);
    expect(bs().last!.was).toBeUndefined();
  });

  it.each([
    ['', false],
    [' and put back (↩ Restore)', true],
  ])('a landing’s card pressed alone stays up when the turn’s last mover, another player, is removed from the show%s', (_, restored) => {
    const { game, session, round, bs } = playing();
    const steal: Action = { id: 'steal', do: 'score', amount: 0, card: true, effect: { kind: 'steal', amount: 200 } };
    const move = (steps: number): Action => ({ id: `m${steps}`, do: 'steps', steps, who: 'ask' });
    const thief = Object.assign(round.spaces[1], { name: 'Thief', onLand: [steal, move(3), move(1)] as Action[] });
    // (A fork on Space 3: Bob's move stops there, and the way picked for him makes him the last mover.)
    round.spaces[2].next = [round.spaces[3].id, round.spaces[8].id];
    const press = (a: Action, chosen: string[]) =>
      runLanding(game, session, thief, () =>
        runAction({ game, session, live: newLive(), board: round, bs: bs(), selected: chosen, chosen, ...offersIn(session, 'land', bs()) }, a),
      );
    scoreWaits.list = [];
    moveNow(game, session, 1);
    const landing = bs().last!.id;
    press(steal, ['a']);
    // Thief's Move 3 for Bob stops at the fork; the host picks his way.
    press(move(3), ['b']);
    expect(bs().fork?.playerId).toBe('b');
    moveNow(game, session, bs().fork!.stepsLeft, round.spaces[3].id);
    expect([bs().last!.playerId, bs().last!.was]).toEqual(['b', [landing]]);
    // Bob leaves the show: it's still Ann's turn, and nobody confirmed or skipped her card, so it waits (Next turn ▶ asks).
    removePlayer(session, 'b', game);
    ensureBoard(session, game, round);
    expect(scoresAt(session, 'land').map((o) => o.land)).toEqual([landing]);
    // (No landing box for Bob's move: nothing of his is offered.)
    expect(bs().last).toMatchObject({ passed: [], was: [landing] });
    expect([bs().last!.landed, bs().last!.id]).toEqual([undefined, undefined]);
    const kept = bs().last;
    ensureBoard(session, game, round);
    expect(bs().last).toBe(kept);
    // (Put back in the same turn: what's left of the move is still nobody's.)
    if (restored) {
      restorePlayer(session, 'b');
      ensureBoard(session, game, round);
      expect([bs().order.includes('b'), bs().last]).toEqual([true, kept]);
      expect(scoresAt(session, 'land').map((o) => o.land)).toEqual([landing]);
    }
    // Thief's Move 1 for Ann: her new landing is shown, the card still up.
    press(move(1), ['a']);
    expect([bs().last!.playerId, bs().last!.landed, bs().last!.was]).toEqual(['a', round.spaces[2].id, [landing]]);
    expect(scoresAt(session, 'land').map((o) => o.land)).toEqual([landing]);
    // The next turn takes it off.
    turnNow(game, session);
    expect(scoresAt(session, 'land')).toEqual([]);
  });

  it('the player whose turn it is removed from the show: the turn passes on, so their landing’s card goes, also after a Back 1', () => {
    const { game, session, round, bs } = playing();
    const steal: Action = { id: 'steal', do: 'score', amount: 0, card: true, effect: { kind: 'steal', amount: 200 } };
    const back: Action = { id: 'back', do: 'steps', steps: -1, who: 'ask' };
    const thief = Object.assign(round.spaces[2], { name: 'Thief', onLand: [steal, back] as Action[] });
    const press = (a: Action) =>
      runLanding(game, session, thief, () =>
        runAction({ game, session, live: newLive(), board: round, bs: bs(), selected: ['a'], chosen: ['a'], ...offersIn(session, 'land', bs()) }, a),
      );
    scoreWaits.list = [];
    moveNow(game, session, 2);
    press(steal);
    press(back);
    expect([bs().last!.was?.length, scoresAt(session, 'land').length]).toEqual([1, 1]);
    removePlayer(session, 'a', game);
    ensureBoard(session, game, round);
    expect([currentPlayer(bs()), bs().last, scoresAt(session, 'land')]).toEqual(['b', undefined, []]);
  });

  it('a landing action that moves them on leaves the new landing still to run (and its Undo the old one)', () => {
    const { game, session, round, bs } = playing();
    const sp = round.spaces[2];
    sp.onLand = [{ id: 'k', do: 'steps', steps: -1, who: 'ask' }];
    round.spaces[1].onLand = [{ id: 'p', do: 'score', amount: 50, who: 'ask' }];
    moveNow(game, session, 2);
    runSpace(game, session, newLive(), sp, ['a']);
    expect([bs().last?.landed, landingRan(session, bs().last)]).toEqual([round.spaces[1].id, false]);
    undoAction(session, game);
    expect([bs().last?.landed, landingRan(session, bs().last)]).toEqual([sp.id, false]);
  });

  it('a passed space’s list run by runSpace is marked run in the move, in its step: Undo clears it; a button of it is marked alone', () => {
    const { game, session, round, bs } = playing();
    const start = Object.assign(round.spaces[1], { name: 'Bonus' });
    start.onPass = [{ id: 'p', do: 'score', amount: 50, who: 'ask' }];
    const two = Object.assign(round.spaces[2], { name: 'Toll' });
    two.onPass = [
      { id: 't1', do: 'score', amount: -10, who: 'ask' },
      { id: 't2', do: 'skip', who: 'ask' },
    ];
    moveNow(game, session, 4);
    expect(passOwed(round, bs()).map((s) => s.name)).toEqual(['Bonus', 'Toll']);
    runSpace(game, session, newLive(), start, ['a'], 'onPass');
    expect([bs().last?.ranPass, passOwed(round, bs()).map((s) => s.name)]).toEqual([[start.id], ['Toll']]);
    expect(session.scoreLog.filter((e) => !e.undone).map((e) => [e.playerId, e.delta])).toEqual([['a', 50]]);
    // One Undo takes the points and the mark back together.
    undoAction(session, game);
    expect([bs().last?.ranPass, session.scoreLog.filter((e) => !e.undone)]).toEqual([undefined, []]);
    expect(passOwed(round, bs()).map((s) => s.name)).toEqual(['Bonus', 'Toll']);
    // One button of Toll's list (the turn box's): that one is run, the space still owes the other, which runSpace runs alone.
    markPassRan(bs(), two, two.onPass[0]);
    expect([passRan(bs().last, two, two.onPass[0]), passRan(bs().last, two, two.onPass[1])]).toEqual([true, false]);
    expect(passOwed(round, bs()).map((s) => s.name)).toEqual(['Bonus', 'Toll']);
    runSpace(game, session, newLive(), two, ['a'], 'onPass');
    expect(session.scoreLog.filter((e) => !e.undone)).toEqual([]);
    expect(passOwed(round, bs()).map((s) => s.name)).toEqual(['Bonus']);
    // Landing on a space counts as passing it; a move back passes nothing; a show saved with something odd there owes all.
    bs().last = { ...bs().last!, passed: [], landed: start.id, ranPass: undefined };
    expect(passOwed(round, bs()).map((s) => s.name)).toEqual(['Bonus']);
    bs().last = { ...bs().last!, back: true };
    expect(passOwed(round, bs())).toEqual([]);
    bs().last = { ...bs().last!, back: undefined, ranPass: 'x' as unknown as string[] };
    expect(passOwed(round, bs()).map((s) => s.name)).toEqual(['Bonus']);
  });

  it('a passing list run at a fork stays run once the way is picked (and an Undo of the way keeps the fork’s mark)', () => {
    const { game, session, round, bs } = playing();
    const start = Object.assign(round.spaces[1], { name: 'Bonus' });
    start.onPass = [{ id: 'p', do: 'score', amount: 200, who: 'ask' }];
    // A fork at Space 3: on to Space 4, or straight to Space 7.
    round.spaces[2].next.push(round.spaces[6].id);
    moveNow(game, session, 5);
    expect(bs().fork).toMatchObject({ playerId: 'a', stepsLeft: 3 });
    expect(passOwed(round, bs()).map((s) => s.name)).toEqual(['Bonus']);
    runSpace(game, session, newLive(), start, ['a'], 'onPass');
    const scored = () => session.scoreLog.filter((e) => !e.undone).map((e) => [e.playerId, e.delta]);
    expect([bs().last?.ranPass, passOwed(round, bs())]).toEqual([[start.id], []]);
    moveNow(game, session, bs().fork!.stepsLeft, round.spaces[6].id);
    expect(bs().last?.landed).toBe(round.spaces[8].id);
    expect([bs().last?.passed.includes(start.id), bs().last?.ranPass, passOwed(round, bs()), scored()]).toEqual([true, [start.id], [], [['a', 200]]]);
    // One button of the list, run at the fork, goes on too.
    undoAction(session, game);
    expect([bs().fork?.playerId, bs().last?.ranPass]).toEqual(['a', [start.id]]);
    undoAction(session, game);
    expect([bs().last?.ranPass, scored()]).toEqual([undefined, []]);
    markPassRan(bs(), start, start.onPass[0]);
    moveNow(game, session, bs().fork!.stepsLeft, round.spaces[6].id);
    expect([passRan(bs().last, start, start.onPass[0]), passOwed(round, bs())]).toEqual([true, []]);
    // A fresh move (not a fork's next leg) starts with nothing run.
    moveNow(game, session, 1);
    expect(bs().last?.ranPass).toBeUndefined();
  });

  it('only runs the board-game actions in a board-game round', () => {
    const { game, session } = playing();
    expect(runAction({ game, session, live: newLive(), selected: ['a'] }, { id: 'x', do: 'skip' })).toBe('This works only in board-game rounds');
  });
});

describe('board game: what fills the Steps box', () => {
  it('only the round’s own dice or movement wheel', () => {
    const game = newGame();
    game.players = [{ id: 'a', name: 'Ann', color: '#e6194b' }];
    const round = newBoardGameRound('Board');
    round.mover = { kind: 'dice', dice: '2d6' };
    game.rounds.push(round);
    const session = newSession(game);
    goToRound(session, game, 0);
    const live = newLive();
    rollMover(game, session, live);
    const o = live.overlay;
    expect(moverResult(game, round, o)).toBe(o?.kind === 'dice' ? o.roll!.total : -1);
    // A space's "Roll d20", or the Pick-a-player wheel landing on "Player 3": not a move.
    rollDice(live, session, quickDice(20, 1, 'd20'));
    expect(moverResult(game, round, live.overlay)).toBeNull();
    // Nor a space's "Roll 2d6" with the same dice as the movement roll.
    rollDice(live, session, quickDice(6, 2, '2d6'));
    expect(moverResult(game, round, live.overlay)).toBeNull();
    game.players.push({ id: 'b', name: 'Player 3', color: '#000' });
    openPlayerWheel(live, session);
    if (live.overlay?.kind === 'wheel') Object.assign(live.overlay, { spin: { from: 0, to: 1, startedAt: 0, duration: 1 }, result: 1 });
    expect(moverResult(game, round, live.overlay)).toBeNull();
  });

  it('saved dice with faces move by what a face says (“Back 2”), else by the number it came up on', () => {
    const game = newGame();
    game.players = [{ id: 'a', name: 'Ann', color: '#e6194b' }];
    const faces = ['1', '2', '3', 'Move back 1', 'Back 2', ''].map((label) => ({ label }));
    game.dice.push({ id: 'mv', name: 'Move die', showTotal: true, dice: [{ id: 'd', sides: 6, count: 2, customFaces: faces }] });
    const round = newBoardGameRound('Board');
    round.mover = { kind: 'dice', dice: 'Move die', diceId: 'mv' };
    game.rounds.push(round);
    const session = newSession(game);
    goToRound(session, game, 0);
    const live = newLive();
    rollMover(game, session, live);
    const o = live.overlay;
    if (o?.kind !== 'dice' || !o.roll) throw new Error('no roll');
    // Face 5 says “Back 2” (the stream shows that, not 5); face 6 is blank: 6.
    o.roll.dice = [5, 5].map((value) => ({ sides: 6, value, face: faces[value - 1] }));
    expect(moverResult(game, round, o)).toBe(-4);
    o.roll.dice[1] = { sides: 6, value: 6, face: faces[5] };
    expect(moverResult(game, round, o)).toBe(4);
    // “Move back 1” goes back too: -1 and 3.
    o.roll.dice = [4, 3].map((value) => ({ sides: 6, value, face: faces[value - 1] }));
    expect(moverResult(game, round, o)).toBe(2);
  });
});

describe('board game: spaces act by themselves (HOST-UX-SPEC 3.3)', () => {
  /** Ann and Bob on a new board (its spaces act by themselves), Ann's turn. */
  function selfRunning() {
    const game = newGame();
    game.players = ['Ann', 'Bob'].map((name, i) => ({ id: 'ab'[i], name, color: '#e6194b' }));
    const round = newBoardGameRound('Board');
    game.rounds.push(round);
    const session = newSession(game);
    goToRound(session, game, 0);
    const bs = () => session.boardgames![round.id];
    return { game, session, round, bs };
  }

  it('only actions that need no judgment run by themselves', () => {
    const game = newGame();
    const gem = newStatField('Gem', 'number');
    const crown = { ...newStatField('Crown', 'number'), unique: true as const };
    game.statFields = [gem, crown];
    const yes: Action[] = [
      { id: '1', do: 'score', amount: 100, who: 'party' },
      { id: '2', do: 'stat', field: gem.id, op: 'add', amount: 2, who: 'party' },
      { id: '3', do: 'sound', media: '', cue: 'right' },
      { id: '4', do: 'note', text: 'Hi' },
      { id: '5', do: 'reveal', next: true },
      { id: '6', do: 'hide', win: true },
      { id: '7', do: 'skip' },
      { id: '8', do: 'again' },
      { id: '9', do: 'steps', steps: -3 },
      { id: '10', do: 'goto', zone: 'z' },
      { id: '11', do: 'stat', field: crown.id, op: 'add', amount: 1, who: 'party' },
    ];
    for (const a of yes) expect(selfRuns(a, game), a.do).toBe(true);
    const no: Action[] = [
      { id: '1', do: 'score', amount: 100, who: 'party', card: true },
      { id: '2', do: 'score', amount: 100, who: 'selected' },
      { id: '3', do: 'stat', field: crown.id, op: 'add', amount: 1, who: 'ask' },
      { id: '4', do: 'dice', dice: 'd6' },
      { id: '5', do: 'wheel', wheel: PLAYER_WHEEL },
      { id: '6', do: 'question', question: textSlide('Q'), answer: textSlide('A') },
      { id: '7', do: 'shop', shop: 's' },
      { id: '8', do: 'popup', slide: textSlide('Hi') },
      { id: '9', do: 'timer', seconds: 10 },
      { id: '10', do: 'card', slide: textSlide('Psst') },
    ];
    for (const a of no) expect(selfRuns(a, game), a.do).toBe(false);
  });

  it('a new board’s spaces act by themselves; one without the rule, a hand move and a mixed list never run', () => {
    const { game, session, round, bs } = selfRunning();
    expect(round.selfRun).toBe(true);
    const s3 = round.spaces[3];
    s3.onLand = [{ id: 'x', do: 'score', amount: 100, who: 'party' }];
    moveNow(game, session, 3);
    expect(selfRunDue(game, session, round, bs()).map((d) => d.space.name)).toEqual(['Space 4']);
    // (Without the rule: none.)
    delete round.selfRun;
    expect(selfRunDue(game, session, round, bs())).toEqual([]);
    round.selfRun = true;
    // A mixed list waits whole.
    s3.onLand.push({ id: 'q', do: 'question', question: textSlide('Q'), answer: textSlide('A') });
    expect(selfRunDue(game, session, round, bs())).toEqual([]);
    s3.onLand.pop();
    // Put there by hand (once Ann's move owes nothing): never.
    selfRunNow(game, session, newLive(), false);
    sendNow(game, session, ['b'], { space: s3.id });
    expect(bs().last?.byHand).toBe(true);
    expect(selfRunDue(game, session, round, bs())).toEqual([]);
  });

  it('runs each passed list, then the landing, each its own step; Undo takes one back and it stays owed', () => {
    const { game, session, round, bs } = selfRunning();
    round.spaces[2].onPass = [{ id: 'p', do: 'score', amount: 10, who: 'party' }];
    round.spaces[3].onLand = [{ id: 'l', do: 'score', amount: 100, who: 'party' }];
    moveNow(game, session, 3);
    const steps = session.actionLog?.length ?? 0;
    const r = selfRunNow(game, session, newLive(), false);
    expect(r).toEqual({ said: ['Space 3: +$10: Ann', 'Space 4: +$100: Ann'], moved: false });
    expect(session.actionLog?.length).toBe(steps + 2);
    expect(session.scoreLog.map((e) => e.delta)).toEqual([10, 100]);
    expect(selfRunDue(game, session, round, bs())).toEqual([]);
    undoAction(session, game);
    expect(selfRunDue(game, session, round, bs()).map((d) => d.which)).toEqual(['onLand']);
  });

  it('a passing list waits whole: the landing after it waits too (nothing out of order)', () => {
    const { game, session, round, bs } = selfRunning();
    round.spaces[2].onPass = [{ id: 'p', do: 'dice', dice: 'd6' }];
    round.spaces[3].onLand = [{ id: 'l', do: 'score', amount: 100, who: 'party' }];
    moveNow(game, session, 3);
    expect(selfRunDue(game, session, round, bs())).toEqual([]);
  });

  it('a move a space makes is a new landing to run; the space it left doesn’t land', () => {
    const { game, session, round, bs } = selfRunning();
    round.spaces[4].onLand = [{ id: 'b', do: 'steps', steps: -3 }];
    round.spaces[1].onLand = [{ id: 'g', do: 'score', amount: 50, who: 'party' }];
    moveNow(game, session, 4);
    const first = bs().last?.id;
    const r = selfRunNow(game, session, newLive(), false);
    expect(r.moved).toBe(true);
    expect(bs().last?.landed).toBe(round.spaces[1].id);
    expect(bs().last?.id).not.toBe(first);
    expect(selfRunDue(game, session, round, bs()).map((d) => d.space.name)).toEqual(['Space 2']);
    selfRunNow(game, session, newLive(), false);
    expect(session.scoreLog.map((e) => e.delta)).toEqual([50]);
  });

  it('stops after five moves in a row in one turn: SELF_RUN_MOVES', () => {
    expect(SELF_RUN_MOVES).toBe(5);
    expect(SELF_RUN_STOP).toBe('Stopped after 5 moves in a row: the rest is on the blue button');
  });
});

describe('board game: the stage says what a space did (HOST-UX-SPEC 3.3)', () => {
  function board() {
    const game = newGame();
    game.players = ['Ann', 'Bob'].map((name, i) => ({ id: 'ab'[i], name, color: '#e6194b' }));
    const round = newBoardGameRound('Board');
    game.rounds.push(round);
    const session = newSession(game);
    goToRound(session, game, 0);
    const bs = () => session.boardgames![round.id];
    return { game, session, round, bs };
  }

  it('in viewers’ words: points, passing, a skip, a roll again, a move back; "?" for a secret space; a 🔒 token is "a token"', () => {
    const { game, session, round } = board();
    const seen = spaceSeen(session, round.id);
    const [start, s1] = round.spaces;
    const line = (run: Action[], on: 'land' | 'pass' = 'land', who = ['a'], sp = s1) => spaceLine(game, session, seen, sp, run, who, on, false);
    expect(line([{ id: '1', do: 'score', amount: 200, who: 'party' }])).toBe('Ann: +$200');
    expect(line([{ id: '1', do: 'score', amount: 200, who: 'party' }], 'pass', ['a'], start)).toBe('Ann passed Start: +$200');
    expect(line([{ id: '1', do: 'skip' }], 'land', ['b'])).toBe('Bob skips a turn');
    expect(line([{ id: '1', do: 'again' }])).toBe('Roll again');
    expect(line([{ id: '1', do: 'steps', steps: -3 }])).toBe('Ann goes back 3');
    expect(line([{ id: '1', do: 'note', text: 'secret plan' }])).toBe('');
    const coins = { ...newStatField('Coins', 'number'), audience: 'hidden' as const };
    game.statFields = [coins];
    expect(line([{ id: '1', do: 'stat', field: coins.id, op: 'add', amount: 2, who: 'party' }])).toBe('Ann: a token');
    s1.secret = true;
    expect(line([{ id: '1', do: 'score', amount: 200, who: 'party' }])).toBe('?');
    expect(cutSaid('x'.repeat(SAID_MAX + 5))).toHaveLength(SAID_MAX);
    expect(cutSaid('x'.repeat(SAID_MAX + 5)).endsWith('…')).toBe(true);
  });

  it('runSpace sets it with its step: Undo takes it away, a new move has none', () => {
    const { game, session, round, bs } = board();
    round.spaces[2].onLand = [{ id: 'x', do: 'score', amount: 100, who: 'party' }];
    moveNow(game, session, 2);
    expect(bs().last?.said).toBeUndefined();
    runSpace(game, session, newLive(), round.spaces[2], ['a']);
    expect(bs().last?.said).toBe('Ann: +$100');
    undoAction(session, game);
    expect(bs().last?.said).toBeUndefined();
    redoAction(session, game);
    expect(bs().last?.said).toBe('Ann: +$100');
    moveNow(game, session, 1, undefined, 'b');
    expect(bs().last?.said).toBeUndefined();
  });

  it('a landing that needs a token nobody it’s for holds: nothing runs, nothing is said or marked run, and it never runs by itself', () => {
    const { game, session, round, bs } = board();
    const ticket = { ...newStatField('Ticket', 'number'), id: 'tix', symbol: '🎟' };
    game.statFields = [ticket];
    const sp = round.spaces[2];
    sp.onLand = [{ id: 'x', do: 'score', amount: 50, who: 'ask', needs: { token: 'tix', uses: true } }];
    expect(selfRuns(sp.onLand[0], game)).toBe(false);
    moveNow(game, session, 2);
    expect(selfRunDue(game, session, round, bs())).toEqual([]);
    // (Bob, elsewhere on the board, holds one: it's Ann's landing, so not his.)
    setStat(session, 'b', ticket, 1);
    expect(runSpace(game, session, newLive(), sp, ['a'])).toBe('Nobody here holds 🎟 Ticket');
    expect([score(session, 'a'), score(session, 'b'), statNumber(game, session, 'b', ticket)]).toEqual([0, 0, 1]);
    expect([bs().last?.said, landingRan(session, bs().last)]).toEqual([undefined, false]);
    // (Ann holds one: it runs, said and marked.)
    setStat(session, 'a', ticket, 1);
    runSpace(game, session, newLive(), sp, ['a']);
    expect([score(session, 'a'), statNumber(game, session, 'a', ticket), bs().last?.said, landingRan(session, bs().last)]).toEqual([50, 0, 'Ann: +$50', true]);
  });

  it('a zone’s button that needs a token: Shift+click (anyway) runs it without', () => {
    const { game, session, round } = board();
    game.statFields = [{ ...newStatField('Ticket', 'number'), id: 'tix', symbol: '🎟' }];
    const z = {
      id: 'z',
      name: 'Shop',
      slide: { background: {}, elements: [] },
      actions: [{ id: 'x', do: 'score', amount: 5, who: 'ask', needs: { token: 'tix' } }] as Action[],
    };
    round.zones.push(z);
    expect(runZoneAction(game, session, newLive(), z, z.actions[0], ['a'], [], false, 'zone:z')).toBe('Nobody here holds 🎟 Ticket');
    expect(score(session, 'a')).toBe(0);
    runZoneAction(game, session, newLive(), z, z.actions[0], ['a'], [], false, 'zone:z', true);
    expect(score(session, 'a')).toBe(5);
    expect(overruleHint('Nobody here holds 🎟 Ticket')).toBe('Nobody here holds 🎟 Ticket · Shift+click runs it anyway');
    expect(overruleHint('Who uses their 🎟 Ticket?')).toBe('Who uses their 🎟 Ticket?');
  });

  it('a one of a kind someone else holds: not given, so the line doesn’t say it was', () => {
    const { game, session, round, bs } = board();
    const crown = { ...newStatField('Crown', 'number'), id: 'crown', unique: true as const };
    game.statFields = [crown];
    const sp = round.spaces[2];
    sp.onLand = [{ id: 'x', do: 'stat', field: 'crown', op: 'add', amount: 1, who: 'ask' }];
    moveNow(game, session, 2);
    runSpace(game, session, newLive(), sp, ['a']);
    expect([statNumber(game, session, 'a', crown), bs().last?.said]).toEqual([1, 'Ann: Crown +1']);
    moveNow(game, session, 2, undefined, 'b');
    expect(runSpace(game, session, newLive(), sp, ['b'])).toBe('Ann has Crown: not given');
    expect([statNumber(game, session, 'b', crown), bs().last?.said]).toEqual([0, undefined]);
  });

  it('a kept show’s line that isn’t words is dropped', () => {
    const { game, session, round, bs } = board();
    bs().last = { playerId: 'a', passed: [], landed: round.spaces[1].id, said: 5 as unknown as string };
    migrateSession(session, game);
    expect(bs().last?.said).toBeUndefined();
  });
});

describe('board game: a token’s ▶ Spend that moves keeps the turn’s roll (HOST-UX-SPEC 3.4)', () => {
  function board() {
    const game = newGame();
    game.players = ['Ann', 'Bob'].map((name, i) => ({ id: 'ab'[i], name, color: '#e6194b' }));
    const round = newBoardGameRound('Board');
    round.spaces[2].onLand = [{ id: 'x', do: 'score', amount: 100, who: 'party' }];
    game.rounds.push(round);
    const boots = { ...newStatField('Boots'), id: 'boots', min: 0, start: 1, spendCost: 1, onUse: [{ id: 'u', do: 'steps', steps: 2 }] as Action[] };
    game.statFields = [boots];
    const session = newSession(game);
    goToRound(session, game, 0);
    const bs = () => session.boardgames![round.id];
    const spend = () => spendToken(game, session, 'a', boots, { live: newLive(), selected: [], viewer: PANEL_VIEWER, board: round, bs: bs() });
    return { game, session, round, bs, spend };
  }

  it('Ann spends Boots before her roll: she moves 2, its landing is owed, and the turn’s roll is still hers', () => {
    const { game, session, round, bs, spend } = board();
    spend();
    expect(bs().positions.a).toEqual({ space: round.spaces[2].id });
    expect([bs().last?.extra, bs().last?.played, turnPlayed(bs())]).toEqual([true, undefined, false]);
    expect(moveOwes(session, round, bs().last!)).toBe(true);
    expect(rollMover(game, session, newLive())).toBeNull();
  });

  it('after her own move, a Spend’s move keeps the turn played', () => {
    const { game, session, bs, spend } = board();
    moveNow(game, session, 1);
    expect(turnPlayed(bs())).toBe(true);
    spend();
    expect([bs().last?.extra, bs().last?.played, turnPlayed(bs())]).toEqual([true, true, true]);
  });

  it('a kept show’s extra mark that isn’t true is dropped', () => {
    const { game, session, round, bs } = board();
    bs().last = { playerId: 'a', passed: [], landed: round.spaces[1].id, turn: 0, extra: 1 as unknown as true };
    migrateSession(session, game);
    expect(bs().last?.extra).toBeUndefined();
  });
});

describe('board game: Move by while hosting (setMover)', () => {
  function board() {
    const game = newGame();
    game.players = [{ id: 'a', name: 'Ann', color: '#e6194b' }];
    const wheel = newWheel('Steps wheel', ['1', '2', '3']);
    const prizes = newWheel('Prizes', ['Cake', 'Pie']);
    game.wheels.push(wheel, prizes);
    const round = newBoardGameRound('Board');
    game.rounds.push(round);
    const session = newSession(game);
    goToRound(session, game, 0);
    const live = newLive();
    return { game, round, session, live, wheel, prizes };
  }
  /** The roll or spin on screen, landed. */
  function land(live: ReturnType<typeof newLive>): void {
    const o = live.overlay?.kind === 'scoreboard' ? live.overlay.under : live.overlay;
    if (o?.kind === 'dice') o.startedAt -= o.duration;
    if (o?.kind === 'wheel' && o.spin) o.spin.startedAt -= o.spin.duration;
  }

  it('one named step; the same mover is no step; the new dice roll; Undo puts it back', () => {
    const { game, round, session, live } = board();
    expect(setMover(game, session, live, { kind: 'dice', dice: '2d6' })).toBeNull();
    expect(session.actionLog?.map((a) => a.text)).toEqual(['Move by: 🎲 2d6 (was 🎲 d6)']);
    expect(setMover(game, session, live, { kind: 'dice', dice: '2d6' })).toBeNull();
    expect(session.actionLog).toHaveLength(1);
    expect(moverDiceName(game, round)).toBe('2d6');
    rollMover(game, session, live);
    expect(live.overlay?.kind === 'dice' && live.overlay.roll?.dice.length).toBe(2);
    undoAction(session, game);
    expect(round.mover).toEqual({ kind: 'dice', dice: 'd6' });
  });

  it('not while the round’s own dice roll', () => {
    const { game, round, session, live } = board();
    rollMover(game, session, live);
    expect(setMover(game, session, live, { kind: 'dice', dice: 'd20' })).toBe('Still rolling: wait for it to land');
    expect([round.mover, session.actionLog ?? []]).toEqual([{ kind: 'dice', dice: 'd6' }, []]);
  });

  it('a landed roll of the round’s own is put away, whatever changed', () => {
    const { game, round, session, live, wheel } = board();
    rollMover(game, session, live);
    land(live);
    setMover(game, session, live, { kind: 'dice', dice: 'd20' });
    expect(live.overlay).toBeNull();
    rollMover(game, session, live);
    land(live);
    setMover(game, session, live, { kind: 'wheel', wheel: wheel.id });
    expect(live.overlay).toBeNull();
    expect(round.mover).toEqual({ kind: 'wheel', wheel: wheel.id });
  });

  it('under the scores: the roll goes from under them, the scores stay', () => {
    const { game, session, live, wheel } = board();
    rollMover(game, session, live);
    land(live);
    toggleScoreboard(live);
    setMover(game, session, live, { kind: 'wheel', wheel: wheel.id });
    expect(live.overlay?.kind).toBe('scoreboard');
    expect(live.overlay?.kind === 'scoreboard' && live.overlay.under).toBeUndefined();
  });

  it('a movement wheel landed, then dice: it goes, and nothing waits for it', () => {
    const { game, session, live, wheel } = board();
    setMover(game, session, live, { kind: 'wheel', wheel: wheel.id });
    rollMover(game, session, live);
    land(live);
    setMover(game, session, live, { kind: 'dice', dice: 'd6' });
    expect(live.overlay).toBeNull();
    expect(sideWaits(game, session, live)).toBeNull();
  });

  it('a side roll stays through dice for other dice and dice for a wheel', () => {
    const { game, session, live, wheel } = board();
    rollDice(live, session, quickDice(6, 1));
    land(live);
    const side = live.overlay;
    setMover(game, session, live, { kind: 'dice', dice: 'd20' });
    setMover(game, session, live, { kind: 'wheel', wheel: wheel.id });
    expect(live.overlay).toBe(side);
  });

  it('a side spin of the wheel it changes to: refused while it spins, put away once landed (not made the move)', () => {
    const { game, round, session, live, wheel } = board();
    openWheel(live, session, wheel);
    spinWheel(live, session, game);
    expect(setMover(game, session, live, { kind: 'wheel', wheel: wheel.id })).toBe('Still spinning: wait for it to land');
    expect([round.mover, session.actionLog ?? []]).toEqual([{ kind: 'dice', dice: 'd6' }, []]);
    land(live);
    expect(setMover(game, session, live, { kind: 'wheel', wheel: wheel.id })).toBeNull();
    expect(live.overlay).toBeNull();
    expect(moverResult(game, round, live.overlay)).toBeNull();
  });

  it('one space a turn: D says so', () => {
    const { game, session, live } = board();
    setMover(game, session, live, { kind: 'step' });
    expect(rollMover(game, session, live)).toMatch(/^This board moves one space at a time/);
  });

  it('putMoverAway alone: a side wheel and a side roll stay; the round’s own wheel goes only while the round moves by it', () => {
    const { round, session, live, wheel, prizes } = board();
    openWheel(live, session, prizes);
    putMoverAway(round, live);
    expect(live.overlay?.kind).toBe('wheel');
    rollDice(live, session, quickDice(6, 1));
    putMoverAway(round, live);
    expect(live.overlay?.kind).toBe('dice');
    openWheel(live, session, wheel);
    putMoverAway(round, live);
    expect(live.overlay?.kind).toBe('wheel');
    round.mover = { kind: 'wheel', wheel: wheel.id };
    putMoverAway(round, live);
    expect(live.overlay).toBeNull();
  });
});
