// The blue button and the check before going on (goon.ts): the table of moments, what's left in each, and the keys in
// the check.
import { describe, expect, it } from 'vitest';
import { jeopardyGame } from '../../lib/testgame';
import {
  newImageEl,
  newSlidesRound,
  scoreCardAction,
  setSlideText,
  textSlide,
  type BoardRound,
  type FinalRound,
  type Game,
  type Session,
  type SlideElement,
  type WheelSegment,
} from '../../lib/model';
import { applyScore, goToRound, newSession, openClue, questionNext, removePlayer, startTiebreaker, stepSlide, undo } from '../../lib/session';
import { buzzArm, buzzClueOpened, buzzDone, buzzMissed, buzzReset, buzzTake, newBuzz } from '../../lib/buzz';
import { newLive } from '../../lib/live';
import { draftPick, openDice, openWheel, quickDice, scoreCards, spinWheel, toggleScoreboard } from '../../lib/overlay';
import { newWheel } from '../../lib/tools';
import { ensureBoard, HOP_MS, movePlayer, newBoardGameRound } from '../../lib/boardgame';
import { KEY_GUARD_MS } from './guard';
import { moveNow, rollMover, runLanding, runSpace, sendNow, turnNow } from '../boardgame/bgops';
import { newStatField, undoAction } from '../../lib/toolset';
import { givePrize, prizeGiven, takePrizeBack } from '../../lib/prizes';
import { HOST_VIEWER } from '../../lib/visibility';
import { describeAction } from '../../lib/actions';
import {
  answersBoxWords,
  anywayLabel,
  spotLabel,
  asked,
  beforeToolGoes,
  boardKeyAsks,
  CHECK_GUARD_MS,
  ddWaits,
  doneSay,
  doneStep,
  enterQuick,
  escBounce,
  finalWaits,
  flowSteps,
  goOnDecision,
  headingOf,
  inside,
  leftNow,
  mayAsk,
  likelyVerdict,
  mainQuick,
  mainStep,
  mergeItems,
  onVerb,
  phoneAnswers,
  answerRows,
  answersTally,
  stillAnswering,
  quietKinds,
  revealStep,
  ringNow,
  raceFirstPress,
  ringOf,
  swallowSay,
  everyonePassed,
  teachLine,
  todo,
  wagersLine,
  type BoardNow,
  type Check,
  type FinalNow,
  type GoActs,
  type GoCtx,
  type LeftItem,
  type PartnerNow,
  type Step,
  PICK_WAY,
} from './goon';
import { FLOW } from './verbs';
import { amountHidden } from './worth';
import { openWagerTile } from '../../lib/toolset';
import { WAGER_REF, wagerShow } from '../../lib/wagertile.fixtures';
import { confirmScore, pickScore, scoreNow, scoresAt, scoreWaits, skipScore } from './offered.svelte';

const REF = { round: 0, cat: 0, row: 1 };

/** What the fixes and steps did, in order. */
let did: string[] = [];
const act: GoActs = {
  intro: () => did.push('intro'),
  slide: () => did.push('slide'),
  nextRound: () => did.push('nextround'),
  reveal: () => did.push('reveal'),
  back: () => did.push('back'),
  award: (sign, ids, amount, keep, verdict) => did.push(`${sign > 0 ? '+' : '-'}${amount} ${ids.join()}${keep ? ' keep' : ''}${verdict ? ' verdict' : ''}`),
  openBuzzers: () => did.push('open'),
  rollTie: () => did.push('rolltie'),
  pick: (id) => did.push(`pick ${id}`),
  clock: (more) => did.push(more ? '+10' : 'clock'),
  judgeAll: () => did.push('judgeall'),
  wrongRest: (ids) => did.push(`wrong ${ids.join()}`),
  toRow: (id) => did.push(`row ${id}`),
  sendCard: (id) => did.push(`send ${id}`),
  partnerPicker: (id) => did.push(`picker ${id}`),
  partnerSpin: () => did.push('spin'),
  partnerChoose: (id) => did.push(`partner ${id}`),
  memberSpin: () => did.push('memberspin'),
  describer: (id) => did.push(`describer ${id}`),
  partnerSide: (id) => did.push(`side ${id}`),
  partnerSolo: () => did.push('solo'),
  putBack: () => did.push('putback'),
  partnerShow: () => did.push('show'),
  closeWheel: () => did.push('closewheel'),
  partnerClock: () => {
    did.push('handout');
  },
  copyCard: (id) => did.push(`copy ${id}`),
  partnerJudge: (got, winner) => {
    did.push(got ? (winner ? `got ${winner}` : 'got') : 'missed');
  },
  closeTool: () => did.push('closetool'),
  spin: () => did.push('spin'),
  roll: () => did.push('roll'),
  revealPopup: () => did.push('revealpopup'),
  scoreCard: (key) => did.push(`score ${key}`),
  focusOn: (sel) => did.push(`focus ${sel}`),
  ddShow: () => did.push('ddshow'),
  finalShow: () => did.push('finalshow'),
  finalOn: () => did.push('finalon'),
  finalNext: () => did.push('finalnext'),
  judge: (id, right) => did.push(`judge ${id} ${right ? 'right' : 'wrong'}`),
  tbBack: () => did.push('tbback'),
  tbWin: (id) => did.push(`tbwin ${id}`),
  nextTurn: () => did.push('nextturn'),
  prevTurn: () => did.push('prevturn'),
  boardRoll: () => did.push('boardroll'),
  zoneRoll: () => did.push('zoneroll'),
  rollResult: () => did.push('rollresult'),
  boardMove: (steps, way) => did.push(`move ${steps}${way ? ` ${way}` : ''}`),
  boardOwed: (next) => did.push(next ? 'landing next' : 'landing'),
  skipTurn: (said) => did.push(said ? `skipturn ${said}` : 'skipturn'),
  rank: (id) => did.push(`rank ${id}`),
};

/** Ann, Bob and Cat; a board, then the Final. */
function setup(): { g: Game; s: Session } {
  const g = jeopardyGame();
  g.players = ['Ann', 'Bob', 'Cat'].map((name, i) => ({ id: name[0].toLowerCase(), name, color: ['#e6194b', '#3cb44b', '#4363d8'][i] }));
  const s = newSession(g);
  s.intro = null;
  did = [];
  return { g, s };
}
const board = (g: Game) => g.rounds[0] as BoardRound;

function ctx(g: Game, s: Session, over: Partial<GoCtx> = {}): GoCtx {
  return {
    session: s,
    game: g,
    dual: false,
    live: newLive(),
    now: 0,
    selected: [],
    amount: null,
    marks: {},
    buzzing: false,
    buzz: null,
    tie: [],
    everyone: false,
    answers: null,
    phones: [],
    judgeAll: null,
    clockUp: false,
    cards: [],
    ddHidden: false,
    worthHidden: false,
    wagerLimitsOff: false,
    ddPhone: false,
    partner: null,
    final: { teams: false, wagerPhones: [], clock: null },
    board: null,
    act,
    ...over,
  };
}

/** The step's words, key and flags, as the blue button shows them. */
const said = (st: Step | null) => st && [st.verb.label, st.key ?? '', ...(['clickOnly', 'enterIsNext', 'reveals'] as const).filter((f) => st[f])].join(' · ');
/** An item as the check says it: tone, must, its words, then each fix "label [key] then". */
const lines = (items: LeftItem[]) =>
  items.map((i) => [
    `${i.kind}${i.must ? ' must' : ''}: ${i.text}`,
    ...i.quick.map((q) => `${q.line ? `${q.line}: ` : ''}${q.label}${q.key ? ` [${q.key}]` : ''}${q.enter ? ' ⏎' : ''} · ${q.then}`),
  ]);

const open = (step: Step, items: LeftItem[], at = 1000): Check => ({ step, items, openedBy: 'n', at });
const after = 1000 + CHECK_GUARD_MS + 1;

describe('the blue button in every moment (1.3)', () => {
  it('the round intro: its next step, Enter is Next, never asks', () => {
    const { g, s } = setup();
    s.intro = { stage: 'title', revealed: 0 };
    expect(said(mainStep(ctx(g, s)))).toBe('Show board ▶ · N · enterIsNext');
    s.intro = { stage: 'fill', revealed: 0 };
    expect(said(mainStep(ctx(g, s)))).toBe('Reveal categories ▶ · N · enterIsNext');
    s.intro = { stage: 'categories', revealed: 2 };
    const st = mainStep(ctx(g, s))!;
    expect(said(st)).toBe('Reveal category 3 of 6 ▶ · N · enterIsNext');
    expect(leftNow(ctx(g, s), st)).toEqual([]);
    st.run();
    expect(did).toEqual(['intro']);
    // (The Final's title card, an RPG's or a board game's: Start the round ▶.)
    s.currentRound = 1;
    s.phase = 'final';
    s.intro = { stage: 'title', revealed: 0 };
    expect(said(mainStep(ctx(g, s)))).toBe('Start the round ▶ · N · enterIsNext');
  });

  it('leaving a round has one name: Next: <the next round> ▶, or 🏆 Results ▶ after the last (onVerb)', () => {
    const { g, s } = setup();
    expect(onVerb(g, 0)).toEqual(FLOW.nextNamed('Final Jeopardy!'));
    expect(onVerb(g, 1)).toEqual(FLOW.results);
    expect(FLOW.results).toEqual({ label: '🏆 Results ▶', title: 'The results go on screen' });
    // The played-out board, a slides round's last slide and the Final with nobody playing each go by it.
    for (const c of board(g).categories.flatMap((x) => x.clues)) s.used[c.id] = true;
    expect(mainStep(ctx(g, s))!.verb).toEqual(onVerb(g, 0));
    g.rounds.unshift(newSlidesRound('Intro'));
    s.phase = 'slides';
    s.currentRound = 0;
    expect(mainStep(ctx(g, s))!.verb).toEqual(onVerb(g, 0));
    expect(mainStep(ctx(g, s))!.verb.label).toBe('Next: Jeopardy! ▶');
  });

  it('a board with tiles left has no blue button; played out, the next round by a click only (N says to click it)', () => {
    const { g, s } = setup();
    expect(mainStep(ctx(g, s))).toBeNull();
    for (const c of board(g).categories.flatMap((x) => x.clues)) s.used[c.id] = true;
    expect(said(mainStep(ctx(g, s)))).toBe('Next: Final Jeopardy! ▶ ·  · clickOnly');
    g.rounds.splice(1, 1);
    expect(said(mainStep(ctx(g, s)))).toBe('🏆 Results ▶ ·  · clickOnly');
  });

  it('a slides round: Next slide ▶ (Enter on the button is Next), then the next round by a click only on its last slide; never asks', () => {
    const { g, s } = setup();
    const r = newSlidesRound();
    r.extraSlides = [{ ...r.questionSlide, id: 'b' }];
    g.rounds.unshift(r);
    s.phase = 'slides';
    s.currentRound = 0;
    const st = mainStep(ctx(g, s))!;
    expect([said(st), st.verb.title, st.flow]).toEqual([
      'Next slide ▶ · N · enterIsNext',
      'Slide 2 of 2 (Shift+N: the slide before) · or click the slide',
      'pager',
    ]);
    s.slide = 1;
    expect(said(mainStep(ctx(g, s)))).toBe('Next: Jeopardy! ▶ ·  · clickOnly');
    // (Only a click leaves the round: no key, Enter isn't Next there.)
    expect(mainStep(ctx(g, s))).toMatchObject({ id: 'nextround', clickOnly: true });
    expect([mainStep(ctx(g, s))!.key, mainStep(ctx(g, s))!.enterIsNext]).toEqual([undefined, undefined]);
    expect(leftNow(ctx(g, s), mainStep(ctx(g, s))!)).toEqual([]);
    // (A slides round gives points too: a player picked with none given never asks, on a slide or at its last.)
    const picked = ctx(g, s, { selected: ['a'], amount: 200 });
    expect([leftNow(picked, mainStep(picked)!), leftNow(picked, st)]).toEqual([[], []]);
  });

  it('a clue: its slides, 👁 Reveal answer, then ▦ Done ▶ board, with N as its key', () => {
    const { g, s } = setup();
    const clue = board(g).categories[0].clues[1];
    clue.extraSlides = [{ ...clue.questionSlide, id: 'q2' }];
    openClue(s, REF, g);
    expect(said(mainStep(ctx(g, s)))).toBe('Next slide ▶ · N');
    s.slide = 1;
    const reveal = mainStep(ctx(g, s))!;
    expect([said(reveal), reveal.flow]).toEqual(['👁 Reveal answer · N · reveals', 'reveal']);
    s.revealed = true;
    expect([said(mainStep(ctx(g, s))), mainStep(ctx(g, s))!.flow]).toEqual(['▦ Done ▶ board · N', 'done']);
    // (▦ Done ▶ board as a skip, while the blue button is 👁 Reveal answer.)
    s.revealed = false;
    expect(said(doneStep(ctx(g, s)))).toBe('▦ Done ▶ board · N');
  });

  it('the blue button’s room in a clue and the tiebreaker (flowSteps): every step it takes there, one slide or more', () => {
    /** The blue button's words as the moment goes on: its slides, the answer up (`reveal`), until it's the last step. */
    const words = (g: Game, s: Session, reveal: () => void): string[] => {
      const seen: string[] = [];
      for (let i = 0; i < 4; i++) {
        const st = mainStep(ctx(g, s))!;
        seen.push(st.verb.label);
        if (st.id === 'slide') s.slide = (s.slide ?? 0) + 1;
        else if (st.id === 'reveal') reveal();
        else break;
      }
      return seen;
    };
    for (const paged of [false, true]) {
      const { g, s } = setup();
      const clue = board(g).categories[0].clues[1];
      if (paged) clue.extraSlides = [{ ...clue.questionSlide, id: 'q2' }];
      openClue(s, REF, g);
      expect(
        words(g, s, () => (s.revealed = true)),
        `a clue, ${paged ? 'two slides' : 'one'}`,
      ).toEqual(flowSteps(false, paged));
    }
    const { g, s } = setup();
    g.tiebreaker = { questionSlide: textSlide('Q'), extraSlides: [{ ...textSlide('Q2'), id: 'q2' }], answerSlide: textSlide('A') };
    applyScore(s, g, ['a', 'b'], 500, 'x');
    startTiebreaker(s);
    expect(words(g, s, () => (s.tiebreakerRevealed = true))).toEqual(flowSteps(true, true));
    expect(flowSteps(true, true)).toEqual(['Next slide ▶', '👁 Reveal answer', '↩ Back to results']);
  });

  it('moments with no blue button, and the ones whose state isn’t given: no step', () => {
    const { g, s } = setup();
    // (The Final with none under way, the end screen, an RPG round, a board game without its turn's: none.)
    for (const phase of ['final', 'end', 'rpg', 'boardgame'] as const) {
      s.phase = phase;
      expect(mainStep(ctx(g, s)), phase).toBeNull();
    }
  });

  it('a Daily Double’s splash: Show question ▶, never greyed, Enter in the Wager box is Next; its question is a clue', () => {
    const { g, s } = setup();
    board(g).categories[0].clues[1].type = 'dailyDouble';
    openClue(s, REF, g);
    const st = mainStep(ctx(g, s))!;
    expect([said(st), st.busy, st.id]).toEqual(['Show question ▶ · N · enterIsNext', undefined, 'ddshow']);
    // (Who picked it and the wager are typed: no check, ever. The flow row's Done as a skip isn't on the splash.)
    expect([leftNow(ctx(g, s), st), doneStep(ctx(g, s))]).toEqual([[], null]);
    st.run();
    expect(did).toEqual(['ddshow']);
    s.dd = { stage: 'question', playerId: 'a', wager: 300 };
    expect(said(mainStep(ctx(g, s)))).toBe('👁 Reveal answer · N · reveals');
  });

  it('only ever says words from FLOW', () => {
    const flow = new Set<string>(Object.values(FLOW).flatMap((v) => (typeof v === 'function' ? [] : [v.label])));
    const { g, s } = setup();
    openClue(s, REF, g);
    for (const st of [mainStep(ctx(g, s)), ((s.revealed = true), mainStep(ctx(g, s)))]) expect(flow.has(st!.verb.label), st!.verb.label).toBe(true);
  });
});

describe('what’s left (3.4)', () => {
  it('A: ▦ Done ▶ board with one player picked and no points', () => {
    const { g, s } = setup();
    openClue(s, REF, g);
    s.revealed = true;
    const c = ctx(g, s, { selected: ['a'], amount: 400 });
    const items = leftNow(c, mainStep(c)!);
    expect(lines(items)).toEqual([
      ['loss: Ann is answering and has no points for this clue yet.', '✔ Right Ann $400 ▶ board ⏎ · go', '✘ Wrong Ann −$400 ▶ board [⇧⏎] · go'],
    ]);
    items[0].quick[0].run();
    expect(did).toEqual(['+400 a verdict']);
    // Another amount typed: on top, as the green and red buttons say.
    const more = ctx(g, s, { selected: ['a'], amount: 300 });
    const other = leftNow(more, mainStep(more)!);
    expect(lines(other)).toEqual([
      ['loss: Ann is answering and has no points for this clue yet.', '＋ Give Ann $300 ▶ board ⏎ · go', '− Take Ann $300 ▶ board [⇧⏎] · go'],
    ]);
    other[0].quick[1].run();
    expect(did).toEqual(['+400 a verdict', '-300 a']);
    // Points given: nothing left. Revealing with someone picked never asks (judging can follow).
    expect(leftNow(ctx(g, s, { selected: ['a'], marks: { a: { right: true, delta: 400 } } }), mainStep(c)!)).toEqual([]);
    s.revealed = false;
    expect(leftNow(c, mainStep(c)!)).toEqual([]);
    // A clue nobody answered.
    s.revealed = true;
    expect(leftNow(ctx(g, s), mainStep(c)!)).toEqual([]);
  });

  it('A: a tile with no answer step: who’s picked is asked about only with points to give', () => {
    const { g, s } = setup();
    const clue = board(g).categories[0].clues[1];
    clue.noAnswer = true;
    openClue(s, REF, g);
    const left = (over: Partial<GoCtx>) => {
      const c = ctx(g, s, { selected: ['a'], ...over });
      expect(mainStep(c)!.verb.label).toBe('▦ Done ▶ board');
      return lines(leftNow(c, mainStep(c)!));
    };
    // Worth $400: asked, as picked (nobody need have buzzed), with the buttons any tile has.
    expect(left({})).toEqual([
      ['loss: Ann is picked and has no points for this tile yet.', '✔ Right Ann $400 ▶ board ⏎ · go', '✘ Wrong Ann −$400 ▶ board [⇧⏎] · go'],
    ]);
    expect(left({ selected: ['a', 'b'] })[0][0]).toBe('loss: Ann & Bob are picked, with no points yet.');
    // Worth nothing: not asked, one or several picked, unless an amount is typed.
    clue.value = 0;
    expect([left({}), left({ amount: 0 }), left({ selected: ['a', 'b'] })]).toEqual([[], [], []]);
    expect(left({ amount: 300 })).toEqual([
      ['loss: Ann is picked and has no points for this tile yet.', '＋ Give Ann $300 ▶ board ⏎ · go', '− Take Ann $300 ▶ board [⇧⏎] · go'],
    ]);
    // A Standard tile worth nothing asks as it did.
    delete clue.noAnswer;
    s.revealed = true;
    expect(left({})[0][0]).toBe('loss: Ann is answering and has no points for this clue yet.');
  });

  it('A: a player handed a 💠 Prize on this visit isn’t asked about, with or without an answer step; taken back, they are', () => {
    for (const noAnswer of [true, false]) {
      const { g, s } = setup();
      const clue = board(g).categories[0].clues[1];
      if (noAnswer) clue.noAnswer = true;
      g.statFields = [{ ...newStatField('Mario'), id: 'mario', min: 0 }];
      const prize: SlideElement = { ...newImageEl('m'), id: 'pic', gives: { token: 'mario', qty: 2 } };
      clue.questionSlide.elements.push(prize);
      openClue(s, REF, g);
      if (!noAnswer) s.revealed = true;
      const left = (selected: string[]) => {
        const c = ctx(g, s, { selected });
        return leftNow(c, mainStep(c)!);
      };
      expect(left(['a'])).toHaveLength(1);
      expect(givePrize(g, s, prize, 'a', { viewer: HOST_VIEWER }).did).toBe('given');
      expect(left(['a'])).toEqual([]);
      // (Two picked, one of them given nothing: the other only.)
      expect(left(['a', 'b'])[0].text).toMatch(/^Bob is /);
      takePrizeBack(g, s, 'pic', prizeGiven(s, 'pic')[0].at);
      expect(left(['a'])[0].text).toMatch(/^Ann is /);
    }
  });

  it('A: an older Daily Double ticked No answer still asks about its player, worth nothing or not', () => {
    const { g, s } = setup();
    Object.assign(board(g).categories[0].clues[1], { type: 'dailyDouble', noAnswer: true, value: 0 });
    openClue(s, REF, g);
    s.dd = { stage: 'question', playerId: 'a', wager: 500 };
    const c = ctx(g, s, { selected: ['a', 'b'] });
    expect(leftNow(c, mainStep(c)!).map((i) => i.text)).toEqual(['Ann hasn’t been judged on this Daily Double.']);
  });

  it('A: several picked: a line each, no ⏎ (Enter says how), and each keeps the others picked', () => {
    const { g, s } = setup();
    openClue(s, REF, g);
    s.revealed = true;
    const c = ctx(g, s, { selected: ['a', 'b'], marks: {} });
    const [item] = leftNow(c, mainStep(c)!);
    expect(lines([item])).toEqual([
      ['loss: Ann & Bob are picked, with no points yet.', 'Ann: ＋ Give $400 · keep', 'Ann: − Take · keep', 'Bob: ＋ Give $400 · keep', 'Bob: − Take · keep'],
    ]);
    expect(enterQuick([item])).toBeNull();
    expect(inside({ key: 'Enter' }, open(mainStep(c)!, [item]), after)).toEqual({
      do: 'flash',
      say: 'Several are picked: ＋ or − on each line (1–9 changes who)',
    });
    item.quick[2].run();
    expect(did).toEqual(['+400 b keep']);
  });

  it('A: under Misses cost nothing the − says what it does: ✘ Wrong, $0', () => {
    const { g, s } = setup();
    openClue(s, REF, g);
    s.revealed = true;
    const one = ctx(g, s, { selected: ['a'], amount: 400, missFree: true });
    expect(lines(leftNow(one, mainStep(one)!))).toEqual([
      ['loss: Ann is answering and has no points for this clue yet.', '✔ Right Ann $400 ▶ board ⏎ · go', '✘ Wrong Ann $0 ▶ board [⇧⏎] · go'],
    ]);
    const [item] = leftNow(one, mainStep(one)!);
    expect(item.quick[1].aria).toBe('Mark Ann wrong (it costs nothing), then back to the board');
    item.quick[1].run();
    expect(did).toEqual(['-400 a verdict']);
    const two = ctx(g, s, { selected: ['a', 'b'], marks: {}, missFree: true });
    expect(leftNow(two, mainStep(two)!)[0].quick.map((q) => `${q.line}: ${q.label}`)).toEqual([
      'Ann: ＋ Give $400',
      'Ann: ✘ Wrong',
      'Bob: ＋ Give $400',
      'Bob: ✘ Wrong',
    ]);
  });

  it('A: a Daily Double’s player not judged; in one window a phone’s wager stays hidden', () => {
    const { g, s } = setup();
    openClue(s, REF, g);
    s.dd = { stage: 'question', playerId: 'b', wager: 300 };
    s.revealed = true;
    const c = ctx(g, s, { selected: ['b'], amount: 300 });
    expect(lines(leftNow(c, mainStep(c)!))).toEqual([
      ['loss: Bob hasn’t been judged on this Daily Double.', '✔ Right Bob $300 ▶ board ⏎ · go', '✘ Wrong Bob −$300 ▶ board [⇧⏎] · go'],
    ]);
    const hid = leftNow(ctx(g, s, { selected: ['b'], ddHidden: true }), mainStep(c)!);
    expect(hid[0].quick.map((q) => q.label)).toEqual(['✔ Right Bob (wager hidden) ▶ board', '✘ Wrong Bob (wager hidden) ▶ board']);
    expect(JSON.stringify(hid)).not.toContain('300');
  });

  it('A: a tile’s value hidden in play: in one window the lines say “+?” and “−?”, never it; a pop-up’s worth and a wager are said', () => {
    const { g, s } = setup();
    const clue = board(g).categories[0].clues[1];
    Object.assign(clue, { value: 777, hideValue: true });
    openClue(s, REF, g);
    s.revealed = true;
    /** The context as Play builds it (worth.ts): the Amount the tile's own, or one typed (`own`). */
    const at = (over: Partial<GoCtx> = {}, own = false) => {
      const c = ctx(g, s, { selected: ['a'], amount: 777, ...over });
      return { ...c, worthHidden: amountHidden(g, s, c.dual, c.amount, own) };
    };
    const left = (c: GoCtx) => leftNow(c, mainStep(c)!);
    const items = left(at());
    expect(lines(items)).toEqual([
      ['loss: Ann is answering and has no points for this clue yet.', '✔ Right Ann +? ▶ board ⏎ · go', '✘ Wrong Ann −? ▶ board [⇧⏎] · go'],
    ]);
    expect(items[0].quick.map((q) => q.aria)).toEqual([
      'Ann is right, the tile’s value, then back to the board',
      'Ann is wrong, minus the tile’s value, then back to the board',
    ]);
    expect(JSON.stringify(left(at({ selected: ['a', 'b'] })))).not.toContain('777');
    // (It still gives the value: the host presses what they can't see.)
    items[0].quick[0].run();
    expect(did).toEqual(['+777 a verdict']);
    // A number the host typed is said; with the audience window open the panel says the value.
    expect(left(at({ amount: 50 }, true))[0].quick[0].label).toBe('＋ Give Ann $50 ▶ board');
    expect(left(at({ dual: true }))[0].quick[0].label).toBe('✔ Right Ann $777 ▶ board');
    // A Just slides tile worth 0: nothing is asked, hidden or not.
    Object.assign(clue, { noAnswer: true, value: 0 });
    s.revealed = false;
    expect(left(at({ amount: 0 }))).toEqual([]);
    Object.assign(clue, { noAnswer: undefined, value: 777 });
    // A question pop-up over the tile, worth 200.
    s.asked = {
      id: 'q1',
      at: 5,
      round: 0,
      from: 'Riddle',
      value: 200,
      revealed: true,
      q: { questionSlide: clue.questionSlide, answerSlide: clue.answerSlide },
    };
    expect(left(at({ amount: 200 }, true))[0].quick[0].label).toBe('✔ Right Ann $200 and close it');
    s.asked = null;
    // A Daily Double at its question: what's played for is the wager.
    clue.type = 'dailyDouble';
    s.revealed = true;
    s.dd = { stage: 'question', playerId: 'a', wager: 500 };
    expect(left(at({ amount: 500 }))[0].quick[0].label).toBe('✔ Right Ann $500 ▶ board');
    // Points on the tile show its value: said again.
    s.dd = null;
    clue.type = 'standard';
    applyScore(s, g, ['b'], -777, 'x', clue.id);
    expect(left(at())[0].quick[0].label).toBe('✔ Right Ann $777 ▶ board');
  });

  it('B: phone buzzers never opened, at 👁 Reveal answer (not once opened and closed again)', () => {
    const { g, s } = setup();
    openClue(s, REF, g);
    const closed = buzzClueOpened(newBuzz(3), false);
    const c = ctx(g, s, { buzzing: true, buzz: closed });
    const items = leftNow(c, mainStep(c)!);
    expect(lines(items)).toEqual([['first: The buzzers were never opened: nobody could buzz in.', '🔔 Open the buzzers [U] ⏎ · close']]);
    expect([items[0].quiet, items[0].box, items[0].quick[0].after]).toEqual(['buzzers', 'buzzers', 'Buzzers open… then 👁 Reveal answer (N)']);
    expect(leftNow(ctx(g, s, { buzzing: true, buzz: buzzDone(buzzTake(buzzArm(closed, ['a', 'b', 'c']), 'a')!) }), mainStep(c)!)).toEqual([]);
    // Open, nobody buzzing ("nobody knew it"); someone picked by hand; silenced for the game.
    expect(leftNow(ctx(g, s, { buzzing: true, buzz: buzzArm(closed, ['a']) }), mainStep(c)!)).toEqual([]);
    expect(leftNow(ctx(g, s, { buzzing: true, buzz: closed, selected: ['a'] }), mainStep(c)!)).toEqual([]);
    s.goonQuiet = ['buzzers'];
    expect(leftNow(c, mainStep(c)!)).toEqual([]);
  });

  it('B: everyone passed (or missed it): no "never opened" item, and 👁 Reveal answer wears the ring', () => {
    const { g, s } = setup();
    openClue(s, REF, g);
    const closed = buzzClueOpened(newBuzz(3), false);
    const all = ctx(g, s, { buzzing: true, buzz: closed, passed: ['a', 'b', 'c'] });
    const st = mainStep(all)!;
    expect(st.id).toBe('reveal');
    expect(everyonePassed(all)).toBe(true);
    expect(leftNow(all, st)).toEqual([]);
    expect(ringNow(all, st, [])).toBe('main');
    // Two passed, one still could buzz: not yet (and the buzzers' item stays).
    const two = ctx(g, s, { buzzing: true, buzz: closed, passed: ['a', 'b'] });
    expect(everyonePassed(two)).toBe(false);
    expect(ringNow(two, st, leftNow(two, st))).toBe('buzzers');
    // One missed it, the other two passed: everyone left passed.
    const armed = buzzArm(closed, ['a', 'b', 'c']);
    const missed = buzzMissed(buzzTake(armed, 'c')!, 'c', ['a', 'b', 'c']);
    expect(everyonePassed(ctx(g, s, { buzzing: true, buzz: missed, passed: ['a', 'b'] }))).toBe(true);
    // Nobody passed, everyone missed: that's not "everyone passed" (the buzzers' row says they missed).
    const out = { ...missed, lockedOut: ['a', 'b', 'c'] };
    expect(everyonePassed(ctx(g, s, { buzzing: true, buzz: out, passed: [] }))).toBe(false);
    // Someone answering, picked, right, the answer up, or phone buzzers off: no.
    expect(everyonePassed(ctx(g, s, { buzzing: true, buzz: buzzTake(armed, 'a', true)!, passed: ['a', 'b', 'c'] }))).toBe(false);
    expect(everyonePassed(ctx(g, s, { buzzing: true, buzz: armed, passed: ['a', 'b', 'c'], selected: ['a'] }))).toBe(false);
    expect(everyonePassed(ctx(g, s, { buzzing: true, buzz: buzzDone(buzzTake(armed, 'a')!), passed: ['b', 'c'] }))).toBe(false);
    expect(everyonePassed(ctx(g, s, { buzzing: false, buzz: armed, passed: ['a', 'b', 'c'] }))).toBe(false);
    s.revealed = true;
    expect(everyonePassed(ctx(g, s, { buzzing: true, buzz: armed, passed: ['a', 'b', 'c'] }))).toBe(false);
    s.revealed = false;
    // ↺ Reset: the host's list follows the room's (a new round of passes: nobody passed), and the ring goes.
    expect(ringNow(ctx(g, s, { buzzing: true, buzz: buzzReset(armed), passed: [] }), st, [])).toBeNull();
    // A box's ring comes first: a card not sent yet.
    const items = leftNow(ctx(g, s, { buzzing: true, buzz: armed, passed: ['a', 'b', 'c'], cards: [{ id: 'k', name: 'Card 1', to: ['a'] }] }), st);
    expect(ringNow(all, st, items)).toBe('card:k');
  });

  it('B: a buzzer tie: 🏁 Roll-off: who answers (O) or who answers, by their number', () => {
    const { g, s } = setup();
    openClue(s, REF, g);
    const c = ctx(g, s, { buzzing: true, buzz: buzzArm(newBuzz(), ['a', 'b', 'c']), tie: ['a', 'c'] });
    const items = leftNow(c, mainStep(c)!);
    expect(lines(items)).toEqual([
      ['first: Ann & Cat buzzed at the same moment.', '🏁 Roll-off: who answers [O] ⏎ · close', 'Ann answers [1] · close', 'Cat answers [3] · close'],
    ]);
    expect(ringOf(items)).toBe('rolltie');
    expect(inside({ key: 'o' }, open(mainStep(c)!, items), after)).toMatchObject({ do: 'quick', quick: { label: '🏁 Roll-off: who answers' } });
    // A number presses the fix that wears it, as its cap says: Cat answers, and the check closes.
    expect(inside({ key: '3' }, open(mainStep(c)!, items), after)).toMatchObject({ do: 'quick', quick: { label: 'Cat answers', then: 'close' } });
    // (Bob's isn't there: it picks him, as outside.)
    expect(inside({ key: '2' }, open(mainStep(c)!, items), after)).toEqual({ do: 'pass' });
  });

  it('B: "2, Enter" with the buzzers never opened awards Bob, as outside: never 👁 Reveal answer', () => {
    const { g, s } = setup();
    openClue(s, REF, g);
    const closed = buzzClueOpened(newBuzz(3), false);
    const c = ctx(g, s, { buzzing: true, buzz: closed });
    const st = mainStep(c)!;
    const items = leftNow(c, st);
    // 2 picks Bob (as outside, the check open): nothing's left then.
    expect(inside({ key: '2' }, open(st, items), after)).toEqual({ do: 'pass' });
    const picked = ctx(g, s, { buzzing: true, buzz: closed, selected: ['b'] });
    const nothing = open(
      st,
      mergeItems(items, leftNow(picked, st), (id) => doneSay(picked, id)),
    );
    expect(todo(nothing.items)).toEqual([]);
    // Enter, with Bob selected and the award row up, leaves the check as Not yet and ＋ Awards him outside.
    expect(inside({ key: 'Enter', awards: true }, nothing, after)).toEqual({ do: 'leave' });
    // N and R still take its step (👁 Reveal answer); so does Enter with nobody to award.
    expect([
      inside({ key: 'n', awards: true }, nothing, after),
      inside({ key: 'r', awards: true }, nothing, after),
      inside({ key: 'Enter' }, nothing, after),
    ]).toEqual([{ do: 'step' }, { do: 'step' }, { do: 'step' }]);
    // Where Enter is the step's own key (the intro, PARTNER UP!…), it stays the step.
    expect(inside({ key: 'Enter', awards: true }, open({ ...st, enterIsNext: true }, nothing.items), after)).toEqual({ do: 'step' });
  });

  it('phoneAnswers: one count for the ✍ box and the check, those with no phone answering out loud', () => {
    const ps = [
      { id: 'a', name: 'Ann' },
      { id: 'b', name: 'Bob' },
      { id: 'c', name: 'Cat' },
    ];
    const sent = (id: string) => id === 'a';
    expect(phoneAnswers(ps, ['a', 'b', 'c'], ['a', 'b'], sent)).toEqual({ count: '1 of 2 phones answered', loud: 'Cat answers out loud', missing: ['Bob'] });
    // (An answer in from a phone that dropped out since still counts; teams say teams.)
    expect(phoneAnswers(ps, ['a', 'b'], ['b'], sent, true)).toEqual({ count: '1 of 2 teams answered', loud: '', missing: ['Bob'] });
    expect(phoneAnswers(ps, ['a', 'b', 'c'], [], () => false)).toEqual({ count: 'No phones here', loud: 'everyone answers out loud', missing: [] });
    expect(phoneAnswers(ps, ['b', 'c'], ['b'], () => false).count).toBe('0 of 1 phone answered');
    // (Past three answering out loud, a count: the line stays short.)
    const many = [...ps, { id: 'd', name: 'Dee' }, { id: 'e', name: 'Eve' }];
    expect(phoneAnswers(many, ['a', 'b', 'c', 'd', 'e'], ['a'], sent).loud).toBe('4 players answer out loud');
    expect(phoneAnswers(many, ['a', 'b', 'c', 'd'], ['a'], sent).loud).toBe('Bob, Cat & Dee answer out loud');
  });

  it('the ✍ box’s rows: in the players’ order, or a partner clue’s guessers as given (the side’s lead first)', () => {
    const ps = [
      { id: 'a', name: 'Ann' },
      { id: 'b', name: 'Bob' },
      { id: 'c', name: 'Cat' },
    ];
    expect(answerRows(ps, ['c', 'a']).map((p) => p.name)).toEqual(['Ann', 'Cat']);
    expect(answerRows(ps, ['c', 'a'], true).map((p) => p.name)).toEqual(['Cat', 'Ann']);
    // (One no longer in the game has no row, either way.)
    expect(answerRows(ps, ['c', 'x', 'b'], true).map((p) => p.name)).toEqual(['Cat', 'Bob']);
  });

  it('the ✍ box’s count leaves out a racer judged with no answer in (their phone box closed), and keeps one whose answer is in', () => {
    const ps = [
      { id: 'b', name: 'Bob' },
      { id: 'c', name: 'Cat' },
      { id: 'd', name: 'Dan' },
    ];
    const sent = (id: string) => id === 'b';
    // Bob's guess is in, Cat (a phone) judged before he sent his, Dan with no phone.
    const phones = ['b', 'c'];
    const ids = stillAnswering(['b', 'c', 'd'], sent, ['c'], true, phones);
    expect(ids).toEqual(['b', 'd']);
    expect(phoneAnswers(ps, ids, phones, sent)).toMatchObject({ count: '1 of 1 phone answered', loud: 'Dan answers out loud' });
    // Bob judged too: his answer in, he's still counted.
    expect(stillAnswering(['b', 'c', 'd'], sent, ['b', 'c'], true, phones)).toEqual(['b', 'd']);
    // Nothing closed: as before.
    expect(stillAnswering(['b', 'c', 'd'], sent, [], true, phones)).toEqual(['b', 'c', 'd']);
    // Both phones judged with nothing in: never "No phones here" with phones connected, the count as before.
    const none = () => false;
    expect(stillAnswering(['b', 'c', 'd'], none, ['b', 'c'], true, phones)).toEqual(['b', 'c', 'd']);
    expect(phoneAnswers(ps, stillAnswering(['b', 'c', 'd'], none, ['b', 'c'], true, phones), phones, none).count).toBe('0 of 2 phones answered');
    // The box closed (everyone judged, the answer up): all counted, as before.
    expect(stillAnswering(['b', 'c', 'd'], none, ['b', 'c', 'd'], false, phones)).toEqual(['b', 'c', 'd']);
    expect(stillAnswering(['b', 'c', 'd'], sent, ['b', 'c', 'd'], false, phones)).toEqual(['b', 'c', 'd']);
  });

  it('the ✍ box’s count names those answering out loud in the rows’ order (a partner clue’s: the side’s)', () => {
    const ps = [
      { id: 'a', name: 'Ann' },
      { id: 'b', name: 'Bob' },
      { id: 'c', name: 'Cat' },
      { id: 'd', name: 'Dan' },
    ];
    // Cat, Dan, Bob guess (Bob put back on the side last), only Cat with a phone: the names follow the rows.
    const o = { sent: () => false, closed: [], open: true, phones: ['c'] };
    expect(answerRows(ps, ['c', 'd', 'b'], true).map((p) => p.name)).toEqual(['Cat', 'Dan', 'Bob']);
    expect(answersTally(ps, ['c', 'd', 'b'], { ...o, asGiven: true })).toBe('0 of 1 phone answered · Dan & Bob answer out loud');
    // (Elsewhere, the players' order, as the rows.)
    expect(answersTally(ps, ['c', 'd', 'b'], o)).toBe('0 of 1 phone answered · Bob & Dan answer out loud');
    // (A racer judged with no answer in is still left out of the count.)
    expect(answersTally(ps, ['c', 'd', 'b'], { ...o, asGiven: true, phones: ['c', 'b'], closed: ['b'] })).toBe('0 of 1 phone answered · Dan answers out loud');
  });

  it('answersBoxWords: in one window the words wait (for the answer, with wordsUp); the heading says locked, or never', () => {
    const one = { dual: false, showing: false };
    // (wordsUp given, a partner guess: one window shows none while it's false, at ✔ Got it too (answers closed), shows
    // them while it's true, and hides them again when it goes false.)
    expect(answersBoxWords({ ...one, open: true, wordsUp: false }).words).toBe(false);
    expect(answersBoxWords({ ...one, open: false, wordsUp: false }).words).toBe(false);
    expect(answersBoxWords({ ...one, open: false, wordsUp: true, showing: true }).words).toBe(true);
    // (The answer hidden again: judged, or reopened for a guesser not judged.)
    expect(answersBoxWords({ ...one, open: false, wordsUp: false }).words).toBe(false);
    expect(answersBoxWords({ ...one, open: true, wordsUp: false }).words).toBe(false);
    // (Two windows: always.)
    for (const wordsUp of [undefined, false, true])
      for (const open of [true, false]) expect(answersBoxWords({ dual: true, open, showing: false, wordsUp }).words).toBe(true);
    expect(answersBoxWords({ dual: true, open: false, showing: false, hideUntilShown: true }).words).toBe(true);
    // (Left out: today's rule. A tile, a pop-up, the tiebreaker: once answers close. The Final: never in one window.)
    expect(answersBoxWords({ ...one, open: true }).words).toBe(false);
    expect(answersBoxWords({ ...one, open: false }).words).toBe(true);
    expect(answersBoxWords({ ...one, open: false, showing: true }).words).toBe(true);
    expect(answersBoxWords({ ...one, open: false, hideUntilShown: true }).words).toBe(false);
    expect(answersBoxWords({ ...one, open: false, showing: true, hideUntilShown: true }).words).toBe(false);
    // The heading: nothing while open; locked once closed, showing or not; never with neverLocks.
    expect(answersBoxWords({ ...one, open: true }).locked).toBe('');
    expect(answersBoxWords({ ...one, open: false, showing: true }).locked).toBe(' · locked (the answer is showing)');
    expect(answersBoxWords({ ...one, open: false }).locked).toBe(' · locked (the answer was on screen)');
    expect(answersBoxWords({ dual: true, open: false, showing: true }).locked).toBe(' · locked (the answer is showing)');
    for (const showing of [true, false])
      for (const dual of [true, false]) expect(answersBoxWords({ dual, open: false, showing, neverLocks: true, wordsUp: showing }).locked).toBe('');
  });

  it('C: ✍ answers still coming in at the reveal; at Done, the ones not judged (names and counts, never the words)', () => {
    const { g, s } = setup();
    openClue(s, REF, g);
    const seats = { a: { text: 'Paris' }, b: { text: 'Lyon' } };
    const c = ctx(g, s, { everyone: true, answers: { seats, locked: false }, phones: ['a', 'b', 'c'], clockUp: true });
    const reveal = leftNow(c, mainStep(c)!);
    expect(lines(reveal)).toEqual([['first: 2 of 3 phones answered (Cat hasn’t yet).', '⏱️ 10 more seconds [⇧T] ⏎ · close']]);
    expect([reveal[0].quiet, anywayLabel(open(mainStep(c)!, reveal))]).toEqual(['answers', '👁 Reveal anyway: the answers lock']);
    // Cat's comes in with the check open: its line says they're all in.
    const allSeats = ctx(g, s, {
      everyone: true,
      answers: { seats: { ...seats, c: { text: 'Nice' } }, locked: false },
      phones: ['a', 'b', 'c'],
      clockUp: true,
    });
    expect([doneSay(c, 'answers'), doneSay(allSeats, 'answers')]).toEqual([undefined, 'All phones answered']);
    s.revealed = true;
    const done = ctx(g, s, { everyone: true, answers: { seats, locked: true }, phones: ['a', 'b', 'c'] });
    expect(lines(leftNow(done, mainStep(done)!))).toEqual([['loss: Nobody’s answer is judged yet (2 are in).', '✍ Judge them ⏎ · close']]);
    s.scoreLog.push({ id: 'e', playerId: 'a', delta: 200, reason: 'x', clueId: board(g).categories[0].clues[1].id, ts: Date.now() });
    const some = leftNow(done, mainStep(done)!);
    expect(lines(some)).toEqual([['loss: Not judged yet: Bob.', '✍ Judge them ⏎ · close', '✘ The rest are wrong (Bob) ▶ board · go']]);
    expect([some[0].focus, anywayLabel(open(mainStep(done)!, some))]).toEqual([
      '.play .panel [data-answer-row="b"] button.good',
      '▦ Done anyway: Bob gets no points',
    ]);
    expect(JSON.stringify(some)).not.toMatch(/Paris|Lyon/);
    // Multiple choice: ✔ Judge all ▶ board, ringed.
    const mc = leftNow(ctx(g, s, { everyone: true, answers: { seats, locked: true }, judgeAll: { right: ['b'], wrong: [] } }), mainStep(done)!);
    expect([lines(mc), ringOf(mc)]).toEqual([[['loss: Not judged yet: Bob.', '✔ Judge all ▶ board ⏎ · go']], 'judgeall']);
  });

  it('C: a ✍ question pop-up’s and the ✍ tiebreaker’s answers still coming in at the reveal, their asked players only', () => {
    const { g, s } = setup();
    s.phase = 'rpg';
    const live = newLive();
    s.asked = {
      id: 'p',
      at: 1000,
      round: s.currentRound,
      from: 'Space 5',
      quiet: '? (secret)',
      q: { questionSlide: textSlide('What has keys?'), answerSlide: textSlide('A piano'), everyone: true },
      who: ['a', 'b'],
    };
    const round = (seats: Record<string, { text: string }>, open = true) => ({ tag: 'ask:p', ids: ['a', 'b'], seats, open });
    const one = ctx(g, s, { live, round: round({ a: { text: 'Piano' } }), phones: ['a', 'b', 'c'], clockUp: true });
    const reveal = mainStep(one)!;
    expect(reveal.id).toBe('popreveal');
    // One window: the pop-up by its quiet name, never the secret space's.
    expect(lines(leftNow(one, reveal))).toEqual([['first: ❓ ? (secret): 1 of 2 phones answered (Bob hasn’t yet).', '⏱️ 10 more seconds [⇧T] ⏎ · close']]);
    expect(JSON.stringify(leftNow(one, reveal))).not.toContain('Space 5');
    // Two windows: its name.
    const two = ctx(g, s, { live, dual: true, round: round({ a: { text: 'Piano' } }), phones: ['a', 'b', 'c'], clockUp: true });
    expect(leftNow(two, mainStep(two)!)[0].text).toBe('❓ Space 5: 1 of 2 phones answered (Bob hasn’t yet).');
    // Bob's comes in with the check open: all in. Closed (its answer up, or locked): nothing.
    expect(doneSay(ctx(g, s, { live, round: round({ a: { text: 'Piano' }, b: { text: 'Organ' } }), phones: ['a', 'b'] }), 'answers')).toBe(
      'All phones answered',
    );
    expect(leftNow(ctx(g, s, { live, round: round({}, false), phones: ['a', 'b'] }), reveal)).toEqual([]);
    s.asked = null;

    // The ✍ tiebreaker: its tied players only.
    g.tiebreaker = { questionSlide: textSlide('Closest to 100'), answerSlide: textSlide('97'), everyone: true };
    startTiebreaker(s);
    const tb = ctx(g, s, { round: { tag: 'tb', ids: ['a', 'c'], seats: { c: { text: '95' } }, open: true }, phones: ['a', 'b', 'c'] });
    const tbReveal = mainStep(tb)!;
    expect([tbReveal.id, lines(leftNow(tb, tbReveal))]).toEqual([
      'reveal',
      [['first: 1 of 2 phones answered (Ann hasn’t yet).', '⏱️ Start the countdown [T] ⏎ · close']],
    ]);
  });

  it('C: a pop-up asked out loud over a ✍ clue or the ✍ tiebreaker asks nothing about their answers at its reveal', () => {
    const { g, s } = setup();
    const popup = () => ({
      id: 'p',
      at: 1000,
      round: s.currentRound,
      from: 'Token',
      q: { questionSlide: textSlide('What has keys?'), answerSlide: textSlide('A piano') },
    });
    // Over an open ✍ clue, Cat's answer still coming: the clue's answers, not the pop-up's.
    openClue(s, REF, g);
    s.asked = popup();
    const seats = { a: { text: 'Paris' }, b: { text: 'Lyon' } };
    const overClue = ctx(g, s, { everyone: true, answers: { seats, locked: false }, phones: ['a', 'b', 'c'], clockUp: true });
    const reveal = mainStep(overClue)!;
    expect([reveal.id, leftNow(overClue, reveal), mayAsk(reveal)]).toEqual(['popreveal', [], true]);
    s.asked = null;
    // Over the ✍ tiebreaker, Ann's answer still coming: the tiebreaker's round, not the pop-up's.
    g.tiebreaker = { questionSlide: textSlide('Closest to 100'), answerSlide: textSlide('97'), everyone: true };
    startTiebreaker(s);
    s.asked = popup();
    const overTb = ctx(g, s, { round: { tag: 'tb', ids: ['a', 'c'], seats: { c: { text: '95' } }, open: true }, phones: ['a', 'b', 'c'] });
    const tbReveal = mainStep(overTb)!;
    expect([tbReveal.id, leftNow(overTb, tbReveal)]).toEqual(['popreveal', []]);
  });

  it('D: a tile’s 🤫 card not sent, at the reveal: its name and who it’s for (greyed with why when the room is full)', () => {
    const { g, s } = setup();
    openClue(s, REF, g);
    const c = ctx(g, s, {
      cards: [
        { id: 'k1', name: 'Card “Insider tip”', to: ['a'] },
        { id: 'k2', name: 'Card 2', to: ['b', 'c'], full: 'The room is full' },
      ],
    });
    const items = leftNow(c, mainStep(c)!);
    expect(lines(items)).toEqual([
      ['first: Card “Insider tip” hasn’t gone to Ann yet.', '📤 Send it ⏎ · close'],
      ['first: Card 2 hasn’t gone to Bob & Cat yet.', '📤 Send it ⏎ · close'],
    ]);
    expect([ringOf(items), items[1].quick[0].why]).toEqual(['card:k1', 'The room is full']);
  });
});

describe('the check (3.1–3.10)', () => {
  /** Ann picked with no points, at Done. */
  function picked() {
    const { g, s } = setup();
    openClue(s, REF, g);
    s.revealed = true;
    const c = ctx(g, s, { selected: ['a'], amount: 200 });
    const step = mainStep(c)!;
    return { g, s, c, step, items: leftNow(c, step) };
  }

  it('asks only when something is left; Shift+click goes on but for must items; hidden controls in one window', () => {
    const { step, items } = picked();
    expect(goOnDecision('n', step, [], false, false)).toBe('run');
    expect(goOnDecision('n', step, items, false, false)).toBe('open');
    expect(goOnDecision('shift', step, items, false, false)).toBe('run');
    expect(goOnDecision('shift', step, [{ ...items[0], must: true }], false, false)).toBe('open');
    // Controls hidden, one window: points not given can be put right later (↶ Reopen): it goes on. An answer shown early,
    // or a must item, holds (nothing on stream changes). Two windows: the check opens (the controls come back).
    expect(goOnDecision('n', step, items, true, false)).toBe('run');
    const reveal: Step = { ...step, id: 'reveal', reveals: true };
    expect(goOnDecision('n', reveal, items, true, false)).toBe('hold');
    expect(goOnDecision('n', step, [{ ...items[0], must: true }], true, false)).toBe('hold');
    expect(goOnDecision('n', reveal, items, true, true)).toBe('open');
  });

  it('the stage menu’s first item, a click on the blue button, a stage click and the clue row’s Done ask as N does', () => {
    const { step, items } = picked();
    for (const src of ['menu', 'main', 'stage', 'flow', 'enter'] as const) {
      expect([src, goOnDecision(src, step, items, false, false)]).toEqual([src, 'open']);
      expect(asked(src, items)).toEqual(items);
    }
    // (Only Shift+click on the blue button skips: what must be done first still asks.)
    expect(asked('shift', items)).toEqual([]);
    expect(asked('shift', [{ ...items[0], must: true }])).toHaveLength(1);
  });

  it('its words: the heading, "… anyway", the teach line, the ticks', () => {
    const { step, items } = picked();
    const ck = open(step, items);
    expect([headingOf(items), anywayLabel(ck), teachLine(ck)]).toEqual([
      'loss',
      '▦ Done anyway: no points',
      'Next time: Esc on the clue closes it without asking · Shift+click on the blue button skips this',
    ]);
    const buzz: LeftItem = { id: 'buzzers', kind: 'first', quiet: 'buzzers', text: '', quick: [] };
    const reveal: Step = { id: 'reveal', verb: FLOW.reveal, run: () => {}, reveals: true };
    expect([headingOf([buzz]), anywayLabel(open(reveal, [buzz])), teachLine(open(reveal, [buzz])), quietKinds([buzz])]).toEqual([
      'first',
      '👁 Reveal anyway',
      'Next time: R reveals at once · Shift+click on the blue button skips this',
      ['buzzers'],
    ]);
    expect(headingOf([{ ...buzz, done: '✓ Done' }])).toBe('nothing');
  });

  it('items keep their places: one done elsewhere stays, ticked; new ones join at the end; ✓ Nothing left waits', () => {
    const a: LeftItem = { id: 'a', kind: 'loss', text: 'A', quick: [] };
    const b: LeftItem = { id: 'b', kind: 'first', text: 'B', quick: [] };
    const c: LeftItem = { id: 'c', kind: 'first', text: 'C', quick: [] };
    const m = mergeItems([a, b], [{ ...b, text: 'B now' }, c]);
    expect(m.map((i) => `${i.id}:${i.text}${i.done ? ` ${i.done}` : ''}`)).toEqual(['a:A ✓ Done', 'b:B now', 'c:C']);
    expect(todo(m).map((i) => i.id)).toEqual(['b', 'c']);
    expect(mainQuick(m)).toBeNull();
    const none = mergeItems(m, []);
    expect([none.length, headingOf(none)]).toEqual([3, 'nothing']);
  });

  it('keys in it: Enter the ⏎ fix (never anyway or Not yet), N anyway (never into an answer: R), Esc Not yet', () => {
    const { step, items } = picked();
    const ck = open(step, items);
    expect(inside({ key: 'Enter' }, ck, after)).toMatchObject({ do: 'quick', quick: { label: '＋ Give Ann $200 ▶ board' } });
    expect(inside({ key: 'Enter', shift: true }, ck, after)).toMatchObject({ do: 'quick', quick: { label: '− Take Ann $200 ▶ board' } });
    expect(inside({ key: 'n' }, ck, after)).toEqual({ do: 'anyway' });
    expect(inside({ key: 'Escape' }, ck, after)).toEqual({ do: 'notyet' });
    expect(inside({ key: 'r' }, ck, after)).toMatchObject({ do: 'flash' });
    // At a reveal N only flashes; R takes "anyway".
    const reveal = open({ id: 'reveal', verb: FLOW.reveal, run: () => {}, reveals: true }, [
      { id: 'buzzers', kind: 'first', text: '', quick: [{ label: '🔔 Open the buzzers', key: 'U', enter: true, then: 'close', run: () => {} }] },
    ]);
    expect(inside({ key: 'n' }, reveal, after)).toEqual({ do: 'flash', say: 'Enter: 🔔 Open the buzzers · R: 👁 Reveal anyway' });
    expect(inside({ key: 'r' }, reveal, after)).toEqual({ do: 'anyway' });
    expect(inside({ key: 'u' }, reveal, after)).toMatchObject({ do: 'quick', quick: { label: '🔔 Open the buzzers' } });
    // Nothing left: Enter and N take the step.
    const nothing = open(step, mergeItems(items, []));
    expect([inside({ key: 'Enter' }, nothing, after), inside({ key: 'n' }, nothing, after)]).toEqual([{ do: 'step' }, { do: 'step' }]);
    // A must item: no anyway.
    const must = open(step, [{ ...items[0], must: true }]);
    expect(inside({ key: 'n' }, must, after)).toMatchObject({ do: 'flash' });
  });

  it('keys in it keep their meaning: numbers pick, the cover, sounds and full screen work; others close it first', () => {
    const { step, items } = picked();
    const ck = open(step, items);
    for (const key of ['1', '0', 'k', 'b', 'm', ' ', 'ArrowLeft', 'ArrowRight', 'f']) expect(inside({ key }, ck, after), key).toEqual({ do: 'pass' });
    for (const key of ['?', 'l', 'a', 'h']) expect(inside({ key }, ck, after), key).toEqual({ do: 'leave' });
    expect(inside({ key: 'z', ctrl: true }, ck, after)).toEqual({ do: 'leave' });
    expect(inside({ key: 'Tab' }, ck, after)).toEqual({ do: 'native' });
    // A stray key changes nothing under it; a held one never repeats.
    for (const key of ['q', 'w', 'd', 'p', 'Delete']) expect(inside({ key }, ck, after), key).toEqual({ do: 'ignore' });
    expect(inside({ key: 'Enter', repeat: true }, ck, after)).toEqual({ do: 'ignore' });
  });

  it('the guard: for 600 ms keys do nothing but say what they will do (Esc never waits); a second Esc bounces', () => {
    const { step, items } = picked();
    const ck = open(step, items);
    const n = inside({ key: 'n' }, ck, 1000 + CHECK_GUARD_MS - 1);
    expect(n).toEqual({ do: 'swallow', then: { do: 'anyway' } });
    expect(swallowSay({ key: 'n' }, n.do === 'swallow' ? n.then : n, ck)).toBe('N again: ▦ Done anyway: no points');
    expect(inside({ key: 'Enter' }, ck, 1200)).toMatchObject({ do: 'swallow', then: { do: 'quick' } });
    expect(inside({ key: 'Escape' }, ck, 1001)).toEqual({ do: 'notyet' });
    expect(inside({ key: '1' }, ck, 1001)).toEqual({ do: 'ignore' });
    expect([escBounce(5000, 5000 + CHECK_GUARD_MS - 1), escBounce(5000, 5000 + CHECK_GUARD_MS)]).toEqual([true, false]);
    // Another key or click since Not yet: the next Esc is the host's own, not a bounce (a click-away that was the Not yet
    // itself still counts as one).
    expect([escBounce(5000, 5100, 5050), escBounce(5000, 5100, 4990), escBounce(5000, 5100, 5000)]).toEqual([false, true, true]);
  });

  it('presses it takes (6.2): N, N closes a clue with no points as before; Shift+click once; U, O and Enter do the boxes’ jobs at once', () => {
    // N with the buzzers never opened: N, then Enter (2), or U at once (1, never the check).
    const reveal: Step = { id: 'reveal', verb: FLOW.reveal, run: () => {}, reveals: true };
    const buzz: LeftItem[] = [
      { id: 'buzzers', kind: 'first', text: '', quick: [{ label: '🔔 Open the buzzers', key: 'U', enter: true, then: 'close', run: () => {} }] },
    ];
    expect([goOnDecision('n', reveal, buzz, false, false), inside({ key: 'Enter' }, open(reveal, buzz), after).do]).toEqual(['open', 'quick']);
  });
});

describe('a 🤝 partner clue (3.4 H)', () => {
  /** What Play says of the open partner clue, Bob describing to Ann. */
  const pnow = (over: Partial<PartnerNow> = {}): PartnerNow => ({
    wheel: null,
    teams: false,
    people: [],
    giverVerb: 'describes',
    cards: 1,
    send: [],
    copy: [],
    secs: 45,
    clock: null,
    judged: false,
    got: 'Bob +$400 · Ann +$200',
    missed: 'no points',
    stealOn: false,
    stealers: [],
    pair: ['b', 'a'],
    ...over,
  });
  /** A partner tile open on PARTNER UP!, nobody marked. */
  function partnerUp() {
    const { g, s } = setup();
    board(g).categories[0].clues[1].type = 'partner';
    openClue(s, REF, g);
    delete s.partner!.pickerId;
    return { g, s };
  }

  it('PARTNER UP!: the blue button is Show question ▶ (Enter too); with the partner wheel up, Next ▶ (greyed while it turns)', () => {
    const { g, s } = partnerUp();
    // (Without the partner clue's state, nothing to go on with.)
    expect(mainStep(ctx(g, s))).toBeNull();
    const st = mainStep(ctx(g, s, { partner: pnow() }))!;
    expect([said(st), st.id]).toEqual(['Show question ▶ · N · enterIsNext', 'question']);
    st.run();
    const up = mainStep(ctx(g, s, { partner: pnow({ wheel: 'landed' }) }))!;
    expect([said(up), up.busy]).toEqual(['Next ▶ · N · enterIsNext', undefined]);
    up.run();
    expect(did).toEqual(['show', 'closewheel']);
    expect(leftNow(ctx(g, s, { partner: pnow({ wheel: 'landed' }) }), up)).toEqual([]);
    expect(mainStep(ctx(g, s, { partner: pnow({ wheel: 'turning' }) }))!.busy).toBe('Still spinning: wait for it to land');
    // (No ▦ Done ▶ board as a skip before the question.)
    expect(doneStep(ctx(g, s, { partner: pnow() }))).toBeNull();
  });

  it('judged on a question slide before the last, Next slide ▶ is next, with an answer step or without: the words (questionNext) go by the button', () => {
    const { g, s } = partnerUp();
    const clue = board(g).categories[0].clues[1];
    clue.extraSlides = [{ ...clue.questionSlide, id: 'q2' }];
    s.partner!.stage = 'live';
    const now = () => [mainStep(ctx(g, s, { partner: pnow({ judged: true }) }))!.id, questionNext(s, g, clue)];
    expect(now()).toEqual(['slide', 'slide']);
    clue.noAnswer = true;
    expect(now()).toEqual(['slide', 'slide']);
    stepSlide(s, g, 1);
    expect(now()).toEqual(['done', 'board']);
    delete clue.noAnswer;
    expect(now()).toEqual(['reveal', 'answer']);
    // (The answer up from the first slide: nothing left but the board.)
    stepSlide(s, g, -1);
    s.revealed = true;
    expect(now()).toEqual(['done', 'board']);
  });

  it('PARTNER UP!: who picked it, then the partner, are must items (no anyway); 1–9 pick, W spins, the spin ringed', () => {
    const { g, s } = partnerUp();
    const c = ctx(g, s, { partner: pnow() });
    const st = mainStep(c)!;
    const who = leftNow(c, st);
    expect(lines(who)).toEqual([['first must: Who picked it?', 'Ann [1] · keep', 'Bob [2] · keep', 'Cat [3] · keep']]);
    const ck = open(st, who);
    expect([anywayLabel(ck), teachLine(ck), enterQuick(who)]).toEqual(['Show question anyway', '', null]);
    expect(inside({ key: 'Enter' }, ck, after)).toEqual({ do: 'flash', say: 'Who picked it? Press their number, or click their name' });
    expect(inside({ key: 'n' }, ck, after)).toMatchObject({ do: 'flash' });
    expect(inside({ key: '2' }, ck, after)).toEqual({ do: 'pass' });
    expect(goOnDecision('shift', st, who, false, false)).toBe('open');
    expect(lines(leftNow(ctx(g, s, { partner: pnow({ teams: true }) }), st))[0][0]).toBe('first must: Which team picked it?');
    // Ann picked it: her partner next, the wheel first and ringed, then the others by hand.
    s.partner!.pickerId = 'a';
    const need = leftNow(c, st);
    expect(lines(need)).toEqual([['first must: Ann needs a partner.', '🎡 Spin for a partner [W] ⏎ · close', 'Bob [2] · close', 'Cat [3] · close']]);
    expect([ringOf(need), need[0].quick[0].after, need[0].quick[2].after]).toEqual([
      'partnerspin',
      'Spinning… then Next ▶ shows the pair',
      'Cat partners Ann · Show question ▶ (N) next',
    ]);
    expect(inside({ key: 'w' }, open(st, need), after)).toMatchObject({ do: 'quick', quick: { label: '🎡 Spin for a partner' } });
    expect(inside({ key: 'Enter' }, open(st, need), after)).toMatchObject({ do: 'quick', quick: { label: '🎡 Spin for a partner' } });
    need[0].quick[0].run();
    need[0].quick[2].run();
    expect(did).toEqual(['spin', 'partner c']);
    // On the wheel too: Solo.
    s.partner!.includePicker = true;
    expect(lines(leftNow(c, st))[0][2]).toBe('Ann (Solo) [1] · close');
    // The pair set: nothing left, it goes on.
    s.partner!.partnerId = 'b';
    expect(leftNow(c, st)).toEqual([]);
    expect(goOnDecision('n', st, [], false, false)).toBe('run');
  });

  it('PARTNER UP!: teams, the picker’s own team plays it: who describes; nobody to partner with: Solo or ↩ Put back (⇧Esc)', () => {
    const { g, s } = partnerUp();
    s.partner!.pickerId = 'a';
    s.partner!.partnerId = 'a';
    const people = [
      { id: 'm1', name: 'Zoe' },
      { id: 'm2', name: 'Max' },
    ];
    const c = ctx(g, s, { partner: pnow({ teams: true, people }) });
    const st = mainStep(c)!;
    const items = leftNow(c, st);
    expect(lines(items)).toEqual([['first must: Who describes for Ann?', '🎡 Spin for the describer [W] ⏎ · close', 'Zoe · close', 'Max · close']]);
    expect(ringOf(items)).toBe('describerspin');
    items[0].quick[2].run();
    expect(did).toEqual(['describer m2']);
    s.partner!.member = { id: 'm2', name: 'Max' };
    expect(leftNow(c, st)).toEqual([]);
    // Ann alone in the game, not on the wheel.
    delete s.partner!.partnerId;
    delete s.partner!.member;
    s.players = s.players.slice(0, 1);
    const none = leftNow(ctx(g, s, { partner: pnow() }), st);
    expect(lines(none)).toEqual([
      ['first must: Nobody else can be Ann’s partner.', '🤝 Ann plays it alone (Solo) ⏎ · close', '↩ Put back (keep tile) [⇧Esc] · close'],
    ]);
    expect(inside({ key: 'Escape', shift: true }, open(st, none), after)).toMatchObject({ do: 'quick', quick: { label: '↩ Put back (keep tile)' } });
    expect(ringOf(none)).toBeNull();
  });

  it('PARTNER UP! with sides: nobody on the other side is never Solo: a player for it, or ↩ Put back; no wheel against everyone', () => {
    const { g, s } = partnerUp();
    // Teams, everyone on Ann's side.
    Object.assign(s.partner!, { pickerId: 'a', sides: 'teams', pickerSide: ['b', 'c'] });
    const c = ctx(g, s, { partner: pnow() });
    const st = mainStep(c)!;
    const none = leftNow(c, st);
    expect(lines(none)).toEqual([
      [
        'first must: Nobody is on the other side.',
        'Bob → the other side [2] · close',
        'Cat → the other side [3] · close',
        '↩ Put back (keep tile) [⇧Esc] · close',
      ],
    ]);
    expect([enterQuick(none), ringOf(none)]).toEqual([null, null]);
    expect(inside({ key: 'Enter' }, open(st, none), after)).toEqual({
      do: 'flash',
      say: 'Nobody is on the other side: press a player’s number, or click their name',
    });
    none[0].quick[1].run();
    expect(did).toEqual(['side c']);
    expect(none[0].quick[1].after).toBe('Cat is on the other side · Show question ▶ (N) next');
    // The picker against everyone, all the others left out: they come back by name, with no wheel.
    Object.assign(s.partner!, { sides: 'everyone', pickerSide: undefined, sideOut: ['b', 'c'] });
    const out = leftNow(c, st);
    expect(lines(out)).toEqual([['first must: Nobody is on the other side.', 'Bob → the other side [2] · close', 'Cat → the other side [3] · close']]);
    expect([enterQuick(out), ringOf(out)]).toEqual([null, null]);
    // Partners picked keeps its wheel.
    Object.assign(s.partner!, { sides: 'pick', sideOut: undefined });
    expect(lines(leftNow(c, st))[0][1]).toBe('🎡 Spin for a partner [W] ⏎ · close');
    // Ann alone in the game: only ↩ Put back.
    s.players = s.players.slice(0, 1);
    expect(lines(leftNow(c, st))).toEqual([['first must: Nobody is on the other side.', '↩ Put back (keep tile) [⇧Esc] · close']]);
  });

  /** The question up, Bob describing to Ann, at 👁 Reveal answer. */
  function question(stage: 'distribute' | 'live') {
    const { g, s } = partnerUp();
    Object.assign(s.partner!, { pickerId: 'a', partnerId: 'b', stage });
    return { g, s };
  }

  it('the hand-out at 👁 Reveal answer: 📤 Send and start (⏎), ringed; N never reveals (R does); card names, never words', () => {
    const { g, s } = question('distribute');
    const c = ctx(g, s, { partner: pnow({ send: [{ name: 'Card 1', to: ['c'] }] }) });
    const st = mainStep(c)!;
    expect(said(st)).toBe('👁 Reveal answer · N · reveals');
    const items = leftNow(c, st);
    expect(lines(items)).toEqual([
      ['first: Card 1 hasn’t gone to Cat’s phone, and the countdown hasn’t started: they haven’t played yet.', '📤 Send and start ⏎ · close'],
    ]);
    const ck = open(st, items);
    expect([ringOf(items), anywayLabel(ck), items[0].quick[0].after]).toEqual([
      'handout',
      '👁 Reveal anyway: they haven’t played',
      'Card sent, countdown running: ✔ Got it (Enter) or ✘ Missed (Shift+Enter) once they’ve played',
    ]);
    // N, N, N: never the answer. Enter sends; R reveals anyway.
    for (let i = 0; i < 3; i++)
      expect(inside({ key: 'n' }, ck, after + i * 700)).toEqual({ do: 'flash', say: 'Enter: 📤 Send and start · R: 👁 Reveal anyway: they haven’t played' });
    expect(inside({ key: 'Enter' }, ck, after)).toMatchObject({ do: 'quick', quick: { label: '📤 Send and start' } });
    expect(inside({ key: 'r' }, ck, after)).toEqual({ do: 'anyway' });
    // With the controls hidden in one window: it holds (nothing on stream changes).
    expect(goOnDecision('n', st, items, true, false)).toBe('hold');
    // The room full: greyed with why. The clock running (T): 📤 Send the cards (countdown running).
    const full = leftNow(ctx(g, s, { partner: pnow({ send: [{ name: 'Card 1', to: ['c'] }], full: 'The room takes 8 cards' }) }), st);
    expect([full[0].quick[0].why, inside({ key: 'Enter' }, open(st, full), after)]).toEqual([
      'The room takes 8 cards',
      { do: 'flash', say: 'The room takes 8 cards' },
    ]);
    const t = leftNow(ctx(g, s, { partner: pnow({ send: [{ name: 'Card 1', to: ['c'] }], clock: { left: 40, running: true } }) }), st);
    expect(lines(t)).toEqual([
      ['first: Card 1 hasn’t gone to Cat’s phone yet, though the countdown is running.', '📤 Send the cards (countdown running) ⏎ · close'],
    ]);
    expect(JSON.stringify(items)).not.toMatch(/words|clue text/i);
  });

  it('the hand-out on a clue whose guessers buzz in: 📤 Send and start says the buzzers open for them (or U opens them)', () => {
    const { g, s } = question('distribute');
    const send = [{ name: 'Card 1', to: ['c'] }];
    const st = mainStep(ctx(g, s, { partner: pnow({ send }) }))!;
    const q = (buzzers?: { who: string; host: boolean }) => leftNow(ctx(g, s, { partner: pnow({ send, ...(buzzers ? { buzzers } : {}) }) }), st)[0].quick[0];
    expect([q({ who: 'Bob, Cat & Dan', host: false }).aria, q({ who: 'Bob, Cat & Dan', host: false }).after]).toEqual([
      'Send Card 1 to their phones and start the countdown and the buzzers open for Bob, Cat & Dan',
      'Card sent, countdown running, buzzers open for Bob, Cat & Dan: ✔ Got it (Enter) or ✘ Missed (Shift+Enter) once they’ve played',
    ]);
    expect(q({ who: 'Bob', host: true }).aria).toBe('Send Card 1 to their phones and start the countdown; U opens the buzzers');
    // (No cards: ⏱️ Start the countdown says it too.)
    const clock = leftNow(ctx(g, s, { partner: pnow({ buzzers: { who: 'Bob & Cat', host: false } }) }), st)[0].quick[0];
    expect(clock.aria).toBe('Start the countdown and the buzzers open for Bob & Cat');
    // (Nobody buzzes: as before.)
    expect(q().aria).toBe('Send Card 1 to their phones and start the countdown');
  });

  it('the hand-out copied by hand: ⏱️ Start the countdown (⏎) and 📋 Copy; no cards to hand out: the clock', () => {
    const { g, s } = question('distribute');
    const copy = [{ id: 'k1', name: 'Card 1', to: ['c'], phoneless: true, what: 'words' as const }];
    const c = ctx(g, s, { partner: pnow({ copy }) });
    const items = leftNow(c, mainStep(c)!);
    expect(lines(items)).toEqual([
      [
        'first: Card 1 is for Cat (no phone here): copy it to them, then start the countdown.',
        '⏱️ Start the countdown (45 s) [T] ⏎ · close',
        '📋 Copy Card 1’s words · keep',
      ],
    ]);
    items[0].quick[1].run();
    expect(did).toEqual(['copy k1']);
    // Copied (for who gets it now): its quick button says so.
    const copied = leftNow(ctx(g, s, { partner: pnow({ copy: [{ ...copy[0], copied: true }] }) }), mainStep(c)!);
    expect(lines(copied)[0][2]).toBe('📋 Copy Card 1’s words ✓ · keep');
    // A card to a phone and one copied: both said, 📤 first.
    const both = leftNow(ctx(g, s, { partner: pnow({ send: [{ name: 'Card 2', to: ['a'] }], copy }) }), mainStep(c)!);
    expect(lines(both)).toEqual([
      [
        'first: Card 2 hasn’t gone to Ann’s phone, and the countdown hasn’t started: they haven’t played yet. Card 1 is to copy by hand for Cat (no phone here).',
        '📤 Send and start ⏎ · close',
        '📋 Copy Card 1’s words · keep',
      ],
    ]);
    expect(lines(leftNow(ctx(g, s, { partner: pnow() }), mainStep(c)!))).toEqual([
      ['first: The countdown hasn’t started: they haven’t played yet.', '⏱️ Start the countdown (45 s) [T] ⏎ · close'],
    ]);
    // T presses it, as outside (Shift+T is nothing here).
    const clock = open(mainStep(c)!, leftNow(ctx(g, s, { partner: pnow() }), mainStep(c)!));
    expect([inside({ key: 't' }, clock, after), inside({ key: 'T', shift: true }, clock, after)]).toMatchObject([
      { do: 'quick', quick: { label: '⏱️ Start the countdown (45 s)' } },
      { do: 'ignore' },
    ]);
  });

  it('live: still playing (✔ Got it ⏎ / ✘ Missed ⇧⏎ then the answer); time up, revealing doesn’t ask; a steal', () => {
    const { g, s } = question('live');
    const c = ctx(g, s, { partner: pnow({ clock: { left: 23, running: true } }) });
    const st = mainStep(c)!;
    const items = leftNow(c, st);
    expect(lines(items)).toEqual([
      ['first: Bob & Ann are still playing (23 s left).', '✔ Got it (Bob +$400 · Ann +$200) ▶ reveal ⏎ · go', '✘ Missed (no points) ▶ reveal [⇧⏎] · go'],
    ]);
    expect([ringOf(items), anywayLabel(open(st, items))]).toEqual([null, '👁 Reveal anyway']);
    expect(inside({ key: 'Enter', shift: true }, open(st, items), after)).toMatchObject({ do: 'quick', quick: { label: '✘ Missed (no points) ▶ reveal' } });
    expect(lines(leftNow(ctx(g, s, { partner: pnow({ clock: { left: 23, running: true }, stealOn: true }) }), st))[0][2]).toBe(
      '✘ Missed: a steal opens [⇧⏎] · close',
    );
    expect(leftNow(ctx(g, s, { partner: pnow({ clock: 'out' }) }), st)).toEqual([]);
    expect(lines(leftNow(ctx(g, s, { partner: pnow() }), st))[0][0]).toBe('first: Not judged yet: did Bob & Ann get it?');
    expect(lines(leftNow(ctx(g, s, { partner: pnow({ cards: 0 }) }), st))).toEqual([
      ['first: The countdown hasn’t started: they haven’t played yet.', '⏱️ Start the countdown (45 s) [T] ⏎ · close'],
    ]);
    // Judged, a steal open: who steals it (their number); one picked: right or wrong.
    const steal = leftNow(ctx(g, s, { partner: pnow({ judged: true, stealers: ['c'] }) }), st);
    expect([lines(steal), anywayLabel(open(st, steal))]).toEqual([
      [['first: A steal is open: Cat can still steal it.', 'Cat steals it [3] · close']],
      '👁 Reveal anyway: nobody steals it',
    ]);
    // (3 presses it, as its cap says.)
    expect(inside({ key: '3' }, open(st, steal), after)).toMatchObject({ do: 'quick', quick: { label: 'Cat steals it' } });
    const on = leftNow(ctx(g, s, { partner: pnow({ judged: true, stealers: ['c'] }), selected: ['c'], amount: 400 }), st);
    expect(lines(on)).toEqual([['first: Cat is stealing it: right or wrong?', '✔ Right Cat $400 ▶ reveal ⏎ · go', '✘ Wrong Cat −$400 [⇧⏎] · keep']]);
    // (One window, the tile's value hidden in play: never said.)
    const hid = leftNow(ctx(g, s, { partner: pnow({ judged: true, stealers: ['c'] }), selected: ['c'], amount: 400, worthHidden: true }), st);
    expect(hid[0].quick.map((q) => [q.label, q.aria])).toEqual([
      ['✔ Right Cat +? ▶ reveal', 'Cat is right, the tile’s value, then the answer'],
      ['✘ Wrong Cat −?', 'Cat is wrong, minus the tile’s value'],
    ]);
    expect(leftNow(ctx(g, s, { partner: pnow({ judged: true }) }), st)).toEqual([]);
  });

  it('each for themselves: a ✔ for each of the others by their number, no Enter; one marked right already: ✔ Got it ⏎', () => {
    const { g, s } = question('live');
    const rivals = { rivals: true, rivalIds: ['b', 'c'], pair: ['a', 'b', 'c'] };
    const c = ctx(g, s, { partner: pnow({ ...rivals, clock: { left: 23, running: true } }) });
    const st = mainStep(c)!;
    const items = leftNow(c, st);
    expect(lines(items)).toEqual([
      [
        'first: Ann, Bob & Cat are still playing (23 s left).',
        '✔ Bob got it ▶ reveal [2] · go',
        '✔ Cat got it ▶ reveal [3] · go',
        '✘ Missed (no points) ▶ reveal [⇧⏎] · go',
      ],
    ]);
    expect(enterQuick(items)).toBeNull();
    // (3 picks Cat, as outside: then Enter is Cat getting it, partnerEnter.)
    expect(inside({ key: '3' }, open(st, items), after)).toEqual({ do: 'pass' });
    // Cat picked: Enter is Cat getting it.
    const picked = leftNow(ctx(g, s, { partner: pnow({ ...rivals, clock: { left: 23, running: true } }), selected: ['c'] }), st);
    expect(inside({ key: 'Enter' }, open(st, picked), after)).toMatchObject({ do: 'quick', quick: { label: '✔ Cat got it ▶ reveal' } });
    items[0].quick[1].run();
    expect(did).toEqual(['got c']);
    expect(lines(leftNow(ctx(g, s, { partner: pnow(rivals) }), st))[0][0]).toBe('first: Not judged yet: who got it?');
    // At ▦ Done ▶ board, the same.
    s.revealed = true;
    const done = leftNow(ctx(g, s, { partner: pnow(rivals) }), mainStep(ctx(g, s, { partner: pnow(rivals) }))!);
    expect(lines(done)).toEqual([
      ['loss: Not judged yet: who got it?', '✔ Bob got it ▶ board [2] · go', '✔ Cat got it ▶ board [3] · go', '✘ Missed ▶ board [⇧⏎] · go'],
    ]);
    // Bob marked right on his chip already: a plain ✔ Got it finishes it.
    const wc = ctx(g, s, { partner: pnow({ ...rivals, rivalIds: ['c'], rivalWon: true }) });
    const won = leftNow(wc, mainStep(wc)!);
    expect(lines(won)[0][1]).toBe('✔ Got it ▶ board ⏎ · go');
  });

  it('the guessers buzz in and every one passed: “Everyone passed”, the ring on ✘ Missed, whatever the countdown', () => {
    const { g, s } = question('live');
    for (const clock of [{ left: 12, running: true }, 'out' as const, null]) {
      const c = ctx(g, s, { partner: pnow({ passed: true, clock }) });
      const items = leftNow(c, mainStep(c)!);
      expect(lines(items)[0][0]).toBe('first: Everyone passed: not judged yet.');
      expect(ringOf(items)).toBe('partnermissed');
      expect(ringNow(c, mainStep(c)!, items)).toBe('partnermissed');
    }
  });

  it('everyonePassed with the non-guessers locked out: two guessers passed, one wrong', () => {
    const { g, s } = question('live');
    s.players.push({ ...s.players[0], id: 'd', name: 'Dan' });
    // (Ann describes: out from the start; Dan guessed wrong; Bob and Cat passed.)
    const b = { ...buzzArm(newBuzz(1), ['a', 'b', 'c', 'd']), lockedOut: ['a', 'd'] };
    expect(everyonePassed(ctx(g, s, { buzzing: true, buzz: b, passed: ['b', 'c'] }))).toBe(true);
    expect(everyonePassed(ctx(g, s, { buzzing: true, buzz: b, passed: ['b'] }))).toBe(false);
    // (Nobody passed, only locked out: not "everyone passed".)
    expect(everyonePassed(ctx(g, s, { buzzing: true, buzz: { ...b, lockedOut: ['a', 'b', 'c', 'd'] }, passed: [] }))).toBe(false);
  });

  it('at ▦ Done ▶ board: not judged loses their points (✔ / ✘ ▶ board); judged, nothing', () => {
    const { g, s } = question('live');
    s.revealed = true;
    const c = ctx(g, s, { partner: pnow() });
    const st = mainStep(c)!;
    expect(said(st)).toBe('▦ Done ▶ board · N');
    const items = leftNow(c, st);
    expect(lines(items)).toEqual([['loss: Not judged yet: did Bob & Ann get it?', '✔ Got it ▶ board ⏎ · go', '✘ Missed ▶ board [⇧⏎] · go']]);
    expect([headingOf(items), anywayLabel(open(st, items))]).toEqual(['loss', '▦ Done anyway: no points']);
    items[0].quick[0].run();
    expect(did).toEqual(['got']);
    expect(leftNow(ctx(g, s, { partner: pnow({ judged: true }) }), st)).toEqual([]);
  });

  it('presses it takes (6.2): W spins at once, or N then W or Enter; Enter sends at once, or N then Enter', () => {
    const { g, s } = partnerUp();
    s.partner!.pickerId = 'a';
    const c = ctx(g, s, { partner: pnow() });
    const st = mainStep(c)!;
    const items = leftNow(c, st);
    expect([
      goOnDecision('n', st, items, false, false),
      inside({ key: 'Enter' }, open(st, items), after).do,
      inside({ key: 'w' }, open(st, items), after).do,
    ]).toEqual(['open', 'quick', 'quick']);
    Object.assign(s.partner!, { partnerId: 'b', stage: 'distribute' });
    const d = ctx(g, s, { partner: pnow({ send: [{ name: 'Card 1', to: ['c'] }] }) });
    const reveal = mainStep(d)!;
    const hand = leftNow(d, reveal);
    expect([goOnDecision('n', reveal, hand, false, false), inside({ key: 'Enter' }, open(reveal, hand), after).do]).toEqual(['open', 'quick']);
  });
});

describe('wheels, dice, the scores and pop-ups over the stage (3.4 F, G, M)', () => {
  /** A wheel tile open with its own wheel up (`question`: a question after it), every slice `slice` (+$100 by default). */
  function wheelTile(question = true, slice: Partial<WheelSegment> = {}) {
    const { g, s } = setup();
    const w = newWheel('Bonus', ['A', 'B']);
    for (const seg of w.segments) Object.assign(seg, slice);
    g.wheels = [w];
    const clue = board(g).categories[0].clues[1];
    clue.type = 'wheel';
    clue.wheelId = w.id;
    if (question) setSlideText(clue.questionSlide, 'What spins?');
    openClue(s, REF, g);
    s.currentPickerId = 'a';
    const live = newLive();
    openWheel(live, s, w);
    live.toolTile = clue.id;
    const o = live.overlay!;
    if (o.kind !== 'wheel') throw new Error('no wheel');
    /** Spin it, landed (`at`: when it's read). */
    const spun = () => {
      spinWheel(live, s, g);
      return o.spin!.startedAt + o.spin!.duration + 1;
    };
    return { g, s, live, o, spun };
  }

  it('a tile’s own wheel: Show question ▶ (a tile with no question: ▦ Done ▶ board), greyed while it turns', () => {
    const { g, s, live, spun } = wheelTile();
    const st = mainStep(ctx(g, s, { live }))!;
    expect([said(st), st.id, st.tool, st.busy, st.flow]).toEqual(['Show question ▶ · N', 'tool', 'spin', undefined, undefined]);
    st.run();
    expect(did).toEqual(['closetool']);
    const at = spun();
    const turning = mainStep(ctx(g, s, { live, now: at - 2 }))!;
    expect([turning.busy, turning.tool]).toEqual(['Still spinning: wait for it to land', undefined]);
    expect([mainStep(ctx(g, s, { live, now: at }))!.busy, leftNow(ctx(g, s, { live, now: at - 2 }), turning)]).toEqual([undefined, []]);
    const none = wheelTile(false);
    const done = mainStep(ctx(none.g, none.s, { live: none.live }))!;
    expect([said(done), done.flow]).toEqual(['▦ Done ▶ board · N', 'done']);
    // Dice: 🎲 Roll! (D ⏎), greyed "Still rolling" while they roll; a roll-off from the tools row too.
    board(g).categories[0].clues[1].type = 'dice';
    openDice(live, quickDice(6, 1, 'd6'));
    const dc = ctx(g, s, { live });
    expect([mainStep(dc)!.tool, lines(leftNow(dc, mainStep(dc)!))]).toEqual([
      'roll',
      [['first: The dice haven’t been rolled yet: the question comes after.', '🎲 Roll! [D] ⏎ · close']],
    ]);
    live.overlay = { kind: 'rolloff', nonce: 'r', sides: 20, rounds: [], ranking: ['a'], winner: 'a', startedAt: 10, roundMs: 1000 };
    expect([mainStep(ctx(g, s, { live, now: 11 }))!.busy, said(mainStep(ctx(g, s, { live, now: 99999 })))]).toEqual([
      'Still rolling: wait for it to land',
      'Next ▶ · N',
    ]);
  });

  it('a tile’s own wheel not spun: "First:", 🎡 Spin! (W ⏎), ringed, silenced by its tick; no question: closing keeps the tile', () => {
    const { g, s, live } = wheelTile();
    const c = ctx(g, s, { live });
    const st = mainStep(c)!;
    const items = leftNow(c, st);
    expect(lines(items)).toEqual([['first: The wheel hasn’t spun yet: its question comes after.', '🎡 Spin! [W] ⏎ · close']]);
    const ck = open(st, items);
    expect([ringOf(items), quietKinds(items), items[0].quick[0].after, anywayLabel(ck), teachLine(ck)]).toEqual([
      'toolslot',
      ['tool'],
      'Spinning… then Show question ▶ (N)',
      'Show question anyway',
      'Next time: Esc on the wheel goes on without asking · Shift+click on the blue button skips this',
    ]);
    // N, then Enter or W, spins (2); W spins at once (1, never the check). N again goes on without it.
    expect([
      goOnDecision('n', st, items, false, false),
      inside({ key: 'Enter' }, ck, after).do,
      inside({ key: 'w' }, ck, after).do,
      inside({ key: 'n' }, ck, after).do,
    ]).toEqual(['open', 'quick', 'quick', 'anyway']);
    items[0].quick[0].run();
    expect(did).toEqual(['spin']);
    // With the controls hidden in one window it goes on (the tile can be opened again).
    expect(goOnDecision('n', st, items, true, false)).toBe('run');
    s.goonQuiet = ['tool'];
    expect(leftNow(c, st)).toEqual([]);
    const none = wheelTile(false);
    const nc = ctx(none.g, none.s, { live: none.live });
    const ni = leftNow(nc, mainStep(nc)!);
    expect([lines(ni)[0][0], anywayLabel(open(mainStep(nc)!, ni))]).toEqual([
      'first: The wheel hasn’t spun yet.',
      'Close without spinning (the tile stays on the board)',
    ]);
  });

  it('landed on “Spin again”: ↻ Spin again (W ⏎); a "land once" wheel used up never asks to spin', () => {
    const { g, s, live, spun } = wheelTile(true, { label: 'Spin again' });
    const at = spun();
    const c = ctx(g, s, { live, now: at });
    expect(lines(leftNow(c, mainStep(c)!))).toEqual([['first: It landed on “Spin again”.', '↻ Spin again [W] ⏎ · close']]);
    const used = wheelTile();
    g.wheels = used.g.wheels;
    used.g.wheels[0].removeAfterLanding = true;
    used.s.removedSegments = { [used.g.wheels[0].id]: used.g.wheels[0].segments.map((x) => x.id) };
    const uc = ctx(used.g, used.s, { live: used.live });
    expect([mainStep(uc)!.tool, leftNow(uc, mainStep(uc)!)]).toEqual([undefined, []]);
  });

  it('a score effect not given: ✔ Give Ann +$100 ▶ question (⏎, then the question), lost for good: it holds with the controls hidden', () => {
    const { g, s, live, o, spun } = wheelTile(true, { actions: [scoreCardAction({ kind: 'addPoints', amount: 100 })] });
    const at = spun();
    const c = ctx(g, s, { live, now: at });
    const st = mainStep(c)!;
    const items = leftNow(c, st);
    const key = scoreCards(o, at)[0].key;
    expect(lines(items)).toEqual([['loss: The wheel’s “+$100” for Ann isn’t given yet.', '✔ Give Ann +$100 ▶ question ⏎ · go']]);
    const ck = open(st, items);
    expect([headingOf(items), anywayLabel(ck), teachLine(ck), ringOf(items)]).toEqual([
      'loss',
      'Show question without it',
      'Next time: Shift+click on the blue button skips this',
      null,
    ]);
    expect([goOnDecision('n', st, items, true, false), goOnDecision('n', st, items, true, true)]).toEqual(['hold', 'open']);
    items[0].quick[0].run();
    expect(did).toEqual([`score ${key}`]);
    // Tagged for Bob in "This was for": it's Bob's. Given (or skipped): nothing left.
    s.rollLog!.at(-1)!.playerIds = ['b'];
    expect(leftNow(c, st)[0].quick[0].label).toBe('✔ Give Bob +$100 ▶ question');
    o.cardsDone = { [key]: true };
    expect(leftNow(c, st)).toEqual([]);
  });

  it('a slice with two score cards: one check item each, in the list’s order', () => {
    const { g, s, live, o, spun } = wheelTile(true, {
      actions: [
        { id: 'c1', do: 'score', amount: 100, card: true },
        { id: 'p1', do: 'score', amount: 50, who: 'ask' },
        { id: 'c2', do: 'score', amount: 0, card: true, effect: { kind: 'setScore', amount: 500 } },
      ],
    });
    const at = spun();
    const c = ctx(g, s, { live, now: at });
    const items = leftNow(c, mainStep(c)!);
    expect(items.map((i) => i.text)).toEqual(['The wheel’s “+$100” for Ann isn’t given yet.', 'The wheel’s “Set score to $500” for Ann isn’t given yet.']);
    o.cardsDone = { [scoreCards(o, at)[0].key]: true };
    expect(leftNow(c, mainStep(c)!).map((i) => i.id)).toEqual([`score:${scoreCards(o, at)[1].key}`]);
  });

  it('Esc asks in the check too, about the score effect only; Esc again there is “… without it”; held, it pulses', () => {
    const { g, s, live, spun } = wheelTile(true, { actions: [scoreCardAction({ kind: 'addPoints', amount: 100 })] });
    // (Not spun yet: Esc never asks about spinning.)
    const fresh = ctx(g, s, { live });
    expect([leftNow(fresh, mainStep(fresh)!).map((i) => i.id), asked('esc', leftNow(fresh, mainStep(fresh)!))]).toEqual([['tool'], []]);
    const at = spun();
    const c = ctx(g, s, { live, now: at });
    const st = mainStep(c)!;
    const items = asked('esc', leftNow(c, st));
    expect(lines(items)).toEqual([['loss: The wheel’s “+$100” for Ann isn’t given yet.', '✔ Give Ann +$100 ▶ question ⏎ · go']]);
    // One window with the controls hidden: held (nothing on stream changes); two windows: open.
    expect([goOnDecision('esc', st, items, true, false), goOnDecision('esc', st, items, true, true), goOnDecision('esc', st, items, false, false)]).toEqual([
      'hold',
      'open',
      'open',
    ]);
    const ck: Check = { ...open(st, items), openedBy: 'esc' };
    expect(teachLine(ck)).toBe('Esc again: Show question without it · Next time: Shift+click on the blue button skips this');
    // Esc again: “Show question without it”, through the guard (a bounced Esc never takes it); Enter gives it.
    expect(inside({ key: 'Escape' }, ck, after)).toEqual({ do: 'anyway' });
    expect(inside({ key: 'Escape' }, ck, ck.at + 10)).toEqual({ do: 'swallow', then: { do: 'anyway' } });
    expect(swallowSay({ key: 'Escape' }, { do: 'anyway' }, ck)).toBe('Esc again: Show question without it');
    expect(inside({ key: 'Escape', repeat: true }, ck, after)).toEqual({ do: 'ignore' });
    expect(inside({ key: 'Enter' }, ck, after)).toMatchObject({ do: 'quick', quick: { label: '✔ Give Ann +$100 ▶ question' } });
    // Opened by N, Esc is still Not yet.
    expect(inside({ key: 'Escape' }, open(st, items), after)).toEqual({ do: 'notyet' });
    // Held: Esc again, N again only pulse the pill (the score effect is never lost unseen); with it given, they go on.
    const held: Check = { ...ck, held: true };
    expect([
      inside({ key: 'Escape' }, held, after),
      inside({ key: 'n' }, held, after),
      inside({ key: 'n' }, { ...open(st, items), held: true }, after),
    ]).toEqual([{ do: 'flash' }, { do: 'flash' }, { do: 'flash' }]);
    expect(inside({ key: 'Escape' }, { ...held, items: [{ ...items[0], done: '✓' }] }, after)).toEqual({ do: 'step' });
  });

  it('R before the question asks in the check about the tool only: Spin first, still spinning, Close it first; R again is 👁 Reveal anyway', () => {
    const { g, s, live, o, spun } = wheelTile(true, { actions: [scoreCardAction({ kind: 'addPoints', amount: 100 })] });
    // (Quieted “a tile’s wheel or dice” never silences R’s: it would put the answer up mid-spin.)
    s.goonQuiet = ['tool'];
    const r = (now?: number) => {
      const c = ctx(g, s, { live, now });
      const st = revealStep(c);
      return { st, items: asked('r', leftNow(c, st)) };
    };
    const first = r();
    expect([said(first.st), lines(first.items)]).toEqual([
      '👁 Reveal answer · N · reveals',
      [['first: Spin first (W): the question comes after.', '🎡 Spin! [W] ⏎ · close']],
    ]);
    const ck: Check = { ...open(first.st, first.items), openedBy: 'r' };
    expect([anywayLabel(ck), inside({ key: 'r' }, ck, after), goOnDecision('r', first.st, first.items, true, false)]).toEqual([
      '👁 Reveal anyway',
      { do: 'anyway' },
      'hold',
    ]);
    first.items[0].quick[0].run();
    expect(did).toEqual(['spin']);
    const at = spun();
    expect(lines(r(at - 2).items)).toEqual([['first: Still spinning: wait for it to land.']]);
    // Landed: Show question ▶, once its score effect is given or skipped (its box says).
    const landed = r(at).items;
    expect([lines(landed), landed[0].quick[0].why, enterQuick(landed)]).toEqual([
      [['first: Close the wheel first (Esc): the question’s next.', 'Show question ▶ ⏎ · close']],
      'Give or skip its score effect first, in the wheel’s box',
      null,
    ]);
    o.cardsDone = { [scoreCards(o, at)[0].key]: true };
    const free = r(at).items;
    expect([free[0].quick[0].why, enterQuick(free)?.label]).toEqual([undefined, 'Show question ▶']);
    free[0].quick[0].run();
    expect(did).toEqual(['spin', 'closetool']);
    // Its question up, or a plain clue: R never asks.
    const plain = setup();
    openClue(plain.s, REF, plain.g);
    const pc = ctx(plain.g, plain.s);
    expect(asked('r', leftNow(pc, revealStep(pc)))).toEqual([]);
  });

  it('R with the scores (S) over the tile’s wheel asks too: each fix puts the scores away first', () => {
    const { g, s, live, o, spun } = wheelTile(true, { actions: [scoreCardAction({ kind: 'addPoints', amount: 100 })] });
    toggleScoreboard(live);
    const r = (now?: number) => asked('r', leftNow(ctx(g, s, { live, now }), revealStep(ctx(g, s, { live, now }))));
    const first = r();
    expect(lines(first)).toEqual([['first: Spin first (W): the question comes after.', '🎡 Spin! [W] ⏎ · close']]);
    expect(goOnDecision('r', revealStep(ctx(g, s, { live })), first, true, false)).toBe('hold');
    first[0].quick[0].run();
    expect(did).toEqual(['closetool', 'spin']);
    // (Spun, then the scores over it again.)
    toggleScoreboard(live);
    const at = spun();
    toggleScoreboard(live);
    expect(lines(r(at - 2))).toEqual([['first: Still spinning: wait for it to land.']]);
    o.cardsDone = { [scoreCards(o, at)[0].key]: true };
    did = [];
    const landed = r(at);
    expect(enterQuick(landed)?.label).toBe('Show question ▶');
    landed[0].quick[0].run();
    expect(did).toEqual(['closetool', 'closetool']);
  });

  it('a steal, a swap or nobody to give it to: Choose in the box (⏎ puts the keys on it); its tile has no question: ▶ board', () => {
    const { g, s, live, o, spun } = wheelTile(false, { actions: [scoreCardAction({ kind: 'steal', amount: 50 })] });
    const at = spun();
    const c = ctx(g, s, { live, now: at });
    const st = mainStep(c)!;
    const items = leftNow(c, st);
    const key = scoreCards(o, at)[0].key;
    expect(lines(items)).toEqual([['loss: The wheel’s “Steal $50” for Ann isn’t given yet: choose who in the wheel’s box.', 'Choose in the box ⏎ · close']]);
    expect([anywayLabel(open(st, items)), items[0].focus]).toEqual(['▦ Done without it', `.play .panel [data-score-card="${key}"] button:not(:disabled)`]);
    items[0].quick[0].run();
    expect(did).toEqual([`focus ${items[0].focus}`]);
    // A plain one with nobody chosen (no picker): the same.
    const plain = wheelTile(true, { actions: [scoreCardAction({ kind: 'addPoints', amount: 100 })] });
    delete plain.s.currentPickerId;
    const pc = ctx(plain.g, plain.s, { live: plain.live, now: plain.spun() });
    expect(lines(leftNow(pc, mainStep(pc)!))[0]).toEqual([
      'loss: The wheel’s “+$100” isn’t given yet: choose who in the wheel’s box.',
      'Choose in the box ⏎ · close',
    ]);
    // Chosen in the box: one click gives it.
    draftPick(plain.live, plain.g, plain.s, scoreCards(plain.o, pc.now)[0], 'c');
    expect(leftNow(pc, mainStep(pc)!)[0].quick[0].label).toBe('✔ Give Cat +$100 ▶ question');
  });

  it('a tool from the tools row, the scores, a sheet, a roll-off: Next ▶ only puts it away, and never asks about spinning', () => {
    const { g, s } = setup();
    const live = newLive();
    const w = newWheel('Bonus', ['A', 'B']);
    for (const seg of w.segments) seg.actions = [scoreCardAction({ kind: 'addPoints', amount: -50 })];
    g.wheels = [w];
    openWheel(live, s, w);
    const c = ctx(g, s, { live });
    const st = mainStep(c)!;
    expect([said(st), st.id, st.tool]).toEqual(['Next ▶ · N', 'tool', undefined]);
    expect(leftNow(c, st)).toEqual([]);
    s.currentPickerId = 'b';
    spinWheel(live, s, g);
    const o = live.overlay!;
    const at = o.kind === 'wheel' ? o.spin!.startedAt + o.spin!.duration + 1 : 0;
    expect(mainStep(ctx(g, s, { live, now: at - 2 }))!.busy).toBe('Still spinning: wait for it to land');
    const left = leftNow(ctx(g, s, { live, now: at }), st);
    expect(lines(left)).toEqual([['loss: The wheel’s “−$50” for Bob isn’t given yet.', '✔ Give Bob −$50 and put it away ⏎ · go']]);
    expect(anywayLabel(open(st, left))).toBe('Next ▶ without it');
    // The scores over it: Next ▶ puts them away (the wheel comes back). A sheet: the same.
    toggleScoreboard(live);
    expect([said(mainStep(ctx(g, s, { live, now: at }))), leftNow(ctx(g, s, { live, now: at }), st)]).toEqual(['Next ▶ · N', []]);
    live.overlay = { kind: 'sheet', nonce: 'x', playerId: 'a' };
    expect(said(mainStep(ctx(g, s, { live })))).toBe('Next ▶ · N');
    // Dice from the tools row, not rolled: nothing to ask. A shop has its ✕ Close shop: no blue button.
    openDice(live, quickDice(6, 1, 'd6'));
    expect([said(mainStep(ctx(g, s, { live }))), leftNow(ctx(g, s, { live }), st)]).toEqual(['Next ▶ · N', []]);
    // (The teach line's Esc names what's up: the dice, not "the wheel".)
    expect(teachLine(open(mainStep(ctx(g, s, { live }))!, []))).toBe('Next time: Esc on the dice goes on without asking');
    live.overlay = { kind: 'shop', nonce: 'y', shopId: 'z' };
    expect(mainStep(ctx(g, s, { live }))).toBeNull();
  });

  it('a question pop-up: 👁 Reveal answer (never asks), then Next ▶; asks when Ann is picked with no points for it', () => {
    const { g, s } = setup();
    s.phase = 'rpg';
    const live = newLive();
    s.asked = {
      id: 'p',
      at: 1000,
      round: s.currentRound,
      from: 'Riddle cat',
      q: { questionSlide: board(g).categories[0].clues[1].questionSlide, answerSlide: board(g).categories[0].clues[1].answerSlide },
      revealed: false,
      value: 200,
    };
    // (Two question slides: the next one first.)
    s.asked.q.extraSlides = [{ id: 'x', ...textSlide('Hint') }];
    const paged = mainStep(ctx(g, s, { live, selected: ['a'] }))!;
    expect([said(paged), paged.id]).toEqual(['Next slide ▶ · N', 'slide']);
    s.asked.slide = 1;
    const reveal = mainStep(ctx(g, s, { live, selected: ['a'] }))!;
    expect([said(reveal), reveal.id, leftNow(ctx(g, s, { live, selected: ['a'] }), reveal)]).toEqual(['👁 Reveal answer · N · reveals', 'popreveal', []]);
    reveal.run();
    expect(did).toEqual(['revealpopup']);
    s.asked.revealed = true;
    const c = ctx(g, s, { live, selected: ['a'], amount: 200 });
    const next = mainStep(c)!;
    const items = leftNow(c, next);
    expect([said(next), lines(items)]).toEqual([
      'Next ▶ · N',
      [['loss: Ann is picked and has no points for this question.', '✔ Right Ann $200 and close it ⏎ · go', '✘ Wrong Ann −$200 and close it [⇧⏎] · go']],
    ]);
    // (Another amount than its worth: ＋ Give / − Take, on top.)
    const other = ctx(g, s, { live, selected: ['a'], amount: 300 });
    expect(lines(leftNow(other, mainStep(other)!))).toEqual([
      ['loss: Ann is picked and has no points for this question.', '＋ Give Ann $300 and close it ⏎ · go', '− Take Ann $300 and close it [⇧⏎] · go'],
    ]);
    expect([anywayLabel(open(next, items)), teachLine(open(next, items))]).toEqual([
      'Next anyway: no points',
      'Next time: Esc on the question goes on without asking · Shift+click on the blue button skips this',
    ]);
    items[0].quick[1].run();
    expect(did).toEqual(['revealpopup', '-200 a verdict']);
    // Points given since it came up: nothing left. Nobody picked, or a sign with no answer: nothing either.
    s.scoreLog.push({ id: 'e', playerId: 'a', delta: 200, reason: 'x', ts: 2000 });
    expect(leftNow(c, next)).toEqual([]);
    expect(leftNow(ctx(g, s, { live, selected: ['b', 'c'], amount: 200 }), next)[0].quick.map((q) => `${q.line}: ${q.label}`)).toEqual([
      'Bob: ＋ Give $200',
      'Bob: − Take',
      'Cat: ＋ Give $200',
      'Cat: − Take',
    ]);
    // A plain pop-up slide over it (a sign, no answer): its own Next ▶ puts it away, with nothing to ask; the question
    // is there again after it.
    live.overlay = { kind: 'popup', nonce: 'q', slide: board(g).categories[0].clues[1].questionSlide };
    expect([said(mainStep(ctx(g, s, { live, selected: ['b'] }))), leftNow(ctx(g, s, { live, selected: ['b'] }), next)]).toEqual(['Next ▶ · N', []]);
    expect(teachLine(open(mainStep(ctx(g, s, { live }))!, []))).toBe('Next time: Esc on the pop-up goes on without asking');
    // Another round's question is put away: nothing up.
    live.overlay = null;
    s.asked.round = s.currentRound + 1;
    expect(mainStep(ctx(g, s, { live }))).toBeNull();
  });

  it('a Daily Double’s typed values: who picked it, the wager, the max, a phone’s on its way (never its amount)', () => {
    const { g, s } = setup();
    board(g).categories[0].clues[1].type = 'dailyDouble';
    openClue(s, REF, g);
    s.dd!.playerId = undefined;
    expect(ddWaits(ctx(g, s))).toEqual({ say: 'Who picked it? Click their name (the keys stay in the Wager box)', at: 'names' });
    s.dd!.playerId = 'a';
    // Up to their score, or $2,000 if they have less (not the round's top value).
    expect(ddWaits(ctx(g, s))).toEqual({ say: 'Type a wager (Ann can wager up to $2,000), or True Daily Double', at: 'wager' });
    expect(ddWaits(ctx(g, s, { ddPhone: true }))!.say).toBe('Waiting on Ann’s phone: type their wager here if it doesn’t come');
    s.dd!.draft = -5;
    expect(ddWaits(ctx(g, s))!.say).toBe('A wager can’t be below 0: type 0 or more');
    s.dd!.draft = 5000;
    expect([ddWaits(ctx(g, s, { wagerLimitsOff: true })), ddWaits(ctx(g, s))!.say]).toEqual([
      null,
      'Over Ann’s max ($2,000): type less, or tick Ignore the limit',
    ]);
    s.dd!.draft = 2000;
    expect(ddWaits(ctx(g, s))).toBeNull();
    // Over $2,000: up to their whole score.
    applyScore(s, g, ['a'], 3500, 'x');
    expect(ddWaits(ctx(g, s))).toBeNull();
    s.dd!.draft = 3501;
    expect(ddWaits(ctx(g, s))!.say).toBe('Over Ann’s max ($3,500): type less, or tick Ignore the limit');
    s.dd!.draft = 5000;
    // A phone's wager in: the words never say it.
    s.dd!.draftFrom = 'phone';
    expect(JSON.stringify(ddWaits(ctx(g, s, { wagerLimitsOff: false })))).not.toContain('5,000');
    s.dd!.draft = 400;
    expect(ddWaits(ctx(g, s, { wagerLimitsOff: false }))).toBeNull();
  });
});

describe('the Final, the tiebreaker and the end screen (3.4 I, J, K)', () => {
  const FIN: FinalNow = { teams: false, wagerPhones: [], clock: null };
  /** Into the Final (everyone plays it), at `step`: the wagers in (Ann $100, Bob $50, Cat $0) past the wagers. */
  function final(step: NonNullable<Session['finalStep']> = 'wagers') {
    const { g, s } = setup();
    goToRound(s, g, 1);
    s.intro = null;
    const f = s.final!;
    if (step !== 'wagers') Object.assign(f.wagers, { a: 100, b: 50, c: 0 });
    s.finalStep = step;
    if (step === 'reveal') f.current = f.order[0];
    return { g, s, f };
  }

  it('the Final’s blue button: Show question ▶ (Enter is Next), its slides, 👁 Reveal answer (a clue’s name), Start player reveals ▶, from FLOW only', () => {
    const { g, s, f } = final();
    const c = () => ctx(g, s, { final: FIN });
    expect([said(mainStep(c())), mainStep(c())!.id]).toEqual(['Show question ▶ · N · enterIsNext', 'finalshow']);
    // Nobody plays it: on past it.
    f.players = [];
    expect(said(mainStep(c()))).toBe('🏆 Results ▶ · N');
    expect(mainStep(c())!.verb).toMatchObject({ label: onVerb(g, s.currentRound).label });
    f.players = ['a', 'b', 'c'];
    s.finalStep = 'question';
    const fr = g.rounds[1] as FinalRound;
    fr.extraSlides = [{ ...fr.questionSlide, id: 'q2' }];
    expect(said(mainStep(c()))).toBe('Next slide ▶ · N');
    s.slide = 1;
    const reveal = mainStep(c())!;
    expect([said(reveal), reveal.id, reveal.flow]).toEqual(['👁 Reveal answer · N · reveals', 'finalreveal', 'reveal']);
    s.finalStep = 'answer';
    expect(said(mainStep(c()))).toBe('Start player reveals ▶ · N');
    expect(said(mainStep(ctx(g, s, { final: { ...FIN, teams: true } })))).toBe('Start team reveals ▶ · N');
    expect(leftNow(c(), mainStep(c())!)).toEqual([]);
    mainStep(c())!.run();
    expect(did).toEqual(['finalon']);
    const flow = new Set<string>([...Object.values(FLOW).flatMap((v) => (typeof v === 'function' ? [] : [v.label])), FLOW.nextPlayer('player').label]);
    for (const st of ['wagers', 'question', 'reveal'] as const) {
      s.finalStep = st;
      expect(flow.has(mainStep(c())!.verb.label), st).toBe(true);
    }
  });

  it('a 💰 Everyone wagers tile: the Final’s steps, ▦ Done ▶ board last, and never the word Final nor the next round’s name', () => {
    const { game: g, session: s } = wagerShow();
    s.intro = null;
    openWagerTile(s, g, WAGER_REF);
    const c = (over: Partial<GoCtx> = {}) => ctx(g, s, { final: FIN, ...over });
    const f = s.final!;
    f.wagers = { a: 100, b: 50, c: 0 };
    const seen: (string | null)[] = [];
    const words: string[] = [];
    const look = () => {
      const st = mainStep(c())!;
      seen.push(`${said(st)} · ${st.id}`);
      words.push(st.verb.label, st.verb.title ?? '', ...lines(leftNow(c(), st)).flat());
    };
    // Its card not sent yet: the check calls it the tile's.
    const cards = [{ id: 'k', name: 'Card “Hint”', to: ['a'] }];
    expect(lines(leftNow(c({ cards }), mainStep(c({ cards }))!))[0][0]).toBe('first: The tile’s card “Hint” hasn’t gone to Ann yet.');
    // Nobody plays it: back to the board.
    f.players = [];
    look();
    expect(mainStep(c())!.verb.title).toBe('Nobody plays this tile: back to the board');
    f.players = ['a', 'b', 'c'];
    look();
    s.finalStep = 'question';
    look();
    s.slide = 1;
    look();
    s.finalStep = 'answer';
    look();
    s.finalStep = 'reveal';
    f.current = f.order.at(-1)!;
    f.shown = { a: true, b: true, c: true };
    f.results = Object.fromEntries(f.order.slice(0, -1).map((id) => [id, 'right' as const]));
    look();
    f.results[f.current] = 'wrong';
    look();
    expect(seen).toEqual([
      '▦ Done ▶ board · N · finalshow',
      'Show question ▶ · N · enterIsNext · finalshow',
      'Next slide ▶ · N · slide',
      '👁 Reveal answer · N · reveals · finalreveal',
      'Start player reveals ▶ · N · reveals',
      '▦ Done ▶ board · N · finish',
      '▦ Done ▶ board · N · finish',
    ]);
    expect(mainStep(c())!.verb).toEqual({ ...FLOW.done, title: 'Back to the board, the tile used' });
    for (const w of words) expect(w).not.toMatch(/Final|Results|Esc/);
    // (The Final round itself keeps its own words.)
    const real = final('reveal');
    real.f.current = real.f.order.at(-1)!;
    real.f.shown = real.f.results = Object.fromEntries(real.f.order.map((id) => [id, 'right'])) as never;
    expect(said(mainStep(ctx(real.g, real.s, { final: FIN })))).toBe('🏆 Results ▶ · N');
  });

  it('the wagers are typed: the keys go to the first box to fill, never a check; with them in, a 🤫 card not sent asks first', () => {
    const { g, s, f } = final();
    f.wagers = { a: 100 };
    const c = (over: Partial<GoCtx> = {}) => ctx(g, s, { final: { ...FIN, wagerPhones: ['b'] }, ...over });
    const cards = [{ id: 'k', name: 'Card “Hint”', to: ['a'] }];
    // (The box's first line, right under the status line, names whose: the status line says only what to do. With the
    // controls hidden, a toast and no box: it names them.)
    const hid = (over: Partial<GoCtx> = {}) => c({ controlsHidden: true, ...over });
    expect(finalWaits(c())).toEqual({
      say: 'Type their wagers in the boxes below, or untick them to sit out',
      at: '.play .panel input[data-wager="b"]',
      row: '.play .panel .wrow[data-player="b"]',
    });
    expect(finalWaits(hid())!.say).toBe('Waiting on Bob’s phone & Cat: type their wagers, or untick them to sit out');
    // (The blue button is never greyed, and no check opens while a wager is missing, a card or not.)
    const st = mainStep(c({ cards }))!;
    expect([st.busy, leftNow(c({ cards }), st)]).toEqual([undefined, []]);
    f.phonesLocked = true;
    expect(finalWaits(hid())!.say).toBe('Waiting on Bob & Cat: type their wagers, or untick them to sit out');
    f.wagers = { a: 100, b: 50 };
    expect([finalWaits(c())!.say, finalWaits(hid())!.say]).toEqual([
      'Type their wager in the box below, or untick them to sit out',
      'Waiting on Cat: type their wager, or untick them to sit out',
    ]);
    f.wagers = { a: 100, b: 50, c: 2.5 };
    expect([finalWaits(c())!.say, finalWaits(hid())!.say]).toEqual([
      'Type a whole number, 0 or more',
      'Not a whole number: Cat (type a whole number, 0 or more)',
    ]);
    applyScore(s, g, ['a'], 300, 'x');
    f.wagers = { a: 5000, b: 0, c: 0 };
    expect([finalWaits(c({ wagerLimitsOff: true })), finalWaits(c())!.say, finalWaits(hid())!.say]).toEqual([
      null,
      'Type less, or tick Ignore the limit',
      'Over Ann’s max ($2,000): type less, or tick Ignore the limit',
    ]);
    // Cat at $0 can wager up to $2,000 too.
    f.wagers = { a: 2000, b: 0, c: 2000 };
    expect(finalWaits(c())).toBeNull();
    // All in: the Final's card not sent yet ("First:", ⏎ sends it), its name and who it's for, never its words.
    const items = leftNow(c({ cards }), st);
    expect(lines(items)).toEqual([['first: The Final’s card “Hint” hasn’t gone to Ann yet.', '📤 Send it ⏎ · close']]);
    expect([anywayLabel(open(st, items)), items[0].box, items[0].quick[0].after]).toEqual(['Show question anyway', 'card:k', 'Sent… then Show question ▶ (N)']);
  });

  it('the wager box’s first line: whose wager it waits on (a phone that can send it says so), then the blue button; names only', () => {
    const { g, s, f } = final();
    f.wagers = { a: 100 };
    expect(wagersLine(s, g, ['b'], true)).toEqual({ text: 'Waiting on Bob’s phone & Cat', ok: false });
    f.phonesLocked = true;
    expect(wagersLine(s, g, ['b'], true)!.text).toBe('Waiting on Bob & Cat');
    f.wagers = { a: 100, b: 50, c: 2.5 };
    expect(wagersLine(s, g, [], true)!.text).toBe('Not a whole number: Cat');
    applyScore(s, g, ['a'], 300, 'x');
    f.wagers = { a: 5000, b: 0, c: 0 };
    expect([wagersLine(s, g, [], false)!.text, wagersLine(s, g, [], true)]).toEqual([
      'Over the max: Ann',
      { text: '✓ All 3 wagers in: Show question ▶ (N)', ok: true },
    ]);
    expect(JSON.stringify(wagersLine(s, g, [], false))).not.toContain('5000');
    f.players = ['a'];
    expect(wagersLine(s, g, [], true)!.text).toBe('✓ The wager is in: Show question ▶ (N)');
    // Nobody playing (the box says so itself), or past the wagers: none.
    f.players = [];
    expect(wagersLine(s, g, [], true)).toBeNull();
    f.players = ['a', 'b', 'c'];
    s.finalStep = 'question';
    expect(wagersLine(s, g, [], true)).toBeNull();
  });

  it('typed answers still coming at 👁 Reveal answer: ⏱️ 10 more seconds (⇧T ⏎); R reveals anyway, never N; names and counts only', () => {
    const { g, s, f } = final('question');
    f.answers = { a: { text: 'Paris', n: 1 } };
    const c = ctx(g, s, { final: FIN, phones: ['a', 'b'], clockUp: true });
    const st = mainStep(c)!;
    const items = leftNow(c, st);
    expect(lines(items)).toEqual([['first: 1 of 2 phones answered (Bob hasn’t yet) · Cat answers out loud.', '⏱️ 10 more seconds [⇧T] ⏎ · close']]);
    expect(JSON.stringify(items)).not.toContain('Paris');
    const ck = open(st, items);
    expect([anywayLabel(ck), inside({ key: 'n' }, ck, after).do, inside({ key: 'r' }, ck, after).do, quietKinds(items), items[0].quick[0].after]).toEqual([
      '👁 Reveal anyway: the answers lock',
      'flash',
      'anyway',
      ['answers'],
      '10 more seconds… then 👁 Reveal answer (N)',
    ]);
    // In, or locked: nothing.
    f.answers.b = { text: 'Rome', n: 2 };
    expect(leftNow(c, st)).toEqual([]);
  });

  it('the clock still running at 👁 Reveal answer: ⏱️ Let it run (⏎), ⏸️ Pause the countdown (T) or 👁 Reveal anyway (R); stopped or run out, none', () => {
    const { g, s } = final('question');
    const c = (clock: FinalNow['clock'], over: Partial<GoCtx> = {}) => ctx(g, s, { final: { ...FIN, clock }, ...over });
    const st = mainStep(c(null))!;
    const items = leftNow(c({ left: 27, running: true }), st);
    expect(lines(items)).toEqual([['first: The countdown is still running (27 s left).', '⏱️ Let it run ⏎ · close', '⏸️ Pause the countdown [T] · close']]);
    const ck = open(st, items);
    expect([
      anywayLabel(ck),
      inside({ key: 'Enter' }, ck, after),
      inside({ key: 'n' }, ck, after).do,
      inside({ key: 'r' }, ck, after).do,
      inside({ key: 'Escape' }, ck, after).do,
    ]).toEqual(['👁 Reveal anyway', { do: 'quick', quick: items[0].quick[0] }, 'flash', 'anyway', 'notyet']);
    // T in it pauses the clock, as outside (Shift+T's 10 more seconds isn't offered: the answer is what's waiting).
    expect([inside({ key: 't' }, ck, after), inside({ key: 'T', shift: true }, ck, after).do]).toEqual([{ do: 'quick', quick: items[0].quick[1] }, 'ignore']);
    did.length = 0;
    items[0].quick[1].run();
    expect(did).toEqual(['clock']);
    // Paused, run out, none: at once. Stopped while the check is open: its line says so.
    for (const clock of [{ left: 27, running: false }, 'out', null] as const) expect(leftNow(c(clock), st)).toEqual([]);
    expect([doneSay(c('out'), 'clock'), doneSay(c({ left: 0, running: true }), 'clock'), doneSay(c({ left: 20, running: false }), 'clock')]).toEqual([
      'Time’s up',
      'Time’s up',
      'The countdown stopped',
    ]);
    expect(leftNow(c({ left: 0, running: true }), st)).toEqual([]);
    // Typed answers still coming: theirs only (its ⏱️ 10 more seconds is the clock's); silenced, the clock's.
    s.final!.answers = { a: { text: 'Paris', n: 1 } };
    const phones = { phones: ['a', 'b'], clockUp: true };
    expect(leftNow(c({ left: 27, running: true }, phones), st).map((i) => i.id)).toEqual(['answers']);
    // Its T pauses the clock, as in the clock's own check (⇧T is its 10 more seconds): N then shows the answer.
    const coming = leftNow(c({ left: 27, running: true }, phones), st);
    expect(lines(coming)).toEqual([
      ['first: 1 of 2 phones answered (Bob hasn’t yet) · Cat answers out loud.', '⏱️ 10 more seconds [⇧T] ⏎ · close', '⏸️ Pause the countdown [T] · close'],
    ]);
    const ack = open(st, coming);
    expect([inside({ key: 't' }, ack, after), inside({ key: 'T', shift: true }, ack, after)]).toEqual([
      { do: 'quick', quick: coming[0].quick[1] },
      { do: 'quick', quick: coming[0].quick[0] },
    ]);
    did.length = 0;
    coming[0].quick[1].run();
    expect(did).toEqual(['clock']);
    // The last answer in while it's open: its line says so (not the count from before); paused while it's open, that.
    s.final!.answers.b = { text: 'Rome', n: 2 };
    expect([doneSay(c({ left: 20, running: true }, phones), 'answers'), doneSay(c('out', phones), 'answers')]).toEqual(['All phones answered', 'Time’s up']);
    delete s.final!.answers.b;
    expect([doneSay(c({ left: 20, running: false }, phones), 'answers'), doneSay(c({ left: 20, running: true }, phones), 'answers')]).toEqual([
      'The countdown is paused',
      undefined,
    ]);
    // No clock: its ⏱️ starts one. Run out or paused: N goes on, the answers lock (asked again, its ⏱️ would only start the
    // clock over: a phone that never sends would keep the answer off screen for good). Run out while it's open: its line
    // says so.
    expect(leftNow(c(null, { phones: ['a', 'b'], clockUp: false }), st).map((i) => [i.id, i.quick[0].label])).toEqual([['answers', '⏱️ Start the countdown']]);
    for (const clock of [{ left: 12, running: false }, 'out', { left: 0, running: true }] as const) expect(leftNow(c(clock, phones), st)).toEqual([]);
    expect([doneSay(c('out', phones), 'answers'), doneSay(c({ left: 0, running: true }, phones), 'answers')]).toEqual(['Time’s up', 'Time’s up']);
    s.goonQuiet = ['answers'];
    expect(leftNow(c({ left: 27, running: true }, phones), st).map((i) => i.id)).toEqual(['clock']);
  });

  it('the reveals: Show their answer ▶, Show their wager ▶, Next player ▶; the spotlit player’s verdict is a must at Next player ▶ (✔ ⏎ or C / ✘ ⇧⏎ or X close it)', () => {
    const { g, s, f } = final('reveal');
    const [first, second, third] = f.order;
    f.answers = { [first]: { text: 'Paris', n: 1 } };
    const c = (over: Partial<GoCtx> = {}) => ctx(g, s, { final: FIN, ...over });
    expect([said(mainStep(c())), mainStep(c())!.id, leftNow(c(), mainStep(c())!)]).toEqual(['Show their answer ▶ · N', 'spot', []]);
    // Their answer up: the verdict is due, at Next player ▶. N opens the check (must: no anyway), C judges and closes it,
    // then N goes on: N, C, N.
    f.answerShown = { [first]: true };
    const st = mainStep(c())!;
    const items = leftNow(c(), st);
    const who = s.players.find((p) => p.id === first)!.name;
    expect(said(st)).toBe('Next player ▶ · N');
    expect(lines(items)).toEqual([[`first must: ${who} isn’t judged yet: judge them, then Next player ▶.`, '✔ Right ⏎ · close', '✘ Wrong [⇧⏎] · close']]);
    expect(JSON.stringify(items)).not.toMatch(/Paris|\$100|\$50/);
    const ck = open(st, items);
    expect([goOnDecision('n', st, items, false, false), goOnDecision('shift', st, items, false, false), goOnDecision('n', st, items, true, false)]).toEqual([
      'open',
      'open',
      'hold',
    ]);
    expect([inside({ key: 'Enter' }, ck, after), inside({ key: 'n' }, ck, after).do, teachLine(ck), ringOf(items)]).toEqual([
      { do: 'quick', quick: items[0].quick[0] },
      'flash',
      '',
      null,
    ]);
    // Enter / Shift+Enter press ✔ / ✘ (their caps ⏎ and ⇧⏎); C / X still press them (`also`, said in their tooltip).
    expect([items[0].enterSay, inside({ key: 'Enter', shift: true }, ck, after), items[0].quick.map((q) => q.also)]).toEqual([
      'Enter: right · Shift+Enter: wrong (C / X too)',
      { do: 'quick', quick: items[0].quick[1] },
      ['C', 'X'],
    ]);
    expect(inside({ key: 'x' }, ck, after)).toEqual({ do: 'quick', quick: items[0].quick[1] });
    const cKey = inside({ key: 'c' }, ck, after);
    expect(cKey).toMatchObject({ do: 'quick', quick: { label: '✔ Right', then: 'close' } });
    if (cKey.do === 'quick') cKey.quick.run();
    expect(did).toEqual([`judge ${first} right`]);
    f.results[first] = 'right';
    expect([said(mainStep(c())), leftNow(c(), mainStep(c())!)]).toEqual(['Next player ▶ · N', []]);
    mainStep(c())!.run();
    expect(did.at(-1)).toBe('finalnext');
    // The next one, no typed answer: Show their wager ▶; none in yet, it's typed in their row (no check).
    f.current = second;
    expect([said(mainStep(c())), leftNow(c(), mainStep(c())!)]).toEqual(['Show their wager ▶ · N', []]);
    expect(finalWaits(c())).toBeNull();
    delete f.wagers[second];
    expect(finalWaits(c())).toEqual({
      say: `${s.players.find((p) => p.id === second)!.name} has no wager yet: type it in their row (it’s never taken as 0)`,
      at: `.play .panel input[data-reveal-wager="${second}"]`,
      row: `.play .panel .pl[data-row="${second}"]`,
    });
    // Teams: Next team ▶.
    f.wagers[second] = 50;
    f.shown[second] = true;
    expect(said(mainStep(c({ final: { ...FIN, teams: true } })))).toBe('Next team ▶ · N');
    // The last one left to judge: their verdict at 🏆 Results ▶ (a round after the Final: its name).
    f.results[third] = 'wrong';
    const last = mainStep(c())!;
    expect([said(last), last.id, leftNow(c(), last)[0].text]).toEqual([
      '🏆 Results ▶ · N',
      'finish',
      `${s.players.find((p) => p.id === second)!.name} isn’t judged yet: judge them, then 🏆 Results ▶.`,
    ]);
    g.rounds.push(newSlidesRound('Outro'));
    expect(said(mainStep(c()))).toBe('Next: Outro ▶ · N');
    f.results[second] = 'right';
    expect([said(mainStep(c())), leftNow(c(), mainStep(c())!)]).toEqual(['Next: Outro ▶ · N', []]);
  });

  it('a multiple choice’s likely verdict wears the ring, in the row and in the check; in one window only once the answer is up', () => {
    const { g, s, f } = final('reveal');
    const id = f.order[0];
    Object.assign(g.rounds[1], {
      choices: [
        { id: 'x', text: 'Rome' },
        { id: 'y', text: 'Paris', right: true },
      ],
    });
    f.answers = { [id]: { text: 'Rome', n: 1, pick: 'x' } };
    expect([likelyVerdict(ctx(g, s), id), likelyVerdict(ctx(g, s, { dual: true }), id)]).toEqual([null, 'wrong']);
    f.answerShown = { [id]: true };
    const c = ctx(g, s, { final: FIN });
    const items = leftNow(c, mainStep(c)!);
    expect([ringOf(items), items[0].quick.map((q) => !!q.ring)]).toEqual(['verdict:wrong', [false, true]]);
    f.answers[id].pick = 'y';
    expect(ringOf(leftNow(c, mainStep(c)!))).toBe('verdict:right');
  });

  it('the tiebreaker: its slides, 👁 Reveal answer, then ↩ Back to results, which asks while they’re still tied (🏆 each tied player, the one picked ⏎)', () => {
    const { g, s } = setup();
    g.tiebreaker = { questionSlide: textSlide('Q'), extraSlides: [{ ...textSlide('Q2'), id: 'q2' }], answerSlide: textSlide('A') };
    applyScore(s, g, ['a', 'b'], 500, 'x');
    startTiebreaker(s);
    const c = (over: Partial<GoCtx> = {}) => ctx(g, s, { final: FIN, ...over });
    expect(said(mainStep(c()))).toBe('Next slide ▶ · N');
    s.slide = 1;
    const reveal = mainStep(c())!;
    expect([said(reveal), reveal.id, leftNow(c(), reveal)]).toEqual(['👁 Reveal answer · N · reveals', 'reveal', []]);
    // (Its row's ↩ Back to results, a skip while the blue button reveals: it asks as the blue one would.)
    expect(doneStep(c())!.id).toBe('results');
    s.tiebreakerRevealed = true;
    const back = mainStep(c())!;
    expect([said(back), back.id, back.flow]).toEqual(['↩ Back to results · N', 'results', 'done']);
    const items = leftNow(c(), back);
    expect(lines(items)).toEqual([
      ['loss: Nobody has won the tiebreaker: Ann & Bob are still tied.', '🏆 Ann won ▶ results · go', '🏆 Bob won ▶ results · go'],
    ]);
    const ck = open(back, items);
    expect([anywayLabel(ck), inside({ key: 'Enter' }, ck, after), inside({ key: 'n' }, ck, after)]).toEqual([
      '↩ Back to results, still tied',
      { do: 'flash', say: 'Who won? Click their 🏆, or press their number then Enter' },
      { do: 'anyway' },
    ]);
    // Bob picked (2): his 🏆 takes Enter.
    const bob = leftNow(c({ selected: ['b'] }), back);
    expect(lines(bob)[0]).toEqual([
      'loss: Nobody has won the tiebreaker: Ann & Bob are still tied.',
      '🏆 Ann won ▶ results · go',
      '🏆 Bob won ▶ results ⏎ · go',
    ]);
    enterQuick(bob)!.run();
    expect(did).toEqual(['tbwin b']);
    // Settled (or no longer tied): nothing left.
    Object.assign(s, { rollOffWinner: 'b', tieAmong: ['a', 'b'], tiebreakClue: true });
    expect(leftNow(c(), back)).toEqual([]);
  });

  it('the end screen has no blue button, tie or not', () => {
    const { g, s } = setup();
    applyScore(s, g, ['a', 'b'], 500, 'x');
    s.phase = 'end';
    expect(mainStep(ctx(g, s, { final: FIN }))).toBeNull();
  });
});

describe('a board game’s turn: the blue button walks it (HOST-UX-SPEC 3.2)', () => {
  /** Ann, Bob and Cat on a looped board of 12 (Start, Space 2…), playing: Ann's turn. */
  function playing(mover: 'dice' | 'step' = 'dice') {
    const { g, s } = setup();
    const round = newBoardGameRound('Board');
    if (mover === 'step') round.mover = { kind: 'step' };
    round.zones.push({ id: 'shadow', name: 'Shadow Realm', slide: { background: {}, elements: [] } });
    g.rounds.push(round);
    goToRound(s, g, g.rounds.length - 1);
    s.intro = null;
    const bs = () => s.boardgames![round.id];
    const live = newLive();
    let steps: number | null = null;
    let question: BoardNow['question'] = null;
    const board = (over: Partial<BoardNow> = {}): BoardNow => ({ editing: false, steps, noNumber: null, question, ...over });
    /** The context at `now` (default: long after anything on stream has played out). */
    const at = (over: Partial<GoCtx> = {}, b: Partial<BoardNow> = {}) => ctx(g, s, { live, now: Date.now() + 60_000, board: board(b), ...over });
    return { g, s, round, bs, live, at, setSteps: (n: number | null) => (steps = n), setQuestion: (q: BoardNow['question']) => (question = q) };
  }
  const turn = (c: GoCtx) => {
    const st = mainStep(c)!;
    return { st, items: leftNow(c, st) };
  };
  /** The blue button as the panel shows it: its words, its step's id, greyed (why), and the quiet ones beside it. */
  const blue = (st: Step | null) =>
    st && [st.verb.label, st.id, st.busy ?? '', (st.also ?? []).map((a) => a.verb.label).join(' | ')].filter((x, i) => i < 2 || x).join(' · ');

  it('not rolled: 🎲 Roll ▶ (D); rolling: greyed; rolled: ▶ Move Ann: 3; moving: greyed; played: Next turn ▶. None while editing or under the title card', () => {
    const { g, s, bs, live, at, setSteps } = playing();
    let { st, items } = turn(at());
    expect([blue(st), st.verb.title, items]).toEqual(['🎲 Roll ▶ · turnstep · ◀ Previous turn | Skip the turn', 'Roll for Ann’s move (D)', []]);
    expect(st.key).toBe('N');
    st.run();
    st.also![1].run();
    st.also![0].run();
    expect(did).toEqual(['boardroll', 'skipturn', 'prevturn']);
    // (Its Skip: the next turn without a move, in its words.)
    expect(st.also![1].verb).toEqual({ label: 'Skip the turn', title: 'The next turn without a move' });
    // Rolling: greyed, a press says so.
    rollMover(g, s, live);
    const o = live.overlay!;
    if (o.kind !== 'dice' || !o.roll) throw new Error('no roll');
    o.roll.dice[0].value = 3;
    expect(blue(mainStep(at({ now: 0 })))).toBe('🎲 Rolling… · turnstep · Still rolling: wait for it to land · ◀ Previous turn | Skip the turn');
    // Landed: ▶ Move Ann: 3 (the Steps box has it), never asking.
    setSteps(3);
    ({ st, items } = turn(at()));
    expect([blue(st), st.verb.title, items]).toEqual(['▶ Move Ann: 3 · turnstep · ◀ Previous turn | Skip the turn', 'Move Ann 3 spaces (Enter)', []]);
    did = [];
    st.run();
    expect(did).toEqual(['move 3']);
    expect(goOnDecision('n', st, items, false, false)).toBe('run');
    // A count going back.
    setSteps(-2);
    expect(blue(mainStep(at()))).toBe('⤺ Move Ann back: 2 · turnstep · ◀ Previous turn | Skip the turn');
    // Moved: on its way, greyed; then (a plain space) Next turn ▶, ✓ Ann's turn is played.
    moveNow(g, s, 3);
    live.overlay = null;
    setSteps(null);
    const hop = bs().hop!;
    expect(blue(mainStep(at({ now: hop.at })))).toBe('Moving… · turnstep · Still moving · ◀ Previous turn');
    ({ st } = turn(at()));
    expect([blue(st), st.nothing]).toEqual(['Next turn ▶ · turn · ◀ Previous turn', '✓ Ann’s turn is played']);
    expect(mainStep(at({}, { editing: true }))).toBeNull();
    s.intro = { stage: 'title', revealed: 0 };
    expect(said(mainStep(at()))).toBe('Start the round ▶ · N · enterIsNext');
  });

  it('a roll made for the player before (their turn skipped after it) isn’t the next one’s move: 🎲 Roll ▶ for them', () => {
    const { g, s, live, at } = playing();
    rollMover(g, s, live);
    const o = live.overlay!;
    if (o.kind !== 'dice' || !o.roll) throw new Error('no roll');
    o.roll.dice[0].value = 1;
    expect(o.tagged).toEqual(['a']);
    expect(blue(mainStep(at()))).toBe('▶ Move Ann: 1 · turnstep · ◀ Previous turn | Skip the turn');
    // Skip the turn: Bob's turn, Ann's roll still up.
    turnNow(g, s, 1);
    expect(blue(mainStep(at()))).toBe('🎲 Roll ▶ · turnstep · ◀ Previous turn | Skip the turn');
    // Back to Ann: her roll is hers again.
    turnNow(g, s, -1);
    expect(blue(mainStep(at()))).toBe('▶ Move Ann: 1 · turnstep · ◀ Previous turn | Skip the turn');
    // A roll for nobody in particular is whoever's turn it is.
    o.tagged = undefined;
    turnNow(g, s, 1);
    expect(blue(mainStep(at()))).toBe('▶ Move Bob: 1 · turnstep · ◀ Previous turn | Skip the turn');
  });

  it('a wheel: 🎡 Spin ▶; a slice with no number, off the board or in a zone, nowhere to go: Next turn ▶ at once', () => {
    const { g, s, round, at, setSteps } = playing();
    const w = newWheel('Move');
    g.wheels.push(w);
    round.mover = { kind: 'wheel', wheel: w.id };
    expect([blue(mainStep(at())), mainStep(at())!.verb.title]).toEqual(['🎡 Spin ▶ · turnstep · ◀ Previous turn | Skip the turn', 'Spin for Ann’s move (D)']);
    expect(blue(mainStep(at({}, { noNumber: 'Lose a turn' })))).toBe('Next turn ▶ · turn · ◀ Previous turn');
    round.mover = { kind: 'dice', dice: 'd6' };
    sendNow(g, s, ['a'], { zone: 'shadow' });
    setSteps(4);
    expect(blue(mainStep(at()))).toBe('Next turn ▶ · turn · ◀ Previous turn');
    setSteps(null);
    sendNow(g, s, ['a'], { space: round.spaces[0].id });
    round.spaces[0].next = [];
    expect(blue(mainStep(at()))).toBe('Next turn ▶ · turn · ◀ Previous turn');
  });

  it('a one-space board: ▶ Move Ann: 1 to the one way on; several ways or a fork: Pick the way, greyed, saying how', () => {
    const { g, s, round, at } = playing('step');
    let st = mainStep(at())!;
    expect([blue(st), st.verb.title]).toEqual(['▶ Move Ann: 1 · turnstep · ◀ Previous turn | Skip the turn', 'Move Ann 1 space (Enter)']);
    st.run();
    expect(did).toEqual([`move 1 ${round.spaces[1].id}`]);
    round.spaces[0].next.push(round.spaces[5].id);
    expect(blue(mainStep(at()))).toBe(`Pick the way · turnstep · ${PICK_WAY} · ◀ Previous turn | Skip the turn`);
    expect(PICK_WAY).toBe('Pick the way: an arrow key, its button, or its space on the stage');
    // A dice board's fork: the same.
    round.mover = { kind: 'dice', dice: 'd6' };
    round.spaces[2].next.push(round.spaces[7].id);
    round.spaces[0].next = [round.spaces[1].id];
    moveNow(g, s, 5);
    st = mainStep(at())!;
    expect([blue(st), leftNow(at(), st)]).toEqual([`Pick the way · turnstep · ${PICK_WAY} · ◀ Previous turn | Skip the turn`, []]);
  });

  it('a fork after passing Start: Skip the turn says Start’s actions didn’t run (nothing passed owing: a bare skip)', () => {
    const { g, s, round, at } = playing();
    const start = round.spaces[0];
    expect(start.name).toBe('Start');
    // A fork at Space 2: on to Space 3, or to Space 7.
    round.spaces[1].next.push(round.spaces[6].id);
    sendNow(g, s, ['a'], { space: round.spaces[10].id });
    moveNow(g, s, 4);
    let st = mainStep(at())!;
    expect(blue(st)).toBe(`Pick the way · turnstep · ${PICK_WAY} · ◀ Previous turn | Skip the turn`);
    st.also![1].run();
    expect(did).toEqual(['skipturn']);
    undoAction(s, g);
    start.onPass = [{ id: 'p', do: 'score', amount: 100, who: 'ask' }];
    moveNow(g, s, 4);
    st = mainStep(at())!;
    expect(blue(st)).toBe(`Pick the way · turnstep · ${PICK_WAY} · ◀ Previous turn | Skip the turn`);
    expect(st.also![1].verb).toEqual({ label: 'Skip the turn', title: 'The next turn without running Start’s actions' });
    did = [];
    st.also![1].run();
    expect(did).toEqual(['skipturn Start’s actions didn’t run']);
  });

  it('landed, owing only instant things: ▶ Coin: +$100, Skip next turn ▶ next turn, one press; Skip Coin beside it', () => {
    const { g, s, round, bs, at, live } = playing();
    const coin = Object.assign(round.spaces[3], { name: 'Coin' });
    coin.onLand = [
      { id: '1', do: 'score', amount: 100, who: 'ask' },
      { id: '2', do: 'skip', who: 'ask' },
      { id: '3', do: 'note', text: 'Ask them a riddle' },
    ];
    moveNow(g, s, 3);
    let { st, items } = turn(at());
    expect([blue(st), st.verb.title, items]).toEqual([
      '▶ Coin: +$100, Skip next turn ▶ next turn · turn · ◀ Previous turn | Skip Coin',
      'Run what Coin does, then the next player’s turn',
      [],
    ]);
    st.run();
    expect(did).toEqual(['landing next']);
    const skip = st.also![1];
    expect(skip.verb).toEqual({ label: 'Skip Coin', title: 'The next turn without running Coin’s actions' });
    did = [];
    skip.run();
    expect(did).toEqual(['skipturn Coin’s actions didn’t run']);
    // Over 40 characters: its count.
    coin.onLand = [
      { id: '1', do: 'score', amount: 100, who: 'all' },
      { id: '2', do: 'skip', who: 'ask' },
      { id: '4', do: 'again', who: 'ask' },
    ];
    expect(mainStep(at())!.verb.label).toBe('▶ Coin: its 3 actions ▶ next turn');
    // Run (as boardOwed runs it): nothing's owed, Next turn ▶; an Undo brings it back.
    runSpace(g, s, live, coin, ['a']);
    expect(blue(mainStep(at()))).toBe('Next turn ▶ · turn · ◀ Previous turn');
    undoAction(s, g);
    expect(mainStep(at())!.verb.label).toBe('▶ Coin: its 3 actions ▶ next turn');
    // One window: a secret space not shown yet is “?”, its actions unnamed; with the audience window, by name.
    Object.assign(coin, { secret: true });
    coin.onLand = [{ id: '1', do: 'score', amount: 100, who: 'ask' }];
    st = mainStep(at())!;
    expect([blue(st), st.verb.title]).toEqual([
      '▶ ?: its actions ▶ next turn · turn · ◀ Previous turn | Skip the space',
      'Run what the space does, then the next player’s turn',
    ]);
    did = [];
    st.also![1].run();
    expect(did).toEqual(['skipturn A space’s actions didn’t run']);
    expect(mainStep(at({ dual: true }))!.verb.label).toBe('▶ Coin: +$100 ▶ next turn');
    expect(bs().last?.landed).toBe(coin.id);
  });

  it('a list with a ↔ Move ±N doesn’t say “▶ next turn”: its press moves them on, and where they land is owed next', () => {
    const { g, s, round, at } = playing();
    const pit = Object.assign(round.spaces[3], { name: 'Pit' });
    pit.onLand = [{ id: '1', do: 'steps', steps: -3, who: 'party' }];
    moveNow(g, s, 3);
    const st = mainStep(at())!;
    expect([st.verb.label, st.verb.title]).toEqual(['▶ Pit: Back 3 spaces', 'Run what Pit does']);
    did = [];
    st.run();
    expect(did).toEqual(['landing']);
  });

  it('a 🔒 token is “a token” in one window, on the blue button as everywhere it says', () => {
    const { g, s, round, at } = playing();
    g.statFields = [{ ...newStatField('Gold'), id: 'gold', audience: 'hidden' }];
    const coin = Object.assign(round.spaces[3], { name: 'Coin' });
    coin.onLand = [{ id: '1', do: 'stat', field: 'gold', op: 'add', amount: 2, who: 'ask' }];
    moveNow(g, s, 3);
    expect(mainStep(at())!.verb.label).toBe('▶ Coin: a token changed ▶ next turn');
    expect(mainStep(at({ dual: true }))!.verb.label).toBe('▶ Coin: Gold +2 ▶ next turn');
  });

  it('what a move passed is owed too: one space by its name; several, “what Ann owes”; Skip them', () => {
    const { g, s, round, bs, at, live } = playing();
    const start = Object.assign(round.spaces[1], { name: 'Bonus' });
    start.onPass = [{ id: 'p', do: 'score', amount: 200, who: 'ask' }];
    const coin = Object.assign(round.spaces[3], { name: 'Coin' });
    moveNow(g, s, 2);
    expect(blue(mainStep(at()))).toBe('▶ Bonus: +$200 ▶ next turn · turn · ◀ Previous turn | Skip Bonus');
    runSpace(g, s, live, start, ['a'], 'onPass');
    expect(mainStep(at())!.verb.label).toBe('Next turn ▶');
    coin.onLand = [{ id: 'c', do: 'score', amount: 100, who: 'ask' }];
    bs().positions.a = { space: round.spaces[0].id };
    bs().last = undefined;
    moveNow(g, s, 3);
    let st = mainStep(at())!;
    expect([blue(st), st.verb.title]).toEqual([
      '▶ Run what Ann owes (2) ▶ next turn · turn · ◀ Previous turn | Skip them',
      'Run what Ann owes, then the next player’s turn',
    ]);
    st.also![1].run();
    expect(did).toEqual(['skipturn Bonus’s and Coin’s actions didn’t run']);
    // Something waiting for the host among them: ▶ Start what Ann owes, never the next turn with it.
    coin.onLand = [{ id: 'w', do: 'wheel', wheel: 'x' }];
    st = mainStep(at())!;
    expect([blue(st), st.verb.title]).toEqual(['▶ Start what Ann owes (2) · turnstep · ◀ Previous turn | Skip them', 'Run what Ann owes']);
    // A move back passes nothing.
    bs().last = { ...bs().last!, back: true };
    coin.onLand = [];
    expect(mainStep(at())!.verb.label).toBe('Next turn ▶');
  });

  it('something that waits for the host (a roll, a question, a wheel, a card, a points card, for the players picked): ▶ Start Coin, no next turn', () => {
    const { g, s, round, bs, at } = playing();
    const sp = Object.assign(round.spaces[2], { name: 'Lucky' });
    const land = (onLand: NonNullable<typeof sp.onLand>) => {
      sp.onLand = onLand;
      bs().positions.a = { space: round.spaces[0].id };
      bs().last = undefined;
      moveNow(g, s, 2);
      return mainStep(at())!;
    };
    for (const list of [
      [
        { id: 'd', do: 'dice', dice: '1d6' },
        { id: 'w', do: 'score', amount: 200, who: 'ask' },
      ],
      [{ id: 'q', do: 'question', question: textSlide('Q'), answer: textSlide('A'), value: 200 }],
      [{ id: 'w', do: 'wheel', wheel: 'x' }],
      [{ id: 'k', do: 'card', slide: textSlide('Tip') }],
      [{ id: 's', do: 'score', amount: 0, card: true, effect: { kind: 'steal', amount: 200 } }],
    ] as NonNullable<typeof sp.onLand>[]) {
      const st = land(list);
      expect([blue(st), st.verb.title, leftNow(at(), st)], list[0].do).toEqual([
        '▶ Start Lucky · turnstep · ◀ Previous turn | Skip Lucky',
        'Run what Lucky does',
        [],
      ]);
      did = [];
      st.run();
      expect(did).toEqual(['landing']);
    }
    // For the players picked, with nobody picked: greyed, saying to pick first; with Bob picked, it runs.
    const st = land([{ id: 's', do: 'score', amount: 50, who: 'selected' }]);
    expect([blue(st), blue(mainStep(at({ selected: ['b'] })))]).toEqual([
      '▶ Start Lucky · turnstep · Pick who it’s for first (1–9) · ◀ Previous turn | Skip Lucky',
      '▶ Start Lucky · turnstep · ◀ Previous turn | Skip Lucky',
    ]);
    // (A secret one, one window: ▶ Start the space.)
    Object.assign(sp, { secret: true });
    expect(land([{ id: 'w', do: 'wheel', wheel: 'x' }]).verb.label).toBe('▶ Start the space');
  });

  it('every way of running the landing counts: its row’s button, its card’s, ▶ Run all, the stage’s menu', () => {
    const { g, s, round, at, live } = playing();
    const sp = round.spaces[2];
    sp.onLand = [{ id: '1', do: 'score', amount: 100, who: 'ask' }];
    moveNow(g, s, 2);
    expect(mainStep(at())!.verb.label).toBe('▶ Space 3: +$100 ▶ next turn');
    runLanding(g, s, sp, () => applyScore(s, g, ['a'], 100, 'Space 3: +$100'));
    expect(mainStep(at())!.verb.label).toBe('Next turn ▶');
    undo(s);
    expect(mainStep(at())!.verb.label).toBe('▶ Space 3: +$100 ▶ next turn');
    runSpace(g, s, live, sp, ['a']);
    expect(mainStep(at())!.verb.label).toBe('Next turn ▶');
  });

  it('the check before Next turn ▶ asks no more about the roll, the move, the way or the landing; a score card, a question and 🏅 Rank still', () => {
    const { g, s, round, live, at, setQuestion } = playing();
    // (Nothing at all for the turn's own steps: the button is those steps.)
    expect(turn(at()).items).toEqual([]);
    // A landing's 💯 score card waiting under the turn box: Next turn ▶ asks, with Confirm and Skip.
    const thief = Object.assign(round.spaces[2], { name: 'Thief' });
    thief.onLand = [{ id: 'steal', do: 'score', amount: 0, card: true, effect: { kind: 'steal', amount: 200 } }];
    scoreWaits.list = [];
    moveNow(g, s, 2);
    runSpace(g, s, live, thief, ['a'], 'onLand', true);
    const waits = (dual = false): GoCtx['landScores'] =>
      scoresAt(s, 'land').map((o) => ({
        key: o.key,
        from: !dual && o.quiet ? o.quiet : o.reason,
        action: o.action,
        targets: o.targets,
        ...scoreNow(s, o),
        confirm: () => void confirmScore(g, s, o.key),
        skip: () => skipScore(o.key),
      }));
    let { st, items } = turn(at({ landScores: waits(true) }));
    expect([st.verb.label, lines(items)]).toEqual([
      'Next turn ▶',
      [['loss: “Thief: Steal $200” for Ann isn’t confirmed yet: choose who on its card.', 'Choose on the card ⏎ · close', 'Skip it ▶ next turn · go']],
    ]);
    pickScore(scoreWaits.list[0].key, 'b', true);
    items = turn(at({ landScores: waits(true) })).items;
    expect(lines(items)[0].slice(0, 2)).toEqual(['loss: “Thief: Steal $200” for Ann isn’t confirmed yet.', '✔ Give Ann +$200 · Bob −$200 ▶ next turn ⏎ · go']);
    // One window, a secret space not shown yet: its quiet name.
    Object.assign(thief, { secret: true });
    scoreWaits.list = [];
    runSpace(g, s, live, thief, ['a'], 'onLand', true);
    items = turn(at({ landScores: waits() })).items;
    expect(items[0].text).toBe('“? (secret): Steal $200” for Ann isn’t confirmed yet: choose who on its card.');
    items[0].quick[1].run();
    expect(turn(at({ landScores: waits() })).items).toEqual([]);
    // A question worth points, put away, nobody given any.
    setQuestion({ value: 200, at: Date.now() });
    ({ st, items } = turn(at()));
    expect(lines(items)[0][0]).toBe('loss: The question is worth $200, and nobody got points.');
    // 🏅 a ranked card shown with no placements given.
    setQuestion(null);
    expect(lines(turn(at({ unranked: [{ id: 'c2', label: 'Card 2' }] })).items)).toContainEqual([
      'loss: Card 2 shown, no placements given',
      '🏅 Rank Card 2 · close',
    ]);
    // (The teach line names no D or Enter: they're the blue button's now.)
    expect(teachLine(open(st, items))).toBe('Next time: Shift+click on the blue button skips this');
  });

  it('a question worth points that came up this turn, nobody given any: ✔ Right Ann $200 ▶ next turn (several picked: a line each)', () => {
    const { g, s, round, at, setQuestion } = playing();
    const sp = Object.assign(round.spaces[2], { name: 'Quiz' });
    sp.onLand = [{ id: 'q', do: 'question', question: textSlide('Q'), answer: textSlide('A'), value: 200 }];
    moveNow(g, s, 2);
    runSpace(g, s, newLive(), sp, ['a']);
    expect(s.asked?.value).toBe(200);
    s.asked = null;
    setQuestion({ value: 200, at: Date.now() });
    let { st, items } = turn(at());
    expect(lines(items)).toEqual([
      ['loss: The question on Quiz is worth $200, and nobody got points.', '✔ Right Ann $200 ▶ next turn ⏎ · go', '✘ Wrong Ann −$200 ▶ next turn [⇧⏎] · go'],
    ]);
    expect([headingOf(items), anywayLabel(open(st, items))]).toEqual(['loss', 'Next turn anyway: no points']);
    items[0].quick[0].run();
    expect(did).toEqual(['+200 a']);
    items = turn(at({ selected: ['b', 'c'] })).items;
    expect(lines(items)[0].slice(1)).toEqual(['Bob: ＋ Give $200 · keep', 'Bob: − Take · keep', 'Cat: ＋ Give $200 · keep', 'Cat: − Take · keep']);
    applyScore(s, g, ['b'], 200, 'Quiz');
    expect(turn(at()).items).toEqual([]);
    ({ st } = turn(at()));
    expect(st.id).toBe('turn');
  });

  it('the question’s points stay the turn’s after another player is put on a space by hand: ✔ Right Ann, not Bob', () => {
    const { g, s, round, bs, at, setQuestion } = playing();
    const sp = Object.assign(round.spaces[2], { name: 'Quiz' });
    sp.onLand = [{ id: 'q', do: 'question', question: textSlide('Q'), answer: textSlide('A'), value: 200 }];
    moveNow(g, s, 2);
    runSpace(g, s, newLive(), sp, ['a']);
    s.asked = null;
    setQuestion({ value: 200, at: Date.now() });
    // A correction: Bob dragged to Space 8.
    sendNow(g, s, ['b'], { space: round.spaces[7].id });
    expect(bs().last).toMatchObject({ playerId: 'b', byHand: true });
    expect(lines(turn(at()).items)).toEqual([
      ['loss: The question is worth $200, and nobody got points.', '✔ Right Ann $200 ▶ next turn ⏎ · go', '✘ Wrong Ann −$200 ▶ next turn [⇧⏎] · go'],
    ]);
  });

  it('another player moved by a space (a Back 3 of Ann’s landing): what Bob’s landing owes comes first', () => {
    const { g, s, round, bs, at } = playing();
    const far = Object.assign(round.spaces[5], { name: 'Far' });
    far.onLand = [{ id: 'f', do: 'score', amount: 70, who: 'ask' }];
    moveNow(g, s, 1);
    movePlayer(round, bs(), 'b', 5);
    expect(mainStep(at())!.verb.label).toBe('▶ Far: +$70 ▶ next turn');
  });

  it('presses it takes: D, N, … — a plain turn is N, N, N (roll, move, next turn), never through the check', () => {
    const { g, s, live, at, setSteps } = playing();
    for (const step of [
      () => {},
      () => {
        rollMover(g, s, live);
        setSteps(4);
      },
      () => {
        moveNow(g, s, 4);
        live.overlay = null;
        setSteps(null);
      },
    ]) {
      step();
      const { st, items } = turn(at());
      expect([items, goOnDecision('n', st, items, false, false)]).toEqual([[], 'run']);
    }
    expect(mainStep(at())!.verb.label).toBe('Next turn ▶');
  });

  it('the race won: the round’s way out wears the ring, and the first press says where to click, once per win', () => {
    const { g, s, round, bs, at } = playing();
    // (Space 12 the one end: a race to it.)
    const finish = round.spaces[11];
    finish.next = [];
    expect([ringNow(at(), mainStep(at()), []), raceFirstPress(g, s, null)]).toEqual([null, null]);
    bs().positions.b = { space: finish.id };
    expect(ringNow(at(), mainStep(at()), [])).toBe('wayout');
    // (The last round: 🏆 Results ▶. A round after it: Next: <its name> ▶.)
    const first = raceFirstPress(g, s, null);
    expect(first).toEqual({ key: `${round.id}:b`, text: 'Bob has won: click 🏆 Results ▶' });
    expect(raceFirstPress(g, s, first!.key)).toBeNull();
    g.rounds.push({ ...newBoardGameRound('Encore'), id: 'r_after' });
    expect(raceFirstPress(g, s, null)?.text).toBe(`Bob has won: click ${onVerb(g, s.currentRound).label}`);
    expect(onVerb(g, s.currentRound).label).toMatch(/^Next: .+ ▶$/);
    // A box with something left keeps the ring (one at a time).
    expect(ringNow(at(), mainStep(at()), [{ id: 'x', kind: 'first', text: 'x', box: 'buzzers', quick: [] }])).toBe('buzzers');
  });

  it('the guard: a press within a second of the one that ran a step, the button changed since, only says what it is', () => {
    const step = (label: string, busy?: string) => ({ verb: { label }, busy });
    const was = { at: 10_000, label: '▶ Move Ann: 5' };
    // (Its words changed: the move landed on a space that owes.)
    expect(boardKeyAsks(was, 10_400, step('▶ Coin: Coins +2 ▶ next turn'), false)).toBe(true);
    expect(boardKeyAsks(was, 10_000 + KEY_GUARD_MS, step('▶ Coin: Coins +2 ▶ next turn'), false)).toBe(false);
    // The same words (a second press of a button that didn't change), nothing before, the check open, a greyed button.
    expect(boardKeyAsks(was, 10_400, step('▶ Move Ann: 5'), false)).toBe(false);
    expect(boardKeyAsks(null, 10_400, step('Next turn ▶'), false)).toBe(false);
    expect(boardKeyAsks(was, 10_400, step('Next turn ▶'), true)).toBe(false);
    expect(boardKeyAsks(was, 10_400, step('Moving…', 'Still moving'), false)).toBe(false);
  });

  it('a token’s ▶ Spend moved them before their roll (HOST-UX-SPEC 3.4): its landing runs alone, then 🎲 Roll ▶', () => {
    const { g, s, round, bs, at } = playing();
    round.spaces[2].onLand = [{ id: 'x', do: 'score', amount: 100, who: 'party' }];
    moveNow(g, s, 2);
    bs().last = { ...bs().last!, extra: true };
    bs().hop = undefined;
    const st = mainStep(at())!;
    expect([st.verb.label, st.id]).toEqual(['▶ Space 3: +$100', 'turnstep']);
    did = [];
    st.run();
    expect(did).toEqual(['landing']);
    runLanding(g, s, round.spaces[2], () => 'ran');
    expect(mainStep(at())!.verb.label).toBe('🎲 Roll ▶');
  });

  it('a zone with a roll (HOST-UX-SPEC 3.4): 🎲 Roll: Shadow Realm ▶ (D) for whoever is in it, once a turn; none: Next turn ▶', () => {
    const { g, s, round, at } = playing();
    const zone = round.zones[0];
    zone.actions = [
      { id: 'n1', do: 'note', text: 'Escape on 5+' },
      { id: 'r1', do: 'dice', dice: 'd6', results: [{ id: 'x', min: 5, actions: [{ id: 'g', do: 'goto', space: round.spaces[3].id }] }] },
    ];
    sendNow(g, s, ['a'], { zone: 'shadow' });
    const st = mainStep(at())!;
    expect([blue(st), st.verb.title]).toEqual(['🎲 Roll: Shadow Realm ▶ · turnstep · ◀ Previous turn | Skip the turn', 'Roll the zone’s dice for Ann (D)']);
    did = [];
    st.run();
    expect(did).toEqual(['zoneroll']);
    // Made this turn: Next turn ▶.
    expect(blue(mainStep(at({}, { zoneRolled: true })))).toBe('Next turn ▶ · turn · ◀ Previous turn');
    // A wheel: 🎡 Spin: …; no roll at all: Next turn ▶.
    const w = newWheel('Escape');
    g.wheels.push(w);
    zone.actions = [{ id: 'w1', do: 'wheel', wheel: w.id }];
    expect(mainStep(at())!.verb.label).toBe('🎡 Spin: Shadow Realm ▶');
    zone.actions = [{ id: 'n1', do: 'note', text: 'Wait it out' }];
    expect(blue(mainStep(at()))).toBe('Next turn ▶ · turn · ◀ Previous turn');
  });

  it('dice with results landed: the total’s row is the blue button (“▶ 5 or more: Send to Bonus”), greyed while they roll; no row: Next ▶', () => {
    const { round, live, at } = playing();
    round.spaces[3].name = 'Bonus';
    const roll = (total: number) => {
      openDice(live, quickDice(6, 1));
      const o = live.overlay!;
      if (o.kind !== 'dice') throw new Error('no dice');
      o.results = [
        { id: 'x', min: 5, actions: [{ id: 'g', do: 'goto', space: round.spaces[3].id }] },
        { id: 'y', min: 2, max: 2, label: 'so close', actions: [] },
      ];
      o.roll = { dice: [{ sides: 6, value: total }], total };
      o.startedAt = Date.now();
      return o;
    };
    roll(5);
    // While they roll, the button gives nothing away (in one window the panel is on stream).
    expect(blue(mainStep(at({ now: Date.now() })))).toBe('🎲 Rolling… · tool · Still rolling: wait for it to land');
    let st = mainStep(at())!;
    expect([st.verb.label, st.verb.title]).toEqual(['▶ 5 or more: Send to Bonus', 'Run this result, and the dice go']);
    did = [];
    st.run();
    expect(did).toEqual(['rollresult']);
    roll(2);
    expect(mainStep(at())!.verb.label).toBe('▶ 2: so close');
    roll(3);
    expect(blue(mainStep(at({ now: Date.now() })))).toBe('🎲 Rolling… · tool · Still rolling: wait for it to land');
    st = mainStep(at())!;
    expect(st.verb.label).toBe(FLOW.next.label);
    did = [];
    st.run();
    expect(did).toEqual(['rollresult']);
  });
});

describe('🏅 a ranked cover shown with no placements given', () => {
  it('asks before the next slide, the next round or ▦ Done ▶ board, with 🏅 Rank it as its fix', () => {
    const { g, s } = setup();
    const r = newSlidesRound();
    r.extraSlides = [{ ...r.questionSlide, id: 'b' }];
    g.rounds.unshift(r);
    s.phase = 'slides';
    s.currentRound = 0;
    const unranked = [{ id: 'c1', label: 'Scenario 4' }];
    const c = ctx(g, s, { unranked });
    const items = leftNow(c, mainStep(c)!);
    expect(lines(items)).toEqual([['loss: Scenario 4 shown, no placements given', '🏅 Rank Scenario 4 · close']]);
    expect(items[0].lost).toBe('its placement points');
    items[0].quick[0].run();
    expect(did).toEqual(['rank c1']);
    s.slide = 1;
    expect(leftNow(c, mainStep(c)!)).toHaveLength(1);
    // None left unranked: nothing to ask.
    expect(leftNow(ctx(g, s), mainStep(ctx(g, s))!)).toEqual([]);
  });
});

describe('a slice’s ↔ Move puts the tool away: a score card of the spin left is asked about first (MERGES-3-SPEC §B.5)', () => {
  function chance() {
    const { g, s } = setup();
    const w = newWheel('Chance', ['Back 3', 'Back 3 too']);
    for (const seg of w.segments)
      seg.actions = [scoreCardAction({ kind: 'addPoints', amount: 100 }), { id: `m${seg.id}`, do: 'steps', steps: -3, who: 'party' }];
    g.wheels = [w];
    g.rounds.push(newBoardGameRound('Board'));
    goToRound(s, g, g.rounds.length - 1);
    s.intro = null;
    const live = newLive();
    openWheel(live, s, w);
    spinWheel(live, s, g);
    const o = live.overlay!;
    if (o.kind !== 'wheel') throw new Error('no wheel');
    const at = o.spin!.startedAt + o.spin!.duration + 1;
    return { g, s, live, o, c: ctx(g, s, { live, now: at }), at };
  }

  it('over a wheel from a space: the check asks with the tool’s step (its card given, or “… without it”, then the move)', () => {
    const { o, c, at } = chance();
    const st = mainStep(c)!;
    expect([st.id, beforeToolGoes(c, st, '')]).toEqual(['tool', { do: 'check' }]);
    const key = scoreCards(o, at)[0].key;
    expect(asked('esc', leftNow(c, st)).map((i) => i.id)).toEqual([`score:${key}`]);
    // Given (or skipped): nothing to ask, the move goes at once.
    o.cardsDone = { [key]: true };
    expect(beforeToolGoes(c, st, '')).toEqual({ do: 'go' });
  });

  it('asked by the Move (a click, not Esc): the score card only; Esc is Not yet, N again the move without it, in its words', () => {
    const { c, at } = chance();
    const st = mainStep(c)!;
    const step: Step = { ...st, away: 'Back 3 spaces' };
    const items = asked('away', leftNow(c, st));
    expect(items.map((i) => i.id)).toEqual(asked('esc', leftNow(c, st)).map((i) => i.id));
    expect(items).toHaveLength(1);
    const ck = { step, items, at, openedBy: 'away' as const };
    expect(inside({ key: 'Escape' }, ck, at + CHECK_GUARD_MS)).toEqual({ do: 'notyet' });
    expect(inside({ key: 'Escape' }, ck, at)).toEqual({ do: 'notyet' });
    expect(inside({ key: 'n' }, ck, at + CHECK_GUARD_MS)).toEqual({ do: 'anyway' });
    expect(anywayLabel(ck)).toBe('Back 3 spaces without it');
    // Where the blue button was: the move waits for the card, not the tool's own step.
    expect(st.verb.label).not.toBe('Back 3 spaces');
    expect([spotLabel(step), spotLabel(st)]).toEqual(['Back 3 spaces', st.verb.label]);
    // (No key skips it, and Shift+click on the blue button would put the wheel away with no move.)
    expect(teachLine(ck)).toBe('');
    // (Opened by Esc, as before: Esc again goes on without it.)
    expect(inside({ key: 'Escape' }, { ...ck, step: st, openedBy: 'esc' }, at + CHECK_GUARD_MS)).toEqual({ do: 'anyway' });
  });

  it('with no tool step to ask in (a board game’s own roll): the status line says so, and a second press goes on without it', () => {
    const { o, c, at } = chance();
    const key = scoreCards(o, at)[0].key;
    expect(beforeToolGoes(c, null, '')).toEqual({ do: 'hint', left: key });
    expect(beforeToolGoes(c, null, key)).toEqual({ do: 'go' });
  });
});
