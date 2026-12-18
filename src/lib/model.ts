// Core data model. See docs/SPEC.md §4.
// Authored content (Game) is kept separate from runtime state (Session).

import { isWebUrl } from './links';
import { nextFreeColor } from './colors';
import { dedupeMediaNames } from './medianame';
import { isThemeColor, isThemeFont, PRESETS, presetTheme, sanitizeClueLook, type Theme } from './theme';
import { OPTIONAL_THEME_COLORS, THEME_COLORS } from './themefile';
import { CHOICE_MAX, CHOICES_MAX, type AutoSent } from './buzzproto';
import type { BuzzState } from './buzz';
import { savedBoardLists } from './boardlists';

export type Id = string;

export function newId(): Id {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

// ---------- Media ----------

export type MediaKind = 'image' | 'video' | 'audio' | 'font';

/**
 * A file used by the game. Normally stored with it (the blob lives in the media store / .brainrot pack, keyed
 * by id). A link the game couldn't save a copy of plays straight from the internet instead (`url`).
 */
export interface MediaRef {
  id: Id;
  name: string;
  mime: string;
  /** Bytes (0 for a link: it isn't stored). */
  size: number;
  kind: MediaKind;
  /** Plays live from this http(s) link during the show (needs internet); no file is stored. */
  url?: string;
  /** The link it was added from, as pasted (for credit, and to save a copy later). */
  source?: string;
  /** When that link stops working (ms since 1970), if the site says (Discord). */
  expiresAt?: number;
  /** Renamed in 📁 Media: the file's own name (Find missing files finds it by that too; Replace… keeps the new name). */
  file?: string;
  /**
   * Added for 🗜: this file is a smaller copy of `of`, made for phones only (never shown on stream, never sent to viewers'
   * windows, not listed in 🖼️ Media). from/to: the stretch of the original it holds (seconds; to null: to the end), for a
   * copy of the part the cards play. One at most per file.
   */
  phoneCopy?: { of: Id; from?: number; to?: number | null; width?: number; height?: number };
}

// ---------- Slides ----------

/** Logical slide size; slides are scaled to fit whatever window shows them. */
export const SLIDE_W = 1920;
export const SLIDE_H = 1080;

export interface ElementBase {
  id: Id;
  x: number;
  y: number;
  w: number;
  h: number;
  rotation: number;
  opacity: number;
  zIndex: number;
  locked?: boolean;
  /** Plays when the slide appears. */
  entrance?: Entrance;
  /** What the host calls it ("Old Man", "Locked door"): shown in the Layers list and on its action card. */
  name?: string;
  /** RPG screens: what the object is (doorway, item, NPC…) and what it can do. Absent = scenery. */
  role?: ObjectRole;
  /** Hidden from the audience until the host reveals it (the host sees it faded). */
  secret?: boolean;
  /**
   * Covered until the host uncovers it in play (a click on it, or its menu): viewers see a numbered card, a heavy blur, or
   * nothing in its place, the host's copy (two windows) sees it faded. What's uncovered is the session's (Session.reveals).
   */
  cover?: Cover;
  /**
   * A 💠 Prize: what it hands a player in play (a tile's question slides only: elsewhere it is kept and does nothing):
   * which token, and how many (left out: 1; a one-of-a-kind token: always 1). The host presses its button in the panel's
   * Give group, once viewers can see it (prizes.ts).
   */
  gives?: Gives;
  /** Never shown on stream. */
  hostNotes?: string;
}

/** What a 💠 Prize gives (ElementBase.gives): a player's token, and how many of it (left out: 1). */
export interface Gives {
  token: Id;
  qty?: number;
}

/**
 * A thing in Session.reveals (hidden.ts): a slide or stage item by its id, an RPG object by its world and id, a board
 * space by its round and id, an RPG map screen (its place on the viewers' map) by its world and id, a board game's How
 * to win by its round (`win:<round>/rule`: one per round, its fixed `/rule` so the record's Undo slices cut it as the rest),
 * a tile's hidden value by its round and the tile.
 */
export type RevealKey = `item:${Id}` | `object:${Id}/${Id}` | `space:${Id}/${Id}` | `screen:${Id}/${Id}` | `win:${Id}/rule` | `value:${Id}/${Id}`;
/** What the host showed (true) or hid (false) this show, by RevealKey. */
export type Reveals = Partial<Record<RevealKey, boolean>>;

/** How a covered item looks to viewers until it's uncovered: a card (its number or label), blurred, or not there at all. */
export type CoverLook = 'card' | 'blur' | 'hidden';
export const COVER_LOOKS: readonly CoverLook[] = ['card', 'blur', 'hidden'];

export interface Cover {
  look: CoverLook;
  /** The card's words (left out: its number among the slide's covered items, 1, 2, 3…). At most COVER_LABEL_MAX. */
  label?: string;
  /** The card's color (left out: the theme's tile color). */
  color?: string;
  /** 🏅 Ranked when uncovered: uncovering it opens 🏅 Rank, for the host to place the players on it. */
  ranked?: true;
}

/** Longest cover card label. */
export const COVER_LABEL_MAX = 40;

export type EntranceType = 'fade' | 'pop' | 'slide-left' | 'slide-right' | 'slide-up' | 'slide-down' | 'typewriter' | 'shake' | 'spin';

export interface Entrance {
  type: EntranceType;
  /** Seconds after the slide appears. */
  delay: number;
  /** Seconds. */
  duration: number;
}

export interface TextEl extends ElementBase {
  kind: 'text';
  text: string;
  font: string;
  size: number;
  weight: number;
  italic: boolean;
  underline: boolean;
  uppercase: boolean;
  color: string;
  align: 'left' | 'center' | 'right';
  vAlign: 'top' | 'middle' | 'bottom';
  lineHeight: number;
  letterSpacing: number;
  stroke?: { color: string; width: number };
  shadow?: { color: string; x: number; y: number; blur: number };
  glow?: { color: string; blur: number };
  background?: { color: string; padding: number; radius: number };
  /** Shrink the font until the text fits the box. */
  autoFit: boolean;
}

export type Fit = 'contain' | 'cover' | 'fill';

export interface ImageEl extends ElementBase {
  kind: 'image';
  media: Id;
  fit: Fit;
  /** Result of the image editor (M6); shown instead of `media` when set. */
  editedMedia?: Id;
  edits?: ImageEdits;
  /** The box's size before the image editor first changed its shape: Use original goes back to it. */
  uneditedSize?: { w: number; h: number };
  radius?: number;
}

/** Playback options shared by video, audio and online embeds. */
export interface Playback {
  autoplay: boolean;
  loop: boolean;
  muted: boolean;
  /** Seconds. */
  startAt?: number;
  endAt?: number;
  /** 0..1 */
  volume: number;
}

export interface VideoEl extends ElementBase, Playback {
  kind: 'video';
  media: Id;
  fit: Fit;
}

export interface AudioEl extends ElementBase, Playback {
  kind: 'audio';
  media: Id;
  /** Show a speaker icon on the slide (otherwise the audio is invisible). */
  visible: boolean;
}

export type ShapeType = 'rect' | 'ellipse' | 'line' | 'arrow' | 'path';

export interface ShapeEl extends ElementBase {
  kind: 'shape';
  shape: ShapeType;
  fill: string;
  stroke: string;
  strokeWidth: number;
  radius: number;
  /** 'path': the drawn line, as points inside the box (0–1 of its width and height). */
  points?: [number, number][];
  /** 'path': join the last point back to the first (a filled shape). */
  closed?: boolean;
  /** A hotspot: never drawn for the audience (the host sees its outline). Turns part of a picture into a doorway, shop… */
  hotspot?: boolean;
}

/**
 * 'youtube', 'drive' (Google Drive's own player) and 'streamable' play in the site's player; the
 * remote* kinds are older games' direct links (new links become ordinary image/video/audio items).
 */
export type EmbedKind = 'youtube' | 'drive' | 'streamable' | 'remoteVideo' | 'remoteAudio' | 'remoteImage';

/** Online media played in its site's own player: needs internet during the game. */
export interface EmbedEl extends ElementBase, Playback {
  kind: 'embed';
  /** The link as pasted; the player's address is worked out from it when the slide shows. */
  url: string;
  embedKind: EmbedKind;
  /** 'remoteImage': how the picture fills its box, and its rounded corners (as a picture's). */
  fit?: Fit;
  radius?: number;
  /**
   * 'youtube': Sound only. The player still loads and plays (the host's controls work as ever), but viewers never see
   * the video, its picture or YouTube's "Open on YouTube" card. Missing (older games): off.
   */
  soundOnly?: boolean;
  /** With soundOnly, what viewers see in its place: nothing, a 🔊 speaker, or the speaker with a time bar. Missing: 'speaker'. */
  soundShows?: SoundShows;
}

/** What a Sound only YouTube item shows viewers (see EmbedEl.soundOnly). */
export type SoundShows = 'nothing' | 'speaker' | 'time';

export type SlideElement = TextEl | ImageEl | VideoEl | AudioEl | ShapeEl | EmbedEl;
export type ElementKind = SlideElement['kind'];

/** Non-destructive image edits (spec §5.4). Positions/sizes are fractions of the output image. */
export interface ImageEdits {
  /**
   * 2: captions, stickers and brush strokes are placed on the source picture (fractions of it, sizes as fractions of its
   * width, angles before its turn), so they stay put through a crop, a turn or a flip. Missing (edits saved before):
   * they're fractions of the finished image (see migrateEdits).
   */
  v?: 2;
  /** Fractions of the rotated image. */
  crop?: { x: number; y: number; w: number; h: number };
  rotate: number;
  flipH: boolean;
  flipV: boolean;
  /** Percent (100 = unchanged). */
  brightness: number;
  contrast: number;
  saturation: number;
  /** Degrees. */
  hue: number;
  /** Pixels at output size. */
  blur: number;
  /** Percent. */
  grayscale: number;
  sepia: number;
  invert: number;
  /** Output size multiplier (1 = original resolution). */
  scale: number;
  texts: ImageText[];
  stickers: ImageSticker[];
  strokes: ImageStroke[];
}

export interface ImageText {
  id: Id;
  text: string;
  x: number;
  y: number;
  /** Font size as a fraction of image width. */
  size: number;
  color: string;
  stroke: string;
  /** Outline width as a fraction of the font size. */
  strokeWidth: number;
  font: string;
  rotation: number;
}

export interface ImageSticker {
  id: Id;
  emoji: string;
  x: number;
  y: number;
  size: number;
  rotation: number;
}

export interface ImageStroke {
  color: string;
  /** Fraction of image width. */
  size: number;
  erase: boolean;
  /** Flat list x0, y0, x1, y1… as fractions. */
  points: number[];
}

export interface Slide {
  background: { color?: string; gradient?: string; image?: Id; fit?: 'cover' | 'contain' };
  elements: SlideElement[];
}

// ---------- Game ----------

export interface PlayerTemplate {
  id: Id;
  name: string;
  /** Hex color, unique among players. */
  color: string;
  /** Picture for RPG avatars and player sheets (otherwise a colored token with initials). */
  avatar?: Id;
  /** Starting stat values that differ from the fields' defaults ("all mammals start with 4 gold"). */
  stats?: Record<Id, StatValue>;
}

export interface GameSettings {
  allowNegativeScores: boolean;
  /** Show the one-click ✔ +value / ✘ −value buttons on each player in the host panel. */
  deductOnWrong: boolean;
  defaultTimerSeconds: number | null;
  finalTimerSeconds: number;
  currencySymbol: string;
  rollOffDie: number;
  /**
   * Who picks the next tile once a clue closes, in every board round without its own (picker.ts): left out, whoever
   * scores picks next (TV-style). 'seat' and 'alternate' are for boards: other rounds go by whoever scores. (Older games
   * said it with `pickerFollowsAward`: false became 'stay', true left out.)
   */
  picker?: PickerPolicy;
  maxPlayers: number;
  /** Start a question's countdown when it shows (a clue, the tiebreaker, a question pop-up; if it has a timer). */
  timerAutoStart: boolean;
  roundIntro: { titleCard: boolean; tileFill: boolean; categoryReveal: 'click' | 'auto' | 'off' };
  /**
   * What viewers see around the game (set on the pre-game screen): the cards' words and the captions. hideJoinCode:
   * the phone buzzers' join code isn't shown in a corner of the stream during the game (it is by default).
   * questionOnAnswer: the answer slide shows the question above it (on in a new game; a game saved before it, or with it
   * off, has none: migrateGame keeps only a true one).
   */
  stream?: { soonText?: string; coverText?: string; clueCaption?: boolean; placeCaption?: boolean; hideJoinCode?: boolean; questionOnAnswer?: boolean };
  /**
   * Buzzer mode (phone buzzers): during a clue players buzz in from their phones (a buzzer room, see remote.svelte.ts);
   * the fastest answers and a wrong answer locks them out of the clue. Set on the pre-game screen.
   */
  buzzer?: boolean;
  /** Buzzer mode: the buzzers open when the clue opens ('open', the default), or when the host opens them (U) after reading it. */
  buzzArm?: 'open' | 'host';
  /** Phone buzzers: someone not in the game can ask to join from their phone (the host adds them). */
  phoneJoin?: boolean;
  /** Phone buzzers: players can't pick their own colour on their phone (left out: they can; never with teams). */
  phoneColorsOff?: boolean;
  /**
   * Phone buzzers: a pass is final (the player can't take it back; the host still can). On in a new game; a game saved
   * before it, or with it off, has none (migrateGame keeps only a true one): its players take a pass back.
   */
  passFinal?: true;
  /**
   * Phone buzzers: teams. Each player is a team; people join one from their phone with their own name, and any of them
   * buzzes for it (the team's first buzz counts; a wrong answer locks out the whole team).
   */
  buzzTeams?: boolean;
  /** Phone buzzers: seconds a phone that buzzes before the buzzers open has to wait once they do (default 1; 0: none). */
  earlyBuzzLock?: number;
  /**
   * Wagers (Daily Doubles and the Final) go up to the player's score, or up to this much when their score is less (0
   * or negative too). Left out: WAGER_FLOOR. The host can tick Ignore the limit for the wagers being entered.
   */
  wagerFloor?: number;
  /**
   * 🤝 Partner clues: a miss lets everyone else steal it (each clue can say otherwise: PartnerRules.steal). Left out: no
   * steals.
   */
  partnerSteal?: boolean;
  /**
   * A Daily Double's wager goes on stage when its question opens (as Show wager does). Left out: it stays hidden until
   * the host shows it.
   */
  ddShowWager?: boolean;
  /**
   * Misses cost nothing: a wrong answer (✘, a Daily Double's, a partner clue's share, the Final's) takes no points; the
   * player is still locked out of the clue. A round can say otherwise (RoundRules.missesFree). Left out: misses cost the
   * value, as usual.
   */
  missesFree?: true;
  /**
   * The Final by the classic rules: players at 0 or below sit it out, in every Final whose own rules don't say otherwise
   * (RoundRules.nonPositive). Left out: they play it.
   */
  finalClassic?: true;
  /**
   * What the score plates show besides the score: nothing ("Nothing but the score"), else each token ticked "On the
   * plates" (left out). (Older games could say 'items', items held only: migrateGame turns that into the tokens' own ticks.)
   */
  plates?: 'none';
  /** The placement table rounds use when they don't have their own (left out: N down to 1; see rank.ts). */
  placement?: Placement;
}

/** Points for 1st, 2nd, 3rd… place (🏅 Rank): whole points, at most MAX_PLAYERS of them. */
export type Placement = number[];

/** Who picks the next tile once a clue closes (picker.ts): the round's, else the game's, else 'award'. */
export type PickerPolicy = 'award' | 'stay' | 'seat' | 'alternate';
export const PICKER_POLICIES: readonly PickerPolicy[] = ['award', 'stay', 'seat', 'alternate'];

/**
 * A round's own rules, each left out to follow the game's (⚖ Game rules). Which rounds have which (ROUND_RULES): a
 * Final has only missesFree and nonPositive, a slides round has no missesFree, and only a board has `picker` (BoardRound).
 */
export interface RoundRules {
  /** Misses cost nothing in this round (true), or cost the value as usual (false), whatever the game says. */
  missesFree?: boolean;
  /**
   * A Final: players with a score of 0 or less can play it ('play') or sit it out ('sit'), whatever ⚖ Game rules'
   * Classic Final says. Left out: as it says (they play, or with it on, sit out). Older games said it with the Final's
   * `allowNonPositive`: false became 'sit', true left out.
   */
  nonPositive?: 'play' | 'sit';
  /** This round's placement table. */
  placement?: Placement;
  /** The counter (a stat field's id) that is the big number on the plates in this round, instead of the score. */
  headline?: Id;
  /**
   * What this round's plates carry besides the big number: nothing but the score ('none': no token, and no 👁 Show), or
   * these tokens and stats, in the game's order (ids of fields everyone sees, players' and the game's or opponents'; an
   * empty list is "none picked": a token the host shows with 👁 still comes). Left out: each one's On the plates tick,
   * and the game's "Nothing but the score" (GameSettings.plates).
   */
  plates?: 'none' | Id[];
}

/**
 * Sounds played on the audience side at key moments (spec §9). Each one is an audio file's id, or left out for the
 * app's built-in sound (see sounds.ts; the think music has none). One switched off is in Game.soundsOff ('' here in
 * older games).
 */
export interface GameAudio {
  roundIntro?: Id;
  tileOpen?: Id;
  dailyDouble?: Id;
  /** With a 🤝 partner clue's PARTNER UP! splash (left out: the tile-open sound plays). */
  partner?: Id;
  /** Buzzer mode: the first player in. */
  buzz?: Id;
  right?: Id;
  wrong?: Id;
  reveal?: Id;
  timesUp?: Id;
  dice?: Id;
  /** Each slice passing the pointer while a wheel spins. */
  wheelTick?: Id;
  wheelLand?: Id;
  /** A board-game token moving. */
  move?: Id;
  /** RPG: the party walking to the next screen. */
  step?: Id;
  /** RPG: no way that way. */
  blocked?: Id;
  /** RPG: through a doorway (or a way that leads somewhere else). */
  doorway?: Id;
  /** A player picks something up (RPG), or is handed a 💠 Prize. */
  pickUp?: Id;
  /** Buying or selling in a shop. */
  coin?: Id;
  /** A button taking a stat (HP…) down. */
  hurt?: Id;
  finalThink?: Id;
  winner?: Id;
}

/** A clue's question slide after the first: its id keeps it apart from the others in the undo history. */
export interface ExtraSlide extends Slide {
  id: Id;
}

export type ClueType = 'standard' | 'dailyDouble' | 'wheel' | 'dice' | 'partner';
export const CLUE_TYPES: readonly ClueType[] = ['standard', 'dailyDouble', 'wheel', 'dice', 'partner'];

// ---------- Partner clues (docs/PARTNER-CLUES-SPEC.md) ----------
// A 🤝 partner clue is played by the player who picked it and a partner (picked by a wheel): nobody buzzes. One of them
// knows and gives clues (the giver: the Describer, Drawer, Helper…), the other says the answer (the guesser). The host
// makes 🤫 cards for it: slides only the players the host hands them to see, never on stream.

/** The ready-made partner games (partner-clues spec §2.2): each sets the part words, the points and the starting cards. */
export type PartnerGame = 'describe' | 'draw' | 'act' | 'help' | 'split' | 'custom';

/** How many play each part of a partner clue: one each (as ever), partners picked, the picker against everyone, teams. */
export type PartnerSides = 'one' | 'pick' | 'everyone' | 'teams';
export const PARTNER_SIDES: readonly PartnerSides[] = ['one', 'pick', 'everyone', 'teams'];
/** Most partners 'pick' chooses. */
export const SIDE_COUNT_MAX = 12;

/** The two parts of a partner clue: the one who knows and gives clues, and the one who says the answer. */
export type PartnerRole = 'giver' | 'guesser';

/** Which Points choice made a partner clue's numbers: the game's own, no penalty, the guesser loses it all, or typed. */
export type PartnerPoints = 'game' | 'none' | 'all' | 'custom';

/** A partner clue's rules. Kept when the type changes (like wheelId), so changing back restores them. */
export interface PartnerRules {
  game: PartnerGame;
  /** Who plays the giver's part: the partner (default) or the picker. ⇄ Swap changes it while playing. */
  giver: 'partner' | 'picker';
  /** The picker is on the partner wheel too (default: switched off on it). */
  includePicker?: boolean;
  /** % of the tile's value each part gets: when it's got, and when it's missed (negative: loses that much). */
  got: Record<PartnerRole, number>;
  missed: Record<PartnerRole, number>;
  /** A miss never costs the partner, whichever part they play: their points are at least 0 (left out: on). */
  partnerSafe?: boolean;
  /** Which Points choice made the numbers (left out: worked out from them, see pointsChoice). */
  points?: PartnerPoints;
  /** Part words when not the game's ("Describer" / "Guesser"): at most PART_WORD_MAX characters each. */
  words?: Partial<Record<PartnerRole, string>>;
  /** The guesser types their guess on their phone (✍, from the question on), else says it out loud. Needs phone buzzers. */
  typeGuess?: boolean;
  /**
   * How many play each part (left out: 'one', a partner, as ever). 'pick': partners the wheel (or the host) chooses, up
   * to `sideCount`; 'everyone': the picker against every other player; 'teams': the host makes two sides as it opens
   * (the picker's and the other). Either side can be the giver (`giver`, ⇄ Swap).
   */
  sides?: PartnerSides;
  /** 'pick': how many partners (2 or more; left out: 2). */
  sideCount?: number;
  /** A side of several: each of them gets the side's share ('each', left out), or they split it ('split'). */
  sideScore?: 'each' | 'split';
  /**
   * 'everyone' or 'pick' only: the others play each for themselves (left out: as one side). The picker keeps their part (giver,
   * ⇄ Swap) and the host marks which of the others got it: they alone get the others' share in full (never split) and
   * the board; the rest of them get 0. ✘ Missed gives each of the others their missed share.
   */
  rivals?: true;
  /**
   * The guessers buzz in on their phones (partner-clues spec §25.9): once the countdown starts, the buzzers open for
   * the guessers only; whoever buzzes answers. Left out: nobody buzzes, the host marks it.
   */
  buzz?: true;
  /**
   * A race: nobody describes. Both sides guess and everyone on them may buzz (as `buzz`); the side of whoever gets it
   * wins. Needs sides (not 'one'). `got.guesser` is the winning side's share, `got.giver` the other side's,
   * `missed.guesser` what everyone who never guessed gets when nobody gets it. Never with `rivals`.
   */
  race?: true;
  /**
   * With `buzz` or `race`: what one wrong guess costs whoever guessed, in % of the tile's value (0 to MAX_SHARE; a
   * cost, so never negative). Left out: what a miss costs them (their part's "missed" share, 0 when it's above 0).
   */
  wrong?: number;
  /**
   * With `buzz` or `race`: the guessers lose together. A wrong guess costs every guesser with whoever guessed (a race:
   * everyone on their side) what it cost whoever guessed, and the clue goes on until every guesser has guessed or passed.
   */
  together?: true;
  /** With `buzz` or `race`, a guessing side of several that gets it: only whoever answered scores (the rest of it 0). */
  answererOnly?: true;
  /**
   * Steal on a miss (partner-clues spec §8.3): ✘ Missed lets everyone else answer, the two locked out (the buzzers open
   * for the rest, or the host picks who steals), for the tile's value. Left out: as ⚖ Game rules says
   * (GameSettings.partnerSteal); false: never on this clue.
   */
  steal?: boolean;
}

/**
 * Who a 🤫 card starts with when the host hands the cards out: a part, both, every player but the two, or nobody. On any
 * other tile (partner-clues spec §11, §12.2): 'picker' (whoever picked it; a Daily Double's player), 'others' (everyone
 * but them) or 'nobody'. On a Final (FinalRound.cards): 'playing' (everyone playing it: its wager screen's ticks) or
 * 'nobody'. On a question pop-up: 'picker' (whoever set it off), 'playing' (everyone) or 'nobody'; on the tiebreaker,
 * 'playing' (the tied players) or 'nobody'.
 */
export type CardGoesTo = PartnerRole | 'both' | 'others' | 'nobody' | 'picker' | 'playing';

/**
 * A 🤫 card: a slide the host made for a tile (a partner clue's, or any tile's: 🤫 Just you, 💡 Insider tip) or a Final.
 * Only the players the host sends it to see it.
 */
export interface ClueCard extends ExtraSlide {
  /** Who it starts with when the host hands the cards out ('others': every player but the two). The host can change it then. */
  to: CardGoesTo;
  /** The line above it on a phone ({giver} and {guesser}: their names); left out, one from its game ("Describe it to Ann…"). */
  hint?: string;
  /**
   * The host's name for it, to tell a tile's or a Final's cards apart (clueCardName): its tab, the host panel, 🤫 Send a
   * card…, the checklist, 🔍 Find and Undo show it. Left out: "Card 2", its place. Phones never get it, nor 📋 Copy words;
   * in one window viewers can read it in the host panel (never what's on it). Never a sent card's label, nor part of
   * cardHash (renaming one that's out keeps it on the phones). At most CARD_NAME_MAX characters, never blank.
   */
  name?: string;
}

/** Most cards a clue or a Final has (＋ 🤫 Card adds no more; a hand-edited game with more keeps them, with a warning). */
export const MAX_CARDS = 6;
/** A part's share of the tile's value is from −MAX_SHARE% to MAX_SHARE%. */
export const MAX_SHARE = 1000;
/** Longest part word ("Describer"). */
export const PART_WORD_MAX = 24;

export interface PartnerGameInfo {
  label: string;
  icon: string;
  /** The parts' words ("Describer", "Guesser"). */
  giver: string;
  guesser: string;
  /** What each part does, as "Bob describes → Ann guesses" says it. */
  verb: string;
  guessVerb: string;
  /** What the giver does with a card ("the describer has nothing to describe"). */
  task: string;
  /** The game's points: when it's got, and when it's missed. */
  got: Record<PartnerRole, number>;
  missed: Record<PartnerRole, number>;
  /** The cards a clue starts with (empty: the host fills them in), by who they go to. */
  cards: CardGoesTo[];
}

/**
 * The ready-made games (partner-clues spec §2.2). (🗣️ and ✏️ have U+FE0F after them, so they show in colour, not as a
 * grey outline where the system's first font has them as text; ⚙ stays a sign.) In every one the partner gives and the picker guesses, and a miss never
 * costs the partner.
 */
export const PARTNER_GAMES: Record<PartnerGame, PartnerGameInfo> = {
  describe: {
    label: 'Describe it',
    icon: '🗣️',
    giver: 'Describer',
    guesser: 'Guesser',
    verb: 'describes',
    guessVerb: 'guesses',
    task: 'describe',
    got: { giver: 100, guesser: 50 },
    missed: { giver: 0, guesser: -50 },
    cards: ['giver'],
  },
  draw: {
    label: 'Draw it',
    icon: '✏️',
    giver: 'Drawer',
    guesser: 'Guesser',
    verb: 'draws',
    guessVerb: 'guesses',
    task: 'draw',
    got: { giver: 100, guesser: 50 },
    missed: { giver: 0, guesser: -50 },
    cards: ['giver'],
  },
  act: {
    label: 'Act it out',
    icon: '🎭',
    giver: 'Actor',
    guesser: 'Guesser',
    verb: 'acts it out',
    guessVerb: 'guesses',
    task: 'act out',
    got: { giver: 100, guesser: 50 },
    missed: { giver: 0, guesser: -50 },
    cards: ['giver'],
  },
  help: {
    label: 'Help a friend',
    icon: '🙋',
    giver: 'Helper',
    guesser: 'Answerer',
    verb: 'helps',
    guessVerb: 'answers',
    task: 'give as a hint',
    got: { giver: 50, guesser: 100 },
    missed: { giver: 0, guesser: -50 },
    cards: ['giver'],
  },
  split: {
    label: 'Split clue',
    icon: '🧩',
    giver: 'Half A',
    guesser: 'Half B',
    verb: 'has half A',
    guessVerb: 'has half B',
    task: 'share',
    got: { giver: 100, guesser: 100 },
    missed: { giver: 0, guesser: -50 },
    cards: ['giver', 'guesser'],
  },
  custom: {
    label: 'Custom',
    icon: '⚙',
    giver: 'Giver',
    guesser: 'Guesser',
    verb: 'gives the clues',
    guessVerb: 'answers',
    task: 'give',
    got: { giver: 100, guesser: 50 },
    missed: { giver: 0, guesser: -50 },
    cards: [],
  },
};

/** A game's own rules, as a fresh copy: the partner gives, its points, and the partner never loses points. */
export function gameRules(game: PartnerGame): PartnerRules {
  const g = PARTNER_GAMES[game];
  return { game, giver: 'partner', got: { ...g.got }, missed: { ...g.missed }, partnerSafe: true, points: game === 'custom' ? 'custom' : 'game' };
}

/**
 * A clue's or a Final's 🤫 cards, in order (Card 1, Card 2…, or their names): kept on a clue whose type changed away, for
 * when it changes back.
 */
export function cardSlides(clue: Pick<Clue, 'cards'>): ClueCard[] {
  return clue.cards ?? [];
}

/**
 * What every Question has, wherever it's asked (a tile, the tiebreaker, an "❓ Ask a question" pop-up): its slides after
 * the first, 📝 notes, a ⏱️ countdown, ✍ Everyone answers with its choices, 🤫 cards and a 🎁 reward. A place takes the
 * parts it has (a tile all of them; the tiebreaker no 🎁), with the same names everywhere, so a tile saved before it is
 * unchanged.
 */
export interface QuestionParts {
  /**
   * More question slides, shown after the question slide in this order (a lead-in, then more information…): the host
   * steps through them before revealing the answer. Absent (older games, and most questions): the one question slide.
   */
  extraSlides?: ExtraSlide[];
  hostNotes?: string;
  /** ⏱️ Countdown (s): 0 none, null or left out the game's default. */
  timerSeconds?: number | null;
  /**
   * ✍ Everyone answers (with phone buzzers): no buzzing; each player (on the tiebreaker, each tied player) types an
   * answer on their phone, only the host sees them, and judges each. (A tile's: read it with takesTyped, as it's kept
   * where it has no effect.)
   */
  everyone?: boolean;
  /**
   * ✍ multiple choice: 2 to CHOICES_MAX choices players pick from on their phone (kept when ✍ is off or the type
   * changes, unused then, like partner rules).
   */
  choices?: Choice[];
  /** 🤫 cards, in order (Card 1, Card 2…, or their names): at most MAX_CARDS. Never the answer slide itself. */
  cards?: ClueCard[];
  /**
   * 🎁 What a right answer also gives (question rewards): counters (`stat`, op add) and items (`item`, op give) for each
   * player judged right, with its points or instead of them (Value 0). On a tile, left out: as the category's, else the
   * row's (clueOnRight). `[]` or null: none, ignoring the row's.
   */
  onRight?: Action[] | null;
}

/**
 * The tiebreaker clue: like a board clue's slides (more question slides after the first, then the answer), with a
 * question's ⏱️, ✍ and choices. No 🎁: it gives no points.
 */
export interface Tiebreaker extends Pick<QuestionParts, 'extraSlides' | 'hostNotes' | 'timerSeconds' | 'everyone' | 'choices' | 'cards'> {
  questionSlide: Slide;
  answerSlide: Slide;
}

export interface Clue extends QuestionParts {
  id: Id;
  /** Overrides round.values[row]; null means inherit. */
  value: number | null;
  /**
   * 🙈 Hidden in play: viewers see the tile's own words (tileFace.text), or "?", in place of its value until the host
   * shows it (hidden.ts, kind 'value') or points on the tile count. Only `true` is kept. Play never reads it: it asks
   * hidden.ts' valueHidden, or one of the tile's names (session.ts).
   */
  hideValue?: true;
  type: ClueType;
  questionSlide: Slide;
  answerSlide: Slide;
  /** For wheel / dice clue types. */
  wheelId?: Id;
  diceId?: Id;
  /** Shown on the board tile instead of the value. */
  tileFace?: { text?: string; image?: Id };
  /** Blank tile, not playable. */
  empty?: boolean;
  /**
   * 💰 Everyone wagers: on a Standard tile, it plays as a Final does (private wagers, the question, reveals player by
   * player) and closes back to its board. Only `true` is kept. A field and not a sixth type, so an app from before it
   * keeps it (it would make a type it doesn't know 'standard' as it loads). Read it with isWagerTile.
   */
  wager?: true;
  /**
   * No Pass (everyone must play): with phone buzzers, players' phones offer no Pass on this clue. Off (left out) by
   * default and in older games: an ordinary buzz-in clue lets players pass. (Kept when the type changes, unused then.)
   */
  mustPlay?: true;
  /** A partner clue's rules (kept when the type changes away, like wheelId). */
  partner?: PartnerRules;
  /**
   * 📽️ Just slides: on a Standard tile, the tile is its slides alone (no Reveal step; ▦ Done ▶ board follows the last
   * slide). Its answer slide is kept, unused, for when the Type changes. Beside another type: a tile ticked No answer
   * before Just slides was a Type; it plays with no answer step too. Read the Type with isJustSlides, and whether the
   * tile plays with no answer step with playsNoAnswer.
   */
  noAnswer?: true;
}

/**
 * One of a ✍ clue's (or a typed Final's) multiple choices: lettered A, B, C… by place (in play, by place among those
 * with words: see choices.ts usableChoices). `right`: the one ✔ Judge all goes by (at most one); in the Final, the one
 * the reveals tell each pick against.
 */
export interface Choice {
  id: Id;
  text: string;
  right?: true;
}

// ---------- Wheels & dice (spec §4, §5.6) ----------

/** What a score card does (a wheel slice's or die face's Score action on a card): given only from its card's Confirm. */
export type ScoreAction =
  | { kind: 'addPoints'; amount: number }
  | { kind: 'addRollTimes'; multiplier: number }
  | { kind: 'multiplyScore'; factor: number }
  | { kind: 'setScore'; amount: number }
  | { kind: 'steal'; amount: number | 'all' }
  | { kind: 'swapScores' };

/** What a wheel slice or die face means. Most are free-form (punishments, dares, prompts…), not points. */
export interface Outcome {
  label: string;
  /** Longer text shown big on reveal. */
  details?: string;
  /** Image/GIF/video/audio shown or played on reveal. */
  media?: Id;
  /**
   * When it lands: run in this order in the host panel (buttons pressed, score cards confirmed; a ⏱️ countdown is a
   * button). A game saved before it had a score effect (`scoreAction`) and a countdown (`timerSeconds`) of their own:
   * migrateGame moves them in, first (outcomeToList).
   */
  actions?: Action[];
}

export interface WheelSegment extends Outcome {
  id: Id;
  color: string;
  /** Relative size and landing chance. */
  weight: number;
  /**
   * Landing here means spin again (the slice is never used up on a "land once" wheel). Unset: a slice named "Spin
   * again" or "Respin" is one; false: it isn't, whatever it's called.
   */
  respin?: boolean;
}

/** The built-in wheel of the current players (not saved in `game.wheels`); a wheel tile can use it by this id. */
export const PLAYER_WHEEL = 'players';

export interface WheelPreset {
  id: Id;
  name: string;
  segments: WheelSegment[];
  spinDurationMs: number;
  /** Each slice can only land once per game (the host can restore them). */
  removeAfterLanding: boolean;
}

// ---------- 🎭 Deals (partner-clues spec §11, §12.2) ----------

/** A part's name at most (characters): it's the top line of the card on a phone, "You're the Spy". */
export const DEAL_PART_MAX = 24;
/** Parts in one deal at most. */
export const DEAL_PARTS_MAX = 8;

/** One part in a 🎭 deal: what it's called, how many get it, and its 🤫 card. */
export interface DealPart {
  id: Id;
  /** "Spy", "Villager": the card's top line ("You're the Spy") and the reveal on stream. At most DEAL_PART_MAX. */
  name: string;
  /** How many get it: a number, or 'rest' (everyone not given another part). */
  count: number | 'rest';
  /** What its card shows (only the players who get this part see it). */
  card: Slide;
  /**
   * Its card shows a slice of the deal's wheel too: 'own' (each player with this part their own slice), 'shared' (the
   * one slice drawn for the whole deal, the same for every part that shares it: the place everyone but the spy knows).
   */
  draw?: 'own' | 'shared';
}

/**
 * 🎭 A deal saved with the game: parts with a card each, dealt at random (or as the host picks) to the players when the
 * host presses 🎭 Deal, and sent to their phones only when the host confirms it.
 */
export interface DealPreset {
  id: Id;
  name: string;
  parts: DealPart[];
  /** The saved wheel (game.wheels) its cards draw slices from. */
  wheel?: Id;
  /** Teams: dealt within each team, to the people on it (a captain for each team), instead of to the teams. */
  perTeam?: boolean;
}

// ---------- 🤫 Cards made before the show (the editor's 🤫 Cards tab) ----------

/** Longest name of a 🤫 card: one made ahead, a tile's or a Final's (characters). */
export const CARD_NAME_MAX = 60;

/**
 * 🤫 A card made before the show (the editor's 🤫 Cards tab): a slide only the players the host sends it to see, sent
 * from 🤫 Send a card… in play (by its id: changed in the editor since, it's off the phones until ↻ Send again). Its name
 * is the host's, to pick it by: phones never get it, but in one window viewers can read it in that dialog (never what's
 * on it). Never a sent card's label ("Card 3", made by the app).
 */
export interface SavedCard extends ExtraSlide {
  name: string;
  /** It starts as lasting until the host takes it back (left out: until the round ends). The host can change it then. */
  until?: 'host';
}

/** A new card: an empty words box, ready to type in. */
export function newSavedCard(name: string): SavedCard {
  return { id: newId(), name, ...textSlide('') };
}

/** Its name as the list, 🤫 Send a card… and the checklist say it ("Untitled card 2" for one left blank). */
export const savedCardName = (c: Pick<SavedCard, 'name'>, i: number): string => c.name.trim() || `Untitled card ${i + 1}`;

/** A tile's or a Final's 🤫 card as tabs, rows and lists name it: the host's name for it, or "Card 2" (its place). */
export const clueCardName = (c: Pick<ClueCard, 'name'>, i: number): string => c.name?.trim() || `Card ${i + 1}`;

/**
 * The same in a sentence: card “Clue tip”, or card 2 when it has no name (`cap`: "Card …", to start one). Never the
 * bare name: "Bob" mustn't read as a player, nor a name as a sent card's "Card 3".
 */
export function clueCardWords(c: Pick<ClueCard, 'name'>, i: number, cap = false): string {
  const n = c.name?.trim();
  return `${cap ? 'C' : 'c'}ard ${n ? `“${n}”` : i + 1}`;
}

export interface Die {
  id: Id;
  sides: number;
  count: number;
  /** One per side; otherwise faces are the numbers 1..sides. */
  customFaces?: Outcome[];
}

export interface DicePreset {
  id: Id;
  name: string;
  dice: Die[];
  showTotal: boolean;
  /** Map a total range to an outcome ("2–4: take a sip"). */
  totalOutcomes?: { id: Id; min: number; max: number; outcome: Outcome }[];
}

export interface Category {
  id: Id;
  /** Also used by the host (log, notes) when the header shows an image. */
  title: string;
  clues: Clue[];
  /** Image shown in the category header instead of (or under) the name. */
  image?: Id;
  imageFit?: 'contain' | 'cover';
  /** Show the name on top of the image. */
  showTitleOverImage?: boolean;
  /**
   * 🎁 What a right answer on its tiles also gives, over the row's (a tile's own wins: clueOnRight). Set from its header's
   * "＋ also gives" chip on the Round page (or its menu's 🎁 Also gives…); never `[]` (none: left out, the rows' go).
   */
  onRight?: Action[];
}

/** How a round plays. Each game is a list of rounds, and each round picks its mode. */
export type RoundMode = 'board' | 'final' | 'rpg' | 'boardgame' | 'slides';

/** A Jeopardy board: categories of clues with values. */
export interface BoardRound extends RoundRules {
  id: Id;
  name: string;
  mode: 'board';
  categories: Category[];
  /** Default value for each row (length = rows per category). */
  values: number[];
  dailyDoubleCount?: number;
  /**
   * 🤝 Partner clues wanted on this board (left out: none placed at random; any made by hand play): 🔀 Randomize, and
   * Start game for the ones missing, put them on tiles with a written question and answer, never on a Daily Double.
   */
  partnerCount?: number;
  /** The game a partner clue placed at random plays when its tile has no rules of its own (left out: Describe it). */
  partnerGame?: PartnerGame;
  /**
   * Where a new partner clue (placed at random, or made by hand on a tile with an answer) gets its first 🤫 card when
   * its tile has none of its own: a copy of the tile's answer ('answer', the default: the giver gets what to describe) or
   * an empty card to fill in ('empty').
   */
  partnerCardFrom?: 'answer' | 'empty';
  /** Free-placed images on this round's board screen (1920×1080 stage coordinates). */
  decor?: BoardDecor[];
  /** Who picks after a clue closes in this round (left out: as the game's `picker` says). */
  picker?: PickerPolicy;
  /**
   * 🎁 What a right answer on each row's tiles also gives (parallel to `values`, by position like them; a hole or null:
   * nothing). A tile's or category's own wins (clueOnRight).
   */
  rowOnRight?: (Action[] | undefined)[];
}

/**
 * An image placed on the board screen (logo, meme, sticker…). Reuses the slide image element so the
 * slide editor's drag/resize/rotate/opacity tools work on it.
 */
export interface BoardDecor extends ImageEl {
  /** Clicks go through to the tiles underneath (host window). */
  clickThrough?: boolean;
  /** Draw behind the tiles instead of on top of them. */
  behind?: boolean;
}

/** Final Jeopardy: one category, private wagers, one question, one-by-one reveal. Can go anywhere in the game. */
export interface FinalRound extends Pick<RoundRules, 'missesFree' | 'nonPositive'> {
  id: Id;
  /** Shown on screen and in the host UI, e.g. "Final Jeopardy!" or "Final Brainrot". */
  name: string;
  mode: 'final';
  category: string;
  questionSlide: Slide;
  /** More question slides, shown in order before the answer (left out: just the one). */
  extraSlides?: ExtraSlide[];
  answerSlide: Slide;
  /**
   * Its 🤫 cards (＋ 🤫 Card in its editor), in order (Card 1, Card 2…, or their names; at most MAX_CARDS): slides only the
   * players the host sends them to see, offered in the host panel from the wagers to the last reveal, lasting until the
   * Final ends. Each starts with everyone playing it ('playing') or nobody.
   */
  cards?: ClueCard[];
  timerSeconds: number;
  /**
   * Phone buzzers: players don't type their answer on their phone (✍); they answer out loud or on paper. Left out: they
   * type it (from the question until the answer shows).
   */
  phoneAnswersOff?: boolean;
  /** Its multiple choices, as a ✍ clue's (used while players type their answers on their phones). */
  choices?: Choice[];
  hostNotes?: string;
  /**
   * Was switched off in a Jeopardy Builder game, and kept (as a round that plays) because something was written in it:
   * the checklist says so, for the host to delete it if it shouldn't play.
   */
  wasOff?: boolean;
}

/**
 * Slides shown in order, with nothing to answer: an introduction, the rules, a break. The first slide is `questionSlide`
 * and the rest `extraSlides` (as a clue's question slides, so the same slide tools work on them).
 */
export interface SlidesRound extends Omit<RoundRules, 'missesFree'> {
  id: Id;
  name: string;
  mode: 'slides';
  questionSlide: Slide;
  extraSlides?: ExtraSlide[];
  hostNotes?: string;
}

export type Round = BoardRound | FinalRound | RpgRound | BoardGameRound | SlidesRound;

export const isBoard = (r: Round | undefined | null): r is BoardRound => r?.mode === 'board';
export const isFinal = (r: Round | undefined | null): r is FinalRound => r?.mode === 'final';
export const isRpg = (r: Round | undefined | null): r is RpgRound => r?.mode === 'rpg';
export const isSlides = (r: Round | undefined | null): r is SlidesRound => r?.mode === 'slides';
export const isBoardGame = (r: Round | undefined | null): r is BoardGameRound => r?.mode === 'boardgame';

/** Game format version (bumped when saved games need converting; see migrateGame). */
export const GAME_VERSION = 2;

export interface Game {
  id: Id;
  version: 1 | 2;
  title: string;
  settings: GameSettings;
  players: PlayerTemplate[];
  /** Played in order. Each round has a mode (Jeopardy board, Final Jeopardy…). */
  rounds: Round[];
  media: MediaRef[];
  audio: GameAudio;
  /** Sounds switched off (each keeps the file chosen for it, for when it's switched back on). */
  soundsOff?: Partial<Record<keyof GameAudio, boolean>>;
  /** How loud each sound plays, 0–1 (left out: full volume). */
  soundVolume?: Partial<Record<keyof GameAudio, number>>;
  wheels: WheelPreset[];
  dice: DicePreset[];
  /** 🎭 Deals: secret parts for everyone, dealt during play (partner-clues spec §11, §12.2). */
  deals?: DealPreset[];
  /** 🤫 Cards made before the show, in the order 🤫 Send a card… lists them (the editor's 🤫 Cards tab). */
  cards?: SavedCard[];
  theme: Theme;
  /**
   * 💠 Tokens and stats (HP, Gold, Potions, Vibes…): every number is a token (something someone has a count of), the
   * rest are stats. Used by RPG rounds and shown on the plates, the stats strip and the player sheet.
   */
  statFields?: StatField[];
  /**
   * Legacy: the item catalog of games saved before tokens. migrateGame makes each item a token, so a loaded game never
   * has it.
   */
  items?: ItemDef[];
  /**
   * 1: the game is saved with tokens (its items and currency ticks are converted). Left out in games saved before.
   * (Only a later version of the app would write a higher number.)
   */
  tokensVersion?: number;
  /**
   * 1: the game is saved with one plates model (a token's On the plates tick is where it shows in every round; no stat
   * is "on the stats strip"). Left out in games saved before: migrateGame converts them. (Only a later version of the
   * app would write a higher number.)
   */
  platesVersion?: number;
  shops?: Shop[];
  /** RPG worlds (maps of screens). Rounds in RPG mode play one of them. */
  worlds?: World[];
  /** Optional clue used to break a tie at the end. */
  tiebreaker?: Tiebreaker;
}

// ---------- Runtime session ----------

/**
 * The Final's steps. 'wagers' is the first: the category is on screen while the host picks who plays and takes the
 * wagers. (Sessions saved before had a 'category' step before the wagers: it reads as 'wagers', see finalStepFix.)
 */
export type FinalStep = 'wagers' | 'question' | 'answer' | 'reveal';

/** Where a Final wager came from: typed by the host, or sent from the player's phone buzzer (the host can still change it). */
/** Who gave a Final wager: the host, a phone, or the game ('auto': a 0 for a player with nothing to wager). */
export type WagerSource = 'host' | 'phone' | 'auto';

export interface FinalState {
  /**
   * The Final round this is for (absent in games saved before Final became a round), or the 💰 Everyone wagers tile (its
   * clue's id: rounds and clues have their ids from one set).
   */
  roundId?: Id;
  /**
   * A 💰 wager tile's only: who picked it as this play of it opened (null: nobody was picking). Kept for an Undo of its
   * close and a ↶ Reopen; left unplayed, or put back and picked again, whoever picks it then.
   */
  picker?: Id | null;
  /** Players taking part (others sat out, e.g. score ≤ 0). */
  players: Id[];
  /**
   * The host's own ticks on the wager screen: true plays, false sits out, whatever their score. Coming back to the Final
   * keeps them (the others are checked again).
   */
  chosen?: Record<Id, boolean>;
  wagers: Record<Id, number>;
  /**
   * Where each wager came from (left out: the host typed it, as in every session saved before phones could send one).
   * A wager from a phone stays editable by the host until it's shown; the host's change makes it the host's.
   */
  wagerFrom?: Record<Id, WagerSource>;
  /** Teams: who on the team sent its wager from their phone (left out when the host typed it). */
  wagerBy?: Record<Id, string>;
  /** Order for the one-by-one reveal. */
  order: Id[];
  /** Wager shown on screen for this player. */
  shown: Record<Id, boolean>;
  results: Record<Id, 'right' | 'wrong'>;
  /** Player currently spotlighted in the reveal. */
  current?: Id;
  /**
   * The question has been on screen: phones can't send wagers any more, even after an Undo back to the wagers (kept out
   * of undo steps on purpose: the question was seen).
   */
  phonesLocked?: boolean;
  /**
   * Answers typed on phones (FinalRound.phoneAnswersOff not set, phone buzzers), by player: for the host only (viewers
   * get those shown, see forViewers). Set to {} when the question first shows with phones taking answers. Kept out of
   * undo steps (Ctrl+Z never takes an answer back).
   */
  answers?: Record<Id, FinalAnswer>;
  /** The answer was on screen: phones can't send or change answers any more (kept out of undo steps, like phonesLocked). */
  answersLocked?: true;
  /** Typed answers the host put on screen in the reveals. */
  answerShown?: Record<Id, true>;
}

/** A Final answer from a phone: its words, the room's count, on a team who sent it, and a multiple choice's pick. */
export interface FinalAnswer {
  text: string;
  n: number;
  by?: string;
  /** The choice picked (FinalRound.choices), its words in `text`. */
  pick?: Id;
  /** Typed and not sent: the phone sent it by itself when time ran out or the answers locked (unfinished). */
  auto?: AutoSent;
}

export interface Player {
  id: Id;
  name: string;
  color: string;
  avatar?: Id;
  /** Score before any logged events (normally 0; set when editing a player's starting score). */
  startScore: number;
}

export interface ScoreEvent {
  id: Id;
  ts: number;
  playerId: Id;
  delta: number;
  reason: string;
  /** The reason with a secret board-game space not revealed yet as “? (secret)”, where that differs: what one window says. */
  quiet?: string;
  clueId?: Id;
  /**
   * Given by a wheel or dice tile's own wheel or dice (a score card, a slice's points): that tile's clue id. (Not clueId:
   * it's no award on the clue, but ↩ Put back (keep tile) waits for an Undo of it too.)
   */
  toolTile?: Id;
  undone?: boolean;
  /** Shared by every event of one award/effect (e.g. "Award (3)"), so Undo/Redo treat it as one step. */
  batchId?: Id;
  /** A Final re-judge: the earlier judgment's event it took the place of (undoing this brings that one back). */
  replaces?: Id;
  /**
   * A verdict switched on a clue (✔ after ✘, or ✘ after ✔, on the same player: switchVerdict in session.ts): the events
   * of the mark it took back. Undoing this brings them back; redoing it takes them back again.
   */
  switched?: Id[];
  /**
   * Give to…: points given to the wrong player, moved to this one (giveTo in session.ts). `switched` lists the events
   * it took back (the other player's); the picker doesn't follow it either way.
   */
  gave?: true;
  /** A Final judgment: marked right or wrong (older saves go by the sign of `delta`; a 0 wager changes nothing). */
  right?: boolean;
  /** The round it was given in (the 📜 Log's history groups by round). */
  round?: number;
  /** The award made its player the picker (it was `was`): undoing it gives the picker back. */
  picker?: { was?: Id; now: Id };
  /**
   * A 🤝 partner clue's ✘ Missed that let the others steal it (partnerSteal in session.ts): the steal is open while this
   * miss stands, so an Undo of it closes the steal and a Redo opens it again.
   */
  steal?: true;
  /**
   * The guessers lose together: this player's share of another guesser's wrong guess on the partner clue with this id.
   * It has no `clueId`: it is no verdict on this player (as a 🏅 rank's points aren't), so their chip, their phone and
   * ✔ Got it / ✘ Missed still treat them as not judged.
   */
  together?: Id;
  /**
   * What was at stake on a miss that cost nothing (Misses cost nothing: `delta` is 0): the points it would have taken,
   * so the 📜 Log's Change to ✔ gives them, and it says "cost nothing (was −$200)". Whole points, 0 or more.
   */
  stake?: number;
  /**
   * 🏅 Rank: points for a place (`place`, 1st on) in the ranking `key` (applyRank in session.ts; ranking it again
   * replaces these: the new ranking's first event lists the old one's events in `switched`). No `clueId`: no verdict.
   */
  rank?: { key: string; place: number };
  /**
   * 🎁 What the question also gave this player for a right answer (its `onRight`, frozen at judging: amounts as given).
   * Counters are worked out from the log (toolset.ts statValue), items given and taken back by syncGains: so an Undo,
   * ⇄ Switch or a 📜 Log toggle of this event takes the reward back with the points, and Give to… moves it.
   */
  gain?: Gain;
  /**
   * 🎁 A partner clue's describer (whoever gave it, not whoever guessed): marked as it was judged, so this mark, or a
   * ⇄ Switch of it later (the clue closed, its roles gone), never gets the clue's reward.
   */
  noReward?: true;
}

/** A question reward as given (ScoreEvent.gain): tokens by how much. */
export interface Gain {
  stats?: { field: Id; amount: number }[];
  /** Legacy: items given, in sessions saved before tokens (migrateSession folds them into `stats`). */
  items?: { item: Id; qty: number }[];
}

export interface RollEvent {
  id: Id;
  ts: number;
  source: 'wheel' | 'dice' | 'rolloff';
  name: string;
  result: string;
  /** Optional "who this was for" tag. */
  playerIds?: Id[];
  /** The 🎯 Pick a player wheel's: its result is the player (tagging the spin doesn't change it). */
  picked?: boolean;
}

export interface ClueRef {
  round: number;
  cat: number;
  row: number;
}

/**
 * Who a 🤫 card goes to: a seat (a player, or a whole team: everyone on it), one person on a team (`member`), or a team
 * but some people on it (`except`: the rest of the team while one of them describes to it, partner-clues spec §10.2).
 */
export interface CardTo {
  seat: Id;
  /** Teams: only this person on the team (the buzzer room's member id, and the name they joined with). */
  member?: TeamMember;
  /** Teams: everyone on the team but these people (member ids). */
  except?: string[];
  /**
   * Sends only: the part they played when it went (Solo's one player: 'solo'). A send to more than one part goes to the
   * phones as one card per part, each with its own lines, and which of them a phone has stays as it was sent.
   */
  part?: 'giver' | 'guesser' | 'other' | 'solo';
}

/** Someone on a team, as the buzzer room knows them (its member id, not a credential) and the name they joined with. */
export interface TeamMember {
  id: string;
  name: string;
}

/**
 * One send of a 🤫 card (partner-clues spec §14.4, §18.2): who it went to, and when. Each send is one card on the wire
 * (cardId: `pc:<clue>:<card>:<at>`): a phone that took the seat (or joined the team) after the room first saw it doesn't
 * get it. `hash`: the card's content when it was sent (cardHash); a card edited since is taken off the phones until the
 * host sends it again.
 *
 * Old saves only: a partner clue's sends live in Session.cards now (SentCard.partner); migrateSession moves these over.
 */
export interface CardSend {
  card: Id;
  to: CardTo[];
  at: number;
  hash: string;
}

/**
 * A 🤫 card the host sent with 🤫 Send a card… (the tools row) or from a tile's panel (partner-clues spec §12.2, §18.2).
 * Only the host's press makes one: its id on the wire is `sc:<id>:<at>`, so ↻ Send again (a new `at`) reaches a phone
 * that was late for it.
 */
export interface SentCard {
  id: Id;
  /** When it was sent (↻ Send again: then). */
  at: number;
  /**
   * "Card 2": made by the app, numbered in the order sent, never typed. The list of cards out shows it, and in one window
   * that list is on stream: never what's on the card.
   */
  label: string;
  /** Who it went to: players (whole teams), or one person on a team. */
  to: CardTo[];
  /**
   * A 🤫 card made in the editor on a tile or a Final (by the clue's or the Final round's id, and the card's), a card
   * from the editor's 🤫 Cards (by its id), or a card made in 🤫 Send a card… (its own slide).
   */
  content: { clue: Id; card: Id } | { saved: Id } | { slide: Slide };
  /** What was on it when it went (cardHash): a card made in the editor and changed since is off the phones until ↻ Send again. */
  hash: string;
  /**
   * How long it lasts: until the round ends (`round`: that round's id), until its tile closes (`tile`: the clue's id),
   * until its question pop-up is put away (`ask`: Session.asked's id, that firing), until ↩ Back to results from the
   * tiebreaker (`tb`: that play's tag, tbTag), or until the host takes it back. A pop-up's and the tiebreaker's cards go
   * as a copy (`content.slide`), with `card`: the Question's card it is.
   */
  until: 'round' | 'tile' | 'host' | 'ask' | 'tb';
  round?: Id;
  tile?: Id;
  ask?: Id;
  tb?: string;
  /** A question pop-up's or the tiebreaker's card it copies (its id on the Question): its panel finds its send by it. */
  card?: Id;
  /** A 🎭 deal's card for one player (the deal's id): the deal's own row lists it, never the list of cards out. */
  deal?: Id;
  /** A deal's part ("You're the Spy"): the card's top line, under Tap to see on a phone (buzz.ts sessionCards). */
  role?: string;
  /**
   * 🤝 A partner clue's send (its clue's id): made only by the 🤝 box's presses (📤 Send, 📤 Send and start, ↻ Send
   * again, 📤 Send changes). Its content is that clue's card ({ clue, card }), until 'tile' (tile: the clue). Its label is
   * '' (no "Card N"): Out now lists it under its clue by the card's own name. On the wire it stays
   * `pc:<clue>:<card>:<at>` (partner.ts cardId), one card per part (`~g/~q/~o/~p`) and the team's line (`~t`), so a
   * phone, the room, `cardsSeen` and the late rule see exactly what they saw before. Out only while
   * `session.partner?.clue` is this clue. A player taken out is dropped from it for good (partner.ts dropFromSends).
   */
  partner?: Id;
}

/** One player's part in a 🎭 deal (a seat, or one person on a team). */
export interface DealHand {
  to: CardTo;
  /** The part's name: the card's top line on a phone, and the reveal. */
  part: string;
  /** The wheel's slice it drew (its label: the reveal says it too), if its part draws one. */
  slice?: string;
  /** Its card as it goes: the part's card with the slice on it. */
  slide: Slide;
  /** The phone says the part ("You're the Spy"): not when everyone dealt in got the same one. */
  role?: boolean;
}

/**
 * 🎭 The deal being played (one at a time, partner-clues spec §11): who got which part. Never sent to viewers (only
 * names and parts once the host shows Who was who), and in one window never shown: the panel only counts the parts.
 */
export interface DealState {
  id: Id;
  /** The deal's name ("Odd one out"). */
  name: string;
  /** When it was dealt. */
  at: number;
  /** Its parts' names in the deal's order: the counts follow it ("Spy ×1, Villager ×4"), never the players' order. */
  parts: string[];
  hands: DealHand[];
  /**
   * Everyone dealt in, a part or not, in the players' order (a deal with no part for "the rest" leaves some without
   * one: one window's list names them all, so it never says who got one). Left out in saves from before it was kept.
   */
  in?: CardTo[];
  /** 'dealt': shuffled, nothing sent (the host checks it, then 📤 Send); 'sent': its cards went (SentCards with `deal`). */
  stage: 'dealt' | 'sent';
  /** How long its cards last once sent. */
  until?: 'round' | 'host';
  /** The round its cards went in, when they last that round (none once taken back): the panel says when they went. */
  round?: Id;
  /**
   * The buzzer room's phones on a place dealt in when its cards last went (📤 Send, ↻ Send again), away ones too: a
   * seat's (its id), or a person's on a team (`seat/member`). A place the room stops listing goes from it (freed,
   * kicked, Change player, moved off the team: dropGonePhones), as a phone there next is new. One window counts the
   * phones here on a place dealt in and not in it, a part or not (dealPhonesLate). Left out in saves from before it
   * was kept.
   */
  phonesAt?: string[];
  /** Who was who is on stream (a step: Ctrl+Z takes it off again). Only the host's press sets it. */
  shown?: boolean;
}

/**
 * A 🤝 partner clue being played (partner-clues spec §18.2). It holds who plays which part, the stage, and who the host
 * chose to give each card to: player ids and card ids only, never what's on a card (the parts are on stream anyway).
 */
export interface PartnerState {
  /** The clue it's for: a state left over from another clue is dropped. */
  clue: Id;
  /**
   * When the tile opened: the marks on the clue since then are this play's (✔ Got it and ✘ Missed score whoever of the
   * two has none yet). A tile put back and played again starts afresh. Left out (an older save): every mark on the clue.
   */
  at?: number;
  /**
   * 'pick': PARTNER UP!, the wheel, choosing (the question isn't on screen yet). 'distribute': the question is up and the
   * host hands out the cards. 'live': the clock started (or the clue has no cards). Judged is not a stage: it's both of
   * the two having a mark on the clue (partnerVerdict), so an Undo of ✔ Got it or ✘ Missed opens the list again.
   */
  stage: 'pick' | 'distribute' | 'live';
  /** Who picked the tile (as on a Daily Double: whoever was marked to pick). */
  pickerId?: Id;
  /** Who the wheel or the host chose (the picker themselves: Solo). With sides, the first on the other side. */
  partnerId?: Id;
  /** This play's copy of the clue's sides (left out: one each, as ever): see PartnerRules.sides. */
  sides?: PartnerSides;
  /** 'pick': how many partners this play wants. */
  sideCount?: number;
  /** With sides: the others on the picker's side, and on the partner's (never Solo, never with a team's describer). */
  pickerSide?: Id[];
  partnerSide?: Id[];
  /** The picker against everyone: the players the host left out (each stays out, whoever comes or goes). */
  sideOut?: Id[];
  /** The picker against everyone, or partners picked: this play's copy of PartnerRules.rivals (the others each for themselves). */
  rivals?: true;
  /** This play's copy of PartnerRules.buzz (always on in a race): the guessers buzz in on their phones. */
  buzz?: true;
  /** This play's copy of PartnerRules.race: nobody describes, both sides guess. */
  race?: true;
  /** How the partner was chosen: the wheel, the host (a chip or 1–9), or the only one there was. */
  how?: 'wheel' | 'host' | 'only';
  /** This play's copy of the clue's rule: the picker is on the partner wheel too (the host can tick it). */
  includePicker?: boolean;
  /** Who plays the giver's part this time: starts from the clue's, and ⇄ Swap changes it. */
  giver: 'partner' | 'picker';
  /**
   * Teams, when the picker's own team plays it (partnerId is the picker: Solo): the one person on it who describes to
   * the rest (partner-clues spec §10.2), from the member wheel or the host. Scored as Solo: one award to the team.
   */
  member?: TeamMember;
  /**
   * The players the host chose for a card, by card id. A card not listed follows its Goes to, worked out from the parts
   * at the moment (cardRecipients), so ⇄ Swap and a new partner move it.
   */
  deal?: Record<Id, CardTo[]>;
  // (What the host sent to phones lives in Session.cards, each with `partner`: this clue's id. Older saves kept it here
  // as `sent`: migrateSession moves it over, partner.ts partnerSendsToCards.)
  /** The cards whose files the host pressed ⇡ Get it ready for (uploaded early, given to no phone): only that press adds to it. */
  ready?: Id[];
  /** The cards the host pressed 📋 Copy for, and who they were for then: only that press adds to it. */
  copied?: { card: Id; to: Id[] }[];
}

/** A question pop-up up now (Session.asked): a frozen copy of the question, as its button had it when it was asked. */
export interface AskedQuestion {
  /** This firing: its answer round (`ask:<id>`) and its score-log tag. */
  id: Id;
  /** When it came up: the points given since count for it. */
  at: number;
  /** The round it was asked in (leaving the round puts it away). */
  round: number;
  /** What asked it ("Riddle cat", "Space 5"), for the host. */
  from: string;
  /** `from` in one window's words, where that differs (a secret space not revealed yet: "? (secret)"). */
  quiet?: string;
  q: { questionSlide: Slide; answerSlide: Slide } & QuestionParts;
  /** Its Worth (left out: no number in the Amount box). */
  value?: number;
  /** Who answers: whoever set it off (left out: everyone). */
  who?: Id[];
  /**
   * Whoever set it off (the lander, the clicker, the spin's tagged player), kept when its Question has 🤫 cards: a card
   * whose Goes to is 'picker' starts with them.
   */
  setOff?: Id[];
  /** The board-game turn it came up on (Enter judges it on that turn only). */
  turn?: string;
  /** Its question slide on screen (0 or left out: the first). */
  slide?: number;
  revealed?: boolean;
}

/**
 * One 💠 Prize handed over (Session.prizes): the tile it was on, who got it, which token and how many, and when
 * (Date.now(), against Session.clueAt: on this visit to the tile, or an earlier one). `from`: the player a one-of-a-kind
 * token was moved from, so taking it back gives it back to them.
 */
export interface PrizeGiven {
  /**
   * The tile's id (its question slides and its answer); for a prize given off a tile, the moment's key instead (a Slides
   * round's slide, a Final's question or answer: stageitems.ts stageMoment; a board game zone's screen: `zone:<id>`). No
   * tile's id is such a key, so what reads prizes by tile reads only a tile's. An older app reads such a give as one of a
   * tile it doesn't find.
   */
  clue: Id;
  to: Id;
  token: Id;
  n: number;
  at: number;
  from?: Id;
}

export interface Session {
  gameId: Id;
  players: Player[];
  /**
   * Players taken out mid-game, kept (with their log entries) so the host can restore them (`inFinal`: into the Final
   * being played too; `finalRound`: which one, so they aren't put in a later one).
   */
  removedPlayers?: (Player & { inFinal?: boolean; finalRound?: Id })[];
  /** Clue ids that have been played. */
  used: Record<Id, true>;
  /** The clue most recently closed (and marked used), for "Reopen last tile". */
  lastClosed?: Id | null;
  /**
   * 📺 Show their answers after the reveal: the players' typed answers to clue `clue` on stage (`names`: with who wrote each).
   * Only the host's press sets it, as one step (an Undo takes it down); null or left out: no wall.
   */
  answerWall?: { clue: Id; names?: true } | null;
  /**
   * 🤝 Make them normal clues (▶ Play's ✅ Before you start, a game without phone buzzers): tonight the partner clues
   * play as normal clues. The game itself keeps them partner clues. Set and cleared as one step (an Undo takes it back).
   */
  plainPartners?: true | null;
  currentRound: number;
  /** Rounds whose intro has already played, so revisiting a round never replays it. */
  introducedRounds?: number[];
  phase: 'board' | 'clue' | 'final' | 'rpg' | 'boardgame' | 'slides' | 'tiebreaker' | 'end';
  /** Round intro sequence in progress (spec §6.3 step 0). */
  intro?: { stage: 'title' | 'fill' | 'categories'; revealed: number } | null;
  /** Daily Double in progress for the open clue. */
  /**
   * `shown`: the host put the wager on screen (viewers don't see it until then, like Final wagers). `draft`: the wager
   * in the host's box before the question shows; `draftFrom` 'phone' when the player sent it from their phone (and the
   * host hasn't typed over it), `draftBy` who on the team did.
   */
  dd?: { stage: 'splash' | 'question'; playerId?: Id; wager?: number; shown?: boolean; draft?: number; draftFrom?: WagerSource; draftBy?: string } | null;
  /** The 🤝 partner clue in progress for the open clue. Saved, so a reload picks it up (like dd). */
  partner?: PartnerState | null;
  /**
   * 🤫 Cards the host sent with 🤫 Send a card… or from a tile's panel, still out (partner-clues spec §12, §18.2). Never
   * sent to the audience or scores window (forViewers): a card made here holds the words the host typed.
   */
  cards?: SentCard[];
  /** The number in the last card's label ("Card 3") while any is out: the next is one more. Gone with the last card. */
  lastCard?: number;
  /** 🎭 The deal being played: who got which part (never sent to viewers but Who was who, once the host shows it). */
  deal?: DealState | null;
  finalStep?: FinalStep;
  /** The Final round being played (or last played). */
  final?: FinalState;
  /**
   * Other Final rounds' state, by round id, kept while the game is elsewhere. `titleOnly`: left while its title card was
   * up, so its category never went on stream (finalReached).
   */
  finals?: Record<Id, { state: FinalState; step: FinalStep; titleOnly?: boolean }>;
  /** Tiebreaker clue showing the answer. */
  tiebreakerRevealed?: boolean;
  /**
   * When the tiebreaker last opened (Date.now()): its answer round (`tb@<tbAt>`) and its marks (`tb:<tbAt>`) are this
   * play's only. Left out in older saves (then `tb`).
   */
  tbAt?: number;
  /**
   * The "❓ Ask a question" pop-up up now: saved, so a reload keeps it and Undo can take it back (asking is one step).
   * Drawn over the stage as a layer of its own (a tool goes over it); one at a time. Leaving its round puts it away.
   */
  asked?: AskedQuestion | null;
  /**
   * 🎁 The reward lists of questions asked this show, by firing id (AskedQuestion.id): what a later ✔, Change to ✔, Redo
   * or Give to… reads once the pop-up is put away. Only for those with a reward; never pruned during the show, never
   * sent to viewers.
   */
  askRewards?: Record<Id, Action[]>;
  /** The host declared the tied leaders co-winners: who they were (true, from older saves: whoever is tied). */
  coWinners?: boolean | Id[];
  /** Won the tiebreaker roll-off (or the tiebreaker clue) for first place: ranked above the players tied with them. */
  rollOffWinner?: Id;
  /**
   * Who was tied for first when rollOffWinner won: the win settles that tie only (a later one with someone else is open
   * again). Left out in older saves: any tie with the winner in it.
   */
  tieAmong?: Id[];
  /** rollOffWinner won the tiebreaker clue (not a roll-off). */
  tiebreakClue?: boolean;
  /** Every spin / roll (no score impact). */
  rollLog?: RollEvent[];
  /** Wheel slices already used when "remove after landing" is on: wheelId → segment ids. */
  removedSegments?: Record<Id, Id[]>;
  currentClue: ClueRef | null;
  /** The open clue's question slide on screen (0, or left out: the first; see clueSlideIndex). */
  slide?: number;
  revealed: boolean;
  scoreLog: ScoreEvent[];
  /** Event ids undone by Undo, most recent last; cleared by any new score change. */
  redoStack: Id[];
  currentPickerId?: Id;
  /**
   * Who was picking as the open tile opened, null: nobody. Kept while it's open: a right answer moves the picker on.
   * Left out off a tile, and in older saves (then the picker now). Who picked it is read with a Daily Double's and a
   * partner clue's player first, as the host named them (picker.ts whoPickedTile): the close and its cards go by that
   * (a card on a Daily Double with nobody named: nobody).
   */
  tilePicker?: Id | null;
  /**
   * When the open tile opened (Date.now()): how each player was marked on it counts only since then (a reopened tile
   * starts afresh), after a reload too. Left out off a tile, and in older saves (then all of it).
   */
  clueAt?: number;
  /**
   * When the last tile opened (its clueAt, kept once it closes): ↶ Reopen opens a closed clue again as it was only when
   * no other tile opened since.
   */
  openedAt?: number;
  /**
   * Player stats (host-defined fields), by player then field. A game or opponent counter (StatField.owner) has one
   * value, under GAME_OWNER ('*') in place of a player. (Nothing prunes this by player id, so it stays.)
   */
  stats?: Record<Id, Record<Id, StatValue>>;
  /**
   * How many of a token each player wears (worn gear: StatField.wearable), by player then token. Read as no more than
   * they have.
   */
  worn?: Record<Id, Record<Id, number>>;
  /**
   * Tokens made up during this show (ids `mu_…`): never written to the game. Each is a player token like any other
   * (seen by everyone on the player sheet, not on the plates).
   */
  madeUp?: StatField[];
  /**
   * What a token made tonight was made from (💠 Make it a token… on the stage), by its id, when that thing is the game's:
   * an item placed in the editor on a slide or the board (`slide`, its moment's key), or an adventure's object (`world`).
   * 💾 Keep for next time makes that thing give it in the game (docs/HOST-UX-SPEC.md 2.6). Nothing for one dropped tonight.
   */
  madeFrom?: Record<Id, { slide: string; el: Id } | { world: Id; el: Id }>;
  /** A token made tonight that was kept for next time: its id in the game being edited, by its id here (keeptoken.ts). */
  keptTokens?: Record<Id, Id>;
  /**
   * The host's reveal or hide of a token for this show, by token: true, shown on the plates (a host-only or holder-only
   * one is seen on the sheet too); false, off the plates. Left out: as the game says.
   */
  shown?: Record<Id, boolean>;
  /**
   * 🎁 Question rewards that stopped counting once the player had spent some of them (toolset.ts settleGains), by score
   * event: how much of each token was written into their stored value then (not taken back), to come back off exactly
   * if it counts again. Kept (empty) for each one checked. `worn`: how many of each token the player wore that it left
   * them without (taken off then), put back on when it counts again.
   */
  keptGains?: Record<Id, { player: Id; stats: { field: Id; amount: number }[]; worn?: { field: Id; n: number }[] }>;
  /**
   * 🎁 The parts of question rewards (by score event, then token) left out to keep one of a kind one in the whole game
   * when the reward counted again after someone else got it (toolset.ts settleUnique). The score event itself is never
   * changed, so an Undo of what caused it (kept here with the counts) brings the part back, and a reward that stops
   * counting is judged afresh when it counts again.
   */
  droppedGains?: Record<Id, Id[]>;
  /**
   * 🎁 How much of question rewards' parts (by score event, then token) is left out to keep a player within the token's
   * max, when the reward counted again (Redo, ↩ Count again, Give to…) after they got more meanwhile (toolset.ts
   * settleGains). Kept (empty) for each one checked: each is checked once, as it starts counting. As droppedGains: the
   * score event is never changed, an Undo of what caused it brings it back, and a reward that stops counting is judged
   * afresh when it counts again.
   */
  cutGains?: Record<Id, Record<Id, number>>;
  /** Legacy: what each player carried, in sessions saved before tokens (migrateSession makes them token counts). */
  inventories?: Record<Id, InventoryEntry[]>;
  /** Legacy: the items question rewards gave, in sessions saved before tokens (migrateSession folds them in). */
  granted?: Record<Id, { player: Id; items: { item: Id; qty: number }[] }>;
  /** RPG state per world (shared by every round that uses the world). */
  worlds?: Record<Id, WorldState>;
  /** Board game state per board-game round (by round id). */
  boardgames?: Record<Id, BoardGameState>;
  /** Shop stock left, by shop (or stock pool) then item; null = unlimited. */
  stock?: Record<Id, Record<Id, number | null>>;
  /**
   * Pictures and text boxes the host put on the stage during the game, by the moment they're on (stageitems.ts
   * stageMoment: the board, a clue's question slide or answer, a Final's step…; STAGE_EVERY: on every one).
   */
  stageItems?: Record<string, SlideElement[]>;
  /**
   * What the host showed or hid this show, of things viewers can be kept from seeing (hidden.ts: slide and stage items
   * under a cover, RPG objects, board spaces). true: shown, false: hidden. An entry that equals how the thing was made
   * is deleted. Read only through hidden.ts.
   */
  reveals?: Reveals;
  /** 💠 Prizes handed out from tiles' slides this show (prizes.ts), by the item's id, oldest first. */
  prizes?: Record<Id, PrizeGiven[]>;
  /** legacy: migrateSession only (Covered items the host uncovered, by item id: reveals' `item:` entries now). */
  uncovered?: Record<Id, true>;
  /**
   * Pictures placed in the editor (a slide's, a board's 🖼️ Board images) the host unlocked during the game: they drag and
   * resize on the stage like the stage's own items. By item id.
   */
  looseEls?: Record<Id, true>;
  /**
   * The slides (and boards' pictures) the host changed during the game, by their moment's key (stageitems.ts
   * stageMoment): the action log keeps each as it was, so Undo puts it back. Only ever added to.
   */
  liveSlides?: string[];
  /** Everything the host did besides scoring (moves, stats, items, reveals…), newest last, for undo. */
  actionLog?: ActionEvent[];
  actionRedo?: ActionEvent[];
  /**
   * Names this game's ✍ answer rounds in the buzzer room (answerRoundId): each new session (a 🔁 Rematch too) gets its
   * own, so a room kept from the last game never shows a phone what it sent then. Left out in sessions saved before.
   */
  answerKey?: string;
  /**
   * What the game screen's check before going on (pressing the blue button with something left) doesn't ask about any
   * more in this game: "Don't ask about … again this game", by kind. Kept through a reload; a new game or a 🔁 Rematch
   * starts with none. Host only.
   */
  goonQuiet?: ('landing' | 'roll' | 'buzzers' | 'tool' | 'answers')[];
  /**
   * Phone buzzers: the buzzer room this game uses, so a reload (or a crash) gets back into the same room. Never sent to the
   * audience window. `armId`: the last time the buzzers opened there (it only goes up). `locked`: 🔒 seats locked (no
   * new phones take a seat; players already in come back). `buzz`: the buzzers during the open clue (`clue`: its
   * round.cat.row; `floor`: the last opening before it), so a reload mid-clue keeps who's answering and who missed.
   * `wagerGot`: the wagers sent from phones the host took in wager round `id` (each player's last count), so one isn't
   * taken twice; `amounts`: how much each of those was. `answers`: the answers phones sent in answer round `id` (a ✍
   * clue's, answerRoundId; only the host sees them).
   */
  remote?: {
    code: string;
    hostToken: string;
    base: string;
    armId?: number;
    locked?: boolean;
    buzz?: BuzzState & { clue: string; floor: number };
    wagerGot?: { id: string; seats: Record<Id, number>; amounts?: Record<Id, number> };
    /** A ✍ clue's answers from phones (`pick`: the choice picked, its id, on a multiple-choice clue; `auto`: typed and not sent, the phone sent it by itself). */
    answers?: { id: string; seats: Record<Id, { text: string; n: number; by?: string; pick?: Id; auto?: AutoSent }>; locked?: boolean };
    /**
     * 🤫 Card files put in room `code` for phones: a picture's (or its edited copy's), video's or sound's media id → the
     * room's id for it. So a reload doesn't upload them again (the room's 'files' list says which it still holds).
     */
    files?: { code: string; ids: Record<Id, string> };
    /** 🤫 Card sends (their ids on the wire) → the seats whose phone showed them (teams: `seat/member`). Host only. */
    cardsSeen?: Record<string, string[]>;
  } | null;
}

// ---------- Toolset: stats, items, shops, actions (games-maker spec §5.1, §7.7–7.10) ----------

/** Where a game or opponent counter keeps its one value in Session.stats, in place of a player's id. */
export const GAME_OWNER = '*';

/** Where a stat's value for player `playerId` is kept in Session.stats: the player's own, or a game or opponent counter's one. */
export const ownerKey = (field: Pick<StatField, 'owner'>, playerId: Id): Id => (field.owner ? GAME_OWNER : playerId);

export type StatValue = number | string | boolean | string[];

export interface StatField {
  id: Id;
  name: string;
  type: 'number' | 'text' | 'checkbox' | 'tags';
  /** Starting value for every player (a player can start with their own). */
  start?: StatValue;
  min?: number;
  max?: number;
  /** Numbers: how the audience sees it. */
  display?: 'counter' | 'bar' | 'hearts';
  /** Shown before the number, e.g. "🪙" or "$". */
  symbol?: string;
  /**
   * Who sees it: everyone ('sheet': on the player sheet, and on the plates when it's ticked On the plates), only its
   * holder (their phone) and the host, or never (host only). A saved game with none, or one the app doesn't know, has it
   * host only (repairGame). A game or opponent token is never 'holder' (repair makes it host only). (Games saved before
   * one plates model also had 'hud', on the stats strip: migrateGame makes it 'sheet', LegacyAudience.)
   */
  audience: 'sheet' | 'holder' | 'hidden';
  color?: string;
  /**
   * Whose value it is: one for the whole game (a pot), or for an opponent everyone plays against (a boss's HP), kept
   * in Session.stats under GAME_OWNER. Left out: each player (or team) has their own.
   */
  owner?: 'game' | 'opponent';
  /** The opponent's name (owner 'opponent'), as the plates say it: "The Boss". */
  opponent?: string;
  /** Numbers: never goes down from play (judging and rules); spending, an item's Use and the host's ± still lower it. */
  neverDown?: true;
  /**
   * On the plates in every round (never one that's host only or holder only): under the score on a board's thin plates
   * (numbers and Yes/no stats: they have no room for words), on each player's card in RPG and board game rounds (text
   * and tags too). A round's own choice (RoundRules.plates) and the game's "Nothing but the score" beat it.
   */
  onPlates?: true;
  // Tokens only (numbers). A game or opponent token has none of these but the picture, the words and the host notes
  // (repairGame): it can't be worn, spent, sold, dropped, dragged or one of a kind. (A screen's pile of one stays: picking
  // it up adds to its one value, as an old gold pile that added to the 🏦 Pot does.)
  /** A picture (a media id); `symbol` stays the emoji shown before the number. */
  icon?: Id;
  /** Shown on its card (a shop's, and its chip's tooltip when there are no host notes). */
  description?: string;
  /** Only the host sees these. */
  hostNotes?: string;
  /** The price in any shop that sells it (counted in whatever that shop charges); left out: 0. */
  price?: number;
  /** It can be worn, and how it looks on the avatar. */
  wearable?: Wearable;
  /** "Spending one does…": what ▶ Spend runs (never asked first: Ctrl+Z takes it back). */
  onUse?: Action[];
  /** How many one spend costs (left out: 1). 0: it's kept (worn gear's ▶ Use). */
  spendCost?: number;
  /** One of a kind: one in the whole game (at most 1 per holder and 1 in all). */
  unique?: true;
}

/** Legacy: an item of the catalog of games saved before tokens (migrateGame makes each a token with its id). */
export interface ItemDef {
  id: Id;
  name: string;
  icon?: Id;
  description?: string;
  price?: number;
  /** Several of it make one entry with a count (coins, potions), otherwise each one is its own entry. */
  stackable: boolean;
  /** Worn items show on the player's avatar. */
  wearable?: Wearable;
  /** Only the host sees it in inventories. */
  secret?: boolean;
  hostNotes?: string;
  /** What "Use" does (always confirmed by the host). */
  onUse?: Action[];
}

/**
 * How a worn item shows on the avatar: its picture (else the item's icon) and where, in avatar sizes from the
 * avatar's center (x: right, y: down, w: width), so it fits any avatar size. Missing values use the slot's defaults.
 */
export interface Wearable {
  slot: 'head' | 'hand' | 'body' | 'badge';
  image?: Id;
  x?: number;
  y?: number;
  w?: number;
  /** Degrees. */
  rotate?: number;
  /** Drawn behind the avatar (a cape, wings). */
  behind?: boolean;
}

/** Legacy: one thing a player carried, in sessions saved before tokens (migrateSession makes them token counts). */
export interface InventoryEntry {
  id: Id;
  /** A catalog item, or null for one made up mid-show (then `name` says what it is). */
  item: Id | null;
  name?: string;
  qty: number;
  equipped?: boolean;
  notes?: string;
}

export interface Shop {
  id: Id;
  name: string;
  /**
   * What it charges ("Charges"): a player token's id, or 'score' for points. Always set once loaded (a game from before
   * tokens has it pinned to what it charged then). One that names no token there charges points (the checklist says so).
   */
  currency?: Id;
  /** The tokens for sale (by id): never the one it charges. */
  stock: { item: Id; price?: number; qty: number | null }[];
  /** Shops with the same pool share their stock (e.g. the Village shop and the Shadow Realm shop). */
  pool?: string;
  /** Players can sell items here for this share of the price (0.5 = half). */
  buysBack?: { rate: number };
}

/** Who an action applies to when it runs: the moving party, the selected players, the picker, or the host picks. */
export type Who = 'party' | 'selected' | 'picker' | 'ask' | 'all';

/**
 * Who an action's 🤫 card is offered to (partner-clues spec §12.2): whoever set it off (the players its object's card is
 * for, an item's user, the player a spin was for, whoever landed on a space), the party (on a board: whoever's turn it
 * is), a player the host picks then, or everyone else. The host can change it before 📤 Send.
 */
export type CardWho = 'trigger' | 'party' | 'ask' | 'others';

/**
 * A token a button needs (docs/HOST-UX-SPEC.md 4.5): it runs for a player who holds `qty` (default 1) of `token`, and
 * with `uses` the same step takes them. Nobody holding it, the press says so and does nothing, unless the host overrules
 * (Shift+click, or Run it anyway).
 */
export interface ActionNeeds {
  token: Id;
  qty?: number;
  uses?: boolean;
}

/** Something the host can run (from an object, an item's "Use", a wheel slice…). Always shown to the host first. */
export type Action = { id: Id; needs?: ActionNeeds } &
  /**
   * 🚪 Go to a screen. `arrive`: an object on that screen to arrive at (left out: the screen's arrival point, else the
   * middle). On a 🚪 Doorway it is a way through.
   */
  (
    | { do: 'move'; to: ScreenRef; arrive?: Id; who?: Who }
    /** `also`: more wheels spun together with it. */
    | { do: 'wheel'; wheel: Id; also?: Id[] }
    /**
     * `dice`: standard dice as typed ("2d6"), or saved dice's name. `diceId`: those saved dice, by id (as a board game's
     * Move by: renaming them keeps the link; `dice` then has their name, kept current on load for an older app, which
     * matches by it). `results`: what each total does (HOST-UX-SPEC 3.4), for dice as typed (saved dice keep their
     * faces' and totals' own lists); absent or empty: none.
     */
    | { do: 'dice'; dice: string; diceId?: Id; results?: RollResult[] }
    /**
     * `talk`: 💬 Talk: its words, and the object's name as the pop-up's title. Only on an RPG object's buttons; anywhere
     * else it's dropped (repair, paste).
     */
    | { do: 'popup'; slide: Slide; talk?: true }
    /**
     * ❓ Ask a question: a Question as a pop-up over whatever is on air, worth `value` (left out: no number in the Amount
     * box). `answers`: Who answers, 'trigger' whoever set it off (the lander, the object's clicker, the spin's player);
     * left out, everyone. Its slides keep their own names (an older app reads `question` and `answer`, and plays the rest
     * as a bare pop-up).
     */
    | ({ do: 'question'; question: Slide; answer: Slide; value?: number; answers?: 'trigger' } & QuestionParts)
    /** `cue`: one of the game's sound cues (its file or the built-in sound) instead of `media`. */
    | { do: 'sound'; media: Id; cue?: keyof GameAudio }
    | { do: 'stat'; field: Id; op: 'add' | 'set'; amount: number; who?: Who }
    | { do: 'item'; item: Id; qty: number; op: 'give' | 'take'; who?: Who }
    | {
        do: 'score';
        /** Points to add (negative: take). 0 when `effect` says what it does: an older app reads a harmless "+$0". */
        amount: number;
        who?: Who;
        /** Host confirms as a card (a wheel slice's or die face's only): given once, from its card's Confirm. */
        card?: true;
        /** Not plain points: always a card. Only on a slice or face (refs.ts actionProblem says so anywhere else). */
        effect?: Exclude<ScoreAction, { kind: 'addPoints' }>;
      }
    /**
     * 👁 Show to viewers / 🙈 Hide from viewers, aimed at one thing (at most one of these is set: repair keeps the first):
     * an RPG `object` (on `screen`), a board `space`, a slide `item` with a cover (anywhere in the game: a Hide covers it
     * again), `next`, the next hidden thing on stage in the 🙈 Hidden here row's order (Q's: a Show's only), or `win`, the
     * board-game round's How to win (the round being played: MERGES-3-SPEC §W). With none of those, `screen` alone aims
     * at that RPG map screen's place on the viewers' map (showScreen). An older version reads a space, an item, next, win
     * or a screen as nothing to reveal, and does nothing.
     */
    | { do: 'reveal' | 'hide'; object?: Id; screen?: ScreenRef; space?: Id; item?: Id; next?: true; win?: true }
    | { do: 'timer'; seconds: number }
    | { do: 'shop'; shop: Id }
    | { do: 'note'; text: string }
    /** Board games: send players to a space or an off-board zone. */
    | { do: 'goto'; space?: Id; zone?: Id; who?: Who }
    /** Board games: move players forward (or back, negative) this many spaces from where they are. */
    | { do: 'steps'; steps: number; who?: Who }
    /** Board games: players miss their next turn(s). */
    | { do: 'skip'; turns?: number; who?: Who }
    /** Board games: the player goes again (Next turn comes back to them). */
    | { do: 'again'; who?: Who }
    /**
     * 🤫 A private card (partner-clues spec §12.2): running it only offers the card in the host panel, and it goes to
     * phones when the host presses 📤 Send there. `slide`: what's on it (a copy goes). `saved`: one of the 🤫 Cards
     * (Game.cards), by id: it's offered by reference, and `slide` is only an empty placeholder (an older app reads it
     * unguarded; it holds nothing of the card). `until`: it lasts until the host takes it back ('host') or until the round
     * ends ('round', only with `saved`: over a 🤫 Card's own "until you take it back"); left out, a button's own card lasts
     * until the round ends and a 🤫 Card as the card says (SavedCard.until) when the button runs.
     */
    | { do: 'card'; slide: Slide; saved?: Id; to?: CardWho; until?: 'host' | 'round' }
  );
export type ActionKind = Action['do'];

/**
 * One undoable step in the action log: the parts of the state it changed (session parts, screens of the game being
 * played) as they were before, and after once undone, as JSON.
 */
export interface ActionEvent {
  id: Id;
  ts: number;
  text: string;
  /**
   * The text with a secret board-game space not revealed yet as “? (secret)”, where that differs: what a single window
   * shows (the host panel is on stream there), whichever window the step was taken in.
   */
  quiet?: string;
  /** The round it was taken in (Ctrl+Z can reach back into an earlier round). */
  round?: number;
  before: string;
  after?: string;
  /** Points the step spent or earned (a shop that charges points): they come off the score log when it's undone. */
  score?: ScoreEvent[];
  /** The step closed this clue (▦ Done ▶ board): its Undo opens it again just as it was, its Redo closes it again. */
  closed?: OpenClue;
  /** The step opened this closed clue again as it was (↶ Reopen): its Undo closes it again, its Redo opens it again. */
  opened?: OpenClue;
  /** `closed` and `opened` for a 💰 Everyone wagers tile (toolset.ts closeWagerTile, reopenWagerTile). */
  closedWager?: PlayedWager;
  openedWager?: PlayedWager;
}

/**
 * A 💰 Everyone wagers tile a step closed, or opened again: its clue, and when it was opened (Session.openedAt, as the
 * quick ↶ Reopen asks). How far it got and its wagers are in its own state (Session.finals). Closed: the picker it passed
 * the pick on from (none: nobody was picking) and the one it left. `picker`: who picked it for that play (null: nobody was
 * picking), as its own state has only the newest play's.
 */
export interface PlayedWager {
  clue: Id;
  at?: number;
  picker?: Id | null;
  from?: Id;
  next?: Id;
}

/**
 * An open clue as it was (toolset.ts's clueState): where it is and how far it got, so closing it can be undone without
 * starting it afresh (the marks given on it still its, a Daily Double's wager kept, the buzzers as they were).
 */
export interface OpenClue {
  ref: ClueRef;
  clueId: Id;
  slide?: number;
  revealed: boolean;
  dd: Session['dd'];
  partner: PartnerState | null;
  tilePicker?: Id | null;
  clueAt?: number;
  /** The phone buzzers on it (Session.remote.buzz), with a room. */
  buzz?: NonNullable<Session['remote']>['buzz'];
  /**
   * 🤝 Its partner sends as it closed (Session.cards' entries with `partner`: this clue): undoing ▦ Done puts them back
   * under the same ids, as the phones had them.
   */
  cards?: SentCard[];
}

// ---------- RPG mode: worlds, maps, screens, objects (games-maker spec §7) ----------

export type Dir8 = 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w' | 'nw';

export interface ScreenRef {
  map: Id;
  screen: Id;
}

/** How one side of a screen differs from the grid (by default a side leads to the screen next to it). */
export type ExitRule = { kind: 'blocked'; note?: string } | { kind: 'warp'; to: ScreenRef };

export interface Screen {
  id: Id;
  name: string;
  col: number;
  row: number;
  slide: Slide;
  exits?: Partial<Record<Dir8, ExitRule>>;
  hostNotes?: string;
  /** Looping music while the party is here (overrides the map's). */
  music?: Id;
  /** Other looks for the same place ("the village, on fire"); the host switches between them in play. */
  variants?: ScreenVariant[];
}

export interface ScreenVariant {
  id: Id;
  name: string;
  slide: Slide;
}

export interface WorldMap {
  id: Id;
  name: string;
  cols: number;
  rows: number;
  screens: Screen[];
  /** What the audience's map shows: every screen, only discovered ones, or nothing. */
  visibility: 'full' | 'discovered' | 'hidden';
  /** Show arrows for open ways out of known screens, without saying where they lead. */
  showExits: boolean;
  /** Moving to a screen also marks its neighbors discovered. */
  revealNeighbors: boolean;
  /** Allow diagonal moves (NE, SE, SW, NW). */
  diagonals: boolean;
  /** Walking off one edge comes back on the opposite edge. */
  wrap: boolean;
  transition: 'slide' | 'fade' | 'cut';
  music?: Id;
}

export interface World {
  id: Id;
  name: string;
  /** maps[0] is the primary map; the rest (dungeons, shops, the Shadow Realm) are joined by doorways. */
  maps: WorldMap[];
}

export type ObjectClass = 'doorway' | 'item' | 'npc' | 'shop' | 'hazard' | 'zone' | 'interactable' | 'spawn' | 'blocker';

/** What an object on an RPG screen is. Fields apply by class (the rest are ignored). */
export interface ObjectRole {
  class: ObjectClass;
  // (legacy: `to` and `arrive`, where a doorway led and the object it arrived at: repairScreenSlide moves them into
  // actions, as its first 🚪 Go to a screen button. On a doorway every Go to a screen is a way through. See objectButtons.)
  /** doorway: locked (the host can still open it). */
  locked?: boolean;
  /**
   * item (💠 Tokens, a pile): which token and how many. No token: a made-up one named after the object, except with
   * `nothing`.
   */
  item?: Id;
  qty?: number;
  /**
   * item: the pile gives nothing (a pile of gold from a game saved before tokens that had no currency to give: picking
   * it up gives nothing, as it did then).
   */
  nothing?: true;
  /**
   * item: the host gave this pile a name of its own (its Name typed): it doesn't follow its token's (a rename of the token
   * renames its other piles, rpg.ts pilesFollowing). Absent (older saves too): a pile named as its token follows.
   */
  ownWords?: true;
  // (legacy: `shop`, the shop a character or shop opened, and `dialogue`, the slide a character showed when talked to:
  // repairScreenSlide moves them into actions, as its 🛒 Open a shop and 💬 Talk buttons. See objectButtons.)
  /** npc: its own numbers (power, HP…), editable during the game. */
  stats?: { name: string; value: number }[];
  /** npc: viewers see its stats as a badge over it. */
  statsShown?: boolean;
  /** Buttons on its action card (always confirmed by the host): 🚪 Go to a screen, 💬 Talk and 🛒 Shop among them. */
  actions?: Action[];
}

export interface RpgRound extends RoundRules {
  id: Id;
  name: string;
  mode: 'rpg';
  /** The world played (worlds are shared, so a later round can continue the same adventure). */
  world: Id;
  /** Where the party starts, if the world hasn't been played yet (default: the primary map's first screen). */
  start?: ScreenRef;
  hostNotes?: string;
  /**
   * Players take turns (HOST-UX-SPEC 3.4): whose turn it is is who's up (picker.ts whosUp, kept in
   * `session.currentPickerId`, in seat order from the first player); the stage shows “Cat’s turn”, the blue button is
   * Next turn ▶, and dice, shops and “Host picks who” start on them. Left out: no turns, as before.
   */
  turns?: true;
}

/** A player's avatar on a screen. */
export interface Position extends ScreenRef {
  x: number;
  y: number;
  /** Knocked out, shown grey and tipped over. */
  down?: boolean;
  hidden?: boolean;
}

export interface Party {
  id: Id;
  name: string;
  members: Id[];
  /** The host named it: splitting and regrouping keep its name (others are numbered). */
  named?: boolean;
}

/** Changes to an object during the game (the authored slide never changes). */
export interface ObjectOverride {
  taken?: boolean;
  /** A pile of tokens partly picked up (the rest didn't fit under the player's max): what's left of it. */
  amount?: number;
  /** legacy: migrateSession only (Revealed or hidden from the audience: Session.reveals' `object:` entries now). */
  shown?: boolean;
  x?: number;
  y?: number;
  locked?: boolean;
  stats?: { name: string; value: number }[];
}

export interface WorldState {
  positions: Record<Id, Position>;
  parties: Party[];
  /** The party the audience follows and the pad moves. */
  active: Id;
  /** Show every party's screen side by side (split party). */
  split?: boolean;
  /**
   * 'visited': stood on (names the screen). Whether a screen is on the viewers' map is `Session.reveals` (`screen:`
   * keys); a 'discovered' entry is legacy, moved there by `migrateSession`.
   */
  knowledge: Record<Id, 'discovered' | 'visited'>;
  /**
   * This world's map is in `Session.reveals` (set on a new world and by `migrateSession`): tells a state from before
   * that (its 'discovered' entries still to move) from one after, live and in every step's snapshot.
   */
  inReveals?: true;
  objects: Record<Id, ObjectOverride>;
  /** Objects the host added during the game, by screen id. */
  added: Record<Id, SlideElement[]>;
  mapShown: boolean;
  /** The variant each screen is showing (by screen id; none = the screen's own slide). */
  variant?: Record<Id, Id>;
  /** Which way the last move went (for the flip-screen transition). */
  lastMove?: { dir: Dir8 | 'warp'; at: number };
}

// ---------- Factories ----------

export const DEFAULT_VALUES = [200, 400, 600, 800, 1000];

function base(x: number, y: number, w: number, h: number): ElementBase {
  return { id: newId(), x, y, w, h, rotation: 0, opacity: 1, zIndex: 0 };
}

export function newTextEl(text = '', box = { x: 120, y: 90, w: SLIDE_W - 240, h: SLIDE_H - 180 }): TextEl {
  return {
    ...base(box.x, box.y, box.w, box.h),
    kind: 'text',
    text,
    font: "'Libre Baskerville', Georgia, serif",
    size: 110,
    weight: 700,
    italic: false,
    underline: false,
    uppercase: true,
    color: '#ffffff',
    align: 'center',
    vAlign: 'middle',
    lineHeight: 1.2,
    letterSpacing: 0,
    shadow: { color: '#000000', x: 6, y: 6, blur: 0 },
    autoFit: true,
  };
}

const PLAYBACK: Playback = { autoplay: true, loop: false, muted: false, volume: 1 };

export function newImageEl(media: Id, w = 960, h = 540): ImageEl {
  return { ...base((SLIDE_W - w) / 2, (SLIDE_H - h) / 2, w, h), kind: 'image', media, fit: 'contain' };
}

export function newVideoEl(media: Id): VideoEl {
  return { ...base(240, 135, 1440, 810), ...PLAYBACK, kind: 'video', media, fit: 'contain' };
}

export function newAudioEl(media: Id): AudioEl {
  return { ...base(SLIDE_W - 220, SLIDE_H - 220, 140, 140), ...PLAYBACK, kind: 'audio', media, visible: false };
}

export function newShapeEl(shape: ShapeType): ShapeEl {
  const line = shape === 'line' || shape === 'arrow';
  return {
    ...base(660, line ? 510 : 290, 600, line ? 60 : 500),
    kind: 'shape',
    shape,
    fill: line ? 'transparent' : '#ffcc00',
    stroke: line ? '#ffffff' : '#000000',
    strokeWidth: line ? 12 : 0,
    radius: 0,
  };
}

export function newEmbedEl(url: string, embedKind: EmbedKind): EmbedEl {
  const box = embedKind === 'remoteAudio' ? base(SLIDE_W - 220, SLIDE_H - 220, 140, 140) : base(240, 135, 1440, 810);
  return { ...box, ...PLAYBACK, kind: 'embed', url, embedKind };
}

export function textSlide(text = ''): Slide {
  return { background: {}, elements: [newTextEl(text)] };
}

/** The primary text of a slide (its first text element). */
export function slideText(slide: Slide): string {
  return slide.elements.find((e) => e.kind === 'text')?.text ?? '';
}

/**
 * Set the slide's primary text. Returns the text box it made when the slide had none (its text was deleted): on top of
 * the rest, so a picture doesn't hide it.
 */
export function setSlideText(slide: Slide, text: string): TextEl | undefined {
  const el = slide.elements.find((e): e is TextEl => e.kind === 'text');
  if (el) return void (el.text = text);
  const t = newTextEl(text);
  t.zIndex = Math.max(0, ...slide.elements.map((e) => e.zIndex)) + 1;
  slide.elements.push(t);
  return t;
}

/** A clue's question slides in the order they show (the first, then its extra slides). */
/** Any place a Question is asked: a tile, the tiebreaker, an "❓ Ask a question" button (its `question` and `answer`). */
export type QuestionPlace =
  (Pick<Clue, 'questionSlide' | 'answerSlide'> & QuestionParts & Partial<Pick<Clue, 'type' | 'wager' | 'noAnswer'>>) | Extract<Action, { do: 'question' }>;

/** A Question's slides and parts, wherever it's asked (a button's `question` is its question slide). */
export function questionOf(place: QuestionPlace): { questionSlide: Slide; extraSlides: ExtraSlide[]; answerSlide: Slide; parts: QuestionParts } {
  const action = 'do' in place;
  return {
    questionSlide: action ? place.question : place.questionSlide,
    extraSlides: place.extraSlides ?? [],
    answerSlide: action ? place.answer : place.answerSlide,
    parts: place,
  };
}

export function questionSlides(clue: Pick<Clue, 'questionSlide' | 'extraSlides'>): Slide[] {
  return clue.extraSlides?.length ? [clue.questionSlide, ...clue.extraSlides] : [clue.questionSlide];
}

/** Every slide of a clue: its question slides, then the answer. */
export function slidesOfClue(clue: Pick<Clue, 'questionSlide' | 'extraSlides' | 'answerSlide'>): Slide[] {
  return [...questionSlides(clue), clue.answerSlide];
}

export function newClue(): Clue {
  return { id: newId(), value: null, type: 'standard', questionSlide: textSlide(), answerSlide: textSlide() };
}

/** A name with nothing to see in it: empty, spaces, or only invisible characters (zero-width spaces, direction marks…). */
export const blankName = (name: string): boolean => !name.replace(/[\s\p{Cf}]/gu, '');

/** A player's initials ("Ann Lee" → "AL", "Player 2" → "P2"): on their avatar token and their dot on a map. */
export function initials(name: string): string {
  return (
    name
      .trim()
      .split(/\s+/)
      .map((w) => w[0] ?? '')
      .join('')
      .slice(0, 2)
      .toUpperCase() || '?'
  );
}

/** A category's name for the host (log, notes, lists), even when the board shows an image instead. */
export function categoryLabel(cat: Category): string {
  return cat.title.trim() || (cat.image ? '🖼️ Image category' : 'Category');
}

export function newCategory(rows: number, title = ''): Category {
  return { id: newId(), title, clues: Array.from({ length: rows }, newClue) };
}

export function newRound(name: string, cats = 6, values: number[] = DEFAULT_VALUES): BoardRound {
  return {
    id: newId(),
    name,
    mode: 'board',
    values: [...values],
    categories: Array.from({ length: cats }, (_, i) => newCategory(values.length, `Category ${i + 1}`)),
  };
}

export function newFinalRound(name = 'Final Jeopardy!'): FinalRound {
  return { id: newId(), name, mode: 'final', category: '', questionSlide: textSlide(), answerSlide: textSlide(), timerSeconds: 30 };
}

export function newSlidesRound(name = 'Introduction'): SlidesRound {
  return { id: newId(), name, mode: 'slides', questionSlide: textSlide() };
}

export function newGame(): Game {
  return {
    id: newId(),
    version: GAME_VERSION,
    tokensVersion: TOKENS_VERSION,
    platesVersion: PLATES_VERSION,
    title: 'Untitled Game',
    settings: {
      allowNegativeScores: true,
      deductOnWrong: true,
      defaultTimerSeconds: null,
      finalTimerSeconds: 30,
      currencySymbol: '$',
      rollOffDie: 20,
      timerAutoStart: true,
      roundIntro: { titleCard: true, tileFill: true, categoryReveal: 'click' },
      maxPlayers: 8,
      // (The two settings a new game has on: migrateGame keeps each only where a file had it on.)
      stream: { questionOnAnswer: true },
      passFinal: true,
    },
    players: [],
    // The host adds rounds themselves (＋ Add round picks the mode).
    rounds: [],
    media: [],
    audio: {},
    wheels: [],
    dice: [],
    theme: { ...presetTheme('classic'), source: { kind: 'preset', id: 'classic' } },
  };
}

export function clueValue(round: BoardRound, row: number, clue: Clue): number {
  return clue.value ?? round.values[row] ?? 0;
}

/** The kinds of action a question can also give (question rewards): a counter added to, an item given. */
export const isRewardAction = (a: Action): boolean => (a.do === 'stat' && a.op === 'add') || (a.do === 'item' && a.op === 'give');

/**
 * 🎁 What a right answer on a tile also gives: the tile's own (`[]` or null: none, the row's ignored), else its
 * category's (an empty one: as the row's, as its editor says), else its row's. Only counters added to and items given
 * (isRewardAction).
 */
export function clueOnRight(round: BoardRound, cat: Pick<Category, 'onRight'> | undefined, row: number, clue: Pick<Clue, 'onRight'>): Action[] {
  const list = clue.onRight !== undefined ? clue.onRight : cat?.onRight?.length ? cat.onRight : round.rowOnRight?.[row];
  return (list ?? []).filter(isRewardAction);
}

export function getClue(game: Game, ref: ClueRef): { round: BoardRound; category: Category; clue: Clue } | null {
  const r = game.rounds[ref.round];
  const round = isBoard(r) ? r : undefined;
  const category = round?.categories[ref.cat];
  const clue = category?.clues[ref.row];
  return round && category && clue ? { round, category, clue } : null;
}

/**
 * A 💰 Everyone wagers tile (Clue.wager): everyone wagers in private, then the question, then each player's reveal, as in
 * a Final, and the board comes back. (Whatever Empty says: an Empty tile keeps what it is, its cards too.)
 */
export const isWagerTile = (clue: Partial<Pick<Clue, 'type' | 'wager'>>): boolean => clue.type === 'standard' && clue.wager === true;

/**
 * A tile with no answer step (Clue.noAnswer): a 📽️ Just slides tile, or one of another type ticked No answer before.
 * (Never a 💰 wager tile: a wager needs an answer.)
 */
export const playsNoAnswer = (clue: Partial<Pick<Clue, 'type' | 'wager' | 'noAnswer'>>): boolean => !!clue.noAnswer && !isWagerTile(clue);

/** A 📽️ Just slides tile: a Standard tile with no answer step. (Whatever Empty says, as isWagerTile.) */
export const isJustSlides = (clue: Partial<Pick<Clue, 'type' | 'wager' | 'noAnswer'>>): boolean => clue.type === 'standard' && playsNoAnswer(clue);

/**
 * Players type their answers on this tile (✍ Everyone answers, or a 💰 wager tile's own tick): a Standard tile's, and
 * never a 📽️ Just slides one's, which has no answer to judge them against. The tick is kept where it has no effect
 * (there, on a Daily Double…), for when the Type is Standard again: play and the checks ask this, never the tick itself.
 */
export const takesTyped = (clue: Partial<Pick<Clue, 'type' | 'wager' | 'noAnswer' | 'everyone'>>): boolean =>
  clue.type === 'standard' && !!clue.everyone && !playsNoAnswer(clue);

/** Playable clues in a round (not marked empty). Only board rounds have clues. */
export function playableClues(round: Round): Clue[] {
  return isBoard(round) ? round.categories.flatMap((c) => c.clues.filter((cl) => !cl.empty)) : [];
}

/** How many Daily Doubles a board has placed (on tiles that play). */
export function dailyDoublesPlaced(round: BoardRound): number {
  return round.categories.reduce((n, c) => n + c.clues.filter((cl) => cl.type === 'dailyDouble' && !cl.empty).length, 0);
}

/** How many 🤝 partner clues a board has placed (on tiles that play). */
export function partnerTilesPlaced(round: BoardRound): number {
  return round.categories.reduce((n, c) => n + c.clues.filter((cl) => cl.type === 'partner' && !cl.empty).length, 0);
}

/** Most 🤝 partner clues a board can ask for (a board has at most 10 × 10 tiles). */
export const PARTNER_COUNT_MAX = 100;

/** Every board round of the game. */
export function boardRounds(game: Game): BoardRound[] {
  return game.rounds.filter(isBoard);
}

/** A points symbol that's a word ("pts", "coins", "kr") goes after the number, with a space; $, €, R$, 🧠… go in front. */
export const wordSymbol = (sym: string) => /^\p{L}+\.?$/u.test(sym.trim());

/**
 * The points symbol on its own (the "$" tag on the leader's glow in a round whose big number is a token): the game's
 * symbol trimmed, a word as itself ("pts", "coins"), "pts" for none.
 */
export const pointsTag = (sym: string): string => sym.trim() || 'pts';

/** The digits with the game's points symbol in its place, and "−" in front for less than zero. */
function withSymbol(n: number, digits: string, sym: string): string {
  return (n < 0 ? '−' : '') + (wordSymbol(sym) ? `${digits} ${sym.trim()}` : sym + digits);
}

/** "−$200", "$1,000", "350 pts"-style formatting with the game's points symbol. */
export function formatPoints(n: number, sym: string): string {
  return withSymbol(n, Math.abs(n).toLocaleString(), sym);
}

/**
 * Points shortened for a narrow spot ("$1.2M", "−3.4B pts"): cut down, never rounded up, so a score shown is never more
 * than the real one. Under `from` (10,000) it's the whole number; `digits` after the point at most ("$1K" with 0).
 */
export function compactPoints(n: number, sym: string, from = 10_000, digits = 1): string {
  if (Math.abs(n) < from) return formatPoints(n, sym);
  const opts = { notation: 'compact', maximumFractionDigits: digits, roundingMode: 'trunc' } as Intl.NumberFormatOptions;
  return withSymbol(n, Math.abs(n).toLocaleString(undefined, opts), sym);
}

/** A version-1 game (Jeopardy Builder): board rounds without a mode, and Final Jeopardy kept apart. */
interface GameV1 extends Omit<Game, 'version' | 'rounds'> {
  version: 1;
  rounds: Omit<BoardRound, 'mode'>[];
  final?: Partial<Omit<FinalRound, 'id' | 'mode'>> & { enabled?: boolean };
}

/**
 * Version 1 → 2: rounds get a mode, and an enabled Final Jeopardy becomes the last round. A disabled one is dropped
 * when there's nothing in it; one with a category, a question or an answer written is kept, so nothing written is lost.
 */
function migrateV1(data: GameV1): Game {
  const { final, ...rest } = data;
  const rounds: Round[] = objects<Omit<BoardRound, 'mode'>>(data.rounds).map((r) => ({ ...r, mode: 'board' }) as BoardRound);
  const off = !!final && final.enabled === false;
  const written =
    !!final && ((typeof final.category === 'string' && !!final.category.trim()) || slideWritten(final.questionSlide) || slideWritten(final.answerSlide));
  if (final && (!off || written)) {
    rounds.push({
      ...newFinalRound(),
      name: final.name?.trim() || 'Final Jeopardy!',
      category: final.category ?? '',
      questionSlide: final.questionSlide ?? textSlide(),
      answerSlide: final.answerSlide ?? textSlide(),
      timerSeconds: final.timerSeconds || 30,
      // A stable id, so a game in progress saved with this game can find its final round again.
      id: FINAL_V1_ROUND_ID,
      // (Its players at 0 or less always played it, whatever the old game setting said: as ⚖ Game rules say now.)
      allowNonPositive: true,
      ...(off ? { wasOff: true } : {}),
    } as FinalRound);
  }
  return { ...rest, version: 2, rounds } as Game;
}

/** Does this (unchecked) slide have anything on it: text, a picture, a video or a sound, or a background picture? */
function slideWritten(s: unknown): boolean {
  if (!isObj(s)) return false;
  const els = Array.isArray(s.elements) ? s.elements.filter(isObj) : [];
  return els.some((e) => (e.kind === 'text' ? typeof e.text === 'string' && !!e.text.trim() : !!e.kind)) || (isObj(s.background) && !!s.background.image);
}

/** The id the v1 → v2 conversion gives Final Jeopardy (see migrateSession). */
export const FINAL_V1_ROUND_ID = 'final-v1';

/** Convert older saved games and fill in fields added later, so every saved game keeps loading. */
export function migrateGame(input: Game): Game {
  const data = (input as unknown as { version?: number }).version === 2 ? input : migrateV1(input as unknown as GameV1);
  const d = newGame();
  const g = { ...d, ...data } as Game;
  g.version = GAME_VERSION;
  // (A round that isn't an object at all, like a null in the list, is dropped.)
  g.rounds = objects<Round>(data.rounds).map((r) => (r.mode ? r : ({ ...(r as object), mode: 'board' } as BoardRound)));
  g.settings = { ...d.settings, ...(data.settings ?? {}) };
  // The question on the answer slide is on in a new game and off in a game saved before it (or with it off): only a
  // file that had it on keeps it. A stream with nothing else in it goes.
  const stream: NonNullable<GameSettings['stream']> = isObj(data.settings?.stream) ? { ...data.settings.stream } : {};
  if (stream.questionOnAnswer !== true) delete stream.questionOnAnswer;
  if (Object.keys(stream).length) g.settings.stream = stream;
  else delete g.settings.stream;
  // A pass is final in a new game, and can be taken back in a game saved before the rule (or with it off).
  if (!isObj(data.settings) || data.settings.passFinal !== true) delete g.settings.passFinal;
  // "0 or less can play the final round" was a game setting, then each Final's tick (allowNonPositive): now a Final's
  // own rule says it only to sit them out (or let them play whatever the Classic Final says). A tick that let them
  // play goes by ⚖ Game rules (they play unless the Classic Final is on); one that didn't sits them out, as before.
  const old = g.settings as GameSettings & { finalAllowNonPositive?: boolean; pickerFollowsAward?: boolean };
  for (const r of g.rounds) {
    if (!isFinal(r)) continue;
    const was = r as FinalRound & { allowNonPositive?: boolean };
    const allowed = was.allowNonPositive ?? old.finalAllowNonPositive;
    if (allowed === false && was.nonPositive === undefined) was.nonPositive = 'sit';
    delete was.allowNonPositive;
  }
  delete old.finalAllowNonPositive;
  // "Player who gets points picks next" was a tick (pickerFollowsAward): off is the pick staying put; on, the default.
  if (old.pickerFollowsAward === false && old.picker === undefined) old.picker = 'stay';
  delete old.pickerFollowsAward;
  // "Items held only" on the plates (before tokens): the counters were off the plates and the items on. Each token has
  // its own tick now: the counters' go (the items become tokens on the plates: migrateTokens).
  if ((g.settings as { plates?: unknown }).plates === 'items') {
    for (const f of objects<StatField>(g.statFields)) delete f.onPlates;
    delete g.settings.plates;
  }
  // Buzzers are phones only now: buzzing from this computer's keys (and the audience window's buzz keys) is gone.
  const buzzOld = g.settings as GameSettings & { buzzKeys?: string; buzzFrom?: string };
  delete buzzOld.buzzKeys;
  delete buzzOld.buzzFrom;
  // Files with an id, the first of each (items show a file by its id), each with a name.
  const mediaIds = new Set<Id>();
  g.media = objects<MediaRef>(data.media).filter((m) => typeof m.id === 'string' && m.id && !mediaIds.has(m.id) && mediaIds.add(m.id));
  for (const m of g.media) if (typeof m.name !== 'string') m.name = m.id;
  // Links only ever point at web pages (a hand-edited game must not smuggle in javascript: or file:).
  for (const m of g.media) {
    if (m.url !== undefined && !isWebUrl(m.url)) delete m.url;
    if (m.source !== undefined && !isWebUrl(m.source)) delete m.source;
  }
  dedupeMediaNames(g.media);
  g.audio ??= {};
  // A sound switched off used to be '' in its place (forgetting its file): now it's in soundsOff.
  for (const [k, v] of Object.entries(g.audio) as [keyof GameAudio, string | undefined][])
    if (v === '') {
      delete g.audio[k];
      (g.soundsOff ??= {})[k] = true;
    }
  g.wheels ??= [];
  g.dice ??= [];
  g.theme = { ...d.theme, ...(isObj(data.theme) ? data.theme : {}) };
  // Where the theme came from is the game's own (an older game has none: the Theme page matches it instead).
  if (!isObj(data.theme) || !data.theme.source) delete g.theme.source;
  repairTheme(g.theme);
  g.settings.roundIntro = { ...d.settings.roundIntro, ...(data.settings?.roundIntro ?? {}) };
  // (Saved before one plates model: repairGame converts it, once its tokens are. Told by the file's own marker: a new
  // game's is in `g` from newGame. Left in its place, undefined, so a game loaded twice keeps its keys' order.)
  if (typeof (data as { platesVersion?: unknown }).platesVersion !== 'number') g.platesVersion = undefined;
  repairGame(g);
  migrateOutcomes(g);
  // (Saved with tokens and one plates model now: a file from a later version is saved as this one has it.)
  g.tokensVersion = TOKENS_VERSION;
  g.platesVersion = PLATES_VERSION;
  return g;
}

/** The version of the plates this app writes (Game.platesVersion). */
export const PLATES_VERSION = 1;

/** Where a stat showed in games saved before one plates model: 'hud' was on the stats strip (RPG and board game rounds). */
export type LegacyAudience = StatField['audience'] | 'hud';

/**
 * A game saved before one plates model (no `platesVersion`; migrateGame), its tokens converted: the stats strip's own
 * "Shows" choice ('hud') goes, and every round shows what it showed (docs/CONSOLIDATION-SPEC.md F.4.5).
 * - A stat on the strip ('hud') is everyone's ('sheet'): a number or Yes/no keeps its On the plates tick; text and tags,
 *   which the thin plates can't draw, are ticked (only the cards show them).
 * - Then each RPG and board game round with no plates of its own whose cards showed other tokens and stats than its
 *   ticks now say gets those as its own list (ThisRound's rules › The plates show: Only these), in the game's order: the
 *   players' ones on the strip, and the game's and opponents' ticked ones (not with "Nothing but the score"). An empty
 *   list stays a list, never 'none': a token the host shows with 👁 still comes. A quiz round's plates and the Final's
 *   read the ticks as they did.
 */
function migratePlates(g: Game): void {
  const fields = g.statFields ?? [];
  const everyone = (f: StatField) => (f.audience as LegacyAudience) === 'hud' || f.audience === 'sheet';
  const drawn = (f: StatField) => f.type === 'number' || f.type === 'checkbox';
  const none = g.settings.plates === 'none';
  // What the cards showed: the players' strip stats, then (with plates to show) the game's and opponents' ticked tokens.
  const strip = fields.filter((f) => everyone(f) && (f.owner ? !none && !!f.onPlates && drawn(f) : (f.audience as LegacyAudience) === 'hud'));
  for (const f of fields) {
    if ((f.audience as LegacyAudience) !== 'hud') continue;
    f.audience = 'sheet';
    if (!f.owner && !drawn(f)) f.onPlates = true;
  }
  // What they'd show now: the ticks, or nothing.
  const ticked = none ? [] : fields.filter((f) => everyone(f) && !!f.onPlates);
  const same = strip.length === ticked.length && strip.every((f) => ticked.includes(f));
  if (same) return;
  for (const r of g.rounds) {
    if (r.mode !== 'rpg' && r.mode !== 'boardgame') continue;
    const own = r as RoundRules;
    if (own.plates === undefined) own.plates = strip.map((f) => f.id);
  }
}

// ---------- Tokens: games saved before them (items and currency ticks) ----------

/** The version of tokens this app writes (Game.tokensVersion). */
export const TOKENS_VERSION = 1;

/**
 * What converting a game saved before tokens worked out, for its show (migrateSession): what the show's items and gold
 * piles are now. Kept with the converted game (tokenNote).
 */
export interface TokenNote {
  /** The game was saved before tokens (it had items, currency ticks, gold piles or buttons that gave items). */
  legacy: boolean;
  /** Items that had a stat's id, by that id: their token's own one. */
  remap: Record<Id, Id>;
  /** The stats the game had then (a gold pile named one of these, else it gave the first currency). */
  stats: Id[];
  /** The first currency then: what a gold pile naming no stat (or one gone) gave. None: such a pile gives nothing. */
  gold?: Id;
}

const tokenNotes = new WeakMap<Game, TokenNote>();

/**
 * What migrateGame worked out converting this game (the very object it returned; undefined for any other): a show saved
 * with it reads it (migrateSession).
 */
export const tokenNote = (game: Game): TokenNote | undefined => tokenNotes.get(game);

type OldStat = StatField & { currency?: unknown };

/** Before tokens, the first currency: the first number stat each player had their own of, ticked "Spent in shops". */
const firstCurrency = (fields: OldStat[]): OldStat | undefined => fields.find((f) => f.type === 'number' && !f.owner && !!f.currency);

/**
 * What a shop charged before tokens: 'score' points; else the number stat each player had their own of it named; else
 * the first currency; else points (as toolset.ts shopCurrency did then).
 */
function oldShopCurrency(fields: OldStat[], shop: Shop): Id {
  if (shop.currency === 'score') return 'score';
  const f = fields.find((x) => x.id === shop.currency && x.type === 'number' && !x.owner) ?? firstCurrency(fields);
  return f ? f.id : 'score';
}

/**
 * A button as saved before tokens, put right in place: giving or taking an item gives or takes that many of its token
 * (`remap`: items with a stat's id, see TokenNote). Anything else stays as it is.
 */
export function tokenAction(a: unknown, remap: Record<Id, Id>): boolean {
  if (!isObj(a) || a.do !== 'item') return false;
  const item = typeof a.item === 'string' ? a.item : '';
  const n = Math.max(1, Math.round(Number(a.qty)) || 1);
  const take = a.op === 'take';
  delete a.item;
  delete a.qty;
  Object.assign(a, { do: 'stat', field: remap[item] ?? item, op: 'add', amount: take ? -n : n });
  return true;
}

/** A list of buttons (anything else: none), each put right as tokenAction does. Whether any was changed. */
export const tokenActions = (v: unknown, remap: Record<Id, Id>): boolean => Array.isArray(v) && v.map((a) => tokenAction(a, remap)).includes(true);

// ---------- When it lands: games saved before a slice's score effect and countdown were in its list ----------

/** An old score effect as saved, if it's one the app knows with numbers it can use (else none: it's dropped). */
function savedScoreAction(v: unknown): ScoreAction | undefined {
  if (!isObj(v)) return undefined;
  const num = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
  switch (v.kind) {
    case 'addPoints':
    case 'setScore':
      return num(v.amount) ? { kind: v.kind, amount: v.amount } : undefined;
    case 'addRollTimes':
      return num(v.multiplier) ? { kind: 'addRollTimes', multiplier: v.multiplier } : undefined;
    case 'multiplyScore':
      return num(v.factor) ? { kind: 'multiplyScore', factor: v.factor } : undefined;
    case 'steal':
      return v.amount === 'all' ? { kind: 'steal', amount: 'all' } : num(v.amount) ? { kind: 'steal', amount: Math.abs(v.amount) } : undefined;
    case 'swapScores':
      return { kind: 'swapScores' };
  }
  return undefined;
}

/**
 * A score card that does `e` (a slice's or face's Score action, Host confirms as a card): plain points as its points,
 * anything else as its effect, with 0 points (an older app reads a harmless "+$0"). No Who: it's for whoever the spin
 * or roll was for.
 */
export function scoreCardAction(e: ScoreAction, id: Id = newId()): Extract<Action, { do: 'score' }> {
  return e.kind === 'addPoints' ? { id, do: 'score', amount: e.amount, card: true } : { id, do: 'score', amount: 0, card: true, effect: e };
}

/**
 * A wheel slice, die face or dice total's outcome saved before When it lands, put right in place: its score effect
 * becomes the first action (a card the host confirms: plain points as points, anything else as its effect, for whoever
 * the spin was for), its countdown the next (⏱️ Start N s), then its buttons as they were. Both old fields go, so a
 * second run finds nothing to do. Whether it changed.
 */
export function outcomeToList(o: unknown): boolean {
  if (!isObj(o) || (!('scoreAction' in o) && !('timerSeconds' in o))) return false;
  const first: Action[] = [];
  const effect = savedScoreAction(o.scoreAction);
  if (effect) first.push(scoreCardAction(effect));
  const secs = o.timerSeconds;
  if (typeof secs === 'number' && Number.isFinite(secs) && secs > 0) first.push({ id: newId(), do: 'timer', seconds: Math.max(1, Math.round(secs)) });
  delete o.scoreAction;
  delete o.timerSeconds;
  if (first.length) o.actions = [...first, ...(Array.isArray(o.actions) ? o.actions : [])];
  return true;
}

/** Every wheel slice's, die face's and dice total's outcome in a game, each moved as outcomeToList does. */
function migrateOutcomes(g: Game): void {
  const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
  for (const w of g.wheels) for (const sg of list(w.segments)) outcomeToList(sg);
  for (const d of g.dice) {
    for (const die of list(d.dice)) if (isObj(die)) for (const f of list(die.customFaces)) outcomeToList(f);
    for (const t of list(d.totalOutcomes)) if (isObj(t)) outcomeToList(t.outcome);
  }
}

/**
 * A wheel or dice overlay a show saved by an older version left open (SavedPlay.overlay), put right in place for `game`
 * (as migrateGame returned it): its slices' and faces' copies (not the game's) get their score effect and countdown in
 * their lists (outcomeToList: its old score card keeps its key, so one dealt with stays dealt with), and the buttons
 * they carry give or take tokens, with the same remapped ids as the game's. Already put right: nothing changes.
 */
export function migrateOverlay(overlay: unknown, game: Game): void {
  if (!isObj(overlay)) return;
  // (The standings over a wheel or dice: the tool under them comes back with N or S.)
  if (isObj(overlay.under)) migrateOverlay(overlay.under, game);
  const remap = tokenNote(game)?.remap ?? {};
  const outcomes = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
  const lists: unknown[] = [
    ...outcomes(overlay.segments),
    ...outcomes(overlay.base),
    ...outcomes(overlay.pool),
    ...outcomes(overlay.extra).flatMap((w) => (isObj(w) ? [...outcomes(w.segments), ...outcomes(w.pool), ...outcomes(w.base)] : [])),
  ];
  const preset = overlay.preset;
  if (isObj(preset)) {
    for (const d of outcomes(preset.dice)) if (isObj(d)) lists.push(...outcomes(d.customFaces));
    for (const t of outcomes(preset.totalOutcomes)) if (isObj(t)) lists.push(t.outcome);
  }
  // (A roll already made keeps its own copies of what its faces and its total do: the host's card runs those.)
  const roll = overlay.roll;
  if (isObj(roll)) {
    for (const d of outcomes(roll.dice)) if (isObj(d)) lists.push(d.face);
    lists.push(roll.totalOutcome);
  }
  for (const o of lists)
    if (isObj(o)) {
      outcomeToList(o);
      tokenActions(o.actions, remap);
    }
}

/**
 * An object on an RPG screen as saved before tokens, put right in place: a pile of gold is a pile of the token it gave
 * (the stat it named, else the first currency; none: a pile that gives nothing), an item pile names its token, and its
 * buttons give and take tokens.
 */
export function tokenObject(el: unknown, note: Pick<TokenNote, 'remap' | 'stats' | 'gold'>): boolean {
  if (!isObj(el) || !isObj(el.role)) return false;
  const role = el.role as Record<string, unknown>;
  const changed = tokenActions(role.actions, note.remap);
  if (role.class === 'item' && typeof role.item === 'string' && note.remap[role.item]) role.item = note.remap[role.item];
  if (role.class !== 'currency') return changed;
  const token = typeof role.field === 'string' && note.stats.includes(role.field) ? role.field : note.gold;
  const qty = typeof role.amount === 'number' && Number.isFinite(role.amount) ? role.amount : 0;
  delete role.field;
  delete role.amount;
  delete role.item;
  role.class = 'item';
  if (token) role.item = token;
  role.qty = qty;
  if (!token) role.nothing = true;
  return true;
}

/** Every button list a game has (as refs.ts allActions walks them), as saved: not checked. */
function actionListsIn(g: Game): unknown[] {
  const lists: unknown[] = [];
  const objs = (v: unknown): Record<string, unknown>[] => (Array.isArray(v) ? v.filter(isObj) : []);
  for (const f of objs(g.statFields)) lists.push(f.onUse);
  for (const w of objs(g.wheels)) for (const sg of objs(w.segments)) lists.push(sg.actions);
  for (const d of objs(g.dice)) {
    for (const die of objs(d.dice)) for (const f of objs(die.customFaces)) lists.push(f.actions);
    for (const t of objs(d.totalOutcomes)) lists.push(isObj(t.outcome) ? t.outcome.actions : undefined);
  }
  for (const r of objs(g.rounds)) {
    if (r.mode === 'boardgame') lists.push(...savedBoardLists(r));
    if (r.mode === 'board') {
      if (Array.isArray(r.rowOnRight)) lists.push(...r.rowOnRight);
      for (const c of objs(r.categories)) {
        lists.push(c.onRight);
        for (const cl of objs(c.clues)) lists.push(cl.onRight);
      }
    }
  }
  return lists;
}

/** Every object on every screen (every look) of every world, as saved. */
function worldObjectsIn(g: Game): unknown[] {
  const out: unknown[] = [];
  for (const w of g.worlds ?? [])
    for (const m of w.maps) for (const sc of m.screens) for (const sl of [sc.slide, ...(sc.variants ?? []).map((v) => v.slide)]) out.push(...sl.elements);
  return out;
}

/**
 * A game saved before tokens, made one with tokens (tokens spec §9; each step only acts on what it finds, so a second
 * pass changes nothing). Run by repairGame once the lists have an id each and the stats are put right:
 * 1. shops charge what they charged then, pinned (while the currency ticks are still there);
 * 2. each item becomes a number token with its id, after the counters (one with a stat's id gets its own);
 * 3. buttons that gave or took items give or take tokens;
 * 4. gold piles become token piles;
 * 5. the currency ticks go.
 * (Items held only on the plates went in migrateGame.)
 */
function migrateTokens(g: Game): TokenNote {
  const fields = (g.statFields ?? []) as OldStat[];
  const ticked = fields.some((f) => f.currency !== undefined);
  const note: TokenNote = { legacy: ticked || g.items !== undefined, remap: {}, stats: fields.map((f) => f.id), gold: firstCurrency(fields)?.id };
  if (ticked) for (const s of g.shops ?? []) s.currency = oldShopCurrency(fields, s);
  if (g.items !== undefined) {
    const taken = new Set(note.stats);
    const tokens = g.items.map((it) => {
      let id = it.id;
      for (let n = 1; taken.has(id); n++) id = `${it.id}_item${n > 1 ? n : ''}`;
      if (id !== it.id) note.remap[it.id] = id;
      taken.add(id);
      return itemToken(it, id);
    });
    for (const s of g.shops ?? []) for (const x of objects<{ item: Id }>(s.stock)) if (note.remap[x.item]) x.item = note.remap[x.item];
    g.statFields = [...fields, ...tokens];
    delete g.items;
  }
  for (const list of actionListsIn(g)) if (tokenActions(list, note.remap)) note.legacy = true;
  for (const el of worldObjectsIn(g)) if (tokenObject(el, note)) note.legacy = true;
  for (const f of fields) delete f.currency;
  return note;
}

/**
 * An item as a token: a count with the item's id, picture, words, price, worn look and Use, starting at 0 (never below);
 * seen on the player sheet and the plates, as items were (a secret one: host only). Worn gear is kept when used, as it
 * was. (Stacking goes: a count is a count.)
 */
function itemToken(it: ItemDef, id: Id): StatField {
  const t: StatField = {
    id,
    name: typeof it.name === 'string' ? it.name : '',
    type: 'number',
    start: 0,
    min: 0,
    audience: it.secret ? 'hidden' : 'sheet',
    ...(it.secret ? {} : { onPlates: true as const }),
    spendCost: it.wearable ? 0 : 1,
  };
  for (const k of ['price', 'icon', 'description', 'hostNotes', 'wearable', 'onUse'] as const) if (it[k] !== undefined) Object.assign(t, { [k]: it[k] });
  return t;
}

/** Most players a game can have (the stats strip and the player list stay readable). */
export const MAX_PLAYERS = 20;

/**
 * "Most players" as it can be: a whole number from 1 to MAX_PLAYERS, never below the `players` already listed (up to
 * MAX_PLAYERS). Anything that isn't a number is the default 8.
 */
export function mostPlayers(n: unknown, players = 0): number {
  const want = typeof n === 'number' && Number.isFinite(n) ? Math.round(n) : 8;
  return Math.min(MAX_PLAYERS, Math.max(1, players, want));
}

/** A clue countdown typed in (seconds): a whole number of at least 1, or null for none (blank, 0, not a number). */
export function countdownSeconds(text: string): number | null {
  const n = Math.round(Number(text));
  if (text.trim() === '' || !Number.isFinite(n) || n === 0) return null;
  return Math.max(1, n);
}

/**
 * A clue's own countdown typed in (seconds): null when blank (the game's default plays), 0 for none, else a whole
 * number of at least 1.
 */
export function clueCountdown(text: string): number | null {
  if (text.trim() === '') return null;
  const n = Number(text);
  if (!Number.isFinite(n)) return null;
  return Math.round(n) === 0 ? 0 : Math.max(1, Math.round(n));
}

/** Most points the host can give or set at once (either way): past it, numbers lose their last digits. */
export const MAX_POINTS = 1_000_000_000_000;

/** A wager goes up to the player's score, or at least this much (games that don't say: GameSettings.wagerFloor). */
export const WAGER_FLOOR = 2000;

/** The game's wager rule: the most a player whose score is less can wager (GameSettings.wagerFloor). */
export function wagerFloor(s: GameSettings): number {
  const n = s.wagerFloor;
  return typeof n === 'number' && Number.isSafeInteger(n) && n >= 0 && n <= MAX_POINTS ? n : WAGER_FLOOR;
}

/** An amount of points typed by the host: whole, within ±MAX_POINTS; null when it isn't a number. */
export function wholePoints(n: number | null | undefined): number | null {
  if (typeof n !== 'number' || !Number.isFinite(n)) return null;
  return Math.min(MAX_POINTS, Math.max(-MAX_POINTS, Math.round(n)));
}

/**
 * Points typed as text by the host (as wholePoints): "1,000", "$500", "−$200", "–200" (a dash pasted from a chat) or
 * "500 pts." read too. Null when there's no number in it, or a short form ("1.5K", "10 k", "2M") that would read as far
 * less than meant.
 */
export function typedPoints(text: string): number | null {
  // (A word symbol may end in a period, "pts." or "kr.": not part of the number.)
  const t = text
    .replace(/[\s,_]/g, '')
    .replace(/[−–—]/g, '-')
    .replace(/(\p{L})\.$/u, '$1');
  if (t === '') return null;
  if (Number.isFinite(Number(t))) return wholePoints(Number(t));
  // (A letter right after K, M or B makes it a word, "5 kr" or "500 Kč", not a thousand or a million.)
  if (/\d\s*[kmb](?!\p{L})/iu.test(text.replace(/[,_]/g, ''))) return null;
  // A sign, a symbol in front ("$", "€"), the number, then a word after it ("pts") or a symbol.
  const m = /^(-?)[^\d.-]*(-?)(\d+(?:\.\d+)?)[^\d.]*$/.exec(t);
  return m ? wholePoints((m[1] || m[2] ? -1 : 1) * Number(m[3])) : null;
}

/** Most a tile (or a row of tiles) can be worth: past it, scores stop reading on screen. */
export const MAX_TILE_VALUE = 1_000_000_000;

/**
 * A clue's own value (or a row's) typed in: null when blank (the row's value) or not a number, else a whole number from
 * 0 to MAX_TILE_VALUE.
 */
export function clueValueTyped(text: string): number | null {
  const n = Number(text);
  return text.trim() === '' || !Number.isFinite(n) ? null : Math.min(MAX_TILE_VALUE, Math.max(0, Math.round(n)));
}

// ---------- Hand-edited games ----------
// A game edited by hand can miss parts the app needs (a player's color, a board's values, a slide's elements…). The
// ones that have an obvious fill are filled in place; a game that's whole is left exactly as it is.

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
/** The objects in a list (anything else in it is dropped); not a list: none. */
function objects<T>(v: unknown): T[] {
  if (!Array.isArray(v)) return [];
  return (v.every(isObj) ? v : v.filter(isObj)) as T[];
}
const fixId = (o: { id: Id }) => (typeof o.id === 'string' && o.id ? o.id : (o.id = newId()));
/**
 * fixId, and a new id for one already `seen`: a round or category pasted twice, "q1" in every category. (A repeat
 * would play, or show, as the first: playing one tile would use up the other.)
 */
function ownId(o: { id: Id }, seen: Set<Id>): void {
  fixId(o);
  if (seen.has(o.id)) o.id = newId();
  seen.add(o.id);
}
/**
 * The objects in a list, an id of its own each in it (a copy made by hand gets a new one; the first keeps its own, so
 * what points at it still does).
 */
/**
 * 🎁 A question reward's actions as saved: counters added to (whole numbers) and items given (at least 1), each with an
 * id of its own and no `who` (it's whoever got it right). Other kinds go. Not a list: undefined. (A counter or item
 * deleted since stays named: the checklist says so, and judging skips it.)
 */
function rewardList(v: unknown): Action[] | undefined {
  if (!Array.isArray(v)) return undefined;
  const list = ownIds<Action>(
    v.filter((a) => isObj(a) && ((a.do === 'stat' && (a.op === undefined || a.op === 'add')) || (a.do === 'item' && (a.op === undefined || a.op === 'give')))),
  );
  for (const a of list) {
    if (a.do === 'stat') {
      a.op = 'add';
      a.amount = Math.round(Number(a.amount)) || 0;
      if (typeof a.field !== 'string') a.field = '';
      delete a.who;
    } else if (a.do === 'item') {
      a.op = 'give';
      a.qty = Math.max(1, Math.round(Number(a.qty)) || 1);
      if (typeof a.item !== 'string') a.item = '';
      delete a.who;
    }
  }
  return list;
}

/** A board's 🎁 row rewards as long as its rows (cut or padded with holes), and gone when no row has any. */
export function fitRowOnRight(round: BoardRound): void {
  if (!round.rowOnRight) return;
  const list = round.values.map((_, i) => (round.rowOnRight?.[i]?.length ? round.rowOnRight[i] : undefined));
  if (list.some((l) => l !== undefined)) round.rowOnRight = list;
  else delete round.rowOnRight;
}

function ownIds<T extends { id: Id }>(v: unknown): T[] {
  const list = objects<T>(v);
  const seen = new Set<Id>();
  for (const o of list) ownId(o, seen);
  return list;
}
/** An RPG screen's slide (or one of its looks'): as any slide's, and each object's buttons (its old Talk and Shop in them). */
function repairScreenSlide(s: unknown): Slide {
  const slide = repairSlide(s);
  for (const el of slide.elements) {
    repairScreenCover(el);
    if (!isObj(el.role)) continue;
    objectButtons(el);
    if (el.role.ownWords !== undefined && el.role.ownWords !== true) delete el.role.ownWords;
    if (el.role.actions !== undefined) el.role.actions = ownIds<Action>(el.role.actions);
  }
  return slide;
}

/**
 * An RPG object saved before its Leads to, 💬 Talk and 🛒 Shop were buttons (`role.to` and `role.arrive`, `role.dialogue`,
 * `role.shop`): they become the first entries of its Buttons list, 🚪 Go to a screen (for the party here, at its Arrive
 * at: on a doorway, its way through) then 💬 Talk (a 🪧 Show a slide marked `talk`) then 🛒 Open a shop, unless the list
 * already opens that shop (no second 🛒), and the keys go. A Go to a screen is made even beside one to the same screen
 * (the two may differ in Who and arrival), and an `arrive` with no screen to go to is dropped. On every kind of object
 * (play showed Talk on any; a stale `to` on a character becomes a plain button). Their ids come from the object's
 * (`<id>-go`, `<id>-talk`, `<id>-shop`; a new one if the list has that id already), so the same object moved in the game,
 * in a show's added objects and in its steps' snapshots gets the same ids. Returns whether it changed it: a second run
 * finds none of the keys.
 */
export function objectButtons(el: unknown): boolean {
  if (!isObj(el) || !isObj(el.role)) return false;
  const role = el.role;
  if (!('dialogue' in role) && !('shop' in role) && !('to' in role) && !('arrive' in role)) return false;
  const list: unknown[] = Array.isArray(role.actions) ? role.actions : [];
  const taken = new Set(list.flatMap((a) => (isObj(a) && typeof a.id === 'string' ? [a.id] : [])));
  const idFor = (own: string) => (taken.has(own) ? newId() : own);
  const elId = typeof el.id === 'string' ? el.id : newId();
  const first: Action[] = [];
  // (Who: the party here, written as the editor's own new entry writes it: with none, it would ask who it's for.)
  const to = role.to;
  if (isObj(to) && typeof to.map === 'string' && typeof to.screen === 'string')
    first.push({
      id: idFor(`${elId}-go`),
      do: 'move',
      to: { map: to.map, screen: to.screen },
      ...(typeof role.arrive === 'string' && role.arrive ? { arrive: role.arrive } : {}),
      who: 'party',
    });
  if (role.dialogue !== undefined && role.dialogue !== null)
    first.push({ id: idFor(`${elId}-talk`), do: 'popup', slide: repairSlide(role.dialogue), talk: true });
  const shop = role.shop;
  if (typeof shop === 'string' && shop && !list.some((a) => isObj(a) && a.do === 'shop' && a.shop === shop))
    first.push({ id: idFor(`${elId}-shop`), do: 'shop', shop });
  delete role.dialogue;
  delete role.shop;
  delete role.to;
  delete role.arrive;
  if (first.length) role.actions = [...first, ...list];
  return true;
}

/**
 * A screen object's look while it's hidden (🙈 Hidden in play): a numbered card or a blur, kept only on one made hidden
 * (`secret`, which an older version reads as gone). Gone is no cover at all, and a screen's cover is never 🏅 ranked.
 */
export function repairScreenCover(el: SlideElement): void {
  if (!el.cover) return;
  if (!el.secret || (el.cover.look !== 'card' && el.cover.look !== 'blur')) return void delete el.cover;
  delete el.cover.ranked;
}

/** More question slides (left out: just the one). Each needs an id of its own, and its parts what any slide needs. */
function repairExtraSlides(o: { extraSlides?: ExtraSlide[] }, ids: Set<Id>): void {
  if (o.extraSlides === undefined) return;
  const extra = objects<ExtraSlide>(o.extraSlides);
  if (!extra.length) return void delete o.extraSlides;
  if (extra !== o.extraSlides) o.extraSlides = extra;
  for (const sl of extra) {
    ownId(sl, ids);
    repairSlide(sl);
  }
}

// (No 'playing' on a tile: it's a Final's, or a wager tile's.)
const CARD_TO = new Set<unknown>(['giver', 'guesser', 'both', 'others', 'nobody', 'picker'] satisfies CardGoesTo[]);
const FINAL_CARD_TO = new Set<unknown>(['playing', 'nobody'] satisfies CardGoesTo[]);
const POINTS = new Set<unknown>(['game', 'none', 'all', 'custom'] satisfies PartnerPoints[]);

/**
 * A tile's or a Final's 🤫 cards: each with its own id and what a slide needs. One that goes to someone the app doesn't
 * know there goes to nobody (a damaged file never hands a card to someone the host didn't choose). A hint that isn't
 * text goes; a name that isn't text or is blank goes, and a long one is cut to CARD_NAME_MAX. A second card with the
 * same id as one `seen` (in the game) gets a new one (a card is sent by its id). More than MAX_CARDS are kept (validate
 * warns).
 */
function repairCards(h: { cards?: ClueCard[] }, goes: ReadonlySet<unknown>, seen: Set<Id>): void {
  if (h.cards === undefined) return;
  const cards = objects<ClueCard>(h.cards);
  if (!cards.length) return void delete h.cards;
  if (cards !== h.cards) h.cards = cards;
  for (const card of cards) {
    ownId(card, seen);
    repairSlide(card);
    if (!goes.has(card.to)) card.to = 'nobody';
    if (card.hint !== undefined && typeof card.hint !== 'string') delete card.hint;
    if (card.name !== undefined) {
      if (typeof card.name !== 'string' || !card.name.trim()) delete card.name;
      else if (card.name.length > CARD_NAME_MAX) card.name = card.name.slice(0, CARD_NAME_MAX);
    }
  }
}

/**
 * A ✍ clue's (or a Final's) multiple choices: not a list, none; each needs words (cut to CHOICE_MAX) and an id of its
 * own; ✔ Right only on the first marked; at most CHOICES_MAX. None left: none.
 */
function repairChoices(o: { choices?: Choice[] }): void {
  if (o.choices === undefined) return;
  const list = objects<Choice>(o.choices).filter((c) => typeof c.text === 'string');
  const seen = new Set<Id>();
  let right = false;
  for (const c of list) {
    if (typeof c.id !== 'string' || !c.id || seen.has(c.id)) c.id = newId();
    seen.add(c.id);
    if (c.text.length > CHOICE_MAX) c.text = c.text.slice(0, CHOICE_MAX);
    if (c.right !== true || right) delete c.right;
    else right = true;
  }
  if (list.length > CHOICES_MAX) list.length = CHOICES_MAX;
  if (!list.length) delete o.choices;
  else if (list.length !== o.choices.length || list.some((c, i) => c !== o.choices![i])) o.choices = list;
}

/**
 * A partner clue's rules (partner-clues spec §18.5), and its cards (repairCards). Rules that aren't an object are
 * dropped; a partner clue with none plays Describe it.
 */
function repairPartner(cl: Clue, ids: Set<Id>): void {
  repairCards(cl, isWagerTile(cl) ? FINAL_CARD_TO : CARD_TO, ids);
  if (cl.partner !== undefined && !isObj(cl.partner)) delete cl.partner;
  const p = cl.partner;
  if (!p) {
    if (cl.type === 'partner') cl.partner = gameRules('describe');
    return;
  }
  if (!Object.hasOwn(PARTNER_GAMES, p.game)) p.game = 'custom';
  if (p.giver !== 'partner' && p.giver !== 'picker') p.giver = 'partner';
  // Each share a number within ±MAX_SHARE% (one missing: the game's).
  const preset = PARTNER_GAMES[p.game];
  for (const k of ['got', 'missed'] as const) {
    const share = isObj(p[k]) ? p[k] : (p[k] = { ...preset[k] });
    for (const role of ['giver', 'guesser'] as const) {
      const n = share[role];
      const fixed = typeof n === 'number' && Number.isFinite(n) ? Math.min(MAX_SHARE, Math.max(-MAX_SHARE, n)) : preset[k][role];
      if (fixed !== n) share[role] = fixed;
    }
  }
  for (const k of ['includePicker', 'partnerSafe', 'typeGuess', 'steal'] as const) if (p[k] !== undefined && typeof p[k] !== 'boolean') delete p[k];
  if (p.points !== undefined && !POINTS.has(p.points)) delete p.points;
  if (p.sides !== undefined && (!PARTNER_SIDES.includes(p.sides) || p.sides === 'one')) delete p.sides;
  if (p.sideCount !== undefined) {
    const n = typeof p.sideCount === 'number' && Number.isFinite(p.sideCount) ? Math.round(p.sideCount) : NaN;
    if (Number.isNaN(n)) delete p.sideCount;
    else p.sideCount = Math.min(SIDE_COUNT_MAX, Math.max(2, n));
  }
  if (p.sideScore !== undefined && p.sideScore !== 'each' && p.sideScore !== 'split') delete p.sideScore;
  for (const k of ['buzz', 'race', 'together', 'answererOnly'] as const) if (p[k] !== undefined && p[k] !== true) delete p[k];
  if (p.race && !p.sides) delete p.race;
  if (p.wrong !== undefined) {
    if (typeof p.wrong !== 'number' || !Number.isFinite(p.wrong)) delete p.wrong;
    else p.wrong = Math.min(MAX_SHARE, Math.max(0, Math.round(p.wrong)));
  }
  if (p.rivals !== undefined && (p.rivals !== true || (p.sides !== 'everyone' && p.sides !== 'pick') || p.race)) delete p.rivals;
  if (p.words !== undefined) {
    if (!isObj(p.words)) delete p.words;
    else
      for (const role of ['giver', 'guesser'] as const) {
        const w = p.words[role];
        if (w === undefined) continue;
        if (typeof w !== 'string' || !w.trim()) delete p.words[role];
        else if (w.length > PART_WORD_MAX) p.words[role] = w.slice(0, PART_WORD_MAX);
      }
  }
}

/** A board's 🤝 partner clues wanted, and the game and card they're placed with: anything the app can't use goes. */
function repairPartnerTiles(r: BoardRound): void {
  const n = r.partnerCount;
  if (n !== undefined) {
    if (typeof n !== 'number' || !Number.isFinite(n) || n < 1) delete r.partnerCount;
    else if (n !== Math.min(PARTNER_COUNT_MAX, Math.floor(n))) r.partnerCount = Math.min(PARTNER_COUNT_MAX, Math.floor(n));
  }
  // Partner clues placed by hand count (as after an edit): the box opens saying as many as the board has.
  const placed = partnerTilesPlaced(r);
  if (placed > (r.partnerCount ?? 0)) r.partnerCount = Math.min(PARTNER_COUNT_MAX, placed);
  if (r.partnerGame !== undefined && !Object.hasOwn(PARTNER_GAMES, r.partnerGame)) delete r.partnerGame;
  if (r.partnerCardFrom !== undefined && r.partnerCardFrom !== 'answer' && r.partnerCardFrom !== 'empty') delete r.partnerCardFrom;
}

/** What a text item needs to be drawn: one that's missing (or not of its kind) is a new text box's. */
const TEXT_STYLE = [
  'font',
  'size',
  'weight',
  'italic',
  'underline',
  'uppercase',
  'color',
  'align',
  'vAlign',
  'lineHeight',
  'letterSpacing',
  'autoFit',
] as const;
const BOX = ['x', 'y', 'w', 'h', 'rotation', 'opacity', 'zIndex'] as const;

function repairSlide(s: unknown): Slide {
  if (!isObj(s)) return textSlide();
  const slide = s as unknown as Slide;
  if (!isObj(slide.background)) slide.background = {};
  const els = objects<SlideElement>(slide.elements);
  if (els !== slide.elements) slide.elements = els;
  const seen = new Set<Id>();
  for (const el of els) {
    ownId(el, seen);
    repairElement(el);
  }
  return slide;
}

/** One item on a slide (or put on the stage in play) as saved: its place, its words' look, its numbers and its cover. */
export function repairElement(el: SlideElement): void {
  // (Its place: a text box's, or the defaults below, as for one saved empty.)
  const fill = el.kind === 'text' ? newTextEl() : undefined;
  for (const k of BOX) if (el[k] === undefined) el[k] = fill?.[k] ?? NUMBER_DEFAULTS.find(([path]) => path === k)![1];
  if (el.kind === 'text') {
    if (typeof el.text !== 'string') el.text = el.text == null ? '' : String(el.text);
    const t = el as unknown as Record<string, unknown>;
    for (const k of TEXT_STYLE) if (typeof t[k] !== typeof fill![k]) t[k] = fill![k];
  }
  repairNumbers(el);
  repairCover(el);
  repairGives(el);
}

/**
 * What a 💠 Prize gives, written by hand: only a picture or a text box gives, a token by its id, a whole number of it (1
 * is left out). Whether the token exists is the checklist's to say (validate.ts prizeProblems), as a pile's is.
 */
export function repairGives(el: { kind?: unknown; gives?: unknown }): void {
  if (el.gives === undefined) return;
  const g = el.gives;
  if (!isObj(g) || typeof g.token !== 'string' || !g.token || (el.kind !== 'image' && el.kind !== 'text')) return void delete el.gives;
  if (g.qty === undefined) return;
  const n = Math.max(1, Math.round(Number(g.qty)) || 1);
  if (n > 1 && Number.isSafeInteger(n)) g.qty = n;
  else delete g.qty;
}

/** A cover written by hand: an unknown look is a card, a label isn't longer than COVER_LABEL_MAX; anything else isn't a cover. */
export function repairCover(el: { cover?: unknown }): void {
  if (el.cover === undefined) return;
  if (!isObj(el.cover)) return void delete el.cover;
  const c = el.cover as unknown as Cover;
  if (!COVER_LOOKS.includes(c.look)) c.look = 'card';
  if (c.label !== undefined) {
    const label = typeof c.label === 'string' ? c.label.trim().slice(0, COVER_LABEL_MAX) : '';
    if (label) c.label = label;
    else delete c.label;
  }
  if (c.color !== undefined && (typeof c.color !== 'string' || !c.color.trim())) delete c.color;
  if (c.ranked !== undefined && c.ranked !== true) delete c.ranked;
}

/** Number settings an older version saved as null (an Inspector field left empty) go back to their defaults. */
const NUMBER_DEFAULTS: [path: string, fallback: number][] = [
  ['x', 0],
  ['y', 0],
  ['w', 100],
  ['h', 100],
  ['rotation', 0],
  ['opacity', 1],
  ['zIndex', 0],
  ['size', 110],
  ['lineHeight', 1.2],
  ['letterSpacing', 0],
  ['strokeWidth', 0],
  ['radius', 0],
  ['stroke.width', 6],
  ['shadow.x', 0],
  ['shadow.y', 0],
  ['shadow.blur', 0],
  ['glow.blur', 20],
  ['background.padding', 24],
  ['background.radius', 16],
  ['entrance.delay', 0],
  ['entrance.duration', 0.6],
];
function repairNumbers(el: SlideElement): void {
  for (const [path, fallback] of NUMBER_DEFAULTS) {
    const keys = path.split('.');
    let o = el as unknown as Record<string, unknown>;
    for (const k of keys.slice(0, -1)) o = isObj(o[k]) ? (o[k] as Record<string, unknown>) : {};
    const last = keys[keys.length - 1];
    // Only a setting that's there: a missing optional one (an image's corners) stays missing.
    if (last in o && (typeof o[last] !== 'number' || !Number.isFinite(o[last]))) {
      if (o[last] === undefined) continue;
      o[last] = fallback;
    }
  }
}

function repairGame(g: Game): void {
  if (typeof g.title !== 'string') g.title = g.title == null ? 'Untitled Game' : String(g.title);
  if (!isObj(g.settings.roundIntro)) g.settings.roundIntro = newGame().settings.roundIntro;
  // A countdown is whole seconds, at least 1, or none (a hand-edited -5 would show "Start -5s").
  const secs = g.settings.defaultTimerSeconds;
  if (secs !== null) {
    const fixed = countdownSeconds(String(secs ?? ''));
    if (fixed !== secs) g.settings.defaultTimerSeconds = fixed;
  }
  if (g.settings.partnerSteal !== undefined && typeof g.settings.partnerSteal !== 'boolean') delete g.settings.partnerSteal;
  if (g.settings.ddShowWager !== undefined && g.settings.ddShowWager !== true) delete g.settings.ddShowWager;
  for (const k of ['missesFree', 'finalClassic'] as const) if (g.settings[k] !== undefined && g.settings[k] !== true) delete g.settings[k];
  // (Whoever scores picks next is the default, left out.)
  if (g.settings.picker !== undefined && (!PICKER_POLICIES.includes(g.settings.picker) || g.settings.picker === 'award')) delete g.settings.picker;
  if (g.settings.plates !== undefined && g.settings.plates !== 'none') delete g.settings.plates;
  if (g.settings.placement !== undefined) {
    const table = savedPlacement(g.settings.placement);
    if (table) g.settings.placement = table;
    else delete g.settings.placement;
  }
  if (typeof g.settings.currencySymbol !== 'string') g.settings.currencySymbol = '$';
  // (Left out, the game's wagers go up to at least WAGER_FLOOR.)
  if (g.settings.wagerFloor !== undefined && g.settings.wagerFloor !== wagerFloor(g.settings)) delete g.settings.wagerFloor;
  const players = objects<PlayerTemplate>(g.players);
  if (players !== g.players) g.players = players;
  const playerIds = new Set<Id>();
  players.forEach((p, i) => {
    ownId(p, playerIds);
    if (typeof p.name !== 'string') p.name = `Player ${i + 1}`;
    if (typeof p.color !== 'string' || !p.color) p.color = nextFreeColor(players.filter((o) => o !== p && typeof o.color === 'string').map((o) => o.color));
  });
  // "Most players" never below the players listed ("6/4 players"), and within what the app can show.
  const most = mostPlayers(g.settings.maxPlayers, players.length);
  if (most !== g.settings.maxPlayers) g.settings.maxPlayers = most;
  const rounds = objects<Round>(g.rounds);
  if (rounds !== g.rounds) g.rounds = rounds;
  // Rounds, categories, clues, their slides and cards: one id each in the whole game (tiles played, Find, undo places).
  const ids = new Set<Id>();
  for (const r of rounds) {
    ownId(r, ids);
    if (r.name != null && typeof r.name !== 'string') r.name = String(r.name);
    if (isBoard(r)) {
      const cats = objects<Category>(r.categories);
      if (cats !== r.categories) r.categories = cats;
      for (const c of cats) {
        ownId(c, ids);
        if (typeof c.title !== 'string') c.title = c.title == null ? '' : String(c.title);
        const clues = objects<Clue>(c.clues);
        if (clues !== c.clues) c.clues = clues;
        for (const cl of clues) {
          ownId(cl, ids);
          // (A number written as text, "500", is that number.)
          if (cl.value !== null && typeof cl.value !== 'number') cl.value = typeof cl.value === 'string' ? clueValueTyped(cl.value) : null;
          // A type the app doesn't know ("daily_double", "DD", "bonus"): a Daily Double's is one, any other a plain clue.
          if (!CLUE_TYPES.includes(cl.type)) cl.type = /daily|^dd$/i.test(String(cl.type ?? '').trim()) ? 'dailyDouble' : 'standard';
          // 💰 Everyone wagers. (Beside another type: an app from before it changed the type under it, by its Start, its
          // 🔀 Randomize or its Type box. The tile is a wager tile again. Before its cards, which go by it.)
          if (cl.wager !== undefined) {
            if (cl.wager !== true) delete cl.wager;
            else if (cl.type !== 'standard') cl.type = 'standard';
          }
          cl.questionSlide = repairSlide(cl.questionSlide);
          cl.answerSlide = repairSlide(cl.answerSlide);
          repairExtraSlides(cl, ids);
          repairPartner(cl, ids);
          repairChoices(cl);
          // (A 💰 wager tile never plays by it. Beside any other type it stays: a tile ticked No answer before 📽️ Just
          // slides was a Type.)
          if (cl.noAnswer !== undefined && (cl.noAnswer !== true || cl.wager)) delete cl.noAnswer;
          if (cl.hideValue !== undefined && cl.hideValue !== true) delete cl.hideValue;
          // 🎁 (null: none, the row's ignored; anything else not a list goes.)
          if (cl.onRight !== undefined && cl.onRight !== null) {
            const list = rewardList(cl.onRight);
            if (list) cl.onRight = list;
            else delete cl.onRight;
          }
        }
        // 🎁 (Never [], none: left out, so its tiles go by their rows'.)
        if (c.onRight !== undefined) {
          const list = rewardList(c.onRight);
          if (list?.length) c.onRight = list;
          else delete c.onRight;
        }
      }
      // Row values written as text ("100") are those numbers; none (or one that isn't a number): the usual 200, 400… for
      // as many rows as the board has.
      const typed = (v: unknown) => (typeof v === 'string' ? (clueValueTyped(v) ?? v) : v);
      if (Array.isArray(r.values) && r.values.some((v) => typeof v === 'string')) r.values = r.values.map(typed) as number[];
      if (!Array.isArray(r.values) || r.values.some((v) => typeof v !== 'number')) {
        const rows = Math.max(0, ...cats.map((c) => c.clues.length));
        r.values = Array.from({ length: rows || DEFAULT_VALUES.length }, (_, i) => (typeof r.values?.[i] === 'number' ? r.values[i] : (i + 1) * 200));
      }
      // A row for every category's clues (a longer category keeps them all: rows are added, going up as the last did),
      // and an empty tile wherever a shorter category has none, so every row has a tile in every column.
      const rows = Math.max(r.values.length, ...cats.map((c) => c.clues.length));
      while (r.values.length < rows) {
        const [a, b] = [r.values[r.values.length - 2] ?? 0, r.values[r.values.length - 1] ?? 0];
        r.values.push(b + (b > a ? b - a : 200));
      }
      for (const c of cats) while (c.clues.length < rows) c.clues.push({ ...newClue(), empty: true });
      // 🎁 One per row (a hole: none), never more rows of them than values.
      if (r.rowOnRight !== undefined) {
        const rowList: unknown[] = Array.isArray(r.rowOnRight) ? r.rowOnRight : [];
        r.rowOnRight = r.values.map((_, i) => rewardList(rowList[i]) ?? undefined);
        fitRowOnRight(r);
      }
      repairPartnerTiles(r);
    } else if (isFinal(r)) {
      r.questionSlide = repairSlide(r.questionSlide);
      r.answerSlide = repairSlide(r.answerSlide);
      repairExtraSlides(r, ids);
      repairCards(r, FINAL_CARD_TO, ids);
      if (typeof r.category !== 'string') r.category = r.category == null ? '' : String(r.category);
      if (typeof r.timerSeconds !== 'number' || !(r.timerSeconds >= 1)) r.timerSeconds = 30;
      if (r.phoneAnswersOff !== undefined && typeof r.phoneAnswersOff !== 'boolean') delete r.phoneAnswersOff;
      repairChoices(r);
    } else if (isSlides(r)) {
      r.questionSlide = repairSlide(r.questionSlide);
      repairExtraSlides(r, ids);
    } else if (isBoardGame(r)) {
      r.slide = repairSlide(r.slide);
      // (A copied space keeps the ways it had; a way to the first still goes to the first.)
      r.spaces = ownIds<BoardSpace>(r.spaces);
      for (const sp of r.spaces) {
        for (const k of ['onPass', 'onLand'] as const) if (sp[k] !== undefined) sp[k] = ownIds<Action>(sp[k]);
        // (A hidden look other than the blur, or one on a space that isn't secret, goes: a "?" tile.)
        if (sp.hiddenLook !== undefined && (sp.hiddenLook !== 'blur' || !sp.secret)) delete sp.hiddenLook;
      }
      if (r.selfRun !== undefined && r.selfRun !== true) delete r.selfRun;
      r.zones = ownIds<BoardZone>(r.zones);
      for (const z of r.zones) {
        z.slide = repairSlide(z.slide);
        // (Its Buttons list: entries that are buttons, each with an id of its own, as a space's lists.)
        if (z.actions !== undefined) z.actions = ownIds<Action>(z.actions);
        if (z.leaveEndsTurn !== undefined && z.leaveEndsTurn !== true) delete z.leaveEndsTurn;
      }
    } else if (isRpg(r)) {
      if (r.turns !== undefined && r.turns !== true) delete r.turns;
    }
    repairRoundRules(r);
  }
  // 📊 Stats, items and shops, and RPG worlds, each world's maps, each map's screens and each screen's looks: an id of
  // its own each in its list (the editor shows each by it).
  if (g.statFields !== undefined) g.statFields = ownIds<StatField>(g.statFields);
  // (A stat on the stats strip of a game saved before one plates model stays so until its plates are converted, below.)
  const oldPlates = g.platesVersion === undefined;
  for (const f of g.statFields ?? []) repairStatField(f, oldPlates);
  if (g.items !== undefined) g.items = ownIds<ItemDef>(g.items);
  for (const it of g.items ?? []) if (it.onUse !== undefined) it.onUse = ownIds<Action>(it.onUse);
  if (g.shops !== undefined) g.shops = ownIds<Shop>(g.shops);
  if (g.worlds !== undefined) g.worlds = ownIds<World>(g.worlds);
  for (const w of g.worlds ?? []) {
    w.maps = ownIds<WorldMap>(w.maps);
    for (const m of w.maps) {
      m.screens = ownIds<Screen>(m.screens);
      for (const sc of m.screens) {
        sc.slide = repairScreenSlide(sc.slide);
        if (sc.variants !== undefined) sc.variants = ownIds<ScreenVariant>(sc.variants);
        for (const v of sc.variants ?? []) v.slide = repairScreenSlide(v.slide);
      }
    }
  }
  // 💠 A game from before tokens gets them (its items, currency ticks and gold piles), then every token is put right.
  tokenNotes.set(g, migrateTokens(g));
  for (const f of g.statFields ?? []) {
    repairStatField(f, oldPlates);
    if (f.onUse !== undefined) f.onUse = ownIds<Action>(f.onUse);
  }
  // 💠 Then one plates model for a game saved before it (the stats strip's "Shows" choice goes, each round showing what
  // it showed).
  if (oldPlates) migratePlates(g);
  repairShops(g);
  repairUniqueStarts(g);
  if (g.tiebreaker !== undefined) {
    if (!isObj(g.tiebreaker)) delete g.tiebreaker;
    else {
      g.tiebreaker.questionSlide = repairSlide(g.tiebreaker.questionSlide);
      g.tiebreaker.answerSlide = repairSlide(g.tiebreaker.answerSlide);
      repairQuestionParts(g.tiebreaker, ids);
      repairCards(g.tiebreaker, TB_CARD_TO, ids);
    }
  }
  // A 🗜 phone copy is a stored file of another file in the game that isn't a copy itself, one per file: any other
  // goes (phones get the file itself then). (Files without an id, and repeats, went in migrateGame.)
  const copied = new Set<Id>();
  const media = g.media.filter((m) => {
    if (m.phoneCopy === undefined) return true;
    const of = isObj(m.phoneCopy) ? m.phoneCopy.of : undefined;
    const ok = typeof of === 'string' && !m.url && !copied.has(of) && g.media.some((o) => o.id === of && o !== m && o.phoneCopy === undefined);
    if (ok) copied.add(of);
    return ok;
  });
  if (media.length !== g.media.length) g.media = media;
  for (const k of ['wheels', 'dice'] as const) {
    const list = objects<WheelPreset & DicePreset>(g[k]);
    if (list !== g[k]) g[k] = list;
    const seen = new Set<Id>();
    for (const w of list) ownId(w, seen);
  }
  for (const w of g.wheels) if (!Array.isArray(w.segments)) w.segments = [];
  for (const d of g.dice) if (!Array.isArray(d.dice)) d.dice = [];
  repairDeals(g);
  repairSavedCards(g);
  linkMoverDice(g);
  linkButtonDice(g);
  repairRollResults(g);
  repairNeeds(g);
  repairSoundCues(g, ids);
}

const AUDIENCES: unknown[] = ['sheet', 'holder', 'hidden'] satisfies StatField['audience'][];
const SLOTS: unknown[] = ['head', 'hand', 'body', 'badge'] satisfies Wearable['slot'][];
/** What only a token has (a number): see StatField. */
const TOKEN_KEYS = ['icon', 'description', 'hostNotes', 'price', 'wearable', 'onUse', 'spendCost', 'unique'] as const;
/** What a game or opponent token can't have (tokens spec §3, the owner matrix): it's never worn, spent, sold or one of a kind. */
const PLAYER_ONLY = ['price', 'wearable', 'onUse', 'spendCost', 'unique'] as const;

/**
 * A stat or token as saved. Where it shows is one the app knows, else host only: a hand-edited stat that doesn't say is
 * never shown by mistake (a game or opponent token is never only its holder's: host only). The stats strip's old
 * 'hud' is everyone's ('sheet'), unless `keepHud` (a game saved before one plates model, whose plates migratePlates
 * converts with it). Its owner, floor and plates are ones it can have (on the plates: never a host-only or holder-only
 * one; any kind, text and tags for the cards). A token's own fields are ones it can have (a stat has none); a game or
 * opponent token has none of what only a player's can (PLAYER_ONLY). The currency tick of games saved before tokens
 * goes (migrateTokens pinned what it meant first).
 */
export function repairStatField(f: StatField, keepHud = false): void {
  const legacy = (f.audience as LegacyAudience) === 'hud';
  if (legacy && !keepHud) f.audience = 'sheet';
  if (!AUDIENCES.includes(f.audience) && !(legacy && keepHud)) f.audience = 'hidden';
  if (f.owner !== undefined && f.owner !== 'game' && f.owner !== 'opponent') delete f.owner;
  if (f.owner && f.audience === 'holder') f.audience = 'hidden';
  if (f.opponent !== undefined && (typeof f.opponent !== 'string' || !f.opponent.trim())) delete f.opponent;
  if (f.neverDown !== undefined && (f.neverDown !== true || f.type !== 'number')) delete f.neverDown;
  if (f.onPlates !== undefined && (f.onPlates !== true || f.audience === 'hidden' || f.audience === 'holder')) delete f.onPlates;
  const t = f as StatField & Record<string, unknown>;
  if (f.type !== 'number' || f.owner) for (const k of f.type !== 'number' ? TOKEN_KEYS : PLAYER_ONLY) delete t[k];
  for (const k of ['icon', 'description', 'hostNotes'] as const) if (t[k] !== undefined && (typeof t[k] !== 'string' || (k === 'icon' && !t[k]))) delete t[k];
  if (t.price !== undefined && !(typeof t.price === 'number' && Number.isFinite(t.price) && t.price >= 0)) delete t.price;
  if (t.wearable !== undefined && !(isObj(t.wearable) && SLOTS.includes(t.wearable.slot))) delete t.wearable;
  if (t.onUse !== undefined && !Array.isArray(t.onUse)) delete t.onUse;
  if (t.spendCost !== undefined && !(Number.isSafeInteger(t.spendCost) && (t.spendCost as number) >= 0)) delete t.spendCost;
  if (t.unique !== undefined && t.unique !== true) delete t.unique;
  // (One of a kind starts with nobody: a Start would give every player one.)
  if (t.unique && f.start !== undefined && Number(f.start) !== 0) delete f.start;
}

/** A one-of-a-kind token in ± Starting values: only the first player given it starts with it (1), nobody else. */
function repairUniqueStarts(g: Game): void {
  for (const f of g.statFields ?? []) {
    if (f.type !== 'number' || !f.unique || f.owner) continue;
    let kept = false;
    for (const p of g.players ?? []) {
      const v = p.stats?.[f.id];
      if (v === undefined) continue;
      if (!kept && Number(v) >= 1) {
        p.stats![f.id] = 1;
        kept = true;
      } else if (Number(v) !== 0) {
        delete p.stats![f.id];
        if (!Object.keys(p.stats!).length) delete p.stats;
      }
    }
  }
}

/**
 * Shops as saved: each charges a player's token or points ('score'; none, or a game or opponent token: points). One
 * that names a token gone keeps it (the checklist says so; it charges points). The tokens for sale are objects, never
 * a game or opponent token nor the one it charges, and at most one of a one-of-a-kind token.
 */
function repairShops(g: Game): void {
  const fields = g.statFields ?? [];
  for (const s of g.shops ?? []) {
    if (typeof s.currency !== 'string' || !s.currency || fields.some((f) => f.id === s.currency && f.owner)) s.currency = 'score';
    const stock = objects<Shop['stock'][number]>(s.stock).filter((x) => x.item !== s.currency && !fields.some((f) => f.id === x.item && f.owner));
    if (stock.length !== (Array.isArray(s.stock) ? s.stock.length : -1)) s.stock = stock;
    for (const x of stock) if (fields.some((f) => f.id === x.item && f.unique) && (x.qty === null || x.qty > 1)) x.qty = 1;
  }
}

/** Every sound cue (sounds.ts CUES names them): a sound button's built-in cue is one of these. */
const CUE_KEYS: Record<keyof GameAudio, true> = {
  roundIntro: true,
  tileOpen: true,
  dailyDouble: true,
  partner: true,
  buzz: true,
  right: true,
  wrong: true,
  reveal: true,
  timesUp: true,
  dice: true,
  wheelTick: true,
  wheelLand: true,
  move: true,
  step: true,
  blocked: true,
  doorway: true,
  pickUp: true,
  coin: true,
  hurt: true,
  finalThink: true,
  winner: true,
};

/** The actions in a list as saved (anything there that isn't an object is skipped). */
const actionsIn = (v: unknown): Record<string, unknown>[] => (Array.isArray(v) ? v.filter(isObj) : []);

/** What a 👁 Show / 🙈 Hide button can aim at, in the order repair keeps the first of (a map screen: none of these). */
export const SHOW_TARGETS = ['object', 'space', 'item', 'next', 'win'] as const;

/**
 * The RPG map screen a 👁 Show / 🙈 Hide button aims at (its place on the viewers' map): its `screen` when it has none of
 * SHOW_TARGETS (beside an `object`, `screen` was only where the object is). Undefined for any other button.
 */
export function showScreen(a: Action): ScreenRef | undefined {
  if (a.do !== 'reveal' && a.do !== 'hide') return undefined;
  const s = a.screen;
  if (!s || typeof s.map !== 'string' || typeof s.screen !== 'string' || SHOW_TARGETS.some((k) => a[k] !== undefined)) return undefined;
  return s;
}

/** A 👁 Show / 🙈 Hide button as saved aims at one thing: the first target set is kept, any other (or a broken one) goes. */
function oneShowTarget(a: Record<string, unknown>): void {
  let kept = false;
  for (const k of SHOW_TARGETS) {
    if (a[k] === undefined) continue;
    const ok = k === 'next' || k === 'win' ? a[k] === true : typeof a[k] === 'string' && a[k] !== '';
    if (ok && !kept) kept = true;
    else delete a[k];
  }
}

/**
 * Every button list in the game as saved (not repaired yet: each may be anything), as refs.ts allActions finds them:
 * objects' (every look), tokens' Spend, wheel slices', dice faces' and totals', and board spaces' and zones'. `objects`: the
 * objects' lists apart too (only there is a pop-up a 💬 Talk). One walk for each repair of every button.
 */
function buttonLists(g: Game): { objects: unknown[]; all: unknown[] } {
  const objectLists: unknown[] = [];
  for (const w of g.worlds ?? [])
    for (const m of w.maps)
      for (const sc of m.screens)
        for (const sl of [sc.slide, ...(sc.variants ?? []).map((v) => v.slide)])
          for (const el of sl.elements) objectLists.push(isObj(el) && isObj(el.role) ? el.role.actions : undefined);
  const lists: unknown[] = [...objectLists];
  for (const f of g.statFields ?? []) lists.push(f.onUse);
  for (const w of g.wheels) for (const sg of w.segments) lists.push(isObj(sg) ? sg.actions : undefined);
  for (const d of g.dice) {
    for (const die of d.dice)
      for (const f of (isObj(die) && Array.isArray(die.customFaces) ? die.customFaces : []) as unknown[]) lists.push(isObj(f) ? f.actions : undefined);
    for (const t of (Array.isArray(d.totalOutcomes) ? d.totalOutcomes : []) as unknown[])
      lists.push(isObj(t) && isObj(t.outcome) ? t.outcome.actions : undefined);
  }
  for (const r of g.rounds) if (isBoardGame(r)) lists.push(...savedBoardLists(r));
  // (And each 🎲 Roll dice button's results' lists, one level down.)
  const nested = lists.flatMap(actionsIn).flatMap((a) => (a.do === 'dice' && Array.isArray(a.results) ? a.results.filter(isObj).map((r) => r.actions) : []));
  return { objects: objectLists, all: [...lists, ...nested] };
}

/**
 * A 🎲 Roll dice button's results as saved (HOST-UX-SPEC 3.4): rows that are objects, each with an id of its own, a
 * `min` and `max` that are numbers, words that are text and a list of buttons, which holds no results of its own; none
 * left, or on any other button, they go.
 */
function repairRollResults(g: Game): void {
  for (const a of buttonLists(g).all.flatMap(actionsIn)) {
    if (a.results === undefined) continue;
    if (a.do !== 'dice' || !Array.isArray(a.results)) {
      delete a.results;
      continue;
    }
    const rows = ownIds<RollResult>(a.results);
    for (const r of rows as unknown as Record<string, unknown>[]) {
      for (const k of ['min', 'max'] as const) if (r[k] !== undefined && !(typeof r[k] === 'number' && Number.isFinite(r[k]))) delete r[k];
      if (r.label !== undefined && typeof r.label !== 'string') delete r.label;
      r.actions = ownIds<Action>(r.actions);
      for (const x of r.actions as Record<string, unknown>[]) delete x.results;
    }
    if (rows.length) a.results = rows;
    else delete a.results;
  }
}

/**
 * A button's Needs a token (HOST-UX-SPEC 4.5) as saved: an object naming a token (a non-empty string), its count a
 * whole number of 2 or more (1 is left out) and `uses` only when true; anything else on it goes, and a block naming no
 * token goes whole. (A token since deleted stays named: the checklist says so, as for a button giving it.)
 */
function repairNeeds(g: Game): void {
  for (const a of buttonLists(g).all.flatMap(actionsIn)) {
    if (a.needs === undefined) continue;
    const n = a.needs;
    if (!isObj(n) || typeof n.token !== 'string' || !n.token) {
      delete a.needs;
      continue;
    }
    const qty = n.qty;
    a.needs = {
      token: n.token,
      ...(typeof qty === 'number' && Number.isInteger(qty) && qty > 1 ? { qty } : {}),
      ...(n.uses === true ? { uses: true } : {}),
    };
  }
}

/**
 * A sound button's cue is one the app has; an unknown one goes (the button keeps its file). A 👁 Show / 🙈 Hide button
 * aims at one thing (oneShowTarget), only an object's pop-up is a 💬 Talk, and a 🤫 card button pointing at a 🤫 Card
 * holds no copy of it (repairCardAction). Every button in the game, as refs.ts
 * allActions finds them: objects' (every look), tokens' Spend, wheel slices', dice faces' and board spaces' and zones'.
 */
function repairSoundCues(g: Game, ids: Set<Id>): void {
  const { objects: objectLists, all: lists } = buttonLists(g);
  const talks = new Set(objectLists.flatMap(actionsIn));
  for (const a of lists.flatMap(actionsIn)) {
    if (a.cue !== undefined && (a.do !== 'sound' || typeof a.cue !== 'string' || !Object.hasOwn(CUE_KEYS, a.cue))) delete a.cue;
    if (a.do === 'reveal' || a.do === 'hide') oneShowTarget(a);
    if (a.do === 'question') repairQuestionAction(a as unknown as Extract<Action, { do: 'question' }>, ids);
    // 💬 Talk: only an object's pop-up is one.
    if (a.talk !== undefined && !(a.talk === true && a.do === 'popup' && talks.has(a))) delete a.talk;
    if (a.do === 'card') repairCardAction(a);
  }
}

/** A pointed 🤫 card button's empty placeholder slide (its `slide`: an older app reads one without a guard). */
export const cardPlaceholder = (): Slide => ({ background: {}, elements: [] });

/**
 * A 🤫 Send a card button as saved: a `saved` that isn't a 🤫 Card's id (a non-empty string) goes; with one, `slide` is
 * the empty placeholder (words an older app typed into it are dropped: the reference wins); `until` is 'host', or
 * 'round' with `saved`.
 */
function repairCardAction(a: Record<string, unknown>): void {
  if (a.saved !== undefined && (typeof a.saved !== 'string' || !a.saved)) delete a.saved;
  if (a.saved !== undefined) a.slide = cardPlaceholder();
  if (a.until !== undefined && !(a.until === 'host' || (a.until === 'round' && a.saved !== undefined))) delete a.until;
}

/** Who a pop-up question's 🤫 card can go to: whoever set it off ('picker'), everyone answering ('playing'), nobody. */
export const ASK_CARD_TO = new Set<unknown>(['picker', 'playing', 'nobody'] satisfies CardGoesTo[]);
/** Who the tiebreaker's 🤫 card can go to: the tied players ('playing') or nobody yet. */
export const TB_CARD_TO = new Set<unknown>(['playing', 'nobody'] satisfies CardGoesTo[]);

/**
 * A Question's parts as saved, on the tiebreaker and an "❓ Ask a question" button, with a tile's own rules: its slides
 * after the first, its multiple choices, a ⏱️ that is whole seconds (clueCountdown), notes that are text, ✍ only when
 * ticked. (A tile's are repaired with the tile.)
 */
function repairQuestionParts(q: QuestionParts, ids: Set<Id>): void {
  repairExtraSlides(q, ids);
  repairChoices(q);
  if (q.timerSeconds !== undefined && q.timerSeconds !== null) {
    const n = typeof q.timerSeconds === 'number' ? clueCountdown(String(q.timerSeconds)) : null;
    if (n === null) delete q.timerSeconds;
    else if (n !== q.timerSeconds) q.timerSeconds = n;
  }
  if (q.hostNotes !== undefined && typeof q.hostNotes !== 'string') delete q.hostNotes;
  if (q.everyone !== undefined && q.everyone !== true) delete q.everyone;
}

/**
 * An "❓ Ask a question" button as saved: its slides as any slide's, its parts as a tile's (repairQuestionParts), its 🎁
 * as a tile's reward (null: none), its 🤫 cards going to whoever set it off, everyone or nobody, a Worth that is a
 * number, and Who answers only when it's whoever set it off.
 */
function repairQuestionAction(a: Extract<Action, { do: 'question' }>, ids: Set<Id>): void {
  a.question = repairSlide(a.question);
  a.answer = repairSlide(a.answer);
  repairQuestionParts(a, ids);
  repairCards(a, ASK_CARD_TO, ids);
  if (a.onRight !== undefined && a.onRight !== null) {
    const list = rewardList(a.onRight);
    if (list) a.onRight = list;
    else delete a.onRight;
  }
  if (a.value !== undefined && !(typeof a.value === 'number' && Number.isFinite(a.value))) delete a.value;
  if (a.answers !== undefined && a.answers !== 'trigger') delete a.answers;
}

/** A round rule: one of RoundRules, or a board's picker. */
export type RoundRule = keyof RoundRules | 'picker';
/** The round rules each kind of round has (RoundRules, and a board's picker). */
export const ROUND_RULES: Record<RoundMode, readonly RoundRule[]> = {
  board: ['missesFree', 'placement', 'headline', 'plates', 'picker'],
  slides: ['placement', 'headline'],
  rpg: ['missesFree', 'placement', 'headline', 'plates'],
  boardgame: ['missesFree', 'placement', 'headline', 'plates'],
  final: ['missesFree', 'nonPositive', 'plates'],
};

/** The most tokens and stats a round's own plates list keeps (RoundRules.plates). */
export const MAX_ROUND_PLATES = 64;

/**
 * A placement table as saved: whole points from 0 to MAX_POINTS, cut to MAX_PLAYERS places. One that isn't (a place
 * that isn't one, or none at all) is no table: dropping a bad place would pay the places after it wrongly.
 */
export function savedPlacement(v: unknown): Placement | undefined {
  if (!Array.isArray(v) || !v.length || !v.every((n) => Number.isSafeInteger(n) && n >= 0 && n <= MAX_POINTS)) return undefined;
  return v.length > MAX_PLAYERS ? v.slice(0, MAX_PLAYERS) : v;
}

/** A round's own rules: the ones its kind of round has, each a value the app knows; anything else goes. */
function repairRoundRules(r: Round): void {
  const o = r as RoundRules & { picker?: unknown };
  const has = ROUND_RULES[r.mode] ?? [];
  for (const k of ['missesFree', 'nonPositive', 'placement', 'headline', 'plates', 'picker'] as const) if (o[k] !== undefined && !has.includes(k)) delete o[k];
  if (o.missesFree !== undefined && typeof o.missesFree !== 'boolean') delete o.missesFree;
  if (o.nonPositive !== undefined && o.nonPositive !== 'play' && o.nonPositive !== 'sit') delete o.nonPositive;
  if (o.placement !== undefined) {
    const table = savedPlacement(o.placement);
    if (table) o.placement = table;
    else delete o.placement;
  }
  // (A headline naming a counter that's gone stays: the checklist says so.)
  if (o.headline !== undefined && (typeof o.headline !== 'string' || !o.headline)) delete o.headline;
  // Its plates: nothing but the score, or a list of distinct ids (an empty one stays empty: none picked, and a token the
  // host shows still comes, which 'none' wouldn't let it). (Ids of tokens that are gone stay, as a headline's does.)
  if (o.plates !== undefined && o.plates !== 'none') {
    const list = o.plates as unknown;
    if (!Array.isArray(list) || !list.every((x, i) => typeof x === 'string' && !!x && list.indexOf(x) === i)) delete o.plates;
    else if (list.length > MAX_ROUND_PLATES) o.plates = list.slice(0, MAX_ROUND_PLATES) as Id[];
  }
  if (o.picker !== undefined && !PICKER_POLICIES.includes(o.picker as PickerPolicy)) delete o.picker;
}

/**
 * A game's theme goes into styles: a color or font in it that isn't one (a number, CSS text that would load a picture
 * from anywhere) is its preset's, or goes when it's one a theme can do without. As a theme file is read (sanitizeTheme).
 */
function repairTheme(t: Theme): void {
  if (!Object.hasOwn(PRESETS, t.preset)) t.preset = 'classic';
  const preset = presetTheme(t.preset);
  for (const k of THEME_COLORS) if (!isThemeColor(t[k])) t[k] = preset[k];
  for (const k of OPTIONAL_THEME_COLORS) if (t[k] !== undefined && !isThemeColor(t[k])) delete t[k];
  if (t.glow !== 'none' && !isThemeColor(t.glow)) t.glow = preset.glow;
  if (t.headerLine !== undefined && t.headerLine !== 'none' && !isThemeColor(t.headerLine)) delete t.headerLine;
  for (const k of ['boardFont', 'valueFont'] as const) if (!isThemeFont(t[k])) t[k] = preset[k];
  if (t.clueFont !== undefined && !isThemeFont(t.clueFont)) delete t.clueFont;
  // (The clue text's look goes into styles too: rebuilt from what it has that is one, or gone.)
  if (t.clueLook !== undefined) {
    const look = sanitizeClueLook(t.clueLook);
    if (look) t.clueLook = look;
    else delete t.clueLook;
  }
}

/**
 * 🎭 Deals: each with an id, a name and parts (each with an id, a name, a count and a card). A count that isn't a whole
 * number becomes one, and a draw that isn't known goes, so a damaged file never deals a card it didn't mean to.
 */
function repairDeals(g: Game): void {
  if (g.deals === undefined) return;
  const deals = objects<DealPreset>(g.deals);
  if (!deals.length) return void delete g.deals;
  if (deals !== g.deals) g.deals = deals;
  const seen = new Set<Id>();
  for (const d of deals) {
    ownId(d, seen);
    if (typeof d.name !== 'string') d.name = 'Deal';
    const parts = objects<DealPart>(d.parts);
    if (parts !== d.parts) d.parts = parts;
    const partIds = new Set<Id>();
    for (const p of parts) {
      ownId(p, partIds);
      if (typeof p.name !== 'string') p.name = 'Part';
      else if (p.name.length > DEAL_PART_MAX) p.name = p.name.slice(0, DEAL_PART_MAX);
      if (p.count !== 'rest' && !(Number.isSafeInteger(p.count) && p.count >= 0 && p.count <= MAX_PLAYERS))
        p.count = typeof p.count === 'number' && Number.isFinite(p.count) ? Math.max(0, Math.min(MAX_PLAYERS, Math.round(p.count))) : 1;
      p.card = repairSlide(p.card);
      if (p.draw !== undefined && p.draw !== 'own' && p.draw !== 'shared') delete p.draw;
    }
    if (d.wheel !== undefined && typeof d.wheel !== 'string') delete d.wheel;
    if (d.perTeam !== undefined && typeof d.perTeam !== 'boolean') delete d.perTeam;
  }
}

/**
 * 🤫 Cards: each with an id of its own, a name and what a slide needs; anything else in the list goes. An `until` the
 * app doesn't know goes too (the shorter: until the round ends), so a damaged file never keeps a card on phones longer
 * than meant. (A card is sent by its id: a second card with the same one would send the first's.)
 */
function repairSavedCards(g: Game): void {
  if (g.cards === undefined) return;
  const cards = objects<SavedCard>(g.cards);
  if (!cards.length) return void delete g.cards;
  if (cards !== g.cards) g.cards = cards;
  const seen = new Set<Id>();
  for (const c of cards) {
    ownId(c, seen);
    repairSlide(c);
    if (typeof c.name !== 'string') c.name = '';
    else if (c.name.length > CARD_NAME_MAX) c.name = c.name.slice(0, CARD_NAME_MAX);
    if (c.until !== undefined && c.until !== 'host') delete c.until;
  }
}

/**
 * Board games saved before their movement dice were linked by id named them: link them to the saved dice of that
 * name (or id), so renaming the dice no longer breaks the link. Dice typed in ("2d6") stay as they are. (`leave`: as
 * linkDiceIn's, saved dice a Move by stays by name for.)
 */
export function linkMoverDice(game: Pick<Game, 'dice' | 'rounds'>, leave?: (d: DicePreset) => boolean): void {
  for (const r of game.rounds) {
    if (!isBoardGame(r) || r.mover?.kind !== 'dice' || r.mover.diceId) continue;
    const m = r.mover;
    const d = game.dice.find((x) => x.id === m.dice) ?? game.dice.find((x) => x.name === m.dice);
    if (d && !leave?.(d)) r.mover = { ...m, dice: d.name, diceId: d.id };
  }
}

/**
 * 🎲 Roll dice buttons saved before they were linked by id named their dice: link them to the saved dice with that id,
 * else with exactly that name, in every button list of the game (buttonLists). One already linked gets the dice's name as
 * it is now, so an older app (which matches by name) still finds them after a rename. Dice typed in ("2d6") stay as
 * they are. (On data not repaired yet: anything else is left alone.)
 */
export function linkButtonDice(g: Game): void {
  const dice = objects<DicePreset>(g.dice);
  for (const a of buttonLists(g).all.flatMap(actionsIn)) {
    if (a.do !== 'dice' || typeof a.dice !== 'string') continue;
    if (typeof a.diceId === 'string' && a.diceId) {
      const d = dice.find((x) => x.id === a.diceId);
      if (d && typeof d.name === 'string' && a.dice !== d.name) a.dice = d.name;
      continue;
    }
    if (a.diceId !== undefined) delete a.diceId;
    if (!a.dice) continue;
    const d = dice.find((x) => x.id === a.dice) ?? dice.find((x) => x.name === a.dice);
    if (d && typeof d.name === 'string') {
      a.dice = d.name;
      a.diceId = d.id;
    }
  }
}

/**
 * The 🎲 Roll dice buttons that roll saved dice `d` without being linked to them: by its name or id, as the runner reads
 * one with no `diceId` (typed before the dice had that name, or a new button's "d20" with dice named so). What a load
 * would link (linkButtonDice); linkButtonsTo links them, so renaming the dice then keeps them.
 */
export function unlinkedButtonsOf(g: Game, d: DicePreset): Extract<Action, { do: 'dice' }>[] {
  return (buttonLists(g).all.flatMap(actionsIn) as unknown as Action[]).filter(
    (a): a is Extract<Action, { do: 'dice' }> =>
      a.do === 'dice' && !a.diceId && !!a.dice && g.dice.find((x) => x.id === a.dice || x.name === a.dice)?.id === d.id,
  );
}
/**
 * Links the buttons unlinkedButtonsOf finds to `d`, saying its name: as one step, just before it's renamed, and as
 * soon as it comes to have a name buttons roll (renamed, a new button's "d20"), so a load mostly finds nothing to link
 * (a link made on load would start the undo history again: migrationKeeps). Mostly: an Undo of only the name box's link
 * step, a reload with the caret still in the Dice name box, or dice that come in with a name buttons already roll (a
 * pasted or imported round's, ＋ Add dice, a duplicate) leave one for the load. A board game's Move by is
 * linked as its round comes in or 🎲 Dice is picked there (linkMoverDice), not by a rename to the name it says: that one
 * is left for the load too.
 */
export function linkButtonsTo(g: Game, d: DicePreset): void {
  for (const a of unlinkedButtonsOf(g, d)) {
    a.dice = d.name;
    a.diceId = d.id;
  }
}

/**
 * 🎲 Roll dice buttons in `x` that aren't in the game yet (a space's kind's or an enemy's, pasted ones, a pasted or
 * imported round's and what a paste brings along: roundcopy) and roll saved
 * dice of `g` by their id or name: linked as a load would link them (linkButtonDice), in the step that puts them in, so
 * the next load has nothing to link. (`leave`: saved dice whose buttons stay by name.)
 */
export function linkDiceIn(g: Pick<Game, 'dice'>, x: unknown, leave?: (d: DicePreset) => boolean): void {
  const dice = objects<DicePreset>(g.dice);
  const walk = (v: unknown): void => {
    if (Array.isArray(v)) return v.forEach(walk);
    if (!v || typeof v !== 'object') return;
    const a = v as { do?: unknown; dice?: unknown; diceId?: unknown };
    if (a.do === 'dice' && typeof a.dice === 'string' && a.dice && !a.diceId) {
      const d = dice.find((y) => y.id === a.dice) ?? dice.find((y) => y.name === a.dice);
      if (d && typeof d.name === 'string' && !leave?.(d)) Object.assign(a, { dice: d.name, diceId: d.id });
    }
    for (const y of Object.values(v)) walk(y);
  };
  walk(x);
}

/** Saved dice `d` renamed `to` (one step): the buttons that rolled them by the old name, and those that say the new one, are linked to them. */
export function renameDice(g: Game, d: DicePreset, to: string): void {
  linkButtonsTo(g, d);
  d.name = to;
  linkButtonsTo(g, d);
}

/**
 * Just before saved dice `d` are deleted (in that step): the 🎲 Roll dice buttons that rolled them, by name too, are
 * linked to them and say their name now, so they're flagged as pointing at deleted dice and say what those were
 * (not a name they had before a rename). Undo puts both back with the dice.
 */
export function linkDiceGoing(g: Game, d: DicePreset): void {
  linkButtonsTo(g, d);
  for (const a of buttonLists(g).all.flatMap(actionsIn)) if (a.do === 'dice' && a.diceId === d.id && a.dice !== d.name) a.dice = d.name;
}

/**
 * For JSON.stringify(game, diceNamesNow(game)), as a game is written to a file: a 🎲 Roll dice button linked to saved
 * dice says their name as it is now (`dice`), as linkButtonDice does on load, so an older app, which matches by name,
 * finds them after a rename made since. The game itself is left as it is (a change there would be no step).
 */
export function diceNamesNow(g: Pick<Game, 'dice'>): (key: string, value: unknown) => unknown {
  const names = new Map(objects<DicePreset>(g.dice).flatMap((d) => (typeof d.name === 'string' ? [[d.id, d.name] as const] : [])));
  return (_key, v) => {
    if (!v || typeof v !== 'object' || Array.isArray(v)) return v;
    const a = v as { do?: unknown; dice?: unknown; diceId?: unknown };
    if (a.do !== 'dice' || typeof a.diceId !== 'string' || typeof a.dice !== 'string') return v;
    const name = names.get(a.diceId);
    return name === undefined || name === a.dice ? v : { ...v, dice: name };
  };
}

const KNOWN_MODES = new Set<string>(['board', 'final', 'rpg', 'boardgame', 'slides']);

/**
 * What a game the app can't use is missing, as the first place it's wrong ("rounds[2].mode: …"), or null when it looks
 * whole. For an opened file that the repairs above couldn't fix. (An RPG round whose world is gone opens: it says so,
 * as one brought in by Import rounds… does.)
 */
export function gameProblem(g: Game): string | null {
  for (const [i, r] of g.rounds.entries()) {
    const at = `rounds[${i}]`;
    if (!KNOWN_MODES.has(r.mode)) return `${at}.mode: "${r.mode}" isn't a kind of round`;
    // (The editor and the board show a tile for every row in every column.)
    if (isBoard(r))
      for (const [ci, c] of r.categories.entries()) {
        const short = r.values.findIndex((_, row) => !isObj(c.clues[row]));
        if (short >= 0) return `${at}.categories[${ci}].clues[${short}]: no clue for row ${short + 1}`;
      }
  }
  return null;
}

/** Display name of a round (never empty). */
export function roundName(round: Round, index?: number): string {
  return round.name?.trim() || (isFinal(round) ? 'Final Jeopardy!' : index !== undefined ? `Round ${index + 1}` : 'Round');
}

/** Display name of a final round (never empty). */
export function finalName(round: FinalRound): string {
  return roundName(round);
}

// ---------- Board game mode: spaces on a board, spin or roll to move (games-maker spec §7.13) ----------

export interface BoardSpace {
  id: Id;
  name: string;
  /** Center on the 1920×1080 board. */
  x: number;
  y: number;
  color: string;
  /** An image drawn in the space (instead of its name). */
  icon?: Id;
  /** An emoji drawn in the space when it has no image (🛒, 👹…: what "Make it a…" made it). */
  mark?: string;
  /** Spaces a player can step to next; more than one is a fork (the host picks). */
  next: Id[];
  /** Run (host-confirmed) when a player passes over it, e.g. Start: +2 gold. */
  onPass?: Action[];
  /** Run (host-confirmed) when a player stops on it. */
  onLand?: Action[];
  hostNotes?: string;
  /** Viewers see a plain space until the host reveals what it is. */
  secret?: boolean;
  /**
   * How a secret space looks to viewers while it's hidden: 'blur', its face (picture, mark, colour) blurred; absent, a
   * "?" tile (an older version shows that). Kept only with `secret`.
   */
  hiddenLook?: 'blur';
  /**
   * Viewers see the space's name under it (absent: they don't, in games made before names could be hidden too). The
   * host always sees it while editing, dimmed when viewers don't.
   */
  showName?: boolean;
}

/** An area off the board (the Shadow Realm) where players are sent until they escape. */
/**
 * A row of a 🎲 Roll dice button's results (HOST-UX-SPEC 3.4): the totals it is for (`min` to `max`, either open: "5 or
 * more" is `{ min: 5 }`, "6" is `{ min: 6, max: 6 }`, "2 or less" is `{ max: 2 }`), its words (optional) and what it does.
 * Rows are read top to bottom and the first that fits wins. A row's list never holds a roll with results of its own.
 */
export interface RollResult {
  id: Id;
  min?: number;
  max?: number;
  label?: string;
  actions: Action[];
}

/** The row of `results` a total falls in: the first that fits (none: undefined). */
export function resultFor(results: readonly RollResult[] | undefined, total: number): RollResult | undefined {
  return results?.find((r) => total >= (r.min ?? -Infinity) && total <= (r.max ?? Infinity));
}

/** Each 🎲 Roll dice button's results' lists in `list` (one level: a row's list holds no results of its own). */
export function resultLists(list: readonly Action[] | undefined): Action[][] {
  return (list ?? []).flatMap((a) => (a.do === 'dice' ? (a.results ?? []).map((r) => r.actions) : []));
}

export interface BoardZone {
  id: Id;
  name: string;
  slide: Slide;
  hostNotes?: string;
  /**
   * Its Buttons list (a shop, a wheel, an "Escape: roll dice"), run from its card in play and on the turn of a player in
   * it: one plain list, as nobody passes or lands on a zone. Absent or empty: none (an older version keeps it unread).
   */
  actions?: Action[];
  /**
   * Leaving ends the turn (HOST-UX-SPEC 3.4): a player sent out of here on their turn doesn't also roll and move (their
   * turn is played). Absent: they then roll and move, as before it.
   */
  leaveEndsTurn?: true;
}

export interface BoardGameRound extends RoundRules {
  id: Id;
  name: string;
  mode: 'boardgame';
  /** The board's backdrop and decorations; spaces are drawn over it. */
  slide: Slide;
  spaces: BoardSpace[];
  /** Where everyone starts (default: the first space). */
  start?: Id;
  /**
   * How a turn's move is decided: dice, a saved wheel, or 'step': one space per turn, the player choosing which way.
   * Dice are standard dice as typed ("d6", "2d6"), or saved dice (`diceId`; `dice` then has their name when picked).
   */
  mover: { kind: 'dice'; dice: string; diceId?: Id } | { kind: 'wheel'; wheel: Id } | { kind: 'step' };
  zones: BoardZone[];
  /**
   * How to win, shown to the host. `winPublic`: it starts shown on the board (the host can show or hide it during the
   * show: hidden.ts' `win` kind, the only reader of it in play).
   */
  winNotes?: string;
  winPublic?: boolean;
  hostNotes?: string;
  /**
   * The round's rule "Spaces act by themselves" (HOST-UX-SPEC 3.3): after the move roll lands the piece moves by itself,
   * and a passed or landed space's list runs as it comes to rest when every action in it needs no judgment (bgops
   * selfRuns). Set on every board game made from now on (boardgame.ts newBoardGameRound); left out (games made before
   * it), every space is confirmed on the blue button, as before. An older version keeps it unread.
   */
  selfRun?: true;
}

/** What a board-game round moves by (its `mover`): a name only. */
export type Mover = BoardGameRound['mover'];

export interface BoardGameState {
  /** Where each player is: a space, or an off-board zone. */
  positions: Record<Id, { space?: Id; zone?: Id }>;
  /** Turn order (player ids) and whose turn it is (index into it). */
  order: Id[];
  turn: number;
  /** The move being shown: the spaces stepped through, animated from `at`. */
  hop?: { playerId: Id; path: Id[]; at: number };
  /** The space each player came from, so a move doesn't turn back along a two-way link. */
  prev?: Record<Id, Id>;
  /** A move stopped at a fork: the host picks the way, then it goes on (the same way: negative steps go back). */
  fork?: { playerId: Id; at: Id; stepsLeft: number; came?: Id };
  /**
   * Spaces passed and landed on in the last move, for their action buttons; `turn`: the turn (`turns`) it was made in;
   * `back`: it went back, so landing passes nothing (no Start bonus for being sent back onto it). `ran`: the landing's
   * actions were run (bgops runLanding): by the undo step (`step:<id>`) or the points (`score:<id>`) that ran them, so an
   * Undo of those takes it back too; true when they made neither (a wheel put up, a sound). `id`: this landing's own
   * (movePlayer gives each move that lands a new one; older saves have none): a landing's score card pressed alone is
   * that landing's, up while it's the last move or one of `was`, the same turn's earlier landings a later move (anyone's,
   * a Back 1, a fork's stop) carries on (an Undo of the move takes it off, a Redo brings it back). Its player removed
   * from the show in another player's turn, only `turn` and `was` are left and it's nobody's, `playerId` '' (syncPlayers),
   * so that turn's earlier landings' cards stay up. `ranPass`: the passed spaces (the space landed on, when that counts as
   * passing) whose "when passed" list ran in this move (bgops markPassRan, inside the step that ran it, so an Undo takes it
   * back), or `<space>/<action>`: that one action of the list, run from its button in the turn box. Older saves have none:
   * nothing passed counts as run, as before. `byHand`: a piece put on its space by hand (a drag, 📍 Send … to…, a
   * player's menu: bgops sendNow), its buttons listed but owed nothing (the blue button never runs them, HOST-UX-SPEC
   * 3.2); `played`: the turn's own move was made before it (before a hand move, or before one, then another player moved
   * by a button: actions moveEach), so the turn stays played. Older saves have neither. `said`: the stage's line for this
   * move (HOST-UX-SPEC 3.3), what a space did in words viewers may read ("Ann: Coins +2", "?" for a secret space), set by
   * the step that ran it (bgops runSpace), so Ctrl+Z takes it away with that step; a new move or turn has none.
   * `extra`: a move a token's ▶ Spend made (HOST-UX-SPEC 3.4): it doesn't use up the turn's roll (turnPlayed), and its
   * landing runs, or is owed, as any move's (`played` with it: the turn's own move was made before it).
   */
  last?: {
    playerId: Id;
    passed: Id[];
    landed?: Id;
    turn?: number;
    back?: boolean;
    ran?: true | string;
    ranPass?: Id[];
    id?: Id;
    was?: Id[];
    byHand?: true;
    played?: true;
    said?: string;
    extra?: true;
  };
  /**
   * The stage's line with no move made this turn (HOST-UX-SPEC 3.4): what a roll's results came to, for a player in a
   * zone ("Ann rolled 5: escape"). A move's own line (`last.said`) is shown instead once there is a move; Next turn ▶
   * clears it.
   */
  said?: string;
  /** How many times the turn has changed (Next turn, Previous turn): a move counts for the turn it was made in. */
  turns?: number;
  /** The zone on screen instead of the board (null: the board). */
  zoneShown?: Id | null;
  /** legacy: migrateSession only (Secret spaces the host revealed: Session.reveals' `space:` entries now). */
  revealed?: Id[];
  /** Turns each player still has to miss (⏭ Skip next turn). */
  skips?: Record<Id, number>;
  /** The player Next turn goes to instead of the next one (🔁 Roll again). */
  again?: Id;
  /** The turn as it was before the last Next turn, for ◀ Previous turn (the skips and Roll again it used up, its move). */
  before?: { turn: number; turns?: number; skipped: Id[]; again?: Id; last?: BoardGameState['last'] };
  /** The turn ◀ Previous turn left (its move, its Roll again), for a Next turn ▶ straight after (nothing changed it). */
  after?: { turn: number; turns?: number; again?: Id; last?: BoardGameState['last'] };
}
