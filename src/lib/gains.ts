import type { Id, ScoreEvent, Session } from './model';

/** The parts of a session that say what of a reward is left out. */
export type GainCuts = Pick<Session, 'droppedGains' | 'cutGains'>;

/**
 * 🎁 The parts of score event `e`'s reward that count: what it gave (ScoreEvent.gain), less the parts left out to keep one
 * of a kind one in the whole game (Session.droppedGains) and what's left out to keep a player within a token's max
 * (Session.cutGains). (Its own module so session.ts and toolset.ts both read it.)
 */
export function gainParts(session: GainCuts, e: Pick<ScoreEvent, 'id' | 'gain'>): { field: Id; amount: number }[] {
  const stats = e.gain?.stats ?? [];
  const dropped = session.droppedGains?.[e.id];
  const cut = session.cutGains?.[e.id];
  if (!dropped?.length && !cut) return stats;
  return stats
    .filter((g) => !dropped?.includes(g.field))
    .map((g) => (cut?.[g.field] ? { ...g, amount: g.amount - cut[g.field] } : g))
    .filter((g) => !cut?.[g.field] || g.amount > 0);
}

/** 🎁 Whether score event `e` rewarded its player with anything that still counts (a reward all left out gave nothing). */
export const gaveReward = (session: GainCuts, e: Pick<ScoreEvent, 'id' | 'gain'>): boolean => gainParts(session, e).length > 0;
