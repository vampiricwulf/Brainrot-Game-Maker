// Who sees what (Forge Phase 1, forge §3.10): the one place that reads a stat's `audience` and an item's `secret`.
// Every stage, panel and phone renderer asks here (statSeenBy, itemSeenBy, shownStats, shownItems) and says hidden things
// in the same masked words ("an item", "N items", "🔒 Item N", "•••", "a counter changed"). Built from today's fields
// only: a stat's audience (the strip, the player sheet, host only) and an item's secret. Pure: visibility.test.ts.
import { GAME_OWNER, type Game, type Id, type InventoryEntry, type ItemDef, type StatField } from './model';

/**
 * Who is looking: the host's own window (with an audience window, viewers never see it), the host panel in one window
 * (it is on stream: viewers see it), the stage, or one player's (or team's) phone.
 */
export type Viewer = { kind: 'host' } | { kind: 'panel' } | { kind: 'stage' } | { kind: 'seat'; id: Id };

export const HOST_VIEWER: Viewer = { kind: 'host' };
export const PANEL_VIEWER: Viewer = { kind: 'panel' };
export const STAGE_VIEWER: Viewer = { kind: 'stage' };

/** The host panel's viewer: on stream in one window (no audience window), else the host's alone. */
export const panelViewer = (oneWindow: boolean): Viewer => (oneWindow ? PANEL_VIEWER : HOST_VIEWER);

/** Who may see a thing: everyone, only whoever owns it (and the host), or only the host. */
export interface Visibility {
  who: 'everyone' | 'owner' | 'host';
}

/**
 * Whether `viewer` sees a thing with visibility `vis` owned by `owners` (players' or teams' ids: a team is one seat).
 * The host sees everything; an owner-only thing with no owners (a game or opponent counter) is the host's alone.
 */
export function viewFor(vis: Visibility, viewer: Viewer, owners: readonly Id[]): boolean {
  if (viewer.kind === 'host' || vis.who === 'everyone') return true;
  return vis.who === 'owner' && viewer.kind === 'seat' && owners.includes(viewer.id);
}

/** Whose a stat's value is: the player's (or team's) own, or nobody's for a game or opponent counter. */
export const statOwners = (f: Pick<StatField, 'owner'>, playerId?: Id): Id[] => (f.owner || !playerId || playerId === GAME_OWNER ? [] : [playerId]);

/** A stat's visibility: shown on the strip or the sheet is everyone's; anything else (host only, or not known) the host's. */
export function statVisibility(f: Pick<StatField, 'audience'>): Visibility {
  return { who: f.audience === 'hud' || f.audience === 'sheet' ? 'everyone' : 'host' };
}

/** An item's visibility: a 🔒 secret one (anything there but false) is the host's; one made up mid-show everyone's. */
export function itemVisibility(def: Pick<ItemDef, 'secret'> | undefined): Visibility {
  return { who: def && def.secret !== undefined && def.secret !== false ? 'host' : 'everyone' };
}

/** Whether `viewer` sees stat `f` (player `playerId`'s, for a player's own). */
export const statSeenBy = (f: Pick<StatField, 'audience' | 'owner'>, viewer: Viewer, playerId?: Id): boolean =>
  viewFor(statVisibility(f), viewer, statOwners(f, playerId));

/** Whether `viewer` sees item `def` (`undefined`: one made up mid-show), held by `holder`. */
export const itemSeenBy = (def: Pick<ItemDef, 'secret'> | undefined, viewer: Viewer, holder?: Id): boolean =>
  viewFor(itemVisibility(def), viewer, holder ? [holder] : []);

/** Where a stat shows for viewers: the stats strip, only the player sheet, or nowhere (host only, or not known). */
export function statWhere(f: Pick<StatField, 'audience'>): StatField['audience'] {
  return f.audience === 'hud' || f.audience === 'sheet' ? f.audience : 'hidden';
}

/**
 * The players' own stats `viewer` sees: on the stats strip ('hud'), or on a player's sheet or card ('sheet': the strip's
 * too, and for the host the host-only ones). Never a game or opponent counter (one value, not a player's).
 */
export function shownStats(game: Game, viewer: Viewer, where: 'hud' | 'sheet', playerId?: Id): StatField[] {
  return (game.statFields ?? []).filter((f) => !f.owner && (where === 'sheet' || statWhere(f) === 'hud') && statSeenBy(f, viewer, playerId));
}

const defOf = (game: Game, item: Id | null | undefined): ItemDef | undefined => (item ? game.items?.find((d) => d.id === item) : undefined);

/** The inventory entries `viewer` sees of what `holder` carries. */
export function shownItems(game: Game, entries: readonly InventoryEntry[], viewer: Viewer, holder?: Id): InventoryEntry[] {
  return entries.filter((e) => itemSeenBy(defOf(game, e.item), viewer, holder));
}

/** What a value nobody may see here shows instead. */
export const MASK = '•••';

/**
 * `qty` of an item as `viewer` may hear it: "Potion", "2 Potion", or one it doesn't see as "an item" / "2 items", never
 * by name. `name`: a made-up item's.
 */
export function itemWords(game: Game, item: Id | null | undefined, qty: number, viewer: Viewer, name?: string, holder?: Id): string {
  const def = defOf(game, item);
  const n = Math.max(1, Math.round(qty) || 1);
  if (!itemSeenBy(def, viewer, holder)) return n > 1 ? `${n} items` : 'an item';
  const what = def?.name ?? name ?? 'Mystery item';
  return n > 1 ? `${n} ${what}` : what;
}

/** Inventory entries with what `viewer` may read for each: its name, or "🔒 an item" / "🔒 3 items" (`masked`). */
export function maskedItems(
  game: Game,
  entries: readonly InventoryEntry[],
  viewer: Viewer,
  holder?: Id,
): { entry: InventoryEntry; label: string; masked: boolean }[] {
  return entries.map((entry) => {
    const masked = !itemSeenBy(defOf(game, entry.item), viewer, holder);
    return {
      entry,
      label: masked
        ? `🔒 ${itemWords(game, entry.item, entry.qty, viewer, entry.name, holder)}`
        : (defOf(game, entry.item)?.name ?? entry.name ?? 'Mystery item'),
      masked,
    };
  });
}

/**
 * A game's item as a list offering it reads to `viewer`: its name, or "🔒 Item 2" for one it doesn't see (numbered
 * among the game's items it doesn't see, so the host can still tell them apart).
 */
export function maskedItemLabel(game: Game, def: ItemDef, viewer: Viewer): string {
  if (itemSeenBy(def, viewer)) return def.name;
  const unseen = (game.items ?? []).filter((d) => !itemSeenBy(d, viewer));
  return `🔒 Item ${unseen.indexOf(def) + 1 || unseen.length + 1}`;
}

/**
 * A stat as a list or card names it to `viewer`: its name (`name`: a counter's, "The Boss: HP"), or "🔒 Counter 2" for a
 * host-only one it doesn't see (numbered among `fields`' host-only ones, so the host can still tell them apart).
 */
export function maskedStatLabel(fields: readonly StatField[], f: StatField, viewer: Viewer, name: string = f.name): string {
  if (statSeenBy(f, viewer)) return name;
  const unseen = fields.filter((x) => !statSeenBy(x, viewer));
  return `🔒 Counter ${unseen.indexOf(f) + 1 || unseen.length + 1}`;
}

/** A stat's value as `viewer` may read it (`text`: as formatStat writes it), or "•••". */
export const statText = (f: Pick<StatField, 'audience' | 'owner'>, text: string, viewer: Viewer, playerId?: Id): string =>
  statSeenBy(f, viewer, playerId) ? text : MASK;

/**
 * A change to a stat as `viewer` may hear it: "Pot +100", "Ann: HP −1", "Ann: Class = Bard"; one it doesn't see,
 * "a counter changed" (no name, no number). `change`: "+100", "= 5"; `who`: the player's name, for a player's own.
 */
export function statWords(f: Pick<StatField, 'name' | 'audience' | 'owner'>, change: string, viewer: Viewer, who?: string, playerId?: Id): string {
  const by = who ? `${who}: ` : '';
  return statSeenBy(f, viewer, playerId) ? `${by}${f.name} ${change}` : `${by}a counter changed`;
}

// ---------- Setters (the editor's "Who sees it") ----------

/** Set where a stat shows. A host-only one leaves the score plates (they're on stream). */
export function setStatWhere(f: StatField, where: StatField['audience']): void {
  f.audience = where;
  if (where === 'hidden') delete f.onPlates;
}

/**
 * A number's or Yes/no stat's one "Shows" choice in the editor, made of its `audience` and `onPlates`: on the score
 * plates and the stats strip ('plates'), on the plates but not the strip ('plates-sheet'), on the strip ('hud'), only on
 * the player sheet ('sheet'), or 🔒 host only ('hidden'). A game's or an opponent's counter (one value, no strip or
 * sheet of its own) has three: a plate of its own ('plates'), everyone sees it ('hud'), host only ('hidden').
 */
export type StatShows = 'plates' | 'plates-sheet' | 'hud' | 'sheet' | 'hidden';

/** The "Shows" choice a stat's fields make (every saved state is one of them: a host-only one is never on the plates). */
export function statShows(f: Pick<StatField, 'audience' | 'onPlates' | 'owner'>): StatShows {
  const where = statWhere(f);
  if (where === 'hidden') return 'hidden';
  // (A game's or an opponent's counter left on "Only on the player sheet" by an older copy: everyone sees it.)
  if (f.owner) return f.onPlates ? 'plates' : 'hud';
  if (f.onPlates) return where === 'hud' ? 'plates' : 'plates-sheet';
  return where;
}

/**
 * Set a stat's "Shows" choice: its `audience` and `onPlates` together (one step). A game's or an opponent's counter
 * keeps an audience viewers see as it was ('sheet' from an older copy stays), so only what was picked changes.
 */
export function setStatShows(f: StatField, shows: StatShows): void {
  if (shows === 'hidden') return setStatWhere(f, 'hidden');
  const audience: StatField['audience'] = f.owner && statWhere(f) !== 'hidden' ? f.audience : shows === 'sheet' || shows === 'plates-sheet' ? 'sheet' : 'hud';
  setStatWhere(f, audience);
  if ((shows === 'plates' || shows === 'plates-sheet') && (f.type === 'number' || f.type === 'checkbox')) f.onPlates = true;
  else delete f.onPlates;
}

/** Set who sees an item: everyone, or 🔒 the host only. */
export function setItemSeenBy(def: ItemDef, who: 'everyone' | 'host'): void {
  if (who === 'host') def.secret = true;
  else delete def.secret;
}
