// Pre-game checklist for the editor (spec §5.2 validation panel).
import { canPlay, formatBytes, mediaUrls } from './media.svelte';
import { madeUpCategoryName } from './ops';
import { article, linkLifetime } from './links';
import { normalizeColor } from './colors';
import {
  boardRounds,
  cardSlides,
  categoryLabel,
  clueCardName,
  clueCardWords,
  clueValue,
  dailyDoublesPlaced,
  formatPoints,
  isBoard,
  isBoardGame,
  isFinal,
  isRpg,
  isSlides,
  isWagerTile,
  MAX_CARDS,
  PARTNER_GAMES,
  partnerTilesPlaced,
  playableClues,
  playsNoAnswer,
  questionOf,
  questionSlides,
  roundName,
  savedCardName,
  takesTyped,
  type Action,
  type BoardRound,
  type Choice,
  type Clue,
  type ClueCard,
  type FinalRound,
  type Game,
  type Id,
  type MediaRef,
  type QuestionPlace,
  type Round,
  ROUND_RULES,
  type RoundRules,
  type ScoreAction,
  type Slide,
} from './model';
import { lowerWord, partnerRules, partnerSpot, partWords, stealOn } from './partner';
import { ANY_SERVER, cardItems, cardWords, phoneCard, sendsOf } from './phonecard';
import { CARD_TEXT_MAX, CHOICE_MAX, cleanName, DEFAULT_FILE_LIMITS } from './buzzproto';
import { rightChoice, usableChoices } from './choices';
import { neverShown, rpgProblems, worldById } from './rpg';
import { boardGameProblems } from './boardgame';
import { placeButtons } from './boardlists';
import { buttonLists, mediaPath, mediaUsage, onlineCount, slideHasContent, slideMediaIds, type QuestionAction } from './usage';
import { parseDice, toolChosen } from './tools';
import { placeAt, type Place, type RoundPart } from './historylabel';
import { categoryTooLong } from './boardfit';
import { playerFields, statsProblems, tokenCheckWords } from './toolset';
import { STAGE_VIEWER, statSeenBy } from './visibility';
import { actionProblem, allActions, objectsWhere } from './refs';
import { scoreEffect } from './actions';
import { prizeProblem } from './prizes';
import { dealSetupProblems, partName } from './deals';
import type { Verdict } from './shrink/playable';
import { aOrAn, fixBoxName } from './shrink/words';

export interface Problem {
  text: string;
  /**
   * Where to fix it: an editor tab ('tiebreaker' | 'media' | 'sounds' | 'tools' | 'cards' | 'stats' | round index), or
   * 'play' (the pre-game screen).
   */
  tab: 'play' | 'tiebreaker' | 'media' | 'sounds' | 'tools' | 'cards' | 'stats' | number;
  level: 'warn' | 'info';
  /**
   * A new game's own line (no title, players or rounds yet): the first screen says what to do, so the editor's
   * checklist leaves these out until the game has a round.
   */
  starter?: boolean;
  /** Where in the round it is (the screen, the space…), for the checklist to go to. */
  place?: Place;
  /** What it means in a player-only file, which can't add or swap files (none: the same text). */
  player?: string;
  /** 🗜: the file to make a smaller copy of for phones (the editor's checklist line gets a button for it). */
  shrink?: Id;
  /** 🔄: the files to convert, so they play here (or ↻: so phones can open them); the editor's line gets a button. */
  convert?: Id[];
  /** ⧉: an empty 🤫 card (its place) on a tile, a Final or the tiebreaker with an answer: the editor's line gets ⧉ Same as the answer. */
  sameAsAnswer?: boolean;
  /**
   * Its words where viewers read them (▶ Play in one window), when they name a place the game keeps from them: a tile
   * (it may be a Daily Double or a partner clue), a secret board-game space, a secret RPG object, a 🔒 token; or when they
   * say the name of a Question's 🤫 card, which may be its answer (`player`: as `player`).
   */
  quiet?: { text: string; player?: string };
  /**
   * Without phone buzzers the host copies these to the players by hand: 🤝 partner clues' cards, or 🎭 deals' parts
   * (▶ Play's ✅ Before you start lists them as one note, with 📱 Use phone buzzers and 🤝 Make them normal clues).
   */
  byHand?: 'partner' | 'deals';
}

/**
 * Whether a place's name says what viewers mustn't know yet: a question's 🤫 card wherever it's asked (its name may be
 * the answer; a tile with one is a partner clue, a Daily Double's), a tile whose value is hidden in play (it's named by
 * it), a secret board-game space, a secret RPG object, a 🔒 token. A line naming it gets other words for them (Problem.quiet).
 */
function namesSecret(game: Game, place: Place | null | undefined): boolean {
  if (place?.ask?.side === 'card') return true;
  if (place?.tab === 'tiebreaker') return !!place.card;
  if (place?.tab === 'stats') return !!game.statFields?.some((f) => f.id === place.stat && !statSeenBy(f, STAGE_VIEWER));
  if (place?.tab === 'world') {
    const el = place.element ? game.worlds?.flatMap(objectsWhere).find((o) => o.el.id === place.element)?.el : undefined;
    return !!el?.secret && !neverShown(el);
  }
  if (place?.tab !== 'round') return false;
  const part = place.part;
  const hides = (id: string) => boardRounds(game).some((r) => r.categories.some((c) => c.clues.some((cl) => cl.id === id && cl.hideValue)));
  if (part?.kind === 'clue') return part.side === 'card' || hides(part.clue);
  if (part?.kind === 'final') return part.side === 'card';
  const round = game.rounds.find((r) => r.id === place.round);
  return part?.kind === 'space' && isBoardGame(round) && !!round.spaces.find((x) => x.id === part.space)?.secret;
}

/**
 * Lines that start with a secret place's name (`said`), with their words for viewers (Problem.quiet), `as` in its
 * place. Words for viewers that a line has already are kept, with `as` in them too. (Fix › still goes to it.)
 */
export function hushed(list: Problem[], said: string, as: string): Problem[] {
  const swap = (t: string) => (t.startsWith(said) ? as + t.slice(said.length) : t);
  return list.map((p) =>
    p.text.startsWith(said) ? { ...p, quiet: { text: swap(p.quiet?.text ?? p.text), ...(p.player ? { player: swap(p.quiet?.player ?? p.player) } : {}) } } : p,
  );
}

/**
 * What a game uses phones for (▶ Play's 📱 Phone buzzers card says it while they're off): 🤝 partner clues with cards
 * (how many), the 🤫 cards of every other question (tiles', Finals', the tiebreaker's, ❓ Ask a question buttons'), the
 * ones made before the show and the ones 🤫 Send a card buttons send, 🎭 deals, and ✍ multiple choice wherever a question
 * is asked.
 */
export function phoneUses(game: Game): { partner: number; cards: boolean; deals: boolean; choices: boolean } {
  const clues = boardRounds(game).flatMap((r) => playableClues(r));
  const buttons = buttonLists(game).map((l) => l.actions);
  // (The tiebreaker's question and the buttons': one shape, as they use the same parts the same way.)
  const asked = [...(game.tiebreaker ? [game.tiebreaker] : []), ...asksIn(...buttons)];
  return {
    partner: clues.filter((c) => c.type === 'partner' && cardSlides(c).length).length,
    cards:
      clues.some((c) => c.type !== 'partner' && cardSlides(c).length) ||
      game.rounds.some((r) => isFinal(r) && cardSlides(r).length) ||
      asked.some((q) => cardSlides(q).length) ||
      !!game.cards?.length ||
      buttons.some((list) => list?.some((a) => a.do === 'card')),
    deals: !!game.deals?.length,
    choices:
      clues.some((c) => takesTyped(c) && usableChoices(c.choices).length) ||
      game.rounds.some((r) => isFinal(r) && !r.phoneAnswersOff && usableChoices(r.choices).length) ||
      asked.some((q) => q.everyone && usableChoices(q.choices).length),
  };
}

/**
 * The line that says it, with what the host does without phones ("This game uses phones for 🤝 partner cards (3 clues)
 * and ✍ multiple choice. Without phone buzzers you copy the cards to the players yourself, and they say the letter.");
 * nothing when it uses none.
 */
export function phoneUsesLine(u: ReturnType<typeof phoneUses>): string {
  const what = [
    u.partner ? `🤝 partner cards (${plural(u.partner, 'clue')})` : '',
    u.cards ? '🤫 secret cards' : '',
    u.deals ? '🎭 deals' : '',
    u.choices ? '✍ multiple choice' : '',
  ].filter(Boolean);
  if (!what.length) return '';
  const copy = [u.partner || u.cards ? 'the cards' : '', u.deals ? 'the parts' : ''].filter(Boolean).join(' and ');
  const without = copy
    ? `you copy ${copy} to the players yourself${u.choices ? ', and they say the letter' : ''}`
    : 'the choices show on stream and players say the letter';
  const list = what.length > 1 ? `${what.slice(0, -1).join(', ')} and ${what.at(-1)}` : what[0];
  return `This game uses phones for ${list}. Without phone buzzers ${without}.`;
}

/**
 * What the host would copy to the players by hand without phone buzzers: how many 🤝 partner clues the game has, and
 * whether it has 🎭 deals (their lines in the checklist are Problem.byHand).
 */
export function byHand(game: Game): { partner: number; deals: boolean } {
  return {
    partner: boardRounds(game).reduce((n, r) => n + playableClues(r).filter((c) => c.type === 'partner').length, 0),
    deals: !!game.deals?.length,
  };
}

/** "1 clue", "3 clues" ("category" → "categories"). */
/** A category still under the made-up name it started with ("Category 5", "New category"), drawn as text. */
export const defaultNamed = (c: { title: string; image?: unknown }): boolean => !c.image && madeUpCategoryName(c.title);

function plural(n: number, word: string): string {
  return `${n} ${n === 1 ? word : word.endsWith('y') ? `${word.slice(0, -1)}ies` : `${word}s`}`;
}

/** A kind of tile a board's box asks a number of (⭐ Daily Doubles, 🤝 Partner clues), for how many it has and can have. */
interface CountedKind {
  /** What the box asks for. */
  asked(round: BoardRound): number;
  /** How many are on it, on tiles that play. */
  placed(round: BoardRound): number;
  /** How many more a category has room for. */
  room(clues: readonly Clue[]): number;
}

/**
 * One a category, on a standard tile (not a 💰 wager tile nor a 📽️ Just slides tile), in a category without one yet. (Left
 * out, the box asks for 1.)
 */
const DAILY_DOUBLES: CountedKind = {
  asked: (round) => round.dailyDoubleCount ?? 1,
  placed: dailyDoublesPlaced,
  // (A ✍ tile counts as room, though placing one skips it: session.ts DAILY_DOUBLE.)
  room: (clues) =>
    !clues.some((cl) => cl.type === 'dailyDouble' && !cl.empty) &&
    clues.some((cl) => !cl.empty && cl.type === 'standard' && !isWagerTile(cl) && !playsNoAnswer(cl))
      ? 1
      : 0,
};

/** One on each tile with a written question and answer. (Left out, the box asks for none.) */
const PARTNER_CLUES: CountedKind = {
  asked: (round) => round.partnerCount ?? 0,
  placed: partnerTilesPlaced,
  room: (clues) => clues.filter(partnerSpot).length,
};

/** What a board's box asks for of `kind`, how many it has, and the most it can have: those, and the room for more. */
function placedCounts(round: BoardRound, kind: CountedKind): { asked: number; placed: number; most: number } {
  const placed = kind.placed(round);
  return { asked: kind.asked(round), placed, most: round.categories.reduce((n, c) => n + kind.room(c.clues), placed) };
}

/**
 * A board with fewer Daily Doubles on it than its ⭐ Daily Doubles box asks for (🎲 Randomize, or the pre-game
 * screen, places the rest): how many it wants and has. Null when it has them all.
 */
export function dailyDoublesShort(round: BoardRound): { want: number; placed: number } | null {
  const { asked, placed, most } = placedCounts(round, DAILY_DOUBLES);
  const want = Math.min(asked, most);
  return placed < want ? { want, placed } : null;
}

/** The most Daily Doubles a board can have once the rest are placed: those on it, and no more than placing them can add. */
export function dailyDoublesMost(round: BoardRound): number {
  return placedCounts(round, DAILY_DOUBLES).most;
}

/** A board with more Daily Doubles placed than its ⭐ Daily Doubles box says (lowered after placing them): both. */
export function dailyDoublesOver(round: BoardRound): { want: number; placed: number } | null {
  const { asked: want, placed } = placedCounts(round, DAILY_DOUBLES);
  return placed > want ? { want, placed } : null;
}

/**
 * A board with fewer 🤝 partner clues on it than its 🤝 Partner clues box asks for (🔀 Randomize, or Start game, places
 * the rest): how many it wants (no more than there are tiles to put them on: a written question and answer), has, and
 * can have at most. Null with no count, or when it has them all.
 */
export function partnerTilesShort(round: BoardRound): { want: number; placed: number; most: number } | null {
  const { asked, placed, most } = placedCounts(round, PARTNER_CLUES);
  const want = Math.min(asked, most);
  return asked && (placed < want || most < asked) ? { want, placed, most } : null;
}

/** The most 🤝 partner clues a board can have: those on it, and a tile with a written question and answer each. */
export function partnerTilesMost(round: BoardRound): number {
  return placedCounts(round, PARTNER_CLUES).most;
}

/** A board with more partner clues than its 🤝 Partner clues box says (made by hand, or the box lowered): both. Null with no count. */
export function partnerTilesOver(round: BoardRound): { want: number; placed: number } | null {
  const { asked: want, placed } = placedCounts(round, PARTNER_CLUES);
  return want && placed > want ? { want, placed } : null;
}

/**
 * The line beside ⭐ Daily Doubles and 🤝 Partner clues, one shape for both: "2 on the board · Start places 1 at random",
 * or "· all placed" once the board has what the box asks for (nothing after it when the box asks for none), with the
 * notes in brackets. Short of it with nothing more to place, `cantGo` says why the rest can't go yet ("1 can't go yet:
 * …"), in place of the notes.
 */
export function placedLine(placed: number, toPlace: number, asked: number, notes: readonly string[] = [], cantGo = ''): string {
  if (!toPlace && placed < asked && cantGo) return `${placed} on the board · ${asked - placed} can’t go yet: ${cantGo}`;
  const more = toPlace > 0 ? ` · Start places ${toPlace} at random` : asked > 0 ? ' · all placed' : '';
  const said = notes.filter(Boolean);
  return `${placed} on the board${more}${said.length ? ` (${said.join('; ')})` : ''}`;
}

/** ⭐ Daily Doubles' line: how many are on the board, what Start places, and its rule when the box asks for more than fit. */
export function dailyDoublesLine(round: BoardRound): string {
  const short = dailyDoublesShort(round);
  const most = dailyDoublesMost(round);
  const asked = round.dailyDoubleCount ?? 1;
  return placedLine(
    dailyDoublesPlaced(round),
    short ? short.want - short.placed : 0,
    asked,
    [asked > most ? `one a category, ${most} at most` : ''],
    `one a category, ${most} at most`,
  );
}

/** 🤝 Partner clues' line, as ⭐ Daily Doubles' (the ones Start places get a copy of their answer as their card). */
export function partnersLine(round: BoardRound): string {
  const short = partnerTilesShort(round);
  const left = short ? short.want - short.placed : 0;
  const asked = round.partnerCount ?? 0;
  return placedLine(
    partnerTilesPlaced(round),
    left,
    asked,
    [
      short && asked > short.most ? `on written tiles, ${short.most} at most` : '',
      left && round.partnerCardFrom === 'empty' ? 'each with a copy of its answer as its card' : '',
    ],
    'write a question and answer on more tiles first',
  );
}

/**
 * What the buzzer server in use takes, for what of a 🤫 card won't reach a phone. `filesOff`: the room open now puts
 * cards on phones but takes no files (its server is off them, or out of budget for now), or the server said it takes
 * none: a card's file from this computer won't reach a phone. `fileBytes`: the biggest file it takes
 * (serverlimits.svelte.ts fileLimitsNow; DEFAULT_FILE_LIMITS when not given). `stored` and `gifs`: which 🗜 copies for
 * phones go (PhoneCan). `canShrink`: 🗜 can make a smaller copy of this file here (the editor's checklist only): its
 * lines say so, and get a button.
 */
export interface CardRoom {
  filesOff?: boolean;
  fileBytes?: number;
  stored?: (id: Id) => boolean;
  gifs?: boolean;
  canShrink?: (ref: MediaRef) => boolean;
  /**
   * Whether a stored video or sound plays in this browser, as worked out from what's inside it (checks.svelte.ts
   * knownVerdict; undefined: not yet, and its type says). A file phones can't open that ↻ can repackage gets
   * Problem.convert.
   */
  plays?: (m: MediaRef) => Verdict | undefined;
  /** False where there's no ↻ (in play): a file phones can't open that ↻ would repackage gets 🗜's words instead. */
  repack?: boolean;
}

/** What validate goes by: the buzzer server in use, and whether files play here (CardRoom). */
export type Checking = CardRoom;

/** The checklist's problems for `game`, as the buzzer server in use (`room`) would have them. */
export function validate(game: Game, room: Checking = {}): Problem[] {
  const out: Problem[] = [];
  // Its title shows on stream (the title card, the audience window): a game never named says "Untitled Game" there.
  if (!game.title.trim() || game.title.trim() === 'Untitled Game')
    out.push({
      text: 'The game is still called “Untitled Game”: name it (the title shows on stream)',
      tab: 'play',
      level: 'info',
      place: { tab: 'title' },
      starter: true,
    });
  // (Phone buzzer teams: each one is a team.)
  const who = game.settings.buzzer && game.settings.buzzTeams ? 'teams' : 'players';
  if (!game.players.length) out.push({ text: `No ${who} yet: add them when you press Play`, tab: 'play', level: 'info', starter: true });
  const colors = game.players.map((p) => normalizeColor(p.color));
  if (new Set(colors).size !== colors.length) out.push({ text: `Two ${who} share a color`, tab: 'play', level: 'warn' });

  if (!game.rounds.length) out.push({ text: 'No rounds yet: add one to play', tab: 0, level: 'warn', starter: true });
  game.rounds.forEach((round, i) => {
    const name = roundName(round, i);
    if (isFinal(round)) {
      // (Each goes to its side.)
      const onSide = (side: 'q' | 'a'): Place => ({ tab: 'round', round: round.id, part: { kind: 'final', side } });
      if (!slideHasContent(round.questionSlide)) out.push({ text: `${name} has no question`, tab: i, level: 'warn', place: onSide('q') });
      if (!slideHasContent(round.answerSlide)) out.push({ text: `${name} has no answer`, tab: i, level: 'warn', place: onSide('a') });
      if (round.wasOff)
        out.push({
          text: `${name} was switched off in the old game: kept because something is written in it, and plays last. Delete the round if it shouldn't play`,
          tab: i,
          level: 'info',
        });
      const onCard = (card: ClueCard): Place => ({ tab: 'round', round: round.id, part: { kind: 'final', side: 'card', slide: card.id } });
      out.push(...questionCardProblems(game, round, name, 'a Final', i, onCard, room));
      out.push(...finalChoiceProblems(round, name, i));
      out.push(...prizeProblems(game, round, name, i));
      return;
    }
    if (isRpg(round)) {
      out.push(...rpgProblems(game, round, name, i));
      // (Its objects' 🤫 Send a card and ❓ Ask a question buttons. A screen's looks have copies of its objects, with the
      // same names: each line is said once, going to the first, the screen's own.)
      const world = worldById(game, round.world);
      const said = new Set<string>();
      if (world)
        for (const { el, map, screen, look } of objectsWhere(world)) {
          const what = el.name?.trim() ? `“${el.name.trim()}”` : 'an object';
          const place: Place = { tab: 'world', world: world.id, map: map.id, screen: screen.id, look, inSlide: true, element: el.id };
          // (A secret object's name, in one window: "a hidden object", as the host panel says it.)
          const secret = !!el.secret && !neverShown(el);
          const on = (thing: string, lines: (says: string) => Problem[]): Problem[] => {
            const says = `${name}: ${thing} on ${what} on “${screen.name}”`;
            return secret ? hushed(lines(says), says, `${name}: ${thing} on a hidden object on “${screen.name}”`) : lines(says);
          };
          for (const p of [
            ...on('a 🤫 card', (says) => cardLines(game, cardsIn(el.role?.actions), says, i, place, room)),
            ...on('a question', (says) => askedProblems(game, asksIn(el.role?.actions), says, i, place, room)),
            ...on('a roll', (says) => (el.role?.actions ?? []).flatMap((a) => resultGaps(a).map((g) => ({ ...g, text: `${says}: ${g.text}`, tab: i, place })))),
          ]) {
            if (said.has(p.text)) continue;
            said.add(p.text);
            out.push(p);
          }
        }
      return;
    }
    if (isBoardGame(round)) {
      out.push(...boardGameProblems(game, round, name, i));
      // (Each space's buttons, then each zone's: a zone's name is never secret. What's off with their questions' choices is
      // said once a round, going to the first place that has it, as a board's ✍ clues are: a trivia board has many.)
      const faults = new Set<string>();
      for (const p of placeButtons(round)) {
        const part = p.space ? ({ kind: 'space', space: p.space.id } as const) : ({ kind: 'zone', zone: p.zone.id } as const);
        const place: Place = { tab: 'round', round: round.id, part };
        const on = (thing: string, lines: (says: string) => Problem[]): Problem[] => {
          const says = `${name}: ${thing} on “${p.name}”`;
          return p.space?.secret ? hushed(lines(says), says, `${name}: ${thing} on a secret space`) : lines(says);
        };
        out.push(
          ...on('a 🤫 card', (says) => cardLines(game, cardsIn(p.actions), says, i, place, room)),
          ...on('a question', (says) => askedProblems(game, asksIn(p.actions), says, i, place, room, faults)),
          ...on('a roll', (says) => p.actions.flatMap((a) => resultGaps(a).map((g) => ({ ...g, text: `${says}: ${g.text}`, tab: i, place })))),
        );
      }
      out.push(...prizeProblems(game, round, name, i));
      return;
    }
    if (isSlides(round)) {
      const blank = questionSlides(round).flatMap((s, n) => (slideHasContent(s) ? [] : [n + 1]));
      // (It goes to the first empty one.)
      if (blank.length)
        out.push({
          text: `${name}: slide${blank.length > 1 ? 's' : ''} ${blank.join(', ')} ${blank.length > 1 ? 'are' : 'is'} empty`,
          tab: i,
          level: 'warn',
          place: { tab: 'round', round: round.id, part: { kind: 'slides', ...(blank[0] > 1 ? { slide: round.extraSlides![blank[0] - 2].id } : {}) } },
        });
      out.push(...prizeProblems(game, round, name, i));
      return;
    }
    const r = { ...round, name };
    const playable = playableClues(r);
    if (!playable.length) out.push({ text: `${r.name}: no playable tiles`, tab: i, level: 'warn' });
    const unnamed = r.categories.filter((c) => !c.title.trim() && !c.image).length;
    if (unnamed) out.push({ text: `${r.name}: ${plural(unnamed, 'category')} with no name`, tab: i, level: 'warn' });
    // A new board's names ("Category 5") look finished but show on stream as they are: a note, as for the game's title.
    const leftover = r.categories.filter(defaultNamed);
    if (leftover.length)
      out.push({
        text:
          leftover.length === 1
            ? `${r.name}: “${leftover[0].title.trim()}” is still a made-up category name (the names show on stream)`
            : `${r.name}: ${leftover.length} categories still have made-up names like “${leftover[0].title.trim()}” (the names show on stream)`,
        tab: i,
        level: 'info',
        place: { tab: 'round', round: round.id, part: { kind: 'category', category: leftover[0].id } },
      });
    // Only a name drawn as text (an image category's caption is smaller and optional).
    const long = r.categories.filter((c) => !c.image && categoryTooLong(c.title, r.categories.length, r.values.length, game.theme));
    if (long.length)
      out.push({
        text: `${r.name}: ${long.length === 1 ? `"${long[0].title.trim()}" is` : `${long.length} category names are`} too long to read on the board (shorten ${long.length === 1 ? 'it' : 'them'})`,
        tab: i,
        level: 'info',
      });
    const tools = playable.filter((c) => c.type === 'wheel' || c.type === 'dice');
    // (A tile with no answer step asks nothing: one with an empty slide is said in the board page's words.)
    const bare = playable.filter((c) => !tools.includes(c) && !slideHasContent(c.questionSlide));
    const noSlide = bare.filter(playsNoAnswer).length;
    const noQ = bare.length - noSlide;
    const noA = playable.filter((c) => !tools.includes(c) && !playsNoAnswer(c) && !slideHasContent(c.answerSlide)).length;
    if (noQ) out.push({ text: `${r.name}: ${plural(noQ, 'clue')} with no question`, tab: i, level: 'warn' });
    if (noA) out.push({ text: `${r.name}: ${plural(noA, 'clue')} with no answer`, tab: i, level: 'warn' });
    if (noSlide)
      out.push({ text: `${r.name}: ${plural(noSlide, 'tile')} with nothing on ${noSlide === 1 ? 'its slide' : 'their slides'}`, tab: i, level: 'warn' });
    // (The board editor says so on the tile, by the same rule.)
    const broken = tools.filter((c) => !toolChosen(game, c)).length;
    if (broken) out.push({ text: `${r.name}: ${plural(broken, 'wheel/dice tile')} with nothing chosen`, tab: i, level: 'warn' });
    const dds = dailyDoublesShort(round);
    // Not a problem: Start game puts the rest on the board at random (a new board wants 1 and has none).
    if (dds) {
      const n = dds.want - dds.placed;
      out.push({
        text: `${r.name}: ${n} Daily Double${n === 1 ? '' : 's'} not placed yet (Start game puts ${n === 1 ? 'it' : 'them'} on the board at random)`,
        tab: i,
        level: 'info',
      });
    }
    const over = dailyDoublesOver(round);
    if (over)
      out.push({
        text: `${r.name}: ${over.placed} Daily Double${over.placed === 1 ? '' : 's'} placed, but ⭐ Daily Doubles says ${over.want} (${over.placed === 1 ? 'it plays' : `all ${over.placed} play`})`,
        tab: i,
        level: 'info',
      });
    const pts = partnerTilesShort(round);
    // Not a problem either: Start game puts the rest on the board at random, where there are written clues for them.
    if (pts && pts.placed < pts.want) {
      const n = pts.want - pts.placed;
      out.push({
        text: `${r.name}: ${n} partner clue${n === 1 ? '' : 's'} not placed yet (Start game puts ${n === 1 ? 'it' : 'them'} on the board at random)`,
        tab: i,
        level: 'info',
      });
    }
    if (pts && pts.most < (round.partnerCount ?? 0))
      out.push({
        text: `${r.name}: 🤝 Partner clues says ${round.partnerCount}, but only ${pts.most} tile${pts.most === 1 ? ' has' : 's have'} a written question and answer for one (partner clues never go on a Daily Double)`,
        tab: i,
        level: 'info',
      });
    const ptOver = partnerTilesOver(round);
    if (ptOver)
      out.push({
        text: `${r.name}: ${ptOver.placed} partner clue${ptOver.placed === 1 ? '' : 's'} placed, but 🤝 Partner clues says ${ptOver.want} (${ptOver.placed === 1 ? 'it plays' : `all ${ptOver.placed} play`})`,
        tab: i,
        level: 'info',
      });
    out.push(...partnerProblems(game, round, i, room));
    out.push(...boardChoiceProblems(round, r.name, i));
    out.push(...wagerChoiceProblems(game, round, i));
    out.push(...rewardProblems(game, round, r.name, i));
    out.push(...prizeProblems(game, round, r.name, i));
  });
  // The tiebreaker once ticked on: a tie at the end offers it as the main button, so an empty one puts a blank slide on stream.
  const tb = game.tiebreaker;
  if (tb) {
    if (!questionSlides(tb).some(slideHasContent))
      out.push({ text: 'The tiebreaker has no question', tab: 'tiebreaker', level: 'warn', place: { tab: 'tiebreaker', side: 'q' } });
    if (!slideHasContent(tb.answerSlide))
      out.push({ text: 'The tiebreaker has no answer', tab: 'tiebreaker', level: 'warn', place: { tab: 'tiebreaker', side: 'a' } });
    // Its ✍ multiple choices, as a tile's (unticked, they're kept, unused).
    if (tb.everyone)
      out.push(
        ...choiceLines(tb.choices, 'The tiebreaker', 'tiebreaker', { tab: 'tiebreaker' }, 'multiple choice with no right answer (you pick the winner with 🏆)'),
      );
    // Its 🤫 cards, as a Final's.
    out.push(...questionCardProblems(game, tb, 'The tiebreaker', 'it', 'tiebreaker', (card) => ({ tab: 'tiebreaker', card: card.id }), room));
  }

  out.push(...statsProblems(game), ...toolButtonProblems(game, room), ...savedCardProblems(game, room));
  out.push(...headlineProblems(game));
  out.push(...platesProblems(game));
  const lowering = scoreLowerers(game);
  if (lowering) out.push(lowering);

  const known = new Set(game.media.map((m) => m.id));
  const usage = mediaUsage(game);
  // (A file used only on 🤫 cards: an older copy's 🗑 Delete unused would delete it. 🖼️ Media's 🗑 Delete unused says so
  // in its tooltip, not here: there's nothing to fix.)
  const partners = boardRounds(game).flatMap((r) => playableClues(r).filter((c) => c.type === 'partner'));
  if (partners.length && !game.settings.buzzer)
    out.push({ text: 'Partner clues: without phone buzzers you copy the cards to the players yourself', tab: 'play', level: 'info', byHand: 'partner' });
  // Partner clues whose guessers buzz in (or races) with nobody on phones: the host picks who answers by their number.
  const buzzers = partners.filter((c) => c.partner?.buzz || c.partner?.race).length;
  if (buzzers && !game.settings.buzzer)
    out.push({
      text: `Partner clues: ${buzzers} of them ${buzzers === 1 ? 'buzzes' : 'buzz'} in, but phone buzzers are off: you’ll pick who answers by their number`,
      tab: 'play',
      level: 'info',
    });
  // 🎭 Deals with nobody on phones: the host hands each player their part.
  if (byHand(game).deals && !game.settings.buzzer)
    out.push({ text: 'Deals: without phone buzzers you copy each player’s part to them yourself', tab: 'play', level: 'info', byHand: 'deals' });
  // Multiple choice with nobody on phones: the choices still show on stream, under the question.
  const choices =
    boardRounds(game).some((r) => playableClues(r).some((c) => takesTyped(c) && usableChoices(c.choices).length)) ||
    game.rounds.some((r) => isFinal(r) && !r.phoneAnswersOff && usableChoices(r.choices).length);
  if (choices && !game.settings.buzzer)
    out.push({ text: 'Multiple choice: without phone buzzers, the choices show on stream and players say the letter', tab: 'play', level: 'info' });
  // Steal on a miss with nobody buzzing: the host picks who steals.
  const steals = partners.filter((c) => stealOn(partnerRules(c), game.settings)).length;
  if (steals && !game.settings.buzzer)
    out.push({
      text: `${plural(steals, 'partner clue')} let${steals === 1 ? 's' : ''} the others steal on a miss: without phone buzzers you pick who steals (their number, then Enter)`,
      tab: 'play',
      level: 'info',
    });
  // A file's uses other than as a 🔊 Sounds cue (on slides, tiles, wheels…): those lines say where; the cue's says 🔊 Sounds.
  const cueUses = (id: string) => Object.values(game.audio ?? {}).filter((x) => x === id).length;
  const otherUses = (id: string) => (usage.get(id) ?? 0) - cueUses(id);
  // Deleted from 🖼️ Media but still on slides: not saved with the game, so they show nothing once it's saved and opened
  // again (the editor still shows them, marked ⚠, until the delete is undone or they're replaced: see fileDeleted).
  const deleted = [...usage.keys()].filter((id) => !known.has(id) && otherUses(id) > 0);
  if (deleted.length) {
    // Where the first is still used ("Introduction › Slide 1 › Image"): named, and the line goes there.
    const path = mediaPath(game, deleted[0]);
    const at = path ? placeAt(game, path) : null;
    const uses = deleted.reduce((n, id) => n + otherUses(id), 0);
    const where = at?.crumbs.length ? ` on ${at.crumbs.join(' › ')}${uses > 1 ? ` and ${plural(uses - 1, 'more place')}` : ''}` : ` (${plural(uses, 'place')})`;
    const says = (where: string) =>
      `${plural(deleted.length, 'deleted file')} still used${where}: not saved with the game. Undo the delete in History, or take ${deleted.length === 1 ? 'it' : 'them'} off ${uses === 1 ? 'there' : 'those slides'}`;
    const player = `${plural(deleted.length, 'file')} used on slides but missing from this game: ask whoever made it for a new copy`;
    out.push({
      text: says(where),
      tab: 'media',
      level: 'warn',
      ...(at?.place ? { place: at.place } : {}),
      player,
      ...(namesSecret(game, at?.place) ? { quiet: { text: says(` (${plural(uses, 'place')})`), player } } : {}),
    });
  }
  // (A 🗜 copy for phones whose bytes are missing isn't: phones get its file.)
  const missing = new Set([
    ...[...usage.keys()].filter((id) => !known.has(id) && !deleted.includes(id)),
    ...game.media.filter((m) => !m.phoneCopy && !mediaUrls[m.id]).map((m) => m.id),
  ]);
  // A sound's missing (or deleted) file is said on its own, pointing to 🔊 Sounds (the built-in sound plays meanwhile).
  const cues = new Set(Object.values(game.audio ?? {}).filter((id): id is string => !!id && (missing.has(id) || deleted.includes(id))));
  if (cues.size)
    out.push({
      text: `${plural(cues.size, 'sound file')} missing: see 🔊 Sounds`,
      tab: 'sounds',
      level: 'warn',
      player: `${plural(cues.size, 'sound file')} missing from this game (the built-in sound plays instead)`,
    });
  // (A cue's file used on a slide too: that slide shows nothing, so it's said here as well.)
  const others = [...missing].filter((id) => !cues.has(id) || otherUses(id) > 0);
  if (others.length) {
    // (A player-only file has no 🖼️ Media: it names where the first one used was, which shows nothing now.)
    const path = others.map((id) => mediaPath(game, id)).find((p) => !!p);
    const at = path ? placeAt(game, path) : null;
    const crumbs = at?.crumbs ?? [];
    const where = (crumbs: string[]) => (crumbs.length ? ` (${others.length === 1 ? 'on' : 'one on'} ${crumbs.join(' › ')})` : '');
    // (Viewers read it in one window: no file's name there, and nothing of a secret place.)
    const seen = namesSecret(game, at?.place) ? [] : crumbs.filter((c) => !game.media.some((m) => m.name === c));
    const text = `${plural(others.length, 'media file')} missing`;
    const player = (on: string) => `${plural(others.length, 'media file')} missing from this game${on}: ask whoever made it for a new copy`;
    out.push({
      text,
      tab: 'media',
      level: 'warn',
      player: player(where(crumbs)),
      ...(seen.length < crumbs.length ? { quiet: { text, player: player(where(seen)) } } : {}),
    });
  }
  // Videos and sounds this browser won't play, or plays without their sound: as worked out from what's inside them
  // (`room.plays`), else as their type says. (A live link already played when it was added; its type is often unknown
  // from the address.)
  // (🔄 Convert can fix some: the line says so and gets a button; for the others, 🖼️ Media says why.)
  const convert: Id[] = [];
  let fails = 0;
  let silent = 0;
  let unsure = 0;
  for (const m of game.media) {
    if (m.url || m.phoneCopy || (m.kind !== 'video' && m.kind !== 'audio')) continue;
    const v = room.plays?.(m);
    if (v?.is === 'fails' && v.fix) convert.push(m.id);
    else if (v?.is === 'fails') fails++;
    else if (v?.is === 'silent') silent++;
    else if ((!v || v.is === 'unknown') && !canPlay(m.mime)) unsure++;
  }
  const them = (n: number) => (n === 1 ? 'it' : 'them');
  if (convert.length)
    out.push({
      text: `${plural(convert.length, 'video/audio file')} won’t play in this browser: 🔄 Convert ${them(convert.length)} in 🖼️ Media`,
      tab: 'media',
      level: 'warn',
      convert,
    });
  if (fails)
    out.push({
      text: `${plural(fails, 'video/audio file')} won’t play in this browser, and it can’t convert ${them(fails)}: 🖼️ Media says why`,
      tab: 'media',
      level: 'warn',
    });
  if (silent)
    out.push({
      text: `${plural(silent, 'video')} play${silent === 1 ? 's' : ''} without ${silent === 1 ? 'its' : 'their'} sound in this browser (🖼️ Media says why)`,
      tab: 'media',
      level: 'warn',
    });
  if (unsure)
    out.push({
      text: `${plural(unsure, 'video/audio file')} this browser may not play: 🖼️ Media says what to do`,
      tab: 'media',
      level: 'warn',
    });

  const links = game.media.filter((m) => m.url);
  const online = onlineCount(game);
  if (online)
    out.push({ text: `${online} item${online === 1 ? ' plays' : 's play'} from the internet: need internet during the game`, tab: 'media', level: 'info' });
  const life = links.map((m) => linkLifetime(m));
  const expired = life.filter((l) => l === 'expired').length;
  const temporary = life.filter((l) => l === 'temporary').length;
  if (expired)
    out.push({
      text: `${plural(expired, 'online link')} expired: add ${expired === 1 ? 'that file' : 'those files'} again`,
      tab: 'media',
      level: 'warn',
      player: `${plural(expired, 'online link')} expired: ask whoever made this game for a new copy`,
    });
  if (temporary)
    out.push({
      text: `${plural(temporary, 'online link')} ${temporary === 1 ? 'stops' : 'stop'} working soon (temporary upload sites): save a copy or add the files`,
      tab: 'media',
      level: 'warn',
      player: `${plural(temporary, 'online link')} ${temporary === 1 ? 'stops' : 'stop'} working soon (temporary upload sites)`,
    });
  return out;
}

/**
 * A round's headline token (the plates' big number) that can't be: one that's gone, a host-only one (never named: the
 * check shows on stream in one window), or one that isn't each player's own number. The plates show the score then.
 */
function headlineProblems(game: Game): Problem[] {
  const out: Problem[] = [];
  game.rounds.forEach((r, i) => {
    const id = (r as RoundRules).headline;
    if (!id) return;
    const f = game.statFields?.find((x) => x.id === id);
    const why = !f
      ? 'its headline token is gone'
      : !statSeenBy(f, STAGE_VIEWER)
        ? 'its headline token is host only'
        : f.owner || f.type !== 'number'
          ? `its headline “${f.name}” isn’t each player’s own number`
          : null;
    if (why) out.push({ text: `${r.name}: ${why}, so the plates show the score`, tab: i, level: 'warn' });
  });
  return out;
}

/**
 * A round's own plates list (⚖ This round's rules › The plates show: Only these) that names tokens or stats that are
 * gone, or 🔒 (host only, or only their holder's): the plates leave them out. Counted, never named (the check shows on
 * stream in one window).
 */
function platesProblems(game: Game): Problem[] {
  const out: Problem[] = [];
  game.rounds.forEach((r, i) => {
    const list = ROUND_RULES[r.mode]?.includes('plates') ? (r as RoundRules).plates : undefined;
    if (!Array.isArray(list)) return;
    const bad = list.filter((id) => {
      const f = game.statFields?.find((x) => x.id === id);
      return !f || !statSeenBy(f, STAGE_VIEWER);
    }).length;
    if (bad)
      out.push({
        text: `${r.name}: its plates name ${bad === 1 ? 'a token that is' : `${bad} tokens that are`} gone or 🔒, left out`,
        tab: i,
        level: 'warn',
      });
  });
  return out;
}

/** A wheel slice's or die face's score effect can lower someone's score (a steal, a swap, Bankrupt, halving, a minus). */
export function lowersScore(a: ScoreAction): boolean {
  switch (a.kind) {
    case 'steal':
    case 'swapScores':
    case 'setScore':
      return true;
    case 'multiplyScore':
      return a.factor < 1;
    case 'addPoints':
      return a.amount < 0;
    case 'addRollTimes':
      return a.multiplier < 0;
  }
}

/**
 * Misses cost nothing (the game's rule, or a round's own) while some things can still lower a score: wheel slices and
 * dice faces, and buttons that take points. Not stopped (the rule is about misses), but said, in counts only: the line
 * shows on the pre-game screen, on stream in one window, so it names no slice, space or object.
 */
function scoreLowerers(game: Game): Problem | null {
  if (!game.settings.missesFree && !game.rounds.some((r) => (r as RoundRules).missesFree === true)) return null;
  const list = [
    ...game.wheels.flatMap((w) => w.segments),
    ...game.dice.flatMap((d) => [...d.dice.flatMap((die) => die.customFaces ?? []), ...(d.totalOutcomes ?? []).map((t) => t.outcome)]),
  ];
  // An outcome counts once, however many of its Score actions lower one.
  const lowers = (a: Action) => a.do === 'score' && lowersScore(scoreEffect(a));
  const outcomes = list.filter((o) => o?.actions?.some(lowers)).length;
  // (Buttons elsewhere: a slice's or face's own are counted with it.)
  const inOutcomes = new Set(list.flatMap((o) => o?.actions ?? []));
  const buttons = allActions(game).filter((a) => !inOutcomes.has(a) && lowers(a)).length;
  if (!outcomes && !buttons) return null;
  const said = [
    ...(outcomes ? [`${outcomes} ${outcomes === 1 ? 'wheel slice or die face' : 'wheel slices or dice faces'}`] : []),
    ...(buttons ? [`${buttons} button${buttons === 1 ? '' : 's'}`] : []),
  ];
  return { text: `Misses cost nothing, but some things can still lower a score: ${said.join(', ')}`, tab: outcomes ? 'tools' : 'play', level: 'warn' };
}

/**
 * A board's 🤫 cards (partner-clues spec §5.6): a ready-made 🤝 partner game with no card (the giver has nothing to go
 * on); on any tile, an empty card, more cards than a clue holds, a card's online link that has stopped working or soon
 * will, what of a card won't reach a phone (`room`: what the buzzer server in use takes), and its name
 * (cardNameProblems). Each goes to its card.
 */
export function partnerProblems(game: Game, round: BoardRound, tab: number, room: CardRoom = {}): Problem[] {
  const out: Problem[] = [];
  const sym = game.settings.currencySymbol;
  // (Where viewers read them, a tile isn't named: it may be a Daily Double or a partner clue, which the board keeps from them.)
  const quietTile = `A tile in ${roundName(round, tab)}`;
  for (const c of round.categories)
    c.clues.forEach((cl, row) => {
      // (Any tile's cards: a partner clue's, or a standard or Daily Double tile's own.)
      if (cl.empty || (cl.type !== 'partner' && !cardSlides(cl).length)) return;
      const tile = `${categoryLabel(c)} ${formatPoints(clueValue(round, row, cl), sym)}`;
      const at = (card?: ClueCard): Place => ({
        tab: 'round',
        round: round.id,
        part: { kind: 'clue', category: c.id, clue: cl.id, ...(card ? { side: 'card' as const, slide: card.id } : {}) },
      });
      const mine: Problem[] = [];
      const rules = partnerRules(cl);
      const cards = cardSlides(cl);
      // (A Custom game's cards are up to the host.)
      if (cl.type === 'partner' && !cards.length && rules.game !== 'custom') {
        const g = PARTNER_GAMES[rules.game];
        const text = `${tile} is ${article(g.label)} ${g.label} partner clue with no card: the ${lowerWord(partWords(rules).giver)} has nothing to ${g.task}`;
        mine.push({ text, tab, level: 'warn', place: at() });
      }
      mine.push(...questionCardProblems(game, cl, tile, 'a clue', tab, at, room));
      out.push(...hushed(mine, tile, quietTile));
    });
  return out;
}

/** What's off with a ✍ clue's multiple choices: one with no words, only one, two the same, none marked ✔ Right. */
export function choiceFaults(list: readonly Choice[]): { empty: boolean; one: boolean; same: boolean; noRight: boolean } {
  const words = list.map((c) => cleanName(c.text, CHOICE_MAX).toLowerCase());
  const said = words.filter(Boolean);
  const usable = usableChoices(list);
  return {
    empty: said.length < words.length,
    one: list.length === 1,
    same: new Set(said).size < said.length,
    noRight: usable.length >= 2 && !rightChoice(usable),
  };
}

/**
 * A board's ✍ clues with multiple choices (standard tiles with ✍ ticked, takesTyped: other tiles don't use them) that have an
 * empty choice, only one, two the same (warnings), or none marked ✔ Right (only a note: the host judges each answer).
 * Each goes to the first such tile. (Not a 💰 Everyone wagers tile's: wagerChoiceProblems.)
 */
function boardChoiceProblems(round: BoardRound, name: string, tab: number): Problem[] {
  const found = { empty: [] as Place[], one: [] as Place[], same: [] as Place[], noRight: [] as Place[] };
  for (const c of round.categories)
    for (const cl of c.clues) {
      if (cl.empty || isWagerTile(cl) || !takesTyped(cl) || !cl.choices?.length) continue;
      const f = choiceFaults(cl.choices);
      const place: Place = { tab: 'round', round: round.id, part: { kind: 'clue', category: c.id, clue: cl.id } };
      for (const k of ['empty', 'one', 'same', 'noRight'] as const) if (f[k]) found[k].push(place);
    }
  const line = (k: keyof typeof found, words: string, level: Problem['level']): Problem[] =>
    found[k].length ? [{ text: `${name}: ${plural(found[k].length, '✍ clue')} with ${words}`, tab, level, place: found[k][0] }] : [];
  return [
    ...line('empty', 'an empty choice', 'warn'),
    ...line('one', 'only one choice (add another, or take it off)', 'warn'),
    ...line('same', 'two choices the same', 'warn'),
    ...line('noRight', 'choices but none marked ✔ Right (you judge each answer)', 'info'),
  ];
}

/**
 * 🎁 A board's question rewards (its rows', categories' and tiles' onRight) that point nowhere (a token deleted, none
 * chosen, a token that isn't a player's own), or that give a 🔒 token viewers don't see (only a note: it's given quietly,
 * and its tile's badge leaves it out). Each said once, at the first such place.
 */
export function rewardProblems(game: Game, round: BoardRound, name: string, tab: number): Problem[] {
  const fields = playerFields(game).filter((f) => f.type === 'number');
  const why = (a: Action): string | null => {
    const p = actionProblem(game, a);
    if (p) return p.replace(/^That/, 'that').replace(/^The /, 'the ').replace(/^No /, 'no ');
    return a.do === 'stat' && !fields.some((f) => f.id === a.field) ? 'that token isn’t each player’s own' : null;
  };
  const quiet = (a: Action): boolean => a.do === 'stat' && !!fields.find((f) => f.id === a.field && !statSeenBy(f, STAGE_VIEWER));
  const bad: { place: Place; why: string }[] = [];
  const hidden: Place[] = [];
  // (A token added by less than 1 gives nothing: judging skips it.)
  const none: Place[] = [];
  const check = (list: readonly Action[] | null | undefined, place: Place) => {
    for (const a of list ?? []) {
      const w = why(a);
      if (w) bad.push({ place, why: w });
      else if (a.do === 'stat' && !(Number(a.amount) >= 1)) none.push(place);
      else if (quiet(a)) hidden.push(place);
    }
  };
  const values: Place = { tab: 'round', round: round.id, part: { kind: 'values' } };
  for (const l of round.rowOnRight ?? []) check(l, values);
  for (const c of round.categories) {
    check(c.onRight, { tab: 'round', round: round.id, part: { kind: 'category', category: c.id } });
    for (const cl of c.clues) if (!cl.empty) check(cl.onRight, { tab: 'round', round: round.id, part: { kind: 'clue', category: c.id, clue: cl.id } });
  }
  const out: Problem[] = [];
  if (bad.length)
    out.push({
      text: `${name}: ${plural(bad.length, '🎁 reward')} point${bad.length === 1 ? 's' : ''} nowhere (${bad[0].why}): pick another`,
      tab,
      level: 'warn',
      place: bad[0].place,
    });
  if (none.length)
    out.push({
      text: `${name}: ${plural(none.length, '🎁 reward')} add${none.length === 1 ? 's' : ''} less than 1 to a token, so ${none.length === 1 ? 'it gives' : 'they give'} nothing: set 1 or more`,
      tab,
      level: 'warn',
      place: none[0],
    });
  if (hidden.length)
    out.push({
      text: `${name}: ${plural(hidden.length, '🎁 reward')} give${hidden.length === 1 ? 's' : ''} a 🔒 token viewers don’t see: given quietly (viewers see "a token changed"), and never on its tile`,
      tab,
      level: 'info',
      place: hidden[0],
    });
  return out;
}

/**
 * 💠 A round's prizes (pictures and words that give a token: on its tiles' question slides and answers, a Final's question
 * and answer, a Slides round's slides, a board game zone's screen) that give nothing (the token deleted, made a stat, or
 * not each player's own), or that give a 🔒 token viewers don't see (only a note). Each said once, at the first such
 * item, by the round alone: the checklist may be on stream. (Not on a 💰 Everyone wagers tile, where nothing is handed
 * out, nor a 🤫 card.)
 */
export function prizeProblems(game: Game, round: Round, name: string, tab: number): Problem[] {
  const bad: { place: Place; why: string }[] = [];
  const hidden: Place[] = [];
  const slides: { slide: Slide; part: (element: string) => RoundPart }[] = [];
  /** A question's slides, then its answer (`part`: where one of them is, by its side and, for a later slide, its id). */
  const question = (
    q: Pick<Clue, 'questionSlide' | 'extraSlides' | 'answerSlide'>,
    part: (side: 'q' | 'a', slide?: string) => (element: string) => RoundPart,
  ) => {
    slides.push({ slide: q.questionSlide, part: part('q') });
    for (const x of q.extraSlides ?? []) slides.push({ slide: x, part: part('q', x.id) });
    slides.push({ slide: q.answerSlide, part: part('a') });
  };
  if (isBoard(round))
    for (const c of round.categories)
      for (const cl of c.clues) {
        if (cl.empty || isWagerTile(cl)) continue;
        question(cl, (side, slide) => (element) => ({ kind: 'clue', category: c.id, clue: cl.id, side, ...(slide ? { slide } : {}), element }));
      }
  else if (isFinal(round)) question(round, (side, slide) => (element) => ({ kind: 'final', side, ...(slide ? { slide } : {}), element }));
  else if (isSlides(round))
    questionSlides(round).forEach((x, j) =>
      slides.push({ slide: x, part: (element) => ({ kind: 'slides', ...(j ? { slide: round.extraSlides![j - 1].id } : {}), element }) }),
    );
  else if (isBoardGame(round))
    for (const z of round.zones) slides.push({ slide: z.slide, part: (element) => ({ kind: 'zone', zone: z.id, inSlide: true, element }) });
  for (const { slide, part } of slides)
    for (const el of slide.elements) {
      if (!el.gives) continue;
      const place: Place = { tab: 'round', round: round.id, part: part(el.id) };
      const why = prizeProblem(game, el.gives);
      const f = game.statFields?.find((x) => x.id === el.gives!.token);
      if (why) bad.push({ place, why });
      else if (f && !statSeenBy(f, STAGE_VIEWER)) hidden.push(place);
    }
  const out: Problem[] = [];
  if (bad.length)
    out.push({
      text: `${name}: ${plural(bad.length, 'picture')} give${bad.length === 1 ? 's' : ''} nothing (${bad[0].why}): pick another under 💠 Prize`,
      tab,
      level: 'warn',
      place: bad[0].place,
    });
  if (hidden.length)
    out.push({
      text: `${name}: ${plural(hidden.length, 'picture')} give${hidden.length === 1 ? 's' : ''} a 🔒 token viewers don’t see: handed over quietly (the host panel says "a token")`,
      tab,
      level: 'info',
      place: hidden[0],
    });
  return out;
}

/**
 * A Final's multiple choices, while its players type their answers on their phones (unticked, they're kept, unused): as
 * a ✍ clue's, each said once.
 */
function finalChoiceProblems(round: FinalRound, name: string, tab: number): Problem[] {
  return round.phoneAnswersOff ? [] : choiceLines(round.choices, name, tab, { tab: 'round', round: round.id }, AT_REVEALS);
}

/**
 * A board's 💰 Everyone wagers tiles' multiple choices, while their players type their answers (✍ ticked): as a Final's,
 * as they're judged at the reveals too. Each by its tile's name, or where viewers read it "A tile in Round 1": the board
 * keeps from them which tile it is.
 */
function wagerChoiceProblems(game: Game, round: BoardRound, tab: number): Problem[] {
  return round.categories.flatMap((c) =>
    c.clues.flatMap((cl, row) => {
      if (cl.empty || !isWagerTile(cl) || !takesTyped(cl)) return [];
      const tile = `${categoryLabel(c)} ${formatPoints(clueValue(round, row, cl), game.settings.currencySymbol)}`;
      const place: Place = { tab: 'round', round: round.id, part: { kind: 'clue', category: c.id, clue: cl.id } };
      return hushed(choiceLines(cl.choices, tile, tab, place, AT_REVEALS), tile, `A tile in ${roundName(round, tab)}`);
    }),
  );
}

/** choiceLines' `noRight` where the picks are judged at the reveals (a Final's, a 💰 wager tile's). */
const AT_REVEALS = 'choices but none marked ✔ Right (the reveals won’t say whose pick is right)';

/**
 * What's off with one Question's multiple choices, as "<name> has <fault>": an empty choice, only one, two the same
 * (warnings), none marked ✔ Right (a note: `noRight`, what that means there).
 */
function choiceLines(choices: readonly Choice[] | undefined, name: string, tab: Problem['tab'], place: Place, noRight: string): Problem[] {
  if (!choices?.length) return [];
  const f = choiceFaults(choices);
  const lines: [keyof typeof f, string, Problem['level']][] = [
    ['empty', 'an empty choice', 'warn'],
    ['one', 'only one choice (add another, or take it off)', 'warn'],
    ['same', 'two choices the same', 'warn'],
    ['noRight', noRight, 'info'],
  ];
  return lines.flatMap(([k, words, level]) => (f[k] ? [{ text: `${name} has ${words}`, tab, level, place }] : []));
}

/**
 * A Question's 🤫 cards (`q`: a tile, a Final, the tiebreaker, an ❓ Ask a question button), by its `name` ("Final
 * Jeopardy!"): more than MAX_CARDS ("<holder> holds 6"), an empty one (with ⧉ Same as the answer when there's an
 * answer), what of one won't reach a phone (`room`: what the buzzer server in use takes), and their names
 * (cardNameProblems). Each goes to its card (`at`). (Viewers read a named card by its place, "card 1": its name may be
 * the answer.) A tile with no answer step has no answer here: the one it keeps is neither copied nor compared with.
 */
function questionCardProblems(
  game: Game,
  q: QuestionPlace,
  name: string,
  holder: string,
  tab: Problem['tab'],
  at: (card: ClueCard) => Place,
  room: CardRoom,
): Problem[] {
  const out: Problem[] = [];
  const { questionSlide, extraSlides, answerSlide, parts } = questionOf(q);
  const answers = !('do' in q) && playsNoAnswer(q) ? [] : [answerSlide];
  const cards = cardSlides(parts);
  if (cards.length > MAX_CARDS)
    out.push({
      text: `${name} has ${cards.length} cards: ${holder} holds ${MAX_CARDS} (＋ 🤫 Card adds no more)`,
      tab,
      level: 'warn',
      place: at(cards[MAX_CARDS]),
    });
  cards.forEach((card, n) => {
    const says = `${name}: ${clueCardWords(card, n)}`;
    const mine = cardLines(game, [card], says, tab, at(card), room);
    if (!slideHasContent(card))
      mine.unshift({
        text: `${says} is empty: there's nothing on it to send`,
        tab,
        level: 'warn',
        place: at(card),
        ...(answers.some(slideHasContent) ? { sameAsAnswer: true } : {}),
      });
    out.push(...(card.name?.trim() ? hushed(mine, says, `${name}: ${clueCardWords({}, n)}`) : mine));
  });
  out.push(...cardNameProblems(game, cards, [questionSlide, ...extraSlides, ...answers], name, tab, at));
  return out;
}

/**
 * What's off with the questions that some ❓ Ask a question buttons of one place ask (`says`: "Race: a question on
 * “Jail”"), as a tile's: the multiple choices of one with ✍ ticked (unticked, play doesn't use them: askedTyped), then
 * its 🤫 cards. Each said once for the place, going to it (so there's no ⧉, which needs the card's own place). `faults`:
 * the choices' faults said already, which aren't said again (and those said here). An empty question or answer isn't one:
 * a dare or a prompt may have none.
 */
function askedProblems(
  game: Game,
  asks: QuestionAction[],
  says: string,
  tab: Problem['tab'],
  place: Place,
  room: CardRoom,
  faults = new Set<string>(),
): Problem[] {
  const out = asks
    .flatMap((a) => (a.everyone ? choiceLines(a.choices, says, tab, place, 'choices but none marked ✔ Right (you judge each answer)') : []))
    .filter((p) => {
      const fault = p.text.slice(says.length);
      return !faults.has(fault) && !!faults.add(fault);
    });
  for (const a of asks)
    for (const { sameAsAnswer: _, ...p } of questionCardProblems(game, a, says, 'a question', tab, () => place, room))
      if (!out.some((x) => x.text === p.text)) out.push(p);
  return out;
}

/**
 * A Question's card names (`where`: "Movies $200", "Final Jeopardy!", "The tiebreaker"): one that repeats what's on its
 * card or on `secret` (the question and answer slides: a Final's cards, and a Daily Double's, are in the panel before
 * its question is shown), and two cards that read alike (one with no name is "Card 2"; said once, going
 * to the second). Info only. (Viewers read neither with the name, nor that it repeats the answer.)
 */
function cardNameProblems(game: Game, cards: ClueCard[], secret: Slide[], where: string, tab: Problem['tab'], at: (c: ClueCard) => Place): Problem[] {
  const out: Problem[] = [];
  const seen = new Set<string>();
  const told = new Set<string>();
  cards.forEach((c, i) => {
    if (nameGivesAway(game, c, secret))
      out.push({
        text: `${where}: the name of ${clueCardWords(c, i)} repeats what’s on it, the question or the answer, and in one window viewers can read a card’s name in the host panel`,
        tab,
        level: 'info',
        place: at(c),
        quiet: { text: `${where}: check its cards’ names` },
      });
    const key = clueCardName(c, i).toLowerCase();
    if (seen.has(key) && !told.has(key)) {
      told.add(key);
      out.push({
        text: `${where} has two cards called “${clueCardName(c, i)}”: in the host panel you can’t tell them apart`,
        tab,
        level: 'info',
        place: at(c),
        quiet: { text: `${where} has two cards with the same name` },
      });
    }
    seen.add(key);
  });
  return out;
}

/** What phoneCard's kinds of thing are called in the checklist. */
const KIND = { picture: 'picture', gif: 'GIF', video: 'video', sound: 'sound', embed: 'online video' } as const;

/** One of cardFileProblems' lines, "… has <text>": a warning, or a note ('info': the editor's checklist only). */
interface CardFileProblem {
  text: string;
  level: 'warn' | 'info';
  /** What it means in a player-only file, which can't add or swap files (none: the same text). */
  player?: string;
  /** 🗜: the file a smaller copy for phones would help (Problem.shrink). */
  shrink?: Id;
  /** ↻: the file to repackage for phones (Problem.convert). */
  convert?: Id[];
}

/**
 * What of a 🤫 card won't reach a phone or will stop working, as "… has <this>": an online link that has expired or soon
 * will, and (spec §5.6, §13.5) a file too big for the buzzer server in use (`room.fileBytes`) or of a kind phones
 * can't play, a file from this computer when that server takes none (`room.filesOff`), words past CARD_TEXT_MAX. A
 * file that goes but is big (phoneCard's `slow`) is a note: phones on mobile data may wait for it.
 */
function cardFileProblems(game: Game, card: Slide, room: CardRoom): CardFileProblem[] {
  const out: CardFileProblem[] = [];
  const warn = (text: string, player?: string) => out.push({ text, level: 'warn', ...(player ? { player } : {}) });
  const life = slideMediaIds(card).flatMap((id) => {
    const m = game.media.find((x) => x.id === id);
    return m?.url ? [linkLifetime(m)] : [];
  });
  if (life.includes('expired')) warn('an online link that has expired: add that file again');
  else if (life.includes('temporary')) warn('an online link that stops working soon: save a copy or add the file');
  const fileBytes = room.fileBytes ?? DEFAULT_FILE_LIMITS.fileBytes;
  for (const it of phoneCard(game, card, { files: room.filesOff ? null : {}, fileBytes, stored: room.stored, gifs: room.gifs }).items) {
    // (The size of what goes: its 🗜 copy when that's it.)
    const size = formatBytes(game.media.find((m) => m.id === sendsOf(it))?.size ?? 0);
    const ref = game.media.find((m) => m.id === it.media);
    const shrink = ref && room.canShrink?.(ref) ? { shrink: ref.id } : {};
    if (it.why === 'big') {
      const big = `a ${KIND[it.kind]} too big to send to phones (${size}; this buzzer server takes files up to ${formatBytes(fileBytes)})`;
      out.push({
        text: `${big}: ${shrink.shrink ? 'make a smaller copy for phones (🗜) or add it from a link' : 'add it from a link instead'}`,
        level: 'warn',
        player: `${big}: the host shows it on stream instead`,
        ...shrink,
      });
    } else if (it.why === 'kind' && it.file) {
      const types = 'add it as MP4, WebM, MP3, OGG, WAV or M4A, or from a link';
      // (The same video and sound in a type phones open, nothing lost: one file, so no copy is needed.)
      const v = ref ? room.plays?.(ref) : undefined;
      const repack = v?.is === 'plays' && room.repack !== false ? v.repack : null;
      if (ref && repack)
        out.push({
          text: `a ${KIND[it.kind]} phones can't open: repackage it as ${aOrAn(fixBoxName(repack.box))} (↻, nothing lost), or ${types}`,
          level: 'warn',
          convert: [ref.id],
        });
      else
        out.push({
          text: `a ${KIND[it.kind]} phones can't play: ${shrink.shrink ? `make a copy they can play (🗜), or ${types}` : types}`,
          level: 'warn',
          ...shrink,
        });
    } else if (it.why === 'nofiles')
      warn(
        `a ${KIND[it.kind]} that's a file on this computer, and this buzzer server isn't taking files: phones get the words and links only (📋 Copy picture)`,
      );
    else if (it.slow)
      out.push({ text: `a ${KIND[it.kind]} of ${size}: phones on mobile data may wait a while for it (WiFi is fine)`, level: 'info', ...shrink });
  }
  if ([...cardWords(card)].length > CARD_TEXT_MAX) warn(`more than ${CARD_TEXT_MAX} characters of words: phones get the first ${CARD_TEXT_MAX}`);
  return out;
}

/** The cards of the 🤫 Send a card buttons in some lists of buttons (one pointing at a 🤫 Card: that card's own checks). */
const cardsIn = (...lists: (Action[] | undefined)[]): Slide[] => lists.flatMap((l) => l ?? []).flatMap((a) => (a.do === 'card' && !a.saved ? [a.slide] : []));

/** The ❓ Ask a question buttons in some lists of buttons. */
const asksIn = (...lists: (Action[] | undefined)[]): QuestionAction[] => lists.flatMap((l) => l ?? []).filter((a) => a.do === 'question');

/** The cardFileProblems of some cards, each said once: "<says> has <this>", going to `place`, each at its own level. */
function cardLines(game: Game, cards: Slide[], says: string, tab: Problem['tab'], place: Place, room: CardRoom): Problem[] {
  const seen = new Set<string>();
  return cards
    .flatMap((c) => cardFileProblems(game, c, room))
    .filter((p) => !seen.has(p.text) && !!seen.add(p.text))
    .map((p) => ({
      text: `${says} has ${p.text}`,
      tab,
      level: p.level,
      place,
      ...(p.player ? { player: `${says} has ${p.player}` } : {}),
      ...(p.shrink ? { shrink: p.shrink } : {}),
      ...(p.convert ? { convert: p.convert } : {}),
    }));
}

/** Totals in words: "3", "3 and 4", "1 to 3 and 6" (runs of three or more as "A to B"). */
function totalsWords(ts: number[]): string {
  const runs: [number, number][] = [];
  for (const t of ts) {
    const last = runs.at(-1);
    if (last && t === last[1] + 1) last[1] = t;
    else runs.push([t, t]);
  }
  const parts = runs.flatMap(([a, b]) => (b - a >= 2 ? [`${a} to ${b}`] : a === b ? [String(a)] : [String(a), String(b)]));
  return parts.length < 2 ? (parts[0] ?? '') : `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}`;
}

/**
 * A 🎲 Roll dice button's results (HOST-UX-SPEC 3.4) for dice as typed: totals the dice can come to that no row is for
 * ("Roll d6: totals 3 and 4 have no result", a note: nothing happens then), and totals two rows are for ("Roll d6: 5 is
 * in two results (the first wins)"). Saved dice, or none: nothing to say.
 */
export function resultGaps(a: Action): Pick<Problem, 'text' | 'level'>[] {
  if (a.do !== 'dice' || !a.results?.length || a.diceId) return [];
  const d = parseDice(a.dice);
  if (!d) return [];
  const none: number[] = [];
  const two: number[] = [];
  for (let t = d.count; t <= d.count * d.sides; t++) {
    const n = a.results.filter((r) => t >= (r.min ?? -Infinity) && t <= (r.max ?? Infinity)).length;
    if (!n) none.push(t);
    else if (n > 1) two.push(t);
  }
  const what = `Roll ${a.dice}`;
  const out: Pick<Problem, 'text' | 'level'>[] = [];
  if (none.length) out.push({ text: `${what}: ${none.length > 1 ? `totals ${totalsWords(none)} have` : `total ${none[0]} has`} no result`, level: 'info' });
  if (two.length) out.push({ text: `${what}: ${totalsWords(two)} ${two.length > 1 ? 'are' : 'is'} in two results (the first wins)`, level: 'warn' });
  return out;
}

/**
 * Items' Use buttons, wheel slices' and dice's buttons that point at something deleted (a shop, a stat, an item, a
 * wheel) or at nothing: in play they only say why they can't. Also their 🤫 cards, and 🎭 deals' parts' cards, that
 * won't reach a phone as they are (cardFileProblems; `room`: what the buzzer server in use takes), and what's off with
 * the questions they ask (askedProblems). (RPG objects' and board spaces' are their rounds'.)
 */
export function toolButtonProblems(game: Game, room: CardRoom = {}): Problem[] {
  const out: Problem[] = [];
  const why = (list: (Action[] | undefined)[], outcome = false): string | null => {
    for (const a of list.flatMap((l) => l ?? [])) {
      const p = actionProblem(game, a, { outcome });
      if (p)
        return p
          .replace(/^(That|Those) /, 'its ')
          .replace(/^The /, 'the ')
          .replace(/^No /, 'no ');
    }
    return null;
  };
  for (const f of game.statFields ?? []) {
    if (!f.onUse?.length) continue;
    const p = why([f.onUse]);
    const place: Place = { tab: 'stats', stat: f.id };
    const lines: Problem[] = f.onUse.flatMap((a) => resultGaps(a).map((g) => ({ ...g, text: `Token “${f.name}”: ${g.text}`, tab: 'stats' as const, place })));
    if (p) lines.push({ text: `Token “${f.name}”: a Spend button points nowhere (${p})`, tab: 'stats', level: 'warn', place });
    lines.push(...cardLines(game, cardsIn(f.onUse), `Token “${f.name}”: a Spend button’s 🤫 card`, 'stats', place, room));
    lines.push(...askedProblems(game, asksIn(f.onUse), `Token “${f.name}”: a Spend button’s question`, 'stats', place, room));
    // (The checklist shows on stream in one window: a 🔒 token's lines say "🔒 Token 2: check its settings" there, never
    // its name, nor that spending it does something.)
    const quiet = tokenCheckWords(game, f);
    out.push(...(statSeenBy(f, STAGE_VIEWER) ? lines : lines.map((p) => ({ ...p, quiet: { text: quiet, ...(p.player ? { player: quiet } : {}) } }))));
  }
  for (const w of game.wheels) {
    const lists = w.segments.map((s) => s.actions);
    const p = why(lists, true);
    const place: Place = { tab: 'tools', wheel: w.id };
    if (p) out.push({ text: `Wheel “${w.name}”: a slice's button points nowhere (${p})`, tab: 'tools', level: 'warn', place });
    out.push(...cardLines(game, cardsIn(...lists), `Wheel “${w.name}”: a slice’s 🤫 card`, 'tools', place, room));
    out.push(...askedProblems(game, asksIn(...lists), `Wheel “${w.name}”: a slice’s question`, 'tools', place, room));
    for (const a of lists.flatMap((l) => l ?? []))
      for (const g of resultGaps(a)) out.push({ ...g, text: `Wheel “${w.name}”: a slice’s ${g.text}`, tab: 'tools', place });
  }
  for (const d of game.dice) {
    const lists = [...d.dice.flatMap((x) => (x.customFaces ?? []).map((f) => f.actions)), ...(d.totalOutcomes ?? []).map((t) => t.outcome.actions)];
    const p = why(lists, true);
    const place: Place = { tab: 'tools', dice: d.id };
    if (p) out.push({ text: `Dice “${d.name}”: a button points nowhere (${p})`, tab: 'tools', level: 'warn', place });
    out.push(...cardLines(game, cardsIn(...lists), `Dice “${d.name}”: a 🤫 card`, 'tools', place, room));
    out.push(...askedProblems(game, asksIn(...lists), `Dice “${d.name}”: a question`, 'tools', place, room));
    for (const a of lists.flatMap((l) => l ?? []))
      for (const g of resultGaps(a)) out.push({ ...g, text: `Dice “${d.name}”: a button’s ${g.text}`, tab: 'tools', place });
  }
  // 🎭 Deals that can't be dealt as they are, and parts' cards that won't reach a phone as they are.
  for (const dl of game.deals ?? []) {
    const place: Place = { tab: 'tools', deal: dl.id };
    for (const p of dealSetupProblems(game, dl)) out.push({ text: `Deal “${dl.name}”: ${p}`, tab: 'tools', level: 'warn', place });
    dl.parts.forEach((part, i) => out.push(...cardLines(game, [part.card], `Deal “${dl.name}”: ${partName(part, i)}’s card`, 'tools', place, room)));
  }
  return out;
}

/** Words to compare, as a name says them: lower case, anything but letters and digits a single space. */
const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();

/**
 * A 🤫 card's name repeats what's on it (its words, its phone title, or a file's name, at least 3 letters) or what's in
 * `also` (a tile's or a Final's question and answer slides): in one window viewers read a card's name in the host panel
 * and 🤫 Send a card…. ("Mission 1" on "Your mission: …" doesn't.)
 */
export function nameGivesAway(game: Game, c: Slide & { name?: string }, also: Slide[] = []): boolean {
  const name = norm(c.name ?? '');
  if (!name) return false;
  const bits = [
    cardWords(c),
    phoneCard(game, c, ANY_SERVER).title ?? '',
    ...cardItems(game, c).map((it) => it.name.replace(/\.[a-z0-9]{1,5}$/i, '')),
    ...also.flatMap((s) => [cardWords(s), phoneCard(game, s, ANY_SERVER).title ?? '']),
  ];
  return bits.map(norm).some((b) => b.length >= 3 && name.includes(b));
}

/**
 * 🤫 Cards (the editor's tab): an empty one, what of one won't reach a phone (`room`: what the buzzer server in use
 * takes), a name that repeats what's on it, two with one name. Each goes to its card.
 */
export function savedCardProblems(game: Game, room: CardRoom = {}): Problem[] {
  const out: Problem[] = [];
  const seen = new Set<string>();
  const told = new Set<string>();
  (game.cards ?? []).forEach((c, i) => {
    const name = savedCardName(c, i);
    const says = `🤫 Card “${name}”`;
    const place: Place = { tab: 'cards', card: c.id };
    if (!slideHasContent(c)) out.push({ text: `${says} is empty: there's nothing on it to send`, tab: 'cards', level: 'warn', place });
    out.push(...cardLines(game, [c], says, 'cards', place, room));
    if (nameGivesAway(game, c))
      out.push({
        text: `${says}: its name repeats what’s on it, and in one window viewers read a card’s name in 🤫 Cards`,
        tab: 'cards',
        level: 'info',
        place,
      });
    // (Said once for each name, going to the second card with it.)
    const key = name.toLowerCase();
    if (seen.has(key) && !told.has(key)) {
      told.add(key);
      out.push({ text: `Two 🤫 cards are called “${name}”: in 🤫 Cards you can’t tell them apart`, tab: 'cards', level: 'info', place });
    }
    seen.add(key);
  });
  return out;
}
