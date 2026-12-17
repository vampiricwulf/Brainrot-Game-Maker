// 🤝 Partner clues (docs/PARTNER-CLUES-SPEC.md): a clue's rules worked out from its game, what each part gets on a
// tile, its 🤫 cards as the editor makes them, and who plays which part and gets which card while it's played. No Svelte
// state: unit-tested in partner.test.ts.
import {
  CARD_NAME_MAX,
  cardSlides,
  formatPoints,
  gameRules,
  isWagerTile,
  MAX_CARDS,
  MAX_SHARE,
  newId,
  newTextEl,
  PART_WORD_MAX,
  PARTNER_GAMES,
  playsNoAnswer,
  questionSlides,
  takesTyped,
  wholePoints,
  type CardGoesTo,
  type CardSend,
  type CardTo,
  type Clue,
  type ClueCard,
  type Game,
  type GameSettings,
  type Id,
  type PartnerGame,
  type PartnerPoints,
  type PartnerRole,
  type PartnerRules,
  type PartnerState,
  type Player,
  type SentCard,
  type Session,
  type Slide,
  type TeamMember,
} from './model';
import { cardItems, cardLinks, cardWords, filesToSend, phoneCard, type CardItem, type LeftOut, type PhoneCan } from './phonecard';
import { slideHasContent } from './usage';

export { cardSlides, PARTNER_GAMES };

/** The clue's rules (a partner clue saved without any plays Describe it). */
export function partnerRules(clue: Pick<Clue, 'partner'>): PartnerRules {
  return clue.partner ?? gameRules('describe');
}

/** The parts' words: the ones typed for the clue, else its game's ("Describer", "Guesser"). */
export function partWords(rules: PartnerRules): Record<PartnerRole, string> {
  const g = PARTNER_GAMES[rules.game];
  return { giver: rules.words?.giver?.trim() || g.giver, guesser: rules.words?.guesser?.trim() || g.guesser };
}

/** A part's word inside a sentence: "the describer", "the half A". */
export const lowerWord = (w: string): string => w.charAt(0).toLowerCase() + w.slice(1);

/** Who plays the part by default: "the partner" or "the picker". */
export function partWho(rules: PartnerRules, role: PartnerRole): 'the partner' | 'the picker' {
  return (role === 'giver') === (rules.giver === 'partner') ? 'the partner' : 'the picker';
}

/** The part the partner plays (the giver, unless the clue says the picker gives). */
export const partnerPart = (rules: PartnerRules): PartnerRole => (rules.giver === 'partner' ? 'giver' : 'guesser');

/** The game's own got and missed shares, or those the Points choice makes of them (Custom: the numbers as they are). */
function choiceShares(rules: PartnerRules, choice: PartnerPoints): Pick<PartnerRules, 'got' | 'missed'> {
  const g = PARTNER_GAMES[rules.game];
  // (A Custom game has no points of its own: its "got" numbers stay.)
  const got = rules.game === 'custom' ? { ...rules.got } : { ...g.got };
  if (choice === 'none') return { got, missed: { giver: 0, guesser: 0 } };
  if (choice === 'all') return { got, missed: { giver: 0, guesser: -100 } };
  if (choice === 'game' && rules.game !== 'custom') return { got, missed: { ...g.missed } };
  return { got: { ...rules.got }, missed: { ...rules.missed } };
}

const sameShares = (a: Pick<PartnerRules, 'got' | 'missed'>, b: Pick<PartnerRules, 'got' | 'missed'>) =>
  a.got.giver === b.got.giver && a.got.guesser === b.got.guesser && a.missed.giver === b.missed.giver && a.missed.guesser === b.missed.guesser;

/** The Points choice the numbers come from: the one saved, else the ready-made one they match, else Custom. */
export function pointsChoice(rules: PartnerRules): PartnerPoints {
  if (rules.points) return rules.points;
  const ready: PartnerPoints[] = rules.game === 'custom' ? ['none', 'all'] : ['game', 'none', 'all'];
  return ready.find((c) => sameShares(choiceShares(rules, c), rules)) ?? 'custom';
}

/**
 * The Points choices for the clue's game, with their names ("As in Describe it", "No penalty"…), in its part words
 * (`guesser`: "The answerer loses it all").
 */
export function pointsChoices(game: PartnerGame, guesser = 'guesser'): { value: PartnerPoints; label: string }[] {
  const own = game === 'custom' ? [] : [{ value: 'game' as const, label: `As in ${PARTNER_GAMES[game].label}` }];
  return [
    ...own,
    { value: 'none', label: 'No penalty' },
    { value: 'all', label: `The ${lowerWord(guesser)} loses it all` },
    { value: 'custom', label: 'Custom' },
  ];
}

/** A share typed in a box: a whole number within ±MAX_SHARE% (null: not a number). */
export function typedShare(text: string): number | null {
  const n = Number(text.replace(/[−–]/g, '-'));
  return text.trim() === '' || !Number.isFinite(n) ? null : Math.min(MAX_SHARE, Math.max(-MAX_SHARE, Math.round(n)));
}

/**
 * What each part gets on a tile worth `value` when it's got or missed: its share of the value, in whole points. With
 * ☑ The partner never loses points (on unless unticked), the partner's points are at least 0, whichever part they play.
 */
export function tilePoints(rules: PartnerRules, value: number, got: boolean): Record<PartnerRole, number> {
  const share = got ? rules.got : rules.missed;
  const pts = (role: PartnerRole) => wholePoints((value * share[role]) / 100) || 0;
  const out = { giver: pts('giver'), guesser: pts('guesser') };
  const p = partnerPart(rules);
  if (rules.partnerSafe !== false && out[p] < 0) out[p] = 0;
  return out;
}

/**
 * The clue's rules with a miss costing nobody anything when `free` (Misses cost nothing): its losing shares 0, as the
 * Points choice "No penalty" has them, so a miss scores one way whichever says so. (Not free: the rules as they are.)
 */
export function noLoss(rules: PartnerRules, free: boolean): PartnerRules {
  if (!free) return rules;
  const m = rules.missed;
  return { ...rules, missed: { giver: Math.max(0, m.giver), guesser: Math.max(0, m.guesser) } };
}

/**
 * Steal on a miss is on for the clue (partner-clues spec §8.3): its own say, else ⚖ Game rules' "A miss on a partner
 * clue lets the others steal it".
 */
export const stealOn = (rules: Pick<PartnerRules, 'steal'>, settings: Pick<GameSettings, 'partnerSteal'>): boolean => rules.steal ?? !!settings.partnerSteal;

// ---------- Changing the rules ----------

/**
 * Choose a game: it fills in the rules (the partner gives, the game's points and words, the partner never loses
 * points), adds its starting cards when the clue has none, or only the last game's empty ones, and for Describe it, Draw
 * it and Act it out a 45 s countdown when the clue has none. Custom keeps the rules as they are (and the words they had),
 * to change by hand.
 */
export function setPartnerGame(clue: Clue, game: PartnerGame): void {
  // (A plain copy: the rules may be the editor's live state.)
  const was: PartnerRules = JSON.parse(JSON.stringify(partnerRules(clue)));
  if (game === 'custom') clue.partner = { ...was, game, points: 'custom', words: partWords(was) };
  else {
    // (Not the game's to set: whether the picker is on the wheel, and the later options.)
    const kept = (
      ['includePicker', 'typeGuess', 'steal', 'sides', 'sideCount', 'sideScore', 'rivals', 'buzz', 'race', 'wrong', 'together', 'answererOnly'] as const
    ).flatMap((k) => (was[k] === undefined ? [] : [[k, was[k]]]));
    // (Each for themselves: who gives is part of the setting (the race to guess when the picker gives), so it stays. A
    // race: nobody describes, so the partner's side keeps the giver's column, and the race's points stay.)
    const giver = was.race ? { giver: 'partner' as const } : was.rivals && was.giver ? { giver: was.giver } : {};
    const points = was.race ? { got: was.got, missed: was.missed, points: was.points ?? ('custom' as const) } : {};
    clue.partner = { ...gameRules(game), ...Object.fromEntries(kept), ...giver, ...points };
  }
  // The old game's starting cards, still empty and going where they started: the new game's replace them (Split clue
  // gets its Half B card). A card with anything on it, a name, or one sent elsewhere, stays.
  const have = cardSlides(clue);
  const start = PARTNER_GAMES[was.game].cards;
  const untouched = have.length === start.length && have.every((c, i) => !cardKept(c) && c.to === start[i]);
  if (!have.length || (game !== 'custom' && untouched)) {
    const cards = startingCards(game);
    if (cards.length) clue.cards = cards;
    else delete clue.cards;
  }
  if ((game === 'describe' || game === 'draw' || game === 'act') && clue.timerSeconds == null) clue.timerSeconds = 45;
}

/** Choose Points: the game's own, no penalty, the guesser loses it all, or Custom (the numbers as they are). */
export function setPartnerPoints(clue: Clue, choice: PartnerPoints): void {
  const rules = (clue.partner ??= gameRules('describe'));
  const { got, missed } = choiceShares(rules, choice);
  rules.got = got;
  rules.missed = missed;
  rules.points = choice;
}

/** One of the four boxes typed in: that share, and the Points choice is Custom. */
export function setPartnerShare(clue: Clue, when: 'got' | 'missed', role: PartnerRole, share: number): void {
  const rules = (clue.partner ??= gameRules('describe'));
  rules[when][role] = Math.min(MAX_SHARE, Math.max(-MAX_SHARE, Math.round(share)));
  rules.points = 'custom';
}

/** A part word typed (blank: the game's word again). */
export function setPartWord(clue: Clue, role: PartnerRole, word: string): void {
  const rules = (clue.partner ??= gameRules('describe'));
  const w = word.slice(0, PART_WORD_MAX);
  if (w.trim()) (rules.words ??= {})[role] = w;
  else if (rules.words) {
    delete rules.words[role];
    if (!rules.words.giver && !rules.words.guesser) delete rules.words;
  }
}

// ---------- 🤫 Cards ----------

/** A new, empty card (its words box ready to type in) that goes to `to`. */
export function newCard(to: CardGoesTo): ClueCard {
  return { id: newId(), background: {}, elements: [newTextEl('')], to };
}

/** A card the host made something of: words or files on it, or a name. Changing its tile's game or type keeps it. */
export const cardKept = (c: ClueCard): boolean => slideHasContent(c) || !!c.name?.trim();

/** The Card name box typed in: kept as typed (up to CARD_NAME_MAX); blank, the key goes ("Card 2" again). */
export function setCardName(card: ClueCard, name: string): void {
  const n = name.slice(0, CARD_NAME_MAX);
  if (n.trim()) card.name = n;
  else delete card.name;
}

/** The cards a game starts a clue with: empty, for the host to fill in. */
export function startingCards(game: PartnerGame): ClueCard[] {
  return PARTNER_GAMES[game].cards.map(newCard);
}

/**
 * ＋ 🤫 Card: one more card at the end (on a partner clue it goes to the giver, as a game's first card does; on any other
 * tile, to whoever picked it; a Final passes 'playing'). Returns it, or null at MAX_CARDS.
 */
export function addCard(
  holder: Pick<Clue, 'cards'> & Partial<Pick<Clue, 'type'>>,
  to: CardGoesTo = holder.type === 'partner' ? 'giver' : 'picker',
): ClueCard | null {
  if (cardSlides(holder).length >= MAX_CARDS) return null;
  const card = newCard(to);
  // (A new list, not a push: on a tile with no cards yet `??=` would hand back the plain list, not the editor's live one.)
  holder.cards = [...cardSlides(holder), card];
  return card;
}

/**
 * 🗑 Delete card (a tile's or a Final's): the cards after it move up a number (their ids don't change). Returns the card
 * to show then (-1: none left).
 */
export function deleteCard(holder: Pick<Clue, 'cards'>, at: number): number {
  const cards = cardSlides(holder);
  if (!cards[at]) return Math.min(at, cards.length - 1);
  cards.splice(at, 1);
  if (!cards.length) delete holder.cards;
  return Math.min(at, cards.length - 1);
}

/**
 * ⧉ Duplicate a card (a tile's or a Final's): a copy right after it, with its own ids, the same name and who it goes
 * to. Returns where it is, or -1 at MAX_CARDS.
 */
export function duplicateCard(holder: Pick<Clue, 'cards'>, at: number): number {
  const cards = cardSlides(holder);
  if (!cards[at] || cards.length >= MAX_CARDS) return -1;
  const copy: ClueCard = JSON.parse(JSON.stringify(cards[at]));
  copy.id = newId();
  for (const e of copy.elements) e.id = newId();
  holder.cards = [...cards.slice(0, at + 1), copy, ...cards.slice(at + 1)];
  return at + 1;
}

/** Move card `at` one place earlier (-1) or later (1) among the cards (its number changes, its id doesn't). Returns where it is. */
export function moveCard(holder: Pick<Clue, 'cards'>, at: number, d: -1 | 1): number {
  const cards = [...cardSlides(holder)];
  const to = at + d;
  if (!cards[at] || to < 0 || to >= cards.length) return at;
  [cards[at], cards[to]] = [cards[to], cards[at]];
  holder.cards = cards;
  return to;
}

/**
 * Who a card goes to, as its Goes to says it ("the describer (the partner)", "both of them", "nobody (I'll choose when
 * playing)"); `long` false: just who ("the describer", "nobody").
 */
export function goesToLabel(rules: PartnerRules, to: CardGoesTo, long = true): string {
  // (A race: nobody describes; the giver's column is the other side, the guesser's the picker's.)
  if (rules.race && rules.sides && rules.sides !== 'one' && (to === 'giver' || to === 'guesser' || to === 'both'))
    return { giver: 'the other side', guesser: 'the picker’s side', both: 'both sides' }[to];
  const words = partWords(rules);
  if (to === 'giver' || to === 'guesser') return `the ${lowerWord(words[to])}${long ? ` (${partWho(rules, to)})` : ''}`;
  // ('playing' is a Final's: never on a clue.)
  return {
    both: 'both of them',
    others: 'everyone else',
    nobody: long ? 'nobody (I’ll choose when playing)' : 'nobody',
    picker: 'the picker',
    playing: 'everyone playing',
  }[to];
}

/** Every Goes to choice, in the order the editor lists them. */
export const GOES_TO: CardGoesTo[] = ['giver', 'guesser', 'both', 'others', 'nobody'];

/** A card on any other tile (🤫 Just you, 💡 Insider tip: partner-clues spec §11): who it can start with. */
export const TILE_GOES_TO: CardGoesTo[] = ['picker', 'others', 'nobody'];

/** A Final's card (FinalRound.cards): who it can start with. */
export const FINAL_GOES_TO: CardGoesTo[] = ['playing', 'nobody'];

/** A question pop-up's card (an "❓ Ask a question" button's Question): who it can start with. */
export const ASK_GOES_TO: CardGoesTo[] = ['picker', 'playing', 'nobody'];

/** The tiebreaker's card: who it can start with (the tied players only, either way). */
export const TB_GOES_TO: CardGoesTo[] = ['playing', 'nobody'];

/** Who a question pop-up's card starts with, in words; `long` false: just who. */
export function askGoesToLabel(to: CardGoesTo, long = true): string {
  if (to === 'picker') return long ? 'whoever set it off (the lander, the clicker, the spin’s player)' : 'whoever set it off';
  if (to === 'playing') return long ? 'everyone playing' : 'everyone';
  return long ? 'nobody (I’ll choose when playing)' : 'nobody';
}

/** Who the tiebreaker's card starts with, in words; `long` false: just who. */
export function tbGoesToLabel(to: CardGoesTo, long = true): string {
  if (to === 'playing') return long ? 'the tied players (only they can get it)' : 'the tied players';
  return long ? 'nobody (I’ll choose one of the tied players when playing)' : 'nobody';
}

/**
 * Who a Final's card starts with, in words: "everyone playing it (ticked on the wager screen)", "nobody (I’ll choose when
 * playing)"; `long` false: just who ("everyone playing", "nobody").
 */
export function finalGoesToLabel(to: CardGoesTo, long = true): string {
  if (to === 'playing') return long ? 'everyone playing it (ticked on the wager screen)' : 'everyone playing';
  return long ? 'nobody (I’ll choose when playing)' : 'nobody';
}

/**
 * Who a card on any other tile starts with, in words: "the player who picks it" (a Daily Double: "the Daily Double's
 * player"), "everyone else", "nobody (I'll choose when playing)". A part (a partner clue's card kept on a tile whose type
 * changed) starts with nobody there. `long` false: just who.
 */
export function tileGoesToLabel(type: Clue['type'], to: CardGoesTo, long = true): string {
  const who = type === 'dailyDouble' ? 'the Daily Double’s player' : long ? 'the player who picks it' : 'the picker';
  if (to === 'picker') return who;
  if (to === 'others') return long ? `everyone but ${who}` : 'everyone else';
  return long ? 'nobody (I’ll choose when playing)' : 'nobody';
}

/** The words on a slide (every text box), as one line to compare: its case and spacing don't count. */
function words(slide: Slide): string {
  return slide.elements
    .flatMap((e) => (e.kind === 'text' ? [e.text] : []))
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

/** A slide's pictures, videos, sounds and links (what a phone gets besides the words), as one line to compare. */
function filesOf(slide: Slide): string {
  return slide.elements
    .flatMap((e) =>
      e.kind === 'image' ? [e.editedMedia ?? e.media] : e.kind === 'video' || e.kind === 'audio' ? [e.media] : e.kind === 'embed' ? [e.url] : [],
    )
    .sort()
    .join('\n');
}

/**
 * The card's words are the answer's (an answer with no words: its pictures, videos, sounds and links, with no words of
 * the card's own): "This card shows the answer: whoever you send it to sees it".
 */
export function sameAsAnswer(clue: Pick<Clue, 'answerSlide'>, card: Slide): boolean {
  const a = words(clue.answerSlide);
  if (a) return words(card) === a;
  const f = filesOf(clue.answerSlide);
  return !!f && !words(card) && filesOf(card) === f;
}

/**
 * A tile a 🤝 partner clue can be placed on at random (🔀 Randomize, Start game): a standard tile that plays, with a
 * written question and answer. Never a Daily Double, a wheel or dice tile, a ✍ Everyone answers clue, a 💰 wager tile or
 * a 📽️ Just slides tile (the answer it keeps is unused).
 */
export function partnerSpot(clue: Clue): boolean {
  return (
    !clue.empty &&
    clue.type === 'standard' &&
    !takesTyped(clue) &&
    !isWagerTile(clue) &&
    !playsNoAnswer(clue) &&
    questionSlides(clue).some(slideHasContent) &&
    slideHasContent(clue.answerSlide)
  );
}

/**
 * What a tile's cards still need, for the board and the checklist: 'none' (a ready-made partner game with no card: the
 * giver has nothing to go on), the number of the first empty card, or null when they're done.
 */
export function cardsToFinish(clue: Clue): 'none' | number | null {
  const cards = cardSlides(clue);
  // (Any other tile's cards are its own extra: an empty one is still to fill in, and none is fine.)
  if (!cards.length) return clue.type !== 'partner' || partnerRules(clue).game === 'custom' ? null : 'none';
  const empty = cards.findIndex((c) => !slideHasContent(c));
  return empty < 0 ? null : empty + 1;
}

// ---------- Playing it (partner-clues spec §6, §7) ----------
// The state of a partner clue being played (PartnerState) holds who plays which part and who the host gives each card
// to; what the host sent to phones is in Session.cards with the other cards out (each with `partner`: the clue's id).
// Only the host's presses send (sendCards and the others below); opening the tile, the wheel and Show question send
// nothing.

/** The players a partner clue is played among (the session's, or a test's). */
type Seats = Pick<Session, 'players'>;

/**
 * A partner clue opening (at `now`): whoever was marked to pick picked it; its parts come from the clue's rules. Sends
 * nothing.
 */
export function startPartner(session: Pick<Session, 'players' | 'currentPickerId'>, clue: Clue, now = Date.now()): PartnerState {
  const rules = partnerRules(clue);
  const s: PartnerState = { clue: clue.id, at: now, stage: 'pick', giver: rules.giver, ...(rules.includePicker ? { includePicker: true } : {}) };
  if (rules.sides && rules.sides !== 'one') {
    s.sides = rules.sides;
    if (rules.sides === 'pick') s.sideCount = rules.sideCount ?? 2;
    if ((rules.sides === 'everyone' || rules.sides === 'pick') && rules.rivals) s.rivals = true;
    if (rules.race) s.race = true;
  }
  // (A race always buzzes, and has no each for themselves.)
  if (rules.buzz || s.race) s.buzz = true;
  if (s.race) delete s.rivals;
  if (session.players.some((p) => p.id === session.currentPickerId)) s.pickerId = session.currentPickerId;
  syncSides(session, s);
  pairOnly(session, s);
  return s;
}

// ---------- Sides: several players to a part (PartnerRules.sides) ----------
// The picker and the partner lead each side (pickerId, partnerId: everything that knows one player each keeps working);
// pickerSide and partnerSide are the others with them. Left out, it's one each, as ever. Never Solo (the partner the
// picker), so never with a team's describer either.

/** The clue is played by sides (several to a part, or may be). */
export const sidesOn = (s: Pick<PartnerState, 'sides'>): boolean => !!s.sides && s.sides !== 'one';

type Parts = Pick<PartnerState, 'pickerId' | 'partnerId' | 'giver' | 'pickerSide' | 'partnerSide' | 'sides' | 'rivals' | 'race' | 'buzz'>;

/**
 * The picker against everyone or against the partners picked, each for themselves (PartnerRules.rivals): the picker
 * keeps their part, and every other player on a side plays the other part on their own. Only whoever the host marks as
 * getting it scores (rivalIds, rivalPart).
 */
export const rivalsOn = (s: Pick<PartnerState, 'sides' | 'rivals'>): boolean => (s.sides === 'everyone' || s.sides === 'pick') && !!s.rivals;

/** A race (PartnerRules.race): nobody describes, both sides guess. */
export const raceOn = (s: Pick<PartnerState, 'sides' | 'race'>): boolean => sidesOn(s) && !!s.race;

/** The guessers answer one at a time, each their own guess: the clue buzzes, or is a race. */
export const guessOn = (s: Pick<PartnerState, 'sides' | 'race' | 'buzz'>): boolean => !!s.buzz || raceOn(s);

/** Everyone who may guess now: a race, both sides (the picker's first); else the guessers (partSides). Solo: the picker. */
export function guessersNow(s: Parts): Id[] {
  if (raceOn(s) && !(s.partnerId && s.partnerId === s.pickerId)) {
    const { picker, partner } = sideIds(s);
    return [...picker, ...partner];
  }
  return partSides(s).guessers;
}

/**
 * What a wrong guess costs `id` on a tile worth `value`, in whole points, 0 or more: the clue's "A wrong guess costs"
 * share (☑ The partner never loses points doesn't hold it at 0: the host typed it for this), else what a miss costs
 * them (partnerShares on ✘, so the tick, Solo and a race's missed share are all followed).
 */
export function wrongCost(value: number, rules: PartnerRules, s: Parts, id: Id): number {
  if (rules.wrong !== undefined) return wholePoints((value * rules.wrong) / 100) || 0;
  const x = partnerShares(value, rules, s, false).find((p) => p.id === id)?.points ?? 0;
  return Math.max(0, -x);
}

/** The guessers a wrong guess by `id` costs when they lose together: a race, the others on `id`'s side; else every other guesser. */
export function guessMates(s: Parts, id: Id): Id[] {
  if (raceOn(s)) {
    const { picker, partner } = sideIds(s);
    const side = picker.includes(id) ? picker : partner.includes(id) ? partner : [];
    return side.filter((x) => x !== id);
  }
  const all = guessersNow(s);
  return all.includes(id) ? all.filter((x) => x !== id) : [];
}

/** Each for themselves: the others playing against each other (everyone on the other side, not the left out). */
export const rivalIds = (s: Parts): Id[] => (rivalsOn(s) ? sideIds(s).partner : []);

/** Each for themselves: the part the others play ("guesser" when the picker gives, as the race to guess). */
export const rivalPart = (s: Pick<PartnerState, 'giver'>): PartnerRole => (s.giver === 'partner' ? 'giver' : 'guesser');

/** The picker alone against all the other players (nobody left out, more than one of them): "everyone else". */
export function everyoneElse(s: Parts, players: number): boolean {
  const { picker, partner } = sideIds(s);
  return s.sides === 'everyone' && picker.length === 1 && partner.length === players - 1 && partner.length > 1;
}

/** Who is on each side now, the lead first (Solo: the picker alone, no partner's side). */
export function sideIds(s: Parts): { picker: Id[]; partner: Id[] } {
  const picker = s.pickerId ? [s.pickerId, ...(s.pickerSide ?? [])] : [];
  const partner = s.partnerId && s.partnerId !== s.pickerId ? [s.partnerId, ...(s.partnerSide ?? [])] : [];
  return { picker, partner };
}

/**
 * Put a player on a side, or on neither (`side` null). The picker always leads theirs; the partner's side is led by
 * its first. Returns whether it took (the picker can't leave their side; only players in the game).
 */
export function setSide(session: Seats, s: PartnerState, id: Id, side: 'picker' | 'partner' | null, how: 'wheel' | 'host' = 'host'): boolean {
  if (!sidesOn(s) || !session.players.some((p) => p.id === id) || id === s.pickerId) return false;
  const off = (list: Id[] | undefined) => list?.filter((x) => x !== id);
  s.pickerSide = off(s.pickerSide);
  s.partnerSide = off(s.partnerSide);
  if (s.partnerId === id) {
    // The partner's side's lead leaves it: the next on it leads.
    const [next, ...rest] = s.partnerSide ?? [];
    if (next) {
      s.partnerId = next;
      s.partnerSide = rest;
    } else {
      delete s.partnerId;
      delete s.how;
    }
  }
  // (A new list, assigned: a push onto `(x ??= [])` is lost on the session's reactive copy.)
  if (side === 'picker') s.pickerSide = [...(s.pickerSide ?? []), id];
  else if (side === 'partner') {
    if (!s.partnerId || s.partnerId === s.pickerId) {
      s.partnerId = id;
      s.how = how;
    } else s.partnerSide = [...(s.partnerSide ?? []), id];
  }
  // (The picker against everyone: one left out stays out, whoever comes or goes; put back, they're in again.)
  if (s.sides === 'everyone') s.sideOut = side ? (s.sideOut ?? []).filter((x) => x !== id) : [...(s.sideOut ?? []).filter((x) => x !== id), id];
  if (!s.sideOut?.length) delete s.sideOut;
  if (!s.pickerSide?.length) delete s.pickerSide;
  if (!s.partnerSide?.length) delete s.partnerSide;
  delete s.member;
  return true;
}

/** Which side a player is on now (the picker: theirs), or null. */
export function sideOf(s: Parts, id: Id): 'picker' | 'partner' | null {
  const { picker, partner } = sideIds(s);
  return picker.includes(id) ? 'picker' : partner.includes(id) ? 'partner' : null;
}

/**
 * A press on a player (their chip, or their number) with sides: onto the other side or off it again (partners picked,
 * the picker against everyone); teams: neither → the other side → the picker's side → neither. Returns where they are
 * now, or false when nothing changed (the picker, or no sides).
 */
export function cycleSide(session: Seats, s: PartnerState, id: Id): 'picker' | 'partner' | null | false {
  if (!sidesOn(s) || id === s.pickerId) return false;
  const now = sideOf(s, id);
  const next = s.sides === 'teams' ? (now === null ? 'partner' : now === 'partner' ? 'picker' : null) : now ? null : 'partner';
  return setSide(session, s, id, next) ? next : false;
}

/**
 * PARTNER UP!'s choice of one player, worded the same in the stage's menu, the 🤝 box's, their own menu and the check:
 * "🤝 Make Bob the partner", or for the picker (`solo`) "🤝 Ann plays it alone (Solo)".
 */
export function partnerChoiceLabel(name: string, solo: boolean): string {
  return solo ? `🤝 ${name} plays it alone (Solo)` : `🤝 Make ${name} the partner`;
}

/**
 * What a press on a player will do with sides (cycleSide), as their chip's menu, the player's menu and the stage's menu
 * all word it: "Bob → the other side", "Bob → Ann’s side" (teams), "Leave Bob out". `picker`: the picker's name.
 */
export function sideMoveLabel(s: PartnerState, id: Id, name: string, picker: string): string {
  const where = sideOf(s, id);
  if (where === 'partner') return s.sides === 'teams' ? `${name} → ${picker}’s side` : `Leave ${name} out`;
  return where === 'picker' ? `Leave ${name} out` : `${name} → the other side`;
}

/**
 * The sides in words: "Ann, Bob vs Cat, Dan and Eve" ("Ann vs everyone else": the picker against all the others; each for
 * themselves: "Ann vs each of the others").
 */
export function sidesText(session: Seats, s: PartnerState): string {
  const name = (id: Id) => session.players.find((p) => p.id === id)?.name ?? '?';
  const { picker, partner } = sideIds(s);
  if (rivalsOn(s) && everyoneElse(s, session.players.length)) return `${name(picker[0])} vs each of the others`;
  if (everyoneElse(s, session.players.length)) return `${name(picker[0])} vs everyone else`;
  if (rivalsOn(s)) return `${name(picker[0])} vs each of ${partner.map(name).join(', ') || 'nobody yet'}`;
  return `${picker.map(name).join(', ') || '?'} vs ${partner.map(name).join(', ') || 'nobody yet'}`;
}

/**
 * The sides kept true to the game: only players in it, each once, never the picker on the partner's side; and the
 * picker against everyone ('everyone'): every other player on the partner's side (a player put back or joining comes
 * onto it). Idempotent: called as the tile opens, as the picker changes and as players leave or come back.
 */
export function syncSides(session: Seats, s: PartnerState): void {
  if (s.sides !== 'everyone' && s.sides !== 'pick') delete s.rivals;
  if (!sidesOn(s)) delete s.race;
  if (s.race) delete s.rivals;
  if (!sidesOn(s)) {
    delete s.pickerSide;
    delete s.partnerSide;
    delete s.sideOut;
    return;
  }
  const here = new Set(session.players.map((p) => p.id));
  const seen = new Set<Id>(s.pickerId ? [s.pickerId] : []);
  const keep = (list: Id[] | undefined) => (list ?? []).filter((id) => here.has(id) && !seen.has(id) && (seen.add(id), true));
  // (Solo isn't a side: a partner who is the picker goes.)
  if (s.partnerId === s.pickerId) delete s.partnerId;
  s.pickerSide = keep(s.pickerSide);
  if (s.partnerId && (!here.has(s.partnerId) || seen.has(s.partnerId))) delete s.partnerId;
  if (s.partnerId) seen.add(s.partnerId);
  s.partnerSide = keep(s.partnerSide);
  // (Only with a picker: without one, choosing starts again.)
  if (!s.partnerId && s.pickerId && s.partnerSide.length) s.partnerId = s.partnerSide.shift();
  const out = new Set((s.sideOut ?? []).filter((id) => here.has(id)));
  if (out.size) s.sideOut = [...out];
  else delete s.sideOut;
  // (Filled only while the sides are being chosen: once the question is up, the sides are who plays it.)
  if (s.sides === 'everyone' && s.pickerId && s.stage === 'pick') {
    const rest = session.players.map((p) => p.id).filter((id) => !seen.has(id) && !out.has(id));
    if (!s.partnerId && rest.length) {
      s.partnerId = rest.shift();
      s.how = 'host';
    }
    s.partnerSide.push(...rest);
  }
  if (!s.pickerSide.length) delete s.pickerSide;
  if (!s.partnerSide.length) delete s.partnerSide;
  if (s.partnerId) delete s.member;
}

/** Who can be the partner: every player but the picker (the picker too while they can be on the wheel). */
export function partnerCandidates(session: Seats, s: PartnerState): Player[] {
  // (With sides: nobody already on one, nor the picker: a side is never Solo.)
  if (sidesOn(s)) {
    const on = new Set([...sideIds(s).picker, ...sideIds(s).partner]);
    return session.players.filter((p) => !on.has(p.id));
  }
  return session.players.filter((p) => p.id !== s.pickerId || !!s.includePicker);
}

/** With the picker known and only one player who could be their partner, that's the partner at once (no wheel). */
export function pairOnly(session: Seats, s: PartnerState): void {
  if (s.stage !== 'pick' || !s.pickerId || s.partnerId || s.sides === 'teams') return;
  const can = partnerCandidates(session, s);
  if (can.length !== 1) return;
  s.partnerId = can[0].id;
  s.how = 'only';
}

/**
 * The partner, chosen by the wheel's landing or the host (a chip, 1–9). The picker only from the wheel (the host put
 * them on it) or while they can be on it: that's Solo. Returns whether it took.
 */
export function setPartner(session: Seats, s: PartnerState, id: Id, how: 'wheel' | 'host'): boolean {
  if (!session.players.some((p) => p.id === id)) return false;
  // (Sides: the player joins the partner's side, the first leading it; the picker never: a side isn't Solo.)
  if (sidesOn(s)) return setSide(session, s, id, 'partner', how);
  if (id === s.pickerId && how === 'host' && !s.includePicker) return false;
  s.partnerId = id;
  s.how = how;
  // (Teams: who on the picker's team describes is chosen again for a new pairing: the member wheel.)
  delete s.member;
  return true;
}

/**
 * Teams: the picker's own team plays it, one of them describing to the rest (partner-clues spec §10.2): "☐ Partner from
 * the same team". The partner is the picker (Solo, scored as one award to the team); who describes is chosen next.
 */
export function sameTeam(s: PartnerState, on: boolean): void {
  if (!s.pickerId) return;
  if (on) {
    s.partnerId = s.pickerId;
    s.how = 'host';
  } else if (s.partnerId === s.pickerId) {
    delete s.partnerId;
    delete s.how;
  }
  delete s.member;
}

/** Teams: who on the picker's team describes to the rest (the member wheel's landing, or the host's choice). */
export function setDescriber(s: PartnerState, m: TeamMember | null): void {
  if (m && s.pickerId && s.partnerId === s.pickerId) s.member = { id: m.id, name: m.name };
  else delete s.member;
}

/** The host changed who picked it: a new picker who was the partner leaves no partner (and an only one may take it). */
export function setPartnerPicker(session: Seats, s: PartnerState, id: Id): void {
  if (!session.players.some((p) => p.id === id) || s.pickerId === id) return;
  // Sides: the new picker leads the side they're on (picked from the other side: the sides change places), and the old
  // picker stays on theirs (partners picked: they're left out).
  const old = s.pickerId;
  // The picker against everyone: the new picker alone on their side, and everyone not left out (the old picker too) on
  // the other, filled again by syncSides. The new picker is in it, whether they were left out or not.
  if (s.sides === 'everyone') {
    s.pickerId = id;
    delete s.pickerSide;
    delete s.partnerId;
    delete s.partnerSide;
    delete s.how;
    delete s.member;
    s.sideOut = (s.sideOut ?? []).filter((x) => x !== id);
    syncSides(session, s);
    return;
  }
  if (sidesOn(s) && old) {
    const { picker, partner } = sideIds(s);
    if (partner.includes(id)) {
      const others = partner.filter((x) => x !== id);
      s.pickerId = id;
      s.pickerSide = others;
      s.partnerId = old;
      s.partnerSide = picker.filter((x) => x !== old);
    } else {
      s.pickerId = id;
      s.pickerSide = [...(s.sides === 'pick' ? [] : [old]), ...picker.filter((x) => x !== old && x !== id)];
    }
    delete s.member;
    syncSides(session, s);
    return;
  }
  s.pickerId = id;
  delete s.member;
  if (s.partnerId === id) {
    delete s.partnerId;
    delete s.how;
  }
  syncSides(session, s);
  pairOnly(session, s);
}

/**
 * Teams: the one person on the picker's own team who describes to the rest of it (partner-clues spec §10.2), while
 * that team plays it (Solo, scored as one award to the team); else undefined.
 */
export function describer(s: Pick<PartnerState, 'pickerId' | 'partnerId' | 'member'>): TeamMember | undefined {
  return s.pickerId && s.partnerId === s.pickerId ? s.member : undefined;
}

/**
 * What PARTNER UP! waits on before its question, in the order the panel's main button goes: a spin for who on the picker's
 * own team describes (teams, that team playing it, with `describers` people on it whose phones get the cards: more than
 * one), the question (the two are chosen), who picked it (nobody marked yet), nobody to partner with, or the spin for a
 * partner. The main button and the status line both go by it, so they never say two different things.
 */
export function partnerPickStep(session: Seats, s: PartnerState, describers: number): 'describer' | 'show' | 'picker' | 'nobody' | 'spin' {
  if (s.pickerId && s.partnerId === s.pickerId && !s.member && describers > 1) return 'describer';
  // Partners picked: the wheel goes on until there are as many as wanted (or nobody's left to pick).
  if (s.sides === 'pick' && s.pickerId && s.partnerId && sideIds(s).partner.length < (s.sideCount ?? 2) && partnerCandidates(session, s).length) return 'spin';
  if (s.partnerId) return 'show';
  if (!s.pickerId) return 'picker';
  return partnerCandidates(session, s).length ? 'spin' : 'nobody';
}

/** Who plays which part now: the giver and the guesser (Solo: the picker, alone, guesses). */
export function partnerRoles(s: Pick<PartnerState, 'pickerId' | 'partnerId' | 'giver'>): { giver?: Id; guesser?: Id; solo: boolean } {
  if (s.partnerId && s.partnerId === s.pickerId) return { guesser: s.pickerId, solo: true };
  // (With sides, these are each side's lead: partSides has everyone on it.)
  return s.giver === 'partner' ? { giver: s.partnerId, guesser: s.pickerId, solo: false } : { giver: s.pickerId, guesser: s.partnerId, solo: false };
}

/** Everyone playing each part now: the givers and the guessers (one each, or with sides several; Solo: the picker guesses). */
export function partSides(s: Parts): { givers: Id[]; guessers: Id[] } {
  if (s.partnerId && s.partnerId === s.pickerId) return { givers: [], guessers: [s.pickerId] };
  const { picker, partner } = sideIds(s);
  return s.giver === 'partner' ? { givers: partner, guessers: picker } : { givers: picker, guessers: partner };
}

/** ⇄ Swap: the parts turn round. The cards that follow a part ("the describer") go with it; the points follow too. */
export function swapParts(s: PartnerState): void {
  s.giver = s.giver === 'partner' ? 'picker' : 'partner';
}

/**
 * Who a card set to `to` goes to by default, from the parts now: "everyone else" is every player but the two. Solo:
 * only a card for the guesser goes to the picker; any other starts with nobody (it usually holds what they guess).
 */
export function defaultRecipients(session: Seats, s: PartnerState, to: CardGoesTo): CardTo[] {
  const { giver, guesser, solo } = partnerRoles(s);
  const m = describer(s);
  if (m && s.pickerId && session.players.some((p) => p.id === s.pickerId)) {
    // One person on the picker's team describes to the rest of it: "the describer" is that person, "the guesser" the
    // rest of the team, "everyone else" the other teams.
    const one: CardTo = { seat: s.pickerId, member: { ...m } };
    const rest: CardTo = { seat: s.pickerId, except: [m.id] };
    if (to === 'others') return session.players.filter((p) => p.id !== s.pickerId).map((p) => ({ seat: p.id }));
    return to === 'giver' ? [one] : to === 'guesser' ? [rest] : to === 'both' ? [one, rest] : [];
  }
  let ids: (Id | undefined)[];
  // (With sides, a part's card goes to everyone on that side, and "everyone else" is everyone on neither.)
  const { givers, guessers } = partSides(s);
  if (solo) ids = to === 'guesser' ? [guesser] : [];
  else if (to === 'giver') ids = givers.length ? givers : [giver];
  else if (to === 'guesser') ids = guessers.length ? guessers : [guesser];
  else if (to === 'both') ids = [...(givers.length ? givers : [giver]), ...(guessers.length ? guessers : [guesser])];
  else if (to === 'others')
    ids = session.players.map((p) => p.id).filter((id) => id !== s.pickerId && id !== s.partnerId && !givers.includes(id) && !guessers.includes(id));
  else if (to === 'picker') ids = [s.pickerId];
  else ids = [];
  return session.players.filter((p) => ids.includes(p.id)).map((p) => ({ seat: p.id }));
}

/** Who a card goes to now: whoever the host chose for it, else its Goes to worked out from the parts now. */
export function cardRecipients(session: Seats, s: PartnerState, card: Pick<ClueCard, 'id' | 'to'>): CardTo[] {
  const dealt = s.deal?.[card.id];
  if (!dealt) return defaultRecipients(session, s, card.to);
  return recipientsNow(session, s, dealt);
}

/** A recipient as one string, to tell two apart (never read back): the seat, one person on it, or all of it but some. */
export const toKey = (t: CardTo): string => JSON.stringify([t.seat, t.member?.id ?? '', [...(t.except ?? [])].sort()]);

/**
 * Recipients as the parts stand now: players still in the game, in their order, each once. On the picker's team while
 * one of them describes, the describer (one before the rest) and the rest of the team; anywhere else, whole seats.
 */
function recipientsNow(session: Seats, s: PartnerState, to: CardTo[]): CardTo[] {
  const m = describer(s);
  const out: CardTo[] = [];
  for (const p of session.players) {
    const mine = to.filter((t) => t.seat === p.id);
    if (m && p.id === s.pickerId) {
      if (mine.some((t) => t.member?.id === m.id)) out.push({ seat: p.id, member: { ...m } });
      if (mine.some((t) => !t.member)) out.push({ seat: p.id, except: [m.id] });
    } else if (mine.some((t) => !t.member)) out.push({ seat: p.id });
  }
  return out;
}

const sameTo = (a: CardTo[], b: CardTo[]) => a.length === b.length && a.every((t) => b.some((x) => toKey(x) === toKey(t)));

/**
 * The host chose who a card goes to (`to`: players' ids, or recipients, in any order). The same as its default isn't a
 * change: the row follows the parts again (⇄ Swap or a new partner moves it).
 */
export function setRecipients(session: Seats, s: PartnerState, card: Pick<ClueCard, 'id' | 'to'>, to: (Id | CardTo)[]): void {
  const now = recipientsNow(
    session,
    s,
    to.map((t) => (typeof t === 'string' ? { seat: t } : t)),
  );
  if (sameTo(now, defaultRecipients(session, s, card.to))) return resetRecipients(s, card.id);
  (s.deal ??= {})[card.id] = now;
}

/**
 * The part a recipient plays now: the giver's or the guesser's, 'other' (neither of the two), or 'solo' (Solo's one
 * player, who has no part line). While one person on the picker's team describes, that person is the giver and the
 * rest of the team the guesser.
 */
export type CardPart = PartnerRole | 'other' | 'solo';
export function partOfTo(s: Parts & Pick<PartnerState, 'member'>, t: CardTo): CardPart {
  const r = partnerRoles(s);
  const m = describer(s);
  if (m && t.seat === s.pickerId) return t.member ? (t.member.id === m.id ? 'giver' : 'other') : 'guesser';
  if (r.solo) return t.seat === r.guesser ? 'solo' : 'other';
  const { givers, guessers } = partSides(s);
  return givers.includes(t.seat) ? 'giver' : guessers.includes(t.seat) ? 'guesser' : 'other';
}

/** A player's part word now, for their chip or a card's line ("describer"; Solo: ''), '' for anyone else. */
export function partWordOf(rules: PartnerRules, s: PartnerState, who: Id | CardTo): string {
  const part = partOfTo(s, typeof who === 'string' ? { seat: who } : who);
  return part === 'giver' || part === 'guesser' ? lowerWord(partWords(rules)[part]) : '';
}

/** A recipient's name: a player (a team), one person on a team, or "the rest of Red Team". */
export function toName(session: Seats, t: CardTo): string {
  const name = session.players.find((p) => p.id === t.seat)?.name ?? '?';
  return t.member ? t.member.name : t.except?.length ? `the rest of ${name}` : name;
}

/**
 * Who a card goes to now, in words: "Bob (describer)", "Cat, Dan", "nobody yet"; before the partner is known, its Goes
 * to ("the describer"). Names and parts only: never what's on the card.
 */
export function recipientsText(session: Seats, s: PartnerState, rules: PartnerRules, card: Pick<ClueCard, 'id' | 'to'>): string {
  if (!s.partnerId) return goesToLabel(rules, card.to, false);
  const to = cardRecipients(session, s, card);
  if (!to.length) return 'nobody yet';
  return to.map((t) => (partWordOf(rules, s, t) ? `${toName(session, t)} (${partWordOf(rules, s, t)})` : toName(session, t))).join(', ');
}

/** ↺: the card goes back to its default (its Goes to). */
export function resetRecipients(s: PartnerState, cardId: Id): void {
  if (!s.deal?.[cardId]) return;
  delete s.deal[cardId];
  if (!Object.keys(s.deal).length) delete s.deal;
}

/** What each part does, in the game's words: "describing" (the phones' "You're describing!") and "described". */
const DOING: Record<PartnerGame, { doing: string; did: string; guessed: string }> = {
  describe: { doing: 'describing', did: 'described', guessed: 'guessed' },
  draw: { doing: 'drawing', did: 'drew', guessed: 'guessed' },
  act: { doing: 'acting it out', did: 'acted it out', guessed: 'guessed' },
  help: { doing: 'helping', did: 'helped', guessed: 'answered' },
  split: { doing: 'sharing half A', did: 'had half A', guessed: 'had half B' },
  custom: { doing: 'giving the clues', did: 'gave the clues', guessed: 'answered' },
};

/**
 * Who plays which part, as one line: "Bob describes → Ann guesses" (`icons`: "🗣️ Bob describes → 🎯 Ann guesses";
 * `past`: "Bob described → Ann guessed"). Solo: "Ann · Solo!".
 */
export function partsLine(rules: PartnerRules, names: PartNames, { icons = false, past = false, buzz = false } = {}): string {
  if (names.solo) return `${names.guesser ?? '?'} · Solo!`;
  const g = PARTNER_GAMES[rules.game];
  // (The guessers buzz in: 🔔 and "buzzes to guess", for each for themselves too.)
  const [giverIcon, guesserIcon] = icons ? [`${g.icon} `, buzz ? '🔔 ' : '🎯 '] : ['', ''];
  const [does, guesses] = past
    ? [DOING[rules.game].did, DOING[rules.game].guessed]
    : [
        names.race === 'giver' ? raceVerb(g, 'giver', !!names.givers) : manyVerb(g.verb, !!names.givers),
        buzz ? buzzVerb(!!names.guessers, g) : names.race === 'guesser' ? raceVerb(g, 'guesser', !!names.guessers) : manyVerb(g.guessVerb, !!names.guessers),
      ];
  return `${giverIcon}${names.giver ?? '?'} ${does} → ${guesserIcon}${names.guesser ?? '?'} ${guesses}`;
}

/**
 * The parts' names (with sides, a list: `givers` / `guessers` say there are several, for the verb). `race`: the part the
 * others play each for themselves (PartnerRules.rivals).
 */
export type PartNames = { giver?: string; guesser?: string; solo?: boolean; givers?: boolean; guessers?: boolean; race?: PartnerRole };

/**
 * The verb of the part the others play each for themselves: "races to guess" ("race to guess" for a list of names), or
 * "describes, each for themselves".
 */
export function raceVerb(g: { verb: string; guessVerb: string }, part: PartnerRole, many: boolean): string {
  return part === 'guesser' ? `${many ? 'race' : 'races'} to ${manyVerb(g.guessVerb, true)}` : `${manyVerb(g.verb, many)}, each for themselves`;
}

/** The guessers' verb on a clue whose guessers buzz in: "buzzes to guess" ("buzz to guess" for several). */
export function buzzVerb(many: boolean, g: { guessVerb: string } = PARTNER_GAMES.describe): string {
  return `${many ? 'buzz' : 'buzzes'} to ${manyVerb(g.guessVerb, true)}`;
}

/**
 * A race, as one line (the phones' big line): "⚔ Ann vs everyone else: first right answer wins"; `past`: "⚔ Ann vs
 * everyone else: a race". `names`: sidesText's two halves.
 */
export function raceLine(names: { picker: string; partner: string }, { past = false } = {}): string {
  return `⚔ ${names.picker} vs ${names.partner}: ${past ? 'a race' : 'first right answer wins'}`;
}

/** A part's verb for several ("describes" → "describe", "guesses" → "guess", "has half A" → "have half A"). */
export function manyVerb(verb: string, many: boolean): string {
  if (!many) return verb;
  const [first, ...rest] = verb.split(' ');
  const plural =
    first === 'has' ? 'have' : first === 'is' ? 'are' : first.endsWith('sses') ? first.slice(0, -2) : first.endsWith('s') ? first.slice(0, -1) : first;
  return [plural, ...rest].join(' ');
}

/**
 * A part's word for several, as a heading ("Guesser" → "Guessers", "Answerer" → "Answerers"): only a word ending in a
 * small letter takes an s (y → ies, s or x → es); one that ends otherwise ("Half B") stays as it is. For a game's own
 * word only: a host's own word stays as they typed it (partHeading).
 */
export function manyWord(word: string, many: boolean): string {
  if (!many || !/[a-z]$/.test(word)) return word;
  if (/[^aeiou]y$/.test(word)) return word.slice(0, -1) + 'ies';
  return /(s|x|sh|ch)$/.test(word) ? word + 'es' : word + 's';
}

/**
 * A part's word as the ✍ box's heading: the game's own, for several its plural (manyWord); a host's own word as they
 * typed it, for one or several ("Guessers", "Everyone else", a word in another language: no rule can tell those apart).
 */
export function partHeading(rules: PartnerRules, part: PartnerRole, many: boolean): string {
  return manyWord(partWords(rules)[part], many && !rules.words?.[part]?.trim());
}

/**
 * The parts' names for partsLine: one each, or with sides everyone on each ("Bob, Cat & Dan"; the picker against
 * everyone: "everyone else"; each for themselves: "everyone", with `race`).
 */
export function partNames(session: Seats, s: PartnerState, solo = partnerRoles(s).solo): PartNames {
  const nameOf = (id?: Id) => (id ? session.players.find((p) => p.id === id)?.name : undefined);
  const { giver, guesser } = partnerRoles(s);
  if (!sidesOn(s) || solo) return { giver: nameOf(giver), guesser: nameOf(guesser), solo };
  const { givers, guessers } = partSides(s);
  // ("Everyone else" only while it is: nobody left out.)
  const rest = everyoneElse(s, session.players.length);
  // (Each for themselves: "everyone races to guess", as the others play against each other, not with the picker.)
  const race = rivalsOn(s) ? rivalPart(s) : undefined;
  const list = (ids: Id[]) => {
    const n = ids.flatMap((id) => nameOf(id) ?? []);
    return n.length > 1 && rest ? (race ? 'everyone' : 'everyone else') : n.length > 1 ? `${n.slice(0, -1).join(', ')} & ${n[n.length - 1]}` : n[0];
  };
  // ("Everyone else" takes the verb of one: "everyone else describes".)
  return {
    giver: list(givers),
    guesser: list(guessers),
    solo,
    givers: givers.length > 1 && !rest,
    guessers: guessers.length > 1 && !rest,
    ...(race ? { race } : {}),
  };
}

/** What the giver's phone says: "🗣️ You're describing!" (teams: "🗣️ Your team is describing!"). */
export function giverLine(rules: PartnerRules, team = false): string {
  return `${PARTNER_GAMES[rules.game].icon} ${team ? 'Your team is' : 'You’re'} ${DOING[rules.game].doing}!`;
}

// ---------- Judging (partner-clues spec §6.6, §9) ----------
// ✔ Got it and ✘ Missed score the two in one step (judgePartner in session.ts). Whether it's judged isn't stored: it's
// each of the two having a mark on the clue since the tile opened, so an Undo of the step opens it all again.

/** A player's mark on a clue (clueMarks): marked right or wrong, and the points it came to. */
type Mark = { right: boolean; delta: number };

/** Who plays it now, the giver first: the two parts (Solo: the picker alone). Nobody before the pair is known. */
export function partnerPlayers(s: Parts): { id: Id; role: PartnerRole | 'solo' }[] {
  if (!s.pickerId || !s.partnerId) return [];
  const r = partnerRoles(s);
  if (r.solo) return [{ id: s.pickerId, role: 'solo' }];
  // (With sides, everyone on each: the givers first.)
  const { givers, guessers } = partSides(s);
  return [...givers.map((id) => ({ id, role: 'giver' as const })), ...guessers.map((id) => ({ id, role: 'guesser' as const }))];
}

/**
 * What ✔ Got it (`got`) or ✘ Missed gives each of the two on a tile worth `value`: their part's share, in whole points,
 * with the parts as they're played now (after ⇄ Swap the partner may be the guesser). ☑ The partner never loses points
 * keeps the partner at 0 or more. Solo: the bigger of the two "got" shares, or the guesser's "missed" share. Anyone in
 * `marked` (already scored on this clue, by hand say) is left out. Each for themselves (rivalsOn): on ✔ only the others
 * in `winners` get their part's share, in full, and the rest of them 0; on ✘ each of them gets their missed share in
 * full (never split either way).
 */
export function partnerShares(
  value: number,
  rules: PartnerRules,
  s: Parts,
  got: boolean,
  marked: Record<Id, unknown> = {},
  winners: Id[] = [],
): { id: Id; role: PartnerRole | 'solo'; points: number }[] {
  const parts = tilePoints({ ...rules, giver: s.giver }, value, got);
  const solo = wholePoints((value * (got ? Math.max(rules.got.giver, rules.got.guesser) : rules.missed.guesser)) / 100) || 0;
  const players = partnerPlayers(s);
  if (raceOn(s) && players.length > 1) {
    // A race (partner-clues spec §25.9): the side of whoever got it gets the side's share (each, split, or the winner
    // alone), the other side theirs in full; nobody: everyone their missed share. ☑ The partner never loses points isn't
    // followed.
    const pts = (x: number) => wholePoints((value * x) / 100) || 0;
    const open = players.filter((p) => !marked[p.id]);
    if (!got) return open.map((p) => ({ ...p, points: pts(rules.missed.guesser) }));
    if (!winners.length) return [];
    const { picker, partner } = sideIds(s);
    const W = picker.includes(winners[0]) ? picker : partner;
    const win = pts(rules.got.guesser);
    const mine = (id: Id) =>
      rules.answererOnly ? (winners.includes(id) ? win : 0) : rules.sideScore === 'split' && W.length > 1 ? wholePoints(win / W.length) || 0 : win;
    return open.map((p) => ({ ...p, points: W.includes(p.id) ? mine(p.id) : pts(rules.got.giver) }));
  }
  if (rivalsOn(s) && players.length > 1) {
    const rivals = rivalIds(s);
    return players
      .filter((p) => !marked[p.id])
      .map((p) => ({ ...p, points: rivals.includes(p.id) && got && !winners.includes(p.id) ? 0 : parts[p.role as PartnerRole] }));
  }
  // A side of several splits its share when the clue says so (each gets it all, by default).
  const many = (role: PartnerRole) => players.filter((p) => p.role === role).length;
  const share = (role: PartnerRole) => (rules.sideScore === 'split' && many(role) > 1 ? wholePoints(parts[role] / many(role)) || 0 : parts[role]);
  // (Only whoever answered scores, the clue buzzing: the winner alone gets the guessers' share, in full; the rest of them 0.)
  const only = got && guessOn(s) && !!rules.answererOnly && winners.length > 0;
  const guessing = only ? partSides(s).guessers : [];
  return players
    .filter((p) => !marked[p.id])
    .map((p) => ({
      ...p,
      points: p.role === 'solo' ? solo : only && guessing.includes(p.id) ? (winners.includes(p.id) ? parts[p.role as PartnerRole] : 0) : share(p.role),
    }));
}

/**
 * How the two stand on the clue, from their marks since it opened (by hand, or ✔ Got it / ✘ Missed): judged once each of
 * them has one; got when the guesser's is ✔ (Solo: the picker's).
 */
export function partnerVerdict(s: Parts, marks: Record<Id, Mark>): { judged: boolean; got: boolean } {
  const players = partnerPlayers(s);
  // (A side of guessers got it when any of them is marked right.)
  // (A race: both sides guess, so anyone marked right got it.)
  const guessers = raceOn(s) ? players : players.filter((p) => p.role !== 'giver');
  return { judged: players.length > 0 && players.every((p) => !!marks[p.id]), got: guessers.some((p) => !!marks[p.id]?.right) };
}

/**
 * What partnerShares works on while the tile's value is hidden in one window: only the shares' signs are said then
 * (signed), by the rules' percentages, so a tile worth 0 reads as any other.
 */
export const HIDDEN_WORTH = 10_000;

/** "+$400", "−$200", "$0". `hidden` (shares of HIDDEN_WORTH): "+?", "−?", "$0". */
export const signed = (n: number, sym: string, hidden = false) => (hidden && n ? (n > 0 ? '+?' : '−?') : `${n > 0 ? '+' : ''}${formatPoints(n, sym)}`);

/**
 * What ✔ Got it or ✘ Missed gives, by its button: "Bob +$400 · Ann +$200" (a 0 left out; none at all: "no points").
 * `hidden`: "Bob +? · Ann +?" (see signed).
 */
export function sharesText(shares: { id: Id; points: number }[], name: (id: Id) => string, sym: string, hidden = false): string {
  return (
    shares
      .filter((x) => x.points)
      .map((x) => `${name(x.id)} ${signed(x.points, sym, hidden)}`)
      .join(' · ') || 'no points'
  );
}

/** The two's marks, the giver first: "Bob ✔ +$400 · Ann ✔ +$200", "Ann ✘ −$200 · Bob ✘ 0". */
export function marksText(s: Parts, marks: Record<Id, Mark>, name: (id: Id) => string, sym: string): string {
  return partnerPlayers(s)
    .flatMap(({ id }) => {
      const m = marks[id];
      return m ? [`${name(id)} ${m.right ? '✔' : '✘'} ${m.delta ? signed(m.delta, sym) : '0'}`] : [];
    })
    .join(' · ');
}

/** Each for themselves: the others marked right on it (who got it), in the players' order. */
export function rivalWinners(s: Parts, marks: Record<Id, Mark>): Id[] {
  return rivalIds(s).filter((id) => marks[id]?.right);
}

/**
 * The phones' line once it's judged: "✔ Got it! Bob +$400 · Ann +$200", "✘ Missed: Ann −$200" (no points: just that).
 * Each for themselves, whoever got it first: "✔ Bob got it! Bob +$400 · Ann +$200" (the others giving: "✔ Got it!").
 */
export function resultLine(s: Parts, marks: Record<Id, Mark>, name: (id: Id) => string, sym: string): string {
  const got = partnerVerdict(s, marks).got;
  const won = got ? rivalWinners(s, marks) : [];
  const ids = partnerPlayers(s).map((p) => p.id);
  const pts = [...won, ...ids.filter((id) => !won.includes(id))]
    .flatMap((id) => (marks[id]?.delta ? [`${name(id)} ${signed(marks[id].delta, sym)}`] : []))
    .join(' · ');
  if (!got) return `✘ Missed${pts ? `: ${pts}` : ''}`;
  const who = won.length && rivalPart(s) === 'guesser' ? `${won.map(name).join(' & ')} got it!` : 'Got it!';
  return `✔ ${who}${pts ? ` ${pts}` : ''}`;
}

/**
 * The score log's words after the tile's name: "partner clue: Bob described, Ann guessed" (Solo: "Ann played it alone").
 * `first`: each for themselves, the part whoever got it played first ("Ann described, Bob guessed it first").
 */
export function partnerReason(rules: PartnerRules, names: { giver?: string; guesser?: string; solo?: boolean }, first?: PartnerRole): string {
  if (names.solo) return `partner clue: ${names.guesser ?? '?'} played it alone`;
  const d = DOING[rules.game];
  const won = (role: PartnerRole) => (first !== role ? '' : role === 'guesser' && d.guessed === 'guessed' ? ' it first' : ' first');
  return `partner clue: ${names.giver ?? '?'} ${d.did}${won('giver')}, ${names.guesser ?? '?'} ${d.guessed}${won('guesser')}`;
}

const ITEM_WORDS: Record<CardItem['kind'], [string, string]> = {
  picture: ['picture', 'pictures'],
  gif: ['GIF', 'GIFs'],
  video: ['video', 'videos'],
  sound: ['sound', 'sounds'],
  embed: ['online video', 'online videos'],
};

/** What one item of this kind is called: "picture", "GIF", "online video"… */
export function itemWord(kind: CardItem['kind']): string {
  return ITEM_WORDS[kind][0];
}

/** Items counted by kind, never named: "1 picture", "2 pictures and 1 video", "1 picture, 1 GIF and 1 sound". */
export function countItems(kinds: CardItem['kind'][]): string {
  const out = (Object.keys(ITEM_WORDS) as CardItem['kind'][]).flatMap((kind) => {
    const n = kinds.filter((k) => k === kind).length;
    return n ? [`${n} ${ITEM_WORDS[kind][n === 1 ? 0 : 1]}`] : [];
  });
  return out.length > 1 ? `${out.slice(0, -1).join(', ')} and ${out[out.length - 1]}` : (out[0] ?? '');
}

/**
 * What's on a card, counted, never said: "1 line of words, 1 picture" (or "nothing on it"). The partner panel shows it,
 * and in one window that panel is on stream: never the words, never an item's name (a file name is often the answer).
 */
export function cardSummary(game: Pick<Game, 'media'>, slide: Slide): string {
  const lines = cardWords(slide)
    .split('\n')
    .filter((l) => l.trim()).length;
  const items = cardItems(game, slide);
  const out = lines ? [`${lines} line${lines === 1 ? '' : 's'} of words`] : [];
  for (const kind of Object.keys(ITEM_WORDS) as CardItem['kind'][]) {
    const n = items.filter((i) => i.kind === kind).length;
    if (n) out.push(`${n} ${ITEM_WORDS[kind][n === 1 ? 0 : 1]}`);
  }
  return out.join(', ') || 'nothing on it';
}

/** Names as one says who something is for: "Bob", "Bob and Cat", "Ann, Bob and Cat". */
const forNames = (names: string[]) => (names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : (names[0] ?? ''));

/**
 * 📋 Copy words: "🤫 For Bob only (Movies $400, card 1): Shrek", with the card's links after its words, to paste to them
 * in a DM (by its place, never its name: this goes to the player). Never shown on screen.
 */
export function cardCopyText(game: Pick<Game, 'media'>, card: Slide, n: number, where: string, names: string[]): string {
  return copyWordsText(game, card, `${where}, card ${n}`, names);
}

/** 📋 Copy words for any card: "🤫 For Bob only (Card 3): …" (`what` in the brackets), with its links after its words. */
export function copyWordsText(game: Pick<Game, 'media'>, card: Slide, what: string, names: string[]): string {
  const body = [cardWords(card), ...cardLinks(game, card)].filter(Boolean).join('\n');
  return `🤫 For ${forNames(names) || 'you'} only (${what}): ${body}`;
}

// ---------- Sending the cards to phones (partner-clues spec §6.5, §14.4) ----------
// Each send is one card on the wire, with its own id (cardId), so the room's late rule counts from it: a phone that
// took the seat or joined the team after it went out doesn't get it. The sends live in Session.cards (SentCard.partner:
// the clue's id, label '', until the tile closes), with the other cards out; only these functions add, change or take
// back a partner clue's, and only the host's presses call them.

/** A send's id on the wire: `pc:<clue>:<card>:<when>`. */
export const cardId = (clue: Id, send: Pick<CardSend, 'card' | 'at'>): string => `pc:${clue}:${send.card}:${send.at}`;

/** Object keys in order, so the same content always reads the same. */
function stable(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(stable).join(',')}]`;
  if (v && typeof v === 'object')
    return `{${Object.keys(v)
      .sort()
      .filter((k) => (v as Record<string, unknown>)[k] !== undefined)
      .map((k) => `${JSON.stringify(k)}:${stable((v as Record<string, unknown>)[k])}`)
      .join(',')}}`;
  return JSON.stringify(v) ?? 'null';
}

/**
 * A short hash of what a phone gets from a card (partner-clues spec §15.4): its words, its items (which file or link,
 * where it starts and ends) in their order, and its line. Where things sit or how they look doesn't count. (Not its
 * name: renaming a card that's out leaves it on the phones.)
 */
export function cardHash(card: Pick<ClueCard, 'elements' | 'hint'>): string {
  const parts = [...card.elements]
    .sort((a, b) => a.y - b.y || a.x - b.x)
    .flatMap((e) => {
      if (e.kind === 'text') return e.text.trim() ? [['t', e.text.trim()]] : [];
      if (e.kind === 'image') return [['i', e.editedMedia ?? e.media, e.name ?? '']];
      if (e.kind === 'video' || e.kind === 'audio') return [[e.kind, e.media, e.startAt, e.endAt, e.name ?? '']];
      if (e.kind === 'embed') return [['e', e.embedKind, e.url, e.startAt, e.endAt, e.name ?? '']];
      return [];
    });
  const text = stable([parts, card.hint ?? '']);
  // FNV-1a, 32 bits.
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193) >>> 0;
  return h.toString(36);
}

/** What the sends need of the session: its players, and the cards out (Session.cards, where the sends are kept). */
type Sends = Pick<Session, 'players' | 'cards' | 'lastCard'>;

/** A card's sends now (this partner clue's entries for it in Session.cards), in the order they're kept. */
export const cardSends = (session: Pick<Session, 'cards'>, s: Pick<PartnerState, 'clue'>, card: Id): SentCard[] =>
  (session.cards ?? []).filter((x) => x.partner === s.clue && 'card' in x.content && x.content.card === card);

/** Every seat a card was sent to (and not taken back), in the order of the players. */
export function sentSeats(session: Pick<Session, 'players' | 'cards'>, s: Pick<PartnerState, 'clue'>, card: Id): Id[] {
  const seats = new Set(cardSends(session, s, card).flatMap((x) => x.to.map((t) => t.seat)));
  return session.players.map((p) => p.id).filter((id) => seats.has(id));
}

/** Everyone a card was sent to (and not taken back), as they were sent to (one person on a team, say), each once. */
export function sentTo(session: Pick<Session, 'players' | 'cards'>, s: Pick<PartnerState, 'clue'>, card: Id): CardTo[] {
  const all = cardSends(session, s, card).flatMap((x) => x.to);
  const out: CardTo[] = [];
  for (const p of session.players) for (const t of all) if (t.seat === p.id && !out.some((x) => toKey(x) === toKey(t))) out.push(t);
  return out;
}

/**
 * Who a card was sent to (and not taken back), in words, each with the part they played as it went (`part`): "Bob
 * (describer)", "Cat", "the rest of Red Team (guesser)". Names and parts only: never what's on the card.
 */
export function sentWords(session: Pick<Session, 'players' | 'cards'>, s: PartnerState, rules: PartnerRules, card: Id): string {
  const to = sentTo(session, s, card);
  if (!to.length) return 'nobody';
  return to
    .map((t) => {
      const part = t.part ?? partOfTo(s, t);
      return part === 'giver' || part === 'guesser' ? `${toName(session, t)} (${lowerWord(partWords(rules)[part])})` : toName(session, t);
    })
    .join(', ');
}

/**
 * A new send's recipients, each with the part they play as it goes (`part`): a send to more than one part goes to the
 * phones as one card per part, and which card each phone has stays as it was sent (partnerCards).
 */
const sendTo = (s: PartnerState, to: CardTo[]): CardTo[] =>
  to.map((t) => ({
    seat: t.seat,
    ...(t.member ? { member: { ...t.member } } : {}),
    ...(t.except?.length ? { except: [...t.except] } : {}),
    part: partOfTo(s, t),
  }));

/** The new send's time: `now`, after any earlier send of the card (each send of it has its own id). */
function sendAt(session: Pick<Session, 'cards'>, s: Pick<PartnerState, 'clue'>, card: Id, now: number): number {
  return Math.max(now, ...cardSends(session, s, card).map((x) => x.at + 1));
}

/** A send as Session.cards keeps it: the clue's card, until its tile closes, no "Card N" (Out now lists it by its name). */
const newSend = (s: PartnerState, card: ClueCard, to: CardTo[], at: number): SentCard => ({
  id: newId(),
  at,
  label: '',
  to: sendTo(s, to),
  content: { clue: s.clue, card: card.id },
  hash: cardHash(card),
  until: 'tile',
  tile: s.clue,
  partner: s.clue,
});

/** Whether an entry of Session.cards is one of this clue's sends of `card`. */
const isSendOf = (x: SentCard, s: Pick<PartnerState, 'clue'>, card: Id): boolean => x.partner === s.clue && 'card' in x.content && x.content.card === card;

/** Session.cards as it is after a change (a new list, never a push: `session` may be the app's live state). */
function putCards(session: Pick<Session, 'cards' | 'lastCard'>, cards: SentCard[]): void {
  if (cards.length) session.cards = cards;
  else {
    // (No card out any more: the list goes, and the numbering starts again, as sentcards.ts tidy does.)
    delete session.cards;
    delete session.lastCard;
  }
}

/**
 * 📤 Send, 📤 Send and start: each card not sent yet goes to its recipients now (cardRecipients), as one send. A card
 * with nobody to go to stays where it is. Returns the cards sent.
 */
export function sendCards(session: Sends, s: PartnerState, cards: ClueCard[], now = Date.now()): ClueCard[] {
  const out: ClueCard[] = [];
  for (const card of cards) {
    if (cardSends(session, s, card.id).length) continue;
    const to = cardRecipients(session, s, card);
    if (!to.length) continue;
    putCards(session, [...(session.cards ?? []), newSend(s, card, to, sendAt(session, s, card.id, now))]);
    out.push(card);
  }
  return out;
}

/** ↩ Take back: the card goes from every phone it was sent to (all its sends). */
export function takeBack(session: Sends, s: Pick<PartnerState, 'clue'>, card: Id): void {
  if (!session.cards?.some((x) => isSendOf(x, s, card))) return;
  putCards(
    session,
    session.cards.filter((x) => !isSendOf(x, s, card)),
  );
}

/**
 * ↻ Send again: the card goes again, under a new id, to everyone it's out to now (a phone late for the old one gets
 * it), with what's on it now. Returns whether it went.
 */
export function sendAgain(session: Sends, s: PartnerState, card: ClueCard, now = Date.now()): boolean {
  const to = sentTo(session, s, card.id);
  if (!to.length) return false;
  const at = sendAt(session, s, card.id, now);
  takeBack(session, s, card.id);
  putCards(session, [...(session.cards ?? []), newSend(s, card, to, at)]);
  return true;
}

/**
 * 📤 Send changes: the card goes to whoever was added (under a new id) and is taken back from whoever was taken off
 * (dropped from its earlier sends, which keep their ids: a recipient is only ever dropped from an old id, never added).
 */
export function sendChanges(session: Sends, s: PartnerState, card: ClueCard, now = Date.now()): void {
  const want = cardRecipients(session, s, card);
  const wanted = (t: CardTo) => want.some((x) => toKey(x) === toKey(t));
  const had = sentTo(session, s, card.id);
  const at = sendAt(session, s, card.id, now);
  if (session.cards)
    putCards(
      session,
      session.cards.flatMap((x) => (!isSendOf(x, s, card.id) ? [x] : x.to.some(wanted) ? [{ ...x, to: x.to.filter(wanted) }] : [])),
    );
  const added = want.filter((t) => !had.some((x) => toKey(x) === toKey(t)));
  if (added.length) putCards(session, [...(session.cards ?? []), newSend(s, card, added, at)]);
}

/**
 * How a card's row stands: not sent; sent; sent but its chips now say other players ('changed': 📤 Send changes); or
 * edited in the editor since (Resume with my edits: it's off the phones until ↻ Send again).
 */
export function sendState(session: Pick<Session, 'players' | 'cards'>, s: PartnerState, card: ClueCard): 'unsent' | 'sent' | 'changed' | 'edited' {
  const sends = cardSends(session, s, card.id);
  if (!sends.length) return 'unsent';
  if (sends.some((x) => x.hash !== cardHash(card))) return 'edited';
  return sameTo(sentTo(session, s, card.id), cardRecipients(session, s, card)) ? 'sent' : 'changed';
}

/** ⇡ Get it ready: the card's files go up now, for no phone yet (only this press adds to `ready`). */
export function markReady(s: PartnerState, cards: Id[]): void {
  const ready = new Set([...(s.ready ?? []), ...cards]);
  if (ready.size) s.ready = [...ready];
}

/** 📋 Copy words (or picture) pressed for a card: noted with who it was for, to paste to them by hand. */
export function markCopied(s: PartnerState, card: Id, to: Id[]): void {
  s.copied = [...(s.copied ?? []).filter((x) => x.card !== card), { card, to: [...new Set(to)] }];
}

/** The card was 📋 copied for each of these players (given to someone else since: it's to copy again). */
export function wasCopied(s: Pick<PartnerState, 'copied'>, card: Id, to: Id[]): boolean {
  const c = s.copied?.find((x) => x.card === card);
  return !!c && to.every((id) => c.to.includes(id));
}

/**
 * A player taken out: they're dropped from every send of this partner clue (one sent only to them is taken back), for
 * good. The other cards out keep their place on them (sentcards.ts cardsOut).
 */
export function dropFromSends(session: Sends, s: Pick<PartnerState, 'clue'>, seat: Id): void {
  if (!session.cards?.some((x) => x.partner === s.clue && x.to.some((t) => t.seat === seat))) return;
  putCards(
    session,
    session.cards.flatMap((x) =>
      x.partner !== s.clue || !x.to.some((t) => t.seat === seat) ? [x] : x.to.length > 1 ? [{ ...x, to: x.to.filter((t) => t.seat !== seat) }] : [],
    ),
  );
}

/** An older save's partner clue in progress: its sends were kept on it (`sent`), before they moved to Session.cards. */
export type LegacyPartner = PartnerState & { sent?: CardSend[] };

/** An older save's sends as Session.cards keeps them (each its `at`, `hash` and recipients, parts and all). */
const movedSends = (p: LegacyPartner): SentCard[] =>
  (Array.isArray(p.sent) ? p.sent : [])
    .filter(
      (x) =>
        typeof x === 'object' &&
        !!x &&
        typeof x.card === 'string' &&
        Array.isArray(x.to) &&
        x.to.length > 0 &&
        Number.isFinite(x.at) &&
        typeof x.hash === 'string',
    )
    .map((x) => ({
      id: newId(),
      at: x.at,
      label: '',
      to: x.to,
      content: { clue: p.clue, card: x.card },
      hash: x.hash,
      until: 'tile',
      tile: p.clue,
      partner: p.clue,
    }));

/**
 * An older save (or its steps) with a partner clue's sends on its partner state (`sent`): they move to the cards out
 * (Session.cards), and a closed clue's in the step log to that step's own (OpenClue.cards, which Undo puts back), as
 * they went: the same `at`, so the same ids on the wire. Nothing to move once they're there.
 */
export function partnerSendsToCards(session: Session): void {
  const p = session.partner as LegacyPartner | null | undefined;
  if (p && typeof p === 'object' && 'sent' in p) {
    const moved = typeof p.clue === 'string' ? movedSends(p) : [];
    delete p.sent;
    if (moved.length) session.cards = [...(Array.isArray(session.cards) ? session.cards : []), ...moved];
  }
  for (const e of [...(session.actionLog ?? []), ...(session.actionRedo ?? [])])
    for (const c of [e?.closed, e?.opened]) {
      const q = c?.partner as LegacyPartner | null | undefined;
      if (!c || !q || typeof q !== 'object' || !('sent' in q)) continue;
      const moved = typeof q.clue === 'string' ? movedSends(q) : [];
      delete q.sent;
      if (moved.length) c.cards = [...(c.cards ?? []), ...moved];
    }
}

/** The line on a card sent to anyone but the two (everyone else describing too, a hint for the audience…). */
const OTHER_HINT = 'A card from the host: don’t show it to {guesser}';

/** The game's line for a card on its part's phone, {giver} and {guesser} its players' names. */
const HINTS: Record<PartnerGame, Partial<Record<PartnerRole, string>>> = {
  describe: { giver: 'Describe it to {guesser}: don’t say what’s on it!' },
  draw: { giver: 'Draw it for {guesser}: no words or letters!' },
  act: { giver: 'Act it out for {guesser}: no talking!' },
  help: { giver: 'Help {guesser} with this: don’t just read it out!' },
  split: { giver: 'Your half: share it with {guesser} and work it out together!', guesser: 'Your half: share it with {giver} and work it out together!' },
  custom: {},
};

/**
 * The lines above a card on a phone: its part ("Describer") when everyone it goes to plays that part, and its line,
 * {giver} and {guesser} filled in with names: the card's own (for the part it's set to go to, or for everyone when
 * it's set to both or the others), else the game's for that part, or "A card from the host: don't show it to Ann" for
 * anyone but the two. Never what's on it. (partnerCards sends one card per part, so each gets its own.)
 */
export function cardLines(
  rules: PartnerRules,
  s: Parts & Pick<PartnerState, 'member'>,
  card: Pick<ClueCard, 'hint'> & Partial<Pick<ClueCard, 'to'>>,
  to: (Id | CardTo)[],
  name: (id: Id) => string,
): { role?: string; hint?: string } {
  const r = partnerRoles(s);
  const m = describer(s);
  const parts = new Set(to.map((t) => partOfTo(s, typeof t === 'string' ? { seat: t } : t)));
  const part = parts.size === 1 ? [...parts][0] : '';
  const role = part === 'giver' || part === 'guesser' ? part : '';
  // (One describing to their own team: the giver is that person, and the guesser is "your team" to them.)
  // (Sides: everyone playing that part, "Ann & Bob"; four or more, "your side" or "the other side"; each for
  // themselves, "everyone".)
  const ids = (k: PartnerRole) => (k === 'giver' ? partSides(s).givers : partSides(s).guessers);
  const sideWho = (k: PartnerRole) => {
    const list = ids(k).map(name);
    // (Each for themselves: the others aren't a side, so never "your side".)
    if (list.length > 3 && rivalsOn(s) && k === rivalPart(s)) return part === k ? 'all the others' : 'everyone';
    if (list.length > 3) return part === k ? 'your side' : 'the other side';
    return list.length > 1 ? `${list.slice(0, -1).join(', ')} & ${list[list.length - 1]}` : list[0];
  };
  const who = (k: PartnerRole) =>
    m && s.pickerId
      ? k === 'giver'
        ? m.name
        : part === 'giver'
          ? 'your team'
          : name(s.pickerId)
      : r.solo || !ids(k).length
        ? r[k]
          ? name(r[k]!)
          : 'your partner'
        : sideWho(k);
  const fill = (t: string) => t.replace(/\{(giver|guesser)\}/g, (_, k: PartnerRole) => who(k));
  const own = card.hint?.trim();
  const ownFits = !!own && (card.to !== 'giver' && card.to !== 'guesser' ? true : part === card.to || part === 'solo' || !part);
  const hint = ownFits ? fill(own!) : role ? fill(HINTS[rules.game][role] ?? '') : part === 'other' ? fill(OTHER_HINT) : '';
  return { ...(role ? { role: partWords(rules)[role] } : {}), ...(hint ? { hint } : {}) };
}

/**
 * The card files to put in the buzzer room now, by media id (partner-clues spec §13.5, §15.2): those of the cards the
 * host sent (and didn't edit since) that the room doesn't hold (`held`: its ids for what it holds now), and those of the
 * cards got ready (⇡) that were never put in this room (`put`: every file put there, Session.remote.files). Never a
 * card's that wasn't sent or got ready, so a reload only finishes what a press started. `can`: what the buzzer server
 * takes (phoneCan). `failed`: not tried again.
 */
export function filesWanted(
  game: Pick<Game, 'media'>,
  clue: Pick<Clue, 'cards'>,
  session: Pick<Session, 'cards'>,
  s: Pick<PartnerState, 'clue' | 'ready'>,
  held: Record<Id, string>,
  put: Record<Id, string>,
  can: Pick<PhoneCan, 'fileBytes' | 'stored' | 'gifs'>,
  failed: Record<Id, LeftOut> = {},
): Id[] {
  const out = new Set<Id>();
  for (const card of cardSlides(clue)) {
    const sends = cardSends(session, s, card.id);
    const sent = sends.length > 0 && sends.every((x) => x.hash === cardHash(card));
    if (sent) for (const id of filesToSend(phoneCard(game, card, { ...can, files: held, failed }))) out.add(id);
    else if (s.ready?.includes(card.id)) for (const id of filesToSend(phoneCard(game, card, { ...can, files: put, failed }))) out.add(id);
  }
  return [...out];
}
