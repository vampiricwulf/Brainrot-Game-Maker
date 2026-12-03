// The game's scoring rules (Forge Phase 1): whether a miss costs anything in a round, and how far a token that never
// goes down from play can be lowered. Pure functions over Game and Session, unit-tested in rules.test.ts.
import type { Game, RoundRules, Session } from './model';

/**
 * Misses cost nothing in round `roundIdx`: the round's own setting (RoundRules.missesFree), else the game's (⚖ Game
 * rules). Without a round (the tiebreaker clue, which belongs to no round), the game's. A slides round has none of its
 * own.
 */
export function missesFree(game: Game, roundIdx?: number): boolean {
  const round = roundIdx === undefined ? undefined : (game.rounds[roundIdx] as RoundRules | undefined);
  const own = round && round.missesFree;
  return typeof own === 'boolean' ? own : game.settings.missesFree === true;
}

/** Misses cost nothing right now: in the round being played, or the game's rule for the tiebreaker. */
export function missesFreeNow(game: Game, session: Pick<Session, 'phase' | 'currentRound'>): boolean {
  return missesFree(game, session.phase === 'tiebreaker' ? undefined : session.currentRound);
}

/** What a miss with `stake` points on it takes from the player (0 or more): nothing when misses are free. */
export function missLoss(stake: number, free: boolean): number {
  return free ? 0 : Math.abs(Number(stake) || 0);
}

/**
 * Where a change to a token comes from: judging an answer (✔ / ✘, a Daily Double, a steal, −Deduct while a question is
 * up), a rule (a wheel slice's, a die face's, a space's or an object's button), the host's own ± or Set, spending (a
 * token's "Spending one does…", a cost), a move from one player to another (a drag, Give to…), a shop (buying, selling)
 * or ⇄ Convert.
 */
export type ScoreSource = 'judge' | 'rule' | 'host' | 'spend' | 'transfer' | 'shop' | 'convert';

/**
 * The part of change `delta` a token at `before` takes. A token that never goes down from play (`neverDown`) isn't
 * lowered by judging or a rule; the host's ±, spending, moves, shops and ⇄ Convert still lower it. Nothing but spending
 * takes it below its min, and one already below it isn't lowered further. Going up is never held back here (its max is
 * the token's own business).
 */
export function floored(delta: number, before: number, { min, neverDown }: { min?: number; neverDown?: boolean }, source: ScoreSource): number {
  const d = Number(delta) || 0;
  if (d >= 0 || source === 'spend') return d;
  if (neverDown && (source === 'judge' || source === 'rule')) return 0;
  if (min !== undefined) return Math.max(d, Math.min(0, min - before));
  return d;
}

/**
 * Whether a token going down from `source` plays the hurt sound: from judging, a rule or the host's own − (damage), never
 * from spending, a move, a shop or ⇄ Convert (tokens spec §4).
 */
export const hurts = (source: ScoreSource): boolean => source === 'judge' || source === 'rule' || source === 'host';
