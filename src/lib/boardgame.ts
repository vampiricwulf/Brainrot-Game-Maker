// Board game mode (games-maker spec §7.13): spaces linked in a loop or a path on a board, players taking turns to
// spin or roll and step along them. Pure functions over Game + Session; the host's UI wraps changes in logged().
import {
  isBoardGame,
  linkDiceIn,
  type Action,
  newId,
  SLIDE_H,
  SLIDE_W,
  textSlide,
  type BoardGameRound,
  type BoardGameState,
  type BoardSpace,
  type DicePreset,
  type Game,
  type Id,
  type Mover,
  type Session,
} from './model';
import { actionProblem, nameList } from './refs';
import { spaceActions } from './boardlists';
import { forgetSpaces, spaceHidden, spaceSeen, type SpaceSeen } from './hidden';
import { diceNotation, parseDice, QUICK_DICE, STD_DICE } from './tools';
import type { Problem } from './validate';
import type { Place } from './historylabel';

export const SPACE_COLORS = ['#e6194b', '#3cb44b', '#4363d8', '#f58231', '#911eb4', '#ffe119', '#42d4f4', '#f032e6'];

export function newBoardSpace(x: number, y: number, name = 'Space', color = '#4363d8'): BoardSpace {
  return { id: newId(), name, x: Math.round(x), y: Math.round(y), color, next: [] };
}

/** A space's 🙈 Hidden in play, as the editor offers it: not hidden, hidden as a “?” tile, or hidden blurred. */
export type SpaceLook = '' | 'tile' | 'blur';

/** Its looks, as the editor's select says them. */
export const SPACE_LOOKS: [SpaceLook, string][] = [
  ['', 'Not hidden'],
  ['tile', 'Hidden as ?'],
  ['blur', 'Hidden, blurred'],
];

/** What a space's 🙈 Hidden in play says now. */
export const spaceHiddenInPlay = (s: Pick<BoardSpace, 'secret' | 'hiddenLook'>): SpaceLook => (!s.secret ? '' : s.hiddenLook === 'blur' ? 'blur' : 'tile');

/** Set a space's 🙈 Hidden in play (every hidden look is `secret`: an older version shows a “?”). */
export function setSpaceHiddenInPlay(s: BoardSpace, look: SpaceLook): void {
  if (!look) {
    delete s.secret;
    delete s.hiddenLook;
    return;
  }
  s.secret = true;
  if (look === 'blur') s.hiddenLook = 'blur';
  else delete s.hiddenLook;
}

/** Viewers see this space's name under it (hidden unless its box is ticked, in older games too). */
export function nameShown(s: Pick<BoardSpace, 'showName'>): boolean {
  return !!s.showName;
}

/** Show or hide a space's name on the board (hidden is the default: no flag stored). */
export function setNameShown(s: BoardSpace, on: boolean): void {
  s.showName = on || undefined;
}

/** The undo step for showing or hiding one space's name: Showed the name of “Bonus”. */
export function nameShownLabel(s: Pick<BoardSpace, 'name'>, on: boolean): string {
  return `${on ? 'Showed' : 'Hid'} the name of “${s.name}”`;
}

/** Show or hide every space's name; how many changed. */
export function setAllNamesShown(round: BoardGameRound, on: boolean): number {
  let n = 0;
  for (const s of round.spaces)
    if (nameShown(s) !== on) {
      setNameShown(s, on);
      n++;
    }
  return n;
}

/** The undo step for the bulk toggle: Showed all space names. */
export function allNamesLabel(on: boolean): string {
  return on ? 'Showed all space names' : 'Hid all space names';
}

/** A name for a new space: "Space N" with a number no space has yet (after a delete, not a second "Space 12"). */
export function nextSpaceName(round: BoardGameRound): string {
  const used = round.spaces.map((s) => Number(/^Space (\d+)$/.exec(s.name)?.[1] ?? 0));
  return `Space ${Math.max(round.spaces.length, ...used) + 1}`;
}

/** The number a space named "Space N" has (drawn in it), else undefined: "Move +3" or "Back 4" aren't numbered. */
export function spaceNumber(name: string): string | undefined {
  return /^Space (\d+)$/.exec(name.trim())?.[1];
}

/**
 * A new board: a loop of 12 spaces around the edge, starting at Start. Spaces act by themselves on it (HOST-UX-SPEC 3.3:
 * every board game made from now on, the built-in templates included, as they start from this).
 */
export function newBoardGameRound(name = 'Board game'): BoardGameRound {
  const slide = textSlide('');
  slide.elements = [];
  slide.background = { color: '#1d5e3a' };
  const spaces: BoardSpace[] = [];
  // 5 across the top, 1 down each side, 5 back along the bottom… as a rounded loop, clear of the turn banner along
  // the top and the stats strip along the bottom.
  const pts: [number, number][] = [];
  for (let i = 0; i < 5; i++) pts.push([360 + i * 300, 300]);
  pts.push([1620, 540]);
  for (let i = 4; i >= 0; i--) pts.push([360 + i * 300, 780]);
  pts.push([300, 540]);
  pts.forEach(([x, y], i) =>
    spaces.push(newBoardSpace(x, y, i === 0 ? 'Start' : `Space ${i + 1}`, i === 0 ? '#ffcc00' : SPACE_COLORS[i % SPACE_COLORS.length])),
  );
  spaces.forEach((s, i) => (s.next = [spaces[(i + 1) % spaces.length].id]));
  return { id: newId(), name, mode: 'boardgame', slide, spaces, mover: { kind: 'dice', dice: 'd6' }, zones: [], selfRun: true };
}

export function spaceById(round: BoardGameRound, id: Id | undefined): BoardSpace | undefined {
  return id ? round.spaces.find((s) => s.id === id) : undefined;
}

/** A space viewers see as hidden now (a “?” tile: hidden.ts spaceHidden, by the round's SpaceSeen). */
export const unrevealed = (seen: SpaceSeen, s: BoardSpace | undefined): boolean => spaceHidden(seen, s);

/**
 * A space's name for the host's panel. `hide`: in one window (the panel is on stream), a secret space not revealed yet
 * is “?”, as on the board.
 */
export function spaceShown(round: BoardGameRound, seen: SpaceSeen, id: Id | undefined, hide: boolean): string {
  const s = spaceById(round, id);
  return !s || (hide && unrevealed(seen, s)) ? '?' : s.name;
}

/** A space's name in what the host is told (toasts, the log). `hide`: in one window, a secret one not revealed yet is “? (secret)”. */
export const spaceSaid = (seen: SpaceSeen, s: BoardSpace | undefined, hide: boolean): string =>
  !s ? '?' : hide && unrevealed(seen, s) ? '? (secret)' : s.name;

export function startSpace(round: BoardGameRound): BoardSpace | undefined {
  return spaceById(round, round.start) ?? round.spaces[0];
}

/**
 * The board's finish: its one end space (no way on from it, and not Start), or undefined when it has none (a loop) or
 * several (no single finish to race to).
 */
export function endSpace(round: BoardGameRound): BoardSpace | undefined {
  const ends = round.spaces.filter((s) => !s.next?.length);
  return ends.length === 1 && ends[0].id !== startSpace(round)?.id ? ends[0] : undefined;
}

/**
 * A race won: the board has one end space and a player stands on it (the first in the turn order, if several do). Then
 * ▶ to the next round counts the round as done (it doesn't ask), and the status line says “🏁 Ann reached Finish”.
 * Derived from where everyone stands: nothing is stored, so Ctrl+Z on the move takes it back too.
 */
export function raceWinner(round: BoardGameRound, bs: BoardGameState | undefined): { playerId: Id; space: BoardSpace } | undefined {
  const end = endSpace(round);
  const playerId = end && bs?.order.find((id) => bs.positions[id]?.space === end.id);
  return end && playerId ? { playerId, space: end } : undefined;
}

/** The round being played is a board game whose race is won (not under its title card): raceWinner. */
export function raceWonNow(game: Game, session: Session): { playerId: Id; space: BoardSpace } | undefined {
  const round = game.rounds[session.currentRound];
  if (session.phase !== 'boardgame' || session.intro || !isBoardGame(round)) return undefined;
  return raceWinner(round, session.boardgames?.[round.id]);
}

/** What the status line says once the race is won: “🏁 Ann reached Finish” (a secret space unrevealed, in one window: “? (secret)”). */
export function raceLine(session: Session, round: BoardGameRound, won: { playerId: Id; space: BoardSpace }, hide: boolean): string {
  const name = session.players.find((p) => p.id === won.playerId)?.name ?? '?';
  return `🏁 ${name} reached ${spaceSaid(spaceSeen(session, round.id), won.space, hide)}`;
}

/**
 * A link as menus and undo steps say it, as ✎ Edit board in play does: "Space 3 → Space 4", or "Space 3 ↔ Space 4"
 * when it goes both ways.
 */
export function linkName(round: BoardGameRound, from: Id, to: Id): string {
  const a = spaceById(round, from);
  const b = spaceById(round, to);
  return `${a?.name ?? '?'} ${b?.next.includes(from) ? '↔' : '→'} ${b?.name ?? '?'}`;
}

/** Spaces that lead into this one (for moving backwards). */
export function previousOf(round: BoardGameRound, id: Id): BoardSpace[] {
  return round.spaces.filter((s) => s.next.includes(id));
}

/**
 * Each space's name in the host's lists (📍 Send to…, 📍 Spaces…, Connect to…): one whose name repeats says where it is,
 * “Bonus (after Space 6)”, and one still the same as another its place among them, “Go back (2nd)”.
 */
export function spaceListNames(round: BoardGameRound): Map<Id, string> {
  const many = <T>(list: T[], x: T) => list.filter((y) => y === x).length > 1;
  const names = round.spaces.map((s) => s.name);
  const where = round.spaces.map((s) => {
    const before = many(names, s.name) ? previousOf(round, s.id)[0] : undefined;
    return before ? `${s.name} (after ${before.name})` : s.name;
  });
  const nth = (n: number) =>
    `${n}${n % 10 === 1 && n % 100 !== 11 ? 'st' : n % 10 === 2 && n % 100 !== 12 ? 'nd' : n % 10 === 3 && n % 100 !== 13 ? 'rd' : 'th'}`;
  return new Map(
    round.spaces.map((s, i) => [s.id, many(where, where[i]) ? `${s.name} (${nth(names.slice(0, i + 1).filter((n) => n === s.name).length)})` : where[i]]),
  );
}

/**
 * The spaces' names in the host's lists (see spaceListNames). `hide`: one window (the panel is on stream), so a secret
 * one not revealed yet is “? (secret)”, saying where it is when there are more (“? (secret) (after Space 6)”).
 */
export function spaceListShown(round: BoardGameRound, seen: SpaceSeen, hide: boolean): Map<Id, string> {
  return spaceListNames(hide ? { ...round, spaces: round.spaces.map((x) => (unrevealed(seen, x) ? { ...x, name: '? (secret)' } : x)) } : round);
}

/**
 * A space about to be deleted: the spaces that led to it lead everywhere it led instead, not back to themselves (a
 * space in the middle of a both-ways path, A ⇄ B ⇄ C, leaves A ⇄ C; a deleted fork moves back one space). True
 * when any of them leads somewhere new.
 */
export function closeUpOver(round: BoardGameRound, s: BoardSpace): boolean {
  let bridged = false;
  for (const p of previousOf(round, s.id)) {
    p.next = p.next.filter((n) => n !== s.id);
    for (const n of s.next)
      if (n !== p.id && n !== s.id && !p.next.includes(n)) {
        p.next = [...p.next, n];
        bridged = true;
      }
  }
  return bridged;
}

/** The state for a round, created on first use: everyone on the start space, turns in player order. */
export function ensureBoard(session: Session, game: Game, round: BoardGameRound): BoardGameState {
  session.boardgames ??= {};
  if (!session.boardgames[round.id]) session.boardgames[round.id] = { positions: {}, order: [], turn: 0 };
  const bs = session.boardgames[round.id];
  syncPlayers(session, round, bs);
  return bs;
}

/** Players added or removed mid-game: newcomers start on the start space and take their turn last. */
function syncPlayers(session: Session, round: BoardGameRound, bs: BoardGameState): void {
  const ids = session.players.map((p) => p.id);
  // The same player keeps the turn when someone before them left; when they left, it goes to the next one still in.
  const keep = [...bs.order.slice(bs.turn), ...bs.order.slice(0, bs.turn)].find((id) => ids.includes(id));
  const sameTurn = !!keep && keep === bs.order[bs.turn];
  const was = bs.order.join();
  bs.order = bs.order.filter((id) => ids.includes(id));
  for (const id of ids) if (!bs.order.includes(id)) bs.order.push(id);
  // (◀ Previous turn's memory, and Next turn's after it, are of another order.)
  if (bs.order.join() !== was) {
    delete bs.before;
    delete bs.after;
  }
  const start = startSpace(round);
  for (const id of ids) if (!bs.positions[id]) bs.positions[id] = { space: start?.id };
  bs.turn = keep ? bs.order.indexOf(keep) : 0;
  // A way to pick for someone who left isn't asked any more.
  if (bs.fork && !ids.includes(bs.fork.playerId)) bs.fork = undefined;
  // Nor their last move's buttons, nor their move being shown. The turn's earlier landings it carried on (`was`) stay
  // while the turn is the same player's: a score card of one not dealt with stays up till the turn ends. (What's left is
  // nobody's move, `playerId` '': not theirs again if they're put back in the turn. Left as it is once stripped: this
  // runs on every roster change.)
  if (bs.last && !ids.includes(bs.last.playerId)) {
    const { playerId, turn, was } = bs.last;
    if (!was?.length || !sameTurn) bs.last = undefined;
    else if (playerId) bs.last = { playerId: '', passed: [], turn, was };
  }
  if (bs.hop && !ids.includes(bs.hop.playerId)) bs.hop = undefined;
  rehome(round, bs);
}

/**
 * Spaces or zones deleted in the editor since ("Resume with my edits"): players on them go back to the start space,
 * and a fork, the last move's buttons, the move being shown and the way each player came forget them.
 */
export function rehome(round: BoardGameRound, bs: BoardGameState): void {
  const has = (id: Id | undefined) => !!spaceById(round, id);
  const start = startSpace(round)?.id;
  for (const [id, p] of Object.entries(bs.positions)) {
    const ok = p.zone ? round.zones.some((z) => z.id === p.zone) : has(p.space);
    if (!ok && start) bs.positions[id] = { space: start };
  }
  if (bs.fork && !has(bs.fork.at)) bs.fork = undefined;
  if (bs.last && (!bs.last.passed.every(has) || (bs.last.landed && !has(bs.last.landed)))) {
    const passed = bs.last.passed.filter(has);
    bs.last = { ...bs.last, passed, landed: has(bs.last.landed) ? bs.last.landed : undefined };
  }
  if (bs.hop && !bs.hop.path.every(has)) bs.hop = undefined;
  if (bs.prev) for (const [id, s] of Object.entries(bs.prev)) if (!has(s)) delete bs.prev[id];
  if (bs.zoneShown && !round.zones.some((z) => z.id === bs.zoneShown)) bs.zoneShown = null;
}

/** After the game was edited ("Resume with my edits"): every board-game round's state forgets deleted spaces. */
export function refindSpaces(session: Session, game: Game): void {
  for (const [id, bs] of Object.entries(session.boardgames ?? {})) {
    const round = game.rounds.find((r) => r.id === id);
    if (isBoardGame(round)) {
      rehome(round, bs);
      // (What the host showed of a space taken out is forgotten.)
      forgetSpaces(session, round.id, (s) => !!spaceById(round, s));
    }
  }
}

/** A board game's turn, as one key (its round, whose turn, how many turns so far): a question asked on it is judged on it only. */
export function turnKey(round: number, bs: BoardGameState): string {
  return JSON.stringify([round, currentPlayer(bs) ?? null, bs.turns ?? 0]);
}

export function currentPlayer(bs: BoardGameState): Id | undefined {
  return bs.order[bs.turn];
}

/**
 * The turn's own move is made (this turn's last move is theirs), or was before a piece was put on a space by hand, or
 * before another player was moved by a button after that (`played`). A hand move alone never plays the turn
 * (HOST-UX-SPEC 3.2), nor does a token's ▶ Spend that moves (`extra`, 3.4).
 */
export function turnPlayed(bs: BoardGameState): boolean {
  const id = currentPlayer(bs);
  const l = bs.last;
  return !!id && !!l && (l.turn ?? 0) === (bs.turns ?? 0) && (l.byHand || l.extra ? !!l.played : l.playerId === id || !!l.played);
}

/**
 * A piece put on `space` by hand (a drag, 📍 Send … to…, a player's menu: HOST-UX-SPEC 3.2): its buttons are listed as
 * the last move's (`byHand`), owed nothing, never run by the blue button. The turn's own move made already stays made
 * (`played`), and the turn's earlier landings go on in `was`, as after any move.
 */
export function markByHand(bs: BoardGameState, playerId: Id, space: Id): void {
  const old = bs.last;
  const turn = bs.turns ?? 0;
  const same = !!old && (old.turn ?? 0) === turn;
  const was = old && same ? [...(old.was ?? []), ...(old.id ? [old.id] : [])] : [];
  const played = turnPlayed(bs);
  bs.last = {
    playerId,
    passed: [],
    landed: space,
    turn,
    id: newId(),
    byHand: true,
    ...(was.length ? { was } : {}),
    ...(played ? { played: true } : {}),
  };
}

/**
 * Pass the turn on (`delta` -1: back to the one before). Going on, a player who rolls again keeps it, and players who
 * skip a turn are passed over (one fewer to skip each time). Returns the players passed over. The new turn's move is
 * still to make, except back to the turn before (its move comes back), and on again straight after that (the turn left
 * comes back as it was, its move made and any 🔁 Roll again it earned still to come).
 */
export function nextTurn(bs: BoardGameState, delta = 1): Id[] {
  const n = bs.order.length;
  bs.fork = undefined;
  // (The stage's line of the turn left, with no move in it, goes with it.)
  delete bs.said;
  const { before, after } = bs;
  delete bs.after;
  // Back: to the turn as it was before the last Next turn (the skip or Roll again it used up is theirs again), when
  // nothing changed the order since. Otherwise just the player before.
  if (delta < 0 && before && before.turn < n) {
    // (The turn left, with its move: Next turn ▶ straight after comes back to it.)
    // (Its 🔁 Roll again too, if it earned one: kept for the turn left, not live during the turn before.)
    bs.after = {
      turn: bs.turn,
      turns: bs.turns,
      ...(bs.again ? { again: bs.again } : {}),
      ...(bs.last ? { last: JSON.parse(JSON.stringify(bs.last)) } : {}),
    };
    bs.turn = before.turn;
    bs.turns = before.turns;
    // The skips it used up are owed again (any added since stay too).
    if (before.skipped.length) {
      const skips = { ...bs.skips };
      for (const id of before.skipped) skips[id] = (skips[id] ?? 0) + 1;
      bs.skips = skips;
    }
    if (before.again) bs.again = before.again;
    else delete bs.again;
    bs.last = before.last;
    for (const k of ['turns', 'last'] as const) if (bs[k] === undefined) delete bs[k];
    delete bs.before;
    return [];
  }
  const was = delta > 0 ? { turn: bs.turn, turns: bs.turns, again: bs.again, last: bs.last ? JSON.parse(JSON.stringify(bs.last)) : undefined } : null;
  delete bs.before;
  delete bs.last;
  // A new turn, even for the same player (one player, 🔁 Roll again): its move is still to make.
  bs.turns = (bs.turns ?? 0) + 1;
  if (!n) return [];
  const at = (i: number) => ((i % n) + n) % n;
  if (delta <= 0) {
    bs.turn = at(bs.turn + delta);
    return [];
  }
  /** On to the turn just gone back from (the same skips and Roll again used up): its move comes back too. */
  const done = (skipped: Id[]) => {
    if (after && bs.turn === after.turn && bs.turns === after.turns) {
      if (after.last) bs.last = after.last;
      if (after.again) bs.again = after.again;
    }
    return skipped;
  };
  const again = bs.again;
  bs.again = undefined;
  if (again && bs.order.includes(again)) {
    bs.turn = bs.order.indexOf(again);
    if (was) bs.before = { ...was, skipped: [] };
    return done([]);
  }
  const skipped: Id[] = [];
  // (New objects, not changed in place: a copy of the state can try a turn out first.)
  let skips = { ...bs.skips };
  let turn = at(bs.turn + delta);
  for (let tries = 0; tries < n && (skips[bs.order[turn]] ?? 0) > 0; tries++) {
    const id = bs.order[turn];
    skips = { ...skips, [id]: skips[id] - 1 };
    if (!skips[id]) delete skips[id];
    skipped.push(id);
    turn = at(turn + 1);
  }
  bs.turn = turn;
  if (Object.keys(skips).length) bs.skips = skips;
  else delete bs.skips;
  if (was) bs.before = { ...was, again: undefined, skipped };
  return done(skipped);
}

/** Players miss their next `turns` turns (on top of any they already miss). */
export function skipTurns(bs: BoardGameState, players: Id[], turns = 1): void {
  const skips = { ...bs.skips };
  for (const id of players) skips[id] = (skips[id] ?? 0) + Math.max(1, Math.round(turns));
  bs.skips = skips;
}

export interface Walk {
  /** Every space stepped onto, in order (the last one is where it stops). */
  path: Id[];
  /** Stopped at a fork with steps left (negative: going back): the host picks the way. */
  fork?: { at: Id; stepsLeft: number };
}

/** The ways on from a space: its links, not back where the player came from (a two-way link) unless that's the only way. */
export function waysOn(round: BoardGameRound, at: Id, came?: Id, back = false): Id[] {
  const here = spaceById(round, at);
  if (!here) return [];
  const all = back ? previousOf(round, at).map((s) => s.id) : here.next.filter((id) => spaceById(round, id));
  const onward = all.filter((id) => id !== came);
  return onward.length ? onward : all;
}

/**
 * Step `steps` spaces from `from` (negative: backwards). At a fork the walk stops and asks, unless `choose` says
 * which way to go first (resuming from that fork). A path's dead end stops the walk there. `came`: the space the
 * player's last move forward arrived from, so a two-way link isn't walked straight back, and a move back retraces it
 * (where two ways lead in, back the way they came, not the other one).
 */
export function walk(round: BoardGameRound, from: Id, steps: number, choose?: Id, came?: Id): Walk {
  const path: Id[] = [];
  let at = from;
  let prev = came;
  const back = steps < 0;
  for (let left = Math.abs(steps); left > 0; left--) {
    const here = spaceById(round, at);
    if (!here) break;
    const retrace = back && !path.length && !choose && !!came && !!spaceById(round, came)?.next.includes(at);
    const options = retrace ? [came!] : waysOn(round, at, prev, back);
    let to: Id | undefined;
    if (choose && options.includes(choose) && path.length === 0) to = choose;
    else if (options.length === 1) to = options[0];
    else if (options.length > 1) return { path, fork: { at, stepsLeft: back ? -left : left } };
    if (!to) break;
    path.push(to);
    prev = at;
    at = to;
  }
  return { path };
}

/**
 * The spaces the host can pick to move on to now, and for whom: the ways on from a fork (with the steps left), or on a
 * one-space-a-turn board the ways on from where the player whose turn it is stands, until they've moved this turn. Null
 * when there's nothing to pick.
 */
export function waysNow(round: BoardGameRound, bs: BoardGameState): { playerId: Id; steps: number; ways: Id[] } | null {
  const f = bs.fork;
  if (f) return { playerId: f.playerId, steps: f.stepsLeft, ways: waysOn(round, f.at, f.came ?? bs.prev?.[f.playerId], f.stepsLeft < 0) };
  const turn = currentPlayer(bs);
  const at = turn ? bs.positions[turn]?.space : undefined;
  if (round.mover.kind !== 'step' || !turn || !at) return null;
  // (Moved this turn: a click on a space opens its card. The panel's → buttons can still give an extra step.)
  if (turnPlayed(bs)) return null;
  const ways = waysOn(round, at, bs.prev?.[turn]);
  return ways.length ? { playerId: turn, steps: 1, ways } : null;
}

/** Move one player in the turn order to position `to` (the others close up); whoever's turn it is keeps it. */
export function moveInOrder(bs: BoardGameState, from: number, to: number): void {
  if (from === to || from < 0 || to < 0 || from >= bs.order.length || to >= bs.order.length) return;
  const cur = bs.order[bs.turn];
  const order = [...bs.order];
  const [id] = order.splice(from, 1);
  order.splice(to, 0, id);
  bs.order = order;
  delete bs.before;
  delete bs.after;
  bs.turn = order.indexOf(cur);
}

/** How long each step of a move takes on screen. */
export const HOP_MS = 380;
/** The most spaces one move goes, either way (a typed 100000 would take ages to walk, and to show). */
export const MAX_STEPS = 99;
/** A longer move than this many spaces jumps straight to where it ends on screen, rather than stepping for a minute. */
export const MAX_HOPS = 20;

/**
 * The steps a wheel slice or a die's face says ("3", "Move 3"), or null: no number. It goes back when it says back
 * anywhere ("Back 2", "Go back 2", "Backtrack 2"), has a left arrow ("← 2", "◀ 2") or a minus ("-2").
 */
export function stepsIn(label: string): number | null {
  const m = label.match(/([-−]?)(\d+)/);
  if (!m) return null;
  const n = parseInt(m[2], 10);
  return m[1] || /\bback|[←◀◁⬅⇦⇐↩⏪]/i.test(label) ? -n : n;
}

/** A count of steps as a move takes it: a whole number, at most MAX_STEPS either way (0 for nonsense). */
export function clampSteps(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.max(-MAX_STEPS, Math.min(MAX_STEPS, Math.round(n)));
}

/**
 * Move a player: step along the spaces, then remember which spaces were passed and where they landed (their
 * actions become buttons for the host). Stops at forks. Returns a line for the host (`hide`: a secret space not revealed
 * yet is “? (secret)” in it, for one window).
 */
export function movePlayer(
  round: BoardGameRound,
  bs: BoardGameState,
  playerId: Id,
  steps: number,
  choose?: Id,
  hide = false,
  seen: SpaceSeen = { round: round.id },
): string {
  const from = bs.positions[playerId]?.space;
  if (!from) return 'They aren’t on the board (send them to a space first)';
  steps = clampSteps(steps);
  if (!steps) return 'No steps to move';
  const w = walk(round, from, steps, choose, bs.prev?.[playerId]);
  // (A fork's next leg goes on with the same move: what it passed, and which of their passing actions already ran.)
  const cont = bs.fork?.playerId === playerId && bs.last?.playerId === playerId;
  const prevPassed = cont ? bs.last!.passed : [];
  const prevRan = cont && Array.isArray(bs.last!.ranPass) ? bs.last!.ranPass.filter((x) => typeof x === 'string') : [];
  // (A ▶ Spend's move going on past a fork is still that move: the turn's roll is still theirs, HOST-UX-SPEC 3.4.)
  const extra = cont && bs.last!.extra ? { extra: true as const, ...(bs.last!.played ? { played: true as const } : {}) } : {};
  // (Moved again: Next turn ▶ no longer brings back the move they made in the turn gone back from.)
  if (bs.after?.last?.playerId === playerId) delete bs.after;
  // A fork on the way back doesn't offer the space it just stepped back from (the walk left it out too).
  const came = w.fork && steps < 0 ? [from, ...w.path].at(-2) : undefined;
  bs.fork = w.fork ? { playerId, at: w.fork.at, stepsLeft: w.fork.stepsLeft, ...(came ? { came } : {}) } : undefined;
  if (w.path.length) {
    bs.positions[playerId] = { space: w.path[w.path.length - 1] };
    const full = [from, ...w.path];
    bs.hop = { playerId, path: w.path.length > MAX_HOPS ? [from, full[full.length - 1]] : full, at: Date.now() };
    bs.prev ??= {};
    // Where a move forward came from. After a move back that's unknown: any way on is open again (a fork asks).
    if (steps > 0) bs.prev[playerId] = full[full.length - 2];
    else delete bs.prev[playerId];
  }
  // A fork's space counts as passed, since the walk goes on from it. A space passed twice (round a small loop) gets
  // its buttons once.
  // Going back passes nothing (no Start bonus for being sent back past it, or onto it).
  const passed = steps > 0 ? [...new Set([...prevPassed, ...(w.fork ? w.path : w.path.slice(0, -1))])] : prevPassed;
  const landed = w.fork ? undefined : w.path.at(-1);
  // (A landing has an id of its own: its score cards are its, whatever is pressed after it. A move that went nowhere has none.
  // The turn's earlier landings go on in `was`, whoever moved: a card of theirs not dealt with stays up after a Back 1.)
  const old = bs.last;
  const was = old && (old.turn ?? 0) === (bs.turns ?? 0) ? [...(old.was ?? []), ...(old.id ? [old.id] : [])] : [];
  bs.last = {
    playerId,
    passed,
    landed,
    turn: bs.turns ?? 0,
    ...(steps < 0 ? { back: true } : {}),
    ...(landed ? { id: newId() } : {}),
    ...(was.length ? { was } : {}),
    ...(prevRan.length ? { ranPass: prevRan } : {}),
    ...extra,
  };
  const name = (id?: Id) => spaceSaid(seen, spaceById(round, id), hide);
  if (w.fork) return `At ${name(w.fork.at)}: which way? (${Math.abs(w.fork.stepsLeft)} to go)`;
  if (!w.path.length) return 'Nowhere to go from here';
  return `Landed on ${name(w.path.at(-1))}`;
}

/** Put players on a space or in a zone (teleport, "go to the Shadow Realm", "escape"). */
export function sendTo(bs: BoardGameState, players: Id[], to: { space?: Id; zone?: Id }): void {
  for (const id of players) {
    bs.positions[id] = to.zone ? { zone: to.zone } : { space: to.space };
    // Teleported: any way on is fine.
    if (bs.prev) delete bs.prev[id];
  }
  if (bs.fork && players.includes(bs.fork.playerId)) bs.fork = undefined;
}

/** Where to draw a player right now: along their move while it animates, else where they are. */
export function shownSpace(bs: BoardGameState, playerId: Id, now: number): Id | undefined {
  const h = bs.hop;
  if (h && h.playerId === playerId) {
    const i = Math.floor((now - h.at) / HOP_MS);
    if (i < h.path.length - 1) return h.path[Math.max(0, i)];
  }
  return bs.positions[playerId]?.space;
}

/** A board space's radius (BoardSpaces draws them 116px across), and how far a token may tuck in over its rim. */
const SPACE_R = 58;
const TUCK = 12;
/** About how far the turn banner reaches into the board on stream (board px, with the stats strip in). */
const LABELS_H = 110;

/** How big a token is (its radius) with `n` on one space: smaller as the crowd grows. */
export function tokenRadius(n: number): number {
  return n > 8 ? 24 : n > 3 ? 32 : 42;
}

/** Above this many tokens on one space, they stand in rows over it instead of along its rim. */
const RIM_MAX = 8;

/** `n` tokens of radius `r` in rows, centered a little above a space, about as wide as the gap to the next space. */
function rowSpots(n: number, r: number): { dx: number; dy: number }[] {
  const gap = 2 * r + 4;
  const cols = Math.min(n, Math.ceil(Math.sqrt(n * 1.6)));
  const rows = Math.ceil(n / cols);
  return Array.from({ length: n }, (_, i) => {
    const row = Math.floor(i / cols);
    const inRow = row === rows - 1 ? n - row * cols : cols;
    return { dx: Math.round((i - row * cols - (inRow - 1) / 2) * gap), dy: Math.round((row - (rows - 1) / 2) * gap - r) };
  });
}

/**
 * Where `n` tokens of radius `r` sit on a space: side by side along the top of its rim, never over its number or its
 * name below it. A crowd moves out a little so the tokens don't cover each other, and goes no lower than the sides.
 * More than RIM_MAX stand in rows over it.
 */
export function rimSpots(n: number, r: number): { dx: number; dy: number }[] {
  if (n > RIM_MAX) return rowSpots(n, r);
  let ring = SPACE_R + r - TUCK;
  // The angle between two neighbours' centers at that distance; together they reach a little past the sides at most.
  const stepAt = (d: number) => 2 * Math.asin(Math.min(1, (r + 3) / d));
  while ((n - 1) * stepAt(ring) > Math.PI * 1.1 && ring < 400) ring += 8;
  const step = stepAt(ring);
  return Array.from({ length: n }, (_, i) => {
    const a = -Math.PI / 2 + (i - (n - 1) / 2) * step;
    return { dx: Math.round(Math.cos(a) * ring), dy: Math.round(Math.sin(a) * ring) };
  });
}

/**
 * Where to draw `n` tokens on a space at (x, y), on the board, with `top` and `bottom` the room the labels and the
 * stats strip leave, and `near` the other spaces: along the rim, smaller tokens when they'd reach over a space nearby
 * (they may tuck over its rim, as over their own), and rows over the space when even those don't fit. Rows of a crowd
 * move together (so they stay rows); along the rim, a token that would slip under the turn banner or the strip comes
 * down (or up) just enough. Nothing goes off the sides.
 */
export function placeTokens(
  x: number,
  y: number,
  n: number,
  top: number,
  bottom: number,
  near: { x: number; y: number }[] = [],
): { r: number; spots: { x: number; y: number }[] } {
  const clear = (rel: { dx: number; dy: number }[], r: number) =>
    rel.every((s) => near.every((o) => Math.hypot(x + s.dx - o.x, y + s.dy - o.y) >= SPACE_R + r - TUCK));
  let r = tokenRadius(n);
  let rel = rimSpots(n, r);
  let rows = n > RIM_MAX;
  if (!rows && !clear(rel, r)) {
    const fit = [32, 24]
      .filter((s) => s < r)
      .map((s) => ({ r: s, rel: rimSpots(n, s) }))
      .find((f) => clear(f.rel, f.r));
    if (fit) ({ r, rel } = fit);
    else [r, rel, rows] = [24, rowSpots(n, 24), true];
  }
  const spots = rel.map((s) => ({ x: x + s.dx, y: y + s.dy }));
  // (Too big for the room, the group keeps to the left, or the top.)
  const shift = (lo: number, hi: number, min: number, max: number) => (min < lo ? lo - min : max > hi ? Math.max(hi - max, lo - min) : 0);
  const xs = spots.map((s) => s.x);
  const dx = shift(8 + r, SLIDE_W - 8 - r, Math.min(...xs), Math.max(...xs));
  const lowest = top + r;
  const highest = Math.max(lowest, bottom - r);
  const ys = spots.map((s) => s.y);
  const dy = rows ? shift(lowest, highest, Math.min(...ys), Math.max(...ys)) : 0;
  return { r, spots: spots.map((s) => ({ x: s.x + dx, y: Math.min(highest, Math.max(lowest, s.y + dy)) })) };
}

/**
 * The saved dice a board's move rolls, if it rolls some: by their id (renaming them keeps the link). Undefined for
 * standard dice ("2d6", typed in) and for dice deleted since (see moverDiceGone).
 */
export function moverPreset(game: Pick<Game, 'dice'>, round: BoardGameRound): DicePreset | undefined {
  const m = round.mover;
  return m.kind === 'dice' && m.diceId ? game.dice.find((d) => d.id === m.diceId) : undefined;
}

// ---------- Move by: the one picker's choices (the editor's and the host's, MoveBy.svelte) ----------

/** Move by's reserved values: typed dice the round has now, "✎ Type your own dice…", and the editor's two ＋ lines. */
export const MOVER_OWN = 'own';
export const MOVER_TYPE = 'type';
export const MOVER_ADD_WHEEL = 'new-wheel';
export const MOVER_ADD_DICE = 'new-dice';
/** Saved dice in Move by's list: `id:` and their id. */
const MOVER_ID = 'id:';

/** Dice named in a mover, linked to the game's saved dice of that id or exact name (as linkMoverDice does on load). */
function linkedDice(game: Pick<Game, 'dice'>, dice: string): Mover {
  const d = game.dice.find((x) => x.id === dice) ?? game.dice.find((x) => x.name === dice);
  return d ? { kind: 'dice', dice: d.name, diceId: d.id } : { kind: 'dice', dice };
}

/**
 * Move by's value for a mover: 'step'; a wheel's id (a deleted one's too); saved dice `id:<id>` (deleted ones too);
 * standard dice `std:<label>`; any other typed dice 'own'.
 */
export function moverValue(game: Pick<Game, 'dice' | 'wheels'>, m: Mover): string {
  if (m.kind === 'step') return 'step';
  if (m.kind === 'wheel') return m.wheel;
  if (m.diceId) return MOVER_ID + m.diceId;
  const d = parseDice(m.dice);
  const label = d && diceNotation(d);
  return label && QUICK_DICE.some((q) => q.label === label) ? STD_DICE + label : MOVER_OWN;
}

/** The mover a value picked in Move by means, or null (no such dice or wheel, or a reserved value). */
export function moverPick(game: Pick<Game, 'dice' | 'wheels'>, value: string): Mover | null {
  if (value === 'step') return { kind: 'step' };
  if (value.startsWith(MOVER_ID)) {
    const d = game.dice.find((x) => x.id === value.slice(MOVER_ID.length));
    return d ? { kind: 'dice', dice: d.name, diceId: d.id } : null;
  }
  if (value.startsWith(STD_DICE)) {
    const m = linkedDice(game, value.slice(STD_DICE.length));
    return m.kind === 'dice' && (m.diceId || parseDice(m.dice)) ? m : null;
  }
  return game.wheels.some((w) => w.id === value) ? { kind: 'wheel', wheel: value } : null;
}

/** Dice typed in Move by: saved dice of that name (any case), else dice the app reads ("3D4" is 3d4), or null. */
export function moverTyped(game: Pick<Game, 'dice' | 'wheels'>, text: string): Mover | null {
  const t = text.trim();
  if (!t) return null;
  const saved = game.dice.find((d) => d.name.trim().toLowerCase() === t.toLowerCase());
  if (saved) return { kind: 'dice', dice: saved.name, diceId: saved.id };
  const d = parseDice(t);
  return d ? linkedDice(game, diceNotation(d)) : null;
}

/** What a Move by step and its toast call a mover: "🎲 2d6", "🎲 Big Dice", "👣 One space a turn", "🎡 Steps wheel". */
export function moverWords(game: Pick<Game, 'dice' | 'wheels'>, m: Mover): string {
  if (m.kind === 'step') return '👣 One space a turn';
  if (m.kind === 'wheel') {
    const w = game.wheels.find((x) => x.id === m.wheel);
    return w ? `🎡 ${w.name}` : '🎡 deleted wheel';
  }
  if (m.diceId) {
    const d = game.dice.find((x) => x.id === m.diceId);
    return d ? `🎲 ${d.name}` : '🎲 deleted dice';
  }
  const d = parseDice(m.dice);
  return `🎲 ${d ? diceNotation(d) : 'd6'}`;
}

/** The board rolls saved dice that were deleted since (its move then rolls what it says, or a d6). */
export function moverDiceGone(game: Pick<Game, 'dice'>, round: BoardGameRound): boolean {
  const m = round.mover;
  return m.kind === 'dice' && !!m.diceId && !game.dice.some((d) => d.id === m.diceId);
}

/** None of the movement wheel's slices names a number ("One", "Lose a turn"): a spin can't fill in the steps. */
export function moverWheelNoNumbers(game: Pick<Game, 'wheels'>, round: BoardGameRound): boolean {
  const m = round.mover;
  const w = m.kind === 'wheel' ? game.wheels.find((x) => x.id === m.wheel) : undefined;
  return !!w?.segments.length && w.segments.every((s) => stepsIn(s.label) === null);
}

/** Move by dice typed in that are neither saved dice nor dice the app reads ("2d6"): the move rolls a d6. */
export function moverDiceUnknown(round: BoardGameRound): boolean {
  const m = round.mover;
  return m.kind === 'dice' && !m.diceId && !!m.dice.trim() && !parseDice(m.dice);
}

/** Checklist items for a board-game round. */
export function boardGameProblems(game: Game, round: BoardGameRound, name: string, tab: number): Problem[] {
  const out: Problem[] = [];
  const at = (s?: BoardSpace): Place => (s ? { tab: 'round', round: round.id, part: { kind: 'space', space: s.id } } : { tab: 'round', round: round.id });
  if (round.spaces.length < 2) out.push({ text: `${name}: the board needs at least 2 spaces`, tab, level: 'warn', place: at() });
  // One end is the finish (a race); more than one, and players get stuck at the others.
  const ends = round.spaces.filter((s) => !s.next.some((id) => spaceById(round, id)));
  if (ends.length > 1)
    out.push({
      text: `${name}: the path ends at ${nameList(
        ends.map((s) => s.name),
        3,
      )} (players stop there)`,
      tab,
      level: 'info',
      place: at(ends[0]),
    });
  if (round.mover.kind === 'wheel' && !game.wheels.some((w) => w.id === (round.mover as { wheel: Id }).wheel))
    out.push({ text: `${name}: the movement wheel no longer exists`, tab, level: 'warn', place: at() });
  if (moverWheelNoNumbers(game, round))
    out.push({
      text: `${name}: the movement wheel’s slices have no numbers, so a spin won’t fill in the steps (name them “3”, “Move 3”, “Back 2”)`,
      tab,
      level: 'warn',
      place: at(),
    });
  if (moverDiceGone(game, round)) out.push({ text: `${name}: the movement dice no longer exist (pick others in Move by)`, tab, level: 'warn', place: at() });
  if (moverDiceUnknown(round))
    out.push({
      text: `${name}: Move by “${round.mover.kind === 'dice' ? round.mover.dice : ''}” isn’t dice the app knows: it rolls a d6 (try “2d6”, or pick saved dice)`,
      tab,
      level: 'warn',
      place: at(),
    });
  // (No space is ever under the stats strip: in play the board is scaled into the room the strip leaves.) The turn
  // banner, the win notes and the zones' labels do go over the board: along the top (with the strip at the top, the
  // bottom).
  const low = game.theme?.scoreBar === 'top';
  const under = round.spaces.filter((s) => (low ? SLIDE_H - s.y : s.y) - SPACE_R < LABELS_H);
  if (under.length)
    out.push({
      text: `${name}: ${nameList(
        under.map((s) => s.name),
        3,
      )} can be hidden under the turn banner on stream (move ${under.length === 1 ? 'it' : 'them'} ${low ? 'up' : 'down'} a little)`,
      tab,
      level: 'info',
      place: at(under[0]),
    });
  // A deleted space, zone, item… (or nothing chosen).
  const broken = (list: Action[]) => list.filter((a) => actionProblem(game, a, { board: round }));
  const nowhere = round.spaces.flatMap((s) => broken(spaceActions(s)).map(() => s));
  if (nowhere.length) {
    const said = (on: string) =>
      `${name}: ${nowhere.length === 1 ? `a button on ${on} points nowhere` : `${nowhere.length} buttons on spaces point nowhere (on ${on})`}`;
    // (Where viewers read it, a secret space isn't named.)
    const hid = new Set(nowhere.filter((s) => s.secret).map((s) => s.id)).size;
    const hidOn = [nameList(nowhere.filter((s) => !s.secret).map((s) => s.name)), hid === 1 ? 'a secret space' : `${hid} secret spaces`]
      .filter(Boolean)
      .join(' and ');
    const quiet = hid ? { quiet: { text: said(hidOn) } } : {};
    out.push({ text: said(nameList(nowhere.map((s) => s.name))), tab, level: 'warn', place: at(nowhere[0]), ...quiet });
  }
  // (A zone's own buttons: a zone's name is never secret.)
  const offBoard = round.zones.flatMap((z) => broken(z.actions ?? []).map(() => z));
  if (offBoard.length) {
    const on = nameList([...new Set(offBoard.map((z) => z.name))]);
    out.push({
      text: `${name}: ${offBoard.length === 1 ? `a button on ${on} points nowhere` : `${offBoard.length} buttons on zones point nowhere (on ${on})`}`,
      tab,
      level: 'warn',
      place: { tab: 'round', round: round.id, part: { kind: 'zone', zone: offBoard[0].id } },
    });
  }
  return out;
}

/**
 * The nearest space from `from` in a direction (dx, dy: one of the four arrows), for the editor's arrow keys: the
 * spaces ahead within about 60° of it come first, the closest (sideways distance counting double) wins.
 */
export function spaceToward(round: BoardGameRound, from: BoardSpace, dx: number, dy: number): BoardSpace | undefined {
  let best: { s: BoardSpace; score: number; inCone: boolean } | undefined;
  for (const s of round.spaces) {
    if (s.id === from.id) continue;
    const ahead = (s.x - from.x) * dx + (s.y - from.y) * dy;
    if (ahead <= 0) continue;
    const side = Math.abs((s.x - from.x) * dy - (s.y - from.y) * dx);
    const inCone = side <= ahead * 1.8;
    const score = ahead + 2 * side;
    if (!best || (inCone && !best.inCone) || (inCone === best.inCone && score < best.score)) best = { s, score, inCone };
  }
  return best?.s;
}

/** An arrow key's direction on the board (y grows downwards). */
export type ArrowWay = 'left' | 'right' | 'up' | 'down';
const ARROW_DEG: Record<ArrowWay, number> = { right: 0, down: 90, left: 180, up: -90 };
/** The arrow each direction shows on a fork's button. */
export const ARROW_SIGN: Record<ArrowWay, string> = { left: '←', right: '→', up: '↑', down: '↓' };
/** How far off an arrow's direction a way may lie and still be its way, and how close two ways in it make it a tie. */
const ARROW_CONE = 60;
const ARROW_TIE = 15;

/** Degrees between two bearings, 0–180. */
const degApart = (a: number, b: number): number => {
  const d = Math.abs(a - b) % 360;
  return d > 180 ? 360 - d : d;
};

/**
 * The way an arrow key picks at a fork (HOST-UX-SPEC 3.2): of the ways on from the fork's space (`fork.ways`), the one
 * whose space lies nearest the arrow's direction, within 60°. Two ways within 15° of each other there: a tie, which
 * picks neither. Null: no way lies that way.
 */
export function wayToward(round: BoardGameRound, fork: { at: Id; ways: readonly Id[] }, dir: ArrowWay): { way: Id; off: number } | { tie: Id[] } | null {
  const from = spaceById(round, fork.at);
  if (!from) return null;
  const near = fork.ways
    .map((id) => spaceById(round, id))
    .filter((s): s is BoardSpace => !!s && (s.x !== from.x || s.y !== from.y))
    .map((s) => ({ id: s.id, deg: (Math.atan2(s.y - from.y, s.x - from.x) * 180) / Math.PI }))
    .map((w) => ({ ...w, off: degApart(w.deg, ARROW_DEG[dir]) }))
    .filter((w) => w.off <= ARROW_CONE)
    .sort((a, b) => a.off - b.off);
  if (!near.length) return null;
  const close = near.filter((w) => degApart(w.deg, near[0].deg) <= ARROW_TIE);
  return close.length > 1 ? { tie: close.map((w) => w.id) } : { way: near[0].id, off: near[0].off };
}

/** The arrow key that picks each way at a fork (the nearest one, when two would): none for a way no arrow picks. */
export function forkArrows(round: BoardGameRound, fork: { at: Id; ways: readonly Id[] }): Record<Id, ArrowWay> {
  const out: Record<Id, { dir: ArrowWay; off: number }> = {};
  for (const dir of ['left', 'right', 'up', 'down'] as const) {
    const w = wayToward(round, fork, dir);
    if (w && 'way' in w && (!out[w.way] || w.off < out[w.way].off)) out[w.way] = { dir, off: w.off };
  }
  return Object.fromEntries(Object.entries(out).map(([id, v]) => [id, v.dir]));
}

// ---------- Kinds of space ("Make it a…") ----------

export type SpaceKind = 'shop' | 'boss' | 'question' | 'skip' | 'back' | 'star';

/** What a space kind needs from the game: the shop it opens, the HP stat a fight takes from. */
export interface SpaceKindContext {
  shop?: Id;
  hp?: Id;
  /** The game's saved dice: a fight's 🎲 Roll d6 is linked to dice named “d6” (linkDiceIn). */
  dice?: DicePreset[];
}

/** The kinds of space a space can be made, for the editor's "Make it a…": label, hint, what it fills in. */
export const SPACE_KINDS: {
  kind: SpaceKind;
  label: string;
  hint: string;
  name: string;
  mark: string;
  color: string;
  onLand: (c: SpaceKindContext) => Omit<Action, 'id'>[];
}[] = [
  {
    kind: 'shop',
    label: '🛒 Shop',
    hint: 'Landing opens a shop',
    name: 'Shop',
    mark: '🛒',
    color: '#3cb44b',
    onLand: (c) => [{ do: 'shop', shop: c.shop ?? '' }],
  },
  {
    kind: 'boss',
    label: '👹 Boss / fight',
    hint: 'Roll to fight: a win scores 200, a loss sends them back 2',
    name: 'Boss',
    mark: '👹',
    color: '#e6194b',
    onLand: (c) => [
      { do: 'dice', dice: 'd6' },
      { do: 'score', amount: 200, who: 'party' },
      ...(c.hp ? [{ do: 'stat' as const, field: c.hp, op: 'add' as const, amount: -1, who: 'party' as const }] : []),
      { do: 'steps', steps: -2, who: 'party' },
    ],
  },
  {
    kind: 'question',
    label: '❓ Question / clue',
    hint: 'Landing asks a question worth 100 (write it in its button)',
    name: 'Question',
    mark: '❓',
    color: '#4363d8',
    // (The lander answers it: Who answers is Whoever set it off.)
    onLand: () => [{ do: 'question', question: textSlide('Write the question here'), answer: textSlide('The answer'), value: 100, answers: 'trigger' }],
  },
  {
    kind: 'skip',
    label: '⏭ Skip a turn',
    hint: 'Landing misses the next turn',
    name: 'Skip a turn',
    mark: '⏭',
    color: '#911eb4',
    onLand: () => [{ do: 'skip', turns: 1, who: 'party' }],
  },
  {
    kind: 'back',
    label: '↩ Go back',
    hint: 'Landing moves them back 3 (change the number in its button)',
    name: 'Back 3',
    mark: '↩',
    color: '#f58231',
    onLand: () => [{ do: 'steps', steps: -3, who: 'party' }],
  },
  {
    kind: 'star',
    label: '⭐ Star (bonus points)',
    hint: 'Landing scores 100',
    name: 'Star',
    mark: '⭐',
    color: '#ffcc00',
    onLand: () => [{ do: 'score', amount: 100, who: 'party' }],
  },
];

/**
 * Make a space a shop, a boss, a question…: its "When landed on" buttons (they replace the ones it had), its color and
 * the emoji drawn in it. A space still called "Space N" takes the kind's name, and viewers see its name on the board
 * (a special space with no name looks like any other). Returns the buttons it made (a ❓ Question's starts in the game's
 * clue text: followQuestionButtons).
 */
export function applySpaceKind(s: BoardSpace, kind: SpaceKind, c: SpaceKindContext = {}): Action[] {
  const k = SPACE_KINDS.find((x) => x.kind === kind);
  if (!k) return [];
  s.onLand = k.onLand(c).map((a) => ({ id: newId(), ...a }) as Action);
  if (c.dice) linkDiceIn({ dice: c.dice }, s.onLand);
  s.color = k.color;
  s.mark = k.mark;
  if (!s.name.trim() || spaceNumber(s.name)) s.name = k.name;
  setNameShown(s, true);
  return s.onLand;
}

/**
 * The kind of space its landing buttons make it (a space made by hand or by a template counts too), or null: none, or
 * buttons no kind has (a "Roll again"). A fight rolls dice; a star only scores.
 */
export function spaceKindOf(s: Pick<BoardSpace, 'onLand'>): SpaceKind | null {
  const acts = s.onLand ?? [];
  const has = (d: Action['do']) => acts.some((a) => a.do === d);
  if (has('shop')) return 'shop';
  if (has('question')) return 'question';
  if (has('dice')) return 'boss';
  if (has('skip')) return 'skip';
  if (acts.some((a) => a.do === 'steps' && a.steps < 0)) return 'back';
  if (acts.length && acts.every((a) => a.do === 'score' && a.amount > 0)) return 'star';
  return null;
}

/**
 * ⑂ Add a fork here: a new space beside the way on from `from`, as a second way on. It leads where `from`'s first way
 * leads to (so the two ways meet again there), or nowhere at the end of a path. Returns the new space.
 */
export function addFork(round: BoardGameRound, from: BoardSpace): BoardSpace {
  const on = spaceById(round, from.next[0]);
  const after = on ? spaceById(round, on.next[0]) : undefined;
  // Halfway along the way on, pushed out to one side (at the end of a path: on past it).
  const tx = on ? (from.x + on.x) / 2 : from.x + 200;
  const ty = on ? (from.y + on.y) / 2 : from.y;
  const dx = on ? on.x - from.x : 1;
  const dy = on ? on.y - from.y : 0;
  const d = Math.hypot(dx, dy) || 1;
  let nx = on ? -dy / d : 0;
  let ny = on ? dx / d : 0;
  // Toward the middle of the board, so a loop's fork goes inside it.
  if ((SLIDE_W / 2 - tx) * nx + (SLIDE_H / 2 - ty) * ny < 0) [nx, ny] = [-nx, -ny];
  const p = clampToBoard(tx + nx * 200, ty + ny * 200);
  const s = newBoardSpace(p.x, p.y, nextSpaceName(round), SPACE_COLORS[round.spaces.length % SPACE_COLORS.length]);
  s.next = on ? [(after && after.id !== from.id ? after : on).id] : [];
  from.next = [...from.next, s.id];
  round.spaces.push(s);
  return s;
}

/** Keep a space's center on the board. */
export function clampToBoard(x: number, y: number): { x: number; y: number } {
  return { x: Math.round(Math.max(40, Math.min(SLIDE_W - 40, x))), y: Math.round(Math.max(40, Math.min(SLIDE_H - 40, y))) };
}

/**
 * Where ＋ Add space puts a new space: beside `after` (to its right, else below, left or above, the first spot with no
 * space near it and on the board), or the board's middle when there's no space to go after.
 */
export function newSpaceSpot(round: BoardGameRound, after?: Pick<BoardSpace, 'x' | 'y'>): { x: number; y: number } {
  if (!after) return clampToBoard(SLIDE_W / 2, SLIDE_H / 2);
  const onBoard = (p: { x: number; y: number }) => p.x >= 40 && p.x <= SLIDE_W - 40 && p.y >= 40 && p.y <= SLIDE_H - 40;
  const free = (p: { x: number; y: number }) => round.spaces.every((s) => Math.hypot(s.x - p.x, s.y - p.y) >= 100);
  const tries = [
    [160, 0],
    [0, 160],
    [-160, 0],
    [0, -160],
  ]
    .map(([dx, dy]) => ({ x: after.x + dx, y: after.y + dy }))
    .filter(onBoard);
  const p = tries.find(free) ?? tries[0] ?? { x: after.x + 160, y: after.y };
  return clampToBoard(p.x, p.y);
}
