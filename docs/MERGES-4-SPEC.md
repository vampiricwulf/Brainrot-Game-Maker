# Merges, round 4: the build spec

**Status:** ready to build. Written 2026-12-10 from the round 4 report (`concept-merges-4.md`) and the owner's answers of
the same day, revised the same day after a review against the code (6.4 lists what that changed), and revised again for
the owner's last answers of that day (answers 8 to 11; 6.5 lists what they changed), with that revision's text read
against the code once more (6.6). No question is left open. Nothing here is built yet.

**Line numbers are those of `main` at `d2dd360d`.** The report was written at `c5ee14eb`; the four commits since then
(dice links, a board game fix) change no function this spec changes, but they moved lines in five files. Two matter to the report's own numbers:
`src/lib/model.ts` from line 3808 on is 2 lines lower than in the report, and `src/editor/Editor.svelte` is 1 line lower
from line 17 and 3 lower from line 338 (the report's `Editor.svelte:480-493` is `:483-496` now). `src/lib/roundcopy.ts` (from `:367`), `src/lib/boardgame.ts` (from `:264`) and `src/play/host/goon.ts` (from `:2323`) moved too; this spec's lines in them were read at `d2dd360d`. (`main` has since moved to `716bda27`: changelog lines, and Shared Lists joining the gate and the releases. No file under `src/` changed, so every line here still holds.) Before a step is built,
check the lines it names again: other work lands on `main` every day.

**Which text wins**, highest first:

1. The owner's answers below.
2. The standing rules in `CLAUDE.md` ("Decided: don't change these") and `docs/SPEC.md` §6.2 (one window, the stage's size).
3. This spec.
4. `docs/MERGES-3-SPEC.md`, `docs/CONSOLIDATION-SPEC.md`, `docs/GAMES-MAKER-SPEC.md` where this spec is silent.
5. The report. Where it and the code disagree, Part 6 says which was right.

**How to read it.** Part 1 says what is built and what is not. Part 2 is one table of the areas. Part 3 has one section
per area, each with the same numbered parts: 1 Today, 2 The concept and its words, 3 Model and repair, 4 Who sees what,
5 What is kept, 6 Tests, 7 Docs and changelog, 8 Build steps. Part 4 is where the areas meet (shared files, older apps,
one window, phones). Part 5 is the build order. Part 6 lists the owner's answers, the spec's own choices, where the
report and the code disagreed, what the review of this spec changed, and what the owner's last answers changed. The last
part held the questions only the owner could settle: all are answered, and it says where.

Areas have letters, used in commit notes and cross-references: **W** the Everyone wagers tile, **E** one Question editor
body, **C** a copied question, **K** the answer key, **N** a new button's clue text, **R** one random-placement rule (and,
built with it, two dice-link fixes left over from round 3: R.9), **Q** the checklist and the phone note reaching a
button's question.

## The owner's answers (2026-12-10)

1. The Jeopardy board and the Final stay **two round kinds**. No Final row, no rename, no line under the board that
   points at the Final.
2. **One Question editor body** shared by a tile, the Final, the tiebreaker and an "❓ Ask a question" button. Order:
   the button's window first (it gains the slide and card tools the others have), then the Final and the tiebreaker
   share one page, the tile editor last and **only if nothing visible changes**.
3. **A whole question** (slides, answer, notes, choices, private cards) copies between a tile, the Final and the
   tiebreaker; **not** to or from buttons. Commands: in the Question editor's own tools beside Copy slide / Paste slide,
   plus "Use as the Final's question" on a tile's menu. Each home keeps its own clock and its own typed-answers tick:
   these never travel.
4. **The answer key lists pop-up questions** (those asked by buttons). Approved in round 1 as D Q8 and never built.
5. **A newly made "Ask a question" button's question takes the Theme's clue text**, as a new tile does. Ones already
   made stay as they are.
6. **An "Everyone wagers" tile**: a board tile where everyone wagers, then play returns to the same board. Built now,
   beside the Final round, with no migration of existing games, on the existing wager, typed-answer, reveal and judging
   machinery and not a second copy of it.
7. **Daily Doubles and Partner clues share one random-placement rule in code**; nothing visible changes.

Every other sub-choice takes the report's option 1.

**The owner's last answers (2026-12-10, after the review).** They answer the three questions this spec had left for the
owner and reverse one of its own choices. Where they and the rest of this spec differ, they win.

8. **An Everyone wagers tile can give a 🎁 reward.** The tile's reward goes to **every** player judged right at the
   reveals. It is taken back when a player is judged again as wrong, and given when one is judged again as right, as one
   step with the judgment for Undo. **The Final itself still never gives one.** (This reverses the spec's first choice,
   "Rewards: none": W.2 rule 10, the hidden 🎁 chip and the hint's second line are rewritten. Which reward "the tile's"
   is, is what any tile has: its own, else its category's, else its row's, as a Daily Double's: W.2 rule 10.)
9. **📋 Paste question onto a tile that has a Type or a Value of its own changes only the question.** The tile keeps its
   Type, Value, 🎁 and marks (as the spec had it: C.2 rule 2).
10. **Both words stay:** "Copy clue" is the whole tile, "Copy question" is its parts (C.2 rule 9).
11. **Area Q is built:** the checklist and the phone note reach a button's question and the tiebreaker's cards.

---

# Part 1. What is built, and what is not

| Area | What a maker or host gets | Owner's answer |
| --- | --- | --- |
| W | A sixth choice in a tile's Type: **💰 Everyone wagers**. Picked in a show, everyone wagers in private, the question shows, each player is revealed and judged, and the board comes back. Its 🎁 reward goes to every player judged right | 6, 8 |
| E | The window behind an "❓ Ask a question" button has the same slide and card tools as a tile's editor. The tiebreaker's and a button's answer preview show the question above the answer. Under it, one editor body in place of four | 2 |
| C | 📋 Copy question and 📋 Paste question in the Question editor of a tile, the Final and the tiebreaker; "Use as the Final's question" on a tile's menu | 3 |
| K | The 🖨 Answer key lists the questions that buttons ask, and the tiebreaker's cards | 4 |
| N | A new "❓ Ask a question" button's question and answer start in the Theme's clue text | 5 |
| R | Nothing to see from the rule: one scatter rule, one pre-game placer and one set of count functions under Daily Doubles and Partner clues. Built with it, two fixes left over from round 3's last review (R.9): a round that comes in from another copy of the game rolls the same dice from its Move by as from its buttons, and brings no second token that is the same as this game's | 7; the fixes are this spec's |
| Q | The checklist checks a question button's multiple choice and 🤫 cards and the tiebreaker's cards; the note on what a game uses phones for counts them | 11 ("option 1" of the report's "Every Question in the game" (a)) |

**Not built** (each was a choice in the report, and the owner's answers or its option 1 say no):

- A Final row under a board, a board with no grid, the Final as a tile kind, a rename of either round kind, a line under
  the board naming the Final (answer 1; report part 1 (a) 1, (b) 1, (c) 1).
- Think time taking 0 for "no clock", and "Think time" or the Final's typed tick redrawn in a tile's words (report part
  1 (d) 1). The Final's page reads as it does today, field for field.
- A reward on the Final (report part 1 (e), answer 8: `docs/SPEC.md:1778` "Never the Final" stands for a Final round.
  An Everyone wagers **tile** does give its reward: answer 8, W.2 rule 10).
- "Use this style elsewhere" in a button's Question window (report merge 1 (b) 1).
- A place of its own in the editor's undo navigation for a button's question (report merge 1 (c) 1: an undo while the
  window is open shows the tab it changed, and that is all).
- Copy question or Paste question in a button's window (answer 3), and the typed tick or the clock travelling with a
  paste (answer 3; report (c) 1).
- An empty-answer warning on a button's question (report "Every Question in the game" (c) 1). The other follow-ups
  of that part are built: the answer key (K), the Theme (N), the checklist and the phone note (Q).
- 📋 Paste question onto a tiebreaker that is off, and any paste command on the tiebreaker's off page or its tab menu
  (C.2: the owner put the commands in the Question editor, which an off tiebreaker does not have).
- A "Placed at random" list, or other tile kinds placed at random (report (a) 1 under Daily Doubles and Partner clues).
- The report's side notes that are not part of an answered area: the Final's type saying it shares a Question's parts,
  the game setting for the Final's countdown that nothing sets, the answer key's Daily Double note counting empty tiles
  (`src/lib/answerkey.ts:88-90` filters by hand; `dailyDoublesPlaced`, `src/lib/model.ts:2318`, leaves empty tiles
  out), the comment at `src/lib/usage.ts:207`. File them; none is needed by a step here.

**Already true in `main`, so no step:** the Final and the board are two kinds (`src/lib/modes.ts:15-16`); a slide copies
between every home; Find and 🖼️ Media usage reach a button's question (`src/lib/usage.ts:76`, `:149`, `:210`).

---

# Part 2. The areas at a glance

| Area | Size | Saved shape | Older app | Phones (`buzzer/`) | Visible |
| --- | --- | --- | --- | --- | --- |
| W | Large | One new optional field on a tile, `wager: true`; `'playing'` allowed as a card's Goes to on such a tile. In a show's own state, one optional field (`picker`) | Plays it as a plain tile for its value (and its 🎁, as a plain tile gives it) and keeps the field; its cards come back "nobody"; its Start may make it a Daily Double until a current app opens the game; a show kept mid-tile does not resume cleanly (4.3) | No protocol, server or page change | Yes |
| E | Medium, high side | None | Nothing changes | None | The button's window; two answer previews |
| C | Small to medium | None (the clipboard is not saved) | Nothing changes | None | Yes |
| K | Small | None | Nothing changes | None | The printed sheet |
| N | Small | None | Nothing changes | None | New buttons only |
| R | Small to medium | None | Nothing changes | None | No (the rule). The two fixes of R.9: what an imported or pasted round's Move by rolls, and one token fewer in the list |
| Q | Small | None | Nothing changes | None | Checklist lines; the phone note |

No area raises `GAME_VERSION` (`src/lib/model.ts:1020`): every released app sends a file not stamped 2 through the
version-1 migration (`migrateGame`, `model.ts:2410`), which would turn every round into a board.

---

# Part 3. The areas

## Area W. The 💰 Everyone wagers tile

### W.1 Today

- A board tile has five kinds (`ClueType`, `src/lib/model.ts:466-467`): Standard, ⭐ Daily Double, 🎡 Wheel, 🎲 Dice,
  🤝 Partner clue. The tile editor's Type box lists them (`src/editor/ClueEditor.svelte:651-657`), the board page's tile
  menu has "Make it a…" (`src/editor/RoundEditor.svelte:595-601`), and the host's board badges three things
  (`markOf`, `src/play/Board.svelte:32-39`).
- One player can wager on a tile (a Daily Double). **Everyone** can wager only in a Final round, and a Final ends by
  going on to the next round (`finalNext`, `src/lib/session.ts:1751-1774`, leaves through `goToRound(currentRound + 1)`
  at `:1757` and `:1772`). So "everyone wagers on a question, then back to the same board" cannot be built.
- The Final's play is one machine: `session.phase === 'final'`, `session.finalStep` (wagers, question, answer, reveal)
  and `session.final` (`FinalState`, `model.ts:1083`), entered by `startFinal` (`session.ts:1515`), kept by round id when
  the host leaves (`stashFinal`, `:1248`; `session.finals`), judged by `finalJudge` (`:1872`) into score events tagged
  `final:<round id>` (`finalTag`, `:1449`). `currentFinal(session, game)` (`:1473-1476`) is "the current round, if it is
  a Final"; 22 places call it, and `phase === 'final'` is tested 51 times in four play files (Play.svelte 27, session.ts
  11, AudienceView.svelte 6, HostPanel.svelte 7; counted again at `d2dd360d`).
- What makes a wager private is the field it is kept in: `forViewers` (`session.ts:1660-1697`) hides the wagers and
  typed answers of `session.final` and `session.finals` and nothing else.

**The report and the code.** The report (part 1, "What is lost", and choice (e)) says the tile "can be added beside the
Final round with no migration"; the code bears that out, by the design in W.2. Its warning about a Final tile kind
("the open-tile reference set during the Final and nobody having audited its readers") is why this design keeps
`session.currentClue` empty while the tile is up. Its remark that an older app would turn an unknown tile kind into a
plain tile (`model.ts:3272`) is right, and is why the tile is a field and not a sixth `ClueType` (W.3).

### W.2 The concept and its words

**A wager tile is played by the Final's own machine, entered from a tile and left to the board.** While it is up:

- `session.phase` is `'final'`, `session.finalStep` and `session.final` are used exactly as a Final uses them, and
  `session.final.roundId` holds **the tile's id** (round ids and clue ids come from one set, `newId`, so they never
  clash). `session.currentRound` stays the board's index.
- `session.currentClue` stays **null**. No reader of the open clue (buzzers, a Daily Double, a partner clue, the tile's
  marks, the answers wall, the tile's cards, Reopen) can act on it. This replaces an audit of every `currentClue` reader.
- `currentFinal(session, game)` answers with a **view** of the tile shaped as a `FinalRound` (W.3). Every caller, the
  Final's panel, the stage's Final screens, the phones' asks, `forViewers`, the undo parts and the score tags then work
  as they do for a Final, with no second copy.
- Who picked the tile is kept **with the tile's state** (`session.final.picker`, W.3), so a close, an Undo of it and a
  ↶ Reopen all agree on who picks next.

The words a maker, a host or a viewer reads (the full list of the host panel's lines is in W.4):

| Where | Words |
| --- | --- |
| The tile editor's Type box, RoundEditor's "Make it a…" | `💰 Everyone wagers` |
| The Type box's hint | "Everyone wagers in private, then the question, then each player's answer and wager are shown. The board comes back after it" |
| The 🎁 chip's tooltip on such a tile (the chip itself reads as on any tile) | "What every player judged right also gets (tokens), with the wager they win. Blank: its category’s, else its row’s" (with the chip's own "(now the category’s: …)" ending) |
| The tile's badge in the editor grid and on the host's board | `💰`, said "everyone wagers" |
| The stage, over the category while wagers are taken | `EVERYONE WAGERS` (where a Final shows its name), then the tile's category, then "Make your wagers…" as now |
| The host panel's status line and box title | "Everyone wagers · Memes $400" |
| The phones' line | "Everyone wagers · Memes" (as "Final Jeopardy! · US Presidents") |
| The score log, the action log, a Give or Take by hand while it is up | "Memes $400" (the tile's name, as any tile's) |
| The way out at the wagers | "↩ Back to the board" (where a Final has "◀ Previous round (…)") |
| The blue button's last step, and with nobody playing | the board's usual "▦ Done ▶ board" verb (where a Final has Next: <round> ▶ or 🏆 Results ▶) |
| Wherever a Final's line says "this Final" or names the round after it | "this tile", and "back to the board" (W.4, the wording table) |
| The answer key's tag | "💰 Everyone wagers" |

Each thing the task asked about, and the rule (the default is taken by name from the Final or from a tile; "the spec's"
marks a choice of this spec, listed again in Part 6):

1. **How a tile becomes one.** The Type box, or "Make it a…" on the tile's menu. It is a Standard tile with the field
   `wager: true` (W.3). Choosing any other Type, "Standard" on the menu included, takes the field off. Start never
   places one at random, and neither Randomize lands on one (W.8 step 2).
2. **Who plays.** Everyone in the game, whatever their score; the host can untick anyone on the wager screen, as in a
   Final (`finalChoose`, `session.ts:1592`). ⚖ Classic Final and a Final's own "players with 0 or less" rule do not
   reach a tile: they are the Final's (the spec's; a board has no such rule, `ROUND_RULES.board`, `model.ts:3640`).
   - **A player at 0 or less** may wager up to the game's wager floor (`finalWagerCap = max(0, score, wagerFloor)`,
     `session.ts:1718`; `WAGER_FLOOR` 2000, `model.ts:2823`), exactly as on a Daily Double (`ddCap`, `:1386`). With the
     floor set to 0 they get the automatic 0 wager a Final gives (`fillNothingToWager`, `:1571`) and still answer.
   - **A removed player** leaves it and its reveal order, and comes back to them if put back (`removePlayer` `:471-524`
     and `restorePlayer` `:527-545` reach it by `session.phase === 'final' ? session.final : null` and its `roundId`
     alone, `:478-481`, `:518-523`, `:535-544`, with no test of the round's kind, so they hold for a tile as written).
   - **A late player** (added while the wagers are open) is ticked in, as in a Final (`finalTakeNewcomers`, `:1612`;
     its caller `catchUp`, `src/play/Play.svelte:1387-1394`, tests `isFinal(round)` today and must ask `currentFinal`).
   - **Teams** (phone teams on): each row is a team, one wager and one answer per team, as in a Final.
3. **The wager limits.** The Final's: 0 up to `finalWagerCap`; "Ignore the limit" on the wager screen as now
   (`finalWagerProblems`, `:1726`).
4. **The clock.** The tile's own Countdown, read as on any tile: blank is the game's default, 0 is none. **The game's
   default is "none" in a new game** (`defaultTimerSeconds: null`, `model.ts:2266`), so a freshly made wager tile has
   no clock, typed answers or not. With a clock, it starts when the question shows, as a Final's does. With none, no
   clock starts and the host's own ⏱️ Start (T) works as on any tile (the spec's: answer 3 says each home keeps its
   own clock, and a tile's clock can be "none"). The Final's Think time is untouched (W.4, "The clock").
5. **Typed and spoken answers.** The tile's own tick. On a wager tile the box reads "✍ Players type their answers on
   their phones" (the Final's words) and stores the tile's `everyone` field: ticked, each player types an answer (or
   picks one of the tile's choices) while the question is up; unticked, or in a show with no phone room, they answer
   out loud or on paper and the host judges at the reveals. Off by default, as a tile's tick is (answer 3: the tick is
   the home's own).
6. **The host's check before closing wagers.** The Final's, unchanged: the blue button's "Show question ▶" goes through
   the check that names who has no wager yet (`finalWaits`, `src/play/host/goon.ts:1801-1835`; `wagersLine`, `:1852`),
   and a wager over the limit blocks it until fixed or overridden.
7. **Reveal and judging order.** The Final's: lowest score first (`startFinal`, `session.ts:1540`), for each player the
   answer, then right or wrong, then the wager (`finalRevealNow`, `:1813`); a judgment can be changed and the earlier
   one is taken back (`finalJudge`, `:1880-1881`). No answers wall and no Judge all: reveals are one by one.
8. **What the tile's value does.** It is the number on the tile's face and nothing else, as a Daily Double's. The wager
   is what is won or lost. (At Value 0 with no face of its own, the face is its 🎁 reward, as on any tile: `tilePrize`,
   `src/lib/session.ts:2092`, and the tile is then named "Memes 🎁 Mario" wherever its name is said.)
9. **Misses.** The board's own Misses rule decides whether a wrong answer loses the wager, as it does for a Daily Double
   on that board (`finalJudge` reads `missesFree(game, session.currentRound)`, `session.ts:1885`, which is the board
   while a tile is up; no change).
10. **Rewards (the owner's answer 8).** The tile's 🎁 reward goes to **every** player judged right at the reveals: one
    each, beside the wager they win, also on a wager of 0.
    - **Which reward.** The one any tile has (`tileReward`, `src/lib/session.ts:2083`, by `clueOnRight`,
      `src/lib/model.ts:2299`): the tile's own, else its category's, else its row's; none when the tile's own says None.
      Exactly what a Daily Double on that tile gives: neither function tests the tile's Type.
    - **Judged again.** A player judged again as wrong loses it; one judged again as right is given it. It is part of
      the judgment's own step: one Undo takes the points and the reward back together, and a Redo gives both again.
    - **A wrong answer** never gives or takes one, whatever the board's Misses rule says.
    - **One of a kind** goes to the first player judged right who can take it (the reveals go lowest score first); the
      others' ✔ says "Ann has Mario: not given", as ✔ Judge all on an Everyone answers tile does. If Ann is then judged
      wrong she loses it, and nobody is handed it by that: ✔ Right pressed again on another right player gives it to
      them (a judgment given again is judged afresh). A token at its max is left out for that player, as on any tile.
    - **The editor** shows the 🎁 chip on a wager tile as on any tile; only its tooltip says who gets it (the table
      above). The Type hint has no second line.
    - **A Final round still never gives a reward** (`docs/SPEC.md:1778`): the giving is tied to the tile, W.4 "The 🎁
      reward".
11. **Turn order and the pick afterwards.** Who picked the tile is noted as this play of it opens (the picker
    then, or nobody) and kept with its state for an Undo of its close and a ↶ Reopen. Left unplayed, or put back on the
    board and picked again, whoever picks it then picked it. When it closes, `pickerAfterClose(game, session, false)`
    (`src/lib/picker.ts:91-104`) names who picks next: in a seat-order round the seat after whoever picked it; in an
    alternating round the same (as when nobody got a tile right); in the other policies the picker stays. A right
    answer on a wager tile never takes the pick (the spec's: several players can be right at once). **Closing it a
    second time** (after an Undo of the close, or a ↶ Reopen) gives the pick to the same seat as the first close did:
    the kept note says who picked it, not the picker of the moment.
12. **Undo.** Each step on from the wagers is a step (`step:<id>`), who plays, the order and the wagers are parts
    (`final:<id>`), a judgment is a score step: all as the Final (`capture`, `src/lib/toolset.ts:1101-1118`). Closing
    the tile is one step, also when nobody played it; undoing it puts the tile back on the board and opens it again at
    the step it was closed at (W.4).
13. **Leaving and resuming.** While a tile is up the host panel has no round bar and no Next or Previous round, as in
    a Final past its title card (`RoundNav` is mounted only on a board, an RPG, a board game, a slides round or a
    Final's title card, `src/play/HostPanel.svelte:2632-2636`). So there are three ways out, and one that only an edit
    can cause:
    - **At the wagers: "↩ Back to the board".** In the box's foot and on the stage's menu, where a Final has
      "◀ Previous round (…)" (`FinalControls.svelte:527-528`, `:955-958`), and shown in a game's first round too. The
      tile is left **unplayed**; who plays and the wagers are kept; who picked it is forgotten (whoever picks it next
      picked it). Picking it again goes on from the wager screen (phones stay locked out of wagering once the question
      was seen, `phonesLocked`, as after a trip away from a Final). **At the question and at the answer there is no
      such button, as a Final has none there:** Ctrl+Z goes back one step at a time to the wagers (each step on is an
      undoable step), and "↩ Back to the board" is there again.
    - **At the wagers with nobody ticked:** the blue button reads "▦ Done ▶ board" and closes the tile as **played**
      (a Final is gone past the same way). "↩ Back to the board" is the way to keep it.
    - **From the reveals on:** the blue button's last step, or "Finish now…" (`FinalControls.svelte:344-360`), closes
      it as **played**. There is no other way out there.
    - **Resume with my edits, when the edit took the tile away** (deleted, its board gone, or no longer a wager tile):
      the round now in that place is entered as any round is, and the tile's state is put away under its id. A tile
      that still exists is as the board has it (unplayed); points its reveals gave stay in the score log.

    ↶ Reopen, an Undo of the close, or picking it after "↩ Put back on the board" opens it **at the step it was closed
    at**: the reveals for a tile that reached them (anyone can be judged again; it never takes wagers twice, as a Final
    does not), the wager screen for one closed with nobody playing.
14. **The board after it.** The tile is used, as any played tile; the round is complete when its last tile is
    (`roundComplete`, `session.ts:1196`). The board's intro, its 🏅 Rank and its big number are as on any board. While
    the tile is up they are off, as in a Final (`src/play/host/rankops.ts:26`; `src/lib/toolset.ts:514-515`).
15. **Combinations it refuses.** A tile has one Type, so a wager tile is never also a Daily Double, a partner clue, a
    wheel or a dice tile. "No answer" is not offered on it (a wager needs something to be right about). 🚫 No Pass is
    shown ticked and fixed, in the tile's editor and on the tile's menu, as on the Final's page. "🤝 Make them normal
    clues" tonight does not touch it.
16. **Its 🤫 cards.** They go to "everyone playing" or "nobody", as a Final's, and last until the tile closes (W.3, W.4).
17. **Sounds.** Picking it plays the tile-open sound. When a clock starts with the question, the think music plays
    with it and stops at the answer, as in a Final (the same cue, `finalThink`). **With no clock there is no think
    music** (the spec's: the music is the clock's, and a tile's question is otherwise silent as any tile's); a clock
    the host starts by hand later starts no music either.

### W.3 Model and repair

```ts
// src/lib/model.ts, in Clue (after `everyone`'s doc, :721-747)
/** 💰 Everyone wagers: on a Standard tile, it plays as a Final does (private wagers, the question, reveals player by
 *  player) and closes back to its board. Only `true` is kept. */
wager?: true;

// src/lib/model.ts, in FinalState (:1083)
/** A 💰 wager tile's only: who picked it as this play of it opened (null: nobody was picking). Kept for an Undo of its
 *  close and a ↶ Reopen; left unplayed, or put back and picked again, whoever picks it then. */
picker?: Id | null;
```

- `isWagerTile(clue)`: `clue.type === 'standard' && clue.wager === true`. Exported from `model.ts`. **It does not test
  Empty**: an Empty tile is never picked, and the places that draw a badge or list a tile test `!clue.empty` beside it,
  as they do for a Daily Double. (With an Empty test inside, a wager tile marked Empty would have its "everyone
  playing" cards repaired to nobody at every load, though Empty keeps a tile's cards.)
- `ClueType` and `CLUE_TYPES` do **not** change. A sixth type would be rewritten to `'standard'` by every older app as it
  loads (`model.ts:3272`) and lost at its next autosave. A field it does not know is kept: the clue loop of `repairGame`
  (`model.ts:3267-3285`) deletes no unknown key, and `copyClue` (`src/lib/ops.ts:110`) clones whole.
- **Repair** (`repairGame`, in the clue loop, right after the type line at `:3272` and **before** `repairPartner` at
  `:3276`, which is where a tile's cards are repaired):

  ```ts
  if (cl.wager !== undefined) {
    if (cl.wager !== true) delete cl.wager;
    // Only an app that doesn't know the field changes the Type under it (its Start or 🔀 Randomize, or its Type box):
    // the tile is a wager tile again.
    else if (cl.type !== 'standard') cl.type = 'standard';
  }
  ```

  The second line is the spec's choice (6.2, 14), for what 4.3 describes: an older app's Start can make a wager tile
  a Daily Double or a partner clue in the saved game. The current app's own Type change deletes the field
  (`setClueType`, below), so `wager: true` beside another type can only come from an app that does not know it.
- **Cards.** A wager tile's card may go to `'playing'` or `'nobody'`. `repairPartner(cl, ids)` (`model.ts:3065`) calls
  `repairCards(cl, CARD_TO, ids)` for every tile today; it passes `isWagerTile(cl) ? FINAL_CARD_TO : CARD_TO` (the
  comment at `:3010` says "No 'playing' on a tile: it's a Final's"; it gains "or a wager tile's"). A card of a wager
  tile with any other target is repaired to `'nobody'`, and a `'playing'` card on a tile that is not one is too.
- `setClueType` (`ops.ts:321-347`) gains the sixth choice as an option of its own (`{ wager?: boolean }`): on, it sets
  `type = 'standard'`, `wager = true`, and sets every card whose target the tile lacks to `'nobody'`; off (any other
  Type), it deletes `wager` and sets `'playing'` cards to `'nobody'`. `newClue` has none.
- **`clearClue` (`ops.ts:243-251`) is not changed.** It keeps a tile's type and its cards today (a Daily Double stays
  one after ⌫ Clear clue and after a text import, `src/lib/clueimport.ts:163-171`), so a cleared wager tile stays a
  wager tile, with its cards emptied and still going to "everyone playing".
- `noPassFixed` (`ops.ts:296-301`) gains a line for it, before the ✍ one: "everyone plays an Everyone wagers tile".
  The tile's editor and the tile's menu both read it (`RoundEditor.svelte:650-659`), so No Pass is fixed in both, and
  `noPassBadge` draws no 🚫 on it.
- **Kept but unused on a wager tile:** `noAnswer`, `mustPlay` (they come back if the Type changes back). **`onRight`
  is used** (rule 10): `setClueType` leaves it alone both ways, so a tile's reward stays through a change of Type.
- **The view.** `wagerView(game, round, cat, clue): FinalRound`, in `session.ts` beside `currentFinal`, one object per
  clue (a `WeakMap`, so its identity is stable for Svelte; a plain object whose fields are getters, so what reads it
  follows the clue's own fields), never saved, never put in `game.rounds`:

  | `FinalRound` field | The view's value |
  | --- | --- |
  | `id` | the clue's id |
  | `mode` | `'final'` |
  | `name` | `'Everyone wagers'` |
  | `category` | `categoryLabel(cat)` |
  | `questionSlide`, `extraSlides`, `answerSlide`, `cards`, `choices`, `hostNotes` | the clue's own, by reference (getters) |
  | `phoneAnswersOff` | `!clue.everyone` |
  | `timerSeconds` | the tile's clock in whole seconds, 0 for none. **No code may read it with the Final's `\|\| 30`:** the four places that do go through `finalClock` (W.4, "The clock") |
  | `nonPositive` | `'play'` |
  | `missesFree`, `plates` | left out (the board's rules apply by `currentRound`) |

- `currentFinal(session, game)` becomes: the current round if it is a Final (as now); else, when `phase === 'final'`,
  the current round is a board and one of its tiles has the id `session.final?.roundId` and `isWagerTile`, that tile's
  view; else undefined.
- `wagerTile(session, game)`: the same test, giving `{ ref, round, cat, clue }` or undefined. For the places that
  must tell a tile from a Final (W.4).
- `wagerTitle(game, ref)`: `` `Everyone wagers · ${clueName(game, ref)}` ``, the panel's name for it.
- **Play state after it closes:** `session.finals[<clue id>] = { state, step }`, as `stashFinal` writes for a Final
  (it is exported for the tile's functions), and `session.used[<clue id>] = true`. `session.final` is left pointing
  at the state, as after a Final; nothing reads it as a tile's while the phase is not `'final'`. Score events keep
  `clueId = 'final:<clue id>'` (`followFinals`, `:362-377`, finds the state by its tag). By that tag alone no 🎁 reward
  would attach (`rewardDue` looks a tile up by the plain clue id, `session.ts:2059`): the tile's reward is given through
  the tag on purpose, W.4 "The 🎁 reward". The reward given is on the judgment's score event (`ScoreEvent.gain`), so
  nothing about it is kept in the tile's state.
- **`tilePoints(e, clueId)`**, new in `session.ts`: `e.clueId === clueId || e.toolTile === clueId || e.clueId ===
  finalTag(clueId)`. The board's readers of "the points this tile gave" use it (W.4, "Points by tile"), so a played
  wager tile is not read as "No points given".

### W.4 Who sees what

**Editor.** `ClueEditor.svelte`: the Type box's sixth entry (`:651-657`, `TYPE_WORDS` `:112-118`, `setType` `:125-139`;
the box's own value for it is `'wager'`, which is not a `ClueType`). On a wager tile: the ✍ tick is shown (today only
on Standard, `:726`) with the Final's words; No Pass is ticked and disabled by `noPassFixed` (`:729-742`); No answer
(`:714-725`) is hidden; **the 🎁 chip (`:758-780`) stays** (its test, "the game has a token each player holds, and
the tile is not Empty nor a wheel or dice tile with nothing to ask", is already true of a wager tile, so nothing hides
or shows it: only its `title`, `:771-773`, reads W.2's words on a wager tile; its label, its `aria-label` and the window
it opens are any tile's); Value, Countdown, Tile shows and Empty stay; the choices editor
shows while ✍ is ticked (`:831-834`, with `final` set so it has no Judge all words); a card's Goes to list is
`FINAL_GOES_TO` (`src/lib/partner.ts:291`; `goesList`, `ClueEditor.svelte:175`) and a new card starts at `'playing'`
(`:212`).

A wager tile is `type: 'standard'` and may have `everyone: true`, so **every reader of a Standard tile's type or ✍
tick is checked**. Those that would mislabel it, and what each does:

| Place | Today | For a wager tile |
| --- | --- | --- |
| `RoundEditor.svelte:595-601` `KINDS` | five entries keyed by `ClueType` | each entry gains `wager?: true`; the sixth is `{ type: 'standard', wager: true, label: '💰 Everyone wagers', words: 'an Everyone wagers tile' }` |
| `:607-624` `makeKind(p, type)` | runs only `if (clue.type !== type)` | takes the entry; runs when the type **or** `isWagerTile(clue)` differs, so "Standard" on a wager tile takes the field off and "💰 Everyone wagers" on a Standard tile puts it on |
| `:637` the ticks | `clue.type === k.type` | `clue.type === k.type && isWagerTile(clue) === !!k.wager`: one tick, never Standard beside 💰 |
| `:638-649` the menu's "✍ Everyone answers" | enabled on any Standard tile | on a wager tile the line reads "✍ Players type their answers", its hint "On their phones, while the question is up", its steps "Typed answers on for Memes $400" and "Typed answers off for Memes $400" |
| `:650-659` the menu's 🚫 No Pass | by `noPassFixed` | ticked and greyed, by `noPassFixed`'s new line (W.3) |
| `:1319`, `:1376` the grid's ✍ badge | `everyone && standard && !empty` | not on a wager tile. Its one badge is `💰` (title "Everyone wagers"), drawn with the other kinds' at `:1372-1375` |
| `src/play/Board.svelte:32-39` `markOf` | ⭐, 🤝, then ✍ for `everyone && standard` | `💰` "everyone wagers" tested before the ✍ line (same `hostMarks` rule, so never on a board that viewers see) |
| `src/lib/answerkey.ts:62-71` `clueTags` | "✍ Everyone answers" for any `everyone` | "💰 Everyone wagers" (and "· typed answers" when ✍ is ticked) in its place |
| `src/lib/validate.ts:772-776` `boardChoiceProblems` | a ✍ Standard tile's choices, with the Judge-all lines | skips it; its choices are checked by `finalChoiceProblems`' rules (`:851`) under the tile's name. **Those lines are `hushed`** to "A tile in <round> …" for viewers, as a tile's card lines are (`quietTile`, `:722`, `:749`): the checklist is on stream in one window before the game, and "the reveals won't say whose pick is right" beside a tile's name would tell viewers which tile it is |
| `validate.ts:718-751` `partnerProblems` (any tile's 🤫 cards) | named by the tile, hushed for viewers | unchanged, and right: a wager tile's card lines go through it and are hushed already |
| `validate.ts:796` `rewardProblems` | every tile's 🎁 that is not Empty (`:821`), and its row's and category's | **unchanged, and right** (answer 8): a wager tile's reward is checked as any tile's, and its three lines name the round, never the tile. A test pins it |
| `RoundEditor.svelte:1329` (the grid's 🎁 words on a tile), `:1047` (a row's), `:1291` (a category's) | by `tileReward` | unchanged, and right: the tile shows the reward it will give |
| `validate.ts:124-137` `phoneUses`, `src/lib/find.ts:119` | by `everyone && standard` | unchanged, and right: its choices are used while ✍ is ticked |

The checklist also says a wager tile has an empty question or answer, as for any tile (that line says nothing of its
kind).

**Host panel.** `FinalControls.svelte` is mounted as now (`src/play/HostPanel.svelte:2247-2249`, under
`phase === 'final'`) and reads the view (`:133`); the status line's bold name is drawn at `HostPanel.svelte:1758`. A
tile differs from a Final in its exits, its clock, its cards' "until", and **its words**. The rule for the words:
**each line below branches on `wagerTile(session, game)`; the Final's own string is not reworded** (tests pin them:
`tests/e2e/hosting.mjs:827`, `src/play/flow.test.ts:366`, `:382`). In one window all of this is on stream, so a
mid-board tile must never say "Final" or name the next round.

| Place | A Final says | A wager tile says |
| --- | --- | --- |
| `HostPanel.svelte:1758`; `FinalControls.svelte:134` (`title`); `Play.svelte:5852` (the moment's heading) | `finalName(round)` | `wagerTitle(game, ref)`: "Everyone wagers · Memes $400" |
| `FinalControls.svelte:508`, `:513`, `:572`; `src/play/playermenu.ts:367`; `Play.svelte:6184` | "Sits out this Final", "Plays this Final", "… sits out this Final", "isn't playing <its name>" | "this tile" in each |
| `FinalControls.svelte:543` | "Nobody is playing this Final: tick a player to play it, or go on." | "Nobody is playing this tile: tick a player to play it, or go back to the board." |
| `:681` | "Unticked (as each Final starts), …" | "Unticked (as the tile opens), …" |
| `:527-528`, `:955-958` | "◀ Previous round (…)", only when a round comes before | "↩ Back to the board", always (title: "Who plays and the wagers entered so far are kept. The tile stays on the board") |
| `:494` `goOn`, used at `:530` and `:979` | "then Next: <round> ▶", "Ends the Final with N still to judge: it asks first, then …" | "then back to the board", "Closes the tile with N still to judge: it asks first, then back to the board" |
| `:973`; `Play.svelte:4415-4416` (its screen-reader twin) | "Everyone is judged: press N again … to go on to <round>" or "for the 🏆 Results" | "… to go back to the board" |
| `Play.svelte:7107-7109` | "Nobody plays this Final: press N again to go on to <round> …" | "Nobody plays this tile: press N again to go back to the board (or click ▦ Done ▶ board)" |
| `:987`; `src/play/host/TileCards.svelte:82`, `:199-200`; `src/play/HostInfo.svelte:351` | "This Final's 🤫 cards …", "until the Final ends" | "This tile's 🤫 cards", "until the tile closes" (TileCards' own words for a tile) |
| `TileCards.svelte:104` (a sent card's said name) | `finalName(final)` | the tile's name, `clueName` |
| `src/play/host/goon.ts:588` | the next round's verb, titled "Nobody plays this Final: on past it" | the board's "▦ Done ▶ board" verb, titled "Nobody plays this tile: back to the board" |
| `goon.ts:570` `finishVerb` (used at `:588`, `:602`) | `onVerb`: Next: <round> ▶ or 🏆 Results ▶ | the board's "▦ Done ▶ board" verb |
| `goon.ts:1171` (the check before Show question ▶) | "The Final's <card> hasn't gone to … yet." | "The tile's <card> hasn't gone to … yet." |
| `src/play/host/rankops.ts:26` | "A Final has no placement points: its wagers decide" | "An Everyone wagers tile has no placement points: its wagers decide" |
| `src/lib/toolset.ts:1750`, `:1771` (History) | "Final answer shown", "Final answer hidden" | "Answer shown", "Answer hidden" (`revealStep` gains the game as an argument to tell) |
| `Play.svelte:1625-1628` (a Give or Take by hand) | reason `finalName(f)` | reason `clueName(game, ref)`, as `finalJudge`'s |
| `FinalControls.svelte:904-913` (a reveal row's ✔ Right) | `title` "Enter or C: Ann is right" on the spotlit row only (`VERBS.right`, `src/play/host/verbs.ts:166`); `aria-label` "✔ Right: Ann" | while the tile's reward is due to that player, the title ends " · also gives 🎟 1" (on a row not spotlit it is "Also gives 🎟 1") and the `aria-label` ends ", also gives 🎟 1". The button's own words and its width do not change. The words are `rewardText`'s, in the panel's eyes ("The 🎁 reward", below) |
| `src/play/host/ToolLauncher.svelte:187` (🤫 Cards' tooltip, on the tools row all show long) | "(one of your 🤫 Cards, one made on a question, or a quick one)": reworded for every moment, as the board under a wager tile shows it too | the same |

Checked and left alone, because a tile never reaches them: `FinalControls.svelte:654` and `:666` (Classic Final and
"this Final's rules": the view says everyone plays); `Play.svelte:638` (it needs a Final round whose id is the
state's; a tile's state has a clue's id); `src/play/host/CardsOut.svelte:113` (a tile's card is sent `until: 'tile'`).
Left alone because they name the Final as a thing, whatever is up: the ⌨ Keys list's group "Final"
(`src/play/hostkeys.ts:28`, `:322`), 🤫 Send a card…'s help lines (`CardSend.svelte:646-693`), ⚖ Rules, the What moved
notes. **W step 3 starts by searching `src/play`, `src/lib/toolset.ts`, `src/lib/buzz.ts` and `goon.ts` again for
"Final" in a string and for `finalName(`, `onVerb(` and `currentRound + 1`, and adds a row for any hit not here**; the
e2e check in W.6 ("never says Final") is what catches a miss.

`TileCards` (`FinalControls.svelte:951`) sends with `until: 'tile'` for a tile (`TileCards.svelte:80` picks `'round'`
for a Final).

**Stage and audience.** `AudienceView.svelte` draws the Final's screens from `currentFinal` (`:202`): the label
(`:219`, `finalName(view)` gives EVERYONE WAGERS), the category slide (`:204`), the question, the answer, the reveals
(`:1163-1215`). No new screen. No title card (a tile has no intro; `session.intro` is not set by the tile's open). The
stage keeps its size: nothing is added around it.

**Phones.** No change in `buzzer/` (Part 4.4). The app sends what it sends for a Final, by the view.

**One window.** Wagers stay private by the field they are in (`forViewers`); the wager screen in the host panel is the
Final's, which already masks every wager and typed answer in one window. Three things to add: the `💰` badge follows
`hostMarks` (never on a board on stream), the panel's words follow the table above, and the checklist's lines about a
wager tile name it as any tile's lines do. A test pins the first rule of all: `forViewers` of a session with a wager
tile up hides its wagers and unshown answers. The tile's 🎁 reward adds no secret of its own: every place that says it
speaks in its viewer's words already ("The 🎁 reward", below).

**Every place the Final's code assumes a round, and what a tile does there.** A real Final behaves exactly as today in
each row (the unit tests in W.6 pin that).

| Place | Today | For a tile |
| --- | --- | --- |
| `finalNextStep` (`src/lib/toolset.ts:1760-1766`), the one caller of `finalNext` | at the wagers with nobody playing (`skip`, `:1762`) and after the reveals it calls `finalNext` outside any step, which goes to the next round (`session.ts:1757`, `:1772`) | **the branch is here, not in `finalNext`** (`session.ts` imports nothing from `toolset.ts`, and the close needs `logged`): when `wagerTile(session, game)` and it is `skip` or the step is `'reveal'`, it calls `closeWagerTile` and returns. `finalNext` is not changed |
| `enterRound` (`session.ts:1286`) | stashes a Final being left | not reached in a show while a tile is up (rule 13). From `rebase` it stashes the tile's state by its clue id, as written |
| `startFinal` (`:1518`) | adopts a state with no `roundId` (a very old save) | never: a tile's state always has its id |
| `finalJudge` (`:1874-1890`) | reason `finalName(round)`; never a 🎁 reward | reason `clueName(game, ref)` (`:1995`); tag and Misses unchanged; a right answer is given the tile's reward ("The 🎁 reward", below) |
| `finalLetsNonPositive` (`:1500`) | the round's rule, else ⚖ Classic Final | the view says `'play'` |
| `catchUp` (`Play.svelte:1393`) | `isFinal(round)` before `finalTakeNewcomers` | `currentFinal(session, game)` |
| `migrateSession` (`session.ts:2470-2474`), on every load of a kept show | in a game born in version 1 (its Final keeps the id `'final-v1'`, `model.ts:2390`, `:2407`), `if (session.phase === 'final') session.currentRound = finalIndex` | not while a wager tile is up: the line gains `&& !wagerTile(session, game)`. Without it a reload mid-tile in such a game would land in the real Final with the tile's wagers. A Final's own reload is as today |
| A plain reload or "▶ Resume it" (`resumed()`, `src/App.svelte:213-218`) | `migrateSession` only; nothing compares the phase with the round | nothing to add: the saved session says `phase: 'final'` and `final.roundId`, and `currentFinal`'s second branch answers. The step, the wagers and `tilePicker` are in the session as saved |
| `rebase`'s `fits` (`session.ts:2379-2393`), **Resume with my edits only** (`rebaseSession`, `App.svelte:1033`) | phase `'final'` fits a Final round | also fits a board that still has the wager tile the state names; else the round in that place is entered and the state stashed (rule 13) |
| `slidesHolder` (`session.ts:2157-2166`), for `rekeySlideItems` | an `fq:<id>:` key resolves only when a round with that id is a Final | also a wager tile, by clue id (`findClueRef`). Without it, things the host put on the tile's question slides, and its `liveSlides`, would not follow their slides through Resume with my edits |
| `stageMoment` (`src/lib/stageitems.ts:31-64`) and `slideHolder` (`:154-161`) | keys `fw/fq/fa/fr:<round id>`, resolved only for `isFinal(round)` | the same keys with the clue's id; both resolve a Final round or a wager tile by id |
| `cardsHolder` (`Play.svelte:2230`) | `final:<round index>` | `final:<clue id>` for a tile, so its chosen recipients are its own |
| `cardHolder` for the check (`Play.svelte:3292`) and the send (`:3324`) | `until: 'round'` | `until: 'tile'`; `tileNow` (`src/lib/sentcards.ts:163-167`) answers a wager tile's id while it is up (its session type, and `LastSession` at `:170`, gain `final` and `currentRound`) |
| `finalRecipients` (`sentcards.ts:365`) | everyone playing | the same |
| `CardSend.svelte:195` `openId` | the tile open in phase `'clue'` | or the wager tile that is up. Its cards are **already** in the `tiles` list (`:201-221`, key `<clue id>/<card id>`): `openId` is what shows an unplayed tile's cards in one window. The `finals` list (`:227-238`) is **not** given them (the same key twice would be a duplicate-key error at `:669`, `:673`) |
| `keptProgress` (`src/play/keptgame.ts:27-38`), `stopsTimer` (`src/play/flow.ts:40-43`), `wagersIn` (`flow.ts:197-200`), `clock.ts:18`, `onair.ts:95-108` | by `phase === 'final'` and `currentFinal` | unchanged: the view answers |
| `EndControls.svelte:130`, `:187`, `backToLastRound` (`session.ts:1347`) | the closing Final, by `isFinal(round)` | never a tile: a board is "the last round" as a board |
| `backFromFinal` (`Play.svelte:4230-4237`) | `goToRound(currentRound − 1)` | `leaveWagerTile` |

**The clock.** `finalClock(session, game): number | null`, new in `session.ts`: for a Final, today's
`timerSeconds || game.settings.finalTimerSeconds || 30` (never null); for a tile, the tile's Countdown as `clueTimer`
reads a tile's (`timerSeconds ?? defaultTimerSeconds`, and null unless it is a whole second or more). The four places
that hold the Final's expression today each get their own rule, because "no clock" means a different thing in each:

| Place | What it is | For a tile with no clock |
| --- | --- | --- |
| `Play.svelte:1487-1489` `clueTimer()` | the seconds a question's own clock starts with; null is "none" | null |
| `Play.svelte:4377-4379` `finalStep()` | going on to the question starts the clock, then `longCue('finalThink')`, both unconditionally | neither starts: `const t = finalClock(…); if (t) { startTimer(app.live, t); longCue('finalThink'); }` |
| `Play.svelte:4587-4588` (a Redo back onto the question) | the same pair | the same test |
| `HostPanel.svelte:656-660` `timerDefault` | what the host's own ⏱️ Start (T) starts; both branches end `\|\| 30` | **never 0**: `finalClock(…) ?? (game.settings.defaultTimerSeconds \|\| 30)`, the clue branch's fallback |

**Readers of the `final:` tag and of `session.finals`.** Searched at `d2dd360d` (`session.finals`, `'final:'`,
`startsWith('final`, `finalTag(`, `finalOf(`). All but two work by the id alone, so a clue's id serves: `stashFinal`,
`finalOf` and `followFinals` (`session.ts:1252`, `:1466-1469`, `:362-377`), the undo parts (`toolset.ts:1089`, `:1188`,
`:1227`, `:1242`), and the callers that take the id from `currentFinal` (`buzz.ts:1036`, `:1385` through `shownFinal`,
`onair.ts:102`, `Play.svelte:974`, `:2183`, `:4517`). Four places treat a `final:` event as "not a tile's buzz mark"
(`session.ts:737`, `:969`, `:1000`; `src/play/ScoreLog.svelte:146`; `src/lib/timeline.ts:184-189`): right for a wager
tile, whose verdicts are the Final's kind. The two that look a **round** up by the id: `roundOf` (`timeline.ts:79-87`)
does so only for an event with no `round` of its own, which is an older save's, and a tile's events always carry
`round`; `seedIntroduced` (`session.ts:3162`) matches the ids against rounds, and a clue's id matches none. Neither
changes. The score log and 👥 Players' stats name an event by its `reason`, which is the tile's name.

**Points by tile.** Three board-side readers match a tile's points by `e.clueId === clue.id` and would miss a wager
tile's `final:<clue id>` events. Each uses `tilePoints` (W.3):

| Place | What it is | With `tilePoints` |
| --- | --- | --- |
| `Play.svelte:4028-4034` `keepsText` | who keeps points from a tile | names a wager tile's winners and losers, so "↩ Put back on the board" offers ↶ Take them back (`:4058-4078`) and ↶ Reopen's toast names the points (`:4048-4051`) |
| `:4071-4073` Take them back | toggles the tile's counted events off, newest first | takes a wager tile's verdicts back; `followFinals` then clears its results, so a reopen shows those players unjudged |
| `:4139-4147` the used tile's menu heading | "Jordan +$1,200, Sam −$400", else "No points given" | the same for a wager tile |

**The 🎁 reward (the owner's answer 8).** First what the code does today, because the tile's reward is that code and no
second copy of it.

*How a reward is given and taken back today.* A reward is never a step of its own. It is written on the right answer's
score event (`ScoreEvent.gain`, `src/lib/model.ts:1200`), frozen as given (`gainFor`, `src/lib/rewards.ts:37`: a token by
what the player can still take; one of a kind that someone holds is skipped, with a note), and a player's tokens are
worked out from the events still counted (`gainSum`, `src/lib/toolset.ts:248`). So whatever stops the event counting
takes the reward back with the points, and `settleGains` (`toolset.ts:592`, run by Play's effect,
`Play.svelte:1796-1805`) then settles what was spent meanwhile, one of a kind, and a token's max. One function gives:
`attachGains(session, game, events, since, notes)` (`session.ts:2024-2035`). Its callers:

| Who is judged right | Where it is called |
| --- | --- |
| A tile's ✔ or ✔ Right, a Daily Double's too | `award` → `giveRewards` (`Play.svelte:1713`, `:1787-1791`) |
| Judged again, ✘ then ✔ | `switchVerdict` (`session.ts:943`, `:954`): the old mark's events are set `undone`, which takes their reward back, and the new ✔ is given it |
| A 🤝 partner clue's ✔ Got it | `session.ts:1135-1136` (never whoever described it: `stampNoReward`) |
| ✔ Judge all on an ✍ Everyone answers tile | `Play.svelte:2011` (a question pop-up's: `:1928`) |

What it gives is `rewardDue` (`session.ts:2049-2063`): the `tileReward` of the tile whose id is the event's `clueId`
(`:2059-2062`), unless an event of that player on that `clueId` that gave it still counts (`:2053-2056`: once each).
`tileReward` (`:2083-2085`) is `clueOnRight` (`model.ts:2299-2302`): the tile's own list, else its category's, else its
row's. Neither tests the tile's Type: **a Daily Double gets its row's or its category's reward exactly as a Standard
tile does, and so does a wager tile.**

A wager tile's judgments are tagged `final:<clue id>`, and `findClueRef` (`:2059`) finds no tile by that: left alone,
a wager tile would give nothing. That was this spec's first choice. Answer 8 reverses it.

*What is built (lane A, W step 3: `session.ts`, `Play.svelte`, `FinalControls.svelte`).*

1. **`rewardDue` reads the tag.** Before `:2059`: a `clueId` that starts with `final:` is a wager tile's when the rest
   of it is the id of a board tile that `isWagerTile`; its reward is that tile's `tileReward(round, cat, row, clue)`.
   Any other `final:` tag gives undefined (a Final round's id is no tile's: ids come from one set). The once-each test
   above it already works by the tag. `rewardFor`, `rewardText` and `attachGains` are not changed: they follow.
2. **`finalJudge` gives it, for a tile only.** `finalJudge(session, game, playerId, right, notes?)`
   (`session.ts:1872-1898`). After `e.right = right` (`:1895`; `attachGains` reads `e.right`, `:2027`, and an event of 0
   is made by hand at `:1889` with no `right` yet):
   `if (right && wagerTile(session, game)) attachGains(session, game, [e], 0, notes);`
   **The call is under the tile test**, so a Final's judging never reaches the reward code (and `rewardDue` would
   answer nothing for a round's id anyway: two locks, one of them enough). `since` is 0: on a tile only one judgment a
   player counts at any time (`followFinals`), whenever the tile was opened. No partner is up (`openWagerTile` clears
   it), so `stampNoReward` marks nothing.
   - **Judged again.** `finalJudge` sets the earlier judgment `undone` (`:1880`) before the new event is made, as
     `switchVerdict` does: its reward stops counting in the same call. Right, then wrong: taken back. Wrong, then
     right: given. Right, then right again (✔ Right pressed twice, or a wager halved or made 0, which judges again:
     `finalAdjustWager`, `:1916`): one reward, the new event's. `finalAdjustWager` passes no `notes`: it gives again
     only what its own earlier judgment just gave back.
   - **A wager of 0, right:** gets it (the judgment is logged all the same). **Wrong under "Misses cost nothing":**
     none, as always.
   - **A player taken out of the show** is not judged (`:1876`), so is given nothing while out. One judged right
     before they left keeps that event, and its reward with their score (`removePlayer` leaves a player's log
     entries); put back, they have both again and can be judged again as anyone.
3. **The note.** `judge` (`Play.svelte:4422-4431`) passes a `notes` list and toasts it as `giveRewards` does
   (`:1787-1791`, 3000 ms): "Ann has Mario: not given". A 🔒 token there is "a token: not given" (`gainFor`'s notes are
   in the panel's words).
4. **✔ Right says it** (`FinalControls.svelte:904-913`, the wording table above): what a ✔ would give that player now,
   by `rewardText(session, game, finalTag(<clue id>), id, 0, panelViewer(!dual))` (`session.ts:2070`, as the chips'
   ✔ do on any tile, `HostPanel.svelte:982-988`, `:1969`). '' for a Final, for a tile with no reward, and **once the
   player's judgment that counts gave them any part of it** (`rewardDue`'s once-each test, `:2053-2056`, by
   `gaveReward`). The title then stays empty, also when ✔ Right pressed again would give a part that has come free
   since. An example: the tile gives 🎟 1 and one-of-a-kind Mario; Ann is judged right and has both; Bob is judged
   right and gets the 🎟 alone ("Ann has Mario: not given"); Ann is judged wrong. Bob's title is empty, and ✔ Right
   on Bob does give him Mario, as W.2 rule 10 says (`finalJudge` takes his earlier judgment back first, so he is
   judged afresh). Only a player judged right and **given nothing at all** is still told a part viewers see, while a
   ✔ now would give it. A row judged wrong is told as one not judged. A 🔒 part is not said again on a row judged
   right, given or not.

*Who sees what of it.*

| Who | What they see | Code |
| --- | --- | --- |
| The maker | The 🎁 chip on the tile as on any tile, with the tooltip of W.2; the grid's 🎁 words | lane B, W step 4 (`ClueEditor.svelte` only) |
| The host, at the reveals | ✔ Right's title and `aria-label` per row; the toast when a part was not given; the toast when a reward taken back had been spent ("Ann had spent 1 🗝 Key: not taken back", `settleGains`) | steps 3 and 4 above; the last is Play's effect, unchanged |
| The host, afterwards | ↶ Undo's tooltip, 🕘 History, the Undid and Redid toasts and the 📜 Log row say "… · 🎁 🎟 1" with the judgment | `describeStep` (`session.ts:416-421`) reads `gain` off any event: unchanged |
| Viewers, before the tile is picked | The tile's 🎁 badge on the board (a reward as the tile's face at Value 0) | `Board.svelte:164`, `:212`, by `tileReward`: unchanged |
| Viewers, at the reveals | The token on the judged player's score plate changes, said by the plate's own blip ("🎟 +1"): the plates are under the reveal card (`AudienceView.svelte:1278-1291`, `ScoreBar.svelte:326-334`). With the score bar hidden by the theme, the same words come up at the foot of the stage ("Ann 🎟 +1", `AudienceView.svelte:372-383`, `:1531-1536`: the rule for any change made while no plates are up). A token that is not on the plates changes unseen, as after any tile. **Nothing is added to the reveal card, and no pop is made** (a Final's judgment makes none, `judge`) | unchanged: both are driven by the plates' own changes (`platediff.svelte.ts`), whatever judged. Read the hidden-bar case in the built app once: if no words come up there, that is how a hidden bar treats every change, and nothing is added for the tile |
| Phones | The judged player's line gains the change on their plate: "✔ Right! +$1,200 · 🎟 +1" | unchanged: `seatResults` (`src/lib/buzz.ts:1298`) adds `extra` to every kind of result, the Final's too (`:1381-1397`; `src/play/host/phones.svelte.ts:419`, `:433`; `buzzer/phone/lines.ts:42`, pinned for kind `final` at `lines.test.ts:98`). No change in `buzzer/` |

**One window, a 🔒 token.** A reward that gives a token viewers do not see is given quietly, as on any tile, and every
place above already speaks in its viewer's words: ✔ Right's title says "a token" on **every row not yet judged right**,
whoever could or could not take it, and says nothing of it on a row judged right, given or not (`rewardText`'s `judged`
test, `session.ts:2073-2076`, and `rewardSaid`, `rewards.ts:115`: so the panel never tells who is at its max or who
holds one of a kind); the toast says
"a token: not given"; History, Undo and the Log leave the part out (`givenWords`, `session.ts:405`); the board's badge
and a tile's prize face never show it (`rewardBadge`, the stage's eyes); the plates and the phones say only what the
plates show viewers. No new masking is written: the new call passes `panelViewer(!dual)` and nothing else names a token.

**Undo, Redo, reopen, the Log** (all by code that reads the score event, so nothing is written for them; W.6 tests
each):

- **Ctrl+Z on a judgment** takes its score event out of the count, and the reward with it. Undoing a judgment given
  again brings the earlier one back with the reward it had been given (`followFinals`, `session.ts:369-372`; for the
  "wager halved" step, `undoAction`, `toolset.ts:1659`, and `redoAction`, `:1675`). Redo gives both again.
- **↶ Reopen, an Undo of the close, a tile put back and picked again:** it opens at the reveals with the judgments as
  they stand, rewards and all; a player judged again there is judged as above.
- **"↩ Put back on the board" → ↶ Take them back** (`Play.svelte:4071-4073`, by `tilePoints`) switches the tile's
  judgments off one by one, and their rewards go with them.
- **📜 Log:** on the row of a player's **only** judgment, ✕ Don't count takes the reward back with the points and
  ↩ Count again gives both again (the row's menu calls `toggleStep`, `session.ts:455`, and Take them back
  `toggleEvent`, `:350`: both end in `followFinals`). **On a judgment that replaced another** (the player was judged
  again) ✕ Don't count brings the replaced judgment back, as Ctrl+Z does (`followFinals`, `:369-372`): its verdict,
  its points, and the reward frozen on it. So after ✔ Right twice the player is still right and still has the
  token; after right, wrong, right they are judged wrong again and it is gone. To leave a player with nothing from
  the tile, turn off each row that comes back, newest first (what ↶ Take them back does). ↩ Count again on any of a
  player's rows makes that judgment the one that counts, and their others stop counting (`:368`). A judgment given
  again by a halved or zeroed wager has no row of its own: it is inside the "wager halved" step's row, which has
  ↶ Undo to here and no ✕ Don't count (`timelineRows`, `src/lib/timeline.ts:97-101`; `ScoreLog.svelte:215`). A
  reward that counts again is checked as if given now (one of a kind someone took meanwhile, a max:
  `settleGains`). Give to… and Change to ✔ / ✘ are not offered on a `final:` row, a tile's included
  (`ScoreLog.svelte:146`, `session.ts:969`, `:1000`): unchanged. A verdict is changed at the tile's reveals.
- **Closing the tile, leaving it, a reload, Resume with my edits:** none of them touches a score event. A tile that an
  edit made a plain tile keeps the rewards its judgments gave (they are frozen on the events).

**Board-side code that tests the round's kind and not the phase.** While a tile is up the round is a board but the
phase is `'final'`, which no code has met before. Every hit of `isBoard(` and `mode === 'board'` in `src/play`,
`session.ts`, `toolset.ts`, `buzz.ts` and `flow.ts` at `d2dd360d`:

| Place | What it is | While a tile is up |
| --- | --- | --- |
| `Play.svelte:4355`, `HostPanel.svelte:1602`, `:1610`, `goon.ts:544-549`, `session.ts:1220-1221` | the board's intro, its categories shown one by one | not reached: a tile is picked only after the intro (`session.intro` is null), and `openWagerTile` sets none |
| `AudienceView.svelte:246` | the board round, for `<Board>` | a derived value only. The stage must draw by phase, so the Final's screens show and no board under them: check it, and add the phase test if it draws by the round's kind |
| `HostPanel.svelte:1329` (`topValue`) | the board's highest value | a number; harmless |
| `src/play/host/RoundNav.svelte:41` (`board`) | the round bar's board-only tools | **not mounted**: the bar is drawn only in phase board, rpg, boardgame or slides, or on a Final's title card (`HostPanel.svelte:2632-2636`). Nothing to change |
| `src/play/host/ToolLauncher.svelte:162` (`cats`) | how many categories still have clues, for the tools that pick a category | a number. The launcher is as in a Final by the phase (`toolset.ts:514-515`): check that nothing offers a category pick while the phase is `'final'` |
| `buzz.ts:386` | "Round 1 is done" on the phones | inside the board phase's case; not reached |
| `session.ts:2007` (`findClueRef`), `:2134` | walk the boards by clue id | unchanged; `wagerTile` and `slidesHolder` use the first |
| `Play.svelte:6283`, `:6287`, `:6317`, `pregame.svelte.ts` | before the game starts | not reached in a show |
| `src/editor/themedemo.ts:26` | the Theme page's demo opens the first tile with `openClue` | a wager tile there shows as a plain clue in the demo; left so |
| `reopenClue` (`toolset.ts:1622`, from `Play.svelte:4049`) | the only other door that opens a tile (`openClue` has no other caller in a show than `pick`, `Play.svelte:2691`) | a wager tile's close records no `closed` clue, so `closedClue` answers null for it; `reopenTile` (`Play.svelte:4044`) asks `reopenWagerTile` first |

The first task of W step 1 is to run that search again, and one for `phase === 'board'` and `phase !== 'clue'` in the
same files, and add a row for any hit not here. The rule for a new row: while a tile is up, everything behaves as in a
Final, except the exits, the clock and the words named above.

**Four new functions, all in `src/lib/toolset.ts` beside `closeClue`.** (`toolset.ts` imports `session.ts`, never the
other way: `stashFinal`, `session.ts:1248`, is exported for them.)

- `openWagerTile(session, game, ref, again = false)`: not a step, as opening a tile is not. `again` is the same play of
  it opened again: an Undo of its close, a ↶ Reopen. It reads the kept state's `picker` first (`session.finals[id]`, or
  `session.final` when it names this tile). Then: `openedAt` to now (so an older tile's quick
  ↶ Reopen is refused, `closedClue`, `:1615`); `currentClue`, `slide`, `revealed`, `answerWall`, `dd`, `partner`
  cleared; `startFinal(session, game, wagerView(…))`, which lands on the wagers, or on the reveals for a state kept at
  them. Last, `session.final.picker` is the kept one if it opens `again` and there was one (null counts), else the picker now
  (`currentPickerId ?? null`), and `session.tilePicker` is set from it (deleted for null). Called from `pick`
  (`Play.svelte:2689`) in place of `openClue` when `isWagerTile`; `pick` then plays the tile-open cue and starts no
  countdown.
- `leaveWagerTile(session, game)`: "↩ Back to the board", at the wagers only (called at another step it does
  nothing). Not a step, as leaving a Final is not. `delete session.final.picker`, `stashFinal`, `phase = 'board'`,
  `tilePicker` cleared, `dropOverCards(game, session)`. The tile stays unused.
- `closeWagerTile(session, game)`: one logged step named "Memes $400 closed", for both closes (the reveals' end, and
  nobody playing). Before the step, `next = pickerAfterClose(game, session, false)` (it reads `tilePicker`; with nobody
  picking as the tile opened, the picker now: one the host named while it was up, but not the one the last close of the
  same play named, kept with `closedWager`: that close's `from` again, or, with them taken out since, the picker now).
  In it: `used[id] = true`, `lastClosed = id`, `currentPickerId = next` when there is one, `stashFinal` (the state keeps
  its `picker`), `phase = 'board'`, `tilePicker` cleared, `dropOverCards(game, session)` (as `backToBoard` does,
  `session.ts:1177`: a card sent from the tile's panel lasts until it closes). Its action event carries
  `closedWager: { clue: <id>, at: <session.openedAt>, picker: <that play's picker> }`.
- **Undo and redo of the close** (`undoAction`, `redoAction`, `toolset.ts:1643`, `:1666`; today's lines for an
  `OpenClue` are `:1649-1650` and `:1670-1671`, each just before its `restore`): undo, if that board is up with no intro and nothing open (`canOpen`'s
  rule, `:1539`), opens the tile again **before** the step's parts are put back, as a plain tile's does; the open
  takes the picker from that close (`closedWager.picker`: the kept state has only the newest play's), never from
  `currentPickerId` (which at that moment is still the picker after the close), and the parts then put `used`, `lastClosed` and `currentPickerId` back. Redo shuts it again (`stashFinal`,
  `phase = 'board'`, `tilePicker` cleared) and puts the step's parts back.
- `reopenWagerTile(session, game, id)`: ↶ Reopen on the status line, as a step of its own ("Memes $400 opened
  again"), under `closedClue`'s rules (`:1608-1619`) with `closedWager.at` in place of `clueAt`: the tile is used, its
  close is still in the log, no other tile opened since, no later step put it back or marked it, its board is up. It
  takes the used mark off and opens the tile as above. Its event carries `openedWager`, so Undo closes it again.

### W.5 What is kept

- **A Final round: everything.** No field, word, key, sound, screen or phone message of a Final changes. The lines
  of Final code that change are the rows of the tables in W.4, and each keeps its present value when the current round
  is a Final.
- **Every other tile kind: everything.** `openClue`, `closeClue`, `clueState` and the Daily Double are not touched.
- **Copy, paste, import.** A wager tile copies and pastes as any tile (the field travels in the clone; `pasteTile`, `RoundEditor.svelte:403`). A CSV or text import makes Standard tiles, never a wager tile; one imported **onto** a
  wager tile leaves it one, as it leaves a Daily Double one. Area C's Paste question keeps the receiving tile's
  `wager` field (it is part of the tile's head, §C.2).
- **Kept shows and reloads, in the current app.** Three cases, each with its own test (W.6):
  - *A reload, or "▶ Resume it".* The session is read as it was saved; no code compares the phase with the round. The
    show comes back on the same step of the tile, because `currentFinal`'s second branch answers from
    `phase: 'final'` and the state's id. (`keptProgress` already counts `phase === 'final'`.)
  - *The same, in a game born in version 1.* `migrateSession`'s line is held off while a tile is up (W.4), so the show
    stays on the board's tile and does not jump to the Final round.
  - *Resume with my edits.* `rebase`'s `fits` (W.4): on the tile if it is still a wager tile on that board; else the
    round in that place is entered (rule 13).

  One kept before this is built has no such state. What an **older** app does with one kept mid-tile is in 4.3.
- **Scores and the log.** The Final's rows in the score log and 👥 Players' stats are found by the `final:` tag; a
  tile's rows read "Memes $400" with the wager as the stake, and the board's own readers of a tile's points find them
  by `tilePoints` (W.4). A row whose judgment gave a reward says so, as any tile's row does.
- **Rewards everywhere else: everything.** `attachGains`, `rewardFor`, `tileReward`, `settleGains` and every caller of
  them are untouched; `rewardDue` gains one branch that only a `final:` tag enters. A Final round gives none, a tile's
  ✔, a Daily Double, a partner clue, ✔ Judge all and a question pop-up give theirs as today.
- **The answer key** tags it "💰 Everyone wagers" (`clueTags`, `src/lib/answerkey.ts:62-71`) and lists it in its board.

### W.6 Tests

Unit (Vitest), new cases:

- `src/lib/migrate.test.ts`: repair keeps `wager: true` on a Standard tile; drops any other value; **makes a
  `dailyDouble`, `partner`, `wheel` or `dice` tile that has `wager: true` Standard again** (4.3); `'playing'` cards
  kept on a wager tile, also one marked Empty, `'nobody'` elsewhere; a game with a wager tile saved and loaded is the
  same JSON (so the editor's undo history is kept, `migrationKeeps`, `src/lib/roundcopy.ts:121`).
- `src/lib/ops.test.ts`: `setClueType` on and off (the field, the cards' targets); `clearClue` leaves a wager tile a
  wager tile; `noPassFixed` and `noPassBadge` for it, with and without ✍.
- `src/lib/session.test.ts`:
  - `currentFinal` on a Final round is the round itself (identity) with and without a wager tile elsewhere in the
    game; on a board with a tile up it is the view; the view's identity is stable across calls.
  - `forViewers` hides a tile's wagers and unshown answers.
  - `finalNext` on a real Final still goes to the next round at both exits (the function is not changed).
  - `finalJudge` on a tile: tag `final:<clue id>`, reason the tile's name, Misses by the board's rule (both ways), a
    changed judgment replaces the first.
  - `removePlayer`, `restorePlayer` and `finalTakeNewcomers` with a tile up.
  - **Who plays:** a player at 0 or less with the wager floor at 0 gets the automatic 0 wager and is still judged;
    with teams, one wager and one answer a team.
  - **`finalClock`:** a Final gives `timerSeconds || finalTimerSeconds || 30` in each of its three fall-throughs (this
    pins the Final unchanged); a tile gives its own Countdown, the game's default when blank, and null for a 0 or for
    a blank with no default.
  - **`migrateSession`, a plain reload:** a session saved with a tile up comes back with the same phase, step, round,
    wagers and `tilePicker`; in a game whose Final has the id `'final-v1'`, `currentRound` stays the board's (and a
    session in that Final itself still moves to it, as today).
  - **`rebaseSession`:** fits with the tile there; enters the round and stashes when the tile is gone or no longer a
    wager tile; things put on the tile's second question slide follow it when the maker moved that slide
    (`slidesHolder`), beside the existing rebase cases.
  - `tilePoints` for a plain tile's, a tool tile's and a wager tile's events.
  - **The 🎁 reward** (answer 8; a game with a token each player holds, one of a kind, one with a max, and a 🔒 one):
    - two players judged right each get the tile's reward on their own judgment's event, a third judged wrong gets
      none; a player right on a wager of 0 gets it; wrong under "Misses cost nothing" gets none.
    - which reward: the tile's own; with none of its own, its category's; with neither, its row's; its own set to
      None gives none though the row has one. The same tile as a Daily Double gives the same list (`tileReward`).
    - judged again: right then wrong, the token is gone (`gainSum`) and the new event has no `gain`; wrong then
      right, given; right then right, and a wager halved or made 0 (`finalAdjustWager`), one reward counted, not two.
    - one of a kind: the first judged right has it, the second's `notes` say "<name> has <token>: not given"; the
      first judged wrong, nobody has it; the second judged right again, they have it. A token at its max: left out.
    - a 🔒 token: the note is "a token: not given"; `rewardText` for the tag, in the one-window panel's eyes, says
      "a token" for a player not yet judged right who would get it and for one who would not alike, and nothing of it
      for a player judged right, given or not. A token viewers see: named for a player who would get it, one judged
      wrong included; '' once the player's counted judgment gave them any part of the tile's reward.
    - `rewardText` after a part was given (a tile that gives two tokens viewers see, one of them one of a kind): Bob
      is judged right while Ann holds the one of a kind, so he is given the other alone; Ann is judged wrong: '' for
      Bob all the same, and `finalJudge(…, true)` on Bob again gives him the one of a kind. On a tile that gives the
      one of a kind alone, Bob (judged right, given nothing) is '' while Ann holds it, and is told its name once Ann
      is judged wrong.
    - **a real Final gives nothing**: `finalJudge` on a Final round leaves no `gain` on the event, also when a board
      tile somewhere has a reward, and `rewardFor` for `final:<a Final round's id>` is undefined.
    - `undo` and `redo` of a judgment, and of one given again (the earlier judgment and its reward come back);
      `toggleEvent` off and on for a player judged once (the reward gone, then back); `toggleEvent` off on a judgment
      that replaced a right one (✔ Right twice; a wager halved): the replaced judgment counts again, with its reward
      and the points of its wager, and turned off in its turn it leaves the player with neither; off on the last of
      right, wrong, right: the player is judged wrong, without the reward. A removed player is not judged, and one
      judged before they left has the reward again when put back.
- `src/lib/partner.test.ts`: `partnerSpot` is false for a wager tile. `src/lib/session.test.ts`:
  `randomizeDailyDoubles` never chooses one. `src/lib/validate.test.ts`: `dailyDoublesMost` and `partnerTilesMost`
  count without it, **on the boards area R's tests pin** (R.6: one fixture file for both areas, so R's "unchanged"
  and W's new case cannot disagree).
- `src/lib/toolset.test.ts`:
  - open; leave at the wagers (unused, wagers kept, the picker forgotten); open again (wagers there, phones locked if
    the question was seen); `leaveWagerTile` at the question does nothing.
  - close at the reveals' end and by Finish now (used, one logged step, the pick by policy for each of the four
    policies); close with nobody playing (used, a logged step).
  - **The pick after a second close:** in a seat-order round and in an alternating one, close (the pick goes from A's
    tile to B), then Undo of the close and close again: the pick is B's again, not C's. The same through ↶ Reopen. The
    same when the tile was opened with nobody picking.
  - Undo of the close lands on the reveals (on the wagers for a nobody-plays close); Redo closes it again; Reopen is
    refused once another tile was opened.
  - a step on from the wagers is undone by `step:<clue id>`; `finalNextStep` on a real Final logs what it logs today.
  - the History's words for a tile's answer shown and hidden.
  - the 🎁 reward through the tile's steps: closing the tile, an Undo of the close, ↶ Reopen and a tile put back keep
    each judgment's reward; an Undo of a "wager halved" step brings back the judgment it replaced with its reward, and
    a Redo the new one (`undoAction`, `redoAction`); `settleGains` after each leaves every player's tokens as their
    counted judgments say.
- `src/lib/sentcards.test.ts`: a wager tile's card with `until: 'tile'` is out while it is up and gone when it closes.
- `src/lib/stageitems.test.ts`: `stageMoment` and `slideHolder` for a tile's four steps.
- `src/lib/buzz.test.ts`: `wagerAsk` gives `id: 'final:<clue id>'`, `kind: 'final'`, and `finalAnswerAsk` follows the
  tile's ✍ tick; the status line reads "Everyone wagers · <category>"; `seatResults` for a tile's judged player is kind
  `final` and carries the `extra` it is handed (the reward's words on a phone).
- `src/lib/validate.test.ts`: `rewardProblems` says a wager tile's reward that points nowhere, as any tile's (it is
  **not** skipped).
- `src/play/host/goon.test.ts`: the blue button's steps for a tile, its last verb, its "nobody plays" words, and the
  check's "The tile's <card>" line. `src/play/flow.test.ts`: the Final's pinned words unchanged.
- `src/lib/answerkey.test.ts`: the tag, and no "✍ Everyone answers" beside it.

E2E: a new file `tests/e2e/wagertile.mjs` (helpers from `helpers.mjs` only; added to a shard in
`scripts/e2e-shard.mjs`), in two windows and in one:

- **The editor:** make the tile by the Type box and by the tile menu's "Make it a…" (one tick in the menu; "Standard"
  takes it off again); the menu's ✍ line reads "✍ Players type their answers" on it; one `💰` badge and no ✍ badge
  with the tick on; No Pass fixed in the editor and on the menu; **the 🎁 chip is there** on a wager tile (in a game
  with a token each player holds), its tooltip is W.2's, a reward set through it shows in the grid, and it is still the
  tile's after "Standard" and back.
- **The show:** typed wagers by the host, the check before "Show question", the question, the reveals and judging,
  back on the board with the tile used and the next picker named; "↩ Back to the board" at the wagers, then picking
  it again; Ctrl+Z from the question back to the wagers; Undo of the close, and the pick after closing it again; a
  reload mid-tile (same step, same wagers); "↩ Put back on the board" naming who keeps what.
- **The clock:** a tile with no Countdown in a game with no default starts no clock and no think music at the
  question, and ⏱️ Start still starts 30 s; a tile with a Countdown of 20 starts 20 s and the music, and a
  Redo back onto its question starts both again (neither for the tile with no clock).
- **Typed answers off, or no phone room:** answers are spoken and judged at the reveals; nothing waits for a phone.
- **The 🎁 reward** (the game file has a token on the plates each player holds, and a 🔒 one; the tile gives one of
  each; the game's Final round is played later in the same run):
  - two players judged right: each plate shows the token, the third's (judged wrong) does not; ✔ Right's title on a
    row names the token before the judgment and no longer once the row is judged right; the row judged wrong still
    names it.
  - Ctrl+Z straight after a player's first judgment as right (before anyone is judged again): the points and the
    token go together; Ctrl+Y: both back.
  - one of the two judged again as wrong: the token is off that plate; as right again: back on.
  - 📜 Log, on the row of the other one (judged right once, never again): it says the 🎁; ✕ Don't count takes the
    token off that plate and the points back, and ↩ Count again gives both again. (Not on a row of the player judged
    again: turning that one off brings back the judgment it replaced, W.4; the unit tests have that case.)
  - after the close, ↶ Reopen and "↩ Put back on the board" → ↶ Take them back: the tokens follow the judgments.
  - **in one window:** the 🔒 token's name is in no title, toast, History line or Log row of the panel at any step;
    ✔ Right's title says "a token" on every row not yet judged right, and no longer on a row once it is judged
    right (so do not look for "a token" on every row at every step).
  - **the Final round gives nothing:** after its reveals no plate has changed, and its ✔ Right titles are the Final's
    own.
- **Never says Final.** The game has a Final round and a round after the board, both with names found nowhere else.
  At each step of the tile (wagers, wagers with nobody ticked, question, answer, each reveal, "press N again", after
  the close) the host panel, the status line, the toasts, the stage's menu and the 📜 History hold neither the word
  "Final" nor the next round's name. In one window, also no wager or typed answer in the panel before its reveal.
- **With phones** (`startBuzzer()`): a wager and a typed answer from a phone, the phone's line, and with teams one
  wager and one answer a team; a player judged right on a tile with a reward reads "✔ Right! +$… · 🎟 +1" on their
  phone.

Files to extend rather than copy: `phonewager.mjs` (the tile beside the Final's case, its team case included),
`finalcards.mjs` (a wager tile's card lasts until it closes; 🤫 Send a card… lists it once), `pickers.mjs` (the pick
after it, and after a second close), `playhistory.mjs` (Undo and Reopen). None becomes outdated: `fullshow.mjs`,
`smoke.mjs`, `missesfree.mjs` and `hosting.mjs` drive a real Final and must pass unchanged, which is the proof that the
Final was not touched.

### W.7 Docs and changelog

- `docs/SPEC.md`: §4 (the `wager` field, and **all of 4.3's rows on what an older app does**: it plays the tile plain,
  its Start can make it a Daily Double until a current app opens the game again, and a show kept mid-tile does not
  resume cleanly there), §5.2 (the Type box), a new subsection at the end of §6.4 "An Everyone wagers tile" holding
  W.2's seventeen rules, §6.3 (the pick after it), §6.8 (no new keys: the Final's keys work), §7 (the stage's label).
  **§6.3's "🎁 Question rewards in play" (`docs/SPEC.md:1771-1778`):** the list of who is given a reward gains "each
  player judged right at an Everyone wagers tile's reveals (`finalJudge`, for a tile only; judged again, the earlier
  judgment's reward is taken back with it)"; "Never the Final" stays and now reads "Never a Final round".
- `docs/GAMES-MAKER-SPEC.md` §6.2: one line that a mid-board wager question is this tile.
- `CHANGELOG.md`, under Added: "Board: a tile can be 💰 Everyone wagers (its Type): everyone wagers in private, the
  question shows, each answer and wager is revealed as in a Final, and the board comes back. Its 🎁 reward goes to
  every player judged right. An older app plays it as a plain tile."

### W.8 Build steps

1. **The field, its repair and the view (no way to make one yet).** First the search W.4's last table asks for. Then
   `wager` on `Clue`, `picker` on `FinalState`, `isWagerTile`, repair (before `repairPartner`, with the cards' set
   passed through it), `setClueType`'s option and `noPassFixed`'s line (library code, no control uses them yet),
   `wagerView`, `wagerTile`, `wagerTitle`, `tilePoints`, `currentFinal`'s second branch, `finalClock` at its four
   places, `migrateSession`'s guard, and the rows of W.4's first table that only widen a test (`catchUp`, `rebase`,
   `slidesHolder`, `stageMoment`, `slideHolder`, `tileNow`, `cardsHolder`). Unit tests for all of it. Nothing visible:
   no game has the field. *No changelog line.*
2. **Random placement refuses it.** `randomizeDailyDoubles`' candidate test (`session.ts:1425`) and `partnerSpot`
   (`src/lib/partner.ts:368`) leave a wager tile out; `dailyDoublesMost` and `partnerTilesMost` (`validate.ts:191`,
   `:219`) count without it. With area R in (the build order puts it first), this is one line in each kind's "where
   may it land" rule. *No changelog line.*
3. **Play, and the library's other readers.** First the search for the Final's words (W.4). Then the checklist's one
   skip (`boardChoiceProblems`; `rewardProblems` is **not** skipped) and its hushed choice lines, the answer key's tag,
   and `openWagerTile`, `leaveWagerTile`, `closeWagerTile`,
   `reopenWagerTile`, the branch in `finalNextStep`, `finalJudge`'s reason, `pick` (the one door that opens a tile in
   a show), `backFromFinal`, `reopenTile`, the undo and redo of the close, the three readers of a tile's points, the
   wording table, TileCards' `until`, CardSend's `openId`, the board's badge. **The 🎁 reward** (W.4, its four numbered
   items: `rewardDue`'s branch, `finalJudge`'s call under the tile test with its `notes`, `judge`'s toast, ✔ Right's
   title), as its own commit after the close and its undo are in. Unit tests of W.6, and the **show** half of
   `tests/e2e/wagertile.mjs` with the files it extends, driven by a game file that has the field set by hand. Still no
   control makes one. *No changelog line.*
4. **The editor.** The Type box and "Make it a…", the tile menu's ticks and lines, the tick's words, No answer
   hidden, the 🎁 chip's tooltip (the chip itself is left showing), the card list, the grid's badge, the editor half of
   `wagertile.mjs`, the docs. Only editor files (`ClueEditor.svelte`, `RoundEditor.svelte`).
   *Board: a tile can be 💰 Everyone wagers…*

**Never ship alone:** step 4 without 1 to 3 (a maker could make a tile that plays as a plain one, and its 🎁 chip
would promise a reward nothing gives); step 3's
`closeWagerTile` without its undo; step 1's `currentFinal` change without the `forViewers` test and the
`migrateSession` guard; step 3 without the wording table (a one-window show would say "Final" mid-board); step 3's
`rewardDue` branch without the test that a real Final gives nothing. Steps 1 to
3 are safe to push one by one, because no control makes the field until step 4. (Between step 1 and the reward's commit
a hand-made wager tile with a reward gives none: no game has such a tile yet.)

---

## Area E. One Question editor body

### E.1 Today

A maker builds a question in four places.

- **A tile**: `src/editor/ClueEditor.svelte` (1169 lines). Its own hand copy of the tab strip: the slide steps, the tab
  keys and the tab menu in the script (`:272-466`: `pasteSlide` `:312`, `tabMenu` `:364`, `tabKey` `:407-466`), the tabs
  in the markup (`:861-947`, with `SlideGroup` at `:917-946`), and its seven card steps (`:192-249`).
- **The Final**: `src/editor/FinalEditor.svelte` (363 lines). The shared strip `SlideTabs` (`:245`), its own card
  steps (`cardStep` `:85`, `newCardTab` `:104`, `deleteCardTab`, `duplicateCardTab`, `moveCardTab`, `setGoesTo`,
  `copyAnswer` `:145-149`; `setPhoneAnswers` `:133` sits among them and is the Final's own).
- **The tiebreaker**: `src/editor/TiebreakerEditor.svelte`. `SlideTabs` (`:234`), its own card steps (`:88-147`). No
  question above the answer in its preview (no `previewabove`, no `RecapNote`; the Final and the tile have both,
  `FinalEditor.svelte:302`, `:308`, `ClueEditor.svelte:986`, `:992`).
- **An "❓ Ask a question" button**: `src/editor/question/QuestionDialog.svelte` (363 lines), opened from
  `src/editor/rpg/ActionListEditor.svelte:1075`. The same quick boxes, then a short strip of its own (`:209-254`): only
  "＋ Slide", "＋ 🤫 Card" and Delete. No Duplicate, no reorder, no paste as a new slide, no keys on the tabs, no tab
  menu; a card cannot be duplicated or moved; an undo does not lead back to the tab it changed; no question above the
  answer. Its card steps are a reduced fourth set (`:98-123`).

The shared pieces exist and are used by all four: `QuestionQuick`, `QuestionOptions`, `ChoicesEditor`, `CardBar`,
`SlideEditor`, `PhoneCardPreview`. A button's question is already handed to the slide steps dressed as a clue
(`questionHolder`, `src/lib/ops.ts:150-159`). `SlideTabs.svelte` (461 lines) is also mounted by a slides round
(`src/editor/SlidesEditor.svelte:54`, with `plain`).

**The report and the code.** Every line the report names for this merge was checked and holds at `d2dd360d`: the short
strip (`QuestionDialog.svelte:209-254`), the three card-step blocks, the tile editor's hand copy, the Answer tab's
tooltip that prints the answer's words (`SlideTabs.svelte:364`), the strip reading the editor's game (`:142`, `:152`,
`:167`), and Alt+arrows always swallowed by the shared strip (`:299-302`). Three more readers of the editor's game, as
the report says: `QuestionQuick.svelte:68`, `:80`, `:95`; `CardBar.svelte:57`; `QuestionOptions.svelte:51`.

### E.2 The concept and its words

**One Question editor body**, `src/editor/question/QuestionBody.svelte`, mounted by all four homes. It holds, top to
bottom: the quick boxes, the row of tabs with its keys and menus and the open slide's tools, the open card's bar, the
slide editor, the card as a phone gets it, and the question above the answer. It owns the seven card steps (add,
delete, duplicate, move earlier, move later, Goes to, Same as the answer).

A home gives it:

| Prop | What it is | Tile | Final | Tiebreaker | Button |
| --- | --- | --- | --- | --- | --- |
| `holder` | the Question | the clue | the round | `game.tiebreaker` | `questionHolder(a)` |
| `name` | its name in the history | "Memes $400" | `finalName(round)` | "the tiebreaker" | "the question" |
| `place`, `cardPlace` | where an undo leads | the tile's | the Final's | the tiebreaker's | the page under the window, with the window's own part (E.4) |
| `goes` | the cards' Goes to list, label, tooltip, and a new card's start | by the tile's type (`ClueEditor.svelte:175`) | `FINAL_GOES_TO`, `'playing'` | `TB_GOES_TO`, `'playing'` | `ASK_GOES_TO`, `'picker'` |
| `styletargets`, `stylescope` | "Use this style elsewhere" | category, round, game | this Final, game | the tiebreaker, game | none: left off (report (b) 1) |
| `layout` | how it sits | the tile's window | a page that refits | a page that refits | the button's window (`BESIDE_MIN` 1080) |
| `masked`, `peeked` | on stream in a show | never | never | never | from `ActionListEditor` |
| `recap` | the question above the answer in the preview | unless No answer | yes | yes (new) | yes (new) |
| `quick` | the quick boxes' own props (placeholders, notes field) | as now | as now | as now | as now |

Each home keeps only its own head: a tile its Type, Value, 🎁, No Pass, No answer, Empty, Countdown and Tile shows; the
Final its name, category, Think time, typed tick, No Pass shown fixed and rules; the tiebreaker its on/off tick; a
button Worth, Who answers and its 🎁.

No word a maker reads changes in the tile's, the Final's or the tiebreaker's editor. In the button's window the row of
tabs gains what the others have, under the same words: "＋ Add slide", "＋ 🤫 Card", "⧉ Duplicate slide", "📋 Copy
slide", "📋 Paste slide" and its ▾, ◀ ▶, "🗑 Delete slide" (`src/editor/SlideGroup.svelte`).

The window's tabs keep their order (question slides, 🤫 cards, Answer), which is the shared strip's too. Their names
become the shared strip's: "Question 1…n" until the row is crowded, then the strip's short names ("Q1", "🤫 1";
`SlideTabs.svelte:95`, `:241`), where the window's own strip never shortened them. "＋ Slide" becomes "＋ Add slide".

### E.3 Model and repair

None. No saved shape changes, so an older app sees nothing.

### E.4 Who sees what

**The button's window during a show (one window).** It is opened from ✎ Edit board, where viewers can see it. While
`masked` and not `peeked`, the body must behave as the short strip does today:

- The Answer tab and every card tab are drawn shut, reading "••••", disabled, with no tooltip that holds words (today
  `SlideTabs.svelte:364` prints the answer).
- ← → Home End on the tabs skip the shut ones; a right-click or Shift+F10 on a shut tab opens no menu.
- The slide tools act on question slides only (the open tab is always one). "⧉ Same as the answer" and "📱 On their
  phone" are not offered. "＋ 🤫 Card" does what it does today while masked (it is greyed).
- The answer box, the notes and the right choice in the quick boxes stay shut, as today.
- With 👁 Peek on, everything opens, except "📱 On their phone", which stays off while `masked` (today's `phoneOff`,
  `QuestionDialog.svelte:266`), and the 🎁 reward, hidden while masked (`:174`).

**The game being edited.** In a show the window edits the played copy (`app.editGame`). The body and its parts read
`editedGame()` (`src/lib/app.svelte.ts:68`), never `app.game`: the strip's copy and paste, the quick boxes' clue text,
the card bar's name check, the countdown's placeholder. In the editor the two are the same game, so nothing changes
there.

**Undo.** In the editor, every step made in the window is a step as now. A step made from the body carries the place of
the page under the window (so the editor never navigates away) and a part only the window reads,
`{ kind: 'ask', action: <the button's id>, side, slide }`: an undo or redo while that window is open shows the tab it
changed; with the window closed nothing opens it (report (c) 1).

In a show no editor step is recorded, but the window's changes are not without Undo: whatever opened the buttons'
editor holds one play step open for the whole visit. ✎ Edit board's Buttons box does (`startStep`,
`src/play/boardgame/BoardSpaceButtons.svelte:40-45`), and a play step keeps each board's spaces and its zones' buttons
(`capture`, `src/lib/toolset.ts:1150-1158`). So Ctrl+Z after the box closes takes back everything done in the Question
window, the new Move, Paste and Delete with it, as it takes back today's Delete slide. The new tools need no Undo of
their own. One thing that step does not hold: a file a pasted slide brought into the played game's media stays there,
unused, after the Undo. Step 2 checks the other play-side openers the same way (`src/play/rpg/LiveScreenEditor.svelte:38`,
`src/play/LiveItemsEditor.svelte:56`): each must already hold its own step, as today's Delete slide relies on.

**Host panel, stage, phones.** Nothing.

### E.5 What is kept

- **Tile** (only matters for step 6): Prev / Next, Ctrl+Enter, Alt+arrows between tiles; Alt+← → on a tab falls
  through to "the tile beside" when there is nothing to move; restyle by category, round or game; a partner clue's
  Goes to parts, its card words and its hint line in the phone preview; the short Q1…Qn tabs from five slides; no
  cards while Empty; no question above the answer on a No answer tile; a new card's Goes to by the tile's type.
- **Alt+← → on a tab, in every other home: swallowed, as today.** The shared strip calls `preventDefault` before it
  tries to move (`SlideTabs.svelte:299-302`), also when there is nothing to move, and nothing outside it handles the
  key on the Final's, the tiebreaker's or a slides round's page (`src/editor/Editor.svelte` has Alt handling only at
  `:373` and `:529`). Letting it through there would hand Alt+← to the browser, which is Back. So the fall-through is
  **a prop of the strip, off by default, that only the tile editor turns on, and it arrives with step 6**, not before.
- **Final**: its Goes to; "this Final / whole game" restyle; its choices with no Judge all, dimmed but kept while typed
  answers are off (`FinalEditor.svelte:218-228`); Think time its own number.
- **Tiebreaker**: no body at all while it is off; "the tied players" in its card words; no points, no reward.
- **Button**: the row's own quick Question / Answer / Worth / Who answers boxes in the Buttons list stay (D.6.3); the
  phone preview beside the slide or above the inspector by the window's width; Esc closes only the top window. **A
  slide added in the window takes the Theme's clue text, as today** (`QuestionDialog.svelte:84-92` calls
  `followClueText` on it; the shared strip's own add only copies the look of the slide before it,
  `SlideTabs.svelte:131-135`, `ops.ts:174-185`). The strip gains an optional `newslide(slide)` hook, called inside its
  add step; the window passes its `followClueText`. Without it a slide added to a button made before area N would come
  out plain where it is themed today.
- **All homes**: the three layouts; each home's own tooltips and card-limit words ("A Final holds 6 cards"); covers
  stay off cards on paste; Ctrl+V on a tab pastes a slide; the hooks e2e files find tabs by; each page's undo places.
- **A slides round** keeps `SlideTabs` with `plain`, untouched.

### E.6 Tests

- Unit (`*.svelte.test.ts` beside the body): the seven card steps once, run for each of the four holders (names in the
  history, the place, the Goes to start); the masked body opens no shut tab by key or menu and renders no answer or
  card words anywhere in its DOM (search the rendered text for the answer's and the card's words); `editedGame()` is
  the game read when `app.editGame` is set; a slide added in the window has the clue text's look; Alt+← on the first
  tab is `defaultPrevented` on the Final's page, and falls through only with the tile editor's prop.
- **E2E, which files drive the window today** (neither `questions.mjs` nor `popups.mjs` opens it: the first only reads
  the question's recap on the stage):
  - `tests/e2e/rpg.mjs:2325-2345` clicks "＋ Slide" by name and counts 3, then 4 tabs. **Outdated by step 2:** the
    button is "＋ Add slide"; the counts hold. Extend it there: duplicate, copy and paste, reorder, the tab keys and
    menu, a card duplicated and moved, an undo showing its tab, the question above the answer (step 3).
  - `tests/e2e/boardedit.mjs:923-998`, the window opened mid-show in one window (Answer shut, Peek, 📱 off): **must
    pass after steps 2 and 5**, and gains: no shut tab opens by ← → Home End, right-click or Shift+F10; nothing of the
    answer or the cards in the page before Peek.
  - `tests/e2e/cardaction.mjs:363-480` and `:511-525`, the window's layout at 1280×720, 1000×800 and more ("the slide
    keeping its size", "nothing scrolling sideways, the inspector's foot in reach"): **must pass after steps 2 and 5**.
    They are the checks most exposed to a full row of tabs and tools where three buttons were. If a size fails, the
    row wraps as the Final's does; the slide does not shrink.
- `finalcards.mjs`, `multislide.mjs`, `cardlimits.mjs`, `history.mjs`, `a11y.mjs` must pass unchanged after steps 4 and
  5. For step 6: `board.mjs`, `editorfeatures.mjs`, `editorfixes.mjs`, `multislide.mjs`, `partner.mjs`, `cardlimits.mjs`,
  `history.mjs`, `slideeditor.mjs`, `touch.mjs`, `a11y.mjs` unchanged.

### E.7 Docs and changelog

- `docs/SPEC.md` §5.2 and §5.3: one paragraph, "The Question editor", naming the four homes and what each head keeps;
  the Ask a question window's paragraph loses its own description of the short strip.
- `docs/CONSOLIDATION-SPEC.md` D.6.3: a note that the window now has the slide tabs it was specified with.
- Changelog lines are with the steps.

### E.8 Build steps

The owner's order is kept: the first thing a maker sees change is the button's window (step 2).

1. **The game being edited.** `editedGame()` in `SlideTabs.svelte:142`, `:152`, `:167`, `QuestionQuick.svelte:68`,
   `:80`, `:95`, `CardBar.svelte:57`, `QuestionOptions.svelte:51`.
   *Fixed: Edit board in a show: a question button's window checks a card's name, shows the countdown's default and
   styles new text by the game being played, not the editor's copy.*
2. **The button's window on the shared strip, with the mask.**
   - `SlideTabs` gains `masked` and `peeked` (E.4) and the optional `newslide` hook (E.5). Its Alt+arrows are not
     touched (E.5).
   - **The card steps.** The strip's `cards` prop needs all of a home's card steps (add, name, duplicate, move, delete,
     Same as the answer, On their phone; `SlideTabs.svelte:66-83`), and the window has only four of the seven
     (`QuestionDialog.svelte:97-123`: add, delete, Goes to, Same as the answer). So this step writes the seven once,
     as `cardSteps(holder, { name, place, goes, limit… })` in a new `src/editor/question/cardsteps.svelte.ts`, from
     the Final's set (`FinalEditor.svelte:85-149`, the fullest), and the window uses it; its own four go. The Final's
     and the tiebreaker's pages keep their own sets until step 4, which moves them onto the same module. (That is how
     the window can come first, as the owner asked, without a fifth copy that a later step deletes.)
   - `QuestionDialog` mounts the strip in place of `:209-254`; its `addSlide` (`:84`) and `deleteSlide` (`:94`) go
     (the strip's are used, with the hook); the window's undo part.
   *Changed: Ask a question: its window has the slide and card tools a tile's editor has (duplicate, copy and paste,
   reorder, the keys and the right-click menu on the tabs; a card can be duplicated and moved), and an undo shows the
   tab it changed.*
3. **The question above the answer** in the button's and the tiebreaker's answer preview (`previewabove`, `RecapNote`,
   as `FinalEditor.svelte:302`, `:308`).
   *Fixed: the tiebreaker's and an Ask a question button's answer preview show the question above the answer when 📺 On
   stream has it on, as the stream does.*
4. **`QuestionBody.svelte`, mounted by the Final and the tiebreaker.** The two pages become heads over it; their card
   steps are step 2's module. *No changelog line.*
5. **The button's window mounts the body.** *No changelog line.*
6. **The tile editor mounts the body, only if nothing visible changes.** The strip gains its fall-through prop for
   Alt+← → here (E.5), turned on by the tile editor alone. Build it, then run the e2e files E.6 lists for it. If every
   one passes unchanged and a side-by-side look at the window (a plain tile, five slides, a partner clue, an Empty
   tile, a No answer tile, a 💰 tile if area W is in; a narrow and a wide window) shows no difference, commit it. If
   any difference cannot be removed, **do not commit it**: the tile editor keeps its own strip, and this spec is
   complete without the step. *No changelog line.*

**Never ship alone:** step 2's mount without its mask (answers and card words would be on stream); step 2 without
step 1 (a paste in a show would bring files into the wrong game). Steps 4 to 6 each stand alone.

---

## Area C. A whole question copies between a tile, the Final and the tiebreaker

### C.1 Today

- A tile has "📋 Copy clue" and "📋 Paste clue here" on its menu (`src/editor/RoundEditor.svelte:674-675`), Ctrl+C and
  Ctrl+V, and drag. The copy goes to `clipboard.clue` (`src/lib/clipboard.svelte.ts:57`), written at
  `RoundEditor.svelte:394` and read at `:404-405`; nothing else writes or reads it (`clipboard.svelte.ts:175` only
  counts its files).
- The Final copies only as a whole round. The tiebreaker's tab menu has Open and Turn off and nothing else
  (`src/editor/Editor.svelte:483-496`). A button's question copies only as its button.
- A single slide crosses all of them (`SlideGroup`'s Copy slide and Paste slide). So "this tile should be the Final" is
  done slide by slide, and the notes, the choices and the cards are retyped.

**The report and the code.** Right on every point. The report's "(`RoundEditor.svelte:394-405`, `:675`)" holds. Its
tiebreaker menu lines are 3 lower now.

### C.2 The concept and its words

**A question is five parts: the question slides, the answer slide, the host notes, the choices and the 🤫 cards.** A
home is a tile, a Final or the tiebreaker. Everything else a home has is its **head**. Paste question keeps the head,
with one exception that rule 2 names (a tile's two ticks that say it has no question or no answer).

| Command | Where | What it does |
| --- | --- | --- |
| `📋 Copy question` | the Question editor's slide tools, right after "📋 Paste slide" and its ▾, in a tile's, a Final's and the tiebreaker's editor | puts the home's question in the one copied-clue slot |
| `📋 Paste question` | beside it | replaces the open home's five parts with the copied ones, as one undo step |
| `Use as the Final's question` | a tile's menu on the board page, after "📋 Paste clue here" | copy and paste in one step, onto the game's Final |

Not in a button's window, in the editor or in a show (answer 3). Not on a slides round. **Not on a tiebreaker that is
off:** the commands live in the Question editor's tools (answer 3), and an off tiebreaker has no editor, only its
"Include a tiebreaker clue" tick (`TiebreakerEditor.svelte:192-203`; the strip is mounted in the `{:else}`, `:234`).
The maker ticks it on, then pastes. Nothing is added to the off page or to the tiebreaker's tab menu.

The rules:

1. **Copy.** From a tile, `📋 Copy question` does what "📋 Copy clue" does: the whole tile goes in the slot (so the same
   copy also pastes as a clue on a tile). From a Final or the tiebreaker, a Standard clue is made from the five parts
   (`questionAsClue(holder)`, in the new `src/lib/questioncopy.ts`: `newClue()` with the parts cloned; no countdown, no ✍ tick, no
   value) and goes in the slot with `clipboard.clueFrom = 'final' | 'tiebreaker'` (null for a tile's copy:
   `copyTile`, `RoundEditor.svelte:393-397`, sets it so). What it uses is held as for a clue (`holdUsedBy`). An Empty
   tile copies nothing: "Nothing on this tile to copy".
2. **Paste question** replaces the five parts and keeps the head.
   - **Onto a Final:** its name, category, Think time, typed tick, rules and who plays are untouched.
   - **Onto the tiebreaker** (on): its own Countdown and ✍ tick are untouched.
   - **Onto a tile:** its Type, Value, Tile shows, 🎁, No Pass, Countdown, ✍ tick and `wager` are untouched. The one
     exception: a tile marked **Empty** or **No answer** has that mark taken off, because a question with an answer
     arrived, and the note says so ("· the tile is no longer Empty"). A 🤝 Partner clue refuses it: "A partner clue's
     cards are its game: make the tile Standard first" (its cards carry roles a pasted question does not have).
     (The owner's answer 9: a tile with a Type or a Value of its own keeps them; only the question changes.)
   - **"📋 Paste clue here" on the tile's menu still replaces the whole tile**, also with a Final's or the tiebreaker's
     copy in the slot: the tile becomes a Standard tile at the row's value, buzz-in, with the game's default clock,
     which is the report's narrow version word for word. One thing is added to it: when `clipboard.clueFrom` is
     `'final'` or `'tiebreaker'`, `pasteTile` (`RoundEditor.svelte:403-423`; the menu line `:675` and Ctrl+V `:474`)
     maps the cards as rule 5 does and its toast names the ones now going to nobody. Today it writes the copied clue
     onto the tile as it is, and a Final's cards go to "everyone playing", which a tile does not have.
3. **The clock and the typed tick never travel** through Paste question (answer 3). A pasted question brings no
   `timerSeconds`, no `everyone` and no `phoneAnswersOff`, in either direction.
4. **Choices** travel only from a home **whose typed tick is on**: a Standard tile with ✍ ticked (a wager tile
   likewise), a Final whose "Players type their answers" is ticked, the tiebreaker with ✍ ticked. A Standard tile keeps
   its choices when ✍ is unticked, where the editor no longer shows them (`ClueEditor.svelte:831-834`); pasted onto a
   Final, whose tick is on unless unticked, they would go to phones as live multiple choice the maker never saw. From
   any other tile kind, and from any home with the tick off, the pasted question has none. Where the receiving home's
   own tick is off, the choices arrive and wait, as that home keeps choices today, and the note says "· its choices
   show once ✍ is ticked".
5. **Cards.** Names stay; fresh ids; never more than `MAX_CARDS` (6: the first six, and the note says how many were
   left). Each card's Goes to is kept when the receiving home has it, else set to "nobody":

   | The card goes to | onto a tile | onto a wager tile | onto a Final | onto the tiebreaker |
   | --- | --- | --- | --- | --- |
   | whoever picked it (`picker`) | kept | nobody | nobody | nobody |
   | everyone else (`others`) | kept | nobody | nobody | nobody |
   | everyone playing (`playing`) | nobody | kept | kept | kept |
   | a partner clue's `giver`, `guesser`, `both` | nobody | nobody | nobody | nobody |
   | nobody | kept | kept | kept | kept |

   Covers on pasted slides behave as a slide paste does (off on cards).
6. **The note.** One toast, with Undo: "Pasted the question of Memes $400 onto Final Jeopardy!" and, when it applies,
   "· its Think time and typed tick are the Final's own" (first paste of a session only), "· 2 cards now go to nobody:
   Leader hint, Clue 2", "· 2 cards left out (a question holds 6)". When what was there had content, the step is
   marked `notify` as a clue paste is (`pasteTile`, `RoundEditor.svelte:407`).
7. **Between games.** What the question uses comes along by round 3's rule (`addCopied(game, pasted, clipboard,
   { live })`, `src/lib/roundcopy.ts:473`; MERGES-3-SPEC §X.2).
8. **Use as the Final's question.** With one Final: one line. With several: one line each, "Use as the question of
   Final round 2". With none: the line is there, greyed, hint "Add a Final Jeopardy round first". The editor stays on
   the board; the undo leads to the Final's tab. Not offered on an Empty tile or a partner clue.
9. **Two words for two things.** A **clue** is the whole tile (its Type, Value and marks with its question): the
   tile menu's "Copy clue", "Paste clue here" and "Clear clue" keep that word, as "✎ Edit clue" does. A **question**
   is the five parts: the new commands, their toasts and their History lines say "question" and nothing else. The
   slot holds whichever was copied, and each paste takes what its name says. (The report asked for one name; the
   owner's answer 10 keeps both words.)

### C.3 Model and repair

None saved. `clipboard` (not saved) gains `clueFrom: 'final' | 'tiebreaker' | null`. New, in a file of their own, `src/lib/questioncopy.ts` (so that area C touches no library file another lane is in):
`questionAsClue(holder)`, `pasteQuestion(target, kind, clue, from)` returning what it changed (cards set to nobody,
cards left out, marks taken off, choices waiting) for the note, and `mapCardTo(to, allowed)`, which `pasteTile` uses
too.

### C.4 Who sees what

Editor only. `SlideGroup.svelte` gains two optional props, `onquestioncopy` and `onquestionpaste` (and
`questionCopied`); with neither, the buttons are not drawn (a slides round, a button's window). It is mounted by
`ClueEditor.svelte:917` and by `SlideTabs.svelte:369`, so the commands are in every home **whether or not E's step 6
lands**. The handlers live in the home (before area E's body exists) or in `QuestionBody` (after): build C on whichever
is in `main` that day. Host panel, stage, phones: nothing. In a show the tile's, the Final's and the tiebreaker's
editors are not open, so there is no one-window case.

**Room for them.** Two more labelled buttons widen the "This slide" group, and two e2e checks pin it: at 1280×720 in
the clue editor the group ends on the tabs' line and inside the window (`tests/e2e/multislide.mjs:228-235`), and every
enabled button of the group has one look (`tests/e2e/editorfixes.mjs:1139-1166`). Build them as two buttons in the
group's look. If the first check then fails, they become **one** button, "📋 Question ▾", whose menu has the two lines,
in every home alike (never two buttons in one home and a menu in another). Either form is "beside Copy slide and
Paste slide", as the owner asked.

### C.5 What is kept

Tile to tile through the tile's menu, Ctrl+C / Ctrl+V and drag: exactly as today (a tile's own copy has every card
target a tile has, so `pasteTile`'s new mapping changes nothing for it). A copied button pastes as a button. Copy
round and Paste round still copy a Final as a round, and Ctrl+C on the Final's tab still copies the round. The
tiebreaker's off page and its tab menu are as today. No migration.

### C.6 Tests

- Unit, `src/lib/questioncopy.test.ts`: `questionAsClue` from a Final and from the tiebreaker (no clock, no tick); `pasteQuestion`
  onto each of the three homes from each (nine cases): the head untouched field by field, the five parts replaced, fresh
  ids; the card table above, row by row; six cards at most; a partner clue refuses; Empty and No answer taken off and
  reported. **Choices:** from a Standard tile with ✍ on they travel; from a Standard tile with ✍ **off** that still
  holds choices, none arrive on a Final; from a Final with typing unticked, none. **`mapCardTo` for a whole-tile
  paste:** a Final's copy has no card going to `'playing'` after it; a tile's copy is unchanged.
- E2E, extend `editorfeatures.mjs` (or `rounds.mjs`): tile to Final by the menu line and by Copy / Paste question;
  Final to tile by Paste question (the tile keeps its Type and Value) and by "Paste clue here" (a Standard tile at the
  row's value, its "everyone playing" card now "nobody", named in the toast); tile to the tiebreaker once ticked on;
  the tiebreaker's off page has no paste; Undo after each; the note's words; a paste between two games brings a
  picture along. `history.mjs`: the undo leads to the Final's tab.
- **Layout, must pass:** `multislide.mjs` and `editorfixes.mjs` (the two checks in C.4), and a look at the Final's and
  the tiebreaker's pages in a narrow window (the tools wrap under the tabs; nothing scrolls sideways).

### C.7 Docs and changelog

- `docs/SPEC.md` §5.2: "Copying a question between homes", with C.2's rules.
- *Added: Editor: 📋 Copy question and 📋 Paste question in a tile's, a Final's and the tiebreaker's editor move a whole
  question (its slides, answer, notes, choices and 🤫 cards) between them, and a tile's menu has "Use as the Final's
  question". Each keeps its own clock and its own typed-answers tick.*

### C.8 Build steps

1. `questionAsClue`, `pasteQuestion`, `mapCardTo` and their unit tests. *No changelog line.*
2. The two buttons in `SlideGroup`, the handlers in the three homes, the note, **and `pasteTile`'s card mapping with
   `clueFrom`**. *Added: … (the line above, without the menu line).*
3. "Use as the Final's question" on the tile's menu. *Added: Board: a tile's menu has "Use as the Final's question".*

**Never ship alone:** step 2 without the card mapping of step 1, on **both** pastes (a card would keep a Goes to its
new home lacks, and would be repaired to "nobody" only at the next load, with no note). Copy question on a Final must
not ship before `pasteTile` maps.

---

## Area K. The answer key lists the questions that buttons ask

### K.1 Today

`answerKeyHtml` (`src/lib/answerkey.ts:85`) prints each board's tiles, each Final and the tiebreaker. For an RPG or a
board game round it prints "RPG round: no clues to list" or "Board game round: no clues to list" (`:124-126`), though
its question spaces and riddles have answers. The tiebreaker is printed without its 🤫 cards (`:129-135`; a tile and a
Final have theirs, `cardsText`, `:74-78`). It is opened from the show (`src/play/Play.svelte:6238`), with the game
being played.

Round 1 settled this and it was never built: "D | Q8 the answer key | Lists every pop-up question by object or space
name (it's off stream)" (`docs/CONSOLIDATION-SPEC.md:5717`).

Every Buttons list in the game is already walked, with a name for each place, by `buttonLists`
(`src/lib/usage.ts:189`, not exported): an RPG object's buttons on every look of every screen, a board game's spaces
and zones (`placeButtons`, `src/lib/boardlists.ts:34`), wheel slices and die faces (`allOutcomes`, `usage.ts:363`),
old items and a token's Spend.

**The report and the code.** Right on each line (`answerkey.ts:124-126`, `CONSOLIDATION-SPEC.md:5717`, `usage.ts:189`).

### K.2 The concept and its words

The sheet lists every "❓ Ask a question" button's question, named by where its button is.

- **A board game round**: under the round's heading, a table **Where · Question · Answer · Notes**, one row per
  question, "Where" being the space's or zone's name ("Space 12", "Question", "Jail (zone)"). With none: "Board game
  round: no questions to list".
- **An RPG round**: under the round's heading, one line: "RPG round: its questions are under World: <name>, below"
  (an RPG's questions belong to its world, which several rounds can play, `RpgRound.world`).
- **After the rounds, before the tiebreaker**: a section per world that has questions, "World: <name>", the same table,
  "Where" being "<map> · <screen> · <object>". A question on an object that is on several looks of a screen is listed
  once, without the look (the same button id on two looks, else an object of the same name, is one question while it
  asks and answers alike: the same words, pictures, videos and sounds; a look's own version is listed too, by the look).
- Then **"Wheels, dice and tokens"**, when any of them asks a question: "Where" is "<wheel or dice>: <slice or face>"
  or "Token: <name>", as `buttonLists` names them.
- **Under Where**, small, as a tile's tags are: "worth 100", and "whoever set it off answers" or "everyone answers".
- **Question**: all its question slides and its choices, as a tile's (`question()`, `:55-59`). **Answer**: the answer
  slide's words. **Notes**: its host notes, then its 🤫 cards ("🤫 Card 1: …").
- **The tiebreaker's Notes** gain its 🤫 cards.
- No "played" mark for a button's question (the sheet marks played tiles by `session.used`, which has no entry for a
  button). A plain "Show a slide" pop-up and 💬 Talk are not questions and stay out.

### K.3 Model and repair

None.

### K.4 Who sees what

The host only: the sheet opens in a window of its own or is saved as a file, and is never drawn in the host panel or
on the stage (`answerkey.ts:1-4`). So it names secret spaces and hidden objects by their names, which the on-stream
checklist must not; that is the round 1 ruling's "(it's off stream)". Its red line "Keep this off stream: it has every
answer" stays.

### K.5 What is kept

Tiles keep their value, tags, "played" mark and the Daily Double note; the Final and the tiebreaker their tables; every
word from the game is escaped (`esc`, `cell`). The sheet's styles are unchanged (the new tables use `<table>` as the
boards' do).

### K.6 Tests

- Unit, `src/lib/answerkey.test.ts`: a board game round's questions by space and zone; an RPG world's, once across two
  looks; a wheel slice's and a token's; worth and who answers; choices with the right one marked; a button's cards; the
  tiebreaker's cards; "no questions to list"; a Show a slide pop-up left out; a name with `<` in it escaped.
  `src/lib/usage.test.ts`: `buttonLists` exported, its names unchanged (`coveredItems` and the Media list read them).
- E2E: `stream.mjs` and `a11y.mjs` mention the answer key; extend the one that opens it with a board game round's
  question, and keep its check that the sheet is not in the host panel.

### K.7 Docs and changelog

- `docs/SPEC.md` (the answer key's paragraph in §6.2): what it lists now. `docs/CONSOLIDATION-SPEC.md` Part 6: D Q8
  marked built.
- *Added: 🖨 Answer key: it lists the questions that ❓ Ask a question buttons ask (a board game's spaces, an RPG world's
  objects, wheel slices, die faces and tokens), each by where its button is, and the tiebreaker's 🤫 cards.*

### K.8 Build steps

1. `buttonLists` exported with a group for each list (`{ kind: 'round', id } | { kind: 'world', id } | { kind: 'tools' }`)
   and the screen's own name without the look; `questionButtons(game)` beside it (each `do: 'question'` action once per
   screen). The sheet's new sections and the tiebreaker's cards. One commit, the line above.

---

## Area N. A new "❓ Ask a question" button takes the Theme's clue text

### N.1 Today

🎨 Theme → Clue text is one look for the main text of every question and answer slide: board clues and their cards,
Finals, slides rounds and the tiebreaker (`clueSlides`, `src/lib/cluetext.ts:17-28`). A new tile, round, tiebreaker or
card takes it as it is made (`followClueText`, `:164`; callers at `ClueEditor.svelte:131`, `:213`,
`Editor.svelte:333-338`, `TiebreakerEditor.svelte:32`, `roundtools.ts:37`).

A new "❓ Ask a question" button does not. It is made with two plain text slides
(`src/editor/rpg/ActionListEditor.svelte:277`), and so is a board game's Question space
(`SPACE_KINDS`, `src/lib/boardgame.ts:842`, put on a space by `applySpaceKind`, `:878`). But a slide or a card **added
in its window** does take the look (`QuestionDialog.svelte:88`, `:102`). So inside one button's question, with a clue
text set, the first question slide and the answer are plain and the rest are themed.

**The report and the code.** The report's correction of its own finders holds: typing in either quick box does not
change the look (`setSlideText`, `src/lib/model.ts:2176`, makes a text box only when there is none, and a new button's
slides have one). The difference is the one above.

### N.2 The concept and its words

A question button's question and answer take the game's clue text **once, as the button is made**: from the "＋" of
any Buttons list (an RPG object, a board space or zone, a wheel slice, a die face, a token's Spend) and from making a
space a ❓ Question space. No word changes.

- **Ones already made stay as they are** (answer 5): nothing walks the game's buttons.
- **A later change of the Theme does not reach a button's question**, new or old (the report's option 2, not chosen),
  and neither does "Use this style elsewhere › the whole game": `clueSlides` is not widened.
- A pasted or duplicated button keeps the look it came with. An imported or pasted round keeps its buttons' looks.
- A text styled by hand is never touched: `followClueText` only writes fields still at a new text box's value
  (`followClueLook`, `cluetext.ts:156-161`).
- In a show (✎ Edit board), the game is the one being played: `editedGame()`.

### N.3 Model and repair

None. The look is written onto the new slides' text, as for a tile.

### N.4 Who sees what

The editor, and the stage when the question is asked: a new button's question looks like the board's clues. Nothing on
the host panel or the phones (phones get words, not looks).

### N.5 What is kept

The Question space's pre-filled words ("Write the question here", "The answer"). The sample game
(`src/lib/samples.ts:221`, `:248`) is left as it is: it has no clue text set. The clue text's protection of a card's
title on phones (`keepCardTitles`, `cluetext.ts:47`) is not involved: no card is made here.

### N.6 Tests

- Unit, `src/lib/cluetext.test.ts`: `followQuestionButtons(game, actions)` gives a new question button's two slides the
  clue text's font, colour and look, leaves a "Show a slide" button alone, and does nothing with no clue text set. A
  `*.svelte.test.ts` beside `ActionListEditor` (or `src/editor/roundtools.svelte.test.ts`'s pattern): "＋ Ask a
  question" with a clue text set makes themed slides; a button that existed is unchanged.
- E2E: extend `themes.mjs` (a clue text set, then a new question button on a board space: its question on the stage
  has the look; one made before the Theme was set has not).

### N.7 Docs and changelog

- `docs/SPEC.md` (the Clue text paragraph): "…and a new ❓ Ask a question button's question and answer, once, as it is
  made".
- *Changed: Theme: a new ❓ Ask a question button's question and answer start in the game's clue text, as a new tile
  does. Buttons already made keep their look.*

### N.8 Build steps

1. `followQuestionButtons(game, actions)` in `src/lib/cluetext.ts`; called in `ActionListEditor.svelte`'s `make`
   (`:277`) and by the two callers of `applySpaceKind` (`src/editor/boardgame/BoardGameEditor.svelte:710`, and
   `src/play/boardgame/BoardEditPanel.svelte:284` in a show, with `editedGame()`; the function itself has no game). One
   commit, the line above.

---

## Area R. One random-placement rule under Daily Doubles and Partner clues

### R.1 Today

Two systems that look alike over the board and are written twice underneath:

| | Daily Doubles | Partner clues |
| --- | --- | --- |
| Wanted number | `round.dailyDoubleCount`, left out = 1 | `round.partnerCount`, left out = none |
| Scatter | `randomizeDailyDoubles`, `src/lib/session.ts:1407-1444` | `randomizePartnerTiles`, `src/lib/ops.ts:431-461` |
| Where one may land | a Standard tile, not Empty, not ✍ (`:1425`); one a category; written tiles first; lower rows more likely | `partnerSpot` (`src/lib/partner.ts:368`): Standard, not Empty, not ✍, a written question and answer; the category with fewest first |
| What the tile gets | `type = 'dailyDouble'` | `placePartner` (`ops.ts:381`): rules, a card, a countdown |
| Taken off | `type = 'standard'` | `unplacePartner` (`ops.ts:412`): what placing gave goes, a card the host wrote stays |
| Counts | `dailyDoublesShort`, `Most`, `Over` (`src/lib/validate.ts:181-199`) | `partnerTilesShort`, `Most`, `Over` (`:210-224`) |
| Status line | `dailyDoublesLine` (`:244`) | `partnersLine` (`:258`); both through `placedLine` (`:236`) |
| Pre-game "Place now" | `placeDailyDoubles`, `src/play/host/pregame.svelte.ts:488-510` | `placePartnerTiles`, `:548` |

The two scatterers have the same three parts: count or take off what is there, list where one may land, pick until the
count is met. Their signatures are alike but **not the same**: both take `round, count, rand, { keepExisting }`, and the
partner one also takes `cardFrom` and hands it to `placePartner` (`ops.ts:431-436`, `:455`); Start game and Test this
round both pass `cardFrom: 'answer'` (`src/play/host/pregame.svelte.ts:554`, `src/App.svelte:906`). Both placers have the same skeleton:
scatter in the played game, then write the same tiles into the editor's copy as one step marked `during: 'play'`
(`:500-508`, `:564-578`). A third caller of both scatterers is Test this round, on a throwaway copy
(`src/App.svelte:887-908`).

**The report and the code.** Right on each line it names, and right that Start places only the missing ones and writes
them into the saved game, so they stay put on later shows.

### R.2 The concept and its words

No word, control or saved field changes. In code, one helper and two kind-rules:

```ts
// src/lib/placement.ts (new)
export interface PlacedKind<Spot> {
  is(clue: Clue): boolean;                       // is it one already
  mayLand(clue: Clue): boolean;                  // where one may land
  takeOff(round: BoardRound, clue: Clue): void;  // Randomize without keepExisting
  spot(cat: number, row: number, clue: Clue, round: BoardRound): Spot;
  choose(open: Spot[], state: { perCat: number[] }, rand: () => number): Spot | null;
  give(round: BoardRound, clue: Clue): void;     // what the tile gets
}
export function scatter<S extends { cat: number; row: number }>(
  round: BoardRound, count: number, rand: () => number, kind: PlacedKind<S>, keepExisting: boolean): number;
```

`randomizeDailyDoubles` and `randomizePartnerTiles` keep their names, files, signatures and callers and become a call
to `scatter` with their kind. The Daily Double's kind is a constant. **The partner kind is built for each call**,
`partnerKind(cardFrom)`, because `give(round, clue)` has no place for `cardFrom`: its `give` is
`placePartner(round, clue, cardFrom)`. Each kind's `choose` is its present picking code, moved, making **the same calls to `rand()` in the same order**, so a seeded scatter gives the board it gives today. (Each loop
calls `rand()` once a pick today, and the Daily Double's stops on an empty pool before it calls it, `session.ts:1433-1437`:
`choose` returning null without calling `rand()` keeps that.)

`validate.ts`: one `placedCounts(round, kind)` under the six count functions, which keep their names and what they
return. `pregame.svelte.ts`: one `placeKind(ri, kind, tell)` under the two placers, which keep their names; a kind
there adds its words for the step and the toasts, its wanted number, and what to write into the editor's copy.

### R.3 Model and repair

None. The four saved fields keep their names and their meaning when left out.

### R.4 Who sees what

Of the placement rule (steps 1 to 4), nobody sees anything. Steps 5 and 6 are fixes a maker sees in the editor after
Import rounds… or Paste round: R.9.

### R.5 What is kept

Each kind's landing rule. Partner clues placed before Daily Doubles at Start, so a Daily Double never lands on a new
partner clue. A partner clue taken off loses only what placing gave. Randomize per kind. Hand-placed ones never moved
by Start. At Start: a copy of the answer as the card whatever the round says (`cardFrom: 'answer'`, `:554`); tonight's
"play them as normal clues" switch; each board's placement written back as one undoable step; the toasts' words ("No
room for another Daily Double in …: one a category, on a standard tile"). `followDailyDoubles` and `followPartners`
(`ops.ts:467`, `:474`: the box follows a hand-made one) are untouched.

### R.6 Tests

- **First, before any change:** seeded tests that pin today's results, in `src/lib/session.test.ts` and
  `src/lib/ops.test.ts`: for four boards (empty tiles, a ✍ tile, hand-placed ones, fewer spots than the count), each
  scatterer with a seeded `rand`, with and without `keepExisting`: the exact tiles chosen and the number returned. In `src/lib/validate.test.ts`: the six count functions and the two lines on the same boards. **The boards are one
  fixture file** (`src/lib/placement.fixtures.ts`), which area W's step 2 also uses for its wager-tile cases (W.6): R's
  boards hold no wager tile, so R's pinned results stay unchanged when W adds its refusal, and W adds a fifth board of
  its own beside them.
- After each of steps 2 to 4 the same tests pass unchanged. `partner.test.ts` and `picker.test.ts` unchanged. (Steps 5
  and 6 have their own tests, in `src/lib/roundcopy.test.ts`: R.9.)
- E2E, unchanged and passing: `partnerrandom.mjs`, `pregame.mjs`, `partner.mjs`, `editorfeatures.mjs`, `smoke.mjs`.

### R.7 Docs and changelog

`docs/development.md`: one line naming `src/lib/placement.ts`. No changelog line for steps 1 to 4: nothing a user
would notice. Steps 5 and 6 each have a Fixed line (R.9).

### R.8 Build steps

1. The seeded tests of R.6. No production change.
2. `placement.ts`, the two kinds, the two scatterers calling it.
3. `placedCounts` under the six count functions.
4. `placeKind` under the two pre-game placers.
5. **A round's Move by is linked where its buttons are** (R.9, the first leftover). `src/lib/roundcopy.ts`,
   `src/lib/model.ts` (`linkMoverDice`). Its own commit, with its Fixed line.
6. **A thing the round brings is compared with this game's with both read the same way** (R.9, the second leftover).
   `src/lib/roundcopy.ts`. Its own commit, with its Fixed line.

Steps 5 and 6 share nothing with steps 1 to 4 (other files, other tests) and may be built before, between or after
them; they are in this area because it is the first of lane A and the two are small.

**With area W:** the build order puts R before W (Part 5), so W step 2 writes the wager tile's refusal as
`&& !isWagerTile(clue)` in each kind's `mayLand`, and in the two `Most` counts. Should W step 2 land first after all,
it is a line in each scatterer's own test, which R step 2 then carries into `mayLand`. Either way W step 4 (a maker can
make the tile) must not ship before the refusal is in.

### R.9 Two leftovers of round 3: dice links as a round comes in (steps 5 and 6)

Round 3's last review left two faults in `src/lib/roundcopy.ts`, in what `addBundledRound` (`:550-577`: 📋 Paste round
and 📥 Import rounds…) does with dice when the round comes from **another copy of this game** (same ids, other
content). They have nothing to do with random placement; they are built here because area R is first in lane A. Both
were reproduced by a unit test run at `2ebac07a` before this was written, and one way to fix each was tried against
`src/lib/roundcopy.test.ts` (all of it still passes). Lines are that commit's.

**How a round's dice come in today** (`addThings`, `:365-378`):

1. This game's own things are read with their by-name 🎲 Roll dice buttons linked as a load would link them (`own`,
   `:366`; `linkedThings`, `:393`).
2. The bundle's by-name buttons that name this game's saved dice are linked the same way (`linkedTo(game, bundle,
   clash)`, `:371`; `linkDiceIn`, `src/lib/model.ts:3825-3838`). **Except** for dice of this game whose id the bundle's
   own dice have under another name (`clash`, `:370`): those buttons stay by name, so that the next step does not carry
   them to the bundle's dice (round 3's fix `8c4803b6`, pinned at `roundcopy.test.ts:270-299`).
3. `settleNames` (`:273-344`) decides by name whether a token, stat, shop or 🤫 Card the bundle brings is this game's
   own (`fits`, `:315-316`); then `settleIds` (`:224-245`) gives a new id to anything that has an id of this game's but
   other content (`:232-233`), **wherever that id stands in the bundle**, a button's `diceId` included.
4. What the game has not got is added (`addSettled`, `:400-431`), a copy named apart ("d6 (copy)", `:411-415`), and its
   by-name buttons are linked now that it is in (`:420-429`).
5. `addBundledRound` then links the round's own by-name buttons (`:572`) and its Move by (`linkMoverDice`, `:573`;
   `model.ts:3758-3765`).

**Step 5. The Move by and the buttons must roll the same dice.**

- *The fault.* This game has saved dice `six`, named "d6" (6 sides). The round comes from a copy of the game where
  dice `six`, also named "d6", have 20 sides. In it: `mover: { kind: 'dice', dice: 'd6' }` (by name), a button
  `{ do: 'dice', dice: 'd6' }` (by name) and a button `{ do: 'dice', dice: 'd6', diceId: 'six' }` (linked; it is what
  brings the dice along, as `bundleRound` takes dice by id, `:15`, `:42-47`). After `addBundledRound` the game's dice
  are "d6" and "d6 (copy)"; **both buttons roll the copy, and the Move by rolls this game's "d6"**
  (`{ kind: 'dice', dice: 'd6', diceId: 'six' }`). In the game it came from, all three rolled the same dice.
- *Why.* The by-name button is linked to `six` in pass 2, and pass 3 moves every `six` in the bundle to the copy's new
  id. A Move by is not a button (`linkDiceIn` walks `do: 'dice'` only, `model.ts:3831`), so it is still by name when
  pass 5 runs, and by then "d6" names only this game's dice.
- *The rule.* A round's Move by that says dice by name rolls, after the round comes in, the dice its by-name buttons
  of that name roll. Which dice those are is not changed by this step (the test at `:294-298` holds it: "“d6” was
  those there, so both buttons go on rolling the copy").
- *Build.* The bundle's round's Move by is linked **in pass 2, under the same `clash` leave as the buttons, before
  `settleIds`**, so the new id reaches `mover.diceId` as it reaches a button's. One way, tried: `linkMoverDice` gains
  the optional `leave` that `linkDiceIn` has, and `addThings` runs it on the linked bundle's `round` when it has one
  (a 🎭 deal's bundle has none, `:603`). The call at `:573` stays: it links a Move by that pass 2 left by name.
- *Tests* (`roundcopy.test.ts`, beside `:270-299`):
  - the fixture above: `mover.diceId` equals both buttons' `diceId`, the copy's (`c.dice[1].id`), and is not `six`;
  - the `clash` fixture (there the dice `six` are named "Attack"; the Move by says "d6" by name): the Move by is this
    game's `six`, as the by-name button is, and a Move by that says "Attack" by name there rolls the copy;
  - a round with typed dice ("2d6") and one with no saved dice of that name: the Move by is as it came;
  - the game saved and loaded after the round came in keeps its undo history (`migrationKeeps`): a load finds nothing
    to link.
- *Older apps, saves.* Nothing new is saved: a `diceId` on a Move by is what a load writes today.
- *Changelog, Fixed:* "Dice: a board game round pasted or imported from another copy of the game rolls the same dice
  from its Move by as from its 🎲 Roll dice buttons, when it says them by name and its own dice came in as a copy
  (“d6 (copy)”). The Move by rolled this game's “d6”."

**Step 6. No second token that is the same as this game's.**

- *The fault.* This game has dice `six` named "d6" and a token "Potion" whose Spend button rolls "d6"
  (`onUse: [{ do: 'dice', dice: 'd6', diceId: 'six' }]`; still by name gives the same result). The round comes from a
  copy of the game where dice `six` are named "Attack" and the same Potion's Spend says `{ do: 'dice', dice: 'd6' }`;
  the round gives a Potion and rolls Attack by its link. After `addBundledRound`, `copied` is
  `['“Attack” dice', '“Potion” token']` and the game has **"Potion" and "Potion (copy)", whose Spend buttons are the
  same button, both linked to `six`**. It is the same with the token under another id there (matched by name). With
  no clashing dice in the bundle the Potion is this game's own and nothing is copied.
- *Why.* Because of the `clash` leave (pass 2), the bundle's Potion keeps its button by name, while this game's
  Potion is compared **linked** (pass 1). `settleNames`' `fits` (`:315-316`) and `settleIds`' `sameContent`
  (`:232-233`) see `diceId` on one side only and call the token another thing. Pass 4 then links the copy's button,
  which makes the two the same.
- *The rule.* Whether a thing the bundle brings is this game's own is decided with both sides' buttons read the same
  way: a button that rolls this game's saved dice by name and one linked to those dice are one button. It holds for
  every kind compared (a token, a stat, a shop, a wheel or dice whose slice or face holds such a button).
- *Build.* **The `clash` leave stays** (`:270-299` depends on it). The change is in what the bundle is compared
  against: for the dice that `clash` leaves by name, this game's own things are read by name too. One way, tried: in
  `addThings`, after `own` is made (`:366`), a button of `own` linked to a dice that `clash` names is read as
  `{ dice: <that dice's name> }` with no `diceId`. `own` is a copy made for the comparison (`linkedThings`), so nothing
  of the game changes by it.
- *Tests* (`roundcopy.test.ts`):
  - the fixture above, with this game's Spend button linked, and still by name, and with the token under another id
    there: each time `copied` is `['“Attack” dice']` alone, the game has one "Potion", the round's 🎁 or button that
    named the token points at it, and this game's own Potion is as it was;
  - a Potion that really differs (another price, or a Spend that rolls other dice) still comes in as "Potion (copy)",
    said in `copied`;
  - the same for a shop that sells the token and for a wheel whose slice rolls "d6" by name: this game's own, no copy;
  - `:270-299` passes unchanged.
- *Older apps, saves.* Nothing saved changes shape.
- *Changelog, Fixed:* "Import rounds…, Paste round: a round from another copy of the game no longer brings a second
  token, shop or wheel named “… (copy)” that is the same as this game's, when a button on it rolls saved dice by name
  and the round brings other dice of its own."

**Seen while checking, not built here.** Bringing the same round in a **second** time makes "d6 (copy 2)" beside
"d6 (copy)": `settleIds` gives the dice the first copy's id again (`:234`), then finds that copy under its new name and
calls it other content (`:232-233`). It is so before and after these two steps, it is not one of the two leftovers, and
no test above rests on it. Filed for the owner; a step for it would be a third commit here.

---

## Area Q. The checklist and the phone note reach a button's question and the tiebreaker's cards

**Built (the owner's answer 11).** These are follow-ups 2 and 3 of the report's "Every Question in the game", whose
choice (a) 1 reads "As follow-ups, the answer key first"; its option 3, "The answer key only", was not the one taken.
It is last in its lane.

### Q.1 Today

- The checklist (`src/lib/validate.ts`) walks every Buttons list for 🤫 Send a card buttons only (`cardsIn`, `:988`):
  an RPG object's (`:337-353`), a board game's spaces and zones (`:357-366`), tokens', wheels' and dice's
  (`toolButtonProblems`, `:1013`). A ❓ Ask a question button's multiple choice and its 🤫 cards are never checked.
- The tiebreaker has its question, answer and multiple-choice lines (`:457-475`) and none for its 🤫 cards. A tile's
  cards have theirs (`partnerProblems`, `:718-751`) and a Final's too (`finalCardProblems`, `:868-880`).
- The line before the game that says what a game uses phones for (`phoneUses`, `:124-137`; `phoneUsesLine`, `:142`)
  counts tiles' and Finals' cards, the 🤫 Cards and 🎭 deals, and tiles' and Finals' multiple choice. It leaves out the
  tiebreaker's cards and choices, a question button's, and every card a 🤫 Send a card button sends.

### Q.2 The concept and its words

1. **The tiebreaker's 🤫 cards** get the checks a Final's cards get (more than 6, an empty card with ⧉ Same as the
   answer, what of a card won't reach a phone, the card names), said as "The tiebreaker: Card 2 is empty…", going to
   the card.
2. **A question button's question** gets two checks, by the same shared functions:
   - its multiple choice (`choiceFaults`, `:755`): an empty choice, only one, two the same (warnings), none marked
     ✔ Right (a note), on a button with ✍ Everyone answers ticked, which is when play sends its choices to phones
     (`askedTyped`, `src/lib/buzz.ts:930-933`; unticked, they are kept, unused, as a tile's);
   - its 🤫 cards (`cardLines`, an empty card, more than 6, the names).
3. **No line for an empty question or answer on a button's question** (report (c) 1): an untouched ❓ Question space is
   pre-filled ("Write the question here"), and makers use Ask a question for dares and prompts the host judges.
4. **The words** start with where the button is, as the Send a card line beside it does: "`<round>`: a question on
   “`<space>`” has an empty choice"; "`<round>`: a question on “`<object>`” on “`<screen>`”: Card 1 is empty…"; "Token
   “`<name>`”: a Spend button's question has two choices the same".
5. **One window.** The checklist is on stream there, so a line about a question on a secret space, a hidden object or
   a 🔒 token uses the quiet words those walks already use, never the name: "`<round>`: a question on a secret space
   …" (`hushed`, `:115`), "… on a hidden object on “`<screen>`”" (`:349-350`), and a 🔒 token's as
   `toolButtonProblems` says it (`:1028-1030`).
6. **Not a flood.** A question on an object that is on several looks of a screen is said once (the `said` set,
   `:340`). In a board game round, each of the four multiple-choice faults is said **once a round**, going to the first
   space that has it, as a board's ✍ tiles are (`boardChoiceProblems`, `:766-771`): a 30-space trivia board gives four
   lines at most.
7. **The phone note** counts them: "🤫 secret cards" is also true for the tiebreaker's cards, a question button's cards
   and a 🤫 Send a card button anywhere; "✍ multiple choice" also for the tiebreaker with ✍ ticked and a question
   button with ✍ ticked that has choices. Its words do not change. (`validate.ts` already imports `usage.ts`, `:47`, and
   not the other way, so reading `buttonLists` there makes no cycle.)

### Q.3 Model and repair

None.

### Q.4 Who sees what

The maker in the editor's checklist; the host on the pre-game screen, which is on stream in one window (rule 5). The
phone note is on the pre-game screen's 📱 Phone buzzers card while buzzers are off. Nothing in a show, on the stage or
on phones.

### Q.5 What is kept

Board-only checks. A plain "Show a slide" pop-up and 💬 Talk are not questions and get no line. Slides rounds stay out
of the Question checks. Every existing line keeps its words (the Send a card lines, the tiebreaker's three). `byHand`
(`:162`) is not widened.

### Q.6 Tests

`src/lib/validate.test.ts`: the tiebreaker's card lines; a question button's choice faults and card lines on a board
space, a zone, an RPG object (once across two looks), a wheel slice and a token's Spend; the quiet words for a secret
space, a hidden object and a 🔒 token; four choice lines at most for a board of thirty faulty question spaces; no line
for an untouched ❓ Question space, a button's empty answer, or a Show a slide button; `phoneUses` true and false for
each new source. E2E: extend the file that reads the checklist in one window (search `tests/e2e` for "a secret space")
with a secret question space whose choices are faulty: its line is the quiet one.

### Q.7 Docs and changelog

- `docs/SPEC.md`: the checklist's list of what it checks; the phone note's sentence.
- *Fixed: Checklist: a ❓ Ask a question button's multiple choice and 🤫 cards, and the tiebreaker's 🤫 cards, are
  checked as a tile's are. Before the game, the note on what a game uses phones for counts them, and cards that
  buttons send.*

### Q.8 Build steps

1. The tiebreaker's card lines. 2. A question button's choice and card lines, in the three walks. 3. `phoneUses`. One
changelog line with the last. Build after area K: `phoneUses` walks every Buttons list by `buttonLists`
(`src/lib/usage.ts:189`), which K exports.

---

# Part 4. Where the areas meet

## 4.1 Files two or more areas touch

"Lane" is Part 5's: A is R (its two dice-link fixes included), W steps 1 to 3, K and Q (the library and the show); B is
N, E, C, W step 4 and E step 6 (the editor). **No source file is touched by both lanes.** Four things were arranged for
that: area C's new functions are in a file of their own (`src/lib/questioncopy.ts`, not `ops.ts`); every library and
play reader of a wager tile is in W step 3, so W step 4 is editor files only; N is in the editor's lane, where its one
line in `ActionListEditor.svelte` meets E's; and **the wager tile's 🎁 reward (answer 8) is split the same way**: giving
it, taking it back and saying it in a show are W step 3 (`src/lib/session.ts`, `src/play/Play.svelte`,
`src/play/host/FinalControls.svelte`, all lane A's already), and the editor's side is one tooltip in
`src/editor/ClueEditor.svelte` in W step 4 (lane B's already). The reward adds no file to either lane.

| File | Areas | Lane | Note |
| --- | --- | --- | --- |
| `src/editor/ClueEditor.svelte` | C (handlers, until E step 6), W step 4 (the Type box, and the 🎁 chip's tooltip on a wager tile), E step 6 | B | One at a time; E step 6 last |
| `src/editor/SlideGroup.svelte` | C (two buttons), E (mounted by the body) | B | C's props are optional, so order does not matter |
| `src/editor/SlideTabs.svelte` | E (mask, `editedGame`, the hook, the Alt prop), C (passes the two handlers through) | B | E step 2 before C step 2 |
| `src/editor/FinalEditor.svelte`, `TiebreakerEditor.svelte` | E (heads over the body), C (handlers) | B | E step 4 before C, so the handlers are written once, in the body |
| `src/editor/RoundEditor.svelte` | C (the menu line, `pasteTile`'s mapping, `copyTile`), W step 4 ("Make it a…", the ticks, the badge) | B | Different places in the file |
| `src/editor/rpg/ActionListEditor.svelte` | N (`make`, `:277`), E step 2 (the window's mount, `:1075`) | B | N first: it is small and E then builds on it |
| `src/lib/ops.ts` | R (`randomizePartnerTiles`), W step 1 (`setClueType`, `noPassFixed`) | A | Different functions |
| `src/lib/session.ts`, `src/lib/partner.ts` | R, W steps 1 to 3 (in `session.ts`, the reward's `rewardDue` branch and `finalJudge`'s call are W step 3) | A | R first |
| `src/lib/model.ts` | R step 5 (`linkMoverDice`'s `leave`), W step 1 (the two fields, `isWagerTile`, repair) | A | Different functions. No lane B area edits it |
| `src/lib/roundcopy.ts` | R steps 5 and 6 | A | Area C (lane B) calls `addCopied` there and edits nothing in it |
| `src/lib/validate.ts` | R (counts), W step 2 (`Most` counts), W step 3 (the one skip, the hushed choice lines), Q (the button walks, the tiebreaker, `phoneUses`) | A | Each in its own functions; R's shared fixture serves all three |
| `src/lib/answerkey.ts` | W step 3 (`clueTags`), K (the new sections) | A | W first |
| `src/lib/usage.ts` | K (exports `buttonLists`), Q (reads it) | A | K before Q |
| `src/play/Play.svelte`, `src/play/HostPanel.svelte`, `src/play/host/*`, `src/play/Board.svelte`, `src/lib/toolset.ts` | W steps 1 and 3 only | A | No other area edits play. (N's one line in `src/play/boardgame/BoardEditPanel.svelte` is a file W does not touch) |
| `tests/e2e/wagertile.mjs`, `scripts/e2e-shard.mjs` | W step 3 (the file, its shard line, the show half), W step 4 (the editor half) | A, then B | The one file both lanes write, in turn: W step 4 starts only when W step 3 is in `main` |
| `CHANGELOG.md`, `docs/SPEC.md` | every area | A and B | Both lanes add lines under `## Unreleased` and paragraphs in SPEC: small conflicts on a rebase, never one of meaning |

## 4.2 Migrations

None. No area changes a saved shape except W's one optional field, which needs no migration: a game without it is a
game with no wager tile. `GAME_VERSION` stays 2. No stamp is added, so `migrationKeeps`
(`src/lib/roundcopy.ts:121-129`) keeps every draft's undo history. (One draft loses it once: a game in which an older
app changed a wager tile's Type, when W.3's repair puts the tile right.) A show's own state gains one optional field
too, `FinalState.picker`, written only for a wager tile; a kept show without it is a show with no wager tile up, and an
older app does not read it.

## 4.3 What an older app does with a new save

"An older app" is any build from before area W. Only area W saves anything new.

| What | An older app |
| --- | --- |
| A 💰 Everyone wagers tile, opened and edited | Shows and plays it as a plain Standard tile for its value (an Everyone answers tile if ✍ is ticked). It keeps the `wager` field when it saves, so the tile is a wager tile again in a current app |
| A 💰 tile, when a show is **started** there, or 🔀 Randomize is pressed | To an older app it is a Standard tile, so its Start and its Randomize may land on it. Start places `dailyDoubleCount ?? 1` Daily Doubles, one by default on every board, on a non-empty Standard tile without ✍, lower rows more likely (`session.ts:1425`, `pregame.svelte.ts:493`), and **writes `type: 'dailyDouble'` into the saved game** (`:500-508`); the partner placer does the same by `partnerSpot` (`src/lib/partner.ts:368`). The tile then plays as a Daily Double or a partner clue in that app, for good. **A current app puts it right as it loads the game:** `wager: true` beside another type makes the tile Standard, so a wager tile, again (W.3's repair). The board is then one Daily Double short, and a current app's Start places the missing one elsewhere. A wager tile with ✍ ticked is never landed on (both placers skip ✍ tiles) |
| A 💰 tile whose Type a maker changed by hand in an older app | The same repair makes it a wager tile again in a current app, which is not what that maker meant. To give such a tile another Type for good, change it in a current app (which takes the field off). A partner clue an older app placed on it leaves its rules, its card (now going to nobody) and its 45 s countdown on the tile |
| A wager tile's cards that go to "everyone playing" | Repairs them to "nobody" as it loads (`repairCards`, `model.ts:3022-3035`) and saves them so. Back in a current app they go to nobody until set again. The checklist says nothing; SPEC §4 does |
| A show kept with a wager tile up (`phase: 'final'` on a board), opened by "▶ Resume it" or a reload | **It does not resume cleanly.** A plain resume runs `migrateSession` only (`src/App.svelte:213-218`), and nothing there or anywhere else compares the phase with the round. The older app stays in the Final's phase on a board, where it finds no Final (`currentFinal`, `session.ts:1473-1476`): the panel shows a box named "Final" with the tile's players and wager rows; the stage is blank at the category, the question and the answer; phones are asked nothing; every verdict is refused ("Enter X's wager first"). Its ways out leave the board: "◀ Previous round" at the wagers, or the blue button, which goes on to the **next round** (or the results). The tile's state is put away under its id as it leaves, and coming back to the board by the round bar shows the tile unplayed, where it plays as a plain tile. Points its reveals already gave stay in the score log |
| The same, in a game born in version 1 (its Final still has the id `'final-v1'`) | Worse: the older app's `migrateSession` moves the show to that Final round (`session.ts:2470-2474`) with the tile's players and wagers in it, and judging there scores the tile's wagers as the Final's. Leaving that round and coming back starts the Final afresh under its own id |
| The same show, opened by "Resume with my edits" | `rebase` finds the phase does not fit the round (`fits`, `session.ts:2379-2393`), enters the board and puts the state away. The tile is on the board, unplayed |
| Score log rows tagged `final:<clue id>` | Listed as any Final row; no Final round has that id, so nothing else reads them |
| A 💰 tile's 🎁 reward | Nothing new is saved for it (`onRight` on a tile, `gain` on a score event: both exist today). Played there, the tile is a plain tile and gives its reward as one does: to whoever its ✔ marks right. In a show kept by a current app, the rewards a wager tile's judgments gave are counted there too: tokens are added up from every score event still counted, whatever its tag (`gainSum`, `src/lib/toolset.ts:248`), and they go with their rows when one is turned off in its 📜 Log |
| Everything from areas E, C, K, N, R, Q | Nothing to read: no saved shape changed. A question pasted by C is ordinary saved data |

**Why the kept-show rows are accepted, not designed away.** A show in progress is kept in the browser's own storage,
so an older app meets one only when two copies of the app share that storage (two downloaded files, or an app put
back to an older version) **and** the show was left with a wager tile up. The way round it is to finish or leave the
tile ("↩ Back to the board") before closing. If it happens in a game not born in version 1, nothing is lost: the state
is put away, the scores stay, the board comes back by the round bar. In a version-1 game, a verdict given on that screen
before the host leaves it scores a tile's wager as the Final's; it is in the 📜 Log and can be taken back there. Saving the show in another shape while a tile is up (so that an older app
would find a plain board) was weighed and not taken: it adds a save-and-load pair that every reload of every current
show would go through, for a case this rare. SPEC §4 says all of the above in the maker's words.

## 4.4 Phones (`buzzer/`)

No change to the protocol (`src/lib/buzzproto.ts`), the server (`buzzer/src/room.ts`) or the phone page
(`buzzer/phone/main.ts`), so there is nothing to deploy and no "older room" case.

- A wager tile's wagers are asked as a Final's: `wagerAsk` (`src/lib/buzz.ts:1159-1172`) sends `kind: 'final'` and
  `id: 'final:<clue id>'`, which the server already accepts (`room.ts:2347`).
- Its typed answers are asked by `finalAnswerAsk` (`buzz.ts:1028-1049`), which follows `phoneAnswersOff` of the view,
  that is, the tile's ✍ tick.
- The phone's words for kind `'final'` never say "Final": the line above the box is the status text the app sends
  (`buzz.ts:397-405`, "Everyone wagers · Memes" by the view's name and category); the box says "Your wager (shown on
  stream at the reveals)" (`main.ts:2636-2642`), the answer box "Type your answer" (`:2991`), the verdict "✔ Right!
  +$1,200". All true of the tile.
- The tile's 🎁 reward reaches a phone with no change either: every kind of result, the Final's too, carries what
  changed on that player's plate in the same step (`extra`, `src/lib/buzz.ts:1392-1397`; the phone prints it,
  `buzzer/phone/lines.ts:42`, pinned for kind `final` at `buzzer/phone/lines.test.ts:98`): "✔ Right! +$1,200 · 🎟 +1".
  Only tokens the plates show viewers are said, so a 🔒 token never reaches a phone this way.
- No test contacts the real server: `wagertile.mjs` and `phonewager.mjs` start a local one with `startBuzzer()`.

## 4.5 One window, in one list

1. A wager tile's wagers and typed answers are hidden from viewers by `forViewers`, because they live in
   `session.final` and `session.finals` (W.4). A unit test pins it.
2. The host panel's wager screen for a tile is the Final's, which already shows no wager, no typed answer and no pick
   before its reveal in one window.
3. The `💰` badge is drawn by `hostMarks` only (`src/play/AudienceView.svelte:1006`: the host's mirror, never the
   stage), as ⭐ is.
4. A wager tile's cards are offered by their names only once the tile is up: in its own panel, and in 🤫 Send a card…,
   where an unplayed tile's cards are left out in one window (`openId`, `CardSend.svelte:195`, `:209`), as any tile's.
   The host panel's words for a tile never say "Final" or name the next round (W.4's wording table; an e2e check).
5. The button's Question window opened in a show is masked until Peek: no answer, card, note or right choice by tab,
   key, menu or tooltip (E.4). "📱 On their phone" stays off there and the 🎁 stays hidden.
6. 📋 Copy question and 📋 Paste question are not in the button's window, so a hidden answer never reaches the
   clipboard from a window on stream (C.4).
7. The answer key is never drawn in the panel or on the stage (K.4).
8. The checklist is on stream before the game: a wager tile's choice and card lines are hushed there (W.4), and so is
   a line about a question on a secret space, a hidden object or a 🔒 token (Q.2).
9. The stage keeps its size in every area: nothing is added around it. A wager tile's reward adds nothing to the
   reveal card either: viewers see the token change on the plates.
10. A wager tile's 🎁 reward that gives a 🔒 token is given quietly. The panel says "a token" on the ✔ Right of every
    row not yet judged right, whoever would or would not get it, nothing of it on a row judged right, given or not,
    and "a token: not given" in its toast; History, Undo and the Log leave
    the part out; the tile's badge, the plates and the phones never show it (W.4, "The 🎁 reward"). The one new call
    passes the panel's viewer (`panelViewer(!dual)`); an e2e check in one window looks for the token's name in the
    panel at every step of the tile.

---

# Part 5. Build order

Every step is a commit or a few, straight to `main`, each with its changelog line under `## Unreleased` where it has
one. No version is bumped.

**Two lanes, to be built at the same time in separate checkouts.** Areas that share a source file are in one lane
(4.1): no file under `src/` is edited by both.

- **Lane A, the library and the show:** R1, R2, R3, R4, R5, R6, then W1, W2, W3, then K, then Q. (R first: W2 is then
  one line in each kind's landing rule, and R's seeded tests are pinned before W touches the same functions. R5 and R6
  are the two dice-link fixes of R.9: they share nothing with R1 to R4 and can be built at any point before W1. W
  before K and Q, so that lane B's W4 is not kept waiting; W3 holds the tile's 🎁 reward in a show. K before Q: Q reads
  what K exports.)
- **Lane B, the editor:** N, then E1, E2, E3, E4, E5, then C1, C2, C3, then W4, then E6 if it qualifies. (N first: it
  is small, and E2 then works on the same file. E's body before C, so C's handlers are written once. W4 before E6, so
  E6's "nothing visible changes" look is taken on the tile editor as it will stay.)

A good single order, for one builder: R1–R6, W1–W3, K, Q, N, E1–E5, C1–C3, W4, E6.

**A third lane is possible and not planned:** K and Q could be built apart from lane A, at the price of two shared
files (`src/lib/validate.ts` with R and W, `src/lib/answerkey.ts` with W step 3's one line). They are small; the
price is a rebase, not a risk. Do it only if a third builder is idle.

**Where the lanes meet:**

- **W4 waits for lane A.** It needs W1, W2 and W3 in `main`, and it adds the editor half to `tests/e2e/wagertile.mjs`,
  which W3 made. If lane B reaches it first, it does E6 and then waits; W4 then changes only the tile editor's head
  (Type, ticks), which E6 leaves in `ClueEditor.svelte`.
- **`CHANGELOG.md` and `docs/SPEC.md`:** both lanes add to them. Keep each lane's lines under `## Unreleased` and
  rebase before each push; the stamp at a push moves them all.
- **The words a wager tile's editor uses** (W4, lane B) and **the words its show uses** (W3, lane A) are both W.2's
  table: neither lane rewords it without the other. The same goes for the 🎁 reward: lane A gives it (W3), lane B's
  chip promises it (W4), and both go by W.2 rule 10.

**What is pushed together, never apart:**

- W4 only after W1, W2 and W3 are in `main`, the reward's commit of W3 included (W4's 🎁 chip would otherwise promise
  what nothing gives).
- W1's `currentFinal` change with its `forViewers` test and the `migrateSession` guard; W3 with its wording table; W3's
  reward with the test that a real Final gives none.
- R5 and R6 each with its tests; neither waits for the other or for R1 to R4.
- E2's mount with its mask; E2 after E1.
- C2 with C1, and with `pasteTile`'s card mapping.
- R2, R3, R4 each only with R1's tests already in and passing unchanged.
- Q after K.

**Checks for a step:** `npm run build`, `npm run check`, `npm test`, `npm run format`, then the e2e files the step's
area names, by `node scripts/e2e-shard.mjs <names> --quiet`. A new e2e file is added to a shard
(`node scripts/e2e-shard.mjs --check`). `npm run gate` in the background before a push that ends an area. No test
contacts the real buzzer server or GitHub.

---

# Part 6. Answers, choices and corrections

## 6.1 The owner's answers, and where each is built

| Answer | Built in |
| --- | --- |
| 1. Two round kinds; no row, rename or line under the board | Nothing is built; Part 1 "Not built" |
| 2. One Question editor body, in the order given | Area E; the order is E.8's (button's window, then Final and tiebreaker, then the tile only if nothing visible changes) |
| 3. A whole question copies between tile, Final and tiebreaker; not buttons; the commands' places; clock and tick stay | Area C |
| 4. The answer key lists pop-up questions | Area K |
| 5. A new button's question takes the clue text; old ones stay | Area N |
| 6. The Everyone wagers tile, now, beside the Final, no migration, on the Final's machine | Area W |
| 7. One random-placement rule in code; nothing visible | Area R, steps 1 to 4 (its steps 5 and 6 are round 3's two leftovers, not an owner's answer: R.9) |
| 8. An Everyone wagers tile gives its 🎁 reward to every player judged right; taken back and given again with the judgment, one step for Undo; never the Final | W.2 rule 10; W.4 "The 🎁 reward" (lane A, W step 3: `rewardDue`, `finalJudge`, `judge`, ✔ Right's title); the editor's chip and its tooltip (lane B, W step 4); tests in W.6; 4.3 to 4.5 |
| 9. Paste question on a tile with a Type or Value of its own changes only the question | C.2 rule 2, as it stood |
| 10. Both words stay: Copy clue (the whole tile), Copy question (its parts) | C.2 rule 9, as it stood |
| 11. Area Q is built | Area Q, last in lane A |

Report sub-choices taken as option 1: part 1 (b) 1, (c) 1, (d) 1; merge 1 (b) 1 and (c) 1; the copied question (a) 1
(the narrow version: its result on a tile is "Paste clue here", C.2 rule 2) and (c) 1; "Every Question in the game"
(a) 1 (as follow-ups, the answer key first: areas K, N and Q) and (c) 1 (no line for an empty answer on a button's
question, Q.2); Daily Doubles and Partner clues (a) 1.

## 6.2 The spec's own choices

Each has a safe default and is one small step to change. Four of them went to the owner and came back (answers 8 to
11): item 6 was reversed, items 20, 24 and 29 were confirmed. They keep their numbers here.

1. **W: the tile is a field on a Standard tile (`wager: true`), not a sixth `ClueType`.** So an older app keeps it.
2. **W: play uses the Final's state with the clue's id, and `session.currentClue` stays null.** So no clue reader has
   to be audited and wagers are private by the same code.
3. **W: everyone plays, whatever their score.** ⚖ Classic Final and a Final's 0-or-less rule do not reach a tile; the
   host can untick anyone; a player with less than the wager floor may wager up to it, as on a Daily Double.
4. **W: the tile's clock is the tile's Countdown** (blank: the game's default, which is none in a new game; 0: none),
   started with the question.
5. **W: the tile's ✍ tick decides typed answers**, shown with the Final's words; off by default.
6. **W: the tile's 🎁 reward goes to every player judged right** (the owner's answer 8, which reversed this spec's
   first choice, "no 🎁 reward"). What is still the spec's own under it: "the tile's reward" is what `tileReward` gives
   any tile (its own, else its category's, else its row's, as a Daily Double's); one of a kind goes to the first judged
   right and is not handed on by itself; the stage says it by the plates alone, with nothing added to the reveal card;
   the panel says it in ✔ Right's title, not on the button.
7. **W: Misses follow the board's rule**, as a Daily Double's.
8. **W: the pick after it never goes to "whoever was right"**; seat-order and alternating rounds pass it to the seat
   after whoever picked the tile, and who picked it is kept with the tile's state, so a second close gives the same.
9. **W: the ways out are the Final's own, turned to the board.** "↩ Back to the board" only at the wagers (where a
   Final has Previous round), leaving the tile unplayed with its wagers kept; from the question Ctrl+Z leads back
   there; the blue button's last step closes it as played, also when nobody plays. No new control at the question or
   the answer.
10. **W: the stage says EVERYONE WAGERS** where a Final shows its name; the maker cannot rename it. The emoji is 💰.
11. **W: the think music plays only when a clock starts with the question** (the same cue as the Final's); a tile
    with no clock has none.
12. **W: No answer is not offered on a wager tile; No Pass is shown ticked and fixed.**
13. **W: its cards go to "everyone playing" or "nobody" and last until the tile closes.**
14. **W: a tile that says `wager: true` beside another Type is made a wager tile again as it loads.** Only an app
    that does not know the field can leave it so (4.3). The other ways were a silent delete (the maker's wager tile
    would be a Daily Double for good after one show in an older app) or keeping it asleep with a checklist line (a
    job for the maker each time). The cost is 4.3's third row: a Type changed on purpose in an older app is undone.
15. **W: a show kept mid-tile is saved as it is**; what an older app then does is said in 4.3, not designed away.
16. **W: closing a tile nobody played is a logged step** (a Final gone past the same way is not): the tile is marked
    used by it, and Undo has to be able to take that back.
17. **E: an undo in the button's window finds its tab by a part only that window reads**; nothing navigates to a
    button's question when the window is closed.
18. **E: the body is a new file, `src/editor/question/QuestionBody.svelte`**, and step 6 has a stop rule. The seven
    card steps are a module the window uses first (step 2).
19. **E: a slide added in the button's window keeps taking the clue text**, by a hook on the shared strip.
20. **C: Paste question replaces the five parts and keeps the head of the receiving home, a tile's Type and Value
    included** (Empty and No answer excepted). The report's narrow version, "a Standard tile at the row's value", is
    what "Paste clue here" gives with the same copy. Confirmed by the owner's answer 9.
21. **C: a 🤝 Partner clue refuses Paste question.**
22. **C: the two commands are two buttons in the slide tools**, after "📋 Paste slide"; one "📋 Question ▾" button if
    they do not fit (C.4).
23. **C: only "Use as the Final's question" is on the tile's menu, and nothing pastes onto a tiebreaker that is
    off.** The report's option (b) 1 also names the menu line for the tiebreaker; the owner's answer names the Final's
    only, and puts the commands in the Question editor, which an off tiebreaker does not have.
24. **C: "clue" stays the word for the whole tile and "question" is the word for the five parts.** Confirmed by the
    owner's answer 10.
25. **C: choices travel only from a home whose typed tick is on.**
26. **K: RPG questions are listed by world, after the rounds; wheels, dice and tokens in one section; no "played"
    mark for a button's question.**
27. **N: the look is taken once, as the button is made, also by a ❓ Question space; a later Theme change does not
    reach it.**
28. **R: the six count functions and the two placers keep their names**; the join is under them.
29. **Q: built as the report's option 1 reads**, last in its lane. Confirmed by the owner's answer 11.
30. **R: round 3's two dice-link leftovers are built with area R** (steps 5 and 6, R.9), each as its own commit with a
    Fixed line. A third fault seen while checking them (the same round brought in twice makes "d6 (copy 2)") is filed,
    not built.

## 6.3 Where the report and the code disagreed

| The report says | The code at `d2dd360d` |
| --- | --- |
| Lines are those of `c5ee14eb` | `d2dd360d` is four commits on; `model.ts` is +2 from `:3808`, `Editor.svelte` +1 from `:17` and +3 from `:338`. The tiebreaker's tab menu is `Editor.svelte:483-496` |
| `HostPanel.svelte` among "four play files" | Right, and the file is `src/play/HostPanel.svelte` (not under `host/`). The counts hold: 27, 11, 6, 7; `currentFinal` has 22 callers besides its definition |
| The Final's card steps at `FinalEditor.svelte:85-149` | Right; `setPhoneAnswers` (`:133-143`) sits inside that range and is the Final's own, not a card step |
| The button walk to build on is `usage.ts:189` | Right; it is `buttonLists`, and it is not exported |
| "the copied-clue slot has one writer and one reader" | Right (`RoundEditor.svelte:394`, `:404-405`); `clipboard.svelte.ts:175` also reads it, only to count the files it holds |
| The window's card "can't be duplicated or moved" | Right; and its "📱 On their phone" is already held off while masked (`QuestionDialog.svelte:266`), which the shared body keeps |
| A "Final clue" tile kind would open in an older app as a plain tile | Right for a new `ClueType` (`model.ts:3272`); a new field on a Standard tile is kept, which is what W uses |
| "No game-history step is recorded in play, so the window's new Move, Paste and Delete have no Undo there" | Half right: no editor step, but ✎ Edit board's Buttons box holds one play step open for the visit, and Ctrl+Z takes the lot back (E.4) |
| The two scatterers have "the same signature" | Alike, not the same: the partner one takes `cardFrom` (R.1) |
| The narrow copy: a tiebreaker that is off is turned on by a paste | No place to paste from: an off tiebreaker draws no Question editor (C.2) |

Nothing else the report states about the code this spec builds on was found wrong (also checked: `samples.ts:528`, `GAMES-MAKER-SPEC.md:323-330`, `CONSOLIDATION-SPEC.md:2113-2120`, `rankops.ts:26`, `toolset.ts:514-515`, `model.ts:3639-3645`). Its figures for the designs that were turned down (the row's 14% shorter tiles, seven kinds of key in a kept show, 28 e2e files) were not re-checked: nothing here rests on them.

## 6.4 What the review of this spec changed

The first draft was read against the code by reviewers; these are the places it was wrong, each fixed above.

| The draft said | The code, and the fix |
| --- | --- |
| A reload in an older app "finds the phase does not fit the round, enters the board" | `fits` runs only for Resume with my edits. A plain resume stays in a Final on a board, and in a version-1 game jumps to the Final round. 4.3 says so; the current app's `migrateSession` line is guarded (W.4) |
| "`FinalState` gains nothing"; the open takes "the picker now" | A reopened tile forgot who picked it, and a second close skipped a seat. The picker is kept with the state (W.3, rule 11) |
| Round changes while a tile is up; `enterRound` marks it used at the reveals | No round bar exists while the phase is `'final'`. Rule 13 lists the real ways out |
| "It differs in three places only" | Some twenty lines say "Final" or name the next round. W.4's wording table, and an e2e check |
| `finalNext` calls `closeWagerTile` | An import cycle. The branch is in `finalNextStep` (W.4) |
| One `finalSeconds` helper, 0 for no clock | Four places, four meanings; the default tile has no clock (W.4, "The clock") |
| `clearClue` deletes `wager`; `isWagerTile` tests Empty; repair "in the clue loop" | Clear keeps the type today; Empty keeps cards; cards are repaired inside `repairPartner` (W.3) |
| Only KINDS and the badge named in the board page | The menu's ticks, its ✍ line, the ✍ badge, the host board's mark, the answer key's tag, `noPassFixed` (W.4) |
| Readers of a tile's points not listed | `tilePoints` (W.3, W.4) |
| CardSend lists the tile's cards with the Finals' | They are in the tiles list already; the change is `openId` (W.4) |
| An older app's Start not mentioned | 4.3's second row, and the repair that puts it right |
| E step 2 gives card duplicate and move from the strip alone; drops the clue text on an added slide; stops swallowing Alt+arrows everywhere | The card steps module (E.8 step 2); the `newslide` hook; the Alt prop arrives with step 6 (E.5) |
| E.6 names `questions.mjs` and `popups.mjs` | The window is driven by `rpg.mjs`, `boardedit.mjs` and `cardaction.mjs` (E.6) |
| A Final's copy pastes as a clue "unchanged" | `pasteTile` now maps its cards (C.2 rule 2) |
| A paste turns an off tiebreaker on | Dropped (C.2) |
| Choices travel from "a Standard tile" | Only with its ✍ ticked (C.2 rule 4) |
| "Both scatterers have the same signature" | `partnerKind(cardFrom)` (R.2) |
| A wager tile's choice lines in the checklist "under the tile's name" | On stream before the game in one window: hushed, as a tile's card lines are (W.4) |
| Readers of the `final:` tag not searched | Searched; two look a round up by it and neither is reached by a tile's events (W.4) |
| Three lanes that "do not touch each other's files" | They did (four files). Two lanes now, with no shared source file (4.1) |

Three review points were not taken as written: `Play.svelte:638` ("Who plays this Final is set already") cannot be
reached by a tile, so it has no tile wording; the ⌨ Keys list's group named "Final" stays, as it names the Final
whatever is up; and E's steps were not reordered "body first", because the owner's order puts the button's window
first (the card steps module gives the same result).

## 6.5 What the owner's last answers changed

Answers 9, 10 and 11 confirmed what was written: only the sentences that said "until the owner answers" went (C.2
rules 2 and 9, the head of area Q, 6.2 items 20, 24 and 29, the last part). Answer 8 reversed a choice, and these are
the places it changed:

| The spec said | Now |
| --- | --- |
| W.2 rule 10: "Rewards. None: not the tile's, not its row's or its category's" | The tile's reward (its own, else its category's, else its row's) to every player judged right; taken back and given again with the judgment |
| The editor hides the 🎁 chip on a wager tile; the Type hint's second line says why | The chip is there as on any tile, with a tooltip that says every player judged right gets it; the hint is one line (W.2's table, W.4 Editor, W.8 step 4, W.6's editor checks) |
| W.3: `onRight` is kept but unused on a wager tile; a `final:` tag means no reward ever attaches | `onRight` is used; the reward is given through the tag on purpose (W.3) |
| W.4: `rewardProblems` skips a wager tile | It does not: the tile's reward is checked as any tile's (W.4's table, W.8 step 3, 4.1) |
| Nothing in W.4 on rewards | "The 🎁 reward": today's code, the four things built, who sees what, one window, Undo, reopen and the Log; one more row in the wording table (✔ Right's title) and in the table of the Final's code (`finalJudge`) |
| W.6: no reward tests | Unit cases in `session.test.ts`, `toolset.test.ts`, `buzz.test.ts`, `validate.test.ts`; a section of `wagertile.mjs`, with the Final round in the same run giving nothing |
| 4.3, 4.4, 4.5: nothing on rewards | What an older app does with one; why phones need no change; the 🔒 token in one window |
| Part 1 "Not built": an Everyone wagers tile has no reward either | Only the Final has none |
| 6.2 item 6: no 🎁 reward | Reversed, with what is still the spec's own under it |

In the same revision, not from an answer: steps 5 and 6 of area R (R.9), with their rows in 4.1 and Part 5.

## 6.6 What the last review changed

The text that answer 8 brought in was read against the code once more. Two sentences of it said more than the code
does; nothing that is built changes, only what the builder is told to expect and to test.

| The spec said | The code, and the fix |
| --- | --- |
| ✔ Right's title: "judged right without being given a part: a part viewers see is still named while a ✔ now would give it" | Only when the judgment gave nothing at all. Once it gave any part, `rewardDue` answers nothing (`session.ts:2053-2056`) and the title is empty, though ✔ Right again would give a part come free since (W.4 item 4, with the example; a unit case with a two-part reward; the e2e line says a row judged wrong still names the token) |
| 📜 Log: ✕ Don't count on a judgment's row takes the reward back | On a judgment that replaced another it brings the replaced one back, reward and all (`followFinals`, `:369-372`), as the Ctrl+Z line already said. W.4's Log line says both cases; the unit test has each; the e2e Log step is on a player judged once |

---

# Questions only the owner can settle

**None is open.** The three that stood here were answered on 2026-12-10 (the owner's last answers, at the top):

| The question | The answer | Where it is built |
| --- | --- | --- |
| 1. The checklist and the phone note (area Q): build them now, or hold them? | 11: build them | Area Q |
| 2. 📋 Paste question on a tile that has a Type or a Value of its own (a ⭐ Daily Double, a 💰 tile, a custom value): only the question, or a Standard tile at the row's value? | 9: only the question changes. "📋 Paste clue here" stays the way to replace the whole tile | C.2 rule 2 |
| 3. "📋 Copy clue" on the tile's menu and "📋 Copy question" in the tile's editor: one word or two? | 10: both words stay. A clue is the whole tile, a question is its five parts | C.2 rule 9 |

The owner also looked at one of the three choices this part had named as changing what viewers see, and reversed it:
a wager tile does give its 🎁 reward (answer 8). The other two stand as the spec has them, and can still be looked at
before W step 4 is pushed: who plays at 0 or less (6.2, 3), and where "↩ Back to the board" is offered (6.2, 9).
