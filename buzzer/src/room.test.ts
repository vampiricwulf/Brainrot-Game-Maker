import { describe, expect, it } from 'vitest';
import type { HostCard, HostState, RoomToHost, RoomToPhone } from '../../src/lib/buzzproto';
import {
  ANSWER_LINES,
  ANSWER_MAX,
  AUTO_GRACE_MS,
  CARDS_BYTES,
  CARDS_MAX,
  cleanAnswer,
  clip,
  cleanName,
  COVER_TEXT_MAX,
  foldLines,
  MAX_PHONES,
  OLD_FILE_LIMITS,
  PASS_WHO_MAX,
  ROOM_FILES_MAX,
} from '../../src/lib/buzzproto';
import { FILE_IDLE_MS, FILE_MAKE_ROOM_MS, FILE_MAX_AGE_MS } from './limits';

/** The limits these tests run with (the room's caps). */
const { fileBytes: FILE_BYTES, roomBytes: ROOM_BYTES } = OLD_FILE_LIMITS;
import {
  cleanState,
  emptyRoom,
  FLOOD_BLOCK_MS,
  FLOOD_BURST,
  GRACE_MS,
  IDLE_MS,
  JOIN_RATE,
  KICK_BLOCK_MS,
  lowRtt,
  MAX_GRACE_MS,
  MAX_MEMBERS,
  MAX_RTT_MS,
  MAX_SOCKETS,
  MIN_REACT_MS,
  NET_TOLERANCE_MS,
  PHONE_BYTES,
  PHONE_RATE,
  PROBE_GAP_MS,
  rankKey,
  WAGER_RATE,
  COLOR_RATE,
  ANSWER_RATE,
  CARD_SEEN_RATE,
  CARD_SEEN_WINDOW_MS,
  cardLink,
  COLOR_WINDOW_MS,
  WAGER_WINDOW_MS,
  pieceKey,
  Room,
  TOO_BIG,
  unstrip,
  type PhoneSaved,
  type RoomFile,
  type RoomSaved,
} from './room';

const seats = [
  { id: 'a', name: 'Ann', color: '#ff0000' },
  { id: 'b', name: 'Bob', color: '#00ff00' },
  { id: 'c', name: 'Cat', color: '#0000ff' },
];

function state(over: Partial<HostState> = {}): HostState {
  return {
    title: 'Quiz night',
    seats,
    allowNew: false,
    phase: 'lobby',
    armId: 0,
    clue: null,
    answering: null,
    lockedOut: [],
    earlyLockMs: 1000,
    scores: { a: 100 },
    ...over,
  };
}

/** A room with a clock and timers the test runs (tick), counting tokens and inboxes for the host and each phone. */
function setup(saved?: RoomSaved, phonesSaved: PhoneSaved[] = [], limits = OLD_FILE_LIMITS) {
  const t = { now: 10_000 };
  let n = 0;
  let timers: { at: number; fn: () => void; id: number }[] = [];
  let timerId = 0;
  /** Moves the clock on, running timers as they come due. */
  const tick = (ms: number) => {
    const until = t.now + ms;
    for (;;) {
      const due = timers.filter((x) => x.at <= until).sort((a, b) => a.at - b.at)[0];
      if (!due) break;
      timers = timers.filter((x) => x !== due);
      t.now = Math.max(t.now, due.at);
      due.fn();
    }
    t.now = until;
  };
  const host: RoomToHost[] = [];
  const inbox = new Map<string, RoomToPhone[]>();
  const phoneSaves = new Map<string, PhoneSaved>();
  const dropped: string[] = [];
  /** Card files whose bytes the room had deleted (their pieces' prefixes; all of each), and the clean-up times it asked to be woken for. */
  const filesDropped: string[] = [];
  const piecesDropped: { prefix: string; parts: number }[] = [];
  const wakes: number[] = [];
  let saves = 0;
  const room = new Room(
    'BCDF',
    {
      now: () => t.now,
      token: () => `token-${++n}`,
      toHost: (m) => host.push(m),
      toPhone: (c, m) => (inbox.get(c) ?? inbox.set(c, []).get(c)!).push(m),
      saveRoom: () => saves++,
      savePhone: (p) => phoneSaves.set(p.conn, p),
      dropPhone: (c) => dropped.push(c),
      schedule: (ms, fn) => {
        timers.push({ at: t.now + ms, fn, id: ++timerId });
        return timerId;
      },
      cancel: (id) => (timers = timers.filter((x) => x.id !== id)),
      dropFiles: (files) => {
        filesDropped.push(...files.map((f) => f.prefix));
        piecesDropped.push(...files);
      },
      cleanupAt: (at) => wakes.push(at),
      limits,
    },
    saved,
    phonesSaved,
  );
  const send = (m: unknown) => room.hostMessage(JSON.stringify(m));
  const phone = (conn: string, ip?: string) => {
    room.phoneOpen(conn, ip);
    return phoneOf(conn);
  };
  const phoneOf = (conn: string) => ({
    conn,
    send: (m: unknown) => room.phoneMessage(conn, JSON.stringify(m)),
    msgs: () => inbox.get(conn) ?? [],
    last: <T extends RoomToPhone['t']>(type: T) => (inbox.get(conn) ?? []).filter((m) => m.t === type).at(-1) as Extract<RoomToPhone, { t: T }> | undefined,
    clear: () => inbox.set(conn, []),
  });
  const hostLast = <T extends RoomToHost['t']>(type: T) => host.filter((m) => m.t === type).at(-1) as Extract<RoomToHost, { t: T }> | undefined;
  const hostAll = <T extends RoomToHost['t']>(type: T) => host.filter((m) => m.t === type) as Extract<RoomToHost, { t: T }>[];
  return {
    t,
    tick,
    timers: () => timers.length,
    room,
    host,
    hostLast,
    hostAll,
    send,
    phone,
    phoneOf,
    phoneSaves,
    dropped,
    filesDropped,
    piecesDropped,
    wakes,
    saves: () => saves,
  };
}

/** Host connected and sent a state; phones a, b, c seated on seats a, b, c. */
function game(over: Partial<HostState> = {}) {
  const g = setup();
  g.room.hostOpen();
  g.send({ t: 'state', state: state(over) });
  const [pa, pb, pc] = ['pa', 'pb', 'pc'].map((c, i) => {
    const p = g.phone(c);
    p.send({ t: 'join', seatId: seats[i].id });
    return p;
  });
  const arm = (armId: number, extra: Partial<HostState> = {}) =>
    g.send({ t: 'state', state: state({ phase: 'armed', armId, clue: { text: 'Q?' }, ...over, ...extra }) });
  return { ...g, pa, pb, pc, arm };
}

describe('host', () => {
  it('is welcomed and keeps the latest state', () => {
    const g = setup();
    g.room.hostOpen();
    expect(g.host[0]).toEqual({
      t: 'welcome',
      code: 'BCDF',
      protocol: 1,
      serverNow: 10_000,
      features: ['teams', 'wagers', 'free', 'color', 'answers', 'cards', 'gifs', 'choices', 'pass', 'sheets', 'results', 'passfinal'],
    });
    // 'files' only while the server takes card files (index.ts knows its setting and budget), and with it the
    // server's limits.
    const f = setup(undefined, [], { fileBytes: 4 << 20, roomBytes: 12 << 20, roomFiles: 32 });
    f.room.hostOpen(true);
    expect(f.host[0]).toMatchObject({
      t: 'welcome',
      features: ['teams', 'wagers', 'free', 'color', 'answers', 'cards', 'files', 'gifs', 'choices', 'pass', 'sheets', 'results', 'passfinal'],
      limits: { fileBytes: 4 << 20, roomBytes: 12 << 20, roomFiles: 32 },
    });
    g.send({ t: 'state', state: state({ title: 'New' }) });
    expect(g.room.saved.state?.title).toBe('New');
    g.send({ t: 'ping', at: 5 });
    expect(g.hostLast('pong')).toEqual({ t: 'pong', at: 5, serverNow: 10_000 });
  });

  it('close tells phones and asks the caller to close', () => {
    const g = game();
    expect(g.send({ t: 'close' })).toBe('close');
    expect(g.pa.last('closed')).toEqual({ t: 'closed' });
  });
});

describe('seats', () => {
  it('phones see the seats; claiming a free one gives a token and a view', () => {
    const g = setup();
    g.room.hostOpen();
    g.send({ t: 'state', state: state() });
    const p = g.phone('p1');
    expect(p.last('seats')?.seats.map((s) => s.taken)).toEqual([false, false, false]);
    expect(p.last('seats')?.hostHere).toBe(true);
    p.send({ t: 'join', seatId: 'a' });
    expect(p.last('joined')).toEqual({ t: 'joined', seatId: 'a', token: 'token-1' });
    expect(p.last('view')?.view.you).toMatchObject({ id: 'a', name: 'Ann', score: 100 });
    const q = g.phone('p2');
    expect(q.last('seats')?.seats.map((s) => s.taken)).toEqual([true, false, false]);
    expect(g.hostLast('phones')?.phones).toEqual([
      { conn: 'p1', seatId: 'a', connected: true },
      { conn: 'p2', seatId: null, connected: true },
    ]);
  });

  it('a taken seat is denied without its token, and unknown seats are denied', () => {
    const g = game();
    const p = g.phone('p4');
    p.send({ t: 'join', seatId: 'a' });
    expect(p.last('denied')?.reason).toBe('taken');
    p.send({ t: 'join', seatId: 'a', token: 'wrong' });
    expect(p.last('denied')?.reason).toBe('taken');
    p.send({ t: 'join', seatId: 'zz' });
    expect(p.last('denied')?.reason).toBe('unknown-seat');
  });

  it('the token takes the seat back after a reload; the old socket is detached', () => {
    const g = game();
    const token = g.pa.last('joined')!.token;
    g.pa.clear();
    const p = g.phone('pa2');
    p.send({ t: 'join', seatId: 'a', token });
    expect(p.last('joined')).toEqual({ t: 'joined', seatId: 'a', token });
    expect(p.last('view')?.view.you?.id).toBe('a');
    expect(g.pa.last('seats')).toBeTruthy(); // back to the seat list
    expect(g.pa.last('kicked')).toBeUndefined();
    expect(g.phoneSaves.get('pa')?.seatId).toBeNull();
  });

  it('a phone coming back to its seat mid-clue hears where its buzz stands ("You\'re 2nd…")', () => {
    const g = game();
    g.arm(1);
    g.t.now += 300;
    g.pa.send({ t: 'buzz', armId: 1, reactMs: 250 });
    g.pb.send({ t: 'buzz', armId: 1, reactMs: 280 });
    const token = g.pb.last('joined')!.token;
    // Bob reloads mid-window: still counted ('pending')…
    const again = g.phone('pb2');
    again.send({ t: 'join', seatId: 'b', token });
    expect(again.last('result')).toEqual({ t: 'result', armId: 1, outcome: 'pending' });
    g.tick(MAX_GRACE_MS);
    expect(again.last('result')).toMatchObject({ outcome: 'late', rank: 2, afterMs: 30, behind: 'Ann' });
    // …and once more after the race: his place again, though it hasn't changed.
    const third = g.phone('pb3');
    third.send({ t: 'join', seatId: 'b', token });
    expect(third.last('result')).toMatchObject({ outcome: 'late', rank: 2, afterMs: 30, behind: 'Ann' });
    expect(third.last('probe')).toBeDefined(); // and the room times its round trip at once
  });

  it('a seat stays taken while its phone is away, shown to the host as not connected', () => {
    const g = game();
    g.room.phoneClose('pa');
    expect(g.room.saved.tokens.a).toBeTruthy();
    expect(g.hostLast('phones')?.phones).toContainEqual({ conn: 'pa', seatId: 'a', connected: false });
    const p = g.phone('x');
    expect(p.last('seats')?.seats[0].taken).toBe(true);
  });

  it('kick tells the phone, revokes the token and frees the seat', () => {
    const g = game();
    const token = g.pa.last('joined')!.token;
    g.send({ t: 'kick', seatId: 'a' });
    expect(g.pa.last('kicked')).toEqual({ t: 'kicked' });
    expect(g.pa.last('seats')?.seats[0].taken).toBe(false);
    expect(g.room.saved.tokens.a).toBeUndefined();
    const p = g.phone('pa2');
    p.send({ t: 'join', seatId: 'a', token });
    expect(p.last('denied')?.reason).toBe('bad-token');
    p.send({ t: 'join', seatId: 'a' });
    expect(p.last('joined')?.token).not.toBe(token);
  });

  it('leave frees the seat', () => {
    const g = game();
    g.pa.send({ t: 'leave' });
    expect(g.room.saved.tokens.a).toBeUndefined();
    expect(g.pa.last('seats')?.seats[0].taken).toBe(false);
  });

  it('seats removed from the game free their phones', () => {
    const g = game();
    g.pb.clear();
    g.send({ t: 'state', state: state({ seats: [seats[0], seats[2]] }) });
    expect(g.room.saved.tokens.b).toBeUndefined();
    expect(g.pb.last('seats')?.seats.map((s) => s.id)).toEqual(['a', 'c']);
    expect(g.pb.last('view')).toBeUndefined();
    expect(g.phoneSaves.get('pb')?.seatId).toBeNull();
  });

  it('new players wait for the host, who accepts or rejects them', () => {
    const g = game();
    const p = g.phone('n1');
    p.send({ t: 'new', name: 'Dee' });
    expect(p.last('denied')?.reason).toBe('no-new');
    g.send({ t: 'state', state: state({ allowNew: true }) });
    expect(p.last('seats')?.allowNew).toBe(true);
    p.send({ t: 'new', name: '   A very long name that goes on and on   ' });
    expect(p.last('waiting')).toEqual({ t: 'waiting' });
    const info = g.hostLast('phones')?.phones.find((x) => x.conn === 'n1');
    expect(info?.pendingName).toBe('A very long name that g…');
    expect(info?.pendingName?.length).toBeLessThanOrEqual(24);
    // Accept: the host adds the seat to its state first.
    const d = { id: 'd', name: 'A very long', color: '#123456' };
    g.send({ t: 'state', state: state({ allowNew: true, seats: [...seats, d] }) });
    g.send({ t: 'accept', conn: 'n1', seatId: 'd' });
    expect(p.last('joined')?.seatId).toBe('d');
    expect(p.last('view')?.view.you?.id).toBe('d');
    // Reject.
    const q = g.phone('n2');
    q.send({ t: 'new', name: 'Eve' });
    g.send({ t: 'reject', conn: 'n2' });
    expect(q.last('denied')?.reason).toBe('rejected');
    expect(g.hostLast('phones')?.phones.find((x) => x.conn === 'n2')?.pendingName).toBeUndefined();
    // Turning allowNew off turns away those still waiting.
    const r = g.phone('n3');
    r.send({ t: 'new', name: 'Fay' });
    g.send({ t: 'state', state: state({ allowNew: false, seats: [...seats, d] }) });
    expect(r.last('denied')?.reason).toBe('no-new');
  });

  it('accepting onto a taken seat is denied', () => {
    const g = game({ allowNew: true });
    const p = g.phone('n1');
    p.send({ t: 'new', name: 'Dee' });
    g.send({ t: 'accept', conn: 'n1', seatId: 'a' });
    expect(p.last('denied')?.reason).toBe('taken');
  });

  it('idle phones without a seat make way: 24 open pages never lock out a real player', () => {
    const g = setup();
    g.room.hostOpen();
    g.send({ t: 'state', state: state() });
    for (let i = 0; i < MAX_PHONES; i++) {
      expect(g.room.phoneOpen('v' + i)).toBe(true);
      g.t.now += 10;
    }
    // All still fresh: a newcomer gets in, but only to come back to a seat with its token.
    const late = g.phone('late');
    late.send({ t: 'join', seatId: 'a' });
    expect(late.last('denied')?.reason).toBe('full');
    expect(g.dropped).toEqual(['late']);
    expect(g.hostLast('full')).toEqual({ t: 'full' });
    // Once they've sat idle a while, the oldest one makes way for a real player.
    g.t.now += IDLE_MS + 1;
    const ann = g.phone('ann');
    ann.send({ t: 'join', seatId: 'a' });
    expect(ann.last('joined')?.seatId).toBe('a');
    expect(g.dropped).toEqual(['late', 'v0']);
    expect(g.phoneOf('v0').last('denied')?.reason).toBe('full');
    expect(g.room.phoneCount).toBe(MAX_PHONES);
  });

  it('a phone with its seat token always gets back in, even when the room is full', () => {
    const g = setup();
    g.room.hostOpen();
    g.send({ t: 'state', state: state({ allowNew: true }) });
    const ann = g.phone('ann');
    ann.send({ t: 'join', seatId: 'a' });
    const token = ann.last('joined')!.token;
    for (let i = 1; i < MAX_PHONES; i++) g.phone('v' + i).send({ t: 'join', seatId: 'zzz' }); // busy, not idle
    const back = g.phone('ann-again');
    back.send({ t: 'join', seatId: 'a', token });
    expect(back.last('joined')?.seatId).toBe('a');
    const other = g.phone('other');
    other.send({ t: 'new', name: 'Dee' });
    expect(other.last('denied')?.reason).toBe('full');
    // Seated phones and those waiting on the host are never turned away to make room.
    g.t.now += IDLE_MS * 3;
    const wait = g.phone('w');
    wait.send({ t: 'new', name: 'Eve' });
    expect(wait.last('waiting')).toBeDefined();
    g.t.now += IDLE_MS * 3;
    for (let i = 0; i < 30; i++) g.room.phoneOpen('more' + i);
    expect(g.dropped).toContain('v1');
    expect(g.dropped).not.toContain('ann-again');
    expect(g.dropped).not.toContain('w');
  });

  it('never holds more than MAX_SOCKETS sockets', () => {
    const g = setup();
    for (let i = 0; i < MAX_SOCKETS; i++) {
      expect(g.room.phoneOpen('p' + i)).toBe(true);
      g.room.phoneMessage('p' + i, JSON.stringify({ t: 'leave' })); // busy
    }
    expect(g.room.phoneOpen('one-too-many')).toBe(false);
    g.room.phoneClose('p0');
    expect(g.room.phoneOpen('now-fits')).toBe(true);
  });

  it('a kicked phone cannot take the same seat again for a while (it can take another); other phones can', () => {
    const g = game();
    g.pb.send({ t: 'join', seatId: 'b', device: 'dev-b' }); // already there: only tells the room its device
    g.send({ t: 'kick', seatId: 'b' });
    g.pb.send({ t: 'join', seatId: 'b' });
    expect(g.pb.last('denied')?.reason).toBe('blocked');
    // Reloaded (a new socket), same browser: still blocked.
    const again = g.phone('pb2');
    again.send({ t: 'join', seatId: 'b', device: 'dev-b' });
    expect(again.last('denied')?.reason).toBe('blocked');
    g.send({ t: 'state', state: state({ seats: [...seats, { id: 'd', name: 'Dee', color: '#123456' }] }) });
    again.send({ t: 'join', seatId: 'd', device: 'dev-b' });
    expect(again.last('joined')?.seatId).toBe('d');
    const someone = g.phone('x');
    someone.send({ t: 'join', seatId: 'b', device: 'dev-x' });
    expect(someone.last('joined')?.seatId).toBe('b');
    // Two minutes on, the block is over.
    g.send({ t: 'kick', seatId: 'b' });
    g.t.now += KICK_BLOCK_MS + 1;
    g.pb.send({ t: 'join', seatId: 'b' });
    expect(g.pb.last('joined')?.seatId).toBe('b');
  });

  it('the host can let a kicked phone back before its 2 minutes are up (a kick by mistake)', () => {
    const g = game();
    g.pb.send({ t: 'join', seatId: 'b', device: 'dev-b' });
    g.send({ t: 'kick', seatId: 'b' });
    g.pb.send({ t: 'join', seatId: 'b' });
    expect(g.pb.last('denied')?.reason).toBe('blocked');
    // ↩ Let back: a free with nothing to take (no phone holds the seat now) lifts the block.
    g.send({ t: 'kick', seatId: 'b', block: false });
    g.pb.clear();
    g.pb.send({ t: 'join', seatId: 'b', device: 'dev-b' });
    expect(g.pb.msgs().map((m) => m.t)).not.toContain('denied');
    expect(g.pb.last('joined')?.seatId).toBe('b');
  });

  it('Free seat on a seat another phone took since a kick keeps the kicked phone off it (only ↩ Let back lifts it)', () => {
    const g = setup();
    g.room.hostOpen();
    g.send({ t: 'state', state: state() });
    const troll = g.phone('t1', '203.0.113.5');
    troll.send({ t: 'join', seatId: 'b', device: 'dev-t' });
    g.send({ t: 'kick', seatId: 'b' });
    // The real Bob takes his seat, then his phone dies: the host frees it for his new one.
    const bob = g.phone('b1', '198.51.100.9');
    bob.send({ t: 'join', seatId: 'b', device: 'dev-b' });
    expect(bob.last('joined')?.seatId).toBe('b');
    g.send({ t: 'kick', seatId: 'b', block: false });
    troll.clear();
    troll.send({ t: 'join', seatId: 'b', device: 'dev-t' });
    expect(troll.last('denied')?.reason).toBe('blocked');
    expect(troll.msgs().map((m) => m.t)).not.toContain('joined');
    const again = g.phone('b2', '198.51.100.10');
    again.send({ t: 'join', seatId: 'b', device: 'dev-b2' });
    expect(again.last('joined')?.seatId).toBe('b');
  });

  it('a phone kicked while it is away (asleep, its tab closed) is still kept off that seat when it comes back', () => {
    const g = setup();
    g.room.hostOpen();
    g.send({ t: 'state', state: state() });
    const troll = g.phone('t1', '203.0.113.5');
    troll.send({ t: 'join', seatId: 'a', device: 'dev-1' });
    g.room.phoneClose('t1');
    g.send({ t: 'kick', seatId: 'a' });
    const back = g.phone('t2', '203.0.113.5');
    back.send({ t: 'join', seatId: 'a', device: 'dev-1' });
    expect(back.last('denied')?.reason).toBe('blocked');
  });

  it('a phone kicked while it is away, back with its old token, hears it was kicked (not "tap your name again")', () => {
    const g = setup();
    g.room.hostOpen();
    g.send({ t: 'state', state: state() });
    const bob = g.phone('b1', '203.0.113.5');
    bob.send({ t: 'join', seatId: 'b', device: 'dev-b' });
    const token = bob.last('joined')!.token;
    g.room.phoneClose('b1');
    g.send({ t: 'kick', seatId: 'b' });
    const back = g.phone('b2', '203.0.113.5');
    back.send({ t: 'join', seatId: 'b', token, device: 'dev-b' });
    expect(back.last('denied')?.reason).toBe('blocked');
    // Freed instead (no block): the old token is only out of date, and a tap on the name takes the seat.
    const cat = g.phone('c1', '198.51.100.9');
    cat.send({ t: 'join', seatId: 'c', device: 'dev-c' });
    const catToken = cat.last('joined')!.token;
    g.room.phoneClose('c1');
    g.send({ t: 'kick', seatId: 'c', block: false });
    const catBack = g.phone('c2', '198.51.100.9');
    catBack.send({ t: 'join', seatId: 'c', token: catToken, device: 'dev-c' });
    expect(catBack.last('denied')?.reason).toBe('bad-token');
    catBack.send({ t: 'join', seatId: 'c', device: 'dev-c' });
    expect(catBack.last('joined')?.seatId).toBe('c');
  });

  it("a kick keeps the address off that seat too: a new device id doesn't get round it", () => {
    const g = setup();
    g.room.hostOpen();
    g.send({ t: 'state', state: state() });
    const troll = g.phone('t1', '203.0.113.5');
    troll.send({ t: 'join', seatId: 'a', device: 'dev-1' });
    g.send({ t: 'kick', seatId: 'a' });
    // Cleared storage (a new device id) and reconnected, same address: still blocked.
    const back = g.phone('t2', '203.0.113.5');
    back.send({ t: 'join', seatId: 'a', device: 'dev-2' });
    expect(back.last('denied')?.reason).toBe('blocked');
    // Ann, elsewhere, takes her seat.
    const ann = g.phone('ann', '198.51.100.9');
    ann.send({ t: 'join', seatId: 'a', device: 'dev-ann' });
    expect(ann.last('joined')?.seatId).toBe('a');
  });

  it('a kick spares the other phones already in the room on the same Wi-Fi: Bob takes his own seat', () => {
    const g = setup();
    g.room.hostOpen();
    g.send({ t: 'state', state: state() });
    const bob = g.phone('bob', '203.0.113.5');
    // Bob is in the room, on the seat list (his browser told it its device id with a join).
    bob.send({ t: 'join', seatId: 'a', device: 'dev-bob' });
    bob.send({ t: 'leave' });
    const ann = g.phone('ann', '203.0.113.5');
    ann.send({ t: 'join', seatId: 'b', device: 'dev-ann' }); // Ann taps Bob's name by mistake
    g.send({ t: 'kick', seatId: 'b' });
    bob.send({ t: 'join', seatId: 'b', device: 'dev-bob' });
    expect(bob.last('joined')?.seatId).toBe('b');
    // Bob's phone reloads (a new socket, same browser): still spared.
    bob.send({ t: 'leave' });
    const bob2 = g.phone('bob2', '203.0.113.5');
    bob2.send({ t: 'join', seatId: 'b', device: 'dev-bob' });
    expect(bob2.last('joined')?.seatId).toBe('b');
    // Ann (or a new device id at that address, after the kick) is still kept off it.
    bob2.send({ t: 'leave' });
    const fresh = g.phone('fresh', '203.0.113.5');
    fresh.send({ t: 'join', seatId: 'b', device: 'dev-new' });
    expect(fresh.last('denied')?.reason).toBe('blocked');
    const ann2 = g.phone('ann2', '198.51.100.9');
    ann2.send({ t: 'join', seatId: 'b', device: 'dev-ann' });
    expect(ann2.last('denied')?.reason).toBe('blocked');
  });

  it('freeing a seat (block: false) blocks nobody: the player takes it from a new phone on the same Wi-Fi', () => {
    const g = setup();
    g.room.hostOpen();
    g.send({ t: 'state', state: state() });
    const old = g.phone('old', '203.0.113.5');
    old.send({ t: 'join', seatId: 'a', device: 'dev-old' });
    // Her old phone's socket is gone: the seat is taken but away, for the host and for other phones.
    g.room.phoneClose('old');
    expect(g.hostLast('phones')?.phones).toContainEqual({ conn: 'old', seatId: 'a', connected: false });
    const fresh = g.phone('new', '203.0.113.5');
    expect(fresh.last('seats')?.seats.find((x) => x.id === 'a')).toMatchObject({ taken: true, away: true });
    expect(fresh.last('seats')?.seats.find((x) => x.id === 'b')).toEqual({ ...seats[1], taken: false });
    fresh.send({ t: 'join', seatId: 'a', device: 'dev-new' });
    expect(fresh.last('denied')?.reason).toBe('taken');
    g.send({ t: 'kick', seatId: 'a', block: false });
    expect(g.room.saved.blocks?.a).toBeUndefined();
    expect(fresh.last('seats')?.seats.find((x) => x.id === 'a')).toEqual({ ...seats[0], taken: false });
    fresh.send({ t: 'join', seatId: 'a', device: 'dev-new' });
    expect(fresh.last('joined')?.seatId).toBe('a');
    expect(fresh.last('seats')?.seats.find((x) => x.id === 'a')?.away).toBeUndefined();
    // Even the old phone itself could take it back (nobody is blocked).
    g.send({ t: 'kick', seatId: 'a', block: false });
    expect(fresh.last('kicked')).toEqual({ t: 'kicked', freed: true });
    const back = g.phone('old2', '203.0.113.5');
    back.send({ t: 'join', seatId: 'a', device: 'dev-old' });
    expect(back.last('joined')?.seatId).toBe('a');
    // A kick (block left out) still blocks that address.
    g.send({ t: 'kick', seatId: 'a' });
    expect(back.last('kicked')).toEqual({ t: 'kicked' });
    const again = g.phone('old3', '203.0.113.5');
    again.send({ t: 'join', seatId: 'a', device: 'dev-old3' });
    expect(again.last('denied')?.reason).toBe('blocked');
  });

  it('teams: freeing one member blocks nobody', () => {
    const g = setup();
    g.room.hostOpen();
    g.send({ t: 'state', state: state({ teams: true }) });
    const zoe = g.phone('z', '203.0.113.5');
    zoe.send({ t: 'join', seatId: 'a', name: 'Zoe', device: 'dz' });
    const id = Object.keys(g.room.saved.members ?? {})[0];
    g.send({ t: 'kick', seatId: 'a', member: id, block: false });
    expect(zoe.last('kicked')).toEqual({ t: 'kicked', freed: true });
    expect(g.room.saved.blocks?.a).toBeUndefined();
    zoe.send({ t: 'join', seatId: 'a', name: 'Zoe', device: 'dz' });
    expect(zoe.last('joined')?.name).toBe('Zoe');
  });

  it('game over: each phone hears where its seat came', () => {
    const g = game({ scores: { a: 300, b: 700, c: 300 }, over: true });
    expect(g.room.saved.state?.over).toBe(true);
    expect(g.pb.last('view')?.view.final).toEqual({ place: 1, of: 3 });
    expect(g.pa.last('view')?.view.final).toEqual({ place: 2, tied: true, of: 3 });
    expect(g.pc.last('view')?.view.final).toEqual({ place: 2, tied: true, of: 3 });
    g.send({ t: 'state', state: state({ scores: { a: 300, b: 700, c: 300 } }) });
    expect(g.pb.last('view')?.view.final).toBeUndefined();
  });

  it('game over after a tiebreaker settled a tie for first: its winner came 1st, the ones it beat share 2nd', () => {
    const g = game({ scores: { a: 700, b: 700, c: 700 }, over: true, winner: 'b' });
    expect(g.room.saved.state?.winner).toBe('b');
    expect(g.pb.last('view')?.view.final).toEqual({ place: 1, of: 3 });
    expect(g.pa.last('view')?.view.final).toEqual({ place: 2, tied: true, of: 3 });
    expect(g.pc.last('view')?.view.final).toEqual({ place: 2, tied: true, of: 3 });
    // Two tied: the other came 2nd on their own.
    g.send({ t: 'state', state: state({ scores: { a: 700, b: 700, c: 100 }, over: true, winner: 'b' }) });
    expect(g.pa.last('view')?.view.final).toEqual({ place: 2, of: 3 });
    expect(g.pc.last('view')?.view.final).toEqual({ place: 3, of: 3 });
    // A winner no longer on top (a score fixed later) counts for nothing: scores rank them.
    g.send({ t: 'state', state: state({ scores: { a: 900, b: 700, c: 700 }, over: true, winner: 'b' }) });
    expect(g.pa.last('view')?.view.final).toEqual({ place: 1, of: 3 });
    expect(g.pb.last('view')?.view.final).toEqual({ place: 2, tied: true, of: 3 });
    // Only with `over`, and only a seat in the game.
    expect(cleanState({ ...state(), winner: 'b' })?.winner).toBeUndefined();
    expect(cleanState({ ...state(), over: true, winner: 'zz' })?.winner).toBeUndefined();
  });

  it('🔒 locked seats: only a seat token gets a seat; nobody new can ask', () => {
    const g = game({ allowNew: true });
    const token = g.pa.last('joined')!.token;
    g.send({ t: 'state', state: state({ allowNew: true, locked: true }) });
    const p = g.phone('p');
    expect(p.last('seats')?.locked).toBe(true);
    g.send({ t: 'kick', seatId: 'c' });
    p.send({ t: 'join', seatId: 'c' });
    expect(p.last('denied')?.reason).toBe('locked');
    p.send({ t: 'new', name: 'Dee' });
    expect(p.last('denied')?.reason).toBe('locked');
    const back = g.phone('pa2');
    back.send({ t: 'join', seatId: 'a', token });
    expect(back.last('joined')?.seatId).toBe('a');
  });

  it('🔒 a seated phone hears that the seats are locked (Not you? warns it), and that they were unlocked', () => {
    const g = game();
    expect(g.pa.last('view')?.view.locked).toBeUndefined();
    g.send({ t: 'state', state: state({ locked: true }) });
    expect(g.pa.last('view')?.view.locked).toBe(true);
    g.send({ t: 'state', state: state() });
    expect(g.pa.last('view')?.view.locked).toBeUndefined();
  });

  it("names typed on phones are cleaned, and an existing player's name is refused", () => {
    const g = setup();
    g.room.hostOpen();
    g.send({ t: 'state', state: state({ allowNew: true }) });
    const p = g.phone('p');
    p.send({ t: 'new', name: '\u202eann\u200b' });
    expect(p.last('denied')?.reason).toBe('name-taken');
    p.send({ t: 'new', name: ' D\u200bee\u0007  \u{1F468}\u200d\u{1F469}\u200d\u{1F467} ' });
    expect(g.hostLast('phones')?.phones.find((x) => x.conn === 'p')?.pendingName).toBe('Dee \u{1F468}\u200d\u{1F469}\u200d\u{1F467}');
  });

  it('a request to join is always answered: a name of only invisible characters, or too many tries in a minute', () => {
    const g = setup();
    g.room.hostOpen();
    g.send({ t: 'state', state: state({ allowNew: true }) });
    const p = g.phone('p');
    p.send({ t: 'new', name: '\u200b\u200d ' });
    expect(p.last('denied')?.reason).toBe('need-name');
    for (let i = 0; i < JOIN_RATE; i++) p.send({ t: 'join', seatId: 'nope' });
    p.clear();
    p.send({ t: 'new', name: 'Zed' });
    expect(p.last('denied')?.reason).toBe('slow-down');
    p.send({ t: 'join', seatId: 'a' });
    expect(p.last('denied')?.reason).toBe('slow-down');
    expect(p.last('joined')).toBeUndefined();
  });

  it('names keep whole characters: a family emoji counts as one and is never cut apart, and flags keep their tags', () => {
    const family = '\u{1F468}\u200d\u{1F469}\u200d\u{1F467}';
    const england = '\u{1F3F4}\u{E0067}\u{E0062}\u{E0065}\u{E006E}\u{E0067}\u{E007F}';
    expect(cleanName(`Go ${england}!`, 24)).toBe(`Go ${england}!`);
    // Tag characters anywhere else are invisible junk.
    expect(cleanName('A\u{E0041}nn', 24)).toBe('Ann');
    expect(clip(family.repeat(5), 5)).toBe(family.repeat(5));
    expect(clip(`Al${family}${family}`, 3)).toBe(`Al…`);
    expect(clip(`A${family}${family}`, 3)).toBe(`A${family}${family}`);
    expect(clip(`A${family}${family}x`, 3)).toBe(`A${family}…`);
    expect(clip(`${england}${england}${england}`, 2)).toBe(`${england}…`);
    // Piled-up accents can't make one "character" huge.
    expect(clip(`a${'\u0301'.repeat(500)}`, 4).length).toBeLessThanOrEqual(64);
  });
});

/** The phone pings; the room answers with a probe, which the phone echoes rttMs later: the room times a round trip. */
function timeRtt(g: ReturnType<typeof setup>, p: ReturnType<ReturnType<typeof setup>['phoneOf']>, rttMs: number) {
  g.t.now += PROBE_GAP_MS; // (at most one probe so often)
  p.send({ t: 'ping', at: 1 });
  const id = p.last('probe')!.id;
  g.t.now += rttMs;
  p.send({ t: 'echo', id });
}

describe('the race', () => {
  it('the first buzz wins once the grace window ends: the room moves to answering and tells everyone', () => {
    const g = game();
    g.arm(1);
    g.t.now += 300;
    g.pb.send({ t: 'buzz', armId: 1 });
    expect(g.pb.last('result')).toEqual({ t: 'result', armId: 1, outcome: 'pending' });
    expect(g.hostLast('buzz')).toBeUndefined();
    expect(g.room.saved.state?.phase).toBe('armed');
    g.tick(MAX_GRACE_MS);
    expect(g.pb.last('result')).toEqual({ t: 'result', armId: 1, outcome: 'first', rank: 1, afterMs: 0 });
    expect(g.hostLast('buzz')).toEqual({ t: 'buzz', armId: 1, seatId: 'b', rank: 1, afterMs: 0 });
    expect(g.hostLast('queue')).toEqual({ t: 'queue', armId: 1, queue: [{ seatId: 'b', afterMs: 0, reactMs: 300 }] });
    expect(g.room.saved.state).toMatchObject({ phase: 'answering', answering: 'b' });
    expect(g.pa.last('view')?.view.answering).toEqual({ name: 'Bob', color: '#00ff00', you: false });
    expect(g.pb.last('view')?.view.answering?.you).toBe(true);
  });

  it('while someone answers, the phones that could still get in line are told so (not the one answering, nor after a host pick)', () => {
    const g = game();
    g.arm(1);
    g.pb.send({ t: 'buzz', armId: 1 });
    g.tick(MAX_GRACE_MS);
    expect(g.pa.last('view')?.view.canQueue).toBe(true);
    expect(g.pc.last('view')?.view.canQueue).toBe(true);
    expect(g.pb.last('view')?.view.canQueue).toBeUndefined();
    // Cat missed earlier: locked out, so not her.
    g.send({ t: 'state', state: state({ phase: 'answering', armId: 1, clue: { text: 'Q?' }, answering: 'b', lockedOut: ['c'] }) });
    expect(g.pc.last('view')?.view.canQueue).toBeUndefined();
    // The host picks someone on a clue nobody buzzed on: there is no line to join.
    g.send({ t: 'state', state: state({ phase: 'answering', armId: 2, clue: { text: 'Q2?' }, answering: 'a' }) });
    expect(g.pb.last('view')?.view.canQueue).toBeUndefined();
  });

  it('once the answer is on screen, a buzz counts for nothing (no penalty, no place in line)', () => {
    const g = game();
    g.arm(1);
    g.pb.send({ t: 'buzz', armId: 1 });
    g.tick(MAX_GRACE_MS);
    g.send({ t: 'state', state: state({ phase: 'answering', armId: 1, clue: { text: 'Q?' }, answering: 'b', answerShown: true }) });
    expect(g.pa.last('view')?.view.canQueue).toBeUndefined();
    g.pa.send({ t: 'buzz', armId: 1 });
    expect(g.pa.last('result')).toEqual({ t: 'result', armId: 1, outcome: 'late' });
    expect(g.hostLast('queue')?.queue.map((q) => q.seatId)).toEqual(['b']);
    // Closed with the answer showing: no early-buzz wait either.
    g.send({ t: 'state', state: state({ phase: 'closed', armId: 1, clue: { text: 'Q?' }, answerShown: true }) });
    g.pc.send({ t: 'buzz', armId: 1 });
    expect(g.pc.last('result')).toEqual({ t: 'result', armId: 1, outcome: 'late' });
  });

  it('a phone on a slower network that reacted faster wins', () => {
    const g = game();
    timeRtt(g, g.pa, 40);
    timeRtt(g, g.pb, 400);
    expect(g.room.rtt('pa')).toBe(40);
    expect(g.room.rtt('pb')).toBe(MAX_RTT_MS); // 350: a longer one counts as that
    g.arm(1);
    // Ann's light came on at once and she pressed after 260 ms: here at 300. Bob's came on 200 ms late (slow network),
    // he pressed after 200 ms, and his buzz took another 200 ms: here at 450, after Ann's.
    g.t.now += 300;
    g.pa.send({ t: 'buzz', armId: 1, reactMs: 260 });
    g.t.now += 150;
    g.pb.send({ t: 'buzz', armId: 1, reactMs: 200 });
    g.tick(MAX_GRACE_MS);
    expect(g.room.saved.state).toMatchObject({ phase: 'answering', answering: 'b' });
    expect(g.hostAll('buzz')).toEqual([
      { t: 'buzz', armId: 1, seatId: 'b', rank: 1, afterMs: 0 },
      { t: 'buzz', armId: 1, seatId: 'a', rank: 2, afterMs: 60 },
    ]);
    expect(g.pb.last('result')).toEqual({ t: 'result', armId: 1, outcome: 'first', rank: 1, afterMs: 0, byMs: 60 });
    expect(g.pa.last('result')).toEqual({ t: 'result', armId: 1, outcome: 'late', rank: 2, afterMs: 60, behind: 'Bob' });
  });

  it('after a wrong answer, places count without the one who missed (the next in line hears it is next)', () => {
    const g = game();
    g.arm(1);
    g.t.now += 100;
    g.pa.send({ t: 'buzz', armId: 1, reactMs: 100 });
    g.t.now += 50;
    g.pb.send({ t: 'buzz', armId: 1, reactMs: 150 });
    g.t.now += 50;
    g.pc.send({ t: 'buzz', armId: 1, reactMs: 200 });
    g.tick(MAX_GRACE_MS);
    // Ann missed: Bob answers (same opening), Carol is next.
    g.send({ t: 'state', state: state({ phase: 'answering', armId: 1, answering: 'b', lockedOut: ['a'], clue: { text: 'Q?' } }) });
    expect(g.pc.last('result')).toMatchObject({ outcome: 'late', rank: 2, behind: 'Bob', afterMs: 50 });
  });

  it('a new clue opened with the buzzers closed doesn’t bring back the last clue’s buzzes', () => {
    const g = game();
    g.arm(1);
    g.t.now += 100;
    g.pa.send({ t: 'buzz', armId: 1, reactMs: 100 });
    g.t.now += 50;
    g.pb.send({ t: 'buzz', armId: 1, reactMs: 150 });
    g.tick(MAX_GRACE_MS);
    // Back to the board, then a new clue with the buzzers closed: the host picks Carol.
    g.send({ t: 'state', state: state({ phase: 'lobby', armId: 1 }) });
    const before = g.pb.msgs().filter((m) => m.t === 'result').length;
    g.send({ t: 'state', state: state({ phase: 'answering', armId: 1, answering: 'c', clue: { text: 'Q2?' } }) });
    expect(g.pb.msgs().filter((m) => m.t === 'result').length).toBe(before);
  });

  it('rankKey: reactMs counts, raised (never more than that) to leave the network at most the round trip + tolerance', () => {
    expect(NET_TOLERANCE_MS).toBe(70);
    expect(rankKey(300, 250, 100)).toBe(250);
    expect(rankKey(300, 250, null)).toBe(250); // unknown round trip: 250 ms + tolerance assumed
    // 290 ms "on the network" with a 40 ms round trip: no; it may leave 110 ms, so it counts as 190.
    expect(rankKey(300, 10, 40)).toBe(190);
    // No jump at the edge: one ms more claimed reaction is one ms more key.
    expect(rankKey(300, 189, 40)).toBe(190);
    expect(rankKey(300, 191, 40)).toBe(191);
    expect(rankKey(500, 3, 300)).toBe(130);
    expect(rankKey(200, 3, 300)).toBe(MIN_REACT_MS); // fits, but nobody reacts in 3 ms
    // Impossible or missing: the time since arming minus the round trip.
    expect(rankKey(300, 400, 40)).toBe(260); // reacted before the buzzers opened
    expect(rankKey(300, -5, 40)).toBe(260);
    expect(rankKey(300, Number.NaN, 40)).toBe(260);
    expect(rankKey(300, undefined, 40)).toBe(260);
    expect(rankKey(300, undefined, null)).toBe(300);
    expect(rankKey(20, undefined, null)).toBe(MIN_REACT_MS);
  });

  it('a forged reactMs gains at most the round trip + tolerance', () => {
    const g = game();
    timeRtt(g, g.pa, 40);
    timeRtt(g, g.pb, 40);
    g.arm(1);
    g.t.now += 250;
    g.pb.send({ t: 'buzz', armId: 1, reactMs: 200 }); // honest
    g.t.now += 130;
    g.pa.send({ t: 'buzz', armId: 1, reactMs: 0 }); // "I pressed the moment the light came on" (really ~340 ms)
    g.tick(MAX_GRACE_MS);
    expect(g.room.saved.state?.answering).toBe('b');
    expect(g.hostLast('queue')?.queue).toEqual([
      { seatId: 'b', afterMs: 0, reactMs: 200 },
      { seatId: 'a', afterMs: 70, reactMs: 270 },
    ]);
  });

  it('holding its echoes buys a phone at most MAX_RTT_MS of slack', () => {
    const g = game();
    timeRtt(g, g.pa, 20);
    for (let i = 0; i < 5; i++) timeRtt(g, g.pb, 900); // a cheat holding every echo for 900 ms
    expect(g.room.rtt('pb')).toBe(MAX_RTT_MS);
    g.arm(1);
    // Ann reacts in 300 ms. Bob (a fast network really) presses 760 ms in and claims 50: his buzz counts as
    // 760 − 350 − 70 = 340, so pressing 440 ms after Ann (more than the 420 ms it can buy him) loses. (With the old
    // 1 s cap and 150 ms tolerance it could buy 1150 ms.)
    g.t.now += 320;
    g.pa.send({ t: 'buzz', armId: 1, reactMs: 300 });
    g.t.now += 440;
    g.pb.send({ t: 'buzz', armId: 1, reactMs: 50 });
    g.tick(MAX_GRACE_MS);
    expect(g.room.saved.state?.answering).toBe('a');
    expect(g.hostLast('queue')?.queue).toEqual([
      { seatId: 'a', afterMs: 0, reactMs: 300 },
      { seatId: 'b', afterMs: 40, reactMs: 340 },
    ]);
  });

  it('phones without reactMs (old pages) are ranked by arrival', () => {
    const g = game();
    g.arm(1);
    g.t.now += 100;
    g.pc.send({ t: 'buzz', armId: 1 });
    g.t.now += 40;
    g.pa.send({ t: 'buzz', armId: 1 });
    g.t.now += 25;
    g.pb.send({ t: 'buzz', armId: 1 });
    g.tick(MAX_GRACE_MS);
    expect(g.hostAll('buzz').map((m) => [m.seatId, m.rank, m.afterMs])).toEqual([
      ['c', 1, 0],
      ['a', 2, 40],
      ['b', 3, 65],
    ]);
    expect(g.pa.last('result')).toEqual({ t: 'result', armId: 1, outcome: 'late', rank: 2, afterMs: 40, behind: 'Cat' });
    expect(g.pc.last('result')?.byMs).toBe(40);
    // Cat missed: Ann answers next. She wasn't first, so her phone doesn't say "first by 0.00 s".
    g.send({ t: 'state', state: state({ phase: 'answering', armId: 1, clue: { text: 'Q?' }, answering: 'a', lockedOut: ['c'] }) });
    expect(g.pa.last('result')).toEqual({ t: 'result', armId: 1, outcome: 'first', rank: 1, afterMs: 0 });
  });

  it('every buzz counts: later ones join the queue by reaction, never ahead of the one answering', () => {
    const dee = { id: 'd', name: 'Dee', color: '#123456' };
    const g = game({ seats: [...seats, dee] });
    const pd = g.phone('pd');
    pd.send({ t: 'join', seatId: 'd' });
    timeRtt(g, pd, 1000); // a very slow network
    g.arm(1);
    g.t.now += 200;
    g.pa.send({ t: 'buzz', armId: 1, reactMs: 150 });
    // The window waits for Dee: a reaction as fast as Ann's would get here 150 + 350 + 70 ms after arming.
    expect(g.room.saved.race?.graceUntil).toBe(g.room.saved.race!.armedAt + 570);
    g.tick(400);
    expect(g.room.saved.state?.answering).toBe('a');
    g.t.now += 300;
    g.pb.send({ t: 'buzz', armId: 1, reactMs: 600 });
    expect(g.pb.last('result')).toEqual({ t: 'result', armId: 1, outcome: 'late', rank: 2, afterMs: 450, behind: 'Ann' });
    expect(g.pa.last('result')).toEqual({ t: 'result', armId: 1, outcome: 'first', rank: 1, afterMs: 0, byMs: 450 });
    // Cat's buzz came very late with no reaction time (fallback: 1100 − 0): behind Bob.
    g.t.now += 200;
    g.pc.send({ t: 'buzz', armId: 1 });
    expect(g.hostLast('queue')?.queue.map((q) => q.seatId)).toEqual(['a', 'b', 'c']);
    // Dee says she reacted in 100 ms, but her buzz took 1.2 s: it counts as 1200 − 420 = 780 (behind Bob, ahead of Cat).
    g.t.now += 100;
    pd.send({ t: 'buzz', armId: 1, reactMs: 100 });
    expect(g.hostLast('queue')?.queue.map((q) => q.seatId)).toEqual(['a', 'b', 'd', 'c']);
    expect(g.hostLast('queue')?.queue[2].afterMs).toBe(630);
    expect(pd.last('result')).toMatchObject({ outcome: 'late', rank: 3 });
    expect(g.pb.last('result')).toMatchObject({ outcome: 'late', rank: 2 });
    expect(g.pc.last('result')).toMatchObject({ outcome: 'late', rank: 4 });
    expect(g.hostLast('buzz')).toMatchObject({ seatId: 'd', rank: 3 });
    expect(g.room.saved.state?.answering).toBe('a');
  });

  it('the grace window lasts as long as the slowest seated phone that could still buzz needs (GRACE_MS to MAX_GRACE_MS)', () => {
    const g = game();
    for (const p of [g.pa, g.pb, g.pc]) timeRtt(g, p, 10);
    g.arm(1);
    g.t.now += 200;
    g.pa.send({ t: 'buzz', armId: 1, reactMs: 180 });
    // Everyone on a fast network: the shortest window.
    expect(g.room.saved.race?.graceUntil).toBe(g.t.now + GRACE_MS);
    // Bob on a slow one (300 ms): a reaction as fast as Ann's would get here 180 + 300 + 70 ms after arming.
    const h = game();
    timeRtt(h, h.pa, 10);
    timeRtt(h, h.pb, 300);
    timeRtt(h, h.pc, 10);
    h.arm(1);
    const armed = h.t.now;
    h.t.now += 200;
    h.pa.send({ t: 'buzz', armId: 1, reactMs: 180 });
    expect(h.room.saved.race?.graceUntil).toBe(armed + 550);
    // Bob reacted faster (150 ms) but his buzz takes 300 ms: it still makes the window and wins.
    h.t.now = armed + 450;
    h.pb.send({ t: 'buzz', armId: 1, reactMs: 150 });
    h.tick(GRACE_MS);
    expect(h.room.saved.state?.answering).toBe('b');
    // Locked-out seats don't hold the window open.
    const k = game();
    timeRtt(k, k.pa, 10);
    timeRtt(k, k.pb, 300);
    timeRtt(k, k.pc, 10);
    k.arm(1, { lockedOut: ['b'] });
    k.t.now += 200;
    k.pa.send({ t: 'buzz', armId: 1, reactMs: 180 });
    expect(k.room.saved.race?.graceUntil).toBe(k.t.now + GRACE_MS);
  });

  it('a buzz that reacted faster but got here after the race was decided says so (not "0.00 s behind")', () => {
    const g = game();
    g.arm(1);
    g.t.now += 350;
    g.pa.send({ t: 'buzz', armId: 1, reactMs: 300 });
    // The host takes Ann's buzz at once (a number key), mid-window.
    g.send({ t: 'state', state: state({ phase: 'answering', armId: 1, answering: 'a', clue: { text: 'Q?' } }) });
    g.t.now += 50;
    g.pb.send({ t: 'buzz', armId: 1, reactMs: 250 });
    expect(g.hostLast('queue')?.queue).toEqual([
      { seatId: 'a', afterMs: 0, reactMs: 300 },
      { seatId: 'b', afterMs: 0, arrivedLate: true, reactMs: 250 },
    ]);
    expect(g.pb.last('result')).toEqual({ t: 'result', armId: 1, outcome: 'late', rank: 2, afterMs: 0, behind: 'Ann', arrivedLate: true });
  });

  it('a miss passes to the next in line where they are: the order stays as they buzzed, and one who missed is never "arrived late"', () => {
    const g = game();
    g.arm(1);
    const armed = g.t.now;
    g.t.now = armed + 300;
    g.pb.send({ t: 'buzz', armId: 1, reactMs: 250 });
    // The host takes Bob's buzz at once; Cat buzzes 0.5 s behind him, Ann 1.8 s behind.
    g.send({ t: 'state', state: state({ phase: 'answering', armId: 1, answering: 'b', clue: { text: 'Q?' } }) });
    g.t.now = armed + 760;
    g.pc.send({ t: 'buzz', armId: 1, reactMs: 750 });
    g.t.now = armed + 2060;
    g.pa.send({ t: 'buzz', armId: 1, reactMs: 2050 });
    const order = () => g.hostLast('queue')?.queue.map((q) => `${q.seatId} +${q.afterMs}${q.arrivedLate ? ' late' : ''}`);
    const was = order();
    expect(was).toEqual(['b +0', 'c +500', 'a +1800']);
    // Bob wrong: Cat answers, the list as it was (sent again: a host that dropped its copy has it back).
    const sent = () => g.hostAll('queue').length;
    let n = sent();
    g.send({ t: 'state', state: state({ phase: 'answering', armId: 1, answering: 'c', lockedOut: ['b'], clue: { text: 'Q?' } }) });
    expect(order()).toEqual(was);
    expect(sent()).toBe(++n);
    expect(g.pc.last('result')).toMatchObject({ outcome: 'first', rank: 1 });
    expect(g.pa.last('result')).toMatchObject({ outcome: 'late', rank: 2, afterMs: 1300, behind: 'Cat' });
    // Undone (Bob answers again) and made again: the host hears the same list each time.
    g.send({ t: 'state', state: state({ phase: 'answering', armId: 1, answering: 'b', clue: { text: 'Q?' } }) });
    expect(order()).toEqual(was);
    expect(sent()).toBe(++n);
    expect(g.pb.last('result')).toMatchObject({ outcome: 'first', rank: 1 });
    g.send({ t: 'state', state: state({ phase: 'answering', armId: 1, answering: 'c', lockedOut: ['b'], clue: { text: 'Q?' } }) });
    expect(order()).toEqual(was);
    expect(sent()).toBe(++n);
    expect(g.pc.last('result')).toMatchObject({ outcome: 'first', rank: 1 });
    // Cat wrong too: Ann answers; Cat never reads "faster, but arrived late".
    g.send({ t: 'state', state: state({ phase: 'answering', armId: 1, answering: 'a', lockedOut: ['b', 'c'], clue: { text: 'Q?' } }) });
    expect(order()).toEqual(was);
    expect(g.pa.last('result')).toMatchObject({ outcome: 'first', rank: 1 });
  });

  it('buzzes within TIE_MS tie: nobody answers until the host picks (by hand: the rest of the tie keep arrival order)', () => {
    const g = game();
    g.arm(1);
    g.t.now += 300;
    g.pc.send({ t: 'buzz', armId: 1, reactMs: 205 });
    g.t.now += 10;
    g.pb.send({ t: 'buzz', armId: 1, reactMs: 200 });
    g.t.now += 10;
    g.pa.send({ t: 'buzz', armId: 1, reactMs: 280 });
    g.tick(MAX_GRACE_MS);
    expect(g.room.saved.state).toMatchObject({ phase: 'answering', answering: null });
    expect(g.hostLast('queue')).toEqual({
      t: 'queue',
      armId: 1,
      queue: [
        { seatId: 'b', afterMs: 0, reactMs: 200 },
        { seatId: 'c', afterMs: 5, reactMs: 205 },
        { seatId: 'a', afterMs: 80, reactMs: 280 },
      ],
      tie: ['b', 'c'],
    });
    expect(g.hostLast('buzz')).toBeUndefined();
    expect(g.pb.last('result')).toEqual({ t: 'result', armId: 1, outcome: 'tie', rank: 1 });
    expect(g.pc.last('result')).toEqual({ t: 'result', armId: 1, outcome: 'tie', rank: 2 });
    expect(g.pa.last('result')).toMatchObject({ outcome: 'late', rank: 3 });
    expect(g.pa.last('view')?.view).toMatchObject({ phase: 'answering', answering: null });
    // The host (not having seen it yet) sends armed again: the tie stands.
    g.arm(1);
    expect(g.room.saved.state).toMatchObject({ phase: 'answering', answering: null });
    // The host picks Bob... no, Cat, by hand: Cat answers; Bob (who came first of the tie) is next.
    g.send({ t: 'state', state: state({ phase: 'answering', armId: 1, answering: 'c', clue: { text: 'Q?' } }) });
    expect(g.hostLast('queue')).toEqual({
      t: 'queue',
      armId: 1,
      queue: [
        { seatId: 'c', afterMs: 0, reactMs: 205 },
        { seatId: 'b', afterMs: 0, reactMs: 200 },
        { seatId: 'a', afterMs: 75, reactMs: 280 },
      ],
    });
    expect(g.pc.last('result')).toMatchObject({ outcome: 'first', rank: 1 });
    // (It was a tie the host settled: no “0.00 s behind Cat”.)
    expect(g.pb.last('result')).toEqual({ t: 'result', armId: 1, outcome: 'late', rank: 2, behind: 'Cat', tied: true });
    expect(g.pa.last('result')).toMatchObject({ outcome: 'late', rank: 3, afterMs: 75, behind: 'Cat' });
    expect(g.pa.last('result')).not.toHaveProperty('tied');
  });

  it('a tie the host rolled for: the tied seats go first in roll order', () => {
    const g = game();
    g.arm(1);
    g.t.now += 300;
    g.pa.send({ t: 'buzz', armId: 1, reactMs: 200 });
    g.pb.send({ t: 'buzz', armId: 1, reactMs: 204 });
    g.pc.send({ t: 'buzz', armId: 1, reactMs: 207 });
    g.tick(MAX_GRACE_MS);
    expect(g.hostLast('queue')?.tie).toEqual(['a', 'b', 'c']);
    g.send({ t: 'state', state: state({ phase: 'answering', armId: 1, answering: 'c', rollOrder: ['c', 'a', 'b'], clue: { text: 'Q?' } }) });
    expect(g.room.saved.state).toMatchObject({ phase: 'answering', answering: 'c' });
    expect(g.room.saved.state).not.toHaveProperty('rollOrder');
    expect(g.hostLast('queue')?.queue).toEqual([
      { seatId: 'c', afterMs: 0, rolled: 1, reactMs: 207 },
      { seatId: 'a', afterMs: 0, rolled: 2, reactMs: 200 },
      { seatId: 'b', afterMs: 0, rolled: 3, reactMs: 204 },
    ]);
    expect(g.pc.last('result')).toMatchObject({ outcome: 'first', rolled: 1 });
    expect(g.pa.last('result')).toMatchObject({ outcome: 'late', rank: 2, rolled: 2 });
    expect(g.pb.last('result')).toMatchObject({ outcome: 'late', rank: 3, rolled: 3 });
    // Cat was wrong and the host gives the next in line (Ann) the answer, in the same arm.
    g.send({ t: 'state', state: state({ phase: 'answering', armId: 1, answering: 'a', lockedOut: ['c'], clue: { text: 'Q?' } }) });
    expect(g.room.saved.state?.answering).toBe('a');
    expect(g.pa.last('result')).toMatchObject({ outcome: 'first', rank: 1 });
  });

  it('counts one buzz per seat per arm', () => {
    const g = game();
    g.arm(1);
    g.t.now += 100;
    g.pa.send({ t: 'buzz', armId: 1 });
    g.pa.clear();
    g.pa.send({ t: 'buzz', armId: 1 });
    g.t.now += 30;
    g.pb.send({ t: 'buzz', armId: 1 });
    g.pb.send({ t: 'buzz', armId: 1 });
    g.tick(MAX_GRACE_MS);
    g.pa.send({ t: 'buzz', armId: 1 });
    // Sent again (a phone that lost its connection), it is answered with where it stands, and counted once.
    const first = { t: 'result', armId: 1, outcome: 'first', rank: 1, afterMs: 0, byMs: 30 };
    expect(g.pa.msgs().filter((m) => m.t === 'result')).toEqual([{ t: 'result', armId: 1, outcome: 'pending' }, first, first]);
    expect(g.hostAll('buzz')).toHaveLength(2);
  });

  it('the host wins mid-window: picking a player, closing the clue or re-arming', () => {
    // Picks Cat (a number key) while Ann's buzz waits: Cat answers, Ann is queued behind her.
    const g = game();
    g.arm(1);
    g.t.now += 100;
    g.pa.send({ t: 'buzz', armId: 1 });
    g.send({ t: 'state', state: state({ phase: 'answering', armId: 1, answering: 'c', clue: { text: 'Q?' } }) });
    expect(g.timers()).toBe(0);
    g.tick(MAX_GRACE_MS);
    expect(g.room.saved.state).toMatchObject({ phase: 'answering', answering: 'c' });
    expect(g.hostLast('buzz')).toBeUndefined();
    expect(g.pa.last('result')).toEqual({ t: 'result', armId: 1, outcome: 'late', rank: 2, behind: 'Cat' });
    // Closes the clue.
    const h = game();
    h.arm(1);
    h.t.now += 100;
    h.pa.send({ t: 'buzz', armId: 1 });
    h.send({ t: 'state', state: state({ phase: 'closed', armId: 1, clue: { text: 'Q?' } }) });
    h.tick(MAX_GRACE_MS);
    expect(h.room.saved.state?.phase).toBe('closed');
    expect(h.hostLast('buzz')).toBeUndefined();
    // Re-arms: the waiting buzz is dropped, Bob wins the new arm.
    const k = game();
    k.arm(1);
    k.t.now += 100;
    k.pa.send({ t: 'buzz', armId: 1 });
    k.arm(2);
    expect(k.timers()).toBe(0);
    k.t.now += 100;
    k.pb.send({ t: 'buzz', armId: 2 });
    k.tick(MAX_GRACE_MS);
    expect(k.hostAll('buzz')).toEqual([{ t: 'buzz', armId: 2, seatId: 'b', rank: 1, afterMs: 0 }]);
  });

  it('a room that slept or restarted mid-window decides it on time, or on the next message', () => {
    const g = game();
    g.arm(1);
    g.t.now += 100;
    g.pa.send({ t: 'buzz', armId: 1 });
    const saved = structuredClone(g.room.saved);
    const phones = [...g.phoneSaves.values()];
    // Restarted with the timer gone: a new room sets its own.
    const h = setup(structuredClone(saved), phones);
    h.room.hostOpen();
    expect(h.timers()).toBe(1);
    h.tick(saved.race!.graceUntil! - h.t.now);
    expect(h.room.saved.state).toMatchObject({ phase: 'answering', answering: 'a' });
    expect(h.hostLast('buzz')).toMatchObject({ seatId: 'a', rank: 1 });
    // Its timer never ran (still asleep at the time): the next message settles it first.
    const k = setup(structuredClone(saved), phones);
    k.room.hostOpen();
    k.t.now += GRACE_MS + 1000;
    k.phoneOf('pb').send({ t: 'buzz', armId: 1 });
    expect(k.room.saved.state?.answering).toBe('a');
    expect(
      k
        .hostAll('queue')
        .at(-1)
        ?.queue.map((q) => q.seatId),
    ).toEqual(['a', 'b']);
  });

  it('a buzz for an old arm is late and never counts', () => {
    const g = game();
    g.arm(2);
    g.pa.send({ t: 'buzz', armId: 1 });
    expect(g.pa.last('result')?.outcome).toBe('late');
    g.tick(MAX_GRACE_MS);
    expect(g.hostLast('buzz')).toBeUndefined();
    expect(g.room.saved.state?.phase).toBe('armed');
  });

  it('a buzz in the lobby is ignored', () => {
    const g = game();
    g.pa.clear();
    g.pa.send({ t: 'buzz', armId: 0 });
    expect(g.pa.msgs()).toEqual([]);
    expect(g.hostLast('buzz')).toBeUndefined();
  });

  it('a phone without a seat cannot buzz', () => {
    const g = game();
    g.arm(1);
    const p = g.phone('x');
    p.send({ t: 'buzz', armId: 1 });
    expect(p.last('result')).toBeUndefined();
    expect(g.timers()).toBe(0);
  });

  it('the winner stands when the host re-sends armed with the same armId; bumping armId reopens', () => {
    const g = game();
    g.arm(1);
    g.pa.send({ t: 'buzz', armId: 1 });
    g.tick(MAX_GRACE_MS);
    g.arm(1, { scores: { a: 5 } }); // the host hadn't seen the buzz yet
    expect(g.room.saved.state).toMatchObject({ phase: 'answering', answering: 'a', scores: { a: 5 } });
    g.pb.send({ t: 'buzz', armId: 1 });
    expect(g.pb.last('result')).toMatchObject({ outcome: 'late', rank: 2 });
    // Ann was wrong: the host re-arms with a new armId and locks her out.
    g.arm(2, { lockedOut: ['a'] });
    expect(g.room.saved.state?.phase).toBe('armed');
    g.pa.send({ t: 'buzz', armId: 2 });
    expect(g.pa.last('result')).toEqual({ t: 'result', armId: 2, outcome: 'locked' });
    expect(g.pa.last('view')?.view.you?.lockedOut).toBe(true);
    g.pb.send({ t: 'buzz', armId: 2 });
    g.tick(MAX_GRACE_MS);
    expect(g.pb.last('result')?.outcome).toBe('first');
    expect(g.hostLast('buzz')).toMatchObject({ armId: 2, seatId: 'b', rank: 1 });
  });

  it('a wrong answer undone and made again after the next buzz: the one who missed is out, the next in line answers', () => {
    const q = { clue: { text: 'Q?' } };
    const run = (bobBuzzes: boolean) => {
      const g = game();
      g.arm(1);
      g.pa.send({ t: 'buzz', armId: 1 });
      g.tick(MAX_GRACE_MS);
      g.send({ t: 'state', state: state({ phase: 'answering', armId: 1, answering: 'a', ...q }) });
      // Ann wrong: open again without her; Bob buzzes and answers.
      g.arm(2, { lockedOut: ['a'] });
      if (bobBuzzes) {
        g.pb.send({ t: 'buzz', armId: 2 });
        g.tick(MAX_GRACE_MS);
        g.send({ t: 'state', state: state({ phase: 'answering', armId: 2, answering: 'b', lockedOut: ['a'], ...q }) });
      }
      // Undo (Ann answers again, same opening), then Redo (the opening again, Ann out).
      g.send({ t: 'state', state: state({ phase: 'answering', armId: 2, answering: 'a', ...q }) });
      g.arm(2, { lockedOut: ['a'] });
      return g;
    };
    let g = run(true);
    expect(g.room.saved.state).toMatchObject({ phase: 'answering', answering: 'b' });
    expect(g.pb.last('result')).toMatchObject({ armId: 2, outcome: 'first' });
    // The host hears Bob's buzz again (it opened the buzzers: it takes it).
    expect(g.hostAll('buzz').filter((b) => b.armId === 2 && b.seatId === 'b')).toHaveLength(2);
    // Nobody else had buzzed: the buzzers really are open, and Bob's buzz wins.
    g = run(false);
    expect(g.room.saved.state?.phase).toBe('armed');
    g.pa.send({ t: 'buzz', armId: 2 });
    expect(g.pa.last('result')?.outcome).toBe('locked');
    g.pb.send({ t: 'buzz', armId: 2 });
    g.tick(MAX_GRACE_MS);
    expect(g.room.saved.state).toMatchObject({ phase: 'answering', answering: 'b' });
    expect(g.hostLast('buzz')).toMatchObject({ armId: 2, seatId: 'b', rank: 1 });
  });

  it('the host may take the answer back to closed or the lobby; buzzes then are early or ignored', () => {
    const g = game();
    g.arm(1);
    g.pa.send({ t: 'buzz', armId: 1 });
    g.tick(MAX_GRACE_MS);
    g.send({ t: 'state', state: state({ phase: 'closed', armId: 1, clue: { text: 'Q?' } }) });
    g.pb.send({ t: 'buzz', armId: 1 });
    expect(g.pb.last('result')?.outcome).toBe('early');
  });

  it('times each phone round trip itself: probe → echo, a low one of the last five, only for probes it sent', () => {
    const g = game();
    // Taking a seat sent a probe already; a phone that never echoes stays untimed.
    expect(g.pa.last('probe')).toBeDefined();
    expect(g.room.rtt('pa')).toBeNull();
    for (const ms of [100, 30, 500, 60, 80, 90]) timeRtt(g, g.pa, ms);
    expect(lowRtt([30, 500, 60, 80, 90])).toBe(60);
    expect(lowRtt([90, 30])).toBe(30);
    expect(g.room.rtt('pa')).toBe(60);
    expect(g.phoneSaves.get('pa')?.rtts).toEqual([30, 500, 60, 80, 90]);
    // A phone pinging fast gets a probe at most every PROBE_GAP_MS.
    g.pa.clear();
    for (let i = 0; i < 10; i++) {
      g.pa.send({ t: 'ping', at: i });
      g.t.now += 50;
    }
    expect(g.pa.msgs().filter((m) => m.t === 'probe')).toHaveLength(2);
    // A made-up or repeated id is ignored (a phone can't pick its own round trip), and so is the old pong → sync.
    g.pa.send({ t: 'echo', id: 9999 });
    g.t.now += PROBE_GAP_MS;
    g.pa.send({ t: 'ping', at: 2 });
    const id = g.pa.last('probe')!.id;
    g.pa.send({ t: 'sync', serverNow: g.pa.last('pong')!.serverNow });
    g.t.now += 5;
    g.pa.send({ t: 'echo', id });
    g.pa.send({ t: 'echo', id });
    expect(g.phoneSaves.get('pa')?.rtts).toEqual([500, 60, 80, 90, 5]);
    // Echoes held back count as MAX_RTT_MS at most.
    for (let i = 0; i < 5; i++) timeRtt(g, g.pb, 5000);
    expect(g.room.rtt('pb')).toBe(MAX_RTT_MS);
    // The samples live on the socket, so a room woken from hibernation still has them.
    const h = setup(structuredClone(g.room.saved), [...g.phoneSaves.values()]);
    expect(h.room.rtt('pa')).toBe(60);
  });
});

describe('early buzzes', () => {
  it('lock the seat for earlyLockMs, even once armed', () => {
    const g = game({ earlyLockMs: 1000 });
    g.send({ t: 'state', state: state({ phase: 'closed', armId: 0, clue: { text: 'Q?' }, earlyLockMs: 1000 }) });
    expect(g.pa.last('view')?.view.clue).toEqual({ text: 'Q?' });
    g.pa.send({ t: 'buzz', armId: 0 });
    expect(g.pa.last('result')).toEqual({ t: 'result', armId: 0, outcome: 'early', lockedUntil: 11_000 });
    g.t.now += 200;
    g.arm(1, { earlyLockMs: 1000 });
    g.pa.send({ t: 'buzz', armId: 1 });
    expect(g.pa.last('result')).toEqual({ t: 'result', armId: 1, outcome: 'locked', lockedUntil: 11_000 });
    expect(g.room.saved.state?.phase).toBe('armed');
    g.t.now += 800;
    g.pa.send({ t: 'buzz', armId: 1 });
    g.tick(MAX_GRACE_MS);
    expect(g.pa.last('result')?.outcome).toBe('first');
  });

  it('a reload does not clear the lock', () => {
    const g = game();
    g.send({ t: 'state', state: state({ phase: 'closed', clue: { text: 'Q?' } }) });
    g.pa.send({ t: 'buzz', armId: 0 });
    const token = g.pa.last('joined')!.token;
    const p = g.phone('pa2');
    p.send({ t: 'join', seatId: 'a', token });
    g.arm(1);
    p.send({ t: 'buzz', armId: 1 });
    expect(p.last('result')?.outcome).toBe('locked');
  });

  it('no penalty when earlyLockMs is 0', () => {
    const g = game({ earlyLockMs: 0 });
    g.send({ t: 'state', state: state({ phase: 'closed', clue: { text: 'Q?' }, earlyLockMs: 0 }) });
    g.pa.send({ t: 'buzz', armId: 0 });
    expect(g.pa.last('result')?.outcome).toBe('early');
    g.arm(1);
    g.pa.send({ t: 'buzz', armId: 1 });
    g.tick(MAX_GRACE_MS);
    expect(g.pa.last('result')?.outcome).toBe('first');
  });
});

describe('sending', () => {
  it('sends a view only when it changed', () => {
    const g = game();
    const views = () => g.pa.msgs().filter((m) => m.t === 'view').length;
    const before = views();
    g.send({ t: 'state', state: state() });
    expect(views()).toBe(before);
    g.send({ t: 'state', state: state({ scores: { a: 300 } }) });
    expect(views()).toBe(before + 1);
    expect(g.pa.last('view')?.view.you?.score).toBe(300);
  });

  it('views never carry other seats or tokens', () => {
    const g = game();
    g.arm(1);
    const v = JSON.stringify(g.pa.last('view'));
    expect(v).not.toContain('token');
    expect(v).not.toContain('Bob');
  });

  it('seated phones see when the host is gone and back', () => {
    const g = game();
    expect(g.pa.last('view')?.view.hostHere).toBe(true);
    g.room.hostClose();
    expect(g.pa.last('view')?.view.hostHere).toBe(false);
    g.room.hostOpen();
    expect(g.pa.last('view')?.view.hostHere).toBe(true);
  });

  it('a clue answered right: phones say who got it, and a buzz now is no early buzz', () => {
    const g = game();
    g.arm(1);
    g.send({ t: 'state', state: state({ phase: 'closed', armId: 1, clue: { text: 'Q?' }, done: { by: 'b' } }) });
    expect(g.pa.last('view')?.view.done).toEqual({ by: { name: 'Bob', color: '#00ff00', you: false } });
    expect(g.pb.last('view')?.view.done?.by?.you).toBe(true);
    g.pa.send({ t: 'buzz', armId: 1 });
    expect(g.pa.last('result')?.outcome).toBe('late');
    expect(g.room.saved.earlyLocks).toEqual({});
    // Not with another phase (an older host never sends it).
    g.send({ t: 'state', state: state({ phase: 'lobby', done: { by: 'b' } }) });
    expect(g.pa.last('view')?.view.done).toBeUndefined();
  });

  it('a status line: its seats see their own words (the Daily Double player), the rest and the seat list the line', () => {
    const g = game();
    const p = g.phone('viewer');
    g.send({ t: 'state', state: state({ status: { text: 'Daily Double: Ann', seats: ['a'], seatsText: "Daily Double — you're up!" }, currency: '€' }) });
    expect(g.pa.last('view')?.view.status).toBe("Daily Double — you're up!");
    expect(g.pb.last('view')?.view.status).toBe('Daily Double: Ann');
    expect(g.pb.last('view')?.view.currency).toBe('€');
    expect(p.last('seats')?.note).toBe('Daily Double: Ann');
    g.send({ t: 'state', state: state() });
    expect(g.pb.last('view')?.view.status).toBeUndefined();
  });

  it('a status line’s second group of seats (a partner race’s picker) sees its own lines; a bad one is dropped', () => {
    const g = game();
    const status = {
      text: '🤝 Ann draws → everyone races to guess',
      off: true,
      sub: 'Nobody buzzes on this one',
      seats: ['b', 'c'],
      seatsText: '🎯 Race to guess!',
      also: { seats: ['a', 'zz', 3], text: '  ✏️ You’re drawing!  ', sub: 'You’re the drawer' },
    };
    g.send({ t: 'state', state: state({ status: status as unknown as HostState['status'] }) });
    expect(g.pa.last('view')?.view).toMatchObject({ status: '✏️ You’re drawing!', statusSub: 'You’re the drawer', statusMine: true });
    expect(g.pb.last('view')?.view).toMatchObject({ status: '🎯 Race to guess!', statusMine: true });
    expect(cleanState({ ...state(), status })?.status?.also).toEqual({ seats: ['a'], text: '✏️ You’re drawing!', sub: 'You’re the drawer' });
    for (const bad of [null, 'x', { seats: 'a', text: 'x' }, { seats: ['a'], text: '  ' }])
      expect(cleanState({ ...state(), status: { ...status, also: bad } })?.status).not.toHaveProperty('also');
    // (Without it, an older host's: those seats see the line everyone does.)
    const { also: _, ...old } = status;
    g.send({ t: 'state', state: state({ status: old }) });
    expect(g.pa.last('view')?.view).toMatchObject({ status: '🤝 Ann draws → everyone races to guess', statusSub: 'Nobody buzzes on this one' });
    expect(g.pa.last('view')?.view.statusMine).toBeUndefined();
  });

  it('a host that dropped mid-race hears who won when it comes back', () => {
    const g = game();
    g.arm(1);
    g.room.hostClose();
    g.pb.send({ t: 'buzz', armId: 1, reactMs: 300 });
    g.tick(MAX_GRACE_MS);
    expect(g.room.saved.state?.answering).toBe('b');
    const before = g.host.length;
    g.room.hostOpen();
    // It still says "armed" (it never heard): the winner stands, and the buzz comes again.
    g.arm(1);
    expect(g.host.slice(before)).toContainEqual({ t: 'buzz', armId: 1, seatId: 'b', rank: 1, afterMs: 0 });
    expect(g.room.saved.state?.phase).toBe('answering');
    // Back mid-window (the room slept): the window is decided as the host comes back.
    g.arm(2);
    g.room.hostClose();
    g.pc.send({ t: 'buzz', armId: 2, reactMs: 300 });
    g.t.now += MAX_GRACE_MS + 50; // the timer never ran
    g.room.hostOpen();
    expect(g.hostLast('buzz')).toMatchObject({ armId: 2, seatId: 'c', rank: 1 });
  });

  it('phones see when the host leaves', () => {
    const g = setup();
    g.room.hostOpen();
    g.send({ t: 'state', state: state() });
    const p = g.phone('p');
    g.room.hostClose();
    expect(p.last('seats')?.hostHere).toBe(false);
  });

  it('a room restored from storage (after hibernation) carries on', () => {
    const g = game();
    g.arm(1);
    const saved = structuredClone(g.room.saved);
    const phones = [...g.phoneSaves.values()];
    const h = setup(saved, phones);
    h.room.hostOpen();
    h.phoneOf('pc').send({ t: 'buzz', armId: 1 });
    h.tick(MAX_GRACE_MS);
    expect(h.hostLast('buzz')).toMatchObject({ seatId: 'c', rank: 1 });
    expect(h.phoneOf('pa').last('view')?.view.answering?.name).toBe('Cat');
  });

  it('a phone page says its version with a join, kept on its socket (it survives hibernation)', () => {
    const g = setup();
    g.room.hostOpen();
    g.send({ t: 'state', state: state() });
    const pa = g.phone('pa');
    pa.send({ t: 'join', seatId: 'a', device: 'dev-a', page: 2 });
    expect(g.phoneSaves.get('pa')?.page).toBe(2);
    // (A page from before says none: read as 1, and nothing kept.)
    const pb = g.phone('pb');
    pb.send({ t: 'join', seatId: 'b' });
    expect(g.phoneSaves.get('pb')?.page).toBeUndefined();
    // (Not a whole number from 1 to 99: read as 1.)
    for (const bad of [0, -1, 1.5, 100, '2', null]) {
      const p = g.phone(`bad-${String(bad)}`);
      p.send({ t: 'new', name: 'Zed', page: bad });
      expect(g.phoneSaves.get(`bad-${String(bad)}`)?.page).toBeUndefined();
    }
    expect(g.phoneSaves.get('pa')).toMatchObject({ seatId: 'a', device: 'dev-a', page: 2 });
    // Read back from the socket when the room wakes (unstrip): every field it kept, the page's version too.
    const kept = g.phoneSaves.get('pa')!;
    expect(unstrip(structuredClone(kept))).toEqual(kept);
    const full: PhoneSaved = {
      conn: 'pz',
      seatId: 'a',
      member: 'm1',
      pendingName: 'Zed',
      rtts: [40, 60],
      device: 'dev-z',
      page: 2,
      ip: '198.51.100.9',
      flooded: true,
    };
    expect(unstrip(structuredClone(full))).toEqual(full);
    // (A page that isn't a whole number from 2 to 99 isn't kept: read as 1.)
    for (const bad of [1, 0, 1.5, 100, '2', null]) expect(unstrip({ conn: 'pz', seatId: null, page: bad as number }).page).toBeUndefined();
  });
});

describe('untrusted input', () => {
  it('drops bad, unknown and oversized messages', () => {
    const g = game();
    g.pa.clear();
    const hostBefore = g.host.length;
    for (const raw of ['nope', '[]', 'null', '{"t":1}', '{"t":"dance"}', JSON.stringify({ t: 'ping', at: 1, pad: 'x'.repeat(1100) })]) {
      g.room.phoneMessage('pa', raw);
      g.room.hostMessage(raw);
    }
    g.room.phoneMessage('pa', new ArrayBuffer(4));
    g.room.phoneMessage('pa', JSON.stringify({ t: 'join', seatId: 5 }));
    g.room.phoneMessage('pa', JSON.stringify({ t: 'buzz', armId: '1' }));
    g.room.phoneMessage('unknown-conn', JSON.stringify({ t: 'ping', at: 1 }));
    g.room.hostMessage(JSON.stringify({ t: 'state', state: state({ title: 'x'.repeat(40_000) }) }));
    expect(g.pa.msgs()).toEqual([]);
    // The oversized phone ping above was dropped but the same ping is fine for the host (under 32 KB); a state too big
    // to take is refused out loud (the host shows it), not dropped in silence.
    expect(g.host.slice(hostBefore)).toEqual([
      { t: 'pong', at: 1, serverNow: 10_000 },
      { t: 'error', message: TOO_BIG },
    ]);
    expect(g.room.saved.state?.title).toBe('Quiz night');
  });

  it('a state of the wrong shape is refused with an error', () => {
    const g = game();
    g.send({ t: 'state', state: { ...state(), phase: 'party' } });
    expect(g.hostLast('error')).toEqual({ t: 'error', message: 'bad state' });
    expect(g.room.saved.state?.phase).toBe('lobby');
  });

  it('cleanState trims and filters', () => {
    const s = cleanState({
      ...state(),
      seats: [...seats, { id: 'a', name: 'dup', color: '#000000' }, { id: 'z', name: '  Zed  ', color: 'red' }],
      lockedOut: ['a', 'nobody', 7],
      scores: { a: 1, nobody: 2, b: 'x' },
      answering: 'nobody',
      earlyLockMs: 99_999,
      clue: { text: 'Q', caption: '' },
    })!;
    expect(s.seats.map((x) => x.id)).toEqual(['a', 'b', 'c', 'z']);
    expect(s.seats[3]).toEqual({ id: 'z', name: 'Zed', color: '#4f7cff' });
    expect(s.lockedOut).toEqual(['a']);
    expect(s.scores).toEqual({ a: 1 });
    expect(s.answering).toBeNull();
    expect(s.earlyLockMs).toBe(10_000);
    expect(s.clue).toEqual({ text: 'Q' });
    expect(cleanState({ ...state(), armId: -1 })).toBeNull();
    expect(cleanState({ ...state(), seats: [{ id: '', name: 'x' }] })).toBeNull();
  });

  it('cleanState cuts a long clue at 1000 units with "…", never mid-emoji', () => {
    // An emoji (two units) at 999: it doesn't fit beside the "…", so the cut comes before it.
    const text = 'x'.repeat(998) + '🎉'.repeat(101);
    const cut = cleanState({ ...state(), clue: { text } })!.clue!.text;
    expect(cut).toBe(`${'x'.repeat(998)}…`);
    const fits = 'y'.repeat(997) + '🎉' + 'z'.repeat(200);
    expect(cleanState({ ...state(), clue: { text: fits } })!.clue!.text).toBe(`${'y'.repeat(997)}🎉…`);
    expect(cleanState({ ...state(), clue: { text: 'q'.repeat(1000) } })!.clue!.text).toBe('q'.repeat(1000));
  });

  it('cleanState cuts long names with "…" (never mid-emoji) and checks the later fields', () => {
    const long = 'Bartholomew-Maximilian-the-Magnificent🎉🎉🎉';
    const s = cleanState({
      ...state(),
      seats: [{ id: 'a', name: long, color: '#ff0000' }],
      title: 'T'.repeat(300),
      done: { by: 'nobody' },
      status: { text: '  Final Jeopardy  ', seats: ['a', 'zz', 3], seatsText: 'Wager!' },
      currency: '$$$$$$$$$$$$',
      locked: 'yes',
    })!;
    expect(Array.from(s.seats[0].name)).toHaveLength(40);
    expect(s.seats[0].name.endsWith('🎉…')).toBe(true);
    expect(s.title).toHaveLength(200);
    expect(s.done).toEqual({ by: null });
    expect(s.status).toEqual({ text: 'Final Jeopardy', seats: ['a'], seatsText: 'Wager!' });
    expect(s.currency).toHaveLength(8);
    expect(s.locked).toBeUndefined();
    const plain = cleanState(state())!;
    expect('done' in plain || 'status' in plain || 'currency' in plain || 'locked' in plain).toBe(false);
  });

  it('cleanState: the answer shown on screen (words only, cut at 1000 units), and every phone sees it', () => {
    expect(cleanState({ ...state(), shownAnswer: 'What is the Nile?' })?.shownAnswer).toBe('What is the Nile?');
    expect(cleanState({ ...state(), shownAnswer: 'a'.repeat(1200) })?.shownAnswer).toBe(`${'a'.repeat(999)}…`);
    for (const bad of [42, '   ', null, { text: 'x' }]) expect(cleanState({ ...state(), shownAnswer: bad })).not.toHaveProperty('shownAnswer');
    const g = game();
    g.send({ t: 'state', state: state({ phase: 'closed', armId: 1, clue: { text: 'Q?' }, answerShown: true, shownAnswer: 'What is the Nile?' }) });
    expect(g.pa.last('view')!.view.shownAnswer).toBe('What is the Nile?');
    g.send({ t: 'state', state: state({ phase: 'closed', armId: 1, clue: { text: 'Q?' } }) });
    expect(g.pa.last('view')!.view).not.toHaveProperty('shownAnswer');
  });

  it('rate-limits each socket', () => {
    const g = game();
    g.pa.clear();
    g.t.now += 1000; // a fresh window
    for (let i = 0; i < 30; i++) g.pa.send({ t: 'ping', at: i });
    expect(g.pa.msgs().filter((m) => m.t === 'pong')).toHaveLength(20);
    g.t.now += 1000;
    g.pa.send({ t: 'ping', at: 99 });
    expect(g.pa.last('pong')?.at).toBe(99);
  });

  it('a phone that keeps flooding is closed and its address kept out a while; one burst only drops messages', () => {
    const g = game();
    const p = g.phone('flood', '203.0.113.66');
    // One second over the limit: the extra messages are dropped, the socket stays.
    g.t.now += 1000;
    for (let i = 0; i < 30; i++) expect(p.send({ t: 'ping', at: i })).toBeUndefined();
    expect(p.msgs().filter((m) => m.t === 'pong')).toHaveLength(PHONE_RATE);
    // A quiet second, then over the limit three seconds in a row: closed.
    g.t.now += 1000;
    p.send({ t: 'ping', at: 1 });
    const answers: unknown[] = [];
    for (let sec = 0; sec < 3; sec++) {
      g.t.now += 1000;
      for (let i = 0; i <= PHONE_RATE; i++) answers.push(p.send({ t: 'ping', at: i }));
    }
    expect(answers.at(-1)).toBe('close');
    expect(answers.filter((x) => x === 'close')).toHaveLength(1);
    expect(g.room.phoneCount).toBe(4 - 1);
    expect(g.room.floodBlocked('203.0.113.66')).toBe(true);
    expect(g.room.floodBlocked('198.51.100.1')).toBe(false);
    expect(g.room.floodBlocked(undefined)).toBe(false);
    g.t.now += FLOOD_BLOCK_MS;
    expect(g.room.floodBlocked('203.0.113.66')).toBe(false); // A burst far over the limit is closed at once.
    const burst = g.phone('burst');
    const got: unknown[] = [];
    for (let i = 0; i <= FLOOD_BURST; i++) got.push(burst.send({ t: 'ping', at: i }));
    expect(got.indexOf('close')).toBe(FLOOD_BURST);
  });

  it('after a flood, a seated player on the same Wi-Fi reconnects to their seat; new joins and the flooder stay out', () => {
    const g = setup();
    g.room.hostOpen();
    g.send({ t: 'state', state: state({ allowNew: true }) });
    const ip = '203.0.113.7';
    const bob = g.phone('bob', ip);
    bob.send({ t: 'join', seatId: 'a', device: 'dev-bob' });
    const bobToken = bob.last('joined')!.token;
    const troll = g.phone('troll', ip);
    troll.send({ t: 'join', seatId: 'b', device: 'dev-troll' });
    const trollToken = troll.last('joined')!.token;
    const got: unknown[] = [];
    for (let i = 0; i <= FLOOD_BURST; i++) got.push(troll.send({ t: 'ping', at: i }));
    expect(got).toContain('close');
    // Bob's phone drops (it went to the background) and comes back: its seat, as before.
    g.room.phoneClose('bob');
    const bobBack = g.phone('bob-back', ip);
    expect(bobBack.send({ t: 'join', seatId: 'a', token: bobToken, device: 'dev-bob' })).toBeUndefined();
    expect(bobBack.last('joined')?.seatId).toBe('a');
    g.t.now += 1000;
    expect(bobBack.send({ t: 'ping', at: 1 })).toBeUndefined();
    expect(bobBack.last('pong')).toBeTruthy();
    // The flooder with its own token, a new join and a join with no token: closed.
    expect(g.phone('troll-back', ip).send({ t: 'join', seatId: 'b', token: trollToken, device: 'dev-troll' })).toBe('close');
    expect(g.phone('new', ip).send({ t: 'new', name: 'Zed', device: 'dev-z' })).toBe('close');
    expect(g.phone('tap', ip).send({ t: 'join', seatId: 'c', device: 'dev-t' })).toBe('close');
    // Elsewhere, or once the block is over: in as usual.
    const elsewhere = g.phone('far', '198.51.100.2');
    elsewhere.send({ t: 'join', seatId: 'c', device: 'dev-far' });
    expect(elsewhere.last('joined')?.seatId).toBe('c');
    g.t.now += FLOOD_BLOCK_MS;
    const later = g.phone('later', ip);
    expect(later.send({ t: 'new', name: 'Zed', device: 'dev-z' })).toBeUndefined();
  });

  it('too many bytes in a second closes a phone at once, before any of it is read', () => {
    const g = game();
    g.arm(1);
    g.t.now += 100;
    g.pa.send({ t: 'buzz', armId: 1 });
    const p = g.phone('big');
    g.t.now += MAX_GRACE_MS; // the window is due, but its timer hasn't run
    // Oversized messages are dropped unread: they don't even settle the race.
    expect(g.room.phoneMessage('big', 'x'.repeat(4000))).toBeUndefined();
    expect(g.room.saved.state?.phase).toBe('armed');
    let r: unknown;
    for (let i = 0; i < 10 && !r; i++) r = g.room.phoneMessage('big', 'x'.repeat(4000));
    expect(r).toBe('close');
    expect(4000 * 5).toBeGreaterThan(PHONE_BYTES);
    expect(p.msgs().some((m) => m.t === 'pong')).toBe(false);
    // The room still works for everyone else.
    g.pb.send({ t: 'ping', at: 1 });
    expect(g.room.saved.state?.answering).toBe('a');
  });

  it('rate-limits join attempts', () => {
    const g = game();
    const p = g.phone('guesser');
    for (let i = 0; i < 15; i++) {
      g.t.now += 100;
      p.send({ t: 'join', seatId: 'a', token: 'guess' + i });
    }
    // Ten tries are looked at; the rest are only told to slow down (no token is checked).
    const denied = p.msgs().flatMap((m) => (m.t === 'denied' ? [m.reason] : []));
    expect(denied.filter((r) => r !== 'slow-down')).toHaveLength(10);
    expect(denied.filter((r) => r === 'slow-down')).toHaveLength(5);
  });
});

describe('teams', () => {
  /** Teams on: Ann and Al on team a (Red), Bea on team b (Blue). */
  function teams(over: Partial<HostState> = {}) {
    const g = setup();
    g.room.hostOpen();
    const st = (x: Partial<HostState> = {}) =>
      state({
        teams: true,
        seats: [
          { id: 'a', name: 'Red', color: '#ff0000' },
          { id: 'b', name: 'Blue', color: '#0000ff' },
        ],
        ...over,
        ...x,
      });
    g.send({ t: 'state', state: st() });
    const join = (conn: string, seatId: string, name: string) => {
      const p = g.phone(conn);
      p.send({ t: 'join', seatId, name, device: `dev-${conn}` });
      return p;
    };
    const ann = join('ann', 'a', 'Ann');
    const al = join('al', 'a', 'Al');
    const bea = join('bea', 'b', 'Bea');
    const arm = (armId: number, x: Partial<HostState> = {}) => g.send({ t: 'state', state: st({ phase: 'armed', armId, clue: { text: 'Q?' }, ...x }) });
    const memberOf = (conn: string) => g.hostLast('phones')!.phones.find((p) => p.conn === conn)?.member;
    return { ...g, st, join, ann, al, bea, arm, memberOf };
  }

  it('the room says it knows teams, and the host state keeps teams on', () => {
    const g = teams();
    expect(g.room.saved.state?.teams).toBe(true);
    expect(cleanState({ ...state(), teams: 'yes' })?.teams).toBeUndefined();
  });

  it('several phones join one team, each with their own name and token', () => {
    const g = teams();
    expect(g.ann.last('joined')).toEqual({ t: 'joined', seatId: 'a', token: expect.any(String), name: 'Ann' });
    expect(g.al.last('joined')).toMatchObject({ seatId: 'a', name: 'Al' });
    expect(g.ann.last('joined')!.token).not.toBe(g.al.last('joined')!.token);
    expect(g.al.last('view')?.view).toMatchObject({ teams: true, you: { id: 'a', name: 'Red', member: 'Al' } });
    // The host sees who is on which team.
    const phones = g.hostLast('phones')!.phones;
    expect(phones.filter((p) => p.seatId === 'a').map((p) => p.name)).toEqual(['Ann', 'Al']);
    expect(phones.find((p) => p.conn === 'bea')).toMatchObject({ seatId: 'b', name: 'Bea', connected: true, member: expect.any(String) });
    // A newcomer sees the teams (never taken) and who is on them.
    const n = g.phone('new');
    expect(n.last('seats')).toMatchObject({
      teams: true,
      allowNew: false,
      seats: [
        { id: 'a', taken: false, members: ['Ann', 'Al'] },
        { id: 'b', taken: false, members: ['Bea'] },
      ],
    });
  });

  it('checks a team join: the team must exist, a name is needed (cleaned and cut), names are unique, and not a team’s', () => {
    const g = teams();
    const p = g.phone('x');
    p.send({ t: 'join', seatId: 'zz', name: 'Zed' });
    expect(p.last('denied')?.reason).toBe('unknown-seat');
    p.send({ t: 'join', seatId: 'a' });
    expect(p.last('denied')?.reason).toBe('need-name');
    p.send({ t: 'join', seatId: 'a', name: ' ​‮ ' });
    expect(p.last('denied')?.reason).toBe('need-name');
    p.send({ t: 'join', seatId: 'a', name: 42 });
    expect(p.last('joined')).toBeUndefined();
    p.send({ t: 'join', seatId: 'b', name: ' ann ' });
    expect(p.last('denied')?.reason).toBe('name-taken');
    // "Red" on Blue would read as Red buzzing ("Red (Blue)"); its own team's name doesn't fit either.
    for (const [i, name] of ['red', ' B lue '].entries()) {
      const t = g.phone(`t${i}`);
      t.send({ t: 'join', seatId: 'b', name });
      expect(t.last('denied')?.reason).toBe('name-taken');
    }
    p.send({ t: 'join', seatId: 'b', name: 'A'.repeat(100) });
    expect(Array.from(p.last('joined')!.name!)).toHaveLength(24);
    // No "I'm new" in teams: people join a team.
    const q = g.phone('y');
    q.send({ t: 'new', name: 'Newbie' });
    expect(q.last('denied')?.reason).toBe('no-new');
  });

  it('a name whose phone is gone can be taken over (the same person, their token lost)', () => {
    const g = teams();
    g.room.phoneClose('al');
    expect(g.hostLast('phones')!.phones.find((p) => p.name === 'Al')).toMatchObject({ connected: false, seatId: 'a' });
    const p = g.phone('al2');
    p.send({ t: 'join', seatId: 'b', name: 'Al' });
    expect(p.last('joined')).toMatchObject({ seatId: 'b', name: 'Al' });
    expect(g.hostLast('phones')!.phones.filter((x) => x.name === 'Al')).toHaveLength(1);
  });

  it('a team is in the queue once: its first buzz counts, and says who it was', () => {
    const g = teams();
    g.arm(1);
    g.t.now += 100;
    g.al.send({ t: 'buzz', armId: 1, reactMs: 90 });
    g.t.now += 20;
    g.ann.send({ t: 'buzz', armId: 1, reactMs: 200 });
    g.t.now += 10;
    g.bea.send({ t: 'buzz', armId: 1, reactMs: 120 });
    g.tick(MAX_GRACE_MS);
    expect(g.room.saved.state).toMatchObject({ phase: 'answering', answering: 'a' });
    expect(g.hostLast('queue')!.queue.map((q) => [q.seatId, q.by])).toEqual([
      ['a', 'Al'],
      ['b', 'Bea'],
    ]);
    expect(g.hostAll('buzz')[0]).toMatchObject({ seatId: 'a', rank: 1, by: 'Al' });
    // Al answers; Ann hears her team is answering, by Al.
    expect(g.al.last('result')).toMatchObject({ outcome: 'first', by: 'Al', byYou: true });
    expect(g.ann.last('result')).toMatchObject({ outcome: 'first', by: 'Al', byYou: false });
    expect(g.al.last('view')!.view.answering).toEqual({ name: 'Red', color: '#ff0000', you: true, by: 'Al', byYou: true });
    expect(g.ann.last('view')!.view.answering).toMatchObject({ you: true, by: 'Al', byYou: false });
    expect(g.bea.last('view')!.view.answering).toMatchObject({ name: 'Red', you: false, by: 'Al', byYou: false });
    // A teammate buzzing once it's decided doesn't add a place.
    g.ann.clear();
    g.t.now += 300;
    g.ann.send({ t: 'buzz', armId: 1, reactMs: 100 });
    expect(g.room.saved.race!.queue).toHaveLength(2);
    expect(g.ann.last('result')).toMatchObject({ outcome: 'first', by: 'Al', byYou: false });
  });

  it('while the room is still collecting, a teammate who reacted faster is the team’s time', () => {
    const g = teams();
    g.arm(1);
    g.t.now += 300;
    g.ann.send({ t: 'buzz', armId: 1, reactMs: 280 });
    g.t.now += 10;
    g.bea.send({ t: 'buzz', armId: 1, reactMs: 200 });
    g.t.now += 10;
    g.al.send({ t: 'buzz', armId: 1, reactMs: 150 });
    g.tick(MAX_GRACE_MS);
    expect(g.room.saved.state?.answering).toBe('a');
    expect(g.hostLast('queue')!.queue.map((q) => [q.seatId, q.by])).toEqual([
      ['a', 'Al'],
      ['b', 'Bea'],
    ]);
  });

  it('a wrong answer locks the whole team out; an early buzz only the one who jumped', () => {
    const g = teams();
    g.send({ t: 'state', state: g.st({ phase: 'closed', armId: 1, clue: { text: 'Q?' } }) });
    g.ann.send({ t: 'buzz', armId: 1 });
    expect(g.ann.last('result')).toMatchObject({ outcome: 'early' });
    g.arm(2);
    g.t.now += 100;
    g.ann.send({ t: 'buzz', armId: 2, reactMs: 60 });
    expect(g.ann.last('result')).toMatchObject({ outcome: 'locked' });
    // Al wasn't early: he buzzes for the team.
    g.al.send({ t: 'buzz', armId: 2, reactMs: 80 });
    g.tick(MAX_GRACE_MS);
    expect(g.room.saved.state?.answering).toBe('a');
    // Wrong: team a is out; the buzzers open again for the rest.
    g.arm(3, { lockedOut: ['a'] });
    g.t.now += 1000;
    g.ann.send({ t: 'buzz', armId: 3, reactMs: 60 });
    expect(g.ann.last('result')).toMatchObject({ outcome: 'locked' });
    expect(g.ann.last('view')!.view.you?.lockedOut).toBe(true);
    g.bea.send({ t: 'buzz', armId: 3, reactMs: 80 });
    g.tick(MAX_GRACE_MS);
    expect(g.room.saved.state?.answering).toBe('b');
  });

  it('a member comes back with their token, on the team the host moved them to', () => {
    const g = teams();
    const token = g.al.last('joined')!.token;
    const id = g.memberOf('al')!;
    g.send({ t: 'move', member: id, seatId: 'b' });
    expect(g.al.last('joined')).toEqual({ t: 'joined', seatId: 'b', token, name: 'Al' });
    expect(g.al.last('view')!.view.you).toMatchObject({ id: 'b', name: 'Blue', member: 'Al' });
    // Unknown members or teams are ignored.
    g.send({ t: 'move', member: id, seatId: 'nope' });
    g.send({ t: 'move', member: 'nobody', seatId: 'a' });
    expect(g.room.saved.members![id].seatId).toBe('b');
    // A reload: the token (with the team it had saved) brings Al back on Blue.
    g.room.phoneClose('al');
    const back = g.phone('al-again');
    back.send({ t: 'join', seatId: 'a', token });
    expect(back.last('joined')).toMatchObject({ seatId: 'b', name: 'Al', token });
    const other = g.phone('guess');
    other.send({ t: 'join', seatId: 'a', token: 'made-up' });
    expect(other.last('denied')?.reason).toBe('bad-token');
  });

  it('someone moved after buzzing gets no second place for their new team on that clue', () => {
    const g = teams();
    g.arm(1);
    g.al.send({ t: 'buzz', armId: 1, reactMs: 200 });
    g.tick(MAX_GRACE_MS);
    g.send({ t: 'move', member: g.memberOf('al')!, seatId: 'b' });
    g.al.send({ t: 'buzz', armId: 1, reactMs: 300 });
    expect(g.al.last('result')?.outcome).toBe('locked');
    expect(g.room.saved.race!.queue.map((b) => b.seatId)).toEqual(['a']);
    // Bea, on Blue all along, still can.
    g.bea.send({ t: 'buzz', armId: 1, reactMs: 300 });
    expect(g.room.saved.race!.queue.map((b) => b.seatId)).toEqual(['a', 'b']);
  });

  it('someone moved while answering, then marked wrong, sits out the rebound on the new team too, until ↺ Reset', () => {
    const g = teams();
    g.arm(1);
    g.al.send({ t: 'buzz', armId: 1, reactMs: 200 });
    g.tick(MAX_GRACE_MS);
    expect(g.room.saved.state?.answering).toBe('a');
    g.send({ t: 'move', member: g.memberOf('al')!, seatId: 'b' });
    // Wrong: Red is out, and with nobody else in line the buzzers open again (a new arm, a new race).
    g.arm(2, { lockedOut: ['a'] });
    // (out: his phone says he was on another team for this one, not that Blue already answered.)
    expect(g.al.last('view')!.view.you).toMatchObject({ id: 'b', lockedOut: true, out: true });
    expect(g.bea.last('view')!.view.you?.lockedOut).toBe(false);
    expect(g.bea.last('view')!.view.you?.out).toBeUndefined();
    g.t.now += 300;
    g.al.send({ t: 'buzz', armId: 2, reactMs: 200 });
    expect(g.al.last('result')?.outcome).toBe('locked');
    expect(g.room.saved.race!.queue).toHaveLength(0);
    g.bea.send({ t: 'buzz', armId: 2, reactMs: 250 });
    expect(g.room.saved.race!.queue.map((b) => b.seatId)).toEqual(['b']);
    // ↺ Reset: everyone may buzz again, Al too (for Blue).
    g.arm(3);
    expect(g.al.last('view')!.view.you?.lockedOut).toBe(false);
    expect(g.al.last('view')!.view.you?.out).toBeUndefined();
    g.t.now += 300;
    g.al.send({ t: 'buzz', armId: 3, reactMs: 200 });
    expect(g.room.saved.race!.queue.map((b) => [b.seatId, b.by])).toEqual([['b', 'Al']]);
  });

  it('a teammate moved off a team in the clue (answering, or out of it) sits out the rest of it; the next clue they buzz again', () => {
    const g = teams();
    g.arm(1);
    g.ann.send({ t: 'buzz', armId: 1, reactMs: 200 });
    g.tick(MAX_GRACE_MS);
    // Al didn't buzz, but his team is answering: moved to Blue, he can't buzz for it on this clue (not even to get in line).
    g.send({ t: 'move', member: g.memberOf('al')!, seatId: 'b' });
    expect(g.al.last('view')!.view.you).toMatchObject({ id: 'b', lockedOut: true });
    expect(g.al.last('view')!.view.canQueue).toBeUndefined();
    expect(g.bea.last('view')!.view.canQueue).toBe(true);
    // Wrong: the buzzers open again for Blue, but not for Al.
    g.arm(2, { lockedOut: ['a'] });
    g.t.now += 300;
    g.al.send({ t: 'buzz', armId: 2, reactMs: 200 });
    expect(g.al.last('result')?.outcome).toBe('locked');
    // Moved off a team already out of it (in the rebound): the same.
    g.send({ t: 'move', member: g.memberOf('ann')!, seatId: 'b' });
    expect(g.ann.last('view')!.view.you).toMatchObject({ id: 'b', lockedOut: true });
    // Back on the board, nobody is out; a move between clues leaves nothing to sit out.
    g.send({ t: 'state', state: g.st() });
    expect(g.room.saved.clueOut).toBeUndefined();
    g.send({ t: 'move', member: g.memberOf('ann')!, seatId: 'a' });
    g.arm(3);
    expect(g.ann.last('view')!.view.you).toMatchObject({ id: 'a', lockedOut: false });
    expect(g.al.last('view')!.view.you?.lockedOut).toBe(false);
  });

  it('someone who leaves a team in the clue and joins another on the same phone sits out the rest of it too', () => {
    const g = teams();
    g.arm(1);
    g.al.send({ t: 'buzz', armId: 1, reactMs: 200 });
    g.tick(MAX_GRACE_MS);
    expect(g.room.saved.state?.answering).toBe('a');
    // A new name on the same team is no second go: Ann, back on Red as Annie, isn't out (her team is answering).
    g.ann.send({ t: 'leave' });
    g.ann.send({ t: 'join', seatId: 'a', name: 'Annie', device: 'dev-ann' });
    expect(g.ann.last('view')!.view.you).toMatchObject({ id: 'a', member: 'Annie', lockedOut: false });
    expect(g.ann.last('view')!.view.you?.out).toBeUndefined();
    // Al changes team or name on his phone (leave, then Blue as someone new): out of the rest of this clue.
    g.al.send({ t: 'leave' });
    g.al.send({ t: 'join', seatId: 'b', name: 'Alan', device: 'dev-al' });
    expect(g.al.last('view')!.view.you).toMatchObject({ id: 'b', member: 'Alan', lockedOut: true, out: true });
    expect(g.al.last('view')!.view.canQueue).toBeUndefined();
    expect(g.bea.last('view')!.view.canQueue).toBe(true);
    // Wrong: the buzzers open again for Blue, not for him.
    g.arm(2, { lockedOut: ['a'] });
    g.t.now += 300;
    g.al.send({ t: 'buzz', armId: 2, reactMs: 200 });
    expect(g.al.last('result')?.outcome).toBe('locked');
    expect(g.room.saved.race!.queue).toHaveLength(0);
    // Out already, leaving and joining again doesn't shake it off (not even on the same team).
    g.al.send({ t: 'leave' });
    g.al.send({ t: 'join', seatId: 'b', name: 'Al', device: 'dev-al' });
    expect(g.al.last('view')!.view.you).toMatchObject({ id: 'b', member: 'Al', lockedOut: true, out: true });
    // Annie (on Red, out now) joins Blue straight from the team list: the same.
    g.ann.send({ t: 'join', seatId: 'b', name: 'Annie', device: 'dev-ann' });
    expect(g.ann.last('view')!.view.you).toMatchObject({ id: 'b', lockedOut: true, out: true });
    // The next clue, nobody is out.
    g.send({ t: 'state', state: g.st() });
    expect(g.room.saved.clueOut).toBeUndefined();
    expect(g.room.saved.clueLeft).toBeUndefined();
    g.arm(3);
    expect(g.al.last('view')!.view.you).toMatchObject({ id: 'b', lockedOut: false });
    expect(g.al.last('view')!.view.you?.out).toBeUndefined();
  });

  it('the host kicks one member (kept off that team a while) or a whole team', () => {
    const g = teams();
    const id = g.memberOf('al')!;
    g.send({ t: 'kick', seatId: 'a', member: id });
    expect(g.al.last('kicked')).toBeDefined();
    expect(g.ann.last('kicked')).toBeUndefined();
    expect(g.room.saved.members![id]).toBeUndefined();
    g.al.send({ t: 'join', seatId: 'a', name: 'Al', device: 'dev-al' });
    expect(g.al.last('denied')?.reason).toBe('blocked');
    // That browser back with its old token (a reload, a phone that missed the kick): told it was taken off (not "pick
    // your team again").
    const alToken = g.al.last('joined')!.token;
    const alBack = g.phone('al2');
    alBack.send({ t: 'join', seatId: 'a', token: alToken, device: 'dev-al' });
    expect(alBack.last('denied')?.reason).toBe('blocked');
    g.al.send({ t: 'join', seatId: 'b', name: 'Al', device: 'dev-al' });
    expect(g.al.last('joined')).toMatchObject({ seatId: 'b' });
    // A member id that isn't on that team does nothing.
    g.send({ t: 'kick', seatId: 'a', member: g.memberOf('bea') });
    expect(g.bea.last('kicked')).toBeUndefined();
    // The whole team.
    g.send({ t: 'kick', seatId: 'a' });
    expect(g.ann.last('kicked')).toBeDefined();
    expect(Object.values(g.room.saved.members!).map((m) => m.name)).toEqual(['Bea', 'Al']);
    g.t.now += KICK_BLOCK_MS + 1;
    g.ann.send({ t: 'join', seatId: 'a', name: 'Ann', device: 'dev-ann' });
    expect(g.ann.last('joined')).toMatchObject({ seatId: 'a' });
  });

  it('leaving, a team removed from the game, and teams turned off let members go', () => {
    const g = teams();
    g.bea.send({ t: 'leave' });
    expect(Object.values(g.room.saved.members!).map((m) => m.name)).toEqual(['Ann', 'Al']);
    expect(g.bea.last('seats')).toBeDefined();
    // Team a leaves the game: its members are back to the list.
    g.send({ t: 'state', state: g.st({ seats: [{ id: 'b', name: 'Blue', color: '#0000ff' }] }) });
    expect(g.room.saved.members).toEqual({});
    expect(g.ann.last('seats')?.seats.map((s) => s.id)).toEqual(['b']);
    // Teams off: phones pick a player again (no names, a seat each).
    g.ann.send({ t: 'join', seatId: 'b', name: 'Ann' });
    g.send({ t: 'state', state: state() });
    expect(g.room.saved.members).toEqual({});
    expect(g.ann.last('seats')).toMatchObject({ seats: [{ id: 'a', taken: false }, { id: 'b' }, { id: 'c' }] });
    expect(g.ann.last('seats')?.teams).toBeUndefined();
    g.ann.send({ t: 'join', seatId: 'a' });
    expect(g.ann.last('joined')).toMatchObject({ seatId: 'a' });
    expect(g.ann.last('joined')?.name).toBeUndefined();
  });

  it('solo seats are untouched when teams are off (no names, one phone a seat)', () => {
    const g = game();
    expect(g.pa.last('joined')).toEqual({ t: 'joined', seatId: 'a', token: expect.any(String) });
    const p = g.phone('x');
    p.send({ t: 'join', seatId: 'a', name: 'Ann' });
    expect(p.last('denied')?.reason).toBe('taken');
    g.arm(1);
    g.t.now += 100;
    g.pa.send({ t: 'buzz', armId: 1, reactMs: 80 });
    g.tick(MAX_GRACE_MS);
    expect(g.hostLast('queue')!.queue[0]).toEqual({ seatId: 'a', afterMs: 0, reactMs: 80 });
    expect(g.pa.last('result')?.by).toBeUndefined();
    expect(g.pa.last('view')!.view.teams).toBeUndefined();
  });

  it('keeps at most MAX_MEMBERS members: the ones gone longest make room', () => {
    const g = teams();
    g.room.phoneClose('ann');
    for (let i = 0; i < MAX_MEMBERS; i++) {
      g.t.now += 1;
      const p = g.join(`m${i}`, 'b', `M${i}`);
      g.room.phoneClose(p.conn);
    }
    const names = Object.values(g.room.saved.members!).map((m) => m.name);
    expect(names).toHaveLength(MAX_MEMBERS);
    expect(names).not.toContain('Ann');
    expect(names).toContain('Bea');
  });
});

describe('colours', () => {
  it('a seated phone picks a colour when the host allows it: the host hears it, the phone sees the others taken', () => {
    const g = game({ colorPick: true });
    expect(g.pa.last('view')!.view.colorPick).toEqual({ taken: ['#00ff00', '#0000ff'] });
    g.pa.send({ t: 'color', color: '#ABCDEF' });
    expect(g.hostLast('color')).toEqual({ t: 'color', seatId: 'a', color: '#abcdef' });
  });

  it('refuses it when the host does not allow it, with teams, from a phone not seated, or not a colour', () => {
    const g = game();
    expect(g.pa.last('view')!.view.colorPick).toBeUndefined();
    g.pa.send({ t: 'color', color: '#abcdef' });
    g.send({ t: 'state', state: state({ colorPick: true, teams: true }) });
    g.pa.send({ t: 'color', color: '#abcdef' });
    g.send({ t: 'state', state: state({ colorPick: true }) });
    const viewer = g.phone('viewer');
    viewer.send({ t: 'color', color: '#abcdef' });
    for (const color of ['red', '#abc', 'url(x)', 5, null]) g.pa.send({ t: 'color', color });
    expect(g.hostAll('color')).toHaveLength(0);
  });

  it('limits how often a phone sends one', () => {
    const g = game({ colorPick: true });
    for (let i = 0; i < COLOR_RATE + 3; i++) g.pa.send({ t: 'color', color: '#00000' + (i % 10) });
    expect(g.hostAll('color')).toHaveLength(COLOR_RATE);
    g.t.now += COLOR_WINDOW_MS;
    g.pa.send({ t: 'color', color: '#111111' });
    expect(g.hostAll('color')).toHaveLength(COLOR_RATE + 1);
  });
});

describe('answers (everyone answers on their phone)', () => {
  const ask = (x: Partial<NonNullable<HostState['answers']>> = {}): HostState['answers'] => ({
    id: 'clue1',
    open: true,
    seats: [{ id: 'a' }, { id: 'b' }],
    ...x,
  });
  const said = (msgs: unknown[]) => JSON.stringify(msgs);

  it('a phone sends its answer: the host hears it, that phone sees it, no other phone does', () => {
    const g = game();
    g.send({ t: 'state', state: state({ answers: ask() }) });
    expect(g.pa.last('view')!.view.answer).toEqual({ id: 'clue1', open: true, mine: true });
    expect(g.pc.last('view')!.view.answer).toEqual({ id: 'clue1', open: true, mine: false });
    g.pa.send({ t: 'answer', id: 'clue1', text: '  What is   a Shiba Inu?  ' });
    expect(g.pa.last('answered')).toEqual({ t: 'answered', id: 'clue1', ok: true });
    expect(g.hostLast('answer')).toEqual({ t: 'answer', id: 'clue1', seatId: 'a', text: 'What is a Shiba Inu?', n: 1 });
    expect(g.pa.last('view')!.view.answer).toMatchObject({ text: 'What is a Shiba Inu?' });
    for (const p of [g.pb, g.pc, g.phone('viewer')]) expect(said(p.msgs())).not.toContain('Shiba');
    expect(said(g.hostAll('phones'))).not.toContain('Shiba');
    g.pa.send({ t: 'answer', id: 'clue1', text: 'Doge' });
    expect(g.hostLast('answer')).toMatchObject({ text: 'Doge', n: 2 });
    // Lines typed on the phone stay lines (each cleaned, "\r\n" as "\n"); the phone sees them as the host does.
    g.pa.send({ t: 'answer', id: 'clue1', text: 'George  \r\nWashington\t ' });
    expect(g.hostLast('answer')).toMatchObject({ text: 'George\nWashington' });
    expect(g.pa.last('view')!.view.answer).toMatchObject({ text: 'George\nWashington' });
  });

  it('refuses one when none is asked, for another clue, from a seat not in it, empty, or once locked', () => {
    const g = game();
    g.pa.send({ t: 'answer', id: 'clue1', text: 'x' });
    expect(g.pa.last('answered')).toMatchObject({ ok: false, reason: 'closed' });
    g.send({ t: 'state', state: state({ answers: ask() }) });
    g.pa.send({ t: 'answer', id: 'other', text: 'x' });
    g.pc.send({ t: 'answer', id: 'clue1', text: 'x' });
    expect(g.pc.last('answered')).toMatchObject({ ok: false, reason: 'closed' });
    for (const text of ['', '   ', 5, null]) {
      g.pb.send({ t: 'answer', id: 'clue1', text });
      expect(g.pb.last('answered')).toMatchObject({ ok: false, reason: 'bad' });
    }
    g.send({ t: 'state', state: state({ answers: ask({ open: false }) }) });
    g.pa.send({ t: 'answer', id: 'clue1', text: 'late' });
    expect(g.pa.last('answered')).toMatchObject({ ok: false, reason: 'closed' });
    expect(g.hostAll('answer')).toHaveLength(0);
  });

  it('a seat the host has judged (closed) is locked: its phone sees it so, and a change is refused; the others stay open', () => {
    const g = game();
    g.send({ t: 'state', state: state({ answers: ask() }) });
    g.pa.send({ t: 'answer', id: 'clue1', text: 'Siamese' });
    g.send({ t: 'state', state: state({ answers: ask({ seats: [{ id: 'a', got: 1, closed: true }, { id: 'b' }] }) }) });
    expect(g.pa.last('view')!.view.answer).toMatchObject({ id: 'clue1', open: false, text: 'Siamese' });
    expect(g.pb.last('view')!.view.answer).toMatchObject({ open: true });
    g.pa.send({ t: 'answer', id: 'clue1', text: 'Bulldog' });
    expect(g.pa.last('answered')).toMatchObject({ ok: false, reason: 'closed' });
    g.pb.send({ t: 'answer', id: 'clue1', text: 'Corgi' });
    expect(g.pb.last('answered')).toMatchObject({ ok: true });
    expect(g.hostAll('answer').map((m) => m.text)).toEqual(['Siamese', 'Corgi']);
    // The judgment undone: open again.
    g.send({
      t: 'state',
      state: state({
        answers: ask({
          seats: [
            { id: 'a', got: 1 },
            { id: 'b', got: 1 },
          ],
        }),
      }),
    });
    expect(g.pa.last('view')!.view.answer).toMatchObject({ open: true });
  });

  it('a seat’s verdict (the Final’s, once on stream) goes to its own phones only; one that isn’t a verdict is dropped', () => {
    const g = game();
    g.send({ t: 'state', state: state({ answers: ask() }) });
    g.pa.send({ t: 'answer', id: 'clue1', text: 'Siamese' });
    const seats = (verdict: unknown) => [{ id: 'a', got: 1, closed: true, verdict }, { id: 'b' }];
    g.send({ t: 'state', state: state({ answers: ask({ open: false, seats: seats({ right: true, delta: 1200 }) as never }) }) });
    expect(g.pa.last('view')!.view.answer).toMatchObject({ text: 'Siamese', verdict: { right: true, delta: 1200 } });
    expect(g.pb.last('view')!.view.answer?.verdict).toBeUndefined();
    expect(g.pc.last('view')!.view.answer?.verdict).toBeUndefined();
    for (const bad of [{ right: 'yes', delta: 5 }, { right: true, delta: 1.5 }, { right: false }, 'right', null]) {
      g.send({ t: 'state', state: state({ answers: ask({ open: false, seats: seats(bad) as never }) }) });
      expect(g.pa.last('view')!.view.answer?.verdict).toBeUndefined();
    }
  });

  it('limits how often a phone sends one, and how long it is', () => {
    const g = game();
    g.send({ t: 'state', state: state({ answers: ask() }) });
    g.pa.send({ t: 'answer', id: 'clue1', text: 'y'.repeat(500) });
    expect(Array.from(g.hostLast('answer')!.text).length).toBeLessThanOrEqual(200);
    for (let i = 1; i < ANSWER_RATE; i++) g.pa.send({ t: 'answer', id: 'clue1', text: `a${i}` });
    g.pa.send({ t: 'answer', id: 'clue1', text: 'too many' });
    expect(g.pa.last('answered')).toMatchObject({ ok: false, reason: 'slow' });
  });

  it('one sent while the host is away reaches it when it is back, unless it took it already; a new clue starts over', () => {
    const g = game();
    g.send({ t: 'state', state: state({ answers: ask() }) });
    g.room.hostClose();
    g.pa.send({ t: 'answer', id: 'clue1', text: 'Away' });
    g.pb.send({ t: 'answer', id: 'clue1', text: 'Taken' });
    g.room.hostOpen();
    g.send({ t: 'state', state: state({ answers: ask({ seats: [{ id: 'a' }, { id: 'b', got: 1 }] }) }) });
    g.room.hostClose();
    g.room.hostOpen();
    // Back the first time: both. The second: only the one it hasn't taken.
    expect(g.hostAll('answer').filter((m) => m.text === 'Away')).toHaveLength(2);
    expect(g.hostAll('answer').filter((m) => m.text === 'Taken')).toHaveLength(1);
    g.send({ t: 'state', state: state({ answers: ask({ id: 'clue2' }) }) });
    expect(g.pa.last('view')!.view.answer).toEqual({ id: 'clue2', open: true, mine: true });
  });

  it('the clue closed and reopened: each phone still sees its own answer', () => {
    const g = game();
    g.send({ t: 'state', state: state({ answers: ask() }) });
    g.pa.send({ t: 'answer', id: 'clue1', text: 'Doge' });
    g.send({ t: 'state', state: state() });
    expect(g.pa.last('view')!.view.answer).toBeUndefined();
    g.send({ t: 'state', state: state({ answers: ask({ open: false, seats: [{ id: 'a', got: 1 }, { id: 'b' }] }) }) });
    expect(g.pa.last('view')!.view.answer).toMatchObject({ id: 'clue1', open: false, text: 'Doge' });
    expect(g.hostAll('answer')).toHaveLength(1);
  });

  it('the same clue in another game (a 🔁 Rematch, its own round id) shows no phone what it sent in the last one', () => {
    const g = game();
    g.send({ t: 'state', state: state({ answers: ask({ id: 'clue1@game1' }) }) });
    g.pa.send({ t: 'answer', id: 'clue1@game1', text: 'Doge' });
    g.send({ t: 'state', state: state() });
    g.send({ t: 'state', state: state({ answers: ask({ id: 'clue1@game2' }) }) });
    expect(g.pa.last('view')!.view.answer).toEqual({ id: 'clue1@game2', open: true, mine: true });
    g.room.hostClose();
    g.room.hostOpen();
    expect(g.hostAll('answer')).toHaveLength(1);
  });

  it('teams: someone who joins a team after its answer was sent is told one is in, not what it says', () => {
    const g = setup();
    g.room.hostOpen();
    const st = (x: Partial<HostState> = {}) =>
      state({
        teams: true,
        seats: [
          { id: 'a', name: 'Red', color: '#ff0000' },
          { id: 'b', name: 'Blue', color: '#0000ff' },
        ],
        ...x,
      });
    g.send({ t: 'state', state: st() });
    const join = (conn: string, seatId: string, name: string) => {
      const p = g.phone(conn);
      p.send({ t: 'join', seatId, name });
      return p;
    };
    const ann = join('ann', 'a', 'Ann');
    const al = join('al', 'a', 'Al');
    // (Blue has a phone too: their answer is what Red's wait on.)
    join('bo', 'b', 'Bo');
    g.send({ t: 'state', state: st({ answers: ask() }) });
    g.t.now += 1000;
    ann.send({ t: 'answer', id: 'clue1', text: 'George Washington' });
    expect(al.last('view')!.view.answer).toMatchObject({ text: 'George Washington', by: 'Ann' });
    g.t.now += 1000;
    // Bea from Blue changes her name and joins Red to read their answer: she sees one is in, never the words.
    const spy = join('spy', 'a', 'Bea');
    expect(spy.last('view')!.view.answer).toEqual({ id: 'clue1', open: true, mine: true, hidden: true, waiting: ['Blue'] });
    expect(said(spy.msgs())).not.toContain('Washington');
    // Nor what Ann sends after Bea joined (it's still a teammate's, not hers).
    g.t.now += 1000;
    ann.send({ t: 'answer', id: 'clue1', text: 'John Adams' });
    expect(al.last('view')!.view.answer).toMatchObject({ text: 'John Adams' });
    expect(said(spy.msgs())).not.toContain('Adams');
    // What the newcomer sends herself, she sees (and so does the team).
    spy.send({ t: 'answer', id: 'clue1', text: 'Lincoln' });
    expect(spy.last('view')!.view.answer).toMatchObject({ text: 'Lincoln', byYou: true });
    expect(spy.last('view')!.view.answer!.hidden).toBeUndefined();
    expect(ann.last('view')!.view.answer).toMatchObject({ text: 'Lincoln', by: 'Bea' });
    // A new clue counts her in.
    g.send({ t: 'state', state: st({ answers: ask({ id: 'clue2' }) }) });
    g.t.now += 1000;
    ann.send({ t: 'answer', id: 'clue2', text: 'Grant' });
    expect(spy.last('view')!.view.answer).toMatchObject({ id: 'clue2', text: 'Grant', by: 'Ann' });
  });

  describe('words typed and not sent, sent by the phone itself (auto, AnswerAsk.autoSend)', () => {
    const on = (x: Partial<NonNullable<HostState['answers']>> = {}) => ask({ autoSend: true, ...x });

    it('the room passes autoSend on to the round’s phones; a host from before (none) gets no auto answer', () => {
      const g = game();
      g.send({ t: 'state', state: state({ answers: on() }) });
      expect(g.pa.last('view')!.view.answer).toEqual({ id: 'clue1', open: true, mine: true, autoSend: true });
      // (Not to a phone not in it.)
      expect(g.pc.last('view')!.view.answer).toEqual({ id: 'clue1', open: true, mine: false });
      g.send({ t: 'state', state: state({ answers: ask() }) });
      expect(g.pa.last('view')!.view.answer!.autoSend).toBeUndefined();
      g.pa.send({ t: 'answer', id: 'clue1', text: 'half typ', auto: 'time' });
      expect(g.pa.last('answered')).toMatchObject({ ok: false, reason: 'bad' });
      expect(g.hostAll('answer')).toHaveLength(0);
    });

    it('as time runs out (still open): taken, marked, and the host and the seat’s phone hear why', () => {
      const g = game();
      g.send({ t: 'state', state: state({ answers: on() }) });
      g.pa.send({ t: 'answer', id: 'clue1', text: 'What is a Shi', auto: 'time' });
      expect(g.pa.last('answered')).toEqual({ t: 'answered', id: 'clue1', ok: true });
      expect(g.hostLast('answer')).toEqual({ t: 'answer', id: 'clue1', seatId: 'a', text: 'What is a Shi', n: 1, auto: 'time' });
      expect(g.pa.last('view')!.view.answer).toMatchObject({ text: 'What is a Shi', auto: 'time' });
      // Sent on purpose after: the mark goes.
      g.pa.send({ t: 'answer', id: 'clue1', text: 'What is a Shiba Inu?' });
      expect(g.hostLast('answer')).toEqual({ t: 'answer', id: 'clue1', seatId: 'a', text: 'What is a Shiba Inu?', n: 2 });
      expect(g.pa.last('view')!.view.answer!.auto).toBeUndefined();
      // A bad reason, or a pick with it, is refused.
      for (const m of [
        { t: 'answer', id: 'clue1', text: 'x', auto: 'soon' },
        { t: 'answer', id: 'clue1', text: 'x', auto: true },
      ]) {
        g.pb.send(m);
        expect(g.pb.last('answered')).toMatchObject({ ok: false, reason: 'bad' });
      }
    });

    it('as the answers lock: taken up to AUTO_GRACE_MS after the room saw the lock, never after; one not flagged is still refused', () => {
      const g = game();
      g.send({ t: 'state', state: state({ answers: on() }) });
      g.t.now += 5000;
      g.send({ t: 'state', state: state({ answers: on({ open: false }) }) });
      g.pa.send({ t: 'answer', id: 'clue1', text: 'late, on purpose' });
      expect(g.pa.last('answered')).toMatchObject({ ok: false, reason: 'closed' });
      g.t.now += AUTO_GRACE_MS - 500;
      g.pa.send({ t: 'answer', id: 'clue1', text: 'line one\nline two', auto: 'lock' });
      expect(g.pa.last('answered')).toMatchObject({ ok: true });
      expect(g.hostLast('answer')).toEqual({ t: 'answer', id: 'clue1', seatId: 'a', text: 'line one\nline two', n: 1, auto: 'lock' });
      expect(g.pa.last('view')!.view.answer).toMatchObject({ open: false, text: 'line one\nline two', auto: 'lock' });
      // (A state again, still locked, doesn't start the window again.)
      g.send({ t: 'state', state: state({ answers: on({ open: false, seats: [{ id: 'a', got: 1 }, { id: 'b' }] }) }) });
      g.t.now += 600;
      g.pb.send({ t: 'answer', id: 'clue1', text: 'too late', auto: 'time' });
      expect(g.pb.last('answered')).toMatchObject({ ok: false, reason: 'closed' });
      expect(g.hostAll('answer')).toHaveLength(1);
      // Opened again (an Undo) and locked again: a new window.
      g.send({ t: 'state', state: state({ answers: on({ seats: [{ id: 'a', got: 1 }, { id: 'b' }] }) }) });
      g.send({ t: 'state', state: state({ answers: on({ open: false, seats: [{ id: 'a', got: 1 }, { id: 'b' }] }) }) });
      g.pb.send({ t: 'answer', id: 'clue1', text: 'Corg', auto: 'lock' });
      expect(g.pb.last('answered')).toMatchObject({ ok: true });
    });

    it('a round first heard of locked has no window (the room never saw it open)', () => {
      const g = game();
      g.send({ t: 'state', state: state({ answers: on({ open: false }) }) });
      g.pa.send({ t: 'answer', id: 'clue1', text: 'x', auto: 'lock' });
      expect(g.pa.last('answered')).toMatchObject({ ok: false, reason: 'closed' });
      // Nor a new round that comes locked straight after an open one.
      const h = game();
      h.send({ t: 'state', state: state({ answers: on() }) });
      h.send({ t: 'state', state: state({ answers: on({ id: 'clue2', open: false }) }) });
      h.pa.send({ t: 'answer', id: 'clue2', text: 'x', auto: 'lock' });
      expect(h.pa.last('answered')).toMatchObject({ ok: false, reason: 'closed' });
    });

    it('never over an answer sent on purpose, nor for a seat the host has judged; one sent by itself can be replaced', () => {
      const g = game();
      g.send({ t: 'state', state: state({ answers: on() }) });
      g.pa.send({ t: 'answer', id: 'clue1', text: 'Paris' });
      g.pa.send({ t: 'answer', id: 'clue1', text: 'Paris, Fr', auto: 'time' });
      expect(g.pa.last('answered')).toMatchObject({ ok: false, reason: 'closed' });
      g.pb.send({ t: 'answer', id: 'clue1', text: 'Ber', auto: 'time' });
      g.send({
        t: 'state',
        state: state({
          answers: on({
            open: false,
            seats: [
              { id: 'a', got: 1 },
              { id: 'b', got: 1 },
            ],
          }),
        }),
      });
      g.pa.send({ t: 'answer', id: 'clue1', text: 'Paris, France', auto: 'lock' });
      expect(g.pa.last('answered')).toMatchObject({ ok: false, reason: 'closed' });
      g.pb.send({ t: 'answer', id: 'clue1', text: 'Bern', auto: 'lock' });
      expect(g.pb.last('answered')).toMatchObject({ ok: true });
      expect(g.hostAll('answer').map((m) => [m.seatId, m.text, m.auto])).toEqual([
        ['a', 'Paris', undefined],
        ['b', 'Ber', 'time'],
        ['b', 'Bern', 'lock'],
      ]);
      // Judged (closed) before the lock: what it was judged on stays.
      const h = game();
      h.send({ t: 'state', state: state({ answers: on() }) });
      h.send({ t: 'state', state: state({ answers: on({ seats: [{ id: 'a', closed: true }, { id: 'b' }] }) }) });
      h.send({ t: 'state', state: state({ answers: on({ open: false, seats: [{ id: 'a', closed: true }, { id: 'b' }] }) }) });
      h.pa.send({ t: 'answer', id: 'clue1', text: 'x', auto: 'lock' });
      expect(h.pa.last('answered')).toMatchObject({ ok: false, reason: 'closed' });
    });

    it('a room woken from hibernation keeps the window it saw the lock open', () => {
      const g = game();
      g.send({ t: 'state', state: state({ answers: on() }) });
      g.send({ t: 'state', state: state({ answers: on({ open: false }) }) });
      const h = setup(structuredClone(g.room.saved), [...g.phoneSaves.values()]);
      h.room.hostOpen();
      h.t.now = g.t.now + AUTO_GRACE_MS - 100;
      h.phoneOf('pa').send({ t: 'answer', id: 'clue1', text: 'Corg', auto: 'lock' });
      expect(h.phoneOf('pa').last('answered')).toMatchObject({ ok: true });
      expect(h.hostLast('answer')).toMatchObject({ seatId: 'a', text: 'Corg', auto: 'lock' });
      h.t.now += 200;
      h.phoneOf('pb').send({ t: 'answer', id: 'clue1', text: 'Pug', auto: 'lock' });
      expect(h.phoneOf('pb').last('answered')).toMatchObject({ ok: false, reason: 'closed' });
    });

    it('never a multiple choice’s pick (a tap goes as it’s tapped)', () => {
      const g = game();
      const choices = [
        { id: 'A1', text: 'Oslo' },
        { id: 'B2', text: 'Stockholm' },
      ];
      g.send({ t: 'state', state: state({ answers: on({ choices }) }) });
      g.pa.send({ t: 'answer', id: 'clue1', pick: 'B2', auto: 'time' });
      expect(g.pa.last('answered')).toMatchObject({ ok: false, reason: 'bad' });
      expect(g.hostAll('answer')).toHaveLength(0);
    });

    it('one sent by itself while the host was away reaches it, still marked', () => {
      const g = game();
      g.send({ t: 'state', state: state({ answers: on() }) });
      g.room.hostClose();
      g.pa.send({ t: 'answer', id: 'clue1', text: 'Half', auto: 'time' });
      g.room.hostOpen();
      expect(g.hostLast('answer')).toEqual({ t: 'answer', id: 'clue1', seatId: 'a', text: 'Half', n: 1, auto: 'time' });
    });

    it('teams: a teammate’s words never replace the answer the team sent; the team sees what went by itself', () => {
      const g = setup();
      g.room.hostOpen();
      const st = (x: Partial<HostState> = {}) =>
        state({
          teams: true,
          seats: [
            { id: 'a', name: 'Red', color: '#ff0000' },
            { id: 'b', name: 'Blue', color: '#0000ff' },
          ],
          ...x,
        });
      g.send({ t: 'state', state: st() });
      const join = (conn: string, seatId: string, name: string) => {
        const p = g.phone(conn);
        p.send({ t: 'join', seatId, name });
        return p;
      };
      const ann = join('ann', 'a', 'Ann');
      const al = join('al', 'a', 'Al');
      const bea = join('bea', 'b', 'Bea');
      const bo = join('bo', 'b', 'Bo');
      g.send({ t: 'state', state: st({ answers: on() }) });
      ann.send({ t: 'answer', id: 'clue1', text: 'Washington' });
      g.send({ t: 'state', state: st({ answers: on({ open: false }) }) });
      al.send({ t: 'answer', id: 'clue1', text: 'Linc', auto: 'lock' });
      expect(al.last('answered')).toMatchObject({ ok: false, reason: 'closed' });
      bea.send({ t: 'answer', id: 'clue1', text: 'Adam', auto: 'lock' });
      expect(bea.last('answered')).toMatchObject({ ok: true });
      expect(bo.last('view')!.view.answer).toMatchObject({ text: 'Adam', by: 'Bea', auto: 'lock' });
      expect(g.hostAll('answer').map((m) => [m.seatId, m.text, m.by, m.auto])).toEqual([
        ['a', 'Washington', 'Ann', undefined],
        ['b', 'Adam', 'Bea', 'lock'],
      ]);
    });
  });

  describe('multiple choice', () => {
    const four = [
      { id: 'A1', text: 'Paris' },
      { id: 'B2', text: 'Stockholm' },
      { id: 'C3', text: 'Oslo' },
      { id: 'D4', text: 'Bern' },
    ];
    const kept = (choices: unknown) => cleanState(state({ answers: { ...ask(), choices } as HostState['answers'] }))?.answers?.choices;

    it('are kept only as 2 to 6 choices, each with its own id and words, never which is right', () => {
      expect(kept(four.map((c, i) => (i === 1 ? { ...c, right: true } : c)))).toEqual(four);
      // Words cleaned and cut as a name is; one choice, seven, an id twice, an empty one or a bad id: none at all.
      expect(
        kept([
          { id: 'a', text: '  Pa\u200bris  ' },
          { id: 'b', text: 'x'.repeat(100) },
        ]),
      ).toEqual([
        { id: 'a', text: 'Paris' },
        { id: 'b', text: `${'x'.repeat(79)}…` },
      ]);
      for (const bad of [
        four.slice(0, 1),
        [...four, ...four.map((c) => ({ ...c, id: c.id + 'x' }))].slice(0, 7),
        [four[0], { ...four[1], id: 'A1' }],
        [four[0], { id: 'b', text: '\u200b' }],
        [four[0], { id: 'x'.repeat(65), text: 'Long id' }],
        [four[0], { id: 7, text: 'Seven' }],
        'Paris',
      ])
        expect(kept(bad)).toBeUndefined();
    });

    it('a phone in it sees them and picks one: the host hears the pick with its words, only that seat sees it', () => {
      const g = game();
      g.send({ t: 'state', state: state({ answers: ask({ choices: four }) }) });
      expect(g.pa.last('view')!.view.answer).toEqual({ id: 'clue1', open: true, mine: true, choices: four });
      // (A phone not in it gets no choices.)
      expect(g.pc.last('view')!.view.answer).toEqual({ id: 'clue1', open: true, mine: false });
      g.pa.send({ t: 'answer', id: 'clue1', pick: 'B2' });
      expect(g.pa.last('answered')).toEqual({ t: 'answered', id: 'clue1', ok: true });
      expect(g.hostLast('answer')).toEqual({ t: 'answer', id: 'clue1', seatId: 'a', text: 'Stockholm', n: 1, pick: 'B2' });
      expect(g.pa.last('view')!.view.answer).toMatchObject({ text: 'Stockholm', pick: 'B2' });
      // (The others' phones get the choices, never a pick.)
      for (const p of [g.pb, g.pc]) expect(said(p.msgs())).not.toContain('"pick"');
      // A pick that isn't one of them is turned down; words typed (an older phone page) are taken as words.
      for (const pick of ['E5', 5, '']) {
        g.pb.send({ t: 'answer', id: 'clue1', pick, text: 'Oslo' });
        expect(g.pb.last('answered')).toMatchObject({ ok: false, reason: 'bad' });
      }
      g.pb.send({ t: 'answer', id: 'clue1', text: 'b) Stockholm' });
      expect(g.hostLast('answer')).toEqual({ t: 'answer', id: 'clue1', seatId: 'b', text: 'b) Stockholm', n: 1 });
      expect(g.pb.last('view')!.view.answer!.pick).toBeUndefined();
      // Changed: the newest counts; the host back after a drop hears it again with its pick.
      g.pa.send({ t: 'answer', id: 'clue1', pick: 'C3' });
      g.room.hostClose();
      g.room.hostOpen();
      expect(
        g
          .hostAll('answer')
          .filter((m) => m.seatId === 'a')
          .at(-1),
      ).toEqual({ t: 'answer', id: 'clue1', seatId: 'a', text: 'Oslo', n: 2, pick: 'C3' });
    });

    it('a phone seated after the pick was sent is told one is in, not which', () => {
      const g = game();
      g.send({ t: 'state', state: state({ answers: ask({ choices: four }) }) });
      g.pa.send({ t: 'answer', id: 'clue1', pick: 'D4' });
      g.pa.send({ t: 'leave' });
      g.t.now += 1000;
      const other = g.phone('other');
      other.send({ t: 'join', seatId: 'a' });
      expect(other.last('view')!.view.answer).toEqual({ id: 'clue1', open: true, mine: true, hidden: true, choices: four });
      expect(said(other.msgs())).not.toContain('"pick"');
    });
  });

  it('a phone’s answer box waits only on seats with a phone (one answering out loud never sends)', () => {
    const g = setup();
    g.room.hostOpen();
    g.send({ t: 'state', state: state({ answers: ask({ seats: [{ id: 'a' }, { id: 'b' }, { id: 'c' }] }) }) });
    const [pa, pb] = ['pa', 'pb'].map((c, i) => {
      const p = g.phone(c);
      p.send({ t: 'join', seatId: seats[i].id });
      return p;
    });
    // Cat has no phone: Ann's in, she waits on Bob alone.
    pa.send({ t: 'answer', id: 'clue1', text: 'Saturn' });
    expect(pa.last('view')!.view.answer).toMatchObject({ waiting: ['Bob'] });
    // Bob's phone drops for a moment: his seat is still taken, still waited on.
    g.room.phoneClose('pb');
    expect(pa.last('view')!.view.answer).toMatchObject({ waiting: ['Bob'] });
    // Back, and his answer in (the host has both): nobody left to wait on, though Cat's isn't in.
    const back = g.phone('pb2');
    back.send({ t: 'join', seatId: 'b', token: pb.last('joined')!.token });
    back.send({ t: 'answer', id: 'clue1', text: 'Jupiter' });
    g.send({ t: 'state', state: state({ answers: ask({ seats: [{ id: 'a', got: 1 }, { id: 'b', got: 1 }, { id: 'c' }] }) }) });
    expect(pa.last('view')!.view.answer).not.toHaveProperty('waiting');
    expect(back.last('view')!.view.answer).not.toHaveProperty('waiting');
  });

  it("a seat taken after its answer was sent doesn't show it", () => {
    const g = game();
    g.send({ t: 'state', state: state({ answers: ask() }) });
    g.pa.send({ t: 'answer', id: 'clue1', text: 'Shiba Inu' });
    g.pa.send({ t: 'leave' });
    g.t.now += 1000;
    const other = g.phone('other');
    other.send({ t: 'join', seatId: 'a' });
    expect(other.last('view')!.view.answer).toEqual({ id: 'clue1', open: true, mine: true, hidden: true, waiting: ['Bob'] });
    expect(said(other.msgs())).not.toContain('Shiba');
    // Coming back with the seat's token (a reload) is the same claim: nothing changes.
    const token = other.last('joined')!.token;
    const again = g.phone('again');
    again.send({ t: 'join', seatId: 'a', token });
    expect(again.last('view')!.view.answer).toMatchObject({ hidden: true });
    expect(said(again.msgs())).not.toContain('Shiba');
  });
});

describe('wagers', () => {
  const final = (x: Partial<NonNullable<HostState['wager']>> = {}): HostState['wager'] => ({
    id: 'final:r9',
    kind: 'final',
    open: true,
    seats: [
      { id: 'a', max: 100 },
      { id: 'b', max: 50 },
    ],
    ...x,
  });
  /** Everything a phone or the host was sent, as text (to look for amounts that mustn't be there). */
  const said = (msgs: unknown[]) => JSON.stringify(msgs);

  it('a phone in the round sends its wager: the host hears it, that phone sees it, nobody else hears the amount', () => {
    const g = game();
    g.send({ t: 'state', state: state({ wager: final() }) });
    expect(g.pa.last('view')!.view.wager).toEqual({ id: 'final:r9', kind: 'final', open: true, mine: true, max: 100 });
    // Cat isn't in this Final: she sits it out.
    expect(g.pc.last('view')!.view.wager).toEqual({ id: 'final:r9', kind: 'final', open: true, mine: false });
    g.pa.send({ t: 'wager', id: 'final:r9', amount: 7321 });
    expect(g.pa.last('wagered')).toEqual({ t: 'wagered', id: 'final:r9', ok: true, amount: 7321 });
    expect(g.hostLast('wager')).toEqual({ t: 'wager', id: 'final:r9', seatId: 'a', amount: 7321, n: 1 });
    expect(g.pa.last('view')!.view.wager).toMatchObject({ mine: true, amount: 7321, sent: true });
    // The other phones (and anyone not seated) never get it.
    const viewer = g.phone('viewer');
    for (const p of [g.pb, g.pc, viewer]) expect(said(p.msgs())).not.toContain('7321');
    expect(said(g.hostAll('phones'))).not.toContain('7321');
    // Changed before the host locks it: the host hears the new one (n counts up).
    g.pa.send({ t: 'wager', id: 'final:r9', amount: 50 });
    expect(g.hostLast('wager')).toMatchObject({ seatId: 'a', amount: 50, n: 2 });
  });

  it('refuses a wager when none is asked, for another round, from a seat not in it, or once locked', () => {
    const g = game();
    g.pa.send({ t: 'wager', id: 'final:r9', amount: 10 });
    expect(g.pa.last('wagered')).toMatchObject({ ok: false, reason: 'closed' });
    g.send({ t: 'state', state: state({ wager: final() }) });
    g.pa.send({ t: 'wager', id: 'final:other', amount: 10 });
    expect(g.pa.last('wagered')).toMatchObject({ ok: false, reason: 'closed' });
    g.pc.send({ t: 'wager', id: 'final:r9', amount: 10 });
    expect(g.pc.last('wagered')).toMatchObject({ ok: false, reason: 'closed' });
    const viewer = g.phone('viewer');
    viewer.send({ t: 'wager', id: 'final:r9', amount: 10 });
    expect(viewer.last('wagered')).toMatchObject({ ok: false, reason: 'closed' });
    expect(g.hostAll('wager')).toHaveLength(0);
    // Sent, then the host shows the question: locked. The phone still sees what was locked in.
    g.pa.send({ t: 'wager', id: 'final:r9', amount: 40 });
    g.send({
      t: 'state',
      state: state({
        wager: final({
          open: false,
          seats: [
            { id: 'a', max: 100, amount: 40, got: 1 },
            { id: 'b', max: 50 },
          ],
        }),
      }),
    });
    g.pa.send({ t: 'wager', id: 'final:r9', amount: 90 });
    expect(g.pa.last('wagered')).toMatchObject({ ok: false, reason: 'closed' });
    expect(g.pa.last('view')!.view.wager).toMatchObject({ open: false, mine: true, amount: 40, sent: true });
    expect(g.hostAll('wager')).toHaveLength(1);
  });

  it('checks the amount: a whole number from 0 to WAGER_MAX; over the max only when the host holds to it', () => {
    const g = game();
    g.send({ t: 'state', state: state({ wager: final() }) });
    for (const amount of [-1, 1.5, 'lots', null, 1e10, Number.MAX_SAFE_INTEGER]) {
      g.pa.send({ t: 'wager', id: 'final:r9', amount });
      expect(g.pa.last('wagered')).toMatchObject({ ok: false, reason: 'bad' });
    }
    // Over the max of 100: fine while the limit is off (the max is only shown)…
    g.pa.send({ t: 'wager', id: 'final:r9', amount: 500 });
    expect(g.pa.last('wagered')).toMatchObject({ ok: true, amount: 500 });
    // …refused with it on, saying the max.
    g.send({ t: 'state', state: state({ wager: final({ limit: true }) }) });
    expect(g.pa.last('view')!.view.wager).toMatchObject({ max: 100, limit: true });
    g.pa.send({ t: 'wager', id: 'final:r9', amount: 101 });
    expect(g.pa.last('wagered')).toEqual({ t: 'wagered', id: 'final:r9', ok: false, reason: 'over', max: 100 });
    g.pa.send({ t: 'wager', id: 'final:r9', amount: 0 });
    expect(g.pa.last('wagered')).toMatchObject({ ok: true, amount: 0 });
  });

  it('limits how often a phone sends one', () => {
    const g = game();
    g.send({ t: 'state', state: state({ wager: final() }) });
    for (let i = 0; i < WAGER_RATE; i++) g.pa.send({ t: 'wager', id: 'final:r9', amount: i });
    g.pa.send({ t: 'wager', id: 'final:r9', amount: 99 });
    expect(g.pa.last('wagered')).toMatchObject({ ok: false, reason: 'slow' });
    g.t.now += WAGER_WINDOW_MS;
    g.pa.send({ t: 'wager', id: 'final:r9', amount: 99 });
    expect(g.pa.last('wagered')).toMatchObject({ ok: true });
  });

  it('a phone wager the host took, then cleared (an emptied box, an undo), no longer shows on the phone', () => {
    const g = game();
    g.send({ t: 'state', state: state({ wager: final() }) });
    g.pa.send({ t: 'wager', id: 'final:r9', amount: 500 });
    g.send({
      t: 'state',
      state: state({
        wager: final({
          seats: [
            { id: 'a', max: 1000, amount: 500, got: 1 },
            { id: 'b', max: 50 },
          ],
        }),
      }),
    });
    expect(g.pa.last('view')!.view.wager).toMatchObject({ amount: 500, sent: true });
    g.send({
      t: 'state',
      state: state({
        wager: final({
          seats: [
            { id: 'a', max: 1000, got: 1 },
            { id: 'b', max: 50 },
          ],
        }),
      }),
    });
    const w = g.pa.last('view')!.view.wager!;
    expect(w.amount).toBeUndefined();
    expect(w.sent).toBeUndefined();
    // Sending one again counts.
    g.pa.send({ t: 'wager', id: 'final:r9', amount: 300 });
    expect(g.pa.last('view')!.view.wager).toMatchObject({ amount: 300, sent: true });
  });

  it("the host's own amount wins on the phone once the host changed it; a new round forgets what was sent", () => {
    const g = game();
    g.send({ t: 'state', state: state({ wager: final() }) });
    g.pa.send({ t: 'wager', id: 'final:r9', amount: 80 });
    g.send({
      t: 'state',
      state: state({
        wager: final({
          seats: [
            { id: 'a', max: 100, amount: 30, fromHost: true, got: 1 },
            { id: 'b', max: 50 },
          ],
        }),
      }),
    });
    // (Bob's isn't in: the question waits on him, by name.)
    expect(g.pa.last('view')!.view.wager).toEqual({
      id: 'final:r9',
      kind: 'final',
      open: true,
      mine: true,
      max: 100,
      amount: 30,
      host: true,
      waiting: ['Bob'],
    });
    // Sent again: theirs again (n goes on from what the host took).
    g.pa.send({ t: 'wager', id: 'final:r9', amount: 70 });
    expect(g.hostLast('wager')).toMatchObject({ amount: 70, n: 2 });
    // The host takes Ann out of the round: what she sent goes.
    g.send({ t: 'state', state: state({ wager: final({ seats: [{ id: 'b', max: 50 }] }) }) });
    expect(g.room.saved.wagers?.seats.a).toBeUndefined();
    g.send({ t: 'state', state: state({ wager: final() }) });
    g.pa.send({ t: 'wager', id: 'final:r9', amount: 5 });
    g.send({ t: 'state', state: state({ wager: { id: 'dd:x', kind: 'dd', open: true, seats: [{ id: 'b', max: 1000 }] } }) });
    expect(g.room.saved.wagers).toMatchObject({ id: 'dd:x', seats: {} });
    g.send({ t: 'state', state: state() });
    expect(g.room.saved.wagers).toBeUndefined();
    expect(g.pa.last('view')!.view.wager).toBeUndefined();
  });

  it('a Daily Double: its player wagers; the other phones see who is wagering, not the amount', () => {
    const g = game();
    g.send({ t: 'state', state: state({ wager: { id: 'dd:c1:b', kind: 'dd', open: true, seats: [{ id: 'b', max: 1000 }] } }) });
    expect(g.pa.last('view')!.view.wager).toEqual({ id: 'dd:c1:b', kind: 'dd', open: true, mine: false, who: 'Bob' });
    expect(g.pb.last('view')!.view.wager).not.toHaveProperty('shows');
    // ⚖ Show the Daily Double wager: its player's phone hears it goes on stream with the question (nobody else's).
    g.send({ t: 'state', state: state({ wager: { id: 'dd:c1:b', kind: 'dd', open: true, seats: [{ id: 'b', max: 1000 }], shows: 'question' } }) });
    expect(g.pb.last('view')!.view.wager).toMatchObject({ mine: true, shows: 'question' });
    expect(g.pa.last('view')!.view.wager).toEqual({ id: 'dd:c1:b', kind: 'dd', open: true, mine: false, who: 'Bob' });
    g.pb.send({ t: 'wager', id: 'dd:c1:b', amount: 4242 });
    expect(g.hostLast('wager')).toMatchObject({ id: 'dd:c1:b', seatId: 'b', amount: 4242 });
    expect(said(g.pa.msgs())).not.toContain('4242');
    g.pa.send({ t: 'wager', id: 'dd:c1:b', amount: 1 });
    expect(g.pa.last('wagered')).toMatchObject({ ok: false, reason: 'closed' });
  });

  it('a wager sent while the host is away reaches it when it is back, unless it took it already', () => {
    const g = game();
    g.send({ t: 'state', state: state({ wager: final() }) });
    g.room.hostClose();
    g.pa.send({ t: 'wager', id: 'final:r9', amount: 60 });
    expect(g.hostAll('wager')).toHaveLength(0);
    g.room.hostOpen();
    expect(g.hostLast('wager')).toMatchObject({ seatId: 'a', amount: 60, n: 1 });
    // The host took it (got 1): back again, it isn't sent twice.
    g.send({
      t: 'state',
      state: state({
        wager: final({
          seats: [
            { id: 'a', max: 100, amount: 60, got: 1 },
            { id: 'b', max: 50 },
          ],
        }),
      }),
    });
    g.room.hostClose();
    g.room.hostOpen();
    expect(g.hostAll('wager')).toHaveLength(1);
  });

  it('a phone back after a reload sees its own wager again', () => {
    const g = game();
    g.send({ t: 'state', state: state({ wager: final() }) });
    g.pa.send({ t: 'wager', id: 'final:r9', amount: 25 });
    const token = g.pa.last('joined')!.token;
    g.room.phoneClose('pa');
    const again = g.phone('pa2');
    again.send({ t: 'join', seatId: 'a', token });
    expect(again.last('view')!.view.wager).toMatchObject({ mine: true, amount: 25, sent: true });
  });

  it('teams: one wager per team, any member sends it, every member sees it and who sent it', () => {
    const g = setup();
    g.room.hostOpen();
    const st = (x: Partial<HostState> = {}) =>
      state({
        teams: true,
        seats: [
          { id: 'a', name: 'Red', color: '#ff0000' },
          { id: 'b', name: 'Blue', color: '#0000ff' },
        ],
        ...x,
      });
    g.send({ t: 'state', state: st() });
    const join = (conn: string, seatId: string, name: string) => {
      const p = g.phone(conn);
      p.send({ t: 'join', seatId, name });
      return p;
    };
    const ann = join('ann', 'a', 'Ann');
    const al = join('al', 'a', 'Al');
    const bea = join('bea', 'b', 'Bea');
    g.send({ t: 'state', state: st({ wager: final() }) });
    al.send({ t: 'wager', id: 'final:r9', amount: 3131 });
    expect(g.hostLast('wager')).toEqual({ t: 'wager', id: 'final:r9', seatId: 'a', amount: 3131, n: 1, by: 'Al' });
    expect(ann.last('view')!.view.wager).toMatchObject({ amount: 3131, sent: true, by: 'Al', byYou: false });
    expect(al.last('view')!.view.wager).toMatchObject({ amount: 3131, by: 'Al', byYou: true });
    expect(said(bea.msgs())).not.toContain('3131');
    // A teammate changes it: still one wager for the team.
    ann.send({ t: 'wager', id: 'final:r9', amount: 10 });
    expect(g.hostLast('wager')).toMatchObject({ seatId: 'a', amount: 10, n: 2, by: 'Ann' });
    expect(al.last('view')!.view.wager).toMatchObject({ amount: 10, by: 'Ann', byYou: false });
    expect(Object.keys(g.room.saved.wagers!.seats)).toEqual(['a']);
  });

  it('teams: someone who joins a team after the wagers began is told one is in, not how much', () => {
    const g = setup();
    g.room.hostOpen();
    const st = (x: Partial<HostState> = {}) =>
      state({
        teams: true,
        seats: [
          { id: 'a', name: 'Red', color: '#ff0000' },
          { id: 'b', name: 'Blue', color: '#0000ff' },
        ],
        ...x,
      });
    g.send({ t: 'state', state: st() });
    const join = (conn: string, seatId: string, name: string) => {
      const p = g.phone(conn);
      p.send({ t: 'join', seatId, name });
      return p;
    };
    const ann = join('ann', 'a', 'Ann');
    g.send({ t: 'state', state: st({ wager: final() }) });
    ann.send({ t: 'wager', id: 'final:r9', amount: 4747 });
    // The host takes it.
    g.send({
      t: 'state',
      state: st({
        wager: final({
          seats: [
            { id: 'a', max: 100, amount: 4747, got: 1 },
            { id: 'b', max: 50 },
          ],
        }),
      }),
    });
    g.t.now += 1000;
    // Bea from Blue changes her name and joins Red to read their wager: she sees one is in, never the amount.
    const spy = join('spy', 'a', 'Bea');
    expect(spy.last('view')!.view.wager).toMatchObject({ mine: true, hidden: true });
    expect(said(spy.msgs())).not.toContain('4747');
    // Nor what Ann sends after Bea joined (it's still a teammate's, not hers).
    g.t.now += 1000;
    ann.send({ t: 'wager', id: 'final:r9', amount: 999 });
    expect(ann.last('view')!.view.wager).toMatchObject({ amount: 999 });
    expect(spy.last('view')!.view.wager).toMatchObject({ mine: true, hidden: true });
    expect(said(spy.msgs())).not.toContain('999');
    // Ann (on it before) still sees it; what the newcomer sends herself, she sees.
    spy.send({ t: 'wager', id: 'final:r9', amount: 12 });
    expect(spy.last('view')!.view.wager).toMatchObject({ amount: 12, byYou: true });
    expect(ann.last('view')!.view.wager).toMatchObject({ amount: 12, by: 'Bea' });
    // A reload (with her token) doesn't make her an old member; a new round counts her in.
    g.send({ t: 'state', state: st({ wager: final({ id: 'final:r10' }) }) });
    expect(spy.last('view')!.view.wager).toEqual({ id: 'final:r10', kind: 'final', open: true, mine: true, max: 100 });
  });

  it('teams: someone the host moves onto a team after its wager or answer came in is told one is in, never the amount or the words', () => {
    const g = setup();
    g.room.hostOpen();
    const st = (x: Partial<HostState> = {}) =>
      state({
        teams: true,
        seats: [
          { id: 'a', name: 'Red', color: '#ff0000' },
          { id: 'b', name: 'Blue', color: '#0000ff' },
        ],
        ...x,
      });
    g.send({ t: 'state', state: st() });
    const join = (conn: string, seatId: string, name: string) => {
      const p = g.phone(conn);
      p.send({ t: 'join', seatId, name });
      return p;
    };
    const al = join('al', 'a', 'Al');
    const ann = join('ann', 'a', 'Ann');
    const bea = join('bea', 'b', 'Bea');
    const memberOf = (conn: string) => g.hostLast('phones')!.phones.find((p) => p.conn === conn)?.member;
    g.t.now += 1000;
    g.send({ t: 'state', state: st({ wager: final() }) });
    bea.send({ t: 'wager', id: 'final:r9', amount: 999 });
    const taken = final({
      seats: [
        { id: 'a', max: 100 },
        { id: 'b', max: 50, amount: 999, got: 1 },
      ],
    });
    g.send({ t: 'state', state: st({ wager: taken }) });
    expect(bea.last('view')!.view.wager).toMatchObject({ amount: 999 });
    // Al (Red) moved to Blue during the wagers: told Blue's is in, never how much.
    g.t.now += 1000;
    g.send({ t: 'move', member: memberOf('al')!, seatId: 'b' });
    expect(al.last('view')!.view.wager).toMatchObject({ mine: true, hidden: true });
    expect(said(al.msgs())).not.toContain('999');
    // Bea's typed answer in, then Ann moved to Blue: neither the words nor Blue's wager.
    g.t.now += 1000;
    const answers = { id: 'clue1', open: true, seats: [{ id: 'a' }, { id: 'b' }] };
    g.send({ t: 'state', state: st({ wager: { ...taken!, open: false }, answers }) });
    bea.send({ t: 'answer', id: 'clue1', text: 'IRL secret' });
    expect(bea.last('view')!.view.answer).toMatchObject({ text: 'IRL secret' });
    g.t.now += 1000;
    g.send({ t: 'move', member: memberOf('ann')!, seatId: 'b' });
    expect(ann.last('view')!.view.answer).toMatchObject({ mine: true, hidden: true });
    expect(ann.last('view')!.view.wager).toMatchObject({ mine: true, hidden: true });
    expect(said(ann.msgs())).not.toContain('IRL secret');
    expect(said(ann.msgs())).not.toContain('999');
  });

  it("a seat taken after the wagers began doesn't show the host's amount for it", () => {
    const g = game();
    g.send({ t: 'state', state: state({ wager: final({ seats: [{ id: 'a', max: 100, amount: 6565, fromHost: true }] }) }) });
    expect(g.pa.last('view')!.view.wager).toMatchObject({ amount: 6565, host: true });
    g.pa.send({ t: 'leave' });
    g.t.now += 1000;
    const other = g.phone('other');
    other.send({ t: 'join', seatId: 'a' });
    expect(other.last('view')!.view.wager).toMatchObject({ mine: true, hidden: true });
    expect(said(other.msgs())).not.toContain('6565');
    // Coming back with the seat's token (a reload) is the same claim: nothing changes.
    const token = other.last('joined')!.token;
    const again = g.phone('again');
    again.send({ t: 'join', seatId: 'a', token });
    expect(again.last('view')!.view.wager).toMatchObject({ hidden: true });
  });

  it('cleans the wager round in the host state', () => {
    const w = cleanState({
      ...state(),
      wager: {
        id: 'final:r9',
        kind: 'final',
        open: 1,
        limit: true,
        seats: [
          { id: 'a', max: 1e12, amount: -5, fromHost: 'yes', got: 2 },
          { id: 'zzz', max: 1 },
          { id: 'a', max: 3 },
          'x',
          { id: 'b', max: 'x', amount: 7, fromHost: true },
        ],
      },
    })?.wager;
    expect(w).toEqual({
      id: 'final:r9',
      kind: 'final',
      open: false,
      limit: true,
      seats: [
        { id: 'a', max: 1e9, got: 2 },
        { id: 'b', max: 0, amount: 7, fromHost: true },
      ],
    });
    expect(cleanState({ ...state(), wager: { id: 'x', kind: 'other', open: true, seats: [] } })?.wager).toBeUndefined();
    // A Daily Double's "shown on stream with the question" (WagerAsk.shows): kept only as 'question', only on a DD.
    const dd = (shows: unknown, kind = 'dd') => cleanState({ ...state(), wager: { id: 'dd:x', kind, open: true, seats: [], shows } })?.wager;
    expect(dd('question')).toMatchObject({ kind: 'dd', shows: 'question' });
    expect(dd('always')).not.toHaveProperty('shows');
    expect(dd(true)).not.toHaveProperty('shows');
    expect(dd('question', 'final')).not.toHaveProperty('shows');
    expect(cleanState({ ...state(), wager: { id: 'x'.repeat(101), kind: 'dd', open: true, seats: [] } })?.wager).toBeUndefined();
  });
});

describe('private cards', () => {
  const said = (msgs: unknown[]) => JSON.stringify(msgs);
  /** Bob's card (a partner clue's describer), as the host sends it. */
  const card = (x: Partial<HostCard> = {}): HostCard => ({
    id: 'pc:c1:1:1',
    to: [{ seat: 'b' }],
    open: true,
    role: 'Describer',
    hint: 'Describe it to Ann',
    text: 'SHREK',
    ...x,
  });
  /** A game a second on (the phones took their seats before anything is sent), its cards sent with `send`. */
  function sent(over: Partial<HostState> = {}) {
    const g = game(over);
    g.t.now += 1000;
    const send = (cards: HostCard[] | null, x: Partial<HostState> = {}) => g.send({ t: 'state', state: state({ ...over, cards, ...x }) });
    return { ...g, sendCards: send };
  }
  /** Teams: Ann and Al on Red (a), Bea on Blue (b), joined a second before anything is sent. */
  function teams() {
    const g = setup();
    g.room.hostOpen();
    const st = (x: Partial<HostState> = {}) =>
      state({
        teams: true,
        seats: [
          { id: 'a', name: 'Red', color: '#ff0000' },
          { id: 'b', name: 'Blue', color: '#0000ff' },
        ],
        ...x,
      });
    g.send({ t: 'state', state: st() });
    const join = (conn: string, seatId: string, name: string) => {
      const p = g.phone(conn);
      p.send({ t: 'join', seatId, name, device: `dev-${conn}` });
      return p;
    };
    const ann = join('ann', 'a', 'Ann');
    const al = join('al', 'a', 'Al');
    const bea = join('bea', 'b', 'Bea');
    g.t.now += 1000;
    const memberOf = (conn: string) => g.hostLast('phones')!.phones.find((p) => p.conn === conn)?.member;
    const sendCards = (cards: HostCard[] | null) => g.send({ t: 'state', state: st({ cards }) });
    return { ...g, st, join, ann, al, bea, memberOf, sendCards };
  }

  it('only the phones a card was sent to get it; the seat list and unseated phones never do', () => {
    const g = sent();
    const watcher = g.phone('watcher');
    g.sendCards([card()]);
    expect(g.pb.last('view')!.view.cards).toEqual({ list: [{ id: 'pc:c1:1:1', open: true, role: 'Describer', hint: 'Describe it to Ann', text: 'SHREK' }] });
    // (Never who else it went to.)
    expect(g.pb.last('view')!.view.cards!.list[0]).not.toHaveProperty('to');
    expect(g.pa.last('view')!.view.cards).toBeUndefined();
    expect(g.pc.last('view')!.view.cards).toBeUndefined();
    for (const p of [g.pa, g.pc, watcher]) expect(said(p.msgs())).not.toContain('SHREK');
    expect(watcher.last('seats')).toBeDefined();
    // The answer's on screen: the card stays, marked so.
    g.sendCards([card({ open: false })]);
    expect(g.pb.last('view')!.view.cards!.list[0]).toMatchObject({ open: false, text: 'SHREK' });
  });

  it('a card that went to others too says so (never who): sent to two seats, or marked shared by the host', () => {
    const g = sent();
    g.sendCards([card({ to: [{ seat: 'b' }, { seat: 'c' }] })]);
    for (const p of [g.pb, g.pc]) expect(p.last('view')!.view.cards!.list[0]).toEqual(expect.objectContaining({ shared: true, text: 'SHREK' }));
    expect(g.pb.last('view')!.view.cards!.list[0]).not.toHaveProperty('to');
    g.sendCards([card({ id: 'pc:c1:1:2~g', shared: true }), card({ id: 'pc:c1:2:1', to: [{ seat: 'c' }] })]);
    expect(g.pb.last('view')!.view.cards!.list[0].shared).toBe(true);
    expect(g.pc.last('view')!.view.cards!.list[0].shared).toBeUndefined();
  });

  it('a phone that takes a just-freed seat after the card was sent never sees it', () => {
    const g = sent();
    g.sendCards([card()]);
    // The host frees Bob's seat (his player is back on another phone, or someone else took it).
    g.send({ t: 'kick', seatId: 'b', block: false });
    g.t.now += 1000;
    const other = g.phone('other');
    other.send({ t: 'join', seatId: 'b' });
    expect(other.last('view')!.view.cards).toEqual({ list: [], late: 1 });
    expect(said(other.msgs())).not.toContain('SHREK');
    // "Not you? Change player": a seat left and taken again is new too, even on the same phone.
    const token = other.last('joined')!.token;
    other.send({ t: 'leave' });
    other.send({ t: 'join', seatId: 'b' });
    expect(other.last('joined')!.token).not.toBe(token);
    expect(other.last('view')!.view.cards).toEqual({ list: [], late: 1 });
    // Late at the same moment counts as late (a seat taken as the card goes out).
    const h = sent();
    h.send({ t: 'kick', seatId: 'b', block: false });
    const quick = h.phone('quick');
    quick.send({ t: 'join', seatId: 'b' });
    h.sendCards([card()]);
    expect(quick.last('view')!.view.cards).toEqual({ list: [], late: 1 });
    // A seat taken before the card went out does get it.
    h.t.now += 1000;
    h.sendCards([card(), card({ id: 'pc:c1:1:2' })]);
    expect(quick.last('view')!.view.cards).toEqual({ list: [expect.objectContaining({ id: 'pc:c1:1:2' })], late: 1 });
  });

  it('a phone back with its own token gets the card again; Send again (a new id) reaches a late phone', () => {
    const g = sent();
    g.sendCards([card()]);
    const token = g.pb.last('joined')!.token;
    g.room.phoneClose('pb');
    g.t.now += 5000;
    const back = g.phone('pb-again');
    back.send({ t: 'join', seatId: 'b', token });
    expect(back.last('view')!.view.cards!.list.map((c) => c.text)).toEqual(['SHREK']);
    // A late phone: the host sends it again under a new id.
    g.send({ t: 'kick', seatId: 'b', block: false });
    g.t.now += 1000;
    const late = g.phone('late');
    late.send({ t: 'join', seatId: 'b' });
    expect(late.last('view')!.view.cards).toEqual({ list: [], late: 1 });
    // The host hears that the seat's phone now is late for it (the panel suggests ↻ Send again)…
    expect(g.hostLast('cardsLate')).toEqual({ t: 'cardsLate', late: [{ id: 'pc:c1:1:1', seatId: 'b' }] });
    g.t.now += 1000;
    g.sendCards([card({ id: 'pc:c1:1:2' })]);
    expect(late.last('view')!.view.cards).toEqual({ list: [expect.objectContaining({ id: 'pc:c1:1:2', text: 'SHREK' })] });
    // …and that none is, once it was sent again.
    expect(g.hostLast('cardsLate')).toEqual({ t: 'cardsLate', late: [] });
    // A host coming back hears it again.
    g.send({ t: 'kick', seatId: 'b', block: false });
    g.t.now += 1000;
    g.phone('later').send({ t: 'join', seatId: 'b' });
    g.room.hostClose();
    g.room.hostOpen(true);
    expect(g.hostLast('cardsLate')).toEqual({ t: 'cardsLate', late: [{ id: 'pc:c1:1:2', seatId: 'b' }] });
  });

  it('teams: by member, by team (everyone on it sees it) and by team except some', () => {
    const g = teams();
    const al = g.memberOf('al')!;
    g.sendCards([
      card({ id: 'one', to: [{ seat: 'a', member: al }], text: 'ONLY AL' }),
      card({ id: 'rest', to: [{ seat: 'a', except: [al] }], text: 'NOT AL' }),
      card({ id: 'blue', to: [{ seat: 'b' }], text: 'BLUE' }),
    ]);
    expect(g.al.last('view')!.view.cards).toEqual({ list: [expect.objectContaining({ id: 'one', text: 'ONLY AL' })] });
    expect(g.al.last('view')!.view.cards!.list[0].team).toBeUndefined();
    expect(g.ann.last('view')!.view.cards).toEqual({ list: [expect.objectContaining({ id: 'rest', text: 'NOT AL', team: true })] });
    expect(g.bea.last('view')!.view.cards).toEqual({ list: [expect.objectContaining({ id: 'blue', team: true })] });
    expect(said(g.ann.msgs())).not.toContain('ONLY AL');
    expect(said(g.al.msgs())).not.toContain('NOT AL');
    expect(said(g.bea.msgs())).not.toMatch(/ONLY AL|NOT AL/);
    // A card to one person never reaches a solo seat's phone (there are no members).
    const s = sent();
    s.sendCards([card({ to: [{ seat: 'b', member: 'mX' }] })]);
    expect(s.pb.last('view')!.view.cards).toBeUndefined();
  });

  it('a phone that joins the card’s team mid-clue never sees it', () => {
    const g = teams();
    g.sendCards([card({ to: [{ seat: 'b' }], text: 'BLUE SECRET' })]);
    expect(g.bea.last('view')!.view.cards!.list).toHaveLength(1);
    g.t.now += 1000;
    const spy = g.join('spy', 'b', 'Zed');
    expect(spy.last('view')!.view.cards).toEqual({ list: [], late: 1 });
    expect(said(spy.msgs())).not.toContain('BLUE SECRET');
    // Coming back with its token doesn't make it earlier.
    const token = spy.last('joined')!.token;
    g.room.phoneClose('spy');
    const again = g.phone('spy-again');
    again.send({ t: 'join', seatId: 'b', token });
    expect(again.last('view')!.view.cards).toEqual({ list: [], late: 1 });
    expect(said(again.msgs())).not.toContain('BLUE SECRET');
  });

  it('a member the host moves onto the card’s team after it was sent never sees it, and one moved before does', () => {
    const g = teams();
    // Al moves to Blue before the card goes out: he's on Blue in time.
    g.send({ t: 'move', member: g.memberOf('al')!, seatId: 'b' });
    g.t.now += 1000;
    g.sendCards([card({ to: [{ seat: 'b' }], text: 'BLUE SECRET' })]);
    expect(g.al.last('view')!.view.cards!.list.map((c) => c.text)).toEqual(['BLUE SECRET']);
    // Ann moves to Blue after it: late, though she has been in the room all along.
    g.t.now += 1000;
    const ann = g.memberOf('ann')!;
    g.send({ t: 'move', member: ann, seatId: 'b' });
    expect(g.room.saved.members![ann].teamAt).toBe(g.t.now);
    expect(g.ann.last('view')!.view.cards).toEqual({ list: [], late: 1 });
    expect(said(g.ann.msgs())).not.toContain('BLUE SECRET');
    // Back with their tokens (a reload), each keeps their time on the team: Al still gets it, Ann still doesn't.
    for (const conn of ['al', 'ann']) {
      const token = g.phoneOf(conn).last('joined')!.token;
      g.room.phoneClose(conn);
      const p = g.phone(`${conn}-again`);
      p.send({ t: 'join', seatId: 'a', token });
      expect(p.last('view')!.view.cards).toEqual(conn === 'al' ? { list: [expect.objectContaining({ text: 'BLUE SECRET' })] } : { list: [], late: 1 });
    }
    // A member saved before teamAt existed counts from when they joined.
    const old = structuredClone(g.room.saved);
    delete old.members![ann].teamAt;
    old.members![ann].at = 0;
    const h = setup(old, [...g.phoneSaves.values()]);
    h.room.hostOpen();
    h.send({ t: 'state', state: g.st({ cards: [card({ id: 'later', to: [{ seat: 'b' }] })] }) });
    expect(h.phoneOf('ann-again').last('view')!.view.cards).toMatchObject({ list: [{ id: 'later' }] });
  });

  it('Send again to one team doesn’t reach a phone late for the other team’s card', () => {
    const g = teams();
    const red = card({ id: 'red:1', to: [{ seat: 'a' }], text: 'RED WORD' });
    const blue = card({ id: 'blue:1', to: [{ seat: 'b' }], text: 'BLUE WORD' });
    g.sendCards([red, blue]);
    const blueAt = g.room.saved.cards!.at['blue:1'];
    g.t.now += 1000;
    const newcomer = g.join('new', 'b', 'Newt');
    g.t.now += 1000;
    // The host sends Red's card again (a new id) for Red's replacement phone; Blue's keeps its id.
    g.sendCards([{ ...red, id: 'red:2' }, blue]);
    expect(g.room.saved.cards!.at).toEqual({ 'red:2': g.t.now, 'blue:1': blueAt });
    expect(newcomer.last('view')!.view.cards).toEqual({ list: [], late: 1 });
    expect(said(newcomer.msgs())).not.toContain('BLUE WORD');
    expect(g.ann.last('view')!.view.cards!.list.map((c) => c.id)).toEqual(['red:2']);
  });

  it('cardSeen: only from a phone the card was sent to that isn’t late; the host hears it once, and again when it comes back', () => {
    const g = sent();
    g.sendCards([card()]);
    g.pa.send({ t: 'cardSeen', id: 'pc:c1:1:1' });
    g.pb.send({ t: 'cardSeen', id: 'nope' });
    expect(g.hostAll('cardSeen')).toEqual([]);
    g.pb.send({ t: 'cardSeen', id: 'pc:c1:1:1' });
    g.pb.send({ t: 'cardSeen', id: 'pc:c1:1:1' });
    expect(g.hostAll('cardSeen')).toEqual([{ t: 'cardSeen', id: 'pc:c1:1:1', seatId: 'b' }]);
    // A late phone's is ignored.
    g.send({ t: 'kick', seatId: 'b', block: false });
    g.t.now += 1000;
    const late = g.phone('late');
    late.send({ t: 'join', seatId: 'b' });
    late.send({ t: 'cardSeen', id: 'pc:c1:1:1' });
    expect(g.hostAll('cardSeen')).toHaveLength(1);
    // The host back after a reload hears who saw the cards still out.
    g.room.hostClose();
    g.room.hostOpen();
    expect(g.hostAll('cardSeen')).toHaveLength(2);
    expect(g.hostLast('cardSeen')).toEqual({ t: 'cardSeen', id: 'pc:c1:1:1', seatId: 'b' });
    // Teams: who on the team saw it.
    const t = teams();
    t.sendCards([card({ to: [{ seat: 'a' }] })]);
    t.al.send({ t: 'cardSeen', id: 'pc:c1:1:1' });
    expect(t.hostLast('cardSeen')).toEqual({ t: 'cardSeen', id: 'pc:c1:1:1', seatId: 'a', member: t.memberOf('al'), by: 'Al' });
  });

  it('cardSeen is rate-limited like answers', () => {
    const g = sent();
    g.sendCards([card()]);
    for (let i = 0; i < CARD_SEEN_RATE; i++) g.pb.send({ t: 'cardSeen', id: `made-up-${i}` });
    g.pb.send({ t: 'cardSeen', id: 'pc:c1:1:1' });
    expect(g.hostAll('cardSeen')).toEqual([]);
    g.t.now += CARD_SEEN_WINDOW_MS;
    g.pb.send({ t: 'cardSeen', id: 'pc:c1:1:1' });
    expect(g.hostAll('cardSeen')).toHaveLength(1);
  });

  it('a state without the card leaves nothing of it in the saved room', () => {
    const g = sent();
    g.sendCards([card()]);
    g.pb.send({ t: 'cardSeen', id: 'pc:c1:1:1' });
    expect(g.room.saved.cards).toEqual({ at: { 'pc:c1:1:1': g.t.now }, seen: { 'pc:c1:1:1': [{ seatId: 'b' }] } });
    // The tile closed: the host's next state has no cards.
    g.send({ t: 'state', state: state() });
    expect(g.room.saved.state!.cards).toBeUndefined();
    expect(g.room.saved.cards).toBeUndefined();
    expect(JSON.stringify(g.room.saved)).not.toMatch(/SHREK|pc:c1/);
    expect(g.pb.last('view')!.view.cards).toBeUndefined();
    // Sent again later under the same id (an undo): it's new to the room, so a phone seated since gets it.
    g.t.now += 1000;
    g.sendCards([card()]);
    expect(g.room.saved.cards!.at['pc:c1:1:1']).toBe(g.t.now);
  });

  it('greys the phones: status.off, and a small line for everyone (sub) and for its seats (seatsSub)', () => {
    const g = sent();
    g.send({
      t: 'state',
      state: state({
        status: {
          text: '🤝 Bob describes → Ann guesses',
          sub: 'Nobody buzzes on this one',
          seats: ['a'],
          seatsText: '🎯 You’re guessing!',
          seatsSub: 'Bob is describing',
          off: true,
        },
      }),
    });
    expect(g.pa.last('view')!.view).toMatchObject({ status: '🎯 You’re guessing!', statusSub: 'Bob is describing', statusOff: true });
    expect(g.pb.last('view')!.view).toMatchObject({ status: '🤝 Bob describes → Ann guesses', statusSub: 'Nobody buzzes on this one', statusOff: true });
    // The seat list's note is only the line for everyone.
    expect(g.phone('watcher').last('seats')!.note).toBe('🤝 Bob describes → Ann guesses');
    g.send({ t: 'state', state: state({ status: { text: 'Daily Double' } }) });
    expect(g.pa.last('view')!.view.statusOff).toBeUndefined();
    expect(g.pa.last('view')!.view.statusSub).toBeUndefined();
    const s = cleanState({ ...state(), status: { text: 'x', sub: 'y'.repeat(300), seatsSub: 'no seats', off: 'yes' } })!.status;
    expect(s).toEqual({ text: 'x', sub: 'y'.repeat(119) + '…' });
  });

  it('cleanState: the cards whitelist', () => {
    const clean = (cards: unknown, files = {}) => cleanState({ ...state(), cards }, files)?.cards;
    expect(clean('nope')).toBeUndefined();
    expect(clean([])).toBeUndefined();
    // Ids: a string up to 100, once each; to: seats in the game (a card to nobody is dropped).
    expect(clean([card({ id: '' }), card({ id: 'x'.repeat(101) }), card({ to: [{ seat: 'zz' }] }), card({ to: [] }), card(), card({ text: 'dup' })])).toEqual([
      card(),
    ]);
    // At most CARDS_MAX.
    expect(clean(Array.from({ length: 12 }, (_, i) => card({ id: `c${i}` })))).toHaveLength(CARDS_MAX);
    // Lines cut; empty ones left out; open unless false; tap only when false.
    const long = clean([
      { id: 'c', to: [{ seat: 'a' }], open: 'x', role: 'R'.repeat(30), hint: 'H'.repeat(300), title: 'T'.repeat(100), text: ' ' + 'W'.repeat(1200), tap: 'no' },
    ])![0];
    expect([long.role!.length, long.hint!.length, long.title!.length, long.text!.length]).toEqual([24, 200, 80, 1000]);
    expect(long.open).toBe(true);
    expect(long).not.toHaveProperty('tap');
    expect(clean([card({ role: '  ', tap: false, open: false })])![0]).toStrictEqual({
      id: 'pc:c1:1:1',
      to: [{ seat: 'b' }],
      open: false,
      hint: 'Describe it to Ann',
      text: 'SHREK',
      tap: false,
    });
    // Members: a bad id never widens a card to the whole team; a bad `except` never sends it to someone left out.
    const to = clean([
      card({
        to: [
          { seat: 'a', member: 'm1' },
          { seat: 'a', member: 'm'.repeat(65) },
          { seat: 'b', except: ['m2', 7] } as never,
          { seat: 'c', except: ['m3', 'm3'] },
        ],
      }),
    ])![0].to;
    expect(to).toEqual([
      { seat: 'a', member: 'm1' },
      { seat: 'c', except: ['m3'] },
    ]);
  });

  it('cleanState: links https only (no user name or password, 2048 at most), embeds from the list, at most 6 media', () => {
    const media = (m: unknown[]) => cleanState({ ...state(), cards: [card({ media: m as never })] })?.cards?.[0].media;
    const ok = 'https://i.example.com/shrek.gif';
    expect(
      media([
        { kind: 'image', url: ok, name: ' shrek.gif ' },
        { kind: 'image', url: 'http://i.example.com/a.png' },
        { kind: 'image', url: 'javascript:alert(1)' },
        { kind: 'image', url: 'data:image/png;base64,AAAA' },
        { kind: 'video', url: 'https://user:pw@example.com/a.mp4' },
        { kind: 'audio', url: `https://example.com/${'a'.repeat(2048)}.mp3` },
      ]),
    ).toEqual([{ kind: 'image', url: ok, name: 'shrek.gif' }]);
    expect(
      media([
        { kind: 'embed', site: 'youtube', url: 'https://youtu.be/dQw4w9WgXcQ', start: 30, end: -1 },
        { kind: 'embed', site: 'evilsite', url: 'https://evil.example.com' },
        { kind: 'embed', site: 'drive', url: 'ftp://drive.google.com/x' },
        { kind: 'svg', url: ok },
        { kind: 'video', url: 'https://example.com/a.mp4', start: 2, end: 9, extra: 'dropped' },
      ]),
    ).toEqual([
      { kind: 'embed', site: 'youtube', url: 'https://youtu.be/dQw4w9WgXcQ', start: 30 },
      { kind: 'video', url: 'https://example.com/a.mp4', start: 2, end: 9 },
    ]);
    expect(media(Array.from({ length: 9 }, () => ({ kind: 'image', url: ok })))).toHaveLength(6);
    // Still uploading, or not coming.
    expect(
      media([
        { kind: 'image', pending: true },
        { kind: 'video', missing: true },
        { kind: 'audio', pending: 'yes' },
      ]),
    ).toEqual([
      { kind: 'image', pending: true },
      { kind: 'video', missing: true },
    ]);
    expect(cardLink(' https://example.com/a b.png ')).toBe('https://example.com/a%20b.png');
    expect(cardLink('HTTPS://EXAMPLE.COM/x')).toBe('https://example.com/x');
  });

  it('cleanState: at most 12 KB of cards: media go first (marked missing), from the last card back, then cards', () => {
    const big = (i: number) =>
      card({
        id: `c${i}`,
        text: 'w'.repeat(900),
        media: Array.from({ length: 6 }, (_, j) => ({ kind: 'image' as const, url: `https://example.com/${i}-${j}-${'p'.repeat(400)}.png` })),
      });
    const cards = cleanState({ ...state(), cards: Array.from({ length: 8 }, (_, i) => big(i)) })!.cards!;
    expect(new TextEncoder().encode(JSON.stringify(cards)).length).toBeLessThanOrEqual(CARDS_BYTES);
    // The first cards keep their pictures; later ones have theirs marked missing; the text stays.
    expect(cards[0].media!.every((m) => 'url' in m)).toBe(true);
    expect(cards.at(-1)!.media!.every((m) => 'missing' in m)).toBe(true);
    expect(cards.every((c) => c.text?.length === 900)).toBe(true);
    // Text alone over 12 KB: cards go from the end.
    const wordy = cleanState({ ...state(), cards: Array.from({ length: 8 }, (_, i) => card({ id: `w${i}`, text: 'é'.repeat(1000) })) })!.cards!;
    expect(wordy.length).toBeLessThan(8);
    expect(wordy[0].id).toBe('w0');
    expect(new TextEncoder().encode(JSON.stringify(wordy)).length).toBeLessThanOrEqual(CARDS_BYTES);
  });
});

describe('card files', () => {
  const F1 = 'a'.repeat(64);
  const F2 = 'b'.repeat(64);
  const pic = (file: string): HostCard['media'] => [{ kind: 'image', file, mime: 'image/png' }];
  const card = (x: Partial<HostCard> = {}): HostCard => ({ id: 'pc:c1:1:1', to: [{ seat: 'b' }], open: true, text: 'SHREK', ...x });
  /** A file stored, its pieces under its own id here (so the room's deletes read as ids). */
  const add = (g: { room: Room; t: { now: number } }, id: string, mime: string, bytes: number, parts: number) =>
    g.room.fileStored(id, id, mime, bytes, parts, g.t.now);
  function sent() {
    const g = game();
    g.t.now += 1000;
    const sendCards = (cards: HostCard[] | null) => g.send({ t: 'state', state: state({ cards }) });
    const tokenOf = (p: { last: (t: 'joined') => { token: string } | undefined }) => p.last('joined')!.token;
    return { ...g, sendCards, tokenOf };
  }

  it('the room’s caps: 32 files and 64 MB; the same file again is already here', () => {
    const g = sent();
    expect(g.room.fileSpace(FILE_BYTES)).toEqual({ ok: true, drop: [] });
    expect(g.room.fileHave(F1)).toBe(false);
    add(g, F1, 'image/png', FILE_BYTES, 16);
    expect(g.room.fileHave(F1)).toBe(true);
    for (let i = 1; i < ROOM_BYTES / FILE_BYTES; i++) add(g, String(i).repeat(64).slice(0, 64), 'video/mp4', FILE_BYTES, 16);
    expect(g.room.fileSpace(1)).toBe('full');
    const h = sent();
    for (let i = 0; i < ROOM_FILES_MAX; i++) add(h, i.toString(16).padStart(64, '0'), 'image/png', 1000, 1);
    expect(h.room.fileSpace(1)).toBe('full');
    // Files still on their way count as here: uploads at the same time can't pass the caps together.
    const k = sent();
    expect(k.room.fileSpace(FILE_BYTES, { files: ROOM_BYTES / FILE_BYTES - 1, bytes: ROOM_BYTES - FILE_BYTES })).toEqual({ ok: true, drop: [] });
    expect(k.room.fileSpace(FILE_BYTES, { files: ROOM_BYTES / FILE_BYTES, bytes: ROOM_BYTES })).toBe('full');
    expect(k.room.fileSpace(1, { files: ROOM_FILES_MAX, bytes: ROOM_FILES_MAX })).toBe('full');
    expect(h.hostLast('files')!.ids).toHaveLength(ROOM_FILES_MAX);
    // The server's own room cap.
    const small = setup(undefined, [], { ...OLD_FILE_LIMITS, roomBytes: 5000 });
    expect(small.room.fileSpace(5000)).toEqual({ ok: true, drop: [] });
    expect(small.room.fileSpace(5001)).toBe('full');
  });

  it('out of space: files no card has used for a minute make room, oldest first, once the new one is stored; never one a card uses or just stored', () => {
    const g = sent();
    const id = (i: number) => i.toString(16).padStart(64, '0');
    const quarter = ROOM_BYTES / 4;
    for (let i = 0; i < 4; i++) {
      add(g, id(i), 'video/mp4', quarter, 16);
      g.t.now += 1000;
    }
    // The newest is on a card; the others' cards ended (or they were got ready and never sent).
    g.sendCards([card({ media: pic(id(3)) })]);
    // Stored just now: the host's next state may be about to name them.
    expect(g.room.fileSpace(1000)).toBe('full');
    expect(g.filesDropped).toEqual([]);
    g.t.now += FILE_MAKE_ROOM_MS;
    // Room for one: the oldest is to go, but nothing is deleted yet (a file refused after this, for the server's budget,
    // leaves every other where it was).
    expect(g.room.fileSpace(1000)).toEqual({ ok: true, drop: [id(0)] });
    expect(g.filesDropped).toEqual([]);
    expect(Object.keys(g.room.saved.files!)).toEqual([0, 1, 2, 3].map(id));
    // Another upload at the same time never counts on the same file (it's counted as here still): the next one is to go.
    expect(g.room.fileSpace(1000, { files: 1, bytes: 1000, drop: [id(0)] })).toEqual({ ok: true, drop: [id(1)] });
    // Stored: the oldest goes, and the host hears what's left.
    g.room.dropIdle([id(0)]);
    expect(g.filesDropped).toEqual([id(0)]);
    expect(g.hostLast('files')!.ids).toEqual([id(1), id(2), id(3)]);
    // Room for two: the next two are to go, never the one a card uses.
    expect(g.room.fileSpace(quarter * 3)).toEqual({ ok: true, drop: [id(1), id(2)] });
    // One got ready again meanwhile stays (the host may be about to name it); the other goes.
    expect(g.room.fileHave(id(2))).toBe(true);
    g.room.dropIdle([id(1), id(2)]);
    expect(g.filesDropped).toEqual([id(0), id(1)]);
    expect(Object.keys(g.room.saved.files!)).toEqual([id(2), id(3)]);
    // More than fits even then: 'full', and nothing is to go for it.
    add(g, F2, 'video/mp4', quarter, 16);
    g.t.now += FILE_MAKE_ROOM_MS;
    expect(g.room.fileSpace(quarter * 3 + 1)).toBe('full');
    expect(Object.keys(g.room.saved.files!)).toEqual([id(2), id(3), F2]);
  });

  it('a file is listed with the prefix its pieces are under, and the upload noted before its pieces ends in the same save', () => {
    const g = sent();
    g.room.uploadStarted('p:abc', 3);
    g.room.uploadStarted('p:def', 16);
    expect(g.room.saved.uploads).toEqual({ 'p:abc': 3, 'p:def': 16 });
    const saves = g.saves();
    // (Its age counts from when its upload took its part of the budget, a while before it was all here.)
    g.room.fileStored('p:abc', F1, 'video/mp4', 2.5 * 1024 * 1024, 3, g.t.now - 5000);
    expect(g.saves()).toBe(saves + 1);
    expect(g.room.saved.uploads).toEqual({ 'p:def': 16 });
    expect(g.room.saved.files![F1]).toEqual({ mime: 'video/mp4', bytes: 2.5 * 1024 * 1024, parts: 3, key: 'p:abc', at: g.t.now - 5000, unusedSince: g.t.now });
    expect(g.hostLast('files')).toEqual({ t: 'files', ids: [F1] });
    expect(g.wakes.at(-1)).toBe(g.t.now + FILE_IDLE_MS);
    // An upload that ended without a file (its pieces are deleted by FileStore): the last one gone, none noted.
    g.room.uploadEnded('p:def');
    expect(g.room.saved.uploads).toBeUndefined();
    g.room.uploadEnded('p:never');
    expect(g.room.saved.uploads).toBeUndefined();
  });

  it('a room started again finds the uploads it was writing, once: their pieces are to be deleted', () => {
    const g = sent();
    g.room.uploadStarted('p:abc', 3);
    g.room.uploadStarted('p:def', 16);
    const saved = structuredClone(g.room.saved);
    const again = setup(saved);
    const saves = again.saves();
    expect(again.room.takeUploads()).toEqual([
      { prefix: 'p:abc', parts: 3 },
      { prefix: 'p:def', parts: 16 },
    ]);
    expect(again.saves()).toBe(saves + 1);
    expect(again.room.saved.uploads).toBeUndefined();
    expect(again.room.takeUploads()).toEqual([]);
    expect(again.saves()).toBe(saves + 1);
  });

  it('a file’s pieces are deleted under its own prefix, or file:<id> for one stored by older code', () => {
    const old: RoomFile = { mime: 'image/png', bytes: 3000, parts: 1, at: 10_000, unusedSince: 10_000 };
    const g = setup({ ...emptyRoom(), files: { [F1]: old } });
    g.room.hostOpen();
    g.room.fileStored('p:new', F2, 'image/png', 3 * 1024 * 1024, 3, g.t.now);
    expect(pieceKey(F1, old, 0)).toBe(`file:${F1}:0`);
    expect(pieceKey(F2, g.room.saved.files![F2], 2)).toBe('p:new:2');
    g.send({ t: 'forget', files: [F1, F2] });
    expect(g.piecesDropped).toEqual([
      { prefix: `file:${F1}`, parts: 1 },
      { prefix: 'p:new', parts: 3 },
    ]);
    expect(g.room.saved.files).toBeUndefined();
  });

  it('a phone gets a file only for a current card sent to it that it isn’t late for', () => {
    const g = sent();
    add(g, F1, 'image/png', 1000, 1);
    // Got ready, not sent: nobody gets it.
    expect(g.room.fileFor(g.tokenOf(g.pb), F1)).toBeNull();
    g.sendCards([card({ media: pic(F1) })]);
    expect(g.room.fileFor(g.tokenOf(g.pb), F1)).toMatchObject({ mime: 'image/png', bytes: 1000, parts: 1 });
    expect(g.pb.last('view')!.view.cards!.list[0].media).toEqual([{ kind: 'image', file: F1, mime: 'image/png' }]);
    // Not another player's phone, a made-up token, the host's file id it has no card for, or nothing.
    expect(g.room.fileFor(g.tokenOf(g.pa), F1)).toBeNull();
    expect(g.room.fileFor('made-up', F1)).toBeNull();
    expect(g.room.fileFor('', F1)).toBeNull();
    expect(g.room.fileFor(g.tokenOf(g.pb), F2)).toBeNull();
    // A phone late for the card (the seat freed and taken again): not even with the seat's new token.
    const old = g.tokenOf(g.pb);
    g.send({ t: 'kick', seatId: 'b', block: false });
    expect(g.room.fileFor(old, F1)).toBeNull();
    g.t.now += 1000;
    const late = g.phone('late');
    late.send({ t: 'join', seatId: 'b' });
    expect(g.room.fileFor(g.tokenOf(late), F1)).toBeNull();
    // Sent again for it (a new id): now it may.
    g.t.now += 1000;
    g.sendCards([card({ id: 'pc:c1:1:2', media: pic(F1) })]);
    expect(g.room.fileFor(g.tokenOf(late), F1)).not.toBeNull();
    // The card taken back: nobody.
    g.sendCards(null);
    expect(g.room.fileFor(g.tokenOf(late), F1)).toBeNull();
  });

  it('teams: a member’s token, only while they’re on the card’s team since before it went out', () => {
    const g = setup();
    g.room.hostOpen();
    const st = (x: Partial<HostState> = {}) =>
      state({
        teams: true,
        seats: [
          { id: 'a', name: 'Red', color: '#ff0000' },
          { id: 'b', name: 'Blue', color: '#0000ff' },
        ],
        ...x,
      });
    g.send({ t: 'state', state: st() });
    const ann = g.phone('ann');
    ann.send({ t: 'join', seatId: 'a', name: 'Ann' });
    const bea = g.phone('bea');
    bea.send({ t: 'join', seatId: 'b', name: 'Bea' });
    g.t.now += 1000;
    add(g, F1, 'video/mp4', 2000, 1);
    g.send({ t: 'state', state: st({ cards: [card({ to: [{ seat: 'b' }], media: [{ kind: 'video', file: F1, mime: 'video/mp4' }] })] }) });
    const tok = (p: typeof ann) => p.last('joined')!.token;
    expect(g.room.fileFor(tok(bea), F1)).not.toBeNull();
    expect(g.room.fileFor(tok(ann), F1)).toBeNull();
    // Ann moved onto Blue after the card went out: still not.
    g.t.now += 1000;
    g.send({ t: 'move', member: g.hostLast('phones')!.phones.find((p) => p.conn === 'ann')!.member!, seatId: 'b' });
    expect(g.room.fileFor(tok(ann), F1)).toBeNull();
  });

  it('a card naming a file the room doesn’t hold has it on its way; a held one keeps its stored type', () => {
    const g = sent();
    g.sendCards([card({ media: pic(F1) })]);
    expect(g.pb.last('view')!.view.cards!.list[0].media).toEqual([{ kind: 'image', pending: true }]);
    add(g, F1, 'image/gif', 1000, 1);
    // (The host says the type and kind; the room's own wins.)
    g.sendCards([card({ media: [{ kind: 'video', file: F1, mime: 'text/html', name: 'shrek.gif' }] })]);
    expect(g.pb.last('view')!.view.cards!.list[0].media).toEqual([{ kind: 'image', file: F1, mime: 'image/gif', name: 'shrek.gif' }]);
    expect(cleanState({ ...state(), cards: [card({ media: [{ kind: 'image', file: 'not-a-hash', mime: 'image/png' }] })] })!.cards![0]).not.toHaveProperty(
      'media',
    );
  });

  it('a GIF sent as a video ("gifs") keeps its mark only on a stored video', () => {
    const g = sent();
    add(g, F1, 'video/webm', 1000, 1);
    add(g, F2, 'image/gif', 1000, 1);
    g.sendCards([
      card({
        media: [
          { kind: 'image', file: F1, mime: 'video/webm', gif: true },
          { kind: 'image', file: F2, mime: 'image/gif', gif: true },
        ],
      }),
    ]);
    expect(g.pb.last('view')!.view.cards!.list[0].media).toEqual([
      { kind: 'video', file: F1, mime: 'video/webm', gif: true },
      { kind: 'image', file: F2, mime: 'image/gif' },
    ]);
    // (Only `true` is the mark.)
    g.sendCards([card({ media: [{ kind: 'video', file: F1, mime: 'video/webm', gif: 'yes' as never }] })]);
    expect(g.pb.last('view')!.view.cards!.list[0].media).toEqual([{ kind: 'video', file: F1, mime: 'video/webm' }]);
  });

  it('files no card uses are deleted 10 minutes after, by the alarm and on each new state; forget', () => {
    const g = sent();
    // Got ready and never sent: 10 minutes from its upload.
    add(g, F1, 'image/png', 1000, 1);
    const up = g.t.now;
    expect(g.wakes).toEqual([up + FILE_IDLE_MS]);
    expect(g.hostLast('files')).toEqual({ t: 'files', ids: [F1] });
    g.t.now += FILE_IDLE_MS - 1;
    g.room.sweepFiles();
    expect(g.filesDropped).toEqual([]);
    g.t.now += 1;
    g.room.sweepFiles();
    expect(g.filesDropped).toEqual([F1]);
    expect(g.room.saved.files).toBeUndefined();
    expect(g.hostLast('files')).toEqual({ t: 'files', ids: [] });
    // Used by a card: kept as long as it is, then 10 minutes from the state that dropped it.
    add(g, F2, 'image/png', 1000, 1);
    g.sendCards([card({ media: pic(F2) })]);
    expect(g.room.saved.files![F2].unusedSince).toBeUndefined();
    g.t.now += 2 * FILE_IDLE_MS;
    g.room.sweepFiles();
    expect(g.room.saved.files![F2]).toBeDefined();
    g.sendCards(null);
    const closed = g.t.now;
    expect(g.room.saved.files![F2].unusedSince).toBe(closed);
    expect(g.wakes.at(-1)).toBe(closed + FILE_IDLE_MS);
    g.t.now += FILE_IDLE_MS;
    // (A new state cleans up too, alarm or not.)
    g.send({ t: 'state', state: state({ title: 'Next' }) });
    expect(g.filesDropped).toEqual([F1, F2]);
    // Getting a file ready again restarts its clean-up time.
    add(g, F1, 'image/png', 1000, 1);
    g.t.now += FILE_IDLE_MS - 1000;
    expect(g.room.fileHave(F1)).toBe(true);
    g.t.now += 2000;
    g.room.sweepFiles();
    expect(g.room.saved.files![F1]).toBeDefined();
    // forget: the host is done with them; one a current card uses stays.
    add(g, F2, 'image/png', 1000, 1);
    g.sendCards([card({ media: pic(F2) })]);
    g.send({ t: 'forget', files: [F1, F2, 'junk'] });
    expect(Object.keys(g.room.saved.files!)).toEqual([F2]);
    expect(g.hostLast('files')).toEqual({ t: 'files', ids: [F2] });
  });

  it('a file is deleted 20 hours after its upload, even one a card uses: the host hears it’s gone', () => {
    const g = sent();
    add(g, F1, 'video/mp4', 1000, 1);
    g.sendCards([card({ media: [{ kind: 'video', file: F1, mime: 'video/mp4' }] })]);
    g.t.now += FILE_MAX_AGE_MS - 60_000;
    add(g, F2, 'image/png', 1000, 1);
    g.sendCards([card({ media: [{ kind: 'video', file: F1, mime: 'video/mp4' }, ...pic(F2)!] })]);
    g.t.now += 59_999;
    g.room.sweepFiles();
    expect(Object.keys(g.room.saved.files!)).toEqual([F1, F2]);
    // By the alarm.
    g.t.now += 1;
    g.room.sweepFiles();
    expect(g.filesDropped).toEqual([F1]);
    expect(Object.keys(g.room.saved.files!)).toEqual([F2]);
    expect(g.hostLast('files')).toEqual({ t: 'files', ids: [F2] });
    expect(g.room.fileFor(g.tokenOf(g.pb), F1)).toBeNull();
    // Put up again, it's new: 20 hours from now. (On a new state too, alarm or not.)
    add(g, F1, 'video/mp4', 1000, 1);
    g.t.now += FILE_MAX_AGE_MS - 60_000;
    g.sendCards([card({ media: [{ kind: 'video', file: F1, mime: 'video/mp4' }, ...pic(F2)!] })]);
    expect(g.filesDropped).toEqual([F1, F2]);
    expect(Object.keys(g.room.saved.files!)).toEqual([F1]);
  });

  it('the host hears which files the room holds when it comes back', () => {
    const g = sent();
    add(g, F1, 'image/png', 1000, 1);
    g.room.hostClose();
    g.room.hostOpen();
    expect(g.hostLast('files')).toEqual({ t: 'files', ids: [F1] });
  });
});

describe('typed answers over several lines (cleanAnswer, foldLines)', () => {
  it('keeps line breaks, cleaning each line', () => {
    expect(cleanAnswer('Roses are red\r\nViolets are blue')).toBe('Roses are red\nViolets are blue');
    expect(cleanAnswer('a\rb\u2028c\u2029d\u0085e')).toBe('a\nb\nc\nd\ne');
    // Trailing (and leading) spaces of each line go, tabs and runs of spaces are one space, invisible characters go.
    expect(cleanAnswer('  one \t two  \n\u200bthree\u202e  ')).toBe('one two\nthree');
    // Other control characters (a vertical tab, a form feed) are spaces, not line breaks.
    expect(cleanAnswer('a\vb\fc')).toBe('a b c');
  });

  it('drops blank lines at either end and keeps one blank line at most between two', () => {
    expect(cleanAnswer('\n\n  \nfirst\n\n\n \n\nsecond\n \n')).toBe('first\n\nsecond');
    expect(cleanAnswer('\n \n\t\n')).toBe('');
  });

  it('keeps at most ANSWER_LINES lines: the rest join the last one', () => {
    const many = Array.from({ length: ANSWER_LINES + 3 }, (_, i) => `L${i + 1}`).join('\n');
    const out = cleanAnswer(many).split('\n');
    expect(out).toHaveLength(ANSWER_LINES);
    expect(out.at(-1)).toBe(`L${ANSWER_LINES} L${ANSWER_LINES + 1} L${ANSWER_LINES + 2} L${ANSWER_LINES + 3}`);
  });

  it('is at most ANSWER_MAX characters in all, a line break counting as one', () => {
    const long = cleanAnswer(`${'x'.repeat(150)}\n${'y'.repeat(150)}`);
    expect(Array.from(long)).toHaveLength(ANSWER_MAX);
    expect(long.endsWith('…')).toBe(true);
    expect(long.split('\n')).toHaveLength(2);
    // (Cut right after a line break: no line break left before the "…".)
    expect(cleanAnswer(`${'x'.repeat(10)}\n${'y'.repeat(20)}`, 12)).toBe(`${'x'.repeat(10)}…`);
  });

  it('a one-line answer is as cleanName makes it', () => {
    expect(cleanAnswer('  What is   a Shiba Inu?  ')).toBe('What is a Shiba Inu?');
    expect(cleanAnswer('Ünïcödé 👨‍👩‍👧 🏴󠁧󠁢󠁥󠁮󠁧󠁿')).toBe('Ünïcödé 👨‍👩‍👧 🏴󠁧󠁢󠁥󠁮󠁧󠁿');
    expect(cleanAnswer('a\u200bb')).toBe('ab');
  });

  it('foldLines: one line for lists and labels, a few for a stage card', () => {
    expect(foldLines('Roses\nViolets\n\nSugar')).toBe('Roses / Violets / Sugar');
    expect(foldLines('one line')).toBe('one line');
    expect(foldLines('a\nb\nc\nd\ne', 3)).toBe('a\nb\nc / d / e');
    expect(foldLines('a\nb', 3)).toBe('a\nb');
  });
});

describe('each phone’s own tokens and stats (sheets)', () => {
  it('each phone gets its own seat’s sheet only; a seat not in the game, or a row of no known kind, none', () => {
    const g = game();
    const sheets = {
      a: [{ kind: 'token', name: 'Ring', value: '1', symbol: '💍', qty: 1, hostNotes: 'secret plan' }],
      b: [{ kind: 'stat', name: 'Class', value: 'Bard' }],
      zz: [{ kind: 'stat', name: 'Ghost', value: 'x' }],
    };
    g.send({ t: 'state', state: state({ sheets }) });
    expect(g.pa.last('view')!.view.sheet).toEqual([{ kind: 'token', name: 'Ring', value: '1', symbol: '💍', qty: 1 }]);
    expect(g.pb.last('view')!.view.sheet).toEqual([{ kind: 'stat', name: 'Class', value: 'Bard' }]);
    expect(JSON.stringify(g.pb.last('view')!.view)).not.toContain('Ring');
    expect(cleanState({ ...state(), sheets })?.sheets).not.toHaveProperty('zz');
    expect(cleanState({ ...state(), sheets: { a: [{ kind: 'secret', name: 'x', value: 'y' }] } })?.sheets).toEqual({ a: [] });
    // Gone from the host's state: gone from the phone.
    g.send({ t: 'state', state: state() });
    expect(g.pa.last('view')!.view.sheet).toBeUndefined();
  });

  it('while the host sends sheets, every seated phone gets one, an empty one too (none holding nothing looks different), even when no seat has a row', () => {
    const g = game();
    g.send({ t: 'state', state: state({ sheets: { a: [{ kind: 'token', name: 'Traitor', value: '', qty: 1, holder: true }] } }) });
    expect(g.pa.last('view')!.view.sheet).toEqual([{ kind: 'token', name: 'Traitor', value: '', qty: 1, holder: true }]);
    expect(g.pb.last('view')!.view.sheet).toEqual([]);
    expect(JSON.stringify(g.pb.last('view')!.view)).not.toContain('Traitor');
    // The only holder spends it (or their phone drops): every seat's sheet is empty, and every seated phone keeps one, so
    // Your sheet doesn't vanish and tell the room who held it.
    g.send({ t: 'state', state: state({ sheets: { a: [], b: [] } }) });
    expect(g.pa.last('view')!.view.sheet).toEqual([]);
    expect(g.pb.last('view')!.view.sheet).toEqual([]);
    g.send({ t: 'state', state: state({ sheets: { b: [] } }) });
    expect(g.pa.last('view')!.view.sheet).toEqual([]);
    expect(g.pb.last('view')!.view.sheet).toEqual([]);
    // No sheets from the host (a game of points alone): no sheet on any phone, as before.
    g.send({ t: 'state', state: state() });
    expect(g.pa.last('view')!.view.sheet).toBeUndefined();
    expect(g.pb.last('view')!.view.sheet).toBeUndefined();
  });

  it('a 🔒 holder-only row keeps its mark through the room (the phone keeps it off its face line); a mark that isn’t true is dropped', () => {
    const g = game();
    const sheets = {
      a: [
        { kind: 'token', name: 'Werewolf', value: '', symbol: '🐺', qty: 1, holder: true },
        { kind: 'token', name: 'Tickets', value: '3', qty: 3, holder: 'yes' },
      ],
    };
    g.send({ t: 'state', state: state({ sheets }) });
    expect(g.pa.last('view')!.view.sheet).toEqual([
      { kind: 'token', name: 'Werewolf', value: '', symbol: '🐺', qty: 1, holder: true },
      { kind: 'token', name: 'Tickets', value: '3', qty: 3 },
    ]);
    expect(JSON.stringify(g.pb.last('view')!.view)).not.toContain('Werewolf');
  });

  it('a seat freed and taken by another phone: that phone sees the seat’s sheet at once, the one put off it no more', () => {
    const sheets = { a: [{ kind: 'token', name: 'Key', value: '', symbol: '🗝', qty: 1 }] };
    const g = game({ sheets });
    g.send({ t: 'kick', seatId: 'a', block: false });
    g.pa.clear();
    const p = g.phone('pa2');
    p.send({ t: 'join', seatId: 'a' });
    expect(p.last('view')!.view.sheet).toEqual(sheets.a);
    g.send({
      t: 'state',
      state: state({
        sheets: {
          a: [
            { kind: 'token', name: 'Key', value: '', symbol: '🗝', qty: 1 },
            { kind: 'stat', name: 'Class', value: 'Bard' },
          ],
        },
      }),
    });
    expect(p.last('view')!.view.sheet).toHaveLength(2);
    expect(g.pa.msgs().filter((m) => m.t === 'view')).toEqual([]);
  });
});

describe('verdicts on a buzz-in clue', () => {
  it('each phone gets its own seat’s only; taken away when the host’s state no longer has it (an Undo)', () => {
    const g = game();
    g.arm(1, { verdicts: { a: { right: false, delta: -200 } } });
    expect(g.pa.last('view')!.view.verdict).toEqual({ right: false, delta: -200 });
    expect(g.pb.last('view')!.view.verdict).toBeUndefined();
    g.arm(1);
    expect(g.pa.last('view')!.view.verdict).toBeUndefined();
  });

  it('keeps only well-formed ones for seats in the game', () => {
    const st = cleanState({
      ...state(),
      verdicts: { a: { right: true, delta: 400, extra: 1 }, zz: { right: true, delta: 1 }, b: { right: 'yes', delta: 1 }, c: { right: false, delta: 1.5 } },
    });
    expect(st?.verdicts).toEqual({ a: { right: true, delta: 400 } });
    expect(cleanState({ ...state(), verdicts: { zz: { right: true, delta: 1 } } })?.verdicts).toBeUndefined();
  });

  it('a 🏅 place with no right, and what changed on the plate as short words; nothing else', () => {
    const st = cleanState({
      ...state(),
      verdicts: {
        a: { delta: 3, place: 2, extra: ['🎟 +1', 7, '', 'x'.repeat(200), 'Mario +1', 'more'] },
        b: { delta: 1, place: 0 },
        c: { delta: 1, place: 1.5 },
      },
    });
    const a = st?.verdicts?.a;
    expect(a?.place).toBe(2);
    expect(a?.right).toBeUndefined();
    expect(a?.extra?.length).toBe(3);
    expect(a?.extra?.[0]).toBe('🎟 +1');
    expect([...a!.extra![1]].length).toBeLessThanOrEqual(60);
    expect(st?.verdicts?.b).toBeUndefined();
    expect(st?.verdicts?.c).toBeUndefined();
    // On to the phone (its own seat's only), off a clue too.
    const g = game();
    g.send({ t: 'state', state: state({ verdicts: { a: { delta: 3, place: 2, extra: ['🎟 +1'] } } }) });
    expect(g.pa.last('view')!.view.verdict).toEqual({ delta: 3, place: 2, extra: ['🎟 +1'] });
    expect(g.pb.last('view')!.view.verdict).toBeUndefined();
    // Which ranking it was: a short key, kept.
    expect(cleanState({ ...state(), verdicts: { a: { delta: 3, place: 2, key: 'b1' } } })?.verdicts?.a?.key).toBe('b1');
    expect(cleanState({ ...state(), verdicts: { a: { delta: 3, place: 2, key: 'k'.repeat(101) } } })?.verdicts?.a?.key).toBeUndefined();
    // A ✍ clue's (or the Final's) verdict keeps what changed on the plate too; one with no right or wrong is none.
    const answers = (verdict: unknown) => ({ id: 'q1', open: false, seats: [{ id: 'a', verdict }] });
    expect(cleanState({ ...state(), answers: answers({ right: true, delta: 200, extra: ['🎟 +1'] }) } as never)?.answers?.seats[0].verdict).toEqual({
      right: true,
      delta: 200,
      extra: ['🎟 +1'],
    });
    expect(cleanState({ ...state(), answers: answers({ delta: 3, place: 1 }) } as never)?.answers?.seats[0].verdict).toBeUndefined();
  });
});

describe('results (one per seat, every kind of ruling)', () => {
  it('cleanState keeps a result by its kind and key, the game’s seats only, with what changed on the plate as short words', () => {
    const st = cleanState({
      ...state(),
      results: {
        a: { kind: 'dd', key: 'b7', right: true, delta: 1000, extra: ['🎟 +1', 7, '', 'x'.repeat(200), 'Mario +1', 'more'] },
        b: { kind: 'party', key: 'b8', right: true, delta: 5 },
        c: { kind: 'place', key: 'k'.repeat(101), delta: 3, place: 2 },
        zz: { kind: 'buzz', key: 'b9', right: true, delta: 1 },
      },
    });
    expect(Object.keys(st?.results ?? {})).toEqual(['a']);
    expect(st?.results?.a).toMatchObject({ kind: 'dd', key: 'b7', right: true, delta: 1000 });
    expect(st?.results?.a.extra?.length).toBe(3);
    expect([...st!.results!.a.extra![1]].length).toBeLessThanOrEqual(60);
    // Every kind there is, 'question' and 'tiebreak' too; one with no key, or not a verdict, is none.
    for (const kind of ['buzz', 'typed', 'dd', 'final', 'partner', 'question', 'tiebreak'])
      expect(cleanState({ ...state(), results: { a: { kind, key: 'k', right: false, delta: -200 } } })?.results?.a?.kind).toBe(kind);
    expect(cleanState({ ...state(), results: { a: { kind: 'place', key: 'k', delta: 3, place: 1 } } })?.results?.a?.place).toBe(1);
    expect(cleanState({ ...state(), results: { a: { kind: 'buzz', right: true, delta: 1 } } })?.results?.a).toBeUndefined();
    expect(cleanState({ ...state(), results: { a: { kind: 'buzz', key: 'k', right: true, delta: 1.5 } } })?.results?.a).toBeUndefined();
    // (None to say is still a host that sends results: kept, so the phones don't go by the old fields.)
    expect(cleanState({ ...state(), results: {} })?.results).toEqual({});
    expect(cleanState(state())?.results).toBeUndefined();
  });

  it('each phone gets its own seat’s result only; taken away when the host’s state no longer has it', () => {
    const g = game();
    g.send({ t: 'state', state: state({ results: { a: { kind: 'dd', key: 'b7', right: true, delta: 1000 } } }) });
    expect(g.pa.last('view')!.view.result).toEqual({ kind: 'dd', key: 'b7', right: true, delta: 1000 });
    expect(g.pb.last('view')!.view.result).toBeUndefined();
    g.send({ t: 'state', state: state({ results: {} }) });
    expect(g.pa.last('view')!.view.result).toBeUndefined();
  });

  it('with results, the old fields still go to every phone page', () => {
    const g = game();
    const answers = { id: 'q1', open: false, seats: [{ id: 'a', closed: true, verdict: { right: true, delta: 200 } }] };
    g.send({
      t: 'state',
      state: state({ answers, verdicts: { b: { right: false, delta: -200 } }, results: { a: { kind: 'typed', key: 'b1', right: true, delta: 200 } } }),
    });
    expect(g.pa.last('view')!.view).toMatchObject({ result: { kind: 'typed', key: 'b1' }, answer: { verdict: { right: true, delta: 200 }, closed: true } });
    // (A host that sends results: Bob's old verdict is still passed on, his result is the host's: none.)
    expect(g.pb.last('view')!.view.verdict).toEqual({ right: false, delta: -200 });
    expect(g.pb.last('view')!.view.result).toBeUndefined();
  });

  it('a page from 2 on gets only the result, a page from before the old fields too (after hibernation as well)', () => {
    const g = setup();
    g.room.hostOpen();
    const answers = {
      id: 'q1',
      open: false,
      seats: [
        { id: 'a', closed: true, verdict: { right: true, delta: 200 } },
        { id: 'b', closed: true, verdict: { right: false, delta: -200 } },
      ],
    };
    const results = { a: { kind: 'typed', key: 'q1', right: true, delta: 200 }, b: { kind: 'typed', key: 'q1', right: false, delta: -200 } } as const;
    const judged = state({ answers, verdicts: { a: { right: true, delta: 200 }, b: { right: false, delta: -200 } }, results });
    g.send({ t: 'state', state: judged });
    const pa = g.phone('pa');
    pa.send({ t: 'join', seatId: 'a', page: 2 });
    const pb = g.phone('pb');
    pb.send({ t: 'join', seatId: 'b' });
    // Page 2: the result, a closed answer, none of the old verdict fields.
    const two = pa.last('view')!.view;
    expect(two.result).toEqual({ kind: 'typed', key: 'q1', right: true, delta: 200 });
    expect(two.verdict).toBeUndefined();
    expect(two.answer).toMatchObject({ id: 'q1', closed: true });
    expect(two.answer?.verdict).toBeUndefined();
    // Page 1 (sent none): the result and the old fields both.
    const one = pb.last('view')!.view;
    expect(one.result).toEqual({ kind: 'typed', key: 'q1', right: false, delta: -200 });
    expect(one.verdict).toEqual({ right: false, delta: -200 });
    expect(one.answer?.verdict).toEqual({ right: false, delta: -200 });
    // Woken from hibernation: each socket keeps its page, so the page-2 phone still gets no old fields.
    const h = setup(
      structuredClone(g.room.saved),
      [...g.phoneSaves.values()].map((p) => unstrip(structuredClone(p))),
    );
    h.room.hostOpen();
    h.send({ t: 'state', state: judged });
    const after = h.phoneOf('pa').last('view')!.view;
    expect(after.result).toMatchObject({ kind: 'typed', right: true });
    expect(after.verdict).toBeUndefined();
    expect(after.answer?.verdict).toBeUndefined();
    expect(h.phoneOf('pb').last('view')!.view.verdict).toEqual({ right: false, delta: -200 });
  });

  it('a host from before (no results): the result comes from its old verdict fields, keyed as the phone’s nudge was', () => {
    const g = game();
    g.arm(1, { clue: { text: 'Q?', caption: 'Cats · $200' }, verdicts: { a: { right: false, delta: -200 } } });
    expect(g.pa.last('view')!.view.result).toEqual({ kind: 'buzz', key: 'Cats · $200 Q?', right: false, delta: -200 });
    g.send({ t: 'state', state: state({ verdicts: { a: { delta: 3, place: 2, key: 'r1' } } }) });
    expect(g.pa.last('view')!.view.result).toEqual({ kind: 'place', key: 'r1', delta: 3, place: 2 });
    const answers = { id: 'q1', open: false, seats: [{ id: 'a', closed: true, verdict: { right: true, delta: 200 } }] };
    g.send({ t: 'state', state: state({ answers }) });
    expect(g.pa.last('view')!.view.result).toEqual({ kind: 'typed', key: 'q1', right: true, delta: 200 });
    expect(g.pb.last('view')!.view.result).toBeUndefined();
    // (A Daily Double from a host from before: none, its status line says how it went.)
    g.send({ t: 'state', state: state({ status: { text: 'Ann got the Daily Double', seats: ['a'], seatsText: 'You got it!' } }) });
    expect(g.pa.last('view')!.view.result).toBeUndefined();
  });

  it('the seats not in the question: their phones are told; not a seat in the game, none', () => {
    const g = game();
    g.send({ t: 'state', state: state({ notIn: ['c', 'zz', 'c'] }) });
    expect(g.pc.last('view')!.view.you?.notIn).toBe(true);
    expect(g.pa.last('view')!.view.you?.notIn).toBeUndefined();
    expect(cleanState({ ...state(), notIn: ['c', 'zz', 'c', 5] })?.notIn).toEqual(['c']);
    expect(cleanState({ ...state(), notIn: ['zz'] })?.notIn).toBeUndefined();
  });
});

describe('the countdown', () => {
  it('passes the host’s countdown to the phones while answers are asked for, checked', () => {
    const answers = { id: 'q1', open: true, seats: [{ id: 'a' }] };
    const g = game();
    g.send({ t: 'state', state: state({ answers, timer: { endsAt: 70_000 } }) });
    expect(g.pa.last('view')!.view.timer).toEqual({ endsAt: 70_000 });
    g.send({ t: 'state', state: state({ answers, timer: { left: 12_000 } }) });
    expect(g.pa.last('view')!.view.timer).toEqual({ left: 12_000 });
    // Hidden: gone.
    g.send({ t: 'state', state: state({ answers }) });
    expect(g.pa.last('view')!.view.timer).toBeUndefined();
    expect(cleanState({ ...state(), timer: { left: -5 } })?.timer).toEqual({ left: 0 });
    expect(cleanState({ ...state(), timer: { left: 9e9 } })?.timer).toEqual({ left: 3_600_000 });
    expect(cleanState({ ...state(), timer: { endsAt: 'soon' } })?.timer).toBeUndefined();
  });
});

describe('passes', () => {
  const ask = { id: 'c1@1' };
  const clue = (over: Partial<HostState> = {}) => state({ phase: 'armed', armId: 1, clue: { text: 'Q?' }, pass: ask, ...over });

  it('a seat passes and takes it back; the host hears the whole list each time, and the phone sees it', () => {
    const g = game();
    g.send({ t: 'state', state: clue() });
    expect(g.pa.last('view')!.view.pass).toEqual({ id: 'c1@1', can: true });
    g.pa.send({ t: 'pass', id: 'c1@1', on: true });
    expect(g.hostLast('passes')).toEqual({ t: 'passes', id: 'c1@1', seats: [{ seatId: 'a' }] });
    expect(g.pa.last('view')!.view.pass).toEqual({ id: 'c1@1', passed: true, can: true });
    // (The others' phones aren't told on a page from before.)
    expect(g.pb.last('view')!.view.pass).toEqual({ id: 'c1@1', can: true });
    // The same press again (a double tap): nothing new.
    const n = g.hostAll('passes').length;
    g.pa.send({ t: 'pass', id: 'c1@1', on: true });
    expect(g.hostAll('passes')).toHaveLength(n);
    g.pb.send({ t: 'pass', id: 'c1@1', on: true });
    expect(g.hostLast('passes')!.seats).toEqual([{ seatId: 'a' }, { seatId: 'b' }]);
    g.pa.send({ t: 'pass', id: 'c1@1', on: false });
    expect(g.hostLast('passes')!.seats).toEqual([{ seatId: 'b' }]);
    expect(g.pa.last('view')!.view.pass).toEqual({ id: 'c1@1', can: true });
  });

  it('a passed seat can’t buzz until it takes the pass back, and doesn’t hold up the grace window', () => {
    const g = game();
    g.send({ t: 'state', state: clue() });
    g.pa.send({ t: 'pass', id: 'c1@1', on: true });
    g.pa.send({ t: 'buzz', armId: 1 });
    expect(g.pa.last('result')).toMatchObject({ outcome: 'locked' });
    expect(g.room.saved.race?.queue ?? []).toEqual([]);
    g.pa.send({ t: 'pass', id: 'c1@1', on: false });
    g.pa.send({ t: 'buzz', armId: 1 });
    expect(g.pa.last('result')).toMatchObject({ outcome: 'pending' });
  });

  it('can’t pass once buzzed, answering or out; can always take a pass back while the clue is open', () => {
    const g = game();
    g.send({ t: 'state', state: clue() });
    g.pc.send({ t: 'pass', id: 'c1@1', on: true });
    g.pa.send({ t: 'buzz', armId: 1 });
    g.tick(MAX_GRACE_MS + 10);
    // a answers: can't pass, nor can anyone in the queue; b can (and gets in line otherwise).
    expect(g.room.saved.state?.answering).toBe('a');
    expect(g.pa.last('view')!.view.pass).toEqual({ id: 'c1@1' });
    g.pa.send({ t: 'pass', id: 'c1@1', on: true });
    expect(g.hostLast('passes')!.seats).toEqual([{ seatId: 'c' }]);
    expect(g.pb.last('view')!.view).toMatchObject({ canQueue: true, pass: { id: 'c1@1', can: true } });
    // A passed seat can't get in line either.
    expect(g.pc.last('view')!.view.canQueue).toBeUndefined();
    expect(g.pc.last('view')!.view.pass).toEqual({ id: 'c1@1', passed: true, can: true });
    // a missed it: out of the clue, no pass.
    g.send({ t: 'state', state: clue({ armId: 2, lockedOut: ['a'] }) });
    expect(g.pa.last('view')!.view.pass).toEqual({ id: 'c1@1' });
    g.pa.send({ t: 'pass', id: 'c1@1', on: true });
    expect(g.hostLast('passes')!.seats).toEqual([{ seatId: 'c' }]);
    // A wrong id (an older round) does nothing.
    g.pb.send({ t: 'pass', id: 'c1@0', on: true });
    expect(g.hostLast('passes')!.seats).toEqual([{ seatId: 'c' }]);
  });

  it('closes once the clue is answered right or its answer shows; a new round, or none, forgets them', () => {
    const g = game();
    g.send({ t: 'state', state: clue() });
    g.pa.send({ t: 'pass', id: 'c1@1', on: true });
    g.send({ t: 'state', state: clue({ phase: 'closed', done: { by: 'b' } }) });
    expect(g.pa.last('view')!.view.pass).toEqual({ id: 'c1@1', passed: true });
    g.pa.send({ t: 'pass', id: 'c1@1', on: false });
    expect(g.hostLast('passes')!.seats).toEqual([{ seatId: 'a' }]);
    g.send({ t: 'state', state: clue({ phase: 'closed', answerShown: true }) });
    expect(g.pb.last('view')!.view.pass).toEqual({ id: 'c1@1' });
    // Before the buzzers open (closed, not done) it's open.
    g.send({ t: 'state', state: clue({ phase: 'closed' }) });
    expect(g.pb.last('view')!.view.pass).toEqual({ id: 'c1@1', can: true });
    // ↺ Reset: a new round, nobody passed (the host hears so).
    g.send({ t: 'state', state: clue({ armId: 3, pass: { id: 'c1@2' } }) });
    expect(g.hostLast('passes')).toEqual({ t: 'passes', id: 'c1@2', seats: [] });
    expect(g.pa.last('view')!.view.pass).toEqual({ id: 'c1@2', can: true });
    g.pa.send({ t: 'pass', id: 'c1@2', on: true });
    // The board: none.
    g.send({ t: 'state', state: state() });
    expect(g.room.saved.passes).toBeUndefined();
    expect(g.pa.last('view')!.view.pass).toBeUndefined();
  });

  it('an Undo of ↺ Reset (the round before again) brings back who passed in it', () => {
    const g = game();
    g.send({ t: 'state', state: clue() });
    g.pa.send({ t: 'pass', id: 'c1@1', on: true });
    g.pb.send({ t: 'pass', id: 'c1@1', on: true });
    // ↺ Reset: a new round, and c passes in it.
    g.send({ t: 'state', state: clue({ armId: 2, pass: { id: 'c1@2' } }) });
    expect(g.hostLast('passes')).toEqual({ t: 'passes', id: 'c1@2', seats: [] });
    g.pc.send({ t: 'pass', id: 'c1@2', on: true });
    // Undone: the round before, with a and b passed (and a still can't buzz).
    g.send({ t: 'state', state: clue({ armId: 3, pass: { id: 'c1@1' } }) });
    expect(g.hostLast('passes')).toEqual({ t: 'passes', id: 'c1@1', seats: [{ seatId: 'a' }, { seatId: 'b' }] });
    expect(g.pa.last('view')!.view.pass).toEqual({ id: 'c1@1', passed: true, can: true });
    g.pa.send({ t: 'buzz', armId: 3 });
    expect(g.pa.last('result')).toMatchObject({ outcome: 'locked' });
    // Redone: the Reset's round again, with c.
    g.send({ t: 'state', state: clue({ armId: 4, pass: { id: 'c1@2' } }) });
    expect(g.hostLast('passes')).toEqual({ t: 'passes', id: 'c1@2', seats: [{ seatId: 'c' }] });
    // Only a few are kept; the board forgets them all.
    expect(g.room.saved.passesBefore?.map((x) => x.id)).toEqual(['c1@1']);
    g.send({ t: 'state', state: state() });
    expect(g.room.saved.passesBefore).toBeUndefined();
  });

  it('the host picking a passed seat by hand drops its pass; the host back hears the list again', () => {
    const g = game();
    g.send({ t: 'state', state: clue() });
    g.pa.send({ t: 'pass', id: 'c1@1', on: true });
    g.pb.send({ t: 'pass', id: 'c1@1', on: true });
    g.send({ t: 'state', state: clue({ phase: 'answering', answering: 'a' }) });
    expect(g.hostLast('passes')!.seats).toEqual([{ seatId: 'b' }]);
    g.room.hostClose();
    g.host.length = 0;
    g.room.hostOpen();
    expect(g.hostLast('passes')).toEqual({ t: 'passes', id: 'c1@1', seats: [{ seatId: 'b' }] });
  });

  it('no pass on a clue without one (an older host, a clue everyone must play)', () => {
    const g = game();
    g.send({ t: 'state', state: clue({ pass: undefined }) });
    expect(g.pa.last('view')!.view.pass).toBeUndefined();
    g.pa.send({ t: 'pass', id: 'c1@1', on: true });
    expect(g.hostAll('passes')).toEqual([]);
    expect(cleanState({ ...clue(), pass: { id: '' } })?.pass).toBeUndefined();
    expect(cleanState({ ...clue(), pass: { id: 'x'.repeat(101) } })?.pass).toBeUndefined();
    expect(cleanState({ ...clue(), pass: { id: 'c1@1', extra: 1 } })?.pass).toEqual({ id: 'c1@1' });
  });

  it('cleanState keeps final only as true', () => {
    expect(cleanState({ ...clue(), pass: { id: 'c1@1', final: true } })?.pass).toEqual({ id: 'c1@1', final: true });
    expect(cleanState({ ...clue(), pass: { id: 'c1@1', final: 1 } })?.pass).toEqual({ id: 'c1@1' });
    expect(cleanState({ ...clue(), pass: { id: 'c1@1', final: 'yes' } })?.pass).toEqual({ id: 'c1@1' });
  });

  /** As game(), the phones on a page that `pages` says (none: a page from before). */
  const paged = (pages: (number | undefined)[], over: Partial<HostState> = {}) => {
    const g = setup();
    g.room.hostOpen();
    g.send({ t: 'state', state: state(over) });
    const [pa, pb, pc] = ['pa', 'pb', 'pc'].map((c, i) => {
      const p = g.phone(c);
      p.send({ t: 'join', seatId: seats[i].id, ...(pages[i] ? { page: pages[i] } : {}) });
      return p;
    });
    return { ...g, pa, pb, pc };
  };
  const final = { id: 'c1@1', final: true as const };

  it('a final pass: the phone can’t take it back, and the host hears nothing new', () => {
    const g = game();
    g.send({ t: 'state', state: clue({ pass: final }) });
    expect(g.pa.last('view')!.view.pass).toEqual({ id: 'c1@1', can: true });
    g.pa.send({ t: 'pass', id: 'c1@1', on: true });
    expect(g.hostLast('passes')!.seats).toEqual([{ seatId: 'a' }]);
    expect(g.pa.last('view')!.view.pass).toEqual({ id: 'c1@1', passed: true });
    const n = g.hostAll('passes').length;
    g.pa.send({ t: 'pass', id: 'c1@1', on: false });
    expect(g.hostAll('passes')).toHaveLength(n);
    expect(g.room.saved.passes?.seats.a).toBeDefined();
    g.pa.send({ t: 'buzz', armId: 1 });
    expect(g.pa.last('result')).toMatchObject({ outcome: 'locked' });
  });

  it('final leaving the state mid-round gives the take-back again, the pass kept; coming in takes it away', () => {
    const g = game();
    g.send({ t: 'state', state: clue({ pass: final }) });
    g.pa.send({ t: 'pass', id: 'c1@1', on: true });
    g.send({ t: 'state', state: clue() });
    expect(g.pa.last('view')!.view.pass).toEqual({ id: 'c1@1', passed: true, can: true });
    expect(g.hostLast('passes')!.seats).toEqual([{ seatId: 'a' }]);
    g.send({ t: 'state', state: clue({ pass: final }) });
    expect(g.pa.last('view')!.view.pass).toEqual({ id: 'c1@1', passed: true });
  });

  it('a page-3 phone is told the passes are final and who passed; an older page none of it, and still can’t take one back', () => {
    const g = paged([3, 3, 2]);
    g.send({ t: 'state', state: clue({ pass: final }) });
    expect(g.pa.last('view')!.view.pass).toEqual({ id: 'c1@1', can: true, final: true });
    expect(g.pc.last('view')!.view.pass).toEqual({ id: 'c1@1', can: true });
    g.pc.send({ t: 'pass', id: 'c1@1', on: true });
    expect(g.pa.last('view')!.view.pass).toEqual({ id: 'c1@1', can: true, final: true, who: ['Cat'], n: 1, of: 3 });
    // (Page 2: no list, no final, and the take-back refused all the same.)
    expect(g.pc.last('view')!.view.pass).toEqual({ id: 'c1@1', passed: true });
    g.pc.send({ t: 'pass', id: 'c1@1', on: false });
    expect(g.hostLast('passes')!.seats).toEqual([{ seatId: 'c' }]);
    g.pa.send({ t: 'pass', id: 'c1@1', on: true });
    // Its own seat counted in n, not listed in who; the others in the seats' order.
    expect(g.pa.last('view')!.view.pass).toEqual({ id: 'c1@1', passed: true, final: true, who: ['Cat'], n: 2, of: 3 });
    expect(g.pb.last('view')!.view.pass).toEqual({ id: 'c1@1', can: true, final: true, who: ['Ann', 'Cat'], n: 2, of: 3 });
    // A page from before (none sent): none of the four.
    const h = paged([undefined, 3, 3]);
    h.send({ t: 'state', state: clue({ pass: final }) });
    h.pb.send({ t: 'pass', id: 'c1@1', on: true });
    expect(h.pa.last('view')!.view.pass).toEqual({ id: 'c1@1', can: true });
  });

  it('a host that sends no final (an older app): take-back works, and page-3 phones still hear who passed', () => {
    const g = paged([3, 3, 3]);
    g.send({ t: 'state', state: clue() });
    g.pa.send({ t: 'pass', id: 'c1@1', on: true });
    expect(g.pa.last('view')!.view.pass).toEqual({ id: 'c1@1', passed: true, can: true, who: [], n: 1, of: 3 });
    expect(g.pb.last('view')!.view.pass).toEqual({ id: 'c1@1', can: true, who: ['Ann'], n: 1, of: 3 });
    g.pa.send({ t: 'pass', id: 'c1@1', on: false });
    expect(g.pb.last('view')!.view.pass).toEqual({ id: 'c1@1', can: true });
  });

  it('of counts the seats in the question: not those the host left out (notIn), a guesser who missed still counted', () => {
    // (A partner clue whose guessers buzz in: Ann describes, Bob and Cat guess, Bob already wrong.)
    const g = paged([3, 3, 3]);
    g.send({ t: 'state', state: clue({ pass: final, notIn: ['a'], lockedOut: ['b'] }) });
    g.pc.send({ t: 'pass', id: 'c1@1', on: true });
    expect(g.pb.last('view')!.view.pass).toMatchObject({ who: ['Cat'], n: 1, of: 2 });
  });

  it('who lists 24 names at most, n still counts them all', () => {
    // (More seats passed than a room has phones: a room saved so.)
    const many = Array.from({ length: 30 }, (_, i) => ({ id: `s${i}`, name: `P${i}`, color: '#ff0000' }));
    const passed = Object.fromEntries(many.slice(1).map((x) => [x.id, {}]));
    const g = setup({ ...emptyRoom(), state: clue({ seats: many, pass: final }), passes: { id: 'c1@1', seats: passed } });
    g.room.hostOpen();
    const p = g.phone('p0');
    p.send({ t: 'join', seatId: 's0', page: 3 });
    const v = p.last('view')!.view.pass!;
    expect(v.n).toBe(29);
    expect(v.of).toBe(30);
    expect(v.who).toHaveLength(PASS_WHO_MAX);
    expect(v.who?.slice(0, 2)).toEqual(['P1', 'P2']);
  });

  it('unpass: the host takes a pass back, final or not; the phone can buzz again', () => {
    const g = paged([3, 3, 3]);
    g.send({ t: 'state', state: clue({ pass: final }) });
    g.pa.send({ t: 'pass', id: 'c1@1', on: true });
    g.pb.send({ t: 'pass', id: 'c1@1', on: true });
    g.send({ t: 'unpass', id: 'c1@1', seatId: 'a' });
    expect(g.hostLast('passes')!.seats).toEqual([{ seatId: 'b' }]);
    expect(g.pa.last('view')!.view.pass).toEqual({ id: 'c1@1', can: true, final: true, who: ['Bob'], n: 1, of: 3 });
    expect(g.pc.last('view')!.view.pass).toMatchObject({ who: ['Bob'], n: 1 });
    g.pa.send({ t: 'buzz', armId: 1 });
    expect(g.pa.last('result')).toMatchObject({ outcome: 'pending' });
    // Not final: the same.
    g.send({ t: 'state', state: clue() });
    g.send({ t: 'unpass', id: 'c1@1', seatId: 'b' });
    expect(g.hostLast('passes')!.seats).toEqual([]);
    // A wrong round, a seat that hasn't passed, a malformed message: nothing.
    g.pc.send({ t: 'pass', id: 'c1@1', on: true });
    const n = g.hostAll('passes').length;
    g.send({ t: 'unpass', id: 'c1@0', seatId: 'c' });
    g.send({ t: 'unpass', id: 'c1@1', seatId: 'a' });
    g.send({ t: 'unpass', id: 'c1@1', seatId: 7 });
    g.send({ t: 'unpass', seatId: 'c' });
    expect(g.hostAll('passes')).toHaveLength(n);
    expect(g.hostLast('passes')!.seats).toEqual([{ seatId: 'c' }]);
  });

  it('everyone passed: every phone is told (those out of the clue too), until a pass is taken back or the buzzers are reset', () => {
    const g = game();
    g.send({ t: 'state', state: clue({ lockedOut: ['c'] }) });
    g.pa.send({ t: 'pass', id: 'c1@1', on: true });
    expect(g.pa.last('view')!.view.pass!.all).toBeUndefined();
    g.pb.send({ t: 'pass', id: 'c1@1', on: true });
    expect(g.pa.last('view')!.view.pass).toEqual({ id: 'c1@1', passed: true, all: true, can: true });
    expect(g.pc.last('view')!.view.pass).toEqual({ id: 'c1@1', all: true });
    // Taken back: not everyone now.
    g.pb.send({ t: 'pass', id: 'c1@1', on: false });
    expect(g.pa.last('view')!.view.pass!.all).toBeUndefined();
    g.pb.send({ t: 'pass', id: 'c1@1', on: true });
    expect(g.pa.last('view')!.view.pass!.all).toBe(true);
    // ↺ Reset (a new round of passes): forgotten.
    g.send({ t: 'state', state: clue({ armId: 2, pass: { id: 'c1@2' } }) });
    expect(g.pa.last('view')!.view.pass).toEqual({ id: 'c1@2', can: true });
    // Nobody passed, all out: not "everyone passed".
    g.send({ t: 'state', state: clue({ armId: 3, lockedOut: ['a', 'b', 'c'], pass: { id: 'c1@3' } }) });
    expect(g.pa.last('view')!.view.pass!.all).toBeUndefined();
  });

  it('teams: a pass counts for the team, says who passed, and any of them can take it back', () => {
    const g = setup();
    g.room.hostOpen();
    const st = (x: Partial<HostState> = {}) =>
      state({
        teams: true,
        seats: [
          { id: 'a', name: 'Red', color: '#ff0000' },
          { id: 'b', name: 'Blue', color: '#0000ff' },
        ],
        ...x,
      });
    g.send({ t: 'state', state: st() });
    const join = (conn: string, seatId: string, name: string) => {
      const p = g.phone(conn);
      p.send({ t: 'join', seatId, name, device: `dev-${conn}` });
      return p;
    };
    const ann = join('ann', 'a', 'Ann');
    const al = join('al', 'a', 'Al');
    g.send({ t: 'state', state: st({ phase: 'armed', armId: 1, clue: { text: 'Q?' }, pass: ask }) });
    ann.send({ t: 'pass', id: 'c1@1', on: true });
    expect(g.hostLast('passes')).toEqual({ t: 'passes', id: 'c1@1', seats: [{ seatId: 'a', by: 'Ann' }] });
    expect(ann.last('view')!.view.pass).toEqual({ id: 'c1@1', passed: true, by: 'Ann', byYou: true, can: true });
    expect(al.last('view')!.view.pass).toEqual({ id: 'c1@1', passed: true, by: 'Ann', byYou: false, can: true });
    // Al can't buzz for the team now.
    al.send({ t: 'buzz', armId: 1 });
    expect(al.last('result')).toMatchObject({ outcome: 'locked' });
    al.send({ t: 'pass', id: 'c1@1', on: false });
    expect(g.hostLast('passes')!.seats).toEqual([]);
  });

  it('teams: who reads the team and who passed for it; nobody on it takes a final pass back', () => {
    const g = setup();
    g.room.hostOpen();
    const st = (x: Partial<HostState> = {}) =>
      state({
        teams: true,
        seats: [
          { id: 'a', name: 'Red', color: '#ff0000' },
          { id: 'b', name: 'Blue', color: '#0000ff' },
        ],
        ...x,
      });
    g.send({ t: 'state', state: st() });
    const join = (conn: string, seatId: string, name: string) => {
      const p = g.phone(conn);
      p.send({ t: 'join', seatId, name, device: `dev-${conn}`, page: 3 });
      return p;
    };
    const zoe = join('zoe', 'a', 'Zoe');
    const al = join('al', 'a', 'Al');
    const bo = join('bo', 'b', 'Bo');
    g.send({ t: 'state', state: st({ phase: 'armed', armId: 1, clue: { text: 'Q?' }, pass: final }) });
    zoe.send({ t: 'pass', id: 'c1@1', on: true });
    expect(bo.last('view')!.view.pass).toEqual({ id: 'c1@1', can: true, final: true, who: ['Red (Zoe)'], n: 1, of: 2 });
    expect(al.last('view')!.view.pass).toEqual({ id: 'c1@1', passed: true, by: 'Zoe', byYou: false, final: true, who: [], n: 1, of: 2 });
    al.send({ t: 'pass', id: 'c1@1', on: false });
    expect(g.hostLast('passes')!.seats).toEqual([{ seatId: 'a', by: 'Zoe' }]);
  });
});

describe('held (⬛ Cover: the host covered the screen)', () => {
  it('the cover card’s words reach every phone, between clues too; a state without them takes them off', () => {
    const g = game();
    g.send({ t: 'state', state: state({ cover: '  Back in 5  ' }) });
    for (const p of [g.pa, g.pb, g.pc]) expect(p.last('view')!.view.cover).toBe('Back in 5');
    // (Nothing waits between clues: no `held`, so a buzz or an answer is refused as ever, not as paused.)
    expect(g.pa.last('view')!.view.paused).toBeUndefined();
    g.send({ t: 'state', state: state() });
    expect(g.pa.last('view')!.view.cover).toBeUndefined();
    expect(cleanState({ ...state(), cover: 7 })?.cover).toBeUndefined();
    expect(cleanState({ ...state(), cover: '   ' })?.cover).toBeUndefined();
    expect([...(cleanState({ ...state(), cover: 'x'.repeat(500) })?.cover ?? '')].length).toBeLessThanOrEqual(COVER_TEXT_MAX);
  });

  const answers = { id: 'clue1', open: true, seats: [{ id: 'a' }, { id: 'b' }] };
  const wager = { id: 'final:r9', kind: 'final' as const, open: true, seats: [{ id: 'a', max: 100 }] };

  it('phones see it paused; a buzz then is neither early nor in the race, and nothing locks the seat', () => {
    const g = game({ earlyLockMs: 1000 });
    g.send({ t: 'state', state: state({ phase: 'closed', armId: 1, clue: { text: 'Q?' }, earlyLockMs: 0, held: true }) });
    expect(g.pa.last('view')!.view.paused).toBe(true);
    g.pa.send({ t: 'buzz', armId: 1 });
    expect(g.pa.last('result')).toEqual({ t: 'result', armId: 1, outcome: 'late' });
    expect(g.room.saved.earlyLocks).toEqual({});
    // Uncovered: the buzzers open again with a new armId, and the phone that pressed under the cover may buzz.
    g.arm(2);
    expect(g.pa.last('view')!.view.paused).toBeUndefined();
    g.pa.send({ t: 'buzz', armId: 2 });
    g.tick(MAX_GRACE_MS);
    expect(g.pa.last('result')?.outcome).toBe('first');
  });

  it('while answering, the others can’t get in line under it', () => {
    const g = game();
    g.arm(1);
    g.pa.send({ t: 'buzz', armId: 1 });
    g.tick(MAX_GRACE_MS);
    g.send({ t: 'state', state: state({ phase: 'answering', armId: 1, answering: 'a', clue: { text: 'Q?' }, held: true }) });
    expect(g.pb.last('view')!.view.canQueue).toBeUndefined();
    g.pb.send({ t: 'buzz', armId: 1 });
    expect(g.pb.last('result')?.outcome).toBe('late');
    expect(g.room.saved.race?.queue.map((b) => b.seatId)).toEqual(['a']);
  });

  it('answers, wagers and passes wait: refused while held, the round still open (nothing locks)', () => {
    const g = game();
    g.send({ t: 'state', state: state({ phase: 'closed', armId: 1, clue: { text: 'Q?' }, answers, held: true }) });
    g.pa.send({ t: 'answer', id: 'clue1', text: 'Doge' });
    expect(g.pa.last('answered')).toMatchObject({ ok: false, reason: 'closed' });
    expect(g.hostLast('answer')).toBeUndefined();
    expect(g.room.saved.answers?.lockedAt).toBeUndefined();
    g.send({ t: 'state', state: state({ phase: 'closed', armId: 1, clue: { text: 'Q?' }, answers }) });
    g.pa.send({ t: 'answer', id: 'clue1', text: 'Doge' });
    expect(g.hostLast('answer')).toMatchObject({ seatId: 'a', text: 'Doge' });

    g.send({ t: 'state', state: state({ wager, held: true }) });
    g.pa.send({ t: 'wager', id: 'final:r9', amount: 50 });
    expect(g.pa.last('wagered')).toMatchObject({ ok: false, reason: 'closed' });
    expect(g.hostLast('wager')).toBeUndefined();

    g.send({ t: 'state', state: state({ phase: 'closed', armId: 3, clue: { text: 'Q?' }, pass: { id: 'c1@1' }, held: true }) });
    expect(g.pa.last('view')!.view.pass?.can).toBeUndefined();
    g.pa.send({ t: 'pass', id: 'c1@1', on: true });
    expect(g.hostLast('passes')?.seats ?? []).toEqual([]);
  });

  it('cleanState keeps it only as true', () => {
    expect(cleanState({ ...state(), held: true })?.held).toBe(true);
    expect(cleanState({ ...state(), held: 'yes' })?.held).toBeUndefined();
  });
});

describe('practice (🔔 Test the buzzers: a race before the game)', () => {
  it('the phones are told it’s a practice, the race run as any other', () => {
    const g = game();
    g.send({ t: 'state', state: state({ phase: 'armed', armId: 1, earlyLockMs: 0, practice: true }) });
    expect(g.pa.last('view')!.view.practice).toBe(true);
    g.pa.send({ t: 'buzz', armId: 1 });
    g.tick(MAX_GRACE_MS);
    expect(g.pa.last('result')?.outcome).toBe('first');
    expect(g.pb.last('view')!.view).toMatchObject({ phase: 'answering', practice: true });
    // Back to the lobby (■ Done): not any more.
    g.send({ t: 'state', state: state() });
    expect(g.pa.last('view')!.view.practice).toBeUndefined();
  });

  it('cleanState keeps it only as true', () => {
    expect(cleanState({ ...state(), practice: true })?.practice).toBe(true);
    expect(cleanState({ ...state(), practice: 1 })?.practice).toBeUndefined();
  });
});
