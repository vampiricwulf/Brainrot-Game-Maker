// 📺 Show answers after the reveal (decision 20): the players' typed answers to the open clue, grouped, for the stage.
// Pure: answerwall.test.ts. Only what the host put up (Session.answerWall), only once the answer is revealed, and
// never who on a team typed it (an answer's `by`): a name is the seat's (the player's or the team's).
import { answerRoundId } from './buzz';
import { getClue, type Game, type Session } from './model';
import { clueMarks, playerName } from './session';

/**
 * An answer as the wall groups it: "Doge", " doge! " and "DOGE" are one. Letters and digits only (accents dropped),
 * lower case, single spaces; one with none of those (all emoji) by its own words, trimmed and lower case.
 */
export function normAnswer(text: string): string {
  const plain = text.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase();
  return plain.replace(/[^\p{L}\p{N}]+/gu, ' ').trim() || text.trim().toLowerCase().replace(/\s+/g, ' ');
}

/** One answer on the wall: as the first player who wrote it spelled it, how many wrote it, the host's mark, and who. */
export interface WallRow {
  text: string;
  count: number;
  /** Everyone who wrote it was marked right (or wrong) on the clue; left out: not judged, or both. */
  mark?: 'right' | 'wrong';
  /** With names on (the host's choice): the players (teams) who wrote it, in seat order. */
  names?: string[];
}

/** How many answers the wall shows at most; the rest are "+N". */
export const WALL_CAP = 8;

/**
 * The answers wall for the stage, or null when there's none to show: the host hasn't put one up, it's for another clue
 * than the one open, or its answer isn't revealed (fail closed). Most written first (then in seat order), at most `cap`
 * rows; `more`: how many more answers (rows) didn’t fit ("+N").
 */
export function answerWall(game: Game, session: Session, cap = WALL_CAP): { rows: WallRow[]; more: number } | null {
  const wall = session.answerWall;
  const open = session.currentClue ? getClue(game, session.currentClue)?.clue.id : undefined;
  if (!wall || !open || wall.clue !== open || !session.revealed) return null;
  const sent = session.remote?.answers;
  if (!sent || sent.id !== answerRoundId(session, open)) return { rows: [], more: 0 };
  const marks = clueMarks(session, open, session.clueAt ?? 0);
  const groups = new Map<string, { row: WallRow; right: number; wrong: number }>();
  for (const p of session.players) {
    const text = sent.seats[p.id]?.text?.trim();
    if (!text) continue;
    const key = normAnswer(text);
    const g = groups.get(key) ?? groups.set(key, { row: { text, count: 0 }, right: 0, wrong: 0 }).get(key)!;
    g.row.count++;
    if (wall.names) (g.row.names ??= []).push(playerName(session, p.id));
    const m = marks[p.id];
    if (m) m.right ? g.right++ : g.wrong++;
  }
  const rows = [...groups.values()].map(({ row, right, wrong }) => ({
    ...row,
    ...(right === row.count ? { mark: 'right' as const } : wrong === row.count ? { mark: 'wrong' as const } : {}),
  }));
  // (Stable: the same count keeps seat order.)
  rows.sort((a, b) => b.count - a.count);
  return { rows: rows.slice(0, cap), more: Math.max(0, rows.length - cap) };
}

/** The wall in `boxes` boxes: as it is when it fits, else one answer fewer, its last box "+N more". */
export function fitWall(wall: { rows: WallRow[]; more: number }, boxes: number): { rows: WallRow[]; more: number } {
  if (!wall.more && wall.rows.length <= boxes) return wall;
  const rows = wall.rows.slice(0, boxes - 1);
  return { rows, more: wall.more + wall.rows.length - rows.length };
}
