import { describe, expect, it } from 'vitest';
import {
  cardTargets,
  describeAction,
  givesUnique,
  itemCard,
  needsGate,
  needsPlayers,
  needsTail,
  onCard,
  outcomeActions,
  outcomeButtons,
  outcomeCards,
  panelWords,
  runAction,
  screenTargetWords,
  scoreEffect,
  scoreWords,
  stageHooks,
  targets,
  typedSteps,
  uniqueAsk,
  picksWho,
  whoArrow,
  whoFor,
  type CardOffer,
  type RunContext,
  type ScoreOffer,
  holdScores,
} from './actions';
import { ensureBoard, markByHand, movePlayer, newBoardGameRound, nextTurn, turnPlayed } from './boardgame';
import { newLive } from './live';
import {
  GAME_OWNER,
  migrateGame,
  newGame,
  newRound,
  newSlidesRound,
  newTextEl,
  newImageEl,
  newSavedCard,
  newShapeEl,
  PLAYER_WHEEL,
  cardPlaceholder,
  textSlide,
  type Action,
  type CardWho,
  type SlideElement,
} from './model';
import { copyActions, firstShowTarget, retargetShow, setShowTarget, showTarget, type ShowAction } from './listedit';
import { cardsOut } from './sentcards';
import { coveredItems, mediaUsage } from './usage';
import { actionProblem } from './refs';
import { logged, stepText, undoAction } from './toolset';
import { addScreenBeside, ensureWorld, mapState, moveTo, newRpgRound, newVariant, newWorld } from './rpg';
import { objectSeen } from './hidden';
import { goToRound, newSession, score } from './session';
import { sendNow } from '../play/boardgame/bgops';
import { movesAway, outcomeRefused, runOutcome, type OutcomeWhere } from '../play/host/outcomerun';
import { newStatField, setStat, statNumber, statValue } from './toolset';

function setup(): RunContext {
  const game = newGame();
  game.players = [{ id: 'a', name: 'Ann', color: '#e6194b' }];
  game.statFields = [
    { ...newStatField('Class', 'text'), id: 'class', start: 'Bard' },
    { ...newStatField('Potion'), id: 'potion', start: 0, min: 0, audience: 'sheet' },
  ];
  return { game, session: newSession(game), live: newLive(), selected: ['a'] };
}

describe('a button that gives a one of a kind to “Host picks who” (HOST-UX-SPEC 1.10)', () => {
  function crowned(): RunContext {
    const ctx = setup();
    ctx.game.players.push({ id: 'b', name: 'Bob', color: '#3cb44b' });
    ctx.session = newSession(ctx.game);
    ctx.game.statFields!.push({ ...newStatField('Crown'), id: 'crown', min: 0, max: 1, unique: true, audience: 'sheet' });
    return ctx;
  }
  const give = (more: Partial<Action> = {}): Action => ({ id: 'g', do: 'stat', field: 'crown', op: 'add', amount: 1, who: 'ask', ...more }) as Action;

  it('is one when it gives a one of a kind to “Host picks who” or the selected players', () => {
    const { game } = crowned();
    expect([give(), give({ who: undefined }), give({ who: 'selected' }), give({ op: 'set' })].map((a) => givesUnique(a, game))).toEqual([
      true,
      true,
      true,
      true,
    ]);
    // (Not when it takes it, goes to the party or everyone, or the token is a counted one.)
    expect(
      [give({ amount: -1 }), give({ who: 'party' }), give({ who: 'all' }), give({ field: 'potion' }), give({ op: 'set', amount: 0 })].map((a) =>
        givesUnique(a, game),
      ),
    ).toEqual([false, false, false, false, false]);
    expect(givesUnique({ id: 'i', do: 'item', item: 'crown', qty: 1, op: 'give', who: 'ask' }, game)).toBe(true);
    expect(givesUnique({ id: 'i', do: 'item', item: 'crown', qty: 1, op: 'take', who: 'ask' }, game)).toBe(false);
  });

  it('asks who first while it would go to several, by name, and never names a 🔒 one in one window', () => {
    const ctx = crowned();
    expect(uniqueAsk({ ...ctx, chosen: ['a', 'b'] }, give())).toBe('Pick who gets Crown first');
    expect(uniqueAsk({ ...ctx, chosen: ['a'] }, give())).toBeNull();
    expect(uniqueAsk({ ...ctx, chosen: [] }, give())).toBeNull();
    expect(uniqueAsk({ ...ctx, selected: ['a', 'b'] }, give({ who: 'selected' }))).toBe('Pick who gets Crown first');
    expect(uniqueAsk({ ...ctx, chosen: ['a', 'b'] }, give({ field: 'potion' }))).toBeNull();
    ctx.game.statFields!.at(-1)!.audience = 'hidden';
    expect(uniqueAsk({ ...ctx, chosen: ['a', 'b'], hide: true }, give())).toBe('Pick who it’s for first');
    expect(uniqueAsk({ ...ctx, chosen: ['a', 'b'] }, give())).toBe('Pick who gets Crown first');
  });
});

describe('a wheel button', () => {
  it('spins the 🎯 wheel as "Pick a team" when each player is a team (alone, or with another)', () => {
    const ctx = setup();
    const names = () => (ctx.live.overlay?.kind === 'wheel' ? [ctx.live.overlay.name, ...(ctx.live.overlay.extra ?? []).map((w) => w.name)] : []);
    runAction(ctx, { id: '1', do: 'wheel', wheel: PLAYER_WHEEL });
    expect(names()).toEqual(['Pick a player']);
    runAction({ ...ctx, teams: true }, { id: '1', do: 'wheel', wheel: PLAYER_WHEEL, also: [PLAYER_WHEEL] });
    expect(names()).toEqual(['Pick a team', 'Pick a team']);
  });

  it('says so on its button and in what it tells the host', () => {
    const ctx = setup();
    const spin: Action = { id: '1', do: 'wheel', wheel: PLAYER_WHEEL };
    expect(describeAction(ctx.game, spin)).toBe('Spin Pick a player');
    expect(describeAction(ctx.game, spin, 'land', true)).toBe('Spin Pick a team');
    expect(runAction({ ...ctx, teams: true }, spin)).toBe('Spin Pick a team');
  });
});

describe('a 🎲 Roll dice button (MERGES-3-SPEC §L)', () => {
  const fate = { id: 'fate', name: 'Fate dice', showTotal: true, dice: [{ id: 'fd', sides: 6, count: 4 }] };
  const rolled = (ctx: RunContext) => (ctx.live.overlay?.kind === 'dice' ? ctx.live.overlay.preset.id : null);

  it('rolls its saved dice after they are renamed, and its label says their name now', () => {
    const ctx = setup();
    ctx.game.dice = [{ ...fate }];
    const roll: Action = { id: '1', do: 'dice', dice: 'Fate dice', diceId: 'fate' };
    ctx.game.dice[0].name = 'Chaos dice';
    expect(describeAction(ctx.game, roll)).toBe('Roll Chaos dice');
    expect(runAction(ctx, roll)).toBe('Roll Chaos dice');
    expect(rolled(ctx)).toBe('fate');
    // (Other dice given the name it had: its own still, by id.)
    ctx.game.dice.push({ ...fate, id: 'other' });
    ctx.live.overlay = null;
    expect(runAction(ctx, roll)).toBe('Roll Chaos dice');
    expect(rolled(ctx)).toBe('fate');
  });

  it('deleted dice say so, in play and to the checklist; nothing rolls', () => {
    const ctx = setup();
    const roll: Action = { id: '1', do: 'dice', dice: 'Fate dice', diceId: 'fate' };
    expect(actionProblem(ctx.game, roll)).toBe('Those dice no longer exist');
    expect(runAction(ctx, roll)).toBe('Those dice no longer exist');
    expect(ctx.live.overlay).toBeNull();
    // (Its label keeps the name it had.)
    expect(describeAction(ctx.game, roll)).toBe('Roll Fate dice');
  });

  it('without a link, as before: saved dice of that name or id, else standard dice, else why not', () => {
    const ctx = setup();
    ctx.game.dice = [{ ...fate }];
    for (const dice of ['Fate dice', 'fate']) {
      runAction(ctx, { id: '1', do: 'dice', dice });
      expect(rolled(ctx)).toBe('fate');
    }
    expect(runAction(ctx, { id: '1', do: 'dice', dice: '2d6' })).toBe('Roll 2d6');
    expect(ctx.live.overlay?.kind === 'dice' && ctx.live.overlay.name).toBe('2d6');
    expect(describeAction(ctx.game, { id: '1', do: 'dice', dice: '2d6' })).toBe('Roll 2d6');
    expect(runAction(ctx, { id: '1', do: 'dice', dice: 'Fate' })).toBe('“Fate” isn’t dice (try d20 or 2d6)');
  });
});

describe('a 🔒 host-only token in one window', () => {
  const ring = { ...newStatField('Cursed ring'), id: 'ring', start: 0, min: 0, audience: 'hidden' as const };

  it('a + / − of it says “a token changed” in the quiet words, and its name otherwise', () => {
    const ctx = setup();
    ctx.game.statFields!.push(ring);
    const give: Action = { id: '1', do: 'stat', field: 'ring', op: 'add', amount: 1, who: 'selected' };
    expect(describeAction(ctx.game, give)).toBe('Cursed ring +1');
    expect(describeAction(ctx.game, give, undefined, false, undefined, true)).toBe('a token changed');
    expect(describeAction(ctx.game, { ...give, amount: -2 }, undefined, false, undefined, true)).toBe('a token changed');
    // (Not a host-only one: as ever.)
    expect(describeAction(ctx.game, { ...give, field: 'potion' }, undefined, false, undefined, true)).toBe('Potion +1');
  });

  it('a + run with no words of the caller’s keeps “a token changed” for its step, and says it in one window', () => {
    const ctx = setup();
    ctx.game.statFields!.push(ring);
    const give: Action = { id: '1', do: 'stat', field: 'ring', op: 'add', amount: 2, who: 'selected' };
    expect(runAction(ctx, give)).toBe('Cursed ring +2: Ann');
    expect(ctx.session.actionLog?.at(-1)).toMatchObject({ text: 'Cursed ring +2 (Ann)', quiet: 'a token changed (Ann)' });
    expect(runAction({ ...ctx, hide: true }, give)).toBe('a token changed: Ann');
    // (Not a host-only one: one text.)
    runAction({ ...ctx, hide: true }, { ...give, field: 'potion' });
    expect(ctx.session.actionLog?.at(-1)?.quiet).toBeUndefined();
  });

  it('a Give of an item (a game saved before tokens, not loaded yet) gives the token of that id', () => {
    const ctx = setup();
    const give = { id: '1', do: 'item', item: 'potion', qty: 2, op: 'give', who: 'selected' } as Action;
    expect(describeAction(ctx.game, give)).toBe('Potion +2');
    expect(runAction(ctx, give)).toBe('Potion +2: Ann');
    expect(statNumber(ctx.game, ctx.session, 'a', ctx.game.statFields![1])).toBe(2);
    // A Take: that many off.
    expect(runAction(ctx, { ...give, op: 'take', qty: 1 } as Action)).toBe('Potion −1: Ann');
    expect(statNumber(ctx.game, ctx.session, 'a', ctx.game.statFields![1])).toBe(1);
  });

  it('points it gives keep the quiet words for the 📜 Log in one window', () => {
    const ctx = setup();
    const [e] =
      (runAction(ctx, { id: '1', do: 'score', amount: 100, who: 'selected' }, 'Ann uses Cursed ring: +$100', 'Ann uses an item: +$100'), ctx.session.scoreLog);
    expect([e.reason, e.quiet]).toEqual(['Ann uses Cursed ring: +$100', 'Ann uses an item: +$100']);
  });
});

describe('running buttons that point nowhere', () => {
  it('won’t write a number into a stat that isn’t a number', () => {
    const ctx = setup();
    expect(runAction(ctx, { id: '1', do: 'stat', field: 'class', op: 'add', amount: -1, who: 'selected' })).toBe('That’s a stat, not a token');
    expect(statValue(ctx.game, ctx.session, 'a', ctx.game.statFields![0])).toBe('Bard');
  });

  it('won’t give a token that was deleted (no “Mystery token”)', () => {
    const ctx = setup();
    const give: Action = { id: '1', do: 'stat', field: 'potion', op: 'add', amount: 1, who: 'selected' };
    expect(runAction(ctx, give)).toBe('Potion +1: Ann');
    const potion = ctx.game.statFields!.pop()!;
    expect(runAction(ctx, give)).toBe('That token no longer exists');
    expect(runAction(ctx, { id: '2', do: 'item', item: 'potion', qty: 1, op: 'give', who: 'selected' } as Action)).toBe('That token no longer exists');
    expect(ctx.session.stats?.a?.[potion.id]).toBe(1);
  });

  it('won’t open a shop that was deleted, or none chosen, and says which', () => {
    const ctx = setup();
    expect(runAction(ctx, { id: '1', do: 'shop', shop: 'gone' })).toBe('That shop no longer exists');
    expect(runAction(ctx, { id: '2', do: 'shop', shop: '' })).toBe('No shop chosen');
    expect(ctx.live.overlay).toBeNull();
  });

  it('won’t send players to a deleted space or zone, or move them to a deleted screen', () => {
    const ctx = setup();
    const board = newBoardGameRound();
    ctx.board = board;
    ctx.bs = { positions: { a: { space: board.spaces[0].id } }, order: ['a'], turn: 0 };
    expect(runAction(ctx, { id: '1', do: 'goto', zone: 'gone', who: 'selected' })).toBe('That zone no longer exists');
    expect(runAction(ctx, { id: '2', do: 'goto', space: 'gone', who: 'selected' })).toBe('That space no longer exists');
    expect(ctx.bs.positions.a).toEqual({ space: board.spaces[0].id });
    ctx.world = newWorld();
    ctx.st = { positions: {}, parties: [], active: '', knowledge: {}, objects: {}, added: {}, mapShown: false };
    expect(runAction(ctx, { id: '3', do: 'move', to: { map: ctx.world.maps[0].id, screen: 'gone' } })).toBe('That screen no longer exists');
  });
});

describe('stat buttons that change nothing', () => {
  it('store nothing, log nothing and play no Damage sound (so an item used for nothing is kept)', () => {
    const ctx = setup();
    const hp = { ...newStatField('HP'), id: 'hp', start: 10, min: 0, max: 10 };
    ctx.game.statFields = [hp];
    // Never touched (10/10): HP = 10, or 99 (kept to the max), leaves it as it was, with no value stored.
    runAction(ctx, { id: '1', do: 'stat', field: 'hp', op: 'set', amount: 10, who: 'selected' });
    runAction(ctx, { id: '2', do: 'stat', field: 'hp', op: 'set', amount: 99, who: 'selected' });
    expect(ctx.session.stats?.a?.hp).toBeUndefined();
    expect(ctx.session.actionLog ?? []).toHaveLength(0);
    runAction(ctx, { id: '3', do: 'stat', field: 'hp', op: 'set', amount: 0, who: 'selected' });
    expect(statValue(ctx.game, ctx.session, 'a', hp)).toBe(0);
    expect(ctx.session.actionLog).toHaveLength(1);
    // (HP = 0 from 10 went down: that hurt.)
    expect(ctx.live.blip?.key).toBe('hurt');
    Object.assign(ctx.live, { blip: null });
    // Poison at 0 HP takes nothing: no Damage sound, no step. With HP left, it hurts.
    runAction(ctx, { id: '4', do: 'stat', field: 'hp', op: 'add', amount: -3, who: 'selected' });
    expect(ctx.live.blip).toBeFalsy();
    expect(ctx.session.actionLog).toHaveLength(1);
    runAction(ctx, { id: '5', do: 'stat', field: 'hp', op: 'set', amount: 2, who: 'selected' });
    runAction(ctx, { id: '6', do: 'stat', field: 'hp', op: 'add', amount: -3, who: 'selected' });
    expect(statValue(ctx.game, ctx.session, 'a', hp)).toBe(0);
    expect(ctx.live.blip?.key).toBe('hurt');
  });
});

describe('typed steps', () => {
  it('a negative number turns a move round; never 0', () => {
    expect(typedSteps(1, 3)).toBe(3);
    expect(typedSteps(-1, 3)).toBe(-3);
    expect(typedSteps(1, -4)).toBe(-4);
    expect(typedSteps(-2, -4)).toBe(4);
    expect(typedSteps(-2, 0)).toBe(-1);
    expect(typedSteps(1, NaN)).toBe(1);
    expect(typedSteps(1, 2.6)).toBe(3);
  });
});

describe('who “the party” is', () => {
  function board() {
    const game = newGame();
    game.players = ['Ann', 'Bob'].map((name, i) => ({ id: 'ab'[i], name, color: '#e6194b' }));
    const round = newBoardGameRound();
    game.rounds = [round];
    const session = newSession(game);
    const bs = ensureBoard(session, game, round);
    return { game, session, round, bs, ctx: { game, session, live: newLive(), board: round, bs, selected: [] } as RunContext };
  }

  it('on a board, is the player the button is for (not whoever’s turn it is)', () => {
    const { round, bs, ctx } = board();
    // Ann's turn; the button is Bob's (he landed there, or was picked on the space's card).
    expect(targets({ ...ctx, chosen: ['b'] }, 'party')).toEqual(['b']);
    expect(runAction({ ...ctx, chosen: ['b'] }, { id: '1', do: 'steps', steps: 3, who: 'party' })).toBe('Forward 3 spaces: Bob · Landed on Space 4');
    expect(bs.positions.b.space).toBe(round.spaces[3].id);
    expect(bs.positions.a.space).toBe(round.spaces[0].id);
    // Unset means the same; with nobody chosen it's whoever's turn it is.
    runAction({ ...ctx, chosen: ['b'] }, { id: '2', do: 'skip' });
    expect(bs.skips).toEqual({ b: 1 });
    expect(targets(ctx, 'party')).toEqual(['a']);
  });

  it('“Whoever’s up” (stored as picker) is whose turn it is in a board game, with or without the board’s state', () => {
    const { session, bs, ctx } = board();
    session.phase = 'boardgame';
    session.currentRound = 0;
    // (A hidden picker left over from a board doesn't count here.)
    session.currentPickerId = 'a';
    bs.turn = bs.order.indexOf('b');
    expect(targets(ctx, 'picker')).toEqual(['b']);
    expect(targets({ ...ctx, bs: undefined, board: undefined }, 'picker')).toEqual(['b']);
    // (The party is unchanged: the button's player, else the turn.)
    expect(targets({ ...ctx, chosen: ['a'] }, 'party')).toEqual(['a']);
    // On a board it's the picker; nobody up: nobody.
    session.phase = 'board';
    expect(targets(ctx, 'picker')).toEqual(['a']);
    session.currentPickerId = undefined;
    expect(targets(ctx, 'picker')).toEqual([]);
  });

  it('moving everyone keeps the mover’s last move (their landing buttons) and the board otherwise as it was', () => {
    const { round, bs, ctx } = board();
    // Ann moved and landed; then one of her landing buttons moves everyone 2 spaces.
    bs.last = { playerId: 'a', passed: [], landed: round.spaces[0].id, turn: bs.turns ?? 0 };
    runAction(ctx, { id: '3', do: 'steps', steps: 2, who: 'all' });
    expect([bs.positions.a.space, bs.positions.b.space]).toEqual([round.spaces[2].id, round.spaces[2].id]);
    expect(bs.last?.playerId).toBe('a');
  });

  it('a “Back 3” pressed where the move landed keeps the Start bonus it passed on the way (not on a later turn)', () => {
    const { round, bs, ctx } = board();
    const [start, s2, , , , , , , , , s11, s12] = round.spaces;
    start.onPass = [{ id: 'bonus', do: 'score', amount: 200, who: 'party' }];
    // Ann, on the last space, moves 2: past Start, onto Space 2 (a "Back 3" space).
    bs.positions.a = { space: s12.id };
    movePlayer(round, bs, 'a', 2);
    expect(bs.last).toMatchObject({ passed: [start.id], landed: s2.id });
    runAction({ ...ctx, chosen: ['a'] }, { id: 'b3', do: 'steps', steps: -3, who: 'party' });
    expect(bs.positions.a.space).toBe(s11.id);
    expect(bs.last?.landed).toBe(s11.id);
    expect(bs.last?.passed).toContain(start.id);
    // The next turn's "Back 3" (Bob's, then Ann's turn again): her last move's buttons aren't brought back.
    nextTurn(bs);
    nextTurn(bs);
    runAction({ ...ctx, chosen: ['a'] }, { id: 'b3', do: 'steps', steps: -3, who: 'party' });
    expect(bs.last?.passed).toEqual([]);
  });

  it('a piece put on a space by hand isn’t a move: a button’s move after it keeps its landing and the turn played, and its space isn’t passed', () => {
    const back3: Action = { id: 'b3', do: 'steps', steps: -3, who: 'party' };
    // (a) Ann moved and her landing ran; Bob dragged by hand; then her space's Back 3: her new landing is the last move.
    let { round, bs, ctx } = board();
    movePlayer(round, bs, 'a', 3);
    bs.last!.ran = true;
    bs.positions.b = { space: round.spaces[7].id };
    markByHand(bs, 'b', round.spaces[7].id);
    expect(bs.last).toMatchObject({ playerId: 'b', byHand: true, played: true });
    runAction({ ...ctx, chosen: ['a'] }, back3);
    expect(bs.last).toMatchObject({ playerId: 'a', landed: round.spaces[0].id });
    expect([bs.last?.byHand, turnPlayed(bs)]).toEqual([undefined, true]);
    // (b, c) Bob's Put on Space 8 line's Forward 2, then a Back 3: Ann's turn stays played, and Space 8 wasn't passed.
    ({ round, bs, ctx } = board());
    movePlayer(round, bs, 'a', 3);
    bs.positions.b = { space: round.spaces[7].id };
    markByHand(bs, 'b', round.spaces[7].id);
    runAction({ ...ctx, chosen: ['b'] }, { id: 'f2', do: 'steps', steps: 2, who: 'party' });
    expect(bs.last).toMatchObject({ playerId: 'b', landed: round.spaces[9].id, played: true });
    expect([bs.last?.passed.includes(round.spaces[7].id), turnPlayed(bs)]).toEqual([false, true]);
    runAction({ ...ctx, chosen: ['b'] }, back3);
    expect([bs.last?.landed, turnPlayed(bs)]).toEqual([round.spaces[6].id, true]);
    // A hand move alone, before the turn's move: the turn isn't played, after a button's move either.
    ({ round, bs, ctx } = board());
    bs.positions.b = { space: round.spaces[7].id };
    markByHand(bs, 'b', round.spaces[7].id);
    runAction({ ...ctx, chosen: ['b'] }, { id: 'f2', do: 'steps', steps: 2, who: 'party' });
    expect([bs.last?.played, turnPlayed(bs)]).toEqual([undefined, false]);
  });

  it('in an RPG, is the party standing where the object is (not the one viewers follow)', () => {
    const game = newGame();
    game.players = ['Ann', 'Bob', 'Cy'].map((name, i) => ({ id: 'abc'[i], name, color: '#e6194b' }));
    const hp = { ...newStatField('HP'), id: 'hp', start: 10 };
    game.statFields = [hp];
    const round = newRpgRound(game);
    game.rounds = [round];
    const world = game.worlds![0];
    const map = world.maps[0];
    const village = addScreenBeside(map, map.screens[0], 'e', 'Village')!;
    const cave = addScreenBeside(map, village, 'e', 'Cave')!;
    const session = newSession(game);
    const st = ensureWorld(session, game, round)!;
    // Cy goes to the Village on his own (viewers follow him), Ann & Bob stay at the start.
    moveTo(game, st, world, { map: map.id, screen: village.id }, { players: ['c'], session });
    const [ab, c] = st.parties;
    st.active = c.id;
    const ctx: RunContext = { game, session, live: newLive(), world, st, selected: [] };
    // A trap at the start hurts Ann & Bob, not Cy.
    runAction({ ...ctx, at: map.screens[0].id }, { id: '1', do: 'stat', field: 'hp', op: 'add', amount: -3, who: 'party' });
    expect(['a', 'b', 'c'].map((id) => statValue(game, session, id, hp))).toEqual([7, 7, 10]);
    // With the Damage sound (on the audience side).
    expect(ctx.live.blip?.key).toBe('hurt');
    // On a screen nobody stands on (or with no object), it's the followed party.
    expect(targets({ ...ctx, at: cave.id }, 'party')).toEqual(['c']);
    expect(targets(ctx, 'party')).toEqual(['c']);
    // A move from the start's object moves Ann & Bob there, as they are.
    runAction({ ...ctx, at: map.screens[0].id }, { id: '2', do: 'move', to: { map: map.id, screen: cave.id }, who: 'party' });
    expect([st.positions.a.screen, st.positions.b.screen, st.positions.c.screen]).toEqual([cave.id, cave.id, village.id]);
    expect(st.parties.map((p) => p.members)).toEqual([ab.members, ['c']]);
  });
});

describe('a 🚪 Go to a screen button’s Arrive at (MERGES-3-SPEC §D)', () => {
  function world() {
    const game = newGame();
    game.players = [{ id: 'a', name: 'Ann', color: '#e6194b' }];
    const round = newRpgRound(game);
    game.rounds = [round];
    const w = game.worlds![0];
    const map = w.maps[0];
    const cave = addScreenBeside(map, map.screens[0], 'e', 'Cave')!;
    // A spawn point in the middle, and a rock in the far corner.
    const spawn = { ...newShapeEl('rect'), x: 900, y: 500, w: 100, h: 100, role: { class: 'spawn' as const } };
    const rock = { ...newShapeEl('rect'), name: 'Rock', x: 1600, y: 200, w: 100, h: 100 };
    cave.slide.elements.push(spawn, rock);
    const session = newSession(game);
    const st = ensureWorld(session, game, round)!;
    const ctx: RunContext = { game, session, live: newLive(), world: w, st, selected: [] };
    return { ctx, st, to: { map: map.id, screen: cave.id }, spawn, rock };
  }
  const near = (p: { x?: number; y?: number } | undefined, el: SlideElement) =>
    Math.abs((p?.x ?? 0) - (el.x + el.w / 2)) < 200 && Math.abs((p?.y ?? 0) - (el.y + el.h / 2)) < 200;

  it('lands the party on the chosen object; without one, where it did (the screen’s arrival point)', () => {
    const one = world();
    runAction(one.ctx, { id: 'g', do: 'move', to: one.to, arrive: one.rock.id, who: 'party' });
    expect(one.st.positions.a).toMatchObject(one.to);
    expect(near(one.st.positions.a, one.rock)).toBe(true);
    const two = world();
    runAction(two.ctx, { id: 'g', do: 'move', to: two.to, who: 'party' });
    expect(near(two.st.positions.a, two.spawn)).toBe(true);
    expect(near(two.st.positions.a, two.rock)).toBe(false);
  });
});

describe('button labels', () => {
  it('say where a move goes, and what a reveal or hide shows and on which screen', () => {
    const game = newGame();
    game.players = [{ id: 'a', name: 'Ann', color: '#e6194b' }];
    const round = newRpgRound(game);
    game.rounds = [round];
    const map = game.worlds![0].maps[0];
    const road = addScreenBeside(map, map.screens[0], 'e', 'Road')!;
    const lake = addScreenBeside(map, road, 'e', 'Lake')!;
    const chest = { ...newShapeEl('rect'), name: 'Hidden chest', secret: true };
    road.slide.elements.push(chest);
    const reveal: Action = { id: '1', do: 'reveal', object: chest.id };
    expect(describeAction(game, { id: '2', do: 'move', to: { map: map.id, screen: lake.id } })).toBe('Go to Lake');
    expect(describeAction(game, reveal)).toBe('Show Hidden chest (Road)');
    expect(describeAction(game, { id: '3', do: 'hide', object: chest.id })).toBe('Hide Hidden chest (Road)');
    // The log says the same (the card puts the object's name first).
    const session = newSession(game);
    const st = ensureWorld(session, game, round)!;
    runAction({ game, session, live: newLive(), world: game.worlds![0], st, selected: [] }, reveal, `Elder: ${describeAction(game, reveal)}`);
    expect(session.actionLog?.at(-1)?.text).toBe('Elder: Show Hidden chest (Road)');
    expect(session.reveals?.[`object:${game.worlds![0].id}/${chest.id}`]).toBe(true);
    // An unnamed one is named as the Layers list names it, not just "object".
    const ellipse = newShapeEl('ellipse');
    road.slide.elements.push(ellipse);
    expect(describeAction(game, { id: '4', do: 'reveal', object: ellipse.id })).toBe('Show Ellipse (Road)');
  });

  it('👁 Show an object only on a look of its screen that isn’t up now: recorded, so it counts when that look comes up', () => {
    const game = newGame();
    const round = newRpgRound(game);
    game.rounds = [round];
    const world = game.worlds![0];
    const start = world.maps[0].screens[0];
    const night = newVariant(undefined, start, 'Night');
    start.variants = [night];
    const chest = { ...newShapeEl('rect'), name: 'Chest', secret: true };
    night.slide.elements.push(chest);
    const session = newSession(game);
    const st = ensureWorld(session, game, round)!;
    const show: Action = { id: '1', do: 'reveal', object: chest.id };
    expect(runAction({ game, session, live: newLive(), world, st, selected: [] }, show)).toBe('Show Chest (Start)');
    expect(session.reveals?.[`object:${world.id}/${chest.id}`]).toBe(true);
  });

  it('👁 Show / 🙈 Hide a board space: by its name, “? (secret)” in one window while it’s hidden; one undoable step', () => {
    const game = newGame();
    const round = newBoardGameRound('Board');
    game.rounds = [round];
    const trap = round.spaces[4];
    trap.name = 'Trap Door';
    trap.secret = true;
    const show: Action = { id: '1', do: 'reveal', space: trap.id };
    const hide: Action = { id: '2', do: 'hide', space: round.spaces[2].id };
    expect(describeAction(game, show)).toBe('Show Trap Door');
    expect(describeAction(game, show, undefined, false, undefined, true)).toBe('Show ? (secret)');
    expect(describeAction(game, hide)).toBe('Hide Space 3');
    const session = newSession(game);
    expect(describeAction(game, show, undefined, false, { reveals: session.reveals, round: round.id })).toBe('Show ? (secret)');
    // A wheel slice's (no board of its own): the round is found by the space.
    const live = newLive();
    expect(runAction({ game, session, live, selected: [], hide: true }, show)).toBe('Show ? (secret)');
    expect(session.reveals).toEqual({ [`space:${round.id}/${trap.id}`]: true });
    expect(session.actionLog?.map((a) => [a.text, a.quiet])).toEqual([['Show Trap Door', 'Show ? (secret)']]);
    // Shown now: one window names it.
    expect(describeAction(game, show, undefined, false, { reveals: session.reveals, round: round.id })).toBe('Show Trap Door');
    runAction({ game, session, live, selected: [] }, hide);
    expect(session.reveals?.[`space:${round.id}/${round.spaces[2].id}`]).toBe(false);
    // (Hidden after the step: one window's words never name it, as a menu's 🙈 Hide.)
    expect([stepText(session.actionLog!.at(-1)!, false), stepText(session.actionLog!.at(-1)!, true)]).toEqual(['Hide Space 3', 'Hide ? (secret)']);
    undoAction(session);
    undoAction(session);
    expect(session.reveals).toBeUndefined();
    // Deleted: it says so, and nothing changes.
    const gone: Action = { id: '3', do: 'reveal', space: 'nope' };
    expect(actionProblem(game, gone)).toBe('That space no longer exists');
    expect(runAction({ game, session, live, selected: [] }, gone)).toBe('That space no longer exists');
    expect(describeAction(game, gone)).toBe('Show a space');
  });

  it('👁 Show the next hidden thing: what Q does, on the host’s screen; nothing there, it says so', () => {
    const { game, session, live } = setup();
    const next: Action = { id: '1', do: 'reveal', next: true };
    expect(describeAction(game, next)).toBe('Show the next hidden thing');
    expect(runAction({ game, session, live, selected: [] }, next)).toBe('Nothing hidden on stage');
    let left = 2;
    stageHooks.showNext = () => left--;
    try {
      expect(runAction({ game, session, live, selected: [] }, next, 'Wheel: Show the next hidden thing')).toBe('Wheel: Show the next hidden thing');
      expect(left).toBe(1);
      left = -1;
      expect(runAction({ game, session, live, selected: [] }, next)).toBe('Nothing hidden on stage');
    } finally {
      stageHooks.showNext = undefined;
    }
    // (A Hide can't aim at it: a game file edited by hand.)
    expect(actionProblem(game, { id: '2', do: 'hide', next: true })).toBe('Only 👁 Show can aim at the next hidden thing');
  });

  it('👁 Show / 🙈 Hide How to win: the round being played’s, one step that never quotes it; outside a board game, or with no text, it says so (MERGES-3-SPEC §W)', () => {
    const game = newGame();
    const quiz = newRound('Quiz');
    const round = newBoardGameRound('Board');
    round.winNotes = 'Own three Zebras';
    game.rounds = [quiz, round];
    const session = newSession(game);
    const live = newLive();
    const show: Action = { id: '1', do: 'reveal', win: true };
    const hide: Action = { id: '2', do: 'hide', win: true };
    expect([describeAction(game, show), describeAction(game, hide), describeAction(game, show, undefined, false, undefined, true)]).toEqual([
      'Show How to win',
      'Hide How to win',
      'Show How to win',
    ]);
    // Outside a board-game round: it says so plainly and changes nothing.
    expect(runAction({ game, session, live, selected: [] }, show)).toBe('How to win shows only in board-game rounds');
    expect(session.actionLog ?? []).toEqual([]);
    // In the board-game round (a token's Spend, a slice: no board of its own), and with it (a space's).
    goToRound(session, game, 1);
    const before = session.actionLog?.length ?? 0;
    expect(runAction({ game, session, live, selected: [], hide: true }, show, 'Chance: Show How to win')).toBe('Chance: Show How to win');
    expect(session.reveals).toEqual({ [`win:${round.id}/rule`]: true });
    expect(session.actionLog!.slice(before).map((a) => [a.text, a.quiet])).toEqual([['Chance: Show How to win', undefined]]);
    expect(runAction({ game, session, live, selected: [], board: round }, hide)).toBe('Hide How to win');
    expect(session.reveals).toBeUndefined();
    expect(JSON.stringify(session.actionLog)).not.toContain('Zebras');
    undoAction(session);
    expect(session.reveals).toEqual({ [`win:${round.id}/rule`]: true });
    // No text: nothing to show.
    round.winNotes = '  ';
    expect(actionProblem(game, show, { board: round })).toBe('This round has no How to win');
    expect(runAction({ game, session, live, selected: [] }, show)).toBe('This round has no How to win');
    expect(actionProblem(game, show)).toBeNull();
  });

  it('👁 Show / 🙈 Hide one slide item with a cover: by its card, anywhere in the game; a Hide covers it again', () => {
    const game = newGame();
    const debate = newSlidesRound('Debate');
    const plain = newTextEl('Plain');
    const a = { ...newImageEl('m1'), cover: { look: 'card' as const } };
    const b: SlideElement = { ...newImageEl('m2'), cover: { look: 'blur' } };
    const c = { ...newTextEl('Secret'), cover: { look: 'card' as const, label: 'Mystery' } };
    debate.questionSlide.elements.push(plain, a, b, c);
    game.rounds = [debate];
    expect(coveredItems(game).map((x) => x.where)).toEqual([
      'Debate › Slide 1 › Card 1',
      'Debate › Slide 1 › Card 2 (blurred)',
      'Debate › Slide 1 › Card Mystery',
    ]);
    // (An "❓ Ask a question" button's question and answer slides too: a token's Spend here.)
    const orbPic = { ...newImageEl('m3'), cover: { look: 'card' as const } };
    const orb = { ...newStatField('Orb'), id: 'orb' };
    const question = { background: {}, elements: [orbPic] };
    orb.onUse = [{ id: 'oq', do: 'question', question, answer: { background: {}, elements: [] } }];
    game.statFields = [orb];
    expect(coveredItems(game).map((x) => x.where)).toEqual([
      'Debate › Slide 1 › Card 1',
      'Debate › Slide 1 › Card 2 (blurred)',
      'Debate › Slide 1 › Card Mystery',
      'Token: Orb › question › Card 1',
    ]);
    expect(describeAction(game, { id: 'oq2', do: 'reveal', item: orbPic.id })).toBe('Show card 1');
    // (Its card alone, as one window's picker says it in play: never the token's name.)
    expect(itemCard(game, orbPic.id)).toBe('card 1');
    // (Saved and opened again, its cover stays.)
    const reopened = migrateGame(JSON.parse(JSON.stringify(game)));
    const q2 = reopened.statFields?.[0].onUse?.[0];
    expect(q2?.do === 'question' && q2.question.elements[0].cover).toEqual({ look: 'card' });
    // (An RPG object hidden under a card is the object's own 🙈, never a slide item a Show can aim at.)
    const world = newWorld('Caves');
    const obj: SlideElement = { ...newImageEl('m4'), name: 'Bat', secret: true, cover: { look: 'card' }, role: { class: 'npc', actions: [] } };
    world.maps[0].screens[0].slide.elements.push(obj);
    game.worlds = [world];
    expect(coveredItems(game).map((x) => x.where)).toEqual([
      'Debate › Slide 1 › Card 1',
      'Debate › Slide 1 › Card 2 (blurred)',
      'Debate › Slide 1 › Card Mystery',
      'Token: Orb › question › Card 1',
    ]);
    delete game.worlds;
    delete game.statFields;
    const show: Action = { id: '1', do: 'reveal', item: b.id };
    expect(describeAction(game, show)).toBe('Show card 2 (blurred)');
    expect(describeAction(game, { id: '2', do: 'hide', item: c.id })).toBe('Hide card Mystery');
    const session = newSession(game);
    const ctx = { game, session, live: newLive(), selected: [] };
    expect(runAction(ctx, show)).toBe('Show card 2 (blurred)');
    expect(session.reveals).toEqual({ [`item:${b.id}`]: true });
    // A Hide covers it again (an item never takes false: the record forgets it).
    runAction(ctx, { id: '3', do: 'hide', item: b.id });
    expect(session.reveals).toBeUndefined();
    expect(session.actionLog?.map((x) => x.text)).toEqual(['Show card 2 (blurred)', 'Hide card 2 (blurred)']);
    undoAction(session);
    expect(session.reveals).toEqual({ [`item:${b.id}`]: true });
    // Its cover taken off, or deleted: it says so.
    delete b.cover;
    expect(actionProblem(game, show)).toBe('That item no longer exists');
    expect(runAction(ctx, show)).toBe('That item no longer exists');
    expect(describeAction(game, show)).toBe('Show a slide item');
    // The editor aims a new Hide at the first item when there's no object or space, and keeps a pasted item that's here.
    expect(firstShowTarget('hide', { objects: [], spaces: [], items: [a.id] })).toBe(`i:${a.id}`);
    const pasted: ShowAction = { id: '4', do: 'hide', item: c.id };
    retargetShow(pasted, { objects: [], spaces: [], items: [a.id, c.id] });
    expect(showTarget(pasted)).toBe(`i:${c.id}`);
    retargetShow(pasted, { objects: [], spaces: [] });
    expect(showTarget(pasted)).toBe('');
  });

  it('the editor aims a Show / Hide at one thing: an object here, else a space here, else (a Show’s) the next hidden thing', () => {
    const here = { objects: ['chest'], spaces: ['s1', 's2'] };
    expect([firstShowTarget('reveal', here), firstShowTarget('reveal', { objects: [], spaces: ['s1'] })]).toEqual(['o:chest', 's:s1']);
    expect([firstShowTarget('reveal', { objects: [], spaces: [] }), firstShowTarget('hide', { objects: [], spaces: [] })]).toEqual(['next', null]);
    const a: ShowAction = { id: '1', do: 'reveal', object: 'chest', screen: { map: 'm', screen: 'x' } };
    setShowTarget(a, 's:s2');
    expect(a).toEqual({ id: '1', do: 'reveal', space: 's2' });
    expect(showTarget(a)).toBe('s:s2');
    setShowTarget(a, 'next');
    expect(a).toEqual({ id: '1', do: 'reveal', next: true });
    // Pasted: a target that's here stays; the next hidden thing is everywhere; any other aims again.
    retargetShow(a, { objects: [], spaces: [] });
    expect(showTarget(a)).toBe('next');
    const elsewhere: ShowAction = { id: '2', do: 'hide', space: 'far' };
    retargetShow(elsewhere, here);
    expect(showTarget(elsewhere)).toBe('o:chest');
    const kept: ShowAction = { id: '3', do: 'hide', space: 's2' };
    retargetShow(kept, here);
    expect(showTarget(kept)).toBe('s:s2');
  });

  it('a game file’s Show / Hide keeps its first target only (object, space, item, next)', () => {
    const game = newGame();
    game.statFields = [{ ...newStatField('Key'), id: 'key', onUse: [{ id: 'u1', do: 'reveal', object: 'o1', space: 's1', next: true } as Action] }];
    game.statFields.push({ ...newStatField('Map'), id: 'map', onUse: [{ id: 'u2', do: 'hide', space: 's1', next: 'yes' } as unknown as Action] });
    game.statFields.push({ ...newStatField('Bell'), id: 'bell', onUse: [{ id: 'u3', do: 'reveal', object: '', next: true } as Action] });
    game.statFields.push({ ...newStatField('Card'), id: 'card', onUse: [{ id: 'u4', do: 'hide', item: 'i1', next: true } as Action] });
    const back = migrateGame(JSON.parse(JSON.stringify(game)));
    expect(back.statFields?.map((f) => f.onUse?.[0])).toEqual([
      { id: 'u1', do: 'reveal', object: 'o1' },
      { id: 'u2', do: 'hide', space: 's1' },
      { id: 'u3', do: 'reveal', next: true },
      { id: 'u4', do: 'hide', item: 'i1' },
    ]);
  });

  it('a wheel slice or a die face keeps its board moves, never a 📍 Send to (only a space’s; a game file edited by hand)', () => {
    const list: Action[] = [
      { id: '1', do: 'score', amount: 100, who: 'ask' },
      { id: '2', do: 'goto', space: 'lair', who: 'ask' },
      { id: '3', do: 'steps', steps: 2 },
      { id: '4', do: 'skip' },
      { id: '5', do: 'again' },
      { id: '6', do: 'timer', seconds: 30 },
    ];
    expect(outcomeActions(list).map((a) => a.id)).toEqual(['1', '3', '4', '5', '6']);
    expect(outcomeActions(undefined)).toEqual([]);
  });
});

describe('a slice’s When it lands list: buttons and score cards', () => {
  const list: Action[] = [
    { id: 'c1', do: 'score', amount: 100, card: true },
    { id: 'p1', do: 'score', amount: 50, who: 'ask' },
    { id: 't1', do: 'timer', seconds: 10 },
    { id: 's1', do: 'score', amount: 0, card: true, effect: { kind: 'steal', amount: 300 } },
    { id: 'g1', do: 'goto', space: 'x' },
  ];

  it('splits into its buttons (a ⏱️ countdown among them) and its cards, in order; an effect is always a card', () => {
    expect(outcomeButtons(list).map((a) => a.id)).toEqual(['p1', 't1']);
    expect(outcomeCards(list).map((a) => a.id)).toEqual(['c1', 's1']);
    expect([onCard(list[0]), onCard(list[1]), onCard({ id: 'e', do: 'score', amount: 0, effect: { kind: 'swapScores' } })]).toEqual([true, false, true]);
    expect(outcomeButtons(undefined)).toEqual([]);
  });

  it('a Score action does its effect, else its points; its words are a card’s', () => {
    const plain = list[0] as Extract<Action, { do: 'score' }>;
    const steal = list[3] as Extract<Action, { do: 'score' }>;
    expect([scoreEffect(plain), scoreEffect(steal)]).toEqual([
      { kind: 'addPoints', amount: 100 },
      { kind: 'steal', amount: 300 },
    ]);
    const game = newGame();
    const say = (effect: Extract<Action, { do: 'score' }>['effect']) => describeAction(game, { id: 'x', do: 'score', amount: 0, effect });
    expect([
      say({ kind: 'addRollTimes', multiplier: 100 }),
      say({ kind: 'multiplyScore', factor: 2 }),
      say({ kind: 'multiplyScore', factor: 0.5 }),
      say({ kind: 'multiplyScore', factor: 3 }),
      say({ kind: 'setScore', amount: 0 }),
      say({ kind: 'setScore', amount: 500 }),
      say({ kind: 'steal', amount: 300 }),
      say({ kind: 'steal', amount: 'all' }),
      say({ kind: 'swapScores' }),
    ]).toEqual([
      '+ dice total × 100',
      'Double score',
      'Halve score',
      'Score × 3',
      'Bankrupt (score → 0)',
      'Set score to $500',
      'Steal $300',
      'Steal all points',
      'Swap scores',
    ]);
    expect([describeAction(game, plain), describeAction(game, { id: 'm', do: 'score', amount: -200 })]).toEqual(['+$100', '−$200']);
    expect(scoreWords({ kind: 'addPoints', amount: -5 }, '🪙')).toBe('−🪙5');
  });

  it('a countdown button says ⏱️ Start 30 s, wherever it is', () => {
    expect(describeAction(newGame(), { id: 't', do: 'timer', seconds: 30 })).toBe('⏱️ Start 30 s');
  });

  it('only + dice total × N is refused off a slice or a face, by the checklist and the runner (MERGES-3-SPEC §S.2)', () => {
    const ctx = setup();
    const dice: Action = { id: 'x', do: 'score', amount: 0, card: true, effect: { kind: 'addRollTimes', multiplier: 100 } };
    expect(actionProblem(ctx.game, dice)).toBe('Only a die face can do that');
    expect(actionProblem(ctx.game, dice, { outcome: true })).toBeNull();
    const offers: ScoreOffer[] = [];
    expect(runAction({ ...ctx, offerScore: (o) => offers.push(o) }, dice)).toBe('Only a die face can do that');
    expect([offers, ctx.session.scoreLog]).toEqual([[], []]);
    // Steal, swap, set and multiply are fine anywhere.
    for (const effect of [
      { kind: 'steal', amount: 300 },
      { kind: 'swapScores' },
      { kind: 'setScore', amount: 0 },
      { kind: 'multiplyScore', factor: 2 },
    ] as const)
      expect(actionProblem(ctx.game, { id: 'y', do: 'score', amount: 0, card: true, effect })).toBeNull();
  });
});

describe('💯 a Score button’s card off a wheel (MERGES-3-SPEC §S.5)', () => {
  function table() {
    const game = newGame();
    game.players = ['Ann', 'Bob', 'Cy'].map((name, i) => ({ id: 'abc'[i], name, color: '#e6194b' }));
    const session = newSession(game);
    const offers: ScoreOffer[] = [];
    const ctx: RunContext = { game, session, live: newLive(), selected: [], offerScore: (o) => offers.push(o) };
    return { game, session, ctx, offers };
  }
  const steal: Action = { id: 'st', do: 'score', amount: 0, card: true, effect: { kind: 'steal', amount: 200 } };

  it('puts its card up for whoever set it off and changes no score until Confirm; says to confirm it there', () => {
    const { session, ctx, offers } = table();
    expect(runAction({ ...ctx, chosen: ['b'] }, steal, 'Thief: Steal $200')).toBe('Thief: Steal $200: confirm it on its card');
    expect(offers).toEqual([{ button: 'st', action: { kind: 'steal', amount: 200 }, reason: 'Thief: Steal $200', targets: ['b'] }]);
    expect(session.scoreLog).toEqual([]);
    // A plain card (the tick on +/− points) does the same, its points as an add.
    const card: Action = { id: 'pc', do: 'score', amount: 100, card: true };
    runAction({ ...ctx, selected: ['a', 'c'] }, card);
    expect(offers[1]).toMatchObject({ button: 'pc', action: { kind: 'addPoints', amount: 100 }, reason: '+$100', targets: ['a', 'c'] });
    expect(session.scoreLog).toEqual([]);
  });

  it('needs nobody picked (the host picks on the card), and a plain Score is as it was', () => {
    const { ctx, offers } = table();
    expect(needsPlayers(steal)).toBe(false);
    expect(needsPlayers({ id: 'p', do: 'score', amount: 100, who: 'ask' })).toBe(true);
    runAction(ctx, steal);
    expect(offers[0].targets).toEqual([]);
    expect(runAction({ ...ctx, selected: ['a'] }, { id: 'p', do: 'score', amount: 100, card: undefined, who: 'selected' })).toBe('+$100: Ann');
  });

  it('keeps its quiet words for one window: the card’s heading, the Log and Undo say them', () => {
    const { ctx, offers } = table();
    const said = runAction({ ...ctx, hide: true, chosen: ['a'] }, steal, 'Vault: Steal $200', '? (secret): Steal $200');
    expect(said).toBe('? (secret): Steal $200: confirm it on its card');
    expect(offers[0]).toMatchObject({ reason: 'Vault: Steal $200', quiet: '? (secret): Steal $200' });
  });

  it('puts up a copy of the effect: the button edited in play never changes a card already up', () => {
    const { ctx, offers } = table();
    const button = structuredClone(steal) as Extract<Action, { do: 'score' }>;
    runAction(ctx, button);
    expect(offers[0].action).not.toBe(button.effect);
    (button.effect as { amount: number }).amount = 500;
    expect(offers[0].action).toEqual({ kind: 'steal', amount: 200 });
  });

  it('refuses where there is no place for its card', () => {
    const { ctx, session } = table();
    expect(runAction({ ...ctx, offerScore: undefined }, steal)).toBe('Open its card to confirm this one');
    expect(session.scoreLog).toEqual([]);
  });

  it('a card put up during a step belongs to it (holdScores); with no step taken it is put up as it is', () => {
    const { session, ctx, offers } = table();
    holdScores(session, ctx.offerScore, (offerScore) =>
      logged(session, 'Ann spends Lockpick', () => {
        runAction({ ...ctx, offerScore, chosen: ['a'] }, steal);
        session.used.x = true;
        // (Held until the step is taken.)
        expect(offers).toEqual([]);
      }),
    );
    expect(offers[0].step).toBe(session.actionLog?.at(-1)?.id);
    holdScores(session, ctx.offerScore, (offerScore) => logged(session, 'Nothing else', () => void runAction({ ...ctx, offerScore }, steal)));
    expect(offers[1].step).toBeUndefined();
  });
});

describe('🤫 a card button (partner-clues spec §12.2)', () => {
  function party() {
    const game = newGame();
    game.players = ['Ann', 'Bob', 'Cy'].map((name, i) => ({ id: 'abc'[i], name, color: '#e6194b' }));
    const session = newSession(game);
    const offers: CardOffer[] = [];
    const ctx: RunContext = { game, session, live: newLive(), selected: [], offerCard: (o) => offers.push(o) };
    const card: Extract<Action, { do: 'card' }> = { id: 'c1', do: 'card', slide: textSlide('You’re the spy'), to: 'trigger' };
    return { game, session, ctx, offers, card };
  }

  it('only offers its card when it runs: nothing is sent, the room gets nothing, until the host presses 📤 Send', () => {
    const { game, session, ctx, offers, card } = party();
    const said = runAction({ ...ctx, chosen: ['b'] }, card, `Goblin: ${describeAction(game, card)}`);
    expect(offers).toHaveLength(1);
    expect(offers[0]).toMatchObject({ from: 'Goblin: 🤫 Card for whoever set it off', to: ['b'], until: 'round' });
    // Nothing went out: no card in the session (what the buzzer room and the cards-out list are built from).
    expect(session.cards).toBeUndefined();
    expect(cardsOut(game, session)).toEqual([]);
    // What the host is told is short (the offer in the panel says who, and a long toast would sit over it), and never
    // what's on the card (the panel may be on stream).
    expect(said).toBe('Goblin: 🤫 Card for whoever set it off');
    expect(said).not.toContain('spy');
  });

  it('offers a copy: editing the button afterwards leaves the card offered as it was', () => {
    const { ctx, offers, card } = party();
    runAction({ ...ctx, chosen: ['a'] }, card);
    const t = card.slide.elements[0];
    if (t.kind === 'text') t.text = 'Changed';
    const o = offers[0].slide.elements[0];
    expect(o.kind === 'text' && o.text).toBe('You’re the spy');
    // Lasting until taken back, when the button says so.
    runAction({ ...ctx, chosen: ['a'] }, { ...card, until: 'host' });
    expect(offers[1].until).toBe('host');
  });

  it('starts with whoever set it off, the party, nobody (the host picks) or everyone else', () => {
    const { ctx } = party();
    const pick = (to: CardWho) => cardTargets({ ...ctx, chosen: ['b'] }, to);
    expect(pick('trigger')).toEqual(['b']);
    expect(pick('ask')).toEqual([]);
    expect(pick('others')).toEqual(['a', 'c']);
    // Outside an RPG or a board, "the party" is the selected players, else everyone.
    expect(pick('party')).toEqual(['a', 'b', 'c']);
    expect(cardTargets({ ...ctx, selected: ['c'] }, 'party')).toEqual(['c']);
    // Unset: whoever set it off (with nobody chosen, the selected players).
    expect(cardTargets({ ...ctx, selected: ['c'] }, undefined)).toEqual(['c']);
  });

  it('with nobody known to have set it off (a spin or roll nobody was tagged for), everyone else starts with nobody: the host picks', () => {
    const { game, session, ctx, offers, card } = party();
    expect(cardTargets({ ...ctx, selected: [] }, 'others')).toEqual([]);
    runAction(ctx, { ...card, to: 'others' });
    expect(offers[0].to).toEqual([]);
    expect(session.cards).toBeUndefined();
    expect(cardsOut(game, session)).toEqual([]);
  });

  it('says who it’s for in the editor’s words: on a board space, whoever landed there (or passes it) and whoever’s turn it is; an item’s, whoever uses it', () => {
    const { game, card } = party();
    expect(describeAction(game, card)).toBe('🤫 Card for whoever set it off');
    expect(describeAction(game, card, 'land')).toBe('🤫 Card for whoever landed there');
    expect(describeAction(game, card, 'pass')).toBe('🤫 Card for whoever passes it');
    expect(describeAction(game, card, 'use')).toBe('🤫 Card for whoever uses it');
    expect(describeAction(game, { ...card, to: 'party' })).toBe('🤫 Card for the party');
    expect(describeAction(game, { ...card, to: 'party' }, 'land')).toBe('🤫 Card for whoever’s turn it is');
  });

  it('on a board, the party is whoever landed (else whoever’s turn it is), and everyone else is the rest', () => {
    const game = newGame();
    game.players = ['Ann', 'Bob', 'Cy'].map((name, i) => ({ id: 'abc'[i], name, color: '#e6194b' }));
    const round = newBoardGameRound();
    game.rounds = [round];
    const session = newSession(game);
    const bs = ensureBoard(session, game, round);
    const ctx: RunContext = { game, session, live: newLive(), board: round, bs, selected: [] };
    expect(cardTargets({ ...ctx, chosen: ['c'] }, 'party')).toEqual(['c']);
    expect(cardTargets(ctx, 'party')).toEqual(['a']);
    expect(cardTargets({ ...ctx, chosen: ['c'] }, 'others')).toEqual(['a', 'b']);
  });

  it('does nothing where no offer can be made, and needs no players picked first', () => {
    const { session, ctx, card } = party();
    const { offerCard: _, ...bare } = ctx;
    expect(runAction(bare, card)).toBe('Cards can’t be sent from here');
    expect(session.cards).toBeUndefined();
  });

  it('is never in the undo step it runs in, and its label never says what’s on the card', () => {
    const { game, session, ctx, offers, card } = party();
    logged(session, 'Goblin', () => runAction({ ...ctx, chosen: ['a'] }, card));
    expect(offers).toHaveLength(1);
    expect(session.actionLog ?? []).toHaveLength(0);
    for (const to of ['trigger', 'party', 'ask', 'others'] as const) expect(describeAction(game, { ...card, to })).not.toContain('spy');
    expect(describeAction(game, { ...card, to: 'others' })).toBe('🤫 Card for everyone else');
  });

  it('is copied with its own card, and its pictures count as used (Remove unused keeps them)', () => {
    const { game, card } = party();
    const pic = newImageEl('m1');
    card.slide.elements.push(pic);
    game.statFields = [{ ...newStatField('Scroll'), id: 'scroll', min: 0, audience: 'sheet', onUse: [card] }];
    expect(mediaUsage(game).get('m1')).toBe(1);
    const [copy] = copyActions([card]);
    expect(copy.do === 'card' && copy.slide.elements.map((e) => e.id)).not.toContain(pic.id);
    expect(copy.do === 'card' && copy.slide.elements).toHaveLength(2);
  });
});

describe('🤫 a card button pointing at one of the 🤫 Cards (MERGES-2-SPEC §K)', () => {
  function pointed() {
    const game = newGame();
    game.players = ['Ann', 'Bob'].map((name, i) => ({ id: 'ab'[i], name, color: '#e6194b' }));
    const map = { ...newSavedCard('Treasure map'), ...textSlide('X marks the spot') };
    game.cards = [map];
    const session = newSession(game);
    const offers: CardOffer[] = [];
    const ctx: RunContext = { game, session, live: newLive(), selected: [], chosen: ['b'], offerCard: (o) => offers.push(o) };
    const card: Extract<Action, { do: 'card' }> = { id: 'c1', do: 'card', slide: cardPlaceholder(), saved: map.id, to: 'trigger' };
    return { game, session, ctx, offers, card, map };
  }

  it('offers the 🤫 Card’s slide with `saved`, never naming it in what the host is told', () => {
    const { game, ctx, offers, card, map } = pointed();
    const said = runAction(ctx, card, `Mystery: ${describeAction(game, card)}`);
    expect(offers).toHaveLength(1);
    expect(offers[0]).toMatchObject({ saved: map.id, to: ['b'], until: 'round' });
    const t = offers[0].slide.elements[0];
    expect(t.kind === 'text' && t.text).toBe('X marks the spot');
    // (A copy: what's offered isn't the card itself.)
    expect(offers[0].slide.elements).not.toBe(map.elements);
    expect(said).toBe('Mystery: 🤫 Card for whoever set it off');
    for (const to of ['trigger', 'party', 'ask', 'others'] as const) expect(describeAction(game, { ...card, to })).not.toMatch(/Treasure|marks/);
  });

  it('lasts as the button says when it says one, else as the card says when it runs', () => {
    const { ctx, offers, card, map } = pointed();
    const run = (until: 'host' | 'round' | undefined, own: 'host' | undefined) => {
      if (own) map.until = own;
      else delete map.until;
      runAction(ctx, { ...card, ...(until ? { until } : {}) });
      return offers.at(-1)!.until;
    };
    expect(run('host', undefined)).toBe('host');
    expect(run('round', 'host')).toBe('round');
    expect(run(undefined, 'host')).toBe('host');
    expect(run(undefined, undefined)).toBe('round');
  });

  it('with its 🤫 Card deleted, says “That card no longer exists” and offers nothing', () => {
    const { game, ctx, offers, card } = pointed();
    game.cards = [];
    expect(actionProblem(game, card)).toBe('That card no longer exists');
    expect(runAction(ctx, card)).toBe('That card no longer exists');
    expect(offers).toEqual([]);
    // (Its own card is always there.)
    expect(actionProblem(game, { id: 'o', do: 'card', slide: textSlide('Hi') })).toBeNull();
  });
});

describe('a stat button on a game or opponent counter', () => {
  function counters(): RunContext {
    const ctx = setup();
    ctx.game.players.push({ id: 'b', name: 'Bob', color: '#3cb44b' });
    ctx.session = newSession(ctx.game);
    ctx.selected = [];
    ctx.game.statFields = [
      { ...newStatField('Pot'), id: 'pot', owner: 'game', audience: 'sheet' },
      { ...newStatField('Doom'), id: 'doom', owner: 'opponent', opponent: 'The Boss', audience: 'hidden', start: 30, min: 0, neverDown: true },
      { ...newStatField('Grudge'), id: 'grudge', owner: 'game', audience: 'hidden', start: 12 },
    ];
    return ctx;
  }
  const pot = (amount: number): Action => ({ id: '1', do: 'stat', field: 'pot', op: 'add', amount });

  it('needs nobody picked: it writes the one value once, as one step that undoes', () => {
    const ctx = counters();
    expect(needsPlayers(pot(100), ctx.game)).toBe(false);
    expect(needsPlayers({ id: '1', do: 'stat', field: 'class', op: 'set', amount: 1 }, ctx.game)).toBe(true);
    expect(needsPlayers(pot(100))).toBe(true);
    expect(runAction(ctx, pot(100))).toBe('Pot +100');
    expect(ctx.session.stats).toEqual({ [GAME_OWNER]: { pot: 100 } });
    expect(ctx.session.actionLog?.map((s) => s.text)).toEqual(['Pot +100']);
    undoAction(ctx.session, ctx.game);
    expect(statNumber(ctx.game, ctx.session, 'a', ctx.game.statFields![0])).toBe(0);
  });

  it('never down from play: a rule’s −5 says so and takes no step; a token’s Spend (spending) lowers it', () => {
    const ctx = counters();
    const hit: Action = { id: '1', do: 'stat', field: 'doom', op: 'add', amount: -5 };
    expect(runAction(ctx, hit)).toMatch(/never goes down/);
    expect(ctx.session.actionLog ?? []).toEqual([]);
    expect(runAction(ctx, { ...hit, op: 'set', amount: 3 })).toMatch(/never goes down/);
    expect(ctx.session.actionLog ?? []).toEqual([]);
    runAction({ ...ctx, source: 'spend' }, hit);
    expect(statNumber(ctx.game, ctx.session, 'b', ctx.game.statFields![1])).toBe(25);
  });

  it('a player’s own never-down stat is held back by a rule too', () => {
    const ctx = setup();
    ctx.game.statFields = [{ ...newStatField('Tickets'), id: 't', start: 4, neverDown: true }];
    expect(runAction(ctx, { id: '1', do: 'stat', field: 't', op: 'add', amount: -1 })).toMatch(/never goes down/);
    expect(statNumber(ctx.game, ctx.session, 'a', ctx.game.statFields[0])).toBe(4);
    runAction({ ...ctx, source: 'spend' }, { id: '1', do: 'stat', field: 't', op: 'add', amount: -1 });
    expect(statNumber(ctx.game, ctx.session, 'a', ctx.game.statFields[0])).toBe(3);
    // (One at its min that may go down says what it always did.)
    ctx.game.statFields.push({ ...newStatField('HP'), id: 'hp', start: 0, min: 0 });
    expect(runAction(ctx, { id: '1', do: 'stat', field: 'hp', op: 'add', amount: -1 })).toBe('HP −1: Ann');
  });

  it('one window: a host-only counter’s step, message and button say neither its name nor a number', () => {
    const ctx = { ...counters(), hide: true };
    const grudge: Action = { id: '1', do: 'stat', field: 'grudge', op: 'add', amount: 7 };
    const said = runAction(ctx, grudge);
    const step = ctx.session.actionLog!.at(-1)!;
    for (const words of [said, stepText(step, true), describeAction(ctx.game, grudge, undefined, false, undefined, true)]) {
      expect(words).not.toMatch(/Grudge|\d/);
      expect(words).toContain('a token changed');
    }
    // (The host's own window says it.)
    expect(stepText(step, false)).toBe('Grudge +7');
    expect(describeAction(ctx.game, { ...grudge, op: 'set' })).toBe('Grudge = 7');
    expect(runAction(ctx, { id: '1', do: 'stat', field: 'doom', op: 'add', amount: -2 })).not.toMatch(/Doom|\d/);
  });
});

describe('🔊 a sound button', () => {
  const file = (ctx: RunContext) => {
    ctx.game.media.push({ id: 'boing', name: 'boing-xqz.wav', mime: 'audio/wav', size: 10, kind: 'audio' });
    return { id: '1', do: 'sound', media: 'boing' } as Action;
  };
  const right: Action = { id: '2', do: 'sound', media: '', cue: 'right' };

  it('plays a built-in cue: Right as 🔊 Sounds has it, at its volume, the built-in sound if its file is missing', () => {
    const ctx = setup();
    expect(runAction(ctx, right)).toBe('Play the Right sound');
    expect([ctx.live.sound?.media, ctx.live.sound?.volume]).toEqual(['builtin:right', undefined]);
    ctx.game.soundVolume = { right: 0.4 };
    ctx.game.media.push({ id: 'ding', name: 'ding.wav', mime: 'audio/wav', size: 10, kind: 'audio' });
    ctx.game.audio = { right: 'ding' };
    runAction(ctx, right);
    expect([ctx.live.sound?.media, ctx.live.sound?.volume, ctx.live.sound?.fallback]).toEqual(['ding', 0.4, 'builtin:right']);
    // (A button's sound: should it be long, its row in Playing now is "🔊 Sound".)
    expect(ctx.live.sound?.role).toBe('sound');
    runAction(ctx, file(ctx));
    expect([ctx.live.sound?.media, ctx.live.sound?.role]).toEqual(['boing', 'sound']);
  });

  it('a cue switched off in 🔊 Sounds plays nothing and says so', () => {
    const ctx = setup();
    ctx.game.soundsOff = { right: true };
    expect(runAction(ctx, right)).toBe('The Right sound is switched off in 🔊 Sounds');
    expect(ctx.live.sound ?? null).toBeNull();
    // (The think music has no built-in sound: with no file chosen for it, nothing to play.)
    expect(runAction(ctx, { id: '3', do: 'sound', media: '', cue: 'finalThink' })).toBe(
      'The Final round think music sound has no file: choose one in 🔊 Sounds',
    );
  });

  it('a file that is gone, or none chosen, is flagged (and plays nothing)', () => {
    const ctx = setup();
    const gone: Action = { id: '1', do: 'sound', media: 'gone' };
    expect(actionProblem(ctx.game, gone)).toBe('That sound no longer exists');
    expect(actionProblem(ctx.game, { id: '1', do: 'sound', media: '' })).toBe('No sound chosen');
    expect(actionProblem(ctx.game, right)).toBeNull();
    expect(actionProblem(ctx.game, file(ctx))).toBeNull();
    expect(runAction(ctx, gone)).toBe('That sound no longer exists');
    expect(ctx.live.sound ?? null).toBeNull();
  });

  it('one window never names the file: "Play a sound"; a cue is named either way', () => {
    const ctx = setup();
    const a = file(ctx);
    expect(describeAction(ctx.game, a)).toBe('Play boing-xqz.wav');
    expect(describeAction(ctx.game, a, undefined, false, undefined, true)).toBe('Play a sound');
    expect(runAction({ ...ctx, hide: true }, a)).toBe('Play a sound');
    expect(runAction({ ...ctx, hide: true }, a, 'Bell: Play boing-xqz.wav', 'Bell: Play a sound')).toBe('Bell: Play a sound');
    expect(describeAction(ctx.game, right, undefined, false, undefined, true)).toBe('Play the Right sound');
    expect(ctx.live.sound?.media).toBe('boing');
  });

  it('a cue uses no file of the game: only a file button counts where files are used', () => {
    const ctx = setup();
    const a = file(ctx);
    ctx.game.statFields!.push({ ...newStatField('Bell'), id: 'bell', min: 0, audience: 'sheet', onUse: [a, { ...right, media: 'boing' }] });
    expect(mediaUsage(ctx.game).get('boing')).toBe(1);
    // (A token's picture and its worn picture count too.)
    ctx.game.media.push({ id: 'pic', name: 'bell.png', mime: 'image/png', size: 1, kind: 'image' });
    ctx.game.statFields!.at(-1)!.icon = 'pic';
    expect(mediaUsage(ctx.game).get('pic')).toBe(1);
  });
});

describe('a 🚪 Go to a screen in one window’s words (MERGES-3-SPEC §D.4)', () => {
  function rpg() {
    const game = newGame();
    game.players = [{ id: 'a', name: 'Ann', color: '#e6194b' }];
    const round = newRpgRound(game);
    game.rounds = [round];
    const world = game.worlds![0];
    const map = world.maps[0];
    const cave = addScreenBeside(map, map.screens[0], 'e', 'Cave')!;
    const session = newSession(game);
    const st = ensureWorld(session, game, round)!;
    const ctx: RunContext = { game, session, live: newLive(), world, st, selected: [] };
    return { game, session, world, map, cave, st, ctx, go: { id: 'g', do: 'move', to: { map: map.id, screen: cave.id }, who: 'party' } as Action };
  }

  it('names the screen once the party has stood on it, “? (not visited)” before; describeAction can’t tell, so says “a screen”', () => {
    const { game, session, world, cave, go } = rpg();
    expect(describeAction(game, go)).toBe('Go to Cave');
    expect(describeAction(game, go, undefined, false, undefined, true)).toBe('Go to a screen');
    expect(screenTargetWords(game, session, go)).toBe('Go to ? (not visited)');
    session.worlds![world.id].knowledge[cave.id] = 'visited';
    expect(screenTargetWords(game, session, go)).toBe('Go to Cave');
  });

  it('a world the show hasn’t entered has no screen stood on (a token’s Spend or a slice can aim at any world)', () => {
    const { game, session, go } = rpg();
    const other = newWorld('Moon');
    game.worlds!.push(other);
    const crater = other.maps[0].screens[0];
    expect(session.worlds?.[other.id]).toBeUndefined();
    expect(screenTargetWords(game, session, { ...go, to: { map: other.maps[0].id, screen: crater.id } } as Action)).toBe('Go to ? (not visited)');
    expect(screenTargetWords(game, session, { ...go, to: { map: 'gone', screen: 'gone' } } as Action)).toBe('Go to a screen');
  });

  it('run with no words of the caller’s, one window says and logs the masked words; the step keeps both', () => {
    const { session, ctx, go } = rpg();
    expect(runAction({ ...ctx, hide: true }, go)).toBe('Go to ? (not visited)');
    const step = session.actionLog!.at(-1)!;
    expect([stepText(step, false), stepText(step, true)]).toEqual(['Go to Cave (party)', 'Go to ? (not visited) (party)']);
    // Now they've stood there: named.
    expect(runAction({ ...ctx, hide: true }, go)).toBe('Go to Cave');
  });

  it('a slice’s, a die face’s or a kept row’s: its label, its toast and its step in one window’s words (panelWords)', () => {
    const { game, session, go } = rpg();
    goToRound(session, game, 0);
    expect([panelWords(game, session, go, true), panelWords(game, session, go, false)]).toEqual(['Go to ? (not visited)', 'Go to Cave']);
    const w: OutcomeWhere = { game, session, live: newLive(), selected: [], chosen: [], teams: false, dual: false, at: 'tool' };
    expect(runOutcome(w, go, 'Chance → Home')).toBe('Chance → Home: Go to ? (not visited)');
    const step = session.actionLog!.at(-1)!;
    expect([stepText(step, false), stepText(step, true)]).toEqual(['Chance → Home: Go to Cave (party)', 'Chance → Home: Go to ? (not visited) (party)']);
    // With an audience window, the name (and by now the party has stood there, so one window names it too).
    expect(runOutcome({ ...w, dual: true }, go, 'Chance → Home')).toBe('Chance → Home: Go to Cave');
    expect(panelWords(game, session, go, true)).toBe('Go to Cave');
  });
});

describe('👁 Show / 🙈 Hide aimed at a map screen (merges spec round 2, §M.3.6)', () => {
  /** An RPG round: Start, and Cave east of it (not visited), on an "Only discovered" map; and a second world. */
  function rpg() {
    const game = newGame();
    game.players = [{ id: 'a', name: 'Ann', color: '#e6194b' }];
    const round = newRpgRound(game);
    game.rounds = [round];
    const world = game.worlds![0];
    const map = world.maps[0];
    const cave = addScreenBeside(map, map.screens[0], 'e', 'Cave')!;
    const session = newSession(game);
    const st = ensureWorld(session, game, round)!;
    const ctx: RunContext = { game, session, live: newLive(), world, st, selected: [] };
    const on = () => mapState(objectSeen(session, world.id), session.worlds![world.id], map, cave);
    return { game, session, world, map, cave, st, ctx, on };
  }

  it('says where it aims; one window’s words never name it (describeAction can’t tell whether it was visited)', () => {
    const { game, session, map, cave } = rpg();
    const show: Action = { id: '1', do: 'reveal', screen: { map: map.id, screen: cave.id } };
    const hide: Action = { id: '2', do: 'hide', screen: { map: map.id, screen: cave.id } };
    expect([describeAction(game, show), describeAction(game, hide)]).toEqual(['Show Cave on the map', 'Hide Cave from the map']);
    expect(describeAction(game, show, undefined, false, undefined, true)).toBe('Show a screen on the map');
    // With the show at hand: "? (not visited)" until the party has stood on it, then its name.
    expect(screenTargetWords(game, session, show)).toBe('Show ? (not visited) on the map');
    session.worlds![game.worlds![0].id].knowledge[cave.id] = 'visited';
    expect(screenTargetWords(game, session, hide)).toBe('Hide Cave from the map');
    // A screen beside an object is where the object is (an older editor's): the object is the target.
    expect(screenTargetWords(game, session, { ...show, object: 'chest' } as Action)).toBeUndefined();
  });

  it('a Show / Hide aimed at an object on a screen nobody has stood on: one window names neither', () => {
    const { game, session, cave } = rpg();
    const chest = { ...newShapeEl('rect'), name: 'Lair chest' };
    cave.slide.elements.push(chest);
    const hide: Action = { id: '1', do: 'hide', object: chest.id };
    const show: Action = { id: '2', do: 'reveal', object: chest.id };
    expect(describeAction(game, hide)).toBe('Hide Lair chest (Cave)');
    expect([screenTargetWords(game, session, hide), screenTargetWords(game, session, show)]).toEqual([
      'Hide an object (? (not visited))',
      'Show an object (? (not visited))',
    ]);
    expect(panelWords(game, session, hide, true)).toBe('Hide an object (? (not visited))');
    expect(panelWords(game, session, hide, false)).toBe('Hide Lair chest (Cave)');
    // Once the party has stood there: describeAction's words.
    session.worlds![game.worlds![0].id].knowledge[cave.id] = 'visited';
    expect(screenTargetWords(game, session, hide)).toBeUndefined();
    expect(panelWords(game, session, hide, true)).toBe('Hide Lair chest (Cave)');
  });

  it('runs as one step: on the viewers’ map, then off; one window’s step and words say “? (not visited)”', () => {
    const { session, map, cave, ctx, on } = rpg();
    const show: Action = { id: '1', do: 'reveal', screen: { map: map.id, screen: cave.id } };
    expect(runAction({ ...ctx, hide: true }, show)).toBe('Show ? (not visited) on the map');
    expect(on()).toBe('discovered');
    const step = session.actionLog!.at(-1)!;
    expect([stepText(step, false), stepText(step, true)]).toEqual(['Show Cave on the map', 'Show ? (not visited) on the map']);
    expect(runAction(ctx, { id: '2', do: 'hide', screen: { map: map.id, screen: cave.id } })).toBe('Hide Cave from the map');
    expect(on()).toBeNull();
    undoAction(session);
    expect(on()).toBe('discovered');
  });

  it('one window, a caller’s label and no quiet words: kept once the screen is visited, never before', () => {
    const { session, map, cave, ctx } = rpg();
    const hide: Action = { id: '1', do: 'hide', screen: { map: map.id, screen: cave.id } };
    const show: Action = { id: '2', do: 'reveal', screen: { map: map.id, screen: cave.id } };
    // Not visited: the label (which names it) gives way to words that don't.
    expect(runAction({ ...ctx, hide: true }, show, 'Old map: Show Cave on the map')).toBe('Show a screen on the map');
    expect(stepText(session.actionLog!.at(-1)!, true)).toBe('Show a screen on the map');
    // Visited: viewers have been there, so the caller's words stand, in the step too.
    session.worlds![ctx.world!.id].knowledge[cave.id] = 'visited';
    const before = session.actionLog!.length;
    expect(runAction({ ...ctx, hide: true }, hide, 'Old map: Hide Cave from the map')).toBe('Old map: Hide Cave from the map');
    const step = session.actionLog!.at(-1)!;
    expect(session.actionLog!.length).toBe(before + 1);
    expect([stepText(step, false), stepText(step, true)]).toEqual(['Old map: Hide Cave from the map', 'Old map: Hide Cave from the map']);
    expect(runAction({ ...ctx, hide: true }, show, 'Old map: Show Cave on the map')).toBe('Old map: Show Cave on the map');
    expect(stepText(session.actionLog!.at(-1)!, true)).toBe('Old map: Show Cave on the map');
  });

  it('a map hidden from viewers says so; a deleted screen too, in the checklist as well', () => {
    const { game, map, cave, ctx } = rpg();
    const show: Action = { id: '1', do: 'reveal', screen: { map: map.id, screen: cave.id } };
    map.visibility = 'hidden';
    expect(runAction(ctx, show)).toBe('That map is hidden from viewers');
    map.screens = map.screens.filter((x) => x !== cave);
    expect(actionProblem(game, show)).toBe('That screen no longer exists');
    expect(runAction(ctx, show)).toBe('That screen no longer exists');
  });

  it('the editor’s select: c:<map>/<screen> round trips, a screen is never the first target picked', () => {
    const a: ShowAction = { id: '1', do: 'reveal', object: 'chest' };
    setShowTarget(a, 'c:m1/cave');
    expect(a).toEqual({ id: '1', do: 'reveal', screen: { map: 'm1', screen: 'cave' } });
    expect(showTarget(a)).toBe('c:m1/cave');
    setShowTarget(a, 'o:chest');
    expect(a).toEqual({ id: '1', do: 'reveal', object: 'chest' });
    const here = { objects: ['chest'], spaces: [], screens: ['m1/cave'] };
    expect([firstShowTarget('reveal', here), firstShowTarget('hide', { objects: [], spaces: [], screens: ['m1/cave'] })]).toEqual(['o:chest', null]);
    const pasted: ShowAction = { id: '2', do: 'hide', screen: { map: 'm1', screen: 'cave' } };
    retargetShow(pasted, here);
    expect(showTarget(pasted)).toBe('c:m1/cave');
    retargetShow(pasted, { objects: ['chest'], spaces: [] });
    expect(showTarget(pasted)).toBe('o:chest');
  });
});

describe('a 💬 Talk button (a pop-up marked as Talk)', () => {
  const talk: Action = { id: 't', do: 'popup', slide: textSlide('Hello'), talk: true };
  it('says “💬 Talk”; a plain pop-up “Show slide”', () => {
    const { game } = setup();
    expect(describeAction(game, talk)).toBe('💬 Talk');
    expect(describeAction(game, { id: 'p', do: 'popup', slide: textSlide('Hi') })).toBe('Show slide');
  });
  it('titles its pop-up with the object whose button it is, and says where it came from; without one, no title', () => {
    const ctx = setup();
    runAction({ ...ctx, owner: { world: 'w', el: 'npc', name: 'Old Man' } }, talk);
    expect(ctx.live.overlay).toMatchObject({ kind: 'popup', title: 'Old Man', from: { world: 'w', el: 'npc' } });
    runAction(ctx, talk);
    expect(ctx.live.overlay).not.toHaveProperty('title');
    expect(ctx.live.overlay).not.toHaveProperty('from');
    // (A plain Show a slide on an object isn't titled.)
    runAction({ ...ctx, owner: { world: 'w', el: 'npc', name: 'Old Man' } }, { id: 'p', do: 'popup', slide: textSlide('Hi') });
    expect(ctx.live.overlay).not.toHaveProperty('title');
  });
});

describe('a slice’s or a face’s board moves, run from the tool’s box (MERGES-3-SPEC §B)', () => {
  /** Ann, Bob and Cat: a slides round, then a board game (on now), Ann's turn. */
  function playing() {
    const game = newGame();
    game.players = ['Ann', 'Bob', 'Cat'].map((name, i) => ({ id: 'abc'[i], name, color: '#e6194b' }));
    game.statFields = [{ ...newStatField('Coins'), id: 'coins' }];
    const round = newBoardGameRound('Board');
    game.rounds = [newSlidesRound(), round];
    const session = newSession(game);
    goToRound(session, game, 1);
    const bs = () => session.boardgames![round.id];
    /** The tool's box (no audience window: one window). */
    const box = (over: Partial<OutcomeWhere> = {}): OutcomeWhere => ({
      game,
      session,
      live: newLive(),
      selected: [],
      chosen: [],
      teams: false,
      dual: false,
      at: 'tool',
      ...over,
    });
    return { game, session, round, bs, box };
  }
  const back3: Action = { id: 'b3', do: 'steps', steps: -3, who: 'party' };

  it('a Move runs with the board, for whoever the spin was for, else whose turn it is; one step for Ctrl+Z', () => {
    const { game, session, round, bs, box } = playing();
    sendNow(game, session, ['b', 'a'], { space: round.spaces[5].id });
    expect(runOutcome(box({ chosen: ['b'] }), back3, 'Chance → Back 3')).toBe('Chance → Back 3: Back 3 spaces: Bob · Landed on Space 3');
    expect([bs().positions.a.space, bs().positions.b.space]).toEqual([round.spaces[5].id, round.spaces[2].id]);
    expect(stepText(session.actionLog!.at(-1)!, true)).toBe('Chance → Back 3: Back 3 spaces (Bob)');
    // Nobody tagged: whose turn it is.
    expect(runOutcome(box(), back3, 'Chance → Back 3')).toBe('Chance → Back 3: Back 3 spaces: Ann · Landed on Space 3');
    undoAction(session, game);
    expect(bs().positions.a.space).toBe(round.spaces[5].id);
    // ⏭ Skip next turn and 🔁 Roll again too.
    runOutcome(box({ chosen: ['c'] }), { id: 'sk', do: 'skip', turns: 2, who: 'party' }, 'Chance → Nap');
    runOutcome(box(), { id: 'ag', do: 'again', who: 'party' }, 'Chance → Again');
    expect([bs().skips?.c, bs().again]).toEqual([2, 'a']);
  });

  it('one window: a Move that lands on a secret space not revealed yet says “? (secret)”, and its step never names it', () => {
    const { game, session, round, box } = playing();
    Object.assign(round.spaces[2], { name: 'Trap Door', secret: true });
    sendNow(game, session, ['b'], { space: round.spaces[5].id });
    expect(runOutcome(box({ chosen: ['b'] }), back3, 'Chance → Back 3')).toBe('Chance → Back 3: Back 3 spaces: Bob · Landed on ? (secret)');
    const step = session.actionLog!.at(-1)!;
    // (A space's own Move says no landing in its step either: bgops.test's “one window: a space’s button…”.)
    // Both ways, the move and who, no landing: nothing that could name the secret space.
    expect([stepText(step, true), stepText(step, false)]).toEqual(Array(2).fill('Chance → Back 3: Back 3 spaces (Bob)'));
    // With an audience window, the name.
    sendNow(game, session, ['b'], { space: round.spaces[5].id });
    expect(runOutcome(box({ chosen: ['b'], dual: true }), back3, 'Chance → Back 3')).toBe('Chance → Back 3: Back 3 spaces: Bob · Landed on Trap Door');
  });

  it('for a player in a zone it says so, as ▶ Move does, and nothing moves', () => {
    const { game, session, round, bs, box } = playing();
    round.zones.push({ id: 'jail', name: 'Jail', slide: textSlide('') });
    sendNow(game, session, ['b'], { zone: 'jail' });
    // (Refused before the wheel would go: the box's moveAway toasts it and keeps the wheel up.)
    expect(outcomeRefused(box({ chosen: ['b'] }), back3)).toBe('Bob is in Jail: 📍 Send them to a space first');
    expect(runOutcome(box({ chosen: ['b'] }), back3, 'Chance → Back 3')).toBe('Bob is in Jail: 📍 Send them to a space first');
    expect(bs().positions.b).toEqual({ zone: 'jail' });
  });

  it('outside a board-game round it says so and nothing moves', () => {
    const { game, session, bs, box } = playing();
    const before = JSON.stringify(bs().positions);
    goToRound(session, game, 0);
    expect(runOutcome(box({ chosen: ['b'] }), back3, 'Chance → Back 3')).toBe('This works only in board-game rounds');
    expect(JSON.stringify(bs().positions)).toBe(before);
  });

  it('any other button of the slice runs as before: a token with Who “the party” is for the picked players, else everyone', () => {
    const { game, session, box } = playing();
    const coins: Action = { id: 'c', do: 'stat', field: 'coins', op: 'add', amount: 1, who: 'party' };
    const has = () => ['a', 'b', 'c'].map((id) => statNumber(game, session, id, game.statFields![0]));
    // (Not whose turn it is, Ann; nor whoever the spin was for, Bob: the board isn't passed for it.)
    runOutcome(box({ selected: ['c'], chosen: ['b'] }), coins, 'Chance → Coin');
    expect(has()).toEqual([0, 0, 1]);
    // Nobody tagged, Cat picked: Cat.
    runOutcome(box({ selected: ['c'] }), coins, 'Chance → Coin');
    expect(has()).toEqual([0, 0, 2]);
    runOutcome(box({ chosen: ['b'] }), coins, 'Chance → Coin');
    expect(has()).toEqual([1, 1, 3]);
    // (Nobody tagged nor picked: the box asks first, as ever.)
    expect(runOutcome(box(), coins, 'Chance → Coin')).toBe('Tag who it was for first');
    // In the row kept under the landing box the tag chips went with the wheel: it says to pick with 1–9.
    expect(runOutcome(box({ at: 'land' }), coins, 'Chance → Coin')).toBe('Pick who it’s for first (1–9)');
  });

  it('a board move for Everyone or Whoever’s up needs no tag', () => {
    const { game, session, round, bs, box } = playing();
    sendNow(game, session, ['a', 'b', 'c'], { space: round.spaces[5].id });
    expect(runOutcome(box(), { id: 'm', do: 'steps', steps: -1, who: 'all' }, 'Chance → Back 1')).toBe(
      'Chance → Back 1: Back 1 space: Ann, Bob & Cat · Landed on Space 5 · Landed on Space 5 · Landed on Space 5',
    );
    expect(['a', 'b', 'c'].map((id) => bs().positions[id].space)).toEqual(Array(3).fill(round.spaces[4].id));
    runOutcome(box(), { id: 'sk', do: 'skip', turns: 1, who: 'picker' }, 'Chance → Nap');
    expect(bs().skips).toEqual({ a: 1 });
  });

  it('at a dead end (no way on) it says so and changes nothing, and is refused before the wheel would go', () => {
    const { game, session, round, bs, box } = playing();
    const end = round.spaces.at(-1)!;
    end.next = [];
    sendNow(game, session, ['b'], { space: end.id });
    const before = JSON.stringify(bs());
    const steps = session.actionLog?.length ?? 0;
    // (outcomeRefused is what the box's moveAway asks first: refused, it toasts this and puts nothing away.)
    expect(outcomeRefused(box({ chosen: ['b'] }), { id: 'f', do: 'steps', steps: 1, who: 'party' })).toBe('Nowhere to go from here');
    expect(outcomeRefused(box({ chosen: ['b'] }), back3)).toBeNull();
    expect(runOutcome(box({ chosen: ['b'] }), { id: 'f', do: 'steps', steps: 1, who: 'party' }, 'Chance → On 1')).toBe('Nowhere to go from here');
    expect([JSON.stringify(bs()), session.actionLog?.length ?? 0]).toEqual([before, steps]);
    // (Back from there is a way: it goes.)
    expect(runOutcome(box({ chosen: ['b'] }), back3, 'Chance → Back 3')).toContain('Landed on Space 9');
  });

  it('only a ↔ Move in a board-game round puts the tool away; ⏭ Skip and 🔁 Roll again leave it up', () => {
    const { game, session } = playing();
    const skip: Action = { id: 'sk', do: 'skip', who: 'party' };
    const again: Action = { id: 'ag', do: 'again', who: 'party' };
    expect([back3, skip, again].map((a) => movesAway({ game, session }, a))).toEqual([true, false, false]);
    goToRound(session, game, 0);
    expect(movesAway({ game, session }, back3)).toBe(false);
  });
});

describe('whoFor: who a “Host picks who” button goes to (HOST-UX-SPEC 4.3)', () => {
  function game3() {
    const game = newGame();
    game.players = ['Ann', 'Bob', 'Cy'].map((name, i) => ({ id: 'abc'[i], name, color: '#e6194b' }));
    return game;
  }

  it('in a Jeopardy round: picked on the card, else selected, else it asks (no turns there, the picker doesn’t count)', () => {
    const game = game3();
    const session = newSession(game);
    session.phase = 'board';
    session.currentPickerId = 'a';
    expect(whoFor(game, session, ['b'], { picked: ['c'] })).toEqual({ by: 'picked', ids: ['c'] });
    expect(whoFor(game, session, ['b'], { picked: [] })).toEqual({ by: 'selected', ids: ['b'] });
    expect(whoFor(game, session, [])).toEqual({ by: 'ask', ids: [] });
    // (A player who left counts for nobody.)
    expect(whoFor(game, session, ['gone'], { picked: ['gone'] })).toEqual({ by: 'ask', ids: [] });
    expect(whoArrow(session, whoFor(game, session, []))).toBe(' → ?');
    expect(whoArrow(session, whoFor(game, session, ['a', 'b']))).toBe(' → Ann, Bob');
  });

  it('whoArrow names two at most, then a count; it asks with “?”', () => {
    const game = newGame();
    game.players = ['Ann', 'Bob', 'Cy', 'Dee', 'Eve', 'Fay', 'Gus', 'Hal'].map((name, i) => ({ id: `p${i}`, name, color: '#e6194b' }));
    const session = newSession(game);
    const ids = (n: number) => game.players.slice(0, n).map((p) => p.id);
    expect(whoArrow(session, { by: 'picked', ids: ids(1) })).toBe(' → Ann');
    expect(whoArrow(session, { by: 'selected', ids: ids(2) })).toBe(' → Ann, Bob');
    expect(whoArrow(session, { by: 'picked', ids: ids(3) })).toBe(' → Ann, Bob +1');
    expect(whoArrow(session, { by: 'picked', ids: ids(8) })).toBe(' → Ann, Bob +6');
    expect(whoArrow(session, { by: 'picked', ids: ids(8) }, 3)).toBe(' → Ann, Bob, Cy +5');
    expect(whoArrow(session, { by: 'picked', ids: ids(3) }, 3)).toBe(' → Ann, Bob, Cy');
    expect(whoArrow(session, { by: 'ask', ids: [] })).toBe(' → ?');
  });

  it('in a board game: else whose turn it is', () => {
    const game = game3();
    const round = newBoardGameRound();
    game.rounds = [round];
    const session = newSession(game);
    const bs = ensureBoard(session, game, round);
    session.phase = 'boardgame';
    session.currentRound = 0;
    bs.turn = bs.order.indexOf('b');
    expect(whoFor(game, session, [])).toEqual({ by: 'turn', ids: ['b'] });
    expect(whoFor(game, session, ['c'])).toEqual({ by: 'selected', ids: ['c'] });
    expect(whoArrow(session, whoFor(game, session, []))).toBe(' → Bob');
  });

  it('in an adventure: whose turn it is only with Players take turns, and only when they’re on the screen', () => {
    const game = game3();
    const round = newRpgRound(game);
    game.rounds = [round];
    const session = newSession(game);
    session.phase = 'rpg';
    session.currentRound = 0;
    session.currentPickerId = 'a';
    expect(whoFor(game, session, [], { here: ['a', 'b'] })).toEqual({ by: 'ask', ids: [] });
    round.turns = true;
    expect(whoFor(game, session, [], { here: ['a', 'b'] })).toEqual({ by: 'turn', ids: ['a'] });
    expect(whoFor(game, session, [], { here: ['b', 'c'] })).toEqual({ by: 'ask', ids: [] });
    expect(whoFor(game, session, ['c'], { here: ['b'] })).toEqual({ by: 'selected', ids: ['c'] });
  });

  it('goes by the buttons left to the host: never Everyone, the party, the selected or the picker', () => {
    expect(picksWho({ id: '1', do: 'score', amount: 50 })).toBe(true);
    expect(picksWho({ id: '1', do: 'score', amount: 50, who: 'ask' })).toBe(true);
    for (const who of ['all', 'party', 'selected', 'picker'] as const) expect(picksWho({ id: '1', do: 'score', amount: 50, who })).toBe(false);
    // (A move that's the party's by default isn't one.)
    expect(picksWho({ id: '1', do: 'steps', steps: 2 })).toBe(false);
    // Nor an adventure's move to a screen with no Who, as older saves have it: runAction moves the party standing there.
    const to = { map: 'm', screen: 's' };
    expect([needsPlayers({ id: 'm', do: 'move', to }), picksWho({ id: 'm', do: 'move', to })]).toEqual([false, false]);
    expect(picksWho({ id: 'm', do: 'move', to, who: 'ask' })).toBe(true);
  });
});

describe('Needs a token (HOST-UX-SPEC 4.5)', () => {
  /** Ann, Bob and Cy, an 🗝 Old key everyone sees and a 🔒 Seal only the host does; Bob holds a key, Cy a key and a Seal. */
  function setup() {
    const game = newGame();
    game.players = ['Ann', 'Bob', 'Cy'].map((name, i) => ({ id: 'abc'[i], name, color: '#e6194b' }));
    game.statFields = [
      { id: 'key', name: 'Old key', type: 'number', start: 0, min: 0, audience: 'sheet', symbol: '🗝' },
      { id: 'seal', name: 'Seal', type: 'number', start: 0, min: 0, audience: 'hidden' },
    ];
    const session = newSession(game);
    setStat(session, 'b', game.statFields[0], 1);
    setStat(session, 'c', game.statFields[0], 1);
    setStat(session, 'c', game.statFields[1], 1);
    const ctx = (more: Partial<RunContext> = {}): RunContext => ({ game, session, live: newLive(), selected: [], ...more });
    const key = (n: string) => statNumber(game, session, n, game.statFields![0]);
    return { game, session, ctx, key };
  }
  const plus50 = (needs: Action['needs'], who?: 'ask' | 'all'): Action => ({ id: 'p', do: 'score', amount: 50, ...(who ? { who } : {}), needs });
  const scoreOf = (session: ReturnType<typeof newSession>, id: string) => score(session, id);

  it('names what it needs on the button, masked in one window for a 🔒 token', () => {
    const { game, session } = setup();
    expect(needsTail(game, session, plus50({ token: 'key' }), false)).toBe(': needs 🗝 Old key');
    expect(needsTail(game, session, plus50({ token: 'key', qty: 2 }), true)).toBe(': needs 2 🗝 Old key');
    expect(needsTail(game, session, plus50({ token: 'seal' }), false)).toBe(': needs Seal');
    expect(needsTail(game, session, plus50({ token: 'seal', qty: 2 }), true)).toBe(': needs a token');
    expect(needsTail(game, session, plus50(undefined), false)).toBe('');
  });

  it('the one holder: picked or selected first, else the one among those it could be for', () => {
    const { game, session } = setup();
    const a = plus50({ token: 'key' });
    expect(needsGate(game, session, a, ['b'], ['a', 'b', 'c'], false)).toEqual({ ok: true, holder: 'b' });
    // (Ann selected holds none: the one holder among the rest.)
    expect(needsGate(game, session, a, ['a'], ['a', 'b'], false)).toEqual({ ok: true, holder: 'b' });
  });

  it('two holders: it asks which, naming them; nobody: it says so', () => {
    const { game, session } = setup();
    const a = plus50({ token: 'key' });
    expect(needsGate(game, session, a, [], ['a', 'b', 'c'], false)).toEqual({ ok: false, text: 'Who uses their 🗝 Old key?', ask: ['b', 'c'] });
    expect(needsGate(game, session, a, ['a'], ['a'], false)).toEqual({ ok: false, text: 'Nobody here holds 🗝 Old key' });
    expect(needsGate(game, session, plus50({ token: 'key', qty: 2 }), ['b', 'c'], [], false)).toEqual({ ok: false, text: 'Nobody here holds 2 🗝 Old key' });
    expect(needsGate(game, session, plus50({ token: 'gone' }), ['b'], [], false)).toEqual({ ok: false, text: 'The token it needs no longer exists' });
  });

  it('masked (one window, a 🔒 token): never says who holds one, only “Nobody here holds it” or whom it’s for', () => {
    const { game, session } = setup();
    const a = plus50({ token: 'seal' });
    // (Nobody picked: whom it's for is asked, as for any button; it never looks for the holder among the rest.)
    expect(needsGate(game, session, a, [], ['a', 'b', 'c'], true)).toEqual({ ok: false, text: 'Pick who it’s for first', ask: [] });
    expect(needsGate(game, session, a, ['a', 'c'], [], true)).toEqual({ ok: false, text: 'Who is it for?', ask: ['a', 'c'] });
    expect(needsGate(game, session, a, ['b'], ['c'], true)).toEqual({ ok: false, text: 'Nobody here holds it' });
    expect(needsGate(game, session, a, ['c'], [], true)).toEqual({ ok: true, holder: 'c' });
    // (The host's own window names it.)
    expect(needsGate(game, session, a, ['b'], ['c'], false)).toEqual({ ok: true, holder: 'c' });
  });

  it('runs for its holder, and with Uses it up the same step takes the token (one Undo)', () => {
    const { game, session, ctx, key } = setup();
    const a = plus50({ token: 'key', uses: true });
    expect(runAction(ctx({ selected: ['b'] }), a, '+$50')).toBe('Bob uses 🗝 Old key: +$50');
    expect([scoreOf(session, 'b'), key('b'), session.actionLog?.at(-1)?.text]).toEqual([50, 0, 'Bob uses 🗝 Old key: +$50']);
    undoAction(session, game);
    expect([scoreOf(session, 'b'), key('b')]).toEqual([0, 1]);
    // Not used up: it shows it, and keeps it.
    expect(runAction(ctx({ selected: ['c'] }), plus50({ token: 'key' }), '+$50')).toBe('Cy has 🗝 Old key: +$50');
    expect([scoreOf(session, 'c'), key('c')]).toEqual([50, 1]);
  });

  it('nobody holding it, a press does nothing; overruled (anyway), it runs without it', () => {
    const { session, ctx } = setup();
    const a = plus50({ token: 'key', uses: true });
    expect(runAction(ctx({ selected: ['a'], chosen: ['a'] }), plus50({ token: 'key', qty: 3 }))).toBe('Nobody here holds 3 🗝 Old key');
    // (Two hold one, nobody picked: it asks which.)
    expect(runAction(ctx(), a)).toBe('Who uses their 🗝 Old key?');
    expect(scoreOf(session, 'a') + scoreOf(session, 'b') + scoreOf(session, 'c')).toBe(0);
    runAction(ctx({ selected: ['a'], chosen: ['a'], anyway: true }), plus50({ token: 'key', qty: 3 }));
    expect(scoreOf(session, 'a')).toBe(50);
  });

  it('a button for everyone runs for them all, its holder using the token; one window’s step masks a 🔒 one', () => {
    const { session, ctx } = setup();
    // (Its words say who it went to, as the button's own do.)
    expect(runAction(ctx({ selected: [] }), plus50({ token: 'seal', uses: true }, 'all'), '+$50')).toBe('Cy uses Seal: +$50: Ann, Bob & Cy');
    expect([scoreOf(session, 'a'), scoreOf(session, 'b'), scoreOf(session, 'c')]).toEqual([50, 50, 50]);
    expect(runAction(ctx({ selected: ['b'], chosen: ['b'], hide: true }), plus50({ token: 'key' }), '+$50')).toBe('Bob has 🗝 Old key: +$50');
    setStat(session, 'c', { id: 'seal', name: 'Seal', type: 'number', start: 0, min: 0, audience: 'hidden' }, 1);
    expect(runAction(ctx({ selected: ['c'], chosen: ['c'], hide: true }), plus50({ token: 'seal' }), '+$50')).toBe('Cy has a token: +$50');
    expect(session.actionLog?.at(-1)?.quiet).toBe('Cy has a token: +$50');
  });

  it('nobody it’s for and nobody it could be for: it asks whom it’s for, as any button does', () => {
    const { game, session } = setup();
    expect(needsGate(game, session, plus50({ token: 'key' }), [], [], false)).toEqual({ ok: false, text: 'Pick who it’s for first', ask: [] });
  });

  it('a button for everyone (or the party) with two holders: a pick says whose token pays, and it still goes to them all', () => {
    const { session, ctx, key } = setup();
    const a = plus50({ token: 'key', uses: true }, 'all');
    expect(runAction(ctx(), a, '+$50')).toBe('Who uses their 🗝 Old key?');
    // (Cy picked: hers pays, everyone gets +$50.)
    expect(runAction(ctx({ chosen: ['c'] }), a, '+$50')).toBe('Cy uses 🗝 Old key: +$50: Ann, Bob & Cy');
    expect([key('b'), key('c'), scoreOf(session, 'a')]).toEqual([1, 0, 50]);
    // (Selected works the same; one who holds none looks among them all again.)
    expect(runAction(ctx({ selected: ['b'] }), a, '+$50')).toBe('Bob uses 🗝 Old key: +$50: Ann, Bob & Cy');
    expect(runAction(ctx({ selected: ['a'] }), a, '+$50')).toBe('Nobody here holds 🗝 Old key');
    // (One window, a 🔒 token: a pick of one answers “Who is it for?”.)
    expect(runAction(ctx({ hide: true }), plus50({ token: 'seal' }, 'all'))).toBe('Who is it for?');
    expect(runAction(ctx({ hide: true, chosen: ['c'] }), plus50({ token: 'seal' }, 'all'), '+$50')).toBe('Cy has a token: +$50: Ann, Bob & Cy');
  });

  it('a board game: a “Host picks who” button for Ann runs only for Ann, never for a holder elsewhere on the board', () => {
    const { game, session, ctx, key } = setup();
    const round = newBoardGameRound('Board');
    game.rounds = [newSlidesRound(), round];
    goToRound(session, game, 1);
    const bs = session.boardgames![round.id];
    const a = plus50({ token: 'key', uses: true });
    expect(runAction(ctx({ board: round, bs, chosen: ['a'] }), a, '+$50')).toBe('Nobody here holds 🗝 Old key');
    expect([key('b'), key('c'), scoreOf(session, 'b'), scoreOf(session, 'c')]).toEqual([1, 1, 0, 0]);
    // (Bob picked: his.)
    expect(runAction(ctx({ board: round, bs, chosen: ['b'] }), a, '+$50')).toBe('Bob uses 🗝 Old key: +$50');
    expect([key('b'), scoreOf(session, 'b')]).toEqual([0, 50]);
    // (Overruled, Shift+click: Ann's, without it.)
    runAction(ctx({ board: round, bs, chosen: ['a'], anyway: true }), a, '+$50');
    expect([scoreOf(session, 'a'), key('c')]).toEqual([50, 1]);
  });
});
