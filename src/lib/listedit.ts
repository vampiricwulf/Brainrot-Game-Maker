// Reordering and copying rows of the editor's lists: stats, items, shops and what they sell, wheel slices, buttons
// (action lists), dice faces, a board game's zones, 🤫 cards made ahead. Pure: the editors wrap each change in a history
// step.
import { clampToBoard, nextSpaceName } from './boardgame';
import {
  CARD_NAME_MAX,
  DEAL_PART_MAX,
  isBoardGame,
  isRewardAction,
  newId,
  PLAYER_WHEEL,
  showScreen,
  type Action,
  type ActionKind,
  type BoardGameRound,
  type BoardSpace,
  type BoardZone,
  type DealPart,
  type DicePreset,
  type Die,
  type Game,
  type ItemDef,
  type SavedCard,
  type Shop,
  type Slide,
  type StatField,
  type WheelSegment,
  type World,
  textSlide,
} from './model';
import { clone } from './ops';
import { boardActions } from './boardlists';

/** Move the entry at `from` to `to` (the others close up). False when that's no move. */
export function moveTo<T>(list: T[], from: number, to: number): boolean {
  if (from === to || from < 0 || to < 0 || from >= list.length || to >= list.length) return false;
  const [x] = list.splice(from, 1);
  list.splice(to, 0, x);
  return true;
}

const reSlide = (s: Slide) => s.elements.forEach((e) => (e.id = newId()));

/**
 * Copies of buttons with fresh ids, their pop-up, card and question slides too (so editing one leaves the other), and
 * a question's more slides, choices, 🤫 cards and 🎁.
 */
export function copyActions(list: readonly Action[]): Action[] {
  return clone(list).map((a) => {
    a.id = newId();
    if (a.do === 'popup' || a.do === 'card') reSlide(a.slide);
    else if (a.do === 'question') {
      reSlide(a.question);
      reSlide(a.answer);
      for (const s of [...(a.extraSlides ?? []), ...(a.cards ?? [])]) {
        s.id = newId();
        reSlide(s);
      }
      for (const c of a.choices ?? []) c.id = newId();
      for (const r of a.onRight ?? []) r.id = newId();
    } else if (a.do === 'dice' && a.results)
      // (A roll's results: rows and their buttons with ids of their own.)
      a.results = a.results.map((r) => ({ ...r, id: newId(), actions: copyActions(r.actions) }));
    return a;
  });
}

/** A 👁 Show to viewers / 🙈 Hide from viewers button. */
export type ShowAction = Extract<Action, { do: 'reveal' | 'hide' }>;

/**
 * What a list's 👁 Show / 🙈 Hide buttons can aim at: the objects on its screen, the spaces on its board, (the
 * editor's, not ⚙ Buttons… in play) the slide items with a cover anywhere in the game, the RPG map screens
 * (`<map>/<screen>`: their place on the viewers' map), and (`win`) a board game's How to win: a board space's or zone's
 * list, and a token's, a slice's or a face's in a game with a board-game round.
 */
export type ShowHere = { objects: readonly string[]; spaces: readonly string[]; items?: readonly string[]; screens?: readonly string[]; win?: boolean };

/**
 * A Show / Hide button's target, as the editor's select has it: `o:<id>` an object, `s:<id>` a space, `i:<id>` a slide
 * item, `next`, `w` the board game's How to win, `c:<map>/<screen>` a map screen, or ''.
 */
export function showTarget(a: ShowAction): string {
  if (a.object) return `o:${a.object}`;
  if (a.space) return `s:${a.space}`;
  if (a.item) return `i:${a.item}`;
  if (a.next) return 'next';
  if (a.win) return 'w';
  const sc = showScreen(a);
  return sc ? `c:${sc.map}/${sc.screen}` : '';
}

/** Aim it at `v` (showTarget's words): one target, the others go. */
export function setShowTarget(a: ShowAction, v: string): void {
  delete a.object;
  delete a.screen;
  delete a.space;
  delete a.item;
  delete a.next;
  delete a.win;
  if (v === 'next') a.next = true;
  else if (v === 'w') a.win = true;
  else if (v.startsWith('o:')) a.object = v.slice(2);
  else if (v.startsWith('s:')) a.space = v.slice(2);
  else if (v.startsWith('i:')) a.item = v.slice(2);
  else if (v.startsWith('c:') && v.includes('/', 2)) {
    const [map, screen] = [v.slice(2, v.indexOf('/', 2)), v.slice(v.indexOf('/', 2) + 1)];
    a.screen = { map, screen };
  }
}

/** Whether a target (showTarget's words) is one this list has (the next hidden thing: a Show's, everywhere). */
export function showTargetHere(t: string, kind: 'reveal' | 'hide', here: ShowHere): boolean {
  const id = t.slice(2);
  if (t === 'next') return kind === 'reveal';
  if (t === 'w') return !!here.win;
  if (t.startsWith('o:')) return here.objects.includes(id);
  if (t.startsWith('s:')) return here.spaces.includes(id);
  if (t.startsWith('c:')) return !!here.screens?.includes(id);
  return t.startsWith('i:') && !!here.items?.includes(id);
}

/**
 * What a new Show / Hide button aims at here: the first object, else the first space, else (a Show's) the next hidden
 * thing on stage, else (a Hide's) the first slide item. Never a map screen (the host picks one: an object list's first
 * target stays its screen's first object). Null: a Hide with nothing else to aim at (newShowTarget then picks a map
 * screen, if there is one).
 */
export function firstShowTarget(kind: 'reveal' | 'hide', here: ShowHere): string | null {
  if (here.objects[0]) return `o:${here.objects[0]}`;
  if (here.spaces[0]) return `s:${here.spaces[0]}`;
  if (kind === 'reveal') return 'next';
  return here.items?.[0] ? `i:${here.items[0]}` : null;
}

/**
 * What a new (or pasted) Show / Hide button aims at here: firstShowTarget, else (a Hide where nothing else is here, such
 * as a token's Spend list) the first map screen, else How to win. Null: nothing to aim at.
 */
export function newShowTarget(kind: 'reveal' | 'hide', here: ShowHere): string | null {
  return firstShowTarget(kind, here) ?? (here.screens?.[0] ? `c:${here.screens[0]}` : here.win ? 'w' : null);
}

/** A pasted Show / Hide button keeps a target that's here (the next hidden thing is everywhere), else aims again (newShowTarget). */
export function retargetShow(a: ShowAction, here: ShowHere): void {
  if (!showTargetHere(showTarget(a), a.do, here)) setShowTarget(a, newShowTarget(a.do, here) ?? '');
}

/**
 * A pasted 🚪 Go to a screen, in a list whose screens are `world`'s: a screen not there is the first one there, and an
 * Arrive at not on the screen it now goes to is cleared (it arrives at that screen's arrival point, or the middle).
 */
export function aimPastedMove(a: Extract<Action, { do: 'move' }>, world: World | undefined): void {
  if (!world) return;
  const screenOf = () => world.maps.find((m) => m.id === a.to.map)?.screens.find((s) => s.id === a.to.screen);
  if (!screenOf()) {
    const m = world.maps.find((x) => x.screens.length);
    if (m) a.to = { map: m.id, screen: m.screens[0].id };
  }
  if (a.arrive && !screenOf()?.slide.elements.some((e) => e.id === a.arrive)) delete a.arrive;
}

/**
 * A pasted button's token, shop and wheels, once addCopied has settled its ids (this game's own, or what came in with
 * it): one this game still hasn't got is picked again here. `tokens`: the ones this list gives (a 🎁 reward's, those
 * each player holds their own of).
 */
export function aimPastedRefs(a: Action, game: Pick<Game, 'shops' | 'wheels'>, tokens: readonly Pick<StatField, 'id'>[]): void {
  const wheelHere = (id: string) => id === PLAYER_WHEEL || game.wheels.some((w) => w.id === id);
  if (a.do === 'stat' && !tokens.some((f) => f.id === a.field)) a.field = tokens[0]?.id ?? '';
  else if (a.do === 'shop' && !game.shops?.some((x) => x.id === a.shop)) a.shop = game.shops?.[0]?.id ?? '';
  else if (a.do === 'wheel') {
    if (!wheelHere(a.wheel)) a.wheel = game.wheels[0]?.id ?? PLAYER_WHEEL;
    if (a.also) a.also = a.also.filter(wheelHere);
  }
}

/**
 * Whether a pasted button fits a 🎁 reward list: one that gives (isRewardAction), and when it gives a token, a token
 * each player holds their own of. A game's or an opponent's (a pot, the Boss's HP) is no player's to be given, so the
 * button is left out, before anything comes along with it. Its token is this game's by id, else the copied one (`held`);
 * one in neither is picked again here (aimPastedRefs).
 */
export function rewardFits(a: Action, game: Pick<Game, 'statFields'>, held: readonly StatField[]): boolean {
  if (!isRewardAction(a)) return false;
  if (a.do !== 'stat') return true;
  const f = (game.statFields ?? []).find((x) => x.id === a.field) ?? held.find((x) => x.id === a.field);
  return !f || (!f.owner && f.type === 'number');
}

/** The board-game moves a list other than a space's can hold too: ↔ Move ±N spaces, ⏭ Skip next turn, 🔁 Roll again. */
export const BOARD_MOVES: readonly ActionKind[] = ['steps', 'skip', 'again'];
/** The board-game buttons: the three moves and 📍 Send to a space / zone. */
export const BOARD_KINDS: readonly ActionKind[] = ['goto', ...BOARD_MOVES];

/**
 * Which list a button is in, for the board-game buttons it holds: a board space's ('space'); a token's Spend (and, once
 * they can, a wheel slice's or a die face's: 'moves'); any other (an RPG object's, a 🎁 reward's: 'none').
 */
export type BoardPlace = 'space' | 'moves' | 'none';

/**
 * Whether a board-game button (BOARD_KINDS) fits a list: a space's holds all four; a 'moves' list the three moves, not
 * 📍 Send to (it waits for a picker of each board round's spaces); any other none. `adding` (＋ Add button's menu): the
 * three only once the game has a board-game round. A paste keeps them by the list alone, as a row already in a list
 * always draws whatever the game has (in play it says "This works only in board-game rounds" there).
 */
export function boardKindFits(kind: ActionKind, place: BoardPlace, game: Pick<Game, 'rounds'>, adding: boolean): boolean {
  if (place === 'space') return true;
  if (place === 'none' || !BOARD_MOVES.includes(kind)) return false;
  return !adding || game.rounds.some(isBoardGame);
}

/**
 * Whether a 👁 Show / 🙈 Hide may aim at 🏆 How to win from a list (MERGES-3-SPEC §W.5): a board space's (and a zone's)
 * always; a token's Spend, a wheel slice's or a die face's once the game has a board-game round; any other never.
 */
export const winTargetFits = (place: BoardPlace, game: Pick<Game, 'rounds'>): boolean =>
  place === 'space' || (place === 'moves' && game.rounds.some(isBoardGame));

/**
 * Copied buttons as a list takes them on paste. A 💯 Change the score keeps its kind (steal, swap, set, multiply) and
 * its "Host confirms as a card" in every list (MERGES-3-SPEC §S.5): only "+ dice total × N" is left out anywhere but a
 * die face's list (`outcome` 'dice': there's no roll to count). A 💬 Talk stays one only on an RPG object's list
 * (`object`); anywhere else it's a plain 🪧 Show a slide.
 */
export function pasteFor(list: readonly Action[], outcome?: 'wheel' | 'dice', object = false): Action[] {
  const talks = object ? [...list] : list.map((a): Action => (a.do === 'popup' && a.talk ? (({ talk: _talk, ...plain }) => plain)(a) : a));
  return talks.filter((a) => outcome === 'dice' || !(a.do === 'score' && a.effect?.kind === 'addRollTimes'));
}

/** A 🎲 Roll dice button. */
type DiceAction = Extract<Action, { do: 'dice' }>;

/** The saved dice a 🎲 Roll dice button rolls, if it's linked to some still there (by id: renaming them keeps them). */
export const buttonDice = (game: Pick<Game, 'dice'>, a: DiceAction): DicePreset | undefined =>
  a.diceId ? game.dice.find((d) => d.id === a.diceId) : undefined;

/**
 * Dice typed in a 🎲 Roll dice button's box, as Move by's box takes them: saved dice when it's their name (trimmed, in any
 * case: "fate dice" is "Fate dice"), linked by id and kept as their own name; else what was typed, as standard dice.
 */
export function setButtonDice(game: Pick<Game, 'dice'>, a: DiceAction, text: string): void {
  const d = game.dice.find((x) => x.name.trim().toLowerCase() === text.trim().toLowerCase());
  if (d && text.trim()) {
    a.dice = d.name;
    a.diceId = d.id;
  } else {
    a.dice = text;
    delete a.diceId;
  }
}

/** A 💬 Talk button (a 🪧 Show a slide marked as Talk). */
export type TalkAction = Extract<Action, { do: 'popup' }> & { talk: true };
export const isTalk = (a: Action): a is TalkAction => a.do === 'popup' && a.talk === true;

/** An RPG object's first 💬 Talk button: what the editor's "dialogue slide" opens. */
export const firstTalk = (list: readonly Action[] | undefined): TalkAction | undefined => list?.find(isTalk);

/** A new 💬 Talk (an empty slide to type in), put first in an object's buttons. */
export function addTalk(role: { actions?: Action[] }): TalkAction {
  const a: TalkAction = { id: newId(), do: 'popup', slide: textSlide(''), talk: true };
  role.actions = [a, ...(role.actions ?? [])];
  return a;
}

/** 'Potion (copy)', or 'Potion (copy 2)' when that's taken (a copy of 'Potion (copy)' too, never '(copy) (copy)'). */
export function copyName(name: string, taken: readonly string[]): string {
  const base = `${name.replace(/ \(copy(?: \d+)?\)$/, '')} (copy`;
  if (!taken.includes(`${base})`)) return `${base})`;
  let n = 2;
  while (taken.includes(`${base} ${n})`)) n++;
  return `${base} ${n})`;
}

/** A copy of an item: its Use buttons, look and description, under a new id (players' inventories stay as they are). */
export function copyItem(it: ItemDef, taken: readonly string[]): ItemDef {
  const copy = clone(it);
  copy.id = newId();
  copy.name = copyName(it.name, taken);
  if (it.onUse) copy.onUse = copyActions(it.onUse);
  return copy;
}

/** A copy of a shop with the same stock. */
export function copyShop(s: Shop, taken: readonly string[]): Shop {
  return { ...clone(s), id: newId(), name: copyName(s.name, taken) };
}

/** A copy of a stat's settings, a token's Spend buttons too (players' own starting values are for the original). */
export function copyStat(f: StatField, taken: readonly string[]): StatField {
  const copy = { ...clone(f), id: newId(), name: copyName(f.name, taken) };
  if (f.onUse) copy.onUse = copyActions(f.onUse);
  return copy;
}

/** A copy of a board game's zone, its screen and its buttons too (with ids of their own; players sent to the original stay there). */
export function copyZone(z: BoardZone, taken: readonly string[]): BoardZone {
  const copy = { ...clone(z), id: newId(), name: copyName(z.name, taken) };
  reSlide(copy.slide);
  if (z.actions) copy.actions = copyActions(z.actions);
  return copy;
}

/**
 * Buttons of a board round that sent players to a deleted space or zone point nowhere now (the checklist says so):
 * every button list of the round, its spaces' and its zones' (boardLists).
 */
export function unlinkGotos(round: Pick<BoardGameRound, 'spaces' | 'zones'>, to: { space?: string; zone?: string }): void {
  for (const a of boardActions(round)) {
    if (a.do !== 'goto') continue;
    if (to.space && a.space === to.space) a.space = undefined;
    if (to.zone && a.zone === to.zone) a.zone = undefined;
  }
}

/**
 * A copy of a 🤫 card made ahead, right after it: its own id and items' ids, named "… (copy)". A long name is cut to
 * leave room for "(copy N)", the same for every copy (a reload would cut the "(copy N)" instead, and every copy would
 * have the original's name).
 */
export function copySavedCard(c: SavedCard, taken: readonly string[]): SavedCard {
  const copy = clone(c);
  copy.id = newId();
  copy.name = copyNameIn(c.name.trim() || 'Private card', taken, CARD_NAME_MAX);
  reSlide(copy);
  return copy;
}

/** copyName in at most `max` letters: the name is cut to leave room for "(copy N)", never the "(copy N)". */
function copyNameIn(name: string, taken: readonly string[], max: number): string {
  let base = name
    .replace(/ \(copy(?: \d+)?\)$/, '')
    .slice(0, max - ' (copy 99)'.length)
    .trimEnd();
  let out = copyName(base, taken);
  // (A hundredth copy and on: cut more.)
  while (out.length > max && base) {
    base = base.slice(0, base.length - (out.length - max)).trimEnd();
    out = copyName(base, taken);
  }
  return out;
}

/**
 * Copies of board spaces for `round` (pasted, or several duplicated at once), moved by (dx, dy) as far as keeps them
 * all on the board, in shape. They get fresh ids and copies of their buttons; the links between them are kept and
 * links to spaces left behind dropped. One named like a space of the round gets the next free "Space N". A Send to
 * button that sent players to one of them sends them to its copy; one sending them to a space or zone this board
 * hasn't got has nothing chosen (the checklist says so).
 */
export function copySpaces(round: BoardGameRound, src: readonly BoardSpace[], dx: number, dy: number): BoardSpace[] {
  if (!src.length) return [];
  const lo = clampToBoard(-Infinity, -Infinity);
  const hi = clampToBoard(Infinity, Infinity);
  const xs = src.map((s) => s.x);
  const ys = src.map((s) => s.y);
  dx = Math.round(Math.max(lo.x - Math.min(...xs), Math.min(hi.x - Math.max(...xs), dx)));
  dy = Math.round(Math.max(lo.y - Math.min(...ys), Math.min(hi.y - Math.max(...ys), dy)));
  const ids = new Map(src.map((s) => [s.id, newId()]));
  const out: BoardSpace[] = [];
  for (const s of src) {
    const c: BoardSpace = { ...clone(s), id: ids.get(s.id)!, x: s.x + dx, y: s.y + dy, next: s.next.filter((n) => ids.has(n)).map((n) => ids.get(n)!) };
    const all = [...round.spaces, ...out];
    if (all.some((x) => x.name === c.name)) c.name = nextSpaceName({ ...round, spaces: all });
    for (const k of ['onPass', 'onLand'] as const) {
      const list = s[k];
      if (!list) continue;
      c[k] = copyActions(list).map((a) => {
        // (A 👁 Show / 🙈 Hide of a copied space shows its copy; of one not on this board, nothing: it's picked again.)
        if ((a.do === 'reveal' || a.do === 'hide') && a.space) {
          if (ids.has(a.space)) a.space = ids.get(a.space);
          else if (!round.spaces.some((x) => x.id === a.space)) a.space = undefined;
        }
        if (a.do !== 'goto') return a;
        if (a.space && ids.has(a.space)) a.space = ids.get(a.space);
        else if (a.space && !round.spaces.some((x) => x.id === a.space)) a.space = undefined;
        if (a.zone && !round.zones.some((z) => z.id === a.zone)) a.zone = undefined;
        return a;
      });
    }
    out.push(c);
  }
  return out;
}

/**
 * How far to move copies of spaces so they don't sit exactly on a space (the originals, or earlier copies): the
 * first of `step`, 2×`step`… that's clear, diagonally down and right.
 */
export function clearOffset(round: BoardGameRound, src: readonly BoardSpace[], step = 40): number {
  for (let k = 1; k < 20; k++) {
    const d = k * step;
    if (!src.some((s) => round.spaces.some((x) => Math.abs(x.x - (s.x + d)) < 12 && Math.abs(x.y - (s.y + d)) < 12))) return d;
  }
  return step;
}

/** A copy of a wheel slice, its details and buttons too. */
export function copySegment(seg: WheelSegment): WheelSegment {
  const copy = clone(seg);
  copy.id = newId();
  if (seg.actions) copy.actions = copyActions(seg.actions);
  return copy;
}

/**
 * A copy of a 🎭 deal's part: its card too, and a name of its own that fits ("Wolf (copy)"; a long name is cut to
 * leave room for "(copy N)", so no two parts end up with one name).
 */
export function copyDealPart(p: DealPart, taken: readonly string[]): DealPart {
  const copy = clone(p);
  copy.id = newId();
  reSlide(copy.card);
  copy.name = copyNameIn(p.name.trim() || 'Part', taken, DEAL_PART_MAX);
  return copy;
}

/** A copy of a die (its faces' buttons too), or of a range of totals. */
export function copyDie(d: Die): Die {
  const copy = clone(d);
  copy.id = newId();
  for (const f of copy.customFaces ?? []) if (f.actions) f.actions = copyActions(f.actions);
  return copy;
}
export function copyTotal(t: NonNullable<DicePreset['totalOutcomes']>[number]): NonNullable<DicePreset['totalOutcomes']>[number] {
  const copy = clone(t);
  copy.id = newId();
  if (copy.outcome.actions) copy.outcome.actions = copyActions(copy.outcome.actions);
  return copy;
}

/** A pasted list of face labels: one a line, blank lines left out, at most 100. */
export function faceLines(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 100);
}
