// Ready-made pieces for RPG rounds (and the board-game spaces that use the same shops and stats): a new shop that
// sells the whole catalog, an enemy to fight, and the stats a fight needs. Pure functions over Game; the editor wraps
// them in a step.
import { linkDiceIn, newId, newTextEl, type Action, type Game, type ObjectRole, type Shop, type SlideElement, type StatField } from './model';
import { chipAtZero, defaultCharge, playerTokens, STAT_PRESETS, statFields } from './toolset';
import { statWhere } from './visibility';

/** A name no shop has yet: "Shop 2", or `base` ("Village shop", then "Village shop 2"). */
function shopName(game: Game, base?: string): string {
  const used = new Set((game.shops ?? []).map((s) => s.name));
  const first = base?.trim() || `Shop ${(game.shops?.length ?? 0) + 1}`;
  if (!used.has(first)) return first;
  for (let n = 2; ; n++) if (!used.has(`${first} ${n}`)) return `${first} ${n}`;
}

/**
 * A new shop in the game, charging the first token players hold (else points) and selling every token held like a thing
 * (a Potion, a Sword: not a plain count like HP), no stock limit (one of a kind: 1). Never a 🔒 one (host only, or only
 * its holder's): those are stocked one by one, as ＋ Add everything leaves them out. Its prices and what it sells are
 * changed in 💠 Tokens & stats.
 */
export function newShop(game: Game, name?: string): Shop {
  const currency = defaultCharge(game);
  const s: Shop = {
    id: newId(),
    name: shopName(game, name),
    currency,
    stock: playerTokens(game)
      .filter((f) => f.id !== currency && !chipAtZero(f) && statWhere(f) !== 'hidden' && statWhere(f) !== 'holder')
      .map((f) => ({ item: f.id, qty: f.unique ? 1 : null })),
  };
  game.shops = [...(game.shops ?? []), s];
  return s;
}

/**
 * An object made a 🛒 Shop in the editor gets its 🛒 Open a shop button, first in its list, unless it has one: for the
 * game's first shop, or a new one (newShop, `name`: "Old Man’s shop") when the game has none. Not with `make` false (the
 * game played, edited live: its Undo puts back only the screen, so a shop made there would stay): then with none
 * chosen, for the button's ＋ New shop…. Returns the button added.
 */
export function shopButtonFor(game: Game, role: Pick<ObjectRole, 'actions'>, name?: string, make = true): Action | null {
  if (role.actions?.some((a) => a.do === 'shop')) return null;
  const shop = game.shops?.[0] ?? (make ? newShop(game, name) : undefined);
  const a: Action = { id: newId(), do: 'shop', shop: shop?.id ?? '' };
  role.actions = [a, ...(role.actions ?? [])];
  return a;
}

/** The game's number stat called `name` (any case), if it has one. */
export function numberStat(game: Game, name: string): StatField | undefined {
  const n = name.toLowerCase();
  return statFields(game).find((f) => f.type === 'number' && f.name.trim().toLowerCase() === n);
}

/** The game's stat made from a preset (❤ HP, 🪙 Gold, 💪 Power), added when it has none of that name yet. */
export function presetStat(game: Game, which: 'HP' | 'Gold' | 'Power'): StatField {
  const have = numberStat(game, which);
  if (have) return have;
  const f = STAT_PRESETS.find((p) => p.label.includes(which))!.make(true);
  game.statFields = [...(game.statFields ?? []), f];
  return f;
}

/** How an enemy is fought, in its host notes (shown on its card in play). */
export const FIGHT_NOTES =
  'Fight: use Compare on its card (your Power vs its Power), or roll 🎲 for each side. A win: press − by its HP (at 0 it’s beaten: 🗑 Remove it). A loss: pick who fought on its card, then press HP −1.';

/**
 * An enemy: a character with its own HP and Power (viewers see them), whose card compares them with a player's, and
 * buttons for the fight (roll, and the player losing 1 HP when the game has an HP stat).
 */
export function enemyRole(game: Game, hp = 5, power = 2): ObjectRole {
  const actions: Action[] = [{ id: newId(), do: 'dice', dice: 'd6' }];
  // (Linked to saved dice named “d6”, as a load would: linkDiceIn.)
  linkDiceIn(game, actions);
  const hpStat = numberStat(game, 'HP');
  if (hpStat) actions.push({ id: newId(), do: 'stat', field: hpStat.id, op: 'add', amount: -1, who: 'ask' });
  return {
    class: 'npc',
    stats: [
      { name: 'HP', value: hp },
      { name: 'Power', value: power },
    ],
    statsShown: true,
    actions,
  };
}

/** An enemy to place on a screen: a big 👹 (swap it for a picture) with its fight set up. */
export function enemyObject(game: Game, name = 'Enemy', emoji = '👹', hp = 5, power = 2): SlideElement {
  const el: SlideElement = { ...newTextEl(emoji, { x: 1180, y: 600, w: 260, h: 300 }), size: 200, uppercase: false, shadow: undefined };
  el.name = name;
  el.role = enemyRole(game, hp, power);
  el.hostNotes = FIGHT_NOTES;
  return el;
}
