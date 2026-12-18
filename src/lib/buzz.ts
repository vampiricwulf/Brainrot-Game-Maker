// Buzzer mode's state during a clue: whether the buzzers are open, who is answering, who already missed it. The host
// decides all of it (keys, the host panel, a phone's buzz that the buzzer room let through); it lives in Live, so the
// audience window shows "🎤 Ann is answering", and the phones get it through hostState().
import {
  CARD_HINT_MAX,
  CARD_ROLE_MAX,
  CARD_TEXT_MAX,
  CARDS_BYTES,
  CARDS_MAX,
  cleanSheets,
  clip,
  clipUnits,
  COVER_TEXT_MAX,
  CLUE_TEXT_MAX,
  SETTING_UP,
  STARTS_SOON,
  WAGER_MAX,
  type BuzzPhase,
  type HostCard,
  type HostState,
  type WagerAsk,
  type AnswerAsk,
  type AnswerVerdict,
  type AutoSent,
  type PassAsk,
  type PhoneTimer,
  type QueuedBuzz,
  type SeatResult,
  type SheetRow,
} from './buzzproto';
import {
  categoryLabel,
  finalName,
  formatPoints,
  isBoard,
  PARTNER_GAMES,
  roundName,
  playsNoAnswer,
  takesTyped,
  type Clue,
  type SentCard,
  type CardTo,
  type FinalRound,
  type Game,
  type Id,
  type PartnerState,
  type PartnerRules,
  type Session,
  type Slide,
  type SlideElement,
  type TextEl,
  type Reveals,
  type AskedQuestion,
} from './model';
import {
  cardHash,
  cardLines,
  cardSlides,
  describer,
  giverLine,
  partnerPlayers,
  partnerRoles,
  partnerRules,
  partnerVerdict,
  partOfTo,
  partsLine,
  partWords,
  lowerWord,
  resultLine,
  type CardPart,
  manyVerb,
  partNames,
  partSides,
  sideIds,
  sidesOn,
  sidesText,
  rivalIds,
  rivalPart,
  rivalsOn,
  raceOn,
  guessOn,
  guessersNow,
  raceLine,
  type PartNames,
} from './partner';
import { ANY_SERVER, cardWords, phoneCard, type PhoneCan } from './phonecard';
import { cardsOut, sentSlide, sentState, wireId } from './sentcards';
import { whosUp } from './picker';
import { itemHidden } from './hidden';
import { usableChoices } from './choices';
import type { TimerState } from './live';
import {
  clueMarks,
  currentClueInfo,
  currentFinal,
  ddCap,
  finalTag,
  finalWagerCap,
  toolOnlyClue,
  nameList,
  partnerSteal,
  partnerBuzz,
  partnerTonight,
  roundComplete,
  score,
  shownQuestionSlide,
  tiebreakHolds,
  tiedForFirst,
  wagerFromPhone,
  askedSaid,
  askedSlide,
  askedUp,
  askTag,
  tbTag,
  valueSaid,
} from './session';

export interface BuzzState {
  phase: BuzzPhase;
  /** Goes up by one each time the buzzers open (a phone's buzz names the opening it was for). */
  armId: number;
  /** Who is answering (phase 'answering'). */
  answering: Id | null;
  /** Players who already missed this clue: they can't buzz again until 0 opens the buzzers for everyone. */
  lockedOut: Id[];
  /** Phone buzzers: a tie the host rolled for, in roll order (answering first). Dropped by any other change. */
  rollOrder?: Id[];
  /** Answered right: the clue is over (phones say who got it, not "Get ready"). Dropped by any other change. */
  done?: boolean;
  doneBy?: Id | null;
  /**
   * Teams (⚙ Teams on the 📱 card): who on the answering team buzzed (their own name, from their phone), so the host and
   * viewers see "Ann (Red team)". Left out when nobody did (the host picked the team) or teams are off.
   */
  by?: string;
  /**
   * The opening the clue started on (its armId then), while the buzzers wait for the host (U): they were never opened on
   * this clue while armId is still this (see buzzNeverOpened). Dropped by any other change.
   */
  armAt?: number;
  /**
   * When this clue's passes began (the clue opening, or ↺ Reset): it names the round of passes phones pass in
   * (passAsk), so a new one starts with nobody passed. Kept by every change on the clue (a wrong answer, an Undo of it).
   */
  passAt?: number;
}

/** A place in the buzz order: a player (team) id, or (teams) with the name of the team member who buzzed. */
export type QueuedId = Id | { id: Id; by?: string };

/** Teams are on: each player is a team that any number of phones join (the 📱 card's Teams). */
export const teamsOn = (settings: { buzzTeams?: boolean }): boolean => !!settings.buzzTeams;

/** Who buzzed, as the host and viewers see it: "Ann (Red team)" for a team member, else the player's name. */
export const whoBuzzed = (name: string, by?: string | null): string => (by ? `${by} (${name})` : name);

/**
 * 🔔 Test the buzzers (the pre-game screen's practice race), a row per player: who buzzed, fastest first, with their
 * reaction time (reactMs; from an older buzzer server only how far behind the first: afterMs), then the players whose
 * phone is in the room (`phoneSeats`) but never buzzed (`silent`: flagged), then those with no phone in it. (The host
 * isn't told of a buzz that came too early, so a phone locked out by one and never buzzed again is flagged the same way:
 * "no buzz in time", not a phone that doesn't work.)
 */
export interface PracticeRow {
  id: Id;
  name: string;
  place?: number;
  reactMs?: number;
  afterMs?: number;
  by?: string;
  silent?: boolean;
  noPhone?: boolean;
}
export function practiceRows(players: readonly { id: Id; name: string }[], queue: readonly QueuedBuzz[], phoneSeats: readonly Id[]): PracticeRow[] {
  const nameOf = (id: Id) => players.find((p) => p.id === id)?.name ?? '?';
  const buzzed = queue
    .filter((q, i) => players.some((p) => p.id === q.seatId) && queue.findIndex((x) => x.seatId === q.seatId) === i)
    .map((q, i): PracticeRow => ({
      id: q.seatId,
      name: nameOf(q.seatId),
      place: i + 1,
      afterMs: q.afterMs,
      ...(q.reactMs !== undefined ? { reactMs: q.reactMs } : {}),
      ...(q.by ? { by: q.by } : {}),
    }));
  const rest = players
    .filter((p) => !buzzed.some((r) => r.id === p.id))
    .map((p): PracticeRow => ({ id: p.id, name: p.name, ...(phoneSeats.includes(p.id) ? { silent: true } : { noPhone: true }) }));
  return [...buzzed, ...rest];
}
const secs = (ms: number): string => `${(ms / 1000).toFixed(2)} s`;
/** A practice row in words: "1. Ann · 0.31 s", "⚠ Cy: no buzz in time", "Dee: no phone in the room". */
export function practiceLine(r: PracticeRow): string {
  if (r.silent) return `⚠ ${r.name}: no buzz in time`;
  if (r.noPhone) return `${r.name}: no phone in the room`;
  const time = r.reactMs !== undefined ? secs(r.reactMs) : r.place === 1 ? 'first' : `+${secs(r.afterMs ?? 0)}`;
  return `${r.place}. ${whoBuzzed(r.name, r.by)} · ${time}`;
}

/**
 * The buzz order with each player (team) once, fastest first: a teammate's later buzz never counts as another place.
 * (The buzzer room already sends it so; this keeps the host's side right whatever it is given.)
 */
export function buzzOrder(queue: QueuedId[]): { id: Id; by?: string }[] {
  const seen = new Set<Id>();
  const out: { id: Id; by?: string }[] = [];
  for (const q of queue) {
    const e = typeof q === 'string' ? { id: q } : q;
    if (seen.has(e.id)) continue;
    seen.add(e.id);
    out.push(e.by ? { id: e.id, by: e.by } : { id: e.id });
  }
  return out;
}

/** The round of passes `b` is in, carried over to the state after it. */
const keepPass = (b: Pick<BuzzState, 'passAt'>): { passAt?: number } => (b.passAt !== undefined ? { passAt: b.passAt } : {});

export function newBuzz(armId = 0): BuzzState {
  return { phase: 'lobby', armId, answering: null, lockedOut: [] };
}

/** No clue to buzz on (the board, a Daily Double, another round): nothing open, nobody locked out. */
export function buzzIdle(b: BuzzState): BuzzState {
  return { phase: 'lobby', armId: b.armId, answering: null, lockedOut: [] };
}

/**
 * The buzzers as they are, numbered from the room's latest opening (`roomArmId`) when that's further on: a 🔔 Test the
 * buzzers between clues used an opening the board's buzzers never had, and the next clue's has to come after it (the
 * room keeps a decided race's winner for an 'armed' with its armId; the host drops the practice's buzzes).
 */
export function buzzFromRoom(b: BuzzState, roomArmId: number): BuzzState {
  return roomArmId > b.armId ? { ...b, armId: roomArmId } : b;
}

/**
 * A tile opened: nobody is locked out; the buzzers open now, or (`armNow` false) once the host opens them (`armAt`
 * notes the opening it started on). Its passes start now (`now`: the time).
 */
export function buzzClueOpened(b: BuzzState, armNow: boolean, now = Date.now(), out: Id[] = []): BuzzState {
  // (`out`: who isn't in this question at all, locked out from the start: the tiebreaker's untied players.)
  return armNow
    ? { phase: 'armed', armId: b.armId + 1, answering: null, lockedOut: [...out], passAt: now }
    : { phase: 'closed', armId: b.armId, answering: null, lockedOut: [...out], armAt: b.armId, passAt: now };
}

/**
 * The players who can't buzz on the tiebreaker at all: everyone not tied for first (their phones are locked out from
 * the start, through U, 0 and every miss). Empty off the tiebreaker.
 */
export function tiebreakOut(session: Session): Id[] {
  if (session.phase !== 'tiebreaker') return [];
  const tied = tiedForFirst(session).map((p) => p.id);
  return session.players.filter((p) => !tied.includes(p.id)).map((p) => p.id);
}

/** The question the buzzers are for has its answer on screen: an open clue's, or the tiebreaker's. */
export const buzzAnswerUp = (session: Pick<Session, 'phase' | 'revealed' | 'tiebreakerRevealed'>): boolean =>
  session.phase === 'tiebreaker' ? !!session.tiebreakerRevealed : session.phase === 'clue' && session.revealed;

/**
 * The host opens the buzzers (U) and hasn't on this clue: closed since it opened, never armed, nobody answered (a pick by
 * hand, a right answer or a miss changes it). Not once they were opened and closed again, after a reload too.
 */
export const buzzNeverOpened = (b: BuzzState | null | undefined): boolean =>
  !!b && b.phase === 'closed' && b.armAt === b.armId && !b.done && !b.lockedOut.length;

/**
 * A tile with no answer step (📽️ Just slides, or an older one of another type) opens with the buzzers shut, whatever
 * Buzzers open says: the host talks over its slides, and opens them (U) if it's to be a race. Not a wheel or dice tile
 * with nothing to ask.
 */
export const buzzOpensShut = (clue: Clue | undefined): boolean => !!clue && playsNoAnswer(clue) && !toolOnlyClue(clue);

/** Such a tile, its buzzers not opened yet (U): a pick is only a pick, 0 only lets it go, and the phones wait. */
export const buzzWaitsForU = (clue: Clue | undefined, b: BuzzState | null | undefined): boolean => buzzOpensShut(clue) && buzzNeverOpened(b);

/** Open the buzzers (for everyone not locked out). With everyone locked out they stay closed. */
export function buzzArm(b: BuzzState, players: Id[]): BuzzState {
  const left = players.filter((id) => !b.lockedOut.includes(id));
  if (players.length && !left.length) {
    const { by: _by, ...rest } = b;
    return { ...rest, phase: 'closed', answering: null };
  }
  return { phase: 'armed', armId: b.armId + 1, answering: null, lockedOut: [...b.lockedOut], ...keepPass(b) };
}

/**
 * U resets the buzzers (as 0 does) rather than opening them: while someone is answering, and once everyone has missed
 * (`buzzArm` would leave them shut). Everyone passed leaves them armed: U does nothing there.
 */
export function uResets(b: BuzzState, players: Id[]): boolean {
  return b.phase === 'answering' || buzzArm(b, players).phase !== 'armed';
}

/** 0: everyone may buzz again (the locked-out players too, and those who passed: the passes start over at `now`). */
export function buzzReset(b: BuzzState, now = Date.now()): BuzzState {
  return { phase: 'armed', armId: b.armId + 1, answering: null, lockedOut: [], passAt: now };
}

/**
 * ↺ Reset buzzers on a partner clue whose guessers buzz in: everyone may buzz again but `out` (the players who aren't
 * guessing), and a new round of passes.
 */
export function buzzResetOut(b: BuzzState, out: Id[], now = Date.now()): BuzzState {
  return { ...buzzReset(b, now), lockedOut: [...out] };
}

/**
 * Player `id` buzzed in: they answer. Null when it doesn't count: someone is answering already, or they missed this clue.
 * `force` (the host picked them) skips both checks. `by` (teams): the team member who buzzed for team `id`.
 */
export function buzzTake(b: BuzzState, id: Id, force = false, by?: string): BuzzState | null {
  if (!force && (b.phase === 'answering' || b.phase === 'lobby' || b.lockedOut.includes(id))) return null;
  return { phase: 'answering', armId: b.armId, answering: id, lockedOut: [...b.lockedOut], ...(by ? { by } : {}), ...keepPass(b) };
}

/**
 * The one answering got it wrong: they're locked out (teams: the whole team, whoever on it buzzed). The next in the
 * clue's buzz order (`queue`, fastest first) who hasn't missed it answers now; with nobody left in it, the buzzers open
 * again for the rest (a rebound).
 */
export function buzzMissed(b: BuzzState, id: Id, players: Id[], queue: QueuedId[] = []): BuzzState {
  const lockedOut = b.lockedOut.includes(id) ? [...b.lockedOut] : [...b.lockedOut, id];
  const next = buzzOrder(queue).find((q) => !lockedOut.includes(q.id) && players.includes(q.id));
  if (next) return { phase: 'answering', armId: b.armId, answering: next.id, lockedOut, ...(next.by ? { by: next.by } : {}), ...keepPass(b) };
  return buzzArm({ ...b, answering: null, lockedOut }, players);
}

/**
 * Player `id` is answering on the buzzers and isn't locked out: they buzzed in on this opening (after a miss, only once
 * the buzzers opened again for them, U after everyone missed), so a ✘ is a new answer to judge, not the old one again.
 * (One the host picked by hand after a miss stays locked out: not this.)
 */
export function buzzedAgain(b: BuzzState | null | undefined, id: Id): boolean {
  return !!b && b.phase === 'answering' && b.answering === id && !b.lockedOut.includes(id);
}

/** Answered right: the buzzers close for this clue (0 opens them again). */
export function buzzDone(b: BuzzState): BuzzState {
  return { phase: 'closed', armId: b.armId, answering: null, lockedOut: [...b.lockedOut], done: true, doneBy: b.answering, ...keepPass(b) };
}

/**
 * Viewers see this item as soon as its slide is up: not a secret one, nor one they can't see yet (see-through, or
 * coming in seconds later, like a hint). The phones never get the others before viewers do.
 */
export const seenAtOnce = (e: SlideElement): boolean => !e.secret && e.opacity > 0 && (e.entrance?.delay ?? 0) <= 2;

/**
 * The question slide's words, for the phones: text boxes only, top to bottom, none hidden from viewers (nor covered). Its line breaks
 * stay (phones show them), but not its blank lines (a slide's spacing would be empty lines on a phone); cut with "…" at
 * CLUE_TEXT_MAX.
 */
export function questionText(s: Slide | undefined, reveals?: Reveals): string {
  if (!s) return '';
  // (Nor one still covered: its words reach the phones once the host shows it: Session.reveals, hidden.ts.)
  const texts = s.elements.filter((e): e is TextEl => e.kind === 'text' && seenAtOnce(e) && !!e.text.trim() && !itemHidden(reveals, e));
  texts.sort((a, b) => a.y - b.y || a.x - b.x);
  const words = texts
    .map((t) => t.text.trim())
    .join('\n')
    .replace(/\n[^\S\n]*(\n[^\S\n]*)+/g, '\n');
  return clipUnits(words, CLUE_TEXT_MAX);
}

/** The phones' status line while the host is back in the editor with the room kept open. */
export { SETTING_UP };

/**
 * A short line for the phones about what's on screen when nobody buzzes: the round starting, who picks, a Daily Double
 * (its player sees "you're up"), a partner clue (who plays which part), a Final, an RPG round, whose turn it is in a board game
 * round (that player sees "Your turn!"), the end.
 * Null during an ordinary clue. `room.cards`: the buzzer room takes cards, so its phones also grey their button and
 * show a small line under the big one (status.off, sub, seatsSub) on a partner clue. `room.partnerWheel`: the partner
 * wheel is up on stage (the picker's phone says it's spinning for their partner only then). `room.oldVerdicts` false
 * (sendsOldVerdicts): a judged Daily Double's player gets no line of their own ("You got it!"): their phone's result says it.
 */
export function phoneStatus(
  game: Game,
  session: Session,
  pregame = false,
  room: { cards: boolean; partnerWheel?: boolean; tbTyped?: boolean; oldVerdicts?: boolean } = { cards: false },
): HostState['status'] {
  if (pregame) return { text: STARTS_SOON };
  const nameOf = (id?: Id | null) => (id ? session.players.find((p) => p.id === id)?.name : undefined);
  const round = game.rounds[session.currentRound];
  if (session.phase === 'clue' && session.dd) {
    const id = session.dd.playerId;
    const who = nameOf(id);
    if (!who || !id) return { text: 'Daily Double!' };
    // Judged: how it went, as an ordinary clue's phones say who got it.
    const right = ddMark(game, session);
    if (right !== undefined)
      return room.oldVerdicts === false
        ? { text: `${who} ${right ? 'got' : 'missed'} the Daily Double` }
        : {
            text: `${who} ${right ? 'got' : 'missed'} the Daily Double`,
            seats: [id],
            seatsText: right ? (teamsOn(game.settings) ? 'Your team got it!' : 'You got it!') : 'Not this time',
          };
    return { text: `Daily Double: ${who}`, seats: [id], seatsText: teamsOn(game.settings) ? 'Daily Double — your team’s up!' : 'Daily Double — you’re up!' };
  }
  // A partner clue's miss let the others steal it: they buzz in as on any clue (nothing greyed), the two locked out.
  const steal = session.phase === 'clue' && session.partner && !session.revealed ? partnerSteal(session) : null;
  if (steal && !steal.by) return { text: clip(`🔔 Steal! ${nameList(steal.out.flatMap((id) => nameOf(id) ?? []))} missed it`, 120) };
  if (session.phase === 'clue' && session.partner)
    return room.cards
      ? partnerStatusOff(game, session, session.partner, !!room.partnerWheel)
      : partnerStatus(game, session, session.partner, !!room.partnerWheel);
  if (session.intro?.stage === 'title' && round) return { text: `${roundName(round, session.currentRound)} is starting` };
  switch (session.phase) {
    case 'board': {
      // Played out: nothing left to pick (the host's main button goes on).
      if (isBoard(round) && roundComplete(session, game)) return { text: `${roundName(round, session.currentRound)} is done` };
      const id = whosUp(game, session);
      const who = nameOf(id);
      // The picker's phone: "Your pick!" as its big line, what to do under it, where the room takes a small line (cards);
      // one line in a room from before.
      const pick = teamsOn(game.settings) ? 'Your team’s pick!' : 'Your pick!';
      const say = 'Tell the host which clue';
      return who && id
        ? { text: `${who} picks the next clue`, seats: [id], ...(room.cards ? { seatsText: pick, seatsSub: say } : { seatsText: `${pick} ${say}` }) }
        : null;
    }
    case 'final': {
      const f = currentFinal(session, game);
      const n = f ? finalName(f) : 'Final';
      // Its category is on screen from the wagers on, so the phones say it too.
      const cat = f?.category?.trim();
      if (cat) return { text: `${n} · ${cat}` };
      // (During the wagers each phone in it shows its wager box under this, which says so.)
      return { text: n };
    }
    case 'boardgame': {
      // Whose turn it is (the stage's banner says so too): "Your turn!" on that player's phone, the round's name under it.
      if (!round) return null;
      const name = roundName(round, session.currentRound);
      const id = whosUp(game, session);
      const who = nameOf(id);
      if (!who || !id) return { text: name };
      const turn = teamsOn(game.settings) ? 'Your team’s turn!' : 'Your turn!';
      return { text: `${who}’s turn`, seats: [id], ...(room.cards ? { seatsText: turn, seatsSub: name } : { seatsText: `${turn} ${name}` }) };
    }
    case 'rpg':
    case 'slides':
      return round ? { text: roundName(round, session.currentRound) } : null;
    case 'tiebreaker': {
      // The tied players buzz in (their buzzers open as on any clue); everyone else's phone says who is tied. (A room
      // from before takes one line.)
      const tied = tiedForFirst(session);
      if (!room.cards || tied.length < 2) return { text: 'Tiebreaker!' };
      return {
        text: 'Tiebreaker!',
        sub: clip(`${nameList(tied.map((p) => p.name))} are tied for first`, 120),
        seats: tied.map((p) => p.id),
        seatsText: 'Tiebreaker!',
        seatsSub: room.tbTyped ? 'Type your answer' : 'Buzz when it lights up',
      };
    }
    case 'end':
      return { text: 'Game over: thanks for playing!' };
  }
  return null;
}

/**
 * A 🤝 partner clue's line for the phones (partner-clues spec §19.4, with a room that takes no cards): who plays which
 * part, under each player's name, then how it went once it's judged. The picker's phone and the giver's say what's
 * theirs. Never what's on a card.
 */
function partnerStatus(game: Game, session: Session, s: PartnerState, wheel = false): HostState['status'] {
  const clue = currentClueInfo(session, game)?.clue;
  const rules = partnerRules(clue ?? {});
  const team = teamsOn(game.settings);
  const nameOf = (id?: Id) => (id ? session.players.find((p) => p.id === id)?.name : undefined);
  const here = (id?: Id): id is Id => !!nameOf(id);
  const line = (t: string) => clip(t, 120);
  const picker = here(s.pickerId) ? s.pickerId : undefined;
  if (!picker) return { text: '🤝 Partner clue!' };
  const { giver, guesser, solo } = partnerRoles(s);
  const paired = here(s.partnerId);
  if (s.stage === 'pick') {
    if (!paired)
      return {
        text: line(`🤝 Partner clue: ${nameOf(picker)} needs a partner…`),
        seats: [picker],
        seatsText: line(`🤝 ${team ? 'Your team’s' : 'Your'} partner clue! ${choosing(wheel)}`),
      };
    if (solo)
      return {
        text: line(`🤝 Partner clue: ${nameOf(picker)} plays it alone`),
        seats: [picker],
        seatsText: line(`🤝 ${team ? 'Your team plays' : 'You play'} this one alone!`),
      };
    // (Sides: everyone on either side.)
    if (sidesOn(s))
      return {
        text: line(`🤝 Partner clue: ${sidesText(session, s)}`),
        seats: [...sideIds(s).picker, ...sideIds(s).partner],
        seatsText: line(`🤝 ${team ? 'Your team plays' : 'You’re playing'} this one!`),
      };
    return {
      text: line(`🤝 Partner clue: ${nameOf(picker)} + ${nameOf(s.partnerId)}`),
      seats: [picker, s.partnerId!],
      seatsText: line(`🤝 ${team ? 'Your team plays' : 'You two play'} this one!`),
    };
  }
  if (!paired) return { text: line(`🤝 Partner clue: ${nameOf(picker)}`) };
  const names = partNames(session, s, solo);
  // Judged (both marked since the tile opened), until the answer shows: how it went, for everyone.
  const marks = clueMarks(session, s.clue, s.at ?? 0);
  if (!session.revealed && partnerVerdict(s, marks).judged)
    return { text: line(resultLine(s, marks, (id) => nameOf(id) ?? '?', game.settings.currencySymbol)) };
  const text = line(bigLine(session, s, rules, names));
  if (session.revealed) return { text };
  // (The guessers buzz in: the buzzers are out, each group its big line and no small ones: this room has none.)
  const pb = buzzLines(game, session, s, rules, names);
  if (pb) {
    const { sub: _sub, seatsSub: _ss, also, ...st } = pb;
    return { ...st, text, ...(also ? { also: { seats: also.seats, text: also.text } } : {}) };
  }
  if (solo || !here(giver)) return { text };
  // (Each for themselves: the others racing to guess get the race, those judged already left out (their phone says how
  // it went); the picker their own "You're describing!". Giving, each their own "You're describing!".)
  if (rivalsOn(s) && rivalPart(s) === 'guesser')
    return withAlso({ text, seats: rivalIds(s).filter((id) => here(id) && !marks[id]), seatsText: line(RACE) }, [picker], line(giverLine(rules)));
  return {
    text,
    // (Each for themselves, the others giving: those judged already left out, as racing.)
    seats: partSides(s).givers.filter((id) => here(id) && !(rivalsOn(s) && marks[id])),
    seatsText: line(giverLine(rules, team || (!rivalsOn(s) && partSides(s).givers.length > 1))),
  };
}

/**
 * A partner clue's big line on the phones: who plays which part ("🤝 Ann describes → Bob, Cat & Dan buzz to guess", the
 * guessers' verb "buzz to guess" when they buzz in), or a race's ("⚔ Ann vs everyone else: first right answer wins").
 */
function bigLine(session: Session, s: PartnerState, rules: PartnerRules, names: PartNames): string {
  if (raceOn(s)) {
    const [picker, partner] = sidesText(session, s).split(' vs ');
    return raceLine({ picker, partner: partner ?? '?' }, { past: session.revealed });
  }
  return `🤝 ${partsLine(rules, names, { past: session.revealed, buzz: guessOn(s) })}`;
}

/** Each for themselves, the others guessing: their phones' line. */
const RACE = '🎯 Race to guess! First right answer scores';

/** PARTNER UP!'s small line for everyone: whether anyone buzzes. */
const upLine = (s: PartnerState): string =>
  raceOn(s) ? 'A race: everyone buzzes in' : guessOn(s) ? 'Partner clue: the guessers buzz in' : 'Partner clue: nobody buzzes';

/**
 * A partner clue whose guessers buzz in (partnerBuzz), from the question on: the phones' lines with the buzzers out (no
 * `off`). The guessers with no mark get theirs (a race: everyone on a side), the describers theirs (`also`), everyone
 * else (the left out, a guesser who guessed wrong) the big line and "You’re not in this one". Null when nobody buzzes.
 */
function buzzLines(game: Game, session: Session, s: PartnerState, rules: PartnerRules, names: PartNames): HostState['status'] {
  const pb = partnerBuzz(session);
  if (!pb) return null;
  const team = teamsOn(game.settings);
  const nameOf = (id?: Id) => (id ? (session.players.find((p) => p.id === id)?.name ?? '?') : '?');
  const line = (t: string) => clip(t, 120);
  const marks = clueMarks(session, s.clue, s.at ?? 0);
  const lose = rules.together ? ' · a wrong guess costs you all' : '';
  const base = { text: '', sub: line('You’re not in this one') };
  if (raceOn(s)) {
    const [picker, partner] = sidesText(session, s).split(' vs ');
    return {
      ...base,
      seats: pb.can,
      seatsText: line('⚔ Race! First right answer wins'),
      seatsSub: line(`${picker} vs ${partner ?? '?'}: buzz when you know it${lose}`),
    };
  }
  const { givers, guessers } = partSides(s);
  const many = givers.length > 1;
  const describing = `${many ? `${names.giver} ${manyVerb(DOING_NOW[rules.game], !!names.givers)}` : `${nameOf(givers[0])} ${DOING_NOW[rules.game]}`}: buzz when you know it${lose}`;
  // (Each for themselves, the picker describing: today's shape, the racers buzzing, the picker their own line.)
  if (rivalsOn(s) && rivalPart(s) === 'guesser')
    return withAlso(
      { ...base, seats: pb.can, seatsText: line(RACE), seatsSub: line(describing) },
      [s.pickerId!].filter((id) => pb.out.includes(id)),
      line(giverLine(rules)),
      line(`You’re the ${lowerWord(partWords(rules).giver)}: the others race to guess`),
    );
  const st = {
    ...base,
    seats: pb.can,
    seatsText: line(`🎯 ${team ? 'Your team is' : guessers.length > 1 ? 'Your side is' : 'You’re'} guessing!`),
    seatsSub: line(describing),
  };
  // (The describers: each for themselves, those not judged yet; else all of them.)
  const who = (rivalsOn(s) ? rivalIds(s).filter((id) => !marks[id]) : givers).filter((id) => pb.out.includes(id));
  const sub = rivalsOn(s)
    ? `Each for themselves: you score if ${nameOf(s.pickerId)} gets it from you`
    : guessers.length > 1
      ? 'The others buzz in to guess'
      : `${nameOf(guessers[0])} buzzes in to guess`;
  return withAlso(st, who, line(giverLine(rules, team || (!rivalsOn(s) && many))), line(sub));
}

/**
 * A status line with a second group of seats seeing their own lines (HostState.status.also): a partner race's picker,
 * say. Left as it is with nobody in the group.
 */
function withAlso(st: HostState['status'], ids: Id[], text: string, sub?: string): HostState['status'] {
  if (!st || !ids.length) return st;
  return { ...st, also: { seats: ids, text, ...(sub ? { sub } : {}) } };
}

/**
 * The picker's phone while their partner is still to choose: the wheel turning for them only while it's up on stage
 * (the host may choose one by hand instead, or not have spun yet).
 */
const choosing = (wheel: boolean): string => (wheel ? 'Spinning for your partner…' : 'Your partner is being picked…');

/** What each part is doing, for the guesser's phone: "Bob is describing", "Bob is drawing". */
const DOING_NOW: Record<keyof typeof PARTNER_GAMES, string> = {
  describe: 'is describing',
  draw: 'is drawing',
  act: 'is acting it out',
  help: 'is helping',
  split: 'has half A',
  custom: 'is giving the clues',
};

/**
 * A 🤝 partner clue's lines for a room that takes cards (partner-clues spec §8.2, §19.4): every phone's button greyed
 * (off) from the tile opening until it closes, with who plays which part as the big line and what's going on as the
 * small one; the picker's phone (then the two, then the guesser's) says what's theirs. Never what's on a card: a card
 * goes to its phones as a card (HostState.cards).
 */
function partnerStatusOff(game: Game, session: Session, s: PartnerState, wheel = false): HostState['status'] {
  const clue = currentClueInfo(session, game)?.clue;
  const rules = partnerRules(clue ?? {});
  const team = teamsOn(game.settings);
  const nameOf = (id?: Id) => (id ? session.players.find((p) => p.id === id)?.name : undefined);
  const here = (id?: Id): id is Id => !!nameOf(id);
  const line = (t: string) => clip(t, 120);
  const off = (text: string, sub?: string, seats?: { ids: Id[]; text: string; sub?: string }): HostState['status'] => ({
    text: line(text),
    off: true,
    ...(sub ? { sub: line(sub) } : {}),
    ...(seats ? { seats: seats.ids, seatsText: line(seats.text), ...(seats.sub ? { seatsSub: line(seats.sub) } : {}) } : {}),
  });
  const picker = here(s.pickerId) ? s.pickerId : undefined;
  if (!picker) return off('🤝 Partner clue!', 'Nobody buzzes on this one');
  const { giver, guesser, solo } = partnerRoles(s);
  const paired = here(s.partnerId);
  // Teams: one person on the picker's team describes to the rest (spec §10.2). The team's line goes to every phone on
  // it, the describer's too, so it says who describes; their part is on their cards.
  const m = team ? describer(s) : undefined;
  if (m) {
    const names = { giver: m.name, guesser: nameOf(picker) };
    const marks = clueMarks(session, s.clue, s.at ?? 0);
    if (s.stage !== 'pick' && !session.revealed && partnerVerdict(s, marks).judged)
      return off(resultLine(s, marks, (id) => nameOf(id) ?? '?', game.settings.currencySymbol));
    const text = bigLine(session, s, rules, names);
    if (session.revealed) return off(text);
    const then = s.stage === 'pick' ? 'wait for the question' : rules.typeGuess ? 'type your guess' : 'say it out loud';
    return off(text, 'Nobody buzzes on this one', { ids: [picker], text: '🤝 Your team plays this one!', sub: `${m.name} ${DOING_NOW[rules.game]}: ${then}` });
  }
  if (s.stage === 'pick') {
    if (!paired)
      return off('🤝 Partner clue', `${nameOf(picker)} needs a partner…`, {
        ids: [picker],
        text: `🤝 ${team ? 'Your team’s' : 'Your'} partner clue!`,
        sub: choosing(wheel),
      });
    // (Teams: the picker's own team plays it, one of them describing once the host has chosen who: §10.2.)
    if (solo && team)
      return off('🤝 Partner clue', `${nameOf(picker)} plays it`, { ids: [picker], text: '🤝 Your team plays this one!', sub: 'Wait for the question' });
    if (solo)
      return off('🤝 Partner clue', `${nameOf(picker)} plays it alone`, { ids: [picker], text: '🤝 You play this one alone!', sub: 'Wait for the question' });
    if (sidesOn(s))
      return off(`🤝 ${sidesText(session, s)}`, upLine(s), {
        ids: [...sideIds(s).picker, ...sideIds(s).partner],
        text: `🤝 ${team ? 'Your team plays' : 'You’re playing'} this one!`,
        sub: 'Wait for the question',
      });
    return off(`🤝 ${nameOf(picker)} + ${nameOf(s.partnerId)}`, upLine(s), {
      ids: [picker, s.partnerId!],
      text: `🤝 ${team ? 'Your team plays' : 'You two play'} this one!`,
      sub: 'Wait for the question',
    });
  }
  if (!paired) return off(`🤝 Partner clue: ${nameOf(picker)}`, 'Nobody buzzes on this one');
  const names = partNames(session, s, solo);
  const marks = clueMarks(session, s.clue, s.at ?? 0);
  if (!session.revealed && partnerVerdict(s, marks).judged) return off(resultLine(s, marks, (id) => nameOf(id) ?? '?', game.settings.currencySymbol));
  const text = bigLine(session, s, rules, names);
  if (session.revealed) return off(text);
  // (The guessers buzz in: no `off`, the buzzers are out.)
  const pb = buzzLines(game, session, s, rules, names);
  if (pb) return { ...pb, text: line(text) };
  if (solo || !here(guesser) || !here(giver)) return off(text, 'Nobody buzzes on this one');
  const typed = !!rules.typeGuess;
  // (Each for themselves, the others guessing: the race, on each of their phones not judged yet (a phone judged says how
  // it went); the picker's phone, their own line with their part's word.)
  if (rivalsOn(s) && rivalPart(s) === 'guesser')
    return withAlso(
      off(text, 'Nobody buzzes on this one', {
        ids: rivalIds(s).filter((id) => here(id) && !marks[id]),
        text: RACE,
        sub: `${nameOf(s.pickerId)} ${DOING_NOW[rules.game]}: ${typed ? 'type your guess' : 'say it out loud'}`,
      }),
      [picker],
      line(giverLine(rules)),
      line(`You’re the ${lowerWord(partWords(rules).giver)}: the others race to guess`),
    );
  // (Sides: every guesser's phone; with several giving, "Bob & Cat: …".)
  const many = partSides(s).givers.length > 1;
  const st = off(text, 'Nobody buzzes on this one', {
    ids: partSides(s).guessers.filter(here),
    text: `🎯 ${team ? 'Your team is' : partSides(s).guessers.length > 1 ? 'Your side is' : 'You’re'} guessing!`,
    sub: `${many ? `${names.giver} ${manyVerb(DOING_NOW[rules.game], !!names.givers)}:` : `${nameOf(giver)} ${DOING_NOW[rules.game]}:`} ${typed ? 'type your guess' : 'say it out loud'}`,
  });
  // (Each for themselves, the others giving: each of their phones not judged yet, its own line with the part's word.)
  if (rivalsOn(s))
    return withAlso(
      st,
      rivalIds(s).filter((id) => here(id) && !marks[id]),
      line(giverLine(rules)),
      line(`Each for themselves: you score if ${nameOf(picker)} gets it from you`),
    );
  return st;
}

/**
 * The open 🤝 partner clue's cards as the buzzer room gets them (partner-clues spec §14.9, §19.1): built only from what
 * the host sent (its sends in Session.cards, partner.ts cardSends), to exactly its recipients still in the game. Never the clue's cards by
 * themselves. A send whose card was edited since (its hash) is left out, so a phone never shows what the host didn't
 * send. One card per send, or, for a send to more than one part (the describer and someone else, say), one per part
 * with its own lines (its id `<send>~g`, `~q`, `~o` or `~p`: sendOf), each marked shared; which a phone has stays as it
 * was sent (CardTo.part). While one person on the picker's team describes to the rest, the rest of the team gets a
 * line with the describer's card and nothing of it (`<send>~t`). Open (not "The answer's on screen") until the answer
 * shows. `room`: the files the room holds (null: it takes none). Null when nothing is out.
 */
export function partnerCards(game: Game, session: Session, room: PhoneCan): HostCard[] | null {
  const s = session.partner;
  const clue = session.phase === 'clue' ? currentClueInfo(session, game)?.clue : undefined;
  const sends = s ? (session.cards ?? []).filter((c) => c.partner === s.clue) : [];
  if (!s || !sends.length || !clue || clue.id !== s.clue) return null;
  const rules = partnerRules(clue);
  const nameOf = (id: Id) => session.players.find((p) => p.id === id)?.name ?? '?';
  const wire = (t: CardTo): HostCard['to'][number] => ({
    seat: t.seat,
    ...(t.member ? { member: t.member.id } : t.except?.length ? { except: [...t.except] } : {}),
  });
  const out: HostCard[] = [];
  /** The describer's card went out, and the rest of their team has had no card of this clue: their line goes with it. */
  let roleFor: { send: SentCard; to: CardTo } | null = null;
  let restHas = false;
  for (const send of sends) {
    const k = send.content;
    const card = 'card' in k ? cardSlides(clue).find((c) => c.id === k.card) : undefined;
    if (!card || cardHash(card) !== send.hash) continue;
    const to = send.to.filter((t) => session.players.some((p) => p.id === t.seat));
    if (!to.length) continue;
    const pc = phoneCard(game, card, room);
    const id = wireId(send);
    const groups: { part: CardPart; to: CardTo[] }[] = [];
    for (const t of to) {
      const part = t.part ?? partOfTo(s, t);
      const g = groups.find((x) => x.part === part);
      if (g) g.to.push(t);
      else groups.push({ part, to: [t] });
    }
    for (const g of groups)
      out.push({
        id: groups.length > 1 ? `${id}~${PART_ID[g.part]}` : id,
        to: g.to.map(wire),
        open: !session.revealed,
        ...cardLines(rules, s, card, g.to, nameOf),
        ...(groups.length > 1 ? { shared: true } : {}),
        ...(pc.title ? { title: pc.title } : {}),
        ...(pc.text ? { text: pc.text } : {}),
        ...(pc.media.length ? { media: pc.media } : {}),
      });
    const one = to.find((t) => t.member && t.seat === s.pickerId);
    if (one && !roleFor) roleFor = { send, to: one };
    if (to.some((t) => !t.member && t.seat === s.pickerId)) restHas = true;
  }
  if (roleFor && !restHas && roleFor.to.member) {
    const m = roleFor.to.member;
    out.push({
      id: `${wireId(roleFor.send)}~t`,
      to: [{ seat: roleFor.to.seat, except: [m.id] }],
      open: !session.revealed,
      role: partWords(rules).guesser,
      hint: clip(`🎯 Your team is guessing! ${m.name} ${DOING_NOW[rules.game]}`, CARD_HINT_MAX),
      tap: false,
    });
  }
  return out.length ? fitCards(out.slice(-CARDS_MAX)) : null;
}

/**
 * The 🤫 cards the host sent with 🤫 Send a card… or from a tile's panel (Session.cards, partner-clues spec §12) as the
 * buzzer room gets them: those still out, to exactly their recipients still in the game. A card made in the editor (a
 * tile's or a 🤫 Card) edited since it went is left out (its hash), so a phone never shows what the host didn't send.
 * One on a tile says "The answer's on screen" once the answer shows. `room`: the files the room holds (null: it takes
 * none). Null when none are out. (A 🤝 partner clue's sends are kept there too: partnerCards builds those, per part.)
 */
export function sessionCards(game: Game, session: Session, room: PhoneCan): HostCard[] | null {
  const out: HostCard[] = [];
  for (const c of cardsOut(game, session)) {
    if (c.partner) continue;
    const slide = sentSlide(game, c);
    if (!slide || cardHash(slide) !== c.hash) continue;
    const to = c.to.filter((t) => session.players.some((p) => p.id === t.seat));
    if (!to.length) continue;
    const pc = phoneCard(game, slide, room);
    out.push({
      id: wireId(c),
      to: to.map((t) => ({ seat: t.seat, ...(t.member ? { member: t.member.id } : t.except?.length ? { except: [...t.except] } : {}) })),
      open: c.until !== 'tile' || !session.revealed,
      ...(c.role ? dealLines(c.role, slide) : { ...(pc.title ? { title: pc.title } : {}), ...(pc.text ? { text: pc.text } : {}) }),
      ...(pc.media.length ? { media: pc.media } : {}),
    });
  }
  return out.length ? out : null;
}

/**
 * A 🎭 deal's card in words: its part is its secret ("You're the Spy"), so it goes under Tap to see as the card's
 * title, the card's own words after it, in their places' order ("The location:" then the slice it drew). Never the role
 * line, which a phone shows over the cover, where a neighbour could read it.
 */
function dealLines(role: string, slide: Slide): Pick<HostCard, 'title' | 'text'> {
  const text = clip(cardWords(slide), CARD_TEXT_MAX);
  return { title: `You’re the ${clip(role, CARD_ROLE_MAX)}`, ...(text ? { text } : {}) };
}

/** When a card on the wire was sent: every id ends in its send's time (cardId, sentCardId). */
const sentAt = (wireId: string): number => Number(sendOf(wireId).split(':').pop()) || 0;

/**
 * The open partner clue's sends (partnerCards) and the cards out (sessionCards) together, the oldest send first, as the
 * room gets them (a phone shows them newest first, whichever kind each is). One send's parts stay together.
 */
function roomCards(game: Game, session: Session, room: PhoneCan): HostCard[] {
  return [...(partnerCards(game, session, room) ?? []), ...(sessionCards(game, session, room) ?? [])].sort((a, b) => sentAt(a.id) - sentAt(b.id));
}

/**
 * Every 🤫 card the buzzer room gets now: the open partner clue's sends and the cards sent with 🤫 Send a card… or from
 * a tile's panel, in the order sent (roomCards), at most CARDS_MAX (the newest) in CARDS_BYTES. Null when none are out.
 */
export function hostCards(game: Game, session: Session, room: PhoneCan): HostCard[] | null {
  const all = roomCards(game, session, room);
  return all.length ? fitCards(all.slice(-CARDS_MAX)) : null;
}

/**
 * The cards out that the buzzer room isn't told, as hostCards keeps only the newest CARDS_MAX: only ever when a 🎭 deal
 * handed out before the room took cards took them past that (every send since is refused past it). Then any card out
 * before the newest CARDS_MAX is left off: the deal's own first ones, or cards that went before it (to the 🪟 card
 * window, say). Their ids on the wire.
 */
export function cardsLeftOff(game: Game, session: Session): string[] {
  const all = roomCards(game, session, ANY_SERVER);
  return all.slice(0, Math.max(0, all.length - CARDS_MAX)).map((c) => c.id);
}

/** The cards out the room isn't told (cardsLeftOff), by send: a card out's wireId is one of these, a send's parts as one. */
export const cardsLeftOffSends = (game: Game, session: Session): Set<string> => new Set(cardsLeftOff(game, session).map(sendOf));

/**
 * How many 🤫 cards the buzzer room is told now: the open partner clue's (one per part of a send) and the cards out. A
 * card made in the editor and changed there since it went (sessionCards leaves it off the phones until ↻ Send again)
 * keeps its place: ↻, or a ▶ Resume that undoes the change, puts it back on the phones without a press of 📤 Send, so
 * the room must have room for it then. (A partner clue's send edited since holds no place: ↻ Send again is a press.)
 */
export function roomCardCount(game: Game, session: Session): number {
  const edited = cardsOut(game, session).filter(
    (c) => !c.partner && sentState(game, c) === 'edited' && c.to.some((t) => session.players.some((p) => p.id === t.seat)),
  ).length;
  return (partnerCards(game, session, ANY_SERVER)?.length ?? 0) + (sessionCards(game, session, ANY_SERVER)?.length ?? 0) + edited;
}

/** How many cards the room would be told after `go`, made on a copy of the session. */
export function roomCardsAfter(game: Game, session: Session, go: (trial: Session) => void): number {
  const trial: Session = {
    ...session,
    partner: session.partner ? JSON.parse(JSON.stringify(session.partner)) : session.partner,
    // (A deep copy: a partner clue's sends are rewritten by its verbs.)
    cards: session.cards ? JSON.parse(JSON.stringify(session.cards)) : session.cards,
  };
  go(trial);
  return roomCardCount(game, trial);
}

/**
 * The room is told CARDS_MAX cards at most, so a send that would take it past that is refused, never made by leaving
 * an older card off the phones: that card would come back under its old id once another went, and the room, which
 * forgot it meanwhile, would give it to a phone that came after it was sent (the late rule, partner-clues spec §14.4).
 * `go`: the send, made on a copy of the session (a partner clue's send can be one card per part); without it, one card.
 * A send that adds nothing (↻ Send again) is never refused.
 */
export function roomCardsFull(game: Game, session: Session, go?: (trial: Session) => void): boolean {
  const now = roomCardCount(game, session);
  if (!go) return now + 1 > CARDS_MAX;
  const after = roomCardsAfter(game, session, go);
  return after > CARDS_MAX && after > now;
}

/**
 * Which of the cards out aren't in the list of cards out: a 🎭 deal's (in 🎭 Deal…) and the open partner clue's (on its
 * rows), as ", 5 of them the 🎭 deal’s and 3 this partner clue’s" ('' when none).
 */
function ofThem(dealAll: number, partner: number): string {
  const parts = [...(dealAll ? [`${dealAll} of them the 🎭 deal’s`] : []), ...(partner ? [`${partner}${dealAll ? '' : ' of them'} this partner clue’s`] : [])];
  return parts.length ? `, ${parts.join(' and ')}` : '';
}

/** The open partner clue's cards the room is told now (one per part of a send). */
const partnerCount = (game: Game, session: Session): number => partnerCards(game, session, ANY_SERVER)?.length ?? 0;

/**
 * Why a 🎭 deal's 📤 Send is refused (roomCardsFull with dealTrial: its cards aren't out): how many cards are out, how
 * many the deal adds, and how many to take back.
 */
export function dealFullText(game: Game, session: Session, go: (trial: Session) => void): string {
  const now = roomCardCount(game, session);
  const add = roomCardsAfter(game, session, go) - now;
  return `${now} card${now === 1 ? ' is' : 's are'} out on the phones${ofThem(0, partnerCount(game, session))}, and this deal adds ${add}: they hold ${CARDS_MAX} at once, all phones together, so ↩ Take ${now + add - CARDS_MAX} back first`;
}

/**
 * Why a send is refused when the room hasn't room for it (the button's title, and the toast). `go`: the send, as
 * roomCardsFull got it (without it, one card). A 🎭 deal's cards and the open partner clue's count too, though the list
 * of cards out leaves them off: then it says how many are whose. A send of more than one card says how many it sends,
 * and how many to take back, and so does one card when more than the phones hold are out (sent to the 🪟 card window
 * before the room took cards, say).
 */
export function cardsFullText(game: Game, session: Session, go?: (trial: Session) => void): string {
  const dealAll = cardsOut(game, session).filter((c) => c.deal).length;
  // (A deal handed out before the room took cards can have more than the phones hold: then they hold only the deal's,
  // and taking another card back frees nothing.)
  if (dealAll >= CARDS_MAX) return `${CARDS_MAX} cards are out on the phones, all of them the 🎭 deal’s: ↩ Take the cards back in 🎭 Deal…`;
  const now = roomCardCount(game, session);
  const whose = ofThem(dealAll, partnerCount(game, session));
  const add = go ? roomCardsAfter(game, session, go) - now : 1;
  const need = Math.max(1, now + add - CARDS_MAX);
  if (add > 1) {
    // (More than the phones hold by itself: taking cards back can't make room for it.)
    const then = need > now ? 'send fewer at once' : `↩ Take ${need} back first${dealAll ? ' (the deal’s go together, in 🎭 Deal…)' : ''}`;
    return `${now} card${now === 1 ? ' is' : 's are'} out on the phones${whose}, and this sends ${add}: they hold ${CARDS_MAX} at once, all phones together, so ${then}`;
  }
  // (Refused, at least as many as the phones hold are out.)
  const out = `${Math.max(now, CARDS_MAX)} cards are out on the phones${whose}`;
  if (!dealAll) return `${out}: ↩ Take ${need === 1 ? 'one' : need} back first`;
  // (Taking the deal's back isn't enough when more than it are to go.)
  if (dealAll < need) return `${out}: ↩ Take ${need} back first (the deal’s go together, in 🎭 Deal…)`;
  return `${out}: ↩ Take the cards back in 🎭 Deal…${now > dealAll ? `, or take back ${need === 1 ? 'another one' : `${need} others`}` : ''}`;
}

/** The last bit of a card's id on the wire for each part, when a send goes as one card per part (partnerCards). */
const PART_ID: Record<CardPart, string> = { giver: 'g', guesser: 'q', other: 'o', solo: 'p' };

/** The send a card on the wire is (cardId): one per part (`~g`…) and the team's line (`~t`) are parts of their send's. */
export const sendOf = (wireId: string): string => wireId.replace(/~[gqopt]$/, '');

const jsonBytes = (x: unknown) => new TextEncoder().encode(JSON.stringify(x)).length;

/**
 * Cards that fit the room's CARDS_BYTES: over it, media go first (from the newest send back: { missing }, "the host
 * will show you this"), then words are cut, then the newest cards are left out. (The room does the same; doing it here
 * keeps the oldest sends whole.)
 */
export function fitCards(cards: HostCard[]): HostCard[] {
  const out = cards.map((c) => ({ ...c, ...(c.media ? { media: [...c.media] } : {}) }));
  for (let i = out.length - 1; i >= 0 && jsonBytes(out) > CARDS_BYTES; i--) {
    const media = out[i].media ?? [];
    for (let j = media.length - 1; j >= 0 && jsonBytes(out) > CARDS_BYTES; j--)
      media[j] = { kind: media[j].kind === 'embed' ? 'video' : (media[j].kind as 'image' | 'video' | 'audio'), missing: true };
  }
  for (let i = out.length - 1; i >= 0 && jsonBytes(out) > CARDS_BYTES; i--) if (out[i].text) out[i].text = clip(out[i].text!, 200);
  while (out.length && jsonBytes(out) > CARDS_BYTES) out.pop();
  return out;
}

/**
 * The buzzer room's id for an answer round of this game (a ✍ clue's: its clue id): the session's answerKey after it, so
 * a 🔁 Rematch in the same room (whose clues have the same ids) starts with no answers, while reopening the clue in the
 * same game shows each phone its own again. Without a key (a session saved before), or too long for the room (100
 * characters), the id itself.
 */
export function answerRoundId(session: Pick<Session, 'answerKey'>, base: string): string {
  const key = session.answerKey;
  return typeof key === 'string' && key && base.length + key.length + 1 <= 100 ? `${base}@${key}` : base;
}

/**
 * A ✍ clue's answers phones may send now (HostState.answers), or null without one open: every player, until its answer
 * is on screen (or the round locked), with `got`, the last answer the host took from each (Session.remote.answers, this
 * game's only), and `closed` for each already judged on it (until that's undone). Asked only with phone buzzers and a room that takes answers (Play's `everyone`). `choices`: the room
 * shows multiple choices (roomHasChoices): the clue's usable ones go along, their words only (never which is right).
 */
export function everyoneAnswerAsk(game: Game, session: Session, opts: { choices?: boolean } = {}): AnswerAsk | null {
  const clue = session.phase === 'clue' && !session.dd ? currentClueInfo(session, game)?.clue : undefined;
  if (!clue || !takesTyped(clue)) return null;
  const id = answerRoundId(session, clue.id);
  const mine = session.remote?.answers?.id === id ? session.remote.answers : undefined;
  const got = mine?.seats ?? {};
  const choices = opts.choices ? usableChoices(clue.choices).map(({ id, text }) => ({ id, text })) : [];
  // Judged on this clue (✔ / ✘, or an award), and not taken back: their answer stays the one judged, and their phone
  // says how it went from then (an Undo takes it away).
  const marks = lastVerdicts(session, clue.id);
  return {
    id,
    open: !session.revealed && !mine?.locked,
    seats: session.players.map((p) => ({
      id: p.id,
      ...(got[p.id] ? { got: got[p.id].n } : {}),
      ...(marks[p.id] ? { closed: true as const, verdict: marks[p.id] } : {}),
    })),
    ...(choices.length ? { choices } : {}),
    autoSend: true,
  };
}

/** The phases a question pop-up is typed on phones in: over a clue, the Final or the tiebreaker it plays out loud. */
const ASK_TYPED_IN = new Set(['board', 'rpg', 'boardgame', 'slides']);

/**
 * The question pop-up up now, when its players type their answer on their phones (✍ Everyone answers on its button),
 * else null: in a board, RPG, board game or slides round only. Over an open clue, the Final or the tiebreaker it plays
 * out loud (only one answer round is open at a time).
 */
export function askedTyped(session: Session): AskedQuestion | null {
  const a = askedUp(session);
  return a?.q.everyone && ASK_TYPED_IN.has(session.phase) ? a : null;
}

/**
 * A ✍ question pop-up's answers phones may send now (HostState.answers), or null without one: as a ✍ clue's
 * (everyoneAnswerAsk), its own round per firing (`ask:<id>`, so a second landing on the same space starts empty), the
 * seats Who answers says (whoever set it off, else every player), open until its answer is up, each judged one closed
 * with its verdict. `choices`: its usable multiple choices, their words only.
 */
export function askedAnswerAsk(game: Game, session: Session, opts: { choices?: boolean } = {}): AnswerAsk | null {
  const asked = askedTyped(session);
  if (!asked) return null;
  const tag = askTag(asked);
  const id = answerRoundId(session, tag);
  const mine = session.remote?.answers?.id === id ? session.remote.answers : undefined;
  const got = mine?.seats ?? {};
  const choices = opts.choices ? usableChoices(asked.q.choices).map(({ id, text }) => ({ id, text })) : [];
  const marks = lastVerdicts(session, tag, asked.at);
  const who = asked.who?.length ? session.players.filter((p) => asked.who!.includes(p.id)) : session.players;
  return {
    id,
    open: !asked.revealed && !mine?.locked,
    seats: who.map((p) => ({
      id: p.id,
      ...(got[p.id] ? { got: got[p.id].n } : {}),
      ...(marks[p.id] ? { closed: true as const, verdict: marks[p.id] } : {}),
    })),
    ...(choices.length ? { choices } : {}),
    autoSend: true,
  };
}

/**
 * What the buzzers' saved state (`remote.buzz.clue`) names as the question they're for: the tiebreaker's 'tb', else
 * the open clue's `round.cat.row` (null: none), so a reload on it keeps who is answering and who missed.
 */
export function buzzKey(session: Session): string | null {
  if (session.phase === 'tiebreaker') return 'tb';
  const c = session.currentClue;
  return c ? `${c.round}.${c.cat}.${c.row}` : null;
}

/**
 * A typed answer round's answers lock for good (its answer was shown): what's in stays, nobody can change theirs, even
 * once the answer is hidden again. Starts the round, locked, if nobody had answered yet.
 */
export function lockAnswers(session: Session, id: string): void {
  const r = session.remote;
  if (!r || (r.answers?.id === id && r.answers.locked)) return;
  r.answers = { id, seats: r.answers?.id === id ? r.answers.seats : {}, locked: true };
}

/** The tiebreaker's answer round this play (its tag, `tb:<tbAt>`, with the game's key): its typed answers' id. */
export const tiebreakerRoundId = (session: Session): string => answerRoundId(session, tbTag(session));

/**
 * The ✍ tiebreaker's answers phones may send (HostState.answers), or null: with ✍ Everyone answers ticked on it (and
 * phone buzzers, a room that takes answers: Play's `tbTyped`), the tied players only, open until its answer is up (or
 * locked), `got` the last answer the host took from each, `closed` with its verdict for each marked ✘ on this play and
 * for its winner once crowned (no points: their 🏆). `choices`: its usable multiple choices, their words only.
 */
export function tiebreakerAnswerAsk(game: Game, session: Session, opts: { choices?: boolean } = {}): AnswerAsk | null {
  const tb = game.tiebreaker;
  if (session.phase !== 'tiebreaker' || !tb?.everyone) return null;
  const id = tiebreakerRoundId(session);
  const mine = session.remote?.answers?.id === id ? session.remote.answers : undefined;
  const got = mine?.seats ?? {};
  const choices = opts.choices ? usableChoices(tb.choices).map(({ id, text }) => ({ id, text })) : [];
  const tied = tiedForFirst(session).map((p) => p.id);
  const marks = lastVerdicts(session, tbTag(session), session.tbAt ?? 0);
  const won = session.rollOffWinner && session.tiebreakClue && tiebreakHolds(session, tied) ? session.rollOffWinner : null;
  if (won) marks[won] = { right: true, delta: 0 };
  return {
    id,
    open: !session.tiebreakerRevealed && !mine?.locked,
    seats: tied.map((p) => ({
      id: p,
      ...(got[p] ? { got: got[p].n } : {}),
      ...(marks[p] ? { closed: true as const, verdict: marks[p] } : {}),
    })),
    ...(choices.length ? { choices } : {}),
    autoSend: true,
  };
}

/**
 * The Final's answers phones may send (HostState.answers), or null: with typing on (FinalRound.phoneAnswersOff not set),
 * every player in it, open from the question until the answer shows (FinalState.answersLocked), then closed through the
 * answer and the reveals, so each phone keeps its own in sight. Never on the wager screen (the question isn't on stream
 * yet), nor once the question has gone by without them (`f.answers` never set: the room was opened, or one that takes
 * answers came back, after it), else every phone would say "Answers locked" to a question it was never asked. `got`:
 * the last answer the host took from each (FinalState.answers). `choices`: as for a ✍ clue (everyoneAnswerAsk), the
 * Final's usable multiple choices, their words only. `verdict`: in the reveals, each player judged (judging puts their
 * wager on screen, and the stream shows ✔ CORRECT / ✘ WRONG and their new score): right or wrong, and the points the
 * judgment counted gave or took (never before it's judged).
 */
export function finalAnswerAsk(game: Game, session: Session, opts: { choices?: boolean } = {}): AnswerAsk | null {
  const f = session.final;
  const r = currentFinal(session, game);
  if (session.phase !== 'final' || !f || !r || r.phoneAnswersOff || f.roundId !== r.id || session.intro?.stage === 'title') return null;
  const step = session.finalStep ?? 'wagers';
  if (step !== 'question' && !((step === 'answer' || step === 'reveal') && f.answers)) return null;
  const got = f.answers ?? {};
  const choices = opts.choices ? usableChoices(r.choices).map(({ id, text }) => ({ id, text })) : [];
  const tag = finalTag(r.id);
  const verdict = (id: Id): { verdict?: AnswerVerdict } => {
    const res = step === 'reveal' && f.shown[id] ? f.results[id] : undefined;
    if (!res) return {};
    const counted = [...session.scoreLog].reverse().find((e) => e.playerId === id && e.clueId === tag && !e.undone);
    return { verdict: { right: res === 'right', delta: counted?.delta ?? 0 } };
  };
  return {
    id: answerRoundId(session, tag),
    open: step === 'question' && !f.answersLocked,
    seats: f.players.filter((id) => session.players.some((p) => p.id === id)).map((id) => ({ id, ...(got[id] ? { got: got[id].n } : {}), ...verdict(id) })),
    ...(choices.length ? { choices } : {}),
    autoSend: true,
  };
}

/**
 * The host's mark on an answer a phone sent by itself (AnswerAsk.autoSend): typed and not sent, so maybe unfinished,
 * when time ran out or as the answers locked. Never the words: it shows in one window too, where they may not.
 */
export function autoSentMark(auto: AutoSent | undefined): { text: string; title: string } | null {
  if (!auto) return null;
  const when = auto === 'time' ? 'when time ran out' : 'as the answers locked';
  return {
    text: auto === 'time' ? '⏱️ sent at time’s up' : '⏱️ sent at lock',
    title: `Typed but not sent: their phone sent it by itself ${when}, so it may be unfinished`,
  };
}

/**
 * A partner clue's typed guesses are one round per play of the tile (when it opened), not per clue: a tile put back or
 * reopened and played again starts with no guess (partner-clues spec §15.1). Undo and a reload keep it.
 */
export const partnerAnswerId = (s: Pick<PartnerState, 'clue' | 'at'>): string => `${s.clue}@${s.at ?? 0}`;

/**
 * The guesser's ✍ box on a partner clue whose guesser types their guess (PartnerRules.typeGuess): their seat only, from
 * the question on (never during PARTNER UP!, so the question's words reach phones no earlier than the stream shows
 * them), until the answer shows or it's judged. `got`: the guesses the host took (Session.remote.answers).
 */
export function partnerAnswerAsk(game: Game, session: Session, got: Record<Id, { n: number }> = {}): AnswerAsk | null {
  const s = session.partner;
  const clue = session.phase === 'clue' ? currentClueInfo(session, game)?.clue : undefined;
  if (!s || !clue || clue.id !== s.clue || s.stage === 'pick' || !partnerRules(clue).typeGuess) return null;
  // (A clue whose guessers buzz in takes no typed guesses: they say it out loud.)
  if (guessOn(s)) return null;
  const { guesser } = partnerRoles(s);
  if (!guesser || !session.players.some((p) => p.id === guesser)) return null;
  const marks = clueMarks(session, s.clue, s.at ?? 0);
  const judged = partnerVerdict(s, marks).judged;
  // (Sides: every guesser types theirs.)
  const guessers = (sidesOn(s) ? partSides(s).guessers : [guesser]).filter((id) => session.players.some((p) => p.id === id));
  // (Judged: closed, so words typed and not sent don't come in after the verdict. Each for themselves, each racer as
  // they're judged: the others race on.)
  const closed = (id: Id) => judged || (rivalsOn(s) && !!marks[id]);
  return {
    id: partnerAnswerId(s),
    open: !session.revealed && !judged,
    seats: guessers.map((id) => ({ id, ...(got[id] ? { got: got[id].n } : {}), ...(closed(id) ? { closed: true as const } : {}) })),
    autoSend: true,
  };
}

/**
 * A 🤝 partner clue played each for themselves, the others racing to type their guess (partnerAnswerAsk open): who races
 * (`of`) and whose guess is in (`in`), for the stage's ✍ dots. Ids only, never the words. `got`: the guesses the host
 * took for this play. A racer judged already stays only with their guess in. Null otherwise.
 */
export function raceGuesses(game: Game, session: Session, got: Record<Id, { n: number }> = {}): { of: Id[]; in: Id[] } | null {
  const s = session.partner;
  if (!s || !rivalsOn(s) || rivalPart(s) !== 'guesser' || !partnerAnswerAsk(game, session, got)?.open) return null;
  // (One judged already with no guess in is out of it (their box closed): no hollow dot for them.)
  const marks = clueMarks(session, s.clue, s.at ?? 0);
  const of = rivalIds(s).filter((id) => session.players.some((p) => p.id === id) && (!marks[id] || got[id]));
  return of.length ? { of, in: of.filter((id) => got[id]) } : null;
}

/**
 * The Daily Double's player's mark on it once its question is up: right (true) or wrong (false), by their last mark
 * that isn't undone; undefined until they're marked.
 */
function ddMark(game: Game, session: Session): boolean | undefined {
  const dd = session.dd;
  const clue = currentClueInfo(session, game)?.clue.id;
  if (dd?.stage !== 'question' || !dd.playerId || !clue) return undefined;
  return clueMarks(session, clue)[dd.playerId]?.right;
}

/**
 * The wagers phones may send now (HostState.wager), or null: a Daily Double's player before the question shows (locked
 * once it's up, until they're marked), the Final's players on its wager screen (locked through the question, the
 * answer and the reveals). Each with their
 * max (their score, or the game's wager floor if that's more; held to it unless the host ticked Ignore the limit:
 * `limitsOff`), the wager the host has for them, and
 * `got`: the last phone wager the host took for each (Session.remote.wagerGot), `gotAmounts` how much it was.
 */
export function wagerAsk(game: Game, session: Session, limitsOff: boolean, got: Record<Id, number> = {}, gotAmounts: Record<Id, number> = {}): WagerAsk | null {
  const here = (id: Id | undefined): id is Id => !!id && session.players.some((p) => p.id === id);
  const cap = (n: number) => Math.max(0, Math.min(WAGER_MAX, Math.floor(n)));
  const seat = (id: Id, max: number, amount: number | undefined, fromHost: boolean) => ({
    id,
    max: cap(max),
    ...(typeof amount === 'number' && Number.isSafeInteger(amount) && amount >= 0 && amount <= WAGER_MAX
      ? { amount, ...(fromHost ? { fromHost: true } : {}) }
      : {}),
    ...(got[id] ? { got: got[id] } : {}),
  });
  const limit = limitsOff ? {} : { limit: true };
  if (session.phase === 'clue' && session.dd) {
    const dd = session.dd;
    const clue = currentClueInfo(session, game)?.clue.id;
    // (Marked: the phones say how it went instead, phoneStatus.)
    if (!clue || !here(dd.playerId) || ddMark(game, session) !== undefined) return null;
    const open = dd.stage === 'splash';
    const amount = open ? dd.draft : dd.wager;
    return {
      id: `dd:${clue}:${dd.playerId}`,
      kind: 'dd',
      open,
      ...limit,
      seats: [seat(dd.playerId, ddCap(session, game, dd.playerId), amount, dd.draftFrom !== 'phone')],
      // (⚖ Show the Daily Double wager: it goes on stream as the question opens, and the phone's box says so.)
      ...(game.settings.ddShowWager ? { shows: 'question' as const } : {}),
    };
  }
  const f = session.final;
  const r = currentFinal(session, game);
  if (session.phase === 'final' && f && r && f.roundId === r.id && session.intro?.stage !== 'title') {
    const step = session.finalStep ?? 'wagers';
    const ids = f.players.filter(here);
    // A phone's wager put back by an Undo (not the last one it sent): the host's, as the phone should say.
    const host = (id: Id) => !wagerFromPhone(f, id) || (gotAmounts[id] !== undefined && f.wagers[id] !== gotAmounts[id]);
    return {
      id: `final:${r.id}`,
      kind: 'final',
      open: step === 'wagers' && !f.phonesLocked,
      ...limit,
      seats: ids.map((id) => seat(id, finalWagerCap(session, game, id), f.wagers[id], host(id))),
    };
  }
  return null;
}

/**
 * Whether players may pass on the open clue (HostState.pass), and its round of passes: an ordinary buzz-in clue only (a
 * standard tile, a wheel or dice tile's question, or a partner clue played as a normal one tonight: partnerTonight), with
 * the buzzers out (`b`); never a Daily Double, a partner clue,
 * a ✍ clue everyone answers, nor one the author marked No Pass (Clue.mustPlay), nor a tile with no answer step before the
 * host opens its buzzers (buzzWaitsForU: there's nothing to pass on yet). Null otherwise. Its id is
 * the clue's and when its passes began (BuzzState.passAt), so the clue reopened, or ↺ Reset, starts them over. final:
 * the game's passes are final (GameSettings.passFinal).
 */
export function passAsk(game: Game, session: Session, b: BuzzState): PassAsk | null {
  // (A partner clue whose guessers buzz in: they can pass, as on any clue.)
  const guessing = !!session.partner && !!partnerBuzz(session);
  if (session.phase !== 'clue' || session.dd || (session.partner && !guessing) || b.phase === 'lobby') return null;
  const clue = currentClueInfo(session, game)?.clue;
  if (!clue || takesTyped(clue) || clue.mustPlay || buzzWaitsForU(clue, b)) return null;
  if (!['standard', 'wheel', 'dice'].includes(clue.type) && !(clue.type === 'partner' && (guessing || !partnerTonight(session, clue)))) return null;
  return { id: clip(`${clue.id}@${b.passAt ?? 0}`, 100), ...(game.settings.passFinal ? { final: true as const } : {}) };
}

/**
 * Each player's verdict on a clue as their phone says it: their last mark on it since `since` that isn't undone (✔ / ✘,
 * or an award or a deduction on it), right or not and the points that mark gave or took (a player wrong, then right
 * after ↺ Reset buzzers, reads "✔ Right! +$200", not the two summed).
 */
function lastVerdicts(session: Session, clueId: string, since = 0): Record<Id, AnswerVerdict> {
  const out: Record<Id, AnswerVerdict> = {};
  for (const e of session.scoreLog) if (!e.undone && e.clueId === clueId && e.ts >= since) out[e.playerId] = { right: e.right ?? e.delta > 0, delta: e.delta };
  return out;
}

/**
 * How the host judged each player on the open buzz-in clue (HostState.verdicts), from the moment each is judged
 * (lastVerdicts) since `since` (when the clue opened: Play's markSince). A 🤝 partner clue played each for themselves
 * (rivalsOn): each of the others racing, as they're judged, since the tile opened (its own ✔ or ✘ on their phone). Null
 * for anything else (a Daily Double and any other partner clue say how it went in the status line, a ✍ clue with its
 * answers, the Final in its reveals) and before anyone is judged.
 */
export function buzzVerdicts(game: Game, session: Session, since = 0): Record<Id, AnswerVerdict> | null {
  if (session.phase !== 'clue' || session.dd) return null;
  const clue = currentClueInfo(session, game)?.clue;
  if (!clue || takesTyped(clue)) return null;
  const s = session.partner;
  if (s && ((!rivalsOn(s) && !guessOn(s)) || s.clue !== clue.id || s.stage === 'pick')) return null;
  const marks = lastVerdicts(session, clue.id, markFrom(session, since));
  // (Each for themselves: the others racing; the guessers buzzing in: each guesser too.)
  const who = s ? [...new Set([...rivalIds(s), ...(guessOn(s) ? guessersNow(s) : [])])] : null;
  const out = Object.fromEntries(session.players.filter((p) => marks[p.id] && (!who || who.includes(p.id))).map((p) => [p.id, marks[p.id]]));
  return Object.keys(out).length ? out : null;
}

/** When a clue's marks count from: a partner clue's since its tile opened (as the host panel reads them), else `since`. */
const markFrom = (session: Session, since: number): number => (session.phase === 'clue' && session.partner ? (session.partner.at ?? since) : since);

/**
 * E12 (docs/CONSOLIDATION-SPEC.md Part 4.4): whether the app still sends the old verdict fields (HostState.verdicts, an
 * answer seat's `verdict`, a judged Daily Double's own status line) to a room that takes results (`'results'`), for a
 * phone page from before that room's deploy, still open (page 1: the room passes the old fields on to it, and it reads
 * nothing else). Stays true until a release with the rooms' page-2 trim (E11) has been out a week and the buzzer server
 * has been deployed with it; then it becomes false, and only rooms from before get them (they always will).
 */
export const OLD_VERDICTS_TO_RESULTS_ROOMS = true;

/**
 * Whether a room gets the old verdict fields: a room from before (no `'results'`) always, its phones read nothing else;
 * one that takes results only while `keep` (OLD_VERDICTS_TO_RESULTS_ROOMS) says older pages may still be open on it.
 */
export const sendsOldVerdicts = (roomTakesResults: boolean, keep: boolean = OLD_VERDICTS_TO_RESULTS_ROOMS): boolean => keep || !roomTakesResults;

/**
 * The old verdict field (HostState.verdicts), still sent for phone pages and rooms from before (sendsOldVerdicts): each player's latest
 * result as their phone said it before results, from buzz-in and 🏅 only: how the host judged them on the open buzz-in
 * clue (buzzVerdicts, since `since`), else where the round's latest 🏅 Rank placed them, given since the last tile
 * opened: so a ranking off a clue (a debate's, a slide's) reaches the phones too, and stays until another tile opens or
 * another ranking takes its place. `extra(id, at)`: what changed on that player's plate in the same step (at: when it was
 * given), as the stream's pop says it. Null when there's nothing to say.
 */
export function legacyVerdicts(game: Game, session: Session, since = 0, extra?: (id: Id, at: number) => string[]): Record<Id, AnswerVerdict> | null {
  const out: Record<Id, AnswerVerdict> = {};
  const at: Record<Id, number> = {};
  const opened = session.openedAt ?? 0;
  const last = [...session.scoreLog].reverse().find((e) => !e.undone && e.rank && e.ts >= opened);
  if (last?.rank && (last.round ?? session.currentRound) === session.currentRound)
    for (const e of session.scoreLog)
      if (!e.undone && e.rank?.key === last.rank.key && session.players.some((p) => p.id === e.playerId)) {
        out[e.playerId] = { delta: e.delta, place: e.rank.place, key: e.batchId ?? String(e.ts) };
        at[e.playerId] = e.ts;
      }
  const marks = buzzVerdicts(game, session, since);
  const clue = marks ? currentClueInfo(session, game)?.clue : undefined;
  const from = markFrom(session, since);
  for (const [id, v] of Object.entries(marks ?? {})) {
    const e = [...session.scoreLog].reverse().find((x) => !x.undone && x.playerId === id && x.clueId === clue?.id && x.ts >= from);
    if (at[id] !== undefined && e && e.ts < at[id]) continue;
    out[id] = v;
    if (e) at[id] = e.ts;
  }
  if (extra)
    for (const id of Object.keys(out)) {
      const more = at[id] !== undefined ? extra(id, at[id]) : [];
      if (more.length) out[id] = { ...out[id], extra: more };
    }
  return Object.keys(out).length ? out : null;
}

/** Which ruling a score event was: its step's id (one ✔ Got it, one judging), else when it was given. */
const ruling = (e: { batchId?: string; ts: number }): string => e.batchId ?? String(e.ts);

/** A player's last score event on clue `clueId` since `since` that isn't undone (the deciding one). */
function lastMark(session: Session, clueId: string, playerId: Id, since = 0) {
  return [...session.scoreLog].reverse().find((e) => !e.undone && e.playerId === playerId && e.clueId === clueId && e.ts >= since);
}

/**
 * Each player's latest result as their phone says it (HostState.results), for every kind of ruling, once the stream shows
 * it: `buzz`, how the host judged them on the open buzz-in clue (buzzVerdicts: an each-for-themselves partner racer
 * too); `typed`, a ✍ clue's verdict (as everyoneAnswerAsk has it); `dd`, the Daily Double's player, by their mark on
 * this play of the tile; `final`, the Final's player as the reveals show each (the points the judgment counted);
 * `partner`, a partner clue's fixed parts once it's judged (right: whether the pair got it; the points: their own
 * share); `place`, where the round's latest 🏅 Rank placed them (until another tile opens). Each kind gives a candidate
 * with the time of its deciding score event, and the latest wins per player (the last mark, never a sum: wrong, then
 * right after ↺ Reset reads "✔ Right! +$200"). An undone event is no candidate (Redo brings it back with the same key).
 * Only the game's players, and only those playing: a Final player sitting it out has none. `key`: the deciding event's
 * step (batchId) or time (a Final's `finalTag:time`; a place's, its ranking's), never what changed on the plate, so a
 * plate change arriving late lengthens the line without a second nudge. `extra(id, at)`: what changed on that player's
 * plate in the same step, as the stream's pop says it, for every kind. Null when there's nothing to say.
 */
export function seatResults(game: Game, session: Session, since = 0, extra?: (id: Id, at: number) => string[]): Record<Id, SeatResult> | null {
  const here = (id: Id) => session.players.some((p) => p.id === id);
  const out: Record<Id, SeatResult> = {};
  const at: Record<Id, number> = {};
  /** A candidate: kept when it's the player's newest (a later one, or the first). */
  const offer = (id: Id, r: SeatResult, when: number) => {
    if (!here(id) || (at[id] !== undefined && when < at[id])) return;
    out[id] = r;
    at[id] = when;
  };
  // 🏅 placed: the round's latest ranking given since the last tile opened.
  const opened = session.openedAt ?? 0;
  const last = [...session.scoreLog].reverse().find((e) => !e.undone && e.rank && e.ts >= opened);
  if (last?.rank && (last.round ?? session.currentRound) === session.currentRound)
    for (const e of session.scoreLog)
      if (!e.undone && e.rank?.key === last.rank.key) offer(e.playerId, { kind: 'place', delta: e.delta, place: e.rank.place, key: ruling(e) }, e.ts);
  const info = session.phase === 'clue' ? currentClueInfo(session, game) : undefined;
  const clue = info?.clue;
  // Buzz-in: as it's judged (each for themselves on a partner clue, each racer too).
  for (const [id, v] of Object.entries(buzzVerdicts(game, session, since) ?? {})) {
    const e = clue ? lastMark(session, clue.id, id, markFrom(session, since)) : undefined;
    if (e) offer(id, { kind: 'buzz', ...v, key: ruling(e) }, e.ts);
  }
  // ✍ everyone types theirs: each seat as it's judged (its answer closes then).
  if (clue && !session.dd && takesTyped(clue))
    for (const [id, v] of Object.entries(lastVerdicts(session, clue.id))) {
      const e = lastMark(session, clue.id, id);
      if (e) offer(id, { kind: 'typed', ...v, key: ruling(e) }, e.ts);
    }
  // A question pop-up (Session.asked), out loud or typed: each player as they're judged on it since it came up (its
  // own tag, ask:<id>), until it's put away, as a clue's last until it closes.
  const ask = askedUp(session);
  if (ask) {
    const tag = askTag(ask);
    for (const [id, v] of Object.entries(lastVerdicts(session, tag, ask.at))) {
      const e = lastMark(session, tag, id, ask.at);
      if (e) offer(id, { kind: 'question', ...v, key: ruling(e) }, e.ts);
    }
  }
  // The tiebreaker: each tied player marked ✘ on this play (a 0 mark, tb:<tbAt>), and its winner once crowned (no score
  // event: their 🏆), newest of all, so a winner marked wrong before reads as the winner. (Points given or taken during
  // it, to anyone, are no tiebreaker result: they're in the 📜 Log under it, never "You won the tiebreaker!".)
  if (session.phase === 'tiebreaker') {
    const tag = tbTag(session);
    const since = session.tbAt ?? 0;
    const tied = tiedForFirst(session).map((p) => p.id);
    for (const [id, v] of Object.entries(lastVerdicts(session, tag, since))) {
      if (v.right || v.delta !== 0 || !tied.includes(id)) continue;
      const e = lastMark(session, tag, id, since);
      if (e) offer(id, { kind: 'tiebreak', ...v, key: ruling(e) }, e.ts);
    }
    const won = session.rollOffWinner;
    if (won && session.tiebreakClue && tiebreakHolds(session, tied))
      offer(won, { kind: 'tiebreak', right: true, delta: 0, key: `${tag}:won:${won}` }, Number.MAX_SAFE_INTEGER);
  }
  // A Daily Double: its player, once judged on this play of the tile (the points are on stream then, the wager or not).
  const dd = session.dd;
  if (clue && dd?.stage === 'question' && dd.playerId) {
    const m = clueMarks(session, clue.id, session.openedAt ?? 0)[dd.playerId];
    const e = m ? lastMark(session, clue.id, dd.playerId, session.openedAt ?? 0) : undefined;
    if (m && e) offer(dd.playerId, { kind: 'dd', right: m.right, delta: m.delta, key: ruling(e) }, e.ts);
  }
  // A partner clue's fixed parts (the giver and the guesser, the sides, a race's picker), once it's judged: whether the
  // pair got it, with their own share. (Each for themselves, the racers are buzz-in's.)
  const s = session.partner;
  if (clue && s && s.clue === clue.id && s.stage !== 'pick') {
    const from = s.at ?? 0;
    const marks = clueMarks(session, s.clue, from);
    const verdict = partnerVerdict(s, marks);
    if (verdict.judged) {
      const racers = rivalIds(s);
      const fixed = partnerPlayers(s).filter((p) => !racers.includes(p.id) && marks[p.id]);
      // (Which ruling: the pair's newest mark, so a verdict switched on either one is news to both.)
      const newest = fixed
        .map((p) => lastMark(session, s.clue, p.id, from))
        .filter((e) => !!e)
        .sort((x, y) => y.ts - x.ts)[0];
      for (const p of fixed) {
        const e = lastMark(session, s.clue, p.id, from);
        if (e && newest) offer(p.id, { kind: 'partner', right: verdict.got, delta: marks[p.id].delta, key: ruling(newest) }, e.ts);
      }
    }
  }
  // The Final: each player only as the reveals show them, with the points the judgment counted.
  const f = session.final;
  const r = session.phase === 'final' ? shownFinal(session, game) : undefined;
  if (f && r && session.finalStep === 'reveal') {
    const tag = finalTag(r.id);
    for (const id of f.players) {
      const res = f.shown[id] ? f.results[id] : undefined;
      if (!res) continue;
      const counted = [...session.scoreLog].reverse().find((e) => e.playerId === id && e.clueId === tag && !e.undone);
      offer(id, { kind: 'final', right: res === 'right', delta: counted?.delta ?? 0, key: `${tag}:${counted?.ts ?? 0}` }, counted?.ts ?? 0);
    }
  }
  if (extra)
    for (const id of Object.keys(out)) {
      // (The tiebreaker's winner: crowned with no score event, so nothing changed on their plate with it.)
      const more = at[id] < Number.MAX_SAFE_INTEGER ? extra(id, at[id]) : [];
      if (more.length) out[id] = { ...out[id], extra: more };
    }
  return Object.keys(out).length ? out : null;
}

/**
 * The host's countdown as the phones get it (HostState.timer): running, when it ends on the buzzer room's clock
 * (`offset`: the room's clock less this one's); paused, the time it has left; run out, none left. Null without one
 * (hidden). Worked out from when it started, never from now, so it stays the same until the clock is changed.
 */
export function phoneTimer(t: TimerState | null | undefined, offset = 0): PhoneTimer | null {
  if (!t) return null;
  if (t.expired) return { left: 0 };
  const left = Math.max(0, (t.total - t.elapsed) * 1000);
  return t.startedAt === null ? { left: Math.round(left) } : { endsAt: Math.round(t.startedAt + offset + left) };
}

/** The Final whose state this is (as wagerAsk checks it): not another Final's, nor under its title card. */
function shownFinal(session: Session, game: Game): FinalRound | undefined {
  const r = currentFinal(session, game);
  return r && session.final?.roundId === r.id ? r : undefined;
}

/** A player's name as the phones get it (the room takes 40 characters at most). */
export const SEAT_NAME_MAX = 40;

/**
 * What the buzzer room gets: the players, scores and the buzzers' state, and while a clue is open its question's words
 * and caption (the question slide on screen). Built here only, from a whitelist: never answers (but an answer's words
 * once it's on screen, shownAnswer), host notes, media or
 * the game's other content, except the cards the host sent (hostCards: built only from
 * session.cards, which only the host's presses add to). A card holds whatever the host put on it. `extra`: the phones' status line (phoneStatus), 🔒 locked seats, the wagers
 * and answers phones may send, those cards (only for a room that takes them), whether players may pass (passAsk), each
 * player's latest result (seatResults, for a room that takes them; and the old buzz-in and 🏅 field, legacyVerdicts),
 * and the countdown (phoneTimer) while answers or wagers are asked for.
 */
export function hostState(
  game: Game,
  session: Session,
  b: BuzzState,
  earlyLockMs: number,
  extra: {
    status?: HostState['status'];
    locked?: boolean;
    wager?: WagerAsk | null;
    answers?: AnswerAsk | null;
    cards?: HostCard[] | null;
    pass?: PassAsk | null;
    verdicts?: Record<Id, AnswerVerdict> | null;
    /**
     * False (sendsOldVerdicts): the room gets none of the old verdict fields: no `verdicts`, and the answers' seats go
     * without their `verdict` (`closed` stays: it locks the seat). Default true.
     */
    oldVerdicts?: boolean;
    /**
     * Each seat's latest result, every kind of ruling (seatResults), only for a room that takes them ('results'): sent
     * as it is (an empty one too: a host that sends results), the game's seats only. Its release and lifetime are
     * seatResults' own, so nothing here filters it as `verdicts` is.
     */
    results?: Record<Id, SeatResult> | null;
    timer?: PhoneTimer | null;
    /** ⬛ Be right back is on: what's going on waits (HostState.held), if anything is (a clue, answers or a wager asked for). */
    held?: boolean;
    /**
     * ⬛ Be right back is up: the cover card's words (HostState.cover), in any phase, only for a room that takes results
     * (null: none, or a room from before, whose phones say "Paused" only while something waits, as `held` says).
     */
    cover?: string | null;
    /** Each seat's own tokens and stats (phonesheet.ts sheetsFor), only for a room that takes them. */
    sheets?: Record<Id, SheetRow[]> | null;
    /**
     * The seats not in the question on now (HostState.notIn: the tiebreaker's untied players), only for a room that
     * takes results: their phones say "You’re not in this one", not that they had their go.
     */
    notIn?: Id[] | null;
  } = {},
): HostState {
  // A Daily Double keeps the buzzers out, but while its wager is asked for (or locked, the question up) the phones get
  // what's on screen too: its category over the wager box, then its question.
  const dd = session.phase === 'clue' && session.dd && extra.wager?.kind === 'dd' ? session.dd : null;
  const info = (b.phase !== 'lobby' || extra.answers || dd) && session.phase === 'clue' ? currentClueInfo(session, game) : null;
  /** A clue's verdicts go along: an open buzz-in clue's, or a partner clue's (nobody buzzes on it: its buzzers stay closed). */
  const onClue = !!info || (session.phase === 'clue' && !!session.partner);
  // The Final's question goes along with its answers (never on the wager screen: there are none asked then).
  const fin = session.phase === 'final' && extra.answers ? currentFinal(session, game) : undefined;
  // A ✍ question pop-up's question goes along with its answers: who asked it (a secret space quietly) and its worth.
  const typedAsk = extra.answers ? askedTyped(session) : null;
  const asked = typedAsk && extra.answers?.id === answerRoundId(session, askTag(typedAsk)) ? typedAsk : null;
  // The tiebreaker's question goes along while its buzzers are out (the tied buzz in on it), or with its typed answers.
  const tb =
    session.phase === 'tiebreaker' && (b.phase !== 'lobby' || (!!extra.answers && extra.answers.id === tiebreakerRoundId(session))) ? game.tiebreaker : null;
  const seats = session.players.map((p) => ({ id: p.id, name: clip(p.name.trim(), SEAT_NAME_MAX), color: p.color }));
  const shownSlide =
    session.phase === 'clue' && session.revealed
      ? currentClueInfo(session, game)?.clue.answerSlide
      : session.phase === 'final' && (session.finalStep === 'answer' || session.finalStep === 'reveal') && session.intro?.stage !== 'title'
        ? shownFinal(session, game)?.answerSlide
        : asked?.revealed
          ? asked.q.answerSlide
          : tb && session.tiebreakerRevealed
            ? tb.answerSlide
            : undefined;
  const shown = shownSlide ? questionText(shownSlide, session.reveals) : '';
  // Under ⬛ Be right back: open buzzers go as closed, and nobody is early (no penalty); they open again with a new armId after.
  const held = !!extra.held && (b.phase !== 'lobby' || !!extra.answers?.open || !!extra.wager?.open);
  // (The old verdict fields, for phone pages and rooms from before: sendsOldVerdicts.)
  const old = extra.oldVerdicts !== false;
  const sheets = extra.sheets
    ? cleanSheets(
        extra.sheets,
        seats.map((x) => x.id),
      )
    : undefined;
  return {
    title: clip(game.title, 200),
    seats,
    // Teams: phones join a team the host made (no new players from phones). A full game takes nobody new: its phones
    // don't offer ＋ I'm new, and those waiting are turned away.
    allowNew: !!game.settings.phoneJoin && !teamsOn(game.settings) && session.players.length < game.settings.maxPlayers,
    phase: held && b.phase === 'armed' ? 'closed' : b.phase,
    armId: b.armId,
    clue: info
      ? {
          // (A Daily Double's wager screen: no question yet. Its caption says Daily Double, not the tile's value: the
          // wager is what's at stake. A value hidden in play: its tile's words, or "?", until it shows.)
          text: dd?.stage === 'splash' ? '' : questionText(shownQuestionSlide(session, info.clue), session.reveals),
          caption: `${categoryLabel(info.category)} · ${dd ? 'Daily Double' : valueSaid(game, session, info)}`,
        }
      : fin
        ? {
            text: questionText(shownQuestionSlide(session, fin), session.reveals),
            caption: [finalName(fin), fin.category.trim()].filter(Boolean).join(' · '),
          }
        : asked
          ? {
              text: questionText(askedSlide(asked), session.reveals),
              caption: [askedSaid(asked), asked.value ? formatPoints(asked.value, game.settings.currencySymbol) : ''].filter(Boolean).join(' · '),
            }
          : tb
            ? { text: questionText(shownQuestionSlide(session, tb), session.reveals), caption: 'Tiebreaker' }
            : null,
    answering: b.phase === 'answering' ? b.answering : null,
    ...(b.phase === 'answering' && b.rollOrder?.length ? { rollOrder: b.rollOrder.filter((id) => seats.some((s) => s.id === id)) } : {}),
    lockedOut: b.phase === 'lobby' ? [] : b.lockedOut.filter((id) => seats.some((s) => s.id === id)),
    earlyLockMs: held ? 0 : earlyLockMs,
    scores: Object.fromEntries(session.players.map((p) => [p.id, score(session, p.id)])),
    // Added later (an older room drops them).
    ...(b.phase === 'closed' && b.done ? { done: { by: b.doneBy && seats.some((s) => s.id === b.doneBy) ? b.doneBy : null } } : {}),
    ...(extra.status?.text ? { status: extra.status } : {}),
    ...(game.settings.currencySymbol ? { currency: game.settings.currencySymbol } : {}),
    ...(extra.locked ? { locked: true } : {}),
    ...(teamsOn(game.settings) ? { teams: true } : {}),
    ...(extra.wager ? { wager: extra.wager } : {}),
    ...(extra.answers ? { answers: old ? extra.answers : { ...extra.answers, seats: extra.answers.seats.map(({ verdict: _, ...x }) => x) } } : {}),
    ...(extra.cards?.length ? { cards: extra.cards } : {}),
    // (With a tie for first the tiebreaker settled, its winner: the phones rank the players as the end screen does.)
    ...(session.phase === 'end'
      ? {
          over: true,
          ...(session.rollOffWinner &&
          tiebreakHolds(
            session,
            tiedForFirst(session).map((p) => p.id),
          )
            ? { winner: session.rollOffWinner }
            : {}),
        }
      : {}),
    ...(!game.settings.phoneColorsOff && !teamsOn(game.settings) ? { colorPick: true } : {}),
    ...((info && session.revealed) || (tb && session.tiebreakerRevealed) ? { answerShown: true } : {}),
    // (The answer's words once they're on screen: a clue's revealed, the Final's from its answer on. Never before.)
    ...(shown ? { shownAnswer: shown } : {}),
    // (Players may pass on it: only while its buzzers are out.)
    ...(extra.pass && b.phase !== 'lobby' && info ? { pass: extra.pass } : {}),
    // (Each player's own result: their verdict on the open buzz-in clue, from the moment it's judged, or their 🏅 place.)
    // (The countdown only while phones are asked for answers or wagers: then a player looks down, not at the stream.)
    ...(extra.timer && (extra.answers || extra.wager) ? { timer: extra.timer } : {}),
    ...(held ? { held: true } : {}),
    ...(extra.cover?.trim() ? { cover: clip(extra.cover.trim(), COVER_TEXT_MAX) } : {}),
    // (A 🏅 place off a clue too: it outlives the clue it may have been given in. A partner clue's, its buzzers closed.)
    ...(old && extra.verdicts && (onClue || Object.values(extra.verdicts).some((v) => v.place))
      ? { verdicts: Object.fromEntries(Object.entries(extra.verdicts).filter(([id, v]) => seats.some((x) => x.id === id) && (onClue || v.place))) }
      : {}),
    // (Each seat's own result, every kind: the game's seats only.)
    ...(extra.results ? { results: Object.fromEntries(Object.entries(extra.results).filter(([id]) => seats.some((x) => x.id === id))) } : {}),
    // (Each seat's own tokens and stats, for the game's seats only; none when no seat has any.)
    ...(sheets ? { sheets } : {}),
    // (The seats not in this question: the game's seats only.)
    ...(extra.notIn?.some((id) => seats.some((x) => x.id === id)) ? { notIn: extra.notIn.filter((id) => seats.some((x) => x.id === id)) } : {}),
  };
}

/**
 * The room's state while the host is back in the editor with the room left open (after a reload there, when there's no
 * game on to build it from): the pre-game players in the lobby, and "The host is setting up — hang on".
 */
export function setupState(game: Game, players: Session['players'], armId: number, earlyLockMs: number, locked = false): HostState {
  return {
    title: clip(game.title, 200),
    seats: players.map((p) => ({ id: p.id, name: clip(p.name.trim(), SEAT_NAME_MAX), color: p.color })),
    // (A full game takes nobody new: its phones don't offer ＋ I'm new, and those waiting are turned away.)
    allowNew: !!game.settings.phoneJoin && !teamsOn(game.settings) && players.length < game.settings.maxPlayers,
    phase: 'lobby',
    armId,
    clue: null,
    answering: null,
    lockedOut: [],
    earlyLockMs,
    scores: Object.fromEntries(players.map((p) => [p.id, p.startScore ?? 0])),
    status: { text: SETTING_UP },
    ...(game.settings.currencySymbol ? { currency: game.settings.currencySymbol } : {}),
    ...(locked ? { locked: true } : {}),
    ...(teamsOn(game.settings) ? { teams: true } : {}),
  };
}
