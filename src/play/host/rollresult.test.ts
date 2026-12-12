// A roll's results (HOST-UX-SPEC 3.4): the model's rows and their repair, every reader of a round's buttons seeing a row's
// own list, the checklist's words, the run, the stage's line; a zone whose Leaving ends the turn.
import { describe, expect, it } from 'vitest';
import { migrateGame, newGame, newImageEl, resultFor, type Action, type Game, type RollResult } from '../../lib/model';
import { newBoardGameRound, nextTurn, turnPlayed } from '../../lib/boardgame';
import { boardActions, placeButtons } from '../../lib/boardlists';
import { allActions } from '../../lib/refs';
import { copyActions } from '../../lib/listedit';
import { resultGaps, validate } from '../../lib/validate';
import { newRpgRound } from '../../lib/rpg';
import { newWheel } from '../../lib/tools';
import { goToRound, newSession, score } from '../../lib/session';
import { newLive } from '../../lib/live';
import { quickDice, rollDice } from '../../lib/overlay';
import { newStatField, redoAction, statNumber, stepText, undoAction } from '../../lib/toolset';
import { runAction } from '../../lib/actions';
import { boardNow, moveNow, runZoneAction, sendNow, zoneOf, zoneRollOf } from '../boardgame/bgops';
import { resultHead, resultWords, rollRow, rowSelfRuns, runRollResult } from './rollresult';

const dice = (results: RollResult[], d = 'd6'): Extract<Action, { do: 'dice' }> => ({ id: 'r', do: 'dice', dice: d, results });

describe('a roll’s results: the rows (HOST-UX-SPEC 3.4)', () => {
  it('the first row that fits wins; either end may be open', () => {
    const rows: RollResult[] = [
      { id: 'a', min: 5, actions: [] },
      { id: 'b', min: 6, max: 6, actions: [] },
      { id: 'c', max: 2, actions: [] },
      { id: 'd', min: 3, max: 4, actions: [] },
    ];
    expect([1, 2, 3, 4, 5, 6].map((t) => resultFor(rows, t)?.id)).toEqual(['c', 'c', 'd', 'd', 'a', 'a']);
    expect(resultFor(undefined, 3)).toBeUndefined();
    expect(rows.map(resultHead)).toEqual(['5 or more', '6', '2 or less', '3 to 4']);
    expect(resultHead({})).toBe('any total');
  });

  it('repair: rows as saved (ids, numbers, words, a list with no results of its own); none left or not on a roll, they go', () => {
    const g = newGame();
    g.statFields = [
      {
        id: 't',
        name: 'Boots',
        type: 'number',
        onUse: [
          {
            id: 'x',
            do: 'dice',
            dice: 'd6',
            results: [
              { id: 'a', min: 'five', max: 6, label: 3, actions: [{ id: 'n', do: 'dice', dice: 'd4', results: [{ id: 'z', actions: [] }] }] },
              { id: 'a', actions: 'none' },
              7,
            ],
          },
          { id: 'y', do: 'note', text: 'hi', results: [] },
          { id: 'w', do: 'dice', dice: 'd6', results: [] },
        ] as unknown as Action[],
      },
    ] as Game['statFields'];
    migrateGame(g);
    const [x, y, w] = g.statFields![0].onUse! as Record<string, unknown>[];
    const rows = x.results as RollResult[];
    expect(rows.length).toBe(2);
    expect(rows[0]).toMatchObject({ id: 'a', max: 6 });
    expect(rows[0].min).toBeUndefined();
    expect(rows[0].label).toBeUndefined();
    expect((rows[0].actions[0] as Record<string, unknown>).results).toBeUndefined();
    expect(rows[1].id).not.toBe('a');
    expect(rows[1].actions).toEqual([]);
    expect([y.results, w.results]).toEqual([undefined, undefined]);
  });

  it('every reader of a round’s buttons sees a row’s list: boardActions, placeButtons, allActions; a copy has ids of its own', () => {
    const g = newGame();
    const round = newBoardGameRound('Board');
    g.rounds.push(round);
    const send: Action = { id: 'g', do: 'goto', space: round.spaces[2].id };
    round.zones.push({ id: 'z', name: 'Shadow', slide: { background: {}, elements: [] }, actions: [dice([{ id: 'a', min: 5, actions: [send] }])] });
    expect(boardActions(round)).toContain(send);
    expect(placeButtons(round).find((p) => p.zone)?.actions).toContain(send);
    expect(allActions(g)).toContain(send);
    const [copy] = copyActions(round.zones[0].actions!) as Extract<Action, { do: 'dice' }>[];
    expect(copy.results![0].id).not.toBe('a');
    expect(copy.results![0].actions[0].id).not.toBe('g');
  });

  it('the checklist: totals no row is for (a note), totals two rows are for (the first wins); saved dice say nothing', () => {
    expect(
      resultGaps(
        dice([
          { id: 'a', min: 5, actions: [] },
          { id: 'b', max: 2, actions: [] },
        ]),
      ),
    ).toEqual([{ text: 'Roll d6: totals 3 and 4 have no result', level: 'info' }]);
    expect(
      resultGaps(
        dice([
          { id: 'a', min: 4, actions: [] },
          { id: 'b', max: 5, actions: [] },
        ]),
      ),
    ).toEqual([{ text: 'Roll d6: 4 and 5 are in two results (the first wins)', level: 'warn' }]);
    expect(resultGaps(dice([{ id: 'a', min: 6, actions: [] }], '2d6'))[0].text).toBe('Roll 2d6: totals 2 to 5 have no result');
    expect(resultGaps(dice([{ id: 'a', actions: [] }]))).toEqual([]);
    expect(resultGaps({ ...dice([{ id: 'a', min: 6, actions: [] }]), diceId: 'saved' })).toEqual([]);
  });

  it('the checklist says it for a roll on an adventure object (a hidden one’s hushed) and a wheel slice', () => {
    const g = newGame();
    const r = newRpgRound(g, 'Quest');
    g.rounds.push(r);
    const screen = g.worlds![0].maps[0].screens[0];
    screen.name = 'Cave';
    const rows = (): RollResult[] => [
      { id: 'a', min: 5, actions: [] },
      { id: 'b', min: 4, max: 6, actions: [] },
    ];
    const npc = { ...newImageEl('m'), name: 'Troll', role: { class: 'npc' as const, actions: [dice(rows())] } };
    screen.slide.elements.push(npc);
    const lines = (from: string) =>
      validate(g)
        .filter((p) => p.text.includes(from) && p.text.includes('Roll d6'))
        .map((p) => [p.text, p.level, p.quiet?.text]);
    expect(lines('Troll')).toEqual([
      ['Quest: a roll on “Troll” on “Cave”: Roll d6: totals 1 to 3 have no result', 'info', undefined],
      ['Quest: a roll on “Troll” on “Cave”: Roll d6: 5 and 6 are in two results (the first wins)', 'warn', undefined],
    ]);
    // (A secret object's name, in one window: "a hidden object".)
    npc.secret = true;
    expect(lines('Troll').map((l) => l[2])).toEqual([
      'Quest: a roll on a hidden object on “Cave”: Roll d6: totals 1 to 3 have no result',
      'Quest: a roll on a hidden object on “Cave”: Roll d6: 5 and 6 are in two results (the first wins)',
    ]);
    const w = newWheel('Luck');
    w.segments[0].actions = [dice(rows())];
    g.wheels = [w];
    expect(lines('Wheel “Luck”').map((l) => l[0])).toEqual([
      'Wheel “Luck”: a slice’s Roll d6: totals 1 to 3 have no result',
      'Wheel “Luck”: a slice’s Roll d6: 5 and 6 are in two results (the first wins)',
    ]);
  });
});

describe('a roll’s results in a show (HOST-UX-SPEC 3.4)', () => {
  /** Ann and Bob on a board with a Shadow Realm whose roll escapes on 5 or more to Bonus: Ann's turn, Ann in the zone. */
  function playing() {
    const game = newGame();
    game.players = ['Ann', 'Bob'].map((name, i) => ({ id: 'ab'[i], name, color: '#e6194b' }));
    const round = newBoardGameRound('Board');
    round.spaces[3].name = 'Bonus';
    round.spaces[3].onLand = [{ id: 'l', do: 'score', amount: 100, who: 'party' }];
    const send: Action = { id: 'g', do: 'goto', space: round.spaces[3].id };
    const roll = dice([
      { id: 'a', min: 5, label: 'escape', actions: [send] },
      { id: 'b', max: 2, actions: [{ id: 's', do: 'skip' }] },
    ]);
    round.zones.push({ id: 'z', name: 'Shadow Realm', slide: { background: {}, elements: [] }, actions: [{ id: 'n', do: 'note', text: 'Roll 5+' }, roll] });
    game.rounds.push(round);
    const session = newSession(game);
    goToRound(session, game, 0);
    const live = newLive();
    const bs = () => session.boardgames![round.id];
    sendNow(game, session, ['a'], { zone: 'z' });
    const where = { game, session, live, selected: [], teams: false, dual: false };
    /** The zone's roll for Ann, its total set. */
    const rollFor = (total: number) => {
      runZoneAction(game, session, live, round.zones[0], roll, ['a'], [], true, 'zone-turn');
      const o = live.overlay!;
      if (o.kind !== 'dice' || !o.roll) throw new Error('no roll');
      o.roll = { dice: [{ sides: 6, value: total }], total };
      return o;
    };
    return { game, session, round, live, bs, where, rollFor, roll };
  }

  it('the zone’s roll is its first roll; the roll carries the rows, for Ann, its total shown', () => {
    const { round, bs, rollFor, roll } = playing();
    expect(zoneOf(round, bs(), 'a')?.name).toBe('Shadow Realm');
    expect(zoneRollOf(round.zones[0])).toBe(roll);
    const o = rollFor(5);
    expect([o.results?.length, o.tagged, o.preset.showTotal]).toEqual([2, ['a'], true]);
    expect(rollRow(o)?.row?.id).toBe('a');
  });

  it('its row runs as one step for Ann, the dice go, the stage says “Ann rolled 5: escape”; Undo takes it all back', () => {
    const { game, session, round, live, bs, where, rollFor } = playing();
    rollFor(5);
    runRollResult(where);
    expect(live.overlay).toBeNull();
    expect(bs().positions.a).toEqual({ space: round.spaces[3].id });
    expect(bs().said).toBe('Ann rolled 5: escape');
    undoAction(session, game);
    expect(bs().positions.a).toEqual({ zone: 'z' });
    expect(bs().said).toBeUndefined();
    redoAction(session, game);
    expect(bs().said).toBe('Ann rolled 5: escape');
    // (Next turn ▶ clears it.)
    nextTurn(bs());
    expect(bs().said).toBeUndefined();
  });

  it('no row: the dice go, the stage says the roll, no step; a row’s words are what it does when it has none', () => {
    const { game, session, live, bs, where, rollFor } = playing();
    const steps = session.actionLog?.length ?? 0;
    rollFor(3);
    expect(runRollResult(where)).toBe('d6: 3, no result');
    expect([live.overlay, bs().said, session.actionLog?.length ?? 0]).toEqual([null, 'Ann rolled 3', steps]);
    rollFor(1);
    const row = rollRow(live.overlay)!.row!;
    expect(resultWords(game, session, row, true)).toBe('Skip next turn');
    expect(rowSelfRuns(game, row)).toBe(true);
    runRollResult(where);
    expect(bs().said).toBe('Ann rolled 1: Skip next turn');
    expect(bs().skips?.a).toBe(1);
  });

  it('a secret space not shown yet is “? (secret)” in the row’s words: the stage’s line, and in one window the panel’s', () => {
    const { game, session, round, live, bs, where, rollFor } = playing();
    round.spaces[3].secret = true;
    const row = round.zones[0].actions![1];
    if (row.do !== 'dice') throw new Error('no roll');
    delete row.results![0].label;
    rollFor(5);
    const r = rollRow(live.overlay)!.row!;
    expect([resultWords(game, session, r, true), resultWords(game, session, r, false)]).toEqual(['Send to ? (secret)', 'Send to Bonus']);
    const told = runRollResult(where);
    expect(bs().positions.a).toEqual({ space: round.spaces[3].id });
    expect(bs().said).toBe('Ann rolled 5: Send to ? (secret)');
    expect(told).not.toContain('Bonus');
    const step = session.actionLog!.at(-1)!;
    expect([stepText(step, false), stepText(step, true)]).toEqual(['d6 → 5 or more: Send to Bonus', 'd6 → 5 or more: Send to ? (secret)']);
  });

  it('after a move this turn the line is the move’s own (last.said); D again keeps the rows', () => {
    const { game, session, live, bs, where } = playing();
    sendNow(game, session, ['a'], { space: boardNow(game, session).round!.spaces[0].id });
    moveNow(game, session, 1);
    const roll = dice([{ id: 'a', min: 1, label: 'yes', actions: [] }]);
    runAction({ game, session, live, selected: [], chosen: ['a'], teams: false }, roll);
    rollDice(live, session, (live.overlay as Extract<typeof live.overlay, { kind: 'dice' }>)!.preset, false, true);
    expect(rollRow(live.overlay)?.row?.id).toBe('a');
    runRollResult(where);
    expect([bs().last?.said?.startsWith('Ann rolled'), bs().said]).toEqual([true, undefined]);
    // (Dice of another button, with none, aren't given the last one's rows.)
    runAction({ game, session, live, selected: [], chosen: ['a'], teams: false }, { id: 'q', do: 'dice', dice: 'd6' });
    expect(rollRow(live.overlay)).toBeNull();
    rollDice(live, session, quickDice(6, 1));
    expect(rollRow(live.overlay)).toBeNull();
  });

  it('only D or ↻ Roll again keeps the rows and who they’re for: a d6 from the tools row, the same name, starts bare', () => {
    const { live, session, rollFor } = playing();
    rollFor(5);
    const up = live.overlay as Extract<typeof live.overlay, { kind: 'dice' }>;
    expect([up.name, up.preset.id, up.tagged]).toEqual(['d6', 'quick', ['a']]);
    rollDice(live, session, quickDice(6, 1));
    const bare = live.overlay as Extract<typeof live.overlay, { kind: 'dice' }>;
    expect([bare.results, bare.tagged]).toEqual([undefined, undefined]);
    rollFor(5);
    rollDice(live, session, up.preset, false, true);
    const again = live.overlay as Extract<typeof live.overlay, { kind: 'dice' }>;
    expect([again.results?.length, again.tagged]).toEqual([2, ['a']]);
  });

  it('a zone whose Leaving ends the turn: sent out on their turn, it’s played (Next turn ▶); off, they then roll and move', () => {
    const { session, bs, where, rollFor, round } = playing();
    rollFor(6);
    runRollResult(where);
    expect(turnPlayed(bs())).toBe(false);
    undoAction(session, where.game);
    round.zones[0].leaveEndsTurn = true;
    rollFor(6);
    runRollResult(where);
    expect([turnPlayed(bs()), bs().last?.byHand, bs().last?.landed]).toEqual([true, true, round.spaces[3].id]);
  });

  it('a row for the selected players with nobody selected asks, whose turn it is or not: the dice stay, no step', () => {
    const { game, session, live, bs, where, rollFor } = playing();
    const o = rollFor(3);
    o.results = [{ id: 'p', min: 1, actions: [{ id: 'sc', do: 'score', amount: 7, who: 'selected' }] }];
    const steps = session.actionLog?.length ?? 0;
    expect(runRollResult(where)).toBe('Pick who it’s for first (1–9), then press again');
    expect([live.overlay, score(session, 'a'), score(session, 'b'), session.actionLog?.length ?? 0, bs().said]).toEqual([o, 0, 0, steps, undefined]);
    runRollResult({ ...where, selected: ['b'] });
    expect([live.overlay, score(session, 'a'), score(session, 'b')]).toEqual([null, 0, 7]);
  });

  it('a one of a kind someone else holds: not given, so the line leaves it out; nothing left, it says the roll', () => {
    const { game, session, live, bs, where, rollFor } = playing();
    const crown = { ...newStatField('Crown', 'number'), id: 'crown', unique: true as const };
    const coin = { ...newStatField('Coins', 'number'), id: 'coin' };
    game.statFields = [crown, coin];
    const give = { id: 'cr', do: 'stat', field: 'crown', op: 'add', amount: 1, who: 'party' } as const;
    const rows = (actions: Action[]): RollResult[] => [{ id: 'p', min: 1, actions }];
    rollFor(3).results = rows([give]);
    runRollResult(where);
    expect([statNumber(game, session, 'a', crown), bs().said]).toEqual([1, 'Ann rolled 3: Crown +1']);
    // (Bob's roll: Ann has it.)
    const o = rollFor(3);
    o.tagged = ['b'];
    o.results = rows([give]);
    expect(runRollResult(where)).toBe('Ann has Crown: not given');
    expect([statNumber(game, session, 'b', crown), bs().said, live.overlay]).toEqual([0, 'Bob rolled 3', null]);
    // (With another button that was given: the line says that one only.)
    const o2 = rollFor(3);
    o2.tagged = ['b'];
    o2.results = rows([give, { id: 'cn', do: 'stat', field: 'coin', op: 'add', amount: 2, who: 'party' }]);
    runRollResult(where);
    expect([statNumber(game, session, 'b', coin), bs().said]).toEqual([2, 'Bob rolled 3: Coins +2']);
  });

  it('a zone’s Leaving ends the turn is true or absent', () => {
    const g = newGame();
    const round = newBoardGameRound('Board');
    round.zones.push({ id: 'z', name: 'Z', slide: { background: {}, elements: [] }, leaveEndsTurn: 'yes' as unknown as true });
    round.zones.push({ id: 'y', name: 'Y', slide: { background: {}, elements: [] }, leaveEndsTurn: true });
    g.rounds.push(round);
    migrateGame(g);
    const zones = (g.rounds[0] as typeof round).zones;
    expect(zones.map((z) => z.leaveEndsTurn)).toEqual([undefined, true]);
  });
});

describe('a roll’s result for “Host picks who” with nobody to go to (HOST-UX-SPEC 4.3)', () => {
  it('the dice stay up and it asks who; picked, the same press runs it for them and the dice go', () => {
    const game = newGame();
    game.players = ['Ann', 'Bob'].map((name, i) => ({ id: 'ab'[i], name, color: '#e6194b' }));
    const session = newSession(game);
    goToRound(session, game, 0);
    const live = newLive();
    rollDice(live, session, quickDice(6, 1));
    const o = live.overlay as Extract<typeof live.overlay, { kind: 'dice' }>;
    o.results = [{ id: 'r', min: 1, actions: [{ id: 'p', do: 'score', amount: 7, who: 'ask' }] }];
    o.roll = { dice: [{ sides: 6, value: 3 }], total: 3 };
    const where = { game, session, live, selected: [] as string[], teams: false, dual: false };
    expect(runRollResult(where)).toBe('Pick who it’s for first (1–9), then press again');
    expect([live.overlay, score(session, 'a'), score(session, 'b')]).toEqual([o, 0, 0]);
    runRollResult({ ...where, selected: ['b'] });
    expect([live.overlay, score(session, 'a'), score(session, 'b')]).toEqual([null, 0, 7]);
  });

  it('a row with nobody to pick (everyone, or nothing for players) still runs at once', () => {
    const game = newGame();
    game.players = ['Ann', 'Bob'].map((name, i) => ({ id: 'ab'[i], name, color: '#e6194b' }));
    const session = newSession(game);
    goToRound(session, game, 0);
    const live = newLive();
    rollDice(live, session, quickDice(6, 1));
    const o = live.overlay as Extract<typeof live.overlay, { kind: 'dice' }>;
    o.results = [{ id: 'r', min: 1, actions: [{ id: 'p', do: 'score', amount: 7, who: 'all' }] }];
    o.roll = { dice: [{ sides: 6, value: 3 }], total: 3 };
    runRollResult({ game, session, live, selected: [], teams: false, dual: false });
    expect([live.overlay, score(session, 'a'), score(session, 'b')]).toEqual([null, 7, 7]);
  });
});
