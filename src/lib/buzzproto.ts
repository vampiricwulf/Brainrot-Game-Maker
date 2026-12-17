/**
 * Remote buzzers: the messages between the host (this app), the buzzer room (a Cloudflare Worker + Durable Object,
 * see buzzer/) and players' phones. JSON over WebSocket, one room per game, addressed by a 4-letter code.
 *
 * Who decides what:
 * - The host owns the game: seats (the players), whether buzzers are open, the clue text phones may see, who is locked
 *   out, scores. It sends its whole HostState whenever that changes; the room keeps the latest one.
 * - The room owns the race: while armed, the seat that reacted fastest to the BUZZ! light on its own phone wins (each
 *   phone measures its reaction time; the room checks it against that phone's round trip and collects buzzes for a
 *   short grace window before deciding). It moves to 'answering' on its own (so a second buzz can never also win),
 *   tells the host, and the host follows.
 * - Phones only ever see phoneView(): never answers (until one is on screen: shownAnswer), notes, media or other
 *   players' tokens, except the private cards the
 *   host sent to that phone (HostState.cards). A card holds whatever the host put on it, the answer included if the host
 *   put it there.
 *
 * This file is shared by the app and the Worker (buzzer/ imports it), so it has no app imports.
 */

export const BUZZ_PROTOCOL = 1;

/**
 * The phone page's own version, sent with a join or a request to join (PhoneMsg `page`), so the room knows what each
 * phone can read. Bump it when the page needs a field an older page can't read: the room keeps giving an older page
 * the fields it reads. Pages from before send none: read as 1. 2: the page reads `result` (PhoneView.result), and the room
 * gives it none of the old verdict fields (PhoneView.verdict, an answer's `verdict`). 3: the page reads who passed and
 * whether a pass is final (PhonePass.who, n, of, final).
 */
export const PHONE_PAGE = 3;
/** The highest page number the room takes (a phone saying more is read as 1). */
export const PHONE_PAGE_MAX = 99;

/**
 * What this room can do beyond protocol 1 (the welcome lists them; a room from before lists none). 'teams': seats can be
 * teams that several phones join (HostState.teams). 'wagers': players send their Daily Double or Final wager from
 * their phone (HostState.wager), and only the host hears the amount. 'free': the host can free a seat without blocking
 * anyone (kick with block: false), for a player who came back on another phone. 'color': a seated phone asks for another
 * colour (PhoneMsg 'color'), passed on to the host, which takes it when it's free (HostState.colorPick). 'answers':
 * everyone types an answer to the clue on their phone, and only the host sees it (HostState.answers). 'cards': private
 * cards the host sent (HostState.cards), the greyed lobby (status.off), the late rule with Member.teamAt, cardSeen,
 * cardsLate and a card's `shared`.
 * 'files': card files over HTTP (POST and GET /api/rooms/:code/files); listed only while the server takes files.
 * 'gifs': a card's file can be a GIF sent as a looping video (CardMedia `gif`), which phones show like the GIF.
 * 'choices': a ✍ round's multiple choices (AnswerAsk.choices); phones pick one (PhoneMsg 'answer' with `pick`).
 * 'pass': players may pass on an ordinary buzz-in clue (HostState.pass, PhoneMsg 'pass'); the host hears who passed.
 * 'sheets': each seat's own tokens and stats (HostState.sheets), which only that seat's phones see (PhoneView.sheet).
 * 'results': each seat's latest result in one field for every kind of ruling (HostState.results, PhoneView.result), with
 * the fields that came with it: an answer seat's `closed` on its phone (PhoneAnswer.closed), how many seats placed
 * (PhoneView.final.of) and the seats not in the question (HostState.notIn). The app sends none of them to a room that
 * doesn't list it (an older room would drop them).
 * 'passfinal': a pass can be final (PassAsk.final), every phone is told who passed (PhonePass.who, n, of), and the host
 * takes one pass back (HostMsg 'unpass').
 */
export const ROOM_FEATURES = [
  'teams',
  'wagers',
  'free',
  'color',
  'answers',
  'cards',
  'files',
  'gifs',
  'choices',
  'pass',
  'sheets',
  'results',
  'passfinal',
] as const;
export type RoomFeature = (typeof ROOM_FEATURES)[number];

/**
 * The phones' status line before the game: ▶ Play's pre-game, and the room kept open in the editor. A phone that has
 * only seen these when the room closes never saw the game start (it's told the room closed, not that the game is over).
 */
export const STARTS_SOON = 'The game starts soon';
export const SETTING_UP = 'The host is setting up — hang on';

/** Cards in the host's state at most, and how big they may be together (JSON bytes; over it, media go first, then cards). */
export const CARDS_MAX = 8;
export const CARDS_BYTES = 12 * 1024;
/** A card's id, and a team member id in its `to` (characters). */
export const CARD_ID_MAX = 100;
export const CARD_MEMBER_MAX = 64;
/** Recipients (`to` entries) per card. */
export const CARD_TO_MAX = 64;
/** A card's lines (characters). */
export const CARD_ROLE_MAX = 24;
export const CARD_HINT_MAX = 200;
export const CARD_TITLE_MAX = 80;
export const CARD_TEXT_MAX = 1000;
/** Pictures, videos, sounds and embeds per card. */
export const CARD_MEDIA_MAX = 6;
/** A link on a card (https only, no user name or password). */
export const CARD_LINK_MAX = 2048;

/**
 * A link a card may carry, tidied: https only, at most CARD_LINK_MAX characters, with no user name or password; null
 * if not. The app checks it before sending, the room again (cleanState), and the phone once more before loading it.
 */
export function cardLink(s: unknown): string | null {
  if (typeof s !== 'string' || !s || s.length > CARD_LINK_MAX) return null;
  try {
    const u = new URL(s.trim());
    return u.protocol === 'https:' && !u.username && !u.password && u.href.length <= CARD_LINK_MAX ? u.href : null;
  } catch {
    return null;
  }
}
/**
 * Up to three short words show huge on a card, so a secret word can be read at arm's length: its title, or its words
 * when it has no title. The phone's card panel and the editor's 📱 preview both use it, so they agree.
 */
export function bigWords(s: string | undefined): boolean {
  const t = (s ?? '').trim();
  return !!t && t.length <= 30 && !/\n/.test(t) && t.split(/\s+/).length <= 3;
}
/** Sites whose player a card may embed (the phone builds the frame from the link, see links.ts playerFor). */
export const EMBED_SITES = ['youtube', 'drive', 'streamable'] as const;

/**
 * Card files ('files'): how big each may be, and how much a room holds. Each buzzer server sets its own (FILE_MB and
 * ROOM_FILES_MB in buzzer/wrangler.jsonc) and says so: the host's welcome (`limits`) and GET /api/health (`files`). A room
 * stores and sends a file a 1 MB piece at a time, so a big one takes no more of its memory than a small one; what each
 * costs the server is measured in buzzer/README.md, "Card files". MB here are MiB (1024 × 1024 bytes).
 */
const MiB = 1024 * 1024;
/** Card file limits a buzzer server tells the app: the most bytes a file, the most bytes a room holds, the most files. */
export interface FileLimits {
  fileBytes: number;
  roomBytes: number;
  roomFiles: number;
}
/** Files a room holds at most (the same on every server). */
export const ROOM_FILES_MAX = 32;
/** What a server that doesn't say takes (every buzzer server before they said). */
export const OLD_FILE_LIMITS: FileLimits = { fileBytes: 16 * MiB, roomBytes: 64 * MiB, roomFiles: ROOM_FILES_MAX };
/**
 * The server's defaults (buzzer/wrangler.jsonc has the same), and the app's guess before a server has said: just under
 * what Cloudflare's free plan allows (a request body of 100,000,000 bytes, 1 GB a Durable Object).
 */
export const DEFAULT_FILE_LIMITS: FileLimits = { fileBytes: 90 * MiB, roomBytes: 900 * MiB, roomFiles: ROOM_FILES_MAX };
/** The most ids a 'files' message may list (more than a room holds now, so a server can raise roomFiles). */
export const FILES_LIST_MAX = 1024;
/** Over this, phones on mobile data may wait a while for a file (the app's note, not a limit). */
export const SLOW_FILE_BYTES = 16 * MiB;
/**
 * A room's 429 to an upload while it takes 2 already (another window's, or one stopped that it hasn't heard stop yet):
 * over in a moment, unlike the budget's 429s, so the app tries again.
 */
export const UPLOADS_BUSY = 'The buzzer room is taking another file: try again in a moment';

/** Limits a server sent, checked (whole numbers of bytes up to 2^40, a file no bigger than a room), or null. */
export function parseFileLimits(x: unknown): FileLimits | null {
  if (typeof x !== 'object' || !x) return null;
  const { fileBytes, roomBytes, roomFiles } = x as Record<string, unknown>;
  const bytes = (n: unknown): n is number => Number.isSafeInteger(n) && (n as number) > 0 && (n as number) <= 2 ** 40;
  if (!bytes(fileBytes) || !bytes(roomBytes) || fileBytes > roomBytes) return null;
  if (!Number.isSafeInteger(roomFiles) || (roomFiles as number) < 1 || (roomFiles as number) > FILES_LIST_MAX) return null;
  return { fileBytes, roomBytes, roomFiles: roomFiles as number };
}

/** A limit in MB, as people read it: "16 MB", "0.5 MB", "2,000 MB" (MiB, rounded down to one decimal). */
export function mbText(bytes: number): string {
  const mb = Math.floor((bytes / MiB) * 10) / 10;
  return mb > 0 ? `${mb.toLocaleString('en-US')} MB` : `${Math.floor(bytes / 1024).toLocaleString('en-US')} KB`;
}

/** The types a card file may have. No SVG, no HTML. */
export const FILE_TYPES = [
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
  'video/mp4',
  'video/webm',
  'audio/mpeg',
  'audio/ogg',
  'audio/wav',
  'audio/mp4',
] as const;
/** A card file's id: the SHA-256 of its bytes, as 64 lowercase hex digits. */
export const isFileId = (s: unknown): s is string => typeof s === 'string' && /^[0-9a-f]{64}$/.test(s);

/** A file's type as the room takes it (other names browsers use for the same types too), or null when it isn't taken. */
export function fileType(raw: string | null | undefined): (typeof FILE_TYPES)[number] | null {
  const t = (raw ?? '').split(';')[0].trim().toLowerCase();
  const alias: Record<string, (typeof FILE_TYPES)[number]> = {
    'image/jpg': 'image/jpeg',
    'audio/mp3': 'audio/mpeg',
    'audio/x-wav': 'audio/wav',
    'audio/wave': 'audio/wav',
    'audio/vnd.wave': 'audio/wav',
    'audio/x-m4a': 'audio/mp4',
    'audio/m4a': 'audio/mp4',
  };
  if (alias[t]) return alias[t];
  return (FILE_TYPES as readonly string[]).includes(t) ? (t as (typeof FILE_TYPES)[number]) : null;
}

/** The biggest wager a phone may send (and a seat's max the room passes on). */
export const WAGER_MAX = 1_000_000_000;
/** The longest answer a phone may type (characters, a line break counting as one). */
export const ANSWER_MAX = 200;
/** The most lines a typed answer keeps (cleanAnswer): the rest join its last one. */
export const ANSWER_LINES = 8;
/** A ✍ round's multiple choices: at most CHOICES_MAX (2 at least), each at most CHOICE_MAX characters. */
export const CHOICES_MAX = 6;
export const CHOICE_MAX = 80;
/** A choice's id (characters). */
export const CHOICE_ID_MAX = 64;
/** The most of a clue's text phones get (UTF-16 units, as the room counts them; cut with "…", see clipUnits). */
export const CLUE_TEXT_MAX = 1000;

/** A team member's name, as typed on their phone (characters). */
export const MEMBER_NAME_MAX = 24;

/** Phones a buzzer room holds at once, not counting idle ones without a seat (see Full rooms in buzzer/src/room.ts). */
export const MAX_PHONES = 24;

/** A kicked phone can't take that seat again for this long (the host can ↩ Let it back sooner). */
export const KICK_BLOCK_MS = 2 * 60_000;

/** Room codes: consonants only (no words, no 0/O or 1/I mix-ups). */
export const ROOM_ALPHABET = 'BCDFGHJKLMNPQRSTVWXZ';
export const ROOM_CODE_LENGTH = 4;
export const isRoomCode = (s: string): boolean => new RegExp(`^[${ROOM_ALPHABET}]{${ROOM_CODE_LENGTH}}$`).test(s);

/** A player's place in the game. id is the game's player id; it is never a credential (seat tokens are). */
export interface Seat {
  id: string;
  name: string;
  /** CSS colour (#rrggbb). */
  color: string;
}

/**
 * - lobby: no clue open (the board, between rounds, before the game). Phones show their name and score.
 * - closed: a clue is open but buzzers aren't armed yet (the host is reading). A buzz now is early.
 * - armed: buzzers are open; the fastest buzz wins.
 * - answering: someone is answering (answering is set; null while a tie waits on the host); others wait.
 */
export type BuzzPhase = 'lobby' | 'closed' | 'armed' | 'answering';

/** Everything the host tells the room. Sent whole on every change (it is small). */
export interface HostState {
  title: string;
  seats: Seat[];
  /** Phones may ask to join as a player not in the game; the host accepts or rejects them. */
  allowNew: boolean;
  phase: BuzzPhase;
  /**
   * Goes up by one every time the buzzers are armed; a buzz names the arm it was for, so a stale one never counts.
   * To reopen the buzzers (after a wrong answer too) the host always sends a new armId: 'armed' with the armId of a
   * race the room already decided keeps that winner ('answering'), since the host just hadn't seen the buzz yet.
   */
  armId: number;
  /**
   * While closed/armed/answering (and with answers asked for, or a Daily Double's wager, its text empty until the
   * question shows): what phones show of the clue. Question text only, never the answer.
   */
  clue?: { text: string; caption?: string } | null;
  /** The seat answering (phase 'answering'). */
  answering?: string | null;
  /** After a tie: the order the tied seats rolled in (answering first); they go first in the queue in this order. */
  rollOrder?: string[];
  /** Seats that can't buzz on this clue (they already missed it). */
  lockedOut: string[];
  /** A buzz while 'closed' locks that phone out for this long once the buzzers open (0 = no penalty). */
  earlyLockMs: number;
  scores: Record<string, number>;
  // ---- Added later (all optional: an older room drops them, an older app leaves them out) ----
  /** The clue is over (answered right): phones say so instead of "Get ready". by: who got it. Only with 'closed'. */
  done?: { by?: string | null } | null;
  /**
   * A short line for the phones when there's no buzzing (a Daily Double, a Final, an RPG round, the host setting up…).
   * The seats in `seats` see `seatsText` instead (the Daily Double's player: "Daily Double — you're up!").
   */
  status?: {
    text: string;
    seats?: string[];
    seatsText?: string;
    /** Added with 'cards': nobody buzzes now. Phones in the lobby grey the button and show text (or seatsText) as its big line. */
    off?: boolean;
    /** Added with 'cards': the small line under it, for everyone (sub) and for `seats` (seatsSub). */
    sub?: string;
    seatsSub?: string;
    /**
     * Added later: a second group of seats with a pair of lines of its own, as `seats` has (a partner race: the picker's
     * "✏️ You're drawing!" while the others' phones say "🎯 Race to guess!"). A seat in both sees `seats`' lines. An
     * older room drops it: those seats see `text`.
     */
    also?: { seats: string[]; text: string; sub?: string };
  } | null;
  /** The points symbol ("$"), for the scores phones show. */
  currency?: string;
  /** 🔒 Seats locked: nobody new takes a seat or asks to join; only phones with a seat's token come back. */
  locked?: boolean;
  /**
   * Teams: each seat is a team. Any number of phones join one (each with its own name), and any of them buzzes for it:
   * the team's first buzz counts (one place in the queue per team), a lock-out locks the whole team. allowNew is off.
   */
  teams?: boolean;
  /**
   * The host is taking wagers (a Daily Double, a Final): the seats in it can send theirs from their phone while `open`.
   * Amounts stay between the host, the room and that seat's own phones: phoneView() gives each phone its own only.
   */
  wager?: WagerAsk | null;
  /** The game is over (its final scores are up): phones say where they came (PhoneView.final). */
  over?: boolean;
  /**
   * With `over`: a tiebreaker (the roll-off, the tiebreaker clue) settled a tie for first. That seat came 1st on its own,
   * and the seats it tied with share 2nd (as the end screen ranks them).
   */
  winner?: string;
  /** Players may pick their own colour on their phone (not teams: a team's colour is the host's). */
  colorPick?: boolean;
  /** The clue's answer is on screen: no more buzzes, not even to get in line. */
  answerShown?: boolean;
  /**
   * Everyone answers this clue on their phone (a ✍ clue): the seats in it type theirs while `open`. The words go to the
   * host only: phoneView() gives each phone its own seat's.
   */
  answers?: AnswerAsk | null;
  /**
   * Added later ('cards'): the private cards the host sent, which only the phones they were sent to see (phoneView's
   * `cards`). Only ever what the host sent by hand; a card holds whatever the host put on it.
   */
  cards?: HostCard[] | null;
  /**
   * Added later ('pass'): players may pass on this clue (an ordinary buzz-in one: never one everyone must play). `id`
   * names this round of passes: a new id (the clue opened again, ↺ Reset) starts over, the id before it again (an Undo
   * of ↺ Reset) brings back who passed in that round, and none forgets them. The room
   * keeps who passed (PhoneMsg 'pass'), tells the host ('passes') and keeps a passed seat from buzzing until it takes
   * the pass back. Passing is open while the clue is (closed, armed or answering), until it's answered right or its
   * answer shows.
   */
  pass?: PassAsk | null;
  /**
   * Added later: each seat's latest result: how the host judged it on the open buzz-in clue (✔ / ✘, and the points it
   * gave or took), from the moment it's judged, or where 🏅 Rank placed it (until another tile opens, also off a clue);
   * an Undo takes it away. phoneView() gives each phone its own seat's only.
   */
  verdicts?: Record<string, AnswerVerdict> | null;
  /**
   * Added later ('sheets'): each seat's own tokens and stats as its phone may see them (phonesheet.ts): never a host-only
   * one. phoneView() gives each phone its own seat's only. Left out when no seat has any (a game of points alone).
   */
  sheets?: Record<string, SheetRow[]> | null;
  /**
   * Added later: the host's countdown while answers or wagers are asked for on phones (a ✍ clue, the Final), so a
   * player looking down at their phone sees the time left. It only informs: nothing locks at 0 (the host decides when
   * answers lock).
   */
  timer?: PhoneTimer | null;
  /**
   * Added later: the host covered the screen (⬛ Be right back) mid-clue or while asking for answers or wagers: everything waits.
   * No buzz counts (none is early either: no penalty), and no answer, wager or pass is taken, though the rounds stay
   * open. The host sends the buzzers closed meanwhile (an older room still takes no buzz in the race), and opens them
   * with a new armId after it.
   */
  held?: boolean;
  /**
   * Added later: ⬛ Be right back is up, in any phase (between clues too): the cover card's words, as the stream shows
   * them (`stream.coverText`, else "Be right back"). Its phones show those words, paused, till it comes off. Sent only
   * to a room that takes results (`'results'` in welcome.features); `held` goes along as before, for what waits.
   */
  cover?: string;
  /**
   * Added later: the answer's words, once the answer is on screen (a clue's after 👁 Reveal answer, the Final's from its
   * answer on through the reveals): never before. Phones show "Answer: …" under the question.
   */
  shownAnswer?: string;
  /**
   * Added later: 🔔 Test the buzzers, a practice race before the game (no points). The room runs it as any race; phones
   * say it's a test ("You were first!", "Ann was first"), not that someone is answering.
   */
  practice?: boolean;
  /**
   * Added later ('results'): each seat's latest result, for every kind of ruling (SeatResult: buzz-in, ✍, a Daily
   * Double, the Final, a partner clue, a 🏅 place…), once the stream shows it; an Undo takes it away. phoneView() gives
   * each phone its own seat's only. The old fields (`verdicts`, an answer seat's `verdict`, a Daily Double's
   * `status.seatsText`) still go along, for phone pages from before.
   */
  results?: Record<string, SeatResult> | null;
  /**
   * Added later ('results'): the seats not in the question on now (a tiebreaker's untied players): their phones say
   * they're not in this one (PhoneView you.notIn) rather than that they had their go.
   */
  notIn?: string[];
}

/**
 * HostState.timer: running, when it ends on the room's clock (endsAt, ms: the host works it out with its offset to the
 * room's clock, as phones do for lockedUntil); paused, how long it has left (left, ms; 0: time's up).
 */
export type PhoneTimer = { endsAt: number } | { left: number };

/**
 * HostState.pass: this clue takes passes, for the round of passes `id`. final (added later, 'passfinal'): a pass can't
 * be taken back by the phone (the host still can: HostMsg 'unpass').
 */
export interface PassAsk {
  id: string;
  final?: true;
}

/** A seat that passed (teams: the member who passed for it, called by), as the room tells the host. */
export interface PassedSeat {
  seatId: string;
  by?: string;
}

/** A card for some phones only (a partner clue's, one the host sent…). */
export interface HostCard {
  /**
   * A new id is a new card: phones seated, joined to the team or moved onto it after the room first saw the id don't
   * get it (the late rule), so the host sends it again under a new id for them.
   */
  id: string;
  /** Who gets it: whole seats (every phone on a team), one person on a team (member), or a team except some people. */
  to: CardTo[];
  /** false: the answer is on screen ("The answer's on screen"); the card stays. */
  open: boolean;
  /** "Describer" */
  role?: string;
  /** "Describe it to Ann: don't say what's on it!" */
  hint?: string;
  title?: string;
  text?: string;
  media?: CardMedia[];
  /** Behind "Tap to see" (default true). */
  tap?: boolean;
  /**
   * The same card went to others than `to` too (the app sends one card per part, each with its own lines): its phones
   * say it isn't theirs alone. The room sets it too when `to` names more than one.
   */
  shared?: boolean;
}

export interface CardTo {
  seat: string;
  /** Teams: only this member of the team (their id; not a credential). */
  member?: string;
  /** Teams: everyone on the team but these members. */
  except?: string[];
}

/**
 * A picture, video, sound or embed on a card. An https link (a GIF is an image) or a site's player; with 'files', a
 * file the host uploaded to the room (`file`: its id), one still on its way (`pending`), or one that won't come
 * (`missing`: "the host will show you this"). gif (added later, 'gifs'): a GIF sent as a video (the 🗜 copy the app
 * made of it): the phone shows it like a GIF, looping and silent.
 */
export type CardMedia =
  | { kind: 'image' | 'video' | 'audio'; url: string; start?: number; end?: number; name?: string }
  | { kind: 'embed'; site: (typeof EMBED_SITES)[number]; url: string; start?: number; end?: number }
  | { kind: 'image' | 'video' | 'audio'; file: string; mime: string; start?: number; end?: number; name?: string; gif?: true }
  | { kind: 'image' | 'video' | 'audio'; pending: true }
  | { kind: 'image' | 'video' | 'audio'; missing: true };

/** A card as the phone it was sent to sees it. */
export interface PhoneCard {
  id: string;
  open: boolean;
  role?: string;
  hint?: string;
  title?: string;
  text?: string;
  media?: CardMedia[];
  tap?: boolean;
  /** Everyone on this phone's team sees it. */
  team?: boolean;
  /** It went to others too (never who: a phone isn't told who else got a card). */
  shared?: boolean;
}

/** HostState.answers: whose answers are taken, for which clue. */
export interface AnswerAsk {
  /** Names this round of answers: a new id starts over (the room forgets what phones sent for another). */
  id: string;
  /** Phones may send (or change) theirs; false: locked (the answer is on screen). */
  open: boolean;
  /**
   * got: the last answer (its `n`) the host took from this seat: one sent while the host was away comes again only if newer.
   * Added later: closed, the host has judged this seat's answer (it can't be changed now, as if locked). verdict (added
   * later): the verdict on this seat (right, and the points it gave or took): the Final's once the stream shows it, a ✍
   * clue's once it's judged.
   */
  seats: { id: string; got?: number; closed?: true; verdict?: AnswerVerdict }[];
  /** Added later ('choices'): 2 to CHOICES_MAX choices to pick from instead of typing (never which one is right). */
  choices?: { id: string; text: string }[];
  /**
   * Added later: this host takes words typed and not sent, marked as sent automatically (unfinished): a phone sends
   * them when its countdown runs out, and as the answers lock (PhoneMsg 'answer' with `auto`, taken AUTO_GRACE_MS after
   * the lock). Left out (a host from before): the room takes none, and a phone sends none.
   */
  autoSend?: true;
}

/**
 * Why a phone sent its words by itself (PhoneMsg 'answer' `auto`): 'time', as its countdown ran out (the host's clock
 * at 0, the box still open); 'lock', as it heard the answers lock (the host showed the answer, or judged), whether the
 * clock had run out before or not: those are the words as they are then.
 */
export type AutoSent = 'time' | 'lock';
/** How long after the answers lock the room still takes a phone's words sent by itself (`auto`: it hears of the lock late). */
export const AUTO_GRACE_MS = 3000;

/**
 * A seat's latest result, as its phones are told once the stream shows it: how its answer was judged (right or not) and
 * the points, or (added later) where 🏅 Rank placed it (`place`, 1st on, with no `right`) and its placement points.
 * `extra` (added later): what changed on its score plate in the same step, as the stream's pop says it ("🎟 +1",
 * "Mario +1"; never a host-only counter or a secret item). `key` (added later): which ranking placed it, so one
 * placing the seat the same again is new to its phone. An older phone reads only `right` and `delta`.
 */
export interface AnswerVerdict {
  right?: boolean;
  delta: number;
  place?: number;
  extra?: string[];
  key?: string;
}
/** At most this many `extra` parts, each at most VERDICT_EXTRA_LEN characters (the room drops the rest). */
export const VERDICT_EXTRA_MAX = 3;
export const VERDICT_EXTRA_LEN = 60;

/**
 * What was ruled on, for a seat's result (SeatResult). Load-bearing: the big line's words go by it (`partner`: "✔ Got it!"
 * / "✘ Missed"; `place`: the medal) and so does the phone's Daily Double branch, so cleanResult keeps it. The small
 * line goes by what's on (an answer, a wager, the status), not by the kind. ('question' and 'tiebreak' are taken from
 * the start, so a pop-up question and the tiebreaker add no protocol.)
 */
export const RESULT_KINDS = ['buzz', 'typed', 'dd', 'final', 'partner', 'place', 'question', 'tiebreak'] as const;
export type ResultKind = (typeof RESULT_KINDS)[number];

/** A seat's latest result (AnswerVerdict widened): what was ruled on, and `key`, which ruling (a new key is new to the phone: one nudge). */
export interface SeatResult extends AnswerVerdict {
  kind: ResultKind;
  key: string;
}
/** A result's key at most (characters). */
export const RESULT_KEY_MAX = 100;
/** ⬛ Be right back's words on the phones (HostState.cover) at most (characters). */
export const COVER_TEXT_MAX = 80;

/**
 * A seat's result as the room takes it from the host (HostState.verdicts): whole points, and right or wrong, or a place
 * (1st to 999th) with no right; its `extra` only as short strings, its `key` as a short one. Anything else: none.
 */
export function cleanVerdict(v: unknown): AnswerVerdict | undefined {
  if (typeof v !== 'object' || v === null) return undefined;
  const x = v as Record<string, unknown>;
  if (!Number.isSafeInteger(x.delta)) return undefined;
  const place = Number.isSafeInteger(x.place) && (x.place as number) >= 1 && (x.place as number) <= 999 ? (x.place as number) : undefined;
  if (typeof x.right !== 'boolean' && !place) return undefined;
  const extra = Array.isArray(x.extra)
    ? x.extra
        .filter((s): s is string => typeof s === 'string' && !!s.trim())
        .slice(0, VERDICT_EXTRA_MAX)
        .map((s) => clip(s, VERDICT_EXTRA_LEN))
    : [];
  return {
    ...(typeof x.right === 'boolean' ? { right: x.right } : {}),
    delta: x.delta as number,
    ...(place ? { place } : {}),
    ...(extra.length ? { extra } : {}),
    ...(typeof x.key === 'string' && x.key && x.key.length <= 100 ? { key: x.key } : {}),
  };
}

/**
 * A seat's result as the room takes it from the host (HostState.results): a verdict as cleanVerdict takes it, its kind
 * one of RESULT_KINDS and its key 1 to RESULT_KEY_MAX characters. Anything else: none.
 */
export function cleanResult(v: unknown): SeatResult | undefined {
  const base = cleanVerdict(v);
  if (!base) return undefined;
  const x = v as Record<string, unknown>;
  const kind = RESULT_KINDS.find((k) => k === x.kind);
  if (!kind || typeof x.key !== 'string' || !x.key || x.key.length > RESULT_KEY_MAX) return undefined;
  return { ...base, kind, key: x.key };
}

/**
 * One line of a seat's sheet on its phone (HostState.sheets, PhoneView.sheet): a token ("🎟 Tickets 3", "⛑ Helmet ×2 (1
 * worn)", "Mario") or a stat ("Class: Bard"). `name`: the token's or stat's name ("The Boss: HP" for an opponent's).
 * `value`: what it is now, as words ("3", "7 / 10" for a bar, "Yes", "Bard"; "" for a one-of-a-kind token, which is held
 * or not). `symbol`: a token's emoji, if it has one. `qty`: a token's count as a whole number (when it is one, 0 to
 * SHEET_QTY_MAX); `worn`: how many of them its holder wears (1 or more). `thing`: a token held like a thing (a Potion, a
 * Helmet), said "×2" rather than as a plain count. `group: 'game'`: the game's or an opponent's token everyone sees
 * (🏦 Pot, 👹 Boss HP), listed after the seat's own. `holder`: a 🔒 holder-only token or stat, as the show has it now
 * (one shown on the plates mid-show is everyone's, and loses it): the phone marks it "🔒 only you" and keeps it off the
 * line under the name, which a neighbour can read (tokens spec §8). Older phones ignore it.
 */
export interface SheetRow {
  kind: 'token' | 'stat';
  name: string;
  value: string;
  symbol?: string;
  qty?: number;
  worn?: number;
  thing?: true;
  group?: 'game';
  holder?: true;
}
/** Rows per seat at most, and how big every seat's sheet may be together (UTF-8 bytes as JSON: see cleanSheets). */
export const SHEET_ROWS_MAX = 40;
export const SHEETS_BYTES = 8 * 1024;
/** A sheet row's name, value and symbol at most (characters), and the biggest count it carries as a number. */
export const SHEET_NAME_MAX = 40;
export const SHEET_VALUE_MAX = 60;
export const SHEET_SYMBOL_MAX = 4;
export const SHEET_QTY_MAX = 999_999;

/** A whole number from 0 to SHEET_QTY_MAX, else none. */
const sheetCount = (v: unknown): number | undefined =>
  Number.isSafeInteger(v) && (v as number) >= 0 && (v as number) <= SHEET_QTY_MAX ? (v as number) : undefined;

/** One sheet row rebuilt from the fields a row has (strings clipped, counts whole), or none when it isn't one. */
export function cleanSheetRow(v: unknown): SheetRow | undefined {
  if (typeof v !== 'object' || v === null) return undefined;
  const x = v as Record<string, unknown>;
  if ((x.kind !== 'token' && x.kind !== 'stat') || typeof x.name !== 'string' || !x.name.trim() || typeof x.value !== 'string') return undefined;
  const symbol = typeof x.symbol === 'string' && x.symbol.trim() ? clip(x.symbol.trim(), SHEET_SYMBOL_MAX) : undefined;
  const qty = sheetCount(x.qty);
  const worn = sheetCount(x.worn);
  return {
    kind: x.kind,
    name: clip(x.name.trim(), SHEET_NAME_MAX),
    value: clip(x.value, SHEET_VALUE_MAX),
    ...(symbol ? { symbol } : {}),
    ...(qty !== undefined ? { qty } : {}),
    ...(worn ? { worn } : {}),
    ...(x.kind === 'token' && x.thing === true ? { thing: true as const } : {}),
    ...(x.group === 'game' ? { group: 'game' as const } : {}),
    ...(x.holder === true ? { holder: true as const } : {}),
  };
}

/** A value's size as JSON, in UTF-8 bytes (as the room measures what the host sends). */
const jsonBytes = (v: unknown): number => new TextEncoder().encode(JSON.stringify(v)).length;

/**
 * Seats' sheets as the room takes them from the host (HostState.sheets), and as the host sends them: only the seats in
 * `seatIds`, each row rebuilt (cleanSheetRow), at most SHEET_ROWS_MAX rows a seat and SHEETS_BYTES (UTF-8, as JSON) in
 * all. The share goes to the seats given a sheet (an array, even an empty one: the host gives one to every seat with a
 * connected phone, sheetsFor), not to every seat in the game, so a small room or a big game with few phones in gets
 * useful sheets. Each of them gets an even share, its last rows left out past it (the game's and opponents' tokens go
 * first, then its stats): no seat goes without while another has all of its own, and what a seat keeps goes by its own
 * rows and how many seats have a phone, never by what the others' (private) sheets hold. Every seat given a sheet keeps
 * one, an empty one too (none of its rows, or all of them left out past its share), so the seats that hold nothing
 * look like the rest and a seat's sheet never goes when another's holder drops or spends their last: cleaning again
 * (the host's hostState, then the room) has the same seats, so it leaves out nothing more. None when no seat was given
 * a sheet.
 */
export function cleanSheets(v: unknown, seatIds: readonly string[]): Record<string, SheetRow[]> | undefined {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return undefined;
  const x = v as Record<string, unknown>;
  const out: Record<string, SheetRow[]> = {};
  /** The seats given a sheet (public: those with a phone), whether or not theirs has a row: the share goes by them. */
  const given = new Set<string>();
  for (const id of seatIds) {
    if (!Object.hasOwn(x, id) || given.has(id) || !Array.isArray(x[id])) continue;
    given.add(id);
    const rows = (x[id] as unknown[])
      .slice(0, SHEET_ROWS_MAX * 4)
      .map(cleanSheetRow)
      .filter((r): r is SheetRow => !!r)
      .slice(0, SHEET_ROWS_MAX);
    out[id] = rows;
  }
  const ids = Object.keys(out);
  if (!ids.length) return undefined;
  // (Each seat's share, by the seats given a sheet (public), not those that turned out to have rows: its id, its rows
  // and the commas between them count. Every seat that keeps rows is among them, so the total stays within SHEETS_BYTES.
  // A seat trimmed to nothing keeps its empty sheet.)
  const share = Math.floor((SHEETS_BYTES - 2) / Math.max(1, given.size)) - 1;
  for (const id of ids) {
    const rows = out[id];
    while (rows.length && jsonBytes({ [id]: rows }) - 2 > share) rows.pop();
  }
  return out;
}

/** An answer a phone sent, as the room keeps it (per seat: a team's newest, whoever on it sent it). */
export interface SentAnswer {
  text: string;
  /** Counts up per seat: the host takes each once. */
  n: number;
  /** Teams: the member who sent it (id) and their name. */
  member?: string;
  by?: string;
  /** Added later: when the room took it (a phone seated after the answers began sees only what it sent since). */
  at?: number;
  /** Added later ('choices'): the choice picked (its id; `text` is its words). */
  pick?: string;
  /** Added later: the words were typed and not sent; the phone sent them by itself (AnswerAsk.autoSend), and why. */
  auto?: AutoSent;
}

/** Answers, as one phone sees them: its own seat's only. */
export interface PhoneAnswer {
  id: string;
  open: boolean;
  /** This phone's seat is in it. */
  mine: boolean;
  /** What this seat sent (teams: whoever on it sent it last). */
  text?: string;
  by?: string;
  byYou?: boolean;
  /**
   * Added later: an answer is in, but this phone doesn't see it (it took its seat, or joined its team, after the answers
   * began). Sending one replaces it.
   */
  hidden?: boolean;
  /** Added later ('choices'): the choices to pick from (only for a seat in it), and the one this seat picked. */
  choices?: { id: string; text: string }[];
  pick?: string;
  /** Added later: this seat's verdict, once the stream shows it (AnswerAsk's seats). */
  verdict?: AnswerVerdict;
  /** Added later ('results'): the host judged this seat's answer (AnswerAsk's seats): it's locked, as if the round were. */
  closed?: true;
  /** Added later: the host takes words typed and not sent (AnswerAsk.autoSend): send them when time runs out, and at the lock. */
  autoSend?: true;
  /** Added later: what this seat has was sent by a phone by itself, unfinished (SentAnswer.auto), and why. */
  auto?: AutoSent;
  /**
   * Added later (the room adds it): the answers open, this seat's in: the others in the round whose answer the host
   * hasn't had yet (names only, in the round's order, from AnswerAsk's `got`), whom the answer waits on. Only seats
   * with a phone (a player who answers out loud never sends one). Not with choices.
   */
  waiting?: string[];
}

/** HostState.wager: who is wagering, and on what. */
export interface WagerAsk {
  /** Names this round of wagers: a new id starts over (the room forgets what phones sent for another). */
  id: string;
  kind: 'dd' | 'final';
  /** Phones may send (or change) their wager; false: locked (the question is up), phones see what was locked in. */
  open: boolean;
  /** The host holds wagers to each seat's max: a phone's wager over it is refused. Left out: the max is only shown. */
  limit?: boolean;
  seats: WagerSeat[];
  /**
   * Added later: a Daily Double's wager goes on stream as its question opens (⚖ Show the Daily Double wager,
   * GameSettings.ddShowWager), so its phone can say so. A game rule, never a secret. Left out: it shows only if the host
   * shows it (an older room drops it, which is still true).
   */
  shows?: 'question';
}

export interface WagerSeat {
  id: string;
  /** Their max (shown on their phone; enforced only with `limit`). */
  max: number;
  /** Their wager as the host has it now (left out: none yet). */
  amount?: number;
  /** The host typed it, or changed the one their phone sent: their phone shows the host's amount. */
  fromHost?: boolean;
  /** The last phone wager (its `n`) the host took for this seat: one sent while the host was away comes again only if newer. */
  got?: number;
}

/** A wager a phone sent, as the room keeps it (per seat: a team's newest, whoever on it sent it). */
export interface SentWager {
  amount: number;
  /** Counts up per seat: the host takes each once (WagerSeat.got). */
  n: number;
  /** Teams: the member who sent it (id, not a credential) and their name. */
  member?: string;
  by?: string;
  /** Added later: when the room took it (a phone seated after the round began sees only what it sent since). */
  at?: number;
}

/** What one phone sees. Built by phoneView() only. */
export interface PhoneView {
  title: string;
  phase: BuzzPhase;
  armId: number;
  clue: { text: string; caption?: string } | null;
  /**
   * Who is answering (name and colour only). Teams: by is the team member whose buzz it was (when one did), byYou
   * whether that's this phone; `you` is this phone's team.
   */
  answering: { name: string; color: string; you: boolean; by?: string; byYou?: boolean } | null;
  /**
   * This phone's player (teams: its team, with member: the name this phone joined it as); null until it has a seat.
   * Teams: out (added later, by the room) with lockedOut: this member had their go on this clue on another team (the
   * host moved them, or they left it), though this team hasn't answered. notIn (added later, 'results'): this seat isn't
   * in the question on now (HostState.notIn: a tiebreaker's untied player).
   */
  you: (Seat & { score: number; lockedOut: boolean; member?: string; out?: boolean; notIn?: true }) | null;
  // ---- Added later (optional: an older room leaves them out) ----
  /** The clue is over: who got it (null: not said). */
  done?: { by: { name: string; color: string; you: boolean } | null };
  /** HostState.status as this phone should see it. */
  status?: string;
  currency?: string;
  /** false while the host's connection is gone (the room adds it). */
  hostHere?: boolean;
  /** Seats are teams (HostState.teams). */
  teams?: boolean;
  /** The host is taking wagers (HostState.wager), as this phone should see it. */
  wager?: PhoneWager;
  /**
   * The game is over (HostState.over): where this phone's seat came, by score (tied: others have the same score). of
   * (added later, 'results'): among how many seats (teams: teams), only with two or more.
   */
  final?: { place: number; tied?: boolean; of?: number };
  /** This phone may pick its player's colour (HostState.colorPick): `taken`, the other players' colours. */
  colorPick?: { taken: string[] };
  /** Someone else is answering and a buzz from this phone would still get in line behind them (the room adds it). */
  canQueue?: boolean;
  /** Everyone answers this clue on their phone (HostState.answers), as this phone should see it. */
  answer?: PhoneAnswer;
  /** Added later ('cards'): the status line's small line, and whether the buzz button is greyed (status.off). */
  statusSub?: string;
  statusOff?: true;
  /**
   * Added later ('cards', the room adds it): this phone's cards only, newest last as the host lists them. late: how many
   * sent to its seat it isn't shown (it took the seat, joined the team or was moved onto it after they were sent).
   */
  cards?: { list: PhoneCard[]; late?: number };
  /** Added later: 🔒 the host locked the seats (HostState.locked): a phone that gives up its seat can't get back in. */
  locked?: true;
  /** Added later ('pass', the room adds it): this clue takes passes (HostState.pass), as this phone should see it. */
  pass?: PhonePass;
  /** Added later: this phone's seat's latest result (HostState.verdicts): judged on the open buzz-in clue, or 🏅 placed. */
  verdict?: AnswerVerdict;
  /**
   * Added later ('sheets'): this phone's seat's own tokens and stats (HostState.sheets): empty when it has none and
   * another seat has some (every seated phone looks the same), none when no seat has any.
   */
  sheet?: SheetRow[];
  /** Added later: the host's countdown (HostState.timer), while answers or wagers are asked for. */
  timer?: PhoneTimer;
  /** Added later: the host covered the screen (HostState.held): no buzzing, answers or wagers until it comes off. */
  paused?: true;
  /** Added later: ⬛ Be right back is up, in any phase: the cover card's words (HostState.cover). */
  cover?: string;
  /**
   * Added later (the room adds it): where this phone's seat stands by score, among `of` seats (teams: teams), while the
   * game is on (over: `final`). place: 1 + how many scored more (tied: others have the same score). gap: 1st, how far
   * ahead of the next (0 when tied); otherwise how far behind the leader. Scores are on stream, so nothing leaks.
   */
  rank?: PhoneRank;
  /** Added later: the answer's words, once it's on screen (HostState.shownAnswer). */
  shownAnswer?: string;
  /** Added later: `status` is this seat's own line (status.seatsText: "Your pick!", "Your turn!"): the phone nudges. */
  statusMine?: true;
  /** Added later: the race is 🔔 Test the buzzers' practice one (HostState.practice). */
  practice?: true;
  /**
   * Added later ('results'): this phone's seat's latest result (HostState.results), whatever was ruled on. From a host
   * from before (no `results`), worked out from its `verdicts` and its answer seat's `verdict`.
   */
  result?: SeatResult;
}

/** PhoneView.rank: "2nd of 6 · $400 behind". */
export interface PhoneRank {
  place: number;
  of: number;
  gap: number;
  tied?: true;
}

/**
 * Passing, as one phone sees it. passed: its seat passed (teams: by, who on the team; byYou, this phone). can: a press
 * does something now (pass, or take the pass back): not once the clue is answered right or its answer shows, nor for a
 * seat that is answering, has buzzed, or is out of this clue. all (added later): everyone still able to buzz passed
 * (the rest missed it), nobody answering: the phone says so, and never what comes next (the host may reset the
 * buzzers and give a hint).
 * Added later ('passfinal', page 3): final, the open round's passes are final (on every seated phone while it is so,
 * passed or not, so Pass can say it before the tap); who, the other seats that passed, in the seats' order, as names
 * (teams: "Red (Zoe)", the team then who passed for it), at most PASS_WHO_MAX; n, how many seats passed, this one
 * included; of, how many seats the game has. who, n and of are there only when n > 0.
 */
export interface PhonePass {
  id: string;
  passed?: true;
  by?: string;
  byYou?: boolean;
  can?: true;
  all?: true;
  final?: true;
  who?: string[];
  n?: number;
  of?: number;
}

/** The most names PhonePass.who lists (n still counts every seat that passed). */
export const PASS_WHO_MAX = 24;

/**
 * Wagers, as one phone sees them. mine: this phone's seat is wagering (its own max and amount only); otherwise who
 * is (a Daily Double: `who`) or, in a Final, nothing: it sits this one out.
 */
export interface PhoneWager {
  /** The wager round (WagerAsk.id): a phone's wager names it. */
  id: string;
  kind: 'dd' | 'final';
  open: boolean;
  mine: boolean;
  /** Not mine, a Daily Double: the name(s) wagering. */
  who?: string;
  max?: number;
  /** The max is enforced (else it's only shown). */
  limit?: boolean;
  /** This seat's wager as it stands. */
  amount?: number;
  /** It came from a phone of this seat (by: who on the team; byYou: this phone). */
  sent?: boolean;
  by?: string;
  byYou?: boolean;
  /** The host typed it (or changed the one sent). */
  host?: boolean;
  /**
   * Added later: a wager is in, but this phone doesn't see it (it took its seat, or joined its team, after the round
   * began; see phoneView's `late`). Sending one replaces it.
   */
  hidden?: boolean;
  /**
   * Added later: the Final's wagers, open, this seat's in: the others still missing (names only, in seat order), whom
   * the question waits on.
   */
  waiting?: string[];
  /** Added later: the Final's wagers, open: this seat's is the only one missing (everyone's waiting on it). */
  last?: true;
  /** Added later: a Daily Double's wager goes on stream as its question opens (WagerAsk.shows). */
  shows?: 'question';
}

/** A team member as the room knows them: id (not a credential) and the name they joined with. */
export interface MemberRef {
  id: string;
  name: string;
}

/**
 * `me`: this phone's team member (teams). `by`: the member whose buzz has the answering team answering (teams; null
 * when the host picked the team itself). `late`: this phone took its seat (or joined its team) after the wager round
 * began, so it isn't told the wager the host has (the room passes only what it sent itself as `sent`). `answerHidden`:
 * the same for answers: the seat has one this phone isn't shown (the room leaves it out of `answer`). `cards`: the cards
 * this phone gets and how many it is late for (the room picks them: only those sent to it, see room.ts cardsFor).
 * `phoned`: the seats with a phone (taken, or with an answer in): only they can be waited on for an answer (left out:
 * every seat in the round).
 */
export function phoneView(
  s: HostState,
  seatId: string | null,
  me?: MemberRef | null,
  by?: MemberRef | null,
  sent?: SentWager | null,
  late = false,
  answer?: SentAnswer | null,
  answerHidden = false,
  cards?: PhoneView['cards'] | null,
  phoned?: ReadonlySet<string> | null,
  page = 1,
): PhoneView {
  // (A page from 2 on reads only `result`: it gets none of the old verdict fields.)
  const old = page < 2;
  const seat = seatId ? s.seats.find((x) => x.id === seatId) : undefined;
  const a = s.phase === 'answering' && s.answering ? s.seats.find((x) => x.id === s.answering) : undefined;
  // The status line's seats see their own pair of lines (the big one and the small one under it); then its second group's.
  const first = !!seatId && !!s.status?.seatsText && !!s.status.seats?.includes(seatId);
  const also = !first && !!seatId && !!s.status?.also?.text && s.status.also.seats.includes(seatId) ? s.status.also : undefined;
  const own = first || !!also;
  const sub = first ? s.status?.seatsSub : also ? also.sub : s.status?.sub;
  return {
    title: s.title,
    phase: s.phase,
    armId: s.armId,
    // (In the lobby only with answers asked for, or a Daily Double's wager: its category, then its question.)
    clue:
      s.phase === 'lobby' && !s.answers && s.wager?.kind !== 'dd'
        ? null
        : s.clue
          ? { text: s.clue.text, ...(s.clue.caption ? { caption: s.clue.caption } : {}) }
          : null,
    answering: a ? { name: a.name, color: a.color, you: a.id === seatId, ...(s.teams && by ? { by: by.name, byYou: !!me && me.id === by.id } : {}) } : null,
    you: seat
      ? {
          id: seat.id,
          name: seat.name,
          color: seat.color,
          score: s.scores[seat.id] ?? 0,
          lockedOut: s.lockedOut.includes(seat.id),
          ...(s.teams && me ? { member: me.name } : {}),
          ...(s.notIn?.includes(seat.id) ? { notIn: true as const } : {}),
        }
      : null,
    ...doneView(s, seatId),
    ...(s.status?.text ? { status: also ? also.text : first ? s.status.seatsText! : s.status.text } : {}),
    ...(s.status?.text && own ? { statusMine: true as const } : {}),
    ...(s.status?.text && sub ? { statusSub: sub } : {}),
    ...(s.status?.text && s.status.off ? { statusOff: true as const } : {}),
    ...(s.currency ? { currency: s.currency } : {}),
    ...(s.teams ? { teams: true } : {}),
    ...wagerView(s, seatId, me, sent, late),
    ...finalView(s, seat?.id),
    ...(s.colorPick && seat && !s.teams ? { colorPick: { taken: s.seats.filter((x) => x.id !== seat.id).map((x) => x.color.toLowerCase()) } } : {}),
    ...answerView(s, seat?.id, me, answer, answerHidden, phoned, old),
    ...(seat && cards && (cards.list.length || cards.late) ? { cards } : {}),
    ...(s.locked ? { locked: true as const } : {}),
    ...(old && seat && s.verdicts?.[seat.id] ? { verdict: { ...s.verdicts[seat.id] } } : {}),
    // (Only this phone's seat's own sheet: another seat's never. While the game has sheets at all, every seated phone
    // gets one, an empty one too, so whether a phone shows Your sheet never says whether its seat holds anything.)
    ...(seat && s.sheets ? { sheet: (s.sheets[seat.id] ?? []).map((r) => ({ ...r })) } : {}),
    ...(seat && s.timer && (s.answers || s.wager) ? { timer: { ...s.timer } } : {}),
    ...(s.held ? { paused: true as const } : {}),
    ...(s.cover ? { cover: s.cover } : {}),
    ...rankView(s, seat?.id),
    ...(s.shownAnswer ? { shownAnswer: s.shownAnswer } : {}),
    ...(s.practice ? { practice: true as const } : {}),
    ...resultView(s, seat?.id),
  };
}

/**
 * This seat's latest result (PhoneView.result): the host's (HostState.results), or from a host from before (no
 * `results`), worked out from the old fields: its `verdicts` (a 🏅 place, else a buzz-in verdict), else its answer
 * seat's `verdict` (a ✍ clue's or the Final's, kind 'typed'). Its key is the one the host gave, else what the phone's
 * nudge went by before: the clue's caption and words, or the answer round's id. (A Daily Double from a host from before
 * has none: the status line says how it went.)
 */
function resultView(s: HostState, seatId: string | undefined): Pick<PhoneView, 'result'> {
  if (!seatId) return {};
  if (s.results) return s.results[seatId] ? { result: { ...s.results[seatId] } } : {};
  const v = s.verdicts?.[seatId];
  if (v) return { result: { ...v, kind: v.place ? 'place' : 'buzz', key: v.key ?? `${s.clue?.caption ?? ''} ${s.clue?.text ?? ''}` } };
  const a = s.answers?.seats.find((x) => x.id === seatId)?.verdict;
  return a && s.answers ? { result: { ...a, kind: 'typed', key: a.key ?? s.answers.id } } : {};
}

/** Where a seat stands by score while the game is on (PhoneView.rank): only with two seats or more. */
function rankView(s: HostState, seatId: string | undefined): Pick<PhoneView, 'rank'> {
  if (!seatId || s.over || s.seats.length < 2) return {};
  const mine = s.scores[seatId] ?? 0;
  const others = s.seats.filter((x) => x.id !== seatId).map((x) => s.scores[x.id] ?? 0);
  const best = Math.max(...others);
  const place = 1 + others.filter((x) => x > mine).length;
  return { rank: { place, of: s.seats.length, gap: Math.abs(best - mine), ...(others.includes(mine) ? { tied: true as const } : {}) } };
}

/** The answers part of a phone's view: its own seat's words only. */
function answerView(
  s: HostState,
  seatId: string | undefined,
  me?: MemberRef | null,
  sent?: SentAnswer | null,
  hidden = false,
  phoned?: ReadonlySet<string> | null,
  old = true,
): Pick<PhoneView, 'answer'> {
  const a = s.answers;
  if (!a || !seatId) return {};
  const seat = a.seats.find((x) => x.id === seatId);
  const mine = !!seat;
  // (This seat's answer in, the answers open: whom they still wait on, names only, as the Final's wagers say. Not by
  // the words: by whether the host has had each seat's, or judged it. Not with choices: the phone keeps its buttons.
  // Only seats with a phone: one that answers out loud never sends, so it would never clear.)
  const waiting =
    a.open && seat && !seat.closed && !a.choices?.length && (!!sent || hidden || !!seat.got)
      ? a.seats
          .filter((x) => x.id !== seatId && !x.got && !x.closed && (!phoned || phoned.has(x.id)))
          .map((x) => s.seats.find((y) => y.id === x.id)?.name ?? '')
          .filter(Boolean)
      : [];
  return {
    answer: {
      id: a.id,
      // (A seat already judged is locked, the others still open.)
      open: a.open && !seat?.closed,
      mine,
      ...(mine && sent
        ? {
            text: sent.text,
            ...(sent.pick ? { pick: sent.pick } : {}),
            ...(sent.auto ? { auto: sent.auto } : {}),
            ...(s.teams && sent.by ? { by: sent.by, byYou: !!me && me.id === sent.member } : {}),
          }
        : {}),
      ...(mine && !sent && hidden ? { hidden: true } : {}),
      ...(mine && a.autoSend ? { autoSend: true as const } : {}),
      ...(mine && a.choices?.length ? { choices: a.choices } : {}),
      ...(old && seat?.verdict ? { verdict: seat.verdict } : {}),
      ...(seat?.closed ? { closed: true as const } : {}),
      ...(waiting.length ? { waiting } : {}),
    },
  };
}

/**
 * Where a seat came when the game is over: 1 + how many scored more (equal scores share a place), except that a
 * tiebreaker's winner came 1st on its own (HostState.winner).
 */
function finalView(s: HostState, seatId: string | undefined): Pick<PhoneView, 'final'> {
  if (!s.over || !seatId) return {};
  const mine = s.scores[seatId] ?? 0;
  const others = s.seats.filter((x) => x.id !== seatId).map((x) => s.scores[x.id] ?? 0);
  const top = Math.max(...s.seats.map((x) => s.scores[x.id] ?? 0));
  // (Among how many: "You came 2nd of 6"; none alone, never "You came 1st of 1".)
  const of = s.seats.length > 1 ? { of: s.seats.length } : {};
  if (s.winner && s.scores[s.winner] === top && mine === top) {
    if (seatId === s.winner) return { final: { place: 1, ...of } };
    // Tied with the tiebreaker's winner: 2nd, shared with the others they tied with.
    const rest = others.filter((x) => x === mine).length - 1;
    return { final: { place: 2, ...(rest > 0 ? { tied: true } : {}), ...of } };
  }
  const tied = others.includes(mine);
  return { final: { place: 1 + others.filter((x) => x > mine).length, ...(tied ? { tied: true } : {}), ...of } };
}

/**
 * The wager part of a phone's view: its own seat's max and amount only, never another seat's. `sent`: what a phone of
 * this seat sent (the room keeps it); the host's own amount wins once the host typed or changed it, and once the wagers
 * are locked over a send the host never took.
 */
function wagerView(s: HostState, seatId: string | null, me?: MemberRef | null, sent?: SentWager | null, late = false): Pick<PhoneView, 'wager'> {
  const w = s.wager;
  if (!w || !seatId || !s.seats.some((x) => x.id === seatId)) return {};
  const own = w.seats.find((x) => x.id === seatId);
  if (!own) {
    const who =
      w.kind === 'dd'
        ? w.seats
            .map((x) => s.seats.find((y) => y.id === x.id)?.name)
            .filter(Boolean)
            .join(' & ')
        : '';
    return { wager: { id: w.id, kind: w.kind, open: w.open, mine: false, ...(who ? { who } : {}) } };
  }
  // A phone's wager the host took, then cleared (an emptied box, an undo): gone, not still "sent".
  const taken = !!sent && own.got !== undefined && sent.n <= own.got;
  const cleared = taken && own.amount === undefined;
  // Locked: one the host never took (sent just as the question showed) isn't the wager, the host's amount is.
  const phone = !!sent && !own.fromHost && !cleared && (w.open || taken);
  const amount = phone ? sent.amount : late ? undefined : own.amount;
  // The Final's wagers still open: who the question waits on (names only; one this seat's phone sent counts as in).
  const missing =
    w.kind === 'final' && w.open ? w.seats.filter((x) => (x.id === seatId ? !phone && own.amount === undefined : x.amount === undefined)).map((x) => x.id) : [];
  const waiting = missing.includes(seatId) ? [] : missing.map((id) => s.seats.find((x) => x.id === id)?.name ?? '').filter(Boolean);
  const last = missing.length === 1 && missing[0] === seatId && w.seats.length > 1;
  return {
    wager: {
      id: w.id,
      kind: w.kind,
      open: w.open,
      mine: true,
      max: own.max,
      ...(w.limit ? { limit: true } : {}),
      ...(amount !== undefined ? { amount } : {}),
      ...(phone || (amount !== undefined && !own.fromHost) ? { sent: true } : {}),
      ...(phone && s.teams && sent.by ? { by: sent.by, byYou: !!me && me.id === sent.member } : {}),
      ...(amount !== undefined && own.fromHost ? { host: true } : {}),
      ...(amount === undefined && own.amount !== undefined ? { hidden: true } : {}),
      ...(waiting.length ? { waiting } : {}),
      ...(last ? { last: true as const } : {}),
      ...(w.kind === 'dd' && w.shows === 'question' ? { shows: 'question' as const } : {}),
    },
  };
}

function doneView(s: HostState, seatId: string | null): Pick<PhoneView, 'done'> {
  if (!s.done || s.phase !== 'closed') return {};
  const by = s.done.by ? s.seats.find((x) => x.id === s.done!.by) : undefined;
  return { done: { by: by ? { name: by.name, color: by.color, you: by.id === seatId } : null } };
}

/**
 * A name typed on a phone made safe to show: no control or invisible formatting characters (bidi overrides,
 * zero-width spaces…; a zero-width joiner inside an emoji stays, and so do the tag characters of a flag like
 * England's), spaces squeezed, at most `max` characters (whole characters, with "…" when cut).
 */
export function cleanName(raw: string, max: number): string {
  const chars = Array.from(raw);
  const pic = /\p{Extended_Pictographic}/u;
  const invisible = /[\p{Cc}\p{Cf}\u2028\u2029]/u;
  const isTag = (c: string) => c >= '\u{E0020}' && c <= '\u{E007F}';
  const kept: string[] = [];
  /** Right after a 🏴 (and its tags so far): tag characters spell the flag. */
  let flag = false;
  chars.forEach((c, i) => {
    if (isTag(c)) {
      if (flag) kept.push(c);
      return;
    }
    flag = c === '\u{1F3F4}';
    if (!invisible.test(c) || (c === '\u200d' && pic.test(chars[i - 1] ?? '') && pic.test(chars[i + 1] ?? ''))) kept.push(c);
  });
  return clip(kept.join('').replace(/\s+/g, ' ').trim(), max);
}

/**
 * An answer typed on a phone made safe to show, its line breaks kept: each line as cleanName makes a name (tabs are
 * spaces), "\r\n" and the other line ends as "\n", no blank lines at either end and never two in a row, at most
 * ANSWER_LINES lines (the rest join the last one), at most `max` characters in all.
 */
export function cleanAnswer(raw: string, max: number = ANSWER_MAX): string {
  const lines: string[] = [];
  for (const line of raw.split(/\r\n?|[\n\u0085\u2028\u2029]/)) {
    const words = cleanName(line.replace(/[\t\v\f]/g, ' '), max);
    // (A blank line only between two with words, and one at most.)
    if (words || lines.at(-1)) lines.push(words);
  }
  while (lines.length && !lines.at(-1)) lines.pop();
  const kept =
    lines.length > ANSWER_LINES
      ? [
          ...lines.slice(0, ANSWER_LINES - 1),
          lines
            .slice(ANSWER_LINES - 1)
            .filter(Boolean)
            .join(' '),
        ]
      : lines;
  return clip(kept.join('\n'), max);
}

/**
 * A typed answer in at most `most` lines (a stage card, a phone's line): its first ones as they are, the rest on the
 * last, " / " between them. foldLines(text, 1) is the answer on one line (lists, status lines, labels).
 */
export function foldLines(text: string, most = 1): string {
  const lines = text.split('\n').filter((l) => l.trim());
  const n = Math.max(1, most);
  return lines.length <= n ? lines.join('\n') : [...lines.slice(0, n - 1), lines.slice(n - 1).join(' / ')].join('\n');
}

const segmenter = typeof Intl !== 'undefined' && 'Segmenter' in Intl ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null;
/** The characters as people see them: a family emoji or a flag is one (code points where Intl.Segmenter is missing). */
const graphemes = (s: string): string[] => (segmenter ? Array.from(segmenter.segment(s), (x) => x.segment) : Array.from(s));

/**
 * At most `max` characters (whole ones as people see them: an emoji, a family or a flag isn't cut apart), ending in
 * "…" when cut. Also at most 16 × max UTF-16 units, so piled-up accents can't make one "character" huge.
 */
export function clip(s: string, max: number): string {
  const g = graphemes(s);
  if (g.length <= max && s.length <= max * 16) return s;
  let out = '';
  for (const x of g.slice(0, Math.max(0, max - 1))) {
    if (out.length + x.length >= max * 16) break;
    out += x;
  }
  return `${out.trimEnd()}…`;
}

/**
 * At most `max` UTF-16 units (as the room counts them), whole characters only (an emoji or a flag isn't cut apart),
 * ending in "…" when cut.
 */
export function clipUnits(s: string, max: number): string {
  if (s.length <= max) return s;
  let out = '';
  // (Only the start can be kept: a character that runs past 2 × max is longer than max, so never kept either.)
  for (const x of graphemes(s.slice(0, max * 2))) {
    if (out.length + x.length + 1 > max) break;
    out += x;
  }
  return `${out.trimEnd()}…`;
}

/** A phone as the host sees it in its list. */
export interface PhoneInfo {
  /** Connection id, stable while the socket lives. */
  conn: string;
  /** The seat it holds, or null while it is choosing / waiting to be accepted. */
  seatId: string | null;
  /** A name typed for a new player waiting on the host (allowNew). */
  pendingName?: string;
  connected: boolean;
  /** Added later. Teams: the team member on this phone (id, not a credential) and the name they joined with. */
  member?: string;
  name?: string;
}

/** The host → room. The host's token goes in the WebSocket URL, not in messages. */
export type HostMsg =
  | { t: 'state'; state: HostState }
  /** Accept a phone waiting as a new player: the host has added the seat (newSeat) to the game and to state.seats. */
  | { t: 'accept'; conn: string; seatId: string }
  | { t: 'reject'; conn: string }
  /**
   * Take a seat back: its phone is told and its token stops working (it can claim a free seat again). Teams: member
   * (added later) takes just that one person off the team; without it, everyone on the team. block (added later,
   * 'free'): false frees the seat without keeping anyone off it (the player came back on another phone); left out,
   * that phone (and its address) can't take it again for a while.
   */
  | { t: 'kick'; seatId: string; member?: string; block?: boolean }
  /** Added later. Teams: put a team member (and their phone) on another team. */
  | { t: 'move'; member: string; seatId: string }
  | { t: 'close' }
  | { t: 'ping'; at: number }
  /** Added later ('files'): the room deletes these card files now (those no current card uses). */
  | { t: 'forget'; files: string[] }
  /**
   * Added later ('passfinal'): the host takes seat `seatId`'s pass back in the round of passes `id` (final or not):
   * its phones can buzz, and pass, again. Nothing when the round or the pass isn't there.
   */
  | { t: 'unpass'; id: string; seatId: string };

/** One place in the room's queue of buzzes (see the 'queue' message). */
export interface QueuedBuzz {
  seatId: string;
  afterMs: number;
  rolled?: number;
  /** Added later: it reacted faster than the first, but got to the room after the race was decided. */
  arrivedLate?: boolean;
  /** Added later. Teams: the team member whose buzz it was (the team's first; teammates' later buzzes don't count). */
  by?: string;
  /**
   * Added later: its reaction time as the room ranked it (ms from BUZZ! lighting up on its phone to the press, checked
   * against that phone's round trip), for 🔔 Test the buzzers. An older room leaves it out (afterMs is still there).
   */
  reactMs?: number;
}

/** Buzzes this close (ms) are a tie: below that it's touch sampling and screen timing, not who reacted first. */
export const TIE_MS = 10;

/** The room → host. */
export type RoomToHost =
  /**
   * features (added later): what this room can do beyond protocol 1 (ROOM_FEATURES; an older room sends none). limits
   * (added later, only alongside 'files'): how big a card file this server takes (none: an older one, OLD_FILE_LIMITS).
   */
  | { t: 'welcome'; code: string; protocol: number; serverNow: number; features?: string[]; limits?: FileLimits }
  /**
   * A buzz the room counted while armed. rank 1 is the winner (the room has moved to 'answering'); later ranks came
   * after. afterMs: 0 for the winner; for later ranks, how much slower than the winner they reacted (ms).
   */
  | { t: 'buzz'; armId: number; seatId: string; rank: number; afterMs: number; by?: string }
  /**
   * Every buzz counted in this arm, fastest reaction first, sent again whenever it changes (late buzzes keep coming).
   * afterMs: behind the first. tie: seats tied for first (within TIE_MS): the room picked nobody, the host decides
   * (pick one, or roll and send rollOrder). rolled: a tied seat's place in the host's roll.
   */
  | { t: 'queue'; armId: number; queue: QueuedBuzz[]; tie?: string[] }
  | { t: 'phones'; phones: PhoneInfo[] }
  | { t: 'pong'; at: number; serverNow: number }
  | { t: 'error'; message: string }
  /** Added later: a phone was turned away because the room is full (too many phones connected). */
  | { t: 'full' }
  /**
   * Added later ('wagers'): a phone sent seatId's wager for the host's wager round `id`. n counts up per seat (the host
   * says which it took: WagerSeat.got). by: teams, who on the team sent it. Only the host ever hears the amount.
   */
  | { t: 'wager'; id: string; seatId: string; amount: number; n: number; by?: string }
  /** Added later ('color'): a seated phone asks for this colour (#rrggbb) for its player. */
  | { t: 'color'; seatId: string; color: string }
  /**
   * Added later ('answers'): a phone sent seatId's answer for the answer round `id` (n counts up per seat). pick (added
   * later, 'choices'): the choice it picked (its id; `text` is its words). auto (added later, AnswerAsk.autoSend): the
   * words were typed and not sent; the phone sent them by itself when time ran out or the answers locked (unfinished).
   */
  | { t: 'answer'; id: string; seatId: string; text: string; n: number; by?: string; pick?: string; auto?: AutoSent }
  /**
   * Added later ('cards'): card `id` was seen on a phone of seatId (teams: member, called by). Sent again for the
   * current cards when the host comes back.
   */
  | { t: 'cardSeen'; id: string; seatId: string; member?: string; by?: string }
  /**
   * Added later ('files'): the card files the room holds now (their ids), on welcome and whenever that changes. A file
   * no card used for a while is deleted, so the host uploads again any its cards need that isn't listed.
   */
  | { t: 'files'; ids: string[] }
  /**
   * Added later ('cards'): the phones here now that a current card was sent to but that are late for it (one that took
   * the seat, joined the team or was moved onto it after the card went out), whenever that changes; empty once none
   * are. The host suggests ↻ Send again.
   */
  | { t: 'cardsLate'; late: CardLate[] }
  /**
   * Added later ('pass'): who has passed in the round of passes `id` (HostState.pass), the whole list, whenever it
   * changes and when the host comes back.
   */
  | { t: 'passes'; id: string; seats: PassedSeat[] };

/** A phone of seatId (teams: member, called by) that card `id` was sent to, but that is late for it. */
export interface CardLate {
  id: string;
  seatId: string;
  member?: string;
  by?: string;
}

/** A phone → room. */
export type PhoneMsg =
  /**
   * Claim a seat. With a token (from an earlier 'joined') it takes the seat back even if another socket holds it.
   * device (added later): a random id this browser keeps, so a kick can keep that phone off the seat for a while.
   * Teams (added later): seatId is the team and name the person's own name (a token takes its member back, on whichever
   * team the host has them now). page (added later): the page's PHONE_PAGE (none: 1).
   */
  | { t: 'join'; seatId: string; token?: string; device?: string; name?: string; page?: number }
  /** Ask to join as a new player (only when allowNew). page (added later): as for 'join'. */
  | { t: 'new'; name: string; device?: string; page?: number }
  /** reactMs: ms from this phone showing BUZZ! for armId to the press (old phones leave it out). */
  | { t: 'buzz'; armId: number; reactMs?: number }
  | { t: 'leave' }
  | { t: 'ping'; at: number }
  /** Sent straight back on every probe, so the room can time the round trip itself (replaced pong → sync). */
  | { t: 'echo'; id: number }
  /** Added later ('wagers'): this phone's seat's wager for the host's wager round `id` (a whole number, 0 or more). */
  | { t: 'wager'; id: string; amount: number }
  /** Added later ('color'): this phone's player wants this colour (#rrggbb); the host takes it if it's free. */
  | { t: 'color'; color: string }
  /**
   * Added later ('answers'): this phone's seat's answer for the answer round `id`: words, or ('choices') a choice's id.
   * auto (added later, AnswerAsk.autoSend): words typed and not sent, sent by the phone itself as its countdown ran out
   * or the answers locked: never over one sent on purpose, and up to AUTO_GRACE_MS after the lock.
   */
  | { t: 'answer'; id: string; text?: string; pick?: string; auto?: AutoSent }
  /** Added later ('cards'): this phone showed card `id` (its player tapped to see it). */
  | { t: 'cardSeen'; id: string }
  /** Added later ('pass'): this phone's seat passes on the clue (on), or takes its pass back, in the round of passes `id`. */
  | { t: 'pass'; id: string; on: boolean };

/** Why the room didn't take a phone's wager: not taking one now, over the max (with the limit on), not a whole number, too many sends. */
export type WagerRefusal = 'closed' | 'over' | 'bad' | 'slow';

/**
 * Added later: 'locked' (🔒 the host locked the seats), 'blocked' (kicked from that seat a moment ago), 'name-taken',
 * 'need-name' (joining a team takes your name; so does asking to join, a name of only invisible characters isn't one),
 * 'slow-down' (too many tries to join in a minute).
 */
export type DenyReason =
  'taken' | 'unknown-seat' | 'rejected' | 'full' | 'no-new' | 'bad-token' | 'locked' | 'blocked' | 'name-taken' | 'need-name' | 'slow-down';

/** The room → a phone. */
export type RoomToPhone =
  /**
   * On connect and whenever seats change: the seats and which are free. Added later: locked (🔒 nobody new can take a
   * seat), note (HostState.status's text, e.g. "The host is setting up — hang on").
   */
  | {
      t: 'seats';
      title: string;
      /**
       * members (teams): the names of the people on that team. away (added later): taken, but the phone that has it
       * isn't connected (its player may be back on another phone: the host can free it).
       */
      seats: (Seat & { taken: boolean; members?: string[]; away?: boolean })[];
      allowNew: boolean;
      hostHere: boolean;
      locked?: boolean;
      note?: string;
      /** Added later: the seats are teams (pick one and give your name). */
      teams?: boolean;
    }
  /**
   * This phone holds seatId; keep token (localStorage, per room code) to come back after a refresh. Teams: name is the
   * name this phone joined its team as.
   */
  | { t: 'joined'; seatId: string; token: string; name?: string }
  | { t: 'waiting' }
  | { t: 'denied'; reason: DenyReason }
  | { t: 'view'; view: PhoneView }
  /**
   * This phone's own buzz, sent again whenever its place in the queue changes. 'pending' = counted, the room is still
   * collecting buzzes (a quarter second or so); 'first' = you're answering (byMs: how much faster than the next one,
   * once there is one); 'late' = in the queue at rank, afterMs behind the first (no rank: it didn't count;
   * arrivedLate: it reacted faster, but got there after the race was decided); 'tie' = tied for first, the host is
   * deciding; 'early' = before the buzzers opened (locked until lockedUntil); 'locked' = can't buzz.
   */
  | {
      t: 'result';
      armId: number;
      outcome: 'pending' | 'first' | 'late' | 'tie' | 'early' | 'locked';
      rank?: number;
      afterMs?: number;
      byMs?: number;
      /** The name of the player first in the queue (who afterMs is behind). */
      behind?: string;
      /** In a tie the host rolled for: this phone's place in the roll (1 = rolled highest). */
      rolled?: number;
      lockedUntil?: number;
      arrivedLate?: boolean;
      /** Teams: the team member whose buzz holds the team's place (by), and whether that's this phone (byYou). */
      by?: string;
      byYou?: boolean;
      /** Added later: a tie the host settled by picking `behind` (not by a roll): no time behind to say. */
      tied?: boolean;
    }
  /** freed (added later): the host freed the seat (its player moved to another phone), rather than taking it back. */
  | { t: 'kicked'; freed?: boolean }
  /** The host closed the room (or it expired). */
  | { t: 'closed' }
  | { t: 'pong'; at: number; serverNow: number }
  /** Added later: echo this id at once (the room times this phone's round trip). */
  | { t: 'probe'; id: number }
  /** Added later ('wagers'): the answer to this phone's wager (its view has the wager as it stands). */
  | { t: 'wagered'; id: string; ok: boolean; amount?: number; reason?: WagerRefusal; max?: number }
  /** Added later ('answers'): the answer to this phone's answer (its view has it as it stands). */
  | { t: 'answered'; id: string; ok: boolean; reason?: 'closed' | 'bad' | 'slow' };

/** POST {base}/api/rooms → this. Then the host connects to {wss base}/ws/{code}?host={hostToken}; phones to /ws/{code}. */
export interface NewRoom {
  code: string;
  hostToken: string;
}

/**
 * Card files ('files'). The host uploads one with POST {base}/api/rooms/{code}/files, `Authorization: Bearer
 * <hostToken>`, the file's type (FILE_TYPES) as Content-Type and its bytes (at most the server's fileBytes: Health):
 * 200 {id} (its SHA-256; the same bytes again store nothing new), or {error} with 400 (empty, or the upload broke off
 * or was longer than its Content-Length), 401, 408 (still going an hour after it began: try again), 409 (the room's
 * files are full), 413 (too big: the words say the server's limit), 415 (a type it doesn't take), 429 (too many, the
 * server's budget for 24 hours is used up: the words say in about how many hours to try again; or the room is taking 2
 * files already), 500 (the room couldn't store it: try again) or 503 (the server takes no files). Room for a file is
 * kept before its bytes are read: its Content-Length, or with none a whole fileBytes (so in a nearly full room it gets
 * 409 even when small). A room deletes a file 20 hours after its upload began, even one a card uses: the host hears
 * it's gone ('files') and puts it up again. A phone fetches one with GET …/files/{id} and `Authorization: Bearer <its
 * seat or member token>` (never in the address): only for a card sent to it that it isn't late for, else 404. Added
 * later: the answer has a Content-Length, and a file deleted while it goes out (no card uses it any more), or one the
 * phone takes nothing of for 5 minutes, ends the body early, with an error; 429 when that phone has 4 downloads going
 * already (try again in a moment).
 */
export const filesUrl = (base: string, code: string, id?: string): string => `${base.replace(/\/+$/, '')}/api/rooms/${code}/files${id ? `/${id}` : ''}`;

/**
 * GET {base}/api/health. files (added later): the card file limits this server has, or null when it takes no files
 * (FILES_MB_PER_DAY 0); missing from an older server (OLD_FILE_LIMITS).
 */
export interface Health {
  ok: true;
  protocol: number;
  files?: FileLimits | null;
}

/** The link players open (it fills the code in). */
export const joinUrl = (base: string, code: string): string => `${base.replace(/\/+$/, '')}/${code}`;
/** http(s) → ws(s). */
export const socketUrl = (base: string, code: string, hostToken?: string): string =>
  `${base.replace(/\/+$/, '').replace(/^http/, 'ws')}/ws/${code}${hostToken ? `?host=${encodeURIComponent(hostToken)}` : ''}`;
