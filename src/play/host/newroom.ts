// 📱 Start a new room (the 📱 pop-up, or the pre-game screen): what the session keeps of the room it had.

import type { NewRoom } from '../../lib/buzzproto';
import type { Session } from '../../lib/model';

type Remote = NonNullable<Session['remote']>;

/**
 * The session's room once a new one is made (`room`), the buzzers at `armId`. Only the open ✍ clue's answers come
 * along from the last room (`was`): their round id comes from the clue, not the room, and the new room counts on from
 * what the host took (AnswerAsk seats' `got`). So, in one window, that clue stays an everyone-answers clue while the new room
 * says hello, and its 📝 notes stay off the on-stream panel until the answer is shown. Nothing else of the last room
 * comes along (its 🔒, its files, its buzzers).
 */
export function newRoomRemote(was: Session['remote'], room: NewRoom & { base: string }, armId: number): Remote {
  return { ...room, armId, ...(was?.answers ? { answers: was.answers } : {}) };
}
