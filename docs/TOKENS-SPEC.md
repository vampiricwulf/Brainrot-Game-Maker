# Tokens: the build spec

Status: approved by the owner on 2026-12-02, and built (with one exception the owner added since: a pile of a game or
opponent token, §3). This replaces "number counters" and "items" with one concept,
**tokens**. The longer design notes and code maps used to write it are in the workflow outputs. This file is the one
every builder reads; when it and those notes disagree, this file wins.

**Since then** the host side's tokens moved on in docs/HOST-UX-SPEC.md, which wins where they differ: one 💠 New token
box everywhere a token is made (2.2–2.6), a player's tokens as one list on their chip's menu, their card in 👥 Players
and the 🏦 Bank (4.4: "🧪 Potion ×2" with ▶ Spend on the line, ＋ Give a token… at the end, in place of the card's
−/＋ chips and number box), and a button that needs a token (`Action.needs`, 4.5).

## 1. What the owner asked for, in their words

- "\"Change a counter\" is really not obvious. Call them tokens"
- "Actually combine items into that, it seems weird to separate them since the player doesn't really activate items on
  their own, every item is basically a currency that they can spend for a result."
- "Yes merge those features in, the tokens will have dynamic purpose." No counter or item feature is lost: 🔒 host only,
  spend-for/Use results, one of a kind, never going down, RPG worn gear, map and space pickups, dragging between plates,
  shop prices, rewards and wagers.
- "We also need the ability to change token visibility on the plates during a game, in case the host wants to reveal
  them later."
- "Gold is a token too": there is no currency tick. A shop charges whichever token its author picks.
- "Buzzer should show the players tokens and stats (if they're relevant to the game)."
- Decisions, all taken as recommended:
  1. One of a kind means one in the whole game.
  2. Each token has its own "On the plates" tick, plus "Nothing but the score".
  3. Two of the same gear make one chip, "⛑ Helmet ×2 (1 worn)".
  4. Tokens made up mid-show stay with that show only.
  5. Older app versions that open a new file lose icons, spend results and worn looks, and keep the counts.
  6. A reveal applies to the token for every holder.

## 2. The concept and its words

(Since this spec was built, a player menu's "👥 Their tokens & stats" is "👥 Their sheet": `docs/CONSOLIDATION-SPEC.md`
J10.)

- A **token** is anything someone has a count of: Tickets, Lives, Gold, the Pot, Boss HP, Power, Potions, Swords,
  Helmets, Mario. Every `StatField` with `type: 'number'` is a token.
- A **stat** is text, Yes/no (checkbox) or Tags. Stats describe a player and are never spent. They keep working as
  today.
- **The plates** are the players' row in every round: thin plates under the score on a board, in the Final and the ▭
  window, and each player's card in RPG and board game rounds (since one plates model, `docs/CONSOLIDATION-SPEC.md`
  Area F: there is no stats strip of its own). "On the plates" below means both.
- The board-game piece is called a **piece** in on-screen text, so "token" means only one thing. In
  `PlayerList.svelte:372` the avatar disc is called "the colored disc".
- Words that leave the UI: "counter", "item" (for inventory), "currency", "Spent in shops", "Stats & items". The
  points symbol (`settings.currencySymbol`, "Points symbol") stays. Slide "items", stage items and placed items are
  slide elements and keep their names. Buzzer room and auth tokens are code only and stay.
- Masked words, in `visibility.ts`:
  - "🔒 Token N": numbered in catalog order among the tokens whose **authored** visibility is not Everyone. A mid-show
    reveal must not renumber the others.
  - "a token", "some tokens" (never a count), "Ann's tokens changed", "•••".
  - For a hidden token, "at its max" and "can't carry any more" become "Ann can't take more of that". Pile pick-ups
    and shop shortfalls show no amounts. A shop's price in a hidden token is masked (its Other price… box starts
    blank). The host's ± at a limit says "Ann can't take more of that" or "Nothing changed", never "at its min".
  - A masked chip's menu, drag and tooltip never go by its count: nothing greyed by 0, "Give to Bob…" always asking
    how many, and the hurt sound never plays for a token viewers don't see going down. Whether a masked chip or its
    player-menu line is listed doesn't go by its count either (it's always listed in one window), and its menu is the
    same for every kind of token ("▶ Spend or use", Wear and Take off, "Give to Bob…"), so it never tells kept gear,
    worn gear or one of a kind. A masked one-of-a-kind token's move question never names its holder ("Someone else has
    🔒 Token 1: move it to Ann?"). A shop on the stage shows a masked one-of-a-kind ware's stock as if nobody held it.
    A masked move's step says only who has it now ("Bob's tokens changed"), whatever the kind, and a masked spend or
    use that changed nothing still adds its step ("Ann spends or uses a token"), so 🕘 History never tells kept gear or
    one of a kind from the rest. A game's or an opponent's masked token never says whose ("a token changed"). ✔ Right / ＋ Give
    and the ✔ buttons say "a token" for a 🔒 part of the reward whoever is picked, never only for those with room.
    What a reward gave, in a step's words (🕘 History and 📜 Log rows, ↶ Undo's tooltip, the Undid and Redid toasts,
    Give to…'s "Now …"), leaves a 🔒 part out in one window for every player, given or not, so a player at its max
    or one of a kind someone holds never shows there; in two windows the panel names it.
    The pre-game checklist, on stream in one window, has one line for whatever is wrong with a 🔒 token ("🔒 Token 2:
    check its settings", counted once in ⚠ N, its reasons in the host's tooltip only): never its numbers, that it's one
    of a kind, nor its Spend button.
    ▶ Spend never asks, anywhere (the owner's answer of 2026-12-03, `docs/CONSOLIDATION-SPEC.md` Part 6 Q8), not even
    the player menu's masked "▶ Spend or use 🔒 Token N" in one window: it is one step, and `Ctrl+Z` is the way back. A
    masked spend that changed nothing still adds its step ("Ann spends or uses a token"), as above.

## 3. Model (`src/lib/model.ts`)

`StatField` gains these optional fields, used only when `type === 'number'`:

| Field | Meaning | Came from |
|---|---|---|
| `icon?: Id` | a picture (media id); `symbol` stays the emoji shown before the number | `ItemDef.icon` |
| `description?: string`, `hostNotes?: string` | text on the sheet / host only | `ItemDef` |
| `price?: number` | the default price in any shop | `ItemDef.price` |
| `wearable?: Wearable` | it can be worn, and how it looks | `ItemDef.wearable` |
| `onUse?: Action[]` | "Spending one does…" | `ItemDef.onUse` |
| `spendCost?: number` | how many one spend costs: default 1, 0 means kept (worn gear's ▶ Use) | wearables never used up (`hostops.ts` useEntry) |
| `unique?: true` | one in the whole game | new |

- `currency` is **removed** (see §7).
- `audience` gains a fourth level, `'holder'`: only its holder's phone and the host see it. In `visibility.ts`,
  `'holder'` maps to `{ who: 'owner' }`. A game or opponent token (`owner` set) can't be `'holder'`; repair turns it
  into `'hidden'`. `onPlates` is never on for `'hidden'` or `'holder'` (repair already enforces this for hidden).
- The **owner matrix**: a game or opponent token can't be worn, spent, stocked or sold, picked up (but see the
  exception below), dropped, dragged, unique, wagered or charged. The editor hides those fields for them and
  `repairGame` strips them (as it already strips shops' owned currencies).
  - **The one exception** (the owner, after the build): an RPG screen's **pile** of a game or opponent token stays
    allowed, such as an old gold pile that added to the 🏦 Pot. Picking it up adds to that token's one value (nobody
    carries it), so nothing is lost. `refs.ts` doesn't warn about such a pile. Every other part of the matrix
    stands: such a token still can't be dropped onto a screen, dragged, worn, sold or stocked.
- `Game.items` and `ItemDef` remain as **legacy types only**, for `migrateGame`. After loading, `game.items` is gone.
  `Game.tokensVersion = 1` marks a migrated file; a file with a higher number shows the existing "made with a newer
  version" style warning if one exists (otherwise add none).
- RPG objects: `class: 'currency'` with `{ field, amount }` becomes `class: 'item'` with `{ item: tokenId, qty }`.
  `ObjectOverride.amount` (a pile partly picked up) works for every pile. The object class label becomes "💠 Tokens"
  ("A pile of tokens: Gold, a Potion, a Sword…").
- Settings: `settings.plates` keeps only `'none'` ("Nothing but the score"). `'items'` is migrated (§9).

### Session (`Session` in model.ts, `session.ts`)

- `stats` stays the store for every token count (base value; rewards are worked out from the score log with
  `gainSum`, as today).
- `worn?: Record<PlayerId, Record<TokenId, number>>`: how many of a token the player wears. Read as `min(worn, count)`.
- `madeUp?: StatField[]`: tokens made up during a show (ids `mu_…`), never written to the game. They act like any
  player token (Everyone, not on the plates by default). (Since docs/HOST-UX-SPEC.md 2.6 they're made in the 💠 New
  token box, ＋ New token… in place of "Something new…": a look, one of a kind, on the plates, 🔒 host only, and 💾 Keep
  for next time writes one into the game.)
- `shown?: Record<TokenId, boolean>`: the host's mid-show visibility override (§6).
- `inventories` and `granted` are retired (migrated, then deleted). `Gain.items` folds into `Gain.stats`.
- `stock` keeps its shape; its keys are token ids (the old item ids).
- `PARTS` (`toolset.ts:612`) loses `inventories` and `granted` and gains `worn`, `madeUp` and `shown` (and the rewards' `keptGains` and
  `droppedGains`, which go back with `stats`).
  `migrateSession` gets repair blocks for the three new parts (drop malformed values, as `repairStageItems` does).

## 4. One way in: `src/lib/tokens.ts`

A facade every UI file uses. The UI never branches on what a token used to be.

- `tokenFields(game, session?)`: the game's tokens plus `session.madeUp`, with `session.shown` applied (§6).
- `liveGame(game, session)`: the game with `statFields` replaced by the effective fields (cached per game and
  override). Callers with a session pass `liveGame(...)` to the existing `visibility.ts` helpers, so those keep their
  signatures. Callers without a session (editor, validation) keep the base game.
- `tokenCount`, `wornCount`, `giveToken`, `takeToken`, `setToken`, `moveToken` (drag, give to), `spendToken`,
  `wearToken` / `unwearToken`, `dropToken` (to a map pile), `maskedTokenLabel`.
- Rules for all of them:
  - Taking, spending, selling and moving use unworn ones first. Whatever moves arrives unworn.
  - `spendToken` runs `onUse` as one undo step with `source: 'spend'`, costs `spendCost` (0 for kept gear), and
    refunds if nothing changed ("did nothing, so Ann keeps it"). A masked token's words are one for every kind ("Ann
    spends or uses a token", "It did nothing"), never whether it's kept gear or used up, nor its cost.
  - A drag or Give to is a `transfer` source. It is refused at the giver's min or the receiver's max, with a toast
    saying why (masked for a hidden token).
  - `neverDown` blocks only judging and rules. `spend`, `transfer`, shop, convert and the host's own ± get past it.
  - The `hurt` sound plays when a token goes down from judging, rules or an action, not from spend, shop, transfer or
    convert. (Before, any currency was silent; now the source decides.)
  - **Unique tokens**: rewards, shops and actions skip a unique token someone holds ("Bob has Mario: not given";
    masked as "a token: not given"). Only the host's own ＋ or a drag offers "Bob has Mario: move him to Ann?", as one
    step. A unique token's count is at most 1 per holder and 1 in total; its stock at most 1, or 0 while held.
    It starts with nobody: it has no Start (repair drops one), and in ± Starting values only the first player given it
    starts with it (the checklist warns about more). A reward that counts again (Redo, ↩ Count again, Give to…) after
    someone else got it, or ⇄ Convert for several players, never makes a second: the part of the reward counting again
    is left out first, then the later rewards' ("Bob has Mario: not given"), so whoever got it meanwhile keeps it, and
    only the first player picked converts. A part left out is kept in `Session.droppedGains` (undone with the step that
    caused it), never by changing the score event, and it's judged afresh when its reward stops counting and counts
    again; a reward whose parts were all left out gave nothing (a second ✔ on the same opening can still reward, and
    its 📜 Log row doesn't say it gave them). Worn ones a reward that stopped counting took off are worn again when it
    counts again (`keptGains[…].worn`, each reward's own share). A player taken out of the game (👥 Players' Remove)
    still holds theirs: it isn't given, offered or sold to anyone else until they're back ("Ann has Mario: not
    given"), so restoring them never makes a second.
  - **A 💠 Prize** (a picture or words on a tile's question slide, `SlideElement.gives`, prizes.ts) is the RPG pile on a
    tile: the same two facts (which token, how many) and the same give, `pileFits` (how many fit, or why none) and
    `pileStep` (one step, with quiet words for a 🔒 token). The host's press in the panel's Give group hands it out; being
    the host's own, it offers to move a unique token someone holds, as ＋ 1 does (an RPG pile says "not given").
  - **A max**: a reward that counts again (Redo, ↩ Count again, Give to…) never puts a player past a token's max. What
    would is left out ("Bob can't carry any more Lives: 2 ❤ Lives not given"; masked as "a token: not given"): the
    rewards counting again first, then the latest, only as much as doesn't fit. It's kept in `Session.cutGains`, by
    score event and token, with the same rules as `droppedGains`. Every reward is checked once, as it starts counting,
    whether its tokens have a max yet or not (an empty entry when nothing was left out), so a max given in the editor
    mid-show judges only rewards that start counting after it. A count the host stored stays as it is. A show loaded
    counts its counting rewards with no entry as checked (all of them, saved without `cutGains`; else all but those
    counting again), so loading never trims anything.
  - **A reward undone after the player spent it**: the count stays at its min and the step says "Ann had spent 1 🗝
    Key: not taken back". The Undo writes the shortfall into the stored base, and Redo reverses exactly that
    correction.

## 5. What each person sees

### Authors (editor)

- The tab `📊 Stats & items` becomes **`💠 Tokens & stats`**.
- One **Tokens** list with `＋ Add a token` and presets: 🎟 Tickets (on the plates), 🪙 Gold, ❤ Lives (hearts, on the
  plates), ❤ HP (bar), 💪 Power, 🧪 Potion, ⛑ Helmet (worn), ⚔ Sword (worn), 🍄 Character (one of a kind, with a
  picture), 🏦 Pot (the game's), 👹 Boss HP (an opponent's). Then a short **Stats** list (Text, Yes/no, Tags,
  presets Status and Class), then **Shops** and the plates setting.
- A token row: picture or emoji, name, whose (each player / the game / an opponent), Start, Shows (Everyone, 🔒 Only
  its holder, 🔒 Host only; it had Everyone on the strip and Everyone on the sheet until one plates model), On the
  plates (on text and tags too, for the cards), ▸ More.
- ▸ More: Min, Max, Shown as (number, bar, hearts), Color, Price, Never goes down from play, One of a kind, Spending one
  does… (an action list), "Kept when spent" (spendCost 0) or the cost, Worn on (slot) and the worn look, Description,
  Host notes. Folded, it lists what it holds, as the item's ▸ More does today. Fields the owner matrix rules out are
  not shown.
- Import and export: one CSV for tokens (old item and stat CSVs still import).
- Actions: one kind, **`💠 Give or take tokens`**: [Give | Take | Set to] [3] [🎟 Tickets] [to whoever]. Saved `do:
  'stat'` actions keep their shape; `do: 'item'` actions are migrated. The 🎁 reward button reads `＋ Tokens`.
- Shops: **Charges** lists Points and every player-held token. **For sale** lists tokens other than the one it
  charges. A token's price is counted in whatever the shop charges.
- Map objects: one **💠 Tokens** pile class with a token picker and an amount. A pile that names a game or opponent
  token keeps it (§3's exception), and picking it up adds to that one value; the picker shows that token by its name
  ("🏦 Pot (adds to its one value)"), not as a problem. New piles pick from the tokens players hold.

### Hosts (👥 Players, I, Shift+I)

- Each player's row has one row of token chips: picture or emoji, name for unique ones, count, − and ＋.
- A chip's menu is the one token menu (hostops.ts `tokenMenu`, `docs/CONSOLIDATION-SPEC.md` I.2.7), headed by the token and
  whose it is ("🎟 Tickets · Ann"; masked in one window: "🔒 Token 2"): − 1, ＋ 1, ✎ Set…,
  ▶ Spend 1… (▶ Use for kept gear; masked: ▶ Spend or use; it never asks), Wear / Take off, Give to Bob (Give to Bob…
  with more than one, or masked), ⬇ Drop here (map rounds), 👁 Show on the plates / Hide from the plates (§6). Its
  questions (✎ Set…, how many, moving a one-of-a-kind token) are asked under the chip (`TokenAsk.svelte`). A token on a
  player's score plate or stats-strip card, right-clicked, and a token's name in a player's menu open the same menu
  (asking in the host panel's strip); a game's or opponent's plate and the 🏦 chip have its − 1, ＋ 1, ✎ Set… and 👁, headed "🏦 Pot" and
  asking by its name ("Pot’s new value:").
- `＋ Token…` adds one from the catalog or makes one up for this show.
- Drag any player token from one score plate to another; one Ctrl+Z undoes it.
- ⇄ Convert offers every player-held token.
- The 🔒 rules for one window (`docs/SPEC.md` §6.2) hold everywhere: the panel shows "🔒 Token N" and "•••" for
  hidden and holder-only tokens.

### Viewers (stage, plates, 📺 sheet)

- One kind of chip, `{ kind: 'token' }`, in catalog order. Unique tokens show their picture and name with no number;
  every other token shows its count, even 1.
- The game and opponent plates and the headline work for any token. The stage keeps its size.
- The 📺 sheet shows "Tokens" (with "×2 (1 worn)") and "Stats".

### Players (phones): §8.

## 6. Revealing and hiding mid-show

- `session.shown[tokenId] = true` makes the token **shown on the plates** (a board's thin plates and RPG and board game
  rounds' cards alike, in a round that picked Only these too, never one showing Nothing but the score): an authored
  `'hidden'` or `'holder'`
  token becomes `'sheet'` for this show, and `onPlates` is on. `false` turns `onPlates` off and leaves the audience
  as authored. When the wanted state equals the authored one, the key is deleted.
- The menu item reads 👁 **Show on the plates** when the token is not on the plates now, and **Hide from the plates**
  when it is. With "Nothing but the score" it isn't offered (the plates show no token), except Hide for one shown
  already. Piles of the token dropped during the show (still named as dropped) change their look with it, in the same
  step: hidden again, a 🔒 one is "📦 🔒 a token" on the stage. It is in each token chip's menu in 👥 Players and in the game or opponent plate's right-click menu.
- Per token, for every holder. Show only: never written to the game. One undo step. 💾 Keep in game keeps a pile
  still named as dropped as the game has its token (a 🔒 one "📦 🔒 a token", never its name or picture), named
  for what's left in it.
- The step's `text` names the token ("Showed 💍 Cursed ring on the plates"); its `quiet` is always masked ("Showed
  🔒 Token 2 on the plates"), for both show and hide, since redo rows and toasts reuse the stored strings.
- A reveal must not cause a "+1" pop or a phone verdict line: seed the plates' last counts (`platediff`) so the chip
  simply appears. A hide is silent already.
- Everything that reads visibility with a session in scope uses `liveGame` (see the callers list in the reveal map:
  `toolset.ts` plateThings, headlineField, gamePlates' callers, buy/sell; `flow.ts` gainMoves through its callers;
  `rewards.ts`; `actions.ts` runAction; `hostops.ts`; `shopops.ts`; `ShopControls`, `PlayerCard`, `PlayerSheet`,
  `PlayersTools`, `ShopView`, `StatsStrip`, `playermenu.ts`, `Play.svelte`, `HostPanel.svelte`; and the worn-gear
  avatar drawers).

## 7. Shops without a currency tick

- `StatField.currency` goes. `Shop.currency` stays (UI label "Charges"): a token id or `'score'`, always set.
- Migration pins it: before deleting the ticks, every shop gets `currency = shopCurrency(game, shop)` resolved the old
  way (`'score'` or the stat id). After that, `shopCurrency` has no fallback: unset or missing means points (and
  the checklist warns about a missing token, as `shopCurrencyGone` does).
- New shops (`newShop`, `addShop`, the board's shop space, samples) default to the first player-held token, else
  points.
- Charges may be any player-held token. `balance`, `pay`, `buy`, `sell`, `sellPrice`, `statRoom` work on token counts.
  A shop never stocks or buys back the token it charges.
- `formatPrice` masks the amount when the charged token is hidden from the viewer.
- Gold piles become ordinary token piles (one that added to a game or opponent token, such as the Pot, keeps doing so:
  §3's exception). A pile with no token pinned is pinned at migration to what it resolved to
  (the first ticked currency); one that resolved to nothing becomes a pile that gives nothing, never an empty `item`.

## 8. Phones: each player's own tokens and stats

- **Feature**: add `'sheets'` to `ROOM_FEATURES` (`buzzproto.ts:36`, with a line in its comment) and
  `roomHasSheets()` in `remote.svelte.ts`. Update the feature lists in `buzzer/src/room.test.ts:189,197`. The app sends
  sheets only to a room that lists the feature (an old room's 32 KiB raw-message check still applies).
- **Protocol** (current state, like verdicts; no late rule):
  ```ts
  interface SheetRow { kind: 'token' | 'stat'; name: string; value: string; symbol?: string; qty?: number; worn?: number; group?: 'game' }
  HostState.sheets?: Record<SeatId, SheetRow[]> | null;
  PhoneView.sheet?: SheetRow[];
  ```
  `phoneView` copies only `s.sheets[seat.id]` (next to the verdict line, `buzzproto.ts:767`). The room's `cleanState`
  gets `cleanSheets`: seat ids in the game only, rows rebuilt from known keys, strings clipped, `qty`/`worn` small
  whole numbers, at most 40 rows per seat and about 8 KiB in all. The 8 KiB is shared evenly among the seats given a
  sheet: the host gives one (an empty one too) to every seat with a connected phone, so a seat's share goes by how many
  seats have a phone (public, at least 1), never by every seat in the game nor by what the others' private rows hold.
  A small room, or a big game with few phones in, gets useful sheets; every seat given a sheet keeps one, an empty one
  too (none of its rows, or all left out past its share), so cleaning again (hostState, then the room) has the same
  seats and leaves out nothing more, and the room's total stays within its limit. None only when no seat was given one.
- **Builder**: `phoneSheet(game, session, seatId)` in a new `src/lib/phonesheet.ts`, reading only through
  `visibility.ts` with `viewer = { kind: 'seat', id: seatId }` and `liveGame`. It ignores the plates setting. Rows:
  the seat's tokens (Everyone, holder-only, and any revealed mid-show; never 🔒 Host only), then its stats, then the
  Everyone-visible game and opponent tokens (`group: 'game'`, e.g. 🏦 Pot, 👹 Boss HP). Whitelisted fields only:
  never `hostNotes`, `onUse`, prices, media ids or descriptions. Emoji and text only for now (no pictures).
- `roomState()` (`phones.svelte.ts:360`): `sheets: phonesOn && roomHasSheets() ? sheetsFor(game, session, phoneSeats) :
  null`. "Relevant to the game" (fixed 2026-12-03, `sheetsOn(game, session)`): when the game has nothing a seat could
  see (no player token or stat anyone sees, as the show has it, no game or opponent token everyone sees, no token made
  up during the show), `sheetsFor` is `null` and `sheets` is left out, so a plain game looks as today. Otherwise every
  seat with a phone is given a sheet, an empty one too, even when no seat holds anything: it goes by the game, never by
  who holds what, so Your tokens doesn't vanish from every phone when the only holder's phone drops or they spend their
  last (that told the room who held it). A game whose tokens nobody holds yet (a shop's 🧪 Potion) shows Your tokens
  ("Nothing yet") from the start. An older room drops all-empty sheets, so this needs the buzzer server redeployed.
- Add `phonesheet.ts` to `FILES` in `visibility.guard.test.ts`, and a sentinel test: no host-only token's or stat's name
  ever appears in `hostState().sheets`, and phone A never receives B's sheet (`room.test.ts`).
- **Phone page** (renamed since: the phone's "Your tokens" is now **"Your sheet"**, "Your team’s sheet" on a team, and
  with no token to sum up the line names what's inside, "Stats · The game’s tokens", or hides: CONSOLIDATION-SPEC E4):
  a one-line summary under `#me` ("🎟 3 · 🪙 12 · ⛑ Helmet ×2") and a "Your tokens" button that opens a
  modal like `#any` with the full list (tokens, worn counts, stats, then "The game"). Built with `textContent`
  only; helpers `sheetSummary` and `sheetRowText` in `buzzer/phone/lines.ts`, tested in `lines.test.ts`. Hidden when
  `v.sheet` is absent: the room sends every seated phone a sheet, an empty one too, whenever the host sends sheets
  (`phoneView`), so all of them show the line and the button alike ("Nothing yet" in an empty list), and none when the
  game has nothing a seat could see (`sheetsOn`). Nothing on the seat pickers; while buzzers are armed only the summary line shows.
- **Holder-only rows on the phone's face** (fixed 2026-12-03): the summary line is always in sight, so a neighbour can
  read it. A row only its holder sees carries `holder: true` (`SheetRow`; set by `phoneSheet` from the field's
  visibility as the show has it now, so a token shown on the plates mid-show loses it; `cleanSheetRow` lets it through
  only when it is `true`, at the host and in the room). The phone keeps those tokens off the summary line, not even
  counted (a count, or the line showing up for that seat alone, would say who holds a secret role, or that a 🔒 token
  was just given quietly): "🎟 3", or nothing when every token is secret. Its Your tokens list marks each such row
  "🔒 only you" ("🔒 only your team" with teams). Holder-only stats get the mark
  too (stats are never on the line). Phones from before the flag ignore it and show the row as before.
- Teams: the seat is the team, so every member sees the team's tokens. A phone that takes a freed seat sees that
  seat's tokens at once (the host controls seats).
  - **Decided (owner):** holder-only tokens show on the holder's phone as designed, and 🔒 Lock seats is the guard. A
    phone can leave its seat for one never claimed (or, with teams, join another team) while seats aren't locked, and
    then read that seat's holder-only tokens. So when the game has a holder-only token or stat (as the show has them:
    one shown on the plates counts as everyone's), phone buzzers are on, a room is up and its seats aren't locked, the
    host panel shows "🔒 Lock seats so players can't switch seats and peek." with a 🔒 Lock seats button, by the room's
    own 🔒 Lock seats box (▶ Play's 📱 card before the game, the 📱 chip's list in it). It names no token, and goes once
    the seats are locked (`lockSeatsHint` in `phonesheet.ts`).
- `docs/SPEC.md:1002` ("Phase 1 sends phones no stats or items") is updated.
- e2e: `buzzerroom.mjs` (a's phone shows only a's rows and no host-only row) and `counters.mjs` or a phone file with
  `startBuzzer()`.

## 9. Migration (no `GAME_VERSION` bump; detected by shape, idempotent)

`migrateGame`, when `items` is non-empty or any stat has `currency`:

1. Pin shops' and piles' currencies (§7) first.
2. Each `ItemDef` becomes a number `StatField` with the same id: `min: 0`, `start: 0`, no max, `audience: secret ?
   'hidden' : 'sheet'`, `onPlates: !secret` (but see step 5), `spendCost: wearable ? 0 : 1`, `icon`, `description`,
   `hostNotes`, `price`, `wearable`, `onUse` copied; `stackable` dropped; no `unique`. Former counters come first in
   the list, then former items.
3. An id clash with a stat gets a fresh id, and every reference is remapped.
4. `do: 'item'` give/take becomes `do: 'stat'` add ±qty, in every list `allActions` and `ownIds` walk (Use, objects,
   spaces, wheels, clue/category/row `onRight`).
5. `settings.plates: 'items'`: removed; former counters get `onPlates` off and former items keep theirs. Plain
   (`undefined`) plates: former items get `onPlates` on (they showed before). Repair must not undo this.
6. Currency piles become token piles. `StatField.currency` deleted. Presets lose it.

`migrateSession`:

- `stats[p][id]` = the sum of the item entries' qty minus `gainSum` of the converted gains (as `putStat` stores).
  Entries in `granted` never handed out are clamped at 0.
- `worn[p][id]` = the number of entries with `equipped`.
- Made-up entries (`item: null`) become one `madeUp` token per distinct name.
- `WorldState.added` objects convert like the game's objects.
- Every `actionLog` and `actionRedo` `before`/`after` snapshot goes through the same converter (precedent:
  `rekeySlideItems`, `session.ts:2029`). A snapshot that won't convert is trimmed with everything older, and the log
  notes "Undo starts here: the show was updated".
- `ScoreEvent.gain` (`savedGain`) folds items into stats.

## 10. Tests

- Migration first: extend `consolidated()` in `migrate.test.ts`; update the `OLD_GAME_FILE` / `V1_GAME_FILE`
  goldens (only their LOADED outputs change); add a mid-show golden with inventories, `granted`, `gain.items`, worn
  gear, made-up entries and Undo/Redo snapshots, then undo and redo after loading; the plates migration staying put
  through repair; currency pins (`migrate.test.ts:1177` expectation changes); old currency piles and dropped objects.
- Unit: spend, shop and drag get past `neverDown` and judging doesn't; the undo-after-spend base correction and
  exact redo; unique skipping and the move offer; masked numbering stable across a reveal; reveal/hide `quiet`;
  `liveGame`; the owner matrix in repair; holder visibility; plus the existing `hostops`, `toolset`, `shopops`,
  `samples`, `usage`, `validate`, `refs`, `roundcopy`, `layers`, `rpgpresets`, `clipboard` tests updated.
- e2e: `counters.mjs` (labels, the plates setting, `[data-plate-chip]`, dragging a 🎟, a former item spent, a
  reveal and hide with the one-window panel masked) — it runs on this Windows machine, so new checks go here.
  `rpg.mjs` (masks, Helmet "×2 (1 worn)", Gold dropped and partly picked up), `worldfixes.mjs:362`, `boardgame.mjs:750`
  and the piece wording, `savedcards.mjs:810`, the phone files. `rpg.mjs` and several phone files fail here at
  baseline (fonts), so CI confirms them.

## 11. Docs

`docs/SPEC.md` §6.2 wording, `docs/GAMES-MAKER-SPEC.md`, `docs/hosting.md`, `docs/keyboard-shortcuts.md`,
`docs/making-games.md`, `src/play/hostkeys.ts`, `src/lib/keylist.ts`, and `CHANGELOG.md` (one Added line for tokens, one
for the reveal, one for phones; a Changed line saying older app versions lose icons, spend results and worn looks
when they open a game saved by this one).
