import { describe, expect, it } from 'vitest';
import { clipboard, copyElements, copySlide, holdMedia, holdUsedBy, pastingGone } from './clipboard.svelte';
import {
  newCategory,
  newClue,
  newGame,
  newId,
  newImageEl,
  newTextEl,
  textSlide,
  type Action,
  type BoardRound,
  type Game,
  type SavedCard,
  type Shop,
  type StatField,
} from './model';
import { copyActions } from './listedit';
import { actionProblem } from './refs';
import { addBundledRound, addCopied, bundleRound, copyRound } from './roundcopy';
import { newBoardGameRound } from './boardgame';
import { clone, copyClue, pasteCategory } from './ops';
import { jeopardyGame } from './testgame';
import { newScreen } from './rpg';
import { newStatField } from './toolset';
import { newDice, newWheel } from './tools';

/** Paste `x` into `g` with what the clipboard holds (addCopied): the pasted thing, settled. */
const paste = <T>(g: Game, x: T): T => addCopied(g, x).pasted;

/** A game with a wheel whose slice shows a picture, and a dice preset. */
function withTools(): Game {
  const g = newGame();
  const w = newWheel('Punishments');
  w.segments[0].media = 'm1';
  g.wheels.push(w);
  g.dice.push(newDice('Two dice'));
  g.media.push({ id: 'm1', name: 'a.png', mime: 'image/png', size: 10, kind: 'image' });
  return g;
}

describe('copying a wheel or dice clue into another game', () => {
  it('brings the wheel, its files and the dice along, once', () => {
    const a = withTools();
    const wheelClue = { ...newClue(), type: 'wheel' as const, wheelId: a.wheels[0].id };
    const diceClue = { ...newClue(), type: 'dice' as const, diceId: a.dice[0].id };
    clipboard.wheels = [];
    clipboard.dice = [];
    clipboard.media = [];
    holdUsedBy(a, wheelClue);
    holdUsedBy(a, diceClue);
    const b = newGame();
    expect(paste(b, wheelClue).wheelId).toBe(a.wheels[0].id);
    paste(b, wheelClue);
    expect(b.wheels.map((w) => w.id)).toEqual([a.wheels[0].id]);
    expect(b.media.map((m) => m.id)).toEqual(['m1']);
    expect(b.dice).toEqual([]);
    paste(b, diceClue);
    expect(b.dice.map((d) => d.id)).toEqual([a.dice[0].id]);
  });

  it('an RPG object copied as a slide item keeps the wheel its Spin button uses', () => {
    const a = withTools();
    const obj = newTextEl('Wizard');
    obj.role = { class: 'npc', actions: [{ id: 'x', do: 'wheel', wheel: a.wheels[0].id }] };
    clipboard.wheels = [];
    copyElements(a, [obj], null);
    const b = newGame();
    paste(b, clipboard.elements);
    expect(b.wheels.map((w) => w.name)).toEqual(['Punishments']);
  });

  it('copied 🎲 Roll dice buttons bring their saved dice by id, once; typed dice bring none', () => {
    const a = withTools();
    a.dice.push(newDice('Unused'));
    const roll: Action = { id: 'x', do: 'dice', dice: 'Two dice', diceId: a.dice[0].id };
    const typed: Action = { id: 'y', do: 'dice', dice: '2d6' };
    clipboard.dice = [];
    clipboard.actions = copyActions([roll, typed]);
    holdUsedBy(a, clipboard.actions);
    expect(clipboard.dice.map((d) => d.name)).toEqual(['Two dice']);
    const b = newGame();
    const pasted = paste(b, copyActions(clipboard.actions));
    paste(b, copyActions(clipboard.actions));
    expect(b.dice.map((d) => d.id)).toEqual([a.dice[0].id]);
    expect(actionProblem(b, pasted[0])).toBeNull();
  });

  it('adds nothing for a clue that uses no wheel', () => {
    const b = newGame();
    expect(addCopied(b, newClue()).said).toBe('');
    expect(b.wheels).toEqual([]);
  });
});

describe('copying an RPG screen into another game', () => {
  it('brings the tokens, stats and shops its objects use, and the ones those use, once', () => {
    const a = newGame();
    const hp = newStatField('HP');
    const gold = newStatField('Gold');
    const potion: StatField = {
      ...newStatField('Potion'),
      icon: 'm2',
      spendCost: 1,
      onUse: [{ id: newId(), do: 'stat', field: hp.id, op: 'add', amount: 3 }],
    };
    const shop: Shop = { id: newId(), name: 'Shop', currency: gold.id, stock: [{ item: potion.id, qty: null }] };
    a.statFields = [newStatField('Unused'), hp, gold, newStatField('Sword'), potion];
    a.shops = [shop];
    a.media.push({ id: 'm2', name: 'potion.png', mime: 'image/png', size: 10, kind: 'image' });
    const screen = newScreen(0, 0, 'Forest');
    const npc = newTextEl('Shopkeeper');
    npc.role = { class: 'npc', actions: [{ id: newId(), do: 'shop', shop: shop.id }] };
    screen.slide.elements.push(npc);
    clipboard.shops = [];
    clipboard.statFields = [];
    clipboard.media = [];
    holdUsedBy(a, screen);
    // (Something else copied since keeps them, and the files they show.)
    holdMedia(a);
    expect(clipboard.media.map((m) => m.id)).toEqual(['m2']);
    const b = newGame();
    paste(b, screen);
    paste(b, screen);
    expect(b.shops?.map((x) => x.name)).toEqual(['Shop']);
    expect(b.statFields?.map((x) => x.name).sort()).toEqual(['Gold', 'HP', 'Potion']);
    expect(b.media.map((m) => m.id)).toEqual(['m2']);
  });
});

describe('copying a category that gives tokens into another game', () => {
  it('brings those tokens with it, its reward pointing at them', () => {
    const a = newGame();
    const tix = newStatField('Tickets');
    const key: StatField = { ...newStatField('Key'), spendCost: 1 };
    a.statFields = [newStatField('Unused'), tix, key];
    const cat = newCategory(3, 'Memes');
    cat.onRight = [
      { id: newId(), do: 'stat', field: tix.id, op: 'add', amount: 2 },
      { id: newId(), do: 'stat', field: key.id, op: 'add', amount: 1 },
    ];
    clipboard.shops = [];
    clipboard.statFields = [];
    clipboard.media = [];
    holdUsedBy(a, cat);
    const b = jeopardyGame();
    b.statFields = [];
    const round = b.rounds[0] as BoardRound;
    pasteCategory(round, 0, cat);
    round.categories[0] = paste(b, round.categories[0]);
    expect(b.statFields?.map((x) => x.name)).toEqual(['Tickets', 'Key']);
    expect(round.categories[0].onRight?.map((x) => (x.do === 'stat' ? x.field : ''))).toEqual([tix.id, key.id]);
  });
});

describe('a tile with a 💠 Prize, into another game (docs/JUST-SLIDES-SPEC.md, G.5)', () => {
  /** A game whose tile's picture gives Mario, a one-of-a-kind token with a picture of its own. */
  function withPrize() {
    const game = jeopardyGame();
    const mario: StatField = { ...newStatField('Mario'), unique: true, onPlates: true, icon: 'm-icon' };
    game.statFields = [newStatField('Unused'), mario];
    game.media.push(
      { id: 'm-icon', name: 'icon.png', mime: 'image/png', size: 10, kind: 'image' },
      { id: 'm-pic', name: 'mario.png', mime: 'image/png', size: 10, kind: 'image' },
    );
    const round = game.rounds[0] as BoardRound;
    const clue = round.categories[0].clues[0];
    clue.questionSlide.elements = [{ ...newImageEl('m-pic'), gives: { token: mario.id, qty: 2 } }];
    return { game, round, clue, mario };
  }
  const empty = () => {
    clipboard.statFields = [];
    clipboard.shops = [];
    clipboard.media = [];
  };
  const giving = (clue: { questionSlide: { elements: { gives?: unknown }[] } }) => clue.questionSlide.elements[0].gives;

  it('a copied tile brings the token and both pictures; its copy’s items are its own', () => {
    const { game, clue, mario } = withPrize();
    empty();
    holdUsedBy(game, clue);
    const b = jeopardyGame();
    const pasted = paste(b, copyClue(clue));
    expect(pasted.questionSlide.elements[0].id).not.toBe(clue.questionSlide.elements[0].id);
    expect(b.statFields?.map((f) => f.name)).toEqual(['Mario']);
    expect(giving(pasted)).toEqual({ token: mario.id, qty: 2 });
    expect(b.media.map((m) => m.id).sort()).toEqual(['m-icon', 'm-pic']);
  });

  it('where the game has the same token by name, the prize gives that one, and no second one comes in: a tile, an item, a round', () => {
    const { game, round, clue } = withPrize();
    const own: StatField = { ...newStatField('mario'), unique: true };
    const into = () => {
      const b = jeopardyGame();
      b.statFields = [{ ...own }];
      return b;
    };
    empty();
    holdUsedBy(game, clue);
    const b = into();
    expect(giving(paste(b, copyClue(clue)))).toEqual({ token: own.id, qty: 2 });
    expect(b.statFields).toHaveLength(1);
    copyElements(game, clue.questionSlide.elements, null);
    expect(paste(into(), clipboard.elements)[0].gives).toEqual({ token: own.id, qty: 2 });
    const c = into();
    addBundledRound(c, bundleRound(game, round));
    expect(giving((c.rounds.at(-1) as BoardRound).categories[0].clues[0])).toEqual({ token: own.id, qty: 2 });
    expect(c.statFields).toHaveLength(1);
  });
});

describe('buttons that hand out a 🤫 Card, into another game (MERGES-2-SPEC §K.5, by name since MERGES-3-SPEC §X)', () => {
  /** A game whose 🤫 Card “Treasure map” (with a picture) the Map token's Spend and a board space's landing hand out. */
  function withCard() {
    const a = newGame();
    const map: SavedCard = { id: newId(), name: 'Treasure map', ...textSlide('X marks the spot') };
    map.elements.push(newImageEl('m3'));
    a.cards = [{ id: newId(), name: 'Unused', ...textSlide('Nope') }, map];
    a.media.push({ id: 'm3', name: 'map.png', mime: 'image/png', size: 10, kind: 'image' });
    const point = (): Action => ({ id: newId(), do: 'card', slide: { background: {}, elements: [] }, saved: map.id, to: 'trigger' });
    const bg = newBoardGameRound('Race');
    bg.spaces[1].onLand = [point()];
    a.rounds.push(bg);
    return { a, map, point, bg };
  }
  const clear = () => {
    clipboard.cards = [];
    clipboard.shops = [];
    clipboard.statFields = [];
    clipboard.media = [];
  };

  it('pasted buttons bring the card they hand out, and its files, once', () => {
    const { a, map, point } = withCard();
    clear();
    clipboard.actions = [point(), point()];
    holdUsedBy(a, clipboard.actions);
    expect(clipboard.cards.map((c) => c.name)).toEqual(['Treasure map']);
    const b = newGame();
    expect(b.cards).toBeUndefined();
    const pasted = paste(b, copyActions(clipboard.actions));
    paste(b, copyActions(clipboard.actions));
    expect(b.cards?.map((c) => c.name)).toEqual(['Treasure map']);
    expect(b.media.map((m) => m.id)).toEqual(['m3']);
    for (const x of pasted) expect(actionProblem(b, x)).toBeNull();
    expect(pasted.every((x) => x.do === 'card' && x.saved === map.id)).toBe(true);
    // (Buttons that hand out none bring none: the game keeps no 🤫 Cards list.)
    const c = newGame();
    clear();
    holdUsedBy(a, [{ id: 'n', do: 'note', text: 'Hi' }]);
    paste(c, [{ id: 'n', do: 'note', text: 'Hi' }]);
    expect(c.cards).toBeUndefined();
  });

  it('pasted buttons match the card by name and content, as a round does: one the same there is that game’s own (MERGES-3-SPEC §X.2)', () => {
    const { a, map, point } = withCard();
    clear();
    clipboard.actions = [point()];
    holdUsedBy(a, clipboard.actions);
    const b = newGame();
    const mine: SavedCard = { ...JSON.parse(JSON.stringify(map)), id: newId() };
    mine.elements = mine.elements.map((e) => ({ ...e, id: newId() }));
    b.cards = [mine];
    const out = addCopied(b, copyActions(clipboard.actions));
    expect(b.cards.map((c) => c.name)).toEqual(['Treasure map']);
    expect(out.pasted.every((x) => x.do === 'card' && x.saved === mine.id && actionProblem(b, x) === null)).toBe(true);
    expect(out.said).toBe('Used this game’s “Treasure map”');
    // One of that name but other content: the pasted card comes in named apart, as a copy.
    const c = newGame();
    c.cards = [{ id: newId(), name: 'Treasure map', ...textSlide('Somewhere else') }];
    const other = addCopied(c, copyActions(clipboard.actions));
    expect(c.cards.map((x) => x.name)).toEqual(['Treasure map', 'Treasure map (copy)']);
    expect(other.pasted.every((x) => x.do === 'card' && x.saved === c.cards![1].id)).toBe(true);
    expect(other.said).toBe('Brought the pasted “Treasure map” card as a copy (this game’s is unchanged)');
  });

  it('a round copied into another game brings the card; one of the same name and content there is that game’s own', () => {
    const { a, map, bg } = withCard();
    const b = newGame();
    const copied: string[] = [];
    const r = addBundledRound(b, bundleRound(a, bg), undefined, copied);
    expect(b.cards?.map((c) => c.name)).toEqual(['Treasure map']);
    expect(b.media.map((m) => m.id)).toEqual(['m3']);
    const land = r.mode === 'boardgame' ? r.spaces[1].onLand! : [];
    expect(land.every((x) => actionProblem(b, x) === null)).toBe(true);
    // Into a game with a card of that name and content (its own ids): that card is used, none is added.
    const c = newGame();
    const mine: SavedCard = { ...JSON.parse(JSON.stringify(map)), id: newId() };
    mine.elements = mine.elements.map((e) => ({ ...e, id: newId() }));
    c.cards = [mine];
    const merged: string[] = [];
    const r2 = addBundledRound(c, bundleRound(a, bg), undefined, undefined, undefined, merged);
    expect(c.cards.map((x) => x.id)).toEqual([mine.id]);
    expect(merged).toEqual(['Treasure map']);
    expect(r2.mode === 'boardgame' && r2.spaces[1].onLand!.map((x) => x.do === 'card' && x.saved)).toEqual([mine.id]);
    // One of that name but other content comes in named apart, as a copy.
    const d = newGame();
    d.cards = [{ id: newId(), name: 'Treasure map', ...textSlide('Somewhere else') }];
    const said: string[] = [];
    addBundledRound(d, bundleRound(a, bg), undefined, said);
    expect(d.cards.map((x) => x.name)).toEqual(['Treasure map', 'Treasure map (copy)']);
    expect(said).toEqual(['“Treasure map” card']);
  });
});

describe('a round handing out an untitled 🤫 Card, into another game', () => {
  /** A game whose untitled 🤫 Card a board space's landing hands out. */
  function withUntitled() {
    const a = newGame();
    const card: SavedCard = { id: newId(), name: '', ...textSlide('X marks the spot') };
    a.cards = [card];
    const bg = newBoardGameRound('Race');
    bg.spaces[1].onLand = [{ id: newId(), do: 'card', slide: { background: {}, elements: [] }, saved: card.id, to: 'trigger' }];
    a.rounds.push(bg);
    return { a, card, bg };
  }

  it('is matched by id only, not by its empty name: both cards are kept, the new one still untitled', () => {
    const { a, card, bg } = withUntitled();
    const b = newGame();
    const theirs: SavedCard = { id: newId(), name: '', ...textSlide('Somewhere else') };
    b.cards = [theirs];
    const copied: string[] = [];
    const merged: string[] = [];
    const r = addBundledRound(b, bundleRound(a, bg), undefined, copied, undefined, merged);
    expect(b.cards.map((x) => x.name)).toEqual(['', '']);
    expect(b.cards[1].id).toBe(card.id);
    expect(copied).toEqual([]);
    expect(merged).toEqual([]);
    expect(r.mode === 'boardgame' && r.spaces[1].onLand!.map((x) => x.do === 'card' && x.saved)).toEqual([card.id]);
  });

  it('one of its id but other content here comes in as a copy, still untitled, and the message names no “”', () => {
    const { a, card, bg } = withUntitled();
    const b = newGame();
    b.cards = [{ ...card, ...textSlide('Changed here') }];
    const copied: string[] = [];
    addBundledRound(b, bundleRound(a, bg), undefined, copied);
    expect(b.cards.map((x) => x.name)).toEqual(['', '']);
    expect(b.cards[1].id).not.toBe(card.id);
    expect(copied).toEqual(['untitled card']);
  });
});

describe('the 🗜 copy for phones of a copied thing’s picture (MERGES-3-SPEC §X.3)', () => {
  it('holdUsedBy keeps a card picture’s phone copy, and a later item copy (holdMedia’s rebuild) doesn’t prune it', () => {
    const a = newGame();
    const map: SavedCard = { id: newId(), name: 'Treasure map', ...textSlide('X marks the spot') };
    map.elements.push(newImageEl('m3'));
    a.cards = [map];
    a.media.push(
      { id: 'm3', name: 'map.png', mime: 'image/png', size: 10, kind: 'image' },
      { id: 'm3p', name: 'map (phones).webp', mime: 'image/webp', size: 5, kind: 'image', phoneCopy: { of: 'm3' } },
      { id: 'pic', name: 'pic.png', mime: 'image/png', size: 10, kind: 'image' },
      { id: 'picp', name: 'pic (phones).webp', mime: 'image/webp', size: 5, kind: 'image', phoneCopy: { of: 'pic' } },
    );
    clipboard.cards = [];
    clipboard.media = [];
    clipboard.elements = [];
    clipboard.slide = null;
    clipboard.actions = [{ id: newId(), do: 'card', slide: { background: {}, elements: [] }, saved: map.id, to: 'trigger' }];
    holdUsedBy(a, clipboard.actions);
    expect(clipboard.media.map((m) => m.id)).toEqual(['m3', 'm3p']);
    // An item copied since (in another game, which has neither): the card's files and copy stay, the item's join them.
    const b = newGame();
    copyElements(b, [newImageEl('nothere')], null);
    expect(clipboard.media.map((m) => m.id)).toEqual(['m3', 'm3p']);
    copyElements(a, [newImageEl('pic')], null);
    expect(clipboard.media.map((m) => m.id).sort()).toEqual(['m3', 'm3p', 'pic', 'picp']);
  });

  it('a copy keeps the game’s own phone copy of a file over one an earlier copy holds, and none once it’s removed there', () => {
    const a = newGame();
    const map: SavedCard = { id: newId(), name: 'Treasure map', ...textSlide('X') };
    map.elements.push(newImageEl('f'));
    a.cards = [map];
    a.media.push(
      { id: 'f', name: 'clip.mp4', mime: 'video/mp4', size: 10, kind: 'video' },
      { id: 'p1', name: 'clip (phones).mp4', mime: 'video/mp4', size: 5, kind: 'video', phoneCopy: { of: 'f', to: 10 } },
    );
    clipboard.cards = [];
    clipboard.media = [];
    clipboard.elements = [];
    clipboard.slide = null;
    const buttons: Action[] = [{ id: newId(), do: 'card', slide: { background: {}, elements: [] }, saved: map.id, to: 'trigger' }];
    clipboard.actions = clone(buttons);
    holdUsedBy(a, clipboard.actions);
    expect(clipboard.media.map((m) => m.id)).toEqual(['f', 'p1']);
    // Made again there (0-30 s): copying again holds the new copy, not the old one.
    a.media = [a.media[0], { id: 'p2', name: 'clip (phones).mp4', mime: 'video/mp4', size: 7, kind: 'video', phoneCopy: { of: 'f', to: 30 } }];
    holdUsedBy(a, clipboard.actions);
    expect(clipboard.media.map((m) => m.id)).toEqual(['f', 'p2']);
    // Copied in a game without that file: the held copy stays.
    holdUsedBy(newGame(), clipboard.actions);
    expect(clipboard.media.map((m) => m.id)).toEqual(['f', 'p2']);
    // Removed there: copying again holds the file only.
    a.media = [a.media[0]];
    holdUsedBy(a, clipboard.actions);
    expect(clipboard.media.map((m) => m.id)).toEqual(['f']);
    // Made again, held, then removed: an item copied since that shows the file (holdMedia) holds it with none.
    a.media = [a.media[0], { id: 'p3', name: 'clip (phones).mp4', mime: 'video/mp4', size: 6, kind: 'video', phoneCopy: { of: 'f', to: 20 } }];
    holdUsedBy(a, clipboard.actions);
    expect(clipboard.media.map((m) => m.id)).toEqual(['f', 'p3']);
    a.media = [a.media[0]];
    copyElements(a, [newImageEl('f')], null);
    expect(clipboard.media.map((m) => m.id)).toEqual(['f']);
  });

  /** Game A: a card button whose card shows video F, with A's 🗜 copy P1 (0-10 s); and buttons copied there. */
  function heldFromA() {
    const a = newGame();
    const map: SavedCard = { id: newId(), name: 'Treasure map', ...textSlide('X') };
    map.elements.push(newImageEl('vidF'));
    a.cards = [map];
    a.media.push(
      { id: 'vidF', name: 'clip.mp4', mime: 'video/mp4', size: 10, kind: 'video' },
      { id: 'p1', name: 'clip (phones).mp4', mime: 'video/mp4', size: 5, kind: 'video', phoneCopy: { of: 'vidF', to: 10 } },
    );
    for (const k of ['cards', 'statFields', 'shops', 'wheels', 'dice'] as const) clipboard[k] = [];
    clipboard.media = [];
    clipboard.elements = [];
    clipboard.slide = null;
    clipboard.slideNewest = false;
    clipboard.actions = [{ id: newId(), do: 'card', slide: { background: {}, elements: [] }, saved: map.id, to: 'trigger' }];
    holdUsedBy(a, clipboard.actions);
    expect(clipboard.media.map((m) => m.id)).toEqual(['vidF', 'p1']);
    return a;
  }
  /** Game B: it has F too (an earlier paste from A), with its own copy `copy` or none. */
  function alsoHasF(copy?: number) {
    const b = newGame();
    b.media.push({ id: 'vidF', name: 'clip.mp4', mime: 'video/mp4', size: 10, kind: 'video' });
    if (copy) b.media.push({ id: 'p3', name: 'clip (phones).mp4', mime: 'video/mp4', size: 4, kind: 'video', phoneCopy: { of: 'vidF', to: copy } });
    return b;
  }

  it('copying something else in a game that has the same file keeps the copy the buttons were held with', () => {
    for (const copy of [undefined, 5]) {
      heldFromA();
      const b = alsoHasF(copy);
      // A text box, then a plain clue: neither shows F.
      copyElements(b, [newTextEl('x')], null);
      expect(clipboard.media.map((m) => m.id)).toEqual(['vidF', 'p1']);
      holdUsedBy(b, newClue());
      expect(clipboard.media.map((m) => m.id)).toEqual(['vidF', 'p1']);
      // The buttons pasted into game C bring A's copy.
      const c = newGame();
      paste(c, clipboard.actions);
      expect(c.media.map((m) => m.id)).toEqual(['vidF', 'p1']);
    }
  });

  it('a file held with no copy for phones doesn’t take one from another game that has the same file', () => {
    heldFromA();
    clipboard.media = clipboard.media.filter((m) => !m.phoneCopy);
    const b = alsoHasF(5);
    copyElements(b, [newTextEl('x')], null);
    expect(clipboard.media.map((m) => m.id)).toEqual(['vidF']);
    holdUsedBy(b, newClue());
    expect(clipboard.media.map((m) => m.id)).toEqual(['vidF']);
    const c = newGame();
    paste(c, clipboard.actions);
    expect(c.media.map((m) => m.id)).toEqual(['vidF']);
  });

  it('a slide copied earlier keeps its copy too, and the thing copied now that shows the file takes this game’s', () => {
    const a = heldFromA();
    const slide = textSlide('Look');
    slide.elements.push(newImageEl('vidF'));
    clipboard.slide = clone({ background: slide.background, elements: slide.elements });
    clipboard.slideNewest = true;
    holdMedia(a);
    holdUsedBy(a, clipboard.slide);
    expect(clipboard.media.map((m) => m.id)).toEqual(['vidF', 'p1']);
    const b = alsoHasF(5);
    copyElements(b, [newTextEl('x')], null);
    expect(clipboard.media.map((m) => m.id)).toEqual(['vidF', 'p1']);
    // An item that shows F, copied in B: B's own copy.
    copyElements(b, [newImageEl('vidF')], null);
    expect(clipboard.media.map((m) => m.id)).toEqual(['vidF', 'p3']);
    clipboard.slide = null;
  });

  it('a round copied in a game with its own copy of the file doesn’t take the place of the one the buttons were held with', () => {
    heldFromA();
    const b = alsoHasF(5);
    b.rounds = jeopardyGame().rounds;
    const round = b.rounds[0] as BoardRound;
    round.categories[0].clues[0].questionSlide.elements.push(newImageEl('vidF'));
    copyRound(b, round);
    expect(clipboard.media.map((m) => m.id)).toEqual(['vidF', 'p1', 'p3']);
    // A text box copied since, here or in a game without F: the buttons' copy stays first, the round's after it.
    copyElements(b, [newTextEl('x')], null);
    expect(clipboard.media.map((m) => m.id)).toEqual(['vidF', 'p1', 'p3']);
    copyElements(newGame(), [newTextEl('y')], null);
    expect(clipboard.media.map((m) => m.id)).toEqual(['vidF', 'p1', 'p3']);
    // The buttons pasted into game C bring A's copy, and only it.
    const c = newGame();
    paste(c, clipboard.actions);
    expect(c.media.map((m) => m.id)).toEqual(['vidF', 'p1']);
    clipboard.round = null;
  });
});

describe('a copied category’s files (holdMedia)', () => {
  it('a later item copy keeps them, so pasting the category into another game brings them', () => {
    const a = newGame();
    const cat = newCategory(1, 'Memes');
    cat.image = 'head';
    cat.clues[0].questionSlide.elements.push(newImageEl('clue'));
    a.media.push(
      { id: 'head', name: 'head.png', mime: 'image/png', size: 10, kind: 'image' },
      { id: 'clue', name: 'clue.png', mime: 'image/png', size: 10, kind: 'image' },
    );
    clipboard.media = [];
    clipboard.elements = [];
    clipboard.slide = null;
    clipboard.category = clone(cat);
    holdUsedBy(a, clipboard.category);
    expect(clipboard.media.map((m) => m.id).sort()).toEqual(['clue', 'head']);
    copyElements(a, [newTextEl('x')], null);
    expect(clipboard.media.map((m) => m.id).sort()).toEqual(['clue', 'head']);
    const b = newGame();
    paste(b, clipboard.category);
    expect(b.media.map((m) => m.id).sort()).toEqual(['clue', 'head']);
    clipboard.category = null;
  });

  it('a slide or items copied earlier keep a file one of their buttons shows on its own card, after a copy into the other', () => {
    /** A game whose RPG object has a 🤫 Send a card button whose own card shows picture `pic`. */
    const withCardButton = () => {
      const a = newGame();
      a.media.push({ id: 'pic', name: 'pic.png', mime: 'image/png', size: 10, kind: 'image' });
      const card = textSlide('Look');
      card.elements.push(newImageEl('pic'));
      const npc = newTextEl('Guard');
      npc.role = { class: 'npc', actions: [{ id: newId(), do: 'card', slide: card, to: 'trigger' }] };
      return { a, npc };
    };
    for (const k of ['cards', 'statFields', 'shops', 'wheels', 'dice'] as const) clipboard[k] = [];
    clipboard.media = [];
    clipboard.elements = [];
    clipboard.slide = null;
    // 📋 Copy slide, then a text box copied in another game: the slide's card picture stays, and pastes with it.
    const one = withCardButton();
    const slide = textSlide('Hall');
    slide.elements.push(one.npc);
    copySlide(one.a, slide);
    expect(clipboard.media.map((m) => m.id)).toEqual(['pic']);
    copyElements(newGame(), [newTextEl('x')], null);
    expect(clipboard.media.map((m) => m.id)).toEqual(['pic']);
    // The other way: the object copied, then a plain slide.
    clipboard.slide = null;
    clipboard.media = [];
    const two = withCardButton();
    copyElements(two.a, [two.npc], null);
    expect(clipboard.media.map((m) => m.id)).toEqual(['pic']);
    copySlide(newGame(), textSlide('Plain'));
    expect(clipboard.media.map((m) => m.id)).toEqual(['pic']);
    const c = newGame();
    paste(c, clipboard.elements);
    expect(c.media.map((m) => m.id)).toEqual(['pic']);
    clipboard.slide = null;
    clipboard.elements = [];
  });
});
