import { describe, expect, it } from 'vitest';
import { jeopardyGame } from './testgame';
import { OLD_GAME_FILE, OLD_GAME_LOADED, V1_GAME_FILE, V1_GAME_LOADED } from './goldengames';
import { parseGame } from './fileio';
import {
  blankName,
  clueCardName,
  clueCardWords,
  clueCountdown,
  clueValueTyped,
  compactPoints,
  countdownSeconds,
  diceNamesNow,
  linkButtonsTo,
  linkDiceGoing,
  renameDice,
  unlinkedButtonsOf,
  FINAL_V1_ROUND_ID,
  formatPoints,
  pointsTag,
  gameProblem,
  gameRules,
  isBoard,
  isFinal,
  isJustSlides,
  MAX_PLAYERS,
  MAX_ROUND_PLATES,
  MAX_POINTS,
  MAX_TILE_VALUE,
  PLATES_VERSION,
  migrateGame,
  mostPlayers,
  newGame,
  newRound,
  newSavedCard,
  newShapeEl,
  newTextEl,
  savedCardName,
  SHOW_TARGETS,
  showScreen,
  slideText,
  textSlide,
  migrateOverlay,
  typedPoints,
  wholePoints,
  type Action,
  type BoardRound,
  type FinalRound,
  type Game,
  type Round,
  type RoundRules,
  type SavedCard,
  type Session,
  type SlideElement,
} from './model';
import { newWheel } from './tools';
import { validate } from './validate';
import type { BoardGameRound, StatField } from './model';
import { statShows } from './visibility';
import { actionProblem, allActions } from './refs';
import { describeAction, needsPlayers } from './actions';
import { setButtonDice } from './listedit';
import { addBundledRound, addCopied, bundleRound, migrationKeeps } from './roundcopy';
import { applySpaceKind, newBoardGameRound } from './boardgame';
import { enemyRole } from './rpgpresets';
import { CUES } from './sounds';
import { presetTheme } from './theme';
import { addSampleGame, miniQuestRound, TEMPLATES } from './samples';
import { applyScore, finalJudge, finalTag, goToRound, migrateSession, newSession, score, UNDO_STARTS } from './session';
import { mapState, newRpgRound } from './rpg';
import { objectSeen } from './hidden';
import { cardFields, gamePlates, plateThings, redoAction, setShown, statNumber, undoAction } from './toolset';
import { newLive, type Live } from './live';
import { cardDone, cardsKey, scoreCards } from './overlay';
import { templateSegments, WHEEL_TEMPLATES } from './wheeltemplates';

/** A game as Jeopardy Builder saved it (format version 1). */
function v1Game(finalEnabled = true) {
  const g = jeopardyGame() as unknown as Record<string, unknown>;
  const rounds = (g.rounds as { mode?: string }[]).filter((r) => r.mode === 'board').map(({ mode: _m, ...r }) => r);
  return {
    ...g,
    version: 1,
    rounds,
    final: { enabled: finalEnabled, name: 'Final Brainrot', category: 'Memes', questionSlide: textSlide('Q?'), answerSlide: textSlide('A!'), timerSeconds: 45 },
  } as unknown as Game;
}

describe('games from before round modes (version 1)', () => {
  it('become version 2: rounds get a mode and an enabled Final becomes the last round', () => {
    const g = migrateGame(parseGame(JSON.stringify(v1Game())));
    expect(g.version).toBe(2);
    expect(g.rounds.map((r) => r.mode)).toEqual(['board', 'final']);
    const f = g.rounds[1];
    expect(isFinal(f) && [f.id, f.name, f.category, f.timerSeconds]).toEqual([FINAL_V1_ROUND_ID, 'Final Brainrot', 'Memes', 45]);
    expect('final' in g).toBe(false);
  });

  it('keeps a Final that was switched off but written, as the last round, and the checklist says so', () => {
    const g = migrateGame(parseGame(JSON.stringify(v1Game(false))));
    const f = g.rounds[g.rounds.length - 1];
    expect(isFinal(f) && [f.category, f.wasOff]).toEqual(['Memes', true]);
    expect(validate(g).some((p) => p.level === 'info' && p.text.includes('was switched off'))).toBe(true);
  });

  it('drops a Final that was switched off with nothing in it', () => {
    const old = v1Game(false) as unknown as { final: Record<string, unknown> };
    old.final = { enabled: false, name: 'Final', category: ' ', questionSlide: textSlide(''), answerSlide: textSlide('') };
    const g = migrateGame(old as unknown as Game);
    expect(g.rounds.every(isBoard)).toBe(true);
  });

  it('keeps a switched-off Final that only has a picture', () => {
    const old = v1Game(false) as unknown as { final: Record<string, unknown> };
    old.final = { enabled: false, questionSlide: { background: {}, elements: [{ id: 'i', kind: 'image', media: 'm' }] } };
    expect(migrateGame(old as unknown as Game).rounds.some(isFinal)).toBe(true);
  });

  it('drops rounds that are not objects (a null in the list)', () => {
    const old = v1Game() as unknown as { rounds: unknown[] };
    old.rounds.push(null, 5, 'x');
    expect(migrateGame(old as unknown as Game).rounds.map((r) => r.mode)).toEqual(['board', 'final']);
    const g2 = { ...jeopardyGame(), rounds: [...jeopardyGame().rounds, null] } as unknown as Game;
    expect(migrateGame(g2).rounds.every((r) => !!r?.mode)).toBe(true);
  });

  it('leaves version 2 games alone (a second pass changes nothing)', () => {
    const once = migrateGame(v1Game());
    expect(migrateGame(JSON.parse(JSON.stringify(once)))).toEqual(once);
  });

  it('refuses games from a newer version with a clear message', () => {
    expect(() => parseGame(JSON.stringify({ ...jeopardyGame(), version: 99 }))).toThrow(/newer version/);
  });

  it('carries a saved game in the middle of the Final over to its new round', () => {
    const old = v1Game();
    const game = migrateGame(old);
    const session = newSession(game);
    session.players = [{ id: 'a', name: 'A', color: '#111111', startScore: 0 }];
    applyScore(session, game, ['a'], 500, 'x');
    // What the old version saved: in the Final, on the last board round's index, events tagged 'final'.
    session.phase = 'final';
    session.finalStep = 'reveal';
    session.currentRound = 0;
    session.final = { players: ['a'], wagers: { a: 200 }, order: ['a'], shown: {}, results: { a: 'right' } };
    session.scoreLog.push({ id: 'e1', ts: 1, playerId: 'a', delta: 200, reason: 'Final', clueId: 'final' });
    migrateSession(session, game);
    expect(session.currentRound).toBe(1);
    expect(session.final.roundId).toBe(FINAL_V1_ROUND_ID);
    expect(score(session, 'a')).toBe(700);
    // Re-judging finds the old event under its new tag and replaces it.
    finalJudge(session, game, 'a', false);
    expect(score(session, 'a')).toBe(300);
    expect(session.scoreLog.find((e) => e.id === 'e1')?.clueId).toBe(finalTag(FINAL_V1_ROUND_ID));
  });
});

describe('a new game', () => {
  it('starts with no rounds (the host adds them), and the checklist says so', () => {
    const g = newGame();
    expect(g.rounds).toEqual([]);
    expect(validate(g).find((p) => p.text.startsWith('No rounds yet'))).toMatchObject({ tab: 0, level: 'warn' });
  });
});

describe('hand-edited games', () => {
  const plain = (g: unknown) => JSON.parse(JSON.stringify(g));

  it('leaves a whole game exactly as it is', () => {
    const once = migrateGame(plain(jeopardyGame()));
    expect(JSON.stringify(migrateGame(plain(once)))).toBe(JSON.stringify(once));
  });

  it('fills in what has an obvious fill', () => {
    const g = plain(jeopardyGame());
    const board = g.rounds[0];
    delete board.values;
    delete board.categories[0].clues[0].answerSlide;
    board.categories[0].clues[1].questionSlide.elements[0].text = null;
    delete board.categories[1].clues[0].id;
    g.players = [{ name: 'Ann', color: '#e6194b' }, { name: 'Bo' }];
    const m = migrateGame(g);
    const r = m.rounds[0];
    if (!isBoard(r)) throw new Error('not a board');
    expect(r.values).toEqual([200, 400, 600, 800, 1000]);
    expect(r.categories[0].clues[0].answerSlide.elements).toHaveLength(1);
    expect((r.categories[0].clues[1].questionSlide.elements[0] as { text: string }).text).toBe('');
    expect(r.categories[1].clues[0].id).toBeTruthy();
    expect(m.players.every((p) => p.id)).toBe(true);
    expect(m.players[1].color).toBeTruthy();
    expect(m.players[1].color).not.toBe('#e6194b');
    expect(() => validate(m)).not.toThrow();
    expect(() => newSession(m)).not.toThrow();
    expect(gameProblem(m)).toBeNull();
  });

  it('never has Most players below the players listed (or past what the app shows)', () => {
    const g = plain(jeopardyGame());
    g.players = [1, 2, 3, 4, 5, 6].map((n) => ({ id: `p${n}`, name: `P${n}`, color: `#00000${n}` }));
    g.settings.maxPlayers = 4;
    expect(migrateGame(plain(g)).settings.maxPlayers).toBe(6);
    g.settings.maxPlayers = 99;
    expect(migrateGame(plain(g)).settings.maxPlayers).toBe(MAX_PLAYERS);
    g.settings.maxPlayers = 'lots';
    expect(migrateGame(plain(g)).settings.maxPlayers).toBe(8);
    g.settings.maxPlayers = 10;
    expect(migrateGame(plain(g)).settings.maxPlayers).toBe(10);
  });

  it("names the first part it can't use", () => {
    const g = plain(jeopardyGame());
    g.rounds[1].mode = 'quiz';
    expect(gameProblem(migrateGame(g))).toBe('rounds[1].mode: "quiz" isn\'t a kind of round');
  });

  it('gives every category a tile in every row (a short category, or none at all, gets empty tiles)', () => {
    const g = plain(jeopardyGame());
    const board = g.rounds[0];
    const kept = board.categories[0].clues[0].id;
    board.categories[0].clues = board.categories[0].clues.slice(0, 2);
    board.categories[1].clues = null;
    const r = migrateGame(g).rounds[0];
    if (!isBoard(r)) throw new Error('not a board');
    expect(r.categories.map((c) => c.clues.length)).toEqual(r.categories.map(() => r.values.length));
    expect(r.categories[0].clues[0].id).toBe(kept);
    expect(r.categories[1].clues.every((c) => c.questionSlide && c.answerSlide)).toBe(true);
    expect(r.categories[1].clues.every((c) => c.empty)).toBe(true);
    expect(r.categories[0].clues.slice(2).every((c) => c.empty) && !r.categories[0].clues[0].empty).toBe(true);
    expect(gameProblem(migrateGame(g))).toBeNull();
    expect(() => validate(migrateGame(g))).not.toThrow();
  });

  it('adds rows for a category longer than the row values, going up as they did (no clue is lost)', () => {
    const g = plain(jeopardyGame());
    const board = g.rounds[0];
    board.values = [100, 200];
    const r = migrateGame(g).rounds[0];
    if (!isBoard(r)) throw new Error('not a board');
    expect(r.values).toEqual([100, 200, 300, 400, 500]);
    board.values = [];
    const r2 = migrateGame(g).rounds[0];
    expect(isBoard(r2) && r2.values).toEqual([200, 400, 600, 800, 1000]);
  });

  it('a game the repairs missed is still caught before it opens (a category short of rows)', () => {
    const g = migrateGame(plain(jeopardyGame()));
    const r = g.rounds[0];
    if (!isBoard(r)) throw new Error('not a board');
    r.categories[2].clues.length = 3;
    expect(gameProblem(g)).toBe('rounds[0].categories[2].clues[3]: no clue for row 4');
  });

  it('a countdown saved below 1 second is made whole (none stays none)', () => {
    const g = plain(jeopardyGame());
    g.settings.defaultTimerSeconds = -5;
    g.rounds[1].timerSeconds = -10;
    const m = migrateGame(g);
    expect(m.settings.defaultTimerSeconds).toBe(1);
    expect(isFinal(m.rounds[1]) && m.rounds[1].timerSeconds).toBe(30);
    g.settings.defaultTimerSeconds = 'x';
    expect(migrateGame(g).settings.defaultTimerSeconds).toBeNull();
    g.settings.defaultTimerSeconds = null;
    expect(migrateGame(g).settings.defaultTimerSeconds).toBeNull();
  });

  /** Every `id` in it, in order. */
  const allIds = (x: unknown): unknown[] =>
    Array.isArray(x) ? x.flatMap(allIds) : x && typeof x === 'object' ? Object.entries(x).flatMap(([k, v]) => (k === 'id' ? [v] : allIds(v))) : [];

  it('gives a repeated id a new one: a clue id in every category, a pasted round (the first keeps its own)', () => {
    const g = plain(jeopardyGame());
    const board = g.rounds[0];
    for (const c of board.categories) c.clues.forEach((cl: { id: string }, i: number) => (cl.id = `q${i}`));
    g.rounds.splice(1, 0, plain(board));
    const m = migrateGame(plain(g));
    const [a, b] = m.rounds;
    if (!isBoard(a) || !isBoard(b)) throw new Error('not boards');
    const tiles = [a, b].flatMap((r) => [r.id, ...r.categories.flatMap((c) => [c.id, ...c.clues.map((cl) => cl.id)])]);
    expect(new Set(tiles).size).toBe(tiles.length);
    expect(a.id).toBe(board.id);
    expect(a.categories[0].id).toBe(board.categories[0].id);
    expect(a.categories[0].clues.map((cl) => cl.id)).toEqual(['q0', 'q1', 'q2', 'q3', 'q4']);
    // Playing one tile uses up that one only.
    const session = newSession(m);
    session.used[a.categories[0].clues[0].id] = true;
    expect([a, b].flatMap((r) => r.categories.flatMap((c) => c.clues)).filter((cl) => session.used[cl.id])).toHaveLength(1);
  });

  it('gives a repeated item on a slide, player, file, wheel or deal part its own id (a file: the first is kept)', () => {
    const g = plain(jeopardyGame());
    const slide = g.rounds[0].categories[0].clues[0].questionSlide;
    slide.elements = [
      { ...slide.elements[0], id: 'e' },
      { ...slide.elements[0], id: 'e', text: 'Two' },
    ];
    g.rounds[0].categories[0].clues[0].answerSlide.elements[0].id = 'e';
    g.players = [
      { id: 'p', name: 'Ann', color: '#e6194b' },
      { id: 'p', name: 'Bo', color: '#3cb44b' },
    ];
    g.media = [
      { id: 'm', name: 'a.png', mime: 'image/png', size: 1, kind: 'image' },
      { id: 'm', name: 'b.png', mime: 'image/png', size: 1, kind: 'image' },
    ];
    g.wheels = [
      { id: 'w', name: 'One', segments: [] },
      { id: 'w', name: 'Two', segments: [] },
    ];
    g.deals = [
      {
        id: 'd',
        name: 'Deal',
        parts: [
          { id: 'x', name: 'A', count: 1, card: textSlide('A') },
          { id: 'x', name: 'B', count: 1, card: textSlide('B') },
        ],
      },
    ];
    const m = migrateGame(g);
    const cl = (m.rounds[0] as BoardRound).categories[0].clues[0];
    expect(cl.questionSlide.elements[0].id).toBe('e');
    expect(cl.questionSlide.elements[1].id).not.toBe('e');
    expect(cl.answerSlide.elements[0].id).toBe('e');
    expect(m.players[0].id).toBe('p');
    expect(m.players[1].id).not.toBe('p');
    expect(m.media.map((f) => f.name)).toEqual(['a.png']);
    expect(m.wheels[1].id).not.toBe(m.wheels[0].id);
    expect(m.deals![0].parts[1].id).not.toBe(m.deals![0].parts[0].id);
    expect(() => newSession(m)).not.toThrow();
  });

  it('keeps every id of a whole game (the sample game, every template round)', () => {
    const game = newGame();
    addSampleGame(game);
    for (const t of TEMPLATES) game.rounds.push(t.make(game));
    expect(allIds(migrateGame(plain(game)))).toEqual(allIds(plain(game)));
    // (Their stats say where they show: none goes host only on a save and reload.)
    expect(game.statFields?.length).toBeTruthy();
    // (The sample writes tokens, so loading it changes none of them, nor its shops.)
    const once = migrateGame(plain(game));
    expect(once.statFields).toEqual(plain(game).statFields);
    expect(once.shops).toEqual(plain(game).shops);
    expect(migrateGame(plain(once)).statFields).toEqual(once.statFields);
  });

  it('reads a clue type it doesn’t know as a plain clue (a Daily Double’s as one), and numbers written as text as numbers', () => {
    const g = plain(jeopardyGame());
    const clues = g.rounds[0].categories[0].clues;
    [clues[0].type, clues[1].type, clues[2].type] = ['daily_double', ' DD', 'bonus'];
    [clues[3].value, clues[4].value] = [' 500', 'lots'];
    g.rounds[0].values = ['100', '200', '300', 'x', 500];
    const b = migrateGame(g).rounds[0] as BoardRound;
    expect(b.categories[0].clues.map((cl) => [cl.type, cl.value])).toEqual([
      ['dailyDouble', null],
      ['dailyDouble', null],
      ['standard', null],
      ['standard', 500],
      ['standard', null],
    ]);
    expect(b.values).toEqual([100, 200, 300, 800, 500]);
  });

  it('opens a game written without its players (added on ▶ Play) or its version (taken as this one’s)', () => {
    const g = plain(jeopardyGame());
    delete g.players;
    expect(migrateGame(parseGame(JSON.stringify(g))).players).toEqual([]);
    g.players = 'Ann, Bo';
    delete g.version;
    const m = migrateGame(parseGame(JSON.stringify(g)));
    // (Not read as a version 1 game, which would make the Final a board.)
    expect([m.version, m.players, m.rounds.map((r) => r.mode)]).toEqual([2, [], ['board', 'final']]);
    expect(gameProblem(m)).toBeNull();
  });

  it('gives a copied board-game space, RPG screen, object on a screen, stat or item its own id (what points at the first still does)', () => {
    const game = newGame();
    game.rounds.push(TEMPLATES.find((t) => t.mode === 'rpg')!.make(game), TEMPLATES.find((t) => t.mode === 'boardgame')!.make(game));
    const g = plain(game);
    const bg = g.rounds[1];
    const linked = bg.spaces[0].next[0];
    const at = bg.spaces.findIndex((sp: { id: string }) => sp.id === linked);
    bg.spaces.push({ ...plain(bg.spaces[at]), name: 'Copy' });
    const map = g.worlds[0].maps[0];
    map.screens.push({ ...plain(map.screens[0]), name: 'Copy' });
    const els = map.screens[0].slide.elements;
    const obj = els.find((e: { role?: unknown }) => e.role);
    obj.role.actions = [
      { id: 'a', do: 'note', text: 'Hi' },
      { id: 'a', do: 'note', text: 'Bye' },
    ];
    els.push({ ...plain(obj), name: 'Copy' });
    g.statFields.push({ ...g.statFields[0], name: 'Copy' });
    // (An item of a file saved before tokens; the templates make tokens now.)
    g.items = [{ id: 'lamp', name: 'Lamp', stackable: true }];
    g.items.push({ ...plain(g.items[0]), name: 'Copy' });
    const m = migrateGame(plain(g));
    const ids = (list: { id: string }[]) => list.map((x) => x.id);
    const unique = (list: { id: string }[]) => new Set(ids(list)).size === list.length;
    const [r, w] = [m.rounds[1] as unknown as typeof bg, m.worlds![0]];
    const [mapM, elsM] = [w.maps[0], w.maps[0].screens[0].slide.elements];
    // (The items are tokens now, among the stats.)
    expect([r.spaces, mapM.screens, elsM, elsM.find((e) => e.role)!.role!.actions!, m.statFields!].map(unique)).toEqual([true, true, true, true, true]);
    const itemToken = m.statFields!.find((f) => f.name === g.items[0].name)!;
    // The first of each keeps its id (a way to it, a doorway, a shop's stock still find it); the copy is the one changed.
    expect([r.spaces[at].id, mapM.screens[0].id, elsM.find((e) => e.role)!.id, m.statFields![0].id, itemToken.id]).toEqual([
      linked,
      map.screens[0].id,
      obj.id,
      g.statFields[0].id,
      g.items[0].id,
    ]);
    expect(r.spaces[0].next[0]).toBe(linked);
    expect(() => newSession(m)).not.toThrow();
  });

  it('gives a text item without its looks a new text box’s (and an item without a place, one)', () => {
    const g = plain(jeopardyGame());
    const slide = g.rounds[0].categories[0].clues[0].questionSlide;
    slide.elements = [
      { kind: 'text', text: 'Who painted the Mona Lisa?' },
      { ...slide.elements[0], color: 5, x: undefined },
      { id: 'sh', kind: 'shape', shape: 'rect', fill: '#fff' },
    ];
    const els = (migrateGame(g).rounds[0] as BoardRound).categories[0].clues[0].questionSlide.elements;
    const box = newTextEl();
    const [t, t2, sh] = els as unknown as Record<string, unknown>[];
    for (const k of [
      'font',
      'size',
      'weight',
      'italic',
      'underline',
      'uppercase',
      'color',
      'align',
      'vAlign',
      'lineHeight',
      'letterSpacing',
      'autoFit',
      'x',
      'y',
      'w',
      'h',
      'rotation',
      'opacity',
      'zIndex',
    ] as const)
      expect(t[k]).toEqual(box[k]);
    expect(t.id).toBeTruthy();
    expect(t.text).toBe('Who painted the Mona Lisa?');
    // (A shadow is a look a text can do without.)
    expect(t.shadow).toBeUndefined();
    expect(t2.color).toBe('#ffffff');
    expect(t2.x).toBe(box.x);
    expect([sh.x, sh.y, sh.w, sh.h, sh.rotation, sh.opacity, sh.zIndex]).toEqual([0, 0, 100, 100, 0, 1, 0]);
  });

  it('a theme color or font that isn’t one is the preset’s (an optional one goes), CSS text included', () => {
    const g = plain(jeopardyGame());
    g.theme = {
      ...g.theme,
      tile: 123,
      boardFont: null,
      value: { a: 1 },
      scoreBarBg: '#123456; background-image: url(https://example.com/t.png)',
      tileGradient: 'red;x:url(a)',
      clueFont: 5,
      glow: 'url(x)',
      headerLine: '1px solid url(y)',
    };
    const t = migrateGame(plain(g)).theme;
    const classic = presetTheme('classic');
    expect([t.tile, t.boardFont, t.value, t.scoreBarBg, t.glow]).toEqual([classic.tile, classic.boardFont, classic.value, classic.scoreBarBg, classic.glow]);
    expect([t.tileGradient, t.clueFont, t.headerLine]).toEqual([undefined, undefined, undefined]);
    g.theme = 'pastel';
    expect(migrateGame(plain(g)).theme).toEqual({ ...newGame().theme, source: undefined });
    // The clue text's look: a good one survives a load, a bad field of it goes, and one with nothing good goes whole.
    const good = { size: 72, weight: 700, stroke: { color: '#000000', width: 8 }, shadow: null, align: 'left' };
    g.theme = { ...presetTheme('classic'), clueLook: good };
    expect(migrateGame(plain(g)).theme.clueLook).toEqual(good);
    g.theme = { ...presetTheme('classic'), clueLook: { ...good, size: 'big', glow: { color: 'url(x)', blur: 3 }, onclick: 'x' } };
    expect(migrateGame(plain(g)).theme.clueLook).toEqual({ weight: 700, stroke: { color: '#000000', width: 8 }, shadow: null, align: 'left' });
    g.theme = { ...presetTheme('classic'), clueLook: 'big' };
    expect(Object.hasOwn(migrateGame(plain(g)).theme, 'clueLook')).toBe(false);
    g.theme = { ...presetTheme('pastel'), tile: 'nope!' };
    expect(migrateGame(plain(g)).theme.tile).toBe(presetTheme('pastel').tile);
  });

  it('opens what has an obvious fill: stray files, a number for a name, a currency that isn’t text', () => {
    const g = plain(jeopardyGame());
    g.media = [null, { id: 'm', name: 5, mime: 'image/png', size: 1, kind: 'image' }, { name: 'no id' }];
    g.rounds[0].name = 42;
    g.settings.currencySymbol = { s: 1 };
    const m = migrateGame(plain(g));
    expect(m.media.map((f) => [f.id, f.name])).toEqual([['m', 'm']]);
    expect(m.rounds[0].name).toBe('42');
    expect(m.settings.currencySymbol).toBe('$');
    g.media = {};
    expect(migrateGame(plain(g)).media).toEqual([]);
    expect(() => validate(m)).not.toThrow();
  });

  it('opens a game with an RPG round whose world is gone (that round says so)', () => {
    const g = plain(jeopardyGame());
    g.rounds.splice(1, 0, { id: 'r_rpg', name: 'Quest', mode: 'rpg', world: 'nowhere' }, { id: 'r_rpg2', name: 'Quest 2', mode: 'rpg', world: '' });
    const m = migrateGame(g);
    expect(gameProblem(m)).toBeNull();
    expect(validate(m).some((p) => p.text === 'Quest: no world chosen')).toBe(true);
    expect(() => newSession(m)).not.toThrow();
  });
});

describe('buzzer settings', () => {
  it('buzzing from keys is gone: buzzKeys and buzzFrom are dropped, Buzzer mode stays on (phones)', () => {
    const g = jeopardyGame();
    Object.assign(g.settings, { buzzer: true, buzzKeys: 'QPZM', buzzFrom: 'keys', buzzArm: 'host' });
    const m = migrateGame(JSON.parse(JSON.stringify(g)) as Game);
    expect(m.settings.buzzer).toBe(true);
    expect(m.settings.buzzArm).toBe('host');
    expect(m.settings).not.toHaveProperty('buzzKeys');
    expect(m.settings).not.toHaveProperty('buzzFrom');
  });

  it('a sound switched off the old way ("") is in soundsOff now', () => {
    const g = newGame() as Game;
    g.audio = { right: '', wrong: 'm1' };
    const m = migrateGame(JSON.parse(JSON.stringify(g)));
    expect(m.audio).toEqual({ wrong: 'm1' });
    expect(m.soundsOff).toEqual({ right: true });
    expect(migrateGame(JSON.parse(JSON.stringify(newGame()))).soundsOff).toBeUndefined();
  });
});

describe('⚖ Game rules: what can be typed', () => {
  it('a clue countdown is whole seconds, at least 1; blank or 0 is none', () => {
    expect(countdownSeconds('')).toBeNull();
    expect(countdownSeconds('0')).toBeNull();
    expect(countdownSeconds('abc')).toBeNull();
    expect(countdownSeconds('-5')).toBe(1);
    expect(countdownSeconds('0.4')).toBeNull();
    expect(countdownSeconds('0.6')).toBe(1);
    expect(countdownSeconds('12.6')).toBe(13);
    expect(countdownSeconds('30')).toBe(30);
  });

  it("a clue's own countdown: blank is the game's default, 0 is none, else whole seconds of at least 1", () => {
    expect(clueCountdown('')).toBeNull();
    expect(clueCountdown(' ')).toBeNull();
    expect(clueCountdown('0')).toBe(0);
    expect(clueCountdown('0.4')).toBe(0);
    expect(clueCountdown('-5')).toBe(1);
    expect(clueCountdown('7.6')).toBe(8);
    expect(clueCountdown('abc')).toBeNull();
  });

  it("a clue's own value: blank is the row's, else whole points, never below 0", () => {
    expect(clueValueTyped('')).toBeNull();
    expect(clueValueTyped('-300')).toBe(0);
    expect(clueValueTyped('750')).toBe(750);
    expect(clueValueTyped('99.6')).toBe(100);
    expect(clueValueTyped('1e15')).toBe(MAX_TILE_VALUE);
  });

  it('an amount the host types: whole points, within ±MAX_POINTS', () => {
    expect(wholePoints(2.5)).toBe(3);
    expect(wholePoints(-199.4)).toBe(-199);
    expect(wholePoints(1e20)).toBe(MAX_POINTS);
    expect(wholePoints(-1e20)).toBe(-MAX_POINTS);
    expect(wholePoints(null)).toBeNull();
    expect(wholePoints(NaN)).toBeNull();
  });

  it('points typed as text: thousands, a symbol or a word around the number read too', () => {
    expect(typedPoints('1,000')).toBe(1000);
    expect(typedPoints(' $500 ')).toBe(500);
    expect(typedPoints('500 pts')).toBe(500);
    expect(typedPoints('−$200')).toBe(-200);
    expect(typedPoints('$-200')).toBe(-200);
    expect(typedPoints('-1,500.6')).toBe(-1501);
    expect(typedPoints('€1 000')).toBe(1000);
    expect(typedPoints('1e20')).toBe(MAX_POINTS);
    // A dash pasted from a chat is a minus too (not a symbol, which would make it +200).
    expect(typedPoints('–200')).toBe(-200);
    expect(typedPoints('–$200')).toBe(-200);
    expect(typedPoints('—200')).toBe(-200);
    // The plate's own score with a word symbol ending in a period, and a word after the number that starts with K.
    expect(typedPoints('500 pts.')).toBe(500);
    expect(typedPoints('1,200 kr.')).toBe(1200);
    expect(typedPoints('5 kr')).toBe(5);
    expect(typedPoints('500 Kč')).toBe(500);
    // Nothing that reads as a number: null (asked again, not set to something else).
    expect(typedPoints('')).toBeNull();
    expect(typedPoints('abc')).toBeNull();
    expect(typedPoints('$')).toBeNull();
    expect(typedPoints('1.2.3')).toBeNull();
    expect(typedPoints('12abc34')).toBeNull();
    expect(typedPoints('1.5K')).toBeNull();
    expect(typedPoints('2m pts')).toBeNull();
    expect(typedPoints('10 k')).toBeNull();
    expect(typedPoints('1.5 K')).toBeNull();
    expect(typedPoints('12 B')).toBeNull();
  });

  it('a name with nothing to see in it is blank', () => {
    expect(blankName('')).toBe(true);
    expect(blankName('   ')).toBe(true);
    expect(blankName('\u200b\u200e\u2060 ')).toBe(true);
    expect(blankName(' Ann ')).toBe(false);
    expect(blankName('🎉')).toBe(false);
  });

  it('Most players: 1 to 20, never below the players listed', () => {
    expect(mostPlayers(0)).toBe(1);
    expect(mostPlayers(3, 5)).toBe(5);
    expect(mostPlayers(50)).toBe(MAX_PLAYERS);
    expect(mostPlayers(7.4)).toBe(7);
    expect(mostPlayers(undefined)).toBe(8);
    expect(mostPlayers(4, 30)).toBe(MAX_PLAYERS);
  });
});

describe('points with the game’s symbol', () => {
  it('a symbol that is a word goes after the number; $, €, R$ or an emoji goes in front', () => {
    expect(formatPoints(200, 'pts')).toBe('200 pts');
    expect(formatPoints(-300, 'pts')).toBe('−300 pts');
    expect(formatPoints(1000, ' coins ')).toBe('1,000 coins');
    expect(formatPoints(-300, '$')).toBe('−$300');
    expect(formatPoints(1000, '€')).toBe('€1,000');
    expect(formatPoints(50, 'R$')).toBe('R$50');
    expect(formatPoints(7, '🧠')).toBe('🧠7');
    expect(formatPoints(7, '')).toBe('7');
  });

  it('the symbol on its own (the leader’s “$” tag): trimmed, a word as itself, “pts” for none', () => {
    expect(['$', ' € ', 'pts', 'coins', '🧠', '', '  '].map(pointsTag)).toEqual(['$', '€', 'pts', 'coins', '🧠', 'pts', 'pts']);
  });

  it('shortened for a narrow spot: cut down, never rounded up', () => {
    expect(compactPoints(9_999, '$')).toBe('$9,999');
    expect(compactPoints(1_250_000, '$')).toBe('$1.2M');
    expect(compactPoints(999_999_999, '$')).toBe('$999.9M');
    expect(compactPoints(-3_480_000_000, 'pts')).toBe('−3.4B pts');
    // From 1,000, and with no digit after the point (narrower still).
    expect(compactPoints(1_250, '$', 1000)).toBe('$1.2K');
    expect(compactPoints(1_999, '$', 1000, 0)).toBe('$1K');
    expect(compactPoints(999, '$', 1000, 0)).toBe('$999');
  });
});

describe('🤝 partner clues in saved games', () => {
  const plain = (g: unknown) => JSON.parse(JSON.stringify(g));
  const firstClue = (g: Game) => {
    const r = g.rounds[0];
    if (!isBoard(r)) throw new Error('not a board');
    return r.categories[0].clues[0];
  };

  it('leaves a whole partner clue exactly as it is (older games have none, and get none)', () => {
    const g = jeopardyGame();
    const clue = firstClue(g);
    Object.assign(clue, {
      type: 'partner',
      partner: { ...gameRules('help'), includePicker: true, words: { giver: 'Spy' } },
      cards: [{ id: 'c1', ...textSlide('Shrek'), to: 'others' }],
    });
    const once = migrateGame(plain(g));
    expect(JSON.stringify(migrateGame(plain(once)))).toBe(JSON.stringify(once));
    expect(firstClue(once).partner).toEqual(clue.partner);
    const old = migrateGame(plain(jeopardyGame()));
    expect(firstClue(old).partner).toBeUndefined();
    expect(firstClue(old).cards).toBeUndefined();
  });

  it('gives a partner clue saved without rules Describe it’s; drops rules that aren’t rules', () => {
    const g = plain(jeopardyGame());
    g.rounds[0].categories[0].clues[0].type = 'partner';
    g.rounds[0].categories[0].clues[1].partner = 'oops';
    const m = migrateGame(g);
    expect(firstClue(m).partner).toEqual(gameRules('describe'));
    expect((m.rounds[0] as BoardRound).categories[0].clues[1].partner).toBeUndefined();
  });

  it('repairs damaged rules: unknown game and giver, shares out of range or missing, odd switches and words', () => {
    const g = plain(jeopardyGame());
    g.rounds[0].categories[0].clues[0] = {
      ...g.rounds[0].categories[0].clues[0],
      type: 'partner',
      partner: {
        game: 'charades',
        giver: 'nobody',
        got: { giver: 5000, guesser: 'lots' },
        missed: null,
        partnerSafe: 'yes',
        points: 'some',
        words: { giver: '', guesser: 'x'.repeat(40) },
      },
    };
    const p = firstClue(migrateGame(g)).partner!;
    expect(p.game).toBe('custom');
    expect(p.giver).toBe('partner');
    // (A missing share is the game's: Custom's are Describe it's.)
    expect(p.got).toEqual({ giver: 1000, guesser: 50 });
    expect(p.missed).toEqual({ giver: 0, guesser: -50 });
    // A missing partnerSafe means on.
    expect(p.partnerSafe).toBeUndefined();
    expect(p.points).toBeUndefined();
    expect(p.words).toEqual({ guesser: 'x'.repeat(24) });
  });

  it('repairs cards like slides; one going to someone unknown goes to nobody; more than six are kept', () => {
    const g = plain(jeopardyGame());
    const cards = [
      { to: 'giver', background: {}, elements: [{ kind: 'text', text: null }] },
      { id: 'c2', to: 'the audience', elements: 'x' },
      null,
      ...Array.from({ length: 6 }, (_, i) => ({ id: `k${i}`, to: 'both', ...textSlide('') })),
    ];
    Object.assign(g.rounds[0].categories[0].clues[0], { type: 'partner', cards });
    g.rounds[0].categories[0].clues[1].cards = [];
    const m = migrateGame(g);
    const out = firstClue(m).cards!;
    expect(out).toHaveLength(8);
    expect(out.every((c) => typeof c.id === 'string' && c.id)).toBe(true);
    expect((out[0].elements[0] as { text: string }).text).toBe('');
    expect([out[0].to, out[1].to, out[2].to]).toEqual(['giver', 'nobody', 'both']);
    expect([out[1].elements, out[1].background]).toEqual([[], {}]);
    expect((m.rounds[0] as BoardRound).categories[0].clues[1].cards).toBeUndefined();
    expect(validate(m).some((p) => p.text.includes('has 8 cards'))).toBe(true);
  });

  it('keeps a card’s name; one that isn’t text or is blank goes, a long one is cut to 60', () => {
    const g = plain(jeopardyGame());
    const cards = [
      { id: 'c1', name: 'Clue tip', to: 'picker', ...textSlide('a') },
      { id: 'c2', name: 5, to: 'picker', ...textSlide('b') },
      { id: 'c3', name: '  ', to: 'picker', ...textSlide('c') },
      { id: 'c4', name: 'N'.repeat(61), to: 'picker', ...textSlide('d') },
    ];
    g.rounds[0].categories[0].clues[0].cards = cards;
    const out = firstClue(migrateGame(g)).cards!;
    expect(out.map((c) => c.name)).toEqual(['Clue tip', undefined, undefined, 'N'.repeat(60)]);
    expect(['name' in out[1], 'name' in out[2]]).toEqual([false, false]);
  });

  it('gives a tile’s card whose id another of its cards has a new one; a whole list stays as it is', () => {
    const g = plain(jeopardyGame());
    g.rounds[0].categories[0].clues[0].cards = [
      { id: 'c1', name: 'Clue tip', to: 'picker', ...textSlide('a') },
      { id: 'c1', to: 'nobody', ...textSlide('b') },
    ];
    const whole = [{ id: 'w1', name: 'Tip', to: 'others', ...textSlide('w') }];
    const before = plain(whole);
    g.rounds[0].categories[0].clues[1].cards = whole;
    const m = migrateGame(g);
    const ids = firstClue(m).cards!.map((c) => c.id);
    expect(ids[0]).toBe('c1');
    expect(new Set(ids).size).toBe(2);
    const second = (m.rounds[0] as BoardRound).categories[0].clues[1];
    expect(second.cards).toBe(whole);
    expect(second.cards).toEqual(before);
    expect(JSON.stringify(migrateGame(plain(m)))).toBe(JSON.stringify(m));
  });

  it('sends a tile’s card going to someone a tile doesn’t know (“everyone playing” is a Final’s) to nobody', () => {
    const g = plain(jeopardyGame());
    g.rounds[0].categories[0].clues[0].cards = [{ id: 'c1', to: 'playing', ...textSlide('a') }];
    expect(firstClue(migrateGame(g)).cards![0].to).toBe('nobody');
  });

  it('names a tile’s card by its name, or by its place when it has none', () => {
    expect(clueCardName({}, 1)).toBe('Card 2');
    expect(clueCardName({ name: '  ' }, 1)).toBe('Card 2');
    expect(clueCardName({ name: ' Tip ' }, 0)).toBe('Tip');
    expect(clueCardWords({}, 1)).toBe('card 2');
    expect(clueCardWords({}, 1, true)).toBe('Card 2');
    expect(clueCardWords({ name: 'Tip' }, 0)).toBe('card “Tip”');
    expect(clueCardWords({ name: ' Tip ' }, 0, true)).toBe('Card “Tip”');
  });
});

describe('💰 Everyone wagers tiles in saved games', () => {
  const plain = (g: unknown) => JSON.parse(JSON.stringify(g));
  const cluesOf = (g: Game) => (g.rounds[0] as BoardRound).categories[0].clues;

  it('keeps the field on a standard tile, only as true, and puts back the type an older app changed under it', () => {
    const g = plain(jeopardyGame());
    const clues = g.rounds[0].categories[0].clues;
    clues[0].wager = true;
    clues[1].wager = 'yes';
    clues[2].wager = false;
    expect(cluesOf(migrateGame(plain(g))).map((c) => c.wager)).toEqual([true, undefined, undefined, undefined, undefined]);
    expect('wager' in cluesOf(migrateGame(plain(g)))[1]).toBe(false);
    for (const type of ['dailyDouble', 'partner', 'wheel', 'dice', 'DD']) {
      clues[0].type = type;
      expect(cluesOf(migrateGame(plain(g)))[0], type).toMatchObject({ type: 'standard', wager: true });
    }
  });

  it('keeps its cards for everyone playing (also while the tile is Empty), and those for anyone else go to nobody', () => {
    const g = plain(jeopardyGame());
    const clues = g.rounds[0].categories[0].clues;
    const cards = () => ['playing', 'nobody', 'picker', 'others'].map((to, i) => ({ id: newTextEl('').id + i, to, ...textSlide('x') }));
    Object.assign(clues[0], { wager: true, cards: cards() });
    Object.assign(clues[1], { wager: true, empty: true, cards: cards() });
    clues[2].cards = cards();
    const to = cluesOf(migrateGame(g)).map((c) => c.cards?.map((x) => x.to));
    expect(to[0]).toEqual(['playing', 'nobody', 'nobody', 'nobody']);
    expect(to[1]).toEqual(to[0]);
    expect(to[2]).toEqual(['nobody', 'nobody', 'picker', 'others']);
  });

  it('a game with one saved and loaded is the same, so its undo history is kept', () => {
    const g = migrateGame(plain(jeopardyGame()));
    Object.assign(cluesOf(g)[0], { wager: true, everyone: true, cards: [{ id: 'c1', to: 'playing', ...textSlide('x') }] });
    const text = JSON.stringify(g);
    const once = JSON.stringify(migrateGame(JSON.parse(text)));
    expect(JSON.stringify(migrateGame(JSON.parse(once)))).toBe(once);
    expect(migrationKeeps(migrateGame(JSON.parse(text)), text)).toBe(true);
  });
});

describe('📽️ Just slides tiles in saved games', () => {
  const plain = (g: unknown) => JSON.parse(JSON.stringify(g));
  const cluesOf = (g: Game) => (g.rounds[0] as BoardRound).categories[0].clues;

  it('keeps a tile’s “no answer step” and its type, but for a 💰 wager tile’s, which never played by it', () => {
    for (const type of ['standard', 'dailyDouble', 'partner', 'wheel', 'dice'] as const) {
      const g = plain(jeopardyGame());
      const clues = g.rounds[0].categories[0].clues;
      Object.assign(clues[0], { type, noAnswer: true });
      Object.assign(clues[1], { type, noAnswer: 'yes' });
      Object.assign(clues[2], { type, noAnswer: true, wager: true });
      const [kept, junk, wager] = cluesOf(migrateGame(g));
      expect([kept.type, kept.noAnswer, isJustSlides(kept)], type).toEqual([type, true, type === 'standard']);
      expect(['noAnswer' in junk, junk.type], type).toEqual([false, type]);
      expect(['noAnswer' in wager, wager.wager, wager.type], type).toEqual([false, true, 'standard']);
    }
  });
});

describe('🙈 a tile’s hidden value in saved games', () => {
  it('keeps the tick as true, and drops anything else', () => {
    const g = JSON.parse(JSON.stringify(jeopardyGame()));
    const clues = g.rounds[0].categories[0].clues;
    clues[0].hideValue = true;
    clues[1].hideValue = false;
    clues[2].hideValue = 'yes';
    const out = (migrateGame(g).rounds[0] as BoardRound).categories[0].clues;
    expect(out.slice(0, 4).map((c) => ['hideValue' in c, c.hideValue])).toEqual([
      [true, true],
      [false, undefined],
      [false, undefined],
      [false, undefined],
    ]);
  });
});

describe('a Final’s 🤫 cards in saved games', () => {
  const plain = (g: unknown) => JSON.parse(JSON.stringify(g));
  const finalOf = (g: Game) => {
    const r = g.rounds[1];
    if (!isFinal(r)) throw new Error('not a Final');
    return r;
  };

  it('a game with none gains none', () => {
    expect('cards' in finalOf(migrateGame(plain(jeopardyGame())))).toBe(false);
  });

  it('drops cards that aren’t a list, or an empty one; repairs each like a slide, with its own id', () => {
    const g = plain(jeopardyGame());
    g.rounds[1].cards = 'oops';
    expect('cards' in finalOf(migrateGame(plain(g)))).toBe(false);
    g.rounds[1].cards = [];
    expect('cards' in finalOf(migrateGame(plain(g)))).toBe(false);
    g.rounds[1].cards = [
      { to: 'playing', background: {}, elements: [{ kind: 'text', text: null }] },
      null,
      5,
      { id: 'f1', to: 'playing', elements: 'x' },
      { id: 'f1', to: 'nobody', ...textSlide('b') },
    ];
    const out = finalOf(migrateGame(g)).cards!;
    expect(out).toHaveLength(3);
    expect(out.every((c) => typeof c.id === 'string' && c.id)).toBe(true);
    expect(new Set(out.map((c) => c.id)).size).toBe(3);
    expect(out[1].id).toBe('f1');
    expect((out[0].elements[0] as { text: string }).text).toBe('');
    expect([out[1].elements, out[1].background]).toEqual([[], {}]);
  });

  it('keeps “everyone playing” and nobody; a tile’s choices, or anything else, go to nobody', () => {
    const g = plain(jeopardyGame());
    g.rounds[1].cards = ['playing', 'nobody', 'picker', 'giver', 5].map((to, i) => ({ id: `f${i}`, to, ...textSlide('x') }));
    expect(finalOf(migrateGame(g)).cards!.map((c) => c.to)).toEqual(['playing', 'nobody', 'nobody', 'nobody', 'nobody']);
  });

  it('keeps a name; one that isn’t text or is blank goes, a long one is cut to 60', () => {
    const g = plain(jeopardyGame());
    g.rounds[1].cards = ['Leader hint', 5, '  ', 'N'.repeat(61)].map((name, i) => ({ id: `f${i}`, name, to: 'playing', ...textSlide('x') }));
    const out = finalOf(migrateGame(g)).cards!;
    expect(out.map((c) => c.name)).toEqual(['Leader hint', undefined, undefined, 'N'.repeat(60)]);
    expect(['name' in out[1], 'name' in out[2]]).toEqual([false, false]);
  });

  it('leaves a whole list exactly as it is', () => {
    const g = plain(jeopardyGame());
    const whole = [
      { id: 'f1', name: 'Leader hint', to: 'playing', ...textSlide('Hint') },
      { id: 'f2', to: 'nobody', ...textSlide('Side') },
    ];
    const before = plain(whole);
    g.rounds[1].cards = whole;
    const m = migrateGame(g);
    expect(finalOf(m).cards).toBe(whole);
    expect(finalOf(m).cards).toEqual(before);
    expect(JSON.stringify(migrateGame(plain(m)))).toBe(JSON.stringify(m));
  });
});

describe('a Final’s ✍ switch in saved games', () => {
  it('keeps true or false (left out: players type on their phones); anything else goes', () => {
    const g = JSON.parse(JSON.stringify(jeopardyGame()));
    const off = (v: unknown) => {
      g.rounds[1].phoneAnswersOff = v;
      const r = migrateGame(JSON.parse(JSON.stringify(g))).rounds[1];
      if (!isFinal(r)) throw new Error('not a Final');
      return 'phoneAnswersOff' in r ? r.phoneAnswersOff : 'gone';
    };
    expect([off(true), off(false), off('x'), off(1), off(null)]).toEqual([true, false, 'gone', 'gone', 'gone']);
  });
});

describe('a ✍ clue’s multiple choices in saved games', () => {
  const choicesOf = (v: unknown) => {
    const g = JSON.parse(JSON.stringify(jeopardyGame()));
    g.rounds[0].categories[0].clues[0].choices = v;
    return (migrateGame(g).rounds[0] as BoardRound).categories[0].clues[0].choices;
  };

  it('each needs words and an id of its own; ✔ Right on the first marked only; 6 at most; none left, none', () => {
    const c = choicesOf([
      { id: 'a', text: 'Paris', right: true },
      { id: 'a', text: 'Oslo', right: true },
      { text: 'Bern', right: 'yes' },
      { id: 'd', text: 5 },
      'Rome',
      { id: 'e', text: 'x'.repeat(100) },
    ])!;
    expect(c.map((x) => x.text)).toEqual(['Paris', 'Oslo', 'Bern', 'x'.repeat(80)]);
    expect(new Set(c.map((x) => x.id)).size).toBe(4);
    expect(c.map((x) => !!x.right)).toEqual([true, false, false, false]);
    expect(choicesOf(Array.from({ length: 9 }, (_, i) => ({ id: `c${i}`, text: `${i}` })))).toHaveLength(6);
    for (const v of ['Paris', [], [{ id: 'a' }], null]) expect(choicesOf(v)).toBeUndefined();
    // A good list is kept as it is.
    const good = [
      { id: 'a', text: 'Paris' },
      { id: 'b', text: '', right: true },
    ];
    expect(choicesOf(good)).toEqual(good);
  });

  it('a Final’s too', () => {
    const g = JSON.parse(JSON.stringify(jeopardyGame()));
    g.rounds[1].choices = [{ id: 'a', text: 'Paris', right: true }, { id: 'a', text: 'Oslo', right: true }, 'Rome'];
    const c = (migrateGame(g).rounds[1] as FinalRound).choices!;
    expect([c.map((x) => x.text), c[0].id !== c[1].id, c.map((x) => !!x.right)]).toEqual([['Paris', 'Oslo'], true, [true, false]]);
    g.rounds[1].choices = 'Paris';
    expect('choices' in migrateGame(g).rounds[1]).toBe(false);
  });
});

describe('🤫 Cards in saved games', () => {
  const plain = (g: unknown) => JSON.parse(JSON.stringify(g));
  const withCards = (cards: unknown) => migrateGame(plain({ ...jeopardyGame(), cards }));

  it('a new one has an id, its name and one empty words box; one left blank is named by its place', () => {
    const c = newSavedCard('Tip A');
    expect(c.id).toBeTruthy();
    expect(c.name).toBe('Tip A');
    expect(c.elements).toHaveLength(1);
    expect(c.elements[0].kind).toBe('text');
    expect(slideText(c)).toBe('');
    expect(c.until).toBeUndefined();
    expect(newSavedCard('X').id).not.toBe(c.id);
    expect(savedCardName({ name: '  ' }, 1)).toBe('Untitled card 2');
    expect(savedCardName({ name: ' Tip A ' }, 1)).toBe('Tip A');
  });

  it('leaves a whole list exactly as it is (and a game without any gets none)', () => {
    const g = plain(jeopardyGame());
    g.cards = [
      { id: 'sc1', name: 'Wild card', until: 'host', ...textSlide('Wild') },
      { id: 'sc2', name: '', ...textSlide('') },
    ];
    const before = plain(g.cards);
    const m = migrateGame(g);
    expect(m.cards).toBe(g.cards);
    expect(m.cards).toEqual(before);
    const once = migrateGame(plain(m));
    expect(JSON.stringify(migrateGame(plain(once)))).toBe(JSON.stringify(once));
    expect('cards' in migrateGame(plain(jeopardyGame()))).toBe(false);
  });

  it('drops a list that isn’t one, and anything in it that isn’t a card; an emptied list goes', () => {
    expect('cards' in withCards('lots')).toBe(false);
    expect('cards' in withCards([])).toBe(false);
    expect('cards' in withCards([null, 3, 'x'])).toBe(false);
    const m = withCards([null, { id: 'sc1', name: 'Tip A', ...textSlide('Hi') }, 'x']);
    expect(m.cards!.map((c) => c.id)).toEqual(['sc1']);
  });

  it('repairs each card: an id, a name of at most 60 characters, what a slide needs, and an until it knows', () => {
    const m = withCards([
      { name: 'No id', ...textSlide('a') },
      { id: 'sc2', name: 42, elements: 'x' },
      { id: 'sc3', name: 'N'.repeat(80), background: null, elements: [{ kind: 'text', text: null }] },
      { id: 'sc4', name: 'Round', until: 'round', ...textSlide('b') },
      { id: 'sc5', name: 'Five', until: 5, ...textSlide('c') },
      { id: 'sc6', name: 'Host', until: 'host', ...textSlide('d') },
    ]);
    const cards = m.cards as SavedCard[];
    expect(cards).toHaveLength(6);
    expect(typeof cards[0].id === 'string' && cards[0].id).toBeTruthy();
    expect(cards[1].name).toBe('');
    expect([cards[1].elements, cards[1].background]).toEqual([[], {}]);
    expect(cards[2].name).toBe('N'.repeat(60));
    expect(cards[2].background).toEqual({});
    expect((cards[2].elements[0] as { text: string }).text).toBe('');
    expect(cards[2].elements[0].id).toBeTruthy();
    expect(['until' in cards[3], 'until' in cards[4], cards[5].until]).toEqual([false, false, 'host']);
    expect(gameProblem(m)).toBeNull();
    expect(() => validate(m)).not.toThrow();
  });

  it('gives a card whose id another has already a new one (the first keeps it): each is sent by its own', () => {
    const m = withCards([
      { id: 'sc_wild', name: 'Wild card', ...textSlide('Wild') },
      { id: 'sc_wild', name: 'Tip A', ...textSlide('Tip') },
      { id: 'sc_wild', name: 'Tip B', ...textSlide('Tip B') },
    ]);
    const ids = m.cards!.map((c) => c.id);
    expect(ids[0]).toBe('sc_wild');
    expect(new Set(ids).size).toBe(3);
    expect(m.cards!.map((c) => [c.name, slideText(c)])).toEqual([
      ['Wild card', 'Wild'],
      ['Tip A', 'Tip'],
      ['Tip B', 'Tip B'],
    ]);
    expect(JSON.stringify(migrateGame(plain(m)))).toBe(JSON.stringify(m));
  });
});

describe('🗜 copies for phones in saved games', () => {
  const plain = (g: unknown) => JSON.parse(JSON.stringify(g));
  const withMedia = (media: unknown[]) => migrateGame(plain({ ...jeopardyGame(), media }));
  const gif = { id: 'g', name: 'dance.gif', mime: 'image/gif', size: 9, kind: 'image' };
  const copy = (id: string, of: unknown, more = {}) => ({ id, name: `${id}.webm`, mime: 'video/webm', size: 1, kind: 'video', phoneCopy: { of }, ...more });

  it('keeps one copy a file, of a file in the game that isn’t a copy itself; any other goes', () => {
    const m = withMedia([
      gif,
      copy('c1', 'g'),
      copy('c2', 'g'),
      copy('c3', 'gone'),
      copy('c4', 'c1'),
      copy('c5', 42),
      copy('c6', 'g', { phoneCopy: 'x' }),
      copy('c7', 'c7'),
    ]);
    expect(m.media.map((x) => x.id)).toEqual(['g', 'c1']);
    expect(gameProblem(m)).toBeNull();
    // (One with the link of a file isn't a stored copy.)
    expect(withMedia([gif, copy('c1', 'g', { url: 'https://x.test/a.webm' })]).media.map((x) => x.id)).toEqual(['g']);
    expect(JSON.stringify(migrateGame(plain(m)))).toBe(JSON.stringify(m));
  });
});

describe('golden saved games (Forge Phase 1: every new field is optional)', () => {
  const load = (file: object) => JSON.parse(JSON.stringify(migrateGame(JSON.parse(JSON.stringify(file)) as Game)));
  /**
   * What a golden game loaded as, changed as the rules' consolidation changes it (and nothing else): "Player who gets
   * points picks next" became ⚖ Who picks next (on, the default, is left out; off is the pick staying put), and a Final's
   * "players at 0 or less can play it" became its own rule (ticked: as ⚖ Game rules say, left out; unticked: sit it out).
   */
  function consolidated<T extends { settings: object; rounds: object[] }>(loaded: T): T {
    const g = JSON.parse(JSON.stringify(loaded)) as { settings: Record<string, unknown>; rounds: Record<string, unknown>[] };
    if (g.settings.pickerFollowsAward === false) g.settings.picker = 'stay';
    delete g.settings.pickerFollowsAward;
    for (const r of g.rounds) {
      if (r.mode !== 'final') continue;
      if (r.allowNonPositive === false) r.nonPositive = 'sit';
      delete r.allowNonPositive;
    }
    return g as unknown as T;
  }

  it('an older game loads exactly as it did before (no new settings, no settings.stream); a stat with no "where it shows" is host only', () => {
    expect(load(OLD_GAME_FILE)).toStrictEqual(consolidated(OLD_GAME_LOADED));
    // (And loading what it loads as changes nothing.)
    expect(load(consolidated(OLD_GAME_LOADED))).toStrictEqual(consolidated(OLD_GAME_LOADED));
    expect(load(OLD_GAME_LOADED)).toStrictEqual(consolidated(OLD_GAME_LOADED));
  });

  it('a version-1 game loads exactly as it did before', () => {
    expect(load(V1_GAME_FILE)).toStrictEqual(consolidated(V1_GAME_LOADED));
  });

  it('an older game with the picker not following the award keeps it so (no round says who picks)', () => {
    const file = { ...OLD_GAME_FILE, settings: { ...OLD_GAME_FILE.settings, pickerFollowsAward: false } };
    const g = load(file);
    expect(g).toStrictEqual(consolidated({ ...OLD_GAME_LOADED, settings: { ...OLD_GAME_LOADED.settings, pickerFollowsAward: false } }));
    expect(g.settings.picker).toBe('stay');
    expect(g.rounds.some((r: object) => 'picker' in r)).toBe(false);
  });

  it('a version-1 Final goes by ⚖ Game rules for players at 0 or less, whatever its old game setting said (as it played)', () => {
    const file = { ...V1_GAME_FILE, settings: { ...V1_GAME_FILE.settings, finalAllowNonPositive: false } };
    const g = load(file);
    expect(g.rounds.filter((r: { mode: string }) => r.mode === 'final').map((r: object) => 'nonPositive' in r || 'allowNonPositive' in r)).toEqual([false]);
  });

  it('an older Final whose players at 0 or less sat it out still sits them out, by its own rule', () => {
    const file = JSON.parse(JSON.stringify(OLD_GAME_FILE));
    for (const r of file.rounds) if (r.mode === 'final') r.allowNonPositive = false;
    const g = load(file);
    expect(g.rounds.filter((r: { mode: string }) => r.mode === 'final').map((r: object) => [(r as FinalRound).nonPositive, 'allowNonPositive' in r])).toEqual([
      ['sit', false],
    ]);
  });
});

describe('Forge Phase 1 settings and round rules in saved games', () => {
  const plain = (g: unknown) => JSON.parse(JSON.stringify(g));
  /** The golden old game with these settings and these fields on every round. */
  function withRules(settings: Record<string, unknown>, rules: Record<string, unknown> = {}): Game {
    // (Saved after one plates model: these are about the rules, not about the stats strip's rounds, F7's own tests.)
    const g = { ...plain(OLD_GAME_FILE), platesVersion: PLATES_VERSION };
    Object.assign(g.settings, settings);
    for (const r of g.rounds) Object.assign(r, rules);
    return migrateGame(g);
  }
  const ruleFields = (g: Game) =>
    g.rounds.map((r) =>
      Object.fromEntries(['missesFree', 'nonPositive', 'placement', 'headline', 'plates', 'picker'].filter((k) => k in r).map((k) => [k, (r as never)[k]])),
    );

  it('a new game shows the question on the answer slide; an older game, and one saved with it off, do not', () => {
    expect(newGame().settings.stream).toEqual({ questionOnAnswer: true });
    expect(migrateGame(plain(newGame())).settings.stream).toEqual({ questionOnAnswer: true });
    expect('stream' in migrateGame(plain(OLD_GAME_FILE)).settings).toBe(false);
    const off = plain(newGame());
    off.settings.stream.questionOnAnswer = false;
    expect('stream' in migrateGame(off).settings).toBe(false);
    // (Another stream setting stays; only a true questionOnAnswer is kept.)
    expect(withRules({ stream: { clueCaption: true, questionOnAnswer: 'yes' } }).settings.stream).toEqual({ clueCaption: true });
    expect(withRules({ stream: { clueCaption: true } }).settings.stream).toEqual({ clueCaption: true });
    expect('stream' in withRules({ stream: 'junk' }).settings).toBe(false);
  });

  it('a new game’s passes are final; an older game, and one saved with anything but true, take them back', () => {
    expect(newGame().settings.passFinal).toBe(true);
    expect(migrateGame(plain(newGame())).settings.passFinal).toBe(true);
    expect('passFinal' in migrateGame(plain(OLD_GAME_FILE)).settings).toBe(false);
    const without = plain(newGame());
    delete without.settings.passFinal;
    expect('passFinal' in migrateGame(without).settings).toBe(false);
    for (const v of [false, 1, 'yes']) expect('passFinal' in withRules({ passFinal: v }).settings).toBe(false);
    expect(withRules({ passFinal: true }).settings.passFinal).toBe(true);
  });

  it('the test game (a classic Jeopardy game) has no question on the answer slide, and passes taken back, as before', () => {
    expect(jeopardyGame().settings.stream).toBeUndefined();
    expect(jeopardyGame().settings.passFinal).toBeUndefined();
  });

  it('keeps the game rules it knows; anything else goes', () => {
    const ok = withRules({ missesFree: true, finalClassic: true, plates: 'none', placement: [5, 3, 2, 1, 0] });
    expect([ok.settings.missesFree, ok.settings.finalClassic, ok.settings.plates, ok.settings.placement]).toEqual([true, true, 'none', [5, 3, 2, 1, 0]]);
    // (Items held only is each token's own tick now: see the tokens' tests.)
    expect('plates' in withRules({ plates: 'items' }).settings).toBe(false);
    const junk = withRules({ missesFree: false, finalClassic: 'yes', plates: 'all', placement: 'abc' });
    for (const k of ['missesFree', 'finalClassic', 'plates', 'placement']) expect(k in junk.settings).toBe(false);
  });

  it('a placement table is whole points from 0 to MAX_POINTS, at most one per player the app can have', () => {
    const table = (placement: unknown) => withRules({ placement }).settings.placement;
    expect(table([10, 6, 3, 1])).toEqual([10, 6, 3, 1]);
    expect(table([0])).toEqual([0]);
    expect(table(Array.from({ length: MAX_PLAYERS + 5 }, (_, i) => 100 - i))).toHaveLength(MAX_PLAYERS);
    // (One bad place and the table goes whole: a table with a gap would pay the wrong places.)
    for (const bad of [[], [5, -1], [5, 2.5], [5, '3'], [5, null], [MAX_POINTS + 1], {}]) expect(table(bad)).toBeUndefined();
  });

  it('round rules: each round keeps the ones its mode has; a value it does not know goes', () => {
    const g = withRules({}, { missesFree: false, nonPositive: 'play', placement: [3, 2, 1], headline: 'f1', picker: 'seat' });
    // Board, slides, RPG, board game, Final.
    expect(ruleFields(g)).toEqual([
      { missesFree: false, placement: [3, 2, 1], headline: 'f1', picker: 'seat' },
      { placement: [3, 2, 1], headline: 'f1' },
      { missesFree: false, placement: [3, 2, 1], headline: 'f1' },
      { missesFree: false, placement: [3, 2, 1], headline: 'f1' },
      { missesFree: false, nonPositive: 'play' },
    ]);
    for (const picker of ['award', 'stay', 'seat', 'alternate']) expect(ruleFields(withRules({}, { picker }))[0]).toEqual({ picker });
    for (const nonPositive of ['play', 'sit']) expect(ruleFields(withRules({}, { nonPositive }))[4]).toEqual({ nonPositive });
    const junk = withRules({}, { missesFree: 'no', nonPositive: 'maybe', placement: [1, -1], headline: 7, picker: 'random' });
    expect(ruleFields(junk)).toEqual([{}, {}, {}, {}, {}]);
    // (A headline naming a counter that is gone stays: the checklist says so.)
    expect(ruleFields(withRules({}, { headline: 'gone' }))[0]).toEqual({ headline: 'gone' });
  });

  it('a round’s plates: nothing but the score or a list of ids, kept by a board, an RPG, a board game and a Final', () => {
    // Board, slides, RPG, board game, Final: a slides round has no plates of its own.
    expect(ruleFields(withRules({}, { plates: 'none' }))).toEqual([{ plates: 'none' }, {}, { plates: 'none' }, { plates: 'none' }, { plates: 'none' }]);
    expect(ruleFields(withRules({}, { plates: ['a', 'gone'] }))[0]).toEqual({ plates: ['a', 'gone'] });
    // (An empty list stays empty: none picked, which isn't 'none'.)
    expect(ruleFields(withRules({}, { plates: [] }))[0]).toEqual({ plates: [] });
    for (const bad of ['all', 7, {}, ['a', 'a'], ['a', ''], ['a', 3], [null]]) expect(ruleFields(withRules({}, { plates: bad }))[0]).toEqual({});
    const long = Array.from({ length: MAX_ROUND_PLATES + 6 }, (_, i) => `f${i}`);
    expect((ruleFields(withRules({}, { plates: long }))[0] as unknown as { plates: string[] }).plates).toEqual(long.slice(0, MAX_ROUND_PLATES));
  });

  it('a game written with every new field loads as written', () => {
    const g = withRules(
      { missesFree: true, finalClassic: true, plates: 'none', placement: [4, 3, 2, 1], picker: 'alternate', stream: { questionOnAnswer: true } },
      { missesFree: true },
    );
    expect(migrateGame(plain(g))).toEqual(g);
  });
});

describe('Forge Phase 1 counters, items, covers and sounds in saved games', () => {
  const plain = (g: unknown) => JSON.parse(JSON.stringify(g));
  /** The golden old game with these fields on its first stat (Gold, a number on the stats strip). */
  function statWith(fields: Record<string, unknown>, type = 'number'): Record<string, unknown> {
    const g = plain(OLD_GAME_FILE);
    Object.assign(g.statFields[0], { type }, fields);
    return migrateGame(g).statFields![0] as unknown as Record<string, unknown>;
  }
  const pick = (o: Record<string, unknown>, keys: string[]) => Object.fromEntries(keys.filter((k) => k in o).map((k) => [k, o[k]]));
  const NEW = ['owner', 'opponent', 'neverDown', 'onPlates'];

  it('a stat’s "where it shows" is one the app knows; none, or another, is host only (never shown by mistake)', () => {
    for (const audience of ['sheet', 'holder', 'hidden']) expect(statWith({ audience }).audience).toBe(audience);
    // (The stats strip's own choice is Everyone now: one plates model.)
    expect(statWith({ audience: 'hud' }).audience).toBe('sheet');
    for (const audience of [undefined, null, 'everyone', 1, true]) expect(statWith({ audience }).audience).toBe('hidden');
  });

  it("a counter's owner, opponent, floor and plates: kept as written, anything else goes", () => {
    const ok = { owner: 'opponent', opponent: 'The Boss', neverDown: true, onPlates: true };
    expect(pick(statWith(ok), NEW)).toEqual(ok);
    expect(pick(statWith({ owner: 'game' }), NEW)).toEqual({ owner: 'game' });
    expect(pick(statWith({ owner: 'team', opponent: 7, neverDown: 'yes', onPlates: false }), NEW)).toEqual({});
    expect(pick(statWith({ opponent: '  ' }), NEW)).toEqual({});
  });

  it('never goes down is for numbers; on the plates is for any kind (words go on the cards), never for a host-only stat', () => {
    expect(pick(statWith({ neverDown: true, onPlates: true }, 'text'), NEW)).toEqual({ onPlates: true });
    expect(pick(statWith({ neverDown: true, onPlates: true }, 'checkbox'), NEW)).toEqual({ onPlates: true });
    expect(pick(statWith({ neverDown: true, onPlates: true }, 'tags'), NEW)).toEqual({ onPlates: true });
    expect(pick(statWith({ onPlates: true, audience: 'hidden' }), NEW)).toEqual({});
    // (A stat whose "where it shows" was broken is host only, so it isn't on the plates either.)
    expect(pick(statWith({ onPlates: true, audience: 'nowhere' }), NEW)).toEqual({});
    expect(pick(statWith({ onPlates: true, audience: 'sheet' }), NEW)).toEqual({ onPlates: true });
  });

  it('a number on the stats strip, saved before one plates model, shows to everyone and stays off a board’s plates', () => {
    const f = statWith({ audience: 'hud' });
    expect(f.onPlates).toBeUndefined();
    expect(statShows(f as unknown as StatField)).toBe('sheet');
    expect(statShows(statWith({ audience: 'sheet' }) as unknown as StatField)).toBe('sheet');
    // (Words on the strip were on the cards only: ticked now, as the thin plates have no room for them.)
    expect(statShows(statWith({ audience: 'hud' }, 'text') as unknown as StatField)).toBe('plates');
  });

  it('a cover is 🏅 ranked when uncovered only when it says true', () => {
    const cover = (ranked: unknown) => {
      const g = plain(OLD_GAME_FILE);
      g.rounds[1].questionSlide.elements[0].cover.ranked = ranked;
      return migrateGame(g).rounds[1] as unknown as { questionSlide: { elements: { cover: Record<string, unknown> }[] } };
    };
    expect(cover(true).questionSlide.elements[0].cover).toEqual({ look: 'card', label: 'Open me', ranked: true });
    for (const v of [false, 'yes', 1]) expect(cover(v).questionSlide.elements[0].cover).toEqual({ look: 'card', label: 'Open me' });
  });

  it("a sound button's built-in cue is one the app has; an unknown one goes (the button and its file stay)", () => {
    const g = plain(OLD_GAME_FILE);
    const space = g.rounds[3].spaces[0];
    space.onLand[0].cue = 'right';
    g.wheels[0].segments[0].actions[0].cue = 'nope';
    g.items[0].onUse[0].cue = 'winner';
    g.worlds[0].maps[0].screens[0].slide.elements[0].role.actions[0].cue = 7;
    g.dice = [
      {
        id: 'd1',
        name: 'D',
        showTotal: true,
        dice: [{ id: 'die', sides: 1, count: 1, customFaces: [{ label: '1', actions: [{ id: 'a5', do: 'sound', media: 'm1', cue: 'toString' }] }] }],
        totalOutcomes: [{ id: 't1', min: 1, max: 1, outcome: { label: 'x', actions: [{ id: 'a6', do: 'sound', media: 'm1', cue: 'coin' }] } }],
      },
    ];
    const m = migrateGame(g);
    const cues = allActions(m).map((a) => (a.do === 'sound' ? [a.id, a.media, a.cue] : []));
    expect(cues).toEqual([
      ['a4', 'm1', undefined],
      ['a3', 'm1', 'winner'],
      ['a2', 'm1', undefined],
      ['a5', 'm1', undefined],
      ['a6', 'm1', 'coin'],
      ['a1', 'm1', 'right'],
    ]);
  });

  it('every cue the app has can be a sound button’s', () => {
    for (const [key] of CUES) {
      const g = plain(OLD_GAME_FILE);
      g.items[0].onUse[0].cue = key;
      expect((migrateGame(g).statFields!.find((f) => f.id === 'i1')!.onUse![0] as { cue?: string }).cue).toBe(key);
    }
  });
});

describe('Forge Phase 1: a shop never charges a game or opponent counter', () => {
  it('a saved shop charging one charges what it charged then (its first currency, else points), pinned', () => {
    const g = newGame();
    const stats: Record<string, unknown>[] = [
      { id: 'pot', name: 'Pot', type: 'number', audience: 'hud', currency: true, owner: 'game' },
      { id: 'gold', name: 'Gold', type: 'number', audience: 'hud', currency: true },
    ];
    g.statFields = stats as unknown as StatField[];
    g.shops = [
      { id: 's1', name: 'Pot shop', currency: 'pot', stock: [] },
      { id: 's2', name: 'Gold shop', currency: 'gold', stock: [] },
    ];
    const loaded = migrateGame(JSON.parse(JSON.stringify(g)));
    expect(loaded.shops!.map((s) => s.currency)).toEqual(['gold', 'gold']);
    // (The currency ticks go: a shop says what it charges.)
    expect(loaded.statFields).toEqual(stats.map(({ currency: _c, ...f }) => ({ ...f, audience: 'sheet' })));
  });
});

describe('Tokens: games and shows saved before them (items and currency ticks)', () => {
  /* eslint-disable @typescript-eslint/no-explicit-any */
  const plain = (g: unknown) => JSON.parse(JSON.stringify(g));
  /**
   * A game as the app saved it before tokens: counters (Tickets on the plates, Gold ticked "Spent in shops", a game Pot
   * ticked too), items (a stack of potions, a helmet worn on the head, a secret ring, and a hand-made one with the
   * Tickets counter's id), shops, gold piles and buttons that give or take items everywhere buttons go.
   */
  function legacyGame(settings: Record<string, unknown> = {}): any {
    const g = plain(OLD_GAME_FILE);
    Object.assign(g.settings, settings);
    g.statFields = [
      { id: 'tix', name: 'Tickets', type: 'number', start: 0, symbol: '🎟', audience: 'hud', onPlates: true },
      { id: 'gold', name: 'Gold', type: 'number', start: 10, min: 0, currency: true, symbol: '🪙', audience: 'hud' },
      { id: 'pot', name: 'Pot', type: 'number', start: 0, owner: 'game', audience: 'hud', currency: true },
    ];
    g.items = [
      {
        id: 'potion',
        name: 'Potion',
        stackable: true,
        price: 5,
        icon: 'm1',
        description: 'Heals you',
        hostNotes: 'Tastes odd',
        onUse: [
          { id: 'u1', do: 'stat', field: 'tix', op: 'add', amount: 1 },
          { id: 'u2', do: 'item', item: 'tix', qty: 2, op: 'take' },
        ],
      },
      { id: 'helmet', name: 'Helmet', stackable: false, price: 20, wearable: { slot: 'head' } },
      { id: 'ring', name: 'Cursed ring', stackable: false, secret: true },
      // (Hand-made: the Tickets counter's id.)
      { id: 'tix', name: 'Ticket stub', stackable: true },
    ];
    g.shops = [
      {
        id: 's1',
        name: 'Village',
        stock: [
          { item: 'potion', qty: 3 },
          { item: 'tix', qty: null },
        ],
      },
      { id: 's2', name: 'Pot shop', currency: 'pot', stock: [] },
      { id: 's3', name: 'Points shop', currency: 'score', stock: [] },
    ];
    const els = g.worlds[0].maps[0].screens[0].slide.elements;
    const obj = (id: string, role: object) => ({ ...plain(els[0]), id, role });
    els.push(
      obj('o_gold', { class: 'currency', field: 'gold', amount: 30 }),
      obj('o_coins', { class: 'currency', amount: 5 }),
      obj('o_lost', { class: 'currency', field: 'gone', amount: 2 }),
      obj('o_stub', { class: 'item', item: 'tix', qty: 1 }),
      obj('o_chest', {
        class: 'interactable',
        actions: [
          { id: 'x1', do: 'item', item: 'helmet', qty: 1, op: 'give' },
          { id: 'x2', do: 'item', item: 'tix', qty: 2, op: 'take', who: 'picker' },
        ],
      }),
    );
    g.wheels[0].segments[0].actions.push({ id: 'x3', do: 'item', item: 'potion', qty: 1, op: 'give', who: 'ask' });
    g.rounds[3].spaces[0].onLand.push({ id: 'x4', do: 'item', item: 'ring', qty: 1, op: 'take' });
    g.rounds[0].rowOnRight = [[{ id: 'x5', do: 'item', item: 'potion', qty: 2, op: 'give' }], null];
    g.rounds[0].categories[0].clues[0].onRight = [
      { id: 'x6', do: 'item', item: 'tix', qty: 1, op: 'give' },
      { id: 'x7', do: 'stat', field: 'tix', op: 'add', amount: 1 },
    ];
    return g;
  }
  const field = (g: Game, id: string) => g.statFields!.find((f) => f.id === id)!;
  const role = (g: Game, id: string) => g.worlds![0].maps[0].screens[0].slide.elements.find((e) => e.id === id)!.role;
  const noTicks = (g: any) => {
    for (const f of g.statFields) delete f.currency;
    return g;
  };

  it('a wheel or dice left open in a show saved before tokens: its buttons give tokens, with the game’s new ids', () => {
    const m = migrateGame(legacyGame());
    const give = (item: string) => ({ id: `g_${item}`, do: 'item', item, op: 'give', qty: 2 });
    const wheel: any = {
      kind: 'wheel',
      segments: [{ id: 's', label: 'Stub', actions: [give('tix')] }],
      pool: [{ id: 's', label: 'Stub', actions: [give('tix')] }],
      extra: [{ segments: [{ id: 'e', label: 'Potion', actions: [give('potion')] }] }],
    };
    migrateOverlay(wheel, m);
    expect(wheel.segments[0].actions[0]).toMatchObject({ do: 'stat', field: 'tix_item', op: 'add', amount: 2 });
    expect(wheel.pool[0].actions[0]).toMatchObject({ do: 'stat', field: 'tix_item' });
    expect(wheel.extra[0].segments[0].actions[0]).toMatchObject({ do: 'stat', field: 'potion', amount: 2 });
    const dice: any = {
      kind: 'dice',
      preset: { dice: [{ customFaces: [{ label: '1', actions: [give('tix')] }] }], totalOutcomes: [{ outcome: { label: 'x', actions: [give('ring')] } }] },
      // (Rolled already: its own copies of the face and the total.)
      roll: { dice: [{ sides: 6, value: 1, face: { label: '1', actions: [give('tix')] } }], total: 1, totalOutcome: { label: 'x', actions: [give('tix')] } },
    };
    migrateOverlay(dice, m);
    expect(dice.preset.dice[0].customFaces[0].actions[0]).toMatchObject({ do: 'stat', field: 'tix_item' });
    expect(dice.preset.totalOutcomes[0].outcome.actions[0]).toMatchObject({ do: 'stat', field: 'ring' });
    expect(dice.roll.dice[0].face.actions[0]).toMatchObject({ do: 'stat', field: 'tix_item' });
    expect(dice.roll.totalOutcome.actions[0]).toMatchObject({ do: 'stat', field: 'tix_item' });
    // (Already put right: unchanged.)
    const again = JSON.stringify(wheel);
    migrateOverlay(wheel, m);
    expect(JSON.stringify(wheel)).toBe(again);
  });

  it('each item is a token with its id, after the counters: on the sheet and the plates, a secret one host only', () => {
    const m = migrateGame(legacyGame());
    expect(m.items).toBeUndefined();
    expect(m.tokensVersion).toBe(1);
    // (The hand-made item with the counter's id gets one of its own.)
    expect(m.statFields!.map((f) => f.id)).toEqual(['tix', 'gold', 'pot', 'potion', 'helmet', 'ring', 'tix_item']);
    expect(m.statFields!.some((f) => 'currency' in f)).toBe(false);
    expect(field(m, 'potion')).toEqual({
      id: 'potion',
      name: 'Potion',
      type: 'number',
      start: 0,
      min: 0,
      audience: 'sheet',
      onPlates: true,
      spendCost: 1,
      price: 5,
      icon: 'm1',
      description: 'Heals you',
      hostNotes: 'Tastes odd',
      onUse: [
        { id: 'u1', do: 'stat', field: 'tix', op: 'add', amount: 1 },
        { id: 'u2', do: 'stat', field: 'tix_item', op: 'add', amount: -2 },
      ],
    });
    // Worn gear is kept when used (spending one costs none).
    expect(field(m, 'helmet')).toEqual({
      id: 'helmet',
      name: 'Helmet',
      type: 'number',
      start: 0,
      min: 0,
      audience: 'sheet',
      onPlates: true,
      spendCost: 0,
      price: 20,
      wearable: { slot: 'head' },
    });
    expect(field(m, 'ring')).toEqual({ id: 'ring', name: 'Cursed ring', type: 'number', start: 0, min: 0, audience: 'hidden', spendCost: 1 });
    expect(field(m, 'tix_item').name).toBe('Ticket stub');
  });

  it('a shop charges what it charged then, pinned (its own currency, else the first ticked, else points)', () => {
    const m = migrateGame(legacyGame());
    expect(m.shops!.map((s) => [s.id, s.currency, s.stock.map((x) => x.item)])).toEqual([
      ['s1', 'gold', ['potion', 'tix_item']],
      ['s2', 'gold', []],
      ['s3', 'score', []],
    ]);
    // With nothing ticked: points (a game or opponent token never), and one naming a token that's gone keeps it (the
    // checklist says so; it charges points).
    const g = noTicks(legacyGame());
    g.shops.push({ id: 's4', name: 'Gone', currency: 'gone', stock: [] });
    expect(migrateGame(g).shops!.map((s) => s.currency)).toEqual(['score', 'score', 'score', 'gone']);
  });

  it('every button that gave or took an item gives or takes the token', () => {
    const m = migrateGame(legacyGame());
    const acts = Object.fromEntries(allActions(m).map((a) => [a.id, a]));
    expect(allActions(m).some((a) => (a.do as string) === 'item')).toBe(false);
    expect([acts.x1, acts.x2, acts.x3, acts.x4, acts.x5, acts.x6, acts.x7]).toEqual([
      { id: 'x1', do: 'stat', field: 'helmet', op: 'add', amount: 1 },
      { id: 'x2', do: 'stat', field: 'tix_item', op: 'add', amount: -2, who: 'picker' },
      { id: 'x3', do: 'stat', field: 'potion', op: 'add', amount: 1, who: 'ask' },
      { id: 'x4', do: 'stat', field: 'ring', op: 'add', amount: -1 },
      { id: 'x5', do: 'stat', field: 'potion', op: 'add', amount: 2 },
      { id: 'x6', do: 'stat', field: 'tix_item', op: 'add', amount: 1 },
      { id: 'x7', do: 'stat', field: 'tix', op: 'add', amount: 1 },
    ]);
  });

  it('a gold pile is a pile of the token it gave (the first ticked when it named none or one gone); with none, it gives nothing', () => {
    const m = migrateGame(legacyGame());
    expect(role(m, 'o_gold')).toEqual({ class: 'item', item: 'gold', qty: 30 });
    expect(role(m, 'o_coins')).toEqual({ class: 'item', item: 'gold', qty: 5 });
    expect(role(m, 'o_lost')).toEqual({ class: 'item', item: 'gold', qty: 2 });
    expect(role(m, 'o_stub')).toEqual({ class: 'item', item: 'tix_item', qty: 1 });
    const bare = migrateGame(noTicks(legacyGame()));
    expect(role(bare, 'o_gold')).toEqual({ class: 'item', item: 'gold', qty: 30 });
    // (Never a pile with no token: that would make one up, named after the object.)
    expect(role(bare, 'o_coins')).toEqual({ class: 'item', qty: 5, nothing: true });
    expect(role(bare, 'o_lost')).toEqual({ class: 'item', qty: 2, nothing: true });
  });

  it('the plates look as they did: items held only leaves the counters off; the ticks stay put when loaded again', () => {
    const onPlates = (g: Game) => g.statFields!.filter((f) => f.onPlates).map((f) => f.id);
    const items = migrateGame(legacyGame({ plates: 'items' }));
    expect('plates' in items.settings).toBe(false);
    expect(onPlates(items)).toEqual(['potion', 'helmet', 'tix_item']);
    const both = migrateGame(legacyGame());
    expect(onPlates(both)).toEqual(['tix', 'potion', 'helmet', 'tix_item']);
    const none = migrateGame(legacyGame({ plates: 'none' }));
    expect(none.settings.plates).toBe('none');
    expect(onPlates(none)).toEqual(['tix', 'potion', 'helmet', 'tix_item']);
    for (const g of [items, both, none]) expect(JSON.stringify(migrateGame(plain(g)))).toBe(JSON.stringify(g));
    // (Items held only with no items and nothing ticked: its counters stay off the plates.)
    const bare = noTicks(plain(OLD_GAME_FILE));
    delete bare.items;
    bare.statFields[0].onPlates = true;
    bare.settings.plates = 'items';
    expect(onPlates(migrateGame(bare))).toEqual([]);
  });

  it('loading it again changes nothing', () => {
    for (const file of [legacyGame(), noTicks(legacyGame()), legacyGame({ plates: 'items' })]) {
      const once = migrateGame(file);
      expect(JSON.stringify(migrateGame(plain(once)))).toBe(JSON.stringify(once));
    }
  });

  it('a game or opponent token is never worn, spent, sold, one of a kind or only its holder’s; a stat has no token fields', () => {
    const g = plain(newGame());
    g.statFields = [
      {
        id: 'boss',
        name: 'Boss HP',
        type: 'number',
        audience: 'holder',
        owner: 'opponent',
        opponent: 'The Boss',
        onPlates: true,
        wearable: { slot: 'head' },
        onUse: [{ id: 'a', do: 'note', text: 'x' }],
        spendCost: 0,
        unique: true,
        price: 3,
        icon: 'm1',
        description: 'Big',
        hostNotes: 'Weak to fire',
      },
      { id: 'mario', name: 'Mario', type: 'number', audience: 'holder', onPlates: true, unique: true, spendCost: 2 },
      { id: 'luck', name: 'Luck', type: 'text', audience: 'sheet', price: 2, unique: true, wearable: { slot: 'hand' }, icon: 'm1' },
      { id: 'junk', name: 'Junk', type: 'number', audience: 'sheet', unique: 'yes', spendCost: -1, price: -5, wearable: { slot: 'tail' }, onUse: 'x', icon: 7 },
    ];
    g.shops = [
      {
        id: 's1',
        name: 'Shop',
        stock: [
          { item: 'boss', qty: 2 },
          { item: 'mario', qty: null },
          { item: 'gone', qty: 1 },
        ],
      },
      { id: 's2', name: 'Boss', currency: 'boss', stock: [] },
    ];
    const m = migrateGame(g);
    expect(field(m, 'boss')).toEqual({
      id: 'boss',
      name: 'Boss HP',
      type: 'number',
      audience: 'hidden',
      owner: 'opponent',
      opponent: 'The Boss',
      icon: 'm1',
      description: 'Big',
      hostNotes: 'Weak to fire',
    });
    // (Only its holder: never on the plates.)
    expect(field(m, 'mario')).toEqual({ id: 'mario', name: 'Mario', type: 'number', audience: 'holder', unique: true, spendCost: 2 });
    expect(field(m, 'luck')).toEqual({ id: 'luck', name: 'Luck', type: 'text', audience: 'sheet' });
    expect(field(m, 'junk')).toEqual({ id: 'junk', name: 'Junk', type: 'number', audience: 'sheet' });
    // A shop never sells a game or opponent token, has at most one of a kind, and never charges a game token.
    expect(m.shops).toEqual([
      {
        id: 's1',
        name: 'Shop',
        currency: 'score',
        stock: [
          { item: 'mario', qty: 1 },
          { item: 'gone', qty: 1 },
        ],
      },
      { id: 's2', name: 'Boss', currency: 'score', stock: [] },
    ]);
  });

  it('a game says it has tokens (tokensVersion 1), a new one too', () => {
    expect(newGame().tokensVersion).toBe(1);
    expect(migrateGame({ ...plain(newGame()), tokensVersion: 'x' }).tokensVersion).toBe(1);
  });

  /** A show saved mid-game before tokens, with what it carried, the rewards it gave and steps to undo and redo. */
  function legacyShow(): { game: Game; session: Session; screenWas: unknown } {
    const file = legacyGame();
    const screenWas = plain(file.worlds[0].maps[0].screens[0]);
    const game = migrateGame(file);
    const s: any = plain(newSession(game));
    s.players = [
      { id: 'p1', name: 'Ann', color: '#e6194b', startScore: 0 },
      { id: 'p2', name: 'Bob', color: '#3cb44b', startScore: 0 },
    ];
    s.scoreLog = [
      {
        id: 'e1',
        ts: 1,
        playerId: 'p1',
        delta: 200,
        reason: 'Cats for 200',
        gain: { stats: [{ field: 'tix', amount: 1 }], items: [{ item: 'potion', qty: 1 }] },
      },
      // (Bob's helmet: he gave it to Ann since.)
      { id: 'e2', ts: 2, playerId: 'p2', delta: 200, reason: 'Cats for 400', gain: { items: [{ item: 'helmet', qty: 1 }] } },
      // (Undone, and not taken back yet: Ann has only one of the two stubs it gave.)
      { id: 'e3', ts: 3, playerId: 'p1', delta: 400, reason: 'Cats for 400', undone: true, gain: { items: [{ item: 'tix', qty: 2 }] } },
    ];
    s.redoStack = ['e3'];
    const ann = [
      { id: 'n1', item: 'potion', qty: 3 },
      { id: 'n2', item: 'helmet', qty: 1, equipped: true },
      { id: 'n3', item: 'helmet', qty: 1 },
      { id: 'n4', item: 'tix', qty: 1 },
      { id: 'n5', item: 'ring', qty: 1, notes: 'from the well' },
      { id: 'n6', item: null, name: 'Lucky sock', qty: 1 },
    ];
    const bob = [
      { id: 'n7', item: null, name: 'Lucky sock', qty: 2 },
      { id: 'n8', item: null, name: 'Banana', qty: 1 },
    ];
    s.inventories = { p1: ann, p2: bob };
    s.granted = {
      e1: { player: 'p1', items: [{ item: 'potion', qty: 1 }] },
      e2: { player: 'p2', items: [{ item: 'helmet', qty: 1 }] },
      e3: { player: 'p1', items: [{ item: 'tix', qty: 2 }] },
    };
    s.stats = { p1: { tix: 2, gold: 25 }, p2: { gold: 8 }, '*': { pot: 50 } };
    s.stock = { s1: { potion: 2, tix: 0 } };
    const pile = { ...plain(screenWas.slide.elements[0]), id: 'o_new', role: { class: 'currency', amount: 7 } };
    const world = (added: object) => ({ positions: {}, parties: [], active: '', knowledge: {}, objects: { o_gold: { amount: 12 } }, added, mapShown: false });
    // (And two things dropped: a stub, and a sock made up mid-show.)
    const dropped = (id: string, role: object) => ({ ...plain(screenWas.slide.elements[0]), id, role });
    s.worlds = { w1: world({ sc1: [pile, dropped('o_drop1', { class: 'item', item: 'tix', qty: 1 }), dropped('o_drop2', { class: 'item', qty: 2 })] }) };
    const step = (id: string, text: string, before: object, after?: object) => ({
      id,
      ts: 10,
      text,
      round: 0,
      before: JSON.stringify(before),
      ...(after ? { after: JSON.stringify(after) } : {}),
    });
    s.actionLog = [
      step('L1', 'Ann: 🎟 +1', { stats: { p1: { tix: 1, gold: 25 }, p2: { gold: 8 }, '*': { pot: 50 } } }),
      step('L2', 'Ann used a Potion', { inventories: { p1: [{ ...ann[0], qty: 4 }, ...ann.slice(1)], p2: bob }, granted: s.granted }),
      step('L3', 'A pile of gold put on Town', { 'screen:w1/mp1/sc1': screenWas, worlds: { w1: world({}) } }),
    ];
    s.actionRedo = [
      step(
        'R1',
        'Ann bought a Helmet (Village)',
        { stats: s.stats, inventories: s.inventories, granted: s.granted, stock: s.stock },
        {
          stats: { p1: { tix: 2, gold: 5 }, p2: { gold: 8 }, '*': { pot: 50 } },
          inventories: { p1: [...ann, { id: 'n9', item: 'helmet', qty: 1, equipped: true }], p2: bob },
          granted: s.granted,
          stock: { s1: { potion: 2, tix: 0 } },
        },
      ),
    ];
    return { game, session: plain(s), screenWas };
  }

  it('a show saved mid-game with “Nothing but the score”, holding an item taken out of the game since: a “Mystery token”, off the plates', () => {
    const { game, session } = legacyShow();
    game.settings.plates = 'none';
    (session as any).inventories.p2.push({ id: 'n10', item: 'deleted_item', qty: 1 });
    migrateSession(session, game);
    expect(session.madeUp!.map((f) => [f.name, f.onPlates])).toEqual([
      ['Lucky sock', undefined],
      ['Banana', undefined],
      ['Mystery token', undefined],
    ]);
    expect(JSON.stringify(session.madeUp)).not.toMatch(/Mystery item/);
  });

  it('a show saved mid-game: what each player carried is their tokens, as many as the old app showed', () => {
    const { game, session } = legacyShow();
    migrateSession(session, game);
    expect(session.inventories).toBeUndefined();
    expect(session.granted).toBeUndefined();
    // Made-up items are this show's own tokens, one per name.
    expect(session.madeUp).toEqual([
      // (Held like the items they were: spent one at a time, and on the plates, as they showed there.)
      { id: 'mu_1', name: 'Lucky sock', type: 'number', start: 0, min: 0, audience: 'sheet', spendCost: 1, onPlates: true },
      { id: 'mu_2', name: 'Banana', type: 'number', start: 0, min: 0, audience: 'sheet', spendCost: 1, onPlates: true },
    ]);
    const tok = (id: string) => [...game.statFields!, ...(session.madeUp ?? [])].find((f) => f.id === id)!;
    const n = (p: string, id: string) => statNumber(game, session, p, tok(id));
    // Ann: her potions (one a reward), two helmets (one Bob's, given to her), the ring, a sock; the stub a reward undone
    // gave goes back (the one she has: she has none left). Her Tickets: 2 and 1 from a reward.
    expect(['potion', 'helmet', 'ring', 'tix_item', 'mu_1', 'tix', 'gold'].map((id) => n('p1', id))).toEqual([3, 2, 1, 0, 1, 3, 25]);
    expect(['potion', 'helmet', 'mu_1', 'mu_2', 'gold'].map((id) => n('p2', id))).toEqual([0, 0, 2, 1, 8]);
    // (What rewards gave is worked out from the score log, as for counters: only the rest is kept.)
    expect(session.stats).toEqual({
      p1: { tix: 2, gold: 25, potion: 2, helmet: 2, ring: 1, mu_1: 1 },
      p2: { gold: 8, helmet: -1, mu_1: 2, mu_2: 1 },
      '*': { pot: 50 },
    });
    expect(session.worn).toEqual({ p1: { helmet: 1 } });
    expect(session.scoreLog.map((e) => e.gain)).toEqual([
      {
        stats: [
          { field: 'tix', amount: 1 },
          { field: 'potion', amount: 1 },
        ],
      },
      { stats: [{ field: 'helmet', amount: 1 }] },
      { stats: [{ field: 'tix_item', amount: 2 }] },
    ]);
    expect(session.stock).toEqual({ s1: { potion: 2, tix_item: 0 } });
    // A pile the host put down is a token pile too; one partly picked up keeps what's left.
    expect(session.worlds!.w1.added.sc1.map((el) => el.role)).toEqual([
      { class: 'item', item: 'gold', qty: 7 },
      { class: 'item', item: 'tix_item', qty: 1 },
      { class: 'item', qty: 2 },
    ]);
    expect(session.worlds!.w1.objects.o_gold).toEqual({ amount: 12 });
  });

  it('a show saved mid-game: its steps undo and redo as they did', () => {
    const { game, session } = legacyShow();
    migrateSession(session, game);
    const steps = JSON.stringify([session.actionLog, session.actionRedo]);
    for (const word of ['inventories', 'granted', 'currency', '"do":"item"']) expect(steps).not.toContain(word);
    expect(JSON.parse(session.actionLog![1].before)).toEqual({
      stats: { p1: { tix: 2, gold: 25, potion: 3, helmet: 2, ring: 1, mu_1: 1 }, p2: { gold: 8, helmet: -1, mu_1: 2, mu_2: 1 }, '*': { pot: 50 } },
      worn: { p1: { helmet: 1 } },
    });
    const tok = (id: string) => [...game.statFields!, ...(session.madeUp ?? [])].find((f) => f.id === id)!;
    const n = (p: string, id: string) => statNumber(game, session, p, tok(id));
    // Redo the purchase (she put it on), then undo it.
    redoAction(session, game);
    expect([n('p1', 'helmet'), n('p1', 'gold'), session.worn]).toEqual([3, 5, { p1: { helmet: 2 } }]);
    undoAction(session, game);
    expect([n('p1', 'helmet'), n('p1', 'gold'), session.worn]).toEqual([2, 25, { p1: { helmet: 1 } }]);
    // The pile put down comes off, and the screen is put back as it is now (a token pile).
    undoAction(session, game);
    expect(session.worlds!.w1.added).toEqual({});
    expect(role(game, 'o_gold')).toEqual({ class: 'item', item: 'gold', qty: 30 });
    // The potion comes back; then the ticket (its reward still counts).
    undoAction(session, game);
    expect(n('p1', 'potion')).toBe(4);
    undoAction(session, game);
    expect([n('p1', 'tix'), n('p1', 'potion'), n('p1', 'helmet')]).toEqual([2, 4, 2]);
    redoAction(session, game);
    redoAction(session, game);
    expect([n('p1', 'tix'), n('p1', 'potion'), n('p1', 'helmet')]).toEqual([3, 3, 2]);
  });

  it('a step that can’t be read is dropped with everything before it, and Undo says where it starts', () => {
    const { game, session } = legacyShow();
    session.actionLog!.splice(1, 0, { id: 'bad', ts: 5, text: 'Broken', before: '{nope' });
    session.actionRedo!.unshift({ id: 'far', ts: 20, text: 'Broken too', before: '{}', after: 'nope' });
    migrateSession(session, game);
    expect(session.actionLog!.map((a) => a.id).slice(1)).toEqual(['L2', 'L3']);
    expect(session.actionLog![0]).toMatchObject({ text: 'Undo starts here: the show was updated', before: '{}' });
    expect(session.actionRedo!.map((a) => a.id)).toEqual(['R1']);
  });

  it('a show loaded again changes nothing', () => {
    const { game, session } = legacyShow();
    migrateSession(session, game);
    const once = JSON.stringify(session);
    migrateSession(session, game);
    expect(JSON.stringify(session)).toBe(once);
    // (Saved and opened again: the game has tokens already, and so does the show.)
    const reopened = plain(session);
    migrateSession(reopened, migrateGame(plain(game)));
    expect(JSON.stringify(reopened)).toBe(once);
  });

  it('a show’s worn gear, made-up tokens and reveals are put right when loaded', () => {
    const { game, session } = legacyShow();
    migrateSession(session, game);
    const s = session as any;
    s.worn = { p1: { helmet: 1, potion: 0, ring: 1.5, sword: 'x' }, p2: 'x', p3: {} };
    s.madeUp = [{ id: 'mu_1', name: 'Lucky sock', type: 'text', audience: 'hud', owner: 'game' }, 'x', { id: 'mu_1', name: 'Again' }, { name: 'No id' }];
    s.shown = { potion: true, ring: false, tix: 'yes' };
    migrateSession(session, game);
    expect(session.worn).toEqual({ p1: { helmet: 1 } });
    // (A made-up token on the stats strip, saved mid-show before one plates model, is everyone's.)
    expect(session.madeUp).toEqual([{ id: 'mu_1', name: 'Lucky sock', type: 'number', audience: 'sheet' }]);
    expect(session.shown).toEqual({ potion: true, ring: false });
    s.worn = 'x';
    s.madeUp = {};
    s.shown = [];
    migrateSession(session, game);
    expect(['worn', 'madeUp', 'shown'].filter((k) => k in session)).toEqual([]);
  });
});

describe('One plates model: games saved before it (the stats strip’s own Shows, docs/CONSOLIDATION-SPEC.md F.4.5)', () => {
  /* eslint-disable @typescript-eslint/no-explicit-any */
  const plain = (g: unknown) => JSON.parse(JSON.stringify(g));
  /**
   * A game as the app saved it before one plates model (no platesVersion): a quiz round and an RPG round, and one token
   * or stat for each row of the spec's table. Tickets on the strip and ticked, Gold on the strip only, Class (words) on
   * the strip, a Potion ticked for everyone, a Ready checkbox for everyone, a host-only Doom ticked, the game's Pot on
   * the strip and ticked, and The Boss's HP for everyone.
   */
  function oldFile(settings: Record<string, unknown> = {}): any {
    const g: any = plain(newGame());
    delete g.platesVersion;
    Object.assign(g.settings, settings);
    g.players = [
      { id: 'a', name: 'Ann', color: '#e6194b' },
      { id: 'b', name: 'Bob', color: '#3cb44b' },
    ];
    g.rounds = [newRound('Quiz', 1, [100]), newRpgRound(g, 'Quest')];
    g.statFields = [
      { id: 'tix', name: 'Tickets', type: 'number', start: 0, symbol: '🎟', audience: 'hud', onPlates: true },
      { id: 'gold', name: 'Gold', type: 'number', start: 10, symbol: '🪙', audience: 'hud' },
      { id: 'cls', name: 'Class', type: 'text', start: '', audience: 'hud' },
      { id: 'potion', name: 'Potion', type: 'number', start: 1, min: 0, audience: 'sheet', onPlates: true },
      { id: 'ready', name: 'Ready', type: 'checkbox', audience: 'sheet' },
      { id: 'doom', name: 'Doom', type: 'number', start: 0, audience: 'hidden', onPlates: true },
      { id: 'pot', name: 'Pot', type: 'number', start: 0, owner: 'game', audience: 'hud', onPlates: true },
      { id: 'boss', name: 'HP', type: 'number', start: 9, owner: 'opponent', opponent: 'The Boss', audience: 'sheet' },
    ];
    return plain(g);
  }
  /** What round `index` draws for viewers: the thin plates' chips (Ann's), the cards' stats, and the game's own plates. */
  function draws(game: Game, index: number) {
    const session = newSession(game);
    goToRound(session, game, index);
    return {
      plates: plateThings(game, session, 'a').map((t) => t.id),
      cards: cardFields(game, session).map((f) => f.id),
      own: gamePlates(game, session).map((f) => f.id),
    };
  }

  it('every round draws what it drew: the quiz plates the ticks, the RPG cards the strip (and now the game’s Pot)', () => {
    const g = migrateGame(oldFile());
    expect(g.platesVersion).toBe(PLATES_VERSION);
    // The table: the strip's Shows is Everyone; a number keeps its tick, words are ticked (the cards show them).
    expect(g.statFields!.map((f) => [f.id, f.audience, !!f.onPlates])).toEqual([
      ['tix', 'sheet', true],
      ['gold', 'sheet', false],
      ['cls', 'sheet', true],
      ['potion', 'sheet', true],
      ['ready', 'sheet', false],
      ['doom', 'hidden', false],
      ['pot', 'sheet', true],
      ['boss', 'sheet', false],
    ]);
    // The quiz plates: the ticks, as before (no list of its own).
    expect('plates' in g.rounds[0]).toBe(false);
    expect(draws(g, 0)).toEqual({ plates: ['tix', 'potion'], cards: ['tix', 'cls', 'potion'], own: ['pot'] });
    // The RPG round: the strip, kept as its own list (Gold isn't ticked, the Potion was never on its cards), and the
    // game's ticked Pot on a card of its own (it never was: the fix).
    expect((g.rounds[1] as RoundRules).plates).toEqual(['tix', 'gold', 'cls', 'pot']);
    expect(draws(g, 1)).toEqual({ plates: ['tix', 'gold'], cards: ['tix', 'gold', 'cls'], own: ['pot'] });
  });

  it('with Nothing but the score: the quiz plates stay bare, the RPG cards keep the strip (not the Pot)', () => {
    const g = migrateGame(oldFile({ plates: 'none' }));
    expect(g.settings.plates).toBe('none');
    expect(draws(g, 0)).toEqual({ plates: [], cards: [], own: [] });
    expect((g.rounds[1] as RoundRules).plates).toEqual(['tix', 'gold', 'cls']);
    expect(draws(g, 1)).toEqual({ plates: ['tix', 'gold'], cards: ['tix', 'gold', 'cls'], own: [] });
  });

  it('a round with plates of its own keeps them; one whose cards already match the ticks gets no list', () => {
    const own = oldFile();
    own.rounds[1].plates = ['potion'];
    expect((migrateGame(own).rounds[1] as RoundRules).plates).toEqual(['potion']);
    // (Everything on the strip ticked, and the ticks on nothing else: the cards show what they showed with no list.)
    const same = oldFile();
    same.statFields = same.statFields.filter((f: any) => f.audience === 'hud' && !f.owner);
    for (const f of same.statFields) f.onPlates = true;
    const g = migrateGame(same);
    expect('plates' in g.rounds[1]).toBe(false);
    expect(draws(g, 1).cards).toEqual(['tix', 'gold', 'cls']);
  });

  it('loading it again changes nothing (the marker says it was converted)', () => {
    for (const file of [oldFile(), oldFile({ plates: 'none' })]) {
      const once = migrateGame(file);
      const text = JSON.stringify(once);
      expect(JSON.stringify(migrateGame(plain(once)))).toBe(text);
      // (A list cleared by hand stays cleared: only a game with no marker is converted.)
      delete (once.rounds[1] as RoundRules).plates;
      expect('plates' in migrateGame(plain(once)).rounds[1]).toBe(false);
    }
  });

  it('a game with no stats strip still converts: an RPG round keeps its bare cards, and 👁 Show still reaches them', () => {
    const file = oldFile();
    file.statFields = [{ id: 'potion', name: 'Potion', type: 'number', start: 1, min: 0, audience: 'sheet', onPlates: true, spendCost: 1 }];
    const g = migrateGame(file);
    // (An empty list, never 'none': none picked, so a token the host shows still comes.)
    expect((g.rounds[1] as RoundRules).plates).toEqual([]);
    const session = newSession(g);
    goToRound(session, g, 1);
    expect(cardFields(g, session)).toEqual([]);
    setShown(g, session, 'potion', true);
    expect(cardFields(g, session).map((f) => f.id)).toEqual(['potion']);
    // (The quiz plates read the tick, as before.)
    expect(draws(g, 0).plates).toEqual(['potion']);
  });

  it('a game saved with one plates model is read as written (a stray strip Shows is everyone’s, nothing else moves)', () => {
    const file = oldFile();
    file.platesVersion = PLATES_VERSION;
    const g = migrateGame(file);
    expect('plates' in g.rounds[1]).toBe(false);
    expect(g.statFields!.find((f) => f.id === 'gold')!.audience).toBe('sheet');
    expect(g.statFields!.find((f) => f.id === 'cls')!.onPlates).toBeUndefined();
  });

  it('a show saved mid-game: its made-up tokens on the strip are everyone’s, whatever the game’s marker says', () => {
    const g = migrateGame(oldFile());
    const session: any = newSession(g);
    session.madeUp = [{ id: 'mu_1', name: 'Lucky sock', type: 'number', audience: 'hud' }];
    session.shown = { potion: false, doom: true };
    migrateSession(session, g);
    expect(session.madeUp).toEqual([{ id: 'mu_1', name: 'Lucky sock', type: 'number', audience: 'sheet' }]);
    // (A reveal still means on the plates, the cards included now.)
    expect(session.shown).toEqual({ potion: false, doom: true });
  });
});

describe('When it lands: games and shows saved before a slice’s score effect and countdown were in its list (B3)', () => {
  /**
   * A game as an older version saved it (c8b1f147's shapes): wheel slices, die faces and a dice total with a score
   * effect (each kind), a countdown and buttons; one with a score effect the app doesn't know, one with a countdown of 0.
   */
  function oldGame(): Game {
    const g = plainGame(newGame());
    g.wheels = [
      {
        id: 'w1',
        name: 'Chaos',
        spinDurationMs: 1000,
        removeAfterLanding: false,
        segments: [
          {
            id: 's1',
            label: '+$500',
            color: '#f00',
            weight: 1,
            scoreAction: { kind: 'addPoints', amount: 500 },
            timerSeconds: 20,
            actions: [{ id: 'n1', do: 'note', text: 'Cheer' }],
          },
          { id: 's2', label: 'Steal', color: '#0f0', weight: 1, respin: true, scoreAction: { kind: 'steal', amount: 'all' } },
          { id: 's3', label: 'Swap', color: '#00f', weight: 1, scoreAction: { kind: 'swapScores' } },
          { id: 's4', label: 'Halve', color: '#ff0', weight: 1, scoreAction: { kind: 'multiplyScore', factor: 0.5 }, timerSeconds: 0 },
          { id: 's5', label: 'Typo', color: '#0ff', weight: 1, scoreAction: { kind: 'add', amount: -200 }, timerSeconds: 9.6 },
          { id: 's6', label: 'Plain', color: '#f0f', weight: 1 },
        ],
      },
    ] as unknown as Game['wheels'];
    g.dice = [
      {
        id: 'd1',
        name: 'Fate',
        showTotal: true,
        dice: [{ id: 'q', sides: 2, count: 1, customFaces: [{ label: 'Zero', scoreAction: { kind: 'setScore', amount: 0 } }, 'junk', { label: 'Two' }] }],
        totalOutcomes: [{ id: 't1', min: 1, max: 2, outcome: { label: 'Roll', scoreAction: { kind: 'addRollTimes', multiplier: 100 }, timerSeconds: 30 } }],
      },
    ] as unknown as Game['dice'];
    return g;
  }
  const plainGame = (g: unknown) => JSON.parse(JSON.stringify(g));
  /** A list without its ids (new ones each run). */
  const shapes = (list: readonly object[] | undefined) => (list ?? []).map(({ id: _id, ...a }: { id?: string }) => a);

  it('the score effect comes first (a card), the countdown next, then the buttons; the old fields go', () => {
    const m = migrateGame(oldGame());
    const [s1, s2, s3, s4, s5, s6] = m.wheels[0].segments;
    expect(shapes(s1.actions)).toEqual([
      { do: 'score', amount: 500, card: true },
      { do: 'timer', seconds: 20 },
      { do: 'note', text: 'Cheer' },
    ]);
    expect(shapes(s2.actions)).toEqual([{ do: 'score', amount: 0, card: true, effect: { kind: 'steal', amount: 'all' } }]);
    expect(s2.respin).toBe(true);
    expect(shapes(s3.actions)).toEqual([{ do: 'score', amount: 0, card: true, effect: { kind: 'swapScores' } }]);
    // (A countdown of 0 was none.)
    expect(shapes(s4.actions)).toEqual([{ do: 'score', amount: 0, card: true, effect: { kind: 'multiplyScore', factor: 0.5 } }]);
    // (A score effect the app doesn't know is dropped; whole seconds.)
    expect(shapes(s5.actions)).toEqual([{ do: 'timer', seconds: 10 }]);
    expect(s6.actions).toBeUndefined();
    const d = m.dice[0];
    expect(shapes(d.dice[0].customFaces?.[0].actions)).toEqual([{ do: 'score', amount: 0, card: true, effect: { kind: 'setScore', amount: 0 } }]);
    expect(shapes(d.totalOutcomes?.[0].outcome.actions)).toEqual([
      { do: 'score', amount: 0, card: true, effect: { kind: 'addRollTimes', multiplier: 100 } },
      { do: 'timer', seconds: 30 },
    ]);
    const json = JSON.stringify(m);
    expect([json.includes('scoreAction'), json.includes('timerSeconds"')]).toEqual([false, false]);
    expect(new Set(allActions(m).map((a) => a.id)).size).toBe(allActions(m).length);
  });

  it('a second run changes nothing', () => {
    const once = migrateGame(oldGame());
    const twice = migrateGame(plainGame(once));
    expect(JSON.stringify(twice)).toBe(JSON.stringify(once));
  });

  it('a ready-made wheel saved by an older version (Points, Time limit) plays as the new ones are made', () => {
    const g = plainGame(newGame());
    g.wheels = [
      {
        id: 'pts',
        name: 'Points',
        spinDurationMs: 5000,
        removeAfterLanding: false,
        segments: [
          { id: 'a', label: '+$100', color: '#e6194b', weight: 1, scoreAction: { kind: 'addPoints', amount: 100 } },
          { id: 'b', label: 'Bankrupt', color: '#222222', weight: 0.5, scoreAction: { kind: 'setScore', amount: 0 } },
        ],
      },
      {
        id: 'tl',
        name: 'Time limit',
        spinDurationMs: 5000,
        removeAfterLanding: false,
        segments: [{ id: 'c', label: '30 seconds', color: '#3cb44b', weight: 1, timerSeconds: 30 }],
      },
    ];
    const m = migrateGame(g);
    const made = templateSegments(
      WHEEL_TEMPLATES.find((t) => t.key === 'points')!,
      '$',
    );
    expect(shapes(m.wheels[0].segments[0].actions)).toEqual(shapes(made[0].actions));
    expect(shapes(m.wheels[0].segments[1].actions)).toEqual(shapes(made.find((s) => s.label === 'Bankrupt')!.actions));
    expect(shapes(m.wheels[1].segments[0].actions)).toEqual([{ do: 'timer', seconds: 30 }]);
  });

  it('a show saved mid-spin: its slices’ copies move too, and a score card dealt with then stays dealt with', () => {
    const m = migrateGame(oldGame());
    const old = oldGame().wheels[0].segments;
    const wheel = {
      kind: 'wheel',
      nonce: 'n1',
      name: 'Chaos',
      segments: plainGame(old),
      base: plainGame(old),
      pool: [plainGame(old[1])],
      extra: [{ key: 'x1', name: 'Chaos', segments: plainGame(old), spin: { from: 0, to: 0, startedAt: 1, duration: 1 }, result: 0, rotation: 0 }],
      rotation: 0,
      spin: { from: 0, to: 0, startedAt: 1, duration: 1 },
      result: 0,
      cardsDone: {} as Record<string, string | true>,
    };
    const live = newLive();
    live.overlay = wheel as unknown as Live['overlay'];
    const base = cardsKey(live.overlay!);
    wheel.cardsDone = { [base]: true, [`${base}-x1`]: true };
    migrateOverlay(wheel, m);
    expect(shapes(wheel.segments[0].actions)).toEqual(shapes(m.wheels[0].segments[0].actions));
    expect(shapes(wheel.base[0].actions)).toEqual(shapes(m.wheels[0].segments[0].actions));
    expect(shapes(wheel.pool[0].actions)).toEqual(shapes(m.wheels[0].segments[1].actions));
    expect(shapes(wheel.extra[0].segments[0].actions)).toEqual(shapes(m.wheels[0].segments[0].actions));
    // The first card keeps the key it had: the old card, skipped then, is still dealt with (the main wheel's and the extra's).
    expect(scoreCards(live.overlay, 10).map((c) => [c.key, cardDone(live.overlay, newSession(m), c.key)])).toEqual([
      [base, true],
      [`${base}-x1`, true],
    ]);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const dice: any = {
      kind: 'dice',
      preset: plainGame(oldGame().dice[0]),
      roll: {
        dice: [{ sides: 2, value: 1, face: { label: 'Zero', scoreAction: { kind: 'setScore', amount: 0 } } }],
        total: 1,
        totalOutcome: { label: 'Roll', timerSeconds: 30 },
      },
    };
    migrateOverlay(dice, m);
    expect(shapes(dice.preset.dice[0].customFaces?.[0].actions)).toEqual([{ do: 'score', amount: 0, card: true, effect: { kind: 'setScore', amount: 0 } }]);
    expect(shapes(dice.preset.totalOutcomes?.[0].outcome.actions)[1]).toEqual({ do: 'timer', seconds: 30 });
    expect(shapes(dice.roll.dice[0].face.actions)).toEqual([{ do: 'score', amount: 0, card: true, effect: { kind: 'setScore', amount: 0 } }]);
    expect(shapes(dice.roll.totalOutcome.actions)).toEqual([{ do: 'timer', seconds: 30 }]);
    // (Already put right: unchanged.)
    const again = JSON.stringify(wheel);
    migrateOverlay(wheel, m);
    expect(JSON.stringify(wheel)).toBe(again);
    // The standings over a wheel: the wheel under them moves too.
    const under = { kind: 'scoreboard', nonce: 'n2', under: { kind: 'wheel', segments: plainGame(old) } };
    migrateOverlay(under, m);
    expect(shapes(under.under.segments[0].actions)).toEqual(shapes(m.wheels[0].segments[0].actions));
  });
});

describe('One record of what the host showed: shows saved before it (docs/CONSOLIDATION-SPEC.md C.5)', () => {
  /* eslint-disable @typescript-eslint/no-explicit-any */
  const plain = (g: unknown) => JSON.parse(JSON.stringify(g));
  const world = (objects: Record<string, unknown>) => ({ positions: {}, parties: [], active: '', knowledge: {}, objects, added: {}, mapShown: false });
  const board = (revealed: string[]) => ({ positions: {}, order: [], turn: 0, revealed });
  const json = (o: unknown) => JSON.stringify(o);
  /**
   * A show saved mid-game the old way: two items uncovered, a hidden chest shown and a rock hidden, a secret space
   * revealed; the steps that did it (the item b, the chest, the space) and one to redo (the chest hidden again).
   */
  function oldShow(): { game: Game; session: Session } {
    const game = newGame();
    const s: any = plain(newSession(game));
    s.uncovered = { a: true, b: true };
    s.worlds = { w: world({ chest: { shown: true }, rock: { shown: false, x: 5 } }) };
    s.boardgames = { r: board(['s1']) };
    s.actionLog = [
      { id: 'L1', ts: 1, text: 'Uncover b', before: json({ uncovered: { a: true } }) },
      { id: 'L2', ts: 2, text: 'Reveal Chest', before: json({ worlds: { w: world({ rock: { shown: false, x: 5 } }) } }) },
      { id: 'L3', ts: 3, text: 'Reveal Trap', before: json({ boardgames: { r: board([]) } }) },
    ];
    s.actionRedo = [
      {
        id: 'R1',
        ts: 4,
        text: 'Hide Chest',
        before: json({ worlds: { w: world({ chest: { shown: true }, rock: { shown: false, x: 5 } }) } }),
        after: json({ worlds: { w: world({ chest: { shown: false }, rock: { shown: false, x: 5 } }) } }),
      },
    ];
    return { game, session: s };
  }
  const all = { 'item:a': true, 'item:b': true, 'object:w/chest': true, 'object:w/rock': false, 'space:r/s1': true };

  it('keeps what the host showed and hid, in the one record, and the old stores go', () => {
    const { game, session } = oldShow();
    migrateSession(session, game);
    expect(session.reveals).toEqual(all);
    expect(session.uncovered).toBeUndefined();
    expect(session.worlds!.w.objects).toEqual({ rock: { x: 5 } });
    expect('revealed' in session.boardgames!.r).toBe(false);
    // Each step keeps its own slice of the record, as it was then.
    const parts = session.actionLog!.map((a) => JSON.parse(a.before));
    expect(parts[0]).toEqual({ 'reveals:items': { 'item:a': true } });
    expect(parts[1]['reveals:object:w']).toEqual({ 'object:w/rock': false });
    expect(parts[1].worlds.w.objects).toEqual({ rock: { x: 5 } });
    expect(parts[2]['reveals:space:r']).toEqual({});
    expect('revealed' in parts[2].boardgames.r).toBe(false);
    expect(JSON.parse(session.actionRedo![0].after!)['reveals:object:w']).toEqual({ 'object:w/chest': false, 'object:w/rock': false });
  });

  it('Undo and Redo go through each step as they did', () => {
    const { game, session } = oldShow();
    migrateSession(session, game);
    undoAction(session, game);
    expect(session.reveals).toEqual({ 'item:a': true, 'item:b': true, 'object:w/chest': true, 'object:w/rock': false });
    undoAction(session, game);
    expect(session.reveals).toEqual({ 'item:a': true, 'item:b': true, 'object:w/rock': false });
    undoAction(session, game);
    expect(session.reveals).toEqual({ 'item:a': true, 'object:w/rock': false });
    redoAction(session, game);
    redoAction(session, game);
    redoAction(session, game);
    expect(session.reveals).toEqual(all);
    // The step saved to redo: the chest hidden again (the rest as it is).
    redoAction(session, game);
    expect(session.reveals).toEqual({ ...all, 'object:w/chest': false });
    undoAction(session, game);
    expect(session.reveals).toEqual(all);
  });

  it('the first item uncovered (its step held no uncovered at all): its Undo covers it again', () => {
    const { game, session } = oldShow();
    session.actionLog!.unshift({ id: 'L0', ts: 0, text: 'Uncover a', before: json({ uncovered: null }) });
    migrateSession(session, game);
    expect(JSON.parse(session.actionLog![0].before)).toEqual({ 'reveals:items': {} });
    for (let i = 0; i < 4; i++) undoAction(session, game);
    expect(session.reveals).toEqual({ 'object:w/rock': false });
  });

  it('a show loaded again changes nothing, and one saved with the record keeps its steps as they are', () => {
    const { game, session } = oldShow();
    migrateSession(session, game);
    const once = JSON.stringify(session);
    migrateSession(session, game);
    expect(JSON.stringify(session)).toBe(once);
    const reopened = plain(session);
    migrateSession(reopened, game);
    expect(JSON.stringify(reopened)).toBe(once);
    // (A new show's move step holds its world, with no slice of the record: it stays so. Its world's map is in the
    // record already.)
    const s: any = plain(newSession(game));
    s.reveals = { 'object:w/chest': true };
    s.actionLog = [{ id: 'M', ts: 1, text: 'Move', before: json({ worlds: { w: { ...world({}), inReveals: true } } }) }];
    migrateSession(s, game);
    expect(s.actionLog[0].before).toBe(json({ worlds: { w: { ...world({}), inReveals: true } } }));
    expect(s.reveals).toEqual({ 'object:w/chest': true });
  });

  it('a step that can’t be read goes with every step before it, and Undo says where it starts', () => {
    const { game, session } = oldShow();
    session.actionLog!.splice(1, 0, { id: 'bad', ts: 5, text: 'Broken', before: '{nope' });
    migrateSession(session, game);
    expect(session.actionLog!.map((a) => a.id).slice(1)).toEqual(['L2', 'L3']);
    expect(session.actionLog![0]).toMatchObject({ text: UNDO_STARTS, before: '{}' });
    expect(session.reveals).toEqual(all);
  });

  it('the record as saved is put right: a key that names nothing, a value that isn’t true or false, an item hidden by it', () => {
    const game = newGame();
    const s: any = plain(newSession(game));
    s.reveals = {
      'item:a': true,
      'item:b': false,
      'object:w/c': false,
      'space:r/s': 'yes',
      other: true,
      'object:w': true,
      'value:r/c': true,
      'value:c': true,
    };
    migrateSession(s, game);
    expect(s.reveals).toEqual({ 'item:a': true, 'object:w/c': false, 'value:r/c': true });
    s.reveals = [];
    migrateSession(s, game);
    expect('reveals' in s).toBe(false);
  });
});

describe('The viewers’ map in the one record: shows saved before it (merges spec round 2, §M.3.5)', () => {
  /* eslint-disable @typescript-eslint/no-explicit-any */
  const plain = (g: unknown) => JSON.parse(JSON.stringify(g));
  const json = (o: unknown) => JSON.stringify(o);
  /** A world state as 8c3ca26d saved it: knowledge holds visited and discovered screens, no `inReveals`. */
  const world = (knowledge: Record<string, string>, at = 's1') => ({
    positions: { a: { map: 'disc', screen: at, x: 0, y: 0 } },
    parties: [{ id: 'p', name: 'Party', members: ['a'] }],
    active: 'p',
    knowledge,
    objects: {},
    added: {},
    mapShown: false,
  });
  const V = 'visited';
  const D = 'discovered';
  /**
   * An "Only discovered" map (s1–s5 in a row) and a Full one (f1, f2). The party started on s1 (s2 found next to it),
   * walked to s3 and has stood on f1; a move to s4 (s5 found) was undone, to redo. Steps: the round's start (no world
   * before it), the move to s3.
   */
  function oldShow(): { game: Game; session: Session } {
    const game = newGame();
    game.players = [{ id: 'a', name: 'Ann', color: '#e6194b' }];
    const disc = {
      id: 'disc',
      name: 'Land',
      cols: 5,
      rows: 1,
      visibility: 'discovered' as const,
      screens: [1, 2, 3, 4, 5].map((i) => ({ id: `s${i}`, name: `S${i}`, col: i - 1, row: 0, slide: textSlide('') })),
    };
    const full = {
      id: 'full',
      name: 'Sky',
      cols: 2,
      rows: 1,
      visibility: 'full' as const,
      screens: [1, 2].map((i) => ({ id: `f${i}`, name: `F${i}`, col: i - 1, row: 0, slide: textSlide('') })),
    };
    game.worlds = [{ id: 'w', name: 'World', maps: [disc, full] } as any];
    const round = newRpgRound(game, 'Quest');
    round.world = 'w';
    game.rounds.push(round);
    const s: any = plain(newSession(game));
    s.worlds = { w: world({ s1: V, s2: D, s3: V, f1: V }, 's3') };
    s.actionLog = [
      { id: 'L1', ts: 1, text: 'Round start', before: json({ worlds: null }) },
      { id: 'L2', ts: 2, text: 'Party to S3', before: json({ worlds: { w: world({ s1: V, s2: D, f1: V }) } }) },
    ];
    s.actionRedo = [
      {
        id: 'R1',
        ts: 3,
        text: 'Party to S4',
        before: json({ worlds: { w: world({ s1: V, s2: D, s3: V, f1: V }, 's3') } }),
        after: json({ worlds: { w: world({ s1: V, s2: D, s3: V, f1: V, s4: V, s5: D }, 's4') } }),
      },
    ];
    return { game, session: s };
  }
  const key = (id: string) => `screen:w/${id}`;
  /** On the viewers' map, screen by screen. */
  const onMap = (game: Game, session: Session) => {
    const w = game.worlds![0];
    const st = session.worlds?.w;
    return Object.fromEntries(w.maps.flatMap((m) => m.screens.map((x) => [x.id, mapState(objectSeen(session, 'w'), st, m, x)])));
  };

  it('moves every known screen into the record; knowledge keeps only visited; the world is marked', () => {
    const { game, session } = oldShow();
    migrateSession(session, game);
    expect(session.reveals).toEqual({ [key('s1')]: true, [key('s2')]: true, [key('s3')]: true, [key('f1')]: true });
    expect(session.worlds!.w.knowledge).toEqual({ s1: V, s3: V, f1: V });
    expect(session.worlds!.w.inReveals).toBe(true);
    expect(onMap(game, session)).toEqual({ s1: 'visited', s2: 'discovered', s3: 'visited', s4: null, s5: null, f1: 'visited', f2: 'discovered' });
    // Each step keeps its world's screens slice: the round's start an empty one (no world before it).
    const [l1, l2] = session.actionLog!.map((a) => JSON.parse(a.before));
    expect(l1).toEqual({ worlds: null, 'reveals:screen:w': {} });
    expect(l2['reveals:screen:w']).toEqual({ [key('s1')]: true, [key('s2')]: true, [key('f1')]: true });
    expect([l2.worlds.w.knowledge, l2.worlds.w.inReveals]).toEqual([{ s1: V, f1: V }, true]);
    const r1 = session.actionRedo![0];
    expect(JSON.parse(r1.before)['reveals:screen:w']).toEqual({ [key('s1')]: true, [key('s2')]: true, [key('s3')]: true, [key('f1')]: true });
    expect(JSON.parse(r1.after!)['reveals:screen:w']).toMatchObject({ [key('s4')]: true, [key('s5')]: true });
  });

  it('Undo and Redo go through every step with the viewers’ map right; the round’s start leaves no screen on it', () => {
    const { game, session } = oldShow();
    migrateSession(session, game);
    redoAction(session, game);
    expect(onMap(game, session)).toMatchObject({ s4: 'visited', s5: 'discovered' });
    undoAction(session, game);
    expect(onMap(game, session)).toMatchObject({ s3: 'visited', s4: null, s5: null });
    undoAction(session, game);
    expect(onMap(game, session)).toMatchObject({ s2: 'discovered', s3: null });
    undoAction(session, game);
    expect([session.worlds, session.reveals]).toEqual([{}, undefined]);
    redoAction(session, game);
    redoAction(session, game);
    expect(onMap(game, session)).toMatchObject({ s1: 'visited', s2: 'discovered', s3: 'visited', s4: null });
  });

  it('a show loaded again changes nothing', () => {
    const { game, session } = oldShow();
    migrateSession(session, game);
    const once = JSON.stringify(session);
    migrateSession(session, game);
    expect(JSON.stringify(session)).toBe(once);
    const reopened = plain(session);
    migrateSession(reopened, game);
    expect(JSON.stringify(reopened)).toBe(once);
  });

  it('an older app resumed it and saved it: its “discovered” screens join the record where it says nothing (a Hide stays)', () => {
    const { game, session } = oldShow();
    migrateSession(session, game);
    const s: any = plain(session);
    s.worlds.w.knowledge.s4 = D;
    s.worlds.w.knowledge.s5 = D;
    s.reveals[key('s5')] = false;
    migrateSession(s, game);
    expect([s.reveals[key('s4')], s.reveals[key('s5')]]).toEqual([true, false]);
    expect(s.worlds.w.knowledge).toEqual({ s1: V, s3: V, f1: V });
  });
});

describe('an RPG object’s old 💬 Talk and 🛒 Shop fields become buttons in its list (by shape)', () => {
  const shape = (id: string, role: Record<string, unknown>): SlideElement => ({ ...newShapeEl('rect'), id, role }) as unknown as SlideElement;
  /** A game saved before: a character with a dialogue and a shop, an interactable with a dialogue, a shop whose list
   * already opens its shop, and a hazard with a hand-edited shop (and a look of its screen with the character too). */
  function oldGame(): Game {
    const game = newGame();
    game.rounds = [newRpgRound(game)];
    game.shops = [{ id: 'sh', name: 'Market', currency: 'gold', stock: [] }];
    const screen = game.worlds![0].maps[0].screens[0];
    screen.slide.elements.push(
      shape('npc', { class: 'npc', dialogue: textSlide('Hello'), shop: 'sh', actions: [{ id: 'h', do: 'score', amount: 5, who: 'ask' }] }),
      shape('lever', { class: 'interactable', dialogue: textSlide('Creak'), actions: [{ id: 'n', do: 'note', text: 'Pull it' }] }),
      shape('stall', { class: 'shop', shop: 'sh', actions: [{ id: 'o', do: 'shop', shop: 'sh' }] }),
      shape('trap', { class: 'hazard', shop: 'sh', actions: [{ id: 's', do: 'score', amount: -5, who: 'ask' }] }),
    );
    screen.variants = [{ id: 'night', name: 'Night', slide: { background: {}, elements: [shape('npc', { class: 'npc', dialogue: textSlide('Zzz') })] } }];
    return game;
  }
  const lists = (g: Game) =>
    Object.fromEntries(
      g.worlds![0].maps[0].screens[0].slide.elements.flatMap((e) =>
        e.role ? [[e.id, (e.role.actions ?? []).map((a) => `${a.id}:${a.do}${a.do === 'popup' && a.talk ? ':talk' : ''}`)]] : [],
      ),
    );

  it('on load: 💬 Talk first, then 🛒 Open a shop (none twice), on every kind, ids from the object’s; a second load changes nothing', () => {
    const g = migrateGame(JSON.parse(JSON.stringify(oldGame())));
    expect(lists(g)).toMatchObject({
      npc: ['npc-talk:popup:talk', 'npc-shop:shop', 'h:score'],
      lever: ['lever-talk:popup:talk', 'n:note'],
      stall: ['o:shop'],
      trap: ['trap-shop:shop', 's:score'],
    });
    const npc = g.worlds![0].maps[0].screens[0].slide.elements.find((e) => e.id === 'npc')!;
    expect(npc.role).not.toHaveProperty('dialogue');
    expect(npc.role).not.toHaveProperty('shop');
    expect(slideText((npc.role!.actions![0] as Extract<Action, { do: 'popup' }>).slide)).toBe('Hello');
    expect(g.worlds![0].maps[0].screens[0].variants![0].slide.elements[0].role!.actions!.map((a) => a.id)).toEqual(['npc-talk']);
    expect(migrateGame(JSON.parse(JSON.stringify(g)))).toEqual(g);
  });

  it('an id the list already has is not taken twice', () => {
    const old = oldGame();
    (old.worlds![0].maps[0].screens[0].slide.elements[0].role!.actions![0] as { id: string }).id = 'npc-talk';
    const ids = lists(migrateGame(JSON.parse(JSON.stringify(old)))).npc.map((s) => s.split(':')[0]);
    expect(new Set(ids).size).toBe(3);
    expect(ids.slice(1)).toEqual(['npc-shop', 'npc-talk']);
  });

  it('💬 Talk is kept only on an object’s pop-up: a wheel slice’s, a token’s Spend and a non-pop-up lose it', () => {
    const game = oldGame();
    const wheel = newWheel('W');
    (wheel.segments[0] as { actions?: unknown }).actions = [{ id: 'p', do: 'popup', slide: textSlide('Hi'), talk: true }];
    game.wheels.push(wheel);
    const lever = game.worlds![0].maps[0].screens[0].slide.elements[1].role!;
    lever.actions = [{ id: 'q', do: 'note', text: 'x', talk: true } as never, { id: 'r', do: 'popup', slide: textSlide('?'), talk: 'yes' } as never];
    const g = migrateGame(JSON.parse(JSON.stringify(game)));
    expect(g.wheels.at(-1)!.segments[0].actions![0]).not.toHaveProperty('talk');
    expect(lists(g).lever).toEqual(['lever-talk:popup:talk', 'q:note', 'r:popup']);
    expect(lists(g).npc[0]).toBe('npc-talk:popup:talk');
  });
});

describe('an RPG doorway’s old Leads to and Arrive at become its first 🚪 Go to a screen button (MERGES-3-SPEC §D.3)', () => {
  const shape = (id: string, role: Record<string, unknown>): SlideElement => ({ ...newShapeEl('rect'), id, role }) as unknown as SlideElement;
  /** A game saved before: a door with where it leads and its arrival object, a locked door that also has a plain Go to
   * a screen button to the same screen and a 💬 Talk, a character with a stale `to`, and a door with an `arrive` alone. */
  function oldGame(): Game {
    const game = newGame();
    game.rounds = [newRpgRound(game)];
    const map = game.worlds![0].maps[0];
    const screen = map.screens[0];
    const to = { map: map.id, screen: screen.id };
    screen.slide.elements.push(
      shape('door', { class: 'doorway', to, arrive: 'rock' }),
      shape('gate', { class: 'doorway', to, locked: true, dialogue: textSlide('Halt'), actions: [{ id: 'm', do: 'move', to, who: 'all' }] }),
      shape('npc', { class: 'npc', to }),
      shape('lost', { class: 'doorway', arrive: 'rock' }),
    );
    return game;
  }
  const objs = (g: Game) => Object.fromEntries(g.worlds![0].maps[0].screens[0].slide.elements.map((e) => [e.id, e.role]));

  it('on load: first in the list, `<object>-go`, for the party here, its Arrive at beside it; on every kind; an arrive alone is dropped', () => {
    const old = oldGame();
    const to = { map: old.worlds![0].maps[0].id, screen: old.worlds![0].maps[0].screens[0].id };
    const g = migrateGame(JSON.parse(JSON.stringify(old)));
    const r = objs(g);
    expect(r.door).toEqual({ class: 'doorway', actions: [{ id: 'door-go', do: 'move', to, arrive: 'rock', who: 'party' }] });
    // (Made even beside a plain one to the same screen: both are ways through now. Then 💬 Talk, then the rest.)
    expect(r.gate?.actions?.map((a) => `${a.id}:${a.do}`)).toEqual(['gate-go:move', 'gate-talk:popup', 'm:move']);
    expect(r.gate).toMatchObject({ locked: true });
    expect(r.npc).toEqual({ class: 'npc', actions: [{ id: 'npc-go', do: 'move', to, who: 'party' }] });
    expect(r.lost).toEqual({ class: 'doorway' });
    for (const role of Object.values(r)) {
      expect(role).not.toHaveProperty('to');
      expect(role).not.toHaveProperty('arrive');
    }
    // A migrated entry asks for nobody: its Who is the party.
    expect(needsPlayers(r.npc!.actions![0])).toBe(false);
    expect(migrateGame(JSON.parse(JSON.stringify(g)))).toEqual(g);
  });

  it('a show’s added objects and its steps’ snapshots move the same way, with the same ids', () => {
    const old = oldGame();
    const game = migrateGame(JSON.parse(JSON.stringify(old)));
    const w = game.worlds![0];
    const sc = w.maps[0].screens[0];
    const to = { map: w.maps[0].id, screen: sc.id };
    const session = newSession(game);
    goToRound(session, game, 0);
    session.worlds![w.id].added[sc.id] = [shape('trap', { class: 'doorway', to, arrive: 'x' })];
    const s = JSON.parse(JSON.stringify(session)) as Session;
    const oldScreen = JSON.parse(JSON.stringify(old.worlds![0].maps[0].screens[0]));
    s.actionLog = [{ id: 'L1', ts: 1, text: 'Edit', before: JSON.stringify({ [`screen:${w.id}/${w.maps[0].id}/${sc.id}`]: oldScreen }) }];
    migrateSession(s, game);
    expect(s.worlds![w.id].added[sc.id][0].role).toEqual({ class: 'doorway', actions: [{ id: 'trap-go', do: 'move', to, arrive: 'x', who: 'party' }] });
    const then = JSON.parse(s.actionLog![0].before)[`screen:${w.id}/${w.maps[0].id}/${sc.id}`];
    expect(then.slide.elements.find((e: SlideElement) => e.id === 'door').role).toEqual(objs(game).door);
    const again = JSON.parse(JSON.stringify(s));
    migrateSession(again, game);
    expect(again).toEqual(s);
  });
});

describe('a 🤫 card button pointing at a 🤫 Card, as saved (repair)', () => {
  it('holds no copy of the card (an empty placeholder), drops a bad reference, and lasts “until the round ends” only when pointed', () => {
    const game = newGame();
    game.cards = [{ id: 'tm', name: 'Treasure map', ...textSlide('X marks the spot') }];
    const wheel = newWheel('W');
    (wheel.segments[0] as { actions?: unknown }).actions = [
      // (An older app typed words into its placeholder: the reference wins.)
      { id: 'a', do: 'card', slide: textSlide('Typed in an older app'), saved: 'tm', until: 'round' },
      { id: 'b', do: 'card', slide: textSlide('Own'), saved: 5, until: 'round' },
      { id: 'c', do: 'card', slide: textSlide('Own'), saved: '', until: 'forever' },
      { id: 'd', do: 'card', slide: textSlide('Own'), until: 'host' },
    ];
    game.wheels.push(wheel);
    const g = migrateGame(JSON.parse(JSON.stringify(game)));
    const [a, b, c, d] = g.wheels.at(-1)!.segments[0].actions! as Extract<Action, { do: 'card' }>[];
    expect(a).toEqual({ id: 'a', do: 'card', slide: { background: {}, elements: [] }, saved: 'tm', until: 'round' });
    expect(b).not.toHaveProperty('saved');
    expect(b).not.toHaveProperty('until');
    expect(slideText(b.slide)).toBe('Own');
    expect(c).not.toHaveProperty('saved');
    expect(c).not.toHaveProperty('until');
    expect(d.until).toBe('host');
    expect(migrateGame(JSON.parse(JSON.stringify(g)))).toEqual(g);
  });
});

describe('a show saved before 💬 Talk and 🛒 Shop were buttons (migrateSession)', () => {
  const json = (o: unknown) => JSON.stringify(o);
  const shape = (id: string, role: Record<string, unknown>): SlideElement => ({ ...newShapeEl('rect'), id, role }) as unknown as SlideElement;
  /** The game (moved on load), and a show of it: a guest added during it with a dialogue, a step that kept the screen as
   * it was saved then (old fields), and a move that kept the worlds with the guest the old way (and its Redo). */
  function oldShow() {
    const old = newGame();
    old.rounds = [newRpgRound(old)];
    old.shops = [{ id: 'sh', name: 'Market', currency: 'gold', stock: [] }];
    old.worlds![0].maps[0].screens[0].slide.elements.push(shape('npc', { class: 'npc', dialogue: textSlide('Hello'), shop: 'sh' }));
    const oldScreen = JSON.parse(json(old.worlds![0].maps[0].screens[0]));
    const game = migrateGame(JSON.parse(json(old)));
    const w = game.worlds![0];
    const sc = w.maps[0].screens[0];
    const session = newSession(game);
    goToRound(session, game, 0);
    const st = session.worlds![w.id];
    const guest = () => shape('guest', { class: 'npc', dialogue: textSlide('Hey') });
    st.added[sc.id] = [guest()];
    const worldsThen = JSON.parse(json(session.worlds));
    const s = JSON.parse(json(session)) as Session;
    s.actionLog = [
      { id: 'L1', ts: 1, text: 'Edit Village', before: json({ [`screen:${w.id}/${w.maps[0].id}/${sc.id}`]: oldScreen }) },
      { id: 'L2', ts: 2, text: 'Move', before: json({ worlds: worldsThen }) },
    ];
    s.actionRedo = [{ id: 'R1', ts: 3, text: 'Move', before: json({ worlds: worldsThen }), after: json({ worlds: worldsThen }) }];
    return { game, session: s, w: w.id, sc: sc.id, key: `screen:${w.id}/${w.maps[0].id}/${sc.id}` };
  }
  const ids = (el: { role?: { actions?: { id: string }[] } } | undefined) => el?.role?.actions?.map((a) => a.id);

  it('moves the added objects and the steps’ screens and worlds, with the game’s ids; Undo puts back buttons; a second pass changes nothing', () => {
    const { game, session, w, sc, key } = oldShow();
    migrateSession(session, game);
    expect(ids(session.worlds![w].added[sc][0])).toEqual(['guest-talk']);
    expect(session.worlds![w].added[sc][0].role).not.toHaveProperty('dialogue');
    const screenThen = JSON.parse(session.actionLog![0].before)[key];
    expect(ids(screenThen.slide.elements.find((e: SlideElement) => e.id === 'npc'))).toEqual(['npc-talk', 'npc-shop']);
    expect(ids(game.worlds![0].maps[0].screens[0].slide.elements.find((e) => e.id === 'npc'))).toEqual(['npc-talk', 'npc-shop']);
    for (const json of [session.actionLog![1].before, session.actionRedo![0].before, session.actionRedo![0].after!])
      expect(ids(JSON.parse(json).worlds[w].added[sc][0])).toEqual(['guest-talk']);
    const again = JSON.parse(JSON.stringify(session));
    migrateSession(again, game);
    expect(again).toEqual(session);
    // Undo of each step puts back buttons, not the old fields.
    undoAction(session, game);
    expect(ids(session.worlds![w].added[sc][0])).toEqual(['guest-talk']);
    undoAction(session, game);
    const npc = game.worlds![0].maps[0].screens[0].slide.elements.find((e) => e.id === 'npc')!;
    expect(ids(npc)).toEqual(['npc-talk', 'npc-shop']);
    expect(npc.role).not.toHaveProperty('dialogue');
  });

  it('a snapshot that won’t parse is left as it is', () => {
    const { game, session } = oldShow();
    session.actionRedo = [{ id: 'bad', ts: 4, text: 'Broken', before: '{nope' }];
    migrateSession(session, game);
    expect(session.actionRedo[0].before).toBe('{nope');
  });
});

describe('a 🎲 Roll dice button remembers saved dice by id (MERGES-3-SPEC §L.3)', () => {
  const plain = (g: unknown) => JSON.parse(JSON.stringify(g));
  const fate = { id: 'fate', name: 'Fate dice', showTotal: true, dice: [{ id: 'fd', sides: 6, count: 4 }] };
  /** The golden old game with saved "Fate dice" and a 🎲 Roll dice button saying `dice` in each kind of button list. */
  function withButtons(dice: string, extra: Record<string, unknown> = {}) {
    const g = plain(OLD_GAME_FILE);
    const roll = (id: string) => ({ id, do: 'dice', dice, ...extra });
    g.rounds[3].spaces[0].onLand.push(roll('sp'));
    g.wheels[0].segments[0].actions.push(roll('sl'));
    g.items[0].onUse.push(roll('tk'));
    g.worlds[0].maps[0].screens[0].slide.elements[0].role.actions.push(roll('ob'));
    g.dice = [
      plain(fate),
      {
        id: 'other',
        name: 'Faces',
        showTotal: true,
        dice: [{ id: 'die', sides: 1, count: 1, customFaces: [{ label: '1', actions: [roll('fc')] }] }],
        totalOutcomes: [{ id: 't1', min: 1, max: 1, outcome: { label: 'x', actions: [roll('tt')] } }],
      },
    ];
    return g;
  }
  const rolls = (g: Game) => allActions(g).flatMap((a) => (a.do === 'dice' ? [a] : []));

  it('links one by the dice’s id or exact name, in every kind of button list', () => {
    for (const dice of ['fate', 'Fate dice']) {
      const r = rolls(migrateGame(withButtons(dice)));
      expect(r.map((a) => a.id).sort()).toEqual(['fc', 'ob', 'sl', 'sp', 'tk', 'tt']);
      for (const a of r) expect(a).toEqual({ id: a.id, do: 'dice', dice: 'Fate dice', diceId: 'fate' });
    }
  });

  it('not by a name in another case, and dice typed in stay as they are', () => {
    for (const dice of ['fate dice', ' Fate dice', '2d6', 'd20', ''])
      for (const a of rolls(migrateGame(withButtons(dice)))) expect(a).toEqual({ id: a.id, do: 'dice', dice });
  });

  it('one already linked gets the dice’s name as it is now (an older app matches by it); deleted dice stay linked', () => {
    for (const a of rolls(migrateGame(withButtons('Old name', { diceId: 'fate' })))) expect(a).toMatchObject({ dice: 'Fate dice', diceId: 'fate' });
    for (const a of rolls(migrateGame(withButtons('Gone', { diceId: 'gone' })))) expect(a).toMatchObject({ dice: 'Gone', diceId: 'gone' });
    // (A broken id goes, and the name links it again.)
    for (const a of rolls(migrateGame(withButtons('Fate dice', { diceId: 7 })))) expect(a).toMatchObject({ dice: 'Fate dice', diceId: 'fate' });
  });

  it('a second run changes nothing, so the undo history goes on', () => {
    const once = migrateGame(withButtons('Fate dice'));
    const text = JSON.stringify(once);
    expect(migrateGame(plain(once))).toEqual(once);
    expect(migrationKeeps(migrateGame(JSON.parse(text)), text)).toBe(true);
  });

  it('dice renamed since the last load: the name is brought up to date, and the undo history goes on', () => {
    const once = migrateGame(withButtons('Fate dice'));
    once.dice[0].name = 'Chaos dice';
    const text = JSON.stringify(once);
    const again = migrateGame(JSON.parse(text));
    for (const a of rolls(again)) expect(a).toMatchObject({ dice: 'Chaos dice', diceId: 'fate' });
    expect(migrationKeeps(again, text)).toBe(true);
    const third = JSON.stringify(again);
    expect(migrationKeeps(migrateGame(JSON.parse(third)), third)).toBe(true);
  });

  it('buttons that roll the dice by name without a link are linked just before a rename (linkButtonsTo), no others', () => {
    const g = migrateGame(withButtons('2d6'));
    const [sp, sl, tk, ob] = ['sp', 'sl', 'tk', 'ob'].map((id) => rolls(g).find((a) => a.id === id)!);
    // (Typed before the dice had that name; by their id; another dice's name; standard dice.)
    Object.assign(sp, { dice: 'Fate dice' });
    Object.assign(sl, { dice: 'fate' });
    Object.assign(tk, { dice: 'Faces' });
    const fate = g.dice[0];
    expect(
      unlinkedButtonsOf(g, fate)
        .map((a) => a.id)
        .sort(),
    ).toEqual(['sl', 'sp']);
    linkButtonsTo(g, fate);
    for (const a of [sp, sl]) expect(a).toMatchObject({ dice: 'Fate dice', diceId: 'fate' });
    expect(tk).toEqual({ id: 'tk', do: 'dice', dice: 'Faces' });
    expect(ob).toEqual({ id: 'ob', do: 'dice', dice: '2d6' });
    expect(unlinkedButtonsOf(g, fate)).toEqual([]);
    // (Two dice of one name: a button rolls the first, so only the first links it.)
    Object.assign(ob, { dice: 'Faces' });
    g.dice.push({ ...plain(g.dice[1]), id: 'twin' });
    expect(unlinkedButtonsOf(g, g.dice[2]).map((a) => a.id)).toEqual([]);
    expect(
      unlinkedButtonsOf(g, g.dice[1])
        .map((a) => a.id)
        .sort(),
    ).toEqual(['ob', 'tk']);
  });

  it('renamed (renameDice): buttons that roll them by the old name or say the new one are linked, so a load has nothing to link', () => {
    const g = migrateGame(withButtons('2d6'));
    const [sp, sl, tk] = ['sp', 'sl', 'tk'].map((id) => rolls(g).find((a) => a.id === id)!);
    // (By the old name; typed as the new name before any dice had it; another name.)
    Object.assign(sp, { dice: 'Fate dice' });
    Object.assign(sl, { dice: 'Luck' });
    Object.assign(tk, { dice: 'Chaos' });
    renameDice(g, g.dice[0], 'Luck');
    expect(g.dice[0].name).toBe('Luck');
    // (Linked with the name they had then: a load or a file written brings it up to date, which keeps the history.)
    expect(sp).toMatchObject({ dice: 'Fate dice', diceId: 'fate' });
    expect(sl).toMatchObject({ dice: 'Luck', diceId: 'fate' });
    expect(tk).toEqual({ id: 'tk', do: 'dice', dice: 'Chaos' });
    const text = JSON.stringify(g);
    expect(migrationKeeps(migrateGame(JSON.parse(text)), text)).toBe(true);
    // (Without the link after it, the load would link `sl`, and the undo history would start again.)
    const unlinked = JSON.parse(text) as Game;
    delete rolls(unlinked).find((a) => a.id === 'sl')!.diceId;
    const plainUnlinked = JSON.stringify(unlinked);
    expect(migrationKeeps(migrateGame(JSON.parse(plainUnlinked)), plainUnlinked)).toBe(false);
  });

  it('a new Roll dice button’s "d20" links saved dice of that name (setButtonDice), so a load has nothing to link', () => {
    const g = migrateGame(withButtons('2d6'));
    g.dice[0].name = 'd20';
    const sp = rolls(g).find((a) => a.id === 'sp')!;
    setButtonDice(g, sp, 'd20');
    expect(sp).toMatchObject({ dice: 'd20', diceId: 'fate' });
    const text = JSON.stringify(g);
    expect(migrationKeeps(migrateGame(JSON.parse(text)), text)).toBe(true);
  });

  it('a 👹 Boss space, an enemy and pasted buttons link saved dice named “d6” as they come in (linkDiceIn), so a load has nothing to link', () => {
    const g = migrateGame(withButtons('2d6'));
    g.dice[0].name = 'd6';
    const space = (g.rounds[3] as BoardGameRound).spaces[0];
    applySpaceKind(space, 'boss', { dice: g.dice });
    expect(space.onLand?.find((a) => a.do === 'dice')).toMatchObject({ dice: 'd6', diceId: 'fate' });
    const role = enemyRole(g);
    expect(role.actions?.[0]).toMatchObject({ dice: 'd6', diceId: 'fate' });
    g.worlds![0].maps[0].screens[0].slide.elements[0].role!.actions!.push(...role.actions!);
    // (Copied as “d6” while no dice had that name, pasted here: linked too. Ones of another name stay as they are.)
    const pasted = addCopied(g, [
      { id: 'p1', do: 'dice', dice: 'd6' },
      { id: 'p2', do: 'dice', dice: 'd20' },
    ] as Action[]).pasted;
    expect(pasted).toEqual([
      { id: 'p1', do: 'dice', dice: 'd6', diceId: 'fate' },
      { id: 'p2', do: 'dice', dice: 'd20' },
    ]);
    space.onLand!.push(...pasted);
    const text = JSON.stringify(g);
    expect(migrationKeeps(migrateGame(JSON.parse(text)), text)).toBe(true);
  });

  describe('what a paste or an import brings in, into a game with saved dice named “d6”', () => {
    const keeps = (g: Game) => {
      const text = JSON.stringify(g);
      return migrationKeeps(migrateGame(JSON.parse(text)), text);
    };
    const d6 = { id: 'six', name: 'd6', showTotal: true, dice: [{ id: 'sd', sides: 6, count: 1 }] };
    /** A game with saved dice “d6” (and, for a board-game round to go on, one with no spaces' buttons). */
    const target = () => {
      const g = migrateGame(plain(newGame()));
      g.dice.push(plain(d6));
      return migrateGame(plain(g));
    };
    /** A game of no saved dice, with a round of its own, as copied. */
    const source = (round: (g: Game) => Round) => {
      const g = migrateGame(plain(newGame()));
      g.rounds.push(round(g));
      return migrateGame(plain(g));
    };
    const rpgWithEnemy = (g: Game) => {
      const r = miniQuestRound(g);
      const el = g.worlds![0].maps[0].screens[0].slide.elements[0];
      el.role = { ...(el.role ?? {}), ...enemyRole(g), actions: [...(el.role?.actions ?? []), ...enemyRole(g).actions!] };
      return r;
    };

    it('a board-game round (its Move by d6, a 👹 Boss space) and an RPG round (an enemy): linked as they come in', () => {
      const a = source((g) => {
        const r = newBoardGameRound('Board');
        applySpaceKind(r.spaces[1], 'boss', { dice: g.dice });
        return r;
      });
      const b = target();
      const round = addBundledRound(b, bundleRound(a, a.rounds.at(-1)!)) as BoardGameRound;
      expect(round.mover).toEqual({ kind: 'dice', dice: 'd6', diceId: 'six' });
      expect(round.spaces[1].onLand?.find((x) => x.do === 'dice')).toMatchObject({ dice: 'd6', diceId: 'six' });
      expect(keeps(b)).toBe(true);
      const q = source(rpgWithEnemy);
      expect(keeps(q)).toBe(true);
      addBundledRound(b, bundleRound(q, q.rounds.at(-1)!));
      expect(keeps(b)).toBe(true);
      // Imported again: the world that came in is this game's, linked or not (no “(copy)”).
      const copied: string[] = [];
      addBundledRound(b, bundleRound(q, q.rounds.at(-1)!), undefined, copied);
      expect([copied, b.worlds?.length]).toEqual([[], 1]);
      expect(keeps(b)).toBe(true);
    });

    it('a wheel or a token a pasted button brings along: linked as it comes in, and pasted again, this game’s own', () => {
      const wheel = { ...newWheel('Luck'), id: 'luck' };
      wheel.segments[0].actions = [{ id: 'r1', do: 'dice', dice: 'd6' }];
      const potion = { id: 'potion', name: 'Potion', type: 'number', start: 0, min: 0, audience: 'sheet', onUse: [{ id: 'r2', do: 'dice', dice: 'd6' }] };
      const held = { wheels: [wheel], dice: [], statFields: [potion], shops: [], cards: [], media: [] } as unknown as Parameters<typeof addCopied>[2];
      const b = target();
      const buttons = [
        { id: 'spin', do: 'wheel', wheel: 'luck' },
        { id: 'give', do: 'stat', field: 'potion', op: 'add', amount: 1, who: 'ask' },
      ] as Action[];
      const space = () => (b.rounds.at(-1) as BoardGameRound).spaces[1];
      b.rounds.push(Object.assign(newBoardGameRound('Board'), { mover: { kind: 'step' } }));
      const once = addCopied(b, buttons, held);
      space().onLand = once.pasted;
      expect([b.wheels.find((w) => w.id === 'luck')?.segments[0].actions?.[0], b.statFields?.find((f) => f.id === 'potion')?.onUse?.[0]]).toEqual([
        { id: 'r1', do: 'dice', dice: 'd6', diceId: 'six' },
        { id: 'r2', do: 'dice', dice: 'd6', diceId: 'six' },
      ]);
      expect(keeps(b)).toBe(true);
      const twice = addCopied(b, buttons, held);
      expect([twice.said, b.wheels.filter((w) => w.name.startsWith('Luck')).length, b.statFields?.filter((f) => f.name.startsWith('Potion')).length]).toEqual([
        '',
        1,
        1,
      ]);
      space().onLand!.push(...twice.pasted.map((a, i) => ({ ...a, id: `again${i}` })));
      expect(keeps(b)).toBe(true);
    });

    it('copied and pasted in a game whose own wheel rolls “d6” unlinked (left for the load): still this game’s own', () => {
      const b = target();
      const wheel = { ...newWheel('Luck'), id: 'luck' };
      wheel.segments[0].actions = [{ id: 'r1', do: 'dice', dice: 'd6' }];
      b.wheels.push(wheel);
      const r = newBoardGameRound('Board');
      const spin: Action = { id: 'spin', do: 'wheel', wheel: 'luck' };
      r.spaces[1].onLand = [spin];
      b.rounds.push(r);
      const held = { wheels: [plain(wheel)], dice: [], statFields: [], shops: [], cards: [], media: [] } as unknown as Parameters<typeof addCopied>[2];
      const copied: string[] = [];
      addBundledRound(b, bundleRound(b, r), undefined, copied);
      expect([addCopied(b, [spin], held).said, copied, b.wheels.filter((w) => w.name.startsWith('Luck')).length]).toEqual(['', [], 1]);
    });
  });

  it('deleted (linkDiceGoing first): their buttons, by name too, stay linked saying their name now, so they are flagged', () => {
    const g = migrateGame(withButtons('Fate dice'));
    const [sp, sl, tk] = ['sp', 'sl', 'tk'].map((id) => rolls(g).find((a) => a.id === id)!);
    // (Renamed since the link: `dice` still says the old name. One rolls them by name, unlinked; one other dice.)
    g.dice[0].name = 'Chaos dice';
    Object.assign(sl, { dice: 'Chaos dice' });
    delete sl.diceId;
    Object.assign(tk, { dice: 'Faces' });
    delete tk.diceId;
    expect(sp).toMatchObject({ dice: 'Fate dice', diceId: 'fate' });
    linkDiceGoing(g, g.dice[0]);
    g.dice = g.dice.filter((d) => d.id !== 'fate');
    for (const a of [sp, sl]) {
      expect(a).toMatchObject({ dice: 'Chaos dice', diceId: 'fate' });
      expect(describeAction(g, a)).toBe('Roll Chaos dice');
      expect(actionProblem(g, a)).toBe('Those dice no longer exist');
    }
    expect(tk).toEqual({ id: 'tk', do: 'dice', dice: 'Faces' });
    expect(actionProblem(g, tk)).toBeNull();
  });

  it('a file written after a rename says the dice’s name now (diceNamesNow, as Save and the pack write it), the game left as it is', () => {
    const once = migrateGame(withButtons('Fate dice'));
    once.dice[0].name = 'Chaos dice';
    const before = JSON.stringify(once);
    for (const indent of [undefined, 2]) {
      const written = JSON.parse(JSON.stringify(once, diceNamesNow(once), indent)) as Game;
      for (const a of rolls(written)) expect(a).toMatchObject({ dice: 'Chaos dice', diceId: 'fate' });
      // (Nothing else changes: it opens as the game does.)
      expect(migrateGame(written)).toEqual(migrateGame(JSON.parse(before)));
    }
    expect(JSON.stringify(once)).toBe(before);
  });
});

describe('a 👁 Show / 🙈 Hide aimed at How to win as saved (MERGES-3-SPEC §W.3, W2)', () => {
  /** A game whose wheel slices each hold one of `list` (the load repairs every button list alike). */
  const load = (list: unknown[]): Action[] => {
    const game = newGame();
    game.wheels = [
      { id: 'w', name: 'Chance', segments: list.map((a, i) => ({ id: `s${i}`, label: `${i}`, color: '#f00', weight: 1, actions: [a] })) },
    ] as Game['wheels'];
    return migrateGame(JSON.parse(JSON.stringify(game))).wheels[0].segments.map((s) => s.actions![0]);
  };

  it('`win: true` survives a load; anything else in it goes', () => {
    expect(
      load([
        { id: 'a', do: 'reveal', win: true },
        { id: 'b', do: 'hide', win: 'yes' },
      ]),
    ).toEqual([
      { id: 'a', do: 'reveal', win: true },
      { id: 'b', do: 'hide' },
    ]);
  });

  it('with a `screen` beside it, it is not a map-screen button; with a space too, one is kept (SHOW_TARGETS’ order)', () => {
    const [withScreen, withSpace] = load([
      { id: 'a', do: 'hide', win: true, screen: { map: 'm', screen: 'x' } },
      { id: 'b', do: 'reveal', win: true, space: 's1' },
    ]);
    expect(showScreen(withScreen)).toBeUndefined();
    expect(withSpace).toEqual({ id: 'b', do: 'reveal', space: 's1' });
    expect(SHOW_TARGETS.indexOf('space')).toBeLessThan(SHOW_TARGETS.indexOf('win'));
  });
});

describe('a board game zone’s Buttons list (MERGES-3-SPEC §Z.3)', () => {
  const plain = (g: unknown) => JSON.parse(JSON.stringify(g));
  /** The golden old game with a Shadow Realm whose list is `actions`. */
  const withZone = (actions: unknown) => {
    const g = plain(OLD_GAME_FILE);
    g.rounds[3].zones = [{ id: 'z', name: 'Shadow Realm', slide: { background: {}, elements: [] }, actions }];
    return g;
  };
  const zone = (g: Game) => (g.rounds[3] as BoardGameRound).zones[0];

  it('keeps entries that are buttons, each with an id of its own; no list stays none', () => {
    const m = migrateGame(withZone([{ id: 'a', do: 'note', text: 'Roll a 6' }, 'junk', { id: 'a', do: 'note', text: 'Twin' }]));
    expect(zone(m).actions!.map((a) => (a.do === 'note' ? a.text : a.do))).toEqual(['Roll a 6', 'Twin']);
    expect(new Set(zone(m).actions!.map((a) => a.id)).size).toBe(2);
    const bare = plain(OLD_GAME_FILE);
    bare.rounds[3].zones = [{ id: 'z', name: 'Shadow Realm', slide: { background: {}, elements: [] } }];
    expect('actions' in zone(migrateGame(bare))).toBe(false);
    // (A list that isn't one: empty.)
    expect(zone(migrateGame(withZone('nope'))).actions).toEqual([]);
  });

  it('its buttons get what every list’s get: a known sound cue, a Roll dice button linked to its saved dice', () => {
    const g = withZone([
      { id: 's', do: 'sound', media: 'm1', cue: 'nope' },
      { id: 'r', do: 'dice', dice: 'Fate dice' },
    ]);
    g.dice = [{ id: 'fate', name: 'Fate dice', showTotal: true, dice: [{ id: 'fd', sides: 6, count: 4 }] }];
    const m = migrateGame(g);
    expect(zone(m).actions).toEqual([
      { id: 's', do: 'sound', media: 'm1' },
      { id: 'r', do: 'dice', dice: 'Fate dice', diceId: 'fate' },
    ]);
    expect(allActions(m).map((a) => a.id)).toEqual(expect.arrayContaining(['s', 'r']));
    // (A second run changes nothing.)
    expect(migrateGame(plain(m))).toEqual(m);
  });

  it('a show saved before tokens: a board step’s zone buttons follow the tokens as its spaces’ do', () => {
    const g = withZone([]);
    g.items = [{ id: 'ring', name: 'Ring', stackable: false }];
    g.statFields = [{ id: 'gold', name: 'Gold', type: 'number', start: 0, audience: 'hud' }];
    const game = migrateGame(g);
    const ring = game.statFields!.find((f) => f.name === 'Ring')!.id;
    const give = { id: 'x', do: 'item', item: 'ring', qty: 1, op: 'give' };
    const s: any = plain(newSession(game));
    const board = {
      spaces: [{ id: 's1', name: 'Start', x: 0, y: 0, color: '#fff', next: [], onLand: [give] }],
      start: null,
      zones: [{ id: 'z', actions: [give] }],
    };
    s.actionLog = [{ id: 'L1', ts: 1, text: 'Deleted space', before: JSON.stringify({ [`board:${game.rounds[3].id}`]: board }) }];
    migrateSession(s, game);
    const kept = JSON.parse(s.actionLog[0].before)[`board:${game.rounds[3].id}`];
    expect(kept.zones[0].actions[0]).toEqual(kept.spaces[0].onLand[0]);
    expect(JSON.stringify(kept.zones[0].actions[0])).toContain(ring);
  });
});

describe('a button’s Needs a token in saved games (HOST-UX-SPEC 4.5)', () => {
  it('keeps a good one, tidies its count and tick, and drops one naming no token', () => {
    const g = jeopardyGame();
    g.statFields = [
      {
        id: 'scroll',
        name: 'Scroll',
        type: 'number',
        audience: 'sheet',
        onUse: [
          { id: 'a', do: 'note', text: 'x', needs: { token: 'key', qty: 2, uses: true } },
          { id: 'b', do: 'note', text: 'x', needs: { token: 'key', qty: 1, uses: 'yes' } as never },
          { id: 'c', do: 'note', text: 'x', needs: { token: '' } },
          { id: 'd', do: 'note', text: 'x', needs: 'key' as never },
          { id: 'e', do: 'note', text: 'x' },
        ],
      },
    ];
    const onUse = migrateGame(JSON.parse(JSON.stringify(g))).statFields!.find((f) => f.id === 'scroll')!.onUse!;
    expect(onUse.map((a) => a.needs)).toEqual([{ token: 'key', qty: 2, uses: true }, { token: 'key' }, undefined, undefined, undefined]);
    expect(onUse.every((a) => !('needs' in a) || a.needs)).toBe(true);
  });
});
