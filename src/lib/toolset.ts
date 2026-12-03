// The shared toolset every game mode can use (games-maker spec §5.1): player stats, inventories, shops and the
// action log that makes all of it undoable. Pure functions over Game + Session, like session.ts.
import { answerShowing, applyScore, backToBoard, clueMarks, clueName, finalNext, inSteps, revealsFollowRoster, score, stepOf, toggleReveal } from './session';
import {
  formatPoints,
  getClue,
  newId,
  ownerKey,
  type ActionEvent,
  type BoardSpace,
  type FinalState,
  type Game,
  type InventoryEntry,
  type ItemDef,
  type OpenClue,
  type PartnerState,
  type RoundRules,
  type ScoreEvent,
  type Screen,
  type Session,
  type Shop,
  type SlideElement,
  type StatField,
  type StatValue,
  type Wearable,
  type WorldMap,
} from './model';
import { slideHolder } from './stageitems';
import type { UndoStep } from './timeline';
import type { Problem } from './validate';
import { floored, type ScoreSource } from './rules';
import { nextInTurn, pickerAfterClose, turnOrderOf } from './picker';
import { itemSeenBy, itemWords, PANEL_VIEWER, shownItems, shownStats, STAGE_VIEWER, statSeenBy, type Viewer } from './visibility';

export { ownerKey };

// ---------- Stats ----------

export function statFields(game: Game): StatField[] {
  return game.statFields ?? [];
}

/** The stats each player (or team) has their own of. */
export function playerFields(game: Game): StatField[] {
  return statFields(game).filter((f) => !f.owner);
}

/** The game's and opponents' counters: one value each, whoever it's changed for (kept under GAME_OWNER). */
export function gameFields(game: Game): StatField[] {
  return statFields(game).filter((f) => !!f.owner);
}

export function newStatField(name: string, type: StatField['type'] = 'number'): StatField {
  return {
    id: newId(),
    name,
    type,
    start: type === 'number' ? 0 : type === 'checkbox' ? false : type === 'tags' ? [] : '',
    audience: 'hud',
    display: 'counter',
  };
}

/** Ready-made fields offered when a game has none yet. */
export const STAT_PRESETS: { label: string; make: () => StatField }[] = [
  { label: '❤ HP (bar, 0–10)', make: () => ({ ...newStatField('HP'), start: 10, min: 0, max: 10, display: 'bar', color: '#e6194b' }) },
  { label: '🪙 Gold (spent in shops)', make: () => ({ ...newStatField('Gold'), start: 10, min: 0, currency: true, symbol: '🪙', color: '#ffcc00' }) },
  { label: '💪 Power', make: () => ({ ...newStatField('Power'), start: 1 }) },
  { label: '🏷 Status (tags)', make: () => ({ ...newStatField('Status', 'tags'), audience: 'hud' }) },
  { label: '📝 Class (text)', make: () => ({ ...newStatField('Class', 'text'), audience: 'sheet' }) },
  // (Forge Phase 1: counters on the score plates, for any round.)
  {
    label: '🎟 Tickets (on the plates)',
    make: () => ({ ...newStatField('Tickets'), min: 0, currency: true, symbol: '🎟', color: '#f58231', neverDown: true, onPlates: true }),
  },
  {
    label: '❤ Lives (hearts, on the plates)',
    make: () => ({ ...newStatField('Lives'), start: 3, min: 0, max: 3, display: 'hearts', color: '#e6194b', onPlates: true }),
  },
  { label: '🏦 Pot (the game’s)', make: () => ({ ...newStatField('Pot'), min: 0, symbol: '🏦', color: '#ffcc00', owner: 'game', onPlates: true }) },
  {
    label: '👹 Boss HP (an opponent’s)',
    make: () => ({
      ...newStatField('HP'),
      start: 20,
      min: 0,
      max: 20,
      display: 'bar',
      color: '#911eb4',
      owner: 'opponent',
      opponent: 'The Boss',
      onPlates: true,
    }),
  },
];

/**
 * A stat's kind changed (the editor's Kind): its start, and the players' own starts, were of the old kind (10 gold would
 * start every player ticked as a Yes/no), so they go back to the new kind's default; and what the new kind can't have
 * goes, as loading the game would drop it (never goes down: numbers; on the plates: numbers and Yes/no).
 */
export function setStatType(game: Game, f: StatField, type: StatField['type']): void {
  if (type === f.type) return;
  f.type = type;
  delete f.start;
  for (const p of game.players) if (p.stats && f.id in p.stats) delete p.stats[f.id];
  if (type !== 'number') delete f.neverDown;
  if (type !== 'number' && type !== 'checkbox') delete f.onPlates;
}

/**
 * Whose a stat is (the editor's Owner): each player's or team's own (`undefined`), the game's, or an opponent's. Only an
 * opponent's keeps a name; a shop that charged it charges as if it named none (one value isn't anyone's to spend).
 */
export function setStatOwner(game: Game, f: StatField, owner: StatField['owner']): void {
  if (owner) f.owner = owner;
  else delete f.owner;
  if (owner !== 'opponent') delete f.opponent;
  if (owner) for (const s of game.shops ?? []) if (s.currency === f.id) delete s.currency;
}

function defaultValue(f: StatField): StatValue {
  if (f.start !== undefined) return Array.isArray(f.start) ? [...f.start] : f.start;
  return f.type === 'number' ? 0 : f.type === 'checkbox' ? false : f.type === 'tags' ? [] : '';
}

/**
 * A player's value for a field: set during the game, else the game's value for them, else the field's start. A game or
 * opponent counter has one value, whoever it's asked for (a player's own start doesn't count).
 */
export function statValue(game: Game, session: Session, playerId: string, field: StatField): StatValue {
  const base = baseValue(game, session, playerId, field);
  // 🎁 What questions gave them (ScoreEvent.gain), worked out from the score log: an Undo takes it back with the points.
  const g = field.type === 'number' && !field.owner ? gainSum(session, playerId, field.id) : 0;
  return g ? (Number(base) || 0) + g : base;
}

/** A player's value for a field before what questions gave them (statValue less gainSum). */
function baseValue(game: Game, session: Session, playerId: string, field: StatField): StatValue {
  const v = session.stats?.[ownerKey(field, playerId)]?.[field.id];
  if (v !== undefined) return v;
  const t = field.owner ? undefined : game.players.find((p) => p.id === playerId)?.stats?.[field.id];
  return t !== undefined ? t : defaultValue(field);
}

/**
 * 🎁 How much the questions a player got right added to counter `fieldId` (ScoreEvent.gain), over the score changes
 * still counted. 0 with none.
 */
export function gainSum(session: Pick<Session, 'scoreLog'>, playerId: string, fieldId: string): number {
  let n = 0;
  for (const e of session.scoreLog) {
    if (e.undone || e.playerId !== playerId || !e.gain?.stats) continue;
    for (const g of e.gain.stats) if (g.field === fieldId) n += g.amount;
  }
  return n;
}

export function statNumber(game: Game, session: Session, playerId: string, field: StatField): number {
  const v = statValue(game, session, playerId, field);
  return typeof v === 'number' ? v : Number(v) || 0;
}

function clampNum(field: StatField, n: number): number {
  if (field.min !== undefined) n = Math.max(field.min, n);
  if (field.max !== undefined) n = Math.min(field.max, n);
  return n;
}

/** The value a field keeps when set to `value` (a number within its min and max). */
export function clampStat(field: StatField, value: StatValue): StatValue {
  return field.type === 'number' ? clampNum(field, Number(value) || 0) : value;
}

export function setStat(session: Session, playerId: string, field: StatField, value: StatValue): void {
  putStat(session, playerId, field, clampStat(field, value));
}

/** Store a value as it is (not kept within the field's min and max), where the field keeps it (ownerKey). */
function putStat(session: Session, playerId: string, field: StatField, v: StatValue): void {
  const key = ownerKey(field, playerId);
  // (What questions gave is kept in the score log: only the rest is stored. See statValue.)
  const g = field.type === 'number' && !field.owner ? gainSum(session, playerId, field.id) : 0;
  if (g) v = (Number(v) || 0) - g;
  // Assign first, then read back: with Svelte state proxies, `(x ??= {})[k] = v` would write into the raw object.
  session.stats ??= {};
  session.stats[key] ??= {};
  session.stats[key][field.id] = v;
}

/**
 * Add to a number stat (clamped to its min/max). One already past them (a shop's "Buy anyway" took it below its min,
 * a sale above its max) isn't pulled back by a change the other way: it moves by the change, just never further out.
 * `source`: where the change comes from (the host's ± by default): one that never goes down from play isn't lowered
 * by judging or a rule (rules.ts floored). Returns the change actually made.
 */
export function addStat(game: Game, session: Session, playerId: string, field: StatField, delta: number, source: ScoreSource = 'host'): number {
  const before = statNumber(game, session, playerId, field);
  if (field.type !== 'number') return 0;
  const lo = Math.min(field.min ?? -Infinity, before);
  const hi = Math.max(field.max ?? Infinity, before);
  const after = Math.min(hi, Math.max(lo, before + floored(Number(delta) || 0, before, field, source)));
  // No change, no write: a stat still at its start value isn't stored, and storing it would count as a change
  // (an item's Use would be used up for nothing, and + at the max would log a step).
  if (after === before) return 0;
  putStat(session, playerId, field, after);
  return after - before;
}

/** How much a player's number stat can still go up before its max (Infinity with no max). */
export function statRoom(game: Game, session: Session, playerId: string, field: StatField): number {
  return field.max === undefined ? Infinity : Math.max(0, field.max - statNumber(game, session, playerId, field));
}

/** The currency stats (shops charge them): the players' own (a shop never charges a game or opponent counter). */
export function currencyFields(game: Game): StatField[] {
  return playerFields(game).filter((f) => f.type === 'number' && f.currency);
}

/** A stat a shop can charge: a number each player has their own of. */
const chargeable = (f: StatField) => f.type === 'number' && !f.owner;

/** The color a stat shows in on the stats strip: its own, else red for a bar or hearts, else the strip's white. */
export function statColor(f: StatField): string {
  return f.color ?? (f.type === 'number' && ((f.display === 'bar' && f.max) || f.display === 'hearts') ? '#e6194b' : '#ffffff');
}

export function formatStat(field: StatField, v: StatValue): string {
  if (Array.isArray(v)) return v.join(', ');
  if (typeof v === 'boolean') return v ? '✔' : '✘';
  if (field.type === 'number')
    return `${field.symbol ?? ''}${Number(v).toLocaleString()}${field.max !== undefined && field.display === 'bar' ? ` / ${field.max}` : ''}`;
  return String(v);
}

// ---------- On the score plates (Forge Phase 1) ----------

/** What a game or opponent counter is called on its chip, its plate and its menu: "Pot", "The Boss: HP". */
export const counterName = (f: StatField): string => (f.owner === 'opponent' && f.opponent ? `${f.opponent}: ${f.name}` : f.name);

/** One chip on a player's score plate's thin row: a counter on the plates ("🎟 2"), or an item they hold. */
export type PlateThing =
  | { kind: 'stat'; id: string; text: string; color?: string; n?: number }
  | { kind: 'item'; id: string; item: string | null; name: string; icon?: string; qty: number };

/** A counter as its chip says it: "🎟 2" (its symbol, else its name), a ticked checkbox by its name (unticked: none). */
function plateText(game: Game, session: Session, playerId: string, f: StatField): string | null {
  const v = statValue(game, session, playerId, f);
  if (f.type === 'checkbox') return v ? f.name : null;
  return `${f.symbol || f.name} ${Number(v).toLocaleString()}`;
}

/**
 * What player `playerId`'s score plate shows on its thin row, as viewers see it (the plates are on stream, so the
 * stage's eyes even in the host's own window): the counters whose Shows puts them on the plates (not `skip`, the round's
 * headline), then what they hold. Never a host-only counter, a game or opponent counter (those have plates of their own)
 * or a 🔒 secret item (not even as "an item"). The game's "Plates show" can say items only, or nothing.
 */
export function plateThings(game: Game, session: Session, playerId: string, skip?: string): PlateThing[] {
  const show = game.settings.plates;
  if (show === 'none') return [];
  const out: PlateThing[] = [];
  if (show !== 'items')
    for (const f of shownStats(game, STAGE_VIEWER, 'sheet', playerId)) {
      if (!f.onPlates || f.id === skip || (f.type !== 'number' && f.type !== 'checkbox')) continue;
      const text = plateText(game, session, playerId, f);
      if (text) out.push({ kind: 'stat', id: f.id, text, color: f.color, ...(f.type === 'number' && { n: statNumber(game, session, playerId, f) }) });
    }
  for (const e of shownItems(game, inventory(session, playerId), STAGE_VIEWER, playerId)) {
    const def = itemDef(game, e.item);
    out.push({ kind: 'item', id: e.id, item: e.item, name: entryName(game, e), icon: def?.icon, qty: e.qty });
  }
  return out;
}

/**
 * The round's headline counter (RoundRules.headline): the big number on the plates (and the stats strip) in place of
 * the score, which goes onto the plates' row. Only a number each player has their own of, that viewers see; never on
 * the Final, the tiebreaker or the end screen. (Who wins still goes by the score: standings() doesn't change.)
 */
export function headlineField(game: Game, session: Session): StatField | undefined {
  if (session.phase === 'final' || session.phase === 'tiebreaker' || session.phase === 'end') return undefined;
  const id = (game.rounds[session.currentRound] as RoundRules | undefined)?.headline;
  const f = id ? playerFields(game).find((x) => x.id === id) : undefined;
  return f?.type === 'number' && statSeenBy(f, STAGE_VIEWER) ? f : undefined;
}

/**
 * The game's and opponents' counters marked "On the score plates": each a plate of its own after the players' (🏦 Pot,
 * 👹 The Boss), as viewers see them (never a host-only one). Not when "Plates show" says items only, or nothing.
 */
export function gamePlates(game: Game): StatField[] {
  if (game.settings.plates) return [];
  return gameFields(game).filter((f) => f.onPlates && (f.type === 'number' || f.type === 'checkbox') && statSeenBy(f, STAGE_VIEWER));
}

// ---------- Inventory ----------

export function itemDef(game: Game, id: string | null | undefined): ItemDef | undefined {
  return id ? game.items?.find((i) => i.id === id) : undefined;
}

export function entryName(game: Game, e: InventoryEntry): string {
  return itemDef(game, e.item)?.name ?? e.name ?? 'Mystery item';
}

export function inventory(session: Session, playerId: string): InventoryEntry[] {
  return session.inventories?.[playerId] ?? [];
}

function inv(session: Session, playerId: string): InventoryEntry[] {
  session.inventories ??= {};
  session.inventories[playerId] ??= [];
  return session.inventories[playerId];
}

/** Give a player `qty` of a catalog item (or a made-up one by name). Stackable items share one entry. */
/** The most of an item that doesn't stack given at once (each is its own entry: 20000 would take ages to show). */
export const MAX_UNSTACKED = 99;

/** A "How many" for an item as given: a whole number, at least 1, and at most MAX_UNSTACKED of one that doesn't stack. */
export function itemQty(game: Game, item: string | null | undefined, qty: number): number {
  const n = Math.max(1, Math.round(Number(qty) || 1));
  const def = itemDef(game, item);
  return def && !def.stackable ? Math.min(MAX_UNSTACKED, n) : n;
}

export function giveItem(game: Game, session: Session, playerId: string, item: string | null, qty = 1, name?: string): void {
  if (!(qty > 0)) return;
  qty = itemQty(game, item, qty);
  const list = inv(session, playerId);
  const def = itemDef(game, item);
  if (def?.stackable || (!def && !item)) {
    const have = list.find((e) => e.item === item && (item || e.name === name));
    if (have) {
      have.qty += qty;
      return;
    }
    list.push({ id: newId(), item, name: item ? undefined : name, qty });
    return;
  }
  for (let i = 0; i < qty; i++) list.push({ id: newId(), item, qty: 1 });
}

/** Take up to `qty` of an item from a player (one being worn last). Returns how many were taken. */
export function takeItem(session: Session, playerId: string, item: string | null, qty = 1, name?: string): number {
  const list = inv(session, playerId);
  let left = qty;
  // The copies not worn first, from the newest; the worn ones only when they're all that's left.
  const order = [...list].reverse().sort((a, b) => Number(!!a.equipped) - Number(!!b.equipped));
  const gone = new Set<(typeof list)[number]>();
  for (const e of order) {
    if (left <= 0) break;
    if (e.item !== item || (!item && e.name !== name)) continue;
    const n = Math.min(e.qty, left);
    e.qty -= n;
    left -= n;
    if (e.qty <= 0) gone.add(e);
  }
  for (let i = list.length - 1; i >= 0; i--) if (gone.has(list[i])) list.splice(i, 1);
  return qty - left;
}

/**
 * 🎁 The items question rewards gave, kept as the score log says (ScoreEvent.gain): one whose score change counts and
 * wasn't given yet is given now, one given whose change no longer counts (undone, switched, turned off in 📜 Log, moved
 * by ⇄ Give to…) is taken back, once each (Session.granted). Run it after anything that changes what counts; it's
 * idempotent. Returns notes for what couldn't be taken back (traded or used since): "Ann no longer has Key: not taken
 * back", in `viewer`'s words.
 */
export function syncGains(game: Game, session: Session, viewer: Viewer = PANEL_VIEWER): string[] {
  const notes: string[] = [];
  const counted = new Map<string, ScoreEvent>();
  for (const e of session.scoreLog) if (!e.undone && e.gain?.items?.length) counted.set(e.id, e);
  for (const [id, g] of Object.entries(session.granted ?? {})) {
    if (counted.has(id)) continue;
    for (const it of g.items) {
      const took = takeItem(session, g.player, it.item, it.qty);
      if (took < it.qty) {
        const who = session.players.find((p) => p.id === g.player)?.name ?? 'They';
        notes.push(`${who} no longer has ${itemWords(game, it.item, it.qty - took, viewer, undefined, g.player)}: not taken back`);
      }
    }
    delete session.granted![id];
  }
  for (const [id, e] of counted) {
    if (session.granted?.[id]) continue;
    const items = e.gain!.items!.filter((it) => itemDef(game, it.item) && it.qty > 0);
    for (const it of items) giveItem(game, session, e.playerId, it.item, it.qty);
    session.granted ??= {};
    session.granted[id] = { player: e.playerId, items: items.map((it) => ({ ...it })) };
  }
  if (session.granted && !Object.keys(session.granted).length) delete session.granted;
  return notes;
}

/**
 * Move one inventory entry (or part of a stack) to another player. With the game, an item stacks with theirs as its
 * settings say (Stackable), as giveItem does; without it, as the stacks look.
 */
export function transferEntry(session: Session, from: string, to: string, entryId: string, qty?: number, game?: Game): void {
  const src = inv(session, from);
  const i = src.findIndex((e) => e.id === entryId);
  if (i < 0) return;
  const e = src[i];
  const n = Math.min(qty ?? e.qty, e.qty);
  const dest = inv(session, to);
  const same = dest.find((d) => d.item === e.item && (e.item || d.name === e.name) && !d.equipped);
  const stacks = !e.item || (game ? !!itemDef(game, e.item)?.stackable : e.qty > 1 || (same?.qty ?? 0) > 1);
  if (same && stacks) same.qty += n;
  else dest.push({ ...e, id: newId(), qty: n, equipped: false });
  e.qty -= n;
  if (e.qty <= 0) src.splice(i, 1);
}

// ---------- Shops ----------

/** Stock is kept per pool when shops share one, else per shop. */
function stockKey(shop: Shop): string {
  return shop.pool?.trim() ? `pool:${shop.pool.trim()}` : shop.id;
}

/**
 * How many of an item a shop has left (null = unlimited, 0 = sold out). Shops sharing a pool (`game` given) start from
 * the pool's stock: the first number any of them has for it (unlimited only when none has one), whichever is visited.
 */
export function stockLeft(session: Session, shop: Shop, itemId: string, game?: Game): number | null {
  const kept = session.stock?.[stockKey(shop)]?.[itemId];
  if (kept !== undefined) return kept;
  const entry = shop.stock.find((s) => s.item === itemId);
  if (!entry) return 0;
  const pool = shop.pool?.trim();
  if (pool && game) {
    const start = (game.shops ?? [])
      .filter((x) => x.pool?.trim() === pool)
      .map((x) => x.stock.find((e) => e.item === itemId)?.qty)
      .find((q): q is number => typeof q === 'number');
    if (start !== undefined) return start;
  }
  return entry.qty;
}

export function setStock(session: Session, shop: Shop, itemId: string, qty: number | null): void {
  const key = stockKey(shop);
  session.stock ??= {};
  session.stock[key] ??= {};
  session.stock[key][itemId] = qty;
}

export function shopPrice(game: Game, shop: Shop, itemId: string): number {
  return shop.stock.find((s) => s.item === itemId)?.price ?? itemDef(game, itemId)?.price ?? 0;
}

/**
 * A purchase: the currency goes down (it may go below 0 or the field's minimum only with `allowShort`), the item
 * is added and the stock goes down. Returns a line for the log, or an error message.
 */
/** A shop that charges the players' points instead of a currency stat. */
export const SCORE_CURRENCY = 'score';

/**
 * What a shop charges: its currency stat, or the players' points ('score'). A game with no currency stat charges
 * points.
 */
export function shopCurrency(game: Game, shop: Shop): StatField | 'score' {
  if (shop.currency === SCORE_CURRENCY) return 'score';
  // (A stat that's no longer a number, or is the game's or an opponent's now, can't be charged: as if it were gone.)
  return statFields(game).find((f) => f.id === shop.currency && chargeable(f)) ?? currencyFields(game)[0] ?? 'score';
}

/**
 * The shop charges a stat that was deleted since, or isn't a number any more, or is the game's or an opponent's now (it
 * then charges the first currency, or points, until one is picked).
 */
export function shopCurrencyGone(game: Game, shop: Shop): boolean {
  return !!shop.currency && shop.currency !== SCORE_CURRENCY && !statFields(game).some((f) => f.id === shop.currency && chargeable(f));
}

/** What's wrong with a number stat's Start, Min and Max ("Min is more than Max"), or null. */
export function statRangeProblem(f: StatField): string | null {
  if (f.type !== 'number') return null;
  if (f.min !== undefined && f.max !== undefined && f.min > f.max) return `Min (${f.min}) is more than Max (${f.max})`;
  const start = Number(f.start ?? 0);
  if (f.min !== undefined && start < f.min) return `Start (${start}) is below Min (${f.min}): players start at ${f.min}`;
  if (f.max !== undefined && start > f.max) return `Start (${start}) is above Max (${f.max}): players start at ${f.max}`;
  return null;
}

/** Checklist items for 📊 Stats & items: stats whose range doesn't add up, shops that charge a deleted stat. */
export function statsProblems(game: Game): Problem[] {
  const out: Problem[] = [];
  for (const f of statFields(game)) {
    const why = statRangeProblem(f);
    if (why) out.push({ text: `Stat “${f.name}”: ${why}`, tab: 'stats', level: 'warn', place: { tab: 'stats', stat: f.id } });
  }
  for (const s of game.shops ?? [])
    if (shopCurrencyGone(game, s)) {
      const cur = shopCurrency(game, s);
      const now = cur === 'score' ? 'points' : cur.name;
      const was = statFields(game).find((f) => f.id === s.currency);
      const what = !was
        ? 'a deleted stat'
        : was.type !== 'number'
          ? `“${was.name}”, which isn't a number now`
          : `“${was.name}”, which is ${was.owner === 'opponent' ? 'an opponent’s' : 'the game’s'} now (not each player’s)`;
      out.push({
        text: `Shop “${s.name}” charged ${what} (it charges ${now} now): pick what it charges`,
        tab: 'stats',
        level: 'warn',
        place: { tab: 'stats', shop: s.id },
      });
    }
  // A shop with nothing in stock: in play it's left out of 🛒 Shop… (it would open empty on stream).
  for (const s of game.shops ?? [])
    if (!shopSells(game, s)) out.push({ text: `Shop “${s.name}” sells nothing yet`, tab: 'stats', level: 'warn', place: { tab: 'stats', shop: s.id } });
  return out;
}

/** Whether a shop has anything to sell: an item of the game's in its stock. */
export const shopSells = (game: Game, shop: Shop): boolean => shop.stock.some((x) => (game.items ?? []).some((d) => d.id === x.item));

/** A price or a balance in a shop's currency ("🪙12", "$300"). */
export function formatPrice(game: Game, shop: Shop, n: number): string {
  const cur = shopCurrency(game, shop);
  return cur === 'score' ? formatPoints(n, game.settings.currencySymbol) : formatStat(cur, n);
}

/** What a player has to spend in a shop. */
export function balance(game: Game, session: Session, shop: Shop, playerId: string): number {
  const cur = shopCurrency(game, shop);
  return cur === 'score' ? score(session, playerId) : statNumber(game, session, playerId, cur);
}

/**
 * Pay (or, negative, get paid) in a shop's currency. Points go in the score log (`quiet`: its reason in one window, for
 * a 🔒 secret item).
 */
function pay(game: Game, session: Session, shop: Shop, playerId: string, amount: number, reason: string, quiet?: string): void {
  if (!amount) return;
  const cur = shopCurrency(game, shop);
  if (cur === 'score') {
    for (const e of applyScore(session, game, [playerId], -amount, reason, undefined, true)) if (quiet) e.quiet = quiet;
  }
  // Buying anyway may go below the field's minimum: stored as it is (where the field keeps it).
  else putStat(session, playerId, cur, statNumber(game, session, playerId, cur) - amount);
}

/**
 * A purchase: the currency (or points) goes down (below 0 only with `allowShort`), the item is added and the stock
 * goes down. Returns a line for the log (`quiet`: one window's, for a 🔒 secret item: "an item"), or an error message.
 */
export function buy(
  game: Game,
  session: Session,
  shop: Shop,
  playerId: string,
  itemId: string,
  { price, allowShort = false }: { price?: number; allowShort?: boolean } = {},
): { ok: true; text: string; quiet?: string } | { ok: false; error: string } {
  const cost = price ?? shopPrice(game, shop, itemId);
  const left = stockLeft(session, shop, itemId, game);
  if (left !== null && left <= 0) return { ok: false, error: 'Sold out' };
  const name = itemDef(game, itemId)?.name ?? 'an item';
  const hush = itemSeenBy(itemDef(game, itemId), PANEL_VIEWER, playerId) ? undefined : itemWords(game, itemId, 1, PANEL_VIEWER);
  if (cost) {
    const have = balance(game, session, shop, playerId);
    if (have < cost && !allowShort) return { ok: false, error: `Short by ${formatPrice(game, shop, cost - have)}` };
    pay(game, session, shop, playerId, cost, `Bought ${name} (${shop.name})`, hush && `Bought ${hush} (${shop.name})`);
  }
  giveItem(game, session, playerId, itemId, 1);
  if (left !== null) setStock(session, shop, itemId, left - 1);
  const who = session.players.find((p) => p.id === playerId)?.name ?? 'Someone';
  const said = (what: string) => `${who} bought ${what}${cost ? ` for ${formatPrice(game, shop, cost)}` : ''}`;
  return { ok: true, text: said(name), ...(hush ? { quiet: said(hush) } : {}) };
}

/**
 * What a shop pays for an item it buys back (null = it doesn't): not things made up mid-show, secret items or ones
 * with no price. (A shop rule, not a renderer: a 🔒 secret item, one the stage doesn't see, isn't bought back.)
 */
export function sellPrice(game: Game, shop: Shop, itemId: string | null): number | null {
  if (!shop.buysBack || !itemId) return null;
  const price = shopPrice(game, shop, itemId);
  if (!price || !itemSeenBy(itemDef(game, itemId), STAGE_VIEWER)) return null;
  return Math.floor(price * shop.buysBack.rate);
}

/** A player sells one of an inventory entry back to a shop: they get paid, the shop's stock goes up. */
export function sell(game: Game, session: Session, shop: Shop, playerId: string, entryId: string): { ok: true; text: string } | { ok: false; error: string } {
  const e = inventory(session, playerId).find((x) => x.id === entryId);
  if (!e) return { ok: false, error: 'They don’t have that any more' };
  const price = sellPrice(game, shop, e.item);
  if (price === null) return { ok: false, error: shop.buysBack ? `${shop.name} doesn’t buy ${entryName(game, e)}` : `${shop.name} doesn’t buy things back` };
  const who = session.players.find((p) => p.id === playerId)?.name ?? 'Someone';
  // Never past the currency's max (as a pile picked up, or Score → Gold): they keep the item.
  const cur = shopCurrency(game, shop);
  if (price && cur !== 'score' && price > statRoom(game, session, playerId, cur))
    return { ok: false, error: `${who} can’t carry ${formatPrice(game, shop, price)} more ${cur.name} (at most ${formatStat(cur, cur.max ?? 0)})` };
  // That very one (not another of the same item, which may be the one they wear).
  const list = inv(session, playerId);
  e.qty -= 1;
  if (e.qty <= 0) list.splice(list.indexOf(e), 1);
  if (price) pay(game, session, shop, playerId, -price, `Sold ${entryName(game, e)} (${shop.name})`);
  const left = stockLeft(session, shop, e.item!, game);
  if (left !== null && shop.stock.some((x) => x.item === e.item)) setStock(session, shop, e.item!, left + 1);
  return { ok: true, text: `${who} sold ${entryName(game, e)}${price ? ` for ${formatPrice(game, shop, price)}` : ''}` };
}

// ---------- Action log (undo for everything that isn't score) ----------

/** The parts of a session the action log can put back. */
const PARTS = ['stats', 'inventories', 'granted', 'worlds', 'boardgames', 'stock', 'stageItems', 'uncovered', 'looseEls'] as const;

/**
 * The game was edited and play goes on with the edits ("Resume with my edits"): the steps forget the boards, screens and
 * maps they kept, so an Undo doesn't put the game from before the edits back. (Scores, stats and positions stay.)
 */
export function forgetGameParts(session: Session): void {
  const strip = (json: string | undefined): string | undefined => {
    if (json === undefined) return json;
    try {
      const o = JSON.parse(json) as Record<string, unknown>;
      for (const k of Object.keys(o)) if (/^(board|screen|map|slide):/.test(k)) delete o[k];
      return JSON.stringify(o);
    } catch {
      return json;
    }
  };
  for (const e of [...(session.actionLog ?? []), ...(session.actionRedo ?? [])]) {
    e.before = strip(e.before) ?? e.before;
    if (e.after !== undefined) e.after = strip(e.after);
    // A clue closed before the edits isn't opened again as it was (its slides may have changed): only its tile comes back.
    delete e.closed;
  }
}

/**
 * The host's own choices a step can put back as they were: the picker, how a tie for first was settled, the players,
 * the tile changed last (the quick ↶ Reopen's), the answers wall on stage and 🤝 Make them normal clues.
 */
const HOST = [
  'currentPickerId',
  'coWinners',
  'rollOffWinner',
  'tieAmong',
  'tiebreakClue',
  'players',
  'removedPlayers',
  'lastClosed',
  'answerWall',
  'plainPartners',
] as const;

/** Every Final round's state (the one being played, and the ones put away), one per round. */
function finalStates(session: Session): FinalState[] {
  const all = [session.final, ...Object.values(session.finals ?? {}).map((s) => s.state)];
  return all.filter((f, i): f is FinalState => !!f?.roundId && all.findIndex((x) => x?.roundId === f.roundId) === i);
}

/**
 * What a step can change, part by part as JSON: the session's parts and the host's choices, and with `game` each map
 * and screen of the game being played (improvising changes those: a new screen, a new look, renaming an object on a
 * screen). Tiles go one by one, so a step only puts back the tiles it changed itself (closing a clue is a step of its
 * own: closeClue). A Final keeps who plays, the reveal order and the wagers (its results follow the score log).
 */
function capture(session: Session, game?: Game): Record<string, string> {
  const out: Record<string, string> = {};
  for (const k of PARTS) out[k] = JSON.stringify(session[k] ?? {});
  for (const k of HOST) out[k] = JSON.stringify(session[k] ?? null);
  for (const id in session.used) out[`used:${id}`] = 'true';
  for (const f of finalStates(session))
    out[`final:${f.roundId}`] = JSON.stringify({
      players: f.players,
      order: f.order,
      wagers: f.wagers,
      chosen: f.chosen ?? {},
      wagerFrom: f.wagerFrom ?? {},
      wagerBy: f.wagerBy ?? {},
    });
  // The Final being played: its step (each step on from the wagers is an undoable step, so Undo goes back one).
  if (session.phase === 'final' && session.final?.roundId) out[`step:${session.final.roundId}`] = JSON.stringify(session.finalStep ?? null);
  // 🎭 The deal on the table: whether Who was who is on stream (only that: dealing and sending aren't steps).
  if (session.deal) out[`deal:${session.deal.id}`] = JSON.stringify(!!session.deal.shown);
  // The open clue's Daily Double player and partner clue's pair (a player taken out loses their part: undoing it gives
  // it back). Only who: the wagers, the deal and the sends change outside any step.
  const c = session.phase === 'clue' ? session.currentClue : null;
  if (c && session.dd) out[`dd:${c.round}.${c.cat}.${c.row}`] = JSON.stringify(session.dd.playerId ?? null);
  // The open clue's round of passes from phones (when it began: the clue opening, or ↺ Reset buzzers). ↺ Reset buzzers is
  // a step: undoing it brings back the round of passes it ended (play puts the rest of the buzzers back with it).
  const rb = c ? session.remote?.buzz : null;
  if (c && rb && rb.clue === `${c.round}.${c.cat}.${c.row}`) out[`pass:${rb.clue}`] = JSON.stringify(rb.passAt ?? null);
  const pt = session.phase === 'clue' ? session.partner : null;
  if (pt)
    out[`pair:${pt.clue}`] = JSON.stringify({
      pickerId: pt.pickerId ?? null,
      partnerId: pt.partnerId ?? null,
      how: pt.how ?? null,
      member: pt.member ?? null,
      stage: pt.stage,
      pickerSide: pt.pickerSide ?? null,
      partnerSide: pt.partnerSide ?? null,
      sideOut: pt.sideOut ?? null,
    });
  for (const w of game?.worlds ?? [])
    for (const m of w.maps) {
      out[`map:${w.id}/${m.id}`] = JSON.stringify({ cols: m.cols, rows: m.rows });
      for (const s of m.screens) out[`screen:${w.id}/${m.id}/${s.id}`] = JSON.stringify(s);
    }
  // Board-game boards edited during play (✎ Edit board): their spaces and Start.
  for (const r of game?.rounds ?? []) if (r.mode === 'boardgame') out[`board:${r.id}`] = JSON.stringify({ spaces: r.spaces, start: r.start ?? null });
  // Slides (and boards' pictures) the host changed during play: each one's items.
  if (game) for (const k of session.liveSlides ?? []) out[`slide:${k}`] = JSON.stringify(slideHolder(game, k)?.get() ?? null);
  return out;
}

/** Some parts as one JSON object (null: the part isn't there, like a screen added later). */
const partsOf = (parts: Record<string, string>, keys: string[]) => `{${keys.map((k) => `${JSON.stringify(k)}:${parts[k] ?? 'null'}`).join(',')}}`;

/** What viewers are shown, switched outside any step (the map on screen, split view, a zone on screen): Undo and Redo leave it as it is. */
const SHOWN: Record<string, string[]> = { worlds: ['mapShown', 'split'], boardgames: ['zoneShown'] };

function restore(session: Session, json: string, game?: Game): void {
  const followed = Object.fromEntries(Object.entries(session.worlds ?? {}).map(([id, st]) => [id, st.active]));
  const partiesWere = Object.fromEntries(Object.entries(session.worlds ?? {}).map(([id, st]) => [id, st.parties.map((p) => p.id).join()]));
  // Older saves kept the whole score log here too: it's left alone (a step's own points are in its `score`).
  for (const [k, v] of Object.entries(JSON.parse(json))) {
    if ((PARTS as readonly string[]).includes(k)) {
      const part = (v ?? {}) as Record<string, Record<string, unknown>>;
      const now = session[k as (typeof PARTS)[number]] as Record<string, Record<string, unknown>> | undefined;
      // (A step only turns split view off by leaving one party: with one party now, the snapshot's split stands, so
      // undoing a Regroup puts split view back.)
      for (const f of SHOWN[k] ?? [])
        for (const id in part) if (now?.[id] && !(f === 'split' && ((now[id].parties as unknown[] | undefined)?.length ?? 0) < 2)) part[id][f] = now[id][f];
      Object.assign(session, { [k]: part });
    } else if ((HOST as readonly string[]).includes(k)) Object.assign(session, { [k]: v ?? undefined });
    else if (k.startsWith('used:')) putTile(session, k.slice(5), !!v);
    else if (k.startsWith('final:')) putFinal(session, k.slice(6), v as Pick<FinalState, 'players' | 'order' | 'wagers' | 'wagerFrom' | 'wagerBy'> | null);
    else if (k.startsWith('step:')) putStep(session, k.slice(5), v as Session['finalStep'] | null);
    else if (k.startsWith('deal:')) putDeal(session, k.slice(5), v === true);
    else if (k.startsWith('dd:')) putDd(session, k.slice(3), v as string | null);
    else if (k.startsWith('pass:')) putPass(session, k.slice(5), v as number | null);
    else if (k.startsWith('pair:')) putPair(session, k.slice(5), v as Pair | null);
    else if (k.startsWith('map:') || k.startsWith('screen:')) putBack(game, k, v as WorldMap | Screen | null);
    else if (k.startsWith('board:')) putBoard(game, k.slice(6), v as { spaces: BoardSpace[]; start: string | null } | null);
    else if (k.startsWith('slide:') && game && Array.isArray(v)) slideHolder(game, k.slice(6))?.set(v as SlideElement[]);
  }
  // Viewers keep following the party they were (switched outside any step) while it's still there, and with one party
  // left there's no split view.
  // A step that merged or split parties switched the follow itself: undoing (or redoing) it switches it back too.
  for (const [id, st] of Object.entries(session.worlds ?? {})) {
    const sameParties = st.parties.map((p) => p.id).join() === partiesWere[id];
    const ownsFollow = !sameParties && st.parties.some((p) => p.id === st.active);
    if (!ownsFollow && st.parties.some((p) => p.id === followed[id])) st.active = followed[id];
    if (st.parties.length < 2) st.split = false;
  }
  // Back at a Final's reveals, a player taken out or put back in another round leaves them or comes back to them (the
  // step, from another round, didn't touch the Final).
  if (session.phase === 'final' && session.finalStep === 'reveal' && session.final) revealsFollowRoster(session, session.final);
}

/** Mark a tile played again, or put it back on the board. */
function putTile(session: Session, clueId: string, used: boolean): void {
  if (used) session.used[clueId] = true;
  else {
    delete session.used[clueId];
    if (session.lastClosed === clueId) session.lastClosed = null;
  }
}

/** Put back who plays a Final, its reveal order and its wagers. The spotlight moves on if its player is out. */
function putFinal(session: Session, roundId: string, v: Pick<FinalState, 'players' | 'order' | 'wagers' | 'chosen' | 'wagerFrom' | 'wagerBy'> | null): void {
  if (!v) return;
  for (const f of [session.final, ...Object.values(session.finals ?? {}).map((s) => s.state)]) {
    if (f?.roundId !== roundId) continue;
    Object.assign(f, { players: v.players, order: v.order, wagers: v.wagers });
    // (Steps from before the host's ticks were kept have none; nor do those from before phones sent wagers.)
    if (v.chosen) f.chosen = Object.keys(v.chosen).length ? v.chosen : undefined;
    if (v.wagerFrom) f.wagerFrom = Object.keys(v.wagerFrom).length ? v.wagerFrom : undefined;
    if (v.wagerBy) f.wagerBy = Object.keys(v.wagerBy).length ? v.wagerBy : undefined;
    if (f.current && !f.order.includes(f.current)) f.current = f.order.find((id) => !f.results[id]);
  }
}

/** Put a Final's step back: the one being played at once, one put away for when it's played again. */
function putStep(session: Session, roundId: string, step: Session['finalStep'] | null): void {
  if (!step) return;
  if (session.phase === 'final' && session.final?.roundId === roundId) session.finalStep = step;
  else if (session.finals?.[roundId]) session.finals[roundId].step = step;
}

/** Who was who on stream again, or off it: only for the deal it was shown for (a new deal since starts hidden). */
function putDeal(session: Session, id: string, shown: boolean): void {
  const d = session.deal;
  if (d?.id !== id) return;
  if (shown && d.stage === 'sent') d.shown = true;
  else delete d.shown;
}

/** The Daily Double's player again: only while that clue is still the one open. */
function putDd(session: Session, ref: string, playerId: string | null): void {
  const c = session.phase === 'clue' ? session.currentClue : null;
  if (!session.dd || !c || `${c.round}.${c.cat}.${c.row}` !== ref) return;
  if (playerId) session.dd.playerId = playerId;
  else delete session.dd.playerId;
}

/** The open clue's round of passes again (see capture): only while that clue is still the one open. */
function putPass(session: Session, clue: string, passAt: number | null): void {
  const b = session.phase === 'clue' ? session.remote?.buzz : null;
  if (!b || b.clue !== clue) return;
  if (passAt === null) delete b.passAt;
  else b.passAt = passAt;
}

type Pair = {
  pickerId: string | null;
  partnerId: string | null;
  how: PartnerState['how'] | null;
  member: PartnerState['member'] | null;
  stage: PartnerState['stage'];
  /** (Left out in steps from before sides: as none.) */
  pickerSide?: string[] | null;
  partnerSide?: string[] | null;
  sideOut?: string[] | null;
};
/** A partner clue's picker, partner and stage again: only while that clue is still the one open. */
function putPair(session: Session, clue: string, v: Pair | null): void {
  const pt = session.phase === 'clue' ? session.partner : null;
  if (!v || pt?.clue !== clue) return;
  for (const k of ['pickerId', 'partnerId', 'how', 'member', 'pickerSide', 'partnerSide', 'sideOut'] as const) {
    if (v[k]) Object.assign(pt, { [k]: v[k] });
    else delete pt[k];
  }
  pt.stage = v.stage;
}

/** Put a map's size or a screen back into the game being played (a screen that wasn't there is taken out). */
function putBack(game: Game | undefined, key: string, v: Pick<WorldMap, 'cols' | 'rows'> | Screen | null): void {
  const [worldId, mapId, screenId] = key.slice(key.indexOf(':') + 1).split('/');
  const map = game?.worlds?.find((w) => w.id === worldId)?.maps.find((m) => m.id === mapId);
  if (!map) return;
  if (!screenId) return void Object.assign(map, v);
  const i = map.screens.findIndex((s) => s.id === screenId);
  if (v && i >= 0) map.screens[i] = v as Screen;
  else if (v) map.screens.push(v as Screen);
  else if (i >= 0) map.screens.splice(i, 1);
}

/** A board-game board as it was (its spaces and Start). */
function putBoard(game: Game | undefined, roundId: string, v: { spaces: BoardSpace[]; start: string | null } | null): void {
  const r = game?.rounds.find((x) => x.id === roundId);
  if (!v || r?.mode !== 'boardgame') return;
  r.spaces = v.spaces;
  r.start = v.start ?? undefined;
}

/** Only the newest steps keep their snapshots (a long show must not grow without bound). */
const LOG_LIMIT = 300;

/** Steps under way: a step inside a step (an item's "Use" running its actions) is part of the outer one. */
let depth = 0;

/**
 * Run `change` as one undoable step called `text`. Pass the game being played when the step changes its screens
 * (improvising), so the undo puts them back too.
 */
export function logged(session: Session, text: string, change: () => void, game?: Game, quiet?: string): void {
  if (depth) return change();
  const done = startStep(session, game);
  depth++;
  try {
    change();
  } finally {
    depth--;
  }
  done(text, quiet);
}

/** What a step says: in a single window (`hide`), its quiet text (a secret space not revealed yet as “? (secret)”). */
export const stepText = (a: Pick<ActionEvent, 'text' | 'quiet'>, hide: boolean): string => (hide && a.quiet) || a.text;

/** The `before` of each step under way, by session (see startStep). */
const openSteps = new WeakMap<Session, Set<Record<string, string>>>();

/**
 * Start a step that takes a while (the live screen editor): everything changed until `done(text)` is one undoable
 * step. Nothing is logged if nothing changed. Only the parts that changed are kept. `quiet`: its text for a single
 * window, when that differs (see ActionEvent).
 */
export function startStep(session: Session, game?: Game): (text: string, quiet?: string) => void {
  const before = capture(session, game);
  // (By id, not by place: a step redone meanwhile puts its points back where their time puts them, not at the end.)
  const scored = new Set(session.scoreLog.map((e) => e.id));
  const open = openSteps.get(session) ?? openSteps.set(session, new Set()).get(session)!;
  open.add(before);
  return (text, quiet) => {
    open.delete(before);
    const now = capture(session, game);
    const keys = [...new Set([...Object.keys(before), ...Object.keys(now)])].filter((k) => before[k] !== now[k]);
    // (Items held and the 🎁 items questions gave go back together: syncGains then still knows what it gave.)
    if (keys.includes('inventories') && !keys.includes('granted')) keys.push('granted');
    // Steps still under way (the Players dialog's, the live screen editor's) start from this one's result for what it
    // changed: undoing one of them later never takes this one back with it (a phone wager that came in meanwhile).
    for (const b of open) for (const k of keys) b[k] = now[k];
    // Points spent or earned inside the step (a purchase in a shop that charges points) undo with it. Not those of
    // another step (one redone meanwhile, or taken inside this one): that step's Undo takes them.
    const folded = inSteps(session);
    const score = session.scoreLog.filter((e) => !scored.has(e.id) && !folded.has(e.id)).map((e) => ({ ...e }));
    if (!keys.length && !score.length) return;
    session.actionLog ??= [];
    session.actionLog.push({
      id: newId(),
      ts: Date.now(),
      text,
      ...(quiet && quiet !== text ? { quiet } : {}),
      round: session.currentRound,
      before: partsOf(before, keys),
      ...(score.length ? { score } : {}),
    });
    if (session.actionLog.length > LOG_LIMIT) session.actionLog.splice(0, session.actionLog.length - LOG_LIMIT);
    session.actionRedo = [];
  };
}

/**
 * A step only play can put back, called `text`: play keeps what to put back by the step's id (the countdown stopped once
 * everyone passed, say). `part` names it; its Undo and Redo change nothing else here. Returns the step's id.
 */
export function playStep(session: Session, text: string, part: string): string {
  const id = newId();
  session.actionLog ??= [];
  session.actionLog.push({ id, ts: Date.now(), text, round: session.currentRound, before: JSON.stringify({ [part]: null }) });
  if (session.actionLog.length > LOG_LIMIT) session.actionLog.splice(0, session.actionLog.length - LOG_LIMIT);
  session.actionRedo = [];
  return id;
}

/** The newest step (with `round`: only if it was taken in that round, as "Last:" shows it). */
export function lastAction(session: Session, round?: number): ActionEvent | undefined {
  const e = session.actionLog?.at(-1);
  return round === undefined || e?.round === round ? e : undefined;
}

// ---------- Closing a clue as a step (Ctrl+Z opens it again as it was) ----------

const copy = <T>(v: T): T => (v === undefined ? v : JSON.parse(JSON.stringify(v)));

/** The open clue as it is now (null off a clue). */
export function clueState(session: Session, game: Game): OpenClue | null {
  const ref = session.phase === 'clue' ? session.currentClue : null;
  const clue = ref && getClue(game, ref)?.clue;
  if (!ref || !clue) return null;
  const key = `${ref.round}.${ref.cat}.${ref.row}`;
  const buzz = session.remote?.buzz?.clue === key ? session.remote.buzz : undefined;
  return copy({
    ref: { ...ref },
    clueId: clue.id,
    ...(session.slide !== undefined ? { slide: session.slide } : {}),
    revealed: session.revealed,
    dd: session.dd ?? null,
    partner: session.partner ?? null,
    ...(session.tilePicker !== undefined ? { tilePicker: session.tilePicker } : {}),
    ...(session.clueAt !== undefined ? { clueAt: session.clueAt } : {}),
    ...(buzz ? { buzz } : {}),
  });
}

/**
 * The clue `c` can open again as it was: the board of its round is up (no intro, no other clue open). Never over
 * another clue: an Undo reaching back to an older close only puts its tile back then.
 */
const canOpen = (session: Session, c: OpenClue): boolean => session.phase === 'board' && !session.intro && session.currentRound === c.ref.round;

/** Open clue `c` again as it was (its tile's marks, a Daily Double's wager, the partner clue, the phone buzzers). */
function openAgain(session: Session, c: OpenClue): void {
  const v = copy(c);
  session.currentClue = v.ref;
  session.phase = 'clue';
  if (v.slide !== undefined) session.slide = v.slide;
  else delete session.slide;
  session.revealed = v.revealed;
  session.dd = v.dd;
  session.partner = v.partner;
  if (v.tilePicker !== undefined) session.tilePicker = v.tilePicker;
  else delete session.tilePicker;
  if (v.clueAt !== undefined) session.clueAt = v.clueAt;
  else delete session.clueAt;
  // (Play's buzzers pick these up as after a reload: who's answering, who already missed it.)
  if (session.remote && v.buzz) session.remote.buzz = v.buzz;
}

/** Close clue `c` again if it's the one open (its tile follows the step's own parts). Returns it as it is now. */
function shutAgain(session: Session, game: Game | undefined, c: OpenClue): OpenClue {
  const now = game ? clueState(session, game) : null;
  if (!game || !now || now.clueId !== c.clueId) return c;
  backToBoard(session, game, { markUsed: false });
  return now;
}

/**
 * ▦ Done ▶ board as a step: the open clue closes and its tile is used up (backToBoard), and Ctrl+Z opens it again just
 * as it was, so judging it again never stacks points on its first play. Returns the clue's id (null: nothing was open).
 */
export function closeClue(session: Session, game: Game): string | null {
  const c = clueState(session, game);
  if (!c) return backToBoard(session, game);
  let closed: string | null = null;
  const last = session.actionLog?.at(-1);
  // Who picks next, as the round's policy has it (picker.ts): in seat order the next seat, alternately the scorer, else
  // the seat after whoever picked it. (Before the close, which forgets who picked the tile.)
  const anyRight = Object.values(clueMarks(session, c.clueId, c.clueAt ?? 0)).some((m) => m.right);
  const next = pickerAfterClose(game, session, anyRight);
  logged(
    session,
    `${clueName(game, c.ref)} closed`,
    () => {
      closed = backToBoard(session, game);
      if (next !== undefined) session.currentPickerId = next;
    },
    game,
  );
  const a = session.actionLog?.at(-1);
  if (a && a !== last) a.closed = c;
  return closed;
}

/**
 * The clue ↶ Reopen can open again as it was: tile `clueId` closed by a step still in the action log, with no other
 * tile opened since, the tile not put back on the board or marked as played since, and the board of its round up. Null
 * otherwise (↶ Reopen puts the tile back on the board then).
 */
export function closedClue(session: Session, clueId: string): { step: ActionEvent; clue: OpenClue } | null {
  if (!session.used[clueId]) return null;
  const log = session.actionLog ?? [];
  let i = log.length - 1;
  while (i >= 0 && log[i].closed?.clueId !== clueId && log[i].opened?.clueId !== clueId) i--;
  const step = log[i];
  const c = step?.closed;
  if (!step || !c || c.clueAt === undefined || c.clueAt !== session.openedAt || !canOpen(session, c)) return null;
  // (A later step that put the tile back or marked it as played moved on from that play.)
  if (log.slice(i + 1).some((a) => `used:${clueId}` in JSON.parse(a.before))) return null;
  return { step, clue: c };
}

/** ↶ Reopen as a step: clue `clueId` opens again as it was (see closedClue). Returns whether it did. */
export function reopenClue(session: Session, game: Game, clueId: string): boolean {
  const found = closedClue(session, clueId);
  if (!found) return false;
  const c = found.clue;
  const last = session.actionLog?.at(-1);
  logged(
    session,
    `${clueName(game, c.ref)} opened again`,
    () => {
      delete session.used[clueId];
      if (session.lastClosed === clueId) session.lastClosed = null;
      openAgain(session, c);
    },
    game,
  );
  const a = session.actionLog?.at(-1);
  if (a && a !== last) a.opened = copy(c);
  return session.phase === 'clue';
}

/** Undo the newest step. Pass the game being played, so screens changed while improvising are put back too. */
export function undoAction(session: Session, game?: Game): ActionEvent | null {
  const e = session.actionLog?.pop();
  if (!e) return null;
  const after = partsOf(capture(session, game), Object.keys(JSON.parse(e.before)));
  // A clue it closed opens again as it was, one it opened again closes (before its parts: a Daily Double's player only
  // goes back onto its clue while that's open).
  if (e.opened) e.opened = shutAgain(session, game, e.opened);
  if (e.closed && canOpen(session, e.closed)) openAgain(session, e.closed);
  restore(session, e.before, game);
  // Its points come off the score log (as they are now, for a redo).
  const ids = new Set(e.score?.map((x) => x.id));
  const score = session.scoreLog.filter((x) => ids.has(x.id)).map((x) => ({ ...x }));
  if (ids.size) {
    session.scoreLog = session.scoreLog.filter((x) => !ids.has(x.id));
    session.redoStack = session.redoStack.filter((id) => !ids.has(id));
    // A change that replaced an earlier one (a Final verdict given again) brings that one back.
    for (const x of score) if (x.replaces) for (const y of session.scoreLog) if (y.id === x.replaces) y.undone = false;
  }
  session.actionRedo ??= [];
  session.actionRedo.push({ ...e, after, score: score.length ? score : undefined });
  return e;
}

export function redoAction(session: Session, game?: Game): ActionEvent | null {
  const e = session.actionRedo?.pop();
  if (!e?.after) return null;
  const before = partsOf(capture(session, game), Object.keys(JSON.parse(e.after)));
  if (e.closed) e.closed = shutAgain(session, game, e.closed);
  if (e.opened && canOpen(session, e.opened)) openAgain(session, e.opened);
  restore(session, e.after, game);
  if (e.score?.length) {
    // (What they replaced stops counting again.)
    for (const x of e.score) if (x.replaces) for (const y of session.scoreLog) if (y.id === x.replaces) y.undone = true;
    // Each back where its time puts it (where the Undo took it from), not at the end: Ctrl+Z then still takes back the
    // newest change first, a score given after the step before the step itself.
    for (const x of e.score) {
      let at = session.scoreLog.length;
      while (at > 0 && session.scoreLog[at - 1].ts > x.ts) at--;
      session.scoreLog.splice(at, 0, { ...x });
    }
  }
  session.actionLog ??= [];
  session.actionLog.push({ ...e, before, after: undefined });
  return e;
}

/** What one Undo in play (Ctrl+Z: a score change or a step, whichever came last) took back, by its step id. */
export interface Undone {
  log: 'score' | 'action';
  id: string;
}

/**
 * Which log the next Redo in play takes from, going back the way the Undos went (`undone`, newest last): it's taken
 * off `undone`, with any newer ones that can't be redone any more (a new change since, the score log's own Undo or
 * Restore). With nothing to go by (after a reload), the action log goes first.
 */
export function redoFrom(session: Session, undone: Undone[]): 'score' | 'action' | undefined {
  return redoLog(session.scoreLog, session.redoStack, session.actionRedo ?? [], undone);
}

/** redoFrom over the stacks given (redoOrder goes through copies of them). */
function redoLog(
  scoreLog: readonly ScoreEvent[],
  redoStack: readonly string[],
  actionRedo: readonly { id: string }[],
  undone: Undone[],
): 'score' | 'action' | undefined {
  const top = scoreLog.find((x) => x.id === redoStack.at(-1));
  for (let u = undone.pop(); u; u = undone.pop()) {
    if (u.log === 'action' ? actionRedo.at(-1)?.id === u.id : !!top && stepOf(top) === u.id) return u.log;
  }
  return actionRedo.length ? 'action' : redoStack.length ? 'score' : undefined;
}

/**
 * Every Redo there is, in the order pressing Ctrl+Y again and again would bring them back (the next one first): redoFrom
 * and the score log's redo gone through on copies, so nothing it reads changes. (A score step undone, restored in 📜 Log
 * and undone again is the next Redo, whatever its time.)
 */
export function redoOrder(session: Session, undone: readonly Undone[]): UndoStep[] {
  const u = [...undone];
  const stack = [...session.redoStack];
  const actions = [...(session.actionRedo ?? [])];
  const out: UndoStep[] = [];
  while (stack.length || actions.length) {
    if (redoLog(session.scoreLog, stack, actions, u) === 'action') {
      const a = actions.pop()!;
      out.push({ log: 'action', id: a.id, ts: a.ts });
      continue;
    }
    // As redo() goes: the ids on top, until one from another step.
    let first: ScoreEvent | undefined;
    while (stack.length) {
      const e = session.scoreLog.find((x) => x.id === stack.at(-1));
      if (e && first && stepOf(e) !== stepOf(first)) break;
      stack.pop();
      if (e && !first) first = e;
    }
    if (first && !out.some((x) => x.log === 'score' && x.id === stepOf(first!))) out.push({ log: 'score', id: stepOf(first), ts: first.ts });
  }
  return out;
}

/** What going on from each of the Final's steps is called in the history (the steps that are undoable). */
const FINAL_STEPS: Partial<Record<NonNullable<Session['finalStep']>, string>> = {
  wagers: 'Wagers locked, question shown',
  question: 'Final answer shown',
  // (Players' or teams' reveals: the same words for both.)
  answer: 'Reveals started',
};

/**
 * The Final's next step. Going on from the wagers to the question, the question to the answer and the answer to the
 * reveals are undoable steps: each Ctrl+Z goes back one (to the wagers as they were, not into them, so a wager is never
 * lost once the question is up).
 */
export function finalNextStep(session: Session, game: Game): void {
  // Nobody plays: the wager screen goes straight on to the next round (not a step, like any round change).
  const skip = session.finalStep === 'wagers' && !session.final?.players.length;
  const text = session.phase === 'final' && session.finalStep && !skip ? FINAL_STEPS[session.finalStep] : undefined;
  if (text) logged(session, text, () => finalNext(session, game));
  else finalNext(session, game);
}

/** Show or hide the answer (R): in a Final, as a step (Ctrl+Z hides or shows it again). */
export function revealStep(session: Session): void {
  if (session.phase !== 'final') return toggleReveal(session);
  logged(session, answerShowing(session) ? 'Final answer hidden' : 'Final answer shown', () => toggleReveal(session));
}

/**
 * 🎭 Who was who: the deal's players and their parts on stream, or off it again, as a step (Ctrl+Z takes it back). Only
 * the host's press shows it, and only for a deal that was sent.
 */
export function whoWasWhoStep(session: Session, show: boolean): boolean {
  const d = session.deal;
  if (!d || d.stage !== 'sent' || !!d.shown === show) return false;
  logged(session, show ? `Who was who shown (${d.name})` : `Who was who hidden (${d.name})`, () => {
    if (show) d.shown = true;
    else delete d.shown;
  });
  return true;
}

/** Make a player the one who picks the next clue (undefined: nobody), as a step. `how` goes after it: " (roll-off)". */
export function setPicker(session: Session, playerId: string | undefined, how = ''): void {
  if (session.currentPickerId === playerId) return;
  const who = session.players.find((p) => p.id === playerId)?.name;
  logged(session, who ? `${who} picks next${how}` : 'No picker', () => (session.currentPickerId = playerId));
}

/** ⏭ Next picker (Shift+P): the seat after the picker picks (the last wraps round; nobody yet: the first), as a step. */
export function nextPicker(session: Session): void {
  const next = nextInTurn(turnOrderOf(session), session.currentPickerId);
  if (next) setPicker(session, next);
}

// ---------- Worn items ----------

/** Where each slot's items go on the avatar by default (avatar sizes from its center). */
export const SLOT_PLACE: Record<Wearable['slot'], { x: number; y: number; w: number }> = {
  head: { x: 0, y: -0.52, w: 0.7 },
  hand: { x: 0.55, y: 0.2, w: 0.45 },
  body: { x: 0, y: 0.38, w: 0.8 },
  badge: { x: 0.42, y: -0.38, w: 0.3 },
};

/** A worn item's placement, with the slot's defaults filled in. */
export function wornPlace(w: Wearable): { x: number; y: number; w: number; rotate: number; behind: boolean } {
  const d = SLOT_PLACE[w.slot];
  return { x: w.x ?? d.x, y: w.y ?? d.y, w: w.w ?? d.w, rotate: w.rotate ?? 0, behind: !!w.behind };
}

/**
 * The worn items a player has equipped (their catalog entries) that `viewer` sees: on the stage (by default), not a
 * 🔒 secret one, which would show on stream on the avatar.
 */
export function wornItems(game: Game, session: Session, playerId: string, viewer: Viewer = STAGE_VIEWER): ItemDef[] {
  return (
    inventory(session, playerId)
      .filter((e) => e.equipped)
      .map((e) => itemDef(game, e.item))
      .filter((d): d is ItemDef => !!d?.wearable && itemSeenBy(d, viewer, playerId))
      // Two copies of one item worn show once: AvatarToken keys its gear by item id, and a repeated key would throw and stop every update.
      .filter((d, i, all) => all.findIndex((x) => x.id === d.id) === i)
  );
}
