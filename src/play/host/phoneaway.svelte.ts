/**
 * Phone buzzers: whose phone dropped (it held their seat, and none is connected for it now), and since when. The host
 * panel's chips show 📵 on them, their 👥 rows and the 📱 needs-attention line "📵 lost 0:12". Only while the room itself is reachable (the
 * room's list of phones is stale otherwise, and would say they all dropped).
 *
 * And a room made again (the last one lost or closed): the seats that had a phone in the last room
 * and have none in this one yet (`notBack`), for the 📱 chip's 📺 Show the new code. Those phones say "The room closed
 * mid-game" with a box for the new code from the stream.
 */
import { untrack } from 'svelte';
import { remote } from '../../lib/remote.svelte';

/** Seat id → when its phone was first seen gone (ms). */
const since = $state<Record<string, number>>({});

/** The seats whose phone is away now (each had one, none of its phones is connected). */
function awayNow(): string[] {
  if (remote.status !== 'online') return [];
  const seats = new Set(remote.phones.map((p) => p.seatId).filter((id): id is string => !!id));
  return [...seats].filter((id) => !remote.phones.some((p) => p.seatId === id && p.connected));
}

/** The room the seats below had a phone in (its key: see roomKey), and those seats. */
const seen = $state<{ room: string | null; seats: string[] }>({ room: null, seats: [] });
/** The room made again: its key, and the seats that had a phone in the room before it. */
const again = $state<{ room: { room: string; seats: string[] } | null }>({ room: null });

/** Which room this is: its code, and which of the rooms this page made (one made again may have the same code). */
const roomKey = (): string | null => (remote.code ? `${remote.code}#${remote.made}` : null);

/**
 * What a room's list of phones says to remember, as the room goes from one to another: the seats with a phone in this
 * room as its list has them now (`seen`: a phone that dropped stays in it, a seat kicked doesn't), and once a new room
 * is reached, those of the last room as it last listed them (`again`). Pure, for the tests. Only a list the room sent
 * while it's reachable counts (`online`): a room lost or out of reach has no list worth keeping.
 */
export function roomSeats(
  was: { room: string | null; seats: string[] },
  room: string | null,
  online: boolean,
  phones: readonly { seatId?: string | null }[],
): { seen: { room: string | null; seats: string[] }; again?: { room: string; seats: string[] } } {
  if (!room || !online) return { seen: was };
  const seats: string[] = [];
  for (const p of phones) if (p.seatId && !seats.includes(p.seatId)) seats.push(p.seatId);
  const fresh = room !== was.room && !!was.room && was.seats.length > 0;
  return { seen: { room, seats }, ...(fresh ? { again: { room, seats: [...was.seats] } } : {}) };
}

/**
 * The seats of `players` that had a phone in the last room and have none connected in this new one yet. Empty when
 * no room was made again (or it's gone too).
 */
export function seatsNotBack(
  again: { room: string; seats: string[] } | null,
  room: string | null,
  phones: readonly { seatId?: string | null; connected?: boolean }[],
  players: readonly string[],
): string[] {
  if (!again || again.room !== room) return [];
  return again.seats.filter((id) => players.includes(id) && !phones.some((p) => p.seatId === id && p.connected));
}

/**
 * Where the wait for the last room's phones is: 'waiting' (some of `players` not back yet), 'back' (every one of them
 * back, in this room, reachable: the moment the wait ends), or 'none' (no room made again, it's gone or out of reach
 * too, or none of those seats is still a player: nobody's coming back, which isn't "every phone is back").
 */
export function notBackState(
  again: { room: string; seats: string[] } | null,
  room: string | null,
  online: boolean,
  phones: readonly { seatId?: string | null; connected?: boolean }[],
  players: readonly string[],
): 'waiting' | 'back' | 'none' {
  if (!again || again.room !== room) return 'none';
  if (seatsNotBack(again, room, phones, players).length) return 'waiting';
  return online && again.seats.some((id) => players.includes(id)) ? 'back' : 'none';
}

/** Keeps the "since when" (and the seats each room had a phone for) up to date while the host panel is up (call it from a component). */
export function watchPhonesAway(): void {
  $effect(() => {
    const away = awayNow();
    untrack(() => {
      const now = Date.now();
      for (const id of away) if (!since[id]) since[id] = now;
      for (const id of Object.keys(since)) if (!away.includes(id)) delete since[id];
    });
  });
  $effect(() => {
    const room = roomKey();
    const online = remote.status === 'online';
    const phones = remote.phones;
    untrack(() => {
      const next = roomSeats($state.snapshot(seen), room, online, phones);
      if (next.seen.room !== seen.room || next.seen.seats.join() !== seen.seats.join()) Object.assign(seen, next.seen);
      if (next.again) again.room = next.again;
    });
  });
}

/** Every phone is back (or the room made again is gone): nobody is waited for any more, whatever happens later. */
export function forgetNotBack(): void {
  again.room = null;
}

/** Where the wait for the last room's phones is now (see notBackState). */
export function phonesBackState(players: readonly string[]): 'waiting' | 'back' | 'none' {
  return notBackState(again.room, roomKey(), remote.status === 'online', remote.phones, players);
}

/** The seats (of `players`) that had a phone in the room before this one, made again, and have none in it yet. */
export function phonesNotBack(players: readonly string[]): string[] {
  return seatsNotBack(again.room, roomKey(), remote.phones, players);
}

/** When this seat's phone dropped (ms), or null while it's connected (or has none). */
export function phoneAwaySince(seatId: string): number | null {
  return since[seatId] ?? null;
}

/** "0:12": how long a phone has been away, at `now`. */
export function awayFor(at: number, now: number): string {
  const s = Math.max(0, Math.floor((now - at) / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
