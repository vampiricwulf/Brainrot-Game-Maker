import { objectSeen, type Hideable } from '../../lib/hidden';
import { hideAllAgain, hereRow, showAll, showNext } from '../host/stageops';
import { describe, expect, it, vi } from 'vitest';
import { announce } from '../../lib/announce';
import {
  GAME_OWNER,
  newGame,
  newImageEl,
  newRound,
  newShapeEl,
  textSlide,
  type Action,
  type Game,
  type Session,
  type SlideElement,
  type StatField,
  type WorldState,
} from '../../lib/model';
import { addScreenBeside, ensureWorld, mapState, newRpgRound, splitParty } from '../../lib/rpg';
import { prizeShow } from '../../lib/prizes.fixtures';
import { backToBoard, goToRound, newSession, removePlayer, score } from '../../lib/session';
import { changeTonight, liveGame, makeUpToken } from '../../lib/tokens';
import { draftOf, tokenDraft } from '../../lib/newtoken';
import { HOST_VIEWER as HOST_VIEWER_, panelViewer } from '../../lib/visibility';
import { newStatField, redoAction, setShown, setStat, statNumber, undoAction } from '../../lib/toolset';
import {
  addLive,
  hiddenObjectsHere,
  objectRowLabel,
  onObjectsLine,
  avatarRange,
  bankGive,
  bankMake,
  newNameRefused,
  bumpStat,
  counterChips,
  convertNow,
  counterHeading,
  setStatNow,
  avatarSpot,
  bigObject,
  centredOn,
  droppedObject,
  dropHere,
  everythingOn,
  fillsScreen,
  giveTo,
  groupDelta,
  hiddenNames,
  joinPartyNow,
  liveText,
  moveChoices,
  moveGroup,
  moveObject,
  nameSecret,
  objectActs,
  objectMenu,
  objectRange,
  objectSay,
  partyOn,
  pickUp,
  pileAmount,
  regroupAll,
  removeObject,
  selectionCount,
  selectionWords,
  sendPartiesOn,
  sendPlayers,
  revealAsk,
  setObjectShown,
  showNow,
  showItems,
  shortList,
  tokenLines,
  tokenMenu,
  tokenQuestion,
  type TokenAskReq,
  type TokenMenuCtx,
  splitOff,
  START_FIRST,
  MAP_HIDDEN,
  screenShownItem,
  setScreenShown,
  staysWords,
  stepParty,
  talkTitle,
  wayOffEdge,
} from './hostops';
import { newLive } from '../../lib/live';
import { app } from '../../lib/app.svelte';
import type { MenuEntry } from '../../lib/menustate.svelte';
import { stepText } from '../../lib/toolset';
import { PANEL_VIEWER, STAGE_VIEWER } from '../../lib/visibility';
import { scoreWaits } from '../host/offered.svelte';
import { objectToken, thingToken } from '../host/tokenfly';
import { bank, closeBank } from '../host/bankbox.svelte';
import { clone } from '../../lib/ops';

// (What screen readers are told.)
vi.mock('../../lib/announce', async (real) => ({ ...(await real<typeof import('../../lib/announce')>()), announce: vi.fn() }));

/** An RPG round with three players standing on its start screen. */
function setup(): { game: Game; session: Session; st: WorldState } {
  const game = newGame();
  game.players = ['Ann', 'Bob', 'Cat'].map((name, i) => ({ id: `p${i}`, name, color: '#e6194b' }));
  const round = newRpgRound(game);
  game.rounds = [round];
  const session = newSession(game);
  goToRound(session, game, 0);
  // Started (past its title card).
  session.intro = null;
  const st = ensureWorld(session, game, round)!;
  return { game, session, st };
}

/** The record without the screens on the viewers' map (the start screen is there from the round's start). */
const shownBesidesScreens = (session: Session) => Object.fromEntries(Object.entries(session.reveals ?? {}).filter(([k]) => !k.startsWith('screen:')));
/** The avatars' boxes (token and nameplate) on a screen. */
const avatars = (st: WorldState) => Object.values(st.positions).map((p) => ({ x: p.x - 60, y: p.y - 60, w: 120, h: 150 }));
const covers = (el: SlideElement, b: { x: number; y: number; w: number; h: number }) =>
  el.x < b.x + b.w && b.x < el.x + el.w && el.y < b.y + b.h && b.y < el.y + el.h;

/** A New token box's draft for a bare name (the Bank's ＋ New token…). */
const nb = (name: string) => ({ ...tokenDraft(), name });

describe('improvising on the RPG stage', () => {
  it('puts typed text where no avatar stands', () => {
    const { game, session, st } = setup();
    const text = liveText(game, session, 'Toll situation');
    expect(avatars(st).some((b) => covers(text, b))).toBe(false);
    // The party near the top: the text goes lower down.
    for (const p of Object.values(st.positions)) p.y = 150;
    const low = liveText(game, session, 'Toll situation');
    expect(low.y).toBeGreaterThan(text.y);
    expect(avatars(st).some((b) => covers(low, b))).toBe(false);
  });

  it('drops a token next to the player, clear of everyone’s avatar', () => {
    const { game, session, st } = setup();
    const bob = st.positions.p1;
    const sword = { ...newStatField('Sword of a Thousand Truths'), audience: 'sheet' as const };
    const el = droppedObject(game, session, sword, 1, st, bob);
    expect(avatars(st).some((b) => covers(el, b))).toBe(false);
    expect(Math.abs(el.x + el.w / 2 - bob.x)).toBeLessThan(10);
    // Standing in a column (they came in from the side): not onto the player below either.
    Object.values(st.positions).forEach((p, i) => Object.assign(p, { x: 150, y: 370 + i * 170 }));
    const side = droppedObject(game, session, { ...sword, name: 'Rock' }, 1, st, st.positions.p1);
    expect(avatars(st).some((b) => covers(side, b))).toBe(false);
    expect(side.x + side.w <= 1920 && side.y + side.h <= 1080 && side.x >= 0).toBe(true);
  });

  it('keeps what is put where the host clicked on the stage, on the screen clicked (split view has several)', () => {
    const { game, session, st } = setup();
    expect(centredOn({ x: 960, y: 540 }, 1200, 200)).toEqual({ x: 360, y: 440 });
    expect(centredOn({ x: 154, y: 1060 }, 1200, 200)).toEqual({ x: 0, y: 880 });
    const map = game.worlds![0].maps[0];
    const beach = addScreenBeside(map, map.screens[0], 'e', 'Beach')!;
    const text = liveText(game, session, 'Beware of the goose');
    expect(addLive(game, session, text, 'Text', { map: map.id, screen: beach.id })).toBe(true);
    expect(st.added[beach.id]).toEqual([text]);
    // By default: the screen the audience follows.
    const other = liveText(game, session, 'Hello');
    addLive(game, session, other, 'Text');
    expect(st.added[map.screens[0].id]).toEqual([other]);
  });
});

/** The setup plus a screen to the east of the start screen ("Beach"). */
function withBeach() {
  const s = setup();
  const map = s.game.worlds![0].maps[0];
  const beach = addScreenBeside(map, map.screens[0], 'e', 'Beach')!;
  return { ...s, map, start: { map: map.id, screen: map.screens[0].id }, beach: { map: map.id, screen: beach.id } };
}

describe('dragging avatars on the RPG stage', () => {
  it('keeps a dropped avatar wholly on its screen, and clear of the stats strip', () => {
    expect(avatarSpot(960, 540)).toEqual({ x: 960, y: 540 });
    expect(avatarSpot(1920, -40)).toEqual({ x: 1845, y: 75 });
    // The strip along the bottom from y 930; along the top down to 150.
    expect(avatarSpot(400, 1000, 0, 930)).toEqual({ x: 400, y: 855 });
    expect(avatarSpot(400, 100, 150)).toEqual({ x: 400, y: 225 });
  });

  it('walks one off an edge only where the screen has a way out that side', () => {
    const { game, start, beach } = withBeach();
    const world = game.worlds![0];
    expect(wayOffEdge(world, start, 1990, 500)).toEqual({ to: beach, via: 'e' });
    // Nothing to the west or south, and still on the screen: no way.
    expect(wayOffEdge(world, start, -30, 500)).toBeNull();
    expect(wayOffEdge(world, start, 900, 1200)).toBeNull();
    expect(wayOffEdge(world, start, 1900, 500)).toBeNull();
    // A side sent somewhere else (a warp) goes there, without a side to come in from.
    world.maps[0].screens[0].exits = { s: { kind: 'warp', to: beach } };
    expect(wayOffEdge(world, start, 900, 1200)).toEqual({ to: beach, via: null });
  });

  it('sends players to another screen as one step (side by side where dropped), and undo brings them back', () => {
    const { game, session, st, beach, start } = withBeach();
    expect(sendPlayers(game, session, ['p0', 'p1'], beach, { at: { x: 900, y: 500 } })).toBe('Ann & Bob → Beach');
    expect([st.positions.p0.screen, st.positions.p1.screen, st.positions.p2.screen]).toEqual([beach.screen, beach.screen, start.screen]);
    expect([st.positions.p0.x, st.positions.p1.x, st.positions.p0.y]).toEqual([815, 985, 500]);
    // They're a party of their own, and viewers follow them.
    expect(st.parties.map((p) => p.members)).toEqual([['p2'], ['p0', 'p1']]);
    expect(st.active).toBe(st.parties[1].id);
    expect(session.actionLog?.at(-1)?.text).toBe('Ann & Bob → Beach');
    undoAction(session, game);
    expect(Object.values(session.worlds!)[0].positions.p0.screen).toBe(start.screen);
  });

  it('joins players to a party (where it stands), and finds the party on a screen', () => {
    const { game, session, st, beach } = withBeach();
    sendPlayers(game, session, ['p0'], beach);
    const [rest, ann] = st.parties;
    expect(partyOn(st, beach.screen)).toBe(ann);
    st.active = rest.id;
    expect(partyOn(st, beach.screen)).toBe(ann);
    expect(joinPartyNow(game, session, ['p1'], ann.id)).toBe('Bob joins Party 2');
    expect(st.positions.p1.screen).toBe(beach.screen);
    expect(joinPartyNow(game, session, ['p0'], ann.id)).toBeNull();
    // Regrouping with a party gathers everyone where it is.
    regroupAll(game, session, ann.id);
    expect(Object.values(st.positions).every((p) => p.screen === beach.screen)).toBe(true);
    expect(session.actionLog?.at(-1)?.text).toBe('Regroup with Party 2');
    // Screen readers hear where everyone is now.
    expect(announce).toHaveBeenLastCalledWith('Everyone is together in Beach');
  });

  it('says which party moved once there are several', () => {
    const { game, session, map } = withBeach();
    expect(stepParty(game, session, 'e')).toBeNull();
    expect(session.actionLog?.at(-1)?.text).toBe('Party east');
    // Screen readers hear where the party is now (it's on the stage, not in the status line).
    expect(announce).toHaveBeenLastCalledWith('Party moved to Beach');
    splitOff(game, session, ['p2']);
    expect(stepParty(game, session, 'w')).toBeNull();
    expect(session.actionLog?.at(-1)?.text).toBe('Party 2 west');
    expect(announce).toHaveBeenLastCalledWith(`Party 2 moved to ${map.screens[0].name}`);
    // No way that side: it says why instead (a toast), and nothing is heard as a move.
    vi.mocked(announce).mockClear();
    expect(stepParty(game, session, 'n')).toBeTruthy();
    expect(announce).not.toHaveBeenCalled();
  });

  it('moves every party on a map screen whose dots are dragged, not only one', () => {
    const { game, session, st, start, beach } = withBeach();
    // Cat walks to the Beach, then Bob on his own (a step doesn't merge parties): two parties there.
    splitOff(game, session, ['p2']);
    stepParty(game, session, 'e');
    splitOff(game, session, ['p1']);
    stepParty(game, session, 'e');
    expect(st.parties.filter((p) => p.members.every((m) => st.positions[m].screen === beach.screen))).toHaveLength(2);
    expect(sendPartiesOn(game, session, beach, start)).toMatch(/^Cat & Bob → /);
    expect(Object.values(st.positions).every((p) => p.screen === start.screen)).toBe(true);
    // One party: it goes by its name, as before.
    splitOff(game, session, ['p0']);
    stepParty(game, session, 'e');
    expect(sendPartiesOn(game, session, beach, start)).toBe(`Party 2 → ${game.worlds![0].maps[0].screens[0].name}`);
  });

  it('leaves a party whose avatars are all hidden where it is (it had no dot to drag)', () => {
    const { game, session, st, start, beach } = withBeach();
    // Cat walks to the Beach and hides; then Ann & Bob walk there too.
    splitOff(game, session, ['p2']);
    stepParty(game, session, 'e');
    st.positions.p2.hidden = true;
    const ab = st.parties.find((p) => p.members.includes('p0'))!;
    st.active = ab.id;
    stepParty(game, session, 'e');
    expect(Object.values(st.positions).every((p) => p.screen === beach.screen)).toBe(true);
    expect(sendPartiesOn(game, session, beach, start)).toMatch(new RegExp(`^${ab.name} → `));
    expect([st.positions.p0.screen, st.positions.p1.screen, st.positions.p2.screen]).toEqual([start.screen, start.screen, beach.screen]);
    // A party with a dot goes whole, a hidden member too.
    st.positions.p1.hidden = true;
    sendPartiesOn(game, session, start, beach);
    expect([st.positions.p0.screen, st.positions.p1.screen]).toEqual([beach.screen, beach.screen]);
  });

  it('doesn’t step under the round’s title card (nobody would see it)', () => {
    const { game, session, st, start, beach } = withBeach();
    session.intro = { stage: 'title', revealed: 0 };
    expect(stepParty(game, session, 'e')).toBe(START_FIRST);
    expect(sendPartiesOn(game, session, start, beach)).toBe(START_FIRST);
    expect(st.positions.p0.screen).toBe(start.screen);
    expect(session.actionLog ?? []).toHaveLength(0);
  });

  it('offers a map screen to the followed party, the selected, each other party and everyone', () => {
    const { session, st } = withBeach();
    splitParty(st, ['p2']);
    const moves: (string | undefined)[] = [];
    const items = moveChoices(session, st, ['p0'], (players, label) => moves.push(label ?? players?.join()));
    expect(items.map((i) => ('label' in i ? i.label : ''))).toEqual(['📍 Move Party 2 here', 'Only the selected (1)', '📍 Move Party 1 here', 'Everyone here']);
    for (const i of items) if ('onclick' in i) i.onclick();
    expect(moves).toEqual([undefined, '1 selected', 'Party 1', 'Everyone']);
  });
});

describe('objects and token piles on the RPG stage', () => {
  /** A Potion lying on the start screen, and a pile of 5 gold. */
  function withLoot() {
    const s = setup();
    const screen = s.game.worlds![0].maps[0].screens[0];
    s.game.statFields = [
      { ...newStatField('Gold'), id: 'gold', min: 0 },
      { ...newStatField('Potion'), id: 'potion', min: 0, audience: 'sheet', spendCost: 1 },
    ];
    const potion = { ...newShapeEl('rect'), name: 'Potion', role: { class: 'item' as const, item: 'potion', qty: 1 } };
    const gold = { ...newShapeEl('rect'), name: 'Gold', role: { class: 'item' as const, item: 'gold', qty: 5 } };
    screen.slide.elements.push(potion, gold);
    const f = Object.fromEntries(s.game.statFields.map((x) => [x.id, x]));
    const held = (p: string, id: string) => statNumber(s.game, s.session, p, f[id]);
    return { ...s, potion, gold, f, held };
  }

  it('removes an object as one step (its menu, the Delete key), and says how to bring it back', () => {
    const { game, session, st, potion } = withLoot();
    const said: string[] = [];
    const items = objectMenu(game, session, potion.id, { open: () => said.push('open'), removed: (t) => said.push(t) });
    expect(items.map((i) => ('label' in i ? i.label : 'heading' in i ? i.heading : '—'))).toEqual([
      'Potion',
      '🗂 Open its card',
      '—',
      '🙈 Hide from viewers',
      '—',
      '🗑 Remove',
    ]);
    for (const i of items) if ('onclick' in i) i.onclick();
    expect(said).toEqual(['open', 'Removed Potion · Ctrl+Z brings it back']);
    expect(st.objects[potion.id]).toEqual({ taken: true });
    expect(shownBesidesScreens(session)).toEqual({ [`object:${game.worlds![0].id}/${potion.id}`]: false });
    undoAction(session, game);
    expect(Object.values(session.worlds!)[0].objects[potion.id]).toBeUndefined();
    expect(shownBesidesScreens(session)).toEqual({ [`object:${game.worlds![0].id}/${potion.id}`]: false });
    expect(removeObject(game, session, 'nothing')).toBeNull();
  });

  /** A menu's lines, as the host reads them ("—" for a line between groups). */
  const lines = (items: MenuEntry[]) => items.map((i) => ('label' in i ? i.label : 'heading' in i ? i.heading : '—'));

  it('💠 Make it a token… on an object viewers see (HOST-UX-SPEC 2.6): its name, its picture; made, it leaves the map in that step', () => {
    const { game, session, st } = withLoot();
    const screen = game.worlds![0].maps[0].screens[0];
    game.media.push({ id: 'm_statue', name: 'statue.png', mime: 'image/png', size: 1, kind: 'image' });
    const statue = { ...newImageEl('m_statue'), name: 'Golden statue' };
    screen.slide.elements.push(statue);
    const line = objectToken(game, session, newLive(), [], statue.id);
    expect(line).toMatchObject({ label: '💠 Make it a token…', hint: 'A new token with this as its look, given to who you pick' });
    expect(lines(objectMenu(game, session, statue.id, { open: () => {}, removed: () => {}, make: line }))).toContain('💠 Make it a token…');
    line!.onclick();
    const asked = bank.for!;
    expect(asked.to).toEqual([]);
    expect(asked.make!.draft).toMatchObject({ name: 'Golden statue', look: 'picture', icon: 'm_statue', unique: true });
    expect(asked.make!.from!.words).toBe('from a picture on the stage');
    expect(bankMake(game, session, asked.make!.draft, ['p0'], { viewer: HOST_VIEWER_, oneWindow: false }, asked.make!.from)).toEqual({
      say: `${session.players[0].name} gets Golden statue (new, from a picture on the stage)`,
    });
    expect(st.objects[statue.id]?.taken).toBe(true);
    undoAction(session, game);
    expect(Object.values(session.worlds!)[0].objects[statue.id]?.taken).toBeUndefined();
    closeBank();
    // Named as a token the game has ("Use Gold"): Ann gets Gold, and the object leaves the map in that step all the same.
    const coin = { ...newImageEl('m_statue'), name: 'Gold coin' };
    screen.slide.elements.push(coin);
    objectToken(game, session, newLive(), [], coin.id)!.onclick();
    const from = bank.for!.make!.from;
    const steps = session.actionLog?.length ?? 0;
    expect(bankMake(game, session, { ...bank.for!.make!.draft, name: 'gold' }, ['p0'], { viewer: HOST_VIEWER_, oneWindow: false }, from)).toEqual({
      say: `“Gold” is a token already: ${session.players[0].name} gets it`,
    });
    const world = () => Object.values(session.worlds!)[0];
    expect([world().objects[coin.id]?.taken, statNumber(game, session, 'p0', game.statFields![0]), session.actionLog!.length - steps]).toEqual([true, 1, 1]);
    expect(session.madeFrom?.gold).toBeUndefined();
    undoAction(session, game);
    expect([world().objects[coin.id]?.taken, statNumber(game, session, 'p0', game.statFields![0])]).toEqual([undefined, 0]);
    closeBank();
    // Hidden from viewers, or a shape: no line.
    statue.secret = true;
    expect(objectToken(game, session, newLive(), [], statue.id)).toBeNull();
    expect(objectToken(game, session, newLive(), [], withLoot().potion.id)).toBeNull();
  });

  it('💠 Make it a token… on a picture with no name or class viewers see: made, it stays on the map, as scenery', () => {
    const { game, session, st } = withLoot();
    const screen = game.worlds![0].maps[0].screens[0];
    game.media.push({ id: 'm_tree', name: 'tree.png', mime: 'image/png', size: 1, kind: 'image' });
    const tree = newImageEl('m_tree');
    screen.slide.elements.push(tree);
    const line = thingToken(game, session, newLive(), [], tree.id);
    expect(line).toMatchObject({ label: '💠 Make it a token…' });
    line!.onclick();
    const asked = bank.for!;
    expect(asked.make!.draft).toMatchObject({ name: '', look: 'picture', icon: 'm_tree', unique: true });
    expect(bankMake(game, session, { ...asked.make!.draft, name: 'Tree' }, ['p0'], { viewer: HOST_VIEWER_, oneWindow: false }, asked.make!.from)).toEqual({
      say: `${session.players[0].name} gets Tree (new, from a picture on the stage)`,
    });
    expect(st.objects[tree.id]?.taken).toBeUndefined();
    expect(session.madeFrom).toBeUndefined();
    closeBank();
    // A named object is objectToken's (it leaves the map); a hidden picture has no line.
    const statue = { ...newImageEl('m_tree'), name: 'Golden statue' };
    screen.slide.elements.push(statue);
    expect(thingToken(game, session, newLive(), [], statue.id)).toBeNull();
    expect(objectToken(game, session, newLive(), [], statue.id)).not.toBeNull();
    tree.secret = true;
    expect(thingToken(game, session, newLive(), [], tree.id)).toBeNull();
  });

  it('lists its card’s buttons first in its menu, in the card’s words and order, then its card, ✎ Edit, Hide and Remove', () => {
    const { game, session, st, potion } = withLoot();
    const run = { live: newLive(), selected: [] };
    expect(objectActs(game, session, potion.id, run, null).map((a) => a.label)).toEqual(['✋ Ann picks up Potion']);
    const closed: string[] = [];
    const items = objectMenu(game, session, potion.id, {
      run,
      open: () => closed.push('open'),
      edit: () => closed.push('edit'),
      closed: () => closed.push('closed'),
      removed: () => {},
    });
    expect(lines(items)).toEqual(['Potion', '✋ Ann picks up Potion', '—', '🗂 Open its card', '✎ Edit', '—', '🙈 Hide from viewers', '—', '🗑 Remove']);
    // (The Delete key takes off only the object whose card is open: its key shows then, not from the stage or list.)
    expect(items.at(-1)).toMatchObject({ danger: true });
    expect(items.at(-1)).not.toHaveProperty('keys');
    const fromCard = objectMenu(game, session, potion.id, { run, open: () => {}, removed: () => {}, cardOpen: true });
    expect(fromCard.at(-1)).toMatchObject({ label: '🗑 Remove', keys: 'Delete', danger: true });
    // Pressed from the menu: as from its card (she picks it up, and its card closes).
    (items[1] as { onclick: () => void }).onclick();
    expect(statNumber(game, session, 'p0', game.statFields![1])).toBe(1);
    expect([st.objects[potion.id]?.taken, closed]).toEqual([true, ['closed']]);
    // Bob selected: it's his.
    expect(objectActs(game, session, potion.id, { ...run, selected: ['p1'] }, ['p1'])[0].label).toBe('✋ Bob picks up Potion');
  });

  it('one window: the pile’s picker never skips someone full of a 🔒 token (the name would say so); two windows still does', () => {
    const { game, session, potion, f } = withLoot();
    Object.assign(f.potion, { audience: 'hidden', max: 1 });
    setStat(session, 'p0', f.potion, 1);
    const run = { live: newLive(), selected: [] };
    expect(objectActs(game, session, potion.id, run, null, true)[0].label).toBe('✋ Ann picks up a token');
    expect(objectActs(game, session, potion.id, run, null)[0].label).toBe('✋ Bob picks up Potion');
  });

  it('a character’s buttons: 💬 Talk, 🛒 Shop and its actions, ▶ Run all; one that needs someone with nobody here opens its card', () => {
    const { game, session, st } = setup();
    const screen = game.worlds![0].maps[0].screens[0];
    game.statFields = [{ ...newStatField('HP'), id: 'hp' }];
    game.shops = [{ id: 'shop1', name: 'Shop 1', currency: 'gold', stock: [] }];
    const cat: SlideElement = {
      ...newShapeEl('rect'),
      name: 'Old Man',
      role: {
        class: 'npc',
        actions: [
          { id: 't', do: 'popup', slide: textSlide('Hello'), talk: true },
          { id: 'b', do: 'shop', shop: 'shop1' },
          { id: 'h', do: 'stat', field: 'hp', op: 'add', amount: -1, who: 'ask' },
          { id: 's', do: 'score', amount: 500, who: 'ask' },
        ],
      },
    };
    screen.slide.elements.push(cat);
    const live = newLive();
    // (Nobody picked or selected, no turns: its "Host picks who" buttons ask, HOST-UX-SPEC 4.3; picked on the card, for them.)
    expect(objectActs(game, session, cat.id, { live, selected: [] }, null).map((a) => [a.label, a.asks])).toEqual([
      ['💬 Talk', undefined],
      ['🛒 Shop', undefined],
      ['HP −1 → ?', 'who'],
      ['+$500 → ?', 'who'],
      ['▶ Run all', 'who'],
    ]);
    const acts = objectActs(game, session, cat.id, { live, selected: [] }, ['p0', 'p1', 'p2']);
    // (Past two names, the label keeps two and a count; who has them all, for its tooltip: only on those.)
    expect(acts.map((a) => a.label)).toEqual(['💬 Talk', '🛒 Shop', 'HP −1 → Ann, Bob +1', '+$500 → Ann, Bob +1', '▶ Run all']);
    expect(acts.map((a) => a.who)).toEqual([undefined, undefined, 'Ann, Bob & Cat', 'Ann, Bob & Cat', undefined]);
    expect(acts.some((a) => a.asks)).toBe(false);
    const two = objectActs(game, session, cat.id, { live, selected: [] }, ['p0', 'p1']);
    expect(two.map((a) => [a.label, a.who])[2]).toEqual(['HP −1 → Ann, Bob', undefined]);
    // The object's menu: the line's hint ends with every name.
    const many = objectMenu(game, session, cat.id, { run: { live, selected: ['p0', 'p1', 'p2'] }, open: () => {}, removed: () => {} });
    expect((many.find((i) => 'label' in i && i.label === 'HP −1 → Ann, Bob +1') as { hint?: string }).hint).toBe('For Ann, Bob & Cat');
    // Pressed, they say what they did, as any button does (in one window a secret one's are “A hidden object: …”).
    expect(acts[0].run().text).toBe('Old Man: 💬 Talk');
    expect(live.overlay).toMatchObject({ kind: 'popup', title: 'Old Man', from: { el: cat.id } });
    acts[1].run();
    expect(live.overlay).toMatchObject({ kind: 'shop', shopId: 'shop1', buyer: 'p0' });
    // ▶ Run all: only HP −1 and +$500, as one step whose words leave out Talk and Shop.
    live.overlay = null;
    const steps = session.actionLog?.length ?? 0;
    const all = acts.at(-1)!;
    expect(all.title).toBe('Every button above but 💬 Talk and 🛒 Shop, in order');
    all.run();
    expect(live.overlay).toBeNull();
    expect(session.actionLog).toHaveLength(steps + 1);
    expect(stepText(session.actionLog!.at(-1)!, false)).toBe('Old Man: HP −1, +$500');
    // Everyone gone from its screen and nobody picked: its actions ask who first (the menu opens its card).
    for (const p of Object.values(st.positions)) p.screen = 'elsewhere';
    const away = objectActs(game, session, cat.id, { live, selected: [] }, null);
    expect(away.filter((a) => a.asks === 'who').map((a) => a.label)).toEqual(['HP −1 → ?', '+$500 → ?', '▶ Run all']);
    const opened: string[] = [];
    const menu = objectMenu(game, session, cat.id, { run: { live, selected: [] }, open: () => opened.push('card'), removed: () => {} });
    (menu.find((i) => 'label' in i && i.label === 'HP −1 → ?') as { onclick: () => void }).onclick();
    expect(opened).toEqual(['card']);
  });

  it('in one window, a character’s button that gives a 🔒 token says “a token”: its label, its step and what the host is told', () => {
    const { game, session } = setup();
    const screen = game.worlds![0].maps[0].screens[0];
    game.statFields = [{ ...newStatField('Cursed ring'), id: 'ring', min: 0, audience: 'hidden' }];
    const npc = {
      ...newShapeEl('rect'),
      name: 'Witch',
      role: { class: 'npc' as const, actions: [{ id: 'g', do: 'stat' as const, field: 'ring', op: 'add' as const, amount: 1, who: 'ask' as const }] },
    };
    screen.slide.elements.push(npc);
    const run = { live: newLive(), selected: [] };
    const [give] = objectActs(game, session, npc.id, run, ['p0'], true);
    expect(give.label).not.toMatch(/Cursed/);
    expect(give.run().text).not.toMatch(/Cursed/);
    expect(session.actionLog?.at(-1)?.quiet).not.toMatch(/Cursed/);
    expect(session.actionLog?.at(-1)?.text).toMatch(/Cursed ring/);
    expect(statNumber(game, session, 'p0', game.statFields[0])).toBe(1);
  });

  it('a “Host picks who” button that gives a one of a kind asks who first while several would get it (HOST-UX-SPEC 1.10)', () => {
    const { game, session } = setup();
    const screen = game.worlds![0].maps[0].screens[0];
    const crown: StatField = { ...newStatField('Crown'), id: 'crown', min: 0, max: 1, unique: true, audience: 'sheet' };
    game.statFields = [crown, { ...newStatField('HP'), id: 'hp' }];
    const chest = {
      ...newShapeEl('rect'),
      name: 'Chest',
      role: {
        class: 'interactable' as const,
        actions: [
          { id: 'c', do: 'stat' as const, field: 'crown', op: 'add' as const, amount: 1, who: 'ask' as const },
          { id: 'h', do: 'stat' as const, field: 'hp', op: 'add' as const, amount: 1, who: 'ask' as const },
        ],
      },
    };
    screen.slide.elements.push(chest);
    const run = { live: newLive(), selected: [] };
    // Nobody picked: it asks who (its menu opens the card), gives nobody anything; ▶ Run all too.
    const acts = objectActs(game, session, chest.id, run, null);
    expect(acts.map((a) => [a.label, a.asks])).toEqual([
      ['Crown +1 → ?', 'who'],
      ['HP +1 → ?', 'who'],
      ['▶ Run all', 'who'],
    ]);
    const steps = session.actionLog?.length ?? 0;
    expect([acts[0].run().text, acts[2].run().text]).toEqual(['Pick who it’s for first', 'Pick who it’s for first']);
    // Everyone here picked on the card (its Everyone here): several would get it, so it asks which one.
    expect(objectActs(game, session, chest.id, run, ['p0', 'p1', 'p2'])[0].run().text).toBe('Pick who gets Crown first');
    expect(session.actionLog?.length ?? 0).toBe(steps);
    // One picked on its card: it runs for them.
    const [one] = objectActs(game, session, chest.id, run, ['p0']);
    expect(one.asks).toBeUndefined();
    one.run();
    expect(game.players.map((p) => statNumber(game, session, p.id, crown))).toEqual([1, 0, 0]);
    // For the selected players: picked on the card as one of them, it runs for that one.
    setStat(session, 'p0', crown, 0);
    chest.role.actions[0] = { ...chest.role.actions[0], who: 'selected' as never };
    const sel = { ...run, selected: ['p0', 'p1'] };
    expect(objectActs(game, session, chest.id, sel, ['p0', 'p1'])[0].run().text).toBe('Pick who gets Crown first');
    objectActs(game, session, chest.id, sel, ['p1'])[0].run();
    expect(game.players.map((p) => statNumber(game, session, p.id, crown))).toEqual([0, 1, 0]);
    // One window, a 🔒 Crown: never named.
    setStat(session, 'p1', crown, 0);
    crown.audience = 'hidden';
    game.statFields = [{ ...crown }];
    expect(objectActs(game, session, chest.id, run, null, true)[0].run().text).toBe('Pick who it’s for first');
  });

  it('a 💯 card button waits under its card; ▶ Run all puts it up and runs the rest; a hidden object’s says “A hidden object” (MERGES-3-SPEC §S)', () => {
    const { game, session } = setup();
    const screen = game.worlds![0].maps[0].screens[0];
    game.statFields = [{ ...newStatField('HP'), id: 'hp' }];
    const chest = {
      ...newShapeEl('rect'),
      name: 'Old chest',
      secret: true,
      role: {
        class: 'hazard' as const,
        actions: [
          { id: 'h', do: 'stat' as const, field: 'hp', op: 'add' as const, amount: -1, who: 'ask' as const },
          { id: 'half', do: 'score' as const, amount: 0, card: true as const, effect: { kind: 'multiplyScore' as const, factor: 0.5 } },
        ],
      },
    };
    screen.slide.elements.push(chest);
    scoreWaits.list = [];
    const run = { live: newLive(), selected: [] };
    const acts = objectActs(game, session, chest.id, run, ['p0'], true);
    expect(acts.map((a) => a.label)).toEqual(['HP −1 → Ann', 'Halve score', '▶ Run all']);
    // Pressed alone: the card waits under the object's card, for the players picked on it; no score changes.
    expect(acts[1].run().text).toBe('A hidden object: Halve score: confirm it on its card');
    expect(scoreWaits.list.map((o) => [o.at, o.reason, o.quiet, o.targets, o.step])).toEqual([
      [`object:${chest.id}`, 'Old chest: Halve score', 'A hidden object: Halve score', ['p0'], undefined],
    ]);
    expect(session.scoreLog).toEqual([]);
    // ▶ Run all: HP −1 runs, the card is put up again (the same button: it replaces the one waiting), with the step.
    acts[2].run();
    expect(stepText(session.actionLog!.at(-1)!, true)).toBe('A hidden object: HP −1, Halve score');
    expect(scoreWaits.list.map((o) => [o.button, o.step])).toEqual([['half', session.actionLog!.at(-1)!.id]]);
    expect(statNumber(game, session, 'p0', game.statFields[0])).toBe(-1);
  });

  it('a locked doorway’s Go through asks first (its menu opens its card); its Lock is a small button', () => {
    const { game, session } = setup();
    const map = game.worlds![0].maps[0];
    const go = { id: 'go', do: 'move' as const, to: { map: map.id, screen: map.screens[0].id }, who: 'party' as const };
    const door = { ...newShapeEl('rect'), name: 'Gate', role: { class: 'doorway' as const, actions: [go], locked: true } };
    map.screens[0].slide.elements.push(door);
    const acts = objectActs(game, session, door.id, { live: newLive(), selected: [] }, null);
    expect(acts.map((a) => [a.label, a.asks ?? '', !!a.small])).toEqual([
      ['🚪 Go through (party)', 'locked', false],
      ['🔓 Unlock', '', true],
    ]);
    acts[1].run();
    expect(objectActs(game, session, door.id, { live: newLive(), selected: [] }, null)[0].asks).toBeUndefined();
  });

  it('a secret object’s steps never name it in one window, whichever window they were taken in; its menu there waits on its card', () => {
    const { game, session, st } = setup();
    const screen = game.worlds![0].maps[0].screens[0];
    game.statFields = [{ ...newStatField('HP'), id: 'hp' }];
    const trap = {
      ...newShapeEl('rect'),
      name: 'Trap',
      secret: true,
      role: { class: 'hazard' as const, actions: [{ id: 'h', do: 'stat' as const, field: 'hp', op: 'add' as const, amount: -1, who: 'all' as const }] },
    };
    screen.slide.elements.push(trap);
    expect(nameSecret(objectSeen(session, game.worlds![0].id), st, screen, trap)).toBe(true);
    expect(objectSay(trap, true, (n) => `${n}: Zone`)).toEqual(['Trap: Zone', 'A hidden object: Zone']);
    expect(objectSay(trap, false, (n) => `${n}: Zone`)).toEqual(['Trap: Zone', undefined]);
    // What the host made during the show keeps its name (it was made in front of viewers).
    const drawn = { ...newShapeEl('rect'), name: 'Drawing', secret: true };
    addLive(game, session, drawn, 'Add a drawing');
    expect(nameSecret(objectSeen(session, game.worlds![0].id), st, screen, drawn)).toBe(false);
    objectActs(game, session, trap.id, { live: newLive(), selected: [] }, null)[0].run();
    expect([stepText(session.actionLog!.at(-1)!, false), stepText(session.actionLog!.at(-1)!, true)]).toEqual([
      'Trap: HP −1 (Ann, Bob & Cat)',
      'A hidden object: HP −1 (Ann, Bob & Cat)',
    ]);
    setObjectShown(game, session, trap.id, true);
    expect(stepText(session.actionLog!.at(-1)!, true)).toBe('Show a hidden object');
    expect(session.reveals?.[`object:${game.worlds![0].id}/${trap.id}`]).toBe(true);
    // Hidden again: it was seen when hidden, so that step may name it.
    setObjectShown(game, session, trap.id, false);
    expect(stepText(session.actionLog!.at(-1)!, true)).toBe('Hide Trap');
    // One window, its card masked: its menu has no buttons of its card's (they're behind its card's 👁 Show).
    // Nor ✎ Edit: the live editor lists it by name, on stream (as on its card, it waits behind 👁 Show).
    const menu = objectMenu(game, session, trap.id, {
      run: { live: newLive(), selected: [] },
      oneWindow: true,
      alias: '🙈 Hidden object 1',
      edit: () => {},
      open: () => {},
      removed: () => {},
    });
    expect(lines(menu)).toEqual(['🙈 Hidden object 1', '🗂 Open its card', '—', '👁 Show to viewers', '—', '🗑 Remove']);
    // (Asked for with no alias, as the stage's card or blur of it is: the same, never its name.)
    const fromStage = objectMenu(game, session, trap.id, {
      run: { live: newLive(), selected: [] },
      oneWindow: true,
      edit: () => {},
      open: () => {},
      removed: () => {},
    });
    expect(lines(fromStage)).toEqual(lines(menu));
    // (Two windows: viewers don't see the menu.)
    expect(
      lines(objectMenu(game, session, trap.id, { oneWindow: false, alias: '🙈 Hidden object 1', edit: () => {}, open: () => {}, removed: () => {} })),
    ).toContain('✎ Edit');
  });

  it('in one window, a visible object’s Reveal of a secret one never names it: its card, its menu, the toast, the Log and Redo', () => {
    const { game, session, st } = setup();
    const screen = game.worlds![0].maps[0].screens[0];
    game.media.push({ id: 'm1', name: 'spoiler-final-boss.png', mime: 'image/png', size: 1, kind: 'image' });
    const idol = { ...newShapeEl('rect'), name: 'Golden Idol', secret: true, role: { class: 'item' as const } };
    const boss = { ...newImageEl('m1', 100, 100), secret: true };
    const lever = {
      ...newShapeEl('rect'),
      name: 'Lever',
      role: {
        class: 'hazard' as const,
        actions: [
          { id: 'r1', do: 'reveal' as const, object: idol.id },
          { id: 'r2', do: 'reveal' as const, object: boss.id },
        ],
      },
    };
    screen.slide.elements.push(idol, boss, lever);
    expect([...hiddenNames(st, screen, objectSeen(session, game.worlds![0].id)).values()]).toEqual(['🙈 Hidden object 1']);
    const run = { live: newLive(), selected: [] };
    // Two windows (viewers don't see the panel): named, as before.
    expect(objectActs(game, session, lever.id, run, null).map((a) => a.label)).toEqual([
      'Show Golden Idol (Start)',
      'Show spoiler-final-boss.png (Start)',
      '▶ Run all',
    ]);
    // One window: what the panel calls it, else "a hidden object", on its card and in its menu.
    const acts = objectActs(game, session, lever.id, run, null, true);
    expect(acts.map((a) => a.label)).toEqual(['Show 🙈 Hidden object 1 (Start)', 'Show a hidden object (Start)', '▶ Run all']);
    const menu = objectMenu(game, session, lever.id, { run, oneWindow: true, open: () => {}, removed: () => {} });
    expect(lines(menu).slice(0, 4)).toEqual(['Lever', 'Show 🙈 Hidden object 1 (Start)', 'Show a hidden object (Start)', '▶ Run all']);
    expect(acts[0].run().text).toBe('Lever: Show a hidden object (Start)');
    expect(session.reveals?.[`object:${game.worlds![0].id}/${idol.id}`]).toBe(true);
    const step = session.actionLog!.at(-1)!;
    expect([stepText(step, false), stepText(step, true)]).toEqual(['Lever: Show Golden Idol (Start)', 'Lever: Show a hidden object (Start)']);
    // Hidden again with Ctrl+Z: Redo never names it in one window either.
    undoAction(session);
    expect(session.reveals?.[`object:${game.worlds![0].id}/${idol.id}`]).toBeUndefined();
    expect(stepText(session.actionRedo!.at(-1)!, true)).toBe('Lever: Show a hidden object (Start)');
    // ▶ Run all: one step, quiet for both.
    objectActs(game, session, lever.id, run, null, true)[2].run();
    expect(stepText(session.actionLog!.at(-1)!, true)).toBe('Lever: Show a hidden object (Start), Show a hidden object (Start)');
    expect(stepText(session.actionLog!.at(-1)!, false)).toBe('Lever: Show Golden Idol (Start), Show spoiler-final-boss.png (Start)');
    // Revealed: no secret any more, so it's named.
    expect(objectActs(game, session, lever.id, run, null, true)[0].label).toBe('Show Golden Idol (Start)');
  });

  it('offers no Reveal for what viewers never see (a no-go area, an arrival point, a hotspot)', () => {
    const { game, session } = withLoot();
    const wall = { ...newShapeEl('rect'), name: 'Wall', role: { class: 'blocker' as const } };
    game.worlds![0].maps[0].screens[0].slide.elements.push(wall);
    const items = objectMenu(game, session, wall.id, { open: () => {}, removed: () => {} });
    expect(items.map((i) => ('label' in i ? i.label : 'heading' in i ? i.heading : '—'))).toEqual(['Wall', '🗂 Open its card', '—', '🗑 Remove']);
  });

  it('lets a player pick up a pile of tokens dropped on them, in one step Undo takes back', () => {
    const { game, session, st, potion, gold, f, held } = withLoot();
    expect(pickUp(game, session, st, potion, 'p1')).toBe('Bob picks up Potion');
    expect(held('p1', 'potion')).toBe(1);
    // It says what they got, and the object's name when that's something else.
    const chest = { ...potion, id: 'chest', name: 'Treasure', role: { ...potion.role, qty: 3 } };
    expect(pickUp(game, session, st, chest, 'p1')).toBe('Bob picks up 3 Potion (Treasure)');
    f.gold.symbol = '🪙';
    expect(pickUp(game, session, st, gold, 'p1')).toBe('Bob picks up 5 🪙 Gold');
    expect(held('p1', 'gold')).toBe(5);
    expect(st.objects[gold.id].taken).toBe(true);
    undoAction(session, game);
    expect(held('p1', 'gold')).toBe(0);
    expect(Object.values(session.worlds!)[0].objects[gold.id]).toBeUndefined();
  });

  it('in one window, picking up a 🔒 token says “a token” or “some tokens”: its button, its step and what the host is told', () => {
    const { game, session, st, potion, f } = withLoot();
    f.potion.audience = 'hidden';
    const run = { live: newLive(), selected: [] };
    expect(objectActs(game, session, potion.id, run, null, true).map((a) => a.label)).toEqual(['✋ Ann picks up a token']);
    expect(objectActs(game, session, potion.id, run, null).map((a) => a.label)).toEqual(['✋ Ann picks up Potion']);
    const chest = { ...potion, id: 'chest', name: 'Treasure', role: { ...potion.role, qty: 3 } };
    expect(pickUp(game, session, st, chest, 'p1', true)).toBe('Bob picks up some tokens');
    expect(session.actionLog?.at(-1)).toMatchObject({ text: 'Bob picks up 3 Potion (Treasure)', quiet: 'Bob picks up some tokens' });
    expect(pickUp(game, session, st, potion, 'p1')).toBe('Bob picks up Potion');
  });

  it('in one window, picking up a hidden pile (under its card or blur, dragged on stream) never names it', () => {
    const { game, session, st, gold, f } = withLoot();
    f.gold.symbol = '🪙';
    Object.assign(gold, { name: 'Dragon Hoard', secret: true, cover: { look: 'card' } });
    expect(pickUp(game, session, st, gold, 'p0', true)).toBe('Ann picks up 5 🪙 Gold (a hidden object)');
    expect(session.actionLog?.at(-1)).toMatchObject({ text: 'Ann picks up 5 🪙 Gold (Dragon Hoard)', quiet: 'Ann picks up 5 🪙 Gold (a hidden object)' });
    undoAction(session, game);
    // Two windows: the host is told its name (the step's quiet words still never name it).
    expect(pickUp(game, session, st, gold, 'p0')).toBe('Ann picks up 5 🪙 Gold (Dragon Hoard)');
    undoAction(session, game);
    // A pile of no token: all of it is the hidden object.
    const hoard = { ...gold, id: 'hoard', role: { class: 'item' as const, qty: 2 } };
    game.worlds![0].maps[0].screens[0].slide.elements.push(hoard);
    expect(pickUp(game, session, st, hoard, 'p0', true)).toBe('Ann picks up a hidden object');
    expect(stepText(session.actionLog!.at(-1)!, true)).toBe('Ann picks up a hidden object');
    const empty = { ...hoard, id: 'none', role: { class: 'item' as const, nothing: true as const } };
    game.worlds![0].maps[0].screens[0].slide.elements.push(empty);
    expect(pickUp(game, session, st, empty, 'p0', true)).toMatch(/^A hidden object gives nothing/);
  });

  it('picks up only what fits under the max, of any pile, and leaves the rest; masked, no amounts', () => {
    const { game, session, st, gold, potion, f, held } = withLoot();
    f.gold.max = 3;
    expect(pickUp(game, session, st, gold, 'p1')).toBe('Bob picks up 3 Gold of Gold (the most they can carry): 2 left');
    expect(held('p1', 'gold')).toBe(3);
    expect(st.objects[gold.id]).toEqual({ amount: 2 });
    expect(pileAmount(st, gold)).toBe(2);
    expect(pickUp(game, session, st, gold, 'p1')).toBe('Bob can’t carry any more Gold (at most 3)');
    expect(st.objects[gold.id]).toEqual({ amount: 2 });
    // The button goes to the first one here with room for it.
    expect(objectActs(game, session, gold.id, { live: newLive(), selected: [] }, null).map((a) => a.label)).toEqual(['✋ Ann picks up 2 Gold']);
    pickUp(game, session, st, gold, 'p0');
    expect(held('p0', 'gold')).toBe(2);
    expect(st.objects[gold.id].taken).toBe(true);
    // A pile of potions with a max too (not only gold). In one window, a 🔒 one says neither the token nor its max.
    f.potion.max = 1;
    f.potion.audience = 'hidden';
    const chest = { ...potion, id: 'chest', name: 'Treasure', role: { ...potion.role, qty: 3 } };
    expect(pickUp(game, session, st, chest, 'p1', true)).toBe('Bob picks up a token');
    expect(st.objects.chest).toEqual({ amount: 2 });
    expect(pickUp(game, session, st, chest, 'p1', true)).toBe('Bob can’t take more of that');
  });

  it('a pile that gives nothing stays where it is; one with no token picked gives a token made up for this show', () => {
    const { game, session, st, gold, held } = withLoot();
    const empty = { ...gold, id: 'empty', name: 'Old gold', role: { class: 'item' as const, qty: 5, nothing: true as const } };
    expect(pickUp(game, session, st, empty, 'p1')).toBe('Old gold gives nothing: pick its token with ✎ Edit');
    expect(st.objects.empty).toBeUndefined();
    expect(objectActs(game, session, gold.id, { live: newLive(), selected: [] }, null)).toHaveLength(1);
    game.worlds![0].maps[0].screens[0].slide.elements.push(empty);
    expect(objectActs(game, session, 'empty', { live: newLive(), selected: [] }, null)[0]).toMatchObject({ disabled: true });
    const rock = { ...gold, id: 'rock', name: 'Rock', role: { class: 'item' as const, qty: 1 } };
    expect(pickUp(game, session, st, rock, 'p1')).toBe('Bob picks up Rock');
    expect(session.madeUp?.map((x) => [x.id, x.name])).toEqual([['mu_1', 'Rock']]);
    expect(statNumber(game, session, 'p1', session.madeUp![0])).toBe(1);
    expect(held('p1', 'gold')).toBe(0);
    undoAction(session, game);
    expect(session.madeUp).toBeUndefined();
  });

  it('a one-of-a-kind token someone holds isn’t picked up (masked in one window)', () => {
    const { game, session, st, potion, f, held } = withLoot();
    f.potion.unique = true;
    setStat(session, 'p0', f.potion, 1);
    expect(pickUp(game, session, st, potion, 'p1')).toBe('Ann has Potion: not given');
    f.potion.audience = 'hidden';
    expect(pickUp(game, session, st, potion, 'p1', true)).toBe('a token: not given');
    expect([held('p0', 'potion'), held('p1', 'potion'), st.objects[potion.id]]).toEqual([1, 0, undefined]);
  });

  it('gives a token to another player, or drops it where it was dragged on the stage', () => {
    const { game, session, st, potion, held } = withLoot();
    pickUp(game, session, st, potion, 'p0');
    pickUp(game, session, st, { ...potion, id: 'potion2' }, 'p0');
    expect(held('p0', 'potion')).toBe(2);
    expect(giveTo(game, session, 'p0', 'p1', 'potion', 1)).toBe('Ann gives 1 Potion to Bob');
    expect(giveTo(game, session, 'p0', 'p0', 'potion', 1)).toBeNull();
    expect(giveTo(game, session, 'p0', 'p1', 'potion', 5)).toBe('Ann has only 1 Potion to give, not 5');
    expect(dropHere(game, session, 'p0', 'potion', 1, { x: 200, y: 200 })).toBe('Ann drops 1 Potion');
    expect(held('p0', 'potion')).toBe(0);
    const dropped = st.added[st.positions.p0.screen].at(-1)!;
    // Centred where it was dropped, as a pile that can be picked up again.
    expect([dropped.x + dropped.w / 2, dropped.y + dropped.h / 2]).toEqual([200, 200]);
    expect(dropped.role).toEqual({ class: 'item', item: 'potion', qty: 1 });
    expect(dropHere(game, session, 'p0', 'potion', 1)).toBe('Ann has no Potion to drop');
    expect(score(session, 'p0')).toBe(0);
  });

  it('never names a 🔒 token in one window: its step’s quiet words, and what it says there, say “a token”', () => {
    const { game, session, st, potion, f } = withLoot();
    f.potion.audience = 'hidden';
    setStat(session, 'p0', f.potion, 2);
    expect(giveTo(game, session, 'p0', 'p1', 'potion', 2, true)).toBe('Bob’s tokens changed');
    expect(session.actionLog?.at(-1)).toMatchObject({ text: 'Ann gives 2 Potion to Bob', quiet: 'Bob’s tokens changed' });
    // (With the audience window, the host's own words name it, the step still keeping its quiet words for one window.)
    expect(dropHere(game, session, 'p1', 'potion', 1, { x: 200, y: 200 })).toBe('Bob drops 1 Potion');
    expect(session.actionLog?.at(-1)).toMatchObject({ text: 'Bob drops 1 Potion', quiet: 'Bob drops a token' });
    expect(giveTo(game, session, 'p1', 'p0', 'potion', 3, true)).toBe('That token can’t move');
    void st;
    void potion;
  });

  it('one window, a 🔒 token shown on the plates now: Give to… names it, as the plates do (its step’s quiet words still don’t)', () => {
    const { game, session, f } = withLoot();
    f.potion.audience = 'hidden';
    setStat(session, 'p0', f.potion, 2);
    setShown(game, session, 'potion', true);
    expect(giveTo(game, session, 'p0', 'p1', 'potion', 1, true)).toBe('Ann gives 1 Potion to Bob');
    expect(session.actionLog?.at(-1)?.quiet).toBe('Bob’s tokens changed');
    setShown(game, session, 'potion', false);
    expect(giveTo(game, session, 'p0', 'p1', 'potion', 1, true)).toBe('Bob’s tokens changed');
  });

  it('drops a 🔒 token on the stage as “📦 🔒 a token”: no picture, no name (viewers see it)', () => {
    const { game, session, st, f } = withLoot();
    f.potion.audience = 'hidden';
    f.potion.icon = 'icon1';
    const el = droppedObject(game, session, f.potion, 1, st, st.positions.p0);
    expect([el.kind, el.name, el.kind === 'text' && el.text]).toEqual(['text', '🔒 a token', '📦 🔒 a token']);
    expect(el.role).toEqual({ class: 'item', item: 'potion', qty: 1 });
    f.potion.audience = 'sheet';
    expect(droppedObject(game, session, f.potion, 1, st, st.positions.p0).kind).toBe('image');
    // Shown on the plates for this show: seen, so its picture.
    f.potion.audience = 'hidden';
    setShown(game, session, 'potion', true);
    expect(droppedObject(game, session, f.potion, 1, st, st.positions.p0).kind).toBe('image');
  });

  describe('a pile dropped while its 🔒 token was shown on the plates', () => {
    it('looks as the token does when it’s hidden again (no picture, no name), in the same step; Undo brings its look back', () => {
      const { game, session, st, f } = withLoot();
      f.potion.audience = 'hidden';
      f.potion.icon = 'icon1';
      setStat(session, 'p0', f.potion, 3);
      (showItems(game, session, 'potion')[0] as { onclick: () => void }).onclick();
      expect(dropHere(game, session, 'p0', 'potion', 2)).toBe('Ann drops 2 Potion');
      const screen = st.positions.p0.screen;
      // (Read from the session each time: an Undo puts back a copy of the world's state.)
      const pile = () => Object.values(session.worlds!)[0].added[screen].at(-1)!;
      const at = [pile().id, pile().x, pile().y];
      expect([pile().kind, pile().name]).toEqual(['image', '2 Potion']);
      const steps = session.actionLog!.length;
      (showItems(game, session, 'potion')[0] as { onclick: () => void }).onclick();
      expect(session.actionLog).toHaveLength(steps + 1);
      const p = pile();
      expect([p.kind, p.name, p.kind === 'text' && p.text]).toEqual(['text', '🔒 some tokens', '📦 🔒 some tokens']);
      expect([pile().id, pile().x, pile().y]).toEqual(at);
      expect(pile().role).toEqual({ class: 'item', item: 'potion', qty: 2 });
      expect(JSON.stringify(Object.values(session.worlds!)[0].added)).not.toMatch(/Potion|icon1/);
      // Picked up now: it still gives the Potion.
      expect(pickUp(game, session, st, pile(), 'p1')).toBe('Bob picks up 2 Potion (🔒 some tokens)');
      undoAction(session, game);
      undoAction(session, game);
      expect([pile().kind, pile().name]).toEqual(['image', '2 Potion']);
    });

    it('one renamed since keeps its name', () => {
      const { game, session, st, f } = withLoot();
      f.potion.audience = 'hidden';
      setStat(session, 'p0', f.potion, 1);
      (showItems(game, session, 'potion')[0] as { onclick: () => void }).onclick();
      dropHere(game, session, 'p0', 'potion', 1);
      const pile = st.added[st.positions.p0.screen].at(-1)!;
      pile.name = 'Gift';
      (showItems(game, session, 'potion')[0] as { onclick: () => void }).onclick();
      expect(st.added[st.positions.p0.screen].at(-1)!.name).toBe('Gift');
    });
  });
});

describe('splitting off', () => {
  it('won’t make one party of everyone, or of players standing in different places', () => {
    const { game, session, beach } = withBeach();
    expect(splitOff(game, session, ['p0', 'p1', 'p2'])).toBe('That’s everyone: select only the ones who split off');
    sendPlayers(game, session, ['p0'], beach);
    const st = Object.values(session.worlds!)[0];
    expect(st.parties).toHaveLength(2);
    expect(splitOff(game, session, ['p0', 'p1', 'p2'])).toBe('That’s everyone: 🚩 Regroup (G) brings everyone together');
    expect(splitOff(game, session, ['p0', 'p1'])).toBe('They aren’t all in one place: split off players standing together (or move them together first)');
    expect(st.parties).toHaveLength(2);
    expect(splitOff(game, session, ['p1'])).toBeNull();
    expect(st.parties.map((p) => p.members)).toEqual([['p2'], ['p0'], ['p1']]);
  });
});

describe('dragging a selection together on the RPG stage', () => {
  it('moves everything by the same amount, no further than keeps all of it on the screen', () => {
    const ann = avatarRange(300, 500);
    const chest = objectRange(1500, 600, 200, 150);
    expect(groupDelta([ann, chest], 100, -50)).toEqual({ dx: 100, dy: -50 });
    // Right: the chest reaches the edge first (1920 − 200 − 1500 = 220), and Ann stops with it.
    expect(groupDelta([ann, chest], 400, 0)).toEqual({ dx: 220, dy: 0 });
    // Left and up: Ann reaches the edge first (75 from it).
    expect(groupDelta([ann, chest], -1000, -1000)).toEqual({ dx: -225, dy: -425 });
    // Down, with the stats strip from y 900: Ann stays clear of it (900 − 75 − 500 = 325), the chest could go 330.
    expect(groupDelta([avatarRange(300, 500, 0, 900), chest], 0, 600)).toEqual({ dx: 0, dy: 325 });
    // One already past an edge isn't pulled back, and only can't go further out.
    const off = objectRange(-50, 100, 200, 100);
    expect(groupDelta([off, ann], -30, 0)).toEqual({ dx: 0, dy: 0 });
    expect(groupDelta([off, ann], 40, 0)).toEqual({ dx: 40, dy: 0 });
  });

  it('moves players and objects as one step, named after them all', () => {
    const { game, session, st } = setup();
    const chest = { ...newShapeEl('rect'), name: 'Chest', x: 800, y: 300 };
    addLive(game, session, chest, 'Chest');
    const before = { ann: { ...st.positions.p0 }, bob: { ...st.positions.p1 } };
    const steps = session.actionLog?.length ?? 0;
    expect(moveGroup(game, session, { p0: { x: 400, y: 600 }, p1: { x: 500, y: 650 } }, { [chest.id]: { x: 900, y: 350 } })).toBe('Move Ann, Bob & Chest');
    expect(session.actionLog).toHaveLength(steps + 1);
    expect(session.actionLog?.at(-1)?.text).toBe('Move Ann, Bob & Chest');
    expect([st.positions.p0.x, st.positions.p0.y, st.positions.p1.x, st.positions.p1.y]).toEqual([400, 600, 500, 650]);
    expect([st.objects[chest.id].x, st.objects[chest.id].y]).toEqual([900, 350]);
    undoAction(session, game);
    const back = Object.values(session.worlds!)[0];
    expect([back.positions.p0.x, back.positions.p0.y, back.positions.p1.x, back.positions.p1.y]).toEqual([
      before.ann.x,
      before.ann.y,
      before.bob.x,
      before.bob.y,
    ]);
    expect(back.objects[chest.id]?.x).toBeUndefined();
    // Nothing that's there: no step.
    expect(moveGroup(game, session, { nobody: { x: 1, y: 1 } }, {})).toBeNull();
  });

  it('records no step for a move that moved nothing, and names only what moved', () => {
    const { game, session, st } = setup();
    const chest = { ...newShapeEl('rect'), name: 'Chest', x: 800, y: 300 };
    addLive(game, session, chest, 'Chest');
    const steps = session.actionLog?.length ?? 0;
    const ann = st.positions.p0;
    // A group held at an edge (dropped where it stood), and an object dropped where it was: nothing to undo.
    expect(moveGroup(game, session, { p0: { x: ann.x, y: ann.y } }, { [chest.id]: { x: 800, y: 300 } })).toBeNull();
    expect(moveObject(game, session, chest.id, { x: 800, y: 300 })).toBe(false);
    expect(session.actionLog).toHaveLength(steps);
    expect(st.objects[chest.id]).toBeUndefined();
    expect(moveObject(game, session, chest.id, { x: 860, y: 300 })).toBe(true);
    expect(session.actionLog?.at(-1)?.text).toBe('Move Chest');
    expect(moveGroup(game, session, { p0: { x: ann.x, y: ann.y }, p1: { x: 100, y: 500 } }, { [chest.id]: { x: 860, y: 300 } })).toBe('Move Bob');
  });

  it('keeps a long label short, and never names a hidden object in one window’s words', () => {
    expect(shortList(['Ann', 'Bob', 'Cy', 'Dee'])).toBe('Ann, Bob, Cy & Dee');
    expect(shortList(['Ann', 'Bob', 'Cy', 'Dee', 'Eve', 'Fay', 'Gus', 'Hal'])).toBe('Ann, Bob, Cy & 5 more');
    const { game, session, st } = setup();
    // (Added live: hidden until revealed.)
    const chest = { ...newShapeEl('rect'), name: 'Chest', x: 800, y: 300 };
    const sword = { ...newShapeEl('rect'), name: 'Sword', x: 400, y: 300 };
    addLive(game, session, chest, 'Chest');
    addLive(game, session, sword, 'Sword');
    session.reveals = { [`object:${game.worlds![0].id}/${sword.id}`]: true };
    expect(moveGroup(game, session, { p0: { x: 300, y: 600 } }, { [chest.id]: { x: 900, y: 300 }, [sword.id]: { x: 500, y: 300 } })).toBe(
      'Move Ann, Chest & Sword',
    );
    const step = session.actionLog!.at(-1)!;
    expect([stepText(step, false), stepText(step, true)]).toEqual(['Move Ann, Chest & Sword', 'Move Ann, Sword & a hidden object']);
    moveObject(game, session, chest.id, { x: 950, y: 300 });
    expect(stepText(session.actionLog!.at(-1)!, true)).toBe('Move a hidden object');
    expect(removeObject(game, session, chest.id, true)).toBe('Removed a hidden object · Ctrl+Z brings it back');
    expect(stepText(session.actionLog!.at(-1)!, true)).toBe('Remove a hidden object');
    undoAction(session, game);
    expect(removeObject(game, session, chest.id)).toBe('Removed Chest · Ctrl+Z brings it back');
  });

  it('says what is selected, one window counting the hidden ones; a hidden object’s menu says its alias there', () => {
    const { game, session, st } = setup();
    const screen = game.worlds![0].maps[0].screens[0];
    const chest = { ...newShapeEl('rect'), name: 'Chest', role: { class: 'item' as const } };
    const gold = { ...newShapeEl('rect'), name: 'Gold pile', role: { class: 'item' as const, item: 'gold', qty: 5 } };
    const arrival = { ...newShapeEl('rect'), name: 'Arrival point', role: { class: 'spawn' as const } };
    addLive(game, session, chest, 'Chest');
    screen.slide.elements.push(gold, arrival);
    expect(selectionWords(game, session, ['p0', 'p1'], [gold.id, chest.id], false)).toBe('Ann, Bob · Gold pile, Chest');
    expect(selectionWords(game, session, ['p0'], [gold.id, chest.id], true)).toBe('Ann · Gold pile, 1 hidden object');
    expect(selectionWords(game, session, [], [], true)).toBe('');
    // The line's count: the names are its tooltip. Nothing: ''. A player gone, an object removed: not counted.
    expect(selectionCount(game, session, [], [])).toBe('');
    expect(selectionCount(game, session, ['p0'], [])).toBe('1 player');
    expect(selectionCount(game, session, ['p0', 'p1'], [gold.id])).toBe('2 players · 1 object');
    expect(selectionCount(game, session, [], [gold.id, chest.id])).toBe('2 objects');
    expect(selectionCount(game, session, ['p0', 'p1'], [], true)).toBe('2 teams');
    expect(selectionCount(game, session, ['p0', 'gone'], [gold.id, 'nowhere'])).toBe('1 player · 1 object');
    removeObject(game, session, gold.id);
    expect(selectionCount(game, session, ['p0'], [gold.id, chest.id])).toBe('1 player · 1 object');
    undoAction(session, game);
    // Players sent elsewhere go without the objects: the toast says what stays (one window: not a hidden one's name).
    const start = screen.name;
    expect(staysWords(game, session, [gold.id], false)).toBe(`Gold pile stays on ${start}`);
    expect(staysWords(game, session, [gold.id, chest.id], true)).toBe(`Gold pile & a hidden object stay on ${start}`);
    expect(staysWords(game, session, [], true)).toBe('');
    // The secret ones are numbered; what viewers never see anyway, or the host added during the show, keeps its name.
    const ring = { ...newShapeEl('rect'), name: 'Ring', secret: true, role: { class: 'item' as const } };
    screen.slide.elements.push(ring);
    expect([...hiddenNames(st, screen, objectSeen(session, game.worlds![0].id)).entries()]).toEqual([[ring.id, '🙈 Hidden object 1']]);
    const heading = (oneWindow: boolean) =>
      objectMenu(game, session, ring.id, { open: () => {}, removed: () => {}, oneWindow, alias: '🙈 Hidden object 1' })[0];
    expect([heading(false), heading(true)]).toEqual([{ heading: 'Ring' }, { heading: '🙈 Hidden object 1' }]);
    // Numbered as made (authored order): showing the first never renumbers the second on stream.
    const key = { ...newShapeEl('rect'), name: 'Key', secret: true, role: { class: 'item' as const } };
    screen.slide.elements.push(key);
    const names = () => [...hiddenNames(st, screen, objectSeen(session, game.worlds![0].id)).entries()];
    expect(names()).toEqual([
      [ring.id, '🙈 Hidden object 1'],
      [key.id, '🙈 Hidden object 2'],
    ]);
    setObjectShown(game, session, ring.id, true);
    expect(names()).toEqual([[key.id, '🙈 Hidden object 2']]);
    setObjectShown(game, session, ring.id, false);
    expect(names().map(([, n]) => n)).toEqual(['🙈 Hidden object 1', '🙈 Hidden object 2']);
  });

  it('selects everything here a box would catch, and knows the objects a press draws a box on', () => {
    const { game, session } = setup();
    const screen = game.worlds![0].maps[0].screens[0];
    const ref = { map: game.worlds![0].maps[0].id, screen: screen.id };
    const sword = { ...newShapeEl('rect'), name: 'Sword', role: { class: 'item' as const } };
    const rug = { ...newShapeEl('rect'), name: 'Rug', locked: true, role: { class: 'item' as const } };
    const door = { ...newShapeEl('rect'), name: 'Door', role: { class: 'doorway' as const } };
    const chest = { ...newShapeEl('rect'), name: 'Chest', secret: true, role: { class: 'item' as const } };
    screen.slide.elements.push(sword, rug, door, chest);
    expect(everythingOn(game, session, ref, false)).toEqual({ players: ['p0', 'p1', 'p2'], objects: [sword.id, chest.id] });
    // One window: the secret Chest isn't on the stage.
    expect(everythingOn(game, session, ref, true).objects).toEqual([sword.id]);
    expect(fillsScreen({ x: 0, y: 0, w: 1920, h: 1080, rotation: 0 })).toBe(true);
    expect(fillsScreen({ x: 10, y: 0, w: 1920, h: 1080, rotation: 0 })).toBe(false);
    expect([bigObject({ w: 960, h: 540 }), bigObject({ w: 900, h: 300 })]).toEqual([true, false]);
  });
});

describe('a 🚪 Doorway’s ways through: its 🚪 Go to a screen buttons (MERGES-3-SPEC §D)', () => {
  /** The cue the last button played (app.live: the door's sound goes there). */
  const blipKey = () => app.live.blip?.key;
  /** Ann, Bob and Cat at the start, where a door (and a lever) stands; Cave and Lake to the east, nobody's been there. */
  function doors() {
    const { game, session, st } = setup();
    const map = game.worlds![0].maps[0];
    const start = map.screens[0];
    const cave = addScreenBeside(map, start, 'e', 'Cave')!;
    const lake = addScreenBeside(map, cave, 'e', 'Lake')!;
    const rock = { ...newShapeEl('rect'), name: 'Rock', x: 1600, y: 200, w: 100, h: 100 };
    cave.slide.elements.push(rock);
    const to = (s: { id: string }) => ({ map: map.id, screen: s.id });
    const door = { ...newShapeEl('rect'), name: 'Gate', role: { class: 'doorway' as const, actions: [] as Action[] } as NonNullable<SlideElement['role']> };
    start.slide.elements.push(door);
    const run = { live: newLive(), selected: [] };
    const acts = (picked: string[] | null = null, oneWindow = false) => objectActs(game, session, door.id, run, picked, oneWindow);
    const press = (label: string, picked: string[] | null = null, oneWindow = false) =>
      acts(picked, oneWindow)
        .find((a) => a.label === label)!
        .run();
    return { game, session, st, map, start, cave, lake, rock, to, door, acts, press, run };
  }

  it('one way through: the three buttons, from its entry, first on the card whatever its place in the list; the step and the sound', () => {
    const { session, st, cave, to, door, acts, press } = doors();
    door.role!.actions = [
      { id: 'n', do: 'note', text: 'Knock first' },
      { id: 'g', do: 'move', to: to(cave), who: 'party' },
    ];
    expect(acts().map((a) => a.label)).toEqual(['🚪 Go through (party)', '🔒 Lock', '📝 Knock first']);
    expect(acts(['p0']).map((a) => a.label)).toEqual(['🚪 Go through (party)', '🚪 Only Ann', '🔒 Lock', '📝 Knock first']);
    app.live.blip = null;
    expect(press('🚪 Only Ann', ['p0'])).toEqual({ close: true });
    expect(blipKey()).toBe('doorway');
    expect(st.positions.p0.screen).toBe(cave.id);
    expect(st.positions.p1.screen).not.toBe(cave.id);
    expect(session.actionLog?.at(-1)?.text).toBe('Ann through Gate');
  });

  it('a door with none says it leads nowhere yet', () => {
    const { acts, press } = doors();
    expect(acts().map((a) => a.label)).toEqual(['🚪 Go through (party)', '🔒 Lock']);
    expect(press('🚪 Go through (party)')).toEqual({ text: 'This doorway leads nowhere yet' });
  });

  it('two ways through: each says where; in one window a screen the party hasn’t stood on is “way N”, until they have', () => {
    const { session, st, cave, lake, to, door, acts, press } = doors();
    door.role!.actions = [
      { id: 'g1', do: 'move', to: to(cave), who: 'party' },
      { id: 'g2', do: 'move', to: to(lake), who: 'party' },
    ];
    expect(acts(['p0']).map((a) => a.label)).toEqual([
      '🚪 Go through to Cave (party)',
      '🚪 Only Ann to Cave',
      '🚪 Go through to Lake (party)',
      '🚪 Only Ann to Lake',
      '🔒 Lock',
    ]);
    // (Two unvisited ways read differently: never "? (not visited)" twice.)
    expect(acts(['p0'], true).map((a) => a.label)).toEqual([
      '🚪 Go through, way 1 (party)',
      '🚪 Only Ann, way 1',
      '🚪 Go through, way 2 (party)',
      '🚪 Only Ann, way 2',
      '🔒 Lock',
    ]);
    press('🚪 Go through, way 2 (party)', null, true);
    expect(st.positions.p0.screen).toBe(lake.id);
    // Its step names Lake for two windows, and says "way 2" for one (the party hadn't stood on it yet).
    expect(session.actionLog?.at(-1)).toMatchObject({ text: 'Party through Gate to Lake', quiet: 'Party through Gate, way 2' });
    // Once they've stood on Lake, one window names it; Cave still waits.
    expect(acts(null, true).map((a) => a.label)).toEqual(['🚪 Go through, way 1 (party)', '🚪 Go through to Lake (party)', '🔒 Lock']);
  });

  it('two ways to the same screen (another Arrive at) add their place to the screen’s name: the buttons, the step', () => {
    const { session, st, cave, rock, to, door, acts, press } = doors();
    door.role!.actions = [
      { id: 'g1', do: 'move', to: to(cave), who: 'party' },
      { id: 'g2', do: 'move', to: to(cave), arrive: rock.id, who: 'party' },
    ];
    expect(acts(['p0']).map((a) => a.label)).toEqual([
      '🚪 Go through to Cave, way 1 (party)',
      '🚪 Only Ann to Cave, way 1',
      '🚪 Go through to Cave, way 2 (party)',
      '🚪 Only Ann to Cave, way 2',
      '🔒 Lock',
    ]);
    // One window before anyone has stood on the Cave: "way N" alone, as for two screens.
    expect(acts(null, true).map((a) => a.label)).toEqual(['🚪 Go through, way 1 (party)', '🚪 Go through, way 2 (party)', '🔒 Lock']);
    press('🚪 Go through to Cave, way 2 (party)');
    expect(st.positions.p0.screen).toBe(cave.id);
    expect(session.actionLog?.at(-1)).toMatchObject({ text: 'Party through Gate to Cave, way 2', quiet: 'Party through Gate, way 2' });
    // Once they've stood on the Cave, one window names it, with each way's place.
    expect(acts(null, true).map((a) => a.label)).toEqual(['🚪 Go through to Cave, way 1 (party)', '🚪 Go through to Cave, way 2 (party)', '🔒 Lock']);
  });

  it('a hidden door with two ways: one window’s step names neither the door nor a screen the party hasn’t stood on', () => {
    const { session, st, cave, lake, to, door, press } = doors();
    Object.assign(door, { secret: true });
    door.role!.actions = [
      { id: 'g1', do: 'move', to: to(cave), who: 'party' },
      { id: 'g2', do: 'move', to: to(lake), who: 'party' },
    ];
    // Taken with the audience window open: the step keeps one window's words for later.
    press('🚪 Go through to Lake (party)');
    expect(st.positions.p0.screen).toBe(lake.id);
    const step = session.actionLog!.at(-1)!;
    expect(step).toMatchObject({ text: 'Party through Gate to Lake', quiet: 'Party through a hidden object, way 2' });
    expect(step.quiet).not.toMatch(/Gate|Lake/);
  });

  it('a Who the maker chose (not the party): one button for them, no “Only” twin; with nobody, it asks who', () => {
    const { st, cave, to, door, acts, press, run } = doors();
    door.role!.actions = [{ id: 'g', do: 'move', to: to(cave), who: 'all' }];
    expect(acts(['p0']).map((a) => a.label)).toEqual(['🚪 Go through (Ann, Bob & Cat)', '🔒 Lock']);
    press('🚪 Go through (Ann, Bob & Cat)');
    expect(['p0', 'p1', 'p2'].map((p) => st.positions[p].screen)).toEqual([cave.id, cave.id, cave.id]);
    door.role!.actions = [{ id: 'g', do: 'move', to: to(cave), who: 'selected' }];
    const [only] = acts();
    expect([only.label, only.asks]).toEqual(['🚪 Go through (nobody)', 'who']);
    expect(only.run()).toEqual({ text: 'Pick who it’s for first' });
    expect(run.selected).toEqual([]);
  });

  it('a locked door asks on each way through, one added by hand included; each plays the door sound', () => {
    const { cave, lake, to, door, acts, run, st } = doors();
    door.role!.locked = true;
    door.role!.actions = [
      { id: 'g1', do: 'move', to: to(cave), who: 'party' },
      // (Added by hand in the Buttons list, with no Who: the party.)
      { id: 'g2', do: 'move', to: to(lake) },
    ];
    const ways = acts().filter((a) => a.label.startsWith('🚪'));
    expect(ways.map((a) => [a.label, a.asks])).toEqual([
      ['🚪 Go through to Cave (party)', 'locked'],
      ['🚪 Go through to Lake (party)', 'locked'],
    ]);
    app.live.blip = null;
    ways[1].run();
    expect(blipKey()).toBe('doorway');
    expect(st.positions.p0.screen).toBe(lake.id);
    expect(run.selected).toEqual([]);
  });

  it('▶ Run all on a doorway skips its ways through; on a lever, a plain Go to a screen runs in it, silent, for the party with no ask', () => {
    const { game, session, st, start, cave, to, door, acts, run } = doors();
    door.role!.actions = [
      { id: 'g', do: 'move', to: to(cave), who: 'party' },
      { id: 'n', do: 'note', text: 'Knock' },
      { id: 's', do: 'score', amount: 5, who: 'party' },
    ];
    const all = acts().find((a) => a.label === '▶ Run all')!;
    expect(all.title).toBe('Every button above but 🚪 Go through, 💬 Talk and 🛒 Shop, in order');
    all.run();
    expect(st.positions.p0.screen).toBe(start.id);
    // A lever's, as a migrated entry is written (Who: the party): no "Pick who it’s for first", and part of ▶ Run all.
    const lever = {
      ...newShapeEl('rect'),
      name: 'Lever',
      role: {
        class: 'interactable' as const,
        actions: [
          { id: 'go', do: 'move' as const, to: to(cave), who: 'party' as const },
          { id: 'n', do: 'note' as const, text: 'Creak' },
        ],
      },
    };
    start.slide.elements.push(lever);
    const lacts = objectActs(game, session, lever.id, run, null);
    expect(lacts.map((a) => [a.label, a.asks ?? ''])).toEqual([
      ['Go to Cave', ''],
      ['📝 Creak', ''],
      ['▶ Run all', ''],
    ]);
    expect(lacts[2].title).toBe('Every button above but 💬 Talk and 🛒 Shop, in order');
    app.live.blip = null;
    lacts[2].run();
    expect(st.positions.p0.screen).toBe(cave.id);
    // (A plain Go to a screen stays silent: the owner's answer (g).)
    expect(app.live.blip).toBeNull();
  });

  it('in one window a plain Go to a screen names it only once the party has stood on it: its label, its step and what it says', () => {
    const { game, session, start, cave, to, run } = doors();
    const lever = {
      ...newShapeEl('rect'),
      name: 'Lever',
      role: { class: 'interactable' as const, actions: [{ id: 'go', do: 'move' as const, to: to(cave), who: 'party' as const }] },
    };
    start.slide.elements.push(lever);
    const [go] = objectActs(game, session, lever.id, run, null, true);
    expect(go.label).toBe('Go to ? (not visited)');
    expect(go.run().text).toBe('Lever: Go to ? (not visited)');
    expect(session.actionLog?.at(-1)).toMatchObject({ text: 'Lever: Go to Cave (party)', quiet: 'Lever: Go to ? (not visited) (party)' });
    expect(objectActs(game, session, lever.id, run, null, true)[0].label).toBe('Go to Cave');
    expect(objectActs(game, session, lever.id, run, null, false)[0].label).toBe('Go to Cave');
  });
});

describe('± on a token (the card, the plates’ chips, the stage’s menu, a player’s menu)', () => {
  function counters() {
    const game = newGame();
    game.players = ['Ann', 'Bob'].map((name, i) => ({ id: `p${i}`, name, color: '#e6194b' }));
    game.statFields = [
      { ...newStatField('Pot'), id: 'pot', owner: 'game', start: 100, symbol: '🏦' },
      { ...newStatField('HP'), id: 'boss', owner: 'opponent', opponent: 'The Boss', start: 3, min: 0 },
      { ...newStatField('Doom'), id: 'doom', owner: 'game', audience: 'hidden', start: 7 },
      { ...newStatField('Tickets'), id: 'tix', start: 2 },
    ];
    return { game, session: newSession(game), f: Object.fromEntries(game.statFields.map((x) => [x.id, x])) };
  }
  /** A game or opponent token's menu (its plate, the 🏦 chip): the one token menu, for GAME_OWNER, asking in the strip. */
  const counterMenu = (game: Game, session: Session, f: StatField, oneWindow: boolean, set: () => void) =>
    tokenMenu(game, session, f, GAME_OWNER, { viewer: panelViewer(oneWindow), oneWindow, home: 'strip', selected: [], ask: (a) => a.what === 'set' && set() });

  it('is one step, worded by whose it is, and Ctrl+Z puts it back', () => {
    const { game, session, f } = counters();
    expect(bumpStat(game, session, GAME_OWNER, f.pot, 50)).toBeNull();
    expect(bumpStat(game, session, GAME_OWNER, f.boss, -1)).toBeNull();
    expect(bumpStat(game, session, 'p1', f.tix, 1)).toBeNull();
    expect(session.actionLog?.map((a) => a.text)).toEqual(['Pot +50', 'The Boss: HP −1', 'Bob: Tickets +1']);
    expect([statNumber(game, session, 'p0', f.pot), statNumber(game, session, 'p0', f.boss)]).toEqual([150, 2]);
    undoAction(session, game);
    undoAction(session, game);
    expect([statNumber(game, session, 'p0', f.pot), statNumber(game, session, 'p0', f.boss)]).toEqual([150, 3]);
  });

  it('a 🔒 token’s step says “a token changed” in one window; at its limit nothing is logged', () => {
    const { game, session, f } = counters();
    bumpStat(game, session, GAME_OWNER, f.doom, 1);
    expect(stepText(session.actionLog![0], true)).toBe('a token changed');
    expect(stepText(session.actionLog![0], false)).toBe('Doom +1');
    setStatNow(game, session, GAME_OWNER, f.boss, 0);
    expect(stepText(session.actionLog![1], false)).toBe('The Boss: HP = 0');
    expect(bumpStat(game, session, GAME_OWNER, f.boss, -1)).toBe('The Boss’s HP is already at its min (0)');
    expect(session.actionLog).toHaveLength(2);
  });

  it('the tools row’s chips and a game plate’s menu: in one window never a 🔒 token, and never its value', () => {
    const { game, session, f } = counters();
    expect(counterChips(game, session, false).map((x) => x.id)).toEqual(['pot', 'boss', 'doom']);
    expect(counterChips(game, session, true).map((x) => x.id)).toEqual(['pot', 'boss']);
    let asked = '';
    const menu = counterMenu(game, session, f.boss, true, () => (asked = 'boss'));
    expect(menu.map((m) => ('heading' in m ? m.heading : 'label' in m ? m.label : '—'))).toEqual([
      'The Boss: HP',
      '− 1',
      '＋ 1',
      '✎ Set…',
      '👁 Show on the plates',
    ]);
    (menu[1] as { onclick: () => void }).onclick();
    expect(statNumber(game, session, 'p0', f.boss)).toBe(2);
    (menu[3] as { onclick: () => void }).onclick();
    expect(asked).toBe('boss');
    expect(counterMenu(game, session, f.doom, true, () => {})).toEqual([]);
    expect(counterMenu(game, session, f.doom, false, () => {}).length).toBe(5);
  });

  it('a game plate’s 👁 shows its token on the plates for this show, as one step Undo takes back; then Hide from the plates', () => {
    const { game, session, f } = counters();
    const label = () => (counterMenu(game, session, f.doom, false, () => {}).at(-1) as { label: string }).label;
    expect(label()).toBe('👁 Show on the plates');
    (counterMenu(game, session, f.doom, false, () => {}).at(-1) as { onclick: () => void }).onclick();
    expect(session.shown).toEqual({ doom: true });
    expect(f.doom.onPlates).toBeUndefined();
    expect(label()).toBe('Hide from the plates');
    // Revealed: one window has its chip now, and its step's quiet words never named it.
    expect(counterChips(game, session, true).map((x) => x.id)).toEqual(['pot', 'boss', 'doom']);
    expect(session.actionLog?.at(-1)).toMatchObject({ text: 'Showed Doom on the plates', quiet: 'Showed 🔒 Token 1 on the plates' });
    undoAction(session, game);
    expect(session.shown?.doom).toBeUndefined();
    expect(label()).toBe('👁 Show on the plates');
    // Hide from the plates: one on them as the game has it is off them for the show.
    f.pot.onPlates = true;
    expect((counterMenu(game, session, f.pot, false, () => {}).at(-1) as { label: string }).label).toBe('Hide from the plates');
  });

  it('“Nothing but the score”: no 👁 Show on the plates (it would unmask a 🔒 token for nothing), but one shown already can be hidden', () => {
    const { game, session, f } = counters();
    game.settings.plates = 'none';
    expect(showItems(game, session, 'doom')).toEqual([]);
    expect(counterMenu(game, session, f.doom, false, () => {}).map((m) => ('label' in m ? m.label : ''))).not.toContain('👁 Show on the plates');
    session.shown = { doom: true };
    expect(showItems(game, session, 'doom').map((m) => m.label)).toEqual(['Hide from the plates']);
  });

  it('the round’s own plates: its Nothing but the score takes 👁 Show away; its list says what’s on them', () => {
    const { game, session, f } = counters();
    const round = newRound('Jeopardy!');
    game.rounds = [round];
    round.plates = 'none';
    expect(showItems(game, session, 'tix')).toEqual([]);
    // (The game's Nothing but the score doesn't, where the round picks its own.)
    game.settings.plates = 'none';
    round.plates = ['tix'];
    expect(showItems(game, session, 'tix').map((m) => m.label)).toEqual(['Hide from the plates']);
    expect(showItems(game, session, 'pot').map((m) => m.label)).toEqual(['👁 Show on the plates']);
    // (Ticked On the plates, but not in the round's list: off them here.)
    f.pot.onPlates = true;
    expect(showItems(game, session, 'pot').map((m) => m.label)).toEqual(['👁 Show on the plates']);
    // An empty list is none picked: 👁 Show still works.
    round.plates = [];
    expect(showItems(game, session, 'tix').map((m) => m.label)).toEqual(['👁 Show on the plates']);
  });

  it('👥 Players’ 🔒 as a button: what it asks, masked in one window, none once it’s shown or while the plates say nothing', () => {
    const { game, session, f } = counters();
    game.statFields!.push({ ...newStatField('Cursed ring'), id: 'ring', audience: 'holder', symbol: '💍', min: 0 });
    const ring = () => liveGame(game, session).statFields!.find((x) => x.id === 'ring')!;
    const doom = () => liveGame(game, session).statFields!.find((x) => x.id === 'doom')!;
    // With an audience window: by its name. A player's goes on the plates and sheets, the game's on the plates.
    expect(revealAsk(game, session, ring(), 'p0', false)).toEqual({
      label: '💍 Cursed ring',
      text: 'Reveal 💍 Cursed ring to viewers? It goes on the plates and sheets for every player holding it, for tonight only (Ctrl+Z takes it back).',
    });
    expect(revealAsk(game, session, doom(), GAME_OWNER, false)?.text).toBe(
      'Reveal Doom to viewers? It goes on the plates, for tonight only (Ctrl+Z takes it back).',
    );
    // One window: masked, numbered as everywhere ("🔒 Token 2": Doom is 1), never its name.
    const masked = revealAsk(game, session, ring(), 'p0', true)!;
    expect(masked.label).toBe('🔒 Token 2');
    expect(masked.text).toContain('Reveal 🔒 Token 2 to viewers?');
    expect(masked.text).not.toContain('Cursed');
    // A token viewers see, or a stat: no button.
    expect(revealAsk(game, session, f.tix, 'p0', true)).toBeNull();
    expect(revealAsk(game, session, { ...newStatField('Mood'), id: 'mood', type: 'text', audience: 'hidden' }, 'p0', true)).toBeNull();
    // Revealed (one step, Ctrl+Z takes it back): no 🔒 to click; undone, it asks again.
    expect(showNow(game, session, 'ring', true)).toBe(true);
    expect(session.actionLog?.at(-1)).toMatchObject({ text: 'Showed 💍 Cursed ring on the plates', quiet: 'Showed 🔒 Token 2 on the plates' });
    expect(revealAsk(game, session, ring(), 'p0', true)).toBeNull();
    undoAction(session, game);
    expect(session.shown?.ring).toBeUndefined();
    expect(revealAsk(game, session, ring(), 'p0', true)?.label).toBe('🔒 Token 2');
    // Nothing but the score: no 👁 Show on the plates in its menu, so its 🔒 is no button either.
    game.settings.plates = 'none';
    expect(revealAsk(game, session, ring(), 'p0', true)).toBeNull();
    expect(revealAsk(game, session, doom(), GAME_OWNER, false)).toBeNull();
  });

  it('one verb set: a token is headed by its symbol and name, never its value; the 🏦 chip lists every one, plated or not', () => {
    const { game, session, f } = counters();
    expect([f.pot, f.boss, f.tix].map(counterHeading)).toEqual(['🏦 Pot', 'The Boss: HP', 'Tickets']);
    expect(counterHeading({ ...f.tix, symbol: '$' })).toBe('Tickets');
    const pot = counterMenu(game, session, f.pot, false, () => {});
    expect(pot.map((m) => ('heading' in m ? m.heading : 'label' in m ? m.label : '—'))).toEqual(['🏦 Pot', '− 1', '＋ 1', '✎ Set…', '👁 Show on the plates']);
    expect(counterChips(game, session, false).map((x) => x.id)).toEqual(['pot', 'boss', 'doom']);
    // (Its plate on the stage or not, it stays on the chip: the chip never comes and goes. In one window never a 🔒 one.)
    f.pot.onPlates = true;
    expect(counterChips(game, session, false).map((x) => x.id)).toEqual(['pot', 'boss', 'doom']);
    expect(counterChips(game, session, true).map((x) => x.id)).toEqual(['pot', 'boss']);
    game.settings.plates = 'none';
    expect(counterChips(game, session, true).map((x) => x.id)).toEqual(['pot', 'boss']);
  });
});

describe('a player’s tokens, one line a token (HOST-UX-SPEC 4.4: their menu, their card, the Bank’s What Ann holds)', () => {
  function stocked() {
    const game = newGame();
    game.players = ['Ann', 'Bob'].map((name, i) => ({ id: `p${i}`, name, color: '#e6194b' }));
    game.statFields = [
      { ...newStatField('Tickets'), id: 'tix', symbol: '🎟', start: 2 },
      { ...newStatField('Potion'), id: 'pot', symbol: '🧪', min: 0, audience: 'sheet', onUse: [{ id: 'u1', do: 'score', amount: 5 }] },
      { ...newStatField('Elixir'), id: 'elx', min: 0, audience: 'sheet', spendCost: 2, onUse: [{ id: 'u2', do: 'score', amount: 5 }] },
      { ...newStatField('Helmet'), id: 'helmet', symbol: '⛑', min: 0, audience: 'sheet', spendCost: 0, wearable: { slot: 'head' } },
      { ...newStatField('Cursed ring'), id: 'ring', min: 0, audience: 'hidden', onUse: [{ id: 'u3', do: 'note', text: 'Boo' }] },
      { ...newStatField('Crown'), id: 'crown', symbol: '👑', min: 0, unique: true, audience: 'sheet' },
      { ...newStatField('Pot'), id: 'gpot', owner: 'game', start: 100 },
    ];
    const session = newSession(game);
    const f = Object.fromEntries(game.statFields.map((x) => [x.id, x])) as Record<string, StatField>;
    setStat(session, 'p0', f.pot, 2);
    setStat(session, 'p0', f.elx, 3);
    setStat(session, 'p0', f.helmet, 2);
    setStat(session, 'p0', f.ring, 1);
    setStat(session, 'p0', f.crown, 1);
    const said: string[] = [];
    const ctx = (oneWindow = false): TokenMenuCtx => ({
      viewer: panelViewer(oneWindow),
      oneWindow,
      home: 'card',
      selected: [],
      ask: () => {},
      say: (t) => said.push(t),
    });
    return { game, session, f, said, ctx };
  }
  const words = (ls: ReturnType<typeof tokenLines>) => ls.map((l) => `${l.label}${l.spend ? ` · ${l.spend.label}` : ''}`);

  it('one line a token they hold (a plain count at 0 too), its count, worn, a one of a kind by name; ▶ Spend where spending does something', () => {
    const { game, session, ctx } = stocked();
    session.worn = { p0: { helmet: 1, crown: 1 } };
    expect(words(tokenLines(game, session, 'p0', ctx()))).toEqual([
      '🎟 Tickets ×2',
      '🧪 Potion ×2 · ▶ Spend',
      'Elixir ×3 · ▶ Spend 2',
      '⛑ Helmet ×2 (1 worn)',
      'Cursed ring ×1 · ▶ Spend',
      '👑 Crown (worn)',
    ]);
    // (Bob holds none of them but his Tickets; never the game's Pot.)
    expect(words(tokenLines(game, session, 'p1', ctx()))).toEqual(['🎟 Tickets ×2']);
    expect(tokenLines(game, session, 'nobody', ctx())).toEqual([]);
  });

  it('▶ Spend on the line spends one, its words told; its tooltip says whose; the line’s menu is the token menu', () => {
    const { game, session, f, said, ctx } = stocked();
    const pot = tokenLines(game, session, 'p0', ctx()).find((l) => l.id === 'pot')!;
    expect(pot.spend).toMatchObject({ hint: 'Spend one of Ann’s 🧪 Potion', disabled: false });
    expect(pot.menu()[0]).toEqual({ heading: '🧪 Potion · Ann' });
    pot.spend!.onclick();
    expect([statNumber(game, session, 'p0', f.pot), score(session, 'p0')]).toEqual([1, 5]);
    expect(said).toHaveLength(1);
    expect(tokenLines(game, session, 'p0', ctx()).find((l) => l.id === 'pot')!.label).toBe('🧪 Potion ×1');
  });

  it('one window: no 🔒 token’s line (the menu’s masked lines and the card’s chips stand for it)', () => {
    const { game, session, ctx } = stocked();
    const lines = tokenLines(game, session, 'p0', ctx(true));
    expect(lines.map((l) => l.id)).toEqual(['tix', 'pot', 'elx', 'helmet', 'crown']);
    expect(JSON.stringify(words(lines))).not.toMatch(/Cursed/);
  });
});

describe('one token menu: the same lines in the same order from every home', () => {
  function stocked() {
    const game = newGame();
    game.players = ['Ann', 'Bob', 'Cy'].map((name, i) => ({ id: `p${i}`, name, color: '#e6194b' }));
    game.statFields = [
      { ...newStatField('Tickets'), id: 'tix', symbol: '🎟', start: 2 },
      { ...newStatField('Helmet'), id: 'helmet', symbol: '⛑', min: 0, audience: 'sheet', spendCost: 0, wearable: { slot: 'head' } },
      { ...newStatField('Cursed ring'), id: 'ring', min: 0, audience: 'hidden', start: 1, onUse: [{ id: 'u', do: 'note', text: 'Boo' }] },
      { ...newStatField('Crown'), id: 'crown', min: 0, unique: true },
      { ...newStatField('Pot'), id: 'pot', owner: 'game', start: 100, symbol: '🏦' },
    ];
    const session = newSession(game);
    const f = Object.fromEntries(game.statFields.map((x) => [x.id, x])) as Record<string, StatField>;
    setStat(session, 'p0', f.helmet, 2);
    setStat(session, 'p1', f.crown, 1);
    const asked: TokenAskReq[] = [];
    const said: string[] = [];
    const ctx = (oneWindow = false, more: Partial<TokenMenuCtx> = {}): TokenMenuCtx => ({
      viewer: panelViewer(oneWindow),
      oneWindow,
      home: 'card',
      selected: [],
      ask: (a) => asked.push(a),
      say: (t) => said.push(t),
      ...more,
    });
    return { game, session, f, asked, said, ctx };
  }
  const lines = (menu: ReturnType<typeof tokenMenu>) => menu.map((m) => ('heading' in m ? `# ${m.heading}` : 'label' in m ? m.label : '—'));
  const press = (menu: ReturnType<typeof tokenMenu>, label: string) =>
    (menu.find((m) => 'label' in m && m.label === label) as { onclick: () => void }).onclick();

  it('a player’s token: − 1 · ＋ 1 · ✎ Set…, ▶ Spend 1, Give to each other player, 👁 Show on the plates', () => {
    const { game, session, f, ctx } = stocked();
    expect(lines(tokenMenu(game, session, f.tix, 'p0', ctx()))).toEqual([
      '# 🎟 Tickets · Ann',
      '− 1',
      '＋ 1',
      '✎ Set…',
      '—',
      '▶ Spend 1',
      '—',
      'Give to Bob…',
      'Give to Cy…',
      '—',
      '👁 Show on the plates',
    ]);
    // (⬇ Drop here where they stand on an RPG screen.)
    expect(lines(tokenMenu(game, session, f.tix, 'p0', ctx(false, { pos: true })))).toContain('⬇ Drop here');
  });

  it('a token made up during the show that does nothing has no ▶ Spend line (it would be − 1 again); one that does keeps it', () => {
    const { game, session, ctx } = stocked();
    const mush = makeUpToken(session, 'Mushroom');
    setStat(session, 'p0', mush, 2);
    const menu = lines(tokenMenu(game, session, mush, 'p0', ctx()));
    expect(menu.slice(0, 4)).toEqual(['# Mushroom · Ann', '− 1', '＋ 1', '✎ Set…']);
    expect(menu.some((l) => l.startsWith('▶'))).toBe(false);
    mush.onUse = [{ id: 'u', do: 'note', text: 'Grow' }];
    expect(lines(tokenMenu(game, session, mush, 'p0', ctx())).some((l) => l.startsWith('▶ '))).toBe(true);
  });

  it('a token made up during the show has ✎ This token…, which asks its home for its box; not when it’s masked, nor a game’s token', () => {
    const { game, session, f, asked, ctx } = stocked();
    const mush = makeUpToken(session, 'Mushroom');
    setStat(session, 'p0', mush, 1);
    const menu = tokenMenu(game, session, mush, 'p0', ctx());
    expect(lines(menu).slice(-2)).toEqual(['✎ This token…', '💾 Keep for next time']);
    press(menu, '✎ This token…');
    expect(asked.at(-1)).toEqual({ what: 'edit', field: mush.id, player: 'p0' });
    expect(lines(tokenMenu(game, session, f.tix, 'p0', ctx()))).not.toContain('✎ This token…');
    mush.audience = 'hidden';
    expect(lines(tokenMenu(game, session, mush, 'p0', ctx(true)))).not.toContain('✎ This token…');
    expect(lines(tokenMenu(game, session, mush, 'p0', ctx()))).toContain('✎ This token…');
  });

  it('💾 Keep for next time writes tonight’s token into the editor’s game; then ✓ Kept, until it changes; another game open: nowhere', () => {
    const { game, session, ctx } = stocked();
    const was = app.game;
    try {
      app.game = clone(game);
      const mush = makeUpToken(session, 'Mushroom');
      const said: string[] = [];
      const c = { ...ctx(), say: (t: string) => said.push(t) };
      press(tokenMenu(game, session, mush, 'p0', c), '💾 Keep for next time');
      expect(said).toEqual(['Kept: “Mushroom” is in the game from now on']);
      expect(app.game.statFields!.filter((x) => x.name === 'Mushroom')).toHaveLength(1);
      expect(lines(tokenMenu(game, session, mush, 'p0', c))).toContain('✓ Kept for next time');
      changeTonight(game, session, mush.id, { ...draftOf(mush), name: 'Shroom' });
      press(tokenMenu(game, session, mush, 'p0', c), '💾 Keep for next time');
      expect(app.game.statFields!.filter((x) => x.name === 'Mushroom' || x.name === 'Shroom').map((x) => x.name)).toEqual(['Shroom']);
      app.game = { ...clone(game), id: 'another' };
      press(tokenMenu(game, session, mush, 'p0', c), '💾 Keep for next time');
      expect(said.at(-1)).toBe('The editor has a different game open, so there’s nowhere to keep it');
    } finally {
      app.game = was;
    }
  });

  it('each line is one step or asks its home: − 1 / ＋ 1 at once, ✎ Set… and Give to… (more than one) ask, ▶ Spend never asks', () => {
    const { game, session, f, asked, ctx } = stocked();
    press(tokenMenu(game, session, f.tix, 'p0', ctx()), '＋ 1');
    expect(statNumber(game, session, 'p0', f.tix)).toBe(3);
    press(tokenMenu(game, session, f.tix, 'p0', ctx()), '✎ Set…');
    press(tokenMenu(game, session, f.tix, 'p0', ctx()), 'Give to Bob…');
    expect(asked).toEqual([
      { what: 'set', field: 'tix', player: 'p0' },
      { what: 'give', field: 'tix', player: 'p0', to: 'p1' },
    ]);
    const steps = session.actionLog?.length ?? 0;
    press(tokenMenu(game, session, f.tix, 'p0', ctx()), '▶ Spend 1');
    expect(statNumber(game, session, 'p0', f.tix)).toBe(2);
    expect(session.actionLog).toHaveLength(steps + 1);
    expect(asked).toHaveLength(2);
  });

  it('kept gear: ▶ Use only when spending it does something; Wear and Take off, greyed by how many are worn', () => {
    const { game, session, f, ctx } = stocked();
    const menu = tokenMenu(game, session, f.helmet, 'p0', ctx());
    expect(lines(menu)).toEqual([
      '# ⛑ Helmet · Ann',
      '− 1',
      '＋ 1',
      '✎ Set…',
      '—',
      'Wear',
      'Take off',
      '—',
      'Give to Bob…',
      'Give to Cy…',
      '—',
      '👁 Show on the plates',
    ]);
    expect(menu.filter((m) => 'label' in m && m.disabled).map((m) => ('label' in m ? m.label : ''))).toEqual(['Take off']);
    f.helmet.onUse = [{ id: 'u2', do: 'note', text: 'Clang' }];
    expect(lines(tokenMenu(game, session, f.helmet, 'p0', ctx()))).toContain('▶ Use');
  });

  it('masked (one window): “🔒 Token 1”, the same lines whatever kind it is, nothing greyed, and nowhere its name', () => {
    const { game, session, f, ctx } = stocked();
    const menu = tokenMenu(game, session, f.ring, 'p0', ctx(true));
    expect(lines(menu)).toEqual([
      '# 🔒 Token 1',
      '− 1',
      '＋ 1',
      '✎ Set…',
      '—',
      '▶ Spend or use',
      'Wear',
      'Take off',
      '—',
      'Give to Bob…',
      'Give to Cy…',
      '—',
      '👁 Show on the plates',
    ]);
    expect(menu.some((m) => 'label' in m && m.disabled)).toBe(false);
    expect(JSON.stringify(menu)).not.toMatch(/Cursed|ring/);
    // (None held: the same lines, still nothing greyed.)
    setStat(session, 'p0', f.ring, 0);
    const none = tokenMenu(game, session, f.ring, 'p0', ctx(true));
    expect(lines(none)).toEqual(lines(menu));
    expect(none.some((m) => 'label' in m && m.disabled)).toBe(false);
    // (With an audience window, the host sees its name, and whose it is.)
    expect(lines(tokenMenu(game, session, f.ring, 'p0', ctx()))[0]).toBe('# Cursed ring · Ann');
  });

  it('one of a kind someone else holds: ＋ 1 asks to move it, never a second one', () => {
    const { game, session, f, asked, ctx } = stocked();
    press(tokenMenu(game, session, f.crown, 'p0', ctx()), '＋ 1');
    expect(asked).toEqual([{ what: 'move', field: 'crown', player: 'p0' }]);
    expect(statNumber(game, session, 'p0', f.crown)).toBe(0);
    const q = tokenQuestion(game, session, asked[0], { viewer: panelViewer(false), oneWindow: false, home: 'card' })!;
    expect(q.ok).toBe('Move');
    expect(q.text).toContain('Bob has');
    q.onok('');
    expect([statNumber(game, session, 'p0', f.crown), statNumber(game, session, 'p1', f.crown)]).toEqual([1, 0]);
  });

  it('a 💠 Prize someone else holds: the strip’s yes moves it and notes the give, in one step; the tile closed, nothing to ask', () => {
    const { game, session, clue, f } = prizeShow();
    setStat(session, 'b', f.mario, 1);
    const ask: TokenAskReq = { what: 'move', field: 'mario', player: 'c', prize: { item: 'p-mario', clue: clue.id } };
    const asking = () => tokenQuestion(game, session, ask, { viewer: panelViewer(false), oneWindow: false, home: 'strip' });
    expect(asking()).toMatchObject({ text: 'Bob has Mario: move to Cy?', ok: 'Move' });
    expect(asking()!.onok('')).toBeNull();
    expect(['a', 'b', 'c'].map((p) => statNumber(game, session, p, f.mario))).toEqual([0, 0, 1]);
    expect(session.prizes?.['p-mario']).toMatchObject([{ clue: clue.id, to: 'c', token: 'mario', n: 1, from: 'b' }]);
    expect(session.actionLog).toHaveLength(1);
    expect(asking()).toBeNull();
    undoAction(session, game);
    expect(session.prizes?.['p-mario']).toBeUndefined();
    expect(asking()).not.toBeNull();
    backToBoard(session, game, { markUsed: false });
    expect(asking()).toBeNull();
  });

  it('every question of a 🔒 token, asked with the audience window, is masked once this is the one window', () => {
    const { game, session, f, asked, ctx } = stocked();
    f.crown.audience = 'hidden';
    press(tokenMenu(game, session, f.crown, 'p0', ctx()), '＋ 1');
    const asks = [
      asked[0],
      { what: 'set', field: 'ring', player: 'p0' },
      { what: 'give', field: 'ring', player: 'p0', to: 'p1' },
      { what: 'drop', field: 'ring', player: 'p0' },
    ] as const;
    const words = (oneWindow: boolean) =>
      asks.map((a) => {
        const { text, field, value } = tokenQuestion(game, session, a, { viewer: panelViewer(oneWindow), oneWindow, home: 'strip' })!;
        return [text, field, value].join(' ');
      });
    const named = new RegExp(`${f.crown.name}|${f.ring.name}`);
    for (const w of words(false)) expect(w).toMatch(named);
    for (const w of words(true)) {
      expect(w).not.toMatch(named);
      expect(w).toContain('🔒 Token');
    }
    // (Nor who holds it.)
    expect(words(true)[0]).not.toContain('Bob');
    // (Taken from Bob meanwhile: nothing to move.)
    setStat(session, 'p1', f.crown, 0);
    expect(tokenQuestion(game, session, asked[0], { viewer: panelViewer(false), oneWindow: false, home: 'strip' })).toBeNull();
  });

  it('a game’s token (the owner matrix): only − 1 · ＋ 1 · ✎ Set… · 👁, and none for a 🔒 one in one window', () => {
    const { game, session, f, ctx } = stocked();
    const menu = tokenMenu(game, session, f.pot, GAME_OWNER, ctx(false, { home: 'strip' }));
    expect(lines(menu)).toEqual(['# 🏦 Pot', '− 1', '＋ 1', '✎ Set…', '👁 Show on the plates']);
    // (Its hints name it as before, without its symbol; a player's hints by the token alone.)
    expect(menu.flatMap((m) => ('hint' in m && m.hint?.startsWith('One') ? [m.hint] : []))).toEqual(['One less (Pot)', 'One more (Pot)']);
    expect(tokenMenu(game, session, f.tix, 'p0', ctx()).flatMap((m) => ('hint' in m && m.hint?.startsWith('One') ? [m.hint] : []))).toEqual([
      'One less (🎟 Tickets)',
      'One more (🎟 Tickets)',
    ]);
    f.pot.audience = 'hidden';
    expect(tokenMenu(game, session, f.pot, GAME_OWNER, ctx(true, { home: 'strip' }))).toEqual([]);
  });

  it('“Nothing but the score”: no 👁 unless it’s shown already', () => {
    const { game, session, f, ctx } = stocked();
    game.settings.plates = 'none';
    expect(lines(tokenMenu(game, session, f.tix, 'p0', ctx()))).not.toContain('👁 Show on the plates');
    session.shown = { tix: true };
    expect(lines(tokenMenu(game, session, f.tix, 'p0', ctx()))).toContain('Hide from the plates');
  });

  it('its questions: never the value it has, a 🔒 one named as the menu names it; the card asks numbers in a spin box', () => {
    const { game, session, ctx } = stocked();
    const { viewer, oneWindow } = ctx(true);
    const set = tokenQuestion(game, session, { what: 'set', field: 'ring', player: 'p0' }, { viewer, oneWindow, home: 'card' })!;
    expect([set.text, set.field, set.number, set.value]).toEqual(['Ann’s new 🔒 Token 1:', 'Ann’s 🔒 Token 1', true, undefined]);
    expect(tokenQuestion(game, session, { what: 'set', field: 'tix', player: 'p0' }, { viewer, oneWindow, home: 'strip' })!.number).toBe(false);
    expect(tokenQuestion(game, session, { what: 'set', field: 'pot', player: GAME_OWNER }, { viewer, oneWindow, home: 'strip' })!.text).toBe(
      'Pot’s new value:',
    );
    const give = tokenQuestion(game, session, { what: 'give', field: 'ring', player: 'p0', to: 'p1' }, { viewer, oneWindow, home: 'strip' })!;
    expect([give.text, give.number, give.value]).toEqual(['How many 🔒 Token 1 does Ann give Bob?', true, '1']);
    set.onok('5');
    expect(
      statNumber(
        game,
        session,
        'p0',
        game.statFields!.find((x) => x.id === 'ring')!,
      ),
    ).toBe(5);
    expect(tokenQuestion(game, session, { what: 'set', field: 'ring', player: 'zz' }, { viewer, oneWindow, home: 'card' })).toBeNull();
  });
});

describe('Convert in 👥 Players: score to any token the players hold and back, for the players picked, as one step', () => {
  function bank(audience: 'sheet' | 'hidden' = 'sheet') {
    const game = newGame();
    game.players = ['Ann', 'Bob', 'Cat'].map((name, i) => ({ id: `p${i}`, name, color: '#e6194b' }));
    const gold = { ...newStatField('Gold'), id: 'gold', symbol: '🪙', start: 5, min: 0, max: 50, audience, neverDown: true as const };
    game.statFields = [gold];
    const session = newSession(game);
    session.players.forEach((p, i) => (p.startScore = [100, 30, 200][i]));
    return { game, session, gold };
  }
  const scores = (session: Session) => session.players.map((p) => score(session, p.id));

  it('converts for each one picked in one step Ctrl+Z takes back, leaving out who can’t, and says why', () => {
    const { game, session, gold } = bank();
    const said = convertNow(game, session, ['p0', 'p1', 'p2'], gold, 40, true, PANEL_VIEWER);
    expect(scores(session)).toEqual([60, 30, 160]);
    expect(['p0', 'p1', 'p2'].map((id) => statNumber(game, session, id, gold))).toEqual([45, 5, 45]);
    expect(said).toBe('Bob only has $30');
    expect(session.actionLog).toHaveLength(1);
    expect(session.actionLog![0].text).toBe('Ann: $40 score → 🪙40 · Cat: $40 score → 🪙40');
    undoAction(session, game);
    expect(scores(session)).toEqual([100, 30, 200]);
    expect(statNumber(game, session, 'p0', gold)).toBe(5);
  });

  it('only what fits under the max goes (the rest stays as score); back to score never goes below the min', () => {
    const { game, session, gold } = bank();
    expect(convertNow(game, session, ['p2'], gold, 100, true, PANEL_VIEWER)).toBe('Only 🪙45 fit for Cat (Gold goes up to 🪙50): the rest stays as score');
    expect([score(session, 'p2'), statNumber(game, session, 'p2', gold)]).toEqual([155, 50]);
    // (Never going down from play doesn't hold a convert back: it isn't play.)
    expect(convertNow(game, session, ['p0', 'p2'], gold, 10, false, PANEL_VIEWER)).toBe('Ann only has 🪙5 to convert');
    expect([score(session, 'p2'), statNumber(game, session, 'p2', gold)]).toEqual([165, 40]);
    // Nobody can: no step at all.
    const steps = session.actionLog!.length;
    expect(convertNow(game, session, ['p1'], gold, 31, true, PANEL_VIEWER)).toBe('Bob only has $30');
    expect(session.actionLog).toHaveLength(steps);
  });

  it('a 🔒 host-only token: in one window its step says “a token changed”, and what it tells gives no amount of it', () => {
    const { game, session, gold } = bank('hidden');
    expect(convertNow(game, session, ['p1'], gold, 10, false, STAGE_VIEWER)).toBe('Bob doesn’t have that much to convert');
    convertNow(game, session, ['p0'], gold, 20, true, STAGE_VIEWER);
    const step = session.actionLog!.at(-1)!;
    expect(stepText(step, false)).toBe('Ann: $20 score → 🪙20');
    expect(stepText(step, true)).toBe('Ann: $20 score converted, a token changed');
    expect(session.scoreLog.at(-1)?.quiet).toBe('Converted: a token changed');
  });

  it('into a one-of-a-kind token nobody holds: only the first one picked gets it, the others keep their score', () => {
    const { game, session } = bank();
    const mario: StatField = { ...newStatField('Mario'), id: 'mario', min: 0, max: 1, unique: true, audience: 'sheet' };
    game.statFields!.push(mario);
    expect(convertNow(game, session, ['p0', 'p2'], mario, 1, true, PANEL_VIEWER)).toBe('Ann has Mario: not given');
    expect(['p0', 'p2'].map((id) => statNumber(game, session, id, mario))).toEqual([1, 0]);
    expect([score(session, 'p0'), score(session, 'p2')]).toEqual([99, 200]);
    // Masked: neither its name nor who holds it.
    undoAction(session, game);
    mario.audience = 'hidden';
    expect(convertNow(game, session, ['p0', 'p2'], mario, 1, true, PANEL_VIEWER)).toBe('Cat: a token: not given');
    expect(['p0', 'p2'].map((id) => statNumber(game, session, id, mario))).toEqual([1, 0]);
  });
});

describe('🙈 Hidden here on an RPG screen (the row, ✨ Show all and Q)', () => {
  it('lists the followed screen’s hidden objects (every party’s in split view), shows the next in order, all, and hides them again', () => {
    const { game, session, st, beach } = withBeach();
    const screen = game.worlds![0].maps[0].screens[0];
    const chest = { ...newShapeEl('rect'), id: 'chest', name: 'Chest', secret: true };
    const bridge = { ...newShapeEl('rect'), id: 'bridge', name: 'Bridge' };
    const arrival = { ...newShapeEl('rect'), id: 'arr', name: 'Arrival', secret: true, role: { class: 'spawn' as const } };
    screen.slide.elements.push(chest, bridge, arrival);
    const gem = { ...newShapeEl('rect'), id: 'gem', name: 'Gem', secret: true };
    game.worlds![0].maps[0].screens.find((x) => x.id === beach.screen)!.slide.elements.push(gem);
    const ids = () => hiddenObjectsHere(game, session).map((h) => h.el.id);
    // Made hidden, on the screen viewers follow (not an arrival point: viewers never see it anyway).
    expect(ids()).toEqual(['chest']);
    // The bridge collapses: hidden now, so it's in the row too, after what was made hidden ahead of it in its order.
    setObjectShown(game, session, 'bridge', false);
    expect(ids()).toEqual(['chest', 'bridge']);
    // One window names neither (numbered as made: the bridge after the chest); two windows do.
    expect(['chest', 'bridge'].map((id) => objectRowLabel(game, session, id, true))).toEqual(['🙈 Hidden object 1', '🙈 Hidden object 2']);
    expect(objectRowLabel(game, session, 'chest', false)).toBe('Chest');
    // Q: the next in the row, as its card's button does (its step quiet in one window).
    expect(showNext(game, session, undefined, [])).toBe(1);
    expect([stepText(session.actionLog!.at(-1)!, false), stepText(session.actionLog!.at(-1)!, true)]).toEqual(['Show Chest', 'Show a hidden object']);
    expect(objectRowLabel(game, session, 'chest', true)).toBe('Chest');
    // Split view: the other party's screen joins the row (the followed party's first, as the stage shows them).
    st.positions.p2 = { ...beach, x: 900, y: 500 };
    splitParty(st, ['p2']);
    st.split = true;
    expect(ids()).toEqual(['gem', 'chest', 'bridge']);
    expect(hereRow(game, session, undefined, []).map((h) => h.kind)).toEqual(['object', 'object', 'object']);
    // ✨ Show all: one step. Shown, the bridge (never secret) is as it was made: it leaves the row, so 🙈 Hide them all
    // again puts back only what was made hidden, and the record is empty again.
    expect(showAll(game, session, undefined, [])).toBe(2);
    expect(session.actionLog!.at(-1)!.text).toBe('Show 2 objects');
    expect(showNext(game, session, undefined, [])).toBe(-1);
    expect(ids()).toEqual(['gem', 'chest']);
    expect(hideAllAgain(game, session, undefined, [])).toBe(2);
    expect(session.actionLog!.at(-1)!.text).toBe('Hide 2 objects again');
    expect(shownBesidesScreens(session)).toEqual({});
    // Undone: all shown again (the bridge, never secret, leaves the row once it's shown).
    undoAction(session);
    expect(ids()).toEqual(['gem', 'chest']);
  });
});

describe('👁 Show on map / 🙈 Hide from map for a screen (merges spec round 2, §M.2)', () => {
  it('is one step in plain words; one window never names a screen nobody has visited; a map hidden from viewers says so', () => {
    const { game, session } = setup();
    const world = game.worlds![0];
    const map = world.maps[0];
    const cave = addScreenBeside(map, map.screens[0], 'e', 'Cave')!;
    const ref = { map: map.id, screen: cave.id };
    const on = () => mapState(objectSeen(session, world.id), session.worlds![world.id], map, cave);
    // Not visited, not found: 👁 Show on map. One window's words don't name it; the step keeps both.
    const item = screenShownItem(session, world, ref, true, () => {})!;
    expect([item.label, item.disabled]).toEqual(['👁 Show on map', false]);
    expect(setScreenShown(session, world, ref, true, true)).toBe('Show ? (not visited) on the map');
    expect(on()).toBe('discovered');
    const step = session.actionLog!.at(-1)!;
    expect([stepText(step, false), stepText(step, true)]).toEqual(['Show Cave on the map', 'Show ? (not visited) on the map']);
    expect(Object.keys(JSON.parse(step.before))).toEqual([`reveals:screen:${world.id}`]);
    expect(screenShownItem(session, world, ref, false, () => {})!.label).toBe('🙈 Hide from map');
    // Hidden again (two windows: named), then Undo brings it back.
    expect(setScreenShown(session, world, ref, false, false)).toBe('Hide Cave from the map');
    expect(on()).toBeNull();
    undoAction(session, game);
    expect(on()).toBe('discovered');
    // A visited screen hidden: one window names it (viewers have been there).
    const start = { map: map.id, screen: map.screens[0].id };
    expect(setScreenShown(session, world, start, false, true)).toBe('Hide Start from the map');
    // A map hidden from viewers: greyed, and it says why.
    map.visibility = 'hidden';
    const off = screenShownItem(session, world, ref, true, () => {})!;
    expect([off.disabled, off.hint]).toEqual([true, MAP_HIDDEN]);
    expect(setScreenShown(session, world, ref, true, true)).toBe(MAP_HIDDEN);
  });
});

describe('an object’s button aimed at a map screen (merges spec round 2, §M.3.6)', () => {
  it('one window: its label, what it tells the host and its step say “? (not visited)” until the party has been there', () => {
    const { game, session, st } = setup();
    const world = game.worlds![0];
    const map = world.maps[0];
    const cave = addScreenBeside(map, map.screens[0], 'e', 'Cave')!;
    const sign = { ...newShapeEl('rect'), name: 'Old map' };
    sign.role = { class: 'interactable', actions: [{ id: 'x', do: 'reveal', screen: { map: map.id, screen: cave.id } }] };
    map.screens[0].slide.elements.push(sign);
    const run = { live: newLive(), selected: [] };
    expect(objectActs(game, session, sign.id, run, null).map((a) => a.label)).toEqual(['Show Cave on the map']);
    const [act] = objectActs(game, session, sign.id, run, null, true);
    expect(act.label).toBe('Show ? (not visited) on the map');
    expect(act.run().text).toBe('Old map: Show ? (not visited) on the map');
    const step = session.actionLog!.at(-1)!;
    expect([stepText(step, false), stepText(step, true)]).toEqual(['Old map: Show Cave on the map', 'Old map: Show ? (not visited) on the map']);
    expect(mapState(objectSeen(session, world.id), session.worlds![world.id], map, cave)).toBe('discovered');
    // Been there: named.
    st.knowledge[cave.id] = 'visited';
    expect(objectActs(game, session, sign.id, run, null, true)[0].label).toBe('Show Cave on the map');
  });

  it('one window, once the party has been there: what it tells the host and its step keep the object’s name', () => {
    const { game, session, st } = setup();
    const map = game.worlds![0].maps[0];
    const cave = addScreenBeside(map, map.screens[0], 'e', 'Cave')!;
    st.knowledge[cave.id] = 'visited';
    const sign = { ...newShapeEl('rect'), name: 'Old map' };
    sign.role = { class: 'interactable', actions: [{ id: 'x', do: 'hide', screen: { map: map.id, screen: cave.id } }] };
    map.screens[0].slide.elements.push(sign);
    const [act] = objectActs(game, session, sign.id, { live: newLive(), selected: [] }, null, true);
    expect(act.label).toBe('Hide Cave from the map');
    const before = session.actionLog?.length ?? 0;
    expect(act.run().text).toBe('Old map: Hide Cave from the map');
    expect(session.actionLog!.length).toBe(before + 1);
    const step = session.actionLog!.at(-1)!;
    expect([stepText(step, false), stepText(step, true)]).toEqual(['Old map: Hide Cave from the map', 'Old map: Hide Cave from the map']);
  });
});

describe('a 💬 Talk pop-up’s title in the host panel (talkTitle)', () => {
  /** A hidden character with a dialogue on the start screen, its 💬 Talk pressed: the pop-up up now. */
  function talked(oneWindow = true) {
    const s = setup();
    const screen = s.game.worlds![0].maps[0].screens[0];
    const npc: SlideElement = {
      ...newShapeEl('rect'),
      name: 'Secret Assassin',
      secret: true,
      role: { class: 'npc', actions: [{ id: 't', do: 'popup', slide: textSlide('Boo'), talk: true }] },
    };
    screen.slide.elements.push(npc);
    const live = newLive();
    objectActs(s.game, s.session, npc.id, { live, selected: [] }, ['p0'], oneWindow)
      .find((a) => a.label === '💬 Talk')!
      .run();
    const o = live.overlay as Extract<NonNullable<typeof live.overlay>, { kind: 'popup' }>;
    return { ...s, screen, npc, o };
  }

  it('one window: a name-secret character’s pop-up is titled by its alias, its name once it’s shown; two windows: its name', () => {
    const { game, session, npc, o } = talked();
    expect(o).toMatchObject({ kind: 'popup', title: 'Secret Assassin', from: { world: game.worlds![0].id, el: npc.id } });
    expect(talkTitle(game, session, o, true)).toBe('🙈 Hidden object 1');
    expect(talkTitle(game, session, o, false)).toBe('Secret Assassin');
    // 👁 Shown mid-pop-up: its name comes back.
    setObjectShown(game, session, npc.id, true);
    expect(talkTitle(game, session, o, true)).toBe('Secret Assassin');
  });

  it('one window: a hidden one with no alias is “A hidden object”', () => {
    const { game, session, o, npc } = talked();
    // (An object with no name nor kind gets no alias: hiddenNames numbers only named ones.)
    npc.name = '';
    delete npc.role;
    expect(talkTitle(game, session, o, true)).toBe('A hidden object');
  });

  it('one window: an object that can’t be found any more is “Pop-up slide”, never its saved name', () => {
    // Removed in play (🗑 Remove).
    const a = talked();
    removeObject(a.game, a.session, a.npc.id);
    expect(talkTitle(a.game, a.session, a.o, true)).toBe('Pop-up slide');
    expect(talkTitle(a.game, a.session, a.o, false)).toBe('Secret Assassin');
    // Taken off its screen (✎ Improvise).
    const b = talked();
    b.screen.slide.elements = b.screen.slide.elements.filter((e) => e.id !== b.npc.id);
    expect(talkTitle(b.game, b.session, b.o, true)).toBe('Pop-up slide');
    // Another world's, or no RPG round up.
    const c = talked();
    expect(talkTitle(c.game, c.session, { ...c.o, from: { world: 'elsewhere', el: c.npc.id } }, true)).toBe('Pop-up slide');
    c.session.phase = 'board';
    expect(talkTitle(c.game, c.session, c.o, true)).toBe('Pop-up slide');
  });

  it('a pop-up with no object (a plain Show a slide) is “Pop-up slide”; a Talk saved without its object is too, in one window', () => {
    const { game, session } = setup();
    expect(talkTitle(game, session, {}, true)).toBe('Pop-up slide');
    expect(talkTitle(game, session, {}, false)).toBe('Pop-up slide');
    // (Its object can't be told, so whether it's a secret can't either: two windows still show it.)
    expect(talkTitle(game, session, { title: 'Secret Assassin' }, true)).toBe('Pop-up slide');
    expect(talkTitle(game, session, { title: 'Secret Assassin' }, false)).toBe('Secret Assassin');
  });
});

describe('an RPG object’s 🛒 Open a shop buttons on its card', () => {
  it('one is “🛒 Shop”, two are named by their shops; one whose shop is gone is greyed out with its hint; ▶ Run all skips them', () => {
    const { game, session } = setup();
    const screen = game.worlds![0].maps[0].screens[0];
    game.shops = [
      { id: 'm', name: 'Market', currency: 'gold', stock: [] },
      { id: 't', name: 'Tavern', currency: 'gold', stock: [] },
    ];
    const keeper: SlideElement = {
      ...newShapeEl('rect'),
      name: 'Keeper',
      role: {
        class: 'npc',
        actions: [
          { id: 'a', do: 'shop', shop: 'm' },
          { id: 'b', do: 'shop', shop: 't' },
          { id: 'c', do: 'score', amount: 100, who: 'ask' },
        ],
      },
    };
    screen.slide.elements.push(keeper);
    const run = { live: newLive(), selected: [] };
    const labels = () => objectActs(game, session, keeper.id, run, null).map((a) => a.label);
    // (One runnable button left: no ▶ Run all.)
    expect(labels()).toEqual(['🛒 Market', '🛒 Tavern', '+$100 → ?']);
    keeper.role!.actions = keeper.role!.actions!.filter((a) => a.id !== 'b');
    expect(labels()).toEqual(['🛒 Shop', '+$100 → ?']);
    game.shops = [];
    const [gone] = objectActs(game, session, keeper.id, run, null);
    expect(gone).toMatchObject({ label: '🛒 Shop', disabled: true, title: 'That shop no longer exists: pick another with ✎ Edit' });
    expect(gone.run().text).toBe('That shop no longer exists: pick another with ✎ Edit');
    expect(run.live.overlay).toBeNull();
    // One added while the game had no shops has none chosen: greyed out, saying so.
    keeper.role!.actions![0] = { id: 'a', do: 'shop', shop: '' };
    const [none] = objectActs(game, session, keeper.id, run, null);
    expect(none).toMatchObject({ label: '🛒 Shop', disabled: true, title: 'No shop chosen: pick one with ✎ Edit' });
    expect(none.run().text).toBe('No shop chosen: pick one with ✎ Edit');
    expect(run.live.overlay).toBeNull();
  });
});

describe('🏦 the Bank’s gives (TOKEN-BANK-SPEC C.5, C.8)', () => {
  /** Ann (a), Bob (b), Cy (c): 🎟 Tickets (at most 5), Mario (one of a kind), a 🔒 Ring (host only, one of a kind), a 🔒 Charm (host only, at most 2), Pot (the game's). */
  function bank() {
    const game = newGame();
    game.players = ['Ann', 'Bob', 'Cy'].map((name) => ({ id: name[0].toLowerCase(), name, color: '#e6194b' }));
    const tok = (id: string, name: string, more: Partial<StatField> = {}): StatField => ({ ...newStatField(name), id, min: 0, audience: 'sheet', ...more });
    game.statFields = [
      tok('tix', 'Tickets', { symbol: '🎟', max: 5 }),
      tok('mario', 'Mario', { unique: true, max: 1 }),
      tok('ring', 'Ring', { unique: true, max: 1, audience: 'hidden' }),
      tok('charm', 'Charm', { max: 2, audience: 'hidden' }),
      { ...newStatField('Pot'), id: 'pot', owner: 'game', audience: 'sheet' },
    ];
    const session = newSession(game);
    const count = (id: string, f: string) =>
      statNumber(
        game,
        session,
        id,
        game.statFields!.find((x) => x.id === f)!,
      );
    const steps = () => session.actionLog?.length ?? 0;
    return { game, session, count, steps };
  }
  const two = { viewer: HOST_VIEWER_, oneWindow: false };
  const one = { viewer: PANEL_VIEWER, oneWindow: true };

  it('a count, one picked: they get that many, one step, its words', () => {
    const { game, session, count, steps } = bank();
    expect(bankGive(game, session, 'tix', ['a'], 2, two)).toEqual({ say: 'Ann: Tickets +2' });
    expect(count('a', 'tix')).toBe(2);
    expect(steps()).toBe(1);
    setStat(session, 'a', game.statFields![0], 5);
    expect(bankGive(game, session, 'tix', ['a'], 1, two)).toEqual({ say: 'Ann can’t carry any more Tickets (at most 🎟5)' });
  });

  it('a count, several picked: one step for them all; the full ones named; nobody picked asks who', () => {
    const { game, session, count, steps } = bank();
    expect(bankGive(game, session, 'tix', ['a', 'b', 'c'], 2, two)).toEqual({ say: '🎟 Tickets +2: Ann, Bob and Cy' });
    expect(steps()).toBe(1);
    undoAction(session, game);
    expect(['a', 'b', 'c'].map((id) => count(id, 'tix'))).toEqual([0, 0, 0]);
    setStat(session, 'c', game.statFields![0], 5);
    expect(bankGive(game, session, 'tix', ['a', 'b', 'c'], 1, two)).toEqual({ say: 'Cy can’t carry any more Tickets (at most 🎟5): Ann and Bob got theirs' });
    expect(bankGive(game, session, 'tix', [], 1, two)).toEqual({ say: 'Click who gets it first' });
    expect(bankGive(game, session, 'pot', ['a'], 1, two)).toEqual({ say: null });
  });

  it('one of a kind: not held, given; held by another, asked (Shift: moved at once); held by them, or several picked, not given', () => {
    const { game, session, count } = bank();
    expect(bankGive(game, session, 'mario', ['a'], 5, two)).toEqual({ say: 'Ann: Mario +1' });
    expect(bankGive(game, session, 'mario', ['a'], 1, two)).toEqual({ say: 'Ann already has Mario' });
    expect(bankGive(game, session, 'mario', ['b'], 1, two)).toEqual({ ask: { what: 'move', field: 'mario', player: 'b' } });
    expect(count('a', 'mario')).toBe(1);
    expect(bankGive(game, session, 'mario', ['b'], 1, { ...two, move: true })).toEqual({ say: 'Ann gives Mario to Bob' });
    expect([count('a', 'mario'), count('b', 'mario')]).toEqual([0, 1]);
    expect(bankGive(game, session, 'mario', ['a', 'c'], 1, two)).toEqual({ say: 'Mario is one of a kind: pick one player' });
    expect(bankGive(game, session, 'mario', ['a', 'c'], 1, { ...two, teams: true })).toEqual({ say: 'Mario is one of a kind: pick one team' });
    // Its holder taken out of the game: not given to anyone, with Shift or without.
    removePlayer(session, 'b', game);
    expect(bankGive(game, session, 'mario', ['a'], 1, two)).toEqual({ say: 'Bob has Mario: not given' });
    expect(bankGive(game, session, 'mario', ['a'], 1, { ...two, move: true })).toEqual({ say: 'Bob has Mario: not given' });
  });

  it('masked (one window): the same refusal for each of the four causes, never a question; Shift moves it with “tokens changed”', () => {
    const { game, session, count } = bank();

    const charm = game.statFields![3];
    // Given: the step's quiet words.
    expect(bankGive(game, session, 'ring', ['a'], 1, one)).toEqual({ say: 'Ann’s tokens changed' });
    // 1. Someone else has the one of a kind.
    expect(bankGive(game, session, 'ring', ['b'], 1, one)).toEqual({ say: '🔒 Token 1 wasn’t given to Bob' });
    // 2. They have it already.
    expect(bankGive(game, session, 'ring', ['a'], 1, one)).toEqual({ say: '🔒 Token 1 wasn’t given to Ann' });
    // 3. At its max.
    setStat(session, 'c', charm, 2);
    expect(bankGive(game, session, 'charm', ['c'], 1, one)).toEqual({ say: '🔒 Token 2 wasn’t given to Cy' });
    // Shift+click: the one of a kind moves, in the same words as a give.
    expect(bankGive(game, session, 'ring', ['b'], 1, { ...one, move: true })).toEqual({ say: 'Bob’s tokens changed' });
    expect([count('a', 'ring'), count('b', 'ring')]).toEqual([0, 1]);
    // 4. Its holder is out of the game: not even with Shift.
    removePlayer(session, 'b', game);
    expect(bankGive(game, session, 'ring', ['a'], 1, { ...one, move: true })).toEqual({ say: '🔒 Token 1 wasn’t given to Ann' });
    // Several picked: one set of words for every kind.
    expect(bankGive(game, session, 'charm', ['a', 'c'], 1, one)).toEqual({ say: 'A 🔒 token goes to one player at a time: pick one' });
    expect(bankGive(game, session, 'ring', ['a', 'c'], 1, { ...one, teams: true })).toEqual({ say: 'A 🔒 token goes to one team at a time: pick one' });
  });

  it('with 🫣 Peek on (the host’s eyes in one window), plain words and the move question', () => {
    const { game, session } = bank();
    const peek = { viewer: HOST_VIEWER_, oneWindow: true };
    expect(bankGive(game, session, 'ring', ['a'], 1, peek)).toEqual({ say: 'Ann: Ring +1' });
    expect(bankGive(game, session, 'ring', ['b'], 1, peek)).toEqual({ ask: { what: 'move', field: 'ring', player: 'b' } });
  });

  it('＋ New token…: a token for tonight, one each for the players picked, one step', () => {
    const { game, session, steps } = bank();
    expect(bankMake(game, session, nb('  Sticker '), ['a', 'b'], two)).toEqual({ say: 'Ann and Bob get Sticker (new)' });
    expect(steps()).toBe(1);
    const f = session.madeUp![0];
    expect(f.name).toBe('Sticker');
    expect([statNumber(liveGame(game, session), session, 'a', f), statNumber(liveGame(game, session), session, 'b', f)]).toEqual([1, 1]);
    // (Tonight's own, any case: given again under its name.)
    expect(bankMake(game, session, nb('sticker'), ['c'], two)).toEqual({ say: 'Cy gets Sticker' });
    expect(session.madeUp).toHaveLength(1);
    expect(bankMake(game, session, nb(''), ['a'], two)).toBeNull();
    expect(bankMake(game, session, nb('Rock'), [], two)).toEqual({ say: 'Click who gets it first' });
    undoAction(session, game);
    undoAction(session, game);
    expect(session.madeUp).toBeUndefined();
  });

  it('a new name the game has gives that token, as the Bank gives it: no second one made (HOST-UX-SPEC 1.7)', () => {
    const { game, session, count, steps } = bank();
    expect(bankMake(game, session, nb('tickets'), ['a', 'b'], two)).toEqual({ say: '“Tickets” is a token already: Ann and Bob get it' });
    expect([count('a', 'tix'), count('b', 'tix'), steps(), session.madeUp]).toEqual([1, 1, 1, undefined]);
    // One of a kind: to one; held by another, the Bank's question (Shift: moved at once).
    expect(bankMake(game, session, nb('Mario'), ['a'], two)).toEqual({ say: '“Mario” is a token already: Ann gets it' });
    expect(bankMake(game, session, nb('Mario'), ['b'], two)).toEqual({ ask: { what: 'move', field: 'mario', player: 'b' } });
    expect(bankMake(game, session, nb('MARIO'), ['b'], { ...two, move: true })).toEqual({ say: '“Mario” is a token already: Bob gets it' });
    expect([count('a', 'mario'), count('b', 'mario'), session.madeUp]).toEqual([0, 1, undefined]);
    expect(bankMake(game, session, nb('Mario'), ['b'], two)).toEqual({ say: 'Bob already has Mario' });
    // (A game's own token is no player's token: a name like it is made up.)
    expect(bankMake(game, session, nb('Pot'), ['c'], two)).toEqual({ say: 'Cy gets Pot (new)' });
  });

  it('made from a thing, a name the game has: the thing changes in the same step as the give, one Undo for both (HOST-UX-SPEC 2.6)', () => {
    const { game, session, count, steps } = bank();
    const took: string[] = [];
    // (What making it does to the thing, as a part of the session a step keeps.)
    const from = {
      words: 'from a picture on the stage',
      apply: (s: Session, f: StatField, to: string) => {
        took.push(`${f.name} ${to}`);
        s.shown = { ...(s.shown ?? {}), tix: true };
      },
    };
    const pic = (name: string) => ({ ...tokenDraft({ kind: 'image', media: 'pic.png' }), name });
    // A game's token.
    expect(bankMake(game, session, pic('mario'), ['a'], two, from)).toEqual({ say: '“Mario” is a token already: Ann gets it' });
    expect([took, steps(), count('a', 'mario'), session.shown?.tix]).toEqual([['Mario a'], 1, 1, true]);
    expect(game.statFields!.find((f) => f.id === 'mario')!.icon).toBeUndefined();
    undoAction(session, game);
    expect([steps(), count('a', 'mario'), session.shown?.tix]).toEqual([0, 0, undefined]);
    // Not given (held by another: the Bank's question; or they have it already): the thing stays as it is.
    redoAction(session, game);
    took.length = 0;
    expect(bankMake(game, session, pic('Mario'), ['b'], two, from)).toEqual({ ask: { what: 'move', field: 'mario', player: 'b' } });
    expect(bankMake(game, session, pic('Mario'), ['a'], two, from)).toEqual({ say: 'Ann already has Mario' });
    expect([took, steps()]).toEqual([[], 1]);
    undoAction(session, game);
    // One made tonight, given again: the thing changes in the step too, and the token gets the picture it hadn't.
    bankMake(game, session, nb('Sticker'), ['a'], two);
    expect(bankMake(game, session, pic('sticker'), ['b'], two, from)).toEqual({ say: 'Bob gets Sticker' });
    const sticker = session.madeUp![0];
    expect([took, steps(), sticker.icon, session.shown?.tix]).toEqual([['Sticker b'], 2, 'pic.png', true]);
    undoAction(session, game);
    expect([statNumber(liveGame(game, session), session, 'b', sticker), session.madeUp![0].icon, session.shown?.tix]).toEqual([0, undefined, undefined]);
  });

  it('one window: a new name that is a 🔒 token, or a prize viewers haven’t seen, is refused without naming it', () => {
    const { game, session, steps } = bank();
    const before = steps();
    expect(newNameRefused(game, session, 'ring', one)).toBe('Pick another name');
    expect(bankMake(game, session, nb('Ring'), ['a'], one)).toEqual({ say: 'Pick another name' });
    expect(bankMake(game, session, nb('charm'), [], one)).toEqual({ say: 'Pick another name' });
    expect([steps(), session.madeUp]).toEqual([before, undefined]);
    // The host's eyes (two windows, or 🫣 Peek): given.
    expect(newNameRefused(game, session, 'ring', two)).toBeNull();
    expect(bankMake(game, session, nb('Ring'), ['a'], { viewer: HOST_VIEWER_, oneWindow: true })).toEqual({ say: '“Ring” is a token already: Ann gets it' });
    expect(newNameRefused(game, session, 'Sticker', one)).toBeNull();
    // A prize on a tile viewers haven't seen (Mario, nobody holding it): refused in one window, given in two.
    const show = prizeShow(false);
    expect([newNameRefused(show.game, show.session, 'mario', one), newNameRefused(show.game, show.session, 'mario', two)]).toEqual(['Pick another name', null]);
    expect(newNameRefused(game, session, 'Sticker', one)).toBeNull();
  });

  it('the box’s look and ticks: a picture one of a kind, to one player only; what it’s made from changed in the step; a 🔒 one quiet', () => {
    const { game, session, count, steps } = bank();
    const peach = { ...tokenDraft({ kind: 'image', media: 'peach.png' }), name: 'Peach' };
    expect(bankMake(game, session, peach, ['a', 'b'], two)).toEqual({ say: 'Peach is one of a kind: pick one player' });
    expect(session.madeUp).toBeUndefined();
    const took: string[] = [];
    const from = { words: 'from a picture on the stage', apply: (_s: Session, f: StatField, to: string) => void took.push(`${f.name} ${to}`) };
    expect(bankMake(game, session, peach, ['b'], two, from)).toEqual({ say: 'Bob gets Peach (new, from a picture on the stage)' });
    expect(took).toEqual(['Peach b']);
    expect(session.madeUp![0]).toMatchObject({ name: 'Peach', icon: 'peach.png', unique: true, onPlates: true });
    expect(statNumber(liveGame(game, session), session, 'b', session.madeUp![0])).toBe(1);
    const before = steps();
    expect(bankMake(game, session, { ...tokenDraft(), name: 'Mushroom', symbol: '🍄', hidden: true }, ['a'], one)).toEqual({ say: 'Ann gets a token (new)' });
    expect(steps()).toBe(before + 1);
    expect(session.actionLog!.at(-1)).toMatchObject({ text: 'Ann gets 🍄 Mushroom (new)', quiet: 'Ann gets a token (new)' });
    undoAction(session, game);
    expect(session.madeUp).toHaveLength(1);
  });
});

describe('who an object’s button is for: its card asks only when a pick there can answer it (HOST-UX-SPEC 4.3)', () => {
  function withElf(actions: Action[]) {
    const { game, session, st } = setup();
    game.statFields = [{ ...newStatField('HP'), id: 'hp' }];
    const elf = { ...newShapeEl('rect'), name: 'Elf', role: { class: 'npc' as const, actions } };
    game.worlds![0].maps[0].screens[0].slide.elements.push(elf);
    const run = { live: newLive(), selected: [] as string[] };
    const acts = (picked: string[] | null, selected: string[] = []) => objectActs(game, session, elf.id, { ...run, selected }, picked);
    const hp = () => game.players.map((p) => statNumber(game, session, p.id, game.statFields![0]));
    return { game, session, st, elf, acts, hp };
  }

  it('a Selected players button with nobody selected asks on its card, and a pick there runs it for them; ▶ Run all too', () => {
    const { game, session, acts, hp } = withElf([
      { id: 's', do: 'score', amount: 50, who: 'selected' },
      { id: 'h', do: 'stat', field: 'hp', op: 'add', amount: -1, who: 'ask' },
    ]);
    const asked = acts(null);
    expect(asked.map((a) => [a.label, a.asks])).toEqual([
      ['+$50', 'who'],
      ['HP −1 → ?', 'who'],
      ['▶ Run all', 'who'],
    ]);
    expect(asked[0].run().text).toBe('Pick who it’s for first');
    // Bob picked on its names row: neither waits, and ▶ Run all gives both to him.
    const bob = acts(['p1']);
    expect(bob.some((a) => a.asks)).toBe(false);
    bob.at(-1)!.run();
    expect(game.players.map((p) => score(session, p.id))).toEqual([0, 50, 0]);
    expect(hp()).toEqual([0, -1, 0]);
    // Ann selected in the panel, Cat picked on the card: the card's pick, as its names row shows.
    acts(['p2'], ['p0'])[0].run();
    expect(game.players.map((p) => score(session, p.id))).toEqual([0, 50, 50]);
  });

  it('one a pick on its card can’t answer (Whoever’s up, with nobody up) just says why, never asking; ▶ Run all too', () => {
    const { acts } = withElf([
      { id: 'u', do: 'score', amount: 10, who: 'picker' },
      { id: 'h', do: 'stat', field: 'hp', op: 'add', amount: -1, who: 'ask' },
    ]);
    const now = acts(null);
    expect(now.map((a) => [a.label, a.asks])).toEqual([
      ['+$10', undefined],
      ['HP −1 → ?', 'who'],
      ['▶ Run all', undefined],
    ]);
    expect(now[0].run().text).toBe('Pick who it’s for first');
    expect(now.at(-1)!.run().text).toBe('Pick who it’s for first');
  });

  it('every name unpicked on the card is nobody, never back to the selected ones: its buttons ask', () => {
    const { game, session, acts } = withElf([{ id: 's', do: 'score', amount: 50, who: 'ask' }]);
    const [give] = acts([], ['p0']);
    expect([give.label, give.asks]).toEqual(['+$50 → ?', 'who']);
    expect(give.run().text).toBe('Pick who it’s for first');
    expect(game.players.map((p) => score(session, p.id))).toEqual([0, 0, 0]);
    // (Nobody picked there at all: the selected player, as before.)
    expect(acts(null, ['p0'])[0].label).toBe('+$50 → Ann');
  });

  it('an older save’s move with no Who is the party standing there: no arrow, no asking, and it moves them', () => {
    const { game, session, st } = setup();
    const map = game.worlds![0].maps[0];
    const cave = addScreenBeside(map, map.screens[0], 'e', 'Cave')!;
    const lever = {
      ...newShapeEl('rect'),
      name: 'Lever',
      role: { class: 'interactable' as const, actions: [{ id: 'go', do: 'move' as const, to: { map: map.id, screen: cave.id } }] },
    };
    map.screens[0].slide.elements.push(lever);
    const [go] = objectActs(game, session, lever.id, { live: newLive(), selected: ['p1'] }, null);
    expect([go.label, go.asks]).toEqual(['Go to Cave', undefined]);
    go.run();
    expect(['p0', 'p1', 'p2'].map((p) => st.positions[p].screen)).toEqual([cave.id, cave.id, cave.id]);
  });
});

describe('the Objects here line’s ✨ Show all and 🙈 Hidden here’s each act only on what they list (HOST-UX-SPEC 4.2)', () => {
  it('split view: the line’s shows only its screen’s hidden objects; the row’s only the other screen’s', () => {
    const { game, session, st, beach } = withBeach();
    const chest = { ...newShapeEl('rect'), id: 'chest', name: 'Chest', secret: true };
    game.worlds![0].maps[0].screens[0].slide.elements.push(chest);
    const gem = { ...newShapeEl('rect'), id: 'gem', name: 'Gem', secret: true };
    game.worlds![0].maps[0].screens.find((x) => x.id === beach.screen)!.slide.elements.push(gem);
    st.positions.p2 = { ...beach, x: 900, y: 500 };
    splitParty(st, ['p2']);
    st.split = true;
    const line = onObjectsLine(game, session);
    const id = (h: Hideable) => (h.kind === 'object' ? h.el.id : '');
    const lineIds = hereRow(game, session, undefined, []).filter(line).map(id);
    const rowIds = hereRow(game, session, undefined, [])
      .filter((h) => !line(h))
      .map(id);
    // (The line follows the screen viewers follow; the row keeps the other party's.)
    expect([...lineIds, ...rowIds].sort()).toEqual(['chest', 'gem']);
    expect(lineIds).toHaveLength(1);
    // The line's ✨ Show all: its own only; the other screen's stays hidden.
    expect(showAll(game, session, undefined, [], line)).toBe(1);
    expect(showAll(game, session, undefined, [], (h) => id(h) === lineIds[0])).toBe(0);
    // 🙈 Hidden here's ✨ Show all, then 🙈 Hide them all again: the other screen's only, the line's left shown.
    expect(showAll(game, session, undefined, [], (h) => !line(h))).toBe(1);
    expect(hideAllAgain(game, session, undefined, [], (h) => !line(h))).toBe(1);
    expect(showAll(game, session, undefined, [])).toBe(1);
    expect(hideAllAgain(game, session, undefined, [])).toBe(2);
  });
});

describe('a button that needs a token, on an RPG object’s card (HOST-UX-SPEC 4.5)', () => {
  /** Ann, Bob and Cat at the start, by a Gate to the Cave that needs an 🗝 Old key (used up), and a Chest with +$50. */
  function keyed() {
    const { game, session, st } = setup();
    game.statFields = [
      { ...newStatField('Old key'), id: 'key', symbol: '🗝' },
      { ...newStatField('Seal'), id: 'seal', audience: 'hidden' },
    ];
    const map = game.worlds![0].maps[0];
    const start = map.screens[0];
    const cave = addScreenBeside(map, start, 'e', 'Cave')!;
    const gate = {
      ...newShapeEl('rect'),
      name: 'Gate',
      role: {
        class: 'doorway' as const,
        actions: [{ id: 'g', do: 'move', to: { map: map.id, screen: cave.id }, who: 'party', needs: { token: 'key', uses: true } }] as Action[],
      },
    };
    const chest = {
      ...newShapeEl('rect'),
      name: 'Chest',
      role: { class: 'interactable' as const, actions: [{ id: 'c', do: 'score', amount: 50, needs: { token: 'key' } }] as Action[] },
    };
    start.slide.elements.push(gate, chest);
    const run = { live: newLive(), selected: [] as string[] };
    const acts = (el: { id: string }, picked: string[] | null = null, oneWindow = false) => objectActs(game, session, el.id, run, picked, oneWindow);
    const key = (id: string) => statNumber(game, session, id, game.statFields![0]);
    return { game, session, st, cave, gate, chest, acts, key, f: game.statFields };
  }

  it('the door names what it needs, opens for its one holder and takes the key, in one step', () => {
    const { session, st, cave, gate, acts, key, f } = keyed();
    setStat(session, 'p1', f[0], 1);
    const go = acts(gate)[0];
    expect([go.label, go.asks, go.needs]).toEqual(['🚪 Go through (party): needs 🗝 Old key', undefined, undefined]);
    expect(go.run()).toEqual({ close: true });
    expect([st.positions.p0.screen, st.positions.p1.screen, key('p1')]).toEqual([cave.id, cave.id, 0]);
    expect(session.actionLog?.at(-1)?.text).toBe('Bob uses 🗝 Old key: Party through Gate');
    undoAction(session);
    // (Undo puts back the world's state as a new object: read it again.)
    const now = Object.values(session.worlds ?? {})[0];
    expect([now?.positions.p1.screen === cave.id, key('p1')]).toEqual([false, 1]);
  });

  it('nobody holds it: its card answers so (Run it anyway goes through without it); two hold it: it asks which of them', () => {
    const { session, st, cave, gate, acts, key, f } = keyed();
    const go = acts(gate)[0];
    expect([go.needs, go.asks]).toEqual(['Nobody here holds 🗝 Old key', undefined]);
    setStat(session, 'p0', f[0], 1);
    setStat(session, 'p2', f[0], 1);
    const two = acts(gate)[0];
    expect([two.asks, two.ask]).toEqual(['who', { ids: ['p0', 'p2'], text: 'Who uses their 🗝 Old key?' }]);
    // Cat picked on its names row: she uses hers.
    acts(gate, ['p2'])[0].run();
    expect([key('p0'), key('p2'), st.positions.p0.screen]).toEqual([1, 0, cave.id]);
    // Overruled: through without it.
    setStat(session, 'p0', f[0], 0);
    expect(acts(gate, ['p0'])[1].run(true)).toEqual({ close: true });
    expect(key('p0')).toBe(0);
  });

  it('a “Host picks who” button goes to the holder, and says so before it’s pressed', () => {
    const { game, session, chest, acts, key, f } = keyed();
    setStat(session, 'p1', f[0], 1);
    const c = acts(chest)[0];
    expect(c.label).toBe('+$50: needs 🗝 Old key → Bob');
    c.run();
    expect([game.players.map((p) => score(session, p.id)), key('p1')]).toEqual([[0, 50, 0], 1]);
    expect(session.actionLog?.at(-1)?.text).toBe('Bob has 🗝 Old key: Chest: +$50');
  });

  it('one window, a 🔒 token: “a token”, and nothing says who holds one', () => {
    const { session, chest, acts, f } = keyed();
    chest.role.actions[0].needs = { token: 'seal' };
    setStat(session, 'p1', f[1], 1);
    // (Nobody picked: it asks whom it's for, as any button does, never finding Bob by himself.)
    const c = acts(chest, null, true)[0];
    expect([c.label, c.asks, c.ask, c.needs]).toEqual(['+$50: needs a token → ?', 'who', undefined, undefined]);
    expect(acts(chest, ['p0'], true)[0].needs).toBe('Nobody here holds it');
    acts(chest, ['p1'], true)[0].run();
    expect(session.actionLog?.at(-1)?.quiet).toBe('Bob has a token: Chest: +$50');
    // (The host's own window names it, and finds Bob.)
    expect(acts(chest)[0].label).toBe('+$50: needs Seal → Bob');
  });

  it('one window, a door the party goes through that needs a 🔒 token, nobody picked: it asks whom it’s for and moves nobody', () => {
    const { game, session, st, cave, gate, acts, f } = keyed();
    gate.role.actions[0].needs = { token: 'seal', uses: true };
    setStat(session, 'p2', f[1], 1);
    const go = acts(gate, null, true)[0];
    expect([go.label, go.asks, go.ask, go.needs]).toEqual(['🚪 Go through (party): needs a token', 'who', undefined, undefined]);
    // (What its card says while it asks: it goes nowhere, the key untouched.)
    expect(go.run()).toEqual({ text: 'Pick who it’s for first' });
    expect([st.positions.p0.screen === cave.id, statNumber(game, session, 'p2', f[1])]).toEqual([false, 1]);
    // (Cat picked: hers, and the party goes.)
    expect(acts(gate, ['p2'], true)[0].run()).toEqual({ close: true });
    expect([st.positions.p0.screen, session.actionLog?.at(-1)?.quiet]).toEqual([cave.id, 'Cat uses a token: Party through Gate']);
  });

  it('the party’s button with Ann picked looks among everyone here too: Bob’s key opens it', () => {
    const { session, st, cave, gate, acts, key, f } = keyed();
    setStat(session, 'p1', f[0], 1);
    const go = acts(gate, ['p0'])[0];
    expect([go.label, go.needs, go.asks]).toEqual(['🚪 Go through (party): needs 🗝 Old key', undefined, undefined]);
    expect(go.run()).toEqual({ close: true });
    expect([st.positions.p0.screen, st.positions.p1.screen, key('p1')]).toEqual([cave.id, cave.id, 0]);
    expect(session.actionLog?.at(-1)?.text).toBe('Bob uses 🗝 Old key: Party through Gate');
    // (“Only Ann” looks at Ann alone.)
    undoAction(session);
    expect(acts(gate, ['p0'])[1].needs).toBe('Nobody here holds 🗝 Old key');
  });

  it('a way through set to “Host picks who”, nobody picked: it names what it needs and goes for its one holder', () => {
    const { session, st, cave, gate, acts, key, f } = keyed();
    (gate.role.actions[0] as Extract<Action, { do: 'move' }>).who = 'ask';
    setStat(session, 'p1', f[0], 1);
    const go = acts(gate)[0];
    expect([go.label, go.asks, go.needs]).toEqual(['🚪 Go through (Bob): needs 🗝 Old key', undefined, undefined]);
    go.run();
    expect([st.positions.p1.screen, st.positions.p0.screen === cave.id, key('p1')]).toEqual([cave.id, false, 0]);
    // (Two hold one: it asks which, only they offered.)
    undoAction(session);
    setStat(session, 'p2', f[0], 1);
    expect(acts(gate)[0].ask).toEqual({ ids: ['p1', 'p2'], text: 'Who uses their 🗝 Old key?' });
  });

  it('a button for everyone with two holders: a pick on the card says whose key pays, and it goes to them all', () => {
    const { game, session, chest, acts, key, f } = keyed();
    chest.role.actions[0] = { id: 'c', do: 'score', amount: 50, who: 'all', needs: { token: 'key', uses: true } } as Action;
    setStat(session, 'p1', f[0], 1);
    setStat(session, 'p2', f[0], 1);
    expect(acts(chest)[0].ask).toEqual({ ids: ['p1', 'p2'], text: 'Who uses their 🗝 Old key?' });
    const c = acts(chest, ['p2'])[0];
    expect([c.asks, c.needs]).toEqual([undefined, undefined]);
    c.run();
    expect([game.players.map((p) => score(session, p.id)), key('p1'), key('p2')]).toEqual([[50, 50, 50], 1, 0]);
  });

  it('a button for the selected players with nobody picked asks whom it’s for; one for whoever’s up with nobody up says so', () => {
    const { session, chest, acts, f } = keyed();
    setStat(session, 'p1', f[0], 1);
    chest.role.actions[0] = { id: 'c', do: 'score', amount: 50, who: 'selected', needs: { token: 'key' } } as Action;
    const sel = acts(chest)[0];
    expect([sel.asks, sel.needs, sel.run().text]).toEqual(['who', undefined, 'Pick who it’s for first']);
    chest.role.actions[0] = { id: 'c', do: 'score', amount: 50, who: 'picker', needs: { token: 'key' } } as Action;
    const up = acts(chest)[0];
    expect([up.asks, up.needs]).toEqual([undefined, 'Pick who it’s for first']);
  });

  it('one window, a 🔒 token: its tooltip and menu hint are the same whether the one picked holds it or not', () => {
    const { game, session, chest, f } = keyed();
    chest.role.actions[0].needs = { token: 'seal' };
    setStat(session, 'p1', f[1], 1);
    const seen = (selected: string[]) => {
      const a = objectActs(game, session, chest.id, { live: newLive(), selected }, selected, true)[0];
      const menu = objectMenu(game, session, chest.id, { open: () => {}, removed: () => {}, run: { live: newLive(), selected }, oneWindow: true });
      const line = menu.find((m) => 'label' in m && m.label === a.label);
      return [a.label.replace(/→ \w+$/, ''), a.quietNeeds, line && 'hint' in line ? line.hint : undefined];
    };
    expect(seen(['p1'])).toEqual(seen(['p0']));
    expect(seen(['p1'])[1]).toBe(true);
  });
});
