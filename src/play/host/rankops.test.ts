import { describe, expect, it } from 'vitest';
import { jeopardyGame } from '../../lib/testgame';
import { newId, textSlide, type BoardRound } from '../../lib/model';
import { applyRank, backToBoard, newSession, openClue } from '../../lib/session';
import { addItem, livePictureItem, setCover, STAGE_EVERY } from '../../lib/stageitems';
import { openWagerTile } from '../../lib/toolset';
import { WAGER_REF, wagerShow } from '../../lib/wagertile.fixtures';
import { coverHeading, rankBack, rankFor, rankKeyNow, rankPick, rankPreview, rankTie, rankWhyNot, rankedNow, unrankedCovers } from './rankops';

function setup() {
  const game = jeopardyGame();
  for (const name of ['Ann', 'Bo', 'Cy']) game.players.push({ id: newId(), name, color: '#000000' });
  const session = newSession(game);
  return { game, session, ids: session.players.map((p) => p.id) };
}

describe('🏅 Rank row', () => {
  it('ranks a cover by its label, the open clue by its name, else the round', () => {
    const { game, session } = setup();
    expect(rankFor(game, session)).toMatchObject({ key: 'round:0', heading: 'Jeopardy!', round: 0, order: [] });
    expect(rankFor(game, session, { id: 'c1', label: 'Scenario 3' })).toMatchObject({ key: 'cover#c1', heading: 'Scenario 3', cover: 'c1' });
    expect(coverHeading('2')).toBe('Card 2');
    openClue(session, { round: 0, cat: 0, row: 0 }, game);
    const id = (game.rounds[0] as BoardRound).categories[0].clues[0].id;
    expect(rankFor(game, session)?.key).toBe(id);
    expect(rankFor(game, session, { id: 'c1', label: 'A' })?.key).toBe(`${id}#c1`);
  });

  it("can't open on a Final, at the end, a Daily Double's splash, or before the round starts", () => {
    const { game, session, ids } = setup();
    session.phase = 'final';
    expect(rankWhyNot(game, session)).toBe('A Final has no placement points: its wagers decide');
    expect(rankFor(game, session)).toBeNull();
    const wager = wagerShow();
    openWagerTile(wager.session, wager.game, WAGER_REF);
    expect(rankWhyNot(wager.game, wager.session)).toBe('An Everyone wagers tile has no placement points: its wagers decide');
    session.phase = 'end';
    expect(rankWhyNot(game, session)).toBe('Nothing to rank now');
    session.phase = 'clue';
    session.dd = { stage: 'splash', playerId: ids[0] } as typeof session.dd;
    expect(rankWhyNot(game, session)).toBe('The Daily Double’s wager first');
  });

  it('numbers place players in turn, again takes them out; = ties with the one before; Backspace takes the last off', () => {
    let order = rankPick([], 'a');
    order = rankPick(order, 'b');
    expect(rankTie(order)).toEqual([{ id: 'a' }, { id: 'b', tie: true }]);
    expect(rankTie(rankTie(order))).toEqual(order);
    expect(rankTie([{ id: 'a' }])).toEqual([{ id: 'a' }]);
    order = rankTie(rankPick(order, 'c'));
    expect(rankPick(order, 'a')).toEqual([{ id: 'b' }, { id: 'c', tie: true }]);
    expect(rankBack(order)).toEqual([{ id: 'a' }, { id: 'b' }]);
  });

  it('previews the points and starts from the ranking already given', () => {
    const { game, session, ids } = setup();
    expect(rankPreview(game, 0, [{ id: ids[0] }, { id: ids[1], tie: true }, { id: ids[2] }])).toEqual([
      { id: ids[0], place: 1, points: 3 },
      { id: ids[1], place: 1, points: 3 },
      { id: ids[2], place: 3, points: 1 },
    ]);
    applyRank(session, game, 'round:0', 'Jeopardy!', [{ id: ids[2] }, { id: ids[0], tie: true }]);
    expect(rankedNow(session, 'round:0')).toEqual([{ id: ids[2] }, { id: ids[0], tie: true }]);
    expect(rankFor(game, session)?.order).toEqual([{ id: ids[2] }, { id: ids[0], tie: true }]);
  });
});

describe('🏅 ranked covers uncovered with no placements', () => {
  it('lists the uncovered ranked covers on stage with no ranking counted for them, by their label', () => {
    const { game, session, ids } = setup();
    const a = livePictureItem('a', { w: 100, h: 100 });
    const b = livePictureItem('b', { w: 100, h: 100 });
    const c = livePictureItem('c', { w: 100, h: 100 });
    setCover(a, { look: 'card', label: 'Scenario 1', ranked: true });
    setCover(b, { look: 'card', ranked: true });
    setCover(c, { look: 'card' });
    expect(unrankedCovers(game, session, undefined, [a, b, c])).toEqual([]);
    session.reveals = { [`item:${a.id}`]: true, [`item:${b.id}`]: true, [`item:${c.id}`]: true };
    expect(unrankedCovers(game, session, undefined, [a, b, c])).toEqual([
      { id: a.id, label: 'Scenario 1' },
      { id: b.id, label: 'Card 2' },
    ]);
    applyRank(session, game, `cover#${a.id}`, 'Scenario 1', [{ id: ids[0] }]);
    expect(unrankedCovers(game, session, undefined, [a, b, c]).map((x) => x.id)).toEqual([b.id]);
  });

  it('keeps a stage item ranked in a clue as the same ranking once the clue closes', () => {
    const { game, session, ids } = setup();
    const a = livePictureItem('a', { w: 100, h: 100 });
    setCover(a, { look: 'card', label: 'Scenario 1', ranked: true });
    addItem(session, STAGE_EVERY, a);
    session.reveals = { [`item:${a.id}`]: true };
    openClue(session, { round: 0, cat: 0, row: 0 }, game);
    const key = rankKeyNow(game, session, a.id);
    expect(key).toBe(`cover#${a.id}`);
    applyRank(session, game, key, 'Scenario 1', [{ id: ids[0] }, { id: ids[1] }]);
    backToBoard(session, game);
    expect(session.phase).toBe('board');
    expect(unrankedCovers(game, session, undefined, [a])).toEqual([]);
    expect(rankFor(game, session, { id: a.id, label: 'Scenario 1' })).toMatchObject({ key, order: [{ id: ids[0] }, { id: ids[1] }] });
  });

  it('ranks a question pop-up’s covered picture for each firing on its own (covered again, ranked again, the first kept)', () => {
    const { game, session, ids } = setup();
    const pic = livePictureItem('p', { w: 100, h: 100 });
    setCover(pic, { look: 'card', label: 'Clue 1', ranked: true });
    const slide = { ...textSlide('Who?'), elements: [pic] };
    const fire = (id: string) => {
      session.asked = { id, at: 0, round: session.currentRound, from: 'Token', q: { questionSlide: slide, answerSlide: textSlide('Me') } };
      session.reveals = { [`item:${pic.id}`]: true };
    };
    fire('f1');
    const first = rankKeyNow(game, session, pic.id);
    expect(first).toBe(`ask:f1#${pic.id}`);
    const given = applyRank(session, game, first, 'Clue 1', [{ id: ids[0] }, { id: ids[1] }]);
    expect(unrankedCovers(game, session, slide, [])).toEqual([]);
    // The second firing: its own key, nothing ranked yet (the check asks), and ranking it leaves the first's points.
    fire('f2');
    const second = rankKeyNow(game, session, pic.id);
    expect(second).toBe(`ask:f2#${pic.id}`);
    expect(rankFor(game, session, { id: pic.id, label: 'Clue 1' })?.order).toEqual([]);
    expect(unrankedCovers(game, session, slide, [])).toEqual([{ id: pic.id, label: 'Clue 1' }]);
    applyRank(session, game, second, 'Clue 1', [{ id: ids[2] }]);
    expect(given.every((e) => !e.undone)).toBe(true);
    expect(rankedNow(session, first)).toEqual([{ id: ids[0] }, { id: ids[1] }]);
  });
});
