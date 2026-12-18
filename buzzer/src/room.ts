/**
 * One buzzer room's rules, with no Cloudflare APIs: the Durable Object (index.ts) feeds it socket events and gives it
 * a clock, timers, a token maker and ways to send and save. Tests drive it directly (room.test.ts).
 *
 * The host owns the game (seats, phase, clue, lock-outs, scores) and sends its whole HostState on every change. The
 * room owns the race: while armed, the fastest counted buzz wins, and the room moves to 'answering' itself. Every
 * buzz of the arm is kept in a queue, fastest first, so the host can go to the next in line.
 *
 * Fair timing: each phone sends how long after its own BUZZ! light it pressed (reactMs), so a phone on a slow network
 * isn't behind. The room trusts that only as far as it can check it: the time from arming to the buzz arriving, minus
 * reactMs, is the network's share, and it can't be more than that phone's round trip (which the room times itself:
 * probe → echo, see rtt()) plus NET_TOLERANCE_MS. A reactMs that leaves more than that is raised until it fits (see
 * rankKey). A phone can make its round trip look longer by holding its echoes, so it counts as MAX_RTT_MS at most: a
 * phone lying about reactMs gains at most MAX_RTT_MS + NET_TOLERANCE_MS over its real network. The first buzz opens a
 * grace window to collect buzzes still on their way, as long as a phone that reacted as fast would need to get here
 * (GRACE_MS to MAX_GRACE_MS, see graceEnd); then the lowest key wins. Keys within TIE_MS of the fastest are a tie: the
 * room picks nobody and the host decides (picks one, or rolls and sends rollOrder).
 *
 * Re-arming: the host always bumps armId to open the buzzers again (after a wrong answer, a new clue…). A state that
 * says 'armed' with the armId of a race the room already decided is the host not having seen the buzz yet: the
 * room keeps its winner ('answering'), or, if the host has that seat out since, the next in line answers.
 *
 * Seats: a seat with a token is taken, whether or not its phone is connected right now, so a player whose phone
 * sleeps or reloads gets it back with the token (join with token). Another socket coming back with the right token
 * takes the seat; the old socket is detached (it gets the seat list again, not 'kicked'). Only the host frees a seat
 * someone holds: kick (or removing the seat from the game).
 *
 * An early buzz (while 'closed') locks the seat, not the socket, so a reload doesn't clear it.
 *
 * Kicks: the kicked phone (its socket, its browser's device id and its address) can't take that seat again for
 * KICK_BLOCK_MS (it can take another free one); the other phones already in the room at its address (the same house's
 * Wi-Fi) are spared. Freeing a seat (kick with block: false, for a player back on another
 * phone, maybe on the same Wi-Fi) keeps nobody off it. Freeing one nobody holds lifts a kick's block on it (↩ Let
 * back); freeing one a phone holds keeps it. The seat list tells phones which taken seats are away (no
 * connected phone has them). 🔒 Seats locked (HostState.locked): only phones with a seat's token get a seat.
 *
 * Full rooms: phones without a seat that have done nothing for IDLE_MS (viewers who opened the link, extra tabs) don't
 * hold a place: when MAX_PHONES are connected, the oldest of them is turned away ('denied full', closed; it tries again
 * later) to make room. With none to turn away a newcomer still gets in, up to MAX_SOCKETS, but only to come back to its
 * seat with a token; anything else turns it away. The host is told ('full').
 *
 * Teams (HostState.teams): each seat is a team. A phone joins one with its own name and becomes a member (its own
 * token, so it comes back after a reload, on whichever team the host has put it). The race still counts one buzz per
 * seat: a team's first buzz holds its place (and says who it was); a teammate's later buzz only hears where the team
 * stands. A lock-out (a wrong answer) locks the team; an early buzz only the member who jumped. The host can move a
 * member to another team or kick one (kick with member), or the whole team (kick without). Turning teams on or off
 * frees every seat and member: phones pick again.
 *
 * Wagers (HostState.wager): while the host takes them, each seat in the wager round sends its own from its phone (teams:
 * anyone on the team; the newest counts). The room checks it (a whole number up to WAGER_MAX, only while the round is
 * open, over the seat's max only when the host doesn't hold to it, WAGER_RATE sends at most), keeps it per seat, and
 * passes the amount to the host and to that seat's own phones only: never to another phone, never in the seat list.
 * One sent while the host is away reaches it when it is back (unless it already took it: WagerSeat.got). A phone that
 * took its seat (teams: joined its team or was moved onto it, Member.teamAt) after the round began sees no amount it
 * didn't send itself: not the host's, not a teammate's (whoever has the code could otherwise tap a free seat or join a
 * rival team to read theirs). It is told one is in, and can still send its own. The same for the words sent on a ✍ clue
 * (HostState.answers): a phone seated (teams: on the team) after the answers began sees only what it sent itself.
 *
 * Floods: a phone socket over PHONE_RATE messages a second for FLOOD_STRIKES seconds in a row, over FLOOD_BURST in one
 * second, or over PHONE_BYTES in one second, is closed (4008) before its messages are read, and for FLOOD_BLOCK_MS a
 * phone from its address may only come back to a seat it holds (a join with its token, not the flooder's): phones on one
 * Wi-Fi share an address, and a seated player reconnecting there isn't the flood. Anything else from it is closed.
 *
 * Cards (HostState.cards): private cards the host sent by hand. Each phone's view gets only the cards sent to its seat
 * (teams: to its member, or its team but not to it in `except`), and only those it isn't late for: the room notes when
 * it first saw each card id, and a phone gets it only if it has held its place since before then (its seat's token
 * handed out: seatedAt; teams: its member joined the team or was moved onto it: Member.teamAt). A freed seat taken
 * again is new, so is a member moved to another team; a phone back with its own token keeps its time. Late ones are only
 * counted, and the host hears which phones here are late for which card (cardsLate), so it can offer ↻ Send again. A
 * card sent to more than one seat says on the phone that others have it too (shared), never who. The seat list never
 * carries a card. An id gone from the state is forgotten at once (the tile closed).
 *
 * Card files ('files'): the bytes are stored by the Durable Object in 1 MB pieces under their own keys (filestore.ts);
 * the room keeps an index (RoomSaved.files, each file's pieces under its `key`), checks the caps, notes the uploads
 * writing now (RoomSaved.uploads, so a room restarted mid-upload deletes their pieces), and gives a file only to a phone
 * holding a token for a current card it may see (fileFor). A file no current card uses is deleted FILE_IDLE_MS after
 * (one got ready and never sent, after its upload), and any file FILE_MAX_AGE_MS after its upload (the host hears it's
 * gone and puts it up again if a card still needs it), by the alarm and on each new state.
 */
import {
  BUZZ_PROTOCOL,
  cardLink,
  CARD_HINT_MAX,
  CARD_ID_MAX,
  CARD_MEDIA_MAX,
  CARD_MEMBER_MAX,
  CARD_ROLE_MAX,
  CARD_TEXT_MAX,
  CARD_TITLE_MAX,
  CARD_TO_MAX,
  CARDS_BYTES,
  CARDS_MAX,
  EMBED_SITES,
  isFileId,
  MAX_PHONES,
  PHONE_PAGE_MAX,
  PASS_WHO_MAX,
  MEMBER_NAME_MAX,
  ROOM_FILES_MAX,
  WAGER_MAX,
  ANSWER_MAX,
  AUTO_GRACE_MS,
  CHOICE_ID_MAX,
  CHOICE_MAX,
  CHOICES_MAX,
  phoneView,
  ROOM_FEATURES,
  TIE_MS,
  clip,
  clipUnits,
  cleanAnswer,
  cleanName,
  cleanVerdict,
  cleanResult,
  cleanSheets,
  CLUE_TEXT_MAX,
  COVER_TEXT_MAX,
  KICK_BLOCK_MS,
  type AnswerAsk,
  type AutoSent,
  type AnswerVerdict,
  type BuzzPhase,
  type CardMedia,
  type CardTo,
  type DenyReason,
  type FileLimits,
  type HostCard,
  type HostState,
  type MemberRef,
  type PhoneCard,
  type PassedSeat,
  type PhoneInfo,
  type PhonePass,
  type PhoneView,
  type CardLate,
  type QueuedBuzz,
  type RoomToHost,
  type RoomToPhone,
  type Seat,
  type SeatResult,
  type SentAnswer,
  type SentWager,
  type WagerRefusal,
  type WagerSeat,
} from '../../src/lib/buzzproto';
import { FILE_IDLE_MS, FILE_MAKE_ROOM_MS, FILE_MAX_AGE_MS } from './limits';

/** Sockets at most, counting newcomers let in over MAX_PHONES to come back with a seat's token. */
export const MAX_SOCKETS = 40;
/** A phone without a seat that hasn't joined, asked, buzzed or left for this long can be turned away when full. */
export const IDLE_MS = 10_000;
// (A kicked phone can't take that seat again for KICK_BLOCK_MS: the protocol's.)
export { KICK_BLOCK_MS };
/** Messages bigger than this (bytes) are dropped unread (the host is told when its state is too big). */
export const HOST_MSG_MAX = 32 * 1024;
export const TOO_BIG = 'The game is too big for the buzzer room to pass on (too many players or very long names)';
/** A seat's name as phones see it, and the room's title (characters). */
export const SEAT_NAME_MAX = 40;
export const TITLE_MAX = 200;
/** A status line for the phones (characters). */
export const STATUS_MAX = 120;
export const PHONE_MSG_MAX = 1024;
/** A new player's name (phones type it). */
export const NAME_MAX = 24;
/** Team members the room keeps at most (phones gone for good still count, until a newcomer needs the room). */
export const MAX_MEMBERS = 64;
/** Messages per socket per second; more are dropped (and a phone that keeps it up is closed: see Floods). */
export const PHONE_RATE = 20;
export const HOST_RATE = 50;
/** Seconds in a row over PHONE_RATE that close a phone's socket… */
export const FLOOD_STRIKES = 3;
/** …or this many messages in one second (no phone page sends anything like it). */
export const FLOOD_BURST = 3 * PHONE_RATE;
/** Bytes a phone may send in one second (a buzz is ~40); more closes its socket at once. */
export const PHONE_BYTES = 16 * 1024;
/** A phone closed for flooding: its address can't connect again for this long. */
export const FLOOD_BLOCK_MS = 30_000;
/** join / new attempts per phone per minute. */
export const JOIN_RATE = 10;
/** Wagers a phone may send per WAGER_WINDOW_MS (changing its mind a few times is fine; a script isn't). */
export const WAGER_RATE = 10;
export const WAGER_WINDOW_MS = 10_000;
/** Colours a phone may ask for per COLOR_WINDOW_MS (trying a few is fine; a script cycling them isn't). */
export const COLOR_RATE = 10;
export const COLOR_WINDOW_MS = 10_000;
/** Answers a phone may send per ANSWER_WINDOW_MS (fixing a typo a few times is fine; a script isn't). */
export const ANSWER_RATE = 10;
export const ANSWER_WINDOW_MS = 10_000;
/** Passes (and passes taken back) a phone may send per PASS_WINDOW_MS (changing its mind is fine; a script isn't). */
export const PASS_RATE = 10;
export const PASS_WINDOW_MS = 10_000;
/** A clue's earlier rounds of passes the room keeps (State.passesBefore). */
export const PASSES_KEPT = 4;
/** cardSeen reports a phone may send per CARD_SEEN_WINDOW_MS (like answers). */
export const CARD_SEEN_RATE = 10;
export const CARD_SEEN_WINDOW_MS = 10_000;
/** After the first buzz of an arm, the room waits at least this long for buzzes still on their way before deciding… */
export const GRACE_MS = 250;
/** …and at most this long, however slow the network of a phone that could still beat it (see graceEnd). */
export const MAX_GRACE_MS = 800;
/** The room sends a phone a probe at most this often (see probe). */
export const PROBE_GAP_MS = 250;
/** Round-trip samples kept per phone; a low one is used (see rtt). */
export const RTT_SAMPLES = 5;
/** The round trip assumed when checking reactMs from a phone the room hasn't timed yet. */
export const DEFAULT_RTT_MS = 250;
/** A round trip longer than this counts as this (a phone holding its echoes can't buy itself more slack). */
export const MAX_RTT_MS = 350;
/** Slack on top of the round trip for the phone drawing the screen and network jitter. */
export const NET_TOLERANCE_MS = 70;
/** No ranking key is lower than this: nobody reacts faster, so anything below is a tie. */
export const MIN_REACT_MS = 50;

/** A counted buzz. key: its ranking key (ms, see rankKey); n: arrival order in the arm. */
export interface Buzz {
  seatId: string;
  key: number;
  n: number;
  /** It came after the grace window (it can't pass the settled head, even with a lower key). */
  late?: boolean;
  /** Teams: the member whose buzz it was, and their name then. */
  member?: string;
  by?: string;
}

/** The current arm's race. */
export interface Race {
  armId: number;
  armedAt: number;
  /** Every counted buzz: in arrival order during the grace window, then ranked (fastest first). */
  queue: Buzz[];
  /** When the grace window ends (set while it is open). */
  graceUntil?: number;
  /** The window is over (or the host decided): later buzzes join the queue, after the head. */
  decided: boolean;
  /** The first `head` places are settled (the winner, or the tied seats) and later buzzes can't pass them. */
  head: number;
  /** The seat answering by the room's decision or the host's pick. */
  winner: string | null;
  /** Seats tied for first, until the host decides. */
  tie?: string[];
  /** The order a tie was rolled in. */
  rolled?: string[];
  /** The seats of a tie the host settled (by a pick or a roll). */
  settled?: string[];
}

/** What the room keeps in storage (saved whole after every change). */
export interface RoomSaved {
  state: HostState | null;
  /** Seat id → its token. A seat with a token is taken. */
  tokens: Record<string, string>;
  /** Seat id → the conn that last held it (listed to the host as away while that phone is gone). */
  holders: Record<string, string>;
  race: Race | null;
  /** Seat id → when its early-buzz lock ends. */
  earlyLocks: Record<string, number>;
  /** Seat id → the phones kicked from it (sockets, device ids, addresses) and until when they can't take it again. */
  blocks?: Record<string, { until: number; conns: string[]; devices: string[]; ips?: string[]; spared?: string[] }>;
  /** Teams: member id → their team (seat id), name, token and the conn that last held it. */
  members?: Record<string, Member>;
  /** Teams: member id → when their early-buzz lock ends (an early buzz locks the member, not the team). */
  memberLocks?: Record<string, number>;
  /**
   * Teams: members the host moved during this clue off a team that buzzed on it, is answering it or is out of it (or
   * who left one like that and joined another, see clueLeft): out of the rest of the clue on their new team too, until
   * ↺ Reset or the next clue.
   */
  clueOut?: string[];
  /**
   * Teams: phones (their device id, else the connection) whose member left a team in the clue going on (see inClue),
   * and that team ('' when they were out of the clue already): who they join as next on another team is out of it
   * too. Cleared with clueOut.
   */
  clueLeft?: Record<string, string>;
  /** The wagers phones sent for the host's wager round `id` (HostState.wager), per seat; at: when the round began. */
  wagers?: { id: string; seats: Record<string, SentWager>; at?: number };
  /**
   * The answers phones sent for the host's answer round `id` (HostState.answers), per seat; at: when the round began.
   * lockedAt (added later): when the room saw this round lock (open, then not), for words a phone sends by itself as it
   * hears of the lock (AUTO_GRACE_MS); gone if it opens again.
   */
  answers?: { id: string; seats: Record<string, SentAnswer>; at?: number; lockedAt?: number };
  /**
   * Added later ('pass'): the seats that passed in the host's round of passes `id` (HostState.pass); teams: the member
   * who passed for it (id, not a credential) and their name.
   */
  passes?: { id: string; seats: Record<string, { member?: string; by?: string }> };
  /**
   * The clue's earlier rounds of passes (↺ Reset began a new one), newest last, a few at most: the host's Undo of the
   * Reset goes back to one's id, and who passed in it counts again.
   */
  passesBefore?: { id: string; seats: Record<string, { member?: string; by?: string }> }[];
  /** Seat id → when its token was handed out (a phone coming back with it keeps the time; see Wagers above). */
  seatedAt?: Record<string, number>;
  /**
   * Seat id (teams: member id) → the device id and address of the phone that last held it, so a kick blocks it even while
   * that phone is away (asleep, its tab closed).
   */
  seen?: Record<string, { device?: string; ip?: string }>;
  /**
   * The cards in the host's state (HostState.cards): when the room first saw each id (the late rule counts from then)
   * and who has seen it (cardSeen). Ids gone from the state are forgotten at once.
   */
  cards?: { at: Record<string, number>; seen: Record<string, CardSeen[]> };
  /** Card files ('files'), by id: an index only (the bytes are under their own keys, see pieceKey and filestore.ts). */
  files?: Record<string, RoomFile>;
  /**
   * Added later: the uploads writing pieces now, by their keys' prefix, and the most pieces each may write. Noted before
   * the first piece and gone once the file is listed (or the upload ends), so a room restarted mid-upload (a deploy, a
   * crash) deletes what an upload left (takeUploads).
   */
  uploads?: Record<string, number>;
}

/** A card file the room holds. unusedSince: no current card uses it (since its upload, for one no card used yet). */
export interface RoomFile {
  mime: string;
  bytes: number;
  /** How many 1 MB pieces its bytes are stored in. */
  parts: number;
  /** Added later: the prefix its pieces are under (p:<random>). Without it, file:<id> (stored by older code). */
  key?: string;
  /** When it was uploaded (its upload took its part of the budget: FileStore). */
  at: number;
  unusedSince?: number;
}

/** The prefix card file `id`'s pieces are under: its own, or file:<id> for one stored by older code. */
const piecesOf = (id: string, f: Pick<RoomFile, 'key'>): string => f.key ?? `file:${id}`;
/** The key of piece i of card file `id`. */
export const pieceKey = (id: string, f: Pick<RoomFile, 'key'>, i: number): string => `${piecesOf(id, f)}:${i}`;

/** A phone of seatId (teams: member, called by) showed a card. */
export interface CardSeen {
  seatId: string;
  member?: string;
  by?: string;
}

/** Someone on a team (teams). */
export interface Member {
  seatId: string;
  name: string;
  token: string;
  conn?: string;
  /** When they joined (the member gone longest makes room when there are MAX_MEMBERS). */
  at: number;
  /**
   * When they joined the team they're on now: set when they join, reset when the host moves them, kept when their phone
   * comes back with their token (cards' late rule). A member saved before it existed uses `at`.
   */
  teamAt?: number;
}

/** What each phone socket keeps (stored on the socket, so it survives hibernation). */
export interface PhoneSaved {
  conn: string;
  seatId: string | null;
  /** Teams: the member this phone is (seatId is their team). */
  member?: string;
  pendingName?: string;
  /** The last few round trips the room timed (ms, newest last). */
  rtts?: number[];
  /** The id its browser sent with a join or a request to join (kept for kicks). */
  device?: string;
  /**
   * Added later: the phone page's version it sent with a join or a request to join (PHONE_PAGE, a whole number from 1
   * to PHONE_PAGE_MAX; none: a page from before, read as 1), so the room gives it only what it reads.
   */
  page?: number;
  /** Its address (CF-Connecting-IP; kept for kicks and floods). */
  ip?: string;
  /** It connected from an address that flooded a moment ago: it may only take back a seat it holds (see floods). */
  flooded?: boolean;
}

export interface RoomDeps {
  now(): number;
  /** A fresh unguessable token (≥ 128 random bits, base64url). */
  token(): string;
  toHost(msg: RoomToHost): void;
  toPhone(conn: string, msg: RoomToPhone): void;
  saveRoom(saved: RoomSaved): void;
  savePhone(phone: PhoneSaved): void;
  /** Close a phone's socket (it was turned away and told 'denied full' already). */
  dropPhone(conn: string): void;
  /** Run fn in ms (the grace window); returns a handle for cancel. */
  schedule(ms: number, fn: () => void): unknown;
  cancel(handle: unknown): void;
  /** Delete these card files' bytes: pieces 0 to parts − 1 under each prefix (see pieceKey). */
  dropFiles(files: { prefix: string; parts: number }[]): void;
  /** A card file's clean-up is due at `at`: the room must be woken by then (index.ts moves its alarm earlier if need be). */
  cleanupAt(at: number): void;
  /** The server's card file limits (the room's caps; the host's welcome says them). */
  limits: FileLimits;
}

interface Phone extends PhoneSaved {
  /** The last view / seats message sent, so unchanged ones aren't sent again. */
  lastView?: string;
  lastSeats?: string;
  rate: Window;
  joins: Window;
  /** Probes sent and not yet echoed (only those count as a round trip). */
  probes: { id: number; at: number }[];
  /** When the last probe went. */
  probedAt?: number;
  /** Seconds in a row it went over PHONE_RATE (see Floods). */
  strikes: number;
  /** When it last joined, asked, buzzed or left (or connected). */
  active: number;
  /** Let in over MAX_PHONES: only a seat's token keeps it (see Full rooms). */
  hold?: boolean;
  /** Wagers sent lately (WAGER_RATE). */
  wagerRate?: Window;
  /** Colours asked for lately (COLOR_RATE). */
  colorRate?: Window;
  /** Answers sent lately (ANSWER_RATE). */
  answerRate?: Window;
  /** cardSeen reports sent lately (CARD_SEEN_RATE). */
  seenRate?: Window;
  /** Passes sent lately (PASS_RATE). */
  passRate?: Window;
}

interface Window {
  start: number;
  count: number;
  bytes?: number;
}

export const emptyRoom = (): RoomSaved => ({ state: null, tokens: {}, holders: {}, race: null, earlyLocks: {} });

/** How much of a buzz's time from arming may be the network's: the round trip (rttMs null: not timed yet) + tolerance. */
export const slackFor = (rttMs: number | null): number => (rttMs ?? DEFAULT_RTT_MS) + NET_TOLERANCE_MS;

/**
 * A buzz's ranking key (lower wins): the phone's own reaction time, raised (if need be) so that it leaves no more than
 * slackFor(rttMs) of the time since arming to the network. A missing or impossible one (negative, more than the time
 * since arming) falls back to the time since arming minus the round trip. Never below MIN_REACT_MS.
 */
export function rankKey(elapsedMs: number, reactMs: number | undefined, rttMs: number | null): number {
  const ok = reactMs !== undefined && Number.isFinite(reactMs) && reactMs >= 0 && reactMs <= elapsedMs;
  const key = ok ? Math.max(reactMs, elapsedMs - slackFor(rttMs)) : Math.max(0, elapsedMs - (rttMs ?? 0));
  return Math.max(MIN_REACT_MS, Math.round(key));
}

/**
 * The round trip to count from a phone's last few samples: the second lowest (the lowest with fewer than 3). A low one
 * is the phone's real network time; not the very lowest, so one lucky sample doesn't leave an honest phone on jittery
 * Wi-Fi without slack.
 */
export function lowRtt(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  return s[s.length >= 3 ? 1 : 0];
}

const newRace = (armId: number, armedAt: number): Race => ({ armId, armedAt, queue: [], decided: false, head: 0, winner: null });
const byKey = (a: Buzz, b: Buzz) => a.key - b.key || a.n - b.n;

export class Room {
  private s: RoomSaved;
  private phones = new Map<string, Phone>();
  private hostHere: boolean;
  private hostRate: Window = { start: 0, count: 0 };
  private lastPhones = '';
  /** The cardsLate list the host last heard ('' for none). */
  private lastLate = '';
  /** The passes the host last heard ('' for none yet). */
  private lastPasses = '';
  /** The grace window's timer. */
  private grace: unknown = null;
  /** The last queue / results sent this arm, so unchanged ones aren't sent again. */
  private lastQueue = '';
  private lastResults = new Map<string, string>();
  /** When the host was last told the room is full. */
  private lastFull = -Infinity;
  /** The last probe id (see rtt). */
  private probeN = 0;
  /** Addresses closed for flooding → until when they can't connect (kept in memory only: it's brief). */
  /** Addresses that flooded a moment ago: until when, and the seat tokens the flooding phone held (not taken back). */
  private floodBlocks = new Map<string, { until: number; tokens: string[] }>();

  constructor(
    private code: string,
    private deps: RoomDeps,
    saved: RoomSaved = emptyRoom(),
    phones: PhoneSaved[] = [],
    hostHere = false,
  ) {
    this.s = saved;
    // A race saved by an older version of the room (no queue) is dropped.
    if (this.s.race && !Array.isArray(this.s.race.queue)) this.s.race = null;
    this.hostHere = hostHere;
    const now = this.deps.now();
    for (const p of phones) this.phones.set(p.conn, { ...p, rate: { start: 0, count: 0 }, joins: { start: 0, count: 0 }, probes: [], strikes: 0, active: now });
    // Woken (or restarted) in the middle of a grace window: finish it on time, or at once if that's past.
    const race = this.s.race;
    if (race && race.graceUntil !== undefined && !race.decided)
      this.grace = this.deps.schedule(Math.max(0, race.graceUntil - this.deps.now()), () => this.resolve());
  }

  /** For tests and the Durable Object. */
  get saved(): RoomSaved {
    return this.s;
  }
  get phoneCount(): number {
    return this.phones.size;
  }

  // ---- host ----

  /**
   * files: the server takes card files now (listed in the welcome as 'files', with the server's limits; index.ts knows
   * its settings and budget).
   */
  hostOpen(files = false): void {
    this.hostHere = true;
    this.lastPhones = '';
    this.lastQueue = '';
    this.lastLate = '';
    this.lastPasses = '';
    const features = ROOM_FEATURES.filter((f) => f !== 'files' || files);
    this.deps.toHost({
      t: 'welcome',
      code: this.code,
      protocol: BUZZ_PROTOCOL,
      serverNow: this.deps.now(),
      features,
      ...(files ? { limits: { ...this.deps.limits } } : {}),
    });
    this.tellFiles();
    this.settle();
    this.sync();
    this.announce();
    // A buzz won while the host was away never reached it: it hears it again (a host that had it already ignores it).
    const race = this.s.race;
    const st = this.s.state;
    if (race?.decided && race.winner && st?.phase === 'answering' && st.answering === race.winner && st.armId === race.armId) {
      const by = race.queue.find((b) => b.seatId === race.winner)?.by;
      this.deps.toHost({ t: 'buzz', armId: race.armId, seatId: race.winner, rank: 1, afterMs: 0, ...(by ? { by } : {}) });
    }
    // Wagers sent while the host was away (those it hasn't taken yet).
    const sent = this.s.wagers;
    if (sent && st?.wager?.id === sent.id)
      for (const [seatId, w] of Object.entries(sent.seats))
        if (w.n > (st.wager.seats.find((x) => x.id === seatId)?.got ?? 0)) this.tellWager(sent.id, seatId, w);
    // And answers.
    const typed = this.s.answers;
    if (typed && st?.answers?.id === typed.id)
      for (const [seatId, a] of Object.entries(typed.seats))
        if (a.n > (st.answers.seats.find((x) => x.id === seatId)?.got ?? 0)) this.tellAnswer(typed.id, seatId, a);
    // And who passed.
    this.tellPasses();
    // And who has seen the current cards (still sent to them).
    for (const c of st?.cards ?? []) for (const who of this.s.cards?.seen[c.id] ?? []) if (this.sentTo(c, who.seatId, who.member)) this.tellSeen(c.id, who);
  }

  private tellSeen(id: string, who: CardSeen): void {
    if (this.hostHere) this.deps.toHost({ t: 'cardSeen', id, ...who });
  }

  /** The host hears which card files the room holds (so it uploads again one its cards need that was cleaned up). */
  private tellFiles(): void {
    if (this.hostHere) this.deps.toHost({ t: 'files', ids: Object.keys(this.s.files ?? {}) });
  }

  private tellAnswer(id: string, seatId: string, a: SentAnswer): void {
    if (this.hostHere)
      this.deps.toHost({
        t: 'answer',
        id,
        seatId,
        text: a.text,
        n: a.n,
        ...(a.by ? { by: a.by } : {}),
        ...(a.pick ? { pick: a.pick } : {}),
        ...(a.auto ? { auto: a.auto } : {}),
      });
  }

  private tellWager(id: string, seatId: string, w: SentWager): void {
    if (this.hostHere) this.deps.toHost({ t: 'wager', id, seatId, amount: w.amount, n: w.n, ...(w.by ? { by: w.by } : {}) });
  }

  hostClose(): void {
    this.hostHere = false;
    this.sync();
  }

  /** Returns 'close' when the host closed the room (phones have been told; the caller drops sockets and storage). */
  hostMessage(raw: unknown): 'close' | void {
    this.settle();
    if (!this.allow(this.hostRate, HOST_RATE, 1000)) return;
    if (typeof raw === 'string' && (raw.length > HOST_MSG_MAX || bytes(raw) > HOST_MSG_MAX)) return this.deps.toHost({ t: 'error', message: TOO_BIG });
    const m = parse(raw, HOST_MSG_MAX);
    if (!m) return;
    switch (m.t) {
      case 'state': {
        const next = cleanState(m.state, this.s.files);
        if (!next) return this.deps.toHost({ t: 'error', message: 'bad state' });
        this.setState(next);
        break;
      }
      case 'forget':
        if (Array.isArray(m.files)) this.forget(m.files.slice(0, 4 * ROOM_FILES_MAX).filter(isFileId));
        break;
      case 'accept':
        if (typeof m.conn === 'string' && typeof m.seatId === 'string') this.accept(m.conn, m.seatId);
        break;
      case 'reject':
        if (typeof m.conn === 'string') this.reject(m.conn);
        break;
      case 'kick':
        if (typeof m.seatId === 'string') this.kick(m.seatId, typeof m.member === 'string' ? m.member : undefined, m.block !== false);
        break;
      case 'move':
        if (typeof m.member === 'string' && typeof m.seatId === 'string') this.move(m.member, m.seatId);
        break;
      case 'close':
        this.stopGrace();
        for (const conn of this.phones.keys()) this.deps.toPhone(conn, { t: 'closed' });
        return 'close';
      case 'ping':
        if (typeof m.at === 'number') this.deps.toHost({ t: 'pong', at: m.at, serverNow: this.deps.now() });
        break;
      case 'unpass':
        if (typeof m.id === 'string' && typeof m.seatId === 'string') this.unpass(m.id, m.seatId);
        break;
    }
  }

  private setState(next: HostState): void {
    const prev = this.s.state;
    const now = this.deps.now();
    // A new clue opened with the buzzers closed keeps the last opening's number: the last clue's buzzes aren't this one's
    // (picking who answers there would tell phones "You're 2nd" on a clue they never buzzed on).
    if (this.s.race && prev?.phase === 'lobby' && next.phase !== 'lobby' && next.phase !== 'armed' && this.s.race.armId === next.armId)
      this.newRace(next.armId, now);
    const race = this.s.race;
    const same = !!race && race.armId === next.armId;
    const seatIds = new Set(next.seats.map((x) => x.id));
    // The host moved on during a grace window: the host wins. A new arm drops the buzzes; anything else ranks them now.
    if (race && race.graceUntil !== undefined && !race.decided && (!same || next.phase !== 'armed')) {
      this.stopGrace();
      delete race.graceUntil;
      if (same) this.rank(race);
    }
    if (race && same && race.decided && next.phase === 'armed') {
      // The host hasn't seen the room's decision yet: it stands. Not for a seat the host has out since (a wrong answer
      // undone and made again): the next in line answers, and the host hears that buzz (one that has it ignores it).
      const ok = (id: string) => seatIds.has(id) && !next.lockedOut.includes(id);
      const i = race.winner && !ok(race.winner) ? race.queue.findIndex((b) => ok(b.seatId)) : -1;
      if (i >= 0) {
        const b = race.queue[i];
        race.winner = b.seatId;
        race.head = Math.max(race.head, i + 1);
        this.lastQueue = '';
        next.phase = 'answering';
        next.answering = b.seatId;
        if (this.hostHere) this.deps.toHost({ t: 'buzz', armId: race.armId, seatId: b.seatId, rank: 1, afterMs: 0, ...(b.by ? { by: b.by } : {}) });
      } else if (race.winner && ok(race.winner)) {
        next.phase = 'answering';
        next.answering = race.winner;
      } else if (race.tie) {
        next.phase = 'answering';
        next.answering = null;
      } else {
        this.newRace(next.armId, now);
      }
    } else if (race && same && next.phase === 'answering' && next.answering && race.graceUntil === undefined) {
      // The host picked who answers (a tie settled, the next in line, a key): that seat goes first.
      if (next.answering !== race.winner || (next.rollOrder && next.rollOrder.join() !== race.rolled?.join()))
        this.hostPick(race, next.answering, next.rollOrder, next.lockedOut);
    } else if (next.phase === 'armed' && (!race || !same || race.decided)) {
      this.newRace(next.armId, now);
    }
    delete next.rollOrder;
    // Back on the board, or everyone may buzz again (↺ Reset, a new clue): nobody is out any more.
    if (next.phase === 'lobby' || (prev && next.armId !== prev.armId && !next.lockedOut.length)) {
      delete this.s.clueOut;
      delete this.s.clueLeft;
    }
    this.s.state = next;
    // Teams turned on or off: every seat and member is let go (phones pick again: a team, or their own name).
    if (prev && !!prev.teams !== !!next.teams) {
      for (const id of Object.keys(this.s.tokens)) this.freeSeat(id);
      for (const id of Object.keys(this.s.members ?? {})) this.dropMember(id);
      for (const p of this.phones.values()) if (p.seatId) this.unseat(p);
    }
    // Seats gone from the game free their tokens and phones (teams: their members).
    for (const id of Object.keys(this.s.tokens)) if (!seatIds.has(id)) this.freeSeat(id);
    for (const [id, m] of Object.entries(this.s.members ?? {})) if (!seatIds.has(m.seatId)) this.dropMember(id);
    for (const id of Object.keys(this.s.earlyLocks)) if (!seatIds.has(id) || this.s.earlyLocks[id] <= now) delete this.s.earlyLocks[id];
    for (const id of Object.keys(this.s.memberLocks ?? {})) if (!this.s.members?.[id] || this.s.memberLocks![id] <= now) delete this.s.memberLocks![id];
    for (const id of Object.keys(this.s.blocks ?? {})) if (!seatIds.has(id) || this.s.blocks![id].until <= now) delete this.s.blocks![id];
    // A new wager round (or none) forgets what phones sent; a seat taken out of it forgets its own.
    const ask = next.wager;
    if (!ask) delete this.s.wagers;
    else if (this.s.wagers?.id !== ask.id) this.s.wagers = { id: ask.id, seats: {}, at: now };
    else for (const id of Object.keys(this.s.wagers.seats)) if (!ask.seats.some((x) => x.id === id)) delete this.s.wagers.seats[id];
    // The same for answers, except that none open keeps the last clue's (its clue reopened shows each phone its own again).
    const ans = next.answers;
    if (!ans) {
      /* kept */
    } else if (this.s.answers?.id !== ans.id) this.s.answers = { id: ans.id, seats: {}, at: now };
    else for (const id of Object.keys(this.s.answers.seats)) if (!ans.seats.some((x) => x.id === id)) delete this.s.answers.seats[id];
    // (The moment it locks, seen here: open before, the same round shut now. A round first heard of shut has none.)
    if (ans && this.s.answers?.id === ans.id) {
      if (ans.open) delete this.s.answers.lockedAt;
      else if (prev?.answers?.id === ans.id && prev.answers.open) this.s.answers.lockedAt = now;
    }
    // Passes: a new round of passes starts with nobody (the one before is kept a while: an Undo of ↺ Reset goes back to
    // it), none forgets them all; a seat gone from the game, answering or out of the clue has no pass any more (the host
    // picked them by hand, say).
    const pa = next.pass;
    if (!pa) {
      delete this.s.passes;
      delete this.s.passesBefore;
    } else {
      if (this.s.passes?.id !== pa.id) {
        const before = (this.s.passesBefore ?? []).filter((x) => x.id !== this.s.passes?.id);
        if (this.s.passes) before.push(this.s.passes);
        const back = before.find((x) => x.id === pa.id);
        this.s.passes = back ?? { id: pa.id, seats: {} };
        this.s.passesBefore = before.filter((x) => x !== back).slice(-PASSES_KEPT);
      }
      for (const id of Object.keys(this.s.passes.seats))
        if (!seatIds.has(id) || next.lockedOut.includes(id) || (next.phase === 'answering' && next.answering === id)) delete this.s.passes.seats[id];
    }
    // Cards: a new id is a new card, first seen now (the late rule); one gone from the state is forgotten at once, so a
    // closed tile leaves nothing of its cards in the room. Their files follow (unused ones are cleaned up later).
    const cardIds = new Set((next.cards ?? []).map((c) => c.id));
    const kept = this.s.cards ?? { at: {}, seen: {} };
    for (const id of Object.keys(kept.at))
      if (!cardIds.has(id)) {
        delete kept.at[id];
        delete kept.seen[id];
      }
    for (const id of cardIds) kept.at[id] ??= now;
    if (cardIds.size) this.s.cards = kept;
    else delete this.s.cards;
    this.useFiles(now);
    this.tellPasses();
    // Turning off new players turns away those waiting.
    if (prev?.allowNew && !next.allowNew) {
      for (const p of this.phones.values())
        if (p.pendingName !== undefined) {
          delete p.pendingName;
          this.deps.savePhone(strip(p));
          this.deps.toPhone(p.conn, { t: 'denied', reason: 'no-new' });
        }
    }
    this.save();
    this.announce();
  }

  // ---- card files ----

  /** The card files the current cards use. */
  private usedFiles(): Set<string> {
    const used = new Set<string>();
    for (const c of this.s.state?.cards ?? []) for (const m of c.media ?? []) if ('file' in m) used.add(m.file);
    return used;
  }

  /** Notes which card files the current cards use (a file no card uses starts its clean-up time) and drops stale ones. */
  private useFiles(now: number): void {
    const files = this.s.files;
    if (!files) return;
    const used = this.usedFiles();
    let idle = false;
    for (const [id, f] of Object.entries(files)) {
      if (used.has(id)) delete f.unusedSince;
      else if (f.unusedSince === undefined) {
        f.unusedSince = now;
        idle = true;
      }
    }
    if (idle) this.deps.cleanupAt(now + FILE_IDLE_MS);
    this.dropStale(now);
  }

  /**
   * Deletes the card files no card has used for FILE_IDLE_MS, and those uploaded FILE_MAX_AGE_MS ago, even one a card
   * uses (the host hears it's gone, and puts it up again); how many it deleted.
   */
  private dropStale(now: number): number {
    const stale = (f: RoomFile) => now - (f.unusedSince ?? now) >= FILE_IDLE_MS || now - f.at >= FILE_MAX_AGE_MS;
    return this.dropFiles(Object.entries(this.s.files ?? {}).flatMap(([id, f]) => (stale(f) ? [id] : [])));
  }

  /** Forgets card files and has their bytes deleted (the host hears what is left); how many there were. */
  private dropFiles(ids: string[]): number {
    const gone: { prefix: string; parts: number }[] = [];
    for (const id of ids) {
      const f = this.s.files?.[id];
      if (!f) continue;
      delete this.s.files![id];
      gone.push({ prefix: piecesOf(id, f), parts: f.parts });
    }
    if (!gone.length) return 0;
    if (!Object.keys(this.s.files ?? {}).length) delete this.s.files;
    this.deps.dropFiles(gone);
    this.tellFiles();
    return gone.length;
  }

  /** The host is done with these card files: deleted now, except one a current card still uses. */
  private forget(ids: string[]): void {
    const used = this.usedFiles();
    if (this.dropFiles(ids.filter((id) => !used.has(id)))) this.save();
  }

  /** The alarm: deletes the card files unused for FILE_IDLE_MS, or too old (index.ts then sets the next alarm). */
  sweepFiles(): void {
    if (this.dropStale(this.deps.now())) this.save();
  }

  /**
   * Whether a new card file `bytes` long can be stored: { ok, drop } (it fits once the files in `drop` are deleted), or
   * 'full' (ROOM_FILES_MAX files or the server's roomBytes). Out of space, the files no current card has used for
   * FILE_MAKE_ROOM_MS make room, oldest first, if that makes it fit (cards that ended fill a room long before the
   * clean-up time). Nothing is deleted here: the caller does that with dropIdle once the server's budget is taken, so
   * one refused for it costs the room nothing. `pending`: files still on their way into storage, counted as here
   * already, and the files to be deleted for them (`drop`), counted as here still and never chosen again.
   */
  fileSpace(bytes: number, pending: { files: number; bytes: number; drop?: string[] } = { files: 0, bytes: 0 }): 'full' | { ok: true; drop: string[] } {
    const all = Object.entries(this.s.files ?? {});
    let count = all.length + pending.files;
    let size = all.reduce((n, [, f]) => n + f.bytes, 0) + pending.bytes + bytes;
    const fits = () => count < ROOM_FILES_MAX && size <= this.deps.limits.roomBytes;
    const drop: string[] = [];
    if (fits()) return { ok: true, drop };
    for (const [k, f] of this.idleFiles().filter(([k]) => !pending.drop?.includes(k))) {
      if (fits()) break;
      drop.push(k);
      count--;
      size -= f.bytes;
    }
    return fits() ? { ok: true, drop } : 'full';
  }

  /**
   * Card file `id` is here already (an upload of the same bytes): its clean-up time starts again if no card uses it, as
   * the host is getting it ready again.
   */
  fileHave(id: string): boolean {
    const had = this.s.files?.[id];
    if (!had) return false;
    if (had.unusedSince !== undefined) {
      had.unusedSince = this.deps.now();
      this.deps.saveRoom(this.s);
    }
    return true;
  }

  /** The card files that can make room for a new one, oldest first: no current card uses them, nor has for FILE_MAKE_ROOM_MS. */
  private idleFiles(): [string, RoomFile][] {
    const now = this.deps.now();
    const used = this.usedFiles();
    return Object.entries(this.s.files ?? {})
      .filter(([k, f]) => f.unusedSince !== undefined && now - f.unusedSince >= FILE_MAKE_ROOM_MS && !used.has(k))
      .sort((a, b) => a[1].unusedSince! - b[1].unusedSince!);
  }

  /**
   * Deletes the files fileSpace chose to make room (its `drop`), now that the new one is being stored: those still idle.
   * One a card uses again meanwhile, or the host got ready again, stays. (FileStore asks fileSpace again just before,
   * in the same go, so every file it names is still idle.)
   */
  dropIdle(ids: string[]): void {
    const idle = new Set(this.idleFiles().map(([k]) => k));
    if (this.dropFiles(ids.filter((k) => idle.has(k)))) this.save();
  }

  /** An upload is about to write pieces under `prefix`, `parts` of them at most (saved before the first one). */
  uploadStarted(prefix: string, parts: number): void {
    (this.s.uploads ??= {})[prefix] = parts;
    this.deps.saveRoom(this.s);
  }

  /** The upload under `prefix` ended without a new file (its pieces are being deleted). */
  uploadEnded(prefix: string): void {
    if (!this.s.uploads || !(prefix in this.s.uploads)) return;
    this.endUpload(prefix);
    this.deps.saveRoom(this.s);
  }

  private endUpload(prefix: string): void {
    if (!this.s.uploads) return;
    delete this.s.uploads[prefix];
    if (!Object.keys(this.s.uploads).length) delete this.s.uploads;
  }

  /**
   * The uploads a room that just started found noted (the last one stopped mid-upload: a deploy, a crash), forgotten
   * now: the Durable Object deletes their pieces.
   */
  takeUploads(): { prefix: string; parts: number }[] {
    const u = this.s.uploads;
    if (!u) return [];
    delete this.s.uploads;
    this.deps.saveRoom(this.s);
    return Object.entries(u).map(([prefix, parts]) => ({ prefix, parts }));
  }

  /**
   * Card file `id` is stored: its bytes in `parts` pieces under `prefix` (the upload noted there ends in the same save).
   * No card uses it until the host sends a state that names it, so it waits, given to nobody, and is cleaned up
   * FILE_IDLE_MS after this if none does. `at`: when its upload took its part of the budget, which its age counts from
   * (FILE_MAX_AGE_MS). (FileStore asks fileHave first: the same bytes are never listed twice.)
   */
  fileStored(prefix: string, id: string, mime: string, bytes: number, parts: number, at: number): void {
    const now = this.deps.now();
    this.endUpload(prefix);
    (this.s.files ??= {})[id] = { mime, bytes, parts, key: prefix, at, unusedSince: now };
    this.deps.cleanupAt(now + FILE_IDLE_MS);
    this.tellFiles();
    this.save();
  }

  /**
   * Card file `id` for whoever holds `token` (a seat's, or a team member's): only while it holds its place, a current
   * card sent to it uses the file, and it isn't late for that card. Else null (the Worker answers 404).
   */
  fileFor(token: string, id: string): RoomFile | null {
    const f = this.s.files?.[id];
    const cards = this.s.state?.cards;
    if (!f || !cards?.length || !token) return null;
    let who: { seatId: string; member?: string; since?: number } | undefined;
    const member = Object.entries(this.s.members ?? {}).find(([, m]) => m.token === token);
    if (member) who = { seatId: member[1].seatId, member: member[0], since: member[1].teamAt ?? member[1].at };
    else if (!this.s.state?.teams) {
      const seatId = Object.keys(this.s.tokens).find((k) => this.s.tokens[k] === token);
      if (seatId) who = { seatId, since: this.s.seatedAt?.[seatId] };
    }
    if (!who) return null;
    const { seatId, member: mid, since } = who;
    const ok = cards.some((c) => !!c.media?.some((m) => 'file' in m && m.file === id) && !!this.sentTo(c, seatId, mid) && !this.lateFor(c, since));
    return ok ? f : null;
  }

  // ---- cards ----

  /** The `to` entry that sends card c to seat seatId (teams: to its member `member`), if one does. */
  private sentTo(c: HostCard, seatId: string, member?: string): CardTo | undefined {
    return c.to.find((t) => t.seat === seatId && (t.member !== undefined ? t.member === member : !(member && t.except?.includes(member))));
  }

  /** Since when phone p has held its place: its seat's token handed out, or (teams) its member being on this team. */
  private since(p: Phone): number | undefined {
    const m = p.member ? this.s.members?.[p.member] : undefined;
    if (m) return m.teamAt ?? m.at;
    return p.seatId && !this.s.state?.teams ? this.s.seatedAt?.[p.seatId] : undefined;
  }

  /** A phone holding its place since `since` is late for card c: it got there when or after the room first saw it (or it can't tell). */
  private lateFor(c: HostCard, since: number | undefined): boolean {
    const at = this.s.cards?.at[c.id];
    return since === undefined || at === undefined || since >= at;
  }

  /**
   * The cards phone p gets (sent to it, and not late for them), and how many sent to it it is late for; `lateIds`: the
   * ids of those (the host hears them: cardsLate).
   */
  private cardsFor(p: Phone): { view: PhoneView['cards'] | undefined; lateIds: string[] } {
    const cards = this.s.state?.cards;
    if (!cards?.length || !p.seatId) return { view: undefined, lateIds: [] };
    const since = this.since(p);
    const list: PhoneCard[] = [];
    const lateIds: string[] = [];
    for (const c of cards) {
      const to = this.sentTo(c, p.seatId, p.member);
      if (!to) continue;
      if (this.lateFor(c, since)) lateIds.push(c.id);
      else list.push(phoneCard(c, !!this.s.state?.teams && to.member === undefined));
    }
    const late = lateIds.length;
    return { view: list.length || late ? { list, ...(late ? { late } : {}) } : undefined, lateIds };
  }

  /** A phone showed card `id`: kept and told to the host once per seat (teams: per member), only for a current card sent to it that it isn't late for. */
  private cardSeen(p: Phone, id: string): void {
    // (Counted first: a phone sending made-up ids uses up its own reports.)
    if (!this.allow((p.seenRate ??= { start: 0, count: 0 }), CARD_SEEN_RATE, CARD_SEEN_WINDOW_MS)) return;
    const c = this.s.state?.cards?.find((x) => x.id === id);
    if (!c || !p.seatId || !this.sentTo(c, p.seatId, p.member) || this.lateFor(c, this.since(p))) return;
    const kept = (this.s.cards ??= { at: {}, seen: {} });
    const list = (kept.seen[id] ??= []);
    if (list.some((x) => x.seatId === p.seatId && x.member === p.member)) return;
    const m = p.member ? this.s.members?.[p.member] : undefined;
    const who: CardSeen = { seatId: p.seatId, ...(m && p.member ? { member: p.member, by: m.name } : {}) };
    list.push(who);
    this.tellSeen(id, who);
    this.save();
  }

  private newRace(armId: number, now: number): void {
    this.s.race = newRace(armId, now);
    this.lastQueue = '';
    this.lastResults.clear();
  }

  /**
   * The host's pick: `seatId` answers and goes first. After a tie, rollOrder (the tied seats as rolled) goes first in
   * that order; picked by hand, the rest of the tie keep their arrival order. The next in line after those who missed
   * (`out`: a wrong answer, ⏭ Skip) answers where they are: the order stays as they buzzed, those who missed struck out
   * in their places, and later buzzes still go in behind the one answering.
   */
  private hostPick(race: Race, seatId: string, rollOrder?: string[], out: string[] = []): void {
    if (!race.decided) this.rank(race, false);
    // The host hears the queue again, changed or not (one that dropped its copy, an Undo say, has it back).
    this.lastQueue = '';
    const next = race.queue.findIndex((b) => !out.includes(b.seatId));
    if (!rollOrder && !race.tie && next >= 0 && race.queue[next].seatId === seatId) {
      race.head = Math.max(race.head, next + 1);
      race.winner = seatId;
      race.decided = true;
      return;
    }
    const tie = race.tie ?? (race.rolled ? race.queue.slice(0, race.head).map((b) => b.seatId) : []);
    const inQueue = (id: string) => race.queue.some((b) => b.seatId === id);
    let head: string[];
    let rolled: string[] | undefined;
    if (rollOrder?.[0] === seatId && rollOrder.every((id) => tie.includes(id))) {
      rolled = [...rollOrder, ...tie.filter((id) => !rollOrder.includes(id))];
      head = rolled;
    } else if (tie.includes(seatId)) {
      const rest = race.queue.filter((b) => tie.includes(b.seatId) && b.seatId !== seatId).sort((a, b) => a.n - b.n);
      head = [seatId, ...rest.map((b) => b.seatId)];
    } else {
      head = inQueue(seatId) ? [seatId] : [];
    }
    const first = head.map((id) => race.queue.find((b) => b.seatId === id)!);
    race.queue = [...first, ...race.queue.filter((b) => !head.includes(b.seatId)).sort(byKey)];
    race.head = head.length;
    race.winner = seatId;
    race.decided = true;
    if (race.tie) race.settled = race.tie;
    delete race.tie;
    if (rolled) race.rolled = rolled;
    else delete race.rolled;
  }

  private accept(conn: string, seatId: string): void {
    const p = this.phones.get(conn);
    if (!p || p.pendingName === undefined) return;
    delete p.pendingName;
    if (!this.s.state?.seats.some((x) => x.id === seatId)) this.deps.toPhone(conn, { t: 'denied', reason: 'unknown-seat' });
    else if (this.s.tokens[seatId]) this.deps.toPhone(conn, { t: 'denied', reason: 'taken' });
    else return this.seat(p, seatId);
    this.deps.savePhone(strip(p));
    this.sync();
  }

  private reject(conn: string): void {
    const p = this.phones.get(conn);
    if (!p || p.pendingName === undefined) return;
    delete p.pendingName;
    this.deps.savePhone(strip(p));
    this.deps.toPhone(conn, { t: 'denied', reason: 'rejected' });
    this.sync();
  }

  /**
   * Takes a seat back (teams: one member, or without `member` everyone on the team). block false: only frees it (the
   * player came back on another phone, maybe on the same Wi-Fi): nobody is kept off it.
   */
  private kick(seatId: string, member?: string, block = true): void {
    const one = member !== undefined;
    if (one && this.s.members?.[member]?.seatId !== seatId) return;
    const holders = [...this.phones.values()].filter((p) => (one ? p.member === member : p.seatId === seatId));
    const members = Object.entries(this.s.members ?? {}).filter(([id, x]) => (one ? id === member : x.seatId === seatId));
    if (!this.s.tokens[seatId] && !holders.length && !members.length) {
      // Freed with nothing to take (the host's ↩ Let back): the phone a kick keeps off it may take it again. (Free seat
      // on a seat a phone holds lets go of it but keeps the kick's block: the kicked phone stays off.)
      if (!block && !one && this.s.blocks?.[seatId]) {
        delete this.s.blocks[seatId];
        this.save();
      }
      return;
    }
    if (!block) {
      if (one) this.dropMember(member, 'freed');
      else this.freeSeat(seatId, 'freed');
      return this.save();
    }
    // The kicked phone can't just tap the same name again (a troll with the code from the stream).
    const conns = new Set(holders.map((p) => p.conn));
    if (!one && this.s.holders[seatId]) conns.add(this.s.holders[seatId]);
    for (const [, x] of members) if (x.conn) conns.add(x.conn);
    // (The phones that held it while away too: their device ids and addresses from when they last held it.)
    const away = (one ? [member] : [seatId, ...members.map(([id]) => id)]).flatMap((k) => (this.s.seen?.[k] ? [this.s.seen[k]] : []));
    const devices = new Set([...holders.flatMap((p) => (p.device ? [p.device] : [])), ...away.flatMap((x) => (x.device ? [x.device] : []))]);
    // Its address too: a new device id is one cleared localStorage away. But phones on one Wi-Fi share an address: the
    // others already here (another player in the same house) are spared.
    const ips = new Set([...holders.flatMap((p) => (p.ip ? [p.ip] : [])), ...away.flatMap((x) => (x.ip ? [x.ip] : []))]);
    const spared = [...this.phones.values()].flatMap((p) => (p.device && !conns.has(p.conn) && !devices.has(p.device) ? [p.device] : []));
    // A team's block adds up: kicking a second member doesn't let the first back on.
    const now = this.deps.now();
    const was = this.s.blocks?.[seatId];
    const keep = was && was.until > now ? was : { conns: [], devices: [], ips: [], spared: [] };
    const blocked = new Set([...keep.devices, ...devices]);
    (this.s.blocks ??= {})[seatId] = {
      until: now + KICK_BLOCK_MS,
      conns: [...new Set([...keep.conns, ...conns])],
      devices: [...new Set([...keep.devices, ...devices])],
      ips: [...new Set([...(keep.ips ?? []), ...ips])],
      spared: [...new Set([...(keep.spared ?? []), ...spared])].filter((d) => !blocked.has(d)),
    };
    if (one) this.dropMember(member, 'kicked');
    else this.freeSeat(seatId, 'kicked');
    this.save();
  }

  /** Teams: the host puts a member (and their phone) on another team. */
  private move(member: string, seatId: string): void {
    const m = this.s.members?.[member];
    const st = this.s.state;
    if (!m || !st?.teams || !st.seats.some((x) => x.id === seatId) || m.seatId === seatId) return;
    // Moved during a clue off a team in it: no second go for the new team on this clue.
    if (this.inClue(m.seatId, member) && !this.s.clueOut?.includes(member)) (this.s.clueOut ??= []).push(member);
    m.seatId = seatId;
    // New on this team: cards it was sent before now aren't theirs (the late rule).
    m.teamAt = this.deps.now();
    for (const p of this.phones.values()) {
      if (p.member !== member) continue;
      p.seatId = seatId;
      p.lastView = p.lastSeats = undefined;
      this.deps.savePhone(strip(p));
      // Its saved seat follows (the token stays the same).
      this.deps.toPhone(p.conn, { t: 'joined', seatId, token: m.token, name: m.name });
    }
    this.save();
  }

  /**
   * Teams: whether team `seatId` (with its member `member`) is in the clue going on: they or a teammate buzzed on it,
   * it's answering it, or it's out of it.
   */
  private inClue(seatId: string, member: string): boolean {
    const st = this.s.state;
    if (!st || st.phase === 'lobby') return false;
    return st.answering === seatId || st.lockedOut.includes(seatId) || !!this.s.race?.queue.some((b) => b.seatId === seatId || b.member === member);
  }

  /**
   * Teams: member `id` leaves their team on phone p (to join again, maybe on another team). During a clue their team
   * is in, or one they're out of, the phone keeps that (clueLeft): no second go on it as someone new on another team.
   */
  private noteLeft(p: Phone, id: string): void {
    const m = this.s.members?.[id];
    if (!m) return;
    const out = !!this.s.clueOut?.includes(id);
    if (out || this.inClue(m.seatId, id)) (this.s.clueLeft ??= {})[p.device || p.conn] = out ? '' : m.seatId;
  }

  /** Teams: forgets a member (left, kicked, their team gone); their phone is unseated (told so when kicked or freed). */
  private dropMember(id: string, kicked?: Kicked): void {
    if (!this.s.members?.[id]) return;
    delete this.s.members[id];
    delete this.s.memberLocks?.[id];
    delete this.s.seen?.[id];
    for (const p of this.phones.values()) {
      if (p.member !== id) continue;
      this.unseat(p);
      if (kicked) this.deps.toPhone(p.conn, kickedMsg(kicked));
    }
  }

  /** The phone holds no seat (and is no team member) any more. */
  private unseat(p: Phone): void {
    p.seatId = null;
    delete p.member;
    p.lastView = p.lastSeats = undefined;
    this.deps.savePhone(strip(p));
  }

  /** Revokes a seat's token (teams: its members') and unseats its phones (told so when kicked or freed). */
  private freeSeat(seatId: string, kicked?: Kicked): void {
    delete this.s.tokens[seatId];
    delete this.s.holders[seatId];
    delete this.s.seatedAt?.[seatId];
    delete this.s.seen?.[seatId];
    delete this.s.earlyLocks[seatId];
    for (const [id, m] of Object.entries(this.s.members ?? {})) if (m.seatId === seatId) this.dropMember(id, kicked);
    for (const p of this.phones.values()) {
      if (p.seatId !== seatId) continue;
      this.unseat(p);
      if (kicked) this.deps.toPhone(p.conn, kickedMsg(kicked));
    }
  }

  // ---- phones ----

  /** A phone connected (from address ip, if known). false when the room is full (the caller tells it and closes it). */
  phoneOpen(conn: string, ip?: string): boolean {
    const now = this.deps.now();
    if (this.countedPhones() >= MAX_PHONES || this.phones.size >= MAX_SOCKETS) this.turnAwayIdle(now);
    if (this.phones.size >= MAX_SOCKETS) {
      this.tellFull();
      return false;
    }
    const p: Phone = {
      conn,
      seatId: null,
      rate: { start: 0, count: 0 },
      joins: { start: 0, count: 0 },
      probes: [],
      strikes: 0,
      active: now,
      ...(ip ? { ip } : {}),
    };
    if (this.floodBlocked(ip)) p.flooded = true;
    if (this.countedPhones() >= MAX_PHONES) p.hold = true;
    this.phones.set(conn, p);
    this.deps.savePhone(strip(p));
    this.sync();
    return true;
  }

  /** Phones that hold a place: all but those let in on hold. */
  private countedPhones(except?: Phone): number {
    let n = 0;
    for (const p of this.phones.values()) if (p !== except && !p.hold) n++;
    return n;
  }

  /** Turns away the phone without a seat that has been idle longest (more than IDLE_MS). false: there is none. */
  private turnAwayIdle(now: number): boolean {
    let oldest: Phone | undefined;
    for (const p of this.phones.values())
      if (!p.seatId && p.pendingName === undefined && now - p.active > IDLE_MS && (!oldest || p.active < oldest.active)) oldest = p;
    if (!oldest) return false;
    this.turnAway(oldest);
    return true;
  }

  /** 'full': the phone is told and its socket closed (it tries again in a while). */
  private turnAway(p: Phone): void {
    this.phones.delete(p.conn);
    this.deps.toPhone(p.conn, { t: 'denied', reason: 'full' });
    this.deps.dropPhone(p.conn);
    this.tellFull();
    this.sync();
  }

  /** The host hears that the room is full (at most every few seconds). */
  private tellFull(): void {
    const now = this.deps.now();
    if (!this.hostHere || now - this.lastFull < 5000) return;
    this.lastFull = now;
    this.deps.toHost({ t: 'full' });
  }

  /**
   * A phone let in over MAX_PHONES wants a seat without a token, or to join as someone new: only if there's room now
   * (an idle phone can be turned away for it); else it is turned away itself. true: it was.
   */
  private turnedAway(p: Phone): boolean {
    if (!p.hold) return false;
    if (this.countedPhones(p) >= MAX_PHONES) this.turnAwayIdle(this.deps.now());
    if (this.countedPhones(p) >= MAX_PHONES) {
      this.turnAway(p);
      return true;
    }
    delete p.hold;
    return false;
  }

  phoneClose(conn: string): void {
    if (!this.phones.delete(conn)) return;
    this.sync();
  }

  /** An address closed for flooding a moment ago (a phone from it may only take back a seat it holds). */
  floodBlocked(ip: string | null | undefined): boolean {
    return !!this.floodBlock(ip);
  }

  private floodBlock(ip: string | null | undefined): { until: number; tokens: string[] } | undefined {
    const b = ip ? this.floodBlocks.get(ip) : undefined;
    if (!b) return undefined;
    if (b.until > this.deps.now()) return b;
    this.floodBlocks.delete(ip!);
    return undefined;
  }

  /** The seat token a phone holds its seat (or its team place) with. */
  private tokenOf(p: Phone): string | undefined {
    if (p.member) return this.s.members?.[p.member]?.token;
    return p.seatId && this.s.holders[p.seatId] === p.conn ? this.s.tokens[p.seatId] : undefined;
  }

  /** A token that holds a seat or a team place now. */
  private holdsSeat(token: string): boolean {
    return Object.values(this.s.tokens).includes(token) || Object.values(this.s.members ?? {}).some((m) => m.token === token);
  }

  /** Returns 'close' when the phone is flooding: it is forgotten here, and the caller closes its socket (4008). */
  phoneMessage(conn: string, raw: unknown): 'close' | void {
    const p = this.phones.get(conn);
    if (!p) return;
    // Counted and checked before anything else (no parsing, no deciding a race), so a flood costs the room little.
    if (this.flooding(p, raw)) {
      this.phones.delete(conn);
      if (p.ip) {
        const was = this.floodBlock(p.ip)?.tokens ?? [];
        const token = this.tokenOf(p);
        this.floodBlocks.set(p.ip, { until: this.deps.now() + FLOOD_BLOCK_MS, tokens: token ? [...new Set([...was, token])] : was });
      }
      this.sync();
      return 'close';
    }
    if (typeof raw !== 'string' || raw.length > PHONE_MSG_MAX || p.rate.count > PHONE_RATE) return;
    this.settle();
    const m = parse(raw, PHONE_MSG_MAX);
    if (!m) return;
    if (p.flooded) {
      // From an address that flooded: only a phone taking back the seat it holds (a reconnect) gets in.
      const b = this.floodBlock(p.ip);
      const back = m.t === 'join' && typeof m.token === 'string' && this.holdsSeat(m.token) && !b?.tokens.includes(m.token);
      if (b && !back) {
        if (m.t !== 'join' && m.t !== 'new') return;
        this.phones.delete(conn);
        this.sync();
        return 'close';
      }
      delete p.flooded;
      this.deps.savePhone(strip(p));
    }
    if (m.t === 'join' || m.t === 'new' || m.t === 'buzz' || m.t === 'leave' || m.t === 'wager' || m.t === 'answer' || m.t === 'cardSeen' || m.t === 'pass')
      p.active = this.deps.now();
    if ((m.t === 'join' || m.t === 'new') && typeof m.device === 'string' && m.device && m.device.length <= 64 && p.device !== m.device) {
      p.device = m.device;
      this.deps.savePhone(strip(p));
    }
    // (The page's version, as it says it: a page from before says none, read as 1.)
    if (m.t === 'join' || m.t === 'new') {
      const page = pageOf(m.page);
      if ((p.page ?? 1) !== page) {
        if (page > 1) p.page = page;
        else delete p.page;
        this.deps.savePhone(strip(p));
      }
    }
    switch (m.t) {
      case 'join':
        if (typeof m.seatId !== 'string' || (m.token !== undefined && typeof m.token !== 'string') || (m.name !== undefined && typeof m.name !== 'string'))
          return;
        // (Too many tries: told so, not left waiting for an answer that never comes.)
        if (this.allow(p.joins, JOIN_RATE, 60_000)) this.join(p, m.seatId, m.token, m.name);
        else this.deps.toPhone(p.conn, { t: 'denied', reason: 'slow-down' });
        break;
      case 'new':
        if (typeof m.name !== 'string') return;
        if (this.allow(p.joins, JOIN_RATE, 60_000)) this.askNew(p, m.name);
        else this.deps.toPhone(p.conn, { t: 'denied', reason: 'slow-down' });
        break;
      case 'buzz':
        if (typeof m.armId === 'number') this.buzz(p, m.armId, typeof m.reactMs === 'number' ? m.reactMs : undefined);
        break;
      case 'leave':
        if (p.member) {
          this.noteLeft(p, p.member);
          this.dropMember(p.member);
          this.save();
        } else if (p.seatId && this.s.state?.teams) {
          this.unseat(p);
          this.save();
        } else if (p.seatId) {
          this.freeSeat(p.seatId);
          this.save();
        } else if (p.pendingName !== undefined) {
          delete p.pendingName;
          this.deps.savePhone(strip(p));
          this.sync();
        }
        break;
      case 'wager':
        if (typeof m.id === 'string') this.wager(p, m.id, m.amount);
        break;
      case 'color':
        if (typeof m.color === 'string') this.color(p, m.color);
        break;
      case 'answer':
        if (typeof m.id === 'string') this.answer(p, m.id, m.text, m.pick, m.auto);
        break;
      case 'cardSeen':
        if (typeof m.id === 'string') this.cardSeen(p, m.id);
        break;
      case 'pass':
        if (typeof m.id === 'string' && typeof m.on === 'boolean') this.pass(p, m.id, m.on);
        break;
      case 'ping':
        if (typeof m.at === 'number') {
          this.deps.toPhone(conn, { t: 'pong', at: m.at, serverNow: this.deps.now() });
          this.probe(p);
        }
        break;
      case 'echo': {
        // The phone echoing a probe: the room's own round trip for it (only for a probe it really sent, once).
        const i = p.probes.findIndex((x) => x.id === m.id);
        if (i < 0) return;
        const rtt = this.deps.now() - p.probes[i].at;
        p.probes.splice(i, 1);
        p.rtts = [...(p.rtts ?? []).slice(1 - RTT_SAMPLES), rtt];
        this.deps.savePhone(strip(p));
        break;
      }
    }
  }

  /**
   * Counts a phone's message (before reading it): true when it is flooding (see Floods). Over PHONE_RATE this second:
   * the caller drops it.
   */
  private flooding(p: Phone, raw: unknown): boolean {
    const now = this.deps.now();
    const w = p.rate;
    if (now - w.start >= 1000) {
      // A second within the limit (or a quiet gap) in between: the strikes start over.
      if (w.count <= PHONE_RATE || now - w.start >= 2000) p.strikes = 0;
      w.start = now;
      w.count = 0;
      w.bytes = 0;
    }
    w.bytes = (w.bytes ?? 0) + (typeof raw === 'string' ? raw.length : raw instanceof ArrayBuffer ? raw.byteLength : 0);
    if (++w.count === PHONE_RATE + 1) p.strikes++;
    return p.strikes >= FLOOD_STRIKES || w.count > FLOOD_BURST || w.bytes > PHONE_BYTES;
  }

  /**
   * The room times the phone's round trip itself: it sends a probe the phone echoes at once (after each of the
   * phone's pings, and when it takes a seat). Only an echo of a probe it sent counts, once.
   */
  private probe(p: Phone): void {
    // At most one every PROBE_GAP_MS (a phone pinging fast mustn't double its own messages).
    const now = this.deps.now();
    if (now - (p.probedAt ?? -Infinity) < PROBE_GAP_MS) return;
    p.probedAt = now;
    const id = ++this.probeN;
    p.probes = [...p.probes.slice(-3), { id, at: now }];
    this.deps.toPhone(p.conn, { t: 'probe', id });
  }

  /** A phone's round trip as the room timed it (a low one of the last few, at most MAX_RTT_MS), or null before the first. */
  rtt(conn: string): number | null {
    const r = this.phones.get(conn)?.rtts;
    return r?.length ? Math.min(MAX_RTT_MS, lowRtt(r)) : null;
  }

  private join(p: Phone, seatId: string, token?: string, name?: string): void {
    const deny = (reason: DenyReason) => this.deps.toPhone(p.conn, { t: 'denied', reason });
    if (this.s.state?.teams) return this.joinTeam(p, seatId, token, name);
    if (!this.s.state?.seats.some((x) => x.id === seatId)) return deny('unknown-seat');
    if (p.seatId === seatId) return; // already there
    const held = this.s.tokens[seatId];
    if (token !== undefined) {
      // A token names one claim of one seat: a kicked or freed seat's old token doesn't take it back. (A phone kicked
      // while it was away hears it was kicked, not "tap your name again": that would be refused too.)
      if (held !== token) return deny(held ? 'taken' : this.blockedFrom(p, seatId) ? 'blocked' : 'bad-token');
      // Coming back: the socket that held it (another tab, a dead connection) is detached.
      for (const o of this.phones.values())
        if (o !== p && o.seatId === seatId) {
          o.seatId = null;
          o.lastView = o.lastSeats = undefined;
          this.deps.savePhone(strip(o));
        }
      if (p.seatId) this.freeSeat(p.seatId);
      delete p.pendingName;
      delete p.hold;
      p.seatId = seatId;
      p.lastView = p.lastSeats = undefined;
      this.s.holders[seatId] = p.conn;
      this.deps.savePhone(strip(p));
      this.deps.toPhone(p.conn, { t: 'joined', seatId, token });
      this.save();
      this.seated(p, seatId);
      return;
    }
    if (held) return deny('taken');
    if (this.s.state.locked) return deny('locked');
    if (this.blockedFrom(p, seatId)) return deny('blocked');
    if (this.turnedAway(p)) return;
    if (p.seatId) this.freeSeat(p.seatId);
    delete p.pendingName;
    this.seat(p, seatId);
  }

  /** The host kicked this phone off seat (teams: team) `seatId` a moment ago: it can't take it again yet. */
  private blockedFrom(p: Phone, seatId: string): boolean {
    const block = this.s.blocks?.[seatId];
    if (!block || block.until <= this.deps.now()) return false;
    return (
      block.conns.includes(p.conn) ||
      (!!p.device && block.devices.includes(p.device)) ||
      (!!p.ip && !!block.ips?.includes(p.ip) && !(p.device && block.spared?.includes(p.device)))
    );
  }

  /**
   * Teams: with a token, the member it names comes back on this phone (on whichever team the host has them now);
   * otherwise the phone joins team `seatId` as a new member called `raw`. A team's name, or one someone on a connected
   * phone has, is taken; one a member gone quiet has is theirs to take over (the same person, their token lost).
   */
  private joinTeam(p: Phone, seatId: string, token?: string, raw?: string): void {
    const deny = (reason: DenyReason) => this.deps.toPhone(p.conn, { t: 'denied', reason });
    const st = this.s.state!;
    const members = (this.s.members ??= {});
    if (token !== undefined) {
      const id = Object.keys(members).find((k) => members[k].token === token);
      if (!id) return deny(this.blockedFrom(p, seatId) ? 'blocked' : 'bad-token');
      if (p.member === id) return;
      for (const o of this.phones.values()) if (o !== p && o.member === id) this.unseat(o);
      if (p.member) this.dropMember(p.member);
      delete p.pendingName;
      delete p.hold;
      return this.seatMember(p, id, members[id]);
    }
    if (!st.seats.some((x) => x.id === seatId)) return deny('unknown-seat');
    const name = cleanName(raw ?? '', MEMBER_NAME_MAX);
    if (!name) return deny('need-name');
    if (p.member && members[p.member]?.seatId === seatId && members[p.member].name === name) return; // already there
    if (st.locked) return deny('locked');
    if (this.blockedFrom(p, seatId)) return deny('blocked');
    const key = (a: string) => a.toLocaleLowerCase().replace(/\s+/g, '');
    // A team's name isn't a person's: "Sharks" on the Jets would read as the Sharks buzzing (as for new players, askNew).
    if (st.seats.some((x) => key(x.name) === key(name))) return deny('name-taken');
    const here = (id: string) => [...this.phones.values()].some((o) => o.member === id);
    const same = Object.keys(members).find((k) => k !== p.member && key(members[k].name) === key(name));
    if (same && here(same)) return deny('name-taken');
    if (this.turnedAway(p)) return;
    if (same) this.dropMember(same);
    if (p.member) {
      this.noteLeft(p, p.member);
      this.dropMember(p.member);
    } else if (p.seatId) this.unseat(p);
    delete p.pendingName;
    // Full: the members gone longest make room (there are always some: fewer phones than that can connect).
    const ids = Object.keys(members);
    if (ids.length >= MAX_MEMBERS) {
      const gone = ids.filter((k) => !here(k)).sort((a, b) => members[a].at - members[b].at);
      for (const k of gone.slice(0, ids.length - MAX_MEMBERS + 1)) this.dropMember(k);
      if (Object.keys(members).length >= MAX_MEMBERS) return deny('full');
    }
    // Its id is never a credential (the host and teammates hear it); the token is.
    let id = `m${this.deps.token().slice(0, 15)}`;
    while (members[id]) id = `m${this.deps.token().slice(0, 15)}`;
    const now = this.deps.now();
    const m: Member = { seatId, name, token: this.deps.token(), at: now, teamAt: now };
    members[id] = m;
    // This phone left a team in the clue going on (see noteLeft): on another team, out of the rest of it too.
    const left = this.s.clueLeft?.[p.device || p.conn];
    if (left !== undefined) {
      delete this.s.clueLeft![p.device || p.conn];
      if (left !== seatId) (this.s.clueOut ??= []).push(id);
    }
    this.seatMember(p, id, m);
  }

  /** Teams: the phone is member `id` now, on their team. */
  private seatMember(p: Phone, id: string, m: Member): void {
    m.conn = p.conn;
    p.seatId = m.seatId;
    p.member = id;
    p.lastView = p.lastSeats = undefined;
    this.deps.savePhone(strip(p));
    this.deps.toPhone(p.conn, { t: 'joined', seatId: m.seatId, token: m.token, name: m.name });
    this.save();
    this.seated(p, m.seatId);
  }

  /** Gives a phone a free seat with a fresh token. */
  private seat(p: Phone, seatId: string): void {
    const token = this.deps.token();
    this.s.tokens[seatId] = token;
    this.s.holders[seatId] = p.conn;
    (this.s.seatedAt ??= {})[seatId] = this.deps.now();
    p.seatId = seatId;
    p.lastView = p.lastSeats = undefined;
    this.deps.savePhone(strip(p));
    this.deps.toPhone(p.conn, { t: 'joined', seatId, token });
    this.save();
    this.seated(p, seatId);
  }

  /**
   * A phone took a seat (or came back to it): it hears where this arm's buzz from that seat stands ("You're 2nd…"), as
   * the phone that had it did, and the room times its round trip at once.
   */
  private seated(p: Phone, seatId: string): void {
    if (p.device || p.ip) {
      (this.s.seen ??= {})[p.member ?? seatId] = { ...(p.device ? { device: p.device } : {}), ...(p.ip ? { ip: p.ip } : {}) };
      this.save();
    }
    this.probe(p);
    this.lastResults.delete(p.conn);
    const race = this.s.race;
    if (!race || race.armId !== this.s.state?.armId || !race.queue.some((b) => b.seatId === seatId)) return;
    if (race.decided) this.announce();
    else this.deps.toPhone(p.conn, { t: 'result', armId: race.armId, outcome: 'pending' });
  }

  private askNew(p: Phone, raw: string): void {
    const name = cleanName(raw, NAME_MAX);
    if (p.seatId) return;
    const deny = (reason: DenyReason) => this.deps.toPhone(p.conn, { t: 'denied', reason });
    // Only invisible characters: no name (the phone asks for one, instead of waiting for the host).
    if (!name) return deny('need-name');
    const st = this.s.state;
    if (st?.locked) return deny('locked');
    if (!st?.allowNew || st.teams) return deny('no-new');
    // A second "Ann": if it's her, she taps her name; if not, she picks another one.
    const key = (a: string) => a.toLocaleLowerCase().replace(/\s+/g, '');
    if (st.seats.some((x) => key(x.name) === key(name))) return deny('name-taken');
    if (this.turnedAway(p)) return;
    p.pendingName = name;
    this.deps.savePhone(strip(p));
    this.deps.toPhone(p.conn, { t: 'waiting' });
    this.sync();
  }

  private buzz(p: Phone, armId: number, reactMs?: number): void {
    const st = this.s.state;
    const seatId = p.seatId;
    if (!st || !seatId || st.phase === 'lobby') return;
    const now = this.deps.now();
    const result = (outcome: 'pending' | 'late' | 'early' | 'locked', extra: { lockedUntil?: number } = {}) =>
      this.deps.toPhone(p.conn, { t: 'result', armId, outcome, ...extra });
    if ((st.phase === 'closed' && st.done) || st.answerShown) return result('late'); // the clue is over: no penalty
    if (st.held) return result('late'); // ⬛ Cover: nothing counts under it, and nothing is early
    // Teams: an early buzz locks the one who jumped, not their teammates.
    const member = st.teams && p.member && this.s.members?.[p.member] ? p.member : undefined;
    if (st.phase === 'closed') {
      // Pressing again while closed starts the penalty over, as on the show.
      if (st.earlyLockMs > 0) {
        if (member) (this.s.memberLocks ??= {})[member] = now + st.earlyLockMs;
        else this.s.earlyLocks[seatId] = now + st.earlyLockMs;
      }
      result('early', { lockedUntil: now + st.earlyLockMs });
      if (st.earlyLockMs > 0) this.save();
      return;
    }
    if (armId !== st.armId) return result('late');
    if (st.lockedOut.includes(seatId) || (member && this.s.clueOut?.includes(member))) return result('locked');
    // Passed: no buzz until the pass is taken back (its phone doesn't offer one).
    if (this.passed(seatId)) return result('locked');
    const until = (member ? this.s.memberLocks?.[member] : this.s.earlyLocks[seatId]) ?? 0;
    if (until > now) return result('locked', { lockedUntil: until });
    let race = this.s.race;
    if (!race || race.armId !== st.armId) {
      if (st.phase !== 'armed') return result('late'); // the host set 'answering' itself: there is no race to rank
      this.newRace(st.armId, now);
      race = this.s.race!;
    }
    // Teams: someone the host moved after they buzzed doesn't buzz again for their new team on the same clue.
    if (member && race.queue.some((b) => b.member === member && b.seatId !== seatId)) return result('late');
    const by = member ? { member, by: this.s.members![member].name } : {};
    const key = rankKey(now - race.armedAt, reactMs, this.rtt(p.conn));
    const had = race.queue.find((b) => b.seatId === seatId);
    if (had) {
      // One counted buzz per seat per arm (teams: per team, a teammate's buzz already holds its place). The same press
      // sent again (its phone lost the connection), or a teammate's, hears where the seat stands. Teams: while the room
      // is still collecting, a teammate who reacted faster is the team's time (the team's fastest, as one player's).
      if (!race.decided) {
        if (member && had.member !== member && key < had.key) {
          Object.assign(had, { key, ...by });
          this.save();
        }
        return result('pending');
      }
      this.lastResults.delete(p.conn);
      return this.announce();
    }
    const buzz: Buzz = { seatId, key, n: race.queue.length, ...by };
    if (race.decided) {
      // After the grace window: into the queue by its key, behind the settled head.
      buzz.late = true;
      let i = race.head;
      while (i < race.queue.length && byKey(race.queue[i], buzz) <= 0) i++;
      race.queue.splice(i, 0, buzz);
      this.deps.toHost({ t: 'buzz', armId, seatId, rank: i + 1, afterMs: Math.max(0, buzz.key - race.queue[0].key), ...(buzz.by ? { by: buzz.by } : {}) });
    } else if (st.phase === 'armed') {
      race.queue.push(buzz);
      if (race.graceUntil === undefined) {
        race.graceUntil = this.graceEnd(race, buzz.key, now);
        this.stopGrace();
        this.grace = this.deps.schedule(race.graceUntil - now, () => this.resolve());
      }
      result('pending');
    } else {
      return result('late');
    }
    this.save();
    this.announce();
  }

  /** Seat `seatId` passed in the current round of passes. */
  private passed(seatId: string): boolean {
    const st = this.s.state;
    return !!st?.pass && this.s.passes?.id === st.pass.id && !!this.s.passes.seats[seatId];
  }

  /**
   * What a press of Pass on this phone can do now (see PhonePass): passing is open while the clue is (closed, armed or
   * answering), until it's answered right or its answer shows; a seat answering, in this opening's buzz order, out of
   * the clue (teams: this member, moved off a team in it) can't pass, but one that passed can take it back then, unless
   * the round's passes are final (PassAsk.final). A phone on page 3 or later is also told whether they're final and who
   * else passed (PhonePass.final, who, n, of).
   */
  private passView(p: Phone): PhonePass | undefined {
    const st = this.s.state;
    const ask = st?.pass;
    if (!st || !ask || !p.seatId) return undefined;
    const seatId = p.seatId;
    const mine = this.s.passes?.id === ask.id ? this.s.passes.seats[seatId] : undefined;
    // (Under ⬛ Cover nothing changes: no pass, nor one taken back.)
    const open = st.phase !== 'lobby' && !(st.phase === 'closed' && st.done) && !st.answerShown && !st.held;
    const race = this.s.race;
    const out = !!p.member && !!this.s.clueOut?.includes(p.member);
    const can = mine
      ? open && !ask.final
      : open &&
        !out &&
        !st.lockedOut.includes(seatId) &&
        !(st.phase === 'answering' && st.answering === seatId) &&
        !(race && race.armId === st.armId && race.queue.some((b) => b.seatId === seatId));
    return {
      id: ask.id,
      ...(mine ? { passed: true as const } : {}),
      ...(this.allPassed() ? { all: true as const } : {}),
      ...(mine && st.teams && mine.by ? { by: mine.by, byYou: !!p.member && p.member === mine.member } : {}),
      ...(can ? { can: true as const } : {}),
      ...((p.page ?? 1) >= 3 ? this.passWho(ask.final === true, seatId) : {}),
    };
  }

  /**
   * For a page-3 phone of seat `own`: the round's passes are final, and who else passed (PhonePass.final, who, n, of: of
   * the seats in the question).
   */
  private passWho(final: boolean, own: string): Pick<PhonePass, 'final' | 'who' | 'n' | 'of'> {
    const st = this.s.state;
    const seats = this.s.passes && st?.pass && this.s.passes.id === st.pass.id ? this.s.passes.seats : undefined;
    const out: Pick<PhonePass, 'final' | 'who' | 'n' | 'of'> = final ? { final: true } : {};
    if (!st || !seats) return out;
    const who: string[] = [];
    let n = 0;
    for (const seat of st.seats) {
      const x = seats[seat.id];
      if (!x) continue;
      n++;
      if (seat.id !== own && who.length < PASS_WHO_MAX) who.push(st.teams && x.by ? `${seat.name} (${x.by})` : seat.name);
    }
    // (Of the seats that can buzz on it: not those out of the question, HostState.notIn, as the host's panel counts.)
    const of = st.seats.filter((x) => !st.notIn?.includes(x.id)).length;
    return n > 0 ? { ...out, who, n, of } : out;
  }

  /**
   * Everyone passed (PhonePass.all): every seat still able to buzz on the clue passed, and at least one did (the rest
   * missed it), with nobody answering and the clue not answered right. As the host's panel works it out (goon.ts
   * everyonePassed) from the same list of passes. A new round of passes (↺ Reset) starts it over.
   */
  private allPassed(): boolean {
    const st = this.s.state;
    const seats = this.s.passes && st?.pass && this.s.passes.id === st.pass.id ? this.s.passes.seats : undefined;
    if (!st || !seats || !st.seats.length || st.phase === 'lobby' || st.phase === 'answering' || (st.phase === 'closed' && st.done)) return false;
    const ids = st.seats.map((x) => x.id);
    return ids.some((id) => seats[id] && !st.lockedOut.includes(id)) && ids.every((id) => seats[id] || st.lockedOut.includes(id));
  }

  /**
   * A phone passes on the clue (`on`), or takes its pass back, in the host's round of passes `id`: for its whole seat
   * (teams: whoever on it pressed it). The host hears who has passed; every phone of the seat sees it.
   */
  private pass(p: Phone, id: string, on: boolean): void {
    const st = this.s.state;
    if (!st?.pass || st.pass.id !== id || !p.seatId || !st.seats.some((x) => x.id === p.seatId)) return;
    if (!this.allow((p.passRate ??= { start: 0, count: 0 }), PASS_RATE, PASS_WINDOW_MS)) return;
    const can = this.passView(p);
    if (!can?.can || !!can.passed === on) return;
    const passes = this.s.passes?.id === id ? this.s.passes : (this.s.passes = { id, seats: {} });
    const member = st.teams && p.member ? this.s.members?.[p.member] : undefined;
    if (on) passes.seats[p.seatId] = member && p.member ? { member: p.member, by: member.name } : {};
    else delete passes.seats[p.seatId];
    this.tellPasses();
    this.save();
  }

  /**
   * The host takes seat `seatId`'s pass back in the round of passes `id` (final or not): its phones can buzz, and pass,
   * again. In any phase the round exists in, under ⬛ Cover too: it is the host's.
   */
  private unpass(id: string, seatId: string): void {
    const st = this.s.state;
    if (!st?.pass || st.pass.id !== id || this.s.passes?.id !== id || !this.s.passes.seats[seatId]) return;
    delete this.s.passes.seats[seatId];
    this.tellPasses();
    this.save();
  }

  /** The host hears who has passed (the whole list), when it changed. */
  private tellPasses(): void {
    const st = this.s.state;
    const passes = st?.pass && this.s.passes?.id === st.pass.id ? this.s.passes : undefined;
    if (!this.hostHere || !passes) return;
    const seats: PassedSeat[] = Object.entries(passes.seats).map(([seatId, x]) => ({ seatId, ...(x.by ? { by: x.by } : {}) }));
    const msg: RoomToHost = { t: 'passes', id: passes.id, seats };
    const key = JSON.stringify(msg);
    if (key === this.lastPasses) return;
    this.lastPasses = key;
    this.deps.toHost(msg);
  }

  /**
   * A seated phone asks for another colour for its player: passed on to the host (which takes it when it's free, and
   * the new colour comes back in its state). Only when the host lets players pick (colorPick), never for teams.
   */
  private color(p: Phone, color: string): void {
    const st = this.s.state;
    if (!st?.colorPick || st.teams || !p.seatId || !st.seats.some((x) => x.id === p.seatId) || !/^#[0-9a-f]{6}$/i.test(color)) return;
    if (!this.allow((p.colorRate ??= { start: 0, count: 0 }), COLOR_RATE, COLOR_WINDOW_MS)) return;
    if (this.hostHere) this.deps.toHost({ t: 'color', seatId: p.seatId, color: color.toLowerCase() });
  }

  /**
   * A phone sends its seat's answer for the host's answer round `id`: kept for the seat (teams: whoever on it sent it
   * last), told to the host only, and every phone of the seat sees it. The phone hears either way. `pick` ('choices'):
   * one of the round's choices (its id), whose words are the answer; without one (an older phone page), the words typed.
   * `auto` ('time' or 'lock'; AnswerAsk.autoSend): words typed and not sent, sent by the phone itself as its countdown
   * ran out or as it heard the answers lock: taken while the round is open, or up to AUTO_GRACE_MS after it locked (seen
   * here), and never over an answer this seat sent on purpose (a teammate's half-typed words don't replace it).
   */
  private answer(p: Phone, id: string, text: unknown, pick?: unknown, auto?: unknown): void {
    const st = this.s.state;
    const ask = st?.answers;
    const no = (reason: 'closed' | 'bad' | 'slow') => this.deps.toPhone(p.conn, { t: 'answered', id: clip(id, 100), ok: false, reason });
    const seat = p.seatId ? ask?.seats.find((x) => x.id === p.seatId) : undefined;
    const now = this.deps.now();
    const by: AutoSent | undefined = auto === 'time' || auto === 'lock' ? auto : undefined;
    if (auto !== undefined && (!by || !ask?.autoSend || pick !== undefined)) return no('bad');
    const kept = this.s.answers?.id === id ? this.s.answers : undefined;
    // (Its words as it heard of the lock: just after it, from a lock this room saw.)
    const grace = !!by && !!kept?.lockedAt && now - kept.lockedAt <= AUTO_GRACE_MS;
    // (A seat the host has judged keeps the answer it was judged on.)
    if (!st || !ask || !(ask.open || grace) || ask.id !== id || !seat || !p.seatId || seat.closed) return no('closed');
    // (⬛ Cover: the round waits, open, till it comes off. Words sent as it locked under it still count.)
    if (st.held && ask.open) return no('closed');
    if (by && kept?.seats[p.seatId] && !kept.seats[p.seatId].auto) return no('closed');
    if (!this.allow((p.answerRate ??= { start: 0, count: 0 }), ANSWER_RATE, ANSWER_WINDOW_MS)) return no('slow');
    const choice = pick === undefined ? undefined : ask.choices?.find((c) => c.id === pick);
    if (pick !== undefined && !choice) return no('bad');
    // (Its line breaks stay, a few lines at most: cleanAnswer. A host from before shows them as spaces.)
    const words = choice ? choice.text : typeof text === 'string' ? cleanAnswer(text, ANSWER_MAX) : '';
    if (!words) return no('bad');
    const sent = kept ?? (this.s.answers = { id, seats: {}, at: now });
    const member = st.teams && p.member ? this.s.members?.[p.member] : undefined;
    const a: SentAnswer = {
      text: words,
      n: Math.max(sent.seats[p.seatId]?.n ?? 0, seat.got ?? 0) + 1,
      at: now,
      ...(member && p.member ? { member: p.member, by: member.name } : {}),
      ...(choice ? { pick: choice.id } : {}),
      ...(by ? { auto: by } : {}),
    };
    sent.seats[p.seatId] = a;
    this.deps.toPhone(p.conn, { t: 'answered', id, ok: true });
    this.tellAnswer(id, p.seatId, a);
    this.save();
    // Its teammates' phones see it too.
    this.sync();
  }

  /**
   * A phone sends its seat's wager for the host's wager round `id`. Taken: kept for the seat (teams: whoever on it sent
   * it last), told to the host, and every phone of the seat sees it. The phone hears either way.
   */
  private wager(p: Phone, id: string, amount: unknown): void {
    const st = this.s.state;
    const ask = st?.wager;
    const no = (reason: WagerRefusal, max?: number) =>
      this.deps.toPhone(p.conn, { t: 'wagered', id: clip(id, 100), ok: false, reason, ...(max !== undefined ? { max } : {}) });
    const seat: WagerSeat | undefined = p.seatId ? ask?.seats.find((x) => x.id === p.seatId) : undefined;
    if (!st || !ask || !ask.open || ask.id !== id || !seat || !p.seatId || st.held) return no('closed');
    if (!this.allow((p.wagerRate ??= { start: 0, count: 0 }), WAGER_RATE, WAGER_WINDOW_MS)) return no('slow');
    if (typeof amount !== 'number' || !Number.isSafeInteger(amount) || amount < 0 || amount > WAGER_MAX) return no('bad');
    if (ask.limit && amount > seat.max) return no('over', seat.max);
    const now = this.deps.now();
    const sent = this.s.wagers?.id === id ? this.s.wagers : (this.s.wagers = { id, seats: {}, at: now });
    const member = st.teams && p.member ? this.s.members?.[p.member] : undefined;
    const w: SentWager = {
      amount,
      n: Math.max(sent.seats[p.seatId]?.n ?? 0, seat.got ?? 0) + 1,
      at: now,
      ...(member && p.member ? { member: p.member, by: member.name } : {}),
    };
    sent.seats[p.seatId] = w;
    this.deps.toPhone(p.conn, { t: 'wagered', id, ok: true, amount });
    this.tellWager(id, p.seatId, w);
    this.save();
  }

  /**
   * When the grace window the first buzz (ranking key `key`) opens ends: once a phone that reacted as fast, on the
   * slowest network of the seated phones that could still buzz, has had time to get its buzz here. At least GRACE_MS
   * from now, at most MAX_GRACE_MS.
   */
  private graceEnd(race: Race, key: number, now: number): number {
    const out = this.s.state?.lockedOut ?? [];
    let slack = 0;
    for (const p of this.phones.values())
      if (p.seatId && !out.includes(p.seatId) && !this.passed(p.seatId) && !race.queue.some((b) => b.seatId === p.seatId))
        slack = Math.max(slack, slackFor(this.rtt(p.conn)));
    return Math.min(now + MAX_GRACE_MS, Math.max(now + GRACE_MS, race.armedAt + key + slack));
  }

  /** A grace window whose time is up but whose timer hasn't run (the room slept or restarted): decide it now. */
  private settle(): void {
    const race = this.s.race;
    if (race && race.graceUntil !== undefined && !race.decided && this.deps.now() >= race.graceUntil) this.resolve();
  }

  private stopGrace(): void {
    if (this.grace !== null) this.deps.cancel(this.grace);
    this.grace = null;
  }

  /** The grace window ends: rank the buzzes, and the fastest answers (or a tie goes to the host). */
  private resolve(): void {
    this.stopGrace();
    const race = this.s.race;
    const st = this.s.state;
    if (!race || race.graceUntil === undefined || race.decided) return;
    delete race.graceUntil;
    if (!st || st.phase !== 'armed' || st.armId !== race.armId) {
      this.rank(race);
    } else {
      this.rank(race, true);
      if (race.tie) {
        st.phase = 'answering';
        st.answering = null;
      } else if (race.winner) {
        st.phase = 'answering';
        st.answering = race.winner;
        race.queue.forEach((b, i) =>
          this.deps.toHost({ t: 'buzz', armId: race.armId, seatId: b.seatId, rank: i + 1, afterMs: b.key - race.queue[0].key, ...(b.by ? { by: b.by } : {}) }),
        );
      }
    }
    this.save();
    this.announce();
  }

  /**
   * Ranks the collected buzzes (fastest first; ties: arrival) and settles the race. With `pick`, the fastest wins, or
   * the seats within TIE_MS of it tie. Seats gone from the game or locked out since don't count.
   */
  private rank(race: Race, pick = false): void {
    const st = this.s.state;
    const ok = (id: string) => !!st?.seats.some((x) => x.id === id) && !st.lockedOut.includes(id);
    race.queue = race.queue.filter((b) => ok(b.seatId)).sort(byKey);
    race.decided = true;
    race.head = 0;
    if (!pick || !race.queue.length) return;
    const tied = race.queue.filter((b) => b.key - race.queue[0].key <= TIE_MS);
    race.head = tied.length;
    if (tied.length > 1) race.tie = tied.map((b) => b.seatId);
    else race.winner = race.queue[0].seatId;
  }

  /** Tells the host the queue and each queued phone its place (only what changed). */
  private announce(): void {
    const race = this.s.race;
    const st = this.s.state;
    if (!race || !st || !race.decided) return;
    const lead = race.queue[0];
    const name = (id: string) => st.seats.find((x) => x.id === id)?.name ?? '';
    // The fastest buzz that got here in time (one that missed since included): a late one faster than it says so.
    const onTime = race.queue.filter((b) => !b.late).map((b) => b.key);
    const firstKey = onTime.length ? Math.min(...onTime) : (lead?.key ?? 0);
    const queue: QueuedBuzz[] = race.queue.map((b) => {
      const r = race.rolled?.indexOf(b.seatId) ?? -1;
      // Reacted faster than the first, but got here after the window: it says so rather than "0.00 s behind".
      const late = b.late && b.key < firstKey ? { arrivedLate: true as const } : {};
      return {
        seatId: b.seatId,
        afterMs: Math.max(0, b.key - lead.key),
        ...(r >= 0 ? { rolled: r + 1 } : {}),
        ...late,
        ...(b.by ? { by: b.by } : {}),
        reactMs: Math.max(0, Math.round(b.key)),
      };
    });
    const msg: RoomToHost = { t: 'queue', armId: race.armId, queue, ...(race.tie ? { tie: race.tie } : {}) };
    const key = JSON.stringify(msg);
    if (this.hostHere && race.queue.length && key !== this.lastQueue) {
      this.lastQueue = key;
      this.deps.toHost(msg);
    }
    // The answering seat isn't in the queue when the host picked someone who hadn't buzzed: everyone moves down one.
    const shift = race.winner && !race.queue.some((b) => b.seatId === race.winner) ? 1 : 0;
    // Those who already missed this clue aren't ahead of anyone any more: the places count without them, and the one
    // ahead is the one answering.
    const out = new Set(st.lockedOut.filter((id) => id !== race.winner));
    const ahead = lead && out.has(lead.seatId) && race.winner ? race.winner : lead?.seatId;
    const aheadKey = race.queue.find((b) => b.seatId === ahead)?.key ?? lead?.key ?? 0;
    let missed = 0;
    queue.forEach((q, i) => {
      if (out.has(q.seatId)) return void missed++;
      const rank = i + 1 + shift - missed;
      const rolled = q.rolled !== undefined ? { rolled: q.rolled } : {};
      let r: RoomToPhone;
      if (race.tie?.includes(q.seatId)) r = { t: 'result', armId: race.armId, outcome: 'tie', rank };
      else if (q.seatId === race.winner) {
        // "First by 0.12 s" only when they were: not when they answer because a faster one missed or passed.
        const next = queue[i + 1];
        const fastest = i === 0 && !!next && race.queue[1].key > race.queue[0].key;
        r = { t: 'result', armId: race.armId, outcome: 'first', rank, afterMs: 0, ...(fastest ? { byMs: next.afterMs } : {}), ...rolled };
      } else if (shift) r = { t: 'result', armId: race.armId, outcome: 'late', rank, behind: name(race.winner!), ...rolled };
      // A tie the host settled by picking: no time behind the one picked (it was a tie).
      else if (!q.rolled && race.winner && race.queue[0]?.seatId === race.winner && race.settled?.includes(q.seatId) && race.settled.includes(race.winner))
        r = { t: 'result', armId: race.armId, outcome: 'late', rank, behind: name(race.winner), tied: true };
      else
        r = {
          t: 'result',
          armId: race.armId,
          outcome: 'late',
          rank,
          afterMs: Math.max(0, race.queue[i].key - aheadKey),
          behind: name(ahead ?? ''),
          ...rolled,
          ...(q.arrivedLate ? { arrivedLate: true } : {}),
        };
      const member = race.queue[i].member;
      for (const p of this.phones.values()) {
        if (p.seatId !== q.seatId) continue;
        // Teams: whose buzz holds the team's place, and whether it's this phone's.
        const mine = st.teams && q.by ? { ...r, by: q.by, byYou: !!member && p.member === member } : r;
        const k = JSON.stringify(mine);
        if (this.lastResults.get(p.conn) === k) continue;
        this.lastResults.set(p.conn, k);
        this.deps.toPhone(p.conn, mine);
      }
    });
  }

  // ---- sending ----

  private save(): void {
    this.deps.saveRoom(this.s);
    this.sync();
  }

  /** Brings every phone and the host up to date, sending only what changed. */
  private sync(): void {
    const st = this.s.state;
    const teams = !!st?.teams;
    const members = Object.entries(this.s.members ?? {});
    /** Seats a connected phone holds (a taken seat without one is away). */
    const held = new Set([...this.phones.values()].flatMap((p) => (p.seatId ? [p.seatId] : [])));
    const seatsMsg = JSON.stringify({
      t: 'seats',
      title: st?.title ?? '',
      seats: (st?.seats ?? []).map((x) =>
        teams
          ? { ...x, taken: false, members: members.filter(([, m]) => m.seatId === x.id).map(([, m]) => m.name) }
          : { ...x, taken: !!this.s.tokens[x.id], ...(this.s.tokens[x.id] && !held.has(x.id) ? { away: true } : {}) },
      ),
      allowNew: !teams && (st?.allowNew ?? false),
      hostHere: this.hostHere,
      ...(st?.locked ? { locked: true } : {}),
      ...(st?.status?.text ? { note: st.status.text } : {}),
      ...(teams ? { teams: true } : {}),
    } satisfies RoomToPhone);
    const by = teams ? this.answeringBy() : null;
    /**
     * Seats with a phone (taken: also while their phone is away for a moment; teams: with a member; or whose answer is
     * in): the only ones a phone's answer box says it still waits on (a player answering out loud never sends).
     */
    const phoned = new Set([...Object.keys(this.s.tokens), ...members.map(([, m]) => m.seatId), ...Object.keys(this.s.answers?.seats ?? {})]);
    /** The phones here now that a current card was sent to but that are late for it (a new phone for the seat…). */
    const cardsLate: CardLate[] = [];
    for (const p of this.phones.values()) {
      if (p.seatId && st) {
        const m = p.member ? this.s.members?.[p.member] : undefined;
        const me: MemberRef | null = m && p.member ? { id: p.member, name: m.name } : null;
        const round = st.wager && this.s.wagers?.id === st.wager.id ? this.s.wagers : undefined;
        let sent = round?.seats[p.seatId];
        // Seated (teams: joined its team or was moved onto it, Member.teamAt) since the round began: only what it sent
        // itself (see Wagers above).
        const since = this.since(p);
        const late = round?.at !== undefined && since !== undefined && since > round.at;
        // (Teams: by who sent it, not when: a teammate's wager changed after they joined stays hidden from them too.)
        const own = m ? sent?.member === p.member : sent?.at !== undefined && sent.at >= (since ?? 0);
        if (late && sent && !own) sent = undefined;
        const race = this.s.race;
        // Teams: moved here off a team in this clue, or out of it (see move, clueLeft): out of it too, as a team that
        // missed (and the phone can say why: their new team hasn't answered).
        const out = !!p.member && !!this.s.clueOut?.includes(p.member);
        // A buzz now would still get in line: someone else answers out of a race this seat hasn't buzzed in.
        const canQueue =
          !out &&
          !st.held &&
          !this.passed(p.seatId) &&
          st.phase === 'answering' &&
          !st.answerShown &&
          !!race &&
          race.armId === st.armId &&
          st.answering !== p.seatId &&
          !st.lockedOut.includes(p.seatId) &&
          !race.queue.some((b) => b.seatId === p.seatId);
        const asked = st.answers && this.s.answers?.id === st.answers.id ? this.s.answers : undefined;
        let typed = asked?.seats[p.seatId];
        // The same for answers: seated (teams: on the team) since the answers began, only what it sent itself.
        const ansLate = asked?.at !== undefined && since !== undefined && since > asked.at;
        const ownAnswer = m ? typed?.member === p.member : typed?.at !== undefined && typed.at >= (since ?? 0);
        const ansHidden = ansLate && !!typed && !ownAnswer;
        if (ansHidden) typed = undefined;
        // Only the cards sent to this phone that it isn't late for (see Cards above). The host hears which it's late for.
        const { view: cards, lateIds } = this.cardsFor(p);
        for (const id of lateIds)
          if (!cardsLate.some((x) => x.id === id && x.seatId === p.seatId && x.member === p.member))
            cardsLate.push({ id, seatId: p.seatId, ...(me ? { member: me.id, by: me.name } : {}) });
        const pass = this.passView(p);
        const view = {
          ...phoneView(st, p.seatId, me, by, sent, late, typed, ansHidden, cards, phoned, p.page ?? 1),
          hostHere: this.hostHere,
          ...(canQueue ? { canQueue: true } : {}),
          ...(pass ? { pass } : {}),
        };
        if (out && view.you) view.you = { ...view.you, lockedOut: true, out: true };
        const key = JSON.stringify(view);
        if (key !== p.lastView) {
          p.lastView = key;
          this.deps.toPhone(p.conn, { t: 'view', view });
        }
      } else if (seatsMsg !== p.lastSeats) {
        p.lastSeats = seatsMsg;
        this.deps.toPhone(p.conn, JSON.parse(seatsMsg));
      }
    }
    if (!this.hostHere) return;
    const named = (id: string | undefined) => {
      const m = id ? this.s.members?.[id] : undefined;
      return m && id ? { member: id, name: m.name } : {};
    };
    const list: PhoneInfo[] = [...this.phones.values()].map((p) => ({
      conn: p.conn,
      seatId: p.seatId,
      ...(p.pendingName !== undefined ? { pendingName: p.pendingName } : {}),
      connected: true,
      ...named(p.member),
    }));
    for (const [seatId, conn] of Object.entries(this.s.holders)) {
      if (this.s.tokens[seatId] && ![...this.phones.values()].some((p) => p.seatId === seatId)) list.push({ conn, seatId, connected: false });
    }
    // Team members whose phone is away (asleep, reloading): still on their team.
    for (const [id, m] of members) {
      if (![...this.phones.values()].some((p) => p.member === id)) list.push({ conn: m.conn ?? id, seatId: m.seatId, connected: false, ...named(id) });
    }
    const key = JSON.stringify(list);
    if (key !== this.lastPhones) {
      this.lastPhones = key;
      this.deps.toHost({ t: 'phones', phones: list });
    }
    // (Only with cards out, or to clear a list the host had: an older host never hears it.)
    const lateKey = JSON.stringify(cardsLate);
    if (lateKey !== this.lastLate && (cardsLate.length || this.lastLate)) {
      this.lastLate = cardsLate.length ? lateKey : '';
      this.deps.toHost({ t: 'cardsLate', late: cardsLate });
    }
  }

  /** Teams: the member whose buzz has the answering team answering (null: none did, e.g. the host picked the team). */
  private answeringBy(): MemberRef | null {
    const st = this.s.state;
    const race = this.s.race;
    if (!st || st.phase !== 'answering' || !st.answering || !race || race.armId !== st.armId) return null;
    const b = race.queue.find((x) => x.seatId === st.answering);
    return b?.member && b.by ? { id: b.member, name: b.by } : null;
  }

  /** Fixed-window rate limit: false (drop) once `max` events land in one window. */
  private allow(w: Window, max: number, ms: number): boolean {
    const now = this.deps.now();
    if (now - w.start >= ms) {
      w.start = now;
      w.count = 0;
    }
    return ++w.count <= max;
  }
}

/** How a phone lost its seat to the host: taken back (kick, with a block) or freed for its player's other phone. */
type Kicked = 'kicked' | 'freed';
/** The phone page's version a phone said (PhoneMsg `page`): a whole number from 1 to PHONE_PAGE_MAX, else 1. */
export const pageOf = (v: unknown): number => (Number.isSafeInteger(v) && (v as number) >= 1 && (v as number) <= PHONE_PAGE_MAX ? (v as number) : 1);
const kickedMsg = (k: Kicked): RoomToPhone => (k === 'freed' ? { t: 'kicked', freed: true } : { t: 'kicked' });

const strip = (p: Phone): PhoneSaved => ({
  conn: p.conn,
  seatId: p.seatId,
  ...(p.member ? { member: p.member } : {}),
  ...(p.pendingName !== undefined ? { pendingName: p.pendingName } : {}),
  ...(p.rtts?.length ? { rtts: p.rtts } : {}),
  ...(p.device ? { device: p.device } : {}),
  ...(p.page && p.page > 1 ? { page: p.page } : {}),
  ...(p.ip ? { ip: p.ip } : {}),
  ...(p.flooded ? { flooded: true } : {}),
});

/**
 * A phone as its socket kept it (what strip() saved), read back when the room wakes from hibernation: every field
 * strip() keeps, each only when it's the right kind, so a phone on a page from 2 on still gets only what it reads.
 */
export const unstrip = (a: PhoneSaved): PhoneSaved => ({
  conn: a.conn,
  seatId: a.seatId,
  ...(typeof a.member === 'string' ? { member: a.member } : {}),
  ...(a.pendingName !== undefined ? { pendingName: a.pendingName } : {}),
  ...(Array.isArray(a.rtts) ? { rtts: a.rtts } : {}),
  ...(typeof a.device === 'string' ? { device: a.device } : {}),
  ...(pageOf(a.page) > 1 ? { page: pageOf(a.page) } : {}),
  ...(typeof a.ip === 'string' ? { ip: a.ip } : {}),
  ...(a.flooded === true ? { flooded: true } : {}),
});

// ---- checking untrusted messages ----

type Obj = Record<string, unknown>;
const isObj = (x: unknown): x is Obj => typeof x === 'object' && x !== null && !Array.isArray(x);
const bytes = (s: string): number => new TextEncoder().encode(s).length;

/** A JSON object with a string `t`, or null (not a string, too big, not JSON). */
function parse(raw: unknown, max: number): (Obj & { t: string }) | null {
  if (typeof raw !== 'string' || raw.length > max || bytes(raw) > max) return null;
  try {
    const m: unknown = JSON.parse(raw);
    return isObj(m) && typeof m.t === 'string' ? (m as Obj & { t: string }) : null;
  } catch {
    return null;
  }
}

const PHASES: BuzzPhase[] = ['lobby', 'closed', 'armed', 'answering'];
const COLOR = /^#[0-9a-fA-F]{6}$/;

/**
 * A ✍ round's multiple choices as phones may get them: 2 to CHOICES_MAX, each with its own id (1 to CHOICE_ID_MAX
 * characters) and words (cleanName, at most CHOICE_MAX). Anything else, even one bad choice, and there are none: the
 * phones type their answers. Only an id and words, never which is right.
 */
function cleanChoices(v: unknown): { id: string; text: string }[] | undefined {
  if (!Array.isArray(v) || v.length < 2 || v.length > CHOICES_MAX) return undefined;
  const out: { id: string; text: string }[] = [];
  for (const c of v) {
    if (!isObj(c) || typeof c.id !== 'string' || !c.id || c.id.length > CHOICE_ID_MAX || typeof c.text !== 'string') return undefined;
    const text = cleanName(c.text, CHOICE_MAX);
    if (!text || out.some((o) => o.id === c.id)) return undefined;
    out.push({ id: c.id, text });
  }
  return out;
}

/**
 * The host's state checked and trimmed to what the room passes on; null when its shape is wrong. files: the card files
 * the room holds (a card's file item must be one of them).
 */
export function cleanState(x: unknown, files: Record<string, RoomFile> = {}): HostState | null {
  if (!isObj(x)) return null;
  if (typeof x.title !== 'string' || !Array.isArray(x.seats) || typeof x.allowNew !== 'boolean') return null;
  if (typeof x.phase !== 'string' || !PHASES.includes(x.phase as BuzzPhase)) return null;
  if (!Number.isSafeInteger(x.armId) || (x.armId as number) < 0) return null;
  if (!Array.isArray(x.lockedOut) || typeof x.earlyLockMs !== 'number' || !isObj(x.scores)) return null;
  const seats: Seat[] = [];
  for (const s of x.seats.slice(0, 64)) {
    if (!isObj(s) || typeof s.id !== 'string' || !s.id || s.id.length > 64 || typeof s.name !== 'string') return null;
    if (seats.some((o) => o.id === s.id)) continue;
    seats.push({ id: s.id, name: cleanName(s.name, SEAT_NAME_MAX), color: typeof s.color === 'string' && COLOR.test(s.color) ? s.color : '#4f7cff' });
  }
  const ids = new Set(seats.map((s) => s.id));
  let clue: HostState['clue'] = null;
  if (x.clue !== undefined && x.clue !== null) {
    if (!isObj(x.clue) || typeof x.clue.text !== 'string') return null;
    clue = { text: clipUnits(x.clue.text, CLUE_TEXT_MAX) };
    if (typeof x.clue.caption === 'string' && x.clue.caption) clue.caption = x.clue.caption.slice(0, 200);
  }
  const scores: Record<string, number> = {};
  for (const [k, v] of Object.entries(x.scores)) if (ids.has(k) && typeof v === 'number' && Number.isFinite(v)) scores[k] = v;
  const answering = typeof x.answering === 'string' && ids.has(x.answering) ? x.answering : null;
  const rollOrder = Array.isArray(x.rollOrder) ? [...new Set(x.rollOrder.filter((id): id is string => typeof id === 'string' && ids.has(id)))] : [];
  // Added later (optional).
  const extra: Partial<HostState> = {};
  if (isObj(x.done)) extra.done = { by: typeof x.done.by === 'string' && ids.has(x.done.by) ? x.done.by : null };
  if (isObj(x.status) && typeof x.status.text === 'string' && x.status.text.trim()) {
    const st: NonNullable<HostState['status']> = { text: clip(x.status.text.trim(), STATUS_MAX) };
    if (Array.isArray(x.status.seats) && typeof x.status.seatsText === 'string' && x.status.seatsText.trim()) {
      st.seats = x.status.seats.filter((id): id is string => typeof id === 'string' && ids.has(id));
      st.seatsText = clip(x.status.seatsText.trim(), STATUS_MAX);
      if (typeof x.status.seatsSub === 'string' && x.status.seatsSub.trim()) st.seatsSub = clip(x.status.seatsSub.trim(), STATUS_MAX);
    }
    // (A second group of seats with its own lines: a partner race's picker.)
    const also = x.status.also;
    if (isObj(also) && Array.isArray(also.seats) && typeof also.text === 'string' && also.text.trim()) {
      st.also = { seats: also.seats.filter((id): id is string => typeof id === 'string' && ids.has(id)), text: clip(also.text.trim(), STATUS_MAX) };
      if (typeof also.sub === 'string' && also.sub.trim()) st.also.sub = clip(also.sub.trim(), STATUS_MAX);
    }
    if (x.status.off === true) st.off = true;
    if (typeof x.status.sub === 'string' && x.status.sub.trim()) st.sub = clip(x.status.sub.trim(), STATUS_MAX);
    extra.status = st;
  }
  if (typeof x.currency === 'string' && x.currency) extra.currency = clip(x.currency, 8);
  if (x.locked === true) extra.locked = true;
  if (x.teams === true) extra.teams = true;
  if (x.colorPick === true) extra.colorPick = true;
  if (x.answerShown === true) extra.answerShown = true;
  if (x.held === true) extra.held = true;
  if (typeof x.cover === 'string' && x.cover.trim()) extra.cover = clip(x.cover.trim(), COVER_TEXT_MAX);
  if (x.practice === true) extra.practice = true;
  if (typeof x.shownAnswer === 'string' && x.shownAnswer.trim()) extra.shownAnswer = clipUnits(x.shownAnswer.trim(), CLUE_TEXT_MAX);
  if (isObj(x.answers) && typeof x.answers.id === 'string' && x.answers.id && x.answers.id.length <= 100 && Array.isArray(x.answers.seats)) {
    const aseats: AnswerAsk['seats'] = [];
    for (const a of x.answers.seats.slice(0, 64)) {
      if (!isObj(a) || typeof a.id !== 'string' || !ids.has(a.id) || aseats.some((o) => o.id === a.id)) continue;
      const got = Number.isSafeInteger(a.got) && (a.got as number) > 0 ? (a.got as number) : undefined;
      const v = a.verdict;
      // (Judged right or wrong, with what changed on the plate in the same step: a ✍ clue's, the Final's.)
      const clean = cleanVerdict(v);
      const verdict = clean && clean.right !== undefined ? clean : undefined;
      aseats.push({ id: a.id, ...(got ? { got } : {}), ...(a.closed === true ? { closed: true as const } : {}), ...(verdict ? { verdict } : {}) });
    }
    const choices = cleanChoices(x.answers.choices);
    extra.answers = {
      id: x.answers.id,
      open: x.answers.open === true,
      seats: aseats,
      ...(choices ? { choices } : {}),
      ...(x.answers.autoSend === true ? { autoSend: true as const } : {}),
    };
  }
  if (Array.isArray(x.cards)) {
    const cards = cleanCards(x.cards, ids, files);
    if (cards.length) extra.cards = cards;
  }
  if (isObj(x.verdicts)) {
    const verdicts: Record<string, AnswerVerdict> = {};
    for (const [k, v] of Object.entries(x.verdicts)) {
      // (✔ / ✘ and the points, or a 🏅 place; with what changed on the plate, as short words.)
      const clean = ids.has(k) ? cleanVerdict(v) : undefined;
      if (clean) verdicts[k] = clean;
    }
    if (Object.keys(verdicts).length) extra.verdicts = verdicts;
  }
  if (isObj(x.results)) {
    const results: Record<string, SeatResult> = {};
    for (const [k, v] of Object.entries(x.results)) {
      // (Any kind of ruling, by its kind and key: the game's seats only.)
      const clean = ids.has(k) ? cleanResult(v) : undefined;
      if (clean) results[k] = clean;
    }
    extra.results = results;
  }
  if (Array.isArray(x.notIn)) {
    const notIn = [...new Set(x.notIn.filter((id): id is string => typeof id === 'string' && ids.has(id)))];
    if (notIn.length) extra.notIn = notIn;
  }
  // (Each seat's own tokens and stats: the game's seats only, each row rebuilt, with caps on rows and bytes.)
  const sheets = cleanSheets(x.sheets, [...ids]);
  if (sheets) extra.sheets = sheets;
  if (isObj(x.timer)) {
    const t = x.timer;
    if (Number.isSafeInteger(t.endsAt) && (t.endsAt as number) > 0) extra.timer = { endsAt: t.endsAt as number };
    else if (typeof t.left === 'number' && Number.isFinite(t.left)) extra.timer = { left: Math.max(0, Math.min(3_600_000, Math.round(t.left))) };
  }
  if (isObj(x.pass) && typeof x.pass.id === 'string' && x.pass.id && x.pass.id.length <= 100)
    extra.pass = { id: x.pass.id, ...(x.pass.final === true ? { final: true as const } : {}) };
  if (x.over === true) extra.over = true;
  if (extra.over && typeof x.winner === 'string' && ids.has(x.winner)) extra.winner = x.winner;
  if (
    isObj(x.wager) &&
    typeof x.wager.id === 'string' &&
    x.wager.id &&
    x.wager.id.length <= 100 &&
    (x.wager.kind === 'dd' || x.wager.kind === 'final') &&
    Array.isArray(x.wager.seats)
  ) {
    const amount = (v: unknown) => (Number.isSafeInteger(v) && (v as number) >= 0 && (v as number) <= WAGER_MAX ? (v as number) : undefined);
    const wseats: WagerSeat[] = [];
    for (const w of x.wager.seats.slice(0, 64)) {
      if (!isObj(w) || typeof w.id !== 'string' || !ids.has(w.id) || wseats.some((o) => o.id === w.id)) continue;
      const max = typeof w.max === 'number' && Number.isFinite(w.max) ? Math.max(0, Math.min(WAGER_MAX, Math.floor(w.max))) : 0;
      const a = amount(w.amount);
      const got = Number.isSafeInteger(w.got) && (w.got as number) > 0 ? (w.got as number) : undefined;
      wseats.push({ id: w.id, max, ...(a !== undefined ? { amount: a } : {}), ...(w.fromHost === true ? { fromHost: true } : {}), ...(got ? { got } : {}) });
    }
    extra.wager = {
      id: x.wager.id,
      kind: x.wager.kind,
      open: x.wager.open === true,
      ...(x.wager.limit === true ? { limit: true } : {}),
      seats: wseats,
      // (Only a Daily Double's, and only as 'question': WagerAsk.shows.)
      ...(x.wager.kind === 'dd' && x.wager.shows === 'question' ? { shows: 'question' as const } : {}),
    };
  }
  return {
    title: clip(x.title, TITLE_MAX),
    seats,
    allowNew: x.allowNew,
    phase: x.phase as BuzzPhase,
    armId: x.armId as number,
    clue,
    answering,
    ...(rollOrder.length ? { rollOrder } : {}),
    lockedOut: x.lockedOut.filter((id): id is string => typeof id === 'string' && ids.has(id)),
    earlyLockMs: Number.isFinite(x.earlyLockMs) ? Math.max(0, Math.min(10_000, Math.round(x.earlyLockMs))) : 0,
    scores,
    ...extra,
  };
}

/**
 * The host's cards checked and trimmed (HostState.cards): at most CARDS_MAX, with unique ids, sent to seats in the game
 * (a card to nobody is dropped), lines cut, links https only, embeds from EMBED_SITES, files this room holds. Together
 * at most CARDS_BYTES as JSON: over that, media go first (each becomes "the host will show you this", from the last card
 * back), then cards from the end.
 */
function cleanCards(raw: unknown[], seats: Set<string>, files: Record<string, RoomFile>): HostCard[] {
  const cards: HostCard[] = [];
  for (const c of raw) {
    if (cards.length >= CARDS_MAX) break;
    if (!isObj(c) || typeof c.id !== 'string' || !c.id || c.id.length > CARD_ID_MAX || cards.some((o) => o.id === c.id) || !Array.isArray(c.to)) continue;
    const to: CardTo[] = [];
    for (const t of c.to.slice(0, CARD_TO_MAX)) {
      if (!isObj(t) || typeof t.seat !== 'string' || !seats.has(t.seat)) continue;
      const id = (v: unknown): v is string => typeof v === 'string' && !!v && v.length <= CARD_MEMBER_MAX;
      if (t.member !== undefined) {
        // One person on the team: never widened to the whole team.
        if (id(t.member)) to.push({ seat: t.seat, member: t.member });
        continue;
      }
      if (t.except !== undefined) {
        // Everyone but some: never sent to anyone left out because their id didn't check.
        if (Array.isArray(t.except) && t.except.length <= CARD_TO_MAX && t.except.every(id))
          to.push({ seat: t.seat, ...(t.except.length ? { except: [...new Set(t.except)] } : {}) });
        continue;
      }
      to.push({ seat: t.seat });
    }
    if (!to.length) continue;
    const line = (v: unknown, max: number) => (typeof v === 'string' && v.trim() ? clip(v.trim(), max) : undefined);
    const role = line(c.role, CARD_ROLE_MAX);
    const hint = line(c.hint, CARD_HINT_MAX);
    const title = line(c.title, CARD_TITLE_MAX);
    const text = line(c.text, CARD_TEXT_MAX);
    const media = Array.isArray(c.media) ? c.media.slice(0, CARD_MEDIA_MAX).flatMap((m) => cleanMedia(m, files) ?? []) : [];
    cards.push({
      id: c.id,
      to,
      open: c.open !== false,
      ...(role ? { role } : {}),
      ...(hint ? { hint } : {}),
      ...(title ? { title } : {}),
      ...(text ? { text } : {}),
      ...(media.length ? { media } : {}),
      ...(c.tap === false ? { tap: false } : {}),
      ...(c.shared === true ? { shared: true } : {}),
    });
  }
  let size = bytes(JSON.stringify(cards));
  for (let i = cards.length - 1; i >= 0 && size > CARDS_BYTES; i--) {
    const media = cards[i].media ?? [];
    for (let j = media.length - 1; j >= 0 && size > CARDS_BYTES; j--) {
      const was = media[j];
      const now: CardMedia = { kind: was.kind === 'embed' ? 'video' : was.kind, missing: true };
      size -= bytes(JSON.stringify(was)) - bytes(JSON.stringify(now));
      media[j] = now;
    }
  }
  while (cards.length && bytes(JSON.stringify(cards)) > CARDS_BYTES) cards.pop();
  return cards;
}

const MEDIA_KINDS = ['image', 'video', 'audio'] as const;

/**
 * One picture, video, sound or embed on a card, checked; null when it's no such thing. A file the room doesn't hold
 * (cleaned up, or not uploaded yet) is on its way: the host uploads again what the room's `files` list lacks.
 */
function cleanMedia(m: unknown, files: Record<string, RoomFile>): CardMedia | null {
  if (!isObj(m)) return null;
  const secs = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.min(v, 86_400) : undefined);
  const start = secs(m.start);
  const end = secs(m.end);
  const times = { ...(start !== undefined ? { start } : {}), ...(end !== undefined ? { end } : {}) };
  const name = typeof m.name === 'string' && cleanName(m.name, 100) ? { name: cleanName(m.name, 100) } : {};
  if (m.kind === 'embed') {
    const url = cardLink(m.url);
    const site = EMBED_SITES.find((x) => x === m.site);
    return url && site ? { kind: 'embed', site, url, ...times } : null;
  }
  const kind = MEDIA_KINDS.find((k) => k === m.kind);
  if (!kind) return null;
  if (m.missing === true) return { kind, missing: true };
  if (m.pending === true) return { kind, pending: true };
  if (m.file !== undefined) {
    if (!isFileId(m.file)) return null;
    const f = files[m.file];
    if (!f) return { kind, pending: true };
    // Its kind and type are the stored file's own. (A GIF sent as a video: only a stored video.)
    const gif = m.gif === true && f.mime.startsWith('video/') ? { gif: true as const } : {};
    return { kind: MEDIA_KINDS.find((k) => f.mime.startsWith(`${k}/`)) ?? kind, file: m.file, mime: f.mime, ...times, ...name, ...gif };
  }
  const url = cardLink(m.url);
  return url ? { kind, url, ...times, ...name } : null;
}

/** (A link a card may carry: shared with the app and the phone page.) */
export { cardLink };

/**
 * A card as the phone it was sent to sees it: never who else it went to, only whether it went to others too (shared).
 * team: everyone on the phone's team sees it.
 */
function phoneCard(c: HostCard, team: boolean): PhoneCard {
  return {
    id: c.id,
    open: c.open,
    ...(c.role ? { role: c.role } : {}),
    ...(c.hint ? { hint: c.hint } : {}),
    ...(c.title ? { title: c.title } : {}),
    ...(c.text ? { text: c.text } : {}),
    ...(c.media?.length ? { media: c.media } : {}),
    ...(c.tap === false ? { tap: false } : {}),
    ...(team ? { team: true } : {}),
    // (Never who else: only that it isn't this phone's alone.)
    ...(c.shared || c.to.length > 1 ? { shared: true } : {}),
  };
}
