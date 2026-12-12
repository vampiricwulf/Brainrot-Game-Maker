import { describe, expect, it } from 'vitest';
import { newGame, newRound, type Game, type Session } from '../lib/model';
import { newBoardGameRound } from '../lib/boardgame';
import { goToRound, newSession } from '../lib/session';
import { setPicker } from '../lib/toolset';
import { setTurn } from './boardgame/bgops';
import { START_FIRST } from './rpg/hostops';
import { whosUp } from '../lib/picker';
import { makeUp, passUp, rollUp, upWords, wheelUp, type UpHost } from './whosup';
import { FLOW } from './host/verbs';

/** Ann, Bob and Cat on a board (round 0) and a board game (round 1); the host's screen, faked: what it was asked. */
function show(round: 0 | 1, over: Partial<UpHost> = {}) {
  const game: Game = newGame();
  game.players = ['Ann', 'Bob', 'Cat'].map((name, i) => ({ id: 'abc'[i], name, color: '#e6194b' }));
  game.rounds = [newRound('Jeopardy!'), newBoardGameRound('Race')];
  const session: Session = newSession(game);
  goToRound(session, game, round);
  delete session.intro;
  const did: string[] = [];
  const h: UpHost = {
    game,
    session,
    setPicker: (id, how) => {
      did.push(`picker ${id}${how ?? ''}`);
      setPicker(session, id, how);
    },
    setTurn: (id) => {
      did.push(`turn ${id}`);
      setTurn(game, session, id);
    },
    nextPicker: () => did.push('next seat'),
    nextTurn: () => did.push('next turn'),
    mainId: round === 1 ? 'turn' : undefined,
    mainLabel: round === 1 ? FLOW.nextTurn.label : undefined,
    rolloff: (ids) => did.push(`roll ${ids.join()}`),
    hint: (m) => did.push(`hint ${m}`),
    announce: (m) => did.push(`say ${m}`),
    ...over,
  };
  const turn = () => {
    const bs = session.boardgames?.[game.rounds[1].id];
    return bs?.order[bs.turn];
  };
  return { game, session, h, did, turn };
}

describe('who’s up: one set of verbs, routed by the round', () => {
  it('on a board, P then a number makes them the picker and says so', () => {
    const { h, did, session } = show(0);
    makeUp(h, 'b');
    expect(did).toEqual(['picker b', 'say Bob picks next']);
    expect(session.currentPickerId).toBe('b');
  });

  it('in a board game, P then a number makes it their turn, and never writes the picker', () => {
    const { h, did, session, turn } = show(1);
    makeUp(h, 'c');
    expect(did).toEqual(['turn c', 'say Cat’s turn']);
    expect([turn(), session.currentPickerId]).toEqual(['c', undefined]);
    // (A player who isn't there: nothing.)
    makeUp(h, 'zz');
    expect(did).toHaveLength(2);
  });

  it('under a board game’s title card P then N waits, as ▶ Move does; with ✎ Edit board or a tool up the turn changes', () => {
    const t = show(1);
    t.session.intro = { stage: 'title', revealed: 0 };
    makeUp(t.h, 'b');
    expect(t.did).toEqual([`hint ${START_FIRST}`]);
    for (const over of [{ editing: true }, { mainId: 'tool' }]) {
      const u = show(1, over);
      makeUp(u.h, 'b');
      expect(u.turn(), JSON.stringify(over)).toBe('b');
    }
  });

  it('a roll-off’s winner goes in at once, quietly (the roll said it): the picker “(roll-off)”, or their turn', () => {
    const board = show(0);
    makeUp(board.h, 'c', true);
    expect(board.did).toEqual(['picker c (roll-off)']);
    expect(board.session.currentPickerId).toBe('c');
    const bg = show(1);
    bg.session.intro = { stage: 'title', revealed: 0 };
    makeUp(bg.h, 'c', true);
    expect([bg.did, bg.turn(), bg.session.currentPickerId]).toEqual([['turn c'], 'c', undefined]);
  });

  it('Shift+P: ★ the next seat on a board; Next turn ▶ (through its check) in a board game, only while that’s the blue button', () => {
    const board = show(0);
    passUp(board.h);
    expect(board.did).toEqual(['next seat']);
    const bg = show(1);
    passUp(bg.h);
    expect(bg.did).toEqual(['next turn']);
    const cases: [Partial<UpHost>, Partial<Session>, string][] = [
      [{ mainId: 'tool' }, {}, 'hint A wheel, dice or pop-up is up: N goes on from it'],
      [{ mainId: 'popreveal' }, {}, 'hint A wheel, dice or pop-up is up: N goes on from it'],
      [{ mainId: 'intro' }, { intro: { stage: 'title', revealed: 0 } }, 'hint The round hasn’t started: N starts it'],
      [{ mainId: undefined, editing: true }, {}, 'hint ✎ Edit board is open: Esc to play'],
      // (The turn not played: the blue button walks it, HOST-UX-SPEC 3.2.)
      [{ mainId: 'turnstep' }, {}, 'hint The turn isn’t played yet: N presses the blue button, or click Skip beside it'],
      // (A landing owing only instant things is a 'turn' step too: Shift+P never runs its points.)
      [{ mainLabel: '▶ Coin: Coins +2 ▶ next turn' }, {}, 'hint The turn isn’t played yet: N presses the blue button, or click Skip beside it'],
    ];
    for (const [over, sess, said] of cases) {
      const t = show(1, over);
      Object.assign(t.session, sess);
      passUp(t.h);
      expect(t.did, said).toEqual([said]);
      expect(t.session.currentPickerId).toBeUndefined();
    }
  });

  it('the board round after a board game starts with nobody picking: P, O and the wheel there only ever moved the turn', () => {
    const t = show(1);
    makeUp(t.h, 'b');
    makeUp(t.h, 'c', true);
    wheelUp(t.h, 'a');
    expect([t.turn(), t.session.currentPickerId]).toEqual(['a', undefined]);
    goToRound(t.session, t.game, 0);
    expect([t.session.phase, t.session.currentPickerId, whosUp(t.game, t.session)]).toEqual(['board', undefined, undefined]);
  });

  it('the 🎯 wheel’s 🎲 Make it their turn is P then their number: under the title card it waits; on a board ★ the picker', () => {
    const t = show(1);
    const was = t.turn();
    t.session.intro = { stage: 'title', revealed: 0 };
    wheelUp(t.h, 'b');
    expect([t.did, t.turn()]).toEqual([[`hint ${START_FIRST}`], was]);
    delete t.session.intro;
    wheelUp(t.h, 'b');
    expect([t.did.slice(1), t.turn(), t.session.currentPickerId]).toEqual([['turn b', 'say Bob’s turn'], 'b', undefined]);
    const board = show(0);
    wheelUp(board.h, 'c');
    expect([board.did, board.session.currentPickerId]).toEqual([['picker c', 'say Cat picks next'], 'c']);
  });

  it('O: everyone rolls (or the ones given)', () => {
    const { h, did } = show(1);
    rollUp(h);
    rollUp(h, ['a', 'c']);
    expect(did).toEqual(['roll a,b,c', 'roll a,c']);
  });

  it('says who’s up in the round’s words', () => {
    expect(upWords(show(0).game, show(0).session, 'a')).toBe('Ann picks next');
    const bg = show(1);
    expect(upWords(bg.game, bg.session, 'a')).toBe('Ann’s turn');
  });
});
