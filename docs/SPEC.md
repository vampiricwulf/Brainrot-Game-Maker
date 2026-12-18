# Brainrot Games Maker: Product & Technical Spec (Jeopardy modes)

Status: **v1.5 (M1–M8 implemented)** · Last updated: 2026-11-24

A tool for building and hosting custom Jeopardy-style games that are livestreamed to friends.
Players answer by voice on the stream, or buzz in and answer on their phones (phone buzzers, optional: §6). The host
runs the board, decides who gets points, and controls media.

---

## 1. Goals & Non-Goals

### Goals
- **Zero-install usage.** Double-click an `.html` file (or, later, an `.exe`) and it works offline.
- **One app, two modes.** An **Editor** builds the game and **Play** mode runs it.
- **Built for streaming.** A clean audience view with no answer leaks, plus a separate host control view.
- **Flexible scoring.** Award or deduct any amount, to any number of players (including none).
- **Rich content.** Freeform slides with text, images (with basic editing), video, and audio.
- **Fun tools.** Dice, wheels, Daily Doubles, timers, and Final Jeopardy.

### Non-Goals (v1)
- Buzzers, networked multiplayer, or player-side devices (v1's; optional phone buzzers came later: §6).
- Online hosting, accounts, or a cloud sync backend.
- Built-in sound-effect library. Users can attach their own audio anywhere (see §9).
- Mobile-optimized editing. Play mode should still render acceptably on tablets. A phone (a touch screen under
  700 px) gets a note under the header, "💻 Made for a computer. Players join from their phones with the host's code.",
  closed for good with its ✕ (💡 Show all tips again brings it back). On a screen under 700 px with no rounds yet, the
  first screen (✨ Try a sample game, the kinds of round) comes before the sidebar's list, which follows it, nothing
  hidden; on another page, or once there's a round, the list is first again. A touch screen with no mouse shows no keys on
  buttons and in menus, nor "or drop it here"; the keys window still lists them. On ▶ Play's page before the game, a
  touch screen with no mouse makes every button at least 32 px to tap (the small ones too: ✎ Rename, a player row's ▲
  ▼ 🗑, ± Start scores, 🔊 Test the sound…), and the ⚖ Rules and 📺 On stream headings too, with 🗑 further
  from ▼; the editor keeps its dense rows. In the game, a touch screen with no mouse makes the host panel's fixed
  bar (↶ Undo … 🚪 Exit), ⋯ Tools and every button in the Final's reveal rows (▲ ▼, the name, Show answer, ½ Halve,
  0 Nullify, Show wager, ✔ Right, ✘ Wrong) at least 32 px to tap, a wrapped reveal row's lines 10 px apart (✔ Right and
  ✘ Wrong clear of ½ Halve and 0 Nullify), and the RPG's and board game's menus (＋ Screen…, 📍 Send to…, 📍 Spaces…)
  at least 28 px; the rest of the panel keeps its sizes.

---

## 2. Delivery & Distribution

| Artifact | Description | Priority |
|---|---|---|
| `brainrot-game-maker.html` | Single self-contained file (editor + player). Built with Vite + `vite-plugin-singlefile`. | **P0** |
| Game pack `*.brainrot` (zip) | Main save format: `game.json` plus a `media/` folder. | **P0** |
| Standalone game `*.html` | Export: player-only HTML with the game and media base64-embedded. Expected games are small (< 100 MB of mostly images + short clips), so this is a first-class sharing option. Soft warning at 100 MB, strong warning at 250 MB; each says how much is files nothing in the game uses (over 10 MB of them). | **P1** |
| Desktop `.exe` / `.app` | Tauri wrapper around the same build. Saves into a `BrainrotSaves` folder next to the exe (Open… lists it), writes big files natively, opens a game it's opened with, and updates itself in place from signed releases. Its audience and scores windows have no frame (✕ and a strip to drag them by show while the mouse moves over them). The color picker's 💧 Pick from the screen is the app's own there (Windows), since WebView2's eyedropper doesn't work on some PCs: a still picture of every screen with a magnifier; a click or `Enter` picks, the arrow keys move one pixel (ten with `Shift`), `Esc`, a right-click or switching away cancels. | **P2** |

**Browser targets:** latest Chrome, Edge, and Firefox. Safari is best-effort.
Everything must work from a `file://` URL with no server. Fonts and libraries are bundled; the app goes online only for
**online media** (YouTube, Google Drive, file links, §5.5) that the author chooses to use (the editor fetches a pasted link
once to save a copy in the game, and whatever it couldn't save plays from the internet), the update check (the newest
GitHub release, at start unless ⚙ Settings turns it off, and in ℹ About) and, with phone buzzers, the buzzer server (§6).

---

## 3. Tech Stack

| Concern | Choice | Notes |
|---|---|---|
| UI framework | **Svelte 5 + TypeScript** | Small bundle, simple reactivity |
| Build | **Vite** + `vite-plugin-singlefile` | Outputs one `.html` |
| Slide canvas / element editing | **Plain DOM + `moveable`** | Decided: native text/video/CSS effects. Drag, resize, and rotate handles come from moveable. |
| Image editor | Canvas 2D API + **Cropper.js** for crop | Filters via canvas `filter`; brush/annotate on an overlay canvas |
| Zip packs | **JSZip** | Read and write `.brainrot` |
| Local persistence | **IndexedDB** via `idb-keyval` | Autosave, crash recovery, media blobs |
| Two-window sync | `window.open()` + `postMessage` (primary), `BroadcastChannel` (fallback) | `postMessage` to an opened window is reliable on `file://` |
| Fonts | Bundled subset (e.g. Inter, Oswald, Bebas Neue, Comic Neue, Press Start 2P, Anton) + user-uploaded `.ttf/.otf/.woff2` | Uploaded fonts are stored in the pack |
| Desktop wrapper | **Tauri 2** (P2) | Small binaries |
| Tests | Vitest (logic), Playwright (E2E against the built HTML) | |

**Why not fork an existing Jeopardy project?** Existing open-source ones (JeopardyLabs clones,
jeopardy-js, and similar) are simple category grids with none of the freeform slides, media,
wheel/dice, or two-window support. Their data models would be rewritten anyway. We reuse
well-developed *libraries* instead of a base app.

---

## 4. Core Concepts & Data Model

```ts
Game {
  id, title, version: 1,
  theme: Theme,
  settings: GameSettings,
  players: PlayerTemplate[],        // default roster; editable at game start / mid-game
  rounds: Round[],                  // 1..N
  final?: FinalRound,               // optional
  wheels: WheelPreset[],
  dicePresets: DicePreset[],
  deals?: DealPreset[],             // 🎭 secret parts for everyone (PARTNER-CLUES-SPEC.md §11)
  media: MediaRef[],                // index of files in media/ (MediaRef { id, name, mime, size, kind,
                                    //   url? — plays live from this link, no file; source? — the link it was added from;
                                    //   expiresAt? — when that link stops working })
  fonts: FontRef[],
  tiebreaker?: Tiebreaker,
  statFields?: StatField[],         // tokens (a number: anything someone has a count of) and stats (text, Yes/no, tags):
                                    //   GAMES-MAKER-SPEC §7.7, docs/TOKENS-SPEC.md; shops?, worlds?… there too
  tokensVersion?: 1,                // set once counters and items are tokens (an older file is migrated on load)
  platesVersion?: 1,                // set once the game has one plates model (no stats strip of its own: an older
                                    //   file is converted on load, docs/CONSOLIDATION-SPEC.md F.4.5; a newer one refused)
}

GameSettings {
  rollOffDie: number                // sides of the die used for "who goes first" roll-offs; default 20
  allowNegativeScores: boolean      // default true
  deductOnWrong: boolean            // default true (enables quick "-value" buttons)
  defaultTimerSeconds?: number      // null = no timer
  finalTimerSeconds: number         // default 30
  roundIntro: { titleCard: boolean, tileFill: boolean, categoryReveal: 'click' | 'auto' | 'off' }  // all on/'click' by default
  timesUpAudio?: MediaRef           // optional user sound when a timer hits 0
  maxPlayers: 8
  currencySymbol: string            // "$", "", "pts", "🧠", ...
  // Forge Phase 1 (all optional: a game saved before them loads as it did, and a value the app doesn't know goes):
  missesFree?: true                 // misses cost nothing (a round can say otherwise: RoundRules)
  finalClassic?: true               // the Final by the classic rules: players at 0 or below sit it out (a Final's own
                                    //   nonPositive says otherwise)
  picker?: 'stay' | 'seat' | 'alternate'  // ⚖ Who picks next on every board without its own (left out: whoever scores,
                                    //   'award'); seat and alternate are for boards, other rounds go by whoever scores.
                                    //   An older game's pickerFollowsAward: false loads as 'stay', true as left out
  plates?: 'none'                   // what the plates show besides the score in a round with no choice of its own
                                    //   (left out: the tokens and stats ticked On the plates; 'none': nothing but the
                                    //   score, RPG and board game rounds' cards too). An older 'items'
                                    //   loads as left out, with the former counters' ticks off (tokens spec §9)
  placement?: number[]              // 🏅 points for 1st, 2nd…: whole points, at most 20 (left out: N down to 1)
  stream?: { …, questionOnAnswer?: boolean }  // the question above the answer slide: on in a new game; only a
                                    //   saved true is kept, so a game saved before it (or with it off) has it off
}

// A round's own rules, each left out to follow the game's (model.ts ROUND_RULES). A board has missesFree, placement,
// headline, plates and picker; a slides round placement and headline; an RPG or board-game round all but picker; a
// Final missesFree, nonPositive and plates. Repaired on load (migrateGame), never filled in.
RoundRules { missesFree?: boolean, placement?: number[], headline?: statFieldId /* the plates' big number */,
             plates?: 'none' | statFieldId[] /* what the plates show in this round: nothing but the score, or only
                                                these (at most 64; [] is none picked, not 'none': 👁 still works);
                                                left out, each one's On the plates tick and the game's setting */,
             picker?: 'award' | 'stay' | 'seat' | 'alternate' /* left out: as the game's picker says */,
             nonPositive?: 'play' | 'sit' /* a Final: players at 0 or less play it or sit it out, whatever the Classic
                                             Final says; left out, as it says. An older Final's allowNonPositive: false
                                             loads as 'sit', true as left out */ }

PlayerTemplate { id, name, color /* hex, unique */, avatar? /* a picture: the RPG avatar and player sheet */ }

Round {
  id, name,
  dailyDoubleCount?: number,        // used by the "Randomize Daily Doubles" button                         // "Jeopardy!", "Double Jeopardy", "Brainrot Round"
  partnerCount?: number,            // 🤝 partner clues in all (🔀 Randomize, Start game places the rest); left out: none
  partnerGame?: PartnerGame, partnerCardFrom?: 'answer' | 'empty',  // what one placed at random plays, and its first card
  categories: Category[],           // columns: 1..10
  rowCount: number,                 // questions per category: 1..10
  values: number[],                 // default value per row, e.g. [200,400,600,800,1000]
  valueMultiplier?: number          // optional helper, e.g. 2 for Double
}

Category { id, title: RichText, headerSlide?: Slide, clues: Clue[] /* length = rowCount */ }

Clue {
  id,
  value: number | null,             // override of round.values[row]; null = inherit
  hideValue?: true                  // viewers see "?" (or tileFace's words) for the value until the host shows it or points
                                    //   are given for the tile (§6.2, "A tile's hidden value"); older apps ignore it
  type: 'standard' | 'dailyDouble' | 'wheel' | 'dice' | 'partner',
  wheelPresetId?, dicePresetId?,    // for wheel/dice clue types
  partner?: PartnerRules, cards?: ClueCard[],  // a tile's 🤫 cards: a partner clue hands them out (PARTNER-CLUES-SPEC.md §18); any other tile offers them in its panel (§12.2)
  questionSlide: Slide,             // the "clue" shown to players
  answerSlide: Slide,               // the "response" (hidden from audience until revealed)
  hostNotes?: string,               // shown only in host view
  timerSeconds?: number | null,     // override
  tileFace?: { text?: RichText, image?: MediaRef },  // optional custom tile face instead of the value ("???", emoji, meme)
  empty?: boolean,                  // blank tile (not playable)
  noAnswer?: true                   // 📽️ Just slides, on a 'standard' tile (isJustSlides): no Reveal step, ▦ Done ▶ board
                                    //   after the last slide; its answer slide is kept, unused, for when the Type changes.
                                    //   Beside another type (ticked there before it was a Type) it stays, and the tile
                                    //   plays with no answer step too. Gone from a 💰 wager tile as the game loads
  wager?: true                      // 💰 Everyone wagers, on a 'standard' tile only: it plays as a Final does and closes back
                                    //   to its board (§6.4, "An Everyone wagers tile"). Beside another type it makes the tile
                                    //   'standard' again as the game loads. mustPlay is kept on it, unused
}
// An app from before 💰 Everyone wagers keeps the field as it saves, but doesn't know it:
// - It shows and plays the tile as a plain one for its value (✍ Everyone answers, if that's ticked).
// - Its Start game and its 🔀 Randomize may make the tile a Daily Double or a partner clue, for good there (never one with
//   ✍ ticked). This app makes it a wager tile again as it loads the game; the board is then one short, and Start game
//   here places the missing one elsewhere. A partner clue placed so leaves its rules, card and 45 s countdown on the tile.
// - A Type changed by hand there goes back to 💰 Everyone wagers here. To change it for good, change it in this app.
// - Its cards for "everyone playing" go to "nobody" there and are saved so: set Goes to again here.
// - A show kept with a wager tile up doesn't resume cleanly there (▶ Resume it, or a reload): its panel shows a Final with
//   no question, whose ways out go to another round; in a game first made in version 1, its Final takes the tile's players and
//   wagers. Finish the tile, or ↩ Back to the board, before opening the show in an older app. Resume with my edits is
//   fine: the board comes back with the tile unplayed. Points and tokens already given stay, in the 📜 Log.

// A partner clue's rules and its play in progress: the whole of them in PARTNER-CLUES-SPEC.md §18. Sides (§25 there),
// several players to a part; left out, one each (the picker and one partner), as before:
PartnerRules { …, sides?: 'pick' | 'everyone' | 'teams',  // Who plays: partners the wheel picks, the picker against
                                                           //   everyone else, two teams the host makes as it opens
                                                           //   (type PartnerSides; its 'one' is never stored)
               sideCount?: number,          // 'pick': how many partners, 2–12 (left out: 2)
               sideScore?: 'each' | 'split',   // a side of several: each gets the side's share (left out), or they split it
               rivals?: true,               // 'everyone' or 'pick' only: the others each for themselves (§25.8 there):
                                            //   only whoever the host marks as getting it scores, the rest of them 0
               buzz?: true,                 // the guessers buzz in on their phones (§25.9 there)
               race?: true,                 // with sides: nobody describes, the sides race; the winner's side scores
               wrong?: number,              // a wrong guess costs whoever guessed this % of the value (0–1000;
                                            //   left out: what a miss costs them)
               together?: true,             // a wrong guess costs each guesser on the guesser's side
               answererOnly?: true }        // one side or a race: only whoever answered scores
PartnerState { …, pickerId?, partnerId?,    // with sides, the picker and the partner lead each side
               sides?, sideCount?, rivals?, // this play's copy of the clue's
               buzz?, race?,                // (a race always buzzes)
               pickerSide?: Id[], partnerSide?: Id[] }  // the others on each side (never Solo with sides)

FinalRound { category: RichText, categorySlide: Slide, questionSlide: Slide, answerSlide: Slide, timerSeconds, music?: MediaRef }
Tiebreaker { questionSlide: Slide, answerSlide: Slide, extraSlides?, hostNotes?, timerSeconds?, everyone?, choices?, cards? }   // optional, stored as Game.tiebreaker?

Slide {
  background: { color?, gradient?, image?: MediaRef, fit: 'cover'|'contain' },
  elements: SlideElement[]          // z-ordered
}

SlideElement = TextEl | ImageEl | VideoEl | AudioEl | ShapeEl | EmbedEl
  common: { id, x, y, w, h, rotation, opacity, zIndex, entrance?: Animation, locked?, cover?: Cover, gives?: Gives }
  // coordinates are in a fixed 1920x1080 logical space, scaled to fit

// 🙈 Hidden in play: viewers see a card, a blur or nothing ("Gone") in the item's place until the host shows it
// (Session.uncovered). Resolved when it's drawn: the slide itself never changes.
Cover { look: CoverLook, label?: string /* the card's words, ≤ 40; left out: its number, 1, 2, 3… */,
        color?: string /* the card's color; left out: the theme's tile color */,
        ranked?: true /* 🏅 Ranked when uncovered: uncovering it opens 🏅 Rank */ }
CoverLook = 'card' | 'blur' | 'hidden'     // a hand-written unknown look is read as 'card'

// 💠 Prize: the token a picture or a text box on a tile's question slide hands a player in play (prizes.ts), by the host's
// press in the panel's Give group. Anywhere else (an answer, a card, a Final, a 💰 Everyone wagers tile) it's kept and does nothing.
// An older app keeps it through a save and shows a plain picture: the host gives the token by hand there.
Gives { token: Id, qty?: number /* left out: 1; a one-of-a-kind token: always 1 */ }

TextEl  { text: RichText, font, size, weight, italic, underline, color, align, vAlign,
          lineHeight, letterSpacing, stroke?:{color,width}, shadow?:{color,x,y,blur},
          glow?:{color,blur}, background?:{color,padding,radius}, autoFit: boolean }
ImageEl { media: MediaRef, edits: ImageEdits /* non-destructive */ , fit }
VideoEl { media: MediaRef, autoplay, loop, muted, startAt?, endAt?, volume, showControls }
EmbedEl { url: string, kind: 'youtube' | 'drive' | 'streamable' | 'remoteVideo' | 'remoteAudio' | 'remoteImage',
          autoplay, loop, muted, startAt?, endAt?, volume }   // a site's own player; needs internet at game time
                                                              // (remote* = older games' direct links)
AudioEl { media: MediaRef, autoplay, loop, startAt?, endAt?, volume, visible /* icon on slide or hidden */ }
ShapeEl { shape: 'rect'|'ellipse'|'line'|'arrow', fill, stroke }

// Wheels and dice are general-purpose randomizers. Most results are NOT points-related
// (punishments, dares, "pick the next category", "who goes first", drink counts...).
// A result is a label plus an optional reveal card, and what happens when it lands (a list, in order).
Outcome {
  label: string,                    // short text on the slice / die face: "Sing a song", "3", "Skip"
  details?: RichText,               // optional longer text shown big on reveal ("Do your best
                                    //   impression of the player to your left for 30s")
  media?: MediaRef,                 // optional image/GIF/video/audio played on reveal
  revealSlide?: Slide,              // optional fully custom reveal slide (overrides details/media)
  actions?: Action[]                // When it lands, in order: buttons the host presses (⏱️ Start 30 s, a move,
                                    //   tokens, a pop-up…) and score cards the host confirms; most outcomes have none.
                                    //   (Games saved before it had `timerSeconds` and `scoreAction` here: loading
                                    //   moves them into the list, the score card first, the countdown next.)
}

WheelPreset { id, name, segments: (Outcome & { color, weight /* proportion */ })[],
              spinDurationMs, removeAfterLanding: boolean }
DicePreset  { id, name, dice: { sides: number /* 2..1000 */, count: number,
              customFaces?: Outcome[] /* length = sides; else faces are 1..sides */ }[],
              showTotal: boolean,
              totalOutcomes?: { min: number, max: number, outcome: Outcome }[] } // optional: map a
                                    // total range to an outcome ("2–4: take a sip", "12: pick a victim")

// The Score action (Action { do: 'score', amount, who?, card?, effect? }): a plain button gives `amount` to `who`.
// In any list, `card: true` (Host confirms as a card) makes it a score card, never applied automatically: the host
// sees the proposed change and clicks Confirm (or Skip). On a slice or face it shows when it lands, for whoever the
// spin or roll was for; anywhere else (a space, a zone, an RPG object, a token's Spend) pressing the button puts the
// card up to wait under what ran it, for whoever set it off (MERGES-3-SPEC §S). `effect` (any kind but addPoints,
// with amount 0) is always a card, in any list; only `addRollTimes` (dice total × N) is a die face's alone.
// What a score card does:
ScoreAction =
  | { kind: 'addPoints',   amount: number }            // + / − to selected player(s)
  | { kind: 'addRollTimes', multiplier: number }       // dice total × multiplier
  | { kind: 'multiplyScore', factor: number }          // e.g. double, halve
  | { kind: 'setScore',    amount: number }            // e.g. bankrupt → 0
  | { kind: 'steal',       amount: number | 'all' }    // from a chosen player to selected player(s)
  | { kind: 'swapScores' }                             // between two chosen players
  | { kind: 'setClueValue', amount: number }           // changes the current clue's prefilled value

// The 🤫 card action (Action { do: 'card', slide, saved?, to?, until? }): running it only offers the card in the host
// panel; 📤 Send there sends it. Its own card is `slide` (a copy goes). With `saved` (a 🤫 Card's id, Game.cards) it
// hands out that card by reference (· out in the 🤫 Cards list, ↻ Send again after an edit, never twice to the same
// players for as long), and `slide` is only an empty placeholder (an older app reads it unguarded): the file holds no
// copy of the card. `until`: 'host' (until taken back), or 'round' (only with `saved`, over a card that lasts until
// taken back); left out, its own card lasts until the round ends and a 🤫 Card as the card says when the button runs.
// A deleted 🤫 Card: the button says "That card no longer exists" and the checklist lists it (MERGES-2-SPEC §K).

// Runtime (not part of the authored game)
Session {
  gameId, players: Player[] /* {id,name,color,score} */,
  used: Record<clueId, true>, currentRound, scoreLog: ScoreEvent[],
  currentPickerId?: string,         // who picks the next clue (set by roll-off or by the host)
  partner?: PartnerState | null,    // the 🤝 partner clue in progress (PARTNER-CLUES-SPEC.md §18.2)
  finalWagers?: Record<playerId, number>,
  stageItems?: Record<string, SlideElement[]>,  // pictures and text boxes the host put on the stage during the game,
                                    //   by the moment they're on (stageitems.ts stageMoment: the board, a clue's question
                                    //   slide or answer, a Final's step, a slides round's slide, the end…); '*' (STAGE_EVERY):
                                    //   on every screen. Never written into the game's slides.
  reveals?: Partial<Record<RevealKey, boolean>>,  // what the host showed (true) or hid (false) this show, of what viewers can
                                    //   be kept from seeing: `item:<id>` a covered slide or stage item, `object:<world>/<id>`
                                    //   an RPG object, `space:<round>/<id>` a board space, `screen:<world>/<id>` an RPG map
                                    //   screen's place on the viewers' map (never the stage), `win:<round>/rule` a board
                                    //   game's How to win (with no entry, as "Show it on the board" says). An entry that equals how the
                                    //   thing was made goes; an item never takes false (its cover is how it was made); a
                                    //   screen's entry is always kept (walking onto one writes true, walking next to one
                                    //   true only where there's no entry, so a host's Hide stays). A map set to Hidden never
                                    //   shows; with no entry a screen is on the map on a Full map or once visited. Read and
                                    //   written only through hidden.ts (hidden.guard.test.ts fails on any other reader; a
                                    //   world's `knowledge` is read only in rpg.ts). A show saved before it (`uncovered`, an
                                    //   object override's `shown`, a board's `revealed`, a world's 'discovered' screens) is
                                    //   moved into it when resumed, its Undo and Redo steps too.
  prizes?: Record<elementId, { clue, to, token, n, at, from? }[]>,  // 💠 what each prize gave this show, oldest first:
                                    //   the tile, the player, the token, how many, when (Date.now(), against clueAt: was it
                                    //   this visit), and who a one of a kind was moved from. A part of the undo list. An older
                                    //   app ignores it, and an Undo of a give pressed there takes the token back and leaves
                                    //   the entry: here its ✓ then says "Ann no longer has it: nothing taken back"
  looseEls?: Record<elementId, true>,   // pictures placed in the editor (a slide's, the board's 🖼️ Board images) the
                                    //   host unlocked in play: they drag and resize as the stage's own items do
  liveSlides?: string[]             // the slides (and boards' pictures) changed in play, by their moment's key: the
                                    //   action log keeps each as it was, so Undo puts it back. Only ever added to.
  answerWall?: { clue, names?: true } | null,  // 📺 Show their answers after the reveal: players' typed answers to that clue
                                    //   on stage (names: with who wrote each); set only by the host's press, one step.
                                    //   `clue` is the Question's tag: a clue's id, or a question pop-up's `ask:<firing>`
  stats?: Record<playerId | '*', Record<fieldId, StatValue>>  // every token's count and stat's value; '*' (GAME_OWNER):
                                    //   a game or opponent token's one value
  worn?: Record<playerId, Record<tokenId, number>>  // how many of a token a player wears (read as min(worn, count))
  madeUp?: StatField[]              // tokens made up during this show (ids mu_…), never written to the game
  madeFrom?: Record<mu_id, { slide, el } | { world, el }>  // the game's thing a token made tonight came from (💠 Make it a token…)
  keptTokens?: Record<mu_id, statFieldId>  // 💾 Keep for next time: what it's called in the editor's game (keeptoken.ts)
  shown?: Record<tokenId, boolean>  // 👁 Show on the plates / Hide from the plates for this show (§6.2, "Revealing a token")
  keptGains?: Record<scoreEventId, { player, stats }>  // a 🎁 reward that stopped counting after the player had spent
                                    //   some: what was written into their stored value then, so a Redo takes back exactly that
}
ScoreEvent { id, ts, playerId, delta, reason: string /* "Round 1 · Memes $400" */, clueId? , undone?,
             stake?: number,                  // a miss that cost nothing (delta 0): the points that were at stake
             rank?: { key, place },           // 🏅 Rank: points for a place (1st on) in ranking `key`
             together?: Id }                  // a partner clue's (that id) shared loss: no clueId, so no mark
// A saved session's stake, rank or answers wall that isn't one is dropped on load (migrateSession).
RollEvent  { id, ts, source: 'wheel' | 'dice', presetName?, result: string /* label(s) or numbers */,
             playerIds?: string[] /* optional "who this was for" tag, e.g. who got the punishment */ }
// Session also keeps rollLog: RollEvent[] (separate from the score log; no score impact)
```

---

## 5. Editor Mode (Builder)

### 5.1 Game setup
- **Values**: edit per round (row defaults), with per-clue overrides. A "×2 for this round" helper. Any integer is allowed, including negatives and 0.
- **Players**: set on the ▶ Play pre-game screen (§6.1; the editor's Game list starts with 👥 Players & rules ▶, which
  opens it at the players), kept with the game: add/remove (1–20 players; 8 at most by
  default, ⚖ Rules › Most players), name, unique color, a picture (an RPG round's avatar and player sheet). The
  color picker prevents duplicates and suggests a distinct palette. The plates show name plates in each player's
  color. During the show, a name, color or picture fixed in 👥 Players for a player the game already has is kept with it
  too, as each 👥 step ends (midgame.svelte.ts keepFixes, roster.ts fixedPlayers: one editor step, `during: 'play'`; the
  show's ↶ Undo takes back the show's step only), not in a player-only file or ▶ Test this round; players added or
  removed mid-show stay tonight's, and the results ask "Keep tonight's players for next time? (＋ Dee, − Cy)" with 💾 Keep
  them (EndControls.svelte, roster.ts rosterDiff; names only, which are public).
- Toggles: Final Jeopardy on/off, negative scores, deduct-on-wrong, misses cost nothing, default countdown.
- **A round's menu** is the same from a right-click (or Shift+F10) on its tab, ⋯ at the end of its page's top bar, and a
  right-click on that bar: ▶ Test this round · ✎ Rename (F2) · ⧉ Duplicate (Ctrl+D) · 📋 Copy round (Ctrl+C) · 📋 Paste
  round after it (Ctrl+V) · ▲ Move up (Alt+↑) · ▼ Move down (Alt+↓) · 🗑 Delete round (Delete). The keys work on its tab;
  text selected on the page still copies as text. Leaving a ▶ Test this round puts the keys back where it was started
  (the page's ▶ Test this round, or the round's tab when its tab's menu started it), so Enter tests it again.
- **A category's menu** (a right-click on it, its ⋯, or Shift+F10 in its name): 🖼 Image… · ⧉ Duplicate · 📋 Copy category ·
  📋 Paste category here (its name, picture and clues over this column, with what they use from another game, by the
  rule below; one step, with the bottom note's Undo, also over an empty column; clues past this board's rows
  don't fit, and a toast says how many) · 📋 Paste as new category right (a new column right of it, the copied category
  in it, one step with the note's Undo, the keys on its ⋯; greyed at 10 columns) · ◀ ▶ moves · ＋ Insert… · ⌫ Clear its clues · 🗑 Delete category. Ctrl+C / Ctrl+V
  on its ⋯ copy and paste it; in its name box they stay the browser's text copy and paste, so the menu shows those keys only when it drops from the ⋯.
- **What comes along when something is copied between games: one rule** (MERGES-3-SPEC §X; `roundcopy.ts`: a round's
  `addBundledRound`, everything smaller's `addCopied`). A round, a clue, a category, an RPG screen, board spaces,
  buttons, a slide or slide items bring the wheels, dice, tokens, stats, shops and 🤫 Cards they use (however far: a
  shop's tokens, a token's Spend buttons' wheels), their files and those files' 🗜 copies for phones (the clipboard
  holds a copy with its file). A thing this game has by id is this game's own, whatever its content (the clipboard
  holds it as it was when copied; when the two differ a paste says "Kept this game’s “Gold” token (the copied one was
  different)"). Otherwise a token matches one of its name that is the same thing to hold (price, slot, Spend buttons,
  one of a kind, and whose it is: a players' Gold is not the game's pot, nor one opponent's HP another's), a stat one of
  its name and type, a shop or 🤫 Card one the same apart from its ids, an untitled 🤫 Card by id only: this game's own
  is used ("Used this game’s “Gold”"); of two of its name here, the one that is the same. What a thing points at is
  compared once that is settled, so matching goes round until nothing more matches (a Potion whose Spend heals HP is
  this game's once HP is, a token whose Spend opens a shop once the shop is), and only then is a copy made; two that
  point at each other don't match. One of a name here with other content comes in as a copy named apart ("Gold
  (copy)", "Brought the pasted “Gold” token as a copy (this game’s is unchanged)"). A second paste of the same copied
  thing uses that copy, also after a paste into the show (the game being played has the editor's game's id), and
  doesn't walk through it: an earlier copy is this game's own, whatever it uses now. Wheels and dice match by id only.
  Anything else comes in quietly. 📥 Import rounds…, a round's or a 🎭 deal's, settles names by the same rule.
  During a show (a paste into the game being played) the toast is a count that names nothing ("Pasted: 1 thing matched
  one this game has"), since in one window the panel is on stream. Each paste is one undo step with what it brought;
  its own repairs (a button aimed at a screen, space, shop, wheel or token that isn't here is re-aimed or left out) run
  on the settled ids, and their toast follows in the same one. A button pasted into a 🎁 reward list that gives the
  game's or an opponent's token is left out before anything comes along with it, and counted in that "can't work here"
  toast. A copy holds the 🗜 phone copies of the files it takes from its game (that game's own, or none once removed
  there); a file the clipboard's other things show keeps the copy it was held with. Board images and stage items during
  a show bring only their files.
- **Every editor menu, one order** (menustate.svelte.ts `menuOf`, with `menuItem`'s standard items, unit-tested): a heading
  naming the thing, then ✎ Edit / ▶ Open (what a click does), what it can do or be set to, its kinds (Make it a…) and its other ticks,
  ✎ Rename F2 · ⧉ Duplicate Ctrl+D · ✂ Cut · 📋 Copy Ctrl+C · 📋 Paste Ctrl+V, ▲ ▼ (Alt+↑/↓) or ◀ ▶ (Alt+←/→) and
  ＋ Insert…, its own extras, each row's or column's own headed group with its red delete at its end ("Row 2 · $400",
  "Column B"), then ⌫ Clear · 🗑 Delete, red, last ("…" when it asks first). A line between the parts; a part with
  nothing in it is left out, and an item that can't be used now is greyed in its place. Each item shows its key, the Mac
  way on a Mac (⌘, ⌥, ⇧). During play an RPG object's menu starts with its card's buttons, before 🗂 Open its card. A
  right-click in a category's name or a row value opens its menu unless the box had the keys before the click (being
  typed in) or has words selected; Shift+F10 there always opens it.
- **Lists' rows, one pattern** (RowTools.svelte, dragorder's `rowKeys`): ⋮⋮ to drag, the row's fields, ⋯ (its menu,
  the same as a right-click on the row or Shift+F10 in it), then, apart, a red 🗑 ("Delete … (Undo brings it back)").
  Alt+↑/↓ (Alt+←/→ for a screen's looks) and Ctrl+D work from any field in the row (a board game's zone row has its
  name as a button that opens its panel, its fields being there: the keys work from that button, its ⋮⋮ and its ⋯).
  Tokens, stats, shops and what they sell, buttons, zones, wheel slices (the label gets the room: ↻ Spin again is in
  the slice's ⋯, ticked when on, and in its ▸ More; a slice that spins again says "↻ again" after its label, a click
  turning it off), a deal's parts (with
  Enter in a name for the next part and Backspace in an empty one), dice and ranges of totals, choices; ▶ Play's
  players keep ▲ ▼ in view. A token's dropdowns are labelled Whose and Shows (Kind and Shown as in its ▸ More), a
  stat's Kind, Whose and Shows; a die How many and Sides (with "1d6"); a deal part How many get it and Their card also shows.
  🔊 Sounds' rows, Checklist lines and the Tiebreaker's entry have menus too (off, the entry reads **＋ Add tiebreaker
  (optional)** and a click turns it on, one step, with the keys in its question; its page's ☑ Include a tiebreaker clue
  turns it off; its menu starts with what a click does, ❓ Open it or ＋ Add tiebreaker, and ends, red, with 🗑 Turn it
  off while it's on), and an RPG world's ⋯ has ✎ Rename world,
  ⧉ Duplicate world (this round plays the copy: worldedit `duplicateWorld`) and 🗑 Delete world.
- **The sidebar** lists the rounds, then the Game pages, with the **Checklist** pinned at its foot: its heading counts
  what's left to fix and the notes ("Checklist · ⚠ 2 · ℹ 1 ▾") and stays in view however long the list is (a long list
  scrolls in its own box, at most about a third of the height). The heading folds the list to itself (▸) and opens it
  (▾); it starts folded on a window under 800 px high, where the lines would cover the sidebar's own tabs, and the
  choice is kept (`prefs.checklistFolded`). When more of the sidebar is below, a fade over the checklist's top edge says
  it scrolls. A round's problems make one line, and so do the tiebreaker's ("Tiebreaker: no question, no answer", going
  to the first side left empty, else to its 🤫 card, checked as a Final's are): two or three are named in it, the round's name once, more are counted ("3 things to
  fix"), as is a line that wouldn't fit (checklist.ts `inline`). Until the game has a round it leaves out a new game's own lines (no title, players or rounds yet: `Problem.starter`), as the first screen says what to do.
  A question is checked wherever it's asked (validate.ts): its ✍ multiple choice, with ✍ ticked (an empty choice, only
  one, two the same; a note when none is marked ✔ Right), and its 🤫 cards (an empty one, more than six, what of one won't
  reach a phone; notes on a name that repeats the question, the answer or what's on it, and on two named alike): a
  tile's, a Final's, the tiebreaker's, and an ❓ Ask a question button's on a board game's space or zone, an RPG object, a
  wheel slice, a die face or a token's Spend ("Race: a question on “Jail” has an empty choice"). A button's goes to where
  the button is, is said once for an object on several looks of a screen, and its choices' faults once for a board game
  round, at the first place with each; an empty question or answer there gets no line (a dare or a prompt has none). In
  one window ✅ Before you start says "a secret space", "a hidden object on “Cave”" or "🔒 Token 1: check its settings" in
  place of a name viewers mustn't read, and never the name of a question's 🤫 card, which may be the answer: it's "card
  1", a name that repeats the answer is "check its cards’ names", and a deleted file on a card, or on a 🔒 token, is said
  with only how many places use it ("1 deleted file still used (1 place)"). No label is cut to "…": a long one goes on
  two lines, and "(optional)" sits on a small line under its name.
- **A slides round's page** says how it plays in its header's line, and its slide is no taller than the window has
  room for below the round name, notes, slide tabs and Text box, so the whole slide shows on a laptop screen. The Text
  box (the slide's main text) comes under the slide tabs that pick the slide.

### 5.2 Board editor
- A grid view of the round that mirrors the play board. Click a category header or tile to edit it.
- **🎁 Question rewards** (`rewards.ts`): a right answer on a tile can also give tokens (🎟 Tickets, a
  🗝 Key: any number each player has their own of, added to), with its points or instead of them (Value 0: no
  `noPoints` flag). Kept as `Action` lists of `do: 'stat'` adds only (`isRewardAction`; an older file's item gifts are
  made adds on load, no Who: it's whoever is judged right): `Clue.onRight`
  (left out: as its category's, else its row's; `[]` or null: none, ignoring both), `Category.onRight` (left out: as
  each row's; never `[]`; a category moved, duplicated, copied or pasted over another carries it) and `BoardRound.rowOnRight` (parallel to `values`, by position like them: inserting, moving and deleting
  rows, and the Rows box, keep it as long as the values; a round copied or pasted carries it). One resolver,
  `clueOnRight` beside `clueValue`: the tile's own, else its category's, else its row's. The editor shows them only once
  the game has a token each player holds: under each **Row values** box a "＋ also gives" chip (set: "🎁 🎟 1"), the
  same chip on a line of its own under each category's header (its ⋯ menu has **🎁 Also gives…** too), and beside a
  clue's **Value** a "🎁 Gives…" chip (greyed: the row's, as Value's placeholder; the category's says so, "As the
  category's: 🎟 1", as it goes over the row's); each opens the one window (`RewardDialog`) with the button list
  (`ActionListEditor`'s `reward` mode, its button **＋ Tokens**: + amount, at least 1, and the token, no Who or Take),
  a tile's with **As the category's (or row's) / Its own… / None (ignore …)**. The checklist warns about one that points
  at a token deleted since (or one that isn't each player's own), and notes one giving a 🔒 token (given quietly, never
  on its tile). A one-of-a-kind token someone holds is not given again ("Bob has Mario: not given"; tokens spec §4).
- **⚖ This round's rules** (`RoundRulesFields.svelte`), a fold under the board's settings (and on a slides, RPG, board
  game or Final round's page, with the rules that kind has: `ROUND_RULES` in model.ts). Closed, it says the rules as the
  round plays them: what it sets, then the rest "as ⚖ Game rules" ("In seat order · as ⚖ Game rules: misses cost points
  · 🏅 1 for last, +1 each place up"; `rulesgist.ts`, which never names a token viewers can't see). **Misses**: as ⚖ Game rules say
  (left out), cost nothing, or cost points.
  **🏅 Placement points**: "5, 3, 2, 1, 0" (blank: the game's, else N down to 1, said "1 for last, +1 each place up"
  (`PLACEMENT_DEFAULT` in rank.ts) in its grey hint and the gist; a box that can't be one keeps what it had). **Big number on the plates**: the score, or a number each player has their own of that viewers see (one set
  that can't be, gone or host only, shows as "⚠ … — pick another"); its step reads "Big number in round “…”: Tickets".
  **The plates show** (a board, an RPG or board game round, a Final): **As 💠 Tokens & stats says (🎟 Tickets, ❤ Lives)**
  (left out; the gist lists up to three, then "+N"), **Nothing but the score** (`'none'`), or **Only these:** with one
  tick per token or stat viewers see (`data-round-plates-pick`: the players' numbers and Yes/no stats, text and tags only
  in RPG and board game rounds, then the game's and opponents' tokens marked "· its own plate"). Choosing Only these
  ticks what the round shows now, so nothing moves until a tick changes; none ticked is not Nothing but the score
  (👁 Show still works there). The gist says "On the plates: …" only when the round has its own. **Who picks next** (a board): as ⚖ Game rules say,
  whoever scores, the picker keeps it, in seat order, or whoever scores else the next seat (the same words as ⚖ Game
  rules', `PICKER_WORDS` in picker.ts). **Players with a score of 0 or less** (a Final): as ⚖ Game rules say ("can play", or
  with its Classic Final on "sit it out: the Classic Final", the gist's words), can play, or sit it out. Each change is one step, named for the round ("Who picks
  next: in seat order in round “Jeopardy!”"). At the fold's end, **⚖ Game rules…** opens the game's rules in a window
  (also beside a partner clue's "After a miss"), each change an editor step; not while the game is being played (the
  host panel's ⚖ Rules is for that). Mid-game, the host panel's ⚖ Rules opens a window titled ⚖ Rules: "This round: <name>", this fold
  (open) for the round being played: each change goes to the game played and, as one step, to the editor's copy; the
  game's rules under it say beside one the round sets otherwise "(this round: …)", and the ⚖ button's tooltip says what
  the round sets ("This round: misses cost nothing"); then "Every round", the game's rules. ⚖ Rules (the pre-game
  card's heading too) is in parts: Scoring, Turns (Who picks next, Most
  players, and **📱 A pass is final (no taking it back)**, shown in the editor's ⚖ Game rules… always and on ▶ Play
  while phone buzzers are on; its closed line says "Passes are final"), Final & specials, Countdown, Round intro, Host panel (the quick ✔/✘); its closed line names every rule
  that isn't the default. Before the game, under a rule some rounds set their own way, a muted line names them, by name
  only ("Double Jeopardy! sets its own", "Round 1 & Round 2 set their own": rulesgist.ts roundsOwning). With phone buzzers on, Countdown has **Open the buzzers** (When the clue opens / When I press U
  (after reading it)), before and during the game, after the auto-start tick: set mid-game, it counts from the next
  clue (a clue already open keeps how it opened; a tile with no answer step always opens on U); its closed line says "Buzzers open on U" when that's set. With phone
  buzzers off it isn't shown (the value is kept). The 📱 chip's pop-up says it in one line ("Buzzers open with the clue ·
  ⚖ Rules ›"), whose ⚖ Rules › opens this window with the select ringed and the keys in it. At the window's foot, after
  Every round, **📺 On stream** (OnStream.svelte, the pre-game fold's body, `during`): the cover card's words, the
  captions, the join code's corner (phones on), Reduce motion on stream; not the “Starting soon” card or its countdown
  (a pre-game screen). Each change is `setStream` (streamset.ts), as before the game: in the game played at once (the
  cover's words change on stream while it's up) and one step in the editor's copy, named "Be right back card text
  “…”". The ⬛ Be right back button's right-click menu has one line, **✎ The card’s words…**, which opens this window
  with the keys in the card's words (the pre-game field's name: **⬛ Be right back card (K)**).
- Add/remove/reorder categories and rows (drag and drop, or `Alt`+`←`/`→` on a tile or a category's name for its
  category and `Alt`+`↑`/`↓` on a tile for its row, the keys going with it). Duplicate a category. Make a tile a
  **⬚ Empty tile** (its one name: the clue editor's "⬚ Empty tile (not played)", the tile menu's ⬚ Empty tile).
- A tile's right-click menu has a **Make it a…** group, the kind it is ticked: Standard · ⭐ Daily Double · 🤝 Partner
  clue · 🎡 Wheel tile… · 🎲 Dice tile… · 💰 Everyone wagers · 📽️ Just slides, then ✍ Everyone answers (standard tiles; on or off; greyed
  and unticked on a Just slides one, its tooltip saying why), 🚫 No Pass (on or off, one step; ticked and greyed where it's always on, its tooltip saying why) and ⬚ Empty tile. A wheel or dice tile opens
  the clue editor with the keys in its Which wheel / Which dice box. Which wheel lists 🎯 Pick a player, the game's own
  wheels, a **Ready-made (adds a copy to the game)** group (the wheels of 🎡 › 📋 Ready-made wheel ▾: picked, one is added to the game and the tile
  uses it, one undo step) and ＋ Add wheel…. In play, a wheel or dice tile with nothing to ask says so in the host
  panel's status line as what to do: "🎡 Wheel tile · spin it (W)" / "🎲 Dice tile · roll it (D)", then "· spun" /
  "· rolled".
- Every clue editor has **🚫 No Pass (everyone must play)** beside ✍ Everyone answers (under 1900 px wide, just "🚫 No
  Pass"). On a standard (not ✍), wheel or dice tile it's the author's (`Clue.mustPlay`, off by default and in older
  games): with phone buzzers its phones offer no Pass (§6.3), and the tile wears a 🚫 badge on the board (", no Pass"
  in its spoken label). On a ✍ clue, a Daily Double, a partner clue or a 💰 wager tile, and in the Final's editor, it shows ticked and
  greyed, its tooltip saying why: those never offer Pass, and their tiles wear no 🚫.
- **💰 Everyone wagers** (the Type box, or Make it a…; `Clue.wager`, §6.4 "An Everyone wagers tile"): a line under the
  options says how it plays. Its ✍ tick reads as a Final's, "✍ Players type their answers on their phones" ("✍ Players type
  their answers" in the tile's menu; `Clue.everyone`, steps "Typed answers on / off for Memes $400"), its choices as a
  Final's (no ✔ Judge all), and its 🤫 cards go to everyone playing it (a new one's start) or nobody.
  The 🎁 chip is as on any tile, its tooltip saying every player judged right gets it. Taking another Type takes
  the field off; a reward stays, and cards for everyone playing go to nobody. On the board page it wears one 💰 (", everyone
  wagers" in its spoken label), never ✍ nor 🚫.
- **📽️ Just slides** (the Type box, or Make it a…; a Standard tile with `Clue.noAnswer`): the tile is its slides alone,
  with no Reveal step (§6.3), say a board of covered pictures the host uncovers as the players (or teams) pick them. Its
  editor is a slides round's: tabs Slide 1, Slide 2… and its 🤫 cards, no Answer tab or box, the first quick box **Text**,
  no ⧉ Same as the answer. A line under the options says Next (N) goes back to the board after the last slide, then what
  its phones do (in a game with phone buzzers, they stay off until `U`), then that its answer slide is kept, if anything
  is on it. The Value box's tooltip says that at 0 ▦ Done never asks about a picked player's points. Its
  answer slide is kept, unused, until it's given another Type, and the checklist and the validation panel don't count it as a missing answer. Picking the Type says so in a toast.
  - ✍ Everyone answers is greyed and unticked on it, its tooltip saying why (there's no answer to judge the typed ones
    against) and that a Standard tile has it. A tick and multiple choices set before are kept with no effect
    (`takesTyped` in model.ts: what every part of play, the board's marks and the checks ask, never `Clue.everyone`
    itself), as on a Daily Double, and are back with Standard. Until then the tile plays without typed answers.
  - What it keeps turns up nowhere in its editor: a card's bar never says it shows the answer, and a 👁 Show / 🙈 Hide button
    offers nothing hidden on that slide (one aimed there already keeps it). The History's places for its slides are "Slide", "Slide 2".
  - On the board page it wears 📽️ (", just slides" in its spoken label) and no red "No answer"; with its first slide
    empty it says "Nothing on its slide yet".
  - A Daily Double, partner clue, wheel or dice tile ticked No answer before this was a Type keeps both (no new one can be
    made). Its window has the same tabs and boxes, says "This ⭐ Daily Double was ticked No answer in an earlier version…"
    and has **＋ Give it an answer step**, which brings the Answer tab back with what was on it; its tile on the board
    page says "No answer step" in grey. Any other Type gives it its answer step back too, with a toast.
  - The Type box and Make it a… make a tile's Type by the same `makeTile` (tiletype.ts).
- Tile badges show the clue type (DD, wheel, dice, 🤝, 💰, 📽️), whether media is attached, and whether the answer is missing.
- **Daily Doubles**: toggle any tile as a DD by hand, or press **Randomize Daily Doubles** to place `dailyDoubleCount`
  of them at random, one a category (asked for more, it places what fits, says “Placed 6 of 8 Daily Doubles: one a
  category”, and the box then says 6; at 0 it's greyed). Placement is weighted toward the lower (higher-value) rows like
  on TV, and it never picks empty, wheel/dice or 💰 Everyone wagers tiles, nor one with no answer step (`Clue.noAnswer`). The hint under it says how many are on the board and how many
  Start game places, by the checklist's rule. ⭐ Daily Doubles and 🤝 Partner clues sit on a line of their own under the
  row values, as two fixed columns (one on a phone), each hint under its box, so a box never moves while you type; the
  two hints are level, even where Partner clues' Plays and 🤫 Card take a second line (a laptop). Pressing it again re-rolls the placement. The DD positions are visible only in the editor and the host view.
- **🤝 Partner clues** (PARTNER-CLUES-SPEC.md §21, P4): make any tile one by hand, or set how many next to ⭐ Daily
  Doubles and press **🔀 Randomize** to place `partnerCount` of them at random, spread over the categories, only on
  tiles with a written question and answer and never on a Daily Double, a 💰 Everyone wagers tile or a tile with no answer
  step (the answer it keeps is unused). A tile that was a partner clue keeps its own
  rules and cards; any other plays the round's game (`partnerGame`, Describe it by default) with a first 🤫 card that
  copies the tile's answer (or an empty one, `partnerCardFrom`). Start game places the ones still missing. One made or
  pasted by hand raises the box to the number on the board, as a Daily Double does, and the Plays and 🤫 Card choices
  show once any partner clue is on the board. One made by hand (the Type box, Make it a…, a paste or a copy-drop) on a
  tile with an answer and no card written on or named starts as a placed one does, its Card 1 a copy of the answer
  (`partnerCardFrom` 'empty' keeps it empty): one step, "Made Movies $400 a partner clue (card: a copy of the answer)",
  and a toast. A pasted or copy-dropped one keeps the cards it was set up with (who each goes to, their phone lines):
  the copy goes on its Card 1 when that one goes to the giver, and none at all when it goes to anyone else. **⧉ Same as the answer** is in the corner of an empty card's words box (the clue and Final editors), and
  a checklist line about an empty card on a tile, a Final or the tiebreaker with an answer has a ⧉ beside it (and in its menu) for the
  first such card. In the clue editor a partner clue's rules are one line, always in view: 🤝 Game [▾] · Who describes:
  (•) the partner ( ) the picker · Who plays [▾] (the picker and one partner, partners the wheel picks with how many,
  2–12, the picker against everyone else, or two teams you make when it opens; against everyone else, **Everyone else
  [▾]** beside it: plays as one side, or each for themselves, where only whoever gets it scores and the picker gives
  the clues when the partner was giving them; with partners the wheel picks, **The partners [▾]** the same; with sides
  Who describes has a third choice, **nobody: a race**) · what it comes to on this tile in
  money · **▸ More rules** (folded at first, then as this computer left it; folded, it lists what's set that isn't the
  usual). Under it: the picker on the wheel (with sides, ☐ A side of several splits its points instead), the typed
  guess, After a miss, Points ("As in Describe it", No penalty, The guesser loses it all, Custom) with its table, ☑ The
  partner never loses points, and the part words; and a **🔔 Buzzers** line: ☐ The guessers buzz in, A wrong guess
  costs [ ]%, ☐ They lose together, and with sides When a side gets it (each scores in full, they split it, only whoever
  answered scores) (PARTNER-CLUES-SPEC.md §25.9). Under them, one sentence says how it plays; what the buzzer server
  keeps of a card is in 📱 On their phone's tooltip. Both hints read alike: "2 on the board · Start places 1 at random", or
  "· all placed", or, short with nothing more to place, why the rest can't go ("· 3 can't go yet: write a question and
  answer on more tiles first"; 🔀 Randomize partner clues is greyed while no tile is written).
- **The Question editor**: a Question is edited in four places, each a head of its own over the same body: the quick boxes
  (Question, Answer, the open 🤫 card's words, 📝 Host notes), the slide tabs with the open slide's tools, keys and menus
  (§5.3), the open card's bar (its name, Goes to, 📱 On their phone), the slide editor, and the note that the question shows
  above the answer. What each head keeps:
  - **a tile's window** (ClueEditor): Type, Value, 🎁, 🚫 No Pass, ⬚ Empty tile, ⏱️ Countdown and the tile's face;
  - **the Final's page**: its name, category, Think time, ✍ Players type their answers, 🚫 No Pass (fixed) and its rules;
  - **the tiebreaker's page**: its ☑ Include a tiebreaker clue, ✍ Everyone answers and ⏱️ Countdown;
  - **an "❓ Ask a question" button's ✎ Question… window** (QuestionDialog): Worth, Who answers, ✍ Everyone answers, ⏱️
    Countdown and 🎁. An undo or redo while it's open shows the tab it changed, and leaves the page under it as it is (the
    place's `ask`, which only this window reads).

  All four mount one `QuestionBody` (question/QuestionBody.svelte), with the slide tabs (SlideTabs) and the steps on a card
  (cardsteps.svelte.ts) written once. The body reads the game being edited (`editedGame()`): in ✎ Edit board during a show,
  the played one. A tile's window holds which tab is open itself (the body's `side`, `qi`, `onCard`, `ci`, `phoneView`), as
  it walks from tile to tile and an ⬚ Empty one has no body. A tile with no answer step gives it `plain`: no Answer tab,
  box or card tools, and its slides are called slides. Alt+←/→ on a slide's tab with nothing to move go to the tile
  beside there (SlideTabs' `tile`); in every other place they do nothing, and never reach the browser's Back.
- **Copying a question between homes**: a question is five parts, its question slides, answer slide, 📝 host notes, multiple
  choices and 🤫 cards; everything else a home has is its own. **📋 Question ▾** in the slide's group (§5.3) of a tile's,
  a Final's and the tiebreaker's editor has 📋 Copy question and 📋 Paste question (questionclip.ts over
  lib/questioncopy.ts). An ⬚ Empty tile's window has the button alone, under its note (QuestionMenu); a button's window
  and a slides round have neither, nor has a tiebreaker that's off.
  - **One slot** (`clipboard.clue`, with `clueFrom` and `clueName`, never saved): 📋 Copy question on a tile is 📋 Copy clue,
    the whole tile; on a Final or the tiebreaker it makes a Standard clue of the five parts. So each paste takes what its
    name says: a **question** is the five parts, a **clue** the whole tile. 📋 Paste clue here on a Final's or the
    tiebreaker's copy makes a Standard tile at the row's value, buzz-in, with the game's default countdown.
  - **📋 Paste question** is one step, replaces the five parts (with fresh ids) and keeps the rest: a Final's name, category,
    Think time, typed tick and rules; the tiebreaker's countdown and ✍ tick; a tile's Type, Value, face, 🎁, 🚫 No Pass,
    countdown and ✍ tick. Only a tile's ⬚ Empty goes. A 🤝 partner clue refuses it: its cards are its game.
  - **An answer and a tile with no answer step**: onto a 📽️ Just slides tile, a question with something on its answer slide
    makes it Standard ("the tile is Standard now: the question has an answer"), one with none leaves it as it is; onto an
    older tile of another type ticked No answer its answer step comes back ("the tile has an answer step again"). A
    question copied from either comes with an empty answer, as its maker never sees the one it keeps: "no answer came with
    it (a Just slides tile)", or "(its tile has no answer step)". 📋 Paste clue still brings the whole tile, that slide too.
  - **Choices** travel only from a home whose players type their answers (a Standard tile or the tiebreaker with ✍, a Final
    unless unticked): elsewhere the maker doesn't see them. Where this home's own tick is off they wait, and the note says so.
  - **Cards** keep their names; six at most. One whose Goes to this home hasn't got goes to nobody: "whoever picked it" and
    "everyone else" are a tile's, "everyone playing" a Final's, the tiebreaker's and a 💰 tile's, a partner clue's parts no
    one else's. (📋 Paste clue here maps a Final's or the tiebreaker's the same way.)
  - **One note** says it ("Pasted the question of Memes $400 onto Final Jeopardy! · 1 card now goes to nobody: Leader
    hint"), with Undo when something was replaced; the first paste since the page opened also says, at its end, what stays the
    home's own. Over the tile's window it's a toast, read there alone: a toast over any window takes up to two lines
    (three up to 600px wide) in the room at its top.
    What the question uses comes along into another game, as a pasted clue's does.
  - **Use as the Final's question**, in a tile's menu after 📋 Paste clue here: copy and paste in one step onto the game's
    Final, what's copied left as it is; the board stays up, and undoing it goes to the Final's tab. Several Finals: a line
    each, "Use as the question of Final round 2" (two of one name add "(round 5)"); none: greyed, "Add a Final Jeopardy
    round first". Not on an Empty tile or a partner clue, and there is none for the tiebreaker.
- **Tile face**: by default a tile shows its value. Optionally, show custom text or an image instead ("???", an emoji,
  a meme face). The value still drives the prefilled score.
- **🙈 Hidden in play, beside a tile's Value** (`Clue.hideValue`; how it plays: §6.2, "A tile's hidden value"; its words:
  hidevalue.ts): the Tile shows box's words are what viewers see in the value's place, with nothing typed "?" (its grey
  placeholder then), and its label ends "(until you show the value)". Without the tick that box's tooltip says the value
  is still said once the tile opens. On a tile with a picture and no words the placeholder is "the picture" and the tick
  promises no "?". Steps: "Hid the value of Memes $400 in play" / "Stopped hiding the value of Memes $400". On the board
  page the tile keeps its real value, with a 🙈 badge (", value hidden in play" in its spoken label). It's the tile's, as
  Value is: 📋 Copy clue and a swap take it along, 📋 Paste question, another Type and ⌫ Clear clue leave it; greyed on an
  Empty tile. The options' row is no taller than it was before the tick at 1000 px wide and from 1280 up (but for a dice
  or 💰 wager tile near 1300 with 🎁 in the row too); between about 1015 and 1275 it can take a line more. What makes the
  room: the words in brackets go as the window narrows (✍'s and No Pass's under 1900 px; Tile shows', Empty's and the
  tick's "in play" under 1600), and Tile shows' and Empty's at any width when 🎁, a Which wheel or Which dice box or a
  💰 wager tile's ✍ is in the row; the wheel or dice box is at most 130 px wide under 1600; Value (with no up and down
  buttons) and Tile shows are narrower from 1300 down; and from 1100 px down the other ticks go after the boxes.
  - In the tile's menu: **🙈 Value hidden in play**, ticked, in a group of its own after Make it a…. In the row's part of
    it and a row value's menu: **🙈 Hide this row's values in play**, or **👁 Stop hiding this row's values** once every tile
    played in it is ticked; in a category's: **🙈 Hide its values in play** / **👁 Stop hiding its values**. One step each
    ("Hid the values of row 2 in play", "Stopped hiding the values of “Memes”") that ticks each tile (`setValuesHidden`):
    Empty ones are left as they are, and a row added later isn't hidden.
- Validation panel: empty clues, missing answers, broken media, and duplicate player colors.

### 5.3 Slide editor (question / answer / category header / Final)
- 16:9 canvas with snapping guides, grid, and alignment tools (left/center/right, distribute).
- Its words follow its host (`nouns`, slide/nouns.ts, shared with its Inspector, ItemBar, LayerMenu and LayersPanel):
  items on a slide; objects on a screen in the RPG screen editor (its 💠 Tokens ▾ adds a pile of tokens, so they aren't
  “items” there); pictures on the board in a board game's 🖼 Board backdrop. The hint and Tips, Move to the screen's…,
  “2 objects selected”, 📋 Copy screen and the History's steps all say them.
- Its `overlay`: a guide its host draws over the slide while it's edited (z-index 998, under the ribbon and the edit
  layer; inert, so every click and drag goes through; never in a preview, never saved). A board game's 🖼 Board backdrop
  draws the board's spaces and links there, faint, behind ⬤ Spaces over it (a RememberedFold, `jb.backdropPath`, on
  until first turned off).
- Insert: 🅣 Text, 🖼️ Picture, 🎞️ Video, 🔊 Sound, Shape. Drag-drop files onto the canvas. Shape ▾ is in sections: Shapes (▭ ◯ ― ➝),
  Draw (✏ Freehand line…, one stroke, named "Freehand line" in Layers and the History, "Freehand shape" closed with
  Shift; 🖌 Drawpad…, a whole drawing inserted as a picture named "Drawing"), and on an RPG screen only ⬚ Hotspot (one
  already on another slide keeps showing). On a tile's question slides, **💠 Tokens ▾** after them (the RPG screen's button,
  `TokensAdd.svelte`, whose token there is a pile; here `PrizeAdd.svelte`): each token players hold, put on the slide as its
  picture (or "💠 Mario", its words, with no picture) already set as a 💠 Prize, a little off one already there; then
  ＋ New token…, the 💠 New token box under the button (docs/HOST-UX-SPEC.md 2.2), its name always empty. On an RPG screen
  its ＋ New token… opens the same box (`TokenPop.svelte`, dropping from the button): the selected picture or text box
  becomes a pile of the new token, or with nothing selected a pile of its emoji and name is added (“Token N” is gone).
  A picture or a text box's right-click menu has **💠 Make this a token…** where it can be one: on a tile's question
  slides it opens the Inspector's 💠 Prize box; on a screen the object panel's button of the same name (the thing becomes a
  pile, `role: { class: 'item', item, qty: 1 }`, keeping its buttons). An object's Class set to 💠 Tokens opens that box
  too, and Cancel leaves the class as it was (it no longer takes the game's first token). Every list of tokens ends with
  ＋ New token… (`TokenSelect.svelte`: made in place and picked, in one step "New token “Potion”"; not in one window,
  where the panel is on stream): a button's 💠 Give or take tokens and a 🎁 reward's (ActionListEditor), a pile's token
  (its "One named after it" is gone: a pile saved with none reads "None yet (made up when picked up)"), a shop's
  ＋ Add token to sell ▾ (sold there too); 💠 Tokens & stats' ＋ Add a token is ＋ New token…, the same box; a board
  space's panel has ＋ Token on this space… under When landed on (the token, from the space's picture or emoji and
  name, and a landing `{ do: 'stat', field, op: 'add', amount: 1, who: 'ask' }`, whoever landed there). (From 901 to 1000 px wide the
  toolbar's buttons are slimmer there, so it stays one line and the slide keeps its size.)
- **Background ▾** (on the toolbar, its swatch the background as it is: the picture's thumbnail when it has one; on an RPG
  screen, whose objects fill the row, it leads the right-hand group before ▶ Preview, and the add buttons wrap instead): Color
  with ↺ Theme color (↺ Default color on a board game's or RPG screen's slide); the picture as a thumbnail with Change…
  and ⌫ Clear picture (the color stays), or 🖼 Add a picture…; then ↺ Reset background apart, for both. Every button is
  always there, greyed when it can't act, so the box keeps its size while the color changes. Each change is one undo
  step.
- Transform: move, resize, rotate, z-order, lock, duplicate, delete, multi-select, and copy/paste between slides.
- **Opening an item**: a double-click, or Enter with one item selected, opens its editor: a text box its Text field, a
  picture ✎ Edit image, a video or sound ✎ Edit video / sound (or its Plays from box, as ✎ Edit the part it plays,
  when its file can't be edited there), a link its Link box, a shape its Fill (a line its Color); the item menu's ✎ Edit shows the keys for every
  kind. F2 edits a text box's text, and renames any other item in the Layers list. After an item is added (🖼️ Picture,
  🎞️ Video, 🔊 Sound, 🌐 Link, a drop or a paste) the keys are on the slide.
- **Slide tabs** (a clue's, the tiebreaker's, a Final's, a question button's, a slides round's): right after them, one group for the open
  slide (SlideGroup), always there and greyed where it can't act, all the same small button: ＋ Add slide (＋ 🤫 Card) · ⧉ Duplicate slide · 📋 Copy
  slide · 📋 Paste slide (the safe paste: the copied slide as a new slide after this one, before the answer from the
  Answer's tab; its ▾: Paste over this slide, one undo step with ↶ Undo in the note) · 📋 Question ▾ (a tile's, a Final's and
  the tiebreaker's: 📋 Copy question, 📋 Paste question, §5.2) · ◀ ▶ · 🗑 Delete slide apart at the right. On a 🤫 card's tab they're the card's: ⧉ Duplicate card, ◀ ▶ among the cards, 🗑 Delete card (it left the card's
  bar). The tab row stays one line from 900 px up (the tabs scroll first). A right-click on a tab, or Shift+F10 on it,
  opens it with its menu (slidetabs.ts, in the one order): a question slide's ⧉ Duplicate slide · 📋 Copy slide · 📋
  Paste as a new slide after it · 📋 Paste over it · ◀ Move earlier · ▶ Move later · 🗑 Delete slide; the Answer's 📋
  Copy slide · 📋 Paste as a new slide before it · 📋 Paste over it · ＋ Add a question slide before it; a card's ⧉ Same
  as the answer · 📱 On their phone · ✎ Rename · ⧉ Duplicate card · 📋 Copy slide · ◀ ▶ · 🗑 Delete card. Ctrl+C on a
  focused tab copies its slide; Ctrl+V pastes the copied slide as a new one when a slide was copied after any items (a
  card's tab, or items copied since, keep their paste onto the slide, and the tab's menu then shows no Ctrl+V beside
  its paste as a new slide). Ctrl+D and Alt+←/→ work on a card's tab too. A
  tab's tooltip starts with its slide's first words ("S3 · “House rules”"). The slide editor's toolbar keeps only what
  goes on a slide, the background, ▶ Preview, sound and ↶ ↷ (📋 Copy slide and 📋 Paste over this slide are in the
  slide's right-click menu everywhere, for slides with no tabs too). While previewing, ▶ Preview's place holds ↻ Replay
  and ■ Stop (one cell, as wide as the wider of the two, so starting a preview never changes the toolbar's width).
- **The selected item's bar** (ItemBar), pinned at the top of the side panel, there in every state so the panel never
  moves as things are selected: the item's icon and name (several: "3 items selected"; none: "Nothing selected", its
  buttons greyed) and ⋯ for its menu (none selected: the slide's), then its edit (as its menu names it: ✎ Edit text, ✎
  Edit image…, ✎ Edit video… / sound…, ✎ Edit fill…; a link's Test link ↗), ⧉ Duplicate, 🔒 Lock (pressed when locked,
  half for a mix) and 🗑 Delete apart at the right (greyed while all of it is locked). The Inspector below has the
  item's settings only. On the slide, a ⋯ just outside the selection's top-right corner (clear of its handles and the
  rotate knob; beside its left edge for an item in the slide's top-right corner, under it for one along the whole top;
  inside the corner only when the selection fills the slide; never drawn in a preview or a thumbnail) opens the same
  menu. 🖼 Board images has the same bar.
- **Right-click menus** (LayerMenu, its own component, in the editors' one order; Shift+F10 on the canvas or a Layers
  row too, and 🖼 Board images the same): an item's is headed by its name, then the items stacked there to pick from,
  ✎ Edit… (Double-click / Enter) · 🔁 Use another picture… / video… / sound… (only this item) · ✎ Rename (F2 where
  it renames) · ⧉ Duplicate · ✂ Cut · 📋 Copy · 📋 Paste · ⤒ Bring to front · ↑ Bring forward · ↓ Send backward · ⤓ Send to back
  · Align ▸ · 🔒 Lock · 👁 Hide while editing (an RPG object's 🤫 Secret and ＋ Add button…) · 🗑 Delete. A right-click
  follows a left click's rule: beside the words of a text box that isn't selected it's an empty spot, so a full-slide
  question gives the slide's menu (its "Select an item here" lists the text box): ＋ Text here · 📋 Paste here · 📋 Copy
  slide · 📋 Paste over this slide · 🎨 Background… (the toolbar's Background box, at the pointer) · Select all, led by
  the item's ✎ Edit and Align ▸ when the slide holds only one.
- **Text controls**: font (bundled + uploaded), size, auto-fit, weight/italic/underline, color, alignment
  (horizontal + vertical), line height, letter spacing, outline/stroke, drop shadow, glow, background
  box, and inline rich text (per-word color and bold).
- **Effects / animations** (entrance, per element): none, fade, pop/zoom, slide from edge, typewriter
  (text), shake, and spin. Optional delay. Plays when the slide is shown.
- **🙈 Hidden in play** (the Inspector's section on a clue's, a Final's, a slides round's and the tiebreaker's slides, an
  "❓ Ask a question" button's question and answer slides (✎ Question…; each firing starts with them covered again: the
  asking step forgets what the record says of them, hidden.ts `coverSlidesAgain`, so its Undo puts that back), and
  on the stage's items in play; never a 🤫 card's, nor a board's pictures, `ElementBase.cover`; an RPG screen's objects
  have the same select in their own panel, ObjectPanel, and the screen menu's 🙈 Hidden in play ▸, `coverable="screen"`:
  it writes `secret` with every hidden look, never 🏅 ranked): Not hidden · Under a numbered card ·
  Blurred · Gone (`'hidden'`). A card has **Card's words** (up to 40 letters; left empty, its number among the slide's items with
  a cover, 1, 2, 3…, in their order, which doesn't change as they're uncovered) and **Card's color** (the theme's tile
  color until set). In the editor a covered item shows as it is, with a 🙈 badge of its card's words. In play
  viewers see the card, the item blurred, or nothing, until the host clicks it or uncovers it from its menu or the host
  panel's 🙈 Hidden here row (§6.2), one at a time or all at once.
- **💠 Prize** (the Inspector's section after it, `ElementBase.gives`, for a picture or a text box on a tile's question
  slides, whatever its Type but 💰 Everyone wagers; never its answer slide or a 🤫 card, nor a Final's, the tiebreaker's or a
  slides round's): Not a prize · each token players hold · **💠 Make this a token…** (a picture's or a text box's: the
  **💠 New token** box, `TokenBox.svelte` with `newtoken.ts`, the same box as everywhere a token is made, docs/HOST-UX-SPEC.md
  2.2. Its name is empty to start with, as the name reaches the plates on stream and a file's name must not, except a text
  box's, whose first line (to 40 letters) it takes; its look is the picture, or the words; its ticks One of a kind and On the plates start on, 🔒 Host only off; the token is made in the next
  color. 💠 Tokens ▾ above the slide opens the same box with an emoji box and starting as a count. A name the game has
  already links that token, said in the box, its button "Use Crown", and a toast). A token players can have several of has **How many**. ⧉ Duplicate slide copies it; ＋ Add slide's empty
  box and one emptied by ⌫ Clear clue or 📥 Import clues have none. What it gives is handed out by hand in play (§6.2, the
  Give group), any of them or none: not the tile's 🎁, which a ✔ Right gives whole and the board tile names (each points at
  the other). In the editor the item wears a badge of it beside its 🙈 one ("💠 Mario", "💠 3 🎟 Tickets", "💠 ⚠" when the token is
  gone, a stat, or not each player's own: the select says which); in play it wears none, in either window. Deleting the
  token takes it off every slide, and the note counts them ("2 pictures no longer give it"). The checklist warns of prizes
  that give nothing, by round only.
- "Apply style to all clues in round/game" and "Save as slide template."
- Default template: centered, auto-fit clue text in the classic style: the game's **clue text** (🎨 Theme › Clue text,
  §5.7), which **Use this style elsewhere › Everything in the whole game** sets from any question's text. The other
  scopes (this category, this round, the game's questions or answers) are one-off copies that leave it as it is.

### 5.4 Image editor (modal; non-destructive; original kept)
- The image, drawing (🖌 Drawpad) and video windows work alike: the header is the title and the file's facts, then ↶
  Undo · ↷ Redo · Reset (apart; the Drawpad's clears the drawing, undoable) · Use original (an edited picture's) ·
  Cancel · Apply / Insert drawing · ✕ (✎ Edit video / sound has no Cancel there: its foot has Save as a new file or
  Only this item at the left, then Cancel and Apply / Apply to all N at the right). Ctrl+Enter applies in all three, Esc asks before throwing changes
  away (Discard, or Keep editing / Keep drawing), and ✂ Crop is a toggle that reads ✓ Done cropping while pressed, the
  shapes and Remove crop by it.
- Tools: ✋ Select (M), ✂ Crop (C; C again is done cropping), 🖌 Draw (D), 🅣 Text (T), 😂 Sticker (S), each key in its
  tooltip and never while typing in a box. The chosen tool's options come first in the side panel.
- Crop (free / 16:9 / 4:3 / 1:1 / 9:16), rotate 90° and free, flip H/V, and resize.
- Filters: brightness, contrast, saturation, hue, blur, grayscale, sepia, and invert.
- Text overlays (meme style: Impact-like font, stroke) and **stickers/emoji**. The side panel says what it changes: This
  caption / This sticker (its own Size and Rotation) and Whole picture (⟲ ⟳ 90°, flips, Straighten, Picture size). ✋
  Select (M) selects and moves them; a right-click (or Shift+F10) on one gives ✎ Edit text · ⧉ Duplicate · 🗑 Delete,
  and a double-click on a caption puts the cursor in its words.
- Brush / annotate: color, size, eraser, and undo.
- Output: edits are stored as parameters and baked into a rendered PNG (JPEG for a photo with no see-through parts) cached with the pack; a moving GIF stays a moving GIF, every frame edited, each with its own colours (`src/lib/gifedit.ts`, `gifwrite.ts`). "Reset to original" is always available.

### 5.5 Media
- Accepted: **Images** png, jpg/jpeg, gif (animated), webp, svg, avif · **Video** mp4 (H.264/AAC), webm, mov*, mkv*, mts/m2ts* (a camcorder's MPEG-TS), ogv · **Audio** mp3, wav, ogg, m4a/aac, flac, opus.
  `*` Playback depends on the browser's codec support. In the editor, each stored video and sound is read for what's
  inside it (its file type by its content, and each track's codec, asked of the browser with the track's own codec
  string); for an MKV, MOV or MPEG-TS, an HEVC or AV1 picture, or uncompressed sound outside a WAV, a hidden, muted
  page element also plays a moment of it, to see whether it opens, decodes frames and decodes sound. 🖼 Media then
  says "won't play here" or "plays without its sound here" (its title says why: an HEVC picture, Dolby Digital
  sound…), and the checklist counts them. A file the app can't read keeps the type-based warning ("may not play"),
  as does one not checked yet; once checked, its card also says, on a line of its own, to convert it to MP4 (H.264)
  or MP3 with another program and then Replace everywhere… (the card's strong button then), and the checklist's line
  says 🖼 Media says what to do.
- A picture (not an SVG) is decoded as it's added, from every way in (upload, drop, paste, Replace…, a link's copy): one
  the browser can't show (damaged, or not really a picture) is refused with a toast ("“pic.png” can't be shown: it may
  be damaged, or not really a picture…"), as a HEIC photo is. One already in a game (kept from before) says so on its
  slide in the editor and the host's copy of the stage ("Couldn't show this picture (a damaged file?)", no file name),
  where viewers see an empty spot. A picture that takes over 5 s to decode is let in unchecked.
- **🔄 Convert** (editor only): a video or sound added in the editor that won't play here (or plays without its sound)
  gets a note at the top of the editor and a toast (naming nothing; added in the clue editor, which covers that
  note, the toast points to the item's own panel and its 🔄 Convert…; added in a window with no such panel, a wheel
  slice's say, to the note once the windows are closed). The fix puts a file that plays in its place,
  everywhere it's used (on stream too), as one undo step: its tracks copied into a type this browser opens when only
  the file type is the trouble (quick, nothing lost: an MKV into a WebM or an MP4, an .mts's MP3 sound into an MP4), a
  track made again in this browser's own codecs otherwise (🔄 Convert's window says what it costs first), or a sound
  this browser can't read (Dolby Digital or DTS, in most browsers) left out when the picture gains a type phones and
  Safari open. A fix whose result wouldn't play here isn't offered; the words say why and what to do instead. The new
  bytes get a new id (the name's extension follows the type), the 🗜 copy for phones goes, and Ctrl+Z puts the old file
  back. 🖼 Media's cards, a slide item's panel and the checklist offer it too, and **↻** repackages a 🤫 card's file that
  plays here but phones can't open (an MKV, a MOV) into a type they take, for everyone. Nothing is checked or converted
  in play.
- **✎ Edit** (editor only): a stored video or sound that plays here can be trimmed (a bar with two handles, Start and
  End boxes, I / O at the playhead), and a video cropped (Free, 16:9, 4:3, 1:1, 9:16) and made smaller (1080p, 720p,
  480p, 360p by its short side, or a percent of it typed in, for a picture of any shape; never bigger), from its 🖼 Media
  card, its slide item's panel or right-click menu. The window shows the size it will come out at (in pixels, under the
  size row) and what it's saved as, and undoes its own changes with Ctrl+Z (once the edit is in, Ctrl+Z closes it and
  puts the old file back, as in 🗜's and 🔄's windows; with nothing changed, Esc just closes it, ✂ Crop pressed or not).
  Nothing is re-encoded where that can be helped: an MP4's trim is exact (an edit list), a sound's is copied
  (uncompressed sound made again as it was, so it's cut to the sample), a WebM's is exact when it starts at a key frame,
  else its picture is made again or, with Quick trim, it starts at the key frame before. A crop or a size makes the
  picture again (H.264 in an MP4 where the browser can, else VP9). Applying puts the new bytes under a new id everywhere
  the file is used (on stream too), as one undo step: items' Plays from / to move with the trim (one whose part was
  cut out plays the whole file, and one the trim cuts short plays what's left of its part: the window says which
  first, and the toast counts them), a video box that had the picture's old shape takes its new one, and the 🗜 copy
  for phones goes (it can be made again at once). Save as a new file keeps both; Only this item (from a slide item
  whose file is used elsewhere) gives that item an edited copy of its own. Toasts and History name no file. Nothing is
  edited in play.
- A media library panel (🖼 Media) lists everything in the game with its size and usage count. "🗑 Delete unused (N)" is
  there while some file is unused (an empty library, or one where everything is used, doesn't show it); files used only on 🤫 cards count as used, and its tooltip says an older copy of the app (which doesn't
  know about cards) would delete them. The checklist has no line for this: there's nothing to fix. Each card keeps its buttons in fixed places: the name row (☐ Select, the name, ⋯ for its menu, then 🗑
  apart at the right end), and the foot (✎ Edit video… or ✎ Edit sound…, as the slide's item bar names it · **Replace everywhere…** · the one fix that
  applies: 🔄 Convert…, else ↻ Make it a…, else 🗜 Make smaller…, offered only for a file on a 🤫 card, the only place
  phones get one). A link's card adds 💾 Store in game and 🌐 Check it still loads; in the browser, once its site has
  refused a copy (no CORS header), ⬇ Download it… (the file in a tab of its own) and 💾 Try again instead, saying to put
  the downloaded file in with Replace everywhere…, then the strong button. **used 3× ▾** (plain "unused" when nothing uses it) drops the list of places, in the History's words
  ("Jeopardy! › Memes › $400 › Question", "Theme › background picture", "Sounds › Round intro"; `filePlaces` in
  historylabel.ts, from `mediaPaths` in usage.ts), each going there with goTo and flashing it (a sound's row, the
  theme's picture row, a slide item, out of any fold it's in). A right-click on a card (Shift+F10 in it, a long press,
  its ⋯) selects it and gives its menu in the editors' one order: ✎ Edit video… / sound… · Replace everywhere… · the fix · ✎ Rename
  (F2) · 🔍 Show where it's used ▸ · 🌐 Check it still loads (links) · 🗑 Delete file (Delete); with several selected, 🗜
  Phone copies for N… and 🗑 Delete N files. A file in use is deleted with no question (↶ Undo brings it back). Until
  then the slide editor (and 🖼️ Board images) marks each picture, video or sound still using it (`itemFileDeleted` in
  usage.ts, drawn by GoneLayer): a dashed ⚠ frame over it (the picture dimmed under it) with an upright badge of its own
  size at its top-left (moved in to stay wholly on the slide) saying "Deleted file: not saved with the game. Undo in 🕘
  History, or 🔁 Use another picture…", a ⚠ on its Layers row and in its menu's list, and at the top of its panel "⚠ Its
  file was deleted: not saved with the game (Undo in 🕘 History, or 🔁 Use another picture…)", as 🔊 Sounds says it on
  a cue's row; ✎ Edit image… isn't offered (on a slide, double-click or Enter goes to 🔁 Use another picture…). A background
  picture's gets a strip along the slide's foot and a note by its thumbnail in Background ▾. Editor only: the stage
  and the slides in play are as they were (and the checklist's "deleted file still used" line stays).
- Per-element playback settings (a video's, a sound's, an online video's or sound's, a YouTube player's): the part
  it plays, **Plays from [0:00.0] to [the end]** (seconds or clock time: 83, 1:23, 1:23.5; empty is the start or the
  end; ↑ / ↓ step 0.1 s, Shift 1 s; kept in seconds as `startAt` / `endAt`, a "to" not after "from" left out with a note),
  with **▶ Try it** (in the editor: that part played in the panel, pressed again it stops) and one line saying it's only
  this item (✎ Edit video… / sound… cuts the file itself); then **When it plays**: autoplay, loop, start muted and
  volume. A picture's, video's or sound's panel (and its right-click menu) has **🔁 Use another picture… / video… /
  sound…** for this item only; 🖼 Media's **Replace everywhere…** swaps the file for every place, on stream too. The
  History says "Changed where video “clip.webm” plays from".
- **Online links (optional)**: every file picker (except fonts) has *Paste a link*, and the slide editor has *🌐 Link* (and
  takes pasted or dropped links). One parser (`links.ts`) turns share pages into file addresses (Dropbox, GitHub, Imgur,
  GIPHY, Discord, Pixeldrain, tmpfiles, SharePoint, Google Drive) and explains links that can't work (albums, folders,
  OneDrive personal, Box viewer, MEGA, Tenor pages, unsigned or expired Discord links).
  - The editor first tries to **download a copy into the game** (the browser can only when the site sends
    `Access-Control-Allow-Origin`; the desktop app downloads natively from any site). The bytes decide the type (magic
    numbers), except that MP4, WebM and Matroska look the same with or without pictures: an audio Content-Type or file
    name (`.m4a`, `.weba`, `.opus`, `.mka`), or a sound spot when nothing says video, makes one a sound. A web page is
    refused, files over 150 MB ask first and over 1 GB are never saved (a "no" or an oversize file falls back to a live
    link, and the message says why). The copy is ordinary game media (offline, packed, editable) that remembers its
    `source`.
  - Otherwise, if the link plays in a plain `<img>`/`<video>` (no permission needed), it's added as a **live link**
    (`MediaRef.url`): it plays from the internet during the show, from both windows. The Media tab marks it 🌐 with the site,
    *💾 Store in game* (downloads it later under the same id; in the browser, a site known this visit to refuse copies gets
    *⬇ Download it…* and *💾 Try again* instead, `noCopyLinks`) and *🌐 Check it still loads*; the checklist counts what plays from the internet
    and warns about temporary or expired links. Pages send no referrer (`<meta name="referrer" content="no-referrer">`,
    YouTube and site players ask for theirs explicitly).
  - **Google Drive** refuses its files to web pages (403 for any other site, `file://` and the desktop webview included).
    The desktop app downloads them natively, following the virus-scan form of big files and explaining sign-in, quota and
    "downloads turned off" pages. In the browser, pictures show through Google's image link (`lh3`, thumbnail fallback);
    video and sound can go on a slide as **Google Drive's player** (`EmbedEl` kind `drive`): an iframe of `/preview` only on
    the screen viewers watch (audience window, or the stage in single-window mode), a card for the host and the editor. The
    host can restart it, stop it or open it in a window, but not pause or seek it, and nothing swaps to it automatically.
    *⬇ Download from Drive* (a top-level visit, which Google allows) is always offered, followed by adding the file.
- **YouTube fallback (required)**: the IFrame player may refuse to play from a `file://` page (YouTube requires a referrer).
  The embed is treated as best-effort:
  - Failure is detected by a player `onError` (e.g. codes 2/5/100/101/150/153), or by no `onReady` within ~6 s.
  - On failure, the element shows a clear **"▶ Open on YouTube"** card in place of the player (the video thumbnail if it loads,
    the title/URL otherwise).
  - Clicking it (host view, or the `Y` shortcut) opens the **actual YouTube watch page** (`youtube.com/watch?v=…&t=<startAt>`)
    in a **popup window** sized 1280×720, so it can be window-captured in OBS or dragged onto the stream.
  - An "Open on YouTube" button is **always** available in the host's media controls, even when the embed works.
  - Live links (and older games' direct media URLs) that fail to load get the same "Open link" popup fallback, in the
    host's media controls and the host's copy of the stage. The screen viewers watch (audience window, single-window
    stage) never shows host-facing messages: a failed picture, sound or video, or an invalid player link, leaves an empty
    spot there.
- YouTube embeds use the IFrame Player API so the standard controls (play/pause, seek, volume, start/end) work the same as for local media.
  Standalone HTML export keeps them (and live links) as links, and says the file needs internet.

### 5.6 Wheel & dice preset editor
- **Wheel**: segments with label, color, and **weight** (the slice size and landing probability are proportional
  to the weight). A live preview shows the percentages. Optional image per segment. Spin duration. "Remove segment after it lands" option.
  A slice's label is as big as the slice allows; a long one that would be smaller than 28 stage px on one line goes onto
  two lines (split at the space that keeps the longer line shortest) on a slice of 30° or more, when that makes it
  bigger. A player's name on the Pick a player wheel stays on one line and gives way to initials instead.
- **Dice**: any number of dice with any number of sides (d2–d1000). Faces show plain numbers by default,
  or custom face labels (e.g. `["Truth","Dare","Drink","Skip","Pick someone","Roll again"]`).
  Optional mapping of total ranges to outcomes. Default quick presets: d4, d6, d8, d10, d12, d20, d100, 2d6.
- **Outcomes are free-form, not points.** Each segment/face is an `Outcome` (§4): a label, plus optional
  details text, media, custom reveal slide, and a When it lands list (below). Examples: punishments ("Talk in an accent until
  your next correct answer"), dares, "Host picks the next category", "Everyone else votes", or plain numbers.
- **When it lands** (in ▸ More): one list, in order, of what the host gets when it lands: buttons the host presses
  (⏱️ Start a countdown, a move, tokens, a pop-up, a 🤫 card…; in a game with a board-game round also ↔ Move ±N,
  ⏭ Skip next turn and 🔁 Roll again, GAMES-MAKER-SPEC §7.10; not 📍 Send to) and score cards the host confirms.
  **＋ points** at its head puts a +500 score card first. A **💯 Change the score** there has a kind ("+/− points",
  "+ dice total × N" on dice, "Multiply score", "Set score (0 = bankrupt)", "Steal points from someone", "Swap scores
  with someone") and **Host confirms as a card** (a new one starts ticked; any kind but plain points is always a
  card, for whoever the spin or roll was for; the row's hint says "The card shows when it lands."). In play the
  buttons are one row, in the list's order, and each card is its own (two cards: two, never combined). The same row is
  in every Buttons list (a space's, a zone's, an RPG object's, a token's Spend, MERGES-3-SPEC §S): a kind, a number and
  the tick, then Who for a plain button, or "For whoever set it off: change it on the card" and the hint "Press the
  button, then confirm on the card." for a card; a new one there starts plain, focused on its Points. Only "+ dice
  total × N" stays a die face's: anywhere else the checklist says "Only a die face can do that", and a paste drops it
  (any other kind and the card tick are kept).
- Presets are saved with the game. Clue types `wheel` and `dice` link to a preset.
- **A 🎲 Roll dice button remembers saved dice by id**, as a board game's Move by does. Its box takes any dice typed in
  (3d6, d3) with no extra click; saved dice's name, typed in any case, links them (`diceId`, the box then says their
  name). Renamed, the button still rolls them, and its row and label ("Roll Chaos dice") say their name now; deleted, it
  says "Those dice no longer exist" in play and the checklist names it. Copied to another game, the dice come along.
  A game saved before links its buttons on load, by the dice's id or exact name, in every button list; a file written
  (and a load) has the button keep the dice's name as it is now (`dice`), so an older app, which matches by name, still
  finds them.

### 5.7 Theme
- Presets: **Classic** (blue board, gold values), **Dark**, **Brainrot Neon**, and **Pastel**.
- Overrides: board background (color/gradient/image/video), tile color, tile font/color, category header style,
  value text style, used-tile look, plates style, and player-color accent usage.
- **Category names** fit their cell: they shrink to 30 stage px, then, words still whole, down to 20 (the editor's
  checklist says such a name is too long to read on the board). Only a word too long for its cell even then is
  hyphenated, at a syllable ("ANTI-DIS-…"), never fewer than 4 letters from either end (no "UNIVE-RSE"). A name that's
  one long word (8 letters or more) is hyphenated at 30 stage px or more first, before it goes smaller whole, so it reads
  the same in every theme's font; the checklist warns only when even that doesn't fit.
- **Board images** (added on request):
  - Category headers can show an image instead of the name (fit or fill, optionally with the name on top). The name is
    still used by the host (notes, log).
  - A **banner** image can sit above the board (theme setting: height, fit).
  - Each round can have **free-placed images** anywhere on its board screen. Every image has an opacity, sits on top of
    or behind the tiles, and can be click-through (host clicks reach the tiles under it) or solid (it blocks them). They
    are edited over a live board preview with a layers list, and can be copied to every round.
  - Images can be dropped straight onto categories and tiles in the round grid. On a tile it asks where they go: in the
    question (the default) or as the tile's face. Several files fill the next ones.

- **Clue text**: the game has one clue text style, kept in the theme, and it is a whole look: a font, a color
  (`clueFont`, `clueColor`) and the rest (`clueLook`: size, weight, italic, underline, all caps, alignment, line height,
  letter spacing, outline, shadow, glow, background box and shrink to fit, each in a text item's shape; `null` for an
  effect that is off; a field left out is each clue's own). It is the main text of every question and answer slide
  (board clues and their 🤫 cards, Finals and theirs, slides rounds, the tiebreaker and its), and of new ones. The Theme page
  sets the font and color, and shows the rest in one read-only line ("Look: 72, bold, outline, shadow, centred", or
  "Look: each clue's own") with **✕ Reset look**; **Use this style elsewhere › Everything in the whole game** on any
  question's text copies its look onto every main text, 🤫 cards included, and makes it the game's clue text (one Undo
  puts back both; its toast says so). A text follows each field by itself while its value is the theme's (for the font
  and color, or a new text box's), so a clue with its own size still takes a new color, and a clue made bold or given a
  drop shadow by hand in a look without them keeps it. New clues take the look (a row, a category, an import, a partner
  clue's cards that start empty; a Card 1 made as a copy of the answer keeps the answer's look as it is, font and
  color too), and the clues already there keep theirs; and a new ❓ Ask a question button's question and answer, once,
  as it is made (＋ Add button, or a space made a ❓ Question: a later change of the clue text doesn't reach a button's
  question, and a pasted or duplicated button keeps its look). Presets keep the game's clue text; a saved or shared
  theme, or another game's, brings its own (or none); theme files, codes and My themes carry the look, each field
  checked as the theme's colors are. The Final's category on stream is drawn in the whole look (it always shrinks to fit its own box). An older app keeps a
  look in the game it saves but doesn't use it, so a look no text matches is an ordinary state.
- **My themes and sharing**: a theme can be saved in this browser (on this computer in the desktop app) under a name
  (colors, fonts and layout; not the pictures) and put on any game, exported as a small `.brainrot-theme` file (with its pictures and uploaded fonts) or
  copied as a short text code (`BRT1:…`). An imported theme is shown on the game's own board before it's used or kept.
  The sharing buttons fold under "▸ Share or bring in a theme · file, code, another game" (this computer remembers it
  open or folded; a theme file dropped or opened on the editor opens it); My themes with none saved is one line.
- **The Theme page's preview** takes clicks (it stays a picture to screen readers and the keys): a value finds Colors ›
  Values, a tile Tiles & slide background, a category Category names, a score plate Plates, the plates' band Plates
  background, anything else Board; on a full-screen slide (a clue, the Final's question, a slides round) its text finds Clue
  text and the rest of the slide Tiles & slide background; its section opens and the setting flashes. The hint above it says "Click the board to find
  its setting". Tile glow's Glow size sits beside its tick in Colors (it was in Tiles).

### 5.8 Save / load / export
- **The first screen** (a game with no rounds): a muted line saying what the app is ("🎮 Brainrot Games Maker: build a
  game show, host it on stream, players buzz in from their phones.", in a browser "Nothing to install.", and online a
  "Get the app ↗" link to the Releases page; one line that never wraps, its words cut short in a narrow window, all of
  them in its tooltip, the link always whole; it wraps on a phone, where the page scrolls), "Add your first round", one short line (New here? ✨ Try the sample, then ▶ Play it; in a
  browser, that the work is kept in this browser and 💾 Save makes a file), ✨ Try a sample game with **🏫 Classroom
  board** beside it (under it on a phone), then a card a mode (a blank round) with at most two
  templates in it to start from (＋ Add round has them all; 🏫 Classroom board is a whole
  game: a 4 × 5 board of school questions played in seat order, ⚖ Game rules' Misses cost nothing, Team 1–4 and no
  phone buzzers, one step, which New and Open… replace without asking while it's untouched, as the sample; ＋ Add
  round's Classroom board template is the round alone, with Misses cost nothing and Who picks: in seat order as its
  own rules, the game's settings and players left as they are), the arrow keys moving between the cards, and a line for a
  game file, "Have a game file? 📂 Open a game… or drop it here", with the three newest Recent games as buttons on it
  (title · rounds · when). ▶ Play and 👥 Players & rules ▶ look quiet there (aria-disabled, dimmed, "Add a round
  first…" in their tooltips) but aren't greyed: a click says "Add a round first" and puts the keys on the sample.
  In the desktop app it also says the autosave and media are kept in a folder on this PC, with ℹ See where (ℹ About).
- **Notices under the header** (a new version and its steps, a file just added that won't play, the game New or Open…
  just replaced, the folders moved from Jeopardy Builder) look and close alike: an icon and words, the actions (the main
  one first), then a ✕ at the far right whose tooltip says what it does, named for the word it stands for (Not now,
  Done, Keep it as it is, OK, Got it, Hide). The show's own state (the buzzer room, a kept game, the audience window)
  stays the warm status bar above the editor.
- **Save** → download `.brainrot` (zip); in the desktop app, into `BrainrotSaves` next to the exe (Documents when that
  can't be written), replacing the game's last save and keeping two `.bak` backups. The button reads **💾 Save •** while
  the game has work no file has yet (what New and Open… ask about; its name stays Save), with "not saved as a file"
  beside it at 1600 px and up (the dot's room is kept when there's none, so nothing in the header moves as it comes
  and goes), and its tooltip says "Last saved as a file at 2:05 PM" (a desktop autosave file counts)
  or "Not saved as a file yet". The header's note beside it: in a browser "✓ Kept in this browser (💾 Save makes a
  file)" (the brackets at 1450 px and up), in the desktop app "✓ Autosaved · file 2:05". Under 900 px (a tablet,
  200% zoom) the header wraps, 🔍 ❔ ⋯ ▶ Play kept together at the right end of their line; the note gives way first
  (cut short, its tooltip saying it all). New and Open… replace the sample game as it came (its one step,
  on a new game) without asking; it's kept in Recent games. The note under the header that says the game was replaced (with ↶ Reopen previous game) goes with the first change to the new game. **Open…** (Ctrl+O, the first screen's 📂 Open a game…, Game over › ▶ Next game…) is always one window,
  "📂 Open a game": Recent games (the last 8 games replaced, kept in the browser or on this PC with their undo history),
  in the desktop app "Your saves (BrainrotSaves)" newest first with date and size and 📂 Saves folder, then the foot's
  "or drop a game file on the editor" at the left, then Cancel and Browse for a game file… (blue when both lists are empty) (a
  picture, video, sound or font dropped where nothing else takes it goes into 🖼 Media, one undo step, with a toast
  "Added “pic.png” to 🖼 Media"; any other file gets one line that names it). Its
  rows: ↑ / ↓ (Home / End) across both lists, Enter opens, Delete on a recent game asks to delete it, a right-click or
  Shift+F10 its menu (▶ Open, 📁 Show in folder for a save, 🗑 Delete from Recent games… for a recent game, red), 🗑 at a
  recent game's far end. A file dropped on the editor opens as before.
- **Export standalone HTML** (player only, embedded media) with a size warning: ⋯ › *Save a copy as* › ⬇ Export as a web
  page… (play-only), "Plays without this app. Shows the answers: keep it to yourself." It has one name everywhere, the
  **play-only web page**: the export's message, 🕘 History, the desktop app's list of saves and the header while it's made.
  An untitled game's first export asks ⬇ Name your game, with Export.
- **Autosave** of the editing session to IndexedDB after every change: the next launch opens where you left off (a game
  in progress offers Resume game). The desktop app can also write timed autosaves into BrainrotSaves (⚙ Settings).
  A game left in the middle in one window (the window on stream) never shows the editor, with every clue still to
  play: Exit › Keep & leave (its question says so, if it was one window when Exit was pressed: the question doesn't change
  as the audience window closes or opens), a reload (a flag in the tab's sessionStorage), or the tab closed and
  the app opened again within 12 hours (a timestamped mark in localStorage, kept while such a game plays: `midgame.ts`)
  opens on the game's cover card, laid out where the stage is, with Resume game and Go to the editor under it. Go to
  the editor, Discard, the game's end or the audience window clear the mark; a tab taking over from one still playing
  ignores it.
  A reload in the same tab opens the editor on the page or round it had open, with a board's clue editor open again if
  it was (kept per tab in sessionStorage, for that game only: `editorplace.ts`).
- Import/export of plain `game.json` without media, for easy hand-editing or AI-assisted question writing. A slip with
  an obvious fill is repaired as the file opens (a repeated id gets a new one, in a board game's spaces, an RPG world's
  screens and objects, the tokens and stats too; a text item with just its words gets a new text box's looks; a theme
  color or font that isn't one gets the preset's; a clue type the app doesn't know is a plain clue, or a Daily Double
  for one named so; a number written as text is that number; no players list is none yet, and no version this one);
  one the app can't use says where it's wrong.

### 5.9 🕘 History
- Every change to the game is a step, newest first, grouped by minute, with the undone steps (↷, dimmed) above
  "● Now". A click on a step, or its right-click menu's **↶ Undo to here**, makes the game what it was just after it;
  on an undone step, **↷ Redo to here** redoes every step up to it. Over 20 steps asks first, under the step ("Undo 22
  steps, back to 3:04 PM?" / "Redo 22 steps, up to …?"). The origin row undoes everything back to where the history
  starts. ↶ Undo / ↷ Redo (Ctrl+Z / Ctrl+Y) go one step at a time. The 📜 Log in play uses the same words
  (§6.5).
- One step on its own (its right-click menu, or a key on the focused step): **↷ Redo just this** (R) on an undone step
  brings back only it: it moves to just under "● Now" (Ctrl+Z takes it back first) and the steps undone before it stay
  undone, in their order. **↶ Undo just this** (U) on a done step takes back only it and keeps the steps made after it:
  it moves to just above "● Now" (Ctrl+Y brings it back first). Only when the steps don't depend on each other (the
  same value changed, something added and then changed, the same list's items added, removed or moved, a reference to
  something the other added or removed, the same file): otherwise the item is greyed, saying which step it depends on
  ("It depends on “Added round “Final””, undone before it: use ↷ Redo to here"), as it is for the next undone step
  ("It's next: ↷ Redo brings it back") and the latest done one. Nothing is recorded again or dropped: the history stays
  one line, saved with its new order.

---

## 6. Play Mode

### 6.1 Launch
1. Open a game (`.brainrot` or the embedded game in a standalone HTML).
2. **Pre-game screen**: confirm or edit players (names, colors, pictures, starting scores (the column's heading says
   "Start score (tonight)": they're never kept with the game), behind ± Start scores by
   ＋ Add player, shown whenever one isn't 0; in a game with tokens or stats of players' own it's **± Starting values**, and each
   player's own starting values show under their row too, blank for the token's or stat's Start, kept with the game and shown
   whenever one is set; in one window, where this page is on stream, a 🔒 token or stat (host only or only its holder's) is left out, its name too, with
   one line under the list (said once, not under each row: StartsSecretNote) saying how many and that they're set in 💠 Tokens & stats › 🔒 Host-only starting values; a sample player nobody renamed has none; a row's menu, from a
   right-click or Shift+F10 on it or on the player's 📱 row: 🎨 Color… · 🖼 Picture… · ± Start score… · ✎ Rename F2 ·
   ▲ Move up · ▼ Move down · 🗑 Delete player), ⚖ Rules, 📱 Phone
   buzzers (with Teams) and On stream options (folded: "📺 On stream · “Starting soon” card · Be right back card · captions on ·
   question over answers"; **Show the question above the answer**, decision 21: a clue's, the Final's, the tiebreaker's
   and a question pop-up's answer slide (the pop-up's inside its own layer: §7, the Question on air) gets the question's words, as the phones get them, in a band across its top (QUESTION_BAND, under a badge's band when
   one is up, clear of the countdown's corner), the slide drawn smaller under it; none for a question with no words; on
   in a new game, off in one saved before it (`stream.questionOnAnswer`); the answer tab of a clue, the Final, the tiebreaker and a question button's
   window say so under the slide ("📺 The question shows above this answer on stream … Turn off", one editor step) and its ▶ Preview
   draws the band the same way (`QuestionBand.svelte`, the stage's own),
   remembered, open by itself while its countdown runs; at 0 the card says "Starting now!" for 30 s, then its own words
   again, and the host's line is ▶ Start countdown again), all saved with the game, and choose **Single window** or **📺 Separate
   audience window** (with 📺 picked, a line under the cards: "not open yet" [📺 Open it now], or "open ✓" [Bring it
   forward] … [Close it], which asks first; `A` / `Shift+A` open the audience and scores windows here too; with Single
   window, **📺 Show the Starting soon card** (the first line of the 📺 On stream fold, whose closed line then says "📺 Show
   it"): the audience window's Starting soon card, QR code and lineup included, drawn on the stage in the game's stage
   box over a host line: the room's state, or someone asking to join as the Start bar's one line (✔ Add / ✕ No, "(+1
   more)" after the first), the card's countdown (▶ Start 5 min, or "Starting in 4:12" ■ Stop, the same `soonAt` as the
   fold's), ◀ Back to setup (`Esc`) and Start game ▶;
   with a buzzer room and a phone in it, **🔔 Test the buzzers** on the 📱 card, after the room's lines: a practice race on
   an opening of its own, closed ("Get ready…") then armed 1.5–3 s later with the game's early-buzz wait, listing the
   buzzes fastest first with their reaction times (QueuedBuzz.reactMs, from the room) and flagging seated phones that
   never buzzed ("⚠ no buzz in time": the room doesn't tell the host of an early buzz). HostState.practice tells the
   phones it's one: "You were first!" and "Ann was first", never "You're answering!". Never scored, logged, an undo step or a pick; ■ Done, Start game ▶ or leaving end it, and the game's
   openings go on from after it; BuzzTest.svelte. During the game the 📱 chip's pop-up has it too, after its
   needs-attention line, on the board with no clue open and no tool up (phones.svelte.ts practiceMoment): a tile
   opening, or a tool coming up, ends and forgets it, and a late word from the room of that race (or an older one,
   practiceFloor) is never a clue's). A game in
   progress is picked up from the editor with **Resume game**, or here: its card says where it got to and its scores
   ("⏸ Game in progress: Meme Night · Jeopardy! (round 2 of 5) · Ann $400, Bob $200 · saved 2:41 AM"), with ▶ Resume it,
   and the bar notes "⏸ A game in progress is kept". When it has points, a tile played or open, a roll, or a round past
   the first, Start game (or `Ctrl+Enter`) asks in the bar first: Not yet (the focus) · ▶ Resume it instead · Start new
   game (red). A second press within half a second of the question (a held or doubled `Ctrl+Enter`) doesn't answer it.
   With phone buzzers on and no room it's one question for both ("Start without phones, and discard the game in
   progress?", with 📱 Start the room as the answer to press). With the room up and some players' phones not in it,
   Start asks the same way, naming them as they are now: "Bob and Cy haven’t joined on their phones. Start anyway?"
   (Not yet · Start anyway; the question goes once they're all in). While the buzzer room is
   up, each 👥 row says how its phone is in words where the name's chip was (📱 in, 📱 waiting, 📵 lost 0:12, ⛔ kicked
   1:40, 🔒 locked out), and the sticky Start bar has the room's live line, one line high: who's asking to join with ✔ Add / ✕ No (two or
   more: how many, and Show ↓ to the 📱 card's asks), else the code, who's in and who it's waiting for, plain until
   everyone is in, then green. The 📱 Phone buzzers card goes in the order it's used: ☐ Phone buzzers on (Buzzer
   mode, ☐ Teams beside it); ▶ Start the room right under it, then the QR code, the code, the link and 📋 Copy link; who's
   asking to join (JoinAsk.svelte: ✔ Add as a new player, then with a room that can free a seat one "Give them Ann’s seat
   (lost)" for each seat whose phone is 📵 lost and "Give them Cy’s seat" for each no phone has, not one kicked in the
   last 2 minutes, the third on under ▾ (phonewords.ts giveSeats; phones.svelte.ts givePhoneSeat frees the seat, then
   accepts the phone on it; no undo step), then ✕ No; the Start bar's one line keeps ✔ Add / ✕ No), then the needs-attention line (RoomAttention.svelte, phonewords.ts roomAttention):
   who needs the host in the rows' words, three at most ("Bob 📵 lost 0:40 · Cy ⛔ kicked 1:10", then "📱 waiting: Dee,
   Eve +2 more"; with Teams, "Red nobody yet" and "Ann (Red) 📵 lost"), or "Everyone’s in", or "📱 out of reach"; each
   name is a button to their row in 👥 Players (its name box focused). The card lists no players: each player's phone,
   with 📱 Free seat (new phone) first and ⛔ Kick apart at the end, red, is on their 👥 row (PlayerList.svelte's phone
   group, one line, so on a narrow list such as a phone's just 📱 and ⛔, their words in their tooltips); with Teams,
   each team's people are under its row with Move to… and ⛔, and the team's ⛔ Kick all asks first, right under it;
   "▸ Buzzer options · new players can ask: no · colors on phones · 1 s early wait" folded (the line says each as set;
   remembered on this computer; it opens by itself only for an option this buzzer server can't do; inside, "When the
   buzzers open: ⚖ Rules › Countdown" says where that one is); and a foot row, 🔒 Lock seats left and ⏹ Close the room… right, which asks while any phone is in. A room that
   ends (closed, or lost) tells each phone: where it came once the game's end was on screen, "The room closed mid-game"
   with a box for the new code once it saw the game going (the first screen's code box, moved under the notice and
   labelled "The new code"; the code typed there joins afresh: the name the browser saved is kept), "The host closed
   this room" before that (phone/lines.ts endedNotice). A room made again mid-game (Start a new room, after one was
   lost or closed): the host panel's 📱 chip says how many phones of the last room aren't in it yet ("📱 0/3 · 2 not
   back"), and its pop-up's needs-attention line names them ("not back"), with **📺 Show the new code**: ⬛ Be right back goes up with the new room's code and link
   on it ("📱 The new code: BCDF", even with the join code hidden from the stream; Live.coverCode), the game waiting
   under it as under any cover. It comes down with `Esc`, `K`, or by itself once every one of those phones is back
   (src/play/host/phoneaway.svelte.ts); over a cover the host put up first (`K`), only the code comes off. While nobody is
   waiting for a new code and someone new can still join (phonewords.ts roomClosed, the badge's own test), the pop-up's
   (Any cover has that card, QR code included, while a room is up and the join code is not hidden from the stream:
   “📱 Join on your phone”, or “📱 Players’ buzzers” once the seats are locked; smaller under a banner so the column fits.)
   top line has **📺 Show the join code** instead (one button, two names, never both): the cover with "📱 Join on your
   phone", the QR code, the code and the link (Live.coverCode 'join'; 'new' for the new code, an older app's `true` read
   as 'new'), even with the join code hidden from the stream; `Esc` or `K` takes it down, and when the seats lock or the
   room closes while it's up the code comes off, the cover staying ("Joining closed: the code is off the cover"). Under the
   top line, "Join code on stream: ☐ in a corner" is 📺 On stream's own setting (streamset.ts setStreamIn, the same 🕘 step
   "Join code in a corner of the stream on/off"). In one
   window (no audience window: the 📱 pop-up is in the host panel, on stream), with the join code hidden from the stream,
   the pop-up's top line says "••••" in place of the code (no peek: it would be on stream) and keeps 📋 Copy link
   (src/play/host/joincode.ts); with an audience window it shows the code. 📱 Free seat with the seats 🔒 locked toasts
   for 6 s that the lock has to come off, and the chip's label keeps saying it ("📱 3/4 · Ann waiting, seats 🔒", phones.svelte.ts
   lockedWait) until the seats open, a phone takes the seat or the room closes. Nobody left to
   wait for otherwise (that room gone too, phones off, their players removed): the code comes off, the cover stays. With phone
   buzzers off it says what the game uses phones for (🤝 partner cards, 🤫 cards, 🎭 deals, ✍ multiple choice: a tile's, a
   Final's, the tiebreaker's and a button's question all count, and so does a 🤫 Send a card button) and what
   the host does without them. **✅ Before you start** (at the foot of the right column on a wide window, after the
   players' cards on a narrow one) is one card in two groups: *Going live* (not "On stream", the name of the 📺 On
   stream card above it; one window: "Viewers see this page now", with what they see in the game, first; the audience
   window, the room and who's in, the sound and its 🔊 Test the sound…; ✕ folds only these tips, "Show them" brings
   them back), the warnings about stream sound and a closed audience window above them (never folded; 🖥 Display says
   none of these again), and *The game*, validate()'s warnings grouped as the editor's checklist groups them, one line
   a round (so "⚠ 2 to check" is the editor's ⚠ 2), and the notes Start takes care of, each line with its own Fix ›
   (where the editor's line goes), 🎲 Place now and 🗜 Make smaller where they apply, and ◀ Fix in editor to the first; never folded.
   With phone buzzers off, a game with 🤝 partner clues or 🎭 deals gets one more note, what the host copies by hand
   ("🤝 1 partner clue: without phone buzzers you copy its card to the players yourself": a note, not a
   warning, as that works), with 📱 Use phone buzzers (on as the 📱 card's tick box; with no buzzer server, ⚙ Settings)
   and, for partner clues, 🤝 Make them normal clues: for this session only (`Session.plainPartners`), the partner
   clues play as normal clues (openClue starts no partner state, and their cards go to nobody), Start places no
   missing ones, and the saved game is unchanged. It's one step (Ctrl+Z on this screen takes it back, Ctrl+Y does it
   again); its note then says so, with 🤝 Play them as partner clues. The Start bar keeps one pointer,
   "⚠ 2 to check" ("ℹ 1 note" for notes alone), which scrolls to it with the keys on it. The page is at least as tall
   as the window, so the Start bar rests at the window's foot.
3. Start. The board is shown. The host can immediately run a **roll-off** (§6.6) to decide who picks first, or
   set the current picker by hand. Until there is a picker (two or more players, no tile played yet in the round), the
   status line asks "★ Who picks first? 🏁 Roll-off: who picks · or ★ a player" (🏁 Roll-off: who picks is a button:
   everyone rolls; a click on a plate ★s that player too);
   with one, it says who picks ("★ Maya picks · pick a tile (arrows + Enter)"). The ★ words are the **picker chip**: its
   menu lists the players (★ one to make them the picker, `P` then their number; the picker's own line, "★ Maya picks
   now · ☆ Clear", clears the pick), **★ Next seat picks (<next>)** (`Shift+P`, in every policy; with nobody picking
   yet, **★ First seat picks (<first seat>)**), **🏁 Roll-off: who picks** (`O`) and the rule as a note ("Rule: in seat
   order (this round)"). The picker's own right-click menu has ★ Next seat picks (<next>) under ☆ Clear the picker too.
   Who picks once a clue closes is the board round's own `picker`, else ⚖ Game rules' **Who picks next**
   (`settings.picker`), else `award` (src/lib/picker.ts `pickerPolicy`; a game-wide `seat` or `alternate` is for boards,
   other rounds go by whoever scores): `award`, a right answer takes the pick; `stay`, the picker keeps it; `seat`, ▦ Done ▶ board
   passes it to the seat after whoever picked the tile (the last seat wraps round to the first), the first seat picks as
   the round is first entered, and a picker who leaves passes it to the next seat (one who leaves while their tile is open: the close leaves it
   there, so no seat is skipped); `alternate`, a right answer takes
   it, and after a clue nobody got right the seat after whoever picked it. Whoever picked the tile is one read
   (`src/lib/picker.ts` `whoPickedTile`, which a tile card's "whoever picked it" uses too, except that a Daily Double with
   nobody named gives the card nobody): a Daily Double's player or a
   🤝 partner clue's picker as the host named them ("Who picked it?", "Ann picked it · Change"), also when nobody was
   picking as it opened; else whoever was picking as it opened (`Session.tilePicker`; nobody: the seat after the picker
   now); a 💰 wager tile's is whoever was picking as this play of it opened, kept with its wagers (`FinalState.picker`) for
   an Undo of its close and a ↶ Reopen (put back and picked again: whoever picks it then), and its
   close counts as one nobody got right, so a right answer there never takes the pick. Naming another player there never moves the ★ itself. ↩ Put back and ✓ Mark as played never move
   it, and Ctrl+Z on the close gives it back. The status line says the rule: "Maya picks (in seat order: Sam next)",
   "Maya picks (a right answer takes the pick, else Sam)", "Maya picks (keeps the pick)", on the ★ chip (its menu's ★
   Next seat picks passes the pick on); a seat-order round never asks "Who picks first?" (with nobody picking, its chip
   says "★ Who picks?" and its menu offers ★ First seat picks). `Shift+P` (★ Next seat picks) passes the pick to the seat
   after the picker, the last wrapping round, as one step (on a seat-order round's open tile it says the pick passes on
   as the tile closes; in a board game it is Next turn ▶, see Who's up below).

   **Who's up** is the one player whose go it is now: on a board (and in every round that isn't a board game) the
   picker (`Session.currentPickerId`, which can be nobody); in a board game whose turn it is (its round's
   `BoardGameState.order[turn]`). An adventure with the round's rule Players take turns (`RpgRound.turns`, HOST-UX-SPEC
   3.4) keeps its turn as the picker, in seat order (`rpgTurns` / `rpgTurn`), the first seat's as the round is first
   entered: the stage's banner "Cat's turn" (`data-rpg-turn`), ★ on their chip, the blue button Next turn ▶ (`N`, id
   `turn`) with ◀ Previous turn (`Shift+N`), each one step (`rpgTurnNow`); an object's "Host picks who" buttons with
   nobody picked on its card go to them when they're on its screen (`objectActs`). It is a read (`src/lib/picker.ts` `upKind` / `whosUp`) and one set of verbs
   (`src/play/whosup.ts` `makeUp` / `passUp` / `rollUp`), never a third field: the two stores stay apart. `P` then a
   number makes that player up (★ the picker; 🎲 their turn, under a board game's title card it waits as ▶ Move does);
   `Shift+P` passes it on (★ Next seat picks; in a board game Next turn ▶ through its check, only while the blue button
   is Next turn ▶, else it says where `N` goes); `O` rolls for it (🏁 Roll-off: who picks / who goes first, the winner
   up). A button's Who "Whoever's up (★ picker, 🎲 turn)" (stored as `'picker'`), a wheel's score card with nobody
   tagged, a shop's buyer, the plates' glow (the ▭ Scores window too) and the phones' "Your pick!" / "Your turn!" read
   it. A right answer never moves the picker in a board-game round (`awardMovesPicker`), and no board-game verb writes
   it, so a hidden pick never carries into the next board round.

### 6.2 Display modes (toggleable live)
The mode isn't saved with the game: it's dual while the audience window is open.

- **Dual window** (📺 Separate audience window)
  - *Host window*: board, host-only info (answer preview, host notes, clue value, and type indicator,
    including Daily Doubles before they are revealed: the host's board marks a Daily Double, 🤝 partner, 💰 wager, ✍ or 📽️
    Just slides tile still to play with ⭐, 🤝, 💰, ✍ or 📽️ in its corner, and one whose value viewers don't see with
    "🙈 $400" in the other corner, never in one window nor in the editor's previews of the board), scoring
    panel, media controls, timer controls, and tools.
  - *Audience window*: opened with a button. Clean, full-screen friendly, no controls, and never shows answers until the
    host reveals them. Meant to be captured in OBS (window capture). It mirrors state via `postMessage`.
    In the desktop app it (and the scores-only window) has no frame: its edges resize it, and only while the mouse moves
    over it (never when it's still, nor once the pointer leaves: one timer, src/lib/hoverreveal.ts, for the strip, the
    cursor and "Host window closed", which sits in the strip there) a strip along the top drags it (a double-click there
    toggles full-screen, as anywhere in the window) and ✕ in the top right corner closes it. Neither takes the focus or
    keys, has a tooltip, or moves the stage. In a browser the window keeps the browser's frame.
  - Media plays in the **audience window** so that OBS picks up its audio. The host window shows controls and a muted mirror/progress.
- **Single window** (the default)
  - One view: the stage, with the host panel under it (with an audience window, beside it in RPG and board-game rounds
    on a wide window; on a phone on its side, beside it all game).
    Nothing answer-revealing is rendered until the host clicks Reveal, so the host doesn't see the answer before then
    either (no answer preview in one window): the Single window card, the Going live note and the status line ("Answer
    hidden (one window: check your 🖨 answer key)") say so. The host's sheet is the 🖨 Answer key (the pre-game
    screen's 🖥 Display card, ❔ Help during the game, and that status line, whose "🖨 answer key" is a link to it,
    with 📄 Save beside it to save it as a file): every clue, answer and host note, the Final, the questions that
    ❓ Ask a question buttons ask and the tiebreaker, as a page in a window of its own or saved as a file
    (src/lib/answerkey.ts), never drawn in the host panel or on the stage. Under each question slide's words comes a
    line for every covered item on it (`cardLines`), by what viewers see of it (its card's words or number) and what's
    under it: "Card 3: cat.png" (the item's layer name, else its words or its file's name), "Card 5 (blurred): …",
    "Card 6 (gone): …"; on a tile's question, where an item can give a token (`SlideElement.gives`), what it gives instead
    ("Card 3: gives Mario"), and the same of one in plain sight ("In plain sight: luigi.png gives Luigi"), 🔒 tokens by
    name. A button's question is listed by where the
    button is (Where · Question · Answer · Notes), with what it's worth and who answers under that: a board game's under
    its round, by space or zone; an RPG's after the rounds under "World: <name>", by map, screen and object (once, when an
    object's copies on a screen's looks ask it alike, renamed or not; a look's own version, with other words or another
    picture, video or sound, is listed too, by the look); then wheel slices', die faces' and tokens' under "Wheels, dice and
    tokens". Secret spaces and hidden objects go by their own names there, as the sheet is off stream. Notes are the host
    notes, then the 🤫 cards (a tile's, a Final's, the tiebreaker's, a button's). A
    button's question has no "played" mark, and a 🪧 Show a slide pop-up or a 💬 Talk isn't listed. A board tile
    shows its focus ring only once the host moves the keys with Tab or the arrow keys (not when Esc, N or a click puts them back on a tile: a stream crops
    the stage), so the status line names the tile the keys are on ("Maya picks · pick a tile Enter opens Memes $200 ·
    arrows move"; not a secret, the stage shows the tile). The ring (white, in a dark band) stays at least 3 screen px
    on a scaled-down stage. `H` (⛶ Stage only: "H: your controls go away; in one window viewers see only the stage") hides the host controls (then
    nothing on the stage shows a focus ring until the host moves the keys: Tab, or the board's arrow keys; Show
    controls shows when the mouse moves, or on a touch screen at a first tap, which does nothing else). The
    panel's status line shows the 📝 host notes of the clue, the slides round, the tiebreaker or the Final, with a
    title saying viewers can see them. While players write their answers (a ✍ clue where everyone answers on their
    phone, and the Final), the notes wait until the answer is up, as they may give it away: "📝 🫣 Peek" stands where they'd
    be, and holding it reads them (viewers see them too while it's held; till then they're nowhere in the panel, not
    even a tooltip); a buzz-in clue's, the
    slides' and the tiebreaker's show at once (src/play/host/hostnotes.ts). A question pop-up's or the tiebreaker's
    Choices line ("Choices: A 95 · B 90 · C 97 ✔") waits on the status line the same way, until its answer is up (it marks
    the right one; a secret space's pop-up says "❓ ? (secret) · Choices: …", onair.ts `choicesLineOnStream`). With the audience window open they're in the host column
    instead. The editor's notes fields say so ("off stream, except in a single window"); a secret board-game space's
    notes wait for 👁 Show to viewers, as its name does (its card says “?” until then too, and so does ✎ Edit board: its
    menu, hints and undo steps say “? (secret)”, a step taken with the audience window open too once it closes (each step
    keeps a quiet text for one window), its Name box behind 🫣 Peek while it stays picked, and its ⚙ Buttons… window's
    buttons and notes behind 🫣 Peek, on till the window closes or it's pressed again). In ⚙ Buttons… (any space, in one window) a ❓ Ask a question button's
    Answer shows as "••••", still typable, its 🫣 Peek showing it while the keys stay in its row, and its ✎ Question… dialog keeps the answer, the notes and the
    right choice "••••" and its Answer and 🤫 card tabs shut ("Answer ••••", "🤫 Card 1 ••••", by click, key and menu, with no
    words in their tooltips: the slides would draw them in full), ＋ 🤫 Card greyed, unless that Peek
    is on when it's pressed, or the dialog's own 🫣 Peek: then the Answer tab opens the answer slide, lighting ⚠ Viewers
    see this while it's open (or edit its pictures in the editor or with an audience window); its 🤫 cards' 📱 On their
    phone is off, Peek or not (it names the card's files); a 🤫 Send
    a card button's Card words show as "••••" the same way, and its Edit card… is off (it would draw the card in full, and its 📱 On their phone). While a box viewers can read is up (a 🤝 partner clue's, a tile's or
    the Final's 🤫 cards, a Daily Double's wager, a ✍ clue's answers: on the stage too only once the answer is up, at
    the host's 📺 Show their answers; a 🤝 partner clue's typed guesses, in the same ✍ answers box: who is in, still
    typing or with no phone is on stream, a guess's words only while its answer is up, gone again when it's hidden, never
    at ✔ Got it before then: goon.ts `answersBoxWords`), the status line carries one ⚠ Viewers see this
    chip, always in view, saying in its tooltip (and to screen readers) what they can read there; the line keeps one
    line, a clue's or the Final's words cut short (…) on a narrow window, the whole of them in their tooltip. Words cut
    to a sliver (under 3 characters of them: a stray letter) are hidden instead, with the "·" before them (screen
    readers still read them). Under 395px wide (a phone; nobody streams its screen) the chip is just ⚠, its sentence
    still in its tooltip and for screen readers, so the moment's words have the line's room. In a
    partner clue's question the blue button is 👁 Reveal answer, then ▦ Done ▶ board, in view while the 🤝 box scrolls
    (on a laptop it fills the action part); the clue row's quiet ▦ Done (a skip) and 🙈 Hide may scroll out of sight
    there (`Esc`, `R` and the stage's menu do them). Windows opened mid-game (?,
    📜 Log, 👥 Players, ⚖ Rules, 🔊 Sound, the RPG's ⤢ Full map, ✎ Edit board's ⚙ Buttons…) open over the host panel,
    never the stage (the full map's screen card beside the map where the panel is wide enough); they scroll in the
    panel's own box, so the stage keeps its size, their head (title, ✕, the keys' filter) and foot (Done) staying in
    sight and the rows fading over the foot while there's more below. ⚖ Rules and 🔊 Sound take the panel's width there
    (up to 1180px: the rules' fields in more columns, the sound's test and output beside the steps to stream it), and
    🎭 Deal… is 600px wide under the stage (the ready-made deal's name whole, two parts side by side; 380px beside the
    stage or with the audience window), so more of them shows without scrolling; the RPG's ✎
    Edit screen is too big for it and says viewers see it (📺 Audience edits off stream). **The stage is one box the
    whole game**: the host panel under it is one height in every round and moment (the Final's, `min(clamp(280px,
    44vh, 440px), 62vh)`), from the board, a clue's steps, a Daily Double, a 🤝 partner clue and a wheel or dice tile to
    the RPG and board-game rounds (under the stage in one window too; beside it only with an audience window, or on a
    phone on its side, below), the Final, the results, a roll-off and the tiebreaker clue, so a crop set on one round fits every other and viewers
    never see the stage zoom down and up. Each moment's rows scroll in the panel: the status line at its top, the
    tools row and the fixed bar at its foot, and the action part (the flow row and the blue button) right on the tools
    row, any room to spare above it, so the blue button keeps one place from a plain clue to a wheel, dice or 🤫 cards
    tile, a board-game turn and the Final's steps (it moves once, down, as the Final's reveals fold the tools row away;
    on a window 600px wide or less, a phone held upright, the action part stays under the chips instead, the room to
    spare under it: the check before going on keeps no spot for the blue button there, and its "… anyway" would lie
    where that button was). While the
    action part's rows go on under its sticky foot (the flow row, or a 🤝 partner clue's ✔ Got it row), they fade out
    just above it and a **▾ more** tab sits on its top edge at its right end (`data-more`, scrollmore.ts; the fade alone
    on a window under 500px tall or 600px wide or less); it takes no room and no click, and goes at the end. An open 🎲 / 🎡 / 🏁 menu or the 📱 chip's pop-up stays inside it too,
    scrolling. A tools-row pop-up (🎲 Dice, 🎡 Wheel, 🏁 Roll-off, 🤫 Cards, 🎭 Deal…, 🪟)
    closes when Tab or Shift+Tab takes the focus out of it and its button (the focus staying where it went), as a
    click outside does; Esc closes it and gives its button the keys back. The app moving the focus by itself (a check
    or an offer coming up), a window opened from it (🗜 Make smaller, a question), a toast, another window or the 🪟 card
    window opening keep it open, with what's typed in it.
    Each score chip keeps room for the mark and the score a clue of the round can give it, counted from its
    score before the clue's marks (the ★ of who picks next takes none), so the chips don't reflow. What scrolls in
    there comes into view as it comes (a board-game move's landing row, a tool's outcome), and at the end, in the
    tiebreaker clue and, on a window 680px tall or more (a laptop's 1280×720), in a clue whose tile has a box of its own (its 🤫 cards, a wheel
    or dice tile's tool, up or landed) the score chips stay whole, every ✔ / ✘ in reach, while the part under them
    scrolls (that box keeping its first line in sight above the flow row; on a shorter window, a laptop's browser window,
    a phone on its side, there's no room for a second row of chips over that line, so the chips give way first as on
    any clue, down to one whole row (no strip of a chip, its ✔ / ✘ out of reach), the tile's box keeping the room it had
    over the flow row). Where the chips' box itself scrolls (a
    short window: a laptop at 200% zoom shows one chip), its foot fades while more chips are below (`data-more`, a
    mask: no room, no click), and shows the last chip whole at its end (`tests/e2e/hostroom.mjs`).
  - **A phone or a touch tablet held upright** (portrait, up to 600px wide, or any portrait touch screen), one window:
    the stage is the screen's width (16:9, the same size as before) right at the top, and the host panel takes the rest
    of the screen, the black that was above and under the stage, so each moment's box (a slide's ◀ Slide, Skip intro, a
    clue's row, a Daily Double's wager, a roll's box, the RPG and board-game rounds with 🎲 Roll and ▶ Move, the Final,
    the end's tie) has room and takes a tap. Still one height the whole game (the window's less the stage's, never less
    than the rule above; on a window too short for both, such as a small phone with its browser's bars showing, the
    stage gives way as it did, so the panel ends at the window's foot). On a short phone (700px tall or less: an iPhone
    SE, or a bigger phone with its browser's bars showing; phones only, never a tablet) the tools row, with the round's
    ◀ / ▶, also folds behind **⋯ Tools** in the status line at every moment (out while something in it is on, as in the
    Final's reveals; folded again when the moment changes or a roll's or spin's box opens), and the status line's how-to
    (and a board round's "Pick a tile on the board.") keeps to one line, cut short, whole in its tooltip, with the
    line's room up to ⋯ Tools. While the row is out there (something in it on, or ⋯ Tools pressed) the moment's part
    keeps `min(150px, 34vh)` and the panel scrolls instead (the fixed bar below; its keys still work). A computer and an
    audience window keep the rule above (`tests/e2e/phonepanel.mjs`).
  - **A phone on its side** (landscape, 500px tall or less, at least 560px wide and 3:2, a touch screen), one window:
    the host panel is a column on
    the stage's right, `clamp(300px, 40vw, 380px)` wide and the window's height, at every moment of the game, and the
    stage takes the rest of the width (16:9: about 506×285 at 844×390, twice as wide as under the panel), one size and
    place all game. The column is the same stack as beside the stage with an audience window: the status line at its
    top (the how-to on one line under the round's name, cut short, whole in its tooltip), the moment's part in the
    middle (the score chips scroll in their own box, their parts 2px apart so a short name's chip keeps one line), the
    fixed bar at its foot as one row of signs wrapping button by button (two rows at 300px; still named for screen
    readers, their tooltips say what they do), so 🚪 Exit, the RPG's pad and the board game's 🎲 Roll are in sight with
    nothing scrolled; the ⚠ Viewers see this chip is just ⚠, as on an upright phone. The tools row folds behind **⋯ Tools** there as on a short phone, and the
    Amount row keeps to one line (the word Amount as its box's placeholder). If its rows still can't all fit, the
    column scrolls (on the smallest, 568×320, a roll's box with the tools row out is a few rows and scrolls). Its
    messages show over the column, never the stage; with the controls hidden (⛶ Stage only) there is no column, and the
    note on bringing them back stays at the stage's foot, clear of the Show controls pill it names. A short
    touch window narrower than that (480×320, a phone upright with its keyboard up) keeps the rule above: there a
    column would leave the stage smaller than it was (`tests/e2e/phonepanel.mjs`).
- **The host panel's rules** (everything below follows them):
  1. **Each action has one place: its situation's box**, beside the manual choices it's an alternative to (🤝 a partner
     clue, ⭐ a Daily Double, 🎡 / 🎲 a wheel or dice, the Final's wagers and reveals, a tie at the end, the buzzers' row,
     a board-game turn). 🎡 Spin for a partner comes in front of the players; a run of actions uses one slot (🎲 Roll,
     then ▶ Move; 🎡 Spin!, then ↻ Spin again), greyed while it plays out. The box's first line says what to do next, and
     names the blue button when the next thing is the show's step. The action due now wears a ring (`.ring`, one at a
     time). No action shows twice: not in the main cell, not beside it, not in the clue's row, not in the stage's menu.
     Answers typed on phones have one box too, the ✍ answers box (`AnswersHost.svelte`), wherever they come from: a ✍
     tile, a question pop-up, the tiebreaker, the Final and a 🤝 partner clue's typed guesses (inside the 🤝 box, over
     its foot, with no ✔ / ✘ of its own: the foot judges). One rule says when its words may show (`answersBoxWords`).
  2. **The main button is the show's next step: Next or Reveal.** One blue button, always in the same cell at the right,
     `N` its key, in FLOW's words only (goon.ts `mainStep`). It never spins, rolls, sends cards, starts the countdown, opens
     the buzzers, gives points or judges; it's never greyed for something the host can do (pressed with something left,
     it opens the check), only while a wheel turns or dice roll. With no next step the cell is empty (a board with tiles
     left, an RPG round, the end screen, ✎ Edit board), except for **Next ▶** while something is over the stage. In an
     RPG or board-game round under the stage the cell keeps one width from the title card to play, empty or not (the
     widest it takes there: Start the round ▶, or ◀ Previous turn with Next turn ▶), so the round's box beside it never
     changes width. Nothing
     else in the panel is blue but a pop-up the host opened (🎲 Dice…, 🤫 Cards, 🎭 Deal…) and a question asked
     in the strip.
  3. **A click on the stage does the moment's safe step** (`src/lib/stageclick.ts`, a table of unit tests). Where
     that's the blue button's step it goes through the check (`goOn('stage')`), so a click never loses anything:
     PARTNER UP! (Show question ▶), a Daily Double's splash (its question; who picked it or the wager missing, the status
     line says so and the keys stay in the Wager box: the click never takes them), the spotlit Final player's card
     (Show their answer ▶, Show their wager ▶, Next player ▶; never a verdict), the tiebreaker's answer (↩ Back to results, asking
     who won). Where it's what the stage itself shows, the click
     does it: a title card, a wheel spins, dice roll, landed board-game dice move the piece, a pop-up's answer, and a
     partner clue's countdown while its cards are handed out with none for a phone (the status line: “Countdown started” with
     ⏹ Stop the countdown a few seconds, which takes it back while nothing has happened since: not ↶ Undo, as `Ctrl+Z`
     doesn't). Where no Next is involved it only
     says what to do: the Final's wagers (who it waits on, never the question), a card to copy by hand not 📋 copied
     yet, a click within a second of a partner clue's question. A slides round's last slide and finishing the Final
     take a second click (“click again”, counted from 0.6 s on); a double-click is one click. The words show in the
     status line's start, over it (nothing in the line moves); with the controls hidden they head the moment's menu at
     the pointer. While the check is open a click on the stage only flashes it.
  4. **In one window a button names a screen only once the party has stood on it** (MERGES-3-SPEC §D.4): a 🚪 Go to a
     screen reads "Go to ? (not visited)" until then (`screenTargetWords`, actions.ts), in its label, its step's quiet
     text, its toast and Undo, wherever it is (an object's card, a space's, the tool's box and its kept row, a token's
     ▶ Spend); a 🚪 Doorway with two or more ways through reads "🚪 Go through, way 2 (party)" for one to a screen not
     stood on (its place among the door's ways, so two of them can be told apart), and a door with one never says
     where it leads. A screen counts as stood on by the show's record for its world, whatever round is on.
  5. **A board game's How to win is a secret until it's shown** (MERGES-3-SPEC §W): its "Show it on the board" tick
     says how it starts, and the panel's 🏆 line has 👁 Show to viewers / 🙈 Hide from viewers (one undo step, tonight
     only; never written to the game). In one window a rule viewers don't see reads "🏆 How to win (secret)", its words
     not in the page until its 🫣 Peek is held (`winLine`, bgops.ts); its step, "Show How to win to viewers", never
     quotes it. A 👁 Show / 🙈 Hide button can aim at it too (🏆 How to win: "Show How to win"), so a space can reveal
     the real rule when someone lands on it; outside a board-game round it says so and changes nothing.
  6. **A tile's hidden value** (JUST-SLIDES-SPEC area H; `Clue.hideValue`, "Hidden in play"): viewers see "?", or what
     the tile's Tile shows says, in its place, on the board, in the caption and on the phones; a tile with a picture and
     no words shows its picture alone. It shows once the host presses 👁 Show value (`V`, the status line or the tile's
     menu; 🙈 Hide value puts it back; one undo step, kept in `Session.reveals` as `value:<round>/<tile>`), or while
     points given for the tile count (`valueHidden`, hidden.ts); Ctrl+Z of them hides it again. In one window the host
     panel hides it too: the value chip says "?", the green and red buttons, the chips' ✔ / ✘ and the checks say "+?" and
     "−?" (`worthHidden`, `amountHidden`: worth.ts), the Amount box is empty with a grey "?" until an amount is typed,
     and steps, toasts, ↶ Reopen and the 📜 Log's lines name the tile by its "?" or its words (`clueNameSeen`,
     `clueSaid`). Points given show the value, so a score's own line says it. A Daily Double's and a wager tile's wagers
     are said as always (their tile's value shows once it's judged: `V` says so meanwhile), and a question pop-up over
     the tile has its own worth. With the audience window open the host's window says "$400 🙈". The 🖨 answer key
     always lists the value, with a tag. Nothing in `src/play/` or `src/audience/` reads `hideValue` itself
     (`hidden.guard.test.ts`).
  7. **The players are in one place, and a button says whom it's for** (docs/HOST-UX-SPEC.md Package 4). Every round
     has the player chips (`PlayerChips.svelte`: a board game's under its status line, in a box of its own that scrolls;
     an adventure's beside the pad and the map, the box's left column, with Objects here beside them where there's the
     width, under them where there isn't, and what doesn't fit the box's height folded behind "＋N more ▾", never a
     scroll: `boxfit.ts`, SEVEN-CHANGES-SPEC §2.5–2.6; two to a row in the column with the audience window): a name, a
     score and whose turn (the ★), each chip whole,
     and in one window nothing more, so they carry no token. They and the box under them are drawn beside the stage;
     the stage keeps its size with them, and a number key's Amount row moves nothing. A "Host picks who" button goes
     by `whoFor` (picked on its card, else selected, else whose turn it is, else the card asks: 1–9, `0` Everyone here)
     and its name says who (`→ Bob`, `→ ?`, two at most: `→ Ann, Bob +6`, its tooltip naming them all): players' names
     only. A player's tokens are one list (`tokenLines`) on their
     chip's menu, their card in 👥 Players and the 🏦 Bank's "What Ann holds": in one window never a 🔒 token's name or
     count, nor a prize viewers haven't seen (`statSeenBy`, `prizeHeldBack`). 👥 Players with tokens opens on the
     cards, its roster's tools behind ✎ Edit players; an RPG object's card leads with its buttons. A button that needs
     a token (`Action.needs`) names it, "needs a token" for a 🔒 one in one window, where it never says whether a player
     holds one: it asks whom it's for as any button does, then says "Nobody here holds it" or "Bob uses a token: …".
  8. **Nothing in the panel scrolls sideways, and no word is cut to "…"** (SEVEN-CHANGES-SPEC §2.2). What is too wide
     wraps (a long name breaks inside itself); what is too tall for its box folds behind a button that says how many
     more ("＋N more ▾") or, for a right-click menu, takes two or three columns (← → between them). Where a line is
     shortened on purpose (the selection line's count, the minimap's names) its whole words are in its tooltip.
- **Who sees tokens and stats** (Forge Phase 1, then tokens: `docs/TOKENS-SPEC.md`; `src/lib/visibility.ts`, the one
  place that reads a token's or stat's `audience`; GAMES-MAKER-SPEC §7.7–7.9). A **token** is anything someone has a
  count of (🎟 Tickets, ❤ Lives, 🪙 Gold, a 🧪 Potion, a ⛑ Helmet, the 🏦 Pot): counters and items are one thing now. A
  **stat** is text, Yes/no or tags. Four viewers: the **host's own window** (only with an audience window: it sees
  everything), the **host panel in one window** (on stream, so it sees what viewers see), the **stage** (the audience
  window, the scores-only window and the host's stage preview: the stage's eyes even on the host's own copy) and a
  **seat** (one player's or team's phone: each phone gets its own seat's tokens and stats, as that seat sees them,
  under the player's name and in its "Your sheet" list; tokens spec §8: `phonesheet.ts`, sent as `HostState.sheets`
  only to a room that lists the `'sheets'` feature, each phone getting only its seat's rows; the line is the seat's own
  tokens, "🎟 3 · 🪙 12 · ⛑ Helmet ×2" (with none to sum up, what the list holds from rows everyone may see,
  "Stats · The game’s tokens", or no line at all: `sheetGist`), and the list adds worn counts, its stats and "The game" (the game's and
  opponents' tokens everyone sees), never a 🔒 Host only one, and never names or counts a 🔒 Only its holder one on the
  line; while the game has anything a seat could see (`sheetsOn`: a player token or stat anyone sees, a game or
  opponent token everyone sees, a token made up mid-show) every seated phone gets a sheet, an empty one too, even when
  nobody holds anything, so they all look alike and Your sheet never vanishes when the only holder drops or spends
  it; while the buzzers are open only the line shows; a game with nothing a seat could see sends nothing, so its phones
  look as before). Shows has three levels: **Everyone** (`'sheet'`: the player sheet, and the plates when it's ticked
  On the plates; a game saved with the old "Everyone, on the stats strip", `'hud'`, is converted on load); **🔒 Only its holder** (`'holder'`) is its holder's phone's and the host's;
  **🔒 Host only**, or a saved value the app doesn't know, is the host's alone (fail closed: repaired on load to host
  only). A token made up mid-show is everyone's. Whose a value is (`owner`: each player or team, the game, an
  opponent) is a separate setting from who sees it, and a game's or an opponent's token belongs to no seat (it is never
  holder-only: repaired to host only). What a viewer may not see is said in the same words everywhere: a token is
  "a token" / "some tokens" (never a count; on a card "🔒 a token"), a list or chip names it "🔒 Token 2" ("🔒 Stat 1"
  for a stat; numbered in the game's order among the tokens whose Shows, as the game has it, isn't everyone, so a
  reveal mid-show renumbers none; in 👥 Players, Convert and a shop's box too), a value is "•••" (on the host's card
  but while its 🫣 Peek is held, which shows the names too; a masked token keeps its ± and its menu's Set…, a masked
  stat has a ✎ Set… that asks its new value, never showing the one it has), and a change to one is "Ann's
  tokens changed" / "a token changed", with no name and no number. For a 🔒 token "at its max" and "can't carry any
  more" are "Ann can't take more of that", and a pile picked up or a shop's shortfall gives no amount; a price in a 🔒
  token is masked. A 🔒 token is never drawn on the plates, as a game plate, the face of the tools row's 🏦 chip in
  one window, a stage right-click entry or a ✎ Set box's value. The 🏦 Bank, in the panel, lists a 🔒 player token as
  "🔒 Token 2" under 🔒 Kept off stream, every one alike (no picture, kind, holder, count or max; a give says "Ann's
  tokens changed", a refusal "🔒 Token 2 wasn't given to Ann" whatever the cause, and no move is ever asked), and a 🔒
  game token as "🔒 Token 3 •••" in its The game line, as 👥 Players does. A prize viewers may not have seen yet (a
  token a tile's item gives, not a plain count, that nobody holds and that no prize has given this show: prizes
  `prizeNotOut`, `prizeHeldBack`) isn't named in one window, in the Bank ("＋ Prizes not out yet"), in a player's
  card's ＋ Token… list, in 👥 Players' Convert or under an object card's Compare. Each step about one keeps a quiet text, which the Log says in one
  window, so a step taken with the audience window open stays masked once it closes. Selling back is a shop rule that
  asks the same question: a 🔒 token is never bought back. `src/lib/visibility.guard.test.ts` keeps the token and stat
  files (toolset, actions, the RPG views, the shop, the tools row, the phone sheet and 💠 Tokens & stats) from reading
  `audience` themselves, and a sentinel checks that a 🔒 token's or stat's name never reaches the stage's, the
  one-window panel's or another seat's phone's words.
- **🫣 Peek** (`src/play/host/Peek.svelte`, `peeks.svelte.ts`) is the one way to see in the panel what one window keeps
  masked there, always the same words. It's held (on while pressed: a 👥 card's 🔒 tokens and stats, the Final's typed
  wagers, the waiting 📝 notes) or a toggle where the host types or clicks behind it (a hidden object's card, 🤫 Send a
  card's words, ✎ Edit board's secret Name box and ⚙ Buttons…, a ❓ question button's Answer, an RPG round's ⤢ Full
  map's screen names, the 🏦 Bank's 🔒 tokens and prizes not out yet), off when its box closes or
  its selection moves. It's never there with an audience window (nothing is masked then). Every peek on lights the status
  line's ⚠ Viewers see this ("🫣 Peeking: viewers see what it uncovers.", a count of the peeks on), and shows a small ⚠
  Viewers see this beside itself (`data-peek-warn`), as 👥 Players and ⚙ Buttons… cover the status line. 👁 means only
  "viewers see this now", never a panel-only unmask.
- **Revealing a token** (tokens spec §6): **👁 Show on the plates** in a token chip's menu in 👥 Players, a game or
  opponent plate's right-click menu, or a token's ▾ in the 🏦 Bank (or its The game line's), puts that token on the plates for every holder, for
  this show only (`Session.shown`, never written to the game): a 🔒 host-only or holder-only one is then seen on the
  sheet and plates by everyone. The plates are RPG and board game rounds' cards too (a player's token on each
  player's card, a game's or opponent's on a card of its own: `toolset.ts` barFields, cardFields, gamePlates), and a
  round whose ⚖ This round's rules picked Only these (none ticked too) gets it as well; one showing Nothing but the
  score doesn't. **Hide from the plates** takes it off them, the cards too, even one the round shows anyway (its Shows
  stays as authored). Each is one
  undo step; the step's words name the token ("Showed 💍 Cursed ring on the plates"), its quiet words never do ("Showed
  🔒 Token 2 on the plates"). A reveal makes no "+1" pop and no phone verdict line: the chip simply appears. In 👥
  Players a 🔒 token's 🔒 (a player's chip, "🔒 Token 2" masked or "💍 Cursed ring 🔒", and 🏦 The game's line) is a
  button ("Reveal to viewers…", 32 px to tap on a touch screen) wherever 👁 Show on the plates is offered
  (`hostops.ts` revealAsk): it asks under the card or the line, InlineAsk style, "Reveal 💍 Cursed ring to viewers? It
  goes on the plates and sheets for every player holding it, for tonight only (Ctrl+Z takes it back)." (a game's
  token: on the plates), **👁 Reveal** or **Not yet**, the keys on Not yet. 👁 Reveal is the same step as 👁 Show on the
  plates (`showNow`: setShown, piles dropped during the show relooked). In one window the ask names it masked
  ("Reveal 🔒 Token 2 to viewers?"), 🫣 Peek held or not, so Not yet leaks nothing. A token viewers see as the show has
  it (one shown already) has no 🔒; a 🔒 stat's 🔒 stays a mark (stats aren't revealed).
- **A question asked in the panel** (host/InlineAsk.svelte, never a browser dialog: it would show on stream): the
  question, a box when it wants a name or a number, then **Cancel** first, the answers between, and the answer last,
  blue (red when it can't easily be taken back), each named for what it does. In a box `Enter` answers and `Esc`
  cancels; with no box and a red answer, Cancel has the keys, so `Enter` never answers by accident. Its answers take no
  click in its first 0.4 s (the rest of the double-click that asked it). The in-play wheel edit asks so (💾 Keep as a new
  wheel…'s name, Cancel · 💾 Keep; **💾 Keep, replacing “Bonus wheel”…**: “Keep these 2 slices in “Bonus wheel”, replacing
  its slices?”, Cancel · 💾 Keep in red),
  and so does an RPG shop: short of money, “Short by 🪙1 for Potion.” Cancel · Give it free · Other price… · **Sell
  anyway** (the buyer goes below zero); Other price… asks the price (Cancel · Sell), and 📦 the stock left (Cancel ·
  Set; blank is unlimited). If the audience window closes while one of them asks about a 🔒 token, its box starts again
  as one window starts it (a price blank, a stock as the stage shows it), what was typed gone.
- **The host panel** has one layout in every round: the status line (📱 phones and ⏱ countdown chips: the 📱 chip's pop-up is the room, its code, who's asking to join, the
  needs-attention line, New players can ask, Players can pick their color on their phone (▸ Buzzer options' own, saved
  with the game, not with Teams), 🔒 Lock seats and ⚖ Rules ›, never a list of the players, whose phones are on
  their rows in 👥 Players; ⏱ Start and its
  seconds box only where a countdown fits (host/clock.ts `clockFits`), a clue, the Final's wagers and question, the
  tiebreaker, a board game's turns and a question pop-up (never on a slides round, decision 11),
  and while a countdown is up: `T` and the stage menu's ⏱ Start the countdown start one anywhere), the players' score
  chips, the row of what this moment needs with the one main button (and its key) at its right, the tools with the
  round navigation (a played-out board keeps Next: <round> ▶'s room there, unseen: the blue button is it; while a
  situation's box is open, a 🤝 partner clue's, a Daily Double's wager, a tile's own 🎡 / 🎲 or the Final's, the tools
  row is drawn in the ghost look, `.quiettools`, its words, edges and places as they are, so the box is what the eye
  finds), then a fixed
  bar in groups by purpose (Undo, Redo · Log, Players, Rules · ⬛ Be right back (▶ Back on while it's up, its tooltip quoting the card's words), ⛶ Stage only · Sound, Audience, ▭ Scores window, ● while
  open · ❔ Help, Exit; 📜 Log shows pressed while the Log is open, which with an audience window sits beside the host's
  stage preview and info, taking its room from them, so the host panel under them keeps its full width; with a mouse ▭ Scores window as ▭ up to 1340 px wide, ❔ Help as its sign only up to 1040 px, and under about
  990 px the others too (⬛ Be right back as ⬛), so it stays one line (their tooltips say what they are); a touch screen with no mouse shows no
  tooltips, so there ▭ Scores window, 📺 Audience, ⬛ Be right back (its `K` left off: a touch screen has no keys) and ⛶
  Stage only keep their words at every width, and the rest theirs from
  1100 px wide (one line, its buttons a little smaller up to 1340 px), under that as their signs, 4 px apart (one line
  from about 820 px wide, two under that), on a phone held upright wrapping button by button, its rows 2 px apart
  (three rows from 320 to 390 px wide, ⬛ Be right back as its sign up to 340 px, so the moment's box keeps its room), and on
  a phone on its side (up to 500 px tall) all signs: under the stage on one line, in the column beside it (above)
  wrapping button by button;
  likewise the tools row's 🤫 Cards and 🎭 Deal… keep their words on a touch screen (as signs
  only with a mouse up to 1240 and 1040 px), the row wrapping in the panel where it must, except on a phone held
  upright up to 800 px tall (360×740), a tablet on its side shorter than 768 px up to 1240 px wide (1024×700, the panel
  at its shortest; there the row stays one line) or a phone on its side, where their words would take the row a line
  more out of that room; beside the stage a grid: Undo Redo and the lists, then Sound, Audience
  and Scores window across both columns, then Be right back, Stage only and Help Exit, every word kept but ⬛'s `K`, which its tooltip says). On a short window the round's own
  box keeps a few rows in sight (the panel scrolls), a roll's box above it too. **A clue's flow row** (the row level with
  the main button: the Amount row, or the folded one with ± Points…) keeps fixed places: ↩ Put back (keep tile)
  at its far left (on a Daily Double's splash it leads the ⭐ box's Wager row, the box filling the row's room; on
  PARTNER UP! it has a row of its own), then at its right end ◀ Slide (more than one question slide), 👁 Reveal answer
  while the main button is still a slide, and an end place: ▦ Done ▶ board, a quiet skip while the main button is
  👁 Reveal answer (it asks first as the main button would), then 🙈 Hide answer once the answer is up (the tiebreaker's
  the same with ↩ Back to results). The main button's step is never in the row. An unused place keeps its room (an
  unseen copy, no `data-flow` mark), the end place is as wide as the wider of its two, and the main button keeps one
  width while the row has its places (unseen copies of its steps there: Next slide ▶, 👁 Reveal answer, ▦ Done ▶ board
  or ↩ Back to results), so the row beside it never shifts as it goes from one to the next; Put back takes the room
  left after ✔ Right / ＋ Give and ✘ Wrong / − Take, and its words and the places' go by that room (container queries on `.pbslot` and `.slots`:
  "(keep tile)", then "Put back", then the places' words; signs stay, the names whole), so the row never wraps. The row
  is sticky at the action part's foot, except in a one-window 🤝 partner clue once its box has a foot (✔ Got it,
  📤 Send and start), which holds that place. The main button is blue only for the
  show's next step, in FLOW's words (`src/play/host/verbs.ts`: the round's intro steps, Next slide ▶, 👁 Reveal answer,
  ▦ Done ▶ board, Next: <round> ▶ (🏆 Results ▶ after the last round), a 🤝 partner clue's Show question ▶ on PARTNER UP! and Next ▶ while its wheel is up, a
  Daily Double's Show question ▶, never greyed; over a wheel or dice tile's own tool, Show question ▶ (▦ Done ▶ board on
  a tile with no question), over a question pop-up 👁 Reveal answer then Next ▶ (a question pop-up is the session's
  `asked`, saved, so a reload keeps it: a layer of its own on the stage, drawn as a clue's slide is, moved down under the
  countdown's band; a tool opened over it goes over it and putting the tool away shows it again; one at a time, a second
  "Ask the question" says "A question is up: judge it, then Next ▶ or ✕ Close"; asking is one step, so `Ctrl+Z` takes it
  away; leaving its round puts it away; its box head is "❓ Riddle cat: question", in one window a secret space's "?
  (secret)"; its players are judged as on a clue: its points are tagged `ask:<id>` with the reason "Riddle cat ·
  question" in 📜 Log, so their chips show the ✔ / ✘ mark, a second ✔ or ✘ switches it, the green and red buttons, Enter
  and each player's menu say ✔ Right / ✘ Wrong at its worth (＋ Give / − Take for another amount), and the 📜 Log's
  Change to ✔ / ✘ works on them, with no ↩ Put back on the board; its 🎁 reward goes to each player marked right, once
  each, kept for the show (`askRewards`, never sent to viewers) so a later Change to ✔ gives it too; N and Shift+N step
  through its question slides first, with pips on the stage), over any other tool, the scores, a sheet
  or a roll-off Next ▶, which only puts it away; the Final's Show question ▶, 👁 Reveal answer, Start player reveals ▶,
  Show their answer ▶ / Show their wager ▶ / Next player ▶ and 🏆 Results ▶ (or Next: <round> ▶), never greyed; the
  tiebreaker clue's slides, 👁 Reveal answer and ↩ Back to results; a board game's Next turn ▶, ◀ Previous turn quiet
  beside it, none while ✎ Edit board is open (its ✓ Done editing `Esc` is in the edit panel); greyed only while a wheel turns or dice roll), `N`
  its key in every round (`Enter` too where it's Next: an intro, a slides round's slides, PARTNER UP!, a Daily Double's
  Wager box, the Final's wager boxes); only a click leaves a round: a played-out board's and a slides round's last
  slide's Next: <round> ▶ go on only from a click (or `Space` on the button reached with `Tab`; with the keys left there otherwise `Space` is the
  slide's media, as anywhere), `N` and `Enter` saying what to click (`Enter` with players picked gives them the points)
  ("Last slide: click Next: Final Jeopardy! ▶ to go on"), and in an RPG round `N` says where its ▶ is; the Final keeps `N`
  twice (everyone judged, or nobody playing it). The end screen has none: a tie
  for first is settled in its tie box (❓ Tiebreaker clue, 🏁 Roll-off for the win `O`, 🏆 Declare co-winners), and `N`
  there says so and flashes it. ✔ Right / ＋ Give is green, never blue; 🔔 Open the buzzers (`U`) and a tie's
  🏁 Roll-off: who answers (`O`) are in the buzzers' row, a partner clue's 🎡 Spin for a partner (`W`) and 📤 Send and start
  (`Enter`) in its 🤝 box, a wheel's 🎡 Spin! (`W`) or dice's 🎲 Roll! (`D`) in the tool's box, and a board game's roll and move
  in its turn box: one slot, 🎲 Roll (`D`), then ▶ Move Ann: 3 (`Enter`) in the same place once there's a count (greyed
  while the dice roll and at a fork), the Steps box and ⤺ Move back beside it, under a first line saying what to do (“Ann's
  turn: 🎲 Roll, then ▶ Move (or click the dice)”: the keys are on the buttons); a click on the landed dice (or movement
  wheel) moves the token, with `Enter`'s checks. Side dice or a side wheel up (a space's 🎲 Roll d6, 🎲 Dice, a saved
  wheel; not the move's: `bgops.ts` `moverUp` / `sideTool`): `D` rolls the side dice and `W` spins the side wheel, and the
  move (`D`, 🎲 Roll, the check's) waits: “Put the 🎲 d6 away first (Esc or Next ▶): then the move”. A round whose move
  is a wheel: `W` spins it, as `D` does. **The check before going on** (`src/play/host/goon.ts`,
  `GoOnCheck.svelte`): the blue button pressed (a click, `N`, `Enter` where it's Next, a click on the stage, the clue
  row's ▦ Done) with something left opens a card in the panel instead, anchored at its bottom right over the panel's
  buttons (never the stage, the status line or the fixed bar), up to 720px wide, or under the stage the panel's whole
  width where its left edge would cut a button of the tools row (it covers that row whole, no stub beside it), with a
  button-free spot over the blue button (not on a phone, where the card is under 460px wide: its lines take the whole
  width, and a tap where the blue button was, and any while it's new, presses or ticks nothing). Its
  heading is “First:” (a step to take first: phone buzzers never opened, a buzzer tie, ✍ answers still coming in, a
  tile's 🤫 card not sent; a 🤝 partner clue's who picked it, the partner, who describes or nobody to partner with on
  PARTNER UP!, all musts with no “anyway”, then at the reveal its cards not handed out or the countdown not started, the pair
  still playing, a steal open; a wheel or dice tile's own tool not spun or rolled, or landed on “Spin again”; the
  Final's own 🤫 card not sent at Show question ▶, its typed answers still coming at 👁 Reveal answer (⏱ 10 more seconds `Shift+T`, and with the countdown running ⏸️ Pause the
  countdown `T`; the last one in while it's open, its line says “All phones answered”, teams “All teams answered”), else its
  countdown still running there (“The countdown is still running (27 s left).”: ⏱ Let it run, the `Enter` one, ⏸️ Pause the
  countdown, `T` as outside, and 👁 Reveal anyway; paused or run out, it goes on at once), and the spotlit
  player not judged yet at Next player ▶ or 🏆 Results ▶, a must whose ✔ Right `Enter` / `C` and ✘ Wrong `Shift+Enter` / `X` close the check, so
  the verdict lands on stream before `N` goes on, with no `Enter` and the likely one ringed; never a board game's turn (docs/HOST-UX-SPEC.md 3.2:
  the blue button walks it, 🎲 Roll ▶ / 🎡 Spin ▶, “Rolling…”, ▶ Move Ann: 5 or ⤺ Move Ann back: 2, “Moving…”, Pick the way
  greyed at a fork (its ways glow on the stage, for viewers too; an arrow key picks the way whose space lies nearest
  its direction, within 60°, two within 15° of each other a tie that picks neither, boardgame.ts `wayToward`; each way's
  button carries the arrow that picks it, `← Shop` · `→ Again`), then what the move owes, **▶ Coin: Coins +2 ▶ next turn** when it's all instant, **▶ Start Coin** when
  something waits for the host, **▶ Run what Ann owes (3) ▶ next turn** for several spaces, then Next turn ▶; `N` and
  `Enter` press it, within a second of a press whose step changed its words only saying “Now it’s: …. Press again”;
  a small Skip beside it, “Skip Coin” / “Skip the turn”, is the only way past a landing, its toast saying what didn't
  run. “All instant” is bgops `selfRuns`, the rule “Spaces act by themselves” reads too (`BoardGameRound.selfRun`,
  HOST-UX-SPEC 3.3: set by `newBoardGameRound`, so on for every board game made from now on and the built-in templates;
  a round without it confirms each space on the blue button): with it on, the move roll that lands moves the piece by
  itself (midgame `selfMove`, a beat later; typed Steps wait for `Enter`), and as it comes to rest each owed list whose
  every action is `selfRuns` runs, in order, each its own step, up to the first that waits (bgops `selfRunDue` /
  `selfRunNow`); a landing runs by itself only the first time the panel sees it (by `last.id`), so `Ctrl+Z`, Redo,
  ◀ Previous turn or a resumed show never run one, nor a hand move, nor anything while an overlay, a question or ✎ Edit
  board is up (it runs once that's away); a space's move lands and runs too, up to five in a row (`SELF_RUN_MOVES`, then
  “Stopped after 5 moves in a row: the rest is on the blue button”). The stage says what a space did in a line under the
  turn banner (`BoardGameState.last.said`, set inside `runSpace`'s step from its quiet words, bgops `spaceLine`: “Ann:
  Coins +2”, “?” for a secret space, “a token” for a 🔒 one, cut to 60 characters; only what happened at once, so a score
  card, a roll or a question makes no line and no step), on every copy of the stage; a new move or turn has none. The
  round's own move dice are drawn small at the board's top right (ToolOverlay `corner`, a fifth of the stage's height),
  the board and pieces in sight; other dice and every wheel stay full size. A 🎲 Roll dice button with dice as typed
  may carry `results` (`RollResult`: `min?`, `max?`, `label?`, `actions`, one level only; `resultFor`: the first that
  fits), edited under the roll with ＋ Result… and read by every walker of a round's buttons (`boardLists`,
  `placeButtons`, `allActions`, repair, copies); the checklist says totals with no row or in two (`resultGaps`). The
  roll's overlay carries the rows and who it was for; once it lands the blue button is the row (`rollresult.ts`
  `runRollResult`: the dice go, the row's buttons run as one step with the board, and the stage's line says
  “Ann rolled 5: escape”, on `last.said`, or `BoardGameState.said` with no move this turn, which Next turn ▶ clears);
  with `selfRun` a row that `selfRuns` runs by itself. On the turn of a player in a zone, its first 🎲 Roll dice or
  🎡 Spin is the blue button and D (`zoneRollOf`), once a turn (the panel's memory, `zoneturn.svelte.ts`), and the move
  roll isn't shown; `BoardZone.leaveEndsTurn` makes a 📍 Send to out of it, on its player's turn, play the turn (a hand
  move's `last`, `played`). A token's ▶ Spend that moves marks the move `last.extra` (and `played` when the turn's own
  move was made before it): `turnPlayed` doesn't count it, so the turn's roll is still to make, and its landing runs or
  is owed as any move's (the blue button runs it alone, not "▶ next turn", while the roll is to come). ▶ Spend (or
  ▶ Use) is first on a token's line in a player's menu when spending it does something (`counterItems`). One piece put on a space by hand (a drag, 📍 Send … to…, a player's menu: bgops `sendNow`) lists its space's
  buttons as the last move's, “Put on Coin:”, owing nothing (`last.byHand`; `last.played` keeps a turn already played
  played), unless another player's move this turn still owes something. The landing's run is marked (`BoardGameState.last.ran`) by one helper whichever way it runs (the blue button,
  its list's buttons, its space's card and ▶ Run all / ▶ Start, the stage's menu: bgops `runLanding`), and an Undo of
  what ran it takes the mark back) or “Before you go on” (a
  loss: a player picked or a Daily Double's player with no points, ✍ answers not judged, a partner clue not judged, at ▦
  Done; a wheel's or dice's score card not given, before it goes (one item per card); a question pop-up's player picked with no points, at
  its Next ▶ (✔ Right Ann $100 and close it at its worth); the tiebreaker clue with nobody its winner while they're still tied, at ↩ Back to results or its row's
  skip: 🏆 Ann won ▶ results for each tied player, `Enter` on the one picked; a board game's question worth points that
  came up this turn with nobody given any, at Next turn ▶: ✔ Right Ann $200 ▶ next turn). A tool from the tools row never asks
  whether it spun. A Daily Double's who picked it and wager, and the Final's wagers, are typed, so they never open it:
  `N`, `Enter` in the wager box or a click on Show question ▶ with one missing (or over the max) keeps the keys in the
  box (the Final's: the first to fill; in its reveals, Show their wager ▶ with none in goes to that player's row), flashes the
  names or the box and says what's missing in the status line (never a phone's wager in one window). The Final's wagers
  box's first line already names whose (“Waiting on Bob's phone & Cat”), so there the status line says only what to do
  (“Type their wagers in the boxes below, or untick them to sit out”, “Type a whole number, 0 or more”, “Type less, or
  tick Ignore the limit”); with the controls hidden it's a toast that names them (“Waiting on Bob's phone & Cat: type
  their wagers, or untick them to sit out”; with an audience window: in one window no toast shows on air). Each item has its quick buttons, saying their job as the green and red buttons do (✔ Right Ann $200 ▶ board `Enter`, ✘ Wrong Ann −$200 ▶ board
  `Shift+Enter` for one player at the clue's value or the Double's wager, a first verdict; ＋ Give Ann $300 ▶ board / − Take with another amount typed, and ＋ Give $200 / − Take on each line with several picked; 🔔 Open the buzzers `U`, 🏁 Roll-off: who answers `O`, ⏱ Start the countdown `T`, ✔ Judge all ▶ board, ✍ Judge
  them, ✘ The rest are wrong, 📤 Send it; a partner clue's 🎡 Spin for a partner `W`, the players by number, Solo, ↩ Put
  back `Shift+Esc`, 📤 Send and start `Enter` (never within a second of the question), ⏱ Start the countdown (`Enter`, or
  `T` as outside), 📋 Copy, ✔ Got
  it ▶ reveal `Enter` / ✘ Missed `Shift+Enter`, who steals it; a tile's 🎡 Spin! `W` / 🎲 Roll! `D` / ↻ Spin again `W`, ✔ Give
  Ann +$100 ▶ question, or Choose in the box for a steal, a swap or nobody chosen (who a score card is for is the game
  screen's, `Live.scoreDrafts`, given by `applyScoreCard` there and in its box alike), ＋ Give Ann $200 and close it),
  then the foot's Not yet (`Esc`) and a quiet “… anyway” (▦ Done anyway: no
  points, `N`; 👁 Reveal anyway, `R`: `N` at a reveal only says so). `Esc` on a wheel or dice with a score card not
  given (the tool box's ✕ too) opens it as the blue button would, asking about that only (never about a spin not
  taken): there `Esc` again is its “… without it” (through the guard, as `N`), and Not yet is a click. A board game's own
  roll or movement wheel (no tool step to ask in the check) says it in the status line instead: “Score effect not given
  yet: Confirm or Skip it (Esc again closes without it)”. It takes no key or click for 600 ms (`Esc`
  excepted), lighting up what the press would have done; an `Esc` within 600 ms of Not yet does nothing; the rest of a
  double-click on one of its buttons presses nothing more (`guard.checkPressHeld`), and once a press closes it, lands on
  nothing where it was; digits keep their meaning (an item done meanwhile stays in its place, ticked, and “✓ Nothing
  left” then offers the step, but `Enter` there with players selected where it awards closes it as Not yet and awards
  them, as outside), and a digit a closing fix shows as its key (a tie's “Ann answers”, a steal's) presses it; `K`,
  `B`, `M`, `Space`, `←`/`→` and `F` pass through. Shift+click on the blue button goes on asking only what must be done;
  the keys go back to what opened it. What's left also rings its own button in the panel (one ring at a time), and
  “Don't ask about … again this game” silences a kind (`session.goonQuiet`). With the controls hidden in one window a
  loss that can wait goes on (a tile's tool not spun, a board game's turn not rolled, too), and a reveal, a must, a score
  effect left or a fork's way to pick is held (nothing changes on stream, the stage keeps its
  size, the Show controls pill pulses, `H` shows the panel with it open; held, a key that would go on “anyway” with a
  score effect still to do only pulses the pill again, so only the check's buttons can go on without it). Any other hint
  raised there (N's "Round complete: click … to go on", a "do this first"), whose toast isn't drawn on stream, pulses
  the pill a few seconds instead (`app.airHints`); in two
  windows the controls come back while it's open and hide again after, and a click on the stage that opened it says “See the panel ↘ first” there. Its
  words never carry what players typed, picked or wagered, nor a 🤫 card's words. The stage (and the editor's previews)
  keeps the game's colors under a Windows contrast theme; the host's controls take the contrast colors.
  Questions for the host (Exit, leaving a round, a locked door…) appear in one strip above that bar, never over the
  stage; in one window it lies over the tools row, so the panel and the stage keep their size, and the tools under it are inert until it is answered. A question about a score, a token, a kick or a stage text box's words follows the game while it asks (a 🔒 token masked at once as the audience window closes, and who holds it), its words changing in place: what's typed, the keys and its clicks are kept (but the words of a text box still covered go, question and all, as the audience window closes: “Show it to viewers first…”). Its answers are the panel's own button size (beside the stage, the column's small ones); one too long for the strip (on a phone, “Next: <a long round name> ▶”) is cut short (…), its ▶ kept, in full in its tooltip and read out in full, so nothing runs past the window's edge. Leaving a round says what it does and its answers name it (“7 clues are left in Jeopardy! Go on to Double
  Jeopardy!?” Keep playing / Next: Double Jeopardy! ▶; a round picked in Go to round that isn't the next one: Go to <round> ▶; “Go to the results now? 7 clues are left in Final Round.” Keep playing / 🏆 Results ▶;
  an RPG or board-game round: “Leave Adventure for Board game?”; a board game whose race is won, a player on its one end
  space, goes on without asking, the status line saying “🏁 Ann reached Finish” and the stage “🏁 Ann wins the race” in
  the turn banner's place, in her colour, while she stands there; the way out (Next: <round> ▶, 🏆 Results ▶) wears the
  ring and stays a click: the blue button's first press after the win (N, Enter, a click) runs nothing and says “Ann has
  won: click 🏆 Results ▶”, pressed again it plays on, said once per win, the panel's own, not saved (goon.ts
  `raceFirstPress`): `boardgame.ts` `endSpace`, `raceWinner`, derived, nothing stored), and what goes with the round: the 🎭 deal's cards
  and the 🤫 cards out that last until it ends, by the deal's name and a count only (“… The 🎭 Odd one out cards and
  2 🤫 cards go with Round 1.”, naming the round left: after “Go to Round 2?” an “it” would read as Round 2); it goes after a few seconds, but not while the
  pointer is on it or the keys are in it.
- **Nothing selects by accident**, in every window and on the phone page: a click, a double-click, a drag or `Ctrl+A`
  turns no words blue (in a single window they'd be on stream). Text selects only in fields, links, the room code (one
  click takes it whole), error lines, ℹ About's version, build and folders and 🔊 Sound's switch and folder; with
  the audience window open, the host column, typed answers (✍, the Final's, a partner's guess) and the 📜 Log's rows
  too, to copy into chat, let go of when the window closes. `Ctrl+A` on the host screen selects nothing outside a field (the live screen editor keeps its
  select-all). Pictures and videos don't drag off as files: a drag on one moves what it's in.
- **Windows only for reading** (ℹ About, ❔ Help, 🔊 Sound, ⚖ Rules in play: each window named as its button) close on `Enter` too, as their
  Done does (modal.ts `enter`): `Enter` on the window or its words, never from a field, a list, a link or a button in it,
  which keep their own `Enter`; a held `Enter` doesn't close one. Settings and 👥 Players, with fields, don't.
- **No browser menu**: in every window (the editor and host screen, the audience and scores windows, a 🪟 card window) a
  right-click the app has no menu for shows nothing, so the browser's menu (Back, Reload, Print) never shows on stream.
  Fields, links and selected copyable words keep it (cut, copy, paste, open link).
- **A player's menu wherever they show** (playermenu.ts): a right-click on a player anywhere on the host screen (their
  avatar or piece, their plate or their card in an RPG or board game round, their score chip, their chip in the turn order, and their
  button in every box: who picked a 🤝 partner clue and the people on a team, who found a Daily Double, who gets a 🤫
  card or a 🎭 part and who's dealt in, the Final's wager and reveal rows, ✍ answers' rows, a wheel's "Who was it for?", a
  score card's players, a shop's buyer) opens the same menu (`data-player-id`), headed by the name only (never a card's
  or a part's). `Shift+F10` or the menu key on the button opens it under it, and `Esc` gives the button the keys back;
  a long press on a touch screen opens it too, and the tap that ends the press is dropped, its mouse-down too, so the
  menu stays open when the finger lifts (longpress.ts). In a box over
  the panel (🤫 Cards, 🎭 Deal…) the menu opens over the box, which stays open. A box to type in keeps the
  browser's menu. Its items show their keys (Select `2`, ★ Make the picker `P, 2`, the Final's ✔ Right `C`). One order
  everywhere: (1) this moment's verbs for them, each a box's own action (slots.svelte.ts `offerPlayerVerbs`, and Play's
  own for PARTNER UP! and the Final's reveals): a clue's ✔ Right +$400 / ✘ Wrong −$400 as their chip's ✔ / ✘ give them
  (`⏎` / `⇧⏎` when they're the one selected; a 🤝 partner clue's ✔ Got it / ✘ Missed with their share, a steal's ✔ Stole
  it; in one window a phone's Daily Double wager stays "+ the wager"), PARTNER UP!'s ★ Ann picked it / 🤝 Make Ann the
  partner, a Daily Double's ★ Ann picked it, 🤫 Cards › Send a card's 📤 Send to Ann only / ＋ Add Ann (opened from inside it),
  the Final's wagers' Plays / Sits out this Final and ✎ Set wager… (the keys in their wager box, which in one window
  keeps a phone's amount hidden), its reveals' 🔦 Spotlight, Show answer, Show wager, ✔ Right `C`, ✘ Wrong `X`; the same
  list for every player in a moment, one that doesn't fit them greyed with why, so the next group starts at the same
  depth; (2) a line, Select · ★ Make the picker (the picker's: ★ Next seat picks (<next>), `Shift+P`) · ✎ Set the
  score… · ✎ Rename… (👥 Players, at their row, their name selected) (a board game's: 🎲 Make it their turn, `P` then
  their number, with the round's extras); (3) in every game the line into their row: 👥 Their row in Players (`I`) in a
  game with no tokens or stats, else, in an RPG or board game round, or any round of
  a game with tokens or stats (Forge Phase 1, tokens): 📺 Show their sheet (`Shift+I`: the selected player's; every token line fits: in columns
  and smaller as there are more, `+N more` past that (`src/lib/sheetfit.ts`), never a cut line), each of
  their tokens on one line with − 1, ＋ 1 and ✎ Set… (the first lines of hostops.ts `tokenMenu`, one step each; ✎ Set…
  asks in the panel's strip; a token held like a thing, a Potion or a Helmet, only while they hold some), its name an
  item that opens the whole token menu in the menu's place (the `row` entry's `onrow`: ▶ Spend 1 or ▶ Use, Wear, Give
  to…, 👁; `useToken`: outside an RPG round a move or a reveal says it needs one, and the token is kept), 🛒 Shop for them (a game with shops, `openShop` with them as
  buyer), the round's extras (party, turn, zones), then 👥 Their sheet (`I`: 👥 Players, with each player's
  card under their row, at theirs, open at that player's row, in sight (`src/lib/insight.ts`); RPG and board game rounds' boxes keep only a line of names, each with 👥 opening it
  there). In one window these lines leave out a 🔒 token's − 1 / ＋ 1 line, give the first three 🔒 ones a "▶ Spend or use
  🔒 Token 1" line each instead, and never show a value (▶ Spend never asks, masked or not: `Ctrl+Z` takes it back); a plain game has none of them but the row's line; (4) while the buzzer room is up (not with Teams, whose people are under their team's 👥 row), 📱 Free
  seat (new phone) · ↩ Let back, greyed where they don't apply; (5) red and last, ⛔ Kick from phone (2 min)… (a team's:
  ⛔ Kick all (2 min)…), asked in the panel's strip, and 🗑 Remove player… (🗑 Remove team… with phone buzzer teams), which asks in 👥 Players as its 🗑
  does, greyed for the last one left (a running game keeps one). Groups with nothing are left out.
- **The stage's menu** (host/stagemenu.ts): a right-click on the host's stage (not on a player, a tile or a board-game
  space, which have their own), `Shift+F10` or the menu key on the main button (or a box's step button, or with nothing
  focused), and a long press open the moment's menu: a heading naming the moment ("🤝 Partner clue · Movies $400"), the
  blue button's step on its own (goon.ts `mainStep`, key `N`, through `goOn('menu')`: it asks first when something's
  left, as the blue button does; none where there's no blue button), the moment's own actions with their keys, the
  box's own items, the ways out (▦ Done ▶ board before the answer, a skip that asks first as the clue row's does; ↩ Put
  back (keep tile); a question pop-up's ✕ Close before its answer; a shop's ✕ Close shop), then one line "↶ Undo `Ctrl+Z` · ↷ Redo
  `Ctrl+Y`" (each greyed when there's nothing to take back or bring back), and ⬛ Be right back `K` (▶ Back on while it's up). Each step shows once: an item with the blue button's words is that step, and is left out
  (stagemenu.ts `stageMenuOf`), so 👁 Reveal answer `R` shows only while the blue button is still on a slide, and no
  box offers the blue button's step (Show question ▶, Next ▶, a tool's Close). The play screen builds it from the steps
  its keys do (dKey, wKey, clockKey, partnerSpin…), so it works with the controls hidden; while the panel is up, each
  box adds its own actions (offerMenu, in this order: the tool, the clue's row, the Daily Double, the 🤝 box, the Final,
  the end screen, the board game's turn, the round's ◀ / ▶, its Next: <round> ▶ only while going on early asks), and a
  box's item for one of the moment's actions takes its place (its words and greyed state are the box's). Within a
  moment an item that can't be used is greyed, never left out. Moments: a round's intro (Skip intro); the board (its
  Next: <round> ▶ once played out, the blue button's); a clue (◀ Slide, 👁 Reveal answer `R`, 🔔 Open the buzzers, ⏱ the
  countdown; a buzzer tie's 🏁 Roll-off: who answers first); a Daily Double (who picked it); a 🤝 partner clue (who picked it; the
  wheel, each partner by their number, ⇄ Swap; then the cards' step, ✔ Got it / ✘ Missed and the clue's); a wheel,
  dice, pop-up, the scores or a shop (the spin or roll, ✎ Edit wheel, ＋ Spin another wheel too…); the Final (its slide
  before, 👁 Reveal answer `R`, the reveals' player before, ✔ Right `C` / ✘ Wrong `X`, finishing early); the tiebreaker;
  a tie at the end (❓ Tiebreaker clue, 🏁 Roll-off for the win `O`, 🏆 Declare co-winners, then the end screen's
  buttons); a board game's turn (🎲 Roll `D`, ▶ Move `Enter`, ◀ Previous turn, ✎ Edit board `E`, 🔀 Shuffle the turn order,
  🏁 Roll-off: who goes first `O`); an RPG round (▭ Select
  in a box `Alt+drag`, Select everything here, 🔤 Text here…, 🗺 Full map `J`, the map for viewers `V`, 🚩 Regroup `G`). While the check is open, a right-click on the stage
  doesn't open it: the check flashes, as a click does. In one window (on stream) it shows only words the panel shows:
  names and steps, never a card's words, a part, a wager or a typed answer, and ↶ Undo / ↷ Redo without their steps' names. A
  tile's menu shows its keys too (▶ Open `Enter`, ⬛ Be right back `K`). After the ways out, a group of the stage's
  own items (below): **🔤 Text here…**, **🖼️ Picture here…** and **📋 Paste a picture** `Ctrl+V` (**📋 Paste** once an
  item was copied with 📋 Copy) (from `Shift+F10`, with no spot pointed at, **🔤 Add text…** and **🖼️ Add a picture…**,
  put in the middle), then, while anything on stage has a cover, **👁 Show next (2 left)** `Q` and **✨ Show
  all (2)** (how many are still hidden) or, all shown, **🙈 Hide them all again** (an RPG screen's hidden objects
  count too, and there the menu has these three alone). A
  tile's menu has them too, after a line, before ⬛ Be right back (the board fills the stage, so the spot is where
  the tile was clicked). The three adds are greyed under ⬛ Be right back ("⬛ Be right back is up: ▶ Back on first (K)") and
  while a tool or anything else is over the stage ("Close what's over the stage first").
- **Pictures and text on the stage** (`src/lib/stageitems.ts`, `src/play/StageItems.svelte`, `src/play/host/stageops.ts`):
  at any moment of the game (the board, a round's title card, a clue's question slide, its answer, a Daily Double's
  splash, PARTNER UP!, each of the Final's steps, a slides round's slide, the tiebreaker, the end), never before it
  starts nor in an RPG or board-game round (whose stages have objects of their own), the host puts pictures and text
  boxes on the stage. They're the session's (`Session.stageItems`), kept under the moment they were put on
  (`stageMoment`, the same key in both windows; a slide by its own id, so slides added or moved in the editor before
  a resume with the edits keep theirs), so they come back with it (the clue's second slide, its answer) and go
  with it; **📌 On every screen** keeps one on every moment. They're never written into the game's slides. Their layer
  is over the moment (the board, a slide, its caption and dots) and under a tool, the countdown and the cover.
  At a resume with the edits, `rekeySlideItems` (session.ts) finds each question slide again by its id, else by the
  items on it: the first slide has no id, a slide loses its id on becoming the first, and the one whose place it took
  gets a new one. A slide with nothing on it is found by what's left: a first one whose place was taken is the one
  slide with an id no slide had, when that one has nothing on it either; a first one behind a slide nobody knows
  stays the first (a slide put before it and the slide itself written on since look the same); a later one whose id is
  gone is the first now, when the two are the only ones left and the first has nothing on it. Anything else isn't
  guessed, and items never go to a slide with things on it they weren't put with: the items of a slide not found go, as
  those of a slide taken out do (in `Session.stageItems`, `liveSlides` and the steps Undo keeps alike).
  - *Adding*: 🔤 Text here… asks for the words in the panel's strip ("Text to put here on the stage:", Cancel · **🔤
    Add text**), and the box goes where the stage was clicked; 🖼️ Picture here… opens the picture picker there (the
    game's pictures, a file from this computer, a link). A picture file dropped on the stage, or `Ctrl+V` with a
    picture copied (not while typing, nor with a window open over the game), goes on too, at its own shape (several dropped at
    once a little apart); 📋 Paste a picture reads the clipboard (the browser may ask; where it can't, a toast says to press
    `Ctrl+V` on the stage). A file goes into the game being played, as any file added during it. A game file dropped
    there still opens as one does anywhere. The new item is picked.
    A **video** goes on the same ways (SEVEN-CHANGES-SPEC §7): 🎞️ Video here… (🎞️ Add a video… with no point) under the
    picture line opens the picker for the game's videos, a video file dropped on the stage, or `Ctrl+V` with one copied
    (kept by type or by name: a copied .mkv often has no type; pictures and videos mixed, 40 px apart). It's a `VideoEl`
    with `autoplay: false`, named "Video", at its own shape up to 1100×700 and 1.5× its size (`slideVideoSize`; 960×540
    when it can't be read), centred where it was dropped (`liveVideoItem`), one step "Put a video on the stage"
    (`placeVideo`), paused on its first frame. Then a toast, the first that applies: "⚠ This browser may not play that
    video. Try converting it to MP4 (H.264)" (the browser refused it or found no picture in it, or gave no answer in 3 s
    and its type says no), "The video is on the screen you dropped it on" (the host moved on while it was stored: it's
    picked only if its screen is still up), else "Video on the stage, paused: Space plays it". A file over 50 MiB says
    "Putting the video on the stage…" while it's stored. A sound file is refused. Its menu's heading is "🎞️ Video on the
    stage", with ▶ Play / ⏸ Pause (`Space`) and ⏮ From the start first when it has a Playing now row (not steps);
    `Enter` and a double-click open ⚙ Advanced edit on it.
  - *Copy and paste*: 📋 Copy in an item's menu (or `Ctrl+C` with it picked, not with text selected) puts it in the
    app's own clipboard (`lib/clipboard.svelte.ts`, as the editor's copied items: the system clipboard only gets its
    words, or "1 slide item", and a mark that it's ours). `Ctrl+V` on any moment (or 📋 Paste) then puts a copy there,
    where it was (40 px down and right when one is already there), its cover with it, still covered, and picked: one
    undo step, "Paste a picture", "Paste a text box". A picture copied anywhere since goes on instead. Items copied in
    the editor paste the same way (their files come with them; named by what they are, "Picture", never an editor's
    layer name or a file's, as ⚙ Advanced edit's Layers is on stream in one window; an RPG screen's hotspot isn't
    pasted, and its 🤫 secret object is pasted as a plain one), and one copied here pastes onto a slide in the editor.
  - *Moving it* (the host's stage only): a click picks an item (a blue frame, 8 handles and a turn knob above it); a drag
    moves it, its handles resize it (the opposite side or corner stays put, even turned) and the knob turns it. With
    `Shift` a move keeps to one direction, a picture's corner lets go of its shape (a text box's corner keeps it: the
    other way round), and a turn goes in 15° steps (without, it settles on a quarter turn within 4°). At least 60 px of
    it stays on the stage (of the item itself, however it's turned), and it gets no smaller than 24 px. A move snaps the item's edges and middle to the stage's
    (0, the middle, the far edge) and to the other items' (as drawn, turned) within 6 screen pixels, as the slide
    editor does (`nearestSnap`), with a thin pink guide line for each while the drag lasts (with `Shift`, only on its
    own line; `Alt` held: no snapping). The guides are in the handles' layer, the host's window only (in one window,
    on stream with the handles); a hidden covered item is never snapped to there, so no guide shows where it is. Each drag is one undo step ("Move a picture", "Resize a
    text box", "Turn a picture"). A 🔒 locked one doesn't move and shows no handles. A press on the stage beside the
    picked item only puts it down: that click opens no tile and does no step. A double-click (or `Enter`) edits it: a
    text box's words, asked in the panel's strip ("The text box's words:", **✎ Change**), a picture in the picture
    editor. In one window the frame and handles are on the stream too: put it down (`Esc`) when it's placed. It's put
    down by itself when the moment changes and by a press anywhere off the stage (the host panel), so the keys are the
    game's again; while it's picked, `Enter` still awards with players picked (and presses a tile or button the keys
    are on), and the arrows seek a video or sound on screen rather than move it. A drag cut short (the touch taken by
    the system) is still its step; so is one ended by `Esc`, `Ctrl+Z` or `Ctrl+Y` with the button still down, or by its
    item going (`stagepick.svelte.ts` endStageDrag): it ends there as one step, the one Undo then takes back, and the
    pointer moves the item no further. Play isn't saved while a drag lasts (`stageSel.dragging`), and always is again
    once it has ended, however it ended.
  - *By the keys*: `Tab` reaches each item on the host's stage and picks it, as a click does (`Tab` on past it puts
    it down, and one hanging off the stage never scrolls the stage over); then its keys act on it (§6.8), and
    `Shift+F10` opens its menu. Deleting one reached this way picks no other.
  - *On a touch screen*: a long press on an item opens its menu (a covered one stays covered), and one on the stage
    beside the picked item opens the stage's menu at once; a finger that drifts less than a long press allows moves
    nothing, a second finger is ignored, and the handles and the knob take a finger (32 px).
  - *To a screen reader* each item is named by what it is, its number and its cover's label ("Picture 1 on the stage
    (covered: 2)"), never by its words or its file's name, and each change is said (`announce`): added, taken off,
    copied, pasted, moved, uncovered, covered again.
  - *Its menu* (a right-click on it, which picks it; `itemMenu`), headed "🖼️ Picture on the stage" or "🔤 Text box on
    the stage" ("Covered picture" with a cover): ✎ Edit its words… or 🎨 Edit the picture… (filters, crop, draw) `Enter` ·
    a text box's 🔠 Bigger text / 🔡 Smaller text (its size by 1.25, 16 to 400, its box with it round its middle, as
    its words shrink to fit the box; greyed at the end; "Resize a text box's words") · ⚙ Advanced edit…
    (style, size, layers) · 📋 Copy `Ctrl+C` · ⧉ Duplicate `Ctrl+D` (40 px down and right, picked) · ⬆ Bring to front · ⬇ Send to back ·
    🔒 Lock where it is / 🔓 Unlock (it moves again) · 📌 On every screen / 📍 Only on this screen · its cover: 🙈 Hide
    it under a numbered card · blurred · gone (the look it has greyed), and once it has one, 👁
    Show to viewers or 🙈 Hide from viewers and ✕ Take its cover off · 🗑 Delete `Delete`. A right-click on a slide's covered item
    gives "🙈 A covered item": 👁 Show to viewers, then the moment's own menu. A shape, video or sound pasted on the stage
    has **⚙ Edit the shape…** (video, sound) for `Enter` in the place of Edit the picture…: the full editor, the only
    one it has.
  - *⚙ Advanced edit…* (`src/play/LiveItemsEditor.svelte`): the slide editor on the moment's items ("⚙ Items on the
    stage", or "⚙ Items on every screen"), the slide on stage under them as a guide only; it and the picture editor work
    on the game being played (`app.editGame = app.playGame`) and the host's keys are off while it's open. Everything
    done there is one undo step ("Edit the stage's items", "Edit a picture on the stage"). What's pasted into it is
    named by what it is and drops its settings for elsewhere, as a paste on the stage does (`asStageItem`), with an
    audience window too: that may close with the editor still open. With an audience window it
    says "Viewers see changes as you make them."; in one window "One window: viewers see this editor, covered items
    too. Open 📺 Audience to edit off stream." `Esc` or Done closes it.
    In one window (`SlideEditor`'s `quiet`) it's on stream, so: it doesn't open while an item kept with that moment is
    still covered, whichever way it's asked for (the menu, or `Enter` or a double-click on a shape, video or sound:
    "Show them to viewers first: in one window, viewers see the editor and everything in it"); 🖼️ Picture, 🎞️ Video, 🔊 Sound,
    🔁 Use another… and a font take a file from this computer in the computer's own window, never from the game's
    media list (which names files); what's added is named Picture, Video or Sound in Layers; a picture, video or
    sound with no name of its own (one added with an audience window open, or its name emptied) reads Picture, Video
    or Sound too, in Layers, the selected item's bar, the right-click menu and to a screen reader (`layerLabel`'s
    `quiet`; a name the host gave it stays); no toast names a file; and the background has no picture row.
  - *In one window* (on stream): 🖼️ Picture here… and 🎞️ Video here… open a file from this computer in the computer's
    own window instead of the picker (which would show the game's pictures or videos and their names); a file refused is
    "That file isn’t a picture or video that can go on the stage", never the file's name; a picture the game already has is used
    without a toast naming it; the steps (undo, 📜 Log) say "a picture", "a text box", "a covered picture", never a file
    name or the words; and a covered item isn't edited until it's uncovered ("Show it to viewers first: in one window,
    viewers see what you edit").
  - *The audience window closes with one of these open*: what one window wouldn't open closes, with the same words
    (Play.svelte `closeForOneWindow`): ✎ Edit its words… on a covered text box, with what was typed; the picture editor
    on a covered picture, with its edits not yet applied; ⚙ Advanced edit with a covered item in it (its changes so far
    stay, one undo step); ⚙ Edit the slide… (it names the slide's files); the picker; and a right-click menu.
    Anything else stays open, what was typed in it kept.
- **Pictures placed in the editor, during the game** (a slide's pictures and the round's 🖼️ Board images;
  `stageops.ts` placedMenu, `ItemHandles.svelte`): a right-click on one (on the board, under a tile too: found by where
  it is) gives its group at the head of the moment's menu, so the moment's own steps (👁 Reveal answer, ▦ Done ▶ board)
  stay under it: **🔓 Unlock it to move it** (then it drags, resizes by its handles and turns by its knob as the stage's
  own items do, whatever its editor lock; `Session.looseEls`) or **🔒 Lock it where it is**, **🎨 Edit the picture…**
  (filters, crop, draw), **⚙ Edit the slide…** / **⚙ Edit the board's pictures…** (two windows only: in one window the
  editor's layers name files), ⬆ Bring to front, ⬇ Send to back, its cover (a slide's: 👁 Show to viewers / 🙈 Hide from viewers,
  🙈 Hide it under a numbered card / blurred / gone, and once it has one ✕ Take its cover off ("Take a picture's
  cover off": it leaves the 🙈 Hidden here row); a board's pictures have no covers), and **🗑 Take it off (this
  game)**. With one picked, `Delete`, `Enter` and the arrows act on it (no `Ctrl+D` or `Ctrl+C`). The changes are the game being
  played's (`app.playGame`: the editor's game never changes), each one an undo step: the slide (or the board's pictures)
  is kept by the action log once changed (`Session.liveSlides`, the `slide:` key). Other items on a slide (a text box)
  only uncover from their menu (they're covered again from the 🙈 Hidden here row, or 🙈 Hide them all again): a
  full-slide text box would take every click. In one window a covered
  picture isn't edited until it's uncovered.
- **Covered items** (`ElementBase.cover`, set in the editor's Inspector, §5.3, or from a stage item's menu): until the
  host uncovers one, viewers see its card (its words or number, in its color), the item blurred, or nothing. In one
  window the host sees what viewers see; the host's copy with an audience window shows it as it is, faded and dashed,
  with a 🙈 badge of its card's words. A click on a slide's covered item on the host's stage uncovers it (and does
  nothing else); it comes out with a quick turn. One the host put on the stage is picked by a first click (to move it,
  still covered) and uncovered by a click on it picked, unless that's half of a double-click (which edits it, still
  covered). A hidden item has nothing to click in one window (a slide's, one put on the stage, an unlocked placed
  picture: no outline on hover, no picked frame): it's uncovered from the row below or ✨ Show all. Uncovering is the session's (`Session.reveals`, hidden.ts), each one an undo step ("Show an
  item", "Show 3 items", "Hide an item again"; a screen reader hears "Shown 2", "Hidden 2 again"). **The host panel's 🙈 Hidden here row** (`host/CoverRow.svelte`,
  `data-cover-row`, under the media row, only while something on stage has a cover or an RPG screen viewers follow has
  a hidden object; hidden.ts `hiddenRow`, stageops.ts `hereRow`) has a button for each, by its card's words (never
  what's under it; an RPG object by its name, in one window a hidden one's "🙈 Hidden object 1"): one press shows it (it
  then shows 👁, faded), another hides it again; then **✨ Show all** (one step: "Show 3 items", "Show 2 objects"), or
  **🙈 Hide them all again** once none is left hidden. **`Q`** (and 👁 Show next in the stage's menu) shows the next
  one still hidden, in the row's order (the slide's covered items, the cards' 1, 2, 3…; then the hidden objects of the
  RPG screen viewers follow, every party's in split view, the followed party's first; then the stage's own), one undo
  step each, for a reveal board one key at a time; with none hidden it says "Nothing hidden on stage". An RPG object's
  are its card's steps ("Show Chest", quiet "Show a hidden object"); one never secret is in the row only while it's
  hidden (the bridge collapses), and 🙈 Hide them all again puts back only what was made hidden. Board spaces aren't
  in the row (nor `Q`). With a question pop-up up, the slide on stage is its (stageitems.ts `slideOnStage`, the pop-up on
  top; `roundSlideOnStage` the round's under it): the row, `Q` and a click on the stage reach its covered pictures (the
  click never reveals its answer); placed stage pictures stay the moment's under it.
- **Prizes** (💠, `ElementBase.gives`, §5.3; `host/GiveRow.svelte`, `data-give-row`; prizes.ts): beside the 🙈 Hidden here
  group, in the same wrapping line, **Give Ann: [Mario] [2 🎟 Tickets]**, one press each, any of them or none. A prize is
  listed only while viewers see it, as the panel is on stream in one window: the open tile's question slide is on stage
  with nothing over it (its wheel or dice, a pop-up, the scores, Be right back), it isn't covered, secret or see-through,
  and one that comes in late is in (its clock starts again each time the slide comes up). Until then no button, tooltip or
  attribute names its token. It goes to the first player selected, else the one player marked right on this visit (a ✔
  lets go of the selection), else whoever picked the tile; with nobody the buttons are greyed. A press gives as many as
  they can carry, as an RPG pile does (tokens.ts `pileFits`, `pileStep`), as one undo step ("Mario to Ann"); the button
  turns into **✓ Mario to Ann**, which takes it back when pressed (from a double-click's second press it's guarded). A
  one-of-a-kind token another player has asks the strip's move question (Shift+click moves it without asking), and its ✓
  gives it back to them. The picture stays as it is. A 🔒 token is "a token (3)", by its card, in the panel, the steps and the toasts of one window. A prize
  given stays given however its tile comes back. After one given on this visit Esc is ▦ Done; ↩ Put back stays; ▦ Done's
  check doesn't ask about a player given one; the played tile's menu says who got what. A give is no score event.
- **The board-game and RPG stage by keyboard**: the host's board-game board is one Tab stop (a roving tabindex: the space
  the keys were last on, else the turn player's, else Start), the arrows go to the nearest space that way (spaceToward,
  as in the editor), `Enter` or `Space` opens its card (the controls come back for it) and `Shift+F10` its menu. A space
  never takes the keys from a click (its mousedown keeps them where they were), and a press of the pointer anywhere lets
  a space with the keys go, so `Enter` acts on the board only after `Tab` or the arrows: `D`, a click, then `Enter` still
  moves the piece. In one window a secret space not revealed yet is named "? (secret)" there too. The host's RPG stage
  is a Tab stop as well: `Shift+F10` there opens the first selected player's menu, else the selected object's, else the
  round's own. `Shift+F10` on a name in the turn order or a player button in the RPG panel opens their menu.
- **A board game's box** (BoardHost) starts with the turn: the turn box (first line, Move by, the one slot, Steps, ⤺ Move back,
  📍 Send … to…), the round's own dice or movement wheel's box under it (HostPanel hands its ToolsControls in as the
  `mover` snippet: never at the panel's top), a fork's ways. The framed landing box (`.acts`, `OwedList.svelte`: the spaces passed and
  landed on, their buttons, 👁 Show to viewers) sits above the blue button in its cell (HOST-UX-SPEC 3.2), the cell's
  width unchanged; a space's card and its stage menu have 🙈 Hide from viewers too, on any
  space: one never secret hides as a "?" tile, `reveals` `false`, and takes a secret space's masks, "? (secret)", from
  then on; the steps "Show X" / "Hide X", quiet "Show ? (secret)" / "Hide ? (secret)"). Beside the stage that part is the column's foot (sticky, the box filling
  the column), so its slot is within 96 px of the blue button there and under the stage; its first line may wrap to
  two lines there (it's one line, cut short, under the stage). **Move by** (`src/lib/MoveBy.svelte`, the editor's picker
  too: the game's dice, the standard dice, ✎ Type your own dice…, one space a turn, the wheels) changes `round.mover` on
  the played copy of the game, to the end of the round (`bgops.ts` `setMover`: one step, "Move by: 🎲 2d6 (was 🎲 d6)",
  that keeps a `mover:<roundId>` part, `toolset.ts` `capture`, so `Ctrl+Z` puts it back; 💾 Keep for next time copies it,
  `boardedit.ts` `keepBoard`). Beside the stage it has a line of its own before the slot (so the slot stays by the blue
  button; under 640 px tall, and under the stage, it goes after the slot, Steps and ⤺ Move back instead, so the slot
  stays in sight). The round's own roll or spin on screen is put away with the change, and with its Undo or Redo
  (`putMoverAway`: a landed roll would count as something else), Steps keeping its number (emptied for one space a
  turn); it is greyed while that roll or spin is still going. A side roll (a space's, 🎲 Dice) stays. `Shift+D` focuses
  it with its list open, as does 🎲 Move by… on the stage's menu; `Esc` on it, its list closed, hands the keys back
  to the show. Then a space's card, the turn
  order in one line with ✎ Change (a RememberedFold, `jb.turnOrderOpen`, closed at first; the chips, their drag and
  `Alt+←/→`, and 🔀 Shuffle inside), and a line with ✎ Edit board (`E`), 📍 Spaces…, 📺 The board, the Last:
  step, and a line of the players' names (`data-board-players`, each with 👥 opening 👥 Players at their card; 🛒
  Shop… is on the tools row). ✎ Edit board (BoardEditLayer on the stage, BoardEditPanel in the box; a space's stage menu › ✎ Edit this space opens it
  with that space picked, `editAt`, its name behind 🫣 Peek in one window when it's a secret not revealed yet; its
  🙈 Hidden in play select, `[data-space-hidden]`, Not hidden / Hidden as ? / Hidden, blurred, as the editor's, its step
  “Hidden, blurred: “X”” with “? (secret)” for X in one window) has the editor's gestures,
  one meaning per modifier: Shift+click selects several (`boardEdit.also` beside the picked `sel`: dragged together as
  one step, `Delete` deletes them as one, “Deleted 3 spaces”), Alt+drag from a space or 🔗 Connect to… connects,
  Ctrl+click or a double-click on the board adds. On a touch screen (`hover: none`) the box's hint says it in taps
  (`.not-touch` / `.touch-only`), and its ☐ Select several (`boardEdit.several`, off again when editing ends) makes a
  tap on a space what Shift+click is. In one window 📍 Send … to… and 📍 Spaces… name a secret space not revealed yet “? (secret)”
  (spaceListShown), and every step, point and card offer its buttons make keeps a quiet text that says it so
  (ActionEvent.quiet, ScoreEvent.quiet, CardOffer.quiet), whichever window it was made in. A 🤫 card an action
  offers keeps where it was made (OpenOffer.at: 'land', 'space:<id>', 'object:<id>', 'tool'), and shows under that
  place (its own CardOffers with `at`) while the place is on screen, else at the panel's top with the rest; only a
  new offer takes the keys.
- **An RPG round's box** (RpgHost; the layout: SEVEN-CHANGES-SPEC §2.5), in one window the whole of the panel's row
  (walking, it takes the main button's empty cell too). Its left column is the pad and the minimap, as tall as the
  box (the map no taller than its picture), beside the rest: the top row (where, 📝 Notes, the parties, ✂ Split off,
  🚩 Regroup, ▦ Split view, 🗺 Map on stream (🛒 Shop… is on the tools row); in one window the screen's and round's
  notes have a slot of their own there on every screen, note or none: a **📝 Notes** button whose tooltip is the
  notes, a click opening them whole in a box beside it (Esc or a press outside closes it), so the buttons, the pad
  and the minimap keep their places from screen to screen), the selection line (one height, always there; in one
  window wider than 600px on the top row: "Selected: 3 players · 1 object", a count, the names in its tooltip and
  its label, ✕ its Clear selection (Esc); `selectionCount`, hostops.ts), a party's rename question, the row a screen
  picked on the minimap gets (→ its name whole, 📍 Move … here, Only selected, Cancel), then the players' chips
  (`data-host-players` in the box: a name, a score, whose turn; 👥 Players holds the cards) beside the `tools` snippet
  (HostPanel's ToolsControls: in an RPG round a tool's box goes here, never at the panel's top), Objects here and
  **✎ Improvise** (a RememberedFold, `jb.improviseOpen`, open until first folded; its questions show under it either
  way) and the Last: line. The box never scrolls sideways and, but as a last resort, not down either: what doesn't
  fit its height folds (`boxfit.ts`): Last: first (the 📜 Log has it), then the objects from the line's end down to
  one, then the chips down to one, behind a **＋N more ▾** each, which opens the rest in a box below it (the real
  chips and object buttons, to click, pick and right-click; ringed in yellow while one it holds is selected).
  An object's card opens over the whole box and the tools row (`use:covering`, to the Amount row's top while that's
  open; with the audience window and the panel beside the stage, over the host notes under the stage copy), wide and
  short: its name, 🙈 Hide, Make it a token and 🗑 Remove on its top row, ⚖ Compare folded, the tool on the stage at
  its top; nothing in the box moves under it. Beside the stage, with no NEXT button, the action part takes the NEXT row's room as well. It has no
  `.primary` button: an object's card, the minimap's 📍 Move … here and the full map's are plain. Moving a player reads one way in both
  world rounds: **📍 Send … to…** from a player (their menu) or a party (its chip's menu), **📍 Move … here** from a place
  (a space's menu and card, a screen on the map); the party's sign is 🚩 (🚩 Regroup `G`), so 🤝 means only partner clues. An object's card and its menu (hostops
  `objectMenu`, in the list and on the stage) draw one list, `objectActs` (✋ … picks up; a door's ways through, each
  🚪 Go to a screen in its list, first whatever their place there: 🚪 Go through / Only … for one, 🚪 Go through to
  Cave / Only … to Cave for each of two or more (two to the same screen add their place, "to Cave, way 2", never where
  each arrives), 🚪 Go through (Ann & Bob) for one whose Who isn't the party; 🔒 Lock;
  then the rest of its Buttons list in order (💬 Talk and 🛒 Shop are entries in it, first by default: a pop-up marked `talk`,
  titled with the object's name and masked in one window while it's name-secret, `talkTitle`; an Open a shop reads
  "🛒 Shop", "🛒 <shop>" with more than one, greyed out when its shop is gone), ▶ Run all (all but 💬 Talk,
  🛒 Shop and a door's ways through), in the card's words and order; in the menu, one that asks first (`asks`:
  nobody to run it for, a locked door) opens the card, and after them come 🗂 Open its card, ✎ Edit (the live editor,
  `screenedit.svelte.ts`, so the stage's menu opens it too), 🙈 Hide / 👁 Reveal, 🗑 Remove (`Delete`, shown only
  while its card is open: the key takes off the object whose card is open, `cardOpen`). In one window a
  masked secret's menu has none of its card's buttons. Steps about an authored secret object (`nameSecret`) keep a
  quiet text, “a hidden object” (objectSay: its card's buttons, rename, class, Lock, NPC stats, Reveal, Go through).
  **🛒 Shop… ▾** on the tools row (a game with shops, in every round; a menu of its shops, so an arrow key never opens
  one unseen) puts a shop on the stage, for the selected
  player, else whose turn it is (the board game's, an adventure's with Players take turns: `whoFor`, HOST-UX-SPEC 4.3),
  else on a board who's up (the picker); else nobody, and the shop's box asks "Who’s buying? (1–9)" ("Tap a name" on a
  touch screen) before the first sale (shopops `openShop`, `defaultBuyer`, `shopBuyer`). On a board the shop stops above the plates' band (ToolOverlay `band`, as the Final's wagers do):
  the plates stay in sight, the buyer's lit, and when their plate already shows what they pay with (the score, or that
  token on their plate) the shop says "Ann is shopping" in place of "Ann has 🎟 3". RPG and board game rounds keep
  the whole stage.
  A ware in the shop on the stage (`data-ware`, the host's copy) has a right-click menu (shopops `wareMenu`): 🛒 Buy
  for each player (the buyer changes to them), greyed when sold out, then 📦 Change the stock… (the shop's box asks,
  through `shopask.svelte.ts`).
- **An RPG stage's box select** (RpgStage, `caughtBy` in layers.ts): a left-button press that moves 4 px (a finger 10,
  `STILL_PX`, which also stops the long press's menu) draws a box: on an empty part of a screen, on a 🔒 locked object or
  one as big as its screen (a click there still opens its card), anywhere with `Alt` (its keyup kept in the page, for
  Firefox's menu bar), or after the stage menu's ▭ Select in a box (`Esc` puts that away). Never on the cards' row, the
  map on stream, a tool or the title card (they're over the screens), under ⬛ Be right back, nor with ✎ Edit screen or a window
  open. It catches the drawn targets (`.avatar` pictures, `.hit` click targets) whose middle is inside it: players, and
  objects of class item (a pile of tokens), npc or interactable, unless bigger than the box all round; never doorways, shops,
  zones, hazards, role-less scenery, anything locked or `neverShown` (in two windows too), and in one window nothing
  viewers don't see (it has no target). A box replaces the selection (`selected` and the objects), live as it's drawn;
  `Shift`, `Ctrl`, `⌘` or a touch adds to what was selected when the press began; `Esc` or `pointercancel` puts that
  back (before the game screen's own `Esc`). A click on an empty spot (not with those keys) clears it, as an empty box
  does; after a clear or a replace (a click, a box, `Esc`, the line's Clear selection, a drag of one not selected), ↩ Select them
  again brings it back for 5 s. Locked and screen-sized objects stay put when their group is dragged. Two windows: the
  host's copy draws a yellow dashed box with a faint fill and lights the rings live. One window: a thin dashed box and
  dashed outlines while it's held and 1.5 s after, and on the whole group while one of it is pressed; nothing at rest.
  The RPG box has one selection line near its top, always there (one height), with one Clear selection for players and objects (the
  award row has no Clear selection of its own in an RPG round), and one `Esc` clears both, after an open card. In one
  window an RPG or board-game round's Amount row is folded behind **± Points…**, at the end of the tools row (no
  row of its own: the pad's 9 buttons and the minimap's first row stay in sight at 1280×720): a pick on the stage or in
  the box (which moves and splits the party, or picks who moves) leaves it folded; ± Points…, the stage's menu or
  a player's number key (`1–9`) opens it, as do points waiting in it (a space's or an object's question put them
  there; emptied to type others, it stays open while the keys are in its box), and its **✕ Close** folds it again (letting such points go), players picked or not. With an audience
  window it stays open, as before. In one
  window it counts a secret object ("1 hidden object"), Objects here numbers them ("🙈 Hidden object 1", numbered among the screen's objects made hidden in their authored
  order, so showing one never renumbers the others on stream: its card keeps
  the name and buttons behind its 🫣 Peek, a toggle on till the card closes; what the host added during the show keeps its name). The minimap
  and the ⤢ Full map (J) name only the screens viewers have been to (`screenSaid`, rpg.ts; on a map hidden from viewers too, as they saw them on stage), in their words,
  tooltips, labels, the pad's tooltips and a screen's right-click menu too: a screen they haven't been to is "? (not visited)",
  one they haven't found grey, still there to pick, move to and jump to; a map they aren't shown is "Map 2" in the full
  map's tabs, all but the one the party is on (viewers are there: the panel's 🗺️ line names it too). The full map's 🫣 Peek (a toggle, on till it's pressed again or the map closes) shows the names, and a
  picked screen's look and 📝 notes, which wait for it too; a picked screen viewers have been to shows its look as they
  see it, its hidden objects (and arrival points and hotspots) left out, not faded, till 🫣 Peek. A screen's right-click
  menu on the minimap and the full map, and the full map's side for a picked screen, have **👁 Show on map** / **🙈 Hide
  from map** (the viewers' map, `Session.reveals`' `screen:` entries; never the stage), one step each, "Show Cave on the
  map" ("Show ? (not visited) on the map" in one window, `screenSaid`); greyed on a map hidden from viewers ("This map
  is hidden from viewers (its ⚙ settings)"). Hide works on Full maps and visited screens too; walking onto a screen
  shows it again, walking next to one the host hid leaves it hidden. The full map's state line reads On the viewers'
  map, visited / not visited, or Not on the viewers' map (visited). Steps that move or
  remove a hidden object carry a quiet label ("Move Ann & a hidden object"). No step is recorded for a move that moves nothing;
  long labels read "Move Ann, Bob, Cy & 5 more". A big object (a quarter of its screen) dragged alone says once a game
  how to lock it or box over it. To another screen only players go (an avatar dropped on a pane, an edge or a party,
  the minimap's Only selected, the full map): the toast says what stays ("Ann & Bob → Meadow · Sword stays on Start").
- **A double-click counts once** on a button that changes the screen (the first screen's cards and ✨ Try a sample game,
  ▶ Play, Start game ▶ and ▶ Resume it, the exported file's ▶ Play, Resume game and View results, the status bar's Resume
  game and View results, Open…'s Recent games, a tile opening its clue editor): the rest of that press (its second
  click, a triple-click's third), wherever it lands, is dropped (oneshot.ts), never a fresh click. A score plate's second
  click doesn't take the picker away again. The host panel's guard (the main button, the boxes, the round buttons, the
  fixed bar) is the same test with its own timings; after a click on who picked a 🤝 partner clue, a click on that same
  spot within a second is dropped too (a slow double-click, landing on 🎡 Spin for a partner). On ▶ Play the game's
  title renames on a double-click or `F2`.

### 6.3 Game flow
**🎁 Question rewards in play** (`rewards.ts`, `attachGains` in session.ts): each player judged right on a board clue
(✔ / ✔ Right while it's up, a Daily Double's right answer whatever the wager, ✍ Everyone answers' rows and ✔ Judge all,
a partner clue's guesser on ✔ Got it — with sides everyone guessing, each for themselves whoever got it first (the
others describing: the picker, who guessed), never whoever described it, by ✔ Got it or a ✔ on their chip, nor by a
switch of their mark once the clue closed (`ScoreEvent.noReward`, stamped as they're judged) — the stealer on a
steal, and each player judged right at an Everyone wagers tile's reveals (`finalJudge`, for a tile only; judged again, the
earlier judgment's reward is taken back with it)) gets what the clue also gives (`rewardFor`, by `clueOnRight`), once per player per opening of the clue: a second
＋ Give gives points, not a second reward, and a Change to ✔ from 📜 Log or Give to… gives none to a player who still
has the clue's (the reward moves without it). The host panel's ✔ Right and ✔ name what `rewardFor` would give. Never a Final round, 🏅 Rank, the tiebreaker, a
wheel or dice tile with nothing to ask, or the host's own ± with no question up. A miss never gives or takes any (no
cost for a wrong answer). The reward rides on the right answer's score event (`ScoreEvent.gain`, frozen at judging: a
token by what it could still take under its max; a one-of-a-kind token someone holds is skipped, "Bob has Mario: not
given"), never as a step of its own: tokens are worked out from the log (toolset.ts `statValue` adds `gainSum` of the
events still counted; `putStat` stores the rest). A reward that stops counting after the player spent some of it
isn't taken back below the token's min: `settleGains` writes the shortfall into the stored value
(`Session.keptGains`, by event) and says "Ann had spent 1 🗝 Key: not taken back"; once it counts again exactly that
comes back off. So Ctrl+Z, Redo, a switched verdict (✔ → ✘ takes
it back, ✘ → ✔ gives it again), 📜 Log's toggles and Change to ✔ / ✘, and Give to… (it moves with the points) need nothing
of their own. On the board a tile's reward (`tileReward`: none on a wheel or dice tile with nothing to ask, whose clue
editor has no 🎁 chip either) is a corner badge under its value ("🎁 🎟 1", `rewardBadge`: only what
viewers may see, never a 🔒 token; the value keeps its size) until the tile is played; a
0-point tile with no face of its own shows the reward as its face (all of it hidden: its "$0", never a hint that there's
more). The pop is the plate pop ("✔ Ann +$1,000 · 🎟 +1", from the plates' own diff, so only tokens the
plates show; the host also puts the reward on the pop as the plates show it, `Pop.moves`, so a window that didn't see
the change, the ▭ scores window or an audience window opened or reloaded while the pop is up, says it too; a 0-point one has no "$0": "✔ Ann · Mario +1", unless all it gave is hidden, which keeps its "$0"), and phones say it on their verdict line the same way. An undo step's toast, ↷ Redo and 📜 Log's rows name it too ("+$1,000 · 🎁 🎟 1 (Ann)"). The
host panel's ✔ Right and quick ✔ name it ("✔ Right Ann +$1,000 · 🎟 1"); in one window a 🔒 token is "a token"
there.

0. **Round intro** (each step can be turned off in settings): the round title card ("DOUBLE JEOPARDY!") → tiles fill in
   randomly with a cascading animation → categories are revealed one at a time on each host click (or automatically).
1. **Board**: category headers + tiles (value or custom face). Used tiles are dimmed or blank. The plates show each
   player's name, color, and score (one row, up to 20 players).
2. Host clicks a tile. It zoom-transitions to the **Question slide**. A clue can have several question slides (a
   lead-in, then more): `N` / **Next slide ▶** goes through them before the answer, and viewers see small dots for
   where they are.
   - *Pass* (phone buzzers, an ordinary buzz-in clue: a standard tile, a wheel or dice tile's question, or a partner
     clue played as a normal clue tonight, `Session.plainPartners`; never ✍ or multiple choice, the Final, a partner
     clue, a Daily Double, or a clue ticked 🚫 No Pass): each phone has
     **Pass: I won't buzz on this one** under the buzzer (with the question beside the buzzer, in a window under 820px
     tall: over the name and score, on the question's side) (`P` with a keyboard; teams: "our team", for the whole team).
     It keeps its place through the clue, out of sight while it can't be pressed (that phone answering, in the buzz
     order or out of the clue), so BUZZ! never moves. A passed seat can't buzz; **Take back my pass** undoes it until the
     clue is answered right or its answer shows. The room keeps the passes for the clue's round of passes
     (`HostState.pass`, its id the clue's and when it opened or ↺ Reset last ran: a reset starts them over, and the room
     keeps a few earlier rounds of the clue's, so going back to one's id brings its passes back) and tells the host; the
     buzzers' row says "Passed 2 of 8: Ann, Bob", the count first (on one line, cut short, in the room of the 🔔 Buzzers
     open hint, which goes once anyone has passed), and the chips of who passed fade (opacity 0.55) with "passed" in
     their mark's place, so no chip changes width. Once every player not out of the clue has passed, "Everyone passed:
     reveal the answer, or ↺ Reset to let them all buzz again" (the status line just "everyone passed"; Enter with
     nobody selected says N reveals it, or shows the next question slide while there is one, and 0 lets them all buzz again) and 👁 Reveal answer wears the ring, the
     buzzers-never-opened item no longer asked; a countdown up then stops, as its own step (“Countdown stopped:
     everyone passed”: Ctrl+Z puts it back with the time it had left). ↺ Reset buzzers (0, or U while someone answers)
     is a step too: Ctrl+Z puts the buzzers back as they were, with the buzz order, who missed it and the round of
     passes it ended. An Undo of a judgement keeps the passes; an older phone shows no Pass, and an older room drops it
     (and forgets the passes a Reset ended, even after its Undo). The room works out everyone passed from its list too
     (`PhonePass.all`) and every phone says "Everyone passed" (a passed one "· take the pass back to buzz", one out of the
     clue "· everyone else passed"), never what comes next: the host may reset the buzzers and give a hint.
     **A pass is final** (`GameSettings.passFinal`, ⚖ Game rules › Turns, "📱 A pass is final (no taking it back)"): on
     in a **new** game only (`newGame`; `migrateGame` keeps it only as `true`, so a game saved before it keeps the
     take-back until its host ticks it; one 📜 Log step mid-game, "⚖ A pass is final: on / off", which Ctrl+Z takes
     back, and it applies at once to the open clue). Then Pass reads **Pass (final): I’m out of this one** (teams: "Pass
     (final): our team is out"), and once pressed the button goes out of sight (its place kept) with "A pass is final:
     you’re out of this one" under "You passed"; a keyboard's hint says "You passed on this one". The room refuses a
     phone's take-back then (`PassAsk.final`). Whatever the rule, **every phone** has a line under Pass, its room kept
     while Pass is up so BUZZ! never moves: "Passed 3 of 8: you, Bob, Cat", the count first, cut short on one line
     (`PhonePass.who, n, of`, up to 24 names, then " +N"; teams "Red (Zoe)", and "your team"). The host has the last
     word: **↩ Take back Ann’s pass** on the player's right-click menu, after the moment's verbs, in every player's menu
     while anyone has passed (greyed "Ann hasn’t passed on this clue" for one who hasn't), final or not: the room drops
     that pass (host → room `unpass`), the toast says "↩ Ann can buzz again", and the player can buzz, or pass, again.
     It is not a 📜 Log step (as 📱 Free seat isn't). A passed player's plate wears **⏭ Pass** (⏭ alone with more than 8
     players) in the 📱 mark's place, the plate's box unchanged (`Live.passed`: seen in the scores window, which shows
     plates during a clue), and the stage says it in the top band (below). An older room drops `final` (players can
     still take a pass back, and ⚖ Game rules says so beside the tick: "This buzzer server is older…"), tells phones
     nothing of who passed, and greys ↩ Take back with why.
     **Your result**: every ruling on a seat reaches its phone the same way, as the big line in green or red (gold for a
     1st place), each phone its own seat's only, with the points and what changed on its plate in the same step, as the
     stream's pop says it (`extra`: "✔ Right! +$200 · 🎟 +1", from what viewers see), and one soft nudge. The host builds
     it in one place (buzz.ts `seatResults`, `HostState.results`, a room listing `'results'`), and it reaches the phone
     no earlier than the stream shows it: an ordinary buzz-in clue's verdict as it's judged ("✔ Right! +$400" where it
     said "You got it!", "✘ Wrong −$200" over "You've had your go on this one"); a ✍ clue's as each seat is judged (its
     answer closes then); a Daily Double's player's once judged, over "Your Daily Double"; a partner clue's fixed parts
     (the giver and the guesser, the sides, a race's picker) once it's judged, how the pair did with their own share
     ("✔ Got it! +$200" / "✘ Missed −$200"), each-for-themselves racers as on a buzz-in clue; the Final's player as the
     reveals show each; and where the round's latest 🏅 Rank placed it (`place`), given since the last tile opened, so a
     ranking off a clue reaches the phones too and stays until another tile opens ("🥈 2nd place · +$3" between clues,
     gold for 1st). The latest of them wins (by the time of its deciding score event: the last mark, never a sum), an
     Undo takes it away and Redo brings it back with the same key, so it nudges once per ruling (never again for a plate
     change arriving a moment later). Nothing for a seat not playing (a Final it sits out, one out of the game, a team
     member who had their go on another team), nor for manual ± points, a reveal of a token or the tiebreaker. The public
     news stays the status line's ("Ann got the Daily Double", "Ann got it", "✔ Got it! Bob +$400 · Ann +$200").
     Older parts keep working for a release: the host still sends the old fields too (`HostState.verdicts`, buzz-in and
     🏅 only, buzz.ts `legacyVerdicts`; an answer seat's `verdict`; the Daily Double's "You got it!" / "Not this time"),
     and a room without `'results'` gets only those (its phones as before). A room given no `results` (an app from
     before) works the result out from those old fields; a phone page from before (`page` 1, PHONE_PAGE) still gets them
     and reads them as before. When the game is over each phone says where it came among how many ("You came 2nd of 6").
   - *Daily Double*: DD splash, then a wager input for the chosen player (up to max(score, the game's wager floor, $2,000 by default); Ignore the limit, unticked on each Daily Double, takes any wager), then the question.
     On the question, the stage's top-left badge says "Ann · Daily Double" (the name a chip filled with their color,
     its text in textOn()), and the wager once the host presses the status line's Show wager, or as the question opens
     with ⚖ Game rules › **Show the Daily Double wager when the question opens** (GameSettings.ddShowWager; off, as
     left out: hidden until shown; never on the splash).
     The ⭐ box's first row is “Daily Double! Who picked it?” and the players; its Wager row holds the Wager box, Ignore the
     limit and True Daily Double, then the max's words, cut short where the row is narrow. **Show question ▶** is the
     blue button's (`N`, or `Enter` in the Wager box), never greyed: with who picked it or the wager missing, below 0 or
     over the max, it keeps the keys in the Wager box and says what to do (“Type a wager (Ann can wager up to $2,000), or
     True Daily Double”; “Waiting on Ann's phone: type their wager here if it doesn't come”). It opens at its top, the
     keys in the Wager box: in one window on a laptop the heading, the players and the Wager row are in view while the
     panel keeps the board's height. With phone buzzers, once a player is picked every phone shows the category over
     its line (“Science · Daily Double”, never the tile's value: the wager is what's at stake), over the player's wager
     box on theirs, and the question too once it shows, as on an ordinary clue (none of it before the pick, nor once the
     player is judged). The box says when viewers see the wager: "Your wager (shown on stream with the question)" with
     the rule on (`WagerAsk.shows: 'question'`, kept by the room only on a Daily Double), else "(shown on stream if the
     host shows it)", which a room from before says too.
   - *Partner clue* (🤝, PARTNER-CLUES-SPEC.md §6): a PARTNER UP! splash with the picker, a wheel of the other players
     (`W`) or the host's choice (`1–9`) for their partner, then the question with who describes and who guesses, the
     📤 list of who gets each 🤫 card (copied to them with 📋), ⏱ Start the countdown, and ✔ Got it / ✘ Missed, which
     scores both in one step with the clue's points (the guesser picks next). Played by sides (Who plays), each player's
     chip puts them on a side instead (their menu and the stage's say the same move: "Cat → the other side", "Leave
     Cat out"), the wheel picks partners until there are enough (the picker against everyone has no wheel), a side is
     never Solo (with nobody on the other side the check offers each player for it), and ✔ Got it /
     ✘ Missed score everyone on both sides (PARTNER-CLUES-SPEC.md §25). Each for themselves, the box's foot asks **Who
     got it?** with a chip for each of the others (or their number, then Enter): they alone get the others' share and,
     guessing, the board, the rest of them a 0 marked ✘, the picker their part's share; ✘ Missed gives each their
     missed share (PARTNER-CLUES-SPEC.md §25.8). A clue whose guessers buzz in (or a race) opens the buzzers for the
     guessers with the countdown; whoever buzzes (or is picked by number) answers: Enter ✔ they got it, Shift+Enter ✘ a
     wrong guess, theirs alone, and the clue goes on until someone gets it or every guesser has guessed or passed
     (PARTNER-CLUES-SPEC.md §25.9). The 🤝 box holds each of its actions, once,
     beside the choices it's an alternative to: its first line says what's next ("Next: 🎡 Spin for a partner, or choose
     one"; the pair set, "Pair set: Show question ▶ (the blue button, or N) puts the question up"), **🎡 Spin for a
     partner** (`W`) comes first in the partner row, in front of the players to choose from by hand (**↻ Spin again** in
     its place after; a team's **🎡 Spin for the describer** likewise, in front of its people; while the team plays it
     the partner row has none, so one ↻ Spin again shows), PARTNER UP!'s cards fold into one quiet line ("🤫 2
     cards · 📋 you'll copy them": who each goes to, how they reach them and their files open on a click, this computer
     remembering it; it opens by itself, and stays open for the clue, when there's something to see first: a player a
     card goes to with no phone here, an older buzzer server, files that won't reach the phones), and its foot, in view
     as the rest scrolls, has ✔ Got it / ✘ Missed, quiet until the countdown runs, and while the cards are handed out, at its
     right end, a 📋 for each card copied by hand and **📤 Send and start** (or ⏱ Start the countdown, `Enter`); when that
     goes nothing moves into its place. The action due now (🎡 Spin for a partner or for the describer, 📤 Send and
     start or ⏱ Start the countdown) wears the ring. The blue button is the show's next step only: **Show question ▶** on
     PARTNER UP! (`N`, `Enter`; **Next ▶** while the partner wheel is up, greyed while it turns, which puts it away and
     shows the pair: a click on the landed wheel does the same), then 👁 Reveal answer and ▦ Done ▶ board, asking first
     with something left (the check above: who picked it, the partner, who describes or nobody to partner with on
     PARTNER UP!; the cards not handed out, the pair still playing or a steal open at the reveal, where `N` never takes
     “anyway”; not judged at ▦ Done). PARTNER UP!'s ↩ Put back (keep tile) shows `⇧Esc`. A click on a box's button
     leaves the keys where they were; the rest of a double-click that redrew the box is dropped, and 📤 Send and start
     (or ⏱ Start the countdown), in the box or in the check, waits a second after the question, as Enter does. Once the
     countdown runs a verdict is due: ✔ Got it / ✘ Missed are an equal pair (neither blue), the blue 👁 Reveal answer asks
     first, and the first line says "Did they get it? ✔ Got it or ✘ Missed" (the
     keys are on the buttons; "Time's up: did they get it?" once it runs out). ⏱ Start the countdown says what it counts down from
     ("⏱ Start the countdown (45 s)"). `T` or the status line's ⏱ Start while the cards are handed out: with no card waiting
     for a phone (copied by hand, or all sent) it goes live as ⏱ Start the countdown does, sending nothing, and the first
     Enter after it only says "Countdown running: Enter again for ✔ Got it"; with phone cards still to send it starts
     the countdown only, the 🤝 box's foot reads **📤 Send the cards (countdown running)** and the status line "Countdown running:
     Enter sends the 2 cards", and Enter sends them (a card goes to a phone only by Enter on that step or a 📤 press).
     While the cards are handed out with some to copy, the first line is short, so it reads whole on a laptop ("Next:
     📋 Copy, then ⏱️ Start", "Next: 📋 Copy, then 📤 Send", "Next: ⏱️ Start the countdown" once they're copied, "Countdown
     running: 📋 Copy, then 📤 Send"), its whole sentence in its tooltip; on a laptop who plays which part, beside it,
     is cut short instead (whole in its tooltip, the names on the chips; on a phone the row wraps as before).
     Under the box the Amount row folds behind **± Points…** (✔ Got it / ✘ Missed give the points): it opens by
     itself once a player is picked (`1–9`, then Enter awards them as on any clue) or points were given by hand on the
     clue, and stays open for it; a steal's row is the Amount row, open. Nobody buzzes. With **steal on a miss**
     (⚖ Game rules' `partnerSteal`, or the clue's own `PartnerRules.steal`), ✘ Missed lets everyone else answer it as
     any clue for the tile's value: the buzzers open for them with the two locked out, or the host picks who steals
     (`1–9`), then Enter / Shift+Enter. Each steal is its own undo step, and undoing the miss closes the steal. A click
     on the stage never shows its answer before the pair has had their go: while the cards are handed out, or until the
     countdown runs out or it's judged, it opens the check instead, as the blue button would (`R` shows it any time, and in
     the check `R` or a click on 👁 Reveal anyway); while a steal is open (until it's stolen or missed by everyone) it
     says how the steal goes on, as Enter does.
   - *✍ Everyone answers* (a standard tile with the box ticked, never a 📽️ Just slides one, with phone buzzers): nobody buzzes; every player types
     an answer on their phone (a team: anyone on it) until the answer is shown, or until the host judges theirs (then
     it's locked on their phone, which says how it went in green or red, "✔ Right! +$200" / "✘ Wrong −$200", over the
     answer they sent; undoing the mark takes that away and opens it again, and once they change it, redo doesn't bring
     that mark back; while the host's countdown runs, here and in the Final, the phones show it over the answer or wager
     box, `HostState.timer`: when it ends on the room's clock, the host's clock put right by the room's welcome and
     pongs, or the time left while paused; "⏱ 12 s left", amber from 5 s, then "Time's up: the host may still take a
     late answer", locking nothing); words typed and not sent go by themselves, marked unfinished (here, in the Final
     and as a partner clue's typed guess; `AnswerAsk.autoSend`, which a host from before leaves out, so its room takes
     none): as the countdown runs out (the box stays open: the phone says "⏱️ Sent when time ran out, unfinished: “…”.
     Finished? Tap Send answer to mark it done.", and Send answer sends them as the player's own, which only drops the
     mark), and as the answers lock, whether the countdown ran out or the host showed the answer first (the words as they
     are then, if not what went at 0: "⏱️ Sent as answers locked, unfinished: “…”", even after the countdown ran out, since
     they weren't in at 0; in place of "Yours: “…”" in the locked line; in the Final's, after the wager, "⏱️ Yours,
     unfinished: “…”" (or "Your team’s"), and a partner guess's, under its status, "⏱️ Sent, unfinished: “…”", short,
     so the words still show in its 3 lines). One pattern on every line, ⏱️ as the host's row has it; in the open box a
     teammate's phone is named ", from Ann’s phone" before "unfinished" (not in the locked line's 3 lines). The phone keeps the words until
     then (nothing typed reaches the room before); the room takes one sent as the lock reaches the phone up to 3 s after
     it saw the lock, never over an answer sent on purpose (a teammate's half-typed words don't replace the team's), nor
     for a seat already judged (a partner guess judged before the answer shows too). The host's row has ⏱ sent at
     time's up / ⏱ sent at lock beside the words (amber, its tooltip saying it may be unfinished); in one window, where
     the words wait, 📨 ⏱ and the tooltip without them. A phone that typed nothing still says "None sent". Only the host sees the answers (in one window, not until the answer is up: till then each player's row says whether
     theirs is in (📨), in the room the words then take, long ones scrolling in it, so the stage keeps its size); the stream shows ✍ and who has answered
     while answers are open; the host marks each ✔ / ✘ for the tile's value. Once the answer is up, and only at the
     host's press, **📺 Show their answers** puts them on the stage too (decision 20; never before the reveal): grouped, the
     same words however typed counted once ("Persian ×2", as the first wrote it), most written first, 8 boxes at most
     (the last "+N more"), each ✔ / ✘ once everyone who wrote it is judged so, in a strip along the foot (the answer
     slide drawn smaller over it, in place of the choices'); **📺 With names** adds the players' (teams') names, never
     who on a team typed it. With multiple choices the strip of choices stays instead, each with how many picked it
     ("Stockholm ×2", 0 too; with names, who, under it), the right one still lit; answers that name no choice aren't
     shown. Each press is one step (pressed again: off the stage); a clue opening or closing, or R
     hiding the answer, takes it down (Session.answerWall; src/lib/answerwall.ts; viewers get only the grouped words,
     live.wall). A ✍ question pop-up's box has the same two buttons: its wall is keyed by the Question's tag
     (`ask:<firing>`, so a second landing never shows the first's), drawn along the foot of the pop-up's own layer, its
     marks counted since it came up; 🙈 Hide answer or putting the pop-up away takes it down (answerwall.ts
     `wallQuestion`: the Question on air it names, with its answer up, else none). Never the Final's nor the
     tiebreaker's. The buttons keep their room, unseen, until the answer is up, so the stage on stream doesn't move. With **multiple choice** (2–6 choices
     under ✍ in the editor, one marked right: its **Mark right** reads ✔ Right once pressed; **＋ Multiple choice** starts A to D, A being the answer, marked right, when the answer is one line of up to 80 characters), players tap one instead, and ✔ Judge all marks everyone by the right
     choice in one step (`Enter` too, with nobody selected; its button shows ⏎ then). The stream shows the choices under the question (the slide drawn smaller over them, the right
     one lit with the answer). Without phone buzzers it plays as a normal clue, the choices still on stream.
   - *Any tile with 🤫 cards* (PARTNER-CLUES-SPEC.md §12.2): its panel lists them for whoever picked it (a Daily
     Double's player; a right answer moving the picker on doesn't change it) with 📤 Send (or 📋 to copy them, or 🪟 to show one in the card window); they go when the tile closes, and
     the stream says "Ann has a private question" on a standard tile.
   - *Wheel clue*: the wheel appears and the host spins, then the outcome is revealed. The question slide is optional,
     so a tile can be purely "spin the punishment wheel" with no question at all.
   - *Dice clue*: the dice roll animation, then the outcome. The question slide is optional too.
   - For wheel/dice tiles with no question, the scoring panel stays available but is collapsed by default.
   - *📽️ Just slides* (`Clue.noAnswer`, `answerless()` in session.ts, as a wheel or dice tile with nothing to ask): its
     question slides are all it shows (a board of covered pictures the host uncovers as the players or teams pick them,
     say). There's no 👁 Reveal answer anywhere (the flow row, the stage's menu, the check): after its last slide the
     blue button is ▦ Done ▶ board, and `R` (as a click on its last slide) only says "Nothing to reveal: this tile is just
     its slides (▦ Done ▶ board when it's over)". The status line says **📽️ Just slides** (a Standard tile; "No answer step"
     on another type's), never "Answer hidden"; in one window, while its slide still has something covered, it adds
     "· what's hidden: 🖨 answer key", the words a link to the sheet. With the audience window open the host's info box has
     "Slide 2 of 5 (on screen)" and no Answer, and the host's own board marks a Just slides tile 📽️. The answer slide it
     keeps, unused, is drawn, offered, copied and compared nowhere. Scoring works as on any clue.
     **Its phone buzzers stay off until U**, whatever Open the buzzers says (`buzzOpensShut`, `buzzWaitsForU` in buzz.ts:
     every such tile that buzzes at all, so not a Daily Double, a partner clue or a wheel or dice tile with nothing
     to ask). Until then a player picked (1–9, a click) is only picked, for ✔ / ✘ / ＋ / −: nobody is answering on the stage
     or the phones, which say "Get ready… / Don't buzz yet" with no Pass; `0` lets go of the pick and opens nothing, there's
     no ↺ Reset, and the buzzers' row says "Buzzers off on this tile until you open them (U) · 1–6 only picks a player, 0
     lets go". `U` (or 🔔 Open the buzzers, there with a player picked too) lets the pick go and opens them: an ordinary
     buzz-in tile from then on, till it's opened again, and viewers see "🔔 Buzz now!" as in a game set to "When I press U". Its row then says ▦ Done ▶ board where an ordinary tile's says
     reveal the answer.
     **▦ Done's check asks about a picked player only with points to give**: "Ann is picked and has no points for this tile
     yet." when the amount its buttons would give (the Amount box, else the tile's value) isn't 0, never at 0.
     A tile from before with ✍ Everyone answers ticked too plays like any other: no typed answers, the same buzzers.
3. Optional timer starts automatically or manually: ⚖ Rules › Countdown's **Start the countdown when a question shows**
   starts it as a clue opens, the tiebreaker opens or a question pop-up shows (`autoTimer`; actions.ts for the pop-up,
   leaving a clue's countdown already running alone), at the question's own seconds, else `defaultTimerSeconds` (0:
   none). A muted line under the tick says the two that start their own: "The Final always starts its own countdown; a
   partner clue starts it on 📤 Send and start." At 0: flash/shake + "TIME'S UP" banner, plus the optional user
   audio `timesUpAudio`. Nothing else happens automatically: no auto-reveal and no auto-scoring (phones send words
   typed in a ✍ box and not sent, marked unfinished, which then count as in: see ✍ Everyone answers). A right answer or the
   answer going up stops it; a wrong one doesn't (someone else may answer), except from a Daily Double's player.
4. **Scoring panel** (always available while a clue is open):
   - One toggle per player (colored chip). **Select zero, one, or many.**
   - Amount field, prefilled with the clue value (or the DD wager). Editable to any number.
   - Buttons: **✔ Right / ＋ Give**, **✘ Wrong / − Take** (see below), and quick ✔ / ✘ per player on their chip.
   - Awarding does not auto-close the clue, so multiple awards/deductions per clue are possible.
   - A player's quick ✔ / ✘ (on their chip, each at least 36×32 px and 6 px apart: the show's most-clicked pair, where a
     slip costs points) marks them on the clue (on their chip: "✘ −$200"); the same one again is off. The other one
     on the same player switches the verdict (session.ts `switchVerdict`): every score change of their mark on the clue
     is taken back and the new verdict gives or takes the clue's value (a Daily Double's wager, a partner clue's share)
     on the score without it, so ✘ −$200 then ✔ ends at +$200. One undo step (Ctrl+Z puts the old mark back), one pop
     with the change to the score ("Ann +$400"), and the undo says "+$400 (Ann, ✘ → ✔)". The green and red buttons
     say their job: on one player at the clue's value (a Daily Double's wager; with nobody picked on its question, its
     player) they're these verdicts, **✔ Right Ann +$400** / **✘ Wrong Ann −$400** (flow.ts `awardJob`, `pressIds`);
     with another amount, several players or no clue open they add on top, **＋ Give** / **− Take** ("＋ Give (3)
     +$200"). Each holds both its words in one cell, the other unseen, so its width never changes when the job flips.
     Enter / Shift+Enter, in the Amount box too, do what they show. Marks count since the tile opened (the session's `clueAt`, kept over a
     reload: a tile put back and opened again starts afresh).
   - **Misses cost nothing** (⚖ Game rules' `missesFree`, or a round's own `RoundRules.missesFree`, which beats it;
     rules.ts): a miss judged (✘, Shift+Enter, the red button while a question is up, a Daily Double's miss, ✔ Judge all's
     and ✘ The rest are wrong's misses, a partner clue's ✘ Missed, a wrong Final) takes nothing. It is logged as a $0
     score event with what was at stake (`ScoreEvent.stake`), the player still marked wrong (and locked out of the
     buzzers), its pop "✘ Ann $0"; the undo and 📜 Log say "✘ cost nothing (Ann, was −$200)", and the Log row's Change to ✔ gives
     the stake (the rule read from the round the change was given in). The ✘ buttons, the red one ("✘ Wrong Ann $0") and the check's quick
     buttons say $0 ("✘ Wrong Ann $0 ▶ board"), its tooltip naming ✎ Set the score… as the way to take points.
     − Take with no question up, ✎ Set, the shop, spending, and wheel, dice and button score effects still lower
     scores; the checklist warns (in counts only) about slices, faces and buttons that can. A partner clue's miss scores
     as its Points choice "No penalty" does (partner.ts `noLoss`). A wrong Final shows "✘ WRONG · $0" on the stage (on
     one line: the card keeps its size), by the judgment itself; phones get delta 0 ("✘ Wrong").
   - In the 📜 Log the mark a switch took back reads
     "not counted"; its ↩ Count again (or a part's ↩ Count again under ▸ n players) takes the switch back, as an Undo of it would, so it never
     counts twice, and an Undo of the switch leaves that mark off when the host turned the rest of its step off (by
     the step's ✕ Don't count, or each of the other players' lines one by one: the Log doesn't tell those apart). Another
     player's verdict (a second buzzer, a steal) is never a switch. The Final's ✔ / ✘ re-judge the same way already.
5. **Reveal answer**: shows the answer slide in the audience view (by the blue button, `N` or a click: with the buzzers
   never opened, ✍ answers still coming in or a 🤫 card not sent, it asks first; `R` shows it at once).
6. **Back to board**: marks the tile used, as one step: `Ctrl+Z` opens the clue again just as it was (its marks, a Daily
   Double's wager, the partner clue, who was answering and who already missed it), so judging it again switches a
   verdict, never stacks points. The status line's quick **↶ Reopen <tile>** does the same for the tile closed last while
   no other tile has opened since and it wasn't put back on the board or marked as played since, as a step `Ctrl+Z`
   takes back. Otherwise (**↩ Put back on the board**: from the status line's ↩ Put back on the board… ▾,
   a used tile's right-click menu or the 📜 Log) the tile goes back on the board to be played afresh: the panel's strip says who keeps points from it ("Jordan keeps +$200", no toast
   besides) and offers ↶ Take them back (📜 Log: ↩ Count again gives them back). ✓ Mark as played (skip it), from a tile's right-click menu,
   is a step too, and the status line's quick ↶ Reopen names the tile changed last, played or skipped. By the blue
   button, `N` or a click, with points not given it asks first (✔ Right … ▶ board, or ▦ Done anyway); `Esc` goes at once,
   once points or a prize were given, or the answer shown (a toast says Ctrl+Z or ↶ Reopen opens it again). Before that,
   `Esc` is ↩ Put back (keep tile): a reflex Esc never uses a tile up.
7. When all tiles in a round are used (or the host clicks "Next round"), move to the next round, then Final.

### 6.4 Final Jeopardy (optional)
1. Category slide and wager entry together: on one screen the host ticks who plays (players with ≤ 0 can be excluded or
   allowed: the Final's own ⚖ This round's rules › Players at 0 or less, `nonPositive`, 'play' or 'sit'; left out, as in
   a new Final, ⚖ Game rules decide: they play unless its **Classic Final: players at 0 or less sit it out**,
   `finalClassic`, is on (session.ts `finalLetsNonPositive`, read as the Final starts and for newcomers). Their wager row
   says which rule decided: "sits out: classic rules" (`data-classic-out`) or "sits out: this Final's rules"
   (`data-round-out`), the host still free to tick them in) and enters each player's wager in the host view only. Wagers are whole numbers,
   0 or more, up to their score, or the game's wager floor ($2,000 unless ⚖ Game rules says otherwise) if they have
   less. The limit holds by default; Ignore the limit, unticked as each Final starts, takes any wager. A wager stays editable until it's
   revealed, and remembers whether the host or the player's phone entered it. With phone buzzers, each player in it (a
   team: anyone on it) can send their wager from their phone until the question is shown; the amount goes to the host
   only (never to the audience window or other phones), and the host can still change it. Over its box a phone says
   where its seat stands by score ("2nd of 3 · $400 behind" the leader, "1st of 3 · $200 ahead" of the next). With its
   seat's wager in, a phone in the Final names whom the question still waits on ("Waiting on Cat…", names only: one the
   host typed counts as in), and the last one missing gets "Everyone's waiting on your wager". A Daily Double's player can
   do the same before its question shows. The box's first line says whose wager it waits on, by name only ("Waiting on
   Bob's phone & Cat"), or "✓ All 3 wagers in: Show question ▶ (N)"; in one window the status line's ⚠ chip says
   viewers see the wager boxes, so a wager the host types there shows as dots and its box is empty again once it's
   left ("hidden", as a phone's is); 👁 at the end of the box's first line, held, shows the wagers the host typed
   (viewers see them while it's held). A wager typed in the reveals shows as dots too.
2. Question slide + timer (default 30 s) + optional music file. With phone buzzers (and ✍ Players type their answers on
   their phones, on unless the host unticks it in the round's editor), each player in it types their answer on their
   phone (a team: anyone on it) from the question until the answer shows; only the host sees them (in one window, not
   until each is revealed), and the stream shows ✍ and who has answered, never what. Words typed and not sent go by
   themselves as the countdown runs out and as the answer shows, marked unfinished, as a ✍ clue's do (the reveal rows put
   ⏱ before the answer, or before ✍ hidden in one window, never the words before they're revealed). The host's ✍ box and the check at
   👁 Reveal answer count them one way (phoneAnswers, as a ✍ clue's do): those with a phone here, the rest answering out
   loud, “1 of 2 phones answered · Player 3 answers out loud” (teams: “teams”). With its seat's answer in, a phone
   names whom the answers still wait on, as for the wagers (“Waiting on Bob & Cat…”, names only, by what the host has
   had: PhoneAnswer.waiting; only those with a phone, not one answering out loud), a ✍ clue's too; not with multiple
   choice. With multiple choice (under the switch in its editor, as a ✍ clue's) they tap one instead, the choices show on stream under the question (the right
   one lit with the answer), and each reveal says whether a pick is the one marked ✔ Right. Unticked, the choices are
   kept but unused: the editor shows them dimmed and out of reach, with a line saying to tick ✍ to use them.
3. Answer reveal. With phone buzzers, from here on (through the reveals) every phone shows the answer's words under
   the question (`HostState.shownAnswer`, "Answer: …"), as on a clue once its answer is revealed; never before.
4. **Per-player reveal**, one at a time in an order the host chooses: a typed answer first (show it, then mark ✔ / ✘,
   and the wager goes up with the mark; judging first puts it up too), otherwise show the wager, then mark ✔ / ✘; the
   score animates. The blue button (`N`) does Show their wager ▶ and Next player ▶, or with a typed answer Show their answer ▶
   and then Next player ▶ (no Show their wager ▶: the verdict puts the wager up with it) (🏆 Results ▶ after the last one, or Next: <round> ▶); the spotlit row's own Show answer or Show wager is left empty meanwhile (the other rows keep theirs, to
   show a player out of turn). The verdicts are only in the rows, **✔ Right** (`Enter` or `C`) then **✘ Wrong** (`Shift+Enter` or `X`); within a
   second of the spotlit player's answer or wager going up (a row's Show wager too), or the spotlight moving (the reveals
   starting, `N`, `Shift+N`, a number key, a click on a name or a plate), `Enter` only says "It just went up:
   press Enter again to judge Ann", never the wager or the answer, and a second `Enter` with the same verdict only says
   they're judged. Neither
   blue; with multiple choice and one marked ✔ Right, the verdict their pick points to is ringed there (in one window
   once their answer is on screen). With the spotlit player not judged yet, Next player ▶ (or 🏆 Results ▶) asks for
   the verdict first, in the check: ✔ Right / ✘ Wrong there judge them and close it (`N`, `C`, `N`, as before).
   The rows are in straight columns, each in the same place on every row whatever that row holds (a long name or typed
   answer cut short with …, whole in its tooltip): the player (⋮⋮ ▲▼ number name), their typed answer, Show answer,
   the score and wager (📱 for a phone's; in one window the amount stays hidden until Show wager or a verdict, whoever
   typed it, and typing one replaces it), Show wager, then ✔ Right and ✘ Wrong at the right end; on a window under
   900 px wide they wrap, ✔ Right and ✘ Wrong together at the row's right end, at one place in every row (on a touch
   screen the how-to above them names no keys). Finishing early is a quiet **Finish now…** at the left of the box's foot, beside "2 still to
   judge", away from the verdicts, asking first in the strip; it isn't there while the blue button is 🏆 Results ▶
   itself. In one window, where the rows don't all fit with it out, the tools row folds away during the reveals (⋯ Tools
   in the status line brings it back; it stays while something in it is on, a deal or cards
   out), so the rows get its room: three or four in sight at 1280×720. Where they fit (1920×1080) it stays. With everyone judged, `N` twice finishes. `1`–`9` spotlight a player by their number (in the players'
   order), shown on each row.
5. **Tie check**: if two or more players are tied for first, the results screen's tie box offers every way to settle it
   (it has no blue button; `N` says to settle the tie there):
   - **Tiebreaker clue** (the pre-written `Game.tiebreaker`, if authored; greyed with why otherwise). Its box asks
     "Who won? 🏆 Ann 🏆 Bob", the tied players only: one click settles the tie with no points (as the winner, a number
     then `Enter`, and ＋ Give with 0 do; another 🏆 changes it), and the Amount row folds behind ± Points…
     for points as on any clue. A wrong answer is ✘ Wrong (their number then `Shift+Enter`, their chip's ✘, their
     menu): a 0 mark on their chip, tagged `tb:<tbAt>` in the score log (this play's; an older save's `tb`), which 📜 Log
     can change to ✔ but never puts back on the board; its ↩ Back to results asks with the same 🏆 while nobody has won it.
     With phone buzzers the tied players buzz in (`buzzing` covers the tiebreaker; its buzzers are `remote.buzz.clue =
     'tb'` for a reload): they open by the game's "Buzzers open" setting, everyone not tied locked out from the start
     (`tiebreakOut`) and, with a room that takes results, sent as `notIn` ("You’re not in this one"); `U` arms the tied
     only, and again once both have missed; `0` resets theirs; `O` rolls among a buzz tie; ✘ Wrong locks the one
     answering out and the next in the buzz order answers; crowning a winner closes the buzzers (one step with the 🏆).
     Phones get its question (`clue.caption` "Tiebreaker"), the tied seats "Tiebreaker!" / "Buzz when it lights up", the
     others "Ann & Bob are tied for first"; each ✘ and the winner are `'tiebreak'` results (the winner's phone: "🏆 You
     won the tiebreaker!"). Its 🤫 cards (`Tiebreaker.cards`, Goes to the tied players or nobody) sit under Who won?
     (`TileCards` with `tied`): the chips are the tied players only, a send is a copy of the card (`content.slide`,
     `card`: its id) with `until: 'tb'` and `tb: tbTag(session)`, out while that play of it is on and dropped at
     ↩ Back to results. A question pop-up's do the same in its box (`until: 'ask'`, `ask`: the firing's id; Goes to
     whoever set it off, `AskedQuestion.setOff`, everyone or nobody), dropped as it's put away; an older app's
     `repairSentCards` drops both kinds. With the tiebreaker's ✍ Everyone answers (`Tiebreaker.everyone`, and `choices` for
     multiple choice) and a room that takes answers, the tied players type it on their phones instead of buzzing
     (`tiebreakerAnswerAsk`, round id `answerRoundId(session, tbTag(session))`, the tied seats "Type your answer"):
     their answers sit under Who won? (`AnswersHost` in one-winner mode), the notes wait while they type
     (`tiebreakerNotes`), ✘ marks a wrong one, ✔ is the 🏆, and ✔ Judge all marks the wrong ones ✘ and crowns the one
     right player (several right: it says so and leaves the 🏆 to you). With multiple choices its strip of choices is on
     the stage, phones or not, as a clue's, its ✍ pill names the tied players ("✍ Ann and Bob answer") with only their
     dots, and it never gets a 📺 wall (one winner, no points), or
   - **Tiebreaker roll-off** between only the tied players (§6.6, `O`), or
   - **Declare co-winners**.
   The same tie check runs at the end of the game when Final Jeopardy is off.
6. Winner screen: final standings with player colors. Confetti. The host panel has no blue button there: under the tie
   box, after the show, all on the left whether or not there was a tie, ◀ Back to final reveals (or the last round),
   📋 Copy standings, ▶ Next game…, then 🔁 Rematch last and set apart (it asks first); the status line says the tie to
   settle, or who won and that the show is over ("🏆 Bob wins · the show is over: 📋 Copy standings for chat, or 🚪
   Exit"). 🚪 Exit there keeps the results as ▶ Next game… does: it asks "Leave the results? They stay in the editor
   (🏁 Finished game › View results)" (Leave / Stay, not in red), and the editor's line offers View results; only that
   line's Discard throws them away. A player-only file has no editor: it asks "Leave the results? They stay here (View
   results) until you press New game", and its start screen offers View results / New game.

#### An Everyone wagers tile

A board tile of the Type 💰 Everyone wagers (`Clue.wager`) is played by the Final's own steps and goes back to its board.
While it's up `session.phase` is `'final'`, `session.final.roundId` is the tile's id, `currentRound` stays the board and
`currentClue` stays null; `currentFinal` gives a view of the tile shaped as a Final round (`wagerView`, never saved), and
`wagerTile` tells a tile from a Final.

1. **Making one.** The Type box or Make it a… (§5.2). Start game and 🔀 Randomize never land on one.
2. **Who plays.** Everyone, whatever their score; the host can untick anyone at the wagers. Classic Final and a Final's
   own Players at 0 or less don't reach it: at 0 or less a player wagers up to the game's wager floor, as on a Daily
   Double (with the floor at 0, an automatic 0). A removed player leaves its reveals and comes back to them if put back, a
   late one is ticked in while the wagers are open, and with teams it's one wager and one answer a team.
3. **The limits** are the Final's: 0 up to the score or the wager floor, or any with Ignore the limit.
4. **The clock** is the tile's own ⏱️ Countdown, else the game's default (none in a new game). It starts as the question
   shows. With none, no clock starts, and the host's ⏱️ Start (T) works as on any tile.
5. **Answers.** With its ✍ tick (`Clue.everyone`, off at first) players type them, or pick one of its choices, on their
   phones while the question is up; else they answer out loud or on paper.
6. **The check** before the question is the Final's: it names who has no wager yet, and a wager over the limit blocks it.
7. **The reveals** are the Final's: the lowest score first, the answer, right or wrong, then the wager. A judgment can be
   changed. There is no answers wall and no ✔ Judge all.
8. **Its value** is only what its face shows, as a Daily Double's; the wager is what's won or lost.
9. **A miss** costs the wager unless the board's Misses rule makes misses free.
10. **Its 🎁 reward** (its own, else its category's, else its row's) goes to every player judged right, on a wager of 0
    too, in the judgment's own step: judged wrong after, they lose it. A one-of-a-kind token goes to the first judged
    right who can take it ("Ann has Mario: not given" for the rest; after Ann is judged wrong, ✔ Right again on another
    gives it to them). A wrong answer gives and takes none. A Final round never gives one.
11. **The pick after it** goes as after a tile nobody got right: in seat order and alternating, the seat after whoever
    picked it; else the picker stays (§6.2). Closed a second time (after an Undo, or ↶ Reopen), it goes to the same seat.
12. **Undo** is the Final's: each step on from the wagers, who plays, the order, the wagers and each judgment. The close
    is one step, and undoing it opens the tile again where it was closed.
13. **Leaving it.** At the wagers **↩ Back to the board** (the box's foot and the stage's menu) leaves it unplayed, its
    wagers and who plays kept for the next time it's picked; whoever picks it then picked it. At the question and the
    answer Ctrl+Z goes back to the wagers. With nobody ticked the blue button is ▦ Done ▶ board, which closes it as
    played, as the last reveal and Finish now… do. ↶ Reopen, or picking it after ↩ Put back on the board, opens it at the
    step it was closed at. Resume with my edits, when they took the tile away, goes to the round now in that place.
14. **The board after it**: the tile is used, and the round is complete with its last one. 🏅 Rank and the board's big
    number are off while it's up, as in a Final.
15. **Never both**: a tile has one Type, so it's never also a Daily Double, a partner clue, a wheel, a dice or a
    📽️ Just slides tile. 🚫 No Pass is always on.
16. **Its 🤫 cards** go to everyone playing or nobody, until it closes.
17. **Sounds.** Picking it plays the tile's open sound. A clock that starts with the question has the think music with it, to
    the answer; with no clock, or one started by hand, there is none.

The panel, the phones, the 📜 Log and the toasts call it "Everyone wagers · Memes $400" or "Memes $400", never a Final,
and its last steps say back to the board, never the round after it.

### 6.5 Scores & players
- Edit any player's score directly at any time (click the score, then type).
- Add, remove, rename, and recolor players mid-game. Each is an undo step: undoing a removal mid-clue gives the player
  back their part in it (a Daily Double's player, a partner clue's picker or partner, with the countdown the removal
  stopped and the time it had left; a redo stops it again).
- **Score log**: chronological list of every change (player, delta, reason/clue, time). Each entry can be **undone** or redone.
  Global **Undo (Ctrl+Z)** reverts the last score change.
- **📜 Log**: one list (`ScoreLog.svelte`, `data-log`, each row `data-log-row`): score changes, steps (moves, tokens,
  tiles, the picker, Players and Final changes, and a mid-show change in ⚖ Rules, 📺 On stream or a buzzer setting, one
  step each in plain words: "⚖ Allow negative scores: off", "📺 Be right back card text “Snack break”", "📱 New players
  from their phone: on" (`settingwords.ts`); its Undo and Redo reach the editor's copy of the game too, as the change
  did; Buzzer mode itself is only switched before the game, and 📺 On stream's Reduce motion on stream is this
  computer's setting, never a step: the next Ctrl+Z says so first rather than pass it by) and rolls (a landed one says who it was for: " · For: Ann & Bob"),
  newest first, with the undone steps (↷) on top above "● Now", in the order ↷ Redo (Ctrl+Y) brings them
  back: the next one at the bottom, each with how many Redos it is away (Ctrl+Y always brings back what the last Ctrl+Z
  took, even a step restored and undone again). Its header is "📜 Log", an **Only scores** tick, then ✕; opened, the
  keys go to the first row's first button (✕ when it's empty), never the tick. **Only scores** keeps the score rows
  and the steps with points inside (a purchase, a sale: `timeline.ts` `scoreRows`), each followed by its points
  (`describeStep`); "● Now" and the round headings stay, and each row's step count is the whole list's. Ticked with no
  score: "No score changes yet.". The tick is for the show (Play's `logScoresOnly`), not saved; right-clicking ↶ Undo or
  ↷ Redo on the bar (or a box's "Last:") opens the whole list, unticked (`onlog({ all: true })`). **↶ Undo to here** on
  a row undoes every step after it; **↷ Redo to here** on an undone row redoes up to it (asking first for more than one
  step), the same words as the editor's 🕘 History (§5.9). Each row's **⋯** opens its menu, as its right-click does,
  headed by its words, in one order: ↶ Undo to here or ↷ Redo to here; for a score, **Give to <player>** (one line per
  other player), **Change to ✔ / ✘**, **↩ Put back on the board**, then **✕ Don't count** for just that score (the
  steps after it stay; it isn't an Undo step, so Ctrl+Z never touches it, and only **↩ Count again** brings it back;
  the row reads struck through with a muted "not counted") or,
  on an undone score, **↷ Redo just this**: only it counts again, the steps undone before it stay undone and Ctrl+Y goes
  on with them; a Ctrl+Z then takes it back and the next Ctrl+Y brings back that same score. It's greyed, saying which
  step it depends on, when a step Redo brings back before it must come first (one that brought its player back, a mark
  on the same clue, the same player's Final verdict, or for an award that made its player the picker or a Final
  verdict, a step that set the picker or the Final; for a picker award, another one), and for the next Redo. A step
  with points inside has only ↶ Undo to here ("Points inside a step: ↶ Undo to here takes them back with its tokens and
  stock"); other steps (moves, tokens, tiles…) have no "just this". A score for several players opens with **▸ n
  players** (`aria-expanded`): each player's part (dot, name, amount, 🏅 place) has its own ✕ Don't count / ↩ Count
  again (`toggleEvent`), none while the row waits for ↷ Redo. A counted score of one player on anything but a Final (a
  Final's rows re-judge it) or a 🏅 ranking has **Give to <player>** for points given
  to the wrong player: the same points, reason, clue and verdict move to them, as one step (Ctrl+Z gives them back), the
  picker left as it is ("+$200 (Sam → Alex)"); and on a clue **Change to ✔ / ✘**,
  as ✔ / ✘ on the open clue switch a verdict.
- The stage's own items (§6.2) are steps too, each named without what's in it: Put a picture on the stage, Put a
  text box on the stage, Paste a picture, Move / Resize / Turn a picture (one drag, or one hold of an arrow key),
  Change a text box, Resize a text box's words, Duplicate, Bring to the front, Send to the back, Lock, Unlock, Show on
  every screen, Keep on one screen, Cover, Take a picture's cover off, Take off the stage; Show an item, Show 3
  items, Hide an item again; Edit the stage's items (all of ⚙ Advanced edit…), Edit a picture on the stage. One with a
  cover is "a covered picture", "a covered text box" in all of them. A picture placed in the editor (§6.2) has its
  own: Unlock a picture to move it, Lock a picture where it is, Move / Resize / Turn a picture, Bring a picture to the
  front, Send a picture to the back, Cover a picture, Take a picture's cover off, Take a picture off the slide (the
  board). Their undo puts back `Session.stageItems` and `Session.looseEls`, and the slides kept
  under `Session.liveSlides` (toolset.ts `PARTS`). What was shown is kept by slice (`Session.reveals`: the slide and
  stage items, each world's objects, each board round's spaces, each world's screens on the viewers' map): a step that
  shows or hides one thing keeps only its own slice, so its Undo puts back only that, and a move's Undo (the world's
  part, and its world's screens slice: the screens it put on the viewers' map) never hides again an object that was
  shown.
- Session state (scores, used tiles, round, log) is autosaved to IndexedDB after every change for **crash recovery**.
  The countdown goes with it (`SavedPlay.timer`, written again as the page goes away while it runs): resuming brings it
  back with the time it had left then, paused when the game comes back covered (⬛ Be right back, or the cover card a reload in
  one window opens on) or more than 30 s later, so the host starts it again with T (live.ts `timerBack`).

### 6.6 Global tools (available anytime from the toolbar)
- **Dice roller**: quick d4–d100, a custom "NdS", or any saved preset. The result animates on the audience view.
  The dice are big enough to watch on a stream: 400 stage px for one or two, 340 for three, 240 up to six, then 170
  (smaller still where that many rows wouldn't fit). A die says what it is ("d6", under its number) only when the roll
  mixes kinds of dice.
  It is usable anytime, for anything (who goes first, how many seconds, punishment severity...).
- **Roll-off (🏁 Roll-off: who picks on a board, who goes first elsewhere)**: one click rolls one die per player, each die in that player's color, all
  animating together on the full-screen overlay, under a title saying what it decides (“Who picks first?” and “Ann picks
  first!” on a board, “Who goes first?” / “… goes first!” elsewhere: `stagewords.ts` `rollOffWords`). The result is a ranked list. If players tie for the top spot, only
  the tied players re-roll automatically until there is a single winner. The die size comes from
  `settings.rollOffDie` (d20 default) and can be changed in the dialog. The host can include or exclude players
  before rolling (e.g. only the tied players at Final, or a tiebreaker between two). The roll-off is written to the roll log.
  - **Result**: the winner is **who's up** (§6.1): the current picker on a board, whose turn it is in a board game. A
    buzzer tie's roll (🏁 Roll-off: who answers) sets who answers in roll order; a tie for first at the end (🏁 Roll-off
    for the win) settles who wins.
- **🏅 Rank** (`Shift+Q`, or 🏅 Rank on the tools row, shown as 🏅 alone with a mouse up to 1520px wide, on every screen; not in a Final, at the end, on a Daily Double's splash or before
  a round starts): the Rank
  row takes the Amount row's place (or the folded ± Points…'s), one line at its height, so the stage keeps its
  size. Its heading is what viewers can read: a ranked cover's label, else the open clue's name, else the round's. The
  number keys place players best first (again: out), `=` ties the last one with the one before (a shared place, the
  next one skipped: 1, 1, 3), `Backspace` takes the last off, `Enter` gives, `Esc` closes: these keys are the row's
  while it's open, before a picked stage item's or a tile's (`Shift+Enter` deducts nothing there); its own buttons
  reached with `Tab` press as ever. Players past 9 are placed by a click (the chips scroll sideways). Anyone left unplaced sat
  out: no place, no event. Points come from the round's `placement` (⚖ This round's rules), else the game's (⚖ Game
  rules › 🏅 Placement points, "5, 3, 2, 1, 0", in its gist once set), else N down to 1 (N: those placed); places past the table get 0 (logged all the same). `applyRank` (session.ts) logs them as ONE step with
  `rank: {key, place}` and no `clueId` (no verdict on the clue: ✔ / ✘, ↩ Put back and the clue's marks ignore it), the
  reason "🏅 heading", and the 📜 Log tells it as one line ("🏅 Scenario 3: Cat 1st +4, Ann 2nd +3"). Ranking the same
  `key` (rank.ts rankKey: a cover, a clue, or the round) again replaces the ranking before: it's taken back, the new
  one's first event lists it in `switched`, and an Undo brings it back. A ranking always counts whole, and only one per
  key: 📜 Log's ↩ Count again of one of its events brings back all of it and takes back any other; Give to… and Change to
  ✔ / ✘ leave its events alone. Each ranked plate gets a pop with its medal ("🥇 Cy +4"; a place worth nothing: "Di 4th").
  A cover marked 🏅 Ranked when uncovered (`Cover.ranked`, the editor's tick under 🙈 Hidden in play, one history step)
  opens the Rank row on it when it's uncovered on its own (a click, its 🙈 Hidden here button, its menu, `Q`; never ✨
  Show all, an Undo or a Redo), keyed `clue#cover` on a clue's slide, `ask:<firing>#cover` on a question pop-up's (rankops.ts rankKeyNow: each firing covers its picture again and ranks it afresh, so a second landing doesn't take back the first's placements), else `cover#id` (an item put on the stage always, so one still there after
  its clue closes is the same ranking), and headed with its card's
  label ("Card 2" for a numbered one); covered again, its row closes. The check before going on (`slide`, `nextround`,
  `done`, and a board game's Next turn ▶, `turn`) asks about each shown ranked cover on stage with no ranking counted:
  "Scenario 4 shown, no placements given" (goon.ts `rankPending`), with 🏅 Rank Scenario 4. Leaving a round from ◀ ▶
  (RoundNav's question) says the same of each, and an RPG round's status line notes them while they're pending
  (`data-rank-pending`, by their headings only: safe in one window). No 🏅 on RPG screens or board spaces.
- **Current picker marker**: the plates highlight who's up (§6.1): the player who picks the next clue, in a board
  game whose turn it is (a glowing outline or arrow in their color). The host can move it anytime by clicking a player's name plate, or with `P` then the player's number. Optional
  setting: after an award, move the marker automatically to the player who was awarded (TV-style control of the board).
  The marker is display-only and never blocks the host from picking any tile.
- **Wheel**: any saved preset, or a quick ad-hoc wheel from a text list. Weighted random.
  Uses `crypto.getRandomValues`, and the spin animation lands on the pre-selected result.
- **Placement**: the wheel and dice always appear as a **full-screen overlay** on the audience view while spinning
  or rolling, then show the result. Dismissing the overlay returns to whatever was underneath (board or clue); not
  while it's still spinning or rolling (it lands first, as `W` and `D` wait). A wheel or dice tile with no question
  closed before it spun or rolled stays on the board. A wheel or dice tile's own tool goes with the tile (▦ Done ▶
  board, ↩ Put back (keep tile) or `Shift+Esc`) and is still its tile's after a reload. The points it gives (its score
  effect, a slice's points) are its tile's (`toolTile` on their score events, not `clueId`: no award on the clue), so
  ↩ Put back waits for an Undo of them, as after an award, even once the tool is closed. A wheel or dice tile with a
  question offers 👁 Reveal answer only once its tool is closed and the question up: before that, `R` asks in the check about the
  tool only (`goon.ts` `toolGateItems`, never silenced): spin or roll first (🎡 Spin! `W` / 🎲 Roll! `D`), still turning
  (no fix), or once it has landed close it (Show question ▶, once its score cards are given or skipped; `Esc`), and `R`
  again there is 👁 Reveal anyway (a wheel that won't spin, one only for show); with the controls hidden in one window
  it holds. With the scores (`S`) over the tool it asks the same, and each fix puts the scores away first. With the controls hidden, `N` there does what a click on the tool does: spin or roll
  it, then close it (through the check, as a click does).
- **The tool's box** in the host panel keeps its places in every state: on its first row the tool's name, its spin or
  roll in one slot (**🎡 Spin!** `W`, then **↻ Spin again** in its place, greyed while it turns; **🎲 Roll!** `D`, then
  **↻ Roll again**; ringed while it's what's left first, a tile's own tool not spun yet or landed on a "Spin again"
  slice), ✎ Edit wheel
  and ＋ Spin another wheel too… ▾ (a menu of the saved wheels and 🎯 Pick a player; each wheel added shows ＋ its name, its ✎ and a red 🗑 that takes it off this spin;
  in ✎ Edit wheel a slice's 🗑 takes it off, ↺ Reset slices brings them back), and the result. It has no Close: putting it away is the blue button's step (a wheel or
  dice tile's own: Show question ▶, or ▦ Done ▶ board with no question; anything else: Next ▶), or `Esc`. A question
  pop-up keeps **✕ Close** `Esc` until its answer is up (it puts the question away unseen; the blue button reveals
  it); a shop keeps ✕ Close shop. A click on the box's slot gives the keys back to the blue button. The partner wheel
  and a board game's own roll leave spinning again to their own box (the 🤝 box's ↻ Spin again, the turn's 🎲 Roll), and
  a board game's own roll goes in the roll log as the turn player's (no "Who was it for?" to tick). `Esc` with a score
  effect not given says so first (`Esc` again closes without it); the blue button and a click on the stage ask in the
  check. While an outcome's score
  card waits, it's what's in view there; the first row comes back once it's confirmed or skipped. A box's step button
  (a tool's, a 🤝 partner clue's, a Daily Double's) drops the rest of its own double-click wherever it lands, so the
  second click never acts on what took the box's place.
- **Reveal**: the outcome is shown on the audience view (label, plus details/media/custom slide if set), with an
  optional countdown. The host can dismiss it, re-spin/re-roll, or tag it with a player
  ("this punishment is for Alex"). Every spin/roll goes into the **roll log** (separate from the score log, no score impact),
  which says "… spinning" or "… rolling" until it has landed on stream (the log can be on stream in one window).
- **Removing slices**: with "remove after landing" on, a landed segment is removed for the rest of the session (e.g. each
  punishment only once). The host can restore removed segments.
- **Score actions (optional)**: only if the landed outcome has a `ScoreAction`, the host view shows an action card
  ("Bankrupt → set score to 0"). The host picks the target player(s) (and a source player for steal/swap), previews the
  score change, then clicks **Confirm** or **Skip**. Confirmed actions are written to the score log with a reason
  ("Wheel: Punishment Wheel → Bankrupt"), so they can be undone like any other score change. Closing the wheel or dice
  with a card neither confirmed nor skipped says so first; closing again goes on without it.
- **A score card off a wheel** (MERGES-3-SPEC §S): a 💯 Change the score button with the tick or a kind, pressed on a
  space, a zone, an RPG object or a token's ▶ Spend (or run by ▶ Run all, never by ▶ Start, which runs the roll alone),
  says "<what it is>: confirm it on its card", and the same card (For, Steal from / Swap with, the preview, Confirm,
  Skip) waits under what ran it: under the landing box, a space's or zone's card, a zone's turn row, an object's card,
  and for a token's Spend at the top of the panel. It starts for whoever set it off (who landed, who spent, the
  players picked on the object's card), and the host changes it there. It isn't saved: a reload or a round change
  drops it, a landing's card goes at the next turn, and pressing the same button at the same place replaces it (not a
  ▶ Spend's: each Spend cost a token, so a second Spend of the same token, by anyone, adds a card). At most four wait
  at a time (the newest kept, and one confirmed or taken off by an Undo goes before one still waiting; the 🤫 offers
  keep their own four). Confirm is exact (no stop at 0) and one Undo step, which brings the card back; Skip is none.
  Put up by a step (a ▶ Spend, a ▶ Run all), it shows only while that step is in the log: Undo of it takes the card
  off, Redo brings it back. A landing's card pressed alone belongs to the move that landed (whatever was pressed
  between), so Undo of the move takes it off too, and an Undo of another button pressed after the move doesn't; a
  later move in the same turn (the landing's own Back 1, a second Move, anyone's) carries the landing on, also when it
  was another player's and they are then removed from the show, so the card stays up till it's confirmed or skipped (or the turn
  ends: Next turn ▶ asks first). One ▶ Run all put up stays with
  its step; pressed on the card of the space the turn landed on, it waits under the landing box, as ▶ Run all's
  does. A player removed from the show counts for nothing on it (a steal's share goes to the others). A ▶ Spend whose
  card waits keeps the token spent, even if it's skipped. In one window its heading, Log line and toast keep the quiet words
  ("? (secret)", "spends or uses a token", "A hidden object").
  Next turn ▶ asks about a landing's card left: "“Thief: Steal $200” for Ann isn’t confirmed yet", with ✔ Give …
  ▶ next turn (or Choose on the card for a steal or swap with nobody chosen) and Skip it ▶ next turn.
- **Countdown** (`T`): start, pause, restart, and set a custom duration.
- **📊 Standings** (`S`): toggle a large standings view (headed Standings) on the audience window.
- **🤫 Cards** (PARTNER-CLUES-SPEC.md §12): one button for the cards out, `🤫 Cards · 2 out` (orange when one isn't all
  on the phones). Its box starts with **Out now** (folded, `▸ Out now (2)`: in one window it's on stream), which lists
  the cards out by number ("Card 2 → Ann · ✓ seen · until you take it back"), never what's on them, with ↻ Send again,
  ↩ Take back and 📋 copy; a 🤝 partner clue's sent cards are listed there too, under its tile ("🤝 Movies $200"), one
  row per card by its name on the clue and who has it with their part, with its 🤝 box's ↻ Send again, ↩ Take back and
  📋 (📤 Send changes stays in the box). Then **Send a card**: a private card for chosen players' phones, in any round
  (a tile's card made in the editor, a quick one, or the slide on screen), lasting until the round ends or until taken
  back. A 🤫 Send a card button's offer is the same box with its card fixed: its own card, or one of the 🤫 Cards it
  points at (named, "Treasure map · 1 line of words", and sent by reference, so it's marked · out and gets ↻ Send
  again after an edit; the same card already out to exactly those players for as long is refused, pointing at Out now).
  In the editor, a button's own card's Edit card… has **📱 On their phone** in its head (off at first, as in 🤫 Cards):
  the card as a phone gets it, beside the slide editor or above its inspector as in 🤫 Cards (in one window mid-show Edit card… is off, so it never shows). At most 8 are out at once (the room counts a partner card once per part). Its box scrolls in the room over the tools row with Lasts and 📤 Send (a full-size button)
  pinned at its foot, in sight as it opens; while more of the box is out of sight, the edge just above them fades
  (`data-more`, scrollmore.ts). What was sent shows just above them, and a box given the keys is scrolled clear of them. A 🪟 card window shows one player's cards, for a player with no phone. A player taken out
  keeps their place on the cards (a ↻ Send again meanwhile too), left out of the list while they're out; once they're back (Ctrl+Z, ↩ Restore)
  ↻ Send again sends theirs.
- **🎭 Deal…** (PARTNER-CLUES-SPEC.md §11): secret parts for everyone (a spy, a wolf, a captain, a prompt each), from a
  deal saved with the game (the 🎡 Wheels, dice & deals tab, where a part's Edit card… opens its card as the 🤫 Cards
  are laid out: its words, the slide editor and 📱 On their phone, with its part line and, for a part that draws, a sample
  slice of the wheel, "+ a slice of Locations: Beach") or a ready-made one (one the game has its own copy of, by name,
  is marked "· already in this game" in the list, and so is a ready-made wheel). Each player gets one part at random (or the host's pick,
  with the audience window open), and a part's card can show a slice of a saved wheel (each their own, or one shared
  by everyone but the odd one out). Nothing goes until 📤 Send, which sends each player's card on its own; ↻ Send again
  and ↩ Take the cards back work on the whole deal. With phones getting the cards they last until the round ends or
  until taken back, as the host chooses; with none (✔ Hand them out, then 📋 Copy each player theirs) there's no choice:
  a copied card can't be unsent, so the deal stays handed out past the round's end, until ↩ Take the cards back (its
  tooltip says it only marks them), a new deal or 🗑 End this deal. A player taken out keeps their part, their card off the phones: the
  counts stay as dealt, the deal stays out (↻ Send again, and ↩ Take the cards back, which takes theirs too) even when
  theirs was its only card, and once they're back (Ctrl+Z, ↩ Restore) ↻ Send again sends their card. Only the two-window host column says who got which: one window lists everyone
  dealt in alike, a part or not (with the phones getting the cards, only those with no phone here, 📵, to copy theirs),
  and counts the phones that came late. **🎭 Show who was who** puts the names and parts on stream when the host presses
  it, as an undoable step; 🙈 Hide who was who, a click on it, Esc, opening a tile or the tiebreaker, going to another
  round, or the Final going on takes it off. The tools row's button says how the deal stands (deals.ts `dealState`):
  "🎭 Deal…" with none, else its name (cut short, whole in the tooltip) and "· not sent", "· sent" ("· handed out" with
  no phone getting cards), "· cards back" or "· on screen" while Who was who is up, never a part; orange when a card of
  it doesn't reach its phone (more than the phones hold, a phone late for it, or someone dealt in with no phone here: in
  one window counted by phone, a part or not). Its words go on a narrow window as the cards out's do. Once sent, the
  popover's buttons go by purpose: **On phones** (↻ Send again, ↩ Take the cards back; 📤 Send once they're back),
  **On stream** (🎭 Show who was who / 🙈 Hide who was who) and, set apart, **This deal** (🎭 Deal a new one, 🗑 End
  this deal, red and last: its cards back and the parts forgotten, asking first while they're out).

### 6.7 Media playback controls
- Play/pause, seek bar, current time/duration, volume, mute, restart, loop toggle, and full-screen element.
- Autoplay respects the per-element setting. **Browser autoplay policy**: autoplay is allowed after
  the host's first click, so "Start game" counts as that click.
- Keyboard: `Space` play/pause, `←/→` seek ±5 s, `M` mute. They reach one row (`keyTarget`): a picked stage video's
  (`stageSel.id`), else the slide's own media before a stage item's (`MediaState.stage`: a 📌 pinned stage video comes up
  before a clue's own), the first that isn't a silent loop. A stage item's media row reads "Stage video" / "Stage sound"
  (`SlideView`'s `stage`), numbered when two share it. A stage item's place is kept wherever it is, the board too
  (`keptStage`, which `mediaScope` leaves alone): when its screen comes back, or Undo and Redo take it off and put it
  back, it's where it was, always paused, and nothing holds it paused after (Space right then plays it). A 📌 pinned one
  stays drawn from screen to screen and plays on. Each window keeps its own; a reload, or the game screen mounting again
  (🚪 Exit and Resume: `forgetStageMedia`), forgets them.
- A row whose media failed: a stored file (no link: no `openUrl`) says "This video won’t play in this browser." ("This
  sound…" for a sound), with no button; one with a link keeps "Couldn't load this media." and ▶ Open link ↗, YouTube's
  "YouTube won't play embedded here." and ▶ Open on YouTube ↗.
- On the stage, clicking a video or a sound's speaker icon plays or pauses it (in dual mode, in the audience window)
  instead of revealing the answer. The host sees ⏸ on a playing sound's icon; the audience sees the plain icon.
- **Playing now** (`MediaControls.svelte`, under the status line, `aria-label="Playing now"`; MERGES-2-SPEC Area P):
  every long sound viewers hear has a row, named by role, never by file nor by what set it off. A **long** sound is
  (1) the slide's media, every row as above; (2) the round intro's and the Final's think music when it's a file of the
  game's (`SoundCue.role` `'intro'` / `'think'`: 🎵 Intro music, 🎵 Think music), from the moment it starts; (3) an RPG
  round's music while a track plays (🎵 Screen music, 🎵 Map music); (4) any other game cue with a file (a 🔊 Play a
  sound action, a cue key a button plays, a sting given a long file: `'sound'`, 🔊 Sound, numbered when two) once its
  length is known to be `LONG_SOUND_S` (8) seconds or more, or unknown or endless (live.ts `isLong`). Built-in sounds
  and the short cues (right, wrong, buzz, coin, the Daily Double sting, time's up, wheel ticks, dice, board steps,
  blips) never. A game sound's row (`MediaState.kind` `'cue'`, registered by `cueRow` where the cue plays) and the
  music's (`'music'`, `MusicPlayer.svelte`) have ⏸/▶, volume and ■ only; never a key's target (`keyTarget`), never
  kept or put back (`keepsPlace`), and they hold themselves under ⬛. ■ ends a cue (it leaves the list); the music's
  ⏸, volume and ■ are the host's, kept in `Live.music` (`setMusic` alone writes it, on the host): ■ silences that track
  (`off`, its media id) until another one plays (`musicTrack`), and a new round forgets it all. Only the window that
  plays the game's sound registers (one window, or the audience window, reporting back); the mirror never does.
- **🔇 Stop sounds** (the tools row; `Shift+M`) shows whenever a **listed** row is playing, or waits under ⬛ (listed:
  every row but a silent loop, a missing file and a failed one, which keep their rows; `listed`, `sounding`). It stops
  everything listed (`stopAll`): `live.sound = null` (every cue, short ones too), the slide's media paused where it is,
  a site's own player taken off the screen, the RPG music silenced until its track changes. `M` still mutes only the
  slide's media. Where the tools row folds behind ⋯ Tools (`mediaFold`, the Final's reveals, a phone held upright) 🔇
  folds with it (it no longer keeps the row out): Shift+M and the rows' ■ still work.

### 6.8 Host keyboard shortcuts
The full list, by round, is the keys window, **❔ Help** (`src/play/KeysHelp.svelte`; the lists are `src/play/hostkeys.ts`
and `src/editor/editorkeys.ts`; named "Help: Keyboard shortcuts during the game" or "Help: Editor keyboard shortcuts"
for screen readers): its first part, **⌨ Keys**, is one window for the editor's keys and the host's, a switch at its top, **[ Editor | During
the game ]**, and a filter for both (a key looked up in the other part is a click away; a renamed button is found by its
old name too, for a release or two: `RENAMED` in `src/lib/keylist.ts`). `?` in the editor opens it on Editor (so do ❔ Help ›
⌨ Keys in the editor's header and ⋯ › ⌨ Keys; ❔ Help's 🎮 Keys during the game opens it on During the game); `?` and
❔ Help on the game screen on During the game, the round being played's keys first (on the pre-game screen its own keys
first), over the host panel in a single window. In its filter `?` types; `Esc` clears the filter, then closes it. Its
foot has 📖 How to host ↗ and 💡 Show all tips again (the editor's 💡 Tips open again the next time, and the game
screen's first-time notes show again). Each part starts with **🆕 What moved lately** (`src/play/whatmoved.svelte.ts`:
`WHAT_MOVED` by part, one line per change that moved something, then the renames from `RENAMED`), a fold open while
it's new on this computer (`jb.whatMovedSeen.<part>` keeps a stamp of the list last shown, so a line added or reworded
makes it new again), folded after; it's hidden while the filter has words. ❔ Help (on the game screen and in the
editor) has a dot while its part's list is new. A first run (no `jb.` setting
kept and no game from before: `firstRunSeen`) counts both lists as seen, so someone new gets no dot. Each change that
moves something adds its line there. The main keys:

| Key | Action |
|---|---|
| `1`–`9` | Toggle player N in the scoring panel (buzzer mode, during a clue: player N answers) |
| `0` | Everyone or no one (buzzer mode, during a clue: reset the buzzers) |
| `Enter` / `Shift+Enter` | What the green and red buttons say: ✔ Right / ✘ Wrong on one player at the clue's value, else ＋ Give / − Take the current amount to the selected players (a ✍ multiple-choice clue, its answers locked, nobody selected: `Enter` is ✔ Judge all, one undo step) |
| `R` | Reveal (or hide) the answer |
| `N` / `Shift+N` | The blue button, Next or Reveal: the round intro, a clue's next slide, 👁 Reveal answer, ▦ Done ▶ board, the Final's steps, Next turn ▶; with something left it asks first (the check), `N` again goes on anyway, except into an answer (`R`) / one step back, never asking |
| `Shift`+click on the blue button | Its step without asking (must items still ask) |
| `Esc` / `Shift+Esc` | Back to board (marks the tile used; with no points or prize given and the answer not shown, ↩ Put back instead) / ↩ Put back (keep tile): the tile stays playable |
| `K` or `B` | "Be right back" cover: the countdown and media wait under it, and so do phone buzzers (`HostState.held`: no buzz counts or is early, answers and wagers wait; off, the buzzers open on a new armId. `HostState.cover`, to a room that lists `'results'`: the card's words, in every phase, which phones show paused; a room from before gets `held` alone and its phones say "Paused") |
| `Q` | 👁 Show next: the next hidden thing in 🙈 Hidden here, in its order (the cards 1, 2, 3…; a question pop-up's, when one is up; an RPG screen's hidden objects) |
| `V` | 👁 Show value / 🙈 Hide value: the open tile's hidden value, or that of the tile the keys are on (§6.2, "A tile's hidden value"). On a value that isn't hidden, one whose points count, or a tile open for a wager, it says why nothing changes |
| `T` / `Shift+T` | Start/pause the countdown / 10 more seconds |
| `Shift+M` | 🔇 Stop sounds: everything viewers hear (§6.7, Playing now): the slide's media paused, game sounds ended, the RPG music silenced until its track changes. `M` mutes the slide's media only |
| `D` dice · `W` wheel · `O` roll-off (a buzzer tie: 🏁 Roll-off: who answers, never asking; a tie for first at the end: 🏁 Roll-off for the win) · `S` 📊 Standings on screen | Tools |
| `U` | Buzzer mode: open the buzzers (while someone answers, or once everyone has missed, reset them as `0` does). On a tile with no answer step they stay off until `U`: `0` only lets go of the pick till then |
| `P`, then `1`–`9` | Player N is up: the current picker, or in a board game their turn |
| `Shift+P` | ★ Next seat picks: the seat after the picker (the last wraps round to the first); in a board game Next turn ▶ |
| `Shift+Q` | 🏅 Rank (§6.6): then `1`–`9` place players best first, `=` ties, `Backspace` takes the last off, `Enter` gives the points as one step, `Esc` closes |
| `Ctrl+Z` / `Ctrl+Shift+Z` (`Ctrl+Y`) | Undo / redo (scores, moves, tiles, the Final…). On a clue with nothing in it to undo yet, `Ctrl+Z` for a step from before it asks first ("Undo Sports $1,000 marked as played (from before this clue)? Ctrl+Z again") |
| `A` / `Shift+A` | Open or focus the audience window / the scores-only window |
| `L` · `H` · `F` · `?` | Log · ⛶ Stage only (the host controls go, and come back) · full-screen · the key list |

With an item the host put on the stage picked (§6.2: by a click, or `Tab` to it), these keys are its own before the
game's (`itemKey` in Play.svelte): `Esc` puts it down (it doesn't go back to the board), `Delete` or `Backspace` takes
it off the stage, `Ctrl+D` duplicates it (the copy picked), and `Ctrl+C` copies it (`Ctrl+V` on any moment pastes it;
not with text selected, which is the browser's copy). `Enter` edits it (a text box's words, a picture in the picture
editor, a shape, video or sound in the full editor) unless players are picked (it awards, as ever) or the keys are on
a button or a tile (it presses that). The arrows move it 10 px (`Shift`: 50; not a locked one) unless a video or sound
is on screen (they seek it, as ever); a held arrow is one undo step, however long the hold. A held key otherwise is
one press. A picture placed in the editor and unlocked in play has the same keys, without `Ctrl+D` and `Ctrl+C`. They
come after the check's keys and `Shift+F10`, which opens the picked item's own menu while the keys are on the stage.

The keys window's During the game part has a group for the blue button and the check (`BLUE` in hostkeys.ts) right
after Everywhere: `N`, `Shift+N`, `Shift`+click, where `Enter` is Next (a round's title card and categories, a slides
round with the keys on the blue button, PARTNER UP! before the question, a Daily Double's or the Final's wager box) and
what it does elsewhere, and the check's keys (`inside()` in goon.ts: `Enter` the ⏎ fix, never "anyway" or Not yet;
`Shift+Enter` the ⇧⏎ fix; `N` "anyway" but never into an answer; `R` reveal anyway; `Esc` Not yet, its bounce ignored;
the fixes' own keys; the keys that pass through or close it first; the 600 ms guard). Above the groups it lists what
`session.goonQuiet` holds (`silencedRows`), each with **Ask again**, which takes that kind off the list for the game.

A held key counts once: only the arrows (and the numpad in an RPG round) repeat. A button the app put the keys on
(the one that had them went away, or at the start) doesn't take `Enter` or `Space` for itself until it's chosen (with
`Tab`, or as the next row of the list the keys were in): the keys keep their shortcuts. Even then only a plain `Enter`
or `Space` presses it: `Shift+Enter` is always ✘ Missed, ✘ Wrong or − Take, never a press of the button or tile the keys are on
(✔ Got it, ✔ Right / ＋ Give, ▦ Done ▶ board; a tile opens with `Enter` or `Space`, not `Shift+Enter`). `Enter` on the main button in
a slides round (not on its last slide: there, as on a played-out board, it says to click, or with players picked gives
them the points), on a round's title card or
its category reveals, does what the button says, as `N`; on a 🤝 partner
clue's PARTNER UP! `Enter` is the blue button wherever the keys are, then the 🤝 box's 📤 Send and start (or ⏱ Start the
countdown), then ✔ Got it; in the Final's
steps it says which key (or click) goes on (with the spotlit player's verdict due, “C: right · X: wrong”; in its wager
boxes `Enter` is the next box to fill, then Show question ▶), and on a wheel or dice tile not spun or rolled yet
the key that does it (“Spin the wheel first: W”). A 💰 Everyone wagers tile has the Final's keys, none of its own. `Enter` in a Daily Double's Wager box is its Show question ▶; on its question, with nobody selected (its player's number
pressed again lets them go), `Enter` / `Shift+Enter` judge its player, the only one who can answer it. With players
selected on the board, `Enter` on a tile takes the keys to the Amount box (type the points, then `Enter`, and they're
back on the tile) instead of opening it; while the keys are there, number keys type and the chips hide theirs.

---

## 7. Audience View Requirements
- Always renders at 16:9, letterboxed to fit any window size. Designed for a 1920×1080 capture.
- Never renders answer slides, host notes, DD locations, or wagers until they are explicitly revealed. The board never marks a
  💰 Everyone wagers tile to viewers either; picked, the stage says **EVERYONE WAGERS** over its category while the wagers
  are taken, where a Final has its name.
- A covered item (§6.2) is never drawn until the host uncovers it: a card is drawn in its place, or nothing (hidden);
  blurred, the item itself is drawn under a heavy blur (a video, a sound or an online player can't be blurred: it gets
  the card, so nothing plays). Phones never get a covered text box's words in the question's text, nor 🤫 Send a card's
  "what's on stage" a covered item, nor a screen reader its words, until it's uncovered. The pictures and text boxes the host put on the stage are drawn
  over the moment as on the host's stage, without their frame or handles.
- Smooth transitions: tile zoom (a clue's question the first time it shows; its next slides, its answer and its question
  again come in quietly), slide fade, score tick animations (every number on the plates: a plate's big number, the score or the round's headline
  token, and a game or opponent token's plate, and the Final's spotlit total, count to the new value over about
  0.7 s, on from the last one shown when the plates come back after a clue; a round whose big number is another
  token shows it as it is; at once with Reduce motion on stream, or on the host's own copy when the computer asks for
  less), and a board-fill animation at
  round start. Each step
  arrives as one picture (the session and what's over it in one message), as on the host's own copy.
- The plates' position is configurable (🎨 Theme › Plates): bottom (default), top, or hidden. The Final follows it too: at the top, its
  wagers and reveals sit under the plates; hidden, they're left out (the reveal card says each player's total, and the
  host spotlights from the panel or with the number keys). A score pop for an answer judged (✔ / ✘ or the green and red buttons on a clue or the
  tiebreaker, or while a question pop-up is up, or for a board game turn's question once it's put away) leads with its
  verdict, as the Final's CORRECT / WRONG stamp: ✔ on green or ✘ on red, the player's name a chip in their colour inside
  ("✘ Bob −$200"); the host's own ＋ Give / − Take with no question up (on the board, in an RPG round) pops in the
  player's colour. One pop per plate: wherever the plates are up (the board, the Final's wagers and reveals, the ▭
  scores window) a player's own pop is drawn by the plate itself (ScoreBar, a pill over its name strip, never over a
  row of tiles), a newer one taking its place, and a count on their plate's row that changed in the same step joins
  it ("✔ Ann +$200 · 🎟 +1"). A group's pop ("Everyone +$200") stays in the stage's layer. It's no wider than its plate
  and a gap, so it never covers the next plates' names: a long name gives way with "…", and on a plate too narrow for
  any of it the pop shows just the points (always whole; its ✔ / ✘ gives way too when even that is too wide, the green
  or red still saying which). With no plates up (a clue, a slide, the shop) the pops sit at the foot of the stage.
- **The plates**: one model (`toolset.ts` barFields), two drawings: thin plates on a board, in the Final's wagers and
  reveals and in the ▭ Scores window (`ScoreBar.svelte`), and roomy cards in RPG and board game rounds
  (`rpg/StatsStrip.svelte`). What is on them now: the round's own ⚖ This round's rules › The plates show
  (`RoundRules.plates`), else each token's and stat's On the plates tick, unless the game's Nothing but the score
  (`GameSettings.plates`); slides, the tiebreaker and the end follow the game's; then the show's 👁 (`Session.shown`),
  never in a round showing Nothing but the score. Only what viewers may see.
- The thin plates' row (Forge Phase 1): once any player has something to show, every plate gets one row of 22px
  between its name and its score (taken from the score's room, so the band stays 230px and the stage keeps its size):
  the players' tokens on the plates now, in the game's order, as one kind of chip (`data-plate-chip="token"`: "🎟 2", or its
  picture and its count, even 1; a one-of-a-kind token its picture and name with no number; a token held like a thing,
  a Potion or a Helmet, only while held), and the ticked Yes/no stats (a ticked box by its name, `"stat"`), and "+N"
  past what fits (text and tags only on the cards: the thin plates have no room for words). The show's 👁 Show on the
  plates / Hide from the plates (`Session.shown`) counts as on them or not. "+N"'s tooltip names what it stands for
  ("3 more: Mario, 🎟 2, Crown", `flow.ts` plateRest). On the host's copy, on a plate that can be clicked, a click on
  "+N" opens that player's list of them instead of making them the picker ("Ann’s other tokens",
  `host/PlateMore.svelte`, the `plateMore` store in `dragdrop.svelte.ts`): drag a token from it onto another plate (one
  goes, as a plate chip's drag), or click it for its token menu (Give to Bob…). A ticked Yes/no stat, or a headline
  round's score ("Score $200"), is there greyed. It holds nothing viewers can't see on the plates, and it's drawn in the
  host panel's tools row: in one window inside the panel, never over the stage; with the audience window by the "+N". It
  follows the plate, and closes on Esc, a press outside it (which still does its own job), "+N" again, nothing hidden any
  more, the plates going, and in one window a question in the panel's strip (which makes the tools row inert). The
  audience's "+N", and one on a plate that can't be clicked, stay a label.
  Only what viewers may see (`visibility.ts` through `liveGame`, the stage's eyes even on the host's own copy): never a
  🔒 token, not even as "a token". A game with nothing on its plates has no row. `GameSettings.plates` 'none', or a
  round's own, shows nothing but the score (`toolset.ts` plateThings, `flow.ts` plateRow). A count that changes there gets the coin blip: "🎟 +1" or "Mario +1" floats up over
  that plate for a moment (absolutely placed: the plate never resizes; with Reduce motion on stream it's just there for
  its moment; none when the row first shows; `flow.ts` rowBlips, plateParts), or joins its player's pop. What changed is
  kept per window across the plates coming and going (`platediff.svelte.ts`, from plateThings: never a 🔒
  token; a token revealed mid-show seeds its last count, so it just appears, with no "+3" and nothing on a phone): a count that changes during a clue or a slide says so at the foot of the stage ("Ann 🎟 +1", or
  with that player's pop), not in RPG and board game rounds (their cards show it), and the plates coming back
  don't say it again. On the host's copy any player token drags from one plate to another: one of it moves,
  as one step (`moveToken`, as from a card: unworn ones first, arriving unworn; refused, with a toast saying why, at
  the giver's min or the taker's max; a one-of-a-kind one just moves, as the drag starts from its holder; a 🔒 one
  never draws, so never drags). A game's or opponent's token on the plates is a plate of its own after the
  players' ("🏦 Pot", "The Boss: HP"), never a 🔒 one; it counts among the plates for their widths and where pops
  go (`gamePlates(game, session)`). In RPG and board game rounds the cards' row gives it a card of its own after the
  players' (no avatar, its name in its colour, its value drawn as a player's stat is; `data-counter-card`), even when
  the strip shows only the current party, counted with the players' cards for the strip's compact sizes, still one
  row; the players' token values there carry `data-token`. A player's token on their plate (`data-plate-chip="token"`
  with `data-token`) or their card on the strip, right-clicked, opens its token menu (hostops `tokenMenu`, the one
  👥 Players' chips have, headed by the token and whose it is, "🎟 Tickets · Ann"), not the player's: the host's `stageMenu` and `hostMenu` look for `[data-token]` first, and
  its questions (✎ Set…, how many to give or drop, a one-of-a-kind token's move) are asked in the panel's strip
  (Play's `tokenAsk`, the strip's one token question). A game token's plate's (or card's: the host's copy carries
  `data-game-plate`) right-click menu has − 1 / ＋ 1 / ✎ Set… (the Set box never shows the
  value it has) and Hide from the plates (for this show). The 🏦 chip on the host's tools row (`data-bank-chip`) shows
  in any game with a token: its face the game's first token (hostops `counterChips`, `data-counter-chip`: its symbol,
  name and value, "🏦 Pot 500 · 1 more ▾", 🔢 for one with no symbol; never a 🔒 one in one window), else "🏦 Bank ▾".
  A click, or Shift+B, opens **the 🏦 Bank** (`host/Bank.svelte`, docs/TOKEN-BANK-SPEC.md Part C), its box over the
  tools row (in one window inside the panel): 🏦 The game's line (`host/GameTokens.svelte`, − value ＋ and 👁 Show on the
  plates), then every token the players can hold, by group (lib `bankList`: One of a kind, saying who has it or "not
  held"; Counts and Things, saying how many are held; Made up tonight; ＋ New token…, the 💠 New token box (the box comes into view where the Bank scrolls),
  docs/HOST-UX-SPEC.md 2.6: in one window it's typed on stream, so its name never starts as a file's, it has no 🔒 tick
  (🔒 Host only is on the token's menu after: ✎ This token…), and a 🔒 token's name answers "Pick another name"; a
  player's menu's ＋ Give a token… opens it, "For Bob", in a game with no token yet). Its own row of names, started
  from who is selected as it opens, says who gets a token: a click on one gives it to them, several as one step
  (hostops `bankGive`); a one of a kind someone else has asks in the box before it moves (Shift+click: at once). A
  token's face also drags, with a mouse (`itemDrag.now` from `null`, carrying the Bank's own give): onto a name there,
  or onto a score plate, where the tools row's backdrop, lying over the stage, takes the drop and finds the plate under
  it; that one player gets it as a click would give it, Shift held at the drop moving a one of a kind at once. In one
  window a 🔒 token is "🔒 Token 2" under 🔒 Kept off stream, every one alike (no kind, holder or count; one refusal
  for every cause, never a move question), a prize viewers may not have seen isn't listed ("＋ Prizes not out yet",
  prizes `prizeNotOut`), and 🫣 Peek (a toggle) shows them. Esc, ✕, a click outside, 🏦 again, 👥 Players opening or,
  in one window, a question in the strip closes it. 👥 Players has the same Bank folded at its top, under 🏦 The game
  (`PlayersTools`, "▸ 🏦 Bank: give a token (14)", open or closed remembered on this computer, `RememberedFold`): its
  own names, started from the selection, without The game a second time; a token dropped on a player's card goes to
  them, a held one of a kind's question asked on that card. A player's menu puts
  each of their tokens on one line instead ("🎟 Tickets − 1 ＋ 1 ✎ Set…"), so it fits a laptop's window. 👥 Players' top
  line, 🏦 The game (`data-game-counters`), has every game token (a 🔒 one's value is ••• in one window; a right-click
  gives 👁 Show on the plates / Hide from the plates), and Convert (hostops `convertNow`, any player-held token, one
  step for everyone picked).
  A round's headline token (`RoundRules.headline`, a number each player has their own of, that viewers see) is the
  plates' big number in that round, in its symbol, the score moving to the front of the row ("$1,200"); the stats
  strip of an RPG or board game round shows it in the score's place, and each player's chip in the host panel shows it
  beside their score ("🎟6", or "Tickets 6" with no symbol; `data-headline`). Never on the Final, the tiebreaker or the end
  screen, and who wins still goes by the score: with the theme's Glow on the leader, the leader's plate carries a small
  tag of the points symbol at its top-left ("$", a word symbol as itself, "pts" with none; `data-lead-tag`, titled "Leads
  on points: the score decides the winner"), on the stage and in the ▭ Scores window, the plate never changing size.
  One that's gone, host only or not a player's own number is left out
  (the plates show the score) and the checklist warns, never naming a 🔒 one (`toolset.ts` headlineField).
- The countdown over a slide (a clue, the Final, the tiebreaker, a slides round) sits in its top-right corner. When
  nothing of the slide reaches that corner (a text box by its words, a picture, video or shape by its box; a backdrop
  filling the stage doesn't count), the slide stays full size and still under it; otherwise the slide moves down under
  it, smaller, so it never covers the first line. "Ann is answering" and the Daily Double badge, across the top middle,
  always move the slide down. So does "🔔 Buzzers open" after a miss, when the buzzers open again for the rest (nobody
  answering, the answer not shown; not a Daily Double, partner clue or ✍ clue): each player as a chip in their color,
  those who missed it (BuzzState.lockedOut) dimmed and struck through; with "When I press U" it stands in for the
  "🔔 Buzz now!" pill (the light around the stage stays). A player who passed on their phone is "⏭ Ann" there, dimmed,
  not struck through. While nobody is answering and someone has passed on their phone, the band says **⏭ Passed** with
  a chip for each (more than 8: "⏭ Passed 12 of 20", no names), or **⏭ Everyone passed** once every player still able
  to buzz has (stagewords.ts passedLine); it moves the slide down as the other pills do, gives way to "Ann is
  answering", and stands in for "🔔 Buzz now!". The join code keeps clear of the countdown either way.
  Its heading, on the badge, the cover card and the Starting soon card alike, is "📱 Join on your phone" while new
  players can join, "📱 Players’ buzzers" once they can't (seats locked, or every seat has its phone and phones can't add
  players: phonewords.ts roomClosed); "📱 New buzzer code" stays for a room made again.
- **The Question on air** (`lib/onair.ts`, `questionsOnAir(game, session, typing)`; round 3 merges, Area Q): one read,
  for the stage and the host, of the Question up (a tile's, the Final's, the tiebreaker's or a question pop-up's), its
  slide now, whether its answer is up, whether its answers are typed (`typed`: by its own ✍ tick, phones or not; a pop-up
  only where askedTyped says, never over a clue, the Final or the tiebreaker; never a 🤝 partner clue), its usable choices,
  and the phone answer round on now (`round`, only on the Question whose tag the caller's `typing` names: the host builds
  it from its four typed tests, the stage from Live.answers). A pop-up is a layer over whatever is on air, so the read
  gives the top Question and the one beneath. Screen readers hear the top layer's words (`stagewords.ts`): a pop-up's own
  question over an open clue, never the clue under it. The pop-up's layer has its own top band, foot and slide fit
  (the question above its answer sits inside it). Which piece reads which field: the A–F strip of choices reads `typed`
  and `choices` (any typed Question, phones or not: the tiebreaker's and a pop-up's too, the pop-up's along the foot of
  its own layer, its slide drawn smaller); the ✍ pill and its dots read `round` (only the asked players' dots: "✍
  Everyone answers" when everyone is asked, else the asked by name up to three, "✍ Ann and Bob answer", then "✍ 4
  players answer", `answeringWords`; the Final keeps "✍ Answers on phones"; a pop-up in a board game has one pill, its
  turn with the ✍ mark and the dots beside it, `data-asked-turn` and `data-everyone`, its spoken name saying both); 👁
  Reveal answer's "answers still coming" (goon.ts `answersItems`, GoCtx `round`) is a pop-up's and the tiebreaker's too,
  a pop-up's named as the panel names it ("❓ ? (secret): …" in one window). The stage is told the round through
  `Live.answers` = `{ in, tag, asked? }` (the Question's own tag; who is asked, left out for everyone), mirrored for the
  tile, the pop-up, the tiebreaker and the Final while answers are open. The host's Choices line (onair.ts
  `choicesWords`) is in the host's info for a tile, the Final, the tiebreaker and a pop-up; in one window a pop-up's or
  the tiebreaker's is on the status line (`data-choices-line`) only once its answer is up (`choicesLineOnStream`, a
  secret space's pop-up "❓ ? (secret) · Choices: …"). A 🤝 partner clue's guess never gets a `round`, a pill or a dot
  here (its racers' own dots are `Live.guesses`).
- The Final's reveal card keeps one width for the whole Final (its longest player name's, within the stage), so its
  frame stays put from one player to the next.
- Can be opened, closed, and reopened without losing sync. On reopen, the full state is resent.
- Keeps the screen awake (a screen wake lock, `lib/wakelock.ts`) while it shows the game, as the host's ▶ Play screen
  does from the pre-game screen to the results; asked for again each time the window shows (the browser lets it go when
  hidden), let go when it's left. Where the browser has none or refuses it, the screen may sleep as before. In the desktop
  app the ▶ Play screen also keeps Windows itself from sleeping (`keep_awake`, src-tauri/src/keepawake.rs), until it's left.

---

## 8. Persistence & File Formats

**`.brainrot` pack (zip)**
```
game.json          # Game (schema above), media referenced by id
media/<id>.<ext>   # original files
media/<id>.edited.webp  # baked image edits (optional cache)
fonts/<id>.<ext>
thumbnail.png      # board preview
```
- `game.json` includes `version` for future migrations.
- Standalone HTML export: player bundle + `<script type="application/json" id="game">` + media as data URIs
  (or a base64 zip blob that is unpacked at load time).
- IndexedDB stores: `editorDraft`, `sessions/<gameId>`, and `mediaBlobs`.

---

## 9. Audio (user-supplied)
There is no built-in SFX library in v1, but audio can be attached anywhere:
- Slide audio elements (question/answer).
- Optional game-level hooks: board-open music, Daily Double sting, time's-up, Final think music, and winner music.
  Each hook is an optional user file and plays in the audience window. A long one (the round intro's or think music, a
  button's sound of 8 s or more) has a row in the host panel's Playing now (§6.7), and 🔇 Stop sounds stops it.

---

## 10. Non-Functional Requirements
- **Performance**: board interactions < 100 ms. Slide transitions at 60 fps on a mid-range laptop. The target game size is
  < 100 MB of media (mostly images + short clips). Such a game loads in under 5 s from a `.brainrot` or standalone HTML.
  Larger games must still work (media loaded lazily as blob URLs) but aren't optimized for.
- **Reliability**: no data loss on crash (autosave). Undo for scores.
- **Offline**: no runtime network calls, except online media the author opted into. A game with no players or live links
  works fully offline (links saved as copies are ordinary files).
- **Accessibility**: keyboard-operable host controls, adequate contrast in default themes, and player colors
  paired with names (never color alone).
- **One look for each kind of button** (app.css): solid blue (`.primary`) is only ever the one thing to press in its
  area: the editor's ▶ Play, a window's main answer, the host panel's blue button (a pop-up the host opened is its own
  area). Selected or pressed (the round or slide on screen, a tab, a tool or toggle that's on: `aria-pressed`,
  `aria-selected`, `aria-current`) is one look everywhere, a light accent tint (`--sel-bg`) with an accent edge and the
  usual text (4.5:1 or more), so it never reads as "press me". It's low priority (a class's weight): a player's colored
  chip, the color picker's Hex | RGB, a green ✔ or red ✘ and the RPG stage's yellow selection keep their own.
- **A window's buttons** (its foot): Cancel (or Close) and the main button together at the right, the main one last;
  a hint or any other action at the left (Open…'s "or drop a game file on the editor", Start new anyway, Import
  rounds' Tick all, a shared theme's 💾 Save to my themes, ▶ Watch it). On a phone (under 600 px) the foot wraps: what's
  at the left takes a line of its own, Cancel and the main button together at the right under it. A window taller
  than the screen (⚙ Settings on a laptop) scrolls only its middle: its title and ✕ stay at the top and its foot at
  the bottom. Every import is 📥 (📥 Import clues…, 📥 Import
  rounds…, 📥 Import theme…, 📥 Import CSV…); 📂 is Open… and folders.
- **Page widths on a wide screen**: a page of settings or lists stops at a readable width (1200 px); boards, maps and the
  slide of a slides round, a Final or the tiebreaker fill the window, no taller than the window has room for under the
  fields above it (those stay at the readable width; a Final's slide is never smaller than it is at that width, so on a
  laptop the page scrolls to it), and the clue editor takes the window's whole width. A round's header
  (its name, ▶ Test this round, ▲ ▼, ⧉ Duplicate, ⋯, 🗑 Delete) fills it on every round's page, so its buttons stay put
  from one round's tab to the next.
- **Deleting, and one meaning per sign**: 🗑 Delete *thing* is the last button of its row, a little apart, in red
  (`.danger`), its tooltip saying "(Undo brings it back)"; one that can't be undone asks first ("…"), Cancel first,
  the red answer last (🚪 Exit's Discard & leave is red, apart from Keep & leave; 🕘 History's 🗑 Clear history… sits
  at the far end, and asks in its place, the keys on Cancel). Wherever several things are selected the bar reads "N selected · ⧉ Duplicate · 📋 Copy (where
  there's one) · Clear selection (Esc) · 🗑 Delete N things", and menus say Clear selection. The signs: 🗑 removes a
  thing (from the game, or Remove: off something, kept in the game); ⌫ empties a slot (⌫ Clear, the picture staying
  in 🖼 Media); ✕ only closes (✕ Close); ✘ is Wrong; − is only for numbers; ↩ takes back (↩ Take back, ↩ Put back);
  ⛔ kicks a phone. Every ✕, ✘ and ⌫ button carries its word, but for a window's, a notice's or the countdown box's corner ✕, the
  green and red ✔ / ✘ pair on a player's chip and an answer's row, ⌫ on a player's picture corner, and the award row's
  Clear selection, which shrinks to ✕ where the row is narrow (under the stage up to 1280px, or 1500px on a clue with
  several question slides).
- **Security**: all content is local. Uploaded SVG is sanitized, and rich text is escaped/sanitized.

---

## 11. Milestones

| # | Milestone | Scope | Status |
|---|---|---|---|
| M1 | Core game | Data model, basic editor (rounds/categories/values/text clues), play mode single-window, scoring panel (multi/none/custom), used tiles, score log + undo, autosave. | ✅ Done |
| M2 | Streaming | Dual-window mode, audience view, reveal gating, keyboard shortcuts, `.brainrot` save/load. | ✅ Done |
| M3 | Rich slides | Freeform slide editor, text styling/effects/animations, image/video/audio elements, online embeds (YouTube/URL), playback controls, fonts, custom tile faces. | ✅ Done |
| M4 | Game mechanics | Daily Double (manual + randomize), round intro animations, timers, Final Jeopardy with wagers + per-player reveal, tie handling (roll-off / tiebreaker clue / co-winners), winner screen, mid-game player edits. | ✅ Done |
| M5 | Tools | Dice (custom sides, custom faces, presets), weighted wheel, wheel/dice clue types, roll-off + current picker, roll log, global toolbar. | ✅ Done |
| M6 | Image editor & themes | Crop/rotate/flip/resize, filters, overlays, stickers, brush. Theme presets + overrides. | ✅ Done |
| M7 | Export & polish | Standalone HTML export, validation panel, JSON import/export, E2E tests, docs. | ✅ Done |
| M8 | Desktop (optional) | Tauri `.exe` packaging. | ✅ Builds in CI on every push to main (portable .exe in the Latest release; no installer); hand-tested on Windows: Discord's screen share gets the game's sound with the Discord audio fix, which is on by default |

### Implementation notes (differences from the original plan)
- **Slide templates** became *Copy slide / Paste slide* plus *Use this style elsewhere* (copies a text look to every question
  and/or answer in a category, a round or the game; a clue starts on its own category, and a slides round offers its
  other slides; *Everything in the whole game* makes the look the game's clue text, §5.7).
- **Wheel/dice outcomes** support a label, details text, media (image/GIF/video/audio), a countdown and an optional score
  effect. A fully custom reveal *slide* per outcome (`revealSlide`) is not implemented.
- **Category header slides** (`Category.headerSlide`) are not implemented. Category names are styled by the theme.
- **Two-window sync** uses `window.open` + `postMessage` only (no BroadcastChannel). The audience window must be opened from
  the host's button. Media blobs are sent across with the state.
- **YouTube** is driven through the IFrame player's postMessage protocol (no external API script). Failure is detected by
  `onError` or by no reply within 7 s, and the host always has *Open on YouTube*.
- **Standalone HTML export** embeds the `.brainrot` zip as base64 in the app's own HTML and starts in a player-only mode with
  its own autosave slot.
- **Image edits** are stored as parameters, and the result is saved as a separate media file (PNG if transparency is
  possible, otherwise JPEG), so the original is always kept.
- **Color boxes** open the app's own color picker, not the browser's (whose way of typing a color can't be set): a
  saturation/brightness square and a hue bar (dragged, or the arrow keys, ten times as far with `Shift`), **Hex | RGB**
  side by side to type the color in (Hex at first, then whichever was used last on this computer), 💧 Pick from the
  screen (the desktop app's own picker; a browser's eyedropper where it has one, none in the others), and the color it
  was beside the new one. Under its box or over it, kept in the window and over windows; in a single window, in the host
  panel or a window over it (beside its box when neither has room), off the stage. It closes, keeping the color, on a
  press elsewhere (a right-click on its box too, whose menu then shows), once its box scrolls out of sight, and on
  `Ctrl+S`, `Ctrl+F` and the like, which then do what they always do. The box gets an input event as the color changes
  and one change event when the picker closes with another color: a picker's changes are one undo step, and `Esc` puts
  everything back as it was, with no step.

---

## 12. Acceptance Criteria (highlights)
Legend: **E2E** = checked by `tests/e2e/smoke.mjs` against the built file opened from `file://` in Chromium; **unit** =
checked by Vitest; **manual** = not automated yet.

- [x] Opening `brainrot-game-maker.html` from disk (no server) loads the editor. **E2E (Chromium)**. Edge is Chromium-based;
      Firefox is **manual**.
- [x] A game with 3 rounds of different sizes plus Final can be built and played through. **unit** (round sizes, flow),
      **E2E** (save → reopen of a `.brainrot`).
- [x] Each player's color is unique and enforced. **E2E**. Players can be added mid-game via 👥 Players. **manual**
- [x] During a clue, the host can award +X to two players, −Y to one, and nothing to others, with X/Y ≠ the clue value. **E2E + unit**
- [x] Every score change appears in the log and can be undone. **E2E + unit**
- [x] The audience window never shows the answer before Reveal. **E2E**
- [x] Media plays with full controls, and autoplay works when enabled. **E2E** (WAV via host controls). Other formats rely on
      the browser's codecs, and the editor warns on import.
- [x] A wheel with weights 1/1/8 lands on the heavy segment ~80% of the time over 1,000 simulated spins. **unit**
- [x] A d37 and a custom-face die can be rolled. **unit** (d37 notation, custom faces). Saving them in the editor is **manual**.
- [x] A roll-off with a forced tie re-rolls only the tied players, then sets the winner as the current picker. **unit + E2E**
- [x] A wheel spin reveals its outcome on the audience view, can be tagged with a player, and appears in the roll log. **E2E**
- [x] A die with custom text faces and a total-range mapping reveals the correct outcome. **unit**
- [x] A wheel segment with a "Bankrupt" score action applies only after Confirm and can be undone. **E2E + unit**
- [x] Refreshing the browser mid-game offers to resume, with scores and used tiles intact. **E2E**
- [x] Exported standalone HTML plays the game without the editor. **E2E**

---

## 13. Future Ideas (post-v1)
- Built-in SFX pack; OBS browser-source mode via a local WebSocket; spreadsheet (CSV) import of clues (not needed for v1);
  AI-assisted clue generation; a player "buzz order" helper where the host clicks names in the order heard;
  a statistics screen; game templates gallery.

---

## 14. Decisions Log
| Topic | Decision |
|---|---|
| Delivery | Single HTML first, Tauri `.exe` later |
| Save format | `.brainrot` zip + standalone HTML export |
| Display | Dual-window and single-window, toggleable live |
| Rounds | Any number of rounds + optional Final |
| Mechanics | Daily Doubles, negative scores/deductions, Final wagers, timers |
| Wager cap | Daily Doubles and the Final: max(score, the game's wager floor, $2,000 unless ⚖ Game rules says otherwise), held by default; the host can tick Ignore the limit |
| Wheel/dice results | General-purpose outcomes (punishments, dares, prompts, numbers) with optional details/media/timer. Score actions are a rare, optional extra, always host-confirmed. |
| 🏁 Roll-off (who picks / who goes first) | One-click roll-off (a die per player, in their color; ties re-roll). The winner is who's up: the current picker, or a board game's turn. |
| Punishment tracking | Roll log only (optional player tag). No on-stream tally or active-effect badges. |
| Wheel/dice placement | Full-screen overlay on the audience view |
| Plates | Name + color only (a player's picture is their RPG avatar, not on the plate) |
| Slides | Freeform 16:9 elements |
| Image editing | Crop/rotate/flip/resize, filters, text/sticker overlays, brush |
| Theming | Presets + full override |
| Extras | Score undo + log, autosave/resume, host keyboard shortcuts. No built-in SFX. |
| Players | Editable mid-game |
| Stack | Svelte 5 + Vite, built to a single-file HTML |
| Expected size | Small (< 100 MB media) |
| Online media | Allowed (YouTube / URLs) as an opt-in, flagged "needs internet". Local files remain the default. |
| Online links | Download a copy into the game whenever possible; play live from the link only when the site won't allow it. Google Drive video in the browser: Drive's own player on a slide (opt-in), never swapped in automatically. |
| YouTube failure | Detect the failure → "Open on YouTube" popup window with the real page. The button is always available to the host. |
| Spike | Skipped. Go straight to building; the risks are covered by fallbacks. |
| Slide engine | DOM + moveable |
| Daily Double placement | Manual toggle + "Randomize" button (weighted to lower rows) |
| Bulk clue entry | Not needed for v1 (editor + JSON import only) |
| End-game ties | Offer a tiebreaker roll-off, a tiebreaker clue, or co-winners |
| Max players | 8 (plates in a single row) |
| Round intro | TV-style: title card, tile fill, click-to-reveal categories. Each step can be turned off. |
| Tile face | Value by default; optional custom text/image |
| Timer end | Visual + optional user sound. No auto-reveal. |
| Pictures and text put on the stage in play | The session's, kept by the moment they're on (or on every screen), never written into the game's slides: the game stays as it was written, and they go with Undo, a reload and the audience window like any other step. |
| Covered items | A cover is the item's (`ElementBase.cover`); what's uncovered is the session's. Both are resolved when the item is drawn, so a slide never changes in play and a rematch starts covered. |
| Partner clues by sides | Sides extend the existing pair: the picker and the partner lead each side and keep `pickerId` / `partnerId`, with the others in `pickerSide` / `partnerSide`, so old saves and every path that knows one player per part (who picks next, Solo, a team's describer, the steal) stay as they were. 'everyone' (the picker against everyone else) is stored, and `syncSides` keeps it in step with who's in the game. A side of several: each gets the side's share by default (`sideScore` 'each'), 'split' shares it. |
| Just slides | A Type in the editor, stored as a Standard tile with `Clue.noAnswer`, so an older app still plays it. A tile ticked No answer on another type before keeps both. |
| Tokens | Counters and items are one thing, a token (a number `StatField`): each can be spent for something, worn, one of a kind, priced, on the plates or not. There is no currency tick: a shop charges whichever token (or points) its author picks. Tokens made up mid-show stay with that show. An older app version opening a newer file keeps the counts and loses icons, spend results and worn looks. `docs/TOKENS-SPEC.md`. |

## 15. Open Questions
None at the moment. Risks are handled in the design: the YouTube popup fallback, and codec warnings on media import.
Firefox and Safari still need a manual pass, especially for the `file://` storage and popup behaviour.
