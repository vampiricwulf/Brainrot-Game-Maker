// Every button list of a board-game round, with where it is: a space's When passed and When landed on, and an
// off-board zone's one list (MERGES-3-SPEC §Z.5). A reader of "every button of a round" goes through here, never through
// a space's two lists by name (boardlists.guard.test.ts keeps it so), so a zone's buttons are never left out.
import type { Action, BoardGameRound, BoardSpace, BoardZone } from './model';

/** Where a board round's button list is: a space's passing or landing list, or a zone's own. */
export type BoardListPlace = { kind: 'pass'; space: BoardSpace } | { kind: 'land'; space: BoardSpace } | { kind: 'zone'; zone: BoardZone };

/** A board round's button list (maybe missing) and where it is. */
export interface BoardList {
  list: Action[] | undefined;
  place: BoardListPlace;
}

/** Every button list of a board round, in order: each space's passing then landing list, then each zone's. */
export function boardLists(round: Pick<BoardGameRound, 'spaces' | 'zones'>): BoardList[] {
  const out: BoardList[] = [];
  for (const space of round.spaces) {
    out.push({ list: space.onPass, place: { kind: 'pass', space } });
    out.push({ list: space.onLand, place: { kind: 'land', space } });
  }
  for (const zone of round.zones ?? []) out.push({ list: zone.actions, place: { kind: 'zone', zone } });
  return out;
}

/** Every button of a board round (each list's, in boardLists' order). */
export const boardActions = (round: Pick<BoardGameRound, 'spaces' | 'zones'>): Action[] => boardLists(round).flatMap((l) => l.list ?? []);

/** A place on a board (a space or a zone) with all its buttons. */
export type PlaceButtons =
  { space: BoardSpace; zone?: undefined; name: string; actions: Action[] } | { zone: BoardZone; space?: undefined; name: string; actions: Action[] };

/** Each place of a board round with its buttons: each space's (both lists, passing first), then each zone's. */
export function placeButtons(round: Pick<BoardGameRound, 'spaces' | 'zones'>): PlaceButtons[] {
  return [
    ...round.spaces.map((space) => ({ space, name: space.name, actions: spaceActions(space) })),
    ...(round.zones ?? []).map((zone) => ({ zone, name: zone.name, actions: zone.actions ?? [] })),
  ];
}

/** A space's own buttons, both lists (passing first). */
export const spaceActions = (s: Pick<BoardSpace, 'onPass' | 'onLand'>): Action[] => [...(s.onPass ?? []), ...(s.onLand ?? [])];

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const objs = (v: unknown): Record<string, unknown>[] => (Array.isArray(v) ? v.filter(isObj) : []);

/**
 * A board round's button lists as saved (not repaired yet: each may be anything), or as a step's snapshot holds them:
 * its spaces' two lists, and its zones' when it has any. Not a board round: none.
 */
export function savedBoardLists(r: unknown): unknown[] {
  if (!isObj(r)) return [];
  const lists: unknown[] = [];
  for (const sp of objs(r.spaces)) lists.push(sp.onPass, sp.onLand);
  for (const z of objs(r.zones)) lists.push(z.actions);
  return lists;
}
