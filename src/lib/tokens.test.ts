// 💠 Tokens (tokens spec §4, §10): the host's verbs on a token, where a change comes from (judging, rules, spending, a
// shop, a drag), one of a kind, undo after spending, and 👁 showing one on the plates for the show.
import { describe, expect, it } from 'vitest';
import { runAction, type RunContext, type ScoreOffer } from './actions';
import { newLive } from './live';
import { GAME_OWNER, newGame, newId, newShapeEl, type Action, type BoardRound, type Game, type Session, type Shop, type StatField } from './model';
import { applyScore, attachGains, goToRound, newSession, removePlayer, restorePlayer, toggleEvent } from './session';
import { movePlayer, newBoardGameRound, nextTurn, sendTo, skipTurns } from './boardgame';
import { addStat, buy, logged, newStatField, redoAction, setShown, setStat, settleGains, stepText, undoAction } from './toolset';
import {
  chipFacts,
  chipShown,
  dropToken,
  giveMany,
  giveToken,
  changeTonight,
  madeTonight,
  makeUpToken,
  moveToken,
  pileFits,
  pileStep,
  setToken,
  shownLabel,
  spendLabel,
  spendToken,
  takeToken,
  tokenCount,
  tokenOf,
  tokenRoom,
  uniqueOffer,
  unwearToken,
  wearToken,
  wornCount,
} from './tokens';
import { HOST_VIEWER, liveGame as tokenGame, PANEL_VIEWER } from './visibility';
import { jeopardyGame } from './testgame';
import { draftOf, tokenDraft } from './newtoken';
import { prizeShow } from './prizes.fixtures';
import { givePrize } from './prizes';
import { addScreenBeside, ensureWorld, newRpgRound } from './rpg';

/** Ann (a), Bob (b); 🎟 Tickets (never down from play), ❤ HP, a 🧪 Potion that heals, a ⛑ Helmet, Mario, a 🔒 Ring. */
function setup() {
  const game = newGame();
  game.players = [
    { id: 'a', name: 'Ann', color: '#e6194b' },
    { id: 'b', name: 'Bob', color: '#3cb44b' },
  ];
  const tix: StatField = { ...newStatField('Tickets'), id: 'tix', symbol: '🎟', start: 5, min: 0, neverDown: true };
  const hp: StatField = { ...newStatField('HP'), id: 'hp', start: 5, min: 0, max: 10 };
  const potion: StatField = {
    ...newStatField('Potion'),
    id: 'potion',
    symbol: '🧪',
    min: 0,
    audience: 'sheet',
    spendCost: 1,
    onUse: [{ id: 'heal', do: 'stat', field: 'hp', op: 'add', amount: 3, who: 'ask' }],
  };
  const helmet: StatField = { ...newStatField('Helmet'), id: 'helmet', symbol: '⛑', min: 0, audience: 'sheet', spendCost: 0, wearable: { slot: 'head' } };
  const mario: StatField = { ...newStatField('Mario'), id: 'mario', min: 0, max: 1, unique: true, audience: 'sheet' };
  const ring: StatField = { ...newStatField('Ring'), id: 'ring', min: 0, audience: 'hidden' };
  game.statFields = [tix, hp, potion, helmet, mario, ring];
  const session = newSession(game);
  return { game, session, tix, hp, potion, helmet, mario, ring };
}

const where = (session: Session) => ({ live: newLive(), selected: [] as string[], viewer: PANEL_VIEWER });
const n = (game: Game, session: Session, pid: string, f: StatField) => tokenCount(game, session, pid, f);

describe('where a change comes from: spending, a shop and a drag get past “never goes down from play”; judging and rules don’t', () => {
  it('judging and a rule leave it; the host’s ±, spending, a shop and a drag lower it', () => {
    const { game, session, tix } = setup();
    expect(addStat(game, session, 'a', tix, -1, 'judge')).toBe(0);
    expect(addStat(game, session, 'a', tix, -1, 'rule')).toBe(0);
    const ctx: RunContext = { game, session, live: newLive(), selected: ['a'] };
    expect(runAction(ctx, { id: '1', do: 'stat', field: 'tix', op: 'add', amount: -1, who: 'selected' })).toBe('Tickets never goes down from play');
    expect(n(game, session, 'a', tix)).toBe(5);
    // ▶ Spend (a Ticket spent on nothing but itself).
    tix.spendCost = 1;
    expect(spendToken(game, session, 'a', tix, where(session))).toBe('Ann spends 1 🎟 Tickets');
    expect(n(game, session, 'a', tix)).toBe(4);
    // A shop charging Tickets.
    game.statFields!.push({ ...newStatField('Hat'), id: 'hat', min: 0, audience: 'sheet', price: 2 });
    const shop: Shop = { id: 's', name: 'Booth', currency: 'tix', stock: [{ item: 'hat', qty: null }] };
    expect(buy(game, session, shop, 'a', 'hat').ok).toBe(true);
    expect(n(game, session, 'a', tix)).toBe(2);
    // A drag to Bob.
    expect(moveToken(game, session, 'a', 'b', tix, 1)).toBeNull();
    expect([n(game, session, 'a', tix), n(game, session, 'b', tix)]).toEqual([1, 6]);
    // The host's own −.
    expect(takeToken(game, session, 'a', tix)).toBeNull();
    expect(n(game, session, 'a', tix)).toBe(0);
  });

  it('the hurt sound: a rule that lowers HP plays it; spending, a shop and a drag never do', () => {
    const { game, session, hp, potion } = setup();
    const ctx: RunContext = { game, session, live: newLive(), selected: ['a'] };
    runAction(ctx, { id: '1', do: 'stat', field: 'hp', op: 'add', amount: -1, who: 'selected' });
    expect(ctx.live.blip?.key).toBe('hurt');
    // A poison potion: its Spend lowers HP, but it's a spend.
    potion.onUse = [{ id: 'p', do: 'stat', field: 'hp', op: 'add', amount: -2, who: 'ask' }];
    addStat(game, session, 'a', potion, 1, 'host');
    const w = where(session);
    spendToken(game, session, 'a', potion, w);
    expect(n(game, session, 'a', hp)).toBe(2);
    expect(w.live.blip ?? null).toBeNull();
    // The host's own − does (as it did).
    const live = newLive();
    giveToken(game, session, 'a', hp, 1, PANEL_VIEWER, live);
    expect(live.blip ?? null).toBeNull();
    takeToken(game, session, 'a', hp, 1, PANEL_VIEWER, live);
    expect(live.blip?.key).toBe('hurt');
  });

  it('the hurt sound never plays for a 🔒 token going down (the host’s − or a button): viewers would hear a hidden change', () => {
    const { game, session, ring } = setup();
    addStat(game, session, 'a', ring, 3, 'host');
    const live = newLive();
    takeToken(game, session, 'a', ring, 1, PANEL_VIEWER, live);
    expect(n(game, session, 'a', ring)).toBe(2);
    expect(live.blip ?? null).toBeNull();
    const ctx: RunContext = { game, session, live: newLive(), selected: ['a'] };
    runAction(ctx, { id: '1', do: 'stat', field: 'ring', op: 'add', amount: -1, who: 'selected' });
    expect(n(game, session, 'a', ring)).toBe(1);
    expect(ctx.live.blip ?? null).toBeNull();
    // Holder only: the stage doesn't see it either.
    ring.audience = 'holder';
    takeToken(game, session, 'a', ring, 1, PANEL_VIEWER, live);
    expect(live.blip ?? null).toBeNull();
  });

  it('a 🔒 token at its limit: the host isn’t told it’s at its min or max (which would give its count away)', () => {
    const { game, session, ring, mario } = setup();
    expect(takeToken(game, session, 'a', ring)).toBe('Nothing changed');
    mario.audience = 'hidden';
    expect(giveToken(game, session, 'a', mario)).toBeNull();
    const said = giveToken(game, session, 'a', mario);
    expect(said).toBe('Ann can’t take more of that');
    expect(said).not.toMatch(/max|min|Mario/);
  });
});

describe('▶ Spend', () => {
  it('runs what spending one does and spends it, as one step; Ctrl+Z puts both back and Redo does both again', () => {
    const { game, session, hp, potion } = setup();
    expect(spendLabel(potion)).toBe('▶ Spend 1');
    expect(spendToken(game, session, 'a', potion, where(session))).toBe('Ann has no 🧪 Potion to spend');
    addStat(game, session, 'a', potion, 2, 'host');
    expect(spendToken(game, session, 'a', potion, where(session))).toBe('Ann spends 1 🧪 Potion: HP +3: Ann');
    expect([n(game, session, 'a', potion), n(game, session, 'a', hp)]).toEqual([1, 8]);
    expect(session.actionLog).toHaveLength(1);
    undoAction(session, game);
    expect([n(game, session, 'a', potion), n(game, session, 'a', hp)]).toEqual([2, 5]);
    redoAction(session, game);
    expect([n(game, session, 'a', potion), n(game, session, 'a', hp)]).toEqual([1, 8]);
  });

  it('did nothing (HP already full): kept, and no step', () => {
    const { game, session, hp, potion } = setup();
    addStat(game, session, 'a', potion, 1, 'host');
    addStat(game, session, 'a', hp, 5, 'host');
    expect(spendToken(game, session, 'a', potion, where(session))).toMatch(/^🧪 Potion did nothing, so Ann keeps it/);
    expect(n(game, session, 'a', potion)).toBe(1);
    expect(session.actionLog ?? []).toHaveLength(0);
  });

  it('worn gear is used, not spent; a 🔒 one is never named in one window', () => {
    const { game, session, helmet, ring } = setup();
    expect(spendLabel(helmet)).toBe('▶ Use');
    addStat(game, session, 'a', helmet, 1, 'host');
    expect(spendToken(game, session, 'a', helmet, where(session))).toBe('Ann uses ⛑ Helmet');
    expect(n(game, session, 'a', helmet)).toBe(1);
    addStat(game, session, 'a', ring, 1, 'host');
    expect(spendToken(game, session, 'a', ring, where(session))).toBe('Ann spends or uses a token');
    expect(stepText(session.actionLog!.at(-1)!, true)).toBe('Ann spends or uses a token');
    expect(stepText(session.actionLog!.at(-1)!, false)).toBe('Ann spends 1 Ring');
  });

  it('a 🔒 one’s words are the same for every kind: kept gear or used up, any cost, and when it did nothing', () => {
    const { game, session, hp, helmet, potion, ring } = setup();
    for (const f of [helmet, potion, ring]) f.audience = 'hidden';
    ring.spendCost = 3;
    for (const f of [helmet, ring]) f.onUse = [{ id: newId(), do: 'score', amount: 100, who: 'ask' }];
    for (const f of [helmet, ring]) addStat(game, session, 'a', f, 3, 'host');
    const said = [helmet, ring].map((f) => [spendToken(game, session, 'a', f, where(session)), stepText(session.actionLog!.at(-1)!, true)]);
    expect(said).toEqual([
      ['Ann spends or uses a token', 'Ann spends or uses a token'],
      ['Ann spends or uses a token', 'Ann spends or uses a token'],
    ]);
    // (Its Spend did nothing, nobody picked: refunded, never "so Ann keeps it", which only a used-up kind would say.)
    addStat(game, session, 'a', potion, 1, 'host');
    addStat(game, session, 'a', hp, 5, 'host');
    expect(spendToken(game, session, 'a', potion, where(session))).toBe('It did nothing');
    expect(n(game, session, 'a', potion)).toBe(1);
  });

  it('a 🔒 one with nothing to do adds one step all the same, kept gear or used up, so 🕘 History never tells them apart', () => {
    const { game, session, helmet, ring } = setup();
    helmet.audience = 'hidden';
    for (const f of [helmet, ring]) addStat(game, session, 'a', f, 1, 'host');
    const steps = () => session.actionLog?.length ?? 0;
    const said = [helmet, ring].map((f) => {
      const was = steps();
      const text = spendToken(game, session, 'a', f, where(session));
      return [text, steps() - was, stepText(session.actionLog!.at(-1)!, true)];
    });
    expect(said).toEqual([
      ['Ann spends or uses a token', 1, 'Ann spends or uses a token'],
      ['Ann spends or uses a token', 1, 'Ann spends or uses a token'],
    ]);
    // (The helmet's step undoes nothing: it's still there, and still 1.)
    undoAction(session, game);
    undoAction(session, game);
    expect([n(game, session, 'a', helmet), n(game, session, 'a', ring)]).toEqual([1, 1]);
    // (One viewers see, kept gear: no step, as before.)
    helmet.audience = 'sheet';
    const was = steps();
    spendToken(game, session, 'a', helmet, where(session));
    expect(steps()).toBe(was);
  });

  it('with the undo log full (300 steps), a 🔒 spend still adds one step, and one Undo takes it back', () => {
    const { game, session, helmet, ring } = setup();
    helmet.audience = 'hidden';
    addStat(game, session, 'a', ring, 3, 'host');
    addStat(game, session, 'a', helmet, 1, 'host');
    session.actionLog = Array.from({ length: 300 }, (_, i) => ({ id: `old${i}`, ts: i, text: `Step ${i}`, round: 0, before: '{}' }));
    const last = () => session.actionLog!.slice(-2).map((x) => stepText(x, true));
    expect(spendToken(game, session, 'a', ring, where(session))).toBe('Ann spends or uses a token');
    expect(last()).toEqual(['Step 299', 'Ann spends or uses a token']);
    expect(n(game, session, 'a', ring)).toBe(2);
    undoAction(session, game);
    expect(n(game, session, 'a', ring)).toBe(3);
    // (Kept gear: one step too.)
    spendToken(game, session, 'a', helmet, where(session));
    expect(last()).toEqual(['Step 299', 'Ann spends or uses a token']);
  });

  it('a reward spent before its right answer stopped counting: Ctrl+Z of the spend and the answer counting again come out exact', () => {
    const g = jeopardyGame();
    g.players = [{ id: 'a', name: 'Ann', color: '#e6194b' }];
    const key: StatField = { ...newStatField('Key'), id: 'key', min: 0, audience: 'sheet', spendCost: 1 };
    g.statFields = [key];
    const r = g.rounds[0] as BoardRound;
    r.rowOnRight = [[{ id: newId(), do: 'stat', field: 'key', op: 'add', amount: 1 }]];
    const session = newSession(g);
    const clue = r.categories[0].clues[0];
    const events = applyScore(session, g, ['a'], 200, 'x', clue.id);
    attachGains(session, g, events);
    const [e] = events;
    expect(n(g, session, 'a', key)).toBe(1);
    spendToken(g, session, 'a', key, where(session));
    expect(n(g, session, 'a', key)).toBe(0);
    // The answer stops counting: the Key was spent, so nothing is taken back (no −1).
    toggleEvent(session, e.id);
    expect(settleGains(g, session)).toEqual(['Ann had spent 1 Key: not taken back']);
    expect(n(g, session, 'a', key)).toBe(0);
    // Counting again: as it was before it stopped (none: the one given was spent), not one more or less.
    toggleEvent(session, e.id);
    settleGains(g, session);
    expect(n(g, session, 'a', key)).toBe(0);
    // Ctrl+Z of the spend gives the Key back once.
    undoAction(session, g);
    settleGains(g, session);
    expect(n(g, session, 'a', key)).toBe(1);
    redoAction(session, g);
    settleGains(g, session);
    expect(n(g, session, 'a', key)).toBe(0);
  });
});

describe('▶ Spend with a board move (↔ Move ±N, ⏭ Skip next turn, 🔁 Roll again)', () => {
  /** Ann and Bob in a board game; a 🗝 Get out of jail token that moves its spender one space on. */
  function board() {
    const { game, session } = setup();
    const jail: StatField = {
      ...newStatField('Get out of jail'),
      id: 'jail',
      min: 0,
      audience: 'sheet',
      spendCost: 1,
      onUse: [{ id: 'on1', do: 'steps', steps: 1, who: 'ask' }],
    };
    game.statFields!.push(jail);
    const round = newBoardGameRound('Board');
    game.rounds.push(round);
    goToRound(session, game, game.rounds.length - 1);
    const bs = () => session.boardgames![round.id];
    // (Where ▶ Spend runs in a board-game round: hostops.ts spendNow passes the board, as boardNow has it.)
    const on = () => ({ ...where(session), board: round, bs: bs() });
    return { game, session, round, bs, jail, on };
  }

  it('moves whoever spent it, not whose turn it is, as one step that Ctrl+Z takes back with the token', () => {
    const { game, session, round, bs, jail, on } = board();
    addStat(game, session, 'b', jail, 1, 'host');
    expect(bs().order[bs().turn]).toBe('a');
    expect(spendToken(game, session, 'b', jail, on())).toBe('Bob spends 1 Get out of jail: Forward 1 space: Bob · Landed on Space 2');
    expect([bs().positions.a.space, bs().positions.b.space]).toEqual([round.spaces[0].id, round.spaces[1].id]);
    expect(n(game, session, 'b', jail)).toBe(0);
    undoAction(session, game);
    expect([bs().positions.b.space, n(game, session, 'b', jail)]).toEqual([round.spaces[0].id, 1]);
  });

  it('a Skip next turn and a Roll again are the spender’s', () => {
    const { game, session, bs, jail, on } = board();
    jail.onUse = [
      { id: 'sk', do: 'skip', turns: 1, who: 'ask' },
      { id: 'ag', do: 'again', who: 'ask' },
    ];
    addStat(game, session, 'b', jail, 1, 'host');
    spendToken(game, session, 'b', jail, on());
    expect([bs().skips?.b, bs().again]).toEqual([1, 'b']);
  });

  it('at a dead end (no way on) nothing moves and the token is kept, whoever moved last', () => {
    const { game, session, round, bs, jail, on } = board();
    const end = round.spaces.at(-1)!;
    end.next = [];
    addStat(game, session, 'b', jail, 1, 'host');
    sendTo(bs(), ['b'], { space: end.id });
    expect(bs().last).toBeUndefined();
    expect(spendToken(game, session, 'b', jail, on())).toBe(
      'Get out of jail did nothing, so Bob keeps it (Bob spends 1 Get out of jail: Forward 1 space: Bob · Nowhere to go from here)',
    );
    expect([n(game, session, 'b', jail), bs().last]).toEqual([1, undefined]);
    // Bob's own move onto the end: spent there, the token is kept and his landing stays offered.
    const before = round.spaces.at(-2)!;
    sendTo(bs(), ['b'], { space: before.id });
    movePlayer(round, bs(), 'b', 1);
    expect(bs().last).toMatchObject({ playerId: 'b', landed: end.id });
    spendToken(game, session, 'b', jail, on());
    expect([n(game, session, 'b', jail), bs().last?.landed]).toEqual([1, end.id]);
  });

  it('at a dead end the spender’s own fork waiting for a way stays, and the token is kept', () => {
    const { game, session, round, bs, jail, on } = board();
    // Start has two ways on and nothing behind it.
    const [start, two, three] = round.spaces;
    start.next = [two.id, three.id];
    round.spaces.at(-1)!.next = [];
    jail.onUse = [{ id: 'on1', do: 'steps', steps: -1, who: 'ask' }];
    addStat(game, session, 'a', jail, 1, 'host');
    expect(movePlayer(round, bs(), 'a', 4)).toBe('At Start: which way? (4 to go)');
    const fork = JSON.stringify(bs().fork);
    expect(spendToken(game, session, 'a', jail, on())).toBe(
      'Get out of jail did nothing, so Ann keeps it (Ann spends 1 Get out of jail: Back 1 space: Ann · Nowhere to go from here)',
    );
    expect([n(game, session, 'a', jail), JSON.stringify(bs().fork)]).toEqual([1, fork]);
  });

  it('at a dead end Next turn’s memory and a skip added since are left as they were, and the token is kept', () => {
    const { game, session, round, bs, jail, on } = board();
    const end = round.spaces.at(-1)!;
    end.next = [];
    addStat(game, session, 'a', jail, 1, 'host');
    movePlayer(round, bs(), 'a', 1);
    nextTurn(bs());
    movePlayer(round, bs(), 'b', 1);
    nextTurn(bs());
    expect(movePlayer(round, bs(), 'a', 10)).toBe(`Landed on ${end.name}`);
    // ◀ Previous turn: Ann's move is kept for Next turn ▶; then Bob is to skip his next turn.
    nextTurn(bs(), -1);
    expect(bs().after?.last?.playerId).toBe('a');
    skipTurns(bs(), ['b']);
    const was = JSON.stringify(bs());
    expect(spendToken(game, session, 'a', jail, on())).toBe(
      'Get out of jail did nothing, so Ann keeps it (Ann spends 1 Get out of jail: Forward 1 space: Ann · Nowhere to go from here)',
    );
    expect([n(game, session, 'a', jail), JSON.stringify(bs())]).toEqual([1, was]);
  });

  it('outside a board-game round it says so and the token is kept', () => {
    const { game, session, jail } = board();
    addStat(game, session, 'a', jail, 1, 'host');
    expect(spendToken(game, session, 'a', jail, where(session))).toBe('Get out of jail did nothing, so Ann keeps it (This works only in board-game rounds)');
    expect(n(game, session, 'a', jail)).toBe(1);
  });
});

describe('one of a kind', () => {
  it('a reward skips it for a second player judged right, with a note; one held is never taken', () => {
    const g = jeopardyGame();
    g.players = [
      { id: 'a', name: 'Ann', color: '#e6194b' },
      { id: 'b', name: 'Bob', color: '#3cb44b' },
    ];
    const mario: StatField = { ...newStatField('Mario'), id: 'mario', min: 0, max: 1, unique: true, audience: 'sheet' };
    g.statFields = [mario];
    const r = g.rounds[0] as BoardRound;
    r.rowOnRight = [[{ id: newId(), do: 'stat', field: 'mario', op: 'add', amount: 1 }]];
    const session = newSession(g);
    const notes: string[] = [];
    const events = applyScore(session, g, ['a', 'b'], 200, 'x', r.categories[0].clues[0].id);
    attachGains(session, g, events, 0, notes);
    expect(events.map((e) => !!e.gain)).toEqual([true, false]);
    expect([n(g, session, 'a', mario), n(g, session, 'b', mario)]).toEqual([1, 0]);
    expect(notes).toEqual(['Ann has Mario: not given']);
    // Host-only: the note doesn't name it.
    mario.audience = 'hidden';
    const quiet: string[] = [];
    attachGains(session, g, applyScore(session, g, ['b'], 200, 'x', r.categories[1].clues[0].id), 0, quiet);
    expect(quiet).toEqual(['a token: not given']);
  });

  it('a button gives it to one player only; the host’s ＋ offers to move it, as one step', () => {
    const { game, session, mario } = setup();
    const ctx: RunContext = { game, session, live: newLive(), selected: ['a', 'b'] };
    const give: Action = { id: '1', do: 'stat', field: 'mario', op: 'add', amount: 1, who: 'selected' };
    expect(runAction(ctx, give)).toBe('Mario +1: Ann · Ann has Mario: not given');
    expect(runAction({ ...ctx, selected: ['b'] }, give)).toBe('Ann has Mario: not given');
    expect(tokenRoom(game, session, 'b', mario)).toBe(0);
    expect(giveToken(game, session, 'b', mario)).toBe('Ann has Mario: not given');
    expect(setToken(game, session, 'b', mario, 1)).toBe('Ann has Mario: not given');
    const offer = uniqueOffer(game, session, mario, 'b')!;
    expect(offer).toEqual({ from: 'a', text: 'Ann has Mario: move to Bob?' });
    const steps = session.actionLog!.length;
    expect(moveToken(game, session, offer.from, 'b', mario)).toBeNull();
    expect([n(game, session, 'a', mario), n(game, session, 'b', mario)]).toEqual([0, 1]);
    expect(session.actionLog).toHaveLength(steps + 1);
    expect(uniqueOffer(game, session, mario, 'b')).toBeNull();
    // Never more than one, even from the host.
    expect(giveToken(game, session, 'b', mario)).toBe('Bob’s Mario is already at its max (1)');
    // Host-only: masked in the panel's words.
    mario.audience = 'hidden';
    // (Never who holds it: bump's "Someone has that token" too.)
    expect(uniqueOffer(game, session, mario, 'a')).toEqual({ from: 'b', text: 'Someone else has 🔒 Token 1: move it to Ann?' });
    expect(uniqueOffer(game, session, mario, 'a', { kind: 'host' })!.text).toBe('Bob has Mario: move to Ann?');
    // (Nor its step's one-window words, once the host says yes.)
    expect(moveToken(game, session, 'b', 'a', mario)).toBeNull();
    expect(stepText(session.actionLog!.at(-1)!, true)).toBe('Ann’s tokens changed');
  });

  it('held by a player taken out of the game: still theirs, never offered, given or set to anyone else', () => {
    const { game, session, mario } = setup();
    giveToken(game, session, 'a', mario);
    removePlayer(session, 'a', game);
    expect(uniqueOffer(game, session, mario, 'b')).toBeNull();
    expect(giveToken(game, session, 'b', mario, 1, HOST_VIEWER)).toBe('Ann has Mario: not given');
    expect(setToken(game, session, 'b', mario, 1, HOST_VIEWER)).toBe('Ann has Mario: not given');
    expect(tokenRoom(game, session, 'b', mario)).toBe(0);
    const ctx: RunContext = { game, session, live: newLive(), selected: ['b'] };
    expect(runAction(ctx, { id: '1', do: 'stat', field: 'mario', op: 'add', amount: 1, who: 'selected' })).toBe('Ann has Mario: not given');
    restorePlayer(session, 'a');
    expect([n(game, session, 'a', mario), n(game, session, 'b', mario)]).toEqual([1, 0]);
  });
});

describe('the host’s verbs', () => {
  it('＋ / − / ✎ Set: one step each, masked in one window for a 🔒 token, and why not when at a limit', () => {
    const { game, session, hp, ring } = setup();
    expect(giveToken(game, session, 'a', hp, 2)).toBeNull();
    expect(session.actionLog!.at(-1)!.text).toBe('Ann: HP +2');
    expect(setToken(game, session, 'a', hp, 10)).toBeNull();
    expect(giveToken(game, session, 'a', hp)).toBe('Ann’s HP is already at its max (10)');
    expect(giveToken(game, session, 'a', ring, 3)).toBeNull();
    const step = session.actionLog!.at(-1)!;
    expect(stepText(step, false)).toBe('Ann: Ring +3');
    expect(stepText(step, true)).not.toMatch(/Ring|3/);
    expect(takeToken(game, session, 'a', ring, 5)).toBeNull();
    // (Masked: not that it's at its min, which says it's 0, nor at its max.)
    expect(takeToken(game, session, 'a', ring)).toBe('Nothing changed');
    expect(takeToken(game, session, 'a', ring, 1, HOST_VIEWER)).toBe('Ann’s Ring is already at its min (0)');
  });

  it('a 🔒 opponent’s token: its steps and toasts never say whose (the panel calls it “🔒 Token N”, not “The Boss”)', () => {
    const { game, session } = setup();
    const weak: StatField = { ...newStatField('Weakness'), id: 'weak', owner: 'opponent', opponent: 'The Boss', min: 0, max: 1, audience: 'hidden' };
    game.statFields!.push(weak);
    expect(giveToken(game, session, GAME_OWNER, weak)).toBeNull();
    expect(stepText(session.actionLog!.at(-1)!, true)).toBe('a token changed');
    expect(stepText(session.actionLog!.at(-1)!, false)).toBe('The Boss: Weakness +1');
    expect(giveToken(game, session, GAME_OWNER, weak)).toBe('That token can’t take more');
    expect(setToken(game, session, GAME_OWNER, weak, 0)).toBeNull();
    expect(stepText(session.actionLog!.at(-1)!, true)).toBe('a token changed');
    // (Seen: by whose it is, as before.)
    weak.audience = 'sheet';
    expect(giveToken(game, session, GAME_OWNER, weak)).toBeNull();
    expect(stepText(session.actionLog!.at(-1)!, true)).toBe('The Boss: Weakness +1');
  });

  it('a drag is refused at the giver’s min or the receiver’s max, saying why (masked for a 🔒 one); a game token never moves', () => {
    const { game, session, hp, ring } = setup();
    expect(moveToken(game, session, 'a', 'b', hp, 6)).toBe('Ann has only 5 HP to give, not 6');
    expect(moveToken(game, session, 'a', 'b', hp, 1, HOST_VIEWER)).toBeNull();
    setToken(game, session, 'b', hp, 10);
    expect(moveToken(game, session, 'a', 'b', hp, 1)).toBe('Bob can’t carry any more HP (at most 10)');
    expect(moveToken(game, session, 'a', 'b', ring)).toBe('That token can’t move');
    addStat(game, session, 'a', ring, 2, 'host');
    expect(moveToken(game, session, 'a', 'b', ring, 2)).toBeNull();
    expect(session.actionLog!.at(-1)).toMatchObject({ text: 'Ann gives 2 Ring to Bob', quiet: 'Bob’s tokens changed' });
    const pot: StatField = { ...newStatField('Pot'), id: 'pot', owner: 'game' };
    expect(moveToken(game, session, 'a', 'b', pot)).toBe('Pot is the game’s: nobody can give it');
    expect(dropToken(game, session, 'a', pot, 1, () => {})).toEqual({ ok: false, text: 'Pot can’t be dropped' });
    // (Host-only: not named.)
    pot.audience = 'hidden';
    expect(moveToken(game, session, 'a', 'b', pot)).toBe('That token is the game’s: nobody can give it');
    expect(dropToken(game, session, 'a', pot, 1, () => {})).toEqual({ ok: false, text: 'That token can’t be dropped' });
  });

  it('wear and take off: never more than held; one taken away goes from the unworn first', () => {
    const { game, session, helmet } = setup();
    expect(wearToken(game, session, 'a', helmet)).toBe(false);
    addStat(game, session, 'a', helmet, 2, 'host');
    expect(wearToken(game, session, 'a', helmet, true, 5)).toBe(true);
    expect(wornCount(game, session, 'a', helmet)).toBe(2);
    expect(session.actionLog!.at(-1)!.text).toBe('Ann wears ⛑ Helmet');
    expect(unwearToken(game, session, 'a', helmet)).toBe(true);
    expect(wornCount(game, session, 'a', helmet)).toBe(1);
    takeToken(game, session, 'a', helmet);
    expect([n(game, session, 'a', helmet), wornCount(game, session, 'a', helmet)]).toEqual([1, 1]);
    takeToken(game, session, 'a', helmet);
    expect(wornCount(game, session, 'a', helmet)).toBe(0);
  });

  it('⬇ Drop: the pile is placed in the same step; refused at the min', () => {
    const { game, session, potion, ring } = setup();
    let placed = 0;
    expect(dropToken(game, session, 'a', potion, 1, () => placed++)).toEqual({ ok: false, text: 'Ann has no 🧪 Potion to drop' });
    addStat(game, session, 'a', potion, 3, 'host');
    expect(dropToken(game, session, 'a', potion, 2, () => placed++)).toEqual({ ok: true, text: 'Ann drops 2 🧪 Potion' });
    expect([n(game, session, 'a', potion), placed]).toEqual([1, 1]);
    addStat(game, session, 'a', ring, 1, 'host');
    expect(dropToken(game, session, 'a', ring, 1, () => placed++, { hide: true })).toEqual({ ok: true, text: 'Ann drops a token' });
    undoAction(session, game);
    expect(n(game, session, 'a', ring)).toBe(1);
  });

  it('a token made up during the show is the show’s only, found again by its name', () => {
    const { game, session } = setup();
    let made: StatField | undefined;
    logged(session, 'Ann: Lucky charm +1', () => {
      made = makeUpToken(session, 'Lucky charm', '🍀');
      addStat(game, session, 'a', made, 1, 'host');
    });
    expect(made).toMatchObject({ id: 'mu_1', name: 'Lucky charm', symbol: '🍀', audience: 'sheet' });
    expect(makeUpToken(session, ' Lucky charm ')).toBe(session.madeUp![0]);
    expect(tokenOf(game, session, 'mu_1')?.name).toBe('Lucky charm');
    expect(game.statFields!.some((f) => f.id === 'mu_1')).toBe(false);
    expect(n(game, session, 'a', made!)).toBe(1);
    undoAction(session, game);
    expect(session.madeUp ?? []).toEqual([]);
  });
});

describe('a token made tonight from the New token box (HOST-UX-SPEC 2.6)', () => {
  it('has its look and ticks: a picture, one of a kind, on the plates, in a color the game has free', () => {
    const { game, session, mario } = setup();
    let made: StatField | undefined;
    logged(session, 'Ann gets Peach (new)', () => {
      made = makeUpToken(session, { ...tokenDraft({ kind: 'image', media: 'peach.png' }), name: ' Peach ' }, game);
      addStat(tokenGame(game, session), session, 'a', made, 1);
    });
    expect(made).toMatchObject({ id: 'mu_1', name: 'Peach', icon: 'peach.png', unique: true, onPlates: true, audience: 'sheet', min: 0 });
    expect(made!.color).toBeTruthy();
    expect(game.statFields!.some((f) => f.id === 'mu_1')).toBe(false);
    // One of a kind, as the game's Mario is: Bob can't get a second.
    expect(tokenRoom(game, session, 'b', made!)).toBe(0);
    expect(mario.unique).toBe(true);
    // From a bare name: a count, with its emoji; 🔒 host only is never on the plates.
    const shroom = makeUpToken(session, { ...tokenDraft(), name: 'Mushroom', symbol: '🍄', hidden: true }, game);
    expect(shroom).toMatchObject({ id: 'mu_2', symbol: '🍄', audience: 'hidden' });
    expect(shroom.unique).toBeUndefined();
    expect(shroom.onPlates).toBeUndefined();
    expect(madeTonight(session, 'mu_2')).toBe(true);
    expect(madeTonight(session, 'mario')).toBe(false);
  });

  it('✎ This token…: each change one step, a 🔒 one’s quiet; one of a kind refused while two players hold some', () => {
    const { game, session } = setup();
    const f = makeUpToken(session, { ...tokenDraft(), name: 'Mushroom' }, game);
    const live = tokenGame(game, session);
    addStat(live, session, 'a', f, 1);
    addStat(live, session, 'b', f, 1);
    const before = session.actionLog?.length ?? 0;
    expect(changeTonight(game, session, f.id, { ...draftOf(f), name: 'Shroom', symbol: '🍄', unique: true })).toBe(
      '2 players hold it: bring it down to one first',
    );
    expect(session.actionLog?.length ?? 0).toBe(before);
    expect(changeTonight(game, session, f.id, { ...draftOf(f), name: 'Shroom', symbol: '🍄', onPlates: false })).toBeNull();
    expect(session.actionLog!.slice(before).map((e) => e.text)).toEqual([
      'Rename tonight’s “Mushroom” to “Shroom”',
      '“Shroom”: its emoji 🍄',
      '“Shroom”: off the plates',
    ]);
    expect(tokenOf(game, session, f.id)).toMatchObject({ name: 'Shroom', symbol: '🍄' });
    expect(tokenOf(game, session, f.id)!.onPlates).toBeUndefined();
    // Bob gives his back: one holder, one of a kind it can be.
    addStat(tokenGame(game, session), session, 'b', f, -1);
    expect(changeTonight(game, session, f.id, { ...draftOf(tokenOf(game, session, f.id)!), unique: true })).toBeNull();
    expect(session.actionLog!.at(-1)!.text).toBe('“Shroom”: one of a kind');
    expect(changeTonight(game, session, f.id, { ...draftOf(tokenOf(game, session, f.id)!), hidden: true })).toBeNull();
    expect(session.actionLog!.at(-1)).toMatchObject({ text: '“Shroom”: 🔒 host only', quiet: 'A token changed' });
    expect(tokenOf(game, session, f.id)!.audience).toBe('hidden');
    undoAction(session, game);
    expect(tokenOf(game, session, f.id)!.audience).toBe('sheet');
    // One player holding more than one: refused too.
    const g = makeUpToken(session, { ...tokenDraft(), name: 'Coin' }, game);
    addStat(tokenGame(game, session), session, 'a', g, 3);
    expect(changeTonight(game, session, g.id, { ...draftOf(g), unique: true })).toBe('Ann holds 3: bring it down to one first');
  });
});

describe('👁 Show on the plates (for the show)', () => {
  it('a step that names it, with quiet words that don’t for one viewers didn’t see; Hide puts it back', () => {
    const { game, session, ring, potion } = setup();
    expect(shownLabel(game, session, 'ring')).toBe('👁 Show on the plates');
    expect(setShown(game, session, 'ring', true)).toBe(true);
    expect(shownLabel(game, session, 'ring')).toBe('Hide from the plates');
    expect(session.actionLog!.at(-1)).toMatchObject({ text: 'Showed Ring on the plates', quiet: 'Showed 🔒 Token 1 on the plates' });
    expect(game.statFields!.find((f) => f.id === 'ring')!.onPlates).toBeUndefined();
    expect(setShown(game, session, 'ring', true)).toBe(false);
    expect(setShown(game, session, 'ring', false)).toBe(true);
    expect(session.actionLog!.at(-1)).toMatchObject({ text: 'Hid Ring from the plates', quiet: 'Hid 🔒 Token 1 from the plates' });
    // One everyone sees: one text.
    setShown(game, session, potion.id, true);
    expect(session.actionLog!.at(-1)!.quiet).toBeUndefined();
    undoAction(session, game);
    expect(shownLabel(game, session, potion.id)).toBe('👁 Show on the plates');
    expect(ring.onPlates).toBeUndefined();
  });

  it('steps taken while a 🔒 one is shown keep quiet words that don’t name it (said again once it’s hidden)', () => {
    const { game, session, ring } = setup();
    setShown(game, session, 'ring', true);
    const live = (id = 'ring') => tokenOf(game, session, id)!;
    const quiet = () => stepText(session.actionLog!.at(-1)!, true);
    giveToken(game, session, 'a', live());
    expect(quiet()).toBe('Ann’s tokens changed');
    setToken(game, session, 'a', live(), 3);
    expect(quiet()).toBe('Ann’s tokens changed');
    expect(moveToken(game, session, 'a', 'b', live(), 2)).toBeNull();
    expect(quiet()).toBe('Bob’s tokens changed');
    // (Said to the host now, as the show has it: shown, so by name.)
    expect(dropToken(game, session, 'a', live(), 1, () => {}, { hide: true })).toEqual({ ok: true, text: 'Ann drops 1 Ring' });
    expect(quiet()).toBe('Ann drops a token');
    ring.spendCost = 1;
    spendToken(game, session, 'b', live(), where(session));
    expect(quiet()).toBe('Bob spends or uses a token');
    setShown(game, session, 'ring', false);
    // Hidden again: Undo's words still don't name it.
    undoAction(session, game);
    undoAction(session, game);
    expect(stepText(session.actionRedo!.at(-1)!, true)).toBe('Bob spends or uses a token');
  });
});

describe('a chip’s menu and face, masked on stream (chipFacts)', () => {
  it('unmasked: greys and words go by the count and what’s worn', () => {
    expect(chipFacts(0, 0, false)).toEqual({ none: true, allWorn: true, noneWorn: true, many: false, drags: false });
    expect(chipFacts(1, 0, false)).toEqual({ none: false, allWorn: false, noneWorn: true, many: false, drags: true });
    expect(chipFacts(3, 3, false)).toEqual({ none: false, allWorn: true, noneWorn: false, many: true, drags: true });
    expect(chipFacts(3, 0, false, true).many).toBe(false);
  });

  it('masked: the same whatever the count or what’s worn, so the menu never tells 0, 1 or more', () => {
    const seen = new Set([0, 1, 2, 5].flatMap((n) => [0, 1, 2].map((w) => JSON.stringify(chipFacts(n, Math.min(w, n), true)))));
    expect([...seen]).toEqual([JSON.stringify({ none: false, allWorn: false, noneWorn: false, many: true, drags: true })]);
    // (Nor what kind it is: one of a kind asks how many too.)
    expect(chipFacts(0, 0, true, true).many).toBe(true);
  });
});

describe('which chips a player’s card lists (chipShown)', () => {
  it('a plain count at 0 too; one held like a thing, or made up during the show, only while held', () => {
    const { game, session, tix, potion } = setup();
    expect(chipShown(game, session, 'a', tix)).toBe(true);
    expect(chipShown(game, session, 'a', potion)).toBe(false);
    const banana = makeUpToken(session, 'Banana');
    expect([chipShown(game, session, 'a', banana), chipShown(game, session, 'b', banana)]).toEqual([false, false]);
    addStat(tokenGame(game, session), session, 'a', banana, 1);
    expect([chipShown(game, session, 'a', banana), chipShown(game, session, 'b', banana)]).toEqual([true, false]);
  });

  it('one window: a 🔒 one held like a thing is listed whether they hold some or not (its count never shows)', () => {
    const { game, session, potion } = setup();
    potion.audience = 'hidden';
    expect([0, 1, 0].map((n) => (setStat(session, 'a', potion, n), chipShown(game, session, 'a', potion, true)))).toEqual([true, true, true]);
    expect(chipShown(game, session, 'a', potion)).toBe(false);
    potion.audience = 'sheet';
    expect(chipShown(game, session, 'a', potion, true)).toBe(false);
  });
});

describe('a Spend’s 🚪 Go to a screen in one window (MERGES-3-SPEC §D.4)', () => {
  it('what it tells the host names the screen only once the party has stood on it', () => {
    const { game, session, potion } = setup();
    const round = newRpgRound(game);
    game.rounds = [round];
    goToRound(session, game, 0);
    const world = game.worlds![0];
    const map = world.maps[0];
    const cave = addScreenBeside(map, map.screens[0], 'e', 'Cave')!;
    const st = ensureWorld(session, game, round)!;
    potion.onUse = [{ id: 'go', do: 'move', to: { map: map.id, screen: cave.id }, who: 'party' }];
    addStat(game, session, 'a', potion, 2, 'host');
    const w = { ...where(session), world, st, hide: true };
    expect(spendToken(game, session, 'a', potion, w)).toBe('Ann spends 1 🧪 Potion: Go to ? (not visited)');
    // (Its one step, the spend's, names no screen in either window: nothing for one window to mask.)
    const last = session.actionLog!.at(-1)!;
    expect([stepText(last, false), stepText(last, true)]).toEqual(['Ann spends 1 🧪 Potion', 'Ann spends 1 🧪 Potion']);
    expect(st.positions.a.screen).toBe(cave.id);
  });
});

describe('a one of a kind given by hand takes its piles off the map (HOST-UX-SPEC 1.9)', () => {
  it('its piles go with the give, in its step, and come back with Undo; a pile of a counted token stays', () => {
    const { game, session, mario, potion } = setup();
    const round = newRpgRound(game);
    game.rounds = [round];
    goToRound(session, game, 0);
    const screen = game.worlds![0].maps[0].screens[0];
    const pile = { ...newShapeEl('rect'), name: 'Mario', role: { class: 'item' as const, item: 'mario', qty: 1 } };
    const potions = { ...newShapeEl('rect'), name: 'Potions', role: { class: 'item' as const, item: 'potion', qty: 2 } };
    // (One in another look of the screen too, and one that gives nothing: only Mario's piles go.)
    screen.variants = [{ id: 'v', name: 'On fire', slide: { background: {}, elements: [{ ...pile, id: 'pile2' }] } }];
    const dud = { ...newShapeEl('rect'), name: 'Dud', role: { class: 'item' as const, item: 'mario', nothing: true as const } };
    screen.slide.elements.push(pile, potions, dud);
    const st = ensureWorld(session, game, round)!;
    const steps = session.actionLog?.length ?? 0;
    expect(giveToken(game, session, 'a', mario)).toBeNull();
    expect([st.objects[pile.id]?.taken, st.objects.pile2?.taken, st.objects[dud.id], session.actionLog?.length]).toEqual([true, true, undefined, steps + 1]);
    undoAction(session, game);
    // (Undo puts the show's world state back as a whole: read it again.)
    const now = session.worlds![game.worlds![0].id];
    expect([tokenCount(game, session, 'a', mario), now.objects[pile.id], now.objects.pile2]).toEqual([0, undefined, undefined]);
    // Not given (Bob has him): nothing taken.
    giveToken(game, session, 'b', mario);
    undoAction(session, game);
    setStat(session, 'b', mario, 1);
    expect(giveToken(game, session, 'a', mario)).toBe('Bob has Mario: not given');
    expect(session.worlds![game.worlds![0].id].objects[pile.id]).toBeUndefined();
    // A counted token's pile is never touched.
    giveToken(game, session, 'a', potion, 2);
    expect(session.worlds![game.worlds![0].id].objects[potions.id]).toBeUndefined();
  });
});

describe('a Spend whose 💯 score card waits (MERGES-3-SPEC §S.5, the owner’s answer (d))', () => {
  const lockpick = (audience?: StatField['audience']) => {
    const { game, session, potion, ring } = setup();
    const f = audience === 'hidden' ? ring : potion;
    f.onUse = [{ id: 'steal', do: 'score', amount: 0, card: true, effect: { kind: 'steal', amount: 200 } }];
    addStat(game, session, 'a', f, 2, 'host');
    const offers: ScoreOffer[] = [];
    const w = { ...where(session), offerScore: (o: ScoreOffer) => void offers.push(o) };
    return { game, session, f, offers, w };
  };

  it('is spent: the card counts as doing something, and it belongs to the Spend’s step', () => {
    const { game, session, f, offers, w } = lockpick();
    expect(spendToken(game, session, 'a', f, w)).toBe('Ann spends 1 🧪 Potion: Steal $200: confirm it on its card');
    expect(n(game, session, 'a', f)).toBe(1);
    expect(offers).toEqual([
      {
        button: 'steal',
        action: { kind: 'steal', amount: 200 },
        reason: 'Ann spends 1 🧪 Potion: Steal $200',
        targets: ['a'],
        step: session.actionLog!.at(-1)!.id,
      },
    ]);
    // Nothing changed in the scores until the host confirms. (Skipped, the card simply goes, with no step: the token
    // stays spent. offered.svelte.test.ts.)
    expect(session.scoreLog).toEqual([]);
  });

  it('a 🔒 token’s card carries the quiet “spends or uses a token” words', () => {
    const { game, session, f, offers, w } = lockpick('hidden');
    expect(spendToken(game, session, 'a', f, w)).toBe('Ann spends or uses a token');
    expect(offers[0]).toMatchObject({ reason: 'Ann spends 1 Ring: Steal $200', quiet: 'Ann spends or uses a token: Steal $200' });
    expect(stepText(session.actionLog!.at(-1)!, true)).toBe('Ann spends or uses a token');
  });

  it('with nowhere for its card, it did nothing: kept', () => {
    const { game, session, f } = lockpick();
    expect(spendToken(game, session, 'a', f, where(session))).toBe('🧪 Potion did nothing, so Ann keeps it (Open its card to confirm this one)');
    expect(n(game, session, 'a', f)).toBe(2);
  });
});

describe('a pile handed over (an RPG screen’s, a 💠 Prize on a tile): pileFits and pileStep', () => {
  it('pileFits: as many as there’s room for, or why none, in the viewer’s words', () => {
    const { game, session, potion, hp, mario } = setup();
    expect(pileFits(game, session, potion, 3, 'a', HOST_VIEWER)).toEqual({ fits: 3 });
    setStat(session, 'a', hp, 8);
    expect(pileFits(game, session, hp, 5, 'a', HOST_VIEWER)).toEqual({ fits: 2 });
    setStat(session, 'a', hp, 10);
    expect(pileFits(game, session, hp, 5, 'a', HOST_VIEWER)).toEqual({ why: 'Ann can’t carry any more HP (at most 10)' });
    expect(pileFits(game, session, hp, 0, 'a', HOST_VIEWER)).toEqual({ fits: 0 });
    setStat(session, 'b', mario, 1);
    expect(pileFits(game, session, mario, 1, 'a', HOST_VIEWER)).toEqual({ why: 'Bob has Mario: not given' });
    mario.audience = 'hidden';
    hp.audience = 'hidden';
    expect(pileFits(game, session, mario, 1, 'a', PANEL_VIEWER)).toEqual({ why: 'a token: not given' });
    expect(pileFits(game, session, hp, 5, 'a', PANEL_VIEWER)).toEqual({ why: 'Ann can’t take more of that' });
  });

  it('pileStep: the tokens and the pile’s own record in one step, with its quiet words and the sound; Undo takes both back', () => {
    const { game, session, tix, ring } = setup();
    const live = newLive();
    pileStep(game, session, 'a', tix, 2, ['2 for Ann'], () => (session.looseEls = { pile: true }), live);
    expect(n(game, session, 'a', tix)).toBe(7);
    expect(session.actionLog).toHaveLength(1);
    expect(session.actionLog![0]).toMatchObject({ text: '2 for Ann' });
    expect('quiet' in session.actionLog![0]).toBe(false);
    expect(JSON.stringify(live)).toContain('pickUp');
    undoAction(session, game);
    expect(n(game, session, 'a', tix)).toBe(5);
    expect(session.looseEls?.pile).toBeUndefined();
    pileStep(game, session, 'a', ring, 1, ['The Ring', 'A token'], () => {});
    expect(stepText(session.actionLog!.at(-1)!, true)).toBe('A token');
    // (A token made up as it's picked up: inside the step, so Undo takes it away too.)
    pileStep(
      game,
      session,
      'b',
      () => makeUpToken(session, 'Rock'),
      1,
      ['Rock'],
      () => {},
    );
    expect(session.madeUp?.map((f) => f.name)).toEqual(['Rock']);
    undoAction(session, game);
    expect(session.madeUp).toBeUndefined();
  });
});

describe('the 🏦 Bank’s give to several players at once (giveMany)', () => {
  it('one step for all of them, and one Undo takes it all back', () => {
    const { game, session, tix } = setup();
    game.players.push({ id: 'c', name: 'Cy', color: '#4363d8' });
    session.players.push({ id: 'c', name: 'Cy', color: '#4363d8', startScore: 0 });
    const steps = session.actionLog?.length ?? 0;
    expect(giveMany(game, session, ['a', 'b', 'c'], tix, 2)).toEqual({ got: ['a', 'b', 'c'], full: [] });
    expect(session.actionLog!.length).toBe(steps + 1);
    expect(session.actionLog!.at(-1)!.text).toBe('🎟 Tickets +2: Ann, Bob and Cy');
    expect(session.actionLog!.at(-1)!.quiet).toBeUndefined();
    expect([n(game, session, 'a', tix), n(game, session, 'b', tix), n(game, session, 'c', tix)]).toEqual([7, 7, 7]);
    undoAction(session, game);
    expect([n(game, session, 'a', tix), n(game, session, 'b', tix), n(game, session, 'c', tix)]).toEqual([5, 5, 5]);
  });

  it('a player at the max is left out and named; nobody with room: no step', () => {
    const { game, session, hp } = setup();
    setStat(session, 'b', hp, 10);
    expect(giveMany(game, session, ['a', 'b'], hp, 1)).toEqual({ got: ['a'], full: ['b'] });
    expect(session.actionLog!.at(-1)!.text).toBe('HP +1: Ann');
    setStat(session, 'a', hp, 10);
    const steps = session.actionLog!.length;
    expect(giveMany(game, session, ['a', 'b'], hp, 1)).toEqual({ got: [], full: ['a', 'b'] });
    expect(session.actionLog!.length).toBe(steps);
  });

  it('one with room for fewer gets what fits, and the step names them', () => {
    const { game, session, hp } = setup();
    setStat(session, 'a', hp, 9);
    setStat(session, 'b', hp, 0);
    expect(giveMany(game, session, ['a', 'b'], hp, 2)).toEqual({ got: ['a', 'b'], full: [] });
    expect(session.actionLog!.at(-1)!.text).toBe('HP +2: Ann and Bob (Ann up to the max)');
    expect([n(game, session, 'a', hp), n(game, session, 'b', hp)]).toEqual([10, 2]);
  });

  it('a 🔒 one’s step says “Tokens changed” in one window; the game’s own token is never given', () => {
    const { game, session, ring } = setup();
    giveMany(game, session, ['a', 'b'], ring, 1);
    expect(stepText(session.actionLog!.at(-1)!, true)).toBe('Tokens changed: Ann and Bob');
    const pot: StatField = { ...newStatField('Pot'), id: 'pot', owner: 'game' };
    game.statFields!.push(pot);
    expect(giveMany(game, session, ['a'], pot, 1).got).toEqual([]);
  });
});

describe('a one of a kind the host gives is never a second one (TOKEN-BANK-SPEC C.4)', () => {
  it('given by hand, its RPG pile and its prize then refuse or ask for anyone else', () => {
    const s = prizeShow();
    // (Not held: ＋ gives it, as the Bank does.)
    expect(giveToken(s.game, s.session, 'a', s.f.mario, 1, HOST_VIEWER)).toBeNull();
    // A pile of it on an RPG screen, picked up by Bob: not given.
    expect(pileFits(s.game, s.session, s.f.mario, 1, 'b', HOST_VIEWER)).toEqual({ why: 'Ann has Mario: not given' });
    // Its prize on the open tile pressed for Cy: asks to move it, never a second one.
    expect(givePrize(s.game, s.session, s.mario, 'c', { viewer: HOST_VIEWER })).toMatchObject({ did: 'ask', from: 'a' });
    // Ann can't hold two.
    expect(giveToken(s.game, s.session, 'a', s.f.mario, 1, HOST_VIEWER)).toBe('Ann’s Mario is already at its max (1)');
    expect(['a', 'b', 'c'].map((id) => tokenCount(s.game, s.session, id, s.f.mario))).toEqual([1, 0, 0]);
  });
});
