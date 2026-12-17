import { describe, expect, it } from 'vitest';
import {
  GAME_OWNER,
  migrateGame,
  newGame,
  newId,
  newRound,
  newTextEl,
  type BoardGameRound,
  type BoardRound,
  type FinalRound,
  type Game,
  type Session,
  type Shop,
  type StatField,
  type WorldState,
} from './model';
import { objectSeen, putItemShown, putShown, setShown as showIt, type Hideable } from './hidden';
import { HOST_VIEWER } from './visibility';
import { tokenCount, wearToken } from './tokens';
import {
  applyScore,
  backToBoard,
  clueMarks,
  ddShowQuestion,
  finalJudge,
  finalNext,
  finalSetWager,
  finalTakeNewcomers,
  finalWagersOk,
  goToRound,
  wagerFromPhone,
  wagerSentBy,
  newSession,
  openClue,
  redo,
  removePlayer,
  reveal,
  unreveal,
  restorePlayer,
  score,
  seatFirst,
  setScore,
  stepOf,
  toggleEvent,
  toggleStep,
  toggleUsed,
  undo,
} from './session';
import { jeopardyGame } from './testgame';
import { addScreenBeside, ensureWorld, mapState, moveTo, newRpgRound, newScreen, newWorld, screenHideable } from './rpg';
import { newBoardGameRound } from './boardgame';
import { addCard, cardSends, sendCards, setPartner } from './partner';
import { wireId } from './sentcards';
import {
  addStat,
  counterName,
  buy,
  clampStat,
  closeClue,
  closedClue,
  copySettingParts,
  forgetGameParts,
  closeWagerTile,
  openWagerTile,
  reopenClue,
  reopenWagerTile,
  lastAction,
  settingParts,
  startStep,
  logged,
  hasWorldRound,
  newStatField,
  playStep,
  redoAction,
  redoFrom,
  type Undone,
  wornTokens,
  wornEmoji,
  wornPlace,
  SLOT_PLACE,
  SCORE_CURRENCY,
  shopCurrency,
  hasToSell,
  sell,
  sellPrice,
  setPicker,
  nextPicker,
  setStat,
  statValue,
  stockLeft,
  stepText,
  undoAction,
  shopCurrencyGone,
  statColor,
  statRangeProblem,
  statRoom,
  statsProblems,
  uniqueStarter,
  shopSells,
  STAT_PRESETS,
  setStatOwner,
  setStatType,
  playerTokens,
  gameFields,
  playerFields,
  statNumber,
  plateThings,
  gamePlates,
  cardFields,
  headlineField,
  barFields,
  onPlatesNow,
  setShown,
} from './toolset';

/** How many of token `id` a player holds. */
const countItem = (game: Game, session: Session, playerId: string, id: string) =>
  tokenCount(
    game,
    session,
    playerId,
    game.statFields!.find((f) => f.id === id)!,
  );

/** Gives a player `n` of token `id`, as the host's ＋ would. */
const give = (game: Game, session: Session, playerId: string, id: string, n = 1) =>
  addStat(
    game,
    session,
    playerId,
    game.statFields!.find((f) => f.id === id)!,
    n,
    'host',
  );

function setup(): { game: Game; session: Session } {
  const game = newGame();
  game.players = [
    { id: 'a', name: 'Ann', color: '#e6194b', stats: {} },
    { id: 'b', name: 'Bob', color: '#3cb44b' },
  ];
  const hp = { ...newStatField('HP'), id: 'hp', start: 10, min: 0, max: 10, display: 'bar' as const };
  const gold = { ...newStatField('Gold'), id: 'gold', start: 5, min: 0, symbol: '🪙' };
  game.statFields = [hp, gold];
  game.players[0].stats = { gold: 20 }; // "Ann starts rich"
  // Tokens held like things: a Potion and a Sword worn in hand.
  game.statFields.push(
    { ...newStatField('Potion'), id: 'potion', min: 0, audience: 'sheet', price: 4 },
    { ...newStatField('Sword'), id: 'sword', min: 0, audience: 'sheet', price: 12, wearable: { slot: 'hand' } },
  );
  return { game, session: newSession(game) };
}

describe('stats', () => {
  it('start from the field, or the player’s own starting value, and stay within min and max', () => {
    const { game, session } = setup();
    const [hp, gold] = game.statFields!;
    expect([statValue(game, session, 'a', gold), statValue(game, session, 'b', gold)]).toEqual([20, 5]);
    expect(addStat(game, session, 'b', hp, -15)).toBe(-10);
    expect(statValue(game, session, 'b', hp)).toBe(0);
    setStat(session, 'b', hp, 99);
    expect(statValue(game, session, 'b', hp)).toBe(10);
    // What a typed value becomes, so the log and the box can say so.
    expect([clampStat(hp, 25), clampStat(gold, -5), clampStat(hp, 'x')]).toEqual([10, 0, 0]);
  });

  it('one already past its min or max moves by a change, never back into range in one jump nor further out', () => {
    const { game, session } = setup();
    const gold = game.statFields![1];
    // "Buy anyway" took Ann's gold below its min (0).
    session.stats = { a: { gold: -2 } };
    expect(addStat(game, session, 'a', gold, -1)).toBe(0);
    expect(statValue(game, session, 'a', gold)).toBe(-2);
    expect(addStat(game, session, 'a', gold, 1)).toBe(1);
    expect(statValue(game, session, 'a', gold)).toBe(-1);
  });

  it('changes nothing at all when already at the limit, even a stat never touched', () => {
    const { game, session } = setup();
    const hp = game.statFields![0];
    // Bob's HP is at its start (10), its max: +3 does nothing, so no undo step and nothing stored.
    logged(session, 'Bob: HP +3', () => expect(addStat(game, session, 'b', hp, 3)).toBe(0));
    expect(session.actionLog ?? []).toHaveLength(0);
    expect(session.stats?.b?.hp).toBeUndefined();
    expect(statValue(game, session, 'b', hp)).toBe(10);
  });
});

describe('tokens held like things', () => {
  it('are counts: given, taken and moved by the count, never below their min nor past their max', () => {
    const { game, session } = setup();
    give(game, session, 'a', 'potion', 2);
    give(game, session, 'a', 'potion', 1);
    give(game, session, 'a', 'sword', 2);
    expect([countItem(game, session, 'a', 'potion'), countItem(game, session, 'a', 'sword')]).toEqual([3, 2]);
    give(game, session, 'a', 'potion', -5);
    expect(countItem(game, session, 'a', 'potion')).toBe(0);
    game.statFields![3].max = 2;
    give(game, session, 'a', 'sword', 5);
    expect(countItem(game, session, 'a', 'sword')).toBe(2);
  });
});

describe('shops', () => {
  const shop = (id: string, pool?: string): Shop => ({
    id,
    name: id,
    currency: 'gold',
    pool,
    stock: [
      { item: 'sword', qty: 1 },
      { item: 'potion', price: 3, qty: null },
    ],
  });

  it('charges the currency, hands over the item and lowers the stock', () => {
    const { game, session } = setup();
    const s = shop('village');
    const r = buy(game, session, s, 'a', 'sword');
    expect(r).toEqual({ ok: true, text: 'Ann bought 1 Sword for 🪙12' });
    expect(statValue(game, session, 'a', game.statFields![1])).toBe(8);
    expect(countItem(game, session, 'a', 'sword')).toBe(1);
    expect(stockLeft(session, s, 'sword')).toBe(0);
    expect(buy(game, session, s, 'a', 'sword')).toEqual({ ok: false, error: 'Sold out' });
    // Unlimited stock, and the shop's own price.
    buy(game, session, s, 'a', 'potion');
    expect(stockLeft(session, s, 'potion')).toBeNull();
    expect(statValue(game, session, 'a', game.statFields![1])).toBe(5);
  });

  it('says when a player is short, and lets the host sell anyway (going negative) or haggle', () => {
    const { game, session } = setup();
    const s = shop('village');
    expect(buy(game, session, s, 'b', 'sword')).toEqual({ ok: false, error: 'Short by 🪙7' });
    expect(buy(game, session, s, 'b', 'sword', { allowShort: true }).ok).toBe(true);
    expect(statValue(game, session, 'b', game.statFields![1])).toBe(-7);
    buy(game, session, shop('other'), 'a', 'sword', { price: 1 });
    expect(statValue(game, session, 'a', game.statFields![1])).toBe(19);
  });

  it('shares stock between shops in the same pool (the Village and the Shadow Realm)', () => {
    const { game, session } = setup();
    const village = shop('village', 'shared');
    const realm = shop('realm', 'shared');
    buy(game, session, village, 'a', 'sword');
    expect(stockLeft(session, realm, 'sword')).toBe(0);
    expect(buy(game, session, realm, 'a', 'sword')).toEqual({ ok: false, error: 'Sold out' });
  });

  it('a pool starts from the stock any of its shops has, even where the shop visited has it unlimited', () => {
    const { game, session } = setup();
    const village = shop('village', 'shared');
    const realm = { ...shop('realm', 'shared'), stock: shop('realm', 'shared').stock.map((e) => ({ ...e, qty: null })) };
    game.shops = [village, realm];
    expect(stockLeft(session, realm, 'sword', game)).toBe(1);
    buy(game, session, realm, 'a', 'sword');
    expect(stockLeft(session, village, 'sword', game)).toBe(0);
  });

  it('buys things back for a share of the price, and restocks them', () => {
    const { game, session } = setup();
    const s = { ...shop('village'), buysBack: { rate: 0.5 } };
    buy(game, session, s, 'a', 'sword');
    expect(sell(game, session, s, 'a', 'sword')).toEqual({ ok: true, text: 'Ann sold 1 Sword for 🪙6' });
    expect(statValue(game, session, 'a', game.statFields![1])).toBe(14);
    expect(countItem(game, session, 'a', 'sword')).toBe(0);
    expect(stockLeft(session, s, 'sword')).toBe(1);
    give(game, session, 'a', 'potion', 1);
    expect(sell(game, session, shop('other'), 'a', 'potion')).toEqual({ ok: false, error: 'other doesn’t buy things back' });
  });
});

describe('action log', () => {
  it('undoes and redoes token and stock changes as single steps', () => {
    const { game, session } = setup();
    const gold = game.statFields![1];
    logged(session, 'Ann finds treasure', () => {
      addStat(game, session, 'a', gold, 100);
      give(game, session, 'a', 'potion', 2);
    });
    expect(session.actionLog).toHaveLength(1);
    logged(session, 'Nothing happens', () => {});
    expect(session.actionLog).toHaveLength(1); // no change, no step
    expect(undoAction(session)?.text).toBe('Ann finds treasure');
    expect(statValue(game, session, 'a', gold)).toBe(20);
    expect(countItem(game, session, 'a', 'potion')).toBe(0);
    expect(redoAction(session)?.text).toBe('Ann finds treasure');
    expect(statValue(game, session, 'a', gold)).toBe(120);
    expect(countItem(game, session, 'a', 'potion')).toBe(2);
    logged(session, 'x', () => addStat(game, session, 'b', gold, 1));
    expect(session.actionRedo).toEqual([]); // a new step clears redo
    expect(newId()).not.toBe(newId());
  });

  it('remembers its round', () => {
    const { game, session } = setup();
    session.currentRound = 2;
    logged(session, 'Bob hurt', () => addStat(game, session, 'b', game.statFields![0], -3));
    expect(lastAction(session, 2)?.text).toBe('Bob hurt');
    expect(lastAction(session, 3)).toBeUndefined(); // "Last:" in another round shows nothing
    expect(lastAction(session)?.text).toBe('Bob hurt'); // but Ctrl+Z still reaches it
  });

  it('↺ Reset buzzers on the open clue is a step: its Undo puts the round of passes back, only on that clue', () => {
    const game = jeopardyGame();
    const session = newSession(game);
    openClue(session, { round: 0, cat: 0, row: 0 }, game);
    const remote = {
      code: 'ABCD',
      hostToken: 't',
      base: 'https://buzz.test',
      buzz: { phase: 'armed' as const, armId: 1, answering: null, lockedOut: ['a'], passAt: 100, clue: '0.0.0', floor: 0 },
    };
    session.remote = remote;
    logged(session, '↺ Reset buzzers', () => {
      remote.buzz = { phase: 'armed', armId: 2, answering: null, lockedOut: [], passAt: 200, clue: '0.0.0', floor: 0 };
    });
    undoAction(session, game);
    expect(remote.buzz.passAt).toBe(100);
    redoAction(session, game);
    expect(remote.buzz.passAt).toBe(200);
    // Another clue open by then: nothing changes there.
    undoAction(session, game);
    remote.buzz = { ...remote.buzz, clue: '0.0.1', passAt: 300 };
    redoAction(session, game);
    expect(remote.buzz.passAt).toBe(300);
  });

  it('a step only play can put back: undone and redone with nothing else changed', () => {
    const { session } = setup();
    session.currentRound = 1;
    session.actionRedo = [{ id: 'x', ts: 1, text: 'old', before: '{}' }];
    const id = playStep(session, 'Countdown stopped: everyone passed', 'clock:q1');
    expect(session.actionLog!.at(-1)).toMatchObject({ id, text: 'Countdown stopped: everyone passed', round: 1 });
    expect(session.actionRedo).toEqual([]);
    const before = JSON.stringify(session.players);
    expect(undoAction(session)?.id).toBe(id);
    expect(redoAction(session)?.id).toBe(id);
    expect(JSON.stringify(session.players)).toBe(before);
    expect(lastAction(session)?.id).toBe(id);
  });

  it('stays small in a long show: never a copy of the score log', () => {
    const { game, session } = setup();
    for (let i = 0; i < 150; i++) applyScore(session, game, ['a'], 100, `Clue ${i}`);
    for (let i = 0; i < 300; i++) logged(session, `Bob finds gold ${i}`, () => addStat(game, session, 'b', game.statFields![1], 1));
    expect(JSON.stringify(session.actionLog).length).toBeLessThan(100_000);
  });

  it('makes a step inside a step part of it: one undo takes back the lot', () => {
    const { game, session } = setup();
    const hp = game.statFields![0];
    setStat(session, 'b', hp, 5);
    give(game, session, 'b', 'potion', 2);
    // A token's Spend: its actions log themselves, then one is spent.
    logged(session, 'Bob spends Potion', () => {
      logged(session, 'HP +3', () => addStat(game, session, 'b', hp, 3));
      applyScore(session, game, ['b'], 100, 'Potion');
      logged(session, 'spent Potion', () => give(game, session, 'b', 'potion', -1));
    });
    expect(session.actionLog).toHaveLength(1);
    const now = () => [statValue(game, session, 'b', hp), countItem(game, session, 'b', 'potion'), score(session, 'b')];
    expect(now()).toEqual([8, 1, 100]);
    undoAction(session);
    expect(now()).toEqual([5, 2, 0]);
    redoAction(session);
    expect(now()).toEqual([8, 1, 100]);
  });

  it('never touches score changes made after a step (undo, or redo after a new award)', () => {
    const { game, session } = setup();
    const hp = game.statFields![0];
    applyScore(session, game, ['a'], 400, 'Clue');
    logged(session, 'Ann hurt', () => addStat(game, session, 'a', hp, -1));
    // The host takes the award back in the score log, then undoes the step.
    toggleStep(session, session.scoreLog[0].batchId!);
    undoAction(session);
    expect([score(session, 'a'), statValue(game, session, 'a', hp)]).toEqual([0, 10]);
    // Undo a step, award points: the award stays, and there's nothing left to redo.
    logged(session, 'Ann hurt', () => addStat(game, session, 'a', hp, -1));
    undoAction(session);
    applyScore(session, game, ['a'], 400, 'Clue');
    expect(redoAction(session)).toBeNull();
    expect([score(session, 'a'), statValue(game, session, 'a', hp)]).toEqual([400, 10]);
    // A score log fix-up after an undo is kept when the step is redone.
    logged(session, 'Ann hurt', () => addStat(game, session, 'a', hp, -1));
    undoAction(session);
    toggleStep(session, session.scoreLog.at(-1)!.batchId!);
    redoAction(session);
    expect([score(session, 'a'), statValue(game, session, 'a', hp)]).toEqual([0, 9]);
  });

  it('puts back older saves’ steps without their copy of the score log', () => {
    const { game, session } = setup();
    setScore(session, 'a', 300);
    const old = { stats: {}, inventories: {}, worlds: {}, boardgames: {}, stock: {}, scoreLog: [], redoStack: [] };
    session.actionLog = [{ id: 'x', ts: 1, text: 'Old step', before: JSON.stringify(old) }];
    setStat(session, 'a', game.statFields![0], 3);
    undoAction(session);
    expect([score(session, 'a'), statValue(game, session, 'a', game.statFields![0])]).toEqual([300, 10]);
  });

  it('leaves what viewers are shown (the map, split view, a zone) as it is', () => {
    const { game, session } = setup();
    const parties = [
      { id: 'p1', name: 'Party 1', members: ['a'] },
      { id: 'p2', name: 'Party 2', members: ['b'] },
    ];
    const st = {
      positions: { a: { map: 'm', screen: 's1', x: 0, y: 0 }, b: { map: 'm', screen: 's1', x: 0, y: 0 } },
      parties,
      active: 'p1',
      knowledge: {},
      objects: {},
      added: {},
      mapShown: false,
    };
    const bs = { positions: {}, order: ['a', 'b'], turn: 0 };
    session.worlds = { w: st };
    session.boardgames = { r: bs };
    logged(session, 'Party east', () => {
      session.worlds!.w.positions.a.screen = 's2';
      session.boardgames!.r.turn = 1;
    });
    // Switched between steps: the map on screen, split view, a zone on screen.
    Object.assign(session.worlds!.w, { mapShown: true, split: true });
    session.boardgames!.r.zoneShown = 'z';
    const shown = () => [session.worlds!.w.mapShown, session.worlds!.w.split, session.boardgames!.r.zoneShown];
    undoAction(session, game);
    expect([session.worlds!.w.positions.a.screen, session.boardgames!.r.turn, ...shown()]).toEqual(['s1', 0, true, true, 'z']);
    redoAction(session, game);
    expect([session.worlds!.w.positions.a.screen, session.boardgames!.r.turn, ...shown()]).toEqual(['s2', 1, true, true, 'z']);
  });

  it('keeps viewers on the party they follow, and turns split view off when one party is left', () => {
    const { game, session } = setup();
    const pos = (screen: string) => ({ map: 'm', screen, x: 0, y: 0 });
    const party = { id: 'p1', name: 'Party', members: ['a', 'b'] };
    session.worlds = {
      w: { positions: { a: pos('s1'), b: pos('s1') }, parties: [party], active: 'p1', knowledge: {}, objects: {}, added: {}, mapShown: false },
    };
    const w = () => session.worlds!.w;
    logged(session, 'Split off Bob', () => {
      w().parties = [
        { ...party, members: ['a'] },
        { id: 'p2', name: 'Party 2', members: ['b'] },
      ];
      w().active = 'p2';
    });
    logged(session, 'Party east', () => (w().positions.b.screen = 's2'));
    // Between steps the host has viewers follow Party 1, and turns split view on.
    Object.assign(w(), { active: 'p1', split: true });
    undoAction(session, game);
    expect([w().positions.b.screen, w().active, w().split]).toEqual(['s1', 'p1', true]);
    undoAction(session, game);
    expect([w().parties.length, w().active, w().split]).toEqual([1, 'p1', false]);
  });

  it('puts split view back on when undoing a Regroup that turned it off', () => {
    const { game, session } = setup();
    const pos = (screen: string) => ({ map: 'm', screen, x: 0, y: 0 });
    const p1 = { id: 'p1', name: 'Party 1', members: ['a'] };
    const p2 = { id: 'p2', name: 'Party 2', members: ['b'] };
    session.worlds = {
      w: { positions: { a: pos('s1'), b: pos('s2') }, parties: [p1, p2], active: 'p1', knowledge: {}, objects: {}, added: {}, mapShown: false, split: true },
    };
    const w = () => session.worlds!.w;
    logged(session, 'Regroup', () => {
      w().parties = [{ ...p1, members: ['a', 'b'] }];
      w().split = false;
    });
    undoAction(session, game);
    expect([w().parties.length, w().split]).toEqual([2, true]);
    redoAction(session, game);
    expect([w().parties.length, w().split]).toEqual([1, false]);
  });

  it('keeps the host’s split view when undoing a step that added a party, with two parties left', () => {
    const { game, session } = setup();
    const pos = (screen: string) => ({ map: 'm', screen, x: 0, y: 0 });
    const p1 = { id: 'p1', name: 'Party 1', members: ['a'] };
    const p2 = { id: 'p2', name: 'Party 2', members: ['b', 'c'] };
    session.worlds = {
      w: {
        positions: { a: pos('s1'), b: pos('s2'), c: pos('s2') },
        parties: [p1, p2],
        active: 'p1',
        knowledge: {},
        objects: {},
        added: {},
        mapShown: false,
        split: false,
      },
    };
    const w = () => session.worlds!.w;
    logged(session, 'Split off Cat', () => (w().parties = [p1, { ...p2, members: ['b'] }, { id: 'p3', name: 'Party 3', members: ['c'] }]));
    // Between steps the host turns split view on, and after Redo off again.
    w().split = true;
    undoAction(session, game);
    expect([w().parties.length, w().split]).toEqual([2, true]);
    redoAction(session, game);
    expect([w().parties.length, w().split]).toEqual([3, true]);
    w().split = false;
    undoAction(session, game);
    expect([w().parties.length, w().split]).toEqual([2, false]);
  });

  it('undoes improvising on the game being played: a new screen, a renamed object, a live edit', () => {
    const { game, session } = setup();
    const world = newWorld('W');
    game.worlds = [world];
    const map = world.maps[0];
    map.cols = 1; // the new screen grows the map
    const start = map.screens[0];
    start.slide.elements.push({ ...newTextEl('Goblin'), name: 'Goblin' });
    logged(session, 'Add a screen', () => addScreenBeside(map, start, 'e', 'Beach'), game);
    expect(map.screens.map((s) => s.name)).toEqual(['Start', 'Beach']);
    logged(session, 'Rename Goblin', () => (start.slide.elements[0].name = 'Goblin King'), game);
    // The live editor: one step for everything done while it's open.
    const done = startStep(session, game);
    start.slide.elements.push(newTextEl('Tree'));
    done('Edit Start');
    expect(session.actionLog!.map((e) => e.text)).toEqual(['Add a screen', 'Rename Goblin', 'Edit Start']);
    undoAction(session, game);
    expect(map.screens[0].slide.elements.map((e) => e.name)).toEqual(['Goblin King']);
    undoAction(session, game);
    expect(map.screens[0].slide.elements[0].name).toBe('Goblin');
    undoAction(session, game);
    expect([map.screens.map((s) => s.name), map.cols]).toEqual([['Start'], 1]);
    redoAction(session, game);
    expect(map.screens.map((s) => s.name)).toEqual(['Start', 'Beach']);
  });
});

describe('Undo and Redo in play (the score log and the action log together)', () => {
  /** Ctrl+Z as Play does it: the newest of the two logs, noting which. */
  function undoLast(session: Session, undone: Undone[]): void {
    const a = lastAction(session);
    const s = session.scoreLog.filter((e) => !e.undone).at(-1);
    if (a && (!s || a.ts >= s.ts)) undone.push({ log: 'action', id: undoAction(session)!.id });
    else undone.push({ log: 'score', id: stepOf(undo(session)[0]) });
  }

  it('redoes back the way the Undos went', () => {
    const { game, session } = setup();
    const hp = game.statFields![0];
    const undone: Undone[] = [];
    applyScore(session, game, ['a'], 100, 'Clue 1');
    logged(session, 'Ann hurt', () => addStat(game, session, 'a', hp, -1));
    session.actionLog!.at(-1)!.ts++; // (steps a millisecond apart, as they are in play)
    // The step goes first, then the award: Redo brings back the award, then the step.
    for (let i = 0; i < 2; i++) undoLast(session, undone);
    expect(redoFrom(session, undone)).toBe('score');
    redo(session);
    expect(redoFrom(session, undone)).toBe('action');
    redoAction(session);
    expect(redoFrom(session, undone)).toBeUndefined();
  });

  it('skips what a change since has made stale', () => {
    const { game, session } = setup();
    const hp = game.statFields![0];
    const undone: Undone[] = [];
    const [first] = applyScore(session, game, ['a'], 100, 'Clue 1');
    logged(session, 'Ann hurt', () => addStat(game, session, 'a', hp, -1));
    session.actionLog!.at(-1)!.ts++;
    applyScore(session, game, ['b'], 200, 'Clue 2');
    session.scoreLog.at(-1)!.ts += 2;
    for (let i = 0; i < 3; i++) undoLast(session, undone);
    // The score log's Restore brings Clue 1 back: next come the step, then Clue 2 (not Clue 1 twice, or Clue 2 first).
    toggleEvent(session, first.id);
    expect(redoFrom(session, undone)).toBe('action');
    redoAction(session);
    expect(redoFrom(session, undone)).toBe('score');
    redo(session);
    expect([score(session, 'a'), score(session, 'b'), statValue(game, session, 'a', hp)]).toEqual([100, 200, 9]);
    // Undo both, then a new step: the undone step can't come back, only the score change.
    undoLast(session, undone);
    undoLast(session, undone);
    logged(session, 'Bob hurt', () => addStat(game, session, 'b', hp, -1));
    expect(redoFrom(session, undone)).toBe('score');
    expect(undone).toEqual([]);
    // A new score change: nothing at all.
    undoLast(session, undone);
    applyScore(session, game, ['a'], 5, 'Oops');
    expect([redoFrom(session, undone), undone.length]).toEqual([undefined, 0]);
  });

  it('takes back a mid-show change in ⚖ Rules, 📺 On stream or a buzzer setting, not the score before it', () => {
    const { game, session } = setup();
    const board = newRound('Round 1');
    game.rounds.push(board);
    // (The editor's copy of the game: an Undo in play reaches it too.)
    const ed = JSON.parse(JSON.stringify(game)) as Game;
    const neg = game.settings.allowNegativeScores;
    game.settings.stream = { coverText: 'Snack break' };
    applyScore(session, game, ['a'], 100, 'Clue 1');
    logged(session, '⚖ Allow negative scores', () => (game.settings.allowNegativeScores = !neg), game);
    logged(session, '📺 Be right back card text', () => (game.settings.stream = { ...game.settings.stream, coverText: 'Pizza' }), game);
    logged(session, '📱 New players from their phone: on', () => (game.settings.phoneJoin = true), game);
    logged(session, '⚖ Who picks next in round 1', () => (board.picker = 'seat'), game);
    // Each change is one step, holding only what it changed.
    expect(session.actionLog!.map((a) => settingParts(a))).toEqual([
      ['setting:allowNegativeScores'],
      ['setting:stream'],
      ['setting:phoneJoin'],
      [`rules:${board.id}`],
    ]);
    session.actionLog!.at(-1)!.ts = Date.now() + 1;
    const undone: Undone[] = [];
    // Ctrl+Z takes the newest back first (a rule, not the score from before it).
    for (let i = 0; i < 4; i++) {
      const a = lastAction(session);
      const s = session.scoreLog.filter((x) => !x.undone).at(-1);
      expect(!!a && (!s || a.ts >= s.ts)).toBe(true);
      undone.push({ log: 'action', id: undoAction(session, game)!.id });
    }
    expect([board.picker, game.settings.phoneJoin, game.settings.stream, game.settings.allowNegativeScores, score(session, 'a')]).toEqual([
      undefined,
      undefined,
      { coverText: 'Snack break' },
      neg,
      100,
    ]);
    // Redo brings them back; the editor's copy takes what a step changed, as the game played has it now.
    for (let i = 0; i < 4; i++) redoAction(session, game);
    expect([board.picker, game.settings.phoneJoin, game.settings.stream?.coverText, game.settings.allowNegativeScores]).toEqual(['seat', true, 'Pizza', !neg]);
    const parts = session.actionLog!.flatMap((a) => settingParts(a));
    expect(copySettingParts(game, ed, parts)).toBe(true);
    expect([(ed.rounds[0] as BoardRound).picker, ed.settings.phoneJoin, ed.settings.stream?.coverText, ed.settings.allowNegativeScores]).toEqual([
      'seat',
      true,
      'Pizza',
      !neg,
    ]);
    expect(copySettingParts(game, ed, parts)).toBe(false);
    // Resumed with the editor's edits: the steps forget them, as they forget the screens and boards.
    forgetGameParts(session);
    expect(session.actionLog!.flatMap((a) => settingParts(a))).toEqual([]);
    // A step that only changed a setting now changes nothing, so it goes: Ctrl+Z never says it undid it.
    expect(session.actionLog).toEqual([]);
    expect(undoAction(session, game)).toBeNull();
    expect(game.settings.allowNegativeScores).toBe(!neg);
  });

  it('after the edits, keeps a step that still puts something back (a token) and drops one that only changed a setting', () => {
    const { game, session } = setup();
    const hp = game.statFields![0];
    logged(session, 'Ann hurt', () => addStat(game, session, 'a', hp, -1), game);
    logged(session, '⚖ Allow negative scores', () => (game.settings.allowNegativeScores = !game.settings.allowNegativeScores), game);
    undoAction(session, game);
    forgetGameParts(session);
    expect(session.actionLog!.map((a) => a.text)).toEqual(['Ann hurt']);
    expect(session.actionRedo).toEqual([]);
  });

  it('puts a setting back as it was: one set to none (null) is not one left out', () => {
    const { game, session } = setup();
    const ed = JSON.parse(JSON.stringify(game)) as Game;
    game.settings.defaultTimerSeconds = null;
    ed.settings.defaultTimerSeconds = null;
    logged(session, '⚖ Default clue countdown: 20 s', () => (game.settings.defaultTimerSeconds = 20), game);
    copySettingParts(game, ed, settingParts(session.actionLog!.at(-1)!));
    expect(ed.settings.defaultTimerSeconds).toBe(20);
    undoAction(session, game);
    expect(game.settings.defaultTimerSeconds).toBeNull();
    expect(copySettingParts(game, ed, settingParts(session.actionLog?.at(-1) ?? session.actionRedo!.at(-1)!))).toBe(true);
    expect(ed.settings.defaultTimerSeconds).toBeNull();
    // One that wasn't set goes again on Undo.
    delete game.settings.wagerFloor;
    logged(session, '⚖ Wagers', () => (game.settings.wagerFloor = 500), game);
    undoAction(session, game);
    expect('wagerFloor' in game.settings).toBe(false);
  });

  it('a step under way that keeps nothing of the game (the Players dialog’s) never takes a setting changed meanwhile', () => {
    const { game, session } = setup();
    const done = startStep(session);
    logged(session, '⚖ Most players: 7', () => (game.settings.maxPlayers = 7), game);
    done('Players');
    expect(session.actionLog!.map((a) => a.text)).toEqual(['⚖ Most players: 7']);
    undoAction(session, game);
    expect(game.settings.maxPlayers).not.toBe(7);
  });

  it('with nothing to go by (after a reload), redoes the action log first', () => {
    const { game, session } = setup();
    applyScore(session, game, ['a'], 100, 'Clue 1');
    logged(session, 'Ann hurt', () => addStat(game, session, 'a', game.statFields![0], -1));
    undoAction(session);
    undo(session);
    expect(redoFrom(session, [])).toBe('action');
  });
});

describe('shops that charge points', () => {
  it('a 🔒 host-only token bought: its words for one window say “a token”, and so do the points in the 📜 log', () => {
    const { game, session } = setup();
    game.statFields!.push({ ...newStatField('Cursed ring'), id: 'ring', min: 0, audience: 'hidden' });
    const shop: Shop = {
      id: 's',
      name: 'Market',
      currency: SCORE_CURRENCY,
      stock: [
        { item: 'ring', price: 300, qty: null },
        { item: 'sword', qty: null },
      ],
    };
    setScore(session, 'a', 500);
    expect(buy(game, session, shop, 'a', 'ring')).toEqual({ ok: true, text: 'Ann bought 1 Cursed ring for $300', quiet: 'Ann bought a token for $300' });
    expect(session.scoreLog.at(-1)).toMatchObject({ reason: 'Bought Cursed ring (Market)', quiet: 'Bought a token (Market)' });
    // (Not a host-only one: one text.)
    expect(buy(game, session, shop, 'a', 'sword', { price: 0 })).toEqual({ ok: true, text: 'Ann bought 1 Sword' });
  });

  it('charge the score when set to, or when set to none, and undo gives both back', () => {
    const { game, session } = setup();
    const shop: Shop = { id: 's', name: 'Market', currency: SCORE_CURRENCY, stock: [{ item: 'sword', price: 300, qty: null }] };
    setScore(session, 'a', 500);
    logged(session, 'buy', () => buy(game, session, shop, 'a', 'sword'));
    expect(score(session, 'a')).toBe(200);
    expect(countItem(game, session, 'a', 'sword')).toBe(1);
    expect(buy(game, session, shop, 'a', 'sword')).toEqual({ ok: false, error: 'Short by $100' });
    // An award after the purchase stays when the purchase is undone and redone.
    applyScore(session, game, ['b'], 50, 'Clue');
    undoAction(session);
    expect([score(session, 'a'), countItem(game, session, 'a', 'sword'), score(session, 'b')]).toEqual([500, 0, 50]);
    expect(session.scoreLog.some((e) => e.reason.startsWith('Bought'))).toBe(false);
    redoAction(session);
    expect([score(session, 'a'), countItem(game, session, 'a', 'sword'), score(session, 'b')]).toEqual([200, 1, 50]);
    // Set to none (no fallback to the first token): points.
    expect(shopCurrency(game, { ...shop, currency: undefined })).toBe('score');
  });
});

describe('worn tokens', () => {
  it('sit where their slot puts them unless placed, and only worn ones are on the avatar (unworn first when one goes)', () => {
    const { game, session } = setup();
    const sword = game.statFields!.find((f) => f.id === 'sword')!;
    expect(wornPlace(sword.wearable!)).toEqual({ ...SLOT_PLACE.hand, rotate: 0, behind: false });
    sword.wearable = { slot: 'hand', x: 0.1, w: 1.2, rotate: 45, behind: true };
    expect(wornPlace(sword.wearable)).toEqual({ x: 0.1, y: SLOT_PLACE.hand.y, w: 1.2, rotate: 45, behind: true });
    give(game, session, 'a', 'sword', 2);
    give(game, session, 'a', 'potion', 1);
    expect(wornTokens(game, session, 'a')).toEqual([]);
    expect(wearToken(game, session, 'a', sword)).toBe(true);
    expect(wornTokens(game, session, 'a').map((d) => d.id)).toEqual(['sword']);
    // Two worn still shows one Sword on the avatar; one taken away goes from the unworn first.
    wearToken(game, session, 'a', sword);
    give(game, session, 'a', 'sword', -1);
    expect(wornTokens(game, session, 'a').map((d) => d.id)).toEqual(['sword']);
    give(game, session, 'a', 'sword', -1);
    expect(wornTokens(game, session, 'a')).toEqual([]);
  });

  it('a 🔒 host-only one worn never shows on the stage (it would name it on stream), only to the host', () => {
    const { game, session } = setup();
    const crown = { ...newStatField('Cursed crown'), id: 'crown', min: 0, audience: 'hidden' as const, wearable: { slot: 'head' as const } };
    game.statFields!.push(crown);
    give(game, session, 'a', 'sword', 1);
    give(game, session, 'a', 'crown', 1);
    wearToken(
      game,
      session,
      'a',
      game.statFields!.find((f) => f.id === 'sword')!,
    );
    wearToken(game, session, 'a', crown);
    expect(wornTokens(game, session, 'a').map((d) => d.id)).toEqual(['sword']);
    expect(wornTokens(game, session, 'a', HOST_VIEWER).map((d) => d.id)).toEqual(['sword', 'crown']);
  });
});

describe('the host’s own choices', () => {
  function show() {
    const game = jeopardyGame();
    game.players = [
      { id: 'a', name: 'Ann', color: '#e6194b' },
      { id: 'b', name: 'Bob', color: '#3cb44b' },
    ];
    return { game, session: newSession(game) };
  }

  it('puts a tile marked played back, and leaves the tiles closed since alone', () => {
    const { game, session } = show();
    const tile = (cat: number) => (game.rounds[0] as BoardRound).categories[cat].clues[0].id;
    logged(session, 'Memes $200 marked as played', () => toggleUsed(session, tile(0)));
    // Played the usual way: back to the board marks it used, no step.
    openClue(session, { round: 0, cat: 1, row: 0 }, game);
    backToBoard(session, game);
    expect(Object.keys(session.used).sort()).toEqual([tile(0), tile(1)].sort());
    undoAction(session);
    expect(Object.keys(session.used)).toEqual([tile(1)]);
    redoAction(session);
    expect(session.used[tile(0)]).toBe(true);
    // Marked as played, it's the last one changed; its Undo names the one before again.
    logged(session, 'Memes $200 marked as played', () => toggleUsed(session, tile(2)));
    expect(session.lastClosed).toBe(tile(2));
    undoAction(session);
    expect(session.lastClosed).toBe(tile(1));
    // Reopening the tile just closed, then undoing that, closes it again.
    logged(session, 'back on the board', () => toggleUsed(session, tile(1)));
    expect([session.used[tile(1)], session.lastClosed]).toEqual([undefined, null]);
    undoAction(session);
    expect(session.used[tile(1)]).toBe(true);
  });

  it('puts back the picker, co-winners and the roll-off’s winner', () => {
    const { session } = show();
    setPicker(session, 'b', ' (roll-off)');
    setPicker(session, 'b'); // no change, no step
    setPicker(session, undefined);
    logged(session, 'Co-winners declared', () => (session.coWinners = true));
    logged(session, 'Ann won the roll-off', () => (session.rollOffWinner = 'a'));
    expect(session.actionLog!.map((e) => e.text)).toEqual(['Bob picks next (roll-off)', 'No picker', 'Co-winners declared', 'Ann won the roll-off']);
    undoAction(session);
    undoAction(session);
    expect([session.rollOffWinner, session.coWinners, session.currentPickerId]).toEqual([undefined, undefined, undefined]);
    undoAction(session);
    expect(session.currentPickerId).toBe('b');
    undoAction(session);
    expect(session.currentPickerId).toBeUndefined();
  });

  it('puts back who plays a Final, its reveal order and wagers, never its results', () => {
    const { game, session } = show();
    applyScore(session, game, ['a'], 300, 'x');
    applyScore(session, game, ['b'], 200, 'x');
    goToRound(session, game, 1);
    const f = session.final!;
    logged(session, 'Bob sits out', () => ((f.players = ['a']), (f.order = ['a'])));
    logged(session, 'Bob plays', () => ((f.players = ['a', 'b']), (f.order = ['a', 'b'])));
    logged(session, 'Reveal order', () => (f.order = ['b', 'a']));
    const wager = startStep(session);
    f.wagers.a = 3;
    f.wagers.a = 30;
    wager('Ann’s wager: $30');
    for (let i = 0; i < 3; i++) finalNext(session, game);
    finalJudge(session, game, 'a', true);
    // Undo of the wager (taken straight from the action log here) leaves the judgment and its points alone.
    undoAction(session);
    expect([f.wagers.a, f.results.a, score(session, 'a')]).toEqual([undefined, 'right', 330]);
    undoAction(session);
    undoAction(session);
    expect([f.players, f.order]).toEqual([['a'], ['a']]);
    // After the game moved on, a step still finds its Final.
    goToRound(session, game, 2);
    undoAction(session);
    expect(session.final!.players).toEqual(['a', 'b']);
  });

  it('a step under way never takes back one logged meanwhile (a phone wager while a dialog is open)', () => {
    const { game, session } = show();
    applyScore(session, game, ['a', 'b'], 300, 'x');
    goToRound(session, game, 1);
    const f = session.final!;
    const long = startStep(session);
    logged(session, 'Bob’s wager (from their phone)', () => (f.wagers.b = 500));
    f.wagers.a = 300;
    long('Ann’s wager: $300');
    undoAction(session);
    expect([f.wagers.a, f.wagers.b]).toEqual([undefined, 500]);
  });

  it('puts back where a Final wager came from: a phone’s, then the host’s change', () => {
    const { game, session } = show();
    applyScore(session, game, ['a', 'b'], 300, 'x');
    goToRound(session, game, 1);
    const f = session.final!;
    logged(session, 'Ann’s wager (from Al’s phone)', () => finalSetWager(session, 'a', 200, 'phone', 'Al'));
    logged(session, 'Ann’s wager (from their phone) → $100', () => finalSetWager(session, 'a', 100));
    expect([f.wagers.a, wagerFromPhone(f, 'a'), wagerSentBy(f, 'a')]).toEqual([100, false, '']);
    undoAction(session);
    expect([f.wagers.a, wagerFromPhone(f, 'a'), wagerSentBy(f, 'a')]).toEqual([200, true, 'Al']);
    undoAction(session);
    expect([f.wagers.a, wagerFromPhone(f, 'a')]).toEqual([undefined, false]);
  });

  it('a player an Undo brings back from before the Final stays out of it, so a Redo leaves no wager it waits on', () => {
    const { game, session } = show();
    // (Wagers up to their score only: the players at $0 get a 0 filled in, so only a missing player's wager could wait.)
    game.settings.wagerFloor = 0;
    session.players.push({ id: 'c', name: 'Cat', color: '#4363d8', startScore: 0 });
    applyScore(session, game, ['c'], 500, 'x');
    logged(session, 'Removed Cat', () => removePlayer(session, 'c'));
    goToRound(session, game, 1);
    const round = game.rounds[1] as FinalRound;
    const f = session.final!;
    expect(f.players).toEqual(['a', 'b']);
    // Ctrl+Z on the wager screen: Cat is back in the game; the round's catch-up after it adds nobody to the Final.
    undoAction(session, game);
    finalTakeNewcomers(session, game, round, []);
    expect([session.players.map((p) => p.id), f.players]).toEqual([
      ['a', 'b', 'c'],
      ['a', 'b'],
    ]);
    // Ctrl+Shift+Z: out again, and the Final waits on nobody's wager but its players'.
    redoAction(session, game);
    expect([session.players.map((p) => p.id), f.players, f.order]).toEqual([
      ['a', 'b'],
      ['a', 'b'],
      ['a', 'b'],
    ]);
    expect(finalWagersOk(session, game)).toBe(true);
    // One added on the wager screen comes in with the step that adds them: its Undo takes them out of both, its Redo back.
    logged(session, 'Added Dee', () => {
      session.players.push({ id: 'd', name: 'Dee', color: '#f58231', startScore: 0 });
      finalTakeNewcomers(session, game, round, ['d']);
    });
    expect([f.players, f.wagers.d]).toEqual([['a', 'b', 'd'], 0]);
    undoAction(session, game);
    expect([session.players.map((p) => p.id), session.final!.players, session.final!.order]).toEqual([
      ['a', 'b'],
      ['a', 'b'],
      ['a', 'b'],
    ]);
    redoAction(session, game);
    expect([session.players.map((p) => p.id), session.final!.players]).toEqual([
      ['a', 'b', 'd'],
      ['a', 'b', 'd'],
    ]);
  });

  it('puts back the players: a rename, a new player, one removed and restored', () => {
    const { game, session } = show();
    applyScore(session, game, ['a'], 300, 'x');
    const step = (text: string, change: () => void) => logged(session, text, change);
    step('Renamed Ann to Alice', () => (session.players[0].name = 'Alice'));
    step('Added Cat', () => session.players.push({ id: 'c', name: 'Cat', color: '#00f', startScore: 0 }));
    step('Removed Bob', () => removePlayer(session, 'b'));
    step('Restored Bob', () => restorePlayer(session, 'b'));
    expect(session.players.map((p) => p.name)).toEqual(['Alice', 'Cat', 'Bob']);
    undoAction(session);
    expect([session.players.map((p) => p.name), session.removedPlayers?.map((p) => p.name)]).toEqual([['Alice', 'Cat'], ['Bob']]);
    undoAction(session);
    undoAction(session);
    undoAction(session);
    expect([session.players.map((p) => p.name), session.removedPlayers ?? []]).toEqual([['Ann', 'Bob'], []]);
    expect(score(session, 'a')).toBe(300);
    redoAction(session);
    expect(session.players[0].name).toBe('Alice');
  });

  it('gives a player taken out mid-clue their part back on Undo: the Daily Double’s player, the partner clue’s pair', () => {
    const { game, session } = show();
    session.players.push({ id: 'c', name: 'Cat', color: '#4363d8', startScore: 0 });
    const board = game.rounds[0] as BoardRound;
    board.categories[0].clues[0].type = 'dailyDouble';
    openClue(session, { round: 0, cat: 0, row: 0 }, game);
    ddShowQuestion(session, game, 'b', 300);
    logged(session, 'Removed Bob', () => removePlayer(session, 'b'));
    expect(session.dd?.playerId).toBeUndefined();
    undoAction(session, game);
    expect([session.dd?.playerId, session.dd?.wager, session.dd?.stage]).toEqual(['b', 300, 'question']);
    redoAction(session, game);
    expect(session.dd?.playerId).toBeUndefined();
    undoAction(session, game);
    // A partner clue, Ann's, with Bob chosen and its question up: Bob out sends it back to PARTNER UP! with Cat.
    backToBoard(session, game);
    board.categories[0].clues[1].type = 'partner';
    session.currentPickerId = 'a';
    openClue(session, { round: 0, cat: 0, row: 1 }, game);
    const pt = session.partner!;
    Object.assign(pt, { partnerId: 'b', how: 'host', stage: 'live' });
    logged(session, 'Removed Bob', () => removePlayer(session, 'b'));
    expect([pt.pickerId, pt.partnerId, pt.how, pt.stage]).toEqual(['a', 'c', 'only', 'pick']);
    undoAction(session, game);
    expect([pt.pickerId, pt.partnerId, pt.how, pt.stage]).toEqual(['a', 'b', 'host', 'live']);
    // (Never onto another clue opened since.)
    logged(session, 'Removed Bob', () => removePlayer(session, 'b'));
    backToBoard(session, game);
    board.categories[0].clues[2].type = 'partner';
    openClue(session, { round: 0, cat: 0, row: 2 }, game);
    const other = { ...session.partner! };
    undoAction(session, game);
    expect(session.partner).toEqual(other);
  });
});

describe('a stat’s color', () => {
  it('is the one viewers see on the stats strip: its own, else red for a bar or hearts, else white', () => {
    const power = STAT_PRESETS.find((p) => p.label.includes('Power'))!.make();
    const hearts = { ...newStatField('Lives'), max: 3, display: 'hearts' as const };
    const bar = { ...newStatField('Stamina'), max: 5, display: 'bar' as const };
    // (A bar with no max shows as a number.)
    const noMax = { ...newStatField('Stamina'), display: 'bar' as const };
    expect([power, hearts, bar, noMax, STAT_PRESETS[1].make()].map(statColor)).toEqual(['#ffffff', '#e6194b', '#e6194b', '#ffffff', '#ffcc00']);
  });
});

describe('selling', () => {
  it('sells one of the token, an unworn one first', () => {
    const { game, session } = setup();
    const s: Shop = { id: 'v', name: 'Village', currency: 'gold', stock: [], buysBack: { rate: 0.5 } };
    const sword = game.statFields!.find((f) => f.id === 'sword')!;
    give(game, session, 'a', 'sword', 2);
    wearToken(game, session, 'a', sword);
    expect(sell(game, session, s, 'a', 'sword')).toEqual({ ok: true, text: 'Ann sold 1 Sword for 🪙6' });
    expect(countItem(game, session, 'a', 'sword')).toBe(1);
    expect(wornTokens(game, session, 'a').map((d) => d.id)).toEqual(['sword']);
    expect(sell(game, session, s, 'a', 'sword').ok).toBe(true);
    expect(sell(game, session, s, 'a', 'sword')).toEqual({ ok: false, error: 'They don’t have that any more' });
  });

  it('pays no more than fits under the charged token’s max: at the max, the token is kept', () => {
    const { game, session } = setup();
    const gold = game.statFields![1];
    gold.max = 50;
    const s: Shop = { id: 'v', name: 'Village', currency: 'gold', stock: [], buysBack: { rate: 0.5 } };
    give(game, session, 'a', 'potion', 1);
    setStat(session, 'a', gold, 50);
    expect(sell(game, session, s, 'a', 'potion')).toEqual({ ok: false, error: 'Ann can’t carry 🪙2 more Gold (at most 🪙50)' });
    expect([countItem(game, session, 'a', 'potion'), statValue(game, session, 'a', gold)]).toEqual([1, 50]);
    setStat(session, 'a', gold, 48);
    expect(sell(game, session, s, 'a', 'potion').ok).toBe(true);
    expect([countItem(game, session, 'a', 'potion'), statValue(game, session, 'a', gold)]).toEqual([0, 50]);
  });

  it('doesn’t buy host-only tokens, ones with no price, or the one it charges', () => {
    const { game, session } = setup();
    game.statFields!.push(
      { ...newStatField('Secret Key'), id: 'key', min: 0, audience: 'hidden', price: 10 },
      { ...newStatField('Rock'), id: 'rock', min: 0, audience: 'sheet' },
    );
    const s: Shop = { id: 'v', name: 'Village', currency: 'gold', stock: [], buysBack: { rate: 0.5 } };
    expect(sellPrice(game, s, 'key')).toBeNull();
    expect(sellPrice(game, s, 'rock')).toBeNull();
    expect(sellPrice(game, s, 'gold')).toBeNull();
    expect(sellPrice(game, s, 'potion')).toBe(2);
    give(game, session, 'a', 'key', 1);
    expect(sell(game, session, s, 'a', 'key')).toEqual({ ok: false, error: 'Village doesn’t buy Secret Key' });
  });

  it('never sells one below its min: no pay and no stock for one they keep', () => {
    const { game, session } = setup();
    game.statFields!.push({ ...newStatField('Gem'), id: 'gem', min: 1, start: 1, audience: 'sheet', price: 4 });
    const gem = game.statFields!.at(-1)!;
    const gold = game.statFields!.find((f) => f.id === 'gold')!;
    const s: Shop = { id: 'v', name: 'Village', currency: 'gold', stock: [{ item: 'gem', qty: 0 }], buysBack: { rate: 1 } };
    expect(hasToSell(game, session, 'a', gem)).toBe(false);
    const gold0 = statValue(game, session, 'a', gold);
    expect(sell(game, session, s, 'a', 'gem')).toEqual({ ok: false, error: 'They don’t have that any more' });
    expect([statValue(game, session, 'a', gem), statValue(game, session, 'a', gold), stockLeft(session, s, 'gem', game)]).toEqual([1, gold0, 0]);
    setStat(session, 'a', gem, 2);
    expect(hasToSell(game, session, 'a', gem)).toBe(true);
    expect(sell(game, session, s, 'a', 'gem').ok).toBe(true);
    expect([statValue(game, session, 'a', gem), stockLeft(session, s, 'gem', game)]).toEqual([1, 1]);
    // No min: any one they have.
    delete gem.min;
    expect(hasToSell(game, session, 'a', gem)).toBe(true);
  });
});

describe('limits the editor and the host can trip over', () => {
  it('knows how much a stat can still go up (converting score to a currency only converts that much)', () => {
    const { game, session } = setup();
    const [hp, gold] = game.statFields!;
    addStat(game, session, 'b', hp, -4);
    expect([statRoom(game, session, 'b', hp), statRoom(game, session, 'b', gold)]).toEqual([4, Infinity]);
    setStat(session, 'b', hp, 10);
    expect(statRoom(game, session, 'b', hp)).toBe(0);
  });

  it('says when a stat’s Start, Min and Max don’t add up, on the checklist too', () => {
    const { game } = setup();
    const [hp, gold] = game.statFields!;
    expect(statRangeProblem(hp)).toBeNull();
    hp.min = 12;
    expect(statRangeProblem(hp)).toBe('Min (12) is more than Max (10)');
    hp.min = 0;
    hp.start = 15;
    expect(statRangeProblem(hp)).toMatch(/^Start \(15\) is above Max \(10\)/);
    gold.start = -1;
    expect(statRangeProblem(gold)).toMatch(/^Start \(-1\) is below Min \(0\)/);
    expect(statsProblems(game).map((p) => [p.text.split(':')[0], p.tab, p.level])).toEqual([
      ['Token “HP”', 'stats', 'warn'],
      ['Token “Gold”', 'stats', 'warn'],
    ]);
  });

  it('a 🔒 token’s checklist lines have words for one window that never name it nor who starts with it', () => {
    const { game } = setup();
    const mario: StatField = { ...newStatField('Mario'), id: 'mario', min: 0, max: 1, unique: true, audience: 'hidden', start: 0 };
    const doom: StatField = { ...newStatField('Doom'), id: 'doom', min: 5, max: 1, audience: 'holder' };
    game.statFields!.push(mario, doom);
    game.players[0].stats = { ...game.players[0].stats, mario: 1 };
    game.players[1].stats = { mario: 1 };
    game.shops = [{ id: 's', name: 'Booth', currency: 'doom', stock: [{ item: 'potion', price: 1, qty: null }] }];
    doom.owner = 'game';
    const lines = statsProblems(game);
    const quiet = lines.map((p) => p.quiet?.text ?? p.text);
    expect(lines.map((p) => p.text).join(' ')).toMatch(/Mario.*Ann/);
    expect(quiet.join(' ')).not.toMatch(/Mario|Doom|Ann|Bob/);
    // (Nor its numbers, nor that it's one of a kind: one line for whatever is wrong.)
    expect(quiet.join(' ')).not.toMatch(/one of a kind|Min|Max|Start|[0-9] players/);
    expect(quiet.filter((t) => t.startsWith('🔒 Token 1'))).toEqual(['🔒 Token 1: check its settings']);
    expect(quiet.filter((t) => t.startsWith('🔒 Token 2'))).toEqual(['🔒 Token 2: check its settings']);
    expect(quiet).toContain('Shop “Booth” charged a 🔒 token (it charges points now): pick what it charges');
    // (One viewers see keeps its words.)
    mario.audience = 'sheet';
    expect(statsProblems(game).find((p) => p.text.includes('Mario'))?.quiet).toBeUndefined();
  });

  it('says when a shop sells nothing yet (in play it’s left out of 🛒 Shop…)', () => {
    const { game } = setup();
    game.statFields!.push({ ...newStatField('Mario'), id: 'mario', min: 0, max: 1, unique: true, audience: 'sheet' });
    const shop: Shop = { id: 's', name: 'Ticket booth', currency: 'gold', stock: [] };
    game.shops = [shop];
    expect(shopSells(game, shop)).toBe(false);
    expect(statsProblems(game).map((p) => p.text)).toEqual(['Shop “Ticket booth” sells nothing yet']);
    shop.stock.push({ item: 'mario', price: 1, qty: null });
    expect(shopSells(game, shop)).toBe(true);
    expect(statsProblems(game)).toEqual([]);
    // (Never the token it charges.)
    shop.stock = [{ item: 'gold', price: 1, qty: null }];
    expect(shopSells(game, shop)).toBe(false);
  });

  it('says when a shop charges a token that was deleted (it charges points until one is picked)', () => {
    const { game } = setup();
    const shop: Shop = { id: 's', name: 'Village', currency: 'gold', stock: [] };
    game.shops = [shop];
    expect(shopCurrencyGone(game, shop)).toBe(false);
    game.statFields = game.statFields!.filter((f) => f.id !== 'gold');
    expect(shopCurrencyGone(game, shop)).toBe(true);
    expect(shopCurrency(game, shop)).toBe('score');
    expect(statsProblems(game).map((p) => p.text)).toEqual([
      'Shop “Village” charged a deleted token (it charges points now): pick what it charges',
      'Shop “Village” sells nothing yet',
    ]);
    // A stat that's no longer a number can't be charged either.
    const gold = { ...newStatField('Coins'), id: 'coins', type: 'text' as const };
    game.statFields = [...(game.statFields ?? []), gold];
    game.shops![0].currency = 'coins';
    expect(shopCurrencyGone(game, game.shops![0])).toBe(true);
    expect(statsProblems(game).map((p) => p.text)).toContain(
      "Shop “Village” charged “Coins”, which isn't a token now (it charges points now): pick what it charges",
    );
    shop.currency = SCORE_CURRENCY;
    expect(shopCurrencyGone(game, shop)).toBe(false);
  });
});

describe('closing a clue (▦ Done ▶ board) is a step', () => {
  function show() {
    const game = jeopardyGame();
    game.players = [
      { id: 'a', name: 'Ann', color: '#e6194b' },
      { id: 'b', name: 'Bob', color: '#3cb44b' },
    ];
    const session = newSession(game);
    const board = game.rounds[0] as BoardRound;
    const id = (cat: number, row = 0) => board.categories[cat].clues[row].id;
    return { game, session, board, id };
  }

  it('Ctrl+Z opens it again as it was: its marks still its own, so judging again switches them, never stacks', () => {
    const { game, session, id } = show();
    openClue(session, { round: 0, cat: 0, row: 0 }, game);
    const at = session.clueAt;
    applyScore(session, game, ['a'], -200, 'x', id(0));
    session.revealed = true;
    expect(closeClue(session, game)).toBe(id(0));
    expect([session.phase, session.used[id(0)], session.lastClosed]).toEqual(['board', true, id(0)]);
    expect(lastAction(session)?.text).toMatch(/ closed$/);
    undoAction(session, game);
    expect([session.phase, session.currentClue, session.revealed, session.clueAt, session.used[id(0)]]).toEqual([
      'clue',
      { round: 0, cat: 0, row: 0 },
      true,
      at,
      undefined,
    ]);
    // (Ann's ✘ is still a mark on this play of it.)
    expect(clueMarks(session, id(0), session.clueAt)).toEqual({ a: { right: false, delta: -200 } });
    redoAction(session, game);
    expect([session.phase, session.used[id(0)], session.lastClosed]).toEqual(['board', true, id(0)]);
    undoAction(session, game);
    expect([session.phase, session.clueAt]).toEqual(['clue', at]);
  });

  it('on a tile whose value is hidden in play, “closed” and “opened again” keep quiet words for one window, logged while it shows too', () => {
    const { game, session, board, id } = show();
    const clue = board.categories[0].clues[0];
    board.categories[0].title = 'Memes';
    Object.assign(clue, { value: 777, hideValue: true });
    const last = () => [false, true].map((hide) => stepText(session.actionLog!.at(-1)!, hide));
    openClue(session, { round: 0, cat: 0, row: 0 }, game);
    // (Its value shows: points count for it.)
    applyScore(session, game, ['a'], 777, 'x', id(0));
    closeClue(session, game);
    expect(last()).toEqual(['Memes $777 closed', 'Memes ? (row 1) closed']);
    expect(reopenClue(session, game, id(0))).toBe(true);
    expect(last()).toEqual(['Memes $777 opened again', 'Memes ? (row 1) opened again']);
    // (A 💰 wager tile's own two, as a tile's; and one not ticked has one text.)
    const other = board.categories[1].clues[0];
    board.categories[1].title = 'Pets';
    Object.assign(other, { value: 888, hideValue: true, wager: true, tileFace: { text: 'Mystery' } });
    closeClue(session, game);
    openWagerTile(session, game, { round: 0, cat: 1, row: 0 });
    closeWagerTile(session, game);
    expect(last()).toEqual(['Pets $888 closed', 'Pets Mystery closed']);
    expect(reopenWagerTile(session, game, other.id)).toBe(true);
    expect(last()).toEqual(['Pets $888 opened again', 'Pets Mystery opened again']);
    other.hideValue = undefined;
    closeWagerTile(session, game);
    expect(last()).toEqual(['Pets $888 closed', 'Pets $888 closed']);
  });

  it('puts back a Daily Double’s wager, a partner clue and the phone buzzers', () => {
    const { game, session, board } = show();
    board.categories[0].clues[0].type = 'dailyDouble';
    openClue(session, { round: 0, cat: 0, row: 0 }, game);
    ddShowQuestion(session, game, 'b', 300);
    closeClue(session, game);
    undoAction(session, game);
    expect([session.dd?.stage, session.dd?.playerId, session.dd?.wager]).toEqual(['question', 'b', 300]);
    closeClue(session, game);
    board.categories[0].clues[1].type = 'partner';
    session.currentPickerId = 'a';
    session.remote = { code: 'ABCD', hostToken: 't', base: 'x' };
    openClue(session, { round: 0, cat: 0, row: 1 }, game);
    Object.assign(session.partner!, { partnerId: 'b', how: 'host', stage: 'live' });
    const pair = { ...session.partner! };
    const buzz = { phase: 'answering' as const, armId: 3, answering: 'a', lockedOut: ['b'], clue: '0.0.1', floor: 2 };
    session.remote.buzz = { ...buzz } as typeof session.remote.buzz;
    closeClue(session, game);
    // (Play puts the buzzers away once the clue closes.)
    delete session.remote.buzz;
    undoAction(session, game);
    expect(session.partner).toEqual(pair);
    expect(session.remote.buzz).toEqual(buzz);
  });

  it('🤝 a partner clue’s sends: Ctrl+Z of ▦ Done brings them back under the same ids, Ctrl+Y takes them off; ↶ Reopen too', () => {
    const { game, session, board } = show();
    const clue = board.categories[0].clues[1];
    clue.type = 'partner';
    if (!clue.cards?.length) addCard(clue);
    const card = clue.cards![0];
    session.currentPickerId = 'a';
    openClue(session, { round: 0, cat: 0, row: 1 }, game);
    setPartner(session, session.partner!, 'b', 'host');
    // A card out with 🤫 Send a card… stays as it is through all this (it lasts until taken back).
    session.cards = [{ id: 'q', at: 1, label: 'Card 1', to: [{ seat: 'b' }], content: { slide: { background: {}, elements: [] } }, hash: 'h', until: 'host' }];
    session.lastCard = 1;
    sendCards(session, session.partner!, [card], 1000);
    const ids = () => (session.cards ?? []).map(wireId);
    const sent = ids();
    expect(sent).toEqual(['sc:q:1', `pc:${clue.id}:${card.id}:1000`]);
    closeClue(session, game);
    expect(ids()).toEqual(['sc:q:1']);
    undoAction(session, game);
    expect(ids()).toEqual(sent);
    expect(cardSends(session, session.partner!, card.id)).toHaveLength(1);
    redoAction(session, game);
    expect(ids()).toEqual(['sc:q:1']);
    // Undo, then Undo's Redo's Undo again: never doubled.
    undoAction(session, game);
    redoAction(session, game);
    undoAction(session, game);
    expect(ids()).toEqual(sent);
    closeClue(session, game);
    expect(reopenClue(session, game, clue.id)).toBe(true);
    expect(ids()).toEqual(sent);
    // Opened afresh (put back on the board and picked again), it has sent nothing.
    backToBoard(session, game, { markUsed: false });
    openClue(session, { round: 0, cat: 0, row: 1 }, game);
    expect(ids()).toEqual(['sc:q:1']);
  });

  it('an Undo over another clue opened since only puts the tile back; Put back (keep tile) is no step', () => {
    const { game, session, id } = show();
    openClue(session, { round: 0, cat: 0, row: 0 }, game);
    closeClue(session, game);
    const steps = session.actionLog!.length;
    openClue(session, { round: 0, cat: 1, row: 0 }, game);
    backToBoard(session, game, { markUsed: false });
    expect(session.actionLog!.length).toBe(steps);
    openClue(session, { round: 0, cat: 1, row: 0 }, game);
    undoAction(session, game);
    expect([session.currentClue, session.used[id(0)]]).toEqual([{ round: 0, cat: 1, row: 0 }, undefined]);
  });

  it('↶ Reopen opens the last clue closed again as it was, as a step, only while no other tile opened since', () => {
    const { game, session, id } = show();
    openClue(session, { round: 0, cat: 0, row: 0 }, game);
    const at = session.clueAt;
    applyScore(session, game, ['a'], 200, 'x', id(0));
    closeClue(session, game);
    setPicker(session, 'b');
    expect(closedClue(session, id(0))?.clue.clueAt).toBe(at);
    expect(reopenClue(session, game, id(0))).toBe(true);
    expect([session.phase, session.clueAt, session.used[id(0)], session.currentPickerId]).toEqual(['clue', at, undefined, 'b']);
    expect(lastAction(session)?.text).toMatch(/ opened again$/);
    // Its Undo closes it again, its Redo opens it again.
    undoAction(session, game);
    expect([session.phase, session.used[id(0)], session.lastClosed]).toEqual(['board', true, id(0)]);
    redoAction(session, game);
    expect([session.phase, session.clueAt]).toEqual(['clue', at]);
    closeClue(session, game);
    // Another tile opened since (and put back): ↶ Reopen only puts this one back on the board. (Its own time, even in the
    // same millisecond.)
    openClue(session, { round: 0, cat: 1, row: 0 }, game);
    session.openedAt = at! + 1;
    backToBoard(session, game, { markUsed: false });
    expect(closedClue(session, id(0))).toBeNull();
    expect(reopenClue(session, game, id(0))).toBe(false);
  });

  it('↶ Reopen never brings back an old play once its tile was put back on the board or marked as played since', () => {
    const { game, session, id } = show();
    openClue(session, { round: 0, cat: 0, row: 0 }, game);
    session.revealed = true;
    closeClue(session, game);
    // Put back (a fresh play), then ✓ Mark as played without opening it.
    logged(session, 'back on the board', () => toggleUsed(session, id(0)));
    logged(session, 'marked as played', () => toggleUsed(session, id(0)));
    expect(session.lastClosed).toBe(id(0));
    expect(closedClue(session, id(0))).toBeNull();
    expect(reopenClue(session, game, id(0))).toBe(false);
    expect(session.phase).toBe('board');
    // Undoing those two steps brings the close back as the newest change to the tile: ↶ Reopen opens it as it was again.
    undoAction(session, game);
    undoAction(session, game);
    expect(closedClue(session, id(0))?.clue.revealed).toBe(true);
  });
});

describe('Forge Phase 1: the answers wall and game counters in the steps', () => {
  function show() {
    const game = jeopardyGame();
    game.players = [{ id: 'a', name: 'Ann', color: '#e6194b' }];
    return { game, session: newSession(game) };
  }

  it('📺 Show their answers is one step: Undo takes the wall down, Redo puts it back', () => {
    const { game, session } = show();
    logged(session, 'Answers on stage', () => (session.answerWall = { clue: 'c1', names: true }), game);
    expect(session.answerWall).toEqual({ clue: 'c1', names: true });
    undoAction(session, game);
    expect(session.answerWall).toBeUndefined();
    redoAction(session, game);
    expect(session.answerWall).toEqual({ clue: 'c1', names: true });
    logged(session, 'Answers off stage', () => (session.answerWall = null), game);
    undoAction(session, game);
    expect(session.answerWall).toEqual({ clue: 'c1', names: true });
  });

  it('the wall goes with its clue: a new clue, the answer hidden again and the clue closing take it down', () => {
    const { game, session } = show();
    const ref = { round: 0, cat: 0, row: 0 };
    const up = () => {
      openClue(session, ref, game);
      reveal(session);
      logged(session, 'Answers on stage', () => (session.answerWall = { clue: 'x' }), game);
    };
    up();
    unreveal(session);
    expect(session.answerWall).toBeFalsy();
    up();
    openClue(session, { round: 0, cat: 1, row: 0 }, game);
    expect(session.answerWall).toBeFalsy();
    up();
    // Closing the clue is a step that takes it down: its Undo opens the clue again with the wall up.
    closeClue(session, game);
    expect(session.answerWall).toBeFalsy();
    undoAction(session, game);
    expect(session.answerWall).toEqual({ clue: 'x' });
  });

  it('a step saved before the wall existed leaves it as it is', () => {
    const { game, session } = show();
    logged(session, 'Co-winners declared', () => (session.coWinners = true), game);
    const step = session.actionLog!.at(-1)!;
    const before = JSON.parse(step.before);
    delete before.answerWall;
    step.before = JSON.stringify(before);
    session.answerWall = { clue: 'c1' };
    undoAction(session, game);
    expect([session.coWinners, session.answerWall]).toEqual([undefined, { clue: 'c1' }]);
  });

  it('a game or opponent counter is kept under GAME_OWNER, and its change undoes like a player’s', () => {
    const { game, session } = show();
    logged(session, 'Pot +100', () => ((session.stats ??= {})[GAME_OWNER] = { pot: 100 }), game);
    expect(session.stats![GAME_OWNER]).toEqual({ pot: 100 });
    undoAction(session, game);
    expect(session.stats![GAME_OWNER]).toBeUndefined();
  });
});

describe('Forge Phase 1: game and opponent counters keep one value', () => {
  function counters() {
    const game = jeopardyGame();
    game.players = [
      { id: 'a', name: 'Ann', color: '#e6194b', stats: { pot: 999 } },
      { id: 'b', name: 'Bob', color: '#3cb44b' },
    ];
    game.statFields = [
      { ...newStatField('Pot'), id: 'pot', owner: 'game', start: 0 },
      { ...newStatField('Boss HP'), id: 'boss', owner: 'opponent', opponent: 'The Boss', start: 20, min: 0, neverDown: true },
      { ...newStatField('Gold'), id: 'gold', start: 10 },
      { ...newStatField('Chips'), id: 'chips', owner: 'game', start: 50 },
    ];
    const [pot, boss, gold, chips] = game.statFields;
    return { game, session: newSession(game), pot, boss, gold, chips };
  }

  it('player A’s change is the value player B sees, kept once under GAME_OWNER (a player’s own start doesn’t count)', () => {
    const { game, session, pot } = counters();
    expect(statValue(game, session, 'a', pot)).toBe(0);
    addStat(game, session, 'a', pot, 100);
    expect([statNumber(game, session, 'b', pot), statNumber(game, session, GAME_OWNER, pot)]).toEqual([100, 100]);
    setStat(session, 'b', pot, 40);
    expect(statValue(game, session, 'a', pot)).toBe(40);
    expect(session.stats).toEqual({ [GAME_OWNER]: { pot: 40 } });
  });

  it('a change is one step, and its Undo puts the value back', () => {
    const { game, session, pot } = counters();
    logged(session, 'Pot +100', () => addStat(game, session, 'a', pot, 100), game);
    undoAction(session, game);
    expect(statNumber(game, session, 'b', pot)).toBe(0);
  });

  it('never down from play: judging and rules don’t lower it; the host’s ± and spending do (never below its min but by spending)', () => {
    const { game, session, boss } = counters();
    expect(addStat(game, session, 'a', boss, -5, 'rule')).toBe(0);
    expect(addStat(game, session, 'a', boss, -5, 'judge')).toBe(0);
    expect(addStat(game, session, 'a', boss, -5, 'spend')).toBe(-5);
    expect(addStat(game, session, 'a', boss, -5)).toBe(-5);
    expect(addStat(game, session, 'a', boss, -50, 'host')).toBe(-10);
    expect(addStat(game, session, 'a', boss, 3, 'rule')).toBe(3);
  });

  it('the players’ own stats and the game’s are told apart; a shop never charges a game or opponent token', () => {
    const { game, session, gold, chips } = counters();
    expect(playerFields(game).map((f) => f.id)).toEqual(['gold']);
    expect(gameFields(game).map((f) => f.id)).toEqual(['pot', 'boss', 'chips']);
    expect(playerTokens(game)).toEqual([gold]);
    game.statFields!.push({ ...newStatField('Potion'), id: 'potion', min: 0, audience: 'sheet', price: 3 });
    const shop: Shop = { id: 's', name: 'Shop', currency: 'chips', stock: [{ item: 'potion', qty: null }] };
    game.shops = [shop];
    expect(shopCurrency(game, shop)).toBe('score');
    expect(shopCurrencyGone(game, shop)).toBe(true);
    session.scoreLog = [];
    expect(buy(game, session, shop, 'a', 'potion', { allowShort: true }).ok).toBe(true);
    expect([score(session, 'a'), statNumber(game, session, 'b', chips), statNumber(game, session, 'a', gold)]).toEqual([-3, 50, 10]);
    expect(session.stats?.[GAME_OWNER]).toBeUndefined();
    expect(statsProblems(game).map((p) => p.text)).toEqual([
      'Shop “Shop” charged “Chips”, which is the game’s now (not each player’s) (it charges points now): pick what it charges',
    ]);
  });
});

describe('Who picks after a clue closes: the round’s picker policy', () => {
  function seats(picker?: BoardRound['picker'], follows = true) {
    const game = jeopardyGame();
    game.rounds.splice(1, 0, newRound('Second'));
    game.players = [
      { id: 'a', name: 'Ann', color: '#e6194b' },
      { id: 'b', name: 'Bob', color: '#3cb44b' },
      { id: 'c', name: 'Cat', color: '#4363d8' },
    ];
    if (!follows) game.settings.picker = 'stay';
    const board = game.rounds[0] as BoardRound;
    if (picker) board.picker = picker;
    const session = newSession(game);
    const id = (cat: number, row = 0) => board.categories[cat].clues[row].id;
    return { game, session, board, id };
  }
  const play = (game: Game, session: Session, cat: number) => openClue(session, { round: 0, cat, row: 0 }, game);

  it('in seat order, Done passes the pick to the next seat; Ctrl+Z gives it back; ↶ Reopen and close again still Bob', () => {
    const { game, session, id } = seats('seat');
    session.currentPickerId = 'a';
    play(game, session, 0);
    // (Ann right on it: in seat order the pick still goes round.)
    applyScore(session, game, ['a'], 200, 'x', id(0));
    closeClue(session, game);
    expect(session.currentPickerId).toBe('b');
    undoAction(session, game);
    expect([session.phase, session.currentPickerId]).toEqual(['clue', 'a']);
    redoAction(session, game);
    expect([session.phase, session.currentPickerId]).toEqual(['board', 'b']);
    undoAction(session, game);
    closeClue(session, game);
    expect(session.currentPickerId).toBe('b');
    expect(reopenClue(session, game, id(0))).toBe(true);
    closeClue(session, game);
    expect(session.currentPickerId).toBe('b');
  });

  it('Put back and Mark as played change nothing; the last seat wraps round to the first', () => {
    const { game, session, id } = seats('seat');
    session.currentPickerId = 'c';
    play(game, session, 0);
    backToBoard(session, game, { markUsed: false });
    expect(session.currentPickerId).toBe('c');
    logged(session, 'marked as played', () => toggleUsed(session, id(1)));
    expect(session.currentPickerId).toBe('c');
    play(game, session, 0);
    closeClue(session, game);
    expect(session.currentPickerId).toBe('a');
  });

  it('the seat who picked the open tile leaves: the pick goes to the next seat and stays there as it closes', () => {
    for (const policy of ['seat', 'alternate'] as const) {
      const { game, session } = seats(policy);
      session.currentPickerId = 'b';
      play(game, session, 0);
      removePlayer(session, 'b', game);
      expect(session.currentPickerId).toBe('c');
      closeClue(session, game);
      expect(session.currentPickerId).toBe('c');
    }
  });

  it('alternate: the scorer picks; after a clue nobody got right, the seat after whoever picked it', () => {
    const { game, session, id } = seats('alternate');
    session.currentPickerId = 'a';
    play(game, session, 0);
    applyScore(session, game, ['b'], -200, 'x', id(0));
    closeClue(session, game);
    expect(session.currentPickerId).toBe('b');
    play(game, session, 1);
    applyScore(session, game, ['a'], 200, 'x', id(1));
    // (The award moved the pick to Ann, as ✔ does.)
    session.currentPickerId = 'a';
    closeClue(session, game);
    expect(session.currentPickerId).toBe('a');
  });

  it('in seat order, a Daily Double the host gave to Bob passes the pick to the seat after Bob; Undo and ↶ Reopen keep it', () => {
    const { game, session, board, id } = seats('seat');
    board.categories[0].clues[0].type = 'dailyDouble';
    // Nobody picking as it opens; the host names Bob ("Who picked it?"), who misses it.
    session.currentPickerId = undefined;
    play(game, session, 0);
    expect([session.dd?.playerId, session.tilePicker]).toEqual([undefined, null]);
    session.dd!.playerId = 'b';
    ddShowQuestion(session, game, 'b', 100);
    applyScore(session, game, ['b'], -100, 'x', id(0));
    closeClue(session, game);
    // (Before, the first seat: nobody had picked it.)
    expect(session.currentPickerId).toBe('c');
    undoAction(session, game);
    expect([session.phase, session.dd?.playerId, session.currentPickerId]).toEqual(['clue', 'b', undefined]);
    closeClue(session, game);
    expect(session.currentPickerId).toBe('c');
    expect(reopenClue(session, game, id(0))).toBe(true);
    expect(session.dd?.playerId).toBe('b');
    closeClue(session, game);
    expect(session.currentPickerId).toBe('c');
    // Cat picked one, the host gave it to Ann: the seat after Ann (before, after Cat: Ann).
    board.categories[1].clues[0].type = 'dailyDouble';
    play(game, session, 1);
    expect(session.dd?.playerId).toBe('c');
    session.dd!.playerId = 'a';
    closeClue(session, game);
    expect(session.currentPickerId).toBe('b');
  });

  it('an old game picks as today: "Scorer picks next" on or off, the close never moves the pick', () => {
    for (const follows of [true, false]) {
      const { game, session, id } = seats(undefined, follows);
      session.currentPickerId = 'a';
      play(game, session, 0);
      applyScore(session, game, ['b'], -200, 'x', id(0));
      closeClue(session, game);
      expect(session.currentPickerId).toBe('a');
      expect(JSON.stringify(game.rounds[0])).not.toContain('picker');
    }
  });

  it('the first seat picks as a seat round is first entered (not coming back to it); a leaving picker passes it on', () => {
    const { game, session } = seats();
    (game.rounds[1] as BoardRound).picker = 'seat';
    session.currentPickerId = 'c';
    goToRound(session, game, 1);
    expect(session.currentPickerId).toBe('a');
    session.currentPickerId = 'b';
    goToRound(session, game, 0);
    goToRound(session, game, 1);
    expect(session.currentPickerId).toBe('b');
    removePlayer(session, 'b', game);
    expect(session.currentPickerId).toBe('c');
    // The last seat leaving: the first one picks.
    removePlayer(session, 'c', game);
    expect(session.currentPickerId).toBe('a');
    // In a round where the scorer picks, a leaving picker leaves nobody picking, as ever.
    goToRound(session, game, 0);
    removePlayer(session, 'a', game);
    expect(session.currentPickerId).toBeUndefined();
  });

  it('⏭ Next picker (Shift+P): the next seat picks, wrapping round, as one step; nobody picking yet: the first seat', () => {
    const { game, session } = seats('seat');
    const steps = session.actionLog?.length ?? 0;
    nextPicker(session);
    expect(session.currentPickerId).toBe('a');
    nextPicker(session);
    nextPicker(session);
    expect(session.currentPickerId).toBe('c');
    nextPicker(session);
    expect(session.currentPickerId).toBe('a');
    expect(session.actionLog!.length - steps).toBe(4);
    expect(lastAction(session)?.text).toBe('Ann picks next');
    undoAction(session, game);
    expect(session.currentPickerId).toBe('c');
    // (Nobody to pick: no step.)
    session.players = [];
    nextPicker(session);
    expect(session.actionLog!.length - steps).toBe(3);
  });

  it('seatFirst: a seat round played first, unless a picker is starred already', () => {
    const { game, session } = seats('seat');
    seatFirst(session, game);
    expect(session.currentPickerId).toBe('a');
    session.currentPickerId = 'c';
    seatFirst(session, game);
    expect(session.currentPickerId).toBe('c');
    const old = seats();
    seatFirst(old.session, old.game);
    expect(old.session.currentPickerId).toBeUndefined();
  });
});

describe('Forge Phase 1: the score plates’ thin row', () => {
  function plated() {
    const game = jeopardyGame();
    game.players = [
      { id: 'a', name: 'Ann', color: '#e6194b' },
      { id: 'b', name: 'Bob', color: '#3cb44b' },
    ];
    game.statFields = [
      { ...newStatField('Tickets'), id: 'tix', symbol: '🎟', start: 2, onPlates: true },
      { ...newStatField('Gold'), id: 'gold', start: 5 },
      { ...newStatField('Star'), id: 'star', type: 'checkbox', start: false, onPlates: true },
      { ...newStatField('Pot'), id: 'pot', owner: 'game', start: 100, onPlates: true },
      { ...newStatField('Doom'), id: 'doom', audience: 'hidden', start: 3 },
      { ...newStatField('Secret tix'), id: 'stix', audience: 'hidden', start: 3, onPlates: true },
      { ...newStatField('Mario'), id: 'mario', min: 0, max: 1, unique: true, audience: 'sheet', icon: 'm_mario', onPlates: true },
      { ...newStatField('Cursed ring'), id: 'ring', min: 0, audience: 'hidden', onPlates: true },
      { ...newStatField('Coin'), id: 'coin', min: 0, audience: 'sheet', price: 1, onPlates: true },
      { ...newStatField('Pebble'), id: 'pebble', min: 0, audience: 'sheet' },
    ];
    return { game, session: newSession(game) };
  }

  it('a plain game has nothing on its plates', () => {
    const game = jeopardyGame();
    game.players = [{ id: 'a', name: 'Ann', color: '#e6194b' }];
    expect(plateThings(game, newSession(game), 'a')).toEqual([]);
    expect(gamePlates(game, newSession(game))).toEqual([]);
  });

  it('the tokens on the plates in the game’s order; never a host-only one or a game token; one held like a thing only while held', () => {
    const { game, session } = plated();
    const chips = () => plateThings(game, session, 'a').map((t) => t.text);
    expect(chips()).toEqual(['🎟 2']);
    give(game, session, 'a', 'mario');
    give(game, session, 'a', 'ring');
    give(game, session, 'a', 'coin', 3);
    give(game, session, 'a', 'pebble', 3);
    const things = plateThings(game, session, 'a');
    expect(things.map((t) => t.text)).toEqual(['🎟 2', 'Mario', 'Coin 3']);
    expect(things[1]).toMatchObject({ kind: 'token', id: 'mario', what: 'Mario', n: 1, icon: 'm_mario', unique: true });
    expect(things[2]).toMatchObject({ kind: 'token', what: 'Coin', n: 3 });
    // A ticked checkbox shows by its name; Bob holds nothing.
    setStat(session, 'b', game.statFields![2], true);
    expect(plateThings(game, session, 'b').map((t) => t.text)).toEqual(['🎟 2', 'Star']);
    // No symbol: the token's name.
    delete game.statFields![0].symbol;
    expect(plateThings(game, session, 'b')[0]).toMatchObject({ text: 'Tickets 2' });
    // A plain count shows at 0; a Coin (bought and sold) only while held.
    setStat(session, 'b', game.statFields![0], 0);
    expect(plateThings(game, session, 'b')[0]).toMatchObject({ text: 'Tickets 0', n: 0 });
  });

  it('“Plates show”: nothing but the score', () => {
    const { game, session } = plated();
    give(game, session, 'a', 'coin');
    game.settings.plates = 'none';
    expect(plateThings(game, session, 'a')).toEqual([]);
    expect(gamePlates(game, session)).toEqual([]);
  });

  it('a token shown for the show (👁) is on the plates; hidden again, it’s gone', () => {
    const { game, session } = plated();
    give(game, session, 'a', 'ring');
    give(game, session, 'a', 'pebble', 2);
    session.shown = { ring: true, pebble: true };
    expect(plateThings(game, session, 'a').map((t) => t.text)).toEqual(['🎟 2', 'Cursed ring 1', 'Pebble 2']);
    session.shown = {};
    expect(plateThings(game, session, 'a').map((t) => t.text)).toEqual(['🎟 2']);
  });

  it('a game or opponent counter on the plates gets a plate of its own (never a host-only one)', () => {
    const { game, session } = plated();
    expect(gamePlates(game, session).map((f) => f.id)).toEqual(['pot']);
    game.statFields!.push({ ...newStatField('Boss HP'), id: 'boss', owner: 'opponent', opponent: 'The Boss', start: 20, onPlates: true, audience: 'hidden' });
    expect(gamePlates(game, session).map((f) => f.id)).toEqual(['pot']);
  });
});

describe('the stats strip’s cards in RPG and board game rounds (cardFields, gamePlates)', () => {
  function carded() {
    const game = jeopardyGame();
    game.rounds.push(newBoardGameRound());
    game.players = [{ id: 'a', name: 'Ann', color: '#e6194b' }];
    game.statFields = [
      { ...newStatField('HP'), id: 'hp', start: 10, onPlates: true },
      { ...newStatField('Tickets'), id: 'tix' },
      { ...newStatField('Class', 'text'), id: 'cls', onPlates: true },
      { ...newStatField('Doom'), id: 'doom', audience: 'hidden' },
      { ...newStatField('Ring'), id: 'ring', audience: 'holder' },
      { ...newStatField('Pot'), id: 'pot', owner: 'game', start: 100 },
      { ...newStatField('Boss HP'), id: 'boss', owner: 'opponent', opponent: 'The Boss', audience: 'hidden', onPlates: true },
    ];
    const session = newSession(game);
    goToRound(session, game, 2);
    return { game, session };
  }
  const ids = (fs: { id: string }[]) => fs.map((f) => f.id);

  it('the strip’s own tokens and stats, text too; never a 🔒 one or a game’s token', () => {
    const { game, session } = carded();
    expect(ids(cardFields(game, session))).toEqual(['hp', 'cls']);
  });

  it('👁 Show on the plates puts a token on the cards for the show (a 🔒 one too); Hide takes one off, the strip’s own too', () => {
    const { game, session } = carded();
    session.shown = { tix: true, doom: true, ring: true };
    expect(ids(cardFields(game, session))).toEqual(['hp', 'tix', 'cls', 'doom', 'ring']);
    session.shown = { hp: false };
    expect(ids(cardFields(game, session))).toEqual(['cls']);
    // (A game's or opponent's token gets a card of its own the same way, and leaves it the same way.)
    expect(ids(gamePlates(game, session))).toEqual([]);
    session.shown = { pot: true, boss: true };
    expect(ids(gamePlates(game, session))).toEqual(['pot', 'boss']);
    expect(ids(cardFields(game, session))).toEqual(['hp', 'cls']);
    session.shown = { pot: true, boss: false };
    expect(ids(gamePlates(game, session))).toEqual(['pot']);
  });

  it('leaves the round’s headline to the cards’ big number', () => {
    const { game, session } = carded();
    (game.rounds[2] as BoardGameRound).headline = 'hp';
    expect(ids(cardFields(game, session))).toEqual(['cls']);
  });
});

describe('the plates now (barFields): the round’s own choice, the ticks, and 👁', () => {
  function barred() {
    const game = jeopardyGame();
    game.rounds.push(newBoardGameRound());
    game.players = [{ id: 'a', name: 'Ann', color: '#e6194b' }];
    game.statFields = [
      { ...newStatField('Tickets'), id: 'tix', audience: 'sheet', onPlates: true },
      { ...newStatField('Gold'), id: 'gold', audience: 'sheet' },
      { ...newStatField('Class', 'text'), id: 'cls', audience: 'sheet' },
      { ...newStatField('Ring'), id: 'ring', audience: 'hidden' },
      { ...newStatField('Pot'), id: 'pot', owner: 'game', audience: 'sheet', onPlates: true },
    ];
    const session = newSession(game);
    goToRound(session, game, 0);
    return { game, session, board: game.rounds[0] as BoardRound, bg: game.rounds[2] as BoardGameRound };
  }
  const ids = (fs: { id: string }[]) => fs.map((f) => f.id);

  it('a round’s Nothing but the score beats the ticks, and takes 👁 with it', () => {
    const { game, session, board } = barred();
    expect(ids(barFields(game, session))).toEqual(['tix', 'pot']);
    board.plates = 'none';
    session.shown = { gold: true };
    expect(barFields(game, session)).toEqual([]);
    expect(plateThings(game, session, 'a')).toEqual([]);
    expect(gamePlates(game, session)).toEqual([]);
  });

  it('a round’s own list beats the ticks and the game’s Nothing but the score; empty, it still takes 👁', () => {
    const { game, session, board } = barred();
    game.settings.plates = 'none';
    expect(barFields(game, session)).toEqual([]);
    board.plates = ['gold', 'pot'];
    expect(ids(barFields(game, session))).toEqual(['gold', 'pot']);
    board.plates = [];
    expect(barFields(game, session)).toEqual([]);
    session.shown = { gold: true };
    expect(ids(barFields(game, session))).toEqual(['gold']);
  });

  it('a show’s 👁 beats a round’s list: shown comes, hidden goes', () => {
    const { game, session, board } = barred();
    board.plates = ['gold', 'pot'];
    session.shown = { tix: true, pot: false };
    expect(ids(barFields(game, session))).toEqual(['tix', 'gold']);
  });

  it('text and tags are left off the thin plates but kept on the cards', () => {
    const { game, session, bg } = barred();
    bg.plates = ['cls', 'tix'];
    goToRound(session, game, 2);
    expect(ids(barFields(game, session))).toEqual(['tix', 'cls']);
    expect(ids(cardFields(game, session))).toEqual(['tix', 'cls']);
    expect(plateThings(game, session, 'a').map((t) => t.id)).toEqual(['tix']);
  });

  it('a 🔒 one is never there, even named in a round’s list; until it’s shown', () => {
    const { game, session, board } = barred();
    board.plates = ['ring', 'tix'];
    expect(ids(barFields(game, session))).toEqual(['tix']);
    session.shown = { ring: true };
    expect(ids(barFields(game, session))).toEqual(['tix', 'ring']);
  });

  it('slides, the tiebreaker and the end follow the game, whatever the round says', () => {
    const { game, session, board } = barred();
    board.plates = 'none';
    for (const phase of ['slides', 'tiebreaker', 'end'] as const) {
      session.phase = phase;
      expect(ids(barFields(game, session))).toEqual(['tix', 'pot']);
    }
    game.settings.plates = 'none';
    expect(barFields(game, session)).toEqual([]);
  });

  it('the show’s made-up tokens ticked On the plates are there as the game’s are, where the round has no list', () => {
    const { game, session, board } = barred();
    // (A show saved before tokens: an item the game no longer lists, made a token of its own.)
    session.madeUp = [{ ...newStatField('Mystery token'), id: 'mu_1', audience: 'sheet', onPlates: true }];
    expect(ids(barFields(game, session))).toEqual(['tix', 'pot', 'mu_1']);
    expect(onPlatesNow(game, session, 'mu_1')).toBe(true);
    // (On a plate only while that player holds some, as on their card: never “Mystery token 0” on every plate.)
    expect(plateThings(game, session, 'a').map((t) => t.id)).toEqual(['tix']);
    addStat(game, session, 'a', session.madeUp[0], 1, 'host');
    expect(plateThings(game, session, 'a').map((t) => t.id)).toEqual(['tix', 'mu_1']);
    expect(plateThings(game, session, 'b').map((t) => t.id)).toEqual(['tix']);
    // 👁 Hide takes it off, Show puts it back.
    expect(setShown(game, session, 'mu_1', false)).toBe(true);
    expect(session.shown).toEqual({ mu_1: false });
    expect(ids(barFields(game, session))).toEqual(['tix', 'pot']);
    expect(setShown(game, session, 'mu_1', true)).toBe(true);
    expect(session.shown).toBeUndefined();
    expect(ids(barFields(game, session))).toEqual(['tix', 'pot', 'mu_1']);
    board.plates = [];
    expect(barFields(game, session)).toEqual([]);
    expect(onPlatesNow(game, session, 'mu_1')).toBe(false);
    board.plates = 'none';
    expect(barFields(game, session)).toEqual([]);
  });

  it('👁 Show and Hide keep a choice only where the round shows otherwise; the label follows the round', () => {
    const { game, session, board } = barred();
    board.plates = ['gold'];
    expect(onPlatesNow(game, session, 'gold')).toBe(true);
    expect(setShown(game, session, 'gold', true)).toBe(false);
    expect(setShown(game, session, 'tix', true)).toBe(true);
    expect(session.shown).toEqual({ tix: true });
    expect(setShown(game, session, 'gold', false)).toBe(true);
    expect(session.shown).toEqual({ tix: true, gold: false });
    expect(setShown(game, session, 'gold', true)).toBe(true);
    expect(session.shown).toEqual({ tix: true });
    // With nothing but the score: a token shown is still on (to be hidden), none other is.
    board.plates = 'none';
    expect([onPlatesNow(game, session, 'tix'), onPlatesNow(game, session, 'gold')]).toEqual([true, false]);
    expect(setShown(game, session, 'tix', false)).toBe(true);
    expect(session.shown).toBeUndefined();
  });
});

describe('Forge Phase 1: a round’s headline counter', () => {
  function headed() {
    const game = jeopardyGame();
    game.players = [{ id: 'a', name: 'Ann', color: '#e6194b' }];
    game.statFields = [
      { ...newStatField('Points'), id: 'pts', start: 3, symbol: '⭐' },
      { ...newStatField('Doom'), id: 'doom', audience: 'hidden' },
      { ...newStatField('Pot'), id: 'pot', owner: 'game' },
      { ...newStatField('Class', 'text'), id: 'cls' },
    ];
    (game.rounds[0] as BoardRound).headline = 'pts';
    const session = newSession(game);
    goToRound(session, game, 0);
    return { game, session, round: game.rounds[0] as BoardRound };
  }

  it('is the big number in its round: a player’s own number viewers see', () => {
    const { game, session, round } = headed();
    expect(headlineField(game, session)?.id).toBe('pts');
    for (const bad of ['doom', 'pot', 'cls', 'gone']) {
      round.headline = bad;
      expect(headlineField(game, session)).toBeUndefined();
    }
    delete round.headline;
    expect(headlineField(game, session)).toBeUndefined();
  });

  it('never on the Final or the end screen', () => {
    const { game, session } = headed();
    session.phase = 'final';
    expect(headlineField(game, session)).toBeUndefined();
    session.phase = 'end';
    expect(headlineField(game, session)).toBeUndefined();
  });

  it('leaves the plates’ row to the score: the headline isn’t a chip there', () => {
    const { game, session } = headed();
    game.statFields![0].onPlates = true;
    expect(plateThings(game, session, 'a', 'pts')).toEqual([]);
  });
});

describe('Forge Phase 1: the editor’s Stats & items rows', () => {
  /** What loading the game would keep of its stats and shops (repairGame, through migrateGame). */
  const kept = (game: Game) => {
    const g = migrateGame(structuredClone(game));
    return { statFields: g.statFields, shops: g.shops };
  };

  it('offers the ready-made tokens, then stats, each as loading keeps it; Gold stays the second', () => {
    expect(STAT_PRESETS.map((p) => p.make().name)).toEqual([
      'Tickets',
      'Gold',
      'Lives',
      'HP',
      'Power',
      'Potion',
      'Helmet',
      'Sword',
      'Character',
      'Pot',
      'HP',
      'Status',
      'Class',
    ]);
    expect(STAT_PRESETS.filter((p) => !p.token).map((p) => p.make().type)).toEqual(['tags', 'text']);
    const make = (label: string) => STAT_PRESETS.find((p) => p.label.includes(label))!.make();
    expect(make('Tickets')).toMatchObject({ type: 'number', onPlates: true, neverDown: true, symbol: '🎟' });
    expect('currency' in make('Tickets')).toBe(false);
    expect(make('Lives')).toMatchObject({ type: 'number', onPlates: true, display: 'hearts' });
    expect(make('🧪 Potion')).toMatchObject({ min: 0, spendCost: 1, price: 5, onPlates: true, audience: 'sheet' });
    expect(make('Helmet')).toMatchObject({ spendCost: 0, wearable: { slot: 'head' } });
    expect(make('Character')).toMatchObject({ max: 1, unique: true });
    expect(make('🏦 Pot')).toMatchObject({ owner: 'game', onPlates: true });
    expect(make('Boss HP')).toMatchObject({ name: 'HP', owner: 'opponent', opponent: 'The Boss', onPlates: true });
    expect(counterName(make('Boss HP'))).toBe('The Boss: HP');
    const game = newGame();
    game.statFields = STAT_PRESETS.map((p) => p.make());
    expect(kept(game).statFields).toEqual(game.statFields);
  });

  it('a new token or stat shows to everyone; in a game with an RPG or board game round, a card’s presets come ticked', () => {
    expect(newStatField('Gold').audience).toBe('sheet');
    const game = newGame();
    expect(hasWorldRound(game)).toBe(false);
    game.rounds = [newRound('Quiz'), newBoardGameRound()];
    expect(hasWorldRound(game)).toBe(true);
    // (The cards showed Gold, HP, Power and Status on the stats strip: On the plates says so now, in every round.)
    for (const label of ['Gold', 'HP (bar', 'Power', 'Status']) {
      const preset = STAT_PRESETS.find((p) => p.label.includes(label))!;
      expect([label, preset.make(true).onPlates]).toEqual([label, true]);
      expect([label, preset.make(false).onPlates]).toEqual([label, undefined]);
      expect(preset.make(true).audience).toBe('sheet');
    }
  });

  it('a new kind drops what that kind can’t have, as loading would', () => {
    const game = newGame();
    game.players = [{ id: 'a', name: 'Ann', color: '#e6194b', stats: {} }];
    const f = { ...newStatField('Tickets'), onPlates: true as const, neverDown: true as const, start: 3 };
    game.statFields = [f];
    game.players[0].stats = { [f.id]: 5 };
    setStatType(game, f, 'checkbox');
    expect(f).toMatchObject({ type: 'checkbox', onPlates: true });
    expect(f.neverDown).toBeUndefined();
    expect(f.start).toBeUndefined();
    expect(game.players[0].stats).toEqual({});
    // (On the plates stays for words too: they go on the cards in RPG and board game rounds.)
    setStatType(game, f, 'text');
    expect(f.onPlates).toBe(true);
    expect(kept(game).statFields).toEqual(game.statFields);
  });

  it('a game’s or an opponent’s token: its opponent’s name only for an opponent, and no shop charges or sells it', () => {
    const game = newGame();
    const f: StatField = { ...newStatField('Coins'), audience: 'holder', price: 2, spendCost: 1, unique: true, max: 1, wearable: { slot: 'head' } };
    game.statFields = [f];
    game.shops = [
      { id: 's', name: 'Shop', currency: f.id, stock: [] },
      { id: 't', name: 'Other', currency: SCORE_CURRENCY, stock: [{ item: f.id, qty: 3 }] },
    ];
    setStatOwner(game, f, 'opponent');
    f.opponent = 'The Dragon';
    expect(game.shops[0].currency).toBe(SCORE_CURRENCY);
    expect(game.shops[1].stock).toEqual([]);
    // What only a player's token can have goes; holder-only (no holder now) becomes host-only.
    for (const k of ['price', 'spendCost', 'unique', 'wearable'] as const) expect(f[k]).toBeUndefined();
    expect(f.audience).toBe('hidden');
    expect(kept(game)).toEqual({ statFields: game.statFields, shops: game.shops });
    setStatOwner(game, f, 'game');
    expect(f).toMatchObject({ owner: 'game' });
    expect(f.opponent).toBeUndefined();
    setStatOwner(game, f, undefined);
    expect(f.owner).toBeUndefined();
    expect(kept(game).statFields).toEqual(game.statFields);
  });
});

describe('one of a kind starts with nobody (a Start, or several players’ own starts, would give it to more than one)', () => {
  function crown() {
    const game = jeopardyGame();
    game.players = ['Ann', 'Bob', 'Cat'].map((name, i) => ({ id: name[0].toLowerCase(), name, color: '#e6194b' }));
    const f: StatField = { ...newStatField('Crown'), id: 'crown', min: 0, max: 1, unique: true, audience: 'sheet', start: 1 };
    game.statFields = [f];
    return { game, f };
  }

  it('a Start of 1 gives nobody one, and the checklist says so', () => {
    const { game, f } = crown();
    const session = newSession(game);
    expect(['a', 'b', 'c'].map((id) => statNumber(game, session, id, f))).toEqual([0, 0, 0]);
    expect(statRangeProblem(f)).toMatch(/^One of a kind starts with nobody/);
    expect(statsProblems(game).map((p) => p.text)).toContain(
      'Token “Crown”: One of a kind starts with nobody (a Start of 1 would give every player one): give it in play or with a reward',
    );
    // Loading the game takes the Start off.
    const loaded = migrateGame(JSON.parse(JSON.stringify(game)));
    expect(loaded.statFields![0].start).toBeUndefined();
  });

  it('own starts for several players: only the first in the list starts with it (and the checklist warns); loading keeps that one', () => {
    const { game, f } = crown();
    delete f.start;
    game.players[1].stats = { crown: 1 };
    game.players[2].stats = { crown: 3 };
    const session = newSession(game);
    expect(uniqueStarter(game, f)).toBe('b');
    expect(['a', 'b', 'c'].map((id) => statNumber(game, session, id, f))).toEqual([0, 1, 0]);
    expect(statsProblems(game).map((p) => p.text)).toContain('Token “Crown”: one of a kind, but 2 players start with it (only Bob does)');
    const loaded = migrateGame(JSON.parse(JSON.stringify(game)));
    expect(loaded.players.map((p) => p.stats)).toEqual([undefined, { crown: 1 }, undefined]);
    expect(statsProblems(loaded).some((p) => p.text.includes('Crown'))).toBe(false);
  });
});

describe('worn gear with no picture on the avatar (wornEmoji)', () => {
  it('its own emoji, else its slot’s; never a letter or a “$”', () => {
    expect(wornEmoji({ symbol: '⛑', wearable: { slot: 'head' } })).toBe('⛑');
    expect(wornEmoji({ wearable: { slot: 'head' } })).toBe('🎩');
    expect(wornEmoji({ symbol: '$', wearable: { slot: 'hand' } })).toBe('🗡');
    expect(wornEmoji({ symbol: 'G', wearable: { slot: 'body' } })).toBe('🛡');
  });
});

describe('Undo and the record of what the host showed (Session.reveals, by slice)', () => {
  const chest = { ...newTextEl('Chest'), id: 'chest', secret: true };
  const trap: Hideable = { kind: 'space', round: 'r', space: { id: 's1', secret: true } };
  const box: Hideable = { kind: 'object', world: 'w', el: chest };
  const world = (): WorldState => ({ positions: {}, parties: [], active: '', knowledge: {}, objects: {}, added: {}, mapShown: false });

  it('a Show step keeps only its own slice, and its Undo puts back only that', () => {
    const s = newSession(newGame());
    putItemShown(s, 'a', true);
    putShown(s, box, true);
    showIt(s, trap, true, ['Show Trap']);
    expect(Object.keys(JSON.parse(s.actionLog!.at(-1)!.before))).toEqual(['reveals:space:r']);
    // (Shown meanwhile, with no step of its own: Undo leaves it be.)
    putItemShown(s, 'b', true);
    undoAction(s);
    expect(s.reveals).toEqual({ 'item:a': true, 'item:b': true, 'object:w/chest': true });
    redoAction(s);
    expect(s.reveals).toEqual({ 'item:a': true, 'item:b': true, 'object:w/chest': true, 'space:r/s1': true });
  });

  it('a move’s Undo leaves what was shown alone', () => {
    const s = newSession(newGame());
    s.worlds = { w: world() };
    logged(s, 'Move', () => {
      s.worlds!.w.positions = { p1: { map: 'm', screen: 'x', x: 0, y: 0 } };
    });
    expect(Object.keys(JSON.parse(s.actionLog!.at(-1)!.before))).toEqual(['worlds']);
    putShown(s, box, true);
    undoAction(s);
    expect(s.worlds!.w.positions).toEqual({});
    expect(s.reveals).toEqual({ 'object:w/chest': true });
  });

  it('a move’s Undo takes back the screens it put on the viewers’ map, and only its world’s screens (merges spec round 2, §M.3.4)', () => {
    const game = newGame();
    game.players = [{ id: 'a', name: 'Ann', color: '#e6194b' }];
    const w = newWorld('Land');
    const m = w.maps[0];
    m.screens = [newScreen(0, 0, 'A1'), newScreen(1, 0, 'B1'), newScreen(2, 0, 'C1')];
    m.cols = 3;
    m.rows = 1;
    m.revealNeighbors = true;
    game.worlds = [w];
    const round = newRpgRound(game, 'Quest');
    game.rounds.push(round);
    const s = newSession(game);
    const st = ensureWorld(s, game, round)!;
    const [a1, b1, c1] = m.screens;
    // (Undo puts the world state back as a new object: read it from the session each time.)
    const on = (x: (typeof m.screens)[number]) => mapState(objectSeen(s, w.id), s.worlds![w.id], m, x);
    const chestOf: Hideable = { kind: 'object', world: w.id, el: chest };
    // An object Show (no step), then 🙈 Hide from map on B1 (a step), then a move to C1 (next to B1: it stays hidden).
    putShown(s, chestOf, true);
    showIt(s, screenHideable(w.id, st, m, b1), false, ['Hide B1 from the map']);
    expect(Object.keys(JSON.parse(s.actionLog!.at(-1)!.before))).toEqual([`reveals:screen:${w.id}`]);
    logged(s, 'Party to C1', () => moveTo(game, st, w, { map: m.id, screen: c1.id }, { session: s }));
    expect(Object.keys(JSON.parse(s.actionLog!.at(-1)!.before)).sort()).toEqual([`reveals:screen:${w.id}`, 'worlds']);
    expect([on(a1), on(b1), on(c1)]).toEqual(['visited', null, 'visited']);
    // The move's Undo: C1 off the map again, B1 still hidden.
    undoAction(s, game);
    expect([on(a1), on(b1), on(c1)]).toEqual(['visited', null, null]);
    // The Hide's Undo: B1 back.
    undoAction(s, game);
    expect([on(b1), on(c1)]).toEqual(['discovered', null]);
    expect(s.reveals?.[`object:${w.id}/chest`]).toBe(true);
    redoAction(s, game);
    redoAction(s, game);
    expect([on(b1), on(c1)]).toEqual([null, 'visited']);
    expect(s.reveals?.[`object:${w.id}/chest`]).toBe(true);
  });

  it('a step under way picks up a slice shown meanwhile: its Undo doesn’t hide it again', () => {
    const s = newSession(newGame());
    const done = startStep(s);
    putItemShown(s, 'a', true);
    showIt(s, trap, true, ['Show Trap']);
    done('Edit the stage');
    expect(Object.keys(JSON.parse(s.actionLog!.at(-1)!.before))).toEqual(['reveals:items']);
    undoAction(s);
    expect(s.reveals).toEqual({ 'space:r/s1': true });
    undoAction(s);
    expect(s.reveals).toBeUndefined();
  });
});

describe('Undo: what a board-game round moves by (mover:)', () => {
  function bg() {
    const game = newGame();
    game.rounds = [newRound('Board'), newBoardGameRound('Race')];
    game.players = [{ id: 'a', name: 'Ann', color: '#e6194b' }];
    const session = newSession(game);
    return { game, session, board: game.rounds[0] as BoardRound, round: game.rounds[1] as BoardGameRound };
  }
  const parts = (json: string | undefined) => Object.keys(JSON.parse(json ?? '{}') as Record<string, unknown>);

  it('a mover part is kept for a board-game round, and no other; only with the game', () => {
    const { game, session, board, round } = bg();
    logged(session, 'Move by: 🎲 2d6', () => (round.mover = { kind: 'dice', dice: '2d6' }), game);
    const a = session.actionLog!.at(-1)!;
    expect(parts(a.before)).toEqual([`mover:${round.id}`]);
    expect(a.before).not.toContain(`mover:${board.id}`);
    // Without the game no mover part is taken (and so no step).
    logged(session, 'Move by: 🎲 d20', () => (round.mover = { kind: 'dice', dice: 'd20' }));
    expect(session.actionLog!.length).toBe(1);
  });

  it('one step, whose Undo and Redo put the mover back and forth (a diceId too)', () => {
    const { game, session, round } = bg();
    game.dice = [{ id: 'big', name: 'Big Dice', dice: [{ id: 'x', sides: 12, count: 2 }], showTotal: true }];
    logged(session, 'Move by: 🎲 Big Dice', () => (round.mover = { kind: 'dice', dice: 'Big Dice', diceId: 'big' }), game);
    logged(session, 'Move by: 👣 One space a turn', () => (round.mover = { kind: 'step' }), game);
    expect(session.actionLog!.map((a) => a.text)).toEqual(['Move by: 🎲 Big Dice', 'Move by: 👣 One space a turn']);
    undoAction(session, game);
    expect(round.mover).toEqual({ kind: 'dice', dice: 'Big Dice', diceId: 'big' });
    undoAction(session, game);
    expect(round.mover).toEqual({ kind: 'dice', dice: 'd6' });
    redoAction(session, game);
    expect(round.mover).toEqual({ kind: 'dice', dice: 'Big Dice', diceId: 'big' });
    redoAction(session, game);
    expect(round.mover).toEqual({ kind: 'step' });
  });

  it('a step that changed something else leaves the mover alone', () => {
    const { game, session, round } = bg();
    logged(session, 'Rules', () => (game.settings.deductOnWrong = !game.settings.deductOnWrong), game);
    expect(parts(session.actionLog!.at(-1)!.before).some((k) => k.startsWith('mover:'))).toBe(false);
    round.mover = { kind: 'step' };
    undoAction(session, game);
    expect(round.mover).toEqual({ kind: 'step' });
  });

  it('a mover part for a round that is gone, or that is not a mover, does nothing', () => {
    const { game, session, round } = bg();
    logged(session, 'Move by: 🎲 2d6', () => (round.mover = { kind: 'dice', dice: '2d6' }), game);
    const a = session.actionLog!.at(-1)!;
    a.before = JSON.stringify({ [`mover:${round.id}`]: { kind: 'banana' }, 'mover:gone': { kind: 'step' } });
    undoAction(session, game);
    expect(round.mover).toEqual({ kind: 'dice', dice: '2d6' });
  });

  it('Resume with my edits forgets it, as a board edit', () => {
    const { game, session, round } = bg();
    logged(session, 'Move by: 🎲 2d6', () => (round.mover = { kind: 'dice', dice: '2d6' }), game);
    forgetGameParts(session);
    expect(session.actionLog ?? []).toEqual([]);
  });
});
