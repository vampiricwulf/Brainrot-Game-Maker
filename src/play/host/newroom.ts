// 📱 Start a new room (the 📱 pop-up, or the pre-game screen): what the session keeps of the room it had.

import type { NewRoom } from '../../lib/buzzproto';
import type { Session } from '../../lib/model';

type Remote = NonNullable<Session['remote']>;

/**
 * The session's room once a new one is made (`room`), the buzzers at `armId`. Only the open answer round's typed answers
 * come along from the last room (`was`), whatever asked for them: a ✍ clue's, a question pop-up's (`ask:<id>`) or the
 * tiebreaker's (`tb@<when>`). Their round id comes from the question, not the room, and the new room counts on from what
 * the host took (AnswerAsk seats' `got`). So, in one window, that question stays typed while the new room says hello,
 * and its 📝 notes stay off the on-stream panel until the answer is shown. Nothing else of the last room comes along
 * (its 🔒, its files, its buzzers).
 */
export function newRoomRemote(was: Session['remote'], room: NewRoom & { base: string }, armId: number): Remote {
  return { ...room, armId, ...(was?.answers ? { answers: was.answers } : {}) };
}
