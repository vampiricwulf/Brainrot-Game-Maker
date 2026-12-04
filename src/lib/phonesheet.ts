// 📱 Each phone's own tokens and stats (tokens spec §8): what a seat (a player, or a team) holds, as that seat may see
// it, for its phones only (HostState.sheets; phoneView gives each phone its own seat's). Read only through
// visibility.ts, as the seat sees things and as the show has the tokens (liveGame: one shown on the plates mid-show
// counts as seen): never a 🔒 host-only token or stat, nor another seat's holder-only one. Each row is built from the
// few words a phone shows (SheetRow): never host notes, descriptions, Spend buttons, prices or pictures. The plates
// setting doesn't matter here (it's about the stream). Pure: buzz.test.ts.
import { cleanSheets, type SheetRow } from './buzzproto';
import { GAME_OWNER, type Game, type Id, type Session, type StatField } from './model';
import { chipAtZero, counterName, formatStat, gameFields, playerFields, statNumber, statValue, wornCount } from './toolset';
import { liveGame, shownStats, STAGE_VIEWER, statSeenBy, statWhere, type Viewer } from './visibility';

export type { SheetRow };

/** A token's count as its row says it: "3", "7 / 10" for a bar (its emoji goes apart, in `symbol`). */
const countWords = (f: StatField, n: number): string => formatStat({ ...f, symbol: undefined }, n);

/** A token's emoji or sign, if it has one. */
const symbolOf = (f: StatField): Pick<SheetRow, 'symbol'> => (f.symbol?.trim() ? { symbol: f.symbol.trim() } : {});

/** `n` as a row's `qty`: a whole number, 0 or more (a count below 0, or a part of one, is said in `value` alone). */
const qtyOf = (n: number): Pick<SheetRow, 'qty'> => (Number.isSafeInteger(n) && n >= 0 ? { qty: n } : {});

/**
 * Seat `seatId`'s sheet, as its phones may see it: its own tokens (seen by everyone, only by their holder, or shown on
 * the plates for this show), then its stats, then the game's and opponents' tokens everyone sees (`group: 'game'`).
 * A row only its holder sees (as the show has it now) says so (`holder`).
 * A token held like a thing (a Potion, a Helmet, Mario) or made up during the show is listed only while held; a plain
 * count (🎟 0, hearts) even at 0. A text or Tags stat with nothing in it is left out.
 */
export function phoneSheet(game: Game, session: Session, seatId: Id): SheetRow[] {
  const live = liveGame(game, session);
  const viewer: Viewer = { kind: 'seat', id: seatId };
  const madeUp = new Set((session.madeUp ?? []).map((f) => f.id));
  const tokens: SheetRow[] = [];
  const stats: SheetRow[] = [];
  for (const f of shownStats(live, viewer, 'sheet', seatId)) {
    // (Only its holder sees it, as the show has it now: their phone keeps it off the line under their name.)
    const mine: Pick<SheetRow, 'holder'> = statWhere(f) === 'holder' ? { holder: true } : {};
    if (f.type === 'number') {
      const n = statNumber(live, session, seatId, f);
      if (n === 0 && (!chipAtZero(f) || madeUp.has(f.id))) continue;
      const worn = f.wearable ? wornCount(live, session, seatId, f) : 0;
      tokens.push({
        kind: 'token',
        name: f.name,
        value: f.unique ? '' : countWords(f, n),
        ...symbolOf(f),
        ...qtyOf(n),
        ...(worn > 0 ? { worn } : {}),
        ...(!f.unique && !chipAtZero(f) ? { thing: true as const } : {}),
        ...mine,
      });
      continue;
    }
    const v = statValue(live, session, seatId, f);
    if (f.type === 'checkbox') stats.push({ kind: 'stat', name: f.name, value: v ? 'Yes' : 'No', ...mine });
    else {
      const text = formatStat(f, v).trim();
      if (text) stats.push({ kind: 'stat', name: f.name, value: text, ...mine });
    }
  }
  const shared: SheetRow[] = [];
  for (const f of gameFields(live)) {
    if (f.type !== 'number' || !statSeenBy(f, viewer)) continue;
    const n = statNumber(live, session, GAME_OWNER, f);
    shared.push({ kind: 'token', name: counterName(f), value: countWords(f, n), ...symbolOf(f), ...qtyOf(n), group: 'game' });
  }
  return [...tokens, ...stats, ...shared];
}

/**
 * Whether the game has sheets at all (spec §8): something a seat could see on one, as the show has it (liveGame): a
 * player's token or stat seen by anyone (on the strip, the sheet, its holder's phone, or shown on the plates mid-show),
 * a game's or opponent's token everyone sees, or a token made up during the show. It goes by the game alone, never by
 * who holds what or whose phone is in, so phones showing Your tokens never says who holds a token.
 */
export function sheetsOn(game: Game, session: Session): boolean {
  if (session.madeUp?.length) return true;
  return (liveGame(game, session).statFields ?? []).some((f) => (f.owner ? f.type === 'number' && statSeenBy(f, STAGE_VIEWER) : statWhere(f) !== 'hidden'));
}

/**
 * The sheets for the seats `seatIds` (those with a connected phone in the room), within the room's limits (cleanSheets:
 * rows and bytes). Every one of them is given a sheet, an empty one too, so the room's bytes are shared out by the seats
 * with a phone (public), never by which of them hold anything, and a seat's Your tokens stays when the only holder's
 * phone drops or they spend their last. None when the game has nothing a seat could see (sheetsOn): a game of points
 * alone sends phones nothing new.
 */
export function sheetsFor(game: Game, session: Session, seatIds: readonly Id[]): Record<Id, SheetRow[]> | null {
  if (!sheetsOn(game, session)) return null;
  const ids = seatIds.filter((id) => session.players.some((p) => p.id === id));
  const all = Object.fromEntries(ids.map((id) => [id, phoneSheet(game, session, id)]));
  return cleanSheets(all, ids) ?? {};
}

/**
 * 🔒 Lock seats is worth a hint by the room's own box (spec §8): the game has a holder-only token or stat (as the show
 * has them: one shown on the plates is everyone's now), phone buzzers are on, a room is up and its seats aren't locked.
 * While they aren't, a phone may switch to another seat and see that seat's holder-only rows. (It names no token.)
 */
export function lockSeatsHint(game: Game, session: Session, phonesOn: boolean): boolean {
  if (!phonesOn || !session.remote || session.remote.locked) return false;
  return playerFields(liveGame(game, session)).some((f) => statWhere(f) === 'holder');
}
