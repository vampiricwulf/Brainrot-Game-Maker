// A 👥 row's phone while the buzzer room is up, before the game and during it alike: its words ("📱 in", "📵 lost 0:12")
// and what its row's 📱 Free seat, ↩ Let back and ⛔ Kick can do now. One reader of the room for both screens (each
// passes its own `now`, ticking each second while the rows show).
import { KICK_BLOCK_MS } from '../../lib/buzzproto';
import { remote, roomCanFree } from '../../lib/remote.svelte';
import { phoneWord, type PhoneWord } from '../phonewords';
import { awayFor, phoneAwaySince } from './phoneaway.svelte';

/** What a 👥 row's phone buttons can do now. */
export interface RowPhone {
  /** A phone holds the seat. */
  on: boolean;
  /** It holds it, but has gone quiet (📵 lost): 📱 Free seat is solid then. */
  away: boolean;
  /** The room can free a seat (its server knows how). */
  canFree: boolean;
  /** Its phone was kicked in the last 2 minutes: ↩ Let back, in ⛔ Kick's place. */
  letBack: boolean;
  /** The room can't be reached: every button greyed. */
  down: boolean;
}

/** Player `id`'s phone in the rows' words at `now` (🔒 locked out with the seats locked and no phone). */
export function rowPhoneWord(id: string, now: number, locked: boolean): PhoneWord {
  const mine = remote.phones.filter((ph) => ph.seatId === id);
  const phone = mine.some((ph) => ph.connected) ? 'in' : mine.length ? 'away' : null;
  return phoneWord({ online: remote.status === 'online', phone, awaySince: phoneAwaySince(id), kickedAt: remote.kicked[id], locked }, now);
}

/** What player `id`'s row can do to their phone at `now`. */
export function rowPhoneActs(id: string, now: number): RowPhone {
  const mine = remote.phones.filter((ph) => ph.seatId === id);
  const on = mine.length > 0;
  const canFree = roomCanFree();
  return {
    on,
    away: on && !mine.some((ph) => ph.connected),
    canFree,
    letBack: !on && canFree && now - (remote.kicked[id] ?? -Infinity) < KICK_BLOCK_MS,
    down: remote.status !== 'online',
  };
}

/** Teams: one person on a team, on their phone (by the name they joined with). */
export interface TeamPhone {
  member: string;
  name: string;
  connected: boolean;
}
/** Teams: a 👥 Teams row's people and how its phones stand. */
export interface TeamRow {
  /** The people on it, connected ones first. */
  people: TeamPhone[];
  /** The room can't be reached: its list is stale (each person 📱 out of reach), every button greyed. */
  down: boolean;
  /** 🔒 Lock seats is on. */
  locked: boolean;
  /** "📵 lost 0:40": the team's last phone went quiet that long ago (null: it hasn't). */
  lost: string | null;
}

/** Teams: team `id`'s row at `now`. */
export function teamRow(id: string, now: number, locked: boolean): TeamRow {
  const down = remote.status !== 'online';
  const people = remote.phones
    .filter((p) => p.seatId === id && p.member)
    .sort((a, b) => Number(b.connected) - Number(a.connected))
    .map((p) => ({ member: p.member ?? '', name: p.name ?? '', connected: p.connected }));
  const away = phoneAwaySince(id);
  return { people, down, locked, lost: away === null ? null : `📵 lost ${awayFor(away, now)}` };
}
