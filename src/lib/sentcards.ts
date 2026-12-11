// 🤫 Cards anywhere (partner-clues spec §12): cards the host sends with 🤫 Send a card… (the tools row, in any round:
// one of the editor's 🤫 Cards, a tile's or a Final's card, or a quick one) or from an open tile's panel or the Final's
// (their own 🤫 cards: a standard or Daily Double tile's, 🤫 Just you, 💡 Insider tip; a Final's). They live in
// Session.cards, and only the host's presses add to it (sendCard, sendCardAgain); ↩ Take back, a round ending, a tile
// closing or a card deleted in the editor take them away. A player taken out keeps their place on them, left out of
// every list while they're out (cardsOut), so a restore or an Undo gives them back. What the buzzer room gets is built
// from Session.cards alone (buzz.ts sessionCards; a 🤝 partner clue's sends live here too, each with `partner`, and
// go to the room as partnerCards builds them). No Svelte state: tested in sentcards.test.ts.
import { isLinkProblem, parseMediaLink, youtubeStart } from './links';
import {
  cardSlides,
  isBoard,
  isFinal,
  newAudioEl,
  newEmbedEl,
  newId,
  newImageEl,
  newTextEl,
  newVideoEl,
  SLIDE_W,
  type CardTo,
  type Clue,
  type ClueCard,
  type FinalRound,
  type Game,
  type Id,
  type MediaRef,
  type SavedCard,
  type SentCard,
  type Session,
  type Slide,
  type SlideElement,
  type TeamMember,
} from './model';
import { cardHash, cardId, toKey } from './partner';
import { whoPickedTile } from './picker';
import { askedUp, tbTag, wagerTile } from './session';

/** A card's id on the wire: `sc:<id>:<when>`. ↻ Send again gives it a new when: a new card for the room's late rule. */
export const sentCardId = (c: Pick<SentCard, 'id' | 'at'>): string => `sc:${c.id}:${c.at}`;

/**
 * A card out's id on the wire, whichever kind it is: a 🤝 partner clue's send (`partner`, its clue's id) keeps the
 * partner clue's `pc:<clue>:<card>:<when>` (partner.ts cardId), any other is `sc:<id>:<when>` (sentCardId). Its parts on
 * the wire (one card per part, `~g`…, and the team's line, `~t`) are its own: buzz.ts sendOf gives this back from them,
 * so what the room says of a card (seen, late, left off) is read by `sendOf(id) === wireId(c)`.
 */
export const wireId = (c: Pick<SentCard, 'id' | 'at' | 'content'> & { partner?: Id }): string =>
  c.partner && 'card' in c.content ? cardId(c.partner, { card: c.content.card, at: c.at }) : sentCardId(c);

/** What holds 🤫 cards made in the editor: a board clue, or a Final round. */
export type CardHolder = Clue | FinalRound;

/** A clue anywhere in the game's boards, or a Final round, by id. */
function cardHolder(game: Pick<Game, 'rounds'>, id: Id): CardHolder | undefined {
  for (const r of game.rounds) {
    if (isFinal(r)) {
      if (r.id === id) return r;
    } else if (isBoard(r)) for (const c of r.categories) for (const cl of c.clues) if (cl.id === id) return cl;
  }
  return undefined;
}

/**
 * A tile's or a Final's card in the game, by its holder's id (the clue's or the Final round's) and its own (and its
 * number there, from 1).
 */
export function tileCard(game: Pick<Game, 'rounds'>, holder: Id, card: Id): { holder: CardHolder; card: ClueCard; n: number } | undefined {
  const h = cardHolder(game, holder);
  const cards = h ? cardSlides(h) : [];
  const i = cards.findIndex((c) => c.id === card);
  return h && i >= 0 ? { holder: h, card: cards[i], n: i + 1 } : undefined;
}

/**
 * What reading a sent card needs of the game: its rounds (tile and Final cards) and its 🤫 Cards. Always pass the game itself: an
 * object with only `rounds` reads every 🤫 Card as deleted.
 */
export type CardGame = Pick<Game, 'rounds' | 'cards'>;

/** A card from the editor's 🤫 Cards, by id. */
export const savedCard = (game: Pick<Game, 'cards'>, id: Id): SavedCard | undefined => game.cards?.find((c) => c.id === id);

/**
 * What a card shows: a tile's or a Final's card or one of the editor's 🤫 Cards as the editor has it now, or the one
 * made in 🤫 Send a card….
 */
export function sentSlide(game: CardGame, c: Pick<SentCard, 'content'>): Slide | undefined {
  const k = c.content;
  return 'slide' in k ? k.slide : 'saved' in k ? savedCard(game, k.saved) : tileCard(game, k.clue, k.card)?.card;
}

/**
 * How a card stands: 'sent' (as it went), 'edited' (a card made in the editor, a tile's, a Final's or a 🤫 Card, changed
 * since: off the phones until ↻ Send again) or 'gone' (that card, its tile or its Final was deleted).
 */
export function sentState(game: CardGame, c: Pick<SentCard, 'content' | 'hash'>): 'sent' | 'edited' | 'gone' {
  const slide = sentSlide(game, c);
  return !slide ? 'gone' : cardHash(slide) === c.hash ? 'sent' : 'edited';
}

/** A label's number ("Card 3": 3). */
const labelNo = (label: string): number => Number(/^Card (\d+)$/.exec(label)?.[1] ?? 0);

/** The cards that take a "Card N": all but a 🤝 partner clue's sends (Out now lists those by the card's own name). */
const numbered = (session: Pick<Session, 'cards'>): SentCard[] => (session.cards ?? []).filter((c) => !c.partner);

/**
 * The next card's label: "Card 4", one more than the last one sent while any is out (one taken back meanwhile keeps its
 * number: the next isn't another "Card 3"). Card 1 again once none is out. Made here, never typed. (A 🤝 partner
 * clue's sends neither take a number nor hold one.)
 */
export function nextLabel(session: Pick<Session, 'cards' | 'lastCard'>): string {
  const cards = numbered(session);
  const n = Math.max(cards.length ? (session.lastCard ?? 0) : 0, ...cards.map((c) => labelNo(c.label)));
  return `Card ${n + 1}`;
}

/** No card out any more: the list goes; none with a number, and the numbering starts again. */
function tidy(session: Session): void {
  if (!numbered(session).length) delete session.lastCard;
  if (!session.cards?.length) delete session.cards;
}

/**
 * A 🤝 partner clue's sends all go (a clue opened afresh has sent nothing: session.ts openClue). Only Undo and ↶ Reopen
 * put a closed clue's back (toolset.ts openAgain).
 */
export function dropPartnerCards(session: Session): void {
  if (!session.cards?.some((c) => c.partner)) return;
  session.cards = session.cards.filter((c) => !c.partner);
  tidy(session);
}

/**
 * Recipients as they go: players still in the game, in their order, each once (a whole seat, or one person on its
 * team; one person on a team that goes whole too isn't listed again).
 */
export function cleanTo(session: Pick<Session, 'players'>, to: CardTo[]): CardTo[] {
  const out: CardTo[] = [];
  for (const p of session.players) {
    const mine = to.filter((t) => t.seat === p.id);
    if (mine.some((t) => !t.member && !t.except?.length)) {
      out.push({ seat: p.id });
      continue;
    }
    for (const t of mine) {
      const one: CardTo = t.member
        ? { seat: p.id, member: { id: t.member.id, name: t.member.name } }
        : { seat: p.id, ...(t.except?.length ? { except: [...t.except] } : {}) };
      if (!out.some((x) => toKey(x) === toKey(one))) out.push(one);
    }
  }
  return out;
}

/** The round being played now (by id): none on the end screen or the tiebreaker, which are past the rounds. */
export function roundNow(game: Pick<Game, 'rounds'>, session: Pick<Session, 'currentRound' | 'phase'>): Id | undefined {
  return session.phase === 'end' || session.phase === 'tiebreaker' ? undefined : game.rounds[session.currentRound]?.id;
}

/** The tile open now (its clue id), if any: a 💰 wager tile while it's up too. */
export function tileNow(game: Pick<Game, 'rounds'>, session: Pick<Session, 'currentClue' | 'phase' | 'currentRound' | 'final'>): Id | undefined {
  const wager = wagerTile(session, game);
  if (wager) return wager.clue.id;
  const ref = session.phase === 'clue' ? session.currentClue : null;
  const r = ref ? game.rounds[ref.round] : undefined;
  return r && r.mode === 'board' ? r.categories[ref!.cat]?.clues[ref!.row]?.id : undefined;
}

/** What says how long a card lasts, of the session: the round, the open tile, a pop-up question up, the tiebreaker. */
type LastSession = Pick<Session, 'currentRound' | 'phase' | 'currentClue' | 'partner' | 'final'> & Partial<Pick<Session, 'asked' | 'tbAt'>>;

/** The question pop-up up now (its firing's id), if any. */
export const askNow = (session: LastSession): Id | undefined => askedUp({ asked: session.asked, currentRound: session.currentRound })?.id;

/** The tiebreaker being played now (its tag, tbTag), if any. */
export const tbNow = (session: LastSession): string | undefined => (session.phase === 'tiebreaker' ? tbTag(session) : undefined);

/**
 * Whether a card is still out: its round is on, its tile is open, its question pop-up is up, its tiebreaker is on, or
 * it lasts until taken back; and it still exists. A 🤝 partner clue's send is out only while that clue is open as one
 * (its partner state there).
 */
function stillOut(game: CardGame, session: LastSession, c: SentCard): boolean {
  if (c.partner !== undefined && !(session.phase === 'clue' && session.partner?.clue === c.partner && tileNow(game, session) === c.partner)) return false;
  if (!sentSlide(game, c)) return false;
  if (c.until === 'round') return !!c.round && c.round === roundNow(game, session);
  if (c.until === 'tile') return !!c.tile && c.tile === tileNow(game, session);
  if (c.until === 'ask') return !!c.ask && c.ask === askNow(session);
  if (c.until === 'tb') return !!c.tb && c.tb === tbNow(session);
  return true;
}

/** What reading the cards out needs of the session. */
type OutSession = LastSession & Pick<Session, 'cards' | 'players'>;

/**
 * The cards out now, in the order sent (what the buzzer room gets, a 🎭 deal's cards included), each to its players
 * still in the game: a player taken out (or an added one undone) is left off, and a card with none of its players left
 * isn't out while they're gone. They keep their place on it (a restore or an Undo brings them back, to ↻ Send again).
 */
export function cardsOut(game: CardGame, session: OutSession): SentCard[] {
  const here = new Set(session.players.map((p) => p.id));
  return (session.cards ?? []).flatMap((c) => {
    if (!stillOut(game, session, c)) return [];
    const to = c.to.filter((t) => here.has(t.seat));
    return to.length === c.to.length ? [c] : to.length ? [{ ...c, to }] : [];
  });
}

/**
 * The cards still out, whoever they're for: one held for players taken out too (they keep their place on it while
 * they're gone, and ↩ Take back takes it as well).
 */
export function cardsHeld(game: CardGame, session: LastSession & Pick<Session, 'cards'>): SentCard[] {
  return (session.cards ?? []).filter((c) => stillOut(game, session, c));
}

/**
 * The list of cards out: those sent with 🤫 Send a card… or from a tile's or a Final's panel, and a 🤝 partner clue's
 * sends. A 🎭 deal's cards are listed by the deal (its row only counts them: one per player would say who got which by
 * what's on each).
 */
export function listedCards(game: CardGame, session: OutSession): SentCard[] {
  return cardsOut(game, session).filter((c) => !c.deal);
}

/**
 * A row of 🤫 Cards › Out now: a card out (by its label), or a 🤝 partner clue's card with any send (`sends`: all of
 * them, as the 🤝 box's row reads them; `n`: its number on the clue).
 */
export type OutRow = { kind: 'card'; card: SentCard } | { kind: 'partner'; clue: Id; card: ClueCard; n: number; sends: SentCard[] };

/**
 * What Out now lists, in the order sent: each card out (listedCards), and a partner clue's card once, at the place of
 * its first send, with all its sends. 🤫 Cards counts these rows.
 */
export function outRows(game: CardGame, session: OutSession): OutRow[] {
  const rows: OutRow[] = [];
  for (const c of listedCards(game, session)) {
    const k = c.content;
    if (!c.partner || !('card' in k)) {
      rows.push({ kind: 'card', card: c });
      continue;
    }
    const had = rows.find((r) => r.kind === 'partner' && r.clue === c.partner && r.card.id === k.card);
    if (had?.kind === 'partner') had.sends.push(c);
    else {
      const t = tileCard(game, c.partner, k.card);
      if (t) rows.push({ kind: 'partner', clue: c.partner, card: t.card, n: t.n, sends: [c] });
    }
  }
  return rows;
}

/**
 * The cards that are over go: their round ended, their tile closed, or the card made in the editor (a tile's, a Final's
 * or a 🤫 Card) was deleted. Called where the open clue or the round changes (backToBoard, goToRound, backToLastRound,
 * rebaseSession) and on loading a save.
 */
export function dropOverCards(game: CardGame, session: Session): void {
  if (!session.cards) return;
  const kept = session.cards.filter((c) => stillOut(game, session, c));
  if (kept.length !== session.cards.length) session.cards = kept;
  tidy(session);
}

export interface CardToSend {
  /** Who gets it (players' seats, or one person on a team). */
  to: CardTo[];
  /**
   * A tile's or a Final's card (by its holder's id and its own), a card from 🤫 Cards (by its id), or a card made here
   * (its slide: a copy is kept).
   */
  content: SentCard['content'];
  /**
   * How long it lasts: until this round ends, until the open tile closes, until the question pop-up up is put away,
   * until ↩ Back to results from the tiebreaker, or until taken back.
   */
  until: SentCard['until'];
  /** A question pop-up's or the tiebreaker's card (its content a copy): its id on the Question. */
  card?: Id;
}

/**
 * 📤 Send (🤫 Send a card…, or a tile's or a Final's panel): the card goes to `to` now, as a new card with the next
 * label. Null when there's nobody to send it to, or nothing to send (a tile's or a Final's card deleted, no tile open for
 * a card that lasts until it closes (a Final's never does: it lasts the round), no round for one that lasts the round),
 * or when `full`: the buzzer room has all the cards it takes (buzz.ts roomCardsFull, which the callers ask: the room is
 * never told a card by leaving an older one off).
 */
export function sendCard(game: CardGame, session: Session, card: CardToSend, now = Date.now(), full = false): SentCard | null {
  if (full) return null;
  const to = cleanTo(session, card.to);
  // (A plain copy: the slide may be the dialog's live state.)
  const k = card.content;
  const content: SentCard['content'] =
    'slide' in k ? { slide: JSON.parse(JSON.stringify(k.slide)) } : 'saved' in k ? { saved: k.saved } : { clue: k.clue, card: k.card };
  const slide = sentSlide(game, { content });
  if (!to.length || !slide) return null;
  const round = card.until === 'round' ? roundNow(game, session) : undefined;
  const tile = card.until === 'tile' ? tileNow(game, session) : undefined;
  const ask = card.until === 'ask' ? askNow(session) : undefined;
  const tb = card.until === 'tb' ? tbNow(session) : undefined;
  if ((card.until === 'round' && !round) || (card.until === 'tile' && !tile) || (card.until === 'ask' && !ask) || (card.until === 'tb' && !tb)) return null;
  const sent: SentCard = {
    id: newId(),
    at: now,
    label: nextLabel(session),
    to,
    content,
    hash: cardHash(slide),
    until: card.until,
    ...(round ? { round } : {}),
    ...(tile ? { tile } : {}),
    ...(ask ? { ask } : {}),
    ...(tb ? { tb } : {}),
    ...(card.card !== undefined ? { card: card.card } : {}),
  };
  // (A new list, not a push: `session` may be the app's live state, which sees an assignment.)
  session.cards = [...(session.cards ?? []), sent];
  session.lastCard = labelNo(sent.label);
  return sent;
}

/**
 * ↻ Send again: the card goes again under a new id, to the players it's out to now (a phone that came late for it gets
 * it), with what's on it now. Returns whether it went. A player taken out keeps their place on it (cardsOut leaves them
 * off while they're out).
 */
export function sendCardAgain(game: CardGame, session: Session, id: Id, now = Date.now()): boolean {
  const c = session.cards?.find((x) => x.id === id);
  // (A 🤝 partner clue's send goes again with its clue's ↻, card by card across its sends: partner.ts sendAgain.)
  if (c?.partner !== undefined) return false;
  const slide = c && sentSlide(game, c);
  if (!c || !slide || !cleanTo(session, c.to).length) return false;
  const again: SentCard = { ...c, at: Math.max(now, c.at + 1), hash: cardHash(slide) };
  session.cards = session.cards!.map((x) => (x.id === id ? again : x));
  return true;
}

/** ↩ Take back: the card goes from every phone it was sent to. (A 🤝 partner clue's send: partner.ts takeBack.) */
export function takeBackCard(session: Session, id: Id): void {
  if (!session.cards || session.cards.some((c) => c.id === id && c.partner !== undefined)) return;
  session.cards = session.cards.filter((c) => c.id !== id);
  tidy(session);
}

/**
 * Who a tile's card goes to by default on any tile but a partner clue (TILE_GOES_TO): whoever picked it (picker.ts
 * whoPickedTile; never whoever answered right since, who picks next), everyone else, or nobody yet. On an open Daily
 * Double it's its player as the host named them, and with nobody named (none yet, or they left), nobody: not the read's
 * fall-through to whoever was picking as it opened, so its player's card waits for "Who picked it?".
 */
export function tileRecipients(session: Pick<Session, 'players' | 'dd' | 'partner' | 'currentPickerId' | 'tilePicker'>, card: Pick<ClueCard, 'to'>): CardTo[] {
  const who = session.dd ? session.dd.playerId : whoPickedTile(session);
  if (card.to === 'picker') return session.players.filter((p) => p.id === who).map((p) => ({ seat: p.id }));
  if (card.to === 'others') return session.players.filter((p) => p.id !== who).map((p) => ({ seat: p.id }));
  return [];
}

/**
 * Who a Final's card goes to by default: everyone playing it now (its wager screen's ticks; teams as whole teams), in
 * the players' order; set to nobody, nobody yet.
 */
export function finalRecipients(session: Pick<Session, 'players' | 'final'>, card: Pick<ClueCard, 'to'>): CardTo[] {
  const playing = session.final?.players ?? [];
  return card.to === 'playing' ? session.players.filter((p) => playing.includes(p.id)).map((p) => ({ seat: p.id })) : [];
}

/**
 * Who a question pop-up's card goes to by default: whoever set it off ('picker'), everyone playing ('playing'), or
 * nobody yet. Only players still in the game.
 */
export function askRecipients(session: Pick<Session, 'players' | 'asked' | 'currentRound'>, card: Pick<ClueCard, 'to'>): CardTo[] {
  const by = askedUp(session)?.setOff ?? [];
  if (card.to === 'picker') return session.players.filter((p) => by.includes(p.id)).map((p) => ({ seat: p.id }));
  if (card.to === 'playing') return session.players.map((p) => ({ seat: p.id }));
  return [];
}

/**
 * Who the tiebreaker's card can go to: the tied players only (`tied`), and by default ('playing') all of them, else
 * nobody yet.
 */
export function tbRecipients(session: Pick<Session, 'players'>, tied: readonly Id[], card: Pick<ClueCard, 'to'>): CardTo[] {
  return card.to === 'playing' ? session.players.filter((p) => tied.includes(p.id)).map((p) => ({ seat: p.id })) : [];
}

/** Who a card went to, in words ("Ann, Bob", "Mia (Red Team)"): names only, never what's on it. */
export function sentToText(session: Pick<Session, 'players'>, to: CardTo[], teams = false): string {
  const name = (id: Id) => session.players.find((p) => p.id === id)?.name ?? '?';
  return (
    to
      .map((t) => (t.member ? `${t.member.name}${teams ? ` (${name(t.seat)})` : ''}` : t.except?.length ? `the rest of ${name(t.seat)}` : name(t.seat)))
      .join(', ') || 'nobody'
  );
}

// ---------- A card made in 🤫 Send a card… ----------

/** Teams: one person on a team as a recipient (their chip in 🤫 Send a card…). */
export const memberTo = (seat: Id, m: TeamMember): CardTo => ({ seat, member: { id: m.id, name: m.name } });

/**
 * A link as an item on a card: a YouTube, Streamable or Drive video in its site's player, else a picture, video or
 * sound played from the link (a picture when the link doesn't say). Words for the host when it won't work.
 */
export function linkItem(raw: string): SlideElement | string {
  const link = parseMediaLink(raw.trim());
  if (!link) return 'That isn’t a web link';
  if (isLinkProblem(link)) return link.message;
  if (link.noLive) return link.noLive.message;
  if (link.embed) {
    const el = newEmbedEl(link.source, link.embed);
    if (link.embed === 'youtube') el.startAt = youtubeStart(link.source);
    return el;
  }
  if (link.drive) return newEmbedEl(link.source, 'drive');
  const kind = link.kindHint ?? 'image';
  return newEmbedEl(link.playUrls[0] ?? link.source, kind === 'video' ? 'remoteVideo' : kind === 'audio' ? 'remoteAudio' : 'remoteImage');
}

/** A file from the game's 🖼️ Media as an item on a card. */
export function fileItem(ref: Pick<MediaRef, 'id' | 'kind'>): SlideElement | null {
  return ref.kind === 'image' ? newImageEl(ref.id) : ref.kind === 'video' ? newVideoEl(ref.id) : ref.kind === 'audio' ? newAudioEl(ref.id) : null;
}

/**
 * A card made in 🤫 Send a card…: its words at the top and its items under them, in order (a phone shows a card as words
 * then items, by where they sit: phonecard.ts).
 */
export function quickSlide(words: string, items: SlideElement[] = []): Slide {
  const els: SlideElement[] = [];
  if (words.trim()) els.push(newTextEl(words.trim(), { x: 120, y: 60, w: SLIDE_W - 240, h: 300 }));
  items.forEach((it, i) => els.push({ ...it, y: 400 + i * 10 }));
  return { background: {}, elements: els };
}

// ---------- Loading a save ----------

/**
 * Saved cards out (Session.cards, or a step's OpenClue.cards) that are well-formed: one that isn't is dropped (never
 * widened), so a damaged save sends nothing it didn't send.
 */
export function checkedCards(list: unknown): SentCard[] {
  const isMember = (m: unknown) => typeof m === 'object' && !!m && typeof (m as TeamMember).id === 'string' && typeof (m as TeamMember).name === 'string';
  // (The part each played as a send went, a known one or none: a send with one this app doesn't read is dropped, never
  // guessed from who plays what now.)
  const PARTS: unknown[] = ['giver', 'guesser', 'other', 'solo'];
  const okTo = (to: unknown) =>
    Array.isArray(to) &&
    to.length > 0 &&
    to.every(
      (t) =>
        typeof t?.seat === 'string' &&
        (t.member === undefined || isMember(t.member)) &&
        (t.except === undefined || (Array.isArray(t.except) && t.except.every((x: unknown) => typeof x === 'string'))) &&
        (t.part === undefined || PARTS.includes(t.part)),
    );
  // (Each shape tested in the order sentSlide reads them: `{ saved, slide: 5 }` is a damaged slide, not a 🤫 Card.)
  const okContent = (x: unknown) => {
    if (typeof x !== 'object' || !x) return false;
    const k = x as { slide?: unknown; saved?: unknown; clue?: unknown; card?: unknown };
    if ('slide' in k) return typeof k.slide === 'object' && !!k.slide && Array.isArray((k.slide as Slide).elements);
    if ('saved' in k) return typeof k.saved === 'string';
    return typeof k.clue === 'string' && typeof k.card === 'string';
  };
  const until = ['round', 'tile', 'host', 'ask', 'tb'];
  // (A 🤝 partner clue's send: its clue's card and nothing else (a slide beside it would be what sentSlide shows), until
  // that tile closes, no label, and not a deal's.)
  const okPartner = (x: SentCard) =>
    typeof x.partner === 'string' &&
    x.label === '' &&
    x.deal === undefined &&
    x.role === undefined &&
    'clue' in x.content &&
    !('slide' in x.content) &&
    !('saved' in x.content) &&
    x.content.clue === x.partner &&
    x.until === 'tile' &&
    x.tile === x.partner;
  return (Array.isArray(list) ? list : []).filter(
    (x): x is SentCard =>
      typeof x === 'object' &&
      !!x &&
      typeof x.id === 'string' &&
      Number.isFinite(x.at) &&
      typeof x.label === 'string' &&
      // (A 🎭 deal's cards are labelled by the deal; a partner clue's sends have none.)
      (x.partner !== undefined ? okContent(x.content) && okPartner(x) : x.deal === undefined ? /^Card \d+$/.test(x.label) : typeof x.deal === 'string') &&
      (x.role === undefined || typeof x.role === 'string') &&
      typeof x.hash === 'string' &&
      until.includes(x.until) &&
      (x.until !== 'round' || typeof x.round === 'string') &&
      (x.until !== 'tile' || typeof x.tile === 'string') &&
      (x.until !== 'ask' || typeof x.ask === 'string') &&
      (x.until !== 'tb' || typeof x.tb === 'string') &&
      (x.card === undefined || typeof x.card === 'string') &&
      okTo(x.to) &&
      okContent(x.content),
  );
}

/** Saved cards that aren't well-formed are dropped (never widened): a damaged save sends nothing it didn't send. */
export function repairSentCards(session: Session): void {
  const c = session.cards as unknown;
  if (c === undefined) return;
  const kept = checkedCards(c);
  if (kept.length) session.cards = kept;
  else delete session.cards;
  if (session.lastCard !== undefined && !(Number.isSafeInteger(session.lastCard) && session.lastCard > 0)) delete session.lastCard;
  tidy(session);
}
