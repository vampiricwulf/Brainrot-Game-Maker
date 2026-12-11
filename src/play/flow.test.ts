import { describe, expect, it } from 'vitest';
import { newId, textSlide, type ScoreEvent, type Session, type StatField } from '../lib/model';
import {
  applyRank,
  applyScore,
  currentClueInfo,
  finalChoose,
  finalJudge,
  finalNext,
  goToRound,
  hasWager,
  judgePartner,
  logZero,
  newSession,
  openClue,
  score,
  undo,
} from '../lib/session';
import { setPartner, setPartnerGame } from '../lib/partner';
import type { BoardRound } from '../lib/model';
import { cuesAfter, MAX_CUES, type SoundCue } from '../lib/live';
import { finalNextStep, logged, revealStep, setShown, undoAction, redoAction, type PlateThing } from '../lib/toolset';
import { liveGame } from '../lib/visibility';
import { jeopardyGame } from '../lib/testgame';
import {
  awardJob,
  awardVerdict,
  chipWidth,
  gainMoves,
  groupPops,
  missCounts,
  partnerPops,
  PLATE_ROW,
  plateCenter,
  plateCounts,
  plateParts,
  plateRest,
  plateRow,
  plateRowRoom,
  plateWord,
  SCORE_CHIP,
  rowBlips,
  plateScore,
  plateScores,
  platesClear,
  plateWidth,
  pressIds,
  rankPops,
  stopsTimer,
  wagersIn,
} from './flow';

function setup(players = 3) {
  const game = jeopardyGame();
  for (let i = 0; i < players; i++) game.players.push({ id: newId(), name: ['Ann', 'Bo', 'Cy', 'Di', 'Ed'][i], color: `#00000${i}` });
  const session = newSession(game);
  return { game, session, ids: session.players.map((p) => p.id) };
}

describe('the countdown', () => {
  it('stops for a right answer and for the answer going up, not for a wrong answer', () => {
    expect(stopsTimer('clue', 'right')).toBe(true);
    expect(stopsTimer('clue', 'reveal')).toBe(true);
    expect(stopsTimer('tiebreaker', 'right')).toBe(true);
    expect(stopsTimer('final', 'reveal')).toBe(true);
    expect(stopsTimer('clue', 'wrong')).toBe(false);
    // A Daily Double's own player missing it: nobody else answers, so its clock stops too.
    expect(stopsTimer('clue', 'wrong', true)).toBe(true);
    // An adjustment on the board isn't an answer: the host's own countdown goes on.
    expect(stopsTimer('board', 'right')).toBe(false);
    expect(stopsTimer('rpg', 'right')).toBe(false);
  });
});

describe('a partner clue’s pops', () => {
  it('a 0 pops only for a ✔ that gave a 🎁 reward viewers see (never one all 🔒 hidden, nor a ✘)', () => {
    const { game, session, ids } = setup(3);
    const tix: StatField = { id: 'tix', name: 'Tickets', symbol: '🎟', type: 'number', min: 0, audience: 'sheet', onPlates: true };
    const ring: StatField = { id: 'ring', name: 'Ring', type: 'number', min: 0, audience: 'hidden' };
    game.statFields = [tix, ring];
    const ev = (i: number, delta: number, gain?: ScoreEvent['gain']): ScoreEvent => ({
      id: newId(),
      ts: 1,
      playerId: ids[i],
      delta,
      reason: 'x',
      ...(gain ? { gain } : {}),
    });
    const a = ev(0, 0, { stats: [{ field: 'tix', amount: 1 }] });
    const b = ev(1, 0, { stats: [{ field: 'ring', amount: 1 }] });
    const c = ev(2, 0);
    const d = ev(0, 200);
    expect(partnerPops([a, b, c, d], game, true)).toEqual([a, d]);
    expect(partnerPops([a, b, c, d], game, false)).toEqual([d]);
    const pops = groupPops(partnerPops([a], game, true), session.players, '$', '#fc0', 'right', game);
    expect(pops.map((p) => [p.text, p.moves?.length ?? 0])).toEqual([['Ann', 1]]);
  });
});

describe('score pops', () => {
  it('shows one pop for a group award, and one per player for a single award', () => {
    const { game, session, ids } = setup(3);
    const all = applyScore(session, game, ids, 200, 'x');
    expect(groupPops(all, session.players, '$', '#fc0')).toEqual([{ text: 'Everyone +$200', who: 'Everyone', amount: '+$200', color: '#fc0' }]);
    const two = applyScore(session, game, ids.slice(0, 2), 1000, 'x');
    expect(groupPops(two, session.players, '$', '#fc0')).toEqual([
      { text: `Ann & Bo +$${(1000).toLocaleString()}`, who: 'Ann & Bo', amount: `+$${(1000).toLocaleString()}`, color: '#fc0' },
    ]);
    const one = applyScore(session, game, [ids[2]], -400, 'x');
    const long = session.players.slice(0, 2).map((p, i) => ({ ...p, name: `A really long player name ${i}` }));
    expect(
      groupPops(
        long.map((p) => ({ id: p.id, ts: 0, playerId: p.id, delta: 200, reason: 'x' }) as never),
        [...long, ...session.players.slice(2)],
        '$',
        '#fc0',
      )[0].who,
    ).toBe('2 players');
    expect(groupPops(one, session.players, '$', '#fc0')).toEqual([{ text: 'Cy −$400', who: 'Cy', amount: '−$400', color: '#000002', playerId: ids[2] }]);
  });

  it('names three players when not everyone scored, and splits a group whose amounts differ', () => {
    const { game, session, ids } = setup(5);
    const three = applyScore(session, game, ids.slice(0, 3), 200, 'x');
    expect(groupPops(three, session.players, '$', '#fc0').map((p) => p.text)).toEqual(['Ann, Bo & Cy +$200']);
    // No negative scores: a deduction stops at 0 for the player with less.
    game.settings.allowNegativeScores = false;
    applyScore(session, game, [ids[0]], 300, 'x');
    const ded = applyScore(session, game, ids.slice(0, 2), -500, 'x');
    expect(groupPops(ded, session.players, '$', '#fc0').map((p) => p.text)).toEqual(['Ann −$500', 'Bo −$200']);
  });

  it('leads a judged answer’s pop with its verdict (not the player’s colour), and leaves an adjustment without one', () => {
    const { game, session, ids } = setup(3);
    const wrong = applyScore(session, game, [ids[1]], -200, 'x');
    expect(groupPops(wrong, session.players, '$', '#fc0', 'wrong')).toEqual([
      { text: 'Bo −$200', who: 'Bo', amount: '−$200', color: '#000001', playerId: ids[1], verdict: 'wrong' },
    ]);
    const right = applyScore(session, game, ids, 200, 'x');
    expect(groupPops(right, session.players, '$', '#fc0', 'right').map((p) => p.verdict)).toEqual(['right']);
    // No negative scores: a wrong answer at 0 takes nothing, and is still wrong.
    expect(groupPops(logZero(session, [ids[0]], 'x', undefined, false), session.players, '$', '#fc0', 'wrong')[0].verdict).toBe('wrong');
    // The host's ＋ Award / − Deduct on the board: no verdict.
    expect(groupPops(wrong, session.players, '$', '#fc0')[0].verdict).toBeUndefined();
  });

  it('gives an award a verdict on a clue, the tiebreaker, or a question still to judge, and none for an adjustment', () => {
    expect(awardVerdict(-1, 'clue', false, false)).toBe('wrong');
    expect(awardVerdict(1, 'tiebreaker', false, false)).toBe('right');
    // An RPG or board game question pop-up up (Session.asked): judged.
    expect(awardVerdict(-1, 'rpg', true, false)).toBe('wrong');
    expect(awardVerdict(1, 'boardgame', true, false)).toBe('right');
    // A board game turn's question, put away: still that question's.
    expect(awardVerdict(-1, 'boardgame', false, true)).toBe('wrong');
    // A plain pop-up (a sign, no answer: never Session.asked), or nothing up: the host's own adjustment.
    expect(awardVerdict(-1, 'rpg', false, false)).toBeUndefined();
    expect(awardVerdict(1, 'rpg', false, false)).toBeUndefined();
    expect(awardVerdict(-1, 'board', false, false)).toBeUndefined();
  });

  it('Misses cost nothing: only a wrong answer judged is forgiven; − Deduct on the board and right answers count', () => {
    // (Under the rule: a ✘ on a clue, the tiebreaker or a question pop-up takes nothing.)
    expect(missCounts(-1, 'wrong', true)).toBe(false);
    expect(missCounts(-1, awardVerdict(-1, 'tiebreaker', false, false), true)).toBe(false);
    // The host's own − Deduct with no question up (the board, an RPG round) still takes points.
    expect(missCounts(-1, awardVerdict(-1, 'board', false, false), true)).toBe(true);
    expect(missCounts(-1, awardVerdict(-1, 'rpg', false, false), true)).toBe(true);
    // Without the rule, and for ✔, nothing changes.
    expect(missCounts(-1, 'wrong', false)).toBe(true);
    expect(missCounts(1, 'right', true)).toBe(true);
  });

  it('sits a player’s pop over their plate, as the score bar lays them out', () => {
    // 3 players: 420px plates, centred.
    expect(plateCenter(3, 0)).toBe(522);
    expect(plateCenter(3, 1)).toBe(960);
    // 8 players fill the width (narrower than 320px each).
    expect(plateCenter(8, 0)).toBeCloseTo(133.125);
    expect(plateCenter(8, 7)).toBeCloseTo(1786.875);
    // Room kept for the join code at the right moves them left.
    expect(plateCenter(8, 7, 230)).toBeLessThan(plateCenter(8, 7));
  });

  it('the scores window’s plates stay put beside its countdown while they fit clear of it', () => {
    // 3 plates of 420px (1296px) fit between two 304px ends; 4 (1734px) don't, so they make room for it.
    expect(platesClear(3, 280)).toBe(true);
    expect(platesClear(4, 280)).toBe(false);
    expect(platesClear(12, 280)).toBe(false);
    expect(platesClear(1, 280)).toBe(true);
  });

  it('a ✔ for each Final wager that’s in, only while wagers are taken', () => {
    const final = { players: ['a', 'b', 'c'], wagers: { a: 0, b: 500 } } as unknown as Session['final'];
    expect(wagersIn({ phase: 'final', finalStep: 'wagers', final })).toEqual(['a', 'b']);
    expect(wagersIn({ phase: 'final', finalStep: 'question', final })).toEqual([]);
    expect(wagersIn({ phase: 'board', final })).toEqual([]);
  });

  it('a plate shows the whole score when it fits, else a short one (never cut in the middle)', () => {
    expect(plateScore(999_999_999, '$', 3)).toBe('$999,999,999');
    expect(plateScore(12_400, '$', 12)).toBe('$12,400');
    expect(plateScore(999_999_999, '$', 12)).toBe('$999.9M');
    expect(plateScore(-1_234_567_890, 'pts', 12)).toBe('−1.2B pts');
    // Narrower still (20 plates, or 16 with a word symbol, or 14 and the countdown): shorter forms, never one cut off.
    expect(plateScore(1200, '$', 20)).toBe('$1K');
    expect(plateScore(-800, '$', 20)).toBe('−800');
    expect(plateScore(123_456, '$', 20)).toBe('123K');
    expect(plateScore(1200, 'pts', 16)).toBe('1,200');
    expect(plateScore(5000, 'pts', 14, 250)).toBe('5,000');
    expect(plateScore(123_456, 'pts', 16)).toBe('123K');
    // The scores-only window's bar making room for its countdown (280px): "$800" fits 18 plates of 1920px, not of 1640px.
    expect(plateScore(800, '$', 18)).toBe('$800');
    expect(plateScore(800, '$', 18, 280)).toBe('800');
    // Pill plates pad their scores 24px a side, not 8px: 16 of them have room for "1K", not "1,200".
    expect(plateScore(1200, 'pts', 16, 0, 1920, 24)).toBe('1K');
  });

  it('a bar of plates has its symbol on every score or on none', () => {
    const zeros = (n: number) => Array<number>(n).fill(0);
    // 20 plates: "$800" doesn't fit, so no plate keeps "$" ("$1K | 800 | $2K" otherwise), and "1.2K" fits without it.
    expect(plateScores([1200, 800, 2000, 0, -800, ...zeros(15)], '$').slice(0, 5)).toEqual(['1.2K', '800', '2K', '0', '−800']);
    // 16 plates: "0 pts" fits but "1,200 pts" doesn't.
    expect(plateScores([0, 1200, ...zeros(14)], 'pts').slice(0, 2)).toEqual(['0', '1,200']);
    // Room for them all: each keeps it, and its own form ("$999.9M" beside "$1,200").
    expect(plateScores([1200, 0, 2000], '$')).toEqual(['$1,200', '$0', '$2,000']);
    expect(plateScores([999_999_999, 1200, ...zeros(10)], '$').slice(0, 2)).toEqual(['$999.9M', '$1,200']);
    // A symbol of two or more characters: "R$1K" doesn't fit 20 plates but "1.2K" and "R$0" do; no plate keeps it.
    expect(plateScores([1200, 1500, ...zeros(18)], 'R$').slice(0, 3)).toEqual(['1.2K', '1.5K', '0']);
    expect(plateScores([1200, 1500, ...zeros(16)], 'US$').slice(0, 3)).toEqual(['1.2K', '1.5K', '0']);
  });
});

describe('the score plates’ thin row (Forge Phase 1)', () => {
  it('is one thin row, from the score’s room: the band keeps its height', () => {
    expect(PLATE_ROW).toBe(22);
  });

  it('shows every chip that fits, then “+N” for the rest', () => {
    expect(plateRow([30, 30, 30], 200)).toEqual({ shown: 3, more: 0 });
    // 3 chips of 60 don't fit 150 with their gaps: 1 and "+2" do.
    expect(plateRow([60, 60, 60], 150)).toEqual({ shown: 1, more: 2 });
    // Nothing fits but the "+N".
    expect(plateRow([200], 50)).toEqual({ shown: 0, more: 1 });
    expect(plateRow([], 50)).toEqual({ shown: 0, more: 0 });
  });

  it('at 20 players and 2 game plates (22 plates) a counter or a “+N” still fits', () => {
    const room = plateRowRoom(22);
    expect(room).toBeGreaterThan(0);
    expect(plateWidth(22)).toBeCloseTo((1872 - 18 * 21) / 22);
    expect(chipWidth('🎟 2')).toBeLessThanOrEqual(room);
    const r = plateRow([chipWidth('🎟 12'), chipWidth('', true), chipWidth('', true), chipWidth('', true)], room);
    expect(r.shown + r.more).toBe(4);
    expect(r.more).toBeGreaterThan(0);
    // All 22 plates fit the bar.
    expect(plateCenter(22, 21) + plateWidth(22) / 2).toBeLessThanOrEqual(1920 - 24 + 0.001);
    // A pill plate pads more: less room.
    expect(plateRowRoom(22, 0, 1920, 24)).toBeLessThan(room);
  });

  it('“+N” stands for the chips past those shown, and its tooltip names them (the host’s copy: a click opens them)', () => {
    const list: PlateThing[] = [
      { kind: 'stat', id: SCORE_CHIP, text: '$200' },
      { kind: 'token', id: 'tix', what: '🎟', text: '🎟 2', n: 2 },
      { kind: 'token', id: 'mario', what: 'Mario', text: 'Mario', n: 1, unique: true },
      { kind: 'stat', id: 'vip', text: 'VIP' },
    ];
    expect(plateRest(list, 4)).toEqual({ rest: [], title: '' });
    const r = plateRest(list, 1);
    expect(r.rest.map((t) => t.id)).toEqual(['tix', 'mario', 'vip']);
    expect(r.title).toBe('3 more: 🎟 2, Mario, VIP');
    expect(plateRest(list, 2, true).title).toBe('2 more: Mario, VIP. Click for the list');
    // A headline round's score, hidden on a narrow plate, says what it is.
    expect(plateRest(list, 0).title).toBe('4 more: Score $200, 🎟 2, Mario, VIP');
    expect(plateWord(list[0])).toBe('Score $200');
  });

  it('a blip for each count that changed on a plate’s row (not the first time it shows, nor for one gone)', () => {
    expect(rowBlips(undefined, { tix: 2 })).toEqual({});
    expect(rowBlips({ tix: 2, mario: 1 }, { tix: 3, mario: 1 })).toEqual({ tix: 1 });
    expect(rowBlips({ tix: 2 }, { tix: 0, coin: 3 })).toEqual({ tix: -2, coin: 3 });
    expect(rowBlips({ tix: 2, mario: 1 }, { tix: 2 })).toEqual({});
  });

  it('a plate’s changes in words, for its pop and the phone: a token by its symbol, else its name (one of a kind too), two at most', () => {
    const row = (tix: number, mario = 0, coin = 0): PlateThing[] => [
      { kind: 'token', id: 'tix', what: '🎟', text: `🎟 ${tix}`, n: tix },
      { kind: 'stat', id: 'lucky', text: 'Lucky' },
      ...(mario ? [{ kind: 'token' as const, id: 'mario', what: 'Mario', text: 'Mario', n: mario, unique: true as const }] : []),
      ...(coin ? [{ kind: 'token' as const, id: 'coin', what: 'Gold coin', text: `Gold coin ${coin}`, n: coin }] : []),
    ];
    expect(plateCounts(row(3, 1))).toEqual({ tix: 3, mario: 1 });
    expect(plateParts(undefined, row(3))).toEqual([]);
    expect(plateParts({ tix: 2 }, row(3))).toEqual(['🎟 +1']);
    expect(plateParts({ tix: 3, mario: 1 }, row(1, 1))).toEqual(['🎟 −2']);
    expect(plateParts({ tix: 3 }, row(3, 1))).toEqual(['Mario +1']);
    expect(plateParts({ tix: 3 }, row(4, 1, 2))).toEqual(['🎟 +1', 'Mario +1']);
  });

  it('a 🎁 reward on the plates, as its chips say it: only tokens on the plates viewers see, and one shown on them mid-show', () => {
    const { game, session, ids } = setup(2);
    const tix: StatField = { id: 'tix', name: 'Tickets', type: 'number', start: 0, symbol: '🎟', audience: 'sheet', display: 'counter', onPlates: true };
    const mario: StatField = {
      id: 'mario',
      name: 'Mario',
      type: 'number',
      start: 0,
      min: 0,
      audience: 'sheet',
      display: 'counter',
      onPlates: true,
      unique: true,
    };
    const key: StatField = { id: 'key', name: 'Key', type: 'number', start: 0, min: 0, audience: 'sheet', display: 'counter' };
    const ring: StatField = { id: 'ring', name: 'Cursed ring', type: 'number', start: 0, min: 0, audience: 'hidden', display: 'counter' };
    game.statFields = [tix, mario, key, ring];
    const gain = { stats: ['tix', 'mario', 'key', 'ring'].map((field) => ({ field, amount: field === 'tix' ? 2 : 1 })) };
    expect(gainMoves(game, ids[0], gain)).toEqual([
      { id: 'tix', what: '🎟', d: 2 },
      { id: 'mario', what: 'Mario', d: 1 },
    ]);
    // 👁 Shown on the plates for the show: the game as the show has it says it too (the game as written never does).
    setShown(game, session, ring.id, true);
    expect(gainMoves(liveGame(game, session), ids[0], gain).map((m) => m.id)).toEqual(['tix', 'mario', 'ring']);
    expect(gainMoves(game, ids[0], gain).map((m) => m.id)).toEqual(['tix', 'mario']);
    // "Nothing but the score": none.
    game.settings.plates = 'none';
    expect(gainMoves(game, ids[0], gain)).toEqual([]);
  });

  it('game plates count among the plates: with none, the layout is today’s', () => {
    expect(plateScores([1200, 800, ...Array<number>(18).fill(0)], '$', 0, 1920, 8, 0)).toEqual(plateScores([1200, 800, ...Array<number>(18).fill(0)], '$'));
    // 20 players and 2 game plates: narrower plates, shorter scores.
    expect(plateScores([1200, ...Array<number>(19).fill(0)], 'pts', 0, 1920, 8, 2)[0]).toBe(plateScore(1200, 'pts', 22));
  });
});

describe('sound cues', () => {
  const cue = (n: string, cut = false): SoundCue => ({ media: 'builtin:right', nonce: n, ...(cut ? { cut } : {}) });

  it('lets short cues overlap, a few at most', () => {
    let playing: SoundCue[] = [];
    playing = cuesAfter(playing, cue('a'));
    playing = cuesAfter(playing, cue('b'));
    expect(playing.map((c) => c.nonce)).toEqual(['a', 'b']);
    // The same cue again (the live state sent twice) isn't a new one.
    expect(cuesAfter(playing, playing[1])).toBe(playing);
    for (const n of ['c', 'd']) playing = cuesAfter(playing, cue(n));
    expect(playing.map((c) => c.nonce)).toEqual(['b', 'c', 'd']);
    expect(playing.length).toBe(MAX_CUES);
  });

  it('stops the others for a cue that cuts in, and all of them when the sound is stopped', () => {
    const playing = [cue('think'), cue('x')];
    expect(cuesAfter(playing, cue('reveal', true)).map((c) => c.nonce)).toEqual(['reveal']);
    expect(cuesAfter(playing, null)).toEqual([]);
  });
});

describe('Final wagers', () => {
  function inFinal() {
    const t = setup(3);
    applyScore(t.session, t.game, t.ids, 500, 'x');
    goToRound(t.session, t.game, 1);
    return t;
  }

  it('goes on to the question as a step: Ctrl+Z goes back to the wagers, the wagers kept', () => {
    const { game, session, ids } = inFinal();
    const f = session.final!;
    for (const [i, id] of ids.entries()) logged(session, `wager ${i}`, () => (f.wagers[id] = 100 * (i + 1)));
    finalNextStep(session, game);
    expect(session.finalStep).toBe('question');
    const e = undoAction(session, game);
    expect(e?.text).toBe('Wagers locked, question shown');
    expect(session.finalStep).toBe('wagers');
    expect(ids.map((id) => f.wagers[id])).toEqual([100, 200, 300]);
    redoAction(session, game);
    expect(session.finalStep).toBe('question');
    // Each step on is its own: Ctrl+Z goes back one at a time, the wagers kept all the way.
    finalNextStep(session, game);
    finalNextStep(session, game);
    expect(session.finalStep).toBe('reveal');
    expect(undoAction(session, game)?.text).toBe('Reveals started');
    expect(session.finalStep).toBe('answer');
    expect(undoAction(session, game)?.text).toBe('Final answer shown');
    expect(session.finalStep).toBe('question');
    undoAction(session, game);
    expect([session.finalStep, f.wagers[ids[2]]]).toEqual(['wagers', 300]);
  });

  it('shows and hides the answer (R) as steps', () => {
    const { game, session, ids } = inFinal();
    for (const id of ids) session.final!.wagers[id] = 0;
    finalNextStep(session, game);
    revealStep(session, game);
    expect(session.finalStep).toBe('answer');
    revealStep(session, game);
    expect(session.finalStep).toBe('question');
    expect(undoAction(session, game)?.text).toBe('Final answer hidden');
    expect(session.finalStep).toBe('answer');
    expect(undoAction(session, game)?.text).toBe('Final answer shown');
    expect(session.finalStep).toBe('question');
  });

  it('undoes a player sitting out, their place in the reveal order and all', () => {
    const t = setup(3);
    const { game, session, ids } = t;
    for (const [i, id] of ids.entries()) applyScore(session, game, [id], 300 - i * 100, 'x');
    goToRound(session, game, 1);
    const order = [...session.final!.order];
    logged(session, 'out', () => finalChoose(session, game, ids[1], false));
    logged(session, 'in', () => finalChoose(session, game, ids[1], true));
    // Back in its place (lowest score first), not last.
    expect(session.final!.order).toEqual(order);
    undoAction(session, game);
    expect([session.final!.players.includes(ids[1]), session.final!.chosen]).toEqual([false, { [ids[1]]: false }]);
    undoAction(session, game);
    expect([session.final!.order, session.final!.chosen]).toEqual([order, undefined]);
  });

  it('never takes a missing wager as 0: that player isn’t judged until it’s in', () => {
    const { game, session, ids } = inFinal();
    const f = session.final!;
    f.wagers[ids[0]] = 200;
    f.wagers[ids[1]] = 0;
    for (let i = 0; i < 3; i++) finalNext(session, game); // question, answer, reveal
    expect([hasWager(f, ids[0]), hasWager(f, ids[1]), hasWager(f, ids[2])]).toEqual([true, true, false]);
    expect(finalJudge(session, game, ids[2], true)).toBe(false);
    expect([f.results[ids[2]], score(session, ids[2])]).toEqual([undefined, 500]);
    expect(finalJudge(session, game, ids[1], true)).toBe(true);
    f.wagers[ids[2]] = 300;
    expect(finalJudge(session, game, ids[2], false)).toBe(true);
    expect(score(session, ids[2])).toBe(200);
  });
});

describe('Daily Double wagered at 0', () => {
  it('is logged as a 0 result, which Undo takes back', () => {
    const { session, ids } = setup(2);
    const events = logZero(session, [ids[0]], 'Daily Double', 'clue1', true);
    expect(events.map((e) => [e.delta, e.right])).toEqual([[0, true]]);
    expect(session.scoreLog.length).toBe(1);
    expect(score(session, ids[0])).toBe(0);
    expect(undo(session).length).toBe(1);
  });
});

describe('🏅 Rank pops', () => {
  it('one pop per plate, with its medal and points (a place with none says the place); sat out: no pop', () => {
    const { game, session, ids } = setup(4);
    (game.rounds[0] as { placement?: number[] }).placement = [5, 3, 0];
    const events = applyRank(session, game, 'k', 'S', [{ id: ids[2] }, { id: ids[0] }, { id: ids[1], tie: true }]);
    expect(rankPops(events, session.players, '$')).toEqual([
      { text: '🥇 Cy +$5', who: '🥇 Cy', amount: '+$5', color: '#000002', playerId: ids[2] },
      { text: '🥈 Ann +$3', who: '🥈 Ann', amount: '+$3', color: '#000000', playerId: ids[0] },
      { text: '🥈 Bo +$3', who: '🥈 Bo', amount: '+$3', color: '#000001', playerId: ids[1] },
    ]);
    const more = applyRank(session, game, 'k2', 'S', [{ id: ids[0] }, { id: ids[1] }, { id: ids[2] }, { id: ids[3] }]);
    expect(rankPops(more, session.players, '$').at(-1)).toEqual({ text: 'Di 4th', who: 'Di', amount: '4th', color: '#000003', playerId: ids[3] });
  });
});

describe('what the green and red buttons do (awardJob, pressIds)', () => {
  const setup = () => {
    const g = jeopardyGame();
    g.players = ['Ann', 'Bob', 'Cat'].map((name, i) => ({ id: name[0].toLowerCase(), name, color: ['#e6194b', '#3cb44b', '#4363d8'][i] }));
    const s = newSession(g);
    return { g, s };
  };

  it('one player on an open clue at its value judges (a verdict); anything else adds on top', () => {
    const { g, s } = setup();
    // No clue open (the board): adding, whoever and however much.
    expect(awardJob(s, g, ['a'], 200)).toBe('add');
    openClue(s, { round: 0, cat: 0, row: 0 }, g);
    const value = currentClueInfo(s, g)!.value;
    expect(awardJob(s, g, ['a'], value)).toBe('verdict');
    // (No amount typed: the clue's value.)
    expect(awardJob(s, g, ['a'], null)).toBe('verdict');
    // Another amount, or several players, or nobody: on top.
    expect(awardJob(s, g, ['a'], value + 100)).toBe('add');
    expect(awardJob(s, g, ['a', 'b'], value)).toBe('add');
    expect(awardJob(s, g, [], value)).toBe('add');
  });

  it('a Daily Double’s question: at the wager it judges, and with nobody picked its player is the one', () => {
    const { g, s } = setup();
    openClue(s, { round: 0, cat: 0, row: 0 }, g);
    s.dd = { stage: 'question', playerId: 'b', wager: 500 } as NonNullable<typeof s.dd>;
    expect(pressIds(s, [])).toEqual(['b']);
    expect(pressIds(s, ['c'])).toEqual(['c']);
    expect(awardJob(s, g, ['b'], 500)).toBe('verdict');
    expect(awardJob(s, g, ['b'], null)).toBe('verdict');
    expect(awardJob(s, g, ['b'], 200)).toBe('add');
    // (Not on its splash, nor on another clue: nobody picked is nobody.)
    s.dd.stage = 'splash';
    expect(pressIds(s, [])).toEqual([]);
  });

  it('a partner clue adds, unless it’s a steal; the tiebreaker, RPG and board-game rounds add', () => {
    const { g, s } = setup();
    const clue = (g.rounds[0] as BoardRound).categories[0].clues[1];
    clue.type = 'partner';
    setPartnerGame(clue, 'describe');
    clue.partner!.steal = true;
    s.currentPickerId = 'a';
    openClue(s, { round: 0, cat: 0, row: 1 }, g);
    const value = currentClueInfo(s, g)!.value;
    const p = s.partner!;
    setPartner(s, p, 'b', 'wheel');
    p.stage = 'live';
    expect(awardJob(s, g, ['c'], value)).toBe('add');
    judgePartner(s, g, false, value);
    expect(awardJob(s, g, ['c'], value)).toBe('verdict');
    for (const phase of ['tiebreaker', 'rpg', 'boardgame', 'board'] as const) {
      s.phase = phase;
      expect(awardJob(s, g, ['c'], value), phase).toBe('add');
    }
  });
  it('a question pop-up up judges one player at its worth, in any round (none: a 0 mark)', () => {
    const { g, s } = setup();
    const q = { questionSlide: textSlide('Q'), answerSlide: textSlide('A') };
    for (const phase of ['rpg', 'boardgame', 'board', 'slides'] as const) {
      s.phase = phase;
      s.asked = { id: 'p', at: 1, round: s.currentRound, from: 'Riddle cat', q, value: 300 };
      expect(awardJob(s, g, ['a'], 300), phase).toBe('verdict');
      expect(awardJob(s, g, ['a'], null), phase).toBe('verdict');
      expect(awardJob(s, g, ['a'], 200), phase).toBe('add');
      expect(awardJob(s, g, ['a', 'b'], 300), phase).toBe('add');
      // (No worth: a 0 mark, its 🎁 the prize; an amount typed adds.)
      delete s.asked.value;
      expect(awardJob(s, g, ['a'], null), phase).toBe('verdict');
      expect(awardJob(s, g, ['a'], 0), phase).toBe('verdict');
      expect(awardJob(s, g, ['a'], 200), phase).toBe('add');
    }
    // (Another round's is put away: nothing to judge.)
    s.phase = 'rpg';
    s.asked = { id: 'p', at: 1, round: s.currentRound + 1, from: 'Riddle cat', q, value: 300 };
    expect(awardJob(s, g, ['a'], 300)).toBe('add');
  });
});
