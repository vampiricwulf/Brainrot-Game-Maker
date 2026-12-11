// The Question on air (onair.ts): one read for the stage and the host of which Question is up, with the one beneath a
// question pop-up, whether its answers are typed, and the phone answer round on now.
import { describe, expect, it } from 'vitest';
import { jeopardyGame } from './testgame';
import { setSlideText, textSlide, type Action, type BoardRound, type FinalRound } from './model';
import { askTag, finalTag, goToRound, newSession, openClue, startTiebreaker, tbTag } from './session';
import { newLive } from './live';
import { runAction } from './actions';
import { answeringWords, choicesLineOnStream, choicesWords, questionsOnAir, roundAskingSomeone, roundPlayers } from './onair';

const REF = { round: 0, cat: 0, row: 1 };
const CHOICES = [
  { id: 'c1', text: 'A piano', right: true as const },
  { id: 'c2', text: 'A map' },
];
type Q = Extract<Action, { do: 'question' }>;
const riddle: Q = {
  id: 'q1',
  do: 'question',
  question: textSlide('What has keys but no locks?'),
  answer: textSlide('A piano'),
  everyone: true,
  choices: CHOICES,
};

function setup() {
  const game = jeopardyGame();
  game.players = [
    { id: 'a', name: 'Ann', color: '#e6194b' },
    { id: 'b', name: 'Bob', color: '#3cb44b' },
    { id: 'c', name: 'Cat', color: '#4363d8' },
  ];
  const clue = (game.rounds[0] as BoardRound).categories[0].clues[1];
  setSlideText(clue.questionSlide, 'Never gonna give you up');
  setSlideText(clue.answerSlide, 'Rickroll');
  const session = newSession(game);
  session.intro = null;
  return { game, session, clue, live: newLive(), selected: [] as string[] };
}

/** A question pop-up up now (a button's ❓ Ask a question). */
function ask(ctx: ReturnType<typeof setup>, q: Partial<Q> = {}) {
  runAction(ctx, { ...riddle, ...q }, 'Riddle cat: Ask the question');
  return ctx.session.asked!;
}

describe('the Question on air', () => {
  it('each home: its tag and its slide, the answer once it’s up; nothing on a board', () => {
    const ctx = setup();
    const { game, session, clue } = ctx;
    expect(questionsOnAir(game, session, null)).toEqual({ top: null, beneath: null });
    openClue(session, REF, game);
    let top = questionsOnAir(game, session, null).top!;
    expect(top).toMatchObject({ home: 'clue', tag: clue.id, slide: clue.questionSlide, answerUp: false, typed: false, at: 0 });
    session.revealed = true;
    top = questionsOnAir(game, session, null).top!;
    expect(top).toMatchObject({ slide: clue.answerSlide, question: clue.questionSlide, answerUp: true });
    // (Behind a Daily Double's splash its slide isn't up.)
    session.revealed = false;
    session.dd = { stage: 'splash', playerId: 'a' };
    expect(questionsOnAir(game, session, null).top).toBeNull();
    session.dd = null;

    const f = game.rounds[1] as FinalRound;
    goToRound(session, game, 1);
    session.intro = null;
    session.finalStep = 'wagers';
    expect(questionsOnAir(game, session, null).top).toBeNull();
    session.finalStep = 'question';
    expect(questionsOnAir(game, session, null).top).toMatchObject({ home: 'final', tag: finalTag(f.id), slide: f.questionSlide, typed: true });
    session.finalStep = 'answer';
    expect(questionsOnAir(game, session, null).top).toMatchObject({ slide: f.answerSlide, answerUp: true });
    f.phoneAnswersOff = true;
    expect(questionsOnAir(game, session, null).top!.typed).toBe(false);

    game.tiebreaker = { questionSlide: textSlide('Closest to 100'), answerSlide: textSlide('97') };
    startTiebreaker(session);
    expect(questionsOnAir(game, session, null).top).toMatchObject({ home: 'tiebreaker', tag: tbTag(session), slide: game.tiebreaker.questionSlide });
    session.tiebreakerRevealed = true;
    expect(questionsOnAir(game, session, null).top).toMatchObject({ slide: game.tiebreaker.answerSlide, answerUp: true });
  });

  it('a pop-up on a board is the top Question, with nothing beneath; its tag is its firing’s', () => {
    const ctx = setup();
    const a = ask(ctx);
    const air = questionsOnAir(ctx.game, ctx.session, null);
    expect(air.beneath).toBeNull();
    expect(air.top).toMatchObject({ home: 'asked', tag: askTag(a), slide: a.q.questionSlide, answerUp: false });
    a.revealed = true;
    expect(questionsOnAir(ctx.game, ctx.session, null).top).toMatchObject({ slide: a.q.answerSlide, question: a.q.questionSlide, answerUp: true });
  });

  it('ticked, no phones: a tile, the tiebreaker and a pop-up are typed with their choices, and no round', () => {
    const ctx = setup();
    const { game, session, clue } = ctx;
    clue.everyone = true;
    clue.choices = CHOICES;
    openClue(session, REF, game);
    expect(questionsOnAir(game, session, null).top).toMatchObject({ typed: true, choices: CHOICES });
    expect(questionsOnAir(game, session, null).top!.round).toBeUndefined();
    // (A 📽️ Just slides tile's tick has no effect.)
    clue.noAnswer = true;
    expect(questionsOnAir(game, session, null).top!.typed).toBe(false);
    delete clue.noAnswer;
    // (A Daily Double's is its player's alone: not typed.)
    session.dd = { stage: 'question', playerId: 'a', wager: 200 };
    expect(questionsOnAir(game, session, null).top!.typed).toBe(false);
    session.dd = null;
    session.currentClue = null;
    session.phase = 'board';

    const a = ask(ctx);
    expect(questionsOnAir(game, session, null).top).toMatchObject({ tag: askTag(a), typed: true, choices: CHOICES });
    expect(questionsOnAir(game, session, null).top!.round).toBeUndefined();
    session.asked = null;

    game.tiebreaker = { questionSlide: textSlide('Closest to 100'), answerSlide: textSlide('97'), everyone: true, choices: CHOICES };
    startTiebreaker(session);
    expect(questionsOnAir(game, session, null).top).toMatchObject({ typed: true, choices: CHOICES });
    expect(questionsOnAir(game, session, null).top!.round).toBeUndefined();
    // (Not ticked: its choices still read, for the host's Choices line; not typed.)
    game.tiebreaker.everyone = false;
    expect(questionsOnAir(game, session, null).top).toMatchObject({ typed: false, choices: CHOICES });
  });

  it('a typing round naming its tag: the round, who is asked passed through, everyone when none is given', () => {
    const ctx = setup();
    const { game, session, clue } = ctx;
    clue.everyone = true;
    openClue(session, REF, game);
    expect(questionsOnAir(game, session, { tag: clue.id, open: true }).top!.round).toEqual({ asked: 'everyone', open: true });
    session.currentClue = null;
    session.phase = 'board';
    const a = ask(ctx, { answers: 'trigger' });
    expect(questionsOnAir(game, session, { tag: askTag(a), asked: ['b'], open: false }).top!.round).toEqual({ asked: ['b'], open: false });
    session.asked = null;
    game.tiebreaker = { questionSlide: textSlide('Closest to 100'), answerSlide: textSlide('97'), everyone: true };
    startTiebreaker(session);
    expect(questionsOnAir(game, session, { tag: tbTag(session), asked: ['a', 'c'], open: true }).top!.round).toEqual({ asked: ['a', 'c'], open: true });
  });

  it('a pop-up over an open ✍ tile: two Questions, the pop-up on top played out loud, the tile beneath keeping its own', () => {
    const ctx = setup();
    const { game, session, clue } = ctx;
    clue.everyone = true;
    clue.choices = CHOICES;
    openClue(session, REF, game);
    const a = ask(ctx);
    const air = questionsOnAir(game, session, { tag: clue.id, open: true });
    expect(air.top).toMatchObject({ home: 'asked', tag: askTag(a), typed: false, choices: CHOICES });
    expect(air.top!.round).toBeUndefined();
    expect(air.beneath).toMatchObject({ home: 'clue', tag: clue.id, typed: true, round: { asked: 'everyone', open: true } });
    // (A round naming the pop-up's tag gives it nothing either: it's out loud here.)
    expect(questionsOnAir(game, session, { tag: askTag(a), open: true }).top!.round).toBeUndefined();
  });

  it('a 🤝 partner clue is never typed, and gets no round, also when the typing round is its guess’s', () => {
    const ctx = setup();
    const { game, session, clue } = ctx;
    clue.type = 'partner';
    clue.everyone = true;
    openClue(session, REF, game);
    // (Its question up, the pair playing it.)
    session.partner = { clue: clue.id, stage: 'live', pickerId: 'a', partnerId: 'b' } as NonNullable<typeof session.partner>;
    const air = questionsOnAir(game, session, { tag: clue.id, open: true });
    expect(air.top).toMatchObject({ home: 'clue', typed: false });
    expect(air.top!.round).toBeUndefined();
  });

  it('a typing round whose tag names no Question here gives no round anywhere', () => {
    const ctx = setup();
    const { game, session, clue } = ctx;
    clue.everyone = true;
    openClue(session, REF, game);
    expect(questionsOnAir(game, session, { tag: 'ask:gone', open: true }).top!.round).toBeUndefined();
    expect(questionsOnAir(game, session, { tag: `${clue.id}@key`, open: true }).top!.round).toBeUndefined();
  });
});

describe('the answering pill’s words', () => {
  it('everyone, then the asked by name up to three, then a count', () => {
    expect(answeringWords('everyone')).toBe('✍ Everyone answers');
    expect(answeringWords(['Ann'])).toBe('✍ Ann answers');
    expect(answeringWords([])).toBe('');
    expect(answeringWords(['Ann', 'Bob'])).toBe('✍ Ann and Bob answer');
    expect(answeringWords(['Ann', 'Bob', 'Cy'])).toBe('✍ Ann, Bob and Cy answer');
    expect(answeringWords(['Ann', 'Bob', 'Cy', 'Dee'])).toBe('✍ 4 players answer');
    expect(answeringWords(['Reds', 'Blues', 'Greens', 'Golds'], true)).toBe('✍ 4 teams answer');
  });
});

describe('who a round asks on the stage', () => {
  it('the asked still in the game, in their order; none left (a tie settled, the asked gone): no round, so no pill', () => {
    const players = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
    expect(roundPlayers({ asked: 'everyone', open: true }, players).map((p) => p.id)).toEqual(['a', 'b', 'c']);
    expect(roundPlayers({ asked: ['c', 'a', 'gone'], open: true }, players).map((p) => p.id)).toEqual(['a', 'c']);
    const tied = { asked: ['a', 'c'], open: true };
    expect(roundAskingSomeone(tied, players)).toBe(tied);
    expect(roundAskingSomeone({ asked: [], open: true }, players)).toBeUndefined();
    expect(roundAskingSomeone({ asked: ['gone'], open: true }, players)).toBeUndefined();
    expect(roundAskingSomeone({ asked: 'everyone', open: true }, [])).toBeUndefined();
    expect(roundAskingSomeone(undefined, players)).toBeUndefined();
  });
});

describe('the host’s Choices line', () => {
  it('lettered as the phones letter them, the right one marked', () => {
    expect(choicesWords(CHOICES)).toBe('Choices: A A piano ✔ · B A map');
    expect(choicesWords([])).toBe('');
  });

  it('one window: a pop-up’s and the tiebreaker’s wait behind the answer; a secret space’s pop-up says its quiet name', () => {
    const ctx = setup();
    const { game, session } = ctx;
    runAction({ ...ctx, chosen: ['b'] }, riddle, 'Space 5: Ask the question', '? (secret): Ask the question');
    const a = session.asked!;
    const line = () => choicesLineOnStream(questionsOnAir(game, session, null).top, a.quiet ?? a.from);
    expect(line()).toBe('');
    a.revealed = true;
    expect(line()).toBe('❓ ? (secret) · Choices: A A piano ✔ · B A map');
    expect(line()).not.toContain('Space 5');
    session.asked = null;
    game.tiebreaker = { questionSlide: textSlide('Closest to 100'), answerSlide: textSlide('97'), everyone: true, choices: CHOICES };
    startTiebreaker(session);
    expect(choicesLineOnStream(questionsOnAir(game, session, null).top)).toBe('');
    session.tiebreakerRevealed = true;
    expect(choicesLineOnStream(questionsOnAir(game, session, null).top)).toBe('Choices: A A piano ✔ · B A map');
    // (A tile's: its strip and its ✍ box say them.)
    const t = setup();
    t.clue.everyone = true;
    t.clue.choices = CHOICES;
    openClue(t.session, REF, t.game);
    t.session.revealed = true;
    expect(choicesLineOnStream(questionsOnAir(t.game, t.session, null).top)).toBe('');
  });
});
