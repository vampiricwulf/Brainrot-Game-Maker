# Brainrot Games Maker: specification

Status: built. Milestones M1–M9 (§12) have shipped, the RPG and board-game round modes included; written as draft 2
(2026-09-30), with every draft-1 question answered, and kept as the reference for how round modes work and why. Where
it and the app differ, the app is current. This extends [`SPEC.md`](SPEC.md), which stays the reference for everything
the Jeopardy modes do today. Nothing is removed: the Jeopardy board, Final Jeopardy, slides, media, wheels, dice, timers,
sounds, the audience window, the desktop app and every file format keep working.

## Contents

1. [Goals](#1-goals)
2. [Decisions so far](#2-decisions-so-far)
3. [Research summary](#3-research-summary)
4. [The rename](#4-the-rename)
5. [Architecture: a toolset plus round modes](#5-architecture-a-toolset-plus-round-modes)
6. [Round modes: Jeopardy board and Final Jeopardy](#6-round-modes-jeopardy-board-and-final-jeopardy)
7. [Round mode: RPG (the map game)](#7-round-mode-rpg-the-map-game)
8. [Editor changes](#8-editor-changes)
9. [Host controls in play](#9-host-controls-in-play)
10. [What the audience sees](#10-what-the-audience-sees)
11. [Files, saving and migration](#11-files-saving-and-migration)
12. [Milestones](#12-milestones)
13. [Testing](#13-testing)
14. [Open questions](#14-open-questions)
15. [Sources](#15-sources)

---

## 1. Goals

- **One program for many game shows.** "Jeopardy Builder" becomes **Brainrot Games Maker**. A game is a list of
  rounds, and each round picks a **mode**: *Jeopardy board*, *Final Jeopardy*, or the new *RPG* mode. More modes
  can be added later without touching the others.
- **The existing features become a shared toolset** that every mode uses: players and scores, slides and the slide
  editor, media, wheels, dice, the roll-off, timers, sounds, pop-up overlays, the score log with undo, the audience
  window and the theme.
- **RPG mode** hosts the kind of improvised RPG that Magic The Noah runs:
  - The host builds a world of **screens**, like Legend of Zelda's flip-screens, arranged on **maps**. There is one
    primary map of connected screens, plus any number of maps that aren't connected to it (dungeons, shops,
    interiors, a "Shadow Realm").
  - Screens are slides with objects that have a **class**: doorway, a pile of tokens, NPC, shop, hazard, and so on.
  - Players have **avatars** that the host moves around.
  - The game can use host-defined **character sheets** (stats), **tokens** (anything someone has a count of: gold,
    HP, potions, a sword) and **shops**. All of these are optional, because the game is mostly roleplay. (Counters,
    currency and items were separate at first; they are one thing now, tokens: `docs/TOKENS-SPEC.md`.)
- **The rule of funny.** Nothing happens without the host, and the host can override anything at any time: teleport
  anyone anywhere, edit any number, make up a token, add an object mid-show, rewrite a price, or undo.
- **The host is the only operator.** Players talk over voice or chat. There are two windows, as today: host controls,
  and the audience view that OBS or Discord captures. A player-facing view is out of scope.

## 2. Decisions so far

These are the answers to the questions asked while writing this spec.

| Topic | Decision |
|---|---|
| Party | Players **can split up** across screens. By default the host moves the whole party together. |
| Character sheet | **Host-defined fields** per game (e.g. HP, Gold, Mana, "Vibes", free text). Numbers (tokens) can show as numbers, bars or hearts. No rules are enforced. |
| Map for the audience | **The host chooses per map**: fully visible, or only discovered screens. The map can also **show which directions are open without revealing where they lead**. |
| Score and tokens | **Separate.** Jeopardy points stay the game score and gold is a token of its own, but the host can convert between them at any time. A shop charges points or whichever token its author picks. |
| Object triggers | Objects can trigger **wheels and dice**, **question/clue slides**, **sounds, videos and pop-up slides**, and **token and stat changes**. |
| Avatars | An **image per player**, a **fallback disc** (colored circle with initials), and **worn gear shown on the avatar**. |
| Operators | **Host only**, with two windows. |
| Rename | **Keep everything working**: old `.jbr` packs and exported HTML files still open; the desktop app carries its autosave, media and settings over from the old folders. New packs use **`.brainrot`**. |
| Mode name | The map-based mode is called **RPG** (`mode: 'rpg'`). |
| Next mode | A **Board game** mode (Magic The Noah's spin-to-move loop) comes **next after RPG** (§7.13). |
| Old games with Final Jeopardy switched off | **Dropped** on upgrade. |
| Player info on stream | **A stats strip always, plus a full player sheet the host pops up on demand.** (Since one plates model the strip is the plates drawn as cards: `docs/CONSOLIDATION-SPEC.md` Area F.) |
| Big shows | Past 12 players, the strip shows **only the focused party**. The scoreboard overlay shows everyone. |
| Music | Map and screen music **cross-fades**. The same track carries on without restarting. |
| Player view | **Out of scope.** Host-only for good, so nothing is designed for a player-facing view. |
| Logo | **New icon and wordmark made for the rename**, in the app's current colors (it can be swapped later). |

## 3. Research summary

The full notes and links are in §15. What shaped this spec:

**Magic The Noah.** Sources: fan wikis, TV Tropes and social posts. They were read through search snippets only,
because video pages couldn't be opened from the research environment.

- **He builds his games in Google Slides**, and sometimes Canva, not Google Sheets. Each space, zone or screen is a
  slide. He drags player pieces around and jumps between slides. That is the model this spec follows: a screen is a
  slide.
- He is a former Magic: The Gathering YouTuber who has run game shows since October 2022. His first show was a
  Jeopardy-style trivia game, the same starting point as this program.
- Guests are usually 3 YouTubers on Discord voice. One show had 32 players and ran for 3 h 44 min, so the player list
  and the HUD must scale.
- **Randomness is almost all wheels:** a d20 wheel, a Good Wheel, a Bad Wheel, a Shadow Wheel, and wheels for
  particular zones ("Unfortunately, you get to spin the Bad Wheel now"). The existing wheels, with per-spin editing and
  the player wheel, already cover most of this.
- **Gold is the currency.** Starting gold can depend on a player's character (e.g. "all mammals start with 4 gold").
  Board spaces give or take gold, or send you to a wheel. **Shops** sell items (e.g. Flamingos at 12g, needed to win).
- **The Shadow Realm** is a recurring zone that isn't on the main board. It is hard to escape and has its own shop,
  **which shares its stock with the main shop**. This is the "disconnected map" case, and shops need shared stock.
- **Combat** compares a "power" number (Goblin 1, Wolf 2, Slime 3 and +2 each time it wins, Dragon 100) against the
  player plus a spin. Monsters need editable stats that can change mid-game.
- **Hidden rules and a host who lies.** Win conditions are often secret, and rules are discovered by trial and error.
  The host needs host-only notes and hidden objects, and must be able to change anything live.
- **Other formats he runs** could become modes later (§14): board-game loops, a memory game, a drawing game, and
  games where players add the rules.

**Virtual tabletops (VTTs), Zelda-style editors, and live-show tooling.** Patterns worth borrowing:

- **Owlbear Rodeo.** An object's type decides its stacking layer and who can interact with it. The host never manages
  layers. This is our "class" idea. Owlbear also shows that simple beats powerful for improvised play.
- **Roll20.** A "Players" ribbon moves the whole party to a page. "Regroup" pulls everyone back. Individual players
  can be dragged to other pages. Its GM layer is shown to the GM only. Explorer mode shows visited areas in grey.
- **Foundry VTT.** A GM can preview a scene before switching players to it. "Pull to scene." The Monk's Active Tiles
  module fires actions when a token steps on a tile. The Item Piles module adds shops with stock and prices. Foundry is
  also the warning: rules engines and compendiums are too much for an improv show.
- **NES Zelda.** The overworld is a 16×8 grid of screens addressed by (column, row). Caves and stairs warp to separate
  interiors. Dungeon maps have three knowledge states: unknown, known-but-unvisited, and visited. The "Map" item
  reveals everything.
- **ZQuest Classic, RPG Maker, Bitsy, LDtk and Tiled:**
  - Neighbors come from grid position, and only warps and doorways are stored.
  - Exits can be one-way or two-way, with transitions (fade, wipe) and lock conditions.
  - Bitsy treats an item as a simple counter.
  - A world view shows every screen as a thumbnail laid out on the grid.
- **Live-show practice:**
  - Keep the host's preview separate from what's on air, as in OBS Studio Mode.
  - Have a panic "cover" key.
  - Keep hidden things hidden in every audience rendering path.
  - Make hotkeys Stream Deck friendly.
  - Undo everything.
  - Never fire a trigger without the host.

## 4. The rename

### 4.1 Names

| Thing | Today | New |
|---|---|---|
| Product name (window titles, About, README, player home) | Jeopardy Builder | **Brainrot Games Maker** |
| GitHub repo | `vampiricwulf/Jeopardy-Builder-Brainrot` | `vampiricwulf/Brainrot-Game-Maker` (rename in GitHub settings; GitHub redirects the old URLs) |
| npm package | `jeopardy-builder-brainrot` | `brainrot-games-maker` |
| Single-file app download | `jeopardy-builder.html` | `brainrot-games-maker.html` |
| Desktop exe | `jeopardy-builder-portable.exe` | `brainrot-games-maker-portable.exe` |
| Tauri `productName` / crate name | Jeopardy Builder / `jeopardy-builder` | Brainrot Games Maker / `brainrot-games-maker` |
| Tauri identifier (sets the data folders) | `com.jeopardybuilder.brainrot` | `com.brainrotgames.maker` (see §4.3) |
| Game pack extension | `.jbr` | **`.brainrot`**, with `.jbr` still opened forever |
| Clipboard type for slide items | `application/x-jeopardy-slide-items` | `application/x-brainrot-slide-items`; the old one is still read |
| Default round names | "Jeopardy!", "Double Jeopardy!", "Final Jeopardy!" | Unchanged: they name the Jeopardy modes, not the program |
| App icon | "Jeopardy" artwork | A new icon and wordmark in the app's current colors |

The Jeopardy modes keep their Jeopardy wording. Only the program's own name changes.

### 4.2 Things that are *not* renamed, because they are inside users' data

- **The uploaded-font prefix `jb-`.** Games store family names like `'jb-1a2b3c4d', sans-serif` in their text boxes.
  The prefix stays, and a comment explains why.
- **IndexedDB keys** (`editorDraft`, `playSession`, `playSession:player:<id>`, `media:<id>`) and the idb-keyval
  database name. They aren't Jeopardy-named, so they stay.
- **localStorage keys** `jb.audioOutput` and `jb.dataNoticeSeen` stay. They are internal names.
- **The embedded-pack element id `jb-pack`** in exported HTML stays, so a newer build can still read old exports and
  old exports keep working.

Safe to rename, because they only exist while the app runs:

- the sync channel name;
- the Web Lock name;
- the window names `jb-audience` and `jb-media`.

The one exception is the Web Lock. For one release, the lock is also taken under its old name, so an old copy open
at the same time can't prune the new copy's media.

### 4.3 Moving the desktop app's data folders

Changing the Tauri identifier changes both folders the app writes to:

- `%LOCALAPPDATA%\<identifier>`: WebView2's data, which holds the autosave, games in progress and media;
- `%APPDATA%\<identifier>`: the Discord audio fix's files.

The app origin (`http://tauri.localhost`) doesn't depend on the identifier, so copying the WebView2 folder carries
all stored data across. On startup, before any window is created:

1. If the new data folder doesn't exist and the old one does, **move** the old folder to the new path. A rename works
   on the same drive. If it fails, copy the folder and then delete the old one. Do the same for the settings folder.
2. A `migrated-from` note is written into the new folder, so the move is never repeated or reversed.
3. If the old folder can't be removed (for example, an old copy is still running), the app remembers it and retries
   on later starts. This keeps the "no residual folders" promise from the About dialog.
4. The About dialog lists the new folders. If a leftover old folder still exists, it shows it with an **Open folder**
   button and a note that it can be deleted.
5. The first start after the move shows a one-time notice: "Brainrot Games Maker moved your data from the old
   Jeopardy Builder folder."

The browser single-file app has no folders:

- In Chromium, every `file://` page shares one origin, so renaming the downloaded HTML file keeps the autosave.
- Firefox may scope `file://` storage more narrowly. This needs checking before release; if it does, the release notes
  should say to open a saved pack.

### 4.4 Code and repo

- **Repo rename:** done by the owner in GitHub → Settings → General → Repository name. GitHub redirects old links
  and git remotes. The app's `REPO_URL`, the README links and the desktop `open_link` allow-list all switch to the
  new URL, and the allow-list also accepts the old one.
- **CI:** artifact and release names change as in §4.1. The Latest release notes say once that the program was
  renamed.
- **In-app text:** every "Jeopardy Builder" string becomes "Brainrot Games Maker". The `PlayerHome` logo "JEOPARDY!"
  becomes the game's own title, with a Brainrot Games Maker footer.

## 5. Architecture: a toolset plus round modes

### 5.1 The toolset (shared by every mode)

Already mode-agnostic today:

- **Players:** name, color, and now an avatar (§7.6). Add, remove and restore mid-game.
- **Score:** `scoreLog`, batched undo/redo, manual edits, clamping, the points symbol (`currencySymbol`).
- **Slides:** `SlideView`, `SlideEditor`, layers, the image editor, entrance animations, media playback, embeds.
- **Media:** library, links, packs, pruning.
- **Wheels, dice and roll-off:** presets, the player wheel, per-spin edits, the roll log.
- **Live state:** timer, score pops, sound cues, tool overlays, the scoreboard overlay.
- **Windows:** audience window, sync, audio output, the Discord audio fix.
- **Screens:** the theme's plates and fonts, the end screen, ties and rematch.

New tools that every mode can use (built for RPG mode, but not tied to it):

- **Tokens and stats:** host-defined player fields (§7.7). A Jeopardy game can use them too (e.g. "lives").
- **Tokens held like things** (§7.8): spent, worn, one of a kind, picked up and dropped.
- **Pop-up slide:** show any slide full-screen over whatever is on air, then close it and return. This is how a sign,
  an NPC's dialogue or a surprise is shown.
- **Action runner:** runs a list of actions (§7.10), always shown to the host first. Wheel and dice score effects
  are actions too: a slice's or face's When it lands list holds its Score actions as cards the host confirms, and
  any other list's Score button can put up the same card (§7.10).
- **Global action log:** one undo/redo history for everything the host does in play (§9.5).
- **Cover:** a panic key that puts a cover card over the audience view (§9.6).

### 5.2 Round modes

```ts
type RoundMode = 'board' | 'final' | 'rpg' | 'boardgame';   // boardgame: §7.13

interface RoundBase {
  id: Id;
  name: string;               // e.g. "Jeopardy!", "The Swamp"
  mode: RoundMode;
  intro?: RoundIntro;          // title card (all modes); board-only steps live on the board round
  hostNotes?: string;
}
type Round = BoardRound | FinalRound | RpgRound;
```

Each mode is a module that registers the same set of parts. The rest of the app never branches on the mode itself.

```ts
interface ModeModule<R extends Round, S> {
  mode: RoundMode;
  label: string;                                   // "Jeopardy board", "Final Jeopardy", "RPG"
  newRound(game: Game): R;
  newState(game: Game, round: R, session: Session): S;   // runtime state, kept per round in the session
  // Editor
  Editor: Component<{ round: R }>;
  validate(game: Game, round: R): Problem[];
  slides(round: R): Slide[];                       // for media usage, "Use this style elsewhere", search
  mediaRefs(round: R): Id[];                       // media not inside slides (tile images, avatars, map icons…)
  // Play
  AudienceView: Component<{ game; session; round: R; state: S; live; role }>;
  HostPanel: Component<{ game; session; round: R; state: S }>;
  HostInfo?: Component;                           // host-only preview in dual mode (e.g. the answer)
  onKey?(e: KeyboardEvent, ctx): boolean;          // mode keys; true = handled
  stageAct?(action: StageAction, ctx): void;       // clicks on the stage
  scoreReason?(ctx): string;                       // "Memes $400", "Shop: Flamingo"
  onEnter?(ctx): void; onLeave?(ctx): void;        // round intro, music, etc.
  rebase?(state: S, round: R): S;                  // re-point saved state after the game was edited
}
```

`AudienceView.svelte` keeps the shared layers: tool overlays, timer, score pops, sound cue, confetti, the cover, and
the pop-up slide. Underneath them it renders the current round's mode view. `HostPanel.svelte` works the same way:
the shared rows (players, award, undo, tools, media, nav) wrap the current mode's panel.

### 5.3 Session

```ts
interface Session {
  gameId: Id;
  players: Player[]; removedPlayers?: ...;         // unchanged
  scoreLog: ScoreEvent[]; redoStack: Id[];         // unchanged (score only)
  actionLog?: ActionEvent[]; actionRedo?: Id[];    // everything else the host does (§9.5)
  rollLog?: RollEvent[]; removedSegments?: ...;    // unchanged
  currentRound: number;                            // index into game.rounds
  phase: 'round' | 'end';                          // mode sub-states move into modeState
  introducedRounds?: number[];
  rounds: Record<Id, unknown>;                     // modeState per round id (board: used tiles, open clue, DD…)
  worlds?: Record<Id, WorldState>;                 // RPG state per world, shared by every round that uses it
  stats?: Record<Id /*player*/, Record<Id /*field*/, StatValue>>;  // every token's count and stat's value
  worn?: Record<Id /*player*/, Record<Id /*token*/, number>>;     // how many of a token they wear
  madeUp?: StatField[];                            // tokens made up mid-show (this show only)
  shown?: Record<Id /*token*/, boolean>;           // 👁 Show on the plates / Hide from the plates, this show
  // (inventories and granted: before tokens; migrateSession makes them counts)
  currentPickerId?: Id;
  tiebreaker?: { revealed: boolean } | null;       // end-screen tiebreaker (§6.3)
  coWinners?: boolean;
}
```

- A **ScoreEvent** gains an optional `source: {round: Id; ref?: string}` in place of `clueId`. The old `clueId`
  still loads.
- **Tokens and stats live at game level,** not per round. A Jeopardy round in the middle of an adventure
  doesn't reset anyone's HP.

### 5.4 Round order and navigation

- The editor's nav lists rounds in play order with a mode icon: 🟦 board, 🏆 Final, 🗺️ RPG, ♟️ board game, 📽️
  slides (`src/lib/modes.ts`; each icon means its mode only, so 🖼️ stays for pictures and 🖼️ Media). Rounds can be
  reordered, duplicated, and have their mode chosen when created (§8.1).
- In play, **RoundNav** moves to the previous or next round. The **round picker** lets the host jump to any round,
  because the rule of funny allows playing out of order. Leaving a round keeps its state, so coming back resumes it.
- The end screen comes after the last round. It still offers "Back to <last round>".

## 6. Round modes: Jeopardy board and Final Jeopardy

### 6.1 Board ("Jeopardy board")

- This is today's `Round`, unchanged: categories, clues, values, Daily Doubles, decor, round intro steps, wheel/dice
  tiles, tile faces.
- Its runtime state moves from `Session` into `session.rounds[roundId]`: `used`, `lastClosed`, `currentClue`,
  `revealed`, `dd`, the intro stage, and the open clue.
- A `ClueRef` holds the clue id plus indices, so edits between sessions still resolve.
- Everything in `SPEC.md` §6.1–6.3 and §6.5 still applies.

### 6.2 Final ("Final Jeopardy")

- Today's `game.final` becomes a round with `mode: 'final'`: name, category, question and answer slides, think time,
  and "players with $0 or less can play".
- It can go **anywhere in the round list and appear more than once**, e.g. a mid-game wager round.
- A wager question in the middle of a board is a tile instead, of the Type 💰 Everyone wagers (`SPEC.md` §6.4, "An Everyone wagers tile").
- Its state (wagers, order, shown, results, step) moves into `session.rounds[roundId]`.
- Its host controls, keys (N, C/X) and audience screens are today's, unchanged.
- The "Final is off" toggle disappears. To skip it, the round is removed or not added.

### 6.3 Tiebreaker

The tiebreaker stays an **end-screen tool**: an optional question and answer at game level (`game.tiebreaker`).
Ties only matter at the end.

### 6.4 Round rules (Forge Phase 1)

A round can override some of ⚖ Game rules for itself (`RoundRules`, all optional; one editor component,
`RoundRulesFields.svelte`, the fold ⚖ This round's rules on the round's page). Left out, a field goes by the game's
rules, so an old game plays as before:

| Field | Board | Slides | RPG | Board game | Final |
|---|---|---|---|---|---|
| `missesFree` (a miss costs nothing: `rules.ts`) | yes | – | yes | yes | yes |
| `placement` (🏅 Rank's points: `rank.ts`) | yes | yes | yes | yes | – |
| `headline` (the token that's the plates' big number) | yes | yes | yes | yes | – |
| `picker` (who picks next: `picker.ts`) | yes | – | – | – | – |
| `nonPositive` (players at 0 or less play the Final, or sit it out) | – | – | – | – | yes |

The game-wide ones are `GameSettings.missesFree`, `placement`, `finalClassic` (players at $0 or less sit out every
Final without its own `nonPositive`) and `picker` (⚖ Who picks next for every board without its own; left out,
whoever scores). Older games' `pickerFollowsAward` (false: 'stay') and a Final's `allowNonPositive` (false: 'sit')
load into them. Their words in a line (a round's fold, the ⚖ button's tooltip mid-game, the notes in ⚖ Game rules
beside a rule the round being played sets otherwise) are `rulesgist.ts`'s. `repairGame` drops a value it doesn't know and a field a round's kind can't have.

## 7. Round mode: RPG (the map game)

### 7.1 Concepts

| Term | Meaning |
|---|---|
| **World** | A self-contained adventure: maps, screens and their objects (the tokens, stats and shops it uses are the game's). Stored at game level (`game.worlds`), so several rounds can share one world. Example: an RPG round, then a Jeopardy break, then back to the adventure, with everything where it was left. |
| **RPG round** | A round in `rpg` mode. It points at a world and says where the party starts (or continues from). Its rule **Players take turns** (`turns`) gives it turns, as a board game has: whose turn it is (the picker, in seat order) is on the stage, the blue button is Next turn ▶, and dice, shops and "Host picks who" start on them. |
| **Map** | A grid of screens. Each world has one **primary map** and any number of **other maps** (dungeons, shops, interiors, the Shadow Realm). They are usually unconnected, and doorways link them. A map can be one screen (a shop interior). |
| **Screen** | One cell of a map: a slide (background plus elements) with classes on its objects. It is what the audience sees when the party is there. |
| **Object** | A slide element with an optional **class** (doorway, a pile of tokens, NPC…) and class data. Plain elements are scenery. |
| **Avatar** | A player's picture on a screen: image or fallback disc, nameplate, worn gear. |
| **Party** | Players who move together. By default that is everyone. The host can split and regroup at any time. |
| **Focus** | The screen the audience is shown. |

### 7.2 Worlds, maps and screens

```ts
interface World {
  id: Id; name: string;
  maps: WorldMap[];                  // maps[0] is the primary map
  // (Planned here as the world's own: tokens (§7.7–7.8), shops (§7.9) and stat fields are the game's, game.statFields
  //  and game.shops, so every round shares them. Items were a catalog of their own until they became tokens.)
  settings: WorldSettings;
}
interface WorldMap {
  id: Id; name: string;              // "Overworld", "Goblin Cave", "Shadow Realm"
  kind: 'primary' | 'area';
  cols: number; rows: number;        // grid size; screens can leave cells empty
  screens: Screen[];
  audience: {
    visibility: 'full' | 'discovered' | 'hidden';   // per-map choice (decision in §2)
    showExits: 'none' | 'arrows' | 'arrows+unknown'; // open directions without revealing destinations
    style: 'thumbnails' | 'tiles';   // screen snapshots, or colored tiles with names and icons
  };
  transition: 'slide' | 'fade' | 'cut';   // default screen-to-screen transition on this map
  music?: Id;                        // optional looping background sound; cross-fades when it changes
}
interface Screen {
  id: Id; name: string;              // shown to the host; to the audience only if chosen
  col: number; row: number;
  slide: Slide;                      // background + elements (objects)
  exits?: Partial<Record<Dir8, ExitRule>>; // overrides of the grid-derived neighbors
  hostNotes?: string;
  tint?: string; icon?: Id;          // how the screen looks on a 'tiles' map
  music?: Id;                        // overrides the map's music
}
type Dir8 = 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w' | 'nw';
type ExitRule =
  | { kind: 'open' }                                  // the grid neighbor (the default when one exists)
  | { kind: 'blocked'; note?: string }                // e.g. a wall; the button shows as blocked
  | { kind: 'warp'; to: ScreenRef; arrive?: Dir8 | 'spawn'; oneWay?: boolean; transition?: Transition };
interface ScreenRef { map: Id; screen: Id }
```

- **Neighbors come from the grid.** The screen at (col+1, row) is east, (col+1, row+1) is south-east, and so on.
  Only the exceptions are stored: a blocked side, or a side that leads somewhere else (a Side Warp).
- **Diagonals:** each map chooses whether diagonal moves are available: always, only where set, or never. The default
  is "only where both sides aren't blocked". On a map without them, a diagonal key (and the pad's tooltip) says
  diagonal moves are off there.
- **Wrapping edges** (for a Lost Woods effect) are a per-map option.

### 7.3 Object classes

Every slide element gains two optional fields:

```ts
interface ElementBase {
  // ...existing fields...
  name?: string;              // "Old Man", "Locked door" (also improves the Layers panel)
  role?: ObjectRole;          // class + class data; absent = scenery
  hidden?: boolean;           // hidden from the audience until revealed (host sees it ghosted); stored as `secret`
  cover?: { look: 'card' | 'blur'; label?; color? };  // 🙈 Hidden in play's look on a screen (no cover: gone); kept only
                              // with `secret`, which an older version reads as gone. The editor's select (ObjectPanel,
                              // and the screen menu's 🙈 Hidden in play ▸): Not hidden · Under a numbered card · Blurred
                              // · Gone. Viewers see a card (its words, else its number among the screen's carded
                              // objects as made) or a blur in its place (rpg.ts screenStage), no name, no stats bubble.
  hostNotes?: string;         // never shown on air
}
type ObjectRole =
  | { class: 'doorway'; locked?: boolean; actions?: Action[] }            // where it leads: a 🚪 Go to a screen entry
      // in actions, each one a way through (told by the kind: nothing stored marks it). An older file's `to` and
      // `arrive` load as the list's first entry, `<id>-go`, for the party here (MERGES-3-SPEC §D.3). Planned and not
      // built: oneWay, a lock's note or needed item, a transition of its own.
  | { class: 'item'; item?: Id /*token*/; qty: number; nothing?: true; actions?: Action[] }  // 💠 Tokens: a pile
      // (10 Gold, a Potion; no token: one made up, named after the object; `nothing`: an old gold pile that gave
      //  nothing). The old class 'currency' { field, amount } loads as one of these (tokens spec §7)
  | { class: 'npc'; stats?: StatValues; actions?: Action[] }               // its 💬 Talk and 🛒 Shop are entries in actions
  | { class: 'shop'; actions?: Action[] }                                   // counter, sign or shopkeeper: a 🛒 Open a shop entry
      // (An older file's `dialogue` and `shop` load as the list's first entries: 💬 Talk, a popup with `talk`, then
      //  🛒 Open a shop.)
  | { class: 'hazard'; actions: Action[] }                                  // trap, pit, Bad Wheel space
  | { class: 'interactable'; label?: string; actions: Action[] }            // anything the host wants a button on
  | { class: 'spawn'; label?: string }                                      // where arriving players stand (invisible in play)
  | { class: 'blocker' };                                                   // marks areas avatars shouldn't be dropped on
```

- **The class decides behavior, not layering.** The host still stacks objects freely. Each class has a default
  stacking band: scenery lowest, then objects, then avatars, then pop-ups.
- **What a class does in play:** clicking an object in the host view opens its **action card**: a short list of
  buttons made from its class and its `actions`. Examples:
  - a doorway: "🚪 Go through (party)" and, with players picked on the card, "🚪 Only Ann"; then "🔒 Lock". Its ways
    through are its 🚪 Go to a screen entries, first on the card whatever their place in the list: with two or more,
    each says where ("🚪 Go through to Cave (party)"), and one whose Who isn't the party is one button for them
    ("🚪 Go through (Ann & Bob)"). A locked door asks on each, inside the card; each plays the Doorway sound and closes
    the card. ▶ Run all leaves them out. With none, Go through says "This doorway leads nowhere yet";
  - a pile of tokens: "Pick up" (respecting the token's max; what's left stays as the pile's remainder; a pile of a
    game's or an opponent's token, such as an old gold pile for the Pot, adds to that one value);
  - an NPC: "💬 Talk" and "🛒 Shop" (entries in its Buttons list: reordered, copied or deleted like any other; a
    character can open more than one shop), "Edit stats". "Run all" runs every entry but those two.
  - Nothing runs until a button is pressed (§7.10).
- **Hotspots:** a new invisible element kind, `region`, is a rectangle or polygon with a class. It turns part of a
  background picture into a doorway or shop without drawing anything. The host sees it outlined. The audience never
  sees it.
- **Drawn objects:** a new `path` element kind (freehand pen and polygon, with fill and stroke) is added to the slide
  editor's toolbar. It reuses the image editor's stroke code. The host can draw a quick monster, arrow or wall and
  give it a class.
- **Runtime changes never touch the authored slide.** "Taken", "opened", "hidden", "moved" and "text changed" are
  stored in the world state as per-object overrides (§7.5). Reset screen, or starting a new game, puts everything
  back.

### 7.4 Round setup

```ts
interface RpgRound extends RoundBase {
  mode: 'rpg';
  world: Id;
  start: 'continue' | { at: ScreenRef; spawn?: Id };   // continue = wherever players were in this world
  showMapOnStart?: boolean;
  intro?: RoundIntro;                                  // title card, then the first screen
}
```

### 7.5 World state in play

```ts
interface WorldState {
  positions: Record<Id /*player*/, { at: ScreenRef; x: number; y: number; hidden?: boolean }>;
  parties: { id: Id; name: string; members: Id[]; color?: string }[];   // default: one party with everyone
  focus: { kind: 'screen'; at: ScreenRef } | { kind: 'party'; party: Id } | { kind: 'split'; views: ScreenRef[] };
  preview?: ScreenRef;                                // host-only preview (§9.2)
  knowledge: Record<Id /*screen*/, 'visited'>;        // stood on (names the screen); on the viewers' map or not is
                                                      // Session.reveals' `screen:<world>/<id>` (a 'discovered' entry is legacy)
  inReveals?: true;                                   // this world's map is in Session.reveals (older shows are moved over)
  objects: Record<Id /*element*/, ObjectOverride>;     // taken, moved, relabeled, stats, locked… (shown or hidden: Session.reveals)
  added: Record<Id /*screen*/, SlideElement[]>;       // objects the host dropped in live (improvised)
  stock: Record<Id /*shop or pool*/, Record<Id /*token*/, number | 'infinite'>>;
  mapShown: boolean;                                  // map overlay on the audience view
}
```

**Moving:**

- **8-way pad:** the host panel has an arrow pad (↖ ↑ ↗ ← → ↙ ↓ ↘). Each button reads its exit:
  - an **open** exit lights up and shows the destination name to the host;
  - a **blocked** exit is dimmed, with its note on hover;
  - a **warp** shows its target.
- **Keyboard:** numpad 1–9, or Q W E / A D / Z X C. The keys work while the pad has focus, or at any time with a
  modifier (§9.4).
- **Map click:** click any screen on the host's map to move the selected party there. **Teleport** is allowed
  anywhere, including unconnected maps and screens with no path to them.
- **Doorway:** "Go through" on a doorway's action card (one per way through: each 🚪 Go to a screen in its list).
- **Who moves:** the selected party (the default is everyone). Select avatars (click or Shift+click on the stage, or
  the party chips) and press "Split" to form a new party. **Regroup** (key G) brings everyone to the focused screen.

**Arriving:**

- **Side move:** avatars enter from the opposite edge, keeping their relative spacing.
- **Doorway**, or any 🚪 Go to a screen: avatars arrive at its Arrive at (an object on that screen), else at the
  screen's first spawn point, else in the middle.
- Avatars are fanned out so they don't overlap, and they avoid `blocker` regions. Where there's room, they also stand
  clear of objects with a class (characters, piles of tokens, doorways…; not zones), so viewers see them and clicks reach them:
  not of the object they arrive at, nor of one viewers can't see yet (stepping around it would give it away).
- The screen becomes **visited**. Its open neighbors become **discovered** if the map is set to reveal adjacent
  screens.

**Placing:** in the host view, avatars can be dragged anywhere on the screen. The audience follows live. There is no
grid snapping: the rule of funny.

**Transitions:**

- **Slide:** a flip-screen scroll in the direction of travel.
- **Fade**, or a straight **cut**.
- Pop-ups, wheels and the timer stay on top during a transition.

**Focus:**

- The audience normally follows the **active party**.
- With a split party, the host switches focus with the party chips, or chooses **split view**, which shows 2–4
  screens side by side, each labeled with its party.

### 7.6 Avatars

```ts
interface PlayerTemplate {                 // existing: id, name, color
  avatar?: { image?: Id; scale?: number; flip?: boolean };
}
interface Avatar {                         // how the avatar is drawn in play
  image: Id | null;                        // null = fallback disc: a colored circle with initials
  nameplate: 'always' | 'hover-host' | 'never';
  worn: StatField[];                       // the tokens they wear show on the avatar (§7.8; tokens.ts wornTokens)
}
```

- Avatars are set with the players on the **▶ Play** pre-game screen: an image or GIF per player, with the player color as the nameplate and
  ring.
- **Fallback disc:** a colored circle with the player's initials in a readable text color.
- **Worn gear:** a token that can be worn (`wearable`) has a slot (head, hand, body or "badge"), an optional image and
  a place, size and turn set in its worn look. While worn it shows on the avatar at that slot's anchor; with no image,
  as a small badge next to the avatar.
- **The host can:**
  - resize or flip an avatar;
  - set its status: normal, "down" (grey, rotated) or hidden;
  - give it a temporary label ("🐸 cursed").
- **Also on avatars:**
  - Score pops and stat changes float up from the avatar.
  - The **player wheel** and the **roll-off** also work in RPG rounds.

### 7.7 Character sheets: tokens and stats

Counters, currency and items were planned as three things (a stat, a currency tick on a stat, an item catalog with
inventories). They are **one thing now, a token**: anything someone has a count of (🎟 Tickets, ❤ Lives, 🪙 Gold, the
🏦 Pot, 👹 Boss HP, a 🧪 Potion, a ⛑ Helmet, a ⚔ Sword, 🍄 Mario). Every number `StatField` is a token. A **stat** is
text, Yes/no or tags: it describes a player and is never spent. `docs/TOKENS-SPEC.md` is the build spec.

```ts
interface StatField {
  id: Id; name: string;                    // "HP", "Gold", "Potion", "Vibes", "Class"
  type: 'number' | 'text' | 'checkbox' | 'tags';   // 'number' is a token, the rest are stats
  // tokens:
  min?: number; max?: number; start?: number;
  display?: 'counter' | 'bar' | 'hearts';  // Shown as: a number, a bar or hearts
  symbol?: string;                         // the emoji or "$" before the number
  // all:
  audience: 'sheet' | 'holder' | 'hidden'; // Everyone, 🔒 Only its holder (their phone and the host), 🔒 Host only
                                           //   (a saved one with none, or one the app doesn't know, loads host
                                           //   only; a game saved before one plates model had 'hud', Everyone on
                                           //   the stats strip: it loads as 'sheet', Game.platesVersion)
  color?: string;                          // none: red for a bar or hearts, white for a number (the editor's swatch too)
  owner?: 'game' | 'opponent';             // one value for the whole game, or an opponent's (a boss's HP); left out:
                                           //   each player or team has their own
  opponent?: string;                       // the opponent's name
  neverDown?: true;                        // judging and rules never lower it; spending, shops, a drag, ⇄ Convert
                                           //   and the host's own −/+ still do
  onPlates?: true;                         // on the plates in every round with no choice of its own (never a 🔒
                                           //   one): numbers and Yes/no on a board's thin plates, text and tags too
                                           //   on RPG and board game rounds' cards
  // tokens only, and only each player's own (a game's or an opponent's has none but the picture, words and notes):
  icon?: Id;                               // a picture
  description?: string; hostNotes?: string;
  price?: number;                          // its price in any shop, counted in whatever that shop charges
  wearable?: Wearable;                     // it can be worn, and how it looks on the avatar (§7.6)
  onUse?: Action[];                        // "Spending one does…" (▶ Spend, always confirmed)
  spendCost?: number;                      // how many one spend costs (left out: 1); 0: kept when spent (▶ Use)
  unique?: true;                           // one of a kind: one in the whole game
}
```

- **Defined per game** in **💠 Tokens & stats**, so every round (and every world) shares them. There are no built-in
  ones: **＋ Add a token** offers presets, 🎟 Tickets (on the plates), 🪙 Gold, ❤ Lives (hearts, on the plates), ❤ HP
  (a bar, 0–10), 💪 Power, 🧪 Potion, ⛑ Helmet and ⚔ Sword (worn), 🍄 Character (one of a kind, with a picture),
  🏦 Pot (the game's) and 👹 Boss HP (an opponent's). **＋ Add a stat** (Text, Yes/no, Tags) comes after, then the
  plates and the shops. In a game with an RPG or board game round, 🪙 Gold, ❤ HP, 💪 Power and 🏷 Status come ticked On
  the plates (the cards showed them). Tokens import and export as a CSV (an older item CSV still imports).
- **A token's row**: its picture or emoji, name, whose it is (each player or team, the game, or an opponent with its
  name), Start, **Shows** (Everyone · 🔒 Only its holder · 🔒 Host only; a game's or an opponent's: Everyone · 🔒 Host
  only) and **On the plates** (a 🔒 one never is; a stat's too, text and tags for the cards). Its
  **▸ More** holds Min, Max, Shown as, Color, Price, Never goes down from play, One of a kind, Spending one does… (an
  action list), Kept when spent or Spending uses N, Worn on (a slot) and the worn look, Description and Host notes;
  folded, it lists what it holds. Fields a game's or an opponent's token can't have (worn, spent, sold, one of a kind:
  TOKENS-SPEC §3) are not shown, and loading strips them. Who sees it is set through `visibility.ts` (`setStatShows`),
  each change one editor step. A new kind drops what that kind can't have, and a new owner drops the opponent's name
  (unless it's an opponent) and any shop charging it, as loading would.
- **Starting values** are set per field (Start: every player starts there), and per player on the ▶ Play screen's
  👥 Players, like "all mammals start with 4 gold": ± Starting values (± Start scores in a game with no tokens or stats
  of players' own) shows each player's start score and, under their row, their own starting values (blank: the
  field's Start, its grey hint). They're kept with the game (the editor's copy too, one undoable step each), unlike the
  start scores, which are for tonight only ("Start score (tonight)"). A sample
  player nobody renamed isn't kept, so it has none (its row says to rename it first). In one window that screen is on
  stream and leaves out a 🔒 one; its per-player starting values are set in 💠 Tokens & stats › 🔒 Host-only starting
  values instead.
- **Plates**, a block after the stats: **The plates show** (`GameSettings.plates`: the tokens and stats ticked On the
  plates, or 'none', nothing but the score, RPG and board game rounds' cards too), the ones on the plates as chips (a
  game's or an opponent's "its own plate"), the rounds with their own choice ("Own choice in ⚖ This round’s rules:
  Dungeon (❤ HP, 🪙 Gold) · Final (nothing but the score)", `data-plates-rounds`), and the rounds whose ⚖ This round's
  rules make a token the big number instead of the score. 🎨 Theme › Plates says that what they show is set here, and
  per round in ⚖ This round's rules › **The plates show** (`RoundRules.plates`: As 💠 Tokens & stats says, Nothing but
  the score, or Only these, ticked one by one). There is no game-wide big number.
- **In play:**
  - Every token and stat is editable on the player's card in 👥 Players: a row of token chips (picture or emoji, the
    count, or ✔ / — for a one-of-a-kind one, − and ＋), each chip's menu holding ▶ Spend 1 (▶ Use for kept gear),
    Wear / Take off, Give to Bob (one per player), ⬇ Drop here (map rounds), Set… and 👁 Show on the plates / Hide from
    the plates (§7.8). **＋ Token…** gives one from the game's list or makes one up for this show only (`Session.madeUp`).
  - Bars and hearts animate. Every change is one step in the action log and can be undone.
  - A game's or an opponent's token (`owner`) has one value, kept in `Session.stats['*']`: a change for any player is
    the value everyone sees, and a button on one needs nobody picked. `neverDown`: judging and rules never lower it
    (the button says so and takes no step); spending, a shop, a drag, ⇄ Convert and the host's −/+ still do.
  - In one window, a 🔒 token's button, step and message say "a token changed" / "Ann's tokens changed": no name, no
    number (`visibility.ts` statWords).
  - **On the plates** (one model, `toolset.ts` barFields: the round's own choice, else `onPlates` and the game's
    setting, then the show's 👁; never a 🔒 one): on a board, in the Final and the ▭ window each plate gets one thin row
    (22px, from the score's room) with these tokens as chips in the game's order ("🎟 2"; a one-of-a-kind one shows its
    picture and name, no number), "+N" past what fits. The row is there only when some plate has something to show,
    and not at all with `plates: 'none'` (the game's or the round's). Text and tags skip the thin plates. In RPG and
    board game rounds the same tokens and stats are on each player's card, and a game's or an opponent's on a card of
    its own. A count that changes gets a coin blip over its plate; on the host's copy any
    player token drags from plate to plate (one goes, one step). A game's or an opponent's token on the plates gets a
    plate of its own after the players', whose right-click has − 1 / ＋ 1 / ✎ Set… / Hide from the plates. All the game's
    and opponents' tokens, plated or not, are one 🏦 chip on the host's tools row (`chipCounters`; in one window none for a 🔒 one), its menu a heading per
    token with − 1 / ＋ 1 / ✎ Set… / 👁 Show on the plates; all of them are also in 👥 Players' 🏦 The game line.
  - **In every round** of a game with tokens or stats: the players' cards under their rows in 👥 Players (`I`, at the
    selected player's; RPG and board game rounds too, whose boxes keep a line of names with 👥), with 🏦 The game's
    tokens and ⇄ Convert at its top, and a player's menu with 📺 Show their sheet (`Shift+I`), each of their tokens
    with − 1 / ＋ 1 / ✎ Set… (`counterVerbs`), ▶ Spend 1 for what they hold whose spending does something (`useToken`:
    without a world, a move or a reveal says it needs an RPG round, and the token is kept), 🛒 Shop for them, and
    👥 Their tokens & stats (`I`). In one window the menu leaves out 🔒 tokens and never shows a value. A plain game's
    menu is as before.
  - A round's **headline token** (`RoundRules.headline`) is the big number on the plates (thin or cards) in that
    round, the score moving onto the row; not on the Final or the end screen, and standings still go by the score. The
    checklist warns about one that's gone, 🔒, or not each player's own. It is set on the round's page, in ⚖ This
    round's rules › Big number on the plates.
- **Score vs tokens:** the score stays the score. **⇄ Convert** (at the top of 👥 Players) moves an amount between the
  score and any player-held token at a rate chosen at conversion time, for the players picked. Example: "Jeopardy
  winnings → gold at 100:1". It is logged as one undoable step.
- **Tags** hold status effects ("poisoned", "is a frog"). They show as chips on the HUD and the avatar.

### 7.8 Tokens held like things

What used to be items (a catalog per world, inventories of entries, `ItemDef` and `InventoryEntry`) are tokens with a
count per player. `Game.items`, `ItemDef` and the old `Session.inventories` / `granted` are kept as legacy types only:
`migrateGame` and `migrateSession` turn them into tokens and counts on load (TOKENS-SPEC §9).

- **Spending** (`spendToken`): ▶ Spend 1 runs the token's "Spending one does…" (`onUse`) as one undo step and costs
  `spendCost` (1 by default). Kept gear (`spendCost: 0`) shows ▶ Use instead and isn't used up (with nothing for it to do, it has neither). If spending did
  nothing, the player keeps it ("did nothing, so Ann keeps it").
- **Worn gear** (`Session.worn`): a token with `wearable` can be worn (Wear / Take off). How many are worn is read as at
  most the count. Two of the same make one chip, "⛑ Helmet ×2 (1 worn)". Taking, spending, selling and moving use
  unworn ones first, and whatever moves arrives unworn.
- **Moving**: a drag from one plate or card to another, or Give to Bob, moves one (or as many as the host says) as one
  step, refused at the giver's min or the taker's max with a toast saying why. ⬇ Drop here puts them on the current
  RPG screen as a pile; picking a pile up respects the token's max, and what's left stays as the pile's remainder.
- **One of a kind** (`unique`): one in the whole game, at most 1 per holder. Rewards, shops and actions skip it while
  someone holds it ("Bob has Mario: not given"); only the host's own ＋ or a drag offers "Bob has Mario: move to Ann?",
  as one step.
- **Made up mid-show**: ＋ Token… "something new" makes a token for this show only (`Session.madeUp`, ids `mu_…`,
  everyone sees it, not on the plates). It is never written to the game.
- **Revealing and hiding** (`Session.shown`): 👁 Show on the plates puts a token on the plates for every holder, for
  this show only; a 🔒 host-only or holder-only one is then seen on the sheet and plates by everyone. Hide from the
  plates takes it off. One undo step each; the step names the token ("Showed 💍 Cursed ring on the plates") and its
  quiet words never do ("Showed 🔒 Token 2 on the plates"). A reveal makes no "+1" pop and no phone verdict line.
- **The audience** sees tokens on the **player sheet overlay**, which the host pops up for one player at a time
  (`Shift+I`, or the card's 📺 button): a big card with the avatar, "Tokens" (with "×2 (1 worn)") and "Stats".
- **Who sees what** (every renderer asks `src/lib/visibility.ts`; `liveGame(game, session)` applies the show's made-up
  and revealed tokens first): a 🔒 token is "🔒 Token N" in a list (numbered in the game's order among the tokens whose
  authored Shows isn't Everyone, so a reveal renumbers none), its value "•••" (on the host's card until its 👁 Show
  secrets), and a change "a token changed" / "Ann's tokens changed". For a 🔒 token "at its max" and "can't carry any
  more" read "Ann can't take more of that", and a pile picked up or a shop's shortfall gives no amount.
  `visibility.guard.test.ts` keeps the token and stat files from reading `audience` themselves.
- **Phones** (TOKENS-SPEC §8): in a room that lists the `'sheets'` feature, each phone gets its own seat's tokens and
  stats (`phonesheet.ts`), never a 🔒 Host only one: a line under the player's name ("🎟 3 · 🪙 12 · ⛑ Helmet ×2") and
  a "Your sheet" list (worn counts, stats, then "The game": the game's and opponents' tokens everyone sees). A game
  with nothing to list sends nothing.

### 7.9 Shops

```ts
interface Shop {
  id: Id; name: string;
  currency?: Id;                           // Charges: a player token's id, or 'score' for points (set on load)
  stock: { item: Id /*token*/; price?: number; qty: number | null /*unlimited*/ }[];
  pool?: string;                           // shares quantities with other shops in the pool
  buysBack?: { rate: number };             // optional: players can sell tokens back for rate × price
}
```

- **What a shop charges** (**Charges**): points or any token each player holds. There is no currency tick: gold is a
  token like any other. A token's price is counted in whatever the shop charges. **For sale** lists tokens other than
  the one it charges: a shop never stocks or buys back what it charges. A new shop charges the first player-held token,
  else points. A game's or an opponent's token is never charged (a saved shop that names one, or a token that's gone,
  charges points, and the checklist says so: `shopCurrencyGone`). A game saved before tokens has every shop's charge
  pinned to what it charged then.
- **Open shop:** available from a shop or NPC object, or from the Shop menu at any time, in every round (**🛒 Shop…**
  on the host's tools row, RPG and board game rounds too, and 🛒 Shop for them on a player's menu). The buyer is the
  selected player, else the round's own (the party's first, whose turn it is), else the picker, else the first player
  (`shopops.ts` defaultBuyer). The audience sees a shop overlay: the tokens' pictures or emoji, names, prices and "sold
  out", in the theme's style. The host sees the same list with buy buttons. Moving the party viewers follow to another
  screen closes it (and an object's pop-up), as a new round does.
- **Buying:**
  1. The host picks the player (or the player wheel picks one) and the token.
  2. The action card previews it: "Failboat: 15g → 3g, gets Flamingo".
  3. **Confirm** takes the price, adds the token and lowers the stock.
  4. If they can't afford it, the host sees "short by 9g" with **Buy anyway (go negative)**, **Free** and **Change
     price** buttons.
- **Haggling:** the price can be edited on the card before confirming. A one-off price doesn't change the shop.
- **Selling back** (a shop with `buysBack`): the player gets rate × price, never past the charged token's max. At the
  max the host is told they can't carry that much more, and they keep the token (as with a pile picked up).
- **Shared stock:** shops in the same pool (e.g. the Village shop and the Shadow Realm shop) draw on the same
  quantities. A one-of-a-kind token's stock is at most 1, or 0 while someone holds it.
- **Live edits:** restock, add a token, and change prices, all from the shop overlay and all undoable.
- **🔒 wares:** a 🔒 token is "🔒 Token 1" on the stage's overlay (no picture or description), and in one window in
  the shop's box, a ware's menu and the toasts too; buying one steps as "Ann buys a token". A price or balance in a
  🔒 token shows as •••. A shop never buys a 🔒 token back. ＋ Add everything stocks only the tokens everyone sees; a
  🔒 one is added by itself. A shop with nothing in stock is in the checklist ("Shop “X” sells nothing yet") and left
  out of 🛒 Shop….

### 7.10 Actions (triggers)

The action runner is part of the toolset (§5.1), used by object classes, a token's "Spending one does…" (`onUse`), and pop-ups.

```ts
type Action =
  | { do: 'move'; to: ScreenRef; arrive?: Id /*an object on that screen*/; who?: Who }  // 🚪 Go to a screen
  | { do: 'wheel'; wheel: Id | typeof PLAYER_WHEEL; edit?: boolean }
  | { do: 'dice'; dice: string /*"2d6", or the saved dice's name*/; diceId?: Id }  // diceId: saved dice, by id
  | { do: 'popup'; slide: Slide | Id; closeAfter?: number; talk?: true } // sign, dialogue (talk: an object's 💬 Talk), jump-scare
  | ({ do: 'question'; question: Slide; answer: Slide; value?: number; answers?: 'trigger' } & QuestionParts)  // a Jeopardy-style clue
                                                                   //   (QuestionParts: extraSlides, hostNotes, timerSeconds,
                                                                   //   everyone, choices, cards, onRight, as a tile has them)
  | { do: 'sound'; media: Id; cue?: CueKey }  // cue: one of 🔊 Sounds' sounds (Right, Wheel lands…) in place of a file
  | { do: 'video'; media: Id }
  | { do: 'stat'; field: Id; op: 'add' | 'set'; amount: number; who: Who }  // 💠 Give or take tokens: Give / Take /
                                                                   //   Set to N of a token (or a stat's value)
  // (do: 'item' { item, qty, op: 'give' | 'take' } was an item's give or take: loaded as a do: 'stat' add ±qty)
  | { do: 'score'; amount: number; who?: Who; card?: true; effect?: ScoreAction }  // 💯 Change the score: a kind and
                                                                   //   "Host confirms as a card", in every list
  | { do: 'reveal' | 'hide'; object?: Id; screen?: ScreenRef; space?: Id; item?: Id; next?: true; win?: true }  // one target (repair keeps the first);
                                                                   //   `screen` alone aims at a screen on the viewers' map
  | { do: 'timer'; seconds: number }
  | { do: 'shop'; shop: Id }
  | { do: 'note'; text: string };                                   // host-only reminder, e.g. "roll for trap"
// Every action may also carry `needs?: { token: Id; qty?: number; uses?: true }` (docs/HOST-UX-SPEC.md 4.5): it runs
// for a player who holds the token, and `uses` takes it in the same step.
type Who = 'party' | 'selected' | 'picker' | 'ask' | 'all';        // 'ask' = whoFor: picked on the card, else
                                                                   //   selected, else whose turn it is, else the card asks
```

**Who and what a button needs** (docs/HOST-UX-SPEC.md 4.3, 4.5): an `'ask'` button (shown as "Whoever is selected
(else whose turn it is, else it asks)") goes by `whoFor`, and its name in play says who (`→ Bob`, `→ ?`). A button with
**▸ Needs a token** names it (`Go through: needs 🗝 Old key`) and runs for whoever holds it: the one holder among those
it's for, else among everyone on the screen; two holders, its card asks which; nobody, "Nobody here holds 🗝 Old key"
with Run it anyway (or Shift+click). In one window a 🔒 token is "a token" and nothing says who holds one.

- **🚪 Go to a screen** moves the party (its Who) to a screen, at its **Arrive at** (`arrive`: an object on that
  screen, picked in the button's row: an object's, a token's Spend, a wheel slice's…), else at the screen's arrival
  point, else in the middle. Picking another screen clears it; a pasted one keeps it only while it's on the screen the
  button now goes to, and copying a map or a world aims its own buttons' Arrive at at the copied objects. "★ Make it
  the main look" moves every Arrive at in the game aimed at an object of the old picture onto its match. **On a
  🚪 Doorway every Go to a screen is a way through** (MERGES-3-SPEC §D: told by the kind): it reads "Go through", asks
  when the door is locked, plays the Doorway sound and stays out of ▶ Run all. Anywhere else it is a plain button:
  silent, its own Who, in ▶ Run all. Changing a doorway into another kind keeps its entries as plain buttons (only the
  lock goes); changing another kind into a doorway makes its Go to a screen buttons ways through. **In one window** a
  Go to a screen button, and a door's way through when it has two or more, name a screen only once the party has
  stood on it ("Go to ? (not visited)", "🚪 Go through, way 2 (party)": its place among the door's ways), in its
  label, its step, its toast and Undo; a door with one way through never names it.
- **💯 Change the score** is one row in every list (MERGES-3-SPEC §S): a kind ("+/− points", "Multiply score",
  "Set score (0 = bankrupt)", "Steal points from someone", "Swap scores with someone"; "+ dice total × N" on a die
  face only), its number and **Host confirms as a card** (always on, greyed, for any kind but plain points). A plain
  one gives its points to its Who at once. A card off a wheel slice or die face (a space's, a zone's, an object's, a
  token's Spend) has no Who: pressing it says "Space 5: Steal $200: confirm it on its card", and the wheel's card
  (For, Steal from / Swap with, the preview, Confirm, Skip) waits under what ran it, for whoever set it off, changed
  there. ▶ Run all puts it up and runs the rest; ▶ Start runs only the roll, spin or question; a card is never a
  deciding action, and nothing confirms it but the host. It isn't saved (a reload or a round change drops it).
  Confirm is exact and one step; a card put up by a step (a ▶ Spend, a ▶ Run all) goes with that step's Undo. The
  checklist flags "+ dice total × N" off a die face: "Only a die face can do that".
- **🎲 Roll dice** rolls saved dice by their id (`diceId`, as Move by's), so renaming them keeps the button, which
  says their name now ("Roll Chaos dice"); dice deleted since are flagged ("Those dice no longer exist"), in play and in
  the checklist. Without an id it rolls what `dice` says: saved dice of that name, or standard dice ("2d6"). Its box
  links saved dice typed in any case; a load links older buttons by id or exact name. A load and every file written
  (Save, the pack, the HTML export, autosave) keep `dice` as the dice's name now, for an older app (`diceNamesNow`);
  that refresh alone keeps the undo history over a reload (`migrationKeeps`). A copied button brings its dice along.
- **🔊 Play a sound** plays a file of the game's, or one of 🔊 Sounds' sounds (`cue`): its file there, else the
  built-in sound, at its volume ("Play the Right sound"); one switched off in 🔊 Sounds plays nothing and says so. A
  file that's gone, or none chosen, is flagged in the checklist. In one window the button and its step say "Play a
  sound", never the file's name.
- **👁 Show to viewers / 🙈 Hide from viewers** aims at one thing: an object on its screen (an object's buttons), a
  space on its board (a space's buttons; any board game's, as saved), a slide item with a cover anywhere in the game
  (`item`, the editor's lists only, not ⚙ Buttons… in play: **Hidden slide items**, each named by where it is and its
  card, "Round 2 › Debate #3 (question) › Card 2 (blurred)"; a Hide covers it again), or, a Show's only, **The next
  hidden thing on stage** (`next`), which does what Q does: the first still hidden in the 🙈 Hidden here row, so a wheel
  slice or a die face can show the next card. Every list offers a Show; a Hide where there's an object, a space, an
  item, a map screen or How to win (below) to aim at. Its button says "Show Trap Door", "Show Treasure (Start)",
  "Show card 3" or "Show the next hidden thing"; one window's words never name a secret ("Show ? (secret)",
  "a hidden object"). A space or item gone since is flagged ("That space no longer exists", "That item no longer
  exists"); a pasted one keeps a target that's here, else
  aims at the first one here. An older version does nothing for a space, an item or next. It can also aim at **🏆 How
  to win** (`win`, MERGES-3-SPEC §W): offered on a board space's list (and a zone's), and on a token's, a wheel slice's
  or a die face's once the game has a board-game round; it shows or hides the round being played's How to win
  ("Show How to win", never its words). Outside a board-game round it says "How to win shows only in board-game
  rounds", and on a round with no How to win, "This round has no How to win"; an older version reads it as nothing to
  reveal.
- **The host always confirms.** An object's card lists its actions as buttons: each one runs on its own, or "Run all"
  runs them in order (all but 💬 Talk and 🛒 Shop, which open something to stay on, and a doorway's ways through). The host can edit a step's numbers right there before it runs ("take 3 HP" → 5). An action
  never fires by itself because an avatar was dragged somewhere. This is a deliberate difference from Foundry's
  auto-triggers.
- **A question action** shows the clue slide full-screen with the usual reveal (R), timer and award/deduct keys.
  This is how a door guardian asks a trivia question. It has a tile's parts (one `QuestionParts`): several question
  slides (N, Shift+N), 📝 host notes, a ⏱️ countdown, ✍ Everyone answers with multiple choices, 🤫 cards and a 🎁
  reward, and "Who answers": Everyone, or Whoever set it off (`answers: 'trigger'`: the lander, the object's clicker, the
  spin's player), whose phone alone gets the answer box. Its row in the editor keeps Question, Answer, Worth and Who
  answers; **✎ Question…** opens a dialog with all of it. Its players are judged as on a clue (✔ Right / ✘ Wrong at its
  worth, their points tagged `ask:<id>`, "Riddle cat · question" in 📜 Log). Under ⚖ Game rules › Misses cost nothing (or the round's own
  rule, which beats it) a miss on it takes nothing, as on a board (SPEC §6.3); a `do: 'score'` button, a wheel's or
  dice's score effect and the host's − Deduct with no question up still lower scores.
- **Wheel outcomes hold actions:** one When it lands list, in order, of buttons (a countdown among them) and score
  cards (a Score action with Host confirms as a card, or a steal, swap, set, multiply or dice-total effect, which only a
  slice or face can have). For example, a Bad Wheel slice "Go to the Shadow Realm" carries a move action, shown as a
  button when it lands.
- **Board moves off a space.** ↔ Move ±N spaces, ⏭ Skip next turn and 🔁 Roll again (`steps`, `skip`, `again`) are
  a board space's buttons, and a token's Spend, a wheel slice and a die face can hold them too: ＋ Add button offers
  them there in a game that has a board-game round. A token's are for whoever spent it; a slice's or a face's for
  whoever the spin was for, else whose turn it is. Outside a board-game round the button says "This works only in
  board-game rounds" (a spent token is kept, and the wheel stays up). 📍 Send to a space / zone (`goto`) stays a
  space's: those lists never offer it, nor keep it on a paste, and a slice's or a face's is never shown in play
  (`outcomeActions`; its picker of each board round's spaces is a build of its own). A paste keeps the three moves
  there whatever rounds the game has; an RPG object's list leaves all four out ("N can't work here"), as before
  (`boardKindFits`, listedit.ts). Run from the tool's box, only the three moves get the board (`outcomeContext`,
  outcomerun.ts): every other slice button runs as it did, so a Who of "the party" there still means the picked
  players, else everyone. A move's landing words are masked in one window as a space's Move ±N's are.
- **A slice's ↔ Move puts the wheel or dice away** (the owner's answer, MERGES-3-SPEC §B.5), in three steps: a score
  card of the spin neither given nor skipped is asked about first, in the check as Esc asks (`beforeToolGoes`,
  goon.ts; a board game's own roll or wheel says so in the status line, and a second press goes on without it); the
  tool's other buttons go to a row under the landing box, "From Chance → Back 3:", for the player the spin was for,
  reading as they did in the tool's box (kept on the host's computer only, `keptRow` in offered.svelte.ts, until Next
  turn ▶, the next spin or roll, or a round change); then the tool closes and the piece walks. ⏭ Skip next turn and
  🔁 Roll again leave the tool up. Each press is one step for `Ctrl+Z`. "Spin again" stays the slice's own respin.
- **Every run is logged** in the action log and can be undone (§9.5).

### 7.11 Monsters and NPC stats

- An NPC object can hold its own stat values (e.g. Power 3, HP 10). They show as a small bar or number over it.
  Whether the audience sees them is set per field.
- Stats can change live ("the slime wins, +2 power") and are kept per object in the world state.
- **There is no combat engine.** Fights are roleplay, plus wheels or dice, plus the host's judgment. An optional
  **Compare** helper shows "Player power 7 vs Goblin 1" using fields the host picks, and nothing more.

### 7.12 Map overlay

- **Audience map:** the host shows or hides it with the Map button or key M. It appears as a corner minimap or full
  screen, set per map.
- **What it shows:**
  - Each map's screens as thumbnails or tiles, according to its visibility setting:
    - **full:** every screen;
    - **discovered:** visited and discovered screens only (discovered ones dimmed);
    - **hidden:** the map is never shown.
  - Where players are: small avatar dots in their colors.
  - **Open exits without destinations:** arrows at the edges of known screens pointing toward unknown ones, or a "?"
    cell. The next screen can be shown as a blank "?" tile, which is optional.
- **Other maps** appear as extra panels only after the host reveals them.
- **Host map:** always shows everything, with:
  - discovered and visited states;
  - player dots;
  - screen names and host notes;
  - doorway links drawn as lines between screens and maps.
- **Map editing in play:** the host can reveal or hide screens one at a time (right-click a screen on the minimap or
  the full map → 👁 Show on map / 🙈 Hide from map, the full map's side too: built, merges spec round 2, Area M; a
  screen on the viewers' map is a `screen:` entry of `Session.reveals`). Revealing the whole map (the Zelda "Map item")
  and resetting knowledge are not built.

### 7.13 Board game mode

This is Magic The Noah's other big format (built in milestone M9; see the README for how it plays). It reuses the
RPG toolset: avatars, tokens and stats, shops, actions, wheels and the host-confirmed action card.

- **Board:** a slide with **spaces** placed on it. Each space is a classed object with an index, and the spaces are
  linked in a loop or a path. Paths can fork, and forks ask the host which way to go.
- **Turns:** a turn order (roll-off or set by hand: a click on a name, or `P` then their number; `Shift+P` is Next turn ▶). On a turn, the active player spins a movement wheel or rolls
  dice, and their avatar steps along the spaces. The move animates, and the host confirms or edits the count first.
- **Spaces:** each carries actions. Examples: Start gives +2 gold when passed, a Goblin space costs 1 gold or a Bad
  Wheel spin, and a Shop space opens a shop. "When passed" and "when landed on" are separate action lists. A space's
  ↔ Move ±N, ⏭ Skip next turn and 🔁 Roll again can also be a token's Spend, a wheel slice's or a die face's (§7.10):
  a Chance wheel's "Back 3" is one press. 📍 Send to stays a space's.
- **Spaces act by themselves** (`BoardGameRound.selfRun`, docs/HOST-UX-SPEC.md 3.3): a round rule, on for every board
  game made from now on and the built-in templates (`newBoardGameRound` sets it); a game made before it keeps
  confirming each space on the blue button. With it on the move roll moves the piece, and a passed or landed space's
  list runs as the piece comes to rest when every action in it needs no judgment (points, tokens and stats, a sound, a
  note, Show and Hide, skip a turn, roll again, a move, a send); anything else waits on the blue button. This reverses,
  for new games only, the default of 2026-12-01 that automatic effects confirm.
- **Off-board zones:** a Shadow Realm-style area where players are sent and stuck until they escape. It can be another
  board, or an RPG screen. A zone is a place as a space is (MERGES-3-SPEC §Z): a name, notes, its own screen and one
  plain **Buttons list** (`BoardZone.actions`; no When passed or When landed on, as nobody walks into a zone), edited in
  the space's panel: the editor lists the zones beside the board, in the Spaces view, while nothing is selected. Zones
  stay their own saved list; a zone is never stored as a space. Every reader of a round's buttons (the checklist, 🔍
  Find, usage, round copy, the token remap, the dice link, the sound cues…) goes through `boardlists.ts`, so a zone's
  list is never left out (`boardlists.guard.test.ts`). In play a zone has a card, as a space has (`SpaceCard.svelte`
  takes a space or a zone): its line in 📍 Spaces…, a click on its label on the stage (no piece in hand) or its entry on
  the one-window notes row opens it, with its notes, who is in it, its buttons, 📍 Send here and 📺 Show its screen (no
  passing row, no ▶ Run all, no Show / Hide to viewers). Its buttons run for the players picked, else whoever's turn it
  is, one step each named with the zone (`runZoneAction`), never the turn's landing; a 🤫 offer they make waits under
  the card (`zone:<id>`). On the turn of a player in a zone the turn box shows its buttons too, for that player, in a
  row of their own (`data-zone-turn`) whose offers wait under it (`'zone-turn'`), so an offer is never drawn twice with
  the card open. Its buttons aren't edited during the show (✎ Edit board edits spaces).
- **Win conditions:** secret or public, set by the host. They are notes plus an optional "check" the host runs by hand.
  How to win is one of the things hidden until the host shows it (`hidden.ts`, MERGES-3-SPEC §W): "Show it on the
  board" says how it starts, and during the show the host panel's 🏆 line shows or hides it for tonight (one undo
  step).

## 8. Editor changes

### 8.1 Nav and rounds

- The **Rounds** list shows the mode icon next to each round's name.
- **＋ Add round** asks for the mode: 🟦 Jeopardy board, ⭐ Final Jeopardy, 🗺 RPG. Rounds can be dragged to
  reorder, duplicated, or have their mode changed (only while empty).
- New nav entries appear only when they're used:
  - **🌍 Worlds:** shows once there is an RPG round or a world.
  - **💠 Tokens & stats:** the game's tokens, stats and shops (planned as 📊 Stats & items, with an item catalog per
    world; tokens are the game's now, shared by every world).
- The players list (on the **▶ Play** pre-game screen) gains avatars (§7.6) and starting stats.
- The checklist gains RPG checks:
  - a doorway with no way through (no 🚪 Go to a screen), or one whose screen is gone (flagged once, not again as a
    button that points nowhere);
  - a screen unreachable from the start, shown as info only, because it may be intentional (e.g. the Shadow Realm);
  - shops with no stock;
  - a pile, button or shop naming a token that's gone (a pile of a game's or an opponent's token is fine: picking it
    up adds to that one value, TOKENS-SPEC §3);
  - missing avatar images;
  - an RPG round with no world or start.

### 8.2 World editor

**Map view** (the default for a world) works like LDtk's GridVania world view:

- The world's maps are tabs: the primary map first, then the other maps, then **＋ Map**.
- Each map shows its grid with a thumbnail of every screen and "＋" in empty cells, and while the map is under 16×16 a narrow
  "＋" column past its right edge and a "＋" row under it (a click there grows the map by that column or row with a
  screen in it, one step; the arrows reach them too, and Enter adds). Click "＋" to add a screen,
  double-click a screen to edit it, drag to move it, and use the right-click menu to duplicate, delete or copy a
  screen to another map.
- **Exit editing** happens right on the grid: each edge between screens has a small toggle for open or blocked, and
  diagonal corners have their own toggles. Shift-clicking an edge sets a warp to any screen (pick it on any map).
- **Doorway links** are drawn as arrows. Links to other maps end in a labeled stub; clicking the stub jumps to that
  map.
- **A screen's ways out:** a screen with any way to another screen has a 🚪 badge on its thumbnail, and its settings
  list them under Doorways, one line per object with the screens it leads to: a Doorway's ways through, and a lever's
  or a character's 🚪 Go to a screen button too (a Doorway with two ways is one line; one with none says "nowhere").
  Warps badge it as well (`waysOut` in `worldedit.ts`).
- Map settings: grid size, audience visibility, "show exits", style, transition, music, diagonals and wrapping.

**Screen editor:** the existing `SlideEditor`, opened on the screen's slide, with these additions:

- **A Class section in the Inspector:** choose a class, fill in its data (a doorway's Locked, and "＋ Add where it
  leads" while it has no way through, which opens the Leads to picker and makes its 🚪 Go to a screen entry, one step;
  the 🚪 Doorway quick-add opens it at once; a pile's token and amount; shops), and add actions with a small
  action-list editor, where each Go to a screen row has its screen, its Arrive at and its Who.
- **Toolbar:** ⬚ Region (hotspot), ✏ Draw (path), 🚩 Spawn point, and **💠 Tokens ▾**, which puts a pile of a token
  on the screen (or makes a new token and a pile of it).
- **Neighbor edges:** thumbnails of the neighboring screens are shown faintly around the canvas edges, so paths and
  scenery can line up across the screen boundary. This is the Zelda flip-screen feel.
- **Preview avatars:** the players' avatars can be shown on the canvas to check sizes.
- Host notes for the screen.
- **Layers panel:** class icons next to layer names, and a filter by class.

**Other editors:**

- **Tokens:** in 💠 Tokens & stats (§7.7), with CSV import and export.
- **Shops:** in 💠 Tokens & stats too: what each charges, stock tables and pools.
- **World test:** "▶ Play from here" on any screen starts a quick test game at that screen.

## 9. Host controls in play

### 9.1 RPG host panel

It is laid out around the stage the host already has:

- **Stage (host copy):**
  - Click an object to open its action card.
  - Drag avatars to move them.
  - Drag a box on an empty spot to select the players and the things that move in play inside it (`Shift` adds; `Alt`
    from anywhere; the stage menu's ▭ Select in a box), then drag any one of them to move them all (docs/SPEC.md has
    the details).
  - Right-click the empty stage for "Add object…", "Paste image", "Pop-up text". A token is dropped onto the screen
    with ⬇ Drop here in its chip's menu, or by dragging it from a plate or card onto the stage.
  - Hidden objects appear ghosted (the host's copy); in one window the host's stage is what viewers see: a carded or
    blurred one as its card or blur, a gone one not at all.
- **Movement:** the 8-way pad, Regroup, Split, the party chips (click to focus, drag players between them), and a
  focus switcher.
- **Map panel:** the host map (§7.12), with click to move the selected party, click to preview (§9.2), and
  Reveal/Hide.
- **Players:** the player chips, as Jeopardy has them (docs/HOST-UX-SPEC.md 4.2): a click selects, a right-click opens
  the player's menu, with their tokens one line each (▶ Spend on a line, ＋ Give a token… at the end: the same list as
  their card in 👥 Players and the 🏦 Bank's "What Ann holds", 4.4). 👥 Players opens on each player's card (every token
  and stat: give, take, spend, wear, drop), its roster's tools behind ✎ Edit players, and ⇄ Convert is at the top.
- **An object's card** leads with its buttons: its title, who they're for, then the buttons; its name, class, ✎ Edit
  and 💾 Keep for next time behind ✎ at the title's end; folded to its title while its own 💬 Talk or 🛒 Shop is up.
- **Shared tools:** wheels, dice, roll-off, scoreboard, timer, media controls, sound, log, and a pop-up slide picker.

### 9.2 Preview vs on air

Following OBS Studio Mode and Foundry's GM-only scenes:

- The host can **preview** any screen from the map, and even edit its objects. The audience stays where it is.
- **Take it live** moves the focus, or moves the party there.
- The host panel always marks which screen is on air with a red "ON AIR" label, so nothing is changed on air by
  accident.

### 9.3 Improvising

Everything the host can do without prep:

- Drop an image or file onto the stage to add it as an object. It starts **hidden** until the host reveals it
  (a setting can change this).
- Type text onto the stage.
- Add a new screen next to the current one ("＋ screen east"). The editor opens in a side panel, and the game keeps
  running.
- Rename anything, edit any number, and change any price.
- Teleport anyone anywhere.
- Make up a token for this show (＋ Token…), or an improvised NPC.
- **Duplicate a screen as a variant** (e.g. "the village, on fire").
- Everything improvised belongs to the game in progress. **"Keep in game"** copies improvised objects or screens into
  the authored world, so they are saved for next time, with the tokens, stats, shops and files they use that the
  editor's game hasn't got (made during the show). In ✎ Edit screen, what's added starts clear of the players
  standing on the screen.

### 9.4 Keys (RPG rounds)

| Key | Action |
|---|---|
| Numpad 1–9 / Q W E A D Z X C (with the pad focused, or holding Alt) | Move the party in 8 directions |
| G | Regroup everyone to the focused screen |
| N / Shift+N | With Players take turns: Next turn ▶ / ◀ Previous turn |
| M | Show/hide the audience map |
| Tab / Shift+Tab | Next/previous party (focus) |
| I | Open the selected player's sheet |
| O | Open the shop for the current screen (roll-off moves to Shift+O in RPG rounds) |
| P then 1–9 | Make player N the picker (as today; in a board game, their turn) |
| Shift+P | ★ Next seat picks: the seat after the picker (in the board's ★ picker chip menu; in a board game, Next turn ▶) |
| Shift+Q | 🏅 Rank: place players best first (1–9, = ties), Enter gives the placement points as one step |
| 1–9 | Select players (as today) |
| Enter / Shift+Enter | Award/deduct score (as today) |
| W / D / T / S / L / H / F / A / Space / Ctrl+Z | As today (wheel, dice, timer, scoreboard, log, hide controls, full screen, audience, media, undo) |
| B (hold) | Cover: blackout or cover card (§9.6) |
| ? | Keyboard shortcuts |

Every action also has a button, so a Stream Deck or other hotkey device can send the same keys.

### 9.5 One undo for everything

- The score log (today) stays as is.
- A new **action log** records everything else: moves, reveals, token and stat changes, purchases, shop
  edits, object overrides and improvised additions.
- **Ctrl+Z undoes the latest step of either kind,** in time order. The log lists both kinds, with per-step undo as in
  today's score log.
- Each log entry holds the reverse change, not a copy of the world, so undo stays fast in long shows.

### 9.6 Spoiler safety

- The audience view renders only what is on air, from the same state the host has, filtered through one function:
  `audienceProjection(state)`.
- **Hidden objects, regions, spawn points, host notes, undiscovered screens and 🔒 tokens and stats are never
  drawn** in the audience window or the host's mirror of it. Tests check each of these (§13).
- **A board game's How to win** is on the board only while shown (its tick, or the host's 👁 Show to viewers), and in
  one window the host panel keeps an unshown rule as "How to win (secret)", its words behind 🫣 Peek.
- **Tokens and stats ask one module** (Forge Phase 1, then tokens): `src/lib/visibility.ts` decides who sees each one
  for four viewers (the host's own window, the host panel in one window, the stage, a player's phone) from its
  `audience` alone ('sheet' is everyone's, 'holder' its holder's phone and the host's, anything else host
  only, so an unknown value fails closed), after `liveGame` applies the show's reveals. `owner` says whose a value is,
  never who sees it. Hidden things are said in one set of words everywhere: "a token" / "some tokens", "🔒 Token N",
  "•••", "a token changed" / "Ann's tokens changed". Its setters (setStatShows, setStatWhere) are what 💠 Tokens &
  stats writes through, and a 🔒 one leaves the plates. `visibility.guard.test.ts` fails if a token or stat file
  reads `audience` itself, and its sentinel checks the stage's, the one-window panel's and another seat's phone's words
  for a 🔒 token's or stat's name (SPEC §6.2, "Who sees tokens and stats").
- **Cover:** hold B, or toggle it, to put the theme's cover card over the audience view instantly, for fixing
  something mid-show.
- Map thumbnails of undiscovered screens are never made for the audience, so no snapshot can leak them.

## 10. What the audience sees

In an RPG round, from back to front:

1. **The focused screen:** the slide, with no hidden objects (but one hidden under a numbered card or a blur, drawn as
   that look), regions or spawn points. In split view, 2–4 screens,
   each with its party's label.
2. **Avatars** with nameplates, worn gear, status and floating pops.
3. **The HUD:** a strip at the bottom or top, following the theme's Plates setting: the plates drawn as cards. It shows each player's avatar,
   name, score (if the game uses score) and their tokens and stats on the plates in this round (ticked On the plates,
   or the round's own choice), as numbers, bars or hearts. Status tags appear as
   chips. It scales down for many players. With more than 12 players the HUD shows only the focused party, and the
   scoreboard overlay shows everyone.
4. **Map overlay** when shown (§7.12).
5. **Shop overlay, player sheet overlay, pop-up slides and question slides.**
6. **Shared overlays:** wheels, dice, roll-off, scoreboard, timer, score pops and confetti.
7. **The cover card**, which covers everything.

## 11. Files, saving and migration

### 11.1 Game format version 2

- `Game.version` becomes `2`.
- `parseGame` accepts 1 and 2. `migrateGame` gets real versioned steps: `migrate[1] → 2`.
- **v1 → v2 steps:**
  1. Every round gets `mode: 'board'`.
  2. If `final.enabled`, a `mode: 'final'` round is appended with the same name, category, slides and time. If it
     isn't enabled, the final data is dropped (decided in §2).
  3. `tiebreaker` stays where it is.
  4. `settings.finalTimerSeconds` and `settings.finalAllowNonPositive` move onto the final round.
- **Saved games in progress** (`playSession`) are migrated too:
  - `phase: 'final'` becomes `currentRound` pointing at the new final round, with its state moved into
    `session.rounds`;
  - board state moves into `session.rounds[roundId]`.
  - A session that can't be migrated is kept as a read-only "results" record rather than lost.
- **New programs, old files:** v2 files opened in an older build get today's clear "not a Jeopardy Builder game"
  message. The message is updated to say "made with a newer version".

### 11.2 Packs and exports

- Packs keep their layout (`game.json` plus `media/`) with the new extension (`.brainrot`). **Open…** accepts
  `.brainrot`, `.jbr`, `.zip` and `.json`.
- The desktop app registers no file associations. It is a portable exe with no installer, so there is nothing to register them.
- **Exported HTML** works the same. Player-only mode supports every mode, including RPG rounds (the host still needs
  the host view, which the export includes).
- **Media in RPG rounds** (screens, avatars, token pictures and worn looks, map icons, shop backdrops) is counted by each mode's
  `mediaRefs` and `slides`, so it is packed, pruned and reported missing like everything else.

### 11.3 Size and performance

- Worlds can hold hundreds of screens, and Magic The Noah-style maps are small.
- Map thumbnails are generated lazily from the slide and cached by content hash. In the editor they live in memory
  and are rebuilt on change.
- The audience window gets the whole game once. After that, only session changes are sent, as today.

## 12. Milestones

Each milestone is shippable on its own and keeps every existing test green.

| # | Milestone | Contents |
|---|---|---|
| M1 | **Rename** | Names (§4.1); desktop data-folder move (§4.3); new pack extension with `.jbr` still opened; clipboard, lock and channel names read old and new; About, README, CI, release names. The repo is renamed by the owner. |
| M2 | **Round modes (no behavior change)** | The `ModeModule` interface; board rounds move behind it; session state per round; round picker; v2 format and migration with tests. |
| M3 | **Final as a round** | The final becomes a `final`-mode round that can be placed anywhere; FinalEditor becomes a round editor; the old "Final" nav item goes; saves and sessions are migrated. |
| M4 | **Toolset additions** | Stat fields (Stats tab, player cards, HUD); items and inventory; pop-up slide; action runner with confirmation; the global action log with undo; cover card; element names, classes, `hidden` and host notes. |
| M5 | **RPG: build** | Worlds, maps, screens; world map editor with exits and warps; screen editor with the Class section, Region, Draw (path) and Spawn tools; item catalog with CSV; avatars for the players. |
| M6 | **RPG: play** | Positions, parties, 8-way movement, doorways, transitions, focus and split view, preview/on air, drag avatars, the object action card, knowledge states, map overlay (full/discovered/hidden, exit arrows), keys. |
| M7 | **Shops and economy** | Shops, pools, shop overlay, buy/sell/haggle, score↔currency convert, currency objects, equipment on avatars. |
| M8 | **Improvising and polish** | Drop-to-add objects, add screen live, "Keep in game", screen variants, NPC stats and Compare, wheel outcomes with actions, map and screen music with cross-fades, performance with many screens and players. |
| M9 | **Board game mode** | The spin-to-move mode in §7.13, reusing the RPG mode's avatars, stats, items, shops and actions. |

Since the milestones, counters, currency and items (M4, M5, M7) have become one thing, tokens (`docs/TOKENS-SPEC.md`):
the table keeps the words they were built under.

## 13. Testing

- **Unit tests (vitest):**
  - v1 → v2 migration of games and sessions, using real old files: today's test fixtures, plus a user game;
  - neighbor derivation for all 8 directions, blocked edges, warps, wrapping and diagonal rules;
  - knowledge updates;
  - arrival placement (edges, spawn points, blockers);
  - party split and regroup;
  - token math (min, max, convert, never down from play);
  - tokens (spend, wear, move, drop and pick up, one of a kind, made up mid-show, revealed and hidden);
  - shop purchases (stock, shared pools, afford, go negative, free, haggle);
  - the action runner, including undo of every action kind;
  - `audienceProjection` never leaks hidden things.
- **End-to-end tests (Playwright, as today):**
  - build a small world (3×2 primary map plus a one-screen shop map) and play it:
    - move with the pad and keys;
    - a doorway to the shop, buying a token;
    - split and regroup;
    - map overlay modes;
  - dual-window checks:
    - the audience window never shows hidden objects, regions, host notes, undiscovered screens or 🔒 tokens;
    - preview never changes the audience;
  - a Jeopardy → RPG → Jeopardy → final game with state kept across rounds;
  - opening old `.jbr` packs and old exported HTML;
  - the desktop data-folder move, with a stand-in native side as today, plus Rust unit tests for the move itself.
- **Every existing test stays green** at every milestone. The renames update test strings in M1 only.

## 14. Open questions

All of draft 1's questions are answered and recorded in §2. New questions will be added here as work starts.

## 15. Sources

Magic The Noah (read via search snippets; page fetches were blocked):

- Fan wiki: [Noah](https://magic-the-noah.fandom.com/wiki/Noah) ·
  [List of gameshows](https://magic-the-noah.fandom.com/wiki/List_of_gameshows) ·
  [Shadow Realm](https://magic-the-noah.fandom.com/wiki/Shadow_Realm) ·
  [Dragon](https://magic-the-noah.fandom.com/wiki/Dragon) ·
  [Game Show Where I Didn't Tell Players How To Win](https://magic-the-noah.fandom.com/wiki/Game_Show_Where_I_Didn't_Tell_Players_How_To_Win) ·
  [Youtubers Play A Game They Made](https://magic-the-noah.fandom.com/wiki/Youtubers_Play_A_Game_They_Made) ·
  [I Made An Impossible Memory Game](https://magic-the-noah.fandom.com/wiki/I_Made_An_Impossible_Memory_Game)
- [Wheels and Items (fan blog)](https://joke-battles.fandom.com/wiki/User_blog:Diamond_Drone/Magic_The_Noah:_Wheels_and_Items)
- [YouTube Crossover wiki](https://youtube-crossover.fandom.com/wiki/Magic_The_Noah) ·
  [Party Crashers wiki](https://partycrashers.miraheze.org/wiki/Magic_The_Noah)
- TV Tropes: [web video](https://tvtropes.org/pmwiki/pmwiki.php/WebVideo/MagicTheNoah) ·
  [characters](https://tvtropes.org/pmwiki/pmwiki.php/Characters/MagicTheNoah)
- [32-player show post](https://x.com/MagicTheNoah/status/1840045110655955211) ·
  ["I Made An RPG, But Its Extremely Scuffed"](https://www.youtube.com/watch?v=JW0gSZP9Bc4) ·
  [fan tutorial](https://www.youtube.com/watch?v=_mksnuCSKa8) ·
  [fan Tabletop Simulator port "Scuffed RPG"](https://steamcommunity.com/sharedfiles/filedetails/?id=2998307778)

Tabletop and editor prior art:

- Owlbear Rodeo: [scenes](https://docs.owlbear.rodeo/docs/scenes/) ·
  [v1→v2 (image types)](https://docs.owlbear.rodeo/docs/migration/migrate-from-1-to-2/) ·
  [dynamic fog](https://blog.owlbear.rodeo/owlbear-rodeo-2-3-release-week-day-3/)
- Roll20: [page toolbar](https://help.roll20.net/hc/articles/360039675413) ·
  [party toolbox](https://blog.roll20.net/posts/introducing-page-folders-the-party-toolbox/) ·
  [layers](https://help.roll20.net/hc/articles/29257673557015) ·
  [dynamic lighting](https://pages.roll20.net/dynamic-lighting)
- Foundry VTT: [scenes](https://foundryvtt.com/article/scenes/) · [items](https://foundryvtt.com/article/items/) ·
  [Monk's Active Tiles](https://foundryvtt.com/packages/monks-active-tiles) ·
  [merchant presets](https://foundryvtt.com/packages/merchant-presets) ·
  [Material Deck](https://foundryvtt.com/packages/MaterialDeck)
- [Tabletop Simulator fog/hidden zones](https://tabletopsimulator.com/news/patch-notes/update-v11-0-0) ·
  [EN World on lightweight VTTs](https://www.enworld.org/threads/lightweight-simple-vtts.709359/)
- Zelda: [NES map data](https://inventwithpython.com/blog/8-bit-nes-legend-of-zelda-map-data.html) ·
  [Dungeon Map](https://zeldawiki.wiki/wiki/Dungeon_Map) · [Compass](https://zeldawiki.wiki/wiki/Compass) ·
  [ZQuest format](https://battleofthebits.com/lyceum/View/zquest%20(format))
- [RPG Maker Transfer Player](https://rpgmakerofficial.com/product/MZ_help-en/01_10_06.html) ·
  Bitsy [exits](https://make.bitsy.org/docs/tools/exitsandendings) and
  [inventory](https://make.bitsy.org/docs/tools/inventory/) ·
  [LDtk world layout](https://ldtk.io/docs/game-dev/json-overview/world-layout/) ·
  [Tiled worlds](https://doc.mapeditor.org/en/stable/manual/worlds/)
- [Google Sheets API limits](https://developers.google.com/sheets/api/limits) ·
  [OBS Studio Mode discussion](https://obsproject.com/forum/threads/in-studio-mode-preview-is-automatically-updating-program-without-letting-me-transition-within-a-scene.163388)
