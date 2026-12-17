import { describe, expect, it } from 'vitest';
import { jeopardyGame } from './testgame';
import { newBoardGameRound } from './boardgame';
import {
  newImageEl,
  newTextEl,
  playableClues,
  setSlideText,
  textSlide,
  PARTNER_GAMES,
  type BoardRound,
  type FinalRound,
  type PartnerGame,
  type PartnerRules,
  type SavedCard,
  type StatField,
} from './model';
import {
  applyScore,
  ddShowQuestion,
  finalChoose,
  finalJudge,
  finalNext,
  finalSetWager,
  goToRound,
  judgePartner,
  newSession,
  openClue,
  places,
  rebaseSession,
  removePlayer,
  redo,
  reveal,
  unreveal,
  setScore,
  undo,
  logZero,
  startTiebreaker,
  tbTag,
} from './session';
import { addCard, setPartner, setPartnerGame, swapParts } from './partner';
import {
  answerRoundId,
  askedAnswerAsk,
  askedTyped,
  autoSentMark,
  buzzArm,
  uResets,
  buzzClueOpened,
  buzzDone,
  buzzFromRoom,
  buzzIdle,
  buzzMissed,
  buzzNeverOpened,
  buzzOpensShut,
  buzzWaitsForU,
  buzzOrder,
  buzzReset,
  buzzTake,
  buzzVerdicts,
  cardsLeftOff,
  legacyVerdicts,
  OLD_VERDICTS_TO_RESULTS_ROOMS,
  sendsOldVerdicts,
  seatResults,
  phoneTimer,
  everyoneAnswerAsk,
  finalAnswerAsk,
  hostCards,
  hostState,
  newBuzz,
  passAsk,
  phoneStatus,
  questionText,
  roomCardCount,
  roomCardsFull,
  seenAtOnce,
  sessionCards,
  setupState,
  teamsOn,
  wagerAsk,
  whoBuzzed,
  practiceLine,
  practiceRows,
  buzzedAgain,
  buzzKey,
  lockAnswers,
  tiebreakOut,
  tiebreakerAnswerAsk,
  tiebreakerRoundId,
} from './buzz';
import { CARDS_MAX, cleanSheets, COVER_TEXT_MAX, phoneView, OLD_FILE_LIMITS, ROOM_FEATURES, SHEET_ROWS_MAX, SHEETS_BYTES, type HostState } from './buzzproto';
import { lockSeatsHint, phoneSheet, sheetsFor, sheetsOn } from './phonesheet';
import { newStatField, setShown, setStat } from './toolset';
import { giveToken, makeUpToken, wearToken } from './tokens';
import { phoneCard } from './phonecard';
import { sendCard, sendCardAgain, sentCardId } from './sentcards';

/** How big a file the buzzer server takes in these tests (one that doesn't say: 16 MB). */
const FILE_BYTES = OLD_FILE_LIMITS.fileBytes;

const P = ['a', 'b', 'c'];

describe('buzzer rules', () => {
  it('a clue opens armed (a new armId) or closed, and nobody is locked out', () => {
    const b = { ...newBuzz(4), lockedOut: ['a'] };
    expect(buzzClueOpened(b, true, 77)).toEqual({ phase: 'armed', armId: 5, answering: null, lockedOut: [], passAt: 77 });
    expect(buzzClueOpened(b, false, 77)).toEqual({ phase: 'closed', armId: 4, answering: null, lockedOut: [], armAt: 4, passAt: 77 });
  });

  it('a clue after a 🔔 Test the buzzers between clues opens after the test’s opening, not on it', () => {
    // The board's buzzers at opening 4; the test took 5 (the room's latest).
    const board = buzzIdle(newBuzz(4));
    expect(buzzFromRoom(board, 5)).toEqual({ ...board, armId: 5 });
    // Open with the clue: a new opening past the test's (the room would keep the test's winner on 5; the host drops its buzzes).
    expect(buzzClueOpened(buzzFromRoom(board, 5), true, 1)).toMatchObject({ phase: 'armed', armId: 6 });
    // When the host says (U): closed on the test's number, still never opened (U then opens 6).
    const closed = buzzClueOpened(buzzFromRoom(board, 5), false, 1);
    expect(closed).toMatchObject({ phase: 'closed', armId: 5, armAt: 5 });
    expect(buzzNeverOpened(closed)).toBe(true);
    expect(buzzArm(closed, P).armId).toBe(6);
    // No test since: as it was (the same object).
    expect(buzzFromRoom(board, 4)).toBe(board);
    expect(buzzFromRoom(board, 0)).toBe(board);
  });

  it('tells buzzers never opened on this clue from ones opened and closed again (armAt)', () => {
    const closed = buzzClueOpened(newBuzz(4), false);
    expect(buzzNeverOpened(closed)).toBe(true);
    // (Saved with the clue and read back after a reload: the same.)
    expect(buzzNeverOpened(JSON.parse(JSON.stringify(closed)))).toBe(true);
    // Opened (U), then closed by a right answer, or by the answer going up: not "never".
    const opened = buzzArm(closed, P);
    expect(buzzNeverOpened(opened)).toBe(false);
    expect(buzzNeverOpened(buzzDone(buzzTake(opened, 'a')!))).toBe(false);
    expect(buzzNeverOpened({ ...opened, phase: 'closed' })).toBe(false);
    // Picked by hand, then let go: someone answered.
    expect(buzzNeverOpened(buzzTake(closed, 'b', true))).toBe(false);
    // Armed at once (the buzzers open by themselves), or no clue at all.
    expect(buzzNeverOpened(buzzClueOpened(newBuzz(4), true))).toBe(false);
    expect(buzzNeverOpened(buzzIdle(closed))).toBe(false);
    expect(buzzNeverOpened(null)).toBe(false);
  });

  it('the first buzz answers; a second one, or one from the lobby, does not count', () => {
    const armed = buzzClueOpened(newBuzz(), true);
    const a = buzzTake(armed, 'a')!;
    expect(a).toMatchObject({ phase: 'answering', answering: 'a', armId: 1 });
    expect(buzzTake(a, 'b')).toBeNull();
    expect(buzzTake(newBuzz(), 'a')).toBeNull();
    // The host overrides (a click, or a number key while closed).
    expect(buzzTake(buzzClueOpened(newBuzz(), false), 'b')).toMatchObject({ answering: 'b' });
    expect(buzzTake(a, 'b', true)).toMatchObject({ answering: 'b' });
  });

  it('a wrong answer locks that player out and opens the buzzers again for the rest (a new armId)', () => {
    const a = buzzTake(buzzClueOpened(newBuzz(), true, 3), 'a')!;
    const r = buzzMissed(a, 'a', P);
    // (The clue's passes go on: the same round.)
    expect(r).toEqual({ phase: 'armed', armId: 2, answering: null, lockedOut: ['a'], passAt: 3 });
    expect(buzzTake(r, 'a')).toBeNull();
    const b = buzzMissed(buzzTake(r, 'b')!, 'b', P);
    expect(b.lockedOut).toEqual(['a', 'b']);
    expect(b.armId).toBe(3);
    // Everyone missed: the buzzers stay closed.
    const c = buzzMissed(buzzTake(b, 'c')!, 'c', P);
    expect(c).toMatchObject({ phase: 'closed', lockedOut: ['a', 'b', 'c'], armId: 3 });
    expect(buzzArm(c, P).phase).toBe('closed');
  });

  it('a wrong answer with others in the buzz order: the next one who hasn’t missed answers, no new opening', () => {
    const a = buzzTake(buzzClueOpened(newBuzz(), true, 3), 'a')!;
    const r = buzzMissed(a, 'a', P, ['a', 'c', 'b']);
    expect(r).toEqual({ phase: 'answering', armId: a.armId, answering: 'c', lockedOut: ['a'], passAt: 3 });
    // c misses too: b is next; then the order is used up and the buzzers open for whoever is left.
    const s = buzzMissed(r, 'c', P, ['a', 'c', 'b']);
    expect(s).toMatchObject({ phase: 'answering', answering: 'b', lockedOut: ['a', 'c'] });
    const t = buzzMissed(buzzMissed(a, 'a', [...P, 'd'], ['a']), 'a', [...P, 'd'], ['a']);
    expect(t).toMatchObject({ phase: 'armed', answering: null, lockedOut: ['a'] });
    // A player who left the game is skipped.
    expect(buzzMissed(a, 'a', ['a', 'b'], ['a', 'gone', 'b'])).toMatchObject({ answering: 'b' });
  });

  it('0 opens them for everyone; a right answer closes them; leaving the clue clears it all', () => {
    const r = buzzMissed(buzzTake(buzzClueOpened(newBuzz(), true), 'a')!, 'a', P);
    expect(buzzReset(r, 88)).toEqual({ phase: 'armed', armId: r.armId + 1, answering: null, lockedOut: [], passAt: 88 });
    const done = buzzDone(buzzTake(r, 'b')!);
    expect(done).toMatchObject({ phase: 'closed', answering: null, lockedOut: ['a'], done: true, doneBy: 'b' });
    expect(buzzArm(done, P)).toMatchObject({ phase: 'armed', armId: r.armId + 1, lockedOut: ['a'] });
    expect(buzzIdle(done)).toEqual({ phase: 'lobby', armId: done.armId, answering: null, lockedOut: [] });
  });

  it('U resets them while someone answers and once everyone has missed; otherwise it opens them (or does nothing)', () => {
    const armed = buzzClueOpened(newBuzz(), true, 3);
    const answering = buzzTake(armed, 'a')!;
    expect(uResets(answering, P)).toBe(true);
    // Everyone missed: buzzArm would leave them shut, so U resets them.
    let all = answering;
    for (const id of P) all = buzzMissed(buzzTake(all, id, true)!, id, P);
    expect(all.lockedOut).toEqual(P);
    expect(uResets(all, P)).toBe(true);
    // Some missed, the buzzers shut (a right answer): U opens them for the rest, no reset.
    expect(uResets(buzzDone(buzzTake(buzzMissed(answering, 'a', P), 'b')!), P)).toBe(false);
    // Open already (everyone passed leaves them armed): U does nothing there.
    expect(uResets(armed, P)).toBe(false);
    expect(uResets(newBuzz(), P)).toBe(false);
  });
});

describe('team buzzers', () => {
  it('a team member’s buzz: the team answers, and the state says who on it buzzed', () => {
    const armed = buzzClueOpened(newBuzz(), true, 3);
    const a = buzzTake(armed, 'a', false, 'Ann')!;
    expect(a).toEqual({ phase: 'answering', armId: 1, answering: 'a', lockedOut: [], by: 'Ann', passAt: 3 });
    // A teammate (or anyone) buzzing after doesn't take over.
    expect(buzzTake(a, 'a', false, 'Al')).toBeNull();
    // Picked by the host: nobody on the team buzzed.
    expect(buzzTake(armed, 'a', true)).not.toHaveProperty('by');
    expect(whoBuzzed('Red team', 'Ann')).toBe('Ann (Red team)');
    expect(whoBuzzed('Ann')).toBe('Ann');
    expect(whoBuzzed('Ann', null)).toBe('Ann');
  });

  it('a wrong answer locks out the whole team; the next team in the order answers, with who buzzed for it', () => {
    const a = buzzTake(buzzClueOpened(newBuzz(), true, 5), 'a', false, 'Ann')!;
    const r = buzzMissed(a, 'a', P, [
      { id: 'a', by: 'Ann' },
      { id: 'a', by: 'Al' },
      { id: 'b', by: 'Bea' },
    ]);
    expect(r).toEqual({ phase: 'answering', armId: 1, answering: 'b', lockedOut: ['a'], by: 'Bea', passAt: 5 });
    // Team b misses too: c (no phone buzz: picked by number key earlier) is next, then a rebound for nobody left.
    const s = buzzMissed(r, 'b', P, [{ id: 'a', by: 'Ann' }, { id: 'b', by: 'Bea' }, 'c']);
    expect(s).toEqual({ phase: 'answering', armId: 1, answering: 'c', lockedOut: ['a', 'b'], passAt: 5 });
    const t = buzzMissed(s, 'c', P, ['a', 'b', 'c']);
    expect(t).toMatchObject({ phase: 'closed', lockedOut: ['a', 'b', 'c'] });
    expect(t).not.toHaveProperty('by');
    // A rebound (nobody left in the order) opens the buzzers with nobody answering.
    expect(buzzMissed(a, 'a', P, [{ id: 'a', by: 'Ann' }])).toEqual({ phase: 'armed', armId: 2, answering: null, lockedOut: ['a'], passAt: 5 });
  });

  it('the buzz order has each team once, its first buzz (a teammate’s later one is no new place)', () => {
    expect(buzzOrder([{ id: 'a', by: 'Ann' }, { id: 'b', by: 'Bea' }, { id: 'a', by: 'Al' }, 'c', 'b'])).toEqual([
      { id: 'a', by: 'Ann' },
      { id: 'b', by: 'Bea' },
      { id: 'c' },
    ]);
    expect(buzzOrder([])).toEqual([]);
  });

  it('the room is told teams are on (and new players from phones are off); off, nothing changes', () => {
    const game = jeopardyGame();
    game.players = [{ id: 'a', name: 'Red', color: '#ff0000' }];
    const session = newSession(game);
    game.settings.phoneJoin = true;
    const solo = hostState(game, session, newBuzz(), 0);
    expect(solo.allowNew).toBe(true);
    expect(solo).not.toHaveProperty('teams');
    expect(teamsOn(game.settings)).toBe(false);
    game.settings.buzzTeams = true;
    expect(teamsOn(game.settings)).toBe(true);
    expect(hostState(game, session, newBuzz(), 0)).toMatchObject({ teams: true, allowNew: false });
    expect(setupState(game, session.players, 3, 0)).toMatchObject({ teams: true, allowNew: false, phase: 'lobby' });
  });

  it('a full game (Most players) offers phones no ＋ I’m new', () => {
    const game = jeopardyGame();
    game.players = ['Ann', 'Bob', 'Cat'].map((name, i) => ({ id: name[0].toLowerCase(), name, color: ['#ff0000', '#00ff00', '#0000ff'][i] }));
    game.settings.phoneJoin = true;
    game.settings.maxPlayers = 4;
    const session = newSession(game);
    expect(hostState(game, session, newBuzz(), 0).allowNew).toBe(true);
    expect(setupState(game, session.players, 0, 0).allowNew).toBe(true);
    game.settings.maxPlayers = 3;
    expect(hostState(game, session, newBuzz(), 0).allowNew).toBe(false);
    expect(setupState(game, session.players, 0, 0).allowNew).toBe(false);
  });
});

describe('hostState (what the buzzer room is told)', () => {
  function setup() {
    const game = jeopardyGame();
    game.title = 'Quiz';
    game.players = [
      { id: 'a', name: 'Ann', color: '#ff0000' },
      { id: 'b', name: 'Bo', color: '#00ff00' },
    ];
    const r = game.rounds[0] as BoardRound;
    r.categories[0].title = 'Memes';
    const clue = r.categories[0].clues[0];
    clue.questionSlide = textSlide('This dog says doge');
    const secret = newTextEl('SECRET ANSWER HINT');
    secret.secret = true;
    secret.hostNotes = 'LAYER NOTE';
    clue.questionSlide.elements.push(secret, newImageEl('img1'));
    clue.answerSlide = textSlide('What is Shiba Inu?');
    clue.hostNotes = 'HOST NOTE';
    const session = newSession(game);
    return { game, session };
  }

  it('in the lobby: seats, scores, no clue', () => {
    const { game, session } = setup();
    const s = hostState(game, session, newBuzz(), 1000);
    expect(s).toMatchObject({ title: 'Quiz', phase: 'lobby', clue: null, answering: null, lockedOut: [], earlyLockMs: 1000, allowNew: false });
    expect(s.seats).toEqual([
      { id: 'a', name: 'Ann', color: '#ff0000' },
      { id: 'b', name: 'Bo', color: '#00ff00' },
    ]);
    expect(s.scores).toEqual({ a: 0, b: 0 });
  });

  it('a ✍ clue: the answers asked for go along with the clue words (the phones need them to answer), never the answer', () => {
    const { game, session } = setup();
    openClue(session, { round: 0, cat: 0, row: 0 }, game);
    const s = hostState(game, session, newBuzz(), 0, { answers: { id: 'c', open: true, seats: [{ id: 'a' }, { id: 'b' }] } });
    expect(s.phase).toBe('lobby');
    expect(s.clue?.text).toBe('This dog says doge');
    expect(s.answers).toEqual({ id: 'c', open: true, seats: [{ id: 'a' }, { id: 'b' }] });
    expect(JSON.stringify(s)).not.toContain('Shiba');
  });

  it('a Daily Double: the phones get its category over the wager, then its question once it shows (never its answer)', () => {
    const { game, session } = setup();
    (game.rounds[0] as BoardRound).categories[0].clues[0].type = 'dailyDouble';
    applyScore(session, game, ['b'], 500, 'x');
    openClue(session, { round: 0, cat: 0, row: 0 }, game);
    const ask = () => wagerAsk(game, session, false);
    // Nobody picked yet: no wager asked, nothing to say over it.
    session.dd!.playerId = undefined;
    expect(hostState(game, session, newBuzz(), 0, { wager: ask() }).clue).toBeNull();
    // Bo's wager box: the category and "Daily Double", no question yet.
    session.dd!.playerId = 'b';
    const splash = hostState(game, session, newBuzz(), 0, { wager: ask() });
    expect(splash.phase).toBe('lobby');
    expect(splash.clue).toEqual({ text: '', caption: 'Memes · Daily Double' });
    expect(JSON.stringify(splash)).not.toContain('doge');
    for (const seat of ['a', 'b']) expect(phoneView(splash, seat).clue).toEqual({ text: '', caption: 'Memes · Daily Double' });
    // The question up: every phone has it, under the same caption (not the tile's $200: the wager is what's at stake).
    ddShowQuestion(session, game, 'b', 300);
    const q = hostState(game, session, newBuzz(), 0, { wager: ask() });
    expect(q.clue).toEqual({ text: 'This dog says doge', caption: 'Memes · Daily Double' });
    expect(JSON.stringify(q)).not.toContain('Shiba');
    expect(JSON.stringify(q)).not.toContain('SECRET');
    for (const seat of ['a', 'b']) expect(phoneView(q, seat).clue).toEqual({ text: 'This dog says doge', caption: 'Memes · Daily Double' });
    // An older host (no clue sent on a Daily Double): as before.
    expect(phoneView({ ...q, clue: null }, 'b').clue).toBeNull();
    // A clue in the lobby with no Daily Double's wager (nor answers) still doesn't reach the phones.
    expect(phoneView({ ...q, wager: undefined }, 'b').clue).toBeNull();
  });

  it('the answer goes to the phones once it is on screen, never before (and goes again with an Undo of the reveal)', () => {
    const { game, session } = setup();
    openClue(session, { round: 0, cat: 0, row: 0 }, game);
    const closed = buzzClueOpened(newBuzz(), false);
    // Before the reveal: closed, armed, answering, a ✍ clue's answers asked for.
    for (const b of [closed, buzzArm(closed, P), buzzTake(buzzArm(closed, P), 'a')!])
      expect(JSON.stringify(hostState(game, session, b, 0))).not.toContain('Shiba');
    expect(JSON.stringify(hostState(game, session, newBuzz(), 0, { answers: { id: 'c', open: true, seats: [{ id: 'a' }] } }))).not.toContain('Shiba');
    // Revealed: its words (never a secret box's, nor host notes), and every phone shows them.
    reveal(session);
    const s = hostState(game, session, buzzDone(buzzTake(buzzArm(closed, P), 'a')!), 0);
    expect(s.shownAnswer).toBe('What is Shiba Inu?');
    expect(JSON.stringify(s)).not.toContain('SECRET');
    expect(JSON.stringify(s)).not.toContain('NOTE');
    for (const seat of ['a', 'b', null]) expect(phoneView(s, seat).shownAnswer).toBe('What is Shiba Inu?');
    // Taken off the screen again: gone from the phones.
    unreveal(session);
    expect(JSON.stringify(hostState(game, session, closed, 0))).not.toContain('Shiba');
    // An answer slide with no words: nothing.
    reveal(session);
    (game.rounds[0] as BoardRound).categories[0].clues[0].answerSlide = textSlide('');
    expect(hostState(game, session, closed, 0).shownAnswer).toBeUndefined();
  });

  it('the Final’s answer goes to the phones once it is on screen (and through the reveals), never before', () => {
    const { game, session } = setup();
    const f = game.rounds[1] as FinalRound;
    f.answerSlide = textSlide('What is the Nile?');
    goToRound(session, game, 1);
    session.intro = null;
    const has = () => JSON.stringify(hostState(game, session, newBuzz(), 0, { answers: finalAnswerAsk(game, session) })).includes('Nile');
    expect([session.finalStep ?? 'wagers', has()]).toEqual(['wagers', false]);
    finalNext(session, game);
    expect([session.finalStep, has()]).toEqual(['question', false]);
    finalNext(session, game);
    expect([session.finalStep, has()]).toEqual(['answer', true]);
    expect(hostState(game, session, newBuzz(), 0).shownAnswer).toBe('What is the Nile?');
    finalNext(session, game);
    expect([session.finalStep, has()]).toEqual(['reveal', true]);
    // Under a title card, or with the state of another Final (not this round's): nothing.
    session.intro = { stage: 'title', revealed: 0 };
    expect(has()).toBe(false);
    session.intro = null;
    session.final!.roundId = 'another-final';
    expect(has()).toBe(false);
  });

  it('lets players pick their colour unless it is turned off or there are teams', () => {
    const { game, session } = setup();
    expect(hostState(game, session, newBuzz(), 0).colorPick).toBe(true);
    game.settings.phoneColorsOff = true;
    expect(hostState(game, session, newBuzz(), 0).colorPick).toBeUndefined();
    game.settings.phoneColorsOff = undefined;
    game.settings.buzzTeams = true;
    expect(hostState(game, session, newBuzz(), 0).colorPick).toBeUndefined();
  });

  it('a tile’s value hidden in play: its caption says “?” or the tile’s words, and the value once the host shows it or points count', () => {
    const { game, session } = setup();
    const board = game.rounds[0] as BoardRound;
    const clue = board.categories[0].clues[0];
    Object.assign(clue, { value: 777, hideValue: true });
    openClue(session, { round: 0, cat: 0, row: 0 }, game);
    const said = () => hostState(game, session, buzzClueOpened(newBuzz(), true), 0);
    expect(said().clue?.caption).toBe('Memes · ?');
    expect(JSON.stringify(said())).not.toContain('777');
    clue.tileFace = { text: 'Mystery' };
    expect(said().clue?.caption).toBe('Memes · Mystery');
    session.reveals = { [`value:${board.id}/${clue.id}`]: true };
    expect(said().clue?.caption).toBe('Memes · $777');
    session.reveals = undefined;
    applyScore(session, game, ['a'], 777, 'x', clue.id);
    expect(said().clue?.caption).toBe('Memes · $777');
  });

  it('during a clue: the question words and caption only (the answer once it shows), never notes, hidden text or media', () => {
    const { game, session } = setup();
    openClue(session, { round: 0, cat: 0, row: 0 }, game);
    applyScore(session, game, ['b'], 200, 'x');
    session.revealed = true;
    const b = buzzMissed(buzzTake(buzzClueOpened(newBuzz(), true), 'a')!, 'a', ['a', 'b']);
    const s = hostState(game, session, b, 0);
    expect(s.clue?.text).toBe('This dog says doge');
    expect(s.clue?.caption).toMatch(/^Memes · /);
    expect(s).toMatchObject({ phase: 'armed', lockedOut: ['a'], scores: { a: 0, b: 200 } });
    const json = JSON.stringify(s);
    for (const leak of ['HOST NOTE', 'LAYER NOTE', 'SECRET', 'img1', 'answerSlide', 'hostNotes', 'media']) expect(json).not.toContain(leak);
    // (Revealed: its words, as on screen.)
    expect(s.shownAnswer).toBe('What is Shiba Inu?');
    expect(Object.keys(s).sort()).toEqual([
      'allowNew',
      'answerShown',
      'answering',
      'armId',
      'clue',
      'colorPick',
      'currency',
      'earlyLockMs',
      'lockedOut',
      'phase',
      'scores',
      'seats',
      'shownAnswer',
      'title',
    ]);
  });

  it('a tile with no answer step waits for U: a pick is only a pick, and no Pass, until the host opens the buzzers', () => {
    const { game, session } = setup();
    const clue = (game.rounds[0] as BoardRound).categories[0].clues[0];
    openClue(session, { round: 0, cat: 0, row: 0 }, game);
    const shut = buzzClueOpened(newBuzz(4), false, 7);
    // A tile with an answer never waits, its buzzers opened by the host or not.
    expect([buzzOpensShut(clue), buzzWaitsForU(clue, shut), buzzWaitsForU(undefined, shut)]).toEqual([false, false, false]);
    clue.noAnswer = true;
    expect([buzzOpensShut(clue), buzzWaitsForU(clue, shut)]).toEqual([true, true]);
    expect(passAsk(game, session, shut)).toBeNull();
    // A reload before U: still waiting. After U, a reload too: an ordinary buzz-in tile.
    const back = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;
    expect(buzzWaitsForU(clue, back(shut))).toBe(true);
    const armed = buzzArm(shut, P);
    expect([buzzWaitsForU(clue, armed), buzzWaitsForU(clue, back(armed)), buzzWaitsForU(clue, null)]).toEqual([false, false, false]);
    expect(passAsk(game, session, armed)).toEqual({ id: `${clue.id}@7` });
    // One ticked ✍ Everyone answers before: no box to type in, the same buzzers, and ✔ / ✘ as a buzz-in tile's.
    clue.everyone = true;
    expect(everyoneAnswerAsk(game, session)).toBeNull();
    expect([buzzWaitsForU(clue, shut), passAsk(game, session, shut), passAsk(game, session, armed)]).toEqual([true, null, { id: `${clue.id}@7` }]);
    session.scoreLog.push({ id: 'e1', ts: 1, playerId: 'a', delta: -200, reason: 'x', clueId: clue.id, right: false });
    expect(buzzVerdicts(game, session)).toEqual({ a: { right: false, delta: -200 } });
    expect(seatResults(game, session)?.a).toMatchObject({ kind: 'buzz', right: false, delta: -200 });
    // Standard again, the tick is back.
    delete clue.noAnswer;
    expect(everyoneAnswerAsk(game, session)?.open).toBe(true);
    expect([passAsk(game, session, armed), buzzVerdicts(game, session), seatResults(game, session)?.a.kind]).toEqual([null, null, 'typed']);
    clue.noAnswer = true;
    delete clue.everyone;
    // An older wheel tile with a question, ticked No answer: the same. One with nothing to ask has nobody to wait for, and
    // Everyone wagers has its answer step.
    clue.type = 'wheel';
    expect(buzzOpensShut(clue)).toBe(true);
    expect(buzzOpensShut({ ...clue, questionSlide: { background: {}, elements: [] }, answerSlide: { background: {}, elements: [] } })).toBe(false);
    expect(buzzOpensShut({ ...clue, type: 'standard', wager: true })).toBe(false);
  });

  it('Pass: an ordinary buzz-in clue takes passes, in a round named by the clue and when its passes began', () => {
    const { game, session } = setup();
    const clue = (game.rounds[0] as BoardRound).categories[0].clues[0];
    expect(passAsk(game, session, buzzClueOpened(newBuzz(), true, 7))).toBeNull();
    openClue(session, { round: 0, cat: 0, row: 0 }, game);
    const b = buzzClueOpened(newBuzz(), false, 7);
    expect(passAsk(game, session, b)).toEqual({ id: `${clue.id}@7` });
    // Through a buzz, a miss and a right answer the round stays; ↺ Reset starts another; put away (lobby): none.
    const missed = buzzMissed(buzzTake(buzzArm(b, P), 'a')!, 'a', P);
    expect(passAsk(game, session, missed)?.id).toBe(`${clue.id}@7`);
    expect(passAsk(game, session, buzzDone(buzzTake(missed, 'b')!))?.id).toBe(`${clue.id}@7`);
    expect(passAsk(game, session, buzzReset(missed, 9))?.id).toBe(`${clue.id}@9`);
    expect(passAsk(game, session, buzzIdle(b))).toBeNull();
    // It goes to the room with the clue, never on the board.
    expect(hostState(game, session, b, 0, { pass: passAsk(game, session, b) }).pass).toEqual({ id: `${clue.id}@7` });
    expect(hostState(game, session, buzzIdle(b), 0, { pass: { id: 'x' } }).pass).toBeUndefined();
    // Everyone must play, ✍ Everyone answers, a Daily Double, a partner clue: no Pass.
    clue.mustPlay = true;
    expect(passAsk(game, session, b)).toBeNull();
    delete clue.mustPlay;
    clue.everyone = true;
    expect(passAsk(game, session, b)).toBeNull();
    delete clue.everyone;
    clue.type = 'dailyDouble';
    expect(passAsk(game, session, b)).toBeNull();
    clue.type = 'wheel';
    expect(passAsk(game, session, b)).toEqual({ id: `${clue.id}@7` });
    // (A ✍ tick kept from when it was a standard tile has no effect on it.)
    clue.everyone = true;
    expect(passAsk(game, session, b)).toEqual({ id: `${clue.id}@7` });
    delete clue.everyone;
    // A partner clue: no Pass, unless tonight it plays as a normal clue (🤝 Make them normal clues).
    clue.type = 'partner';
    expect(passAsk(game, session, b)).toBeNull();
    session.plainPartners = true;
    expect(passAsk(game, session, b)).toEqual({ id: `${clue.id}@7` });
    delete session.plainPartners;
    clue.type = 'standard';
    session.dd = { stage: 'question', playerId: 'a', wager: 0 };
    expect(passAsk(game, session, b)).toBeNull();
  });

  it('Pass: a game whose passes are final says so to the room', () => {
    const { game, session } = setup();
    const clue = (game.rounds[0] as BoardRound).categories[0].clues[0];
    openClue(session, { round: 0, cat: 0, row: 0 }, game);
    const b = buzzClueOpened(newBuzz(), false, 7);
    game.settings.passFinal = true;
    expect(passAsk(game, session, b)).toEqual({ id: `${clue.id}@7`, final: true });
    expect(hostState(game, session, b, 0, { pass: passAsk(game, session, b) }).pass).toEqual({ id: `${clue.id}@7`, final: true });
    delete game.settings.passFinal;
    expect(passAsk(game, session, b)).toEqual({ id: `${clue.id}@7` });
  });

  it('a phone sees no clue on the board, even if the buzz state says otherwise', () => {
    const { game, session } = setup();
    const s = hostState(game, session, { phase: 'armed', armId: 2, answering: null, lockedOut: [] }, 0);
    expect(s.clue).toBeNull();
  });

  it('only the players in the game (no avatars or stats) and only locked-out players still there', () => {
    const { game, session } = setup();
    session.players[0].avatar = 'pic';
    openClue(session, { round: 0, cat: 0, row: 0 }, game);
    const s = hostState(game, session, { phase: 'armed', armId: 3, answering: null, lockedOut: ['gone', 'b'] }, 1000);
    expect(s.lockedOut).toEqual(['b']);
    expect(JSON.stringify(s.seats)).not.toContain('pic');
  });

  it('a right answer: the phones are told who got it (only while closed)', () => {
    const { game, session } = setup();
    openClue(session, { round: 0, cat: 0, row: 0 }, game);
    const done = buzzDone(buzzTake(buzzClueOpened(newBuzz(), true), 'b')!);
    expect(hostState(game, session, done, 0)).toMatchObject({ phase: 'closed', done: { by: 'b' } });
    expect(hostState(game, session, buzzArm(done, ['a', 'b']), 0).done).toBeUndefined();
    expect(hostState(game, session, buzzClueOpened(newBuzz(), false), 0).done).toBeUndefined();
  });

  it('the status line, locked seats, the points symbol and long names cut to fit', () => {
    const { game, session } = setup();
    session.players[0].name = 'A'.repeat(60);
    game.settings.currencySymbol = '€';
    const s = hostState(game, session, newBuzz(), 0, { status: { text: 'Hi' }, locked: true });
    expect(s).toMatchObject({ status: { text: 'Hi' }, locked: true, currency: '€' });
    expect(Array.from(s.seats[0].name)).toHaveLength(40);
    expect(s.seats[0].name.endsWith('…')).toBe(true);
    expect('status' in hostState(game, session, newBuzz(), 0, { status: null })).toBe(false);
  });

  it('phoneStatus: what phones say when nobody buzzes', () => {
    const { game, session } = setup();
    expect(phoneStatus(game, session, true)).toEqual({ text: 'The game starts soon' });
    session.phase = 'board';
    session.intro = null;
    session.currentPickerId = 'a';
    expect(phoneStatus(game, session)).toEqual({ text: 'Ann picks the next clue', seats: ['a'], seatsText: 'Your pick! Tell the host which clue' });
    // Teams: each phone on the team is told it's the team's pick (not each one's to call), and its Daily Double.
    game.settings.buzzTeams = true;
    expect(phoneStatus(game, session)?.seatsText).toBe('Your team’s pick! Tell the host which clue');
    // A room that takes a small line (cards): "Your pick!" is the picker's big line, what to do under it.
    expect(phoneStatus(game, session, false, { cards: true })).toEqual({
      text: 'Ann picks the next clue',
      seats: ['a'],
      seatsText: 'Your team’s pick!',
      seatsSub: 'Tell the host which clue',
    });
    game.settings.buzzTeams = false;
    expect(phoneStatus(game, session, false, { cards: true })).toMatchObject({ seatsText: 'Your pick!', seatsSub: 'Tell the host which clue' });
    game.settings.buzzTeams = true;
    session.phase = 'clue';
    session.dd = { stage: 'splash', playerId: 'b' };
    expect(phoneStatus(game, session)?.seatsText).toBe('Daily Double — your team’s up!');
    game.settings.buzzTeams = false;
    session.phase = 'board';
    session.dd = null;
    // Played out: nobody picks (no seat told to).
    const board = game.rounds[0] as BoardRound;
    for (const c of playableClues(board)) session.used[c.id] = true;
    expect(phoneStatus(game, session)).toEqual({ text: `${board.name} is done` });
    session.used = {};
    session.phase = 'clue';
    session.dd = { stage: 'splash', playerId: 'b' };
    expect(phoneStatus(game, session)).toEqual({ text: 'Daily Double: Bo', seats: ['b'], seatsText: 'Daily Double — you’re up!' });
    // Judged, its question up: how it went (an Undo of the mark goes back).
    openClue(session, { round: 0, cat: 0, row: 0 }, game);
    session.dd = { stage: 'question', playerId: 'b', wager: 300 };
    const clue = board.categories[0].clues[0].id;
    applyScore(session, game, ['b'], 300, 'Right', clue);
    expect(phoneStatus(game, session)).toEqual({ text: 'Bo got the Daily Double', seats: ['b'], seatsText: 'You got it!' });
    undo(session);
    expect(phoneStatus(game, session)?.text).toBe('Daily Double: Bo');
    applyScore(session, game, ['b'], -300, 'Wrong', clue);
    expect(phoneStatus(game, session)).toEqual({ text: 'Bo missed the Daily Double', seats: ['b'], seatsText: 'Not this time' });
    game.settings.buzzTeams = true;
    undo(session);
    applyScore(session, game, ['b'], 300, 'Right', clue);
    expect(phoneStatus(game, session)?.seatsText).toBe('Your team got it!');
    game.settings.buzzTeams = false;
    session.dd = null;
    expect(phoneStatus(game, session)).toBeNull();
    session.phase = 'end';
    expect(phoneStatus(game, session)?.text).toBe('Game over: thanks for playing!');
    // The game is over: the room is told (phones say where each came).
    expect(hostState(game, session, newBuzz(), 0).over).toBe(true);
    session.phase = 'board';
    expect(hostState(game, session, newBuzz(), 0).over).toBeUndefined();
  });

  it('phoneStatus: a board game round says whose turn it is, and "Your turn!" on that player’s phone', () => {
    const { game, session } = setup();
    const round = newBoardGameRound('Race');
    game.rounds.push(round);
    session.currentRound = game.rounds.length - 1;
    session.intro = null;
    session.phase = 'boardgame';
    // (No turn order yet: the round's name, as before.)
    expect(phoneStatus(game, session)).toEqual({ text: 'Race' });
    session.boardgames = { [round.id]: { positions: {}, order: ['a', 'b'], turn: 1 } };
    expect(phoneStatus(game, session)).toEqual({ text: 'Bo’s turn', seats: ['b'], seatsText: 'Your turn! Race' });
    // A room that takes a small line: "Your turn!" is the big line, the round's name under it.
    expect(phoneStatus(game, session, false, { cards: true })).toEqual({ text: 'Bo’s turn', seats: ['b'], seatsText: 'Your turn!', seatsSub: 'Race' });
    game.settings.buzzTeams = true;
    expect(phoneStatus(game, session, false, { cards: true })?.seatsText).toBe('Your team’s turn!');
    game.settings.buzzTeams = false;
    // A player who left: nobody's turn to say.
    session.boardgames[round.id].order = ['zz'];
    session.boardgames[round.id].turn = 0;
    expect(phoneStatus(game, session)).toEqual({ text: 'Race' });
  });

  it('phoneStatus: the tiebreaker: the tied players buzz in, everyone else is told who is tied', () => {
    const { game, session } = setup();
    game.players.push({ id: 'c', name: 'Cy', color: '#0000ff' });
    session.players.push({ id: 'c', name: 'Cy', color: '#0000ff', startScore: 0 });
    applyScore(session, game, ['a', 'b'], 200, 'x');
    // Ann and Bo tied for first ($200 each), Cy not. Nothing greyed: the tied buzz in as on any clue.
    session.phase = 'tiebreaker';
    expect(phoneStatus(game, session, false, { cards: true })).toEqual({
      text: 'Tiebreaker!',
      sub: 'Ann & Bo are tied for first',
      seats: ['a', 'b'],
      seatsText: 'Tiebreaker!',
      seatsSub: 'Buzz when it lights up',
    });
    // (A room that takes no cards drops those lines: just the words.)
    expect(phoneStatus(game, session)).toEqual({ text: 'Tiebreaker!' });
  });

  it('the tiebreaker: its question goes to the phones while its buzzers are out, with the seats not in it', () => {
    const { game, session } = setup();
    game.tiebreaker = { questionSlide: textSlide('Closest to 100?'), answerSlide: textSlide('97') };
    session.players.push({ id: 'c', name: 'Cy', color: '#0000ff', startScore: 0 });
    applyScore(session, game, ['a', 'b'], 200, 'x');
    session.phase = 'tiebreaker';
    expect(tiebreakOut(session)).toEqual(['c']);
    // Opened (by the game's Buzzers open setting): everyone not tied is locked out from the start.
    const armed = buzzClueOpened(newBuzz(), true, 1, tiebreakOut(session));
    expect(armed).toMatchObject({ phase: 'armed', lockedOut: ['c'] });
    expect(buzzClueOpened(newBuzz(), false, 1, ['c'])).toMatchObject({ phase: 'closed', lockedOut: ['c'] });
    // U arms only the tied (Cy stays out); once both missed, the buzzers close (U resets them for the tied again).
    expect(buzzArm(buzzClueOpened(newBuzz(), false, 1, ['c']), ['a', 'b', 'c'])).toMatchObject({ phase: 'armed', lockedOut: ['c'] });
    const missed = buzzMissed(buzzMissed(buzzTake(armed, 'a')!, 'a', ['a', 'b', 'c']), 'b', ['a', 'b', 'c']);
    expect(missed.phase).toBe('closed');
    expect(uResets(missed, ['a', 'b', 'c'])).toBe(true);
    expect(buzzTake(armed, 'c')).toBeNull();
    const st = hostState(game, session, armed, 0, { notIn: tiebreakOut(session) });
    expect(st.clue).toEqual({ text: 'Closest to 100?', caption: 'Tiebreaker' });
    expect(st.lockedOut).toEqual(['c']);
    expect(st.notIn).toEqual(['c']);
    expect(JSON.stringify(st)).not.toContain('97');
    // Its answer once it's on screen; nothing of it with the buzzers put away.
    session.tiebreakerRevealed = true;
    expect(hostState(game, session, armed, 0)).toMatchObject({ answerShown: true, shownAnswer: '97' });
    expect(hostState(game, session, newBuzz(), 0).clue).toBeNull();
    // (Not in the tiebreaker: nobody is out.)
    session.phase = 'end';
    expect(tiebreakOut(session)).toEqual([]);
    expect(hostState(game, session, newBuzz(), 0, { notIn: [] }).notIn).toBeUndefined();
  });

  it('the ✍ tiebreaker: the tied players’ answers only, its own round per play, open until its answer is up', () => {
    const { game, session } = setup();
    game.tiebreaker = {
      questionSlide: textSlide('Closest to 100?'),
      answerSlide: textSlide('97'),
      everyone: true,
      choices: [
        { id: 'c1', text: '97', right: true },
        { id: 'c2', text: '50' },
      ],
    };
    session.players.push({ id: 'c', name: 'Cy', color: '#0000ff', startScore: 0 });
    session.answerKey = 'k1234567';
    applyScore(session, game, ['a', 'b'], 200, 'x');
    expect(tiebreakerAnswerAsk(game, session)).toBeNull();
    startTiebreaker(session);
    const id = `tb:${session.tbAt}@k1234567`;
    expect(tiebreakerRoundId(session)).toBe(id);
    expect(tiebreakerAnswerAsk(game, session, { choices: true })).toEqual({
      id,
      open: true,
      seats: [{ id: 'a' }, { id: 'b' }],
      choices: [
        { id: 'c1', text: '97' },
        { id: 'c2', text: '50' },
      ],
      autoSend: true,
    });
    session.remote = { code: 'ABCD', hostToken: 't', base: 'https://x', answers: { id, seats: { b: { text: '50', n: 1, pick: 'c2' } } } };
    // Bo marked ✘ (a 0 mark), Ann crowned: each closed with their verdict.
    logZero(session, ['b'], 'Tiebreaker', tbTag(session), false);
    session.rollOffWinner = 'a';
    session.tieAmong = ['a', 'b'];
    session.tiebreakClue = true;
    expect(tiebreakerAnswerAsk(game, session)?.seats).toEqual([
      { id: 'a', closed: true, verdict: { right: true, delta: 0 } },
      { id: 'b', got: 1, closed: true, verdict: { right: false, delta: 0 } },
    ]);
    // The question goes along with them (the buzzers put away), never its answer before it's up.
    const st = hostState(game, session, newBuzz(), 0, { answers: tiebreakerAnswerAsk(game, session) });
    expect(st.clue).toEqual({ text: 'Closest to 100?', caption: 'Tiebreaker' });
    expect(JSON.stringify(st)).not.toContain('"97"');
    session.tiebreakerRevealed = true;
    expect(tiebreakerAnswerAsk(game, session)?.open).toBe(false);
    // Its answer shown, they lock for good (Play does so then): 🙈 Hide answer doesn't let the tied change theirs.
    lockAnswers(session, id);
    expect(session.remote.answers).toEqual({ id, seats: { b: { text: '50', n: 1, pick: 'c2' } }, locked: true });
    unreveal(session);
    expect(tiebreakerAnswerAsk(game, session)?.open).toBe(false);
    session.tiebreakerRevealed = true;
    // The tied seats' line says to type (a room that takes small lines).
    expect(phoneStatus(game, session, false, { cards: true, tbTyped: true })?.seatsSub).toBe('Type your answer');
    // ✍ unticked: none.
    delete game.tiebreaker.everyone;
    expect(tiebreakerAnswerAsk(game, session)).toBeNull();
  });

  it('the buzzers’ saved state names the tiebreaker as “tb”, so a reload during it keeps who is answering', () => {
    const { game, session } = setup();
    expect(buzzKey(session)).toBeNull();
    session.currentClue = { round: 0, cat: 1, row: 2 };
    expect(buzzKey(session)).toBe('0.1.2');
    session.currentClue = null;
    applyScore(session, game, ['a', 'b'], 200, 'x');
    startTiebreaker(session);
    expect(buzzKey(session)).toBe('tb');
  });

  it('the tiebreaker: a tied player who buzzes in again once U opened the buzzers after everyone missed answers anew', () => {
    // Ann and Bo tied, Cy not (locked out from the start).
    let b = buzzClueOpened(newBuzz(0), true, 1, ['c']);
    b = buzzTake(b, 'a')!;
    expect(buzzedAgain(b, 'a')).toBe(true);
    // Ann misses (locked out), then Bo buzzes and misses: nobody left, the buzzers close.
    b = buzzMissed(b, 'a', P);
    expect(buzzedAgain(b, 'a')).toBe(false);
    b = buzzMissed(buzzTake(b, 'b')!, 'b', P);
    expect(b.phase).toBe('closed');
    // Picked by hand now, Ann is still out: a ✘ on her is the old answer again.
    expect(buzzedAgain(buzzTake(b, 'a', true), 'a')).toBe(false);
    // U opens them again for the tied (Play's stealArm): Ann buzzes in, a new answer; her miss passes the buzz to Bo.
    b = buzzTake(buzzArm({ ...b, answering: null, lockedOut: ['c'] }, P), 'a')!;
    expect(buzzedAgain(b, 'a')).toBe(true);
    expect(buzzedAgain(b, 'b')).toBe(false);
    b = buzzMissed(b, 'a', P, ['b']);
    expect(b).toMatchObject({ phase: 'answering', answering: 'b', lockedOut: ['c', 'a'] });
    expect(buzzedAgain(b, 'b')).toBe(true);
  });

  it('the tiebreaker: a tied player marked ✘ has a result of its kind, and its winner “won” it', () => {
    const { game, session } = setup();
    applyScore(session, game, ['a', 'b'], 200, 'x');
    startTiebreaker(session);
    expect(seatResults(game, session)).toBeNull();
    logZero(session, ['a'], 'Tiebreaker', tbTag(session), false);
    expect(seatResults(game, session)).toEqual({ a: { kind: 'tiebreak', right: false, delta: 0, key: expect.any(String) } });
    session.rollOffWinner = 'b';
    session.tieAmong = ['a', 'b'];
    session.tiebreakClue = true;
    expect(seatResults(game, session, 0, () => ['x'])?.b).toEqual({ kind: 'tiebreak', right: true, delta: 0, key: `${tbTag(session)}:won:b` });
    // (A play before this one's marks aren't this one's.)
    session.tbAt = Date.now() + 10_000;
    expect(seatResults(game, session)?.a).toBeUndefined();
  });

  it('the tiebreaker: points given during it are no tiebreaker result, to the untied or to a tied player not crowned', () => {
    const { game, session } = setup();
    game.players.push({ id: 'c', name: 'Cy', color: '#0000ff' });
    session.players.push({ id: 'c', name: 'Cy', color: '#0000ff', startScore: 0 });
    applyScore(session, game, ['a', 'b'], 200, 'x');
    startTiebreaker(session);
    // ± Points… during it (tagged tb:<tbAt>, as Play tags them): Cy +100, then Ann and Bo +100 each (still tied).
    applyScore(session, game, ['c'], 100, 'Fix', tbTag(session));
    applyScore(session, game, ['a', 'b'], 100, 'Fix', tbTag(session));
    expect(seatResults(game, session)).toBeNull();
    // A tied player's ✘ (a 0 mark) still is.
    logZero(session, ['a'], 'Tiebreaker', tbTag(session), false);
    expect(Object.keys(seatResults(game, session) ?? {})).toEqual(['a']);
  });

  it('phoneView: each phone gets its seat’s place and gap while the game is on (scores are on stream)', () => {
    const { game, session } = setup();
    game.players.push({ id: 'c', name: 'Cy', color: '#0000ff' });
    session.players.push({ id: 'c', name: 'Cy', color: '#0000ff', startScore: 0 });
    setScore(session, 'a', 1200);
    setScore(session, 'b', 800);
    setScore(session, 'c', -200);
    const s = hostState(game, session, newBuzz(), 0);
    // 1st: how far ahead of the next; the others: how far behind the leader.
    expect(phoneView(s, 'a').rank).toEqual({ place: 1, of: 3, gap: 400 });
    expect(phoneView(s, 'b').rank).toEqual({ place: 2, of: 3, gap: 400 });
    expect(phoneView(s, 'c').rank).toEqual({ place: 3, of: 3, gap: 1400 });
    // Tied: the same place, said so (tied for 1st: no gap).
    expect(phoneView({ ...s, scores: { a: 500, b: 500, c: 0 } }, 'b').rank).toEqual({ place: 1, of: 3, gap: 0, tied: true });
    expect(phoneView({ ...s, scores: { a: 900, b: 500, c: 500 } }, 'c').rank).toEqual({ place: 2, of: 3, gap: 400, tied: true });
    // Not for a phone with no seat, a game of one, or a game that's over (where it came says it then).
    expect(phoneView(s, null).rank).toBeUndefined();
    expect(phoneView({ ...s, seats: s.seats.slice(0, 1) }, 'a').rank).toBeUndefined();
    expect(phoneView({ ...s, over: true }, 'a').rank).toBeUndefined();
  });

  it('phoneView: a status line meant for this seat alone is marked as its own (the phone nudges for it)', () => {
    const { game, session } = setup();
    const s = hostState(game, session, newBuzz(), 0, { status: { text: 'Ann picks the next clue', seats: ['a'], seatsText: 'Your pick!' } });
    expect(phoneView(s, 'a')).toMatchObject({ status: 'Your pick!', statusMine: true });
    expect(phoneView(s, 'b').status).toBe('Ann picks the next clue');
    expect(phoneView(s, 'b')).not.toHaveProperty('statusMine');
    expect(phoneView({ ...s, status: { text: 'Round 2 is starting' } }, 'a')).not.toHaveProperty('statusMine');
  });

  it('phoneView: the Final’s wagers say who they wait on (names only), and the last one missing that it’s theirs', () => {
    const { game, session } = setup();
    game.players.push({ id: 'c', name: 'Cy', color: '#0000ff' });
    session.players.push({ id: 'c', name: 'Cy', color: '#0000ff', startScore: 0 });
    const base = hostState(game, session, newBuzz(), 0);
    const ask = (seats: { id: string; max: number; amount?: number }[], open = true, kind: 'dd' | 'final' = 'final') => ({
      ...base,
      wager: { id: 'w', kind, open, seats },
    });
    // Nobody's in yet: nobody is told to hurry, nor who's missing.
    const none = ask([
      { id: 'a', max: 2000 },
      { id: 'b', max: 2000 },
      { id: 'c', max: 2000 },
    ]);
    for (const id of ['a', 'b', 'c']) expect(phoneView(none, id).wager).not.toHaveProperty('waiting');
    for (const id of ['a', 'b', 'c']) expect(phoneView(none, id).wager).not.toHaveProperty('last');
    // Ann's in: her phone says who it waits on (never their amounts); theirs say nothing yet.
    const one = ask([
      { id: 'a', max: 2000, amount: 300 },
      { id: 'b', max: 2000 },
      { id: 'c', max: 2000 },
    ]);
    expect(phoneView(one, 'a').wager).toMatchObject({ waiting: ['Bo', 'Cy'] });
    expect(phoneView(one, 'b').wager).not.toHaveProperty('last');
    // Only Cy is missing: everyone's waiting on her, and her phone says so.
    const two = ask([
      { id: 'a', max: 2000, amount: 300 },
      { id: 'b', max: 2000, amount: 0 },
      { id: 'c', max: 2000 },
    ]);
    expect(phoneView(two, 'a').wager).toMatchObject({ waiting: ['Cy'] });
    expect(phoneView(two, 'c').wager).toMatchObject({ last: true });
    expect(phoneView(two, 'c').wager).not.toHaveProperty('waiting');
    // A phone of Cy's that sent one the host hasn't taken yet: hers is in.
    expect(phoneView(two, 'c', null, null, { amount: 100, n: 1 }).wager).not.toHaveProperty('last');
    // Not once the wagers lock, nor on a Daily Double (one player), nor alone in the Final.
    expect(phoneView(ask(two.wager.seats, false), 'c').wager).not.toHaveProperty('last');
    expect(phoneView(ask(two.wager.seats, false), 'a').wager).not.toHaveProperty('waiting');
    expect(phoneView(ask([{ id: 'c', max: 2000 }], true, 'dd'), 'c').wager).not.toHaveProperty('last');
    expect(phoneView(ask([{ id: 'c', max: 2000 }]), 'c').wager).not.toHaveProperty('last');
  });

  it('phoneView: a ✍ answer in, the phone says whom the answers still wait on (names only, by what the host has had)', () => {
    const { game, session } = setup();
    game.players.push({ id: 'c', name: 'Cy', color: '#0000ff' });
    session.players.push({ id: 'c', name: 'Cy', color: '#0000ff', startScore: 0 });
    const base = hostState(game, session, newBuzz(), 0);
    const ask = (seats: { id: string; got?: number; closed?: true }[], open = true) => ({ ...base, answers: { id: 'q', open, seats } });
    const sent = { text: 'Paris', n: 1 };
    // Nobody's in: nobody is told who it waits on.
    const none = ask([{ id: 'a' }, { id: 'b' }, { id: 'c' }]);
    for (const id of ['a', 'b', 'c']) expect(phoneView(none, id).answer).not.toHaveProperty('waiting');
    // Ann's in (the host has it, or her phone just sent it): Bo and Cy, never their words.
    const one = ask([{ id: 'a', got: 1 }, { id: 'b' }, { id: 'c' }]);
    expect(phoneView(one, 'a').answer).toMatchObject({ waiting: ['Bo', 'Cy'] });
    expect(phoneView(none, 'a', null, null, null, false, sent).answer).toMatchObject({ waiting: ['Bo', 'Cy'] });
    expect(phoneView(one, 'b').answer).not.toHaveProperty('waiting');
    // Bo's in too, Cy judged already (closed): nobody left to wait on.
    expect(
      phoneView(
        ask([
          { id: 'a', got: 1 },
          { id: 'b', got: 2 },
          { id: 'c', closed: true },
        ]),
        'a',
      ).answer,
    ).not.toHaveProperty('waiting');
    expect(phoneView(ask([{ id: 'a', got: 1 }, { id: 'b', got: 2 }, { id: 'c' }]), 'a').answer).toMatchObject({ waiting: ['Cy'] });
    // Not with choices (the buttons keep their place), nor once the answers lock, nor for a seat not in them.
    const four = ['A', 'B', 'C', 'D'].map((text, i) => ({ id: String(i), text }));
    expect(phoneView({ ...one, answers: { ...one.answers, choices: four } }, 'a').answer).not.toHaveProperty('waiting');
    expect(phoneView(ask([{ id: 'a', got: 1 }, { id: 'b' }], false), 'a').answer).not.toHaveProperty('waiting');
    expect(phoneView(ask([{ id: 'a', got: 1 }, { id: 'b' }]), 'c').answer).not.toHaveProperty('waiting');
    // Cy has no phone (she answers out loud, never sends): only the seats with one are waited on (the room passes them).
    const phoned = new Set(['a', 'b']);
    const by = (x: typeof one, id: string) => phoneView(x, id, null, null, null, false, null, false, null, phoned).answer;
    expect(by(one, 'a')).toMatchObject({ waiting: ['Bo'] });
    expect(by(ask([{ id: 'a', got: 1 }, { id: 'b', got: 2 }, { id: 'c' }]), 'a')).not.toHaveProperty('waiting');
    expect(by(ask([{ id: 'a', got: 1 }, { id: 'b', got: 2 }, { id: 'c' }]), 'b')).not.toHaveProperty('waiting');
  });

  it('game over after a tiebreaker: the room is told who won it, so the phones rank as the end screen does', () => {
    const { game, session } = setup();
    session.phase = 'end';
    // Ann and Bo tied for first (0 each); Bo won the roll-off.
    session.rollOffWinner = 'b';
    const s = hostState(game, session, newBuzz(), 0);
    expect(s).toMatchObject({ over: true, winner: 'b' });
    expect(places(session).map((p) => [p.player.id, p.place])).toEqual([
      ['b', 1],
      ['a', 2],
    ]);
    expect(phoneView(s, 'b').final).toEqual({ place: 1, of: 2 });
    expect(phoneView(s, 'a').final).toEqual({ place: 2, of: 2 });
    // No tie any more (a score fixed later): nothing to settle.
    applyScore(session, game, ['a'], 100, 'x');
    expect('winner' in hostState(game, session, newBuzz(), 0)).toBe(false);
    // Not over: no winner either.
    applyScore(session, game, ['b'], 100, 'x');
    session.phase = 'board';
    expect('winner' in hostState(game, session, newBuzz(), 0)).toBe(false);
  });

  it('question text: text boxes top to bottom', () => {
    const s = textSlide('second');
    s.elements[0].y = 300;
    s.elements.push(newTextEl('first', { x: 0, y: 10, w: 100, h: 50 }));
    expect(questionText(s)).toBe('first\nsecond');
    expect(questionText(undefined)).toBe('');
  });

  it('question text: up to 1000 characters, cut with “…” on a whole character', () => {
    const long = 'Name the scientist. '.repeat(50);
    expect(questionText(textSlide(long.slice(0, 996)))).toBe(long.slice(0, 996).trim());
    const cut = questionText(textSlide('x'.repeat(1200)));
    expect(cut.length).toBe(1000);
    expect(cut.endsWith('x…')).toBe(true);
    // An emoji (two units) or a flag (four) right at the edge goes whole or not at all.
    for (const pic of ['😀', '🇬🇧']) {
      for (let at = 994; at <= 1000; at++) {
        const q = questionText(textSlide('x'.repeat(at) + pic.repeat(20)));
        expect(q.length).toBeLessThanOrEqual(1000);
        expect(q.endsWith('…')).toBe(true);
        expect(q.slice(at, -1).length % pic.length).toBe(0);
        expect(q.slice(at, -1).replaceAll(pic, '')).toBe('');
      }
    }
  });

  it('question text: line breaks stay, blank lines go (a slide’s spacing)', () => {
    expect(questionText(textSlide('first\n\n  \nsecond'))).toBe('first\nsecond');
    expect(questionText(textSlide('A) x\nB) y'))).toBe('A) x\nB) y');
    const s = textSlide('Which one?\n\n');
    s.elements.push(newTextEl('\n\nA) x\n\n\nB) y', { x: 0, y: 500, w: 100, h: 50 }));
    expect(questionText(s)).toBe('Which one?\nA) x\nB) y');
  });

  it('what viewers see as a slide comes up: no secret, see-through or later item (a hint), for the phones too', () => {
    const s = textSlide('question');
    const hint = newTextEl('hint', { x: 0, y: 200, w: 100, h: 50 });
    hint.entrance = { type: 'fade', delay: 20, duration: 1 };
    const clear = { ...newTextEl('see-through', { x: 0, y: 300, w: 100, h: 50 }), opacity: 0 };
    const secret = { ...newTextEl('secret', { x: 0, y: 400, w: 100, h: 50 }), secret: true };
    const soon = newTextEl('soon', { x: 0, y: 500, w: 100, h: 50 });
    soon.entrance = { type: 'pop', delay: 1, duration: 1 };
    s.elements.push(hint, clear, secret, soon);
    expect(s.elements.filter(seenAtOnce).map((e) => (e.kind === 'text' ? e.text : ''))).toEqual(['question', 'soon']);
    expect(questionText(s)).toBe('question\nsoon');
  });
});

describe('wagerAsk (the wagers phones may send)', () => {
  function setup() {
    const game = jeopardyGame();
    game.players = [
      { id: 'a', name: 'Ann', color: '#ff0000' },
      { id: 'b', name: 'Bo', color: '#00ff00' },
      { id: 'c', name: 'Cy', color: '#0000ff' },
    ];
    const r = game.rounds[0] as BoardRound;
    r.categories[0].clues[0].type = 'dailyDouble';
    const session = newSession(game);
    session.phase = 'board';
    session.intro = null;
    return { game, session };
  }

  it('a Final whose question was on screen stays locked for phones after an Undo back to its wagers', () => {
    const { game, session } = setup();
    applyScore(session, game, ['a', 'b'], 500, 'x');
    const fi = game.rounds.findIndex((r) => r.mode === 'final');
    goToRound(session, game, fi);
    session.intro = null;
    expect(wagerAsk(game, session, true)?.open).toBe(true);
    finalNext(session, game);
    expect(wagerAsk(game, session, true)?.open).toBe(false);
    session.finalStep = 'wagers';
    expect(wagerAsk(game, session, true)?.open).toBe(false);
    // Then to the round before and back to the Final: still locked.
    goToRound(session, game, 0);
    goToRound(session, game, fi);
    expect([session.finalStep, wagerAsk(game, session, true)?.open]).toEqual(['wagers', false]);
  });

  it("a phone's Final wager put back by an Undo (not the last one it sent) reads as the host's", () => {
    const { game, session } = setup();
    applyScore(session, game, ['a'], 500, 'x');
    goToRound(session, game, 1);
    session.intro = null;
    finalChoose(session, game, 'b', false);
    finalChoose(session, game, 'c', false);
    // The phone sent $300, then $400 (its count 2): the host took both, then undid the second.
    finalSetWager(session, 'a', 300, 'phone');
    const view = () => {
      const st = hostState(game, session, newBuzz(), 0, { wager: wagerAsk(game, session, true, { a: 2 }, { a: 400 }) });
      return phoneView(st, 'a', null, null, { amount: 400, n: 2 }).wager;
    };
    expect(wagerAsk(game, session, true, { a: 2 }, { a: 400 })!.seats).toEqual([{ id: 'a', max: 2000, amount: 300, fromHost: true, got: 2 }]);
    expect(view()).toMatchObject({ amount: 300, host: true });
    // Redo: the one it sent last is in again.
    finalSetWager(session, 'a', 400, 'phone');
    expect(wagerAsk(game, session, true, { a: 2 }, { a: 400 })!.seats).toEqual([{ id: 'a', max: 2000, amount: 400, got: 2 }]);
    expect(view()).toMatchObject({ amount: 400, sent: true });
    expect(view()).not.toHaveProperty('host');
  });

  it("locked, a send the host never took (it came in as the question showed) reads as the host's amount", () => {
    const { game, session } = setup();
    applyScore(session, game, ['a'], 500, 'x');
    goToRound(session, game, 1);
    session.intro = null;
    finalChoose(session, game, 'b', false);
    finalChoose(session, game, 'c', false);
    // The host took the phone's $300 (its count 1); its $400 (count 2) reached the room, not the host, in time.
    finalSetWager(session, 'a', 300, 'phone');
    const view = (sent: { amount: number; n: number }, late = false) => {
      const st = hostState(game, session, newBuzz(), 0, { wager: wagerAsk(game, session, true, { a: 1 }, { a: 300 }) });
      return phoneView(st, 'a', null, null, sent, late).wager;
    };
    expect(view({ amount: 400, n: 2 })).toMatchObject({ open: true, amount: 400, sent: true });
    finalNext(session, game);
    expect(view({ amount: 400, n: 2 })).toMatchObject({ open: false, amount: 300 });
    // The one the host took is still the phone's to see (one seated after the wagers began too).
    expect(view({ amount: 300, n: 1 })).toMatchObject({ open: false, amount: 300, sent: true });
    expect(view({ amount: 300, n: 1 }, true)).toMatchObject({ open: false, amount: 300, sent: true });
    // A Daily Double the same way: the host took $700 (count 1) and showed the question; $900 (count 2) came too late.
    const dd = setup();
    applyScore(dd.session, dd.game, ['b'], 1500, 'x');
    openClue(dd.session, { round: 0, cat: 0, row: 0 }, dd.game);
    Object.assign(dd.session.dd!, { playerId: 'b', draft: 700, draftFrom: 'phone' });
    ddShowQuestion(dd.session, dd.game, 'b', 700);
    const st = hostState(dd.game, dd.session, newBuzz(), 0, { wager: wagerAsk(dd.game, dd.session, true, { b: 1 }, { b: 700 }) });
    expect(phoneView(st, 'b', null, null, { amount: 900, n: 2 }).wager).toMatchObject({ open: false, mine: true, amount: 700 });
  });

  it('a Daily Double says when its wager goes on stream (⚖ Show the Daily Double wager), for its phone only; the Final never', () => {
    const { game, session } = setup();
    applyScore(session, game, ['b'], 500, 'x');
    openClue(session, { round: 0, cat: 0, row: 0 }, game);
    session.dd!.playerId = 'b';
    expect(wagerAsk(game, session, true)).not.toHaveProperty('shows');
    const box = () => phoneView(hostState(game, session, newBuzz(), 0, { wager: wagerAsk(game, session, true) }), 'b').wager;
    expect(box()).not.toHaveProperty('shows');
    game.settings.ddShowWager = true;
    expect(wagerAsk(game, session, true)?.shows).toBe('question');
    expect(box()).toMatchObject({ kind: 'dd', mine: true, shows: 'question' });
    // (Another phone sees only who is wagering.)
    expect(phoneView(hostState(game, session, newBuzz(), 0, { wager: wagerAsk(game, session, true) }), 'a').wager).not.toHaveProperty('shows');
    const fi = game.rounds.findIndex((r) => r.mode === 'final');
    goToRound(session, game, fi);
    session.intro = null;
    expect(wagerAsk(game, session, true)).toMatchObject({ kind: 'final' });
    expect(wagerAsk(game, session, true)).not.toHaveProperty('shows');
  });

  it('none on the board or during an ordinary clue', () => {
    const { game, session } = setup();
    expect(wagerAsk(game, session, true)).toBeNull();
    openClue(session, { round: 0, cat: 1, row: 0 }, game);
    expect(wagerAsk(game, session, true)).toBeNull();
  });

  it("a Daily Double: its player, their max, the host's box; locked once the question shows", () => {
    const { game, session } = setup();
    applyScore(session, game, ['b'], 1500, 'x');
    openClue(session, { round: 0, cat: 0, row: 0 }, game);
    // Nobody picked yet: nobody is asked.
    session.dd!.playerId = undefined;
    expect(wagerAsk(game, session, true)).toBeNull();
    session.dd!.playerId = 'b';
    const ask = wagerAsk(game, session, true)!;
    const clue = (game.rounds[0] as BoardRound).categories[0].clues[0].id;
    // $1,500: up to $2,000 (their score, or $2,000 if they have less). Ignoring the limit: no `limit`.
    expect(ask).toEqual({ id: `dd:${clue}:b`, kind: 'dd', open: true, seats: [{ id: 'b', max: 2000 }] });
    // The limit on (the default): phones are held to it. The host typed 300: it's the host's.
    session.dd!.draft = 300;
    expect(wagerAsk(game, session, false)).toMatchObject({ limit: true, seats: [{ id: 'b', max: 2000, amount: 300, fromHost: true }] });
    // Below 0: still up to $2,000. Over $2,000: their whole score.
    setScore(session, 'b', -500);
    expect(wagerAsk(game, session, false)).toMatchObject({ limit: true, seats: [{ id: 'b', max: 2000 }] });
    setScore(session, 'b', 3500);
    expect(wagerAsk(game, session, false)).toMatchObject({ limit: true, seats: [{ id: 'b', max: 3500 }] });
    // A game with its own floor.
    game.settings.wagerFloor = 50;
    setScore(session, 'b', 0);
    expect(wagerAsk(game, session, false)).toMatchObject({ limit: true, seats: [{ id: 'b', max: 50 }] });
    delete game.settings.wagerFloor;
    setScore(session, 'b', 1500);
    // From the phone (taken as count 2): not the host's.
    Object.assign(session.dd!, { draft: 400, draftFrom: 'phone' });
    expect(wagerAsk(game, session, true, { b: 2 })!.seats).toEqual([{ id: 'b', max: 2000, amount: 400, got: 2 }]);
    ddShowQuestion(session, game, 'b', 400);
    expect(wagerAsk(game, session, true)).toMatchObject({ open: false, seats: [{ id: 'b', amount: 400 }] });
    // Marked: no wager to show (the phones say how it went); an Undo of the mark brings it back.
    applyScore(session, game, ['b'], 400, 'Right', clue);
    expect(wagerAsk(game, session, true)).toBeNull();
    undo(session);
    expect(wagerAsk(game, session, true)).toMatchObject({ open: false, seats: [{ id: 'b', amount: 400 }] });
    // (Another player's score on it isn't the Daily Double's mark.)
    applyScore(session, game, ['a'], 100, 'x', clue);
    expect(wagerAsk(game, session, true)).toMatchObject({ open: false });
    // Another player picked: another round of wagers.
    session.dd!.stage = 'splash';
    session.dd!.playerId = 'a';
    expect(wagerAsk(game, session, true)!.id).toBe(`dd:${clue}:a`);
  });

  it('a Final: the players in it on the wager screen; locked through the question, the answer and the reveals', () => {
    const { game, session } = setup();
    applyScore(session, game, ['a'], 3500, 'x');
    applyScore(session, game, ['b'], 200, 'x');
    goToRound(session, game, 1);
    session.intro = null;
    // Cy (0) sits out under the TV rule unless the round lets them play; tick them out to be sure.
    finalChoose(session, game, 'c', false);
    finalSetWager(session, 'a', 100, 'phone');
    finalSetWager(session, 'b', 50);
    const id = `final:${game.rounds[1].id}`;
    expect(wagerAsk(game, session, true)).toEqual({
      id,
      kind: 'final',
      open: true,
      seats: [
        { id: 'a', max: 3500, amount: 100 },
        { id: 'b', max: 2000, amount: 50, fromHost: true },
      ],
    });
    // The limits on (the default): held to them. Cy, ticked in at $0, can wager up to $2,000 too.
    finalChoose(session, game, 'c', true);
    expect(wagerAsk(game, session, false)).toMatchObject({
      limit: true,
      seats: [
        { id: 'a', max: 3500 },
        { id: 'b', max: 2000 },
        { id: 'c', max: 2000 },
      ],
    });
    finalChoose(session, game, 'c', false);
    finalNext(session, game);
    expect(wagerAsk(game, session, true)).toMatchObject({ id, open: false });
    finalNext(session, game);
    expect(wagerAsk(game, session, true)).toMatchObject({ open: false });
    finalNext(session, game);
    expect([session.finalStep, wagerAsk(game, session, true)]).toMatchObject([
      'reveal',
      {
        id,
        open: false,
        seats: [
          { id: 'a', amount: 100 },
          { id: 'b', amount: 50 },
        ],
      },
    ]);
    session.phase = 'end';
    expect(wagerAsk(game, session, true)).toBeNull();
  });

  it('goes to the room in the host state, and each phone sees only its own amount', () => {
    const { game, session } = setup();
    applyScore(session, game, ['a', 'b'], 500, 'x');
    goToRound(session, game, 1);
    session.intro = null;
    finalChoose(session, game, 'c', false);
    finalSetWager(session, 'a', 4321);
    finalSetWager(session, 'b', 1234);
    const st = hostState(game, session, newBuzz(), 0, { wager: wagerAsk(game, session, true) });
    expect(st.wager?.seats.map((x) => x.amount)).toEqual([4321, 1234]);
    // (As numbers in the JSON: a random id can contain the same digits.)
    const ann = JSON.stringify(phoneView(st, 'a'));
    expect(ann).toMatch(/:4321[,}]/);
    expect(ann).not.toMatch(/:1234[,}]/);
    expect(JSON.stringify(phoneView(st, 'c'))).not.toMatch(/:(4321|1234)[,}]/);
    expect(phoneView(st, 'c').wager).toMatchObject({ mine: false });
    expect(hostState(game, session, newBuzz(), 0).wager).toBeUndefined();
    // A phone seated after the wagers began isn't told the host's amount, only that one is in.
    const late = phoneView(st, 'a', null, null, null, true);
    expect(JSON.stringify(late)).not.toMatch(/:4321[,}]/);
    expect(late.wager).toMatchObject({ mine: true, hidden: true });
    // What it sent itself it sees (unless the host typed over it: still not shown).
    expect(phoneView(st, 'a', null, null, { amount: 77, n: 1 }, true).wager).toMatchObject({ hidden: true });
    finalSetWager(session, 'a', 77, 'phone');
    const st2 = hostState(game, session, newBuzz(), 0, { wager: wagerAsk(game, session, true) });
    expect(phoneView(st2, 'a', null, null, { amount: 77, n: 1 }, true).wager).toMatchObject({ amount: 77, sent: true });
  });

  it("the phones' line in a Final says its category (on screen from the wagers on)", () => {
    const { game, session } = setup();
    goToRound(session, game, 1);
    session.intro = null;
    const f = game.rounds[1] as FinalRound;
    f.category = '  US Presidents ';
    expect(phoneStatus(game, session)?.text).toBe('Final Jeopardy! · US Presidents');
    f.category = '';
    expect(phoneStatus(game, session)?.text).toBe('Final Jeopardy!');
  });
});

describe('a ✍ question pop-up on the phones (askedAnswerAsk)', () => {
  const setup = () => {
    const game = jeopardyGame();
    game.players = [
      { id: 'a', name: 'Ann', color: '#ff0000' },
      { id: 'b', name: 'Bo', color: '#00ff00' },
    ];
    const session = newSession(game);
    session.answerKey = 'k1234567';
    session.intro = null;
    session.phase = 'rpg';
    session.asked = {
      id: 'q1',
      at: 0,
      round: session.currentRound,
      from: 'Space 5',
      quiet: '? (secret)',
      value: 100,
      q: {
        questionSlide: textSlide('What has keys?'),
        answerSlide: textSlide('A piano'),
        everyone: true,
        choices: [
          { id: 'c1', text: 'A piano', right: true },
          { id: 'c2', text: 'A map' },
        ],
      },
    };
    return { game, session, a: session.asked };
  };

  it('its own round per firing, every player or Who answers’, open until its answer is up; choices’ words only', () => {
    const { game, session, a } = setup();
    expect(askedAnswerAsk(game, session)).toEqual({ id: 'ask:q1@k1234567', open: true, seats: [{ id: 'a' }, { id: 'b' }], autoSend: true });
    a.who = ['b'];
    expect(askedAnswerAsk(game, session, { choices: true })).toEqual({
      id: 'ask:q1@k1234567',
      open: true,
      seats: [{ id: 'b' }],
      choices: [
        { id: 'c1', text: 'A piano' },
        { id: 'c2', text: 'A map' },
      ],
      autoSend: true,
    });
    session.remote = { code: 'ABCD', hostToken: 't', base: 'https://x', answers: { id: 'ask:q1@k1234567', seats: { b: { text: 'Piano', n: 2 } } } };
    expect(askedAnswerAsk(game, session)?.seats).toEqual([{ id: 'b', got: 2 }]);
    // Judged: closed, with its verdict.
    applyScore(session, game, ['b'], 100, 'Space 5 · question', 'ask:q1');
    expect(askedAnswerAsk(game, session)?.seats).toEqual([{ id: 'b', got: 2, closed: true, verdict: { right: true, delta: 100 } }]);
    a.revealed = true;
    expect(askedAnswerAsk(game, session)?.open).toBe(false);
    // Locked (its answer was shown, then 🙈 hidden again): still closed.
    a.revealed = false;
    session.remote.answers = { ...session.remote.answers!, locked: true };
    expect(askedAnswerAsk(game, session)?.open).toBe(false);
    // A second firing (a new id) starts empty.
    session.asked = { ...a, id: 'q2', revealed: false };
    expect(askedAnswerAsk(game, session)?.seats).toEqual([{ id: 'b' }]);
  });

  it('out loud over an open clue, the Final or the tiebreaker, and when not ✍', () => {
    const { game, session, a } = setup();
    for (const phase of ['clue', 'final', 'tiebreaker'] as const) {
      session.phase = phase;
      expect(askedTyped(session), phase).toBeNull();
    }
    session.phase = 'boardgame';
    expect(askedTyped(session)).toBe(a);
    delete a.q.everyone;
    expect(askedAnswerAsk(game, session)).toBeNull();
  });

  it('each player judged on it has a result of its own kind, out loud or typed, until it’s put away', () => {
    const { game, session, a } = setup();
    expect(seatResults(game, session)).toBeNull();
    applyScore(session, game, ['b'], 100, 'Space 5 · question', 'ask:q1');
    expect(seatResults(game, session)).toEqual({ b: { kind: 'question', right: true, delta: 100, key: expect.any(String) } });
    delete a.q.everyone;
    expect(seatResults(game, session)?.b).toMatchObject({ kind: 'question', right: true });
    // (Another firing's marks aren't this one's; once it's put away, none.)
    session.asked = { ...a, id: 'q2' };
    expect(seatResults(game, session)).toBeNull();
    session.asked = null;
    expect(seatResults(game, session)).toBeNull();
  });

  it('the phones get its question’s words and what asked it, quietly (a secret space), with its worth; its answer once up', () => {
    const { game, session, a } = setup();
    const answers = askedAnswerAsk(game, session);
    const st = hostState(game, session, newBuzz(), 0, { answers });
    expect(st.clue).toEqual({ text: 'What has keys?', caption: '? (secret) · $100' });
    expect(JSON.stringify(st)).not.toContain('Space 5');
    expect(JSON.stringify(st)).not.toContain('A piano');
    a.revealed = true;
    expect(JSON.stringify(hostState(game, session, newBuzz(), 0, { answers: askedAnswerAsk(game, session) }))).toContain('A piano');
    // (No answers asked: no question.)
    expect(hostState(game, session, newBuzz(), 0).clue).toBeNull();
  });
});

describe('each game’s answer rounds are its own (answerRoundId, everyoneAnswerAsk)', () => {
  it('a round is its base id with the session’s key; without a key (a session saved before), or too long for the room, the base', () => {
    expect(answerRoundId({ answerKey: 'k1234567' }, 'c1')).toBe('c1@k1234567');
    expect(answerRoundId({}, 'c1')).toBe('c1');
    expect(answerRoundId({ answerKey: 'k1234567' }, 'x'.repeat(91))).toBe(`${'x'.repeat(91)}@k1234567`);
    expect(answerRoundId({ answerKey: 'k1234567' }, 'x'.repeat(92))).toBe('x'.repeat(92));
  });

  it('every new session (a 🔁 Rematch too) gets its own key', () => {
    const game = jeopardyGame();
    const a = newSession(game).answerKey;
    const b = newSession(game).answerKey;
    expect(a).toMatch(/^\S{8}$/);
    expect(b).toMatch(/^\S{8}$/);
    expect(a).not.toBe(b);
  });

  it('a ✍ clue asks every player under its keyed id, open until the answer shows, with the answers taken', () => {
    const game = jeopardyGame();
    game.players = [
      { id: 'a', name: 'Ann', color: '#ff0000' },
      { id: 'b', name: 'Bo', color: '#00ff00' },
    ];
    const clue = (game.rounds[0] as BoardRound).categories[0].clues[0];
    const session = newSession(game);
    session.answerKey = 'k1234567';
    openClue(session, { round: 0, cat: 0, row: 0 }, game);
    // Not a ✍ clue: no ask.
    expect(everyoneAnswerAsk(game, session)).toBeNull();
    clue.everyone = true;
    const id = `${clue.id}@k1234567`;
    expect(everyoneAnswerAsk(game, session)).toEqual({ id, open: true, seats: [{ id: 'a' }, { id: 'b' }], autoSend: true });
    // The last game's answers to the same clue (a rematch in the same room) don't count as taken.
    session.remote = { code: 'ABCD', hostToken: 't', base: 'https://x', answers: { id: clue.id, seats: { a: { text: 'Doge', n: 3 } } } };
    expect(everyoneAnswerAsk(game, session)?.seats).toEqual([{ id: 'a' }, { id: 'b' }]);
    session.remote.answers = { id, seats: { b: { text: 'Shiba', n: 2 } } };
    expect(everyoneAnswerAsk(game, session)).toEqual({ id, open: true, seats: [{ id: 'a' }, { id: 'b', got: 2 }], autoSend: true });
    session.remote.answers.locked = true;
    expect(everyoneAnswerAsk(game, session)?.open).toBe(false);
    delete session.remote.answers.locked;
    session.revealed = true;
    expect(everyoneAnswerAsk(game, session)?.open).toBe(false);
    // Never the words.
    expect(JSON.stringify(everyoneAnswerAsk(game, session))).not.toContain('Shiba');
  });

  it('a player judged on the ✍ clue (✔ / ✘, or an award) is closed while the others can still change theirs; undone, open again', () => {
    const game = jeopardyGame();
    game.players = [
      { id: 'a', name: 'Ann', color: '#ff0000' },
      { id: 'b', name: 'Bo', color: '#00ff00' },
    ];
    const clue = (game.rounds[0] as BoardRound).categories[0].clues[0];
    clue.everyone = true;
    const session = newSession(game);
    openClue(session, { round: 0, cat: 0, row: 0 }, game);
    // (Another clue's judgment doesn't count.)
    session.scoreLog.push({ id: 'e0', ts: 0, playerId: 'b', delta: 100, reason: 'x', clueId: 'other' });
    session.scoreLog.push({ id: 'e1', ts: 1, playerId: 'a', delta: 200, reason: 'x', clueId: clue.id, right: true });
    expect(everyoneAnswerAsk(game, session)).toMatchObject({ open: true, seats: [{ id: 'a', closed: true }, { id: 'b' }] });
    expect(everyoneAnswerAsk(game, session)?.seats[1]).not.toHaveProperty('closed');
    // Its phone says how it went from then (✔ Right! +$200); the others nothing yet.
    expect(everyoneAnswerAsk(game, session)?.seats[0].verdict).toEqual({ right: true, delta: 200 });
    expect(everyoneAnswerAsk(game, session)?.seats[1]).not.toHaveProperty('verdict');
    session.scoreLog.push({ id: 'e2', ts: 2, playerId: 'b', delta: -200, reason: 'x', clueId: clue.id, right: false });
    expect(everyoneAnswerAsk(game, session)?.seats[1].verdict).toEqual({ right: false, delta: -200 });
    session.scoreLog[1].undone = true;
    expect(everyoneAnswerAsk(game, session)?.seats[0]).not.toHaveProperty('closed');
    expect(everyoneAnswerAsk(game, session)?.seats[0]).not.toHaveProperty('verdict');
  });
});

describe('how each player was judged on a buzz-in clue (buzzVerdicts, phoneView)', () => {
  function setup() {
    const game = jeopardyGame();
    game.players = [
      { id: 'a', name: 'Ann', color: '#ff0000' },
      { id: 'b', name: 'Bo', color: '#00ff00' },
    ];
    const clue = (game.rounds[0] as BoardRound).categories[0].clues[0];
    const session = newSession(game);
    openClue(session, { round: 0, cat: 0, row: 0 }, game);
    return { game, clue, session };
  }

  it('none before a mark; each player’s own from the moment it’s judged, gone with an Undo', () => {
    const { game, clue, session } = setup();
    expect(buzzVerdicts(game, session)).toBeNull();
    session.scoreLog.push({ id: 'e1', ts: 10, playerId: 'b', delta: -200, reason: 'x', clueId: clue.id, right: false });
    expect(buzzVerdicts(game, session)).toEqual({ b: { right: false, delta: -200 } });
    session.scoreLog.push({ id: 'e2', ts: 11, playerId: 'a', delta: 200, reason: 'x', clueId: clue.id, right: true });
    const v = buzzVerdicts(game, session)!;
    expect(v).toEqual({ b: { right: false, delta: -200 }, a: { right: true, delta: 200 } });
    // The phones: each its own seat's, never another's.
    const st = hostState(game, session, buzzArm(newBuzz(), ['a', 'b']), 0, { verdicts: v });
    expect(phoneView(st, 'a').verdict).toEqual({ right: true, delta: 200 });
    expect(phoneView(st, 'b').verdict).toEqual({ right: false, delta: -200 });
    expect(phoneView(st, null).verdict).toBeUndefined();
    session.scoreLog[1].undone = true;
    expect(buzzVerdicts(game, session)).toEqual({ b: { right: false, delta: -200 } });
    // Wrong, then right after ↺ Reset buzzers: the last mark's points, not the two summed.
    session.scoreLog.push({ id: 'e3', ts: 12, playerId: 'b', delta: 200, reason: 'x', clueId: clue.id, right: true });
    expect(buzzVerdicts(game, session)?.b).toEqual({ right: true, delta: 200 });
    // Marks from before the clue opened (a tile played before, put back) don't count.
    expect(buzzVerdicts(game, session, 13)).toBeNull();
  });

  it('none on a ✍ clue (its answers say it), a Daily Double or the board', () => {
    const { game, clue, session } = setup();
    session.scoreLog.push({ id: 'e1', ts: 10, playerId: 'b', delta: -200, reason: 'x', clueId: clue.id, right: false });
    clue.everyone = true;
    expect(buzzVerdicts(game, session)).toBeNull();
    clue.everyone = false;
    session.dd = { stage: 'question', playerId: 'b' } as never;
    expect(buzzVerdicts(game, session)).toBeNull();
    delete session.dd;
    session.phase = 'board';
    expect(buzzVerdicts(game, session)).toBeNull();
  });
});

describe('the old verdict field, for phone pages and rooms from before: judged, or 🏅 placed (legacyVerdicts)', () => {
  function setup() {
    const game = jeopardyGame();
    game.players = [
      { id: 'a', name: 'Ann', color: '#ff0000' },
      { id: 'b', name: 'Bo', color: '#00ff00' },
      { id: 'c', name: 'Cy', color: '#0000ff' },
    ];
    const clue = (game.rounds[0] as BoardRound).categories[0].clues[0];
    const session = newSession(game);
    return { game, clue, session };
  }
  const ranked = (playerId: string, place: number, delta: number, ts: number, key = 'k1') =>
    ({ id: `r${playerId}${ts}`, ts, playerId, delta, reason: '🏅 Debate', round: 0, rank: { key, place } }) as const;

  it('a ranking off a clue reaches each phone (its own place only), until another tile opens', () => {
    const { game, session } = setup();
    expect(legacyVerdicts(game, session)).toBeNull();
    session.scoreLog.push(ranked('c', 1, 3, 100), ranked('a', 2, 2, 100));
    const r = legacyVerdicts(game, session)!;
    expect(r).toEqual({ c: { delta: 3, place: 1, key: '100' }, a: { delta: 2, place: 2, key: '100' } });
    // On the board, no clue up: the phones get it all the same, each its own.
    const st = hostState(game, session, newBuzz(), 0, { verdicts: r });
    expect(phoneView(st, 'a').verdict).toEqual({ delta: 2, place: 2, key: '100' });
    expect(phoneView(st, 'b').verdict).toBeUndefined();
    // A buzz-in verdict with no place stays off the board, as before.
    expect(hostState(game, session, newBuzz(), 0, { verdicts: { b: { right: true, delta: 200 } } }).verdicts).toBeUndefined();
    // Ranked again: the new ranking (the old one undone) is what they see.
    for (const e of session.scoreLog) e.undone = true;
    session.scoreLog.push(ranked('a', 1, 3, 200, 'k1'));
    // (Its own key: a ranking that places her the same as before is still news to her phone.)
    expect(legacyVerdicts(game, session)).toEqual({ a: { delta: 3, place: 1, key: '200' } });
    // Another tile opened since: it's over.
    openClue(session, { round: 0, cat: 0, row: 0 }, game);
    expect(legacyVerdicts(game, session, session.clueAt)).toBeNull();
  });

  it('a buzz-in verdict after a ranking is the newer; what changed on the plate in the same step goes with it', () => {
    const { game, clue, session } = setup();
    openClue(session, { round: 0, cat: 0, row: 0 }, game);
    const at = session.clueAt!;
    session.scoreLog.push(ranked('a', 1, 3, at + 1), ranked('b', 2, 2, at + 1));
    session.scoreLog.push({ id: 'e1', ts: at + 5, playerId: 'b', delta: 200, reason: 'x', clueId: clue.id, right: true });
    const extra = (id: string, when: number) => (id === 'b' && when === at + 5 ? ['🎟 +1'] : []);
    expect(legacyVerdicts(game, session, at, extra)).toEqual({
      a: { delta: 3, place: 1, key: String(at + 1) },
      b: { right: true, delta: 200, extra: ['🎟 +1'] },
    });
  });

  it('a ✍ verdict newer than a place: the place stays (✍ verdicts go with their answers, as before)', () => {
    const { game, clue, session } = setup();
    clue.everyone = true;
    session.scoreLog.push(ranked('a', 1, 3, 100));
    openClue(session, { round: 0, cat: 0, row: 0 }, game);
    // (The ranking given since this tile opened, then her ✍ verdict.)
    const at = session.clueAt!;
    session.scoreLog.push(ranked('a', 2, 2, at + 1, 'k2'));
    session.scoreLog.push({ id: 'e1', ts: at + 5, playerId: 'a', delta: 200, reason: 'x', clueId: clue.id, right: true });
    expect(legacyVerdicts(game, session, at)).toEqual({ a: { delta: 2, place: 2, key: String(at + 1) } });
  });
});

describe('the old verdict fields stop going to a room that takes results, once older pages are gone (E12, sendsOldVerdicts)', () => {
  it('a room from before always gets them; one that takes results only while older pages may still be open on it', () => {
    // (Kept for now: CONSOLIDATION-SPEC Part 4.4 waits a week after a release with the rooms' page-2 trim.)
    expect(OLD_VERDICTS_TO_RESULTS_ROOMS).toBe(true);
    expect(sendsOldVerdicts(false)).toBe(true);
    expect(sendsOldVerdicts(true)).toBe(true);
    // Once that's flipped: a room that takes results gets none, one from before still does.
    expect(sendsOldVerdicts(true, false)).toBe(false);
    expect(sendsOldVerdicts(false, false)).toBe(true);
  });

  it('without them: no verdicts and no answer seat’s verdict (still closed), while the results go as they are', () => {
    const game = jeopardyGame();
    game.players = [
      { id: 'a', name: 'Ann', color: '#ff0000' },
      { id: 'b', name: 'Bo', color: '#00ff00' },
    ];
    const session = newSession(game);
    openClue(session, { round: 0, cat: 0, row: 0 }, game);
    const verdicts = { a: { right: true, delta: 200 } };
    const answers = { id: 'q1', open: false, seats: [{ id: 'a', closed: true as const, verdict: { right: true, delta: 200 } }, { id: 'b' }] };
    const results = { a: { kind: 'typed' as const, key: 'q1', right: true, delta: 200 } };
    const b = { ...newBuzz(), phase: 'closed' as const };
    const kept = hostState(game, session, b, 0, { verdicts, answers, results });
    expect(kept.verdicts).toEqual(verdicts);
    expect(kept.answers?.seats[0].verdict).toEqual({ right: true, delta: 200 });
    const st = hostState(game, session, b, 0, { verdicts, answers, results, oldVerdicts: false });
    expect(st.verdicts).toBeUndefined();
    expect(st.answers?.seats).toEqual([{ id: 'a', closed: true }, { id: 'b' }]);
    expect(st.results).toEqual(results);
    // (The host's own ask is left as it was.)
    expect(answers.seats[0].verdict).toEqual({ right: true, delta: 200 });
    // A phone, any page, still reads its result; an older page on that room would get no verdict.
    expect(phoneView(st, 'a', null, null, null, false, null, false, null, null, 2).result).toEqual(results.a);
    expect(phoneView(st, 'a').verdict).toBeUndefined();
    expect(phoneView(st, 'a').answer).toMatchObject({ closed: true });
    expect(phoneView(st, 'a').answer?.verdict).toBeUndefined();
  });

  it('a judged Daily Double’s player gets no line of their own (“You got it!”); “you’re up!” stays', () => {
    const game = jeopardyGame();
    game.players = [
      { id: 'a', name: 'Ann', color: '#ff0000' },
      { id: 'b', name: 'Bo', color: '#00ff00' },
    ];
    const session = newSession(game);
    const board = game.rounds[0] as BoardRound;
    session.phase = 'clue';
    session.dd = { stage: 'splash', playerId: 'b' };
    const room = { cards: true, oldVerdicts: false };
    expect(phoneStatus(game, session, false, room)).toEqual({ text: 'Daily Double: Bo', seats: ['b'], seatsText: 'Daily Double — you’re up!' });
    openClue(session, { round: 0, cat: 0, row: 0 }, game);
    session.dd = { stage: 'question', playerId: 'b', wager: 300 };
    applyScore(session, game, ['b'], 300, 'Right', board.categories[0].clues[0].id);
    expect(phoneStatus(game, session, false, room)).toEqual({ text: 'Bo got the Daily Double' });
    expect(phoneStatus(game, session, false, { cards: true })).toEqual({ text: 'Bo got the Daily Double', seats: ['b'], seatsText: 'You got it!' });
  });
});

describe('each seat’s latest result, every kind of ruling (seatResults)', () => {
  function setup() {
    const game = jeopardyGame();
    game.players = [
      { id: 'a', name: 'Ann', color: '#ff0000' },
      { id: 'b', name: 'Bo', color: '#00ff00' },
      { id: 'c', name: 'Cy', color: '#0000ff' },
    ];
    const clue = (game.rounds[0] as BoardRound).categories[0].clues[0];
    const session = newSession(game);
    openClue(session, { round: 0, cat: 0, row: 0 }, game);
    return { game, clue, session, at: session.clueAt! };
  }
  const ranked = (playerId: string, place: number, delta: number, ts: number, key = 'k1') =>
    ({ id: `r${playerId}${ts}`, ts, playerId, delta, reason: '🏅 Debate', round: 0, rank: { key, place } }) as const;
  /** A result without its kind and key: as the old field has it. */
  const bare = (r: Record<string, { kind: string; key: string }> | null) =>
    r && Object.fromEntries(Object.entries(r).map(([id, { kind: _k, key: _y, ...v }]) => [id, v]));

  it('buzz-in and 🏅: the same results as the old field, with their kind and the ruling’s key', () => {
    const { game, clue, session, at } = setup();
    session.scoreLog.push(ranked('a', 1, 3, at + 1), ranked('b', 2, 2, at + 1));
    applyScore(session, game, ['b'], 200, 'x', clue.id);
    applyScore(session, game, ['c'], -200, 'x', clue.id);
    // (Judged after the ranking: Bo's verdict is his latest.)
    for (const e of session.scoreLog.slice(-2)) e.ts = at + 5;
    const extra = (id: string) => (id === 'b' ? ['🎟 +1'] : []);
    const r = seatResults(game, session, at, extra)!;
    expect(r.a).toMatchObject({ kind: 'place', place: 1, key: String(at + 1) });
    expect(r.b).toMatchObject({ kind: 'buzz', right: true, delta: 200, extra: ['🎟 +1'] });
    expect(r.c).toMatchObject({ kind: 'buzz', right: false, delta: -200 });
    // (Without the key the old field never had for a buzz-in verdict, the very same.)
    const legacy = legacyVerdicts(game, session, at, extra)!;
    expect(bare(r)).toEqual({ ...legacy, a: { delta: 3, place: 1 } });
    expect(legacy.a.key).toBe(String(at + 1));
  });

  it('the last mark, not a sum; an Undo takes it away and Redo brings it back with the same key', () => {
    const { game, clue, session, at } = setup();
    applyScore(session, game, ['a'], -200, 'x', clue.id);
    const wrong = seatResults(game, session, at)!.a;
    expect(wrong).toMatchObject({ kind: 'buzz', right: false, delta: -200 });
    // ↺ Reset buzzers, then right: "✔ Right! +$200".
    applyScore(session, game, ['a'], 200, 'x', clue.id);
    const right = seatResults(game, session, at)!.a;
    expect(right).toMatchObject({ kind: 'buzz', right: true, delta: 200 });
    expect(right.key).not.toBe(wrong.key);
    undo(session);
    expect(seatResults(game, session, at)!.a).toEqual(wrong);
    redo(session);
    expect(seatResults(game, session, at)!.a).toEqual(right);
  });

  it('a ✍ clue: each seat as it’s judged, with what changed on the plate; the latest of it and a 🏅 place wins', () => {
    const { game, clue, session, at } = setup();
    clue.everyone = true;
    applyScore(session, game, ['a'], 200, 'x', clue.id);
    const r = seatResults(game, session, at, (id) => (id === 'a' ? ['🎟 +1'] : []))!;
    expect(r).toEqual({ a: { kind: 'typed', right: true, delta: 200, extra: ['🎟 +1'], key: expect.any(String) } });
    // A ranking after it: the place is her latest (and the old field keeps the place too).
    const t = Math.max(...session.scoreLog.map((e) => e.ts)) + 5;
    session.scoreLog.push(ranked('a', 2, 3, t));
    expect(seatResults(game, session, at)!.a).toMatchObject({ kind: 'place', place: 2 });
    // Judged again after it: the ✍ verdict is.
    applyScore(session, game, ['a'], -200, 'x', clue.id);
    session.scoreLog.at(-1)!.ts = t + 5;
    expect(seatResults(game, session, at)!.a).toMatchObject({ kind: 'typed', right: false });
    expect(legacyVerdicts(game, session, at)!.a).toMatchObject({ place: 2 });
  });

  it('a Daily Double: its player once judged, right or wrong with the points; none before, none for anyone else', () => {
    const { game, clue, session, at } = setup();
    session.dd = { stage: 'question', playerId: 'b', wager: 300 };
    expect(seatResults(game, session, at)).toBeNull();
    applyScore(session, game, ['b'], 300, 'Right', clue.id);
    expect(seatResults(game, session, at)).toEqual({ b: { kind: 'dd', right: true, delta: 300, key: expect.any(String) } });
    undo(session);
    expect(seatResults(game, session, at)).toBeNull();
    applyScore(session, game, ['b'], -300, 'Wrong', clue.id);
    expect(seatResults(game, session, at, () => ['🎟 −1'])).toEqual({ b: { kind: 'dd', right: false, delta: -300, extra: ['🎟 −1'], key: expect.any(String) } });
    // (Not in the old field: a phone page from before has the status line's "Not this time".)
    expect(legacyVerdicts(game, session, at)).toBeNull();
  });

  it('the Final: each player only as the reveals show them; one sitting it out has none', () => {
    const game = jeopardyGame();
    game.players = [
      { id: 'a', name: 'Ann', color: '#ff0000' },
      { id: 'b', name: 'Bo', color: '#00ff00' },
      { id: 'c', name: 'Cy', color: '#0000ff' },
    ];
    const fi = game.rounds.findIndex((r) => r.mode === 'final');
    const session = newSession(game);
    applyScore(session, game, ['a', 'b', 'c'], 500, 'x');
    goToRound(session, game, fi);
    session.intro = null;
    finalChoose(session, game, 'c', false);
    finalSetWager(session, 'a', 100);
    finalSetWager(session, 'b', 50);
    finalNext(session, game);
    finalNext(session, game);
    // (Judged before the reveals: nothing yet.)
    expect(session.finalStep).toBe('answer');
    finalNext(session, game);
    expect(session.finalStep).toBe('reveal');
    expect(seatResults(game, session)).toBeNull();
    finalJudge(session, game, 'a', true);
    const tag = `final:${game.rounds[fi].id}`;
    expect(seatResults(game, session)).toEqual({ a: { kind: 'final', right: true, delta: 100, key: expect.stringMatching(new RegExp(`^${tag}:\\d+$`)) } });
    finalJudge(session, game, 'b', false);
    expect(seatResults(game, session)?.b).toMatchObject({ kind: 'final', right: false, delta: -50 });
    expect(seatResults(game, session)?.c).toBeUndefined();
    // Back to the answer (an Undo of the reveals): none again.
    session.finalStep = 'answer';
    expect(seatResults(game, session)).toBeNull();
  });

  it('hostState passes the results as they are, the game’s seats only (an empty one too)', () => {
    const { game, session } = setup();
    const results = { a: { kind: 'typed' as const, key: 'k', right: true, delta: 200 }, zz: { kind: 'buzz' as const, key: 'k', right: true, delta: 1 } };
    // (On the board, no clue up: no filter as the old field has, its release is seatResults' own.)
    session.phase = 'board';
    expect(hostState(game, session, newBuzz(), 0, { results }).results).toEqual({ a: results.a });
    expect(hostState(game, session, newBuzz(), 0, { results: {} }).results).toEqual({});
    expect('results' in hostState(game, session, newBuzz(), 0, { results: null })).toBe(false);
  });
});

describe('a seat’s result as its phone gets it (phoneView `result`, `closed`, `final.of`)', () => {
  const base = (over: Partial<HostState> = {}): HostState => ({
    title: 'T',
    seats: [
      { id: 'a', name: 'Ann', color: '#ff0000' },
      { id: 'b', name: 'Bo', color: '#00ff00' },
    ],
    allowNew: false,
    phase: 'lobby',
    armId: 1,
    clue: null,
    answering: null,
    lockedOut: [],
    earlyLockMs: 0,
    scores: { a: 300, b: 100 },
    ...over,
  });

  it('its own seat’s result only, the host’s as it is', () => {
    const s = base({ results: { a: { kind: 'dd', key: 'b1', right: true, delta: 1000 } } });
    expect(phoneView(s, 'a').result).toEqual({ kind: 'dd', key: 'b1', right: true, delta: 1000 });
    expect(phoneView(s, 'b').result).toBeUndefined();
    expect(phoneView(s, null).result).toBeUndefined();
  });

  it('from a host from before (no results): its verdicts, then its answer seat’s verdict, with the old nudge keys', () => {
    const clue = { text: 'Q?', caption: 'Cats · $200' };
    expect(phoneView(base({ phase: 'closed', clue, verdicts: { a: { right: true, delta: 200 } } }), 'a').result).toEqual({
      kind: 'buzz',
      key: 'Cats · $200 Q?',
      right: true,
      delta: 200,
    });
    expect(phoneView(base({ verdicts: { a: { delta: 3, place: 2, key: 'r1' } } }), 'a').result).toEqual({ kind: 'place', key: 'r1', delta: 3, place: 2 });
    const answers = { id: 'q1', open: false, seats: [{ id: 'a', closed: true as const, verdict: { right: false, delta: -200 } }] };
    expect(phoneView(base({ answers }), 'a').result).toEqual({ kind: 'typed', key: 'q1', right: false, delta: -200 });
    // (A host that sends results: none of its own for this seat is none, whatever the old fields say.)
    expect(phoneView(base({ answers, results: {} }), 'a').result).toBeUndefined();
  });

  it('a page from 2 on gets the result without the old verdict fields; a page from before gets both', () => {
    const answers = { id: 'q1', open: false, seats: [{ id: 'a', closed: true as const, verdict: { right: true, delta: 200 } }] };
    const s = base({ answers, verdicts: { a: { right: true, delta: 200 } }, results: { a: { kind: 'typed', key: 'q1', right: true, delta: 200 } } });
    const view = (page?: number) => phoneView(s, 'a', null, null, null, false, null, false, null, null, page);
    for (const v of [view(), view(1)]) {
      expect(v.verdict).toEqual({ right: true, delta: 200 });
      expect(v.answer?.verdict).toEqual({ right: true, delta: 200 });
    }
    for (const v of [view(2), view(3)]) {
      expect(v.result).toEqual({ kind: 'typed', key: 'q1', right: true, delta: 200 });
      expect(v.verdict).toBeUndefined();
      expect(v.answer).toMatchObject({ id: 'q1', closed: true });
      expect(v.answer?.verdict).toBeUndefined();
    }
  });

  it('an answer seat judged is closed on its phone; the game’s end says among how many', () => {
    const answers = { id: 'q1', open: true, seats: [{ id: 'a', closed: true as const }, { id: 'b' }] };
    expect(phoneView(base({ answers }), 'a').answer).toMatchObject({ open: false, closed: true });
    expect(phoneView(base({ answers }), 'b').answer).toMatchObject({ open: true });
    expect(phoneView(base({ answers }), 'b').answer?.closed).toBeUndefined();
    expect(phoneView(base({ over: true }), 'b').final).toEqual({ place: 2, of: 2 });
    // (One seat alone: where it came, not among how many: never "You came 1st of 1".)
    const solo = base({ over: true, seats: [{ id: 'a', name: 'Ann', color: '#ff0000' }] });
    expect(phoneView(solo, 'a').final).toEqual({ place: 1 });
    expect(phoneView({ ...solo, winner: 'a' }, 'a').final).toEqual({ place: 1 });
  });
});

describe('a ✍ clue’s multiple choices (everyoneAnswerAsk, phoneView)', () => {
  function setup() {
    const game = jeopardyGame();
    game.players = [
      { id: 'a', name: 'Ann', color: '#ff0000' },
      { id: 'b', name: 'Bo', color: '#00ff00' },
    ];
    const clue = (game.rounds[0] as BoardRound).categories[0].clues[0];
    clue.everyone = true;
    clue.choices = [
      { id: 'c1', text: 'Paris' },
      { id: 'c2', text: '' },
      { id: 'c3', text: 'Stockholm', right: true },
      { id: 'c4', text: ' Oslo ' },
    ];
    const session = newSession(game);
    openClue(session, { round: 0, cat: 0, row: 0 }, game);
    return { game, clue, session };
  }

  it('go along only with a room that shows them, only those with words, and never which one is right', () => {
    const { game, clue, session } = setup();
    expect(everyoneAnswerAsk(game, session)?.choices).toBeUndefined();
    const ask = everyoneAnswerAsk(game, session, { choices: true })!;
    expect(ask.choices).toEqual([
      { id: 'c1', text: 'Paris' },
      { id: 'c3', text: 'Stockholm' },
      { id: 'c4', text: 'Oslo' },
    ]);
    expect(JSON.stringify(ask)).not.toContain('right');
    // Fewer than two with words: the phones type.
    clue.choices = [
      { id: 'c1', text: 'Paris', right: true },
      { id: 'c2', text: ' ' },
    ];
    expect(everyoneAnswerAsk(game, session, { choices: true })?.choices).toBeUndefined();
    // Kept on a clue without ✍: not asked at all.
    delete clue.everyone;
    expect(everyoneAnswerAsk(game, session, { choices: true })).toBeNull();
  });

  it('a phone gets them only for a seat in the ask', () => {
    const { game, session } = setup();
    const st = hostState(game, session, newBuzz(), 0, { answers: everyoneAnswerAsk(game, session, { choices: true }) });
    expect(phoneView(st, 'a').answer?.choices?.map((c) => c.text)).toEqual(['Paris', 'Stockholm', 'Oslo']);
    st.answers!.seats = st.answers!.seats.filter((x) => x.id !== 'b');
    expect(phoneView(st, 'b').answer).toEqual({ id: st.answers!.id, open: true, mine: false });
    // Its own pick, with its words.
    expect(phoneView(st, 'a', null, null, null, false, { text: 'Oslo', n: 1, pick: 'c4' }).answer).toMatchObject({ text: 'Oslo', pick: 'c4' });
  });
});

describe('the Final’s typed answers (finalAnswerAsk, and its question in hostState)', () => {
  /** Ann and Bo in the Final (Cy sits it out), wagers in; its question has a line viewers only see later. */
  function setup() {
    const game = jeopardyGame();
    game.players = [
      { id: 'a', name: 'Ann', color: '#ff0000' },
      { id: 'b', name: 'Bo', color: '#00ff00' },
      { id: 'c', name: 'Cy', color: '#0000ff' },
    ];
    const fi = game.rounds.findIndex((r) => r.mode === 'final');
    const round = game.rounds[fi] as FinalRound;
    round.category = '  US Presidents ';
    round.questionSlide = textSlide('He was the first');
    const later = newTextEl('LATER HINT');
    later.entrance = { type: 'fade', delay: 5, duration: 1 };
    round.questionSlide.elements.push(later);
    round.answerSlide = textSlide('Who is Washington?');
    const session = newSession(game);
    session.answerKey = 'k1234567';
    applyScore(session, game, ['a', 'b'], 500, 'x');
    goToRound(session, game, fi);
    session.intro = null;
    finalChoose(session, game, 'c', false);
    finalSetWager(session, 'a', 100);
    finalSetWager(session, 'b', 50);
    return { game, session, round, id: `final:${round.id}@k1234567` };
  }

  it('none on the wager screen, nor with typing switched off; open on the question, its players with what was taken', () => {
    const { game, session, round, id } = setup();
    expect(finalAnswerAsk(game, session)).toBeNull();
    finalNext(session, game);
    expect(finalAnswerAsk(game, session)).toEqual({ id, open: true, seats: [{ id: 'a' }, { id: 'b' }], autoSend: true });
    session.final!.answers = { b: { text: 'Washington', n: 2 } };
    expect(finalAnswerAsk(game, session)).toEqual({ id, open: true, seats: [{ id: 'a' }, { id: 'b', got: 2 }], autoSend: true });
    expect(JSON.stringify(finalAnswerAsk(game, session))).not.toContain('Washington');
    round.phoneAnswersOff = true;
    expect(finalAnswerAsk(game, session)).toBeNull();
  });

  it('its multiple choices go along with a room that shows them: those with words, never which is right, closed too', () => {
    const { game, session, round } = setup();
    round.choices = [
      { id: 'c1', text: 'Adams' },
      { id: 'c2', text: ' ' },
      { id: 'c3', text: 'Washington', right: true },
    ];
    finalNext(session, game);
    expect(finalAnswerAsk(game, session)?.choices).toBeUndefined();
    const ask = finalAnswerAsk(game, session, { choices: true })!;
    expect(ask.choices).toEqual([
      { id: 'c1', text: 'Adams' },
      { id: 'c3', text: 'Washington' },
    ]);
    expect(JSON.stringify(ask)).not.toContain('right');
    expect(phoneView(hostState(game, session, newBuzz(), 0, { answers: ask }), 'a').answer?.choices).toEqual(ask.choices);
    // (Each phone keeps its pick in sight once they lock.)
    session.final!.answers = {};
    finalNext(session, game);
    expect(finalAnswerAsk(game, session, { choices: true })).toMatchObject({ open: false, choices: ask.choices });
    // Fewer than two with words: the phones type.
    round.choices = [{ id: 'c1', text: 'Adams' }];
    expect(finalAnswerAsk(game, session, { choices: true })?.choices).toBeUndefined();
  });

  it('closed through the answer and the reveals; none there if the answers never began', () => {
    const { game, session, id } = setup();
    finalNext(session, game);
    finalNext(session, game);
    expect(finalAnswerAsk(game, session)).toBeNull();
    finalNext(session, game);
    expect(finalAnswerAsk(game, session)).toBeNull();
    session.final!.answers = { a: { text: 'Adams', n: 1 } };
    expect(finalAnswerAsk(game, session)).toEqual({ id, open: false, seats: [{ id: 'a', got: 1 }, { id: 'b' }], autoSend: true });
    session.finalStep = 'answer';
    expect(finalAnswerAsk(game, session)?.open).toBe(false);
    // Locked once the answer was up, even back on the question (an Undo).
    session.finalStep = 'question';
    session.final!.answersLocked = true;
    expect(finalAnswerAsk(game, session)?.open).toBe(false);
  });

  it('in the reveals, each player judged gets their verdict and the points it counted, only on their own phone', () => {
    const { game, session } = setup();
    finalNext(session, game);
    session.final!.answers = { a: { text: 'Adams', n: 1 }, b: { text: 'Washington', n: 1 } };
    finalNext(session, game);
    finalNext(session, game);
    expect(session.finalStep).toBe('reveal');
    expect(finalAnswerAsk(game, session)!.seats.map((x) => x.verdict)).toEqual([undefined, undefined]);
    finalJudge(session, game, 'a', true);
    expect(finalAnswerAsk(game, session)!.seats).toEqual([
      { id: 'a', got: 1, verdict: { right: true, delta: 100 } },
      { id: 'b', got: 1 },
    ]);
    finalJudge(session, game, 'b', false);
    expect(finalAnswerAsk(game, session)!.seats[1].verdict).toEqual({ right: false, delta: -50 });
    // Judged again: the judgment that counts now.
    finalJudge(session, game, 'a', false);
    expect(finalAnswerAsk(game, session)!.seats[0].verdict).toEqual({ right: false, delta: -100 });
    undo(session);
    expect(finalAnswerAsk(game, session)!.seats[0].verdict).toEqual({ right: true, delta: 100 });
    // Each phone hears its own only.
    const st = hostState(game, session, newBuzz(), 0, { answers: finalAnswerAsk(game, session) });
    expect(phoneView(st, 'a').answer?.verdict).toEqual({ right: true, delta: 100 });
    expect(phoneView(st, 'b').answer?.verdict).toEqual({ right: false, delta: -50 });
    expect(phoneView(st, 'c').answer?.verdict).toBeUndefined();
    // Never before the reveals (an Undo back to the answer).
    session.finalStep = 'answer';
    expect(finalAnswerAsk(game, session)!.seats.some((x) => x.verdict)).toBe(false);
  });

  it('Misses cost nothing: a wrong Final reaches the phone as wrong with no points (an old phone page reads “✘ Wrong”)', () => {
    const { game, session } = setup();
    game.settings.missesFree = true;
    finalNext(session, game);
    session.final!.answers = { a: { text: 'Adams', n: 1 }, b: { text: 'Washington', n: 1 } };
    finalNext(session, game);
    finalNext(session, game);
    finalJudge(session, game, 'b', false);
    expect(finalAnswerAsk(game, session)!.seats[1].verdict).toEqual({ right: false, delta: 0 });
  });

  it('the phones get the Final’s question and caption only with its answers asked, never what viewers can’t see yet', () => {
    const { game, session, round } = setup();
    finalNext(session, game);
    expect(hostState(game, session, newBuzz(), 0).clue).toBeNull();
    const s = hostState(game, session, newBuzz(), 0, { answers: finalAnswerAsk(game, session) });
    expect(s.clue).toEqual({ text: 'He was the first', caption: 'Final Jeopardy! · US Presidents' });
    expect(phoneView(s, 'c').clue?.text).toBe('He was the first');
    const json = JSON.stringify(s);
    for (const leak of ['LATER', 'Washington']) expect(json).not.toContain(leak);
    round.category = '';
    expect(hostState(game, session, newBuzz(), 0, { answers: finalAnswerAsk(game, session) }).clue?.caption).toBe('Final Jeopardy!');
  });
});

describe('phoneStatus: a 🤝 partner clue (partner-clues spec §19.4, a room that takes no cards)', () => {
  /** Ann (a), Bob (b) and Cat (c); Movies $400 a partner clue with two cards, only words nobody else has on them. */
  function setup(game: PartnerGame = 'describe', teams = false) {
    const g = jeopardyGame();
    g.players = ['Ann', 'Bob', 'Cat'].map((name, i) => ({ id: name[0].toLowerCase(), name, color: ['#e6194b', '#3cb44b', '#4363d8'][i] }));
    if (teams) g.settings.buzzTeams = true;
    const r = g.rounds[0] as BoardRound;
    r.categories[0].title = 'Movies';
    const clue = r.categories[0].clues[1];
    clue.type = 'partner';
    setPartnerGame(clue, game);
    setSlideText(clue.questionSlide, 'Describe this movie');
    setSlideText(clue.answerSlide, 'Shrek');
    if (!clue.cards?.length) addCard(clue);
    setSlideText(clue.cards![0], 'CARD-WORDS-xyzzy');
    addCard(clue)!.elements.push({ ...newImageEl('m1'), name: 'secret-pic.png' });
    g.media.push({ id: 'm1', name: 'secret-pic.png', mime: 'image/png', size: 1, kind: 'image' });
    const session = newSession(g);
    session.currentPickerId = 'a';
    openClue(session, { round: 0, cat: 0, row: 1 }, g);
    return { g, session, s: session.partner! };
  }
  /** Nothing of a card in the phones' line or the rest of what the room is told (the answer only once it's on screen). */
  const noCard = (g: ReturnType<typeof setup>['g'], session: ReturnType<typeof setup>['session']) => {
    const said = JSON.stringify([phoneStatus(g, session), hostState(g, session, buzzIdle(newBuzz(3)), 0, { status: phoneStatus(g, session) })]);
    expect(said).not.toMatch(/xyzzy|secret-pic|cards/);
    if (!session.revealed) expect(said).not.toContain('Shrek');
  };

  it('each moment: who needs a partner, the pair, who plays which part, how it went, then who played which', () => {
    const { g, session, s } = setup();
    const moments = [
      ['tile open', '🤝 Partner clue: Ann needs a partner…', ['a'], '🤝 Your partner clue! Your partner is being picked…'],
      ['paired', '🤝 Partner clue: Ann + Bob', ['a', 'b'], '🤝 You two play this one!'],
      ['question up', '🤝 Bob describes → Ann guesses', ['b'], '🗣️ You’re describing!'],
      ['clock started', '🤝 Bob describes → Ann guesses', ['b'], '🗣️ You’re describing!'],
      ['judged', '✔ Got it! Bob +$400 · Ann +$200'],
      ['revealed', '🤝 Bob described → Ann guessed'],
    ] as const;
    const steps: Record<string, () => void> = {
      paired: () => setPartner(session, s, 'b', 'wheel'),
      'question up': () => (s.stage = 'distribute'),
      'clock started': () => (s.stage = 'live'),
      judged: () => void judgePartner(session, g, true, 400),
      revealed: () => (session.revealed = true),
    };
    for (const [when, text, seats, seatsText] of moments) {
      steps[when]?.();
      expect(phoneStatus(g, session), when).toEqual(seats ? { text, seats, seatsText } : { text });
      noCard(g, session);
    }
  });

  it('the picker’s phone says it’s spinning for their partner only while the partner wheel is up', () => {
    const { g, session } = setup();
    expect(phoneStatus(g, session)?.seatsText).toBe('🤝 Your partner clue! Your partner is being picked…');
    expect(phoneStatus(g, session, false, { cards: false, partnerWheel: true })?.seatsText).toBe('🤝 Your partner clue! Spinning for your partner…');
    expect(phoneStatus(g, session, false, { cards: true })?.seatsSub).toBe('Your partner is being picked…');
    expect(phoneStatus(g, session, false, { cards: true, partnerWheel: true })?.seatsSub).toBe('Spinning for your partner…');
  });

  it('✘ Missed says who lost points, and nothing about who lost none', () => {
    const { g, session, s } = setup();
    setPartner(session, s, 'b', 'wheel');
    s.stage = 'live';
    judgePartner(session, g, false, 400);
    expect(phoneStatus(g, session)).toEqual({ text: '✘ Missed: Ann −$200' });
    // An Undo takes the result away: the parts again.
    undo(session);
    expect(phoneStatus(g, session)?.text).toBe('🤝 Bob describes → Ann guesses');
    swapParts(s);
    judgePartner(session, g, false, 400);
    expect(phoneStatus(g, session)).toEqual({ text: '✘ Missed' });
  });

  it('in each game’s own words', () => {
    const lines: Record<PartnerGame, [string, string, string]> = {
      describe: ['Bob describes → Ann guesses', '🗣️ You’re describing!', 'Bob described → Ann guessed'],
      draw: ['Bob draws → Ann guesses', '✏️ You’re drawing!', 'Bob drew → Ann guessed'],
      act: ['Bob acts it out → Ann guesses', '🎭 You’re acting it out!', 'Bob acted it out → Ann guessed'],
      help: ['Bob helps → Ann answers', '🙋 You’re helping!', 'Bob helped → Ann answered'],
      split: ['Bob has half A → Ann has half B', '🧩 You’re sharing half A!', 'Bob had half A → Ann had half B'],
      custom: ['Bob gives the clues → Ann answers', '⚙ You’re giving the clues!', 'Bob gave the clues → Ann answered'],
    };
    expect(Object.keys(lines).sort()).toEqual(Object.keys(PARTNER_GAMES).sort());
    for (const game of Object.keys(lines) as PartnerGame[]) {
      const { g, session, s } = setup(game);
      setPartner(session, s, 'b', 'wheel');
      s.stage = 'distribute';
      expect(phoneStatus(g, session), game).toEqual({ text: `🤝 ${lines[game][0]}`, seats: ['b'], seatsText: lines[game][1] });
      session.revealed = true;
      expect(phoneStatus(g, session), game).toEqual({ text: `🤝 ${lines[game][2]}` });
      noCard(g, session);
    }
  });

  it('teams: each line is the team’s', () => {
    const { g, session, s } = setup('describe', true);
    expect(phoneStatus(g, session)?.seatsText).toBe('🤝 Your team’s partner clue! Your partner is being picked…');
    setPartner(session, s, 'b', 'wheel');
    expect(phoneStatus(g, session)?.seatsText).toBe('🤝 Your team plays this one!');
    s.stage = 'distribute';
    expect(phoneStatus(g, session)).toEqual({ text: '🤝 Bob describes → Ann guesses', seats: ['b'], seatsText: '🗣️ Your team is describing!' });
    noCard(g, session);
  });

  it('Solo, no picker yet, and a picker who left', () => {
    const { g, session, s } = setup();
    s.includePicker = true;
    setPartner(session, s, 'a', 'wheel');
    expect(phoneStatus(g, session)).toEqual({ text: '🤝 Partner clue: Ann plays it alone', seats: ['a'], seatsText: '🤝 You play this one alone!' });
    s.stage = 'live';
    // (Solo: nobody describes, so no phone has a line of its own.)
    expect(phoneStatus(g, session)).toEqual({ text: '🤝 Ann · Solo!' });
    const other = setup();
    delete other.s.pickerId;
    expect(phoneStatus(other.g, other.session)).toEqual({ text: '🤝 Partner clue!' });
    other.s.pickerId = 'b';
    removePlayer(other.session, 'b');
    expect(phoneStatus(other.g, other.session)).toEqual({ text: '🤝 Partner clue!' });
  });

  it('long names are cut to fit (120 characters, an emoji being one)', () => {
    const { g, session, s } = setup();
    session.players[1].name = 'B'.repeat(200);
    setPartner(session, s, 'b', 'wheel');
    const st = phoneStatus(g, session)!;
    expect([...st.text]).toHaveLength(120);
    expect(st.text).toMatch(/^🤝 Partner clue: Ann \+ B+…$/);
  });
});

describe('one of the editor’s 🤫 Cards on the phones (sessionCards)', () => {
  /** Ann (a), Bob (b) and Cat (c); 🤫 Cards "NAME-wild" (a title, words and a picture from a file) and "NAME-tip". */
  function setup() {
    const g = jeopardyGame();
    g.players = ['Ann', 'Bob', 'Cat'].map((name, i) => ({ id: name[0].toLowerCase(), name, color: ['#e6194b', '#3cb44b', '#4363d8'][i] }));
    g.media.push({ id: 'm1', name: 'secret-pic.png', mime: 'image/png', size: 1000, kind: 'image' });
    const wild: SavedCard = {
      id: 'sc1',
      name: 'NAME-wild',
      until: 'host',
      background: {},
      elements: [
        { ...newTextEl('WILD-title', { x: 120, y: 40, w: 1600, h: 160 }), size: 120 },
        { ...newTextEl('WILD-plugh words', { x: 120, y: 260, w: 1600, h: 200 }), size: 60 },
        { ...newImageEl('m1'), y: 600 },
      ],
    };
    const tip: SavedCard = { id: 'sc2', name: 'NAME-tip', background: {}, elements: [] };
    setSlideText(tip, 'TIP-qwop');
    g.cards = [wild, tip];
    const session = newSession(g);
    return { g, session, wild, tip };
  }

  it('goes as phoneCard builds it (title, words, the picture), to exactly who it was sent to; its name never goes', () => {
    const { g, session, wild } = setup();
    const c = sendCard(g, session, { to: [{ seat: 'b' }], content: { saved: 'sc1' }, until: 'host' }, 1000)!;
    const pc = phoneCard(g, wild, { fileBytes: FILE_BYTES, files: {} });
    expect(pc.title).toBe('WILD-title');
    expect(sessionCards(g, session, { fileBytes: FILE_BYTES, files: {} })).toEqual([
      { id: sentCardId(c), to: [{ seat: 'b' }], open: true, title: pc.title, text: pc.text, media: pc.media },
    ]);
    // (No name at all on a card: not the card's, nor a file's.)
    expect(JSON.stringify(sessionCards(g, session, { fileBytes: FILE_BYTES, files: {} }))).not.toMatch(/"name"|NAME-|secret-pic/);
    const told = JSON.stringify(
      hostState(g, session, buzzIdle(newBuzz(3)), 0, {
        status: phoneStatus(g, session, false, { cards: true }),
        cards: hostCards(g, session, { fileBytes: FILE_BYTES, files: {} }),
      }),
    );
    expect(told).toContain('WILD-plugh words');
    expect(told).not.toMatch(/NAME-|secret-pic|TIP-qwop/);
  });

  it('one edited in the editor since it went is left out; the others stay', () => {
    const { g, session, tip } = setup();
    sendCard(g, session, { to: [{ seat: 'a' }], content: { saved: 'sc1' }, until: 'host' }, 1000);
    const t = sendCard(g, session, { to: [{ seat: 'c' }], content: { saved: 'sc2' }, until: 'round' }, 2000)!;
    expect(sessionCards(g, session, { fileBytes: FILE_BYTES, files: {} })!.map((x) => x.id)).toHaveLength(2);
    setSlideText(tip, 'TIP-changed');
    const now = sessionCards(g, session, { fileBytes: FILE_BYTES, files: {} })!;
    expect(now.map((x) => x.id)).not.toContain(sentCardId(t));
    expect(JSON.stringify(now)).not.toMatch(/TIP-/);
  });

  it(`the room takes ${CARDS_MAX} at once: sent over and over, the next is refused`, () => {
    const { g, session } = setup();
    for (let i = 0; i < CARDS_MAX; i++) {
      expect(roomCardsFull(g, session)).toBe(false);
      expect(
        sendCard(g, session, { to: [{ seat: P[i % 3] }], content: { saved: i % 2 ? 'sc2' : 'sc1' }, until: 'host' }, 1000 + i, roomCardsFull(g, session)),
      ).not.toBeNull();
    }
    expect(roomCardCount(g, session)).toBe(CARDS_MAX);
    expect(roomCardsFull(g, session)).toBe(true);
    expect(sendCard(g, session, { to: [{ seat: 'a' }], content: { saved: 'sc1' }, until: 'host' }, 2000, roomCardsFull(g, session))).toBeNull();
    expect(session.cards).toHaveLength(CARDS_MAX);
  });

  /** Bob has the room's CARDS_MAX: Wild over and over, then the Tip; then ▶ Resume with my edits changes the Tip. */
  function fullThenEdited() {
    const { g, session } = setup();
    const toBob = (saved: string, at: number) =>
      sendCard(g, session, { to: [{ seat: 'b' }], content: { saved }, until: 'host' }, at, roomCardsFull(g, session));
    for (let i = 0; i < CARDS_MAX - 1; i++) expect(toBob('sc1', 1000 + i)).not.toBeNull();
    const tip = toBob('sc2', 2000)!;
    const first = session.cards![0];
    const edited: typeof g = JSON.parse(JSON.stringify(g));
    setSlideText(edited.cards![1], 'TIP-changed');
    rebaseSession(session, g, edited);
    return { g, edited, session, tip, first };
  }

  it('one changed in the editor since it went keeps its place: no new card takes it, and ↻ Send again leaves no older one off', () => {
    const { edited, session, tip } = fullThenEdited();
    // (Off Bob's phone until ↻ Send again, but still out.)
    expect(sessionCards(edited, session, { fileBytes: FILE_BYTES, files: {} })!.map((x) => x.id)).not.toContain(sentCardId(tip));
    expect(roomCardCount(edited, session)).toBe(CARDS_MAX);
    expect(roomCardsFull(edited, session)).toBe(true);
    expect(sendCard(edited, session, { to: [{ seat: 'b' }], content: { saved: 'sc1' }, until: 'host' }, 3000, roomCardsFull(edited, session))).toBeNull();
    // ↻ Send again adds nothing: never refused, and every card out is on the phones.
    expect(roomCardsFull(edited, session, (t) => void sendCardAgain(edited, t, tip.id, 4000))).toBe(false);
    expect(sendCardAgain(edited, session, tip.id, 4000)).toBe(true);
    expect(roomCardCount(edited, session)).toBe(CARDS_MAX);
    expect(cardsLeftOff(edited, session)).toEqual([]);
    expect(hostCards(edited, session, { fileBytes: FILE_BYTES, files: {} })).toHaveLength(CARDS_MAX);
  });

  it('a ▶ Resume that undoes the change puts it back with no older card left off', () => {
    const { g, edited, session, first } = fullThenEdited();
    expect(roomCardsFull(edited, session)).toBe(true);
    rebaseSession(session, edited, g);
    expect(roomCardCount(g, session)).toBe(CARDS_MAX);
    expect(cardsLeftOff(g, session)).toEqual([]);
    expect(hostCards(g, session, { fileBytes: FILE_BYTES, files: {} })!.map((x) => x.id)).toContain(sentCardId(first));
  });
});

describe('the countdown on phones (phoneTimer, hostState, phoneView)', () => {
  it('running: when it ends on the room’s clock; paused: the time left; run out: none; hidden: nothing', () => {
    const t = { total: 30, startedAt: 10_000, elapsed: 5, expired: false };
    expect(phoneTimer(t, 500)).toEqual({ endsAt: 10_000 + 500 + 25_000 });
    // (+10: ends later; the same however late it's worked out.)
    expect(phoneTimer({ ...t, total: 40 }, 500)).toEqual({ endsAt: 45_500 });
    expect(phoneTimer({ ...t, startedAt: null }, 500)).toEqual({ left: 25_000 });
    expect(phoneTimer({ ...t, expired: true }, 500)).toEqual({ left: 0 });
    expect(phoneTimer(null)).toBeNull();
  });

  it('goes to the phones only while answers or wagers are asked for', () => {
    const game = jeopardyGame();
    game.players = [{ id: 'a', name: 'Ann', color: '#ff0000' }];
    const session = newSession(game);
    const timer = { endsAt: 99_000 };
    expect(hostState(game, session, newBuzz(), 0, { timer }).timer).toBeUndefined();
    const answers = { id: 'q', open: true, seats: [{ id: 'a' }] };
    const st = hostState(game, session, newBuzz(), 0, { timer, answers });
    expect(st.timer).toEqual(timer);
    expect(phoneView(st, 'a').timer).toEqual(timer);
    expect(phoneView(st, null).timer).toBeUndefined();
  });
});

describe('the host’s mark on words a phone sent by itself (autoSentMark)', () => {
  it('says when they went and that they may be unfinished, never anything of the words', () => {
    expect(autoSentMark(undefined)).toBeNull();
    expect(autoSentMark('time')).toEqual({
      text: '⏱️ sent at time’s up',
      title: 'Typed but not sent: their phone sent it by itself when time ran out, so it may be unfinished',
    });
    expect(autoSentMark('lock')).toEqual({
      text: '⏱️ sent at lock',
      title: 'Typed but not sent: their phone sent it by itself as the answers locked, so it may be unfinished',
    });
  });
});

describe('⬛ Be right back holds the phones (hostState `held`)', () => {
  const game = jeopardyGame();
  game.players = [
    { id: 'a', name: 'Ann', color: '#ff0000' },
    { id: 'b', name: 'Bo', color: '#00ff00' },
  ];

  it('open buzzers go as closed, with no early penalty, and the phones say paused', () => {
    const session = newSession(game);
    openClue(session, { round: 0, cat: 0, row: 0 }, game);
    const armed = buzzClueOpened(newBuzz(3), true);
    const st = hostState(game, session, armed, 1000, { held: true });
    expect(st).toMatchObject({ phase: 'closed', armId: 4, earlyLockMs: 0, held: true });
    expect(phoneView(st, 'a').paused).toBe(true);
    // Closed (the host reading) and answering stay as they are, held too.
    expect(hostState(game, session, buzzClueOpened(newBuzz(3), false), 1000, { held: true })).toMatchObject({ phase: 'closed', earlyLockMs: 0, held: true });
    expect(hostState(game, session, buzzTake(armed, 'a')!, 1000, { held: true })).toMatchObject({ phase: 'answering', answering: 'a', held: true });
    // Not covered: as before.
    const free = hostState(game, session, armed, 1000);
    expect(free).toMatchObject({ phase: 'armed', earlyLockMs: 1000 });
    expect(free.held).toBeUndefined();
    expect(phoneView(free, 'a').paused).toBeUndefined();
  });

  it('answers or wagers asked for are held (still open); with nothing going on, nothing is', () => {
    const session = newSession(game);
    const answers = { id: 'q', open: true, seats: [{ id: 'a' }] };
    expect(hostState(game, session, newBuzz(), 0, { held: true, answers })).toMatchObject({ held: true, answers: { open: true } });
    expect(hostState(game, session, newBuzz(), 0, { held: true, answers: { ...answers, open: false } }).held).toBeUndefined();
    expect(hostState(game, session, newBuzz(), 0, { held: true }).held).toBeUndefined();
  });

  it('the card’s words go along in every phase, between clues too (`cover`), trimmed and clipped; the phones show them', () => {
    const session = newSession(game);
    // Between clues: nothing waits (no `held`), but the phones still get the card's words.
    const st = hostState(game, session, newBuzz(), 0, { held: true, cover: '  Back in 5  ' });
    expect(st.held).toBeUndefined();
    expect(st.cover).toBe('Back in 5');
    expect(phoneView(st, 'a').cover).toBe('Back in 5');
    expect(phoneView(st, null).cover).toBe('Back in 5');
    expect(phoneView(st, 'a').paused).toBeUndefined();
    expect([...(hostState(game, session, newBuzz(), 0, { cover: 'x'.repeat(200) }).cover ?? '')].length).toBeLessThanOrEqual(COVER_TEXT_MAX);
    // None (a room from before, or the cover off): nothing.
    for (const cover of [null, undefined, '   ']) expect(hostState(game, session, newBuzz(), 0, { held: true, cover }).cover).toBeUndefined();
    expect(phoneView(hostState(game, session, newBuzz(), 0), 'a').cover).toBeUndefined();
  });
});

describe('🔔 Test the buzzers (practice rows)', () => {
  const players = [
    { id: 'a', name: 'Ann' },
    { id: 'b', name: 'Bob' },
    { id: 'c', name: 'Cy' },
    { id: 'd', name: 'Dee' },
  ];
  it('lists who buzzed, fastest first with their reaction time; a phone that never buzzed is flagged; no phone is said', () => {
    const rows = practiceRows(
      players,
      [
        { seatId: 'b', afterMs: 0, reactMs: 312 },
        { seatId: 'a', afterMs: 140, reactMs: 452 },
        { seatId: 'gone', afterMs: 200, reactMs: 512 },
      ],
      ['a', 'b', 'c'],
    );
    expect(rows.map(practiceLine)).toEqual(['1. Bob · 0.31 s', '2. Ann · 0.45 s', '⚠ Cy: no buzz in time', 'Dee: no phone in the room']);
    expect(rows.filter((r) => r.silent).map((r) => r.id)).toEqual(['c']);
  });
  it('an older buzzer server (no reaction time): how far behind the first', () => {
    const rows = practiceRows(
      players.slice(0, 2),
      [
        { seatId: 'a', afterMs: 0 },
        { seatId: 'b', afterMs: 120, by: 'Zoe' },
      ],
      ['a', 'b'],
    );
    expect(rows.map(practiceLine)).toEqual(['1. Ann · first', '2. Zoe (Bob) · +0.12 s']);
  });
  it('nobody buzzed yet: every phone in the room is flagged', () => {
    expect(practiceRows(players.slice(0, 2), [], ['a', 'b']).every((r) => r.silent)).toBe(true);
  });
});

describe('📱 each phone’s own tokens and stats (phoneSheet, sheetsFor, HostState.sheets)', () => {
  const SECRET = 'Zorblax';
  function setup() {
    const game = jeopardyGame();
    game.players = [
      { id: 'a', name: 'Ann', color: '#e6194b' },
      { id: 'b', name: 'Bob', color: '#3cb44b' },
    ];
    game.statFields = [
      { ...newStatField('Tickets'), id: 'tix', symbol: '🎟', audience: 'sheet', start: 2 },
      { ...newStatField('HP'), id: 'hp', audience: 'sheet', display: 'bar', start: 7, max: 10 },
      { ...newStatField('Ring'), id: 'ring', symbol: '💍', audience: 'holder', spendCost: 1 },
      { ...newStatField(`${SECRET} meter`), id: 'doom', audience: 'hidden', start: 4, hostNotes: 'the hidden plan' },
      { ...newStatField('Helmet'), id: 'helm', symbol: '⛑', audience: 'sheet', spendCost: 0, wearable: { slot: 'head' }, price: 30 },
      { ...newStatField('Potion'), id: 'pot', audience: 'sheet', spendCost: 1, onUse: [{ id: 'u', do: 'score', amount: 5 }] },
      { ...newStatField('Mario'), id: 'mario', audience: 'sheet', unique: true, max: 1 },
      { ...newStatField('Class', 'text'), id: 'cls', audience: 'sheet' },
      { ...newStatField('Cursed', 'checkbox'), id: 'cur', audience: 'sheet' },
      { ...newStatField(`${SECRET} plan`, 'text'), id: 'plan', audience: 'hidden' },
      { ...newStatField('Pot'), id: 'bank', symbol: '🏦', owner: 'game', audience: 'sheet', start: 100 },
      { ...newStatField('HP'), id: 'boss', owner: 'opponent', opponent: 'The Boss', audience: 'sheet', start: 50 },
      { ...newStatField(`${SECRET} boss`), id: 'bossDoom', owner: 'game', audience: 'hidden', start: 9 },
    ];
    const session = newSession(game);
    setStat(session, 'b', game.statFields[2], 1);
    setStat(session, 'a', game.statFields[4], 2);
    wearToken(game, session, 'a', game.statFields[4]);
    setStat(session, 'a', game.statFields[5], 1);
    setStat(session, 'a', game.statFields[6], 1);
    setStat(session, 'a', game.statFields[7], 'Bard');
    setStat(session, 'b', game.statFields[3], 6);
    return { game, session };
  }

  it('a seat’s tokens (held ones while held, and said to be things), then its stats, then the game’s and opponents’ tokens everyone sees', () => {
    const { game, session } = setup();
    expect(phoneSheet(game, session, 'a')).toEqual([
      { kind: 'token', name: 'Tickets', value: '2', symbol: '🎟', qty: 2 },
      { kind: 'token', name: 'HP', value: '7 / 10', qty: 7 },
      { kind: 'token', name: 'Helmet', value: '2', symbol: '⛑', qty: 2, worn: 1, thing: true },
      { kind: 'token', name: 'Potion', value: '1', qty: 1, thing: true },
      { kind: 'token', name: 'Mario', value: '', qty: 1 },
      { kind: 'stat', name: 'Class', value: 'Bard' },
      { kind: 'stat', name: 'Cursed', value: 'No' },
      { kind: 'token', name: 'Pot', value: '100', symbol: '🏦', qty: 100, group: 'game' },
      { kind: 'token', name: 'The Boss: HP', value: '50', qty: 50, group: 'game' },
    ]);
  });

  it('a holder-only token goes to its holder’s phone only; a host-only one to none, nor its host notes', () => {
    const { game, session } = setup();
    expect(phoneSheet(game, session, 'b').map((r) => r.name)).toEqual(['Tickets', 'HP', 'Ring', 'Cursed', 'Pot', 'The Boss: HP']);
    expect(phoneSheet(game, session, 'a').map((r) => r.name)).not.toContain('Ring');
    const all = JSON.stringify(sheetsFor(game, session, ['a', 'b']));
    expect(all).not.toContain(SECRET);
    expect(all).not.toContain('hidden plan');
    expect(all).not.toMatch(/"price"|"onUse"|"icon"|"description"|"hostNotes"/);
  });

  it('a 🔒 holder-only row says so (its phone keeps it off the face line), as the show has it now: shown on the plates, it doesn’t', () => {
    const { game, session } = setup();
    // (A holder-only stat too: a role.)
    game.statFields!.push({ ...newStatField('Role', 'text'), id: 'role', audience: 'holder' });
    setStat(session, 'b', game.statFields!.at(-1)!, 'Seer');
    const bRows = phoneSheet(game, session, 'b');
    expect(bRows.filter((r) => r.holder).map((r) => r.name)).toEqual(['Ring', 'Role']);
    expect(bRows.find((r) => r.name === 'Tickets')).not.toHaveProperty('holder');
    expect(phoneSheet(game, session, 'a').some((r) => r.holder)).toBe(false);
    // Through the room's cleaning too.
    expect(sheetsFor(game, session, ['a', 'b'])!.b.find((r) => r.name === 'Ring')?.holder).toBe(true);
    // Shown on the plates mid-show: everyone's now, so no longer marked.
    expect(setShown(game, session, 'ring', true)).toBe(true);
    expect(phoneSheet(game, session, 'b').find((r) => r.name === 'Ring')).not.toHaveProperty('holder');
    expect(setShown(game, session, 'ring', false)).toBe(true);
    expect(phoneSheet(game, session, 'b').find((r) => r.name === 'Ring')?.holder).toBe(true);
  });

  it('a token made up during the show shows only while held; one shown on the plates mid-show shows to everyone', () => {
    const { game, session } = setup();
    const made = makeUpToken(session, 'Banana');
    expect(phoneSheet(game, session, 'a').some((r) => r.name === 'Banana')).toBe(false);
    giveToken(game, session, 'a', made, 3);
    expect(phoneSheet(game, session, 'a')).toContainEqual({ kind: 'token', name: 'Banana', value: '3', qty: 3 });
    expect(phoneSheet(game, session, 'b').some((r) => r.name === 'Banana')).toBe(false);
    // The host shows 🔒 Zorblax on the plates: now everyone’s phone sees their own; hidden again, nobody’s does.
    expect(setShown(game, session, 'doom', true)).toBe(true);
    expect(phoneSheet(game, session, 'b')).toContainEqual({ kind: 'token', name: `${SECRET} meter`, value: '6', qty: 6 });
    expect(setShown(game, session, 'doom', false)).toBe(true);
    expect(JSON.stringify(sheetsFor(game, session, ['a', 'b']))).not.toContain(SECRET);
  });

  it('the sentinel: no host-only token’s or stat’s name in the room’s state, and phone A never gets B’s sheet', () => {
    const { game, session } = setup();
    const sheets = sheetsFor(game, session, ['a', 'b']);
    const st = hostState(game, session, newBuzz(), 0, { sheets });
    expect(JSON.stringify(st)).not.toContain(SECRET);
    expect(Object.keys(st.sheets ?? {})).toEqual(['a', 'b']);
    const a = phoneView(st, 'a');
    expect(a.sheet).toEqual(sheets!.a);
    expect(JSON.stringify(a)).not.toContain('Ring');
    expect(phoneView(st, 'b').sheet?.some((r) => r.name === 'Ring')).toBe(true);
    expect(phoneView(st, null).sheet).toBeUndefined();
    expect(phoneView(st, 'z').sheet).toBeUndefined();
    // (A copy: what one phone is given can't change another's.)
    a.sheet![0].name = 'changed';
    expect(st.sheets!.a[0].name).toBe('Tickets');
  });

  it('a seat not in the game is never sent; a game of points alone sends no sheets at all', () => {
    const { game, session } = setup();
    expect(Object.keys(sheetsFor(game, session, ['a', 'ghost']) ?? {})).toEqual(['a']);
    const st = hostState(game, session, newBuzz(), 0, { sheets: { ...sheetsFor(game, session, ['a']), ghost: [{ kind: 'stat', name: 'x', value: 'y' }] } });
    expect(Object.keys(st.sheets ?? {})).toEqual(['a']);
    const plain = jeopardyGame();
    plain.players = [{ id: 'a', name: 'Ann', color: '#e6194b' }];
    const s2 = newSession(plain);
    expect(sheetsFor(plain, s2, ['a'])).toBeNull();
    expect(hostState(plain, s2, newBuzz(), 0, { sheets: sheetsFor(plain, s2, ['a']) })).not.toHaveProperty('sheets');
    expect(ROOM_FEATURES).toContain('sheets');
    expect(ROOM_FEATURES).toContain('passfinal');
  });

  it('cleanSheets: known fields only, strings clipped, whole counts, rows and bytes capped', () => {
    expect(
      cleanSheets(
        {
          a: [
            { kind: 'token', name: '  Gold  ', value: '12', symbol: '🪙', qty: 12, worn: 0, hostNotes: 'x', group: 'game' },
            { kind: 'token', name: 'Bad', value: '1', qty: -1, worn: 1.5, holder: 'yes' },
            { kind: 'token', name: 'Wolf', value: '', qty: 1, holder: true },
            { kind: 'secret', name: 'x', value: 'y' },
            { kind: 'stat', name: '', value: 'y' },
            'junk',
          ],
          b: 'junk',
          z: [{ kind: 'stat', name: 'Foreign', value: 'y' }],
        },
        ['a', 'b'],
      ),
    ).toEqual({
      a: [
        { kind: 'token', name: 'Gold', value: '12', symbol: '🪙', qty: 12, group: 'game' },
        { kind: 'token', name: 'Bad', value: '1' },
        { kind: 'token', name: 'Wolf', value: '', qty: 1, holder: true },
      ],
    });
    const long = cleanSheets({ a: [{ kind: 'stat', name: 'n'.repeat(500), value: 'v'.repeat(500) }] }, ['a'])!.a[0];
    expect(long.name.length).toBeLessThanOrEqual(40);
    expect(long.value.length).toBeLessThanOrEqual(60);
    const rows = Array.from({ length: 60 }, (_, i) => ({ kind: 'stat', name: `Stat ${i}`, value: 'v'.repeat(50) }));
    expect(cleanSheets({ a: rows }, ['a'])!.a).toHaveLength(SHEET_ROWS_MAX);
    // Over the limit (in UTF-8 bytes: “é” is two), every seat of 24 keeps an even share, its first rows.
    const seats = Array.from({ length: 24 }, (_, i) => `seat${i}`);
    const wide = rows.map((r) => ({ ...r, value: 'é'.repeat(50) }));
    const big = cleanSheets(Object.fromEntries(seats.map((id) => [id, wide])), seats)!;
    expect(new TextEncoder().encode(JSON.stringify(big)).length).toBeLessThanOrEqual(SHEETS_BYTES);
    expect(Object.keys(big)).toEqual(seats);
    for (const id of seats) expect(big[id][0].name).toBe('Stat 0');
    expect(new Set(seats.map((id) => big[id].length)).size).toBe(1);
    // (Under it, all of them.)
    expect(cleanSheets({ a: rows.slice(0, 3), b: rows.slice(0, 3) }, ['a', 'b'])!.b).toHaveLength(3);
    // What a seat keeps goes by its own rows and how many seats there are, never by the others' (private) rows: Bob's
    // sheet growing never trims Ann's.
    // (Ann's alone is over her share of two seats: trimmed the same whatever Bob has.)
    const ann = (bob: unknown[]) => cleanSheets({ a: wide, b: bob }, ['a', 'b'])!.a;
    expect(ann([]).length).toBeLessThan(wide.length);
    expect(ann([])).toEqual(ann(wide));
    expect(ann(wide.slice(0, 1))).toEqual(ann(wide));
    // (Within her share, all of hers, whatever Bob has.)
    expect(cleanSheets({ a: wide.slice(0, 20), b: wide }, ['a', 'b'])!.a).toHaveLength(20);
    expect(cleanSheets(null, ['a'])).toBeUndefined();
    // An empty sheet is kept (a seat holding nothing looks like the rest), one of only bad rows too; no seat given one: none.
    expect(cleanSheets({ a: [] }, ['a'])).toEqual({ a: [] });
    expect(cleanSheets({ a: [{ kind: 'secret', name: 'x', value: 'y' }, 'junk'] }, ['a'])).toEqual({ a: [] });
    expect(cleanSheets({ a: [], z: [] }, ['a', 'b'])).toEqual({ a: [] });
    expect(cleanSheets({ z: [] }, ['a'])).toBeUndefined();
    expect(cleanSheets({}, ['a'])).toBeUndefined();
    // (Trimmed to nothing, past its share: it keeps an empty sheet.)
    const huge = [{ kind: 'stat', name: 'n'.repeat(40), value: 'é'.repeat(60) }];
    const many = Array.from({ length: 400 }, (_, i) => `s${i}`);
    const trimmed = cleanSheets(Object.fromEntries(many.map((id) => [id, huge])), many)!;
    expect(Object.keys(trimmed)).toEqual(many);
    expect(trimmed.s0).toEqual([]);
  });

  it('a seat’s Your sheet never goes when the only holder drops out or spends it (sheetsOn: the game, not who holds what)', () => {
    const game = jeopardyGame();
    game.players = [
      { id: 'a', name: 'Ann', color: '#e6194b' },
      { id: 'b', name: 'Bob', color: '#3cb44b' },
    ];
    const potion: StatField = { ...newStatField('Potion'), id: 'pot', symbol: '🧪', audience: 'sheet', spendCost: 1 };
    game.statFields = [potion];
    const session = newSession(game);
    // Before anyone holds one: every seated phone gets an empty sheet (Your sheet, "Nothing yet").
    expect(sheetsOn(game, session)).toBe(true);
    expect(sheetsFor(game, session, ['a', 'b'])).toEqual({ a: [], b: [] });
    setStat(session, 'a', potion, 1);
    expect(sheetsFor(game, session, ['a', 'b'])).toEqual({ a: [{ kind: 'token', name: 'Potion', value: '1', symbol: '🧪', qty: 1, thing: true }], b: [] });
    // Ann's phone drops: Bob's sheet stays (empty), so nobody learns she was the only holder.
    const bobOnly = sheetsFor(game, session, ['b']);
    expect(bobOnly).toEqual({ b: [] });
    const st = hostState(game, session, newBuzz(), 0, { sheets: bobOnly });
    expect(st.sheets).toEqual({ b: [] });
    expect(phoneView(st, 'b').sheet).toEqual([]);
    // Back in, she spends her last one: both keep their (empty) sheets.
    setStat(session, 'a', potion, 0);
    expect(sheetsFor(game, session, ['a', 'b'])).toEqual({ a: [], b: [] });
    expect(phoneView(hostState(game, session, newBuzz(), 0, { sheets: sheetsFor(game, session, ['a', 'b']) }), 'a').sheet).toEqual([]);
    // No phone in yet: nothing to send, but not "no sheets".
    expect(sheetsFor(game, session, [])).toEqual({});
    // Only 🔒 host-only tokens and stats: nothing a seat could see, so no sheets at all.
    potion.audience = 'hidden';
    game.statFields.push({ ...newStatField('Plan', 'text'), id: 'plan', audience: 'hidden' });
    game.statFields.push({ ...newStatField('Doom'), id: 'doom', owner: 'game', audience: 'hidden' });
    expect(sheetsOn(game, session)).toBe(false);
    expect(sheetsFor(game, session, ['a', 'b'])).toBeNull();
    // Shown on the plates mid-show, it's seen: sheets again.
    expect(setShown(game, session, 'pot', true)).toBe(true);
    expect(sheetsOn(game, session)).toBe(true);
    expect(setShown(game, session, 'pot', false)).toBe(true);
    expect(sheetsOn(game, session)).toBe(false);
    // A game's or opponent's token everyone sees counts; a token made up during the show does too.
    game.statFields.push({ ...newStatField('Pot'), id: 'bank', owner: 'game', audience: 'sheet' });
    expect(sheetsOn(game, session)).toBe(true);
    game.statFields.pop();
    makeUpToken(session, 'Banana');
    expect(sheetsOn(game, session)).toBe(true);
    expect(sheetsFor(game, session, ['a'])).toEqual({ a: [] });
  });

  it('the bytes go to the seats with a phone (each given a sheet, an empty one too), not every seat in the game', () => {
    const rows = Array.from({ length: 40 }, (_, i) => ({ kind: 'stat', name: `Stat ${i}`, value: 'é'.repeat(50) }));
    const seats = Array.from({ length: 24 }, (_, i) => `seat${i}`);
    // A 24-seat game with one phone in: its sheet gets the whole room's share, not a 24th of it.
    const one = cleanSheets({ seat0: rows }, seats)!.seat0;
    const evenOf24 = cleanSheets(Object.fromEntries(seats.map((id) => [id, rows])), seats)!.seat0;
    expect(one.length).toBeGreaterThan(evenOf24.length * 10);
    // Two phones in, one of them holding nothing: Ann's share is half the room's whatever Bob holds (his rows are private).
    const ann = (bob: unknown[]) => cleanSheets({ seat0: rows, seat1: bob }, seats)!.seat0;
    expect(ann([])).toEqual(ann(rows));
    expect(ann([]).length).toBeLessThan(one.length);
    expect(ann([]).length).toBeGreaterThan(evenOf24.length * 5);
    // The room's total stays within its limit, however many seats have a phone.
    for (const n of [1, 2, 5, 24]) {
      const got = cleanSheets(Object.fromEntries(seats.slice(0, n).map((id) => [id, rows])), seats)!;
      expect(new TextEncoder().encode(JSON.stringify(got)).length).toBeLessThanOrEqual(SHEETS_BYTES);
    }
  });

  it('sheetsFor shares by the seats with a phone; hostState and the room, cleaning it again, leave out nothing more', () => {
    const { game, session } = setup();
    // (A big game, Ann's sheet long: 22 more players, only Ann's and Bob's phones in.)
    for (let i = 0; i < 22; i++) {
      game.players.push({ id: `p${i}`, name: `P${i}`, color: '#4f7cff' });
      session.players.push({ id: `p${i}`, name: `P${i}`, color: '#4f7cff', startScore: 0 });
    }
    for (let i = 0; i < 30; i++) {
      const f = { ...newStatField(`Badge ${i} ${'é'.repeat(20)}`, 'text'), id: `bdg${i}`, audience: 'sheet' as const };
      game.statFields!.push(f);
      setStat(session, 'a', f, 'é'.repeat(50));
    }
    const sheets = sheetsFor(game, session, ['a', 'b'])!;
    const fromAll = sheetsFor(
      game,
      session,
      game.players.map((p) => p.id),
    )!;
    expect(sheets.a.length).toBeGreaterThan(fromAll.a.length);
    expect(hostState(game, session, newBuzz(), 0, { sheets }).sheets).toEqual(sheets);
    expect(
      cleanSheets(
        hostState(game, session, newBuzz(), 0, { sheets }).sheets,
        game.players.map((p) => p.id),
      ),
    ).toEqual(sheets);
    // (Ann alone with a phone: the room's whole share is hers.)
    expect(sheetsFor(game, session, ['a'])!.a.length).toBeGreaterThan(sheets.a.length);
  });

  it('🔒 Lock seats is worth a hint: a holder-only token, phone buzzers on, a room up, its seats open', () => {
    const { game, session } = setup();
    session.remote = { code: 'ABCD', hostToken: 't', base: 'https://buzz.test' };
    expect(lockSeatsHint(game, session, true)).toBe(true);
    expect(lockSeatsHint(game, session, false)).toBe(false);
    session.remote.locked = true;
    expect(lockSeatsHint(game, session, true)).toBe(false);
    session.remote.locked = undefined;
    // (No holder-only token or stat: nothing to peek at.)
    const ring = game.statFields!.find((f) => f.id === 'ring')!;
    ring.audience = 'sheet';
    expect(lockSeatsHint(game, session, true)).toBe(false);
    // (A holder-only stat counts as much as a token.)
    game.statFields!.find((f) => f.id === 'cls')!.audience = 'holder';
    expect(lockSeatsHint(game, session, true)).toBe(true);
    // (Shown on the plates for this show, it's everyone's now: nothing left to peek at.)
    game.statFields!.find((f) => f.id === 'cls')!.audience = 'sheet';
    ring.audience = 'holder';
    expect(setShown(game, session, 'ring', true)).toBe(true);
    expect(lockSeatsHint(game, session, true)).toBe(false);
    // (No room up: no seats to lock.)
    expect(setShown(game, session, 'ring', false)).toBe(true);
    delete session.remote;
    expect(lockSeatsHint(game, session, true)).toBe(false);
  });
});

describe('phoneStatus: a 🤝 partner clue whose guessers buzz in (docs/SEVEN-CHANGES-SPEC.md 3.9), each seat’s line', () => {
  const SECRET = 'Zorbu-card-only';
  /** Ann (a), Bob (b), Cat (c), Dan (d) and, with `n` 5, Eve (e); Ann picking a partner clue, its card's words secret. */
  function buzzPlay(more: Partial<PartnerRules>, partners = '', n = 4) {
    const g = jeopardyGame();
    g.players = ['Ann', 'Bob', 'Cat', 'Dan', 'Eve']
      .slice(0, n)
      .map((name, i) => ({ id: name[0].toLowerCase(), name, color: ['#e6194b', '#3cb44b', '#4363d8', '#f58231', '#911eb4'][i] }));
    const clue = (g.rounds[0] as BoardRound).categories[0].clues[1];
    clue.type = 'partner';
    setPartnerGame(clue, 'describe');
    Object.assign(clue.partner!, more);
    setSlideText(clue.answerSlide, 'Shrek');
    setSlideText(clue.cards![0], SECRET);
    const session = newSession(g);
    session.currentPickerId = 'a';
    openClue(session, { round: 0, cat: 0, row: 1 }, g);
    const s = session.partner!;
    for (const id of partners) setPartner(session, s, id, 'host');
    s.stage = 'live';
    return { g, session, s };
  }
  /** The lines for a room that takes cards and for one that doesn't. */
  const both = (t: ReturnType<typeof buzzPlay>) => [phoneStatus(t.g, t.session, false, { cards: true }), phoneStatus(t.g, t.session)];

  it('a guesser, each for themselves (the racers), and the picker describing (today’s line, in `also`)', () => {
    const [cards, plain] = both(buzzPlay({ sides: 'everyone', rivals: true, giver: 'picker', buzz: true }));
    expect(cards).toMatchObject({
      seats: ['b', 'c', 'd'],
      seatsText: '🎯 Race to guess! First right answer scores',
      seatsSub: 'Ann is describing: buzz when you know it',
      also: { seats: ['a'], text: '🗣️ You’re describing!', sub: 'You’re the describer: the others race to guess' },
    });
    expect(plain).toMatchObject({
      seats: ['b', 'c', 'd'],
      seatsText: '🎯 Race to guess! First right answer scores',
      also: { seats: ['a'], text: '🗣️ You’re describing!' },
    });
  });

  it('a guesser on a side of several, and the one describing: "The others buzz in to guess"', () => {
    const [cards, plain] = both(buzzPlay({ sides: 'everyone', giver: 'picker', buzz: true }));
    expect(cards).toMatchObject({
      seats: ['b', 'c', 'd'],
      seatsText: '🎯 Your side is guessing!',
      seatsSub: 'Ann is describing: buzz when you know it',
      also: { seats: ['a'], text: '🗣️ You’re describing!', sub: 'The others buzz in to guess' },
    });
    expect(plain).toMatchObject({ seats: ['b', 'c', 'd'], seatsText: '🎯 Your side is guessing!', also: { seats: ['a'], text: '🗣️ You’re describing!' } });
  });

  it('the one guesser, the describers several: "Bob & Cat are describing", "Ann buzzes in to guess"; Eve left out', () => {
    const [cards, plain] = both(buzzPlay({ sides: 'pick', giver: 'partner', buzz: true }, 'bc', 5));
    expect(cards).toMatchObject({
      text: '🤝 Bob & Cat describe → Ann buzzes to guess',
      sub: 'You’re not in this one',
      seats: ['a'],
      seatsText: '🎯 You’re guessing!',
      seatsSub: 'Bob & Cat are describing: buzz when you know it',
      also: { seats: ['b', 'c'], sub: 'Ann buzzes in to guess' },
    });
    expect(plain).toMatchObject({
      text: '🤝 Bob & Cat describe → Ann buzzes to guess',
      seats: ['a'],
      seatsText: '🎯 You’re guessing!',
      also: { seats: ['b', 'c'] },
    });
  });

  it('everyone in a race, no `also`', () => {
    const [cards, plain] = both(buzzPlay({ sides: 'everyone', race: true, giver: 'partner' }));
    expect(cards).toMatchObject({
      text: '⚔ Ann vs everyone else: first right answer wins',
      seats: ['a', 'b', 'c', 'd'],
      seatsText: '⚔ Race! First right answer wins',
      seatsSub: 'Ann vs everyone else: buzz when you know it',
    });
    expect(cards?.also).toBeUndefined();
    expect(plain).toMatchObject({ seats: ['a', 'b', 'c', 'd'], seatsText: '⚔ Race! First right answer wins' });
  });

  it('the describers each for themselves, the picker buzzing: today’s small line', () => {
    const [cards, plain] = both(buzzPlay({ sides: 'everyone', rivals: true, giver: 'partner', buzz: true }));
    expect(cards).toMatchObject({
      seats: ['a'],
      seatsText: '🎯 You’re guessing!',
      also: { seats: ['b', 'c', 'd'], text: '🗣️ You’re describing!', sub: 'Each for themselves: you score if Ann gets it from you' },
    });
    expect(plain).toMatchObject({ seats: ['a'], also: { seats: ['b', 'c', 'd'], text: '🗣️ You’re describing!' } });
  });

  it('anyone on no side: the badge’s words over "You’re not in this one"', () => {
    const [cards, plain] = both(buzzPlay({ sides: 'pick', giver: 'picker', buzz: true }, 'bc', 5));
    expect(cards).toMatchObject({
      text: '🤝 Ann describes → Bob & Cat buzz to guess',
      sub: 'You’re not in this one',
      seats: ['b', 'c'],
      also: { seats: ['a'] },
    });
    expect(plain).toMatchObject({ text: '🤝 Ann describes → Bob & Cat buzz to guess', seats: ['b', 'c'] });
    expect([...(cards?.seats ?? []), ...(cards?.also?.seats ?? [])]).not.toContain('d');
  });

  it('no `off` while the buzzers are out, `off` before the question and once judged; never a card’s words', () => {
    const t = buzzPlay({ sides: 'everyone', giver: 'partner', buzz: true });
    for (const st of both(t)) expect(st?.off).toBeUndefined();
    t.s.stage = 'pick';
    expect(phoneStatus(t.g, t.session, false, { cards: true })?.off).toBe(true);
    t.s.stage = 'live';
    judgePartner(t.session, t.g, true, 400);
    expect(phoneStatus(t.g, t.session, false, { cards: true })?.off).toBe(true);
    for (const r of [
      { sides: 'everyone', rivals: true, giver: 'picker', buzz: true },
      { sides: 'everyone', race: true, giver: 'partner' },
    ] as const)
      expect(JSON.stringify(both(buzzPlay(r)))).not.toContain(SECRET);
  });
});
