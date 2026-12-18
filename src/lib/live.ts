// Transient on-screen state shared between the host and the audience window (not saved with the game).
import { newId, type DicePreset, type Id, type RollResult, type Slide, type WheelSegment } from './model';
import type { DiceRoll, PoolSlice, RollOffRound } from './tools';
import type { BuzzState } from './buzz';
import type { CueKey } from './sounds';
import type { Wall } from './answerwall';

/**
 * What a host click on the stage was on (the host's view decides what it means right now: stageclick.ts): a title card,
 * the question or the answer, the Final's answer, what's over the stage, 🎭 Who was who, PARTNER UP!, a Daily Double's
 * splash, the Final's wagers or its spotlit player's card.
 */
export type StageAction = 'intro' | 'reveal' | 'back' | 'final-next' | 'overlay' | 'whowaswho' | 'partnerup' | 'dd' | 'wagers' | 'spotlight';

/** A short "+400 Alex" badge that floats up on the audience view after a score change. */
export interface Pop {
  id: string;
  text: string;
  color: string;
  /** One player's pop: on the board it sits over their plate (a group's pop sits in the middle). */
  playerId?: string;
  /** The text in two parts: who (cut short with "…" when long) and the points (always shown). */
  who?: string;
  amount?: string;
  /** An answer judged: the pop leads with ✔ / ✘ in green / red, its name in the player's colour inside. */
  verdict?: 'right' | 'wrong';
  /**
   * When it came up (Date.now()): a count on its player's plate that changed in the same step joins it ("✔ Ann +$200 ·
   * 🎟 +1", platediff.svelte.ts). An older host's pops have none.
   */
  at?: number;
  /**
   * 🎁 What the right answer also gave on its player's plate row, by chip ("🎟 +1", "Mario +1": flow.ts gainMoves), as
   * viewers may see it: put on by the host, so a window opened or reloaded after the award says it too. A window that
   * saw the change itself says what it saw (platediff.svelte.ts popWords). None when it gave nothing viewers see, and on
   * an older host's pops.
   */
  moves?: { id: string; what: string; d: number }[];
}

/** Countdown clock. Time is computed from timestamps so both windows agree without ticking messages. */
export interface TimerState {
  /** Seconds. */
  total: number;
  /** Date.now() when last started/resumed; null while paused. */
  startedAt: number | null;
  /** Seconds already elapsed before the current run. */
  elapsed: number;
  expired: boolean;
  /** Date.now() when it ran out: TIME'S UP shows for its moment then, not again in a window opened or reloaded later. */
  expiredAt?: number;
  /** The seconds it was started with (↺ Restart goes back to them, whatever +10/−10 did since). */
  start?: number;
  /**
   * A question pop-up's own countdown (Session.asked's id: ⚖ Rules' "Start the countdown when a question shows"): it
   * goes once that pop-up's answer is up or the pop-up is put away.
   */
  ask?: string;
}

/** A game sound to play on the audience side (DD sting, time's up, think music…). */
export interface SoundCue {
  media: string;
  nonce: string;
  /** When the host started it (Date.now()): a window that gets it much later doesn't play it. */
  at?: number;
  /** Stop the sounds still playing first (the think music when the answer goes up). Otherwise short cues overlap. */
  cut?: boolean;
  /** How loud, 0–1 (left out: full volume). */
  volume?: number;
  /** The built-in sound to play instead in a window that doesn't have `media` loaded (a cue's chosen file). */
  fallback?: string;
  /**
   * What its row in the host panel's Playing now is called (spec MERGES-2 §P.2): the round intro's music, the Final's
   * think music, or a button's sound. Short cues have none.
   */
  role?: SoundRole;
}

/** A cue's row in Playing now: 🎵 Intro music, 🎵 Think music, 🔊 Sound. */
export type SoundRole = 'intro' | 'think' | 'sound';

/**
 * Full-screen tool overlay (spec §5.6/§6.6). Results are decided when the host acts; both windows animate
 * the same timestamps, so the audience sees exactly what the host sees.
 */
export type Overlay =
  | {
      kind: 'wheel';
      nonce: string;
      name: string;
      wheelId?: Id;
      /** The built-in "Pick a player" wheel: one slice per player (slice id = player id). */
      players?: boolean;
      /** Set once the host edits this run of the wheel: every slice, including ones switched off. */
      pool?: PoolSlice[];
      /** A partner wheel with sides: the players it switched off because they were on a side (back on once they aren't). */
      sideOff?: Id[];
      /** A wheel that isn't saved (quick, ready-made, categories): its slices as it opened, for ↺ Reset after edits. */
      base?: WheelSegment[];
      /** The host's edit box is open (host only). */
      editing?: boolean;
      segments: WheelSegment[];
      /** Resting rotation (degrees) before/after the current spin. */
      rotation: number;
      spin: { from: number; to: number; startedAt: number; duration: number } | null;
      /** Index into segments of the landed slice. */
      result: number | null;
      tagged?: Id[];
      /** More wheels spun together with this one (e.g. a Good Wheel and a Bad Wheel at once). */
      extra?: ExtraWheel[];
      /**
       * Score cards dealt with, by card (spin or roll, and which wheel or die; host only): skipped (true), or the score
       * step they applied. Kept on the overlay so they stay dealt with through a reload.
       */
      cardsDone?: Record<string, string | true>;
      /** This wheel picks the open 🤝 partner clue's partner (its clue id): its landing makes them the partner. */
      partnerFor?: Id;
      /**
       * The member wheel (with partnerFor): its slices are people on the picker's team (the buzzer room's member ids),
       * not players, so its landing is who on the team describes (PartnerState.member): never a picker, never a roll's
       * players.
       */
      members?: true;
      /**
       * The spin (its spin.startedAt) whose landing the partner clue has had: it isn't applied again, a reload too (a
       * partner the host chose after it stays). A spin since then applies when it lands.
       */
      partnerLanded?: number;
      /**
       * The roll its latest spin logged (RollEvent id): 📜 Log hides that roll's result until the wheel lands, so a log
       * open on stream doesn't give the spin away. Kept through a reload with the rest of the wheel.
       */
      rollId?: Id;
    }
  | {
      kind: 'dice';
      nonce: string;
      name: string;
      preset: DicePreset;
      /** null until the host rolls. */
      roll: DiceRoll | null;
      startedAt: number;
      duration: number;
      tagged?: Id[];
      /** A board game's movement roll (its result fills Steps; a space's own "Roll d6" with the same dice doesn't). */
      mover?: boolean;
      /**
       * Score cards dealt with, by card (spin or roll, and which wheel or die; host only): skipped (true), or the score
       * step they applied. Kept on the overlay so they stay dealt with through a reload.
       */
      cardsDone?: Record<string, string | true>;
      /** The roll it logged (RollEvent id): 📜 Log hides its result until the dice land, as a wheel's. */
      rollId?: Id;
      /**
       * A 🎲 Roll dice button's results (HOST-UX-SPEC 3.4), copied from it: once the dice land, the total's row is the
       * blue button's (`tagged`: who the roll was for).
       */
      results?: RollResult[];
    }
  | {
      kind: 'rolloff';
      nonce: string;
      /**
       * 'tiebreak': tied winners roll for the win; 'buzz': players whose phone buzzes tied roll for the answering
       * order (ranking, every place settled); default: who goes first.
       */
      purpose?: 'first' | 'tiebreak' | 'buzz';
      /** 'buzz': the buzzer opening whose tie this settles. */
      armId?: number;
      sides: number;
      rounds: RollOffRound[];
      ranking: Id[];
      winner: Id;
      startedAt: number;
      roundMs: number;
      /** The roll it logged (RollEvent id): 📜 Log hides who won until the dice land, as a wheel's. */
      rollId?: Id;
    }
  | {
      kind: 'scoreboard';
      nonce: string;
      /** What the scores went up over (a wheel, dice, a roll-off, a pop-up…): S again, or Close, brings it back. */
      under?: Overlay;
    }
  /**
   * A slide shown over whatever is on air (a sign, dialogue, a jump-scare). (A question pop-up isn't one: it's
   * Session.asked, a layer of its own under the tools.)
   */
  | {
      kind: 'popup';
      nonce: string;
      slide: Slide;
      title?: string;
      /**
       * The object a 💬 Talk came from (its name is `title`): one window's host panel draws its title masked while it's
       * name-secret (talkTitle).
       */
      from?: { world: Id; el: Id };
    }
  /** One player's full sheet: avatar, stats, inventory. */
  | { kind: 'sheet'; nonce: string; playerId: Id }
  /** A shop's wares and prices. */
  | {
      kind: 'shop';
      nonce: string;
      shopId: Id;
      /** Who's buying (default: the player who opened it). */
      buyer?: Id;
      /** A purchase the buyer can't afford, waiting for the host's call (host panel only); `price`: one typed in. */
      short?: { item: Id; price?: number };
    };

/**
 * Who a score card is for, as the host chose in its box (Live.scoreDrafts): `source`, who it steals from or swaps with;
 * `touched`, the host chose (until then it's for whoever the spin was for: see overlay.ts spinFor).
 */
export type ScoreDraft = { targets: Id[]; source?: Id; touched?: boolean };

/** A wheel spun alongside the main one: its own slices, spin and result. */
export interface ExtraWheel {
  key: string;
  name: string;
  wheelId?: Id;
  players?: boolean;
  segments: WheelSegment[];
  rotation: number;
  spin: { from: number; to: number; startedAt: number; duration: number } | null;
  result: number | null;
  /** Set once the host edits this run of the wheel (like the main wheel's). */
  pool?: PoolSlice[];
  base?: WheelSegment[];
  /** The roll its latest spin logged (as the main wheel's). */
  rollId?: Id;
}

export interface Live {
  pops: Pop[];
  timer: TimerState | null;
  sound: SoundCue | null;
  overlay: Overlay | null;
  /**
   * A wheel or dice tile's own tool is up (the clue's id): its question waits for it to close, then its countdown starts.
   * (Not set for a wheel or dice opened later over the clue.)
   */
  toolTile?: string;
  /**
   * Who each score card of the wheel or dice on screen is for, as the host chose in its box (by card: see cardsKey, host
   * only): the game screen keeps it, so the check before going on can give it with the host panel hidden.
   */
  scoreDrafts?: Record<string, ScoreDraft>;
  /** Panic button: the audience sees only the cover card. */
  cover?: boolean;
  /**
   * The cover is up with the buzzer room's code on it (the 📱 chip): 'new' for 📺 Show the new code (a room started again
   * mid-game, whose phones ask for its code; it comes down once every phone is back), 'join' for 📺 Show the join code
   * (a latecomer: "📱 Join on your phone", the QR, the code and the link; it comes off once nobody new can join). Both
   * show the code even with the join code hidden from the stream (📺 On stream), and go with the cover (Esc, K).
   * (true, from an older app, is 'new': see codeOnCover.)
   */
  coverCode?: 'new' | 'join' | true;
  /** The host is still on the pre-game screen: viewers see a "Starting soon" card (the board would give it away). */
  pregame?: boolean;
  /** When the show starts (ms timestamp): the "Starting soon" card counts down to it. */
  soonAt?: number;
  /** The pre-game screen is a rematch's: the "Starting soon" card says "Rematch!". */
  rematch?: boolean;
  /** Who's playing, on the "Starting soon" card (teams: the members who joined from their phones). */
  lineup?: { name: string; color: string; members?: string[]; phone?: boolean }[];
  /** Phone buzzers: the players (or teams) with a phone connected now; their plates show 📱. */
  phones?: string[];
  /** Phone buzzers: the players (or teams) who passed on the open clue; their plates and the stage's line say so. */
  passed?: string[];
  /**
   * A typed answer round open on phones (a ✍ clue's, a ✍ question pop-up's, the ✍ tiebreaker's, the Final's): `tag`, its
   * Question's own tag (onair.ts: the clue's id, `ask:<id>`, `tb:<tbAt>`, `final:<round>`), so the stage's read knows
   * whose round it is; `asked`, the players asked (left out: everyone); `in`, those whose answer is in (never the
   * words). Only while answers are open. (An older audience page reads `in` alone.)
   */
  answers?: { in: string[]; tag: string; asked?: string[] };
  /**
   * A 🤝 partner clue played each for themselves, the others typing their guesses on phones (buzz.ts raceGuesses): who
   * races (`of`) and whose guess is in (`in`), players' ids only, never the words. The stage's ✍ dots.
   */
  guesses?: { of: string[]; in: string[] };
  /**
   * 📺 Show their answers, after the reveal: the open ✍ clue's typed answers grouped, as Session.answerWall has them up (Play
   * mirrors answerwall.ts answerWall here: the audience window doesn't get the answers themselves). Only the words, how
   * many wrote each, the host's ✔ / ✘ and, with names on, the players' (teams') names: never who on a team typed it. A
   * clue with multiple choices: how many picked each (`picks`, and who with names on), for the A–F strip.
   */
  wall?: Wall;
  /**
   * 🤫 Just you: the players the open tile's own card went to (players' ids, never what's on it), so the stream can say
   * "Ann has a private question" (partner-clues spec §11).
   */
  tileCardFor?: string[];
  /**
   * Buzzer mode during a clue: open or not, who is answering, who already missed it. Outside buzzer mode `answering` is
   * the one player selected during a clue. Viewers see "🎤 Ann is answering".
   */
  buzz?: BuzzState;
  /**
   * Phone buzzers: the room's code and join link, on the "Starting soon" card so viewers can join. `closed`: nobody new
   * can join now (seats locked, or all taken): the stage's join badge says it's the players' code.
   */
  room?: { code: string; link: string; closed?: boolean } | null;
  /**
   * A short sound cue for something the host just did (a step, a pick-up, coins): played over whatever else is playing
   * (it doesn't stop a sound the host started), unless switched off in 🔊 Sounds.
   */
  blip?: { key: CueKey; nonce: string; at: number } | null;
  /**
   * The RPG round's music, as the host set it in Playing now (MERGES-2 §P.3): written only by setMusic, in the host's
   * window. Kept here, not in the element, so it survives the audience window closing and opening again. Gone when the
   * round changes; never saved with the show.
   */
  music?: LiveMusic;
}

/** Playing now's RPG music row: ⏸, how loud, and the track ■ silenced. */
export interface LiveMusic {
  /** ⏸: it waits (▶ goes on). */
  paused?: true;
  /** 0–1 (left out: MUSIC_VOLUME). */
  volume?: number;
  /** ■: this track (its media id, Game.media) stays silent until another plays. */
  off?: Id;
}

/** How loud the RPG music plays unless the host changed it. */
export const MUSIC_VOLUME = 0.6;

/**
 * The one writer of Live.music (the host's window: the audience window's Live is overwritten by the next send): a
 * `patch` (a key set to undefined goes), or null to forget it all (a new round). Nothing left: Live.music goes.
 */
export function setMusic(live: Live, patch: { paused?: true | undefined; volume?: number | undefined; off?: Id | undefined } | null): void {
  const next: LiveMusic = { ...(patch ? live.music : {}), ...patch };
  for (const k of Object.keys(next) as (keyof LiveMusic)[]) if (next[k] === undefined) delete next[k];
  if (Object.keys(next).length) live.music = next;
  else delete live.music;
}

/** The RPG track now (rpg.ts musicAt's media): one ■ silenced plays again once another track has played (none counts). */
export function musicTrack(live: Live, media: Id | undefined): void {
  if (live.music?.off && live.music.off !== media) setMusic(live, { off: undefined });
}

export function newLive(): Live {
  return { pops: [], timer: null, sound: null, overlay: null };
}

/** How long into a roll-off round the dice settle (+ a beat before the winner shows). */
export const ROLLOFF_ROLL_MS = 1300;
export const ROLLOFF_REVEAL_MS = ROLLOFF_ROLL_MS + 300;

/** When a tool overlay's animation finishes (ms timestamp). */
export function overlayDoneAt(o: Overlay): number {
  if (o.kind === 'wheel') {
    const ends = [o, ...(o.extra ?? [])].map((w) => (w.spin ? w.spin.startedAt + w.spin.duration : 0));
    return Math.max(...ends);
  }
  if (o.kind === 'dice') return o.roll ? o.startedAt + o.duration : 0;
  // Matches RollOffView: the winner shows 1.6s into the last round.
  if (o.kind === 'rolloff') return o.startedAt + (o.rounds.length - 1) * o.roundMs + ROLLOFF_REVEAL_MS;
  return 0;
}

/**
 * The tool on stage: the overlay up, or the one under the scores (S put them over it, and S again brings it back), so
 * a wheel or dice still going under them is waited for.
 */
export function toolOverlay(live: Live): Overlay | null {
  const o = live.overlay;
  return o?.kind === 'scoreboard' ? (o.under ?? null) : o;
}

/** A wheel or dice tile's own tool is still on stage (under the scores too): its question isn't on screen yet. */
export function tileToolUp(live: Live, clue: { id: string; type: string }): boolean {
  return live.toolTile === clue.id && toolOverlay(live)?.kind === clue.type;
}

/** How long "Starting now!" stays on the "Starting soon" card once its countdown reaches 0: then the card has its own words again. */
export const SOON_NOW_MS = 30_000;

/**
 * Whole seconds left on the "Starting soon" countdown at `now`: 0 is "Starting now!" (for SOON_NOW_MS), null is no
 * countdown (none set, or over a while ago: the host hasn't started yet, and the card shouldn't keep saying "now").
 */
export function soonLeft(at: number | undefined, now = Date.now()): number | null {
  if (!at || now - at >= SOON_NOW_MS) return null;
  return Math.max(0, Math.ceil((at - now) / 1000));
}

/** The countdown's number, as the stage and the host panel show it: whole seconds under a minute ("45"), then m:ss ("5:00"). */
export function clockText(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  return s < 60 ? String(s) : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** Time left in words, as the check says it beside the clock: "23 s", then m:ss past a minute ("4:59"), as the clock reads. */
export function leftText(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  return s < 60 ? `${s} s` : clockText(s);
}

export function timerRemaining(t: TimerState, now = Date.now()): number {
  const run = t.startedAt === null ? 0 : (now - t.startedAt) / 1000;
  return Math.max(0, t.total - t.elapsed - run);
}

export function startTimer(live: Live, seconds: number): void {
  // Whole seconds, 1 to an hour (a 0 or -5 typed would be an instant "TIME'S UP!" on stream).
  seconds = Number.isFinite(seconds) && seconds >= 1 ? Math.min(3600, Math.round(seconds)) : 30;
  live.timer = { total: seconds, startedAt: Date.now(), elapsed: 0, expired: false, start: seconds };
}

export function toggleTimer(live: Live): void {
  const t = live.timer;
  if (!t || t.expired) return;
  if (t.startedAt === null) t.startedAt = Date.now();
  else {
    t.elapsed += (Date.now() - t.startedAt) / 1000;
    t.startedAt = null;
  }
}

/** A countdown taken off at `stoppedAt`, put back now with the time it had left then (still paused, if it was). */
export function timerResumed(t: TimerState, stoppedAt: number, now = Date.now()): TimerState {
  const ran = t.startedAt === null ? 0 : (stoppedAt - t.startedAt) / 1000;
  return { ...t, elapsed: t.elapsed + ran, startedAt: t.startedAt === null ? null : now };
}

/** Longer than this between the game being left and taken up again (a reload, Keep & leave), a countdown comes back paused. */
export const TIMER_BACK_MS = 30_000;

/**
 * A countdown kept with the game in progress, left at `leftAt` (a reload, a crash, Keep & leave), as it comes back now:
 * with the time it had left then. Running, it comes back paused when the game comes back `covered` (viewers saw a cover
 * meanwhile) or after a long gap (the host starts it again: T), and with no time left, as run out (no TIME'S UP again).
 * Paused or run out, as it was.
 */
export function timerBack(t: TimerState, leftAt: number, covered: boolean, now = Date.now()): TimerState {
  if (t.expired || t.startedAt === null) return { ...t };
  const back = timerResumed(t, leftAt, now);
  if (timerRemaining(back, now) <= 0) return { ...back, elapsed: back.total, startedAt: null, expired: true, expiredAt: leftAt };
  return covered || now - leftAt > TIMER_BACK_MS ? { ...back, startedAt: null } : back;
}

/**
 * Give the countdown `seconds` more (negative: take them away, down to none left) without restarting it. Time added
 * after it ran out starts it again.
 */
export function addTime(live: Live, seconds: number): void {
  const t = live.timer;
  if (!t) return;
  if (t.expired) {
    if (seconds <= 0) return;
    Object.assign(t, { total: t.elapsed + seconds, startedAt: Date.now(), expired: false });
    delete t.expiredAt;
    return;
  }
  t.total += Math.max(seconds, -timerRemaining(t));
}

/**
 * What screen readers hear after the host changes the countdown (T, Shift+T, the status line's ⏱️ buttons, Enter in its
 * seconds box): the running seconds are quiet, so this says them once. `more` / `less`: 10 s added or taken off.
 */
export function clockWords(t: TimerState, how: 'start' | 'more' | 'less', now = Date.now()): string {
  const left = Math.ceil(timerRemaining(t, now));
  if (how === 'more') return `+10 s: ${left} s left`;
  if (how === 'less') return `−10 s: ${left} s left`;
  return t.startedAt === null ? `Countdown paused at ${left} s` : `Countdown: ${left} s`;
}

/** Play a short sound cue (see Live.blip). */
export function blip(live: Live, key: CueKey): void {
  live.blip = { key, nonce: newId(), at: Date.now() };
}

export function playSound(live: Live, media: string | undefined, cut = false, volume = 1, fallback?: string, role?: SoundRole): void {
  live.sound = media
    ? {
        media,
        nonce: newId(),
        at: Date.now(),
        ...(cut ? { cut } : {}),
        ...(volume < 1 ? { volume } : {}),
        ...(fallback && fallback !== media ? { fallback } : {}),
        ...(role ? { role } : {}),
      }
    : null;
}

/** A game cue's file this long or longer (seconds) gets a row in Playing now (the intro's and think music always do). */
export const LONG_SOUND_S = 8;

/**
 * A cue playing a file of the game's (never a built-in sound) gets a row in Playing now: the round intro's and the
 * Final's think music from the start, any other once its length is known to be LONG_SOUND_S or more, or unknown or
 * endless (a stream: `Infinity`, or `NaN` once its metadata is in).
 */
export function isLong(cue: Pick<SoundCue, 'role'>, duration: number): boolean {
  if (cue.role === 'intro' || cue.role === 'think') return true;
  return !Number.isFinite(duration) || duration >= LONG_SOUND_S;
}

/** At most this many cues play at once (the oldest stops for a new one). */
export const MAX_CUES = 3;

/**
 * The cues playing in a window after `cue` arrives (`playing`: the ones still going, oldest first). A cue never cuts
 * off the one before it unless it says so (`cut`), or more than MAX_CUES would play. null (the host stopped the
 * sound) stops them all.
 */
export function cuesAfter(playing: SoundCue[], cue: SoundCue | null): SoundCue[] {
  if (!cue) return [];
  if (playing.some((c) => c.nonce === cue.nonce)) return playing;
  return [...(cue.cut ? [] : playing), cue].slice(-MAX_CUES);
}

/** Which code the cover shows (Live.coverCode), an older app's `true` read as 'new'. */
export const codeOnCover = (l: Pick<Live, 'coverCode'>): 'new' | 'join' | null => (l.coverCode === 'join' ? 'join' : l.coverCode ? 'new' : null);
