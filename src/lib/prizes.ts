// 💠 Prizes (docs/JUST-SLIDES-SPEC.md, area G): a picture or a text box on a slide that gives a player a token
// (SlideElement.gives): a tile's question slides and its answer, a Slides round's slides, a Final's question and answer, a
// board game zone's screen (docs/HOST-UX-SPEC.md 2.4). It's the RPG screen's token pile on a tile: the same two facts (which token, how many), the
// same give (as many as fit, one undo step, quiet words for a 🔒 token: tokens.ts pileFits, pileStep). The host panel's
// Give group lists a prize only once viewers can see it (prizesHere): the panel is on stream in one window, so one named a
// moment early is a secret told. What was handed out is the show's (Session.prizes), by the item's id, under the tile's id
// or, off a tile, the moment's key (prizeHome); a prize taken stays taken however its tile or slide comes back.
import { seenAtOnce } from './buzz';
import { hiddenNow } from './hidden';
import { blip, tileToolUp, type Live } from './live';
import {
  getClue,
  isBoardGame,
  questionSlides,
  type Clue,
  type Game,
  type Gives,
  type Id,
  type PrizeGiven,
  type Session,
  type Slide,
  type SlideElement,
  type StatField,
} from './model';
import { whoPickedTile, whosUp } from './picker';
import { whoFor } from './actions';
import { askedUp, clueMarks, clueSlideIndex, wagerTile } from './session';
import { coverLabel, roundSlideOnStage, stageMoment } from './stageitems';
import { moveToken, pileFits, pileStep, tokenCount, tokenOf, uniqueOffer } from './tokens';
import { addToken, tokenDraft, tokenNamed } from './newtoken';
import { addStat, chipAtZero, holderName, logged, statNumber, statRoom } from './toolset';
import { allSlides } from './usage';
import { authored, baseGame, HOST_VIEWER, liveGame, PANEL_VIEWER, statSeenBy, tokenWords, type Viewer } from './visibility';

// ---------- The editor: what an item gives ----------

/** Make an item a prize that gives one of token `token` (another token: how many is kept), or no prize (null). */
export function setGives(el: SlideElement, token: Id | null): void {
  if (token) el.gives = { ...el.gives, token };
  else delete el.gives;
}

/** How many a prize gives (1 is left out, as repairGives keeps it). */
export function setGivesQty(el: SlideElement, n: number): void {
  if (!el.gives) return;
  const qty = Math.max(1, Math.round(n) || 1);
  const gives: Gives = { token: el.gives.token };
  if (qty > 1) gives.qty = qty;
  el.gives = gives;
}

export { tokenNamed };

/**
 * The token a prize made on a tile's slide gives: the player token of that name this game has (any case), else a new one
 * made as the New token box makes one from a picture (newtoken.ts: on the plates, one of a kind, in the next color), with
 * the picture `media` (none: no picture). `had`: it was there already. (No step of its own: inside the editor's.)
 */
export function newPrizeToken(game: Game, name: string, media?: Id): { f: StatField; had: boolean } {
  const was = tokenNamed(game, name);
  if (was) return { f: was, had: true };
  return { f: addToken(game, { ...tokenDraft({ kind: 'image', media }), name }), had: false };
}

/** Why what an item gives gives nothing (its token deleted, a stat, or not each player's own), or null: it's a prize. */
export function prizeProblem(game: Game, gives: Gives): string | null {
  const f = game.statFields?.find((x) => x.id === gives.token);
  if (!f) return 'that token no longer exists';
  if (f.type !== 'number') return 'that’s a stat, not a token';
  return f.owner ? 'that token isn’t each player’s own' : null;
}

/** Every item that gives token `token`, on any slide of the game (an Empty tile's too). */
export function givesOf(game: Game, token: Id): SlideElement[] {
  return [...new Set(allSlides(game, { empty: true }).flatMap(({ slide }) => slide.elements.filter((el) => el.gives?.token === token)))];
}

/**
 * A prize viewers may not have seen yet, so the 🏦 Bank holds it back in one window (docs/TOKEN-BANK-SPEC.md C.8; the
 * panel never names a prize before viewers can see it): some item on a slide gives token `f` (covered or not, its tile
 * played or not), it isn't a plain count (🎟 Tickets is on every plate and card at 0 from the start, so a card giving it
 * hides nothing by its name), and nobody holds any of it (in the game or taken out of it) nor was handed any of it as a
 * prize this show. Holds back a little too much (a prize shown on its tile and not given), never too little.
 */
export function prizeNotOut(game: Game, session: Session, f: StatField): boolean {
  if (f.owner || f.type !== 'number' || chipAtZero(f) || !givesOf(baseGame(game), f.id).length) return false;
  const live = liveGame(game, session);
  if ([...session.players, ...(session.removedPlayers ?? [])].some((p) => statNumber(live, session, p.id, f) !== 0)) return false;
  return !Object.values(session.prizes ?? {}).some((gs) => gs.some((g) => g.token === f.id));
}

/**
 * Left out of a list of tokens the panel names (the 🏦 Bank, ＋ Token… on a player's card), for `viewer`: a prize not out
 * yet (prizeNotOut) while the panel is on stream (one window, 🫣 Peek off). A 🔒 one masked there isn't: it names
 * nothing, and leaving it out would say something of whether anyone has it. The host's own eyes see every one.
 */
export const prizeHeldBack = (game: Game, session: Session, f: StatField, viewer: Viewer, holder?: Id): boolean =>
  viewer.kind !== 'host' && statSeenBy(f, viewer, holder) && prizeNotOut(game, session, f);

/** Token `token` is deleted: nothing on any slide of the game gives it any more. How many items did. */
export function dropGivesOf(game: Game, token: Id): number {
  const all = givesOf(game, token);
  for (const el of all) delete el.gives;
  return all.length;
}

// ---------- The show: what the Give group offers ----------

/** How many a prize gives in all: one of a one-of-a-kind token, whatever it says. */
export const prizeQty = (el: Pick<SlideElement, 'gives'>, f: StatField): number => (f.unique ? 1 : Math.max(1, Math.round(el.gives?.qty ?? 1) || 1));

/** What prize `item` gave so far this show, oldest first. */
export const prizeGiven = (session: Pick<Session, 'prizes'>, item: Id): PrizeGiven[] => session.prizes?.[item] ?? [];

/** How many of a prize (of token `f`) are still to give. */
export function prizeLeft(session: Pick<Session, 'prizes'>, el: SlideElement, f: StatField): number {
  const gone = prizeGiven(session, el.id).reduce((n, g) => n + (g.token === f.id ? g.n : 0), 0);
  return Math.max(0, prizeQty(el, f) - gone);
}

/** A prize on the slide on stage: the item, the token it gives as the show has it, and how many are left. */
export interface Prize {
  el: SlideElement;
  f: StatField;
  left: number;
}

/**
 * Where prizes are handed out now, and what their gives are noted under (PrizeGiven.clue): the open tile, by its id (its
 * question slides, and its answer once it's up); a Slides round's slide or a Final's question or answer, by the moment's
 * key (stageitems.ts stageMoment: no tile's id is one); a board game zone's screen while it's on (`zone:<id>`). `slide`:
 * the slide the round has on stage there (none at a Daily Double's splash, a partner clue's pick or a title card); `clue`:
 * the tile's. Never a 💰 Everyone wagers tile's nor the tiebreaker's, where nothing is handed out.
 */
export function prizeHome(game: Game, session: Session): { key: string; slide?: Slide; clue?: Clue } | undefined {
  if (session.phase === 'clue') {
    const clue = session.currentClue ? getClue(game, session.currentClue)?.clue : undefined;
    return clue && { key: clue.id, slide: roundSlideOnStage(session, game), clue };
  }
  if (session.phase === 'boardgame') {
    const round = game.rounds[session.currentRound];
    if (!isBoardGame(round) || session.intro) return undefined;
    const id = session.boardgames?.[round.id]?.zoneShown;
    const zone = id ? round.zones.find((z) => z.id === id) : undefined;
    return zone && { key: `zone:${zone.id}`, slide: zone.slide };
  }
  if ((session.phase !== 'slides' && session.phase !== 'final') || wagerTile(session, game)) return undefined;
  const slide = roundSlideOnStage(session, game);
  const key = slide && stageMoment(session, game);
  return key ? { key, slide } : undefined;
}

/**
 * The slide prizes are handed out from, while the stage draws it (a tile's own wheel or dice away). Something may be over
 * it: a pop-up, another tool, the Be right back card.
 */
function slideDrawn(game: Game, session: Session, live: Live): Slide | undefined {
  const home = prizeHome(game, session);
  return home?.slide && !(home.clue && tileToolUp(live, home.clue)) ? home.slide : undefined;
}

/**
 * The prizes on the slide on stage (prizeHome) that viewers see, or will once their entrance is over (`prizeArrived`), in
 * the slide's order: none at a Daily Double's splash or a partner clue's pick, nor while anything is over the stage, as viewers see none of the slide then (a question pop-up, any wheel or dice, the scores, a
 * shop, a slide pop-up, the Be right back card). Never one still under its cover, a secret item or a see-through one, nor
 * one whose token is gone or isn't each player's own.
 */
export function prizesDue(game: Game, session: Session, live: Live): Prize[] {
  const slide = live.cover || live.overlay || askedUp(session) ? undefined : slideDrawn(game, session, live);
  if (!slide) return [];
  return slide.elements.flatMap((el) => {
    const f = el.gives ? tokenOf(game, session, el.gives.token) : undefined;
    if (!f || f.owner || el.secret || !(el.opacity > 0) || hiddenNow(session, { kind: 'item', el })) return [];
    return [{ el, f, left: prizeLeft(session, el, f) }];
  });
}

/**
 * Viewers see the item: at once, as the phones' rule has it (seenAtOnce: a short delay is on its way in), or after a late
 * entrance once it's over (`shownFor`: seconds since that entrance began on the stage, see PrizeClock).
 */
export const prizeArrived = (el: SlideElement, shownFor: number): boolean =>
  seenAtOnce(el) || (!!el.entrance && shownFor >= el.entrance.delay + el.entrance.duration);

/** The prizes the host can hand out now: those on stage that viewers can see (prizesDue, prizeArrived). */
export const prizesHere = (game: Game, session: Session, { live, shownFor }: { live: Live; shownFor: (el: SlideElement) => number }): Prize[] =>
  prizesDue(game, session, live).filter((p) => prizeArrived(p.el, shownFor(p.el)));

/**
 * When each prize's entrance began on the stage (`at`, in ms), on one showing of a slide (`on`: prizeShowing). The stage
 * plays the entrances again each time the slide comes up, so another showing starts with none.
 */
export interface PrizeClock {
  on: string;
  at: Record<Id, number>;
}

/**
 * Which showing of a slide prizes are on the stage is on: another tile, visit, slide, its answer, another moment is another
 * one ('': none is drawn).
 */
export function prizeShowing(game: Game, session: Session, live: Live): string {
  const home = slideDrawn(game, session, live) && prizeHome(game, session);
  if (!home) return '';
  const clue = home.clue;
  return clue ? `${JSON.stringify(session.currentClue)} ${session.clueAt ?? 0} ${session.revealed ? 'a' : clueSlideIndex(session, clue)}` : home.key;
}

/**
 * The prizes whose entrance has begun on the stage, whatever is over it: as their slide comes up, the card on one
 * included; but as it's uncovered for one hidden outright, or a text box that types its letters (SlideView draws those then).
 * `all`: every item of that slide, a prize or not (the stage's 💠 Make it a token…, thingInSight).
 */
export function prizesEntering(game: Game, session: Session, live: Live, all = false): Id[] {
  const fromUncovered = (el: SlideElement) => el.cover?.look === 'hidden' || (el.kind === 'text' && el.entrance?.type === 'typewriter');
  return (slideDrawn(game, session, live)?.elements ?? [])
    .filter((el) => (all || el.gives) && !(fromUncovered(el) && hiddenNow(session, { kind: 'item', el })))
    .map((el) => el.id);
}

/**
 * The clock moved on to `now`, at showing `on` with the prizes `ids` (prizesEntering): one that left the stage is
 * forgotten, so it starts again when it's back. The same clock when nothing changed.
 */
export function prizeClock(was: PrizeClock, on: string, ids: readonly Id[], now: number): PrizeClock {
  const at = was.on === on ? was.at : {};
  if (was.on === on && ids.length === Object.keys(at).length && ids.every((id) => id in at)) return was;
  return { on, at: Object.fromEntries(ids.map((id) => [id, at[id] ?? now])) };
}

/** Seconds since prize `id`'s entrance began, at showing `on` (0: not on this showing yet). */
export const shownSecs = (clock: PrizeClock, on: string, id: Id, now: number): number => (clock.on === on && id in clock.at ? (now - clock.at[id]) / 1000 : 0);

/**
 * Who a prize goes to: the first player selected; else, on a tile, the one player marked right on this visit to it (every
 * ✔ lets go of the selection, so the group goes on naming them), else whoever picked the tile (a Daily Double's player, a
 * partner clue's picker); off a tile, in a board game, whose turn it is; else nobody (the group asks). Only a player still
 * in the game.
 */
export function prizeReceiver(game: Game, session: Session, selected: readonly Id[]): Id | undefined {
  const here = (id: Id | null | undefined): id is Id => !!id && session.players.some((p) => p.id === id);
  const first = selected.find(here);
  if (first) return first;
  if (session.phase === 'boardgame') return whosUp(game, session);
  const clue = session.phase === 'clue' && session.currentClue ? getClue(game, session.currentClue)?.clue : undefined;
  if (!clue) return undefined;
  const right = Object.entries(clueMarks(session, clue.id, session.clueAt ?? 0)).flatMap(([id, m]) => (m.right && here(id) ? [id] : []));
  if (right.length === 1) return right[0];
  const picker = whoPickedTile(session);
  return here(picker) ? picker : undefined;
}

/**
 * Who a token made in a show goes to (docs/HOST-UX-SPEC.md 2.6: the stage's 💠 Make it a token…), before the box asks:
 * on a tile, the prizes' rule (prizeReceiver: the first player selected, else the one just marked right, else whoever
 * picked it); anywhere else the one rule for "who" (HOST-UX-SPEC 4.3, whoFor): the first player selected, else whose
 * turn it is (a board game, an adventure that takes turns). Undefined: the box asks who.
 */
export function whoGets(game: Game, session: Session, selected: readonly Id[]): Id | undefined {
  if (session.phase === 'clue') return prizeReceiver(game, session, selected);
  return whoFor(game, session, selected).ids[0];
}

/**
 * Nothing is over the stage now, so viewers see what's on it: no pop-up question, no tool, scores, shop or slide pop-up
 * (`live.overlay`), no Be right back card (`live.cover`).
 */
export const stageClear = (session: Session, live: Live): boolean => !live.cover && !live.overlay && !askedUp(session);

/**
 * A picture or text box on the stage that viewers can see now, so the stage's 💠 Make it a token… may be offered on it
 * (HOST-UX-SPEC 2.6; the prizes' rule, as the new token's picture goes on the plates and into the Bank): nothing over the
 * stage, not under its cover, not 🙈 secret, not see-through, not still on its way in (`shownFor`: seconds its slide has
 * been up, prizeArrived). Never a shape, a video, a sound or a link.
 */
export function thingInSight(session: Session, live: Live, el: SlideElement, shownFor = Infinity): boolean {
  if (el.kind !== 'image' && el.kind !== 'text') return false;
  if (!stageClear(session, live) || el.secret || !(el.opacity > 0)) return false;
  return !hiddenNow(session, { kind: 'item', el }) && prizeArrived(el, shownFor);
}

/**
 * A picture placed in the editor on the slide the 💠 Give group hands out from (prizeHome), made a token in a show: it gives
 * that token from now on in this show (`el.gives`, on the show's own copy of its slide), noted as given to player `to`, so
 * the group lists it with its ✓, which takes it back (inside the step that makes it). Not on that slide, or a 💠 Prize
 * already (it keeps giving its own token): nothing.
 */
export function notePrizeMade(game: Game, session: Session, el: SlideElement, f: StatField, to: Id): void {
  const home = prizeHome(game, session);
  if (el.gives || !home?.slide?.elements.some((x) => x.id === el.id)) return;
  el.gives = { token: f.id };
  note(session, el.id, { clue: home.key, to, token: f.id, n: 1 });
}

// ---------- The words ----------

/**
 * `n` of a prize's token as `viewer` may read it: "Mario", "2 🎟 Tickets", or for a 🔒 one "a token", with its card's words
 * when it has a cover ("a token (3)": what viewers saw, so two can be told apart). `on`: the items of its slide.
 */
export function prizeWords(
  f: StatField | undefined,
  n: number,
  viewer: Viewer,
  to: Id | undefined,
  el?: SlideElement,
  on: readonly SlideElement[] = [],
): string {
  const words = tokenWords(f, n, viewer, to);
  return el?.cover && !(f && statSeenBy(f, viewer, to)) ? `${words} (${coverLabel(el, [...on])})` : words;
}

/**
 * A step's quiet words for one window, when it's of a 🔒 token (by the token as the game has it: the words are kept, and
 * the token may be hidden again by the time a redo row says them).
 */
const quietly = (f: StatField, n: number, to: Id, say: (what: string) => string): string | undefined =>
  statSeenBy(authored(f), PANEL_VIEWER, to) ? undefined : say(n === 1 ? 'A token' : 'Some tokens');

// ---------- One press ----------

/** Write down that `n` of `token` went from prize `item` (of the tile or moment `clue`: prizeHome) to player `to` (inside the give's step). */
function note(session: Session, item: Id, g: Omit<PrizeGiven, 'at'>): void {
  // (Each its own moment: what tells one give of a prize from the next.)
  const at = Math.max(Date.now(), (prizeGiven(session, item).at(-1)?.at ?? 0) + 1);
  // (Read back after the ??=: a write onto the value it assigned would be lost in play.)
  session.prizes ??= {};
  session.prizes[item] = [...(session.prizes[item] ?? []), { ...g, at }];
}

/** What came of a press on a prize: it's given; someone else holds the one of a kind (ask to move it); or it isn't (why). */
export type PrizePress = { did: 'given' } | { did: 'ask'; from: Id; text: string } | { did: 'none'; why?: string };

/**
 * A prize on the slide on stage (prizeHome) handed to player `to`, as one step: as many of it as they can carry, as an RPG pile is. A
 * one-of-a-kind token another player holds isn't moved here: it says who to ask about (tokens.ts uniqueOffer), and a yes
 * is movePrize; with `move` (a Shift+click), it is moved at once, as that yes.
 */
export function givePrize(
  game: Game,
  session: Session,
  el: SlideElement,
  to: Id,
  { viewer, live, move }: { viewer: Viewer; live?: Live; move?: boolean },
): PrizePress {
  const home = prizeHome(game, session);
  const f = el.gives ? tokenOf(game, session, el.gives.token) : undefined;
  if (!home || !f || f.owner || !session.players.some((p) => p.id === to)) return { did: 'none' };
  const left = prizeLeft(session, el, f);
  if (!left) return { did: 'none' };
  const offer = uniqueOffer(game, session, f, to, viewer);
  if (offer && move) {
    const why = movePrize(game, session, { item: el.id, clue: home.key }, offer.from, to, f, viewer, live);
    return why === null ? { did: 'given' } : { did: 'none', why };
  }
  if (offer) return { did: 'ask', ...offer };
  const room = pileFits(game, session, f, left, to, viewer);
  if (room.why !== undefined) return { did: 'none', why: room.why };
  const { fits } = room;
  const who = holderName(session, to);
  const text = `${tokenWords(f, fits, HOST_VIEWER)} to ${who}${fits < left ? ` (the most they can carry): ${left - fits} left` : ''}`;
  const quiet = quietly(f, fits, to, (what) => `${what} to ${who}`);
  pileStep(game, session, to, f, fits, [text, quiet], () => note(session, el.id, { clue: home.key, to, token: f.id, n: fits }), live);
  return { did: 'given' };
}

/** A prize still to give, by its item and its tile (or moment: prizeHome's key): what the strip's move question hands over on a yes. */
export type PrizeAsk = { item: Id; clue: Id };

/**
 * Prize `p` is still there to give: its tile is open (or its slide is on), and it has some left (a question left up in the
 * strip while the tile closed, or the prize went another way, asks nothing any more).
 */
export function prizeStands(game: Game, session: Session, p: PrizeAsk): boolean {
  const home = prizeHome(game, session);
  if (home?.key !== p.clue) return false;
  const slides = home.clue ? [...questionSlides(home.clue), home.clue.answerSlide] : home.slide ? [home.slide] : [];
  const el = slides.flatMap((s) => s.elements).find((e) => e.id === p.item);
  const f = el?.gives && tokenOf(game, session, el.gives.token);
  return !!el && !!f && prizeLeft(session, el, f) > 0;
}

/**
 * A prize of one-of-a-kind token `f` that player `from` holds, moved to `to` as one step, noting who it came from (its ✓
 * gives it back to them). Returns why not (in `viewer`'s words), or null when it's done.
 */
export function movePrize(game: Game, session: Session, p: PrizeAsk, from: Id, to: Id, f: StatField, viewer: Viewer, live?: Live): string | null {
  const who = holderName(session, to);
  let why: string | null = null;
  logged(
    session,
    `${tokenWords(f, 1, HOST_VIEWER)} to ${who}, from ${holderName(session, from)}`,
    () => {
      why = moveToken(game, session, from, to, f, 1, viewer);
      if (!why) note(session, p.item, { clue: p.clue, to, token: f.id, n: 1, from });
    },
    undefined,
    quietly(f, 1, to, (what) => `${what} to ${who}`),
  );
  if (!why && live) blip(live, 'pickUp');
  return why;
}

/** A given one-of-a-kind prize's ✓ gives it back to this player, who it was moved from (they're still in the game and can hold it). */
export function prizeGoesBackTo(game: Game, session: Session, g: PrizeGiven): Id | undefined {
  const f = tokenOf(game, session, g.token);
  if (!g.from || !f || g.from === g.to || !session.players.some((p) => p.id === g.from)) return undefined;
  return tokenCount(game, session, g.to, f) >= 1 && statRoom(liveGame(game, session), session, g.from, f) >= 1 ? g.from : undefined;
}

/**
 * A ✓ pressed: one give of prize `item` (the one made at `at`) taken back, as one step: as many as that player still
 * holds, up to what they were given, to nobody, or for one moved from another player, back to them. The prize is on offer
 * again. Returns what to tell the host (they hold none of it any more), or null.
 */
export function takePrizeBack(game: Game, session: Session, item: Id, at: number): string | null {
  const g = prizeGiven(session, item).find((x) => x.at === at);
  // (A player who left keeps what they hold.)
  if (!g || !session.players.some((p) => p.id === g.to)) return null;
  const forget = () => {
    const rest = prizeGiven(session, item).filter((x) => x.at !== at);
    if (rest.length) session.prizes![item] = rest;
    else delete session.prizes![item];
  };
  const f = tokenOf(game, session, g.token);
  const who = holderName(session, g.to);
  const n = f ? Math.min(g.n, Math.max(0, tokenCount(game, session, g.to, f) - Math.max(0, f.min ?? 0))) : 0;
  if (!f || !n) {
    logged(
      session,
      `${tokenWords(f, g.n, HOST_VIEWER)} on offer again: ${who} no longer has it`,
      forget,
      undefined,
      f ? quietly(f, 1, g.to, () => 'A token on offer again') : undefined,
    );
    return `${who} no longer has it: nothing taken back`;
  }
  const back = prizeGoesBackTo(game, session, g);
  const what = tokenWords(f, n, HOST_VIEWER);
  logged(
    session,
    back ? `${what} back to ${holderName(session, back)}, from ${who}` : `${what} back from ${who}`,
    () => {
      if (back) moveToken(game, session, g.to, back, f, 1);
      else addStat(liveGame(game, session), session, g.to, f, -n, 'transfer');
      forget();
    },
    undefined,
    quietly(f, n, g.to, (w) => `${w} back from ${who}`),
  );
  return null;
}

// ---------- What the rest of the show asks ----------

/** The gives from tile `clue`, oldest first. */
const givenFrom = (session: Pick<Session, 'prizes'>, clue: Id): PrizeGiven[] =>
  Object.values(session.prizes ?? {})
    .flat()
    .filter((g) => g.clue === clue)
    .sort((a, b) => a.at - b.at);

/** A prize was handed out from the open tile on this visit to it (and not taken back): Esc closes it as played. */
export const prizeGivenHere = (session: Pick<Session, 'prizes' | 'clueAt'>, clue: Id): boolean =>
  givenFrom(session, clue).some((g) => g.at >= (session.clueAt ?? 0));

/** This player was handed a prize on this visit to the open tile (and it wasn't taken back): Done doesn't ask about them. */
export const prizeGivenTo = (session: Pick<Session, 'prizes' | 'clueAt'>, clue: Id, player: Id): boolean =>
  givenFrom(session, clue).some((g) => g.to === player && g.at >= (session.clueAt ?? 0));

/** What was handed out from a tile, as a played tile's menu says it to `viewer`: "Mario to Ann, Peach to Bob and 2 more" ('' for nothing). */
export function prizesSaid(game: Game, session: Session, clue: Id, viewer: Viewer): string {
  const all = givenFrom(session, clue);
  const said = all.slice(0, 3).map((g) => `${tokenWords(tokenOf(game, session, g.token), g.n, viewer, g.to)} to ${holderName(session, g.to)}`);
  return said.join(', ') + (all.length > said.length ? ` and ${all.length - said.length} more` : '');
}
