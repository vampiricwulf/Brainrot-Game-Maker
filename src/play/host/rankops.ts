// 🏅 Rank in play: what the Rank row ranks (a cover, the open clue, or the round), and how its order changes as the host
// presses the players' numbers, = for a tie and Backspace. Pure: Play owns the row's state, and applyRank (session.ts)
// gives the points.
import { roundName, type Game, type Id, type Session } from '../../lib/model';
import { placementPoints, placementTable, rankKey, type Ranked } from '../../lib/rank';
import { askedSlides, askedUp, clueNameSeen, stepOf, wagerTile } from '../../lib/session';
import { coverablesNow, coverLabel, findItem, isCovered } from '../../lib/stageitems';
import type { Slide, SlideElement } from '../../lib/model';

/** The Rank row, open: what it ranks (`key`, told as `heading`), and the players placed so far, best first. */
export interface RankNow {
  key: string;
  /** What viewers can read: a cover's label ("Scenario 3", "Card 2"), the clue's name, or the round's. Never what's under a cover. */
  heading: string;
  /** The round whose placement table pays it. */
  round: number;
  /** The cover it ranks (it closes if that's covered again). */
  cover?: Id;
  order: Ranked[];
}

/** Why 🏅 Rank can't open now (null: it can). */
export function rankWhyNot(game: Game, session: Session): string | null {
  if (!session.players.length) return 'Add players first';
  if (session.intro) return 'Start the round first';
  if (wagerTile(session, game)) return 'An Everyone wagers tile has no placement points: its wagers decide';
  if (session.phase === 'final') return 'A Final has no placement points: its wagers decide';
  if (session.phase === 'tiebreaker' || session.phase === 'end') return 'Nothing to rank now';
  // (A Daily Double's splash: its wager row has the panel's room.)
  if (session.phase === 'clue' && session.dd?.stage === 'splash') return 'The Daily Double’s wager first';
  if (!['board', 'clue', 'slides', 'rpg', 'boardgame'].includes(session.phase)) return 'Nothing to rank now';
  return game.rounds[session.currentRound] ? null : 'Nothing to rank now';
}

/** A cover's label as a heading: a numbered card says so ("Card 2"); a label is itself ("Scenario 3"). */
export const coverHeading = (label: string): string => (/^\d+$/.test(label) ? `Card ${label}` : label);

/**
 * What 🏅 Rank ranks now: an uncovered `cover` (its label as viewers see it), else the open clue, else the round. It
 * starts from the ranking already given for it, so ranking again shows the order to change. Null when it can't open.
 */
export function rankFor(game: Game, session: Session, cover?: { id: Id; label: string }): RankNow | null {
  if (rankWhyNot(game, session)) return null;
  const ref = session.phase === 'clue' ? session.currentClue : null;
  const round = session.currentRound;
  const key = rankKeyNow(game, session, cover?.id);
  const heading = cover ? coverHeading(cover.label) : ref ? clueNameSeen(game, session, ref) || 'This clue' : roundName(game.rounds[round], round);
  return { key, heading, round, ...(cover && { cover: cover.id }), order: rankedNow(session, key) };
}

/**
 * What a ranking of `cover` (else the open clue, else the round) is kept as now (rank.ts rankKey). An item the host put
 * on the stage is kept by its own id in any phase (it can stay on stage after its clue closes, and is still the same
 * thing); a cover on a question pop-up's slides by that firing and its id (each firing covers it again: its own ranking,
 * never replacing an earlier firing's); a cover on the clue's slide by the clue and its id.
 */
export function rankKeyNow(game: Game, session: Session, cover?: Id): string {
  if (cover && findItem(session, cover)) return rankKey({ cover });
  const asked = askedUp(session);
  if (cover && asked && [...askedSlides(asked), asked.q.answerSlide].some((s) => s?.elements.some((e) => e.id === cover)))
    return rankKey({ clue: `ask:${asked.id}`, cover });
  const ref = session.phase === 'clue' ? session.currentClue : null;
  const clue = ref ? (game.rounds[ref.round] as { categories?: { clues: { id: Id }[] }[] })?.categories?.[ref.cat]?.clues[ref.row]?.id : undefined;
  return rankKey({ clue, cover, round: session.currentRound });
}

/**
 * The 🏅 ranked covers on stage now (the slide's, then the stage's own) that are uncovered with no ranking counted for
 * them: the check before going on asks about them. Each by its heading (rankFor's: "Scenario 4", "Card 2").
 */
export function unrankedCovers(game: Game, session: Session, slide: Slide | undefined, items: SlideElement[]): { id: Id; label: string }[] {
  if (rankWhyNot(game, session)) return [];
  const own = (el: SlideElement) => (slide?.elements.includes(el) ? slide.elements : items);
  return coverablesNow(slide, items)
    .filter((el) => el.cover?.ranked && !isCovered(el, session.reveals) && !rankedNow(session, rankKeyNow(game, session, el.id)).length)
    .map((el) => ({ id: el.id, label: coverHeading(coverLabel(el, own(el))) }));
}

/** The ranking counted for `key` now, best first (tied places as ties), or [] for none. */
export function rankedNow(session: Session, key: string): Ranked[] {
  const here = new Set(session.players.map((p) => p.id));
  const events = session.scoreLog.filter((e) => !e.undone && e.rank?.key === key && here.has(e.playerId));
  if (new Set(events.map(stepOf)).size > 1) return [];
  return events
    .map((e) => ({ id: e.playerId, place: e.rank!.place }))
    .sort((a, b) => a.place - b.place)
    .map((r, i, all) => (i && all[i - 1].place === r.place ? { id: r.id, tie: true } : { id: r.id }));
}

/** A player's number pressed (or their chip clicked): placed next, or taken out if they're placed already. */
export function rankPick(order: readonly Ranked[], id: Id): Ranked[] {
  if (!order.some((r) => r.id === id)) return [...order, { id }];
  const out = order.filter((r) => r.id !== id);
  // (The first one left never ties with nobody.)
  return out.map((r, i) => (i ? r : { id: r.id }));
}

/** =: the last one placed ties with the one before (again: they don't). Nothing to tie with: unchanged. */
export function rankTie(order: readonly Ranked[]): Ranked[] {
  if (order.length < 2) return [...order];
  const last = order[order.length - 1];
  return [...order.slice(0, -1), last.tie ? { id: last.id } : { id: last.id, tie: true }];
}

/** Backspace: the last one placed comes off. */
export const rankBack = (order: readonly Ranked[]): Ranked[] => order.slice(0, -1);

/** Each placed player's place and points, as Enter would give them (round `round`'s table). */
export function rankPreview(game: Game, round: number, order: readonly Ranked[]): { id: Id; place: number; points: number }[] {
  return placementPoints(placementTable(game, round, order.length), order);
}
