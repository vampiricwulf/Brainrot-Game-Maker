import { describe, expect, it } from 'vitest';
import {
  addBundledRound,
  addCopied,
  addDealFrom,
  addMedia,
  bringAlong,
  dealWheelName,
  bundleRound,
  copiedWords,
  copiesMessage,
  copyRound,
  mergedMessage,
  placeFor,
  settleFiles,
  uniqueName,
  migrationKeeps,
  stepsBringBackObjectFields,
  stepsBringBackOutcomes,
  takeCopiedSlide,
  type CopyIds,
  type Held,
} from './roundcopy';
import { keepScreen } from './rpg';
import { clipboard } from './clipboard.svelte';
import { isBoard, isRpg, migrateGame, newFinalRound, newGame, newImageEl, newRound, type BoardRound, type Game } from './model';
import { diff } from './historyops';
import { clone } from './ops';
import { addSampleGame, dungeonRound, miniQuestRound } from './samples';
import { presetStat } from './rpgpresets';
import { newStatField } from './toolset';
import { newDice, newWheel } from './tools';
import { DEAL_TEMPLATES, dealFromTemplate } from './deals';
import { actionProblem } from './refs';
import { newBoardGameRound } from './boardgame';
import { newId, newTextEl, textSlide, type Action, type BoardGameRound, type WheelSegment } from './model';
import { WHEEL_TEMPLATES, wheelFromTemplate } from './wheeltemplates';

describe('rounds between games', () => {
  it('a wheel a round brings along aims its 👁 Show / 🙈 Hide at the copy’s slide items and spaces', () => {
    const a = newGame();
    const w = newWheel('Show it');
    const r = newRound('Board', 1);
    const clue = r.categories[0].clues[0];
    const covered = { ...newTextEl('Secret'), cover: { look: 'card' as const } };
    clue.questionSlide.elements.push(covered);
    clue.type = 'wheel';
    clue.wheelId = w.id;
    const bg = newBoardGameRound('Race');
    const trap = bg.spaces[2];
    // (The board game's spaces' own buttons point at the wheel, so it comes along.)
    bg.spaces[1].onLand = [{ id: 'sp', do: 'wheel', wheel: w.id } as Action];
    const seg = (actions: Action[]): WheelSegment => ({ ...w.segments[0], actions });
    w.segments = [seg([{ id: 'i', do: 'reveal', item: covered.id }]), seg([{ id: 's', do: 'hide', space: trap.id }])];
    a.wheels.push(w);
    a.rounds.push(r, bg);
    const b = newGame();
    const r2 = addBundledRound(b, bundleRound(a, r));
    const bg2 = addBundledRound(b, bundleRound(a, bg));
    const copyItem = isBoard(r2) ? r2.categories[0].clues[0].questionSlide.elements.find((e) => e.cover)!.id : '';
    const copySpace = bg2.mode === 'boardgame' ? bg2.spaces[2].id : '';
    expect([copyItem, copySpace]).not.toContain(covered.id);
    // (One wheel each time: the second paste brings a copy of its own, aimed at that round.)
    const targets = b.wheels.flatMap((x) => x.segments.flatMap((sg) => sg.actions ?? []));
    expect(targets.some((x) => x.do === 'reveal' && x.item === copyItem)).toBe(true);
    expect(targets.some((x) => x.do === 'hide' && x.space === copySpace)).toBe(true);
    for (const x of targets.filter((t) => (t.do === 'reveal' && t.item === copyItem) || (t.do === 'hide' && t.space === copySpace)))
      expect(actionProblem(b, x)).toBeNull();
    // Pasted again: that copy's wheel aims at its own item too.
    const r3 = addBundledRound(b, bundleRound(a, r));
    const item3 = isBoard(r3) ? r3.categories[0].clues[0].questionSlide.elements.find((e) => e.cover)!.id : '';
    const wheel3 = b.wheels.find((x) => isBoard(r3) && x.id === r3.categories[0].clues[0].wheelId)!;
    expect(wheel3.segments[0].actions).toEqual([{ id: 'i', do: 'reveal', item: item3 }]);
    // Pasted into its own game: the game's wheel keeps the original's.
    addBundledRound(a, bundleRound(a, r));
    expect(a.wheels).toHaveLength(1);
    expect(a.wheels[0].segments[0].actions).toEqual([{ id: 'i', do: 'reveal', item: covered.id }]);
  });

  it('a board round takes its wheel (and the wheel’s picture) and its tile images along', () => {
    const a = newGame();
    const w = newWheel('Spin');
    w.segments[0].media = 'm1';
    a.wheels.push(w, newWheel('Unused'));
    a.media.push(
      { id: 'm1', name: 'a.png', mime: 'image/png', size: 1, kind: 'image' },
      { id: 'm2', name: 'b.png', mime: 'image/png', size: 1, kind: 'image' },
    );
    a.media.push({ id: 'm3', name: 'x.png', mime: 'image/png', size: 1, kind: 'image' });
    const r = newRound('Board', 2);
    r.categories[0].clues[0].type = 'wheel';
    r.categories[0].clues[0].wheelId = w.id;
    r.categories[1].image = 'm2';
    a.rounds.push(r);
    const b = newGame();
    b.media.push({ id: 'other', name: 'a.png', mime: 'image/png', size: 1, kind: 'image' });
    const added = addBundledRound(b, bundleRound(a, r));
    expect(b.wheels.map((x) => x.name)).toEqual(['Spin']);
    expect(b.media.map((m) => m.id)).toEqual(['other', 'm1', 'm2']);
    // (A name already taken here gets another.)
    expect(b.media[1].name).not.toBe('a.png');
    // Fresh ids: it never mixes with the original.
    expect(added.id).not.toBe(r.id);
    expect(isBoard(added) && added.categories[0].id).not.toBe(r.categories[0].id);
  });

  it('a Final takes its 🤫 cards’ files along, and its copy gets fresh card ids', () => {
    const a = newGame();
    a.media.push(
      { id: 'm1', name: 'hint.png', mime: 'image/png', size: 1, kind: 'image' },
      { id: 'm2', name: 'unused.png', mime: 'image/png', size: 1, kind: 'image' },
    );
    const f = newFinalRound();
    f.cards = [{ id: 'fc1', name: 'Leader hint', background: {}, elements: [{ ...newImageEl('m1'), id: 'e1' }], to: 'playing' }];
    a.rounds.push(f);
    const b = newGame();
    const added = addBundledRound(b, bundleRound(a, f));
    expect(b.media.map((m) => m.id)).toEqual(['m1']);
    if (added.mode !== 'final') throw new Error('not a Final');
    expect(added.cards).toHaveLength(1);
    expect(added.cards![0]).toMatchObject({ name: 'Leader hint', to: 'playing' });
    expect([added.cards![0].id, added.cards![0].elements[0].id]).not.toContain('fc1');
    expect(added.cards![0].elements[0].id).not.toBe('e1');
  });

  it('an RPG round takes its world and the tokens and stats on it; pasting twice adds them once', () => {
    const a = newGame();
    a.rounds.push(dungeonRound(a));
    addSampleGame(a);
    const rpg = a.rounds.find(isRpg)!;
    const b = newGame();
    copyRound(a, rpg);
    const first = addBundledRound(b, clipboard.round!);
    addBundledRound(b, clipboard.round!);
    expect(b.worlds).toHaveLength(1);
    expect(isRpg(first) && first.world).toBe(rpg.world);
    expect(b.statFields?.map((f) => f.name)).toEqual(['Potion']);
    expect(b.rounds.map((r) => r.name)).toEqual(['Dungeon', 'Dungeon (copy)']);
  });

  it('a board-game round takes the stats its spaces change', () => {
    const a = newGame();
    addSampleGame(a);
    const bg = a.rounds.find((r) => r.mode === 'boardgame')!;
    const bundle = bundleRound(a, bg);
    // The sample's board gives Gold for passing Start: Gold comes along (and no world).
    expect(bundle.statFields?.map((f) => f.name)).toEqual(['Gold']);
    expect(bundle.worlds).toEqual([]);
  });

  it('a round’s own plates list takes its tokens along, and a copy of one points at the copy', () => {
    const a = newGame();
    const board = newRound('Quiz');
    a.rounds = [board];
    const tix = { ...newStatField('Tickets'), symbol: '🎟' };
    const gold = newStatField('Gold');
    a.statFields = [tix, gold, newStatField('Unused')];
    board.plates = [gold.id];
    expect(bundleRound(a, board).statFields?.map((f) => f.name)).toEqual(['Gold']);
    // Into a game whose Gold has this id but other content: it comes as a copy, and the list names the copy.
    const b = newGame();
    b.statFields = [{ ...gold, start: 7 }];
    const added = addBundledRound(b, bundleRound(a, board));
    const copy = b.statFields!.find((f) => f.name === 'Gold (copy)')!;
    expect(copy.id).not.toBe(gold.id);
    expect(isBoard(added) && added.plates).toEqual([copy.id]);
  });

  it('takes along what its things point at, however far: a wheel only a token’s Spend button spins', () => {
    const a = newGame();
    const tile = newWheel('Tile');
    const prize = newWheel('Prize');
    a.wheels.push(tile, prize, newWheel('Unused'));
    a.statFields = [{ ...newStatField('Key'), id: 'key', spendCost: 1, onUse: [{ id: 'u1', do: 'wheel', wheel: prize.id }] }];
    tile.segments[0].actions = [{ id: 's1', do: 'stat', field: 'key', op: 'add', amount: 1 }];
    const r = newRound('', 1);
    r.categories[0].clues[0].type = 'wheel';
    r.categories[0].clues[0].wheelId = tile.id;
    a.rounds.push(newRound('First', 1), r);
    const b = bundleRound(a, r);
    expect(b.wheels.map((w) => w.name)).toEqual(['Tile', 'Prize']);
    expect(b.statFields.map((i) => i.name)).toEqual(['Key']);
    // Its name as its game showed it, for messages.
    expect(b.label).toBe('Round 2');
  });

  it('a board game’s 🎲 Roll dice button brings its saved dice by id (renamed, still them; the button rolls them there)', () => {
    const a = newGame();
    const fate = { ...newDice('Fate dice'), id: 'fate' };
    a.dice.push(fate, newDice('Unused'));
    const bg = newBoardGameRound('Race');
    bg.spaces[1].onLand = [{ id: 'r1', do: 'dice', dice: 'Fate dice', diceId: 'fate' }];
    a.rounds.push(bg);
    fate.name = 'Chaos dice';
    expect(bundleRound(a, bg).dice.map((d) => d.name)).toEqual(['Chaos dice']);
    const b = newGame();
    const added = addBundledRound(b, bundleRound(a, bg));
    expect(b.dice.map((d) => d.id)).toEqual(['fate']);
    const roll = added.mode === 'boardgame' ? added.spaces[1].onLand![0] : undefined;
    expect(roll && actionProblem(b, roll)).toBeNull();
  });

  it('a board game’s zone buttons bring what they use, and point at the copy’s own zones (MERGES-3-SPEC §Z.5)', () => {
    const a = newGame();
    const fate = { ...newDice('Fate dice'), id: 'fate' };
    const w = { ...newWheel('Escape'), id: 'esc' };
    a.dice.push(fate, newDice('Unused'));
    a.wheels.push(w, newWheel('Other'));
    const bg = newBoardGameRound('Race');
    bg.zones.push({
      id: 'z',
      name: 'Shadow Realm',
      slide: { background: {}, elements: [] },
      actions: [
        { id: 'r1', do: 'dice', dice: 'Fate dice', diceId: 'fate' },
        { id: 'w1', do: 'wheel', wheel: 'esc' },
        { id: 'g1', do: 'goto', zone: 'z', who: 'ask' },
      ],
    });
    a.rounds.push(bg);
    const bundle = bundleRound(a, bg);
    expect([bundle.dice.map((d) => d.id), bundle.wheels.map((x) => x.id)]).toEqual([['fate'], ['esc']]);
    const b = newGame();
    const added = addBundledRound(b, bundle);
    if (added.mode !== 'boardgame') throw new Error('not a board game');
    const [zone] = added.zones;
    expect(zone.actions!.map((x) => actionProblem(b, x, { board: added }))).toEqual([null, null, null]);
    expect(zone.actions![2]).toMatchObject({ do: 'goto', zone: zone.id });
    expect(zone.actions!.map((x) => x.id)).not.toContain('r1');
  });

  it('puts a new round before the Final at the end, unless it is a Final', () => {
    const g = newGame();
    g.rounds.push(newRound('A'), newFinalRound());
    expect(placeFor(g, newRound('B'))).toBe(1);
    expect(placeFor(g, newFinalRound())).toBe(2);
  });

  it('a world (and token) with this game’s id but other content comes in as a copy, with references remapped', () => {
    const a = newGame();
    a.rounds.push(dungeonRound(a));
    addSampleGame(a);
    const rpg = a.rounds.find(isRpg)!;
    const world = a.worlds!.find((w) => w.id === rpg.world)!;
    const potion = a.statFields!.find((f) => f.name === 'Potion')!;
    // The same game, another copy: its world was renamed and its potion changed since.
    const b = clone(a) as Game;
    b.worlds!.find((w) => w.id === world.id)!.name = 'Renamed here';
    b.statFields!.find((f) => f.id === potion.id)!.price = 99;
    const copied: string[] = [];
    const added = addBundledRound(b, bundleRound(a, rpg), undefined, copied);
    expect(b.worlds).toHaveLength(a.worlds!.length + 1);
    expect(b.worlds!.find((w) => w.id === world.id)!.name).toBe('Renamed here');
    const copy = b.worlds![b.worlds!.length - 1];
    expect(copy.id).not.toBe(world.id);
    expect(copy.name).toBe(world.name);
    expect(isRpg(added) && added.world).toBe(copy.id);
    // The potion came as a copy too, and the copied world's objects point at it.
    expect(b.statFields).toHaveLength(a.statFields!.length + 1);
    const potion2 = b.statFields![b.statFields!.length - 1];
    expect(potion2.price).toBe(potion.price);
    // (Named apart from this game's own potion.)
    expect(potion2.name).toBe('Potion (copy)');
    expect(JSON.stringify(copy)).toContain(potion2.id);
    expect(JSON.stringify(copy)).not.toContain(`"${potion.id}"`);
    expect(copied).toEqual([`“${world.name}” world`, '“Potion” token']);
    expect(copiesMessage(copied, 'the file')).toMatch(/^Brought the file’s “.+” world and “Potion” token as copies/);
  });

  it('dice with this game’s id but other ones come in as a copy; a button that rolls this game’s by name keeps rolling this game’s', () => {
    /** A game whose dice “six” are `name`, of `sides`. */
    const gameWith = (name: string, sides: number) => {
      const g = newGame();
      g.dice = [{ id: 'six', name, showTotal: true, dice: [{ id: 'sd', sides, count: 1 }] }];
      return g;
    };
    /** A copy of the same game with the dice otherwise, whose round rolls “d6” by name and those dice by their link. */
    const copyOf = (name: string) => {
      const a = gameWith(name, 20);
      const r = newBoardGameRound('Board');
      r.mover = { kind: 'step' };
      r.spaces[1].onLand = [{ id: 'fight', do: 'dice', dice: 'd6' }];
      r.spaces[2].onLand = [{ id: 'attack', do: 'dice', dice: name, diceId: 'six' }];
      a.rounds.push(r);
      return bundleRound(a, r);
    };
    const rolls = (r: ReturnType<typeof addBundledRound>) => (r as BoardGameRound).spaces.flatMap((s) => s.onLand ?? []);
    // (There, no saved dice were named “d6”: a plain one.)
    const b = gameWith('d6', 6);
    const copied: string[] = [];
    const added = addBundledRound(b, copyOf('Attack'), undefined, copied);
    expect([copied, b.dice.map((d) => d.name)]).toEqual([['“Attack” dice'], ['d6', 'Attack']]);
    expect(rolls(added)).toEqual([expect.objectContaining({ dice: 'd6', diceId: 'six' }), expect.objectContaining({ dice: 'Attack', diceId: b.dice[1].id })]);
    // Dice of the same name in both: “d6” was those there, so both buttons go on rolling the copy.
    const c = gameWith('d6', 6);
    const same = addBundledRound(c, copyOf('d6'));
    expect(c.dice.map((d) => d.name)).toEqual(['d6', 'd6 (copy)']);
    expect(rolls(same).map((a) => a.do === 'dice' && a.diceId)).toEqual([c.dice[1].id, c.dice[1].id]);
  });

  it('a round’s Move by that says dice by name rolls the dice its buttons of that name roll, once the round is in (MERGES-4-SPEC §R.9)', () => {
    /** A game whose dice “six” are `name`, of `sides`. */
    const gameWith = (name: string, sides: number) => {
      const g = migrateGame(newGame());
      g.dice = [{ id: 'six', name, showTotal: true, dice: [{ id: 'sd', sides, count: 1 }] }];
      return g;
    };
    /** In a game with 6-sided “d6”: a round of a copy of it whose dice (20-sided) are `name`, its Move by saying `says`. */
    const broughtIn = (name: string, says: string) => {
      const a = gameWith(name, 20);
      const r = newBoardGameRound('Board');
      r.mover = { kind: 'dice', dice: says };
      r.spaces[1].onLand = [{ id: 'named', do: 'dice', dice: 'd6' }];
      r.spaces[2].onLand = [{ id: 'linked', do: 'dice', dice: name, diceId: 'six' }];
      a.rounds.push(r);
      const b = gameWith('d6', 6);
      const added = addBundledRound(b, bundleRound(a, r)) as BoardGameRound;
      const [byName, linked] = added.spaces.flatMap((s) => s.onLand ?? []).map((x) => (x.do === 'dice' ? x.diceId : undefined));
      // A load finds nothing to link, so the undo history goes on.
      const plain = JSON.stringify(b);
      expect(migrationKeeps(migrateGame(JSON.parse(plain)), plain)).toBe(true);
      return { mover: added.mover, byName, linked, copy: b.dice[1].id, names: b.dice.map((d) => d.name) };
    };
    // Both games' dice are “d6”: all three roll the copy, as they rolled one dice there.
    const same = broughtIn('d6', 'd6');
    expect(same.names).toEqual(['d6', 'd6 (copy)']);
    expect([same.byName, same.linked]).toEqual([same.copy, same.copy]);
    expect(same.mover).toEqual({ kind: 'dice', dice: 'd6', diceId: same.copy });
    // Theirs are “Attack”: a Move by “d6” is this game's own, as the button is; one that says “Attack” rolls the copy.
    const other = broughtIn('Attack', 'd6');
    expect([other.byName, other.linked]).toEqual(['six', other.copy]);
    expect(other.mover).toEqual({ kind: 'dice', dice: 'd6', diceId: 'six' });
    const attack = broughtIn('Attack', 'Attack');
    expect(attack.mover).toEqual({ kind: 'dice', dice: 'Attack', diceId: attack.copy });
    // Typed dice, and a name no saved dice have: as it came.
    for (const says of ['2d6', 'Fate']) expect(broughtIn('d6', says).mover).toEqual({ kind: 'dice', dice: says });
  });

  describe('a round that brings other dice with this game’s dice’s id, beside things that roll this game’s by name (MERGES-4-SPEC §R.9)', () => {
    const byName: Action = { id: 'u', do: 'dice', dice: 'd6' };
    const linked: Action = { ...byName, diceId: 'six' };
    /** A game whose dice “six” are `name`, with a Potion (`id`) whose Spend does `roll`, a shop selling it, and a wheel whose slice does `roll`. */
    const gameWith = (name: string, sides: number, roll: Action, id = 'potion', price = 5) => {
      const g = newGame();
      g.dice = [{ id: 'six', name, showTotal: true, dice: [{ id: 'sd', sides, count: 1 }] }];
      g.statFields = [{ ...newStatField('Potion'), id, price, onUse: [roll] }];
      g.shops = [{ id: `shop-${id}`, name: 'Alchemist', stock: [{ item: id, qty: null }] }];
      g.wheels = [{ ...newWheel('Fate'), id: 'fate', segments: [{ id: 's', label: 'Roll', color: '#f00', weight: 1, actions: [roll] }] }];
      return g;
    };
    /** `b` with a round of `a` brought in that gives a Potion, opens the shop, spins the wheel and rolls “six” by their link. */
    const bring = (b: Game, a: Game) => {
      const r = newBoardGameRound('Board');
      r.mover = { kind: 'step' };
      r.spaces[1].onLand = [
        { id: 'give', do: 'stat', field: a.statFields![0].id, op: 'add', amount: 1 },
        { id: 'buy', do: 'shop', shop: a.shops![0].id },
        { id: 'spin', do: 'wheel', wheel: 'fate' },
        { id: 'attack', do: 'dice', dice: a.dice[0].name, diceId: 'six' },
      ];
      a.rounds.push(r);
      const copied: string[] = [];
      const added = addBundledRound(b, bundleRound(a, r), undefined, copied) as BoardGameRound;
      return { copied, does: added.spaces[1].onLand! };
    };

    it.each([
      ['linked', linked, 'potion'],
      ['still by name', byName, 'potion'],
      ['linked, the token and the shop under other ids there', linked, 'elixir'],
      ['still by name, the token and the shop under other ids there', byName, 'elixir'],
    ])('the same token, shop and wheel are this game’s own, no copy: its buttons %s', (_, roll, id) => {
      const b = gameWith('d6', 6, roll);
      const { statFields, shops, wheels } = clone(b);
      const { copied, does } = bring(b, gameWith('Attack', 20, byName, id));
      expect(copied).toEqual(['“Attack” dice']);
      expect(b.dice.map((d) => d.name)).toEqual(['d6', 'Attack']);
      // As they were, and the round uses them.
      expect([b.statFields, b.shops, b.wheels]).toEqual([statFields, shops, wheels]);
      expect(does).toMatchObject([{ field: 'potion' }, { shop: 'shop-potion' }, { wheel: 'fate' }, { diceId: b.dice[1].id }]);
    });

    it.each<[string, Action, number, string[]]>([
      ['its price', byName, 9, ['“Attack” dice', '“Potion” token', '“Alchemist” shop']],
      [
        'its Spend rolls the dice the round brings',
        { ...byName, dice: 'Attack', diceId: 'six' },
        5,
        ['“Fate” wheel', '“Attack” dice', '“Potion” token', '“Alchemist” shop'],
      ],
      ['its Spend rolls other dice', { ...byName, dice: '2d6' }, 5, ['“Fate” wheel', '“Attack” dice', '“Potion” token', '“Alchemist” shop']],
    ])('a token that really differs comes in as a copy: %s', (_, roll, price, said) => {
      for (const mine of [linked, byName]) {
        const b = gameWith('d6', 6, mine);
        const { copied, does } = bring(b, gameWith('Attack', 20, roll, 'potion', price));
        expect(copied).toEqual(said);
        expect(b.statFields!.map((f) => [f.name, f.price])).toEqual([
          ['Potion', 5],
          ['Potion (copy)', price],
        ]);
        expect(does[0]).toMatchObject({ field: b.statFields![1].id });
      }
    });
  });

  it('the same content is used as it is; pasting the round twice uses the same copies', () => {
    const a = newGame();
    a.rounds.push(dungeonRound(a));
    const rpg = a.rounds.find(isRpg)!;
    const same = clone(a) as Game;
    const copied: string[] = [];
    addBundledRound(same, bundleRound(a, rpg), undefined, copied);
    expect(same.worlds).toHaveLength(1);
    expect(copied).toEqual([]);
    const b = clone(a) as Game;
    b.worlds![0].name = 'Mine';
    copyRound(a, rpg);
    addBundledRound(b, clipboard.round!);
    addBundledRound(b, clipboard.round!);
    expect(b.worlds!.map((w) => w.name)).toEqual(['Mine', a.worlds![0].name]);
  });

  it('a stat of a name and type this game has is its own (one HP, one Gold), and so is a token the same to hold; another comes in named apart', () => {
    const a = newGame();
    a.rounds.push(dungeonRound(a));
    presetStat(a, 'HP');
    presetStat(a, 'Gold');
    // (The dungeon's Potion token comes first.)
    const [hp, coin] = a.statFields!.slice(1);
    const quest = newGame();
    quest.rounds.push(miniQuestRound(quest));
    const copied: string[] = [];
    const merged: string[] = [];
    const added = addBundledRound(a, bundleRound(quest, quest.rounds[0]), undefined, copied, undefined, merged);
    expect(a.statFields!.map((f) => f.name)).toEqual(['Potion', 'HP', 'Gold', 'Power', 'Potion (copy)', 'Sword']);
    expect(a.statFields!.slice(1, 3)).toEqual([hp, coin]);
    expect(merged).toEqual(['HP', 'Gold']);
    expect(mergedMessage(merged)).toBe('Used this game’s “HP” and “Gold”');
    expect(a.shops![0].currency).toBe(coin.id);
    // The quest's Potion heals (the dungeon's doesn't): it comes in named apart, said to be a copy, and the quest uses it.
    const copy = a.statFields![4];
    expect(JSON.stringify(copy.onUse)).toContain(hp.id);
    expect(copied).toEqual(['“Potion” token']);
    expect(isRpg(added) && JSON.stringify(a.worlds!.find((w) => w.id === added.world))).toContain(copy.id);
    // Brought again from the same place, it uses the same copies (one world, one shop, one copy of the Potion).
    addBundledRound(a, bundleRound(quest, quest.rounds[0]));
    expect([a.worlds!.length, a.shops!.length, a.statFields!.length]).toEqual([2, 1, 6]);
    // Another game's dungeon has the same Potion but for its id: this game's own is used.
    const other = newGame();
    other.rounds.push(dungeonRound(other));
    const more: string[] = [];
    addBundledRound(a, bundleRound(other, other.rounds[0]), undefined, undefined, undefined, more);
    expect(a.statFields!.length).toBe(6);
    expect(more).toEqual(['Potion']);
  });

  it('Keep for next time brings along the tokens, shops and files a kept screen uses that the editor’s game hasn’t got', () => {
    const editor = newGame();
    editor.rounds.push(miniQuestRound(editor));
    const play = clone(editor) as Game;
    const world = play.worlds![0];
    const village = world.maps[0].screens[0];
    // Made during the show: a token, a shop selling it, and a character with a picture who runs that shop.
    play.statFields!.push({ id: 'i3', name: 'Token 3', type: 'number', start: 0, min: 0, audience: 'sheet', price: 2 });
    play.shops!.push({ id: 'sh2', name: 'Character’s shop', currency: play.shops![0].currency, stock: [{ item: 'i3', qty: null }] });
    play.media.push({ id: 'pic', name: 'pic.png', mime: 'image/png', size: 1, kind: 'image' });
    village.slide.elements.push({ ...newImageEl('pic'), role: { class: 'npc', actions: [{ id: 'buy', do: 'shop', shop: 'sh2' }] } });
    const ref = { map: world.maps[0].id, screen: village.id };
    expect(keepScreen(play, editor, world.id, ref, undefined, (kept) => bringAlong(play, editor, kept))).toBe(
      'Kept “Village” in the game, with token “Token 3”, shop “Character’s shop” and 1 file',
    );
    expect([editor.statFields!.at(-1)!.id, editor.shops!.at(-1)!.id, editor.media.at(-1)!.id]).toEqual(['i3', 'sh2', 'pic']);
    // Kept again: nothing more to bring.
    expect(keepScreen(play, editor, world.id, ref, undefined, (kept) => bringAlong(play, editor, kept))).toBe('Kept “Village” in the game');
  });

  it('calls an untitled 🤫 Card that comes along an untitled card', () => {
    const from = newGame();
    from.cards = [{ id: 'c1', name: '', background: {}, elements: [] }];
    const to = newGame();
    expect(bringAlong(from, to, [{ id: 'a', do: 'card', slide: { background: {}, elements: [] }, saved: 'c1', to: 'trigger' }])).toBe(', with untitled card');
    expect(to.cards?.map((c) => c.id)).toEqual(['c1']);
  });

  it('numbers names that are taken', () => {
    expect(uniqueName(['A'], 'B')).toBe('B');
    expect(uniqueName(['A', 'A (copy)'], 'A')).toBe('A (copy 2)');
    expect(uniqueName(['Jeopardy!'], 'Jeopardy!', false)).toBe('Jeopardy! (2)');
  });

  it('a file with this game’s id but other bytes comes in under a new id', async () => {
    const into = {
      media: [
        { id: 'f1', name: 'a.png', mime: 'image/png', size: 3, kind: 'image' as const },
        { id: 'f2', name: 'b.png', mime: 'image/png', size: 3, kind: 'image' as const },
      ],
    };
    const other = newGame();
    other.media = [...clone(into.media), { id: 'f3', name: 'c.png', mime: 'image/png', size: 3, kind: 'image' }];
    const r = newRound('R', 1);
    r.categories[0].image = 'f1';
    other.rounds.push(r);
    const held = new Map([
      ['f1', new Blob(['new'])],
      ['f2', new Blob(['old'])],
      ['f3', new Blob(['xyz'])],
    ]);
    const mine = (id: string): Blob | undefined => (id === 'f1' || id === 'f2' ? new Blob(['old']) : undefined);
    const { game, store, copies } = await settleFiles(other, held, mine);
    const f1 = game.media[0].id;
    expect(f1).not.toBe('f1');
    expect([...copies]).toEqual([f1]);
    expect(isBoard(game.rounds[0]) && game.rounds[0].categories[0].image).toBe(f1);
    expect(game.media[1].id).toBe('f2');
    expect(store.map(([id]) => id)).toEqual([f1, 'f3']);
  });

  it('an uploaded font that comes in under a new id is named by its new family where it’s used', async () => {
    const { uploadedFamily } = await import('./fonts');
    const other = newGame();
    other.media = [{ id: 'font0001abc', name: 'f.ttf', mime: 'font/ttf', size: 3, kind: 'font' }];
    other.theme.boardFont = `'${uploadedFamily('font0001abc')}', sans-serif`;
    const { game } = await settleFiles(other, new Map([['font0001abc', new Blob(['new'])]]), () => new Blob(['old']));
    const id = game.media[0].id;
    expect(id).not.toBe('font0001abc');
    expect(game.theme.boardFont).toBe(`'${uploadedFamily(id)}', sans-serif`);
  });
  it('a round takes the uploaded fonts its text uses (named only by their family)', async () => {
    const { uploadedFamily } = await import('./fonts');
    const a = newGame();
    a.media.push(
      { id: 'font0002xyz', name: 'Bebas.woff2', mime: 'font/woff2', size: 3, kind: 'font' },
      { id: 'font0003unused', name: 'Other.woff2', mime: 'font/woff2', size: 3, kind: 'font' },
    );
    const r = newRound('Board', 1);
    const el = r.categories[0].clues[0].questionSlide.elements[0];
    if (el.kind === 'text') el.font = `'${uploadedFamily('font0002xyz')}', sans-serif`;
    a.rounds.push(r);
    const bundle = bundleRound(a, r);
    expect(bundle.media.map((m) => m.id)).toEqual(['font0002xyz']);
    const b = newGame();
    addBundledRound(b, bundle);
    expect(b.media.map((m) => m.id)).toEqual(['font0002xyz']);
  });
});

describe('🎭 deals between games (Import rounds…)', () => {
  const spy = DEAL_TEMPLATES.find((t) => t.key === 'spy')!;
  const places = WHEEL_TEMPLATES.find((t) => t.key === 'locations')!;
  /** A game with the ready-made Odd one out and its Locations wheel, as 📋 Ready-made deal… adds them. */
  const withSpy = () => {
    const g = newGame();
    const w = wheelFromTemplate(places, '$');
    g.wheels.push(w);
    g.deals = [dealFromTemplate(spy, spy.name, w.id)];
    return g;
  };

  it('a deal comes with the wheel it draws from (and that wheel’s picture), under fresh ids', () => {
    const a = withSpy();
    a.wheels[0].segments[0].media = 'm1';
    a.media.push({ id: 'm1', name: 'beach.png', mime: 'image/png', size: 1, kind: 'image' });
    a.wheels.push(newWheel('Unused'));
    const b = newGame();
    const d = addDealFrom(b, a, a.deals![0])!;
    expect(dealWheelName(a, a.deals![0])).toBe('Locations');
    expect(b.wheels.map((w) => w.name)).toEqual(['Locations']);
    expect(d.wheel).toBe(b.wheels[0].id);
    expect(b.media.map((m) => m.id)).toEqual(['m1']);
    expect(b.deals!.map((x) => x.name)).toEqual(['Odd one out']);
    expect(d.id).not.toBe(a.deals![0].id);
    expect(d.parts.map((p) => p.id)).not.toContain(a.deals![0].parts[0].id);
  });

  it('a deal whose wheel has the id of another wheel here points at its copy', () => {
    const a = withSpy();
    const b = newGame();
    b.wheels.push({ ...clone(a.wheels[0]), name: 'Other', segments: [] });
    const copied: string[] = [];
    const d = addDealFrom(b, a, a.deals![0], copied)!;
    expect(b.wheels).toHaveLength(2);
    expect(d.wheel).toBe(b.wheels[1].id);
    expect(d.wheel).not.toBe(a.wheels[0].id);
    expect(copied).toEqual(['“Locations” wheel']);
  });

  it('this game’s own ready-made wheel is used; one of the name with other slices comes in as a copy', () => {
    const a = withSpy();
    const b = withSpy();
    b.deals = [];
    const d = addDealFrom(b, a, a.deals![0])!;
    expect(b.wheels).toHaveLength(1);
    expect(d.wheel).toBe(b.wheels[0].id);
    const c = newGame();
    c.wheels.push({ ...newWheel('Locations'), id: 'w_mine' });
    const copied: string[] = [];
    const d2 = addDealFrom(c, a, a.deals![0], copied)!;
    expect(c.wheels.map((w) => w.name)).toEqual(['Locations', 'Locations (copy)']);
    expect(d2.wheel).toBe(c.wheels[1].id);
    expect(copied).toEqual(['“Locations” wheel']);
  });

  it('the same deal twice is added once; another of its name is named apart', () => {
    const a = withSpy();
    const b = withSpy();
    expect(addDealFrom(b, a, a.deals![0])).toBeNull();
    expect(b.deals).toHaveLength(1);
    const other = clone(a.deals![0]);
    other.parts[0].count = 2;
    expect(addDealFrom(b, { ...a, deals: [other] }, other)!.name).toBe('Odd one out (copy)');
    expect(b.deals!.map((x) => x.name)).toEqual(['Odd one out', 'Odd one out (copy)']);
  });

  it('a deal the game has already brings nothing: no wheel, no file, nothing said as used or copied', () => {
    const a = withSpy();
    a.wheels[0].segments[0].media = 'm1';
    a.media.push({ id: 'm1', name: 'beach.png', mime: 'image/png', size: 1, kind: 'image' });
    const b = clone(a);
    b.media = [];
    b.wheels[0].id = 'w_own';
    b.deals![0].wheel = 'w_own';
    const before = JSON.stringify(b);
    const copied: string[] = [];
    const merged: string[] = [];
    const ids: CopyIds = new Map();
    expect(addDealFrom(b, a, a.deals![0], copied, ids, merged)).toBeNull();
    expect(JSON.stringify(b)).toBe(before);
    expect([copied, merged, ids.size]).toEqual([[], [], 0]);
  });

  it('a deal whose wheel slice gives the players’ Gold follows the one name rule: it isn’t this game’s pot (MERGES-3-SPEC §X.5)', () => {
    const made = (owner?: 'game') => {
      const g = withSpy();
      const gold = { ...newStatField('Gold'), ...(owner ? { owner } : {}) };
      g.statFields = [gold];
      return { g, gold };
    };
    const a = made();
    a.g.wheels[0].segments[0].actions = [{ id: newId(), do: 'stat', field: a.gold.id, op: 'add', amount: 2 }];
    // Into a game whose only Gold is the game's pot: a copy of the players' Gold comes in.
    const pot = made('game');
    pot.g.deals = [];
    pot.g.wheels = [];
    const copied: string[] = [];
    const merged: string[] = [];
    const d = addDealFrom(pot.g, a.g, a.g.deals![0], copied, new Map(), merged)!;
    expect(pot.g.statFields!.map((f) => f.name)).toEqual(['Gold', 'Gold (copy)']);
    expect(copied).toEqual(['“Gold” token']);
    expect(merged).toEqual([]);
    const wheel = pot.g.wheels.find((w) => w.id === d.wheel)!;
    expect(wheel.segments[0].actions?.[0].do === 'stat' && wheel.segments[0].actions[0].field).toBe(pot.g.statFields![1].id);
    // Into one whose Gold is the players': this game's own.
    const mine = made();
    mine.g.deals = [];
    mine.g.wheels = [];
    const used: string[] = [];
    addDealFrom(mine.g, a.g, a.g.deals![0], undefined, new Map(), used);
    expect(mine.g.statFields!.map((f) => f.name)).toEqual(['Gold']);
    expect(used).toEqual(['Gold']);
  });
});

describe('an undo history goes on after an update (migrationKeeps)', () => {
  it('a game saved before tokens with none of them: only the stamp changes, so its history is kept', () => {
    const saved = JSON.parse(JSON.stringify(migrateGame(newGame()))) as Record<string, unknown>;
    // (As the app before tokens saved it: no stamp.)
    delete saved.tokensVersion;
    const plain = JSON.stringify(saved);
    const game = migrateGame(JSON.parse(plain));
    expect(game.tokensVersion).toBe(1);
    expect(migrationKeeps(game, plain)).toBe(true);
  });

  it('one with items: they become tokens, so its history starts again', () => {
    const saved = JSON.parse(JSON.stringify(migrateGame(newGame()))) as Record<string, unknown>;
    delete saved.tokensVersion;
    saved.items = [{ id: 'potion', name: 'Potion', price: 5 }];
    const plain = JSON.stringify(saved);
    expect(migrationKeeps(migrateGame(JSON.parse(plain)), plain)).toBe(false);
  });

  it('a game saved before one plates model too, with nothing it changes: only the stamps change, so it is kept', () => {
    const saved = JSON.parse(JSON.stringify(migrateGame(newGame()))) as Record<string, unknown>;
    // (As the app before tokens and one plates model saved it: neither stamp.)
    delete saved.tokensVersion;
    delete saved.platesVersion;
    const plain = JSON.stringify(saved);
    const game = migrateGame(JSON.parse(plain));
    expect([game.tokensVersion, game.platesVersion]).toEqual([1, 1]);
    expect(migrationKeeps(game, plain)).toBe(true);
  });

  it('a game saved with the stamp, and nothing to bring up to date: kept', () => {
    const plain = JSON.stringify(migrateGame(newGame()));
    expect(migrationKeeps(migrateGame(JSON.parse(plain)), plain)).toBe(true);
  });

  /** A game with saved "Fate dice" whose one face has a 🎲 Roll dice button saying `dice` (linked when `diceId`). */
  const withRoll = (dice: string, diceId?: string) => {
    const g = migrateGame(newGame());
    const roll = { id: 'b', do: 'dice', dice, ...(diceId ? { diceId } : {}) } as const;
    g.dice = [{ id: 'fate', name: 'Fate dice', showTotal: true, dice: [{ id: 'die', sides: 1, count: 1, customFaces: [{ label: '1', actions: [roll] }] }] }];
    return g;
  };

  it('a linked 🎲 Roll dice button’s name brought up to date (its dice renamed since): kept', () => {
    const plain = JSON.stringify(withRoll('Old name', 'fate'));
    const game = migrateGame(JSON.parse(plain));
    expect(game.dice[0].dice[0].customFaces![0].actions![0]).toMatchObject({ dice: 'Fate dice', diceId: 'fate' });
    expect(migrationKeeps(game, plain)).toBe(true);
  });

  it('…but a button not linked before, whose `dice` changes, is not', () => {
    const before = withRoll('fate');
    const plain = JSON.stringify(before);
    const game = migrateGame(JSON.parse(plain));
    expect(game.dice[0].dice[0].customFaces![0].actions![0]).toMatchObject({ dice: 'Fate dice', diceId: 'fate' });
    expect(migrationKeeps(game, plain)).toBe(false);
    // (Nor an unlinked one whose text differs, as the comparison sees it.)
    const other = withRoll('2d6');
    expect(migrationKeeps(withRoll('3d6'), JSON.stringify(other))).toBe(false);
  });

  describe('…unless its steps could bring back a wheel’s old score effect or countdown (stepsBringBackOutcomes)', () => {
    /** A game with one wheel, as plain JSON, its first slice with `old` (as the previous version saved it) when given. */
    const withWheel = (old?: Record<string, unknown>) => {
      const g = migrateGame(newGame());
      g.wheels = [newWheel('Prize')];
      const plain = JSON.parse(JSON.stringify(g)) as Record<string, unknown> & { wheels: Record<string, unknown>[] };
      if (old) Object.assign((plain.wheels[0].segments as Record<string, unknown>[])[0], old);
      return plain;
    };
    const step = (before: object, after: object) => [{ ops: diff(before, after) }];

    /** The same game, its first slice without its old `key` (Affects score unticked, its countdown cleared). */
    const without = (before: ReturnType<typeof withWheel>, key: string) => {
      const after = structuredClone(before);
      delete (after.wheels[0].segments as Record<string, unknown>[])[0][key];
      return after;
    };
    /** Whether the step's ops set or remove `key` itself (not a whole wheel or slice). */
    const setsKey = (ops: ReturnType<typeof step>, key: string) => ops[0].ops.some((o) => o.t === 'set' && o.k === key);

    it('a step that took a slice’s score effect off (its Undo puts it back): refused', () => {
      const before = withWheel({ scoreAction: { op: 'add', amount: 500 } });
      const off = step(before, without(before, 'scoreAction'));
      expect(setsKey(off, 'scoreAction')).toBe(true);
      expect(stepsBringBackOutcomes(off)).toBe(true);
      // (And one that put it on: its Redo would.)
      expect(stepsBringBackOutcomes(step(without(before, 'scoreAction'), before))).toBe(true);
    });

    it('one that took a slice’s countdown off, or deleted a wheel that had one: refused', () => {
      const before = withWheel({ timerSeconds: 20 });
      const off = step(before, without(before, 'timerSeconds'));
      expect(setsKey(off, 'timerSeconds')).toBe(true);
      expect(stepsBringBackOutcomes(off)).toBe(true);
      const gone = step(before, { ...before, wheels: [] });
      expect(gone[0].ops.some((o) => o.t === 'del')).toBe(true);
      expect(stepsBringBackOutcomes(gone)).toBe(true);
    });

    it('a clue’s countdown changed, or a slice renamed: kept', () => {
      const before = withWheel();
      before.rounds = JSON.parse(JSON.stringify([newRound('Round 1')]));
      const after = structuredClone(before);
      ((after.rounds as BoardRound[])[0].categories[0].clues[0] as { timerSeconds?: number }).timerSeconds = 12;
      (after.wheels[0].segments as Record<string, unknown>[])[0].label = 'Jackpot';
      const ops = step(before, after);
      expect(JSON.stringify(ops)).toContain('timerSeconds');
      expect(stepsBringBackOutcomes(ops)).toBe(false);
      expect(stepsBringBackOutcomes([])).toBe(false);
    });
  });

  describe('…nor if its steps could bring back an RPG object’s old dialogue, shop, Leads to or Arrive at (stepsBringBackObjectFields)', () => {
    type Plain = Record<string, unknown> & {
      worlds: { maps: { screens: { slide: { elements: (Record<string, unknown> & { role?: Record<string, unknown> })[] } }[] }[] }[];
    };
    /** A game with the dungeon, as plain JSON, its Giant spider's role with `old` (as the previous version saved it) when given. */
    const withSpider = (old?: Record<string, unknown>) => {
      const g = migrateGame(newGame());
      g.rounds.push(dungeonRound(g));
      const plain = JSON.parse(JSON.stringify(g)) as Plain;
      if (old) Object.assign(spiderOf(plain).role!, old);
      return plain;
    };
    const spiderOf = (g: Plain) => g.worlds[0].maps[0].screens.flatMap((s) => s.slide.elements).find((e) => e.name === 'Giant spider')!;
    const step = (before: object, after: object) => [{ ops: diff(before, after) }];
    const dialogue = { id: 'talk-slide', elements: [] };

    it('a step that took its dialogue slide or its shop off (its Undo puts it back): refused', () => {
      const before = withSpider({ dialogue, shop: 'shop-1' });
      const noTalk = structuredClone(before);
      delete spiderOf(noTalk).role!.dialogue;
      const off = step(before, noTalk);
      expect(off[0].ops.some((o) => o.t === 'set' && o.k === 'dialogue')).toBe(true);
      expect(stepsBringBackObjectFields(off)).toBe(true);
      // (And one that put it on: its Redo would.)
      expect(stepsBringBackObjectFields(step(noTalk, before))).toBe(true);
      const noShop = structuredClone(before);
      delete spiderOf(noShop).role!.shop;
      expect(stepsBringBackObjectFields(step(before, noShop))).toBe(true);
    });

    it('one that made it Scenery (its whole role gone), or deleted it: refused', () => {
      const before = withSpider({ shop: 'shop-1' });
      const scenery = structuredClone(before);
      delete spiderOf(scenery).role;
      const toScenery = step(before, scenery);
      expect(toScenery[0].ops.some((o) => o.t === 'set' && o.k === 'role')).toBe(true);
      expect(stepsBringBackObjectFields(toScenery)).toBe(true);
      const gone = structuredClone(before);
      for (const sc of gone.worlds[0].maps[0].screens) sc.slide.elements = sc.slide.elements.filter((e) => e.name !== 'Giant spider');
      const deleted = step(before, gone);
      expect(deleted[0].ops.some((o) => o.t === 'del')).toBe(true);
      expect(stepsBringBackObjectFields(deleted)).toBe(true);
    });

    it('an 🛒 Open a shop button added to its list, or a shop renamed: kept', () => {
      const before = withSpider();
      before.shops = [{ id: 'shop-1', name: 'Shop 1', currency: '', stock: [] }];
      const after = structuredClone(before);
      spiderOf(after).role!.actions = [{ id: 'b1', do: 'shop', shop: 'shop-1' }];
      (after.shops as { name: string }[])[0].name = 'Market';
      const ops = step(before, after);
      expect(JSON.stringify(ops)).toContain('"shop":"shop-1"');
      expect(stepsBringBackObjectFields(ops)).toBe(false);
      expect(stepsBringBackObjectFields([])).toBe(false);
    });

    it('a step that took a doorway’s old Leads to or Arrive at off: refused; a 🚪 Go to a screen button’s own `to` and `arrive`: kept', () => {
      const to = { map: 'm', screen: 's' };
      const before = withSpider({ class: 'doorway', to, arrive: 'rock' });
      const noTo = structuredClone(before);
      delete spiderOf(noTo).role!.to;
      expect(stepsBringBackObjectFields(step(before, noTo))).toBe(true);
      const noArrive = structuredClone(before);
      delete spiderOf(noArrive).role!.arrive;
      expect(stepsBringBackObjectFields(step(before, noArrive))).toBe(true);
      const plain = withSpider();
      const button = structuredClone(plain);
      spiderOf(button).role!.actions = [{ id: 'g', do: 'move', to, arrive: 'rock', who: 'party' }];
      const moved = structuredClone(button);
      (spiderOf(moved).role!.actions as { arrive?: string }[])[0].arrive = 'tree';
      expect(stepsBringBackObjectFields(step(plain, button))).toBe(false);
      expect(stepsBringBackObjectFields(step(button, moved))).toBe(false);
    });
  });
});

describe('a paste between games: one rule for what comes along (addCopied, MERGES-3-SPEC §X)', () => {
  /** A game with a Gold token, a Potion that costs 2 Gold, and a shop selling Potions for Gold (and an unused token). */
  function shopGame() {
    const g = newGame();
    const gold = newStatField('Gold');
    const potion = { ...newStatField('Potion'), price: 2 };
    const shop = { id: newId(), name: 'Shop', currency: gold.id, stock: [{ item: potion.id, qty: null }] };
    g.statFields = [newStatField('Unused'), gold, potion];
    g.shops = [shop];
    return { g, gold, potion, shop };
  }
  /** What the clipboard holds after copying from `g` (its lists whole: more than any one paste uses). */
  const heldOf = (g: Game): Held =>
    clone({ wheels: g.wheels, dice: g.dice, statFields: g.statFields ?? [], shops: g.shops ?? [], cards: g.cards ?? [], media: g.media });
  const give = (field: string, amount = 3): Action => ({ id: newId(), do: 'stat', field, op: 'add', amount });

  it('a pasted “Give 3 Gold” is re-pointed at this game’s own Gold (the same name and content), and says so', () => {
    const a = shopGame();
    const b = newGame();
    const mine = newStatField('Gold');
    b.statFields = [mine];
    const out = addCopied(b, [give(a.gold.id)], heldOf(a.g));
    expect(b.statFields.map((f) => f.name)).toEqual(['Gold']);
    expect(out.pasted[0].do === 'stat' && out.pasted[0].field).toBe(mine.id);
    expect(out.said).toBe('Used this game’s “Gold”');
  });

  it('only what the pasted thing uses comes in, however far, though the clipboard holds more', () => {
    const a = shopGame();
    const b = newGame();
    const out = addCopied(b, [{ id: newId(), do: 'shop', shop: a.shop.id } as Action], heldOf(a.g));
    expect(b.shops?.map((x) => x.id)).toEqual([a.shop.id]);
    expect(b.statFields?.map((f) => f.name)).toEqual(['Gold', 'Potion']);
    // (Nothing like them here: they come in quietly.)
    expect(out.said).toBe('');
    expect(b.wheels).toEqual([]);
  });

  it('a thing with this game’s id but other content is this game’s own, said to differ; the same content says nothing', () => {
    const a = shopGame();
    const held = heldOf(a.g);
    // Copied, then the Potion's price changed and the Unused token deleted here: the paste keeps this game's.
    a.g.statFields = a.g.statFields!.map((f) => (f.id === a.potion.id ? { ...f, price: 5 } : f)).filter((f) => f.name !== 'Unused');
    const before = clone(a.g.statFields);
    const out = addCopied(a.g, [give(a.potion.id)], held);
    expect(a.g.statFields).toEqual(before);
    expect(out.pasted[0].do === 'stat' && out.pasted[0].field).toBe(a.potion.id);
    expect(out.said).toBe('Kept this game’s “Potion” token (the copied one was different)');
    // Unchanged since the copy: nothing is said, nothing added.
    const same = addCopied(a.g, [give(a.gold.id)], held);
    expect(same.said).toBe('');
    expect(a.g.statFields).toEqual(before);
  });

  it('a pasted shop this game has by id brings nothing its copied snapshot used, and isn’t walked through', () => {
    const a = shopGame();
    const held = heldOf(a.g);
    // Since the copy, the shop here sells nothing, and the Potion is gone.
    a.g.shops![0].stock = [];
    a.g.statFields = a.g.statFields!.filter((f) => f.id !== a.potion.id);
    const out = addCopied(a.g, [{ id: newId(), do: 'shop', shop: a.shop.id } as Action], held);
    expect(a.g.statFields.map((f) => f.name)).toEqual(['Unused', 'Gold']);
    expect(out.said).toBe('Kept this game’s “Shop” shop (the copied one was different)');
  });

  it('one of a name here with other content comes in as a named copy; a second paste uses the same copy', () => {
    const a = shopGame();
    const b = newGame();
    b.statFields = [{ ...newStatField('Potion'), price: 9 }];
    const held = heldOf(a.g);
    const first = addCopied(b, [give(a.potion.id)], held);
    expect(b.statFields.map((f) => f.name)).toEqual(['Potion', 'Potion (copy)']);
    const copy = b.statFields[1];
    expect(first.pasted[0].do === 'stat' && first.pasted[0].field).toBe(copy.id);
    expect(copy.id).not.toBe(a.potion.id);
    expect(first.said).toBe('Brought the pasted “Potion” token as a copy (this game’s is unchanged)');
    const again = addCopied(b, [give(a.potion.id)], held);
    expect(b.statFields.map((f) => f.name)).toEqual(['Potion', 'Potion (copy)']);
    expect(again.pasted[0].do === 'stat' && again.pasted[0].field).toBe(copy.id);
  });

  it('a second paste after a show’s copy (the same game id) still uses the editor’s first copy, never “(copy 2)”', () => {
    const a = shopGame();
    const b = newGame();
    b.statFields = [{ ...newStatField('Potion'), price: 9 }];
    const held = heldOf(a.g);
    // (The game being played: a copy of the editor's, taken before the first paste.)
    const live = clone(b);
    addCopied(b, [give(a.potion.id)], held);
    const copy = b.statFields[1];
    addCopied(live, [give(a.potion.id)], held);
    expect(live.statFields!.map((f) => f.name)).toEqual(['Potion', 'Potion (copy)']);
    const again = addCopied(b, [give(a.potion.id)], held);
    expect(b.statFields.map((f) => f.name)).toEqual(['Potion', 'Potion (copy)']);
    expect(again.pasted[0].do === 'stat' && again.pasted[0].field).toBe(copy.id);
  });

  it('a second paste that uses an earlier copy doesn’t bring in again what that copy used when it came', () => {
    const a = newGame();
    const prize = newWheel('Prize');
    a.wheels.push(prize);
    const key = { ...newStatField('Key'), onUse: [{ id: newId(), do: 'wheel', wheel: prize.id } as Action] };
    a.statFields = [key];
    const b = newGame();
    b.statFields = [{ ...newStatField('Key'), price: 9 }];
    const held = heldOf(a);
    addCopied(b, [give(key.id)], held);
    expect(b.statFields.map((f) => f.name)).toEqual(['Key', 'Key (copy)']);
    expect(b.wheels.map((w) => w.name)).toEqual(['Prize']);
    // Its Spend button taken off here, and the wheel deleted: pasting again brings no wheel back.
    const copy = b.statFields[1];
    copy.onUse = [];
    b.wheels = [];
    const again = addCopied(b, [give(key.id)], held);
    expect(b.wheels).toEqual([]);
    expect(again.pasted[0].do === 'stat' && again.pasted[0].field).toBe(copy.id);
    expect(again.said).toBe('');
  });

  it('two games made from the Mini quest: a pasted Village uses this game’s Potion, Sword and shop (their Spend buttons name its HP and Power)', () => {
    const a = newGame();
    a.rounds.push(miniQuestRound(a));
    const b = newGame();
    b.rounds.push(miniQuestRound(b));
    const tokens = b.statFields!.map((f) => f.name);
    const village = a.worlds![0].maps[0].screens[0];
    const out = addCopied(b, clone(village), heldOf(a));
    expect(b.statFields!.map((f) => f.name)).toEqual(tokens);
    expect(b.shops!.map((x) => x.name)).toEqual(['Village shop']);
    expect(JSON.stringify(out.pasted)).toContain(b.shops![0].id);
    expect(out.said).toBe('Used this game’s “HP”, “Gold”, “Power”, “Potion”, “Sword” and “Village shop”');
    // A round between them, too (Import rounds…): no copies.
    const copied: string[] = [];
    addBundledRound(b, bundleRound(a, a.rounds[0]), undefined, copied);
    expect(copied).toEqual([]);
    expect(b.statFields!.map((f) => f.name)).toEqual(tokens);
    expect(b.shops!.map((x) => x.name)).toEqual(['Village shop']);
  });

  it('a token listed before the stat its Spend button gives is matched too; one that heals another amount comes in as a copy', () => {
    const made = (heal: number) => {
      const g = newGame();
      const hp = newStatField('HP');
      const potion = { ...newStatField('Potion'), price: 2, onUse: [{ id: newId(), do: 'stat', field: hp.id, op: 'add', amount: heal } as Action] };
      g.statFields = [potion, hp];
      return { g, hp, potion };
    };
    const a = made(3);
    const b = made(3);
    const out = addCopied(b.g, [give(a.potion.id, 1)], heldOf(a.g));
    expect(b.g.statFields!.map((f) => f.name)).toEqual(['Potion', 'HP']);
    expect(out.pasted[0].do === 'stat' && out.pasted[0].field).toBe(b.potion.id);
    expect(out.said).toBe('Used this game’s “HP” and “Potion”');
    const c = made(5);
    const other = addCopied(c.g, [give(a.potion.id, 1)], heldOf(a.g));
    expect(c.g.statFields!.map((f) => f.name)).toEqual(['Potion', 'HP', 'Potion (copy)']);
    // (The copy heals this game's HP.)
    expect(JSON.stringify(c.g.statFields![2].onUse)).toContain(c.hp.id);
    expect(other.said).toBe('Used this game’s “HP”. Brought the pasted “Potion” token as a copy (this game’s is unchanged)');
  });

  it('a token whose Spend button opens a shop matches this game’s once the shop does', () => {
    const made = () => {
      const g = newGame();
      const gold = newStatField('Gold');
      const shop = { id: newId(), name: 'Shop', currency: gold.id, stock: [] };
      const scroll = { ...newStatField('Scroll'), onUse: [{ id: newId(), do: 'shop', shop: shop.id } as Action] };
      g.statFields = [scroll, gold];
      g.shops = [shop];
      return { g, scroll };
    };
    const a = made();
    const b = made();
    const out = addCopied(b.g, [give(a.scroll.id, 1)], heldOf(a.g));
    expect(b.g.statFields!.map((f) => f.name)).toEqual(['Scroll', 'Gold']);
    expect(b.g.shops!.map((x) => x.name)).toEqual(['Shop']);
    expect(out.pasted[0].do === 'stat' && out.pasted[0].field).toBe(b.scroll.id);
    expect(out.said).toBe('Used this game’s “Gold”, “Shop” and “Scroll”');
  });

  it('whose a token is counts: a players’ Gold isn’t the game’s, and of two HP the one that’s the same is used', () => {
    const a = newGame();
    const gold = newStatField('Gold');
    const hp = newStatField('HP');
    a.statFields = [gold, hp];
    const b = newGame();
    const pot = { ...newStatField('Gold'), owner: 'game' as const };
    const bossHp = { ...newStatField('HP'), owner: 'opponent' as const, opponent: 'The Boss' };
    const mine = newStatField('HP');
    b.statFields = [pot, bossHp, mine];
    const out = addCopied(b, [give(gold.id), give(hp.id)], heldOf(a));
    expect(b.statFields.map((f) => f.name)).toEqual(['Gold', 'HP', 'HP', 'Gold (copy)']);
    expect(out.pasted[0].do === 'stat' && out.pasted[0].field).toBe(b.statFields[3].id);
    expect(out.pasted[1].do === 'stat' && out.pasted[1].field).toBe(mine.id);
  });

  it('wheels and dice are matched by id only, never by name', () => {
    const a = newGame();
    a.wheels.push(newWheel('Spin'));
    const b = newGame();
    b.wheels.push(newWheel('Spin'));
    const out = addCopied(b, [{ id: newId(), do: 'wheel', wheel: a.wheels[0].id } as Action], heldOf(a));
    expect(b.wheels.map((w) => w.name)).toEqual(['Spin', 'Spin']);
    expect(out.pasted[0].do === 'wheel' && out.pasted[0].wheel).toBe(a.wheels[0].id);
    expect(out.said).toBe('');
  });

  it('a card button’s picture comes with its 🗜 copy for phones', () => {
    const a = newGame();
    const map = { id: newId(), name: 'Treasure map', ...textSlide('X') };
    map.elements.push(newImageEl('m3'));
    a.cards = [map];
    a.media.push(
      { id: 'm3', name: 'map.png', mime: 'image/png', size: 10, kind: 'image' },
      { id: 'm3p', name: 'map (phones).webp', mime: 'image/webp', size: 5, kind: 'image', phoneCopy: { of: 'm3' } },
      { id: 'other', name: 'other.png', mime: 'image/png', size: 1, kind: 'image' },
    );
    const b = newGame();
    addCopied(b, [{ id: newId(), do: 'card', slide: { background: {}, elements: [] }, saved: map.id, to: 'trigger' } as Action], heldOf(a));
    expect(b.cards?.map((c) => c.name)).toEqual(['Treasure map']);
    expect(b.media.map((m) => m.id)).toEqual(['m3', 'm3p']);
  });

  it('during a show it says a count, naming nothing', () => {
    const a = shopGame();
    const b = newGame();
    b.statFields = [newStatField('Gold'), { ...newStatField('Potion'), price: 9 }];
    const out = addCopied(b, [give(a.gold.id), give(a.potion.id)], heldOf(a.g), { live: true });
    expect(out.said).toBe('Pasted: 1 thing matched one this game has, 1 came in as a copy');
    expect(copiedWords(['“A” token', '“B” token'], [], [], true)).toBe('Pasted: 2 things matched ones this game has');
    expect(copiedWords([], [], ['“A” token'], true)).toBe('Pasted: 1 thing came in as a copy');
    expect(copiedWords([], [], [], true)).toBe('');
  });

  it('a copied whole slide (takeCopiedSlide) comes re-pointed at this game’s own Gold, with fresh item ids; during a show a count', () => {
    const a = shopGame();
    const npc = newTextEl('Banker');
    npc.role = { class: 'npc', actions: [give(a.gold.id)] };
    const held = heldOf(a.g);
    Object.assign(clipboard, held, { slide: { background: {}, elements: [clone(npc)] } });
    try {
      const b = newGame();
      const mine = newStatField('Gold');
      b.statFields = [mine];
      const out = takeCopiedSlide(b)!;
      const el = out.pasted.elements[0];
      expect(el.id).not.toBe(npc.id);
      expect(el.role?.actions?.[0].do === 'stat' && el.role.actions[0].field).toBe(mine.id);
      expect(b.statFields.map((f) => f.name)).toEqual(['Gold']);
      expect(out.said).toBe('Used this game’s “Gold”');
      const live = newGame();
      live.statFields = [newStatField('Gold')];
      expect(takeCopiedSlide(live, true)!.said).toBe('Pasted: 1 thing matched one this game has');
    } finally {
      Object.assign(clipboard, { slide: null, wheels: [], dice: [], statFields: [], shops: [], cards: [], media: [] });
    }
  });

  it('copied board-game spaces whose landing gives Gold come re-pointed at this game’s own Gold', () => {
    const a = shopGame();
    const spaces = clone(newBoardGameRound().spaces.slice(0, 2));
    spaces[0].onLand = [give(a.gold.id)];
    const b = newGame();
    const mine = newStatField('Gold');
    b.statFields = [mine];
    const out = addCopied(b, spaces, heldOf(a.g));
    expect(out.pasted[0].onLand?.[0].do === 'stat' && out.pasted[0].onLand[0].field).toBe(mine.id);
    expect(b.statFields.map((f) => f.name)).toEqual(['Gold']);
    expect(out.said).toBe('Used this game’s “Gold”');
  });

  it('a file a game has with its own 🗜 copy for phones keeps that one copy when another comes with the file (addMedia)', () => {
    const f = { id: 'vidF', name: 'clip.mp4', mime: 'video/mp4', size: 10, kind: 'video' as const };
    const p1 = { id: 'p1', name: 'clip (phones).mp4', mime: 'video/mp4', size: 5, kind: 'video' as const, phoneCopy: { of: 'vidF', to: 10 } };
    const p3 = { id: 'p3', name: 'clip (phones).mp4', mime: 'video/mp4', size: 4, kind: 'video' as const, phoneCopy: { of: 'vidF', to: 5 } };
    const b = newGame();
    b.media = [clone(f), clone(p3)];
    addMedia(b, [f, p1]);
    expect(b.media.map((m) => m.id)).toEqual(['vidF', 'p3']);
    // (A game without the file takes both.)
    const c = newGame();
    addMedia(c, [f, p1]);
    expect(c.media.map((m) => m.id)).toEqual(['vidF', 'p1']);
  });
});
