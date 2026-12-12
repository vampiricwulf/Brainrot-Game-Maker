import { describe, expect, it } from 'vitest';
import { carryShown, objectHidden, objectSeen, putShown } from './hidden';
import {
  migrateGame,
  newGame,
  newImageEl,
  newShapeEl,
  newTextEl,
  type Game,
  type RpgRound,
  type Session,
  type SlideElement,
  type StatField,
  type TextEl,
  type World,
} from './model';
import {
  addScreenBeside,
  allWorldsAsOne,
  audienceSees,
  avatarBoxes,
  clearSpot,
  overlaps,
  keepFromShow,
  keepScreen,
  pileElement,
  newVariant,
  adoptAdded,
  override,
  copyLook,
  DIAGONALS_OFF,
  carryObjects,
  screenSlide,
  ensureWorld,
  exitOf,
  focusRef,
  freshObjectIds,
  joinParty,
  mapCrop,
  place,
  standArea,
  mapSaid,
  mapState,
  mapVisible,
  moveTo,
  screenHideable,
  screenNamed,
  screenSaid,
  UNSEEN_SCREEN,
  nameParty,
  newRpgRound,
  newScreen,
  newWorld,
  occupiedScreens,
  regroup,
  rpgProblems,
  screenAt,
  screenElements,
  screenGrid,
  screenStage,
  hiddenInPlay,
  setHiddenInPlay,
  splitParty,
  step,
  hasWayRule,
  waysLine,
  waysShown,
  followTo,
  pilesFollowing,
  renameToken,
  renameWords,
  setPileName,
  setPileWords,
} from './rpg';
import { newSession, rebaseSession } from './session';
import { liveGame, makeUpToken } from './tokens';
import { pileName } from './visibility';
import { newStatField } from './toolset';

/** A 3×2 overworld (A1 B1 C1 / A2 B2 —) plus a one-screen shop map, and two players. */
function setup(): { game: Game; session: Session; world: World; round: RpgRound } {
  const game = newGame();
  game.players = [
    { id: 'a', name: 'Ann', color: '#e6194b' },
    { id: 'b', name: 'Bob', color: '#3cb44b' },
  ];
  const world = newWorld('Land');
  const over = world.maps[0];
  over.screens = [newScreen(0, 0, 'A1'), newScreen(1, 0, 'B1'), newScreen(2, 0, 'C1'), newScreen(0, 1, 'A2'), newScreen(1, 1, 'B2')];
  over.cols = 3;
  over.rows = 2;
  const shop = { ...world.maps[0], id: 'shopmap', name: 'Shop', screens: [newScreen(0, 0, 'Counter')], cols: 1, rows: 1, visibility: 'hidden' as const };
  world.maps.push(shop);
  game.worlds = [world];
  const round = newRpgRound(game, 'Quest');
  game.rounds.push(round);
  const session = newSession(game);
  return { game, session, world, round };
}
const at = (world: World, name: string) => {
  for (const m of world.maps) for (const s of m.screens) if (s.name === name) return { map: m.id, screen: s.id };
  throw new Error(name);
};
const nameOf = (world: World, ref: { screen: string } | null) => world.maps.flatMap((m) => m.screens).find((s) => s.id === ref?.screen)?.name;

describe('RPG: exits', () => {
  it('finds neighbors on the grid in 8 directions', () => {
    const { world } = setup();
    const m = world.maps[0];
    const a1 = screenAt(m, 0, 0)!;
    const e = exitOf(m, a1, 'e');
    expect(e.kind === 'open' && nameOf(world, e.to)).toBe('B1');
    const se = exitOf(m, a1, 'se');
    expect(se.kind === 'open' && nameOf(world, se.to)).toBe('B2');
    expect(exitOf(m, a1, 'n').kind).toBe('none');
    expect(exitOf(m, screenAt(m, 2, 0)!, 's').kind).toBe('none'); // C2 is empty
  });

  it('looks cells up through a grid index the same way', () => {
    const { world } = setup();
    const m = world.maps[0];
    const grid = screenGrid(m);
    for (let c = -1; c <= m.cols; c++) for (let r = -1; r <= m.rows; r++) expect(screenAt(m, c, r, grid)).toBe(screenAt(m, c, r));
    expect(screenAt(m, 1, 1, grid)?.name).toBe('B2');
  });

  it('respects blocked sides, warps, no diagonals and wrapping', () => {
    const { world } = setup();
    const m = world.maps[0];
    const a1 = screenAt(m, 0, 0)!;
    a1.exits = { e: { kind: 'blocked', note: 'A wall' }, s: { kind: 'warp', to: at(world, 'Counter') } };
    expect(exitOf(m, a1, 'e')).toEqual({ kind: 'blocked', note: 'A wall' });
    const s = exitOf(m, a1, 's');
    expect(s.kind === 'warp' && nameOf(world, s.to)).toBe('Counter');
    m.diagonals = false;
    expect(exitOf(m, a1, 'se').kind).toBe('none');
    m.wrap = true;
    const w = exitOf(m, a1, 'w');
    expect(w.kind === 'open' && nameOf(world, w.to)).toBe('C1');
  });

  it('Ways out folded: one line of where each side leads; the diagonals only when the map allows them or one has a rule', () => {
    const { world } = setup();
    const m = world.maps[0];
    const a1 = screenAt(m, 0, 0)!;
    const name = (to: { screen: string }) => nameOf(world, to) ?? '?';
    expect(waysShown(m, a1)).toEqual(['nw', 'n', 'ne', 'w', 'e', 'sw', 's', 'se']);
    expect(waysLine(m, a1, name)).toBe('→ B1 · ↓ A2 · ↘ B2 · ↑ ← ↗ ↙ ↖ nothing there');
    m.diagonals = false;
    expect(waysShown(m, a1)).toEqual(['n', 'w', 'e', 's']);
    expect(waysLine(m, a1, name)).toBe('→ B1 · ↓ A2 · ↑ ← nothing there');
    expect(hasWayRule(a1)).toBe(false);
    // A rule on a side: Blocked, or leading somewhere else; a diagonal with a rule shows with the diagonals off too.
    a1.exits = { e: { kind: 'blocked' }, se: { kind: 'warp', to: at(world, 'Counter') } };
    expect(hasWayRule(a1)).toBe(true);
    expect(waysShown(m, a1)).toEqual(['n', 'w', 'e', 's', 'se']);
    expect(waysLine(m, a1, name)).toBe('→ blocked · ↓ A2 · ↘ Counter · ↑ ← nothing there');
  });
});

describe('RPG: moving', () => {
  it('starts everyone together on the first screen, which counts as visited', () => {
    const { game, session, world, round } = setup();
    const st = ensureWorld(session, game, round)!;
    expect(nameOf(world, focusRef(st))).toBe('A1');
    expect(st.parties).toHaveLength(1);
    expect(st.parties[0].members).toEqual(['a', 'b']);
    expect(st.knowledge[at(world, 'A1').screen]).toBe('visited');
  });

  it('steps the party, entering from the opposite edge side by side', () => {
    const { game, session, world, round } = setup();
    const st = ensureWorld(session, game, round)!;
    expect(step(game, st, world, 'e', session)).toBeNull();
    expect(nameOf(world, focusRef(st))).toBe('B1');
    const [pa, pb] = [st.positions.a, st.positions.b];
    expect(pa.x).toBeLessThan(300); // came in on the west edge
    expect(pa.x).toBe(pb.x);
    expect(Math.abs(pa.y - pb.y)).toBeGreaterThanOrEqual(150);
    expect(step(game, st, world, 'n', session)).toMatch(/Nothing to the north/);
    // A diagonal on a map without diagonal moves says so, though a screen is there.
    world.maps[0].diagonals = false;
    expect(step(game, st, world, 'sw', session)).toBe(DIAGONALS_OFF);
    world.maps[0].diagonals = true;
    world.maps[0].screens[1].exits = { e: { kind: 'blocked', note: 'Lava' } };
    expect(step(game, st, world, 'e', session)).toBe('Blocked: Lava');
  });

  it('arrives at a doorway’s spawn point on another map', () => {
    const { game, session, world, round } = setup();
    const st = ensureWorld(session, game, round)!;
    const counter = world.maps[1].screens[0];
    const spawn = { ...newShapeEl('rect'), x: 100, y: 200, w: 40, h: 40, role: { class: 'spawn' as const } };
    counter.slide.elements.push(spawn);
    moveTo(game, st, world, at(world, 'Counter'), { arriveAt: spawn.id, session });
    expect(nameOf(world, focusRef(st))).toBe('Counter');
    expect(Math.abs(st.positions.a.y - 220)).toBeLessThan(2);
  });

  it('splits a player off, follows either party, and regroups', () => {
    const { game, session, world, round } = setup();
    const st = ensureWorld(session, game, round)!;
    splitParty(st, ['b']);
    expect(st.parties.map((p) => p.members)).toEqual([['a'], ['b']]);
    step(game, st, world, 'e', session); // moves the active party: Bob
    expect(nameOf(world, st.positions.b)).toBe('B1');
    expect(nameOf(world, st.positions.a)).toBe('A1');
    expect(occupiedScreens(st).map((r) => nameOf(world, r))).toEqual(['B1', 'A1']);
    regroup(game, st, world, ['a', 'b']);
    expect(st.parties).toHaveLength(1);
    expect(nameOf(world, st.positions.a)).toBe('B1');
  });

  it('adds players who join mid-game to the active party where it stands', () => {
    const { game, session, world, round } = setup();
    const st = ensureWorld(session, game, round)!;
    step(game, st, world, 'e', session);
    session.players.push({ id: 'c', name: 'Cat', color: '#4363d8', startScore: 0 });
    ensureWorld(session, game, round);
    expect(nameOf(world, st.positions.c)).toBe('B1');
    expect(st.parties[0].members).toContain('c');
  });

  it('drops a party whose players all left: viewers follow the one left, and split view is off', () => {
    const { game, session, world, round } = setup();
    const st = ensureWorld(session, game, round)!;
    splitParty(st, ['b']);
    step(game, st, world, 'e', session); // Bob's party, followed by viewers
    st.split = true;
    session.players = session.players.filter((p) => p.id !== 'b');
    ensureWorld(session, game, round);
    expect(st.parties.map((p) => p.members)).toEqual([['a']]);
    expect(st.parties[0].name).toBe('Party');
    expect(nameOf(world, focusRef(st))).toBe('A1');
    expect(st.split).toBe(false);
    // Put back, Bob joins the party viewers follow, where it stands.
    session.players.push({ id: 'b', name: 'Bob', color: '#3cb44b', startScore: 0 });
    ensureWorld(session, game, round);
    expect(st.parties.map((p) => p.members)).toEqual([['a', 'b']]);
    expect(nameOf(world, st.positions.b)).toBe('A1');
  });
});

describe('RPG: what the audience sees', () => {
  it('never shows secret objects, hotspots or spawn points until revealed', () => {
    const { game, session, round, world } = setup();
    const st = ensureWorld(session, game, round)!;
    const scr = world.maps[0].screens[0];
    const coin = { ...newTextEl('🪙'), secret: true };
    const door = { ...newShapeEl('rect'), hotspot: true, role: { class: 'doorway' as const } };
    const sign = newTextEl('Welcome');
    scr.slide.elements.push(coin, door, sign);
    expect(screenElements(st, scr, true, objectSeen(session, world.id)).map((e) => e.id)).toEqual([sign.id]);
    // The host sees everything, hidden things marked secret (drawn faded).
    expect(
      screenElements(st, scr, false, objectSeen(session, world.id))
        .filter((e) => e.secret)
        .map((e) => e.id),
    ).toEqual([coin.id, door.id]);
    session.reveals = { [`object:${world.id}/${coin.id}`]: true };
    expect(audienceSees(objectSeen(session, world.id), coin, st.objects[coin.id])).toBe(true);
    st.objects[coin.id] = { taken: true };
    expect(screenElements(st, scr, false, objectSeen(session, world.id)).some((e) => e.id === coin.id)).toBe(false);
  });

  it('shows the map per its setting: everything, discovered screens only, or nothing', () => {
    const { game, session, round, world } = setup();
    const st = ensureWorld(session, game, round)!;
    const m = world.maps[0];
    const [a1, b1] = [m.screens[0], m.screens[1]];
    m.visibility = 'discovered';
    expect([mapState(objectSeen(session, world.id), st, m, a1), mapState(objectSeen(session, world.id), st, m, b1)]).toEqual(['visited', null]);
    m.visibility = 'full';
    expect(mapState(objectSeen(session, world.id), st, m, b1)).toBe('discovered');
    m.visibility = 'hidden';
    expect(mapState(objectSeen(session, world.id), st, m, a1)).toBeNull();
    m.visibility = 'discovered';
    m.revealNeighbors = true;
    moveTo(game, st, world, { map: m.id, screen: a1.id }, { session });
    expect(mapState(objectSeen(session, world.id), st, m, b1)).toBe('discovered');
  });

  it('one window: the host panel names only the screens and maps viewers know, as their map does', () => {
    const { game, session, round, world } = setup();
    const st = ensureWorld(session, game, round)!;
    const [m, shop] = world.maps;
    const [a1, b1] = [m.screens[0], m.screens[1]];
    m.visibility = 'discovered';
    // Two windows: every name. One window: the start screen (visited), not B1 (not found yet).
    expect([screenSaid(st, m, b1, false), screenSaid(st, m, a1, true), screenSaid(st, m, b1, true)]).toEqual(['B1', 'A1', UNSEEN_SCREEN]);
    // Found but not visited (viewers see its cell, never its name), or a map shown whole: still no name.
    putShown(session, screenHideable(world.id, st, m, b1), true);
    expect([screenNamed(st, m, b1), mapState(objectSeen(session, world.id), st, m, b1)]).toEqual([false, 'discovered']);
    delete session.reveals![`screen:${world.id}/${b1.id}`];
    m.visibility = 'full';
    expect(screenNamed(st, m, b1)).toBe(false);
    // Been there: named, even on a map hidden from viewers (they saw it on stage).
    moveTo(game, st, world, { map: m.id, screen: b1.id }, { session });
    expect(screenSaid(st, m, b1, true)).toBe('B1');
    m.visibility = 'hidden';
    expect(screenSaid(st, m, b1, true)).toBe('B1');
    // Moved on a hidden map: the screen the party is on is named, one never visited there isn't.
    const c1 = m.screens.find((s) => s.id !== a1.id && s.id !== b1.id && !st.knowledge[s.id])!;
    expect(screenSaid(st, m, c1, true)).toBe(UNSEEN_SCREEN);
    moveTo(game, st, world, { map: m.id, screen: c1.id }, { session });
    expect([screenSaid(st, m, c1, true), mapState(objectSeen(session, world.id), st, m, c1)]).toEqual([c1.name, null]);
    // A map viewers aren't shown yet is "Map 2" in one window.
    expect([mapSaid(objectSeen(session, world.id), st, world, shop, false), mapSaid(objectSeen(session, world.id), st, world, shop, true)]).toEqual([
      shop.name,
      'Map 2',
    ]);
  });
});

describe('RPG: improvising', () => {
  it('switches a screen to another look, copied with fresh object ids', () => {
    const { game, session, world, round } = setup();
    const st = ensureWorld(session, game, round)!;
    const a1 = world.maps[0].screens[0];
    a1.slide.elements.push(newTextEl('Village'));
    const fire = newVariant(st, a1, 'On fire');
    a1.variants = [fire];
    expect(fire.slide.elements[0].id).not.toBe(a1.slide.elements[0].id);
    expect(screenSlide(st, a1)).toBe(a1.slide);
    st.variant = { [a1.id]: fire.id };
    expect(screenSlide(st, a1)).toBe(fire.slide);
    expect(screenElements(st, a1, true, objectSeen(session, world.id))[0].id).toBe(fire.slide.elements[0].id);
  });

  it('a look made during play starts its objects as they are by now (a key already picked up stays picked up)', () => {
    const { game, session, world, round } = setup();
    const st = ensureWorld(session, game, round)!;
    const a1 = world.maps[0].screens[0];
    const key = newTextEl('Key');
    a1.slide.elements.push(key);
    override(st, key.id).taken = true;
    const { look, ids } = copyLook(st, a1, 'On fire');
    carryObjects(st, ids);
    const copy = look.slide.elements[0];
    expect(copy.id).not.toBe(key.id);
    expect(st.objects[copy.id]).toEqual({ taken: true });
    // Its own copy: taking it back on the new look doesn't change the original's.
    st.objects[copy.id].taken = false;
    expect(st.objects[key.id].taken).toBe(true);
  });

  it('a look made during play shows and hides its objects as the originals are by now (a shown secret stays shown)', () => {
    const { game, session, world, round } = setup();
    const st = ensureWorld(session, game, round)!;
    const a1 = world.maps[0].screens[0];
    const lava = { ...newTextEl('Lava'), secret: true };
    const trap = { ...newTextEl('Trap'), secret: true };
    const sign = newTextEl('Sign');
    a1.slide.elements.push(lava, trap, sign);
    putShown(session, { kind: 'object', world: world.id, el: lava }, true);
    putShown(session, { kind: 'object', world: world.id, el: sign }, false);
    const { look, ids } = copyLook(st, a1, 'On fire');
    carryObjects(st, ids);
    carryShown(session, world.id, ids);
    const [lava2, trap2, sign2] = look.slide.elements;
    expect(lava2.id).not.toBe(lava.id);
    expect(objectHidden(session.reveals, world.id, lava2)).toBe(false);
    expect(objectHidden(session.reveals, world.id, trap2)).toBe(true);
    expect(objectHidden(session.reveals, world.id, sign2)).toBe(true);
    // Its own copy: hiding it again on the new look doesn't hide the original.
    putShown(session, { kind: 'object', world: world.id, el: lava2 }, false);
    expect(objectHidden(session.reveals, world.id, lava)).toBe(false);
  });

  it('editing a look live keeps objects dropped in play on every look (not only the one being edited)', () => {
    const { game, session, world, round } = setup();
    const st = ensureWorld(session, game, round)!;
    const a1 = world.maps[0].screens[0];
    const fire = newVariant(st, a1, 'On fire');
    a1.variants = [fire];
    st.variant = { [a1.id]: fire.id };
    const sword = newTextEl('Sword');
    st.added[a1.id] = [sword];
    adoptAdded(st, a1, fire.slide);
    expect(fire.slide.elements.some((e) => e.id === sword.id)).toBe(true);
    st.variant = {};
    expect(screenElements(st, a1, true, objectSeen(session, world.id)).some((e) => e.id === sword.id)).toBe(true);
  });

  it('points a copied look’s Reveal and Hide buttons at its own copies', () => {
    const { world } = setup();
    const a1 = world.maps[0].screens[0];
    const potion = newTextEl('Potion');
    const chest = newShapeEl('rect');
    chest.role = { class: 'interactable', actions: [{ id: 'r', do: 'reveal', object: potion.id }] };
    a1.slide.elements.push(potion, chest);
    const look = newVariant(undefined, a1, 'Look 2');
    const [p2, c2] = look.slide.elements;
    expect(p2.id).not.toBe(potion.id);
    expect(c2.role?.actions?.[0]).toMatchObject({ do: 'reveal', object: p2.id });
    // A duplicated screen: its own slide and every look, sharing one set of new ids.
    a1.variants = [look];
    const copy = JSON.parse(JSON.stringify(a1)) as typeof a1;
    freshObjectIds([copy.slide, ...copy.variants!.map((v) => v.slide)]);
    const [cp, cc] = copy.slide.elements;
    expect([cp.id, cc.id]).not.toContain(potion.id);
    expect(cc.role?.actions?.[0]).toMatchObject({ object: cp.id });
    expect(copy.variants![0].slide.elements[1].role?.actions?.[0]).toMatchObject({ object: copy.variants![0].slide.elements[0].id });
    // A look from an older save shares the screen's own objects: in the copy, they share the new ones.
    const own = JSON.parse(JSON.stringify(a1.slide)) as typeof a1.slide;
    const old = JSON.parse(JSON.stringify(a1.slide)) as typeof a1.slide;
    freshObjectIds([own, old]);
    expect(old.elements.map((e) => e.id)).toEqual(own.elements.map((e) => e.id));
    expect(own.elements[1].role?.actions?.[0]).toMatchObject({ object: own.elements[0].id });
  });

  it('adds a screen beside the current one, growing the map past its edge', () => {
    const { world } = setup();
    const m = world.maps[0];
    const c1 = screenAt(m, 2, 0)!;
    expect(addScreenBeside(m, c1, 'w')).toBeNull(); // B1 is there
    const d1 = addScreenBeside(m, c1, 'e', 'D1')!;
    expect([d1.col, d1.row, m.cols]).toEqual([3, 0, 4]);
    expect(exitOf(m, c1, 'e').kind).toBe('open');
    expect(addScreenBeside(m, screenAt(m, 0, 0)!, 'n')).toBeNull(); // off the top
    // Never past the editor's 16 × 16 grid.
    const edge = addScreenBeside(m, c1, 's', 'C2')!;
    edge.col = 15;
    m.cols = 16;
    expect(addScreenBeside(m, edge, 'e')).toBeNull();
  });

  it('keeps a screen from the game being played in the editor’s copy, with the objects added in play', () => {
    const { game, session, world, round } = setup();
    const st = ensureWorld(session, game, round)!;
    const editor = JSON.parse(JSON.stringify(game)) as Game;
    const m = world.maps[0];
    const d1 = addScreenBeside(m, screenAt(m, 2, 0)!, 'e', 'D1')!;
    const sign = { ...newTextEl('Improvised'), secret: true };
    st.added[d1.id] = [sign];
    expect(keepScreen(game, editor, world.id, { map: m.id, screen: d1.id }, st)).toBe('Kept “D1” in the game');
    const kept = editor.worlds![0].maps[0].screens.find((s) => s.id === d1.id)!;
    expect(kept.slide.elements.map((e) => e.id)).toEqual([sign.id]);
    expect(kept.slide.elements[0].secret).toBe(true);
    expect(editor.worlds![0].maps[0].cols).toBe(4);
    // Shown (Session.reveals) and dragged in play: kept that way.
    session.reveals = { [`object:${world.id}/${sign.id}`]: true };
    st.objects[sign.id] = { x: 50, y: 60 };
    keepScreen(game, editor, world.id, { map: m.id, screen: d1.id }, st, undefined, session.reveals);
    const again = editor.worlds![0].maps[0].screens.find((s) => s.id === d1.id)!.slide.elements[0];
    expect([again.x, again.y, again.secret]).toEqual([50, 60, undefined]);
    // Kept again: replaced, not duplicated.
    keepScreen(game, editor, world.id, { map: m.id, screen: d1.id }, st);
    expect(editor.worlds![0].maps[0].screens.filter((s) => s.id === d1.id)).toHaveLength(1);
  });

  it('💾 Keep from the show writes what the host showed or hid tonight into the kept objects', () => {
    const { game, session, world, round } = setup();
    const st = ensureWorld(session, game, round)!;
    const editor = JSON.parse(JSON.stringify(game)) as Game;
    const m = world.maps[0];
    const d1 = addScreenBeside(m, screenAt(m, 2, 0)!, 'e', 'D1')!;
    const chest = { ...newTextEl('Chest'), secret: true };
    const map = newTextEl('Treasure map');
    d1.slide.elements.push(chest, map);
    // A secret Chest shown, a plain map hidden, both in the show only.
    putShown(session, { kind: 'object', world: world.id, el: chest }, true);
    putShown(session, { kind: 'object', world: world.id, el: map }, false);
    keepFromShow(game, session, editor, world.id, { map: m.id, screen: d1.id }, st);
    const kept = editor.worlds![0].maps[0].screens.find((s) => s.id === d1.id)!.slide.elements;
    expect(kept.find((e) => e.id === chest.id)!.secret).toBeUndefined();
    expect(kept.find((e) => e.id === map.id)!.secret).toBe(true);
  });

  it('a dropped pile of a token made up for the show is kept as a pile named after the object (the game never gets the token)', () => {
    const { game, session, world, round } = setup();
    game.statFields = [{ id: 'gold', name: 'Gold', type: 'number', min: 0, audience: 'sheet' }];
    const st = ensureWorld(session, game, round)!;
    const editor = JSON.parse(JSON.stringify(game)) as Game;
    const ruby = makeUpToken(session, 'Ruby');
    const here = at(world, 'A1').screen;
    const made = { ...newTextEl('pile'), role: { class: 'item' as const, item: ruby.id, qty: 2 } };
    const gold = { ...newTextEl('pile'), role: { class: 'item' as const, item: 'gold', qty: 3 } };
    st.added[here] = [made, gold];
    // (Whether play passes the game or the show's live game, which has the made-up token.)
    keepScreen(liveGame(game, session), editor, world.id, at(world, 'A1'), st);
    const kept = editor.worlds![0].maps[0].screens.find((s) => s.id === here)!.slide.elements;
    expect(kept.find((e) => e.id === made.id)!.role).toEqual({ class: 'item', item: undefined, qty: 2 });
    expect(kept.find((e) => e.id === gold.id)!.role).toEqual({ class: 'item', item: 'gold', qty: 3 });
    // (The show's own pile is as it was.)
    expect(made.role.item).toBe(ruby.id);
  });
});

describe('RPG: 💾 Keep for next time and piles partly picked up', () => {
  it('keeps what is left in a pile, named again when it was named for what it had', () => {
    const { game, session, world, round } = setup();
    game.statFields = [{ id: 'potion', name: 'Potion', symbol: '🧪', type: 'number', min: 0, audience: 'sheet' }];
    const st = ensureWorld(session, game, round)!;
    const editor = JSON.parse(JSON.stringify(game)) as Game;
    const here = at(world, 'A1').screen;
    const pile = { ...newTextEl('📦 5 🧪 Potion'), name: '5 🧪 Potion', role: { class: 'item' as const, item: 'potion', qty: 5 } };
    const named = { ...newTextEl('Chest'), name: 'Chest', role: { class: 'item' as const, item: 'potion', qty: 4 } };
    st.added[here] = [pile, named];
    st.objects[pile.id] = { amount: 2 };
    st.objects[named.id] = { amount: 1 };
    keepScreen(game, editor, world.id, at(world, 'A1'), st);
    const kept = editor.worlds![0].maps[0].screens.find((s) => s.id === here)!.slide.elements;
    const k1 = kept.find((e) => e.id === pile.id)!;
    expect([k1.role?.qty, k1.name, k1.kind === 'text' && k1.text]).toEqual([2, '2 🧪 Potion', '📦 2 🧪 Potion']);
    const k2 = kept.find((e) => e.id === named.id)!;
    expect([k2.role?.qty, k2.name]).toEqual([1, 'Chest']);
  });
});

describe('RPG: 💾 Keep for next time and a pile of a token the show revealed', () => {
  const kept = (editor: Game, screen: string) => editor.worlds![0].maps[0].screens.find((s) => s.id === screen)!.slide.elements;

  it('keeps it as the game has the token (🔒, never its name), named for what is left in it', () => {
    const { game, session, world, round } = setup();
    const potion = { id: 'potion', name: 'Potion', symbol: '🧪', type: 'number' as const, min: 0, audience: 'hidden' as const };
    game.statFields = [potion];
    const st = ensureWorld(session, game, round)!;
    const editor = JSON.parse(JSON.stringify(game)) as Game;
    const here = at(world, 'A1').screen;
    // 👁 Shown on the plates, then 3 dropped (named by the show's token), and 2 picked up.
    session.shown = { potion: true };
    const live = liveGame(game, session);
    const pile = { ...pileElement(live.statFields![0], 3), role: { class: 'item' as const, item: 'potion', qty: 3 } };
    expect(pile.name).toBe('3 🧪 Potion');
    st.added[here] = [pile];
    st.objects[pile.id] = { amount: 1 };
    keepScreen(live, editor, world.id, at(world, 'A1'), st);
    const k = kept(editor, here).find((e) => e.id === pile.id)!;
    expect([k.kind, k.name, k.kind === 'text' && k.text, k.role]).toEqual([
      'text',
      pileName(potion, 1),
      `📦 ${pileName(potion, 1)}`,
      { class: 'item', item: 'potion', qty: 1 },
    ]);
    expect(JSON.stringify(k)).not.toMatch(/Potion|🧪/);
    // (The show's own pile is as it was.)
    expect(pile.name).toBe('3 🧪 Potion');
  });

  it('one with a picture, revealed: kept as the 🔒 label, never the picture', () => {
    const { game, session, world, round } = setup();
    const potion = { id: 'potion', name: 'Potion', icon: 'm1', type: 'number' as const, min: 0, audience: 'holder' as const };
    game.statFields = [potion];
    const st = ensureWorld(session, game, round)!;
    const editor = JSON.parse(JSON.stringify(game)) as Game;
    const here = at(world, 'A1').screen;
    session.shown = { potion: true };
    const live = liveGame(game, session);
    const pile = { ...pileElement(live.statFields![0], 2), x: 40, y: 50, role: { class: 'item' as const, item: 'potion', qty: 2 } };
    expect(pile.kind).toBe('image');
    st.added[here] = [pile];
    keepScreen(live, editor, world.id, at(world, 'A1'), st);
    const k = kept(editor, here).find((e) => e.id === pile.id)!;
    expect([k.kind, k.name, k.x, k.y, k.role]).toEqual(['text', pileName(potion, 2), 40, 50, { class: 'item', item: 'potion', qty: 2 }]);
    expect(JSON.stringify(k)).not.toMatch(/m1|Potion/);
    // Hidden again before it's kept (relooked as the show hides it): kept as it is.
    delete session.shown;
    const again = { ...pileElement(potion, 2), role: { class: 'item' as const, item: 'potion', qty: 2 } };
    st.added[here] = [again];
    keepScreen(liveGame(game, session), editor, world.id, at(world, 'A1'), st);
    expect(kept(editor, here).find((e) => e.id === again.id)!.name).toBe(pileName(potion, 2));
  });

  it('one dropped while revealed, its token renamed since (Resume with my edits): kept as the 🔒 label, never the old name or picture', () => {
    const { game, session, world, round } = setup();
    const ring = { id: 'ring', name: 'Cursed ring', symbol: '💍', type: 'number' as const, min: 0, audience: 'hidden' as const };
    const gem = { id: 'gem', name: 'Gem', icon: 'm1', type: 'number' as const, min: 0, audience: 'holder' as const };
    game.statFields = [ring, gem];
    const st = ensureWorld(session, game, round)!;
    const editor = JSON.parse(JSON.stringify(game)) as Game;
    const here = at(world, 'A1').screen;
    session.shown = { ring: true, gem: true };
    const live = liveGame(game, session);
    const pile = { ...pileElement(live.statFields![0], 3), role: { class: 'item' as const, item: 'ring', qty: 3 } };
    const pic = { ...pileElement(live.statFields![1], 2), role: { class: 'item' as const, item: 'gem', qty: 2 } };
    // (One whose words were changed in the show since: its name and text no longer alike.)
    const odd = { ...pileElement(live.statFields![0], 1), name: 'Chest', role: { class: 'item' as const, item: 'ring', qty: 1 } };
    expect([pile.name, pic.kind]).toEqual(['3 💍 Cursed ring', 'image']);
    st.added[here] = [pile, pic, odd];
    // The host renames them in the editor and resumes with the edits.
    game.statFields = [
      { ...ring, name: 'Blessed ring', symbol: '💎' },
      { ...gem, name: 'Jewel', icon: 'm2' },
    ];
    const now = game.statFields;
    keepScreen(liveGame(game, session), editor, world.id, at(world, 'A1'), st);
    const [a, b, c] = [pile, pic, odd].map((x) => kept(editor, here).find((e) => e.id === x.id)!);
    expect([a.kind, a.name, a.kind === 'text' && a.text]).toEqual(['text', pileName(now[0], 3), `📦 ${pileName(now[0], 3)}`]);
    expect([b.kind, b.name, b.role]).toEqual(['text', pileName(now[1], 2), { class: 'item', item: 'gem', qty: 2 }]);
    expect([c.name, c.kind === 'text' && c.text]).toEqual([pileName(now[0], 1), `📦 ${pileName(now[0], 1)}`]);
    expect(JSON.stringify(kept(editor, here))).not.toMatch(/Cursed|Blessed|💍|💎|Gem|Jewel|"m1"|"m2"/);
  });

  it('a pile of a token made up for the show, partly picked up: named for what is left', () => {
    const { game, session, world, round } = setup();
    game.statFields = [];
    const st = ensureWorld(session, game, round)!;
    const editor = JSON.parse(JSON.stringify(game)) as Game;
    const ruby = makeUpToken(session, 'Ruby');
    const here = at(world, 'A1').screen;
    const pile = { ...pileElement(ruby, 3), role: { class: 'item' as const, item: ruby.id, qty: 3 } };
    st.added[here] = [pile];
    st.objects[pile.id] = { amount: 1 };
    keepScreen(liveGame(game, session), editor, world.id, at(world, 'A1'), st);
    const k = kept(editor, here).find((e) => e.id === pile.id)!;
    expect([k.name, k.kind === 'text' && k.text, k.role]).toEqual([pileName(ruby, 1), `📦 ${pileName(ruby, 1)}`, { class: 'item', item: undefined, qty: 1 }]);
  });
});

describe('RPG: something new on a screen where players stand', () => {
  it('starts clear of the avatars there: where it was meant, else the nearest clear spot', () => {
    const { game, session, round } = setup();
    const st = ensureWorld(session, game, round)!;
    const here = focusRef(st)!.screen;
    // Ann stands where a new character would go.
    Object.assign(st.positions.a, { x: 1300, y: 750 });
    const boxes = avatarBoxes(st, here);
    const spot = clearSpot(1180, 600, 260, 300, boxes);
    expect(boxes.some((b) => overlaps({ ...spot, w: 260, h: 300 }, b))).toBe(false);
    expect(spot).not.toEqual({ x: 1180, y: 600 });
    // Nobody in the way: it stays where it was meant.
    expect(clearSpot(100, 100, 50, 50, boxes)).toEqual({ x: 100, y: 100 });
  });
});

describe('RPG: screens moved in the editor while the game is on', () => {
  it('keeps a screen where the editor has it now (another cell, or another map)', () => {
    const { game, session, world, round } = setup();
    const st = ensureWorld(session, game, round)!;
    const editor = JSON.parse(JSON.stringify(game)) as Game;
    const [over, shop] = editor.worlds![0].maps;
    const b1 = over.screens.find((s) => s.name === 'B1')!;
    const c1 = over.screens.find((s) => s.name === 'C1')!;
    // Swapped B1 and C1 in the editor.
    [b1.col, c1.col] = [c1.col, b1.col];
    expect(keepScreen(game, editor, world.id, at(world, 'B1'), st)).toBe('Kept “B1” in the game');
    expect([screenAt(over, 2, 0)?.name, screenAt(over, 1, 0)?.name]).toEqual(['B1', 'C1']);
    // Moved to the shop map: kept there, not added to the overworld again.
    over.screens = over.screens.filter((s) => s.id !== b1.id);
    shop.screens.push({ ...b1, col: 0, row: 1 });
    keepScreen(game, editor, world.id, at(world, 'B1'), st);
    expect(over.screens.some((s) => s.name === 'B1')).toBe(false);
    expect(shop.screens.filter((s) => s.name === 'B1').map((s) => [s.col, s.row])).toEqual([[0, 1]]);
  });

  it('resumes with the party on its screen wherever it went, or at the start when it was deleted', () => {
    const { game, session, world, round } = setup();
    const st = ensureWorld(session, game, round)!;
    moveTo(game, st, world, at(world, 'B1'), { session });
    const edited = JSON.parse(JSON.stringify(game)) as Game;
    const [over, shop] = edited.worlds![0].maps;
    const b1 = over.screens.find((s) => s.name === 'B1')!;
    over.screens = over.screens.filter((s) => s !== b1);
    shop.screens.push({ ...b1, col: 1, row: 0 });
    rebaseSession(session, game, edited);
    expect(Object.values(st.positions).map((p) => [p.map, p.screen])).toEqual([
      [shop.id, b1.id],
      [shop.id, b1.id],
    ]);
    const gone = JSON.parse(JSON.stringify(edited)) as Game;
    gone.worlds![0].maps[1].screens.pop();
    rebaseSession(session, edited, gone);
    expect(nameOf(gone.worlds![0], Object.values(st.positions)[0])).toBe('A1');
  });
});

describe('RPG: things pointing at deleted screens, items and shops', () => {
  it('an item’s Go to a screen can pick any world’s screens, named after their world when there are several', () => {
    const game = newGame();
    const one = newWorld('World 1');
    game.worlds = [one];
    expect(allWorldsAsOne(game)).toBe(one);
    const two = newWorld('Shadow Realm');
    game.worlds.push(two);
    const all = allWorldsAsOne(game)!;
    expect(all.maps.map((m) => [m.id, m.name])).toEqual([
      [one.maps[0].id, 'World 1 · Overworld'],
      [two.maps[0].id, 'Shadow Realm · Overworld'],
    ]);
    expect(all.maps[1].screens).toBe(two.maps[0].screens);
  });

  it('won’t step through a way out whose screen was deleted, and the checklist lists it', () => {
    const { game, session, world, round } = setup();
    const st = ensureWorld(session, game, round)!;
    const a1 = world.maps[0].screens[0];
    a1.exits = { n: { kind: 'warp', to: at(world, 'Counter') } };
    world.maps[1].screens = [];
    expect(step(game, st, world, 'n', session)).toContain('leads nowhere');
    expect(nameOf(world, focusRef(st))).toBe('A1');
    expect(rpgProblems(game, round, 'Quest', 0)).toContainEqual({
      text: 'Quest: a way out of “A1” leads nowhere',
      tab: 0,
      level: 'warn',
      place: { tab: 'world', world: world.id, map: world.maps[0].id, screen: a1.id },
    });
    world.maps[0].screens[1].exits = { e: { kind: 'warp', to: at(world, 'A1') }, w: { kind: 'warp', to: { map: world.maps[1].id, screen: 'gone' } } };
    world.maps[0].screens[2].exits = { s: { kind: 'warp', to: { map: world.maps[1].id, screen: 'gone' } } };
    const b1 = world.maps[0].screens[1].name;
    expect(rpgProblems(game, round, 'Quest', 0).map((p) => p.text)).toContain(`Quest: 3 ways out lead nowhere (from “A1”, “${b1}” and 1 more)`);
  });

  it('lists objects whose item or buttons point nowhere', () => {
    const { game, world, round } = setup();
    game.statFields = [{ id: 'potion', name: 'Potion', type: 'number', audience: 'sheet' }];
    const pile = newTextEl('Potion');
    pile.role = { class: 'item', item: 'potion' };
    const sign = newShapeEl('rect');
    sign.role = { class: 'interactable', actions: [{ id: 'm', do: 'move', to: at(world, 'B2') }] };
    world.maps[0].screens[0].slide.elements.push(pile, sign);
    expect(rpgProblems(game, round, 'Quest', 0)).toEqual([]);
    game.statFields = [];
    world.maps[0].screens = world.maps[0].screens.filter((s) => s.name !== 'B2');
    const a1 = world.maps[0].screens[0];
    expect(rpgProblems(game, round, 'Quest', 0)).toEqual([
      {
        text: `Quest: 2 objects have a button or setting that points nowhere (on “${a1.name}”)`,
        tab: 0,
        level: 'warn',
        place: { tab: 'world', world: world.id, map: world.maps[0].id, screen: a1.id, look: undefined, inSlide: true, element: pile.id },
      },
    ]);
    a1.slide.elements = a1.slide.elements.filter((e) => e !== pile);
    sign.name = 'Sign';
    expect(rpgProblems(game, round, 'Quest', 0).map((p) => p.text)).toEqual([`Quest: “Sign” on “${a1.name}” has a button or setting that points nowhere`]);
  });

  it('names the screen a doorway that leads nowhere is on, in any look, and goes to it', () => {
    const { game, world, round } = setup();
    const b1 = world.maps[0].screens.find((s) => s.name === 'B1')!;
    const night = newVariant(undefined, b1, 'Night');
    b1.variants = [night];
    const door = newTextEl('🚪');
    door.role = { class: 'doorway' };
    night.slide.elements.push(door);
    expect(rpgProblems(game, round, 'Quest', 0)).toEqual([
      {
        text: 'Quest: the doorway on “B1” leads nowhere',
        tab: 0,
        level: 'warn',
        place: { tab: 'world', world: world.id, map: world.maps[0].id, screen: b1.id, look: night.id, inSlide: true, element: door.id },
      },
    ]);
    // One whose way through goes to a screen deleted since: flagged once (not again as a button that points nowhere).
    const other = newTextEl('🚪');
    other.role = { class: 'doorway', actions: [{ id: 'g', do: 'move', to: { map: 'gone', screen: 'gone' }, who: 'party' }] };
    world.maps[0].screens[0].slide.elements.push(other);
    expect(rpgProblems(game, round, 'Quest', 0).map((p) => p.text)).toEqual([
      `Quest: 2 doorways lead nowhere (on “${world.maps[0].screens[0].name}” and “B1”)`,
    ]);
    // A way through to a screen that's there: not flagged.
    door.role = { class: 'doorway', actions: [{ id: 'h', do: 'move', to: { map: world.maps[0].id, screen: b1.id }, who: 'party' }] };
    other.role.actions = [];
    expect(rpgProblems(game, round, 'Quest', 0).map((p) => p.text)).toEqual([`Quest: the doorway on “${world.maps[0].screens[0].name}” leads nowhere`]);
  });

  it('flags a lever’s 🚪 Go to a screen to a deleted screen as a button that points nowhere', () => {
    const { game, world, round } = setup();
    const lever = newTextEl('🕹');
    lever.name = 'Lever';
    lever.role = { class: 'interactable', actions: [{ id: 'g', do: 'move', to: { map: 'gone', screen: 'gone' }, who: 'party' }] };
    world.maps[0].screens[0].slide.elements.push(lever);
    expect(rpgProblems(game, round, 'Quest', 0).map((p) => p.text)).toEqual([
      `Quest: “Lever” on “${world.maps[0].screens[0].name}” has a button or setting that points nowhere`,
    ]);
  });
});

describe('RPG: some players moving on their own', () => {
  it('splits them off into their own party, and merges them into a party already there', () => {
    const { game, session, world, round } = setup();
    session.players.push({ id: 'c', name: 'Cat', color: '#4363d8', startScore: 0 });
    const st = ensureWorld(session, game, round)!;
    // Ann alone through a doorway to the shop: she's a party of her own, and the audience follows her.
    moveTo(game, st, world, at(world, 'Counter'), { players: ['a'], session });
    expect(st.parties.map((p) => p.members)).toEqual([['b', 'c'], ['a']]);
    expect(st.parties.map((p) => p.name)).toEqual(['Party 1', 'Party 2']);
    expect(nameOf(world, focusRef(st))).toBe('Counter');
    // Bob follows her: he joins her party.
    moveTo(game, st, world, at(world, 'Counter'), { players: ['b'], session });
    expect(st.parties.map((p) => p.members)).toEqual([['c'], ['a', 'b']]);
    // Cat, the whole of her party, goes elsewhere: her party stays hers.
    const cats = st.parties[0].id;
    moveTo(game, st, world, at(world, 'B2'), { players: ['c'], session });
    expect(st.parties.find((p) => p.members.includes('c'))?.id).toBe(cats);
    // …and then to the shop too: everyone is one party again.
    moveTo(game, st, world, at(world, 'Counter'), { players: ['c'], session });
    expect(st.parties.map((p) => p.members)).toEqual([['a', 'b', 'c']]);
    expect(st.parties[0].name).toBe('Party');
    expect(st.split).toBe(false);
  });
});

describe('RPG: joining a party, and naming one', () => {
  it('takes players into a party where it stands, leaving their own party behind (it goes once empty)', () => {
    const { game, session, world, round } = setup();
    session.players.push({ id: 'c', name: 'Cat', color: '#4363d8', startScore: 0 });
    const st = ensureWorld(session, game, round)!;
    moveTo(game, st, world, at(world, 'Counter'), { players: ['a'], session });
    const [rest, ann] = st.parties;
    st.active = rest.id;
    // Bob joins Ann's party: he goes to the shop, and viewers follow them.
    joinParty(game, st, world, ['b'], ann.id, session);
    expect(st.parties.map((p) => p.members)).toEqual([['c'], ['a', 'b']]);
    expect(nameOf(world, st.positions.b)).toBe('Counter');
    // Beside her, not on top of her.
    expect(Math.abs(st.positions.b.x - st.positions.a.x)).toBeGreaterThanOrEqual(150);
    expect(st.active).toBe(ann.id);
    // Cat too: her party (now empty) goes, and with one party left there's no split view.
    st.split = true;
    joinParty(game, st, world, ['c'], ann.id, session);
    expect(st.parties.map((p) => p.members)).toEqual([['a', 'b', 'c']]);
    expect(st.parties[0].name).toBe('Party');
    expect(st.split).toBe(false);
    // Joining a party they're already in changes nothing.
    joinParty(game, st, world, ['a'], ann.id, session);
    expect(st.parties.map((p) => p.members)).toEqual([['a', 'b', 'c']]);
  });

  it('keeps a name the host gave a party when parties split, merge and regroup', () => {
    const { game, session, world, round } = setup();
    session.players.push({ id: 'c', name: 'Cat', color: '#4363d8', startScore: 0 });
    const st = ensureWorld(session, game, round)!;
    nameParty(st, st.parties[0].id, 'Heroes');
    splitParty(st, ['c']);
    expect(st.parties.map((p) => p.name)).toEqual(['Heroes', 'Party 2']);
    moveTo(game, st, world, at(world, 'Counter'), { players: ['b'], session });
    expect(st.parties.map((p) => p.name)).toEqual(['Heroes', 'Party 2', 'Party 3']);
    st.active = st.parties[0].id;
    regroup(game, st, world, ['a', 'b', 'c']);
    expect(st.parties.map((p) => p.name)).toEqual(['Heroes']);
  });
});

describe('RPG: where arriving players stand', () => {
  /** Four players on a 3×3 map, all in the middle screen. */
  function four() {
    const s = setup();
    s.game.players.push({ id: 'c', name: 'Cy', color: '#4363d8' }, { id: 'd', name: 'Dee', color: '#f58231' });
    const over = s.world.maps[0];
    over.screens = [];
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) over.screens.push(newScreen(c, r, `${c},${r}`));
    over.cols = over.rows = 3;
    const session = newSession(s.game);
    const st = ensureWorld(session, s.game, s.round)!;
    moveTo(s.game, st, s.world, at(s.world, '1,1'), { session });
    return { ...s, session, st };
  }
  const spots = (st: ReturnType<typeof four>['st']) => ['a', 'b', 'c', 'd'].map((id) => ({ x: st.positions[id].x, y: st.positions[id].y }));
  const apart = (ps: { x: number; y: number }[]) => ps.every((p, i) => ps.every((q, j) => i === j || Math.abs(p.x - q.x) >= 150 || Math.abs(p.y - q.y) >= 150));

  it('walking north, they stand clear of the stats strip along the bottom', () => {
    const { game, world, st, session } = four();
    expect(step(game, st, world, 'n', session)).toBeNull();
    const area = standArea(game);
    expect(spots(st).every((p) => p.y <= area.bottom && p.y <= 1080 - 150 - 80)).toBe(true);
    expect(apart(spots(st))).toBe(true);
  });

  it('going into a corner, they stand side by side (not pushed onto each other at the edge)', () => {
    const { game, world, st, session } = four();
    expect(step(game, st, world, 'nw', session)).toBeNull();
    const ps = spots(st);
    expect(new Set(ps.map((p) => p.x)).size).toBe(4);
    expect(apart(ps)).toBe(true);
    expect(ps.every((p) => p.x >= 75 && p.x <= 1845 && p.y >= standArea(game).top)).toBe(true);
  });

  it('never puts arriving players in a No-go area', () => {
    const { game, world, st } = four();
    const to = at(world, '0,1');
    const screen = world.maps.flatMap((m) => m.screens).find((x) => x.id === to.screen)!;
    // Lava along the whole west edge, where they come in going east.
    screen.slide.elements.push({ ...newShapeEl('rect'), x: 0, y: 0, w: 420, h: 1080, role: { class: 'blocker' as const } });
    const ids = ['a1', 'a2'];
    place(game, st, world, ids, to, 'e');
    expect(ids.every((id) => st.positions[id].x >= 420 + 40)).toBe(true);
  });

  it('stands clear of the screen’s characters, items and doorways, but not of one viewers can’t see', () => {
    const { game, world, st } = four();
    const to = at(world, '0,1');
    const screen = world.maps.flatMap((m) => m.screens).find((x) => x.id === to.screen)!;
    // A character right where the row would stand (the middle of the screen).
    const npc = { ...newShapeEl('rect'), x: 850, y: 480, w: 220, h: 220, role: { class: 'npc' as const } };
    screen.slide.elements.push(npc);
    const near = (p: { x: number; y: number }) => p.x > npc.x - 75 && p.x < npc.x + npc.w + 75 && p.y > npc.y - 75 && p.y < npc.y + npc.h + 75;
    for (const ids of [['a1', 'a2'], Array.from({ length: 8 }, (_, i) => `b${i}`)]) {
      place(game, st, world, ids, to, null);
      const ps = ids.map((id) => st.positions[id]);
      expect(ps.some(near)).toBe(false);
      expect(apart(ps)).toBe(true);
    }
    // A secret one (not revealed) changes nothing: stepping around it would give it away on stream.
    npc.secret = true;
    place(game, st, world, ['c1', 'c2'], to, null);
    expect([st.positions.c1, st.positions.c2].map((p) => [p.x, p.y])).toEqual([
      [875, 660],
      [1045, 660],
    ]);
  });

  it('still arrives at a doorway’s arrival object, and stands clear of a No-go area where objects fill the screen', () => {
    const { game, world, st } = four();
    const to = at(world, '0,1');
    const screen = world.maps.flatMap((m) => m.screens).find((x) => x.id === to.screen)!;
    const door = { ...newShapeEl('rect'), x: 850, y: 480, w: 220, h: 220, role: { class: 'doorway' as const } };
    screen.slide.elements.push(door);
    place(game, st, world, ['a1', 'a2'], to, null, door.id);
    expect([st.positions.a1, st.positions.a2].map((p) => [p.x, p.y])).toEqual([
      [875, 590],
      [1045, 590],
    ]);
    // A picture with a class over the whole screen, lava in the middle: no spot is clear of the picture, so it's the
    // lava they keep clear of.
    screen.slide.elements.push({ ...newShapeEl('rect'), x: 0, y: 0, w: 1920, h: 1080, role: { class: 'interactable' as const } });
    screen.slide.elements.push({ ...newShapeEl('rect'), x: 700, y: 500, w: 520, h: 300, role: { class: 'blocker' as const } });
    place(game, st, world, ['b1', 'b2'], to, null);
    expect([st.positions.b1, st.positions.b2].every((p) => p.x < 700 - 75 || p.x > 1220 + 75 || p.y < 500 - 75 || p.y > 800 + 75)).toBe(true);
  });

  it('a column too long for the screen goes on in a second one, further in', () => {
    const { game, world, st } = four();
    const many = Array.from({ length: 6 }, (_, i) => `x${i}`);
    place(game, st, world, many, at(world, '0,1'), 'e');
    const ps = many.map((id) => st.positions[id]);
    expect(new Set(ps.map((p) => p.x)).size).toBe(2);
    expect(apart(ps)).toBe(true);
    expect(ps.every((p) => p.y >= standArea(game).top && p.y <= standArea(game).bottom)).toBe(true);
  });
});

describe('RPG: the viewers’ map of a big world', () => {
  it('shows the screens they know, with one cell around them', () => {
    const { world, game, session, round } = setup();
    const over = world.maps[0];
    over.screens = [];
    for (let r = 0; r < 20; r++) for (let c = 0; c < 20; c++) over.screens.push(newScreen(c, r, `${c},${r}`));
    over.cols = over.rows = 20;
    const st = ensureWorld(session, game, round)!;
    // Only the start (0,0) known.
    expect(mapCrop(objectSeen(session, world.id), st, over)).toEqual({ col: 0, row: 0, cols: 2, rows: 2 });
    putShown(session, screenHideable(world.id, st, over, over.screens[5 * 20 + 7]), true);
    expect(mapCrop(objectSeen(session, world.id), st, over)).toEqual({ col: 0, row: 0, cols: 9, rows: 7 });
    over.visibility = 'full';
    expect(mapCrop(objectSeen(session, world.id), st, over)).toEqual({ col: 0, row: 0, cols: 20, rows: 20 });
    over.visibility = 'hidden';
    expect(mapCrop(objectSeen(session, world.id), st, over)).toBeNull();
  });
});

describe('RPG: the viewers’ map is in the one record of what’s shown (merges spec round 2, §M.3)', () => {
  /** On the viewers' map: 'visited', 'discovered' (dimmed) or null. */
  const on = (session: Session, world: World, st: Parameters<typeof mapState>[1], name: string) => {
    const ref = at(world, name);
    const map = world.maps.find((m) => m.id === ref.map)!;
    return mapState(
      objectSeen(session, world.id),
      st,
      map,
      map.screens.find((s) => s.id === ref.screen)!,
    );
  };
  const hide = (session: Session, world: World, name: string, shown = false) => {
    const ref = at(world, name);
    const map = world.maps.find((m) => m.id === ref.map)!;
    putShown(
      session,
      screenHideable(
        world.id,
        session.worlds?.[world.id],
        map,
        map.screens.find((s) => s.id === ref.screen)!,
      ),
      shown,
    );
  };

  it('walking writes the record: onto a screen shows it (over a Hide), next to one only where the record says nothing', () => {
    const { game, session, round, world } = setup();
    const m = world.maps[0];
    m.revealNeighbors = true;
    const st = ensureWorld(session, game, round)!;
    // The start, and its neighbours B1, A2 and B2.
    expect(st.inReveals).toBe(true);
    expect(session.reveals).toMatchObject({ [`screen:${world.id}/${at(world, 'A1').screen}`]: true, [`screen:${world.id}/${at(world, 'B1').screen}`]: true });
    expect(['A1', 'B1', 'C1'].map((n) => on(session, world, st, n))).toEqual(['visited', 'discovered', null]);
    expect(st.knowledge).toEqual({ [at(world, 'A1').screen]: 'visited' });
    // The host hides C1 (not found yet) and B1: walking to B1 (next to C1) shows B1 again, not C1.
    hide(session, world, 'C1');
    hide(session, world, 'B1');
    expect(on(session, world, st, 'B1')).toBeNull();
    moveTo(game, st, world, at(world, 'B1'), { session });
    expect(['B1', 'C1'].map((n) => on(session, world, st, n))).toEqual(['visited', null]);
    // Onto it: shown.
    moveTo(game, st, world, at(world, 'C1'), { session });
    expect(on(session, world, st, 'C1')).toBe('visited');
  });

  it('a Full map’s Hide; a hidden map’s screens never show; a visited screen with no entry is on the map', () => {
    const { game, session, round, world } = setup();
    const m = world.maps[0];
    m.visibility = 'full';
    const st = ensureWorld(session, game, round)!;
    expect(on(session, world, st, 'C1')).toBe('discovered');
    hide(session, world, 'C1');
    expect(on(session, world, st, 'C1')).toBeNull();
    // Even a visited one.
    hide(session, world, 'A1');
    expect(on(session, world, st, 'A1')).toBeNull();
    // The shop map is hidden from viewers: standing on it, shown by the host, it never is.
    moveTo(game, st, world, at(world, 'Counter'), { session });
    hide(session, world, 'Counter', true);
    expect(on(session, world, st, 'Counter')).toBeNull();
    expect(mapVisible(objectSeen(session, world.id), st, world.maps[1])).toBe(false);
    // An older app's save: visited, with no entry (it deleted the record's screens).
    m.visibility = 'discovered';
    st.knowledge[at(world, 'B2').screen] = 'visited';
    expect(on(session, world, st, 'B2')).toBe('visited');
  });

  it('a Full map switched to “Only discovered” keeps the screens walked near; mapVisible and mapCrop follow the record', () => {
    const { game, session, round, world } = setup();
    const m = world.maps[0];
    m.visibility = 'full';
    m.revealNeighbors = true;
    const st = ensureWorld(session, game, round)!;
    const seen = objectSeen(session, world.id);
    m.visibility = 'discovered';
    expect(['A1', 'B1', 'C1'].map((n) => on(session, world, st, n))).toEqual(['visited', 'discovered', null]);
    expect(mapCrop(seen, st, m)).toEqual({ col: 0, row: 0, cols: 3, rows: 2 });
    // Every screen hidden: the map isn't shown at all.
    for (const s of m.screens) putShown(session, screenHideable(world.id, st, m, s), false);
    expect([mapVisible(objectSeen(session, world.id), st, m), mapCrop(objectSeen(session, world.id), st, m)]).toEqual([false, null]);
    hide(session, world, 'C1', true);
    expect(mapCrop(objectSeen(session, world.id), st, m)).toEqual({ col: 1, row: 0, cols: 2, rows: 2 });
  });
});

describe('🙈 Hidden in play on a screen: a numbered card, a blur, or gone', () => {
  it('the editor’s select writes secret for every hidden look (an older version hides it outright), a card keeps its words', () => {
    const el = { ...newShapeEl('rect'), name: 'Chest' };
    expect(hiddenInPlay(el)).toBe('');
    setHiddenInPlay(el, 'card');
    expect([el.secret, el.cover]).toEqual([true, { look: 'card' }]);
    el.cover!.label = 'Door 1';
    setHiddenInPlay(el, 'blur');
    expect([hiddenInPlay(el), el.cover]).toEqual(['blur', { look: 'blur', label: 'Door 1' }]);
    setHiddenInPlay(el, 'gone');
    expect([hiddenInPlay(el), el.secret, el.cover]).toEqual(['gone', true, undefined]);
    setHiddenInPlay(el, '');
    expect([el.secret, el.cover]).toEqual([undefined, undefined]);
  });

  it('viewers see a carded or blurred one as its look (numbered as made), never a gone one; shown, it’s itself', () => {
    const { game, session, world } = setup();
    const screen = world.maps[0].screens[0];
    const a = { ...newShapeEl('rect'), id: 'a', name: 'Chest', secret: true, cover: { look: 'card' as const } };
    const b = { ...newShapeEl('rect'), id: 'b', name: 'Idol', secret: true, cover: { look: 'card' as const } };
    const c = { ...newShapeEl('rect'), id: 'c', name: 'Fog', secret: true, cover: { look: 'blur' as const } };
    const d = { ...newShapeEl('rect'), id: 'd', name: 'Pit', secret: true };
    const npc = { ...newShapeEl('rect'), id: 'n', name: 'Ogre', secret: true, cover: { look: 'card' as const }, role: { class: 'spawn' as const } };
    screen.slide.elements.push(a, b, c, d, npc);
    const st = ensureWorld(session, game, game.rounds.find((r) => r.mode === 'rpg') as RpgRound)!;
    const seen = () => objectSeen(session, world.id);
    const looks = () => screenStage(st, screen, seen()).map((e) => [e.id, e.cover?.look ?? '', e.cover?.label ?? '', !!e.secret]);
    expect(looks()).toEqual([
      ['a', 'card', '1', false],
      ['b', 'card', '2', false],
      ['c', 'blur', '', false],
    ]);
    // Shown: itself, no cover; the other card keeps its number.
    putShown(session, { kind: 'object', world: world.id, el: a }, true);
    expect(looks()).toEqual([
      ['a', '', '', false],
      ['b', 'card', '2', false],
      ['c', 'blur', '', false],
    ]);
    // The host's copy: every one, faded, never with a cover; a card picture: only what viewers see as itself.
    expect(screenElements(st, screen, false, seen()).every((e) => !e.cover)).toBe(true);
    expect(screenElements(st, screen, true, seen()).map((e) => e.id)).toEqual(['a']);
  });

  it('a screen keeps a card or blur only on a hidden object, never 🏅 ranked, and gone is no cover', () => {
    const game = newGame();
    const world = newWorld('Land');
    world.maps[0].screens[0].slide.elements = [
      { ...newTextEl('a'), id: 'a', cover: { look: 'card' } },
      { ...newTextEl('b'), id: 'b', secret: true, cover: { look: 'blur', ranked: true } },
      { ...newTextEl('c'), id: 'c', secret: true, cover: { look: 'hidden' } },
    ];
    game.worlds = [world];
    const m = migrateGame(JSON.parse(JSON.stringify(game)));
    expect(m.worlds![0].maps[0].screens[0].slide.elements.map((e) => e.cover)).toEqual([undefined, { look: 'blur' }, undefined]);
  });
});

describe('a pile follows its token’s name (HOST-UX-SPEC 2.5)', () => {
  /** A world whose first screen holds piles of Coin: a picture named as it, a text pile "🪙 Coin", one named its own, one of another token; and a look with a copy of the first. */
  function piles() {
    const game = newGame();
    const coin = { ...newStatField('Coin'), id: 'coin', symbol: '🪙' } as StatField;
    const gem = { ...newStatField('Gem'), id: 'gem' } as StatField;
    game.statFields = [coin, gem];
    const world = newWorld('Land');
    game.worlds = [world];
    const sc = world.maps[0].screens[0] ?? newScreen(0, 0);
    if (!world.maps[0].screens.length) world.maps[0].screens.push(sc);
    const pile = (el: SlideElement, item: string, name: string, own = false): SlideElement => ({
      ...el,
      name,
      role: { class: 'item', item, qty: 1, ...(own ? { ownWords: true as const } : {}) },
    });
    const pic = pile(newImageEl('m'), 'coin', 'Coin');
    const words = pile({ ...newTextEl('🪙 Coin') }, 'coin', '🪙 Coin');
    const mine = pile(newImageEl('m'), 'coin', 'Lucky coin', true);
    const ownedSame = pile(newImageEl('m'), 'coin', 'Coin', true);
    const other = pile(newImageEl('m'), 'gem', 'Coin');
    const old = pile(newImageEl('m'), 'coin', 'A shiny thing');
    sc.slide.elements = [pic, words, mine, ownedSame, other, old];
    sc.variants = [{ id: 'v', name: 'Night', slide: { background: {}, elements: [{ ...pic, id: 'copy' }] } }];
    return { game, coin, pic, words, mine, ownedSame, other, old, copy: sc.variants[0].slide.elements[0] };
  }

  it('a rename renames the piles that say the old name, their words too, in every look; not one with a name of its own, another token’s, or one that says something else', () => {
    const p = piles();
    expect(pilesFollowing(p.game, p.coin).map((x) => x.el.id)).toEqual([p.pic.id, p.words.id, 'copy']);
    expect(renameToken(p.game, p.coin, 'Gold')).toBe(3);
    expect(p.coin.name).toBe('Gold');
    expect([p.pic.name, p.words.name, (p.words as TextEl).text, p.copy.name]).toEqual(['Gold', '🪙 Gold', '🪙 Gold', 'Gold']);
    expect([p.mine.name, p.ownedSame.name, p.other.name, p.old.name]).toEqual(['Lucky coin', 'Coin', 'Coin', 'A shiny thing']);
  });

  it('keystroke by keystroke, from what said the name as the typing began (through an empty name too)', () => {
    const p = piles();
    const follow = pilesFollowing(p.game, p.coin);
    for (const typed of ['Coi', '', 'G', 'Gold']) {
      p.coin.name = typed;
      followTo(follow, typed);
    }
    expect([p.pic.name, (p.words as TextEl).text]).toEqual(['Gold', '🪙 Gold']);
    expect(renameWords('Coin', 'Gold', 2)).toBe('Rename token “Coin” to “Gold” (2 piles follow)');
    expect(renameWords('Coin', 'Gold', 1)).toBe('Rename token “Coin” to “Gold” (1 pile follows)');
  });

  it('an older save (no ownWords): a pile named as its token follows in any case, any other keeps its words', () => {
    const p = piles();
    p.pic.name = 'COIN';
    expect(renameToken(p.game, p.coin, 'Gold')).toBe(3);
    expect([p.pic.name, p.old.name]).toEqual(['Gold', 'A shiny thing']);
  });

  it('a pile’s Name typed is its own; emptied, it follows again; not on a thing that isn’t a pile', () => {
    const p = piles();
    setPileName(p.pic, 'Treasure');
    expect(p.pic.role?.ownWords).toBe(true);
    setPileName(p.pic, '  ');
    expect(p.pic.role?.ownWords).toBeUndefined();
    const npc = { ...newTextEl('🧙'), role: { class: 'npc' as const } };
    setPileName(npc, 'Old Man');
    expect([npc.name, 'ownWords' in npc.role]).toEqual(['Old Man', false]);
  });

  it('a text pile’s words typed are its own; emptied (with no Name of its own), it follows again; text alone on a thing that isn’t a pile', () => {
    const p = piles();
    setPileWords(p.words, '💰 Coin');
    expect([(p.words as TextEl).text, p.words.role?.ownWords]).toEqual(['💰 Coin', true]);
    expect(renameToken(p.game, p.coin, 'Gold')).toBe(2);
    expect([p.words.name, (p.words as TextEl).text]).toEqual(['🪙 Coin', '💰 Coin']);
    setPileWords(p.words, '');
    expect(p.words.role?.ownWords).toBe(true);
    p.words.name = '';
    setPileWords(p.words, ' ');
    expect(p.words.role?.ownWords).toBeUndefined();
    const sign = newTextEl('Shop');
    setPileWords(sign, 'Inn');
    expect([sign.text, sign.role]).toEqual(['Inn', undefined]);
  });

  it('a pile the app wrote with a count ("2 🧪 Potion", "📦 2 🧪 Potion": ⬇ Drop, 💾 Keep) follows, the count kept; letters before the name still stop it', () => {
    const p = piles();
    const potion = { ...newStatField('Potion'), id: 'potion', symbol: '🧪' } as StatField;
    p.game.statFields!.push(potion);
    const sc = p.game.worlds![0].maps[0].screens[0];
    const kept = { ...pileElement(potion, 2), role: { class: 'item' as const, item: 'potion', qty: 2 } };
    const bare = { ...newImageEl('m'), name: '3 Potion', role: { class: 'item' as const, item: 'potion', qty: 3 } };
    const not = ['2x Potion', 'A 2 Potion', 'Big Potion'].map((name) => ({
      ...newImageEl('m'),
      name,
      role: { class: 'item' as const, item: 'potion', qty: 1 },
    }));
    sc.slide.elements.push(kept, bare, ...not);
    expect([kept.name, (kept as TextEl).text]).toEqual(['2 🧪 Potion', '📦 2 🧪 Potion']);
    expect(renameToken(p.game, potion, 'Elixir')).toBe(2);
    expect([kept.name, (kept as TextEl).text, bare.name]).toEqual(['2 🧪 Elixir', '📦 2 🧪 Elixir', '3 Elixir']);
    expect(not.map((e) => e.name)).toEqual(['2x Potion', 'A 2 Potion', 'Big Potion']);
  });

  it('ownWords is read back as saved: only true is kept', () => {
    const p = piles();
    (p.mine.role as unknown as Record<string, unknown>).ownWords = 'yes';
    const m = migrateGame(JSON.parse(JSON.stringify(p.game)));
    const els = m.worlds![0].maps[0].screens[0].slide.elements;
    expect(els.map((e) => e.role?.ownWords)).toEqual([undefined, undefined, undefined, true, undefined, undefined]);
  });
});
