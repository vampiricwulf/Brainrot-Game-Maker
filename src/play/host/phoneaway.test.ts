import { describe, expect, it } from 'vitest';
import { notBackState, roomSeats, seatsNotBack } from './phoneaway.svelte';

const phone = (seatId: string | null, connected = true) => ({ seatId, connected });

describe('roomSeats: the seats a room had a phone for, and the last room’s once a new one is made', () => {
  it('keeps the seats in the room’s list now (a dropped phone stays, a kicked seat goes)', () => {
    const one = roomSeats({ room: null, seats: [] }, 'BCDF#1', true, [phone('ann'), phone('bob', false), phone(null)]);
    expect(one).toEqual({ seen: { room: 'BCDF#1', seats: ['ann', 'bob'] } });
    expect(roomSeats(one.seen, 'BCDF#1', true, [phone('ann')])).toEqual({ seen: { room: 'BCDF#1', seats: ['ann'] } });
  });

  it('a room lost or out of reach (its list emptied or stale), or none: nothing changes', () => {
    const was = { room: 'BCDF#1', seats: ['ann', 'bob'] };
    expect(roomSeats(was, 'BCDF#1', false, [])).toEqual({ seen: was });
    expect(roomSeats(was, null, false, [])).toEqual({ seen: was });
  });

  it('a new room reached: the last room’s seats, whatever its code', () => {
    const was = { room: 'BCDF#1', seats: ['ann', 'bob'] };
    expect(roomSeats(was, 'GHJK#2', true, [])).toEqual({ seen: { room: 'GHJK#2', seats: [] }, again: { room: 'GHJK#2', seats: ['ann', 'bob'] } });
    expect(roomSeats(was, 'BCDF#2', true, [phone('ann')]).again).toEqual({ room: 'BCDF#2', seats: ['ann', 'bob'] });
  });

  it('the first room, or a last one with no phones: nobody to wait for', () => {
    expect(roomSeats({ room: null, seats: [] }, 'BCDF#1', true, []).again).toBeUndefined();
    expect(roomSeats({ room: 'BCDF#1', seats: [] }, 'GHJK#2', true, []).again).toBeUndefined();
  });
});

describe('seatsNotBack', () => {
  const again = { room: 'GHJK#2', seats: ['ann', 'bob', 'gone'] };
  it('the last room’s seats (still players) with no phone connected in the new room', () => {
    expect(seatsNotBack(again, 'GHJK#2', [phone('ann'), phone('bob', false)], ['ann', 'bob', 'cy'])).toEqual(['bob']);
    expect(seatsNotBack(again, 'GHJK#2', [phone('ann'), phone('bob')], ['ann', 'bob'])).toEqual([]);
  });
  it('none once that room is gone too, or with no room made again', () => {
    expect(seatsNotBack(again, null, [], ['ann', 'bob'])).toEqual([]);
    expect(seatsNotBack(again, 'LMNP#3', [], ['ann', 'bob'])).toEqual([]);
    expect(seatsNotBack(null, 'GHJK#2', [], ['ann'])).toEqual([]);
  });
});

describe('notBackState: “every phone is back” only when they are', () => {
  const again = { room: 'GHJK#2', seats: ['ann', 'bob'] };
  it('waiting while one isn’t; back once all are, in that room, reachable', () => {
    expect(notBackState(again, 'GHJK#2', true, [phone('ann')], ['ann', 'bob'])).toBe('waiting');
    expect(notBackState(again, 'GHJK#2', true, [phone('ann'), phone('bob')], ['ann', 'bob'])).toBe('back');
  });
  it('none, not back, when nobody’s coming: the room gone or out of reach, their players removed, or no room made again', () => {
    expect(notBackState(again, null, false, [], ['ann', 'bob'])).toBe('none');
    expect(notBackState(again, 'LMNP#3', true, [], ['ann', 'bob'])).toBe('none');
    expect(notBackState(again, 'GHJK#2', false, [phone('ann'), phone('bob')], ['ann', 'bob'])).toBe('none');
    expect(notBackState(again, 'GHJK#2', true, [], ['cy'])).toBe('none');
    expect(notBackState(null, 'GHJK#2', true, [], ['ann'])).toBe('none');
  });
});
