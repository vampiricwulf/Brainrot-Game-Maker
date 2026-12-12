// What the parts of a game point at (a button's token, shop, wheel, screen, space, zone or 🤫 Card; an object's token
// pile or shop) and whether it's still there. Deleting something can leave these pointing nowhere: the editor's checklist
// lists them, and running such a button says why it can't instead of misbehaving.
import { coveredItems } from './usage';
import {
  PLAYER_WHEEL,
  resultLists,
  showScreen,
  type Action,
  type BoardGameRound,
  type Game,
  type Screen,
  type SlideElement,
  type World,
  type WorldMap,
} from './model';
import { boardLists } from './boardlists';

/**
 * Why an action can't run as set up (what it points at was deleted, or nothing is chosen), or null. `outcome`: it's in a
 * wheel slice's or die face's When it lands list. A Score's "+ dice total × N" counts a roll: off a slice or a face
 * there's none (a wheel slice with it says so on its card).
 */
export function actionProblem(game: Game, a: Action, where: { world?: World; board?: BoardGameRound; outcome?: boolean } = {}): string | null {
  // (Needs a token, HOST-UX-SPEC 4.5: one deleted since leaves the button nothing to check.)
  if (a.needs && !game.statFields?.some((f) => f.id === a.needs!.token && f.type === 'number')) return 'The token it needs no longer exists';
  switch (a.do) {
    case 'score':
      return a.effect?.kind === 'addRollTimes' && !where.outcome ? 'Only a die face can do that' : null;
    case 'stat': {
      const f = game.statFields?.find((x) => x.id === a.field);
      if (!f) return a.field ? 'That token no longer exists' : 'No token chosen';
      return f.type === 'number' ? null : 'That’s a stat, not a token';
    }
    // (A game saved before tokens gave or took items: each is a token now, with the item's id.)
    case 'item':
      if (!a.item) return 'No token chosen';
      return game.statFields?.some((f) => f.id === a.item && f.type === 'number') ? null : 'That token no longer exists';
    case 'shop':
      if (!a.shop) return 'No shop chosen';
      return game.shops?.some((s) => s.id === a.shop) ? null : 'That shop no longer exists';
    case 'wheel':
      return a.wheel === PLAYER_WHEEL || game.wheels.some((w) => w.id === a.wheel) ? null : 'That wheel no longer exists';
    case 'dice':
      // (Linked saved dice: deleted. Dice typed in roll as they say, or say why they can't.)
      return a.diceId && !game.dice.some((d) => d.id === a.diceId) ? 'Those dice no longer exist' : null;
    case 'move': {
      // An RPG round's own world says; a button elsewhere (a token's Spend, a wheel slice's) goes by the world with that
      // map (one in no world at all is a screen deleted with its map).
      const worlds = where.world ? [where.world] : (game.worlds ?? []);
      if (!worlds.length) return null;
      const m = worlds.flatMap((w) => w.maps).find((x) => x.id === a.to.map);
      if (m?.screens.some((s) => s.id === a.to.screen)) return null;
      // Picked from another world (a token's Spend can go to any): not deleted, just not where this round plays.
      const other = where.world && game.worlds?.find((w) => w.maps.some((x) => x.id === a.to.map && x.screens.some((s) => s.id === a.to.screen)));
      return other ? `That screen is in “${other.name}”, not this round’s world` : 'That screen no longer exists';
    }
    case 'reveal':
    case 'hide': {
      if (a.next) return a.do === 'hide' ? 'Only 👁 Show can aim at the next hidden thing' : null;
      // (How to win: the round's own, on a space's (or zone's) list; anywhere else the round being played's, said when it runs.)
      if (a.win) return where.board && !where.board.winNotes?.trim() ? 'This round has no How to win' : null;
      if (a.item) {
        const found = coveredItems(game).find((x) => x.el.id === a.item);
        // (On the answer slide a tile with no answer step keeps: there, but nothing shows it until the tile's Type changes.)
        return !found ? 'That item no longer exists' : found.kept ? 'That card is on an answer slide its tile doesn’t show now' : null;
      }
      if (a.space) {
        // (Its board as played, a space added during the show too, or any board game's.)
        const boards = [...(where.board ? [where.board] : []), ...game.rounds.filter((r): r is BoardGameRound => r.mode === 'boardgame')];
        return boards.some((r) => r.spaces.some((x) => x.id === a.space)) ? null : 'That space no longer exists';
      }
      const sc = showScreen(a);
      // (A map screen, in any world of the game: a button anywhere can aim at one.)
      if (sc)
        return game.worlds?.some((w) => w.maps.some((m) => m.id === sc.map && m.screens.some((x) => x.id === sc.screen)))
          ? null
          : 'That screen no longer exists';
      if (!a.object) return null;
      const worlds = where.world ? [where.world] : (game.worlds ?? []);
      return !worlds.length || worlds.some((w) => worldObjects(w).some((el) => el.id === a.object)) ? null : 'That object no longer exists';
    }
    case 'sound':
      // (A built-in cue plays as 🔊 Sounds has it: no file of its own.)
      if (a.cue) return null;
      if (!a.media) return 'No sound chosen';
      return game.media.some((m) => m.id === a.media) ? null : 'That sound no longer exists';
    case 'card':
      // (One pointing at a 🤫 Card: that card deleted. Its own card is always there.)
      return a.saved && !game.cards?.some((c) => c.id === a.saved) ? 'That card no longer exists' : null;
    case 'goto':
      if (!where.board) return null;
      if (a.zone) return where.board.zones.some((z) => z.id === a.zone) ? null : 'That zone no longer exists';
      if (!a.space) return 'No space chosen';
      return where.board.spaces.some((s) => s.id === a.space) ? null : 'That space no longer exists';
    default:
      return null;
  }
}

/** Names for a checklist line: “Cave”, “Cave” and “Town”, or “Cave”, “Town” and 3 more (each once). */
export function nameList(names: readonly string[], max = 2): string {
  const list = [...new Set(names)].map((n) => `“${n}”`);
  if (list.length <= 1) return list[0] ?? '';
  if (list.length <= max) return `${list.slice(0, -1).join(', ')} and ${list.at(-1)}`;
  return `${list.slice(0, max).join(', ')} and ${list.length - max} more`;
}

/** Every object on a world's screens with where it is: its map, its screen and the look it's in (none: the screen's own). */
export function objectsWhere(world: World): { el: SlideElement; map: WorldMap; screen: Screen; look?: string }[] {
  return world.maps.flatMap((map) =>
    map.screens.flatMap((screen) => [
      ...screen.slide.elements.map((el) => ({ el, map, screen })),
      ...(screen.variants ?? []).flatMap((v) => v.slide.elements.map((el) => ({ el, map, screen, look: v.id }))),
    ]),
  );
}

/** Every object on a world's screens, in every look. */
export function worldObjects(world: World): SlideElement[] {
  return world.maps.flatMap((m) => m.screens.flatMap((s) => [s.slide, ...(s.variants ?? []).map((v) => v.slide)].flatMap((sl) => sl.elements)));
}

/**
 * Whether an RPG object points nowhere: its pile's token, a 🛒 Shop with no shop button, or one of its buttons (a deleted
 * shop's too; not a doorway's ways through, which rpgProblems flags as leading nowhere).
 */
export function objectPointsNowhere(game: Game, el: SlideElement, world: World): boolean {
  const r = el.role;
  if (!r) return false;
  // (A pile names a token: each player's, or a game's or an opponent's, which picking it up adds to, as an old gold pile
  // that added to the 🏦 Pot does; with none, a made-up one named after it, or nothing at all.)
  if (r.class === 'item' && r.item && !game.statFields?.some((f) => f.id === r.item && f.type === 'number')) return true;
  // A 🛒 Shop with no 🛒 Open a shop button has nothing to sell (its card has no 🛒).
  if (r.class === 'shop' && !(r.actions ?? []).some((a) => a.do === 'shop')) return true;
  // (A doorway's ways through are the checklist's "leads nowhere" line: rpg.ts, so the same door isn't listed twice.)
  return (r.actions ?? []).some((a) => !(r.class === 'doorway' && a.do === 'move') && actionProblem(game, a, { world }) !== null);
}

type MoveAction = Extract<Action, { do: 'move' }>;
/**
 * A 🚪 Doorway's ways through: every 🚪 Go to a screen in its Buttons list, in their order (told by the kind, nothing
 * stored: MERGES-3-SPEC §D.2). Any other object's are plain buttons.
 */
export const doorWays = (list: readonly Action[] | undefined): MoveAction[] => (list ?? []).filter((a): a is MoveAction => a.do === 'move');

/** Every button in the game: objects' (every look), tokens' Spend, wheel slices', dice faces', board spaces' and zones', and question rewards. */
export function allActions(game: Game): Action[] {
  const lists: (Action[] | undefined)[] = [];
  for (const w of game.worlds ?? []) for (const el of worldObjects(w)) lists.push(el.role?.actions);
  for (const f of game.statFields ?? []) lists.push(f.onUse);
  for (const w of game.wheels) for (const s of w.segments) lists.push(s.actions);
  for (const d of game.dice) {
    for (const die of d.dice) for (const f of die.customFaces ?? []) lists.push(f.actions);
    for (const t of d.totalOutcomes ?? []) lists.push(t.outcome.actions);
  }
  // (Each 🎲 Roll dice button's results' lists too, one level down: a board round's are in boardLists already.)
  lists.push(...lists.flatMap((l) => resultLists(l)));
  for (const r of game.rounds) if (r.mode === 'boardgame') lists.push(...boardLists(r).map((l) => l.list));
  // 🎁 Question rewards: a board's rows', categories' and tiles' own.
  for (const r of game.rounds)
    if (r.mode === 'board') {
      lists.push(...(r.rowOnRight ?? []));
      for (const c of r.categories) lists.push(c.onRight, ...c.clues.map((cl) => cl.onRight ?? undefined));
    }
  const all = lists.flatMap((l) => l ?? []);
  // (And a question button's own 🎁, so deleting a token it gives warns as a tile's does.)
  return [...all, ...all.flatMap((a) => (a.do === 'question' ? (a.onRight ?? []) : []))];
}
