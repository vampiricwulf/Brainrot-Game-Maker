# The host side's tokens, turns and players: the build spec

**Status:** revision 1 (2026-12-11), **built** (2026-12-12): all thirty build steps, in order, each in its own commit
(short hashes; a fix that followed a step is listed after it in brackets). Package 1: 1 `5392777`, 2 `1b398ee`,
3 `2d942cc`, 4 `3d7f874`, 5 `28d29d7`, 6 `0ba8fde` [`9645d79`, `0e6713b`]. Package 2: 7 `d93b2c9`, 8 `36db934`
[`3a46d1d`], 9 `e5e7e16`, 10 `d859fba` [`f54bb27`, `d89de43`], 11 `1d76ed3` [`e971f22`], 12 `c0606c1` [`31b449f`],
13 `ee883f6`, 14 `4415c8f`, 15 `aa11f4f`; then [`12425dc`, `0cac073`, `40e6cd9`, `472c6af`, `fc156e4`, `5339251`,
`79e5932`, `6a356e5`, `8f53735`, `f3c81d9`, `37f7971`, `7d26c2e`, `24bb015`, `b9d98f8`, `4d1dc8a`, `c1abdad`].
Package 3: 16 `1baef33`, 17 `0eb5c10`, 18 `6fd7d8b`, 19 `2e8f0f2`, 20 `4a4b1cf`, 21 `6fdeb29`, 22 `627cd89`, 23
`fe1d447`; then [`b2246b6`, `77ae5d1`, `19a7f51`, `839bfe9`, `b8e8c62`, `02d9257`, `8a1634f`, `b620c16`, `dc49f5b`,
`1c98457`, `c9a1e8d`, `528c582`, `292b1b7`, `6553d5f`]. Package 4: 24 `81a98b3`, 25 `bf9e716`, 26 `c40b67d`
[`2b1df3f`, `0b3f3a4`, `d8b9cf5`, `837a00a`, `fe2580a`], 27 `e31a13a`, 28 `f3c5930`, 29 `5cd07ed`, 30 the commit that
wrote this line ("Docs: the specs and the keys list catch up…"). Where the build is not quite the text: a player's
token lines (4.4) list a plain count at 0 too, as its plate does ("Stars ×0"), things only while held; ▶ Spend is on a
line only when spending it does something (3.4's rule); without its token menu's asks a menu line keeps − 1 · ＋ 1;
the Bank's "What Ann holds" is in the tools row's Bank with one player picked (in 👥 Players her card is beside it);
✎ Edit players folds the roster only where there are cards (a game with tokens or stats, RPG and board game rounds),
and ✎ Rename… or F2 opens it for that time. Needs a token (4.5) asks which holder on an RPG object's card (and
Shift+click or Run it anyway there); a board game's space, zone and owed buttons name it and run only for whom they
name (selected, else whose turn it is: no holder elsewhere on the board), say two holders or nobody in words (select
one and press again), and Shift+click runs them without it (no Run it anyway: a toast has no button); ▶ Run all and
the blue button never overrule, run nothing of a list while a token stops one of it, and a list with such a button
never runs by itself. A button for Everyone or The party runs for them all: a pick (or the selection) says whose
token pays. In one window with a 🔒 token, two candidates are asked "Who is it for?" among those it's for, never only
the holders, and a button's tooltip is the same whether the one picked holds it or not. The owner's four answers are the last section;
where the audit's text and an answer differ, the answer wins. Every claim about "today" below is read from code in
`main` at `0699441c` (v2.77.0), or measured in the app built from it. Every line number comes with the function's name
or the words on the line: **find the place by those**, not by the number.

**The request.** An audit of the host side (the editor's token pages, hosting a board game and an adventure, the host
panel across round kinds, and tokens made on the fly in a Jeopardy show) found thirteen awkward things and proposed four
packages. This spec turns the four into work:

1. **Quick repairs:** eleven things that are wrong or silent today. → **Package 1.**
2. **One "make a token" box, on anything:** in the editor, then in a show, a game with no tokens included: tokens on the
   fly in a live Jeopardy show are to be as easy as anywhere else. → **Package 2.**
3. **One turn controller:** in a board game the blue button is the turn. → **Package 3.**
4. **The players, and "who is this for", in one place.** → **Package 4.**

**The rules every package keeps.**

- In one window the host panel is on stream. It never shows a 🔒 token's name or count, who holds one, a hidden or
  covered thing, a prize viewers haven't seen, a card's words, a typed answer or a file name. Each package has a
  "One window" part that says how it keeps this.
- The stage keeps its size. A new box is drawn in the panel (over the tools row, or beside the stage), never by
  shrinking the stage.
- Older saves and kept shows keep working. **Every saved field added here is optional, and a game without it plays as
  it does today.** The fields are listed once, in "Saved fields", below.
- Leaving a round stays a click: no key added here leaves a round, and 🏆 Results ▶ is a click.
- Every change the host makes in a show is one undo step, and its words in one window never name a 🔒 token.
- A feature folds into the home its idea has (the owner's standing choice): no new window, no new tab. 👥 Players (I)
  and the 🏦 Bank (Shift+B) keep their names and keys; the 🏦 chip still shows only once a token exists.
- ▶ Spend never asks. The Bank is a list, not a supply: giving Gold from it never touches a pile of Gold.
- No test contacts the real buzzer server, a live room or GitHub (`CLAUDE.md`).

**Saved fields this spec adds** (all optional; left out, today's behaviour):

| Field | Where | Says | Package |
| --- | --- | --- | --- |
| `last.ranPass?: Id[]` | `BoardGameState.last` (`model.ts:4116`) | the passed spaces whose "when passed" list ran in this move | 1 |
| `ownWords?: true` | `ObjectRole` (`model.ts:2076`) | the host gave this pile a name of its own: it doesn't follow its token's | 2 |
| a prize's `clue` may be a moment's key | `PrizeGiven.clue` (`model.ts:1498`) | a prize given off a slide that isn't a tile's question | 2 |
| `keptTokens?: Id[]` | `Session` | tonight's tokens already written into the game with 💾 Keep for next time | 2 |
| `selfRun?: true` | `BoardGameRound` (`model.ts:4069`) | the round's rule "Spaces act by themselves" | 3 |
| `last.said?: string` | `BoardGameState.last` | the stage's line for this move, in words viewers may read | 3 |
| `last.byHand?: true`, `last.extra?: true` | `BoardGameState.last` | the move was made by hand; the move came from a token's ▶ Spend | 3 |
| `results?: RollResult[]` | the `dice` action (`model.ts:1877`, `do: 'dice'`) | what each total does ("5 or more: …") | 3 |
| `leaveEndsTurn?: true` | `BoardZone` (`model.ts:4057`) | the zone's tick "Leaving ends the turn" | 3 |
| `turns?: true` | `RpgRound` (`model.ts:2103`) | the adventure's rule "Players take turns" | 3 |
| `needs?: { token: Id; qty?: number; uses?: true }` | every `Action` | the button's "Needs a token" | 4 |

An older version of the app keeps each of these unread: none changes the meaning of a field it knows. `repair` in
`model.ts` checks each as it checks its neighbours (a wrong type is dropped, a token id that is gone is the
checklist's to say, as a pile's is).

**What "Spaces act by themselves" is on for.** Only board games **created from now on**: `newBoardGameRound`
(`src/lib/boardgame.ts:100`) sets `selfRun: true`, and every way a new board game is made goes through it (＋ Add round
in `Editor.svelte:322`, and the built-in templates `loop20Round`, `raceRound` and the sample game's board in
`src/lib/samples.ts:257`, `:287`, `:319`). A round read from a file, pasted, copied or resumed keeps what it has: one
without the field confirms, as today. The hand-written games in `src/lib/goldengames.ts` stand for saved games and are
not changed.

---

## Package 1. Quick repairs

Eleven repairs. None changes a rule the owner set. Each is one behaviour with its test. The audit's twelfth ("the Amount
row should not open on a number key") is **not here**: the audit dropped it itself, as the row opens on purpose (number,
amount, Enter gives points). What was wrong with it is the layout, which is Package 4's.

### 1.1 The check before Next turn names what passing owes, and runs it

**Today.** `landingItems` (`src/play/host/goon.ts:2175-2225`) reads only `sp.onLand` of `last.landed`. It never looks
at `last.passed`, so the check after N says "Ann landed on Coin: its actions haven’t run" and its
"▶ Run Coin’s actions ▶ next turn" runs the landing alone (`boardLanding`, `src/play/host/midgame.svelte.ts:353-358`).
A passing bonus is only a button in the turn box's landing box ("Passed Start:", `BoardHost.svelte:699-727`, from
`passed` at `:111-118`), and nothing records that it ran: `BoardGameState.last.ran` is the landing's alone.

**What changes.**

- `runSpace(…, 'onPass')` (`src/play/boardgame/bgops.ts:285-346`) adds the space's id to `last.ranPass` inside its
  step, so an Undo takes it back. A helper `passOwed(round, bs)` in `bgops.ts` returns the passed spaces that have a
  "when passed" list not in `ranPass` (the same spaces `BoardHost`'s `passed` shows: none when `last.back`).
  `BoardHost`'s Passed buttons show `✓` and can't be pressed twice once their space is in `ranPass`.
- `landingItems` builds its item from what is owed: the passing lists in the order passed, then the landing's. Its
  one button runs them all, each as its own undo step, through a new `boardOwed` in `midgame.svelte.ts` (which
  `boardLanding` becomes: passes first, then the landing).
- With only passing owed (a plain space landed on) the check still asks: that is the bug.

**Words** (`whose` as today: the space's name, or "its" for a secret space not shown yet).

| Where | Words |
| --- | --- |
| The check's line, passing and landing owed | `Ann passed Start and landed on Coin: their actions haven’t run (+$200, Coins +2).` |
| The check's line, only passing owed | `Ann passed Start: its actions haven’t run (+$200).` |
| Its button, everything instant | `▶ Run them ▶ next turn` (one space: `▶ Run Start’s actions ▶ next turn`, as today) |
| Its button, something waits for the host | `▶ Run them` (after: `Their actions are on… then Next turn ▶ (N) when it’s played out`) |
| N again | `Next turn anyway: their actions don’t run` |
| A passed space that is secret in one window | it is `a space`: `Ann passed a space and landed on Coin: …` |

**Files.** `goon.ts`, `bgops.ts`, `midgame.svelte.ts`, `BoardHost.svelte`, `model.ts` (`ranPass`, its repair).
**Tests.** Unit (`goon.test.ts`): passing owed alone asks; both owed give one item naming both; `ranPass` empties it.
Unit (`bgops` test): `runSpace(…, 'onPass')` records and Undo clears. E2E (`boardgame.mjs`): a piece moved past a
"+$50 when passed" space, N, Enter: the +$50 is given and the turn goes on.

### 1.2 After a way is picked inside the check, Enter runs what its button says

**Today.** At a fork, N opens the check; the way picked on one of the check's own buttons leaves the keys on the
check's tick box, and `checkKey` (`src/play/Play.svelte:3969-4003`) then returns early for Enter on
`t === tabbedTo && t.closest('[data-goon] :is(button, input)')` (`:3981`): the button reads
"▶ Run Again’s actions ▶ next turn ⏎" and Enter does nothing. The audit saw it three times; it doesn't happen when the
way is picked in the turn box or on the stage. (`walk/revise/r1.mjs` in the audit's scratch folder has the steps.)

**What changes.** The builder reproduces it first in the built app, then fixes the cause found. What must hold after:
when one of the check's buttons has run and the check stays open, the keys go back to the check's card itself (as
`GoOnCheck.svelte`'s `onMount` gives them, `:137-147`) and `tabbedTo` is forgotten, so Enter is the main button's again.
A tick box or button reached with Tab still takes Enter and Space itself.

**Files.** `GoOnCheck.svelte`, `Play.svelte` (`checkKey`, the `onfocusin` that keeps `tabbedTo`, `:7421-7444`).
**Tests.** E2E (`goon.mjs`): fork, N, the way clicked in the check, Enter: the landing ran and the turn went on.

### 1.3 The landings tick says what it does, and a skipped landing is said

**Today.** The check's tick reads "Don’t ask about landings again this game" (`CHECK.dontAsk`,
`src/play/host/verbs.ts:63-93`; drawn at `GoOnCheck.svelte:281-289`). Ticked, `quieted` (`goon.ts:2410`) drops the
landing's item without a word: N goes to the next turn and the space's actions never run, for the rest of the game
(`Session.goonQuiet`, `model.ts:1709`).

**What changes.** The tick's label for landings says the consequence. Each time a landing (or, after 1.1, a passing
list) is passed over because of it, a toast says so, for 5 seconds. Nothing else about the tick changes here; Package 3
takes the tick away for board-game landings altogether.

| Where | Words |
| --- | --- |
| The tick, for landings | `Don’t ask about landings again this game: Next turn ▶ will skip them` |
| Said when ticked (as `quietKind` says today, `Play.svelte:3913-3917`) | `Landings won’t be asked about: Next turn ▶ skips their actions` |
| The toast at each skip | `Coin’s actions didn’t run (landings aren’t asked about). Ctrl+Z, then its buttons in the turn box` |
| The same, a secret space in one window | `A space’s actions didn’t run (landings aren’t asked about). Ctrl+Z, then its buttons in the turn box` |

**Files.** `verbs.ts`, `goon.ts` (a `skipped` list beside `quieted`), `Play.svelte` (`goOn`, the toast).
**Tests.** Unit (`verbs.test.ts`, `goon.test.ts`). E2E (`goon.mjs`): tick, land, N: the toast is there.

### 1.4 A made-up token is on a plate only while its player holds some

**Today.** On a player's card a made-up token shows only while held (`chipShown`, `src/lib/tokens.ts:64-67`), and
`docs/hosting.md` says the same of the plates. But `plateThings` (`src/lib/toolset.ts:513-535`) leaves a token at 0
out only by `chipAtZero` (`:501-504`), which a made-up counter passes: with 👁 Show on the plates, every plate reads
"🍄 Mushroom 0".

**What changes.** `plateThings` leaves a token of `session.madeUp` out at 0, whatever `chipAtZero` says. (Package 2
lets tonight's token be one of a kind; that kind is already left out at 0.)

**Files.** `toolset.ts`. **Tests.** Unit (`toolset` test beside it): a made-up token on the plates, held by Ann only,
is on Ann's plate alone. E2E (`bank.mjs`): the same on the stage.

### 1.5 A made-up token has no dead "▶ Spend 1", and a give from 👥 Players is said

**Today.** `tokenMenu` (`src/play/rpg/hostops.ts`, the lines "Any token can be spent", `:1604-1607`) offers
`spendLabel(f)` for every token that costs one to spend: a made-up token gets "▶ Spend 1", which does what "− 1" above
it does. And `giveMadeUp` on a player's card (`src/play/rpg/PlayerCard.svelte:209-217`) makes its step with no toast,
where the Bank toasts.

**What changes.** A token of `session.madeUp` with no `onUse` has no ▶ Spend line. `giveMadeUp` toasts its step's
words for 3 seconds, as `bankNew` does (in one window the step's quiet words, by `stepText`).

**Files.** `hostops.ts`, `PlayerCard.svelte`. **Tests.** Unit (`hostops.test.ts`): no Spend line. E2E (`bank.mjs`).

### 1.6 The Bank's new name waits for who gets it

**Today.** 🏦 Bank › "＋ Something new…" (`src/play/host/Bank.svelte:369-377`, `naming` at `:79`) hands the name to
`bankNew` (`hostops.ts:1450-1463`), which answers "Click who gets it first" when nobody is picked, and the typed name
is gone.

**What changes.** With nobody picked, the name stays in the Bank as a line of its own at the top of the list, and the
next player picked (a click on a name, or 1–9) gets it in one step. ✕ on the line, or Esc, drops it. The line is the
Bank's own state: nothing is saved, and closing the Bank drops it. (Package 2 replaces the name box with the 💠 New
token box; the waiting line stays as this.)

| Where | Words |
| --- | --- |
| The waiting line | `“Mushroom” is ready: click who gets it (1–9)` · `✕` (title `Don’t make it`) |
| On touch | `“Mushroom” is ready: tap who gets it` |

**Files.** `Bank.svelte`, `hostops.ts`. **Tests.** E2E (`bank.mjs`): name typed with nobody picked, then 2: Bob has it.

### 1.7 In the Bank and on a card, a name the game has gives that token

**Today.** `makeUpToken` (`tokens.ts:99-109`) matches the name against tonight's made-up tokens only: typing "Crown" in
a game that has a Crown makes a second one. A tile already uses the game's (`tokenNamed`, `src/lib/prizes.ts:37-40`).

**What changes.** `bankNew` and `giveMadeUp` first look the name up with `tokenNamed(liveGame(game, session), name)`
(any case, the players' tokens). A match is given as the Bank gives it (`bankGive`, `hostops.ts:1393-1443`), with the
Bank's rule for a one of a kind someone else holds: a click asks, Shift+click moves (`uniqueOffer`,
`tokens.ts:139-149`).

**One window.** A name that matches a token the Bank doesn't list there (a 🔒 one, or a prize viewers haven't seen:
`prizeHeldBack`, `prizes.ts:95`) is neither given nor made a second time: the box says only `Pick another name`.
(The host typed the name on stream themselves; the answer adds only that it can't be used.)

| Where | Words |
| --- | --- |
| The toast, a match | `“Crown” is a token already: Ann gets it` |
| A match nobody may be told of, one window | `Pick another name` |

**Files.** `hostops.ts`, `PlayerCard.svelte`, `tokens.ts`. **Tests.** Unit (`hostops.test.ts`): the game's token is
given, no second one made; one window refuses a 🔒 name without naming it. E2E (`bank.mjs`).

### 1.8 On a tile, a reused name gives the old token this picture if it had none

**Today.** `usePrizeToken` (`src/editor/prizetoken.ts`, its last lines) sets the picture to give the token of that
name and toasts "“Crown” is a token already: this picture gives it now". A Crown with no picture stays without one.

**What changes.** When the token has no `icon` and the call came with a picture, the same step sets it.

| Where | Words |
| --- | --- |
| The toast, the token had no picture | `“Crown” is a token already: this picture gives it now, and is its picture` |
| The step | `“Crown” gets this picture, which gives it` |

**Files.** `prizetoken.ts`. **Tests.** Unit (`src/editor/prize.test.ts`).

### 1.9 A one of a kind given by hand takes its pile off the map

**Today.** Mario given from the Bank, or with ＋ 1 on a card (`bump`, `PlayerCard.svelte:190-195`; the token menu's
`＋ 1`), leaves Mario's pile on its screen: the object's card still says "✋ Ann picks up Mario", and the press answers
"Bob has Mario".

**What changes.** A new `takeUniquePiles(game, session, f)` beside `pileStep` in `tokens.ts`: for a one-of-a-kind
token only, every pile of it (`role.class === 'item'`, `role.item === f.id`, not `nothing`) on a screen of a world this
show has played is marked taken (`override(st, el.id).taken = true`, as `pickUp` does at `hostops.ts:1064-1065`). It is
called inside the give's own step by `giveToken`'s callers that give by hand (`bankGive`, the token menu's ＋ 1, a
card's `bump` and `addNew`, a drop of a token on a card), and only when the give happened. Undo puts the pile back
with the token. A pile of Gold, or of any counted token, is never touched. A prize picture on a tile is not a pile and
stays (its ✓ says where it went).

**Files.** `tokens.ts`, `hostops.ts`, `PlayerCard.svelte`. **Tests.** Unit (`tokens` test): the pile goes with the
give and comes back with Undo; Gold's stays. E2E (`rpg.mjs`).

### 1.10 A "Host picks who" button that gives a one of a kind asks who

**Today.** An object's button runs for `chosen: who`, and `who` is everyone on the screen when nobody is picked
(`objectActs`, `hostops.ts:660-865`; `targets`' `'ask'` case, `src/lib/actions.ts:126-148`). A Crown then goes to the
first of them, and the toast contradicts itself ("Crown +1: Ann · Ann has Crown: not given", `actions.ts:490-498`).

**What changes.** A button whose list gives a one-of-a-kind token to "Host picks who" (or to the selected players),
with more than one player to go to, doesn't run: it asks, as a button with nobody to run for asks today
(`asks: 'who'`, `hostops.ts:829`, `:843`), and runs on the one name picked on its card (a click or 1–9). The same in a
zone's and a space's card (`runZoneAction`, `bgops.ts:167-190`). Package 4 makes one rule of "who" for every button;
this repair is the one case that is wrong today.

| Where | Words |
| --- | --- |
| The button's answer | `Pick who gets Crown first` (one window, a token viewers may not read: `Pick who it’s for first`) |
| Its menu line's hint | `Pick who it’s for on its card` (as today) |

**Files.** `hostops.ts`, `bgops.ts`, `actions.ts` (a `givesUnique(a, game)` beside `needsPlayers`, `:328`).
**Tests.** Unit (`hostops.test.ts`, `actions` test). E2E (`rpg.mjs`): a Chest that gives a Crown, nobody picked: it
asks; 1: Ann has it.

### 1.11 A question space starts with its lander picked

**Today.** A space's ❓ question with "Who answers" left at everyone goes up with nobody picked: the host presses the
lander's number, then ✔. The check already takes the lander as the one to mark (`questionItems`, `goon.ts:2262-2315`:
`t.last ? [t.last.playerId]`), but the panel doesn't.

**What changes.** When a landing's own list puts a question up (`boardLanding`, and a space's button pressed for the
lander), and nobody is selected, the panel selects the lander: ✔ marks them at once. A host who wants someone else
presses their number, as today. Eight inputs become six.

**Files.** `midgame.svelte.ts`, `Play.svelte` (the selection is Play's). **Tests.** E2E (`boardgame.mjs`): land on a
question space, run it: the lander's chip is selected and ✔ marks them.

### Package 1: keys, touch, one window, older saves, docs

- **Keys.** None is new. Enter in the check does what its button says again (1.2). In the Bank, 1–9 give a waiting
  name as they pick a player (1.6); on a card that asks who, 1–9 answer (1.10).
- **Touch.** The waiting line's ✕ and a card's names are the Bank's and the card's own buttons, at their sizes; a tap
  is a click. Nothing here needs a hover or a right-click.
- **One window.** 1.3, 1.7 and 1.10 have their masked words above. Nothing else here puts new words in the panel.
- **Older saves.** One new optional field (`last.ranPass`). A show kept before it has none: its last move's passing
  buttons can be pressed as today.
- **Docs.** `docs/hosting.md`: "The check before going on" (the landings tick, 1.3), "Board game rounds" (passing is
  asked about and run, 1.1; the lander picked, 1.11), "Tools" (the Bank's waiting name and a name the game has, 1.6,
  1.7; a made-up token on the plates, 1.4). `docs/making-games.md`: a tile's reused name (1.8).
- **Changelog** (`## Unreleased`, `### Fixed`):
  - `Board game: the check before Next turn ▶ now names what a piece passed as well as where it landed, and its button runs both. A passing bonus was never asked about.`
  - `Board game: after picking the way at a fork inside the check, Enter runs what the button says.`
  - `The check's "Don't ask about landings again" says that Next turn ▶ will skip them, and each skipped landing is said.`
  - `A token made up during a show is on a score plate only while that player holds some (it read "Mushroom 0" on every plate), has no "▶ Spend 1" that did nothing, and is toasted when given from 👥 Players.`
  - `Bank: a new token's name waits for you to click who gets it, and a name the game already has gives that token.`
  - `Editor: on a tile, a picture given an existing token's name becomes that token's picture if it had none.`
  - `A one-of-a-kind token given from the Bank or a player's card takes its pile off the map (Undo puts it back).`
  - `A "Host picks who" button that gives a one-of-a-kind token asks who gets it. A question space starts with the player who landed picked.`

---

## Package 2. One "make a token" box, on anything

### 2.1 Today

A token is made in seven places, each with its own words and its own limits.

| Where | Words today | What it makes | Code |
| --- | --- | --- | --- |
| A tile's slide, 💠 Tokens ▾ | "＋ Add new token…" | a name box, then a one of a kind on the plates, and its prize | `TokensAdd.svelte`, `PrizeAdd.svelte`, `TokenNameBox.svelte` |
| A tile's picture, 💠 Prize in the inspector | "＋ New token from this picture…" (pictures only) | the same, with the picture | `src/editor/slide/Inspector.svelte:739-766` (`makeToken`, `:750`) |
| An adventure screen, 💠 Tokens ▾ | "＋ Add new token here" | "Token N", priced 1, and a text pile of it | `newTokenHere`, `src/editor/rpg/ScreenEditor.svelte:78-88`, `:139-146` |
| 💠 Tokens & stats | "＋ Add a token" | "Token N", a row to fill in | `freshToken`, `src/editor/StatsItemsEditor.svelte:101-107`, `:606` |
| A pile's token list | "One named after it (made up when picked up)" | nothing until a show | `src/editor/rpg/ObjectPanel.svelte:218-247` |
| The 🏦 Bank, in a show | "＋ Something new…" | a bare name, a count, for tonight | `Bank.svelte:369-377`, `bankNew` |
| A player's card, in a show | "Something new (this show only)…" | the same | `PlayerCard.svelte:382-396` |

And where a token is only *picked*, none can be made: a button's 💠 Give or take tokens says "Add a token in 💠 Tokens &
stats" in plain text (`src/editor/rpg/ActionListEditor.svelte:630-640`), as do a pile with no tokens yet
(`ObjectPanel.svelte:247`) and the tile inspector (`Inspector.svelte:764`); 🎁 rewards and a shop's
"＋ Add token to sell ▾" (`StatsItemsEditor.svelte:1116`) list only what exists.

Three things the audit found follow from this:

- **A picture on an adventure screen can't become a token.** Setting its class to 💠 Tokens makes it a pile of the
  game's *first* token (`setClass`, `ObjectPanel.svelte:51-78`: `el.role.item = playerTokens(game)[0]?.id`). The way
  round is 10 to 17 clicks over two pages.
- **In a show a new token is only a name.** `makeUpToken` (`tokens.ts:99-109`) takes a name and nothing else: no
  picture, never one of a kind.
- **In a Jeopardy game with no tokens, none can be made at all.** There is no 🏦 chip, Shift+B answers "This game has
  no tokens" (`bankKey`, `Play.svelte:6761-6763`), and players have no cards (`toolsetOn`, `Play.svelte:583`; `tools`
  in `playerMenu`, `src/play/playermenu.ts:98`). In a game that has one, only two of eight ways tried work, and a
  picture or words on a slide can become a token in none of them (the stage's menus: `itemMenu`,
  `src/play/host/stageops.ts:327`; `placedMenu`, `:425-477`; `stageMenu`, `Play.svelte:6263`). The walk's notes are
  `walk/jeopardy-fly/FINDINGS.md` in the audit's scratch folder.

### 2.2 The box

One small box, the same in the editor and in a show. It is `PrizeAdd`'s box of today (`role="dialog"`,
`aria-label="New token"`) with a look and three ticks, so nothing has to be finished on another page.

> **💠 New token** · Name [........] · Look: this picture · ☑ One of a kind · ☑ On the plates · ☐ 🔒 Host only ·
> **＋ Make token** · Cancel

- **The name box starts empty.** It is filled in only from words the host typed: a text box's own words (its first
  line, to 40 characters), an object's Name where the host typed one, a board space's name. Never from a file's name:
  `TokenNameBox.svelte`'s rule stays ("always empty to start so a file name never reaches the stream"). The builder
  checks that no path fills `el.name` from a file; one that does is not read here.
- **The look** is the thing it is made from: a picture is the token's picture (`icon`), a text box's words are its
  name and it has no picture, a board space gives its picture or its emoji (`icon` or `mark`). With no thing (a bare
  name: the Bank, a player's card, a list's "＋ New token…") the line is an emoji box instead, which may stay empty.
  A shape, a video, a sound or a link is not offered the line at all (`canGive`, `src/editor/prizetoken.ts`: a picture
  or a text box).
- **How the ticks start.** Made from a thing: one of a kind and on the plates, as a tile's is today
  (`newPrizeToken`, `prizes.ts:47-62`). Made from a bare name: a count, on the plates. 🔒 Host only starts off.
- **A name the game has** gives that token and says so. The ticks go grey (the token keeps its own), the button
  reads "Use Crown", and a picture is given to a token that had none (1.8). In a show the Bank's rule holds for a one
  of a kind someone holds (1.7).
- **What it makes:** `{ type: 'number', start: 0, min: 0, audience: 'sheet' (🔒: 'hidden'), onPlates, unique, icon
  or symbol, color: nextTokenColor }`, as `newPrizeToken` does. In the editor it goes into `game.statFields`; in a
  show into `session.madeUp` (2.6).

One piece of logic, `src/lib/newtoken.ts` (`tokenDraft(from)`: the look and how the ticks start; `tokenFrom(draft)`:
the `StatField`; `draftProblem(game, draft, viewer)`: the name is empty, taken, or may not be said), and one component,
`src/lib/TokenBox.svelte`, used by the editor and by play. `TokenNameBox.svelte` goes; `newPrizeToken` and
`makeUpToken` become calls of `tokenFrom`.

**The box's words.**

| Part | Words |
| --- | --- |
| Heading | `💠 New token` |
| Name | label `Name`, placeholder `Its name` |
| Look, a picture | `Look: this picture` (its thumbnail beside it) |
| Look, a text box | `Look: its words` |
| Look, a space's emoji | `Look: 🛒` |
| Look, a bare name | label `Emoji`, placeholder `🍄`, title `An emoji to show with its name (or leave it empty)` |
| Tick | `One of a kind`, title `Only one exists: one player holds it at a time` |
| Tick | `On the plates`, title `Shows on its holder’s score plate` |
| Tick | `🔒 Host only`, title `Viewers never see it, or who holds it` |
| Buttons | `＋ Make token` (Enter) · `Cancel` (Esc) |
| A name the game has | under the name: `“Crown” is a token already: this uses it`; the button: `Use Crown` |
| An empty name | the button is off, title `Type its name first` |
| A name the panel may not say (a show, one window: 1.7) | under the name: `Pick another name`; the button is off |
| In a show: who gets it | `For Ann` (a click on another name, or 1–9, changes it) · nobody yet: `For: pick who (1–9)`, on touch `For: tap who` |
| In a show, one window | in place of the 🔒 tick: `🔒 Host only: from its menu afterwards (what you type here is on stream)` |

**One label for the act.** Where a token is made from a thing: `💠 Make this a token…` (editor), `💠 Make it a
token…` (show). Everywhere else: `＋ New token…`. These replace all seven wordings of 2.1.

### 2.3 In the editor, step i: on any picture or text box

- **A tile's slide.** Right-click a picture or a text box › `💠 Make this a token…` (`SlideEditor.svelte`'s
  `menuextras`, `:1289`), and the same line in the inspector's 💠 Prize list in place of "＋ New token from this
  picture…" (now for text boxes too). It becomes a prize of the new token, as today.
- **An adventure screen.** The same line on any picture or text box (`ScreenEditor.svelte`'s `menuextras`,
  `:101-128`) and in the object's panel. The thing becomes a pile of the new token (`role: { class: 'item', item,
  qty: 1 }`). Setting a thing's class to 💠 Tokens (`setClass`) no longer takes the game's first token: it opens the
  box, and Cancel leaves the class as it was.
- **"Token N" goes.** 💠 Tokens ▾ › `＋ New token…` on a screen (`newTokenHere`) opens the box: with a picture or text
  box selected it offers that thing; with nothing selected it has the emoji box and adds a text pile, as today.
- **A dropped file is selected** after the drop on a screen, as on a slide (`add`'s `keys`,
  `SlideEditor.svelte:400-412`), so the line is one right-click away. The builder checks both; a test holds it.

| Where | Words |
| --- | --- |
| The line on a thing | `💠 Make this a token…`, hint `A new token with this as its look` |
| Step, a tile | `New token “Mario” from this picture: a prize here` (words: `…from these words…`) |
| Step, a screen | `New token “Mario” from this picture: a pile here` |
| Step, a bare name on a screen | `New token “Gold” and a pile of it here` |
| Toast, a name the game has | `“Crown” is a token already: this gives it now` (and 1.8's, when it gets the picture) |

### 2.4 In the editor, step ii: every list, a board space, the other slides

- **Every list of tokens ends with `＋ New token…`**, made in place and picked at once, as "＋ New shop…" is
  (`src/editor/rpg/ShopSelect.svelte:26-44`, `:61`). One component, `src/editor/TokenSelect.svelte` (the players'
  tokens, then the line), in: a button's 💠 Give or take tokens on characters, objects, board spaces, zones, wheel
  slices and dice faces (`ActionListEditor.svelte:630-640`); 🎁 What a right answer also gives
  (`RewardDialog.svelte`); a shop's "＋ Add token to sell ▾"; a pile's token; a tile's 💠 Prize. The plain hints "Add a
  token in 💠 Tokens & stats" go.
- **A pile's "One named after it"** is no longer offered. A pile saved with no token keeps working and reads
  `None yet (made up when picked up)` until a token is picked for it.
- **💠 Tokens & stats.** "＋ Add a token" becomes `＋ New token…` and opens the box; the new row is scrolled to and
  its name has the keys.
- **A board space:** `＋ Token on this space…` in the space's panel, under "When landed on"
  (`BoardGameEditor.svelte:1226-1229`). The box takes its look from the space's picture or emoji, and one step makes
  the token and the landing button that gives one to whoever lands (`{ do: 'item', op: 'give', qty: 1, who: 'party' }`).
- **The other slides.** A Slides round's slide, a Final's question and answer, a tile's answer slide and a zone's
  screen get the line and the 💠 Prize section (`SlideEditor`'s `gives`, set today only by `ClueEditor.svelte:616`).
  In a show their prizes are handed out as a tile's are, by the 💠 Give group (`GiveRow.svelte`), which needs:
  - `prizesDue` (`prizes.ts:142-150`) to read the slide on stage in those moments too (`slideDrawn`, `:130-133`, is a
    tile's question only): `roundSlideOnStage` already returns each of them (`src/lib/stageitems.ts:92-107`); a zone's
    screen while `bs.zoneShown` names it.
  - `PrizeGiven.clue` to hold, for a prize not on a tile's slide, the moment's key (`stageMoment`,
    `stageitems.ts:31`; `zone:<id>` for a zone's screen). No tile's id is such a key, so what reads prizes by tile
    (`prizeGivenHere`, `prizeGivenTo`, `prizesSaid`, `prizes.ts:388-400`) is unchanged.
  - who gets it: `prizeReceiver` (`prizes.ts:207-216`) as today on a tile; anywhere else the selected player, else
    whose turn it is in a board game, else the group reads "Give: pick who gets it (1–9)", as it does today.
  - the group to be drawn in those moments: it sits beside 🙈 Hidden here (`.here`, `HostPanel.svelte:1976-1979`),
    and for a zone's screen in the board game's box, on its tools row.

| Where | Words |
| --- | --- |
| A list's last line | `＋ New token…` |
| A board space | `＋ Token on this space…`, title `A new token that landing here gives` |
| Step, a list | `New token “Potion”` (and the list's own step picks it) |
| Step, a space | `New token “Flamingo”: landing on Space 4 gives it` |
| A pile with none | `None yet (made up when picked up)` |

### 2.5 In the editor, step iii: a token and its things stay together

- **A pile follows its token.** Renaming a token renames every pile of it, and changes a text pile's words, unless
  the pile has `ownWords`. Typing in a pile's Name box (or its words) sets `ownWords`; emptying the Name box takes it
  off again. In older saves no pile has the field: a pile whose name is its token's old name follows, any other keeps
  its words. (So the rule at a rename is: change the piles that say the old name and don't have `ownWords`.)
- **`✎ This token…`** beside a pile's token, a prize's and a button's opens that token's row in a small box where the
  host is: its name, look, One of a kind, On the plates, 🔒 Host only, and a link `💠 Open in Tokens & stats` for the
  rest (price, ▶ Spend, limits, presets). It is the page's own row (`StatsItemsEditor.svelte`), taken out as
  `src/editor/TokenRow.svelte` and used in both places.
- **One of a kind moves onto the row** on 💠 Tokens & stats, out of ▸ More (`:676-685`, its tick at `:744`,
  `setUnique` at `:242`). It sits under On the plates, the two ticks in one column (`StatShows`'s `ticks`), so the row
  stays one line at 1280 px wide in any font.

| Where | Words |
| --- | --- |
| The button | `✎ This token…`, title `Mario’s name, look and ticks, here` |
| Its box | heading `💠 Mario` · `Done` · `💠 Open in Tokens & stats` |
| Step, a rename that piles follow | `Rename token “Coin” to “Gold” (2 piles follow)` |

### 2.6 In a show: the same box, on the fly

**Tonight's token is a whole token.** `session.madeUp` already holds `StatField`s (`model.ts:1633`), and `liveGame`
(`src/lib/visibility.ts:110`) already merges them in: the plates honour `onPlates` (`barFields`,
`toolset.ts:470-480`), the cards and the Bank list them. What changes is that the box fills in a look and the ticks,
and that the token's menu can change them.

- **Right-click a thing on the stage that viewers can see** › `💠 Make it a token…`: the box, with who gets it. The
  line is on: a picture or text box the host put on the stage, a dropped file included (`itemMenu`, `stageops.ts:327`);
  a picture or text box placed in the editor, on a slide or the board (`placedMenu`, `stageops.ts:425-477`;
  `placedUnder`, `Play.svelte:5633-5655`, finds pictures only today and finds text boxes too for this); an adventure's
  object (the object's menu in `stageMenu`, `Play.svelte:6300` on, and its card); an adventure screen's picture or text
  box with no name or class (a target of its own on the host's stage, `data-thing` in `RpgStage.svelte`, for the
  right-click alone: no drag, no click); in a board game, a space viewers see (its picture or emoji and its name start
  the box, as the editor's ＋ Token on this space… does: `spaceToken`, `tokenfly.ts`) and a picture or text box on the
  board (`stageItemToken`). Its picture becomes the token's.
  - In an adventure the object leaves the map in the same step, as a pile picked up does (`override(…).taken`; Undo
    puts it back). An unnamed picture or text box stays on the map, as scenery (`thingToken`, `tokenfly.ts`: the owner's
    decision, as a slide's or the board's picture stays). A board game's space, picture or words stays as it is.
  - On a slide it stays where it is, as a given prize does. An item placed in the editor on a slide that has the
    💠 Give group is noted as given there too (its `✓ Mario to Ann` takes it back).
- **Not for what viewers haven't seen.** No line on a covered item (the `[data-uncover]` branch,
  `Play.svelte:6293-6299`, keeps its one line), a hidden object (an unnamed one has no target), a board game's hidden
  space not shown yet, a 🙈 secret item, one still on its way in
  (`prizeArrived`, `prizes.ts:156`), or anything while a pop-up, a tool or the Be right back card is over the stage:
  the new token's picture goes on the plates and into the Bank, so making it early would tell the secret. This is the
  prizes' rule. A typed answer and a 🤫 card are never things to make a token from.
- **Who gets it:** one function, `whoGets(game, session, selected)` in `src/lib/prizes.ts`: the first selected
  player; on a tile, the one player just marked Right, else whoever picked the tile (`prizeReceiver`, unchanged); in a
  board game, whose turn it is (`whosUp`, `src/lib/picker.ts:20`); in an adventure that takes turns (Package 3), whose
  turn it is. Only when none of those gives a player does the box ask. The box says who before the token is made.
- **The Bank and a player's card.** "＋ Something new…" and "Something new (this show only)…" become `＋ New token…`
  and open the same box, with the emoji box. From the Bank with nobody picked, the made token waits as 1.6's line.
- **A game with no tokens.** Two doors are always there, in every game:
  - the stage's `💠 Make it a token…`;
  - a player's menu ends its token lines with `＋ Give a token…` (`counterItems`, `playermenu.ts:398-423`): with
    tokens in the game it opens the 🏦 Bank's list with that player picked; with none it opens the box, `For Bob`.

  The 🏦 chip still appears only once a token exists, as decided. Shift+B in a game with none says where to go
  instead. Once the first token is made, `toolsetOn` is true and the chip, the cards and the plates work as in any
  game with tokens.
- **Where the box is drawn in a show:** in the panel, over the tools row, where the Bank's box and a token's
  question are drawn (`ToolLauncher.svelte`'s menus; `TokenAsk.svelte`), never over the stage and never as a browser
  dialog. It closes when the strip asks something in one window, as the Bank does.
- **Its menu can change it.** A token of `session.madeUp` gets `✎ This token…` on its menu (`tokenMenu`,
  `hostops.ts`, beside `showItems`, `:1470-1500`): the box again, as "✎ Mushroom", with Name, the emoji (or its
  picture, shown), One of a kind, On the plates and 🔒 Host only, and `Save`. Each change is one step. One of a kind
  is refused while two players hold some.
- **💾 Keep for next time** (the owner's answer 2), on the same menu and in its box. It writes the token into the game
  being edited, as a screen edited in a show is kept (`keepScreen`'s `bring`, `src/lib/rpg.ts:845-905`): the
  `StatField` as it is now, its picture's file with it, and, when the thing it was made from is in the game (an item
  placed in the editor, an object of a screen: not one dropped tonight), that thing gives it next time (a prize on its
  slide, a pile on its screen). Who holds it tonight is not saved. `Session.keptTokens` remembers it was kept: the
  line then reads `✓ Kept for next time`, and a later change to it tonight is kept again by pressing it.
- **✎ Edit screen in a show** (`src/play/rpg/LiveScreenEditor.svelte`, which is `ScreenEditor`) has the box by 2.3:
  "Token 5" never reaches the stream. A token made there is tonight's, kept with the screen's own 💾 Keep for next
  time, as today.

| Where | Words |
| --- | --- |
| The stage's line | `💠 Make it a token…`, hint `A new token with this as its look, given to Ann` (nobody yet: `…given to who you pick`) |
| A player's menu | `＋ Give a token…`, hint `Any token of the game, or a new one` (no tokens yet: `Make a token and give it to Bob`) |
| The Bank, a card | `＋ New token…`, title `A token for tonight (💾 Keep for next time is on its menu)` |
| Step | `Ann gets Mario (new, from a picture on the stage)` · bare: `Ann gets 🍄 Mushroom (new)` |
| Toast | `Ann gets Mario` (the step's words; in one window its quiet words) |
| Shift+B, no tokens | hint `No tokens yet: right-click a player › ＋ Give a token…` |
| The menu | `✎ This token…` · `💾 Keep for next time`, hint `Write it into the game, as it is now` · kept: `✓ Kept for next time` |
| Steps from its box | `Rename tonight’s “Mushroom” to “Shroom”` · `“Shroom”: one of a kind` · `“Shroom”: on the plates` (and `off`) · `“Shroom”: 🔒 host only` |
| One of a kind refused | `2 players hold it: bring it down to one first` |
| Kept | toast `Kept: “Shroom” is in the game from now on` (a 🔒 one in one window: `Kept for next time`) |

### 2.7 Keys, touch, one window, older saves

- **Keys.** In the box: Enter makes, Esc cancels, Tab goes through name, emoji, ticks and buttons; 1–9 pick who gets
  it while the keys are not in a text box. Shift+B, I and the menus' keys are unchanged. The Menu key or Shift+F10 on
  a picked stage item opens its menu, as today, with the new line.
- **Touch.** A long press opens what a right-click opens (`src/lib/longpress.ts`). The box's ticks and buttons are at
  least 32 px tall on a touch screen, and its names row is the Bank's (`Bank.svelte`).
- **One window.** The box is typed in the panel, on stream.
  - The name box never starts with a file's name, and nothing of a thing viewers haven't seen is offered (2.6).
  - 🔒 Host only isn't a tick there: the line says to set it from the token's menu after. Set there, the token is
    masked from then on as any 🔒 token is (`maskedTokenLabel`), its steps say "a token".
  - A name that matches a token the panel may not name answers `Pick another name` (1.7).
  - The stage's line is only on things viewers see, so its hint and step name nothing new.
- **Older saves.** Three optional fields (`ownWords`, `keptTokens`, a moment's key in `PrizeGiven.clue`). A pile
  with no token, a "Token N" made before, a made-up token of a kept show (a bare name, a count) all play as they did;
  the last now has `✎ This token…` and 💾 Keep for next time on its menu.

### 2.8 Files

| File | Change |
| --- | --- |
| `src/lib/newtoken.ts` (new), its test | `tokenDraft`, `tokenFrom`, `draftProblem` |
| `src/lib/TokenBox.svelte` (new) | the box; `src/editor/TokenNameBox.svelte` is deleted |
| `src/lib/prizes.ts`, `src/lib/tokens.ts` | `newPrizeToken` and `makeUpToken` call `tokenFrom`; `whoGets`; `prizesDue` on the other slides; `keepToken` |
| `src/lib/model.ts` | `ObjectRole.ownWords`, `Session.keptTokens`, their repair; the note on `PrizeGiven.clue` |
| `src/lib/rpg.ts` | a token's rename that piles follow; `keepToken` beside `keepScreen` |
| `src/editor/prizetoken.ts`, `PrizeAdd.svelte`, `TokensAdd.svelte` | the box in place of the name box; `＋ New token…` |
| `src/editor/TokenSelect.svelte`, `src/editor/TokenRow.svelte` (new) | the list that ends in the line; the token's row |
| `src/editor/slide/Inspector.svelte`, `SlideEditor.svelte` | the line on a thing; 💠 Prize for text boxes |
| `src/editor/rpg/ScreenEditor.svelte`, `ObjectPanel.svelte`, `ActionListEditor.svelte` | 2.3, 2.4, 2.5 |
| `src/editor/StatsItemsEditor.svelte`, `RewardDialog.svelte` | `＋ New token…`; One of a kind on the row; the list |
| `src/editor/boardgame/BoardGameEditor.svelte`, `SlidesEditor.svelte`, `FinalEditor.svelte`, `ClueEditor.svelte` | `＋ Token on this space…`; `gives` on the other slides |
| `src/play/host/stageops.ts`, `src/play/Play.svelte` | the stage's line; `placedUnder` for text boxes; Shift+B's hint |
| `src/play/rpg/hostops.ts`, `PlayerCard.svelte`, `src/play/host/Bank.svelte`, `ToolLauncher.svelte` | the box in the Bank and on a card; `✎ This token…`; 💾 Keep |
| `src/play/playermenu.ts` | `＋ Give a token…`, in every game |
| `src/play/host/GiveRow.svelte`, `HostPanel.svelte`, `src/play/boardgame/BoardHost.svelte` | the 💠 Give group on the other slides |

### 2.9 Tests

**Unit.** `newtoken.test.ts`: from a picture the ticks start one of a kind and on the plates, from a bare name a
count; a taken name is a "use" (any case); an empty name is a problem; one window refuses a name it may not say.
`prizes.test.ts`: `whoGets` in each round kind; `prizesDue` on a Slides round, a Final and an answer slide, and none
under a cover. `tokens` test: tonight's token with a picture and one of a kind; its rename, and one of a kind refused
with two holders; `keepToken` writes the field and the giving thing, twice without a second copy. `rpg.test.ts`: piles
follow a rename unless `ownWords`; an older save's pile named as its token follows. `playermenu.test.ts`:
`＋ Give a token…` is there in a game with no tokens. Model repair: the three fields.

**E2E.** A new file `tokenbox.mjs` (the editor) and a new file `tokenfly.mjs` (a show), each added to a shard in
`scripts/e2e-shard.mjs` (its `--check` says so), written with `helpers.mjs`:

- `tokenbox.mjs`: a screen's picture › 💠 Make this a token…, a name: one of a kind, on the plates, a pile of it, in two
  clicks and a name; the name box is empty for a file called `secret-boss.png`; setting a class to 💠 Tokens opens the
  box; a button's token list › ＋ New token…; a shop's; a board space's ＋ Token on this space…; a Slides round's picture
  as a prize, given in a show; a rename that a pile follows; ✎ This token….
- `tokenfly.mjs`: a plain Jeopardy game with **no tokens**: a tile's picture on the stage › 💠 Make it a token…, a
  name, Enter: the picker has it, it is on their plate, the 🏦 chip is there; right-click Bob › ＋ Give a token…, a
  name, an emoji; no line on a covered picture until it is shown; one window: no 🔒 tick, and a 🔒 token's name answers
  "Pick another name"; ✎ This token… renames it; 💾 Keep for next time, then the editor has it and the picture gives it.
  In one window, an adventure's unnamed picture and words have the line (the picture stays on the map; a named object
  leaves it, and Ctrl+Z brings it back), a hidden one has
  none; a board game's space (its picture or emoji and name in the box; a hidden space has none) and the board's
  picture and words have it.
- `prizes.mjs`, `bank.mjs`, `rpg.mjs`, `slideeditor.mjs`, `editorfeatures.mjs`: the changed words.

### 2.10 Docs and changelog

- `docs/making-games.md`: one section "Making a token" (the box, on a thing, in a list, on a space; ✎ This token…;
  piles follow), replacing the separate recipes. `docs/hosting.md`: "Tools" (＋ New token…, 💾 Keep for next time,
  a game with no tokens), "Pictures and text on the stage" and "Pictures you placed in the editor" (the line),
  "Questions that give tokens" (prizes on other slides). `docs/SPEC.md` §6.2: the box among what the panel shows in
  one window. `docs/TOKENS-SPEC.md` and `docs/TOKEN-BANK-SPEC.md`: a line each pointing here for "Something new…".
- **Changelog:**
  - Added: `Editor: 💠 Make this a token… on any picture or text box of a tile or an adventure screen makes a token from it in one small box (its name, its look, one of a kind, on the plates, 🔒 host only), and the thing gives it.`
  - Added: `Editor: every list of tokens ends with ＋ New token…, a board space has ＋ Token on this space…, and ✎ This token… opens a token's settings where you are.`
  - Added: `Prizes work on a Slides round's slides, the Final, a tile's answer slide and a board game zone's screen.`
  - Added: `In a show: right-click anything viewers can see on the stage › 💠 Make it a token…, or a player › ＋ Give a token…, in any game, one with no tokens included. A token made in a show can have a look and be one of a kind, and 💾 Keep for next time writes it into the game.`
  - Changed: `A pile follows its token's name unless you gave it one of its own. The adventure's "Token N" maker is gone: the same box asks for a name first.`
  - Changed: `💠 Tokens & stats: One of a kind is on the token's row.`

---

## Package 3. One turn controller

### 3.1 Today

- **The blue button of a board-game turn is always "Next turn ▶"** (`turnStep`, `src/play/host/goon.ts:630-640`;
  `FLOW.nextTurn`, `src/play/host/verbs.ts:59`). The turn's parts are elsewhere: D rolls (`dKey`,
  `Play.svelte:7225-7240`; `rollMover`, `src/play/boardgame/bgops.ts:484`), Enter moves (`boardEnter`,
  `src/play/host/midgame.svelte.ts:240-310`), N presses the blue button (`nKey`, `Play.svelte:7285-7330`), which
  opens the check when something is left (`turnItems`, `goon.ts:2049-2168`: the way, the move, the roll;
  `landingItems`, `:2175-2225`).
- **Nothing a space does happens by itself.** A space that gives something is D, Enter, N, Enter: the N only opens
  the check, whose first 0.6 seconds hold a key (`CHECK_GUARD_MS`, `src/play/host/guard.ts:52`). N again there is
  "Next turn anyway": the space's actions are thrown away (`inside`, `goon.ts:2585-2664`).
- **A fork is a mouse click**: its buttons in the turn box (`BoardHost.svelte:679-687`) or its spaces on the stage,
  which are marked only on the host's own copy in two windows (`BoardGameStage.svelte:128`).
- **The move roll covers the board**: the round's dice and wheel go up as the stage's overlay, as the 🎲 Dice tool's
  do.
- **Winning the race is a line in the panel**: "🏁 Ann reached Finish" on the status line (`raceLine`,
  `src/lib/boardgame.ts:171`; `HostPanel.svelte:616`). The stage shows nothing, and N plays on.
- **The stage is silent** about what a space did: its words are a toast in the panel.
- **A piece moved by hand** (a drag, 📍 Send … to…: `send`, `BoardHost.svelte:308-313`; `sendNow`, `bgops.ts:110`)
  shows the space's buttons in the landing box like any landing.
- **A token's ▶ Spend that moves** (Boots: forward 1) is the turn's move as far as the roll knows: D then answers
  "Ann already moved this turn" (`rollMover`, `bgops.ts:505`).
- **In a zone**, on the turn of a player in it, the turn box shows the move roll greyed out next to the zone's own
  buttons (the zone-turn row, `BoardHost.svelte:689-697`; `turnZone`, `:147-151`). The zone's rule ("5 or more to
  escape") is only in its notes: the roll changes nothing, and the host presses Send by hand.
- **A space's own roll leads nowhere**: saved dice and wheels have "when it lands" lists on their faces and slices; a
  button's 🎲 Roll dice with dice as typed ("d6") has none.
- **An adventure has no turn.**

### 3.2 Step i: the blue button walks the turn

**The idea.** The blue button always says the next thing of the turn, and one key presses it.

> **🎲 Roll ▶** → **▶ Move Ann: 5** → (a fork: pick the way) → **▶ Coin: Coins +2 ▶ next turn** → **Next turn ▶**

`turnStep` returns the step for where the turn is, read from what `turnOf` (`goon.ts:1996-2026`) already knows:

| Where the turn is | The blue button | A press |
| --- | --- | --- |
| Not rolled (dice) | `🎲 Roll ▶` | rolls (`rollMover`) |
| Not spun (a wheel moves) | `🎡 Spin ▶` | spins |
| One space at a time, not moved | `▶ Move Ann: 1` | moves one space |
| Rolling or spinning | `🎲 Rolling…` · `🎡 Spinning…` | hint `Still rolling: wait for it to land` |
| Rolled, not moved | `▶ Move Ann: 5` | moves (`boardEnter`'s move) |
| The piece is on its way | `Moving…` | hint `Still moving` |
| A fork waits | `Pick the way` | hint `Pick the way: an arrow key, its button, or its space on the stage` |
| Landed; passing or landing owed, all of it instant | `▶ Coin: Coins +2 ▶ next turn` | runs what is owed (1.1's `boardOwed`), then the next turn |
| The same, with a ↔ Move ±N among it | `▶ Back: Back 3 spaces` (no `▶ next turn`) | runs what is owed; where the move lands is owed next |
| Landed; owed, and something waits for the host (a question, a shop, a roll, a wheel, a pop-up, a timer, a card) | `▶ Start Coin` | runs it; then the outcome, as today; then `Next turn ▶` |
| A side die, a wheel or a question is up | as today (its own step) | as today |
| The turn is played | `Next turn ▶` | the next turn |

- **What the landing button names.** `▶ {space}: {what it does}`, from `actSay` (`goon.ts:2037-2041`), the things
  joined with ", ". Over 40 characters in all, it reads `▶ Coin: its 3 actions`. With passing owed too:
  `▶ Run what Ann owes (3) ▶ next turn`. A secret space not shown yet is `?`: `▶ ?: its actions ▶ next turn`. A 🔒
  token is "a token" in one window, as `actSay` says it today.
- **What is owed is listed beside the button**, where the host is already looking: the landing box
  (`data-landing`, `BoardHost.svelte:699-727`) moves out of the turn box to sit above the blue button (in one window
  the column to the right of the round's box; with the audience window, right above the button in the side column).
  One line per space, each action its own small button as today, a run one marked `✓`. The blue button runs every
  line not run yet, in order, each its own undo step.
- **N on a landing runs it** (the owner's answer 4): N presses the blue button, and the button names what will run
  before it is pressed. **Skipping is its own small button** beside it, `[data-next-also]` as "◀ Previous turn" is:

  | Where the turn is | The small button | Does |
  | --- | --- | --- |
  | Something owed | `Skip Coin` (secret: `Skip the space`; several: `Skip them`) | the next turn; nothing owed runs; a toast says so |
  | Not rolled, not moved, a fork | `Skip the turn` | the next turn |
  | Otherwise | none (the blue button is Next turn ▶) | |

- **The check goes for board-game landings**, and with it its 0.6-second hold, its "Don’t ask about landings again"
  tick and its Shift+click line: `leftNow`'s `'turn'` case (`goon.ts:2362-2390`) no longer gets `landingItems`, nor
  `turnItems`' way, move and roll items (the button is those steps now). What stays in the check for a turn: a score
  card not confirmed (`landScoreItems`, `:2231-2257`), a question's points (`questionItems`), ranking. `'landing'` in a
  kept show's `Session.goonQuiet` is read and means nothing in a board game. **"N again: … anyway" stays everywhere
  else, the Final included.**
- **A key held or pressed twice by habit doesn't run two steps.** A key's auto-repeat never presses the blue button
  (`k.repeat`, as `inside` has it), and a press that comes within `KEY_GUARD_MS` (`guard.ts:16`) of the step before,
  when that step changed what the button says, lights the button and says what it is now instead of pressing it, as
  the panel's guard does for clicks (`guard.ts`, "it's too soon after the step before").

**Keys.**

| Key | Does |
| --- | --- |
| N | presses the blue button, whatever it says |
| Enter | the same; **except** with a player selected and the Amount row open it gives the points, as today (`awards`, `Play.svelte:3982`), and in a text box it is that box's |
| D | rolls the round's dice or spins its wheel, as today; a side die's, as today |
| A number typed in Steps, Enter | moves that many, as today |
| ← → ↑ ↓ while a fork waits | picks the way that lies that way (below) |
| Shift+N | ◀ Previous turn, as today |
| Ctrl+Z | takes back the last step, as today |

**A fork by keys, marked on the stage.**

- While a fork waits (`BoardGameState.fork`, `model.ts:4106`) the spaces that are ways on glow on the stage, for
  viewers too: a fork is no secret, and a secret space glows as the "?" it shows.
- An arrow key picks the way whose space lies most in that direction from the fork's space: the one whose bearing is
  nearest the arrow's, within 60°. Two ways within 15° of each other in that direction: the key picks neither and
  the hint says so. A waiting fork wins over the arrows' other job (moving the keys from space to space on the
  stage, `ARROWS`, `BoardGameStage.svelte:199`), which comes back once the way is picked.
- The fork's buttons in the turn box carry their arrow: `← Shop` · `→ Again`.

**A piece moved by hand** (a drag, 📍 Send … to…, a player's menu) sets `last.byHand`. Its space's buttons are listed
beside the blue button like any landing's, **not run**, and the blue button stays what it was: a correction is one
more click, never a rule run twice. "Spaces act by themselves" (3.3) never runs a hand move's space.

**The finish is a moment.**

- When `raceWinner` (`boardgame.ts:157`) names someone, the stage shows a banner in the turn banner's place
  (`.turn-banner`, `BoardGameStage.svelte:300`), in the winner's colour: `🏁 Ann wins the race`. It stays while the
  round is on stage and they stand on the finish.
- The round's own way out, `Next: … ▶` or 🏆 Results ▶ in the last round (`RoundNav.svelte`), wears the ring the blue
  button wears. **It stays a click.**
- N, Enter or a click on the blue button, the first time after the win: nothing runs, and the hint says where to
  click. Pressed again, it plays on (a race for second place is the host's to call). The "said once" is the panel's
  own state, not saved.

**Words.**

| Where | Words |
| --- | --- |
| Blue button titles | `Roll for Ann’s move (D)` · `Move Ann 5 spaces (Enter)` · `Run what Coin does, then the next player’s turn` · `Run what Coin does` |
| The owed list | `Passed Start:` · `Landed on Coin:` (as the landing box today), a run one `✓ +$200` |
| Skip's title | `The next turn without running Coin’s actions` · `The next turn without a move` |
| Skip's toast | `Coin’s actions didn’t run` (secret, one window: `A space’s actions didn’t run`) |
| Too soon | `Now it’s: ▶ Move Ann: 5. Press again` |
| Fork, two ways one way | `Two ways lie that way: click one` |
| Fork, no way that way | `No way lies that way` |
| The banner | `🏁 Ann wins the race` |
| N on a won race, first press | `Ann has won: click 🏆 Results ▶` (not the last round: `Ann has won: click Next: Final ▶`, with the round's name) |

### 3.3 Step ii: "Spaces act by themselves", the stage's line, the corner die

**The rule** (the owner's answer 1). A tick on the round, in the board game's editor beside Move by
(`BoardGameEditor.svelte:842`): `BoardGameRound.selfRun`. **On for every board game created from now on, the built-in
templates included; a game that exists keeps confirming** (see "What 'Spaces act by themselves' is on for", above).

With it on:

- **The roll moves the piece.** Once the round's dice have landed, or its wheel has stopped on a number, the piece
  moves that many by itself: the step Enter makes today, one undo step. A wheel that stops on words waits, as today.
  A number typed in Steps still waits for Enter.
- **Passing and landing run by themselves** when the piece comes to rest: each passed space's "when passed" list in
  order, then the landing's, each list one undo step (`runSpace`'s own), each marked run (`last.ranPass`, `last.ran`).
- **Only what needs no judgment runs.** A list runs by itself when *every* action in it is one of: points
  (not a score card), tokens and stats, a sound, a 📝 note, 👁 Show and 🙈 Hide, skip a turn, roll again, move forward
  or back, send to a space or a zone; and none is for "the selected players" or needs a player picked (1.10's one
  of a kind among them). That is `INSTANT` (`goon.ts:2032-2034`) with `steps` and `goto` added, as `selfRuns(a)` in
  `bgops.ts`, read by the blue button's "all of it instant" too. Any other list (a question, a shop, a roll, a wheel,
  a pop-up, a timer, a 🤫 card) waits whole, on the blue button, as in 3.2: nothing runs half.
- **A move a space makes lands too:** "Go back 3" lands on a space whose list runs as any landing's, once the piece
  is there. After five such moves in a row in one turn the rest waits on the blue button.
- **Never by itself:** a hand move's space; anything while a question, a tool or a pop-up is up (it runs when that is
  put away); anything in a turn the host has taken back with ◀ Previous turn (its lists are marked run or not as they
  were).
- The blue button then reads what is left: usually `Next turn ▶`. A plain turn is two keys (D, N).

**The stage says what happened.** One short line under the turn banner, set by `runSpace` for the confirmed and the
self-run alike (`last.said`), drawn by `BoardGameStage.svelte` on every copy of the stage. It is the step's quiet
words (`stepWords`, the `quiet` half of `runSpace`'s step, `bgops.ts:319-325`), so a secret space not shown yet is
`?` and a 🔒 token is never named. It stays until the next move or the next turn, and Undo takes it away with its
step. Over 60 characters, it is cut with "…".

**The move die sits in a corner.** The round's own move roll (`isMover`, `bgops.ts:417`) is drawn small at the
board's top right, a fifth of the stage's height, with its total, and stays until the piece has moved: the board and
the pieces stay in sight. The 🎲 Dice tool's dice, a space's own roll and every wheel stay big, as today.

| Where | Words |
| --- | --- |
| The tick | `Spaces act by themselves` |
| Its hint | `On: after a roll the piece moves, and points, tokens, moves, skipped turns and “roll again” happen as it passes or lands. Each is one step Ctrl+Z takes back. Questions, shops, rolls and anything that needs a player picked still wait for you. Off: you run each from the blue button.` |
| Step | `Spaces act by themselves: on` (and `off`) |
| The stage's line | `Ann: Coins +2` · `Ann passed Start: +$200` · `Bob skips a turn` · `Roll again` · `Ann goes back 3` · a secret space: `?` · a 🔒 token: `Ann: a token` |
| Five moves in a row | toast `Stopped after 5 moves in a row: the rest is on the blue button` |

### 3.4 Step iii: a roll's results, zones, ▶ Spend, turns in an adventure

**A roll can carry its results.** A button's 🎲 Roll dice (`do: 'dice'`), on a space, a zone or an object, gets
`results`: rows of `{ min?: number; max?: number; label?: string; actions: Action[] }`. "5 or more: escape" is
`{ min: 5 }`; "6" is `{ min: 6, max: 6 }`; "2 or less" is `{ max: 2 }`.

- **In the editor** (`ActionListEditor.svelte`, under the roll): `＋ Result…` adds a row: a number, a choice of
  `or more` · `exactly` · `or less` · `to` (with a second number), optional words, and its own list of actions (the
  editor it sits in, one level down; a result's list can't hold another roll with results). Rows are read top to
  bottom and the first that fits wins; the checklist says when two overlap or a total has none.
- **In a show**, when the roll has landed, its total's row is the outcome: the blue button reads
  `▶ 5 or more: Send to Bonus` and runs it; with "Spaces act by themselves" it runs by itself when `selfRuns`. A total
  with no row: nothing, and the stage's line says the roll. Saved dice with faces of their own keep their faces'
  lists; `results` is for dice as typed.

**A zone's turn.** On the turn of a player in a zone:

- the blue button and D are the zone's roll (the first 🎲 Roll dice or 🎡 Spin in its Buttons list, `BoardZone.actions`),
  and the greyed move roll isn't shown. A zone with no roll: the blue button is `Next turn ▶`, its buttons beside it.
- the roll carries its results, as above ("5 or more: Send to Bonus").
- the zone's tick `Leaving ends the turn` (`leaveEndsTurn`; off unless ticked, as today): off, a player sent out of
  the zone on their turn then rolls and moves; on, the blue button is `Next turn ▶`.

**A token's ▶ Spend that moves** sets `last.extra`: the turn's roll is still there (`rollMover`'s "already moved this
turn", `bgops.ts:505`, doesn't count it), and its landing runs, or is owed, like any other. And **▶ Spend is on a
player's first menu**: a token with a "Spending one does…" list has `▶ Spend` (or `▶ Use`, `spendLabel`) on its line in
their menu (`counterItems`, `playermenu.ts:398-423`), before − 1 · ＋ 1 · ✎ Set….

**An adventure may take turns.** A tick in the round's rules (`RpgRoundEditor.svelte`, with its `RoundRulesFields`,
`:109`): `RpgRound.turns`. Off, as now: nothing changes. On:

- whose turn it is is the one "who's up" the picker and the board game share (`whosUp`, `picker.ts:20`): the round
  keeps it in `session.currentPickerId`, in seat order (`turnOrderOf`), from the first player;
- the stage shows `Cat’s turn` at its top, as the board's banner; their chip wears the picker's ★;
- the blue button is `Next turn ▶` (N), with ◀ Previous turn (Shift+N) beside it; leaving the round stays its own
  click;
- dice, a shop's buyer and "Host picks who" buttons start on whose turn it is (Package 4's rule reads it).

| Where | Words |
| --- | --- |
| Editor, a roll | `＋ Result…` · row: `[5] or more ▾` `words (optional)` · `✕` (title `Remove this result`) |
| Checklist | `Roll d6: totals 3 and 4 have no result` · `Roll d6: 5 is in two results (the first wins)` |
| Blue button, a result | `▶ 5 or more: Send to Bonus` |
| The stage's line, a result | `Ann rolled 5: escape` (the row's words, else what it does) · no row: `Ann rolled 3` |
| Blue button, a zone's turn | `🎲 Roll: Shadow Realm ▶`, title `Roll the zone’s dice for Ann (D)` |
| The zone's tick | `Leaving ends the turn`, hint `On: a player sent out of here on their turn doesn’t also roll and move` |
| The adventure's tick | `Players take turns`, hint `The stage shows whose turn it is, the blue button is Next turn ▶, and dice, shops and “Host picks who” start on that player` |
| The adventure's banner | `Cat’s turn` |

### 3.5 Touch, one window, older saves

- **Touch.** The blue button is the panel's largest control already. The small Skip button, the owed list's buttons
  and the fork's buttons are at least 28 px tall (32 on a touch screen). A fork's way can be tapped on the stage, as
  today; the arrows are for a keyboard.
- **One window.**
  - The blue button and the owed list name a secret space not shown yet as `?` and its actions as "its actions"
    (`spaceSay`, `actsShown`, `bgops.ts:196`), and a 🔒 token as "a token". A 📝 note of a secret space is never said.
  - The stage's line is the quiet words only. A list that runs by itself on a secret space shows `?` on the stage and
    is toasted in the panel in the same masked words.
  - A result's words are the host's own and are shown once its roll has landed, as a face's are today.
  - The banner names a player viewers see standing on the finish; How to win stays as hidden as it was.
- **Older saves.** Every field optional (`selfRun`, `last.said`, `last.byHand`, `last.extra`, `results`,
  `leaveEndsTurn`, `turns`). A board game saved before this confirms each space, on the blue button now in place of
  the check. A show kept in the middle of a turn resumes where the turn is: the button reads the same state the turn
  box does.

### 3.6 Files

| File | Change |
| --- | --- |
| `src/play/host/goon.ts`, `verbs.ts` | `turnStep` by where the turn is; the owed label; `leftNow` without landings, the way, the move and the roll; the words |
| `src/play/host/midgame.svelte.ts` | `boardEnter` presses the turn's step; `boardOwed`; the self-run, when the piece comes to rest; the fork's arrows |
| `src/play/boardgame/bgops.ts` | `selfRuns`, `passOwed`; `last.said`, `byHand`, `extra`; a roll's result; a zone's roll |
| `src/lib/boardgame.ts`, `src/lib/samples.ts` | `newBoardGameRound` sets `selfRun`; the way an arrow picks (`wayToward(round, fork, dir)`) |
| `src/lib/model.ts`, `src/lib/actions.ts` | the fields and their repair; `results` run; `targets` reads an adventure's turn |
| `src/play/boardgame/BoardHost.svelte` | the owed list beside the blue button; the fork's arrows; a zone's turn |
| `src/play/boardgame/BoardGameStage.svelte` | the ways lit; the line; the corner die; the banner |
| `src/play/Play.svelte`, `HostPanel.svelte`, `src/play/host/RoundNav.svelte` | N and Enter; Skip; the ring on the way out |
| `src/play/host/GoOnCheck.svelte` | no landings tick in a board game |
| `src/editor/boardgame/BoardGameEditor.svelte`, `src/editor/rpg/ActionListEditor.svelte`, `RpgRoundEditor.svelte` | the ticks; `＋ Result…` |
| `src/play/rpg/RpgStage.svelte`, `RpgHost.svelte`, `src/lib/picker.ts`, `src/play/playermenu.ts` | turns in an adventure; ▶ Spend on the first menu |
| `src/lib/validate.ts`, `src/lib/keylist.ts`, `src/play/KeysHelp.svelte` | the checklist's lines; the keys' list |

### 3.7 Tests

**Unit.** `goon.test.ts`: `turnStep` at each of the table's rows; the owed label's three shapes and its masked one;
no landing item in `leftNow`, a score card's still there; the guard on a changed button. `bgops` test: `selfRuns` for
each kind of action; a mixed list waits whole; five moves in a row stop; a hand move never runs; `last.said` is the
quiet words; a result by its range, the first that fits; a zone's roll; `last.extra` keeps the roll.
`boardgame.test.ts`: `newBoardGameRound` has `selfRun`, a round without the field confirms; `wayToward` for four
directions, two ways one way, none. `samples` test: each built-in board game has it. `actions` test: results;
an adventure's turn as "who". Model repair: each field.

**E2E.** A new file `boardturn.mjs`, added to a shard. Many checks in `boardgame.mjs` and `goon.mjs` lean on the
check after N: each is rewritten for the button that replaces it, in the same commit as the change (their fixtures
have no `selfRun`, so they hold the confirming path).

- `boardturn.mjs`, confirming: D, Enter, N runs "Coin: Coins +2" and goes on (three keys); the passing bonus too; N
  on a landing never skips it, Skip does and says so; a fork by → and by a click; N twice fast runs one step; a hand
  move lists and doesn't run; the banner at the finish, N says "click", the way out has the ring and N never leaves.
- `boardturn.mjs`, a board game made with ＋ Add round and one from each template: the tick is on; D, N is a whole
  turn; a "+$200" space runs by itself and the stage says "Ann: +$200"; a question space waits; "Go back 3" onto a
  space that gives; Ctrl+Z takes each step back; the corner die leaves the board in sight (a space's box is not
  covered); one window: a secret space's line is "?".
- `boardturn.mjs`, results and zones: "5 or more: Send to Bonus" on a zone's roll; Leaving ends the turn; Boots'
  ▶ Spend then D still rolls.
- `rpg.mjs`: Players take turns: the banner, N, a "Host picks who" button goes to whose turn it is.
- `onestage.mjs`, `hostlayout.mjs`: the owed list beside the blue button at 1280×800, the stage's size unchanged.

### 3.8 Docs and changelog

- `docs/hosting.md`, "Board game rounds": rewritten around the blue button (the turn's steps, Skip, forks, the
  finish, Spaces act by themselves, zones); "The check before going on": what it no longer asks in a board game;
  "RPG rounds": Players take turns. `docs/keyboard-shortcuts.md`, "RPG and board-game rounds" and "In the check".
  `docs/making-games.md`: the tick, a roll's results, a zone's tick. `docs/SPEC.md` §6.2 and
  `docs/GAMES-MAKER-SPEC.md`: the rule and who it is on for. `docs/CONSOLIDATION-SPEC.md`: a line where it states
  "N again … anyway" for the whole app, naming this one exception. ❔ Help's keys (`keylist.ts`).
- **Changelog:**
  - Changed: `Board game: the blue button is the turn. It reads 🎲 Roll ▶, then ▶ Move Ann: 5, then what the space does, then Next turn ▶, and N or Enter presses it. N on a space's actions now runs them; skipping is its own small Skip button. (Everywhere else, the Final included, "N again" still goes on anyway.)`
  - Added: `Board game: a round rule "Spaces act by themselves", on for every new board game and in the built-in templates: after a roll the piece moves, and points, tokens, moves, skipped turns and "roll again" happen as it passes or lands, each one step Ctrl+Z takes back. Games you already have keep confirming.`
  - Added: `Board game: at a fork the ways are lit on the stage and an arrow key picks one; the stage says what a space did; the move's die sits in a corner so the board stays in sight; reaching the finish shows "🏁 Ann wins the race".`
  - Added: `A roll can carry its results ("5 or more: escape"), on a space, a zone or an object. A zone's turn is its roll, with a tick "Leaving ends the turn".`
  - Added: `Adventure: a round rule "Players take turns".`
  - Fixed: `A token's ▶ Spend that moves a piece no longer uses up the turn's roll. A piece moved by hand shows its space's buttons without running them.`

---

## Package 4. The players, and "who is this for", in one place

### 4.1 Today

- **The players go missing.** Jeopardy has the big chips (`.players[data-host-players]`,
  `src/play/HostPanel.svelte:1981-2075`; `showPlayers`, `:687`, is false in adventure and board-game rounds). Those
  rounds have a small "Players:" line at the foot of their box instead (`data-board-players`,
  `BoardHost.svelte:580-602`; `data-rpg-players`, `src/play/rpg/RpgHost.svelte:830-853`): name chips 41 × 22 px and 👥
  buttons 24 × 20.
- **The Amount row hides them.** In one window these rounds fold the Amount row away until a number key or ± Points…
  opens it (`roundFold`, `HostPanel.svelte:1226`; the row, `data-award-row`, `:2593`); opened, it takes 40 px from the
  round's box, and the Players line is the first thing lost.
- **"Host picks who" doesn't ask.** The editor says "Host picks who" (`askLabel`,
  `ActionListEditor.svelte:81`). In a show the button goes to whoever is picked on the card, else whoever is selected,
  else everyone on the screen (`objectActs`, `hostops.ts:660-865`: `who = picked ?? here`). A Chest set that way gave
  Potion +2 to all four players. A shop's buyer starts as the first player when nobody is selected (`shopBuyer`,
  `src/play/host/shopops.ts:15-18`).
- **A player's tokens are in three places with three shapes:** their menu (one row a token, − 1 · ＋ 1 · ✎ Set…, the
  rest behind the name; a 🔒 one as "▶ Spend or use…": `counterItems` and `useItems`, `playermenu.ts:398-463`), their
  card in 👥 Players (`PlayerCard.svelte`), and the Bank. The menu of a player with three tokens is 18 to 20 lines.
- **👥 Players leads with the roster** (name, colour, order, delete: `PlayerList`, `Play.svelte:8273`), the tokens
  under each row (`PlayerCard`, `:8331`): 87 of its 96 controls are under 28 px.
- **An object's card leads with its setup:** the name box, the class list, ✎ Edit and 💾 Keep for next time
  (`src/play/rpg/ObjectCard.svelte:171-197`) come before the buttons the host came for (`:217-221`).
- **A key opens a door by hand:** a locked doorway asks "Go through anyway?" (`:222-238`); nothing reads who holds
  the key.
- **The controls are small.** Counted in the built app with the audience window open: 38 of 46 controls under 28 px
  in a board game, 43 of 60 in an adventure; Jeopardy has none.

### 4.2 The chips, and where their room comes from (measured)

> For the adventure, items 5, 6 and 8 below are replaced by `docs/SEVEN-CHANGES-SPEC.md` §2 (the pad and the map the
> box's left column, the chips and Objects here beside them, folding behind "＋N more ▾" instead of scrolling). Item
> 8's own scrolling box of chips stays for the board game.

**Measured** in the app built from `0699441c`, with four players (Ann, Bob, Cy, Dee) and with eight, in a board-game
and an adventure round, in one window and with the audience window, at 1280×800, 1920×1080 and 1280×720. The scripts
and screenshots are in the audit's scratch folder under `spec/` (`m1.mjs`: today; `m2.mjs`: Jeopardy's own chips,
without their ✔ ✘, put where this section puts them); they are not in the repository.

*Today.*

| | 1280×800 | 1920×1080 | 1280×720 |
| --- | --- | --- | --- |
| One window: stage · panel under it | 1280×448 · 352 tall | 1920×640 · 440 tall | 1280×403 · 317 tall |
| Board game: its box · the empty band above it | 151 tall · 58 px | 151 · 146 px | 151 · 23 px |
| Board game with the Amount row open | all in sight (with a landing's buttons up: 159 of 191) | all in sight | 124 of 151 in sight, the Players line under the row |
| Adventure: how much of its box shows | 199 of 253 px (Improvise cut, Players hidden) | 287 of 293 | 164 of 237 |
| Adventure: the box's right half (`.side`) | 529 wide, 42 px of 160 used | 1159 wide, 42 used | 529 wide |
| Audience window open: the side column | 461 wide (432 inside), stage 819×461 | 691 wide (662 inside), stage 1229×691 | 461 wide |

A chip without ✔ ✘ is 148 px wide with a short name (its key and name, its score) and 38 px tall; Jeopardy's row is 48.

*With the chips in (the mock).*

| | 1280×800 | 1920×1080 | 1280×720 |
| --- | --- | --- | --- |
| Board game, one window, 4 or 8 chips in one row under the status line | row 48; box 121, all in sight, 32 px free | all in sight, 120 px free | box 110 of 121 in sight |
| Board game, audience window, 4 chips | two to a row, 84 px; all in sight | four in a row, 38 px | two to a row; all in sight |
| Board game, audience window, 8 chips | four rows, 176 px; all in sight | two rows, 84 px | 123 of 157 in sight |
| Adventure, one window, 4 chips in `.side` | three to a row, 84 px, inside the box's 160: no height | one row | three to a row; the pad whole |
| Adventure, one window, 8 chips | three rows, 130 px | two rows | three rows |
| Adventure, audience window, 4 chips | two to a row, 84 px; all in sight | one row | 377 of 434 with Improvise open |

In every one of these the stage's box was the same before and after, to the pixel.

**Settled.**

1. **One component.** Jeopardy's chips block is taken out of `HostPanel.svelte` as
   `src/play/host/PlayerChips.svelte`, and is what all three round kinds draw. In adventure and board-game rounds a
   chip is Jeopardy's outside a clue: the number key and name (a click selects, Shift or Ctrl adds, as today), the
   score button, **no ✔ ✘ and no room kept for them**. Whose turn it is wears the picker's ★ (`.p.picker`,
   `HostPanel.svelte:4281`), read out as ", their turn". A right-click or a long press opens the player's menu.
   The "Players:" lines and their 👥 buttons go (`👥 Their sheet` is on the menu, and I opens it).
2. **Board game, one window.** The chips are the panel's own row under the status line, where Jeopardy's are
   (`showPlayers` is true there). The round's box sits **right under them**, and the free room is at the box's foot.
   The box's two small rows become one: the turn order and ✎ Change, then ✎ Edit board, 📍 Spaces…, 📺 The board and
   Last: (they wrap when Last: is long). That makes the box 93 px (turn box 57, a gap, one 28 px row) and leaves under
   it, worked out from the measured parts, 52 px free at 1280×800, 140 at 1920×1080 and 17 at 1280×720.
3. **The Amount row** keeps its keys (a number, the amount, Enter) and its place at the foot of the round's box,
   above the tools row (it is 32 px and its gap 8). **Opening it moves nothing:** the chips are above the box and the
   box is anchored at its top, so the row only ever covers what is at the box's foot.
   - Board game: at 1280×800 and 1920×1080 it opens into the free room and covers nothing. At 1280×720 it covers
     the box's one small row while it is open; the chips, the turn box and the blue button stay in sight.
   - Adventure: at 1920×1080 there are 51 px free and it covers nothing. At 1280×800 there is no free room: while it
     is open it covers the last 37 px of the box (the map's foot and the lower half of the objects line); the pad and
     the chips stay whole.
   - (The audit asked for a place *on the chips' row*, "as in Jeopardy". Measured, that fits only up to five chips at
     1280 and never in the adventure's 529 px half, so the row would have two places. One place is better.)
   - With the audience window the row is always shown, as today; there its "Clear selection" becomes the `✕` it is
     in one window, so the row no longer grows from 32 to 72 px when a player is selected.
4. **A side die's or a zone's card** in a board game, one window, opens at the right of the round's box, over the
   blue button's column above the button, where the check opens today, never over the chips.
5. **Adventure, one window.** The chips are the first thing in the box's right half (`.side`,
   `RpgHost.svelte:653`), which is empty today: three to a row at 1280 (two rows for four players), one row at 1920.
   These counts, and item 7's, are for names as long as the default "Player 1": a chip is as wide as its name and
   score, so longer names sit fewer to a row and shorter ones more, a name never cut short unless it is longer than
   14em. Under them the "Objects here" line, which takes in the "Hidden here" row (the same hidden things are already on
   it, dashed; 🙈 Hidden here's 👁 buttons become each dashed object's own). ✎ Improvise's fold button sits at the end
   of that line; open, its row is under the line. With four players the right half is 84 + 8 + 42 = 134 px in the
   box's 160: **the chips cost no height**, and with the Players line gone the box is 196 px, all in sight at
   1280×800 (199 show). At 1280×720 the pad and the chips are whole and the map's foot is under the fold, as today.
6. **An object's card** in an adventure opens over the tools row, as the Bank's box does, and doesn't push the box
   down.
7. **Audience window.** In the 461 px column the chips sit two to a row (four to a row in the 691 px column at
   1920): in a board game at the column's top, in an adventure in `.side`, which is under the pad and the map there.
8. **Many players.** Past two rows of chips in one window, or four in the column, the chips scroll in their own box
   with a row in sight, as Jeopardy's do (`.panel:not(.side) > .players`, `HostPanel.svelte:4206-4210`).

**Sizes.** Every control of these two rounds is at least 28 px tall (32 on a touch screen, by the panel's own touch
rule), with the audience window open or not. Named, because they are 20 to 23 px today: in a board game `⤺ Move back`,
`✎ Change`, `✎ Edit board`, `📍 Spaces…`, `📺 The board`, the fork's and the owed list's buttons; in an adventure
`✂ Split off selected`, `🚩 Regroup`, `▦ Split view`, `🗺️ Map on stream`, `⤢ Full map`, the objects' buttons,
`▸ ✎ Improvise` and its row (`✎ Edit screen`, `＋ Screen…`, `＋ Text`, `✏️ Draw`, `💾 Keep for next time`).

### 4.3 One rule for "who"

One function, `whoFor(game, session, selected, opts)` in `src/lib/actions.ts`, which `whoGets` (2.6) becomes a call
of. For a button set to "Host picks who" (the owner's answer 3):

1. the players picked on the card, when the host picked some there;
2. else the selected players;
3. else whose turn it is, when the round takes turns (a board game; an adventure with Players take turns);
4. else **it asks on the card**: a names row, one click or a number key, with `Everyone here` among the choices.

- **The button names who before it is pressed:** `Potion +2 → Bob`; several: `→ Ann, Bob`; when it will ask: `→ ?`.
  `objectActs` (`hostops.ts`), a zone's and a space's card (`runZoneAction`, `BoardSpaceButtons.svelte`) and the
  board's owed list all read `whoFor`, so the label and the run can't differ.
- **"Everyone here" is a choice, not the fallback.** A button set to *Everyone* (`who: 'all'`) or *The party* still
  goes to them all without asking, as today.
- **A tile's prizes keep their rule** (the selected player, else the one just marked Right, else whoever picked the
  tile): `prizeReceiver` is not changed.
- **The shop's buyer** follows it: the selected player, else whose turn it is, else the shop's box asks before the
  first sale (`shopBuyer` no longer falls back to the first player; `defaultBuyer`, `shopops.ts:24-27`, already has
  the first two).
- **In the editor** the choice reads what it does.

| Where | Words |
| --- | --- |
| Editor, the choice (was "Host picks who") | `Whoever is selected (else whose turn it is, else it asks)` |
| A button's name | `Potion +2 → Bob` · `Potion +2 → Ann, Bob` · `Potion +2 → ?` |
| The card's names row, asking | `Who is it for?` then each name with its key, then `Everyone here` (title `All 4 on this screen`); on touch no keys |
| A button pressed with nobody to go to | `Pick who it’s for first` (as today) |
| The shop's box, nobody buying | `Who’s buying? (1–9)` (on touch `Who’s buying? Tap a name`) |

### 4.4 A player's tokens: one list, three doors

The chip's menu, 👥 Players and the Bank show a player's tokens the same way, from one builder
(`tokenLines(game, session, id, ctx)` in `hostops.ts`, beside `tokenMenu`):

- **One line a token they hold:** `🧪 Potion ×2 · ▶ Spend`. The line opens that token's own menu (− 1, ＋ 1, ✎ Set…,
  Wear, Give to…, ⬇ Drop here, 👁 Show on the plates, and tonight's token's ✎ This token… and 💾 Keep for next time).
  `▶ Spend` (or `▶ Use`) is on the line itself for a token that has something to spend. A one of a kind reads
  `👑 Crown`.
- **One line at the end:** `＋ Give a token…` (any token of the game from the Bank's list, or a new one with Package
  2's box).
- In one window a 🔒 token has no line: the menu keeps its masked `▶ Spend or use 🔒 Token 1` lines (`useItems`), the
  card its masked chips, as today.

The player's menu is then about ten lines with three tokens: who they are, their sheet, one line a token,
＋ Give a token…, the shop, the round's own lines, and the lines for their seat. 👥 Players' card and the Bank's
"what Ann holds" use the same lines as buttons.

**👥 Players shows tokens first.** Each player's row is their name, score and token lines. The roster's tools (rename,
colour, order, phone, remove: `PlayerList`) fold behind one button at the window's top, `✎ Edit players`, closed to
start and remembered on this computer (`RememberedFold`, as the Bank's fold in `PlayersTools.svelte`). Before a game
starts the roster is open, as today.

**An object's card leads with its buttons** (`ObjectCard.svelte`): the title, who it is for, then its buttons. The
name box, the class list, ✎ Edit and 💾 Keep for next time fold behind `✎` at the title's end (👁 / 🙈 and 🗑 Remove
stay where they are). The card folds to its title while its own Talk or Shop is on the stage.

| Where | Words |
| --- | --- |
| A token's line | `🧪 Potion ×2` · `▶ Spend` (title `Spend one of Bob’s 🧪 Potion`); hint on the line `Its menu: − 1, ＋ 1, Give to…, ⬇ Drop` |
| The last line | `＋ Give a token…` |
| 👥 Players | `✎ Edit players`, title `Names, colours, order, phones and removing a player` |
| An object's card | `✎`, title `Its name, kind and ✎ Edit` |

### 4.5 "Needs a token" on any button

A block every button can carry (`Action.needs`): `{ token, qty?, uses? }`.

- **In the editor** (`ActionListEditor.svelte`, on each button): `▸ Needs a token` opens a token list (2.4's, ending
  in `＋ New token…`), a count, and the tick `Uses it up`.
- **In a show** the button names it: `Go through: needs 🗝 Old key`. It runs for whoever `whoFor` gives **and holds
  it**: with someone selected who holds it, for them; else, among the players it could be for, the one holder; two
  or more holders: it asks which, on the card. With `uses`, the same step takes the token (`Bob uses 🗝 Old key: Go
  through`).
- **Nobody holds it:** the press answers so and does nothing. The host can always overrule: Shift+click, or the
  answer's `Run it anyway`, runs it without the token, as "Go through anyway?" does for a locked doorway today. A
  locked doorway (`ObjectRole.locked`) keeps working as it is; a door that *needs* a key isn't also locked.
- It is general: "this space's shop needs a 🎟 Ticket, uses it up" is the same block on a board space's button.

| Where | Words |
| --- | --- |
| Editor | `▸ Needs a token` · `Needs` [token ▾] `×` [1] · tick `Uses it up` |
| The button | `Go through: needs 🗝 Old key` (2 or more: `needs 2 🎟 Tickets`) |
| Step | `Bob uses 🗝 Old key: Go through` (not used up: `Bob has 🗝 Old key: Go through`) |
| Nobody holds it | `Nobody here holds 🗝 Old key` · `Run it anyway` |
| Two hold it | `Who uses their 🗝 Old key?` then the holders' names |
| One window, a token the panel may not name | `needs a token` · `Nobody here holds it` · `Bob uses a token: Go through` |

### 4.6 Keys, touch, one window, older saves

- **Keys.** Nothing a host knows changes: 1–9 pick players (and open the Amount row), I and Shift+I, Shift+B,
  right-click menus, the Amount row's number, amount, Enter. New: on a card that asks who, 1–9 answer and 0 is
  `Everyone here`; Esc puts the question away.
- **Touch.** A tap on a chip selects, a long press opens the menu. Every control named in 4.2 is 32 px on a touch
  screen. The card's names row and the Bank's are the same component.
- **One window.** The chips are on stream, as Jeopardy's are: a name, a score, whose turn. They carry no token.
  The token lines follow the menu's rule of today: never a 🔒 token's name or count, never a prize viewers haven't
  seen (`statSeenBy`, `prizeHeldBack`). A button's `→ Bob` names a player, never a secret; a button on a hidden
  object's card is named as today (`objectSay`). "Needs a token" masks a 🔒 token as above, and never says whether a
  player holds one: with a 🔒 token the answer is always `Nobody here holds it` or the masked step.
- **Older saves.** One optional field (`needs`). A button saved as "Host picks who" (`who: 'ask'`, or none) reads the
  new rule: where it went to everyone on the screen with nobody selected, it now asks, with `Everyone here` one
  press away. That is the owner's answer 3, and the one place an old game plays differently.

### 4.7 Files

| File | Change |
| --- | --- |
| `src/play/host/PlayerChips.svelte` (new), `src/play/HostPanel.svelte` | the chips block, in three round kinds; `showPlayers`; the Amount row's room; `✕` in the column; the box under the chips |
| `src/play/boardgame/BoardHost.svelte` | no Players line; one small row; where a side card opens; sizes |
| `src/play/rpg/RpgHost.svelte`, `ObjectCard.svelte` | chips in `.side`; Hidden here into Objects here; Improvise's button; the card over the tools row, buttons first; sizes |
| `src/lib/actions.ts`, `src/lib/prizes.ts` | `whoFor`; `targets`' `'ask'`; `needs` (who holds, the take) |
| `src/play/rpg/hostops.ts`, `src/play/boardgame/bgops.ts`, `BoardSpaceButtons.svelte`, `SpaceCard.svelte` | labels with `→`; asking on the card; `tokenLines`; `needs` |
| `src/play/host/shopops.ts`, `ShopControls.svelte` | the buyer |
| `src/play/playermenu.ts`, `src/play/rpg/PlayerCard.svelte`, `PlayersTools.svelte`, `src/play/host/Bank.svelte`, `src/play/Play.svelte` | the one list; ✎ Edit players |
| `src/editor/rpg/ActionListEditor.svelte`, `src/lib/model.ts`, `src/lib/validate.ts` | the choice's words; ▸ Needs a token; the field, its repair, the checklist (a needed token that is gone) |

### 4.8 Tests

**Unit.** `actions` test: `whoFor`'s four steps in each round kind; `'all'` and the party never ask; `needs`: the one
holder, two holders ask, nobody holds, used up in the same step, masked words. `hostops.test.ts`: a label with `→`
is who the run goes to, for every case of `whoFor`; `tokenLines` is the same list for the three doors, and has no 🔒
line in one window. `shopops.test.ts`: the buyer. `playermenu.test.ts`: about ten lines with three tokens.

**E2E.** A new file `hostchips.mjs`, added to a shard; and the layout files that exist.

- `hostlayout.mjs` (and `hostnarrow.mjs`): at 1280×800 and 1920×1080, one window and with the audience window, in a
  board game and an adventure with four players: the stage's box is what it was; every chip is whole and in sight;
  the adventure's pad is whole; with a player's number pressed, the chips, the turn box (or the pad) and the blue
  button haven't moved and aren't covered. At 1280×720: the chips, the pad and the blue button are whole.
- `touchsize.mjs`: no control under 28 px in these two rounds (32 on touch), with the audience window open.
- `hostchips.mjs`: a chip selects, its menu opens; whose turn wears the ★; a Chest's "Host picks who" with nobody
  selected asks, 2 gives to Bob alone, 0 to everyone; with Bob selected the button reads "→ Bob"; in a board game it
  reads whose turn it is; the shop asks who is buying; Bob's Potion spent in two clicks from his chip; a token he
  doesn't hold given in three, with no window over the panel; 👥 Players opens on tokens, ✎ Edit players opens the
  roster; a door that needs a key opens for its holder in two clicks and takes the key; one window: a 🔒 key is "a
  token" everywhere.
- `rpg.mjs`, `boardgame.mjs`, `counters.mjs`, `bank.mjs`, `onestage.mjs`: the Players line's checks move to the chips.

### 4.9 Docs and changelog

- `docs/hosting.md`: "The host panel" (the chips in every round), "RPG rounds" and "Board game rounds" (their
  boxes, who a button is for, a card that asks, Needs a token), "Tools" (a player's tokens, 👥 Players).
  `docs/making-games.md`: the choice's new words, ▸ Needs a token. `docs/SPEC.md` §6.2: the chips among what the
  panel shows in one window; the stage keeps its size with them. `docs/keyboard-shortcuts.md`: 0 for Everyone here.
- **Changelog:**
  - Changed: `Board-game and adventure rounds have the big player chips, as Jeopardy has, in place of the small Players line. Giving points with a number key no longer hides them, and every control in these rounds is at least 28 px tall.`
  - Changed: `A "Host picks who" button goes to the selected player, else to whose turn it is, else it asks (one click or a number key, with "Everyone here" among the choices), and its name says who before you press it. With nobody selected it used to go to everyone on the screen. A shop's buyer follows the same rule.`
  - Changed: `A player's tokens are one list on their chip's menu, in 👥 Players and in the Bank: a line a token with ▶ Spend on it, and ＋ Give a token… at the end. 👥 Players shows tokens first; names, colours and order are behind ✎ Edit players. An object's card leads with its buttons.`
  - Added: `Any button can need a token ("Go through: needs 🗝 Old key"), with a tick to use it up: it runs for whoever holds it.`

---

## Not in this build

Left out by the audit itself, and so not specified here:

- The host panel changing sides between round kinds when the audience window is open (to look at once Package 4's
  layout has settled).
- V, J and G doing different jobs by round kind.
- The long ❔ Help text.
- Toasts landing over Stage only / Sound.
- Sending one player ahead taking the camera along (it changes what viewers see: to ask after the rest).
- "The Amount row should not open on a number key": it opens on purpose. Its layout is 4.2.

Left out by this spec, each a choice that can be made later without undoing anything here:

- Changing "Spaces act by themselves" in the middle of a show: it is the round's rule, read from the game.
- A token made from a shape, a video, a sound or a link (a picture or a text box only, as a prize today).
- A 🔒 Host only tick in the box in a show in one window (it is on the token's menu, after).
- A result's list holding another roll with results of its own.
- Phones: a phone's token list and a phone's turn are as they are; nothing here was checked on a phone, in teams, or
  in the desktop app's window, as the audit didn't check them either. Each build step that changes the panel is to be
  looked at once with teams on.

---

## Build steps

In this order: Package 1, then 2 (the editor, then the show), then 3, then 4. Each step is one commit, or one small
group of commits under its title, and leaves the app working: `npm run check`, `npm test`, `npm run check:e2e`,
`npm run format`, a build, and the e2e files it names (`node scripts/e2e-shard.mjs <names> --quiet`). Each step brings
its own lines of `docs/` and its `CHANGELOG.md` line under `## Unreleased` (the lines are in each package's "Docs and
changelog"). Commits go to `main`; nobody stamps the changelog or pushes until the owner says.

**Package 1**

1. **Title:** `Board game: the check before Next turn names what passing owes, and runs it`
   1.1: `last.ranPass`, `passOwed`, `boardOwed`, `landingItems`, the Passed buttons' ✓. E2E: `boardgame.mjs`, `goon.mjs`.
2. **Title:** `Board game: Enter works after a way is picked in the check, and a skipped landing is said`
   1.2 (reproduce it first) and 1.3. E2E: `goon.mjs`.
3. **Title:** `Tokens: a made-up token is on a plate only while held, has no dead Spend, and is toasted from Players`
   1.4 and 1.5. E2E: `bank.mjs`, `counters.mjs`.
4. **Title:** `Bank: a new name waits for who gets it, and a name the game has gives that token`
   1.6 and 1.7, with one window's "Pick another name". E2E: `bank.mjs`, `onestage.mjs`.
5. **Title:** `Tokens: a reused name gives the token its picture, and a one of a kind given by hand takes its pile`
   1.8 and 1.9. E2E: `prizes.mjs`, `rpg.mjs`.
6. **Title:** `Buttons: a one of a kind for "Host picks who" asks who; a question space starts with its lander picked`
   1.10 and 1.11. E2E: `rpg.mjs`, `boardgame.mjs`.

**Package 2, the editor**

7. **Title:** `Tokens: the New token box, with its look and its ticks`
   2.2: `newtoken.ts`, `TokenBox.svelte`; a tile's two doors use it (`PrizeAdd`, the inspector); `TokenNameBox.svelte`
   goes. No new place yet. E2E: `prizes.mjs`, `slideeditor.mjs`.
8. **Title:** `Editor: Make this a token on any picture or text box of a tile or a screen`
   2.3: the line and the inspector's; a screen's thing becomes a pile; `setClass` opens the box; "Token N" goes; a
   dropped file is selected. E2E: the new `tokenbox.mjs` (added to a shard), `rpg.mjs`, `worldfixes.mjs`.
9. **Title:** `Editor: every token list ends with New token, and a board space gets Token on this space`
   2.4's lists, 💠 Tokens & stats' button, the space. `TokenSelect.svelte`. E2E: `tokenbox.mjs`, `editorfeatures.mjs`.
10. **Title:** `Prizes: on a Slides round, the Final, an answer slide and a zone's screen`
    2.4's last point: the editor's `gives`, `prizesDue`, `PrizeGiven.clue`, the 💠 Give group there. E2E: `prizes.mjs`,
    `slidesround.mjs`, `finalcards.mjs`, `onestage.mjs`.
11. **Title:** `Editor: a pile follows its token's name, and This token opens its settings in place`
    2.5: `ownWords`, `TokenRow.svelte`, One of a kind on the row. E2E: `tokenbox.mjs`.

**Package 2, the show**

12. **Title:** `Tokens: one made in a show can have a look, be one of a kind or host only, and be changed from its menu`
    2.6: `makeUpToken` from a draft; `✎ This token…` and its steps; the plates, cards and Bank with such a token.
    E2E: `bank.mjs`, `counters.mjs`.
13. **Title:** `Show: New token in the Bank and on a card, and Give a token on every player's menu`
    2.6: the box in the Bank and on a card, `whoGets`, `＋ Give a token…`, a game with no tokens, Shift+B's hint.
    E2E: the new `tokenfly.mjs` (added to a shard), `bank.mjs`.
14. **Title:** `Stage: right-click a thing viewers see to make it a token`
    2.6: the line in `itemMenu`, `placedMenu` and an object's menu; text boxes found; not for what is hidden or
    covered; an object leaves the map. E2E: `tokenfly.mjs`, `stageitems.mjs`, `placeditems.mjs`, `onestage.mjs`.
15. **Title:** `Tokens: Keep for next time on a token made in a show`
    2.6: `keepToken`, `keptTokens`, the thing that gives it. E2E: `tokenfly.mjs`.

**Package 3**

16. **Title:** `Board game: the blue button walks the turn, and N runs a landing`
    3.2: `turnStep`, the owed list beside the button, Skip, no check for landings, the guard, Enter. The largest
    step: `boardgame.mjs` and `goon.mjs` are rewritten with it. E2E: the new `boardturn.mjs` (added to a shard),
    `boardgame.mjs`, `goon.mjs`, `hostlayout.mjs`, `onestage.mjs`.
17. **Title:** `Board game: a fork by the arrow keys, its ways lit on the stage; a hand move shows its space's buttons`
    3.2: `wayToward`, the glow, the fork's buttons; `last.byHand`. E2E: `boardturn.mjs`.
18. **Title:** `Board game: the finish is a banner on the stage, and the way out wears the ring`
    3.2: the banner, the ring, N's first press. E2E: `boardturn.mjs`, `rounds.mjs`.
19. **Title:** `Board game: Spaces act by themselves, on for new board games`
    3.3: `selfRun`, `newBoardGameRound`, the tick, `selfRuns`, the roll that moves, the self-run. E2E:
    `boardturn.mjs`, `editorfeatures.mjs`.
20. **Title:** `Board game: the stage says what a space did, and the move die sits in a corner`
    3.3: `last.said`, the line, the corner die. E2E: `boardturn.mjs`, `onestage.mjs`.
21. **Title:** `Dice: a roll's results, on spaces, zones and objects; a zone's turn is its roll`
    3.4: `results`, `＋ Result…`, the checklist, a zone's turn, `leaveEndsTurn`. E2E: `boardturn.mjs`.
22. **Title:** `Tokens: a Spend that moves keeps the turn's roll, and Spend is on a player's first menu`
    3.4: `last.extra`, the menu's line. E2E: `boardturn.mjs`, `counters.mjs`.
23. **Title:** `Adventure: players can take turns`
    3.4: `turns`, the banner, the blue button, who's up. E2E: `rpg.mjs`.

**Package 4**

24. **Title:** `Host panel: the player chips in board-game and adventure rounds`
    4.2, points 1, 2, 5, 7 and 8: `PlayerChips.svelte`, the boxes' layout, the Players lines gone. To be looked at in
    one window and with the audience window, at 1280×800, 1920×1080 and 1280×720, with four players and eight, before
    it is committed. E2E: `hostlayout.mjs`, `hostnarrow.mjs`, the new `hostchips.mjs` (added to a shard), `rpg.mjs`,
    `boardgame.mjs`, `onestage.mjs`.
25. **Title:** `Host panel: the Amount row has its room, cards open over the tools row, and nothing is under 28 px`
    4.2, points 3, 4 and 6, and the sizes. E2E: `hostlayout.mjs`, `touchsize.mjs`, `touch.mjs`.
26. **Title:** `Buttons: "Host picks who" goes by the selected player, then the turn, then asks; the shop's buyer too`
    4.3: `whoFor`, the labels with →, the card's names row, the editor's words, the shop. E2E: `hostchips.mjs`,
    `rpg.mjs`, `boardgame.mjs`.
27. **Title:** `Players: one token list on the chip's menu, in Players and in the Bank`
    4.4: `tokenLines`, the three doors. E2E: `hostchips.mjs`, `bank.mjs`, `counters.mjs`.
28. **Title:** `Players: tokens first in the Players window, and an object's card leads with its buttons`
    4.4: ✎ Edit players; the card's fold. E2E: `hostchips.mjs`, `rpg.mjs`, `pregame.mjs`.
29. **Title:** `Buttons: Needs a token`
    4.5: `needs`, the editor's block, the run, the masked words. E2E: `hostchips.mjs`, `onestage.mjs`.
30. **Title:** `Docs: the specs and the keys list catch up with the host side's tokens, turns and players`
    What the steps' own doc lines didn't reach: `docs/SPEC.md` §6.2, `docs/GAMES-MAKER-SPEC.md`,
    `docs/CONSOLIDATION-SPEC.md`'s line on "N again", `docs/TOKENS-SPEC.md` and `docs/TOKEN-BANK-SPEC.md`'s pointers
    here, ❔ Help's keys, and this file's **Status** line, which then says what was built and in which commits.

After step 6, after step 15, after step 23 and after step 30: `npm run gate`, in the background.

---

## The owner's answers (2026-12-11)

The audit's Part 3 asked four things. The answers, which this spec is written to:

1. **Should a board space's buttons run by themselves?** A round rule "Spaces act by themselves", **on for every new
   board game** (games that exist keep confirming; the built-in templates new games come from have it on). Only
   things that need no judgment run, and each is an undo step. This reverses, for new games, the default of
   2026-12-01 ("automatic effects confirm by default"). → 3.3.
2. **Can a token made during a show be kept?** It is for tonight, with **"💾 Keep for next time"** on it, as a screen
   edited during a show has. → 2.6.
3. **A "Host picks who" button with nobody selected:** the prize rule everywhere: the selected player, named on the
   button before it is pressed; else whose turn it is; else it asks on the card (one click or a number key,
   "Everyone here" among the choices). A tile's prizes keep their rule of 2026-12-10. → 4.3.
4. **N on a board-game landing that hasn't run:** N runs it (the blue button names it first); skipping is its own
   small button. Board-game landings only: "N again: … anyway" stays everywhere else, the Final included. → 3.2.

Settled without a question: made from a thing, a new token is one of a kind and on the plates; made from a bare name,
a count. The ticks are in the box. → 2.2.
