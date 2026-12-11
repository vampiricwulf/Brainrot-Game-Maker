// Small rules of hosting a board game (Jeopardy-style), kept apart from Play.svelte so they can be tested: when the
// countdown stops, how score pops are worded and where they go.
import type { Pop } from '../lib/live';
import { compactPoints, formatPoints, wordSymbol, type Game, type Gain, type Id, type Player, type ScoreEvent, type Session } from '../lib/model';
import { rewardFields, rewardParts } from '../lib/rewards';
import { askedUp, currentClueInfo, nameList, partnerSteal } from '../lib/session';
import { medal, ordinal } from '../lib/rank';
import { barFields, type PlateThing } from '../lib/toolset';
import { shownStats, STAGE_VIEWER } from '../lib/visibility';

/** Who Enter / the green and red buttons act on: the picked players, or a Daily Double's player with nobody picked. */
export function pressIds(session: Session, selected: Id[]): Id[] {
  const dd = session.phase === 'clue' && session.dd?.stage === 'question' ? session.dd.playerId : undefined;
  return !selected.length && dd && session.players.some((p) => p.id === dd) ? [dd] : selected;
}

/**
 * What Enter / Shift+Enter and the green and red buttons do. 'verdict' (✔ Right / ✘ Wrong): one player on an open clue
 * at its value (or a Daily Double's question at the wager), not a partner clue unless it's a steal: the ✔ / ✘ their chip
 * gives, so the other one switches their verdict. 'add' (＋ Give / − Take): everything else (another amount, several
 * players, no clue open), on top. A question pop-up up (Session.asked) is judged as a clue is, at its worth.
 */
export function awardJob(session: Session, game: Game, ids: Id[], amount: number | null): 'verdict' | 'add' {
  if (ids.length !== 1) return 'add';
  // A question pop-up, wherever it's up: one player at its worth (none: a 0 mark, its 🎁 the prize).
  const asked = askedUp(session);
  if (asked) return (amount ?? asked.value ?? 0) === (asked.value ?? 0) ? 'verdict' : 'add';
  if (session.phase !== 'clue') return 'add';
  const info = currentClueInfo(session, game);
  const partner = info && session.partner?.clue === info.clue.id ? session.partner : null;
  const quick = session.dd?.stage === 'question' ? (session.dd.wager ?? 0) : (info?.value ?? 0);
  return (!partner || !!partnerSteal(session)) && (amount ?? quick) === quick ? 'verdict' : 'add';
}

/**
 * The countdown has done its job: a right answer during a clue (or the tiebreaker), or the answer going up. A wrong
 * answer leaves it running (someone else may still answer), unless it's from the clue's own player (a Daily Double's:
 * nobody else answers it).
 */
export function stopsTimer(phase: string, what: 'right' | 'wrong' | 'reveal', ownPlayer = false): boolean {
  if (what === 'wrong') return ownPlayer && phase === 'clue';
  return phase === 'clue' || phase === 'tiebreaker' || (what === 'reveal' && phase === 'final');
}

/**
 * An award's verdict for its pop (groupPops): an answer judged on a clue or the tiebreaker, or while a question is up to
 * judge (a question pop-up, `asked`: Session.asked, in an RPG or board game round as anywhere), or a board game turn's
 * question put away; none for the host's own adjustment otherwise.
 */
export function awardVerdict(sign: 1 | -1, phase: string, asked: boolean, turnQuestion: boolean): 'right' | 'wrong' | undefined {
  const question = phase === 'clue' || phase === 'tiebreaker' || asked || (phase === 'boardgame' && turnQuestion);
  return question ? (sign > 0 ? 'right' : 'wrong') : undefined;
}

/**
 * An award takes or gives its points as usual (false: a miss forgiven, logged as $0 with what was at stake). Under Misses
 * cost nothing (`free`), a wrong answer judged (`verdict`, awardVerdict's: ✘, a Daily Double's miss, − Deduct while a
 * question is up) takes nothing; the host's own − Deduct with no question up still does, as ✎ Set, the shop and spending.
 */
export function missCounts(sign: 1 | -1, verdict: 'right' | 'wrong' | undefined, free: boolean): boolean {
  return !(free && sign < 0 && verdict === 'wrong');
}

/**
 * Which of a partner clue's judged score changes pop on stream: a 0 is a mark in the log, not a pop, unless it came with
 * a 🎁 reward viewers see (on ✔ Got it: its words go on the pop, and on Pop.moves for a window opened after). One whose
 * reward is all 🔒 hidden doesn't, so nothing hints at it.
 */
export const partnerPops = (events: ScoreEvent[], game: Game, got: boolean): ScoreEvent[] =>
  events.filter((e) => e.delta || (got && rewardParts(game, e.gain).some((x) => !x.hidden)));

/**
 * The score pops for one award: one pop per player when one player scored, else ONE pop for the group ("Everyone
 * +$200", "Ann, Bo & Cy +$200"). Players who got a different amount (a deduction stopped at 0) get their own pops.
 * `verdict`: an answer judged (✔ / ✘), which the pop leads with; the host's own ＋ Award / − Deduct on the board has none.
 * (By the host's mark, not the points: a wrong answer at 0, with no negative scores, takes nothing and is still wrong.)
 */
export function groupPops(
  events: ScoreEvent[],
  players: Player[],
  sym: string,
  groupColor: string,
  verdict?: 'right' | 'wrong',
  game?: Game,
  session?: Session,
): Omit<Pop, 'id'>[] {
  const byDelta = new Map<number, ScoreEvent[]>();
  for (const e of events) {
    if (!players.some((p) => p.id === e.playerId)) continue;
    byDelta.set(e.delta, [...(byDelta.get(e.delta) ?? []), e]);
  }
  // (🎁 A right answer worth no points that gave a reward viewers see: no "$0", the reward's words follow the name on the
  // plates. One all 🔒 hidden keeps its "$0", as any other: never a hint that there's more.)
  const amount = (d: number, list: ScoreEvent[]) =>
    d === 0 && verdict === 'right' && game && list.every((e) => rewardParts(game, e.gain).some((x) => !x.hidden))
      ? ''
      : `${d > 0 ? '+' : ''}${formatPoints(d, sym)}`;
  const out: Omit<Pop, 'id'>[] = [];
  for (const [delta, list] of byDelta) {
    if (list.length === 1) {
      const p = players.find((x) => x.id === list[0].playerId)!;
      const a = amount(delta, list);
      // (🎁 What came with it on their plate, put on by the host for a window that didn't see it change: popWords.)
      const moves = game && verdict === 'right' ? list.flatMap((e) => gainMoves(game, p.id, e.gain, session)) : [];
      out.push({
        text: a ? `${p.name} ${a}` : p.name,
        who: p.name,
        amount: a,
        color: p.color,
        playerId: p.id,
        ...(verdict && { verdict }),
        ...(moves.length > 0 && { moves }),
      });
      continue;
    }
    const everyone = list.length === players.length && players.length > 2;
    const names = nameList(list.map((e) => players.find((p) => p.id === e.playerId)!.name));
    // Too many names to read in one pop: how many instead.
    const who = everyone ? 'Everyone' : names.length > 40 ? `${list.length} players` : names;
    const a = amount(delta, list);
    out.push({ text: a ? `${who} ${a}` : who, who, amount: a, color: groupColor, ...(verdict && { verdict }) });
  }
  return out;
}

/**
 * What a right answer's 🎁 reward (`gain`) puts on player `playerId`'s plate row, by chip, as plateMoves says a change
 * ("🎟 +2", "Mario +1"): only the tokens the row shows viewers (plateThings: on the score plates, never a host-only or
 * holder-only one, nothing with "Nothing but the score"). The host puts them on the pop (Pop.moves), so a window opened
 * or reloaded after the award (the ▭ scores window, the audience window) says them too. Give it the game as the show
 * has it (liveGame), so a token shown on the plates mid-show counts, and the show's `session`, so it's the round's
 * plates (barFields; left out: each token's tick and the game's setting).
 */
export function gainMoves(game: Game, playerId: string, gain: Gain | undefined, session?: Session): PlateMove[] {
  if (!gain) return [];
  if (!session && game.settings.plates === 'none') return [];
  const onPlates = new Set(
    (session ? barFields(game, session).filter((f) => !f.owner) : shownStats(game, STAGE_VIEWER, playerId).filter((f) => f.onPlates)).flatMap((f) =>
      f.type === 'number' ? [f.id] : [],
    ),
  );
  const out: PlateMove[] = [];
  for (const s of gain.stats ?? []) {
    const f = rewardFields(game).find((x) => x.id === s.field);
    // (Worded as its chip is: plateThings.)
    if (f && s.amount && onPlates.has(f.id)) out.push({ id: f.id, what: f.unique ? f.name : f.symbol || f.name, d: s.amount });
  }
  return out;
}

/**
 * 🏅 Rank's pops: one over each ranked player's plate, led by their medal for the first three places ("🥇 Cy +$5"); a
 * place with no points says the place ("Di 4th"). Players who sat out get none. (No new strip on the stage: the medals
 * are in the pops.)
 */
export function rankPops(events: ScoreEvent[], players: Player[], sym: string): Omit<Pop, 'id'>[] {
  const out: Omit<Pop, 'id'>[] = [];
  for (const e of events) {
    const p = players.find((x) => x.id === e.playerId);
    if (!p || !e.rank) continue;
    const m = medal(e.rank.place);
    const who = m ? `${m} ${p.name}` : p.name;
    const amount = e.delta ? `${e.delta > 0 ? '+' : ''}${formatPoints(e.delta, sym)}` : ordinal(e.rank.place);
    out.push({ text: `${who} ${amount}`, who, amount, color: p.color, playerId: p.id });
  }
  return out;
}

/**
 * Where a player's plate sits on the score bar (its centre, in stage pixels from the left), matching ScoreBar's
 * layout: plates share the width (at most 420px each with up to 4 players, 320px with more), 18px apart, centred
 * between 24px margins (the right one grows by `reserve`).
 */
export function plateCenter(count: number, index: number, reserve = 0, width = 1920): number {
  const gap = 18;
  const inner = width - 48 - reserve;
  const plate = plateWidth(count, reserve, width);
  const total = count * plate + gap * (count - 1);
  return 24 + (inner - total) / 2 + index * (plate + gap) + plate / 2;
}

/** How wide each plate on the score bar is (see plateCenter). */
export function plateWidth(count: number, reserve = 0, width = 1920): number {
  const inner = width - 48 - reserve;
  return Math.min(count <= 4 ? 420 : 320, (inner - 18 * (count - 1)) / Math.max(1, count));
}

/**
 * The plates at their full size, centred on the bar, leave `room` px (and the 24px margin) free at each end: the ▭
 * scores window's countdown fits beside them there, so they needn't move when it comes.
 */
export function platesClear(count: number, room: number, width = 1920): boolean {
  return count * plateWidth(count, 0, width) + 18 * (count - 1) <= width - 2 * (room + 24);
}

/** The Final's players whose wager is in (a ✔ on their score plate while wagers are taken; never how much). */
export function wagersIn(session: Pick<Session, 'phase' | 'finalStep' | 'final'>): string[] {
  const f = session.phase === 'final' && session.finalStep === 'wagers' ? session.final : undefined;
  return f ? f.players.filter((id) => typeof f.wagers[id] === 'number') : [];
}

/** About how wide a score is at the smallest size scores shrink to (22px): a wide digit ≈ 0.62em; ",", "." or a space ≈ 0.3em. */
const scoreWidth = (s: string) => [...s].reduce((w, c) => w + (c === ',' || c === '.' || c === ' ' ? 0.3 : 0.62), 0) * 22;

/**
 * A score as its plate shows it: the whole number when it fits at the smallest size scores shrink to, else shortened
 * ("$1.2B": cut down, never rounded up), so the number on stream is never one cut off in the middle ("$999,999,…").
 * `width` is the bar's (the scores-only window's is narrower while its countdown is up); `pad` the score's padding each
 * side (ScoreBar's .score: 24px on a pill plate, else 8px).
 */
export function plateScore(n: number, sym: string, count: number, reserve = 0, width = 1920, pad = 8): string {
  return plateForm(n, sym, count, reserve, width, pad).text;
}

/** plateScore's pick, and whether it had to leave the game's symbol off (`dropped`). */
function plateForm(n: number, sym: string, count: number, reserve: number, width: number, pad: number): { text: string; dropped: boolean } {
  // The score's room: the plate less its borders (4px a side), its padding and the 4px kept for the digits' shadow.
  const room = plateWidth(count, reserve, width) - 12 - 2 * pad;
  // Shorter and shorter until one fits (many players: narrow plates): "1,200 pts" → "1,200" → "1.2K" → "1K". A word
  // symbol goes before any digits do; "$" only at the very end.
  const word = wordSymbol(sym);
  const bare = word ? '' : sym;
  const forms = [
    formatPoints(n, sym),
    formatPoints(n, bare),
    compactPoints(n, sym, 1000),
    compactPoints(n, bare, 1000),
    compactPoints(n, bare, 1000, 0),
    compactPoints(n, '', 1000, 0),
  ];
  let k = forms.findIndex((s) => scoreWidth(s) <= room);
  if (k < 0) k = forms.length - 1;
  // (Forms 0 and 2 have a word symbol; forms 0-4 a front one: "$", "R$", "🧠".)
  return { text: forms[k], dropped: !!sym.trim() && (word ? k !== 0 && k !== 2 : k === forms.length - 1) };
}

/**
 * Every plate's score on one bar (as plateScore), with the symbol on all of them or on none, so the bar reads as one
 * set ("1.2K | 800 | 2K", not "$1K | 800 | $2K"): once one plate has to drop it, they all do, each keeping the digits
 * that fit.
 */
export function plateScores(scores: number[], sym: string, reserve = 0, width = 1920, pad = 8, extras = 0): string[] {
  const count = scores.length + extras;
  const own = scores.map((n) => plateForm(n, sym, count, reserve, width, pad));
  // (By the form each plate picked, not by its text matching the no-symbol one: with a symbol of two or more characters
  // "R$1K" can be too wide where "1.2K" fits, so a plate showing "1K" differs from its plain "1.2K".)
  if (!own.some((f) => f.dropped)) return own.map((f) => f.text);
  return scores.map((n) => plateScore(n, '', count, reserve, width, pad));
}

// ---------- The plates' thin row (tokens and Yes/no stats on the score plates) ----------

/**
 * How tall the thin row of tokens on a score plate is (px): taken from the score's room, so the score bar
 * (and the stage) keep their size. Only there when some plate has something to show.
 */
export const PLATE_ROW = 22;

/** The gap between two chips on the row (px). */
const CHIP_GAP = 4;

/**
 * About how wide a chip on the row is (px, at its 16px): a token's picture (`icon`) is the row's height, with its count
 * or name after it; text ≈ 0.6em a character, an emoji 1.25em, a space 0.3em; 3px of padding a side.
 */
export function chipWidth(text: string, icon = false): number {
  const w = [...text].reduce((n, c) => n + (c === ' ' ? 5.1 : (c.codePointAt(0) ?? 0) > 0x2000 ? 21.25 : 10.2), 0);
  return 6 + (icon ? PLATE_ROW + (text ? 2 : 0) : 0) + w;
}

/** The room for a plate's row: its width less its borders (4px a side) and the score's padding (`pad` a side). */
export function plateRowRoom(count: number, reserve = 0, width = 1920, pad = 8): number {
  return plateWidth(count, reserve, width) - 8 - 2 * pad;
}

/**
 * How many of a plate's chips (their widths, in order) its row shows in `room` px, and how many go into the "+N" chip
 * after them (none when they all fit).
 */
export function plateRow(widths: number[], room: number): { shown: number; more: number } {
  const used = (k: number) => widths.slice(0, k).reduce((n, w) => n + w, 0) + CHIP_GAP * Math.max(0, k - 1);
  if (used(widths.length) <= room) return { shown: widths.length, more: 0 };
  for (let k = widths.length - 1; k >= 0; k--) {
    const more = widths.length - k;
    if (used(k) + (k ? CHIP_GAP : 0) + chipWidth(`+${more}`) <= room) return { shown: k, more };
  }
  return { shown: 0, more: widths.length };
}

/** The id of a headline round's score on the plates' row (ScoreBar puts it first, as a chip: "$200"). */
export const SCORE_CHIP = '·score';

/**
 * A chip as the "+N" list and its tooltip say it: a token's chip words ("🎟 2", one of a kind's name), a ticked Yes/no
 * stat's name, a headline round's score with its name ("Score $200").
 */
export const plateWord = (t: PlateThing): string => (t.id === SCORE_CHIP ? `Score ${t.text}` : t.text);

/**
 * What a plate's "+N" stands for: its chips past the `shown` ones its row has room for (only what viewers may see on
 * the plates: no secret), and the "+N" chip's tooltip ("3 more: Mario, 🎟 2, Crown", and on the host's copy, where a
 * click opens them as a list, ". Click for the list"). Nothing past them: no tooltip.
 */
export function plateRest(list: PlateThing[], shown: number, opens = false): { rest: PlateThing[]; title: string } {
  const rest = list.slice(shown);
  if (!rest.length) return { rest, title: '' };
  return { rest, title: `${rest.length} more: ${rest.map(plateWord).join(', ')}${opens ? '. Click for the list' : ''}` };
}

/**
 * The coin blip: what changed on a plate's row since it last showed, by chip (a token's id) and by how much (+1, −2; a
 * chip come in counts all it brings). Nothing the first time the row shows (`before` undefined),
 * nor for a chip that went (its plate just loses it).
 */
export function rowBlips(before: Record<string, number> | undefined, after: Record<string, number>): Record<string, number> {
  if (!before) return {};
  const out: Record<string, number> = {};
  for (const [id, n] of Object.entries(after)) {
    const d = n - (before[id] ?? 0);
    if (d) out[id] = d;
  }
  return out;
}

/** What a plate's row counts, by chip (a token's id; a ticked Yes/no stat counts nothing): what rowBlips compares. */
export function plateCounts(list: PlateThing[]): Record<string, number> {
  return Object.fromEntries(list.flatMap((t) => (t.kind === 'token' ? [[t.id, t.n]] : [])));
}

/** At most this many changes are said at once on a plate ("🎟 +1 · Mario +1"): more would run past it. */
export const PLATE_PARTS_MAX = 2;

/** One chip on a plate's row that changed: its id, its words ("🎟", "Mario") and by how much. */
export interface PlateMove {
  id: string;
  what: string;
  d: number;
}

/**
 * A plate row's changes, by chip, against what it counted before (`before`; undefined: the row's first showing, so
 * nothing). Built only from the row as viewers see it (plateThings: never a host-only or holder-only token).
 * `skip`: a chip not said (the round's headline token: the plate's big number already counts it up).
 */
export function plateMoves(before: Record<string, number> | undefined, list: PlateThing[], skip?: string): PlateMove[] {
  const out: PlateMove[] = [];
  for (const [id, d] of Object.entries(rowBlips(before, plateCounts(list)))) {
    if (id === skip) continue;
    const t = list.find((x) => x.id === id);
    const what = t?.kind === 'token' ? t.what : '';
    if (what) out.push({ id, what, d });
  }
  return out;
}

/**
 * Changes in words, for a pop and the phone's line: "🎟 +1" (a token by its symbol, else its name), "Mario +1" (one of a
 * kind by its name), "−" for a fall. The same chip changed more than once counts once, by all it moved (a ＋1 then its Ctrl+Z:
 * nothing). At most PLATE_PARTS_MAX, the newest.
 */
export function moveWords(moves: PlateMove[]): string[] {
  return netWords(moves).slice(-PLATE_PARTS_MAX);
}

function netWords(moves: PlateMove[]): string[] {
  const net = new Map<string, PlateMove>();
  for (const m of moves) {
    const was = net.get(m.id);
    net.delete(m.id);
    net.set(m.id, { ...m, d: (was?.d ?? 0) + m.d });
  }
  return [...net.values()].filter((m) => m.d).map((m) => `${m.what} ${m.d > 0 ? '+' : '−'}${Math.abs(m.d)}`);
}

/** A plate row's changes in words (plateMoves, moveWords): at most PLATE_PARTS_MAX. */
export function plateParts(before: Record<string, number> | undefined, list: PlateThing[], skip?: string): string[] {
  return netWords(plateMoves(before, list, skip)).slice(0, PLATE_PARTS_MAX);
}
