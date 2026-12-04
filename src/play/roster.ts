// The game's players as the pre-game screen keeps them (keepRoster, in host/pregame.svelte.ts): the list there, with what only the
// game's own copy has (stats) kept; and during the show, the fixes to the game's own players (fixedPlayers) and who
// tonight's list adds or leaves out (rosterDiff). Pure: unit-tested in roster.test.ts.
import type { PlayerTemplate, StatValue } from '../lib/model';

/** A player as the pre-game list has them. */
export type RosterRow = Pick<PlayerTemplate, 'id' | 'name' | 'color' | 'avatar'>;

/**
 * The game's players (`old`) made like the pre-game `list`: its order, names, colors and pictures. A picture stays
 * unless it was taken off there: a player whose row had one in `before` (the list as it was) and has none now. A row
 * without a picture that never had one there (a rematch from an older copy, a game resumed) keeps the game's.
 */
export function keptRoster(old: readonly PlayerTemplate[], list: readonly RosterRow[], before: readonly RosterRow[] = []): PlayerTemplate[] {
  const had = new Map(old.map((p) => [p.id, p]));
  const was = new Map(before.map((p) => [p.id, p]));
  return list.map((p) => {
    const t: PlayerTemplate = { ...structuredClone(had.get(p.id) ?? {}), id: p.id, name: p.name, color: p.color };
    if (p.avatar) t.avatar = p.avatar;
    else if (was.get(p.id)?.avatar) delete t.avatar;
    return t;
  });
}

/**
 * Player `id`'s own starting value for stat `field` (👥 Players › ± Starting values): `undefined` takes it away (they
 * start at the stat's Start), and a player left with none has no `stats` at all, as a new one. Not there (a sample
 * player nobody renamed, which the game doesn't keep): nothing changes.
 */
export function setOwnStart(players: PlayerTemplate[], id: string, field: string, v: StatValue | undefined): void {
  const t = players.find((p) => p.id === id);
  if (!t) return;
  const stats = { ...(t.stats ?? {}) };
  if (v === undefined) delete stats[field];
  else stats[field] = Array.isArray(v) ? [...v] : v;
  if (Object.keys(stats).length) t.stats = stats;
  else delete t.stats;
}

/** Whether any player starts a stat in `fields` somewhere of their own (± Starting values then stays in sight). */
export const ownStartsSet = (players: readonly PlayerTemplate[], fields: readonly { id: string }[]): boolean =>
  players.some((p) => fields.some((f) => p.stats?.[f.id] !== undefined));

/** One player's fix during the show: only what changed (`avatar: null`, the picture taken off). */
export interface PlayerFix {
  id: string;
  name?: string;
  color?: string;
  avatar?: string | null;
}

/** What changed for each player between two looks at the rows (the 👥 step's start and end): a player in both only. */
export function playerFixes(before: readonly RosterRow[], now: readonly RosterRow[]): PlayerFix[] {
  const was = new Map(before.map((p) => [p.id, p]));
  return now.flatMap((p) => {
    const b = was.get(p.id);
    if (!b) return [];
    const f: PlayerFix = { id: p.id };
    if (b.name !== p.name) f.name = p.name;
    if (b.color !== p.color) f.color = p.color;
    if ((b.avatar ?? '') !== (p.avatar ?? '')) f.avatar = p.avatar ?? null;
    return Object.keys(f).length > 1 ? [f] : [];
  });
}

/**
 * Fixes made during the show (playerFixes) to the players the game already has (by id): only what was changed, in the
 * game's order, everything else theirs kept. Players added or removed tonight don't come into it (rosterDiff says who
 * they are). Null: nothing to change.
 */
export function fixedPlayers(old: readonly PlayerTemplate[], fixes: readonly PlayerFix[]): PlayerTemplate[] | null {
  const by = new Map(fixes.map((f) => [f.id, f]));
  let changed = false;
  const next = old.map((p) => {
    const f = by.get(p.id);
    if (!f) return p;
    const t: PlayerTemplate = structuredClone(p);
    if (f.name !== undefined) t.name = f.name;
    if (f.color !== undefined) t.color = f.color;
    if (f.avatar) t.avatar = f.avatar;
    else if (f.avatar === null) delete t.avatar;
    if (JSON.stringify(t) === JSON.stringify(p)) return p;
    changed = true;
    return t;
  });
  return changed ? next : null;
}

/** Keeping tonight's list for next time: who it adds (＋, tonight's new players) and leaves out (−, those taken out), by name. */
export function rosterDiff(
  old: readonly { id: string; name: string }[],
  rows: readonly { id: string; name: string }[],
): { added: string[]; removed: string[] } {
  const had = new Set(old.map((p) => p.id));
  const has = new Set(rows.map((p) => p.id));
  return { added: rows.filter((p) => !had.has(p.id)).map((p) => p.name), removed: old.filter((p) => !has.has(p.id)).map((p) => p.name) };
}
