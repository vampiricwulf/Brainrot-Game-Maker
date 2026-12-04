// What the ▶ Play screen says about the players' phones while the buzzer room is up: the Start bar's line (who's in, who
// it's waiting for), each 👥 row's phone in words, and the 📱 card's folded buzzer options. Pure: unit-tested in
// phonewords.test.ts.
import { KICK_BLOCK_MS } from '../lib/buzzproto';
import type { GameSettings } from '../lib/model';

/** A player (a team, with Teams on) as the room line needs them. */
export interface LinePlayer {
  id: string;
  name: string;
}
/** A phone in the room, as the room last listed it. */
export interface LinePhone {
  seatId: string | null;
  connected: boolean;
  /** Teams: the person on this phone. */
  member?: string;
}

/**
 * Who has joined, in the 📱 card's words ("1 of 3 joined", teams "3 people on 2 of 3 teams"), and the players (teams)
 * no phone is in for yet, by name ("Player 2" for a blank one, as it plays).
 */
export function whoJoined(players: readonly LinePlayer[], phones: readonly LinePhone[], teams = false): { joined: string; waiting: string[] } {
  const inNow = (id: string) => phones.some((ph) => ph.seatId === id && ph.connected);
  const k = players.filter((p) => inNow(p.id)).length;
  const waiting = players.flatMap((p, i) => (inNow(p.id) ? [] : [p.name.trim() || `${teams ? 'Team' : 'Player'} ${i + 1}`]));
  if (!teams) return { joined: `${k} of ${players.length} joined`, waiting };
  const people = phones.filter((ph) => ph.member && ph.connected && players.some((p) => p.id === ph.seatId)).length;
  return { joined: `${people} ${people === 1 ? 'person' : 'people'} on ${k} of ${players.length} teams`, waiting };
}

/** "waiting for Bob, Cat", the first `most` names, then "+2 more" (the bar's line keeps to one line). */
export function waitingFor(names: readonly string[], most = 3): string {
  if (!names.length) return '';
  const shown = names.slice(0, most).join(', ');
  return `waiting for ${shown}${names.length > most ? ` +${names.length - most} more` : ''}`;
}

/**
 * Start game ▶ with the room up and some players' phones not in it: "Bob and Cy haven’t joined on their phones." (a few
 * names, then how many more; none: ''). `teams`: "Red has nobody on a phone yet."
 */
export function notJoined(names: readonly string[], teams = false, most = 3): string {
  if (!names.length) return '';
  const all = names.length <= most;
  const shown = all ? names.slice(0, -1) : names.slice(0, most);
  const last = all ? names[names.length - 1] : `${names.length - most} more`;
  const who = shown.length ? `${shown.join(', ')} and ${last}` : last;
  // (Teams: a team's row waits for anyone on it.)
  if (teams) return `${who} ${names.length === 1 ? 'has' : 'have'} nobody on a phone yet.`;
  return names.length === 1 ? `${who} hasn’t joined on their phone.` : `${who} haven’t joined on their phones.`;
}

/** How a 👥 row's phone is: its words, their tone, and a tooltip saying what it means. */
export interface PhoneWord {
  text: string;
  tone: 'good' | 'warn' | 'plain';
  title: string;
}
/** What the room says about one player's seat. */
export interface SeatSeen {
  /** The room can be reached (its list of phones is the room's now). */
  online: boolean;
  /** Their phone: in the room now, holding the seat but gone quiet, or none. */
  phone: 'in' | 'away' | null;
  /** When it went quiet (ms), when known. */
  awaySince?: number | null;
  /** When the host kicked its phone (ms), if they did. */
  kickedAt?: number;
  /** 🔒 Lock seats is on. */
  locked?: boolean;
}

/** "1:40": minutes and seconds. */
const clock = (ms: number): string => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/** A 👥 row's phone in words, at `now`: 📱 in, 📱 waiting, 📵 lost 0:12, ⛔ kicked 1:40 (how long ago), 🔒 locked out. */
export function phoneWord(s: SeatSeen, now: number): PhoneWord {
  if (!s.online) return { text: '📱 out of reach', tone: 'plain', title: 'The buzzer room isn’t reachable right now' };
  if (s.phone === 'in') return { text: '📱 in', tone: 'good', title: 'Their phone is in the room' };
  if (s.phone === 'away') {
    const t = s.awaySince != null ? clock(now - s.awaySince) : '';
    return {
      text: `📵 lost${t ? ` ${t}` : ''}`,
      tone: 'warn',
      title: `Their phone dropped out${t ? ` ${t} ago` : ''}: it comes back by itself (on a new phone: 📱 Free seat, on their row)`,
    };
  }
  if (s.kickedAt !== undefined && now - s.kickedAt < KICK_BLOCK_MS) {
    return {
      text: `⛔ kicked ${clock(now - s.kickedAt)}`,
      tone: 'warn',
      title: `Kicked: that phone can't take this seat for another ${clock(KICK_BLOCK_MS - (now - s.kickedAt))} (↩ Let back, on their row, lets it now)`,
    };
  }
  if (s.locked) return { text: '🔒 locked out', tone: 'plain', title: 'Lock seats keeps new phones out: untick 🔒 Lock seats to let their phone in' };
  return { text: '📱 waiting', tone: 'plain', title: 'No phone has their seat yet: they open the link and tap their name' };
}

/**
 * The 📱 card's ▸ Buzzer options fold, closed: each option as it's set ("new players can ask: no · colors on phones · 1 s early
 * wait"). With Teams on, the two options teams leave out aren't named. (When the buzzers open is ⚖ Rules'.)
 */
export function buzzerGist(s: Pick<GameSettings, 'phoneJoin' | 'phoneColorsOff' | 'earlyBuzzLock' | 'buzzTeams'>): string {
  const wait = s.earlyBuzzLock ?? 1;
  // (When the buzzers open is in ⚖ Rules › Countdown: its gist says it.)
  return [
    ...(s.buzzTeams
      ? []
      : [s.phoneJoin ? 'new players can ask: yes' : 'new players can ask: no', s.phoneColorsOff ? 'no colors on phones' : 'colors on phones']),
    wait ? `${wait} s early wait` : 'no early wait',
  ].join(' · ');
}

/**
 * Nobody new can join tonight's room: the seats are locked, or (without teams, where people join a team any time) every
 * seat has its phone and a phone can't add a player (new players can't ask, or the game has its most players). The
 * stage's join headings say "📱 Players’ buzzers" then, not "📱 Join on your phone", and the badge leaves out the link.
 */
export function roomClosed(o: {
  locked: boolean;
  teams: boolean;
  players: readonly { id: string }[];
  phones: readonly { seatId: string | null }[];
  phoneJoin: boolean;
  max: number;
}): boolean {
  if (o.locked) return true;
  if (o.teams) return false;
  const seated = o.players.every((p) => o.phones.some((ph) => ph.seatId === p.id));
  return seated && (!o.phoneJoin || o.players.length >= o.max);
}

/** One name in the room's needs-attention line: whose row it opens, and how their phone is (in the rows' words). */
export interface AttentionItem {
  id: string;
  name: string;
  /** "📵 lost 0:40", "⛔ kicked 1:10", "🔒 locked out", "not back", "nobody yet" (a team), "📵 lost" (a team's person). */
  word: string;
}
/** The room's needs-attention line: the seats with a problem, then the ones no phone is in yet. */
export interface Attention {
  /** The room can't be reached: "📱 out of reach", nothing listed (its list is stale). */
  down: boolean;
  /** The seats with a problem, in seat order. */
  problems: AttentionItem[];
  /** The seats with no phone yet ("📱 waiting: Dee, Eve"), shown up to `most`. */
  waiting: AttentionItem[];
  /** How many more are waiting than `waiting` shows ("+2 more"). */
  more: number;
  /** Nothing at all: "Everyone’s in". */
  allIn: boolean;
}

/**
 * Who in the buzzer room needs the host (the 📱 chip's pop-up and ▶ Play's 📱 card), in the 👥 rows' own words
 * (phoneWord's, so the room and the rows never say one state two ways): the seats with a problem (📵 lost 0:40, ⛔ kicked
 * 1:10, 🔒 locked out, not back after a new room), then the seats no phone is in yet, up to `most` ("+2 more"). With
 * Teams: the teams nobody is on, and each person whose phone is lost ("Zed (Red)"). Nothing: "Everyone’s in".
 */
export function roomAttention(
  players: readonly LinePlayer[],
  phones: readonly (LinePhone & { name?: string })[],
  o: {
    online: boolean;
    now: number;
    kicked?: Record<string, number>;
    awaySince?: (id: string) => number | null;
    locked?: boolean;
    notBack?: readonly string[];
    teams?: boolean;
    most?: number;
  },
): Attention {
  const most = o.most ?? 3;
  if (!o.online) return { down: true, problems: [], waiting: [], more: 0, allIn: false };
  const problems: AttentionItem[] = [];
  const waiting: AttentionItem[] = [];
  players.forEach((p, i) => {
    const name = p.name.trim() || `${o.teams ? 'Team' : 'Player'} ${i + 1}`;
    if (o.notBack?.includes(p.id)) return void problems.push({ id: p.id, name, word: 'not back' });
    if (o.teams) {
      const on = phones.filter((ph) => ph.seatId === p.id && ph.member);
      if (!on.length) problems.push({ id: p.id, name, word: o.locked ? '🔒 locked out' : 'nobody yet' });
      for (const m of on) if (!m.connected) problems.push({ id: p.id, name: `${m.name?.trim() || 'Someone'} (${name})`, word: '📵 lost' });
      return;
    }
    const mine = phones.filter((ph) => ph.seatId === p.id);
    const phone = mine.some((ph) => ph.connected) ? 'in' : mine.length ? 'away' : null;
    const w = phoneWord({ online: true, phone, awaySince: o.awaySince?.(p.id), kickedAt: o.kicked?.[p.id], locked: o.locked }, o.now);
    if (phone === 'in') return;
    if (w.text === '📱 waiting') waiting.push({ id: p.id, name, word: w.text });
    else problems.push({ id: p.id, name, word: w.text });
  });
  return { down: false, problems, waiting: waiting.slice(0, most), more: Math.max(0, waiting.length - most), allIn: !problems.length && !waiting.length };
}

/** A seat a phone asking to join can be given (its JoinAsk's "Give them Ann’s seat (lost)"). */
export interface GiveSeat {
  id: string;
  name: string;
  /** Its phone dropped out (📵 lost): the button says "(lost)". */
  lost: boolean;
}

/**
 * The seats someone asking to join can be given instead of a new player: first each seat whose phone is 📵 lost (they're
 * likely on a new phone), then each seat no phone has (saves a duplicate "Cy 2"), in seat order. Never a seat a phone is
 * in, nor one kicked in the last 2 minutes (the host took it back on purpose).
 */
export function giveSeats(players: readonly LinePlayer[], phones: readonly LinePhone[], o: { now: number; kicked?: Record<string, number> }): GiveSeat[] {
  const lost: GiveSeat[] = [];
  const free: GiveSeat[] = [];
  players.forEach((p, i) => {
    const name = p.name.trim() || `Player ${i + 1}`;
    const mine = phones.filter((ph) => ph.seatId === p.id);
    if (mine.some((ph) => ph.connected)) return;
    if (mine.length) return void lost.push({ id: p.id, name, lost: true });
    const at = o.kicked?.[p.id];
    if (at !== undefined && o.now - at < KICK_BLOCK_MS) return;
    free.push({ id: p.id, name, lost: false });
  });
  return [...lost, ...free];
}
