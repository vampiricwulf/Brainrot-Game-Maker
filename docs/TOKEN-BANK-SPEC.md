# Shift+click moves a prize, the plates' "+N" list, and the 🏦 Bank: the build spec

**Status:** revision 2 (2026-12-11), after a review of the first draft against the code. Parts A and B are ready to
build. Part C waits for the owner's four answers at the end; its text describes the recommended options. Nothing here is
built and nothing was run: every claim is read from code, in `main` at `e60ba5f2`. Every line number comes with the
function's name or the words on the line: **find the place by those**, not by the number.

**Since then** docs/HOST-UX-SPEC.md took the Bank further, and wins where they differ: ＋ New token… in the Bank and
＋ Give a token… on every player's menu (2.6), and "What Ann holds", the player's one token list, in the tools row's
Bank with one player picked (4.4).

**The request.**

1. Build: Shift+click on a prize's Give button moves a one-of-a-kind token someone else holds without the
   "Bob has Mario: move to Ann?" question. A plain click keeps the question. → **Part A.**
2. Build: a score plate's "+N" chip opens a list of the chips that don't fit, from which they can be dragged or given.
   → **Part B.**
3. "Also look into a bank tab/sidebar/internal window like the Players button menu where we can see all the tokens to
   be able to distribute them on the fly to players." → **Part C.**

**The rules every part keeps.**

- In one window the host panel is on stream. It never shows a 🔒 token's name or count, who holds one, a hidden value,
  a card's words or a file name. A prize is never named before viewers have seen it (`GiveRow.svelte:4-5`).
- The stage keeps its size, and a new box is drawn in the panel in one window, never over the stage viewers see.
  (Right-click menus opened on the stage are today's one exception: `src/lib/ContextMenu.svelte:24-27`, "One opened on
  the stage stays where it was opened". Nothing here copies that.)
- Older saves keep working. **No part here adds or changes a saved field.**
- Every give is one undo step, and its words in one window never name a 🔒 token.
- Fold a feature into the home its concept has (the owner's standing choice, `consolidation-decisions.md`): tokens live
  under each row of 👥 Players; the 🏦 chip lists every game token, always.

**What revision 2 changed** (each point was checked in the code first):

| What the review found | What this revision does |
| --- | --- |
| B: the "+N" list would land on the stage in one window (`anchored.ts:161-163` looks for `within` from the pop-up's own parent; `placePopup` keeps it in the window, not in the panel) | The list is drawn inside the panel's tools row and, in one window, opens from that row (B.2). |
| C: `onselect` can't come from HostPanel (`ToolLauncher` is made in `Play.svelte:8146-8161`; `selected` is Play's) | Gone: the Bank keeps picks of its own (C.5), so nothing new is handed down. |
| C: picking players with the panel's selection shows on stream (`Play.svelte:2466-2480`), and 1–9 don't always select (`:6897-6927`) | The Bank's own names row, started from the selection, as Convert does (`PlayersTools.svelte:71-72`). Now question 3. |
| C: the tools row's backdrop takes every click outside the box (`ToolLauncher.svelte:582`, `:770-774`) | Said plainly (C.2, C.5): a click outside closes the Bank and does nothing else, as with every tools box. A drop on a plate is taken by the backdrop itself. |
| C: a strip question in one window makes the tools row inert (`HostPanel.svelte:2740`), the Bank with it | The Bank, and B's list, close when the strip asks in one window (C.5, B.2). |
| C: masked 🔒 words gave away one of a kind and held | One refusal for every cause, no move question while masked, Shift+click moves blind (C.8). |
| C: "prizes not out yet" had two gaps and isn't the owner's call | A rule of the build now, with both gaps closed (C.8). ＋ Token…'s list is filed apart. |
| C: "free" on a one of a kind | It reads "not held"; the code makes no second copy (C.4). |
| C: players taken out of the game | Listed greyed, never changed, not counted (C.4). |
| C: the chip can appear mid-show, and becomes every token's | Said, with its three undefined cases settled (C.3); the widening is in question 1. |
| C: a give toasted only when refused, a plate drag always | Every Bank give toasts its step's words (C.5). |
| C: the fold "for the show" | It is this computer's, across shows (C.10). |
| C: teams | The few words that say "player" switch (C.12). |
| B: the headline round's score chip, RPG and board-game rounds, the disabled-button check | B.2, B.5. |
| Questions | Question 3 (prizes) is settled by the standing rule and gone; who gets a give is the new question 3; question 1 says what it widens. |

**Three things the builder must check in a browser first** (read from code, not run):

- A token dragged out of the Bank's box, over the tools row's backdrop: the backdrop gets `dragover` and `drop`, and
  `dropTarget(x, y, '[data-player-id]')` (`dragdrop.svelte.ts`) finds the plate under it (C.5).
- After Shift+B, Tab to a token and Enter: it gives the token and awards nobody (Play's `tabbedTo`, about `:7399`,
  decides whether Enter presses the focused button or is the show's Enter).
- One window: B's list, drawn in the tools row, lies inside `.panel`, and a menu opened from one of its lines stays in
  the panel too (`ContextMenu.svelte:27` goes by `closest('.play .panel')` from what was clicked).

---

## Part A. Shift+click on a prize's Give

### A.1 Today

- The row is `src/play/host/GiveRow.svelte`. `give()` (`:89-96`) calls `givePress` (`host/giveops.ts:20-30`), which goes
  through the panel's click guard and then `givePrize` (`src/lib/prizes.ts:240-256`).
- When the prize is one of a kind and another player in the game holds it, `givePrize` changes nothing and returns
  `{ did: 'ask', from, text }`. `GiveRow` then asks in the panel's strip: `onasktoken({ what: 'move', … prize })`
  → Play's `askToken` → `tokenQuestion`'s `'move'` (`rpg/hostops.ts:1608-1623`) → on Move, `movePrize`
  (`prizes.ts:279-294`).
- `movePrize` is already the whole yes: one step, "Mario to Ann, from Bob", noting who it came from so its ✓ gives it
  back to Bob. It returns why not in the viewer's words, and `givePrize` already has `viewer`.
- `giveops.ts:10`: `type Click = Pick<MouseEvent, 'detail' | 'clientX' | 'clientY'>`. It carries no `shiftKey`.
- "Shift+click = without asking" already has that meaning on the blue button (`verbs.ts` `CHECK.shiftClick`,
  `hostkeys.ts:125-128`).

### A.2 What changes

- **Shift+click with the mouse** on a prize's Give button, when the prize is one of a kind and another player holds it:
  it moves to the receiver at once. No question. One undo step ("Mario to Ann, from Bob"). The button becomes
  "✓ Mario to Ann", and pressing that gives it back to Bob, as after a Move today. Ctrl+Z does the same.
- **A plain click is exactly today's**: the strip asks, Move or Cancel.
- Shift+click on any other prize (a count, a one of a kind nobody holds) is a plain click.
- **Only a mouse click counts**: `e.shiftKey && e.detail >= 1`. A key on a focused button (`detail` 0) always asks.
  Shift+Enter is never a press here: it is ✘ Missed or − Deduct wherever the keys are (`Play.svelte`, "Not Shift+Enter",
  `:6812`).
- The click guard is unchanged: the second click of a double-click is dropped, Shift held or not.
- Touch has no Shift: the question is the only way there. That is fine.
- A holder taken out of the game gives no offer (`uniqueOffer`, `tokens.ts:145`), so Shift changes nothing there: it
  still ends "Bob has Mario: not given".
- A move question already up in the strip for that same receiver closes by itself (the effect after
  `tokenQuestionAsked`, `Play.svelte:5186-5188`: nobody else holds it any more).
- A refused move (the receiver can't hold it) says why in a toast, in the viewer's words, as `movePrize` returns it.
- Shift+click can select text in a browser. In the Shift branch, clear it:
  `if (!isTextField(document.activeElement)) getSelection()?.removeAllRanges()`.

**Where the code goes.** `givePrize` gains `move?: boolean` in its options. With an offer and `move`, it runs
`movePrize(game, session, { item: el.id, clue: clue.id }, offer.from, to, f, viewer, live)` and returns
`{ did: 'given' }`, or `{ did: 'none', why }`. `Click` gains `'shiftKey'`; `givePress` passes
`move: e.shiftKey && e.detail >= 1`. `GiveRow.give()` is unchanged but for the selection line above: a `'given'` already
calls `sayStep()`.

### A.3 One window

Nothing new shows. The step's quiet words are `movePrize`'s (`quietly`), so a 🔒 prize's move says "a token to Ann" and
never who it came from. Skipping a question shows less, not more.

### A.4 Words

- Give's tooltip, with a mouse (`GiveRow.svelte:140-141`), **the same on every Give button**, so it never says which
  prize is one of a kind or held:
  `Give it to Ann (Ctrl+Z takes it back). Shift+click: one of a kind someone else has moves without asking`
- On a touch screen: `Give it to Ann`, as today.
- The keys list, a new row in "Tools and media" after the 🛒 Shop row (`hostkeys.ts`, about `:189`):
  `['Shift+click a prize’s Give', 'A one-of-a-kind token someone else has moves to that player at once, without “Bob has Mario: move to Ann?” (a plain click asks). Its ✓, or Ctrl+Z, gives it back']`

### A.5 Tests

- `src/lib/prizes.test.ts`: with `move: true`, a held one of a kind moves in one step, the give notes `from`, and
  `takePrizeBack` gives it back to the old holder; one nobody holds is given as ever; in panel eyes a 🔒 one's quiet
  words name neither the token nor the old holder; a holder taken out of the game is still "not given".
- `src/play/host/giveops.test.ts`: a click with `shiftKey` moves; the second click of a Shift double-click is dropped;
  `detail: 0` with `shiftKey` returns the ask.
- `tests/e2e/prizes.mjs`, beside "Ann has Mario: move to Cat?" (about `:409-420`): Shift+click
  (`click({ modifiers: ['Shift'] })`) shows no question and leaves "✓ Mario to Cat"; Ann holds none; Ctrl+Z puts it back
  with Ann; a plain click still asks.

### A.6 Docs and changelog

- `docs/keyboard-shortcuts.md`: the same row. `docs/SPEC.md` Prizes paragraph (about `:1830-1841`): after "asks the
  strip's move question", add "(Shift+click moves it without asking)". `docs/JUST-SLIDES-SPEC.md`, "A one-of-a-kind
  token someone else holds" (about `:1014`): one sentence.
- `docs/SPEC.md`, the thin plates' row (about `:2753`) says a plate drag of a one-of-a-kind token "asks 'Bob has Mario:
  move to Ann?'". The code never asks there: the drag starts from its holder, so `moveToken` just moves it
  (`tokens.ts:233-235`; `itemDrop`, `Play.svelte:5010-5021`). Correct the line while here.
- Changelog, `### Added`: `💠 Give: Shift+click a one-of-a-kind prize someone else has to move it at once, without the “Bob has Mario: move to Ann?” question. A plain click still asks, and its ✓ or Ctrl+Z gives it back.`

---

## Part B. The plates' "+N" opens the rest of that player's chips

### B.1 Today

- `src/play/ScoreBar.svelte:284`: `<span class="chip" role="listitem" data-plate-more>+{rows[i].more}</span>`. No
  title, no handler. A click on it reaches the plate's button and makes that player the picker.
- What it hides is `things[i].slice(fit.shown)` (`rows`, `:222-232`): only what viewers may see (`plateThings`,
  `src/lib/toolset.ts:509`). **A list of it holds no secret.**
- In a round with a headline token the row begins with the score as a chip (`{ kind: 'stat', id: '·score' }`,
  `ScoreBar.svelte:146-148`). On a very narrow plate it can be among the hidden ones.
- With 20 players every plate says "+N" (`tests/e2e/counters.mjs:870-889`). It is the normal case in a big game.
- The hidden tokens can be handed on today only through menus: right-click the plate → the player's menu → a token's
  name → Give to…. Nothing on screen says so.
- The plate is a `<button>`, `disabled` when it has no `onpicker` (the Final's wagers,
  `src/play/AudienceView.svelte:1199`; while a shop is open, `:1023`).
- The plates can be at the top of the stage (`ScoreBar`'s `top`; `AudienceView.svelte:1028`, `:1199`).

### B.2 What changes

**"+N" is clickable on the host's copy**, on a plate that has `onpicker`. Elsewhere (the audience window, the
▭ Scores window, a plate that can't be clicked) it stays the plain label it is.

- No nested button. The plate's own `onclick`, after it has dropped the second click of a double-click, looks first:
  `if (host && onpicker && e.target.closest('[data-plate-more]'))` → open that player's list, and return before
  `onpicker`. So a click on "+N" never changes the picker. (The handler tests `onpicker` itself, so it doesn't matter
  what a browser does with a click inside a disabled button.)
- It opens **"Ann’s other tokens"**, a small box (`src/play/host/PlateMore.svelte`, new):
  - One line per hidden chip, in the plate's order. A token: its picture or emoji, its name, its count (a one of a
    kind: no count). A ticked Yes/no stat: its name, greyed, not a button. The headline round's score chip: `Score $200`,
    greyed, not a button. So the lines are as many as the "+N" says.
  - **Drag** a token from the list onto another player's plate: one goes to them. The line sets
    `itemDrag.now = { from: p.id, entryId: t.id, n: 1 }`, exactly as a plate chip does (`ScoreBar.svelte:267-274`), so
    the drop is the stage's existing `itemDrop` → `giveTo` → `moveToken`. One step, and the toast a plate drag gives.
  - **Click** (or tap) a token: its token menu, the one a right-click on a plate chip gives (`tokenMenuFor(f, who)`,
    `Play.svelte:5196`): − 1, ＋ 1, ✎ Set…, ▶ Spend, Wear, **Give to Bob**, 👁.
  - The list stays open through a drag and after a give, and follows the plate: a chip that now fits leaves it. It
    closes on Esc, a press outside it (which still does its own job: a click on a plate makes that player the picker; a
    press in the open right-click menu doesn't count as outside), "+N" clicked again, when nothing is hidden any more,
    when the plates go (a clue opens), and **when the panel's strip asks anything in one window** (below). It has no
    backdrop: the plates must stay live to be dropped on.
- **Where the box is drawn.** Not inside `ScoreBar`: the stage is scaled, and a fixed box inside it would be too. A
  small store carries it out, as menus are (`src/lib/menustate.svelte.ts`):
  `plateMore = $state<{ now: { player: string; anchor: HTMLElement; things: PlateThing[] } | null }>` in
  `src/play/dragdrop.svelte.ts`. `ScoreBar` sets it on the click and keeps `things` current while it is open for one of
  its players. **`<PlateMore>` is drawn in Play's `tools()` snippet, beside `ToolLauncher`** (`Play.svelte:8146`), so
  in the DOM it is a child of the panel's tools row. That is what makes one window work: `anchored`'s
  `within: '.panel'` is looked up from the pop-up's own parent (`anchored.ts:161-163`), and a menu opened from one of
  its lines is kept in the panel by the same kind of lookup (`ContextMenu.svelte:27`).
  - **Two windows:** `use:anchored={{ anchor: the "+N" chip, side: 'above', gap: 6 }}`: by the chip, over the host's
    own copy of the stage (under the chip when the plates are at the top: `placePopup` takes the side with room).
    Viewers never see that window.
  - **One window:** `use:anchored={{ side: 'above', gap: 6, within: '.panel', minHeight: 64 }}`, with no `anchor`: it
    opens from the tools row it is in (the default anchor is its parent), inside the panel, wherever the plates are.
    Its heading names the player, since it is no longer beside their plate. `minHeight: 64` keeps it in a short panel,
    scrolling there, where the default 160 would let it out into the window (`anchored.ts:103-110`).
- **Its questions and the strip.** A token menu's questions (✎ Set…, how many to give, a move) are asked in the
  panel's strip, as from a plate (`askToken`). In one window the strip lies over the tools row and makes it inert
  (`HostPanel.svelte:2740`, `inert={!!ask && !dual}`), the list with it. So the list closes first: the question names
  the token and the player, and nothing is lost. `HostPanel` gains a bindable `asking` (its `ask` is not null,
  `:1117-1158`); Play closes the list on `asking && !dual`. Part C uses the same.
- **"+N" gets a tooltip** on the host's copy, from the chips' own words:
  `3 more: Mario, 🎟 2, Crown. Click for the list`. On a plate that can't be clicked: `3 more: Mario, 🎟 2, Crown`.

### B.3 Keys and touch

- "+N" sits inside the plate's button, so it takes no Tab stop of its own. The keyboard's way is unchanged: Shift+F10
  on a plate → the player's menu, which lists each token they hold with its token menu.
- Touch can't drag (HTML5 drag only). Tap "+N", tap a token, tap Give to Bob. The list's lines are at least 32px tall
  on `(hover: none)`.

### B.4 One window

The list holds only what viewers may already see on the plates (never a 🔒 token), and it is drawn in the panel, never
on the stage. A drag's glow on the target plate shows on stream, as a plate drag's does today.

### B.5 What stays, and where B doesn't apply

- The picker click everywhere else on the plate; how many chips fit (`plateRow`, `flow.ts`); the audience's "+N"; the
  right-click menus; the plates that can't be clicked (the Final's wagers, an open shop), where "+N" stays a label and
  I or a right-click are the way.
- **RPG and board-game rounds have no plates**, only the stats strip (which counts as plates for what is "on the bar"),
  and the strip has no "+N" (`data-plate-more` is only in `ScoreBar.svelte`). Part B changes nothing there.

### B.6 Words

- Box label and heading: `Ann’s other tokens`
- Under it, with a mouse: `Drag one onto a plate, or click it for Give to…` On touch: `Tap one for Give to…`
- A token's tooltip: `🎟 Tickets 3`
- ✕: `Close (Esc)`

### B.7 Tests

- `src/play/flow.test.ts`: a helper `plateRest(list, fit)` (the hidden part and the tooltip's words) if the builder
  moves that out of `ScoreBar`.
- `tests/e2e/counters.mjs`, after the "+N" check (about `:887`):
  - click "+N": the list opens with exactly the chips the plate doesn't show; the picker did not change;
  - click a token in it: a menu with "Give to …"; choosing it moves one, and the list and both plates follow;
  - drag a token from the list onto another plate: one step, Ctrl+Z takes it back;
  - a click on another plate with the list open: the list closes and that player is the picker (one click);
  - Esc closes the list and nothing else;
  - **one window, the plates at the bottom and at the top:** the list's box lies inside `.panel` and does not overlap
    the stage; so does a menu opened from one of its lines; ✎ Set… from a line closes the list and asks in the strip;
  - a headline round on a narrow plate: the score's line is there, greyed;
  - two windows: the audience page's "+N" opens nothing.
- `tests/e2e/touch.mjs` or `touchsize.mjs`: the list's lines are 32px on a touch screen.

### B.8 Docs and changelog

- `hostkeys.ts`, the row "Drag a token from a score plate" (about `:194`): add "A plate’s “+N” opens the rest of their
  tokens: drag one from there, or click it for Give to…". `docs/keyboard-shortcuts.md:42` the same. `docs/SPEC.md` thin
  plates' row (about `:2741`): "+N" opens the list on the host's copy.
- Changelog, `### Added`: `Score plates: click a plate’s “+N” for the rest of that player’s tokens. Drag one onto another plate, or click it for Give to….`

---

## Part C. The 🏦 Bank

### C.1 What the homes do today

| Home | What it shows | What it can't do |
| --- | --- | --- |
| **🏦 chip**, tools row (`ToolLauncher.svelte:552-566`, `counterChips`) | The game's and opponents' tokens (Pot, Boss HP), plated or not. Its menu: − 1, ＋ 1, ✎ Set…, 👁 for each. In one window no 🔒 one, "not even masked" (`hostops.ts:1353-1358`). | No player token. Missing in a game with only player tokens. A game token can never go to a player (`moveToken` refuses, `tokens.ts:227`). |
| **🏦 The game** line, top of 👥 Players (`PlayersTools.svelte:89-185`) | The same game tokens, with a typed value; a 🔒 one masked, its 🔒 a reveal button. Then **Convert**, the only "for these players" control, with picks of its own. | No player token. |
| **A player's card** under their row in 👥 Players (`PlayerCard.svelte`) | Their chips (− n ＋ ▾), drag from card to card, **＋ Token…** (a select of every player token, plus "Something new"). | One player at a time. A token held like a thing (Mario, a Potion) has no chip until held, so only ＋ Token… reaches it, and it gives exactly 1. Nothing says who holds a one of a kind. |
| **👥 Players** as a window | Everything above. | It is modal: the stage, the plates and the panel are inert (`lib/modal.ts`), and no show key works (`Play.svelte:6756`). In one window it covers the panel. So it is open, give, close. |
| **A player's menu** (`playermenu.ts` `counterItems`) | A line per token they already hold. | Nothing they don't hold. |
| **Plate drags** | Player to player, one at a time. | A drag needs a holder (`itemDrag.now.from`). Nothing can be dragged from nowhere. |
| **💠 Give row** | The open tile's prizes viewers can see. | Only those. |

So what the owner asks for is missing in three ways. There is **no list by token** (who has Mario? how many Tickets are
out?). There is **no give without a holder** except one player's ＋ Token…. And there is **no give to several players
in one go**.

One more fact shapes the design: **no token has a supply.** A give makes tokens, as ＋ does today. The only limits are
"one of a kind" (one in the game) and a token's max per player. Shops count their own stock, and a host's ＋ never
touches it.

### C.2 Where the Bank lives: four placements weighed

**1. A section at the top of 👥 Players.**
For: the owner's stated home for tokens; the cards are right there to drop on.
Against: modal. No show key, no plate, and in one window the panel and the blue button are covered. "On the fly" stays
I, give, Esc. It also takes room from the players' rows, which already fit only 3 to 5 on a laptop.

**2. The 🏦 chip opens the Bank as its box over the tools row** (as 🎭 Deal… and 🤫 Cards open theirs).
For: the chip is already "every game token, always". The box is not a window: the show's keys still work with it open
(N, Enter, the numbers, each doing its usual job), in one window it sits inside the panel so the stage keeps its size
(`ToolLauncher.svelte:209`, `at`), and it is one click or one key away in every round, a clue included. It is an
"internal window" opened by a button, which is what the owner pictured.
Against, and this is how every tools box behaves today:
- **A click outside the box closes it and does nothing else.** The tools row's backdrop
  (`ToolLauncher.svelte:582`, `:770-774`: `position: fixed; inset: 0; z-index: 55`) takes every click and right-click
  on the plates, the panel's rows and the blue button. So with the Bank open, ✔ or a plate costs two clicks: one to
  close, one to press. The giving itself all happens inside the box.
- The chip must now show in a game with only player tokens (one more button on a tight row), and it becomes every
  token's chip, not only the game's (question 1).
- Its menu becomes a box (the − 1 / ＋ 1 lines move into it).

**3. A drawer beside the stage, a Bank that stays open while the host clicks elsewhere, or 👥 Players made non-modal.**
For: always in sight.
Against: under the stage there is no "beside" without shrinking the stage, which is ruled out. A box that stayed open
would lie over what the host needs next (in one window the panel's ✔ / ✘ and blue button, in two the host's own score
plates), so it would have to be closed to go on anyway. Making 👥 Players non-modal changes `modal.ts`'s contract, the
roster's undo step (`beginRoster` / `commitRoster`) and the key handler. The largest risk for the least gain.

**4. A Bank row always in the host panel, like 💠 Give.**
For: no click to open.
Against: it takes panel height in every moment of every show, overflows with a dozen tokens, and sits beside 💠 Give as
a second "give" row.

**Recommended: 2, and the same list folded at the top of 👥 Players (1), as one component.** That puts one list in two
homes. It is the owner's own rule for the game's tokens repeated (the chip has them, and "👥 Players has them too", the
chip's tooltip), not something free: two doors to keep the same. If the owner wants one door only, the chip's box is
the one that answers "on the fly" (question 1).

### C.3 The Bank, in short

- **🏦 on the tools row** shows in any game with a number token of any kind: the game's own, the players', or one made
  up tonight (`liveGame`). Its face stays as today when it has a game token it may name ("🏦 Pot 500 · 1 more ▾",
  `counterChips`: never a 🔒 one in one window). Otherwise it reads **🏦 Bank ▾** (🏦 ▾ where the row hides its words,
  up to 1240px).
  - **This widens a decided item.** The owner's choice of 2026-12-03 was "🏦 chip lists every game token always", built
    so the chip "never comes and goes" (`docs/CONSOLIDATION-SPEC.md` F.6.5, `ToolLauncher.svelte:77-81`). It becomes
    every token's chip while its face still shows the game's first token. Question 1 asks.
  - **It can now appear mid-show**, in one case: a game with no token at all, when the first one is made up tonight
    (from a card's ＋ Token… in 👥 Players: the Bank can't be open in such a game). It stays from then on; only undoing
    that step takes it away again. `hostlayout.mjs` and `hostnarrow.mjs` measure the row with it.
  - **A game with no token:** no chip. Shift+B does nothing but a toast, `This game has no tokens`.
  - **A game whose only game tokens are 🔒, in one window:** the face is `🏦 Bank ▾` (today: no chip at all). The row
    still never shows such a token's name or value. See C.8 for what the open box shows of it.
- A click, or **Shift+B**, opens the **🏦 Bank** box. Again closes it.
- The box, top to bottom:
  1. Its title row: **🏦 Bank**, then **Find a token** when there are more than 12 (the first Tab stop), then 🫣 Peek
     in one window, then ✕.
  2. **Give [1] to: [Ann] [Bob] [Cy] …**: how many, and who. The names are **the Bank's own picks**, started from who
     is selected in the panel when it opens (C.5).
  3. **The game**: the game's and opponents' tokens, as 👥 Players' 🏦 The game line has them (− value ＋ ▾).
  4. The players' tokens, by kind: **One of a kind** · **Counts** · **Things** · **Made up tonight** (with
     **＋ Something new…**), and in one window **🔒 Kept off stream**.
- **Click a token: the picked players get it.** Or drag it onto a name in the box, or onto a score plate.
- It stays open while the host gives. Esc, ✕, a click outside it, 🏦 again, or a strip question in one window closes
  it.

### C.4 What it lists

Everything is read through `liveGame(game, session)`, so a token made up tonight is there and the show's 👁 counts.

**The game.** `gameFields(live)`: the markup of `PlayersTools`' game line, moved into a small component
(`GameTokens.svelte`) that both use. The chip's old menu lines live here now: − and ＋ are its − 1 and ＋ 1, the value
box is its ✎ Set…, and ▾ is 👁 Show on the plates / Hide from the plates. These tokens are never given to a player:
they have no Give and don't drag.

**The players' tokens**: `playerFields(live)` of type number, each as one chip, in the game's order inside its group.

| Group | Which tokens | What its chip says |
| --- | --- | --- |
| **One of a kind** | `f.unique` | its picture, its name, then who has it: `Mario · Bob`, or `Luigi · not held`. A holder taken out of the game: `Mario · Bob (out)`. |
| **Counts** | `chipAtZero(f)` (plain counts, hearts, bars), not made up | picture or emoji, name, how many the players in the game hold in all: `🎟 Tickets · 7 held`. None held: just `🎟 Tickets`. |
| **Things** | the rest (worn, spent with a use, sold in a shop) | the same: `🧪 Potion · 2 held`. |
| **Made up tonight** | `session.madeUp` | the same, then the **＋ Something new…** button. |
| **🔒 Kept off stream** (one window only) | every player token the panel's viewer doesn't see (`statSeenBy` false) | `🔒 Token 2`, and nothing else. See C.8. |

- A group with nothing in it is left out. With one group only, it has no heading.
- **"Not held" means no player holds it**, and nothing more (`uniqueHolder`, `src/lib/toolset.ts:388-391`, looks only
  at players). A one of a kind lying as a pile on an RPG screen, waiting as a prize on a tile, or on a shop's shelf
  reads "not held", and the Bank gives it like any other. **No second copy comes of it**, by the code as it is: once a
  player holds it, the pile and the prize refuse everyone else ("Bob has Mario: not given", `pileFits` → `uniqueSkip`,
  `tokens.ts:260-272`; a prize asks to move it, `givePrize`), its holder can't take a second (max 1), and a shop has
  none left (`stockLeft`, `toolset.ts:787-792`). It is what ＋ Token… on a card does today. The pile or the prize stays
  where it was, though. A unit test pins this down (C.14). The word is "not held", not "free", for that reason.
- **"What is left".** A one of a kind is held or not: that is the whole of it. A token with a max says so in its
  tooltip (`Up to 5 each`). There is no other count to show, because no token has a supply (question 2). A shop's stock
  is the shop's and is not shown here.
- **Who has it**: a chip's **▾** opens a menu headed by the token ("🎟 Tickets"). One line per player **in the game**
  who holds some, `Ann · 3`, with − 1 and ＋ 1 on the line. The name opens that player's token menu in its place
  (`tokenMenu`: Spend, Wear, Give to…, ✎ Set…), exactly as a player's menu's token lines do (`MenuEntry` `row` /
  `onrow`); its questions are asked in the Bank (C.5). Nobody holds any: a greyed `Nobody has any`. Then 👁 Show on the
  plates / Hide from the plates (`showItems`). A chip's tooltip says the same in words: `Ann 3, Cy 1`.
- **Players taken out of the game** (`session.removedPlayers`) keep what they hold, and the Bank never changes it
  (`takePrizeBack` leaves it alone too, `prizes.ts:312`). In the ▾ menu such a holder is a greyed line after the
  others, `Bob (out) · 2`, with no − 1, ＋ 1 or menu. They are not counted in "7 held" and can't be picked in the names
  row. A one of a kind they hold reads `Mario · Bob (out)` and is not given to anyone ("Bob has Mario: not given",
  `giveToken`'s own words), with Shift or without.

### C.5 How a give works

**Who gets it: the Bank's own picks.** A row of the players' names in their colours (the look and the behaviour of
Convert's "for" row, `PlayersTools.svelte:71-72`, `:208-219`), pressed when picked. It starts as the players selected
in the host panel **at the moment the Bank opens** (`selected`, which `ToolLauncher` and `PlayersTools` already get from
Play), and after that only a click on a name there changes it. It is a copy, on purpose:

- The panel's selection means something on stream. During a clue, exactly one player selected is shown to viewers as
  answering, and with phone buzzers a pick by hand takes the buzz (`Play.svelte:2466-2480`). A selection left behind
  plus Enter awards points (`:6816-6826`).
- The number keys don't always select. After P they set the picker; in the Final's reveal they move the spotlight; on
  PARTNER UP! they pick the partner (`:6897-6911`); with 🏅 Rank open they place players (`:6773`); in RPG and
  board-game rounds they also open the Amount row (`:6927`).
- So picking who gets a token must not be "pressing their number". With the Bank open the number keys do exactly what
  they do without it, and the Bank's picks don't follow them (a phone buzzing in must never change who a token is
  about to go to). Opened during a clue, the Bank starts with whoever is answering, which is the usual wish.
- If the owner would rather have one selection (question 3), `onselect` must come from Play, where `selected` lives
  (`Play.svelte:558`; `bind:selected` at `:7972`), not from HostPanel, which only renders the tools
  (`HostPanel.svelte:2741`).

With nobody picked the tokens are greyed (`aria-disabled`; they still drag, and ▾ still works) and the row says
`click who gets it, or drag a token onto a name`.

**How many** is the number box after "Give": 1 to begin with, at least 1. After a give it goes back to 1, so a later
click never gives 5 by accident. A one of a kind takes no notice of it.

**A click on a token** (in every case one undo step, or none and a toast saying why):

| The token | Picked | What happens |
| --- | --- | --- |
| A count or a thing | one | They get that many: `giveToken`, the step ＋ makes today ("Ann: Tickets +2"). At their max: the toast `fullWords` gives ("Ann can’t carry any more Tickets (at most 5)"). |
| A count or a thing | several | Each gets that many, or up to their max, **as one step**: "🎟 Tickets +2: Ann, Bob and Cy", and one who got fewer is named ("🎟 Tickets +2: Ann and Bob (Ann up to the max)"). Anyone with no room is left out and the toast names them; with nobody left, no step. |
| One of a kind, not held | one | They get it ("Ann: Mario +1", as ＋ today). |
| One of a kind, another player has it | one | **Plain click:** the question, under the Bank's top row: "Bob has Mario: move to Ann?", Move or Cancel (`tokenQuestion`'s `'move'`, through `TokenAsk`). **Shift+click:** it moves at once, no question, one step ("Bob gives Mario to Ann", `moveToken`). The rule of part A. |
| One of a kind, they have it already | one | Toast: `Ann already has Mario`. |
| One of a kind, its holder is out of the game | one | Not given: "Bob has Mario: not given" (`giveToken`'s own words). |
| One of a kind | several | Toast: `Mario is one of a kind: pick one player`. |
| A 🔒 one, masked (one window) | one or several | C.8: one set of words whatever its kind. |

**＋ Something new…** asks for a name in the box ("Name of the token (this show only)", Give), makes the token
(`makeUpToken`, never saved to the game) and gives it to everyone picked, as one step ("Ann and Bob get Sticker").
It is ＋ Token…'s "Something new (this show only)…", for several players. (Since docs/HOST-UX-SPEC.md 2.6 both are
**＋ New token…**, the 💠 New token box with a look and ticks, and a token made tonight can be kept: see there.)

**Drag.** A token's face drags, with a mouse.

- `itemDrag.now` gains a source that is nobody: `{ from: null, entryId, n }` (`from: string | null`; `n` is the
  How many box, 1 for a one of a kind).
- **Drop on a name in the Bank:** that one player gets it, by the table above, whoever is picked.
- **Drop on a score plate:** the same. The plates lie under the tools row's backdrop, so **the backdrop takes the
  drop**: its `ondragover` and `ondrop` find the plate under the pointer with
  `dropTarget(x, y, '[data-player-id]')` (`dragdrop.svelte.ts`), light it (`dropHover.at`), and give through the same
  `bankGive`. Nothing is changed mid-drag. Anywhere else on the backdrop: no drop. (The stage's own `itemOver` /
  `itemDrop`, `Play.svelte:5001-5021`, never see a Bank drag; they ignore a `null` source to be safe.)
- **Drop on a card in 👥 Players** (the Bank folded at its top, C.10): `PlayerCard`'s `fromElsewhere` / `dropToken`
  (`:237-246`) take a `null` source as "from the Bank". A move question is the card's own (`TokenAsk` under its chips).
- **Not onto an RPG screen**: a Bank token makes no pile there.
- Shift held at the drop is Shift+click (the builder checks the drop event carries `shiftKey`; if it doesn't, a drop
  always asks).
- The names are the drop place that is always there: during a clue there are no plates, and the box may lie over them.

**Questions are asked in the Bank itself**, in one line under its top row (`TokenAsk`, as a card asks under its chips),
never in the panel's strip. That covers a click, a drop on a name or a plate, and the ▾ menu's token menus (a small
store, `bank.ask`, that the open Bank draws).

**When the strip asks something else.** In one window the strip makes the tools row inert (`HostPanel.svelte:2740`),
and the Bank's box is a child of that row: it would stay in sight, dead, while the strip waits for its answer. With the
Bank open the mouse can't raise one (the backdrop), but a key still can (↩ Put back's question when a card went, for
one: `askcancel`, `Play.svelte:8009`). So **the Bank closes when the strip asks in one window** (`asking && !dual`, the bindable of B.2, handed to
`ToolLauncher`). A question of its own that was open goes with it, as its Cancel. With an audience window the tools row
is never inert and the Bank stays.

**What a give tells the host**: a toast with the step's words for 3 seconds, every time, exactly as a token dragged
from plate to plate does (`if (said) toast(said, 3000)`, `Play.svelte:5016-5020`; `giveTo`, `hostops.ts:1072-1082`). So
a click, a drop on a name and a drop on a plate all say the same. In one window it is the step's quiet words
(`stepText(step, true)`). A refusal's toast says why instead.

### C.6 Keys

- **Shift+B**: open the Bank, again to close it. B and K still cover the stage. **Shift+B covers the stage today**,
  because `case 'b'` takes no notice of Shift (`Play.svelte:7075-7078`); after this B and K do (and Shift+K, as now).
  It is a Shift key because no plain letter is free in every round but Z (question 4).
- **The number keys are not the Bank's.** With it open they do what they always do. The names are picked with the
  mouse, or with Tab and Space.
- **Tab** goes from 🏦 into the box: Find, How many, the names, then the tokens in order. Space or Enter on a name
  reached with Tab picks them or lets them go; on a token it gives (the plain press: a held one of a kind asks). Tab
  out of the box closes it, as every tools box (`leave`, `ToolLauncher.svelte:199`).
- **Enter in Find** with one token left presses it. With several, nothing: keep typing.
- **Esc** closes the Bank and does nothing else (the window's capture handler, `ToolLauncher.svelte:259-270`). With a
  question open in it, Esc is the question's Cancel first: that handler closes the box before the question hears the
  key, so it must put `bank.ask` away first and stop there when there is one.
- **Shift+click**: move a held one of a kind without asking. Mouse only, as in part A.
- So the whole thing from the keyboard, for the player selected: `Shift+B`, Tab (Find), `mar`, Enter. In a game of 12
  tokens or fewer there is no Find: Tab on to the token.
- While the go-on check is open, Shift+B does nothing.

### C.7 Touch

- No drag, no Shift. Tap the names, then tap a token. A held one of a kind always asks. (A masked 🔒 one someone else
  has can't be moved from the Bank by touch: its player's card in 👥 Players does it.)
- The box's buttons and fields are already at least 32px tall on a touch screen (`.menu` rule,
  `ToolLauncher.svelte:702-706`); the token chips and the names are buttons, so they get it too.
- The row's hint reads `tap who gets it`. ▾ is a tap. Nothing in the Bank needs a long press.

### C.8 One window

The Bank is in the panel, so it is on stream. It reads everything through the panel's viewer
(`panelViewer(!dual)`, `statSeenBy`, `maskedTokenLabel`; never `audience` directly: `visibility.guard.test.ts`).

**A 🔒 player token (host only, or holder only) is `🔒 Token 2`**, numbered as on the players' cards. All of them sit in
one group, **🔒 Kept off stream**, whatever their kind. Their chips are identical: no picture, no count, no holder, no
"not held", no ▾, no max in the tooltip, and one tooltip for all. So the list says nothing of which is one of a kind,
who has it, or whether anyone does. Giving one works blind, and its words are the same whatever it is:

| Masked 🔒 token | What happens | What is said |
| --- | --- | --- |
| Plain click, one picked, it can be given | `giveToken`: one step | `Ann’s tokens changed` (the step's quiet words) |
| Plain click, one picked, it can't (someone else has the one of a kind, they have it already, they are at its max, its holder is out) | nothing | **One toast for every cause:** `🔒 Token 2 wasn’t given to Ann` |
| Shift+click, one picked | As a plain click; and if it is one of a kind another player in the game holds, it moves (`moveToken`), one step | `Ann’s tokens changed`, or the same refusal toast |
| Any click, several picked | nothing | `A 🔒 token goes to one player at a time: pick one`, for every kind |
| A drop on a name or a plate | As a click for that one player (Shift at the drop: Shift+click) | the same |

- **No move question is ever asked for a masked token.** The draft took over the card's "Someone else has 🔒 Token 1:
  move it to Ann?" (`uniqueOffer`, `tokens.ts:147-148`), which tells viewers that Token 1 is one of a kind and held. A
  card's ＋ in 👥 Players asks that today; that stays as it is and is not this build's (filed below). In the Bank,
  Shift+click is the blind way to move one, and its tooltip says so on every 🔒 chip alike.
- `bankGive` makes these words itself when the token is masked: it never passes on `giveToken`'s masked reasons
  ("Someone has that token: not given", "Ann can’t take more of that"), which differ by cause.
- **Find** matches the words on the chips, so a 🔒 token is found by "Token 2" and never by its real name.
- **🫣 Peek**, at the top right of the box when there is something masked: **a toggle** (`host/Peek.svelte`,
  `mode="toggle"`: the host clicks behind it, which a held Peek can't do), off again when the Bank closes. While it is
  on, the 🔒 chips show their name, picture, holder and count where they stand (they don't jump to their groups), every
  give and question is in plain words, viewers see all of it, and the status line's ⚠ Viewers see this is lit
  (`peeks.svelte.ts`).
- **A 🔒 game token** in The game is `🔒 Token 3 •••` with − and ＋ working unseen and its 🔒 a reveal button, exactly as
  on 👥 Players' line. **This is a deliberate change to what the tools row shows:** today a 🔒 game token has no place on
  the row in one window at all (`counterChips`, `hostops.ts:1357-1358`). The chip's face still never shows one; the
  opened box now lists it masked, as the 👥 Players window (which lies in the panel in one window) already does.
- **A prize viewers haven't seen is not listed.** This is the standing rule, not a choice: the panel never names a
  prize before viewers can see it (`GiveRow.svelte:4-5`). In one window, with Peek off, a token is held back when all
  of these are so:
  - some item on a tile's slide gives it (`givesOf(game, f.id)` is not empty), covered or not, the tile played or not;
  - it is not a plain count (`!chipAtZero(f)`): 🎟 Tickets is on every plate and card at 0 from the start, so a card
    that gives Tickets hides nothing by its name;
  - no player holds one, and none of it has been given as a prize this show (`session.prizes`).

  Such tokens are one line at the foot of the list, `＋ Prizes not out yet` (no number), and 🫣 Peek lists them. Once
  someone holds one it is listed like any other. This holds back a little too much (a prize shown on its tile and not
  given, a thing that is also a shop's ware), never too little; 💠 Give is the way to hand a prize over while its tile
  is open.
- With an audience window (two windows) nothing is masked: the host's eyes. A 🔒 token has 🔒 after its name.
- The names row shows who is picked for a give. Nothing secret, and nothing the show reads.
- The glow on a plate while a token is dragged over it is on stream, as today.

### C.9 Many tokens, many players

- The box is the wide tools box: 380px, and 600px in one window under the stage (`.menu.wide.roomy`). It scrolls
  inside, with the fade at its foot (`use:scrollMore`).
- A chip is one button of about 110 to 170px (picture 20px, a name cut at 16 characters with "…", the small words
  after it), so 3 to 5 fit on a line. Groups keep a game of 40 tokens readable.
- **Find a token** shows when there are more than 12 tokens in the box. It filters every group as you type and hides
  the empty ones. Nothing left: `No token called “xyz”`.
- 20 players: the names row wraps onto two or three lines. Each name is cut at 10 characters, with its whole name in
  the tooltip.

### C.10 The same Bank in 👥 Players

At the top of 👥 Players, where 🏦 The game and Convert are now (`PlayersTools.svelte`):

- 🏦 The game stays as it is, one line, always there.
- Under it, one folded line: **▸ 🏦 Bank: give a token (14)**. Opened, it is the Bank's top row, Find and the players'
  groups: the same component (`home="players"`), without The game a second time. Whether it is open is remembered **on
  this computer, from show to show** (`RememberedFold`, `src/lib/fold.svelte.ts`, in `localStorage`: no saved game
  field), closed to begin with, so the players' rows keep their room.
- Its names row starts from the panel's selection when 👥 Players opens, as Convert's does, and is its own.
- A token dropped on a player's **card** gives it to them. A click works as on the tools row. Its questions are asked
  under its top row; a drop's on the card.
- Opening 👥 Players closes the tools row's Bank box (one Bank on screen at a time).
- ＋ Token… on each card stays.

### C.11 What stays as it is

- Every token verb and its words: the one token menu, ＋ / − on a card, ＋ Token…, ▶ Spend never asking, Convert,
  plate-to-plate drags, a player's menu, 💠 Give, the plates' right-click menus.
- The game's tokens still never go to a player, and Gold given to a player still never comes out of a Pot.
- Shops and their stock. Phones. The audience window. The 🕘 history and Ctrl+Z.
- The panel's selection, and every job of the number keys.
- The model and every save: the Bank is a view over `statFields`, `Session.madeUp` and the counts in `Session.stats`.
  What is open, picked, typed in Find or set in How many is this window's only and is never saved.
- 👥 Players stays a modal window. Every tools box still closes on a click outside it.
- The chip's face and `data-counter-chip` in a game with game tokens.

### C.12 The words

**The chip.** `🏦 Bank ▾` (no game token to show). Tooltip:
`🏦 Bank (Shift+B): every token. Pick who gets one there, then click it. Pot 500, Boss: HP 40` (the last part as
today, left out when there is none).

**The box.**

| Where | Words |
| --- | --- |
| Title (and `aria-label`) | `🏦 Bank` |
| Top row | `Give` [1] `to:` [names] |
| How many, `aria-label` | `How many to give` |
| A name, not picked: tooltip | `Ann gets it too` |
| A name, picked: tooltip | `Ann gets it (click to leave them out)` |
| Nobody picked, mouse | `click who gets it, or drag a token onto a name` |
| Nobody picked, touch | `tap who gets it` |
| Find, placeholder and label | `Find a token` |
| Find, nothing left | `No token called “xyz”` |
| Headings | `The game` · `One of a kind` · `Counts` · `Things` · `Made up tonight` · `🔒 Kept off stream` |
| After a one of a kind | `· Bob` / `· not held` / `· Bob (out)` |
| After any other | `· 7 held` (nothing when none) |
| A token's tooltip, one picked | `Give Ann 2 🎟 Tickets (Ctrl+Z takes it back). Ann 3, Cy 1. Up to 5 each` |
| A token's tooltip, several | `Give Ann, Bob and Cy 2 🎟 Tickets each, as one step (Ctrl+Z takes it back)` |
| A held one of a kind's tooltip | `Bob has it. Click: ask to move it to Ann. Shift+click: move it without asking` |
| A token's tooltip, nobody picked | `Click who gets it first, or drag it onto a name or a plate` |
| Every 🔒 chip's tooltip (mouse) | `Kept off stream here. Click gives it. Shift+click also moves it if it is one of a kind someone else has. 🫣 Peek shows it (viewers see it too)` |
| Every 🔒 chip's tooltip (touch) | `Kept off stream here. 🫣 Peek shows it (viewers see it too)` |
| ▾, `aria-label` | `🎟 Tickets: who has it` |
| ▾ menu | heading `🎟 Tickets`; lines `Ann · 3` with `− 1` `＋ 1`; greyed `Bob (out) · 2`; or greyed `Nobody has any` |
| New token | `＋ Something new…`; tooltip `A token made up for this show only (never saved to the game)`; its ask `Name of the token (this show only)`, `Give` |
| Peek | `🫣 Peek at the 🔒 tokens`; tooltip, off: `Shows the 🔒 tokens here: this panel is on stream, so viewers see them too until you turn it off`; on: `Hide the 🔒 tokens again` |
| Prizes kept out | `＋ Prizes not out yet`; tooltip `Prizes viewers haven’t seen yet: 🫣 Peek shows them (viewers see them too)` |
| ✕ | `Close (Esc)` |
| The fold in 👥 Players | `🏦 Bank: give a token (14)` |

**Toasts** (new): `Mario is one of a kind: pick one player` · `Ann already has Mario` ·
`🔒 Token 2 wasn’t given to Ann` · `A 🔒 token goes to one player at a time: pick one` · `Click who gets it first` ·
`Cy can’t carry any more Tickets (at most 5): Ann and Bob got theirs` · `This game has no tokens`.
Kept from today: `Ann can’t carry any more Tickets (at most 5)`, `Bob has Mario: not given`.
And every give's own step, as a plate drag toasts it.

**Teams.** When each player is a team (`teams` in `ToolLauncher.svelte:111`: phone buzzers with teams on), the words
that say "player" say "team": `pick one team`, `one team at a time`. The names are the teams' already; everything else
names nobody's kind.

**Steps** (new): `🎟 Tickets +2: Ann, Bob and Cy` · `Ann and Bob get Sticker`. Kept: `Ann: Tickets +2`,
`Bob gives Mario to Ann`, and in one window for a 🔒 token `Ann’s tokens changed`.

**The question** (kept, never for a masked token): `Bob has Mario: move to Ann?`, Move.

### C.13 Files

| File | What |
| --- | --- |
| `src/lib/bank.ts` (new) | `bankList(game, session, viewer, { peek })`: the groups and their rows (`label`, `kind`, `holders`, `out`, `held`, `max`), from `liveGame`. **A masked row carries nothing but its label and id**, so the component can't leak by accident. Prizes not out are a flag on the list, not rows. `bankFind(rows, typed)`. |
| `src/lib/tokens.ts` | `giveMany(game, session, to, f, n, viewer, live?)`: one `logged` step for several players; who got it, who had no room. |
| `src/lib/prizes.ts` | `prizeNotOut(game, session, f)`: C.8's three conditions. |
| `src/play/rpg/hostops.ts` | `bankGive(game, session, tokenId, to, n, { viewer, oneWindow, move, teams })` → what to toast (the step's words, or why not), or the `TokenAskReq` to ask: C.5's and C.8's tables in one place, for a click and for a drop. `bankNew(…)` for ＋ Something new…. `counterChips` stays (the chip's face). |
| `src/play/host/bank.svelte.ts` (new) | `bank = $state({ open: false, ask: null as TokenAskReq \| null })`: Shift+B and a drop's question reach the box through it. |
| `src/play/host/Bank.svelte` (new) | The box's contents: top row with its own picks (started from `selected`), Find, groups, the ask line, Peek. `home: 'tools' \| 'players'`. |
| `src/play/host/GameTokens.svelte` (new) | 🏦 The game's line, moved out of `PlayersTools` unchanged, for both. |
| `src/play/host/ToolLauncher.svelte` | The chip shows with any token; it toggles `menu === 'bank'` (a `.pop` with `.menu.wide.roomy`, `role="dialog"`, `aria-label="Bank"`) in place of `counterDrop`; `data-bank-chip`; new prop `asking` (closes the Bank in one window); the backdrop's `ondragover` / `ondrop` for a Bank token over a plate. It already has `selected`. |
| `src/play/HostPanel.svelte` | A bindable `asking`: the strip is asking (B.2, C.5). Nothing else. |
| `src/play/Play.svelte` | Shift+B; `bind:asking`, handed to `ToolLauncher` and used to close B's list; `itemOver` / `itemDrop` ignore a `null` source; closing the Bank when 👥 Players opens. |
| `src/play/dragdrop.svelte.ts` | `itemDrag.now.from: string \| null`. |
| `src/play/rpg/PlayersTools.svelte` | `GameTokens`, then the folded `Bank`, then Convert. It already has `selected`. |
| `src/play/rpg/PlayerCard.svelte` | `dropToken` takes a drag from the Bank. |
| `src/play/hostkeys.ts` | See C.15. |

### C.14 Tests

**Unit.**

- `src/lib/bank.test.ts` (new): the groups and their order; a one of a kind's holder, "not held", and "(out)"; the held
  count leaves out players taken out of the game; a made-up token; **in panel eyes a 🔒 row has no kind, holder, count
  or max, and every 🔒 row looks the same**; with `peek` they are whole; `bankFind` never matches a masked token's real
  name.
- `src/lib/prizes.test.ts`: `prizeNotOut`: a prize token nobody holds is held back, on a covered picture and on an
  uncovered one, on a played tile and an unplayed one; a plain count that a card gives is never held back; held, or
  given this show, it is listed.
- `src/lib/tokens.test.ts`: `giveMany` is one step, and one Undo takes it all back; a player at the max is left out and
  named; nobody with room: no step. **A one of a kind given by the host, then its RPG pile picked up by another player
  and its prize pressed for another: refused or asked, never a second one** (C.4).
- `src/play/rpg/hostops.test.ts`: `bankGive` case by case (C.5's table), a click and a drop; `move: true` moves without
  an ask; every give returns its step's words; **masked: the same refusal words for each of the four causes, no ask
  ever, `move: true` moves with "tokens changed"**; "team" for "player" with `teams`.
- `src/play/playermenu.test.ts`, `src/lib/visibility.guard.test.ts`: still green (nothing reads `audience` directly).

**E2E**, a new `tests/e2e/bank.mjs` (written as `docs/development.md` "Writing an e2e file" says, and added to a shard
in `scripts/e2e-shard.mjs`, or its `--check` fails):

- a game with only player tokens has the 🏦 chip; it opens the Bank; Esc closes it and nothing else; a game with no
  token has no chip, and Shift+B toasts;
- Bob selected, open the Bank: Bob's name is pressed; click 🎟 Tickets: Bob has one more, one step, its toast; Ctrl+Z
  takes it back;
- pick three names, How many 2, click: each has 2 more; one Ctrl+Z takes all of it back; How many is 1 again;
- **the picks are the Bank's own:** clicking a name there leaves the panel's selection, and who viewers see answering
  during a clue, as they were; a number key with the Bank open changes the panel's selection and not the Bank's names;
- Mario not held → Ann; then Bob picked, a click asks "Ann has Mario: move to Bob?" in the Bank; Cancel changes
  nothing; Shift+click moves it with no question; the chip reads "Mario · Bob";
- two picked, click Mario: the toast, nothing given;
- drag Tickets onto a name, and onto a score plate with the box open: given, the same toast; onto the stage elsewhere:
  nothing;
- **with the Bank open, a click on ✔ (and on a score plate) closes the Bank and does nothing else; the next click does
  its job**;
- Shift+B, Tab to a token, Enter: given, nobody awarded;
- ▾ on Tickets: the holders' lines; ＋ 1 on Ann's line gives her one; a player taken out of the game is a greyed line;
- ＋ Something new…: a name typed, given to the picked players, listed under Made up tonight;
- **one window:** a 🔒 token's name, its picture's file name, its count and its holder's name are nowhere in the Bank's
  text, titles or attributes; its group is 🔒 Kept off stream; a give's toast and the 🕘 history say "tokens changed";
  a 🔒 one of a kind someone else has: a plain click toasts "wasn’t given" and asks nothing, Shift+click moves it;
  a 🔒 game token is "🔒 Token 3 •••" in The game and not on the chip's face; a prize token nobody holds is not in the
  list by name or picture, only "＋ Prizes not out yet"; Peek on shows all of these and lights ⚠ Viewers see this, off
  hides them again, and closing the Bank turns it off; the box lies inside `.panel` and the stage's size is unchanged;
- **one window, a strip question** raised by a key with the Bank open (↩ Put back on a tile whose card went, or
  whichever the builder finds simplest to raise): the Bank is gone and the strip takes its answer;
- 14 tokens: Find shows; typing narrows it; Enter with one left gives it;
- 👥 Players: the fold opens to the same list; a token dragged onto a card is given; the tools box is closed.

**E2E to change.** `tests/e2e/counters.mjs` and `tests/e2e/hostlayout.mjs` click `[data-counter-chip]` and pick
− 1 / ＋ 1 / ✎ Set… from a menu: they press the box's − and ＋ and type in its value box instead. `hostlayout.mjs` and
`hostnarrow.mjs` measure the tools row, which now has 🏦 in more games, and mid-show in one case (C.3): check their
sample games. `touchsize.mjs`: the Bank's chips and names are 32px.

### C.15 Docs and changelog

- `hostkeys.ts`: a new row `['Shift+B', '🏦 Bank: every token. Click who gets one (their names there: they start as who is selected), then click a token; with several picked each gets it, as one step. Drag a token onto a name or a score plate. A one of a kind someone else has asks before it moves (Shift+click: at once). In one window a 🔒 token is “🔒 Token 2”: 🫣 Peek shows them']`.
  The row "🏦 on the tools row" (about `:206`) becomes: `'The 🏦 Bank: the game’s own tokens (− 1, ＋ 1, their value, 👁 Show on the plates) and every token the players can hold. 👥 Players has it too'`.
  The cover's row says B and K (not Shift+B).
- `docs/keyboard-shortcuts.md`: the same two rows.
- `docs/SPEC.md`: the 🏦 chip's sentence in the plates section (about `:2760-2768`) rewritten for the Bank, and a short
  "The 🏦 Bank" paragraph beside it (what it lists, its own picks, how a give works, one window); §6.2's list of what
  the panel masks gains the Bank, the 🔒 game token's masked line on the tools row, and the prizes not out.
- `docs/CONSOLIDATION-SPEC.md` F.6.5 (about `:3188`): a line that the chip's menu is now the Bank's box, that it is
  every token's, and the one case in which it appears mid-show.
- Changelog:
  - `### Added`: `🏦 Bank (the 🏦 on the tools row, or Shift+B): every token in the game in one list, with who has each one-of-a-kind token and how many of the others are held. Click who gets one, then click it; with several players picked, each gets it as one step. Or drag a token onto a name or a score plate. 👥 Players has the same list at its top.`
  - `### Changed`: `The 🏦 chip opens the Bank in place of its menu: the game’s own tokens are at its top, with − and ＋ and a box to type a value in. It now shows in any game with tokens.`
  - `### Changed`: `Shift+B opens the Bank and no longer covers the stage (B and K still do).`

---

## Build steps

Each step is one commit to `main` with its changelog line under `## Unreleased`. The fast checks after each
(`npm run build`, `npm run check`, `npm test`, `npm run check:e2e`, `npm run format`); the e2e files named in a step
once it is done; `npm run gate` once at the end, in the background.

1. **A.** `prizes.ts` and `giveops.ts`, their tests, `GiveRow`'s tooltip, the keys row and docs, `prizes.mjs`.
   Title: `Give: Shift+click moves a one-of-a-kind prize without asking`.
2. **B.** The third browser check at the top of this file first. Then `plateMore` in `dragdrop.svelte.ts`,
   `ScoreBar`'s click and tooltip, `PlateMore.svelte` in Play's `tools()` snippet, HostPanel's `asking`, `counters.mjs`.
   Title: `Plates: +N opens the rest of a player’s tokens, to drag or give`.
3. **C, the logic.** `bank.ts`, `giveMany`, `bankGive`, `bankNew`, `prizeNotOut`, with their unit tests. Nothing on
   screen yet. Title: `Bank: the list of every token and its gives, in lib`.
4. **C, the box.** `GameTokens.svelte` out of `PlayersTools` (no visible change: `counters.mjs` and `convert.mjs` still
   pass), `Bank.svelte` with its picks, the chip, Shift+B, the ask line, Peek, Find, closing on `asking`.
   `counters.mjs` and `hostlayout.mjs` changed for the box. Title:
   `Bank: the 🏦 chip opens every token, to give to the players picked there`.
5. **C, drags.** The first browser check first. `itemDrag.from: null`, the names and the backdrop as drop places.
   Title: `Bank: drag a token onto a name or a score plate`.
6. **C, 👥 Players** (if question 1 says both). The fold in `PlayersTools`, `PlayerCard`'s drop.
   Title: `Players: the Bank at its top, folded`.
7. `bank.mjs`, the docs, the keys list, then the gate. Title: `E2E: bank` / `Docs: the 🏦 Bank`.

**Not in this build**, to file:

- **＋ Token… on a card lists a prize by name before viewers have seen it, in one window.** An existing leak, found
  here. Its own fix (the same `prizeNotOut` on `PlayerCard`'s `catalog`), its own commit and changelog line.
- A card's ＋ on a masked 🔒 one of a kind asks "Someone else has 🔒 Token 1: move it to Ann?" on stream, which says it
  is one of a kind and held. The Bank doesn't; whether the card should change is a question of its own.
- Shift+click on ＋ on a card's chip in 👥 Players (one line in `PlayerCard.bump`, but nobody asked for it); a touch
  drag for tokens (none exists anywhere); a long press inside 👥 Players (it is outside `<main>`, so `use:longPress`
  doesn't reach it); "+N" on a plate that can't be clicked; a Bank token dropped on an RPG screen as a pile; a shop's
  stock in the Bank; a tools box of any kind going out over the stage when the panel has under 160px for it
  (`anchored.ts`'s `minHeight`, every tools box today).

---

## Questions only the owner can settle

**1. Where does the Bank live, and does the 🏦 chip become every token's?** Your standing rule is no parallel window
and tokens under 👥 Players; your request is a window to hand tokens out on the fly. 👥 Players stops the show while it
is open, so it can't be the only door. Your choice of 2026-12-03 was "🏦 chip lists every game token always".

- **(Recommended) Both doors, one list.** The 🏦 chip opens the Bank (and Shift+B), and 👥 Players has the same list
  folded at its top. This repeats your rule for the game's tokens (on the chip, and in 👥 Players too): one list in two
  places. It widens the chip from the game's tokens to every token: it then shows in any game with a token (one more
  button on the tools row in a game with only players' tokens), and its face still reads "🏦 Pot 500".
- Only the 🏦 chip's box, widened the same way. 👥 Players stays as it is.
- Only a section in 👥 Players: I, give, Esc. The 🏦 chip stays exactly as you decided it, but this is not "on the fly".

**2. Is the Bank a list, or a real supply that runs down?** Today no token has a stock: a give makes tokens, as ＋ does,
and only "one of a kind" is limited.

- **(Recommended) A list.** Giving makes tokens. It shows who has each one of a kind and how many of the others are
  held. No change to games or saves.
- A supply for some tokens: the maker types "20 in the bank", a give takes from it, the Bank shows "12 left". A new
  saved field, an editor box, and rules for ＋, shops and rewards. A build of its own, later.

**3. Who gets a token: names picked in the Bank, or the players selected in the host panel?**

- **(Recommended) The Bank's own names.** A row of names in the Bank, starting as whoever is selected when it opens
  (as Convert's "for" row). Clicking a name there changes nothing on stream, and the number keys keep their show jobs.
- The panel's selection: one selection for everything, and 1–9 pick who gets it. But during a clue, selecting one
  player shows them to viewers as answering (with phone buzzers it takes the buzz), a selection left behind plus Enter
  awards points, and after P, in the Final's reveal, on PARTNER UP! and with 🏅 Rank open the number keys don't select
  at all.

**4. The Bank's key.**

- **(Recommended) Shift+B.** B is "be right back" and stays; Shift+B stops covering the stage (it does today, by
  accident of the code).
- No key: click 🏦, or Tab to it.
- Z, the one letter free in every round (G and J are free outside RPG rounds, E outside board games; nothing to
  remember any of them by).

## The owner's answers (2026-12-11)

1. Where the Bank lives: **both doors, one list** — the 🏦 chip (and Shift+B) opens the Bank with every token, and 👥 Players has the same list folded at its top.
2. **A list**, not a supply: giving makes tokens; no stock, no new saved field.
3. Who gets a token: **the Bank's own row of names**, starting as whoever is selected when it opens.
4. The key: **Shift+B** (B stays "be right back").

Build the recommended option everywhere.
