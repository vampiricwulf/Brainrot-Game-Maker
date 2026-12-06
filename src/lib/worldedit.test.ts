import { describe, expect, it } from 'vitest';
import { newGame, newShapeEl, type Game, type RpgRound, type World, type WorldMap } from './model';
import { exitOf, newRpgRound, newScreen, newWorld, screenAt, startRef } from './rpg';
import { newStatField } from './toolset';
import { newWheel } from './tools';
import {
  copyScreen,
  deleteLine,
  duplicateLook,
  duplicateMap,
  duplicateWorld,
  freeCells,
  insertLine,
  makeMainLook,
  moveLook,
  moveScreens,
  moveToMap,
  refsText,
  refsTo,
  toggleSeam,
  waysOut,
} from './worldedit';

/** A 3×2 overworld (A1 B1 C1 / A2 B2 —) plus a one-screen cave map. */
function setup(): { game: Game; world: World; over: WorldMap; cave: WorldMap; round: RpgRound } {
  const game = newGame();
  const world = newWorld('Land');
  const over = world.maps[0];
  over.screens = [newScreen(0, 0, 'A1'), newScreen(1, 0, 'B1'), newScreen(2, 0, 'C1'), newScreen(0, 1, 'A2'), newScreen(1, 1, 'B2')];
  over.cols = 3;
  over.rows = 2;
  const cave = { ...over, id: 'cave', name: 'Cave', screens: [newScreen(0, 0, 'Mouth')], cols: 2, rows: 1 };
  world.maps.push(cave);
  game.worlds = [world];
  const round = newRpgRound(game, 'Quest');
  game.rounds.push(round);
  return { game, world, over, cave, round };
}
const named = (m: WorldMap, name: string) => m.screens.find((s) => s.name === name)!;
/** The map as rows of names ('·' for an empty cell). */
const layout = (m: WorldMap) => Array.from({ length: m.rows }, (_, r) => Array.from({ length: m.cols }, (_, c) => screenAt(m, c, r)?.name ?? '·').join(' '));

describe('world editor: moving screens on the grid', () => {
  it('moves a screen to an empty cell, and swaps it with a screen in the way', () => {
    const { over } = setup();
    const b1 = named(over, 'B1');
    expect(moveScreens(over, [b1.id], 1, 1)).toBe(true);
    expect(layout(over)).toEqual(['A1 · C1', 'A2 B2 B1']);
    expect(moveScreens(over, [b1.id], -2, 0)).toBe(true);
    expect(layout(over)).toEqual(['A1 · C1', 'B1 B2 A2']);
    // Its id stays, so what points at it still does.
    expect(named(over, 'B1')).toBe(b1);
  });

  it('refuses a move off the grid unless the map may grow (past the left edge, everything shifts along)', () => {
    const { over } = setup();
    const c1 = named(over, 'C1');
    expect(moveScreens(over, [c1.id], 1, 0)).toBe(false);
    expect(moveScreens(over, [c1.id], 1, 0, true)).toBe(true);
    expect(layout(over)).toEqual(['A1 B1 · C1', 'A2 B2 · ·']);
    expect(moveScreens(over, [named(over, 'A2').id], -1, 0, true)).toBe(true);
    expect(layout(over)).toEqual(['· A1 B1 · C1', 'A2 · B2 · ·']);
    // Never past the largest map.
    over.cols = 16;
    expect(moveScreens(over, [c1.id], 16 - c1.col, 0, true)).toBe(false);
  });

  it('moves several screens as a block, keeping their shape; screens in the way take the cells they left', () => {
    const { over } = setup();
    const ids = [named(over, 'A1').id, named(over, 'A2').id];
    expect(moveScreens(over, ids, 1, 0)).toBe(true);
    expect(layout(over)).toEqual(['B1 A1 C1', 'B2 A2 ·']);
    // A row moved one along: the screen at its end goes round to the front.
    expect(moveScreens(over, [named(over, 'B1').id, named(over, 'A1').id], 1, 0)).toBe(true);
    expect(layout(over)).toEqual(['C1 B1 A1', 'B2 A2 ·']);
    expect(moveScreens(over, ids, 0, 1)).toBe(false); // A2 would be off the bottom
  });

  it('finds free cells in reading order, growing a full map', () => {
    const { over } = setup();
    expect(freeCells(over, 1)).toEqual([[2, 1]]);
    expect(freeCells(over, 2, 2, 1)).toEqual([
      [2, 1],
      [0, 2],
    ]);
    expect(over.rows).toBe(3);
  });

  it('inserts and deletes rows and columns, moving the screens after them', () => {
    const { over } = setup();
    expect(insertLine(over, 'col', 0)).toBe(true);
    expect(layout(over)).toEqual(['· A1 B1 C1', '· A2 B2 ·']);
    expect(insertLine(over, 'row', 1)).toBe(true);
    expect(layout(over)).toEqual(['· A1 B1 C1', '· · · ·', '· A2 B2 ·']);
    expect(deleteLine(over, 'col', 2).map((s) => s.name)).toEqual(['B1', 'B2']);
    expect(layout(over)).toEqual(['· A1 C1', '· · ·', '· A2 ·']);
    expect(deleteLine(over, 'row', 1)).toEqual([]);
    expect(layout(over)).toEqual(['· A1 C1', '· A2 ·']);
  });
});

describe('world editor: between maps', () => {
  it('moves a screen to another map; the start, ways out, doorways, move and Show / Hide buttons follow it', () => {
    const { game, world, over, cave, round } = setup();
    const b2 = named(over, 'B2');
    round.start = { map: over.id, screen: b2.id };
    named(over, 'A1').exits = { e: { kind: 'warp', to: { map: over.id, screen: b2.id } } };
    // A doorway with two ways through to it (counted once), and a lever's 🚪 Go to a screen (a button).
    const door = newShapeEl('rect');
    door.role = {
      class: 'doorway',
      actions: [
        { id: 'g', do: 'move', to: { map: over.id, screen: b2.id }, who: 'party' },
        { id: 'g2', do: 'move', to: { map: over.id, screen: b2.id }, who: 'all' },
      ],
    };
    const lever = newShapeEl('rect');
    lever.role = { class: 'interactable', actions: [{ id: 'm', do: 'move', to: { map: over.id, screen: b2.id } }] };
    named(cave, 'Mouth').slide.elements.push(door, lever);
    // A sign's 👁 Show / 🙈 Hide aimed at it on the viewers' map.
    const sign = newShapeEl('rect');
    sign.role = {
      class: 'interactable',
      actions: [
        { id: 's', do: 'reveal', screen: { map: over.id, screen: b2.id } },
        { id: 'h', do: 'hide', screen: { map: over.id, screen: b2.id } },
      ],
    };
    named(over, 'A1').slide.elements.push(sign);
    expect(refsText(refsTo(game, world, new Set([b2.id])))).toBe('1 doorway, 1 way out and 3 buttons');
    expect(moveToMap(game, world, b2, over, cave)).toBe(true);
    expect(layout(cave)).toEqual(['Mouth B2']);
    expect(over.screens).not.toContain(b2);
    const there = { map: cave.id, screen: b2.id };
    expect(startRef(world, round)).toEqual(there);
    expect(named(over, 'A1').exits?.e).toEqual({ kind: 'warp', to: there });
    expect([door.role.actions![0], door.role.actions![1], lever.role.actions![0]]).toMatchObject([{ to: there }, { to: there }, { to: there }]);
    expect(sign.role.actions).toMatchObject([{ screen: there }, { screen: there }]);
    // A taken cell refuses.
    expect(moveToMap(game, world, named(over, 'A1'), over, cave, [0, 0])).toBe(false);
  });

  it('a screen’s ways out list a lever’s 🚪 Go to a screen, a doorway with two ways once, and a doorway with none', () => {
    const { over, cave } = setup();
    const [a1, b1, b2] = [named(over, 'A1'), named(over, 'B1'), named(over, 'B2')];
    const mouth = named(cave, 'Mouth');
    const to = (s: typeof a1, m: WorldMap = over) => ({ map: m.id, screen: s.id });
    expect(waysOut(a1)).toEqual([]);
    // A lever's button and no Doorway: still a way out.
    const lever = newShapeEl('rect');
    lever.role = {
      class: 'interactable',
      actions: [
        { id: 'say', do: 'note', text: 'Click' },
        { id: 'm', do: 'move', to: to(mouth, cave) },
      ],
    };
    const sign = newShapeEl('rect');
    sign.role = { class: 'interactable', actions: [{ id: 's', do: 'reveal', screen: to(b2) }] };
    // (A move in a question button's 🎁, which only a hand-edited file could hold, is no way out: the card never runs it.)
    const quiz = newShapeEl('rect');
    quiz.role = { class: 'interactable', actions: [{ id: 'q', do: 'question', onRight: [{ id: 'm2', do: 'move', to: to(b1) }] } as never] };
    a1.slide.elements.push(lever, sign, quiz);
    expect(waysOut(a1)).toEqual([{ el: lever, to: [to(mouth, cave)] }]);
    // A doorway with two ways is one line with both; one with none is listed, leading nowhere yet.
    const door = newShapeEl('rect');
    door.role = {
      class: 'doorway',
      actions: [
        { id: 'g', do: 'move', to: to(b1), who: 'party' },
        { id: 'g2', do: 'move', to: to(b2), who: 'party' },
      ],
    };
    const shut = newShapeEl('rect');
    shut.role = { class: 'doorway', locked: true };
    b2.slide.elements.push(door, shut);
    expect(waysOut(b2)).toEqual([
      { el: door, to: [to(b1), to(b2)] },
      { el: shut, to: [] },
    ]);
  });

  it('copies a screen with fresh ids and the grid’s ways out', () => {
    const { over } = setup();
    const a1 = named(over, 'A1');
    a1.exits = { e: { kind: 'blocked' } };
    a1.variants = [{ id: 'v', name: 'Night', slide: { background: {}, elements: [newShapeEl('rect')] } }];
    const copy = copyScreen(a1);
    expect([copy.name, copy.exits]).toEqual(['A1 (copy)', undefined]);
    expect(copy.id).not.toBe(a1.id);
    expect(copy.variants![0].id).not.toBe('v');
    expect(copy.variants![0].slide.elements[0].id).not.toBe(a1.variants[0].slide.elements[0].id);
  });

  it('duplicates a map: its own ways out, doorways and arrival points point at the copies', () => {
    const { world, over, cave } = setup();
    const a1 = named(over, 'A1');
    const b1 = named(over, 'B1');
    const spawn = newShapeEl('ellipse');
    spawn.role = { class: 'spawn' };
    b1.slide.elements.push(spawn);
    const door = newShapeEl('rect');
    door.role = { class: 'doorway', actions: [{ id: 'g', do: 'move', to: { map: over.id, screen: b1.id }, arrive: spawn.id, who: 'party' }] };
    const out = newShapeEl('rect');
    out.role = { class: 'doorway', actions: [{ id: 'o', do: 'move', to: { map: cave.id, screen: cave.screens[0].id }, who: 'party' }] };
    a1.slide.elements.push(door, out);
    a1.exits = { s: { kind: 'warp', to: { map: over.id, screen: b1.id } } };
    const copy = duplicateMap(world, over);
    expect(world.maps.map((m) => m.name)).toEqual(['Overworld', 'Overworld (copy)', 'Cave']);
    const ca1 = named(copy, 'A1');
    const cb1 = named(copy, 'B1');
    expect(ca1.id).not.toBe(a1.id);
    const [cdoor, cout] = ca1.slide.elements;
    expect(cdoor.role?.actions?.[0]).toMatchObject({ to: { map: copy.id, screen: cb1.id }, arrive: cb1.slide.elements[0].id });
    expect(cb1.slide.elements[0].id).not.toBe(spawn.id);
    expect(cout.role?.actions?.[0]).toMatchObject({ to: { map: cave.id, screen: cave.screens[0].id } });
    expect(ca1.exits?.s).toEqual({ kind: 'warp', to: { map: copy.id, screen: cb1.id } });
    // The original is untouched.
    expect(door.role.actions?.[0]).toMatchObject({ to: { map: over.id, screen: b1.id }, arrive: spawn.id });
  });

  it('a copy’s own 🚪 Go to a screen buttons lead inside it and arrive at the copies; a token’s and a slice’s keep the original', () => {
    const { game, world, over, cave } = setup();
    const a1 = named(over, 'A1');
    const b1 = named(over, 'B1');
    const spawn = newShapeEl('ellipse');
    spawn.role = { class: 'spawn' };
    b1.slide.elements.push(spawn);
    const to = { map: over.id, screen: b1.id };
    const lever = newShapeEl('rect');
    lever.role = { class: 'interactable', actions: [{ id: 'l', do: 'move', to: { ...to }, arrive: spawn.id }] };
    const out = newShapeEl('rect');
    const mouth = cave.screens[0];
    const rock = newShapeEl('rect');
    mouth.slide.elements.push(rock);
    out.role = { class: 'interactable', actions: [{ id: 'o', do: 'move', to: { map: cave.id, screen: mouth.id }, arrive: rock.id }] };
    a1.slide.elements.push(lever, out);
    const potion = { ...newStatField('Potion'), onUse: [{ id: 't', do: 'move' as const, to: { ...to }, arrive: spawn.id }] };
    game.statFields = [potion];
    const fate = newWheel('Fate', ['Home']);
    const slice = { ...fate.segments[0], actions: [{ id: 'w', do: 'move' as const, to: { ...to }, arrive: spawn.id }] };
    game.wheels = [{ ...fate, segments: [slice] }];
    const copy = duplicateMap(world, over);
    const cb1 = named(copy, 'B1');
    const [clever, cout] = named(copy, 'A1').slide.elements.slice(-2);
    expect(clever.role?.actions?.[0]).toMatchObject({ to: { map: copy.id, screen: cb1.id }, arrive: cb1.slide.elements.at(-1)!.id });
    expect(cb1.slide.elements.at(-1)!.id).not.toBe(spawn.id);
    // (One leading outside the copy keeps its screen and its object.)
    expect(cout.role?.actions?.[0]).toMatchObject({ to: { map: cave.id, screen: mouth.id }, arrive: rock.id });
    expect([lever.role.actions?.[0], potion.onUse[0], slice.actions[0]]).toMatchObject([
      { to, arrive: spawn.id },
      { to, arrive: spawn.id },
      { to, arrive: spawn.id },
    ]);
    // A copy of the whole world does the same with its own.
    const wcopy = duplicateWorld(world);
    const wb1 = named(wcopy.maps[0], 'B1');
    const wlever = named(wcopy.maps[0], 'A1').slide.elements.at(-2)!;
    expect(wlever.role?.actions?.[0]).toMatchObject({ to: { map: wcopy.maps[0].id, screen: wb1.id }, arrive: wb1.slide.elements.at(-1)!.id });
    expect(wb1.slide.elements.at(-1)!.id).not.toBe(spawn.id);
    expect([potion.onUse[0], slice.actions[0]]).toMatchObject([
      { to, arrive: spawn.id },
      { to, arrive: spawn.id },
    ]);
  });
});

describe('world editor: walls and looks', () => {
  it('blocks the passage between two screens on both sides, and opens it again', () => {
    const { over } = setup();
    const a1 = named(over, 'A1');
    const b1 = named(over, 'B1');
    b1.exits = { w: { kind: 'blocked', note: 'A river' } };
    // Blocked from one side counts: the toggle opens both.
    expect(toggleSeam(over, a1, 'e')).toBe(false);
    expect([a1.exits, b1.exits]).toEqual([undefined, undefined]);
    expect(toggleSeam(over, a1, 'e')).toBe(true);
    expect(exitOf(over, a1, 'e').kind).toBe('blocked');
    expect(exitOf(over, b1, 'w').kind).toBe('blocked');
    expect(toggleSeam(over, a1, 'n')).toBeNull();
    // A side that leads somewhere else stays that way.
    const a2 = named(over, 'A2');
    a2.exits = { n: { kind: 'warp', to: { map: 'cave', screen: 'x' } } };
    toggleSeam(over, a1, 's');
    expect([a1.exits?.s, a2.exits?.n?.kind]).toEqual([{ kind: 'blocked' }, 'warp']);
  });

  it('duplicates a look, makes a look the main one, and reorders looks', () => {
    const { over } = setup();
    const a1 = named(over, 'A1');
    const own = a1.slide;
    const night = { id: 'n', name: 'Night', slide: { background: { color: '#000' }, elements: [newShapeEl('rect')] } };
    a1.variants = [night, { id: 'f', name: 'Fire', slide: { background: {}, elements: [] } }];
    const copy = duplicateLook(a1, a1.variants[0]);
    expect(a1.variants.map((v) => v.name)).toEqual(['Night', 'Night (copy)', 'Fire']);
    expect(copy.slide.elements[0].id).not.toBe(night.slide.elements[0].id);
    moveLook(a1, 2, 0);
    expect(a1.variants.map((v) => v.name)).toEqual(['Fire', 'Night', 'Night (copy)']);
    makeMainLook(a1, night);
    expect(a1.slide.background.color).toBe('#000');
    expect([night.slide, night.name]).toEqual([own, 'Old main look']);
  });

  it('a doorway arriving at an object of the old main look arrives at its match in the new one', () => {
    const { game, over } = setup();
    const a1 = named(over, 'A1');
    const spawn = { ...newShapeEl('rect'), name: 'Gate', role: { class: 'spawn' as const } };
    a1.slide.elements = [spawn];
    const twin = { ...newShapeEl('rect'), name: 'Gate', role: { class: 'spawn' as const } };
    const night = { id: 'n', name: 'Night', slide: { background: {}, elements: [twin] } };
    a1.variants = [night];
    const door = {
      ...newShapeEl('rect'),
      role: {
        class: 'doorway' as const,
        actions: [{ id: 'g', do: 'move' as const, to: { map: over.id, screen: a1.id }, arrive: spawn.id, who: 'party' as const }],
      },
    };
    named(over, 'B1').slide.elements = [door];
    makeMainLook(a1, night, game);
    expect(door.role.actions[0].arrive).toBe(twin.id);
  });

  it('so does every 🚪 Go to a screen going there, in the whole game: an object’s, a token’s Spend and a wheel slice’s', () => {
    const { game, over } = setup();
    const a1 = named(over, 'A1');
    const spawn = { ...newShapeEl('rect'), name: 'Gate', role: { class: 'spawn' as const } };
    a1.slide.elements = [spawn];
    const twin = { ...newShapeEl('rect'), name: 'Gate', role: { class: 'spawn' as const } };
    const night = { id: 'n', name: 'Night', slide: { background: {}, elements: [twin] } };
    a1.variants = [night];
    const to = { map: over.id, screen: a1.id };
    const lever = { ...newShapeEl('rect'), role: { class: 'interactable' as const, actions: [{ id: 'l', do: 'move' as const, to, arrive: spawn.id }] } };
    named(over, 'B1').slide.elements = [lever];
    const potion = { ...newStatField('Potion'), onUse: [{ id: 't', do: 'move' as const, to: { ...to }, arrive: spawn.id }] };
    game.statFields = [potion];
    const fate = newWheel('Fate', ['Home']);
    const slice = { ...fate.segments[0], actions: [{ id: 'w', do: 'move' as const, to: { ...to }, arrive: spawn.id }] };
    game.wheels = [{ ...fate, segments: [slice] }];
    makeMainLook(a1, night, game);
    expect([lever.role.actions[0].arrive, potion.onUse[0].arrive, slice.actions[0].arrive]).toEqual([twin.id, twin.id, twin.id]);
  });

  it('with the main map left empty, the party starts on the first map that has screens', () => {
    const { world, over, cave, round } = setup();
    over.screens = [];
    expect(startRef(world, round)).toEqual({ map: cave.id, screen: cave.screens[0].id });
  });
});

describe('world editor: a copy of a whole world', () => {
  it('gets fresh ids everywhere, and its ways in and out of its own screens lead to the copies', () => {
    const { world, over, cave } = setup();
    const a1 = named(over, 'A1');
    const spawn = newShapeEl('ellipse');
    spawn.role = { class: 'spawn' };
    cave.screens[0].slide.elements.push(spawn);
    const door = newShapeEl('rect');
    door.role = { class: 'doorway', actions: [{ id: 'g', do: 'move', to: { map: cave.id, screen: cave.screens[0].id }, arrive: spawn.id, who: 'party' }] };
    a1.slide.elements.push(door);
    a1.exits = { n: { kind: 'warp', to: { map: cave.id, screen: cave.screens[0].id } } };
    const copy = duplicateWorld(world, ['Land', 'Land (copy)']);
    expect(copy.name).toBe('Land (copy 2)');
    expect(copy.id).not.toBe(world.id);
    const [cOver, cCave] = copy.maps;
    expect([cOver.id, cCave.id]).not.toContain(over.id);
    const ca1 = named(cOver, 'A1');
    const cdoor = ca1.slide.elements.at(-1)!;
    expect(cdoor.id).not.toBe(door.id);
    expect(cdoor.role?.actions?.[0]).toMatchObject({ to: { map: cCave.id, screen: cCave.screens[0].id }, arrive: cCave.screens[0].slide.elements.at(-1)!.id });
    expect(ca1.exits?.n).toEqual({ kind: 'warp', to: { map: cCave.id, screen: cCave.screens[0].id } });
    // The original is untouched.
    expect(door.role.actions?.[0]).toMatchObject({ to: { map: cave.id, screen: cave.screens[0].id } });
    expect(world.maps[0].id).toBe(over.id);
  });

  it('a 👁 Show on the map button aimed at one of its screens aims at the copy’s (merges spec round 2, §M.3.6)', () => {
    const { world, over, cave } = setup();
    const sign = newShapeEl('rect');
    sign.role = { class: 'interactable', actions: [{ id: 'x', do: 'reveal', screen: { map: cave.id, screen: cave.screens[0].id } }] };
    named(over, 'A1').slide.elements.push(sign);
    const copy = duplicateWorld(world, ['Land']);
    const [, cCave] = copy.maps;
    expect(named(copy.maps[0], 'A1').slide.elements.at(-1)!.role?.actions).toEqual([
      { id: 'x', do: 'reveal', screen: { map: cCave.id, screen: cCave.screens[0].id } },
    ]);
    expect(sign.role.actions).toEqual([{ id: 'x', do: 'reveal', screen: { map: cave.id, screen: cave.screens[0].id } }]);
  });

  it('a 👁 Show aimed at How to win with a `screen` beside it is not counted or re-aimed as a screen button (MERGES-3-SPEC §W.3)', () => {
    const { game, world, cave } = setup();
    const ref = { map: cave.id, screen: cave.screens[0].id };
    const sign = newShapeEl('rect');
    sign.role = { class: 'interactable', actions: [{ id: 'x', do: 'reveal', win: true, screen: { ...ref } }] };
    named(cave, 'Mouth').slide.elements.push(sign);
    expect(refsText(refsTo(game, world, new Set([ref.screen])))).toBe('');
    // (A copy of the world, or of the map it's on: the copy's sign keeps it as it was.)
    const copy = duplicateWorld(world, ['Land']);
    expect(named(copy.maps[1], 'Mouth').slide.elements.at(-1)!.role?.actions).toEqual([{ id: 'x', do: 'reveal', win: true, screen: ref }]);
    const mapCopy = duplicateMap(world, cave);
    expect(named(mapCopy, 'Mouth').slide.elements.at(-1)!.role?.actions).toEqual([{ id: 'x', do: 'reveal', win: true, screen: ref }]);
    expect(sign.role.actions).toEqual([{ id: 'x', do: 'reveal', win: true, screen: ref }]);
  });
});
