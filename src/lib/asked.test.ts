import { describe, expect, it } from 'vitest';
import { newGame, textSlide, type Action } from './model';
import { newLive } from './live';
import { runAction } from './actions';
import { askedSlide, askedSlides, askedUp, forViewers, migrateSession, newSession } from './session';
import { redoAction, undoAction } from './toolset';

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

  it('says a secret space quietly, and seats whoever set it off when they answer', () => {
    const ctx = setup();
    runAction({ ...ctx, chosen: ['b'] }, { ...riddle, answers: 'trigger' }, 'Space 5: Ask the question', '? (secret): Ask the question');
    expect(askedUp(ctx.session)).toMatchObject({ from: 'Space 5', quiet: '? (secret)', who: ['b'] });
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
  });
});
