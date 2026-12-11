// Hidden until you show it (consolidation spec, area C): a slide item under its cover, an RPG object made hidden, a
// board space made secret, an RPG map screen's place on the viewers' map, a board game's How to win, a tile's value. Each
// is one flag where it's placed (authored in the editor: `cover`, `secret`, a map's visibility, How to win's "Show it on
// the board", a tile's `hideValue`), plus one record of what the host showed or hid during this show
// (Session.reveals). Every reader asks here (the guard,
// hidden.guard.test.ts, fails on any other read of the old stores), so who sees what is decided in one place.
import type { BoardGameRound, BoardSpace, Clue, Id, RevealKey, Reveals, ScoreEvent, Screen, Session, Slide, SlideElement, WorldMap } from './model';
import { logged } from './toolset';

/** A thing viewers can be kept from seeing: a slide or stage item, an RPG object (by its world), a board space (by its round). */
export type Hideable =
  | { kind: 'item'; el: Pick<SlideElement, 'id' | 'cover'> }
  /** `added`: put on its screen by the host during the show (they made it in front of viewers: one window names it). */
  | { kind: 'object'; world: Id; el: SlideElement; added?: boolean }
  | { kind: 'space'; round: Id; space: Pick<BoardSpace, 'id' | 'secret' | 'hiddenLook'> }
  /**
   * An RPG map screen's place on the viewers' map (never the stage: viewers always see the party's screen), by its
   * world. `visited`: the party has stood on it (WorldState.knowledge, read in rpg.ts).
   */
  | { kind: 'screen'; world: Id; map: Pick<WorldMap, 'visibility'>; screen: Pick<Screen, 'id'>; visited: boolean }
  /**
   * A board-game round's How to win (on the board's top labels row; never in the 🙈 Hidden here row): it starts shown
   * when "Show it on the board" is ticked (MERGES-3-SPEC §W.3).
   */
  | { kind: 'win'; round: Pick<BoardGameRound, 'id' | 'winPublic'> }
  /**
   * A tile's value, by its round (never in the 🙈 Hidden here row: it has 👁 Show value of its own). Points on the tile show
   * it too, which the record doesn't know: ask valueHidden.
   */
  | { kind: 'value'; round: Id; clue: Pick<Clue, 'id' | 'hideValue'> };

/** How a hidden thing looks to viewers: a numbered card, blurred, not there at all, or a "?" (a board space, a tile's value). */
export type HiddenLook = 'card' | 'blur' | 'gone' | 'tile';

/** Objects viewers never see, whatever the host does: hotspots, arrival points and no-go areas. */
export function neverShown(el: SlideElement): boolean {
  return (el.kind === 'shape' && !!el.hotspot) || el.role?.class === 'spawn' || el.role?.class === 'blocker';
}

/** Its key in the record: items by their own id, objects by world, spaces and tiles' values by round, How to win by its round (`/rule`). */
export function revealKey(h: Hideable): RevealKey {
  if (h.kind === 'item') return `item:${h.el.id}`;
  if (h.kind === 'object') return `object:${h.world}/${h.el.id}`;
  if (h.kind === 'screen') return `screen:${h.world}/${h.screen.id}`;
  if (h.kind === 'win') return `win:${h.round.id}/rule`;
  if (h.kind === 'value') return `value:${h.round}/${h.clue.id}`;
  return `space:${h.round}/${h.space.id}`;
}

/** Hidden as it was made (in the editor, or put there by the host hidden): before the host shows or hides it. */
export function startsHidden(h: Hideable): boolean {
  if (h.kind === 'item') return !!h.el.cover;
  if (h.kind === 'object') return !!h.el.secret && !neverShown(h.el);
  if (h.kind === 'screen') return h.map.visibility !== 'full';
  if (h.kind === 'win') return !h.round.winPublic;
  if (h.kind === 'value') return !!h.clue.hideValue;
  return !!h.space.secret;
}

/** Hidden from viewers now, by the record `reveals` (Session.reveals). What viewers never see always is. */
export function hiddenIn(reveals: Reveals | undefined, h: Hideable): boolean {
  if (h.kind === 'object' && neverShown(h.el)) return true;
  // (A slide item with no cover has no hidden look: it's never hidden, whatever the record says.)
  if (h.kind === 'item' && !h.el.cover) return false;
  // (Nor a tile's value not ticked 🙈 Hidden in play.)
  if (h.kind === 'value' && !h.clue.hideValue) return false;
  // (A map hidden from viewers never shows. With no entry, a screen the party has stood on is on their map: only an
  // older app's save makes that state, and it keeps the party's own screens there.)
  if (h.kind === 'screen' && h.map.visibility === 'hidden') return true;
  const v = reveals?.[revealKey(h)];
  if (v === undefined && h.kind === 'screen') return startsHidden(h) && !h.visited;
  return v === undefined ? startsHidden(h) : !v;
}

/** Hidden from viewers now (see hiddenIn). */
export const hiddenNow = (session: Pick<Session, 'reveals'>, h: Hideable): boolean => hiddenIn(session.reveals, h);

/** A slide or stage item is under its cover now. */
export const itemHidden = (reveals: Reveals | undefined, el: Pick<SlideElement, 'id' | 'cover'>): boolean => hiddenIn(reveals, { kind: 'item', el });

/** The host showed this slide or stage item (by its id, wherever it is now). */
export const itemShown = (reveals: Reveals | undefined, id: Id): boolean => reveals?.[`item:${id}`] === true;

/** An RPG object of world `world` is hidden from viewers now (or never shown). */
export const objectHidden = (reveals: Reveals | undefined, world: Id, el: SlideElement): boolean => hiddenIn(reveals, { kind: 'object', world, el });

/** Where a world's objects are seen from: the record, and the world (its objects' keys). */
export type ObjectSeen = { reveals?: Reveals; world: Id };

/** The record as a world's objects are seen (see ObjectSeen). */
export const objectSeen = (session: Pick<Session, 'reveals'>, world: Id): ObjectSeen => ({ reveals: session.reveals, world });

/** Where a board round's spaces are seen from: the record, and the round (its spaces' keys). */
export type SpaceSeen = { reveals?: Reveals; round: Id };

/** The record as a board round's spaces are seen (see SpaceSeen). */
export const spaceSeen = (session: Pick<Session, 'reveals'>, round: Id): SpaceSeen => ({ reveals: session.reveals, round });

/** A board space viewers see as hidden now (a “?” tile, or blurred). */
export const spaceHidden = (seen: SpaceSeen, space: Pick<BoardSpace, 'id' | 'secret' | 'hiddenLook'> | undefined): boolean =>
  !!space && hiddenIn(seen.reveals, { kind: 'space', round: seen.round, space });

/** A board-game round's How to win is off the board now: not ticked "Show it on the board" and not shown since, or hidden. */
export const winHidden = (session: Pick<Session, 'reveals'>, round: Pick<BoardGameRound, 'id' | 'winPublic'>): boolean =>
  hiddenIn(session.reveals, { kind: 'win', round });

/**
 * The tiles that points or a verdict that counts were given for: their own id, and a 💰 Everyone wagers tile's
 * (`final:<clue id>`). Not a wheel's or dice's own points (`toolTile`): those are the tool's, not the tile's.
 */
export function scoredTiles(scoreLog: readonly Pick<ScoreEvent, 'undone' | 'clueId'>[]): Set<Id> {
  const out = new Set<Id>();
  for (const e of scoreLog) {
    if (e.undone || !e.clueId) continue;
    out.add(e.clueId);
    if (e.clueId.startsWith('final:')) out.add(e.clueId.slice('final:'.length));
  }
  return out;
}

/**
 * A tile's value viewers don't see now: ticked 🙈 Hidden in play, not shown by the host (👁 Show value), and no points
 * counted for it. By the score log, so an Undo of the points hides it again. `scored`: scoredTiles, read once by what
 * asks about many tiles.
 */
export function valueHidden(
  session: Pick<Session, 'reveals' | 'scoreLog'>,
  round: Id,
  clue: Pick<Clue, 'id' | 'hideValue'>,
  scored?: ReadonlySet<Id>,
): boolean {
  return hiddenIn(session.reveals, { kind: 'value', round, clue }) && !(scored ?? scoredTiles(session.scoreLog)).has(clue.id);
}

/**
 * How it looks to viewers while it's hidden: an item's cover ('hidden' is gone), an object's (none: gone), a space's
 * tile, a screen not on the map, How to win not on the board, a tile's value a "?".
 */
export function hiddenLook(h: Hideable): HiddenLook {
  if (h.kind === 'screen' || h.kind === 'win') return 'gone';
  if (h.kind === 'value') return 'tile';
  if (h.kind === 'item') return h.el.cover?.look === 'hidden' ? 'gone' : (h.el.cover?.look ?? 'gone');
  if (h.kind === 'object') {
    const look = h.el.cover?.look;
    return look === 'card' || look === 'blur' ? look : 'gone';
  }
  return h.space.hiddenLook === 'blur' ? 'blur' : 'tile';
}

/**
 * One window must not name it (the host panel is on stream): hidden now, not something viewers never see anyway, and
 * not put there by the host during the show (they made it in front of viewers).
 */
export function nameSecret(session: Pick<Session, 'reveals'>, h: Hideable): boolean {
  // (A screen's name follows where the party has stood, not the viewers' map: rpg.ts' screenNamed.)
  if (h.kind === 'screen') return !h.visited;
  if (h.kind === 'object' && (neverShown(h.el) || h.added)) return false;
  return hiddenNow(session, h);
}

/**
 * Show (true) or hide (false) it for viewers, with no step of its own (inside one: an action, a menu's look). An entry
 * that equals how the thing was made goes, so the record only keeps what the host changed. Not a screen's: it's always
 * kept, so a host's Hide outlasts walking next to it (seeScreen), and a Full map's seen screens a switch to "Only
 * discovered".
 */
export function putShown(session: Pick<Session, 'reveals'>, h: Hideable, shown: boolean): void {
  const key = revealKey(h);
  // (A slide item never takes false: hiding one mid-show gives it a cover, and its cover is how it was made.)
  if (h.kind !== 'screen' && (shown !== startsHidden(h) || (h.kind === 'item' && !shown))) return forgetShown(session, key);
  // (Read back after the ??=: a write onto the value it assigned would be lost in play, as addItem says.)
  session.reveals ??= {};
  session.reveals[key] = shown;
}

/** Walking next to a screen (its map's revealNeighbors): on the viewers' map, unless the record says something of it already (a host's Hide stays). */
export function seeScreen(session: Pick<Session, 'reveals'>, h: Extract<Hideable, { kind: 'screen' }>): void {
  const key = revealKey(h);
  if (session.reveals?.[key] !== undefined) return;
  // (Read back after the ??=, as putShown says.)
  session.reveals ??= {};
  session.reveals[key] = true;
}

/**
 * A look copied in play (copyLook, carryObjects): each copied object is shown or hidden as its original is now, not as
 * it was made. `ids`: each copy's new id by its original's (freshObjectIds).
 */
export function carryShown(session: Pick<Session, 'reveals'>, world: Id, ids: Map<Id, Id>): void {
  for (const [from, to] of ids) {
    const v = session.reveals?.[`object:${world}/${from}`];
    if (v === undefined) continue;
    // (Read back after the ??=, as putShown says.)
    session.reveals ??= {};
    session.reveals[`object:${world}/${to}`] = v;
  }
}

/** Forget what the record says of `key` (an item taken off the stage). */
export function forgetShown(session: Pick<Session, 'reveals'>, key: RevealKey): void {
  if (session.reveals?.[key] === undefined) return;
  delete session.reveals[key];
  if (!Object.keys(session.reveals).length) delete session.reveals;
}

/**
 * Cover again what the record says the host showed on these slides (a question pop-up's, as it's asked: its copy keeps its
 * pictures' ids, so each firing starts with them covered, as made). No step of its own: inside the asking's, so its Undo
 * puts them back as they were.
 */
export function coverSlidesAgain(session: Pick<Session, 'reveals'>, slides: readonly (Slide | undefined)[]): void {
  for (const s of slides) for (const el of s?.elements ?? []) if (el.cover) forgetShown(session, `item:${el.id}`);
}

/** Forget what the record says of a board round's spaces that aren't there any more (the game was edited). */
export function forgetSpaces(session: Pick<Session, 'reveals'>, round: Id, has: (id: Id) => boolean): void {
  const prefix = `space:${round}/`;
  for (const k of Object.keys(session.reveals ?? {}) as RevealKey[]) if (k.startsWith(prefix) && !has(k.slice(prefix.length))) forgetShown(session, k);
}

/** Show (true) or cover again (false) a slide or stage item by its id, with no step of its own (see putShown). */
export const putItemShown = (session: Pick<Session, 'reveals'>, id: Id, shown: boolean): void =>
  putShown(session, { kind: 'item', el: { id, cover: { look: 'card' } } }, shown);

/** Show or hide it for viewers as one logged, undoable step, said `text` (and `quiet` for one window, when that differs). */
export function setShown(session: Session, h: Hideable, shown: boolean, [text, quiet]: [string, string?]): void {
  logged(session, text, () => putShown(session, h, shown), undefined, quiet);
}

/**
 * The 🙈 Hidden here row, in its order (Q shows the next in it): the items with a cover on the slide on stage, then the
 * hidden objects of the RPG screen(s) viewers follow (`objects`: made hidden, or hidden now), then the stage's own items
 * with a cover. Hidden or not: the row shows both.
 */
export function hiddenRow(slide: Slide | undefined, items: SlideElement[], objects: Hideable[] = []): Hideable[] {
  const covered = (els: SlideElement[]): Hideable[] => els.filter((e) => e.cover).map((el) => ({ kind: 'item', el }));
  return [...covered(slide?.elements ?? []), ...objects, ...covered(items)];
}

/** What's in the row that's hidden now. */
export const hiddenLeft = (session: Pick<Session, 'reveals'>, row: Hideable[]): Hideable[] => row.filter((h) => hiddenNow(session, h));

/**
 * The record's own part for one slice of it (toolset's undo): the slide and stage items, a world's objects, a round's
 * spaces, a world's screens, a round's How to win, a round's tiles' values.
 */
export function revealSlice(key: RevealKey): string {
  if (key.startsWith('item:')) return 'reveals:items';
  const [kind, rest] = [key.slice(0, key.indexOf(':')), key.slice(key.indexOf(':') + 1)];
  return `reveals:${kind}:${rest.slice(0, rest.indexOf('/'))}`;
}

/** The keys of a slice (see revealSlice) start with this. */
export function slicePrefix(slice: string): string {
  if (slice === 'reveals:items') return 'item:';
  return `${slice.slice('reveals:'.length)}/`;
}

/**
 * A key the record can hold: `item:<id>`, `object:<world>/<id>`, `space:<round>/<id>`, `screen:<world>/<id>`,
 * `value:<round>/<id>` or `win:<round>/rule`.
 */
export const isRevealKey = (k: string): k is RevealKey => /^item:[^/]+$|^(object|space|screen|value):[^/]+\/[^/]+$|^win:[^/]+\/rule$/.test(k);
