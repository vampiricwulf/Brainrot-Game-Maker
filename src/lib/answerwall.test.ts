import { describe, expect, it } from 'vitest';
import { runAction } from './actions';
import { answerWall, fitWall, normAnswer, wallQuestion } from './answerwall';
import { answerRoundId } from './buzz';
import { newLive } from './live';
import { getClue, textSlide, type Session } from './model';
import { applyScore, askTag, logZero, newSession, openClue, startTiebreaker, tbTag } from './session';
import { jeopardyGame } from './testgame';

const NAMES = ['Ann', 'Bob', 'Cy', 'Dee', 'Eve'];

function wall(texts: Record<string, string>, { names = false, revealed = true } = {}) {
  const game = jeopardyGame();
  game.players = NAMES.map((name, i) => ({ id: name.toLowerCase(), name, color: `#00000${i}` }));
  const session = newSession(game);
  const ref = { round: 0, cat: 0, row: 0 };
  openClue(session, ref, game);
  const clue = getClue(game, ref)!.clue.id;
  session.revealed = revealed;
  session.remote = {
    code: 'ROOM',
    hostToken: 't',
    base: 'https://example.test',
    answers: {
      id: answerRoundId(session, clue),
      seats: Object.fromEntries(Object.entries(texts).map(([id, text], n) => [id, { text, n, by: `${id}'s phone person` }])),
    },
  };
  session.answerWall = { clue, ...(names ? { names: true as const } : {}) };
  return { game, session, clue };
}

describe('normAnswer: one group for one answer, however it was typed', () => {
  it('case, spaces, punctuation and accents', () => {
    expect(new Set(['Doge', ' doge! ', 'DOGE', 'dögé', 'd.o.g.e'].map(normAnswer)).size).toBe(2);
    expect(normAnswer('  The   Doge!! ')).toBe('the doge');
    expect(normAnswer('dögé')).toBe('doge');
    expect(normAnswer('🐶🐶')).toBe('🐶🐶');
    expect(normAnswer('3.14')).toBe('3 14');
  });
});

describe('the answers wall', () => {
  it('groups the answers, most written first, as the first player spelled it; no names unless the host asked', () => {
    const { game, session } = wall({ ann: 'Doge', bob: 'cheems', cy: ' doge!', dee: 'DOGE', eve: '' });
    expect(answerWall(game, session)).toEqual({
      rows: [
        { text: 'Doge', count: 3 },
        { text: 'cheems', count: 1 },
      ],
      more: 0,
    });
  });

  it('with names: the players’ (teams’) names in seat order, never who on the team typed it', () => {
    const { game, session } = wall({ bob: 'Doge', ann: 'doge', cy: 'Cheems' }, { names: true });
    const shown = answerWall(game, session)!;
    expect(shown.rows).toEqual([
      { text: 'doge', count: 2, names: ['Ann', 'Bob'] },
      { text: 'Cheems', count: 1, names: ['Cy'] },
    ]);
    expect(JSON.stringify(shown)).not.toContain('phone person');
  });

  it('marks: right or wrong when everyone who wrote it was marked so; mixed or not judged, none', () => {
    const { game, session, clue } = wall({ ann: 'Doge', bob: 'doge', cy: 'Cheems', dee: 'Shiba', eve: 'shiba' });
    applyScore(session, game, ['ann', 'bob'], 200, 'Memes $200', clue);
    logZero(session, ['cy'], 'Memes $200', clue, false);
    applyScore(session, game, ['dee'], 200, 'Memes $200', clue);
    expect(answerWall(game, session)!.rows).toEqual([
      { text: 'Doge', count: 2, mark: 'right' },
      { text: 'Shiba', count: 2 },
      { text: 'Cheems', count: 1, mark: 'wrong' },
    ]);
  });

  it('at most `cap` rows: the rest are counted ("+N")', () => {
    const { game, session } = wall({ ann: 'a', bob: 'b', cy: 'c', dee: 'd', eve: 'e' });
    expect(answerWall(game, session, 3)).toEqual({ rows: ['a', 'b', 'c'].map((text) => ({ text, count: 1 })), more: 2 });
  });

  it('fail closed: nothing before the reveal, without the host’s press, for another clue, or from another answer round', () => {
    expect(answerWall(...pair(wall({ ann: 'Doge' }, { revealed: false })))).toBeNull();
    const off = wall({ ann: 'Doge' });
    off.session.answerWall = null;
    expect(answerWall(off.game, off.session)).toBeNull();
    const other = wall({ ann: 'Doge' });
    other.session.answerWall = { clue: 'another' };
    expect(answerWall(other.game, other.session)).toBeNull();
    const closed = wall({ ann: 'Doge' });
    closed.session.currentClue = null;
    expect(answerWall(closed.game, closed.session)).toBeNull();
    const stale = wall({ ann: 'Doge' });
    stale.session.remote!.answers!.id = 'an older round';
    expect(answerWall(stale.game, stale.session)).toEqual({ rows: [], more: 0 });
  });
});

const pair = (w: { game: ReturnType<typeof jeopardyGame>; session: Session }) => [w.game, w.session] as const;

describe('the answers wall on a clue with multiple choices: counts on the A–F strip', () => {
  function choiceWall(texts: Record<string, string>, opts: { names?: boolean; revealed?: boolean } = {}, picks: Record<string, string> = {}) {
    const w = wall(texts, opts);
    const clue = getClue(w.game, { round: 0, cat: 0, row: 0 })!.clue;
    if (clue.type !== 'standard') throw new Error('a standard clue');
    clue.everyone = true;
    clue.choices = [
      { id: 'a', text: 'Doge' },
      { id: 'b', text: 'Cheems', right: true },
      { id: 'c', text: 'Shiba' },
    ];
    for (const [id, pick] of Object.entries(picks)) w.session.remote!.answers!.seats[id].pick = pick;
    return w;
  }

  it('how many picked each choice (the one sent, else the one the words name), every choice there; no rows', () => {
    const w = choiceWall({ ann: 'Doge', bob: 'b', cy: 'whatever', dee: '' }, {}, { cy: 'b', dee: 'a' });
    expect(answerWall(w.game, w.session)).toEqual({ rows: [], more: 0, picks: { a: { count: 2 }, b: { count: 2 }, c: { count: 0 } } });
  });

  it('answers that name no choice aren’t counted, nor shown', () => {
    const w = choiceWall({ ann: 'Doge', bob: 'a cat', cy: 'Cheems!' });
    expect(answerWall(w.game, w.session)!.picks).toEqual({ a: { count: 1 }, b: { count: 0 }, c: { count: 0 } });
  });

  it('with names: the players’ (teams’) names in seat order, never who on the team picked it', () => {
    const w = choiceWall({ cy: 'a', ann: 'Doge', bob: 'c' }, { names: true });
    const shown = answerWall(w.game, w.session)!;
    expect(shown.picks).toEqual({ a: { count: 2, names: ['Ann', 'Cy'] }, b: { count: 0, names: [] }, c: { count: 1, names: ['Bob'] } });
    expect(JSON.stringify(shown)).not.toContain('phone person');
  });

  it('fail closed as the typed wall: nothing before the reveal; answers from another round count nobody', () => {
    expect(answerWall(...pair(choiceWall({ ann: 'Doge' }, { revealed: false })))).toBeNull();
    const stale = choiceWall({ ann: 'Doge' });
    stale.session.remote!.answers!.id = 'an older round';
    expect(answerWall(stale.game, stale.session)).toEqual({ rows: [], more: 0, picks: { a: { count: 0 }, b: { count: 0 }, c: { count: 0 } } });
  });

  it('choices kept on a clue that isn’t ✍ any more: the typed wall', () => {
    const w = choiceWall({ ann: 'Doge' });
    const clue = getClue(w.game, { round: 0, cat: 0, row: 0 })!.clue;
    if (clue.type === 'standard') clue.everyone = false;
    expect(answerWall(w.game, w.session)).toEqual({ rows: [{ text: 'Doge', count: 1 }], more: 0 });
  });

  it('fitWall keeps the counts', () => {
    const w = choiceWall({ ann: 'Doge' });
    expect(fitWall(answerWall(w.game, w.session)!, 2).picks).toEqual({ a: { count: 1 }, b: { count: 0 }, c: { count: 0 } });
  });
});

describe('fitWall: the wall in so many boxes, "+N more" in the last', () => {
  const rows = (n: number) => Array.from({ length: n }, (_, i) => ({ text: `a${i}`, count: 1 }));
  it('all of them when they fit; else one box less and the rest counted', () => {
    expect(fitWall({ rows: rows(8), more: 0 }, 8)).toEqual({ rows: rows(8), more: 0 });
    expect(fitWall({ rows: rows(8), more: 3 }, 8)).toEqual({ rows: rows(7), more: 4 });
    expect(fitWall({ rows: rows(2), more: 0 }, 8)).toEqual({ rows: rows(2), more: 0 });
  });
});

describe('the answers wall on a ✍ question pop-up: keyed by its tag (the Question on air)', () => {
  /** A ✍ question pop-up up on a board, its answers in (`texts`), with its wall up once `revealed`. */
  function popWall(texts: Record<string, string>, { revealed = true, everyone = true, choices = false } = {}) {
    const game = jeopardyGame();
    game.players = NAMES.map((name, i) => ({ id: name.toLowerCase(), name, color: `#00000${i}` }));
    const session = newSession(game);
    session.intro = null;
    runAction(
      { game, session, live: newLive(), selected: [] },
      {
        id: 'q1',
        do: 'question',
        question: textSlide('Name a good boy'),
        answer: textSlide('Doge'),
        everyone,
        ...(choices
          ? {
              choices: [
                { id: 'a', text: 'Doge', right: true },
                { id: 'b', text: 'Cheems' },
              ],
            }
          : {}),
      },
      'Riddle cat: Ask the question',
    );
    const asked = session.asked!;
    asked.revealed = revealed;
    const tag = askTag(asked);
    session.remote = {
      code: 'ROOM',
      hostToken: 't',
      base: 'https://example.test',
      answers: {
        id: answerRoundId(session, tag),
        seats: Object.fromEntries(Object.entries(texts).map(([id, text], n) => [id, { text, n }])),
      },
    };
    session.answerWall = { clue: tag };
    return { game, session, asked, tag };
  }

  it('its answers grouped, its marks counted since it came up', () => {
    const { game, session, asked, tag } = popWall({ ann: 'Doge', bob: 'doge', cy: 'Cheems' });
    // (A mark from before it came up, under the same tag, doesn't count.)
    session.scoreLog.push({ id: 'old', ts: asked.at - 1, playerId: 'cy', delta: 100, reason: 'old', clueId: tag });
    applyScore(session, game, ['ann', 'bob'], 100, 'Riddle cat', tag);
    expect(wallQuestion(game, session, tag)).toMatchObject({ home: 'asked', tag });
    expect(answerWall(game, session)).toEqual({
      rows: [
        { text: 'Doge', count: 2, mark: 'right' },
        { text: 'Cheems', count: 1 },
      ],
      more: 0,
    });
  });

  it('with multiple choices: how many picked each', () => {
    const { game, session } = popWall({ ann: 'Doge', bob: 'Cheems', cy: 'doge' }, { choices: true });
    expect(answerWall(game, session)).toEqual({ rows: [], more: 0, picks: { a: { count: 2 }, b: { count: 1 } } });
  });

  it('fail closed: none before its answer is up, on a pop-up played out loud, once it’s put away, or for another firing', () => {
    expect(answerWall(...pair(popWall({ ann: 'Doge' }, { revealed: false })))).toBeNull();
    expect(answerWall(...pair(popWall({ ann: 'Doge' }, { everyone: false })))).toBeNull();
    const away = popWall({ ann: 'Doge' });
    away.session.asked = null;
    expect(answerWall(away.game, away.session)).toBeNull();
    const other = popWall({ ann: 'Doge' });
    other.session.answerWall = { clue: 'ask:an-earlier-firing' };
    expect(answerWall(other.game, other.session)).toBeNull();
  });

  it('a clue’s wall still reads with a pop-up over it; never the tiebreaker’s', () => {
    const w = wall({ ann: 'Doge' });
    runAction(
      { game: w.game, session: w.session, live: newLive(), selected: [] },
      { id: 'q2', do: 'question', question: textSlide('?'), answer: textSlide('!') },
    );
    expect(wallQuestion(w.game, w.session, w.clue)).toMatchObject({ home: 'clue', tag: w.clue });
    expect(answerWall(w.game, w.session)).toEqual({ rows: [{ text: 'Doge', count: 1 }], more: 0 });
    const t = wall({ ann: '97' });
    t.game.tiebreaker = { questionSlide: textSlide('Closest to 100'), answerSlide: textSlide('97'), everyone: true };
    startTiebreaker(t.session);
    t.session.tiebreakerRevealed = true;
    t.session.answerWall = { clue: tbTag(t.session) };
    expect(wallQuestion(t.game, t.session, tbTag(t.session))).toBeNull();
    expect(answerWall(t.game, t.session)).toBeNull();
  });
});
