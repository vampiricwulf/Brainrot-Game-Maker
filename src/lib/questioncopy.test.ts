import { describe, expect, it } from 'vitest';
import {
  MAX_CARDS,
  newClue,
  newFinalRound,
  newImageEl,
  newRound,
  playsNoAnswer,
  questionSlides,
  setSlideText,
  slideText,
  textSlide,
  type CardGoesTo,
  type Clue,
  type ClueCard,
  type FinalRound,
  type Tiebreaker,
} from './model';
import { copyClue } from './ops';
import { FINAL_GOES_TO, TB_GOES_TO, TILE_GOES_TO } from './partner';
import { slideHasContent } from './usage';
import {
  finalsNamed,
  goesToIn,
  mapCards,
  mapCardTo,
  nobodyWords,
  PARTNER_REFUSES,
  pastedWords,
  pasteQuestion,
  pasteRefused,
  questionAsClue,
  questionHasContent,
  type Question,
  type QuestionHome,
  type QuestionTarget,
} from './questioncopy';

const slide = (words: string) => {
  const s = textSlide();
  setSlideText(s, words);
  return s;
};
const card = (id: string, to: CardGoesTo, name?: string): ClueCard => ({ ...slide(`card ${id}`), id, to, ...(name ? { name } : {}) });

/** The five parts, every word starting with `who`; the card goes to `to`. */
const parts = (who: string, to: CardGoesTo): Question => ({
  questionSlide: slide(`${who} q1`),
  extraSlides: [{ ...slide(`${who} q2`), id: `${who}-x` }],
  answerSlide: slide(`${who} a`),
  hostNotes: `${who} notes`,
  choices: [
    { id: `${who}-c1`, text: `${who} yes`, right: true },
    { id: `${who}-c2`, text: `${who} no` },
  ],
  cards: [card(`${who}-card`, to, `${who} tip`)],
});
const PARTS = ['questionSlide', 'extraSlides', 'answerSlide', 'hostNotes', 'choices', 'cards'];
/** Everything else a home has. */
const head = (h: object) => Object.fromEntries(Object.entries(h).filter(([k]) => !PARTS.includes(k)));
/** The words of the five parts. */
const words = (q: Question) => [
  ...questionSlides(q).map(slideText),
  slideText(q.answerSlide),
  q.hostNotes,
  ...(q.choices ?? []).map((c) => `${c.text}${c.right ? ' ✔' : ''}`),
  ...(q.cards ?? []).flatMap((c) => [c.name, slideText(c)]),
];
/** Every id in the five parts. */
const ids = (q: Question) => [
  ...[...questionSlides(q), q.answerSlide, ...(q.cards ?? [])].flatMap((s) => s.elements.map((e) => e.id)),
  ...[...(q.extraSlides ?? []), ...(q.cards ?? []), ...(q.choices ?? [])].map((x) => x.id),
];

const tile = (who = 'tile', more: Partial<Clue> = {}): Clue => ({
  ...newClue(),
  ...parts(who, 'picker'),
  value: 350,
  hideValue: true,
  everyone: true,
  timerSeconds: 12,
  mustPlay: true,
  onRight: [],
  tileFace: { text: '???' },
  ...more,
});
const final = (who = 'final', more: Partial<FinalRound> = {}): FinalRound => ({
  ...newFinalRound('The Last One'),
  ...parts(who, 'playing'),
  category: 'Presidents',
  timerSeconds: 45,
  missesFree: true,
  ...more,
});
const tiebreaker = (who = 'tb', more: Partial<Tiebreaker> = {}): Tiebreaker => ({ ...parts(who, 'playing'), everyone: true, timerSeconds: 20, ...more });
const HOMES: Record<QuestionHome, (who: string) => QuestionTarget> = { tile, final, tiebreaker };
/** What each home's copy puts in the slot. */
const COPIES: Record<QuestionHome, (who: string) => [Clue, 'final' | 'tiebreaker' | null]> = {
  tile: (who) => [tile(who), null],
  final: (who) => [questionAsClue(final(who)), 'final'],
  tiebreaker: (who) => [questionAsClue(tiebreaker(who)), 'tiebreaker'],
};

describe('a Final’s or the tiebreaker’s question as a clue', () => {
  it.each([
    ['a Final', () => final('x')],
    ['the tiebreaker', () => tiebreaker('x')],
  ])('%s: a Standard clue with its five parts, and nothing of its home', (_, make) => {
    const from = make();
    const c = questionAsClue(from);
    expect(words(c)).toEqual(words(from));
    expect(head(c)).toEqual({ id: c.id, value: null, type: 'standard' });
    // (A copy: changing one doesn't change the other.)
    setSlideText(c.questionSlide, 'other');
    expect(slideText(from.questionSlide)).toBe('x q1');
  });

  it('brings no choices while players don’t type their answers there', () => {
    expect(questionAsClue(final('x', { phoneAnswersOff: true })).choices).toBeUndefined();
    expect(questionAsClue(tiebreaker('x', { everyone: false })).choices).toBeUndefined();
  });

  it('leaves out the parts it has none of', () => {
    const c = questionAsClue(newFinalRound());
    expect(Object.keys(c).sort()).toEqual(['answerSlide', 'id', 'questionSlide', 'type', 'value']);
  });
});

describe('📋 Paste question', () => {
  const kinds: QuestionHome[] = ['tile', 'final', 'tiebreaker'];
  it.each(kinds.flatMap((from) => kinds.map((to) => [from, to] as const)))('from a %s onto a %s: the five parts replaced, the rest untouched', (from, to) => {
    const [clue, kind] = COPIES[from]('new');
    const target = HOMES[to]('old');
    const before = structuredClone(head(target));
    const was = ids(clue);
    const copied = JSON.stringify(clue);
    const done = pasteQuestion(target, to, clue, kind)!;
    expect(words(target)).toEqual(words(clue));
    expect(head(target)).toEqual(before);
    expect(ids(target).filter((id) => was.includes(id))).toEqual([]);
    expect(JSON.stringify(clue)).toBe(copied);
    // (Both ways between a tile and the other two, the card has no one to go to; between those two it keeps everyone.)
    const lost = (from === 'tile') !== (to === 'tile');
    expect(done).toEqual({ nobody: lost ? ['new tip'] : [], left: 0 });
    expect(target.cards![0].to).toBe(lost ? 'nobody' : to === 'tile' ? 'picker' : 'playing');
  });

  it('takes away the parts the copy has none of', () => {
    const target = final('old');
    pasteQuestion(target, 'final', { ...newClue(), questionSlide: slide('only'), answerSlide: slide('this') }, null);
    expect(words(target)).toEqual(['only', 'this', undefined]);
    expect(['extraSlides', 'hostNotes', 'choices', 'cards'].filter((k) => k in target)).toEqual([]);
  });

  it('keeps who a card goes to where the home has it, else nobody', () => {
    const all: CardGoesTo[] = ['picker', 'others', 'playing', 'giver', 'guesser', 'both', 'nobody'];
    const table = (allowed: readonly CardGoesTo[]) => all.map((to) => mapCardTo(to, allowed));
    expect(table(goesToIn('tile', { type: 'standard' }))).toEqual(['picker', 'others', 'nobody', 'nobody', 'nobody', 'nobody', 'nobody']);
    const playing = ['nobody', 'nobody', 'playing', 'nobody', 'nobody', 'nobody', 'nobody'];
    expect(table(goesToIn('tile', { type: 'standard', wager: true }))).toEqual(playing);
    expect(table(goesToIn('final'))).toEqual(playing);
    expect(table(goesToIn('tiebreaker'))).toEqual(playing);
    expect([goesToIn('tile', { type: 'dailyDouble' }), goesToIn('final'), goesToIn('tiebreaker')]).toEqual([TILE_GOES_TO, FINAL_GOES_TO, TB_GOES_TO]);
  });

  it('holds six cards at most, the first six, and says how many were left', () => {
    const cards = Array.from({ length: 8 }, (_, i) => card(`c${i}`, i === 1 || i === 7 ? 'picker' : 'nobody'));
    const target = final();
    const done = pasteQuestion(target, 'final', tile('new', { cards }), null)!;
    expect(target.cards!.map(slideText)).toEqual(cards.slice(0, MAX_CARDS).map(slideText));
    expect(done).toMatchObject({ nobody: ['Card 2'], left: 2 });
  });

  it('leaves a partner clue’s line and a cover off the cards, and keeps a cover on the question', () => {
    const covered = () => ({ ...newImageEl('pic'), cover: { look: 'card' } }) as unknown as Clue['questionSlide']['elements'][number];
    const c = tile('new', { type: 'partner', cards: [{ ...card('a', 'giver', 'Half'), hint: 'For {guesser}', elements: [covered()] }] });
    c.questionSlide.elements.push(covered());
    const target = tiebreaker();
    pasteQuestion(target, 'tiebreaker', c, null);
    expect(target.cards![0]).toMatchObject({ name: 'Half', to: 'nobody' });
    expect(target.cards![0]).not.toHaveProperty('hint');
    expect(target.cards![0].elements[0]).not.toHaveProperty('cover');
    expect(target.questionSlide.elements.at(-1)).toHaveProperty('cover');
  });

  it('a partner clue refuses it', () => {
    const target = tile('old', { type: 'partner' });
    const before = JSON.stringify(target);
    expect(pasteRefused(target)).toBe(PARTNER_REFUSES);
    expect(pasteQuestion(target, 'tile', tile('new'), null)).toBeNull();
    expect(JSON.stringify(target)).toBe(before);
    for (const type of ['standard', 'dailyDouble', 'wheel', 'dice'] as const) expect(pasteRefused({ type })).toBe('');
  });

  it('takes Empty off a tile, and says so', () => {
    const empty = tile('old', { empty: true });
    expect(pasteQuestion(empty, 'tile', tile('new'), null)).toMatchObject({ empty: true });
    expect(empty).not.toHaveProperty('empty');
  });

  it('an answer onto a 📽️ Just slides tile makes it Standard; with none it stays as it is', () => {
    const slides = tile('old', { empty: true, noAnswer: true });
    expect(pasteQuestion(slides, 'tile', tile('new'), null)).toMatchObject({ empty: true, step: 'standard' });
    expect([slides.type, 'noAnswer' in slides, words(slides)[1]]).toEqual(['standard', false, words(tile('new'))[1]]);
    const stays = tile('old', { noAnswer: true });
    const done = pasteQuestion(stays, 'tile', { ...tile('new'), answerSlide: newClue().answerSlide }, null)!;
    expect([done.step, stays.noAnswer]).toEqual([undefined, true]);
    // (An answer that's only a picture is an answer.)
    const pic = { ...newClue(), answerSlide: { background: {}, elements: [newImageEl('pic')] } };
    expect(pasteQuestion(stays, 'tile', pic, null)!.step).toBe('standard');
  });

  it('an answer onto an older tile of another type brings its answer step back, its type kept', () => {
    const old = tile('old', { type: 'dailyDouble', noAnswer: true });
    expect(pasteQuestion(old, 'tile', tile('new'), null)!.step).toBe('again');
    expect([old.type, 'noAnswer' in old]).toEqual(['dailyDouble', false]);
    // (A 💰 wager tile has its answer whatever mark is left on it: nothing changed, nothing said.)
    expect(pasteQuestion(tile('old', { wager: true, noAnswer: true }), 'tile', tile('new'), null)!.step).toBeUndefined();
  });

  it('from a tile with no answer step no answer comes, nor what it used, anywhere', () => {
    for (const [more, says] of [
      [{}, 'slides'],
      [{ type: 'dailyDouble' }, 'older'],
    ] as const) {
      const from = tile('new', { noAnswer: true, ...more });
      from.answerSlide.elements.push(newImageEl('kept'));
      for (const [to, home] of [
        [tile('old'), 'tile'],
        [final(), 'final'],
        [tiebreaker(), 'tiebreaker'],
        [tile('old', { noAnswer: true }), 'tile'],
      ] as const) {
        const was = playsNoAnswer(to as Clue);
        let seen = '';
        const done = pasteQuestion(to, home, from, null, (q) => ((seen = JSON.stringify(q)), q))!;
        expect([done.noAnswer, done.step]).toEqual([says, undefined]);
        expect(slideHasContent(to.answerSlide)).toBe(false);
        expect(slideText(to.questionSlide)).toBe(slideText(from.questionSlide));
        expect(seen).not.toContain('kept');
        expect(playsNoAnswer(to as Clue)).toBe(was);
      }
    }
    // (A 💰 wager tile's mark is unused: its answer comes.)
    const done = pasteQuestion(final(), 'final', tile('new', { wager: true, noAnswer: true }), null)!;
    expect(done.noAnswer).toBeUndefined();
  });

  it('brings choices only from a home that uses them, and says when they wait', () => {
    const onto = (target: FinalRound | Tiebreaker | Clue, home: QuestionHome, clue: Clue, from: 'final' | null = null) => {
      const done = pasteQuestion(target, home, clue, from)!;
      return [!!target.choices, done.waiting];
    };
    expect(onto(final(), 'final', tile('new'))).toEqual([true, undefined]);
    // Ones a tile still holds with ✍ off (where its editor doesn't show them), and those of another kind of tile.
    expect(onto(final(), 'final', tile('new', { everyone: false }))).toEqual([false, undefined]);
    expect(onto(final(), 'final', tile('new', { type: 'dailyDouble' }))).toEqual([false, undefined]);
    expect(onto(tile(), 'tile', questionAsClue(final('new', { phoneAnswersOff: true })), 'final')).toEqual([false, undefined]);
    expect(onto(final('old', { phoneAnswersOff: true }), 'final', tile('new'))).toEqual([true, 'tick']);
    expect(onto(tiebreaker('old', { everyone: false }), 'tiebreaker', tile('new'))).toEqual([true, 'tick']);
    expect(onto(tile('old', { everyone: false }), 'tile', tile('new'))).toEqual([true, 'tick']);
    expect(onto(tile('old', { type: 'dailyDouble' }), 'tile', tile('new'))).toEqual([true, 'standard']);
    // A 📽️ Just slides tile uses none, its ✍ ticked or not: it keeps its own, and those that come (with no answer) wait.
    expect(onto(final(), 'final', tile('new', { noAnswer: true }))).toEqual([false, undefined]);
    const unanswered = { ...tile('new'), answerSlide: newClue().answerSlide };
    for (const everyone of [true, false]) expect(onto(tile('old', { noAnswer: true, everyone }), 'tile', unanswered)).toEqual([true, 'standard']);
    // (With an answer it's a Standard tile at once: only the tick can be missing.)
    expect(onto(tile('old', { noAnswer: true }), 'tile', tile('new'))).toEqual([true, undefined]);
    expect(onto(tile('old', { noAnswer: true, everyone: false }), 'tile', tile('new'))).toEqual([true, 'tick']);
  });

  it('only what the five parts use is asked to come along', () => {
    let seen: Question | undefined;
    pasteQuestion(final(), 'final', tile('new', { type: 'wheel', wheelId: 'w' }), null, (q) => (seen = q));
    expect(Object.keys(seen!).filter((k) => !PARTS.includes(k))).toEqual([]);
  });

  it('a button that shows an item of the question shows the copy’s', () => {
    const c = tile('new');
    const pic = newImageEl('pic');
    c.questionSlide.elements.push(pic);
    (c.answerSlide.elements[0] as unknown as { actions: unknown[] }).actions = [{ id: 'b', do: 'reveal', item: pic.id }];
    const target = final();
    pasteQuestion(target, 'final', c, null);
    const aimed = (target.answerSlide.elements[0] as unknown as { actions: { item: string }[] }).actions[0].item;
    expect(aimed).toBe(target.questionSlide.elements.at(-1)!.id);
    expect(aimed).not.toBe(pic.id);
  });
});

describe('a whole clue pasted on a tile (📋 Paste clue here)', () => {
  it('a Final’s copy keeps no card for everyone playing', () => {
    const c = copyClue(questionAsClue(final('new', { cards: [card('a', 'playing'), card('b', 'nobody'), card('c', 'playing', 'Leader hint')] })));
    expect(mapCards(c.cards!, goesToIn('tile', c))).toEqual(['Card 1', 'Leader hint']);
    expect(c.cards!.map((x) => x.to)).toEqual(['nobody', 'nobody', 'nobody']);
  });

  it('a tile’s copy has only who a tile has', () => {
    const c = copyClue(tile('new', { cards: TILE_GOES_TO.map((to, i) => card(`c${i}`, to)) }));
    expect(mapCards(c.cards!, goesToIn('tile', c))).toEqual([]);
    expect(c.cards!.map((x) => x.to)).toEqual(TILE_GOES_TO);
  });
});

describe('the game’s Finals, to pick one by name', () => {
  it('each by its name, two of one name with the round each is', () => {
    const named = (name: string): FinalRound => ({ ...newFinalRound(), name });
    expect(finalsNamed([newRound('Round 1', 1)])).toEqual([]);
    const [a, b, c] = [named(''), named('Final round 2'), named('Final Jeopardy!')];
    expect(finalsNamed([newRound('Round 1', 1), a, b]).map((f) => f.name)).toEqual(['Final Jeopardy!', 'Final round 2']);
    const all = finalsNamed([newRound('Round 1', 1), a, b, newRound('Round 2', 2), c]);
    expect(all.map((f) => f.name)).toEqual(['Final Jeopardy! (round 2)', 'Final round 2', 'Final Jeopardy! (round 5)']);
    expect(all[2].round).toBe(c);
  });
});

describe('what a paste’s note says', () => {
  it('names the cards, the marks, and choices that wait', () => {
    expect(nobodyWords([])).toBe('');
    expect(nobodyWords(['Card 2'])).toBe('1 card now goes to nobody: Card 2');
    expect(pastedWords({ nobody: [], left: 0 })).toEqual([]);
    expect(pastedWords({ nobody: ['Leader hint', 'Clue 2'], left: 2, empty: true, waiting: 'tick' })).toEqual([
      '2 cards now go to nobody: Leader hint, Clue 2',
      '2 cards left out (a question holds 6)',
      'the tile is no longer Empty',
      'its choices show once ✍ is ticked',
    ]);
    expect(pastedWords({ nobody: [], left: 1, empty: true, step: 'standard', waiting: 'standard' })).toEqual([
      '1 card left out (a question holds 6)',
      'the tile is no longer Empty',
      'the tile is Standard now: the question has an answer',
      'its choices show once the tile is Standard with ✍ ticked',
    ]);
    expect(pastedWords({ nobody: [], left: 0, step: 'again' })).toEqual(['the tile has an answer step again']);
    expect(pastedWords({ nobody: [], left: 0, noAnswer: 'slides' })).toEqual(['no answer came with it (a Just slides tile)']);
    expect(pastedWords({ nobody: [], left: 0, noAnswer: 'older' })).toEqual(['no answer came with it (its tile has no answer step)']);
  });

  it('knows when there was something to replace', () => {
    expect(questionHasContent(newFinalRound())).toBe(false);
    expect(questionHasContent({ ...newFinalRound(), cards: [card('a', 'nobody')] })).toBe(true);
    expect(questionHasContent({ ...newFinalRound(), hostNotes: 'x' })).toBe(true);
    expect(questionHasContent(final())).toBe(true);
  });
});
