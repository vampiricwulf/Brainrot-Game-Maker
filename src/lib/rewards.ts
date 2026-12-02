// 🎁 Question rewards: what a board question also gives each player judged right (counters added to, items given),
// beside its points or instead of them (Value 0). The tile's own `onRight` wins, then its category's, then its row's
// (model.ts clueOnRight). The reward rides on the right answer's score event (ScoreEvent.gain, frozen here at judging),
// so Undo, ⇄ Switch and 📜 Log toggles take it back with the points: counters are worked out from the log
// (toolset.ts statValue) and items kept with it by syncGains. A miss never gives or takes anything.
import { type Action, type Game, type Gain, type Session } from './model';
import { floored } from './rules';
import { itemDef, itemQty, playerFields, statNumber } from './toolset';
import { itemSeenBy, statSeenBy, STAGE_VIEWER, type Viewer } from './visibility';

/** The player-owned number counters a question can give (a game's or opponent's counter is no one player's). */
export const rewardFields = (game: Game) => playerFields(game).filter((f) => f.type === 'number');

/** The game has something a question could give: a player's own counter, or an item (the editor's 🎁 chips show then). */
export const rewardsOffered = (game: Game): boolean => rewardFields(game).length > 0 || (game.items?.length ?? 0) > 0;

/**
 * What `actions` (a question's onRight) give player `playerId` now, frozen as given: each counter by what it can still
 * take (its max, or ☑ Never goes down, as a + from the host would), each item by how many. Counters or items deleted
 * since are left out. Undefined when it gives nothing.
 */
export function gainFor(game: Game, session: Session, actions: readonly Action[], playerId: string): Gain | undefined {
  const fields = rewardFields(game);
  const stats = new Map<string, number>();
  const items = new Map<string, number>();
  for (const a of actions) {
    if (a.do === 'stat' && a.op === 'add') {
      const f = fields.find((x) => x.id === a.field);
      const amount = Math.round(Number(a.amount)) || 0;
      if (!f || amount <= 0) continue;
      const before = statNumber(game, session, playerId, f) + (stats.get(f.id) ?? 0);
      const lo = Math.min(f.min ?? -Infinity, before);
      const hi = Math.max(f.max ?? Infinity, before);
      const d = Math.min(hi, Math.max(lo, before + floored(amount, before, f, 'judge'))) - before;
      if (d) stats.set(f.id, (stats.get(f.id) ?? 0) + d);
    } else if (a.do === 'item' && a.op === 'give') {
      if (!itemDef(game, a.item)) continue;
      items.set(a.item, (items.get(a.item) ?? 0) + itemQty(game, a.item, a.qty));
    }
  }
  if (!stats.size && !items.size) return undefined;
  return {
    ...(stats.size ? { stats: [...stats].map(([field, amount]) => ({ field, amount })) } : {}),
    ...(items.size ? { items: [...items].map(([item, qty]) => ({ item, qty })) } : {}),
  };
}

/** One part of a reward in words, and whether `viewer` may see it (`hidden`: a 🔒 host-only counter or a secret item). */
export interface RewardPart {
  /** "🎟 1" (a counter by its symbol, else its name), "Key", "2 Key". */
  text: string;
  hidden: boolean;
  kind: 'stat' | 'item';
}

/** A reward's parts (a question's onRight as written, or a Gain as given), in order, as `viewer` may see them. */
export function rewardParts(game: Game, reward: readonly Action[] | Gain | null | undefined, viewer: Viewer = STAGE_VIEWER): RewardPart[] {
  if (!reward) return [];
  const stats: { field: string; amount: number }[] = [];
  const items: { item: string; qty: number }[] = [];
  if (Array.isArray(reward)) {
    for (const a of reward as readonly Action[]) {
      if (a.do === 'stat' && a.op === 'add') stats.push({ field: a.field, amount: Math.round(Number(a.amount)) || 0 });
      else if (a.do === 'item' && a.op === 'give') items.push({ item: a.item, qty: Math.max(1, Math.round(Number(a.qty)) || 1) });
    }
  } else {
    stats.push(...((reward as Gain).stats ?? []));
    items.push(...((reward as Gain).items ?? []));
  }
  const out: RewardPart[] = [];
  for (const s of stats) {
    const f = rewardFields(game).find((x) => x.id === s.field);
    if (!f || s.amount <= 0) continue;
    out.push({ text: `${f.symbol || f.name} ${s.amount.toLocaleString()}`, hidden: !statSeenBy(f, viewer), kind: 'stat' });
  }
  for (const it of items) {
    const def = itemDef(game, it.item);
    if (!def) continue;
    out.push({ text: `${it.qty > 1 ? `${it.qty} ` : ''}${def.name}`, hidden: !itemSeenBy(def, viewer), kind: 'item' });
  }
  return out;
}

/**
 * A tile's 🎁 badge on the stage (and a 0-point tile's face): its reward's parts viewers may see ("🎟 1 · Key"), never a
 * 🔒 host-only counter or a secret item. '' when there's nothing to show.
 */
export function rewardBadge(game: Game, reward: readonly Action[] | null | undefined): string {
  return rewardParts(game, reward, STAGE_VIEWER)
    .filter((p) => !p.hidden)
    .map((p) => p.text)
    .join(' · ');
}

/**
 * A reward in the host's words for `viewer` (the panel's: in one window it's on stream): "🎟 1 · Key", with a part
 * viewers mustn't see said as "a counter" or "an item" there. '' for none.
 */
export function rewardWords(game: Game, reward: readonly Action[] | Gain | null | undefined, viewer: Viewer): string {
  return rewardParts(game, reward, viewer)
    .map((p) => (p.hidden ? (p.kind === 'stat' ? 'a counter' : 'an item') : p.text))
    .join(' · ');
}
