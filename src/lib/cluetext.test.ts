import { describe, expect, it } from 'vitest';
import { jeopardyGame } from './testgame';
import { cardSlides, newRound, newTextEl, setSlideText, textSlide, type Action, type BoardRound, type Game, type TextEl } from './model';
import { addCard } from './partner';
import { ANY_SERVER, phoneCard } from './phonecard';
import {
  clueSlides,
  FACTORY_FONT,
  followClueLook,
  followClueText,
  followNewClueText,
  followQuestionButtons,
  lookOf,
  lookWords,
  setClueLook,
  setClueText,
  setTheme,
  textSlidesOf,
} from './cluetext';
import { CLUE_LOOK_KEYS, type ClueLook } from './theme';
import { addCategory, insertRow, randomizePartnerTiles, setClueType, STYLE_KEYS } from './ops';

const board = (g: Game) => g.rounds[0] as BoardRound;
/** A clue's main text (category i, its first clue's question). */
const main = (g: Game, i = 0) => board(g).categories[i].clues[0].questionSlide.elements[0] as TextEl;
const answer = (g: Game, i = 0) => board(g).categories[i].clues[0].answerSlide.elements[0] as TextEl;

/** A look with something other than a new text box's value in every field. */
const WHOLE: Required<ClueLook> = {
  size: 72,
  weight: 400,
  italic: true,
  underline: true,
  uppercase: false,
  align: 'left',
  vAlign: 'top',
  lineHeight: 1.5,
  letterSpacing: 4,
  stroke: { color: '#000000', width: 8 },
  shadow: null,
  glow: { color: '#39ff14', blur: 20 },
  background: { color: '#112233', padding: 10, radius: 4 },
  autoFit: false,
};

describe('the clue text, a whole look', () => {
  it('names every style field but the font and color (one list with Use this style elsewhere’s)', () => {
    expect([...CLUE_LOOK_KEYS].sort()).toEqual(STYLE_KEYS.filter((k) => k !== 'font' && k !== 'color').sort());
    expect(STYLE_KEYS).toHaveLength(16);
  });

  it('every one of the sixteen fields is followed by itself: a text with its own value keeps it, the others take the look', () => {
    for (const k of CLUE_LOOK_KEYS) {
      const g = jeopardyGame();
      // Category 1's clue has a look of its own in this field only (a value neither the theme's nor a new box's).
      const own = { ...newTextEl(), size: 50, weight: 300, italic: true, underline: true, uppercase: false, align: 'right', vAlign: 'bottom', lineHeight: 2 };
      Object.assign(own, { letterSpacing: -3, stroke: { color: '#abcdef', width: 3 }, shadow: { color: '#ff0000', x: 1, y: 1, blur: 9 } });
      Object.assign(own, { glow: { color: '#00ffff', blur: 5 }, background: { color: '#ffffff', padding: 1, radius: 1 }, autoFit: false });
      (main(g, 1) as unknown as Record<string, unknown>)[k] = JSON.parse(JSON.stringify((own as unknown as Record<string, unknown>)[k]));
      setClueLook(g, { [k]: WHOLE[k] });
      const want = WHOLE[k] ?? undefined;
      expect(main(g)[k], k).toEqual(want);
      expect(answer(g)[k], k).toEqual(want);
      expect(main(g, 1)[k], k).toEqual((own as unknown as Record<string, unknown>)[k]);
      // The other fields of that text still follow: a colour change reaches it.
      setClueText(g, 'color', '#ffcc00');
      expect(main(g, 1).color, k).toBe('#ffcc00');
    }
  });

  it('font and color are followed per field too: a clue with its own size still takes a new font', () => {
    const g = jeopardyGame();
    main(g, 1).size = 50;
    setClueLook(g, { size: 72 });
    setClueText(g, 'font', "'Oswald', sans-serif");
    expect([main(g, 1).size, main(g, 1).font]).toEqual([50, "'Oswald', sans-serif"]);
    expect([main(g).size, main(g).font]).toEqual([72, "'Oswald', sans-serif"]);
  });

  it('the texts that followed one look takes the next, and back to each clue’s own', () => {
    const g = jeopardyGame();
    const n = setClueLook(g, { size: 72, stroke: { color: '#000000', width: 8 } });
    expect(n).toBeGreaterThan(30);
    setClueLook(g, { size: 90 });
    expect([main(g).size, main(g).stroke]).toEqual([90, undefined]);
    setClueLook(g, undefined);
    expect(main(g).size).toBe(newTextEl().size);
    expect(g.theme.clueLook).toBeUndefined();
    // An empty look is none.
    setClueLook(g, {});
    expect(g.theme.clueLook).toBeUndefined();
  });

  it('null in the look takes an effect off (a new box’s shadow too); a field left out is each clue’s own', () => {
    const g = jeopardyGame();
    main(g, 1).stroke = { color: '#123456', width: 3 };
    expect(main(g).shadow).toBeDefined();
    setClueLook(g, { shadow: null, stroke: null });
    expect(main(g).shadow).toBeUndefined();
    // (The outline was the text's own, not a new box's: it keeps it.)
    expect(main(g, 1).stroke).toEqual({ color: '#123456', width: 3 });
    expect(main(g).size).toBe(newTextEl().size);
  });

  it('each text gets its own copy of an effect', () => {
    const g = jeopardyGame();
    setClueLook(g, { stroke: { color: '#000000', width: 8 } });
    main(g).stroke!.width = 2;
    expect(answer(g).stroke!.width).toBe(8);
    expect(g.theme.clueLook!.stroke!.width).toBe(8);
  });

  it('a new slide comes in the whole look, and a main text brought back too', () => {
    const g = jeopardyGame();
    setClueText(g, 'font', "'Oswald', sans-serif");
    setClueLook(g, WHOLE);
    const fresh = newRound('More');
    followClueText(g, [fresh.categories[0].clues[0].questionSlide]);
    const t = fresh.categories[0].clues[0].questionSlide.elements[0] as TextEl;
    expect(t.font).toBe("'Oswald', sans-serif");
    for (const k of CLUE_LOOK_KEYS) expect(t[k], k).toEqual(WHOLE[k] ?? undefined);
    const back = newTextEl('');
    followClueLook(g.theme, back);
    expect(lookOf(back)).toEqual(WHOLE);
    // No theme (a stage before a game is in): nothing changes.
    const none = newTextEl('');
    followClueLook(undefined, none);
    expect(none).toEqual({ ...newTextEl(''), id: none.id });
  });

  it('a look no text matches (it came back through an older app): a Theme change rewrites nothing, a new slide still comes in it', () => {
    const g = jeopardyGame();
    setClueLook(g, { size: 72 });
    // The older app changed every text's size there, and kept the look.
    for (const sl of clueSlides(g)) (sl.elements[0] as TextEl).size = 64;
    expect(setClueLook(g, { size: 80 })).toBe(0);
    expect(main(g).size).toBe(64);
    const fresh = newRound('More');
    followClueText(g, [fresh.categories[0].clues[0].questionSlide]);
    expect((fresh.categories[0].clues[0].questionSlide.elements[0] as TextEl).size).toBe(80);
  });

  it('a whole theme put on replaces the look, even with none', () => {
    const g = jeopardyGame();
    setTheme(g, { ...g.theme, clueLook: { size: 72, weight: 400 } });
    expect([main(g).size, main(g).weight, g.theme.clueLook]).toEqual([72, 400, { size: 72, weight: 400 }]);
    setTheme(g, { ...g.theme, clueLook: undefined });
    expect([main(g).size, main(g).weight, g.theme.clueLook]).toEqual([newTextEl().size, newTextEl().weight, undefined]);
    expect(main(g).font).toBe(FACTORY_FONT);
  });

  it('the Final’s category on stream (a text in a box of its own) takes the whole look, and keeps its box', () => {
    const g = jeopardyGame();
    setClueText(g, 'font', "'Anton', Impact, sans-serif");
    setClueLook(g, { italic: true, size: 72, stroke: { color: '#000000', width: 4 } });
    const box = { x: 120, y: 170, w: 1680, h: 540 };
    const cat = newTextEl('Famous Brainrot', box);
    followClueLook(g.theme, cat);
    expect(cat).toMatchObject({ ...box, font: "'Anton', Impact, sans-serif", italic: true, size: 72, stroke: { color: '#000000', width: 4 } });
  });

  it('a clue styled by hand in a new box’s values keeps them: a row or a category added, a theme put on, the look reset', () => {
    const g = jeopardyGame();
    // The game's clue text is not bold, not all caps and has no shadow (an Everything in the whole game push).
    setClueLook(g, { weight: 400, uppercase: false, shadow: null });
    expect([main(g).weight, main(g).uppercase, main(g).shadow]).toEqual([400, false, undefined]);
    // One clue is made bold, all caps, with the Inspector's Drop shadow: a new box's values, and a look of its own.
    const own = main(g, 1);
    Object.assign(own, { weight: 700, uppercase: true, shadow: newTextEl().shadow });
    const kept = () => expect([own.weight, own.uppercase, own.shadow]).toEqual([700, true, newTextEl().shadow]);
    const r = board(g);
    const slides = () => r.categories.flatMap((c) => c.clues.flatMap(textSlidesOf));
    followNewClueText(g, slides, () => insertRow(r, 0));
    kept();
    // The new row's clues come in the look.
    const fresh = r.categories[2].clues[0].questionSlide.elements[0] as TextEl;
    expect([fresh.weight, fresh.uppercase, fresh.shadow]).toEqual([400, false, undefined]);
    followNewClueText(g, slides, () => addCategory(r));
    kept();
    expect((r.categories.at(-1)!.clues[0].questionSlide.elements[0] as TextEl).weight).toBe(400);
    // A theme put on with another look, and the look reset: it follows only where it had the old look.
    setTheme(g, { ...g.theme, clueLook: { weight: 400, uppercase: false, shadow: null, italic: true } });
    kept();
    expect(main(g).italic).toBe(true);
    setClueLook(g, { weight: 300, uppercase: false, shadow: { color: '#ff0000', x: 2, y: 2, blur: 4 } });
    kept();
    expect(main(g).weight).toBe(300);
    setClueLook(g, undefined);
    kept();
    expect(main(g).weight).toBe(newTextEl().weight);
  });

  it('font and colour still reach a clue with a new box’s font or colour (an older game’s, from before a default)', () => {
    const g = jeopardyGame();
    setClueText(g, 'font', "'Oswald', sans-serif");
    main(g, 1).font = FACTORY_FONT;
    setClueText(g, 'font', "'Anton', Impact, sans-serif");
    expect(main(g, 1).font).toBe("'Anton', Impact, sans-serif");
  });

  it('the tiebreaker’s 🤫 cards follow the clue text, as a tile’s and a Final’s do', () => {
    const g = jeopardyGame();
    g.tiebreaker = { questionSlide: textSlide('Closest to 100?'), answerSlide: textSlide('97') };
    const card = addCard(g.tiebreaker, 'playing')!;
    expect(clueSlides(g)).toContain(card);
    setClueText(g, 'font', "'Oswald', sans-serif");
    setClueLook(g, { italic: true });
    expect([(card.elements[0] as TextEl).font, (card.elements[0] as TextEl).italic]).toEqual(["'Oswald', sans-serif", true]);
  });

  it('a 🤫 card keeps its title on the phones through a new look, a theme put on and the reset; a one-text card takes the size', () => {
    const g = jeopardyGame();
    const clue = board(g).categories[0].clues[1];
    const card = addCard(clue)!;
    const cardMain = card.elements[0] as TextEl;
    cardMain.text = 'PARIS';
    // An added text box, smaller than the main text: the main text is the title, the box the words.
    card.elements.push({ ...newTextEl('It’s the capital', { x: 100, y: 800, w: 1720, h: 200 }), size: 90 });
    const lone = addCard(board(g).categories[0].clues[2])!;
    const phone = () => phoneCard(g, card, ANY_SERVER);
    expect(phone()).toMatchObject({ title: 'PARIS', text: 'It’s the capital' });
    setClueLook(g, { size: 72, italic: true });
    expect(phone()).toMatchObject({ title: 'PARIS', text: 'It’s the capital' });
    expect([cardMain.size, cardMain.italic]).toEqual([newTextEl().size, true]);
    expect((lone.elements[0] as TextEl).size).toBe(72);
    setTheme(g, { ...g.theme, clueLook: { size: 60 } });
    expect(phone()).toMatchObject({ title: 'PARIS', text: 'It’s the capital' });
    setClueLook(g, undefined);
    expect(phone()).toMatchObject({ title: 'PARIS', text: 'It’s the capital' });
    // A size that keeps the pick still lands.
    setClueLook(g, { size: 100 });
    expect(cardMain.size).toBe(100);
  });

  it('a 🤫 card made a copy of the answer keeps the answer’s look, one styled by hand in a new box’s values included', () => {
    const g = jeopardyGame();
    setClueLook(g, { size: 72, weight: 400 });
    const r = board(g);
    const slides = () => r.categories.flatMap((c) => c.clues.flatMap(textSlidesOf));
    // On two answers the main text is set back to bold, size 110 by hand, with a text box at 90 under it.
    const styled = (i: number) => {
      const clue = r.categories[i].clues[0];
      setSlideText(clue.questionSlide, `Q${i}`);
      const a = answer(g, i);
      Object.assign(a, { text: 'PARIS', weight: 700, size: 110 });
      clue.answerSlide.elements.push({ ...newTextEl('It is the capital', { x: 100, y: 800, w: 1720, h: 200 }), size: 90 });
      return clue;
    };
    const same = (clue: (typeof r.categories)[0]['clues'][0]) => {
      const main = cardSlides(clue)[0].elements[0] as TextEl;
      expect([main.text, main.weight, main.size]).toEqual(['PARIS', 700, 110]);
      expect(phoneCard(g, cardSlides(clue)[0], ANY_SERVER)).toMatchObject({ title: 'PARIS', text: 'It is the capital' });
    };
    // Made a partner clue (the tile's type), and placed by 🔀 Randomize partner clues.
    const one = styled(0);
    expect(followNewClueText(g, slides, () => setClueType(r, one, 'partner'))).toBe(true);
    same(one);
    const two = styled(1);
    r.categories.forEach((c, i) => i !== 1 && c.clues.forEach((cl) => (cl.empty = true)));
    followNewClueText(g, slides, () => randomizePartnerTiles(r, 2, () => 0, { keepExisting: true, cardFrom: 'answer' }));
    expect(two.type).toBe('partner');
    same(two);
    // An empty starting card is new: it takes the look.
    const three = r.categories[1].clues[1];
    setSlideText(three.answerSlide, 'Rome');
    r.partnerCardFrom = 'empty';
    followNewClueText(g, slides, () => setClueType(r, three, 'partner'));
    expect([(cardSlides(three)[0].elements[0] as TextEl).weight, (cardSlides(three)[0].elements[0] as TextEl).size]).toEqual([400, 72]);
  });

  it('a new ❓ Ask a question button’s question and answer take it, once; its other slides and other buttons don’t', () => {
    const question = (): Extract<Action, { do: 'question' }> => ({
      id: 'q',
      do: 'question',
      question: textSlide(''),
      answer: textSlide('The answer'),
      cards: [{ id: 'k', to: 'picker', ...textSlide('Psst') }],
    });
    const text = (s: { elements: unknown[] }) => s.elements[0] as TextEl;
    const g = jeopardyGame();
    // No clue text set: nothing changes.
    const plain = question();
    const before = JSON.stringify(plain);
    followQuestionButtons(g, [plain]);
    expect(JSON.stringify(plain)).toBe(before);
    g.theme.clueFont = 'Bangers';
    g.theme.clueColor = '#ffcc00';
    g.theme.clueLook = JSON.parse(JSON.stringify(WHOLE));
    const a = question();
    const show: Action = { id: 's', do: 'popup', slide: textSlide('Hello') };
    const shown = JSON.stringify(show);
    followQuestionButtons(g, [a, show]);
    for (const s of [a.question, a.answer]) {
      expect([text(s).font, text(s).color]).toEqual(['Bangers', '#ffcc00']);
      expect(lookOf(text(s))).toEqual(WHOLE);
    }
    expect(text(a.answer).text).toBe('The answer');
    expect(text(a.cards![0]).font).toBe(FACTORY_FONT);
    expect(JSON.stringify(show)).toBe(shown);
    // A later change of the clue text doesn't walk the game's buttons.
    g.statFields = [{ id: 'f', name: 'Orb', type: 'number', start: 1, onUse: [a] } as NonNullable<Game['statFields']>[number]];
    setClueText(g, 'font', 'Anton');
    expect(text(a.question).font).toBe('Bangers');
  });

  it('the Theme page’s line', () => {
    expect(lookWords(undefined)).toBe('Look: each clue’s own');
    expect(lookWords({})).toBe('Look: each clue’s own');
    expect(lookWords({ size: 72, weight: 700, stroke: { color: '#000', width: 4 }, shadow: { color: '#000', x: 1, y: 1, blur: 0 }, align: 'center' })).toBe(
      'Look: 72, bold, outline, shadow, centred',
    );
    expect(lookWords({ shadow: null })).toBe('Look: plain');
    expect(lookWords(WHOLE)).toBe('Look: 72, not bold, italic, underlined, outline, glow, box, left, at the top, line height 1.5, spacing 4');
  });
});
