// 💰 An Everyone wagers tile: a tile played by the Final's machine (docs/MERGES-4-SPEC.md, area W).
import { readdirSync, readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FINAL_V1_ROUND_ID, WAGER_FLOOR, type BoardRound, type Game, type Session } from './model';
import { clone, moveClueSlide } from './ops';
import {
  answerless,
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
  openClue,
  rebaseSession,
  removePlayer,
  restorePlayer,
  score,
  slidePosition,
  startFinal,
  stepSlide,
  tilePoints,
  toggleEvent,
  toggleUsed,
  wagerTile,
  wagerTitle,
  wagerView,
} from './session';
import { finalAnswerAsk, hostState, newBuzz, phoneStatus, seatResults, wagerAsk } from './buzz';
import { addCard } from './partner';
import { cardsOut, finalRecipients, sendCard } from './sentcards';
import { addItem, liveTextItem, slideHolder, stageMoment } from './stageitems';
import {
  closeClue,
  closeWagerTile,
  finalNextStep,
  lastAction,
  leaveWagerTile,
  logged,
  openWagerTile,
  redoAction,
  reopenWagerTile,
  revealStep,
  setPicker,
  shutWagerTile,
  undoAction,
} from './toolset';
import { judgeAll, putUp, toReveals, WAGER_REF, wagersIn, wagerShow } from './wagertile.fixtures';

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
    expect(wagerTitle(game, session, WAGER_REF, false)).toBe('Everyone wagers · Doge lore $400');
    // (Its value hidden in play: in one window the panel says it as viewers see it.)
    clue.hideValue = true;
    expect([wagerTitle(game, session, WAGER_REF, false), wagerTitle(game, session, WAGER_REF, true)]).toEqual([
      'Everyone wagers · Doge lore ? (row 2)',
      'Everyone wagers · Doge lore $400',
    ]);
    clue.hideValue = undefined;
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
    // Ids with the wagers' digits in them, as a random one may have: they say nothing of the wagers.
    session.gameId = '1c0de333-466e-4819-a819-983777deeda8';
    clue.id = '777a333b-466e-4819-a819-333deeda8777';
    putUp(session, game);
    wagersIn(session, { a: 777, b: 333, c: 0 });
    session.final!.answers = { a: { text: 'a secret guess', n: 1 }, b: { text: 'another', n: 1 } };
    session.final!.wagerFrom = { a: 'phone' };
    session.finals = { [clue.id]: { state: session.final!, step: 'wagers' } };
    // A wager as a number of its own, however it's written: an id or a time stamp can hold the same digits by chance.
    const seen = JSON.stringify(forViewers(session));
    for (const secret of [/\b777\b/, /\b333\b/, /a secret guess/, /another/, /phone/]) expect(seen).not.toMatch(secret);
    finalShow(session, 'a');
    finalShowAnswer(session, 'a');
    const then = JSON.stringify(forViewers(session));
    expect([/\b777\b/.test(then), then.includes('a secret guess')]).toEqual([true, true]);
    expect([/\b333\b/.test(then), then.includes('another')]).toEqual([false, false]);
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

describe('its verdicts (finalJudge)', () => {
  it('go by the tile’s name, tagged as a Final’s with its own id; judged again, the new one replaces the old', () => {
    const { game, session, clue } = wagerShow();
    toReveals(session, game, { a: 300, b: 0, c: 100 });
    const tag = finalTag(clue.id);
    expect([finalJudge(session, game, 'a', true), finalJudge(session, game, 'b', true)]).toEqual([true, true]);
    const [a, b] = session.scoreLog;
    expect(a).toMatchObject({ playerId: 'a', delta: 300, reason: 'Memes $400', clueId: tag, round: 0, right: true });
    expect(b).toMatchObject({ playerId: 'b', delta: 0, reason: 'Memes $400', clueId: tag, round: 0, right: true });
    finalJudge(session, game, 'a', false);
    expect([a.undone, session.scoreLog.at(-1)]).toEqual([true, expect.objectContaining({ delta: -300, right: false, replaces: a.id })]);
    expect(score(session, 'a')).toBe(700);
  });

  it('a miss goes by its board’s rule, both ways', () => {
    const wrong = (game?: boolean, round?: boolean) => {
      const show = wagerShow();
      if (game) show.game.settings.missesFree = true;
      if (round !== undefined) show.round.missesFree = round;
      toReveals(show.session, show.game, { a: 300, b: 0, c: 0 });
      finalJudge(show.session, show.game, 'a', false);
      const e = show.session.scoreLog.at(-1)!;
      return [e.delta, e.stake, show.session.final!.results.a];
    };
    expect(wrong()).toEqual([-300, undefined, 'wrong']);
    expect(wrong(true)).toEqual([0, 300, 'wrong']);
    expect(wrong(false, true)).toEqual([0, 300, 'wrong']);
    expect(wrong(true, false)).toEqual([-300, undefined, 'wrong']);
  });

  it('a phone hears its verdict as a Final’s, once it’s shown, with what changed on their plate', () => {
    const { game, session } = wagerShow();
    toReveals(session, game);
    expect(seatResults(game, session)).toBeNull();
    finalJudge(session, game, 'a', true);
    const at = session.scoreLog.at(-1)!.ts;
    expect(seatResults(game, session, 0, (id, when) => (id === 'a' && when === at ? ['🎟 +1'] : []))).toEqual({
      a: { kind: 'final', right: true, delta: 100, key: `${finalTag(session.final!.roundId!)}:${at}`, extra: ['🎟 +1'] },
    });
  });

  it('with teams: one wager and one answer a team', () => {
    const { game, session, clue } = wagerShow();
    game.settings.buzzTeams = true;
    clue.everyone = true;
    putUp(session, game);
    expect(
      wagerAsk(game, session, true)!
        .seats.map((s) => s.id)
        .sort(),
    ).toEqual(['a', 'b', 'c']);
    wagersIn(session, { a: 100, b: 100, c: 0 });
    finalNext(session, game);
    expect(
      finalAnswerAsk(game, session)!
        .seats!.map((s) => s.id)
        .sort(),
    ).toEqual(['a', 'b', 'c']);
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

  it('a No answer tile open as it was made a wager tile plays on as a plain clue, and has its answer to reveal', () => {
    const { game, session, clue } = wagerShow();
    delete clue.wager;
    clue.noAnswer = true;
    openClue(session, WAGER_REF, game);
    expect(answerless(clue)).toBe(true);
    const edited = clone(game);
    const tile = (edited.rounds[0] as BoardRound).categories[WAGER_REF.cat].clues[WAGER_REF.row];
    tile.wager = true;
    rebaseSession(session, game, edited);
    expect(session.phase).toBe('clue');
    expect(answerless(tile)).toBe(false);
    revealStep(session, edited);
    expect(session.revealed).toBe(true);
  });

  it('no part of play reads Clue.noAnswer itself (a wager tile never plays by it): all ask answerless, playsNoAnswer or isJustSlides', () => {
    const root = new URL('../play/', import.meta.url);
    const readers = readdirSync(root, { recursive: true, encoding: 'utf8' })
      .filter((f) => /\.(ts|svelte)$/.test(f) && !f.endsWith('.test.ts'))
      .filter((f) => /\.noAnswer\b/.test(readFileSync(new URL(f.replaceAll('\\', '/'), root), 'utf8')));
    expect(readers).toEqual([]);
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

describe('opening, leaving and closing it (toolset.ts)', () => {
  // (Each tile opened at a moment of its own: ↶ Reopen goes by when.)
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());
  const later = () => vi.advanceTimersByTime(1000);
  const texts = (s: Session) => (s.actionLog ?? []).map((a) => a.text);

  it('opens on the wagers, noting who picked it; nothing is logged and no clue is open', () => {
    const { game, session, clue } = wagerShow();
    session.answerWall = { clue: 'x' } as unknown as Session['answerWall'];
    openWagerTile(session, game, WAGER_REF);
    expect([session.phase, session.finalStep, session.final!.roundId, session.final!.picker, session.tilePicker]).toEqual([
      'final',
      'wagers',
      clue.id,
      'a',
      'a',
    ]);
    expect([session.currentClue, session.currentRound, session.answerWall, session.actionLog ?? [], session.openedAt]).toEqual([
      null,
      0,
      undefined,
      [],
      Date.now(),
    ]);
    // Nobody picking is noted too.
    const other = wagerShow();
    delete other.session.currentPickerId;
    openWagerTile(other.session, other.game, WAGER_REF);
    expect([other.session.final!.picker, 'tilePicker' in other.session]).toEqual([null, false]);
    // Not a wager tile: nothing.
    const plain = wagerShow();
    openWagerTile(plain.session, plain.game, { round: 0, cat: 1, row: 1 });
    expect(plain.session.phase).toBe('board');
  });

  it('↩ Back to the board leaves it unplayed, the wagers kept and who picked it forgotten; not past the wagers', () => {
    const { game, session, clue } = wagerShow();
    openWagerTile(session, game, WAGER_REF);
    finalChoose(session, game, 'c', false);
    wagersIn(session, { a: 500, b: 100 });
    expect(leaveWagerTile(session, game)).toBe(true);
    expect([session.phase, session.used, session.actionLog ?? [], 'tilePicker' in session]).toEqual(['board', {}, [], false]);
    expect('picker' in session.finals![clue.id].state).toBe(false);
    session.currentPickerId = 'b';
    openWagerTile(session, game, WAGER_REF);
    expect([session.final!.players, session.final!.wagers, session.final!.picker]).toEqual([['a', 'b'], { a: 500, b: 100 }, 'b']);
    expect(wagerAsk(game, session, true)?.open).toBe(true);
    // Its question seen, then back at the wagers: left and opened again, phones stay locked out.
    finalNextStep(session, game);
    expect([leaveWagerTile(session, game), session.phase, session.finalStep]).toEqual([false, 'final', 'question']);
    undoAction(session, game);
    expect(leaveWagerTile(session, game)).toBe(true);
    openWagerTile(session, game, WAGER_REF);
    expect([session.finalStep, wagerAsk(game, session, true)?.open]).toEqual(['wagers', false]);
  });

  it('each step on is an undoable step with its own words (never the Final’s), and the last closes it to its board', () => {
    const { game, session, clue } = wagerShow();
    openWagerTile(session, game, WAGER_REF);
    wagersIn(session, { a: 500, b: 100, c: 200 });
    finalNextStep(session, game);
    undoAction(session, game);
    expect([session.finalStep, session.final!.wagers]).toEqual(['wagers', { a: 500, b: 100, c: 200 }]);
    redoAction(session, game);
    revealStep(session, game);
    revealStep(session, game);
    finalNextStep(session, game);
    finalNextStep(session, game);
    judgeAll(session, game);
    finalNextStep(session, game);
    expect(texts(session)).toEqual(['Wagers locked, question shown', 'Answer shown', 'Answer hidden', 'Answer shown', 'Reveals started', 'Memes $400 closed']);
    expect([session.phase, session.currentRound, session.used, session.lastClosed, session.intro ?? null]).toEqual([
      'board',
      0,
      { [clue.id]: true },
      clue.id,
      null,
    ]);
    expect(session.finals![clue.id]).toMatchObject({ step: 'reveal', state: { results: { a: 'right', b: 'right', c: 'right' } } });
  });

  it('a real Final logs what it logs today, and goes on to the next round outside any step', () => {
    const { game, session } = wagerShow();
    goToRound(session, game, 1);
    wagersIn(session, { a: 1, b: 1, c: 1 });
    for (let i = 0; i < 3; i++) finalNextStep(session, game);
    expect(texts(session)).toEqual(['Wagers locked, question shown', 'Final answer shown', 'Reveals started']);
    finalNextStep(session, game);
    expect([session.phase, session.actionLog!.length, session.used]).toEqual(['end', 3, {}]);
  });

  it('with nobody playing, the step on closes it as played; its Undo is back at the wagers with nobody ticked', () => {
    const { game, session, clue } = wagerShow();
    openWagerTile(session, game, WAGER_REF);
    for (const id of ['a', 'b', 'c']) finalChoose(session, game, id, false);
    finalNextStep(session, game);
    expect([session.phase, session.used[clue.id], lastAction(session)?.text]).toEqual(['board', true, 'Memes $400 closed']);
    undoAction(session, game);
    expect([session.phase, session.finalStep, session.final!.players, session.used]).toEqual(['final', 'wagers', [], {}]);
  });

  it('its card goes off the phones as it closes or is left', () => {
    for (const off of [leaveWagerTile, closeWagerTile]) {
      const { game, session, clue } = wagerShow();
      const card = addCard(clue, 'playing')!;
      openWagerTile(session, game, WAGER_REF);
      sendCard(game, session, { to: [{ seat: 'a' }], content: { clue: clue.id, card: card.id }, until: 'tile' });
      expect(session.cards).toHaveLength(1);
      off(session, game);
      expect(session.cards).toBeUndefined();
    }
  });

  it('its close: Undo opens it at the reveals with the judgments as they were, Redo closes it again', () => {
    const { game, session, clue } = wagerShow();
    session.lastClosed = 'before';
    toReveals(session, game);
    finalJudge(session, game, 'a', true);
    closeWagerTile(session, game);
    const points = score(session, 'a');
    undoAction(session, game);
    expect([session.phase, session.finalStep, session.final!.results, session.final!.picker, session.tilePicker]).toEqual([
      'final',
      'reveal',
      { a: 'right' },
      'a',
      'a',
    ]);
    expect([session.used, session.lastClosed, score(session, 'a')]).toEqual([{}, 'before', points]);
    redoAction(session, game);
    expect([session.phase, session.used[clue.id], session.lastClosed, 'tilePicker' in session, score(session, 'a')]).toEqual([
      'board',
      true,
      clue.id,
      false,
      points,
    ]);
    undoAction(session, game);
    expect(session.finalStep).toBe('reveal');
  });

  it('a save and a reload between keep the Undo of the close, and ↶ Reopen', () => {
    const { game, session, clue } = wagerShow();
    toReveals(session, game);
    closeWagerTile(session, game);
    const undone = reloaded(session, game);
    undoAction(undone, game);
    expect([undone.phase, undone.finalStep]).toEqual(['final', 'reveal']);
    const reopened = reloaded(session, game);
    expect(reopenWagerTile(reopened, game, clue.id)).toBe(true);
    expect([reopened.phase, reopened.finalStep, reopened.used]).toEqual(['final', 'reveal', {}]);
  });

  it('with another tile open, an Undo reaching its close only puts the tile back', () => {
    const { game, session } = wagerShow();
    toReveals(session, game);
    closeWagerTile(session, game);
    later();
    openClue(session, { round: 0, cat: 2, row: 0 }, game);
    undoAction(session, game);
    expect([session.phase, session.currentClue, session.used, session.final!.picker]).toEqual(['clue', { round: 0, cat: 2, row: 0 }, {}, 'a']);
  });

  it('its steps undone while another tile is open: picked again it is at its wagers, or at its reveals once they are redone', () => {
    for (const redone of [false, true]) {
      const { game, session, clue } = wagerShow();
      openWagerTile(session, game, WAGER_REF);
      wagersIn(session, { a: 100, b: 100, c: 100 });
      for (let i = 0; i < 3; i++) finalNextStep(session, game);
      closeWagerTile(session, game);
      later();
      openClue(session, { round: 0, cat: 2, row: 0 }, game);
      for (let i = 0; i < 4; i++) undoAction(session, game);
      expect([session.phase, session.actionLog, session.used, session.finals![clue.id].step]).toEqual(['clue', [], {}, 'wagers']);
      if (redone) {
        for (let i = 0; i < 4; i++) redoAction(session, game);
        expect([session.phase, session.used[clue.id]]).toEqual(['clue', true]);
        toggleUsed(session, clue.id);
      }
      closeClue(session, game);
      openWagerTile(session, game, WAGER_REF);
      expect([session.phase, session.finalStep, leaveWagerTile(session, game)], `${redone}`).toEqual(
        redone ? ['final', 'reveal', false] : ['final', 'wagers', true],
      );
    }
  });

  it('put back, picked again and closed: the Undo of that close opens it at its reveals, and it can still go off the stage', () => {
    const { game, session, clue } = wagerShow();
    toReveals(session, game);
    judgeAll(session, game);
    closeWagerTile(session, game);
    logged(session, 'Memes $400 back on the board', () => toggleUsed(session, clue.id));
    later();
    openWagerTile(session, game, WAGER_REF);
    closeWagerTile(session, game);
    undoAction(session, game);
    expect([session.phase, session.finalStep, leaveWagerTile(session, game)]).toEqual(['final', 'reveal', false]);
    // (📜 Log › ↶ Undo to here, on the step that put it back.)
    shutWagerTile(session, game);
    expect([session.phase, session.used, 'tilePicker' in session]).toEqual(['board', {}, false]);
    expect(session.finals![clue.id]).toMatchObject({ step: 'reveal', state: { picker: 'a', results: { a: 'right', b: 'right', c: 'right' } } });
    redoAction(session, game);
    expect([session.phase, session.used[clue.id]]).toEqual(['board', true]);
  });

  it('↶ Reopen is a step of its own, undone and redone; refused once another tile was opened or it was put back', () => {
    const { game, session, clue } = wagerShow();
    toReveals(session, game);
    closeWagerTile(session, game);
    later();
    expect(reopenWagerTile(session, game, clue.id)).toBe(true);
    expect([session.phase, session.finalStep, session.used, session.lastClosed, lastAction(session)?.text]).toEqual([
      'final',
      'reveal',
      {},
      null,
      'Memes $400 opened again',
    ]);
    undoAction(session, game);
    expect([session.phase, session.used[clue.id], session.lastClosed]).toEqual(['board', true, clue.id]);
    redoAction(session, game);
    expect([session.phase, session.used]).toEqual(['final', {}]);
    // Closed again, it opens again.
    closeWagerTile(session, game);
    expect(reopenWagerTile(session, game, clue.id)).toBe(true);
    closeWagerTile(session, game);
    // (Nor on another round, nor with the edits having made it a plain tile.)
    session.currentRound = 1;
    expect(reopenWagerTile(session, game, clue.id)).toBe(false);
    session.currentRound = 0;
    delete clue.wager;
    expect(reopenWagerTile(session, game, clue.id)).toBe(false);
    clue.wager = true;
    later();
    openClue(session, { round: 0, cat: 2, row: 0 }, game);
    closeClue(session, game);
    expect([reopenWagerTile(session, game, clue.id), session.phase]).toEqual([false, 'board']);
    // Put back on the board and picked again: at its reveals.
    toggleUsed(session, clue.id);
    openWagerTile(session, game, WAGER_REF);
    expect(session.finalStep).toBe('reveal');
  });

  it('the pick after it goes by the round’s rule, a right answer never taking it', () => {
    for (const [picker, next] of [
      ['award', 'a'],
      ['stay', 'a'],
      ['seat', 'b'],
      ['alternate', 'b'],
    ] as const) {
      const { game, session, round } = wagerShow();
      round.picker = picker;
      toReveals(session, game);
      finalJudge(session, game, 'c', true);
      finalNextStep(session, game);
      expect(session.currentPickerId, picker).toBe(next);
    }
  });

  it('a second close, after its Undo or ↶ Reopen, gives the pick to the seat the first one did, also with nobody picking', () => {
    for (const picker of ['seat', 'alternate'] as const)
      for (const [from, next] of [
        ['a', 'b'],
        [undefined, 'a'],
      ] as const)
        for (const again of ['undo', 'reopen'] as const) {
          const { game, session, round, clue } = wagerShow();
          const said = `${picker} ${from} ${again}`;
          round.picker = picker;
          session.currentPickerId = from;
          toReveals(session, game);
          closeWagerTile(session, game);
          expect(session.currentPickerId, said).toBe(next);
          if (again === 'undo') undoAction(session, game);
          else expect(reopenWagerTile(session, game, clue.id), said).toBe(true);
          closeWagerTile(session, game);
          expect(session.currentPickerId, said).toBe(next);
        }
  });

  it('nobody picking as it opened, whoever the host names while it is up is who the pick passes on from', () => {
    for (const picker of ['seat', 'alternate'] as const)
      for (const again of ['undo', 'reopen'] as const) {
        const { game, session, round, clue } = wagerShow();
        const said = `${picker} ${again}`;
        const back = () => (again === 'undo' ? !!undoAction(session, game) : reopenWagerTile(session, game, clue.id));
        round.picker = picker;
        delete session.currentPickerId;
        toReveals(session, game);
        setPicker(session, 'b');
        closeWagerTile(session, game);
        expect(session.currentPickerId, said).toBe('c');
        // Closed again, the same seat; as many times as it is.
        for (let i = 0; i < 2; i++) {
          expect(back(), said).toBe(true);
          closeWagerTile(session, game);
          expect(session.currentPickerId, said).toBe('c');
        }
        // Someone else named meanwhile: on from them.
        expect(back(), said).toBe(true);
        setPicker(session, 'a');
        closeWagerTile(session, game);
        expect(session.currentPickerId, said).toBe('b');
      }
  });

  it('put back and picked again, its pick passes on from whoever picks now, also the one its last close named', () => {
    for (const picker of ['seat', 'alternate'] as const) {
      const { game, session, round, clue } = wagerShow();
      round.picker = picker;
      delete session.currentPickerId;
      toReveals(session, game);
      closeWagerTile(session, game);
      expect(session.currentPickerId, picker).toBe('a');
      toggleUsed(session, clue.id);
      // (Other tiles played meanwhile, the pick gone round to Ann again.)
      for (const next of ['b', 'c', 'a']) setPicker(session, next);
      later();
      openWagerTile(session, game, WAGER_REF);
      closeWagerTile(session, game);
      expect(session.currentPickerId, picker).toBe('b');
      // That play's own close done again: the same seat.
      expect(reopenWagerTile(session, game, clue.id)).toBe(true);
      closeWagerTile(session, game);
      expect(session.currentPickerId, picker).toBe('b');
    }
  });

  it('put back and picked again by another player, its pick passes on from them, not from who picked it the first time', () => {
    for (const picker of ['seat', 'alternate'] as const)
      for (const again of ['undo', 'reopen'] as const) {
        const { game, session, round, clue } = wagerShow();
        const said = `${picker} ${again}`;
        round.picker = picker;
        toReveals(session, game);
        closeWagerTile(session, game);
        expect(session.currentPickerId, said).toBe('b');
        // (Other tiles played meanwhile, the pick gone on to Cat.)
        setPicker(session, 'c');
        toggleUsed(session, clue.id);
        later();
        openWagerTile(session, game, WAGER_REF);
        closeWagerTile(session, game);
        expect(session.currentPickerId, said).toBe('a');
        // That play's own close done again: the same seat.
        if (again === 'undo') undoAction(session, game);
        else expect(reopenWagerTile(session, game, clue.id), said).toBe(true);
        closeWagerTile(session, game);
        expect(session.currentPickerId, said).toBe('a');
      }
  });

  it('its first play’s close undone after a second play’s: closed again, the pick passes on from who picked it that first time', () => {
    for (const picker of ['seat', 'alternate'] as const)
      for (const [from, next] of [
        ['a', 'b'],
        [undefined, 'a'],
      ] as const) {
        const { game, session, round, clue } = wagerShow();
        const said = `${picker} ${from}`;
        const who = () => [session.final!.picker, session.tilePicker];
        round.picker = picker;
        session.currentPickerId = from;
        toReveals(session, game);
        closeWagerTile(session, game);
        expect(session.currentPickerId, said).toBe(next);
        // (Other tiles played meanwhile, the pick gone on to Cat.)
        logged(session, 'Cat picks', () => setPicker(session, 'c'));
        logged(session, 'Memes $400 back on the board', () => toggleUsed(session, clue.id));
        later();
        openWagerTile(session, game, WAGER_REF);
        closeWagerTile(session, game);
        expect(session.currentPickerId, said).toBe('a');
        // 📜 Log › ↶ Undo to here, on a step between the two: the second play opens again, and is put away.
        undoAction(session, game);
        expect(who(), said).toEqual(['c', 'c']);
        shutWagerTile(session, game);
        // Then Ctrl+Z, on to the first close.
        for (let i = 0; i < 3; i++) undoAction(session, game);
        expect(who(), said).toEqual([from ?? null, from]);
        // All redone, the second play is Cat's again.
        for (let i = 0; i < 4; i++) redoAction(session, game);
        undoAction(session, game);
        expect(who(), said).toEqual(['c', 'c']);
        shutWagerTile(session, game);
        for (let i = 0; i < 3; i++) undoAction(session, game);
        closeWagerTile(session, game);
        expect(session.currentPickerId, said).toBe(next);
      }
  });

  it('opened again, and whoever the host had named since taken out: closed again, the pick stays where its close left it', () => {
    for (const picker of ['seat', 'alternate'] as const) {
      const { game, session, round, clue } = wagerShow();
      round.picker = picker;
      delete session.currentPickerId;
      toReveals(session, game);
      setPicker(session, 'b');
      closeWagerTile(session, game);
      // (As many times as it is.)
      for (let i = 0; i < 2; i++) {
        expect(reopenWagerTile(session, game, clue.id), picker).toBe(true);
        if (!i) removePlayer(session, 'b', game);
        closeWagerTile(session, game);
        expect(session.currentPickerId, picker).toBe('c');
      }
    }
  });

  it('opened again, and whoever its close passed the pick on to taken out: closed again, no seat is skipped', () => {
    for (const [named, next, after] of [
      ['b', 'c', 'a'],
      [undefined, 'a', 'b'],
    ] as const) {
      const { game, session, round, clue } = wagerShow();
      round.picker = 'seat';
      delete session.currentPickerId;
      toReveals(session, game);
      if (named) setPicker(session, named);
      closeWagerTile(session, game);
      expect(session.currentPickerId).toBe(next);
      for (let i = 0; i < 2; i++) {
        expect(reopenWagerTile(session, game, clue.id)).toBe(true);
        if (!i) removePlayer(session, next, game);
        expect(session.currentPickerId).toBe(after);
        closeWagerTile(session, game);
        expect(session.currentPickerId).toBe(after);
      }
    }
  });

  it('whoever picked it taken out while it is up: their seat’s pick has passed on already, and no seat is skipped', () => {
    const { game, session, round } = wagerShow();
    round.picker = 'seat';
    toReveals(session, game);
    removePlayer(session, 'a', game);
    expect(session.currentPickerId).toBe('b');
    closeWagerTile(session, game);
    expect(session.currentPickerId).toBe('b');
  });
});
