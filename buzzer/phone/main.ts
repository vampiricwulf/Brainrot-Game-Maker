/**
 * The phone page: room code → tap your name → one big buzzer. Talks to the room over one WebSocket (see
 * src/lib/buzzproto.ts); keeps its seat token in localStorage so a reload or a dropped connection gets the seat back.
 *
 * Fair timing: the page notes when it shows BUZZ! for an arm and sends the time from then to the press (reactMs) with
 * the buzz; it echoes every probe from the room at once, so the room can time this phone's round trip itself.
 *
 * Dead sockets: a phone back from the background (or a buzz the room doesn't answer) checks the connection with a ping
 * ("Checking connection…") and starts again if no pong comes back in a couple of seconds. A press the room hasn't
 * answered is kept and sent again once back in the seat, if the buzzers are still open for that arm; otherwise the
 * phone says it didn't get through. A wager or an answer the room hasn't answered goes once more too ("Sending
 * again…"), if its round is still open and nobody has put in a newer one meanwhile. One socket at a time: a new one
 * replaces the old, whose events are ignored.
 *
 * Wagers: while the host takes them (a Daily Double, a Final), the player's own box replaces the buzzer; what they send
 * goes to the host only. Their view says what's in (and once locked, what was locked in). The same for a ✍ clue's
 * answer box, or its multiple choices (a button each, sent as soon as one is tapped). An answer may take a few lines:
 * on a phone the keyboard's Enter starts a new one and Send answer sends; with a keyboard (`fine`) Enter sends and
 * Shift+Enter starts a line (Ctrl+Enter sends everywhere). The box grows with them, then scrolls.
 *
 * Private cards (cardpanel.ts): a card the host sent to this phone takes the buzzer's place while nobody buzzes (a
 * partner clue greys every phone's button, status.off), behind "Tap to see". The page tells the room once it was seen.
 *
 * On a computer (a mouse and a keyboard, `fine`): Space or Enter buzzes from anywhere on the buzz screen but a box to type
 * in or another button Tab took the keys to, the number keys pick a seat, Esc goes back, and the page shows those keys
 * (and says when another window has them). A phone works as it always has.
 */
import {
  ANSWER_LINES,
  cleanAnswer,
  foldLines,
  isRoomCode,
  MAX_PHONES,
  PHONE_PAGE,
  ROOM_ALPHABET,
  SETTING_UP,
  STARTS_SOON,
  type AutoSent,
  type DenyReason,
  type PhoneView,
  type PhoneWager,
  type RoomToPhone,
} from '../../src/lib/buzzproto';
import { PLAYER_COLOR_NAMES, PLAYER_PALETTE, textOn } from '../../src/lib/colors';
import { barAt, fromBar, fromSquare, hexToHsv, hsvToHex, nudge, squareAt, type Hsv } from '../../src/lib/colormath';
import { anyVerdict, colorWords, hueText, squareText, typedHex } from './anycolor';
import { cardFocus, clearCards, coverCards, drawCards, initCards, retapCards, retryCardFiles } from './cardpanel';
import { cardsLine, lateLine } from './cards';
import {
  autoSentLine,
  clockLine,
  clockUp,
  endedNotice,
  HOST_AWAY_SAY_MS,
  hadGoLine,
  hostAwayLine,
  inLine,
  money,
  ordinal,
  passButton,
  passedLines,
  passedWho,
  rankLine,
  sheetGist,
  sheetRowText,
  sheetSummary,
  standing,
  holderMark,
  verdictClass,
  verdictLine,
  waitingLine,
  resultKey,
  ddResultLine,
  notInLine,
  notInLines,
  placeLines,
} from './lines';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const screens = ['s-code', 's-wait', 's-seats', 's-new', 's-team', 's-msg', 's-buzz'] as const;
type ScreenId = (typeof screens)[number];

type SeatsMsg = Extract<RoomToPhone, { t: 'seats' }>;
type ResultMsg = Extract<RoomToPhone, { t: 'result' }>;
/** A full-screen message (game over, kicked, no such room…), with an optional button. */
interface Notice {
  title: string;
  text: string;
  button?: { label: string; run: () => void };
  /** No reconnecting after this one. */
  final?: boolean;
  /** The room was full: it goes away once the room lets this phone in. */
  full?: boolean;
  /** The room closed mid-game: a box for the new code under the words (no button). */
  code?: boolean;
}

/** No pong this long after a ping sent to check the connection: it's dead, start again. */
const PROBE_MS = 2500;
/**
 * No answer to a buzz this long: the connection is dead (the buzz is lost), start again. A wager or an answer with no
 * reply this long: check the connection (probe).
 */
const BUZZ_ANSWER_MS = 3000;
/** Buzzes sent this close together at most. */
const BUZZ_GAP_MS = 150;
/** A Pass press waits this long for the room to say it's in before another press counts. */
const PASS_WAIT_MS = 1500;

/** A mouse (or trackpad) and a screen to hover: a desktop or laptop. The keys get hints there, and "tap" says "click". */
const fine = matchMedia('(hover: hover) and (pointer: fine)');
/** A short screen (style.css's, for `squeezed`): a long question takes the room kept under the answer box. */
const shortScreen = matchMedia('(max-height: 640px)');
/** "Tap" on a touch screen, "Click" with a mouse. */
const tap = (s: string): string => (fine.matches ? s.replace(/\bTap\b/g, 'Click').replace(/\btap\b/g, 'click') : s);

let code = '';
let ws: WebSocket | null = null;
let connected = false;
let everConnected = false;
let attempts = 0;
let retryTimer = 0;
let pingTimer = 0;
let probeTimer = 0;
let lastPong = 0;
/** Server time minus local time, from pongs. */
let offset = 0;
/** Turned away as full this many times in a row (the wait before trying again grows). */
let fullTries = 0;

let seats: SeatsMsg | null = null;
let seatId: string | null = null;
let view: PhoneView | null = null;
/** This phone has seen the game going (a view past the pre-game's "The game starts soon"), since it opened. */
let gameSeen = false;
/** Waiting for the answer to a join with a saved token: don't flash the seat list. */
let rejoining = false;
/** The name this phone asked to join as, while waiting for the host (asked again after a dropped connection). */
let pendingName: string | null = null;
let newForm = false;
/** Teams: the team tapped, while this phone gives its name (and until the room answers). */
let teamPick: SeatsMsg['seats'][number] | null = null;
/** Teams: a join sent for teamPick that the room hasn't answered yet. */
let teamAsked = false;
/** Teams: that join was turned away, the room full (the name form says so when it's back). */
let fullJoin = false;
/**
 * A name form's box, its name turned down (taken, or none): once the form is up again, the box gets the keys with the
 * name selected, so a letter added or a new name typed fixes it (as the room code's box does).
 */
let retype: 'new-in' | 'team-in' | null = null;
let notice: Notice | null = null;
let seatsNote = '';
/** Empties the assertive alert once it has been said, so a screen reader browsing later doesn't find a stale "BUZZ!". */
let alertTimer = 0;
/** What had focus on the page when the reconnecting overlay covered it (an answer box, say): it gets it back after. */
let awayFocus: HTMLElement | null = null;
/** Another tab or phone took this seat back (the token is kept, so a tap takes it back here): a reconnect doesn't. */
let seatMoved = false;
/** The seat (a team) the host took this phone out of, and whether a later list has it back: the note says which. */
let outOf: { id: string; back: boolean; locked?: boolean } | null = null;
let result: ResultMsg | null = null;
/** Server time this seat's early-buzz lock ends. */
let lockedUntil = 0;
let tick = 0;
/** When (performance.now()) this phone first showed BUZZ! for armId litArm. */
let litArm = -1;
let litAt = 0;
/** The arm of a buzz sent that the room hasn't answered yet (-1: none). */
let sendingArm = -1;
let sendingTimer = 0;
/** Checks the connection if a wager or an answer sent gets no reply (awaitReply). */
let replyTimer = 0;
/** When the last press buzzed (performance.now()), so a click right after a pointerdown doesn't buzz twice. */
let lastPress = -1000;
/** When the last buzz went to the room (performance.now()). */
let lastSent = -1000;
/** A press the room hasn't answered yet, and the socket it went out on (null: not sent yet). */
let held: { armId: number; reactMs?: number; on: WebSocket | null } | null = null;
/** A held press couldn't be sent again (its arm was over): "didn't get through" shows while the arm is this one. */
let lostArm = -1;
/** A Pass (or a pass taken back) sent, until the view says so: more presses wait (a double tap passes once). */
let passSent: { id: string; on: boolean; at: number } | null = null;
let passTimer = 0;
/** The last state cue (BUZZ! lit, you won) played, so each plays once. */
let cued = '';
/** Why the room didn't take the last wager sent ('' when it did, or none was sent). */
let wagerErr = '';
/** The wager round and the amount the box last saw (a new one from the host or a teammate fills it again). */
let wagerFor = '';
/** A wager sent that the room hasn't answered yet. */
let wagerSending = false;
/**
 * The last wager and answer this phone sent (its seat, round and what went) that the room hasn't answered yet, the
 * socket they went on, and what this seat's round showed when they went (`seen`): if that connection drops, each goes
 * once more on the new one (resendPending), unless it got there, or someone else has put in a newer one since.
 */
let pendingWager: { seat: string; id: string; amount: number; seen: string; on: WebSocket | null } | null = null;
let pendingAnswer: { seat: string; id: string; text?: string; pick?: string; seen: string; on: WebSocket | null } | null = null;
/** A wager or answer going again after a dropped connection: its line says "Sending again…" until the room answers. */
let wagerAgain = false;
let answerAgain = false;
/** A wager or answer that couldn't go again: its round closed while the phone was reconnecting (said on the buzzer). */
let lostSend: { id: string; text: string } | null = null;
/** A ✍ clue's answer: on its way, the last refusal, what's in the box for (so a new view doesn't wipe what's typed). */
let answerSending = false;
let answerErr = '';
let answerFor = '';
/** A ✍ clue's choice just tapped (its id): shown picked until the room's view has it (or turns it down). */
let answerTap = '';
/** The room took it ('answered'): the next view has it. */
let answerTapTaken = false;
/**
 * What each answer sent and not answered yet was, in order ('answered' comes back in the same order): 'own', sent by the
 * player, or 'auto', words typed and not sent that this phone sent by itself (sendUnsent): its answer changes nothing
 * on the page (a refusal of one says nothing), the room's next view shows whether it went.
 */
let answerSends: ('own' | 'auto')[] = [];
/**
 * The answer round whose countdown this phone already sent the box's words for as it ran out: once per countdown, till
 * a clock with time left is seen again (one started anew). Not by the clock's value, which changes after 0 by itself:
 * its end as it runs, then "0 left" once the host's clock has run out, a moment later; words typed in that moment went
 * after 0, and go at the lock as such.
 */
let autoTimeFor = '';
/**
 * A choice tapped here whose "📨 Sent" line hasn't been shown yet: once it says so (or why not), it's scrolled into
 * sight (with 5 or 6 choices it can be under the bottom of a short phone, and the tap would look unanswered).
 */
let pickToShow = '';
/**
 * The answer box's red line last drawn: one just come is scrolled into sight with Send under it, side by side (where no
 * room is kept for it, so it moves Send down, off a phone on its side).
 */
let answerErrShown = '';
/** The choices drawn (their ids and words), so they're drawn again only when they change (the keys stay put). */
let choicesKey = '';
let wasAnsUp = false;
/** The question the answer box last said to a screen reader (said once, see renderAnswer). */
let saidAsked = '';
/** What the seat list was last drawn with (see renderSeats). */
let seatsKey = '';
/** The colour picker is open; the colours it was last drawn with (redrawn only when they change, so focus stays). */
let colorsOpen = false;
let colorsKey = '';
/**
 * ＋ Pick any color, open (see openAny): the color being picked (shown on the buzzer, not sent yet), and the Hex box as
 * typed (null: showing the color).
 */
let anyColor: { hsv: Hsv; hexText: string | null; hexBad: boolean } | null = null;
/** Your sheet is open (see openSheet); the rows it was last drawn with (drawn again only when they change). */
let sheetOpen = false;
let sheetKey = '';
/** A color OK sent: the buzzer keeps it until the room's view has it (or a few seconds, if the host didn't take it). */
let colorSent: { color: string; until: number } | null = null;
/** The player's color as the buzzer shows it: a color OK sent and the room hasn't had yet, or the room's. */
function shownColor(you: { color: string }): string {
  if (colorSent && (colorSent.color === you.color.toLowerCase() || performance.now() > colorSent.until)) colorSent = null;
  return colorSent?.color ?? you.color;
}
/** What the last press on the page was made with (a PointerEvent's pointerType: 'mouse', 'touch', 'pen'). */
let pointerKind = '';
/** A press on the buzzer that began with a pointerdown (it buzzed then): the click that ends it doesn't, however long it was held. */
let pointerPress = false;
/**
 * A seat (or a name) was given with the keys: the buzz screen that comes once the room has it takes them, not the page.
 * (A tap leaves them be.)
 */
let seatByKeys = false;
/** Cards were up in the buzzer's place when last drawn (the keys move with them). */
let wasCardsUp = false;
/** What a screen reader hears about cards this phone missed (with the screen's other words: a box's too). */
let cardsSaid = '';
/** Where the Space key last went down: a card's button takes only a Space press that began on it. */
let spaceFrom: EventTarget | null = null;

// ---- saved seat (per room code) and this browser's id ----

const key = () => `brainrot-buzzer:${code}`;
/** The seat kept in memory too: where storage is blocked, a dropped connection (not a reload) still gets it back. */
let seatHere: { seatId: string; token: string } | null = null;
function loadSeat(): { seatId: string; token: string } | null {
  try {
    const v = JSON.parse(localStorage.getItem(key()) ?? 'null');
    return v && typeof v.seatId === 'string' && typeof v.token === 'string' ? v : seatHere;
  } catch {
    return seatHere;
  }
}
function saveSeat(s: { seatId: string; token: string } | null): void {
  seatHere = s;
  try {
    if (s) localStorage.setItem(key(), JSON.stringify(s));
    else localStorage.removeItem(key());
  } catch {
    // private mode: the seat just won't survive a reload
  }
}

/** Teams: the name this browser last joined a team as (filled in next time). */
const NAME_KEY = 'brainrot-buzzer:name';
function loadName(): string {
  try {
    return localStorage.getItem(NAME_KEY) ?? '';
  } catch {
    return '';
  }
}
function saveName(name: string): void {
  try {
    localStorage.setItem(NAME_KEY, name);
  } catch {
    // fine
  }
}

/**
 * What's typed in the answer or wager box and not sent, kept in this tab (a reload, a pull down, the phone reloading
 * the tab in the background): it comes back in the box while the same round is open, as "Not sent yet".
 */
type DraftKind = 'answer' | 'wager';
const draftKey = (kind: DraftKind) => `brainrot-buzzer:${code}:${kind}-draft`;
function loadDraft(kind: DraftKind, id: string): string {
  try {
    const d = JSON.parse(sessionStorage.getItem(draftKey(kind)) ?? 'null');
    return d && d.seat === seatId && d.id === id && typeof d.text === 'string' ? d.text : '';
  } catch {
    return '';
  }
}
/** Keeps the box's words for round `id` (none: forgets them). */
function saveDraft(kind: DraftKind, id = '', text = ''): void {
  try {
    if (id && text.trim() && seatId) sessionStorage.setItem(draftKey(kind), JSON.stringify({ seat: seatId, id, text }));
    else sessionStorage.removeItem(draftKey(kind));
  } catch {
    // no storage: only until a reload then
  }
}

/** A random id for this browser, sent with joins: a kick keeps it off that seat for a while. */
const device = (() => {
  const k = 'brainrot-buzzer:device';
  try {
    const v = localStorage.getItem(k);
    if (v && /^[\w-]{8,64}$/.test(v)) return v;
  } catch {
    // no storage: a new id each time
  }
  const id = Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join('');
  try {
    localStorage.setItem(k, id);
  } catch {
    // fine
  }
  return id;
})();

// ---- connection ----

function send(m: object): void {
  if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify(m));
}

/** Joins room c (fromForm: typed in the code box, which a code with no game goes back to). */
async function start(c: string, fromForm = false): Promise<void> {
  code = c;
  $('code').textContent = code;
  history.replaceState(null, '', `/${code}`);
  notice = null;
  render();
  try {
    const r = await fetch(`/api/rooms/${code}`, { cache: 'no-store' });
    if (r.status === 404) return fromForm ? backToCode(c) : noRoom();
  } catch {
    // offline for a moment: the socket retries
  }
  connect();
}

/** A code typed in with no game: back in the code box to fix (one wrong letter is one letter to change). */
function backToCode(c: string): void {
  code = '';
  $('code').textContent = '';
  history.replaceState(null, '', '/');
  render();
  const box = $<HTMLInputElement>('code-in');
  box.value = c;
  $('code-err').textContent = `No game ${c}: check the code on the stream (it may have ended).`;
  box.focus();
  box.select();
}

function noRoom(): void {
  notice = {
    title: `No game ${code}`,
    text: 'Check the code on the stream (it may have ended).',
    final: true,
    button: { label: 'Join another game', run: () => location.assign('/') },
  };
  render();
}

/** Lets go of a socket: none of its events count any more. */
function detach(s: WebSocket): void {
  s.onopen = s.onmessage = s.onclose = null;
  try {
    s.close();
  } catch {
    // already closed
  }
}

function connect(): void {
  clearTimeout(retryTimer);
  // Never two sockets: a second one would find its own seat taken by the first.
  if (ws) detach(ws);
  const s = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws/${code}`);
  ws = s;
  s.onopen = () => {
    if (ws !== s) return;
    connected = everConnected = true;
    lastPong = Date.now();
    // (A new socket: no answer of the old one's is coming back.)
    answerSends = [];
    // (A card file that wouldn't come while the connection was down is tried again.)
    retryCardFiles();
    const saved = seatMoved ? null : loadSeat();
    rejoining = !!saved;
    if (saved) send({ t: 'join', seatId: saved.seatId, token: saved.token, device, page: PHONE_PAGE });
    // Still waiting for the host to let us in: the room forgot the request when the connection dropped, so ask again.
    else if (pendingName) send({ t: 'new', name: pendingName, device, page: PHONE_PAGE });
    // A few quick pings first, so the room has this phone's round trip before the first buzz.
    ping();
    for (const ms of [300, 600]) setTimeout(() => ws === s && ping(), ms);
    clearInterval(pingTimer);
    pingTimer = window.setInterval(() => {
      // No pong for a while: the connection is dead even if the browser hasn't noticed.
      if (Date.now() - lastPong > 25_000) return dropped(s);
      ping();
    }, 10_000);
    render();
  };
  s.onmessage = (e) => {
    if (ws !== s || typeof e.data !== 'string') return;
    // The room talked: it's there (a socket it turns away opens too, then closes at once).
    attempts = 0;
    try {
      onMessage(JSON.parse(e.data) as RoomToPhone);
    } catch {
      // not ours
    }
  };
  s.onclose = (e) => dropped(s, undefined, e.code);
}

function ping(): void {
  send({ t: 'ping', at: Date.now() });
}

/** Is the connection still alive? Ping, and start again if no pong comes back soon (a socket asleep in the background). */
function probe(): void {
  const s = ws;
  if (!s || s.readyState !== WebSocket.OPEN || probeTimer) return;
  const asked = Date.now();
  ping();
  probeTimer = window.setTimeout(() => {
    probeTimer = 0;
    if (ws === s && lastPong < asked) {
      attempts = 0;
      dropped(s, 0);
    } else render();
  }, PROBE_MS);
  render();
}

/**
 * The socket is gone: try again with backoff (unless the game is over). `wait`: try again after this long instead.
 * `closeCode`: what it closed with.
 */
function dropped(s: WebSocket, wait?: number, closeCode?: number): void {
  if (ws !== s) return;
  detach(s);
  ws = null;
  connected = false;
  rejoining = false;
  clearInterval(pingTimer);
  clearTimeout(probeTimer);
  probeTimer = 0;
  clearTimeout(replyTimer);
  stopSending();
  // A wager or answer on its way may not have got there: it goes again by itself once back ("Sending again…",
  // resendPending), rather than "Sending…" for good. (One the phone sent by itself as time ran out isn't kept.)
  if (wagerSending) {
    wagerAgain = !!pendingWager;
    wagerSending = wagerAgain;
    if (!wagerAgain) wagerErr = 'The connection dropped. If it doesn’t say 📨 Sent once it’s back, send it again.';
  }
  if (answerSending) {
    answerAgain = !!pendingAnswer;
    answerSending = answerAgain;
    if (!answerAgain) answerErr = 'The connection dropped. If it doesn’t say 📨 Sent once it’s back, send it again.';
  }
  render();
  if (notice?.final) return;
  // 4004: the room is gone (closed, or ended after hours, while this phone was away): no point trying again.
  if (closeCode === 4004) return ended();
  const full = notice?.full ? Math.min(30_000, 3000 * 2 ** Math.max(0, fullTries - 1)) : undefined;
  const delay = wait ?? full ?? Math.min(8000, 500 * 2 ** attempts) * (0.75 + Math.random() * 0.5);
  attempts++;
  retryTimer = window.setTimeout(async () => {
    if (attempts > 3) {
      // Long gone: maybe the room ended while we were away.
      try {
        const r = await fetch(`/api/rooms/${code}`, { cache: 'no-store' });
        if (r.status === 404) return ended();
      } catch {
        // still offline
      }
      // Back to the tab meanwhile (it connected), or the game ended.
      if (ws || notice?.final) return;
    }
    connect();
  }, delay);
}

function ended(): void {
  // The game's end was on screen: where you came stays up ("You came 1st with $700 🎉"). Closed mid-game (the host
  // closed it, or it was lost): a box for the new code, right here. Closed before this phone saw the game start (on the
  // seat list, or waiting for it): the host closed the room, maybe to start another one.
  const said = endedNotice({ place: view?.final && view.you ? placeLine(view) : null, over: !!view?.final, gameSeen });
  saveSeat(null);
  seatId = null;
  outOf = null;
  view = null;
  const button = { label: 'Join another game', run: () => location.assign('/') };
  notice = { title: said.title, text: said.text, final: true, ...(said.code ? { code: true } : { button }) };
  // (The old room's code leaves the header: next to "type the new code here" it read as the one to type.)
  if (said.code) $('code').textContent = '';
  ws?.close();
  render();
}

/**
 * The code form: on the first screen ("Room code"), or under the notice when the room closed mid-game (`underNotice`:
 * "The new code", from the stream), emptied as it comes there. One form, so it's typed and turned down the same way.
 */
function placeCodeForm(underNotice: boolean): void {
  const form = $('code-form');
  const home = $(underNotice ? 's-msg' : 's-code');
  if (form.parentElement === home) return;
  home.insertBefore(form, underNotice ? $('msg-btn') : null);
  $('code-label').textContent = underNotice ? 'The new code' : 'Room code';
  if (underNotice) {
    $<HTMLInputElement>('code-in').value = '';
    $('code-err').textContent = '';
  }
}

/**
 * A code typed in the code box (on the first screen, or under the notice when the room closed mid-game): joins it, starting
 * afresh (nothing of the old room's seats, connection or game seen is kept; the name this browser saved is).
 */
function submitCode(box: HTMLInputElement, err: HTMLElement): void {
  // (Joined with the keys alone: the page may play sound from now on.)
  unlockAudio();
  const c = box.value.trim().toUpperCase();
  if (isRoomCode(c)) {
    err.textContent = '';
    if (ws) detach(ws);
    ws = null;
    clearTimeout(retryTimer);
    clearInterval(pingTimer);
    connected = everConnected = gameSeen = rejoining = seatMoved = teamAsked = fullJoin = newForm = false;
    attempts = fullTries = 0;
    seats = view = teamPick = outOf = pendingName = seatId = pendingWager = pendingAnswer = lostSend = null;
    wagerSending = wagerAgain = answerSending = answerAgain = false;
    seatsNote = '';
    void start(c, true);
  } else {
    err.textContent = /^[A-Z]{4}$/.test(c)
      ? `Room codes have no vowels (${[...c].filter((x) => !ROOM_ALPHABET.includes(x)).join(', ')}): check the code on the stream.`
      : 'A room code is 4 letters (no vowels), like on the stream.';
    // (Back in the box, selected, as for a code with no game: a phone's keyboard stays up to fix it.)
    box.focus();
    box.select();
  }
}

/** The host took this phone's player (its team) out of the game, or put them back (with the seats locked: no way in yet). */
function outNote(teams: boolean, back: boolean, locked = false): string {
  if (back && locked)
    return `${teams ? 'Your team is back in the game' : 'The host put you back in the game'}, but the player list is locked: ask the host to unlock it.`;
  if (back) return teams ? 'Your team is back in the game. Tap it to rejoin.' : 'The host put you back in the game. Tap your name.';
  return teams ? 'Your team left the game. Pick another one.' : 'The host took you out of the game.';
}

function onMessage(m: RoomToPhone): void {
  switch (m.t) {
    case 'seats': {
      // Teams on or off while picking: a note about the old list (a seat, a team) no longer fits.
      if (seats && !!seats.teams !== !!m.teams && !seatId) seatsNote = '';
      // A seated phone only gets the list when it lost its seat: another tab or phone took it back, or the host
      // removed the player.
      if (!rejoining && seatId) {
        const wasTeams = !!view?.teams;
        const out = !m.seats.some((x) => x.id === seatId);
        outOf = out ? { id: seatId, back: false } : null;
        seatsNote = tap(
          out
            ? outNote(wasTeams, false)
            : !!m.teams !== wasTeams
              ? m.teams
                ? 'The host switched to teams. Pick your team.'
                : 'The host turned teams off. Tap your name.'
              : m.teams
                ? 'Your place on the team moved to another tab or phone. Tap your team to take it back here.'
                : 'You’re playing on another tab or phone now. Tap your name to play here instead.',
        );
        const kept = m.seats.some((x) => x.id === seatId) && !!m.teams === wasTeams;
        if (!kept) saveSeat(null);
        seatMoved = kept;
        seatId = null;
        view = null;
      } else if (outOf && !seatId && (m.seats.some((x) => x.id === outOf!.id) !== outOf.back || (outOf.back && !!m.locked !== !!outOf.locked))) {
        // Put back (the host's Ctrl+Z, ↩ Restore), or out again; or the seats locked or unlocked since it was put back.
        outOf.back = m.seats.some((x) => x.id === outOf!.id);
        outOf.locked = !!m.locked;
        seatsNote = tap(outNote(!!m.teams, outOf.back, outOf.locked));
      }
      // Teams turned off while this phone was giving its name, or its team left the game.
      if (teamPick && (!m.teams || !m.seats.some((x) => x.id === teamPick!.id))) teamPick = null;
      if (teamPick) teamPick = m.seats.find((x) => x.id === teamPick!.id) ?? null;
      if (notice?.full) {
        notice = null;
        fullTries = 0;
      }
      // The host stopped taking new players while this phone was typing a name.
      if (newForm && (!m.allowNew || m.locked)) {
        newForm = false;
        seatsNote = m.locked ? 'The host has locked the player list.' : "The host isn't taking new players right now.";
      }
      seats = m;
      break;
    }
    case 'joined':
      seatMoved = false;
      outOf = null;
      seatId = m.seatId;
      saveSeat({ seatId: m.seatId, token: m.token });
      if (m.name) saveName(m.name);
      teamPick = null;
      teamAsked = fullJoin = false;
      rejoining = newForm = false;
      pendingName = null;
      seatsNote = '';
      notice = null;
      fullTries = 0;
      break;
    case 'view': {
      const was = view?.answer;
      view = m.view;
      if (view.status !== STARTS_SOON && view.status !== SETTING_UP) gameSeen = true;
      if (answerTapTaken) answerTap = '';
      answerTapTaken = false;
      // (Back, whatever screen this phone is on: the next time it goes, it's counted from then.)
      if (view.hostHere !== false) hostGoneAt = 0;
      if (result && result.armId !== view.armId) result = null;
      if (sendingArm >= 0 && (view.armId !== sendingArm || view.phase === 'lobby')) stopSending();
      if (lostArm >= 0 && view.armId !== lostArm) lostArm = -1;
      resendHeld(view);
      resendPending(view);
      // The answers just locked over words typed and not sent: they go now, marked (the room takes them a moment after
      // the lock). Not once the host has judged this seat (`closed`; `verdict` from a room or host from before): it keeps
      // what it was judged on. Marked 'lock' even after the
      // clock ran out: what went at time's up is 'time', and these are the words as they are now (typed on since, or
      // never sent then), so "when time ran out" would say they were in at 0 when they weren't.
      const now = view.answer;
      if (was?.open && was.mine && now && now.id === was.id && !now.open && !(now.closed || now.verdict)) sendUnsent(now, 'lock');
      break;
    }
    case 'waiting':
      newForm = false;
      break;
    case 'denied':
      denied(m.reason);
      break;
    case 'result':
      result = m;
      if (m.armId === sendingArm) stopSending();
      if (m.armId === held?.armId) held = null;
      if (m.lockedUntil) lockedUntil = m.lockedUntil;
      if (m.outcome === 'first' && m.byYou !== false) vibrate([80, 50, 80]);
      else if (m.outcome === 'early') vibrate(250);
      break;
    case 'wagered': {
      wagerSending = wagerAgain = false;
      pendingWager = null;
      const sym = view?.currency ?? '';
      wagerErr = m.ok
        ? ''
        : ({
            closed: 'Wagers are closed right now.',
            over: `That's over your max${m.max !== undefined ? ` of ${money(m.max, sym)}` : ''}.`,
            bad: 'Type a whole number, 0 or more.',
            slow: 'Too many tries: wait a few seconds.',
          }[m.reason ?? 'bad'] ?? "That didn't work. Try again.");
      if (m.ok) {
        vibrate(40);
        saveDraft('wager');
      }
      break;
    }
    case 'answered': {
      // (Words this phone sent by itself: quiet either way. The view says if they went.)
      if (answerSends.shift() === 'auto') break;
      answerSending = answerAgain = false;
      pendingAnswer = null;
      const picked = !!answerTap;
      if (m.ok) answerTapTaken = picked;
      else answerTap = '';
      answerErr = m.ok
        ? ''
        : ({
            closed: 'Answers are closed now.',
            bad: picked ? "That answer wasn't taken. Try again." : 'Type an answer first.',
            slow: 'Too many tries: wait a few seconds.',
          }[m.reason ?? 'bad'] ?? "That didn't work. Try again.");
      if (m.ok) {
        vibrate(40);
        if (!picked) saveDraft('answer');
      }
      break;
    }
    case 'kicked': {
      seatMoved = false;
      pendingWager = pendingAnswer = null;
      wagerSending = wagerAgain = answerSending = answerAgain = false;
      const team = !!view?.teams;
      seatId = null;
      view = null;
      saveSeat(null);
      // Freed: the host gave the seat to the player's other phone (no block: this one can still take it back).
      const [title, text] = m.freed
        ? [
            'The host freed your name',
            team
              ? 'So you can join from another phone. If that’s this one, pick your team again.'
              : tap('So you can take it on another phone. If that’s this one, tap your name again.'),
          ]
        : [
            team ? 'The host took you off the team' : 'The host signed this phone out',
            team ? 'You can pick a team again.' : tap('You can tap your name again.'),
          ];
      notice = { title, text, button: { label: team ? 'Pick a team' : 'Pick your name', run: () => ((notice = null), render()) } };
      break;
    }
    case 'closed':
      ended();
      return;
    case 'probe':
      // Straight back, before anything else: the room times the round trip from its probe to this.
      send({ t: 'echo', id: m.id });
      return;
    case 'pong':
      lastPong = Date.now();
      offset = m.serverNow - (m.at + Date.now()) / 2;
      // A connection check answered: it's alive.
      if (!probeTimer) return;
      clearTimeout(probeTimer);
      probeTimer = 0;
      break;
  }
  render();
}

function denied(reason: DenyReason): void {
  const wasRejoin = rejoining;
  rejoining = false;
  if (reason === 'full') {
    // Not for good: the room makes way when phones without a seat sit idle. Try again in a while. (In a team game
    // everyone holds a place, so it may stay full: the name form says so.)
    if (teamPick && teamAsked) fullJoin = true;
    teamAsked = false;
    fullTries++;
    notice = { title: 'This game is full', text: 'Too many phones are connected right now. Trying again in a moment…', full: true };
    if (ws) dropped(ws);
    return;
  }
  if (reason === 'slow-down') {
    // Not a no: the seat this phone holds (if any) stays saved for the next try.
    pendingName = null;
    newForm = false;
    teamAsked = false;
    seatsNote = 'Too many tries: wait a minute, then try again.';
    return;
  }
  if (wasRejoin || reason === 'bad-token') {
    saveSeat(null);
    // Its old buzzer goes too: the seat list (sent while it was rejoining) is what's on screen now.
    seatId = null;
    view = null;
    result = null;
  }
  // A name someone else has, or a missing one, keeps the name form up to try again, the reason under the box (a new
  // player's too: sent back to the list, they'd have to find ＋ I'm new again, maybe below the screen).
  const nameNo = reason === 'name-taken' || reason === 'need-name';
  const keepNew = !!pendingName && !teamPick && nameNo;
  const keepForm = !!teamPick && teamAsked && nameNo;
  pendingName = null;
  newForm = keepNew;
  teamAsked = false;
  if (teamPick && !keepForm) teamPick = null;
  if (keepNew) {
    // (If the name is theirs, their seat is on the list Back goes to.)
    $('new-err').textContent =
      reason === 'name-taken'
        ? tap('A player already has that name: add a letter, or pick another. If it’s you, go Back and tap your name.')
        : 'Type a name with letters in it.';
    retype = 'new-in';
    return;
  }
  if (keepForm) {
    $('team-err').textContent =
      reason === 'name-taken' ? 'A team or someone in the game already has that name: add a letter, or pick another.' : 'Type your name first.';
    retype = 'team-in';
    return;
  }
  seatsNote = tap(
    {
      taken: wasRejoin
        ? 'Someone else has your name now. Tap your name again.'
        : 'Someone is already playing as that name. If it’s you on a new phone, ask the host to free it.',
      'unknown-seat': "That player isn't in the game any more.",
      rejected: "The host didn't let you in.",
      'no-new': "The host isn't taking new players.",
      'bad-token': seats?.teams ? 'You’re not on a team any more. Pick your team again.' : 'This phone was signed out. Tap your name again.',
      locked: 'The host has locked the player list.',
      blocked: seats?.teams
        ? 'The host took you off that team. Pick another one, or ask the host.'
        : 'The host took you off that name. Pick another, or ask the host.',
      'name-taken': 'A player already has that name. If it’s you, tap it; if not, pick another name.',
      'need-name': seats?.teams ? 'Pick your team, then type your name.' : 'Type a name with letters in it.',
    }[reason] ?? "That didn't work. Try again.",
  );
}

/**
 * "Not you?" asks first, on the page under the link (it's right under the buzz button), not with the browser's own box:
 * an app's built-in browser (where stream links often open) may never show that one, and the link would do nothing.
 * Opened with the keys, they go to Keep playing.
 */
function askLeave(e: MouseEvent): void {
  drawLeave();
  if (!$('leave-ask').hidden) return;
  $('leave-ask').hidden = false;
  // (On a short phone with a clue up it opens below the screen, and the tap would look like it did nothing.)
  $('leave-ask').scrollIntoView({ block: 'nearest' });
  $('leave').setAttribute('aria-expanded', 'true');
  news(sentences([$('leave-q').textContent ?? '']));
  if (e.detail === 0) $('leave-no').focus();
}

/** The question and the button that gives the seat up: who it is, and whether the seats are locked (as it is now). */
function drawLeave(): void {
  // (A seated phone hears it in its view: the seat list it last saw may be from before the lock, or before an unlock.)
  const locked = view ? !!view.locked : !!seats?.locked;
  const lock = 'The host has locked the player list: you can’t get back in until they unlock it.';
  // Teams: this person leaves; the team goes on without them.
  const teams = !!(view?.teams || seats?.teams);
  const name = view?.you?.name ?? '';
  const team = teams ? name || 'this team' : '';
  $('leave-q').textContent = team
    ? locked
      ? `Leave ${team}? ${lock}`
      : `Leave ${team} to pick a team and your name again? Your team plays on.`
    : locked
      ? `Give up this player? ${lock}`
      : 'Give up this player and pick again?';
  $('leave-yes').textContent = team ? `Leave ${team}` : name ? `Give up ${name}` : 'Give up this player';
}

/** Keep playing (or Esc): the question goes; keys that were on it go back to the link. */
function keepSeat(): void {
  if ($('leave-ask').hidden) return;
  const inside = $('leave-ask').contains(document.activeElement);
  $('leave-ask').hidden = true;
  $('leave').setAttribute('aria-expanded', 'false');
  if (inside) $('leave').focus();
}

/** Lets go of this seat to pick again. */
function leaveSeat(): void {
  send({ t: 'leave' });
  pendingWager = pendingAnswer = null;
  wagerSending = wagerAgain = answerSending = answerAgain = false;
  saveSeat(null);
  seatId = null;
  view = null;
  result = null;
  seatsNote = '';
  render();
}

// ---- buzzing ----

const serverNow = () => Date.now() + offset;

/** at: when the press happened (an event's timeStamp, same clock as performance.now()). */
function buzz(at = performance.now()): void {
  if (!view || view.phase === 'lobby') return;
  // Passed: the buzzer does nothing until the pass is taken back. Paused (the host covered the screen): nothing either.
  if (view.pass?.passed || view.paused || view.cover) return;
  lastPress = performance.now();
  lostArm = -1;
  const reactMs = litArm === view.armId && view.phase === 'armed' ? Math.max(0, Math.round(at - litAt)) : undefined;
  vibrate(30);
  const b = $('buzz');
  b.classList.add('pressed');
  setTimeout(() => b.classList.remove('pressed'), 120);
  // Kept until the room answers: a connection that turns out dead sends it again once back (see resendHeld).
  const answered = !!result && result.armId === view.armId;
  // (The first press of the arm: the one whose reaction time counts.)
  if (!answered && held?.armId !== view.armId) held = { armId: view.armId, ...(reactMs !== undefined ? { reactMs } : {}), on: null };
  if (!connected) return render();
  // Someone mashing the button: one buzz goes every BUZZ_GAP_MS at most (the room counts one per arm anyway, and a
  // stream of them would look like a flood).
  if (performance.now() - lastSent < BUZZ_GAP_MS) return;
  lastSent = performance.now();
  sendBuzz(view.armId, reactMs);
  if (!answered) awaitAnswer(view.armId);
}

/**
 * Pass, or take the pass back: once per press, and none while one is on its way (the view says when it's in). A
 * double tap passes once, never passes and takes it back.
 */
function pass(): void {
  const p = view?.pass;
  if (!p?.can || !connected || $('pass').hidden) return;
  if (passSent && performance.now() - passSent.at < PASS_WAIT_MS) return;
  vibrate(20);
  passSent = { id: p.id, on: !p.passed, at: performance.now() };
  send({ t: 'pass', id: p.id, on: !p.passed });
  clearTimeout(passTimer);
  passTimer = window.setTimeout(() => ((passSent = null), render()), PASS_WAIT_MS);
  render();
}

function sendBuzz(armId: number, reactMs?: number): void {
  send({ t: 'buzz', armId, ...(reactMs !== undefined ? { reactMs } : {}) });
  if (held?.armId === armId) held.on = ws;
}

/** Shows the buzz is on its way until the room answers; no answer means the connection is dead (start again at once). */
function awaitAnswer(armId: number): void {
  const s = ws;
  sendingArm = armId;
  clearTimeout(sendingTimer);
  sendingTimer = window.setTimeout(() => {
    if (ws === s && s && sendingArm >= 0) {
      sendingArm = -1;
      attempts = 0;
      dropped(s, 0);
    }
  }, BUZZ_ANSWER_MS);
  render();
}

/**
 * A wager or an answer just sent: the room always replies ("wagered", "answered"), so none soon means the connection may
 * be dead though open (no pong for 25 s takes half a minute to notice). Check it, and start again if no pong comes:
 * "The connection dropped…" in seconds, not "Sending…" for half a minute. (A slow room that's there still pongs.)
 */
function awaitReply(): void {
  const s = ws;
  clearTimeout(replyTimer);
  replyTimer = window.setTimeout(() => {
    if (ws === s && (wagerSending || answerSending)) probe();
  }, BUZZ_ANSWER_MS);
}

/**
 * Back in the seat on a new connection with a press the room never answered: it goes again if the buzzers are still
 * open (or someone is answering: it joins the queue) for that arm; otherwise "Your buzz didn't get through".
 */
function resendHeld(v: PhoneView): void {
  if (!held || held.on === ws || !connected) return;
  const h = held;
  if (v.armId === h.armId && (v.phase === 'armed' || v.phase === 'answering')) {
    sendBuzz(h.armId, h.reactMs);
    awaitAnswer(h.armId);
  } else {
    held = null;
    // Pressing again counts while the buzzers are open (or joins the queue while someone answers); not once closed.
    if (v.phase === 'armed' || v.phase === 'answering') lostArm = v.armId;
  }
}

/** What this seat's wager round shows now, to tell whether someone else put in a newer one (pendingWager.seen). */
const wagerSeen = (w: PhoneWager | undefined): string => (w ? `${w.amount ?? ''} ${w.host ? 'host' : ''} ${w.by ?? ''} ${w.hidden ? 'hidden' : ''}` : '');
/** The same for its answer round. */
const answerSeen = (a: PhoneView['answer']): string => (a ? JSON.stringify([a.text ?? '', a.pick ?? '', a.by ?? '', !!a.hidden, a.auto ?? '']) : '');

/**
 * Back in the seat on a new connection with a wager or an answer the room never answered: it goes again once, if its
 * round is still open and nothing newer is in. Already there (the view shows it as this phone's, its round open or
 * closed since): "📨 Sent". Someone else's newer one in (a teammate's, the host's): not sent, and the line says what's
 * in. Not there and its round closed meanwhile: "Not sent: the wagers closed while you were reconnecting" on the buzzer.
 */
function resendPending(v: PhoneView): void {
  if (!connected) return;
  const pw = pendingWager;
  if (pw && pw.on !== ws) {
    const w = v.wager;
    pendingWager = null;
    wagerSending = wagerAgain = false;
    if (pw.seat !== seatId) {
      // (Another seat now: nothing of the old one's goes.)
    } else if (w?.mine && w.id === pw.id && w.amount === pw.amount && !w.host && (!w.by || !!w.byYou)) {
      // It got there (also when its round closed meanwhile: the room had it before).
    } else if (!w?.mine || w.id !== pw.id || !w.open) lostSend = { id: pw.id, text: 'Not sent: the wagers closed while you were reconnecting' };
    else if (wagerSeen(w) === pw.seen) {
      send({ t: 'wager', id: pw.id, amount: pw.amount });
      pendingWager = { ...pw, on: ws };
      wagerSending = wagerAgain = true;
      awaitReply();
    }
  }
  const pa = pendingAnswer;
  if (pa && pa.on !== ws) {
    const a = v.answer;
    pendingAnswer = null;
    answerSending = answerAgain = false;
    if (pa.pick) answerTap = '';
    if (pa.seat !== seatId) {
      // (Another seat now.)
    } else if (
      a?.mine &&
      a.id === pa.id &&
      (pa.pick ? a.pick === pa.pick : a.text !== undefined && sameAnswer(pa.text ?? '', a.text)) &&
      !a.auto &&
      (!a.by || !!a.byYou)
    ) {
      // It got there (also when its round closed meanwhile).
    } else if (!a?.mine || a.id !== pa.id || !a.open) lostSend = { id: pa.id, text: 'Not sent: the answers closed while you were reconnecting' };
    else if (answerSeen(a) === pa.seen) {
      if (pa.pick) answerTap = pa.pick;
      sendAnswer({ t: 'answer', id: pa.id, ...(pa.pick ? { pick: pa.pick } : { text: pa.text }) }, 'own');
      pendingAnswer = { ...pa, on: ws };
      answerSending = answerAgain = true;
      awaitReply();
    }
  }
}

function stopSending(): void {
  sendingArm = -1;
  clearTimeout(sendingTimer);
}

function vibrate(p: number | number[]): void {
  try {
    navigator.vibrate?.(p);
  } catch {
    // not on this phone
  }
}

// ---- sound and flash (iPhones have no vibration) ----

const SOUND_KEY = 'brainrot-buzzer:sound';
let soundOn = (() => {
  try {
    return localStorage.getItem(SOUND_KEY) !== 'off';
  } catch {
    return true;
  }
})();
let audio: AudioContext | null = null;

/** Made (or woken) on a tap: phones only let a page play sound after one. */
function unlockAudio(): void {
  if (!soundOn) return;
  try {
    audio ??= new AudioContext();
    if (audio.state === 'suspended') void audio.resume();
  } catch {
    audio = null;
  }
}

/** A short beep: one note for BUZZ!, two going up for "you're answering" (a quiet one for a nudge: `volume`). */
function beep(notes: number[], volume = 0.25): void {
  if (!soundOn || !audio || audio.state !== 'running') return;
  const t0 = audio.currentTime;
  notes.forEach((hz, i) => {
    const o = audio!.createOscillator();
    const g = audio!.createGain();
    o.type = 'sine';
    o.frequency.value = hz;
    const at = t0 + i * 0.11;
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(volume, at + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, at + 0.1);
    o.connect(g).connect(audio!.destination);
    o.start(at);
    o.stop(at + 0.12);
  });
}

/** The soft cues played, by kind of event (its key; '' while there's none), so each plays once, as it comes. */
const softCued: Record<string, string> = {};

/**
 * Notes the events on screen now, by kind (a key each, '' for none): true when one is new. A kind that goes and comes
 * back (a second "Your pick!" after a clue) is new again. Paused (⬛ Cover), nothing is noted.
 */
function softCues(events: Record<string, string>, paused: boolean): boolean {
  // (Paused, nothing changes: what was up before comes back after it without a nudge.)
  if (paused) return false;
  let fresh = false;
  for (const [kind, key] of Object.entries(events)) {
    if (key && key !== softCued[kind]) fresh = true;
    softCued[kind] = key;
  }
  return fresh;
}

/** A soft nudge: a short buzz and a quiet low beep, no flash (gentler than BUZZ! lighting or "You're answering!"). */
function softCue(): void {
  vibrate(60);
  beep([523], 0.08);
}

function flash(): void {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const f = $('flash');
  f.classList.remove('on');
  void f.offsetWidth; // restart the animation
  f.classList.add('on');
}

function drawSound(): void {
  const b = $('sound');
  // The bell and a word for its state (a bare bell didn't say what it was), and a tooltip saying what a tap does.
  const word = document.createElement('small');
  word.textContent = soundOn ? 'Sound on' : 'Muted';
  b.replaceChildren(soundOn ? '🔔 ' : '🔕 ', word);
  b.title = fine.matches
    ? soundOn
      ? 'Sound is on: click to mute the buzzer sounds'
      : 'Sound is off: click to hear the buzzer sounds'
    : soundOn
      ? 'Sound is on: tap to mute this phone'
      : 'Sound is off: tap to hear the buzzer sounds on this phone';
  // Its name is the words on it ("Sound on" / "Muted"), so "tap Muted" works by voice too.
  b.removeAttribute('aria-label');
  b.removeAttribute('aria-pressed');
}

let wakeWanted = false;
async function wake(): Promise<void> {
  wakeWanted = true;
  try {
    await navigator.wakeLock?.request('screen');
  } catch {
    // not allowed right now (battery saver, no https): the screen may sleep
  }
}

// ---- drawing ----

/** The wager box was up when last drawn (the keys move with it). */
let wasBoxUp = false;

function show(id: ScreenId): void {
  // (Off the buzz screen: ＋ Pick any color goes, nothing sent.)
  if (id !== 's-buzz' && anyColor) closeAny('drop');
  // (And Your sheet.)
  if (id !== 's-buzz' && sheetOpen) closeSheet('drop');
  // (And "Not you?"'s question: off the buzz screen, nothing is given up.)
  if (id !== 's-buzz') {
    $('leave-ask').hidden = true;
    $('leave').setAttribute('aria-expanded', 'false');
  }
  for (const s of screens) $(s).hidden = s !== id;
  // (Turned away, or out of the room: a seat taken later, with a tap, doesn't move the keys.)
  if (id === 's-msg' || id === 's-code') seatByKeys = false;
  // (Every drawing of the buzz screen ends here, before it's painted: the question fits what's around it.)
  if (id === 's-buzz') fitClue();
}

// ---- a long question, fitted to the room left ----

/** What the question was last fitted for (see fitClue): the same again does nothing. */
let fitKey = '';
/** The question (and what's on) last fitted: a new one starts at its top. */
let fitFor = '';
let fitting = false;

/** The part of the screen in sight: above the on-screen keyboard (not a pinch-zoom's, which isn't the page's room). */
function seenHeight(): number {
  const vv = window.visualViewport;
  return vv && Math.abs(vv.scale - 1) < 0.01 ? vv.height : innerHeight;
}

/**
 * The answer box grows with what's typed: two lines at first, up to five (fewer above an on-screen keyboard: a third
 * of what's in sight at most), then it scrolls.
 */
function growAnswer(): void {
  const el = $<HTMLTextAreaElement>('answer-in');
  if (el.hidden || $('answer-form').hidden) return;
  const cs = getComputedStyle(el);
  const line = parseFloat(cs.lineHeight) || 28;
  const pad = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
  const border = parseFloat(cs.borderTopWidth) + parseFloat(cs.borderBottomWidth);
  const most = Math.max(2, Math.min(5, Math.floor((seenHeight() / 3 - pad - border) / line)));
  el.style.height = '';
  // (scrollHeight: its lines and padding, never under its two rows; the box's height takes in the border too.)
  const want = Math.max(el.scrollHeight, 2 * line + pad) + border;
  const h = Math.min(want, most * line + pad + border);
  el.style.height = `${Math.ceil(h)}px`;
  el.style.overflowY = want > h + 1 ? 'auto' : 'hidden';
}

/** The on-screen keyboard is up over the answer box. */
function keyboardUp(): boolean {
  return document.activeElement === $('answer-in') && seenHeight() < innerHeight - 150;
}

/** Where an element is on screen; null when it isn't drawn. */
const rectOf = (el: Element): DOMRect | null => (el.getClientRects().length ? el.getBoundingClientRect() : null);

/** The answer box's last line: Send, or "📨 Sent: …" under it ("Type an answer first." is over Send). */
const answerLast = (): HTMLElement =>
  ['answer-state', 'answer-err', 'answer-wait']
    .map((id) => $(id))
    .filter((el) => el.textContent?.trim())
    .reduce((last, el) => ((rectOf(el)?.bottom ?? 0) > (rectOf(last)?.bottom ?? 0) ? el : last), $('answer-send'));

/**
 * The room the question has (px), from what's around it as it's drawn now: the screen in sight, less the header and
 * what must stay in sight with it (what's on, above it; BUZZ!, the key hint, the name and score, or the open box's
 * Send, or its last choice). One above the other, 🎨 and "Not you?" may go one scroll down. With the keyboard up over
 * the answer box: that box, from the question to its last line.
 */
function clueRoom(sec: HTMLElement, kbd: boolean): number {
  const c = $('clue').getBoundingClientRect();
  const side = $('clue').parentElement!.getBoundingClientRect();
  const H = seenHeight();
  const grid = getComputedStyle(sec).display === 'grid';
  if (kbd) {
    // (Side by side, the box is beside the question: its column gets the screen in sight.)
    if (grid) return H - 16 - (side.height - c.height);
    return H - 16 - (c.top - (rectOf($('clue-cap')) ?? c).top) - (answerLast().getBoundingClientRect().bottom - c.bottom);
  }
  const s = getComputedStyle(sec);
  const header = document.querySelector('header')!.getBoundingClientRect().bottom + scrollY;
  const free = H - header - parseFloat(s.paddingTop) - parseFloat(s.paddingBottom) - parseFloat(getComputedStyle(document.body).paddingBottom);
  if (grid) {
    // Side by side: the question's column, top to bottom, all of it (BUZZ! or the box on the right is in the middle of
    // the column's height: a column running off the screen would take them down with it).
    const gap = parseFloat(s.rowGap) || 0;
    const foot = document.querySelector('.side.foot')!.getBoundingClientRect().height;
    // (A card under the question keeps room for its Tap to see, as the CSS does; the note about missed cards, its own.)
    const cards = $('cards');
    const under =
      sec.classList.contains('cards-aside') && rectOf(cards) ? gap + (cards.querySelector('.card') ? Math.min(190, 0.4 * innerHeight) : cards.scrollHeight) : 0;
    // (Pass has a row of its own over the name, and its gap, whether it's up or not. In a tall window Pass is under
    // BUZZ!, not in the question's column: the row is empty there, its gap still kept.)
    const passBox = rectOf($('pass'));
    const pass = gap + (passBox && passBox.left < side.right ? passBox.height : 0);
    return free - (side.height - c.height) - gap - foot - under - pass;
  }
  // One above the other: what's above and below it moves with it, so its own height doesn't change theirs. (On a touch
  // screen, cards under BUZZ! come between it and the name: there BUZZ! is the last that must stay.)
  const keep = [
    $('buzz'),
    $('pass'),
    $('wager-send'),
    $('answer-send'),
    // (Multiple choice: the last choice, in Send's place.)
    ...($('answer-choices').lastElementChild ? [$('answer-choices').lastElementChild!] : []),
    ...(sec.classList.contains('cards-under') && !fine.matches ? [] : [$('pass-who'), $('keys'), $('me'), $('sheet')]),
  ];
  // (A box up: the lines under it, "Sending…", "📨 Sent: B", "Not sent yet…" or why one wasn't taken, count as the room
  // kept for them (their min-height) whatever they say now, so a tap or a keystroke never fits the question again and
  // moves the box. What they take is their height and margins: a squeezed question's red line is drawn in the gaps
  // between the box and Send answer, taking none.)
  const notes = !$('answer-form').hidden ? ['answer-state', 'answer-err', 'answer-wait'] : !$('wager-form').hidden ? ['wager-state', 'wager-err'] : [];
  const takes = (el: HTMLElement): number => {
    const s = getComputedStyle(el);
    return el.getBoundingClientRect().height + parseFloat(s.marginTop) + parseFloat(s.marginBottom) - parseFloat(s.minHeight);
  };
  // (One not drawn, the waiting line with choices up, takes nothing: not its margins either.)
  const extra = keep.includes($('me')) ? notes.reduce((n, id) => n + Math.max(0, rectOf($(id)) ? takes($(id)) : 0), 0) : 0;
  const below = Math.max(c.bottom, ...keep.map((el) => rectOf(el)?.bottom ?? c.bottom)) - c.bottom - extra;
  return free - (c.top - side.top) - below;
}

/**
 * Fits the question to the room it has (clueRoom): its words smaller as needed, down to 15px on a touch screen and 16px
 * with a mouse; past that it scrolls, its bottom edge faded until the end, with ▼ More (▲ Top at the end). Runs as the
 * buzz screen is drawn and when the screen, or what's around the question, changes size, but works again only when
 * something it goes by has changed: a player keeps their place, and BUZZ! lighting, a keystroke or a score cost
 * nothing. During a clue it goes by the question and the screen only, so a card coming under BUZZ! or a score never
 * moves it.
 */
function fitClue(): void {
  const sec = $('s-buzz');
  if (fitting || sec.hidden) return;
  fitting = true;
  try {
    refitClue(sec);
  } finally {
    fitting = false;
  }
}

function refitClue(sec: HTMLElement): void {
  const clue = $('clue');
  const cap = $('clue-cap');
  // (The answer under it too: coming, it takes room from the question.)
  const shown = $('clue-answer');
  const asked = `${cap.hidden ? '' : cap.textContent}\n${clue.textContent}\n${shown.hidden ? '' : shown.textContent}`;
  const kbd = keyboardUp();
  // (Multiple choice: which ones, as their buttons take the room a box would.)
  const box = ['wager-form', 'answer-form'].find((id) => !$(id).hidden) ?? '';
  const up = box === 'answer-form' && !$('answer-choices').hidden ? `choices ${choicesKey}` : box;
  // (With the keyboard up, the answer box's height too: a line typed that grows it fits them again, the box's last line
  // kept above the keyboard.)
  const grown = kbd ? Math.round($('answer-in').getBoundingClientRect().height) : 0;
  let key = JSON.stringify([asked, innerWidth, innerHeight, Math.round(seenHeight()), fine.matches, kbd, up, $('buzz').hidden, grown]);
  if (!clue.textContent?.trim()) {
    if (key === fitKey) return;
    fitKey = key;
    fitFor = '';
    clue.style.removeProperty('font-size');
    clue.style.removeProperty('--clue-room');
    clue.classList.remove('long');
    cap.classList.remove('long');
    sec.classList.remove('squeezed');
    return noMore();
  }
  // Between clues, what's around the question counts too (a card opening, a box's notes growing).
  const lobby = view?.phase === 'lobby';
  let room = lobby ? Math.floor(clueRoom(sec, kbd)) : 0;
  const base = key;
  if (lobby) key += ` ${room}`;
  const fits = () => clue.scrollHeight <= clue.clientHeight;
  if (key === fitKey) {
    // (The same fit, but its words no longer fit: its column got narrower, as a page scrollbar coming with a card
    // makes it on a computer. It says it scrolls, moving nothing: it's at its full height already.)
    if (!clue.classList.contains('scrolls') && !fits()) scrolls();
    return;
  }
  fitKey = key;
  if (!lobby) room = Math.floor(clueRoom(sec, kbd));
  // The place: as far down (or at the end) as it was, unless it's a new question.
  const same = asked === fitFor;
  fitFor = asked;
  const atEnd = clue.classList.contains('scrolls') && clue.scrollTop + clue.clientHeight >= clue.scrollHeight - 2;
  const share = clue.scrollHeight ? clue.scrollTop / clue.scrollHeight : 0;
  // The room (never under 2.6 lines, so two and ▼ More show, nor under 3 at the smallest size, so a question of three
  // lines always shows whole), and the biggest size that fits it, a quarter pixel at a time, from the page's own size
  // down to the smallest (never above the page's: a short laptop window starts lower).
  clue.classList.remove('scrolls', 'more');
  clue.style.removeProperty('font-size');
  const start = parseFloat(getComputedStyle(clue).fontSize);
  const smallest = Math.min(start, fine.matches ? 16 : 15);
  const floor = Math.ceil(Math.max(start * 2.6, smallest * 3) * 1.3);
  // (A short screen, the box to type in under the question, no keyboard: a question that doesn't fit even at its
  // smallest size gets the room kept for why an answer wasn't taken too, `squeezed` in the CSS. Only then: one that
  // fits has room to spare, its column centred, and a line coming under the box would move it. Decided with that room
  // kept, so it comes out the same each time.)
  if (sec.classList.contains('squeezed')) {
    sec.classList.remove('squeezed');
    room = Math.floor(clueRoom(sec, kbd));
  }
  if (shortScreen.matches && !kbd && box === 'answer-form' && !$('answer-in').hidden && getComputedStyle(sec).display !== 'grid') {
    clue.style.setProperty('--clue-room', `${Math.max(floor, room)}px`);
    clue.style.overflow = 'hidden';
    clue.style.fontSize = `${smallest}px`;
    if (!fits()) {
      sec.classList.add('squeezed');
      const more = Math.floor(clueRoom(sec, kbd));
      // (Only where it gives the question room: not where that room isn't counted under it, as under a card.)
      if (more > room) room = more;
      else sec.classList.remove('squeezed');
    }
    clue.style.removeProperty('font-size');
  }
  // (Between clues the room is in the key: as it is now.)
  if (lobby) fitKey = `${base} ${room}`;
  clue.style.setProperty('--clue-room', `${Math.max(floor, room)}px`);
  // (Measured with no scrollbar: where one takes room, one left from a size that didn't fit would make every size
  // after it look too big.)
  clue.style.overflow = 'hidden';
  let size = start;
  if (!fits()) {
    let [lo, hi] = [smallest, start];
    clue.style.fontSize = `${lo}px`;
    const mid = () => Math.round(((lo + hi) / 2) * 4) / 4;
    if (fits())
      for (let m = mid(); m > lo && m < hi; m = mid()) {
        clue.style.fontSize = `${m}px`;
        if (fits()) lo = m;
        else hi = m;
      }
    size = lo;
    clue.style.fontSize = `${size}px`;
  }
  clue.style.removeProperty('overflow');
  // Past three lines: left-aligned (ragged centred lines are hard to follow), what's on with it.
  const long = clue.scrollHeight / (size * 1.3) > 3.5;
  clue.classList.toggle('long', long);
  cap.classList.toggle('long', long);
  if (fits()) {
    noMore();
    clue.scrollTop = 0;
  } else {
    // Still more than fits: it scrolls (the arrow keys too, once Tab is on it), with ▼ More, which never goes while it
    // does (the keys on it would fall to the page, where Space buzzes).
    scrolls();
    clue.scrollTop = !same ? 0 : atEnd ? clue.scrollHeight : Math.round(share * clue.scrollHeight);
    drawMore();
  }
  // The keyboard up over the answer box: the question's top just under the top of what's in sight, the box under it;
  // with no room for both (a card between them, a small phone), or the box beside it, the box's last line just above
  // the keyboard, the question one scroll up. (8px from the edge: their scroll-margin. This scrolls what's in sight
  // too, where the page itself can't scroll that far.)
  if (kbd) {
    if (room >= floor && getComputedStyle(sec).display !== 'grid') (cap.hidden ? clue : cap).scrollIntoView({ block: 'start' });
    else answerLast().scrollIntoView({ block: 'end' });
  }
}

/** The question scrolls: room under its last line, the arrow keys (once Tab is on it), and ▼ More. */
function scrolls(): void {
  const clue = $('clue');
  clue.classList.add('scrolls');
  clue.tabIndex = 0;
  $('clue-more').hidden = false;
  drawMore();
}

/** ▼ More while there's more of the question below (its bottom edge faded); ▲ Top at its end. */
function drawMore(): void {
  const clue = $('clue');
  if (!clue.classList.contains('scrolls')) return;
  const end = clue.scrollTop + clue.clientHeight >= clue.scrollHeight - 2;
  clue.classList.toggle('more', !end);
  const pill = $('clue-more');
  const text = end ? '▲ Top' : '▼ More';
  if (pill.textContent === text) return;
  pill.textContent = text;
  pill.setAttribute('aria-label', end ? 'Back to the top of the question' : 'Show more of the question');
}

/** The question fits: no ▼ More, and keys that were on it (or on the question) go to BUZZ!, or to the box that's up. */
function noMore(): void {
  const clue = $('clue');
  const pill = $('clue-more');
  const at = document.activeElement;
  if (at === pill || at === clue) {
    const box = !$('answer-form').hidden ? (choiceFocus() ?? $('answer-in')) : !$('wager-form').hidden ? $('wager-in') : null;
    // (On a touch screen, not into a box: that would open the keyboard.)
    const to = !$('buzz').hidden ? $('buzz') : fine.matches ? box : null;
    if (to) to.focus({ preventScroll: true });
    else (at as HTMLElement).blur();
  }
  clue.classList.remove('scrolls', 'more');
  clue.removeAttribute('tabindex');
  pill.hidden = true;
}

/** What a screen reader hears: the screen's main words, said again whenever they change. */
function say(text: string): void {
  const live = $('live');
  if (live.textContent !== text) live.textContent = text;
}

/** Bits of text as sentences: a full stop only where one isn't already ("Get ready…", not "Get ready….""). */
const sentences = (parts: string[]): string =>
  parts
    .filter(Boolean)
    .map((x) => (/[.!?…]$/.test(x) ? x : `${x}.`))
    .join(' ');

/** What the reconnecting overlay says ("Reconnecting…", or what to check after a while): screens say it first. */
const awayText = (): string => $('overlay-text').textContent || 'Reconnecting…';

function render(): void {
  const away = !connected && everConnected && !notice?.final && !notice?.full && !!code;
  $('overlay').hidden = !away;
  // Long gone: say what's wrong, and offer a try now (it keeps trying on its own too). The phone's own network is up:
  // it's the buzzer server, which the host's screen shows too (a whole room checking their Wi-Fi would be no help).
  // Only a phone the browser says is offline is told to check its Wi-Fi (at once, before a single try: so not "Still
  // trying").
  const long = away && (attempts > 3 || !navigator.onLine);
  $('overlay-text').textContent = !long
    ? 'Reconnecting…'
    : navigator.onLine
      ? 'Can’t reach the game’s buzzer server right now: the host has been told. Keep this page open.'
      : `No internet on this ${fine.matches ? 'device' : 'phone'}: check your ${fine.matches ? 'internet connection' : 'Wi-Fi or mobile data'}. This page reconnects by itself.`;
  $('overlay-retry').hidden = !long;
  // The page behind the overlay can't be reached (a screen reader or Tab would land on a buzzer that does nothing).
  // That drops focus, so a half-typed answer gets it back (and the phone keyboard) once reconnected.
  const main = document.querySelector('main')!;
  if (main.inert !== away) {
    const had = document.activeElement;
    if (away) awayFocus = had instanceof HTMLElement && main.contains(had) ? had : null;
    main.inert = away;
    const back = away ? null : awayFocus;
    if (!away) awayFocus = null;
    // After the rest of render(), when the screen it's on may have changed: only if it still shows and nothing
    // else took focus meanwhile.
    if (back)
      queueMicrotask(() => {
        const now = document.activeElement;
        if (back.isConnected && back.getClientRects().length && (!now || now === document.body || $('overlay').contains(now)))
          back.focus({ preventScroll: true });
      });
  }
  $('sound').hidden = !(seatId && view?.you);
  // Cards go with the seat (and the game): only the buzz screen has them.
  if (notice || !(seatId && view?.you)) dropCards();
  placeCodeForm(!!code && !!notice?.code);
  if (!code) return show('s-code');
  if (notice) {
    const fresh = $('s-msg').hidden;
    $('msg-title').textContent = notice.title;
    $('msg-text').textContent = notice.text;
    const btn = $('msg-btn');
    btn.hidden = !notice.button;
    btn.textContent = notice.button?.label ?? '';
    say(`${notice.title}. ${notice.text}`);
    show('s-msg');
    // Desktop: the keys go to the notice as it comes up (its title, read first), not to its button: Space, pressed a
    // moment ago to buzz, would take it before it's read ("Join another game" leaves the result). Enter takes it.
    if (fresh && fine.matches) $('msg-title').focus({ preventScroll: true });
    return;
  }
  if (away) say(awayText());
  if (seatId && view?.you) return renderBuzz(view);
  // (The name asked as, so a typo shows: Cancel goes back to change it.)
  if (pendingName) return wait(`Asked to join as ${pendingName}. Waiting for the host to let you in…`, true);
  if (newForm) {
    show('s-new');
    retypeName('new-in');
    return;
  }
  if (teamPick && seats?.teams && !rejoining) return renderTeam(teamPick);
  if (seats && !rejoining) return renderSeats(seats);
  wait('Connecting…');
}

/** `cancel`: the phone is asking to join, and can take it back. */
function wait(text: string, cancel = false): void {
  $('wait-text').textContent = text;
  $('wait-cancel').hidden = !cancel;
  if (connected) say(text);
  show('s-wait');
}

/** Teams: the name form for the team tapped. */
function renderTeam(t: SeatsMsg['seats'][number]): void {
  const wasHidden = $('s-team').hidden;
  $('team-title').textContent = `Join ${t.name}`;
  $('team-dot').style.background = t.color;
  $('team-on').textContent = t.members?.length ? `On it: ${t.members.join(', ')}` : 'Nobody on it yet';
  const inp = $<HTMLInputElement>('team-in');
  if (wasHidden) {
    if (!inp.value) inp.value = loadName();
    $('team-err').textContent = '';
  }
  if (fullJoin) {
    fullJoin = false;
    $('team-err').textContent = `The game is full (${MAX_PHONES} phones at most): try again when someone leaves.`;
  }
  // (The error has its own alert.)
  say(sentences([`Join ${t.name}`, t.members?.length ? `On it: ${t.members.join(', ')}` : '', 'Type your name']));
  show('s-team');
  if (wasHidden) inp.focus();
  retypeName('team-in');
}

/** The name form's box back in use, its name selected, after the room turned the name down (see retype). */
function retypeName(id: 'new-in' | 'team-in'): void {
  if (retype !== id) return;
  retype = null;
  const box = $<HTMLInputElement>(id);
  box.focus();
  box.select();
}

/**
 * Every name is taken, none of them this phone's, and there's no ＋ I'm new: a viewer with the link. One line says so
 * (each name just “Taken”), not “ask the host to free it” on every name.
 */
const everyTaken = (s: SeatsMsg): boolean => {
  const saved = loadSeat();
  return !s.teams && !s.allowNew && !s.locked && s.seats.length > 0 && s.seats.every((x) => x.taken && x.id !== saved?.seatId);
};

/** The seats are locked and none on the list is this phone's (one that is can still be taken back here). */
const lockedOut = (s: SeatsMsg): boolean => {
  const saved = loadSeat();
  return !!s.locked && !s.seats.some((x) => x.id === saved?.seatId);
};

function renderSeats(s: SeatsMsg): void {
  if (s.title) $('title').textContent = s.title;
  const teams = !!s.teams;
  const allTaken = everyTaken(s);
  // The seat this phone still holds a claim to (another tab or phone took it back): tapping it takes it back here.
  const saved = loadSeat();
  // (Every seat taken, nobody new let in, or the seats locked with none of them this phone's: no name here can be
  // tapped, so the heading says why.)
  $('seats-title').textContent = lockedOut(s)
    ? 'The player list is locked'
    : teams
      ? 'Pick your team'
      : allTaken
        ? 'Every name is taken'
        : tap('Tap your name');
  const list = $('seat-list');
  // Redrawn only when what it shows changed (a tap on a name mid-redraw would be lost, and the keys' place too); the
  // name the keys were on keeps them.
  const key = JSON.stringify([s.seats, s.teams, s.locked, s.allowNew, saved?.seatId ?? null]);
  if (key === seatsKey && list.childElementCount) return renderSeatsRest(s);
  seatsKey = key;
  const had = document.activeElement instanceof HTMLElement && list.contains(document.activeElement) ? document.activeElement.dataset.seat : undefined;
  list.replaceChildren(
    ...s.seats.map((x, i) => {
      const mine = saved?.seatId === x.id;
      const b = document.createElement('button');
      b.className = 'seat';
      b.dataset.seat = x.id;
      b.disabled = !mine && (x.taken || !!s.locked);
      const dot = document.createElement('span');
      dot.className = 'dot';
      dot.style.background = x.color;
      const name = document.createElement('span');
      name.className = 'name';
      name.textContent = x.name;
      if (teams) {
        // Who is on it already, under the team's name.
        const who = document.createElement('span');
        who.className = 'who';
        const on = document.createElement('span');
        on.className = 'members';
        on.textContent = x.members?.length ? x.members.join(', ') : 'Nobody yet';
        who.append(name, on);
        b.append(dot, who);
        b.setAttribute('aria-label', `${x.name}${x.members?.length ? `: ${x.members.join(', ')}` : ''}`);
      } else if (x.taken && mine) {
        const who = document.createElement('span');
        who.className = 'who';
        const hint = document.createElement('span');
        hint.className = 'members hint';
        hint.textContent = tap('Yours, on another tab or phone · tap to take it back here');
        who.append(name, hint);
        b.append(dot, who);
        b.setAttribute('aria-label', `${x.name}: ${hint.textContent}`);
      } else if (x.taken) {
        // Taken: maybe by this player's old phone (a new phone, another browser). The host can free it.
        const who = document.createElement('span');
        who.className = 'who';
        const hint = document.createElement('span');
        hint.className = 'members hint';
        hint.textContent = `${x.away ? 'Taken (its phone is away)' : 'Taken'}${allTaken ? '' : ' · is this you on a new phone? Ask the host to free it'}`;
        who.append(name, hint);
        b.append(dot, who);
        b.setAttribute('aria-label', `${x.name}: ${hint.textContent}`);
      } else b.append(dot, name);
      if (s.locked && !x.taken) {
        const tag = document.createElement('span');
        tag.className = 'tag';
        tag.textContent = '🔒';
        b.append(tag);
      }
      // Desktop: the number key that takes it (1–9), on its right. (Not part of its name: a screen reader hears the
      // shortcut as such.)
      if (i < 9) {
        const k = document.createElement('kbd');
        k.className = 'key desk';
        k.setAttribute('aria-hidden', 'true');
        k.textContent = String(i + 1);
        b.append(k);
        if (fine.matches) b.setAttribute('aria-keyshortcuts', String(i + 1));
      }
      b.addEventListener('click', (e) => {
        seatsNote = '';
        // (The 1–9 keys click it too: no detail then either.)
        seatByKeys = e.detail === 0;
        unlockAudio();
        // Its own seat (or team place) back, with the token it holds: no name to give again.
        if (mine && saved) {
          rejoining = true;
          send({ t: 'join', seatId: saved.seatId, token: saved.token, device, page: PHONE_PAGE });
          return render();
        }
        // Teams: then your name (the room needs it to put you on the team).
        if (teams) {
          teamPick = x;
          teamAsked = fullJoin = false;
          return render();
        }
        send({ t: 'join', seatId: x.id, device, page: PHONE_PAGE });
        // Something at once: the room's answer can take a moment on a slow network.
        seatsNote = `Joining as ${x.name}…`;
        renderSeatsRest(s);
      });
      return b;
    }),
  );
  if (!s.seats.length) list.innerHTML = `<p class="note">${teams ? 'No teams yet' : 'No players yet'}. Wait for the host to add them.</p>`;
  if (had) list.querySelector<HTMLElement>(`[data-seat="${CSS.escape(had)}"]`)?.focus();
  renderSeatsRest(s);
}

/** The seats screen's other parts (redrawn every time). */
function renderSeatsRest(s: SeatsMsg): void {
  const teams = !!s.teams;
  $('new-btn').hidden = !s.allowNew || !!s.locked;
  $('host-away').hidden = s.hostHere;
  const away = hostAwayNote(!s.hostHere, false);
  if (away) $('host-away').textContent = away;
  // (Every seat taken: what to do, on a line of its own under the heading, then what's on screen.)
  const allTaken = everyTaken(s);
  const free = allTaken ? 'If one is yours on a new phone, ask the host to free it.' : '';
  $('seats-status').textContent = s.locked ? '🔒 The host has locked the player list.' : [free, s.note ?? ''].filter(Boolean).join('\n');
  $('seats-note').textContent = seatsNote;
  // (Locked with nothing to tap: the line under the heading says it, said once.)
  const head = lockedOut(s) ? '' : teams ? 'Pick your team.' : allTaken ? 'Every name is taken.' : tap('Tap your name.');
  say([head, seatsNote, s.locked ? 'The host has locked the player list.' : free, s.locked ? '' : sentences([s.note ?? '']), away].filter(Boolean).join(' '));
  show('s-seats');
}

/** Takes every card off this phone (its players stopped, its files let go). */
function dropCards(): void {
  wasCardsUp = false;
  cardsSaid = '';
  if ($('cards').hidden && !$('card-list').childElementCount) return;
  clearCards($('card-list'));
  $('cards').hidden = true;
  $('s-buzz').classList.remove('cards-up', 'cards-aside', 'cards-under');
}

function renderBuzz(v: PhoneView): void {
  const you = v.you!;
  $('title').textContent = v.title || 'Brainrot Buzzer';
  const b = $('buzz');
  const seat = anyColor ? hsvToHex(anyColor.hsv) : shownColor(you);
  b.style.setProperty('--seat', seat);
  b.style.setProperty('--seat-ink', textOn(seat));
  const sym = v.currency ?? '';
  // Wagers: the player's own box instead of the buzzer (or what's locked in; someone else wagering; sitting out).
  const wager = v.phase === 'lobby' && v.wager ? v.wager : null;
  /** The host covered the screen: everything waits (no buzzing; a box goes, its words kept, till it comes off). */
  // (⬛ Be right back: `paused` while something waits; `cover`, its words, in any phase from a room that sends them.)
  const paused = !!v.paused || !!v.cover;
  const boxUp = !!wager?.mine && wager.open && !paused;
  // The question while its clue is on (or answers are asked for it), what's on over it ("Science · $800"); above the
  // wager box, what's on screen ("Final Jeopardy! · US Presidents", "Daily Double — you're up!"; a Daily Double's
  // category over it, "Science · Daily Double", and its question once it shows). Written only when they change, so a
  // player keeps their place in a long question.
  const q = v.clue && (v.phase !== 'lobby' || v.answer || wager?.kind === 'dd') ? v.clue : null;
  const words = q?.text || (boxUp ? (v.status ?? '') : '');
  if ($('clue').textContent !== words) $('clue').textContent = words;
  const cap = $('clue-cap');
  if (cap.textContent !== (q?.caption ?? '')) cap.textContent = q?.caption ?? '';
  cap.hidden = !q?.caption;
  // The answer, once the host has shown it on screen (never sent before): under the question, said once as it comes.
  const shown = v.shownAnswer ? `Answer: ${foldLines(v.shownAnswer)}` : '';
  const answerEl = $('clue-answer');
  if (answerEl.textContent !== shown) {
    answerEl.textContent = shown;
    answerEl.title = shown;
    if (shown) news(shown);
  }
  answerEl.hidden = !shown;
  $('wager-form').hidden = !boxUp;
  // A ✍ clue: the answer box instead of the buzzer while answers are open.
  const ans = !boxUp && v.answer?.mine ? v.answer : null;
  const ansUp = !!ans?.open && !paused;
  $('answer-form').hidden = !ansUp;
  // Teams: you is your team; member is the name this phone joined it as.
  const team = !!v.teams;
  /**
   * This seat's latest result (PhoneView.result), whatever was ruled on: a buzz-in clue, a ✍ one, a Daily Double, the
   * Final, a partner clue's part, a 🏅 place. Not for one who had their go on another team (it's this team's).
   */
  const r = v.result && !you.out ? v.result : null;
  // Private cards: in the buzzer's place while nobody buzzes, the status line above them; above a box when one is up.
  const cards = v.cards?.list ?? [];
  const late = v.cards?.late ?? 0;
  const cardsUp = !!cards.length && v.phase === 'lobby' && !boxUp && !ansUp;
  b.hidden = boxUp || ansUp || cardsUp;
  const fresh = drawCards($('card-list'), cards);
  // A card new to this page: said once ("A card only you can see"; Tap to see is where the keys go), and the soft nudge
  // below (a short buzz and a quiet beep: an iPhone has no vibration, so a buzz alone came silently there).
  if (fresh.length) news(cardsLine(cards.filter((c) => fresh.includes(c.id))));
  $('cards').hidden = !cards.length && !late;
  $('cards-late').hidden = !late;
  $('cards-late').textContent = lateLine(late, team);
  // (The line over cards in the buzzer's place is filled in below, once what the buzzer would say is known.)
  if (!cardsUp) $('card-status').hidden = true;
  $('s-buzz').classList.toggle('cards-up', cardsUp);
  $('s-buzz').classList.toggle('cards-aside', !!(cards.length || late) && !cardsUp);
  // A buzzer that's up stays where the finger is: cards beside it go under it, not over (a box keeps its cards over it).
  $('s-buzz').classList.toggle('cards-under', !!cards.length && !b.hidden);
  cardsSaid = lateLine(late, team);
  // Desktop: the key that buzzes, under the buzzer (to a screen reader too: its shortcut and description). Not with a
  // box up (Space types there); nor under what isn't a buzzer between clues (below).
  keyHint(fine.matches && !b.hidden);
  // Your sheet shuts as a box or a new card comes up: there's something to do now, and the keys go to it (below).
  if (sheetOpen && ((ansUp && !wasAnsUp) || (boxUp && !wasBoxUp) || fresh.length)) closeSheet('drop');
  const at = document.activeElement;
  // Desktop: keys the player left on a button under the buzzer (🎨, a colour, Not you?) or on the sound go into a box as
  // it opens too: typing a wager or an answer is what's wanted then, and Space or Enter there would press that button.
  const parked = fine.matches && at instanceof HTMLButtonElement && !!at.closest('.foot, header');
  // (Keys on a long question or its ▼ More, from Tab or a click on the question, move on as if they were on BUZZ!.)
  const onClue = at === $('clue') || at === $('clue-more');
  // (Keys in a box as it goes, the Final's wager box as its answer box opens, say; or on a card's Tap to see, where they
  // wait between clues: Enter there would open the card, when it's meant for the box.)
  const inBox = $('answer-form').contains(at) || $('wager-form').contains(at);
  const covered = at instanceof HTMLElement && at.classList.contains('card-cover');
  /** The buzzer, while it's drawn (cards in its place take the keys then: below). */
  const buzzer = () => (b.hidden ? null : b);
  if (ansUp !== wasAnsUp) {
    const lost = !at || at === document.body || inBox || at === b || onClue || covered || (ansUp && parked);
    wasAnsUp = ansUp;
    // (Multiple choice: the one picked, or the first.)
    if (lost) queueMicrotask(() => (ansUp ? (choiceFocus() ?? $('answer-in')) : buzzer())?.focus());
  }
  // The keys (and a screen reader) follow: into the box as it opens, back to the buzzer as it goes.
  if (boxUp !== wasBoxUp) {
    const lost = !at || at === document.body || inBox || at === b || onClue || covered || (boxUp && parked);
    wasBoxUp = boxUp;
    if (lost) queueMicrotask(() => (boxUp ? $('wager-in') : buzzer())?.focus());
  }
  // A card coming in the buzzer's place takes the keys (and a screen reader) to its Tap to see, unless they're busy
  // elsewhere (reading another card, say); they go back to the buzzer as the cards go. (A Space press that began
  // before the move doesn't open it: see the keyup listener.)
  const newest = cardsUp ? (fresh[0] ?? (wasCardsUp ? null : cards[cards.length - 1].id)) : null;
  if (cardsUp !== wasCardsUp || newest) {
    // Cards making way for the buzzer close (a neighbour or a webcam would see an open one beside it, and it would push
    // the clue off the screen). One opened while the buzzer is up stays open.
    if (wasCardsUp && !cardsUp && !b.hidden) coverCards();
    const lost = !at || at === document.body || at === b || onClue || inBox || (cardsUp && parked) || (!cardsUp && $('cards').contains(at));
    wasCardsUp = cardsUp;
    // (Not to the buzzer while a box takes its place: the box has the keys.)
    const to = newest ? cardFocus(newest) : !cardsUp && !b.hidden ? b : null;
    if (lost && to) queueMicrotask(() => to.focus());
  }
  // (The answer box says its question as it opens: again if it opens again.)
  if (!ansUp) saidAsked = '';
  // Words not sent are kept for their round only (paused, the box comes back with them).
  if (!ansUp && !paused) saveDraft('answer');
  if (!boxUp && !paused) saveDraft('wager');
  // (A box in the buzzer's place: no Pass under it.)
  if (boxUp || ansUp) $('pass').hidden = $('pass-who').hidden = true;
  // A soft nudge (a short buzz and a quiet beep, no flash) as something comes for this seat: its own line ("Your pick!",
  // "Daily Double — you're up!", "Your turn!"), a box to fill, a verdict, everyone waiting on its wager, a new card (by
  // drawCards' fresh, so ↻ Send again of a card it has doesn't nudge). Each once, one nudge for them all. (A card nudges
  // under ⬛ Cover too: the host sent it on purpose, and it isn't new after the cover.)
  const nudge =
    softCues(
      {
        own: v.statusMine && v.status ? v.status : '',
        wager: boxUp ? wager!.id : '',
        answer: ansUp ? ans!.id : '',
        last: wager?.last ? wager.id : '',
        // (This seat's result, whatever was ruled on: by which ruling and how it went. Not by the arm: the buzzers opening
        // again for the others after a miss is the same result. Nor by what changed on the plate with it, which may come
        // a moment after it: the same result, its line just longer. A judged Daily Double's own line turns new with it:
        // still one nudge.)
        result: resultKey(r),
      },
      paused,
    ) || fresh.length > 0;
  drawClock();
  // (With a box up, now: it takes BUZZ!'s place, so no louder cue comes with it.)
  if (nudge && (boxUp || ansUp)) softCue();
  if (boxUp) return renderWager(v, wager!, sym);
  if (ansUp) return renderAnswer(v, ans!, sym);
  if (!ans) ((answerFor = ''), (answerErr = ''));
  answerTap = pickToShow = '';
  if (!paused) wagerFor = '';
  wagerErr = '';
  const left = Math.ceil((lockedUntil - serverNow()) / 1000);
  const mine = result && result.armId === v.armId ? result : null;
  /** This seat's buzz on this arm came while an early lock ran (it's over once `left` is 0, and the seat may buzz). */
  const early = mine?.outcome === 'locked' && mine.lockedUntil ? mine : null;
  let cls = '';
  let big = '';
  let small = '';
  /** What a screen reader hears instead of `small` (the early lock's countdown is said once, not every second). */
  let spoken: string | null = null;
  /** Nobody buzzes now (a partner clue): the button is greyed and does nothing, to a screen reader too. */
  let greyed = false;
  /** Between clues with nothing of this seat's to say: cards in the buzzer's place have the host's status line over them. */
  let plain = false;
  /** The two lines are one sentence ("You came 1st" "with $700 🎉"), said as one. */
  let whole = false;
  /** Teams: a teammate's buzz holds your team's place (not yours). */
  const mate = team && !!mine?.by && !mine.byYou ? mine.by : null;
  /** Not answering this round (a Final this seat sits out, the tiebreaker it isn't tied in). */
  const notIn = notInLine(team);
  /**
   * This seat's latest result as its two parts: green or red ("✘ Wrong −$200", "✔ Got it! +$200"), or where 🏅 Rank
   * placed it ("🥈 2nd place · +$3"), gold for 1st.
   */
  const judged = r ? ([verdictClass(r), verdictLine(r, sym, team)] as const) : null;
  /** Passing on this clue (an ordinary buzz-in one): the room's, until a press of Pass is in. */
  const pass = v.pass;
  if (passSent && (!pass || pass.id !== passSent.id || !!pass.passed === passSent.on)) {
    passSent = null;
    clearTimeout(passTimer);
  }
  if (paused) {
    // The host covered the screen ("Be right back"): no buzzing, answers or wagers till it comes off. In the card's own
    // words when the room sends them (between clues too, and over the end of the game: the stream shows the card).
    [cls, big, small] = ['off', v.cover || 'Paused', 'The host paused the game: wait a moment'];
    greyed = true;
  } else if (ans && !ans.open && v.statusOff && v.status) {
    // A partner clue's guess, locked (judged, or the answer is up): how it went, over what this seat sent. Each for
    // themselves, this seat's own verdict ("✔ Right! +$400"), green or red, over it.
    greyed = v.phase === 'lobby';
    const own = judged && !r?.place ? judged : null;
    // (A guess typed and not sent that went by itself says so, short: under the status, the words still show.)
    [cls, big, small] = [
      own ? own[0] : 'off',
      own ? own[1] : v.status,
      ans.text
        ? `${ans.auto ? autoSentLine(ans.auto, { short: true }) : team ? 'Your team’s guess' : 'Your guess'}: “${foldLines(ans.text)}”`
        : own
          ? v.status
          : (v.statusSub ?? ''),
    ];
  } else if (ans && !ans.open) {
    // A ✍ clue whose answer is on screen: what this seat sent stays in sight (or that one is in, as for wagers). In the
    // Final, the wager locked in first: the line shows 3 lines at most, so a long answer is what gets cut (its own
    // lines on one, " / " between them).
    const staked =
      wager?.kind === 'final' && wager.mine && wager.amount !== undefined ? `${team ? 'Your team’s wager' : 'Your wager'}: ${money(wager.amount, sym)} · ` : '';
    const picked = pickLine(ans);
    // (Words typed and not sent that went by themselves: "⏱️ Sent as answers locked, unfinished" in place of "Yours".
    // Not whose phone sent them, as the open box says: the line has 3 lines, and the words must show. After the Final's
    // wager, short, whose they are kept: else a team's words, or a phone held sideways's, didn't show at all.)
    const whose = team ? 'Your team’s' : 'Yours';
    const owner = !ans.auto ? whose : staked ? autoSentLine(ans.auto, { short: whose }) : autoSentLine(ans.auto);
    // Judged (a ✍ clue once the host judges it, the Final in its reveals): how it went over it ("✔ Right! +$1,200"),
    // green or red; a 🏅 place given after it is the newer, so it's that.
    [cls, big, small] = [
      judged ? judged[0] : 'off',
      judged ? judged[1] : 'Answers locked',
      staked + (ans.text ? `${owner}: ${picked ?? `“${foldLines(ans.text)}”`}` : ans.hidden ? 'The host has it (not shown on this phone)' : 'None sent'),
    ];
  } else if (wager?.kind === 'dd' && wager.mine && !wager.open) {
    // This seat's Daily Double, the question up: they're on the spot, as on any clue they buzzed in on.
    const yours = team ? 'Your team’s wager' : 'Your wager';
    [cls, big, small] = [
      'first',
      team ? 'Your team is answering!' : "You're answering!",
      wager.amount !== undefined ? `${yours}: ${money(wager.amount, sym)} · say your answer` : 'Say your answer',
    ];
  } else if (wager?.mine) {
    // Locked: the question is up (the Final). In its reveals, with no answer of this seat's (phones' answers off, or a
    // room opened after the question), how it went over the wager ("✔ Right! +$1,000"), green or red.
    const yours = team ? 'Your team’s wager' : 'Your wager';
    const fin = judged && r?.kind === 'final' ? judged : null;
    [cls, big, small] = [
      fin ? fin[0] : 'off',
      fin ? fin[1] : 'Wager locked',
      wager.amount !== undefined
        ? `${yours}: ${money(wager.amount, sym)}`
        : wager.hidden
          ? 'The host has it (not shown on this phone)'
          : 'None sent: the host decides',
    ];
  } else if (wager?.kind === 'dd') {
    // Locked: the question is up, and they're answering it.
    const who = wager.who || 'Someone';
    [cls, big, small] = ['off', wager.open ? `${who} is wagering…` : `${who} is answering`, 'Daily Double'];
  } else if (wager) {
    [cls, big, small] = ['off', 'You sit this one out', q?.caption ? notIn : v.status || notIn];
  } else if (v.phase === 'lobby' && v.final) {
    ({ big, small } = placeLine(v));
    // (Gold for 1st, a shared 1st too.)
    cls = v.final.place === 1 ? 'won' : 'off';
    whole = true;
  } else if (judged && r?.kind === 'dd') {
    // This seat's Daily Double, judged: how it went ("✔ Right! +$1,000"), green or red, over whose it was.
    [cls, big, small] = [...judged, ddResultLine(team)];
  } else if (v.phase === 'lobby' && judged && !r?.place && v.status) {
    // A partner clue: this seat judged, green or red, over how it went: each for themselves a racer's own ("✔ Right!
    // +$400"), or what's on while the others race on; a fixed part's own share of the pair's ("✔ Got it! +$200").
    // Greyed: nobody buzzes on it.
    [cls, big, small] = [...judged, v.status];
    greyed = !!v.statusOff;
  } else if (v.phase === 'lobby' && v.statusOff && v.status) {
    // Nobody buzzes (a partner clue): greyed, with who plays which part as the big line and what's going on under it.
    [cls, big, small] = ['off', v.status, v.statusSub ?? ''];
    greyed = true;
  } else if (v.phase === 'lobby' && judged && r?.place) {
    // Where 🏅 Rank placed this seat ("🥈 2nd place · +$3"), off a clue too, until another tile opens: what's on under it,
    // their own pick too ("Your pick! Tell the host which clue"), so the one who picks next still learns their place.
    [cls, big, small] = [...judged, (v.statusSub && !q ? `${v.status ?? ''} ${v.statusSub}`.trim() : v.status) || 'Wait for the next clue'];
  } else if (v.phase === 'lobby' && v.statusSub && !q) {
    // A line for this seat alone, with what to do under it ("Your pick!" "Tell the host which clue"): the big line,
    // not the name (the line under the button has it).
    [big, small] = [v.status ?? '', v.statusSub];
    plain = true;
  } else if (v.phase === 'lobby') {
    big = you.name;
    // (A question up with answers asked, none of them this seat's: the round's name is over it already.)
    small = q && (!v.status || v.status === q.caption) ? notIn : v.status || 'Wait for the next clue';
    plain = true;
  } else if (v.phase === 'answering' && v.answering?.you && v.practice) {
    // 🔔 Test the buzzers (before the game): nobody answers, it only says who was fastest.
    const by = team && !v.answering.byYou ? v.answering.by : undefined;
    const ahead = mine?.byMs !== undefined ? ` by ${secs(mine.byMs)}` : '';
    [cls, big, small] = by
      ? ['team', `${by} was first`, 'for your team · just a practice']
      : ['first', team && !v.answering.byYou ? 'Your team was first!' : 'You were first!', `First${ahead} · just a practice, no points`];
    // (“Al was first for your team”: one sentence.)
    whole = !!by;
  } else if (v.phase === 'answering' && v.answering?.you && team && !v.answering.byYou) {
    // Your team is answering: a teammate buzzed (or the host picked the team).
    const by = v.answering.by;
    [cls, big, small] = by ? ['team', `${by} is answering`, 'for your team'] : ['first', 'Your team is answering!', 'Say your answer'];
    // (“Al is answering for your team.”: one sentence.)
    whole = !!by;
  } else if (v.phase === 'answering' && v.answering?.you) {
    const how = mine?.rolled === 1 ? 'You won the roll' : mine?.byMs !== undefined ? `You were first by ${secs(mine.byMs)}` : 'Say your answer';
    [cls, big, small] = ['first', "You're answering!", how];
  } else if (pass?.passed && !(v.phase === 'closed' && v.done)) {
    // Passed: no buzzing on this one (Pass beside it takes it back), and who's answering if anyone is.
    const who =
      v.phase === 'answering'
        ? v.answering
          ? `${v.answering.name} is answering${v.answering.by ? ` (${v.answering.by})` : ''}`
          : 'Tie! The host decides'
        : null;
    ({ big, small } = passedLines(pass, team, who));
    cls = 'off';
    greyed = true;
  } else if (v.phase === 'answering') {
    // (🔔 Test the buzzers: who was fastest, nobody answering; buzzing now only shows how fast.)
    const is = v.practice ? 'was first' : 'is answering';
    const who = v.answering ? `${v.answering.name} ${is}${v.answering.by ? ` (${v.answering.by})` : ''}` : 'Tie! The host decides';
    // Out of this clue (wrong, or skipped): no place in the order to show any more.
    if (you.lockedOut) [cls, big, small] = judged ? [...judged, who] : ['off', 'Wait', who];
    else if (mine?.outcome === 'tie') [cls, big, small] = ['off', 'Tie!', 'The host decides who goes first'];
    else if (mine?.outcome === 'late' && mine.rank) {
      // (Teams: the whole team rolled as one, whoever on it buzzed.)
      const how = mine.rolled
        ? `Tie — ${team ? 'your team' : 'you'} rolled ${ordinal(mine.rolled)}`
        : mine.tied && mine.behind
          ? `Tie: the host picked ${mine.behind}`
          : mine.afterMs !== undefined && mine.behind
            ? `${secs(mine.afterMs)} behind ${mine.behind}`
            : who;
      [cls, big, small] = ['off', inLine(mine.rank, team), mate ? `${mate} buzzed for your team · ${how}` : how];
    } else if (v.canQueue && early && left > 0) {
      // Buzzed while an early lock still ran: it says how long, then (re-drawn when it ends) that they may buzz again.
      [cls, big, small] = ['locked', 'Too early', `${who} · buzz again in ${left}s`];
      spoken = 'Wait a moment before buzzing again';
    } else if (v.canQueue && (!mine || early))
      [cls, big, small] = [
        'queue',
        'You can still buzz',
        v.practice ? `${who}. Just a practice: buzz to see your place` : `${who}. Buzz to be next in line if they miss`,
      ];
    else [cls, big, small] = ['off', mine?.outcome === 'late' ? 'Too late' : 'Wait', who];
  } else if (v.phase === 'closed' && v.done) {
    const by = v.done.by;
    // (Got it: how it went, "✔ Right! +$400", in green.)
    if (by?.you && judged) [cls, big, small] = [...judged, 'Wait for the next clue'];
    else
      [cls, big, small] = ['off', by ? (by.you ? (team ? 'Your team got it!' : 'You got it!') : `${by.name} got it`) : 'Clue over', 'Wait for the next clue'];
  } else if (mine?.outcome === 'pending' && v.phase === 'armed') {
    [cls, big, small] = ['off', '…', 'Buzzed! Checking who was first'];
  } else if (you.lockedOut) {
    // (Out: on another team for this clue; the one they're on now hasn't answered. Not in this question at all, a
    // tiebreaker's untied player: says so, rather than that they had their go. Not in it with a line of its own, a
    // partner clue's describer: that line, greyed.)
    const mineNotIn = you.notIn && !judged ? notInLines(v.statusMine ? v.status : null, v.statusSub, team) : null;
    if (mineNotIn) [cls, big, small] = ['off', mineNotIn.big, mineNotIn.small];
    else [cls, big, small] = [...(judged ?? (['off', 'Wait'] as const)), you.notIn ? notIn : hadGoLine(team, !!you.out, !!pass?.all)];
  } else if (left > 0) {
    [cls, big, small] = ['locked', 'Too early', `You buzzed before it lit up · wait ${left}s`];
    spoken = 'Wait a moment before buzzing again';
  } else if (v.phase === 'armed') {
    [cls, big, small] = ['armed', 'BUZZ!', team && you.member ? `${you.member} for ${you.name}` : you.name];
  } else {
    [cls, big, small] = ['ready', 'Get ready…', "Don't buzz yet"];
  }
  // Between clues nothing buzzes: no Space hint under what the button says instead ("Wager locked", "Ann is answering ·
  // Daily Double", "Answers locked", "You sit this one out", where you came). (During a clue it stays, even under
  // "Wait": coming and going, it would move BUZZ!.)
  if (v.phase === 'lobby' && cls !== '') keyHint(false);
  // Cards in the buzzer's place: what it would say over them ("Answers locked", "Wager locked", where you came), or the
  // host's status line between clues (none: no line).
  const [cardBig, cardSmall] = !cardsUp ? ['', ''] : plain ? [v.status ?? '', v.statusSub ?? ''] : [big, small];
  $('card-status').hidden = !cardBig;
  // (A result in its colour there too: green or red, gold for a 1st place.)
  $('card-status').className = cardsUp && (cls === 'right' || cls === 'wrong' || cls === 'won') ? cls : '';
  $('card-status-big').textContent = cardBig;
  $('card-status-small').textContent = cardSmall;
  // A wager or answer that couldn't go again after a dropped connection: said, while its round is on.
  if (lostSend && lostSend.id !== v.wager?.id && lostSend.id !== v.answer?.id) lostSend = null;
  if (lostSend && !paused) small = [lostSend.text, small].filter(Boolean).join(' · ');
  if (sendingArm === v.armId && !mine && v.phase !== 'lobby') small = 'Sending…';
  if (lostArm === v.armId && !mine && cls !== 'first' && cls !== 'locked') small = 'Your buzz didn’t get through — press again';
  // Back from the background: until the room answers the ping, a press may be on a dead connection (it's kept).
  if (probeTimer && cls !== 'first') small = 'Checking connection…';
  // BUZZ! shows for this arm for the first time: reaction times count from when it's drawn (taken after show() below,
  // so fitting the question to the screen never counts against a player).
  const lit = cls === 'armed' && litArm !== v.armId;
  if (lit) litArm = v.armId;
  // A beep and a flash when BUZZ! lights up and when you're answering (each once).
  const cue = cls === 'armed' ? `armed ${v.armId}` : cls === 'first' ? `first ${v.armId}` : '';
  // (The soft nudge only without the louder cue: BUZZ! lighting, or you're answering.)
  if (nudge && !(cue && cue !== cued)) softCue();
  if (cue && cue !== cued) {
    beep(cls === 'armed' ? [880] : [660, 990]);
    flash();
    // Said at once, not after whatever a screen reader is still reading: a buzz is a race.
    const alert = $('alert');
    alert.textContent = '';
    clearTimeout(alertTimer);
    queueMicrotask(() => {
      alert.textContent = big;
      alertTimer = window.setTimeout(() => (alert.textContent = ''), 2000);
    });
  }
  cued = cue || cued;
  b.className = cls;
  // A name may be one long word: it breaks anywhere rather than push the page sideways (status words stay whole).
  const names = [you.name, you.member, v.answering?.name, v.answering?.by, v.done?.by?.name, mine?.behind, mate, wager?.who].filter((x): x is string => !!x);
  for (const [id, text] of [
    ['buzz-big', big],
    ['buzz-small', small],
  ] as const) {
    $(id).textContent = text;
    $(id).classList.toggle(
      'name',
      names.some((n) => text.includes(n)),
    );
  }
  // (⬛ Be right back's words are the host's own, up to 80 characters: a long one gets smaller type to stay in the button.)
  $('buzz-big').classList.toggle('long', paused && !!v.cover && [...v.cover].length > 14);
  const heard = whole ? [`${big} ${small}`] : [big, spoken ?? small];
  b.setAttribute('aria-label', sentences(heard));
  if (greyed) b.setAttribute('aria-disabled', 'true');
  else b.removeAttribute('aria-disabled');
  renderPass(v, !b.hidden && v.phase !== 'lobby' && !paused, team);
  const hostGone = renderFoot(v, sym);
  // (Cards up: the line over them is what's said, not the hidden buzzer's.)
  const said = cardsUp && plain ? [cardBig, cardSmall] : heard;
  // (Who passed, when its line shows: renderPass has just filled it.)
  const passWho = $('pass-who').hidden ? '' : ($('pass-who').textContent ?? '');
  say(sentences([connected ? '' : awayText(), ...said, passWho, cardsSaid, hostGone ? ($('host-note').textContent ?? '') : '']));
  const arriving = $('s-buzz').hidden;
  show('s-buzz');
  // In from the seats with the keys: they (and a screen reader) come here, not to the page. On a computer to the buzzer,
  // as after the colour picker; on a touch screen to the heading, where a stray key presses nothing. (A box or a card
  // that came up in the buzzer's place has taken them already.)
  if (arriving && seatByKeys) {
    seatByKeys = false;
    queueMicrotask(() => {
      // (Still on the seat that was pressed, until the browser notices it's hidden.)
      const at = document.activeElement;
      if (at && at !== document.body && !at.closest('[hidden]')) return;
      (fine.matches && !b.hidden ? b : $('buzz-title')).focus({ preventScroll: true });
    });
  }
  if (lit) litAt = performance.now();
  // Count the early lock down.
  clearTimeout(tick);
  if (left > 0) tick = window.setTimeout(render, 200);
}

let clockTick = 0;

/**
 * The host's countdown over the answer or wager box that's up ("⏱️ 12 s left", amber in its last seconds; at 0 that the
 * host may still take a late one: nothing locks). Kept up to date while it runs; none without a box or a countdown.
 */
function drawClock(): void {
  clearTimeout(clockTick);
  const t = view?.timer;
  const box = !$('answer-form').hidden ? 'answer' : !$('wager-form').hidden ? 'wager' : null;
  for (const [id, what] of [
    ['answer-clock', 'answer'],
    ['wager-clock', 'wager'],
  ] as const) {
    const el = $(id);
    el.hidden = !t || box !== what;
    if (el.hidden || !t) continue;
    const c = clockLine(t, serverNow(), what);
    if (el.textContent !== c.text) el.textContent = c.text;
    el.classList.toggle('soon', c.soon);
    el.classList.toggle('up', c.up);
  }
  if (t && box && 'endsAt' in t && t.endsAt > serverNow()) clockTick = window.setTimeout(drawClock, 250);
  sendAtTimeUp();
}

/**
 * Time's up with words typed in the answer box and not sent: they go, marked (the box stays open: the host may still
 * take a late one, and Send answer sends them as the player's own). Once per countdown, and only once the box holds
 * this round's words (renderAnswer: a box first drawn with time up, after a reconnect, still holds the last round's).
 */
function sendAtTimeUp(): void {
  const t = view?.timer;
  const a = view?.answer;
  if (!a || !t) return;
  if (!clockUp(t, serverNow())) {
    if (autoTimeFor === a.id) autoTimeFor = '';
    return;
  }
  if (autoTimeFor === a.id || $('answer-form').hidden || !a.open || !answerFor.startsWith(`${a.id} `)) return;
  autoTimeFor = a.id;
  sendUnsent(a, 'time');
}

/**
 * Pass, under the buzzer (beside the question in a side-by-side window under 820px tall) on an ordinary buzz-in clue
 * (never on one players must play, nor with a box or cards in the buzzer's place): "I won't buzz on this one", or take
 * the pass back. It keeps its place for the whole clue (hidden from sight, not taken out, while it can't be pressed:
 * answering, out, or the clue over), so BUZZ! never moves under a finger.
 */
function renderPass(v: PhoneView, up: boolean, team: boolean): void {
  const btn = $('pass') as HTMLButtonElement;
  const p = up ? v.pass : undefined;
  btn.hidden = !p;
  const can = !!p?.can;
  btn.classList.toggle('gone', !!p && !can);
  btn.tabIndex = can ? 0 : -1;
  if (fine.matches) btn.setAttribute('aria-keyshortcuts', 'P');
  else btn.removeAttribute('aria-keyshortcuts');
  btn.classList.toggle('passed', !!p?.passed);
  const label = p ? passButton(p, team) : '';
  if (btn.textContent !== label) btn.textContent = label;
  // Who passed, under it on every phone (its room kept, empty or not, while Pass is up).
  const who = $('pass-who');
  const text = p ? passedWho(p, team) : '';
  who.hidden = btn.hidden;
  who.classList.toggle('gone', !text);
  if (who.textContent !== text) who.textContent = text;
  if (who.title !== text) who.title = text;
  // (On its way: pressing again waits.)
  if (passSent) btn.setAttribute('aria-busy', 'true');
  else btn.removeAttribute('aria-busy');
  drawKeys();
}

/** Desktop: "Press Space to buzz" under the buzzer, and the same to a screen reader (its shortcut and description). */
function keyHint(on: boolean): void {
  const b = $('buzz');
  $('keys').hidden = !on;
  for (const [attr, value] of [
    ['aria-keyshortcuts', 'Space'],
    ['aria-describedby', 'keys'],
  ] as const)
    if (on) b.setAttribute(attr, value);
    else b.removeAttribute(attr);
}

/** The name, score and standing line under the buzzer (and the wager box), and whether the host is gone. */
function renderFoot(v: PhoneView, sym: string): boolean {
  const you = v.you!;
  const team = !!v.teams;
  // (And where they stand while the game is on, "2nd of 6": scores are on stream. Not before it starts, all at 0.)
  const where = v.rank && v.status !== STARTS_SOON && v.status !== SETTING_UP ? ` · ${standing(v.rank)}` : '';
  $('me').textContent = `${team && you.member ? `${you.member} · ` : ''}${you.name} · ${money(you.score, sym)}${where}`;
  drawSheet(v);
  $('leave').textContent = team ? 'Change team or name' : 'Not you? Change player';
  // (Its question, while it's asked: the lock can come or go meanwhile.)
  if (!$('leave-ask').hidden) drawLeave();
  renderColors(v);
  const hostGone = v.hostHere === false;
  $('host-note').hidden = !hostGone;
  if (hostGone) $('host-note').textContent = hostAwayNote(true);
  else hostAwayNote(false);
  return hostGone;
}

/** When this phone heard the host's connection was gone (0: it's here), and the timer that brings the note up to date. */
let hostGoneAt = 0;
let hostAwayTimer = 0;

/**
 * The note while the host's connection is gone (`gone`; '' and the count forgotten once they're here), the same words on
 * the names screen and the buzzer (lines.ts hostAwayLine; "You're still in" only for a seated phone). How long it's been
 * (a show that has ended looks like one that's paused): the note changes after a minute, then every minute.
 */
function hostAwayNote(gone: boolean, seated = true): string {
  clearTimeout(hostAwayTimer);
  if (!gone) {
    hostGoneAt = 0;
    return '';
  }
  hostGoneAt ||= Date.now();
  const away = Date.now() - hostGoneAt;
  hostAwayTimer = window.setTimeout(render, away < HOST_AWAY_SAY_MS ? HOST_AWAY_SAY_MS - away : 60_000 - ((away - HOST_AWAY_SAY_MS) % 60_000));
  return hostAwayLine(away, seated);
}

/**
 * This seat's own tokens under the name (PhoneView.sheet, none in a game without them): the line, and Your sheet. On
 * every seated phone while the game has them, an empty sheet too, so a neighbour can't tell which seat holds a 🔒 one.
 * While the buzzers are open only the line shows, and the list shuts: nothing over BUZZ!.
 */
function drawSheet(v: PhoneView): void {
  const rows = v.sheet ?? [];
  const armed = v.phase === 'armed';
  const row = $('sheet');
  row.hidden = v.sheet === undefined;
  row.classList.toggle('armed', armed);
  if ((v.sheet === undefined || armed) && sheetOpen) closeSheet('drop');
  // (No token of their own to sum up: what's in it, from rows everyone may see; nothing: the link stands alone.)
  const line = sheetSummary(rows) || sheetGist(rows);
  if ($('sheet-line').textContent !== line) $('sheet-line').textContent = line;
  $('sheet-line').hidden = !line;
  if (sheetOpen) drawSheetBox(v);
}

/** Your sheet's list: the seat's tokens and stats, then the game's ("The game"). Drawn again only when a row changes. */
function drawSheetBox(v: PhoneView): void {
  const rows = v.sheet ?? [];
  const team = !!v.teams;
  const key = `${team} ${JSON.stringify(rows)}`;
  if (key === sheetKey) return;
  sheetKey = key;
  $('sheet-title').textContent = team ? 'Your team’s sheet' : 'Your sheet';
  const items = (list: typeof rows) =>
    list.map((r) => {
      const li = document.createElement('li');
      li.textContent = sheetRowText(r);
      // (Only this seat sees it: said so, as a 🤫 card is. It's left off the line under the name.)
      if (r.holder) {
        const mark = document.createElement('span');
        mark.className = 'only-you';
        mark.textContent = holderMark(team);
        li.append(' ', mark);
      }
      return li;
    });
  const mine = rows.filter((r) => !r.group);
  const game = rows.filter((r) => r.group === 'game');
  // (None of their own: said, the same on every phone with none.)
  const none = document.createElement('li');
  none.className = 'none';
  none.textContent = 'Nothing yet';
  $('sheet-list').replaceChildren(...(mine.length ? items(mine) : [none]));
  $('sheet-game').replaceChildren(...items(game));
  $('sheet-game').hidden = $('sheet-game-title').hidden = !game.length;
}

/** Opens Your sheet over the page (the keys go to it). */
function openSheet(): void {
  if (sheetOpen || view?.sheet === undefined || view.phase === 'armed') return;
  sheetOpen = true;
  sheetKey = '';
  drawSheetBox(view);
  $('sheet-back').hidden = false;
  $('sheet-box').hidden = false;
  $('sheet-btn').setAttribute('aria-expanded', 'true');
  $('sheet-box').scrollTop = 0;
  $('sheet-box').focus({ preventScroll: true });
}

/**
 * Shuts Your sheet. 'back' (Close, Esc, a tap off it): the keys back on the button when it was shut with them, or on a
 * touch screen; with a mouse they go nowhere (Space buzzes). 'drop' (the buzzers opened, the sheet went, off the buzz
 * screen): the keys, if they were in it, go to nothing.
 */
function closeSheet(how: 'back' | 'drop', byKeys = false): void {
  if (!sheetOpen) return;
  const inside = document.activeElement instanceof Node && $('sheet-box').contains(document.activeElement);
  sheetOpen = false;
  $('sheet-box').hidden = true;
  $('sheet-back').hidden = true;
  $('sheet-btn').setAttribute('aria-expanded', 'false');
  if (how === 'drop') {
    if (inside) (document.activeElement as HTMLElement).blur();
    return;
  }
  if (byKeys || pointerKind === 'touch') $('sheet-btn').focus({ preventScroll: true });
  else (document.activeElement as HTMLElement | null)?.blur();
}

/** Your sheet's keys (a window over the page: no key gets past it, not Space to buzz). */
function sheetKeys(e: KeyboardEvent): void {
  if (e.key === 'Escape') {
    e.preventDefault();
    if (!e.repeat) closeSheet('back', true);
    return;
  }
  if (e.key === 'Tab') {
    // Only Close takes the keys (the list scrolls with the arrow keys from the window itself).
    e.preventDefault();
    $('sheet-close').focus();
    return;
  }
  if ((e.key === ' ' || e.key === 'Enter') && e.target !== $('sheet-close')) e.preventDefault();
}

/** 🎨 Change your color (when the host allows it): the palette, with other players' colours greyed out. */
function renderColors(v: PhoneView): void {
  // (Not while the host is away: it would be dropped. Nor once the game is over.)
  const pick = v.hostHere !== false && !(v.phase === 'lobby' && v.final) ? v.colorPick : undefined;
  const btn = $<HTMLButtonElement>('color-btn');
  btn.hidden = !pick;
  if (!pick) colorsOpen = false;
  // (The host turned picking off, or left: ＋ Pick any color shuts too, and the buzzer has the player's color again.)
  if (anyColor && !pick) closeAny('drop');
  else if (anyColor) drawAny();
  btn.setAttribute('aria-expanded', String(colorsOpen));
  const box = $('colors');
  box.hidden = !colorsOpen;
  // (Why a tap on a taken one did nothing: until it shuts.)
  if (!pick || !colorsOpen) $('colors-note').textContent = '';
  if (!pick || !colorsOpen) return;
  const mine = v.you!.color.toLowerCase();
  const key = `${mine} ${pick.taken.join(',')}`;
  if (key === colorsKey && box.childElementCount) return;
  colorsKey = key;
  const at = document.activeElement instanceof HTMLElement && box.contains(document.activeElement) ? document.activeElement : null;
  // (The swatch with the keys, or '' for ＋: the keys stay on it as they're drawn again.)
  const had = at ? (at.dataset.own !== undefined ? '' : at.dataset.color) : undefined;
  box.replaceChildren(
    ...PLAYER_PALETTE.map((c, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'swatch';
      b.dataset.color = c;
      b.style.background = c;
      const taken = pick.taken.includes(c);
      // Taken: struck through (style.css), in its own colour, and a tap says why it isn't picked (not disabled, so it can).
      // The keys pass it by, as they did a disabled one.
      b.classList.toggle('taken', taken);
      if (taken) {
        b.setAttribute('aria-disabled', 'true');
        b.tabIndex = -1;
      }
      b.setAttribute('aria-pressed', String(c === mine));
      b.setAttribute('aria-label', `${PLAYER_COLOR_NAMES[i] ?? c}${taken ? ' (another player has it)' : ''}`);
      b.title = b.getAttribute('aria-label')!;
      if (c === mine) b.textContent = '✔';
      b.style.color = textOn(c);
      return b;
    }),
  );
  // Any other color: the page's own picker (openAny). Ringed when the player's color isn't one of the palette's.
  const custom = !PLAYER_PALETTE.includes(mine);
  const own = document.createElement('button');
  own.type = 'button';
  own.className = 'swatch own';
  own.dataset.own = '';
  own.setAttribute('aria-haspopup', 'dialog');
  own.setAttribute('aria-label', custom ? `Pick any color (yours now: ${mine})` : 'Pick any color');
  own.title = 'Pick any color';
  own.setAttribute('aria-pressed', String(custom));
  own.style.background = custom ? mine : 'conic-gradient(#f44, #fd4, #4d4, #4cf, #48f, #c4f, #f44)';
  own.style.color = textOn(custom ? mine : '#888888');
  own.textContent = custom ? '✔' : '＋';
  box.append(own);
  if (had !== undefined) box.querySelector<HTMLElement>(had ? `[data-color="${had}"]` : '[data-own]')?.focus();
}

// ---- ＋ Pick any color: the page's own picker (the browser's has no OK, and shows nothing until it's shut) ----

/** Opens it on the player's color (one OK just sent, if the room hasn't had it yet): the buzzer shows what's picked as it moves; nothing is sent until OK. */
function openAny(): void {
  const you = view?.you;
  if (!you || anyColor) return;
  anyColor = { hsv: hexToHsv(shownColor(you)) ?? { h: 0, s: 0, v: 0 }, hexText: null, hexBad: false };
  $('any-back').hidden = false;
  $('any').hidden = false;
  drawAny();
  // (The square takes the keys, not the Hex box: that would bring a phone's keyboard up over it.)
  $('any-sq').focus({ preventScroll: true });
}

/** The picker as anyColor has it, and the buzzer in its color; OK only for a color no one else has. */
function drawAny(): void {
  const a = anyColor;
  if (!a) return;
  const hex = hsvToHex(a.hsv);
  const pick = view?.colorPick;
  const verdict = anyVerdict(hex, view?.you ? shownColor(view.you) : '', pick?.taken ?? []);
  $('any').style.setProperty('--hue', `hsl(${a.hsv.h} 100% 50%)`);
  const now = $('any-now');
  now.style.background = hex;
  now.setAttribute('aria-label', `New color: ${colorWords(a.hsv)}, ${hex}`);
  const sq = $('any-sq');
  const at = squareAt(a.hsv);
  const dot = sq.firstElementChild as HTMLElement;
  dot.style.left = `${at.x * 100}%`;
  dot.style.top = `${at.y * 100}%`;
  dot.style.background = hex;
  sq.setAttribute('aria-valuenow', String(Math.round(a.hsv.s * 100)));
  sq.setAttribute('aria-valuetext', squareText(a.hsv));
  const hue = $('any-hue');
  (hue.firstElementChild as HTMLElement).style.left = `${barAt(a.hsv) * 100}%`;
  hue.setAttribute('aria-valuenow', String(Math.round(a.hsv.h)));
  hue.setAttribute('aria-valuetext', hueText(a.hsv));
  const field = $<HTMLInputElement>('any-hex');
  const shown = a.hexText ?? hex;
  if (field.value !== shown) field.value = shown;
  field.setAttribute('aria-invalid', String(a.hexBad));
  const note = a.hexBad ? 'Not a color (like #ff00e6)' : verdict === 'taken' ? 'Another player has this color' : '';
  if ($('any-note').textContent !== note) $('any-note').textContent = note;
  $<HTMLButtonElement>('any-ok').disabled = verdict === 'taken';
  const b = $('buzz');
  b.style.setProperty('--seat', hex);
  b.style.setProperty('--seat-ink', textOn(hex));
}

/** A new color from the square, the strip, the keys or the Hex box. */
function setAny(hsv: Hsv, hexText: string | null = null, hexBad = false): void {
  if (!anyColor) return;
  anyColor = { hsv, hexText, hexBad };
  drawAny();
}

/**
 * Shuts it. 'ok' (OK, Enter, a tap off it): sends the color, unless it's theirs already, or (a tap off it) another
 * player's, when it just shuts. 'back' (Cancel, Esc): the color they had. 'drop': the host stopped it (nothing to
 * focus). Returns false when OK can't take it (taken).
 */
function closeAny(how: 'ok' | 'tapoff' | 'back' | 'drop', byKeys = false): boolean {
  const a = anyColor;
  if (!a) return true;
  const hex = hsvToHex(a.hsv);
  const pick = view?.colorPick;
  const verdict = anyVerdict(hex, view?.you ? shownColor(view.you) : '', pick?.taken ?? []);
  if (how === 'ok' && verdict === 'taken') return false;
  const sent = (how === 'ok' || how === 'tapoff') && verdict === 'send' && !!pick;
  if (sent) {
    send({ t: 'color', color: hex });
    colorSent = { color: hex, until: performance.now() + 4000 };
    window.setTimeout(render, 4100);
  }
  anyColor = null;
  $('any').hidden = true;
  $('any-back').hidden = true;
  const inside = document.activeElement instanceof Node && $('any').contains(document.activeElement);
  const you = view?.you;
  if (you) {
    const seat = shownColor(you);
    $('buzz').style.setProperty('--seat', seat);
    $('buzz').style.setProperty('--seat-ink', textOn(seat));
  }
  if (how === 'ok' || how === 'tapoff') {
    colorsOpen = false;
    if (view?.you) renderColors(view);
  }
  if (how === 'drop') {
    if (inside) $('buzz').focus({ preventScroll: true });
    return true;
  }
  if (how === 'back') {
    // Back to ＋, the palette still open.
    $('colors').querySelector<HTMLElement>('[data-own]')?.focus({ preventScroll: true });
    return true;
  }
  // As a swatch picked does: the keys on to the buzzer on a computer; on a phone, back to 🎨.
  if (byKeys && fine.matches) $('buzz').focus({ preventScroll: true });
  else if (byKeys || pointerKind === 'touch') $('color-btn').focus({ preventScroll: true });
  else (document.activeElement as HTMLElement | null)?.blur();
  return true;
}

/** The square or the strip, at a pointer. */
function anyAt(el: HTMLElement, e: PointerEvent): void {
  if (!anyColor) return;
  const r = el.getBoundingClientRect();
  const x = (e.clientX - r.left) / r.width;
  setAny(el.id === 'any-sq' ? fromSquare(anyColor.hsv, x, (e.clientY - r.top) / r.height) : fromBar(anyColor.hsv, x));
}

/** The picker's keys (it's a window over the page: no key gets past it, not Space to buzz). */
function anyKey(e: KeyboardEvent): void {
  const t = e.target as HTMLElement;
  const box = $('any');
  if (e.key === 'Escape') {
    e.preventDefault();
    if (!e.repeat) closeAny('back', true);
    return;
  }
  if (e.key === 'Tab') {
    // Round and round inside it.
    const list = [...box.querySelectorAll<HTMLElement>('[tabindex="0"], input, button:not(:disabled)')];
    const i = list.indexOf(t);
    const next = e.shiftKey ? (i <= 0 ? list.length - 1 : i - 1) : i < 0 || i === list.length - 1 ? 0 : i + 1;
    e.preventDefault();
    list[next]?.focus();
    return;
  }
  if (t.id === 'any-sq' || t.id === 'any-hue') {
    const next = anyColor && nudge(anyColor.hsv, t.id === 'any-sq' ? 'square' : 'bar', e.key, e.shiftKey);
    if (next) {
      e.preventDefault();
      setAny(next);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (!e.repeat) closeAny('ok', true);
    } else if (e.key === ' ') e.preventDefault();
    else if (/^[#0-9a-f]$/i.test(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey) {
      // A hex typed on the square or the strip goes in the Hex box (its text selected, so this one takes its place).
      const field = $<HTMLInputElement>('any-hex');
      field.focus();
      field.select();
    }
    return;
  }
  if (t.id === 'any-hex' && e.key === 'Enter') {
    e.preventDefault();
    if (!e.repeat && hexDone()) closeAny('ok', true);
    return;
  }
  // (Space and Enter on Cancel and OK press them, as on any button.)
  if (!(t instanceof HTMLButtonElement || t instanceof HTMLInputElement) && (e.key === ' ' || e.key === 'Enter')) e.preventDefault();
}

/** The Hex box left (or Enter): a color typed goes in; anything else is shown as a mistake. False if it's not a color. */
function hexDone(): boolean {
  const a = anyColor;
  if (!a || a.hexText === null) return true;
  const h = typedHex(a.hexText, true).use;
  if (h) setAny(hexToHsv(h, a.hsv) ?? a.hsv);
  else setAny(a.hsv, a.hexText, true);
  return !!h;
}

/** The player's wager box: their score and max, what's in, and why the last one wasn't taken. */
function renderWager(v: PhoneView, w: PhoneWager, sym: string): void {
  const you = v.you!;
  const team = !!v.teams;
  // (The line above already says it's a Daily Double or names the Final: one label says whose wager it is, and when
  // viewers see it: the Final's reveals put each wager on stream; a Daily Double's goes on as its question opens with ⚖
  // Show the Daily Double wager (WagerAsk.shows), else whenever the host shows it, which an older room's phone says too.)
  const seen =
    w.kind === 'final'
      ? 'shown on stream at the reveals'
      : w.shows === 'question'
        ? 'shown on stream with the question'
        : 'shown on stream if the host shows it';
  $('wager-label').textContent = `${team ? 'Your team’s wager' : 'Your wager'} (${seen})`;
  const inp = $<HTMLInputElement>('wager-in');
  // Filled with what's in when the box comes up, and again when what's in changes (a teammate, the host), unless the
  // box holds an edit not sent yet (something other than what was in before). The box has the focus as it opens, so
  // that alone doesn't mean someone is typing.
  const key = `${w.id} ${w.amount ?? ''}`;
  if (key !== wagerFor) {
    const was = wagerFor.startsWith(`${w.id} `) ? wagerFor.slice(w.id.length + 1) : null;
    if (was === null || document.activeElement !== inp || inp.value.trim() === was) inp.value = w.amount !== undefined ? String(w.amount) : '';
    // (Back after a reload: what was typed and not sent.)
    const d = was === null ? loadDraft('wager', w.id) : '';
    if (d && Number(d) !== w.amount) inp.value = d;
    wagerFor = key;
  }
  inp.max = w.limit && w.max !== undefined ? String(w.max) : '';
  // (Not held to a max: the host takes any amount, so none is shown; a score of 0 or less would read "Max $0".)
  const max = !w.limit ? 'No limit' : w.max !== undefined ? `Max ${money(w.max, sym)}` : '';
  // (Where this seat stands, and how far from the leader: what a wager is weighed against, from a phone with no stream.)
  $('wager-info').textContent = [`Score ${money(you.score, sym)}`, v.rank ? rankLine(v.rank, sym) : '', max].filter(Boolean).join(' · ');
  const state = drawWagerState(w, team, sym);
  $('wager-err').textContent = wagerErr;
  drawWagerSend(w);
  const hostGone = renderFoot(v, sym);
  // (What it's for first: "Final Jeopardy! · US Presidents", a Daily Double's category. The error has its own alert, so
  // it isn't said twice.)
  say(
    sentences([
      connected ? '' : awayText(),
      $('clue-cap').hidden ? '' : ($('clue-cap').textContent ?? ''),
      $('clue').textContent ?? '',
      $('wager-label').textContent ?? '',
      $('wager-info').textContent ?? '',
      state,
      cardsSaid,
      hostGone ? ($('host-note').textContent ?? '') : '',
    ]),
  );
  show('s-buzz');
}

/** The line under the wager box: green for what's in and shown; plain for "not shown here", and under the quiet "📨 Sent". */
function drawWagerState(w: PhoneWager, team: boolean, sym: string): string {
  const state = wagerState(w, team, sym);
  drawState('wager-state', state, wagerSending, wagerAgain);
  $('wager-state').classList.toggle('plain-note', (!!w.hidden && w.amount === undefined) || quietSent(w, team));
  return state;
}

/** What's in with the host, or that the box holds an amount not sent yet (one not sent would read as sent). */
function wagerState(w: PhoneWager, team: boolean, sym: string): string {
  const typed = $<HTMLInputElement>('wager-in').value.trim();
  // Over the max: what to type instead (as it's typed; tapping Send wager wouldn't take it).
  const over =
    typed !== '' && overMax(w, Number(typed))
      ? tap(`Type ${money(w.max!, sym)} or less, then tap ${w.amount !== undefined && !w.host ? 'Change' : 'Send'} wager.`)
      : '';
  if (w.amount === undefined) {
    // Typed, none sent yet (typing alone sends nothing). Seated after the wagers began: one is in, but this phone isn't
    // shown it.
    // (Not while the line above says what's wrong with it: "tap Send wager" would read as if the tap wasn't seen.)
    const unsent = over || (typed && !typedErr(wagerErr) ? tap('Not sent yet: tap Send wager to send it.') : '');
    const hidden = w.hidden
      ? `${team ? 'Your team’s' : 'Your'} wager is in with the host (not shown on a phone that joined after the wagers began). Sending one replaces it.`
      : '';
    // (The last one missing in the Final: everyone's waiting on it. After "Not sent yet…", which keeps its amber.)
    return [unsent, hidden, waitingLine(w, team)].filter(Boolean).join(' ');
  }
  const amt = money(w.amount, sym);
  // (As numbers: "00" typed after the 0 the host put in for a player with nothing to wager is the same wager.)
  if (over) return `${over} What the host has: ${amt}`;
  if (typed && Number(typed) !== w.amount)
    return typedErr(wagerErr)
      ? `What the host has: ${amt}`
      : `${tap(`Not sent yet: tap ${w.host ? 'Send' : 'Change'} wager to send it.`)} What the host has: ${amt}`;
  // The box holds what this phone sent: its quiet "📨 Sent" button says so, and the box shows the amount.
  // (Then whom the Final still waits on, names only.)
  const waits = waitingLine(w, team);
  if (quietSent(w, team)) return ['You can change it until the question shows.', waits].filter(Boolean).join(' ');
  const what = w.host
    ? `The host has ${team ? 'your team’s' : 'your'} wager as ${amt}`
    : team && w.by
      ? `📨 ${w.byYou ? 'You' : w.by} sent ${amt} for your team`
      : w.sent
        ? `📨 Sent: ${amt}`
        : '';
  return [`${what}. You can change it until the question shows.`, waits].filter(Boolean).join(' ');
}

/**
 * A box's button: blue while there's something to send (Send…, or Change… once the box differs from what's in), quiet
 * "📨 Sent" while the box holds what was sent (pressing it then sends nothing).
 */
function drawSend(id: 'answer-send' | 'wager-send', label: string, sent: boolean): void {
  const b = $<HTMLButtonElement>(id);
  b.textContent = sent ? '📨 Sent' : label;
  b.classList.toggle('primary', !sent);
  b.classList.toggle('sent', sent);
}

/** The wager box holds what this phone sent (or a teammate's phone did not): nothing to add under it but until when. */
const quietSent = (w: PhoneWager, team: boolean): boolean => wagerIn(w) && (team ? !w.by || !!w.byYou : !!w.sent);

/** The wager box holds the amount this phone's seat sent (not the host's). */
function wagerIn(w: PhoneWager): boolean {
  const typed = $<HTMLInputElement>('wager-in').value.trim();
  return w.amount !== undefined && !w.host && typed !== '' && Number(typed) === w.amount;
}

const drawWagerSend = (w: PhoneWager): void => drawSend('wager-send', w.amount !== undefined && !w.host ? 'Change wager' : 'Send wager', wagerIn(w));

/**
 * The answer box holds what's in (typed: multiple choice has no box). Not what the phone sent by itself as time ran out:
 * Send answer sends those words as the player's own.
 */
const answerIn = (a: NonNullable<PhoneView['answer']>): boolean => !!a.text && !a.auto && sameAnswer($<HTMLTextAreaElement>('answer-in').value, a.text);

const drawAnswerSend = (a: NonNullable<PhoneView['answer']>): void => drawSend('answer-send', a.text && !a.auto ? 'Change answer' : 'Send answer', answerIn(a));

/** An answer to the room, noted so its 'answered' is read as the player's or as one this phone sent by itself. */
function sendAnswer(m: { t: 'answer'; id: string; text?: string; pick?: string; auto?: AutoSent }, kind: 'own' | 'auto'): void {
  if (ws?.readyState !== WebSocket.OPEN) return;
  answerSends.push(kind);
  send(m);
}

/**
 * Words typed in the box and not sent go by themselves, marked (AnswerAsk.autoSend: a host that takes them): as the
 * countdown runs out, and as the answers lock. Only typed words (a pick goes as it's tapped), only over nothing or over
 * words that went by themselves (never over an answer sent on purpose, nor one this phone isn't shown), and only when
 * they aren't what's in already. `why`: 'time' (the clock ran out) or 'lock'.
 */
function sendUnsent(a: NonNullable<PhoneView['answer']>, why: AutoSent): void {
  // (Only this round's words: the box was drawn for it.)
  if (!a.mine || !a.autoSend || a.choices?.length || a.hidden || (a.text && !a.auto) || !answerFor.startsWith(`${a.id} `)) return;
  const text = cleanAnswer($<HTMLTextAreaElement>('answer-in').value);
  if (!text.trim() || (a.text && sameAnswer(text, a.text))) return;
  sendAnswer({ t: 'answer', id: a.id, text, auto: why }, 'auto');
}

/** Held to a max the amount is over. */
const overMax = (w: PhoneWager, amount: number): boolean => !!w.limit && w.max !== undefined && amount > w.max;

/** A box's state line: "Sending…" (grey: not in yet), what's in (green), or an edit not sent yet (amber: it isn't in). */
function drawState(id: 'answer-state' | 'wager-state', state: string, sending: boolean, again = false): void {
  $(id).textContent = sending ? (again ? 'Sending again…' : 'Sending…') : state;
  $(id).classList.toggle('sending', sending);
  $(id).classList.toggle('unsent', !sending && /^(Not sent yet|Type .* or less|⏱️ Sent)/.test(state));
}

/** A refusal of what was typed (not of the connection): it goes once the box changes. */
const typedErr = (err: string): boolean => /^(Type |That's over your max)/.test(err);

/** Words on one line, spaces squeezed (whether anything is typed). */
const flat = (s: string): string => s.replace(/\s+/g, ' ').trim();

/**
 * What's typed is what's in: the same lines, as the room keeps them (cleaned as the room cleans them, so lines past
 * ANSWER_LINES joined and invisible characters gone; blank ones aside). From a room that puts an answer on one line
 * (one from before), the same words.
 */
function sameAnswer(typed: string, sent: string): boolean {
  const lines = (x: string) =>
    x
      .split(/\r\n?|\n/)
      .map(flat)
      .filter(Boolean)
      .join('\n');
  const kept = cleanAnswer(typed);
  return lines(kept) === lines(sent) || (!sent.includes('\n') && flat(kept) === flat(sent));
}

/** The box holds as many lines as the room keeps (ANSWER_LINES): one more would only be joined onto the last. */
const answerFull = (box: HTMLTextAreaElement): boolean => cleanAnswer(box.value).split('\n').length >= ANSWER_LINES;

/** An answer sent, in its line: in quotes, on one line (" / " between its lines: the box has them as typed). */
const quoted = (text: string): string => `“${foldLines(text, 1)}”`;

/** What's in with the host, or that the box holds something not sent yet (an edit not sent would read as sent). */
function answerState(a: NonNullable<PhoneView['answer']>, team: boolean): string {
  const choices = !!a.choices?.length;
  const box = $<HTMLTextAreaElement>('answer-in').value;
  const typed = flat(box);
  if (!a.text) {
    // Typed, none sent yet (typing alone sends nothing). Seated after the answers began: one is in, but this phone isn't
    // shown it (as for wagers).
    // (Not while the line above says what's wrong with it, as for wagers.)
    const unsent = !choices && typed && !typedErr(answerErr) ? tap('Not sent yet: tap Send answer to send it.') : '';
    const hidden = a.hidden
      ? `${team ? 'Your team’s' : 'Your'} answer is in with the host (not shown on a phone that joined after the answers began). ${choices ? tap('Tapping one replaces it.') : 'Sending one replaces it.'}`
      : '';
    return [unsent, hidden].filter(Boolean).join(' ');
  }
  // Sent by this phone itself as time ran out (or a teammate's did): it may be unfinished, and Send answer sends what's
  // in the box as the player's own (it can be changed until the host shows the answer, as ever): all it changes is the
  // unfinished mark, so the line says so, and that the tap is only if they're done.
  if (a.auto && !choices) {
    const by = team && a.by ? (a.byYou ? 'your phone' : `${a.by}’s phone`) : undefined;
    if (typed && !sameAnswer(box, a.text)) {
      const has = `What the host has (${autoSentLine(a.auto, { by, lower: true })}): ${quoted(a.text)}`;
      return typedErr(answerErr) ? has : `${tap('Not sent yet: tap Send answer to send it.')} ${has}`;
    }
    return `${autoSentLine(a.auto, { by })}: ${quoted(a.text)}. ${tap('Finished? Tap Send answer to mark it done.')}`;
  }
  if (!choices && typed && !sameAnswer(box, a.text))
    return typedErr(answerErr)
      ? `What the host has: ${quoted(a.text)}`
      : `${tap('Not sent yet: tap Change answer to send it.')} What the host has: ${quoted(a.text)}`;
  // (A partner clue's guess, nobody buzzing, is locked once the host judges it too.)
  const until = view?.statusOff ? 'judges it or shows the answer' : 'shows the answer';
  // Multiple choice: by its letter alone ("📨 Sent: B", "📨 Ann picked B for your team"): the lit button has its words,
  // and two lines keep to the room the buttons leave them (a longer one would move them as it comes).
  const at = a.pick ? (a.choices ?? []).findIndex((c) => c.id === a.pick) : -1;
  if (at >= 0 && team && a.by) return `📨 ${a.byYou ? 'You' : a.by} picked ${letter(at)} for your team. You can change it until the host ${until}.`;
  if (at >= 0) return `📨 Sent: ${letter(at)}. You can change it until the host ${until}.`;
  // (Words: quoted only when the box doesn't hold them already, a teammate's, or one emptied out of the box.)
  const what = (team && a.by && !a.byYou) || !sameAnswer(box, a.text) ? `: ${quoted(a.text)}` : '';
  return `${team && a.by ? `📨 ${a.byYou ? 'You' : a.by} sent it for your team` : '📨 Sent'}${what}. You can change it until the host ${until}.`;
}

/** The letter of the choice at place `i`: A, B, C… */
const letter = (i: number): string => String.fromCharCode(65 + i);

/** A pick as its letter and words ("B · Paris"), while it's one of the choices shown; else undefined. */
function pickLine(a: NonNullable<PhoneView['answer']>): string | undefined {
  const i = a.pick ? (a.choices ?? []).findIndex((c) => c.id === a.pick) : -1;
  return i < 0 ? undefined : `${letter(i)} · ${a.choices![i].text}`;
}

/** The choice buttons (each drawn once, so the keys stay on one as its pick changes): the one picked is pressed. */
function drawChoices(a: NonNullable<PhoneView['answer']>): void {
  const box = $('answer-choices');
  const list = a.choices ?? [];
  const key = JSON.stringify(list.map((c) => [c.id, c.text]));
  if (key !== choicesKey) {
    choicesKey = key;
    box.replaceChildren(
      ...list.map((c, i) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'choice';
        b.dataset.choice = c.id;
        const l = document.createElement('span');
        l.className = 'letter';
        l.textContent = letter(i);
        const w = document.createElement('span');
        w.className = 'words';
        w.dir = 'auto';
        w.textContent = c.text;
        b.append(l, w);
        return b;
      }),
    );
  }
  const on = answerTap || a.pick;
  for (const b of box.querySelectorAll<HTMLButtonElement>('button.choice')) b.setAttribute('aria-pressed', String(b.dataset.choice === on));
}

/** Where the keys go in a ✍ clue's choices: the one picked, or the first (null without choices up). */
function choiceFocus(): HTMLButtonElement | null {
  const box = $('answer-choices');
  if (box.hidden) return null;
  return box.querySelector<HTMLButtonElement>('button.choice[aria-pressed="true"]') ?? box.querySelector<HTMLButtonElement>('button.choice');
}

/** A ✍ clue: this seat's answer box (what's in, who sent it, why the last one wasn't taken). */
function renderAnswer(v: PhoneView, a: NonNullable<PhoneView['answer']>, sym: string): void {
  const team = !!v.teams;
  // A partner clue's guesser types their guess: their lines over the box ("🎯 You're guessing!", who's describing).
  const guess = !!v.statusOff;
  // The Final: the wager locked in, over the box (as it showed over the question before).
  const w = v.wager;
  const staked =
    !guess && w?.kind === 'final' && w.mine && w.amount !== undefined ? `${team ? 'Your team’s wager' : 'Your wager'}: ${money(w.amount, sym)} (locked)` : '';
  const sub = guess ? (v.statusSub ?? '') : staked;
  $('answer-head').hidden = !guess || !v.status;
  $('answer-head').textContent = guess ? (v.status ?? '') : '';
  $('answer-sub').hidden = !sub;
  $('answer-sub').textContent = sub;
  // Multiple choice: a button each in place of the box to type in (and its Send), a tap sends it.
  const choices = !guess && !!a.choices?.length;
  $('answer-choices').hidden = !choices;
  $('answer-form').classList.toggle('picking', choices);
  // (The label names the group only while it's up: the box to type in has it otherwise.)
  if (choices) $('answer-choices').setAttribute('aria-labelledby', 'answer-label');
  else $('answer-choices').removeAttribute('aria-labelledby');
  $('answer-in').hidden = choices;
  $('answer-send').hidden = choices;
  if (choices) drawChoices(a);
  else if (choicesKey) ((choicesKey = ''), $('answer-choices').replaceChildren());
  if (!choices) answerTap = '';
  $('answer-keys').textContent = choices ? `Press A–${letter(a.choices!.length - 1)} to pick` : 'Enter sends · Shift+Enter for a new line';
  // (Five or six choices: a shorter label, a line more for the last of them on a small phone.)
  // Who sees it, and from when: the Final's reveals put each answer on stream; one window shows a ✍ clue's answers in
  // the host panel (on stream) once the answer is up.
  const seen =
    !guess && w?.kind === 'final' ? 'shown on stream at the reveals' : `only the host${team ? ' and your team see it' : ' sees it'} until the answer is up`;
  $('answer-label').textContent = choices
    ? a.choices!.length >= 5
      ? `Pick one (${seen})`
      : team
        ? `Your team’s answer: pick one (${seen})`
        : `Pick your answer (${seen})`
    : team
      ? `Your team’s answer (${seen})`
      : `Your answer (${seen})`;
  const inp = $<HTMLTextAreaElement>('answer-in');
  // Filled with what's in when the box comes up, and again when what's in changes (a teammate), unless the box holds
  // an edit not sent yet (as for the wager box).
  const key = `${a.id} ${a.text ?? ''}`;
  if (key !== answerFor) {
    const was = answerFor.startsWith(`${a.id} `) ? answerFor.slice(a.id.length + 1) : null;
    if (was === null || document.activeElement !== inp || sameAnswer(inp.value, was)) inp.value = a.text ?? '';
    // (Back after a reload: what was typed and not sent.)
    const d = was === null && !choices ? loadDraft('answer', a.id) : '';
    if (d && !sameAnswer(d, a.text ?? '')) inp.value = d;
    answerFor = key;
  }
  growAnswer();
  // (The box holds this round's words now: time may be up already, a box first drawn after a reconnect.)
  sendAtTimeUp();
  const state = answerState(a, team);
  drawState('answer-state', state, answerSending, answerAgain);
  // Whom the answer still waits on, once this seat's is in (as the Final's wagers say it): on a line of its own under
  // what's in, kept (its min-height) while the box is up, empty or not, so it coming and going moves nothing and the
  // question's fit already counts it. (Not with choices: the buttons keep their place, with the two lines under them.
  // Choices are part of the fit's key, so the question fits again as the line goes or comes back.)
  const waits = choices ? '' : waitingLine({ waiting: a.waiting }, team);
  if ($('answer-wait').textContent !== waits) $('answer-wait').textContent = waits;
  $('answer-wait').hidden = choices;
  // Green for what's in and shown; plain for "not shown here".
  $('answer-state').classList.toggle('plain-note', !!a.hidden && !a.text);
  $('answer-err').textContent = answerErr;
  const errCome = !!answerErr && answerErr !== answerErrShown;
  answerErrShown = answerErr;
  drawAnswerSend(a);
  const hostGone = renderFoot(v, sym);
  // The question (and what's on), said once as it comes: not again before each "Sending…" or "📨 Sent" (it can be 1,000
  // characters long). It stays on the page to read again.
  const asked = sentences([$('clue-cap').hidden ? '' : ($('clue-cap').textContent ?? ''), $('clue').textContent ?? '']);
  if (asked !== saidAsked) {
    saidAsked = asked;
    if (asked) news(asked);
  }
  // (Multiple choice: how many to pick from, never each choice on every change: the group is there to read. In the
  // Final, after it the wager locked in.)
  const what = guess
    ? [v.status ?? '', v.statusSub ?? '']
    : choices
      ? [`Pick one of ${a.choices!.length}`, staked]
      : w?.kind === 'final'
        ? ['Type your answer', staked]
        : ['Everyone answers'];
  say(sentences([connected ? '' : awayText(), ...what, state, waits, cardsSaid, hostGone ? ($('host-note').textContent ?? '') : '']));
  show('s-buzz');
  // (Once laid out: a red line just come, side by side. Multiple choice has no Send: the line itself.)
  if (errCome && getComputedStyle($('s-buzz')).display === 'grid')
    $(rectOf($('answer-send')) ? 'answer-send' : 'answer-err').scrollIntoView({ block: 'nearest' });
  // (Once laid out. Only for this phone's own tap, once: never a teammate's pick, nor every redraw.)
  if (pickToShow && !answerSending && (a.pick === pickToShow || answerErr)) {
    pickToShow = '';
    $(answerErr ? 'answer-err' : 'answer-state').scrollIntoView({ block: 'nearest' });
  }
}

/** The game is over: "You came 1st of 6" / "with $700 🎉" (teams: your team; a tie says so). */
function placeLine(v: PhoneView): { big: string; small: string } {
  return placeLines(v.final!, !!v.teams, money(v.you!.score, v.currency ?? ''));
}

/** 0.04 s */
const secs = (ms: number): string => `${(ms / 1000).toFixed(2)} s`;

// ---- private cards ----

let newsTimer = 0;
/** Lines for news() not said yet: two at once (a question and a card coming with it) are said together. */
let newsLines: string[] = [];
/**
 * Says a line to a screen reader once (a card arriving, its picture arriving, the answer box's question), leaving the
 * screen's own words (#live) alone.
 */
function news(text: string): void {
  const n = $('news');
  if (!newsLines.length) {
    n.textContent = '';
    clearTimeout(newsTimer);
    queueMicrotask(() => {
      n.textContent = newsLines.join(' ');
      newsLines = [];
      newsTimer = window.setTimeout(() => (n.textContent = ''), 3000);
    });
  }
  newsLines.push(text);
}

initCards({
  code: () => code,
  // The token of the seat (or team place) this phone holds now: the room gives a card's files to no one else.
  token: () => {
    const s = loadSeat();
    return s && seatId && s.seatId === seatId ? s.token : null;
  },
  seen: (id) => {
    if (!connected || ws?.readyState !== WebSocket.OPEN) return false;
    send({ t: 'cardSeen', id });
    return true;
  },
  tap,
  news,
  redraw: render,
});

// ---- wiring ----

$('buzz').addEventListener('pointerdown', (e) => {
  e.preventDefault();
  pointerPress = true;
  unlockAudio();
  buzz(e.timeStamp);
});
// (A press that turns into a scroll, or is taken by the system: no click comes.)
$('buzz').addEventListener('pointercancel', () => (pointerPress = false));
// A screen reader (or a switch) presses with a click and no pointerdown: that buzzes too, once. The click that ends a
// press which buzzed on pointerdown doesn't, however long the button was held (a long one would buzz again, and before
// the buzzers open that starts the early lock-out over).
$('buzz').addEventListener('click', (e) => {
  if (pointerPress) return void (pointerPress = false);
  if (performance.now() - lastPress < 600) return;
  buzz(e.timeStamp);
});
$('buzz').addEventListener('contextmenu', (e) => e.preventDefault());
// (The rest of a double tap or click is the same press: it passes once.)
$('pass').addEventListener('click', (e) => {
  if (e.detail > 1) return;
  pass();
});
// A mouse press on 🎨, a colour, Not you? or the sound leaves the keys where they were, not on that button: Space and
// Enter stay the buzzer's, and a wager or answer box that opens still takes them. (A touch screen's taps as before. A
// ✍ clue's choice takes them: nothing buzzes then, and ↑ / ↓ go on from the one picked.)
for (const el of [$('s-buzz'), document.querySelector('header')!])
  el.addEventListener('mousedown', (e) => {
    if (pointerKind !== 'touch' && (e.target as Element).closest('button:not(#buzz):not(.choice)')) e.preventDefault();
  });

/** Keys there are for typing (a name, a wager, an answer): never the buzzer's, nor a shortcut's. */
const typing = (t: EventTarget | null): boolean =>
  t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement || t instanceof HTMLSelectElement || (t instanceof HTMLElement && t.isContentEditable);

/**
 * Space and Enter buzz from anywhere on the buzz screen (the buzzer up, nothing over it), unless the keys are in a box
 * to type in or on another button that Tab took them to (🎨, a colour, Not you?, the sound): that one takes both, as
 * any button does. (A click on one of those leaves the keys where they were, so they stay the buzzer's.)
 */
function buzzKey(e: KeyboardEvent): boolean {
  if ((e.key !== ' ' && e.key !== 'Enter') || $('s-buzz').hidden || $('buzz').hidden || !$('overlay').hidden || typing(e.target)) return false;
  // The keys on a card (its words, a video, a player): they're the card's, never a buzz.
  if (e.target instanceof Node && $('cards').contains(e.target)) return false;
  const t = e.target;
  return !(t instanceof HTMLButtonElement && t !== $('buzz') && t.getClientRects().length > 0);
}

/** Moves the keys to the next (dir 1) or the previous (-1) of these buttons that can be pressed; from none of them, to the first (or the last). */
function stepFocus(e: KeyboardEvent, buttons: Iterable<HTMLButtonElement>, dir: 1 | -1): void {
  const on = [...buttons].filter((b) => !b.disabled && b.getClientRects().length > 0);
  if (!on.length) return;
  e.preventDefault();
  const at = on.indexOf(document.activeElement as HTMLButtonElement);
  on[at < 0 ? (dir > 0 ? 0 : on.length - 1) : Math.max(0, Math.min(on.length - 1, at + dir))].focus();
}

/**
 * Esc: shuts the colour picker, or goes back from a name form or a request to join. (Shut from a colour, the keys go on
 * to the buzzer, not back to 🎨: Space there would open it again, not buzz.)
 */
function escape(e: KeyboardEvent): void {
  if (!$('leave-ask').hidden && !$('s-buzz').hidden) keepSeat();
  else if (colorsOpen && !$('s-buzz').hidden) {
    const inside = $('colors').contains(document.activeElement);
    colorsOpen = false;
    if (view?.you) renderColors(view);
    if (inside) $('buzz').focus();
  } else if (!$('s-new').hidden) $('new-back').click();
  else if (!$('s-team').hidden) $('team-back').click();
  else if (!$('s-wait').hidden && !$('wait-cancel').hidden) $('wait-cancel').click();
  else return;
  e.preventDefault();
}

document.addEventListener('keydown', (e) => {
  if (e.key === ' ' && !e.repeat) spaceFrom = e.target;
  if (e.isComposing || e.ctrlKey || e.metaKey || e.altKey) return;
  if (anyColor && !$('any').hidden) {
    anyKey(e);
    return;
  }
  if (sheetOpen) {
    sheetKeys(e);
    return;
  }
  if (e.key === 'Escape') {
    if (!e.repeat) escape(e);
    return;
  }
  // A notice: Enter takes its button (Pick your name, Join another game) from anywhere on it; Space doesn't. (A button Tab
  // took the keys to takes Enter itself.)
  if (e.key === 'Enter' && !$('s-msg').hidden && !$('msg-btn').hidden && $('overlay').hidden && !(e.target instanceof HTMLButtonElement)) {
    e.preventDefault();
    if (!e.repeat) $('msg-btn').click();
    return;
  }
  if (buzzKey(e)) {
    // Repeats too: a held key never scrolls the page, nor presses the button again.
    e.preventDefault();
    if (e.repeat) return;
    // (A key press lets the page play sound, as a tap does: a keyboard player hears BUZZ! too.)
    unlockAudio();
    if (!wakeWanted) void wake();
    buzz(e.timeStamp);
    return;
  }
  if (typing(e.target)) return;
  // P: Pass (or take the pass back), as a click on it would.
  if ((e.key === 'p' || e.key === 'P') && !$('s-buzz').hidden && $('overlay').hidden && !$('pass').hidden && !$('pass').classList.contains('gone')) {
    e.preventDefault();
    if (!e.repeat) pass();
    return;
  }
  if (!$('s-seats').hidden) {
    // The seat list: 1–9 takes that seat (or team), as a click on it would; ↑ and ↓ move the keys along the list.
    if (/^[1-9]$/.test(e.key)) {
      const seat = $('seat-list').querySelectorAll<HTMLButtonElement>('button.seat')[Number(e.key) - 1];
      if (!seat || seat.disabled) return;
      e.preventDefault();
      if (!e.repeat) seat.click();
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp')
      stepFocus(e, $('s-seats').querySelectorAll<HTMLButtonElement>('button.seat'), e.key === 'ArrowDown' ? 1 : -1);
    return;
  }
  // A ✍ clue's choices: A–F pick one, as a click would; ↑ and ↓ move the keys along them (from one of them, or from
  // nowhere: on a long question they scroll it).
  if (!$('s-buzz').hidden && !$('answer-form').hidden && !$('answer-choices').hidden && $('overlay').hidden) {
    const buttons = $('answer-choices').querySelectorAll<HTMLButtonElement>('button.choice');
    if (/^[a-f]$/i.test(e.key)) {
      const b = buttons[e.key.toLowerCase().charCodeAt(0) - 97];
      if (!b) return;
      e.preventDefault();
      if (e.repeat) return;
      b.focus();
      b.click();
      return;
    }
    const at = document.activeElement;
    if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && (!at || at === document.body || $('answer-choices').contains(at)))
      return stepFocus(e, buttons, e.key === 'ArrowDown' ? 1 : -1);
  }
  // The colour picker: the arrow keys go from colour to colour.
  if (colorsOpen && $('colors').contains(document.activeElement) && /^Arrow(Left|Right|Up|Down)$/.test(e.key))
    stepFocus(e, $('colors').querySelectorAll<HTMLButtonElement>('button.swatch:not(.taken)'), e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : -1);
});
// (Space presses a focused button as it comes back up: the buzz was on the way down. A card's Tap to see, Hide or play
// button the keys moved to while Space was down, a card arriving, isn't pressed by it.)
document.addEventListener('keyup', (e) => {
  if (e.key !== ' ') return;
  const from = spaceFrom;
  spaceFrom = null;
  if (buzzKey(e)) e.preventDefault();
  else if (e.target instanceof HTMLButtonElement && $('cards').contains(e.target) && from !== e.target) e.preventDefault();
});

/** Desktop: the key that buzzes, or (another window has the keyboard: the stream, say) that a click here gets it back. */
function drawKeys(away = !document.hasFocus()): void {
  const k = $('keys');
  k.classList.toggle('away', away);
  if (away) return void (k.textContent = 'Space goes to another window: click here first');
  const cap = document.createElement('kbd');
  cap.textContent = 'Space';
  // (Pass up and pressable: its key too.)
  const p = $('pass');
  if (p.hidden) return void k.replaceChildren('Press ', cap, ' to buzz');
  const gone = p.classList.contains('gone');
  const key = document.createElement('kbd');
  key.textContent = 'P';
  // (Passed: Space does nothing until P takes it back; with no taking it back (a final pass), nothing to press.)
  if (view?.pass?.passed && !gone) return void k.replaceChildren('Press ', key, ' to take back the pass');
  if (view?.pass?.passed) return void (k.textContent = view.teams ? 'Your team passed on this one' : 'You passed on this one');
  if (gone) return void k.replaceChildren('Press ', cap, ' to buzz');
  k.replaceChildren('Press ', cap, ' to buzz · ', key, ' to pass');
}
addEventListener('focus', () => drawKeys(false));
addEventListener('blur', () => drawKeys(true));
drawKeys();

/**
 * Desktop: the answer box says its keys to a screen reader too (the hints on screen are desktop only). The buzzer's
 * are drawn with it (renderBuzz).
 */
function drawDesk(): void {
  for (const id of ['answer-in', 'answer-choices'])
    if (fine.matches) $(id).setAttribute('aria-describedby', 'answer-keys');
    else $(id).removeAttribute('aria-describedby');
  // A phone's keyboard: its Enter key starts a new line (Send answer sends). With a keyboard, Enter sends.
  $('answer-in').setAttribute('enterkeyhint', fine.matches ? 'send' : 'enter');
}
drawDesk();
// A tablet that gets a mouse, a laptop folded into a tablet: the words and hints follow.
fine.addEventListener?.('change', () => {
  drawDesk();
  drawSound();
  retapCards($('card-list'));
  seatsKey = '';
  render();
});

document.addEventListener(
  'pointerdown',
  (e) => {
    pointerKind = e.pointerType;
    // (Before the buzzer's own: a press that began on it and ended off it, with no click, is over.)
    pointerPress = false;
    unlockAudio();
    if (!wakeWanted) void wake();
  },
  { capture: true },
);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  if (wakeWanted) void wake();
  if (!code || notice?.final) return;
  // Phones drop sockets in the background: come back at once (connect() replaces any socket still starting). One
  // that still looks open may be dead: check it.
  if (!ws || ws.readyState !== WebSocket.OPEN) {
    attempts = 0;
    connect();
  } else probe();
});
// The browser knows at once when the phone loses its network: "Reconnecting…" covers the buzzer then (a press is kept
// and sent once back), not after the pings go unanswered for half a minute. Back online, it connects at once.
window.addEventListener('offline', () => {
  if (ws) dropped(ws);
  // (Already away and trying again: the overlay now says to check the Wi-Fi.)
  else render();
});
window.addEventListener('online', () => {
  if (!code || notice?.final) return;
  attempts = 0;
  clearTimeout(retryTimer);
  if (!ws || ws.readyState !== WebSocket.OPEN) connect();
  else probe();
  // (Back to "Reconnecting…" while it tries, not "check your Wi-Fi".)
  render();
});
$('leave').addEventListener('click', askLeave);
$('leave-no').addEventListener('click', keepSeat);
// (The rest of a double tap or click is the same press: it gives the seat up once.)
$('leave-yes').addEventListener('click', (e) => {
  if (e.detail > 1 || $('leave-ask').hidden) return;
  leaveSeat();
});
$('overlay-retry').addEventListener('click', () => {
  clearTimeout(retryTimer);
  attempts = 0;
  connect();
  render();
  // The button hides under focus: keep a keyboard or screen reader on the overlay rather than lost on the page.
  if ($('overlay-retry').hidden && !$('overlay').hidden) $('overlay-text').focus();
});
$('color-btn').addEventListener('click', () => {
  colorsOpen = !colorsOpen;
  colorsKey = '';
  if (view?.you) renderColors(view);
  // On a small phone it opens below the screen's edge.
  if (colorsOpen) $('colors').scrollIntoView({ block: 'nearest' });
});
$('colors').addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button.swatch');
  if (b?.dataset.own !== undefined) return openAny();
  if (b?.classList.contains('taken')) {
    // (Emptied first: a second tap is said again.)
    const note = $('colors-note');
    note.textContent = '';
    queueMicrotask(() => {
      note.textContent = 'Another player has that color: pick another.';
      // (On a small phone it comes below the screen's edge.)
      note.scrollIntoView({ block: 'nearest' });
    });
    return;
  }
  if (!b || b.disabled || !b.dataset.color) return;
  if (b.getAttribute('aria-pressed') !== 'true') send({ t: 'color', color: b.dataset.color });
  // Shut; the buzzer turns the new colour when the host has it. Picked with the keys on a computer, they go on to the
  // buzzer (Space buzzes, rather than open the picker again from 🎨); on a phone, back to the button that opened it.
  // (Picked with the mouse, the keys stay where they were: Space buzzes.)
  colorsOpen = false;
  if (e.detail === 0 && fine.matches) $('buzz').focus();
  else if (e.detail === 0 || pointerKind === 'touch') $('color-btn').focus();
  if (view?.you) renderColors(view);
});
for (const el of [$('any-sq'), $('any-hue')]) {
  let dragging = false;
  el.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    el.focus({ preventScroll: true });
    el.setPointerCapture?.(e.pointerId);
    dragging = true;
    anyAt(el, e);
  });
  el.addEventListener('pointermove', (e) => dragging && anyAt(el, e));
  for (const end of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(end, () => (dragging = false));
}
$('any-hex').addEventListener('input', (e) => {
  const a = anyColor;
  if (!a) return;
  const text = (e.target as HTMLInputElement).value;
  const { use, bad } = typedHex(text, e instanceof InputEvent && e.inputType === 'insertFromPaste');
  if (use) setAny(hexToHsv(use, a.hsv) ?? a.hsv, text);
  else setAny(a.hsv, text, bad);
});
$('any-hex').addEventListener('focus', (e) => (e.target as HTMLInputElement).select());
$('any-hex').addEventListener('blur', () => {
  // (Typed, then tapped elsewhere in it: what's typed goes in, or shows it's not a color.)
  if (anyColor) hexDone();
});
$('any-ok').addEventListener('click', (e) => {
  if (hexDone()) closeAny('ok', e.detail === 0);
});
$('any-cancel').addEventListener('click', (e) => closeAny('back', e.detail === 0));
// A tap off it keeps the color, as the browser's picker does (one another player has: it just shuts).
$('any-back').addEventListener('click', () => {
  hexDone();
  closeAny('tapoff');
});
$('sheet-btn').addEventListener('click', openSheet);
$('sheet-close').addEventListener('click', (e) => closeSheet('back', e.detail === 0));
$('sheet-back').addEventListener('click', () => closeSheet('back'));
$('wait-cancel').addEventListener('click', (e) => {
  // Not waiting for the host any more: back to the list (the keys onto ＋ I'm new, when they pressed it). Not the name
  // form, even before the room has said it's waiting (which shuts that).
  send({ t: 'leave' });
  pendingName = null;
  newForm = false;
  render();
  if (e.detail === 0) $('new-btn').focus();
});
// A long question: ▼ More scrolls it most of the way down what's in sight; ▲ Top, at the end, back to its start.
$('clue-more').addEventListener('click', () => {
  const clue = $('clue');
  const end = clue.scrollTop + clue.clientHeight >= clue.scrollHeight - 2;
  const behavior = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
  clue.scrollTo({ top: end ? 0 : clue.scrollTop + clue.clientHeight * 0.8, behavior });
});
$('clue').addEventListener('scroll', drawMore, { passive: true });
// The screen turning or resized, and what's around the question changing size (a card opening, a box's notes): see
// whether it still fits as it is (fitClue).
addEventListener('resize', () => (growAnswer(), fitClue()));
const aroundClue = new ResizeObserver(() => fitClue());
for (const el of [$('cards'), $('wager-form'), $('answer-form'), document.querySelector('.side.foot')!]) aroundClue.observe(el);
// The on-screen keyboard opening (or the phone turning): the answer box and its question fit what's in sight above it
// (fitClue). Another box in use (a wager has no question above it) stays in the middle of it.
window.visualViewport?.addEventListener('resize', () => {
  growAnswer();
  fitClue();
  const el = document.activeElement;
  if (el === $('answer-in')) {
    // (A browser that makes the whole page shorter for the keyboard: no keyboard as fitClue sees it, so just in sight.)
    if (!keyboardUp()) el.scrollIntoView({ block: 'nearest' });
  } else if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) el.scrollIntoView({ block: 'center' });
});
$('wager-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const w = view?.wager;
  // (What's in already: nothing to send. A second press of a double tap lands here too.)
  if (!w?.mine || !w.open || wagerIn(w)) return;
  const raw = $<HTMLInputElement>('wager-in').value.trim();
  const amount = Number(raw);
  if (!raw || !Number.isSafeInteger(amount) || amount < 0) {
    wagerErr = 'Type a whole number, 0 or more.';
    return render();
  }
  if (overMax(w, amount)) {
    // (The line under the box already says what to type: "Type $2,000 or less, then tap Send wager.")
    wagerErr = '';
    render();
    return void $<HTMLInputElement>('wager-in').select();
  }
  wagerErr = '';
  wagerSending = connected;
  wagerAgain = false;
  if (!connected) wagerErr = 'Not connected: try again in a moment.';
  else if (seatId) pendingWager = { seat: seatId, id: w.id, amount, seen: wagerSeen(w), on: ws };
  send({ t: 'wager', id: w.id, amount });
  if (connected) awaitReply();
  render();
});
$('answer-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const a = view?.answer;
  if (!a?.mine || !a.open || a.choices?.length || answerIn(a)) return;
  const text = $<HTMLTextAreaElement>('answer-in').value.trim();
  if (!text) {
    answerErr = 'Type an answer first.';
    return render();
  }
  answerErr = '';
  answerSending = connected;
  answerAgain = false;
  if (!connected) answerErr = 'Not connected: try again in a moment.';
  else if (seatId) pendingAnswer = { seat: seatId, id: a.id, text, seen: answerSeen(a), on: ws };
  sendAnswer({ t: 'answer', id: a.id, text }, 'own');
  if (connected) awaitReply();
  render();
});
// Multiple choice: a tap sends that choice at once (it can be changed until the host shows the answer).
$('answer-choices').addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button.choice');
  const a = view?.answer;
  const pick = b?.dataset.choice;
  if (!pick || !a?.mine || !a.open || !a.choices?.some((c) => c.id === pick)) return;
  // (Already the one in: nothing to send.)
  if (pick === a.pick && !answerTap) return;
  answerErr = '';
  answerTap = pickToShow = pick;
  answerTapTaken = false;
  answerSending = connected;
  answerAgain = false;
  if (!connected) ((answerErr = 'Not connected: try again in a moment.'), (answerTap = ''));
  else if (seatId) pendingAnswer = { seat: seatId, id: a.id, pick, seen: answerSeen(a), on: ws };
  sendAnswer({ t: 'answer', id: a.id, pick }, 'own');
  if (connected) awaitReply();
  render();
});
// With a keyboard Enter sends (Shift+Enter: a new line). On a phone its keyboard's Enter is a new line, and Send answer
// sends. Ctrl+Enter (⌘+Enter) sends on either (a tablet with a keyboard).
$('answer-in').addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && (fine.matches || e.ctrlKey || e.metaKey)) {
    e.preventDefault();
    $<HTMLFormElement>('answer-form').requestSubmit();
  } else if (e.key === 'Enter' && !e.isComposing && answerFull(e.currentTarget as HTMLTextAreaElement)) {
    // (No line past the last the host gets: what's typed is what's sent.)
    e.preventDefault();
  }
});
$('sound').addEventListener('click', () => {
  soundOn = !soundOn;
  try {
    localStorage.setItem(SOUND_KEY, soundOn ? 'on' : 'off');
  } catch {
    // just for now then
  }
  if (soundOn) unlockAudio();
  drawSound();
});
drawSound();

$('code-form').addEventListener('submit', (e) => {
  e.preventDefault();
  submitCode($<HTMLInputElement>('code-in'), $('code-err'));
});
$('new-btn').addEventListener('click', () => {
  newForm = true;
  seatsNote = '';
  $('new-err').textContent = '';
  render();
  $('new-in').focus();
});
$('new-back').addEventListener('click', (e) => {
  newForm = false;
  retype = null;
  $('new-err').textContent = '';
  render();
  // (Back with the keys, or Esc: they go back onto ＋ I'm new.)
  if (e.detail === 0) $('new-btn').focus();
});
// What's in, or "Not sent yet", as the box changes (only that line: the rest, and what a screen reader hears, stay).
// (And the words are kept, for a reload: see saveDraft.)
$('answer-in').addEventListener('input', () => {
  const a = view?.answer;
  if (a?.mine && a.open) saveDraft('answer', a.id, $<HTMLTextAreaElement>('answer-in').value);
  growAnswer();
  if (typedErr(answerErr)) $('answer-err').textContent = answerErr = '';
  if (a && !answerSending) drawState('answer-state', answerState(a, !!view?.teams), false);
  if (a?.mine && a.open) drawAnswerSend(a);
});
$('wager-in').addEventListener('input', () => {
  const w = view?.wager;
  if (w?.mine && w.open) saveDraft('wager', w.id, $<HTMLInputElement>('wager-in').value);
  if (typedErr(wagerErr)) $('wager-err').textContent = wagerErr = '';
  if (w?.mine && !wagerSending) drawWagerState(w, !!view?.teams, view?.currency ?? '');
  if (w?.mine && w.open) drawWagerSend(w);
});
$('new-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const name = $<HTMLInputElement>('new-in').value.trim();
  if (!name) {
    $('new-err').textContent = 'Type your name first.';
    return void $('new-in').focus();
  }
  $('new-err').textContent = '';
  unlockAudio();
  // (Enter in the box: given with the keys.)
  seatByKeys = document.activeElement === $('new-in');
  pendingName = name;
  send({ t: 'new', name, device, page: PHONE_PAGE });
  render();
});
$('team-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const name = $<HTMLInputElement>('team-in').value.trim();
  if (!teamPick) return;
  if (!name) {
    $('team-err').textContent = 'Type your name first.';
    return render();
  }
  unlockAudio();
  $('team-err').textContent = '';
  seatByKeys = document.activeElement === $('team-in');
  teamAsked = true;
  send({ t: 'join', seatId: teamPick.id, name, device, page: PHONE_PAGE });
  render();
});
$('team-back').addEventListener('click', (e) => {
  const was = teamPick?.id;
  teamPick = null;
  teamAsked = fullJoin = false;
  retype = null;
  render();
  // (Back with the keys, or Esc: they go back onto that team.)
  if (e.detail === 0 && was)
    $('seat-list')
      .querySelector<HTMLElement>(`[data-seat="${CSS.escape(was)}"]`)
      ?.focus();
});
$('msg-btn').addEventListener('click', () => notice?.button?.run());

const fromPath = location.pathname.replace(/^\/+|\/+$/g, '').toUpperCase();
if (isRoomCode(fromPath)) void start(fromPath);
else {
  if (fromPath) history.replaceState(null, '', '/');
  render();
  $('code-in').focus();
}
