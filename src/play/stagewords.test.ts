// What a screen reader hears of the stage (stagewords.ts): the question and answer as they're on stream, never sooner.
import { describe, expect, it } from 'vitest';
import { jeopardyGame } from '../lib/testgame';
import { newTextEl, setSlideText, textSlide, type BoardRound, type FinalRound, type Slide } from '../lib/model';
import { goToRound, newSession, openClue, startTiebreaker } from '../lib/session';
import { newLive } from '../lib/live';
import { openWheel, toggleScoreboard } from '../lib/overlay';
import { newWheel } from '../lib/tools';
import { runAction } from '../lib/actions';
import { buzzersReopened, passedLine, rollOffWords, slideWords, stageWords } from './stagewords';

const REF = { round: 0, cat: 0, row: 1 };

function setup() {
  const g = jeopardyGame();
  g.players = ['Ann', 'Bob'].map((name, i) => ({ id: name[0].toLowerCase(), name, color: ['#e6194b', '#3cb44b'][i] }));
  const clue = (g.rounds[0] as BoardRound).categories[0].clues[1];
  setSlideText(clue.questionSlide, '“Never gonna give you up” is the song of this prank');
  setSlideText(clue.answerSlide, 'Rickroll');
  const s = newSession(g);
  s.intro = null;
  return { g, s, clue, live: newLive() };
}

describe('the words on stream, for screen readers', () => {
  it('a slide’s text boxes, top to bottom, each a sentence; never a secret one', () => {
    const slide: Slide = textSlide('Top');
    const low = newTextEl('Below it');
    low.y = slide.elements[0].y + 200;
    const secret = newTextEl('Only the host sees this');
    secret.secret = true;
    const clear = newTextEl('Not seen');
    clear.opacity = 0;
    slide.elements.unshift(low, secret, clear);
    expect(slideWords(slide)).toBe('Top. Below it.');
    expect(slideWords(textSlide('Who is it?'))).toBe('Who is it?');
    expect(slideWords(textSlide('   '))).toBe('');
  });

  it('a clue: its question as it opens, its answer only once revealed; its next slide is said again', () => {
    const { g, s, clue, live } = setup();
    expect(stageWords(s, g, live)).toBeNull();
    openClue(s, REF, g);
    expect(stageWords(s, g, live)).toEqual({ key: `clue ${clue.id} 0`, words: '“Never gonna give you up” is the song of this prank.' });
    expect(stageWords(s, g, live)?.words).not.toContain('Rickroll');
    clue.extraSlides = [{ id: 'x2', ...textSlide('A second slide') }];
    s.slide = 1;
    expect(stageWords(s, g, live)).toEqual({ key: `clue ${clue.id} 1`, words: 'A second slide.' });
    s.revealed = true;
    expect(stageWords(s, g, live)).toEqual({ key: `clue ${clue.id} answer`, words: 'Rickroll.' });
  });

  it('nothing while the stage doesn’t show it: the cover, a Daily Double’s splash, PARTNER UP!, a wheel or the scores over it, an empty slide', () => {
    const { g, s, clue, live } = setup();
    openClue(s, REF, g);
    live.cover = true;
    expect(stageWords(s, g, live)).toBeNull();
    live.cover = false;
    s.dd = { stage: 'splash', playerId: 'a' };
    expect(stageWords(s, g, live)).toBeNull();
    s.dd = { stage: 'question', playerId: 'a', wager: 200 };
    expect(stageWords(s, g, live)?.words).toContain('Never gonna');
    s.dd = null;
    s.partner = { stage: 'pick' } as NonNullable<typeof s.partner>;
    expect(stageWords(s, g, live)).toBeNull();
    s.partner = null;
    clue.type = 'wheel';
    openWheel(live, s, newWheel('Spin'));
    live.toolTile = clue.id;
    expect(stageWords(s, g, live)).toBeNull();
    live.overlay = null;
    expect(stageWords(s, g, live)?.words).toContain('Never gonna');
    // The scores (or dice) over it: its answer isn't said until they go.
    s.revealed = true;
    toggleScoreboard(live);
    expect(stageWords(s, g, live)).toBeNull();
    live.overlay = null;
    expect(stageWords(s, g, live)?.words).toBe('Rickroll.');
    s.revealed = false;
    setSlideText(clue.questionSlide, '');
    expect(stageWords(s, g, live)).toBeNull();
  });

  it('the Final: its question, then its answer; nothing at its title card or wagers; the tiebreaker the same', () => {
    const { g, s, live } = setup();
    const f = g.rounds[1] as FinalRound;
    setSlideText(f.questionSlide, 'The first video');
    setSlideText(f.answerSlide, 'Me at the zoo');
    goToRound(s, g, 1);
    s.intro = { stage: 'title', revealed: 0 };
    expect(stageWords(s, g, live)).toBeNull();
    s.intro = null;
    s.finalStep = 'wagers';
    expect(stageWords(s, g, live)).toBeNull();
    s.finalStep = 'question';
    expect(stageWords(s, g, live)).toEqual({ key: `final ${f.id} 0`, words: 'The first video.' });
    s.finalStep = 'answer';
    expect(stageWords(s, g, live)).toEqual({ key: `final ${f.id} answer`, words: 'Me at the zoo.' });
    s.finalStep = 'reveal';
    expect(stageWords(s, g, live)).toBeNull();
    g.tiebreaker = { questionSlide: textSlide('Closest to 100'), answerSlide: textSlide('97') };
    startTiebreaker(s);
    expect(stageWords(s, g, live)).toEqual({ key: 'tiebreaker 0', words: 'Closest to 100.' });
    s.tiebreakerRevealed = true;
    expect(stageWords(s, g, live)).toEqual({ key: 'tiebreaker answer', words: '97.' });
  });
  it('a question pop-up: its own words, the top layer’s, also over an open clue; its answer once up; none under a tool', () => {
    const { g, s, clue, live } = setup();
    const ask = () =>
      runAction(
        { game: g, session: s, live, selected: [] },
        { id: 'q', do: 'question', question: textSlide('What has keys but no locks?'), answer: textSlide('A piano') },
        'Riddle cat: Ask the question',
      );
    // On the board: the pop-up's question.
    ask();
    const a = s.asked!;
    expect(stageWords(s, g, live)).toEqual({ key: `ask ${a.id} 0`, words: 'What has keys but no locks?' });
    a.revealed = true;
    expect(stageWords(s, g, live)).toEqual({ key: `ask ${a.id} answer`, words: 'A piano.' });
    s.asked = null;
    // Over an open clue: the pop-up's words, never the clue's under it; the clue's again once it's put away.
    openClue(s, REF, g);
    ask();
    expect(stageWords(s, g, live)).toEqual({ key: `ask ${s.asked!.id} 0`, words: 'What has keys but no locks?' });
    expect(stageWords(s, g, live)?.words).not.toContain('Never gonna');
    toggleScoreboard(live);
    expect(stageWords(s, g, live)).toBeNull();
    live.overlay = null;
    s.asked = null;
    expect(stageWords(s, g, live)).toEqual({ key: `clue ${clue.id} 0`, words: '“Never gonna give you up” is the song of this prank.' });
  });
  it('a text box with an entrance delay is said when it comes in, not before', () => {
    const { g, s, clue, live } = setup();
    const hint = newTextEl('Hint: it’s a song');
    hint.y = clue.questionSlide.elements[0].y + 300;
    hint.entrance = { type: 'fade', delay: 8, duration: 1 };
    const soon = newTextEl('Quick');
    soon.y = hint.y + 100;
    soon.entrance = { type: 'pop', delay: 0, duration: 1 };
    clue.questionSlide.elements.push(hint, soon);
    openClue(s, REF, g);
    const w = stageWords(s, g, live);
    expect(w?.words).toBe('“Never gonna give you up” is the song of this prank. Quick.');
    expect(w?.later).toEqual([{ after: 8000, words: 'Hint: it’s a song.' }]);
    // Only delayed words: still said, when they come in.
    setSlideText(clue.questionSlide, '');
    soon.text = ' ';
    expect(stageWords(s, g, live)).toEqual({ key: `clue ${clue.id} 0`, words: '', later: [{ after: 8000, words: 'Hint: it’s a song.' }] });
  });
});

describe('the buzzers open again after a miss', () => {
  it('names everyone, those who missed it out, while the buzzers are open again and nobody is answering', () => {
    const { g, s, live } = setup();
    openClue(s, REF, g);
    expect(buzzersReopened(s, live)).toBe(null);
    live.buzz = { phase: 'armed', armId: 2, answering: null, lockedOut: [] };
    // (Open from the start: nothing to say, the clue just opened.)
    expect(buzzersReopened(s, live)).toBe(null);
    live.buzz = { phase: 'armed', armId: 3, answering: null, lockedOut: ['a'] };
    expect(buzzersReopened(s, live)).toEqual([
      { id: 'a', out: true },
      { id: 'b', out: false },
    ]);
    // Someone buzzed: they're answering (their own pill).
    live.buzz = { phase: 'answering', armId: 3, answering: 'b', lockedOut: ['a'] };
    expect(buzzersReopened(s, live)).toBe(null);
    // Closed, the answer up, something over the stage, or a Daily Double: nothing.
    live.buzz = { phase: 'closed', armId: 3, answering: null, lockedOut: ['a'] };
    expect(buzzersReopened(s, live)).toBe(null);
    live.buzz = { phase: 'armed', armId: 3, answering: null, lockedOut: ['a'] };
    s.revealed = true;
    expect(buzzersReopened(s, live)).toBe(null);
    s.revealed = false;
    toggleScoreboard(live);
    expect(buzzersReopened(s, live)).toBe(null);
    toggleScoreboard(live);
    s.dd = { stage: 'question', playerId: 'a', wager: 100 };
    expect(buzzersReopened(s, live)).toBe(null);
  });
});

describe('who passed on their phones, on the stage', () => {
  it('in "🔔 Buzzers open": passed only on one still able to buzz, and no key at all on one who didn’t pass', () => {
    const { g, s, live } = setup();
    openClue(s, REF, g);
    live.buzz = { phase: 'armed', armId: 3, answering: null, lockedOut: ['a'] };
    live.passed = ['a', 'b'];
    expect(buzzersReopened(s, live)).toEqual([
      { id: 'a', out: true },
      { id: 'b', out: false, passed: true },
    ]);
    live.passed = [];
    expect(buzzersReopened(s, live)).toEqual([
      { id: 'a', out: true },
      { id: 'b', out: false },
    ]);
  });

  it('passedLine: who passed in the players’ order, and everyone once the rest missed it or passed too', () => {
    const { g, s, live } = setup();
    openClue(s, REF, g);
    live.buzz = { phase: 'armed', armId: 2, answering: null, lockedOut: [] };
    expect(passedLine(s, live)).toBe(null);
    live.passed = [];
    expect(passedLine(s, live)).toBe(null);
    live.passed = ['b'];
    expect(passedLine(s, live)).toEqual({ ids: ['b'], of: 2, all: false });
    live.passed = ['b', 'a'];
    expect(passedLine(s, live)).toEqual({ ids: ['a', 'b'], of: 2, all: true });
    // One passed, the other missed it: everyone.
    live.passed = ['b'];
    live.buzz = { phase: 'armed', armId: 3, answering: null, lockedOut: ['a'] };
    expect(passedLine(s, live)).toEqual({ ids: ['b'], of: 2, all: true });
    // (Closed before the buzzers open: still said.)
    live.buzz = { phase: 'closed', armId: 3, answering: null, lockedOut: [] };
    expect(passedLine(s, live)?.all).toBe(false);
  });

  it('passedLine: nothing while someone answers, once it’s done, the answer up, something over the stage, a Daily Double', () => {
    const { g, s, live } = setup();
    openClue(s, REF, g);
    live.passed = ['a'];
    live.buzz = { phase: 'answering', armId: 2, answering: 'b', lockedOut: [] };
    expect(passedLine(s, live)).toBe(null);
    live.buzz = { phase: 'closed', armId: 2, answering: null, lockedOut: [], done: true };
    expect(passedLine(s, live)).toBe(null);
    live.buzz = { phase: 'lobby', armId: 2, answering: null, lockedOut: [] };
    expect(passedLine(s, live)).toBe(null);
    live.buzz = { phase: 'armed', armId: 2, answering: null, lockedOut: [] };
    expect(passedLine(s, live)).not.toBe(null);
    s.revealed = true;
    expect(passedLine(s, live)).toBe(null);
    s.revealed = false;
    toggleScoreboard(live);
    expect(passedLine(s, live)).toBe(null);
    toggleScoreboard(live);
    s.dd = { stage: 'question', playerId: 'a', wager: 100 };
    expect(passedLine(s, live)).toBe(null);
    delete s.dd;
    delete live.buzz;
    expect(passedLine(s, live)).toBe(null);
  });
});

describe('a 🏁 roll-off’s words on the stage', () => {
  it('says what it decides: who picks on a board, who goes first elsewhere, the tie’s and the win’s', () => {
    expect(rollOffWords('first', 'board')).toEqual({ title: 'Who picks first?', result: 'picks first!' });
    expect(rollOffWords(undefined, 'clue')).toEqual({ title: 'Who picks first?', result: 'picks first!' });
    expect(rollOffWords('first', 'boardgame')).toEqual({ title: 'Who goes first?', result: 'goes first!' });
    expect(rollOffWords('first', 'slides').title).toBe('Who goes first?');
    expect(rollOffWords('buzz', 'clue')).toEqual({ title: 'Tie! Roll for it', result: 'answers first!' });
    expect(rollOffWords('tiebreak', 'board')).toEqual({ title: 'Tiebreaker roll-off!', result: 'wins the game!' });
  });
});
