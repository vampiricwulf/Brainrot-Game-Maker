import { describe, expect, it } from 'vitest';
import { newRoomRemote } from './newroom';
import type { Session } from '../../lib/model';

const room = { code: 'NEWR', hostToken: 'tok2', base: 'https://buzz.example' };

describe('📱 Start a new room: what the session keeps of the last one', () => {
  it('the open ✍ clue’s answers come along (so it stays everyone-answers, and its notes stay off the stream)', () => {
    const answers = { id: 'r1:c0:2', seats: { p1: { text: 'Shiba', n: 2 } } };
    const was: Session['remote'] = { code: 'OLDR', hostToken: 'tok1', base: room.base, armId: 3, answers };
    const now = newRoomRemote(was, room, 4);
    expect(now).toEqual({ ...room, armId: 4, answers });
  });

  it('nothing else of the last room: the new room’s code and token, no 🔒, files or buzzers', () => {
    const was: Session['remote'] = {
      code: 'OLDR',
      hostToken: 'tok1',
      base: room.base,
      locked: true,
      files: { code: 'OLDR', ids: { m1: 'x' } },
      wagerGot: { id: 'w', seats: {} },
    };
    const now = newRoomRemote(was, room, 0);
    expect(now).toEqual({ ...room, armId: 0 });
    expect(now).not.toHaveProperty('answers');
  });

  it('no room before: just the new one', () => {
    expect(newRoomRemote(null, room, 1)).toEqual({ ...room, armId: 1 });
    expect(newRoomRemote(undefined, room, 1)).not.toHaveProperty('answers');
  });
});
