// Editing a board game's board while it's being played (the host's ✎ Edit board): add, move, delete, connect and
// disconnect spaces on the game being played. Pure functions over a round and its state; the host's UI wraps each in
// logged(…, game), so it's one named undo step. 💾 Keep for next time copies the board into the game in the editor.
import { clampToBoard, closeUpOver, newBoardSpace, nextSpaceName, previousOf, rehome, SPACE_COLORS, spaceById } from './boardgame';
import { linkMoverDice, type BoardGameRound, type BoardGameState, type BoardSpace, type Game, type Id, type Session } from './model';
import { parseDice } from './tools';
import { nameList } from './session';
import { unlinkGotos } from './listedit';

/**
 * A new space at (x, y). With `after`, it goes after that space on the path: it takes over where that one led (so a
 * loop stays a loop), as in the editor. Returns the space.
 */
export function addLiveSpace(round: BoardGameRound, at: { x: number; y: number }, after?: BoardSpace): BoardSpace {
  const p = clampToBoard(at.x, at.y);
  const s = newBoardSpace(p.x, p.y, nextSpaceName(round), SPACE_COLORS[round.spaces.length % SPACE_COLORS.length]);
  if (after && spaceById(round, after.id)) linkAfter(round, after, s);
  round.spaces.push(s);
  return s;
}

/**
 * Put `s` after `after` on the path: it takes over the ways on, and `after` leads to it. A both-ways link stays both
 * ways (Z ⇄ A ⇄ B with a space put after A: Z ⇄ A ⇄ new ⇄ B), never a fork that jumps back to Z.
 */
export function linkAfter(round: BoardGameRound, after: BoardSpace, s: BoardSpace): void {
  const both = after.next.filter((n) => spaceById(round, n)?.next.includes(after.id));
  const oneWay = after.next.filter((n) => !both.includes(n));
  if (oneWay.length) {
    s.next = oneWay;
    after.next = [...both, s.id];
  } else if (both.length) {
    // A path walked both ways: the new space goes between it and its first way on (the one it was linked to first,
    // the path's way forward), both ways.
    const b = both[0];
    const far = spaceById(round, b)!;
    s.next = [b, after.id];
    after.next = [...both.slice(1), s.id];
    far.next = far.next.map((n) => (n === after.id ? s.id : n));
  } else {
    s.next = [];
    after.next = [s.id];
  }
}

/** Link `from` → `to` (one way). False when it already leads there, or it's the same space. */
export function connectSpaces(round: BoardGameRound, from: Id, to: Id): boolean {
  const a = spaceById(round, from);
  if (!a || from === to || !spaceById(round, to) || a.next.includes(to)) return false;
  a.next = [...a.next, to];
  return true;
}

/** Take away the link between two spaces, both ways. False when there was none. */
export function disconnectSpaces(round: BoardGameRound, a: Id, b: Id): boolean {
  const x = spaceById(round, a);
  const y = spaceById(round, b);
  if (!x || !y || (!x.next.includes(b) && !y.next.includes(a))) return false;
  x.next = x.next.filter((n) => n !== b);
  y.next = y.next.filter((n) => n !== a);
  return true;
}

/** A link both ways becomes one way (a → b), or one way becomes both ways. */
export function toggleBothWays(round: BoardGameRound, a: Id, b: Id): void {
  const x = spaceById(round, a);
  const y = spaceById(round, b);
  if (!x || !y) return;
  if (y.next.includes(a)) y.next = y.next.filter((n) => n !== a);
  else {
    if (!x.next.includes(b)) x.next = [...x.next, b];
    y.next = [...y.next, a];
  }
}

/** a → b becomes b → a. */
export function reverseLink(round: BoardGameRound, a: Id, b: Id): void {
  const x = spaceById(round, a);
  const y = spaceById(round, b);
  if (!x || !y || !x.next.includes(b)) return;
  x.next = x.next.filter((n) => n !== b);
  if (!y.next.includes(a)) y.next = [...y.next, a];
}

/**
 * Where players standing on a space about to go should be put: the space before it on the path (one that isn't going
 * too), else the one after it, else the nearest space left. Undefined when no space is left.
 */
export function refuge(round: BoardGameRound, id: Id): BoardSpace | undefined {
  const s = spaceById(round, id);
  if (!s) return undefined;
  const others = round.spaces.filter((x) => x.id !== id);
  return (
    previousOf(round, id).find((p) => p.id !== id) ??
    s.next.map((n) => spaceById(round, n)).find((x): x is BoardSpace => !!x && x.id !== id) ??
    [...others].sort((p, q) => Math.hypot(p.x - s.x, p.y - s.y) - Math.hypot(q.x - s.x, q.y - s.y))[0]
  );
}

export type Deleted = {
  /** The players moved off it, and where to. */
  moved: { playerId: Id; to: Id }[];
  /** Spaces that led to it lead everywhere it led now (not back to themselves), or not at all. */
  bridged: boolean;
  /** For the log: Deleted space “Nap time” (Ann moved to Space 7). */
  text: string;
  /** The same, its spaces named as `quiet` names them (a single window's: a secret one not revealed yet is “? (secret)”). */
  quiet: string;
};

/**
 * Delete a space during play: the path closes up over it (as in the editor: see closeUpOver), the players on it
 * go to the space before it (see refuge), the round's state forgets it (a fork, the last move's buttons…), Start moves
 * to the first space if it was Start, and buttons that sent players there point nowhere. Null when it isn't there.
 * `quiet`: a space's name in the log line's quiet text (a single window's: a secret one not revealed yet is “? (secret)”).
 */
export function deleteLiveSpace(
  session: Session,
  round: BoardGameRound,
  bs: BoardGameState | undefined,
  id: Id,
  quiet: (s: BoardSpace) => string = (s) => s.name,
): Deleted | null {
  const s = spaceById(round, id);
  if (!s) return null;
  const to = refuge(round, id);
  const moved: Deleted['moved'] = [];
  if (bs && to)
    for (const [pid, p] of Object.entries(bs.positions))
      if (p.space === id) {
        bs.positions[pid] = { space: to.id };
        if (bs.prev) delete bs.prev[pid];
        moved.push({ playerId: pid, to: to.id });
      }
  const bridged = closeUpOver(round, s);
  round.spaces = round.spaces.filter((x) => x.id !== id);
  if (round.start === id) round.start = undefined;
  // (A Send to it, in a space's buttons or a zone's, points nowhere now.)
  unlinkGotos(round, { space: id });
  if (bs) rehome(round, bs);
  const who = (pid: Id) => session.players.find((p) => p.id === pid)?.name ?? '?';
  // (A player taken out keeps their place, moved too, for if they come back; the log names only those still playing.)
  const named = moved.filter((m) => session.players.some((p) => p.id === m.playerId));
  const line = (said: (s: BoardSpace) => string) =>
    `Deleted space “${said(s)}”${named.length && to ? ` (${nameList(named.map((m) => who(m.playerId)))} moved to ${said(to)})` : ''}`;
  return { moved, bridged, text: line((x) => x.name), quiet: line(quiet) };
}

/**
 * 💾 Keep for next time: the board as it is now in the game being played (its spaces, their links and buttons, Start) goes
 * into the same round of another copy of the game (the editor's). `bring`, given the kept spaces, brings along what they
 * use that the other copy hasn't (a token made in ✎ Edit board: roundcopy.ts bringAlong) and says what. Returns what it did.
 */
export function keepBoard(from: Game, to: Game, roundId: Id, bring?: (kept: BoardSpace[]) => string): string {
  const src = from.rounds.find((r) => r.id === roundId);
  const dst = to.rounds.find((r) => r.id === roundId);
  if (!src || src.mode !== 'boardgame') return 'That board is gone';
  if (!dst || dst.mode !== 'boardgame') return `“${src.name}” isn’t in the game in the editor any more`;
  const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x));
  dst.spaces = clone(src.spaces);
  dst.start = src.start;
  const moverNote = keepMover(src.mover, to, dst);
  return `Kept the board of “${src.name}” in the game${bring?.(dst.spaces) ?? ''}${moverNote}`;
}

/**
 * What the board moves by (Move by, maybe changed in the show) kept in the other copy's round: one space a turn as is; a
 * wheel or saved dice when that copy has them (the dice by their name there), readable dice without their link; else the
 * round's Move by is left as it was, and the words say why (" (Move by not kept: …)").
 */
function keepMover(m: BoardGameRound['mover'], to: Game, dst: BoardGameRound): string {
  if (m.kind === 'step') dst.mover = { kind: 'step' };
  else if (m.kind === 'wheel') {
    if (!to.wheels.some((w) => w.id === m.wheel)) return ' (Move by not kept: its wheel isn’t in the game in the editor)';
    dst.mover = { kind: 'wheel', wheel: m.wheel };
  } else if (m.diceId) {
    const d = to.dice.find((x) => x.id === m.diceId);
    if (d) dst.mover = { kind: 'dice', dice: d.name, diceId: d.id };
    else if (parseDice(m.dice)) dst.mover = { kind: 'dice', dice: m.dice };
    else return ' (Move by not kept: its dice aren’t in the game in the editor)';
  } else {
    dst.mover = { kind: 'dice', dice: m.dice };
    linkMoverDice({ dice: to.dice, rounds: [dst] });
  }
  return '';
}

/** The distance from a point to the segment a–b (for picking a link on the board). */
export function distToSegment(p: { x: number; y: number }, a: { x: number; y: number }, b: { x: number; y: number }): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = dx * dx + dy * dy;
  const t = len ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len)) : 0;
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

/** The link nearest a point of the board, within `max` board pixels (and not over a space). */
export function linkAt(round: BoardGameRound, p: { x: number; y: number }, max = 24): { from: Id; to: Id } | null {
  let best: { from: Id; to: Id; d: number } | null = null;
  for (const a of round.spaces)
    for (const n of a.next) {
      const b = spaceById(round, n);
      if (!b) continue;
      const d = distToSegment(p, a, b);
      if (d <= max && (!best || d < best.d)) best = { from: a.id, to: b.id, d };
    }
  return best && { from: best.from, to: best.to };
}
