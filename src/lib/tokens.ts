// 💠 Tokens (tokens spec §4): anything someone has a count of (Tickets, Lives, Gold, the Pot, Potions, a Helmet, Mario).
// The one way in for every screen: what a show's tokens are (liveGame: made up during it, shown or hidden on the plates),
// how many someone holds and wears, and the host's verbs on them, each one undoable step whose words never name a 🔒
// token in one window. Every token is a number stat (StatField), kept in Session.stats like any other; the UI never asks
// what a token used to be. Built on toolset.ts (the store) and actions.ts (what spending one runs).
import { type Id, type Game, type Session, type StatField } from './model';
import { blip, type Live } from './live';
import { describeAction, holdScores, runAction, screenTargetWords, type CardOffer, type RunContext, type ScoreOffer } from './actions';
import { spaceSeen } from './hidden';
import { tokenFrom, type TokenDraft } from './newtoken';
import { hurts } from './rules';
import {
  addStat,
  chipAtZero,
  clampStat,
  formatStat,
  holderName,
  logged,
  onPlatesNow,
  playerTokens,
  playStep,
  setStat,
  setWorn,
  statFields,
  statNumber,
  statRoom,
  stepping,
  tokenMax,
  uniqueHolder,
  uniqueSkip,
  wornCount,
} from './toolset';
import {
  authored,
  baseGame,
  liveGame,
  maskedTokenLabel,
  PANEL_VIEWER,
  STAGE_VIEWER,
  setStatWhere,
  statSeenBy,
  statWhere,
  statWords,
  tokenHeading,
  tokenWords,
  type Viewer,
} from './visibility';

export { authored, liveGame, maskedTokenLabel, revealedOnPlates, shownChoice, tokenFields, tokenHeading, tokenWords } from './visibility';
export { chipAtZero, onPlatesNow, setShown, setWorn, tokenMax, uniqueHolder, uniqueSkip, wornCount, wornTokens } from './toolset';

/** A token as the show has it (liveGame): the game's or one made up during it. */
export function tokenOf(game: Game, session: Session | null | undefined, id: Id | null | undefined): StatField | undefined {
  return id ? statFields(liveGame(game, session)).find((f) => f.id === id && f.type === 'number') : undefined;
}

/** How many of token `f` player `playerId` holds (a game's or an opponent's: its one value). */
export function tokenCount(game: Game, session: Session, playerId: string, f: StatField): number {
  return statNumber(liveGame(game, session), session, playerId, f);
}

/**
 * Whether a player's chip for token `f` is listed (their card, their menu): a plain count always (🎟 0); one held like a
 * thing (a Potion, a Helmet, Mario), or made up during the show, only while they hold some. `oneWindow` (the panel's on
 * stream): a 🔒 one always, so whether it's listed never says they hold some.
 */
export function chipShown(game: Game, session: Session, playerId: string, f: StatField, oneWindow = false): boolean {
  if (oneWindow && !statSeenBy(f, PANEL_VIEWER, playerId)) return true;
  return tokenCount(game, session, playerId, f) !== 0 || (chipAtZero(f) && !session.madeUp?.some((m) => m.id === f.id));
}

/**
 * What a token chip's menu and face go by (greyed items, "Give to Bob…" asking how many, the chip dragging), from how
 * many they hold (`n`) and wear (`worn`). For a chip `masked` on stream (one window, a 🔒 one): never its count, so none
 * of them tells 0, 1 or more, nor how many are worn (an action with none to move says so, in masked words).
 */
export function chipFacts(
  n: number,
  worn: number,
  masked: boolean,
  unique = false,
): { none: boolean; allWorn: boolean; noneWorn: boolean; many: boolean; drags: boolean } {
  // (Nor what kind it is: one of a kind asks how many too.)
  if (masked) return { none: false, allWorn: false, noneWorn: false, many: true, drags: true };
  return { none: n < 1, allWorn: worn >= n, noneWorn: worn < 1, many: n > 1 && !unique, drags: n > 0 };
}

/** How many of token `f` a player can still take: up to its max, and none of a one-of-a-kind token someone else holds. */
export function tokenRoom(game: Game, session: Session, playerId: string, f: StatField): number {
  const live = liveGame(game, session);
  return uniqueHolder(live, session, f, playerId) ? 0 : statRoom(live, session, playerId, f);
}

/** The 👁 menu item for token `id`: "👁 Show on the plates" when it isn't on them now, else "Hide from the plates". */
export const shownLabel = (game: Game, session: Session, id: Id): string => (onPlatesNow(game, session, id) ? 'Hide from the plates' : '👁 Show on the plates');

/**
 * A token made up during the show, as one step's part (run inside the step that gives it), kept in Session.madeUp, never
 * written to the game (💾 Keep for next time copies it there: keepToken). From a bare `name` (a pile with no token picked,
 * named after the object: the one made up tonight with that name, if any; else a count everyone sees on the player sheet,
 * not on the plates); from a New token box's `draft` (TokenBox, HOST-UX-SPEC 2.6), a whole token as the editor's box makes
 * one (newtoken.ts tokenFrom: its picture or emoji, one of a kind, on the plates, 🔒 host only, the next color free in
 * `game`). Its id is `mu_…`.
 */
export function makeUpToken(session: Session, name: string, symbol?: string): StatField;
export function makeUpToken(session: Session, draft: TokenDraft, game: Game): StatField;
export function makeUpToken(session: Session, from: string | TokenDraft, more?: string | Game): StatField {
  const named = (typeof from === 'string' ? from : from.name).trim() || 'Something';
  const had = session.madeUp?.find((f) => f.name === named);
  if (had) return had;
  // (Never an id an Undo left behind in what tonight's tokens were made from or kept as: a new token would take over that
  // picture, or write over that kept copy in the game.)
  const ids = new Set([...(session.madeUp ?? []).map((f) => f.id), ...Object.keys(session.madeFrom ?? {}), ...Object.keys(session.keptTokens ?? {})]);
  let n = 1;
  while (ids.has(`mu_${n}`)) n++;
  const symbol = typeof more === 'string' ? more : undefined;
  const f: StatField =
    typeof from === 'string'
      ? { id: `mu_${n}`, name: named, type: 'number', start: 0, min: 0, audience: 'sheet', display: 'counter', ...(symbol ? { symbol } : {}) }
      : { ...tokenFrom({ ...from, name: named }, liveGame(more as Game, session)), id: `mu_${n}` };
  session.madeUp = [...(session.madeUp ?? []), f];
  return session.madeUp.at(-1)!;
}

/** A token made up during this show (Session.madeUp): its menu has ✎ This token… and 💾 Keep for next time. */
export const madeTonight = (session: Pick<Session, 'madeUp'>, id: Id): boolean => !!session.madeUp?.some((f) => f.id === id);

/**
 * Why tonight's token `f` can't be one of a kind now: some of it with two players or more ("2 players hold it: bring it down
 * to one first"), or more than one with one player ("Ann holds 3: bring it down to one first"); null when it can.
 */
function uniqueRefused(game: Game, session: Session, f: StatField): string | null {
  const live = liveGame(game, session);
  const held = [...session.players, ...(session.removedPlayers ?? [])].map((p) => ({ p, n: statNumber(live, session, p.id, f) })).filter((h) => h.n > 0);
  if (held.length > 1) return `${held.length} players hold it: bring it down to one first`;
  if (held[0] && held[0].n > 1) return `${held[0].p.name} holds ${held[0].n}: bring it down to one first`;
  return null;
}

/**
 * ✎ This token…'s Save on tonight's token `id` (HOST-UX-SPEC 2.6): each change one step, in this order: its name ("Rename
 * tonight’s “Mushroom” to “Shroom”"), its emoji, one of a kind ("“Shroom”: one of a kind"), on the plates ("“Shroom”: on the
 * plates", or off), 🔒 host only ("“Shroom”: 🔒 host only"). A step of a 🔒 one (before or after) says only "A token
 * changed" in one window. One of a kind is refused while two players hold some (uniqueRefused): nothing changes then, and
 * that's returned; else null. (A name the game has is the box's to refuse: newtoken.ts draftProblem's `self`.)
 */
export function changeTonight(game: Game, session: Session, id: Id, draft: TokenDraft): string | null {
  const f = session.madeUp?.find((x) => x.id === id);
  if (!f) return null;
  if (draft.unique && !f.unique) {
    const why = uniqueRefused(game, session, f);
    if (why) return why;
  }
  const quiet = (hidden: boolean) => (hidden || statWhere(f) === 'hidden' ? 'A token changed' : undefined);
  const step = (text: string, change: (t: StatField) => void, hidden = draft.hidden) =>
    logged(session, text, () => change(session.madeUp!.find((x) => x.id === id)!), undefined, quiet(hidden));
  const name = draft.name.trim();
  if (name && name !== f.name) step(`Rename tonight’s “${f.name}” to “${name}”`, (t) => (t.name = name));
  const now = () => session.madeUp!.find((x) => x.id === id)!;
  const was = now().name;
  if (draft.look === 'emoji') {
    const symbol = (draft.symbol ?? '').trim();
    if (symbol !== (now().symbol ?? ''))
      step(symbol ? `“${was}”: its emoji ${symbol}` : `“${was}”: no emoji`, (t) => {
        if (symbol) t.symbol = symbol;
        else delete t.symbol;
      });
  }
  if (draft.unique !== !!now().unique)
    step(draft.unique ? `“${was}”: one of a kind` : `“${was}”: not one of a kind`, (t) => {
      if (draft.unique) t.unique = true;
      else delete t.unique;
    });
  const hidden = statWhere(now()) === 'hidden';
  // (Never a 🔒 one on the plates: they're on stream. Its tick waits while it's 🔒.)
  const plates = draft.onPlates && !draft.hidden;
  if (draft.hidden === hidden && plates !== !!now().onPlates && !hidden)
    step(plates ? `“${was}”: on the plates` : `“${was}”: off the plates`, (t) => {
      if (plates) t.onPlates = true;
      else delete t.onPlates;
    });
  if (draft.hidden !== hidden)
    step(
      draft.hidden ? `“${was}”: 🔒 host only` : `“${was}”: viewers see it`,
      (t) => {
        setStatWhere(t, draft.hidden ? 'hidden' : 'sheet');
        if (plates) t.onPlates = true;
        else delete t.onPlates;
      },
      true,
    );
  return null;
}

// (A holder taken out of the game too: they keep what they hold, see uniqueHolder.)
const nameOf = (session: Session, id: string): string => holderName(session, id);

/** Whose a token's change is, as its step says it: the player's (or team's) name, an opponent's, or none (the game's). */
function whose(session: Session, playerId: string, f: StatField): string | undefined {
  if (f.owner) return f.owner === 'opponent' ? f.opponent || undefined : undefined;
  return session.players.find((p) => p.id === playerId)?.name;
}

/**
 * Why `who` can't take more of token `f`: "Ann can’t carry any more Gold (at most 50)", or for one `viewer` doesn't see,
 * "Ann can’t take more of that" (neither the token nor its max, which would give their count away).
 */
export function fullWords(f: StatField, who: string, viewer: Viewer, playerId?: string): string {
  return statSeenBy(f, viewer, playerId)
    ? `${who} can’t carry any more ${f.name} (at most ${formatStat(f, tokenMax(f) ?? 0)})`
    : `${who} can’t take more of that`;
}

/** Why `who` can't give or spend `n` of token `f` (they have `have`, down to `lo`): masked for one `viewer` doesn't see. */
function shortWords(f: StatField, who: string, n: number, have: number, lo: number, viewer: Viewer, playerId: string, verb: string): string {
  if (!statSeenBy(f, viewer, playerId)) return `${who} doesn’t have that many`;
  return have <= lo ? `${who} has no ${tokenHeading(f)} to ${verb}` : `${who} has only ${have - lo} ${tokenHeading(f)} to ${verb}, not ${n}`;
}

/**
 * A one-of-a-kind token someone else holds, as the host's own ＋ or a drag offers it (tokens spec §4): "Bob has Mario:
 * move to Ann?" (in `viewer`'s words: "Bob has 🔒 Token 1: move to Ann?"), with who holds it. Null when it's free (then
 * giveToken gives it); on a yes, moveToken from `from` is the one step.
 */
export function uniqueOffer(game: Game, session: Session, f: StatField, to: string, viewer: Viewer = PANEL_VIEWER): { from: string; text: string } | null {
  const live = liveGame(game, session);
  const from = uniqueHolder(live, session, f, to);
  // (Held by someone taken out of the game: never taken from them, so no offer; giveToken says it isn't given.)
  if (!from || !session.players.some((p) => p.id === from)) return null;
  // (A 🔒 one: never who holds it, as bump says "Someone has that token".)
  if (!statSeenBy(f, viewer, from))
    return { from, text: `Someone else has ${maskedTokenLabel(live, f, viewer, f.name, from)}: move it to ${nameOf(session, to)}?` };
  return { from, text: `${nameOf(session, from)} has ${f.name}: move to ${nameOf(session, to)}?` };
}

/**
 * The host's own ＋ or − on a token (a chip, a card, a plate's menu), as one step: "Ann: Tickets +1", "Pot +50" (`playerId`:
 * GAME_OWNER, or any player, for a game or opponent token); in one window a 🔒 one's step says "Ann’s tokens changed".
 * Past "never goes down from play", never past its min or max; one of a kind someone else holds isn't given (see
 * uniqueOffer). Nothing changed: no step, and what to tell the host (by `viewer`'s eyes: a masked one isn't told the
 * number); else null. Going down plays the hurt sound (`live`). Every give by hand comes here (the Bank, ＋ 1 on a card
 * or in its menu, a token dropped on a card), so a one of a kind given takes its piles off the map here, in the give's
 * step (takeUniquePiles).
 */
export function giveToken(game: Game, session: Session, playerId: string, f: StatField, n = 1, viewer: Viewer = PANEL_VIEWER, live?: Live): string | null {
  // (Given by hand, a one of a kind takes its piles off the map in the same step: HOST-UX-SPEC 1.9.)
  return bump(game, session, playerId, f, Math.abs(n), viewer, live, f.unique ? () => takeUniquePiles(game, session, f) : undefined);
}

/** Names as a give says them: "Ann", "Ann and Bob", "Ann, Bob and Cy". */
export const andList = (names: readonly string[]): string =>
  names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : (names[0] ?? '');

/**
 * The host's ＋ for several players at once (the 🏦 Bank, docs/TOKEN-BANK-SPEC.md C.5): `n` of player token `f` for each
 * of `to` (players in the game), as one step: "🎟 Tickets +2: Ann, Bob and Cy" (a 🔒 one's quiet words: "Tokens
 * changed: Ann and Bob"). Each gets what fits under its max (one with room for fewer is named: "(Ann up to the max)");
 * one with no room at all (at the max, or one of a kind someone else holds) is left out. Nobody with room: no step. Returns who got some and who had no room, by id.
 */
export function giveMany(game: Game, session: Session, to: readonly string[], f: StatField, n = 1): { got: string[]; full: string[] } {
  const g = liveGame(game, session);
  const k = Math.max(1, Math.round(Math.abs(n)) || 1);
  const here = [...new Set(to)].filter((id) => session.players.some((p) => p.id === id));
  if (f.owner || f.type !== 'number') return { got: [], full: here };
  const full = here.filter((id) => tokenRoom(game, session, id, f) <= 0);
  const going = here.filter((id) => !full.includes(id));
  if (!going.length) return { got: [], full };
  const names = andList(going.map((id) => nameOf(session, id)));
  // (One with room for fewer than k gets what fits, and the step names them: "(Ann up to the max)".)
  const short = going.filter((id) => tokenRoom(game, session, id, f) < k);
  const capped = short.length ? ` (${andList(short.map((id) => nameOf(session, id)))} up to the max)` : '';
  const text = `${tokenHeading(f)} +${k}: ${names}${capped}`;
  // (By the token as the game has it: see bump.)
  const quiet = going.some((id) => !statSeenBy(authored(f), PANEL_VIEWER, id)) ? `Tokens changed: ${names}` : undefined;
  const got: string[] = [];
  logged(
    session,
    text,
    () => {
      for (const id of going) if (addStat(g, session, id, f, k, 'host')) got.push(id);
    },
    undefined,
    quiet,
  );
  return { got, full: [...full, ...going.filter((id) => !got.includes(id))] };
}

/** The host's own − on a token: giveToken the other way (the ones not worn go first). */
export function takeToken(game: Game, session: Session, playerId: string, f: StatField, n = 1, viewer: Viewer = PANEL_VIEWER, live?: Live): string | null {
  return bump(game, session, playerId, f, -Math.abs(n), viewer, live);
}

function bump(game: Game, session: Session, playerId: string, f: StatField, delta: number, viewer: Viewer, live?: Live, gave?: () => void): string | null {
  const g = liveGame(game, session);
  const who = whose(session, playerId, f);
  if (delta > 0) {
    const holder = uniqueHolder(g, session, f, playerId);
    if (holder) return `${statSeenBy(f, viewer, holder) ? `${nameOf(session, holder)} has ${f.name}` : 'Someone has that token'}: not given`;
  }
  let changed = 0;
  const by = `${delta > 0 ? '+' : '−'}${Math.abs(delta)}`;
  const text = `${who ? `${who}: ` : ''}${f.name} ${by}`;
  // (A step's quiet words by the token as the game has it: kept, they may be said after it's hidden again.)
  const quiet = statWords(authored(f), by, PANEL_VIEWER, who, playerId);
  logged(
    session,
    text,
    () => {
      changed = addStat(g, session, playerId, f, delta, 'host');
      // (Only when the give happened.)
      if (changed > 0) gave?.();
    },
    undefined,
    quiet === text ? undefined : quiet,
  );
  if (changed) {
    // (Not for a token viewers don't see: the sound would tell them a hidden one just went down.)
    if (changed < 0 && live && hurts('host') && statSeenBy(statFields(g).find((x) => x.id === f.id) ?? f, STAGE_VIEWER, playerId)) blip(live, 'hurt');
    return null;
  }
  // (Past its limit already, as after a Buy anyway: says where it is. A 🔒 one, masked: not the number.)
  const name = who ? `${who}’s ${f.name}` : f.name;
  const now = statNumber(g, session, playerId, f);
  const lim = delta > 0 ? tokenMax(f) : f.min;
  // (Masked: neither its name, nor the number, nor that it's at its min or max, which would give the count away: a min is
  // nearly always 0, and one of a kind's max says they hold it.)
  // (An opponent's: never whose, as the panel's "🔒 Token 2" for it doesn't say.)
  if (!statSeenBy(f, viewer, playerId))
    return delta > 0 ? (who && !f.owner ? fullWords(f, who, viewer, playerId) : 'That token can’t take more') : 'Nothing changed';
  return now === lim
    ? `${name} is already at its ${delta > 0 ? 'max' : 'min'} (${lim})`
    : `${name} is at ${now}, ${delta > 0 ? 'above its max' : 'below its min'} (${lim})`;
}

/**
 * ✎ Set… a token to `v` (within its min and max; one of a kind: 0 or 1), as one step: "Pot = 500", "a token changed" for
 * a 🔒 one in one window. One of a kind someone else holds isn't set to 1 (what to tell the host); else null.
 */
export function setToken(game: Game, session: Session, playerId: string, f: StatField, v: number, viewer: Viewer = PANEL_VIEWER): string | null {
  const g = liveGame(game, session);
  const value = Number(clampStat(f, Number(v) || 0));
  const holder = value > 0 ? uniqueHolder(g, session, f, playerId) : undefined;
  if (holder) return `${statSeenBy(f, viewer, holder) ? `${nameOf(session, holder)} has ${f.name}` : 'Someone has that token'}: not given`;
  const to = `= ${value}`;
  const who = whose(session, playerId, f);
  const text = `${who ? `${who}: ` : ''}${f.name} ${to}`;
  const quiet = statWords(authored(f), to, PANEL_VIEWER, who, playerId);
  logged(session, text, () => setStat(session, playerId, f, value), undefined, quiet === text ? undefined : quiet);
  return null;
}

/**
 * Move `n` of a player's token to another player (a drag between plates, Give to…), as one step: "Ann gives 2 🎟
 * Tickets to Bob" ("Bob’s tokens changed" in one window, for a 🔒 one). The ones not worn go first, and what
 * moves arrives not worn. Past "never goes down from play" (a move isn't play), but refused at the giver's min (0 when
 * it has none) or the receiver's max, with what to tell the host why (by `viewer`'s eyes). A game's or an opponent's
 * token is never moved. Null when it's done.
 */
export function moveToken(game: Game, session: Session, from: string, to: string, f: StatField, n = 1, viewer: Viewer = PANEL_VIEWER): string | null {
  const g = liveGame(game, session);
  const k = Math.max(1, Math.round(n) || 1);
  if (f.owner)
    return `${statSeenBy(f, viewer) ? tokenHeading(f) : 'That token'} is the ${f.owner === 'opponent' ? 'opponent’s' : 'game’s'}: nobody can give it`;
  if (from === to || !session.players.some((p) => p.id === to)) return null;
  const giver = nameOf(session, from);
  const taker = nameOf(session, to);
  const have = statNumber(g, session, from, f);
  const lo = f.min ?? 0;
  // (A 🔒 one: never who would give it, as its move question and its step don't say: "Bob doesn’t have that many" would
  // tell viewers Bob holds it.)
  if (have - k < lo) return statSeenBy(f, viewer, from) ? shortWords(f, giver, k, have, lo, viewer, from, 'give') : 'That token can’t move';
  // (A one-of-a-kind token: the giver holds it, so it's free to go.)
  if (statRoom(g, session, to, f) < k) return fullWords(f, taker, viewer, to);
  const say = (what: string) => `${giver} gives ${what} to ${taker}`;
  const text = say(tokenWords(f, k, { kind: 'host' }));
  // (A 🔒 one: never who gave it, as a one of a kind's move question doesn't say, and the same words for every kind, so
  // that it's one of a kind never shows: "Bob’s tokens changed".)
  const quiet = !statSeenBy(authored(f), PANEL_VIEWER, from) ? `${taker}’s tokens changed` : say(tokenWords(authored(f), k, PANEL_VIEWER, from));
  logged(
    session,
    text,
    () => {
      addStat(g, session, from, f, -k, 'transfer');
      addStat(g, session, to, f, k, 'transfer');
    },
    undefined,
    quiet === text ? undefined : quiet,
  );
  return null;
}

/**
 * How many of a pile of `amount` of token `f` player `playerId` can take now (an RPG screen's pile, a 💠 Prize on a
 * tile's slide): as many as they have room for. Or why none, in `viewer`'s words: "Bob has Mario: not given", "Ann can’t
 * carry any more Gold (at most 50)".
 */
export function pileFits(
  game: Game,
  session: Session,
  f: StatField,
  amount: number,
  playerId: string,
  viewer: Viewer,
): { fits: number; why?: undefined } | { why: string } {
  const skip = uniqueSkip(liveGame(game, session), session, f, playerId, viewer);
  if (skip) return { why: skip };
  const fits = Math.min(amount, tokenRoom(game, session, playerId, f));
  return amount > 0 && fits <= 0 ? { why: fullWords(f, nameOf(session, playerId), viewer, playerId) } : { fits };
}

/**
 * Hand over `fits` of token `f` (or of one made up inside the step) from a pile, as one step: the tokens, then `left()`
 * for the pile's own record. `words`: what the step says, and its quiet words for one window when those differ. It plays
 * the pick-up sound (`live`).
 */
export function pileStep(
  game: Game,
  session: Session,
  playerId: string,
  f: StatField | (() => StatField),
  fits: number,
  [text, quiet]: [text: string, quiet?: string],
  left: () => void,
  live?: Live,
): void {
  logged(
    session,
    text,
    () => {
      const t = typeof f === 'function' ? f() : f;
      addStat(liveGame(game, session), session, playerId, t, fits, 'transfer');
      left();
    },
    undefined,
    quiet,
  );
  if (live) blip(live, 'pickUp');
}

/**
 * A one-of-a-kind token `f` given by hand (the 🏦 Bank, ＋ 1 on a card or in its token menu, a token dropped on a card):
 * every pile of it on the map (an item object naming it, in any look of any screen, or dropped during play) of a world
 * this show has played is marked taken, as picking it up does, so its card no longer offers "✋ Ann picks up Mario". Call
 * it inside the give's own step: an Undo puts the piles back with the token. A pile of Gold, or of any counted token, is
 * never touched; nor is a prize picture on a tile (not a pile: its ✓ says where it went).
 */
export function takeUniquePiles(game: Game, session: Session, f: StatField): void {
  if (!f.unique) return;
  for (const w of game.worlds ?? []) {
    const st = session.worlds?.[w.id];
    if (!st) continue;
    for (const m of w.maps)
      for (const sc of m.screens) {
        const els = [sc.slide, ...(sc.variants ?? []).map((v) => v.slide)].flatMap((sl) => sl.elements).concat(st.added?.[sc.id] ?? []);
        for (const el of els) {
          const r = el.role;
          if (r?.class !== 'item' || r.item !== f.id || r.nothing || st.objects[el.id]?.taken) continue;
          (st.objects[el.id] ??= {}).taken = true;
        }
      }
  }
}

/**
 * ⬇ Drop `n` of a player's token here (a map round: a pile anyone can pick up), as one step: the ones not worn go first,
 * and `place` (inside the step) puts the pile on the screen. Refused at their min, with what to tell the host why. Returns
 * the words for the host (`hide`: one window, "Ann drops a token" for a 🔒 one), or the refusal.
 */
export function dropToken(
  game: Game,
  session: Session,
  playerId: string,
  f: StatField,
  n: number,
  place: () => void,
  { viewer = PANEL_VIEWER, hide = false }: { viewer?: Viewer; hide?: boolean } = {},
): { ok: true; text: string } | { ok: false; text: string } {
  const g = liveGame(game, session);
  const k = Math.max(1, Math.round(n) || 1);
  const name = nameOf(session, playerId);
  if (f.owner) return { ok: false, text: `${statSeenBy(f, viewer) ? tokenHeading(f) : 'That token'} can’t be dropped` };
  const have = statNumber(g, session, playerId, f);
  const lo = f.min ?? 0;
  if (have - k < lo) return { ok: false, text: shortWords(f, name, k, have, lo, viewer, playerId, 'drop') };
  const text = `${name} drops ${tokenWords(f, k, { kind: 'host' })}`;
  const quiet = `${name} drops ${tokenWords(authored(f), k, PANEL_VIEWER, playerId)}`;
  logged(
    session,
    text,
    () => {
      addStat(g, session, playerId, f, -k, 'transfer');
      place();
    },
    undefined,
    quiet === text ? undefined : quiet,
  );
  return { ok: true, text: hide && !statSeenBy(f, PANEL_VIEWER, playerId) ? quiet : text };
}

/**
 * Wear `n` more of a player's worn gear (StatField.wearable), or take them off (`on` false), as one step: "Ann wears ⛑
 * Helmet" ("Ann wears a token" in one window, for a 🔒 one). Never more than they have. Returns whether it changed.
 */
export function wearToken(game: Game, session: Session, playerId: string, f: StatField, on = true, n = 1): boolean {
  const g = liveGame(game, session);
  if (!f.wearable || f.owner) return false;
  const now = wornCount(g, session, playerId, f);
  const next = on ? Math.min(statNumber(g, session, playerId, f), now + Math.max(1, n)) : Math.max(0, now - Math.max(1, n));
  if (next === now) return false;
  const name = nameOf(session, playerId);
  const verb = on ? 'wears' : 'takes off';
  const text = `${name} ${verb} ${tokenHeading(f)}`;
  const quiet = `${name} ${verb} ${statSeenBy(authored(f), PANEL_VIEWER, playerId) ? tokenHeading(f) : 'a token'}`;
  logged(session, text, () => setWorn(session, playerId, f.id, next), undefined, quiet === text ? undefined : quiet);
  return true;
}

/** Take off `n` of a player's worn gear: wearToken the other way. */
export const unwearToken = (game: Game, session: Session, playerId: string, f: StatField, n = 1): boolean => wearToken(game, session, playerId, f, false, n);

/** Where a token's "Spending one does…" runs: as RunContext, less what spendToken fills in (who and how). */
export type SpendWhere = Omit<RunContext, 'game' | 'session' | 'chosen' | 'at' | 'source'> & {
  /** Who reads what it tells the host (a card unmasked with 👁 Show: the host's eyes). */
  viewer: Viewer;
};

/** What ▶ Spend says for a token: "▶ Use" for one that's kept when spent (worn gear), else "▶ Spend 1" (or N). */
export const spendLabel = (f: StatField): string => ((f.spendCost ?? 1) === 0 ? '▶ Use' : `▶ Spend ${f.spendCost ?? 1}`);

/**
 * ▶ Spend (▶ Use for one that's kept): player `playerId` spends `spendCost` of token `f` (none for kept gear) and what
 * "Spending one does…" (StatField.onUse) runs, as one undoable step, a spend (it gets past "never goes down from play",
 * and plays no hurt sound). Refunded when its buttons did nothing ("did nothing, so Ann keeps it"); one with no buttons
 * is simply spent. Outside an RPG round there's no world: a move or a reveal says it needs one. Its steps and what it
 * says never name a 🔒 token in one window (`w.hide`). Returns what to tell the host (null: nothing to spend).
 */
export function spendToken(game: Game, session: Session, playerId: string, f: StatField, w: SpendWhere): string | null {
  const g = liveGame(game, session);
  if (f.owner) return null;
  const name = nameOf(session, playerId);
  const cost = Math.max(0, f.spendCost ?? 1);
  const have = statNumber(g, session, playerId, f);
  const lo = f.min ?? 0;
  // (Kept gear needs one to use; anything else, what it costs, down to its min.)
  if (have < 1 || have - cost < lo) return shortWords(f, name, Math.max(1, cost), have, Math.min(lo, have), w.viewer, playerId, 'spend');
  const actions = f.onUse ?? [];
  // (Its quiet words, kept, by the tokens as the game has them: see bump.)
  const secret = !statSeenBy(authored(f), PANEL_VIEWER, playerId);
  const verb = cost ? 'spends' : 'uses';
  const what = cost ? tokenWords(f, cost, { kind: 'host' }) : tokenHeading(f);
  // (A 🔒 one's words are the same for every kind, as its ▶ Spend or use: never whether it's kept gear, nor its cost.)
  const qverb = secret ? 'spends or uses' : verb;
  const quietly = secret ? 'a token' : cost ? tokenWords(authored(f), cost, PANEL_VIEWER, playerId) : what;
  // (A 🤫 card it offers counts as doing something: the host sends it from the offer. So does a score card put up to
  // wait at the top of the panel, which keeps the token spent if the host skips it: MERGES-3-SPEC §S.5.)
  let offered = false;
  // "The party" is the party the player spending it is in (where they are), not the one viewers follow.
  const ctx: RunContext = {
    ...w,
    game,
    session,
    chosen: [playerId],
    at: w.st?.positions[playerId]?.screen,
    ...(w.offerCard ? { offerCard: (o: CardOffer) => ((offered = true), w.offerCard!(o)) } : {}),
    source: 'spend',
  };
  let said: string[] = [];
  let did = false;
  let idle = false;
  // (The newest step, by id: once the log is full, a step added trims the oldest, so its length says nothing.)
  const last = session.actionLog?.at(-1)?.id;
  // (A score card belongs to the Spend's step: an Undo of the Spend takes it off, as the token comes back.)
  holdScores(session, w.offerScore, (offerScore) => {
    if (offerScore) ctx.offerScore = (o: ScoreOffer) => ((offered = true), offerScore(o));
    logged(
      session,
      `${name} ${verb} ${what}`,
      () => {
        const before = JSON.stringify([session, w.live]);
        // (Its steps and points say it both ways, for one window: a 🔒 token, a 🔒 token it gives or takes, and in a board
        // game a Send to a secret space, never by name.)
        said = actions.map((a) => {
          const text = `${name} ${verb} ${what}: ${describeAction(g, a, 'use', !!w.teams)}`;
          const quiet = `${name} ${qverb} ${quietly}: ${screenTargetWords(g, session, a) ?? describeAction(baseGame(g), a, 'use', !!w.teams, w.board ? spaceSeen(session, w.board.id) : undefined, true)}`;
          return runAction(ctx, a, text, quiet === text ? undefined : quiet);
        });
        did = offered || JSON.stringify([session, w.live]) !== before;
        if ((did || !actions.length) && cost) addStat(g, session, playerId, f, -cost, 'spend');
      },
      undefined,
      secret ? `${name} ${qverb} ${quietly}` : undefined,
    );
    // Nothing changed (HP already full, nobody picked…): say so, as it isn't spent. (Notes only remind the host.)
    idle = actions.length > 0 && !did && actions.some((a) => a.do !== 'note');
    // (A 🔒 one used that changed nothing, kept gear with nothing to do: a step all the same, one that undoes nothing, as
    // one used up has. 🕘 History never tells them apart.)
    if (secret && !idle && !stepping() && session.actionLog?.at(-1)?.id === last)
      playStep(session, `${name} ${verb} ${what}`, 'spend', `${name} ${qverb} ${quietly}`);
  });
  const keeps = cost ? `, so ${name} keeps it` : '';
  // (Masked: one answer for every kind, kept gear or not.)
  if (!statSeenBy(f, w.viewer, playerId)) return idle ? 'It did nothing' : `${name} spends or uses a token`;
  if (idle) return `${tokenHeading(f)} did nothing${keeps} (${said.join(' · ')})`;
  return said.length ? said.join(' · ') : `${name} ${verb} ${what}`;
}

/** The tokens each player holds their own of, as the show has them (made up during it too): ＋ Token…, Convert. */
export const heldTokens = (game: Game, session: Session): StatField[] => playerTokens(liveGame(game, session));
