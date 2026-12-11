import { describe, expect, it } from 'vitest';
import { newGame, newImageEl, textSlide, type Action, type StatField } from './model';
import { itemHidden, putItemShown } from './hidden';
import { newStatField } from './toolset';
import { HOST_VIEWER } from './visibility';
import { newLive } from './live';
import { runAction } from './actions';
import {
  applyScore,
  attachGains,
  askedHead,
  askedSaid,
  askedPosition,
  askedReason,
  askedOnStream,
  askedSlide,
  askedSlides,
  askedUp,
  askTag,
  awardOpen,
  clueMarks,
  forViewers,
  logMark,
  logZero,
  migrateSession,
  newSession,
  offBoardTag,
  rewardFor,
  rewardText,
  score,
  startTiebreaker,
  stepAsked,
  switchPast,
  switchVerdict,
  tbTag,
} from './session';
import { redoAction, undoAction } from './toolset';
import { addClueSlide, deleteClueSlide, questionHolder } from './ops';

type Q = Extract<Action, { do: 'question' }>;
const riddle: Q = {
  id: 'q1',
  do: 'question',
  question: textSlide('What has keys but no locks?'),
  answer: textSlide('A piano'),
  value: 100,
  extraSlides: [{ id: 'x', ...textSlide('It plays music') }],
  hostNotes: 'A keyboard counts',
  cards: [{ id: 'k', to: 'picker', ...textSlide('Psst') }],
  choices: [
    { id: 'c1', text: 'A piano', right: true },
    { id: 'c2', text: 'A map' },
  ],
};

function setup() {
  const game = newGame();
  game.players = [
    { id: 'a', name: 'Ann', color: '#e6194b' },
    { id: 'b', name: 'Bob', color: '#3cb44b' },
  ];
  return { game, session: newSession(game), live: newLive(), selected: [] as string[] };
}

describe('a question pop-up (Session.asked)', () => {
  it('asking puts it up, frozen, says who asked it; a second one waits; reveal; close; another round puts it away', () => {
    const ctx = setup();
    expect(runAction(ctx, riddle, 'Riddle cat: Ask the question')).toBe('Riddle cat: Ask the question');
    const a = askedUp(ctx.session)!;
    expect(a).toMatchObject({ from: 'Riddle cat', value: 100, round: ctx.session.currentRound });
    expect(a.q.questionSlide).not.toBe(riddle.question);
    expect(askedSlides(a)).toHaveLength(2);
    expect(askedSlide(a)).toEqual(a.q.questionSlide);
    a.slide = 1;
    expect(askedSlide(a)).toEqual(a.q.extraSlides![0]);
    // What's on stream (the stage, 🤫 Send a card…'s On stage): the slide up, its answer once shown, nothing under a tool.
    expect(askedOnStream(ctx.session, null)).toEqual(a.q.extraSlides![0]);
    expect(askedOnStream(ctx.session, { kind: 'wheel' })).toBeUndefined();
    a.revealed = true;
    expect(askedOnStream(ctx.session, null)).toEqual(a.q.answerSlide);
    delete a.revealed;
    // (Editing the button now doesn't change the question up.)
    riddle.value = 5;
    expect(askedUp(ctx.session)!.value).toBe(100);
    riddle.value = 100;
    // One at a time.
    expect(runAction(ctx, riddle, 'Riddle cat: Ask the question')).toBe('A question is up: judge it, then Next ▶ or ✕ Close');
    expect(askedUp(ctx.session)!.id).toBe(a.id);
    a.revealed = true;
    ctx.session.asked = null;
    expect(askedUp(ctx.session)).toBeNull();
    runAction(ctx, riddle);
    expect(askedUp(ctx.session)!.from).toBe('Question');
    ctx.session.currentRound++;
    expect(askedUp(ctx.session)).toBeNull();
  });

  it('its 🙈 covered pictures start covered at every firing; Undo of the asking puts what was shown back', () => {
    const ctx = setup();
    const pic = { ...newImageEl('m1'), cover: { look: 'card' as const } };
    const ans = { ...newImageEl('m2'), cover: { look: 'blur' as const } };
    const q: Q = { ...riddle, cards: undefined, question: { background: {}, elements: [pic] }, answer: { background: {}, elements: [ans] } };
    runAction(ctx, q, 'Orb: Ask the question');
    // (Its copy keeps the pictures' ids: uncovering one is the record's, by id.)
    expect(ctx.session.asked!.q.questionSlide.elements[0].id).toBe(pic.id);
    expect(itemHidden(ctx.session.reveals, pic)).toBe(true);
    putItemShown(ctx.session, pic.id, true);
    putItemShown(ctx.session, ans.id, true);
    ctx.session.asked = null;
    runAction(ctx, q, 'Orb: Ask the question');
    expect(itemHidden(ctx.session.reveals, pic)).toBe(true);
    expect(itemHidden(ctx.session.reveals, ans)).toBe(true);
    undoAction(ctx.session);
    expect(itemHidden(ctx.session.reveals, pic)).toBe(false);
    expect(itemHidden(ctx.session.reveals, ans)).toBe(false);
  });

  it('says a secret space quietly, and seats whoever set it off when they answer', () => {
    const ctx = setup();
    runAction({ ...ctx, chosen: ['b'] }, { ...riddle, answers: 'trigger' }, 'Space 5: Ask the question', '? (secret): Ask the question');
    expect(askedUp(ctx.session)).toMatchObject({ from: 'Space 5', quiet: '? (secret)', who: ['b'] });
  });

  it('starts its countdown as it shows, under ⚖ Rules’ tick: its own seconds, else the game’s; 0 or the tick off: none', () => {
    const ask = (q: Partial<Q>, settings: Partial<ReturnType<typeof newGame>['settings']>, running = false) => {
      const ctx = setup();
      Object.assign(ctx.game.settings, settings);
      if (running) ctx.live.timer = { total: 45, startedAt: Date.now(), elapsed: 0, expired: false, start: 45 };
      runAction(ctx, { ...riddle, ...q }, 'Riddle cat: Ask the question');
      return ctx.live.timer?.total ?? null;
    };
    expect(ask({ timerSeconds: 20 }, { timerAutoStart: true, defaultTimerSeconds: 30 })).toBe(20);
    // (Marked as the pop-up's own: it goes with it.)
    const ctx = setup();
    runAction(ctx, { ...riddle, timerSeconds: 20 }, 'Riddle cat: Ask the question');
    expect(ctx.live.timer?.ask).toBe(askedUp(ctx.session)!.id);
    expect(ask({}, { timerAutoStart: true, defaultTimerSeconds: 30 })).toBe(30);
    expect(ask({ timerSeconds: 0 }, { timerAutoStart: true, defaultTimerSeconds: 30 })).toBeNull();
    expect(ask({}, { timerAutoStart: true, defaultTimerSeconds: null })).toBeNull();
    expect(ask({ timerSeconds: 20 }, { timerAutoStart: false, defaultTimerSeconds: 30 })).toBeNull();
    // (A clue's countdown already running under it keeps going.)
    expect(ask({ timerSeconds: 20 }, { timerAutoStart: true }, true)).toBe(45);
  });

  it('asking is one step: Ctrl+Z takes it away, Ctrl+Y puts it back', () => {
    const ctx = setup();
    runAction(ctx, riddle, 'Riddle cat: Ask the question');
    const id = ctx.session.asked!.id;
    undoAction(ctx.session);
    expect(askedUp(ctx.session)).toBeNull();
    redoAction(ctx.session);
    expect(askedUp(ctx.session)?.id).toBe(id);
  });

  it('a tool it came from goes; viewers get its slides, not its cards, notes, reward or right choice', () => {
    const ctx = setup();
    ctx.live.overlay = { kind: 'popup', nonce: 'n', slide: textSlide('Boo') };
    runAction(ctx, { ...riddle, onRight: [{ id: 'r', do: 'stat', field: 'gold', op: 'add', amount: 1 }] });
    expect(ctx.live.overlay).toBeNull();
    const seen = forViewers(ctx.session).asked!;
    expect(seen.q.questionSlide).toEqual(ctx.session.asked!.q.questionSlide);
    for (const k of ['cards', 'hostNotes', 'onRight'] as const) expect(k in seen.q).toBe(false);
    expect(seen.q.choices!.some((c) => c.right)).toBe(false);
    ctx.session.asked!.revealed = true;
    expect(forViewers(ctx.session).asked!.q.choices!.some((c) => c.right)).toBe(true);
  });

  it('a saved one that isn’t one goes on load; a good one stays', () => {
    const ctx = setup();
    runAction(ctx, riddle);
    const kept = JSON.stringify(ctx.session.asked);
    migrateSession(ctx.session, ctx.game);
    expect(JSON.stringify(ctx.session.asked)).toBe(kept);
    (ctx.session as unknown as { asked: unknown }).asked = { id: 3 };
    migrateSession(ctx.session, ctx.game);
    expect('asked' in ctx.session).toBe(false);
    // Nor one whose slides can't be drawn (the stage would fail on it): none, or more slides that aren't a list.
    (ctx.session as unknown as { asked: unknown }).asked = { id: 'x', round: 0, q: {} };
    migrateSession(ctx.session, ctx.game);
    expect('asked' in ctx.session).toBe(false);
    (ctx.session as unknown as { asked: unknown }).asked = { ...JSON.parse(kept), q: { ...JSON.parse(kept).q, extraSlides: 'oops' } };
    migrateSession(ctx.session, ctx.game);
    expect('asked' in ctx.session).toBe(false);
  });
});

describe('a question pop-up is judged like a clue (D4)', () => {
  it('its box head and its points’ words say what asked it, a secret quietly in one window', () => {
    expect(askedHead({ from: 'Riddle cat' }, false)).toBe('❓ Riddle cat: question');
    expect(askedHead({ from: 'Space 5', quiet: '? (secret)' }, false)).toBe('❓ ? (secret): question');
    // To the players (a phone's caption, a 🤫 card's 📋 copied words): the secret's quiet words, whatever the window.
    expect(askedSaid({ from: 'Trap of Doom', quiet: '? (secret)' })).toBe('? (secret)');
    expect(askedSaid({ from: 'Riddle cat' })).toBe('Riddle cat');
    expect(askedHead({ from: 'Space 5', quiet: '? (secret)' }, true)).toBe('❓ Space 5: question');
    expect(askedReason({ from: 'Riddle cat' })).toEqual({ reason: 'Riddle cat · question' });
    expect(askedReason({ from: 'Space 5', quiet: '? (secret)' })).toEqual({ reason: 'Space 5 · question', quiet: '? (secret) · question' });
  });

  it('the award row is up while it is, in any phase', () => {
    const ctx = setup();
    ctx.session.phase = 'final';
    expect(awardOpen(ctx.session)).toBe(false);
    runAction(ctx, riddle, 'Riddle cat: Ask the question');
    expect(awardOpen(ctx.session)).toBe(true);
  });

  it('its points carry its tag: marks on it, a second ✔ switches, and the 📜 Log changes ✔ / ✘ (never puts a tile back)', () => {
    const ctx = setup();
    const { game, session } = ctx;
    runAction(ctx, riddle, 'Riddle cat: Ask the question');
    const a = askedUp(session)!;
    const tag = askTag(a);
    const { reason } = askedReason(a);
    // Ann ✘ at its worth, then ✔: a switch (+100, not 0).
    const wrong = applyScore(session, game, ['a'], -100, reason, tag);
    expect(clueMarks(session, tag, a.at)).toEqual({ a: { right: false, delta: -100 } });
    const right = switchVerdict(session, game, 'a', tag, a.at, true, 100, reason)!;
    expect(right[0]).toMatchObject({ delta: 100, clueId: tag, reason: 'Riddle cat · question', switched: [wrong[0].id] });
    expect(score(session, 'a')).toBe(100);
    // (The same way again: no switch.)
    expect(switchVerdict(session, game, 'a', tag, a.at, true, 100, reason)).toBeNull();
    // Put away, the 📜 Log's Change to ✘ switches it back.
    session.asked = null;
    expect(logMark(session, right[0])).toEqual({ right: true, delta: 100 });
    expect(switchPast(session, game, right[0].id)![0]).toMatchObject({ delta: -100, clueId: tag });
    expect(score(session, 'a')).toBe(-100);
    expect(offBoardTag(tag)).toBe(true);
    expect(offBoardTag('some-tile')).toBe(false);
    expect(offBoardTag(undefined)).toBe(false);
  });

  it('a secret’s quiet words stay on its points through a change in the 📜 Log', () => {
    const ctx = setup();
    const { game, session } = ctx;
    const e = logZero(session, ['b'], 'Space 5 · question', 'ask:x', true)[0];
    e.quiet = '? (secret) · question';
    expect(switchPast(session, game, e.id)![0]).toMatchObject({ right: false, reason: 'Space 5 · question', quiet: '? (secret) · question' });
  });

  it('the tiebreaker’s tags (tb:<when>, an older save’s tb) are marks the 📜 Log changes, with no tile to put back', () => {
    const ctx = setup();
    const { game, session } = ctx;
    for (const tag of ['tb:123', 'tb']) {
      const e = logZero(session, ['a'], 'Tiebreaker', tag, true)[0];
      expect(logMark(session, e)).toEqual({ right: true, delta: 0 });
      expect(offBoardTag(tag)).toBe(true);
      expect(switchPast(session, game, e.id)![0]).toMatchObject({ clueId: tag, right: false });
    }
    // (A Final's re-judges in its own rows: no mark here.)
    const f = logZero(session, ['a'], 'Final', 'final:r1', true)[0];
    expect(logMark(session, f)).toBeUndefined();
  });
});

describe('a question pop-up has the Question’s parts (D5)', () => {
  it('N steps through its question slides until its answer is up, Shift+N back; one slide has no position', () => {
    const ctx = setup();
    runAction(ctx, riddle);
    const a = askedUp(ctx.session)!;
    expect(askedPosition(a)).toEqual({ at: 1, of: 2 });
    expect(stepAsked(a, -1)).toBe(false);
    expect(stepAsked(a, 1)).toBe(true);
    expect([a.slide, askedPosition(a)]).toEqual([1, { at: 2, of: 2 }]);
    expect(stepAsked(a, 1)).toBe(false);
    expect(stepAsked(a, -1)).toBe(true);
    expect('slide' in a).toBe(false);
    a.revealed = true;
    expect(stepAsked(a, 1)).toBe(false);
    ctx.session.asked = null;
    runAction(ctx, { ...riddle, extraSlides: undefined });
    expect(askedPosition(askedUp(ctx.session)!)).toBeNull();
  });

  it('its button’s slides take the clue’s slide steps (✎ Question…’s ＋ Add slide, 🗑 Delete slide)', () => {
    const q: Q = { id: 'q', do: 'question', question: textSlide('One'), answer: textSlide('A') };
    const h = questionHolder(q);
    expect(h.questionSlide).toBe(q.question);
    expect(h.answerSlide).toBe(q.answer);
    expect(addClueSlide(h, 0)).toBe(1);
    expect(q.extraSlides).toHaveLength(1);
    expect(typeof q.extraSlides![0].id).toBe('string');
    expect(deleteClueSlide(h, 1)).toBe(0);
    expect('extraSlides' in q).toBe(false);
    // (Its choices too, as ChoicesEditor sets and deletes them.)
    h.choices = [{ id: 'c', text: 'x' }];
    expect(q.choices).toHaveLength(1);
    delete h.choices;
    expect('choices' in q).toBe(false);
  });
});

describe('🎁 a question pop-up’s reward (D6)', () => {
  const gives = (): Q => ({ ...riddle, onRight: [{ id: 'r', do: 'stat', field: 'tix', op: 'add', amount: 2 }] });
  const withTickets = () => {
    const ctx = setup();
    const tix: StatField = { ...newStatField('Tickets'), id: 'tix', symbol: '🎟' };
    ctx.game.statFields = [tix];
    return ctx;
  };

  it('asking keeps its list for the show; a ✔ gives it once, also once it’s put away; viewers never get it', () => {
    const ctx = withTickets();
    const { game, session } = ctx;
    runAction(ctx, gives());
    const a = askedUp(session)!;
    expect(session.askRewards).toEqual({ [a.id]: gives().onRight });
    const tag = askTag(a);
    expect(rewardText(session, game, tag, 'a', a.at, HOST_VIEWER)).toContain('2');
    const e = applyScore(session, game, ['a'], 100, askedReason(a).reason, tag);
    attachGains(session, game, e, a.at);
    expect(e[0].gain).toBeTruthy();
    // (Once each: Ann has it on this firing.)
    expect(rewardFor(session, game, tag, 'a', a.at)).toBeUndefined();
    session.asked = null;
    expect(rewardFor(session, game, tag, 'b', a.at)).toBeTruthy();
    expect('askRewards' in forViewers(session)).toBe(false);
    // (A question with none keeps nothing.)
    runAction(ctx, riddle);
    expect(Object.keys(session.askRewards!)).toEqual([a.id]);
  });

  it('Ctrl+Z of asking takes its list back; a bad saved one goes on load', () => {
    const ctx = withTickets();
    runAction(ctx, gives());
    undoAction(ctx.session);
    expect(ctx.session.askRewards ?? {}).toEqual({});
    (ctx.session as unknown as { askRewards: unknown }).askRewards = { x: 3, y: [] };
    migrateSession(ctx.session, ctx.game);
    expect(ctx.session.askRewards).toEqual({ y: [] });
    (ctx.session as unknown as { askRewards: unknown }).askRewards = 'no';
    migrateSession(ctx.session, ctx.game);
    expect('askRewards' in ctx.session).toBe(false);
  });
});

describe('the tiebreaker’s ✘ and its tag (D8)', () => {
  it('each play of it has its own tag, tb:<tbAt> (an older save paused in it: tb), so its marks are that play’s', () => {
    const game = newGame();
    const session = newSession(game);
    expect(tbTag(session)).toBe('tb');
    startTiebreaker(session);
    expect(session.phase).toBe('tiebreaker');
    expect(typeof session.tbAt).toBe('number');
    const tag = tbTag(session);
    expect(tag).toBe(`tb:${session.tbAt}`);
    expect(offBoardTag(tag)).toBe(true);
    // ✘ Wrong: a 0 mark, so their chip shows ✘.
    session.players.push({ id: 'a', name: 'Ann', color: '#f00' } as (typeof session.players)[number]);
    const e = logZero(session, ['a'], 'Tiebreaker', tag, false)[0];
    expect(e).toMatchObject({ delta: 0, right: false, clueId: tag, reason: 'Tiebreaker' });
    expect(clueMarks(session, tag, session.tbAt)).toEqual({ a: { right: false, delta: 0 } });
    // Played again: a new tag, the first play's ✘ not on it.
    session.tbAt = session.tbAt! + 1000;
    expect(clueMarks(session, tbTag(session), session.tbAt)).toEqual({});
  });
});
