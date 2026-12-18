// Running actions (games-maker spec §7.10): the host pressed an object's, a token's (Spend) or wheel slice's button. State
// changes go through toolset.logged() (undoable); show-only effects (wheels, pop-ups, sounds, timers) go to Live.
import {
  formatPoints,
  GAME_OWNER,
  isBoardGame,
  newId,
  PLAYER_WHEEL,
  showScreen,
  type Action,
  type BoardGameRound,
  type BoardGameState,
  type CardWho,
  type Game,
  type Id,
  type ScoreAction,
  type Session,
  type Slide,
  type Who,
  type World,
  type WorldState,
} from './model';
import { clampSteps, currentPlayer, markByHand, movePlayer, turnPlayed, sendTo, skipTurns, spaceById, spaceSaid, turnKey, walk } from './boardgame';
import { blip, playSound, startTimer, type Live } from './live';
import { BUILTIN, CUES, cueMedia, cueVolume, hasBuiltin, type CueKey } from './sounds';
import { addWheel, openPlayerWheel, openWheel, playerWheelName, quickDice, rollDice } from './overlay';
import { parseDice } from './tools';
import { layerLabel } from './layerlabel';
import { actionProblem, objectsWhere } from './refs';
import { coveredItems } from './usage';
import { applyScore, askedUp, nameList } from './session';
import { rpgTurns, upKind, whosUp } from './picker';
import { activeParty, findIn, moveTo, objectIn, partyOn, screenHideable, screenNamed, screenSaid, UNSEEN_SCREEN } from './rpg';
import { coverSlidesAgain, putShown, spaceSeen, startsHidden, type SpaceSeen } from './hidden';
import { addStat, clampStat, logged, setStat, statFields, statNumber, statValue, holderName, uniqueHolder } from './toolset';
import { floored, hurts, type ScoreSource } from './rules';
import { authored, baseGame, HOST_VIEWER, liveGame, PANEL_VIEWER, STAGE_VIEWER, statSeenBy, statWords, tokenHeading } from './visibility';

export interface RunContext {
  game: Game;
  session: Session;
  live: Live;
  /** RPG rounds: the world and its state (moves, reveals). */
  world?: World;
  st?: WorldState;
  /** Board-game rounds: the round and its state (sending players to spaces and zones). */
  board?: BoardGameRound;
  bs?: BoardGameState;
  /** Board games in one window (the host panel is on stream): a move says “? (secret)” for a secret space not revealed yet. */
  hide?: boolean;
  /** Players the host has selected (the 1–9 keys / chips). */
  selected: string[];
  /** Each player is a team (phone buzzers with Teams): the 🎯 wheel is "Pick a team" on screen. */
  teams?: boolean;
  /** Who "ask" means: the players the host picked on the card. In board games also who "party" means (the mover). */
  chosen?: string[];
  /** RPG rounds: the screen the object whose button it is stands on ("party" is the party standing there). */
  at?: string;
  /** RPG rounds: the object whose button it is (a 💬 Talk's pop-up is titled with its name). */
  owner?: { world: Id; el: Id; name: string };
  /**
   * Where a 🤫 card action's card is offered to the host (the host panel's offers, where only 📤 Send sends it).
   * Without it, a card action does nothing.
   */
  offerCard?: (offer: CardOffer) => void;
  /**
   * Where a 💯 Change the score button's card waits for the host to confirm it (MERGES-3-SPEC §S): passed wherever
   * `offerCard` is, with the same place. Without it, a card button refuses ("Open its card to confirm this one").
   */
  offerScore?: (offer: ScoreOffer) => void;
  /**
   * Where the buttons' changes come from (rules.ts): spending (a token's "Spending one does…"), where a token that never
   * goes down from play still goes down and no hurt sound plays. Left out, a button is a rule, which doesn't lower one.
   */
  source?: ScoreSource;
  /** A button's Needs a token is met or overruled (Shift+click, Run it anyway): it runs without checking (needsGate). */
  anyway?: boolean;
}

/**
 * A 🤫 card an action offers (partner-clues spec §12.1, §12.2): nothing is sent until the host presses 📤 Send on it,
 * after checking who gets it. Kept on the host's computer only, never in the session or the live state viewers get.
 */
export interface CardOffer {
  /** What offered it, as the log says it ("Goblin: 🤫 Card for whoever set it off"): never what's on the card. */
  from: string;
  /** `from` with a secret board-game space not revealed yet as “? (secret)”, where that differs: what one window says. */
  quiet?: string;
  /** A copy of the card. */
  slide: Slide;
  /** One of the 🤫 Cards (Game.cards), by id: 📤 Send sends it by reference (marked · out, ↻ Send again after an edit). */
  saved?: Id;
  /** Who it starts with (the host can change it): players' ids. */
  to: string[];
  until: 'round' | 'host';
}

/**
 * A 💯 Change the score button's card (MERGES-3-SPEC §S): a Score with "Host confirms as a card", or a kind (steal, swap,
 * set, multiply), pressed in a list other than a wheel slice's or a die face's. It waits under what ran it until the host
 * confirms or skips it (the host panel's score cards, offered.svelte.ts). Kept on the host's computer only.
 */
export interface ScoreOffer {
  /** The button's id: pressing it again replaces its card where it waits (a ▶ Spend's never: each is its own step). */
  button: Id;
  /** What it does to the score. */
  action: ScoreAction;
  /** What the score log and the card's heading call it ("Thief: Steal $200"). */
  reason: string;
  /** `reason` in one window's words, where that differs (a secret space, a 🔒 token, a hidden object). */
  quiet?: string;
  /** Who it starts with (whoever set it off): the host changes it on the card. */
  targets: string[];
  /**
   * The step the press was part of (a ▶ Spend, a landing's ▶ Run all): the card shows only while that step is in the
   * log (holdScores). A landing's button pressed alone has none: its card is the move's that landed (offersIn).
   */
  step?: string;
}

/** RPG rounds: the party a button's "party" means: the one standing on its object's screen, else the followed one. */
function partyOf(ctx: RunContext) {
  if (!ctx.st) return undefined;
  return (ctx.at ? partyOn(ctx.st, ctx.at) : undefined) ?? activeParty(ctx.st);
}

/** Who a "Host picks who" button goes to (whoFor), and by which step of the rule; `ask`: nobody yet, the card asks. */
export type WhoFor = { by: 'picked' | 'selected' | 'turn'; ids: Id[] } | { by: 'ask'; ids: [] };

/**
 * Who a button set to "Host picks who" (`who: 'ask'`, or none) goes to (HOST-UX-SPEC 4.3, the owner's answer 3): the
 * players picked on its card (`picked`), when the host picked some there; else the selected players; else whose turn it
 * is, when the round takes turns (a board game; an adventure with Players take turns), and, given `here` (the players on
 * an object's screen), only when they're among them; else nobody: the card asks, "Everyone here" one of its choices.
 * Never everyone by itself. Only players still in the game. The labels (→ Bob) and the runs read it, so they can't differ.
 */
export function whoFor(game: Game, session: Session, selected: readonly Id[], opts: { picked?: readonly Id[] | null; here?: readonly Id[] } = {}): WhoFor {
  const live = (ids: readonly Id[] | null | undefined) => (ids ?? []).filter((id) => session.players.some((p) => p.id === id));
  const picked = live(opts.picked);
  if (picked.length) return { by: 'picked', ids: picked };
  const sel = live(selected);
  if (sel.length) return { by: 'selected', ids: sel };
  const up = upKind(game, session) === 'turn' || rpgTurns(game, session) ? whosUp(game, session) : undefined;
  if (up && (!opts.here || opts.here.includes(up))) return { by: 'turn', ids: [up] };
  return { by: 'ask', ids: [] };
}

/**
 * What a "Host picks who" button adds to its name, so the host sees who before pressing (HOST-UX-SPEC 4.3): " → Bob",
 * " → Ann, Bob", or " → ?" while it would ask; past `most` names, the first `most` and a count, " → Ann, Bob +6" (the
 * button stays short: who is picked shows filled on the card's names row, and the button's tooltip can name them all).
 * Players' names only, never a secret.
 */
export function whoArrow(session: Pick<Session, 'players'>, w: WhoFor, most = 2): string {
  if (w.by === 'ask') return ' → ?';
  const names = w.ids.map((id) => session.players.find((p) => p.id === id)?.name ?? '?');
  return ` → ${names.slice(0, most).join(', ')}${names.length > most ? ` +${names.length - most}` : ''}`;
}

/** Whether a button goes by "Host picks who" (whoFor): it acts on players, and its maker left who to the host. */
export const picksWho = (a: Action, game?: Game): boolean => ((a as { who?: Who }).who ?? 'ask') === 'ask' && needsPlayers(a, game);

/** The players an action applies to. */
export function targets(ctx: RunContext, who: Who | undefined): string[] {
  const all = ctx.session.players.map((p) => p.id);
  switch (who ?? 'ask') {
    case 'all':
      return all;
    case 'party':
      if (ctx.bs) {
        // Board games: the player the button is for (who moved, the ones picked on a space's card), else whoever's turn it is.
        if (ctx.chosen?.length) return ctx.chosen;
        const cur = ctx.bs.order[ctx.bs.turn];
        return cur ? [cur] : [];
      }
      return ctx.st ? (partyOf(ctx)?.members ?? []) : ctx.selected.length ? ctx.selected : all;
    case 'selected':
      return ctx.selected;
    case 'picker': {
      // Whoever's up (stored as 'picker'): the board's picker, a board game's turn (read from the session, so a wheel
      // slice's button, which runs without the board's state but for its board moves, aims at the turn too).
      const up = whosUp(ctx.game, ctx.session);
      return up ? [up] : [];
    }
    case 'ask':
      return ctx.chosen?.length ? ctx.chosen : ctx.selected;
  }
}

/**
 * Who a 🤫 card action's card starts with (the host can change it before it goes): whoever set it off (the players the
 * button is for: picked on its card, the item's user, who the spin was for, who landed), the party, nobody yet (the
 * host picks), or everyone but whoever set it off. With nobody known to have set it off (a spin or a roll nobody was
 * tagged for), "everyone else" starts with nobody too: everyone would include the very player it's not for.
 */
export function cardTargets(ctx: RunContext, who: CardWho | undefined): string[] {
  const trigger = targets(ctx, 'ask');
  switch (who ?? 'trigger') {
    case 'trigger':
      return trigger;
    case 'party':
      return targets(ctx, 'party');
    case 'ask':
      return [];
    case 'others':
      return trigger.length ? ctx.session.players.map((p) => p.id).filter((id) => !trigger.includes(id)) : [];
  }
}

/**
 * A board-game move a wheel slice, a die face or a token's Spend can hold, as a space's list does: ↔ Move ±N spaces,
 * ⏭ Skip next turn, 🔁 Roll again (MERGES-3-SPEC §B). Run from a slice or face, only these get the board.
 */
export const isBoardMove = (a: Action): a is Extract<Action, { do: 'steps' | 'skip' | 'again' }> => a.do === 'steps' || a.do === 'skip' || a.do === 'again';

/**
 * A wheel slice's or a die face's buttons: not 📍 Send to a space / zone, which only a space's own buttons can run (its
 * picker of each board round's spaces is a build of its own; in one window it could name a secret space). The editor
 * never offers it there; a game file edited by hand may have it. The board moves (isBoardMove) are kept: in a
 * board-game round they move whoever the spin was for, else whose turn it is.
 */
export function outcomeActions(list: readonly Action[] | undefined): Action[] {
  return (list ?? []).filter((a) => a.do !== 'goto');
}

/**
 * Run `run` as a step that may put score cards up (a ▶ Spend, a landing's or an object's ▶ Run all), holding them until
 * the step is taken: each then belongs to it (ScoreOffer.step), so an Undo of the step takes the card off with it. With
 * no step taken (nothing else changed), they're put up as they are. `offer`: where they wait (RunContext.offerScore).
 */
export function holdScores<T>(session: Session, offer: RunContext['offerScore'], run: (offer: RunContext['offerScore']) => T): T {
  if (!offer) return run(undefined);
  const top = session.actionLog?.at(-1)?.id;
  const held: ScoreOffer[] = [];
  const out = run((o) => void held.push(o));
  const now = session.actionLog?.at(-1)?.id;
  for (const o of held) offer(now && now !== top ? { ...o, step: now } : o);
  return out;
}

/** What a Score action does: its effect (steal, swap, set, multiply, dice total), else its plain points. */
export function scoreEffect(a: Extract<Action, { do: 'score' }>): ScoreAction {
  return a.effect ?? { kind: 'addPoints', amount: a.amount };
}

/**
 * Whether a Score action is a card (Host confirms as a card, or an effect, which is always one): on a wheel slice or die
 * face the host confirms it in the tool's box, it's never a button; in any other list its button puts the card up to
 * wait under what ran it (MERGES-3-SPEC §S).
 */
export function onCard(a: Action): a is Extract<Action, { do: 'score' }> {
  return a.do === 'score' && (!!a.card || !!a.effect);
}

/** A slice's or face's When it lands list, its buttons (in order; a ⏱️ countdown among them): not its score cards. */
export const outcomeButtons = (list: readonly Action[] | undefined): Action[] => outcomeActions(list).filter((a) => !onCard(a));

/** A slice's or face's When it lands list, its score cards (in order). */
export const outcomeCards = (list: readonly Action[] | undefined): Extract<Action, { do: 'score' }>[] => outcomeActions(list).filter(onCard);

/** What a score change says ("+$500", "Steal $300", "Bankrupt (score → 0)"): a card's and a Score button's words. */
export function scoreWords(e: ScoreAction, sym: string): string {
  switch (e.kind) {
    case 'addPoints':
      return `${e.amount >= 0 ? '+' : '−'}${formatPoints(Math.abs(e.amount), sym)}`;
    case 'addRollTimes':
      return `+ dice total × ${e.multiplier}`;
    case 'multiplyScore':
      return e.factor === 2 ? 'Double score' : e.factor === 0.5 ? 'Halve score' : `Score × ${e.factor}`;
    case 'setScore':
      return e.amount === 0 ? 'Bankrupt (score → 0)' : `Set score to ${formatPoints(e.amount, sym)}`;
    case 'steal':
      return e.amount === 'all' ? 'Steal all points' : `Steal ${formatPoints(e.amount, sym)}`;
    case 'swapScores':
      return 'Swap scores';
  }
}

/**
 * Where an action's button is: a board space's landing or passing list, an off-board zone's list, or a token's Spend
 * (the words for who it's for).
 */
export type ActionOn = 'land' | 'pass' | 'zone' | 'use';

/**
 * What a card action's button says: who it's for, never what's on the card (the panel may be on stream). The same words
 * as the editor's "Who gets it" (ActionListEditor).
 */
function cardFor(who: CardWho, on?: ActionOn): string {
  switch (who) {
    case 'trigger':
      return on === 'land'
        ? 'whoever landed there'
        : on === 'pass'
          ? 'whoever passes it'
          : on === 'zone'
            ? 'whoever’s in it'
            : on === 'use'
              ? 'whoever uses it'
              : 'whoever set it off';
    case 'party':
      return on === 'land' || on === 'pass' || on === 'zone' ? 'whoever’s turn it is' : 'the party';
    case 'ask':
      return 'a player you pick';
    case 'others':
      return 'everyone else';
  }
}

/** A map screen's 👁 Show / 🙈 Hide in words: "Show Cave on the map", "Hide Cave from the map". */
const mapWords = (kind: 'reveal' | 'hide', name: string): string => (kind === 'reveal' ? `Show ${name} on the map` : `Hide ${name} from the map`);

/** A screen of the game's worlds by its ref: the world, map and screen (the given world first, when it has that map). */
function screenOf(game: Game, ref: { map: string; screen: string }, first?: World) {
  const world = first?.maps.some((m) => m.id === ref.map) ? first : game.worlds?.find((w) => w.maps.some((m) => m.id === ref.map));
  const found = world && findIn(world, ref);
  return world && found ? { world, ...found } : null;
}

/**
 * A 🚪 Go to a screen, or a 👁 Show / 🙈 Hide aimed at a map screen, in one window's words with the show at hand: the
 * screen's name once the party has stood on it (by the show's record of its world, whatever round is on: a world the
 * show hasn't entered has none), else "? (not visited)" (describeAction can't tell, so it says "a screen"): "Go to
 * ? (not visited)". A Show / Hide aimed at an object on a screen nobody has stood on names neither: "Hide an object
 * (? (not visited))". Undefined for any other button (and an object on a screen the party has stood on).
 */
export function screenTargetWords(game: Game, session: Pick<Session, 'worlds'>, a: Action): string | undefined {
  if (a.do === 'move') {
    const found = screenOf(game, a.to);
    return `Go to ${found ? screenSaid(session.worlds?.[found.world.id], found.map, found.screen, true) : 'a screen'}`;
  }
  if ((a.do === 'reveal' || a.do === 'hide') && a.object) {
    for (const world of game.worlds ?? []) {
      const o = objectsWhere(world).find((x) => x.el.id === a.object);
      if (o)
        return screenNamed(session.worlds?.[world.id], o.map, o.screen) ? undefined : `${a.do === 'reveal' ? 'Show' : 'Hide'} an object (${UNSEEN_SCREEN})`;
    }
    return undefined;
  }
  const sc = showScreen(a);
  if (!sc || (a.do !== 'reveal' && a.do !== 'hide')) return undefined;
  const found = screenOf(game, sc);
  return mapWords(a.do, found ? screenSaid(session.worlds?.[found.world.id], found.map, found.screen, true) : 'a screen');
}

/**
 * A button's words where the host panel shows them with the show at hand (the tool's box, its kept row, a slice's step):
 * describeAction's, but in one window (`hush`) a 🚪 Go to a screen or a Show / Hide of a map screen names the screen once
 * the party has stood on it, else "? (not visited)" (screenTargetWords).
 */
export const panelWords = (game: Game, session: Pick<Session, 'worlds'>, a: Action, hush: boolean, teams = false): string =>
  (hush && screenTargetWords(game, session, a)) || describeAction(game, a, undefined, teams, undefined, hush);

const names = (ctx: RunContext, ids: string[]) => nameList(ids.map((id) => ctx.session.players.find((p) => p.id === id)?.name ?? '?'));

// ---------- Needs a token (docs/HOST-UX-SPEC.md 4.5) ----------
// A button can need a token: it runs for a player who holds it (and with Uses it up, the same step takes it). One window
// never names a token the panel may not (a 🔒 one), and never says whether a player holds one: there a button asks only
// whom it's for, and says "Nobody here holds it" or "Bob uses a token: …".

/** The token a button needs, as the show has it (one made 🔒 or shown since included), or undefined. */
function neededField(game: Game, session: Session, a: Action) {
  return a.needs ? statFields(liveGame(game, session)).find((f) => f.id === a.needs!.token && f.type === 'number') : undefined;
}

/** Whether one window's panel may not name what it needs (a 🔒 token), so its words are masked. */
export function needsMasked(game: Game, session: Session, a: Action, hide: boolean): boolean {
  const f = neededField(game, session, a);
  return hide && !!f && !statSeenBy(f, PANEL_VIEWER);
}

/** What a button needs, in words: "🗝 Old key", "2 🎟 Tickets"; masked (one window, a 🔒 token): "a token". */
export function needsWhat(game: Game, session: Session, a: Action, hide: boolean): string {
  const f = neededField(game, session, a);
  if (!a.needs || !f) return 'a token';
  if (needsMasked(game, session, a, hide)) return 'a token';
  const qty = a.needs.qty ?? 1;
  return `${qty > 1 ? `${qty} ` : ''}${tokenHeading(f)}`;
}

/** What a button's name adds when it needs a token: ": needs 🗝 Old key" (nothing when it needs none). */
export const needsTail = (game: Game, session: Session, a: Action, hide: boolean): string => (a.needs ? `: needs ${needsWhat(game, session, a, hide)}` : '');

/** Who among `among` holds what a button needs (as many as it needs). */
export function needHolders(game: Game, session: Session, a: Action, among: readonly Id[]): Id[] {
  const f = neededField(game, session, a);
  if (!a.needs || !f) return [];
  const live = liveGame(game, session);
  const qty = a.needs.qty ?? 1;
  return among.filter((id) => statNumber(live, session, id, f) >= qty);
}

/**
 * Whether a button that needs a token can run, and for whom (HOST-UX-SPEC 4.5): `first`, whoever it's for now (picked
 * on its card, else selected, else whose turn it is); `rest`, the players it could be for (everyone on the screen, or
 * every player). The one holder among `first`, else among `rest`, uses it; two or more holders: it asks which (`ask`,
 * the holders, with its question); nobody: it says so. Masked (one window, a 🔒 token), only `first` counts and the
 * answer never tells who holds one: several, it asks whom it's for among them; one who doesn't, "Nobody here holds it".
 * With nobody in `first` while masked, `ask` is empty: whom it's for is asked as for any button.
 */
export type NeedsGate = { ok: true; holder?: Id } | { ok: false; text: string; ask?: Id[] };

export function needsGate(game: Game, session: Session, a: Action, first: readonly Id[], rest: readonly Id[], hide: boolean): NeedsGate {
  if (!a.needs) return { ok: true };
  if (!neededField(game, session, a)) return { ok: false, text: 'The token it needs no longer exists' };
  const what = needsWhat(game, session, a, hide);
  if (needsMasked(game, session, a, hide)) {
    if (!first.length) return { ok: false, text: 'Pick who it’s for first', ask: [] };
    if (first.length > 1) return { ok: false, text: 'Who is it for?', ask: [...first] };
    return needHolders(game, session, a, first).length ? { ok: true, holder: first[0] } : { ok: false, text: 'Nobody here holds it' };
  }
  // (Nobody it's for and nobody it could be for: whom it's for is asked, as for any button.)
  if (!first.length && !rest.length) return { ok: false, text: 'Pick who it’s for first', ask: [] };
  for (const among of [first, rest]) {
    const holders = needHolders(game, session, a, among);
    if (holders.length === 1) return { ok: true, holder: holders[0] };
    if (holders.length > 1) return { ok: false, text: `Who uses their ${what}?`, ask: holders };
  }
  return { ok: false, text: `Nobody here holds ${what}` };
}

/**
 * The words before a step that used (or showed) a needed token: "Bob uses 🗝 Old key: ", or "Bob has 🗝 Old key: " when
 * it isn't used up; masked, "Bob uses a token: ". `[text, quiet]`: the second is one window's, when that differs.
 */
export function needsStep(game: Game, session: Session, a: Action, holder: Id): [text: string, quiet: string] {
  const who = session.players.find((p) => p.id === holder)?.name ?? '?';
  const verb = a.needs?.uses ? 'uses' : 'has';
  return [`${who} ${verb} ${needsWhat(game, session, a, false)}: `, `${who} ${verb} ${needsWhat(game, session, a, true)}: `];
}

/**
 * Run `inner` as the step of a button whose needed token `holder` has: one undoable step, said "Bob uses 🗝 Old key:
 * <its own words>", that also takes the token when it's used up (taken after what it does, so a token it gives first
 * isn't what pays). `text` / `quiet`: the button's own words (quiet: one window's, when they differ).
 */
export function usingNeeds<T>(game: Game, session: Session, a: Action, holder: Id, text: string, quiet: string | undefined, inner: () => T): T {
  const [pre, preQuiet] = needsStep(game, session, a, holder);
  const f = neededField(game, session, a);
  let out!: T;
  const said = `${pre}${text}`;
  const hushed = `${preQuiet}${quiet ?? text}`;
  logged(
    session,
    said,
    () => {
      out = inner();
      if (a.needs?.uses && f) addStat(liveGame(game, session), session, holder, f, -(a.needs.qty ?? 1), 'spend');
    },
    game,
    hushed === said ? undefined : hushed,
  );
  return out;
}

/**
 * Whom a button that needs a token looks for its holder among, when its maker chose who (Everyone, The party, the
 * selected players, whoever's up: HOST-UX-SPEC 4.5): those picked (else selected) among the players it acts on first,
 * so a pick says whose token pays; then all of them. It still acts on all of them.
 */
export function needsAmong(ctx: RunContext, who: Who | undefined): [first: string[], rest: string[]] {
  const aimed = targets(ctx, who);
  const pick = (ctx.chosen?.length ? ctx.chosen : ctx.selected).filter((id) => aimed.includes(id));
  return pick.length ? [pick, aimed] : [aimed, []];
}

/**
 * The gate of a button that needs a token, run from anywhere (a board space's, a wheel slice's, a token's Spend…), with
 * whom it's for (`first`: picked or selected, else whose turn it is; `rest`: everyone on its screen, else every player;
 * a board game's knows no screen, so once someone is known it's only them, as its name's → Ann says), and whether its
 * holder is whom it runs for (a "Host picks who" button, or one acting on no player). Null: it needs none, or was
 * overruled.
 */
export function needsCheck(ctx: RunContext, a: Action): (NeedsGate & { forHolder: boolean }) | null {
  if (!a.needs || ctx.anyway) return null;
  const { game, session } = ctx;
  const who = (a as { who?: Who }).who ?? 'ask';
  const forHolder = !needsPlayers(a, game) || who === 'ask';
  const all = session.players.map((p) => p.id);
  const onScreen = ctx.st && ctx.at ? all.filter((id) => ctx.st!.positions[id]?.screen === ctx.at) : all;
  let first: string[];
  let rest: string[];
  if (forHolder) {
    first = ctx.chosen?.length ? ctx.chosen : ctx.selected.length ? ctx.selected : [];
    if (!first.length) {
      const up = upKind(game, session) === 'turn' || rpgTurns(game, session) ? whosUp(game, session) : undefined;
      if (up && onScreen.includes(up)) first = [up];
    }
    rest = ctx.bs && first.length ? [] : onScreen;
  } else [first, rest] = needsAmong(ctx, who);
  return { ...needsGate(game, session, a, first, rest, !!ctx.hide), forHolder };
}

/**
 * A button that needs a token, run from anywhere: its gate (needsCheck), and for a "Host picks who" button (or one acting
 * on no player) the holder is whom it runs for. Null: it needs none, or was overruled.
 */
function runNeeding(ctx: RunContext, a: Action, label: string | undefined, quiet: string | undefined): string | null {
  const gate = needsCheck(ctx, a);
  if (!gate) return null;
  if (!gate.ok) return gate.text;
  const { game, session } = ctx;
  const { forHolder } = gate;
  const holder = gate.holder!;
  const inner: RunContext = { ...ctx, anyway: true, ...(forHolder ? { chosen: [holder] } : {}) };
  const text = label ?? describeAction(liveGame(game, session), a, undefined, !!ctx.teams);
  let out = '';
  usingNeeds(game, session, a, holder, text, quiet, () => (out = runAction(inner, a, label, quiet)));
  // (For its holder, the step's words say who: "Bob uses 🗝 Old key: +$50". Else its own words say who it went to.)
  const [pre, preQuiet] = needsStep(game, session, a, holder);
  if (forHolder) return ctx.hide ? `${preQuiet}${quiet ?? text}` : `${pre}${text}`;
  return `${ctx.hide ? preQuiet : pre}${out}`;
}

/** What a board game tells the host when a button's token stops it: nobody holds it, so Shift+click overrules (HOST-UX-SPEC 4.5). */
export const overruleHint = (said: string): string => (said.startsWith('Nobody here holds') ? `${said} · Shift+click runs it anyway` : said);

/**
 * A "give or take an item" button of a game saved before tokens, as the token's change it is now (loading the game makes
 * it one: this is only for one not loaded yet).
 */
function itemAsToken(a: Extract<Action, { do: 'item' }>): Action {
  const n = Math.max(1, Math.round(Number(a.qty)) || 1);
  return { id: a.id, do: 'stat', field: a.item, op: 'add', amount: a.op === 'take' ? -n : n, ...(a.who ? { who: a.who } : {}) };
}

/** Whether an action needs players to act on (so the card asks for them first). */
/**
 * A "Move ±N spaces" action's steps after typing `typed` in its Spaces box while it goes `steps` (negative: back). A
 * negative number turns it round ("-4" going forward is back 4); never 0.
 */
export function typedSteps(steps: number, typed: number): number {
  const n = Math.round(typed) || 0;
  return (steps < 0 ? -1 : 1) * (n < 0 ? -1 : 1) * Math.max(1, Math.abs(n));
}

export function needsPlayers(a: Action, game?: Game): boolean {
  // (A game's or an opponent's token has one value: nobody to pick.)
  if (a.do === 'stat' && game?.statFields?.find((f) => f.id === a.field)?.owner) return false;
  // (A score card starts with whoever set it off, maybe nobody: the host picks on the card.)
  if (a.do === 'score' && (a.card || a.effect)) return false;
  if (a.do === 'steps' || a.do === 'skip' || a.do === 'again') return !!a.who && a.who !== 'party';
  // (A move with no Who, as older saves have it, is the party standing there, as runAction moves it.)
  return (
    a.do === 'stat' || a.do === 'item' || a.do === 'score' || (a.do === 'move' && (a.who ?? 'party') !== 'party') || (a.do === 'goto' && a.who !== 'party')
  );
}

/**
 * Whether an action gives a one-of-a-kind token to "Host picks who" or to the selected players (HOST-UX-SPEC 1.10): such
 * a button with more than one player to go to asks who first (uniqueAsk), never handing it to the first of them.
 */
export function givesUnique(a: Action, game?: Game): boolean {
  if (a.do !== 'stat' && a.do !== 'item') return false;
  const who = a.who ?? 'ask';
  if (who !== 'ask' && who !== 'selected') return false;
  const id = a.do === 'stat' ? a.field : a.item;
  const f = game ? statFields(game).find((x) => x.id === id) : undefined;
  if (!f?.unique || f.owner) return false;
  return a.do === 'stat' ? Number(a.amount) > 0 : a.op === 'give' && a.qty > 0;
}

/**
 * What a button that gives a one of a kind (givesUnique) tells the host instead of running, while it would go to more
 * than one player: "Pick who gets Crown first" (one window, a token viewers may not read: "Pick who it’s for first").
 * Null when it may run: it isn't one, or it goes to one player (or none: needsPlayers' "Pick who it’s for first").
 */
export function uniqueAsk(ctx: RunContext, a: Action): string | null {
  if (!givesUnique(a, ctx.game) || targets(ctx, 'who' in a ? a.who : undefined).length < 2) return null;
  const id = a.do === 'stat' ? a.field : a.do === 'item' ? a.item : '';
  const f = statFields(ctx.game).find((x) => x.id === id);
  if (!f) return null;
  return ctx.hide && !statSeenBy(authored(f), PANEL_VIEWER) ? 'Pick who it’s for first' : `Pick who gets ${f.name} first`;
}

/** A built-in cue's name, as 🔊 Sounds lists it ("Right", "Time's up"). */
const cueLabel = (key: CueKey): string => CUES.find(([k]) => k === key)?.[1] ?? key;

/**
 * A one-line description for buttons and the log ("HP −1", "Potion +2"). `on`: where its button is (cardFor); `teams`:
 * each player is a team (the built-in wheel is "Pick a team"); `secretIn`: one window, the board's state, so a Send to a
 * secret space hidden now in it says “? (secret)”. `hush` (one window's words, as with `secretIn`): a 🔒 token's
 * change is “a token changed” (statWords).
 */
export function describeAction(game: Game, a: Action, on?: ActionOn, teams = false, secretIn?: SpaceSeen, hush = !!secretIn): string {
  switch (a.do) {
    case 'stat': {
      // (One window: a host-only token is "a token changed", no name and no number.)
      const f = statFields(game).find((x) => x.id === a.field);
      const change = a.op === 'set' ? `= ${a.amount}` : `${a.amount >= 0 ? '+' : '−'}${Math.abs(a.amount)}`;
      return f ? statWords(f, change, hush ? PANEL_VIEWER : HOST_VIEWER) : `Token ${change}`;
    }
    case 'item':
      return describeAction(game, itemAsToken(a), on, teams, secretIn, hush);
    case 'score':
      return scoreWords(scoreEffect(a), game.settings.currencySymbol);
    case 'wheel': {
      const name = (id: string) => (id === PLAYER_WHEEL ? playerWheelName(teams) : (game.wheels.find((w) => w.id === id)?.name ?? 'wheel'));
      return `Spin ${[a.wheel, ...(a.also ?? [])].map(name).join(' + ')}`;
    }
    case 'dice':
      // (Saved dice by their name now: renaming them renames the button.)
      return `Roll ${(a.diceId && game.dice.find((d) => d.id === a.diceId)?.name) || a.dice}`;
    case 'popup':
      return a.talk ? '💬 Talk' : 'Show slide';
    case 'question':
      return 'Ask the question';
    case 'sound':
      // (A file's name is the host's own: one window says "Play a sound".)
      if (a.cue) return `Play the ${cueLabel(a.cue)} sound`;
      return hush ? 'Play a sound' : `Play ${game.media.find((m) => m.id === a.media)?.name ?? 'sound'}`;
    // Where it goes, and what it shows or hides and where (it may be on another screen than the stage shows).
    case 'move': {
      // (One window: never named here, which can't tell a screen the party has stood on: screenTargetWords can.)
      if (hush) return 'Go to a screen';
      const s = game.worlds
        ?.flatMap((w) => w.maps)
        .find((m) => m.id === a.to.map)
        ?.screens.find((x) => x.id === a.to.screen);
      return `Go to ${s?.name || 'a screen'}`;
    }
    case 'reveal':
    case 'hide': {
      const verb = a.do === 'reveal' ? 'Show' : 'Hide';
      if (a.next) return `${verb} the next hidden thing`;
      // (The board game's How to win: never its words, which may be a secret.)
      if (a.win) return `${verb} How to win`;
      // (A map screen: never named in one window's words, which can't tell a visited one from one nobody has found:
      // callers with the show at hand name a visited one, screenTargetWords.)
      const sc = showScreen(a);
      if (sc) return mapWords(a.do, hush ? 'a screen' : (screenOf(game, sc)?.screen.name ?? 'a screen'));
      // (Its card as viewers see it, never what's under it: “Show card 3”.)
      if (a.item) return `${verb} ${itemCard(game, a.item) ?? 'a slide item'}`;
      if (a.space) {
        const at = spaceRound(game, a.space);
        const s = at && spaceById(at, a.space);
        // (One window: a secret space is “? (secret)”: hidden now, by the board's state, else as it was made.)
        if (!s) return `${verb} a space`;
        const masked = secretIn ? spaceSaid(secretIn, s, true) : hush && startsHidden({ kind: 'space', round: at.id, space: s }) ? '? (secret)' : s.name;
        return `${verb} ${masked}`;
      }
      const at = a.object ? game.worlds?.flatMap(objectsWhere).find((o) => o.el.id === a.object) : undefined;
      // (One window: an unnamed picture, video or sound is named by what it is, never by its file.)
      return `${verb} ${at ? `${layerLabel(at.el, game, false, hush)} (${at.screen.name})` : 'an object'}`;
    }
    case 'shop':
      return `Open ${game.shops?.find((s) => s.id === a.shop)?.name ?? 'shop'}`;
    case 'timer':
      return `⏱️ Start ${a.seconds} s`;
    case 'note':
      return `📝 ${a.text}`;
    case 'goto': {
      const round = game.rounds.find((r) => r.mode === 'boardgame' && (a.zone ? r.zones.some((z) => z.id === a.zone) : r.spaces.some((s) => s.id === a.space)));
      const board = round?.mode === 'boardgame' ? round : undefined;
      const s = board && spaceById(board, a.space);
      return `Send to ${a.zone ? (board?.zones.find((z) => z.id === a.zone)?.name ?? 'a zone') : s ? (secretIn ? spaceSaid(secretIn, s, true) : s.name) : 'a space'}`;
    }
    case 'steps': {
      const n = Math.abs(a.steps);
      return `${a.steps < 0 ? 'Back' : 'Forward'} ${n} space${n === 1 ? '' : 's'}`;
    }
    case 'skip':
      return (a.turns ?? 1) > 1 ? `Skip ${a.turns} turns` : 'Skip next turn';
    case 'again':
      return 'Roll again';
    case 'card':
      return `🤫 Card for ${cardFor(a.to ?? 'trigger', on)}`;
  }
}

/**
 * What runs a 👁 Show the next hidden thing button: the host's screen (Play) sets `showNext` while it's up, Q's 👁 Show
 * next on what's on stage now. It returns how many are left hidden after it, or -1 when none was.
 */
export const stageHooks: { showNext?: () => number } = {};

/**
 * A slide item's card, as a button says it (“card 3”, “card 2 (blurred)”), from coveredItems: never where it is (its
 * round, space, token or object), so one window may show it.
 */
export function itemCard(game: Game, id: string): string | undefined {
  const where = coveredItems(game).find((x) => x.el.id === id)?.where;
  return where && `card ${where.slice(where.lastIndexOf('› Card ') + '› Card '.length)}`;
}

/**
 * A button's words for one window's step (its quiet text): describeAction's with `seen`, but a 🙈 Hide of a space is
 * “Hide ? (secret)”, as setSpaceShown says it: the space is hidden after the step. (Its button's label, before it, may
 * name a space viewers see.) With the show at hand (`session`), a 🚪 Go to a screen or a Show / Hide of a map screen
 * names the screen once the party has stood on it (screenTargetWords).
 */
export function stepWords(game: Game, a: Action, on: ActionOn | undefined, teams: boolean, seen: SpaceSeen, session?: Pick<Session, 'worlds'>): string {
  if (a.do === 'hide' && a.space && spaceRound(game, a.space)) return 'Hide ? (secret)';
  // (A screen: named once the party has stood on it, with the show at hand.)
  return (session && screenTargetWords(game, session, a)) || describeAction(game, a, on, teams, seen);
}

/** The board-game round a space is on. */
function spaceRound(game: Game, id: string): BoardGameRound | undefined {
  return game.rounds.find((r): r is BoardGameRound => r.mode === 'boardgame' && r.spaces.some((x) => x.id === id));
}

/**
 * Run one action. Returns a message for the host (what happened, or why not). `quiet`: the label with a secret board-game
 * space not revealed yet as “? (secret)”, where that differs: its steps, points and card offer keep both, and a single
 * window (`ctx.hide`) says the quiet one, whichever window it was run in.
 */
export function runAction(ctx: RunContext, a: Action, label?: string, quiet?: string): string {
  const { game, session, live } = ctx;
  if (a.do === 'item') return runAction(ctx, itemAsToken(a), label, quiet);
  // (A button that needs a token: for its holder, or it says why not. HOST-UX-SPEC 4.5.)
  const needing = runNeeding(ctx, a, label, quiet);
  if (needing !== null) return needing;
  const text = label ?? describeAction(liveGame(game, session), a, undefined, !!ctx.teams);
  /** What the host is told (on stream in one window). */
  const said = ctx.hide && quiet ? quiet : text;
  /** A step's two texts, with who it was for. */
  const step = (who: string) => [`${text}${who}`, quiet && `${quiet}${who}`] as const;
  // What it points at was deleted (or never chosen): say so instead of doing something odd.
  const gone = actionProblem(game, a, ctx);
  if (gone) return gone;
  switch (a.do) {
    case 'stat': {
      // (As the show has it: a token made up during it, or one shown on the plates, which viewers then see.)
      const live = liveGame(game, session);
      const f = statFields(live).find((x) => x.id === a.field);
      if (!f) return 'That token no longer exists';
      // A game's or an opponent's token has one value: written once, for nobody in particular.
      const one = !!f.owner;
      let who = one ? [GAME_OWNER] : targets(ctx, a.who);
      if (!who.length) return 'Pick who it’s for first';
      // A one-of-a-kind token goes to one player: who holds it (who keeps it), else the first picked. The others are
      // said, not given ("Bob has Mario: not given"): a button never takes it from anyone.
      const skips: string[] = [];
      if (f.unique && !one && (a.op === 'set' ? Number(a.amount) > 0 : a.amount > 0)) {
        const viewer = ctx.hide ? PANEL_VIEWER : HOST_VIEWER;
        const gets = uniqueHolder(live, session, f) ?? who[0];
        const holder = holderName(session, gets);
        for (const id of who)
          if (id !== gets) {
            const skip = statSeenBy(f, viewer, gets) ? `${holder} has ${f.name}: not given` : 'a token: not given';
            if (!skips.includes(skip)) skips.push(skip);
          }
        who = who.filter((id) => id === gets);
        if (!who.length) return skips.join(' · ');
      }
      // A button is a rule (a token's Spend is spending): one that never goes down from play isn't lowered by it.
      const source = ctx.source ?? 'rule';
      // (One window: a host-only token's step says "a token changed", unless the caller said it already.)
      // (Kept, so by the token as the game has it: one shown on the plates now may be hidden again when it's said.)
      const hushed =
        quiet ??
        (label === undefined && !statSeenBy(authored(f), PANEL_VIEWER)
          ? describeAction(baseGame(live), a, undefined, !!ctx.teams, undefined, true)
          : undefined);
      const shown = ctx.hide && hushed ? hushed : text;
      const forWho = one ? '' : ` (${names(ctx, who)})`;
      let down = false;
      let changed = 0;
      let held = false;
      logged(
        session,
        `${text}${forWho}`,
        () => {
          for (const id of who) {
            const now = statValue(live, session, id, f);
            if (a.op === 'add') {
              const d = addStat(live, session, id, f, a.amount, source);
              down ||= d < 0;
              changed += d ? 1 : 0;
              held ||= !d && a.amount < 0 && !!f.neverDown && floored(a.amount, Number(now) || 0, f, source) === 0;
              continue;
            }
            const to = clampStat(f, a.amount);
            // (Not for a player already there: storing a start value would count as a change, and an item used up for nothing.)
            if (JSON.stringify(now) === JSON.stringify(to)) continue;
            const by = Number(to) - (Number(now) || 0);
            if (f.neverDown && by < 0 && floored(by, Number(now) || 0, f, source) === 0) {
              held = true;
              continue;
            }
            setStat(session, id, f, a.amount);
            down ||= by < 0;
            changed++;
          }
        },
        undefined,
        hushed ? `${hushed}${forWho}` : undefined,
      );
      const skipped = skips.length ? ` · ${skips.join(' · ')}` : '';
      // Nothing changed because it never goes down from play: say so (no step was taken).
      if (held && !changed) return `${ctx.hide && !statSeenBy(f, PANEL_VIEWER) ? 'That token' : f.name} never goes down from play`;
      if (!changed && skips.length) return skips.join(' · ');
      // Damage (HP down…) from a rule, not from spending; not when nobody lost any (all at their min), nor for a token viewers
      // don't see (the sound would tell them a hidden one went down).
      if (down && hurts(source) && statSeenBy(f, STAGE_VIEWER)) blip(ctx.live, 'hurt');
      return one ? `${shown}${skipped}` : `${shown}: ${names(ctx, who)}${skipped}`;
    }
    case 'score': {
      if (a.card || a.effect) {
        // A card (MERGES-3-SPEC §S): it waits under what ran it for the host to pick who (whoever set it off to start
        // with) and confirm. Nothing changes until then.
        if (!ctx.offerScore) return 'Open its card to confirm this one';
        ctx.offerScore({
          button: a.id,
          // (A copy: the button edited in play, ⚙ Buttons…, never changes a card already up.)
          action: { ...scoreEffect(a) },
          reason: text,
          ...(quiet && quiet !== text ? { quiet } : {}),
          targets: cardTargets(ctx, 'trigger'),
        });
        return `${said}: confirm it on its card`;
      }
      const who = targets(ctx, a.who);
      if (!who.length) return 'Pick who it’s for first';
      // (Its quiet reason too: the 📜 Log and Undo say it in one window.)
      for (const e of applyScore(session, game, who, a.amount, label ?? 'Adventure')) if (label && quiet && quiet !== label) e.quiet = quiet;
      return `${said}: ${names(ctx, who)}`;
    }
    case 'wheel': {
      if (a.wheel === PLAYER_WHEEL) openPlayerWheel(live, session, !!ctx.teams);
      else {
        const w = game.wheels.find((x) => x.id === a.wheel);
        if (!w) return 'That wheel no longer exists';
        openWheel(live, session, w);
      }
      for (const id of a.also ?? []) addWheel(live, session, game, id, !!ctx.teams);
      return said;
    }
    case 'dice': {
      // Linked saved dice by their id (renamed, they still roll); else as typed: saved dice of that name, or standard
      // dice ("2d6").
      const preset = a.diceId ? game.dice.find((d) => d.id === a.diceId) : game.dice.find((d) => d.id === a.dice || d.name === a.dice);
      if (a.diceId && !preset) return 'Those dice no longer exist';
      if (preset) rollDice(live, session, preset);
      else {
        const d = parseDice(a.dice);
        if (!d) return `“${a.dice}” isn’t dice (try d20 or 2d6)`;
        rollDice(live, session, quickDice(d.sides, d.count, a.dice));
      }
      // (Dice as typed with results, HOST-UX-SPEC 3.4: the rows go with the roll, for whoever it's for; its total shown.)
      const o = live.overlay;
      if (o?.kind === 'dice') {
        delete o.results;
        if (!preset && a.results?.length) {
          o.results = JSON.parse(JSON.stringify(a.results));
          o.preset.showTotal = true;
          const who = ctx.chosen?.length ? ctx.chosen : ctx.selected;
          if (who.length) o.tagged = [...who];
        }
      }
      return said;
    }
    case 'popup': {
      // (A 💬 Talk is titled with its object's name: one window's host panel masks it while it's a secret, talkTitle.)
      const o = a.talk ? ctx.owner : undefined;
      live.overlay = {
        kind: 'popup',
        nonce: newId(),
        slide: JSON.parse(JSON.stringify(a.slide)),
        ...(o ? { title: o.name, from: { world: o.world, el: o.el } } : {}),
      };
      return said;
    }
    case 'question': {
      // One question at a time: another one waits until this one is judged and put away.
      if (askedUp(session)) return 'A question is up: judge it, then Next ▶ or ✕ Close';
      // (What asked it, as the button's step says it: "Riddle cat: Ask the question" is Riddle cat's.)
      const ownerOf = (t: string) => (t.endsWith(`: ${describeAction(game, a)}`) ? t.slice(0, -`: ${describeAction(game, a)}`.length) : t);
      const from = label === undefined ? 'Question' : ownerOf(text);
      const quietFrom = quiet && ownerOf(quiet);
      const r = game.rounds[session.currentRound];
      const bs = ctx.bs ?? (r?.mode === 'boardgame' ? session.boardgames?.[r.id] : undefined);
      const who = a.answers === 'trigger' ? cardTargets(ctx, 'trigger') : [];
      // (Whoever set it off, for its 🤫 cards' Goes to: kept only when it has some.)
      const setOff = a.cards?.length ? cardTargets(ctx, 'trigger') : [];
      const { id: _id, do: _do, question, answer, value, answers: _who, ...parts } = JSON.parse(JSON.stringify(a)) as typeof a;
      const askId = newId();
      logged(
        session,
        text,
        () => {
          // 🎁 Its reward, kept for the show by this firing (a ✔ after it's put away gives it too).
          if (parts.onRight?.length) session.askRewards = { ...(session.askRewards ?? {}), [askId]: parts.onRight };
          // (Its 🙈 covered pictures start covered at every firing: an earlier one's uncovering is forgotten.)
          coverSlidesAgain(session, [question, ...(parts.extraSlides ?? []), answer]);
          session.asked = {
            id: askId,
            at: Date.now(),
            round: session.currentRound,
            from,
            ...(quietFrom && quietFrom !== from ? { quiet: quietFrom } : {}),
            q: { questionSlide: question, answerSlide: answer, ...parts },
            ...(typeof value === 'number' ? { value } : {}),
            ...(who.length ? { who } : {}),
            ...(setOff.length ? { setOff } : {}),
            ...(bs ? { turn: turnKey(session.currentRound, bs) } : {}),
          };
        },
        undefined,
        quiet,
      );
      // (It goes over whatever was on air: a wheel or dice it came from goes, as before.)
      if (live.overlay && live.overlay.kind !== 'scoreboard') live.overlay = null;
      // ⚖ Rules' "Start the countdown when a question shows": its own seconds, else the game's (0: none). A clue's
      // countdown already running under it keeps going.
      const secs = parts.timerSeconds ?? game.settings.defaultTimerSeconds;
      const running = live.timer && live.timer.startedAt !== null && !live.timer.expired;
      if (game.settings.timerAutoStart && secs && secs > 0 && !running && session.asked?.id === askId) {
        startTimer(live, secs);
        live.timer!.ask = askId;
      }
      return said;
    }
    case 'sound': {
      // One window: never the file's name (a caller's quiet words, else "Play a sound").
      const shown = ctx.hide && !quiet && label === undefined ? describeAction(game, a, undefined, !!ctx.teams, undefined, true) : said;
      if (!a.cue) {
        if (!a.media) return 'No sound chosen';
        playSound(live, a.media, false, 1, undefined, 'sound');
        return shown;
      }
      // A built-in cue, as 🔊 Sounds has it: its file (the built-in sound where that's missing), at its volume.
      const media = cueMedia(game, a.cue);
      if (!media)
        return game.soundsOff?.[a.cue]
          ? `The ${cueLabel(a.cue)} sound is switched off in 🔊 Sounds`
          : `The ${cueLabel(a.cue)} sound has no file: choose one in 🔊 Sounds`;
      playSound(live, media, false, cueVolume(game, a.cue), hasBuiltin(a.cue) ? BUILTIN + a.cue : undefined, 'sound');
      return shown;
    }
    case 'move': {
      if (!ctx.world || !ctx.st) return 'Moves only work in RPG rounds';
      // The party: the one standing where the object is (only another one than the followed party needs naming).
      const party = partyOf(ctx);
      const other = party && party !== activeParty(ctx.st) ? party.members : undefined;
      const who = a.who === 'party' || !a.who ? other : targets(ctx, a.who);
      const st = ctx.st;
      const world = ctx.world;
      // (One window: with no words of the caller's, a screen the party hasn't stood on isn't named: screenTargetWords.)
      const masked = quiet ?? (label === undefined ? screenTargetWords(game, session, a) : undefined);
      const whom = ` (${who ? names(ctx, who) : 'party'})`;
      const q = masked && `${masked}${whom}`;
      logged(
        session,
        `${text}${whom}`,
        () => moveTo(game, st, world, a.to, { players: who, arriveAt: a.arrive, session }),
        undefined,
        q === `${text}${whom}` ? undefined : q || undefined,
      );
      return ctx.hide && masked ? masked : text;
    }
    case 'reveal':
    case 'hide': {
      const shown = a.do === 'reveal';
      if (a.next) {
        // (As Q does: the host's screen says what's on stage. Its own step, in its own words.)
        if (!shown) return 'Only 👁 Show can aim at the next hidden thing';
        const left = stageHooks.showNext?.() ?? -1;
        return left < 0 ? 'Nothing hidden on stage' : said;
      }
      if (a.win) {
        // The board-game round being played's How to win (MERGES-3-SPEC §W): tonight only, as the panel's 🏆 line does.
        const r = game.rounds[session.currentRound];
        const board = ctx.board ?? (session.phase === 'boardgame' && isBoardGame(r) ? r : undefined);
        if (!board) return 'How to win shows only in board-game rounds';
        if (!board.winNotes?.trim()) return 'This round has no How to win';
        logged(session, text, () => putShown(session, { kind: 'win', round: board }, shown), undefined, quiet);
        return said;
      }
      if (a.item) {
        const found = coveredItems(game).find((x) => x.el.id === a.item);
        if (!found) return 'That item no longer exists';
        // (A Hide covers it again: an item never takes false, so it's as it was made.)
        logged(session, text, () => putShown(session, { kind: 'item', el: found.el }, shown), undefined, quiet);
        return said;
      }
      if (a.space) {
        const board = ctx.board?.spaces.some((x) => x.id === a.space) ? ctx.board : spaceRound(liveGame(game, session), a.space);
        const s = board && spaceById(board, a.space);
        if (!board || !s) return 'That space no longer exists';
        const it = { kind: 'space' as const, round: board.id, space: s };
        // (One window: “? (secret)” while it's hidden on either side of the step, as setSpaceShown says it: a Show of one
        // hidden now, any Hide. The caller's words keep what comes before, the calling space's name.)
        const q = shown
          ? (quiet ?? `Show ${spaceSaid(spaceSeen(session, board.id), s, true)}`)
          : (quiet?.replace(`Hide ${s.name}`, 'Hide ? (secret)') ?? 'Hide ? (secret)');
        logged(session, text, () => putShown(session, it, shown), undefined, q === text ? undefined : q);
        return ctx.hide ? q : text;
      }
      const sc = showScreen(a);
      if (sc) {
        // A map screen's place on the viewers' map (never the stage): its world is this round's when it has that map.
        const at = screenOf(liveGame(game, session), sc, ctx.world);
        if (!at) return 'That screen no longer exists';
        if (at.map.visibility === 'hidden') return 'That map is hidden from viewers';
        const it = screenHideable(at.world.id, session.worlds?.[at.world.id], at.map, at.screen);
        // (One window: named only once the party has stood on it. A caller's quiet words say it already; with none, its
        // words are kept once the screen is named for viewers, else a caller's label gives way to words that don't name it.)
        const lg = liveGame(game, session);
        const named = screenTargetWords(lg, session, a);
        const q =
          quiet ??
          (named === describeAction(lg, a, undefined, !!ctx.teams)
            ? text
            : label === undefined
              ? named
              : describeAction(game, a, undefined, false, undefined, true));
        logged(session, text, () => putShown(session, it, shown), undefined, q === text ? undefined : q);
        return ctx.hide ? (q ?? text) : text;
      }
      // (On a look of its screen that isn't up now too: it counts when that look comes up.)
      const found = ctx.world && a.object ? (objectIn(ctx.world, ctx.st, a.object) ?? objectsWhere(ctx.world).find((x) => x.el.id === a.object) ?? null) : null;
      if (!ctx.world || !found) return 'Nothing to reveal';
      const it = { kind: 'object' as const, world: ctx.world.id, el: found.el };
      logged(session, text, () => putShown(session, it, a.do === 'reveal'), undefined, quiet);
      return said;
    }
    case 'shop':
      if (!a.shop) return 'No shop chosen';
      if (!game.shops?.some((s) => s.id === a.shop)) return 'That shop no longer exists';
      // The player it's for does the buying (the host can switch the buyer in the shop); nobody yet: the shop's box asks
      // who's buying (HOST-UX-SPEC 4.3), never the party's first by default.
      live.overlay = { kind: 'shop', nonce: newId(), shopId: a.shop, buyer: targets(ctx, 'ask')[0] };
      return said;
    case 'timer':
      startTimer(live, a.seconds);
      return said;
    case 'note':
      return a.text;
    case 'goto': {
      if (!ctx.board || !ctx.bs) return 'Sending works only in board-game rounds';
      const who = targets(ctx, a.who);
      if (!who.length) return 'Pick who it’s for first';
      const bs = ctx.bs;
      // (Out of a zone whose Leaving ends the turn, onto a space, HOST-UX-SPEC 3.4: whose turn it is has played it, so
      // they don't also roll and move. The space's buttons are listed, as a piece put there by hand.)
      const turn = currentPlayer(bs);
      const from = turn ? bs.positions[turn]?.zone : undefined;
      const ends = !!a.space && !!turn && who.includes(turn) && !!from && !!ctx.board.zones.find((z) => z.id === from)?.leaveEndsTurn;
      const [t, q] = step(` (${names(ctx, who)})`);
      logged(
        session,
        t,
        () => {
          sendTo(bs, who, { space: a.space, zone: a.zone });
          if (ends && turn && a.space) {
            markByHand(bs, turn, a.space);
            if (bs.last) bs.last = { ...bs.last, played: true };
          }
        },
        undefined,
        q || undefined,
      );
      return `${said}: ${names(ctx, who)}`;
    }
    case 'steps':
    case 'skip':
    case 'again': {
      if (!ctx.board || !ctx.bs) return 'This works only in board-game rounds';
      // (Unset: whoever's turn it is, as on a space.)
      const who = targets(ctx, a.who ?? 'party');
      if (!who.length) return 'Pick who it’s for first';
      const { board, bs } = ctx;
      let moved = '';
      const [t, q] = step(` (${names(ctx, who)})`);
      logged(
        session,
        t,
        () => {
          if (a.do === 'steps') moved = moveEach(board, bs, who, Math.round(a.steps) || 0, !!ctx.hide, spaceSeen(session, board.id), ctx.source === 'spend');
          else if (a.do === 'skip') skipTurns(bs, who, a.turns ?? 1);
          else bs.again = who[0];
        },
        undefined,
        q || undefined,
      );
      return `${said}: ${names(ctx, who)}${moved ? ` · ${moved}` : ''}`;
    }
    case 'card': {
      // Only offered: the host checks who gets it and presses 📤 Send in the panel (the owner's rule: nothing goes to a
      // phone but by the host's press). A copy, so editing the button later doesn't change a card already offered.
      // One pointing at a 🤫 Card offers that card (as the editor has it now) by reference: its Lasts wins when it says one,
      // else the card's own (MERGES-2-SPEC §K.2). (Deleted: actionProblem said so above.)
      if (!ctx.offerCard) return 'Cards can’t be sent from here';
      const to = cardTargets(ctx, a.to);
      const card = a.saved ? game.cards?.find((c) => c.id === a.saved) : undefined;
      if (a.saved && !card) return 'That card no longer exists';
      ctx.offerCard({
        from: text,
        ...(quiet && quiet !== text ? { quiet } : {}),
        slide: JSON.parse(JSON.stringify(card ? { background: card.background, elements: card.elements } : a.slide)),
        ...(card ? { saved: card.id } : {}),
        to,
        until: (a.until ?? (card ? card.until : undefined)) === 'host' ? 'host' : 'round',
      });
      // (Short: the offer in the panel says the rest, and a long toast would sit over it.)
      return said;
    }
  }
}

/**
 * Move each of `who` (a "Move ±N spaces", for one player or several). One at a time, but the board's shared state stays right:
 * the first fork any of them stopped at is the one to pick (a later move doesn't drop it), and the last move shown (the
 * mover's landing buttons, Roll again) stays the mover's, now made if they moved too. Returns what to tell the host
 * (`hide`: one window, “? (secret)” for a secret space not revealed yet).
 */
function moveEach(board: BoardGameRound, bs: BoardGameState, who: string[], steps: number, hide: boolean, seen: SpaceSeen, extra = false): string {
  // (What's left of the last move of a player removed from the show, kept only for the turn's earlier landings, is
  // nobody's (syncPlayers), so not one to keep: the move made now is the last.)
  const prior = bs.last && bs.order.includes(bs.last.playerId) ? bs.last : undefined;
  // (A piece put on its space by hand isn't anyone's move: its space wasn't passed, and the move made now is the last.
  // The turn stays played if it was, HOST-UX-SPEC 3.2.)
  const before = prior?.byHand ? undefined : prior;
  const played = !!prior?.played;
  const wasPlayed = turnPlayed(bs);
  // The mover's buttons from this turn (the spaces passed, and the one landed on: landing counts as passing) stay offered
  // after a "Back 3" from there, so a Start bonus passed on the way isn't lost by pressing that first.
  const kept = before && (before.turn ?? 0) === (bs.turns ?? 0) ? [...before.passed, ...(before.landed ? [before.landed] : [])] : [];
  // (One player too: someone else's fork waiting for a way stays; a mover's own is replaced by where they get to now, or
  // kept at a dead end.)
  const waiting = bs.fork;
  let fork = waiting && !who.includes(waiting.playerId) ? waiting : undefined;
  const lastOf: Record<string, BoardGameState['last']> = {};
  const said = who.map((id) => {
    // A dead end (no way on, or nothing behind Start): asked before moving, so the board is left exactly as it was (the
    // mover's own fork waiting for a way, the last move, Next turn's memory) and a token spent on it did nothing (it's
    // kept), whoever moved last. (A stop at a fork is a move: it asks which way.)
    const from = bs.positions[id]?.space;
    const n = clampSteps(steps);
    if (from && n) {
      const way = walk(board, from, n, undefined, bs.prev?.[id]);
      if (!way.path.length && !way.fork) {
        // (Not moved, so a fork of theirs still waits for a way.)
        if (waiting?.playerId === id) fork ??= waiting;
        return 'Nowhere to go from here';
      }
    }
    const line = movePlayer(board, bs, id, steps, undefined, hide, seen);
    if (bs.last && id === before?.playerId && kept.length) bs.last = { ...bs.last, passed: [...new Set([...kept, ...bs.last.passed])] };
    lastOf[id] = bs.last;
    fork ??= bs.fork;
    return line;
  });
  bs.fork = fork;
  bs.last = before ? (lastOf[before.playerId] ?? before) : bs.last;
  if (played && bs.last && !bs.last.byHand && !bs.last.played) bs.last = { ...bs.last, played: true };
  // (A token's ▶ Spend that moved: its move is an extra one, the turn's roll still to make unless it was made already,
  // HOST-UX-SPEC 3.4.)
  if (extra && bs.last && bs.last !== prior && !bs.last.byHand) bs.last = { ...bs.last, extra: true, ...(wasPlayed ? { played: true } : {}) };
  return said.join(' · ');
}
