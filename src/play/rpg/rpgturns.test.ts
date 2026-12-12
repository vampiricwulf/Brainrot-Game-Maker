// An adventure that takes turns (HOST-UX-SPEC 3.4): RpgRound.turns, whose turn it is (the picker, in seat order), the
// blue button's Next turn ▶, and a "Host picks who" button starting on that player.
import { describe, expect, it } from 'vitest';
import { migrateGame, newGame, newRound, newShapeEl, type Game, type RpgRound, type Session, type SlideElement } from '../../lib/model';
import { ensureWorld, newRpgRound } from '../../lib/rpg';
import { goToRound, newSession } from '../../lib/session';
import { newLive } from '../../lib/live';
import { newStatField, redoAction, statNumber, undoAction } from '../../lib/toolset';
import { prevInTurn, rpgTurn, rpgTurns, whosUp } from '../../lib/picker';
import { mainStep } from '../host/goon';
import { objectActs, rpgTurnNow } from './hostops';
import type { GoActs, GoCtx } from '../host/goon';

/** The blue button's reading of this moment: only the turn's two acts are pressed here. */
function goCtx(game: Game, session: Session, acts: Partial<GoActs> = {}): GoCtx {
  const act = new Proxy(acts, { get: (t, k) => t[k as keyof GoActs] ?? (() => {}) }) as GoActs;
  return {
    session,
    game,
    dual: false,
    live: newLive(),
    now: 0,
    selected: [],
    amount: null,
    marks: {},
    buzzing: false,
    buzz: null,
    tie: [],
    everyone: false,
    answers: null,
    phones: [],
    judgeAll: null,
    clockUp: false,
    cards: [],
    ddHidden: false,
    worthHidden: false,
    wagerLimitsOff: false,
    ddPhone: false,
    partner: null,
    final: { teams: false, wagerPhones: [], clock: null },
    board: null,
    act,
  };
}

/** A Jeopardy round, then an adventure (with Players take turns, unless `turns` is false), entered and started. */
function setup(turns = true): { game: Game; session: Session; round: RpgRound } {
  const game = newGame();
  game.players = ['Ann', 'Bob', 'Cat'].map((name, i) => ({ id: `p${i}`, name, color: '#e6194b' }));
  const round = newRpgRound(game);
  if (turns) round.turns = true;
  game.rounds = [newRound('Jeopardy!'), round];
  const session = newSession(game);
  session.currentPickerId = 'p2';
  goToRound(session, game, 1);
  session.intro = null;
  ensureWorld(session, game, round);
  return { game, session, round };
}

describe('an adventure that takes turns (HOST-UX-SPEC 3.4)', () => {
  it('starts on the first seat as it’s first entered; coming back keeps whose turn it was; off, the picker stays', () => {
    const { game, session } = setup();
    expect([rpgTurns(game, session), whosUp(game, session)]).toEqual([true, 'p0']);
    rpgTurn(session);
    goToRound(session, game, 0);
    goToRound(session, game, 1);
    expect(whosUp(game, session)).toBe('p1');
    const off = setup(false);
    expect([rpgTurns(off.game, off.session), whosUp(off.game, off.session)]).toEqual([false, 'p2']);
  });

  it('Next turn ▶ goes round the seats, ◀ Previous turn back; one step each, said as “Bob’s turn”', () => {
    const { game, session } = setup();
    rpgTurnNow(session, 1);
    expect([session.currentPickerId, session.actionLog?.at(-1)?.text]).toEqual(['p1', 'Bob’s turn']);
    rpgTurnNow(session, 1);
    rpgTurnNow(session, 1);
    expect(session.currentPickerId).toBe('p0');
    rpgTurnNow(session, -1);
    expect(session.currentPickerId).toBe('p2');
    undoAction(session, game);
    expect(session.currentPickerId).toBe('p0');
    redoAction(session, game);
    expect(session.currentPickerId).toBe('p2');
    // (Nobody's turn, or theirs who left: the first seat's; the seat before the first is the last.)
    session.currentPickerId = 'gone';
    expect(rpgTurn(session, 1)).toBe('p0');
    expect(prevInTurn(['a', 'b', 'c'], 'a')).toBe('c');
    expect(prevInTurn(['a', 'b', 'c'], undefined)).toBe('c');
    expect(prevInTurn([], 'a')).toBeUndefined();
  });

  it('the blue button is Next turn ▶ (N), ◀ Previous turn beside it; without the rule, none', () => {
    const { game, session } = setup();
    const did: string[] = [];
    const ctx = () => goCtx(game, session, { nextTurn: () => did.push('next'), prevTurn: () => did.push('prev') });
    const st = mainStep(ctx())!;
    expect([st.id, st.verb.label, st.key, st.nothing, st.also?.map((a) => a.verb.label)]).toEqual([
      'turn',
      'Next turn ▶',
      'N',
      '✓ Ann’s turn is played',
      ['◀ Previous turn'],
    ]);
    st.run();
    st.also![0].run();
    expect(did).toEqual(['next', 'prev']);
    const off = setup(false);
    expect(mainStep(goCtx(off.game, off.session))).toBeNull();
  });

  it('a “Host picks who” button starts on whose turn it is, when they’re here; picked on the card, those picked; else it asks', () => {
    const { game, session } = setup();
    session.currentPickerId = 'p1';
    const screen = game.worlds![0].maps[0].screens[0];
    game.statFields = [{ ...newStatField('HP'), id: 'hp', start: 5 }];
    const npc: SlideElement = {
      ...newShapeEl('rect'),
      name: 'Old Man',
      role: { class: 'npc', actions: [{ id: 'h', do: 'stat', field: 'hp', op: 'add', amount: -1, who: 'ask' }] },
    };
    screen.slide.elements.push(npc);
    const hp = game.statFields[0];
    const run = { live: newLive(), selected: [] };
    objectActs(game, session, npc.id, run, null)[0].run();
    expect(['p0', 'p1', 'p2'].map((id) => statNumber(game, session, id, hp))).toEqual([5, 4, 5]);
    objectActs(game, session, npc.id, run, ['p2'])[0].run();
    expect(['p0', 'p1', 'p2'].map((id) => statNumber(game, session, id, hp))).toEqual([5, 4, 4]);
    expect(objectActs(game, session, npc.id, run, null)[0].label).toBe('HP −1 → Bob');
    // (Without the rule, nobody picked or selected: it asks, HOST-UX-SPEC 4.3; everyone here is a choice on the card.)
    const off = setup(false);
    off.game.worlds![0].maps[0].screens[0].slide.elements.push(npc);
    off.game.statFields = [hp];
    const [ask] = objectActs(off.game, off.session, npc.id, run, null);
    expect([ask.label, ask.asks, ask.run().text]).toEqual(['HP −1 → ?', 'who', 'Pick who it’s for first']);
    expect(['p0', 'p1', 'p2'].map((id) => statNumber(off.game, off.session, id, hp))).toEqual([5, 5, 5]);
    objectActs(off.game, off.session, npc.id, run, ['p0', 'p1', 'p2'])[0].run();
    expect(['p0', 'p1', 'p2'].map((id) => statNumber(off.game, off.session, id, hp))).toEqual([4, 4, 4]);
  });

  it('a kept show’s turns mark that isn’t true is dropped', () => {
    const { game, round } = setup();
    (round as { turns?: unknown }).turns = 'yes';
    migrateGame(game);
    expect(round.turns).toBeUndefined();
  });
});
