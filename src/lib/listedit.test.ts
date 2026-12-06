import { describe, expect, it } from 'vitest';
import {
  addTalk,
  aimPastedMove,
  aimPastedRefs,
  BOARD_KINDS,
  boardKindFits,
  buttonDice,
  clearOffset,
  copyActions,
  copyDealPart,
  copyDie,
  copyItem,
  copyName,
  copySavedCard,
  copySegment,
  copyShop,
  copySpaces,
  copyStat,
  copyTotal,
  copyZone,
  faceLines,
  firstTalk,
  isTalk,
  moveTo,
  newShowTarget,
  pasteFor,
  retargetShow,
  rewardFits,
  setShowTarget,
  showTargetHere,
  unlinkGotos,
  winTargetFits,
  setButtonDice,
  showTarget,
  type ShowAction,
} from './listedit';
import { newBoardGameRound } from './boardgame';
import { newDice } from './tools';
import { newWorld } from './rpg';
import { addCopied, type Held } from './roundcopy';
import { newStatField } from './toolset';
import { clone } from './ops';
import { newWheel } from './tools';
import { CARD_NAME_MAX, newGame, newImageEl, slideText, textSlide, type Action, type ItemDef, type SavedCard, type WheelSegment } from './model';

describe('list editing', () => {
  it('moves an entry to its new place, the others closing up', () => {
    const list = ['a', 'b', 'c', 'd'];
    expect(moveTo(list, 0, 2)).toBe(true);
    expect(list).toEqual(['b', 'c', 'a', 'd']);
    expect(moveTo(list, 3, 0)).toBe(true);
    expect(list).toEqual(['d', 'b', 'c', 'a']);
    expect(moveTo(list, 1, 1)).toBe(false);
    expect(moveTo(list, 0, -1)).toBe(false);
    expect(moveTo(list, 3, 4)).toBe(false);
    expect(list).toEqual(['d', 'b', 'c', 'a']);
  });

  it('names copies after the original, numbering them when a copy is there already', () => {
    expect(copyName('Potion', ['Potion'])).toBe('Potion (copy)');
    expect(copyName('Potion', ['Potion', 'Potion (copy)'])).toBe('Potion (copy 2)');
    expect(copyName('Potion', ['Potion', 'Potion (copy)', 'Potion (copy 2)'])).toBe('Potion (copy 3)');
    // A copy of a copy is numbered on.
    expect(copyName('Potion (copy)', ['Potion', 'Potion (copy)'])).toBe('Potion (copy 2)');
    expect(copyName('Potion (copy 2)', ['Potion', 'Potion (copy)', 'Potion (copy 2)'])).toBe('Potion (copy 3)');
  });

  it('copies buttons with fresh ids, their slides too', () => {
    const list: Action[] = [
      { id: 'a1', do: 'popup', slide: textSlide('Boo') },
      { id: 'a2', do: 'question', question: textSlide('Q'), answer: textSlide('A') },
      { id: 'a3', do: 'note', text: 'hi' },
    ];
    const copies = copyActions(list);
    expect(copies.map((a) => a.do)).toEqual(['popup', 'question', 'note']);
    for (const [i, a] of copies.entries()) expect(a.id).not.toBe(list[i].id);
    const [p, q] = copies as [Extract<Action, { do: 'popup' }>, Extract<Action, { do: 'question' }>];
    const orig = list as [Extract<Action, { do: 'popup' }>, Extract<Action, { do: 'question' }>];
    expect(p.slide.elements[0].id).not.toBe(orig[0].slide.elements[0].id);
    expect(q.question.elements[0].id).not.toBe(orig[1].question.elements[0].id);
    expect(q.answer.elements[0].id).not.toBe(orig[1].answer.elements[0].id);
    // Editing the copy leaves the original.
    p.slide.elements.length = 0;
    expect(orig[0].slide.elements).toHaveLength(1);
  });

  it('copies an item, a shop, a stat and a slice under new ids', () => {
    const it: ItemDef = { id: 'i1', name: 'Potion', stackable: true, onUse: [{ id: 'u1', do: 'note', text: 'glug' }] };
    const c = copyItem(it, ['Potion']);
    expect(c).toMatchObject({ name: 'Potion (copy)', stackable: true });
    expect(c.id).not.toBe('i1');
    expect(c.onUse?.[0].id).not.toBe('u1');

    const shop = copyShop({ id: 's1', name: 'Shop', stock: [{ item: 'i1', qty: 3 }] }, ['Shop']);
    expect(shop).toMatchObject({ name: 'Shop (copy)', stock: [{ item: 'i1', qty: 3 }] });
    expect(shop.id).not.toBe('s1');

    const stat = copyStat({ id: 'f1', name: 'HP', type: 'number', start: 10, audience: 'sheet' }, ['HP']);
    expect(stat).toMatchObject({ name: 'HP (copy)', start: 10 });
    expect(stat.id).not.toBe('f1');

    const seg: WheelSegment = { id: 'g1', label: 'Dare', color: '#f00', weight: 1, actions: [{ id: 'x', do: 'score', amount: 5 }] };
    const sc = copySegment(seg);
    expect(sc).toMatchObject({ label: 'Dare', color: '#f00' });
    expect(sc.id).not.toBe('g1');
    expect(sc.actions?.[0].id).not.toBe('x');
  });

  it('copies a zone with its own screen', () => {
    const z = { id: 'z1', name: 'Shadow Realm', slide: textSlide('Stuck'), hostNotes: 'Roll a 6' };
    const c = copyZone(z, ['Shadow Realm']);
    expect(c).toMatchObject({ name: 'Shadow Realm (copy)', hostNotes: 'Roll a 6' });
    expect(c.id).not.toBe('z1');
    expect(c.slide.elements[0].id).not.toBe(z.slide.elements[0].id);
    c.slide.elements.length = 0;
    expect(z.slide.elements).toHaveLength(1);
  });

  it('copies a zone’s buttons with ids of their own (MERGES-3-SPEC §Z.5)', () => {
    const z = { id: 'z1', name: 'Shadow Realm', slide: textSlide('Stuck'), actions: [{ id: 'a1', do: 'dice', dice: 'd6' } as const] };
    const c = copyZone(z, ['Shadow Realm']);
    expect(c.actions).toMatchObject([{ do: 'dice', dice: 'd6' }]);
    expect(c.actions![0].id).not.toBe('a1');
    c.actions!.length = 0;
    expect(z.actions).toHaveLength(1);
    // (None: none.)
    expect(copyZone({ id: 'z2', name: 'Void', slide: textSlide('') }, []).actions).toBeUndefined();
  });

  it('a deleted space or zone: every Send to it points nowhere, a zone’s own buttons’ too (MERGES-3-SPEC §Z.5)', () => {
    const round = newBoardGameRound('Board');
    const [a, b] = round.spaces;
    round.zones.push({ id: 'z', name: 'Shadow Realm', slide: textSlide(''), actions: [{ id: 'e', do: 'goto', space: a.id, who: 'ask' }] });
    b.onLand = [{ id: 'g', do: 'goto', zone: 'z', who: 'ask' }];
    b.onPass = [{ id: 'p', do: 'goto', space: a.id, who: 'ask' }];
    unlinkGotos(round, { space: a.id });
    expect(round.zones[0].actions![0]).toMatchObject({ do: 'goto', space: undefined });
    expect(b.onPass[0]).toMatchObject({ do: 'goto', space: undefined });
    expect(b.onLand[0]).toMatchObject({ do: 'goto', zone: 'z' });
    unlinkGotos(round, { zone: 'z' });
    expect(b.onLand[0]).toMatchObject({ do: 'goto', zone: undefined });
  });

  it('copies a 🤫 card made ahead: its own id and items’ ids, the same words, named “… (copy)”', () => {
    const c: SavedCard = {
      id: 'sc1',
      name: 'Tip A',
      until: 'host',
      background: { color: '#112233' },
      elements: [...textSlide('Bring a spoon').elements, newImageEl('pic')],
    };
    const copy = copySavedCard(c, ['Tip A']);
    expect(copy).toMatchObject({ name: 'Tip A (copy)', until: 'host', background: { color: '#112233' } });
    expect(copy.id).not.toBe('sc1');
    expect(slideText(copy)).toBe('Bring a spoon');
    expect(copy.elements.map((e) => e.id).some((id) => c.elements.some((e) => e.id === id))).toBe(false);
    copy.elements.length = 0;
    expect(c.elements).toHaveLength(2);
    expect(copySavedCard(c, ['Tip A', 'Tip A (copy)']).name).toBe('Tip A (copy 2)');
    // One left blank is a copy of a "Private card".
    expect(copySavedCard({ ...c, name: '  ' }, []).name).toBe('Private card (copy)');
    // A name as long as a card's can be keeps its "(copy N)" within that: the copies stay apart once reloaded.
    const long = 'L'.repeat(CARD_NAME_MAX - 2) + 'xy';
    const cut = 'L'.repeat(CARD_NAME_MAX - 10);
    const one = copySavedCard({ ...c, name: long }, [long]).name;
    expect(one).toBe(`${cut} (copy)`);
    const two = copySavedCard({ ...c, name: long }, [long, one]).name;
    expect(two).toBe(`${cut} (copy 2)`);
    // (A copy's copy too.)
    expect(copySavedCard({ ...c, name: two }, [long, one, two]).name).toBe(`${cut} (copy 3)`);
    const many = [long, one, ...Array.from({ length: 98 }, (_, i) => `${cut} (copy ${i + 2})`)];
    for (const n of [...many, copySavedCard({ ...c, name: long }, many).name]) expect(n.length).toBeLessThanOrEqual(CARD_NAME_MAX);
    expect(new Set([...many, copySavedCard({ ...c, name: long }, many).name]).size).toBe(many.length + 1);
    // (A name short enough keeps all of it.)
    expect(copySavedCard({ ...c, name: 'S'.repeat(CARD_NAME_MAX - 10) }, []).name).toBe(`${'S'.repeat(CARD_NAME_MAX - 10)} (copy)`);
  });

  it('reads a pasted list of faces one a line, without blank lines, at most 100', () => {
    expect(faceLines(' Sip \r\n\nDare\n  \nSing\n')).toEqual(['Sip', 'Dare', 'Sing']);
    expect(faceLines(Array.from({ length: 120 }, (_, i) => `F${i}`).join('\n'))).toHaveLength(100);
  });
});

describe('copying board spaces', () => {
  it('keeps the links between the copies, gives them names of their own and their own buttons', () => {
    const round = newBoardGameRound('Board');
    round.zones.push({ id: 'z', name: 'Shadow Realm', slide: textSlide('') });
    const [a, b, c] = round.spaces;
    a.name = 'Start';
    b.onLand = [
      { id: 'g1', do: 'goto', space: a.id, who: 'ask' },
      { id: 'g2', do: 'goto', space: c.id, who: 'ask' },
      { id: 'g3', do: 'goto', zone: 'z', who: 'ask' },
      { id: 'r1', do: 'reveal', space: a.id },
      { id: 'r2', do: 'hide', space: 'elsewhere' },
    ];
    const copies = copySpaces(round, [a, b], 40, 40);
    expect(copies.map((x) => x.name)).toEqual(['Space 13', 'Space 14']);
    expect(copies.map((x) => [x.x - [a, b][copies.indexOf(x)].x, x.y - [a, b][copies.indexOf(x)].y])).toEqual([
      [40, 40],
      [40, 40],
    ]);
    // a → b is kept (between the copies); b → c (left behind) isn't.
    expect(copies[0].next).toEqual([copies[1].id]);
    expect(copies[1].next).toEqual([]);
    expect(copies.every((x) => !round.spaces.some((y) => y.id === x.id))).toBe(true);
    const [g1, g2, g3] = copies[1].onLand!;
    expect(g1.id).not.toBe('g1');
    // A Send to a copied space goes to its copy; to one left behind on this board it stays; a zone here stays.
    expect([g1.do === 'goto' && g1.space, g2.do === 'goto' && g2.space, g3.do === 'goto' && g3.zone]).toEqual([copies[0].id, c.id, 'z']);
    // A Show of a copied space shows its copy; a Hide of one not on this board aims at nothing (it's picked again).
    const [, , , r1, r2] = copies[1].onLand!;
    expect([r1.do === 'reveal' && r1.space, r2.do === 'hide' && r2.space]).toEqual([copies[0].id, undefined]);
  });

  it('leaves Send to buttons for spaces and zones another board hasn’t got with nothing chosen, and keeps unique names', () => {
    const from = newBoardGameRound('A');
    from.spaces[0].name = 'Lava';
    from.spaces[0].onPass = [
      { id: 'g', do: 'goto', space: from.spaces[5].id, who: 'ask' },
      { id: 'h', do: 'goto', zone: 'elsewhere', who: 'ask' },
    ];
    const to = newBoardGameRound('B');
    const [copy] = copySpaces(to, [from.spaces[0]], 0, 0);
    expect(copy.name).toBe('Lava');
    const [g, h] = copy.onPass!;
    expect([g.do === 'goto' && g.space, h.do === 'goto' && h.zone]).toEqual([undefined, undefined]);
  });

  it('keeps the copies on the board, in shape', () => {
    const round = newBoardGameRound('Board');
    const right = round.spaces.reduce((m, s) => (s.x > m.x ? s : m));
    const left = round.spaces.reduce((m, s) => (s.x < m.x ? s : m));
    const copies = copySpaces(round, [left, right], 5000, 0);
    expect(copies[1].x).toBe(1880);
    expect(copies[1].x - copies[0].x).toBe(right.x - left.x);
  });

  it('moves copies clear of the spaces already there', () => {
    const round = newBoardGameRound('Board');
    const s = round.spaces[0];
    expect(clearOffset(round, [s])).toBe(40);
    round.spaces.push({ ...s, id: 'c1', x: s.x + 40, y: s.y + 40 });
    expect(clearOffset(round, [s])).toBe(80);
  });
});

describe('copying a deal’s part and a die', () => {
  it('a part: its own id and card, a name that fits', () => {
    const part = { id: 'p1', name: 'Wolf', count: 2, card: textSlide('You eat a villager each night'), draw: 'own' as const };
    const copy = copyDealPart(part, ['Wolf', 'Villager']);
    expect(copy).toMatchObject({ name: 'Wolf (copy)', count: 2, draw: 'own' });
    expect(copy.id).not.toBe('p1');
    expect(copy.card.elements[0].id).not.toBe(part.card.elements[0].id);
    expect(slideText(copy.card)).toBe('You eat a villager each night');
    expect(copyDealPart({ ...part, name: 'Wolf (copy)' }, ['Wolf', 'Wolf (copy)']).name).toBe('Wolf (copy 2)');
    expect(copyDealPart({ ...part, name: 'A very long part name here' }, []).name.length).toBeLessThanOrEqual(24);
    // A long name (23 of the 24 letters): it is cut, never its "(copy N)", so each copy's name is its own.
    const long = 'Werewolf of London Town';
    const names = [long];
    for (let i = 0; i < 3; i++) names.push(copyDealPart({ ...part, name: long }, names).name);
    expect(names).toEqual([long, 'Werewolf of Lo (copy)', 'Werewolf of Lo (copy 2)', 'Werewolf of Lo (copy 3)']);
    expect(names.every((n) => n.length <= 24)).toBe(true);
    // (A copy of a copy is the next one too.)
    expect(copyDealPart({ ...part, name: names[1] }, names).name).toBe('Werewolf of Lo (copy 4)');
  });

  it('a die and a range of totals: their own ids, their buttons copied', () => {
    const btn: Action = { id: 'a1', do: 'note', text: 'Sing' } as Action;
    const die = { id: 'd1', sides: 2, count: 1, customFaces: [{ label: 'Sip', actions: [btn] }, { label: 'Dare' }] };
    const copy = copyDie(die);
    expect(copy.id).not.toBe('d1');
    expect(copy.customFaces?.[0].actions?.[0].id).not.toBe('a1');
    expect(copy.customFaces?.map((f) => f.label)).toEqual(['Sip', 'Dare']);
    const total = copyTotal({ id: 't1', min: 2, max: 4, outcome: { label: 'Take a sip', actions: [btn] } });
    expect(total).toMatchObject({ min: 2, max: 4, outcome: { label: 'Take a sip' } });
    expect(total.id).not.toBe('t1');
    expect(total.outcome.actions?.[0].id).not.toBe('a1');
  });
});

describe('pasting buttons: a Score keeps its kind and its card in every list (MERGES-3-SPEC §S.5)', () => {
  const copied: Action[] = [
    { id: 'c1', do: 'score', amount: 100, card: true },
    { id: 's1', do: 'score', amount: 0, card: true, effect: { kind: 'steal', amount: 300 } },
    { id: 'b1', do: 'score', amount: 0, card: true, effect: { kind: 'setScore', amount: 0 } },
    { id: 'd1', do: 'score', amount: 0, card: true, effect: { kind: 'addRollTimes', multiplier: 100 } },
    { id: 'p1', do: 'score', amount: -50, who: 'all' },
    { id: 't1', do: 'timer', seconds: 10 },
  ];

  it('a die face keeps them all as they are', () => {
    expect(pasteFor(copied, 'dice')).toEqual(copied);
  });

  it('a wheel slice, a space, an object or a token keeps a kind and a card; only + dice total × N is left out, never changing the copy', () => {
    const before = JSON.stringify(copied);
    const kept = copied.filter((a) => a.id !== 'd1');
    expect([pasteFor(copied, 'wheel'), pasteFor(copied), pasteFor(copied, undefined, true)]).toEqual([kept, kept, kept]);
    expect(JSON.stringify(copied)).toBe(before);
  });
});

describe('board-game buttons: which lists hold them', () => {
  const plain = newGame();
  const withBoard = newGame();
  withBoard.rounds.push(newBoardGameRound('Board'));
  const fits = (place: 'space' | 'moves' | 'none', game = withBoard, adding = true) => BOARD_KINDS.filter((k) => boardKindFits(k, place, game, adding));

  it('a space holds all four, in any game', () => {
    expect(fits('space', plain)).toEqual(['goto', 'steps', 'skip', 'again']);
  });

  it('a token’s Spend, a slice’s and a face’s offer the three moves once the game has a board-game round, never 📍 Send to', () => {
    expect(fits('moves')).toEqual(['steps', 'skip', 'again']);
    expect(fits('moves', plain)).toEqual([]);
  });

  it('a paste keeps the three there whatever the game has; Send to stays out, and an RPG object’s list takes none', () => {
    expect(fits('moves', plain, false)).toEqual(['steps', 'skip', 'again']);
    expect(fits('none', withBoard, false)).toEqual([]);
    expect(fits('none')).toEqual([]);
  });
});

describe('a new or pasted 🙈 Hide where map screens are the only target (a token’s Spend list, an item’s Use, a slice)', () => {
  const onlyScreens = { objects: [], spaces: [], items: [], screens: ['m1/cave', 'm1/lake'] };

  it('aims at the first map screen, and only when nothing else is here', () => {
    expect(newShowTarget('hide', onlyScreens)).toBe('c:m1/cave');
    // Anything else here comes first (an object list's first target stays its first object), and a Show has the next hidden thing.
    expect(newShowTarget('hide', { ...onlyScreens, objects: ['chest'] })).toBe('o:chest');
    expect(newShowTarget('hide', { ...onlyScreens, items: ['pic'] })).toBe('i:pic');
    expect(newShowTarget('reveal', onlyScreens)).toBe('next');
    expect(newShowTarget('hide', { objects: [], spaces: [] })).toBeNull();
  });

  it('a pasted one keeps its screen when it’s here, else aims at the first one', () => {
    const lake: ShowAction = { id: '1', do: 'hide', screen: { map: 'm1', screen: 'lake' } };
    retargetShow(lake, onlyScreens);
    expect(showTarget(lake)).toBe('c:m1/lake');
    const chest: ShowAction = { id: '2', do: 'hide', object: 'chest' };
    retargetShow(chest, onlyScreens);
    expect(chest).toEqual({ id: '2', do: 'hide', screen: { map: 'm1', screen: 'cave' } });
  });
});

describe('a Show / Hide aimed at 🏆 How to win (MERGES-3-SPEC §W.5, W2)', () => {
  const none = { objects: [], spaces: [] };

  it('the editor’s select: `w` round trips as `win: true`, one target, the others go', () => {
    const a: ShowAction = { id: '1', do: 'hide', space: 's1', screen: { map: 'm', screen: 'x' } };
    setShowTarget(a, 'w');
    expect(a).toEqual({ id: '1', do: 'hide', win: true });
    expect(showTarget(a)).toBe('w');
    setShowTarget(a, 's:s2');
    expect(a).toEqual({ id: '1', do: 'hide', space: 's2' });
  });

  it('is here only where the list may hold it (a space’s or zone’s; a token’s, a slice’s or a face’s with a board-game round)', () => {
    expect([showTargetHere('w', 'reveal', { ...none, win: true }), showTargetHere('w', 'hide', { ...none, win: true })]).toEqual([true, true]);
    expect([showTargetHere('w', 'reveal', none), showTargetHere('w', 'hide', { ...none, win: false })]).toEqual([false, false]);
  });

  it('the editor offers it on a space’s list in any game, a token’s, a slice’s or a face’s only with a board-game round, and nowhere else', () => {
    const plain = newGame();
    const withBoard = newGame();
    withBoard.rounds.push(newBoardGameRound('Board'));
    const places = ['space', 'moves', 'none'] as const;
    expect(places.map((p) => winTargetFits(p, plain))).toEqual([true, false, false]);
    expect(places.map((p) => winTargetFits(p, withBoard))).toEqual([true, true, false]);
  });

  it('a new Hide with nothing else to aim at aims at it; anything else here comes first', () => {
    expect(newShowTarget('hide', { ...none, win: true })).toBe('w');
    expect(newShowTarget('hide', { ...none, screens: ['m1/cave'], win: true })).toBe('c:m1/cave');
    // Masked (one window, in play): the editor passes no screens, so it still aims at How to win.
    expect(newShowTarget('hide', { ...none, screens: [], win: true })).toBe('w');
    expect(newShowTarget('hide', { ...none, spaces: ['s1'], win: true })).toBe('s:s1');
    expect(newShowTarget('reveal', { ...none, win: true })).toBe('next');
  });

  it('a pasted one keeps it where it may be held, else aims again', () => {
    const keep: ShowAction = { id: '1', do: 'reveal', win: true };
    retargetShow(keep, { ...none, spaces: ['s1'], win: true });
    expect(keep).toEqual({ id: '1', do: 'reveal', win: true });
    const moved: ShowAction = { id: '2', do: 'reveal', win: true };
    retargetShow(moved, { objects: ['chest'], spaces: [] });
    expect(moved).toEqual({ id: '2', do: 'reveal', object: 'chest' });
  });
});

describe('a pasted 🚪 Go to a screen (MERGES-3-SPEC §D.5)', () => {
  it('keeps an Arrive at that is on the screen it goes to, and clears one that isn’t', () => {
    const world = newWorld('Land');
    const map = world.maps[0];
    const [a1] = map.screens;
    const rock = newImageEl('x');
    a1.slide.elements.push(rock);
    const kept: Extract<Action, { do: 'move' }> = { id: 'k', do: 'move', to: { map: map.id, screen: a1.id }, arrive: rock.id, who: 'party' };
    aimPastedMove(kept, world);
    expect(kept).toMatchObject({ to: { map: map.id, screen: a1.id }, arrive: rock.id });
    // From another world: aimed at this one's first screen, and its object there is gone.
    const moved: Extract<Action, { do: 'move' }> = { id: 'm', do: 'move', to: { map: 'elsewhere', screen: 'x' }, arrive: 'their-rock', who: 'party' };
    aimPastedMove(moved, world);
    expect(moved.to).toEqual({ map: map.id, screen: a1.id });
    expect('arrive' in moved).toBe(false);
    // An object of the right world, but not on that screen.
    const stale: Extract<Action, { do: 'move' }> = { id: 's', do: 'move', to: { map: map.id, screen: a1.id }, arrive: 'gone' };
    aimPastedMove(stale, world);
    expect(stale.arrive).toBeUndefined();
  });
});

describe('a pasted button’s token, shop and wheel, on its settled ids (MERGES-3-SPEC §X.5)', () => {
  it('keep this game’s own one the paste settled on, and pick again one this game still hasn’t got', () => {
    const from = newGame();
    const gold = newStatField('Gold');
    from.statFields = [gold];
    from.wheels.push(newWheel('Spin'));
    // (Held: the Gold, not the wheel or the shop the buttons name.)
    const held: Held = { wheels: [], dice: [], statFields: [gold], shops: [], cards: [], media: [] };
    const to = newGame();
    const first = newStatField('Tickets');
    const mine = newStatField('Gold');
    to.statFields = [first, mine];
    to.wheels.push(newWheel('Here'));
    to.shops = [{ id: 'shop-here', name: 'Market', currency: first.id, stock: [] }];
    const list: Action[] = [
      { id: 'g', do: 'stat', field: gold.id, op: 'add', amount: 3 },
      { id: 's', do: 'shop', shop: 'their-shop' },
      { id: 'w', do: 'wheel', wheel: from.wheels[0].id, also: [from.wheels[0].id, 'players'] },
    ];
    const settled = addCopied(to, list, held).pasted;
    for (const a of settled) aimPastedRefs(a, to, to.statFields);
    // The Gold is this game's own (same name and content), not re-aimed at the first token.
    expect(settled[0]).toMatchObject({ do: 'stat', field: mine.id });
    expect(settled[1]).toMatchObject({ do: 'shop', shop: 'shop-here' });
    expect(settled[2]).toMatchObject({ do: 'wheel', wheel: to.wheels[0].id, also: ['players'] });
    expect(to.statFields.map((f) => f.name)).toEqual(['Tickets', 'Gold']);
  });
});

describe('a button pasted into a 🎁 reward list (rewardFits)', () => {
  it('one giving a game’s or an opponent’s token is left out, before its token comes along; a player’s fits', () => {
    const from = newGame();
    const pot = { ...newStatField('Pot'), owner: 'game' as const };
    const tickets = newStatField('Tickets');
    from.statFields = [pot, tickets];
    const held: Held = { wheels: [], dice: [], statFields: clone(from.statFields), shops: [], cards: [], media: [] };
    const list: Action[] = [
      { id: 'p', do: 'stat', field: pot.id, op: 'add', amount: 1 },
      { id: 't', do: 'stat', field: tickets.id, op: 'add', amount: 1 },
      { id: 'x', do: 'stat', field: 'gone', op: 'add', amount: 1 },
      { id: 's', do: 'stat', field: tickets.id, op: 'set', amount: 1 },
    ];
    // In another game, from the clipboard's tokens: only the player's token, and one to pick again here.
    const to = newGame();
    to.statFields = [newStatField('Tickets')];
    const fits = list.filter((a) => rewardFits(a, to, held.statFields));
    expect(fits.map((a) => a.id)).toEqual(['t', 'x']);
    addCopied(to, fits, held);
    expect(to.statFields.map((f) => f.name)).toEqual(['Tickets']);
    // In the same game, by this game's own.
    expect(list.filter((a) => rewardFits(a, from, [])).map((a) => a.id)).toEqual(['t', 'x']);
    // (An opponent's, the Boss's HP, too.)
    const boss = { ...newStatField('HP'), owner: 'opponent' as const, opponent: 'The Boss' };
    expect(rewardFits({ id: 'b', do: 'stat', field: boss.id, op: 'add', amount: 1 }, { statFields: [boss] }, [])).toBe(false);
  });
});

describe('💬 Talk buttons in lists', () => {
  const talk: Action = { id: 't', do: 'popup', slide: textSlide('Hello'), talk: true };
  it('pasted onto an RPG object’s list it stays a 💬 Talk; anywhere else it’s a plain Show a slide', () => {
    expect(pasteFor([talk], undefined, true)).toEqual([talk]);
    expect(pasteFor([talk])).toEqual([{ id: 't', do: 'popup', slide: talk.slide }]);
    expect(pasteFor([talk], 'wheel')).toEqual([{ id: 't', do: 'popup', slide: talk.slide }]);
  });
  it('the editor’s dialogue slide is the first 💬 Talk; ＋ Add dialogue slide puts a new one first', () => {
    const role: { actions?: Action[] } = { actions: [{ id: 'n', do: 'note', text: 'x' }] };
    expect(firstTalk(role.actions)).toBeUndefined();
    const t = addTalk(role);
    expect(role.actions!.map((a) => a.id)).toEqual([t.id, 'n']);
    expect(firstTalk(role.actions)).toBe(t);
    expect(isTalk(t) && slideText(t.slide)).toBe('');
  });
});

describe('a 🎲 Roll dice button’s box (MERGES-3-SPEC §L.4)', () => {
  type Roll = Extract<Action, { do: 'dice' }>;
  it('links saved dice by their name trimmed, the first of two alike; an emptied box links none', () => {
    const game = {
      dice: [
        { ...newDice(' Fate dice'), id: 'fate' },
        { ...newDice('Fate dice'), id: 'twin' },
        { ...newDice(''), id: 'blank' },
      ],
    };
    const a: Roll = { id: 'b', do: 'dice', dice: 'd20' };
    setButtonDice(game, a, '  FATE DICE ');
    expect(a).toEqual({ id: 'b', do: 'dice', dice: ' Fate dice', diceId: 'fate' });
    expect(buttonDice(game, a)).toBe(game.dice[0]);
    for (const text of ['', '  ']) {
      setButtonDice(game, a, text);
      expect(a).toEqual({ id: 'b', do: 'dice', dice: text });
      expect(buttonDice(game, a)).toBeUndefined();
    }
  });
});
