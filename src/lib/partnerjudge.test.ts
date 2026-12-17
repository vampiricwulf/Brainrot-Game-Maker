// 🤝 Judging a partner clue (docs/PARTNER-CLUES-SPEC.md §6.6, §9, §15): ✔ Got it / ✘ Missed score the two in one undo
// step with the clue's shares, the partner never losing points by default, the guesser picking next, a player scored by
// hand left as they are, and the phones' line saying how it went.
import { describe, expect, it } from 'vitest';
import { jeopardyGame } from './testgame';
import { gameRules, setSlideText, type BoardRound, type PartnerRules, type PartnerState } from './model';
import {
  marksText,
  noLoss,
  partnerPlayers,
  partnerReason,
  partnerShares,
  partnerVerdict,
  resultLine,
  setPartner,
  setPartnerGame,
  setPartnerPoints,
  HIDDEN_WORTH,
  sharesText,
  signed,
  startPartner,
  swapParts,
  wrongCost,
  guessersNow,
} from './partner';
import {
  applyScore,
  backToBoard,
  clueMarks,
  clueScored,
  migrateSession,
  newSession,
  openClue,
  partnerSteal,
  redo,
  score,
  tilePoints,
  toggleUsed,
  togetherLost,
  undo,
  judgePartner,
  reveal,
  wrongGuess,
} from './session';
import { phoneStatus } from './buzz';

const REF = { round: 0, cat: 0, row: 1 };

/** Ann (a), Bob (b), Cat (c), Dan (d), Ann picking; Movies $400 a partner clue; Bob is her partner, the question up. */
function setup(game: Parameters<typeof setPartnerGame>[1] = 'describe') {
  const g = jeopardyGame();
  g.players = ['Ann', 'Bob', 'Cat', 'Dan'].map((name, i) => ({ id: name[0].toLowerCase(), name, color: ['#e6194b', '#3cb44b', '#4363d8', '#f58231'][i] }));
  const r = g.rounds[0] as BoardRound;
  r.categories[0].title = 'Movies';
  const clue = r.categories[0].clues[1];
  clue.type = 'partner';
  setPartnerGame(clue, game);
  setSlideText(clue.answerSlide, 'Shrek');
  setSlideText(clue.cards![0], 'Shrek');
  const session = newSession(g);
  session.currentPickerId = 'a';
  openClue(session, REF, g);
  const s = session.partner!;
  setPartner(session, s, 'b', 'wheel');
  s.stage = 'live';
  return { g, clue, session, s };
}

const pair = (giver: PartnerState['giver'] = 'partner'): Pick<PartnerState, 'pickerId' | 'partnerId' | 'giver'> => ({ pickerId: 'a', partnerId: 'b', giver });
const pts = (shares: { id: string; points: number }[]) => Object.fromEntries(shares.map((x) => [x.id, x.points]));
const rulesOf = (game: Parameters<typeof gameRules>[0], more: Partial<PartnerRules> = {}): PartnerRules => ({ ...gameRules(game), ...more });

describe('the shares (§9.3, a $400 tile, Ann picked it, Bob is her partner)', () => {
  it('Describe it: got → Bob +$400, Ann +$200; missed → Ann −$200, Bob 0', () => {
    expect(pts(partnerShares(400, rulesOf('describe'), pair(), true))).toEqual({ b: 400, a: 200 });
    expect(pts(partnerShares(400, rulesOf('describe'), pair(), false))).toEqual({ b: 0, a: -200 });
  });

  it('Points “No penalty” and “The guesser loses it all”', () => {
    const clue = setup().clue;
    setPartnerPoints(clue, 'none');
    expect(pts(partnerShares(400, clue.partner!, pair(), false))).toEqual({ b: 0, a: 0 });
    setPartnerPoints(clue, 'all');
    expect(pts(partnerShares(400, clue.partner!, pair(), false))).toEqual({ b: 0, a: -400 });
    expect(pts(partnerShares(400, clue.partner!, pair(), true))).toEqual({ b: 400, a: 200 });
  });

  it('after ⇄ Swap: Ann describes, Bob guesses, and a miss costs nobody (Bob is the partner)', () => {
    const s = { ...pair(), giver: 'partner' as const };
    swapParts(s as PartnerState);
    expect(pts(partnerShares(400, rulesOf('describe'), s, true))).toEqual({ a: 400, b: 200 });
    expect(pts(partnerShares(400, rulesOf('describe'), s, false))).toEqual({ a: 0, b: 0 });
    expect(partnerPlayers(s).map((p) => p.role)).toEqual(['giver', 'guesser']);
    expect(partnerPlayers(s)[0].id).toBe('a');
  });

  it('Help a friend and Split clue', () => {
    expect(pts(partnerShares(400, rulesOf('help'), pair(), true))).toEqual({ b: 200, a: 400 });
    expect(pts(partnerShares(400, rulesOf('help'), pair(), false))).toEqual({ b: 0, a: -200 });
    expect(pts(partnerShares(400, rulesOf('split'), pair(), true))).toEqual({ b: 400, a: 400 });
    expect(pts(partnerShares(400, rulesOf('split'), pair(), false))).toEqual({ b: 0, a: -200 });
  });

  it('Custom: 150% / 0% if got, −25% / −25% if missed; the partner loses points only with the tick off', () => {
    const custom = rulesOf('custom', { got: { giver: 150, guesser: 0 }, missed: { giver: -25, guesser: -25 } });
    expect(pts(partnerShares(400, { ...custom, partnerSafe: false }, pair(), true))).toEqual({ b: 600, a: 0 });
    expect(pts(partnerShares(400, { ...custom, partnerSafe: false }, pair(), false))).toEqual({ b: -100, a: -100 });
    expect(pts(partnerShares(400, custom, pair(), false))).toEqual({ b: 0, a: -100 });
    // (After ⇄ Swap the partner guesses: the tick keeps them at 0 all the same.)
    expect(pts(partnerShares(400, custom, pair('picker'), false))).toEqual({ a: -100, b: 0 });
  });

  it('Solo: the bigger “got” share, or the guesser’s “missed” share (the tick changes nothing)', () => {
    const solo = { pickerId: 'a', partnerId: 'a', giver: 'partner' as const };
    expect(partnerShares(400, rulesOf('describe'), solo, true)).toEqual([{ id: 'a', role: 'solo', points: 400 }]);
    expect(partnerShares(400, rulesOf('describe'), solo, false)).toEqual([{ id: 'a', role: 'solo', points: -200 }]);
    expect(pts(partnerShares(400, rulesOf('help'), solo, true))).toEqual({ a: 400 });
  });

  it('whole points, rounded', () => {
    expect(pts(partnerShares(250, rulesOf('describe'), pair(), true))).toEqual({ b: 250, a: 125 });
    expect(pts(partnerShares(333, rulesOf('describe'), pair(), true))).toEqual({ b: 333, a: 167 });
    expect(pts(partnerShares(0, rulesOf('describe'), pair(), false))).toEqual({ b: 0, a: 0 });
  });

  it('no partner yet: nobody to score; a player already scored is left out', () => {
    expect(partnerShares(400, rulesOf('describe'), { pickerId: 'a', giver: 'partner' }, true)).toEqual([]);
    expect(pts(partnerShares(400, rulesOf('describe'), pair(), true, { b: { right: false, delta: -200 } }))).toEqual({ a: 200 });
  });
});

describe('judged, and the lines that say so', () => {
  const name = (id: string) => ({ a: 'Ann', b: 'Bob' })[id] ?? '?';

  it('is judged once each of the two has a mark; got by the guesser’s', () => {
    expect(partnerVerdict(pair(), {})).toEqual({ judged: false, got: false });
    expect(partnerVerdict(pair(), { b: { right: true, delta: 400 } })).toEqual({ judged: false, got: false });
    expect(partnerVerdict(pair(), { b: { right: true, delta: 400 }, a: { right: true, delta: 200 } })).toEqual({ judged: true, got: true });
    expect(partnerVerdict(pair(), { b: { right: false, delta: 0 }, a: { right: false, delta: -200 } })).toEqual({ judged: true, got: false });
    expect(partnerVerdict({ pickerId: 'a', giver: 'partner' }, {})).toEqual({ judged: false, got: false });
  });

  it('says what each button gives, the marks, the phones’ result and the log’s reason', () => {
    expect(
      sharesText(
        [
          { id: 'b', points: 400 },
          { id: 'a', points: 200 },
        ],
        name,
        '$',
      ),
    ).toBe('Bob +$400 · Ann +$200');
    expect(
      sharesText(
        [
          { id: 'b', points: 0 },
          { id: 'a', points: -200 },
        ],
        name,
        '$',
      ),
    ).toBe('Ann −$200');
    expect(
      sharesText(
        [
          { id: 'b', points: 0 },
          { id: 'a', points: 0 },
        ],
        name,
        '$',
      ),
    ).toBe('no points');
    // (One window, the tile's value hidden in play: the signs alone.)
    const shares = [
      { id: 'b', points: HIDDEN_WORTH },
      { id: 'a', points: -HIDDEN_WORTH / 2 },
    ];
    expect(sharesText(shares, name, '$', true)).toBe('Bob +? · Ann −?');
    expect([HIDDEN_WORTH, -1, 0].map((n) => signed(n, '$', true))).toEqual(['+?', '−?', '$0']);
    const got = { b: { right: true, delta: 400 }, a: { right: true, delta: 200 } };
    const missed = { a: { right: false, delta: -200 }, b: { right: false, delta: 0 } };
    expect(marksText(pair(), got, name, '$')).toBe('Bob ✔ +$400 · Ann ✔ +$200');
    expect(marksText(pair(), missed, name, '$')).toBe('Bob ✘ 0 · Ann ✘ −$200');
    expect(resultLine(pair(), got, name, '$')).toBe('✔ Got it! Bob +$400 · Ann +$200');
    expect(resultLine(pair(), missed, name, '$')).toBe('✘ Missed: Ann −$200');
    expect(resultLine(pair(), { a: { right: false, delta: 0 }, b: { right: false, delta: 0 } }, name, '$')).toBe('✘ Missed');
    expect(partnerReason(rulesOf('describe'), { giver: 'Bob', guesser: 'Ann' })).toBe('partner clue: Bob described, Ann guessed');
    expect(partnerReason(rulesOf('help'), { giver: 'Bob', guesser: 'Ann' })).toBe('partner clue: Bob helped, Ann answered');
    expect(partnerReason(rulesOf('describe'), { guesser: 'Ann', solo: true })).toBe('partner clue: Ann played it alone');
  });
});

describe('✔ Got it / ✘ Missed (judgePartner)', () => {
  it('scores both in one step, with the log’s reason; one undo takes both back, and redo brings them again', () => {
    const { g, session } = setup();
    const events = judgePartner(session, g, true, 400);
    expect(events.map((e) => [e.playerId, e.delta])).toEqual([
      ['b', 400],
      ['a', 200],
    ]);
    expect(new Set(events.map((e) => e.batchId)).size).toBe(1);
    expect(events[0].reason).toBe('Jeopardy! · Movies $400 (partner clue: Bob described, Ann guessed)');
    // Ann was the picker and guessed: the board stays with her, nothing is recorded.
    expect(session.currentPickerId).toBe('a');
    expect(events.some((e) => e.picker)).toBe(false);
    expect(undo(session)).toHaveLength(2);
    expect(clueMarks(session, session.partner!.clue)).toEqual({});
    expect(redo(session)).toHaveLength(2);
    expect(Object.keys(clueMarks(session, session.partner!.clue)).sort()).toEqual(['a', 'b']);
  });

  it('after ⇄ Swap the guesser (the partner) picks next, and an undo gives the board back', () => {
    const { g, session, s } = setup();
    swapParts(s);
    const events = judgePartner(session, g, true, 400);
    expect(events.map((e) => [e.playerId, e.delta])).toEqual([
      ['a', 400],
      ['b', 200],
    ]);
    expect(session.currentPickerId).toBe('b');
    expect(events[0].picker).toEqual({ was: 'a', now: 'b' });
    undo(session);
    expect(session.currentPickerId).toBe('a');
    redo(session);
    expect(session.currentPickerId).toBe('b');
  });

  it('the guesser picks next only after ✔ Got it, and only while ⚖ Who picks next is “Whoever scores picks next”', () => {
    const missed = setup();
    swapParts(missed.s);
    judgePartner(missed.session, missed.g, false, 400);
    expect(missed.session.currentPickerId).toBe('a');
    const off = setup();
    off.g.settings.picker = 'stay';
    swapParts(off.s);
    judgePartner(off.session, off.g, true, 400);
    expect(off.session.currentPickerId).toBe('a');
    // The round's own policy says first: keeps the pick (stay), seat order (the close passes it on), or the scorer picks.
    for (const [policy, picks] of [
      ['stay', 'a'],
      ['seat', 'a'],
      ['alternate', 'b'],
      ['award', 'b'],
    ] as const) {
      const r = setup();
      (r.g.rounds[0] as BoardRound).picker = policy;
      swapParts(r.s);
      judgePartner(r.session, r.g, true, 400);
      expect([policy, r.session.currentPickerId]).toEqual([policy, picks]);
    }
  });

  it('✘ Missed costs the guesser half and marks the partner with a 0', () => {
    const { g, session } = setup();
    const events = judgePartner(session, g, false, 400);
    expect(events.map((e) => [e.playerId, e.delta, e.right])).toEqual([
      ['b', 0, false],
      ['a', -200, undefined],
    ]);
    expect(clueMarks(session, session.partner!.clue)).toEqual({ b: { right: false, delta: 0 }, a: { right: false, delta: -200 } });
  });

  it('with negative scores off, a guesser on $0 still gets a ✘ mark (nothing to take)', () => {
    const { g, session, s } = setup();
    g.settings.allowNegativeScores = false;
    const events = judgePartner(session, g, false, 400);
    expect(events.map((e) => [e.playerId, e.delta, e.right])).toEqual([
      ['b', 0, false],
      ['a', 0, false],
    ]);
    expect(partnerVerdict(s, clueMarks(session, s.clue, s.at)).judged).toBe(true);
  });

  it('a player scored by hand first is left as they are; once both are marked there’s nothing more to judge', () => {
    const { g, session, s } = setup();
    applyScore(session, g, ['b'], -200, 'Bob said the word', s.clue);
    const events = judgePartner(session, g, true, 400);
    expect(events.map((e) => [e.playerId, e.delta])).toEqual([['a', 200]]);
    expect(judgePartner(session, g, true, 400)).toEqual([]);
    expect(partnerVerdict(s, clueMarks(session, s.clue, s.at))).toEqual({ judged: true, got: true });
    undo(session);
    expect(partnerVerdict(s, clueMarks(session, s.clue, s.at)).judged).toBe(false);
  });

  it('the shares are of the value given (the Amount box)', () => {
    const { g, session } = setup();
    expect(judgePartner(session, g, true, 1000).map((e) => e.delta)).toEqual([1000, 500]);
  });

  it('Solo: the picker alone', () => {
    const { g, session, s } = setup();
    s.includePicker = true;
    setPartner(session, s, 'a', 'wheel');
    expect(judgePartner(session, g, false, 400).map((e) => [e.playerId, e.delta])).toEqual([['a', -200]]);
  });

  it('nothing before the question shows, nor off the clue', () => {
    const { g, session, s } = setup();
    s.stage = 'pick';
    expect(judgePartner(session, g, true, 400)).toEqual([]);
    s.stage = 'distribute';
    expect(judgePartner(session, g, true, 400)).toHaveLength(2);
    backToBoard(session, g);
    expect(judgePartner(session, g, true, 400)).toEqual([]);
  });

  it('a tile played again starts afresh: the marks from before it opened don’t count', () => {
    const { g, session, clue } = setup();
    judgePartner(session, g, true, 400);
    backToBoard(session, g);
    toggleUsed(session, clue.id);
    session.currentPickerId = 'a';
    openClue(session, REF, g);
    const s = session.partner!;
    // (The same millisecond as the first play: opened later.)
    s.at = Date.now() + 1;
    setPartner(session, s, 'c', 'host');
    s.stage = 'live';
    expect(partnerVerdict(s, clueMarks(session, s.clue, s.at)).judged).toBe(false);
    s.at = 0;
    expect(partnerVerdict({ ...s, partnerId: 'b' }, clueMarks(session, s.clue, s.at)).judged).toBe(true);
  });
});

describe('the phones once it’s judged', () => {
  it('say how it went, then (the answer up) who played which part', () => {
    const { g, session } = setup();
    expect(phoneStatus(g, session)).toMatchObject({ text: '🤝 Bob describes → Ann guesses' });
    judgePartner(session, g, true, 400);
    expect(phoneStatus(g, session)).toEqual({ text: '✔ Got it! Bob +$400 · Ann +$200' });
    undo(session);
    judgePartner(session, g, false, 400);
    expect(phoneStatus(g, session)).toEqual({ text: '✘ Missed: Ann −$200' });
    reveal(session);
    expect(phoneStatus(g, session)).toEqual({ text: '🤝 Bob described → Ann guessed' });
    expect(JSON.stringify(phoneStatus(g, session))).not.toMatch(/Shrek/);
  });
});

describe('saved and read back', () => {
  it('a partner clue notes when it opened; a saved one with a bad time keeps the rest', () => {
    const { g, clue, session } = setup();
    expect(startPartner(session, clue, 1234).at).toBe(1234);
    session.partner = { clue: clue.id, at: 'soon' as unknown as number, stage: 'live', giver: 'partner', pickerId: 'a', partnerId: 'b' };
    migrateSession(session, g);
    expect(session.partner).toEqual({ clue: clue.id, stage: 'live', giver: 'partner', pickerId: 'a', partnerId: 'b' });
  });
});

describe('Misses cost nothing on a partner clue', () => {
  it('noLoss: a miss’s losing shares become 0, as “No penalty” has them (a got share stays)', () => {
    const rules = rulesOf('describe');
    expect(noLoss(rules, false)).toBe(rules);
    expect(pts(partnerShares(400, noLoss(rules, true), pair(), false))).toEqual({ b: 0, a: 0 });
    expect(pts(partnerShares(400, noLoss(rules, true), pair(), true))).toEqual({ b: 400, a: 200 });
  });

  it('✘ Missed gives each a 0 with what was at stake, the same marks as “No penalty”; ✔ after it gives the shares', () => {
    const free = setup();
    free.g.settings.missesFree = true;
    const events = judgePartner(free.session, free.g, false, 400);
    expect(events.map((e) => [e.playerId, e.delta, e.right, e.stake])).toEqual([
      ['b', 0, false, undefined],
      ['a', 0, false, 200],
    ]);
    const none = setup();
    setPartnerPoints(none.clue, 'none');
    const plain = judgePartner(none.session, none.g, false, 400);
    expect(plain.map((e) => [e.playerId, e.delta, e.right])).toEqual(events.map((e) => [e.playerId, e.delta, e.right]));
    // Undo, then ✔ Got it: the shares as ever.
    undo(free.session);
    expect(clueMarks(free.session, free.clue.id)).toEqual({});
    judgePartner(free.session, free.g, true, 400);
    expect(clueMarks(free.session, free.clue.id)).toEqual({ b: { right: true, delta: 400 }, a: { right: true, delta: 200 } });
  });
});

describe('buzzers, races and selections: the scoring (§25.9, a $400 tile, Ann picked it; Bob, Cat and Dan are the others)', () => {
  /** Movies $400, Describe it's points (describer 100% / guesser 50% if got; guesser −50% if missed), with `more`. */
  function play(more: Partial<PartnerRules>) {
    const g = jeopardyGame();
    g.players = ['Ann', 'Bob', 'Cat', 'Dan'].map((name, i) => ({ id: name[0].toLowerCase(), name, color: ['#e6194b', '#3cb44b', '#4363d8', '#f58231'][i] }));
    const r = g.rounds[0] as BoardRound;
    r.categories[0].title = 'Movies';
    const clue = r.categories[0].clues[1];
    clue.type = 'partner';
    setPartnerGame(clue, 'describe');
    Object.assign(clue.partner!, more);
    setSlideText(clue.answerSlide, 'Shrek');
    const session = newSession(g);
    session.currentPickerId = 'a';
    openClue(session, REF, g);
    const s = session.partner!;
    s.stage = 'live';
    const marks = () => clueMarks(session, s.clue, s.at ?? 0);
    /** Each player's mark: [right, delta], or null with none. */
    const marked = () => Object.fromEntries(['a', 'b', 'c', 'd'].map((id) => [id, marks()[id] ? [marks()[id].right, marks()[id].delta] : null]));
    const totals = () => Object.fromEntries(['a', 'b', 'c', 'd'].map((id) => [id, score(session, id)]));
    return { g, clue, session, s, marks, marked, totals };
  }
  /** (b) Ann describes, the others each for themselves, the guessers buzz in. */
  const b = (more: Partial<PartnerRules> = {}) => play({ sides: 'everyone', rivals: true, giver: 'picker', buzz: true, ...more });
  /** (c) Bob, Cat and Dan describe as one side, Ann guesses alone, she buzzes in. */
  const c = (more: Partial<PartnerRules> = {}) => play({ sides: 'everyone', giver: 'partner', buzz: true, ...more });
  /** (a) A race, Ann against Bob, Cat and Dan: the side that gets it 100%, the other side 0%, nobody 0%, wrong 50%. */
  const race = (more: Partial<PartnerRules> = {}) =>
    play({
      sides: 'everyone',
      race: true,
      giver: 'partner',
      got: { giver: 0, guesser: 100 },
      missed: { giver: 0, guesser: 0 },
      points: 'custom',
      wrong: 50,
      ...more,
    });

  describe('wrongCost', () => {
    it('left out: what a miss costs that guesser (the tick followed); set: the share, even with the tick', () => {
      const t = b();
      expect(wrongCost(400, t.clue.partner!, t.s, 'b')).toBe(0);
      expect(wrongCost(400, { ...t.clue.partner!, partnerSafe: false }, t.s, 'b')).toBe(200);
      expect(wrongCost(400, { ...t.clue.partner!, wrong: 50 }, t.s, 'b')).toBe(200);
      expect(wrongCost(400, { ...t.clue.partner!, wrong: 0 }, t.s, 'b')).toBe(0);
      const one = c();
      expect(wrongCost(400, one.clue.partner!, one.s, 'a')).toBe(200);
      const r = race({ wrong: undefined, missed: { giver: 0, guesser: -25 } });
      expect(wrongCost(400, r.clue.partner!, r.s, 'c')).toBe(100);
    });
  });

  describe('(b) Ann describes, the others each for themselves, the guessers buzz in', () => {
    it('Cat buzzes, right: Ann +$400, Cat ✔ +$200 and picks next, Bob and Dan ✘ 0', () => {
      const t = b();
      judgePartner(t.session, t.g, true, 400, undefined, 'c');
      expect(t.marked()).toEqual({ a: [true, 400], b: [false, 0], c: [true, 200], d: [false, 0] });
      expect(t.session.currentPickerId).toBe('c');
    });

    it('Bob wrong: ✘ 0 (the tick keeps it at 0), or −$200 with 50%; the others still in; a second wrong guess gives nothing', () => {
      const t = b();
      expect(wrongGuess(t.session, t.g, 'b', 400).map((e) => [e.playerId, e.delta, e.right])).toEqual([['b', 0, false]]);
      expect(t.marked()).toEqual({ a: null, b: [false, 0], c: null, d: null });
      expect(wrongGuess(t.session, t.g, 'b', 400)).toEqual([]);
      const w = b({ wrong: 50 });
      wrongGuess(w.session, w.g, 'b', 400);
      expect(w.marked()).toEqual({ a: null, b: [false, -200], c: null, d: null });
      // …then Cat right.
      judgePartner(w.session, w.g, true, 400, undefined, 'c');
      expect(w.marked()).toEqual({ a: [true, 400], b: [false, -200], c: [true, 200], d: [false, 0] });
    });

    it('all three wrong: each −$200, and the last gives Ann her missed share in the same step', () => {
      const t = b({ wrong: 50 });
      wrongGuess(t.session, t.g, 'b', 400);
      wrongGuess(t.session, t.g, 'c', 400);
      const last = wrongGuess(t.session, t.g, 'd', 400);
      expect(last.map((e) => e.playerId)).toEqual(['d', 'a']);
      expect(new Set(last.map((e) => e.batchId)).size).toBe(1);
      expect(t.marked()).toEqual({ a: [false, 0], b: [false, -200], c: [false, -200], d: [false, -200] });
      // (The describer's missed share −25%: Ann is the picker, the tick doesn't cover her.)
      const m = b({ wrong: 50, missed: { giver: -25, guesser: -50 }, points: 'custom' });
      for (const id of ['b', 'c', 'd']) wrongGuess(m.session, m.g, id, 400);
      expect(m.marked()).toEqual({ a: [false, -100], b: [false, -200], c: [false, -200], d: [false, -200] });
    });

    it('nobody buzzes; ✘ Missed: everyone ✘ 0', () => {
      const t = b();
      judgePartner(t.session, t.g, false, 400);
      expect(t.marked()).toEqual({ a: [false, 0], b: [false, 0], c: [false, 0], d: [false, 0] });
    });

    it('lose together: Bob wrong costs Cat and Dan the same, with no mark; then Dan right, or Cat wrong and ✘ Missed', () => {
      const t = b({ wrong: 50, together: true });
      const ev = wrongGuess(t.session, t.g, 'b', 400);
      expect(ev.map((e) => [e.playerId, e.delta, e.clueId, e.together])).toEqual([
        ['b', -200, t.s.clue, undefined],
        ['c', -200, undefined, t.s.clue],
        ['d', -200, undefined, t.s.clue],
      ]);
      expect(t.marked()).toEqual({ a: null, b: [false, -200], c: null, d: null });
      expect(togetherLost(t.session, t.s.clue, t.s.at)).toEqual({ c: -200, d: -200 });
      const then = structuredClone(t.session);
      judgePartner(t.session, t.g, true, 400, undefined, 'd');
      expect(t.marked()).toEqual({ a: [true, 400], b: [false, -200], c: [false, 0], d: [true, 200] });
      expect(t.totals()).toEqual({ a: 400, b: -200, c: -200, d: 0 });
      // …or Cat wrong, Dan passes, ✘ Missed.
      t.session.scoreLog = then.scoreLog;
      t.session.currentPickerId = 'a';
      wrongGuess(t.session, t.g, 'c', 400);
      judgePartner(t.session, t.g, false, 400);
      expect(t.marked()).toEqual({ a: [false, 0], b: [false, -200], c: [false, -200], d: [false, 0] });
      expect(t.totals()).toEqual({ a: 0, b: -400, c: -400, d: -400 });
    });
  });

  describe('(c) Bob, Cat and Dan describe, Ann guesses alone and buzzes in', () => {
    it('Ann right: each in full, or they split it', () => {
      const t = c();
      judgePartner(t.session, t.g, true, 400, undefined, 'a');
      expect(t.marked()).toEqual({ a: [true, 200], b: [true, 400], c: [true, 400], d: [true, 400] });
      const s = c({ sideScore: 'split' });
      judgePartner(s.session, s.g, true, 400, undefined, 'a');
      expect(s.marked()).toEqual({ a: [true, 200], b: [true, 133], c: [true, 133], d: [true, 133] });
    });

    it('Ann wrong ends it: her missed share (or 100%), the describers ✘ 0 (or −$100 each, the tick off)', () => {
      const t = c();
      const ev = wrongGuess(t.session, t.g, 'a', 400);
      expect(new Set(ev.map((e) => e.batchId)).size).toBe(1);
      expect(t.marked()).toEqual({ a: [false, -200], b: [false, 0], c: [false, 0], d: [false, 0] });
      const all = c({ wrong: 100 });
      wrongGuess(all.session, all.g, 'a', 400);
      expect(all.marked()).toEqual({ a: [false, -400], b: [false, 0], c: [false, 0], d: [false, 0] });
      const lose = c({ missed: { giver: -25, guesser: -50 }, points: 'custom', partnerSafe: false });
      wrongGuess(lose.session, lose.g, 'a', 400);
      expect(lose.marked()).toEqual({ a: [false, -200], b: [false, -100], c: [false, -100], d: [false, -100] });
    });

    it('Ann passes; ✘ Missed: −$200, the describers ✘ 0', () => {
      const t = c();
      judgePartner(t.session, t.g, false, 400);
      expect(t.marked()).toEqual({ a: [false, -200], b: [false, 0], c: [false, 0], d: [false, 0] });
    });

    it('the describers each for themselves, Ann right on Cat’s clue: Cat +$400, Bob and Dan ✘ 0', () => {
      const t = c({ rivals: true });
      judgePartner(t.session, t.g, true, 400, undefined, 'c');
      expect(t.marked()).toEqual({ a: [true, 200], b: [false, 0], c: [true, 400], d: [false, 0] });
    });

    it('a describer can’t guess wrong', () => {
      const t = c();
      expect(wrongGuess(t.session, t.g, 'b', 400)).toEqual([]);
    });
  });

  describe('(a) a race, Ann against Bob, Cat and Dan', () => {
    it('Cat right: her side each in full, split, or only her; Ann ✘ 0; Cat picks next', () => {
      const t = race();
      judgePartner(t.session, t.g, true, 400, undefined, 'c');
      expect(t.marked()).toEqual({ a: [false, 0], b: [true, 400], c: [true, 400], d: [true, 400] });
      expect(t.session.currentPickerId).toBe('c');
      const s = race({ sideScore: 'split' });
      judgePartner(s.session, s.g, true, 400, undefined, 'c');
      expect(s.marked()).toEqual({ a: [false, 0], b: [true, 133], c: [true, 133], d: [true, 133] });
      const o = race({ answererOnly: true });
      const ev = judgePartner(o.session, o.g, true, 400, undefined, 'c');
      expect(o.marked()).toEqual({ a: [false, 0], b: [true, 0], c: [true, 400], d: [true, 0] });
      // (🎁 None for the losing side, nor for Cat's side-mates.)
      expect(Object.fromEntries(ev.map((e) => [e.playerId, !!e.noReward]))).toEqual({ a: true, b: true, c: false, d: true });
      // (Without a winner, ✔ gives nothing.)
      expect(judgePartner(race().session, race().g, true, 400)).toEqual([]);
    });

    it('Ann right: +$400 and she keeps the board; the other side ✘ 0, or −$100 at −25%', () => {
      const t = race();
      const ev = judgePartner(t.session, t.g, true, 400, undefined, 'a');
      expect(t.marked()).toEqual({ a: [true, 400], b: [false, 0], c: [false, 0], d: [false, 0] });
      expect(t.session.currentPickerId).toBe('a');
      expect(ev[0].reason).toBe('Jeopardy! · Movies $400 (partner clue: a race, Ann got it first)');
      const l = race({ got: { giver: -25, guesser: 100 } });
      judgePartner(l.session, l.g, true, 400, undefined, 'a');
      expect(l.marked()).toEqual({ a: [true, 400], b: [false, -100], c: [false, -100], d: [false, -100] });
    });

    it('Bob wrong, then Cat right: each in full, or split (Bob’s third goes to nobody)', () => {
      const t = race();
      wrongGuess(t.session, t.g, 'b', 400);
      expect(t.marked()).toEqual({ a: null, b: [false, -200], c: null, d: null });
      judgePartner(t.session, t.g, true, 400, undefined, 'c');
      expect(t.marked()).toEqual({ a: [false, 0], b: [false, -200], c: [true, 400], d: [true, 400] });
      const s = race({ sideScore: 'split' });
      wrongGuess(s.session, s.g, 'b', 400);
      judgePartner(s.session, s.g, true, 400, undefined, 'c');
      expect(s.marked()).toEqual({ a: [false, 0], b: [false, -200], c: [true, 133], d: [true, 133] });
    });

    it('lose together: Bob wrong costs his side, never Ann; Ann wrong costs only her', () => {
      const t = race({ together: true });
      wrongGuess(t.session, t.g, 'b', 400);
      expect(t.totals()).toEqual({ a: 0, b: -200, c: -200, d: -200 });
      expect(t.marked()).toEqual({ a: null, b: [false, -200], c: null, d: null });
      const a = race({ together: true });
      wrongGuess(a.session, a.g, 'a', 400);
      expect(a.totals()).toEqual({ a: -200, b: 0, c: 0, d: 0 });
    });

    it('all four wrong: each −$200; ✘ Missed with nobody buzzing: everyone ✘ 0; the reasons', () => {
      const t = race();
      let last: ReturnType<typeof wrongGuess> = [];
      for (const id of ['a', 'b', 'c', 'd']) last = wrongGuess(t.session, t.g, id, 400);
      expect(last.map((e) => e.playerId)).toEqual(['d']);
      expect(last[0].reason).toBe('Jeopardy! · Movies $400 (partner clue: Dan guessed wrong)');
      expect(t.marked()).toEqual({ a: [false, -200], b: [false, -200], c: [false, -200], d: [false, -200] });
      const m = race();
      const ev = judgePartner(m.session, m.g, false, 400);
      expect(m.marked()).toEqual({ a: [false, 0], b: [false, 0], c: [false, 0], d: [false, 0] });
      expect(ev[0].reason).toBe('Jeopardy! · Movies $400 (partner clue: a race, nobody got it)');
    });

    it('partnerVerdict: got when anyone is marked right (both sides guess)', () => {
      const t = race();
      judgePartner(t.session, t.g, true, 400, undefined, 'a');
      expect(partnerVerdict(t.s, t.marks())).toEqual({ judged: true, got: true });
    });

    it('the last wrong guess with someone left out and a steal on marks the guesser’s event steal; with nobody left out, nothing', () => {
      const t = race({ steal: true });
      t.s.sideOut = ['d'];
      t.s.partnerSide = (t.s.partnerSide ?? []).filter((x) => x !== 'd');
      expect(guessersNow(t.s)).toEqual(['a', 'b', 'c']);
      let last: ReturnType<typeof wrongGuess> = [];
      for (const id of ['a', 'b', 'c']) last = wrongGuess(t.session, t.g, id, 400);
      expect(last[0].steal).toBe(true);
      expect(partnerSteal(t.session)).toEqual({ out: ['b', 'c', 'a'] });
      const n = race({ steal: true });
      for (const id of ['a', 'b', 'c', 'd']) last = wrongGuess(n.session, n.g, id, 400);
      expect(last[0].steal).toBeUndefined();
      expect(partnerSteal(n.session)).toBeNull();
    });
  });

  describe('the steps', () => {
    it('one undo takes a wrong guess back with the shared losses and the ✘ Missed it caused', () => {
      const t = c({ together: true, wrong: 50 });
      wrongGuess(t.session, t.g, 'a', 400);
      undo(t.session);
      expect(t.marked()).toEqual({ a: null, b: null, c: null, d: null });
      const r = race({ together: true });
      wrongGuess(r.session, r.g, 'b', 400);
      undo(r.session);
      expect(r.totals()).toEqual({ a: 0, b: 0, c: 0, d: 0 });
    });

    it('Misses cost nothing: a 0 with the cost at stake, and no shared losses', () => {
      const t = b({ wrong: 50, together: true });
      t.g.settings.missesFree = true;
      const ev = wrongGuess(t.session, t.g, 'b', 400);
      expect(ev.map((e) => [e.playerId, e.delta, e.stake, e.right])).toEqual([['b', 0, 200, false]]);
    });

    it('⚖ Negative scores off: nothing taken below 0, still a mark', () => {
      const t = b({ wrong: 50, together: true });
      t.g.settings.allowNegativeScores = false;
      const ev = wrongGuess(t.session, t.g, 'b', 400);
      expect(ev.map((e) => [e.playerId, e.delta])).toEqual([['b', 0]]);
      expect(t.marked().b).toEqual([false, 0]);
    });

    it('clueScored is true with only a shared loss, and tilePoints counts it', () => {
      const t = b({ wrong: 50, together: true });
      wrongGuess(t.session, t.g, 'b', 400);
      t.session.scoreLog.find((e) => e.playerId === 'b')!.undone = true;
      expect(clueScored(t.session, t.s.clue)).toBe(true);
      expect(t.session.scoreLog.filter((e) => tilePoints(e, t.s.clue)).length).toBe(3);
    });

    it('a wrong guess does nothing on a clue that doesn’t buzz, before the question, or for one already marked', () => {
      const t = play({ sides: 'everyone', giver: 'picker' });
      expect(wrongGuess(t.session, t.g, 'b', 400)).toEqual([]);
      const p = b();
      p.s.stage = 'pick';
      expect(wrongGuess(p.session, p.g, 'b', 400)).toEqual([]);
    });
  });
});
