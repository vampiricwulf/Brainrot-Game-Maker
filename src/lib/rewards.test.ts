// 🎁 Question rewards: a board question gives tokens to each player judged right, as the tile, its
// category or its row says (in that order), riding on the right answer's score event so Undo, ⇄ Switch, 📜 Log toggles
// and Give to… take it back or move it with the points.
import { describe, expect, it } from 'vitest';
import { jeopardyGame } from './testgame';
import { clueOnRight, migrateGame, newId, setSlideText, type Action, type BoardRound, type Game, type StatField } from './model';
import { deleteRow, duplicateCategory, insertRow, moveCategory, moveRow, pasteCategory, setRowCount } from './ops';
import {
  applyScore,
  attachGains,
  backToBoard,
  clueName,
  clueNameSeen,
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
  rewardText,
  switchPast,
  switchVerdict,
  tilePrize,
  tileReward,
  toggleEvent,
  toolOnlyClue,
  undo,
} from './session';
import { addStat, closeClue, logged, newStatField, reopenClue, setStat, settleGains, statNumber, undoAction } from './toolset';
import { gainFor, rewardBadge, rewardWords } from './rewards';
import { wearToken, wornCount } from './tokens';
import { allActions } from './refs';
import { rewardProblems } from './validate';
import { HOST_VIEWER, liveGame, PANEL_VIEWER, STAGE_VIEWER } from './visibility';
import { groupPops } from '../play/flow';
import { timelineRows } from './timeline';
import { partnerRoles, setPartner, setPartnerGame } from './partner';

const stat = (field: string, amount = 1): Action => ({ id: newId(), do: 'stat', field, op: 'add', amount });
const item = (id: string, qty = 1): Action => ({ id: newId(), do: 'item', item: id, qty, op: 'give' });

/** Ann (a), Bob (b) and Cat (c); 🎟 Tickets (on the stage), 🔒 Gold (host only), a Key and a 🔒 host-only Map. */
function setup() {
  const g = jeopardyGame();
  g.players = ['Ann', 'Bob', 'Cat'].map((name, i) => ({ id: name[0].toLowerCase(), name, color: ['#e6194b', '#3cb44b', '#4363d8'][i] }));
  const tickets: StatField = { ...newStatField('Tickets'), id: 'tix', symbol: '🎟' };
  const gold: StatField = { ...newStatField('Gold'), id: 'gold', audience: 'hidden' };
  const key: StatField = { ...newStatField('Key'), id: 'key', start: 0, min: 0, audience: 'sheet' };
  const map: StatField = { ...newStatField('Map'), id: 'map', start: 0, min: 0, audience: 'hidden' };
  g.statFields = [tickets, gold, key, map];
  const r = g.rounds[0] as BoardRound;
  r.categories[0].title = 'Memes';
  const session = newSession(g);
  return { g, r, session, tickets, gold, key, map };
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
    expect(p[0].text).toMatch(/that token no longer exists/i);
    expect(p[1].text).toContain('🔒 token viewers don’t see');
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

  it('Give to… moves it with the points', () => {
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

  it('one of a kind someone holds, left out by a ⇄ Switch to ✔ or ✔ Got it: the host is told, as ✔ tells it', () => {
    const { g, r, session } = setup();
    const m: StatField = { ...newStatField('Mario'), id: 'mario', min: 0, max: 1, unique: true, audience: 'sheet' };
    g.statFields!.push(m);
    addStat(g, session, 'b', m, 1);
    r.rowOnRight = [[stat('mario')], [stat('mario')]];
    const id = open(g, session);
    const [e] = applyScore(session, g, ['a'], -200, 'Memes', id);
    const notes: string[] = [];
    switchVerdict(session, g, 'a', id, 0, true, 200, 'Memes', undefined, undefined, undefined, notes);
    expect(notes).toEqual(['Bob has Mario: not given']);
    // From 📜 Log: ✔ back to ✘, then ✘ to ✔ again.
    const now = session.scoreLog.find((x) => !x.undone && x.playerId === 'a')!;
    switchPast(session, g, now.id);
    const again: string[] = [];
    switchPast(session, g, session.scoreLog.find((x) => !x.undone && x.playerId === 'a')!.id, again);
    expect(again).toEqual(['Bob has Mario: not given']);
    expect(e.undone).toBe(true);
    // A partner clue's ✔ Got it.
    backToBoard(session, g);
    const clue = r.categories[0].clues[1];
    clue.type = 'partner';
    setPartnerGame(clue, 'describe');
    setSlideText(clue.answerSlide, 'Shrek');
    clue.onRight = [stat('mario')];
    session.currentPickerId = 'a';
    openClue(session, { round: 0, cat: 0, row: 1 }, g);
    setPartner(session, session.partner!, 'c', 'wheel');
    session.partner!.stage = 'live';
    const said: string[] = [];
    judgePartner(session, g, true, 400, undefined, undefined, said);
    expect(said).toEqual(['Bob has Mario: not given']);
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

  it('Give to… someone who has the clue’s reward already moves the points, not a second reward', () => {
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
    const { g, r, session, tickets, key } = setup();
    r.rowOnRight = [[stat('tix'), item('key')]];
    const id = open(g, session);
    right(g, session, ['a'], id);
    settleGains(g, session);
    removePlayer(session, 'a');
    settleGains(g, session);
    restorePlayer(session, 'a');
    settleGains(g, session);
    expect(statNumber(g, session, 'a', tickets)).toBe(1);
    expect(statNumber(g, session, 'a', key)).toBe(1);
  });

  it('a saved game’s rewards as given are put right (an item one gave before tokens: that many of the token)', () => {
    const { g, session } = setup();
    // (Saved before tokens: the Key item is a token once the game is loaded.)
    const game = migrateGame(JSON.parse(JSON.stringify(g)));
    const [e] = applyScore(session, game, ['a'], 200, 'x');
    e.gain = { stats: [{ field: 'tix', amount: 1.5 }], items: [{ item: 'key', qty: 1 }] };
    e.noReward = 'yes' as unknown as true;
    session.granted = { [e.id]: { player: 'a', items: [{ item: 'key', qty: 1 }] }, bad: 'x' as never };
    migrateSession(session, game);
    expect(e.gain).toEqual({ stats: [{ field: 'key', amount: 1 }] });
    expect('noReward' in e).toBe(false);
    expect(session.granted).toBeUndefined();
  });
});

describe('tokens spent before their reward stops counting (settleGains)', () => {
  it('given when the right answer counts, taken back when it doesn’t, by the log alone', () => {
    const { g, r, session, key } = setup();
    r.rowOnRight = [[item('key', 2)]];
    const id = open(g, session);
    right(g, session, ['a'], id);
    expect(settleGains(g, session)).toEqual([]);
    expect(statNumber(g, session, 'a', key)).toBe(2);
    undo(session);
    settleGains(g, session);
    expect(statNumber(g, session, 'a', key)).toBe(0);
    redo(session);
    settleGains(g, session);
    expect(statNumber(g, session, 'a', key)).toBe(2);
    expect(session.keptGains).toBeUndefined();
  });

  it('one spent since isn’t taken back, and a note says so (a token viewers mustn’t see by name: "a token")', () => {
    const { g, r, session, map } = setup();
    r.rowOnRight = [[item('map')]];
    const id = open(g, session);
    right(g, session, ['a'], id);
    addStat(g, session, 'a', map, -1, 'spend');
    undo(session);
    expect(settleGains(g, session, PANEL_VIEWER)).toEqual(['Ann had spent a token: not taken back']);
    expect(statNumber(g, session, 'a', map)).toBe(0);
    // (Idempotent: run again, nothing more.)
    expect(settleGains(g, session, PANEL_VIEWER)).toEqual([]);
    expect(statNumber(g, session, 'a', map)).toBe(0);
  });

  it('counting again takes back exactly what was kept: a reward on, a spend, the reward off, the spend undone, the reward on', () => {
    const { g, r, session, key } = setup();
    r.rowOnRight = [[item('key')]];
    const id = open(g, session);
    const [e] = right(g, session, ['a'], id);
    settleGains(g, session);
    logged(session, 'Spend', () => addStat(g, session, 'a', key, -1, 'spend'));
    expect(statNumber(g, session, 'a', key)).toBe(0);
    toggleEvent(session, e.id);
    expect(settleGains(g, session, { kind: 'host' })).toEqual(['Ann had spent 1 Key: not taken back']);
    expect(statNumber(g, session, 'a', key)).toBe(0);
    // The spend undone: the Key comes back (a step puts what was kept back with it).
    undoAction(session, g);
    settleGains(g, session);
    expect(statNumber(g, session, 'a', key)).toBe(0);
    toggleEvent(session, e.id);
    settleGains(g, session);
    expect(statNumber(g, session, 'a', key)).toBe(1);
    expect(session.keptGains).toBeUndefined();
  });

  it('a step undone puts the tokens and what was kept back together', () => {
    const { g, r, session, key } = setup();
    r.rowOnRight = [[item('key')]];
    const id = open(g, session);
    logged(session, 'Shop', () => {
      right(g, session, ['a'], id);
      settleGains(g, session);
    });
    expect(statNumber(g, session, 'a', key)).toBe(1);
    undoAction(session, g);
    settleGains(g, session);
    expect(statNumber(g, session, 'a', key)).toBe(0);
    expect(Object.keys(session.keptGains ?? {})).toEqual([]);
  });
});

describe('a reward counting again never breaks one of a kind, a token with no min, or what’s worn (settleGains)', () => {
  const mario = (): StatField => ({ ...newStatField('Mario'), id: 'mario', min: 0, max: 1, unique: true, audience: 'sheet' });

  it('↷ Restore after the host gave it to someone else: the reward’s part is dropped (not given), and running it again does nothing', () => {
    const { g, r, session } = setup();
    const m = mario();
    g.statFields!.push(m);
    r.rowOnRight = [[stat('mario')]];
    const [e] = right(g, session, ['a'], open(g, session));
    expect(statNumber(g, session, 'a', m)).toBe(1);
    toggleEvent(session, e.id);
    expect(settleGains(g, session)).toEqual([]);
    expect(statNumber(g, session, 'a', m)).toBe(0);
    // Nobody holds him now: the host's ＋ gives him to Bob.
    addStat(g, session, 'b', m, 1, 'host');
    toggleEvent(session, e.id);
    expect(settleGains(g, session, { kind: 'host' })).toEqual(['Bob has Mario: not given']);
    expect(['a', 'b'].map((id) => statNumber(g, session, id, m))).toEqual([0, 1]);
    // (Left out, not taken off the score event: an Undo of what caused it brings it back.)
    expect(e.gain?.stats).toEqual([{ field: 'mario', amount: 1 }]);
    expect(session.droppedGains).toEqual({ [e.id]: ['mario'] });
    expect(settleGains(g, session)).toEqual([]);
    expect(['a', 'b'].map((id) => statNumber(g, session, id, m))).toEqual([0, 1]);
    // Undone and counted again: still one in the whole game.
    undo(session);
    settleGains(g, session);
    redo(session);
    settleGains(g, session);
    expect(['a', 'b'].map((id) => statNumber(g, session, id, m))).toEqual([0, 1]);
  });

  it('masked for a 🔒 one: "a token: not given"', () => {
    const { g, r, session } = setup();
    const m = { ...mario(), audience: 'hidden' as const };
    g.statFields!.push(m);
    r.rowOnRight = [[stat('mario')]];
    const [e] = right(g, session, ['a'], open(g, session));
    toggleEvent(session, e.id);
    settleGains(g, session);
    addStat(g, session, 'b', m, 1, 'host');
    toggleEvent(session, e.id);
    expect(settleGains(g, session, PANEL_VIEWER)).toEqual(['a token: not given']);
  });

  it('Give to… after the host dragged it over: the one moved isn’t a second (Ann 0, Bob 1)', () => {
    const { g, r, session } = setup();
    const m = mario();
    g.statFields!.push(m);
    r.rowOnRight = [[stat('mario')]];
    const [e] = right(g, session, ['a'], open(g, session));
    addStat(g, session, 'a', m, -1, 'transfer');
    addStat(g, session, 'b', m, 1, 'transfer');
    giveTo(session, [e.id], 'b');
    settleGains(g, session);
    expect(['a', 'b'].map((id) => statNumber(g, session, id, m))).toEqual([0, 1]);
    // Undone and redone: Ann's own reward is whole again (the moved one shared it), so she's never left below 0.
    expect(e.gain?.stats).toEqual([{ field: 'mario', amount: 1 }]);
    undo(session);
    settleGains(g, session);
    expect(['a', 'b'].map((id) => statNumber(g, session, id, m))).toEqual([0, 1]);
    redo(session);
    settleGains(g, session);
    expect(['a', 'b'].map((id) => statNumber(g, session, id, m))).toEqual([0, 1]);
  });

  it('a part left out comes back once what caused it is undone (the step, or the reward off and on again)', () => {
    const { g, r, session } = setup();
    const m = mario();
    g.statFields!.push(m);
    r.rowOnRight = [[stat('mario')]];
    const [e] = right(g, session, ['a'], open(g, session));
    toggleEvent(session, e.id);
    settleGains(g, session);
    logged(session, 'give bob', () => addStat(g, session, 'b', m, 1));
    toggleEvent(session, e.id);
    expect(settleGains(g, session, { kind: 'host' })).toEqual(['Bob has Mario: not given']);
    expect(['a', 'b'].map((id) => statNumber(g, session, id, m))).toEqual([0, 1]);
    // Giving Bob Mario was the slip: undone, Ann's reward counts in full again.
    undoAction(session, g);
    settleGains(g, session);
    expect(['a', 'b'].map((id) => statNumber(g, session, id, m))).toEqual([1, 0]);
    // The same when the step can't be undone any more: off and on again in 📜 Log judges it afresh.
    const s2 = setup();
    s2.g.statFields!.push(m);
    s2.r.rowOnRight = [[stat('mario')]];
    const [e2] = right(s2.g, s2.session, ['a'], open(s2.g, s2.session));
    toggleEvent(s2.session, e2.id);
    settleGains(s2.g, s2.session);
    addStat(s2.g, s2.session, 'b', m, 1);
    toggleEvent(s2.session, e2.id);
    settleGains(s2.g, s2.session);
    addStat(s2.g, s2.session, 'b', m, -1);
    toggleEvent(s2.session, e2.id);
    settleGains(s2.g, s2.session);
    toggleEvent(s2.session, e2.id);
    settleGains(s2.g, s2.session);
    expect(['a', 'b'].map((id) => statNumber(s2.g, s2.session, id, m))).toEqual([1, 0]);
    expect(s2.session.droppedGains).toBeUndefined();
  });

  it('↷ Restore of an older reward after someone else won it since: the restored one is left out, the later winner keeps it', () => {
    const { g, r, session } = setup();
    const m = mario();
    g.statFields!.push(m);
    r.rowOnRight = [[stat('mario')], [stat('mario')]];
    const [e1] = right(g, session, ['a'], open(g, session, 0, 0));
    toggleEvent(session, e1.id);
    settleGains(g, session);
    backToBoard(session, g);
    const [e2] = right(g, session, ['b'], open(g, session, 0, 1));
    expect(statNumber(g, session, 'b', m)).toBe(1);
    toggleEvent(session, e1.id);
    expect(settleGains(g, session, { kind: 'host' })).toEqual(['Bob has Mario: not given']);
    expect(['a', 'b'].map((id) => statNumber(g, session, id, m))).toEqual([0, 1]);
    expect(e2.gain?.stats).toEqual([{ field: 'mario', amount: 1 }]);
    expect(session.droppedGains).toEqual({ [e1.id]: ['mario'] });
  });

  it('a token with no min: undoing its reward takes it back below 0, with no note', () => {
    const { g, r, session } = setup();
    const karma: StatField = { ...newStatField('Karma'), id: 'karma' };
    g.statFields!.push(karma);
    r.rowOnRight = [[stat('karma')]];
    right(g, session, ['a'], open(g, session));
    addStat(g, session, 'a', karma, -1, 'host');
    expect(statNumber(g, session, 'a', karma)).toBe(0);
    undo(session);
    expect(settleGains(g, session)).toEqual([]);
    expect(statNumber(g, session, 'a', karma)).toBe(-1);
    redo(session);
    settleGains(g, session);
    expect(statNumber(g, session, 'a', karma)).toBe(0);
  });

  it('worn gear whose reward stopped counting: what comes in later arrives unworn', () => {
    const { g, r, session } = setup();
    const helmet: StatField = { ...newStatField('Helmet'), id: 'helmet', min: 0, audience: 'sheet', spendCost: 0, wearable: { slot: 'head' } };
    g.statFields!.push(helmet);
    r.rowOnRight = [[stat('helmet')]];
    const [e] = right(g, session, ['a'], open(g, session));
    addStat(g, session, 'a', helmet, 1, 'host');
    wearToken(g, session, 'a', helmet, true, 2);
    expect(wornCount(g, session, 'a', helmet)).toBe(2);
    toggleEvent(session, e.id);
    settleGains(g, session);
    expect([statNumber(g, session, 'a', helmet), wornCount(g, session, 'a', helmet)]).toEqual([1, 1]);
    expect(session.worn).toEqual({ a: { helmet: 1 } });
    addStat(g, session, 'a', helmet, 1, 'host');
    expect([statNumber(g, session, 'a', helmet), wornCount(g, session, 'a', helmet)]).toEqual([2, 1]);
    // Counting again (a slip in 📜 Log put right): what it took off is worn again.
    toggleEvent(session, e.id);
    settleGains(g, session);
    expect([statNumber(g, session, 'a', helmet), wornCount(g, session, 'a', helmet)]).toEqual([3, 2]);
  });

  it('worn gear: the reward off and ↷ Restored keeps it worn', () => {
    const { g, r, session } = setup();
    const helmet: StatField = { ...newStatField('Helmet'), id: 'helmet', min: 0, audience: 'sheet', spendCost: 0, wearable: { slot: 'head' } };
    g.statFields!.push(helmet);
    r.rowOnRight = [[stat('helmet')]];
    const [e] = right(g, session, ['a'], open(g, session));
    wearToken(g, session, 'a', helmet);
    toggleEvent(session, e.id);
    settleGains(g, session);
    expect(wornCount(g, session, 'a', helmet)).toBe(0);
    toggleEvent(session, e.id);
    settleGains(g, session);
    expect([statNumber(g, session, 'a', helmet), wornCount(g, session, 'a', helmet)]).toEqual([1, 1]);
    expect(session.keptGains).toBeUndefined();
  });

  it('two worn rewards stopping together: each keeps its own share, so restoring either alone puts one back on', () => {
    for (const back of [0, 1]) {
      const { g, r, session } = setup();
      const helmet: StatField = { ...newStatField('Helmet'), id: 'helmet', start: 0, min: 0, audience: 'sheet', spendCost: 0, wearable: { slot: 'head' } };
      g.statFields!.push(helmet);
      r.rowOnRight = [[stat('helmet')], [stat('helmet')]];
      const [e1] = right(g, session, ['a'], open(g, session, 0, 0));
      backToBoard(session, g);
      const [e2] = right(g, session, ['a'], open(g, session, 0, 1));
      wearToken(g, session, 'a', helmet, true, 2);
      expect(wornCount(g, session, 'a', helmet)).toBe(2);
      // (Both stop counting in one pass, as Give to… does.)
      toggleEvent(session, e1.id);
      toggleEvent(session, e2.id);
      settleGains(g, session);
      expect(session.keptGains?.[e1.id]?.worn).toEqual([{ field: 'helmet', n: 1 }]);
      expect(session.keptGains?.[e2.id]?.worn).toEqual([{ field: 'helmet', n: 1 }]);
      toggleEvent(session, [e1, e2][back].id);
      settleGains(g, session);
      expect([statNumber(g, session, 'a', helmet), wornCount(g, session, 'a', helmet)]).toEqual([1, 1]);
    }
  });
});

describe('a reward whose one-of-a-kind part was left out (Session.droppedGains)', () => {
  const mario = (): StatField => ({ ...newStatField('Mario'), id: 'mario', min: 0, max: 1, unique: true, audience: 'sheet' });

  /** Ann's ✔ (E1) gives Mario; turned off, Bob gets him from the host's ＋; ↷ Restored, Ann's part is left out. */
  function leftOut() {
    const s = setup();
    const m = mario();
    s.g.statFields!.push(m);
    s.r.rowOnRight = [[stat('mario')]];
    const clueId = open(s.g, s.session);
    const [e] = right(s.g, s.session, ['a'], clueId);
    toggleEvent(s.session, e.id);
    settleGains(s.g, s.session);
    addStat(s.g, s.session, 'b', m, 1, 'host');
    toggleEvent(s.session, e.id);
    settleGains(s.g, s.session);
    expect(s.session.droppedGains).toEqual({ [e.id]: ['mario'] });
    return { ...s, m, e, clueId };
  }

  it('its row, the Undo label and the toasts don’t say it gave the part left out (describeStep)', () => {
    const { g, session, e, tickets } = leftOut();
    expect(describeStep(session, [e], '$', false, g)).not.toMatch(/Mario|🎁/);
    // (A part that still counts is still said.)
    e.gain!.stats!.push({ field: tickets.id, amount: 2 });
    expect(describeStep(session, [e], '$', false, g)).toMatch(/🎁 🎟 2/);
    expect(describeStep(session, [e], '$', false, g)).not.toMatch(/Mario/);
  });

  it('Undo then Redo of it: said only once settled, as Redo’s toast and Give to…’s words are (settled first)', () => {
    const { g, session, e } = leftOut();
    undo(session);
    settleGains(g, session);
    expect(session.droppedGains).toBeUndefined();
    redo(session);
    // (Before settling, the part isn't left out yet: why play settles before it says what was redone.)
    expect(describeStep(session, [e], '$', false, g)).toMatch(/Mario/);
    expect(settleGains(g, session, HOST_VIEWER)).toEqual(['Bob has Mario: not given']);
    expect(describeStep(session, [e], '$', false, g)).not.toMatch(/Mario|🎁/);
    // (Settled again by play's effect after: nothing more said.)
    expect(settleGains(g, session, HOST_VIEWER)).toEqual([]);
  });

  it('all of it left out: not “rewarded already” on this opening (a second ✔, Give to… bringing one with it)', () => {
    const { g, session, m, clueId } = leftOut();
    // Bob loses Mario: Ann's ✔ again on the same opening gets him, as she holds nothing from it.
    addStat(g, session, 'b', m, -1, 'host');
    expect(rewardFor(session, g, clueId, 'a')).toEqual({ stats: [{ field: 'mario', amount: 1 }] });
    // Cat's ✔ there, given to Ann: the reward goes with it (Ann's own gave her nothing).
    const [c] = right(g, session, ['c'], clueId);
    settleGains(g, session);
    expect(statNumber(g, session, 'c', m)).toBe(1);
    const [moved] = giveTo(session, [c.id], 'a');
    expect(moved.gain).toEqual({ stats: [{ field: 'mario', amount: 1 }] });
    settleGains(g, session);
    expect(['a', 'b', 'c'].map((id) => statNumber(g, session, id, m))).toEqual([1, 0, 0]);
  });
});

describe('a reward counting again never puts a player past a token’s max (Session.cutGains)', () => {
  const lives = (): StatField => ({ ...newStatField('Lives'), id: 'lives', symbol: '❤', start: 0, min: 0, max: 3, audience: 'sheet' });

  it('Give to… a player at the max: none of it given; one with room for some: just that', () => {
    const { g, r, session } = setup();
    const f = lives();
    g.statFields!.push(f);
    r.rowOnRight = [[stat('lives', 2)], [stat('lives', 2)]];
    setStat(session, 'b', f, 3);
    const [e] = right(g, session, ['a'], open(g, session, 0, 0));
    expect(statNumber(g, session, 'a', f)).toBe(2);
    giveTo(session, [e.id], 'b');
    expect(settleGains(g, session, HOST_VIEWER)).toEqual(['Bob can’t carry any more Lives: 2 ❤ Lives not given']);
    expect(['a', 'b'].map((id) => statNumber(g, session, id, f))).toEqual([0, 3]);
    // (Idempotent: again, nothing changes and nothing is said.)
    const was = JSON.stringify(session);
    expect(settleGains(g, session, HOST_VIEWER)).toEqual([]);
    expect(JSON.stringify(session)).toBe(was);
    // Room for 1 of the 2: just the 1 that doesn't fit is left out, said masked for a 🔒 one.
    backToBoard(session, g);
    setStat(session, 'c', f, 2);
    const [e2] = right(g, session, ['a'], open(g, session, 0, 1));
    f.audience = 'hidden';
    giveTo(session, [e2.id], 'c');
    expect(settleGains(g, session, PANEL_VIEWER)).toEqual(['a token: not given']);
    expect(statNumber(g, session, 'c', f)).toBe(3);
  });

  it('↷ Restore after the player was topped up meanwhile: the restored reward fits; turned off again, it’s judged afresh', () => {
    const { g, r, session } = setup();
    const f = lives();
    g.statFields!.push(f);
    r.rowOnRight = [[stat('lives', 2)]];
    const [e] = right(g, session, ['a'], open(g, session));
    toggleEvent(session, e.id);
    settleGains(g, session);
    setStat(session, 'a', f, 2);
    toggleEvent(session, e.id);
    settleGains(g, session);
    expect(statNumber(g, session, 'a', f)).toBe(3);
    expect(session.cutGains).toEqual({ [e.id]: { lives: 1 } });
    expect(describeStep(session, [e], '$', false, g)).toMatch(/🎁 ❤ 1/);
    // Off again, the host takes her down to 0, and it counts again: all of it now.
    toggleEvent(session, e.id);
    settleGains(g, session);
    expect(session.cutGains).toBeUndefined();
    setStat(session, 'a', f, 0);
    toggleEvent(session, e.id);
    settleGains(g, session);
    expect(statNumber(g, session, 'a', f)).toBe(2);
  });

  it('an Undo of the move takes the cut away with it, and a saved session keeps only sound cuts', () => {
    const { g, r, session } = setup();
    const f = lives();
    g.statFields!.push(f);
    r.rowOnRight = [[stat('lives', 2)]];
    setStat(session, 'b', f, 3);
    const [e] = right(g, session, ['a'], open(g, session));
    giveTo(session, [e.id], 'b');
    settleGains(g, session);
    expect(session.cutGains).toBeDefined();
    expect(statNumber(g, session, 'b', f)).toBe(3);
    // (As 🕘 History's or Ctrl+Z's Undo of Give to… does.)
    undo(session);
    settleGains(g, session);
    // (Ann's own counts again: checked, nothing left out.)
    expect(session.cutGains).toEqual({ [e.id]: {} });
    expect(['a', 'b'].map((id) => statNumber(g, session, id, f))).toEqual([2, 3]);
    const saved = JSON.parse(JSON.stringify(session));
    saved.cutGains = { x: { lives: 1, bad: 'no', neg: -1 }, y: 'junk', z: {} };
    migrateSession(saved, g);
    // (Ann's reward, counting and left out of the saved cuts: checked as it loads.)
    expect(saved.cutGains).toEqual({ x: { lives: 1 }, z: {}, [e.id]: {} });
  });

  it('each reward is checked once, as it starts counting: past the max since another way (a sale), they keep it', () => {
    const { g, r, session } = setup();
    const f = lives();
    g.statFields!.push(f);
    r.rowOnRight = [[stat('lives', 2)], [stat('tix')]];
    const [e] = right(g, session, ['a'], open(g, session, 0, 0));
    expect(settleGains(g, session)).toEqual([]);
    // (A sale took her stored count past the max: it isn't pulled back.)
    session.stats = { ...session.stats, a: { ...session.stats?.a, lives: 3 } };
    backToBoard(session, g);
    right(g, session, ['b'], open(g, session, 0, 1));
    expect(settleGains(g, session)).toEqual([]);
    expect(statNumber(g, session, 'a', f)).toBe(5);
    expect(session.cutGains?.[e.id]).toEqual({});
  });

  it('a max given in the editor mid-show never cuts rewards counting all along; only those that start counting after', () => {
    const { g, r, session } = setup();
    const f = lives();
    const coins: StatField = { ...newStatField('Coins'), id: 'coins', start: 0, min: 0, audience: 'sheet' };
    g.statFields!.push(f, coins);
    r.rowOnRight = [[stat('lives', 1)], [stat('coins', 4)], [stat('coins', 4)]];
    right(g, session, ['a'], open(g, session, 0, 0));
    expect(settleGains(g, session)).toEqual([]);
    backToBoard(session, g);
    const [c1] = right(g, session, ['a'], open(g, session, 0, 1));
    backToBoard(session, g);
    const [c2] = right(g, session, ['a'], open(g, session, 0, 2));
    expect(settleGains(g, session)).toEqual([]);
    // (Checked as they start counting, though Coins has no max: an empty entry each.)
    expect([session.cutGains?.[c1.id], session.cutGains?.[c2.id]]).toEqual([{}, {}]);
    toggleEvent(session, c2.id);
    expect(settleGains(g, session)).toEqual([]);
    // ◀ Back to editor gives Coins a max of 3, then Resume with my edits (the session loaded again).
    coins.max = 3;
    migrateSession(session, g);
    expect(settleGains(g, session)).toEqual([]);
    expect(statNumber(g, session, 'a', coins)).toBe(4);
    // The one that stopped counting is judged afresh when it counts again: none of it fits.
    toggleEvent(session, c2.id);
    expect(settleGains(g, session, HOST_VIEWER)).toEqual(['Ann can’t carry any more Coins: 4 Coins not given']);
    expect(statNumber(g, session, 'a', coins)).toBe(4);
    // (The same in a show saved with only some rewards checked: loading marks the rest, so nothing is cut.)
    const saved = JSON.parse(JSON.stringify(session));
    delete saved.cutGains[c1.id];
    migrateSession(saved, g);
    expect(saved.cutGains[c1.id]).toEqual({});
    expect(settleGains(g, saved)).toEqual([]);
    // (Undone, the entry goes with it.)
    toggleEvent(session, c1.id);
    settleGains(g, session);
    expect(session.cutGains?.[c1.id]).toBeUndefined();
  });

  it('a show saved before rewards were checked: loading it trims nothing (its counting rewards count as checked)', () => {
    const { g, r, session } = setup();
    const f = lives();
    g.statFields!.push(f);
    r.rowOnRight = [[stat('lives', 2)], [stat('lives', 2)]];
    const [e] = right(g, session, ['a'], open(g, session, 0, 0));
    session.stats = { ...session.stats, a: { ...session.stats?.a, lives: 3 } };
    const saved = JSON.parse(JSON.stringify(session));
    delete saved.cutGains;
    migrateSession(saved, g);
    expect(saved.cutGains).toEqual({ [e.id]: {} });
    expect(settleGains(g, saved)).toEqual([]);
    expect(statNumber(g, saved, 'a', f)).toBe(5);
  });
});

describe('one of a kind and a player taken out of the game (removePlayer, restorePlayer)', () => {
  it('stays theirs while they’re out: never given to anyone else, so never two once they’re back', () => {
    const { g, r, session } = setup();
    const m: StatField = { ...newStatField('Mario'), id: 'mario', min: 0, max: 1, unique: true, audience: 'sheet' };
    g.statFields!.push(m);
    setStat(session, 'a', m, 1);
    removePlayer(session, 'a', g);
    // A reward for Bob says Ann has him (by name, though she's out).
    r.rowOnRight = [[stat('mario')]];
    const notes: string[] = [];
    expect(rewardFor(session, g, open(g, session), 'b', 0, undefined, notes)).toBeUndefined();
    expect(notes).toEqual(['Ann has Mario: not given']);
    restorePlayer(session, 'a');
    expect(['a', 'b'].map((id) => statNumber(g, session, id, m))).toEqual([1, 0]);
  });

  it('a reward counting again while its holder is out is left out (settleGains)', () => {
    const { g, r, session } = setup();
    const m: StatField = { ...newStatField('Mario'), id: 'mario', min: 0, max: 1, unique: true, audience: 'sheet' };
    g.statFields!.push(m);
    r.rowOnRight = [[stat('mario')]];
    const [e] = right(g, session, ['b'], open(g, session));
    toggleEvent(session, e.id);
    settleGains(g, session);
    setStat(session, 'a', m, 1);
    removePlayer(session, 'a', g);
    toggleEvent(session, e.id);
    expect(settleGains(g, session, { kind: 'host' })).toEqual(['Ann has Mario: not given']);
    restorePlayer(session, 'a');
    expect(['a', 'b'].map((id) => statNumber(g, session, id, m))).toEqual([1, 0]);
  });
});

describe('words', () => {
  it('the stage’s badge leaves out a host-only token; the panel says it as "a token" in one window', () => {
    const { g } = setup();
    const list = [stat('tix', 1), stat('gold', 5), item('key'), stat('map')];
    expect(rewardBadge(g, list)).toBe('🎟 1 · Key');
    expect(rewardWords(g, list, PANEL_VIEWER)).toBe('🎟 1 · a token · Key · a token');
    expect(rewardWords(g, list, STAGE_VIEWER)).toBe('🎟 1 · a token · Key · a token');
    expect(rewardWords(g, list, { kind: 'host' })).toBe('🎟 1 · Gold 5 · Key · Map');
    expect(rewardBadge(g, [stat('gold')])).toBe('');
  });

  it('＋ Award’s words say “a token” for a 🔒 part whoever is picked: never that one is at its max, or one of a kind held (rewardText)', () => {
    const { g, r, session, map, key } = setup();
    map.max = 2;
    key.max = 1;
    const mario: StatField = { ...newStatField('Mario'), id: 'mario', min: 0, max: 1, unique: true, audience: 'hidden' };
    g.statFields!.push(mario);
    r.rowOnRight = [[stat('tix'), stat('map'), stat('map'), stat('key'), stat('mario')]];
    const clueId = open(g, session);
    setStat(session, 'a', map, 2);
    setStat(session, 'a', key, 1);
    setStat(session, 'c', mario, 1);
    const said = (id: string, viewer = PANEL_VIEWER) => rewardText(session, g, clueId, id, 0, viewer);
    // (Ann is at the Map's max and Cat holds Mario: the 🔒 parts read the same for all. Key, which viewers see, as each gets it.)
    expect(['a', 'b', 'c'].map((id) => said(id))).toEqual(['🎟 1 · a token · a token', '🎟 1 · a token · Key · a token', '🎟 1 · a token · Key · a token']);
    // (In two windows, the host's own eyes: exactly what each would get.)
    expect(said('a', HOST_VIEWER)).toBe('🎟 1');
    expect(said('b', HOST_VIEWER)).toBe('🎟 1 · Map 2 · Key');
    // (Rewarded already on this opening: nothing.)
    right(g, session, ['b'], clueId);
    expect(said('b')).toBe('');
    // A tile giving only the 🔒 Map: Ann ✔ at its max gets nothing, and her words go as Bob's do once he got one.
    backToBoard(session, g);
    r.rowOnRight = [[stat('tix')], [stat('map')]];
    const only = open(g, session, 0, 1);
    const words = (id: string) => rewardText(session, g, only, id, 0, PANEL_VIEWER);
    expect([words('a'), words('b')]).toEqual(['a token', 'a token']);
    right(g, session, ['a', 'b'], only);
    expect(statNumber(g, session, 'a', map)).toBe(2);
    expect([words('a'), words('b')]).toEqual(['', '']);
    // (A miss isn't judged right: still said.)
    applyScore(session, g, ['c'], -200, 'Memes', only);
    expect(words('c')).toBe('a token');
  });

  it('a tile worth no points is named by its 🎁 face, as viewers see it (clueName: Reopen, the toasts, the log)', () => {
    const { g, r } = setup();
    const clue = r.categories[0].clues[0];
    clue.onRight = [item('key'), item('map')];
    expect(clueName(g, { round: 0, cat: 0, row: 0 })).toBe(`Memes $${(200).toLocaleString()}`);
    clue.value = 0;
    expect(tilePrize(g, r, r.categories[0], 0, clue)).toBe('Key');
    expect(clueName(g, { round: 0, cat: 0, row: 0 })).toBe('Memes 🎁 Key');
    // (Its value hidden in play: nor is the prize named.)
    clue.hideValue = true;
    expect(clueNameSeen(g, newSession(g), { round: 0, cat: 0, row: 0 })).toBe('Memes ? (row 1)');
    clue.hideValue = undefined;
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
    const { g, r, session, tickets, key, map } = setup();
    tickets.onPlates = true;
    key.onPlates = true;
    // (Host only: never on the plates, even marked so.)
    map.onPlates = true;
    r.rowOnRight = [[stat('tix', 2), stat('gold', 5), item('key'), item('map')]];
    const id = open(g, session);
    const [p] = groupPops(right(g, session, ['a'], id), session.players, '$', '#fc0', 'right', g);
    expect(p.moves).toEqual([
      { id: 'tix', what: '🎟', d: 2 },
      { id: 'key', what: 'Key', d: 1 },
    ]);
    expect(JSON.stringify(p)).not.toMatch(/Gold|Map/);
    // A token not on the plates, or plates that show nothing: not said there either.
    tickets.onPlates = undefined;
    expect(groupPops(session.scoreLog.slice(-1), session.players, '$', '#fc0', 'right', g)[0].moves).toEqual([{ id: 'key', what: 'Key', d: 1 }]);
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

  it('an undo step says what it gave too; in one window never a hidden one (named in two)', () => {
    const { g, r, session } = setup();
    r.rowOnRight = [[stat('tix')], [stat('gold')]];
    const id = open(g, session);
    expect(describeStep(session, right(g, session, ['a'], id), '$', false, g)).toBe('+$200 · 🎁 🎟 1 (Ann) · Memes');
    const zero = open(g, session, 1, 0);
    expect(describeStep(session, right(g, session, ['b'], zero, 0), '$', false, g)).toBe('🎁 🎟 1 (Bob) · Memes');
    const hidden = open(g, session, 0, 1);
    const events = right(g, session, ['c'], hidden);
    expect(describeStep(session, events, '$', true, g)).toBe('+$200 (Cat) · Memes');
    expect(describeStep(session, events, '$', false, g)).toBe('+$200 · 🎁 Gold (Cat) · Memes');
    // 👁 Shown on the plates: named, as the plates name it (worked out each time, so hidden again: left out again).
    session.shown = { gold: true };
    expect(describeStep(session, events, '$', true, g)).toBe('+$200 · 🎁 Gold (Cat) · Memes');
    delete session.shown;
    expect(describeStep(session, events, '$', true, g)).toBe('+$200 (Cat) · Memes');
  });

  it('in one window a step never tells a player at a 🔒 token’s max from one with room (History, Undo, Redo)', () => {
    const { g, r, session, map } = setup();
    map.max = 2;
    r.rowOnRight = [[stat('map'), stat('tix')]];
    setStat(session, 'a', map, 2);
    const id = open(g, session);
    const [ann] = right(g, session, ['a'], id);
    const [bob] = right(g, session, ['b'], id);
    // (Ann got no Map, Bob did.)
    expect(ann.gain?.stats?.map((s) => s.field)).toEqual(['tix']);
    expect(bob.gain?.stats?.map((s) => s.field).sort()).toEqual(['map', 'tix']);
    const said = [ann, bob].map((e) => describeStep(session, [e], '$', true, g));
    expect(said).toEqual(['+$200 · 🎁 🎟 1 (Ann) · Memes', '+$200 · 🎁 🎟 1 (Bob) · Memes']);
    expect(said.join()).not.toMatch(/a token|Map/);
    const rows = timelineRows(session, g, '$', true).filter((x) => x.text.includes('Memes'));
    expect(rows.map((x) => x.text.replace(/Ann|Bob/, '?'))).toEqual(rows.map(() => rows[0].text.replace(/Ann|Bob/, '?')));
    // (A 0-point tile whose reward is all 🔒: nothing said of it for either.)
    r.rowOnRight = [[stat('map'), stat('tix')], [stat('map')]];
    backToBoard(session, g);
    const zero = open(g, session, 0, 1);
    const both = right(g, session, ['a', 'b'], zero, 0).map((e) => describeStep(session, [e], '$', true, g));
    expect(both[0].replace('Ann', 'Bob')).toBe(both[1]);
    expect(both.join()).not.toMatch(/🎁/);
    // Two windows: the panel names it, where it was given.
    expect(describeStep(session, [bob], '$', false, g)).toBe('+$200 · 🎁 Map · 🎟 1 (Bob) · Memes');
  });

  it('a tile’s 🎁 badge and prize face name a token shown on the plates mid-show (the live game)', () => {
    const { g, r, session } = setup();
    r.rowOnRight = [[stat('gold')]];
    const cat = r.categories[0];
    const clue = { ...cat.clues[0], value: 0 };
    expect(rewardBadge(liveGame(g, session), tileReward(r, cat, 0, clue))).toBe('');
    session.shown = { gold: true };
    expect(rewardBadge(liveGame(g, session), tileReward(r, cat, 0, clue))).toBe('Gold');
    expect(tilePrize(liveGame(g, session), r, cat, 0, clue)).toBe('Gold');
  });
});
