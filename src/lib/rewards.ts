// 🎁 Question rewards: what a board question also gives each player judged right (tokens), beside its points or instead
// of them (Value 0). The tile's own `onRight` wins, then its category's, then its row's (model.ts clueOnRight). The
// reward rides on the right answer's score event (ScoreEvent.gain, frozen here at judging), so Undo, ⇄ Switch and 📜 Log
// toggles take it back with the points: tokens are worked out from the log (toolset.ts statValue; a reward spent before
// it stopped counting isn't taken back: settleGains). A miss never gives or takes anything.
import { type Action, type Game, type Gain, type Session } from './model';
import { floored } from './rules';
import { playerTokens, statNumber, tokenMax, uniqueSkip } from './toolset';
import { liveGame, PANEL_VIEWER, statSeenBy, STAGE_VIEWER, type Viewer } from './visibility';

/** The tokens a question can give: each player's own (a game's or opponent's token is no one player's). */
export const rewardFields = (game: Game) => playerTokens(game);

/** The game has something a question could give: a token each player holds (the editor's 🎁 chips show then). */
export const rewardsOffered = (game: Game): boolean => rewardFields(game).length > 0;

/**
 * A reward as written, token by token: each "give" (`do: 'stat'`, add). (A game saved before tokens could say "give an
 * item": loading makes it a token's, so that only matters for one not loaded yet.)
 */
function gives(actions: readonly Action[]): { field: string; amount: number }[] {
  const out: { field: string; amount: number }[] = [];
  for (const a of actions) {
    if (a.do === 'stat' && a.op === 'add') out.push({ field: a.field, amount: Math.round(Number(a.amount)) || 0 });
    else if (a.do === 'item' && a.op === 'give') out.push({ field: a.item, amount: Math.max(1, Math.round(Number(a.qty)) || 1) });
  }
  return out;
}

/**
 * What `actions` (a question's onRight) give player `playerId` now, frozen as given: each token by what it can still take
 * (its max, or ☑ Never goes down, as a + from the host would). Tokens deleted since are left out, and so is a
 * one-of-a-kind token someone else holds (`notes` gets "Bob has Mario: not given", or "a token: not given" for one viewers
 * don't see: a reward never takes it from them).
 * Undefined when it gives nothing.
 */
export function gainFor(game: Game, session: Session, actions: readonly Action[], playerId: string, notes?: string[]): Gain | undefined {
  const live = liveGame(game, session);
  const fields = rewardFields(live);
  const stats = new Map<string, number>();
  for (const a of gives(actions)) {
    const f = fields.find((x) => x.id === a.field);
    if (!f || a.amount <= 0) continue;
    // (Said as the panel may: in one window a 🔒 one is "a token: not given".)
    const skip = uniqueSkip(live, session, f, playerId, PANEL_VIEWER);
    if (skip) {
      notes?.push(skip);
      continue;
    }
    const before = statNumber(live, session, playerId, f) + (stats.get(f.id) ?? 0);
    const lo = Math.min(f.min ?? -Infinity, before);
    const hi = Math.max(tokenMax(f) ?? Infinity, before);
    const d = Math.min(hi, Math.max(lo, before + floored(a.amount, before, f, 'judge'))) - before;
    if (d) stats.set(f.id, (stats.get(f.id) ?? 0) + d);
  }
  if (!stats.size) return undefined;
  return { stats: [...stats].map(([field, amount]) => ({ field, amount })) };
}

/** One part of a reward in words, and whether `viewer` may see it (`hidden`: a 🔒 token). */
export interface RewardPart {
  /** The token it gives. */
  field: string;
  /** "🎟 1" (a token by its symbol, else its name), "Key 2", "Key" (one), "Mario" (one of a kind). */
  text: string;
  hidden: boolean;
}

/**
 * A reward's parts (a question's onRight as written, or a Gain as given), in order, as `viewer` may see them. (`game`:
 * with a show going on, liveGame's, so a token revealed on the plates is seen.)
 */
export function rewardParts(game: Game, reward: readonly Action[] | Gain | null | undefined, viewer: Viewer = STAGE_VIEWER): RewardPart[] {
  if (!reward) return [];
  const stats = Array.isArray(reward) ? gives(reward as readonly Action[]) : ((reward as Gain).stats ?? []);
  const out: RewardPart[] = [];
  for (const s of stats) {
    const f = rewardFields(game).find((x) => x.id === s.field);
    if (!f || s.amount <= 0) continue;
    // (One of a kind, or one with no symbol given once, by its name alone: "Mario", "Key".)
    const text = f.unique || (!f.symbol && s.amount === 1) ? f.name : `${f.symbol || f.name} ${s.amount.toLocaleString()}`;
    out.push({ field: f.id, text, hidden: !statSeenBy(f, viewer) });
  }
  return out;
}

/**
 * A tile's 🎁 badge on the stage (and a 0-point tile's face): its reward's parts viewers may see ("🎟 1 · Key"), never
 * a 🔒 token. '' when there's nothing to show.
 */
export function rewardBadge(game: Game, reward: readonly Action[] | null | undefined): string {
  return rewardParts(game, reward, STAGE_VIEWER)
    .filter((p) => !p.hidden)
    .map((p) => p.text)
    .join(' · ');
}

/**
 * A reward in the host's words for `viewer` (the panel's: in one window it's on stream): "🎟 1 · Key", with a part
 * viewers mustn't see said as "a token" there. '' for none.
 */
export function rewardWords(game: Game, reward: readonly Action[] | Gain | null | undefined, viewer: Viewer): string {
  return rewardParts(game, reward, viewer)
    .map((p) => (p.hidden ? 'a token' : p.text))
    .join(' · ');
}

/**
 * What a right answer would give a player now, in `viewer`'s words (the panel's: in one window it's on stream): the parts
 * it sees as `gain` has them (what this player would get: a token at its max left out), and each part it doesn't see as
 * "a token" whenever the reward as written (`authored`) has one, given or not, so that whether the player is at its max,
 * or whether someone holds one of a kind, never shows (`hidden` false: those parts left out, for every player alike).
 * '' for none.
 */
export function rewardSaid(game: Game, authored: readonly Action[], gain: Gain | undefined, viewer: Viewer, hidden = true): string {
  const given = rewardParts(game, gain, viewer);
  const out: string[] = [];
  const seen = new Set<string>();
  for (const p of rewardParts(game, authored, viewer)) {
    if (seen.has(p.field)) continue;
    seen.add(p.field);
    if (p.hidden) {
      if (hidden) out.push('a token');
    } else {
      const g = given.find((x) => x.field === p.field);
      if (g) out.push(g.text);
    }
  }
  return out.join(' · ');
}
