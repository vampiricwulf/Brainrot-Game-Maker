// The shared toolset every game mode can use (games-maker spec §5.1): player stats and tokens, shops and the action log
// that makes all of it undoable. Pure functions over Game + Session, like session.ts. (tokens.ts is the UI's one way in
// to tokens: it builds on what's here.)
import {
  buzzKey,
  answerShowing,
  applyScore,
  backToBoard,
  clueMarks,
  clueSaid,
  finalNext,
  findClueRef,
  inSteps,
  revealsFollowRoster,
  score,
  startFinal,
  stashFinal,
  stepOf,
  toggleReveal,
  wagerTile,
  wagerView,
} from './session';
import {
  formatPoints,
  getClue,
  isWagerTile,
  newId,
  ownerKey,
  type Action,
  type ActionEvent,
  type BoardSpace,
  type ClueRef,
  type FinalState,
  type Game,
  type GameSettings,
  type Mover,
  type OpenClue,
  type PartnerState,
  type PlayedWager,
  type RevealKey,
  type Reveals,
  ROUND_RULES,
  type Round,
  type RoundRules,
  type ScoreEvent,
  type Screen,
  type Session,
  type Shop,
  type SlideElement,
  type StatField,
  type StatValue,
  type Wearable,
  type WorldMap,
} from './model';
import { slideHolder } from './stageitems';
import { revealSlice, slicePrefix } from './hidden';
import { dropOverCards, wireId } from './sentcards';
import { gainParts } from './gains';
import type { UndoStep } from './timeline';
import type { Problem } from './validate';
import { floored, type ScoreSource } from './rules';
import { nextInTurn, pickerAfterClose, turnOrderOf } from './picker';
import {
  authored,
  authoredTokenLabel,
  fitOwnerAudience,
  HOST_VIEWER,
  liveGame,
  MASK,
  PANEL_VIEWER,
  baseGame,
  shownChoice,
  STAGE_VIEWER,
  statSeenBy,
  tokenHeading,
  tokenWords,
  type Viewer,
} from './visibility';

export { ownerKey };

// ---------- Stats and tokens ----------

export function statFields(game: Game): StatField[] {
  return game.statFields ?? [];
}

/** The stats and tokens each player (or team) has their own of. */
export function playerFields(game: Game): StatField[] {
  return statFields(game).filter((f) => !f.owner);
}

/** The game's and opponents' tokens: one value each, whoever it's changed for (kept under GAME_OWNER). */
export function gameFields(game: Game): StatField[] {
  return statFields(game).filter((f) => !!f.owner);
}

/**
 * The tokens each player (or team) holds their own of: what a shop can charge, Convert offers and a question can
 * give (a game's or opponent's token is no one player's).
 */
export function playerTokens(game: Game): StatField[] {
  return playerFields(game).filter((f) => f.type === 'number');
}

/** A new token's colors, in turn (white blends into the plates). */
const TOKEN_COLORS = ['#f58231', '#3cb44b', '#4363d8', '#911eb4', '#f032e6', '#46f0f0', '#e6194b', '#ffe119'];
/** The color a token added now gets: the first one no token or stat has yet. */
export function nextTokenColor(game: Pick<Game, 'statFields'>): string {
  const used = new Set((game.statFields ?? []).map((x) => x.color?.toLowerCase()));
  return TOKEN_COLORS.find((c) => !used.has(c)) ?? TOKEN_COLORS[(game.statFields?.length ?? 0) % TOKEN_COLORS.length];
}

export function newStatField(name: string, type: StatField['type'] = 'number'): StatField {
  return {
    id: newId(),
    name,
    type,
    start: type === 'number' ? 0 : type === 'checkbox' ? false : type === 'tags' ? [] : '',
    audience: 'sheet',
    display: 'counter',
  };
}

/** A token held like a thing (seen on the player sheet, from 0, never below). */
const held = (name: string, symbol: string, more: Partial<StatField> = {}): StatField => ({
  ...newStatField(name),
  min: 0,
  symbol,
  audience: 'sheet',
  ...more,
});

/**
 * Ready-made tokens, then stats, offered in 💠 Tokens & stats (`token`: one for the Tokens list). Gold stays the second
 * (samples.ts). Each says whether it's On the plates: Tickets, Lives, a Potion, a Character, the Pot and a boss's HP
 * always; HP, Power, Gold and Status (an RPG's, a board game's) only for a game with an RPG or board game round
 * (`world`), so a quiz's plates stay as they were.
 */
export const STAT_PRESETS: { label: string; token: boolean; make: (world?: boolean) => StatField }[] = [
  {
    label: '🎟 Tickets (on the plates)',
    token: true,
    make: () => ({ ...newStatField('Tickets'), min: 0, symbol: '🎟', color: '#f58231', neverDown: true, onPlates: true }),
  },
  { label: '🪙 Gold', token: true, make: (world) => worldPlates({ ...newStatField('Gold'), start: 10, min: 0, symbol: '🪙', color: '#ffcc00' }, world) },
  {
    label: '❤ Lives (hearts, on the plates)',
    token: true,
    make: () => ({ ...newStatField('Lives'), start: 3, min: 0, max: 3, display: 'hearts', color: '#e6194b', onPlates: true }),
  },
  {
    label: '❤ HP (bar, 0–10)',
    token: true,
    make: (world) => worldPlates({ ...newStatField('HP'), start: 10, min: 0, max: 10, display: 'bar', color: '#e6194b' }, world),
  },
  { label: '💪 Power', token: true, make: (world) => worldPlates({ ...newStatField('Power'), start: 1 }, world) },
  { label: '🧪 Potion', token: true, make: () => held('Potion', '🧪', { price: 5, spendCost: 1, onPlates: true }) },
  { label: '⛑ Helmet (worn)', token: true, make: () => held('Helmet', '⛑', { price: 10, spendCost: 0, wearable: { slot: 'head' } }) },
  { label: '⚔ Sword (worn)', token: true, make: () => held('Sword', '⚔', { price: 8, spendCost: 0, wearable: { slot: 'hand' } }) },
  {
    label: '🍄 Character (one of a kind, with a picture)',
    token: true,
    make: () => held('Character', '🍄', { max: 1, unique: true, onPlates: true }),
  },
  {
    label: '🏦 Pot (the game’s)',
    token: true,
    make: () => ({ ...newStatField('Pot'), min: 0, symbol: '🏦', color: '#ffcc00', owner: 'game', onPlates: true }),
  },
  {
    label: '👹 Boss HP (an opponent’s)',
    token: true,
    make: () => ({
      ...newStatField('HP'),
      start: 20,
      min: 0,
      max: 20,
      display: 'bar',
      color: '#911eb4',
      owner: 'opponent',
      opponent: 'The Boss',
      onPlates: true,
    }),
  },
  { label: '🏷 Status (tags)', token: false, make: (world) => worldPlates(newStatField('Status', 'tags'), world) },
  { label: '📝 Class (text)', token: false, make: () => ({ ...newStatField('Class', 'text'), audience: 'sheet' }) },
];

/** A preset an RPG's or board game's cards show: On the plates in a game with such a round (`world`). */
function worldPlates(f: StatField, world: boolean | undefined): StatField {
  if (world) f.onPlates = true;
  return f;
}

/** Whether a game has an RPG or board game round (whose cards show the plates' tokens and stats). */
export const hasWorldRound = (game: Game): boolean => game.rounds.some((r) => r.mode === 'rpg' || r.mode === 'boardgame');

/** What only a token has (a number): a stat of another kind has none of it. */
const TOKEN_KEYS = ['icon', 'description', 'hostNotes', 'price', 'wearable', 'onUse', 'spendCost', 'unique'] as const;
/** What only a player's token can have (tokens spec §3): a game's or an opponent's is never worn, spent, sold or one of a kind. */
const PLAYER_ONLY = ['price', 'wearable', 'onUse', 'spendCost', 'unique'] as const;

/**
 * A stat's kind changed (the editor's Kind): its start, and the players' own starts, were of the old kind (10 gold would
 * start every player ticked as a Yes/no), so they go back to the new kind's default; and what the new kind can't have
 * goes, as loading the game would drop it (never goes down and a token's own fields: numbers). On the plates stays:
 * any kind can be (text and tags on the cards).
 */
export function setStatType(game: Game, f: StatField, type: StatField['type']): void {
  if (type === f.type) return;
  f.type = type;
  delete f.start;
  for (const p of game.players) if (p.stats && f.id in p.stats) delete p.stats[f.id];
  if (type !== 'number') {
    delete f.neverDown;
    for (const k of TOKEN_KEYS) delete f[k];
  }
}

/**
 * Whose a token is (the editor's Owner): each player's or team's own (`undefined`), the game's, or an opponent's. Only an
 * opponent's keeps a name. A game's or an opponent's (one value, nobody's to spend) loses what only a player's can have
 * (worn, spent, sold, one of a kind, only its holder seeing it); a shop that charged it charges points, and none sells it.
 */
export function setStatOwner(game: Game, f: StatField, owner: StatField['owner']): void {
  if (owner) f.owner = owner;
  else delete f.owner;
  if (owner !== 'opponent') delete f.opponent;
  if (!owner) return;
  for (const k of PLAYER_ONLY) delete f[k];
  fitOwnerAudience(f);
  for (const s of game.shops ?? []) {
    if (s.currency === f.id) s.currency = SCORE_CURRENCY;
    if (s.stock.some((x) => x.item === f.id)) s.stock = s.stock.filter((x) => x.item !== f.id);
  }
}

function defaultValue(f: StatField): StatValue {
  // (One of a kind starts with nobody: a Start of 1 would give every player one.)
  if (f.type === 'number' && f.unique && !f.owner) return 0;
  if (f.start !== undefined) return Array.isArray(f.start) ? [...f.start] : f.start;
  return f.type === 'number' ? 0 : f.type === 'checkbox' ? false : f.type === 'tags' ? [] : '';
}

/**
 * A player's value for a field: set during the game, else the game's value for them, else the field's start. A game or
 * opponent token has one value, whoever it's asked for (a player's own start doesn't count).
 */
export function statValue(game: Game, session: Session, playerId: string, field: StatField): StatValue {
  const base = baseValue(game, session, playerId, field);
  // 🎁 What questions gave them (ScoreEvent.gain), worked out from the score log: an Undo takes it back with the points.
  const g = field.type === 'number' && !field.owner ? gainSum(session, playerId, field.id) : 0;
  return g ? (Number(base) || 0) + g : base;
}

/** A player's value for a field before what questions gave them (statValue less gainSum). */
function baseValue(game: Game, session: Session, playerId: string, field: StatField): StatValue {
  const v = session.stats?.[ownerKey(field, playerId)]?.[field.id];
  if (v !== undefined) return v;
  if (field.type === 'number' && field.unique && !field.owner) return uniqueStarter(game, field) === playerId ? 1 : 0;
  const t = field.owner ? undefined : game.players.find((p) => p.id === playerId)?.stats?.[field.id];
  return t !== undefined ? t : defaultValue(field);
}

/**
 * Who starts with one-of-a-kind token `f` (± Starting values): the first player in the game's list given 1 or more of
 * it, and nobody else (one in the whole game); none: undefined.
 */
export function uniqueStarter(game: Pick<Game, 'players'>, f: Pick<StatField, 'id'>): string | undefined {
  return game.players.find((p) => Number(p.stats?.[f.id]) >= 1)?.id;
}

/**
 * 🎁 How much the questions a player got right added to token `fieldId` (ScoreEvent.gain), over the score changes still
 * counted. 0 with none.
 */
export function gainSum(session: Pick<Session, 'scoreLog' | 'droppedGains' | 'cutGains'>, playerId: string, fieldId: string): number {
  let n = 0;
  for (const e of session.scoreLog) {
    if (e.undone || e.playerId !== playerId || !e.gain?.stats) continue;
    for (const g of gainParts(session, e)) if (g.field === fieldId) n += g.amount;
  }
  return n;
}

export { gainParts } from './gains';

export function statNumber(game: Game, session: Session, playerId: string, field: StatField): number {
  const v = statValue(game, session, playerId, field);
  return typeof v === 'number' ? v : Number(v) || 0;
}

/** The most of a token anyone holds: its max; a one-of-a-kind token's, 1. */
export function tokenMax(f: Pick<StatField, 'max' | 'unique'>): number | undefined {
  return f.unique ? Math.min(f.max ?? 1, 1) : f.max;
}

function clampNum(field: StatField, n: number): number {
  if (field.min !== undefined) n = Math.max(field.min, n);
  const max = tokenMax(field);
  if (max !== undefined) n = Math.min(max, n);
  return n;
}

/** The value a field keeps when set to `value` (a number within its min and max). */
export function clampStat(field: StatField, value: StatValue): StatValue {
  return field.type === 'number' ? clampNum(field, Number(value) || 0) : value;
}

export function setStat(session: Session, playerId: string, field: StatField, value: StatValue): void {
  putStat(session, playerId, field, clampStat(field, value));
}

/**
 * Store a value as it is (not kept within the field's min and max), where the field keeps it (ownerKey). A player's
 * token they now have fewer of than they wear: the ones they don't wear went first (Session.worn).
 */
export function putStat(session: Session, playerId: string, field: StatField, v: StatValue): void {
  const key = ownerKey(field, playerId);
  if (field.type === 'number' && !field.owner) fitWorn(session, playerId, field.id, Number(v) || 0);
  // (What questions gave is kept in the score log: only the rest is stored. See statValue.)
  const g = field.type === 'number' && !field.owner ? gainSum(session, playerId, field.id) : 0;
  if (g) v = (Number(v) || 0) - g;
  // Assign first, then read back: with Svelte state proxies, `(x ??= {})[k] = v` would write into the raw object.
  session.stats ??= {};
  session.stats[key] ??= {};
  session.stats[key][field.id] = v;
}

/**
 * Add to a number stat (clamped to its min/max). One already past them (a shop's "Buy anyway" took it below its min,
 * a sale above its max) isn't pulled back by a change the other way: it moves by the change, just never further out.
 * `source`: where the change comes from (the host's ± by default): one that never goes down from play isn't lowered
 * by judging or a rule (rules.ts floored). Returns the change actually made.
 */
export function addStat(game: Game, session: Session, playerId: string, field: StatField, delta: number, source: ScoreSource = 'host'): number {
  const before = statNumber(game, session, playerId, field);
  if (field.type !== 'number') return 0;
  const lo = Math.min(field.min ?? -Infinity, before);
  const hi = Math.max(tokenMax(field) ?? Infinity, before);
  const after = Math.min(hi, Math.max(lo, before + floored(Number(delta) || 0, before, field, source)));
  // No change, no write: a stat still at its start value isn't stored, and storing it would count as a change
  // (a spend would cost for nothing, and + at the max would log a step).
  if (after === before) return 0;
  putStat(session, playerId, field, after);
  return after - before;
}

/** How much a player's number stat can still go up before its max (Infinity with no max). */
export function statRoom(game: Game, session: Session, playerId: string, field: StatField): number {
  const max = tokenMax(field);
  return max === undefined ? Infinity : Math.max(0, max - statNumber(game, session, playerId, field));
}

// ---------- Worn tokens and one of a kind ----------

/** How many of a token a player wears (Session.worn): never more than they have. */
export function wornCount(game: Game, session: Session, playerId: string, f: StatField): number {
  const w = session.worn?.[playerId]?.[f.id] ?? 0;
  return w > 0 ? Math.max(0, Math.min(w, statNumber(game, session, playerId, f))) : 0;
}

/** Store how many of token `id` a player wears (0: none, left out). */
export function setWorn(session: Session, playerId: string, id: string, n: number): void {
  const k = Math.max(0, Math.floor(n) || 0);
  if (!k) {
    const row = session.worn?.[playerId];
    if (!row || !(id in row)) return;
    delete row[id];
    if (!Object.keys(row).length) delete session.worn![playerId];
    if (!Object.keys(session.worn!).length) delete session.worn;
    return;
  }
  session.worn ??= {};
  session.worn[playerId] ??= {};
  session.worn[playerId][id] = k;
}

/** A player has `count` of token `id` now: they wear no more than that (the ones not worn go first). */
function fitWorn(session: Session, playerId: string, id: string, count: number): void {
  const w = session.worn?.[playerId]?.[id];
  if (w !== undefined && w > Math.max(0, count)) setWorn(session, playerId, id, count);
}

/**
 * Who holds one-of-a-kind token `f` now, other than `except` (a player's id; none: undefined). A player taken out of the
 * game (removedPlayers) still holds theirs: it stays taken until they come back, so it's never two once they do.
 */
export function uniqueHolder(game: Game, session: Session, f: StatField, except?: string): string | undefined {
  if (!f.unique || f.owner) return undefined;
  return everyone(session).find((p) => p.id !== except && statNumber(game, session, p.id, f) >= 1)?.id;
}

/** The players in the game and those taken out of it (who keep what they hold). */
const everyone = (session: Pick<Session, 'players' | 'removedPlayers'>) => [...session.players, ...(session.removedPlayers ?? [])];

/** A holder's name, in the game or taken out of it ("Someone": gone). */
export const holderName = (session: Pick<Session, 'players' | 'removedPlayers'>, id: string): string =>
  everyone(session).find((p) => p.id === id)?.name ?? 'Someone';

/**
 * A one-of-a-kind token someone else holds, as a reward, a shop or a button that would give it says it isn't given
 * ("Bob has Mario: not given"; for `viewer`, one it doesn't see: "a token: not given"). Null when it can be given.
 */
export function uniqueSkip(game: Game, session: Session, f: StatField, to: string, viewer: Viewer = HOST_VIEWER): string | null {
  const holder = uniqueHolder(game, session, f, to);
  if (!holder) return null;
  if (!statSeenBy(f, viewer, holder)) return 'a token: not given';
  return `${holderName(session, holder)} has ${f.name}: not given`;
}

/** The color a stat shows in on the stats strip: its own, else red for a bar or hearts, else the strip's white. */
export function statColor(f: StatField): string {
  return f.color ?? (f.type === 'number' && ((f.display === 'bar' && f.max) || f.display === 'hearts') ? '#e6194b' : '#ffffff');
}

export function formatStat(field: StatField, v: StatValue): string {
  if (Array.isArray(v)) return v.join(', ');
  if (typeof v === 'boolean') return v ? '✔' : '✘';
  if (field.type === 'number')
    return `${field.symbol ?? ''}${Number(v).toLocaleString()}${field.max !== undefined && field.display === 'bar' ? ` / ${field.max}` : ''}`;
  return String(v);
}

// ---------- On the score plates (Forge Phase 1) ----------

/** What a game or opponent token is called on its chip, its plate and its menu: "Pot", "The Boss: HP". */
export const counterName = (f: StatField): string => (f.owner === 'opponent' && f.opponent ? `${f.opponent}: ${f.name}` : f.name);

/**
 * The round whose plates show now (the bar): the round being played on a board, in a clue, in an RPG or board game
 * round and in the Final; none on slides, at the tiebreaker or the end, which follow the game's setting.
 */
export function barRound(game: Game, session: Session): Round | undefined {
  if (session.phase === 'slides' || session.phase === 'tiebreaker' || session.phase === 'end') return undefined;
  return game.rounds[session.currentRound];
}

/** A round's own plates (RoundRules.plates), only where its kind of round has them. */
export const ownPlates = (round: Round | undefined): RoundRules['plates'] =>
  round && ROUND_RULES[round.mode]?.includes('plates') ? (round as RoundRules).plates : undefined;

/**
 * What round `round`'s plates carry, as the game has it (without the show's 👁 choices): 'none' for nothing but the
 * score (its own, or the game's when it has none), else the tokens and stats on them in the game's order, players' and
 * the game's or opponents', only those viewers see (never a 🔒 one, nor one that's gone): its own list, else each one's
 * On the plates tick, in every kind of round. No `round` (slides, the tiebreaker, the end): the game's.
 */
export function roundPlates(game: Game, round: Round | undefined): 'none' | StatField[] {
  const own = ownPlates(round);
  if (own === 'none') return 'none';
  if (own) return statFields(game).filter((f) => own.includes(f.id) && statSeenBy(f, STAGE_VIEWER));
  return defaultPlates(game);
}

/**
 * What the plates carry in a round with no choice of its own, as the game has it (roundPlates): 'none' with the game's
 * "Nothing but the score", else the tokens and stats ticked On the plates that viewers see.
 */
export function defaultPlates(game: Game): 'none' | StatField[] {
  if (game.settings.plates === 'none') return 'none';
  return statFields(game).filter((f) => f.onPlates && statSeenBy(f, STAGE_VIEWER));
}

/**
 * Every token and stat on the plates now (the bar: a board's thin plates, an RPG or board game round's cards, the ▭
 * window), players' and the game's or opponents', in the game's order, as viewers see them (never a 🔒 one: a 🔒 token is
 * only there once the host shows it, which makes it everyone's for the show) and as the show has them (liveGame): what
 * the round shows (roundPlates), then each token the host showed on the plates (👁, Session.shown), never one hidden
 * from them. Nothing but the score: none, and no 👁 either.
 */
export function barFields(game: Game, session: Session): StatField[] {
  const round = barRound(game, session);
  const base = roundPlates(baseGame(game), round);
  if (base === 'none') return [];
  const ids = new Set(base.map((f) => f.id));
  // (The show's own made-up tokens ticked On the plates, as for the game's, where the round has no list of its own.)
  if (!ownPlates(round)) for (const f of session.madeUp ?? []) if (f.onPlates) ids.add(f.id);
  const shown = session.shown ?? {};
  return statFields(liveGame(game, session)).filter((f) => shown[f.id] !== false && (shown[f.id] === true || ids.has(f.id)) && statSeenBy(f, STAGE_VIEWER));
}

/** Whether the plates show nothing but the score now (the round's own 'none', or the game's with no choice of its own). */
export const barSaysNothing = (game: Game, session: Session): boolean => roundPlates(baseGame(game), barRound(game, session)) === 'none';

/**
 * One chip on a player's score plate's thin row: a token on the plates ("🎟 2", "Mario" for one of a kind), or a ticked
 * Yes/no stat on them, by its name. `what`: the token as a change to it is said ("🎟", "Mario").
 */
export type PlateThing =
  | { kind: 'token'; id: string; what: string; text: string; n: number; icon?: string; color?: string; unique?: true }
  | { kind: 'stat'; id: string; text: string; color?: string };

/**
 * Whether a token's chip shows when its holder has none: a plain count (🎟 0, hearts or a bar at 0) does; a token held
 * like a thing (one that's spent, worn, sold or one of a kind: a Potion, a Helmet, Mario) only while they hold some.
 */
export function chipAtZero(f: StatField): boolean {
  if (f.display === 'hearts' || f.display === 'bar') return true;
  return !f.unique && !f.wearable && f.spendCost === undefined && !f.onUse?.length && f.price === undefined;
}

/**
 * What player `playerId`'s score plate shows on its thin row, as viewers see it (the plates are on stream, so the
 * stage's eyes even in the host's own window), as the show has the tokens: the players' tokens and Yes/no stats on the
 * plates now (barFields), in the game's order (not `skip`, the round's headline). Never a host-only or holder-only one,
 * nor a game or opponent token (those have plates of their own), nor text or tags (the thin plates have no room for
 * words: the cards show them).
 */
export function plateThings(game: Game, session: Session, playerId: string, skip?: string): PlateThing[] {
  const live = liveGame(game, session);
  const out: PlateThing[] = [];
  for (const f of barFields(game, session)) {
    if (f.owner || f.id === skip) continue;
    if (f.type === 'checkbox') {
      if (statValue(live, session, playerId, f)) out.push({ kind: 'stat', id: f.id, text: f.name, color: f.color });
      continue;
    }
    if (f.type !== 'number') continue;
    const n = statNumber(live, session, playerId, f);
    // (A token made up during the show is on a plate only while that player holds some, as on their card: chipShown.)
    if (n === 0 && (!chipAtZero(f) || session.madeUp?.some((m) => m.id === f.id))) continue;
    const what = f.unique ? f.name : f.symbol || f.name;
    out.push({
      kind: 'token',
      id: f.id,
      what,
      text: f.unique ? f.name : `${what} ${n.toLocaleString()}`,
      n,
      ...(f.icon ? { icon: f.icon } : {}),
      ...(f.color ? { color: f.color } : {}),
      ...(f.unique ? { unique: true as const } : {}),
    });
  }
  return out;
}

/**
 * The round's headline token (RoundRules.headline): the big number on the plates (and the stats strip) in place of
 * the score, which goes onto the plates' row. Only a token each player has their own of, that viewers see (as the show
 * has it: liveGame); never on the Final, the tiebreaker or the end screen. (Who wins still goes by the score:
 * standings() doesn't change.)
 */
export function headlineField(game: Game, session: Session): StatField | undefined {
  if (session.phase === 'final' || session.phase === 'tiebreaker' || session.phase === 'end') return undefined;
  const id = (game.rounds[session.currentRound] as RoundRules | undefined)?.headline;
  const f = id ? playerFields(liveGame(game, session)).find((x) => x.id === id) : undefined;
  return f?.type === 'number' && statSeenBy(f, STAGE_VIEWER) ? f : undefined;
}

/**
 * The players' tokens and stats on an RPG or board game round's cards (the stats strip): the players' ones on the
 * plates now (barFields), text and tags too, but the round's headline (the cards' big number). The game's and
 * opponents' tokens have cards of their own (gamePlates).
 */
export function cardFields(game: Game, session: Session): StatField[] {
  const head = headlineField(game, session)?.id;
  return barFields(game, session).filter((f) => !f.owner && f.id !== head);
}

/**
 * The game's and opponents' tokens on the plates now (barFields): each a plate of its own after the players' (🏦 Pot,
 * 👹 The Boss), or a card of its own on the stats strip, as viewers see them (never a host-only one).
 */
export function gamePlates(game: Game, session: Session): StatField[] {
  return barFields(game, session).filter((f) => !!f.owner && (f.type === 'number' || f.type === 'checkbox'));
}

/**
 * Whether token `id` is on the plates now, as the show has it (the 👁 menu's word: Show on the plates, or Hide from
 * them). With nothing but the score on the plates: whether the host showed it (it's on them again where they show
 * tokens), so a token shown can still be hidden.
 */
export function onPlatesNow(game: Game, session: Session, id: string): boolean {
  if (barSaysNothing(game, session)) return session.shown?.[id] === true;
  return barFields(game, session).some((f) => f.id === id);
}

/**
 * 👁 Show a token on the plates for this show, or hide it from them (tokens spec §6), as one step: a host-only or
 * holder-only one is seen on the player sheet too then. For every holder, never written to the game. Its step names it
 * ("Showed 💍 Cursed ring on the plates"); its quiet words never do for one viewers don't all see as the game has it
 * ("Showed 🔒 Token 2 on the plates"), since a redo row or a toast says them later. `after` runs
 * inside the step, once the token is shown or hidden (the piles of it dropped during the show). Returns whether anything
 * changed.
 */
export function setShown(game: Game, session: Session, tokenId: string, show: boolean, after?: () => void): boolean {
  const f = statFields(liveGame(game, session)).find((x) => x.id === tokenId && x.type === 'number');
  if (!f || onPlatesNow(game, session, tokenId) === show) return false;
  // (Kept only where it isn't what the round shows anyway: what it shows without the show's choice for this token.)
  const others = { ...session.shown };
  delete others[tokenId];
  const choice = shownChoice(onPlatesNow(game, { ...session, shown: others }, tokenId), show);
  const say = (what: string) => (show ? `Showed ${what} on the plates` : `Hid ${what} from the plates`);
  const label = authoredTokenLabel(game, f, PANEL_VIEWER);
  logged(
    session,
    say(tokenHeading(f)),
    () => {
      session.shown ??= {};
      if (choice === undefined) delete session.shown[tokenId];
      else session.shown[tokenId] = choice;
      if (!Object.keys(session.shown).length) delete session.shown;
      // (What else follows it, in the same step: the piles of it dropped during the show.)
      after?.();
    },
    undefined,
    say(label === f.name ? tokenHeading(f) : label),
  );
  return true;
}

// ---------- 🎁 Rewards spent before they stopped counting ----------

/**
 * 🎁 Question rewards that stopped counting (undone, switched, turned off in 📜 Log, moved by Give to…) once the player
 * had spent some of them: what they no longer have isn't taken back. Their count stays at its min, and the shortfall
 * goes into the stored value (Session.keptGains, by score event); once the reward counts again, exactly that comes back
 * off. Run it after anything that changes what counts (as play's effect does); it's idempotent. Returns notes for the
 * host ("Ann had spent 1 🗝 Key: not taken back"), in `viewer`'s words.
 */
export function settleGains(game: Game, session: Session, viewer: Viewer = PANEL_VIEWER): string[] {
  const notes: string[] = [];
  const live = liveGame(game, session);
  const token = (id: string) => playerTokens(live).find((f) => f.id === id);
  // A reward that stopped counting (or is gone) is judged afresh when it counts again: the parts left out of it to keep
  // one of a kind one (settleUnique) or a player within a max (settleMax) come back with it.
  for (const k of ['droppedGains', 'cutGains'] as const) {
    for (const id of Object.keys(session[k] ?? {})) {
      const e = session.scoreLog.find((x) => x.id === id);
      if (!e || e.undone) delete session[k]![id];
    }
    if (session[k] && !Object.keys(session[k]).length) delete session[k];
  }
  // Counting again (or gone from the log): what was written in comes back off, and what it took off them is worn again.
  // (Those counting again: their one-of-a-kind parts are the first left out, below.)
  const back = new Set<string>();
  for (const [id, k] of Object.entries(session.keptGains ?? {})) {
    const e = session.scoreLog.find((x) => x.id === id);
    if (e?.undone) continue;
    if (e) {
      back.add(id);
      for (const s of k.stats) {
        const f = token(s.field);
        if (f) storeBase(session, k.player, f, (Number(baseValue(live, session, k.player, f)) || 0) - s.amount);
      }
      // (No more than they have: the last pass below.)
      for (const w of k.worn ?? []) if (token(w.field)) setWorn(session, k.player, w.field, (session.worn?.[k.player]?.[w.field] ?? 0) + w.n);
    }
    delete session.keptGains![id];
  }
  // Stopped counting: each part they no longer have is written in (checked once: kept even when nothing was short).
  for (const e of session.scoreLog) {
    if (!e.undone || !e.gain?.stats?.length || session.keptGains?.[e.id]) continue;
    const stats: { field: string; amount: number }[] = [];
    for (const g of e.gain.stats) {
      const f = token(g.field);
      // (A token with no min can go below 0: taking the reward back leaves it there, as an Undo did before.)
      if (!f || !(g.amount > 0) || f.min === undefined) continue;
      const short = Math.min(g.amount, Math.max(0, f.min - statNumber(live, session, e.playerId, f)));
      if (!short) continue;
      storeBase(session, e.playerId, f, (Number(baseValue(live, session, e.playerId, f)) || 0) + short);
      stats.push({ field: f.id, amount: short });
      const who = session.players.find((p) => p.id === e.playerId)?.name ?? 'They';
      notes.push(`${who} had spent ${tokenWords(f, short, viewer, e.playerId)}: not taken back`);
    }
    // Worn ones it leaves them without come off, and go back on if it counts again (not those of a later ＋: they
    // arrive unworn).
    const worn: { field: string; n: number }[] = [];
    for (const g of e.gain.stats) {
      const f = token(g.field);
      if (!f || !(g.amount > 0)) continue;
      const w = session.worn?.[e.playerId]?.[f.id] ?? 0;
      const c = Math.max(0, statNumber(live, session, e.playerId, f));
      if (w <= c) continue;
      // (No more than this reward gave, so each of several stopping together keeps its own share to put back on.)
      const n = Math.min(g.amount, w - c);
      worn.push({ field: f.id, n });
      setWorn(session, e.playerId, f.id, w - n);
    }
    session.keptGains ??= {};
    session.keptGains[e.id] = { player: e.playerId, stats, ...(worn.length ? { worn } : {}) };
  }
  if (session.keptGains && !Object.keys(session.keptGains).length) delete session.keptGains;
  notes.push(...settleUnique(live, session, viewer, back));
  notes.push(...settleMax(live, session, viewer, back));
  // A count that went down here, or as a reward stopped counting, wears no more than it has: whatever comes in later
  // arrives unworn.
  for (const [pid, row] of Object.entries(session.worn ?? {}))
    for (const id of Object.keys(row)) {
      const f = token(id);
      if (f) fitWorn(session, pid, id, statNumber(live, session, pid, f));
    }
  return notes;
}

/**
 * One of a kind stays one in the whole game when a reward counts again (Redo, ↩ Count again in 📜 Log, Give to…) after
 * someone else got it meanwhile, or the player already holds it: the reward's part for it is left out
 * (Session.droppedGains: the score event itself is never changed), as if judged now ("Bob has Mario: not given"). The
 * rewards counting again (`back`) go first, so whoever got it meanwhile keeps it; then the latest rewards, so whoever had
 * it first keeps it. A count the host or a move stored always wins.
 */
function settleUnique(live: Game, session: Session, viewer: Viewer, back: Set<string> = new Set()): string[] {
  const notes: string[] = [];
  for (const f of playerTokens(live)) {
    if (!f.unique) continue;
    const count = (pid: string) => statNumber(live, session, pid, f);
    const over = () => {
      const n = everyone(session).map((p) => Math.max(0, count(p.id)));
      return n.reduce((a, b) => a + b, 0) > 1 || n.some((x) => x > 1);
    };
    for (const first of [true, false])
      for (let i = session.scoreLog.length - 1; i >= 0 && over(); i--) {
        const e = session.scoreLog[i];
        if ((first && !back.has(e.id)) || e.undone || count(e.playerId) < 1) continue;
        if (!gainParts(session, e).some((g) => g.field === f.id && g.amount > 0)) continue;
        // (Assigned, then read back: Svelte state proxies.)
        session.droppedGains ??= {};
        session.droppedGains[e.id] = [...(session.droppedGains[e.id] ?? []), f.id];
        const holder = uniqueHolder(live, session, f, e.playerId) ?? e.playerId;
        const who = holderName(session, holder);
        notes.push(statSeenBy(f, viewer, holder) ? `${who} has ${f.name}: not given` : 'a token: not given');
      }
  }
  return notes;
}

/**
 * A reward that counts again (Redo, ↩ Count again in 📜 Log, Give to…) never puts a player past a token's max: what would
 * is left out of it (Session.cutGains: the score event itself is never changed), as if judged now ("Bob can’t carry any
 * more ❤ Lives: 2 ❤ Lives not given"). Each reward is checked once, when it starts counting (kept, empty, when nothing
 * was left out), so a player who went past the max since another way (a sale) keeps what their rewards gave. The
 * rewards counting again (`back`) go first, then the latest. A count the host stored stays as it is. (One of a kind:
 * settleUnique.)
 */
function settleMax(live: Game, session: Session, viewer: Viewer, back: Set<string>): string[] {
  const notes: string[] = [];
  const capped = playerTokens(live).filter((f) => !f.unique && tokenMax(f) !== undefined);
  // (Not checked yet and counting: every reward that gives something, whether its tokens have a max yet or not, so one
  // given a max later in the editor judges only the rewards that start counting after that, never those counting all
  // along.)
  const fresh = session.scoreLog.filter((e) => !e.undone && !session.cutGains?.[e.id] && gainParts(session, e).some((g) => g.amount > 0));
  if (!fresh.length) return notes;
  const order = [...fresh.filter((e) => back.has(e.id)).reverse(), ...fresh.filter((e) => !back.has(e.id)).reverse()];
  const cuts = new Map<string, Record<string, number>>(fresh.map((e) => [e.id, {}]));
  for (const f of capped)
    for (const p of everyone(session)) {
      let over = statNumber(live, session, p.id, f) - tokenMax(f)!;
      let cut = 0;
      for (const e of order) {
        if (over <= 0) break;
        if (e.playerId !== p.id) continue;
        const part = gainParts(session, e).find((g) => g.field === f.id && g.amount > 0);
        if (!part) continue;
        const n = Math.min(part.amount, over);
        cuts.get(e.id)![f.id] = n;
        over -= n;
        cut += n;
      }
      if (!cut) continue;
      const who = holderName(session, p.id);
      notes.push(statSeenBy(f, viewer, p.id) ? `${who} can’t carry any more ${f.name}: ${tokenWords(f, cut, viewer, p.id)} not given` : 'a token: not given');
    }
  // (Assigned, then read back: Svelte state proxies.)
  session.cutGains = { ...session.cutGains, ...Object.fromEntries(cuts) };
  return notes;
}

/** Store a player's token's base value (before what questions gave: statValue) as it is. */
function storeBase(session: Session, playerId: string, f: StatField, v: number): void {
  session.stats ??= {};
  session.stats[playerId] ??= {};
  session.stats[playerId][f.id] = v;
}

// ---------- Shops ----------

/** Stock is kept per pool when shops share one, else per shop. */
function stockKey(shop: Shop): string {
  return shop.pool?.trim() ? `pool:${shop.pool.trim()}` : shop.id;
}

/**
 * How many of a token a shop has left (null = unlimited, 0 = sold out). Shops sharing a pool (`game` given) start from
 * the pool's stock: the first number any of them has for it (unlimited only when none has one), whichever is visited.
 * A one-of-a-kind token (`game` and `session` given) is never more than 1, and 0 while someone holds it.
 */
export function stockLeft(session: Session, shop: Shop, itemId: string, game?: Game): number | null {
  const left = poolStock(session, shop, itemId, game);
  const f = game && statFields(liveGame(game, session)).find((x) => x.id === itemId);
  if (!f?.unique || left === 0) return left;
  return uniqueHolder(game!, session, f) ? 0 : Math.min(left ?? 1, 1);
}

/**
 * The stock left that a shop shows `masked` eyes (on the stage, or the one-window panel, for a ware they don't see): for
 * a one-of-a-kind token, as if nobody held it (whether anyone does never shows: buying it is still refused then, in
 * masked words). Otherwise stockLeft.
 */
export function shownStock(session: Session, shop: Shop, itemId: string, game: Game, masked: boolean): number | null {
  if (!masked) return stockLeft(session, shop, itemId, game);
  const left = poolStock(session, shop, itemId, game);
  const f = statFields(liveGame(game, session)).find((x) => x.id === itemId);
  return f?.unique && left !== 0 ? Math.min(left ?? 1, 1) : left;
}

function poolStock(session: Session, shop: Shop, itemId: string, game?: Game): number | null {
  const kept = session.stock?.[stockKey(shop)]?.[itemId];
  if (kept !== undefined) return kept;
  const entry = shop.stock.find((s) => s.item === itemId);
  if (!entry) return 0;
  const pool = shop.pool?.trim();
  if (pool && game) {
    const start = (game.shops ?? [])
      .filter((x) => x.pool?.trim() === pool)
      .map((x) => x.stock.find((e) => e.item === itemId)?.qty)
      .find((q): q is number => typeof q === 'number');
    if (start !== undefined) return start;
  }
  return entry.qty;
}

export function setStock(session: Session, shop: Shop, itemId: string, qty: number | null): void {
  const key = stockKey(shop);
  session.stock ??= {};
  session.stock[key] ??= {};
  session.stock[key][itemId] = qty;
}

/** A token's price in a shop: the shop's own for it, else the token's, else 0 (in whatever the shop charges). */
export function shopPrice(game: Game, shop: Shop, itemId: string): number {
  return shop.stock.find((s) => s.item === itemId)?.price ?? statFields(game).find((f) => f.id === itemId)?.price ?? 0;
}

/** A shop that charges the players' points instead of a token. */
export const SCORE_CURRENCY = 'score';

/** A token a shop can charge: a number each player has their own of. */
const chargeable = (f: StatField) => f.type === 'number' && !f.owner;

/**
 * What a shop charges ("Charges"): a token each player has their own of, or the players' points ('score'). One set to
 * none, or to a token that's gone (or isn't one players hold now), charges points (the checklist says so:
 * shopCurrencyGone).
 */
export function shopCurrency(game: Game, shop: Shop): StatField | 'score' {
  if (!shop.currency || shop.currency === SCORE_CURRENCY) return 'score';
  return statFields(game).find((f) => f.id === shop.currency && chargeable(f)) ?? 'score';
}

/** What a new shop charges: the first token players hold, else points. */
export const defaultCharge = (game: Game): string => playerTokens(game)[0]?.id ?? SCORE_CURRENCY;

/**
 * The shop charges a token that was deleted since, or isn't a number any more, or is the game's or an opponent's now (it
 * then charges points until one is picked).
 */
export function shopCurrencyGone(game: Game, shop: Shop): boolean {
  return !!shop.currency && shop.currency !== SCORE_CURRENCY && !statFields(game).some((f) => f.id === shop.currency && chargeable(f));
}

/** What's wrong with a number stat's Start, Min and Max ("Min is more than Max"), or null. */
export function statRangeProblem(f: StatField): string | null {
  if (f.type !== 'number') return null;
  if (f.min !== undefined && f.max !== undefined && f.min > f.max) return `Min (${f.min}) is more than Max (${f.max})`;
  const start = Number(f.start ?? 0);
  if (f.unique && !f.owner && start > 0) return 'One of a kind starts with nobody (a Start of 1 would give every player one): give it in play or with a reward';
  if (f.min !== undefined && start < f.min) return `Start (${start}) is below Min (${f.min}): players start at ${f.min}`;
  if (f.max !== undefined && start > f.max) return `Start (${start}) is above Max (${f.max}): players start at ${f.max}`;
  return null;
}

/**
 * A checklist line about a 🔒 token as viewers may read it (in one window the checklist is on stream): "🔒 Token 2: check
 * its settings", the same whatever is wrong (its numbers, one of a kind, a Spend button), so nothing about it shows.
 */
export const tokenCheckWords = (game: Game, f: StatField): string => `${authoredTokenLabel(game, f, STAGE_VIEWER)}: check its settings`;

/** Checklist items for 💠 Tokens & stats: tokens whose range doesn't add up, shops that charge a deleted token. */
export function statsProblems(game: Game): Problem[] {
  const out: Problem[] = [];
  // (The checklist shows on stream in one window: a 🔒 token's lines say "🔒 Token 2: check its settings" there, never
  // its name, who starts with it, its numbers, nor that it's one of a kind.)
  const quietFor = (f: StatField): Pick<Problem, 'quiet'> => (statSeenBy(f, STAGE_VIEWER) ? {} : { quiet: { text: tokenCheckWords(game, f) } });
  for (const f of statFields(game)) {
    const why = statRangeProblem(f);
    if (why) out.push({ text: `Token “${f.name}”: ${why}`, tab: 'stats', level: 'warn', place: { tab: 'stats', stat: f.id }, ...quietFor(f) });
    // One of a kind given to several players in ± Starting values: only the first starts with it.
    const starters = f.type === 'number' && f.unique && !f.owner ? game.players.filter((p) => Number(p.stats?.[f.id]) >= 1) : [];
    if (starters.length > 1)
      out.push({
        text: `Token “${f.name}”: one of a kind, but ${starters.length} players start with it (only ${starters[0].name} does)`,
        tab: 'stats',
        level: 'warn',
        place: { tab: 'stats', stat: f.id },
        ...quietFor(f),
      });
  }
  for (const s of game.shops ?? [])
    if (shopCurrencyGone(game, s)) {
      const was = statFields(game).find((f) => f.id === s.currency);
      const what = !was
        ? 'a deleted token'
        : was.type !== 'number'
          ? `“${was.name}”, which isn't a token now`
          : `“${was.name}”, which is ${was.owner === 'opponent' ? 'an opponent’s' : 'the game’s'} now (not each player’s)`;
      out.push({
        text: `Shop “${s.name}” charged ${what} (it charges points now): pick what it charges`,
        tab: 'stats',
        level: 'warn',
        place: { tab: 'stats', shop: s.id },
        ...(was && !statSeenBy(was, STAGE_VIEWER)
          ? { quiet: { text: `Shop “${s.name}” charged a 🔒 token (it charges points now): pick what it charges` } }
          : {}),
      });
    }
  // A shop with nothing in stock: in play it's left out of 🛒 Shop… (it would open empty on stream).
  for (const s of game.shops ?? [])
    if (!shopSells(game, s)) out.push({ text: `Shop “${s.name}” sells nothing yet`, tab: 'stats', level: 'warn', place: { tab: 'stats', shop: s.id } });
  return out;
}

/** A token shop `shop` can sell: one each player holds their own of, not the one it charges. */
export function wareOf(game: Game, shop: Shop, itemId: string): StatField | undefined {
  const cur = shopCurrency(game, shop);
  return itemId === (cur === 'score' ? undefined : cur.id) ? undefined : playerTokens(game).find((f) => f.id === itemId);
}

/** Whether a shop has anything to sell: a token of the game's in its stock (never the one it charges). */
export const shopSells = (game: Game, shop: Shop): boolean => shop.stock.some((x) => !!wareOf(game, shop, x.item));

/**
 * A price or a balance in what a shop charges ("🪙12", "$300"), as `viewer` may read it (player `playerId`'s): a token
 * it doesn't see is "•••" (the stage's eyes unless said: fail closed).
 */
export function formatPrice(game: Game, shop: Shop, n: number, viewer: Viewer = STAGE_VIEWER, playerId?: string): string {
  const cur = shopCurrency(game, shop);
  if (cur === 'score') return formatPoints(n, game.settings.currencySymbol);
  return statSeenBy(cur, viewer, playerId) ? formatStat(cur, n) : MASK;
}

/** What a player has to spend in a shop. */
export function balance(game: Game, session: Session, shop: Shop, playerId: string): number {
  const cur = shopCurrency(game, shop);
  return cur === 'score' ? score(session, playerId) : statNumber(game, session, playerId, cur);
}

/**
 * Pay (or, negative, get paid) in what a shop charges. Points go in the score log (`quiet`: its reason in one window,
 * for a token viewers don't see).
 */
function pay(game: Game, session: Session, shop: Shop, playerId: string, amount: number, reason: string, quiet?: string): void {
  if (!amount) return;
  const cur = shopCurrency(game, shop);
  if (cur === 'score') {
    for (const e of applyScore(session, game, [playerId], -amount, reason, undefined, true)) if (quiet) e.quiet = quiet;
  }
  // Buying anyway may go below the token's minimum: stored as it is (where the token keeps it).
  else putStat(session, playerId, cur, statNumber(game, session, playerId, cur) - amount);
}

type ShopResult = { ok: true; text: string; quiet?: string } | { ok: false; error: string; quiet?: string };

/** `text` and its one-window words (`quiet`), the latter only where they differ. */
const saying = (text: string, quiet: string): { text: string; quiet?: string } => ({ text, ...(quiet !== text ? { quiet } : {}) });

/**
 * A purchase of one of token `itemId`: what the shop charges (or points) goes down (below 0 only with `allowShort`), the
 * buyer gets it and the stock goes down. Never past the token's max, nor a one-of-a-kind token someone holds. Returns a
 * line for the log (`quiet`: one window's, for a token viewers don't see: "a token", and the price "•••" in one they
 * don't see), or an error message (the host's words; `quiet` likewise).
 */
export function buy(
  game: Game,
  session: Session,
  shop: Shop,
  playerId: string,
  itemId: string,
  { price, allowShort = false }: { price?: number; allowShort?: boolean } = {},
): ShopResult {
  const live = liveGame(game, session);
  const f = wareOf(live, shop, itemId);
  if (!f) return { ok: false, error: `${shop.name} doesn’t sell that` };
  const cost = price ?? shopPrice(live, shop, itemId);
  const left = stockLeft(session, shop, itemId, live);
  const skip = uniqueSkip(live, session, f, playerId);
  if (skip) return { ok: false, error: skip, ...saying(skip, uniqueSkip(live, session, f, playerId, PANEL_VIEWER)!) };
  if (left !== null && left <= 0) return { ok: false, error: 'Sold out' };
  const who = session.players.find((p) => p.id === playerId)?.name ?? 'Someone';
  if (statRoom(live, session, playerId, f) < 1) {
    const error = `${who} can’t carry any more ${f.name} (at most ${formatStat(f, tokenMax(f) ?? 0)})`;
    return { ok: false, error, ...(statSeenBy(f, PANEL_VIEWER, playerId) ? {} : { quiet: `${who} can’t take more of that` }) };
  }
  const hush = tokenWords(f, 1, PANEL_VIEWER, playerId);
  // (The points' quiet words, kept, by the token as the game has it: see tokens.ts bump.)
  const kept = tokenWords(authored(f), 1, PANEL_VIEWER, playerId);
  const name = tokenWords(f, 1, HOST_VIEWER);
  const said = (what: string, viewer: Viewer) => `${who} bought ${what}${cost ? ` for ${formatPrice(live, shop, cost, viewer, playerId)}` : ''}`;
  if (cost) {
    const have = balance(live, session, shop, playerId);
    if (have < cost && !allowShort) return { ok: false, error: `Short by ${formatPrice(live, shop, cost - have, HOST_VIEWER)}` };
    pay(live, session, shop, playerId, cost, `Bought ${f.name} (${shop.name})`, kept === name ? undefined : `Bought ${kept} (${shop.name})`);
  }
  addStat(live, session, playerId, f, 1, 'shop');
  if (left !== null) setStock(session, shop, itemId, left - 1);
  return { ok: true, ...saying(said(name, HOST_VIEWER), said(hush, PANEL_VIEWER)) };
}

/**
 * What a shop pays for a token it buys back (null = it doesn't): not the token it charges, one viewers don't see (a 🔒
 * one, as the show has it), or one with no price. (A shop rule, not a renderer.)
 */
export function sellPrice(game: Game, shop: Shop, itemId: string | null): number | null {
  if (!shop.buysBack || !itemId) return null;
  const f = wareOf(game, shop, itemId);
  const price = shopPrice(game, shop, itemId);
  if (!f || !price || !statSeenBy(f, STAGE_VIEWER)) return null;
  return Math.floor(price * shop.buysBack.rate);
}

/** Whether a player has one of token `f` to sell: at least one, and one more than its min (a sale never takes it below). */
export function hasToSell(game: Game, session: Session, playerId: string, f: StatField): boolean {
  const n = statNumber(game, session, playerId, f);
  return n >= 1 && (f.min === undefined || n - 1 >= f.min);
}

/** A player sells one of a token back to a shop (one they don't wear first): they get paid, the shop's stock goes up. */
export function sell(game: Game, session: Session, shop: Shop, playerId: string, itemId: string): ShopResult {
  const live = liveGame(game, session);
  const f = statFields(live).find((x) => x.id === itemId && x.type === 'number' && !x.owner);
  if (!f || !hasToSell(live, session, playerId, f)) return { ok: false, error: 'They don’t have that any more' };
  const price = sellPrice(live, shop, itemId);
  if (price === null) return { ok: false, error: shop.buysBack ? `${shop.name} doesn’t buy ${f.name}` : `${shop.name} doesn’t buy things back` };
  const who = session.players.find((p) => p.id === playerId)?.name ?? 'Someone';
  // Never past the charged token's max (as a pile picked up, or Score → Gold): they keep it.
  const cur = shopCurrency(live, shop);
  if (price && cur !== 'score' && price > statRoom(live, session, playerId, cur)) {
    const error = `${who} can’t carry ${formatPrice(live, shop, price, HOST_VIEWER)} more ${cur.name} (at most ${formatStat(cur, tokenMax(cur) ?? 0)})`;
    return { ok: false, error, ...(statSeenBy(cur, PANEL_VIEWER, playerId) ? {} : { quiet: `${who} can’t take more of that` }) };
  }
  addStat(live, session, playerId, f, -1, 'shop');
  const kept = tokenWords(authored(f), 1, PANEL_VIEWER, playerId);
  if (price)
    pay(
      live,
      session,
      shop,
      playerId,
      -price,
      `Sold ${f.name} (${shop.name})`,
      kept === tokenWords(f, 1, HOST_VIEWER) ? undefined : `Sold ${kept} (${shop.name})`,
    );
  const left = stockLeft(session, shop, itemId, live);
  if (left !== null && shop.stock.some((x) => x.item === itemId)) setStock(session, shop, itemId, f.unique ? Math.min(left + 1, 1) : left + 1);
  const said = (viewer: Viewer) => `${who} sold ${tokenWords(f, 1, viewer)}${price ? ` for ${formatPrice(live, shop, price, viewer, playerId)}` : ''}`;
  return { ok: true, ...saying(said(HOST_VIEWER), said(PANEL_VIEWER)) };
}

// ---------- Action log (undo for everything that isn't score) ----------

/** The parts of a session the action log can put back (madeUp, a list: none is []). */
const PARTS = [
  'stats',
  'keptGains',
  'droppedGains',
  'cutGains',
  'worn',
  'madeUp',
  'shown',
  'prizes',
  'worlds',
  'boardgames',
  'stock',
  'stageItems',
  'looseEls',
] as const;

/**
 * The game was edited and play goes on with the edits ("Resume with my edits"): the steps forget the boards, screens and
 * maps they kept, so an Undo doesn't put the game from before the edits back. (Scores, stats and positions stay.)
 */
export function forgetGameParts(session: Session): void {
  const strip = (json: string | undefined): string | undefined => {
    if (json === undefined) return json;
    try {
      const o = JSON.parse(json) as Record<string, unknown>;
      for (const k of Object.keys(o)) if (GAME_PART.test(k)) delete o[k];
      return JSON.stringify(o);
    } catch {
      return json;
    }
  };
  // A step that kept only parts of the game (a setting changed, a board edited) now changes nothing: it goes, so Ctrl+Z
  // doesn't say it undid it and use up a press.
  const emptied = new Set<ActionEvent>();
  for (const e of [...(session.actionLog ?? []), ...(session.actionRedo ?? [])]) {
    const was = e.before;
    e.before = strip(e.before) ?? e.before;
    if (e.after !== undefined) e.after = strip(e.after);
    // A clue closed before the edits isn't opened again as it was (its slides may have changed): only its tile comes back.
    delete e.closed;
    if (was !== '{}' && e.before === '{}' && (e.after ?? '{}') === '{}' && !e.score?.length && !e.opened) emptied.add(e);
  }
  if (emptied.size) {
    if (session.actionLog) session.actionLog = session.actionLog.filter((e) => !emptied.has(e));
    if (session.actionRedo) session.actionRedo = session.actionRedo.filter((e) => !emptied.has(e));
  }
}

/**
 * The host's own choices a step can put back as they were: the picker, how a tie for first was settled, the players,
 * the tile changed last (the quick ↶ Reopen's), the answers wall on stage, 🤝 Make them normal clues and the question
 * pop-up up (Ctrl+Z takes back "Ask the question": not a PARTS key, which comes back as `{}`, never as none).
 */
const HOST = [
  'currentPickerId',
  'coWinners',
  'rollOffWinner',
  'tieAmong',
  'tiebreakClue',
  'players',
  'removedPlayers',
  'lastClosed',
  'answerWall',
  'plainPartners',
  'asked',
  'askRewards',
] as const;

/** Every Final round's state (the one being played, and the ones put away), one per round. */
function finalStates(session: Session): FinalState[] {
  const all = [session.final, ...Object.values(session.finals ?? {}).map((s) => s.state)];
  return all.filter((f, i): f is FinalState => !!f?.roundId && all.findIndex((x) => x?.roundId === f.roundId) === i);
}

/**
 * What a step can change, part by part as JSON: the session's parts and the host's choices, and with `game` each map
 * and screen of the game being played (improvising changes those: a new screen, a new look, renaming an object on a
 * screen). Tiles go one by one, so a step only puts back the tiles it changed itself (closing a clue is a step of its
 * own: closeClue). A Final keeps who plays, the reveal order and the wagers (its results follow the score log). With
 * `game` too, each of its settings and each round's own rules, one by one (a mid-show change in ⚖ Rules, 📺 On stream or
 * a buzzer setting is a step).
 */
function capture(session: Session, game?: Game): Record<string, string> {
  const out: Record<string, string> = {};
  for (const k of PARTS) out[k] = JSON.stringify(session[k] ?? (k === 'madeUp' ? [] : {}));
  for (const k of HOST) out[k] = JSON.stringify(session[k] ?? null);
  for (const id in session.used) out[`used:${id}`] = 'true';
  for (const f of finalStates(session))
    out[`final:${f.roundId}`] = JSON.stringify({
      players: f.players,
      order: f.order,
      wagers: f.wagers,
      chosen: f.chosen ?? {},
      wagerFrom: f.wagerFrom ?? {},
      wagerBy: f.wagerBy ?? {},
    });
  // Each Final's step (each step on from the wagers is an undoable step, so Undo goes back one): the ones put away, then
  // the one being played.
  for (const [id, x] of Object.entries(session.finals ?? {})) out[`step:${id}`] = JSON.stringify(x.step ?? null);
  if (session.phase === 'final' && session.final?.roundId) out[`step:${session.final.roundId}`] = JSON.stringify(session.finalStep ?? null);
  // 🎭 The deal on the table: whether Who was who is on stream (only that: dealing and sending aren't steps).
  if (session.deal) out[`deal:${session.deal.id}`] = JSON.stringify(!!session.deal.shown);
  // The open clue's Daily Double player and partner clue's pair (a player taken out loses their part: undoing it gives
  // it back). Only who: the wagers, the deal and the sends change outside any step.
  const c = session.phase === 'clue' ? session.currentClue : null;
  if (c && session.dd) out[`dd:${c.round}.${c.cat}.${c.row}`] = JSON.stringify(session.dd.playerId ?? null);
  // The open clue's round of passes from phones (when it began: the clue opening, or ↺ Reset buzzers). ↺ Reset buzzers is
  // a step: undoing it brings back the round of passes it ended (play puts the rest of the buzzers back with it).
  const rb = c ? session.remote?.buzz : null;
  if (c && rb && rb.clue === `${c.round}.${c.cat}.${c.row}`) out[`pass:${rb.clue}`] = JSON.stringify(rb.passAt ?? null);
  const pt = session.phase === 'clue' ? session.partner : null;
  if (pt)
    out[`pair:${pt.clue}`] = JSON.stringify({
      pickerId: pt.pickerId ?? null,
      partnerId: pt.partnerId ?? null,
      how: pt.how ?? null,
      member: pt.member ?? null,
      stage: pt.stage,
      pickerSide: pt.pickerSide ?? null,
      partnerSide: pt.partnerSide ?? null,
      sideOut: pt.sideOut ?? null,
    });
  for (const w of game?.worlds ?? [])
    for (const m of w.maps) {
      out[`map:${w.id}/${m.id}`] = JSON.stringify({ cols: m.cols, rows: m.rows });
      for (const s of m.screens) out[`screen:${w.id}/${m.id}/${s.id}`] = JSON.stringify(s);
    }
  // The game's settings, each its own part (an Undo puts back only the one its step changed), and each round's own rules.
  // (A setting's value wrapped, `{"v":…}`: one set to null, the countdown's "none", isn't one that wasn't set.)
  if (game) {
    for (const [k, v] of Object.entries(game.settings)) if (v !== undefined) out[`setting:${k}`] = JSON.stringify({ v });
    for (const r of game.rounds) out[`rules:${r.id}`] = JSON.stringify(roundRulesOf(r));
  }
  // Board-game boards edited during play (✎ Edit board): their spaces and Start, and their zones' buttons (deleting a
  // space unlinks a zone's Send to it, and its Undo links it back).
  for (const r of game?.rounds ?? [])
    if (r.mode === 'boardgame')
      out[`board:${r.id}`] = JSON.stringify({
        spaces: r.spaces,
        start: r.start ?? null,
        zones: r.zones.map((z) => ({ id: z.id, actions: z.actions ?? null })),
      });
  // What each board moves by (the host's Move by, mid-game): a part of its own, so a dice change copies no spaces.
  for (const r of game?.rounds ?? []) if (r.mode === 'boardgame') out[`mover:${r.id}`] = JSON.stringify(r.mover);
  // Slides (and boards' pictures) the host changed during play: each one's items.
  if (game) for (const k of session.liveSlides ?? []) out[`slide:${k}`] = JSON.stringify(slideHolder(game, k)?.get() ?? null);
  // What the host showed or hid (Session.reveals), slice by slice: the items, each world's objects, each board's
  // spaces. A step that shows one thing keeps only its own slice, and a move's Undo (worlds) never touches them.
  for (const [k, v] of Object.entries(revealSlices(session.reveals))) out[k] = JSON.stringify(v);
  return out;
}

/** Some parts as one JSON object (null: the part isn't there, like a screen added later). */
const partsOf = (parts: Record<string, string>, keys: string[]) => `{${keys.map((k) => `${JSON.stringify(k)}:${parts[k] ?? 'null'}`).join(',')}}`;

/** What viewers are shown, switched outside any step (the map on screen, split view, a zone on screen): Undo and Redo leave it as it is. */
const SHOWN: Record<string, string[]> = { worlds: ['mapShown', 'split'], boardgames: ['zoneShown'] };

function restore(session: Session, json: string, game?: Game): void {
  const followed = Object.fromEntries(Object.entries(session.worlds ?? {}).map(([id, st]) => [id, st.active]));
  const partiesWere = Object.fromEntries(Object.entries(session.worlds ?? {}).map(([id, st]) => [id, st.parties.map((p) => p.id).join()]));
  // Older saves kept the whole score log here too: it's left alone (a step's own points are in its `score`).
  for (const [k, v] of Object.entries(JSON.parse(json))) {
    if ((PARTS as readonly string[]).includes(k)) {
      const part = (v ?? {}) as Record<string, Record<string, unknown>>;
      const now = session[k as (typeof PARTS)[number]] as Record<string, Record<string, unknown>> | undefined;
      // (A step only turns split view off by leaving one party: with one party now, the snapshot's split stands, so
      // undoing a Regroup puts split view back.)
      for (const f of SHOWN[k] ?? [])
        for (const id in part) if (now?.[id] && !(f === 'split' && ((now[id].parties as unknown[] | undefined)?.length ?? 0) < 2)) part[id][f] = now[id][f];
      Object.assign(session, { [k]: k === 'madeUp' ? (Array.isArray(part) && part.length ? part : undefined) : part });
    } else if ((HOST as readonly string[]).includes(k)) Object.assign(session, { [k]: v ?? undefined });
    else if (k.startsWith('used:')) putTile(session, k.slice(5), !!v);
    else if (k.startsWith('final:')) putFinal(session, k.slice(6), v as Pick<FinalState, 'players' | 'order' | 'wagers' | 'wagerFrom' | 'wagerBy'> | null);
    else if (k.startsWith('step:')) putStep(session, k.slice(5), v as Session['finalStep'] | null);
    else if (k.startsWith('deal:')) putDeal(session, k.slice(5), v === true);
    else if (k.startsWith('dd:')) putDd(session, k.slice(3), v as string | null);
    else if (k.startsWith('pass:')) putPass(session, k.slice(5), v as number | null);
    else if (k.startsWith('pair:')) putPair(session, k.slice(5), v as Pair | null);
    else if (k.startsWith('map:') || k.startsWith('screen:')) putBack(game, k, v as WorldMap | Screen | null);
    else if (k.startsWith('board:')) putBoard(game, k.slice(6), v as BoardPart | null);
    else if (k.startsWith('mover:')) putMover(game, k.slice(6), v as Mover | null);
    else if (k.startsWith('setting:')) putSetting(game, k.slice(8), v);
    else if (k.startsWith('rules:')) putRoundRules(game, k.slice(6), v as Record<string, unknown> | null);
    else if (k.startsWith('slide:') && game && Array.isArray(v)) slideHolder(game, k.slice(6))?.set(v as SlideElement[]);
    else if (k.startsWith('reveals:')) putSlice(session, k, v);
  }
  // Viewers keep following the party they were (switched outside any step) while it's still there, and with one party
  // left there's no split view.
  // A step that merged or split parties switched the follow itself: undoing (or redoing) it switches it back too.
  for (const [id, st] of Object.entries(session.worlds ?? {})) {
    const sameParties = st.parties.map((p) => p.id).join() === partiesWere[id];
    const ownsFollow = !sameParties && st.parties.some((p) => p.id === st.active);
    if (!ownsFollow && st.parties.some((p) => p.id === followed[id])) st.active = followed[id];
    if (st.parties.length < 2) st.split = false;
  }
  // Back at a Final's reveals, a player taken out or put back in another round leaves them or comes back to them (the
  // step, from another round, didn't touch the Final).
  if (session.phase === 'final' && session.finalStep === 'reveal' && session.final) revealsFollowRoster(session, session.final);
}

/** Mark a tile played again, or put it back on the board. */
function putTile(session: Session, clueId: string, used: boolean): void {
  if (used) session.used[clueId] = true;
  else {
    delete session.used[clueId];
    if (session.lastClosed === clueId) session.lastClosed = null;
  }
}

/** Put back who plays a Final, its reveal order and its wagers. The spotlight moves on if its player is out. */
function putFinal(session: Session, roundId: string, v: Pick<FinalState, 'players' | 'order' | 'wagers' | 'chosen' | 'wagerFrom' | 'wagerBy'> | null): void {
  if (!v) return;
  for (const f of [session.final, ...Object.values(session.finals ?? {}).map((s) => s.state)]) {
    if (f?.roundId !== roundId) continue;
    Object.assign(f, { players: v.players, order: v.order, wagers: v.wagers });
    // (Steps from before the host's ticks were kept have none; nor do those from before phones sent wagers.)
    if (v.chosen) f.chosen = Object.keys(v.chosen).length ? v.chosen : undefined;
    if (v.wagerFrom) f.wagerFrom = Object.keys(v.wagerFrom).length ? v.wagerFrom : undefined;
    if (v.wagerBy) f.wagerBy = Object.keys(v.wagerBy).length ? v.wagerBy : undefined;
    if (f.current && !f.order.includes(f.current)) f.current = f.order.find((id) => !f.results[id]);
  }
}

/** Put a Final's step back: the one being played at once, one put away for when it's played again. */
function putStep(session: Session, roundId: string, step: Session['finalStep'] | null): void {
  if (!step) return;
  // (The one put away last is still session.final, and startFinal reads its step from finalStep.)
  if (session.final?.roundId === roundId) session.finalStep = step;
  if (session.finals?.[roundId]) session.finals[roundId].step = step;
}

/** Who was who on stream again, or off it: only for the deal it was shown for (a new deal since starts hidden). */
function putDeal(session: Session, id: string, shown: boolean): void {
  const d = session.deal;
  if (d?.id !== id) return;
  if (shown && d.stage === 'sent') d.shown = true;
  else delete d.shown;
}

/** The Daily Double's player again: only while that clue is still the one open. */
function putDd(session: Session, ref: string, playerId: string | null): void {
  const c = session.phase === 'clue' ? session.currentClue : null;
  if (!session.dd || !c || `${c.round}.${c.cat}.${c.row}` !== ref) return;
  if (playerId) session.dd.playerId = playerId;
  else delete session.dd.playerId;
}

/** The open clue's round of passes again (see capture): only while that clue is still the one open. */
function putPass(session: Session, clue: string, passAt: number | null): void {
  const b = session.phase === 'clue' ? session.remote?.buzz : null;
  if (!b || b.clue !== clue) return;
  if (passAt === null) delete b.passAt;
  else b.passAt = passAt;
}

type Pair = {
  pickerId: string | null;
  partnerId: string | null;
  how: PartnerState['how'] | null;
  member: PartnerState['member'] | null;
  stage: PartnerState['stage'];
  /** (Left out in steps from before sides: as none.) */
  pickerSide?: string[] | null;
  partnerSide?: string[] | null;
  sideOut?: string[] | null;
};
/** A partner clue's picker, partner and stage again: only while that clue is still the one open. */
function putPair(session: Session, clue: string, v: Pair | null): void {
  const pt = session.phase === 'clue' ? session.partner : null;
  if (!v || pt?.clue !== clue) return;
  for (const k of ['pickerId', 'partnerId', 'how', 'member', 'pickerSide', 'partnerSide', 'sideOut'] as const) {
    if (v[k]) Object.assign(pt, { [k]: v[k] });
    else delete pt[k];
  }
  pt.stage = v.stage;
}

/** Put a map's size or a screen back into the game being played (a screen that wasn't there is taken out). */
function putBack(game: Game | undefined, key: string, v: Pick<WorldMap, 'cols' | 'rows'> | Screen | null): void {
  const [worldId, mapId, screenId] = key.slice(key.indexOf(':') + 1).split('/');
  const map = game?.worlds?.find((w) => w.id === worldId)?.maps.find((m) => m.id === mapId);
  if (!map) return;
  if (!screenId) return void Object.assign(map, v);
  const i = map.screens.findIndex((s) => s.id === screenId);
  if (v && i >= 0) map.screens[i] = v as Screen;
  else if (v) map.screens.push(v as Screen);
  else if (i >= 0) map.screens.splice(i, 1);
}

/** Session.reveals by its slices (see capture): `reveals:items`, `reveals:object:<world>`, `reveals:space:<round>`. */
function revealSlices(reveals: Reveals | undefined): Record<string, Reveals> {
  const out: Record<string, Reveals> = {};
  for (const [k, v] of Object.entries(reveals ?? {}) as [RevealKey, boolean][]) (out[revealSlice(k)] ??= {})[k] = v;
  return out;
}

/** One slice of Session.reveals as it was (null or {}: nothing in it); the rest of the record is left as it is. */
function putSlice(session: Session, slice: string, v: unknown): void {
  const prefix = slicePrefix(slice);
  const rest = Object.fromEntries(Object.entries(session.reveals ?? {}).filter(([k]) => !k.startsWith(prefix)));
  const put = v && typeof v === 'object' ? Object.entries(v as Record<string, unknown>).filter(([k, x]) => k.startsWith(prefix) && typeof x === 'boolean') : [];
  const next = { ...rest, ...Object.fromEntries(put) } as Reveals;
  if (Object.keys(next).length) session.reveals = next;
  else delete session.reveals;
}

/** A board-game board as it was (its spaces and Start). */
/** A board's part of a step: its spaces and Start, and its zones' buttons by zone (a step kept before zones had buttons: none). */
type BoardPart = { spaces: BoardSpace[]; start: string | null; zones?: { id: string; actions: Action[] | null }[] };

function putBoard(game: Game | undefined, roundId: string, v: BoardPart | null): void {
  const r = game?.rounds.find((x) => x.id === roundId);
  if (!v || r?.mode !== 'boardgame') return;
  r.spaces = v.spaces;
  r.start = v.start ?? undefined;
  // (Each zone still there gets its buttons back; one the step didn't keep is left as it is.)
  for (const z of Array.isArray(v.zones) ? v.zones : []) {
    const zone = r.zones.find((x) => x.id === z.id);
    if (!zone) continue;
    if (z.actions) zone.actions = z.actions;
    else delete zone.actions;
  }
}

/** What a board-game round moved by (Move by), as it was; anything that isn't a mover is left alone. */
function putMover(game: Game | undefined, roundId: string, v: Mover | null): void {
  const r = game?.rounds.find((x) => x.id === roundId);
  if (r?.mode !== 'boardgame' || !v || typeof v !== 'object' || !['dice', 'wheel', 'step'].includes((v as { kind?: unknown }).kind as string)) return;
  r.mover = v;
}

/** Every round rule (RoundRules, and a board's picker): what a round can set apart from the game's settings. */
const ROUND_RULE_KEYS = ['missesFree', 'nonPositive', 'placement', 'headline', 'plates', 'picker'] as const;

/** A round's own rules, as a step keeps them (only those it has). */
function roundRulesOf(r: Round): Record<string, unknown> {
  const o = r as unknown as Record<string, unknown>;
  return Object.fromEntries(ROUND_RULE_KEYS.flatMap((k) => (o[k] === undefined ? [] : [[k, o[k]]])));
}

/** One of the game's settings as it was: its value wrapped, `{ v }` (null: it wasn't set). */
function putSetting(game: Game | undefined, key: string, was: unknown): void {
  if (!game) return;
  const s = game.settings as unknown as Record<string, unknown>;
  if (was && typeof was === 'object' && 'v' in was) s[key] = (was as { v: unknown }).v;
  else delete s[key];
}

/** A round's own rules as they were (each one it didn't have is left out again). */
function putRoundRules(game: Game | undefined, roundId: string, v: Record<string, unknown> | null): void {
  const r = game?.rounds.find((x) => x.id === roundId) as unknown as Record<string, unknown> | undefined;
  if (!r || !v) return;
  for (const k of ROUND_RULE_KEYS) {
    if (v[k] === undefined) delete r[k];
    else r[k] = v[k];
  }
}

/** The game's settings and round rules a step changed (its `setting:` and `rules:` parts). */
export function settingParts(e: Pick<ActionEvent, 'before'>): string[] {
  try {
    return Object.keys(JSON.parse(e.before) as Record<string, unknown>).filter((k) => k.startsWith('setting:') || k.startsWith('rules:'));
  } catch {
    return [];
  }
}

/**
 * Those parts (settingParts) from the game played into another copy of it (the editor's), as the game played has them
 * now: an Undo or Redo of a mid-show change in ⚖ Rules, 📺 On stream or a buzzer setting reaches the editor's copy too.
 * Returns whether anything changed there.
 */
export function copySettingParts(from: Game, to: Game, parts: string[]): boolean {
  let changed = false;
  for (const p of parts) {
    if (p.startsWith('setting:')) {
      const k = p.slice(8) as keyof GameSettings;
      // (Wrapped, as a step keeps it: not set, and set to null, differ.)
      const v = from.settings[k] === undefined ? null : { v: copy(from.settings[k]) };
      if (JSON.stringify(v) === JSON.stringify(to.settings[k] === undefined ? null : { v: to.settings[k] })) continue;
      putSetting(to, k, v);
      changed = true;
    } else if (p.startsWith('rules:')) {
      const r = from.rounds.find((x) => x.id === p.slice(6));
      const t = to.rounds.find((x) => x.id === p.slice(6));
      if (!r || !t || JSON.stringify(roundRulesOf(r)) === JSON.stringify(roundRulesOf(t))) continue;
      putRoundRules(to, t.id, copy(roundRulesOf(r)));
      changed = true;
    }
  }
  return changed;
}

/** Only the newest steps keep their snapshots (a long show must not grow without bound). */
const LOG_LIMIT = 300;

/** Steps under way: a step inside a step (an item's "Use" running its actions) is part of the outer one. */
let depth = 0;

/** Inside a logged step (its own steps are part of it, never steps of their own). */
export const stepping = (): boolean => depth > 0;

/**
 * Run `change` as one undoable step called `text`. Pass the game being played when the step changes its screens
 * (improvising), so the undo puts them back too.
 */
export function logged(session: Session, text: string, change: () => void, game?: Game, quiet?: string): void {
  if (depth) return change();
  const done = startStep(session, game);
  depth++;
  try {
    change();
  } finally {
    depth--;
  }
  done(text, quiet);
}

/** What a step says: in a single window (`hide`), its quiet text (a secret space not revealed yet as “? (secret)”). */
export const stepText = (a: Pick<ActionEvent, 'text' | 'quiet'>, hide: boolean): string => (hide && a.quiet) || a.text;

/** The parts of a step kept only with `game` (capture): its maps and screens, boards, slides, settings and round rules. */
const GAME_PART = /^(board|mover|screen|map|slide|setting|rules):/;
/** The `before`s of steps under way that keep the game's parts too (started with `game`). */
const withGame = new WeakSet<Record<string, string>>();

/** The `before` of each step under way, by session (see startStep). */
const openSteps = new WeakMap<Session, Set<Record<string, string>>>();

/**
 * Start a step that takes a while (the live screen editor): everything changed until `done(text)` is one undoable
 * step. Nothing is logged if nothing changed. Only the parts that changed are kept. `quiet`: its text for a single
 * window, when that differs (see ActionEvent).
 */
export function startStep(session: Session, game?: Game): (text: string, quiet?: string) => void {
  const before = capture(session, game);
  if (game) withGame.add(before);
  // (By id, not by place: a step redone meanwhile puts its points back where their time puts them, not at the end.)
  const scored = new Set(session.scoreLog.map((e) => e.id));
  const open = openSteps.get(session) ?? openSteps.set(session, new Set()).get(session)!;
  open.add(before);
  return (text, quiet) => {
    open.delete(before);
    const now = capture(session, game);
    const keys = [...new Set([...Object.keys(before), ...Object.keys(now)])].filter((k) => before[k] !== now[k]);
    // (Tokens and the 🎁 rewards spent before they stopped counting go back together: settleGains then still knows what
    // it wrote in.)
    // (What's worn too: settleGains puts back on what a reward took off when it counts again, by keptGains.)
    if (keys.includes('stats')) for (const k of ['keptGains', 'droppedGains', 'cutGains', 'worn']) if (!keys.includes(k)) keys.push(k);
    // Steps still under way (the Players dialog's, the live screen editor's) start from this one's result for what it
    // changed: undoing one of them later never takes this one back with it (a phone wager that came in meanwhile). One
    // that keeps nothing of the game (no `game`: the Players dialog's) isn't given the game's parts: it would keep them
    // as its own change, a step that undoes nothing.
    for (const b of open) for (const k of keys) if (withGame.has(b) || !GAME_PART.test(k)) b[k] = now[k];
    // Points spent or earned inside the step (a purchase in a shop that charges points) undo with it. Not those of
    // another step (one redone meanwhile, or taken inside this one): that step's Undo takes them.
    const folded = inSteps(session);
    const score = session.scoreLog.filter((e) => !scored.has(e.id) && !folded.has(e.id)).map((e) => ({ ...e }));
    if (!keys.length && !score.length) return;
    session.actionLog ??= [];
    session.actionLog.push({
      id: newId(),
      ts: Date.now(),
      text,
      ...(quiet && quiet !== text ? { quiet } : {}),
      round: session.currentRound,
      before: partsOf(before, keys),
      ...(score.length ? { score } : {}),
    });
    if (session.actionLog.length > LOG_LIMIT) session.actionLog.splice(0, session.actionLog.length - LOG_LIMIT);
    session.actionRedo = [];
  };
}

/**
 * A step only play can put back, called `text`: play keeps what to put back by the step's id (the countdown stopped once
 * everyone passed, say). `part` names it; its Undo and Redo change nothing else here. Returns the step's id.
 */
export function playStep(session: Session, text: string, part: string, quiet?: string): string {
  const id = newId();
  session.actionLog ??= [];
  session.actionLog.push({
    id,
    ts: Date.now(),
    text,
    ...(quiet && quiet !== text ? { quiet } : {}),
    round: session.currentRound,
    before: JSON.stringify({ [part]: null }),
  });
  if (session.actionLog.length > LOG_LIMIT) session.actionLog.splice(0, session.actionLog.length - LOG_LIMIT);
  session.actionRedo = [];
  return id;
}

/** The newest step (with `round`: only if it was taken in that round, as "Last:" shows it). */
export function lastAction(session: Session, round?: number): ActionEvent | undefined {
  const e = session.actionLog?.at(-1);
  return round === undefined || e?.round === round ? e : undefined;
}

// ---------- Closing a clue as a step (Ctrl+Z opens it again as it was) ----------

const copy = <T>(v: T): T => (v === undefined ? v : JSON.parse(JSON.stringify(v)));

/** The open clue as it is now (null off a clue). */
export function clueState(session: Session, game: Game): OpenClue | null {
  const ref = session.phase === 'clue' ? session.currentClue : null;
  const clue = ref && getClue(game, ref)?.clue;
  if (!ref || !clue) return null;
  // (A partner clue whose guessers buzz in: its key names who guesses, as the buzzers saved it.)
  const key = buzzKey(session);
  const buzz = session.remote?.buzz?.clue === key ? session.remote.buzz : undefined;
  // (🤝 Its partner sends, kept with the other cards out: closing it takes them off the phones, and undoing that puts
  // them back under the same ids. A plain tile's own cards aren't kept: an Undo doesn't send those again.)
  const cards = session.partner?.clue === clue.id ? (session.cards ?? []).filter((c) => c.partner === clue.id) : [];
  return copy({
    ref: { ...ref },
    clueId: clue.id,
    ...(session.slide !== undefined ? { slide: session.slide } : {}),
    revealed: session.revealed,
    dd: session.dd ?? null,
    partner: session.partner ?? null,
    ...(session.tilePicker !== undefined ? { tilePicker: session.tilePicker } : {}),
    ...(session.clueAt !== undefined ? { clueAt: session.clueAt } : {}),
    ...(buzz ? { buzz } : {}),
    ...(cards.length ? { cards } : {}),
  });
}

/**
 * The clue `c` can open again as it was: the board of its round is up (no intro, no other clue open). Never over
 * another clue: an Undo reaching back to an older close only puts its tile back then.
 */
const canOpen = (session: Session, c: OpenClue): boolean => session.phase === 'board' && !session.intro && session.currentRound === c.ref.round;

/** Open clue `c` again as it was (its tile's marks, a Daily Double's wager, the partner clue, the phone buzzers). */
function openAgain(session: Session, c: OpenClue): void {
  const v = copy(c);
  session.currentClue = v.ref;
  session.phase = 'clue';
  if (v.slide !== undefined) session.slide = v.slide;
  else delete session.slide;
  session.revealed = v.revealed;
  session.dd = v.dd;
  session.partner = v.partner;
  if (v.tilePicker !== undefined) session.tilePicker = v.tilePicker;
  else delete session.tilePicker;
  if (v.clueAt !== undefined) session.clueAt = v.clueAt;
  else delete session.clueAt;
  // (Play's buzzers pick these up as after a reload: who's answering, who already missed it.)
  if (session.remote && v.buzz) session.remote.buzz = v.buzz;
  // 🤝 Its partner sends, as they were (the same `at`, so the same ids on the wire), never doubled by a redo (one with
  // the same id there already is put back as it was).
  if (v.cards?.length) {
    const back = v.cards;
    const ids = new Set(back.map(wireId));
    const kept = (session.cards ?? []).filter((c) => !(c.partner && ids.has(wireId(c))));
    session.cards = [...kept, ...back];
  }
}

/** Close clue `c` again if it's the one open (its tile follows the step's own parts). Returns it as it is now. */
function shutAgain(session: Session, game: Game | undefined, c: OpenClue): OpenClue {
  const now = game ? clueState(session, game) : null;
  if (!game || !now || now.clueId !== c.clueId) return c;
  backToBoard(session, game, { markUsed: false });
  return now;
}

/**
 * ▦ Done ▶ board as a step: the open clue closes and its tile is used up (backToBoard), and Ctrl+Z opens it again just
 * as it was, so judging it again never stacks points on its first play. Returns the clue's id (null: nothing was open).
 */
export function closeClue(session: Session, game: Game): string | null {
  const c = clueState(session, game);
  if (!c) return backToBoard(session, game);
  let closed: string | null = null;
  const last = session.actionLog?.at(-1);
  // Who picks next, as the round's policy has it (picker.ts): in seat order the next seat, alternately the scorer, else
  // the seat after whoever picked it, a Daily Double's or partner clue's player as the host named them. (Before the
  // close, which forgets who picked the tile and clears the Daily Double and the partner clue.)
  const anyRight = Object.values(clueMarks(session, c.clueId, c.clueAt ?? 0)).some((m) => m.right);
  const next = pickerAfterClose(game, session, anyRight);
  const [text, quiet] = clueSaid(game, c.ref, (name) => `${name} closed`);
  logged(
    session,
    text,
    () => {
      closed = backToBoard(session, game);
      if (next !== undefined) session.currentPickerId = next;
    },
    game,
    quiet,
  );
  const a = session.actionLog?.at(-1);
  if (a && a !== last) a.closed = c;
  return closed;
}

/**
 * The clue ↶ Reopen can open again as it was: tile `clueId` closed by a step still in the action log, with no other
 * tile opened since, the tile not put back on the board or marked as played since, and the board of its round up. Null
 * otherwise (↶ Reopen puts the tile back on the board then).
 */
export function closedClue(session: Session, clueId: string): { step: ActionEvent; clue: OpenClue } | null {
  if (!session.used[clueId]) return null;
  const log = session.actionLog ?? [];
  let i = log.length - 1;
  while (i >= 0 && log[i].closed?.clueId !== clueId && log[i].opened?.clueId !== clueId) i--;
  const step = log[i];
  const c = step?.closed;
  if (!step || !c || c.clueAt === undefined || c.clueAt !== session.openedAt || !canOpen(session, c)) return null;
  // (A later step that put the tile back or marked it as played moved on from that play.)
  if (log.slice(i + 1).some((a) => `used:${clueId}` in JSON.parse(a.before))) return null;
  return { step, clue: c };
}

/** ↶ Reopen as a step: clue `clueId` opens again as it was (see closedClue). Returns whether it did. */
export function reopenClue(session: Session, game: Game, clueId: string): boolean {
  const found = closedClue(session, clueId);
  if (!found) return false;
  const c = found.clue;
  const last = session.actionLog?.at(-1);
  const [text, quiet] = clueSaid(game, c.ref, (name) => `${name} opened again`);
  logged(
    session,
    text,
    () => {
      delete session.used[clueId];
      if (session.lastClosed === clueId) session.lastClosed = null;
      openAgain(session, c);
    },
    game,
    quiet,
  );
  const a = session.actionLog?.at(-1);
  if (a && a !== last) a.opened = copy(c);
  return session.phase === 'clue';
}

// ---------- 💰 An Everyone wagers tile: opened, left, closed and opened again (session.ts wagerTile, wagerView) ----------
// It's played by the Final's machine on its board round, so closing it is the Final's last step going back to the board
// instead of on to the next round. Its state stays in Session.finals under its clue's id, so it opens again at the step
// it was closed at, as a Final does.

/**
 * Open a 💰 Everyone wagers tile: its category on stage and the wagers taken (or its reveals, for one closed at them).
 * Not a step, as opening a tile isn't. Who picked it is noted with its state as this play of it opens, and read back when
 * the same play opens `again` (its close undone, or ↶ Reopen), so closing it again passes the pick on from the same
 * player. Put back on the board and picked again, whoever picks it then picked it.
 */
export function openWagerTile(session: Session, game: Game, ref: ClueRef, again = false): void {
  const found = getClue(game, ref);
  if (!found || !isWagerTile(found.clue)) return;
  const { category, clue } = found;
  const kept = session.final?.roundId === clue.id ? session.final : session.finals?.[clue.id]?.state;
  const picker = again && kept?.picker !== undefined ? kept.picker : (session.currentPickerId ?? null);
  session.openedAt = Date.now();
  session.currentClue = null;
  delete session.slide;
  session.revealed = false;
  delete session.answerWall;
  session.dd = null;
  session.partner = null;
  startFinal(session, game, wagerView(game, category, clue));
  session.final!.picker = picker;
  if (picker) session.tilePicker = picker;
  else delete session.tilePicker;
}

/** The wager tile that is up goes off the stage at any step, its state put away: the board is up, as it was left. */
export function shutWagerTile(session: Session, game: Game): void {
  stashFinal(session);
  session.phase = 'board';
  delete session.tilePicker;
  // (A card sent from its panel lasts until it closes.)
  dropOverCards(game, session);
}

/**
 * ↩ Back to the board from a 💰 wager tile's wagers (at its question or after, nothing: Ctrl+Z goes back to the wagers).
 * It stays on the board unplayed, who plays and the wagers kept; who picked it is forgotten (whoever picks it next did).
 * Not a step, as leaving a Final isn't. Returns whether it left.
 */
export function leaveWagerTile(session: Session, game: Game): boolean {
  if (!wagerTile(session, game) || session.finalStep !== 'wagers') return false;
  delete session.final!.picker;
  shutWagerTile(session, game);
  return true;
}

/**
 * A 💰 wager tile's last step (its reveals done, or nobody playing it), as a step of its own: the tile is used up, the
 * pick passes on as the round's policy has it, and the board is back. Ctrl+Z opens it again at the step it was closed
 * at. Returns its clue's id (null: none is up).
 */
export function closeWagerTile(session: Session, game: Game): string | null {
  const tile = wagerTile(session, game);
  if (!tile) return null;
  const id = tile.clue.id;
  const at = session.openedAt;
  // (A right answer never takes the pick here: several can be right. Nobody was picking as it opened: whoever picks now,
  // named by the host while it was up. But when that's only who the last close of this same play of it named (opened when
  // it was: not one put back and picked again), as that close had it: closing it again after ↶ Reopen names the same
  // seat, not the one after it. Who that close passed it on from goes in as the tile's own note, so with them gone since
  // the pick stays where it is.)
  const shut =
    session.final?.picker === null
      ? [...(session.actionLog ?? [])].reverse().find((a) => a.closedWager?.clue === id && a.closedWager.at === at)?.closedWager
      : undefined;
  // (Who it passed on to may have gone since: their leaving moved the pick to the seat after, which is that close's still.)
  const order = turnOrderOf(session);
  const again =
    !!shut &&
    (shut.next === session.currentPickerId || (!!shut.next && !order.includes(shut.next) && session.currentPickerId === nextInTurn(order, shut.from)));
  const from = again ? shut.from : session.currentPickerId;
  const next = pickerAfterClose(game, again ? { ...session, tilePicker: from, currentPickerId: from && session.currentPickerId } : session, false);
  const picker = session.final?.picker;
  const last = session.actionLog?.at(-1);
  const [text, quiet] = clueSaid(game, tile.ref, (name) => `${name} closed`);
  logged(
    session,
    text,
    () => {
      session.used[id] = true;
      session.lastClosed = id;
      if (next !== undefined) session.currentPickerId = next;
      shutWagerTile(session, game);
    },
    game,
    quiet,
  );
  const a = session.actionLog?.at(-1);
  if (a && a !== last) a.closedWager = { clue: id, at, picker, from, next: session.currentPickerId };
  return id;
}

/** Where wager tile `clueId` can open again (canOpen's rule: its board is up, no intro and nothing open), else null. */
function wagerTileOpens(session: Session, game: Game, clueId: string): ClueRef | null {
  const ref = findClueRef(game, clueId);
  const clue = ref && getClue(game, ref)?.clue;
  return clue && isWagerTile(clue) && session.phase === 'board' && !session.intro && session.currentRound === ref.round ? ref : null;
}

/**
 * Wager tile `w` open again at the step it was closed at, if it can be: the same play of it, so opened when it was and
 * picked by who picked it then (its own state has the picker of a later play, with the tile put back and picked again).
 */
function openWagerAgain(session: Session, game: Game | undefined, w: PlayedWager): void {
  const ref = game && wagerTileOpens(session, game, w.clue);
  if (!ref) return;
  openWagerTile(session, game, ref, true);
  if (w.at !== undefined) session.openedAt = w.at;
  if (w.picker === undefined) return;
  session.final!.picker = w.picker;
  if (w.picker) session.tilePicker = w.picker;
  else delete session.tilePicker;
}

/** Wager tile `w` shut again, if it's the one up. */
function shutWagerAgain(session: Session, game: Game | undefined, w: PlayedWager): void {
  if (game && wagerTile(session, game)?.clue.id === w.clue) shutWagerTile(session, game);
}

/**
 * ↶ Reopen for a 💰 wager tile, by closedClue's rules: closed by a step still in the log, no other tile opened since, not
 * put back or marked as played since, and its board up. As a step: it opens again at the step it was closed at. Returns
 * whether it did.
 */
export function reopenWagerTile(session: Session, game: Game, clueId: string): boolean {
  if (!session.used[clueId]) return false;
  const log = session.actionLog ?? [];
  let i = log.length - 1;
  while (i >= 0 && log[i].closedWager?.clue !== clueId && log[i].openedWager?.clue !== clueId) i--;
  const w = log[i]?.closedWager;
  const ref = wagerTileOpens(session, game, clueId);
  if (!w || !ref || w.at === undefined || w.at !== session.openedAt) return false;
  if (log.slice(i + 1).some((a) => `used:${clueId}` in JSON.parse(a.before))) return false;
  const was = { ...w };
  const last = log.at(-1);
  const [text, quiet] = clueSaid(game, ref, (name) => `${name} opened again`);
  logged(
    session,
    text,
    () => {
      delete session.used[clueId];
      if (session.lastClosed === clueId) session.lastClosed = null;
      openWagerAgain(session, game, was);
    },
    game,
    quiet,
  );
  const a = session.actionLog?.at(-1);
  if (a && a !== last) a.openedWager = was;
  return !!wagerTile(session, game);
}

/** Undo the newest step. Pass the game being played, so screens changed while improvising are put back too. */
export function undoAction(session: Session, game?: Game): ActionEvent | null {
  const e = session.actionLog?.pop();
  if (!e) return null;
  const after = partsOf(capture(session, game), Object.keys(JSON.parse(e.before)));
  // A clue it closed opens again as it was, one it opened again closes (before its parts: a Daily Double's player only
  // goes back onto its clue while that's open).
  if (e.opened) e.opened = shutAgain(session, game, e.opened);
  if (e.closed && canOpen(session, e.closed)) openAgain(session, e.closed);
  // (A 💰 wager tile the same way: before its parts, who picked it coming from its own state, never from the picker the
  // close named.)
  if (e.openedWager) shutWagerAgain(session, game, e.openedWager);
  if (e.closedWager) openWagerAgain(session, game, e.closedWager);
  restore(session, e.before, game);
  // Its points come off the score log (as they are now, for a redo).
  const ids = new Set(e.score?.map((x) => x.id));
  const score = session.scoreLog.filter((x) => ids.has(x.id)).map((x) => ({ ...x }));
  if (ids.size) {
    session.scoreLog = session.scoreLog.filter((x) => !ids.has(x.id));
    session.redoStack = session.redoStack.filter((id) => !ids.has(id));
    // A change that replaced an earlier one (a Final verdict given again) brings that one back.
    for (const x of score) if (x.replaces) for (const y of session.scoreLog) if (y.id === x.replaces) y.undone = false;
  }
  session.actionRedo ??= [];
  session.actionRedo.push({ ...e, after, score: score.length ? score : undefined });
  return e;
}

export function redoAction(session: Session, game?: Game): ActionEvent | null {
  const e = session.actionRedo?.pop();
  if (!e?.after) return null;
  const before = partsOf(capture(session, game), Object.keys(JSON.parse(e.after)));
  if (e.closed) e.closed = shutAgain(session, game, e.closed);
  if (e.opened && canOpen(session, e.opened)) openAgain(session, e.opened);
  if (e.closedWager) shutWagerAgain(session, game, e.closedWager);
  if (e.openedWager) openWagerAgain(session, game, e.openedWager);
  restore(session, e.after, game);
  if (e.score?.length) {
    // (What they replaced stops counting again.)
    for (const x of e.score) if (x.replaces) for (const y of session.scoreLog) if (y.id === x.replaces) y.undone = true;
    // Each back where its time puts it (where the Undo took it from), not at the end: Ctrl+Z then still takes back the
    // newest change first, a score given after the step before the step itself.
    for (const x of e.score) {
      let at = session.scoreLog.length;
      while (at > 0 && session.scoreLog[at - 1].ts > x.ts) at--;
      session.scoreLog.splice(at, 0, { ...x });
    }
  }
  session.actionLog ??= [];
  session.actionLog.push({ ...e, before, after: undefined });
  return e;
}

/** What one Undo in play (Ctrl+Z: a score change or a step, whichever came last) took back, by its step id. */
export interface Undone {
  log: 'score' | 'action';
  id: string;
}

/**
 * Which log the next Redo in play takes from, going back the way the Undos went (`undone`, newest last): it's taken
 * off `undone`, with any newer ones that can't be redone any more (a new change since, the score log's own Undo or
 * Restore). With nothing to go by (after a reload), the action log goes first.
 */
export function redoFrom(session: Session, undone: Undone[]): 'score' | 'action' | undefined {
  return redoLog(session.scoreLog, session.redoStack, session.actionRedo ?? [], undone);
}

/** redoFrom over the stacks given (redoOrder goes through copies of them). */
function redoLog(
  scoreLog: readonly ScoreEvent[],
  redoStack: readonly string[],
  actionRedo: readonly { id: string }[],
  undone: Undone[],
): 'score' | 'action' | undefined {
  const top = scoreLog.find((x) => x.id === redoStack.at(-1));
  for (let u = undone.pop(); u; u = undone.pop()) {
    if (u.log === 'action' ? actionRedo.at(-1)?.id === u.id : !!top && stepOf(top) === u.id) return u.log;
  }
  return actionRedo.length ? 'action' : redoStack.length ? 'score' : undefined;
}

/**
 * Every Redo there is, in the order pressing Ctrl+Y again and again would bring them back (the next one first): redoFrom
 * and the score log's redo gone through on copies, so nothing it reads changes. (A score step undone, restored in 📜 Log
 * and undone again is the next Redo, whatever its time.)
 */
export function redoOrder(session: Session, undone: readonly Undone[]): UndoStep[] {
  const u = [...undone];
  const stack = [...session.redoStack];
  const actions = [...(session.actionRedo ?? [])];
  const out: UndoStep[] = [];
  while (stack.length || actions.length) {
    if (redoLog(session.scoreLog, stack, actions, u) === 'action') {
      const a = actions.pop()!;
      out.push({ log: 'action', id: a.id, ts: a.ts });
      continue;
    }
    // As redo() goes: the ids on top, until one from another step.
    let first: ScoreEvent | undefined;
    while (stack.length) {
      const e = session.scoreLog.find((x) => x.id === stack.at(-1));
      if (e && first && stepOf(e) !== stepOf(first)) break;
      stack.pop();
      if (e && !first) first = e;
    }
    if (first && !out.some((x) => x.log === 'score' && x.id === stepOf(first!))) out.push({ log: 'score', id: stepOf(first), ts: first.ts });
  }
  return out;
}

/** What going on from each of the Final's steps is called in the history (the steps that are undoable). */
const FINAL_STEPS: Partial<Record<NonNullable<Session['finalStep']>, string>> = {
  wagers: 'Wagers locked, question shown',
  question: 'Final answer shown',
  // (Players' or teams' reveals: the same words for both.)
  answer: 'Reveals started',
};

/**
 * The Final's next step. Going on from the wagers to the question, the question to the answer and the answer to the
 * reveals are undoable steps: each Ctrl+Z goes back one (to the wagers as they were, not into them, so a wager is never
 * lost once the question is up). A 💰 wager tile's the same, but for where it ends: the board (closeWagerTile).
 */
export function finalNextStep(session: Session, game: Game): void {
  // Nobody plays: the wager screen goes straight on to the next round (not a step, like any round change).
  const skip = session.finalStep === 'wagers' && !session.final?.players.length;
  const tile = wagerTile(session, game);
  if (tile && (skip || session.finalStep === 'reveal')) return void closeWagerTile(session, game);
  const text =
    session.phase === 'final' && session.finalStep && !skip
      ? tile && session.finalStep === 'question'
        ? 'Answer shown'
        : FINAL_STEPS[session.finalStep]
      : undefined;
  if (text) logged(session, text, () => finalNext(session, game));
  else finalNext(session, game);
}

/** Show or hide the answer (R): in a Final, as a step (Ctrl+Z hides or shows it again). */
export function revealStep(session: Session, game: Game): void {
  if (session.phase !== 'final') return toggleReveal(session);
  const what = wagerTile(session, game) ? 'Answer' : 'Final answer';
  logged(session, `${what} ${answerShowing(session) ? 'hidden' : 'shown'}`, () => toggleReveal(session));
}

/**
 * 🎭 Who was who: the deal's players and their parts on stream, or off it again, as a step (Ctrl+Z takes it back). Only
 * the host's press shows it, and only for a deal that was sent.
 */
export function whoWasWhoStep(session: Session, show: boolean): boolean {
  const d = session.deal;
  if (!d || d.stage !== 'sent' || !!d.shown === show) return false;
  logged(session, show ? `Who was who shown (${d.name})` : `Who was who hidden (${d.name})`, () => {
    if (show) d.shown = true;
    else delete d.shown;
  });
  return true;
}

/** Make a player the one who picks the next clue (undefined: nobody), as a step. `how` goes after it: " (roll-off)". */
export function setPicker(session: Session, playerId: string | undefined, how = ''): void {
  if (session.currentPickerId === playerId) return;
  const who = session.players.find((p) => p.id === playerId)?.name;
  logged(session, who ? `${who} picks next${how}` : 'No picker', () => (session.currentPickerId = playerId));
}

/** ⏭ Next picker (Shift+P): the seat after the picker picks (the last wraps round; nobody yet: the first), as a step. */
export function nextPicker(session: Session): void {
  const next = nextInTurn(turnOrderOf(session), session.currentPickerId);
  if (next) setPicker(session, next);
}

// ---------- Worn items ----------

/** Where each slot's items go on the avatar by default (avatar sizes from its center). */
export const SLOT_PLACE: Record<Wearable['slot'], { x: number; y: number; w: number }> = {
  head: { x: 0, y: -0.52, w: 0.7 },
  hand: { x: 0.55, y: 0.2, w: 0.45 },
  body: { x: 0, y: 0.38, w: 0.8 },
  badge: { x: 0.42, y: -0.38, w: 0.3 },
};

/** A slot's emoji, for worn gear with neither a picture nor an emoji of its own. */
const GEAR = { head: '🎩', hand: '🗡', body: '🛡', badge: '⭐' } as const;

/**
 * What worn gear with no picture shows on the avatar: its own emoji (⛑ Helmet), else its slot's (🎩 on the head). Not a
 * letter, a digit or a currency sign ("$" goes with a number, not on a head).
 */
export function wornEmoji(f: Pick<StatField, 'symbol' | 'wearable'>): string {
  const own = f.symbol?.trim();
  return own && !/^[\p{L}\p{N}\p{Sc}]/u.test(own) ? own : f.wearable ? GEAR[f.wearable.slot] : '';
}

/** A worn item's placement, with the slot's defaults filled in. */
export function wornPlace(w: Wearable): { x: number; y: number; w: number; rotate: number; behind: boolean } {
  const d = SLOT_PLACE[w.slot];
  return { x: w.x ?? d.x, y: w.y ?? d.y, w: w.w ?? d.w, rotate: w.rotate ?? 0, behind: !!w.behind };
}

/**
 * The worn tokens a player wears (their fields: the look is `wearable`) that `viewer` sees, as the show has them
 * (liveGame): on the stage (by default), never a 🔒 one, which would show on stream on the avatar. Two of one worn show
 * once (AvatarToken keys its gear by token id).
 */
export function wornTokens(game: Game, session: Session, playerId: string, viewer: Viewer = STAGE_VIEWER): StatField[] {
  const live = liveGame(game, session);
  return playerTokens(live).filter((f) => !!f.wearable && wornCount(live, session, playerId, f) > 0 && statSeenBy(f, viewer, playerId));
}
