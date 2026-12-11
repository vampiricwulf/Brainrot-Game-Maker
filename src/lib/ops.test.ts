import { describe, expect, it } from 'vitest';
import { jeopardyGame } from './testgame';
import {
  gameRules,
  dailyDoublesPlaced,
  isJustSlides,
  isWagerTile,
  newClue,
  newFinalRound,
  newImageEl,
  newTextEl,
  newRound,
  setSlideText,
  slideText,
  textSlide,
  type Clue,
  type FinalRound,
  type TextEl,
  type BoardRound,
  type Game,
} from './model';
import { clueSlides, followClueText, keepCardTitles, lookOf, makeClueText } from './cluetext';
import { ANY_SERVER, phoneCard } from './phonecard';
import { addCard, setPartnerGame } from './partner';
import { newBoardGameRound } from './boardgame';
import { scattered, type BoardName } from './placement.fixtures';

const board = (g: Game, i: number = 0) => g.rounds[i] as BoardRound;
import {
  addCategory,
  addClueSlide,
  cardFromAnswer,
  categoryHasContent,
  clearClue,
  clone,
  clueClearable,
  clueHasContent,
  copyClue,
  deleteRow,
  insertRow,
  moveRow,
  pasteCategory,
  randomizePartnerTiles,
  neighbourClue,
  noPassBadge,
  noPassFixed,
  ownTextTargets,
  reidRound,
  restyle,
  rowStep,
  scaleValues,
  setClueType,
  setNoPass,
  setValuesHidden,
  followDailyDoubles,
  setRowCount,
  stepClue,
  swapClues,
  textStyleTargets,
} from './ops';

const mainText = (s: { elements: { kind: string }[] }) => s.elements.find((e) => e.kind === 'text') as TextEl;

describe('use this style elsewhere', () => {
  it('finds the main text of the chosen slides, never the source itself', () => {
    const game = jeopardyGame();
    game.rounds.push(newRound('Double', 2, [400, 800]));
    const round = board(game, 0);
    const from = mainText(round.categories[0].clues[0].questionSlide);
    expect(textStyleTargets(game, round, from, 'round-q')).toHaveLength(6 * 5 - 1);
    expect(textStyleTargets(game, round, from, 'round-qa')).toHaveLength(6 * 5 * 2 - 1);
    // Whole game: both rounds plus the final.
    expect(textStyleTargets(game, round, from, 'game-a')).toHaveLength(30 + 4 + 1);
    expect(textStyleTargets(game, null, from, 'game-q')).toHaveLength(30 + 4 + 1 - 1);
    // This category: its 5 clues (another category's clues are left alone).
    const cat = round.categories[0];
    expect(textStyleTargets(game, round, from, 'cat-q', cat)).toHaveLength(5 - 1);
    expect(textStyleTargets(game, round, from, 'cat-a', cat)).toHaveLength(5);
    const both = textStyleTargets(game, round, from, 'cat-qa', cat);
    expect(both).toHaveLength(5 * 2 - 1);
    expect(both).not.toContain(mainText(round.categories[1].clues[0].questionSlide));
    expect(textStyleTargets(game, round, from, 'cat-q', null)).toHaveLength(0);
  });

  it('“Everything in the whole game” reaches 🤫 cards (a tile’s, a Final’s and the tiebreaker’s), the other scopes leave them alone', () => {
    const game = jeopardyGame();
    const round = board(game, 0);
    const clue = round.categories[0].clues[1];
    const final = game.rounds.find((r): r is FinalRound => r.mode === 'final')!;
    game.tiebreaker = { questionSlide: textSlide(), answerSlide: textSlide() };
    const tileCard = addCard(clue)!;
    const finalCard = addCard(final, 'playing')!;
    const tbCard = addCard(game.tiebreaker, 'playing')!;
    const from = mainText(round.categories[0].clues[0].questionSlide);
    const cards = [mainText(tileCard), mainText(finalCard), mainText(tbCard)];
    const whole = textStyleTargets(game, round, from, 'game-qa');
    expect(whole).toEqual(expect.arrayContaining(cards));
    // It is every main text the clue text reaches, but the source.
    expect(whole).toHaveLength(clueSlides(game).length - 1);
    for (const scope of ['cat-q', 'cat-a', 'cat-qa', 'round-q', 'round-a', 'round-qa', 'game-q', 'game-a'])
      for (const c of cards) expect(textStyleTargets(game, round, from, scope, round.categories[0])).not.toContain(c);
  });

  it('“Everything in the whole game” keeps every 🤫 card’s title on the phones (keepCardTitles around the push)', () => {
    const game = jeopardyGame();
    const round = board(game, 0);
    const card = addCard(round.categories[0].clues[1])!;
    mainText(card).text = 'PARIS';
    card.elements.push({ ...newTextEl('It’s the capital', { x: 100, y: 800, w: 1720, h: 200 }), size: 90 });
    const lone = addCard(round.categories[0].clues[2])!;
    const from = mainText(round.categories[0].clues[0].questionSlide);
    Object.assign(from, { size: 72, italic: true });
    keepCardTitles(game, () => {
      restyle(from, textStyleTargets(game, round, from, 'game-qa'));
      makeClueText(game, from);
    });
    expect(phoneCard(game, card, ANY_SERVER)).toMatchObject({ title: 'PARIS', text: 'It’s the capital' });
    expect([mainText(card).size, mainText(card).italic, mainText(lone).size]).toEqual([newTextEl().size, true, 72]);
  });

  it('“Everything in the whole game” records the look in the theme: font, color and the rest, none as null', () => {
    const game = jeopardyGame();
    const from = mainText(board(game).categories[0].clues[0].questionSlide);
    Object.assign(from, { font: "'Oswald', sans-serif", color: '#ffcc00', size: 72, weight: 400, stroke: { color: '#000000', width: 8 } });
    from.shadow = undefined;
    makeClueText(game, from);
    expect([game.theme.clueFont, game.theme.clueColor]).toEqual(["'Oswald', sans-serif", '#ffcc00']);
    expect(game.theme.clueLook).toEqual(lookOf(from));
    expect(game.theme.clueLook).toMatchObject({ size: 72, weight: 400, stroke: { color: '#000000', width: 8 }, shadow: null, glow: null, background: null });
    // The theme keeps a copy: the text changed later doesn't change it.
    from.stroke!.width = 1;
    expect(game.theme.clueLook!.stroke!.width).toBe(8);
  });

  it('restyles the targets and can put their old styles back, keeping the words', () => {
    const game = jeopardyGame();
    const round = board(game, 0);
    const from = mainText(round.categories[0].clues[0].questionSlide);
    from.color = '#ff00ff';
    from.size = 64;
    const target = mainText(round.categories[1].clues[0].questionSlide);
    target.text = 'Keep me';
    const undo = restyle(from, [target]);
    expect([target.color, target.size, target.text]).toEqual(['#ff00ff', 64, 'Keep me']);
    undo();
    expect([target.color, target.size, target.text]).toEqual(['#ffffff', 110, 'Keep me']);
  });

  it('in a Final round or the tiebreaker, “this round” is its own slides, not every board clue', () => {
    const game = jeopardyGame();
    const final = game.rounds.find((r): r is FinalRound => r.mode === 'final')!;
    final.extraSlides = [{ ...textSlide('More'), id: 'x1' }];
    const from = mainText(final.questionSlide);
    expect(ownTextTargets(final, from, 'round-q')).toEqual([mainText(final.extraSlides[0])]);
    expect(ownTextTargets(final, from, 'round-a')).toEqual([mainText(final.answerSlide)]);
    expect(ownTextTargets(final, from, 'round-qa')).toHaveLength(2);
    final.extraSlides = undefined;
    expect(ownTextTargets(final, from, 'round-q')).toHaveLength(0);
  });
});

describe('the quick Question / Answer boxes', () => {
  it('bring a deleted text box back on top of the rest, in the clue text font and colour', () => {
    const game = jeopardyGame();
    game.theme.clueFont = "'Anton', Impact, sans-serif";
    game.theme.clueColor = '#ffcc00';
    const slide = board(game).categories[0].clues[0].questionSlide;
    const pic = newImageEl('m1');
    pic.zIndex = 3;
    slide.elements = [pic];
    const made = setSlideText(slide, 'Who painted the Mona Lisa?');
    expect(made?.zIndex).toBe(4);
    if (made) followClueText(game, [slide]);
    expect([made?.font, made?.color]).toEqual(["'Anton', Impact, sans-serif", '#ffcc00']);
    // Typing on in it changes its words only (a look given to it stays).
    made!.font = 'Arial, Helvetica, sans-serif';
    expect(setSlideText(slide, 'Who painted it?')).toBeUndefined();
    expect([slideText(slide), made!.font, slide.elements.length]).toEqual(['Who painted it?', 'Arial, Helvetica, sans-serif', 2]);
  });
});

describe('the clue editor walk (Prev / Next, Ctrl+Enter)', () => {
  it('goes down a category, then on to the next one, and stops at either end', () => {
    const round = newRound('R', 2, [100, 200]);
    expect(stepClue(round, { cat: 0, row: 0 }, 1)).toEqual({ cat: 0, row: 1 });
    expect(stepClue(round, { cat: 0, row: 1 }, 1)).toEqual({ cat: 1, row: 0 });
    expect(stepClue(round, { cat: 1, row: 0 }, -1)).toEqual({ cat: 0, row: 1 });
    expect(stepClue(round, { cat: 0, row: 0 }, -1)).toBeNull();
    expect(stepClue(round, { cat: 1, row: 1 }, 1)).toBeNull();
  });

  it('skips empty tiles, and has nowhere to go when only empty tiles are left that way', () => {
    const round = newRound('R', 2, [100, 200]);
    round.categories[0].clues[1].empty = true;
    expect(stepClue(round, { cat: 0, row: 0 }, 1)).toEqual({ cat: 1, row: 0 });
    expect(stepClue(round, { cat: 1, row: 0 }, -1)).toEqual({ cat: 0, row: 0 });
    round.categories[1].clues[0].empty = true;
    round.categories[1].clues[1].empty = true;
    expect(stepClue(round, { cat: 0, row: 0 }, 1)).toBeNull();
  });
});

describe("the clue editor's Alt+arrows", () => {
  it('go up and down a category and across a row, like the board, skipping empty tiles', () => {
    const round = newRound('R', 3, [100, 200, 300]);
    expect(neighbourClue(round, { cat: 0, row: 0 }, 0, 1)).toEqual({ cat: 0, row: 1 });
    expect(neighbourClue(round, { cat: 0, row: 0 }, 0, -1)).toBeNull();
    expect(neighbourClue(round, { cat: 0, row: 2 }, 1, 0)).toEqual({ cat: 1, row: 2 });
    round.categories[1].clues[2].empty = true;
    expect(neighbourClue(round, { cat: 0, row: 2 }, 1, 0)).toEqual({ cat: 2, row: 2 });
    expect(neighbourClue(round, { cat: 2, row: 2 }, 1, 0)).toBeNull();
    round.categories[2].clues[1].empty = true;
    expect(neighbourClue(round, { cat: 2, row: 0 }, 0, 1)).toEqual({ cat: 2, row: 2 });
  });
});

describe('moving clues around the board', () => {
  it('swaps two tiles with everything on them, and the row values stay', () => {
    const round = newRound('R', 2, [100, 200]);
    const a = round.categories[0].clues[0];
    const b = round.categories[1].clues[1];
    setSlideText(a.questionSlide, 'Who is Pepe?');
    a.type = 'dailyDouble';
    b.empty = true;
    swapClues(round, { cat: 0, row: 0 }, { cat: 1, row: 1 });
    expect(round.categories[1].clues[1]).toBe(a);
    expect(round.categories[0].clues[0]).toBe(b);
    expect(round.values).toEqual([100, 200]);
  });

  it('copies a clue with fresh ids, leaving the original alone', () => {
    const round = newRound('R', 2, [100, 200]);
    const a = round.categories[0].clues[0];
    setSlideText(a.answerSlide, 'Pepe');
    a.hostNotes = 'frog';
    const copy = copyClue(a);
    expect(copy.id).not.toBe(a.id);
    expect(copy.answerSlide.elements[0].id).not.toBe(a.answerSlide.elements[0].id);
    expect([slideText(copy.answerSlide), copy.hostNotes]).toEqual(['Pepe', 'frog']);
    copy.hostNotes = 'toad';
    expect(a.hostNotes).toBe('frog');
  });

  it('clears what was written on a clue, keeping its main text style, type and value', () => {
    const round = newRound('R', 1, [100]);
    const c = round.categories[0].clues[0];
    setSlideText(c.questionSlide, 'Q');
    const main = c.questionSlide.elements[0] as TextEl;
    main.color = '#ff0000';
    c.questionSlide.elements.push({ ...main, id: 'x', text: 'extra' });
    c.questionSlide.background = { color: '#123456' };
    setSlideText(c.answerSlide, 'A');
    c.hostNotes = 'n';
    c.tileFace = { text: 'face' };
    c.type = 'dailyDouble';
    c.value = 999;
    clearClue(c);
    expect(clueHasContent(c)).toBe(false);
    // ✍ multiple choices with words are written content too (empty ones aren't).
    c.choices = [
      { id: 'a', text: '' },
      { id: 'b', text: ' ' },
    ];
    expect(clueClearable(c)).toBe(false);
    c.choices[1].text = 'Oslo';
    expect([clueClearable(c), clueHasContent(c)]).toEqual([true, true]);
    clearClue(c);
    expect(c.choices).toBeUndefined();
    expect(c.questionSlide.elements).toHaveLength(1);
    expect((c.questionSlide.elements[0] as TextEl).color).toBe('#ff0000');
    expect([c.type, c.value, c.hostNotes, c.tileFace]).toEqual(['dailyDouble', 999, undefined, undefined]);
  });

  it('a text box’s 💠 prize stays its own: ＋ Add slide’s empty box and a cleared one give nothing, in the same style', () => {
    const c = newRound('R', 1, [100]).categories[0].clues[0];
    setSlideText(c.questionSlide, 'You found 3 Tickets!');
    const main = c.questionSlide.elements[0] as TextEl;
    Object.assign(main, { color: '#ff0000', gives: { token: 'tix', qty: 3 } });
    addClueSlide(c, 0);
    const added = c.extraSlides![0].elements[0] as TextEl;
    expect([added.text, added.color, 'gives' in added]).toEqual(['', '#ff0000', false]);
    expect(main.gives).toEqual({ token: 'tix', qty: 3 });
    clearClue(c);
    const left = c.questionSlide.elements[0] as TextEl;
    expect([left.text, left.color, 'gives' in left]).toEqual(['', '#ff0000', false]);
  });
});

describe('rows anywhere', () => {
  const names = (round: BoardRound) => round.categories.map((cat) => cat.clues.map((c) => slideText(c.questionSlide) || '-').join(''));
  const board3 = () => {
    const round = newRound('R', 2, [100, 200, 300]);
    round.categories.forEach((cat, ci) => cat.clues.forEach((c, r) => setSlideText(c.questionSlide, String.fromCharCode(97 + ci * 3 + r))));
    return round;
  };

  it('inserts a row: the clues below move down, and the values stay by position with one more at the bottom', () => {
    const round = board3();
    expect(insertRow(round, 1)).toBe(true);
    expect(names(round)).toEqual(['a-bc', 'd-ef']);
    expect(round.values).toEqual([100, 200, 300, 400]);
    while (round.values.length < 10) insertRow(round, 0);
    expect(insertRow(round, 0)).toBe(false);
  });

  it('deletes a row: the clues below move up, and the bottom value goes', () => {
    const round = board3();
    expect(deleteRow(round, 0)).toBe(true);
    expect(names(round)).toEqual(['bc', 'ef']);
    expect(round.values).toEqual([100, 200]);
    deleteRow(round, 0);
    expect(deleteRow(round, 0)).toBe(false);
  });

  it('moves a row of clues, the values stay', () => {
    const round = board3();
    expect(moveRow(round, 2, 0)).toBe(true);
    expect(names(round)).toEqual(['cab', 'fde']);
    expect(round.values).toEqual([100, 200, 300]);
    expect(moveRow(round, 0, 3)).toBe(false);
  });
});

describe('what shrinking a board would lose', () => {
  it('counts written clues, notes, tile faces, images and names of your own, not a fresh category', () => {
    const round = newRound('R', 2, [100, 200]);
    const [a, b] = round.categories;
    expect(categoryHasContent(a)).toBe(false);
    expect(clueHasContent(a.clues[0])).toBe(false);
    mainText(a.clues[1].answerSlide).text = 'An answer';
    expect(clueHasContent(a.clues[1])).toBe(true);
    expect(categoryHasContent(a)).toBe(true);
    b.clues[0].hostNotes = 'say it slowly';
    expect(clueHasContent(b.clues[0])).toBe(true);
    b.clues[0].hostNotes = undefined;
    b.clues[0].tileFace = { image: 'img1' };
    expect(clueHasContent(b.clues[0])).toBe(true);
    b.clues[0].tileFace = undefined;
    expect(categoryHasContent(b)).toBe(false);
    // (A name the board made up between others, too.)
    b.title = 'New category 2';
    expect(categoryHasContent(b)).toBe(false);
    b.title = 'Movies';
    expect(categoryHasContent(b)).toBe(true);
    b.title = '';
    b.image = 'img2';
    expect(categoryHasContent(b)).toBe(true);
  });
});

describe('new rows and categories', () => {
  it("a new row adds the board's most common step, whether inserted or from the Rows box", () => {
    expect(rowStep([200, 400, 600, 800, 1000])).toBe(200);
    // One odd gap doesn't decide it, at either end.
    expect(rowStep([100, 300, 400, 500])).toBe(100);
    expect(rowStep([100, 200, 300, 500])).toBe(100);
    expect(rowStep([300])).toBe(300);
    expect(rowStep([])).toBe(100);
    const a = newRound('R', 2, [100, 300, 400, 500]);
    const b = newRound('R', 2, [100, 300, 400, 500]);
    insertRow(a, 0);
    setRowCount(b, 5);
    expect(a.values).toEqual([100, 300, 400, 500, 600]);
    expect(b.values).toEqual(a.values);
  });

  it('names a new category by where it goes: the next number at the end, "New category" between others', () => {
    const round = newRound('R', 6);
    addCategory(round);
    expect(round.categories[6].title).toBe('Category 7');
    addCategory(round, 0);
    expect(round.categories[0].title).toBe('New category');
    addCategory(round, 3);
    expect(round.categories[3].title).toBe('New category 2');
    round.categories[8].title = 'Category 10';
    addCategory(round);
    expect(round.categories.map((c) => c.title).slice(-2)).toEqual(['Category 10', 'Category 11']);
  });

  it('a Daily Double placed by hand raises the ⭐ count when the board has more than it says', () => {
    const round = newRound('R', 3);
    setClueType(round, round.categories[0].clues[0], 'dailyDouble');
    expect(round.dailyDoubleCount ?? 1).toBe(1);
    setClueType(round, round.categories[1].clues[0], 'dailyDouble');
    expect(round.dailyDoubleCount).toBe(2);
    // Taking one off leaves the count as it is.
    setClueType(round, round.categories[1].clues[0], 'standard');
    expect(round.dailyDoubleCount).toBe(2);
  });

  it('a Daily Double copied or pasted onto another tile raises the ⭐ count too', () => {
    const round = newRound('R', 3);
    setClueType(round, round.categories[0].clues[0], 'dailyDouble');
    round.categories[2].clues[1] = copyClue(round.categories[0].clues[0]);
    followDailyDoubles(round);
    expect(round.dailyDoubleCount).toBe(2);
  });
});

describe('🤝 partner clues on the board', () => {
  const partnerTile = () => {
    const round = newRound('R', 2, [200, 400]);
    const clue = round.categories[0].clues[0];
    setClueType(round, clue, 'partner');
    return { round, clue };
  };

  it('a tile made a partner clue starts as Describe it with one empty card and a 45 s countdown', () => {
    const { round, clue } = partnerTile();
    expect(clue.partner).toEqual(gameRules('describe'));
    expect(clue.cards!.map((c) => c.to)).toEqual(['giver']);
    expect(clue.timerSeconds).toBe(45);
    // Never a Daily Double.
    expect(round.dailyDoubleCount).toBeUndefined();
  });

  it('changing the type away keeps the rules and cards, so changing back restores them', () => {
    const { round, clue } = partnerTile();
    clue.partner!.giver = 'picker';
    setSlideText(clue.cards![0], 'Shrek');
    clue.timerSeconds = null;
    setClueType(round, clue, 'standard');
    expect([clue.partner?.giver, slideText(clue.cards![0])]).toEqual(['picker', 'Shrek']);
    setClueType(round, clue, 'partner');
    expect([clue.partner?.giver, slideText(clue.cards![0]), clue.timerSeconds]).toEqual(['picker', 'Shrek', null]);
  });

  it('a partner clue only tried goes back without its empty card, the game’s own rules and their countdown', () => {
    const { round, clue } = partnerTile();
    setClueType(round, clue, 'standard');
    expect([clue.cards, clue.partner, clue.timerSeconds]).toEqual([undefined, undefined, undefined]);
    // Rules the host changed stay (and their countdown), though the card is empty.
    setClueType(round, clue, 'partner');
    clue.partner!.giver = 'picker';
    setClueType(round, clue, 'dailyDouble');
    expect([clue.cards, clue.partner?.giver, clue.timerSeconds]).toEqual([undefined, 'picker', 45]);
    // Made one again, it gets its rules back and a new starting card.
    setClueType(round, clue, 'partner');
    expect([clue.cards?.length, clue.partner?.giver]).toEqual([1, 'picker']);
  });

  it('one only tried with another game (no countdown of its own) loses the 45 s it got as Describe it too', () => {
    for (const game of ['help', 'split'] as const) {
      const { round, clue } = partnerTile();
      setPartnerGame(clue, game);
      expect(clue.timerSeconds).toBe(45);
      setClueType(round, clue, 'standard');
      expect([clue.cards, clue.partner, clue.timerSeconds]).toEqual([undefined, undefined, undefined]);
    }
  });

  it('a tile whose only content is a card has content (Clear, drags and imports see it)', () => {
    const { clue } = partnerTile();
    expect(clueHasContent(clue)).toBe(false);
    setSlideText(clue.cards![0], 'Shrek');
    expect(clueHasContent(clue)).toBe(true);
    // A card's name only: the host's work too.
    const named = partnerTile().clue;
    named.cards![0].name = 'Clue tip';
    expect(clueHasContent(named)).toBe(true);
  });

  it('a partner clue whose empty card the host named keeps it, and its rules, when its type changes away', () => {
    const { round, clue } = partnerTile();
    clue.cards![0].name = 'Clue tip';
    setClueType(round, clue, 'standard');
    expect(clue.cards!.map((c) => c.name)).toEqual(['Clue tip']);
    expect(clue.partner).toEqual(gameRules('describe'));
    setClueType(round, clue, 'partner');
    expect(clue.cards!.map((c) => c.name)).toEqual(['Clue tip']);
  });

  it('clearing empties the cards but keeps them, who they go to and the rules', () => {
    const { clue } = partnerTile();
    clue.cards![0].to = 'both';
    setSlideText(clue.cards![0], 'Shrek');
    clue.cards![0].elements.push(newImageEl('pic'));
    clue.cards![0].name = 'Clue tip';
    const id = clue.cards![0].id;
    clearClue(clue);
    expect(clue.cards).toHaveLength(1);
    expect([clue.cards![0].id, clue.cards![0].to, slideText(clue.cards![0]), clue.cards![0].elements.length, clue.cards![0].name]).toEqual([
      id,
      'both',
      '',
      1,
      'Clue tip',
    ]);
    expect(clue.type).toBe('partner');
    expect(clue.partner).toEqual(gameRules('describe'));
  });

  it('⌫ Clear clue has nothing to take out of a tile whose only content is a named card (it keeps names)', () => {
    const { clue } = partnerTile();
    clue.cards![0].name = 'Only a name';
    expect([clueHasContent(clue), clueClearable(clue)]).toEqual([true, false]);
    setSlideText(clue.cards![0], 'Shrek');
    expect(clueClearable(clue)).toBe(true);
    clearClue(clue);
    expect([clueHasContent(clue), clueClearable(clue)]).toEqual([true, false]);
    clue.hostNotes = 'Say it slowly';
    expect(clueClearable(clue)).toBe(true);
  });

  it('a copied clue, or a copied round, gets fresh ids for its cards and their items', () => {
    const { round, clue } = partnerTile();
    clue.cards![0].elements.push(newImageEl('pic'));
    const ids = (c: Clue) => c.cards!.flatMap((card) => [card.id, ...card.elements.map((e) => e.id)]);
    clue.cards![0].name = 'Clue tip';
    const copy = copyClue(clue);
    expect(copy.cards![0].elements[1]).toMatchObject({ kind: 'image', media: 'pic' });
    expect(copy.cards![0].name).toBe('Clue tip');
    expect(ids(copy).some((id) => ids(clue).includes(id))).toBe(false);
    const again = reidRound(clone(round));
    expect(ids(again.categories[0].clues[0]).some((id) => ids(clue).includes(id))).toBe(false);
    expect(again.categories[0].clues[0].cards![0].to).toBe('giver');
  });
});

describe('a Final’s 🤫 cards', () => {
  it('a copied Final (Duplicate round, Paste, Import) gets fresh ids for its cards and their items, names kept', () => {
    const final = newFinalRound();
    const card = addCard(final, 'playing')!;
    card.name = 'Leader hint';
    card.elements.push(newImageEl('pic'));
    const ids = (r: FinalRound) => (r.cards ?? []).flatMap((c) => [c.id, ...c.elements.map((e) => e.id)]);
    const copy = reidRound(clone(final));
    expect(ids(copy)).toHaveLength(3);
    expect(ids(copy).some((id) => ids(final).includes(id))).toBe(false);
    expect(copy.cards![0]).toMatchObject({ name: 'Leader hint', to: 'playing' });
    expect(copy.cards![0].elements[1]).toMatchObject({ kind: 'image', media: 'pic' });
  });

  it('⧉ Same as the answer copies the Final’s answer onto its card, once', () => {
    const final = newFinalRound();
    setSlideText(final.answerSlide, 'Shrek');
    const card = addCard(final, 'playing')!;
    cardFromAnswer(final, card);
    expect(slideText(card)).toBe('Shrek');
    expect(card.elements[0].id).not.toBe(final.answerSlide.elements[0].id);
    setSlideText(final.answerSlide, 'Donkey');
    expect(slideText(card)).toBe('Shrek');
    // (A card can't be uncovered in play: the answer's covers stay behind.)
    final.answerSlide.elements[0].cover = { look: 'card' };
    cardFromAnswer(final, card);
    expect(card.elements[0].cover).toBeUndefined();
    expect(final.answerSlide.elements[0].cover).toEqual({ look: 'card' });
  });

  it('take the game’s clue text, as a tile’s do', () => {
    const g = jeopardyGame();
    const final = g.rounds[1] as FinalRound;
    const card = addCard(final, 'playing')!;
    expect(clueSlides(g)).toContain(card);
    g.theme.clueFont = 'Comic Neue';
    followClueText(g);
    expect(mainText(card).font).toBe('Comic Neue');
  });
});

describe('a category copied and pasted', () => {
  it('takes its name, picture and clues, with ids of their own, the column keeping its place and id', () => {
    const g = jeopardyGame();
    const r = board(g);
    const from = clone(r.categories[0]);
    from.title = 'Memes';
    from.image = 'img1';
    from.clues[0].value = 250;
    setSlideText(from.clues[0].questionSlide, 'Who is Pepe?');
    const target = r.categories[2];
    target.imageFit = 'cover';
    const id = target.id;
    expect(pasteCategory(r, 2, from)).toBe(0);
    const cat = r.categories[2];
    expect(cat.id).toBe(id);
    expect(cat.title).toBe('Memes');
    expect(cat.image).toBe('img1');
    expect(cat.imageFit).toBeUndefined();
    expect(cat.clues).toHaveLength(r.values.length);
    expect(slideText(cat.clues[0].questionSlide)).toBe('Who is Pepe?');
    expect(cat.clues[0].value).toBe(250);
    expect(cat.clues.map((c) => c.id).some((x) => from.clues.some((c) => c.id === x))).toBe(false);
    // (The copy is its own: changing it later leaves what was pasted.)
    setSlideText(from.clues[0].questionSlide, 'Changed');
    expect(slideText(cat.clues[0].questionSlide)).toBe('Who is Pepe?');
  });
  it('fills a taller board with empty tiles, and says how many of a taller category didn’t fit', () => {
    const g = jeopardyGame();
    const r = board(g);
    const rows = r.values.length;
    const short = clone(r.categories[0]);
    short.clues = short.clues.slice(0, 2);
    expect(pasteCategory(r, 1, short)).toBe(0);
    expect(r.categories[1].clues).toHaveLength(rows);
    expect(r.categories[1].clues.slice(2).every((c) => !clueHasContent(c))).toBe(true);
    const tall = clone(r.categories[0]);
    for (let i = 0; i < 3; i++) tall.clues.push(copyClue(tall.clues[0]));
    expect(pasteCategory(r, 1, tall)).toBe(3);
    expect(r.categories[1].clues).toHaveLength(rows);
  });
});

describe('🚫 No Pass on a tile', () => {
  it("is the author's on an ordinary buzz-in tile, and fixed on (with why) where everyone in it plays anyway", () => {
    const clue = newClue();
    expect(noPassFixed(clue)).toBe('');
    for (const type of ['wheel', 'dice'] as const) expect(noPassFixed({ ...clue, type })).toBe('');
    expect(noPassFixed({ ...clue, type: 'dailyDouble' })).toMatch(/Daily Double/);
    expect(noPassFixed({ ...clue, type: 'partner' })).toMatch(/partner clue/);
    expect(noPassFixed({ ...clue, everyone: true })).toMatch(/✍/);
    // (A ✍ tick a 📽️ Just slides tile keeps has no effect: its players buzz, once U opens the buzzers.)
    expect(noPassFixed({ ...clue, everyone: true, noAnswer: true })).toBe('');
  });
  it('sets and clears it (the field taken away, as in older games)', () => {
    const clue = newClue();
    setNoPass(clue, true);
    expect(clue.mustPlay).toBe(true);
    setNoPass(clue, false);
    expect('mustPlay' in clue).toBe(false);
  });
  it('badges only the tiles the author ticked, never one where it is fixed on, nor an empty tile', () => {
    const clue: Clue = { ...newClue(), mustPlay: true };
    expect(noPassBadge(clue)).toBe(true);
    expect(noPassBadge({ ...clue, type: 'dice' })).toBe(true);
    expect(noPassBadge({ ...clue, everyone: true })).toBe(false);
    expect(noPassBadge({ ...clue, type: 'dailyDouble' })).toBe(false);
    expect(noPassBadge({ ...clue, type: 'partner' })).toBe(false);
    expect(noPassBadge({ ...clue, empty: true })).toBe(false);
    expect(noPassBadge(newClue())).toBe(false);
  });
});

describe('💰 an Everyone wagers tile', () => {
  it('is set by setClueType and taken off by any other Type, its cards going only where the tile sends them', () => {
    const round = newRound('R');
    const clue = round.categories[0].clues[0];
    Object.assign(clue, { everyone: true, noAnswer: true, mustPlay: true, onRight: [] });
    const [one, two] = [addCard(clue, 'picker')!, addCard(clue, 'nobody')!];
    setClueType(round, clue, 'standard', { wager: true });
    expect([clue.type, clue.wager, isWagerTile(clue)]).toEqual(['standard', true, true]);
    expect([one.to, two.to]).toEqual(['nobody', 'nobody']);
    // The rest of the tile is left as it is. (Not its "no answer step": a wager needs an answer.)
    expect(clue).toMatchObject({ everyone: true, mustPlay: true, onRight: [] });
    expect('noAnswer' in clue).toBe(false);
    one.to = 'playing';
    setClueType(round, clue, 'standard', { wager: true });
    expect(one.to).toBe('playing');
    setClueType(round, clue, 'standard');
    expect(['wager' in clue, one.to]).toEqual([false, 'nobody']);
    setClueType(round, clue, 'dailyDouble', { wager: true });
    expect([clue.type, clue.wager]).toEqual(['standard', true]);
    setClueType(round, clue, 'dice');
    expect([clue.type, 'wager' in clue]).toEqual(['dice', false]);
  });
  it('stays one when its clue is cleared', () => {
    const round = newRound('R');
    const clue = round.categories[0].clues[0];
    setClueType(round, clue, 'standard', { wager: true });
    setSlideText(clue.questionSlide, 'Q');
    clearClue(clue);
    expect([isWagerTile(clue), slideText(clue.questionSlide)]).toEqual([true, '']);
  });
  it('is played by everyone: No Pass is fixed on, with its own words, and no 🚫 badge', () => {
    const clue: Clue = { ...newClue(), wager: true, mustPlay: true };
    expect(noPassFixed(clue)).toBe('everyone plays an Everyone wagers tile');
    expect(noPassFixed({ ...clue, everyone: true })).toBe('everyone plays an Everyone wagers tile');
    expect([noPassBadge(clue), noPassBadge({ ...clue, everyone: true })]).toEqual([false, false]);
  });
});

describe('📽️ a Just slides tile', () => {
  it('is a Standard tile with no answer step, whatever Empty says, and never a wager tile', () => {
    for (const empty of [undefined, true] as const) {
      const is = (over: Partial<Clue>) => isJustSlides({ ...newClue(), ...(empty ? { empty } : {}), ...over });
      expect([is({}), is({ noAnswer: true }), is({ wager: true }), is({ wager: true, noAnswer: true })]).toEqual([false, true, false, false]);
      for (const type of ['dailyDouble', 'partner', 'wheel', 'dice'] as const)
        expect([is({ type }), is({ type, noAnswer: true })], type).toEqual([false, false]);
    }
  });

  /** A tile of a board with everything on it that a change of Type leaves alone (fields of later versions too). */
  const full = (over: Partial<Clue> = {}) => {
    const round = newRound('R');
    const clue = round.categories[0].clues[0];
    Object.assign(clue, { everyone: true, mustPlay: true, onRight: [], timerSeconds: 20, value: 0, tileFace: { text: 'Mystery' }, hideValue: true, ...over });
    setSlideText(clue.questionSlide, 'Q');
    setSlideText(clue.answerSlide, 'A');
    Object.assign(clue.questionSlide.elements[0], { gives: { token: 'mario' } });
    return { round, clue };
  };
  const KINDS = [
    ['standard', {}],
    ['dailyDouble', {}],
    ['wheel', {}],
    ['dice', {}],
    ['partner', {}],
    ['standard', { wager: true }],
  ] as const;

  it('is set by setClueType from each Type, which comes back whole; its answer slide is never touched', () => {
    for (const [type, opts] of KINDS) {
      const { round, clue } = full();
      if (type === 'partner') Object.assign(addCard(clue, 'giver')!, { name: 'Tip' });
      setClueType(round, clue, type, opts);
      const before = clone(clue);
      const answer = clone(clue.answerSlide);
      setClueType(round, clue, 'standard', { slides: true });
      expect([clue.type, clue.noAnswer, 'wager' in clue, isJustSlides(clue)], type).toEqual(['standard', true, false, true]);
      expect(clue.answerSlide, type).toEqual(answer);
      setClueType(round, clue, type, opts);
      expect('noAnswer' in clue, type).toBe(false);
      expect(clue, type).toEqual(before);
    }
  });

  it('takes its name over any type asked for with it, and a wager tile’s cards for everyone playing go to nobody', () => {
    const { round, clue } = full();
    setClueType(round, clue, 'standard', { wager: true });
    const card = addCard(clue, 'playing')!;
    setClueType(round, clue, 'dailyDouble', { slides: true });
    expect([clue.type, clue.noAnswer, 'wager' in clue, card.to]).toEqual(['standard', true, false, 'nobody']);
  });

  it('a Daily Double made one stays counted by its board’s ⭐ box as any change of Type leaves it', () => {
    const { round, clue } = full();
    round.dailyDoubleCount = 0;
    setClueType(round, clue, 'dailyDouble');
    expect(round.dailyDoubleCount).toBe(1);
    setClueType(round, clue, 'standard', { slides: true });
    expect(dailyDoublesPlaced(round)).toBe(0);
    // (The box keeps its number, as when one is made Standard.)
    expect(round.dailyDoubleCount).toBe(1);
  });

  it('a tile of another type ticked No answer before has an answer step again once its Type changes', () => {
    for (const type of ['dailyDouble', 'partner', 'wheel', 'dice'] as const) {
      const { round, clue } = full({ type, noAnswer: true });
      setClueType(round, clue, type === 'dice' ? 'wheel' : 'dice');
      expect('noAnswer' in clue, type).toBe(false);
    }
  });
});

describe('🙈 a tile’s hidden value', () => {
  it('goes where the tile’s Value goes: copied, cleared, of any Type and scaled, it stays; a new row has none', () => {
    const round = newRound('R', 2, [100, 200]);
    const clue = round.categories[0].clues[0];
    clue.hideValue = true;
    clue.tileFace = { text: 'Mystery' };
    expect(copyClue(clue).hideValue).toBe(true);
    clearClue(clue);
    expect([clue.hideValue, clue.tileFace]).toEqual([true, undefined]);
    for (const opts of [{ slides: true }, { wager: true }, {}]) {
      setClueType(round, clue, 'standard', opts);
      expect(clue.hideValue).toBe(true);
    }
    setClueType(round, clue, 'dailyDouble');
    scaleValues(round, 2);
    expect(clue.hideValue).toBe(true);
    insertRow(round, 0);
    expect(round.categories.map((c) => c.clues.map((cl) => !!cl.hideValue))).toEqual([
      [false, true, false],
      [false, false, false],
    ]);
  });

  it('a row or a category is hidden tile by tile, Empty tiles left as they are', () => {
    const round = newRound('R', 3, [100, 200]);
    const ticks = () => round.categories.map((c) => c.clues.map((cl) => !!cl.hideValue));
    round.categories[1].clues[1].empty = true;
    round.categories[2].clues[1].hideValue = true;
    expect(setValuesHidden(round, { row: 1 }, true)).toBe(1);
    expect(ticks()).toEqual([
      [false, true],
      [false, false],
      [false, true],
    ]);
    expect(setValuesHidden(round, { cat: 0 }, true)).toBe(1);
    expect(ticks()[0]).toEqual([true, true]);
    expect(setValuesHidden(round, { row: 1 }, false)).toBe(2);
    expect(setValuesHidden(round, { cat: 0 }, false)).toBe(1);
    expect(ticks().flat().some(Boolean)).toBe(false);
    // (Nothing left behind: only `true` is ever saved.)
    expect(round.categories.some((c) => c.clues.some((cl) => 'hideValue' in cl))).toBe(false);
  });
});

describe('a board game round copied (reidRound)', () => {
  it('its zones’ buttons get ids of their own, and a Send to follows the copy’s spaces and zones (MERGES-3-SPEC §Z.5)', () => {
    const round = newBoardGameRound('Race');
    round.zones.push({
      id: 'z',
      name: 'Shadow Realm',
      slide: textSlide(''),
      actions: [
        { id: 'e1', do: 'goto', space: round.spaces[0].id, who: 'ask' },
        { id: 'e2', do: 'goto', zone: 'z', who: 'ask' },
      ],
    });
    round.spaces[1].onLand = [{ id: 's1', do: 'goto', zone: 'z', who: 'ask' }];
    const copy = reidRound(clone(round));
    const [zone] = copy.zones;
    expect(zone.id).not.toBe('z');
    expect(zone.actions!.map((a) => a.id)).not.toContain('e1');
    expect(zone.actions![0]).toMatchObject({ space: copy.spaces[0].id });
    expect(copy.spaces[0].id).not.toBe(round.spaces[0].id);
    expect(zone.actions![1]).toMatchObject({ zone: zone.id });
    expect(copy.spaces[1].onLand![0]).toMatchObject({ zone: zone.id });
  });
});

describe('🤝 partner clues placed at random (randomizePartnerTiles)', () => {
  // [the board, keepExisting (both when they give the same), the seed, the board after, how many were placed]
  it.each<[BoardName, boolean[], number, string, number]>([
    ['empty tiles', [false, true], 1, 'P-.-. .-P.. --.-P .-...', 3],
    ['empty tiles', [false, true], 2024, 'P-.-P .-... --P-. .-...', 3],
    ['empty tiles', [false, true], 777777, '.-P-P P-... --.-. .-...', 3],
    ['✍ tiles', [false, true], 1, 'e-... --P.. ePe.. -....', 2],
    ['✍ tiles', [false, true], 2024, 'e-... --... ePe.. -.P..', 2],
    ['✍ tiles', [false, true], 777777, 'e-P.. --... e.e.. -P...', 2],
    ['hand-placed', [false], 1, 'D.d_. PPP_P .P-qD ...__', 5],
    ['hand-placed', [false], 2024, 'DPd_P PP._. ..-qD ..P__', 5],
    ['hand-placed', [false], 777777, 'DPd_. P.._P P.-qD ..P__', 5],
    ['hand-placed', [true], 1, 'D.d_. PPP_P ..pqD .P.__', 3],
    ['hand-placed', [true], 2024, 'D.d_P PPP_. ..pqD .P.__', 3],
    ['wager tiles', [false, true], 1, 'WWwP -W-P WPPP', 5],
    ['Just slides tiles', [false, true], 1, 'SPsP SSP- SPPS', 5],
    ['fewer spots than the count', [false, true], 1, '__- Pq- _P-', 2],
    ['fewer spots than the count', [false, true], 777777, '__- Pq- _P-', 2],
  ])('land on the same tiles for the same random numbers: %s, keepExisting %j, seed %i', (name, keeps, seed, grid, placed) => {
    // (The last: one random number asked for each one placed, none for a place not found.)
    for (const keep of keeps) expect(scattered(randomizePartnerTiles, 'partnerCount')(name, keep, seed)).toEqual([grid, placed, placed]);
  });
});
