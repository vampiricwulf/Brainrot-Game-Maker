// The editor's checklist in the sidebar (and ▶ Play's ✅ Before you start): the problems validate() finds, one line a
// round, and where a click on it goes.
import {
  categoryLabel,
  clueCardWords,
  clueValue,
  finalName,
  formatPoints,
  isBoard,
  isFinal,
  playsNoAnswer,
  roundName,
  type BoardRound,
  type Clue,
  type ClueCard,
  type Game,
  type Id,
  type Slide,
} from './model';
import type { Place } from './historylabel';
import { toolChosen } from './tools';
import { cardSlides, cardsToFinish } from './partner';
import { slideHasContent } from './usage';
import { STAGE_VIEWER, statSeenBy } from './visibility';
import { defaultNamed, type Problem } from './validate';

export interface ChecklistLine {
  text: string;
  level: 'warn' | 'info';
  tab: Problem['tab'];
  /** Problem.starter: a new game's own line, left out of the editor's checklist until there's a round. */
  starter?: boolean;
  /** Every problem it stands for (its tooltip). */
  details: string[];
  /** A round's line: the round's id (it's found by that, as rounds may have moved since the line was worked out). */
  round?: string;
  /** The first thing to finish in it (a board's first unfinished tile, an RPG's screen, a board game's space). */
  place?: Place;
  /** 🗜: files a smaller copy for phones would help (Problem.shrink): the line gets a button for the first. */
  shrink?: Id[];
  /** 🔄: files to convert (Problem.convert): the line gets a button for them all. */
  convert?: Id[];
  /**
   * ⧉: an empty 🤫 card on a tile, a Final or the tiebreaker with an answer (Problem.sameAsAnswer): the line gets ⧉ Same
   * as the answer for the first.
   */
  answerCard?: Place;
  /** A 🔒 token's line (one viewers don't see): all that's wrong with it. */
  secretToken?: true;
}

/**
 * The 🤫 card a checklist line's ⧉ Same as the answer copies the answer onto (its place: a tile's card, a Final's or the
 * tiebreaker's), with its Question's answer and its name for the history ("Card 1 of Memes $400"). Null: it's gone, or
 * not empty any more, or its tile has no answer step (the answer it keeps is seen nowhere, so it's copied nowhere).
 */
export function answerCardAt(game: Game, place: Place): { holder: { answerSlide: Slide }; card: ClueCard; name: string } | null {
  const found = (holder: { answerSlide: Slide; cards?: ClueCard[] } & Partial<Pick<Clue, 'noAnswer'>>, id: string | undefined, where: string) => {
    const cards = cardSlides(holder);
    const i = cards.findIndex((c) => c.id === id);
    if (i < 0 || playsNoAnswer(holder) || slideHasContent(cards[i]) || !slideHasContent(holder.answerSlide)) return null;
    return { holder, card: cards[i], name: `${clueCardWords(cards[i], i)} of ${where}` };
  };
  if (place.tab === 'tiebreaker') return game.tiebreaker ? found(game.tiebreaker, place.card, 'the tiebreaker') : null;
  if (place.tab !== 'round' || !place.part) return null;
  const round = game.rounds.find((r) => r.id === place.round);
  const part = place.part;
  const sym = game.settings.currencySymbol;
  if (round && isFinal(round) && part.kind === 'final' && part.side === 'card') return found(round, part.slide, finalName(round));
  if (!round || !isBoard(round) || part.kind !== 'clue' || part.side !== 'card') return null;
  const cat = round.categories.find((c) => c.id === part.category);
  const row = cat?.clues.findIndex((c) => c.id === part.clue) ?? -1;
  if (!cat || row < 0) return null;
  return found(cat.clues[row], part.slide, `${categoryLabel(cat)} ${formatPoints(clueValue(round, row, cat.clues[row]), sym)}`);
}

/**
 * A tile that still needs something: a question and an answer, or for a wheel or dice tile, its wheel or dice. A partner
 * clue needs its 🤫 cards filled in too.
 */
function unfinished(game: Game, round: BoardRound, firstOnly = false) {
  const out: { category: string; clue: string }[] = [];
  // Column by column, like the clue editor's Next.
  for (const cat of round.categories)
    for (const c of cat.clues) {
      if (c.empty) continue;
      const tool = c.type === 'wheel' || c.type === 'dice';
      const done = tool
        ? toolChosen(game, c)
        : slideHasContent(c.questionSlide) && (playsNoAnswer(c) || slideHasContent(c.answerSlide)) && cardsToFinish(c) === null;
      if (!done) out.push({ category: cat.id, clue: c.id });
      if (firstOnly && out.length) return out;
    }
  return out;
}

/**
 * Where a board's checklist line goes: its first unfinished tile, else its first nameless category, else its first still
 * under a made-up name ("Category 5"; none: undefined).
 */
export function boardPlace(game: Game, round: BoardRound): Place | undefined {
  const first = unfinished(game, round, true)[0];
  const nameless = round.categories.find((c) => !c.title.trim() && !c.image) ?? round.categories.find(defaultNamed);
  if (first) return { tab: 'round', round: round.id, part: { kind: 'clue', ...first, onBoard: true } };
  if (nameless) return { tab: 'round', round: round.id, part: { kind: 'category', category: nameless.id } };
}

/** A problem's fixes (🗜's files, 🔄's, ⧉'s card) added to the line that says it with others. */
function addFixes(line: ChecklistLine, p: Problem): void {
  if (p.shrink && !line.shrink?.includes(p.shrink)) line.shrink = [...(line.shrink ?? []), p.shrink];
  for (const id of p.convert ?? []) if (!line.convert?.includes(id)) line.convert = [...(line.convert ?? []), id];
  if (p.sameAsAnswer && p.place && !line.answerCard) line.answerCard = p.place;
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** Past this many characters, a line's details make it too long for the sidebar: it says how many instead. */
const INLINE_MAX = 100;

/**
 * Two or three problems of one round said in its line, its name once ("Final Jeopardy!: no question, no answer"), so a
 * touch or keyboard user reads them without the tooltip. Null: more than three, one that doesn't start with the name, or
 * too long for the sidebar ("N things to fix" then).
 */
function inline(name: string, details: string[]): string | null {
  if (details.length < 2 || details.length > 3) return null;
  const lower = name.toLowerCase();
  const rest = details.map((d) => {
    // ("Jeopardy!: 2 clues with no answer", "Final Jeopardy! has no answer", "The tiebreaker has no answer".)
    const head =
      d.slice(0, name.length).toLowerCase() === lower ? name.length : d.slice(0, name.length + 4).toLowerCase() === `the ${lower}` ? name.length + 4 : -1;
    if (head < 0) return null;
    const after = d.slice(head);
    return after.startsWith(': ') ? after.slice(2) : after.startsWith(' has ') ? after.slice(5) : null;
  });
  if (rest.some((r) => !r)) return null;
  const text = `${name}: ${rest.join(', ')}`;
  return text.length <= INLINE_MAX ? text : null;
}

/**
 * A grouped line's tooltip in the stream's words (▶ Play's ✅ Before you start, on stream in one window), from the host's
 * `line` and the same line in the stream's words (`quiet`): none for a line that isn't grouped, and none for a 🔒
 * token's (its reasons all say "check its settings", so one entry there): like one with a single thing wrong, so
 * whether it has more never shows. ([]: no tooltip, never the host's words.)
 */
export function quietTooltip(line: Pick<ChecklistLine, 'details'>, quiet: Pick<ChecklistLine, 'details'> | undefined): string[] | undefined {
  if (line.details.length < 2) return undefined;
  return quiet && quiet.details.length < 2 ? [] : quiet?.details;
}

/**
 * A line's 🗜 Make smaller in ▶ Play's ✅ Before you start, from its file and whether that page is on stream (one
 * window): none on a 🔒 token's line there (`secretToken`), whatever level the file's own note had, as it would say the
 * token's Spend button sends a card with a file (tokens spec §2). The editor's checklist still has it.
 */
export function shownShrink(c: { shrink?: string; secretToken?: boolean }, onStream: boolean): string | undefined {
  return onStream && c.secretToken ? undefined : c.shrink;
}

/**
 * The checklist's lines: a round's problems make one line ("Jeopardy!: 30 clues to finish"), and so do the tiebreaker's,
 * the rest one each. A board's line goes to its first unfinished tile (else its first nameless category), the
 * tiebreaker's to the first thing to fix in it (an empty side, a 🤫 card).
 */
export function checklistLines(game: Game, problems: Problem[]): ChecklistLine[] {
  const lines: ChecklistLine[] = [];
  const byRound = new Map<number, ChecklistLine>();
  // (A 🔒 token's problems, each with the same quiet words ("🔒 Token 2: check its settings"): one line, as the spec has
  // it, so how many there are never says what kind it is. By the token, alike whichever words the lines are in, so the
  // host's and the stream's lists stay line for line. One viewers see has a line for each, words for viewers or not.)
  const hidden = new Set((game.statFields ?? []).filter((f) => !statSeenBy(f, STAGE_VIEWER)).map((f) => f.id));
  const byToken = new Map<string, ChecklistLine>();
  let tiebreaker: ChecklistLine | undefined;
  for (const p of problems) {
    const round = typeof p.tab === 'number' ? game.rounds[p.tab] : undefined;
    const shrink = {
      ...(p.shrink ? { shrink: [p.shrink] } : {}),
      ...(p.convert?.length ? { convert: [...p.convert] } : {}),
      ...(p.sameAsAnswer && p.place ? { answerCard: p.place } : {}),
    };
    // (The tiebreaker isn't a round, but its question, answer and 🤫 cards are one thing to write, like a Final's: one
    // line, going to the first warning's side or card.)
    if (p.tab === 'tiebreaker' && tiebreaker) {
      tiebreaker.details.push(p.text);
      addFixes(tiebreaker, p);
      if (p.level === 'warn' && tiebreaker.level !== 'warn' && p.place) tiebreaker.place = p.place;
      if (p.level === 'warn') tiebreaker.level = 'warn';
      continue;
    }
    const token = p.tab === 'stats' && p.place?.tab === 'stats' && p.place.stat && hidden.has(p.place.stat) ? p.place.stat : undefined;
    const had = token ? byToken.get(token) : undefined;
    if (had) {
      // (Words said already aren't listed again: in the stream's list they're all the same.)
      if (!had.details.includes(p.text)) had.details.push(p.text);
      addFixes(had, p);
      // (A warning after only notes: the line says the warning, and its file comes first.)
      if (p.level === 'warn' && had.level !== 'warn') {
        had.level = 'warn';
        had.text = p.text;
        if (p.shrink) had.shrink = [p.shrink, ...(had.shrink ?? []).filter((s) => s !== p.shrink)];
      }
      continue;
    }
    if (!round) {
      lines.push({
        text: p.text,
        level: p.level,
        tab: p.tab,
        details: [p.text],
        place: p.place,
        ...(p.starter ? { starter: true } : {}),
        ...(token ? { secretToken: true as const } : {}),
        ...shrink,
      });
      if (p.tab === 'tiebreaker') tiebreaker = lines[lines.length - 1];
      if (token) byToken.set(token, lines[lines.length - 1]);
      continue;
    }
    const line = byRound.get(p.tab as number);
    if (line) {
      line.details.push(p.text);
      addFixes(line, p);
      // (The first warning's place: the first thing worth fixing.)
      if (p.level === 'warn' && line.level !== 'warn' && p.place) line.place = p.place;
      if (p.level === 'warn') line.level = 'warn';
    } else {
      // An RPG's or a board game's problem says where it is (the screen, the space): the line goes there.
      const fresh: ChecklistLine = {
        text: p.text,
        level: p.level,
        tab: p.tab,
        details: [p.text],
        round: round.id,
        place: p.place ?? { tab: 'round', round: round.id },
        ...shrink,
      };
      byRound.set(p.tab as number, fresh);
      lines.push(fresh);
    }
  }
  for (const [i, line] of byRound) {
    const round = game.rounds[i];
    const name = roundName(round, i);
    if (isBoard(round)) {
      const todo = unfinished(game, round);
      line.place = boardPlace(game, round) ?? line.place;
      if (line.details.length > 1) {
        // (Daily Doubles not placed yet aren't to fix: Start game places them. A new board says only its clues to finish.)
        const others =
          line.details.length -
          line.details.filter((d) =>
            /clues? with no (question|answer)|tiles? with nothing on (?:its|their) slides?|wheel\/dice tile|Daily Doubles? not placed yet|partner clues? not placed yet|a written question and answer for one|: card (\d+|“.*”) is empty:|partner clue with no card:|still (?:a made-up category name|have made-up names)/.test(
              d,
            ),
          ).length;
        // (What Start game places: said as it is, not "0 things to fix", with a count of the notes besides, e.g. 🤝 Partner
        // clues asking for more than fits.)
        const unplaced = line.details.map((d) => /: (\d+ (?:Daily Doubles?|partner clues?)) not placed yet/.exec(d)?.[1]).filter((u) => u !== undefined);
        const n = unplaced.reduce((a, u) => a + parseInt(u), 0);
        const besides = line.details.length - unplaced.length;
        line.text = todo.length
          ? `${name}: ${plural(todo.length, 'clue')} to finish${others ? `, ${others} more to fix` : ''}`
          : others
            ? (others === line.details.length && inline(name, line.details)) || `${name}: ${plural(others, 'thing')} to fix`
            : unplaced.length
              ? `${name}: ${unplaced.join(' and ')} not placed yet (Start game places ${n === 1 ? 'it' : 'them'})${besides ? ` · ${plural(besides, 'more note')}` : ''}`
              : `${name}: ${plural(line.details.length, 'note')}`;
      }
    } else if (line.details.length > 1) line.text = inline(name, line.details) ?? `${name}: ${plural(line.details.length, 'thing')} to fix`;
  }
  if (tiebreaker && tiebreaker.details.length > 1)
    tiebreaker.text = inline('Tiebreaker', tiebreaker.details) ?? `Tiebreaker: ${plural(tiebreaker.details.length, 'thing')} to fix`;
  return lines;
}
