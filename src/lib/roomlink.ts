// The host's line to its buzzer room (see buzzproto.ts): make a room, keep a WebSocket to it open (reconnecting with the
// same code and host token after a drop), send the host's state, and pass on what the room says. No Svelte here, so it
// can be tested with a fake WebSocket; remote.svelte.ts makes it reactive for the app.
import {
  ANSWER_MAX,
  BUZZ_PROTOCOL,
  CARD_ID_MAX,
  CARD_MEMBER_MAX,
  CHOICE_ID_MAX,
  FILES_LIST_MAX,
  isFileId,
  isRoomCode,
  parseFileLimits,
  socketUrl,
  type CardLate,
  type FileLimits,
  type HostMsg,
  type HostState,
  type NewRoom,
  type PhoneInfo,
  type QueuedBuzz,
  type RoomToHost,
} from './buzzproto';

export type RoomStatus = 'off' | 'connecting' | 'online' | 'reconnecting' | 'error';
export type RoomBuzz = Extract<RoomToHost, { t: 'buzz' }>;
export type RoomQueue = Extract<RoomToHost, { t: 'queue' }>;
export type RoomWager = Extract<RoomToHost, { t: 'wager' }>;
export type RoomAnswer = Extract<RoomToHost, { t: 'answer' }>;
export type RoomCardSeen = Extract<RoomToHost, { t: 'cardSeen' }>;
export type RoomPasses = Extract<RoomToHost, { t: 'passes' }>;

/** What the link needs from a WebSocket (the browser's, or a test's fake). */
export interface SocketLike {
  readonly readyState: number;
  send(data: string): void;
  close(code?: number, reason?: string): void;
  onopen: ((ev: unknown) => void) | null;
  onmessage: ((ev: { data: unknown }) => void) | null;
  onclose: ((ev: { code: number; reason?: string }) => void) | null;
  onerror: ((ev: unknown) => void) | null;
}

export interface LinkDeps {
  WebSocket: new (url: string) => SocketLike;
  fetch: (url: string, init?: RequestInit) => Promise<{ ok: boolean; status: number; json(): Promise<unknown> }>;
  setTimeout: (fn: () => void, ms: number) => unknown;
  clearTimeout: (id: unknown) => void;
  now: () => number;
}

export interface LinkEvents {
  /** The status, code, phones or error changed. */
  onChange?: () => void;
  onBuzz?: (b: RoomBuzz) => void;
  /** The room's queue of buzzes for an arm changed. */
  onQueue?: (q: RoomQueue) => void;
  /** The room turned a phone away: too many phones are connected. */
  onFull?: () => void;
  /** A player sent their wager from their phone. */
  onWager?: (w: RoomWager) => void;
  /** A seated phone asks for another colour for its player. */
  onColor?: (c: { seatId: string; color: string }) => void;
  /** A player sent their answer from their phone (a ✍ clue). */
  onAnswer?: (a: RoomAnswer) => void;
  /** A phone showed a 🤫 card the host sent it. */
  onCardSeen?: (c: RoomCardSeen) => void;
  /** Who has passed on the open clue changed (the whole list). */
  onPasses?: (p: RoomPasses) => void;
}

const OPEN = 1;
export const PING_MS = 15_000;
/** Nothing heard for this long (not even a pong): the socket is dead, start again. */
export const SILENT_MS = 40_000;
/** A probe (the network back, the page in sight again) left unanswered this long: the socket is dead, start again. */
export const PROBE_MS = 4000;
/** Debounce for state sends (arming goes at once). */
export const STATE_MS = 50;
/**
 * Reconnect waits: 0.5 s, 1 s, 2 s… up to 5 s, so the host is back soon after the server is (one connection: it can
 * afford it). Only ending a room (end()): up to 15 s.
 */
export const retryDelay = (attempt: number, ending = false): number => Math.min(ending ? 15_000 : 5000, 500 * 2 ** attempt);

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const isStr = (x: unknown, max = 200): x is string => typeof x === 'string' && x.length <= max;
const isNum = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);

function parsePhone(x: unknown): PhoneInfo | null {
  if (!isObj(x) || !isStr(x.conn) || typeof x.connected !== 'boolean') return null;
  if (!(x.seatId === null || isStr(x.seatId))) return null;
  if (x.pendingName !== undefined && !isStr(x.pendingName, 60)) return null;
  // Teams (added later): the member on that phone and their name.
  const member = isStr(x.member, 64) && x.member && isStr(x.name, 100) ? { member: x.member, name: x.name } : {};
  return { conn: x.conn, seatId: x.seatId, connected: x.connected, ...(x.pendingName !== undefined ? { pendingName: x.pendingName } : {}), ...member };
}

function parseQueued(x: unknown): QueuedBuzz | null {
  if (!isObj(x) || !isStr(x.seatId) || !isNum(x.afterMs)) return null;
  if (x.rolled !== undefined && !(isNum(x.rolled) && x.rolled >= 1)) return null;
  return {
    seatId: x.seatId,
    afterMs: x.afterMs,
    ...(x.rolled !== undefined ? { rolled: x.rolled } : {}),
    ...(x.arrivedLate === true ? { arrivedLate: true } : {}),
    ...(isStr(x.by, 100) && x.by ? { by: x.by } : {}),
    ...(isNum(x.reactMs) && x.reactMs >= 0 ? { reactMs: Math.round(x.reactMs) } : {}),
  };
}

/** A message from the room, checked field by field (anything else is dropped). Takes the raw WebSocket data. */
export function parseRoomMsg(data: unknown): RoomToHost | null {
  let m: unknown;
  try {
    m = typeof data === 'string' ? JSON.parse(data) : null;
  } catch {
    return null;
  }
  if (!isObj(m)) return null;
  switch (m.t) {
    case 'welcome': {
      if (!(isStr(m.code) && isRoomCode(m.code) && isNum(m.protocol) && isNum(m.serverNow))) return null;
      // features (added later): what the room can do beyond protocol 1 (teams…). limits (added later, with 'files'): how
      // big a card file the server takes (limits that don't add up are left out: taken as an older server's).
      const limits = parseFileLimits(m.limits);
      return {
        t: 'welcome',
        code: m.code,
        protocol: m.protocol,
        serverNow: m.serverNow,
        ...(Array.isArray(m.features) ? { features: m.features.filter((f): f is string => isStr(f, 40)).slice(0, 20) } : {}),
        ...(limits ? { limits } : {}),
      };
    }
    case 'buzz':
      return isNum(m.armId) && isStr(m.seatId) && isNum(m.rank) && m.rank >= 1 && isNum(m.afterMs)
        ? { t: 'buzz', armId: m.armId, seatId: m.seatId, rank: m.rank, afterMs: m.afterMs, ...(isStr(m.by, 100) && m.by ? { by: m.by } : {}) }
        : null;
    case 'queue': {
      if (!isNum(m.armId) || !Array.isArray(m.queue) || m.queue.length > 200) return null;
      const queue = m.queue.map(parseQueued);
      if (!queue.every((q) => q)) return null;
      if (m.tie !== undefined && !(Array.isArray(m.tie) && m.tie.length <= 200 && m.tie.every((id) => isStr(id)))) return null;
      return { t: 'queue', armId: m.armId, queue: queue as QueuedBuzz[], ...(m.tie !== undefined ? { tie: m.tie as string[] } : {}) };
    }
    case 'phones': {
      if (!Array.isArray(m.phones) || m.phones.length > 200) return null;
      const phones = m.phones.map(parsePhone);
      return phones.every((p) => p) ? { t: 'phones', phones: phones as PhoneInfo[] } : null;
    }
    case 'pong':
      return isNum(m.at) && isNum(m.serverNow) ? { t: 'pong', at: m.at, serverNow: m.serverNow } : null;
    case 'error':
      return isStr(m.message, 500) ? { t: 'error', message: m.message } : null;
    case 'full':
      return { t: 'full' };
    case 'wager':
      return isStr(m.id, 100) &&
        m.id &&
        isStr(m.seatId) &&
        Number.isSafeInteger(m.amount) &&
        (m.amount as number) >= 0 &&
        Number.isSafeInteger(m.n) &&
        (m.n as number) >= 1
        ? { t: 'wager', id: m.id, seatId: m.seatId, amount: m.amount as number, n: m.n as number, ...(isStr(m.by, 100) && m.by ? { by: m.by } : {}) }
        : null;
    case 'color':
      return isStr(m.seatId) && typeof m.color === 'string' && /^#[0-9a-f]{6}$/i.test(m.color)
        ? { t: 'color', seatId: m.seatId, color: m.color.toLowerCase() }
        : null;
    case 'answer':
      return isStr(m.id, 100) && m.id && isStr(m.seatId) && isStr(m.text, ANSWER_MAX * 4) && m.text && Number.isSafeInteger(m.n) && (m.n as number) >= 1
        ? {
            t: 'answer',
            id: m.id,
            seatId: m.seatId,
            text: m.text,
            n: m.n as number,
            ...(isStr(m.by, 100) && m.by ? { by: m.by } : {}),
            ...(isStr(m.pick, CHOICE_ID_MAX) && m.pick ? { pick: m.pick } : {}),
            ...(m.auto === 'time' || m.auto === 'lock' ? { auto: m.auto } : {}),
          }
        : null;
    case 'cardSeen':
      return isStr(m.id, CARD_ID_MAX) && m.id && isStr(m.seatId)
        ? {
            t: 'cardSeen',
            id: m.id,
            seatId: m.seatId,
            ...(isStr(m.member, CARD_MEMBER_MAX) && m.member ? { member: m.member } : {}),
            ...(isStr(m.by, 100) && m.by ? { by: m.by } : {}),
          }
        : null;
    case 'passes': {
      if (!isStr(m.id, 100) || !m.id || !Array.isArray(m.seats) || m.seats.length > 200) return null;
      const seats: RoomPasses['seats'] = [];
      for (const x of m.seats as unknown[]) {
        if (!isObj(x) || !isStr(x.seatId)) return null;
        seats.push({ seatId: x.seatId, ...(isStr(x.by, 100) && x.by ? { by: x.by } : {}) });
      }
      return { t: 'passes', id: m.id, seats };
    }
    case 'files':
      return Array.isArray(m.ids) && m.ids.length <= FILES_LIST_MAX && m.ids.every(isFileId) ? { t: 'files', ids: m.ids as string[] } : null;
    case 'cardsLate': {
      if (!Array.isArray(m.late) || m.late.length > 1000) return null;
      const late: CardLate[] = [];
      for (const x of m.late as unknown[]) {
        if (typeof x !== 'object' || !x) return null;
        const l = x as Record<string, unknown>;
        if (!isStr(l.id, CARD_ID_MAX) || !l.id || !isStr(l.seatId)) return null;
        late.push({
          id: l.id,
          seatId: l.seatId,
          ...(isStr(l.member, CARD_MEMBER_MAX) && l.member ? { member: l.member } : {}),
          ...(isStr(l.by, 100) && l.by ? { by: l.by } : {}),
        });
      }
      return { t: 'cardsLate', late };
    }
    default:
      return null;
  }
}

/** Why the room turned the host away (a WebSocket close code 4000–4999), in plain words. */
export function closedText(code: number, reason = ''): string {
  if (code === 4004) return 'This buzzer room has ended (it was closed, or nobody used it for hours): start a new one';
  if (code === 4000) return 'The buzzer room is open in another window or tab of the app: this one let go of it';
  if (code === 4003) return 'This copy can’t get into that buzzer room any more: start a new one';
  return reason && !/^[a-z -]+$/.test(reason) ? reason : 'The buzzer room is closed: start a new one';
}

/** The `error` of a server's JSON error answer, or ''. */
const errorText = (x: unknown): string => (isObj(x) && isStr(x.error, 200) ? x.error : '');

/** POST /api/rooms's answer. */
export function parseNewRoom(x: unknown): NewRoom | null {
  return isObj(x) && isStr(x.code) && isRoomCode(x.code) && isStr(x.hostToken, 500) && x.hostToken.length > 0 ? { code: x.code, hostToken: x.hostToken } : null;
}

export function browserDeps(): LinkDeps {
  return {
    WebSocket: globalThis.WebSocket as unknown as LinkDeps['WebSocket'],
    fetch: (url, init) => globalThis.fetch(url, init),
    setTimeout: (fn, ms) => globalThis.setTimeout(fn, ms),
    clearTimeout: (id) => globalThis.clearTimeout(id as ReturnType<typeof setTimeout>),
    now: () => Date.now(),
  };
}

/** create()'s own reasons, in this app's words (anything else thrown there is shown as one of the two below). */
class RoomError extends Error {}
const UNREACHABLE = 'Couldn’t reach the buzzer server: check that this computer is online, then ▶ Start the room again';
const NOT_UNDERSTOOD = 'The buzzer server gave an answer this app doesn’t understand';

export class RoomLink {
  status: RoomStatus = 'off';
  code: string | null = null;
  phones: PhoneInfo[] = [];
  /** The room sent its list of phones since its last welcome (until then `phones` is the one before, or none). */
  listed = false;
  /** What the room said it can do beyond protocol 1 (its welcome's features; none from an older room). */
  features: string[] = [];
  /** A welcome came since this link was made: `features` is what the room said (until then, nothing is known). */
  welcomed = false;
  /** The 🤫 card files the room holds ('files'), as it last said; null until it has said, again after each welcome. */
  files: string[] | null = null;
  /** How big a card file the room's server takes, as its last welcome said (null: it didn't, or no welcome yet). */
  limits: FileLimits | null = null;
  /** The phones here that a 🤫 card was sent to but that are late for it ('cardsLate'), as the room last said. */
  cardsLate: CardLate[] = [];
  error = '';
  /** The close code the room turned this host away with (4000–4999), or 0. */
  closedCode = 0;
  /** Reconnect attempts since the room was last reached. */
  attempts = 0;
  room: NewRoom | null = null;

  private ws: SocketLike | null = null;
  private state: HostState | null = null;
  private sent = '';
  private stateTimer: unknown = null;
  private pingTimer: unknown = null;
  private retryTimer: unknown = null;
  /** A probe waiting for its answer (see probe()). */
  private probeTimer: unknown = null;
  private heard = 0;
  /** The room's clock less this one's (ms), from its welcome, then each pong (half the round trip taken off). */
  private offset = 0;
  /** When the last ping went (0: none yet). */
  private pingAt = 0;
  private stopped = true;
  /** end(): close the room as soon as it says welcome. */
  private ending = false;
  /** end(): how many tries to get in before giving up. */
  private endTries = 3;

  constructor(
    readonly base: string,
    private ev: LinkEvents = {},
    private deps: LinkDeps = browserDeps(),
  ) {}

  /** Make a new room and connect to it. Throws (with the status 'error') when the server can't make one. */
  async create(): Promise<NewRoom> {
    this.stopped = false;
    this.error = '';
    this.set('connecting');
    try {
      const res = await this.deps.fetch(`${this.base}/api/rooms`, { method: 'POST' });
      // The server says why in plain words (too many new rooms, busy today): show that.
      if (!res.ok)
        throw new RoomError(
          (await res.json().then(errorText, () => '')) || `The buzzer server couldn’t make a room right now (error ${res.status}): try again in a minute`,
        );
      const room = parseNewRoom(await res.json().catch(() => null));
      if (!room) throw new RoomError(NOT_UNDERSTOOD);
      if (this.stopped) throw new RoomError('Stopped');
      this.connect(room);
      return room;
    } catch (err) {
      if (!this.stopped) {
        // Only this app's own words are shown: fetch's failures (offline, blocked) are TypeErrors, worded differently in
        // each browser ('Failed to fetch', Safari's and the Mac app's 'Load failed', Firefox's 'NetworkError when…').
        this.error = err instanceof RoomError ? err.message : err instanceof TypeError ? UNREACHABLE : NOT_UNDERSTOOD;
        this.set('error');
      }
      throw err;
    }
  }

  /** Connect to a room (a new one, or the one a resumed game was using). */
  connect(room: NewRoom): void {
    this.stopped = false;
    this.room = room;
    this.code = room.code;
    this.attempts = 0;
    this.closedCode = 0;
    this.open('connecting');
  }

  /** The host's state: sent STATE_MS after the last change, or at once (`now`), and again after every reconnect. */
  setState(state: HostState, now = false): void {
    this.state = state;
    if (now) return this.flush();
    if (this.stateTimer === null) this.stateTimer = this.deps.setTimeout(() => this.flush(), STATE_MS);
  }

  /** Send the state again even if it hasn't changed (the room went its own way, e.g. a buzz the host overruled). */
  resend(): void {
    this.sent = '';
    this.flush();
  }

  /**
   * True when it went out, which isn't to say it got there: a line that died a moment ago without a word (dropped
   * Wi-Fi) takes it all the same, until the pings find that out (heardAgo).
   */
  send(msg: HostMsg): boolean {
    if (this.status !== 'online' || !this.ws || this.ws.readyState !== OPEN) return false;
    this.ws.send(JSON.stringify(msg));
    return true;
  }

  /** The room's clock less this one's (ms), as last worked out: a time on this clock plus it is the room's. */
  clockOffset(): number {
    return this.offset;
  }

  /** How long since the room last said anything (ms): a pong comes every PING_MS while the line is alive. */
  heardAgo(): number {
    return this.deps.now() - this.heard;
  }

  /**
   * Close a room this link isn't in (one left open by an earlier page, or one closed while it was out of reach): connect,
   * close it, stop. Gives up after `tries` tries to get in.
   */
  end(room: NewRoom, tries = 3): void {
    this.ending = true;
    this.endTries = tries;
    this.connect(room);
  }

  /** Close the room for good (the phones are told), and stop. */
  close(): void {
    this.send({ t: 'close' });
    this.stop();
  }

  /** Let go of the room without closing it (it can be picked up again with connect()). */
  stop(): void {
    this.stopped = true;
    this.clearTimers();
    const ws = this.ws;
    this.ws = null;
    if (ws) {
      ws.onopen = ws.onmessage = ws.onerror = ws.onclose = null;
      try {
        ws.close(1000);
      } catch {
        // Already closed.
      }
    }
    this.room = null;
    this.code = null;
    this.phones = [];
    this.listed = false;
    this.files = null;
    this.limits = null;
    this.cardsLate = [];
    this.sent = '';
    this.attempts = 0;
    this.set('off');
  }

  private flush(): void {
    if (this.stateTimer !== null) this.deps.clearTimeout(this.stateTimer);
    this.stateTimer = null;
    if (!this.state) return;
    const json = JSON.stringify({ t: 'state', state: this.state } satisfies HostMsg);
    if (json === this.sent || this.status !== 'online' || this.ws?.readyState !== OPEN) return;
    this.ws.send(json);
    this.sent = json;
  }

  private set(status: RoomStatus): void {
    this.status = status;
    this.ev.onChange?.();
  }

  private clearTimers(): void {
    for (const t of [this.stateTimer, this.pingTimer, this.retryTimer, this.probeTimer]) if (t !== null) this.deps.clearTimeout(t);
    this.stateTimer = this.pingTimer = this.retryTimer = this.probeTimer = null;
  }

  private open(status: RoomStatus): void {
    if (!this.room) return;
    this.set(status);
    let ws: SocketLike;
    try {
      ws = new this.deps.WebSocket(socketUrl(this.base, this.room.code, this.room.hostToken));
    } catch {
      return this.retry();
    }
    this.ws = ws;
    this.sent = '';
    ws.onmessage = (e) => ws === this.ws && this.receive(e.data);
    ws.onclose = (e) => {
      if (ws !== this.ws) return;
      this.ws = null;
      for (const t of [this.pingTimer, this.probeTimer]) if (t !== null) this.deps.clearTimeout(t);
      this.pingTimer = this.probeTimer = null;
      // 4000–4999: the room turned the host away on purpose (closed, expired, a wrong token). No point trying again.
      if (e.code >= 4000 && e.code < 5000) {
        if (this.ending) return this.stop();
        this.error = closedText(e.code, e.reason);
        this.closedCode = e.code;
        this.room = null;
        // Its phones went with it (or are another window's now): the last list would say they're still here.
        this.phones = [];
        this.listed = false;
        this.set('error');
        return;
      }
      this.retry();
    };
    ws.onerror = () => {};
  }

  /**
   * Try again now, not after the wait (the page is in sight again, or the network is back): a hidden page's timers are
   * held back, so its next try could be a minute away.
   */
  retryNow(): void {
    if (this.status !== 'reconnecting' || this.retryTimer === null) return;
    this.deps.clearTimeout(this.retryTimer);
    this.retryTimer = null;
    this.open('reconnecting');
  }

  /**
   * Check the line now, not at the next ping (the network is back or gone, the page is in sight again): a socket that
   * died without a word answers nothing, and after PROBE_MS the link starts again. Anything the room says is an answer.
   */
  probe(): void {
    const ws = this.ws;
    if (this.status !== 'online' || !ws || this.probeTimer !== null) return;
    this.send({ t: 'ping', at: this.deps.now() });
    this.probeTimer = this.deps.setTimeout(() => {
      this.probeTimer = null;
      if (ws === this.ws) this.dead(ws);
    }, PROBE_MS);
  }

  /** A socket that went quiet without closing (a laptop asleep, a dropped Wi-Fi): start again. */
  private dead(ws: SocketLike): void {
    ws.onclose?.({ code: 1006 });
    try {
      ws.close();
    } catch {
      // Gone.
    }
  }

  private retry(): void {
    if (this.stopped || !this.room) return;
    // Only ending a room: not worth more than a few tries (it ends by itself after hours anyway).
    if (this.ending && this.attempts >= this.endTries) return this.stop();
    const wait = retryDelay(this.attempts++, this.ending);
    this.set('reconnecting');
    this.retryTimer = this.deps.setTimeout(() => {
      this.retryTimer = null;
      this.open('reconnecting');
    }, wait);
  }

  private ping(): void {
    this.pingTimer = this.deps.setTimeout(() => {
      this.pingTimer = null;
      const ws = this.ws;
      if (!ws) return;
      const now = this.deps.now();
      // Dead only when a ping went unanswered and nothing has come for SILENT_MS. A late timer alone is no sign of
      // that: a hidden page's timers run about once a minute, while the pong comes as a message, which isn't held back.
      if (this.pingAt > this.heard && now - this.heard > SILENT_MS) return this.dead(ws);
      this.pingAt = now;
      this.send({ t: 'ping', at: now });
      this.ping();
    }, PING_MS);
  }

  private receive(data: unknown): void {
    const m = parseRoomMsg(data);
    if (!m) return;
    this.heard = this.deps.now();
    if (this.probeTimer !== null) this.deps.clearTimeout(this.probeTimer);
    this.probeTimer = null;
    switch (m.t) {
      case 'welcome':
        if (m.protocol !== BUZZ_PROTOCOL) {
          this.error = 'The buzzer server runs another version: update the app';
          this.stop();
          this.set('error');
          return;
        }
        if (this.ending) {
          this.status = 'online';
          return this.close();
        }
        this.code = m.code;
        this.offset = m.serverNow - this.deps.now();
        this.features = m.features ?? [];
        this.limits = m.limits ?? null;
        this.welcomed = true;
        // (The room says which files it holds right after; until then, nothing is known. Late phones it says again, and
        // its phones.)
        this.files = null;
        this.cardsLate = [];
        this.listed = false;
        this.attempts = 0;
        this.error = '';
        this.set('online');
        if (this.pingTimer === null) this.ping();
        this.resend();
        return;
      case 'buzz':
        this.ev.onBuzz?.(m);
        return;
      case 'queue':
        this.ev.onQueue?.(m);
        return;
      case 'phones':
        this.phones = m.phones;
        this.listed = true;
        this.ev.onChange?.();
        return;
      case 'error':
        this.error = m.message;
        this.ev.onChange?.();
        return;
      case 'full':
        this.ev.onFull?.();
        return;
      case 'wager':
        this.ev.onWager?.(m);
        return;
      case 'color':
        this.ev.onColor?.(m);
        return;
      case 'answer':
        this.ev.onAnswer?.(m);
        return;
      case 'cardSeen':
        this.ev.onCardSeen?.(m);
        return;
      case 'passes':
        this.ev.onPasses?.(m);
        return;
      case 'files':
        this.files = m.ids;
        this.ev.onChange?.();
        return;
      case 'cardsLate':
        this.cardsLate = m.late;
        this.ev.onChange?.();
        return;
      case 'pong':
        // (The room's clock when it answered was about halfway through the round trip.)
        if (m.at <= this.deps.now()) this.offset = Math.round(m.serverNow - (m.at + this.deps.now()) / 2);
        return;
    }
  }
}
