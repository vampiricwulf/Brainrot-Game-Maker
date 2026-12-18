// The RPG host's moves, shared by the host panel and the keyboard shortcuts. Every change is one undoable step.
import {
  isRpg,
  newImageEl,
  newTextEl,
  SLIDE_H,
  SLIDE_W,
  type Action,
  type Dir8,
  type Game,
  type Id,
  type ObjectClass,
  type Position,
  type Screen,
  type ScreenRef,
  type Session,
  type SlideElement,
  type World,
  type WorldState,
} from '../../lib/model';
import {
  activeParty,
  allElements,
  audienceSees,
  avatarBoxes,
  classLabel,
  DIR_NAME,
  DIR_VEC,
  DIRS,
  exitOf,
  findIn,
  focusRef,
  joinParty,
  mapState,
  moveTo,
  neverShown,
  occupiedScreens,
  overlaps,
  override,
  partyOn,
  partyScreen,
  pileElement,
  regroup,
  screenElements,
  screenHideable,
  screenNamed,
  screenSaid,
  splitParty,
  step,
  worldById,
} from '../../lib/rpg';
import { bounds, catchable, type Box } from '../../lib/layers';
import { applyScore, nameList, playerName, score } from '../../lib/session';
import { rpgTurn, rpgTurns, whosUp } from '../../lib/picker';
import {
  addStat,
  barSaysNothing,
  clampStat,
  formatStat,
  lastAction,
  logged,
  setStat,
  counterName,
  gameFields,
  holderName,
  statNumber,
  statRoom,
  stepText,
  tokenMax,
  uniqueHolder,
} from '../../lib/toolset';
import {
  andList,
  chipFacts,
  chipShown,
  dropToken,
  fullWords,
  giveMany,
  giveToken,
  heldTokens,
  liveGame,
  madeTonight,
  makeUpToken,
  moveToken,
  pileFits,
  pileStep,
  setShown,
  setToken,
  shownLabel,
  spendLabel,
  spendToken,
  takeToken,
  tokenCount,
  tokenHeading,
  tokenOf,
  tokenRoom,
  tokenWords,
  uniqueOffer,
  unwearToken,
  wearToken,
  wornCount,
} from '../../lib/tokens';
import { addMediaFile } from '../../lib/media.svelte';
import { QUIET_NAME } from '../../lib/layerlabel';
import { tokenFrom, type TokenDraft } from '../../lib/newtoken';
import { app, toast } from '../../lib/app.svelte';
import { keepItem } from '../host/keeptonight';
import {
  describeAction,
  holdScores,
  needsAmong,
  needsGate,
  needsMasked,
  needsPlayers,
  needsTail,
  runAction,
  screenTargetWords,
  targets,
  uniqueAsk,
  picksWho,
  whoArrow,
  whoFor,
  usingNeeds,
  type CardOffer,
  type NeedsGate,
  type RunContext,
  type WhoFor,
} from '../../lib/actions';
import { authored, HOST_VIEWER, maskedTokenLabel, PANEL_VIEWER, panelViewer, statSeenBy, statWords, type Viewer } from '../../lib/visibility';
import { boardNow } from '../boardgame/bgops';
import { teamsOn } from '../../lib/buzz';
import { movePrize, prizeHeldBack, prizeStands, tokenNamed, type PrizeAsk } from '../../lib/prizes';
import { buzzerOn } from '../../lib/remote.svelte';
import { offersIn } from '../host/offered.svelte';
import { blip } from '../../lib/live';
import { announce } from '../../lib/announce';
import { menuOf, type MenuEntry, type MenuItem } from '../../lib/menustate.svelte';
import { doorWays, objectsWhere } from '../../lib/refs';
import {
  nameSecret as hiddenNameSecret,
  objectHidden,
  objectSeen,
  putShown,
  setShown as showHidden,
  startsHidden,
  type Hideable,
  type ObjectSeen,
} from '../../lib/hidden';
import {
  formatPoints,
  GAME_OWNER,
  newAudioEl,
  newVideoEl,
  type BoardGameRound,
  type BoardGameState,
  type StatField,
  type StatValue,
  type Who,
} from '../../lib/model';

/** The RPG round being played, its world and the world's state (all undefined outside an RPG round). */
export function rpgNow(game: Game, session: Session) {
  const round = game.rounds[session.currentRound];
  if (session.phase !== 'rpg' || !isRpg(round)) return {};
  const world = worldById(game, round.world);
  // goToRound set the state up (reading only: this runs inside derived values).
  const st = world ? session.worlds?.[world.id] : undefined;
  // (How its objects are seen: Session.reveals, by the world, hidden.ts.)
  const seen = world ? objectSeen(session, world.id) : undefined;
  return { round, world, st, seen };
}

/**
 * A name or some text the RPG host panel is asking for, inline (a browser dialog would show on stream): a new screen
 * that way, a new look for this screen, text for the screen (`at`: where the stage was right-clicked), or a party's
 * new name.
 */
export type RpgAsk = { what: 'screen'; dir: Dir8 } | { what: 'look' } | { what: 'text'; at?: StagePoint } | { what: 'party'; party: string };

/** Where on the stage the host clicked (1920×1080), and on which screen in split view. */
export type StagePoint = { x: number; y: number; screen?: ScreenRef };

/** Said when a move would happen unseen under the round's title card. */
export const START_FIRST = 'Start the round first (N, or click the title card)';

/** Step the active party. Returns what to tell the host when it couldn't. */
export function stepParty(game: Game, session: Session, dir: Dir8): string | null {
  // (Not under the round's title card: nobody would see the party move, and the step sound would play over it.)
  if (session.intro) return START_FIRST;
  const { world, st } = rpgNow(game, session);
  if (!world || !st) return 'No world to move in';
  let why: string | null = null;
  // Which party, once there are several.
  const who = st.parties.length > 1 ? (activeParty(st)?.name ?? 'Party') : 'Party';
  logged(session, `${who} ${DIR_NAME[dir].toLowerCase()}`, () => (why = step(game, st, world, dir, session)));
  // A step, through a way that leads somewhere else, or no way at all.
  blip(app.live, why ? 'blocked' : st.lastMove?.dir === 'warp' ? 'doorway' : 'step');
  // Where they are now, for screen readers (it shows on the stage and in the panel, not in the status line).
  const at = why ? null : focusRef(st);
  const here = at && findIn(world, at);
  if (here) announce(`${who} moved to ${here.screen.name}`);
  return why;
}

/** Everyone back in one party: where the followed party is, or with `partyId` where that party is. */
export function regroupAll(game: Game, session: Session, partyId?: string): void {
  const { world, st } = rpgNow(game, session);
  if (!world || !st) return;
  const with_ = st.parties.find((p) => p.id === partyId) ?? activeParty(st);
  logged(session, with_ ? `Regroup with ${with_.name}` : 'Regroup', () => {
    if (with_) st.active = with_.id;
    regroup(
      game,
      st,
      world,
      session.players.map((p) => p.id),
      session.reveals,
    );
  });
  // Where everyone is now, for screen readers (as after a step).
  const at = focusRef(st);
  const here = at && findIn(world, at);
  if (here) announce(`Everyone is together in ${here.screen.name}`);
}

export function splitOff(game: Game, session: Session, ids: string[]): string | null {
  const { st } = rpgNow(game, session);
  if (!st) return 'No world';
  if (!ids.length) return 'Select the players who split off first (1–9)';
  // Everyone, or players standing in different places, would make one party in two places.
  if (ids.length === session.players.length)
    return st.parties.length === 1 ? 'That’s everyone: select only the ones who split off' : 'That’s everyone: 🚩 Regroup (G) brings everyone together';
  const screens = new Set(ids.map((id) => st.positions[id]?.screen));
  if (screens.size > 1) return 'They aren’t all in one place: split off players standing together (or move them together first)';
  logged(session, `Split off ${names(session, ids)}`, () => splitParty(st, ids));
  return null;
}

export function toggleMap(game: Game, session: Session): void {
  const { st } = rpgNow(game, session);
  if (st) st.mapShown = !st.mapShown;
}

/** Players' names for the log and the host ("Ann, Bob & Cy"). */
export const names = (session: Session, ids: string[]) => nameList(ids.map((id) => session.players.find((p) => p.id === id)?.name ?? '?'));

/**
 * Send players to a screen as one step (not their whole party, unless they're all of it): they join a party already
 * standing there, else make one of their own, and viewers follow them. `at`: where they stand on it (dropped on a
 * split-view pane); `via`: the side they walked out of; `label`: who they are in the log (a party's name). Returns what
 * to tell the host.
 */
export function sendPlayers(
  game: Game,
  session: Session,
  ids: string[],
  to: ScreenRef,
  { at, via = null, label }: { at?: { x: number; y: number }; via?: Dir8 | null; label?: string } = {},
): string | null {
  const { world, st } = rpgNow(game, session);
  const found = world && findIn(world, to);
  if (!world || !st || !found || !ids.length) return null;
  const text = `${label ?? names(session, ids)} → ${found.screen.name}`;
  logged(session, text, () => {
    moveTo(game, st, world, to, { players: ids, via, session });
    // Side by side where they were dropped.
    if (at) ids.forEach((id, i) => Object.assign(st.positions[id], avatarSpot(at.x + (i - (ids.length - 1) / 2) * 170, at.y)));
  });
  return text;
}

/**
 * The players on a map screen were dragged onto another (the minimap's or the full map's dots): every party standing
 * there goes, as the dots dragged showed them all. (Not a party whose avatars are all hidden: it had no dot to drag.
 * A party with a dot goes whole, hidden members too.) Returns what to tell the host.
 */
export function sendPartiesOn(game: Game, session: Session, from: ScreenRef, to: ScreenRef): string | null {
  if (session.intro) return START_FIRST;
  const { st } = rpgNow(game, session);
  if (!st) return null;
  const dot = (m: string) => st.positions[m]?.screen === from.screen && !st.positions[m].hidden;
  const parties = st.parties.filter((p) => partyScreen(st, p)?.screen === from.screen && p.members.some(dot));
  return sendPlayers(
    game,
    session,
    parties.flatMap((p) => p.members),
    to,
    { label: parties.length === 1 ? parties[0].name : undefined },
  );
}

/** Players join a party (dropped on its chip, or from their menu): they go to where it is. Returns what to tell the host. */
export function joinPartyNow(game: Game, session: Session, ids: string[], partyId: string): string | null {
  const { world, st } = rpgNow(game, session);
  const party = st?.parties.find((p) => p.id === partyId);
  const who = ids.filter((id) => !party?.members.includes(id));
  if (!world || !st || !party || !who.length) return null;
  const text = `${names(session, who)} ${who.length > 1 ? 'join' : 'joins'} ${party.name}`;
  logged(session, text, () => joinParty(game, st, world, who, party.id, session));
  return text;
}

/**
 * Who a map's right-click menu can move to a screen: the followed party, the selected players, each other party, or
 * everyone. `go` moves them (no players: the followed party), with who they are for the log.
 */
export function moveChoices(session: Session, st: WorldState, selected: string[], go: (players?: string[], label?: string) => void): MenuItem[] {
  const party = activeParty(st);
  return [
    { label: `📍 Move ${party?.name ?? 'the party'} here`, onclick: () => go() },
    { label: `Only the selected (${selected.length})`, disabled: !selected.length, onclick: () => go(selected, `${selected.length} selected`) },
    ...st.parties.filter((pt) => pt.id !== party?.id).map((pt) => ({ label: `📍 Move ${pt.name} here`, onclick: () => go(pt.members, pt.name) })),
    ...(st.parties.length > 1
      ? [
          {
            label: 'Everyone here',
            onclick: () =>
              go(
                session.players.map((p) => p.id),
                'Everyone',
              ),
          },
        ]
      : []),
  ];
}

/**
 * Where the host dropped a dragged avatar: a spot on its own screen, another screen (`at`: a spot on it, dropped on a
 * split-view pane; `via`: walked off that side of its own), or a party.
 */
export type AvatarDrop = { spot: { x: number; y: number } } | { to: ScreenRef; at?: { x: number; y: number }; via?: Dir8 | null } | { party: string };

/**
 * A box drawn on the RPG stage (by the host): the players and objects inside it now, whether it adds to what was
 * selected when the press began (Shift, Ctrl or ⌘ held, or a touch), and how far it's got: 'move' while it's drawn,
 * 'end' when let go (a click on an empty spot is an 'end' with nothing in it), 'cancel' (Esc, or the browser took the
 * pointer): the selection goes back to what it was.
 */
export type BandPick = { players: string[]; objects: string[]; add: boolean; phase: 'move' | 'end' | 'cancel' };

/**
 * An avatar dropped past an edge of its screen (at x, y on it): the way out on that side, when there's one (an open
 * side, or a way sent somewhere else), as the pad would take it.
 */
export function wayOffEdge(world: World, from: ScreenRef, x: number, y: number): { to: ScreenRef; via: Dir8 | null } | null {
  const dx = x < 0 ? -1 : x > SLIDE_W ? 1 : 0;
  const dy = y < 0 ? -1 : y > SLIDE_H ? 1 : 0;
  const dir = DIRS.find((d) => DIR_VEC[d][0] === dx && DIR_VEC[d][1] === dy);
  const found = dir && findIn(world, from);
  if (!dir || !found) return null;
  const e = exitOf(found.map, found.screen, dir);
  return (e.kind === 'open' || e.kind === 'warp') && findIn(world, e.to) ? { to: e.to, via: e.kind === 'open' ? dir : null } : null;
}

/** Half an avatar (its token and nameplate): a dropped avatar stays this far inside its screen. */
const HALF = 75;

/** Where a dragged avatar may stand: all of it on its screen, and between `top` and `bottom` (clear of the stats strip). */
export function avatarSpot(x: number, y: number, top = 0, bottom = SLIDE_H): { x: number; y: number } {
  const fit = (v: number, lo: number, hi: number) => Math.round(Math.max(lo, Math.min(Math.max(lo, hi), v)));
  return { x: fit(x, HALF, SLIDE_W - HALF), y: fit(y, top + HALF, bottom - HALF) };
}

/** Something dragged along in a group: where it is, and the range its own x and y may go in (to stay on its screen). */
export type GroupItem = { x: number; y: number; minX: number; maxX: number; minY: number; maxY: number };

/** The range an avatar standing on a screen may go in: all of it on the screen, between `top` and `bottom`. */
export const avatarRange = (x: number, y: number, top = 0, bottom = SLIDE_H): GroupItem => ({
  x,
  y,
  minX: HALF,
  maxX: SLIDE_W - HALF,
  minY: top + HALF,
  maxY: Math.max(top + HALF, bottom - HALF),
});

/** The range an object (its box, `w`×`h` at x, y) may go in: all of it on the screen. */
export const objectRange = (x: number, y: number, w: number, h: number): GroupItem => ({ x, y, minX: 0, maxX: SLIDE_W - w, minY: 0, maxY: SLIDE_H - h });

/**
 * How far a group dragged by (dx, dy) moves: the same for everything in it (they keep their places), but no further than
 * keeps every one of them on its screen. One already past an edge isn't pulled back (it only can't go further out).
 */
export function groupDelta(items: GroupItem[], dx: number, dy: number): { dx: number; dy: number } {
  const axis = (d: number, at: (i: GroupItem) => number, lo: (i: GroupItem) => number, hi: (i: GroupItem) => number) => {
    let min = -Infinity;
    let max = Infinity;
    for (const i of items) {
      min = Math.max(min, Math.min(0, lo(i) - at(i)));
      max = Math.min(max, Math.max(0, hi(i) - at(i)));
    }
    return Math.round(Math.max(min, Math.min(max, d)));
  };
  return {
    dx: axis(
      dx,
      (i) => i.x,
      (i) => i.minX,
      (i) => i.maxX,
    ),
    dy: axis(
      dy,
      (i) => i.y,
      (i) => i.minY,
      (i) => i.maxY,
    ),
  };
}

/** Names in a step's label, kept short: "Ann, Bob & Cy", or past four "Ann, Bob, Cy & 5 more". */
export function shortList(names: string[], max = 4): string {
  return names.length <= max ? nameList(names) : `${names.slice(0, max - 1).join(', ')} & ${names.length - max + 1} more`;
}

/** What a step says for objects viewers don't see, in place of their names ("a hidden object", "2 hidden objects"). */
const hiddenCount = (n: number) => (n === 1 ? 'a hidden object' : `${n} hidden objects`);

/**
 * Players and objects on the stage dragged together to new spots (by id), as one undo step named after them ("Move Ann,
 * Bob & Chest"; past four, "Move Ann, Bob, Cy & 5 more"). An object viewers don't see is "a hidden object" in the step's
 * words for one window. Nothing that moves (a group held at an edge): no step. Returns its name.
 */
export function moveGroup(
  game: Game,
  session: Session,
  players: Record<string, { x: number; y: number }>,
  objects: Record<string, { x: number; y: number }>,
): string | null {
  const { st, seen: from } = rpgNow(game, session);
  if (!st || !from) return null;
  const who = Object.keys(players).filter((id) => {
    const p = st.positions[id];
    return p && (p.x !== players[id].x || p.y !== players[id].y);
  });
  const what = Object.keys(objects).flatMap((id) => {
    const found = objectAt(game, session, id);
    const o = st.objects[id];
    if (!found || ((o?.x ?? found.el.x) === objects[id].x && (o?.y ?? found.el.y) === objects[id].y)) return [];
    return [{ id, name: objectName(found.el), seen: audienceSees(from, found.el, o) }];
  });
  if (!who.length && !what.length) return null;
  const pl = who.map((id) => session.players.find((p) => p.id === id)?.name ?? '?');
  const text = `Move ${shortList([...pl, ...what.map((o) => o.name)])}`;
  const hidden = what.filter((o) => !o.seen).length;
  const quiet = hidden ? `Move ${shortList([...pl, ...what.filter((o) => o.seen).map((o) => o.name), hiddenCount(hidden)])}` : undefined;
  logged(
    session,
    text,
    () => {
      for (const id of who) Object.assign(st.positions[id], players[id]);
      for (const o of what) Object.assign(override(st, o.id), objects[o.id]);
    },
    undefined,
    quiet,
  );
  return text;
}

/**
 * An object dragged on its own to a new spot on its screen, as one step ("Move Lava"; one viewers don't see is "Move a
 * hidden object" in one window). Dropped where it was: no step. True when it moved.
 */
export function moveObject(game: Game, session: Session, elId: string, at: { x: number; y: number }): boolean {
  const found = objectAt(game, session, elId);
  const o = found?.st.objects[elId];
  if (!found || ((o?.x ?? found.el.x) === at.x && (o?.y ?? found.el.y) === at.y)) return false;
  logged(
    session,
    `Move ${objectName(found.el)}`,
    () => Object.assign(override(found.st, elId), at),
    undefined,
    audienceSees(found.seen, found.el, o) ? undefined : `Move ${hiddenCount(1)}`,
  );
  return true;
}

/** An object as big as its screen (a picture behind everything): a press on it draws a box, as on an empty spot. */
export function fillsScreen(el: Box): boolean {
  const b = bounds(el);
  return b.x <= 0 && b.y <= 0 && b.x + b.w >= SLIDE_W && b.y + b.h >= SLIDE_H;
}

/** A quarter of its screen or more: dragged on its own, the first time in a game, a hint says how to box over it. */
export const bigObject = (el: { w: number; h: number }): boolean => el.w * el.h >= (SLIDE_W * SLIDE_H) / 4;

/** Can a box on the stage catch this object (the things that move in play, unlocked, that viewers can be shown)? */
export const boxCatches = (el: SlideElement): boolean => catchable({ class: el.role?.class, locked: el.locked, neverShown: neverShown(el) });

/**
 * Select everything here (the stage's menu): the players standing on a screen (not hidden) and the objects on it a box
 * would catch (in one window, only those viewers see: the others aren't on the stage).
 */
export function everythingOn(game: Game, session: Session, ref: ScreenRef, oneWindow: boolean): { players: string[]; objects: string[] } {
  const { world, st, seen } = rpgNow(game, session);
  const found = world && findIn(world, ref);
  if (!st || !seen || !found) return { players: [], objects: [] };
  return {
    players: session.players.filter((p) => st.positions[p.id]?.screen === ref.screen && !st.positions[p.id].hidden).map((p) => p.id),
    objects: screenElements(st, found.screen, oneWindow, seen)
      .filter(boxCatches)
      .map((el) => el.id),
  };
}

/**
 * One window (viewers see the host panel): what it calls each secret object on a screen, in place of its name ("🙈
 * Hidden object 1"…). Not what viewers never see anyway (an arrival point), nor what the host put there during the show
 * (they made it in front of viewers): those keep their names. Numbered among the screen's objects made hidden, in
 * their authored order (then any hidden during the show), so showing one never renumbers the others on stream: a shown
 * one drops out, and the rest keep their numbers.
 */
export function hiddenNames(st: WorldState | undefined, screen: Screen, seen: ObjectSeen): Map<string, string> {
  const out = new Map<string, string>();
  const added = new Set((st?.added[screen.id] ?? []).map((e) => e.id));
  const named = allElements(st, screen).filter((el) => !neverShown(el) && !added.has(el.id) && (el.role || el.name));
  const hiddenHere = (el: SlideElement) => objectHidden(seen.reveals, seen.world, el);
  const made = named.filter((el) => startsHidden({ kind: 'object', world: seen.world, el }));
  const later = named.filter((el) => !made.includes(el) && hiddenHere(el));
  [...made, ...later].forEach((el, i) => {
    if (!st?.objects[el.id]?.taken && hiddenHere(el)) out.set(el.id, `🙈 Hidden object ${i + 1}`);
  });
  return out;
}

/**
 * The title the host panel draws over a pop-up (its box, and the heading over its steps). A 💬 Talk's is its object's
 * name (`title`, from `from`). In one window the panel is on stream, so that name is never drawn while the object is
 * name-secret (nameSecret): its alias there ("🙈 Hidden object 1", hiddenNames), else "A hidden object". Nor once the
 * object can't be found (removed, or its round's world isn't up): whether it was secret can't be told, so "Pop-up slide".
 * Nor a title without `from` (only a 💬 Talk has one, and an older version wrote it without its object). Masked when
 * drawn, not when written, so a 👁 Show mid-pop-up brings its name back.
 */
export function talkTitle(game: Game, session: Session, o: { title?: string; from?: { world: Id; el: Id } }, oneWindow: boolean): string {
  const plain = o.title ?? 'Pop-up slide';
  if (!oneWindow) return plain;
  if (!o.from) return 'Pop-up slide';
  const found = objectAt(game, session, o.from.el);
  if (!found || found.world.id !== o.from.world || found.st.objects[found.el.id]?.taken) return 'Pop-up slide';
  if (!nameSecret(found.seen, found.st, found.screen, found.el)) return plain;
  return hiddenNames(found.st, found.screen, found.seen).get(found.el.id) ?? 'A hidden object';
}

/**
 * Players sent to another screen go without the objects selected (they stay on their screen): what the toast adds,
 * "Sword stays on Start", "Sword & Gold pile stay on Start" ('' with none). One window never names a hidden one.
 */
export function staysWords(game: Game, session: Session, objects: string[], oneWindow: boolean): string {
  const { st } = rpgNow(game, session);
  const found = objects.flatMap((id) => objectAt(game, session, id) ?? []).filter((f) => !st?.objects[f.el.id]?.taken);
  if (!found.length) return '';
  const shown = found.filter((f) => !oneWindow || audienceSees(f.seen, f.el, st?.objects[f.el.id])).map((f) => objectName(f.el));
  const hidden = found.length - shown.length;
  const what = shortList([...shown, ...(hidden ? [hiddenCount(hidden)] : [])]);
  const one = found.length === 1;
  return new Set(found.map((f) => f.screen.id)).size === 1 ? `${what} ${one ? 'stays' : 'stay'} on ${found[0].screen.name}` : `${what} stay where they are`;
}

/**
 * The RPG box's selection line: who and what is selected ("Ann, Bob · Sword, Gold pile"). In one window an object
 * viewers don't see is counted, never named ("Ann · 1 hidden object"). Empty: nothing is.
 */
export function selectionWords(game: Game, session: Session, players: string[], objects: string[], oneWindow: boolean): string {
  const { st } = rpgNow(game, session);
  const who = players.flatMap((id) => session.players.find((p) => p.id === id)?.name ?? []);
  const shown: string[] = [];
  let hidden = 0;
  for (const id of objects) {
    const found = objectAt(game, session, id);
    if (!found) continue;
    if (oneWindow && !audienceSees(found.seen, found.el, st?.objects[id])) hidden++;
    else shown.push(objectName(found.el));
  }
  const things = [...shown, ...(hidden ? [`${hidden} hidden object${hidden === 1 ? '' : 's'}`] : [])];
  return [who.join(', '), things.join(', ')].filter(Boolean).join(' · ');
}

/**
 * The selection line's short words: "2 players", "1 player · 3 objects", "3 objects"; '' with nothing selected. Counts
 * the players still in the game and the objects still there (one removed but still selected isn't); a hidden one counts
 * as an object, a count naming nothing. `teams`: "team" and "teams".
 */
export function selectionCount(game: Game, session: Session, players: string[], objects: string[], teams = false): string {
  const who = players.filter((id) => session.players.some((p) => p.id === id)).length;
  const things = objects.filter((id) => {
    const found = objectAt(game, session, id);
    return !!found && !found.st.objects[id]?.taken;
  }).length;
  const n = (k: number, one: string) => `${k} ${one}${k === 1 ? '' : 's'}`;
  return [who ? n(who, teams ? 'team' : 'player') : '', things ? n(things, 'object') : ''].filter(Boolean).join(' · ');
}

/** What an object is called on its card, in menus and in the log. */
export const objectName = (el: SlideElement) => el.name || (el.role ? classLabel(el.role.class) : 'Object');

/**
 * Take an object off its screen (undoable). Returns what to tell the host: in one window (`oneWindow`) one viewers don't
 * see isn't named ("Removed a hidden object"), nor is it in the step's words there.
 */
export function removeObject(game: Game, session: Session, elId: string, oneWindow = false): string | null {
  const found = objectAt(game, session, elId);
  if (!found) return null;
  const name = objectName(found.el);
  const seen = audienceSees(found.seen, found.el, found.st.objects[elId]);
  logged(session, `Remove ${name}`, () => (override(found.st, elId).taken = true), undefined, seen ? undefined : `Remove ${hiddenCount(1)}`);
  return `Removed ${oneWindow && !seen ? hiddenCount(1) : name} · Ctrl+Z brings it back`;
}

/**
 * An object whose name one window never says (see hiddenNames): a secret one, made in the editor, viewers don't see. Not
 * what viewers never see anyway, nor what the host put there during the show (they made it in front of viewers).
 */
export function nameSecret(seen: ObjectSeen, st: WorldState, screen: Screen, el: SlideElement): boolean {
  if (st.objects[el.id]?.taken) return !neverShown(el) && !(st.added[screen.id] ?? []).some((e) => e.id === el.id);
  const added = (st.added[screen.id] ?? []).some((e) => e.id === el.id);
  return hiddenNameSecret({ reveals: seen.reveals }, { kind: 'object', world: seen.world, el, added });
}

/**
 * A step about an object, said two ways: with its name, and for one window ("a hidden object") while its name is a
 * secret (`secret`: nameSecret), so a step made with the audience window open never names it there later
 * (ActionEvent.quiet).
 */
export function objectSay(el: SlideElement, secret: boolean, say: (name: string) => string): [text: string, quiet: string | undefined] {
  const quiet = say(hiddenCount(1));
  return [say(objectName(el)), secret ? quiet.charAt(0).toUpperCase() + quiet.slice(1) : undefined];
}

/** Show or hide an object for viewers, as one step (a Reveal never names a secret one in one window's history). */
export function setObjectShown(game: Game, session: Session, elId: string, shown: boolean): void {
  const found = objectAt(game, session, elId);
  if (!found) return;
  const { st, screen, el, world } = found;
  const [text, quiet] = objectSay(el, nameSecret(found.seen, st, screen, el), (n) => `${shown ? 'Show' : 'Hide'} ${n}`);
  logged(session, text, () => putShown(session, { kind: 'object', world: world.id, el }, shown), undefined, quiet);
}

/** Why a screen's 👁 Show on map / 🙈 Hide from map does nothing: its map is never on the viewers' map. */
export const MAP_HIDDEN = 'This map is hidden from viewers (its ⚙ settings)';

/**
 * A screen's place on the viewers' map (Session.reveals; never the stage): 👁 Show on map before anyone gets there, or
 * 🙈 Hide from map (even one they've visited), as one step. Its words name the screen, and in one window (`oneWindow`:
 * the panel on stream) only once the party has stood on it ("Show ? (not visited) on the map"). Returns what to tell the
 * host (MAP_HIDDEN on a map hidden from viewers; null: no such screen).
 */
export function setScreenShown(session: Session, world: World, ref: ScreenRef, shown: boolean, oneWindow: boolean): string | null {
  const st = session.worlds?.[world.id];
  const found = findIn(world, ref);
  if (!st || !found) return null;
  if (found.map.visibility === 'hidden') return MAP_HIDDEN;
  const words = (n: string) => (shown ? `Show ${n} on the map` : `Hide ${n} from the map`);
  const [text, quiet] = [words(found.screen.name), words(screenSaid(st, found.map, found.screen, true))];
  showHidden(session, screenHideable(world.id, st, found.map, found.screen), shown, [text, quiet]);
  return oneWindow ? quiet : text;
}

/**
 * A screen's 👁 Show on map or 🙈 Hide from map (whichever applies), for its right-click menu on the minimap and the
 * full map and the full map's side: greyed on a map hidden from viewers. `done`: what to tell the host after.
 */
export function screenShownItem(session: Session, world: World, ref: ScreenRef, oneWindow: boolean, done: (text: string) => void): MenuItem | null {
  const st = session.worlds?.[world.id];
  const found = findIn(world, ref);
  if (!st || !found) return null;
  const shown = !!mapState(objectSeen(session, world.id), st, found.map, found.screen);
  const off = found.map.visibility === 'hidden';
  return {
    label: shown ? '🙈 Hide from map' : '👁 Show on map',
    disabled: off,
    hint: off ? MAP_HIDDEN : shown ? 'Take it off the viewers’ map (walking onto it shows it again)' : 'Put it on the viewers’ map before anyone gets there',
    onclick: () => {
      const said = setScreenShown(session, world, ref, !shown, oneWindow);
      if (said) done(said);
    },
  };
}

/**
 * The RPG part of the 🙈 Hidden here row: the objects on the screen viewers follow (every party's in split view, as the
 * stage shows them) that were made hidden or are hidden now, in each screen's order. Not what viewers never see anyway.
 */
export function hiddenObjectsHere(game: Game, session: Session): ObjectHideable[] {
  const { world, st, seen } = rpgNow(game, session);
  if (!world || !st || !seen) return [];
  const focus = focusRef(st);
  const refs = st.split ? occupiedScreens(st).slice(0, 4) : focus ? [focus] : [];
  const out: ObjectHideable[] = [];
  for (const ref of refs) {
    const screen = findIn(world, ref)?.screen;
    for (const el of screen ? allElements(st, screen) : []) {
      if (neverShown(el) || st.objects[el.id]?.taken || out.some((h) => h.el.id === el.id)) continue;
      const h: ObjectHideable = { kind: 'object', world: world.id, el };
      if (startsHidden(h) || objectHidden(seen.reveals, world.id, el)) out.push(h);
    }
  }
  return out;
}

/**
 * The objects on the host box's Objects here line: the followed party's screen's, as viewers would see them, each with a
 * name or a kind (RpgHost lists them; a hidden one carries its own 👁 there, so 🙈 Hidden here leaves it out).
 */
export function objectsLine(game: Game, session: Session): SlideElement[] {
  const { world, st, seen } = rpgNow(game, session);
  const ref = st && focusRef(st);
  const screen = world && ref ? findIn(world, ref)?.screen : undefined;
  return st && screen && seen ? screenElements(st, screen, false, seen).filter((e) => e.role || e.name) : [];
}

/**
 * Whether a thing of the 🙈 Hidden here row is one of the Objects here line's (objectsLine), which have their own 👁 there:
 * its ✨ Show all shows only those, and 🙈 Hidden here lists (and shows, and hides again) all but those. Never another
 * party's screen's objects in split view, nor a covered item (HOST-UX-SPEC 4.2).
 */
export function onObjectsLine(game: Game, session: Session): (h: Hideable) => boolean {
  const line = new Set(objectsLine(game, session).map((e) => e.id));
  return (h) => h.kind === 'object' && line.has(h.el.id);
}

/** An RPG object as the hidden record knows it (hidden.ts). */
export type ObjectHideable = Extract<Hideable, { kind: 'object' }>;

/** What the 🙈 Hidden here row calls an object: its name, or in one window a hidden one's “🙈 Hidden object 1” (hiddenNames). */
export function objectRowLabel(game: Game, session: Session, elId: string, oneWindow: boolean): string {
  const found = objectAt(game, session, elId);
  if (!found) return '?';
  if (!oneWindow || !nameSecret(found.seen, found.st, found.screen, found.el)) return objectName(found.el);
  return hiddenNames(found.st, found.screen, found.seen).get(elId) ?? hiddenCount(1);
}

/** What an object's card's buttons run with (the round's run context, without who they're for). */
export type ObjectRun = Pick<RunContext, 'live' | 'selected' | 'teams'>;

/**
 * One of an object's card's buttons, in the card's words and order: its card and its menu show the same list. `run`
 * does it and says what to tell the host (`close`: the card closes after). `asks`: it asks something first, so its
 * menu item opens the card instead ('who': nobody to run it for; 'locked': a locked doorway asks before going through).
 */
export interface ObjectAct {
  id: string;
  label: string;
  /** `anyway`: the host overruled its Needs a token (Shift+click, or Run it anyway): it runs without it. */
  run: (anyway?: boolean) => { text?: string; close?: boolean };
  asks?: 'who' | 'locked';
  /** It needs a token nobody here holds: what its card answers ("Nobody here holds 🗝 Old key"), with Run it anyway. */
  needs?: string;
  /** While it asks who: only these, and its question ("Who uses their 🗝 Old key?"). (Nobody listed: anyone.) */
  ask?: { ids: string[]; text: string };
  /**
   * One window, and the token it needs is 🔒: its tooltip and its menu line's hint are the same whether or not the one
   * picked holds it (only a press may say so, HOST-UX-SPEC 4.6).
   */
  quietNeeds?: boolean;
  disabled?: boolean;
  title?: string;
  /** A small button on its card (🔒 Lock, ▶ Run all). */
  small?: boolean;
  /**
   * Every player it goes to, when its label's " → Ann, Bob +6" names only two ("Ann, Bob, Cy & Dee"): its tooltip and
   * its menu line's hint end with "For …".
   */
  who?: string;
}

/**
 * A Reveal or Hide action pointing at an object whose name one window never says (nameSecret): the screen it's on, as
 * one window may say it ("? (not visited)" until the party has stood on it), and what the host panel calls it there
 * (hiddenNames: "🙈 Hidden object 1", when it has one). Null for any other action.
 */
export function secretTarget(game: Game, session: Session, a: Action): { screen: string; alias?: string } | null {
  if ((a.do !== 'reveal' && a.do !== 'hide') || !a.object) return null;
  const t = objectAt(game, session, a.object);
  if (t)
    return nameSecret(t.seen, t.st, t.screen, t.el)
      ? { screen: screenSaid(t.st, t.map, t.screen, true), alias: hiddenNames(t.st, t.screen, t.seen).get(t.el.id) }
      : null;
  // (On a look of its screen not up now: secret as its author made it.)
  const world = game.worlds?.find((w) => objectsWhere(w).some((x) => x.el.id === a.object));
  const o = world && objectsWhere(world).find((x) => x.el.id === a.object);
  return world && o?.el.secret && !neverShown(o.el) ? { screen: screenSaid(session.worlds?.[world.id], o.map, o.screen, true) } : null;
}

/**
 * An object's card's buttons (ObjectCard draws them; its menu lists them first). `picked`: the players picked on the
 * card (or selected), null for nobody, so they're for everyone standing there. `oneWindow`: viewers see them, so a
 * Reveal or Hide of a secret object never names it (secretTarget), nor does what a button tells the host.
 */
export function objectActs(game: Game, session: Session, elId: string, run: ObjectRun, picked: string[] | null, oneWindow = false): ObjectAct[] {
  const found = objectAt(game, session, elId);
  if (!found) return [];
  const { world, st, screen, el } = found;
  const o = st.objects[el.id];
  const role = el.role;
  const secret = nameSecret(found.seen, st, screen, el);
  const title = objectName(el);
  const here = session.players.filter((p) => st.positions[p.id]?.screen === screen.id).map((p) => p.id);
  // Who a "Host picks who" button goes to (HOST-UX-SPEC 4.3): the players picked on the card, else the selected ones, else
  // whose turn it is when the adventure takes turns and they're here, else nobody yet: the card asks (Everyone here is
  // one of its choices, never the fallback). The buttons' names say who (→ Bob), so the label and the run can't differ.
  // (Every name unpicked on the card is nobody, never back to the selected ones: the card asks, as its names row shows.)
  const unpicked = !!picked && !picked.length;
  const aim: WhoFor = unpicked ? { by: 'ask', ids: [] } : whoFor(game, session, run.selected, { picked, here });
  const who = aim.ids;
  const whoNames = names(session, who) || 'nobody';
  // (A pile picked up with nobody picked goes to one player: whose turn it is when they're here, else the first one here
  // with room for it.)
  const up = rpgTurns(game, session) ? whosUp(game, session) : undefined;
  const crowd = picked ?? (up && here.includes(up) ? [up] : here);
  const teams = !!run.teams;
  const ctx: RunContext = {
    game,
    session,
    live: run.live,
    world,
    st,
    selected: unpicked ? [] : run.selected,
    teams,
    chosen: who,
    at: screen.id,
    ...offersIn(session, `object:${el.id}`),
    hide: oneWindow,
    owner: { world: world.id, el: el.id, name: title },
  };
  /**
   * An action's words: one window's (`quiet`) never name a secret object it reveals or hides, saying "a hidden object"
   * (a button: what the host panel calls it, `alias`, so two of them can be told apart), nor a map screen the party
   * hasn't stood on ("Show ? (not visited) on the map").
   */
  const words = (a: Action, quiet: boolean, alias = false) => {
    const t = quiet && secretTarget(game, session, a);
    if (t) return `${a.do === 'reveal' ? 'Show' : 'Hide'} ${(alias && t.alias) || hiddenCount(1)} (${t.screen})`;
    return (quiet && screenTargetWords(game, session, a)) || describeAction(game, a, undefined, teams, undefined, quiet);
  };
  /** A step's two texts (ActionEvent.quiet): one window's names neither this object nor what it reveals while they're secret. */
  const say = (what: (quiet: boolean) => string): [text: string, quiet: string | undefined] => {
    const text = `${title}: ${what(false)}`;
    const quiet = `${secret ? 'A hidden object' : title}: ${what(true)}`;
    return [text, quiet === text ? undefined : quiet];
  };
  const said = (a: Action) => say((q) => words(a, q));
  // A button for the selected players runs for those picked on the card (they're the selected ones unless the host picked
  // others there), so a pick on its names row answers it, and a one of a kind goes to the one picked there (HOST-UX-SPEC 1.10).
  const ctxFor = (a: Action): RunContext => ('who' in a && a.who === 'selected' ? { ...ctx, selected: picked ?? [] } : ctx);
  /** Whether a pick on the card can answer it while it waits ("Host picks who", or the selected players): only then does the card ask. */
  const cardPicks = (a: Action): boolean => ['ask', 'selected'].includes((a as { who?: Who }).who ?? 'ask');
  /**
   * A button that needs a token (HOST-UX-SPEC 4.5): who holds it among whom it's for now (`first`: picked, selected, or
   * whose turn), else among everyone here (for a "Host picks who" button, or one acting on no player); one whose maker
   * chose who looks among those picked that it acts on first, so a pick says whose token pays (needsAmong). `movers`:
   * whom a way through moves (the party, or those picked). Null when it needs none.
   */
  const gateOf = (a: Action, movers?: string[]): NeedsGate | null => {
    if (!a.needs) return null;
    const forHolder = !movers && (!needsPlayers(a, game) || ((a as { who?: Who }).who ?? 'ask') === 'ask');
    if (movers || forHolder) return needsGate(game, session, a, movers ?? who, forHolder || (movers && !movers.length) ? here : [], oneWindow);
    const [first, rest] = needsAmong(ctxFor(a), (a as { who?: Who }).who);
    const gate = needsGate(game, session, a, first, rest, oneWindow);
    // (Nobody it acts on, and no pick on the card can answer it (whoever's up, with nobody up): it says why, not asks.)
    return !gate.ok && gate.ask && !gate.ask.length && !cardPicks(a) ? { ok: false, text: gate.text } : gate;
  };
  /** Its name's end for what it needs and whom it goes to: ": needs 🗝 Old key → Bob" (the holder, once it's known). */
  const needsName = (a: Action, gate: NeedsGate | null, arrow: string): string => {
    if (!gate) return arrow;
    const tail = needsTail(game, session, a, oneWindow);
    if (gate.ok && gate.holder && arrow) return `${tail}${whoArrow(session, { by: 'picked', ids: [gate.holder] })}`;
    return `${tail}${arrow && !gate.ok && gate.ask?.length ? ' → ?' : arrow}`;
  };
  /** What a card does with a button its token's gate stops: asks who (only the holders), or answers with Run it anyway. */
  const gateAct = (gate: NeedsGate | null, a: Action): Partial<ObjectAct> => {
    const quiet = gate && needsMasked(game, session, a, oneWindow) ? { quietNeeds: true } : {};
    if (!gate || gate.ok) return quiet;
    if (gate.ask) return { asks: 'who', ...(gate.ask.length ? { ask: { ids: gate.ask, text: gate.text } } : {}), ...quiet };
    return { needs: gate.text, ...quiet };
  };
  const acts: ObjectAct[] = [];
  const door = role?.class === 'doorway';
  if (role?.class === 'doorway') {
    const locked = o?.locked ?? role.locked ?? false;
    const lock = locked ? { asks: 'locked' as const } : {};
    // Its ways through: every 🚪 Go to a screen in its Buttons list (told by its kind, MERGES-3-SPEC §D), first on the
    // card, whatever their place in the list. With none, Go through says it leads nowhere yet.
    const ways = doorWays(role.actions);
    if (!ways.length) {
      const through = (players?: string[]) => () => goThrough(game, session, el.id, players, here);
      acts.push({ id: 'go', label: '🚪 Go through (party)', run: through(), ...lock });
      if (picked?.length) acts.push({ id: 'go-only', label: `🚪 Only ${whoNames}`, run: through(who), ...lock });
    }
    ways.forEach((a, i) => {
      // With two or more, each says where it goes: in one window a screen the party hasn't stood on is "way 2" (its place
      // among the door's ways through), so two of them can still be told apart.
      // Two that go to the same screen (with another Arrive at) add their place too: " to Cave, way 2".
      const twin = ways.some((b) => b !== a && b.to.map === a.to.map && b.to.screen === a.to.screen);
      const way: Way = { to: a.to, arrive: a.arrive, n: ways.length > 1 ? i + 1 : undefined, twin };
      const where = way.n === undefined ? '' : wayWords(world, st, way, oneWindow);
      // (One that needs a token goes through for its holder among those going, or everyone here for the party: the
      // same step takes it when it's used up. Overruled, it goes without; else, while its gate is shut (nobody to go,
      // or which holder), it goes nowhere and says why.)
      const through = (players?: string[], gate?: NeedsGate | null) => (anyway?: boolean) =>
        gate && !gate.ok && !anyway
          ? { text: gate.text }
          : goThrough(game, session, el.id, players, here, way, !anyway && gate?.ok && gate.holder ? { a, holder: gate.holder } : undefined);
      const tail = (gate: NeedsGate | null) => (gate ? needsTail(game, session, a, oneWindow) : '');
      if (!a.who || a.who === 'party') {
        // (Those picked first, then everyone here: it moves the whole party, so any of them may hold it.)
        const partyGate = a.needs ? needsGate(game, session, a, picked?.length ? who : [], here, oneWindow) : null;
        acts.push({
          id: `go:${a.id}`,
          label: `🚪 Go through${where} (party)${tail(partyGate)}`,
          run: through(undefined, partyGate),
          ...lock,
          ...gateAct(partyGate, a),
        });
        if (picked?.length) {
          const onlyGate = gateOf(a, who);
          acts.push({
            id: `go-only:${a.id}`,
            label: `🚪 Only ${whoNames}${where}${tail(onlyGate)}`,
            run: through(who, onlyGate),
            ...lock,
            ...gateAct(onlyGate, a),
          });
        }
        return;
      }
      // (A Who the maker chose: one button, for them, no "Only" twin. Nobody to go: it asks, as any button does, when a
      // pick on the card can answer it.)
      const chosen = targets(ctxFor(a), a.who);
      // (Nobody to go: the gate looks among everyone here, so the button still names what it needs; a "Host picks who"
      // way through then goes for the one holder, HOST-UX-SPEC 4.5.)
      const gate = gateOf(a, chosen);
      const movers = !chosen.length && a.who === 'ask' && gate?.ok && gate.holder ? [gate.holder] : chosen;
      acts.push({
        id: `go:${a.id}`,
        label: `🚪 Go through${where} (${names(session, movers) || 'nobody'})${tail(gate)}`,
        ...(movers.length ? lock : cardPicks(a) ? { asks: 'who' as const } : {}),
        ...gateAct(gate, a),
        run: movers.length ? through(movers, gate) : () => ({ text: 'Pick who it’s for first' }),
      });
    });
    acts.push({
      id: 'lock',
      label: locked ? '🔓 Unlock' : '🔒 Lock',
      small: true,
      run: () => {
        const [text, quiet] = objectSay(el, secret, (n) => `${locked ? 'Unlock' : 'Lock'} ${n}`);
        logged(session, text, () => (override(st, el.id).locked = !locked), undefined, quiet);
        return {};
      },
    });
  } else if (role?.class === 'item') {
    // Who picks it up: the first one picked (it goes to one player); with nobody picked, a pile goes to the first one here
    // with room for it. (One window: never skipping one for a 🔒 count viewers don't see, or the name would say they're
    // full. Full, pickUp says so in masked words.)
    const f = pileToken(game, session, el);
    const room = (id: string) => (oneWindow && !statSeenBy(f!, PANEL_VIEWER, id)) || tokenRoom(game, session, id, f!) > 0;
    const picker = !picked && f ? (crowd.find(room) ?? crowd[0]) : crowd[0];
    const pickerName = session.players.find((p) => p.id === picker)?.name ?? 'Nobody';
    const left = pileAmount(st, el);
    // (Only what fits under their max, "3 of 5 🪙 Gold"; the rest stays on the screen.)
    const fits = f && picker ? Math.min(left, tokenRoom(game, session, picker, f)) : left;
    // (One window: a 🔒 token's pile is "a token" or "some tokens", never how much fits.)
    const what = !f
      ? role.nothing
        ? title
        : pileWords({ ...MADE_UP, name: title }, left)
      : oneWindow && !statSeenBy(f, PANEL_VIEWER, picker)
        ? tokenWords(f, left, PANEL_VIEWER, picker)
        : fits > 0 && fits < left
          ? `${fits} of ${pileWords(f, left)}`
          : pileWords(f, left);
    acts.push({
      id: 'pick',
      label: `✋ ${pickerName} picks up ${what}`,
      ...(role.nothing ? { disabled: true, title: NOTHING_TO_GIVE } : {}),
      run: () => {
        if (!picker) return { text: 'Pick who picks it up' };
        const before = session.actionLog?.at(-1)?.id;
        const text = pickUp(game, session, st, el, picker, oneWindow);
        // (Only once it was picked up: "can't carry any more" keeps the card open to pick someone else.)
        return { text, close: session.actionLog?.at(-1)?.id !== before };
      },
    });
  }
  // Its Buttons list, in order: 💬 Talk and 🛒 Shop are entries in it (an Open a shop whose shop is gone is greyed out).
  const list = role?.actions ?? [];
  const shops = list.filter((a) => a.do === 'shop').length;
  /** Why it can't run yet, as the button answers: nobody to run it for, or a one of a kind with several to go to. */
  const waits = (a: Action): string | null => {
    // (One that needs a token waits on its holder: the gate says when it can run, HOST-UX-SPEC 4.5.)
    const gate = gateOf(a);
    if (gate) return gate.ok ? uniqueAsk({ ...ctxFor(a), chosen: gate.holder ? [gate.holder] : who }, a) : gate.text;
    return needsPlayers(a, game) && !targets(ctxFor(a), (a as { who?: Who }).who).length ? 'Pick who it’s for first' : uniqueAsk(ctxFor(a), a);
  };
  for (const a of list) {
    // (A doorway's ways through are its first buttons, above.)
    if (door && a.do === 'move') continue;
    // (One made in a game with no shops has none chosen.)
    const shopGone = a.do === 'shop' && !game.shops?.some((x) => x.id === a.shop) ? (a.shop ? SHOP_GONE : NO_SHOP) : null;
    const wait = waits(a);
    const gate = gateOf(a);
    // (Overruled, a button that needs a token runs without it, as any button would: it may still wait for who.)
    const plainWait = gate ? (needsPlayers(a, game) && !targets(ctxFor(a), (a as { who?: Who }).who).length ? 'Pick who it’s for first' : null) : wait;
    const arrow = picksWho(a, game) ? whoArrow(session, aim) : '';
    // (The arrow kept two names and a count: every name for its tooltip. Not when the token's holder took its place.)
    const all = arrow && a.do !== 'shop' && aim.by !== 'ask' && aim.ids.length > 2 && !(gate?.ok && gate.holder) ? names(session, aim.ids) : '';
    acts.push({
      id: `a:${a.id}`,
      label: a.do === 'shop' ? shopLabel(game, a.shop, shops) + needsName(a, gate, '') : words(a, oneWindow, true) + needsName(a, gate, arrow),
      ...(all ? { who: all } : {}),
      ...(gate ? gateAct(gate, a) : wait && cardPicks(a) ? { asks: 'who' as const } : {}),
      ...(shopGone ? { disabled: true, title: shopGone } : {}),
      run: (anyway) => {
        if (shopGone) return { text: shopGone };
        if (anyway && gate) return plainWait ? { text: plainWait } : { text: runAction({ ...ctxFor(a), anyway: true }, a, ...said(a)) };
        return wait ? { text: wait } : { text: runAction(ctxFor(a), a, ...said(a)) };
      },
    });
  }
  // ▶ Run all: every button but 💬 Talk and 🛒 Shop (and a doorway's ways through), as one step.
  const runnable = runAllOf(list, role?.class);
  if (runnable.length > 1)
    acts.push({
      id: 'all',
      label: '▶ Run all',
      small: true,
      title: door ? 'Every button above but 🚪 Go through, 💬 Talk and 🛒 Shop, in order' : 'Every button above but 💬 Talk and 🛒 Shop, in order',
      // (It asks only when a pick on the card can answer every button that waits: else it just says why.)
      ...(runnable.some(waits) && runnable.filter(waits).every(cardPicks) ? { asks: 'who' as const } : {}),
      run: () => {
        const wait = runnable.map(waits).find(Boolean);
        if (wait) return { text: wait };
        let out: string[] = [];
        // One undoable step for all of them.
        const [text, quiet] = say((q) => runnable.map((a) => words(a, q)).join(', '));
        // (A score card a button puts up waits with the step: an Undo of it takes the card off too.)
        holdScores(session, ctx.offerScore, (offerScore) =>
          logged(session, text, () => (out = runnable.map((a) => runAction({ ...ctxFor(a), offerScore }, a, ...said(a)))), undefined, quiet),
        );
        return { text: out.join(' · ') };
      },
    });
  return acts;
}

/** An Open a shop button whose shop was deleted: greyed out on the card, with this hint. */
const SHOP_GONE = 'That shop no longer exists: pick another with ✎ Edit';
/** One with no shop chosen (added while the game had none): greyed out too, with this hint. */
const NO_SHOP = 'No shop chosen: pick one with ✎ Edit';

/**
 * What an object's ▶ Run all runs: every button in its list but 💬 Talk and 🛒 Open a shop (they open something to stay
 * on), and on a 🚪 Doorway (`kind`) its ways through (each 🚪 Go to a screen: the owner's answer, MERGES-3-SPEC §D).
 */
export const runAllOf = (list: readonly Action[], kind?: ObjectClass): Action[] =>
  list.filter((a) => !(a.do === 'popup' && a.talk) && a.do !== 'shop' && !(kind === 'doorway' && a.do === 'move'));

/**
 * One way through a doorway: where it goes, where it arrives, and (with two or more) its place among them, from 1
 * (`twin`: another of its ways goes to the same screen).
 */
type Way = { to: ScreenRef; arrive?: Id; n?: number; twin?: boolean };

/**
 * Where one of two or more ways through goes, as its button and its step say it: " to Cave"; in one window (`hide`) a
 * screen the party hasn't stood on is ", way 2" (never "? (not visited)", which would read the same on two buttons),
 * as is a screen deleted since. Two ways to the same screen add their place: " to Cave, way 2" (not where each arrives,
 * which can be a hidden object).
 */
function wayWords(world: World, st: WorldState, way: Way, hide: boolean): string {
  const there = findIn(world, way.to);
  if (!there || (hide && !screenNamed(st, there.map, there.screen))) return `, way ${way.n}`;
  return ` to ${there.screen.name}${way.twin ? `, way ${way.n}` : ''}`;
}

/**
 * An Open a shop button on an RPG object's card and menu: “🛒 Shop” when it's the object's only one (`shops`: how many it
 * has), else “🛒 <its shop>”. (Elsewhere, and in its step, it says “Open <its shop>”, describeAction.)
 */
export function shopLabel(game: Game, shop: Id, shops: number): string {
  const name = shops > 1 ? game.shops?.find((s) => s.id === shop)?.name : undefined;
  return `🛒 ${name ?? 'Shop'}`;
}

/**
 * Go through a doorway object by one of its ways through (`way`: a 🚪 Go to a screen of its list; none: it leads nowhere
 * yet), the party standing at it or `players`, as one step: they arrive where it leads, at its Arrive at. `here`: the
 * players on its screen. With two or more ways (`way.n`) its step says where to, as its button does (its quiet text in
 * one window's words, wayWords). Returns what to tell the host, and closes its card.
 */
export function goThrough(
  game: Game,
  session: Session,
  elId: string,
  players: string[] | undefined,
  here: string[],
  way?: Way,
  needs?: { a: Action; holder: string },
): { text?: string; close?: boolean } {
  const found = objectAt(game, session, elId);
  const to = way?.to;
  if (!found || !to || !findIn(found.world, to)) return { text: 'This doorway leads nowhere yet' };
  const { world, st, screen, el } = found;
  // "The party" is whoever stands at this doorway (the followed party may be somewhere else).
  const active = activeParty(st)?.members ?? [];
  const partyHere = active.some((m) => here.includes(m));
  const movers = players ?? (partyHere ? undefined : here);
  const label = players ? names(session, players) : 'Party';
  const [said, masked] = objectSay(el, nameSecret(found.seen, st, screen, el), (n) => `${label} through ${n}`);
  // (Said before they go: one window's words name a screen only if the party had stood on it.)
  const text = way.n === undefined ? said : `${said}${wayWords(world, st, way, false)}`;
  const quiet = way.n === undefined ? masked : `${masked ?? said}${wayWords(world, st, way, true)}`;
  const move = () => moveTo(game, st, world, to, { players: movers, arriveAt: way.arrive, session });
  // (One that needs a token: "Bob uses 🗝 Old key: Party through Door", the key taken in the same step.)
  if (needs) usingNeeds(game, session, needs.a, needs.holder, text, quiet === text ? undefined : quiet, move);
  else logged(session, text, move, undefined, quiet === text ? undefined : quiet);
  blip(app.live, 'doorway');
  announce(`${label} went through ${objectName(el)} to ${findIn(world, to)?.screen.name}`);
  return { close: true };
}

/**
 * An object's right-click menu, on the stage or in the host panel's list: its card's buttons first, in the card's words
 * and order (one that asks something first opens the card), then 🗂 Open its card, ✎ Edit, reveal or hide it, then
 * remove it (`removed` gets what to tell the host; `closed` closes its card once a button says so; `cardOpen`: its card
 * is the one open, so the Delete key removes it too, and its item shows the key). `oneWindow`: viewers
 * see the menu, so a secret object with an `alias` (see hiddenNames: "🙈 Hidden object 1") is headed by that, never its
 * name, and its buttons and ✎ Edit wait on its card (behind 👁 Show, as there); nor does a button name a secret object it
 * reveals.
 */
export function objectMenu(
  game: Game,
  session: Session,
  elId: string,
  {
    open,
    removed,
    closed,
    edit,
    run,
    oneWindow = false,
    alias: given,
    cardOpen = false,
    make,
  }: {
    open: () => void;
    removed: (text: string) => void;
    closed?: () => void;
    edit?: () => void;
    run?: ObjectRun;
    oneWindow?: boolean;
    alias?: string;
    cardOpen?: boolean;
    /** 💠 Make it a token… (tokenfly.ts objectToken: only while viewers see it). */
    make?: MenuItem | null;
  },
): MenuEntry[] {
  const found = objectAt(game, session, elId);
  if (!found) return [];
  const { st, el } = found;
  const name = objectName(el);
  const shown = audienceSees(found.seen, el, st.objects[elId]);
  // (One window: what the panel calls it, whoever asks for its menu: the stage's card or blur of it too.)
  const alias = given ?? (oneWindow ? hiddenNames(st, found.screen, found.seen).get(elId) : undefined);
  const masked = oneWindow && !shown && !!alias;
  const acts = run && !masked ? objectActs(game, session, elId, run, run.selected.length ? run.selected : null, oneWindow) : [];
  const press = (a: ObjectAct) => () => {
    if (a.asks || a.needs) return open();
    const r = a.run();
    if (r.text) toast(r.text, 3000);
    if (r.close) closed?.();
  };
  /** Its hint, then "For Ann, Bob, Cy & Dee" when the label names only two of them. */
  const forAll = (a: ObjectAct, hint: string | undefined) => (a.who ? [hint, `For ${a.who}`].filter(Boolean).join(' · ') : hint);
  return menuOf({
    heading: masked ? alias : name,
    now: acts.map((a) => ({
      label: a.label,
      disabled: a.disabled,
      // (One window, a 🔒 token it needs: the same hint whether or not the one picked holds it, a lock's aside.)
      hint: forAll(
        a,
        a.quietNeeds
          ? a.asks === 'locked'
            ? 'It’s locked: its card asks first'
            : 'Needs a token: its card runs it, or says who can’t'
          : a.needs
            ? `${a.needs}: its card has Run it anyway`
            : a.asks === 'who'
              ? (a.ask?.text ?? 'Pick who it’s for on its card')
              : a.asks === 'locked'
                ? 'It’s locked: its card asks first'
                : a.title,
      ),
      onclick: press(a),
    })),
    open: [
      { label: '🗂 Open its card', onclick: open },
      // (Not while it's masked: the live editor lists it by name, on stream. Its card's ✎ Edit waits behind 👁 Show too.)
      ...(edit && !masked ? [{ label: '✎ Edit', hint: 'Its screen in the live editor: move, resize, restyle, or give it buttons', onclick: edit }] : []),
    ],
    // (Not for hotspots, arrival points and no-go areas: viewers never see them, so a Reveal would do nothing.)
    verbs: [
      ...(neverShown(el) ? [] : [{ label: shown ? '🙈 Hide from viewers' : '👁 Show to viewers', onclick: () => setObjectShown(game, session, elId, !shown) }]),
      ...(make && !masked ? [make] : []),
    ],
    // (Off its screen, for this game: the editor's object stays. The Delete key takes off the object whose card is open.)
    delete: { label: '🗑 Remove', ...(cardOpen ? { keys: 'Delete' } : {}), onclick: () => removed(removeObject(game, session, elId, oneWindow) ?? '') },
  });
}

/** How many tokens are in a pile now (some may have been picked up already). */
export function pileAmount(st: WorldState | undefined, el: SlideElement): number {
  return Math.max(0, st?.objects[el.id]?.amount ?? el.role?.qty ?? 1);
}

/** What a pile that gives nothing says (an old pile of gold from a game that had no currency to give). */
const NOTHING_TO_GIVE = 'This pile gives nothing: pick its token with ✎ Edit';

/** A token made up for a pile with none picked, as its words say it before it's made (named after the object). */
const MADE_UP: StatField = { id: '', name: '', type: 'number', audience: 'sheet' };

/** `n` of token `f` in a pile, as the host reads it: one by its name ("🧪 Potion"), more with how many ("3 🧪 Potion"). */
const pileWords = (f: StatField, n: number): string => (n === 1 ? tokenHeading(f) : tokenWords(f, n, HOST_VIEWER));

/**
 * The token a pile on a screen gives (💠 Tokens), as the show has it: the one it names, else none (a pile that gives
 * nothing, or one with no token picked: a token made up for this show, named after the object).
 */
export function pileToken(game: Game, session: Session, el: SlideElement): StatField | undefined {
  return el.role?.class === 'item' && !el.role.nothing ? tokenOf(game, session, el.role.item) : undefined;
}

/**
 * A player picks up a pile of tokens lying on a screen: as many as they have room for (its max; a one-of-a-kind token
 * someone else holds, none), the rest staying on the screen; it's gone once they have it all. A pile with no token picked
 * gives a token made up for this show, named after the object. Returns what to tell the host: in one window
 * (`oneWindow`) a 🔒 token's is "Bob picks up a token", with no amounts (its step keeps both words).
 */
export function pickUp(game: Game, session: Session, st: WorldState, el: SlideElement, playerId: string, oneWindow = false): string {
  const role = el.role;
  const who = names(session, [playerId]);
  const title = objectName(el);
  const viewer = panelViewer(oneWindow);
  // (One window never names a hidden one: a pile under its card or blur is dragged on stream. See objectSay.)
  const at = objectAt(game, session, el.id);
  const secret = !!at && nameSecret(at.seen, st, at.screen, el);
  // (A pile that gives nothing stays where it is, as it did before tokens.)
  if (role?.class !== 'item' || role.nothing) return `${oneWindow && secret ? 'A hidden object' : title} gives nothing: pick its token with ✎ Edit`;
  const f = pileToken(game, session, el);
  const amount = pileAmount(st, el);
  const room = f ? pileFits(game, session, f, amount, playerId, viewer) : { fits: amount };
  if (room.why !== undefined) return room.why;
  const { fits } = room;
  // What they got ("3 🧪 Potion"), and the object's name when it says something else ("(Treasure)"); only part of it:
  // what's left. (`name`: the object's, or for one window "a hidden object", which a pile of no token is all of.)
  const words = (name: string): string => {
    if (!f && name !== title) return `${who} picks up ${name}`;
    const got = pileWords(f ?? { ...MADE_UP, name }, fits);
    return fits < amount
      ? `${who} picks up ${got} of ${name} (the most they can carry): ${amount - fits} left`
      : `${who} picks up ${got}${name === (f?.name ?? name) ? '' : ` (${name})`}`;
  };
  const text = words(title);
  // (Its quiet words, kept, by the token as the game has it: a token shown on the plates now may be hidden again by the
  // time a redo row or a toast says them. A hidden pile's never name it.)
  const hidden = !!f && !statSeenBy(authored(f), PANEL_VIEWER, playerId);
  const quiet = hidden ? `${who} picks up ${tokenWords(authored(f), fits, PANEL_VIEWER, playerId)}` : secret ? words(hiddenCount(1)) : undefined;
  pileStep(
    game,
    session,
    playerId,
    f ?? (() => makeUpToken(session, title)),
    fits,
    [text, quiet],
    () => {
      if (fits < amount) override(st, el.id).amount = amount - fits;
      else override(st, el.id).taken = true;
    },
    app.live,
  );
  if (oneWindow && !!f && !statSeenBy(f, PANEL_VIEWER, playerId) && quiet) return quiet;
  return oneWindow && secret ? words(hiddenCount(1)) : text;
}

/**
 * Give to…: a player gives `n` of their token `tokenId` to another (a drag between cards or plates, their chip's menu),
 * as one step (tokens.ts moveToken: refused at the giver's min or the taker's max). Returns what to tell the host: the
 * step's words (`hide`: one window, where a 🔒 token's say "a token"), or why it wasn't given; null for nothing to do.
 */
export function giveTo(game: Game, session: Session, from: string, to: string, tokenId: string, n: number, hide = false): string | null {
  const f = tokenOf(game, session, tokenId);
  if (!f || from === to || !session.players.some((p) => p.id === to)) return null;
  const before = lastAction(session)?.id;
  const why = moveToken(game, session, from, to, f, n, panelViewer(hide));
  if (why) return why;
  const step = lastAction(session);
  // (A 🔒 token shown on the plates now is named, as ⬇ Drop and ✋ Pick up do: the step's kept quiet words never name it.)
  return step && step.id !== before ? (hide && !statSeenBy(f, PANEL_VIEWER, from) ? stepText(step, true) : step.text) : null;
}

/**
 * ⬇ Drop here: a player drops `n` of their token on the stage, as one step (a pile anyone can pick up again): at a spot on
 * the screen under it (dragged there), else next to them. Returns what to tell the host (`hide`: one window's words), or
 * why not; null outside an RPG round.
 */
export function dropHere(game: Game, session: Session, playerId: string, tokenId: string, n: number, at?: StagePoint, hide = false): string | null {
  const { st } = rpgNow(game, session);
  const by = st?.positions[playerId];
  const f = tokenOf(game, session, tokenId);
  if (!st || !by || !f) return null;
  const k = Math.max(1, Math.round(n) || 1);
  return dropToken(
    game,
    session,
    playerId,
    f,
    k,
    () => {
      const el = droppedObject(game, session, f, k, st, by);
      if (at) Object.assign(el, centredOn(at, el.w, el.h));
      const screen = at?.screen?.screen ?? by.screen;
      st.added[screen] ??= [];
      st.added[screen].push(el);
    },
    { viewer: panelViewer(hide), hide },
  ).text;
}

/** Make a party the one the audience follows and the pad moves. */
export function focusParty(game: Game, session: Session, partyId: string): void {
  const { st } = rpgNow(game, session);
  if (st) st.active = partyId;
}

/** Where something `w`×`h` goes next to a player (below, above, right, left of them) without covering anyone. */
function spotNear(st: WorldState, by: Position, w: number, h: number): { x: number; y: number } {
  const fit = (x: number, y: number) => ({ x: Math.round(Math.max(0, Math.min(SLIDE_W - w, x))), y: Math.round(Math.max(0, Math.min(SLIDE_H - h, y))) });
  const spots = [fit(by.x - w / 2, by.y + 90), fit(by.x - w / 2, by.y - 90 - h), fit(by.x + 100, by.y - h / 2), fit(by.x - 100 - w, by.y - h / 2)];
  const boxes = avatarBoxes(st, by.screen);
  return spots.find((s) => !boxes.some((b) => overlaps({ ...s, w, h }, b))) ?? spots[0];
}

/**
 * A pile of `n` of token `f` a player drops on their screen: its picture, or a label, with the 💠 Tokens class so it can
 * be picked up. It lands next to them, clear of the avatars. A 🔒 one (by the stage's eyes) is on the stage, so it's
 * "📦 🔒 a token", with no picture and not named.
 */
export function droppedObject(game: Game, session: Session, f: StatField, n: number, st: WorldState, by: Position): SlideElement {
  const t = tokenOf(game, session, f.id) ?? f;
  const el = pileLook(game, session, t, n);
  Object.assign(el, spotNear(st, by, el.w, el.h));
  el.role = { class: 'item', item: t.id, qty: n };
  return el;
}

/**
 * How a pile of `n` of token `f` dropped during the show looks on the stage, as the show has the token now: its picture
 * (or "📦 3 🧪 Potion"), or for a 🔒 one (by the stage's eyes) "📦 🔒 a token", not named. A new element, named so.
 */
export function pileLook(game: Game, session: Session, f: StatField, n: number): SlideElement {
  return pileElement(tokenOf(game, session, f.id) ?? f, n);
}

/** A pile dropped during the show, as droppedPiles finds it: where it lies. */
type DroppedPile = { st: WorldState; screen: string; id: string };

/**
 * The piles of token `id` dropped during the show (⬇ Drop here, a drag onto the stage) that still look as dropped (not
 * renamed since): their look follows the token's when it's shown on or hidden from the plates (relookPiles).
 */
export function droppedPiles(game: Game, session: Session, id: string): DroppedPile[] {
  const f = tokenOf(game, session, id);
  if (!f) return [];
  const out: DroppedPile[] = [];
  for (const st of Object.values(session.worlds ?? {}))
    for (const [screen, els] of Object.entries(st.added ?? {}))
      for (const el of els)
        if (el.role?.class === 'item' && el.role.item === id && !el.role.nothing && el.name === pileLook(game, session, f, el.role.qty ?? 1).name)
          out.push({ st, screen, id: el.id });
  return out;
}

/**
 * Those piles (droppedPiles) made to look as the token is now, after 👁 Show on the plates or Hide from the plates (run
 * inside that step): a 🔒 one hidden again is "📦 🔒 a token" on the stage, not its picture or name. Each keeps its place
 * and what it gives; it reads as many as are left in it.
 */
export function relookPiles(game: Game, session: Session, piles: readonly DroppedPile[]): void {
  for (const { st, screen, id } of piles) {
    const els = st.added[screen];
    const i = els?.findIndex((e) => e.id === id) ?? -1;
    const el = els?.[i];
    const f = el?.role?.class === 'item' ? tokenOf(game, session, el.role.item) : undefined;
    if (!el || !f) continue;
    const look = pileLook(game, session, f, el.role!.qty ?? 1);
    els[i] = { ...look, id: el.id, x: el.x, y: el.y, role: el.role, ...(el.secret ? { secret: el.secret } : {}) };
  }
}

/** The screen an object is on (authored or added) in the current world. */
export function objectAt(game: Game, session: Session, elId: string) {
  const { world, st, seen } = rpgNow(game, session);
  if (!world || !st || !seen) return null;
  for (const map of world.maps)
    for (const screen of map.screens) {
      const el = allElements(st, screen).find((e) => e.id === elId) ?? screen.slide.elements.find((e) => e.id === elId);
      if (el) return { world, st, map, screen, el, seen };
    }
  return null;
}

/** Put an improvised object on a screen (by default the one the audience follows). It starts hidden (the host reveals it). */
export function addLive(game: Game, session: Session, el: SlideElement, text: string, where?: ScreenRef): boolean {
  const { st } = rpgNow(game, session);
  const at = st && (where ?? focusRef(st));
  if (!st || !at) return false;
  el.secret = true;
  logged(session, text, () => {
    st.added[at.screen] ??= [];
    st.added[at.screen].push(el);
  });
  return true;
}

/** Where something `w`×`h` centred on a point of the stage goes, kept on the stage. */
export function centredOn(at: { x: number; y: number }, w: number, h: number): { x: number; y: number } {
  return { x: Math.round(Math.max(0, Math.min(SLIDE_W - w, at.x - w / 2))), y: Math.round(Math.max(0, Math.min(SLIDE_H - h, at.y - h / 2))) };
}

/** Text typed onto the stage: a wide band near the top, or lower down where no avatar stands on the screen on air. */
export function liveText(game: Game, session: Session, text: string): SlideElement {
  const el = { ...newTextEl(text), size: 72, w: 1200, h: 200, x: 360, y: 60 };
  el.name = text.length > 24 ? `${text.slice(0, 24)}…` : text;
  const { st } = rpgNow(game, session);
  const at = st && focusRef(st);
  const boxes = st && at ? avatarBoxes(st, at.screen) : [];
  // Below the stats strip when it's at the top.
  const top = game.theme?.scoreBar === 'top' ? 170 : 60;
  el.y = [top, top + 240, top + 480].find((y) => !boxes.some((b) => overlaps({ ...el, y }, b))) ?? top;
  return el;
}

/**
 * A file dropped on the stage: added to the game being played, then shown where it was dropped. `quiet`: viewers see
 * this window (one window), so it's named by what it is (Picture, Video, Sound), never by its file, and nothing it
 * throws names a file (nor does a toast for one of the game's with the same bytes).
 */
export async function droppedFile(game: Game, file: File, at: { x: number; y: number }, quiet = false): Promise<SlideElement> {
  const refused = quiet ? 'That file can’t go on a screen' : `“${file.name}” can’t go on a screen`;
  const ref = await addMediaFile(game, file, file.name, {}, { quiet }).catch((e: unknown) => {
    throw quiet ? new Error(refused) : e;
  });
  const el = ref.kind === 'image' ? newImageEl(ref.id, 480, 480) : ref.kind === 'video' ? newVideoEl(ref.id) : ref.kind === 'audio' ? newAudioEl(ref.id) : null;
  if (!el) throw new Error(refused);
  if (el.kind !== 'audio') Object.assign(el, centredOn(at, el.w, el.h));
  el.name = quiet ? QUIET_NAME[el.kind] : ref.name;
  return el;
}

export { findIn, focusRef, partyOn };

// ---------- ± on a token (a player's card, the plates' chips, the stage's menu, a player's menu) ----------

/**
 * Add `delta` to a token, as one step (tokens.ts giveToken / takeToken): "Ann: Tickets +1", "Pot +50", "The Boss: HP −1"
 * (`playerId`: GAME_OWNER, or any player, for a game or opponent token). In one window a 🔒 one's step says "Ann’s tokens
 * changed". Nothing changed (at its limit, or one of a kind someone else holds): no step, and what to tell the host (by
 * `viewer`'s eyes: a masked one isn't told the number); else null. Going down plays the hurt sound.
 */
export function bumpStat(game: Game, session: Session, playerId: string, f: StatField, delta: number, viewer: Viewer = PANEL_VIEWER): string | null {
  if (!delta) return null;
  return delta > 0 ? giveToken(game, session, playerId, f, delta, viewer, app.live) : takeToken(game, session, playerId, f, -delta, viewer, app.live);
}

/** Whose a stat's change is, as its step says it: the player's (or team's) name, an opponent's, or none (the game's). */
function statWho(session: Session, playerId: string, f: StatField): string | undefined {
  if (f.owner) return f.owner === 'opponent' ? f.opponent || undefined : undefined;
  return session.players.find((p) => p.id === playerId)?.name;
}

/**
 * ✎ Set… a token to `v` (within its min and max), or a stat (text, Yes/no, tags) to its new value, as one step: "Pot =
 * 500"; "a token changed" for a 🔒 one in one window. Returns what to tell the host when it wasn't set (one of a kind
 * someone else holds), else null.
 */
export function setStatNow(game: Game, session: Session, playerId: string, f: StatField, v: StatValue, viewer: Viewer = PANEL_VIEWER): string | null {
  if (f.type === 'number') return setToken(game, session, playerId, f, Number(v), viewer);
  const value = clampStat(f, v);
  const to = `= ${Array.isArray(value) ? value.join(', ') : value}`;
  const who = statWho(session, playerId, f);
  const text = `${who ? `${who}: ` : ''}${f.name} ${to}`;
  const quiet = statWords(f, to, PANEL_VIEWER, who, playerId);
  logged(session, text, () => setStat(session, playerId, f, value), undefined, quiet === text ? undefined : quiet);
  return null;
}

/**
 * Convert (👥 Players): `amt` of each of `ids`' score into token `cf` (`toToken`: any token the players hold), or back
 * into the score, as one step for them all. Score → token: a player with less score than that is left out, and only
 * what fits under the token's max goes (the rest stays as score). Token → score: never below its min (a player without
 * that much is left out). A 🔒 token's step and points say "a token changed" in one window, and what it tells the host
 * (by `viewer`'s eyes) gives no amount of it. Returns what to tell the host (null: all of it done, nothing to say).
 */
export function convertNow(game: Game, session: Session, ids: string[], cf: StatField, amt: number, toToken: boolean, viewer: Viewer): string | null {
  const want = Math.abs(Math.round(amt));
  if (!want || !ids.length) return null;
  const live = liveGame(game, session);
  const sym = game.settings.currencySymbol;
  const notes: string[] = [];
  const going: { id: string; name: string; n: number }[] = [];
  const most = formatStat(cf, tokenMax(cf) ?? 0);
  for (const id of ids) {
    const name = session.players.find((p) => p.id === id)?.name;
    if (!name) continue;
    const quiet = !statSeenBy(cf, viewer, id);
    if (toToken) {
      const have = score(session, id);
      if (have < want) {
        notes.push(`${name} only has ${formatPoints(have, sym)}`);
        continue;
      }
      const room = tokenRoom(game, session, id, cf);
      if (room <= 0) {
        notes.push(quiet ? `${name} can’t take more of that` : `${name}’s ${cf.name} is full (${most} at most)`);
        continue;
      }
      // One of a kind nobody holds yet: the first one picked gets it, the others keep their score (as a reward skips it).
      if (cf.unique && !cf.owner && going.length) {
        notes.push(quiet || !statSeenBy(cf, viewer, going[0].id) ? `${name}: a token: not given` : `${going[0].name} has ${cf.name}: not given`);
        continue;
      }
      const n = Math.min(want, room);
      if (n < want)
        notes.push(
          quiet
            ? `Only part of it fit for ${name}: the rest stays as score`
            : `Only ${formatStat(cf, n)} fit for ${name} (${cf.name} goes up to ${most}): the rest stays as score`,
        );
      going.push({ id, name, n });
    } else {
      const have = statNumber(live, session, id, cf) - Math.max(0, cf.min ?? 0);
      if (have < want) {
        notes.push(quiet ? `${name} doesn’t have that much to convert` : `${name} only has ${formatStat(cf, Math.max(0, have))} to convert`);
        continue;
      }
      going.push({ id, name, n: want });
    }
  }
  if (!going.length) return notes.join(' · ') || null;
  // (Kept, so by the token as the game has it: see tokens.ts bump.)
  const hidden = !statSeenBy(authored(cf), PANEL_VIEWER, going[0].id);
  const pts = (n: number) => formatPoints(n, sym);
  const text = going.map((x) => (toToken ? `${x.name}: ${pts(x.n)} score → ${formatStat(cf, x.n)}` : `${x.name}: ${formatStat(cf, x.n)} → score`)).join(' · ');
  const quiet = going
    .map((x) => (toToken ? `${x.name}: ${pts(x.n)} score converted, a token changed` : `${x.name}: a token changed, converted to score`))
    .join(' · ');
  logged(
    session,
    text,
    () => {
      for (const x of going) {
        if (toToken) {
          for (const e of applyScore(session, game, [x.id], -x.n, `Converted to ${cf.name}`)) if (hidden) e.quiet = 'Converted: a token changed';
          addStat(live, session, x.id, cf, x.n, 'convert');
        } else {
          addStat(live, session, x.id, cf, -x.n, 'convert');
          for (const e of applyScore(session, game, [x.id], x.n, `Converted from ${cf.name}`)) if (hidden) e.quiet = 'Converted: a token changed';
        }
      }
    },
    undefined,
    hidden ? quiet : undefined,
  );
  return notes.join(' · ') || null;
}

/**
 * The game's and opponents' tokens, as the show has them (liveGame): what the tools row's one 🏦 chip holds, always,
 * whether or not their plate is on the stage (a plate's right-click has the same verbs). In one window (`oneWindow`: the
 * panel's on stream) never a 🔒 one: no chip at all, not even masked.
 */
export function counterChips(game: Game, session: Session | null | undefined, oneWindow: boolean): StatField[] {
  return gameFields(liveGame(game, session)).filter((f) => f.type === 'number' && statSeenBy(f, panelViewer(oneWindow), GAME_OWNER));
}

// ---------- 🏦 The Bank's gives (docs/TOKEN-BANK-SPEC.md C.5, C.8) ----------

/** What a give from the Bank comes to: what to tell the host (the step's words, or why not), or a question to ask in it. */
export type BankResult = { say: string | null; ask?: undefined } | { ask: TokenAskReq; say?: undefined };

/** How the Bank gives: who reads it, one window (the panel's on stream), Shift held (move without asking), teams. */
export interface BankHow {
  /** The panel's viewer: in one window the viewers, but with 🫣 Peek on (then the host's). */
  viewer: Viewer;
  oneWindow: boolean;
  /** Shift+click (or Shift at a drop): a one of a kind someone else in the game holds moves at once, no question. */
  move?: boolean;
  /** Each player is a team: "pick one team". */
  teams?: boolean;
}

/**
 * The 🏦 Bank's click on token `tokenId` (or a drop on a name or a plate: `to` that one player): `n` of it for each of
 * `to` (players in the game), one undoable step or none (C.5's and C.8's tables in one place). A count or a thing: each
 * gets that many, several as one step (those with no room left out, and named). One of a kind: one player only; not held,
 * they get it; held by another player in the game, the move question ("Bob has Mario: move to Ann?", asked in the Bank),
 * or with `move` it moves at once; held by them already, or by someone taken out of the game, it isn't given. A token
 * masked to `viewer` (one window, a 🔒 one) says the same whatever it is: given ("Ann’s tokens changed"), or "🔒 Token 2
 * wasn’t given to Ann" for every cause; never a question, one player at a time. A game's or an opponent's token is
 * never given to a player. Every give tells the host its step's words (in one window the quiet ones for a 🔒 token).
 */
export function bankGive(game: Game, session: Session, tokenId: string, to: readonly string[], n: number, how: BankHow): BankResult {
  const f = tokenOf(game, session, tokenId);
  if (!f || f.owner) return { say: null };
  const who = how.teams ? 'team' : 'player';
  // (In the players' order, as their plates and the names row have them.)
  const ids = session.players.filter((p) => to.includes(p.id)).map((p) => p.id);
  if (!ids.length) return { say: 'Click who gets it first' };
  const live = liveGame(game, session);
  const { viewer } = how;
  const k = f.unique ? 1 : Math.max(1, Math.round(n) || 1);
  /** The newest step's words, if a step was taken since `before` (one window: a 🔒 one's quiet words). */
  const said = (before: string | undefined): string | null => {
    const step = lastAction(session);
    if (!step || step.id === before) return null;
    return how.oneWindow && !statSeenBy(f, viewer) ? stepText(step, true) : step.text;
  };
  const before = lastAction(session)?.id;
  if (!statSeenBy(f, viewer)) {
    if (ids.length > 1) return { say: `A 🔒 token goes to one ${who} at a time: pick one` };
    const [id] = ids;
    const refused = { say: `${maskedTokenLabel(live, f, viewer, tokenHeading(f))} wasn’t given to ${holderName(session, id)}` };
    const holder = uniqueHolder(live, session, f, id);
    if (holder) {
      // (Blind: only a Shift+click moves it, and only from a player still in the game.)
      if (!how.move || !session.players.some((p) => p.id === holder)) return refused;
      return moveToken(game, session, holder, id, f, 1, viewer) === null ? { say: said(before) } : refused;
    }
    if (statRoom(live, session, id, f) <= 0) return refused;
    return giveToken(game, session, id, f, k, viewer, app.live) === null ? { say: said(before) } : refused;
  }
  if (f.unique) {
    if (ids.length > 1) return { say: `${f.name} is one of a kind: pick one ${who}` };
    const [id] = ids;
    if (tokenCount(game, session, id, f) >= 1) return { say: `${holderName(session, id)} already has ${f.name}` };
    const offer = uniqueOffer(game, session, f, id, viewer);
    if (offer && !how.move) return { ask: { what: 'move', field: f.id, player: id } };
    if (offer) return { say: moveToken(game, session, offer.from, id, f, 1, viewer) ?? said(before) };
    // (Not held, or held by someone taken out of the game: giveToken gives it, or says "Bob has Mario: not given".)
    return { say: giveToken(game, session, id, f, 1, viewer, app.live) ?? said(before) };
  }
  if (ids.length === 1) {
    const [id] = ids;
    // (At its max: why, as a give to several says it, not "is already at its max".)
    if (statRoom(live, session, id, f) <= 0) return { say: fullWords(f, holderName(session, id), viewer, id) };
    return { say: giveToken(game, session, id, f, k, viewer, app.live) ?? said(before) };
  }
  const { got, full } = giveMany(game, session, ids, f, k);
  if (!full.length) return { say: said(before) };
  const names = (list: string[]) => andList(list.map((id) => holderName(session, id)));
  // ("Cy can’t carry any more Tickets (at most 5)", or "Cy and Dee can’t…".)
  const fullSaid = fullWords(f, names(full), viewer);
  return { say: got.length ? `${fullSaid}: ${names(got)} got theirs` : fullSaid };
}

/**
 * A name typed for a new token (the 🏦 Bank's ＋ Something new…, a card's Something new…) that matches a token the panel
 * doesn't name (`how.oneWindow`: a 🔒 one masked to `how.viewer`, or a prize viewers haven't seen, prizeHeldBack): it's
 * neither given nor made a second time, and the host is told only "Pick another name" (they typed it on stream
 * themselves; the answer adds only that it can't be used). Null: the name can be used.
 */
export function newNameRefused(game: Game, session: Session, name: string, how: Pick<BankHow, 'viewer' | 'oneWindow'>): string | null {
  const f = name.trim() ? tokenNamed(liveGame(game, session), name) : undefined;
  if (!f || !how.oneWindow) return null;
  return !statSeenBy(f, how.viewer) || prizeHeldBack(game, session, f, how.viewer) ? 'Pick another name' : null;
}

/**
 * A New token box's ＋ Make token in a show (the 🏦 Bank's ＋ New token…, a player card's, a player's ＋ Give a token…, the
 * stage's 💠 Make it a token…: docs/HOST-UX-SPEC.md 2.6): `draft` for each of `to`, as one step. A name the game has (any
 * case: tokenNamed, a player token, one made tonight included) gives that token, as a click on it in the Bank does
 * (bankGive: one of a kind someone else has asks to move it, or with `how.move` moves at once): "“Crown” is a token
 * already: Ann gets it" (one made tonight: given again, said as before, "Cy gets Sticker"); from a thing on the stage, that
 * thing changes in the same step once it's given (`from.apply`), and one made tonight with no picture gets its picture.
 * Else a token for tonight
 * (tokens.ts makeUpToken: its look and ticks; never saved to the game until 💾 Keep for next time): "Ann gets 🍄 Mushroom
 * (new)", or from a thing on the stage "Ann gets Mario (new, from a picture on the stage)", that thing changed in the same
 * step (`from.apply`); a 🔒 one's quiet words "Ann gets a token (new)". One of a kind goes to one player only. In one window
 * a name the panel mustn't name is refused (newNameRefused). Nobody picked: "Click who gets it first". Null for no name.
 */
export function bankMake(
  game: Game,
  session: Session,
  draft: TokenDraft,
  to: readonly string[],
  how: BankHow,
  from?: { words: string; apply: (session: Session, f: StatField, to: string) => void; slide?: string },
): BankResult | null {
  const typed = draft.name.trim();
  if (!typed) return null;
  const refused = newNameRefused(game, session, typed, how);
  if (refused) return { say: refused };
  // (In the players' order, as their plates and the names row have them.)
  const ids = session.players.filter((p) => to.includes(p.id)).map((p) => p.id);
  if (!ids.length) return { say: 'Click who gets it first' };
  const names = andList(ids.map((id) => holderName(session, id)));
  const get = ids.length > 1 ? 'get' : 'gets';
  // (The slide `from` changes, kept with the step from now on, as stageops.ts touchSlide does: Undo puts it back.)
  const slide = from?.slide;
  if (slide && !session.liveSlides?.includes(slide)) session.liveSlides = [...(session.liveSlides ?? []), slide];
  const had = tokenNamed(liveGame(game, session), typed);
  // Made from a thing, a name the game has: what making it does to the thing happens in the same step (an adventure's
  // object leaves the map, a slide's picture is noted as given), and a token made tonight with no picture gets its picture
  // (1.8; a game's own token isn't changed in a show).
  const madeFrom = (f: StatField) => {
    const t = from && draft.icon && session.madeUp?.find((x) => x.id === f.id);
    if (t && !t.icon) t.icon = draft.icon;
    from?.apply(session, f, ids[0]);
  };
  // (A 🔒 one's step, in one window: as the Bank's give to several says it.)
  const quietHad = had && ids.some((id) => !statSeenBy(authored(had), PANEL_VIEWER, id)) ? `Tokens changed: ${names}` : undefined;
  // (One made up tonight already, not one of a kind: given again under its own name, as before.)
  if (had && madeTonight(session, had.id) && !had.unique) {
    const text = `${names} ${get} ${had.name}`;
    logged(
      session,
      text,
      () => {
        const live = liveGame(game, session);
        for (const id of ids) addStat(live, session, id, had, 1);
        madeFrom(had);
      },
      slide ? game : undefined,
      quietHad,
    );
    return { say: how.oneWindow && quietHad ? quietHad : text };
  }
  if (had) {
    const before = lastAction(session)?.id;
    const text = `“${had.name}” is a token already: ${names} ${get} it`;
    let res!: BankResult;
    if (!from) res = bankGive(game, session, had.id, ids, 1, how);
    // (One step for the give and the thing: bankGive's own steps run inside it, and nothing is logged if it gave nothing.)
    else
      logged(
        session,
        text,
        () => {
          const n = tokenCount(game, session, ids[0], had);
          res = bankGive(game, session, had.id, ids, 1, how);
          if (!res.ask && tokenCount(game, session, ids[0], had) > n) madeFrom(had);
        },
        slide ? game : undefined,
        quietHad,
      );
    const step = lastAction(session);
    if (res.ask || !step || step.id === before) return res;
    return { say: from && how.oneWindow && quietHad ? quietHad : text };
  }
  if (draft.unique && ids.length > 1) return { say: `${typed} is one of a kind: pick one ${how.teams ? 'team' : 'player'}` };
  const head = tokenHeading(tokenFrom({ ...draft, name: typed }, game));
  const text = `${names} ${get} ${head} (new${from ? `, ${from.words}` : ''})`;
  const quiet = draft.hidden ? `${names} ${get} a token (new)` : undefined;
  logged(
    session,
    text,
    () => {
      const f = makeUpToken(session, { ...draft, name: typed }, game);
      const live = liveGame(game, session);
      for (const id of ids) addStat(live, session, id, f, 1);
      from?.apply(session, f, ids[0]);
    },
    from?.slide ? game : undefined,
    quiet,
  );
  return { say: how.oneWindow && quiet ? quiet : text };
}

/** A token as its menus and chips head it: its symbol (an emoji, not a "$"), then its name ("🎟 Tickets", "The Boss: HP"). Never its value. */
export const counterHeading = (f: StatField): string => tokenHeading(f);

/**
 * 👁 Show on the plates / Hide from the plates for token `id`, as a menu offers it: none while the plates show nothing
 * but the score (the round's own choice, or the game's with none of its own: the plates show no token then, so a 🔒 one
 * would be unmasked on the sheet and phones for nothing), unless it's shown already (it can be hidden again). In every
 * kind of round (a board's plates, an RPG or board game round's cards).
 */
export function showItems(game: Game, session: Session, id: string): MenuItem[] {
  return barSaysNothing(game, session) && session.shown?.[id] !== true ? [] : [showItem(game, session, id)];
}

/**
 * 👁 Show on the plates / Hide from the plates for token `id` (for this show, every holder: one step). A 🔒 one shown is
 * seen on the plates and the player sheet until it's hidden again.
 */
export function showItem(game: Game, session: Session, id: string): MenuItem {
  const label = shownLabel(game, session, id);
  const on = label !== '👁 Show on the plates';
  return {
    label,
    hint: on ? 'Off the plates for the rest of this show (Undo puts it back)' : 'On the plates for every holder, for this show (it’s never saved to the game)',
    onclick: () => void showNow(game, session, id, !on),
  };
}

/**
 * Show token `id` on the plates for this show, or hide it from them (toolset setShown: one step, its own Log words),
 * the piles of it dropped during the show looking as it does then, in the same step. Returns whether anything changed.
 */
export function showNow(game: Game, session: Session, id: string, show: boolean): boolean {
  const piles = droppedPiles(game, session, id);
  return setShown(game, session, id, show, () => relookPiles(game, session, piles));
}

/**
 * 👥 Players' 🔒 on token `f` (held by `owner`: a player's id, or GAME_OWNER for the 🏦 The game line), as a button
 * that asks to reveal it: what it asks, or null where the 🔒 is no button. Only for a token viewers don't see as the
 * show has it (`f` from liveGame: one shown already has no 🔒) and only where 👁 Show on the plates is offered (not
 * while the plates show nothing but the score: it would unmask it on the sheets and phones for nothing). In one window
 * (`oneWindow`: the panel's on stream) it names the token masked ("🔒 Token 2"), 🫣 Peek held or not, so Not yet leaks
 * nothing; never a count.
 */
export function revealAsk(game: Game, session: Session, f: StatField, owner: string, oneWindow: boolean): { label: string; text: string } | null {
  if (f.type !== 'number' || statSeenBy(f, PANEL_VIEWER, owner)) return null;
  if (!showItems(game, session, f.id).length) return null;
  const label = maskedTokenLabel(liveGame(game, session), f, panelViewer(oneWindow), tokenHeading(f), owner);
  const where = owner === GAME_OWNER ? 'the plates' : 'the plates and sheets for every player holding it';
  return { label, text: `Reveal ${label} to viewers? It goes on ${where}, for tonight only (Ctrl+Z takes it back).` };
}

// ---------- One token menu (👥 Players' chip, a plate's token, a player's menu, a game plate, the 🏦 chip) ----------

/**
 * What a token's menu asks its home for (the card under the chip in 👥 Players, or the host panel's strip): its new
 * value (✎ Set…), how many to give or drop (with more than one, or a masked one), or moving a one-of-a-kind token from
 * whoever holds it (＋ 1). `player`: whose token (GAME_OWNER for a game's or an opponent's). ▶ Spend never asks.
 * `prize`: the move hands over a tile's 💠 Prize (the Give group's press), so its yes notes that too (movePrize).
 * No words here: tokenQuestion makes them as it's read, so a 🔒 token is masked once the audience window closes.
 */
export type TokenAskReq =
  | { what: 'set'; field: string; player: string }
  | { what: 'give'; field: string; player: string; to: string }
  | { what: 'drop'; field: string; player: string }
  | { what: 'move'; field: string; player: string; prize?: PrizeAsk }
  /** ✎ This token… on a token made tonight: the New token box again, to change it (TokenAsk draws it, never a question). */
  | { what: 'edit'; field: string; player: string };

/** Where a token's menu was opened, and how it asks. */
export interface TokenMenuCtx {
  /**
   * Who reads what the menu says: in one window the viewers (the panel's on stream), but while the card's 🫣 Peek is
   * held; with an audience window the host.
   */
  viewer: Viewer;
  /** One window: a step's words never name a 🔒 token. */
  oneWindow: boolean;
  /** Its home's way of asking (the card under the chip, or the panel's strip). */
  ask: (a: TokenAskReq) => void;
  /** Where the asks show: under the chip ('card'), or in the host panel's strip. */
  home: 'card' | 'strip';
  /** They stand on an RPG screen: ⬇ Drop here. */
  pos?: boolean;
  /** The host panel's selection (spending one can be for them). */
  selected: string[];
  /** What a step says, told to the host (left out: a toast). */
  say?: (text: string) => void;
}

/**
 * A token's name as its questions and its − 1 / ＋ 1 hints say it: in one window a 🔒 one is "🔒 Token 2" (`viewer`
 * doesn't see it), else a player's by its heading ("🎟 Tickets"), a game's or an opponent's by its name ("Boss: HP"), as
 * before.
 */
function tokenLabel(game: Game, session: Session, f: StatField, who: string, viewer: Viewer): string {
  return maskedTokenLabel(liveGame(game, session), f, viewer, who === GAME_OWNER ? counterName(f) : tokenHeading(f), who === GAME_OWNER ? undefined : who);
}

/**
 * The one token menu, the same lines in the same order from every home: the token and whose it is ("🎟 Tickets · Ann";
 * in one window a 🔒 one "🔒 Token 2"); − 1 · ＋ 1 · ✎ Set…; ▶ Spend 1 (▶ Use for kept gear; masked: ▶ Spend or use); Wear / Take off; Give to Bob (with
 * more than one, or masked: Give to Bob…, asking how many); ⬇ Drop here (an RPG round); 👁 Show on the plates / Hide
 * from the plates. A game's or an opponent's token (`who` GAME_OWNER) has only − 1 · ＋ 1 · ✎ Set… · 👁, and none at
 * all for a 🔒 one in one window. Never its value, and for a masked one nothing greyed or worded by it (chipFacts):
 * the same lines whatever kind it is. Each is one step; ▶ Spend never asks (Ctrl+Z takes it back).
 */
export function tokenMenu(game: Game, session: Session, field: StatField, who: string, ctx: TokenMenuCtx): MenuEntry[] {
  const f = tokenOf(game, session, field.id) ?? field;
  if (f.type !== 'number') return [];
  const game1 = who === GAME_OWNER;
  const { viewer } = ctx;
  const hid = !statSeenBy(f, viewer, game1 ? GAME_OWNER : who);
  if (game1 && hid) return [];
  const p = game1 ? undefined : session.players.find((x) => x.id === who);
  if (!game1 && !p) return [];
  const label = tokenLabel(game, session, f, who, viewer);
  const say = (text: string | null) => text && (ctx.say ? ctx.say(text) : toast(text, 3000));
  const bump = (d: number) => () => {
    // One of a kind someone else holds: ＋ 1 asks to move it to them (one step), never a second one.
    const offer = d > 0 && !game1 ? uniqueOffer(game, session, f, who, viewer) : null;
    if (offer) return ctx.ask({ what: 'move', field: f.id, player: who });
    say(bumpStat(game, session, who, f, d, viewer));
  };
  const counts: MenuItem[] = [
    { label: '− 1', hint: `One less (${label})`, onclick: bump(-1) },
    { label: '＋ 1', hint: `One more (${label})`, onclick: bump(1) },
    {
      label: '✎ Set…',
      hint: ctx.home === 'card' ? 'Its new value, asked here' : 'Its new value, asked in the host panel',
      onclick: () => ctx.ask({ what: 'set', field: f.id, player: who }),
    },
  ];
  // (A 🔒 one in one window has none, above: its heading needs no masking.)
  if (game1) return [{ heading: counterHeading(f) }, ...counts, ...showItems(game, session, f.id)];
  const name = p!.name;
  const k = chipFacts(tokenCount(game, session, who, f), wornCount(liveGame(game, session), session, who, f), hid, !!f.unique);
  const spend = () => say(spendNow(game, session, who, f.id, ctx));
  const now: MenuItem[] = [];
  // (Any token can be spent: one less, and what it does if anything. Kept gear with nothing to do has no ▶ Use, nor has a
  // token made up during the show that does nothing (its "▶ Spend 1" would be "− 1" above it again). A masked one: the
  // same lines whatever kind it is, so the menu doesn't say whether it's kept, worn or what one costs.)
  const madeUp = !!session.madeUp?.some((m) => m.id === f.id);
  if (hid) now.push({ label: '▶ Spend or use', onclick: spend });
  else if (f.onUse?.length || ((f.spendCost ?? 1) > 0 && !madeUp)) now.push({ label: spendLabel(f), disabled: k.none, onclick: spend });
  if (f.wearable || hid)
    now.push(
      {
        label: 'Wear',
        disabled: k.allWorn,
        onclick: () => say(wearToken(game, session, who, f) ? null : hid ? 'Nothing changed' : `${name} has none to wear`),
      },
      {
        label: 'Take off',
        disabled: k.noneWorn,
        onclick: () => say(unwearToken(game, session, who, f) ? null : hid ? 'Nothing changed' : `${name} wears none`),
      },
    );
  const move: MenuItem[] = [
    ...session.players
      .filter((o) => o.id !== who)
      .map((o) => ({
        label: `Give to ${o.name}${k.many ? '…' : ''}`,
        disabled: k.none,
        onclick: () => (k.many ? ctx.ask({ what: 'give', field: f.id, player: who, to: o.id }) : say(giveTo(game, session, who, o.id, f.id, 1, ctx.oneWindow))),
      })),
    ...(ctx.pos
      ? [
          {
            label: '⬇ Drop here',
            disabled: k.none,
            hint: 'A pile on their screen, anyone can pick it up',
            onclick: () =>
              k.many ? ctx.ask({ what: 'drop', field: f.id, player: who }) : say(dropHere(game, session, who, f.id, 1, undefined, ctx.oneWindow)),
          },
        ]
      : []),
  ];
  // (A token made tonight: its box again, to change it, and 💾 Keep for next time. Not a masked one: the box names it.)
  const mine: MenuItem[] =
    madeUp && !hid
      ? [
          { label: '✎ This token…', hint: `${f.name}’s name, look and ticks, here`, onclick: () => ctx.ask({ what: 'edit', field: f.id, player: who }) },
          keepItem(game, session, f.id, ctx.oneWindow, say),
        ]
      : [];
  return menuOf({ heading: hid ? label : `${label} · ${name}`, now: counts, verbs: now, move, extras: [...showItems(game, session, f.id), ...mine] });
}

/**
 * One of a player's tokens as its line says it (tokenLines): its words, its ▶ Spend when spending it does something,
 * and its token menu.
 */
export interface TokenLine {
  /** The token's id. */
  id: Id;
  /** "🧪 Potion ×2", "🧪 Potion ×2 (1 worn)"; one of a kind "👑 Crown" ("👑 Crown (worn)"). */
  label: string;
  /** Its name alone ("🧪 Potion"), for a door that draws its own face. */
  name: string;
  /** How many they hold, and wear. */
  n: number;
  worn: number;
  /** ▶ Spend (▶ Use for kept gear; ▶ Spend 2 at 2 a go), for a token whose spending does something; else left out. */
  spend?: MenuItem;
  /** Its token menu (tokenMenu): − 1, ＋ 1, ✎ Set…, Wear, Give to…, ⬇ Drop here, 👁, and tonight's token's own lines. */
  menu: () => MenuEntry[];
}

/** The tooltip of a token's line: what its menu has (HOST-UX-SPEC 4.4). */
export const TOKEN_LINE_HINT = 'Its menu: − 1, ＋ 1, Give to…, ⬇ Drop';

/**
 * A player's tokens, one line a token, the same in every door (docs/HOST-UX-SPEC.md 4.4): their right-click menu, their
 * card in 👥 Players and "What Ann holds" in the 🏦 Bank. A line for each token they hold (a plain count, as its plate
 * has it, at 0 too: chipShown), in the game's order: "🧪 Potion ×2" with its ▶ Spend on the line when spending it does
 * something, the line opening its token menu. `ctx.viewer` reads them: in one window never a 🔒 one (the menu's masked
 * ▶ Spend or use lines and the card's masked chips stand for those), nor a prize viewers haven't seen. ＋ Give a token…
 * after them is each door's own (GIVE_A_TOKEN).
 */
export function tokenLines(game: Game, session: Session, id: string, ctx: TokenMenuCtx): TokenLine[] {
  const p = session.players.find((x) => x.id === id);
  if (!p) return [];
  const live = liveGame(game, session);
  const { viewer } = ctx;
  return heldTokens(game, session)
    .filter((f) => statSeenBy(f, viewer, id) && !prizeHeldBack(game, session, f, viewer, id) && chipShown(game, session, id, f))
    .map((f): TokenLine => {
      const n = tokenCount(game, session, id, f);
      const worn = wornCount(live, session, id, f);
      const name = tokenHeading(f);
      const label = f.unique ? `${name}${worn ? ' (worn)' : ''}` : `${name} ×${n.toLocaleString()}${worn ? ` (${worn} worn)` : ''}`;
      const cost = f.spendCost ?? 1;
      const spend: MenuItem | undefined = f.onUse?.length
        ? {
            label: cost === 0 ? '▶ Use' : cost === 1 ? '▶ Spend' : `▶ Spend ${cost}`,
            hint: cost === 0 ? `Use ${p.name}’s ${name}` : cost === 1 ? `Spend one of ${p.name}’s ${name}` : `Spend ${cost} of ${p.name}’s ${name}`,
            disabled: n < 1,
            onclick: () => {
              const said = spendNow(game, session, id, f.id, ctx);
              if (said) (ctx.say ?? ((t: string) => toast(t, 3000)))(said);
            },
          }
        : undefined;
      return { id: f.id, label, name, n, worn, ...(spend ? { spend } : {}), menu: () => tokenMenu(game, session, f, id, ctx) };
    });
}

/**
 * ▶ Spend (or use) one of player `who`'s token `tokenId`, from wherever it's asked for (a token's menu, a player's
 * menu): one step, never asked first (Ctrl+Z takes it back). Returns what to tell the host.
 */
export function spendNow(
  game: Game,
  session: Session,
  who: string,
  tokenId: string,
  o: { viewer: Viewer; oneWindow: boolean; selected: string[] },
): string | null {
  const teams = buzzerOn(game.settings) && teamsOn(game.settings);
  const { world, st } = rpgNow(game, session);
  const { round: board, bs } = boardNow(game, session);
  return useToken(game, session, who, tokenId, { world, st, board, bs, hide: o.oneWindow, selected: o.selected, teams, viewer: o.viewer });
}

/** A token question as its home shows it (InlineAsk's words): `onok` gets what was typed and returns what to say. */
export interface TokenQuestion {
  text: string;
  field?: string;
  number?: boolean;
  value?: string;
  ok: string;
  onok: (typed: string) => string | null;
}

/**
 * What a token's menu asks (TokenAskReq), in its home's words: never the value it has (in one window the panel is on
 * stream; the ✎ Set box is for the new one), a 🔒 token named as the menu names it. Null once the player or the token
 * is gone. The card asks for numbers in a spin box; the strip's ✎ Set… box is a text box, as it always was.
 */
export function tokenQuestion(game: Game, session: Session, a: TokenAskReq, ctx: Pick<TokenMenuCtx, 'viewer' | 'oneWindow' | 'home'>): TokenQuestion | null {
  const f = tokenOf(game, session, a.field);
  const game1 = a.player === GAME_OWNER;
  const who = game1 ? undefined : session.players.find((p) => p.id === a.player);
  if (!f || (!game1 && !who)) return null;
  const nm = tokenLabel(game, session, f, a.player, ctx.viewer);
  const howMany = (typed: string) => Math.max(1, Math.round(Number(typed)) || 1);
  switch (a.what) {
    case 'set':
      return {
        text: who ? `${who.name}’s new ${nm}:` : `${nm}’s new value:`,
        field: who ? `${who.name}’s ${nm}` : nm,
        number: ctx.home === 'card',
        ok: '✎ Set',
        onok: (v) => (v.trim() && Number.isFinite(Number(v)) ? setStatNow(game, session, a.player, f, Number(v), ctx.viewer) : null),
      };
    case 'give': {
      const to = session.players.find((x) => x.id === a.to);
      if (!to || !who) return null;
      return {
        text: `How many ${nm} does ${who.name} give ${to.name}?`,
        field: 'How many',
        number: true,
        value: '1',
        ok: 'Give',
        onok: (v) => giveTo(game, session, a.player, a.to, f.id, howMany(v), ctx.oneWindow),
      };
    }
    case 'drop':
      if (!who) return null;
      return {
        text: `How many ${nm} does ${who.name} drop here?`,
        field: 'How many',
        number: true,
        value: '1',
        ok: '⬇ Drop',
        onok: (v) => dropHere(game, session, a.player, f.id, howMany(v), undefined, ctx.oneWindow),
      };
    case 'edit':
      // (Its box, not a question: TokenAsk draws it.)
      return null;
    case 'move': {
      // (Whoever holds it now. Nobody else any more: nothing to ask.)
      const offer = uniqueOffer(game, session, f, a.player, ctx.viewer);
      if (!offer) return null;
      const { prize } = a;
      // (The prize's tile closed meanwhile, or it went another way: nothing to ask either.)
      if (prize && !prizeStands(game, session, prize)) return null;
      return {
        text: offer.text,
        ok: 'Move',
        onok: () =>
          prize
            ? movePrize(game, session, prize, offer.from, a.player, f, ctx.viewer, app.live)
            : moveToken(game, session, offer.from, a.player, f, 1, ctx.viewer),
      };
    }
  }
}

// ---------- ▶ Spend a token (a player's card, a player's menu), in every round ----------

/** Where a token's ▶ Spend runs: an RPG round's world (moves, reveals), a board game's board (sends), else neither. */
export interface UseWhere {
  world?: World;
  st?: WorldState;
  board?: BoardGameRound;
  bs?: BoardGameState;
  /** One window: its steps and what it says never name a 🔒 token. */
  hide: boolean;
  selected: string[];
  /** Each player is a team (the 🎯 wheel is "Pick a team"). */
  teams: boolean;
  /** Who reads what it tells the host (a card unmasked with 👁 Show: the host's eyes). */
  viewer: Viewer;
}

/**
 * ▶ Spend 1 (▶ Use for kept gear): player `playerId` spends token `tokenId` and what "Spending one does…" runs, as one
 * undoable step (tokens.ts spendToken: refunded when it did nothing). Outside an RPG round there's no world: a token,
 * score, sound, wheel or dice action works, a move or a reveal says it needs one (and it's kept). Returns what to tell
 * the host.
 */
export function useToken(game: Game, session: Session, playerId: string, tokenId: string, w: UseWhere): string | null {
  const f = tokenOf(game, session, tokenId);
  if (!f) return null;
  return spendToken(game, session, playerId, f, {
    live: app.live,
    world: w.world,
    st: w.st,
    board: w.board,
    bs: w.bs,
    hide: w.hide,
    selected: w.selected,
    teams: w.teams,
    viewer: w.viewer,
    ...offersIn(session),
  });
}

/**
 * An adventure that takes turns (HOST-UX-SPEC 3.4): Next turn ▶ (◀ Previous turn: -1), the next seat's turn as one
 * step (“Cat’s turn”), said to screen readers.
 */
export function rpgTurnNow(session: Session, delta: 1 | -1 = 1): void {
  if (!session.players.length) return;
  const after = { players: session.players, currentPickerId: session.currentPickerId };
  const id = rpgTurn(after, delta);
  if (!id) return;
  const text = `${playerName(session, id)}’s turn`;
  logged(session, text, () => rpgTurn(session, delta));
  announce(text);
}
