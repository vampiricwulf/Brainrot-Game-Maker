import { describe, expect, it } from 'vitest';
import { newGame, newImageEl, type Action, type BoardRound, type SlideElement, type World } from './model';
import { itemCard } from './actions';
import { setClueType } from './ops';
import { jeopardyGame } from './testgame';
import { actionProblem, allActions, objectPointsNowhere } from './refs';
import { newBoardGameRound, moverDiceUnknown } from './boardgame';

function withWorld() {
  const game = newGame();
  const world = {
    id: 'w',
    name: 'W',
    maps: [{ id: 'm', name: 'M', cols: 2, rows: 2, screens: [{ id: 's', name: 'Cave', col: 0, row: 0, slide: { background: {}, elements: [] } }] }],
  } as unknown as World;
  game.worlds = [world];
  return { game, world };
}

describe('what points nowhere', () => {
  it('a Go to a screen button outside the round (an item’s Use) is checked against the world with that map', () => {
    const { game, world } = withWorld();
    const go = { id: 'a', do: 'move' as const, to: { map: 'm', screen: 's' } };
    expect(actionProblem(game, go)).toBeNull();
    world.maps[0].screens = [];
    expect(actionProblem(game, go)).toBe('That screen no longer exists');
  });

  it('a screen picked from another world is named as such in a round on this one, not as deleted', () => {
    const { game, world } = withWorld();
    const other = { id: 'w2', name: 'Shadow Realm', maps: [] } as unknown as World;
    game.worlds!.push(other);
    const go = { id: 'a', do: 'move' as const, to: { map: 'm', screen: 's' } };
    expect(actionProblem(game, go, { world })).toBeNull();
    expect(actionProblem(game, go, { world: other })).toBe('That screen is in “W”, not this round’s world');
  });

  it('Reveal / Hide a deleted object; a 🛒 Shop with no 🛒 Open a shop button, or one whose shop is gone', () => {
    const { game } = withWorld();
    expect(actionProblem(game, { id: 'a', do: 'reveal', object: 'gone' })).toBe('That object no longer exists');
    const { world } = withWorld();
    const shop = (role: SlideElement['role']) => objectPointsNowhere(game, { id: 'o', kind: 'shape', role } as never, world);
    expect(shop({ class: 'shop' })).toBe(true);
    expect(shop({ class: 'shop', actions: [{ id: 'n', do: 'note', text: 'Hi' }] })).toBe(true);
    game.shops = [{ id: 'sh', name: 'Market', currency: 'gold', stock: [] }];
    expect(shop({ class: 'shop', actions: [{ id: 'b', do: 'shop', shop: 'sh' }] })).toBe(false);
    // (A deleted shop's button points nowhere on any kind of object.)
    expect(shop({ class: 'npc', actions: [{ id: 'b', do: 'shop', shop: 'gone' }] })).toBe(true);
    expect(shop({ class: 'npc' })).toBe(false);
  });

  it('a 🤫 card button pointing at a 🤫 Card that was deleted (its own card always works)', () => {
    const game = newGame();
    game.cards = [{ id: 'tm', name: 'Treasure map', background: {}, elements: [] }];
    const card = { id: 'a', do: 'card' as const, slide: { background: {}, elements: [] }, saved: 'tm' };
    expect(actionProblem(game, card)).toBeNull();
    game.cards = [];
    expect(actionProblem(game, card)).toBe('That card no longer exists');
    expect(actionProblem(game, { ...card, saved: undefined })).toBeNull();
  });

  it('Show / Hide a deleted space (on its own board, or any) or slide item; the next hidden thing is always there', () => {
    const game = newGame();
    const round = newBoardGameRound('Board');
    game.rounds = [round];
    const id = round.spaces[1].id;
    expect(actionProblem(game, { id: 'a', do: 'reveal', space: id })).toBeNull();
    expect(actionProblem(game, { id: 'a', do: 'hide', space: id }, { board: round })).toBeNull();
    round.spaces.splice(1, 1);
    expect(actionProblem(game, { id: 'a', do: 'reveal', space: id })).toBe('That space no longer exists');
    expect(actionProblem(game, { id: 'a', do: 'hide', space: id }, { board: round })).toBe('That space no longer exists');
    expect(actionProblem(game, { id: 'a', do: 'reveal', next: true })).toBeNull();
    // A slide item: one with a cover anywhere in the game.
    expect(actionProblem(game, { id: 'a', do: 'reveal', item: 'gone' })).toBe('That item no longer exists');
  });

  it('Show / Hide a card on a tile’s answer slide: said as not shown now, never as gone, while the tile is 📽️ Just slides', () => {
    const game = jeopardyGame();
    const board = game.rounds[0] as BoardRound;
    const clue = board.categories[0].clues[0];
    const pic = { ...newImageEl('m1'), cover: { look: 'card' as const } };
    clue.answerSlide.elements.push(pic);
    const show: Action = { id: 'a', do: 'reveal', item: pic.id };
    expect(actionProblem(game, show)).toBeNull();
    setClueType(board, clue, 'standard', { slides: true });
    expect(actionProblem(game, show)).toBe('That card is on an answer slide its tile doesn’t show now');
    expect(actionProblem(game, { ...show, do: 'hide' })).toBe('That card is on an answer slide its tile doesn’t show now');
    expect(itemCard(game, pic.id)).toBe('card 1');
    setClueType(board, clue, 'standard');
    expect(actionProblem(game, show)).toBeNull();
  });

  it('Show / Hide How to win: on a round with no How to win it says so; elsewhere the round being played says when it runs (MERGES-3-SPEC §W)', () => {
    const game = newGame();
    const round = newBoardGameRound('Board');
    game.rounds = [round];
    const win: Action = { id: 'a', do: 'reveal', win: true };
    expect(actionProblem(game, win, { board: round })).toBe('This round has no How to win');
    expect(actionProblem(game, { ...win, do: 'hide' }, { board: round })).toBe('This round has no How to win');
    expect(actionProblem(game, win)).toBeNull();
    round.winNotes = 'Reach Finish';
    expect(actionProblem(game, win, { board: round })).toBeNull();
    // (Not a map screen, with a `screen` beside it, nor a missing object.)
    expect(actionProblem(game, { ...win, screen: { map: 'gone', screen: 'gone' } } as Action, { board: round })).toBeNull();
  });

  it('a pile of tokens naming a token gone; a game’s (picking it up adds to it), none named, or one that gives nothing, is fine', () => {
    const { game, world } = withWorld();
    const pile = { id: 'o', kind: 'shape', role: { class: 'item', item: 'gold', qty: 10 } } as SlideElement;
    expect(objectPointsNowhere(game, pile, world)).toBe(true);
    game.statFields = [{ id: 'gold', name: 'Gold', type: 'number', start: 0, audience: 'sheet', display: 'counter', owner: 'game' }];
    expect(objectPointsNowhere(game, pile, world)).toBe(false);
    game.statFields[0].owner = 'opponent';
    expect(objectPointsNowhere(game, pile, world)).toBe(false);
    game.statFields[0].type = 'text';
    expect(objectPointsNowhere(game, pile, world)).toBe(true);
    game.statFields[0].type = 'number';
    delete game.statFields[0].owner;
    expect(objectPointsNowhere(game, pile, world)).toBe(false);
    expect(objectPointsNowhere(game, { ...pile, role: { class: 'item', qty: 1 } }, world)).toBe(false);
    expect(objectPointsNowhere(game, { ...pile, role: { class: 'item', qty: 5, nothing: true } }, world)).toBe(false);
  });

  it('a 🎲 Roll dice button linked to saved dice that were deleted; dice typed in are never “gone”', () => {
    const game = newGame();
    game.dice = [{ id: 'fate', name: 'Fate dice', showTotal: true, dice: [{ id: 'fd', sides: 6, count: 4 }] }];
    const roll = { id: 'a', do: 'dice' as const, dice: 'Fate dice', diceId: 'fate' };
    expect(actionProblem(game, roll)).toBeNull();
    game.dice[0].name = 'Chaos dice';
    expect(actionProblem(game, roll)).toBeNull();
    game.dice = [];
    expect(actionProblem(game, roll)).toBe('Those dice no longer exist');
    for (const dice of ['Fate dice', '2d6', 'nonsense']) expect(actionProblem(game, { id: 'a', do: 'dice', dice })).toBeNull();
  });

  it('Move by dice the app can’t read', () => {
    const r = newBoardGameRound('B');
    r.mover = { kind: 'dice', dice: '2d6+1' };
    expect(moverDiceUnknown(r)).toBe(true);
    r.mover = { kind: 'dice', dice: '2d6' };
    expect(moverDiceUnknown(r)).toBe(false);
  });
});

describe('every button of a board round, its zones’ too (MERGES-3-SPEC §Z.5)', () => {
  it('allActions takes in a zone’s Buttons list', () => {
    const game = newGame();
    const round = newBoardGameRound('Board');
    round.spaces[1].onLand = [{ id: 'land', do: 'note', text: 'Land' }];
    round.spaces[1].onPass = [{ id: 'pass', do: 'note', text: 'Pass' }];
    round.zones.push({ id: 'z', name: 'Shadow Realm', slide: { background: {}, elements: [] }, actions: [{ id: 'escape', do: 'dice', dice: 'd6' }] });
    game.rounds = [round];
    expect(allActions(game).map((a) => a.id)).toEqual(['pass', 'land', 'escape']);
  });
});

describe('a 💯 Change the score button’s kind (MERGES-3-SPEC §S.2)', () => {
  it('steal, swap, set and multiply work in every list; only + dice total × N needs a slice or a face (a die’s)', () => {
    const game = newGame();
    const score = (effect: NonNullable<Extract<Action, { do: 'score' }>['effect']>): Action => ({ id: 'x', do: 'score', amount: 0, card: true, effect });
    for (const e of [{ kind: 'steal', amount: 300 }, { kind: 'swapScores' }, { kind: 'setScore', amount: 0 }, { kind: 'multiplyScore', factor: 2 }] as const)
      expect([actionProblem(game, score(e)), actionProblem(game, score(e), { outcome: true })]).toEqual([null, null]);
    const dice = score({ kind: 'addRollTimes', multiplier: 100 });
    expect([actionProblem(game, dice), actionProblem(game, dice, { outcome: true })]).toEqual(['Only a die face can do that', null]);
    expect(actionProblem(game, { id: 'c', do: 'score', amount: 100, card: true })).toBeNull();
  });
});
