import { describe, expect, it } from 'vitest';
import { migrateGame, newGame, questionOf, textSlide, type Action, type Game } from './model';
import { addSampleGame } from './samples';
import { copyActions } from './listedit';
import { findAll } from './find';
import { allActions } from './refs';
import { allSlides } from './usage';
import { newBoardGameRound } from './boardgame';

type Q = Extract<Action, { do: 'question' }>;

/** A game whose board game's second space asks a question with every part. */
function withQuestion(q: Partial<Q> = {}): { g: Game; q: Q } {
  const g = newGame();
  const r = newBoardGameRound();
  g.rounds.push(r);
  const a: Q = {
    id: 'q1',
    do: 'question',
    question: textSlide('Which way is north?'),
    answer: textSlide('Up'),
    value: 100,
    answers: 'trigger',
    extraSlides: [{ id: 'x1', ...textSlide('A hint: the compass') }],
    hostNotes: 'Accept "the top"',
    timerSeconds: 20,
    everyone: true,
    choices: [
      { id: 'c1', text: 'Up', right: true },
      { id: 'c2', text: 'Down' },
    ],
    cards: [{ id: 'k1', to: 'picker', ...textSlide('Psst: up') }],
    onRight: [{ id: 'r1', do: 'stat', field: 'gold', op: 'add', amount: 2 }],
    ...q,
  };
  r.spaces[1].onLand = [a];
  return { g, q: a };
}
const asked = (g: Game): Q => {
  const r = g.rounds.find((x) => x.mode === 'boardgame');
  if (r?.mode !== 'boardgame') throw new Error('no board game');
  return r.spaces[1].onLand![0] as Q;
};
const load = (g: Game): Game => migrateGame(JSON.parse(JSON.stringify(g)) as Game);

describe('a question’s parts (repair)', () => {
  it('keeps every part of a sound question, and a second load changes nothing', () => {
    const { g } = withQuestion();
    const once = load(g);
    const q = asked(once);
    expect(q).toMatchObject({ value: 100, answers: 'trigger', hostNotes: 'Accept "the top"', timerSeconds: 20, everyone: true });
    expect(q.extraSlides?.map((s) => s.id)).toEqual(['x1']);
    expect(q.choices?.map((c) => [c.text, !!c.right])).toEqual([
      ['Up', true],
      ['Down', false],
    ]);
    expect(q.cards?.map((c) => c.to)).toEqual(['picker']);
    expect(q.onRight).toHaveLength(1);
    expect(JSON.stringify(load(once))).toBe(JSON.stringify(once));
  });

  it('puts damaged parts right: slides, choices, the countdown, notes, ✍, Who answers, the 🎁 and the cards', () => {
    const { g } = withQuestion({
      question: { elements: 'x' } as never,
      extraSlides: [{ id: 'x1' } as never, 7 as never],
      choices: [{ id: 'c1', text: 'A', right: true }, { id: 'c1', text: 'B', right: true }, { text: 3 } as never],
      timerSeconds: 12.6,
      hostNotes: 5 as never,
      everyone: 'yes' as never,
      answers: 'everyone' as never,
      value: 'lots' as never,
      onRight: [
        { id: 'r1', do: 'stat', field: 'gold', op: 'add', amount: 2 },
        { id: 'r2', do: 'wheel', wheel: 'w' },
      ],
      cards: [{ id: 'k1', to: 'giver', ...textSlide('Psst') }],
    });
    const q = asked(load(g));
    expect(q.question.elements).toEqual([]);
    expect(q.extraSlides).toHaveLength(1);
    expect(q.extraSlides![0].elements).toEqual([]);
    expect(q.choices?.map((c) => c.text)).toEqual(['A', 'B']);
    expect(q.choices?.filter((c) => c.right)).toHaveLength(1);
    expect(new Set(q.choices?.map((c) => c.id)).size).toBe(2);
    expect(q.timerSeconds).toBe(13);
    for (const k of ['hostNotes', 'everyone', 'answers', 'value'] as const) expect(k in q).toBe(false);
    expect(q.onRight?.map((a) => a.do)).toEqual(['stat']);
    // (A card going to someone a pop-up doesn't have goes to nobody.)
    expect(q.cards?.[0].to).toBe('nobody');
  });

  it('loads an older question (only its slides and worth) unchanged, and a new one still has question and answer', () => {
    const { g } = withQuestion();
    const r = g.rounds.find((x) => x.mode === 'boardgame');
    if (r?.mode !== 'boardgame') throw new Error('no board game');
    const old: Q = { id: 'q0', do: 'question', question: textSlide('Q'), answer: textSlide('A'), value: 50 };
    r.spaces[2].onLand = [old];
    const before = JSON.stringify(old);
    const m = load(g);
    const r2 = m.rounds.find((x) => x.mode === 'boardgame');
    if (r2?.mode !== 'boardgame') throw new Error('no board game');
    expect(JSON.stringify(r2.spaces[2].onLand![0])).toBe(before);
    // (What an older app reads: `question` and `answer`.)
    const q = asked(m) as unknown as Record<string, unknown>;
    expect(q.question).toBeTruthy();
    expect(q.answer).toBeTruthy();
    expect('questionSlide' in q).toBe(false);
  });

  it('repairs the tiebreaker’s parts as a tile’s', () => {
    const g = newGame();
    g.tiebreaker = {
      questionSlide: textSlide('Tie?'),
      answerSlide: textSlide('Break'),
      timerSeconds: -3,
      everyone: 1 as never,
      choices: [
        { id: 'c', text: 'A', right: true },
        { id: 'd', text: 'B', right: true },
      ],
      hostNotes: 'ok',
    };
    const t = load(g).tiebreaker!;
    expect(t.timerSeconds).toBe(1);
    expect('everyone' in t).toBe(false);
    expect(t.choices?.filter((c) => c.right)).toHaveLength(1);
    expect(t.hostNotes).toBe('ok');
    expect(JSON.stringify(load(load(g)).tiebreaker)).toBe(JSON.stringify(t));
  });

  it('questionOf reads a tile, the tiebreaker and a button alike', () => {
    const { q } = withQuestion();
    const o = questionOf(q);
    expect(o.questionSlide).toBe(q.question);
    expect(o.answerSlide).toBe(q.answer);
    expect(o.extraSlides.map((s) => s.id)).toEqual(['x1']);
    expect(o.parts.hostNotes).toBe('Accept "the top"');
    const t = { questionSlide: textSlide('T'), answerSlide: textSlide('U') };
    expect(questionOf(t)).toMatchObject({ questionSlide: t.questionSlide, answerSlide: t.answerSlide, extraSlides: [] });
  });
});

describe('a question’s parts (walkers)', () => {
  it('copies give fresh ids to its more slides, choices, cards and 🎁', () => {
    const { q } = withQuestion();
    const [c] = copyActions([q]) as Q[];
    expect(c.extraSlides![0].id).not.toBe('x1');
    expect(c.extraSlides![0].elements[0].id).not.toBe(q.extraSlides![0].elements[0].id);
    expect(c.choices!.map((x) => x.id)).not.toContain('c1');
    expect(c.cards![0].id).not.toBe('k1');
    expect(c.onRight![0].id).not.toBe('r1');
    // Editing the copy leaves the original.
    c.choices![0].text = 'Left';
    expect(q.choices![0].text).toBe('Up');
  });

  it('Find searches its notes, choices, more slides and cards', () => {
    const { g } = withQuestion();
    for (const w of ['top', 'Down', 'compass', 'Psst']) expect(findAll(g, w).length, w).toBeGreaterThan(0);
  });

  it('refs follow its 🎁 reward’s tokens', () => {
    const { g } = withQuestion();
    expect(allActions(g).some((a) => a.id === 'r1')).toBe(true);
  });

  it('usage counts the slides in its more slides and cards', () => {
    const { g, q } = withQuestion();
    const slides = allSlides(g).map((s) => s.slide);
    expect(slides).toContain(q.extraSlides![0]);
    expect(slides).toContain(q.cards![0]);
  });

  it('the sample game’s questions load as they are', () => {
    const g = newGame();
    addSampleGame(g);
    const before = JSON.stringify(allActions(g).filter((a) => a.do === 'question'));
    expect(JSON.stringify(allActions(load(g)).filter((a) => a.do === 'question'))).toBe(before);
  });
});
