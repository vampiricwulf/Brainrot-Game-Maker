// 💰 An Everyone wagers tile: a tile played by the Final's machine (docs/MERGES-4-SPEC.md, area W).
import { describe, expect, it } from 'vitest';
import { FINAL_V1_ROUND_ID, WAGER_FLOOR, type BoardRound, type Game, type Session } from './model';
import { clone, moveClueSlide } from './ops';
import {
  currentFinal,
  finalChoose,
  finalClock,
  finalJudge,
  finalNext,
  finalShow,
  finalShowAnswer,
  finalTag,
  finalTakeNewcomers,
  finalWagerCap,
  forViewers,
  goToRound,
  migrateSession,
  rebaseSession,
  removePlayer,
  restorePlayer,
  score,
  slidePosition,
  startFinal,
  stepSlide,
  tilePoints,
  toggleEvent,
  wagerTile,
  wagerTitle,
  wagerView,
} from './session';
import { finalAnswerAsk, hostState, newBuzz, phoneStatus, wagerAsk } from './buzz';
import { addCard } from './partner';
import { cardsOut, finalRecipients, sendCard } from './sentcards';
import { addItem, liveTextItem, slideHolder, stageMoment } from './stageitems';
import { putUp, WAGER_REF, wagersIn, wagerShow } from './wagertile.fixtures';

/** The session as a reload reads it. */
const reloaded = (session: Session, game: Game): Session => migrateSession(clone(session), game);

describe('the tile as a Final (wagerView, currentFinal)', () => {
  it('a Final round is the round itself, with or without a wager tile elsewhere in the game', () => {
    const { game, session, final } = wagerShow();
    goToRound(session, game, 1);
    expect(currentFinal(session, game)).toBe(final);
    expect(wagerTile(session, game)).toBeUndefined();
    delete (game.rounds[0] as BoardRound).categories[0].clues[1].wager;
    expect(currentFinal(session, game)).toBe(final);
  });

  it('on a board it is the view while the tile is up, one object each time, and nothing otherwise', () => {
    const { game, session, round, clue } = wagerShow();
    expect(currentFinal(session, game)).toBeUndefined();
    putUp(session, game);
    const view = currentFinal(session, game)!;
    expect(view).toBe(currentFinal(session, game));
    expect(view).toBe(wagerView(game, round.categories[0], clue));
    expect(view).toMatchObject({ id: clue.id, mode: 'final', name: 'Everyone wagers', category: 'Memes', phoneAnswersOff: true, nonPositive: 'play' });
    expect([view.questionSlide, view.answerSlide, view.extraSlides]).toEqual([clue.questionSlide, clue.answerSlide, clue.extraSlides]);
    // It follows the clue, and the open clue stays none.
    clue.everyone = true;
    round.categories[0].title = 'Doge lore';
    expect([view.phoneAnswersOff, view.category]).toEqual([false, 'Doge lore']);
    expect(session.currentClue).toBeNull();
    expect(wagerTile(session, game)).toEqual({ ref: WAGER_REF, round, cat: round.categories[0], clue });
    expect(wagerTitle(game, WAGER_REF)).toBe('Everyone wagers · Doge lore $400');
    // Put away, its state stays (as a Final's), and no tile is up.
    session.phase = 'board';
    expect(currentFinal(session, game)).toBeUndefined();
    // A tile that isn't a wager tile any more isn't one by its state alone.
    session.phase = 'final';
    delete clue.wager;
    expect(currentFinal(session, game)).toBeUndefined();
  });

  it('viewers get none of its wagers, nor a typed answer not on screen yet', () => {
    const { game, session, clue } = wagerShow();
    putUp(session, game);
    wagersIn(session, { a: 777, b: 333, c: 0 });
    session.final!.answers = { a: { text: 'a secret guess', n: 1 }, b: { text: 'another', n: 1 } };
    session.final!.wagerFrom = { a: 'phone' };
    session.finals = { [clue.id]: { state: session.final!, step: 'wagers' } };
    const seen = JSON.stringify(forViewers(session));
    for (const secret of ['777', '333', 'a secret guess', 'another', 'phone']) expect(seen, secret).not.toContain(secret);
    finalShow(session, 'a');
    finalShowAnswer(session, 'a');
    const then = JSON.stringify(forViewers(session));
    expect([then.includes('777'), then.includes('a secret guess')]).toEqual([true, true]);
    expect([then.includes('333'), then.includes('another')]).toEqual([false, false]);
  });

  it('its question slides step as a Final’s do', () => {
    const { game, session } = wagerShow();
    putUp(session, game);
    wagersIn(session, { a: 1, b: 1, c: 1 });
    finalNext(session, game);
    expect([session.finalStep, slidePosition(session, game)]).toEqual(['question', { at: 1, of: 2 }]);
    expect(stepSlide(session, game, 1)).toBe(true);
    expect(slidePosition(session, game)).toEqual({ at: 2, of: 2 });
  });

  it('a real Final still goes on to the next round, at both its ends', () => {
    const { game, session } = wagerShow();
    game.rounds.push(clone(game.rounds[0]));
    goToRound(session, game, 1);
    for (const p of session.players) finalChoose(session, game, p.id, false);
    finalNext(session, game);
    expect([session.phase, session.currentRound]).toEqual(['board', 2]);
    goToRound(session, game, 1);
    finalChoose(session, game, 'a', true);
    for (let i = 0; i < 4; i++) finalNext(session, game);
    expect([session.phase, session.currentRound]).toEqual(['board', 2]);
  });
});

describe('who plays the tile', () => {
  it('everyone, whatever their score and ⚖ Classic Final; nothing to wager is a 0 filled in, and they are still judged', () => {
    const { game, session } = wagerShow();
    game.settings.finalClassic = true;
    game.settings.wagerFloor = 0;
    putUp(session, game);
    expect(session.final!.players).toEqual(['a', 'b', 'c']);
    // Lowest score first.
    expect(session.final!.order).toEqual(['c', 'b', 'a']);
    expect([session.final!.wagers, session.final!.wagerFrom]).toEqual([{ c: 0 }, { c: 'auto' }]);
    expect(finalJudge(session, game, 'c', true)).toBe(true);
    expect([session.final!.results.c, score(session, 'c')]).toEqual(['right', 0]);
  });

  it('a player at 0 or less wagers up to the game’s floor, as on a Daily Double', () => {
    const { game, session } = wagerShow();
    putUp(session, game);
    expect(finalWagerCap(session, game, 'c')).toBe(WAGER_FLOOR);
    expect(session.final!.wagers).toEqual({});
  });

  it('a player taken out leaves it and its order, and comes back to both; a late one is ticked in', () => {
    const { game, session } = wagerShow();
    putUp(session, game);
    removePlayer(session, 'b', game);
    expect([session.final!.players, session.final!.order]).toEqual([
      ['a', 'c'],
      ['c', 'a'],
    ]);
    restorePlayer(session, 'b');
    expect(session.final!.order).toEqual(['c', 'b', 'a']);
    session.players = [...session.players, { id: 'd', name: 'Dan', color: '#123456', startScore: 700 }];
    finalTakeNewcomers(session, game, currentFinal(session, game)!, ['d']);
    expect(session.final!.order).toEqual(['c', 'b', 'd', 'a']);
  });
});

describe('its clock (finalClock)', () => {
  it('a Final: its Think time, else the game’s, else 30', () => {
    const { game, session, final } = wagerShow();
    goToRound(session, game, 1);
    Object.assign(game.settings, { finalTimerSeconds: 45, defaultTimerSeconds: 7 });
    final.timerSeconds = 20;
    expect(finalClock(session, game)).toBe(20);
    final.timerSeconds = 0;
    expect(finalClock(session, game)).toBe(45);
    Object.assign(game.settings, { finalTimerSeconds: undefined });
    expect(finalClock(session, game)).toBe(30);
  });

  it('a tile: its own Countdown, the game’s default when blank, and none for a 0 or no default', () => {
    const { game, session, clue } = wagerShow();
    putUp(session, game);
    clue.timerSeconds = 20;
    expect(finalClock(session, game)).toBe(20);
    delete clue.timerSeconds;
    expect(game.settings.defaultTimerSeconds).toBeNull();
    expect([finalClock(session, game), currentFinal(session, game)!.timerSeconds]).toEqual([null, 0]);
    game.settings.defaultTimerSeconds = 15;
    expect(finalClock(session, game)).toBe(15);
    clue.timerSeconds = 0;
    expect(finalClock(session, game)).toBeNull();
  });
});

describe('a reload and an edited game', () => {
  it('a plain reload comes back on the same step, with the same wagers and who picked it', () => {
    const { game, session } = wagerShow();
    putUp(session, game);
    session.tilePicker = 'b';
    session.final!.picker = 'b';
    wagersIn(session, { a: 100, b: 200, c: 300 });
    finalNext(session, game);
    const s = reloaded(session, game);
    expect([s.phase, s.finalStep, s.currentRound, s.tilePicker, s.final!.picker]).toEqual(['final', 'question', 0, 'b', 'b']);
    expect(s.final!.wagers).toEqual({ a: 100, b: 200, c: 300 });
    expect(wagerTile(s, game)).toBeTruthy();
  });

  it('in a game born in version 1, the show stays on the tile’s board; one in that Final still moves to it', () => {
    const { game, session, final } = wagerShow();
    final.id = FINAL_V1_ROUND_ID;
    putUp(session, game);
    expect(reloaded(session, game)).toMatchObject({ phase: 'final', currentRound: 0 });
    session.phase = 'board';
    startFinal(session, game, final);
    expect(reloaded(session, game)).toMatchObject({ phase: 'final', currentRound: 1 });
  });

  it('the state put away after a reload follows its judgments too, once another has been played', () => {
    const { game, session, clue } = wagerShow();
    putUp(session, game);
    wagersIn(session, { a: 100, b: 200, c: 300 });
    for (let i = 0; i < 3; i++) finalNext(session, game);
    finalJudge(session, game, 'a', true);
    session.finals = { [clue.id]: { state: session.final!, step: 'reveal' } };
    session.phase = 'board';
    // (Two copies of the state now, as JSON has it.)
    const s = reloaded(session, game);
    toggleEvent(s, s.scoreLog[0].id);
    goToRound(s, game, 1);
    goToRound(s, game, 0);
    putUp(s, game);
    expect([s.finalStep, s.final!.results]).toEqual(['reveal', {}]);
  });

  it('Resume with my edits stays on the tile while it is one; else its round is entered and its state put away', () => {
    const up = () => {
      const show = wagerShow();
      putUp(show.session, show.game);
      show.session.final!.picker = 'a';
      wagersIn(show.session, { a: 50 });
      return show;
    };
    const edit = (change: (r: BoardRound, g: Game) => void) => {
      const { game, session, clue } = up();
      const edited = clone(game);
      change(edited.rounds[0] as BoardRound, edited);
      rebaseSession(session, game, edited);
      return { session, edited, kept: session.finals?.[clue.id] };
    };
    const same = edit((r) => r.categories.reverse());
    expect([same.session.phase, same.session.final!.wagers, wagerTile(same.session, same.edited)?.ref.cat]).toEqual(['final', { a: 50 }, 5]);
    // Not a wager tile any more, the tile deleted, its board deleted.
    const plain = edit((r) => delete r.categories[0].clues[1].wager);
    expect([plain.session.phase, plain.session.currentRound, plain.session.used, plain.session.intro]).toEqual(['board', 0, {}, null]);
    expect(plain.kept).toMatchObject({ step: 'wagers', state: { wagers: { a: 50 } } });
    expect('picker' in plain.kept!.state).toBe(false);
    const gone = edit((r) => r.categories.shift());
    expect([gone.session.phase, gone.kept?.state.wagers]).toEqual(['board', { a: 50 }]);
    const noBoard = edit((_, g) => g.rounds.shift());
    expect([noBoard.session.phase, noBoard.session.final?.roundId, noBoard.kept?.state.wagers]).toEqual(['final', noBoard.edited.rounds[0].id, { a: 50 }]);
  });

  it('things put on its second question slide follow that slide when the maker moved it', () => {
    const { game, session, clue } = wagerShow();
    putUp(session, game);
    const second = clue.extraSlides![0].id;
    const item = liveTextItem('sticker');
    addItem(session, `fq:${clue.id}:${second}`, item);
    session.liveSlides = [`fq:${clue.id}:${second}`];
    const edited = clone(game);
    moveClueSlide((edited.rounds[0] as BoardRound).categories[0].clues[1], 1, -1);
    rebaseSession(session, game, edited);
    expect(session.stageItems?.[`fq:${clue.id}:0`]?.map((e) => e.id)).toEqual([item.id]);
    expect(session.liveSlides).toEqual([`fq:${clue.id}:0`]);
  });
});

describe('a tile’s points (tilePoints)', () => {
  it('its marks, its own wheel’s or dice’s, and its judgments at the reveals; never another tile’s or a Final’s', () => {
    const { clue, final } = wagerShow();
    expect(tilePoints({ clueId: clue.id }, clue.id)).toBe(true);
    expect(tilePoints({ toolTile: clue.id }, clue.id)).toBe(true);
    expect(tilePoints({ clueId: finalTag(clue.id) }, clue.id)).toBe(true);
    expect(tilePoints({ clueId: finalTag(final.id) }, clue.id)).toBe(false);
    expect(tilePoints({ clueId: 'other' }, clue.id)).toBe(false);
    expect(tilePoints({}, clue.id)).toBe(false);
  });
});

describe('what else reads the tile that is up', () => {
  it('the stage names its moments by the clue, and finds each one’s slide by them', () => {
    const { game, session, clue } = wagerShow();
    putUp(session, game);
    wagersIn(session, { a: 1, b: 1, c: 1 });
    const second = clue.extraSlides![0].id;
    const at = () => stageMoment(session, game)!;
    const slide = () => slideHolder(game, at())?.get();
    expect([at(), slide()]).toEqual([`fw:${clue.id}`, undefined]);
    finalNext(session, game);
    expect([at(), slide()]).toEqual([`fq:${clue.id}:0`, clue.questionSlide.elements]);
    stepSlide(session, game, 1);
    expect([at(), slide()]).toEqual([`fq:${clue.id}:${second}`, clue.extraSlides![0].elements]);
    finalNext(session, game);
    expect([at(), slide()]).toEqual([`fa:${clue.id}`, clue.answerSlide.elements]);
    finalNext(session, game);
    expect([at(), slide()]).toEqual([`fr:${clue.id}`, undefined]);
    // Those keys find nothing on a tile that isn't a wager tile.
    delete clue.wager;
    expect(slideHolder(game, `fa:${clue.id}`)).toBeNull();
  });

  it('a card sent from it “until the tile closes” is out while it is up, through every step, and gone with it', () => {
    const { game, session, clue } = wagerShow();
    const card = addCard(clue, 'playing')!;
    putUp(session, game);
    finalChoose(session, game, 'b', false);
    expect(finalRecipients(session, card)).toEqual([{ seat: 'a' }, { seat: 'c' }]);
    const sent = sendCard(game, session, { to: [{ seat: 'a' }], content: { clue: clue.id, card: card.id }, until: 'tile' })!;
    expect(sent).toMatchObject({ until: 'tile' });
    for (let i = 0; i < 3; i++) {
      finalNext(session, game);
      expect(cardsOut(game, session).map((c) => c.id)).toEqual([sent.id]);
    }
    session.phase = 'board';
    expect(cardsOut(game, session)).toEqual([]);
  });

  it('phones are asked for its wagers as for a Final’s, and for typed answers by the tile’s ✍ tick', () => {
    const { game, session, clue } = wagerShow();
    putUp(session, game);
    const ask = wagerAsk(game, session, true)!;
    expect(ask).toMatchObject({ id: `final:${clue.id}`, kind: 'final', open: true });
    expect(ask.seats.map((s) => s.id).sort()).toEqual(['a', 'b', 'c']);
    expect(phoneStatus(game, session, false)).toMatchObject({ text: 'Everyone wagers · Memes' });
    expect(hostState(game, session, newBuzz(), 0).shownAnswer).toBeUndefined();
    finalNext(session, game);
    expect(finalAnswerAsk(game, session)).toBeNull();
    clue.everyone = true;
    expect(finalAnswerAsk(game, session)).toMatchObject({ open: true });
    expect(hostState(game, session, newBuzz(), 0).shownAnswer).toBeUndefined();
    finalNext(session, game);
    expect(hostState(game, session, newBuzz(), 0).shownAnswer).toBe('Doge');
  });
});
