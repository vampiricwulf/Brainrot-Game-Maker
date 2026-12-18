// Runtime game logic: scores, score log with undo/redo, used tiles, round flow.
// Pure functions over plain objects so they're easy to test and to autosave.
import { ensureWorld, refindPositions } from './rpg';
import { ensureBoard, refindSpaces } from './boardgame';
import { savedBoardLists } from './boardlists';
import {
  cardSlides,
  describer,
  dropFromSends,
  partnerSendsToCards,
  type LegacyPartner,
  pairOnly,
  sidesOn,
  rivalIds,
  rivalPart,
  rivalsOn,
  raceOn,
  sideIds,
  guessOn,
  guessersNow,
  guessMates,
  wrongCost,
  syncSides,
  partnerPlayers,
  partnerVerdict,
  partnerReason,
  partnerRoles,
  partnerRules,
  noLoss,
  partnerShares,
  partSides,
  resetRecipients,
  startPartner,
  stealOn,
} from './partner';
import { missesFree, missesFreeNow } from './rules';
import { gainFor, rewardBadge, rewardParts, rewardSaid } from './rewards';
import { liveGame, panelViewer, type Viewer } from './visibility';
import { gainParts, gaveReward } from './gains';
import { placementPoints, placementTable, rankText, type Ranked } from './rank';
import { awardMovesPicker, firstPicker, nextInTurn, pickerPolicy, turnOrderOf } from './picker';
import { checkedCards, dropOverCards, dropPartnerCards, repairSentCards } from './sentcards';
import { isRevealKey, valueHidden } from './hidden';
import { clip } from './buzzproto';
import { scatter, type PlacedKind, type Spot } from './placement';
import { dealForViewers, repairDeal } from './deals';
import { allSlides } from './usage';
import {
  categoryLabel,
  clueOnRight,
  clueValue,
  FINAL_V1_ROUND_ID,
  finalName,
  formatPoints,
  getClue,
  isBoard,
  isBoardGame,
  isFinal,
  isRpg,
  isSlides,
  isWagerTile,
  MAX_POINTS,
  newId,
  objectButtons,
  playableClues,
  playsNoAnswer,
  questionSlides,
  repairElement,
  repairStatField,
  takesTyped,
  tokenActions,
  tokenNote,
  tokenObject,
  type Action,
  type BoardRound,
  type Category,
  type SlideElement,
  type Clue,
  type ClueRef,
  type ExtraSlide,
  type FinalAnswer,
  type FinalRound,
  type FinalState,
  type Gain,
  type Game,
  type Id,
  type PartnerState,
  type Player,
  type Round,
  type ScoreEvent,
  type AskedQuestion,
  type RevealKey,
  type Session,
  type Slide,
  type SlidesRound,
  type StatField,
  type StatValue,
  type TeamMember,
  type WagerSource,
  wagerFloor,
} from './model';

export function newSession(game: Game): Session {
  return {
    gameId: game.id,
    players: game.players.map((p) => ({ id: p.id, name: p.name, color: p.color, avatar: p.avatar, startScore: 0 })),
    used: {},
    currentRound: 0,
    phase: 'board',
    currentClue: null,
    revealed: false,
    scoreLog: [],
    redoStack: [],
    answerKey: newId().slice(0, 8),
  };
}

export function score(session: Session, playerId: string): number {
  const p = session.players.find((x) => x.id === playerId) ?? session.removedPlayers?.find((x) => x.id === playerId);
  let total = p?.startScore ?? 0;
  for (const e of session.scoreLog) if (!e.undone && e.playerId === playerId) total += e.delta;
  return total;
}

export function scores(session: Session): Record<string, number> {
  return Object.fromEntries(session.players.map((p) => [p.id, score(session, p.id)]));
}

/**
 * Add `amount` (negative to deduct) to each selected player. Returns the logged events.
 * With negative scores disallowed, a deduction stops at 0.
 */
export function applyScore(
  session: Session,
  game: Game,
  playerIds: string[],
  amount: number,
  reason: string,
  clueId?: string,
  /** Skip the no-negative-scores clamp (for deliberate effects like "Bankrupt" or swaps). */
  exact = false,
  /** Groups the events into one undo step; pass the same id to several calls to extend a step. */
  batchId = newId(),
): ScoreEvent[] {
  if (!Number.isFinite(amount) || amount === 0) return [];
  const events: ScoreEvent[] = [];
  for (const playerId of playerIds) {
    if (!session.players.some((p) => p.id === playerId)) continue;
    let delta = amount;
    if (!exact && !game.settings.allowNegativeScores && delta < 0) {
      delta = Math.max(delta, -Math.max(0, score(session, playerId)));
      if (delta === 0) continue;
    }
    const e: ScoreEvent = { id: newId(), ts: Date.now(), playerId, delta, reason, clueId, batchId, round: session.currentRound };
    session.scoreLog.push(e);
    events.push(e);
  }
  if (events.length) clearRedo(session);
  return events;
}

/** A new score change: nothing undone before it can be redone any more (a score or an RPG/board-game step). */
function clearRedo(session: Session): void {
  session.redoStack = [];
  session.actionRedo = [];
}

/** Set a player's score to an exact number (logged as a manual adjustment). */
export function setScore(session: Session, playerId: string, value: number): void {
  const delta = value - score(session, playerId);
  if (!delta) return;
  // Manual edits bypass the no-negative clamp: the host typed the number on purpose.
  session.scoreLog.push({ id: newId(), ts: Date.now(), playerId, delta, reason: 'Manual edit', round: session.currentRound });
  clearRedo(session);
}

/** One undo step: every event of a multi-player award shares it. */
export const stepOf = (e: ScoreEvent): string => e.batchId ?? e.id;

/** Points spent or earned inside a step (a shop that charges points): its Undo takes them back, never one of their own. */
export function inSteps(session: Session): Set<string> {
  return new Set((session.actionLog ?? []).flatMap((a) => a.score?.map((e) => e.id) ?? []));
}

/**
 * Undo the latest score change as one step: a multi-player award is reverted for everyone it touched.
 * Events of removed players are skipped, and so are those inside a step (inSteps: the step's own Undo takes them).
 * Returns the events undone (empty if there was nothing to undo).
 */
export function undo(session: Session): ScoreEvent[] {
  const here = new Set(session.players.map((p) => p.id));
  const folded = inSteps(session);
  const can = (e: ScoreEvent) => !e.undone && here.has(e.playerId) && !folded.has(e.id);
  let step: string | undefined;
  for (let i = session.scoreLog.length - 1; i >= 0 && step === undefined; i--) {
    const e = session.scoreLog[i];
    if (can(e)) step = stepOf(e);
  }
  if (step === undefined) return [];
  const events = session.scoreLog.filter((e) => can(e) && stepOf(e) === step);
  for (const e of events) {
    e.undone = true;
    session.redoStack.push(e.id);
  }
  follow(session, events);
  return events;
}

/**
 * What follows score events undone or counted again (`events`, already flipped): a Final's judgments, the picker, and a
 * switched verdict's earlier mark. (Counted again, a switch takes its earlier mark back before its own picker follows;
 * undone, after: so the picker ends where each step left it.)
 */
function follow(session: Session, events: ScoreEvent[]): void {
  // A 🏅 ranking counts whole and alone (its own rules, before the verdicts': followRank).
  followRank(session, events);
  events = events.filter((e) => !e.rank);
  // A mark a switch took back, counted again (📜 Log's ↩ Count again): the switch is taken back, as an Undo of it would,
  // so the mark never counts twice. (A switch switched in turn: the later one first, then the one it took back.)
  for (const e of events) {
    if (e.undone) continue;
    const chain = switchChain(session, e.id).filter((s) => !events.includes(s));
    for (const s of chain.reverse()) {
      s.undone = true;
      follow(session, [s]);
    }
  }
  followSwitch(
    session,
    events.filter((e) => !e.undone),
  );
  followFinals(session, events);
  followPicker(session, events);
  followSwitch(
    session,
    events.filter((e) => e.undone),
  );
}

/**
 * 🏅 Rank (applyRank): a ranking counts whole, and only one per key at a time. One of its events counted again (Redo,
 * 📜 Log's ↩ Count again) brings back the rest of it and takes back any other ranking of the same thing; one undone takes
 * all of it back, and the ranking it replaced (its `switched`) counts again while no other one of the same thing does.
 */
function followRank(session: Session, events: ScoreEvent[]): void {
  const stepEvents = (step: string) => session.scoreLog.filter((x) => stepOf(x) === step);
  for (const e of events) {
    if (!e.rank) continue;
    const key = e.rank.key;
    const step = stepOf(e);
    const mine = stepEvents(step);
    if (!e.undone) {
      for (const x of mine) x.undone = false;
      const ids = new Set(mine.map((x) => x.id));
      session.redoStack = session.redoStack.filter((id) => !ids.has(id));
      for (const x of session.scoreLog) if (x.rank?.key === key && stepOf(x) !== step) x.undone = true;
      continue;
    }
    for (const x of mine) x.undone = true;
    const was = mine.find((x) => x.switched?.length)?.switched ?? [];
    if (session.scoreLog.some((x) => x.rank?.key === key && !x.undone)) continue;
    const back = new Set(session.scoreLog.filter((x) => was.includes(x.id)).map(stepOf));
    for (const x of session.scoreLog) if (back.has(stepOf(x))) x.undone = false;
  }
}

/**
 * A switched verdict undone brings back the mark it took back (and its picker); counted again, takes it back again.
 * (Brought back only while the rest of its own step counts: one player's part of a step the host turned off in 📜 Log
 * stays off.)
 */
function followSwitch(session: Session, events: ScoreEvent[]): void {
  for (const e of events) {
    if (!e.switched?.length) continue;
    const was = session.scoreLog.filter((x) => e.switched!.includes(x.id) && x.undone !== !e.undone && (!e.undone || !stepOff(session, x, e.switched!)));
    for (const x of was) x.undone = !e.undone;
    // (Points moved to another player leave the picker as it is.)
    if (!e.gave) followPicker(session, was);
  }
}

/**
 * The counted switch that took back event `id`, with any switch between them (a ✔ that took back a ✘, then a ✘ that
 * took back the ✔): nearest first. Empty when no counted switch holds it (it's counted, or off on its own).
 */
export function switchChain(session: Pick<Session, 'scoreLog'>, id: Id, seen: Set<Id> = new Set()): ScoreEvent[] {
  // (Every switch that lists it, latest first: a switch undone brings the mark back, and a later one can take it again,
  // so the first one listing it may be off while a later one still holds it.)
  seen.add(id);
  for (let i = session.scoreLog.length - 1; i >= 0; i--) {
    const s = session.scoreLog[i];
    if (seen.has(s.id) || !s.switched?.includes(id)) continue;
    if (!s.undone) return [s];
    const rest = switchChain(session, s.id, seen);
    if (rest.length) return [s, ...rest];
  }
  return [];
}

/** The rest of event `x`'s step (leaving out `skip`) is all off, and not because a switch took it back. */
function stepOff(session: Session, x: ScoreEvent, skip: Id[]): boolean {
  const rest = session.scoreLog.filter((y) => y !== x && !skip.includes(y.id) && stepOf(y) === stepOf(x));
  return rest.length > 0 && rest.every((y) => y.undone && !switchChain(session, y.id).length);
}

/**
 * An award that made its player the picker: undone, the picker goes back; redone, again. Either way only while it's
 * still as the award left it (an old award counted again with 📜 Log's ↩ Count again doesn't take the board from whoever has it now).
 */
function followPicker(session: Session, events: ScoreEvent[]): void {
  for (const e of events) {
    if (!e.picker) continue;
    if (e.undone) {
      if (session.currentPickerId === e.picker.now) session.currentPickerId = e.picker.was;
    } else if (session.currentPickerId === e.picker.was) session.currentPickerId = e.picker.now;
  }
}

/** Redo the last undone step (all of its events). */
export function redo(session: Session): ScoreEvent[] {
  const events: ScoreEvent[] = [];
  while (session.redoStack.length) {
    const e = session.scoreLog.find((x) => x.id === session.redoStack[session.redoStack.length - 1]);
    // Undo pushes a step's ids together, so stop at the first id from another step.
    if (e && events.length && stepOf(e) !== stepOf(events[0])) break;
    session.redoStack.pop();
    if (!e) continue;
    e.undone = false;
    events.push(e);
  }
  // In the order they happened (the stack gives them back last first), so "Redid …" names them as "Undid …" did.
  events.reverse();
  follow(session, events);
  return events;
}

/**
 * ↷ Redo just this (📜 Log): the score step `step` counts again, its changes still waiting for Redo (a
 * part turned off with 📜 Log's ✕ Don't count stays off), and nothing else: the steps undone before it stay undone, still on the
 * redo list in their order. Returns its changes (empty: none were waiting). Check redoStepBlocker (timeline.ts) first.
 */
export function redoStep(session: Session, step: string): ScoreEvent[] {
  const waiting = new Set(session.redoStack);
  const events = session.scoreLog.filter((e) => stepOf(e) === step && waiting.has(e.id));
  if (!events.length) return [];
  const ids = new Set(events.map((e) => e.id));
  for (const e of events) e.undone = false;
  session.redoStack = session.redoStack.filter((id) => !ids.has(id));
  follow(session, events);
  return events;
}

/**
 * A ✍ clue's answer from `playerId` changed: their score changes on clue `clueId` that were undone (Ctrl+Z opened their
 * answer again) can't be redone any more, as they were for the words before.
 */
export function forgetRedo(session: Session, clueId: string, playerId: string): void {
  const gone = new Set(session.scoreLog.filter((e) => e.undone && e.clueId === clueId && e.playerId === playerId).map((e) => e.id));
  if (session.redoStack.some((id) => gone.has(id))) session.redoStack = session.redoStack.filter((id) => !gone.has(id));
}

/** Undo/restore one specific log entry (from the score log panel). */
export function toggleEvent(session: Session, eventId: string): void {
  const e = session.scoreLog.find((x) => x.id === eventId);
  if (!e) return;
  e.undone = !e.undone;
  session.redoStack = session.redoStack.filter((id) => id !== eventId);
  follow(session, [e]);
}

/**
 * Final judgments (a 💰 wager tile's too) follow their score changes being undone or restored. Only one judgment per player counts: undoing a
 * re-judge brings back the one it replaced, and the RIGHT / WRONG on screen is the judgment still counted (or none).
 */
function followFinals(session: Session, changed: ScoreEvent[]): void {
  for (const e of changed) {
    const states = finalsOf(session, e.clueId);
    if (!states.length) continue;
    const judgments = session.scoreLog.filter((x) => x.playerId === e.playerId && x.clueId === e.clueId);
    // Counted again: the player's other judgments stop counting. Undone: the one it replaced counts again.
    if (!e.undone) for (const x of judgments) x.undone = x !== e;
    else if (e.replaces) {
      const was = judgments.find((x) => x.id === e.replaces);
      if (was) was.undone = false;
    }
    const counted = judgments.filter((x) => !x.undone).at(-1);
    for (const f of states)
      if (counted) f.results[e.playerId] = (counted.right ?? counted.delta > 0) ? 'right' : 'wrong';
      else delete f.results[e.playerId];
  }
}

/** A player's name, including players removed mid-game. */
export function playerName(session: Session, playerId: string): string {
  return (session.players.find((p) => p.id === playerId) ?? session.removedPlayers?.find((p) => p.id === playerId))?.name ?? '?';
}

/** Players' names as one says them: "Ann", "Ann & Bob", "Ann, Bob & Cy". */
export function nameList(names: string[]): string {
  return names.length > 1 ? `${names.slice(0, -1).join(', ')} & ${names[names.length - 1]}` : (names[0] ?? '');
}

/** "+$200 × 3" for one undo step, or "score changes" when its players got different amounts (e.g. a swap). */
export function stepAmount(events: ScoreEvent[], sym: string): string {
  const d = events[0]?.delta ?? 0;
  if (!events.every((e) => e.delta === d)) return 'score changes';
  return `${d > 0 ? '+' : ''}${formatPoints(d, sym)}${events.length > 1 ? ` × ${events.length}` : ''}`;
}

/** A score event's reason as the host is told it: in a single window (`hide`), its quiet one (see ScoreEvent.quiet). */
export const reasonText = (e: Pick<ScoreEvent, 'reason' | 'quiet'>, hide: boolean): string => (hide && e.quiet) || e.reason;

/**
 * What a reward gave in an undo step's words (🕘 History, ↶ Undo's tooltip, the Undid and Redid toasts): the parts it
 * gave, as the panel may say them. In one window (`hide`, where they're on stream) a 🔒 part is left out for every
 * player alike, given or not: whether it was given (the player at its max, or someone holding one of a kind) never
 * shows (tokens spec §2). '' for none.
 */
function givenWords(live: Game, session: Session, e: ScoreEvent, hide: boolean): string {
  return rewardParts(live, { stats: gainParts(session, e) }, panelViewer(hide))
    .filter((p) => !p.hidden)
    .map((p) => p.text)
    .join(' · ');
}

/**
 * "+$200 × 3 (Alex, Sam & Jo) · Jeopardy! · Memes $200": what one undo step changed. `hide`: a single window, where a
 * reason says its quiet text. `game`: with it, what a question gave too (🎁; in one window never a 🔒 token: givenWords).
 */
export function describeStep(session: Session, events: ScoreEvent[], sym: string, hide = false, game?: Game): string {
  if (!events.length) return '';
  // (Worked out each time it's shown, never kept: so as the show has the tokens now, a token shown on the plates by name.)
  const live = game && liveGame(game, session);
  const gifts = live ? [...new Set(events.flatMap((e) => (e.gain ? [givenWords(live, session, e, hide)] : [])).filter(Boolean))] : [];
  const gift = gifts.length === 1 ? `🎁 ${gifts[0]}` : gifts.length ? '🎁 rewards' : '';
  const names = nameList(events.map((e) => playerName(session, e.playerId)));
  const why = reasonText(events[0], hide);
  // 🏅 A ranking: its places, best first ("🏅 Scenario 3: Cat 1st +4, Ann 2nd +3"), never a switched verdict.
  if (events[0].rank) {
    const results = events
      .filter((e) => e.rank)
      .map((e) => ({ id: e.playerId, place: e.rank!.place, points: e.delta }))
      .sort((x, y) => x.place - y.place);
    return rankText(why, results, (id) => playerName(session, id), sym);
  }
  // Points moved to another player: from whom ("+$200 (Sam → Alex)").
  if (events[0].gave) {
    const from = session.scoreLog.find((x) => events[0].switched?.includes(x.id));
    return `${stepAmount(events, sym)} (${from ? playerName(session, from.playerId) : 'someone'} → ${names})${why ? ` · ${why}` : ''}`;
  }
  // A switched verdict: the change it made to the score, and from which verdict to which ("+$400 (Ann, ✘ → ✔)").
  const net = events.length === 1 ? switchNet(session, events[0]) : null;
  if (net !== null) {
    const now = events[0].right ?? events[0].delta > 0;
    return `${net > 0 ? '+' : ''}${formatPoints(net, sym)}${gift ? ` · ${gift}` : ''} (${names}, ${now ? '✘ → ✔' : '✔ → ✘'})${why ? ` · ${why}` : ''}`;
  }
  // Misses cost nothing: what it would have taken ("✘ cost nothing (Ann, was −$200)").
  const stake = events[0].stake;
  if (stake && events.every((e) => e.delta === 0 && e.stake === stake)) {
    const many = events.length > 1 ? ` × ${events.length}` : '';
    return `✘ cost nothing${many} (${names}, was −${formatPoints(stake, sym)})${why ? ` · ${why}` : ''}`;
  }
  // (🎁 Worth no points: what it gave alone.)
  const amount = gift && events.every((e) => e.delta === 0) ? gift : `${stepAmount(events, sym)}${gift ? ` · ${gift}` : ''}`;
  return `${amount} (${names})${why ? ` · ${why}` : ''}`;
}

/**
 * `text` (describeStep's words of `events`) as ↷ Redo's tooltip and the Undid toast say it once the step is taken back: in
 * one window, on a tile whose value is "?" again, without the value ("+? (Ann) · Jeopardy! · Memes ? (row 3)"). A wager
 * isn't the tile's value: its amount stays. The 📜 Log keeps the true words: viewers saw the value when the points popped.
 */
export function undoneText(session: Session, game: Game, events: readonly ScoreEvent[], text: string): string {
  const e = events[0];
  const ref = e?.clueId ? findClueRef(game, e.clueId.replace(/^final:/, '')) : null;
  const at = ref && getClue(game, ref);
  if (!ref || !at || !valueHidden(session, at.round.id, at.clue)) return text;
  const [name, hidden] = [clueName(game, ref), clueNameHidden(game, ref)];
  // (Replaced by a function: as a string, a "$$" or "$&" in the maker's own words would be read as a pattern.)
  const hide = (s: string) => s.replaceAll(name, () => hidden);
  if (at.clue.type === 'dailyDouble' || isWagerTile(at.clue)) return hide(text);
  const right = e.right ?? e.delta > 0;
  const who = nameList(events.map((x) => playerName(session, x.playerId)));
  return `${right ? '+' : '−'}? (${who}) · ${e.reason.includes(name) ? hide(e.reason) : hidden}`;
}

/** Undo (or restore, if it's fully undone) a whole step from the score log. */
export function toggleStep(session: Session, step: string): void {
  const events = session.scoreLog.filter((e) => stepOf(e) === step);
  const undoing = events.some((e) => !e.undone);
  for (const e of events) e.undone = undoing;
  const ids = new Set(events.map((e) => e.id));
  session.redoStack = session.redoStack.filter((id) => !ids.has(id));
  follow(session, events);
}

// ---------- Players ----------

/**
 * Take a player out mid-game. They move to `removedPlayers` (their log entries stay) so restorePlayer can bring
 * them back with their score, and they drop out of the picker, the Daily Double and the final round. The picker
 * leaving: nobody picks, or with `game`, in a round played in seat order or alternately, the next seat (picker.ts).
 */
export function removePlayer(session: Session, playerId: string, game?: Game): void {
  const p = session.players.find((x) => x.id === playerId);
  if (!p) return;
  const policy = game && session.currentPickerId === playerId ? pickerPolicy(game, session.currentRound) : undefined;
  const order = turnOrderOf(session);
  const passTo = policy === 'seat' || policy === 'alternate' ? nextInTurn(order, playerId) : undefined;
  // (Only the Final being played: one left at its reveals catches up when the host goes back to it, see startFinal.)
  const f = session.phase === 'final' ? session.final : null;
  const inFinal = !!f?.players.includes(playerId);
  session.players = session.players.filter((x) => x.id !== playerId);
  session.removedPlayers = [...(session.removedPlayers ?? []), inFinal ? { ...p, inFinal, ...(f?.roundId ? { finalRound: f.roundId } : {}) } : p];
  if (session.currentPickerId === playerId) session.currentPickerId = passTo !== playerId ? passTo : undefined;
  if (session.dd?.playerId === playerId) session.dd.playerId = undefined;
  const pt = session.partner;
  if (pt) {
    // One of a side's others gone (with sides): they just leave it (the partner's side's lead too, while someone's left
    // on it to lead it). Picker vs everyone: the side follows who's in the game.
    const onSide = sidesOn(pt) && playerId !== pt.pickerId && (pt.partnerId !== playerId || !!pt.partnerSide?.length);
    if (onSide) {
      if (pt.partnerId === playerId) {
        pt.partnerId = pt.partnerSide!.shift();
        if (!pt.partnerSide!.length) delete pt.partnerSide;
      }
      syncSides(session, pt);
    }
    // The picker or the partner gone: back to choosing (the stage shows PARTNER UP! again). Their cards go to nobody.
    else if (pt.pickerId === playerId || pt.partnerId === playerId) {
      // (Sides: choosing starts again from scratch, the sides too, as for a pair.)
      if (pt.pickerId === playerId && sidesOn(pt)) {
        delete pt.pickerSide;
        delete pt.partnerSide;
      }
      if (pt.pickerId === playerId) delete pt.pickerId;
      delete pt.partnerId;
      delete pt.how;
      delete pt.member;
      pt.stage = 'pick';
      syncSides(session, pt);
      pairOnly(session, pt);
    }
    for (const [card, to] of Object.entries(pt.deal ?? {})) pt.deal![card] = to.filter((t) => t.seat !== playerId);
    // A card sent to them is taken back from them (one sent to others too stays with the others).
    dropFromSends(session, pt, playerId);
  }
  // The cards sent with 🤫 Send a card… or from a tile's panel, and a 🎭 deal's, keep their place (the deal their part):
  // left out while they're out (sentcards.ts cardsOut), back with a restore or an Undo, and the deal's counts never
  // change as someone leaves.
  if (f) {
    // Their wager and result stay (nothing reads them while they're out), so a restore brings them back.
    f.players = f.players.filter((x) => x !== playerId);
    f.order = f.order.filter((x) => x !== playerId);
    if (f.current === playerId) f.current = f.order.find((id) => !f.results[id]);
  }
}

/** Bring a removed player back (at the end of the list), score and all, and into the final round if they were in it. */
export function restorePlayer(session: Session, playerId: string): void {
  const removed = session.removedPlayers?.find((x) => x.id === playerId);
  if (!removed) return;
  const { inFinal, finalRound, ...p } = removed;
  session.removedPlayers = session.removedPlayers!.filter((x) => x.id !== playerId);
  session.players = [...session.players, p];
  // Picker vs everyone: back on the partner's side.
  if (session.partner?.sides === 'everyone') syncSides(session, session.partner);
  // Back into the Final they were taken out of, while it's the one being played.
  const f = session.phase === 'final' ? session.final : null;
  if (inFinal && f && (!finalRound || finalRound === f.roundId) && !f.players.includes(playerId)) {
    f.players = [...f.players, playerId];
    // Reveal order: lowest score first until the reveals start (as startFinal does), then at the end.
    const order = [...f.order, playerId];
    f.order = session.finalStep === 'reveal' ? order : order.sort((x, y) => score(session, x) - score(session, y));
  }
  // Taken out in another round, then put back here at the reveals (it took them off on the way back): back in too.
  if (f && session.finalStep === 'reveal') revealsFollowRoster(session, f);
}

/**
 * What one change in the in-game Players dialog did, for the undo history: "Renamed Player 1 to Alice", "Added Sam",
 * "Swapped Alice and Sam"… `before` and `after` are the players and the removed players around it.
 */
export function rosterChange(before: { players: Player[]; removed?: Player[] }, after: { players: Player[]; removed?: Player[] }): string {
  const was = new Map([...(before.removed ?? []), ...before.players].map((p) => [p.id, p]));
  const inBefore = new Set(before.players.map((p) => p.id));
  const inAfter = new Set(after.players.map((p) => p.id));
  const name = (p: Player) => p.name.trim() || 'a player';
  const gone = before.players.find((p) => !inAfter.has(p.id));
  if (gone) return `Removed ${name(gone)}`;
  const back = after.players.find((p) => !inBefore.has(p.id));
  if (back) return `${was.has(back.id) ? 'Restored' : 'Added'} ${name(back)}`;
  for (const p of after.players) {
    const old = was.get(p.id);
    if (old && old.name !== p.name) return `Renamed ${name(old)} to ${name(p)}`;
    if (old && old.color !== p.color) return `New color for ${name(p)}`;
  }
  const moved = after.players.filter((p, i) => before.players[i]?.id !== p.id);
  if (moved.length === 2) return `Swapped ${name(moved[0])} and ${name(moved[1])}`;
  return moved.length ? 'Reordered the players' : 'Changed the players';
}

// ---------- Flow ----------

/**
 * The game starts on round `index`: in seat order, the first seat picks, unless a player is ★ the picker already (the
 * host's choice before it started). Other rounds wait for who picks first (🏁 Roll-off: who picks, or ★).
 */
export function seatFirst(session: Session, game: Game, index = session.currentRound): void {
  const first = firstPicker(game, session, index);
  if (first && !session.players.some((p) => p.id === session.currentPickerId)) session.currentPickerId = first;
}

export function openClue(session: Session, ref: ClueRef, game?: Game): void {
  session.currentClue = ref;
  delete session.slide;
  session.revealed = false;
  // (📺 Show their answers is for one clue's answer: a new clue starts without it.)
  delete session.answerWall;
  session.phase = 'clue';
  const clue = game && getClue(game, ref)?.clue;
  session.dd = clue?.type === 'dailyDouble' ? { stage: 'splash', playerId: session.currentPickerId } : null;
  session.tilePicker = session.currentPickerId ?? null;
  session.clueAt = Date.now();
  session.openedAt = session.clueAt;
  session.partner = clue && partnerTonight(session, clue) ? startPartner(session, clue) : null;
  // (A clue opened afresh has sent nothing: a 🤝 send kept from an earlier time it was open isn't out again. ↶ Reopen
  // and Undo put a closed clue's back, toolset.ts openAgain.)
  dropPartnerCards(session);
}

/** A 🤝 partner clue that plays as one tonight (not while 🤝 Make them normal clues is on: then it's a normal clue). */
export function partnerTonight(session: Pick<Session, 'plainPartners'>, clue: Pick<Clue, 'type'> | null | undefined): boolean {
  return clue?.type === 'partner' && !session.plainPartners;
}

/**
 * The open clue is played by its own players, so nobody buzzes: a Daily Double (its player) or a 🤝 partner clue (the
 * picker and the partner, as far as they're chosen). `setup`: before its question shows (the Daily Double's splash, the
 * partner clue's PARTNER UP!). Null for any other clue, off a clue, and on a partner clue whose miss let the others
 * steal it (partnerSteal): it's everyone else's to answer then, as on any clue.
 */
export function ownPlayers(
  session: Pick<Session, 'phase' | 'dd' | 'partner'> & Partial<Pick<Session, 'scoreLog'>>,
): { kind: 'dd' | 'partner'; ids: Id[]; setup: boolean } | null {
  if (session.phase !== 'clue') return null;
  const dd = session.dd;
  if (dd) return { kind: 'dd', ids: dd.playerId ? [dd.playerId] : [], setup: dd.stage === 'splash' };
  const p = session.partner;
  if (p && !partnerSteal(session))
    // (Sides: everyone on either.)
    return {
      kind: 'partner',
      ids: [...new Set([p.pickerId, p.partnerId, ...(sidesOn(p) ? [...(p.pickerSide ?? []), ...(p.partnerSide ?? [])] : [])].filter((id): id is Id => !!id))],
      setup: p.stage === 'pick',
    };
  return null;
}

/**
 * The open 🤝 partner clue's steal (partner-clues spec §8.3): its ✘ Missed let everyone else answer it (the buzzers open
 * for them, or the host picks who steals), the two locked out. Open while that miss stands (ScoreEvent.steal: an Undo of
 * it closes the steal, a Redo opens it again) until the clue closes. `out`: the two (Solo: the picker); `by`: who stole
 * it (marked right on the clue since it opened, and not one of the two). Null with no steal.
 */
export function partnerSteal(session: Pick<Session, 'phase' | 'partner'> & Partial<Pick<Session, 'scoreLog'>>): { out: Id[]; by?: Id } | null {
  const p = session.phase === 'clue' ? session.partner : null;
  if (!p || p.stage === 'pick' || !session.scoreLog) return null;
  const since = p.at ?? 0;
  const mine = session.scoreLog.filter((e) => !e.undone && e.clueId === p.clue && e.ts >= since);
  if (!mine.some((e) => e.steal)) return null;
  const out = partnerPlayers(p).map((x) => x.id);
  // (Each player's last mark: a ✔ given and then taken back by a ✘ isn't a steal.)
  const last = new Map<Id, boolean>();
  for (const e of mine) last.set(e.playerId, e.right ?? e.delta > 0);
  const by = [...last].find(([id, right]) => right && !out.includes(id))?.[0];
  return { out, ...(by ? { by } : {}) };
}

/**
 * The open 🤝 partner clue's guessers buzz in (PartnerState.buzz; a race: everyone on a side): who may buzz and who
 * can't. From the question on (the buzzers open with the countdown) until it's judged; never while a steal is open.
 * `can`: the guessers with no mark on it yet. `wrong`: the guessers marked on it (they guessed, or were judged by
 * hand). `out`: every other player (the describers, the left out, anyone on no side). `live`: the countdown started.
 */
export function partnerBuzz(session: Session): { can: Id[]; wrong: Id[]; out: Id[]; live: boolean } | null {
  const p = session.phase === 'clue' ? session.partner : null;
  if (!p || !guessOn(p) || (p.stage !== 'distribute' && p.stage !== 'live') || !partnerPlayers(p).length) return null;
  // (A team's own describer shares the guessers' seat: the room locks out by seat, so it's marked by hand.)
  if (describer(p)) return null;
  const marks = clueMarks(session, p.clue, p.at ?? 0);
  if (partnerVerdict(p, marks).judged || partnerSteal(session)) return null;
  const guessers = new Set(guessersNow(p));
  const can: Id[] = [];
  const wrong: Id[] = [];
  const out: Id[] = [];
  for (const { id } of session.players) (guessers.has(id) ? (marks[id] ? wrong : can) : out).push(id);
  return { can, wrong, out, live: p.stage === 'live' };
}

/**
 * What the buzzers' saved state (`remote.buzz.clue`) names as the question they're for: the tiebreaker's 'tb', else
 * the open clue's `round.cat.row` (null: none), so a reload on it keeps who is answering and who missed. A partner
 * clue whose guessers buzz in (partnerBuzz) adds who guesses (`#guess:` and their ids): the buzzers start afresh when
 * it turns into a steal, when an Undo turns it back, and when who guesses changes (a mark doesn't change it).
 */
export function buzzKey(session: Session): string | null {
  if (session.phase === 'tiebreaker') return 'tb';
  const c = session.currentClue;
  if (!c) return null;
  const base = `${c.round}.${c.cat}.${c.row}`;
  const pb = partnerBuzz(session);
  return pb ? `${base}#guess:${[...pb.can, ...pb.wrong].sort().join(',')}` : base;
}

/**
 * Who can still steal the open partner clue (`steal`, from partnerSteal): everyone but the two locked out, and not one
 * whose last mark on it (`marks`, as clueMarks gives them since the tile opened) is a miss. None left: nobody stole it,
 * and only the answer goes on. The panel's steal row, its status line and Enter's hint all go by it.
 */
export function stealersLeft(players: { id: Id }[], steal: { out: Id[] }, marks: Record<Id, { right: boolean }>): Id[] {
  return players.filter((p) => !steal.out.includes(p.id) && marks[p.id]?.right !== false).map((p) => p.id);
}

// ---------- A clue's question slides ----------
// A clue can have several question slides (a lead-in, then more…): the host steps through them, then reveals the answer.
// The audience window shows the one the session is on. Buzzers aren't touched: the host opens them when they like.

/** Which of the clue's question slides is on screen (kept within the ones it has, should the clue have changed). */
export function clueSlideIndex(session: Session, clue: Pick<Clue, 'questionSlide' | 'extraSlides'>): number {
  const n = questionSlides(clue).length;
  const i = session.slide ?? 0;
  return Number.isInteger(i) ? Math.min(Math.max(0, i), n - 1) : 0;
}

/** The question slide on screen for the open clue. */
export function shownQuestionSlide(session: Session, clue: Pick<Clue, 'questionSlide' | 'extraSlides'>): Slide {
  return questionSlides(clue)[clueSlideIndex(session, clue)];
}

/** The "❓ Ask a question" pop-up up now, in this round (one left from another round is put away: none). */
export function askedUp(session: Pick<Session, 'asked' | 'currentRound'>): AskedQuestion | null {
  const a = session.asked;
  return a && a.round === session.currentRound ? a : null;
}

/** A question pop-up's question slides, in order (the first, then more). */
export function askedSlides(a: AskedQuestion): Slide[] {
  return questionSlides(a.q);
}

/** The question pop-up's question slide on screen. */
export function askedSlide(a: AskedQuestion): Slide {
  const all = askedSlides(a);
  return all[Math.min(Math.max(0, a.slide ?? 0), all.length - 1)];
}

/**
 * The slide a question pop-up up now puts on stream (its question slide, its answer once shown), or undefined: none
 * up, or a tool opened over it (`overlay`), which is what's on stream then.
 */
export function askedOnStream(session: Pick<Session, 'asked' | 'currentRound'>, overlay: unknown): Slide | undefined {
  const a = askedUp(session);
  return a && !overlay ? (a.revealed ? a.q.answerSlide : askedSlide(a)) : undefined;
}

/** Where a question pop-up with several question slides is ("2 of 3"), null with one. */
export function askedPosition(a: AskedQuestion): { at: number; of: number } | null {
  const of = askedSlides(a).length;
  return of > 1 ? { at: Math.min(Math.max(0, a.slide ?? 0), of - 1) + 1, of } : null;
}

/** N / Shift+N on a question pop-up: its next question slide (`d` 1) or the one before, until its answer is up. */
export function stepAsked(a: AskedQuestion, d: 1 | -1): boolean {
  if (a.revealed) return false;
  const to = Math.min(Math.max(0, a.slide ?? 0), askedSlides(a).length - 1) + d;
  if (to < 0 || to >= askedSlides(a).length) return false;
  if (to) a.slide = to;
  else delete a.slide;
  return true;
}

/** Its score-log tag and answer round's key: `ask:<id>`. */
export const askTag = (a: Pick<AskedQuestion, 'id'>): string => `ask:${a.id}`;

/** 🙈 Hide answer on a question pop-up (R, its box's button): its answer off the stage, and its 📺 wall with it. */
export function hideAskedAnswer(session: Pick<Session, 'answerWall'>, a: AskedQuestion): void {
  a.revealed = false;
  if (session.answerWall?.clue === askTag(a)) delete session.answerWall;
}

/** The tiebreaker's score-log tag this play: `tb:<tbAt>` (an older save paused in it, with no `tbAt`: `tb`). */
export const tbTag = (session: Pick<Session, 'tbAt'>): string => (session.tbAt !== undefined ? `tb:${session.tbAt}` : 'tb');

/**
 * A score tag for a question that is no board tile: a question pop-up's (`ask:<id>`) or the tiebreaker's (`tb:<tbAt>`,
 * an older save's `tb`). The 📜 Log changes its ✔ / ✘ (logMark) but never offers ↩ Put back on the board for it.
 */
export const offBoardTag = (clueId: string | undefined): boolean => !!clueId && (clueId === 'tb' || clueId.startsWith('ask:') || clueId.startsWith('tb:'));

/**
 * The mark the 📜 Log's Change to ✔ / ✘ switches on score event `e` (switchPast): a tile's, a question pop-up's or the
 * tiebreaker's, as clueMarks has it since then; none for points given with no question (no tag) or a Final's.
 */
export function logMark(session: Session, e: ScoreEvent): { right: boolean; delta: number; stake?: number } | undefined {
  return e.clueId && !e.clueId.startsWith('final:') ? clueMarks(session, e.clueId, e.ts)[e.playerId] : undefined;
}

/**
 * What asked a question pop-up, as said to the players (their phones' caption, a 🤫 card's 📋 copied words): its quiet
 * words when that's a secret (a space not shown yet, a 🔒 token: "? (secret)"), in either window.
 */
export const askedSaid = (a: Pick<AskedQuestion, 'from' | 'quiet'>): string => a.quiet ?? a.from;

/** A question pop-up's box head, "❓ Riddle cat: question" (in one window, a secret's words: "❓ ? (secret): question"). */
export const askedHead = (a: Pick<AskedQuestion, 'from' | 'quiet'>, dual: boolean): string => `❓ ${dual ? a.from : (a.quiet ?? a.from)}: question`;

/**
 * A question pop-up's points in the 📜 Log: "Riddle cat · question", and, when what asked it is a secret in one window
 * (`quiet`), the words said there ("? (secret) · question", ScoreEvent.quiet).
 */
export function askedReason(a: Pick<AskedQuestion, 'from' | 'quiet'>): { reason: string; quiet?: string } {
  const reason = `${a.from} · question`;
  return a.quiet && a.quiet !== a.from ? { reason, quiet: `${a.quiet} · question` } : { reason };
}

/** The clue whose question slides are being stepped through: the open clue, the Final's question, or the tiebreaker. */
function slidesOnShow(session: Session, game: Game): Pick<Clue, 'questionSlide' | 'extraSlides'> | undefined {
  if (session.phase === 'tiebreaker') return game.tiebreaker;
  if (session.phase === 'slides') return slidesRound(session, game);
  if (session.phase === 'final') return session.finalStep === 'question' ? (currentFinal(session, game) ?? undefined) : undefined;
  return session.phase === 'clue' && session.currentClue ? getClue(game, session.currentClue)?.clue : undefined;
}

/** The open clue's (or the tiebreaker's) question slide position, for the host ("Slide 2 of 3"), or null with one slide. */
export function slidePosition(session: Session, game: Game): { at: number; of: number } | null {
  const clue = slidesOnShow(session, game);
  if (!clue) return null;
  const of = questionSlides(clue).length;
  return of > 1 ? { at: clueSlideIndex(session, clue) + 1, of } : null;
}

/**
 * The next question slide of the open clue (`d` 1), or the one before (-1). Only while its question is up (not on a Daily
 * Double's wager, nor with the answer showing). Returns whether it moved.
 */
export function stepSlide(session: Session, game: Game, d: 1 | -1): boolean {
  if (session.phase === 'slides') {
    // (A slides round: no answer, nothing in the way.)
  } else if (
    session.phase === 'tiebreaker'
      ? session.tiebreakerRevealed
      : session.phase === 'final'
        ? session.finalStep !== 'question'
        : session.phase !== 'clue' || session.revealed || ownPlayers(session)?.setup
  )
    return false;
  const clue = slidesOnShow(session, game);
  if (!clue) return false;
  const to = clueSlideIndex(session, clue) + d;
  if (to < 0 || to >= questionSlides(clue).length) return false;
  if (to) session.slide = to;
  else delete session.slide;
  return true;
}

export function reveal(session: Session): void {
  if (session.phase === 'clue' && !ownPlayers(session)?.setup) session.revealed = true;
  if (session.phase === 'tiebreaker') session.tiebreakerRevealed = true;
  if (session.phase === 'final' && session.finalStep === 'question') {
    session.finalStep = 'answer';
    lockFinalAnswers(session.final);
  }
}

/** Take the answer off screen again (e.g. it was revealed by accident). */
export function unreveal(session: Session): void {
  if (session.phase === 'clue') {
    session.revealed = false;
    // (The answers wall only ever shows after the reveal.)
    delete session.answerWall;
  }
  if (session.phase === 'tiebreaker') session.tiebreakerRevealed = false;
  if (session.phase === 'final' && session.finalStep === 'answer') session.finalStep = 'question';
}

/** Is an answer currently on screen? */
export function answerShowing(session: Session): boolean {
  return (
    (session.phase === 'clue' && session.revealed) ||
    (session.phase === 'tiebreaker' && !!session.tiebreakerRevealed) ||
    (session.phase === 'final' && session.finalStep === 'answer')
  );
}

export function toggleReveal(session: Session): void {
  if (answerShowing(session)) unreveal(session);
  else reveal(session);
}

/**
 * The host panel's award row is up: not on a Daily Double splash or a partner clue's PARTNER UP!, in a Final (its wagers
 * and reveals score it) or on the end screen. A slides round gives points too (a debate, a drawing contest), its row
 * folded until a player is picked.
 */
export function awardOpen(session: Session): boolean {
  // (A question pop-up is judged wherever it's up.)
  if (askedUp(session)) return true;
  if (session.phase === 'clue') return !ownPlayers(session)?.setup;
  return session.phase === 'board' || session.phase === 'slides' || session.phase === 'rpg' || session.phase === 'boardgame' || session.phase === 'tiebreaker';
}

/**
 * A 0 result for these players, logged all the same (a Daily Double wagered at 0, like a Final's 0 wager), so the log
 * says what happened and Undo takes it back. `stake`: a miss that cost nothing (Misses cost nothing), with the points it
 * would have taken (whole points; kept only when there were some). Returns the events.
 */
export function logZero(
  session: Session,
  playerIds: string[],
  reason: string,
  clueId: string | undefined,
  right: boolean,
  batchId = newId(),
  stake?: number,
): ScoreEvent[] {
  const events: ScoreEvent[] = [];
  const kept = stakeOf(stake);
  for (const playerId of playerIds) {
    if (!session.players.some((p) => p.id === playerId)) continue;
    const e: ScoreEvent = { id: newId(), ts: Date.now(), playerId, delta: 0, reason, clueId, batchId, round: session.currentRound, right };
    if (kept) e.stake = kept;
    session.scoreLog.push(e);
    events.push(e);
  }
  if (events.length) clearRedo(session);
  return events;
}

/** What was at stake on a forgiven miss, as a score event keeps it: whole points up to MAX_POINTS (0: none). */
export function stakeOf(stake: number | undefined): number {
  return Math.min(MAX_POINTS, Math.round(Math.abs(Number(stake) || 0)));
}

/** Nothing on the slide but empty text. */
export function blankSlide(slide: Slide): boolean {
  return !slide.background.image && slide.elements.every((e) => e.kind === 'text' && !e.text.trim());
}

/** A wheel or dice tile with nothing to ask (no question or answer): the spin or roll is all there is to it. */
export function toolOnlyClue(clue: Clue): boolean {
  return (clue.type === 'wheel' || clue.type === 'dice') && questionSlides(clue).every(blankSlide) && blankSlide(clue.answerSlide);
}

/**
 * A tile with no answer to reveal: a wheel or dice tile with nothing to ask, or one ticked No answer (its question slides
 * alone: covered pictures the host uncovers, say). No 👁 Reveal answer: ▦ Done ▶ board follows its last slide.
 */
export function answerless(clue: Clue): boolean {
  return toolOnlyClue(clue) || playsNoAnswer(clue);
}

/**
 * What N does with an open clue's question up, as the blue button has it (goon.ts clueStep): its next question slide, then
 * its answer, then the board. For the host's words about what comes next.
 */
export function questionNext(session: Session, game: Game, clue: Clue): 'slide' | 'answer' | 'board' {
  const pos = slidePosition(session, game);
  if (pos && !answerShowing(session) && pos.at < pos.of) return 'slide';
  return session.revealed || answerless(clue) ? 'board' : 'answer';
}

/** Points were given (and not undone) for this clue: an award, or what its tile's own wheel or dice gave. */
export function clueScored(session: Session, clueId: string): boolean {
  return session.scoreLog.some((e) => !e.undone && (e.clueId === clueId || e.toolTile === clueId || e.together === clueId));
}

/**
 * How each player was marked on a clue (since `since`, when it was opened: a reopened tile starts afresh): right or
 * wrong by their last mark, with the points it came to. The host panel shows it on their chip, a second ✔ or ✘ the
 * same way isn't taken again, and the other one switches it (switchVerdict).
 */
export function clueMarks(session: Session, clueId: string, since = 0): Record<string, { right: boolean; delta: number; stake?: number }> {
  const marks: Record<string, { right: boolean; delta: number; stake?: number }> = {};
  for (const e of session.scoreLog) {
    if (e.undone || e.clueId !== clueId || e.ts < since) continue;
    const right = e.right ?? e.delta > 0;
    const was = marks[e.playerId];
    // (A miss that cost nothing: what was at stake, for the 📜 Log's Change to ✔ to give.)
    const stake = (was?.stake ?? 0) + (e.stake ?? 0);
    marks[e.playerId] = { right, delta: (was?.delta ?? 0) + e.delta, ...(stake ? { stake } : {}) };
  }
  return marks;
}

/**
 * A quick ✔ (`right`) or ✘ for one player marked the other way on clue `clueId` (since `since`, as clueMarks): a slip
 * fixed, so a switch, not a second verdict. Their mark is taken back (every score change it came to: a ✘ and a
 * − Deduct after it too, and the board if it gave them it), then the new verdict gives or takes `amount` (the clue's
 * value, a Daily Double's wager, a partner clue's share) on the score without it, as ✔ / ✘ would have the first time.
 * One step (`batchId`): an Undo puts the old mark back. Ann ✘ −$200, then ✔: +$200, not $0. Under Misses cost nothing in
 * round `round` (the one played now, unless said), the new ✘ takes nothing: a $0 with `amount` at stake. Returns the
 * new verdict's events, or null when it's no switch (not marked on the clue, or marked the same way: ＋ Award gives more).
 */
export function switchVerdict(
  session: Session,
  game: Game,
  playerId: string,
  clueId: string,
  since: number,
  right: boolean,
  amount: number,
  reason: string,
  batchId = newId(),
  round: number | undefined = session.currentRound,
  rewardSince = since,
  notes?: string[],
): ScoreEvent[] | null {
  const mark = clueMarks(session, clueId, since)[playerId];
  if (!mark || mark.right === right) return null;
  const was = session.scoreLog.filter((e) => !e.undone && e.clueId === clueId && e.ts >= since && e.playerId === playerId);
  for (const e of was) e.undone = true;
  followPicker(session, was);
  const a = Math.abs(amount);
  const free = !right && missesFree(game, round);
  const given = a && !free ? applyScore(session, game, [playerId], right ? a : -a, reason, clueId, false, batchId) : [];
  // (A 0, or nothing left to take with ⚖ Negative scores off: logged all the same, so the mark reads the new verdict.)
  const events = given.length ? given : logZero(session, [playerId], reason, clueId, right, batchId, free ? a : undefined);
  events[0].switched = was.map((e) => e.id);
  // 🎁 A partner clue's describer stays one (its roles may be gone by now). Switched to ✔: the clue's reward (the ✔
  // taken back by a switch to ✘ took its reward back with it), unless they still have it on this opening (`rewardSince`).
  if (was.some((e) => e.noReward)) stampNoReward(session, events, true);
  if (right) attachGains(session, game, events, rewardSince, notes);
  else stampNoReward(session, events);
  return events;
}

/**
 * Give to…: one player's score changes `ids` (a 📜 Log row) given to the wrong player move to player `to`, as one step
 * (an Undo gives them back): the same points, reason, clue and verdict, so a clue's mark moves with them, and the picker
 * stays as it is. Returns the new changes (none: nothing counted to move, or `to` isn't playing).
 */
export function giveTo(session: Session, ids: Id[], to: Id): ScoreEvent[] {
  // (Not a Final's judgments: each player has one, and its rows re-judge it.)
  const was = session.scoreLog.filter((e) => ids.includes(e.id) && !e.undone);
  if (
    !was.length ||
    was.some((e) => e.clueId?.startsWith('final:') || e.rank) ||
    new Set(was.map((e) => e.playerId)).size > 1 ||
    was[0].playerId === to ||
    !session.players.some((p) => p.id === to)
  )
    return [];
  const batchId = newId();
  const ts = Date.now();
  // (🎁 A reward moves with the points, unless `to` has the clue's already, or described it: a reward once each.)
  const kept = (e: ScoreEvent) =>
    !!e.clueId &&
    partnerTaker(session, e.clueId, to) &&
    !session.scoreLog.some((x) => !x.undone && x.clueId === e.clueId && x.playerId === to && (gaveReward(session, x) || x.noReward));
  const out = was.map((e): ScoreEvent => {
    const { id: _id, ts: _ts, playerId: _p, undone: _u, batchId: _b, picker: _pk, switched: _s, steal: _st, replaces: _r, gain, noReward: _n, ...rest } = e;
    const moved: ScoreEvent = { ...rest, id: newId(), ts, playerId: to, batchId, switched: [e.id], gave: true, ...(gain && kept(e) ? { gain } : {}) };
    e.undone = true;
    return moved;
  });
  session.scoreLog.push(...out);
  clearRedo(session);
  return out;
}

/**
 * Change to ✔ / ✘ on a past score change `id` on a clue (a 📜 Log row): the switch ✔ and ✘ make on the open clue
 * (switchVerdict), from that change on. Returns the new verdict's changes (null: no switch there).
 */
export function switchPast(session: Session, game: Game, id: Id, notes?: string[]): ScoreEvent[] | null {
  const e = session.scoreLog.find((x) => x.id === id && !x.undone);
  // (Not a ranking's points: 🏅 Rank again to change them.)
  if (!e?.clueId || e.clueId.startsWith('final:') || e.rank) return null;
  const mark = clueMarks(session, e.clueId, e.ts)[e.playerId];
  if (!mark) return null;
  // (A miss that cost nothing switches to ✔ for what was at stake; the rule is the round's it was given in.)
  const round = e.round ?? findClueRef(game, e.clueId)?.round;
  const s = session.partner;
  // (Each for themselves, on the open clue: one of the others who lost the race (a 0 marked wrong, nothing at stake)
  // switches to ✔ for the others' share in full, as a ✔ on their chip gives, and, guessing, the board.)
  const lostRace = !mark.right && !mark.delta && !mark.stake && !!s && e.clueId === s.clue && rivalsOn(s) && rivalIds(s).includes(e.playerId);
  const amount = lostRace ? raceShare(session, game, e.playerId) : Math.abs(mark.delta) || (mark.stake ?? 0);
  // (🎁 Its reward once whatever opening it was in: a second ＋ Award switched ✘ and back is no second reward.)
  const events = switchVerdict(session, game, e.playerId, e.clueId, e.ts, !mark.right, amount, e.reason, undefined, round, 0, notes);
  // (Its words in one window too: a question pop-up's from a secret space.)
  if (e.quiet) for (const x of events ?? []) x.quiet = e.quiet;
  if (events?.length && lostRace && rivalPart(s!) === 'guesser' && awardMovesPicker(game, session.currentRound) && session.currentPickerId !== e.playerId) {
    events[0].picker = { was: session.currentPickerId, now: e.playerId };
    session.currentPickerId = e.playerId;
  }
  return events;
}

/**
 * Each for themselves: what one of the others gets for getting the open clue: what whoever got it got (the same share,
 * from the same value), else their part's share of the tile's value.
 */
function raceShare(session: Session, game: Game, id: Id): number {
  const s = session.partner;
  if (!s) return 0;
  const marks = clueMarks(session, s.clue, s.at ?? 0);
  const won = rivalIds(s).find((x) => x !== id && marks[x]?.right && marks[x].delta > 0);
  if (won) return marks[won].delta;
  const ref = findClueRef(game, s.clue);
  const found = ref && getClue(game, ref);
  if (!ref || !found) return 0;
  const share = partnerShares(clueValue(found.round, ref.row, found.clue), partnerRules(found.clue), s, true, {}, [id]).find((x) => x.id === id);
  return Math.abs(share?.points ?? 0);
}

/** A switched verdict's change to the score (the new verdict less the mark it took back): +$400 for ✘ −$200 then ✔. */
export function switchNet(session: Pick<Session, 'scoreLog'>, e: ScoreEvent): number | null {
  if (!e.switched?.length) return null;
  const was = session.scoreLog.filter((x) => e.switched!.includes(x.id));
  return e.delta - was.reduce((n, x) => n + x.delta, 0);
}

/**
 * 🏅 Rank: the players in `order` (best first; `tie`: level with the one before) get placement points for ranking `key`
 * (rank.ts's rankKey), from round `roundIdx`'s table (rank.ts placementTable), as ONE step: an Undo takes it all back.
 * A place worth 0 is logged too, so the 📜 Log tells every place. Players left out sat out: no place, no points. Ranking
 * the same thing again replaces the ranking before (it's taken back; an Undo of this one brings it back). The reason is
 * "🏅 `heading`" (a cover's label as viewers see it, never what's under it). Its events carry no clue: they're no
 * verdict on it. Returns them (none when nobody is ranked).
 */
export function applyRank(session: Session, game: Game, key: string, heading: string, order: readonly Ranked[], roundIdx = session.currentRound): ScoreEvent[] {
  const here = order.filter((r, i) => session.players.some((p) => p.id === r.id) && order.findIndex((x) => x.id === r.id) === i);
  if (!here.length) return [];
  // (The first one ranked never ties with nobody.)
  const ranked = here.map((r, i) => (i ? r : { id: r.id }));
  const results = placementPoints(placementTable(game, roundIdx, ranked.length), ranked);
  const was = session.scoreLog.filter((e) => !e.undone && e.rank?.key === key);
  for (const e of was) e.undone = true;
  const batchId = newId();
  const ts = Date.now();
  const events = results.map((r): ScoreEvent => ({
    id: newId(),
    ts,
    playerId: r.id,
    delta: r.points,
    reason: `🏅 ${heading}`,
    batchId,
    round: session.currentRound,
    rank: { key, place: r.place },
  }));
  if (was.length) events[0].switched = was.map((e) => e.id);
  session.scoreLog.push(...events);
  clearRedo(session);
  return events;
}

/**
 * ✔ Got it (`got`) or ✘ Missed on the open 🤝 partner clue (partner-clues spec §6.6, §9): each of the two with no mark on
 * it yet (since the tile opened: scored by hand first, they're left as they are) gets their part's share of `value` (the
 * tile's, or the Amount box's), all in one undo step (`batchId`). A 0, or a deduction that ⚖ Negative scores off leaves
 * out, is logged as a 0 all the same, so both always get a mark. After ✔ Got it the guesser picks next (while "Player who
 * gets points picks next" is on), kept on the first event so an Undo gives the board back. With Steal on a miss on (the
 * clue's, or ⚖ Game rules'), ✘ Missed lets everyone else steal it: its events say so (partnerSteal). Returns the events:
 * none when both were already scored, or before the question shows.
 *
 * Each for themselves (PartnerState.rivals): ✔ Got it needs `winner`, the one of the others who got it (or one already
 * marked right on it): they get the others' share in full and, guessing, the board; the rest of the others get a 0
 * marked wrong (they lost the race, they didn't miss it), and the picker their part's share. Nothing without a winner.
 */
export function judgePartner(session: Session, game: Game, got: boolean, value: number, batchId = newId(), winner?: Id, notes?: string[]): ScoreEvent[] {
  const s = session.partner;
  const ref = session.currentClue;
  const clue = ref ? getClue(game, ref)?.clue : undefined;
  if (session.phase !== 'clue' || !s || !ref || !clue || clue.id !== s.clue || s.stage === 'pick') return [];
  const rules = partnerRules(clue);
  const roles = partnerRoles(s);
  const name = (id: Id | undefined) => (id ? playerName(session, id) : undefined);
  // (Teams: one person on the picker's team described to the rest of it: scored as Solo, one award to the team.)
  const m = describer(s);
  // (Sides: everyone on each, by name ("Bob & Dan described, Ann guessed"): a log row is read later, on its own.)
  const all = (ids: Id[]) => {
    const n = ids.flatMap((id) => name(id) ?? []);
    return n.length > 1 ? `${n.slice(0, -1).join(', ')} & ${n[n.length - 1]}` : n[0];
  };
  const marks = clueMarks(session, s.clue, s.at ?? 0);
  // Each for themselves: who got it (the one pressed, else any of the others marked right on it already).
  const rivals = !roles.solo && rivalsOn(s) ? rivalIds(s) : null;
  // A race, or a clue whose guessers buzz in: who got it is one of the guessers (both sides, in a race).
  const racing = !m && !roles.solo && raceOn(s);
  const only = !m && !roles.solo && !rivals && !racing && guessOn(s) && !!rules.answererOnly;
  const pool = rivals ?? (!m && !roles.solo && (racing || guessOn(s)) ? guessersNow(s) : null);
  const winners = pool ? (winner && pool.includes(winner) ? [winner] : pool.filter((id) => marks[id]?.right)) : [];
  if ((rivals || racing || only) && got && !winners.length) return [];
  // (A race: the side of whoever got it.)
  const winSide = racing && got ? (sideIds(s).picker.includes(winners[0]) ? sideIds(s).picker : sideIds(s).partner) : null;
  const firstPart = rivals && got ? rivalPart(s) : undefined;
  const sides = !m && sidesOn(s) && !roles.solo ? partSides(s) : null;
  // (Each for themselves, got: the picker and whoever got it, "Ann drew, Bob guessed it first".)
  const parts =
    sides && firstPart ? (firstPart === 'guesser' ? { givers: sides.givers, guessers: winners } : { givers: winners, guessers: sides.guessers }) : sides;
  const names = m
    ? { giver: m.name, guesser: name(s.pickerId) }
    : parts
      ? { giver: all(parts.givers), guesser: all(parts.guessers), solo: false }
      : { giver: name(roles.giver), guesser: name(roles.guesser), solo: roles.solo };
  const reason = racing
    ? `${clueReason(game, ref)} (partner clue: a race, ${got ? `${name(winners[0])} got it first` : 'nobody got it'})`
    : `${clueReason(game, ref)} (${partnerReason(rules, names, firstPart)})`;
  const events: ScoreEvent[] = [];
  // Misses cost nothing: a miss takes nobody's points (as "No penalty"), each 0 keeping what their share would have taken.
  const free = !got && missesFreeNow(game, session);
  const lost = Object.fromEntries(partnerShares(value, rules, s, got, marks, winners).map((x) => [x.id, x.points]));
  for (const { id, points } of partnerShares(value, noLoss(rules, free), s, got, marks, winners)) {
    const scored = points ? applyScore(session, game, [id], points, reason, s.clue, false, batchId) : [];
    const stake = free && lost[id] < 0 ? -lost[id] : undefined;
    // (Each for themselves: the others who didn't get it lost the race, marked wrong, never as getting it. A race: the
    // other side lost it.)
    const right = got && !(rivals?.includes(id) && !winners.includes(id)) && !(winSide && !winSide.includes(id));
    events.push(...(scored.length ? scored : logZero(session, [id], reason, s.clue, right, batchId, stake)));
  }
  // 🎁 Got it: the clue's reward for whoever guessed it (with sides, everyone guessing; each for themselves, whoever got
  // it first, or the picker when the others describe), never for whoever described it, now or switched later. A race's
  // losing side, and with "only whoever answered scores" the winner's side-mates, get none either.
  stampNoReward(session, events);
  if (got && (winSide || only)) {
    const mates = only
      ? partSides(s).guessers.filter((id) => !winners.includes(id))
      : rules.answererOnly && winSide
        ? winSide.filter((id) => !winners.includes(id))
        : [];
    stampNoReward(
      session,
      events.filter((e) => (winSide ? !winSide.includes(e.playerId) : false) || mates.includes(e.playerId)),
      true,
    );
  }
  if (got) attachGains(session, game, events, s.at ?? 0, notes);
  // (Each for themselves, the others guessing: whoever got it picks next; so does the winner of a race, and a guesser
  // named as getting it on a clue that buzzes.)
  const named = !rivals && !!winner && winners[0] === winner;
  const guesser = racing || named || firstPart === 'guesser' ? winners[0] : roles.guesser;
  if (
    got &&
    events.length &&
    guesser &&
    awardMovesPicker(game, session.currentRound) &&
    session.currentPickerId !== guesser &&
    session.players.some((p) => p.id === guesser)
  ) {
    events[0].picker = { was: session.currentPickerId, now: guesser };
    session.currentPickerId = guesser;
  }
  // Steal on a miss: the miss lets everyone else answer it, while it stands (partnerSteal). Not with nobody else here.
  const two = partnerPlayers(s).map((x) => x.id);
  if (!got && events.length && stealOn(rules, game.settings) && session.players.some((p) => !two.includes(p.id))) for (const e of events) e.steal = true;
  return events;
}

/**
 * A wrong guess on the open partner clue that buzzes or races (partner-clues spec §25.9): `id` (a guesser with no mark on
 * it yet) is marked ✘ and loses wrongCost; with "the guessers lose together", so does each of guessMates, as `together`
 * events (no clueId: no mark). When no guesser is left who could still guess (each has a mark), everyone else gets
 * ✘ Missed in the same step (judgePartner). One undo step (`batchId`). Returns the events; none when it doesn't apply.
 */
export function wrongGuess(session: Session, game: Game, id: Id, value: number, batchId = newId()): ScoreEvent[] {
  const s = session.partner;
  const ref = session.currentClue;
  const clue = ref ? getClue(game, ref)?.clue : undefined;
  if (session.phase !== 'clue' || !s || !ref || !clue || clue.id !== s.clue || s.stage === 'pick' || !guessOn(s)) return [];
  if (!guessersNow(s).includes(id) || clueMarks(session, s.clue, s.at ?? 0)[id]) return [];
  const rules = partnerRules(clue);
  const cost = wrongCost(value, rules, s, id);
  // Misses cost nothing: nothing taken, the cost kept as what was at stake.
  const free = missesFreeNow(game, session);
  const who = playerName(session, id);
  const reason = `${clueReason(game, ref)} (partner clue: ${who} guessed wrong)`;
  const taken = cost && !free ? applyScore(session, game, [id], -cost, reason, s.clue, false, batchId) : [];
  const own = taken.length ? taken : logZero(session, [id], reason, s.clue, false, batchId, free && cost ? cost : undefined);
  const events = [...own];
  if (rules.together && cost && !free) {
    const shared = `${clueReason(game, ref)} (partner clue: ${who} guessed wrong, the guessers lose together)`;
    for (const mate of guessMates(s, id)) {
      for (const e of applyScore(session, game, [mate], -cost, shared, undefined, false, batchId)) {
        e.together = s.clue;
        events.push(e);
      }
    }
  }
  // Nobody left who could still guess: ✘ Missed for everyone else, in the same step.
  const marks = clueMarks(session, s.clue, s.at ?? 0);
  if (guessersNow(s).every((g) => marks[g] || !session.players.some((p) => p.id === g))) {
    const missed = judgePartner(session, game, false, value, batchId);
    events.push(...missed);
    // (Everyone on the clue had a mark already: the steal goes by this last guess.)
    const two = partnerPlayers(s).map((x) => x.id);
    if (!missed.length && own.length && stealOn(rules, game.settings) && session.players.some((p) => !two.includes(p.id))) own[0].steal = true;
  }
  return events;
}

/** The points each player lost on clue `clueId` (since `since`) to other guessers' wrong guesses (ScoreEvent.together). */
export function togetherLost(session: Session, clueId: string, since = 0): Record<Id, number> {
  const out: Record<Id, number> = {};
  for (const e of session.scoreLog) if (!e.undone && e.together === clueId && e.ts >= since) out[e.playerId] = (out[e.playerId] ?? 0) + e.delta;
  return out;
}

/**
 * Close the current clue and mark it used, unless `markUsed` is false (cancelled, or the question never showed).
 * Returns the id of the clue that was marked used.
 */
export function backToBoard(session: Session, game: Game, { markUsed = true }: { markUsed?: boolean } = {}): string | null {
  const found = session.currentClue && getClue(game, session.currentClue);
  const closed = found && markUsed ? found.clue.id : null;
  if (closed) {
    session.used[closed] = true;
    session.lastClosed = closed;
  }
  session.currentClue = null;
  delete session.slide;
  session.revealed = false;
  delete session.answerWall;
  session.dd = null;
  delete session.tilePicker;
  delete session.clueAt;
  session.partner = null;
  session.phase = 'board';
  // (A card sent from the tile's panel lasts until it closes.)
  dropOverCards(game, session);
  return closed;
}

/**
 * Mark a tile used, or put a used tile back on the board. Returns whether it's used now. One marked as played is the
 * last tile changed, as one closed is (the status line's quick ↶ Reopen names it).
 */
export function toggleUsed(session: Session, clueId: string): boolean {
  if (session.used[clueId]) {
    delete session.used[clueId];
    if (session.lastClosed === clueId) session.lastClosed = null;
    return false;
  }
  session.used[clueId] = true;
  session.lastClosed = clueId;
  return true;
}

export function roundComplete(session: Session, game: Game, roundIndex = session.currentRound): boolean {
  const round = game.rounds[roundIndex];
  return !!round && playableClues(round).every((c) => session.used[c.id]);
}

/** Start a round's intro sequence according to the game's settings (or skip straight to the board). */
export function startIntro(session: Session, game: Game): void {
  // Remember the round so coming back to it later goes straight to the board.
  const seen = session.introducedRounds ?? [];
  if (!seen.includes(session.currentRound)) session.introducedRounds = [...seen, session.currentRound];
  const ri = game.settings.roundIntro;
  if (ri.titleCard) session.intro = { stage: 'title', revealed: 0 };
  else if (ri.tileFill) session.intro = { stage: 'fill', revealed: 0 };
  else if (ri.categoryReveal !== 'off') session.intro = { stage: 'categories', revealed: 0 };
  else session.intro = null;
}

/** Advance the intro one step (title → tile fill → categories one by one → done). */
export function introNext(session: Session, game: Game): void {
  const intro = session.intro;
  if (!intro) return;
  const ri = game.settings.roundIntro;
  const r = game.rounds[session.currentRound];
  // An RPG, board-game or Final round only has its title card.
  if (!isBoard(r)) return void (session.intro = null);
  const cats = isBoard(r) ? r.categories.length : 0;
  if (intro.stage === 'title') {
    if (ri.tileFill) intro.stage = 'fill';
    else if (ri.categoryReveal !== 'off') intro.stage = 'categories';
    else session.intro = null;
  } else if (intro.stage === 'fill') {
    if (ri.categoryReveal !== 'off') intro.stage = 'categories';
    else session.intro = null;
  } else {
    intro.revealed++;
    if (intro.revealed >= cats) session.intro = null;
  }
}

export function skipIntro(session: Session): void {
  session.intro = null;
}

/** The round being played (undefined on the end screen or with no rounds). */
export function currentRound(session: Session, game: Game): Round | undefined {
  return session.phase === 'end' ? undefined : game.rounds[session.currentRound];
}

/**
 * Put the current Final round's state away (to pick up again when coming back to it), saying so when it's left from its
 * title card: its category never went on stream (finalReached). A 💰 wager tile's, under its clue's id, as it's left or
 * closed (toolset.ts).
 */
export function stashFinal(session: Session): void {
  const f = session.final;
  if (!f?.roundId) return;
  const titleOnly = session.intro?.stage === 'title' ? { titleOnly: true } : {};
  session.finals = { ...(session.finals ?? {}), [f.roundId]: { state: f, step: session.finalStep ?? 'wagers', ...titleOnly } };
}

/**
 * A Final whose category has been on stream: the one being played once its title card is gone, or one left from its
 * wager screen or later (one left from its title card never showed it). In one window 🤫 Send a card… lists only these
 * Finals' cards: their names would be on stream before the category.
 */
export function finalReached(session: Pick<Session, 'phase' | 'final' | 'finals' | 'intro'>, roundId: Id): boolean {
  if (session.phase === 'final' && session.final?.roundId === roundId) return session.intro?.stage !== 'title';
  const kept = session.finals?.[roundId];
  return kept ? !kept.titleOnly : session.final?.roundId === roundId;
}

/**
 * Move to round `index` (any mode); past the last round is the end screen. Only the first visit to a board
 * round plays its intro (a round reached backwards, by Go to round or ◀ Prev round, too when viewers haven't seen it).
 * A Final round picks up where it was left (wagers kept).
 */
export function goToRound(session: Session, game: Game, index: number): void {
  enterRound(session, game, index);
  // (A card sent for the round lasts until it ends; one from a tile's panel until the tile closes.)
  dropOverCards(game, session);
}

function enterRound(session: Session, game: Game, index: number): void {
  session.currentClue = null;
  delete session.slide;
  session.revealed = false;
  delete session.answerWall;
  session.dd = null;
  delete session.tilePicker;
  delete session.clueAt;
  session.partner = null;
  if (session.phase === 'final') stashFinal(session);
  if (index >= game.rounds.length) {
    session.intro = null;
    session.phase = 'end';
    return;
  }
  const target = Math.max(0, index);
  const round = game.rounds[target];
  const changed = target !== session.currentRound || session.phase !== 'board';
  const backwards = target < session.currentRound;
  session.currentRound = target;
  // Rounds already shown to viewers (a game saved before they were kept: going back counts as shown, as it used to).
  const seen = session.introducedRounds;
  const shown = (i: number) => (seen ? seen.includes(i) : backwards);
  if (isFinal(round) || isRpg(round) || isBoardGame(round)) {
    // The first visit shows the round's title card (going back to it doesn't).
    const first = !shown(target);
    if (first) session.introducedRounds = [...(seen ?? []), target];
    session.intro = first && game.settings.roundIntro.titleCard ? { stage: 'title', revealed: 0 } : null;
  }
  if (isFinal(round)) {
    startFinal(session, game, round);
    return;
  }
  if (isRpg(round)) {
    session.phase = 'rpg';
    ensureWorld(session, game, round);
    // (Players take turns, HOST-UX-SPEC 3.4: the first seat's turn as it's first entered; coming back keeps whose it was.)
    if (round.turns && !shown(target) && session.players[0]) session.currentPickerId = session.players[0].id;
    return;
  }
  if (isBoardGame(round)) {
    session.phase = 'boardgame';
    ensureBoard(session, game, round);
    return;
  }
  if (isSlides(round)) {
    // Its slides are the introduction: no title card. Coming back to it from the round after: its last slide (the
    // first one when viewers haven't seen it).
    session.phase = 'slides';
    session.intro = null;
    const last = questionSlides(round).length - 1;
    if (backwards && last > 0 && shown(target)) session.slide = last;
    if (!seen?.includes(target)) session.introducedRounds = [...(seen ?? []), target];
    return;
  }
  session.phase = 'board';
  // A round played in seat order: the first seat picks as it's first entered (coming back to it keeps the pick).
  if (!shown(target)) {
    const first = firstPicker(game, session, target);
    if (first) session.currentPickerId = first;
  }
  // Only the first visit to a round plays its intro: going back (or returning) shows the board straight away.
  if (changed) {
    if (shown(target)) session.intro = null;
    else startIntro(session, game);
  }
}

/**
 * From the end screen back to the last round, or to round `index` (the closing Final, with a slides outro after it). A
 * Final round goes back to its reveals; no board intro.
 */
export function backToLastRound(session: Session, game: Game, index = game.rounds.length - 1): void {
  const last = Math.max(0, index);
  const round = game.rounds[last];
  session.currentRound = last;
  session.intro = null;
  session.currentClue = null;
  delete session.slide;
  session.revealed = false;
  delete session.answerWall;
  session.dd = null;
  delete session.tilePicker;
  delete session.clueAt;
  session.partner = null;
  if (isFinal(round)) {
    startFinal(session, game, round);
    if (session.final && Object.keys(session.final.results).length) session.finalStep = 'reveal';
  } else if (isRpg(round)) {
    session.phase = 'rpg';
    ensureWorld(session, game, round);
  } else if (isBoardGame(round)) {
    session.phase = 'boardgame';
    ensureBoard(session, game, round);
  } else if (isSlides(round)) {
    session.phase = 'slides';
    const last = questionSlides(round).length - 1;
    if (last > 0) session.slide = last;
  } else session.phase = 'board';
  dropOverCards(game, session);
}

/** The slides round on screen. */
export function slidesRound(session: Session, game: Game): SlidesRound | undefined {
  const r = session.phase === 'slides' ? game.rounds[session.currentRound] : undefined;
  return isSlides(r) ? r : undefined;
}

// ---------- Daily Double ----------

/** A Daily Double's max: their score, or the game's wager floor if that's more (wagerFloor). */
export function ddCap(session: Session, game: Game, playerId: string): number {
  return Math.max(score(session, playerId), wagerFloor(game.settings));
}

/**
 * A Daily Double's question, for its player's wager. ⚖ Show the Daily Double wager (GameSettings.ddShowWager) puts the
 * wager on stage now, as Show wager does (never sooner: a phone's wager stays hidden on the splash).
 */
export function ddShowQuestion(session: Session, game: Game, playerId: string, wager: number): void {
  if (!session.dd) return;
  session.dd.playerId = playerId;
  session.dd.wager = wager;
  session.dd.stage = 'question';
  if (game.settings.ddShowWager) session.dd.shown = true;
}

/**
 * A Daily Double placed at random: on a standard tile that plays, one a category, weighted toward the lower
 * (higher-value) rows like on TV.
 */
const DAILY_DOUBLE: PlacedKind<Spot & { w: number; written: boolean }> = {
  is: (cl) => cl.type === 'dailyDouble',
  // (Nor on a ✍ clue or a 💰 wager tile: everyone plays those, a Daily Double has one player. Nor on a 📽️ Just slides
  // tile, which has no question to wager on.)
  mayLand: (cl) => !cl.empty && cl.type === 'standard' && !takesTyped(cl) && !isWagerTile(cl) && !playsNoAnswer(cl),
  takeOff: (_, cl) => void (cl.type = 'standard'),
  spot: (cat, row, cl, round) => {
    const rows = round.values.length;
    const t = rows > 1 ? row / (rows - 1) : 1;
    return { cat, row, w: 0.3 + t * t * 3, written: !!cl.questionSlide?.elements.length };
  },
  choose: (spots, { perCat }, rand) => {
    // A clue with something on it first: a half-built game tried out doesn't get its Daily Double on a blank one.
    const open = spots.filter((c) => !perCat[c.cat]);
    const pool = open.some((c) => c.written) ? open.filter((c) => c.written) : open;
    if (!pool.length) return null;
    const total = pool.reduce((a, c) => a + c.w, 0);
    let x = rand() * total;
    return pool.find((c) => (x -= c.w) <= 0) ?? pool[pool.length - 1];
  },
  give: (_, cl) => void (cl.type = 'dailyDouble'),
};

/**
 * Scatter `count` Daily Doubles over a round (DAILY_DOUBLE says where one may land). Empty tiles, wheel/dice tiles,
 * 💰 wager tiles and 📽️ Just slides tiles are never picked. Returns how many were placed.
 * `keepExisting` leaves the Daily Doubles already on the board alone and only adds the missing ones.
 */
export function randomizeDailyDoubles(round: BoardRound, count: number, rand = Math.random, { keepExisting = false }: { keepExisting?: boolean } = {}): number {
  return scatter(round, count, rand, DAILY_DOUBLE, keepExisting);
}

// ---------- Final round ----------

/** clueId that tags a Final round's score events (so re-judging finds the earlier one). */
export function finalTag(roundId: string): string {
  return `final:${roundId}`;
}

/**
 * The player's Final judgment that counts now was a miss that cost nothing (Misses cost nothing, something wagered): the
 * stage says "✘ WRONG · $0". By the judgment itself, so a rule changed since, or an Undo, keeps what it says true.
 */
export function finalCostNothing(session: Pick<Session, 'scoreLog' | 'final'>, playerId: string): boolean {
  const f = session.final;
  if (!f?.roundId || f.results[playerId] !== 'wrong') return false;
  const tag = finalTag(f.roundId);
  const e = [...session.scoreLog].reverse().find((x) => !x.undone && x.playerId === playerId && x.clueId === tag);
  return !!e && e.delta === 0 && !!e.stake;
}

/**
 * The Final state that score events tagged `tag` belong to (a Final round's, or a 💰 wager tile's): the one being played
 * and the one put away. They are one object until a reload makes two of it, so both follow: the one put away is what
 * opens again once another Final or wager tile has been played since.
 */
function finalsOf(session: Session, tag: string | undefined): FinalState[] {
  if (!tag?.startsWith('final:')) return [];
  const states = [session.final, ...Object.values(session.finals ?? {}).map((s) => s.state)];
  return states.filter((f): f is FinalState => !!f?.roundId && finalTag(f.roundId) === tag);
}

/** The Final round being played, or the 💰 Everyone wagers tile that is up, as a Final (wagerView). */
export function currentFinal(session: Session, game: Game): FinalRound | undefined {
  const r = game.rounds[session.currentRound];
  if (isFinal(r)) return r;
  const tile = wagerTile(session, game);
  return tile && wagerView(game, tile.cat, tile.clue);
}

// ---------- 💰 Everyone wagers: a tile played as a Final (docs/MERGES-4-SPEC.md, area W) ----------
// While one is up the phase is 'final' on a board round, `final` holds its state under the clue's id, and the open clue
// (`currentClue`) stays null, so nothing that reads an open clue acts on it. What reads a Final reads the tile through
// currentFinal; what must tell the two apart (the ways out, the clock, the words) asks wagerTile. toolset.ts opens,
// leaves, closes and reopens one.

/** A 💰 wager tile up now: where it is, its round, its category and its clue. */
export interface WagerTile {
  ref: ClueRef;
  round: BoardRound;
  cat: Category;
  clue: Clue;
}

/** The 💰 wager tile up now, if one is (undefined in a Final round, and everywhere else). */
export function wagerTile(session: Pick<Session, 'phase' | 'currentRound' | 'final'>, game: Pick<Game, 'rounds'>): WagerTile | undefined {
  const id = session.phase === 'final' ? session.final?.roundId : undefined;
  const round = game.rounds[session.currentRound];
  if (!id || !isBoard(round)) return undefined;
  for (const [cat, c] of round.categories.entries()) {
    const row = c.clues.findIndex((cl) => cl.id === id);
    if (row >= 0) return isWagerTile(c.clues[row]) ? { ref: { round: session.currentRound, cat, row }, round, cat: c, clue: c.clues[row] } : undefined;
  }
  return undefined;
}

/** A wager tile's own clock: its Countdown as any tile's (blank: the game's default), or null for none. */
function wagerClock(game: Pick<Game, 'settings'>, clue: Pick<Clue, 'timerSeconds'>): number | null {
  const t = clue.timerSeconds ?? game.settings.defaultTimerSeconds;
  return t && t >= 1 ? t : null;
}

const wagerViews = new WeakMap<Clue, { game: Game; cat: Category; view: FinalRound }>();

/**
 * A 💰 wager tile as the Final round its play goes by: the clue's own slides, cards and choices (getters, so what reads
 * the view follows the clue), everyone playing whatever their score, and typed answers by the tile's ✍ tick. One object
 * a clue, so it stays the same one between reads; never saved, never in `game.rounds`. Its `timerSeconds` is 0 for no
 * clock: read a Final's clock with finalClock, which tells the two apart.
 */
export function wagerView(game: Game, cat: Category, clue: Clue): FinalRound {
  const had = wagerViews.get(clue);
  if (had && had.game === game && had.cat === cat) return had.view;
  const view: FinalRound = {
    get id() {
      return clue.id;
    },
    mode: 'final',
    name: 'Everyone wagers',
    get category() {
      return categoryLabel(cat);
    },
    get questionSlide() {
      return clue.questionSlide;
    },
    get extraSlides() {
      return clue.extraSlides;
    },
    get answerSlide() {
      return clue.answerSlide;
    },
    get cards() {
      return clue.cards;
    },
    get choices() {
      return clue.choices;
    },
    get hostNotes() {
      return clue.hostNotes;
    },
    get phoneAnswersOff() {
      return !takesTyped(clue);
    },
    get timerSeconds() {
      return wagerClock(game, clue) ?? 0;
    },
    nonPositive: 'play',
  };
  wagerViews.set(clue, { game, cat, view });
  return view;
}

/** "Everyone wagers · Memes $400": the host panel's name for a wager tile (clueNameHere: `dual`, the audience window is open). */
export const wagerTitle = (game: Game, session: Pick<Session, 'reveals' | 'scoreLog'>, ref: ClueRef, dual: boolean): string =>
  `Everyone wagers · ${clueNameHere(game, session, ref, dual)}`;

/**
 * The seconds a Final's question starts its clock with: the round's Think time, else the game's, else 30. A 💰 wager
 * tile's: its Countdown, as any tile's, or null for no clock.
 */
export function finalClock(session: Session, game: Game): number | null {
  const tile = wagerTile(session, game);
  if (tile) return wagerClock(game, tile.clue);
  return currentFinal(session, game)?.timerSeconds || game.settings.finalTimerSeconds || 30;
}

/**
 * Whether score event `e` is one of tile `clueId`'s: a mark on it, its own wheel's or dice's points, or a judgment at its
 * 💰 Everyone wagers reveals.
 */
export const tilePoints = (e: Pick<ScoreEvent, 'clueId' | 'toolTile' | 'together'>, clueId: string): boolean =>
  e.clueId === clueId || e.toolTile === clueId || e.together === clueId || e.clueId === finalTag(clueId);

/**
 * A Final at its reveals follows the players in the game: one taken out leaves the reveals (their wager and result stay,
 * so a restore brings them back), and one put back who played it (a wager or a result, and not ticked out of it) is
 * back in at the end. For a Final left during its reveals while players came and went in another round (and for an
 * Undo or Redo of such a change, made back at the reveals).
 */
export function revealsFollowRoster(session: Session, f: FinalState): void {
  const inGame = new Set(session.players.map((p) => p.id));
  f.players = f.players.filter((id) => inGame.has(id));
  f.order = f.order.filter((id) => inGame.has(id));
  for (const id of inGame)
    if (!f.players.includes(id) && f.chosen?.[id] !== false && (hasWager(f, id) || f.results[id])) {
      f.players = [...f.players, id];
      f.order = [...f.order, id];
    }
  if (f.current && !f.order.includes(f.current)) f.current = f.order.find((id) => !f.results[id]);
}

/**
 * Players at 0 or less play this Final (unless the host ticks them out): its own rule says so (`nonPositive`, ⚖ This
 * round's rules), else ⚖ Game rules do: they play unless its Classic Final is on (`finalClassic`, decision 18).
 */
export function finalLetsNonPositive(game: Pick<Game, 'settings'>, round: Pick<FinalRound, 'nonPositive'>): boolean {
  return round.nonPositive ? round.nonPositive === 'play' : !game.settings.finalClassic;
}

/** Which rule sits players at 0 or less out of this Final: its own ('round'), ⚖ Game rules' Classic Final ('classic'), or none. */
export function finalSitsOutBy(game: Pick<Game, 'settings'>, round: Pick<FinalRound, 'nonPositive'>): 'round' | 'classic' | null {
  if (finalLetsNonPositive(game, round)) return null;
  return round.nonPositive === 'sit' ? 'round' : 'classic';
}

/**
 * Enter a Final round: its category goes on screen and the wagers are taken at once (the host picks who plays on the
 * same screen). Coming back to one (after a trip elsewhere) picks up its wagers and results; eligibility is checked
 * again because scores may have changed, keeping what was entered for players who are still in.
 */
export function startFinal(session: Session, game: Game, round: FinalRound): void {
  const saved = session.final?.roundId === round.id ? { state: session.final, step: session.finalStep } : session.finals?.[round.id];
  // A game saved before Final became a round kept its state without a round id.
  const prev = saved?.state ?? (session.final && !session.final.roundId ? session.final : undefined);
  session.phase = 'final';
  session.finalStep = 'wagers';
  // Once the reveals have started the players are settled (their scores now include this Final): someone it took to
  // $0 can still be judged again.
  if (prev && saved?.step === 'reveal') {
    session.final = prev;
    // Back at the reveals, not the wagers (whose caps now count this Final's results).
    session.finalStep = 'reveal';
    // Players taken out or put back in another round meanwhile.
    revealsFollowRoster(session, prev);
    return;
  }
  // Players the host ticked in or sat out stay that way; the others play if their score lets them (newcomers too).
  const chosen = prev?.chosen;
  const eligible = session.players.filter((p) => chosen?.[p.id] ?? (finalLetsNonPositive(game, round) || score(session, p.id) > 0)).map((p) => p.id);
  // Reveal in TV order: lowest score first.
  const order = [...eligible].sort((a, b) => score(session, a) - score(session, b));
  const keep = <T>(r: Record<string, T> | undefined) => Object.fromEntries(Object.entries(r ?? {}).filter(([id]) => eligible.includes(id)));
  const current = prev?.current && eligible.includes(prev.current) ? prev.current : undefined;
  session.final = {
    roundId: round.id,
    players: eligible,
    wagers: keep(prev?.wagers),
    ...(prev?.wagerFrom ? { wagerFrom: keep(prev.wagerFrom) } : {}),
    ...(prev?.wagerBy ? { wagerBy: keep(prev.wagerBy) } : {}),
    order,
    shown: keep(prev?.shown),
    results: keep(prev?.results),
    current,
    ...(chosen ? { chosen } : {}),
    // The question was seen: phones stay locked out after a trip to another round too.
    ...(prev?.phonesLocked ? { phonesLocked: true } : {}),
    // The answers phones typed (theirs who are still in), and whether the answer was seen, come back too.
    ...(prev?.answers ? { answers: keep(prev.answers) } : {}),
    ...(prev?.answerShown ? { answerShown: keep(prev.answerShown) } : {}),
    ...(prev?.answersLocked ? { answersLocked: true as const } : {}),
  };
  // A 0 filled in for nothing to wager goes when there's something to wager now (points given since, in a round before).
  const f = session.final;
  for (const id of eligible)
    if (f.wagerFrom?.[id] === 'auto' && finalWagerCap(session, game, id) > 0) {
      delete f.wagers[id];
      const { [id]: _, ...rest } = f.wagerFrom;
      f.wagerFrom = rest;
    }
  fillNothingToWager(session, game);
}

/**
 * A player with nothing to wager (a max of 0: a score of 0 or less in a game whose wagers go up to at least 0) gets a
 * wager of 0 filled in (the host can still type more with Ignore the limit ticked).
 */
function fillNothingToWager(session: Session, game: Game): void {
  const f = session.final;
  if (f)
    for (const id of f.players)
      if (typeof f.wagers[id] !== 'number' && finalWagerCap(session, game, id) === 0) {
        f.wagers[id] = 0;
        f.wagerFrom = { ...f.wagerFrom, [id]: 'auto' };
      }
}

/**
 * A session saved (or a step undone) from before the category and the wagers were one screen: its 'category' step
 * is the wager screen now.
 */
export function finalStepFix(session: Session, game: Game): void {
  if ((session.finalStep as string) !== 'category') return;
  session.finalStep = 'wagers';
  fillNothingToWager(session, game);
}

/** Tick a player in or out of the Final (on the wager screen): the reveal order stays lowest score first. */
export function finalChoose(session: Session, game: Game, playerId: string, plays: boolean): void {
  const f = session.final;
  if (!f) return;
  f.chosen = { ...f.chosen, [playerId]: plays };
  if (!plays) {
    f.players = f.players.filter((x) => x !== playerId);
    f.order = f.order.filter((x) => x !== playerId);
  } else if (!f.players.includes(playerId)) {
    f.players = [...f.players, playerId];
    f.order = [...f.order, playerId].sort((x, y) => score(session, x) - score(session, y));
    fillNothingToWager(session, game);
  }
}

/**
 * Players who came in on the wager screen (`ids`: added or restored in 👥 Players, a phone joining), in the step that
 * brings them in so its Undo takes them out of both: in if their score lets them play, as startFinal does on coming back
 * to the Final; never anyone the host ticked in or out. Only those: a player already in the game isn't taken in at
 * some other change (a score set since, an Undo or a Redo).
 */
export function finalTakeNewcomers(session: Session, game: Game, round: FinalRound, ids: string[]): void {
  const f = session.final;
  if (!f || session.phase !== 'final' || session.finalStep !== 'wagers' || f.roundId !== round.id) return;
  const add = session.players
    .filter(
      (p) =>
        ids.includes(p.id) && !f.players.includes(p.id) && f.chosen?.[p.id] === undefined && (finalLetsNonPositive(game, round) || score(session, p.id) > 0),
    )
    .map((p) => p.id);
  if (!add.length) return;
  f.players = [...f.players, ...add];
  f.order = [...f.order, ...add].sort((x, y) => score(session, x) - score(session, y));
  fillNothingToWager(session, game);
}

/**
 * Set a player's Final wager (undefined: none yet), saying where it came from. The host's own (a new one, or a change
 * to one a phone sent) is the host's; a phone's is marked so the host's field shows it.
 */
export function finalSetWager(session: Session, playerId: string, wager: number | undefined, from: WagerSource = 'host', by?: string): void {
  const f = session.final;
  if (!f) return;
  if (wager === undefined) delete f.wagers[playerId];
  // (At most what reads on screen. A fraction is kept, to be refused as not a whole number.)
  else f.wagers[playerId] = Math.min(MAX_POINTS, wager);
  if (from === 'phone' && wager !== undefined) f.wagerFrom = { ...f.wagerFrom, [playerId]: 'phone' };
  else if (f.wagerFrom?.[playerId]) {
    const { [playerId]: _, ...rest } = f.wagerFrom;
    f.wagerFrom = rest;
  }
  // Teams: who on the team sent it (only for one from a phone).
  if (from === 'phone' && wager !== undefined && by) f.wagerBy = { ...f.wagerBy, [playerId]: by };
  else if (f.wagerBy?.[playerId]) {
    const { [playerId]: _, ...rest } = f.wagerBy;
    f.wagerBy = rest;
  }
}

/** Teams: who on the team sent this wager from their phone ('' when the host typed it, or nobody said). */
export function wagerSentBy(f: FinalState | null | undefined, playerId: string): string {
  return (wagerFromPhone(f, playerId) && f?.wagerBy?.[playerId]) || '';
}

/**
 * The session as viewers' windows get it: no wager that isn't on screen yet. A Final's wagers not shown (nor judged)
 * read 0 (so a ✔ for "wager in" still shows), and where they came from goes; a Daily Double's wager goes until it's
 * shown, and the one in the host's box before the question with it. (The host's undo log is left out by the caller.)
 */
export function forViewers<S extends Pick<Session, 'final' | 'finals' | 'dd' | 'cards' | 'lastCard' | 'deal' | 'asked' | 'askRewards'>>(s: S): S {
  const hide = (f: FinalState): FinalState => {
    const { wagerFrom: _f, wagerBy: _b, answers: typed, ...rest } = f;
    const wagers = Object.fromEntries(Object.entries(f.wagers).map(([id, v]) => [id, f.shown[id] || f.results[id] ? v : 0]));
    // Typed answers: only those the host put on screen, their words (and a multiple choice's pick) alone, not the room's
    // count, nor who on a team sent them. An empty list still says the Final's answers are typed.
    const answers =
      typed &&
      Object.fromEntries(
        Object.entries(typed).flatMap(([id, a]) => (f.answerShown?.[id] ? [[id, { text: a.text, ...(a.pick ? { pick: a.pick } : {}) } as FinalAnswer]] : [])),
      );
    return { ...rest, wagers, ...(answers ? { answers } : {}) };
  };
  const out = { ...s };
  // 🤫 Cards the host sent: one made in Send a card… holds the words the host typed (partner-clues spec §14.1).
  delete out.cards;
  delete out.lastCard;
  // 🎁 What questions asked give: the host's (a 🔒 token's name).
  delete out.askRewards;
  // 🎭 Who got which part: nothing until the host shows Who was who, then only names and parts.
  const deal = dealForViewers(s.deal);
  if (deal) out.deal = deal;
  else delete out.deal;
  if (s.final) out.final = hide(s.final);
  if (s.finals) out.finals = Object.fromEntries(Object.entries(s.finals).map(([id, x]) => [id, { ...x, state: hide(x.state) }]));
  if (s.dd) {
    const { draft: _d, draftFrom: _f, draftBy: _b, wager, ...dd } = s.dd;
    out.dd = { ...dd, ...(dd.shown && wager !== undefined ? { wager } : {}) };
  }
  // A question pop-up as viewers get it (its slides, as they always had them): not its 🤫 cards' words, its notes, nor
  // its 🎁, nor which choice is right before the answer is up.
  if (s.asked) {
    const { cards: _c, hostNotes: _n, onRight: _r, choices, ...q } = s.asked.q;
    const list = s.asked.revealed ? choices : choices?.map(({ right: _x, ...c }) => c);
    out.asked = { ...s.asked, q: { ...q, ...(list ? { choices: list } : {}) } };
  }
  return out;
}

/** The wager came from the player's phone (and the host hasn't changed it since). */
export function wagerFromPhone(f: FinalState | null | undefined, playerId: string): boolean {
  return f?.wagerFrom?.[playerId] === 'phone';
}

/**
 * The host can still change this player's wager: on the wager screen, and in the reveals until their wager is shown or
 * they're judged (after that, a fix is a score correction).
 */
export function finalWagerEditable(session: Session, playerId: string): boolean {
  const f = session.final;
  if (!f || !f.players.includes(playerId)) return false;
  if (session.finalStep === 'wagers') return true;
  // (A player put back in during the reveals has no wager yet: it can be typed even once their spot is shown, or they
  // could never be judged.)
  return session.finalStep === 'reveal' && !f.results[playerId] && (!f.shown[playerId] || typeof f.wagers[playerId] !== 'number');
}

/** A Final wager's max: their score, or the game's wager floor if that's more (wagerFloor). */
export function finalWagerCap(session: Session, game: Game, playerId: string): number {
  return Math.max(0, score(session, playerId), wagerFloor(game.settings));
}

/**
 * Players in the Final still without a wager (0 or more), those whose wager isn't a whole number, and those over their
 * cap (unless the limits are ignored).
 */
export function finalWagerProblems(session: Session, game: Game, ignoreLimits = false): { missing: string[]; over: string[]; whole: string[] } {
  const wagers = session.final?.wagers ?? {};
  const ids = session.final?.players ?? [];
  const missing = ids.filter((id) => !(typeof wagers[id] === 'number' && wagers[id] >= 0));
  const whole = ids.filter((id) => !missing.includes(id) && !Number.isInteger(wagers[id]));
  const over = ids.filter((id) => !ignoreLimits && !missing.includes(id) && wagers[id] > finalWagerCap(session, game, id));
  return { missing, over, whole };
}

/**
 * A wager typed in for a player during the reveals: why it can't be taken ('' when it can). Whole numbers, 0 or more,
 * up to their cap unless the limits are ignored.
 */
export function finalWagerRefused(session: Session, game: Game, playerId: string, v: number, ignoreLimits = false): '' | 'whole' | 'over' {
  if (!Number.isInteger(v) || v < 0) return 'whole';
  return !ignoreLimits && v > finalWagerCap(session, game, playerId) ? 'over' : '';
}

/** Every wager is in (and within its cap, unless the limits are ignored): the question can be shown. */
export function finalWagersOk(session: Session, game: Game, ignoreLimits = false): boolean {
  const { missing, over, whole } = finalWagerProblems(session, game, ignoreLimits);
  return !!session.final && !missing.length && !over.length && !whole.length;
}

/** The Final's next step. After the reveals: the next round, or the end screen if this Final was the last round. */
export function finalNext(session: Session, game: Game): void {
  const f = session.final;
  finalStepFix(session, game);
  switch (session.finalStep) {
    case 'wagers':
      // Everyone sat out: nothing to wager or reveal, so on to the next round (or the end).
      if (f && !f.players.length) return goToRound(session, game, session.currentRound + 1);
      session.finalStep = 'question';
      if (f) f.phonesLocked = true;
      // (From its first question slide.)
      delete session.slide;
      break;
    case 'question':
      session.finalStep = 'answer';
      lockFinalAnswers(f);
      break;
    case 'answer':
      session.finalStep = 'reveal';
      if (f) f.current = f.order.find((id) => !f.results[id]);
      break;
    default:
      goToRound(session, game, session.currentRound + 1);
  }
}

/** The answer is on screen (the question left): phones that typed answers to the Final can't send or change them now. */
function lockFinalAnswers(f: FinalState | undefined): void {
  if (f?.answers) f.answersLocked = true;
}

/**
 * N during the reveal: put the spotlit player's typed answer on screen if they have one not shown yet ('answer'), else
 * show their wager if it isn't up yet, otherwise spotlight the next player without a result. 'waiting' means only the
 * spotlit player is left to judge; 'done' means everyone has a result. It never ends the game by itself.
 */
export function finalAdvance(session: Session): 'answer' | 'shown' | 'next' | 'waiting' | 'done' {
  const f = session.final;
  if (!f) return 'done';
  const cur = f.current && f.order.includes(f.current) ? f.current : undefined;
  if (cur && typedAnswer(f, cur) && !f.answerShown?.[cur] && !f.results[cur]) {
    finalShowAnswer(session, cur);
    return 'answer';
  }
  if (cur && !f.shown[cur] && !f.results[cur]) {
    finalShow(session, cur);
    return 'shown';
  }
  if (f.order.every((id) => f.results[id])) return 'done';
  // The next player without a result after the spotlit one, wrapping around.
  const i = cur ? f.order.indexOf(cur) : -1;
  const next = [...f.order.slice(i + 1), ...f.order.slice(0, i + 1)].find((id) => id !== cur && !f.results[id]);
  if (!next) return 'waiting';
  f.current = next;
  return 'next';
}

/**
 * What N does next in the reveals (finalAdvance's rules, without doing it), as the blue button and the rows read it:
 * 'answer', the spotlit player's typed answer goes on screen; 'wager', their wager (none in yet: it's typed in their
 * row first, never taken as 0); 'judge', their answer or wager is up and they're not judged yet; 'next', the next player
 * still to judge; 'done', everyone is judged. `id`: the spotlit player; `last`: they're the only one left to judge.
 */
export function finalRevealNow(session: Session): { at: 'answer' | 'wager' | 'judge' | 'next' | 'done'; id?: Id; last?: boolean } {
  const f = session.final;
  const cur = f?.current && f.order.includes(f.current) ? f.current : undefined;
  const left = f ? f.order.filter((id) => !f.results[id]) : [];
  if (!f || !left.length) return { at: 'done', ...(cur ? { id: cur } : {}) };
  if (!cur || f.results[cur]) return { at: 'next', ...(cur ? { id: cur } : {}) };
  const last = left.length === 1;
  if (typedAnswer(f, cur) && !f.answerShown?.[cur]) return { at: 'answer', id: cur, last };
  if (hasWager(f, cur) && (f.shown[cur] || f.answerShown?.[cur])) return { at: 'judge', id: cur, last };
  return { at: 'wager', id: cur, last };
}

/** Shift+N during the reveal: spotlight the player before the spotlit one (their wager stays as it is). */
export function finalBack(session: Session): boolean {
  const f = session.final;
  const i = f?.current ? f.order.indexOf(f.current) : -1;
  if (!f || i <= 0) return false;
  f.current = f.order[i - 1];
  return true;
}

/** Players in the final reveal who haven't been marked right or wrong yet. */
export function finalUnjudged(session: Session): string[] {
  const f = session.final;
  return f ? f.order.filter((id) => !f.results[id]) : [];
}

/** Spotlight a player in the reveal and show their wager on screen. */
export function finalShow(session: Session, playerId: string): void {
  if (!session.final) return;
  session.final.current = playerId;
  session.final.shown[playerId] = true;
}

/** The answer a player typed on their phone in this Final, if any. */
export function typedAnswer(f: FinalState | null | undefined, playerId: string): FinalAnswer | undefined {
  return f?.answers?.[playerId];
}

/**
 * Spotlight a player in the reveal and put the answer they typed on their phone on screen. Not an undo step (as
 * finalShow): once on stream it has been seen.
 */
export function finalShowAnswer(session: Session, playerId: string): void {
  const f = session.final;
  if (!f) return;
  f.current = playerId;
  f.answerShown = { ...f.answerShown, [playerId]: true };
}

/** The player's Final wager is in (0 counts; nothing typed doesn't: it's never taken as 0). */
export function hasWager(f: FinalState | null | undefined, playerId: string): boolean {
  return typeof f?.wagers[playerId] === 'number' && f.wagers[playerId] >= 0;
}

/**
 * Mark a Final response right/wrong and apply ± their wager. Re-judging replaces the earlier result. A player with no
 * wager isn't judged (false): the host enters it first.
 *
 * On a 💰 Everyone wagers tile the points go by the tile's name, and a right answer is given its 🎁 reward as any tile's
 * is (attachGains, with its `notes`): judged again, the earlier judgment's stops counting with its points. A Final round
 * gives none.
 */
export function finalJudge(session: Session, game: Game, playerId: string, right: boolean, notes?: string[]): boolean {
  const f = session.final;
  const round = currentFinal(session, game);
  // (Not someone taken out of the game: no points would go to them, only a 0 in the log.)
  if (!f || !round || !hasWager(f, playerId) || !session.players.some((p) => p.id === playerId)) return false;
  const tag = finalTag(round.id);
  const tile = wagerTile(session, game);
  const reason = tile ? clueName(game, tile.ref) : finalName(round);
  // Undo the earlier judgment's score change (Undo brings it back).
  const earlier = f.results[playerId] ? [...session.scoreLog].reverse().find((x) => x.playerId === playerId && x.clueId === tag && !x.undone) : undefined;
  if (earlier) earlier.undone = true;
  const wager = f.wagers[playerId] ?? 0;
  f.results[playerId] = right ? 'right' : 'wrong';
  f.shown[playerId] = true;
  // Misses cost nothing (the Final's own rule, else the game's): wrong takes nothing, the wager kept as what was at stake.
  const free = !right && missesFree(game, session.currentRound);
  let [e] = free ? [] : applyScore(session, game, [playerId], right ? wager : -wager, reason, tag);
  // Nothing to add or take (a 0 wager, or no points left to lose): logged all the same, so Undo takes it back too.
  if (!e) {
    e = { id: newId(), ts: Date.now(), playerId, delta: 0, reason, clueId: tag, round: session.currentRound };
    const stake = free ? stakeOf(wager) : 0;
    if (stake) e.stake = stake;
    session.scoreLog.push(e);
    clearRedo(session);
  }
  e.right = right;
  if (earlier) e.replaces = earlier.id;
  if (right && tile) attachGains(session, game, [e], 0, notes);
  return true;
}

/**
 * The host halves a player's Final wager (rounded down) or makes it 0, at any point in the reveals. Once they're
 * judged, their points follow: the verdict is given again with the new wager (one score change, replacing the old).
 */
export function finalAdjustWager(session: Session, game: Game, playerId: string, how: 'half' | 'zero'): boolean {
  const f = session.final;
  if (!f || session.finalStep !== 'reveal' || !hasWager(f, playerId) || !session.players.some((p) => p.id === playerId)) return false;
  const was = f.wagers[playerId]!;
  const now = how === 'half' ? Math.floor(was / 2) : 0;
  if (now === was) return false;
  const shown = f.shown[playerId];
  // (A phone's wager stays marked as one, so in one window its amount stays hidden until it's shown.)
  finalSetWager(session, playerId, now, wagerFromPhone(f, playerId) ? 'phone' : 'host', f.wagerBy?.[playerId]);
  // (A shown wager stays shown: the new amount is what viewers see.)
  if (shown) f.shown[playerId] = true;
  const result = f.results[playerId];
  if (result) finalJudge(session, game, playerId, result === 'right');
  return true;
}

// ---------- End of game ----------

/** Players tied for the lead (empty if there's a single leader). */
export function tiedLeaders(session: Session): Player[] {
  const tied = tiedForFirst(session);
  // Settled by the tiebreaker roll-off or clue (only the tie it was won in).
  return tiebreakHolds(
    session,
    tied.map((p) => p.id),
  )
    ? []
    : tied;
}

/**
 * The tiebreaker's win (the roll-off or the clue) settles this tie for first (`tied`: everyone level on the top score):
 * its winner is one of them, and so is everyone else, as they were when it was won. A later tie with another player is
 * open again, as with co-winners. Older saves kept no names: any tie with the winner in it.
 */
export function tiebreakHolds(session: Session, tied: Id[]): boolean {
  const won = session.rollOffWinner;
  if (!won || !tied.includes(won)) return false;
  const among = session.tieAmong;
  return !among || tied.every((id) => among.includes(id));
}

/** The players level on the top score (none when one player is ahead), settled or not. */
export function tiedForFirst(session: Session): Player[] {
  const ranked = standings(session);
  if (ranked.length < 2 || ranked[0].score !== ranked[1].score) return [];
  return ranked.filter((r) => r.score === ranked[0].score).map((r) => r.player);
}

/**
 * The end screen has its winner (or winners): nobody is tied for first, or the tie was settled (a roll-off, the
 * tiebreaker clue, co-winners). The winner fanfare plays only then.
 */
export function winnerKnown(session: Session): boolean {
  return !tiedLeaders(session).length || coWinnersHold(session);
}

/**
 * Co-winners were declared for this tie: everyone level on the top score now was one of them (a score fixed since into a
 * different tie leaves it open). Older saves kept no names: any tie.
 */
export function coWinnersHold(session: Session): boolean {
  const co = session.coWinners;
  if (!Array.isArray(co)) return !!co;
  const tied = tiedForFirst(session);
  return tied.length > 0 && tied.every((p) => co.includes(p.id));
}

export function startTiebreaker(session: Session): void {
  session.phase = 'tiebreaker';
  session.tiebreakerRevealed = false;
  // (This play's own marks and answers: tbTag, tb:<tbAt>.)
  session.tbAt = Date.now();
  // (From its first question slide.)
  delete session.slide;
}

export function currentClueInfo(session: Session, game: Game) {
  if (!session.currentClue) return null;
  const found = getClue(game, session.currentClue);
  if (!found) return null;
  return { ...found, value: clueValue(found.round, session.currentClue.row, found.clue) };
}

export function clueReason(game: Game, ref: ClueRef): string {
  const f = getClue(game, ref);
  if (!f) return '';
  return `${f.round.name} · ${clueName(game, ref)}`;
}

/**
 * "Memes $1,000": a tile's category and value, its true name, whatever viewers see of it: the editor's, the answer key's
 * and a score event's reason (points are what shows a hidden value). In a show the panel says clueNameHere, what leaves
 * the host's hands clueNameSeen, and a step's words come from clueSaid.
 */
export function clueName(game: Game, ref: ClueRef): string {
  const f = getClue(game, ref);
  if (!f) return '';
  // (A tile worth nothing whose face is its 🎁 reward is named by it, as viewers see it: "Category 3 🎁 Mario".)
  const prize = tilePrize(game, f.round, f.category, ref.row, f.clue);
  return `${categoryLabel(f.category)} ${prize ? `🎁 ${prize}` : formatPoints(clueValue(f.round, ref.row, f.clue), game.settings.currencySymbol)}`;
}

/** What viewers see in place of a tile's value hidden in play: its own words (Tile shows), else "?". */
export const valueWords = (clue: Pick<Clue, 'tileFace'>): string => clue.tileFace?.text?.replace(/\s+/g, ' ').trim() || '?';

/**
 * The open tile's value as viewers may see it now (the clue's caption, the phones' line, the panel's chip in one window):
 * its words while it's hidden in play, else the value. `at`: currentClueInfo's.
 */
export const valueSaid = (
  game: Pick<Game, 'settings'>,
  session: Pick<Session, 'reveals' | 'scoreLog'>,
  at: { round: Pick<BoardRound, 'id'>; clue: Clue; value: number },
): string => (valueHidden(session, at.round.id, at.clue) ? valueWords(at.clue) : formatPoints(at.value, game.settings.currencySymbol));

/**
 * A tile's name with its value hidden: "Memes Mystery" by its own words (cut at 24 characters), or "Memes ? (row 3)", by
 * its row so two hidden tiles of a category read apart in a list. Never its value, nor the 🎁 it wears as its face.
 */
export function clueNameHidden(game: Game, ref: ClueRef): string {
  const f = getClue(game, ref);
  if (!f) return '';
  const words = valueWords(f.clue);
  return `${categoryLabel(f.category)} ${words === '?' ? `? (row ${ref.row + 1})` : clip(words, 24)}`;
}

/** A tile's name as viewers may hear it now: for the stage, phones, text the host copies, a 🏅 ranking's heading. */
export function clueNameSeen(game: Game, session: Pick<Session, 'reveals' | 'scoreLog'>, ref: ClueRef): string {
  const f = getClue(game, ref);
  return f && valueHidden(session, f.round.id, f.clue) ? clueNameHidden(game, ref) : clueName(game, ref);
}

/** A tile's name in the host panel: the true one with the audience window open (`dual`); in one window the panel is on stream. */
export const clueNameHere = (game: Game, session: Pick<Session, 'reveals' | 'scoreLog'>, ref: ClueRef, dual: boolean): string =>
  dual ? clueName(game, ref) : clueNameSeen(game, session, ref);

/**
 * A step's words about a tile (`say` puts its name in), and those for one window, when its value is hidden in play: by
 * the tick, not by whether the value shows now. A step keeps its words for good, so one logged while the value showed
 * would still say it once it's hidden again.
 */
export function clueSaid(game: Game, ref: ClueRef, say: (name: string) => string): [text: string, quiet?: string] {
  const text = say(clueName(game, ref));
  return getClue(game, ref)?.clue.hideValue ? [text, say(clueNameHidden(game, ref))] : [text];
}

/** Where a clue sits on the board, by id. */
export function findClueRef(game: Pick<Game, 'rounds'>, clueId: string): ClueRef | null {
  for (let round = 0; round < game.rounds.length; round++) {
    const r = game.rounds[round];
    if (!isBoard(r)) continue;
    const cats = r.categories;
    for (let cat = 0; cat < cats.length; cat++) {
      const row = cats[cat].clues.findIndex((c) => c.id === clueId);
      if (row >= 0) return { round, cat, row };
    }
  }
  return null;
}

/**
 * 🎁 Question rewards: each of `events` that marks a player right on a board clue gets what the clue also gives
 * (rewardFor, frozen by gainFor) on it, once per player per opening of the clue (since `since`: a second ＋ Award gives
 * more points, not a second reward; ⇄ Switch to ✘ and back to ✔ gives it again, as the first one no longer counts).
 * Not a wheel or dice tile with nothing to ask (it's never judged), nor a partner clue's describer. A miss never gets one.
 * `notes` gets what wasn't given and why ("Bob has Mario: not given"; "a token: not given" for one viewers don't see).
 */
export function attachGains(session: Session, game: Game, events: readonly ScoreEvent[], since = 0, notes?: string[]): void {
  stampNoReward(session, events);
  for (const e of events) {
    if (e.undone || e.gain || e.noReward || !e.clueId || !(e.right ?? e.delta > 0)) continue;
    const gain = rewardFor(session, game, e.clueId, e.playerId, since, e.id, notes);
    if (!gain) continue;
    // (By id: the log may hold it as a state proxy of `e`, which a write to `e` itself wouldn't reach once read.)
    e.gain = gain;
    const kept = session.scoreLog.find((x) => x.id === e.id);
    if (kept && kept !== e) kept.gain = gain;
  }
}

/**
 * 🎁 What a right answer on clue `clueId` would give player `playerId` now (what attachGains gives, and what the host
 * panel's ＋ Award and ✔ say): undefined for none: they got it already on this opening (since `since`; `self`: the score
 * change being given it, not counted), they described the partner clue (now, or as marked: noReward), the clue gives
 * nothing (or is a wheel or dice tile with nothing to ask), or nothing it gives is left to give (a counter at its max).
 */
export function rewardFor(session: Session, game: Game, clueId: string, playerId: string, since = 0, self?: Id, notes?: string[]): Gain | undefined {
  const reward = rewardDue(session, game, clueId, playerId, since, self);
  return reward && gainFor(game, session, reward, playerId, notes);
}

/** 🎁 The reward clue `clueId` has as written, if a right answer from `playerId` now would get it (see rewardFor). */
function rewardDue(session: Session, game: Game, clueId: string, playerId: string, since = 0, self?: Id): Action[] | undefined {
  // (A partner clue: whoever guessed it, never whoever described it, by ✔ Got it or a ✔ on their chip. A stealer, not
  // one of them, gets it as on any clue.)
  if (!partnerTaker(session, clueId, playerId)) return undefined;
  for (const x of session.scoreLog) {
    if (x.id === self || x.undone || x.clueId !== clueId || x.playerId !== playerId || x.ts < since) continue;
    if (gaveReward(session, x) || x.noReward) return undefined;
  }
  // (A question pop-up's: its button's list as it was asked, kept for the show.)
  if (clueId.startsWith('ask:')) return session.askRewards?.[clueId.slice(4)];
  // (A judgment tagged `final:`: a 💰 wager tile's, by its id. A Final round's gives none.)
  const wagered = clueId.startsWith('final:');
  const ref = findClueRef(game, wagered ? clueId.slice(6) : clueId);
  const at = ref && getClue(game, ref);
  if (!ref || !at || (wagered && !isWagerTile(at.clue))) return undefined;
  return tileReward(at.round, at.category, ref.row, at.clue);
}

/**
 * 🎁 What a right answer from `playerId` on clue `clueId` would also give them now, in `viewer`'s words (＋ Award's label,
 * the ✔ buttons' titles): as rewardFor, but a part `viewer` doesn't see is "a token" whenever the reward has one, so a
 * player at its max, or one of a kind someone holds, never shows (rewards.ts rewardSaid). '' for none.
 */
export function rewardText(session: Session, game: Game, clueId: string, playerId: string, since: number, viewer: Viewer): string {
  const reward = rewardDue(session, game, clueId, playerId, since);
  if (!reward) return '';
  // (Judged right on this opening already: a 🔒 part isn't said again, whether it gave them one or not, as for anyone it
  // gave one; only parts viewers see that it didn't give still are.)
  const judged = session.scoreLog.some((x) => !x.undone && x.clueId === clueId && x.playerId === playerId && x.ts >= since && (x.right ?? x.delta > 0));
  return rewardSaid(liveGame(game, session), reward, gainFor(game, session, reward, playerId), viewer, !judged);
}

/**
 * 🎁 What a tile gives for a right answer (clueOnRight), as play gives it: nothing on an empty tile or a wheel or dice
 * tile with nothing to ask (never judged). The stage's badge, the clue editor's 🎁 chip and rewardFor all go by it.
 */
export function tileReward(round: BoardRound, cat: Pick<Category, 'onRight'> | undefined, row: number, clue: Clue): Action[] {
  return clue.empty || toolOnlyClue(clue) ? [] : clueOnRight(round, cat, row, clue);
}

/**
 * A tile worth no points with no face of its own shows its 🎁 reward as its face ("Mario", as viewers may see it: never a
 * 🔒 host-only counter or a secret item): that reward's words, else ''. The stage's tile and clueName (the panel's
 * Reopen, the toasts and the log, on stream in one window) both go by it.
 */
export function tilePrize(game: Game, round: BoardRound, cat: Pick<Category, 'onRight'> | undefined, row: number, clue: Clue): string {
  if (clueValue(round, row, clue) !== 0 || clue.tileFace?.text || clue.tileFace?.image) return '';
  return rewardBadge(game, tileReward(round, cat, row, clue));
}

/** 🎁 Player `playerId` may get clue `clueId`'s reward as far as its partner clue, while it's up, says (partnerTakers). */
function partnerTaker(session: Session, clueId: string, playerId: string): boolean {
  const p = session.partner;
  const takers = p && p.stage !== 'pick' && p.clue === clueId ? partnerTakers(p) : null;
  return !takers || !partnerPlayers(p!).some((x) => x.id === playerId) || takers.includes(playerId);
}

/**
 * 🎁 Marks of a partner clue's describers, while it's up (✔ or ✘, Got it, Missed or their chip): noReward, so a ⇄ Switch
 * of them after it closed (its roles gone) still gives them none. `all`: every one of them (a describer's mark switched).
 */
export function stampNoReward(session: Session, events: readonly ScoreEvent[], all = false): void {
  for (const e of events) {
    if (e.noReward || !e.clueId || (!all && partnerTaker(session, e.clueId, e.playerId))) continue;
    e.noReward = true;
    const kept = session.scoreLog.find((x) => x.id === e.id);
    if (kept && kept !== e) kept.noReward = true;
  }
}

/**
 * 🎁 Who on a partner clue can get its reward: whoever guesses (a team's own describer: the team; sides: everyone
 * guessing; each for themselves: any of the others racing to guess, as whoever got it first is the one marked right, or,
 * the others describing, the picker). null: anyone.
 */
function partnerTakers(s: PartnerState): Id[] | null {
  const roles = partnerRoles(s);
  // (A race: both sides guess; the losing side is stamped as judgePartner gives it.)
  if (!roles.solo && raceOn(s) && !describer(s)) return guessersNow(s);
  if (!roles.solo && rivalsOn(s)) return rivalPart(s) === 'guesser' ? rivalIds(s) : s.pickerId ? [s.pickerId] : [];
  if (describer(s)) return s.pickerId ? [s.pickerId] : null;
  if (!roles.solo && sidesOn(s)) return partSides(s).guessers;
  return roles.guesser ? [roles.guesser] : null;
}

/** Used tiles of a round, in board order (for the host's "↩ Put back on the board… ▾" menu). */
export function usedTiles(session: Session, game: Game, round = session.currentRound): { id: string; ref: ClueRef }[] {
  const out: { id: string; ref: ClueRef }[] = [];
  const r = game.rounds[round];
  if (!isBoard(r)) return out;
  r.categories.forEach((c, cat) =>
    c.clues.forEach((cl, row) => {
      if (!cl.empty && session.used[cl.id]) out.push({ id: cl.id, ref: { round, cat, row } });
    }),
  );
  return out;
}

/**
 * Point a saved session at an edited copy of its game ("Resume with my edits"). Used tiles and the score log
 * are keyed by clue id, so they carry over; the open clue is found again by id, or dropped if it was deleted. RPG
 * parties stay on their screens wherever they were moved; board-game players on a deleted space go back to Start.
 */
export function rebaseSession(session: Session, from: Game, to: Game): void {
  rebase(session, from, to);
  foldKeptTokens(session, to);
  // The cards sent with 🤫 Send a card… or from a tile's panel: a card made in the editor (a tile's or a 🤫 Card)
  // deleted there is taken back (one edited is off the phones until ↻ Send again: sessionCards), and so is one whose
  // round or tile is gone.
  dropOverCards(to, session);
}

/**
 * A token made tonight and 💾 kept for next time (Session.keptTokens) is in the edited game under the id it was kept as:
 * in the show it stays tonight's (the players hold that one), so the kept copy is taken out of `to` (the show's own copy
 * of the game: the editor's keeps it) and what gives it there gives tonight's instead, a slide's prize or an adventure's
 * pile. Never two of one token, one held and one handed out.
 */
function foldKeptTokens(session: Session, to: Game): void {
  for (const [mu, kept] of Object.entries(session.keptTokens ?? {})) {
    if (!session.madeUp?.some((f) => f.id === mu) || !to.statFields?.some((f) => f.id === kept)) continue;
    to.statFields = to.statFields.filter((f) => f.id !== kept);
    for (const { slide } of allSlides(to, { empty: true }))
      for (const el of slide.elements) {
        if (el.gives?.token === kept) el.gives = { ...el.gives, token: mu };
        if (el.role?.item === kept) el.role = { ...el.role, item: mu };
      }
  }
}

/** The holder of question slides a stage key names (`q:<clue>:`, `fq:<round>:` (a wager tile's: `fq:<clue>:`), `s:<round>:`, `tb:`), in a game. */
function slidesHolder(game: Game, kind: string, id: string): Pick<Clue, 'questionSlide' | 'extraSlides'> | undefined {
  if (kind === 'tb') return game.tiebreaker ?? undefined;
  if (kind === 'q') {
    const ref = findClueRef(game, id);
    return ref ? getClue(game, ref)?.clue : undefined;
  }
  if (kind === 'fq') return finalById(game, id);
  const r = game.rounds.find((x) => x.id === id);
  return r?.mode === 'slides' ? r : undefined;
}

/** What a Final's state or stage key names by its id: a Final round, or a 💰 wager tile's clue. */
export function finalById(game: Pick<Game, 'rounds'>, id: string): FinalRound | Clue | undefined {
  const r = game.rounds.find((x) => x.id === id);
  if (isFinal(r)) return r;
  const ref = findClueRef(game, id);
  const round = ref && game.rounds[ref.round];
  const clue = isBoard(round) ? round.categories[ref!.cat].clues[ref!.row] : undefined;
  return clue && isWagerTile(clue) ? clue : undefined;
}

/**
 * The items the host put on question slides, and the slides changed during the game, follow their slides into the
 * edited game. They're kept by which slide it is ('0' for the first, which has no id, else the slide's id), and a slide
 * that becomes the first loses its id while the one it took the place of gets a new one: each is found again by its id,
 * else by the items on it. A slide with nothing on it can't be known by its items, so, once the others are found:
 * - a first one whose place another slide took is the one slide with an id the old slides didn't have (the id it got),
 *   when that slide has nothing on it either;
 * - a first one with an unknown slide in its place is still the first: nothing tells a slide put before it from this
 *   one written on since (with a copy made of it, or a slide added after it and emptied);
 * - another one whose id is gone is the first now, when it's the only slide not found, the first is the only one free
 *   and has nothing on it either.
 * Whatever those don't settle isn't guessed (items never show on a slide with things on it they were never put with):
 * two slides with new ids, a new slide with things on it where this one would be, two with nothing on them that
 * swapped places (the first stays the first, the other's items go), a slide that had things on it, all of them gone. The steps Undo and
 * Redo keep follow too, or an Undo would put the old places back. Items whose slide was taken out go (those of a clue
 * or round taken out stay as they were, shown nowhere).
 */
function rekeySlideItems(session: Session, from: Game, to: Game): void {
  const steps = [...(session.actionLog ?? []), ...(session.actionRedo ?? [])];
  const kept = (json: string | undefined): Record<string, SlideElement[]> | undefined => {
    if (!json?.includes('"stageItems"')) return undefined;
    try {
      const v = (JSON.parse(json) as { stageItems?: unknown }).stageItems;
      return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, SlideElement[]>) : undefined;
    } catch {
      return undefined;
    }
  };
  const keys = new Set<string>([...Object.keys(session.stageItems ?? {}), ...(session.liveSlides ?? [])]);
  for (const a of steps) for (const json of [a.before, a.after]) for (const k of Object.keys(kept(json) ?? {})) keys.add(k);
  // Each holder's slides, old place to new (null: the slide is gone), worked out once.
  const holders = new Map<string, Map<string, string | null> | null>();
  const slidesMap = (kind: string, id: string): Map<string, string | null> | null => {
    const was = slidesHolder(from, kind, id);
    const now = slidesHolder(to, kind, id);
    if (!was || !now) return null;
    const key = (sl: Slide, i: number) => (i === 0 ? '0' : ((sl as Partial<ExtraSlide>).id ?? String(i)));
    const olds = questionSlides(was);
    const news = questionSlides(now);
    const at: (number | undefined)[] = olds.map(() => undefined);
    const taken = new Set<number>();
    const take = (i: number, j: number) => {
      if (j < 0 || at[i] !== undefined || taken.has(j)) return;
      at[i] = j;
      taken.add(j);
    };
    olds.forEach((sl, i) => {
      const sid = (sl as Partial<ExtraSlide>).id;
      if (i > 0 && sid)
        take(
          i,
          news.findIndex((x, j) => j > 0 && (x as Partial<ExtraSlide>).id === sid),
        );
    });
    olds.forEach((sl, i) => {
      const els = new Set(sl.elements.map((e) => e.id));
      if (at[i] === undefined && els.size)
        take(
          i,
          news.findIndex((x, j) => !taken.has(j) && x.elements.some((e) => els.has(e.id))),
        );
    });
    // A first slide not found yet. One with nothing on it has no id and no items to know it by, but it gains an id
    // when it stops being the first, an id the old slides never had.
    if (at[0] === undefined) {
      const had = new Set(olds.map((sl) => (sl as Partial<ExtraSlide>).id));
      const fresh = news.flatMap((x, j) => (j > 0 && !taken.has(j) && !had.has((x as Partial<ExtraSlide>).id) ? [j] : []));
      const bare = !olds[0].elements.length && fresh.length === 1;
      // Another slide is the first now: it's the one slide with a new id, when that one has nothing on it either (as
      // this one had). Two of them, one with things on it (a slide added since), or this one had things that are all
      // gone: nothing says which it is, and its items go rather than show on a slide they were never put on.
      if (taken.has(0)) take(0, bare && !news[fresh[0]].elements.length ? fresh[0] : -1);
      // A slide nobody knows is the first now: nothing tells a slide put before it from this one written on since (a
      // copy made of it, a slide added after it and emptied), so it's still the first, as it most often is.
      else take(0, 0);
    }
    // One other slide with nothing on it whose id is gone, and the first slide the only one left to be it: it moved
    // to the front, where a slide loses its id. (One that had things on it, all gone now, was taken out.)
    const lost = olds.flatMap((_, i) => (at[i] === undefined ? [i] : []));
    // (Only onto a first slide with nothing on it too: one with things on it may be a slide put there since.)
    if (lost.length === 1 && lost[0] > 0 && !olds[lost[0]].elements.length && news.length - taken.size === 1 && !news[0].elements.length) take(lost[0], 0);
    return new Map(olds.map((sl, i) => [key(sl, i), at[i] === undefined ? null : key(news[at[i]], at[i])]));
  };
  /** A key's new one: itself when it isn't a question slide's (or its clue or round is gone), null when its slide is gone. */
  const rekey = (k: string): string | null => {
    const [kind, a, b] = k.split(':');
    const tb = kind === 'tb';
    if (!(tb ? a !== undefined && a !== 'a' && b === undefined : (kind === 'q' || kind === 'fq' || kind === 's') && b !== undefined)) return k;
    const id = tb ? '' : a;
    const name = `${kind}:${id}`;
    if (!holders.has(name)) holders.set(name, slidesMap(kind, id));
    const map = holders.get(name);
    if (!map) return k;
    const old = tb ? a : b;
    if (!map.has(old)) return k;
    const n = map.get(old);
    return n == null ? null : tb ? `tb:${n}` : `${kind}:${id}:${n}`;
  };
  const moves = new Map<string, string | null>();
  for (const k of keys) {
    const n = rekey(k);
    if (n !== k) moves.set(k, n);
  }
  if (!moves.size) return;
  // (A new list in one go: two slides that swapped places must not write over each other.)
  const moved = (items: Record<string, SlideElement[]>): Record<string, SlideElement[]> => {
    const out: Record<string, SlideElement[]> = {};
    for (const [k, list] of Object.entries(items)) {
      const n = moves.has(k) ? moves.get(k) : k;
      if (n == null) continue;
      out[n] = out[n] ? [...out[n], ...list] : list;
    }
    return out;
  };
  if (session.stageItems) {
    const next = moved(session.stageItems);
    if (Object.keys(next).length) session.stageItems = next;
    else delete session.stageItems;
  }
  if (session.liveSlides) {
    const next = [...new Set(session.liveSlides.map((k) => (moves.has(k) ? moves.get(k) : k)).filter((k): k is string => k != null))];
    if (next.length) session.liveSlides = next;
    else delete session.liveSlides;
  }
  const rewrite = (json: string | undefined): string | undefined => {
    const items = kept(json);
    if (!json || !items || !Object.keys(items).some((k) => moves.has(k))) return json;
    return JSON.stringify({ ...(JSON.parse(json) as Record<string, unknown>), stageItems: moved(items) });
  };
  for (const a of steps) {
    a.before = rewrite(a.before) ?? a.before;
    if (a.after !== undefined) a.after = rewrite(a.after);
  }
}

function rebase(session: Session, from: Game, to: Game): void {
  // (While the session still names the game it was played with.)
  rekeySlideItems(session, from, to);
  // The question slide on screen, by its id or its items' ids (the first slide has no id, and loses it on becoming the
  // first): slides added, taken out or moved before it keep it on screen.
  const was = slidesOnShow(session, from);
  const shown = was ? questionSlides(was)[clueSlideIndex(session, was)] : undefined;
  const shownId = (shown as Partial<ExtraSlide> | undefined)?.id;
  const els = new Set(shown?.elements.map((e) => e.id));
  const openId = session.currentClue ? getClue(from, session.currentClue)?.clue.id : undefined;
  const ref = openId ? findClueRef(to, openId) : null;
  if (ref) session.currentClue = ref;
  else if (session.currentClue) {
    session.currentClue = null;
    session.revealed = false;
    session.dd = null;
    delete session.tilePicker;
    delete session.clueAt;
    session.partner = null;
    if (session.phase === 'clue') session.phase = 'board';
  }
  // A partner clue that isn't one any more is played as a plain clue; a card deleted goes from who it was given to, and
  // from the phones it was sent to (its sends aren't out any more: rebaseSession's dropOverCards takes them away). (A
  // card edited since it was sent is taken off them by its hash: partnerCards.)
  const nowClue = ref ? getClue(to, ref)?.clue : undefined;
  const pt = session.partner;
  if (pt && (!partnerTonight(session, nowClue) || nowClue?.id !== pt.clue)) session.partner = null;
  else if (pt && nowClue) {
    const gone = (id: string) => !cardSlides(nowClue).some((c) => c.id === id);
    for (const id of Object.keys(pt.deal ?? {})) if (gone(id)) resetRecipients(pt, id);
    if (pt.ready?.some(gone)) {
      pt.ready = pt.ready.filter((id) => !gone(id));
      if (!pt.ready.length) delete pt.ready;
    }
  }
  // Rounds are matched by id, so deleting or reordering rounds in the editor keeps the host on the same one.
  const roundAt = (i: number) => {
    const j = to.rounds.findIndex((r) => r.id === from.rounds[i]?.id);
    return j >= 0 ? j : null;
  };
  // The score log's and the steps' rounds follow too (🕘 History's headings, "Last:", Undo's "in …", and the rounds a
  // reload counts as introduced). One whose round was deleted loses it.
  const moved = new Set<{ round?: number }>();
  const remap = (e: { round?: number }) => {
    if (e.round === undefined || moved.has(e)) return;
    moved.add(e);
    const j = roundAt(e.round);
    if (j === null) delete e.round;
    else e.round = j;
  };
  for (const e of session.scoreLog ?? []) remap(e);
  for (const a of [...(session.actionLog ?? []), ...(session.actionRedo ?? [])]) {
    remap(a);
    for (const e of a.score ?? []) remap(e);
  }
  const found = ref?.round ?? roundAt(session.currentRound);
  session.currentRound = found ?? Math.min(session.currentRound, Math.max(0, to.rounds.length - 1));
  if (session.introducedRounds) session.introducedRounds = session.introducedRounds.map(roundAt).filter((i): i is number => i !== null);
  if (session.phase === 'tiebreaker' && !to.tiebreaker) session.phase = 'end';
  session.gameId = to.id;
  refindPositions(session, to);
  refindSpaces(session, to);
  const now = shown ? slidesOnShow(session, to) : undefined;
  const list = now ? questionSlides(now) : [];
  let j = shownId ? list.findIndex((sl) => (sl as Partial<ExtraSlide>).id === shownId) : -1;
  if (j < 0 && els.size) j = list.findIndex((sl) => sl.elements.some((e) => els.has(e.id)));
  if (j > 0) session.slide = j;
  else if (j === 0) delete session.slide;
  if (session.phase === 'end' || session.phase === 'tiebreaker') return;
  // The round being played was deleted (or the one now in its place is another mode): enter that one properly,
  // without its intro. With no rounds left, the game is over.
  if (!to.rounds.length) {
    session.phase = 'end';
    return;
  }
  const r = to.rounds[session.currentRound];
  const fits =
    session.phase === 'final'
      ? // (Or the board a 💰 wager tile is up on, while it's still one.)
        isFinal(r) || !!wagerTile(session, to)
      : session.phase === 'rpg'
        ? isRpg(r)
        : session.phase === 'boardgame'
          ? isBoardGame(r)
          : session.phase === 'slides'
            ? isSlides(r)
            : isBoard(r);
  if (found !== null && fits) return;
  const seen = session.introducedRounds ?? [];
  if (!seen.includes(session.currentRound)) session.introducedRounds = [...seen, session.currentRound];
  session.intro = null;
  // (A 💰 wager tile the edits took away, or made another kind: it's on the board unplayed, if it's there, so who picked
  // it is forgotten. A Final's state has nobody there.)
  if (session.phase === 'final' && session.final) delete session.final.picker;
  goToRound(session, to, session.currentRound);
}

/**
 * Bring a session saved before round modes (Jeopardy Builder) up to date with its converted game (migrateGame):
 * the Final is now a round (id FINAL_V1_ROUND_ID), so a session in the Final points at that round, its state
 * and score events are tagged with it. The rounds already on screen are counted as introduced (seedIntroduced).
 */
export function migrateSession(session: Session, game: Game): Session {
  finalStepFix(session, game);
  repairPartnerState(session);
  // (A partner clue's sends, kept on its state before: they move to the cards out, then are checked like any other.)
  partnerSendsToCards(session);
  repairSentCards(session);
  // (And a closed clue's in the step log, which Undo puts back on the phones: checked the same way, never widened.)
  for (const e of [...(session.actionLog ?? []), ...(session.actionRedo ?? [])])
    for (const c of [e?.closed, e?.opened]) {
      if (!c || c.cards === undefined) continue;
      const kept = checkedCards(c.cards);
      if (kept.length) c.cards = kept;
      else delete c.cards;
    }
  repairDeal(session);
  // (A question pop-up as saved: one that isn't one goes, as does one whose slides can't be drawn. Older shows never had one.)
  const okSlide = (s: unknown) => isRecord(s) && Array.isArray(s.elements);
  const a: unknown = session.asked;
  if (
    a !== undefined &&
    a !== null &&
    !(
      isRecord(a) &&
      typeof a.id === 'string' &&
      typeof a.round === 'number' &&
      isRecord(a.q) &&
      okSlide(a.q.questionSlide) &&
      okSlide(a.q.answerSlide) &&
      (a.q.extraSlides === undefined || (Array.isArray(a.q.extraSlides) && a.q.extraSlides.every(okSlide)))
    )
  )
    delete session.asked;
  if (session.tbAt !== undefined && !Number.isFinite(session.tbAt)) delete session.tbAt;
  if (session.askRewards !== undefined) {
    const kept = isRecord(session.askRewards) ? Object.entries(session.askRewards).filter(([, v]) => Array.isArray(v)) : [];
    if (kept.length) session.askRewards = Object.fromEntries(kept) as Record<string, Action[]>;
    else delete session.askRewards;
  }
  repairStageItems(session);
  revealsFromParts(session);
  screensFromKnowledge(session);
  buttonsFromFields(session);
  repairTokenParts(session);
  repairPrizes(session);
  tokensFromItems(session, game);
  markCheckedGains(session);
  dropOverCards(game, session);
  // (A steal is opened only by a miss marked so: anything else there isn't one; a shared loss names its clue, else it's a
  // plain score change.) A miss's stake is whole points, and a
  // ranking's place a place in a ranking: anything else there goes (the event stays).
  for (const e of session.scoreLog ?? []) {
    if (e.steal !== undefined && e.steal !== true) delete e.steal;
    if (e.together !== undefined && !(typeof e.together === 'string' && e.together)) delete e.together;
    if (e.stake !== undefined && !(Number.isSafeInteger(e.stake) && e.stake >= 0 && e.stake <= MAX_POINTS)) delete e.stake;
    const r: unknown = e.rank;
    if (r !== undefined && !(isRecord(r) && typeof r.key === 'string' && !!r.key && Number.isSafeInteger(r.place) && (r.place as number) >= 1)) delete e.rank;
    // 🎁 A question's reward as given: tokens by whole numbers (anything else there goes).
    if (e.gain !== undefined) {
      const g = savedGain(e.gain);
      if (g) e.gain = g;
      else delete e.gain;
    }
    if (e.noReward !== undefined && e.noReward !== true) delete e.noReward;
  }
  // The answers wall names a clue, else there's none (typed answers never go on stage by mistake).
  const wall: unknown = session.answerWall;
  if (wall !== undefined && wall !== null) {
    if (!isRecord(wall) || typeof wall.clue !== 'string' || !wall.clue) delete session.answerWall;
    else if (wall.names !== undefined && wall.names !== true) delete wall.names;
  }
  // 🤝 Make them normal clues is on or off (anything else there: off).
  if (session.plainPartners !== undefined && session.plainPartners !== true) delete session.plainPartners;
  // A board game's move: the passing it ran is a list of names (anything else there goes: nothing passed counts as run).
  for (const bs of Object.values(session.boardgames ?? {})) {
    if (bs && bs.said !== undefined && typeof bs.said !== 'string') delete bs.said;
    for (const last of [bs?.last, bs?.before?.last, bs?.after?.last]) {
      const r: unknown = last?.ranPass;
      if (last && r !== undefined && !(Array.isArray(r) && r.every((x) => typeof x === 'string'))) delete last.ranPass;
      // (A hand move's marks are true or absent: anything else is dropped, a move as any other.)
      if (last && last.byHand !== undefined && last.byHand !== true) delete last.byHand;
      if (last && last.played !== undefined && last.played !== true) delete last.played;
      if (last && last.extra !== undefined && last.extra !== true) delete last.extra;
      // (The stage's line is words: anything else goes, and the stage says nothing.)
      if (last && last.said !== undefined && typeof last.said !== 'string') delete last.said;
    }
  }
  const finalIndex = game.rounds.findIndex((r) => r.id === FINAL_V1_ROUND_ID);
  if (finalIndex < 0) return seedIntroduced(session, game);
  for (const e of session.scoreLog ?? []) if (e.clueId === 'final') e.clueId = finalTag(FINAL_V1_ROUND_ID);
  if (session.final && !session.final.roundId) session.final.roundId = FINAL_V1_ROUND_ID;
  // (Not while a 💰 wager tile is up: the show is on its board.)
  if (session.phase === 'final' && !wagerTile(session, game)) session.currentRound = finalIndex;
  seedIntroduced(session, game);
  return session;
}

/**
 * A saved 🎁 reward as given (ScoreEvent.gain), put right: undefined when nothing in it can be read. (The items one gave,
 * before tokens, are tokens by then: tokensFromItems.)
 */
function savedGain(v: unknown): Gain | undefined {
  if (!isRecord(v)) return undefined;
  const stats = (Array.isArray(v.stats) ? v.stats : []).filter(
    (x): x is { field: string; amount: number } => isRecord(x) && typeof x.field === 'string' && Number.isSafeInteger(x.amount) && x.amount !== 0,
  );
  return stats.length ? { stats: stats.map((x) => ({ field: x.field, amount: x.amount })) } : undefined;
}

// ---------- Tokens: shows saved before them (what players carried) ----------

/** What the first step Undo can reach says, when the steps before it couldn't be read after an update. */
export const UNDO_STARTS = 'Undo starts here: the show was updated';

/** What players carried, before tokens: the stats, what each carried, and what rewards gave (Session parts, as saved). */
interface Carried {
  stats: unknown;
  inventories: unknown;
  granted: unknown;
}
const CARRIED = ['stats', 'inventories', 'granted'] as const;

/**
 * A show saved before tokens, with its game as migrateGame converted it, made one with tokens (tokens spec §9). Only
 * what it finds changes, so a second pass changes nothing.
 * - What each player carried (Session.inventories) is their token counts in Session.stats, kept as putStat keeps them:
 *   less what the rewards gave (Session.granted; worked out from the score log now). A reward whose answer stopped
 *   counting, not taken back yet, takes back what's still there, as it would have.
 * - Worn gear: how many they wear (Session.worn). Made-up items: this show's own tokens (Session.madeUp), one per name.
 * - The items rewards gave (ScoreEvent.gain) are what they gave of the token.
 * - Every step's before and after the same way (their counts as they were then: what a step didn't keep, as it was after
 *   it), and their gold piles and buttons; one that can't be read goes with every step before it.
 * - With a game saved before tokens: the shops' stock left and the objects the host put on screens follow too.
 */
function tokensFromItems(session: Session, game: Game): void {
  const note = tokenNote(game);
  const remap = note?.remap ?? {};
  const fields = game.statFields ?? [];
  const tokens = new Set(fields.filter((f) => f.type === 'number' && !f.owner).map((f) => f.id));
  const tokenOf = (item: unknown): Id | undefined => {
    const id = typeof item === 'string' ? (remap[item] ?? item) : undefined;
    return id !== undefined && tokens.has(id) ? id : undefined;
  };
  // Made-up items: one token each name (an item since taken out of the game: "Mystery token"). Held like the items they
  // were: spent one at a time, and on the plates as they showed then (unless the plates show nothing but the score).
  const madeUp = session.madeUp ?? [];
  const byName = new Map(madeUp.map((f) => [f.name, f.id]));
  const ids = new Set([
    ...fields.map((f) => f.id),
    ...madeUp.map((f) => f.id),
    ...Object.keys(session.madeFrom ?? {}),
    ...Object.keys(session.keptTokens ?? {}),
  ]);
  let next = 1;
  const madeUpId = (name: string): Id => {
    let id = byName.get(name);
    if (id) return id;
    while (ids.has(`mu_${next}`)) next++;
    id = `mu_${next}`;
    ids.add(id);
    byName.set(name, id);
    madeUp.push({
      id,
      name,
      type: 'number',
      start: 0,
      min: 0,
      audience: 'sheet',
      spendCost: 1,
      ...(game.settings?.plates !== 'none' ? { onPlates: true as const } : {}),
    });
    return id;
  };
  const entryToken = (e: Record<string, unknown>): Id =>
    tokenOf(e.item) ?? madeUpId(e.item === null && typeof e.name === 'string' && e.name.trim() ? e.name : 'Mystery token');
  const qtyOf = (v: unknown): number => {
    const n = Math.round(Number(v));
    return Number.isFinite(n) && n > 0 ? n : 0;
  };
  const entries = (inv: unknown): [Id, Record<string, unknown>[]][] =>
    isRecord(inv) ? Object.entries(inv).map(([p, list]) => [p, Array.isArray(list) ? list.filter(isRecord) : []]) : [];
  const grants = (granted: unknown): [Id, { player: Id; items: Record<string, unknown>[] }][] =>
    isRecord(granted)
      ? Object.entries(granted).flatMap(([id, g]) =>
          isRecord(g) && typeof g.player === 'string' && Array.isArray(g.items) ? [[id, { player: g.player, items: g.items.filter(isRecord) }]] : [],
        )
      : [];
  const counted = new Set((session.scoreLog ?? []).filter((e) => !e.undone).map((e) => e.id));
  const add = (to: Record<Id, Record<Id, number>>, p: Id, t: Id, n: number) => {
    const row = (to[p] ??= {});
    row[t] = (row[t] ?? 0) + n;
  };
  /** The counts as putStat keeps them: what they carried, less what rewards gave (see above). */
  const baseOf = (inv: unknown, granted: unknown): Record<Id, Record<Id, number>> => {
    const base: Record<Id, Record<Id, number>> = {};
    for (const [p, list] of entries(inv)) for (const e of list) if (qtyOf(e.qty)) add(base, p, entryToken(e), qtyOf(e.qty));
    const left: Record<Id, Record<Id, number>> = JSON.parse(JSON.stringify(base));
    for (const [id, g] of grants(granted))
      for (const it of g.items) {
        const t = tokenOf(it.item);
        const n = qtyOf(it.qty);
        if (!t || !n) continue;
        const took = counted.has(id) ? n : Math.min(n, Math.max(0, left[g.player]?.[t] ?? 0));
        if (!counted.has(id)) add(left, g.player, t, -took);
        add(base, g.player, t, -took);
      }
    return base;
  };
  const statsOf = (stats: unknown, inv: unknown, granted: unknown): Record<Id, Record<Id, StatValue>> => {
    const out: Record<Id, Record<Id, StatValue>> = {};
    if (isRecord(stats)) for (const [p, row] of Object.entries(stats)) if (isRecord(row)) out[p] = { ...(row as Record<Id, StatValue>) };
    for (const [p, row] of Object.entries(baseOf(inv, granted)))
      for (const [t, n] of Object.entries(row)) {
        if (!n) continue;
        const now = out[p]?.[t];
        (out[p] ??= {})[t] = now === undefined ? n : (Number(now) || 0) + n;
      }
    return out;
  };
  const wornOf = (inv: unknown): Record<Id, Record<Id, number>> => {
    const worn: Record<Id, Record<Id, number>> = {};
    for (const [p, list] of entries(inv))
      for (const e of list) {
        const t = tokenOf(e.item);
        if (t && e.equipped === true) add(worn, p, t, 1);
      }
    return worn;
  };
  const foldGain = (e: ScoreEvent) => {
    const g: unknown = e.gain;
    if (!isRecord(g) || g.items === undefined) return;
    const stats = Array.isArray(g.stats) ? [...g.stats] : [];
    for (const it of Array.isArray(g.items) ? g.items : []) {
      const t = isRecord(it) ? tokenOf(it.item) : undefined;
      const n = isRecord(it) ? it.qty : 0;
      if (t && Number.isSafeInteger(n) && (n as number) > 0) stats.push({ field: t, amount: n });
    }
    delete g.items;
    if (stats.length) g.stats = stats;
    else delete e.gain;
  };
  // The game was saved before tokens: what its show keeps of the game (stock by item, objects put down) follows.
  const objectsIn = (worlds: unknown) => {
    if (!note?.legacy || !isRecord(worlds)) return;
    for (const st of Object.values(worlds))
      if (isRecord(st) && isRecord(st.added)) for (const list of Object.values(st.added)) if (Array.isArray(list)) for (const el of list) tokenObject(el, note);
  };
  const stockIn = (stock: unknown) => {
    if (!isRecord(stock)) return;
    for (const pool of Object.values(stock))
      if (isRecord(pool))
        for (const [k, v] of Object.entries(pool))
          if (remap[k]) {
            pool[remap[k]] = v;
            delete pool[k];
          }
  };
  const steps = [...(session.actionLog ?? []), ...(session.actionRedo ?? [])];
  const legacy =
    note?.legacy ||
    session.inventories !== undefined ||
    session.granted !== undefined ||
    steps.some((a) => [a.before, a.after].some((j) => typeof j === 'string' && /"(inventories|granted)"/.test(j)));
  for (const e of [...(session.scoreLog ?? []), ...steps.flatMap((a) => a.score ?? [])]) foldGain(e);
  if (!legacy) return;
  const now: Carried = { stats: session.stats, inventories: session.inventories, granted: session.granted };
  const parse = (json: unknown): Record<string, unknown> | null => {
    if (typeof json !== 'string') return null;
    try {
      const v: unknown = JSON.parse(json);
      return isRecord(v) ? v : null;
    } catch {
      return null;
    }
  };
  const at = (o: Record<string, unknown>, was: Carried): Carried => ({
    stats: 'stats' in o ? o.stats : was.stats,
    inventories: 'inventories' in o ? o.inventories : was.inventories,
    granted: 'granted' in o ? o.granted : was.granted,
  });
  /** A step's before or after (`o`, read), as tokens: `then`, what players carried as it puts back. */
  const convert = (o: Record<string, unknown>, then: Carried): string => {
    if (CARRIED.some((k) => k in o)) {
      o.stats = statsOf(then.stats, then.inventories, then.granted);
      if ('inventories' in o) o.worn = wornOf(then.inventories);
      delete o.inventories;
      delete o.granted;
    }
    if (note?.legacy) {
      stockIn(o.stock);
      objectsIn(o.worlds);
      for (const [k, v] of Object.entries(o)) {
        if (k.startsWith('screen:') && isRecord(v))
          for (const sl of [v.slide, ...(Array.isArray(v.variants) ? v.variants.map((x) => (isRecord(x) ? x.slide : undefined)) : [])])
            if (isRecord(sl) && Array.isArray(sl.elements)) for (const el of sl.elements) tokenObject(el, note);
        // (A board's step: its spaces' buttons, and its zones' wherever the step keeps them.)
        if (k.startsWith('board:') && isRecord(v)) for (const list of savedBoardLists(v)) tokenActions(list, remap);
      }
    }
    return JSON.stringify(o);
  };
  // Undo: newest first. What a step didn't keep was then as it was after it (before the step after it).
  const log = session.actionLog ?? [];
  let then = now;
  for (let i = log.length - 1; i >= 0; i--) {
    const o = parse(log[i].before);
    if (!o) {
      const ts = log[i].ts;
      log.splice(0, i + 1);
      log.unshift({ id: newId(), ts: typeof ts === 'number' ? ts : Date.now(), text: UNDO_STARTS, before: '{}' });
      break;
    }
    then = at(o, then);
    log[i].before = convert(o, then);
  }
  // Redo: the next first (the last undone). Each puts back its after, from where it starts.
  const redo = session.actionRedo ?? [];
  then = now;
  for (let i = redo.length - 1; i >= 0; i--) {
    const b = parse(redo[i].before);
    const a = parse(redo[i].after);
    if (!b || !a) {
      redo.splice(0, i + 1);
      break;
    }
    const before = at(b, then);
    const after = at(a, before);
    redo[i].before = convert(b, before);
    redo[i].after = convert(a, after);
    then = after;
  }
  // The show as it is now.
  if (now.inventories !== undefined || now.granted !== undefined) {
    const stats = statsOf(now.stats, now.inventories, now.granted);
    if (session.stats !== undefined || Object.keys(stats).length) session.stats = stats;
    const worn = wornOf(now.inventories);
    if (Object.keys(worn).length) session.worn = worn;
    delete session.inventories;
    delete session.granted;
  }
  if (madeUp.length) session.madeUp = madeUp;
  if (note?.legacy) {
    stockIn(session.stock);
    objectsIn(session.worlds);
  }
}

/**
 * What a show keeps of tokens, as saved (anything this app can't read goes): how many each player wears (whole numbers,
 * at least 1), the tokens made up (each with an id of its own, a player's number token), and the host's reveals (true
 * or false), and the 🎁 rewards spent before they stopped counting (settleGains: a player, and whole amounts written in).
 */
function repairTokenParts(session: Session): void {
  const worn: unknown = session.worn;
  if (worn !== undefined) {
    if (isRecord(worn))
      for (const [p, row] of Object.entries(worn)) {
        if (isRecord(row)) for (const [t, n] of Object.entries(row)) if (!(Number.isSafeInteger(n) && (n as number) > 0)) delete row[t];
        if (!isRecord(row) || !Object.keys(row).length) delete worn[p];
      }
    if (!isRecord(worn) || !Object.keys(worn).length) delete session.worn;
  }
  const made: unknown = session.madeUp;
  if (made !== undefined) {
    const seen = new Set<string>();
    const list = (Array.isArray(made) ? made : []).filter(
      (f): f is StatField => isRecord(f) && typeof f.id === 'string' && !!f.id && typeof f.name === 'string' && !seen.has(f.id) && !!seen.add(f.id),
    );
    for (const f of list) {
      f.type = 'number';
      delete f.owner;
      delete f.opponent;
      repairStatField(f);
    }
    if (list.length) session.madeUp = list;
    else delete session.madeUp;
  }
  // (What a token made tonight came from, and what it's called in the game once kept: by tonight's tokens only.)
  const mine = new Set((session.madeUp ?? []).map((f) => f.id));
  const from: unknown = session.madeFrom;
  if (from !== undefined) {
    const ok = (v: unknown) => isRecord(v) && typeof v.el === 'string' && (typeof v.slide === 'string' || typeof v.world === 'string');
    if (isRecord(from)) for (const [id, v] of Object.entries(from)) if (!mine.has(id) || !ok(v)) delete from[id];
    if (!isRecord(from) || !Object.keys(from).length) delete session.madeFrom;
  }
  const keptTokens: unknown = session.keptTokens;
  if (keptTokens !== undefined) {
    if (isRecord(keptTokens)) for (const [id, v] of Object.entries(keptTokens)) if (!mine.has(id) || typeof v !== 'string' || !v) delete keptTokens[id];
    if (!isRecord(keptTokens) || !Object.keys(keptTokens).length) delete session.keptTokens;
  }
  const kept: unknown = session.keptGains;
  if (kept !== undefined) {
    if (isRecord(kept))
      for (const [id, k] of Object.entries(kept)) {
        const ok = isRecord(k) && typeof k.player === 'string' && Array.isArray(k.stats);
        if (ok) {
          k.stats = (k.stats as unknown[]).filter(
            (x) => isRecord(x) && typeof x.field === 'string' && Number.isSafeInteger(x.amount) && (x.amount as number) > 0,
          );
          const worn = Array.isArray(k.worn)
            ? (k.worn as unknown[]).filter((x) => isRecord(x) && typeof x.field === 'string' && Number.isSafeInteger(x.n) && (x.n as number) > 0)
            : [];
          if (worn.length) k.worn = worn;
          else delete k.worn;
        } else delete kept[id];
      }
    if (!isRecord(kept) || !Object.keys(kept).length) delete session.keptGains;
  }
  const dropped: unknown = session.droppedGains;
  if (dropped !== undefined) {
    if (isRecord(dropped))
      for (const [id, list] of Object.entries(dropped)) {
        const ids = Array.isArray(list) ? [...new Set(list.filter((x): x is string => typeof x === 'string' && !!x))] : [];
        if (ids.length) dropped[id] = ids;
        else delete dropped[id];
      }
    if (!isRecord(dropped) || !Object.keys(dropped).length) delete session.droppedGains;
  }
  const cut: unknown = session.cutGains;
  if (cut !== undefined) {
    if (isRecord(cut))
      for (const [id, row] of Object.entries(cut)) {
        // (An empty row says it was checked: kept.)
        if (isRecord(row)) cut[id] = Object.fromEntries(Object.entries(row).filter(([f, n]) => !!f && typeof n === 'number' && Number.isFinite(n) && n > 0));
        else delete cut[id];
      }
    if (!isRecord(cut) || !Object.keys(cut).length) delete session.cutGains;
  }
  const shown: unknown = session.shown;
  if (shown !== undefined) {
    if (isRecord(shown)) for (const [k, v] of Object.entries(shown)) if (typeof v !== 'boolean') delete shown[k];
    if (!isRecord(shown) || !Object.keys(shown).length) delete session.shown;
  }
}

/** 💠 Prizes handed out (Session.prizes), as saved: each a tile, a player, a token, a whole number of it and when (anything else goes). */
function repairPrizes(session: Session): void {
  const prizes: unknown = session.prizes;
  if (prizes === undefined) return;
  const id = (v: unknown): v is string => typeof v === 'string' && !!v;
  if (isRecord(prizes))
    for (const [item, list] of Object.entries(prizes)) {
      const kept = (Array.isArray(list) ? list : []).filter(
        (x) => isRecord(x) && id(x.clue) && id(x.to) && id(x.token) && Number.isSafeInteger(x.n) && (x.n as number) >= 1 && Number.isFinite(x.at),
      ) as Record<string, unknown>[];
      for (const x of kept) if (x.from !== undefined && !id(x.from)) delete x.from;
      if (kept.length) prizes[item] = kept;
      else delete prizes[item];
    }
  if (!isRecord(prizes) || !Object.keys(prizes).length) delete session.prizes;
}

/**
 * A show saved before rewards were checked against a max: its rewards counting now count as checked, so loading it never
 * trims what a player has, e.g. one past the max from a sale. So do those of a show saved before every reward was
 * checked, not only those with a max (as "Resume with my edits" after giving a token a max): only rewards counting again
 * (keptGains) are still to check. (After tokensFromItems: a reward saved before tokens has its parts by then.)
 */
function markCheckedGains(session: Session): void {
  const was = session.cutGains;
  const checked = (session.scoreLog ?? []).filter((e) => !e.undone && e.gain?.stats?.length && !was?.[e.id] && (!was || !session.keptGains?.[e.id]));
  if (checked.length) session.cutGains = { ...was, ...Object.fromEntries(checked.map((e) => [e.id, {}])) };
}

const ITEM_KINDS: unknown[] = ['text', 'image', 'video', 'audio', 'shape', 'embed'];
const isRecord = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

/**
 * A show saved before an RPG object's 💬 Talk and 🛒 Shop were buttons (model.ts objectButtons, which moves the game's on
 * load): what it holds of objects the old way is moved the same way, with the same ids (the object's own). The objects
 * added during the show (each world's `added`), and every step Undo and Redo keep: a `screen:` part's slide and looks
 * (putBack puts a screen back), and a `worlds` part's added objects (restore puts the worlds back whole). A snapshot that
 * won't parse is left as it is; one with nothing to move is left as it was written, so a second pass changes nothing.
 */
function buttonsFromFields(session: Session): void {
  const added = (worlds: unknown): boolean => {
    let moved = false;
    if (isRecord(worlds))
      for (const st of Object.values(worlds))
        if (isRecord(st) && isRecord(st.added))
          for (const els of Object.values(st.added)) if (Array.isArray(els)) for (const el of els) moved = objectButtons(el) || moved;
    return moved;
  };
  const screen = (sc: unknown): boolean => {
    let moved = false;
    if (!isRecord(sc)) return moved;
    const looks = Array.isArray(sc.variants) ? sc.variants.map((v: unknown) => (isRecord(v) ? v.slide : undefined)) : [];
    for (const sl of [sc.slide, ...looks]) if (isRecord(sl) && Array.isArray(sl.elements)) for (const el of sl.elements) moved = objectButtons(el) || moved;
    return moved;
  };
  /** A step's snapshot with its objects moved, or undefined when there's nothing to move (or it won't parse). */
  const convert = (json: string | undefined): string | undefined => {
    if (typeof json !== 'string') return undefined;
    let o: unknown;
    try {
      o = JSON.parse(json);
    } catch {
      return undefined;
    }
    if (!isRecord(o)) return undefined;
    let moved = false;
    for (const [k, v] of Object.entries(o)) moved = (k.startsWith('screen:') ? screen(v) : k === 'worlds' ? added(v) : false) || moved;
    return moved ? JSON.stringify(o) : undefined;
  };
  added(session.worlds);
  for (const e of [...(session.actionLog ?? []), ...(session.actionRedo ?? [])]) {
    const before = convert(e.before);
    if (before !== undefined) e.before = before;
    const after = convert(e.after);
    if (after !== undefined) e.after = after;
  }
}

/**
 * A show saved before one record of what the host showed (Session.reveals, hidden.ts), made one with it: what the host
 * uncovered (Session.uncovered), the objects shown or hidden (each world's ObjectOverride.shown) and the spaces revealed
 * (each board's BoardGameState.revealed) are its entries, as they are (no game here: an entry that equals how a thing
 * was made reads the same, and goes the next time it changes). Every step Undo and Redo keep the same way: an `uncovered`
 * part is the items' slice, and a `worlds` or `boardgames` part keeps its worlds or boards, without those, plus each
 * one's slice (each old part held all of it, so that's exact). One that can't be read goes with every step before it.
 * Only what it finds changes, so a second pass changes nothing. Then the record is checked like any saved part.
 */
function revealsFromParts(session: Session): void {
  const parse = (json: unknown): Record<string, unknown> | null => {
    if (typeof json !== 'string') return null;
    try {
      const v: unknown = JSON.parse(json);
      return isRecord(v) ? v : null;
    } catch {
      return null;
    }
  };
  const hasOld = (o: Record<string, unknown>): boolean =>
    o.uncovered !== undefined ||
    (isRecord(o.worlds) &&
      Object.values(o.worlds).some((st) => isRecord(st) && isRecord(st.objects) && Object.values(st.objects).some((x) => isRecord(x) && 'shown' in x))) ||
    (isRecord(o.boardgames) && Object.values(o.boardgames).some((bs) => isRecord(bs) && 'revealed' in bs));
  /** The old parts of `o` (the session, or a step's part) moved into reveals entries, by slice; they leave `o`. */
  const take = (o: Record<string, unknown>, withSlices: boolean): Record<string, Record<string, boolean>> => {
    const slices: Record<string, Record<string, boolean>> = {};
    if (o.uncovered !== undefined) {
      const slice: Record<string, boolean> = (slices['reveals:items'] = {});
      if (isRecord(o.uncovered)) for (const [id, v] of Object.entries(o.uncovered)) if (v === true && id) slice[`item:${id}`] = true;
      delete o.uncovered;
    }
    if (isRecord(o.worlds))
      for (const [w, st] of Object.entries(o.worlds)) {
        const slice: Record<string, boolean> = {};
        if (isRecord(st) && isRecord(st.objects))
          for (const [id, x] of Object.entries(st.objects)) {
            if (!isRecord(x) || !('shown' in x)) continue;
            if (typeof x.shown === 'boolean' && id) slice[`object:${w}/${id}`] = x.shown;
            delete x.shown;
            if (!Object.keys(x).length) delete st.objects[id];
          }
        if (withSlices || Object.keys(slice).length) slices[`reveals:object:${w}`] = slice;
      }
    if (isRecord(o.boardgames))
      for (const [r, bs] of Object.entries(o.boardgames)) {
        const slice: Record<string, boolean> = {};
        if (isRecord(bs) && 'revealed' in bs) {
          if (Array.isArray(bs.revealed)) for (const id of bs.revealed) if (typeof id === 'string' && id) slice[`space:${r}/${id}`] = true;
          delete bs.revealed;
        }
        if (withSlices || Object.keys(slice).length) slices[`reveals:space:${r}`] = slice;
      }
    return slices;
  };
  const steps = [...(session.actionLog ?? []), ...(session.actionRedo ?? [])];
  const parsed = new Map(steps.flatMap((a) => [a.before, a.after]).map((j) => [j, parse(j)]));
  // (Saved before the record: a part of the show, or of a step, holds what the host showed the old way. A show saved
  // with the record holds none, so its steps are left as they are.)
  const legacy = hasOld(session as unknown as Record<string, unknown>) || [...parsed.values()].some((o) => !!o && hasOld(o));
  if (legacy) {
    const convert = (json: string): string | null => {
      const o = parse(json);
      if (!o) return null;
      for (const [k, v] of Object.entries(take(o, true))) if (!(k in o)) o[k] = v;
      return JSON.stringify(o);
    };
    const log = session.actionLog ?? [];
    for (let i = log.length - 1; i >= 0; i--) {
      const before = convert(log[i].before);
      if (before === null) {
        const ts = log[i].ts;
        log.splice(0, i + 1);
        log.unshift({ id: newId(), ts: typeof ts === 'number' ? ts : Date.now(), text: UNDO_STARTS, before: '{}' });
        break;
      }
      log[i].before = before;
    }
    const redo = session.actionRedo ?? [];
    for (let i = redo.length - 1; i >= 0; i--) {
      const before = convert(redo[i].before);
      const after = redo[i].after === undefined ? undefined : convert(redo[i].after!);
      if (before === null || after === null) {
        redo.splice(0, i + 1);
        break;
      }
      redo[i].before = before;
      if (after !== undefined) redo[i].after = after;
    }
    const now = take(session as unknown as Record<string, unknown>, false);
    const found = Object.assign({}, ...Object.values(now)) as Record<string, boolean>;
    if (Object.keys(found).length) session.reveals = { ...found, ...session.reveals };
  }
  // The record as saved: its keys name a thing (an item, a world's object, a board's space), its values are true or
  // false, and an item is never hidden by it (a cover is how it was made).
  const r: unknown = session.reveals;
  if (r === undefined) return;
  if (!isRecord(r)) return void delete session.reveals;
  for (const [k, v] of Object.entries(r)) if (!isRevealKey(k) || typeof v !== 'boolean' || (k.startsWith('item:') && !v)) delete r[k];
  if (!Object.keys(r).length) delete session.reveals;
}

/**
 * A show saved before the viewers' map was in the one record (Session.reveals, hidden.ts): each world's known screens
 * (visited or discovered: before, exactly the ones on the viewers' map) become its `screen:` entries, its `knowledge`
 * keeps only 'visited', and it's marked (WorldState.inReveals). Every step Undo and Redo keep the same way: a `worlds`
 * part's unmarked worlds are converted there, and the step keeps those worlds' screens slice beside them, `{}` where a
 * world isn't in the part yet (the round's start: its Undo then leaves no screen on the map). One that can't be read
 * goes with every step before it. A marked world with a 'discovered' entry (an older app resumed this show and saved
 * it) puts it in the record where the record says nothing of that screen (the host's Hide wins). A second pass finds
 * every world marked and changes nothing.
 */
function screensFromKnowledge(session: Session): void {
  const parse = (json: unknown): Record<string, unknown> | null => {
    if (typeof json !== 'string') return null;
    try {
      const v: unknown = JSON.parse(json);
      return isRecord(v) ? v : null;
    } catch {
      return null;
    }
  };
  /** A world state of `worlds` (the session's, or a step part's) from before the record. */
  const unmarked = (st: unknown): st is Record<string, unknown> => isRecord(st) && st.inReveals !== true;
  /** An unmarked world state, converted: its known screens as record entries (raw values, no game here). */
  const take = (w: string, st: Record<string, unknown>): Record<string, boolean> => {
    const slice: Record<string, boolean> = {};
    if (isRecord(st.knowledge))
      for (const [id, v] of Object.entries(st.knowledge)) {
        if (v && id && !id.includes('/')) slice[`screen:${w}/${id}`] = true;
        if (v === 'discovered') delete st.knowledge[id];
      }
    st.inReveals = true;
    return slice;
  };
  const steps = [...(session.actionLog ?? []), ...(session.actionRedo ?? [])];
  const parts = steps.flatMap((a) => [a.before, a.after]).map(parse);
  // The worlds converted anywhere: a step part that doesn't have one yet keeps its slice empty.
  const converted = new Set<string>();
  for (const o of [session as unknown as Record<string, unknown>, ...parts])
    if (o && isRecord(o.worlds)) for (const [w, st] of Object.entries(o.worlds)) if (unmarked(st)) converted.add(w);
  if (converted.size) {
    /** A step's before or after, converted (null: it can't be read). */
    const convert = (json: string): string | null => {
      const o = parse(json);
      if (!o) return null;
      if (!('worlds' in o)) return json;
      const worlds = isRecord(o.worlds) ? o.worlds : {};
      for (const w of converted) {
        const st = worlds[w];
        const slice = unmarked(st) ? take(w, st) : st === undefined ? {} : null;
        if (slice && !(`reveals:screen:${w}` in o)) o[`reveals:screen:${w}`] = slice;
      }
      return JSON.stringify(o);
    };
    const log = session.actionLog ?? [];
    for (let i = log.length - 1; i >= 0; i--) {
      const before = convert(log[i].before);
      if (before === null) {
        const ts = log[i].ts;
        log.splice(0, i + 1);
        log.unshift({ id: newId(), ts: typeof ts === 'number' ? ts : Date.now(), text: UNDO_STARTS, before: '{}' });
        break;
      }
      log[i].before = before;
    }
    const redo = session.actionRedo ?? [];
    for (let i = redo.length - 1; i >= 0; i--) {
      const before = convert(redo[i].before);
      const after = redo[i].after === undefined ? undefined : convert(redo[i].after!);
      if (before === null || after === null) {
        redo.splice(0, i + 1);
        break;
      }
      redo[i].before = before;
      if (after !== undefined) redo[i].after = after;
    }
  }
  // The show as it is now.
  for (const [w, st] of Object.entries(session.worlds ?? {})) {
    const raw = st as unknown as Record<string, unknown>;
    let found: Record<string, boolean> = {};
    if (raw.inReveals !== true) found = take(w, raw);
    else if (isRecord(raw.knowledge))
      // (Marked, with an older app's 'discovered' entries.)
      for (const [id, v] of Object.entries(raw.knowledge))
        if (v === 'discovered') {
          if (id && !id.includes('/')) found[`screen:${w}/${id}`] = true;
          delete raw.knowledge[id];
        }
    for (const [k, v] of Object.entries(found) as [RevealKey, boolean][]) {
      if (session.reveals?.[k] !== undefined) continue;
      session.reveals ??= {};
      session.reveals[k] = v;
    }
  }
}

/**
 * What the host put on the stage, uncovered, unlocked and changed during the game, as saved: anything this app can't
 * read is dropped (a stage item that isn't one, a value that isn't `true`, a key that isn't words), and each item is
 * put right as a slide's is.
 */
function repairStageItems(session: Session): void {
  if (session.stageItems !== undefined) {
    if (!isRecord(session.stageItems)) delete session.stageItems;
    else
      for (const [k, list] of Object.entries(session.stageItems)) {
        if (!Array.isArray(list)) {
          delete session.stageItems[k];
          continue;
        }
        const els = list.filter((e): e is SlideElement => isRecord(e) && typeof e.id === 'string' && !!e.id && ITEM_KINDS.includes(e.kind));
        for (const el of els) repairElement(el);
        if (els.length !== list.length) session.stageItems[k] = els;
      }
  }
  for (const key of ['uncovered', 'looseEls'] as const) {
    const v: unknown = session[key];
    if (v === undefined) continue;
    if (!isRecord(v)) delete session[key];
    else for (const [id, on] of Object.entries(v)) if (on !== true) delete v[id];
  }
  const ls: unknown = session.liveSlides;
  if (ls !== undefined) {
    if (!Array.isArray(ls)) delete session.liveSlides;
    else {
      const keys = [...new Set(ls.filter((k): k is string => typeof k === 'string'))];
      if (keys.length !== ls.length) session.liveSlides = keys;
    }
  }
}

/** A saved partner clue in progress that isn't one this app can read is dropped (the tile plays on as a plain clue). */
function repairPartnerState(session: Session): void {
  const p = session.partner as Partial<LegacyPartner> | null | undefined;
  if (p === undefined || p === null) return;
  const stages: unknown[] = ['pick', 'distribute', 'live'];
  if (typeof p !== 'object' || typeof p.clue !== 'string' || !stages.includes(p.stage)) return void (session.partner = null);
  if (p.giver !== 'partner' && p.giver !== 'picker') p.giver = 'partner';
  if (p.at !== undefined && !Number.isFinite(p.at)) delete p.at;
  for (const k of ['pickerId', 'partnerId'] as const) if (p[k] !== undefined && typeof p[k] !== 'string') delete p[k];
  const isMember = (m: unknown) => typeof m === 'object' && !!m && typeof (m as TeamMember).id === 'string' && typeof (m as TeamMember).name === 'string';
  const PARTS: unknown[] = ['giver', 'guesser', 'other', 'solo'];
  // (A recipient that doesn't check is never read as a wider one: one person on a team never becomes the whole team.)
  const seats = (to: unknown) =>
    Array.isArray(to) &&
    to.every(
      (t) =>
        typeof t?.seat === 'string' &&
        (t.member === undefined || isMember(t.member)) &&
        (t.except === undefined || (Array.isArray(t.except) && t.except.every((x: unknown) => typeof x === 'string'))) &&
        (t.part === undefined || PARTS.includes(t.part)),
    );
  if (p.member !== undefined && !isMember(p.member)) delete p.member;
  // Sides: a known kind, and lists of ids (the rest is put right by syncSides as the game goes on).
  const SIDES: unknown[] = ['pick', 'everyone', 'teams'];
  if (p.sides !== undefined && !SIDES.includes(p.sides)) delete p.sides;
  if (p.sideCount !== undefined && !(Number.isInteger(p.sideCount) && p.sideCount >= 1)) delete p.sideCount;
  for (const k of ['buzz', 'race'] as const) if (p[k] !== undefined && p[k] !== true) delete p[k];
  if (p.race && !p.sides) delete p.race;
  if (p.rivals !== undefined && (p.rivals !== true || (p.sides !== 'everyone' && p.sides !== 'pick') || p.race)) delete p.rivals;
  for (const k of ['pickerSide', 'partnerSide', 'sideOut'] as const) {
    const list = p[k];
    if (list === undefined) continue;
    const ids = Array.isArray(list) ? [...new Set(list.filter((id): id is string => typeof id === 'string'))] : [];
    if (!p.sides || !ids.length) delete p[k];
    else p[k] = ids;
  }
  // (Never Solo with sides: the partner who is the picker goes, and a team's describer with it.)
  if (p.sides && p.partnerId && p.partnerId === p.pickerId) {
    delete p.partnerId;
    delete p.member;
  }
  if (p.sides && (p.pickerSide || p.partnerSide)) delete p.member;
  if (p.deal !== undefined) {
    const ok = typeof p.deal === 'object' && !!p.deal && Object.values(p.deal).every(seats);
    if (!ok) delete p.deal;
  }
  // Sends that aren't well-formed are dropped (never widened): a damaged save sends nothing it didn't send. (An older
  // save's: partnerSendsToCards moves them to the cards out next.)
  if (p.sent !== undefined) {
    const sent = Array.isArray(p.sent)
      ? p.sent.filter(
          (x) =>
            typeof x === 'object' && !!x && typeof x.card === 'string' && seats(x.to) && x.to.length > 0 && Number.isFinite(x.at) && typeof x.hash === 'string',
        )
      : [];
    if (sent.length) p.sent = sent;
    else delete p.sent;
  }
  if (p.ready !== undefined) {
    const ready = Array.isArray(p.ready) ? p.ready.filter((id) => typeof id === 'string') : [];
    if (ready.length) p.ready = ready;
    else delete p.ready;
  }
}

/**
 * Rounds clearly already on screen count as introduced: a game saved before a round reached backwards was kept (going
 * back counted as shown then) doesn't replay its title card or intro on stream. Those with points given, played tiles,
 * a Final's or board game's state, and the round on screen.
 */
function seedIntroduced(session: Session, game: Game): Session {
  const ids = new Set([session.final?.roundId, ...Object.keys(session.finals ?? {}), ...Object.keys(session.boardgames ?? {})]);
  const shown = new Set([
    ...(session.scoreLog ?? []).flatMap((e) => (typeof e.round === 'number' ? [e.round] : [])),
    ...Object.keys(session.used ?? {}).flatMap((id) => findClueRef(game, id)?.round ?? []),
    ...game.rounds.flatMap((r, i) => (ids.has(r.id) ? [i] : [])),
  ]);
  if (session.phase !== 'end' && session.phase !== 'tiebreaker') shown.add(session.currentRound);
  const had = session.introducedRounds ?? [];
  const added = [...shown].filter((i) => i >= 0 && i < game.rounds.length && !had.includes(i));
  if (added.length) session.introducedRounds = [...had, ...added];
  return session;
}

/** Players ranked by score, highest first. */
export function standings(session: Session): { player: Player; score: number }[] {
  const ranked = session.players.map((player) => ({ player, score: score(session, player.id) }));
  const won = tieWinner(session, ranked);
  return ranked.sort((a, b) => b.score - a.score || (b.player.id === won ? 1 : 0) - (a.player.id === won ? 1 : 0));
}

/**
 * The tiebreaker's winner, while it still settles a tie for first (their score is the top one). A score fixed later
 * that takes them out of first leaves them sharing their place like anyone else.
 */
function tieWinner(session: Session, ranked: { player: Player; score: number }[]): string | undefined {
  // (Who is level on top, from these scores: tiedForFirst ranks with this.)
  const top = Math.max(...ranked.map((r) => r.score));
  return tiebreakHolds(
    session,
    ranked.filter((r) => r.score === top).map((r) => r.player.id),
  )
    ? session.rollOffWinner
    : undefined;
}

/** Standings with each player's place, equal scores sharing one ("1, 1, 3"). */
export function places(session: Session): { player: Player; score: number; place: number }[] {
  const ranked = standings(session);
  // The tiebreaker roll-off's winner has first place alone; the players they were tied with share the next one.
  const winner = tieWinner(session, ranked);
  const won = (id: string) => id === winner;
  return ranked.map((r) => ({ ...r, place: ranked.findIndex((x) => x.score === r.score && won(x.player.id) === won(r.player.id)) + 1 }));
}
