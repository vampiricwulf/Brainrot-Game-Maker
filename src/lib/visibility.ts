// Who sees what (Forge Phase 1, forge §3.10): the one place that reads a stat's or a token's `audience`. Every stage,
// panel and phone renderer asks here (statSeenBy, shownStats, tokenWords, maskedTokenLabel) and says hidden things in
// the same masked words ("a token", "some tokens", "🔒 Token N", "•••", "Ann’s tokens changed"). A token can be seen by
// everyone (on the stats strip or the player sheet), only its holder (their phone) and the host, or the host alone; the
// host can show one on the plates for a show (Session.shown: liveGame). Pure: visibility.test.ts.
import { GAME_OWNER, type Game, type Id, type Session, type StatField } from './model';

/**
 * Who is looking: the host's own window (with an audience window, viewers never see it), the host panel in one window
 * (it is on stream: viewers see it), the stage, or one player's (or team's) phone.
 */
export type Viewer = { kind: 'host' } | { kind: 'panel' } | { kind: 'stage' } | { kind: 'seat'; id: Id };

export const HOST_VIEWER: Viewer = { kind: 'host' };
export const PANEL_VIEWER: Viewer = { kind: 'panel' };
export const STAGE_VIEWER: Viewer = { kind: 'stage' };

/** The host panel's viewer: on stream in one window (no audience window), else the host's alone. */
export const panelViewer = (oneWindow: boolean): Viewer => (oneWindow ? PANEL_VIEWER : HOST_VIEWER);

/** Who may see a thing: everyone, only whoever owns it (and the host), or only the host. */
export interface Visibility {
  who: 'everyone' | 'owner' | 'host';
}

/**
 * Whether `viewer` sees a thing with visibility `vis` owned by `owners` (players' or teams' ids: a team is one seat).
 * The host sees everything; an owner-only thing with no owners (a game or opponent token) is the host's alone.
 */
export function viewFor(vis: Visibility, viewer: Viewer, owners: readonly Id[]): boolean {
  if (viewer.kind === 'host' || vis.who === 'everyone') return true;
  return vis.who === 'owner' && viewer.kind === 'seat' && owners.includes(viewer.id);
}

/** Whose a stat's value is: the player's (or team's) own, or nobody's for a game or opponent token. */
export const statOwners = (f: Pick<StatField, 'owner'>, playerId?: Id): Id[] => (f.owner || !playerId || playerId === GAME_OWNER ? [] : [playerId]);

/**
 * A stat's visibility: shown on the strip or the sheet is everyone's; only its holder's ('holder') is the holder's and
 * the host's; anything else (host only, or not known) the host's.
 */
export function statVisibility(f: Pick<StatField, 'audience'>): Visibility {
  return { who: f.audience === 'hud' || f.audience === 'sheet' ? 'everyone' : f.audience === 'holder' ? 'owner' : 'host' };
}

/** Whether `viewer` sees stat `f` (player `playerId`'s, for a player's own). */
export const statSeenBy = (f: Pick<StatField, 'audience' | 'owner'>, viewer: Viewer, playerId?: Id): boolean =>
  viewFor(statVisibility(f), viewer, statOwners(f, playerId));

/**
 * Where a stat shows for viewers: the stats strip, only the player sheet, only its holder (their phone), or nowhere
 * (host only, or not known).
 */
export function statWhere(f: Pick<StatField, 'audience'>): StatField['audience'] {
  return f.audience === 'hud' || f.audience === 'sheet' || f.audience === 'holder' ? f.audience : 'hidden';
}

/**
 * The players' own stats `viewer` sees: on the stats strip ('hud'), or on a player's sheet or card ('sheet': the strip's
 * too, the holder-only ones for their holder, and for the host the host-only ones). Never a game or opponent token
 * (one value, not a player's).
 */
export function shownStats(game: Game, viewer: Viewer, where: 'hud' | 'sheet', playerId?: Id): StatField[] {
  return (game.statFields ?? []).filter((f) => !f.owner && (where === 'sheet' || statWhere(f) === 'hud') && statSeenBy(f, viewer, playerId));
}

/** What a value nobody may see here shows instead. */
export const MASK = '•••';

// ---------- A show's tokens: made up mid-show, and shown on the plates or hidden from them (liveGame) ----------

/** Each live game's game as written (liveGame). */
const bases = new WeakMap<Game, Game>();
/** Each token liveGame changed, its field as the game has it (whose audience is the authored one). */
const authoredOf = new WeakMap<StatField, StatField>();
/** Each game's live game last made, and what it was made from (the show's choices, and the game's fields as they were). */
const lives = new WeakMap<Game, { key: string; from: StatField[]; game: Game }>();

/**
 * A field as the game has it (not as a show changed it: liveGame). A step's quiet words go by it, as they're kept: a
 * token shown on the plates now may be hidden again by the time a redo row or a toast says them.
 */
export const authored = (f: StatField): StatField => authoredOf.get(f) ?? f;

/** The game as written, for a live game (liveGame); any other game is itself. */
export const baseGame = (game: Game): Game => bases.get(game) ?? game;

/**
 * A token as the show has it (`shown`: Session.shown's word for it): shown on the plates (true: one only its holder or
 * the host sees is seen on the player sheet too, for this show) or off them (false).
 */
function showing(f: StatField, shown: boolean | undefined): StatField {
  if (shown === undefined || f.type !== 'number') return f;
  const g: StatField = { ...f };
  if (shown) {
    if (statVisibility(f).who !== 'everyone') g.audience = 'sheet';
    g.onPlates = true;
  } else delete g.onPlates;
  authoredOf.set(g, authored(f));
  return g;
}

/**
 * The game as a show plays it (tokens spec §6): its stats and tokens, then the tokens made up during the show
 * (Session.madeUp), each token shown on the plates or hidden from them as the host chose (Session.shown). The game itself
 * when the show changes nothing. Read only: write to the game, never to this (it shares everything but `statFields` with
 * the game, and the tokens the show changed are copies). Kept per game while the show's choices stay the same, and the
 * same for a live game given again.
 */
export function liveGame(game: Game, session?: Pick<Session, 'shown' | 'madeUp'> | null): Game {
  const base = baseGame(game);
  const fields = base.statFields ?? [];
  const shown = session?.shown;
  const made = (session?.madeUp ?? []).filter((f) => !fields.some((x) => x.id === f.id));
  const over = shown ? fields.filter((f) => f.type === 'number' && typeof shown[f.id] === 'boolean') : [];
  if (!over.length && !made.length) return base;
  const key = JSON.stringify([shown ?? null, made, over, fields.map((f) => f.id)]);
  const hit = lives.get(base);
  // (Only while it's still made of the same things: a field the game replaced since (an edit sent to another window
  // swaps the whole field), or anything else of the game's replaced, makes it again. A Svelte state proxy is the same
  // object each time it's read, and a new one for an object put in its place.)
  if (hit?.key === key && same(hit, base, fields)) return hit.game;
  const live: Game = { ...base, statFields: [...fields, ...made].map((f) => showing(f, shown?.[f.id])) };
  bases.set(live, base);
  lives.set(base, { key, from: [...fields], game: live });
  return live;
}

/** Whether a live game kept for `base` is still made of `base`'s fields and parts as they are now. */
function same(hit: { from: StatField[]; game: Game }, base: Game, fields: readonly StatField[]): boolean {
  if (hit.from.length !== fields.length || hit.from.some((f, i) => f !== fields[i])) return false;
  const live = hit.game as unknown as Record<string, unknown>;
  const now = base as unknown as Record<string, unknown>;
  // (Not counting statFields: the live game always has it, a game may not.)
  const keys = Object.keys(now).filter((k) => k !== 'statFields');
  return keys.length === Object.keys(live).filter((k) => k !== 'statFields').length && keys.every((k) => live[k] === now[k]);
}

/** The tokens (numbers) as a show has them: the game's, then the ones made up during it, shown or hidden as it chose. */
export function tokenFields(game: Game, session?: Pick<Session, 'shown' | 'madeUp'> | null): StatField[] {
  return (liveGame(game, session).statFields ?? []).filter((f) => f.type === 'number');
}

/**
 * What the show's choice for a token is to be, to show it on the plates (`show`) or hide it from them: undefined when
 * that's what the round being played shows without it (`without`: on its plates as the game has it, with the show's
 * other choices; toolset setShown), so no choice is kept.
 */
export function shownChoice(without: boolean, show: boolean): boolean | undefined {
  return without === show ? undefined : show;
}

/**
 * The tokens on the plates with the show's choices now that weren't with its choices before (`before`: Session.shown as
 * it was): a reveal's. The plates take their counts down as they are (platediff), so a reveal never pops "+3".
 */
export function revealedOnPlates(game: Game, session: Pick<Session, 'shown' | 'madeUp'>, before: Session['shown']): Id[] {
  const was = new Set(tokenFields(game, { ...session, shown: before }).flatMap((f) => (f.onPlates ? [f.id] : [])));
  return tokenFields(game, session)
    .filter((f) => f.onPlates && !was.has(f.id))
    .map((f) => f.id);
}

// ---------- The masked words ----------

/** A token as its menus, chips and steps head it: its symbol when it's an emoji, then its name ("🎟 Tickets", "The Boss: HP"). */
export function tokenHeading(f: Pick<StatField, 'name' | 'symbol' | 'owner' | 'opponent'>): string {
  const name = f.owner === 'opponent' && f.opponent ? `${f.opponent}: ${f.name}` : f.name;
  return `${f.symbol && !/^[\p{L}\p{N}\p{Sc}]/u.test(f.symbol) ? `${f.symbol} ` : ''}${name}`;
}

/**
 * `n` of token `f` as `viewer` may hear it (held by `holder`): "2 🧪 Potion", "Mario" (one of a kind: no number), or one
 * it doesn't see as "a token" / "some tokens", never by name or number. A token gone: "a token" too.
 */
export function tokenWords(f: StatField | undefined, n: number, viewer: Viewer, holder?: Id): string {
  const k = Math.max(1, Math.round(Math.abs(n)) || 1);
  if (!f || !statSeenBy(f, viewer, holder)) return k > 1 ? 'some tokens' : 'a token';
  return f.unique ? tokenHeading(f) : `${k} ${tokenHeading(f)}`;
}

/**
 * The name of a pile of `n` of token `f` dropped during the show, as the stage may say it: "3 🧪 Potion", or "🔒 some
 * tokens" for one viewers don't see. (Its text, without a picture, is "📦 " and this.)
 */
export function pileName(f: StatField, n: number): string {
  const words = tokenWords(f, n, STAGE_VIEWER);
  return statSeenBy(f, STAGE_VIEWER) ? words : `🔒 ${words}`;
}

/**
 * Token or stat `f`'s number among `fields`' ones viewers don't all see, as the game has them (a show's reveal never
 * renumbers the others): tokens and stats numbered apart. 1 on.
 */
function lockNumber(fields: readonly StatField[], f: StatField): number {
  const token = f.type === 'number';
  const locked = fields.filter((x) => (x.type === 'number') === token && statVisibility(authored(x)).who !== 'everyone');
  return locked.findIndex((x) => x.id === f.id) + 1 || locked.length + 1;
}

/**
 * A token or stat as a list, a chip or a card names it to `viewer` (player `playerId`'s, for a player's own): its name
 * (`name`: "The Boss: HP"), or "🔒 Token 2" ("🔒 Stat 1" for a stat) for one it doesn't see, numbered in `fields`' order
 * among those not everyone sees as the game has them, so the host can still tell them apart and a reveal renumbers none.
 */
export function maskedStatLabel(fields: readonly StatField[], f: StatField, viewer: Viewer, name: string = f.name, playerId?: Id): string {
  if (statSeenBy(f, viewer, playerId)) return name;
  return `🔒 ${f.type === 'number' ? 'Token' : 'Stat'} ${lockNumber(fields, f)}`;
}

/** maskedStatLabel over a game's own tokens and stats (a live game's: the game's, as it's written). */
export function maskedTokenLabel(game: Game, f: StatField, viewer: Viewer, name: string = f.name, playerId?: Id): string {
  return maskedStatLabel(baseGame(game).statFields ?? [], f, viewer, name, playerId);
}

/**
 * maskedTokenLabel by the game's own visibility, whatever the show changed: "🔒 Token 2" for one only its holder or the
 * host sees as the game has it, even shown on the plates now (a step's quiet words, kept for good: tokens spec §6).
 */
export function authoredTokenLabel(game: Game, f: StatField, viewer: Viewer): string {
  return maskedTokenLabel(game, authored(f), viewer);
}

/** A stat's value as `viewer` may read it (`text`: as formatStat writes it), or "•••". */
export const statText = (f: Pick<StatField, 'audience' | 'owner'>, text: string, viewer: Viewer, playerId?: Id): string =>
  statSeenBy(f, viewer, playerId) ? text : MASK;

/**
 * A change to a token or stat as `viewer` may hear it: "Pot +100", "Ann: HP −1", "Ann: Class = Bard"; one it doesn't
 * see, "Ann’s tokens changed" / "a token changed" (no name, no number; "stats" for a stat). `change`: "+100", "= 5";
 * `who`: the player's name, for a player's own.
 */
export function statWords(
  f: Pick<StatField, 'name' | 'audience' | 'owner'> & { type?: StatField['type'] },
  change: string,
  viewer: Viewer,
  who?: string,
  playerId?: Id,
): string {
  if (statSeenBy(f, viewer, playerId)) return `${who ? `${who}: ` : ''}${f.name} ${change}`;
  const what = f.type === undefined || f.type === 'number' ? 'token' : 'stat';
  // (A game's or an opponent's: never whose, as the panel's "🔒 Token 2" for it doesn't say "The Boss".)
  return who && !f.owner ? `${who}’s ${what}s changed` : `a ${what} changed`;
}

// ---------- Setters (the editor's "Shows") ----------

/** Set where a stat shows. A host-only or holder-only one leaves the score plates (they're on stream). */
export function setStatWhere(f: StatField, where: StatField['audience']): void {
  f.audience = where;
  if (where === 'hidden' || where === 'holder') delete f.onPlates;
}

/**
 * A game's or an opponent's token has no holder: one seen only by its holder becomes host only (and leaves the plates).
 * (The editor's Owner: see toolset.ts setStatOwner.)
 */
export function fitOwnerAudience(f: StatField): void {
  if (f.owner && f.audience === 'holder') setStatWhere(f, 'hidden');
}

/**
 * A number's or Yes/no stat's one "Shows" choice in the editor, made of its `audience` and `onPlates`: on the score
 * plates and the stats strip ('plates'), on the plates but not the strip ('plates-sheet'), on the strip ('hud'), only on
 * the player sheet ('sheet'), 🔒 only its holder ('holder'), or 🔒 host only ('hidden'). A game's or an opponent's token
 * (one value, no strip or sheet of its own) has three: a plate of its own ('plates'), everyone sees it ('hud'), host
 * only ('hidden').
 */
export type StatShows = 'plates' | 'plates-sheet' | 'hud' | 'sheet' | 'holder' | 'hidden';

/** The "Shows" choice a stat's fields make (every saved state is one of them: a host-only one is never on the plates). */
export function statShows(f: Pick<StatField, 'audience' | 'onPlates' | 'owner'>): StatShows {
  const where = statWhere(f);
  if (where === 'hidden' || where === 'holder') return f.owner ? 'hidden' : where;
  // (A game's or an opponent's token left on "Only on the player sheet" by an older copy: everyone sees it.)
  if (f.owner) return f.onPlates ? 'plates' : 'hud';
  if (f.onPlates) return where === 'hud' ? 'plates' : 'plates-sheet';
  return where;
}

/**
 * Set a stat's "Shows" choice: its `audience` and `onPlates` together (one step). A game's or an opponent's token keeps
 * an audience viewers see as it was ('sheet' from an older copy stays), so only what was picked changes; it's never
 * its holder's only (host only then).
 */
export function setStatShows(f: StatField, shows: StatShows): void {
  if (shows === 'hidden' || shows === 'holder') return setStatWhere(f, f.owner ? 'hidden' : shows);
  const audience: StatField['audience'] =
    f.owner && statVisibility(f).who === 'everyone' ? f.audience : shows === 'sheet' || shows === 'plates-sheet' ? 'sheet' : 'hud';
  setStatWhere(f, audience);
  if ((shows === 'plates' || shows === 'plates-sheet') && (f.type === 'number' || f.type === 'checkbox')) f.onPlates = true;
  else delete f.onPlates;
}
