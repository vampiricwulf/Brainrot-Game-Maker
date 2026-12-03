// 🎁 Question rewards: a board question gives counters and items to each player judged right, as the tile, its
// category or its row says (in that order), riding on the right answer's score event so Undo, ⇄ Switch, 📜 Log toggles
// and ⇄ Give to… take it back or move it with the points.
import { describe, expect, it } from 'vitest';
import { jeopardyGame } from './testgame';
import { clueOnRight, migrateGame, newId, setSlideText, type Action, type BoardRound, type Game, type ItemDef, type StatField } from './model';
import { deleteRow, duplicateCategory, insertRow, moveCategory, moveRow, pasteCategory, setRowCount } from './ops';
import {
  applyScore,
  attachGains,
  backToBoard,
  clueName,
  giveTo,
  describeStep,
  judgePartner,
  logZero,
  migrateSession,
  newSession,
  openClue,
  redo,
  removePlayer,
  restorePlayer,
  rewardFor,
  switchPast,
  switchVerdict,
  tilePrize,
  tileReward,
  toggleEvent,
  toolOnlyClue,
  undo,
} from './session';
import { addStat, closeClue, inventory, logged, newStatField, reopenClue, setStat, statNumber, syncGains, takeItem, undoAction } from './toolset';
import { gainFor, rewardBadge, rewardWords } from './rewards';
import { allActions } from './refs';
import { rewardProblems } from './validate';
import { PANEL_VIEWER, STAGE_VIEWER } from './visibility';
import { groupPops } from '../play/flow';
import { partnerRoles, setPartner, setPartnerGame } from './partner';

const stat = (field: string, amount = 1): Action => ({ id: newId(), do: 'stat', field, op: 'add', amount });
const item = (id: string, qty = 1): Action => ({ id: newId(), do: 'item', item: id, qty, op: 'give' });

/** Ann (a), Bob (b) and Cat (c); 🎟 Tickets (on the stage), 🔒 Gold (host only), a 🗝 Key and a 🔒 secret Map. */
function setup() {
  const g = jeopardyGame();
  g.players = ['Ann', 'Bob', 'Cat'].map((name, i) => ({ id: name[0].toLowerCase(), name, color: ['#e6194b', '#3cb44b', '#4363d8'][i] }));
  const tickets: StatField = { ...newStatField('Tickets'), id: 'tix', symbol: '🎟' };
  const gold: StatField = { ...newStatField('Gold'), id: 'gold', audience: 'hidden' };
  g.statFields = [tickets, gold];
  const key: ItemDef = { id: 'key', name: 'Key', stackable: true };
  const map: ItemDef = { id: 'map', name: 'Map', stackable: true, secret: true };
  g.items = [key, map];
  const r = g.rounds[0] as BoardRound;
  r.categories[0].title = 'Memes';
  const session = newSession(g);
  return { g, r, session, tickets, gold };
}

/** Clue (cat, row) of round 0 opened, and its id. */
function open(g: Game, session: ReturnType<typeof newSession>, cat = 0, row = 0): string {
  openClue(session, { round: 0, cat, row }, g);
  return (g.rounds[0] as BoardRound).categories[cat].clues[row].id;
}

/** A right answer for `ids` on `clueId` worth `amount`, its reward attached (as Play's ✔ does). */
function right(g: Game, session: ReturnType<typeof newSession>, ids: string[], clueId: string, amount = 200) {
  const events = amount ? applyScore(session, g, ids, amount, 'Memes', clueId) : logZero(session, ids, 'Memes', clueId, true);
  attachGains(session, g, events);
  return events;
}

describe('which reward a tile gives (clueOnRight)', () => {
  it('the tile’s own, else its category’s, else its row’s; [] or null on the tile: none', () => {
    const { r } = setup();
    const cat = r.categories[0];
    const clue = cat.clues[2];
    r.rowOnRight = [undefined, undefined, [stat('tix', 1)]];
    expect(clueOnRight(r, cat, 2, clue).map((a) => a.do === 'stat' && a.amount)).toEqual([1]);
    cat.onRight = [];
    expect(clueOnRight(r, cat, 2, clue).map((a) => a.do === 'stat' && a.amount)).toEqual([1]);
    cat.onRight = [stat('tix', 2)];
    expect(clueOnRight(r, cat, 2, clue).map((a) => a.do === 'stat' && a.amount)).toEqual([2]);
    clue.onRight = [stat('tix', 3)];
    expect(clueOnRight(r, cat, 2, clue).map((a) => a.do === 'stat' && a.amount)).toEqual([3]);
    clue.onRight = [];
    expect(clueOnRight(r, cat, 2, clue)).toEqual([]);
    clue.onRight = null;
    expect(clueOnRight(r, cat, 2, clue)).toEqual([]);
    expect(clueOnRight(r, cat, 0, cat.clues[0]).length).toBe(1);
  });

  it('only counters added to and items given', () => {
    const { r } = setup();
    const clue = r.categories[0].clues[0];
    clue.onRight = [
      { id: '1', do: 'score', amount: 5 },
      { id: '2', do: 'stat', field: 'tix', op: 'set', amount: 9 },
      { id: '3', do: 'item', item: 'key', qty: 1, op: 'take' },
      item('key'),
    ];
    expect(clueOnRight(r, r.categories[0], 0, clue).map((a) => a.do)).toEqual(['item']);
  });
});

describe('saving and editing', () => {
  it('a saved game keeps its rewards, put right, and rows of them as long as its rows', () => {
    const { g, r } = setup();
    r.rowOnRight = [
      [stat('tix')],
      undefined,
      [{ ...stat('tix'), who: 'all' } as Action, { id: 'x', do: 'score', amount: 1 }],
      undefined,
      undefined,
      [stat('tix')],
    ];
    r.categories[0].clues[0].onRight = null;
    r.categories[0].clues[1].onRight = 'nope' as unknown as Action[];
    // (A category's empty one, or one of only buttons that aren't rewards, is none: left out.)
    r.categories[1].onRight = [];
    r.categories[2].onRight = [{ id: 'y', do: 'score', amount: 1 }];
    r.categories[3].onRight = [stat('tix', 2)];
    const back = migrateGame(JSON.parse(JSON.stringify(g)));
    const b = back.rounds[0] as BoardRound;
    expect(b.rowOnRight?.length).toBe(b.values.length);
    expect(b.rowOnRight?.[2]).toEqual([{ id: expect.any(String), do: 'stat', field: 'tix', op: 'add', amount: 1 }]);
    expect(b.rowOnRight?.[1]).toBeUndefined();
    expect(b.categories[0].clues[0].onRight).toBeNull();
    expect('onRight' in b.categories[0].clues[1]).toBe(false);
    expect('onRight' in b.categories[1]).toBe(false);
    expect('onRight' in b.categories[2]).toBe(false);
    expect(b.categories[3].onRight).toEqual([{ id: expect.any(String), do: 'stat', field: 'tix', op: 'add', amount: 2 }]);
  });

  it('inserting, deleting and moving rows, and the Rows box, keep the row rewards by position, as the values', () => {
    const { r } = setup();
    r.rowOnRight = [undefined, [stat('tix')], undefined, undefined, [stat('tix', 5)]];
    insertRow(r, 0);
    expect(r.rowOnRight?.length).toBe(6);
    expect(r.rowOnRight?.[1]).toBeDefined();
    moveRow(r, 1, 3);
    expect(r.rowOnRight?.[1]).toBeDefined();
    deleteRow(r, 0);
    expect(r.rowOnRight?.length).toBe(5);
    setRowCount(r, 2);
    expect(r.rowOnRight).toEqual([undefined, [expect.objectContaining({ do: 'stat' })]]);
    setRowCount(r, 1);
    expect(r.rowOnRight).toBeUndefined();
  });

  it('every reward is a button of the game’s (deleting an item clears it there too), and the checklist says when one points nowhere', () => {
    const { g, r } = setup();
    r.rowOnRight = [[stat('tix')]];
    r.categories[1].clues[2].onRight = [item('gone')];
    r.categories[2].clues[1].onRight = [stat('gold')];
    expect(allActions(g).filter((a) => a.do === 'stat' || a.do === 'item').length).toBe(3);
    const p = rewardProblems(g, r, 'Jeopardy!', 0);
    expect(p.map((x) => x.level)).toEqual(['warn', 'info']);
    expect(p[0].text).toContain('that item no longer exists');
    expect(p[1].text).toContain('host-only');
    r.categories[3].clues[0].onRight = [stat('tix', 0)];
    expect(rewardProblems(g, r, 'Jeopardy!', 0).some((x) => x.level === 'warn' && x.text.includes('less than 1'))).toBe(true);
  });

  it('a category’s reward is a button of the game’s, and one pointing nowhere leads to its category', () => {
    const { g, r } = setup();
    r.categories[2].onRight = [item('gone')];
    expect(allActions(g).some((a) => a.do === 'item' && a.item === 'gone')).toBe(true);
    const [p] = rewardProblems(g, r, 'Jeopardy!', 0);
    expect(p.level).toBe('warn');
    expect(p.place).toEqual({ tab: 'round', round: r.id, part: { kind: 'category', category: r.categories[2].id } });
  });

  it('a category’s reward goes with it when it’s duplicated, moved or pasted over another (none pasted: none)', () => {
    const { r } = setup();
    r.categories[0].onRight = [stat('tix', 2)];
    moveCategory(r, 0, 2);
    expect(r.categories[2].onRight?.[0]).toMatchObject({ field: 'tix', amount: 2 });
    duplicateCategory(r, 2);
    expect(r.categories[3].onRight?.[0]).toMatchObject({ field: 'tix', amount: 2 });
    pasteCategory(r, 0, r.categories[2]);
    expect(r.categories[0].onRight?.[0]).toMatchObject({ field: 'tix', amount: 2 });
    expect(r.categories[0].onRight?.[0].id).not.toBe(r.categories[2].onRight?.[0].id);
    expect(clueOnRight(r, r.categories[0], 1, r.categories[0].clues[1]).map((a) => a.do === 'stat' && a.amount)).toEqual([2]);
    pasteCategory(r, 2, r.categories[1]);
    expect('onRight' in r.categories[2]).toBe(false);
  });
});

describe('judging (the reward on the right answer’s score event)', () => {
  it('✔ gives the counter, Undo takes it back, Redo gives it again', () => {
    const { g, r, session, tickets } = setup();
    r.rowOnRight = [[stat('tix', 2)]];
    const id = open(g, session);
    const [e] = right(g, session, ['a'], id);
    expect(e.gain).toEqual({ stats: [{ field: 'tix', amount: 2 }] });
    expect(statNumber(g, session, 'a', tickets)).toBe(2);
    undo(session);
    expect(statNumber(g, session, 'a', tickets)).toBe(0);
    redo(session);
    expect(statNumber(g, session, 'a', tickets)).toBe(2);
    toggleEvent(session, e.id);
    expect(statNumber(g, session, 'a', tickets)).toBe(0);
  });

  it('once per player per opening: a second ＋ Award gives points, not a second reward', () => {
    const { g, r, session, tickets } = setup();
    r.rowOnRight = [[stat('tix')]];
    const id = open(g, session);
    right(g, session, ['a'], id);
    const [again] = right(g, session, ['a'], id);
    expect(again.gain).toBeUndefined();
    expect(statNumber(g, session, 'a', tickets)).toBe(1);
  });

  it('a miss gets nothing, and a 0-point right answer (a reward instead of points) gets it', () => {
    const { g, r, session, tickets } = setup();
    r.categories[0].clues[0].value = 0;
    r.categories[0].clues[0].onRight = [stat('tix')];
    const id = open(g, session);
    const [miss] = applyScore(session, g, ['b'], -200, 'Memes', id);
    attachGains(session, g, [miss]);
    expect(miss.gain).toBeUndefined();
    const [e] = right(g, session, ['a'], id, 0);
    expect(e.delta).toBe(0);
    expect(e.gain?.stats?.[0].amount).toBe(1);
    expect(statNumber(g, session, 'a', tickets)).toBe(1);
  });

  it('⇄ Switch ✔ → ✘ takes it back, ✘ → ✔ gives it again; from 📜 Log too', () => {
    const { g, r, session, tickets } = setup();
    r.rowOnRight = [[stat('tix')]];
    const id = open(g, session);
    const [e] = right(g, session, ['a'], id);
    switchVerdict(session, g, 'a', id, 0, false, 200, 'Memes');
    expect(statNumber(g, session, 'a', tickets)).toBe(0);
    const back = switchVerdict(session, g, 'a', id, 0, true, 200, 'Memes');
    expect(back?.[0].gain).toBeDefined();
    expect(statNumber(g, session, 'a', tickets)).toBe(1);
    undo(session);
    expect(statNumber(g, session, 'a', tickets)).toBe(0);
    undo(session);
    expect(statNumber(g, session, 'a', tickets)).toBe(1);
    switchPast(session, g, e.id);
    expect(statNumber(g, session, 'a', tickets)).toBe(0);
  });

  it('⇄ Give to… moves it with the points', () => {
    const { g, r, session, tickets } = setup();
    r.rowOnRight = [[stat('tix')]];
    const id = open(g, session);
    const [e] = right(g, session, ['a'], id);
    giveTo(session, [e.id], 'b');
    expect(statNumber(g, session, 'a', tickets)).toBe(0);
    expect(statNumber(g, session, 'b', tickets)).toBe(1);
  });

  it('a counter set or spent after it keeps the rest: undoing the ✔ takes back only the reward', () => {
    const { g, r, session, tickets } = setup();
    r.rowOnRight = [[stat('tix', 3)]];
    const id = open(g, session);
    right(g, session, ['a'], id);
    addStat(g, session, 'a', tickets, -1);
    expect(statNumber(g, session, 'a', tickets)).toBe(2);
    setStat(session, 'a', tickets, 10);
    expect(statNumber(g, session, 'a', tickets)).toBe(10);
    undo(session);
    expect(statNumber(g, session, 'a', tickets)).toBe(7);
  });

  it('frozen at judging: never past the counter’s max', () => {
    const { g, r, session, tickets } = setup();
    tickets.max = 2;
    r.rowOnRight = [[stat('tix', 5)]];
    const id = open(g, session);
    const [e] = right(g, session, ['a'], id);
    expect(e.gain?.stats?.[0].amount).toBe(2);
    expect(gainFor(g, session, [stat('tix', 5)], 'a')).toBeUndefined();
  });

  it('a partner clue: the one who guessed it, never the one who described it', () => {
    const { g, r, session, tickets } = setup();
    const clue = r.categories[0].clues[1];
    clue.type = 'partner';
    setPartnerGame(clue, 'describe');
    setSlideText(clue.answerSlide, 'Shrek');
    clue.onRight = [stat('tix')];
    session.currentPickerId = 'a';
    openClue(session, { round: 0, cat: 0, row: 1 }, g);
    const s = session.partner!;
    setPartner(session, s, 'b', 'wheel');
    s.stage = 'live';
    const events = judgePartner(session, g, true, 400);
    const gained = events.filter((e) => e.gain).map((e) => e.playerId);
    expect(gained).toHaveLength(1);
    expect(statNumber(g, session, gained[0], tickets)).toBe(1);
    expect(judgePartner(session, g, false, 400).some((e) => e.gain)).toBe(false);
  });

  it('a partner clue judged by a ✔ on a chip: the describer gets none, the guesser and a stealer do', () => {
    const { g, r, session, tickets } = setup();
    const clue = r.categories[0].clues[1];
    clue.type = 'partner';
    setPartnerGame(clue, 'describe');
    setSlideText(clue.answerSlide, 'Shrek');
    clue.onRight = [stat('tix')];
    session.currentPickerId = 'a';
    openClue(session, { round: 0, cat: 0, row: 1 }, g);
    const s = session.partner!;
    setPartner(session, s, 'b', 'wheel');
    s.stage = 'live';
    const { giver, guesser } = partnerRoles(s);
    right(g, session, [giver!], clue.id);
    expect(statNumber(g, session, giver!, tickets)).toBe(0);
    right(g, session, [guesser!], clue.id);
    expect(statNumber(g, session, guesser!, tickets)).toBe(1);
    // (Cat isn't one of the two: a steal, as on any clue.)
    right(g, session, ['c'], clue.id);
    expect(statNumber(g, session, 'c', tickets)).toBe(1);
  });

  it('a partner clue’s describer gets none by a ⇄ Switch from the 📜 Log once it closed, either way they were marked', () => {
    for (const got of [true, false]) {
      const { g, r, session, tickets } = setup();
      const clue = r.categories[0].clues[1];
      clue.type = 'partner';
      setPartnerGame(clue, 'describe');
      setSlideText(clue.answerSlide, 'Shrek');
      clue.onRight = [stat('tix')];
      session.currentPickerId = 'a';
      openClue(session, { round: 0, cat: 0, row: 1 }, g);
      const s = session.partner!;
      setPartner(session, s, 'b', 'wheel');
      s.stage = 'live';
      const { giver } = partnerRoles(s);
      const events = judgePartner(session, g, got, 400);
      backToBoard(session, g);
      let mark = events.find((e) => e.playerId === giver)!;
      // (Got it: ✔ → ✘ → ✔. Missed: ✘ → ✔.)
      for (let i = 0; i < (got ? 2 : 1); i++) mark = switchPast(session, g, mark.id)![0];
      expect(mark.right ?? mark.delta > 0).toBe(true);
      expect(statNumber(g, session, giver!, tickets)).toBe(0);
    }
  });

  it('each for themselves with the others describing: the picker, who guessed, gets it, never the describer who won', () => {
    const { g, r, session, tickets } = setup();
    const clue = r.categories[0].clues[1];
    clue.type = 'partner';
    setPartnerGame(clue, 'describe');
    Object.assign(clue.partner!, { sides: 'everyone', rivals: true });
    setSlideText(clue.questionSlide, 'Describe it!');
    clue.onRight = [stat('tix')];
    session.currentPickerId = 'a';
    openClue(session, { round: 0, cat: 0, row: 1 }, g);
    session.partner!.stage = 'live';
    expect(session.partner!.giver).toBe('partner');
    expect(rewardFor(session, g, clue.id, 'c')).toBeUndefined();
    expect(rewardFor(session, g, clue.id, 'a')).toBeDefined();
    judgePartner(session, g, true, 400, undefined, 'c');
    expect(statNumber(g, session, 'c', tickets)).toBe(0);
    expect(statNumber(g, session, 'a', tickets)).toBe(1);
  });

  it('a second ＋ Award switched ✘ and back from the 📜 Log is no second reward', () => {
    const { g, r, session, tickets } = setup();
    r.rowOnRight = [[stat('tix')]];
    const id = open(g, session);
    right(g, session, ['a'], id);
    const [second] = right(g, session, ['a'], id);
    expect(statNumber(g, session, 'a', tickets)).toBe(1);
    const [wrong] = switchPast(session, g, second.id)!;
    switchPast(session, g, wrong.id);
    expect(statNumber(g, session, 'a', tickets)).toBe(1);
  });

  it('⇄ Give to… someone who has the clue’s reward already moves the points, not a second reward', () => {
    const { g, r, session, tickets } = setup();
    r.rowOnRight = [[stat('tix')]];
    const id = open(g, session);
    const [ann] = right(g, session, ['a', 'b'], id);
    giveTo(session, [ann.id], 'b');
    expect(statNumber(g, session, 'a', tickets)).toBe(0);
    expect(statNumber(g, session, 'b', tickets)).toBe(1);
    undo(session);
    expect(statNumber(g, session, 'a', tickets)).toBe(1);
  });

  it('a wheel or dice tile with nothing to ask gives none, and shows none (the row’s reward left out)', () => {
    const { g, r, session } = setup();
    r.rowOnRight = [[stat('tix')]];
    const clue = r.categories[0].clues[0];
    clue.type = 'wheel';
    for (const s of [clue.questionSlide, clue.answerSlide]) s.elements = [];
    expect(toolOnlyClue(clue)).toBe(true);
    expect(tileReward(r, r.categories[0], 0, clue)).toEqual([]);
    expect(rewardFor(session, g, clue.id, 'a')).toBeUndefined();
    expect(tileReward(r, r.categories[1], 0, r.categories[1].clues[0]).length).toBe(1);
  });

  it('↶ Reopen as it was is the same opening: a second ✔ gives none', () => {
    const { g, r, session, tickets } = setup();
    r.rowOnRight = [[stat('tix')]];
    const id = open(g, session);
    const at = session.clueAt;
    right(g, session, ['a'], id);
    closeClue(session, g);
    expect(reopenClue(session, g, id)).toBe(true);
    const again = applyScore(session, g, ['a'], 200, 'Memes', id);
    attachGains(session, g, again, at);
    expect(statNumber(g, session, 'a', tickets)).toBe(1);
  });

  it('a player taken out keeps what questions gave them, and has it put back', () => {
    const { g, r, session, tickets } = setup();
    r.rowOnRight = [[stat('tix'), item('key')]];
    const id = open(g, session);
    right(g, session, ['a'], id);
    syncGains(g, session);
    removePlayer(session, 'a');
    syncGains(g, session);
    restorePlayer(session, 'a');
    syncGains(g, session);
    expect(statNumber(g, session, 'a', tickets)).toBe(1);
    expect(inventory(session, 'a')).toEqual([expect.objectContaining({ item: 'key', qty: 1 })]);
  });

  it('a saved game’s rewards as given are put right', () => {
    const { g, session } = setup();
    const [e] = applyScore(session, g, ['a'], 200, 'x');
    e.gain = { stats: [{ field: 'tix', amount: 1.5 }], items: [{ item: 'key', qty: 1 }] };
    e.noReward = 'yes' as unknown as true;
    session.granted = { [e.id]: { player: 'a', items: [{ item: 'key', qty: 1 }] }, bad: 'x' as never };
    migrateSession(session, g);
    expect(e.gain).toEqual({ items: [{ item: 'key', qty: 1 }] });
    expect('noReward' in e).toBe(false);
    expect(Object.keys(session.granted)).toEqual([e.id]);
  });
});

describe('items (syncGains)', () => {
  it('given when the right answer counts, taken back once when it doesn’t', () => {
    const { g, r, session } = setup();
    r.rowOnRight = [[item('key', 2)]];
    const id = open(g, session);
    right(g, session, ['a'], id);
    syncGains(g, session);
    syncGains(g, session);
    expect(inventory(session, 'a')).toEqual([expect.objectContaining({ item: 'key', qty: 2 })]);
    undo(session);
    syncGains(g, session);
    expect(inventory(session, 'a')).toEqual([]);
    expect(session.granted).toBeUndefined();
    redo(session);
    syncGains(g, session);
    expect(inventory(session, 'a')[0].qty).toBe(2);
  });

  it('one traded away since isn’t taken back, and a note says so (an item viewers mustn’t see by name: "an item")', () => {
    const { g, r, session } = setup();
    r.rowOnRight = [[item('map')]];
    const id = open(g, session);
    right(g, session, ['a'], id);
    syncGains(g, session);
    takeItem(session, 'a', 'map', 1);
    undo(session);
    expect(syncGains(g, session, PANEL_VIEWER)).toEqual(['Ann no longer has an item: not taken back']);
  });

  it('a step undone puts the items and what questions gave back together', () => {
    const { g, r, session } = setup();
    r.rowOnRight = [[item('key')]];
    const id = open(g, session);
    logged(session, 'Shop', () => {
      right(g, session, ['a'], id);
      syncGains(g, session);
    });
    expect(inventory(session, 'a').length).toBe(1);
    undoAction(session, g);
    expect(inventory(session, 'a')).toEqual([]);
    expect(Object.keys(session.granted ?? {})).toEqual([]);
  });
});

describe('words', () => {
  it('the stage’s badge leaves out a host-only counter and a secret item; the panel says them as "a counter" / "an item" in one window', () => {
    const { g } = setup();
    const list = [stat('tix', 1), stat('gold', 5), item('key'), item('map')];
    expect(rewardBadge(g, list)).toBe('🎟 1 · Key');
    expect(rewardWords(g, list, PANEL_VIEWER)).toBe('🎟 1 · a counter · Key · an item');
    expect(rewardWords(g, list, STAGE_VIEWER)).toBe('🎟 1 · a counter · Key · an item');
    expect(rewardWords(g, list, { kind: 'host' })).toBe('🎟 1 · Gold 5 · Key · Map');
    expect(rewardBadge(g, [stat('gold')])).toBe('');
  });

  it('a tile worth no points is named by its 🎁 face, as viewers see it (clueName: Reopen, the toasts, the log)', () => {
    const { g, r } = setup();
    const clue = r.categories[0].clues[0];
    clue.onRight = [item('key'), item('map')];
    expect(clueName(g, { round: 0, cat: 0, row: 0 })).toBe(`Memes $${(200).toLocaleString()}`);
    clue.value = 0;
    expect(tilePrize(g, r, r.categories[0], 0, clue)).toBe('Key');
    expect(clueName(g, { round: 0, cat: 0, row: 0 })).toBe('Memes 🎁 Key');
    // All of it hidden from viewers, or a face of its own: by its value, as the stage shows it.
    clue.onRight = [item('map')];
    expect(clueName(g, { round: 0, cat: 0, row: 0 })).toBe('Memes $0');
    clue.onRight = [item('key')];
    clue.tileFace = { text: 'Mystery' };
    expect(tilePrize(g, r, r.categories[0], 0, clue)).toBe('');
  });

  it('a right answer worth no points that gave a reward pops without "$0"', () => {
    const { g, r, session } = setup();
    r.rowOnRight = [[stat('tix')]];
    const id = open(g, session);
    const events = right(g, session, ['a'], id, 0);
    const [p] = groupPops(events, session.players, '$', '#fc0', 'right', g);
    expect(p.amount).toBe('');
    expect(p.text).toBe('Ann');
    const [d] = groupPops(logZero(session, ['b'], 'x', id, true), session.players, '$', '#fc0', 'right', g);
    expect(d.amount).toBe('$0');
  });

  it('a right answer’s pop carries what it gave on the plate (the same data for every window), never a hidden part', () => {
    const { g, r, session, tickets } = setup();
    tickets.onPlates = true;
    r.rowOnRight = [[stat('tix', 2), stat('gold', 5), item('key'), item('map')]];
    const id = open(g, session);
    const [p] = groupPops(right(g, session, ['a'], id), session.players, '$', '#fc0', 'right', g);
    expect(p.moves).toEqual([
      { id: 'tix', what: '🎟', d: 2 },
      { id: 'item:key', what: 'Key', d: 1 },
    ]);
    expect(JSON.stringify(p)).not.toMatch(/Gold|Map/);
    // A counter not on the plates, or plates that show items only or nothing: not said there either.
    tickets.onPlates = undefined;
    expect(groupPops(session.scoreLog.slice(-1), session.players, '$', '#fc0', 'right', g)[0].moves).toEqual([{ id: 'item:key', what: 'Key', d: 1 }]);
    g.settings.plates = 'none';
    expect(groupPops(session.scoreLog.slice(-1), session.players, '$', '#fc0', 'right', g)[0].moves).toBeUndefined();
    // Called with no game (an older call): no moves, each window says what it saw.
    expect(groupPops(session.scoreLog.slice(-1), session.players, '$', '#fc0', 'right')[0].moves).toBeUndefined();
  });

  it('one whose reward is all hidden keeps its "$0" (never a hint there is more)', () => {
    const { g, r, session } = setup();
    r.rowOnRight = [[stat('gold'), item('map')]];
    const id = open(g, session);
    const events = right(g, session, ['a'], id, 0);
    expect(events[0].gain).toBeDefined();
    expect(groupPops(events, session.players, '$', '#fc0', 'right', g)[0].amount).toBe('$0');
  });

  it('an undo step says what it gave too; in one window a hidden one as "a counter"', () => {
    const { g, r, session } = setup();
    r.rowOnRight = [[stat('tix')], [stat('gold')]];
    const id = open(g, session);
    expect(describeStep(session, right(g, session, ['a'], id), '$', false, g)).toBe('+$200 · 🎁 🎟 1 (Ann) · Memes');
    const zero = open(g, session, 1, 0);
    expect(describeStep(session, right(g, session, ['b'], zero, 0), '$', false, g)).toBe('🎁 🎟 1 (Bob) · Memes');
    const hidden = open(g, session, 0, 1);
    expect(describeStep(session, right(g, session, ['c'], hidden), '$', true, g)).toBe('+$200 · 🎁 a counter (Cat) · Memes');
  });
});
