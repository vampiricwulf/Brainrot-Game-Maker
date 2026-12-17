import { describe, expect, it, vi } from 'vitest';
import { announce } from '../../lib/announce';
import { clipboard } from '../../lib/clipboard.svelte';
import { applyScore, newSession, openClue, undo } from '../../lib/session';
import { addItem, livePictureItem, liveTextItem, setCover } from '../../lib/stageitems';
import { jeopardyGame } from '../../lib/testgame';
import { judgeAll, toReveals, wagerShow, WAGER_REF } from '../../lib/wagertile.fixtures';
import { valueHidden } from '../../lib/hidden';
import type { BoardRound } from '../../lib/model';
import { leaveWagerTile, openWagerTile, redoAction, stepText, undoAction } from '../../lib/toolset';
import {
  addText,
  deleteItem,
  duplicate,
  hideAllAgain,
  itemMenu,
  nudgeItem,
  pasteItems,
  placeVideo,
  rankHook,
  showAll,
  showNext,
  showValue,
  uncover,
  valueAway,
  valueTitle,
  valueTurn,
} from './stageops';

vi.mock('../../lib/announce', async (real) => ({ ...(await real<typeof import('../../lib/announce')>()), announce: vi.fn() }));

const said = () => vi.mocked(announce).mock.calls.map((c) => c[0]);

describe('stage items said to a screen reader', () => {
  it('says what was added, taken off, copied, moved and uncovered, by what it is and its cover, never its words', () => {
    const game = jeopardyGame();
    const session = newSession(game);
    vi.mocked(announce).mockClear();
    const a = addText(session, 'k', 'The secret answer');
    const b = addText(session, 'k', 'Another secret');
    setCover(a, { look: 'card' });
    setCover(b, { look: 'card', label: 'Mystery' });
    expect(said()[0]).toMatch(/^Text box added to the stage, picked/);
    nudgeItem(session, a.id, 10, 0);
    expect(vi.mocked(announce)).toHaveBeenLastCalledWith('Moved', 'nudge');
    uncover(session, a.id, true, '1');
    expect(said().at(-1)).toBe('Shown 1');
    uncover(session, a.id, false);
    // (Its number isn't known here: a cover's own label is.)
    expect(said().at(-1)).toBe('Hidden an item again');
    uncover(session, b.id);
    expect(said().at(-1)).toBe('Shown Mystery');
    uncover(session, b.id, false);
    expect(showAll(game, session, undefined, [a, b])).toBe(2);
    expect(said().at(-1)).toBe('Shown all 2');
    expect(hideAllAgain(game, session, undefined, [a, b])).toBe(2);
    expect(said().at(-1)).toBe('Hidden all 2 again');
    duplicate(session, a.id, 'k');
    expect(said().at(-1)).toMatch(/copied/);
    expect(deleteItem(session, a.id)).toBe(true);
    expect(said().at(-1)).toMatch(/taken off the stage$/);
    expect(said().join(' ')).not.toMatch(/secret/i);
  });
});

describe('a video put on the stage', () => {
  it('is said with Space, is one step, and Undo takes it off, Redo puts it back', () => {
    const game = jeopardyGame();
    const session = newSession(game);
    vi.mocked(announce).mockClear();
    const el = placeVideo(session, 'k', 'm_clip', { w: 480, h: 360 }, { x: 500, y: 400 });
    expect(said().at(-1)).toBe('Video added to the stage, picked: Space plays it, drag it to move it, Delete takes it off');
    expect(session.actionLog?.map((a) => a.text)).toEqual(['Put a video on the stage']);
    expect(session.stageItems?.k?.map((e) => e.id)).toEqual([el.id]);
    undoAction(session);
    expect(session.stageItems?.k ?? []).toEqual([]);
    redoAction(session);
    expect(session.stageItems?.k?.map((e) => e.id)).toEqual([el.id]);
  });
});

describe('a video’s menu on the stage', () => {
  const none = () => {};
  const run = (playing?: { paused: boolean; toggle: () => void; restart: () => void } | null) => ({
    edit: none,
    advanced: none,
    picked: none,
    copy: none,
    playing,
  });
  const labels = (m: ReturnType<typeof itemMenu>) => m.map((e) => ('heading' in e ? `# ${e.heading}` : 'label' in e ? e.label : '—'));

  it('wears 🎞️, and with its row given, ▶ Play (or ⏸ Pause) and ⏮ From the start come first', () => {
    const session = newSession(jeopardyGame());
    const v = placeVideo(session, 'k', 'm_clip', { w: 480, h: 360 });
    const toggle = vi.fn();
    const restart = vi.fn();
    const menu = itemMenu(session, v.id, 'k', run({ paused: true, toggle, restart }));
    expect(labels(menu).slice(0, 4)).toEqual(['# 🎞️ Video on the stage', '▶ Play', '⏮ From the start', '⚙ Edit the video… (style, size, layers)']);
    expect(menu[1]).toMatchObject({ keys: 'Space' });
    (menu[1] as { onclick: () => void }).onclick();
    (menu[2] as { onclick: () => void }).onclick();
    expect([toggle.mock.calls.length, restart.mock.calls.length]).toEqual([1, 1]);
    // (Playback isn't a step of the action log.)
    expect(session.actionLog?.map((a) => a.text)).toEqual(['Put a video on the stage']);
    expect(labels(itemMenu(session, v.id, 'k', run({ paused: false, toggle, restart })))[1]).toBe('⏸ Pause');
  });

  it('has neither without its row, and a picture never has them', () => {
    const session = newSession(jeopardyGame());
    const v = placeVideo(session, 'k', 'm_clip', { w: 480, h: 360 });
    const pic = livePictureItem('m_pic', { w: 400, h: 300 });
    addItem(session, 'k', pic);
    const playing = { paused: true, toggle: none, restart: none };
    for (const m of [itemMenu(session, v.id, 'k', run()), itemMenu(session, pic.id, 'k', run(playing))])
      expect(labels(m).filter((l) => /Play|Pause|From the start/.test(l))).toEqual([]);
    expect(labels(itemMenu(session, pic.id, 'k', run()))[0]).toBe('# 🖼️ Picture on the stage');
  });
});

describe('items pasted on the stage', () => {
  it('names a pasted picture by what it is, never its file or an editor’s layer name, and a text box gets no name', () => {
    const game = jeopardyGame();
    const session = newSession(game);
    const was = clipboard.elements;
    // (As copied in the editor: the picture named after its file, the text box renamed in Layers.)
    clipboard.elements = [
      { ...livePictureItem('m_secret', { w: 400, h: 300 }), name: 'secret-zqxw.png', gives: { token: 'prize-zqxw' } },
      { ...liveTextItem('The answer'), name: 'The answer layer' },
    ];
    try {
      expect(pasteItems(game, session, 'k')).toBeTruthy();
      const pasted = session.stageItems?.k ?? [];
      expect(pasted.map((el) => el.kind)).toEqual(['image', 'text']);
      expect(pasted[0].name).toBe('Picture');
      expect(pasted[1].name).toBeUndefined();
      // (Nor what a tile's picture gives, its 💠 Prize.)
      expect(pasted[0].gives).toBeUndefined();
      expect(JSON.stringify(pasted)).not.toMatch(/zqxw|layer/);
    } finally {
      clipboard.elements = was;
    }
  });
});

describe('🏅 a ranked cover uncovered', () => {
  it('opens 🏅 Rank on it by its label: one uncovered (Q, its button, a click), not all at once, nor one covered again', () => {
    const game = jeopardyGame();
    const session = newSession(game);
    const a = addText(session, 'k', 'Under it');
    const b = addText(session, 'k', 'Another');
    const c = addText(session, 'k', 'Plain');
    setCover(a, { look: 'card', label: 'Scenario 1', ranked: true });
    setCover(b, { look: 'card', ranked: true });
    setCover(c, { look: 'card' });
    const asked: string[] = [];
    rankHook.open = (r) => asked.push(`${r.id} ${r.label}`);
    try {
      showNext(game, session, undefined, [a, b, c]);
      expect(asked).toEqual([`${a.id} Scenario 1`]);
      uncover(session, a.id, false, 'Scenario 1', true);
      expect(asked).toHaveLength(1);
      uncover(session, c.id, true, '3');
      expect(asked).toHaveLength(1);
      uncover(session, b.id, true, '2', true);
      expect(asked.at(-1)).toBe(`${b.id} 2`);
      uncover(session, b.id, false);
      expect(showAll(game, session, undefined, [a, b, c])).toBe(2);
      expect(asked).toHaveLength(2);
    } finally {
      rankHook.open = undefined;
    }
  });
});

describe('👁 Show value', () => {
  const REF = { round: 0, cat: 0, row: 1 };
  /** A board whose second tile, worth 777, has its value hidden. */
  function setup() {
    const game = jeopardyGame();
    const round = game.rounds[0] as BoardRound;
    round.categories[0].title = 'Memes';
    const clue = round.categories[0].clues[1];
    Object.assign(clue, { value: 777, hideValue: true });
    game.players = [{ id: 'a', name: 'Ann', color: '#e6194b' }];
    const session = newSession(game);
    session.intro = null;
    vi.mocked(announce).mockClear();
    return { game, session, round, clue, hidden: () => valueHidden(session, round.id, clue) };
  }

  it('is one step, its Undo and Redo that board’s values alone; one window’s words never hold the value', () => {
    const { game, session, round, hidden } = setup();
    // (Another board's, and a slide's card, shown since: an Undo of this one leaves them.)
    showValue(game, session, REF, true);
    expect([hidden(), session.actionLog?.length, said().at(-1)]).toEqual([false, 1, 'Value shown: Memes $777']);
    session.reveals!['value:other/x'] = true;
    session.reveals!['item:e1'] = true;
    const shown = session.actionLog!.at(-1)!;
    expect([stepText(shown, false), stepText(shown, true)]).toEqual(['Show value: Memes $777', 'Show value: Memes ? (row 2)']);
    undoAction(session, game);
    expect([hidden(), session.reveals]).toEqual([true, { 'value:other/x': true, 'item:e1': true }]);
    redoAction(session, game);
    expect([hidden(), session.reveals]).toEqual([
      false,
      { [`value:${round.id}/${(game.rounds[0] as BoardRound).categories[0].clues[1].id}`]: true, 'value:other/x': true, 'item:e1': true },
    ]);
    showValue(game, session, REF, false);
    expect([hidden(), said().at(-1)]).toEqual([true, 'Value hidden again: Memes']);
    // (Logged while the value showed: its words for one window still don't hold it.)
    expect(stepText(session.actionLog!.at(-1)!, true)).toBe('Hide value: Memes ? (row 2)');
  });

  it('is offered while the value is hidden in play and no points show it; else V says why', () => {
    const { game, session, clue } = setup();
    expect(valueTurn(game, session, REF)).toEqual({ shown: false });
    expect(valueTurn(game, session, { ...REF, row: 0 })).toEqual({ why: 'This tile’s value isn’t hidden' });
    showValue(game, session, REF, true);
    expect(valueTurn(game, session, REF)).toEqual({ shown: true });
    showValue(game, session, REF, false);
    applyScore(session, game, ['a'], 777, 'x', clue.id);
    expect(valueTurn(game, session, REF)).toEqual({ why: 'Its value shows while its points count' });
    undo(session);
    expect(valueTurn(game, session, REF)).toEqual({ shown: false });
    clue.empty = true;
    expect(valueTurn(game, session, REF)).toEqual({ why: 'This tile’s value isn’t hidden' });
  });

  it('is not offered on a tile open and played for a wager; on the board it is', () => {
    const { game, session, clue } = setup();
    clue.type = 'dailyDouble';
    expect(valueTurn(game, session, REF)).toEqual({ shown: false });
    openClue(session, REF, game);
    expect(valueTurn(game, session, REF)).toEqual({ why: 'This tile is played for a wager: its value shows once it’s judged' });
    // (Another tile of the board isn't.)
    Object.assign((game.rounds[0] as BoardRound).categories[1].clues[0], { hideValue: true });
    expect(valueTurn(game, session, { round: 0, cat: 1, row: 0 })).toEqual({ shown: false });
  });

  it('is not offered on a 💰 Everyone wagers tile while it’s up, until a judgment shows it', () => {
    const { game, session, clue } = wagerShow();
    clue.hideValue = true;
    expect(valueTurn(game, session, WAGER_REF)).toEqual({ shown: false });
    openWagerTile(session, game, WAGER_REF);
    expect(valueTurn(game, session, WAGER_REF)).toEqual({ why: 'This tile is played for a wager: its value shows once it’s judged' });
    leaveWagerTile(session, game);
    expect(valueTurn(game, session, WAGER_REF)).toEqual({ shown: false });
    toReveals(session, game);
    judgeAll(session, game);
    expect(valueTurn(game, session, WAGER_REF)).toEqual({ why: 'Its value shows while its points count' });
  });

  it('says in its tooltip what viewers see in the value’s place', () => {
    const { game, clue } = setup();
    expect(valueTitle(game, REF, false, false)).toBe('Shows this tile’s value to everyone, on the board and here (V). Giving points shows it too.');
    expect(valueTitle(game, REF, false, true)).toBe('Viewers see “?” in its place until you show it (V). Giving points shows it too.');
    clue.tileFace = { text: 'Mystery' };
    expect(valueTitle(game, REF, true, true)).toBe('Viewers see “Mystery” in its place again (V)');
    expect([valueAway(clue), valueAway({})]).toEqual(['Viewers see “Mystery” until you show it', 'Viewers see “?” until you show it']);
  });
});
