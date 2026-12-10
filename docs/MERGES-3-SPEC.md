# Concept merges, round 3: the build spec

Status: the owner chose all eleven merges of the third concept-merge report on 2026-12-05: the eight it recommended and
the three split decisions, each in the narrow form both judges accepted. Each merge below is the one the judges
corrected, not the one first proposed. The owner's answers are in the block right below and win over everything after
them. Nothing here is built yet. Line numbers are those of `main` at 7aabf6c2. The spec was reviewed against the code
before any build, and what the review found is worked in (Part 5's lane plan changed with it). It follows
`docs/MERGES-2-SPEC.md`'s shape: each area says what it is today, the one concept, the saved model and its migration,
who sees what, every feature of every part kept or changed on purpose, keys, tests, docs and numbered build steps.

Which text wins:

1. The owner's answers (2026-12-05), below.
2. Part 4 (where areas meet) and Part 5 (the build order).
3. The areas (Part 3).
4. The report the merges came from.

How to read it:

- The areas are **D** (a doorway's Leads to), **Q** (the Question on air), **S** (a Score button's kinds and card),
  **G** (a partner clue's typed guesses), **X** (what comes along across games), **T** (the Theme's Clue text), **Z** (a
  board game's zones), **W** (How to win), **O** (who picked the open tile), **B** (board moves on a slice, a face and a
  token) and **L** (a Roll dice button's dice, linked by id). Their steps are D1, D2… Inside an area, "§5" means that
  area's section 5 (D.5). The letters are this spec's own: the report numbers its merges 1 to 8 and calls its split
  decisions by name (its third, "one Which dice choice", is Area L here), and MERGES-2-SPEC's Areas R, M, K and P and
  CONSOLIDATION-SPEC's lettered areas are different things.
- "One window" means the host panel is on stream (no 📺 Audience window). "Two windows" means it isn't.
- Each step lands on `main` by itself, with its tests, `npm run format`, its changelog line under `## Unreleased` and a
  title `Area: what changed, in plain words`. Each push is a release (Part 5).
- A choice this spec makes that the owner hasn't is marked **(spec's choice)** and listed in Part 6. It is built as
  written unless the owner says otherwise.
- Where the code says something else than the report did, the area's §1 says so in a line that starts "**The report
  and the code.**", and the spec follows the code.

---

## Owner's answers (2026-12-05)

These win over every other part of this spec. The owner answered five of the report's choices in words; for every
other one the owner's answer is "take option 1", the one the report recommended. All 39 lettered choices are listed, so
none reads as skipped. "(1)" after a line means option 1 was taken.

**All eleven are built**: the eight recommended merges, and the three split decisions in the narrow form both judges
accepted.

**D (report merge 1, a doorway's Leads to).**

- **(a) How a way through is told. Answered: by the kind.** On a 🚪 Doorway every 🚪 Go to a screen entry is a way
  through (the lock ask, the door sound, the "Go through" words, outside ▶ Run all). Nothing is stored to mark it. One
  thing changes on purpose: an old doorway that already has a plain Go to a screen button gets the lock ask and the
  sound on it.
- (b) "🚪 Only <names>" stays a second button from the same entry while players are picked on the card. The entry keeps
  its Who; migrated doors get "the party here". (1)
- (c) ▶ Run all on a doorway skips its ways through, as it skips 💬 Talk and 🛒 Shop. (1)
- (d) Changing a doorway to another kind: the entry stays as a plain "Go to <screen>" button and only the lock is
  dropped. (1)
- (e) Older apps opening a new save: the loss is accepted and said plainly in the changelog. No copy of the old fields
  is written. (1)
- (f) The doorway's panel: the top keeps Locked, plus "＋ Add where it leads" only while the door has no way through.
  The screen and Arrive at pickers live in the entry's row. (1)
- (g) A plain Go to a screen stays silent. (1)

**Q (report merge 2, the Question on air).**

- (a) A board game's turn pill and the answer pill on one pop-up: one combined pill, the turn with the answering mark
  and dots beside it. (1)
- (b) A wall for the tiebreaker: no. (1)
- (c) Choices on stream for a pop-up or the tiebreaker with no phone buzzers on: yes, by the ✍ tick, as a tile. (1)
- **(d) Covered pictures on a pop-up's slides. Answered: included** (the report's option 2): the editor's tick, the
  click to uncover, and the 🙈 Hidden here row.

**S (report merge 3, a Score button's kinds and card).**

- (a) A waiting card off a wheel is as light as a 🤫 offer: kept on the host's computer, gone on a reload or a round
  change, and pressing the button again brings it back. (1)
- (b) Who a card is for, off a wheel: it starts with whoever set it off and can be changed on the card. A card row has
  no Who menu. "Everyone" stays out. (1)
- (c) A landing whose card the host skipped counts as dealt with at Next turn ▶. (1)
- (d) A Spend whose card the host skipped: the token stays spent. (1)
- (e) A Spend's card shows at the top of the panel, where its 🤫 offers do. (1)

**G (report merge 4, a partner clue's typed guesses).**

- **(a) The typed-guess tick. Answered: it stays a partner rule** under ▸ More rules, where it is.
- (b) Each-for-themselves: the list of guesses and the Who got it? chips both stay. (1)

**X (report merge 5, what comes along across games).**

- **(a) Answered: yes, a paste matches by name and content.** This reverses MERGES-2-SPEC's by-id paste (its §K.5 and
  Part 6 item 8), with the owner's word.
- (b) A pasted thing with this game's id but other content uses this game's own, as today, "perhaps with a toast when
  the two differ". One engine and one name rule, with this one stated exception. (1) The spec builds the toast (§X.2,
  a spec's choice).
- (c) Pastes during a show: name matching works there too, but the toast names nothing: "a count, or quiet words".
  (1) The spec builds the count (§X.2, a spec's choice).

**T (report merge 6, the Theme's Clue text).**

- (a) The Theme page shows the rest of the look as a read-only line with a reset. (1)
- (b) "Questions in the whole game" and "Answers in the whole game" stay plain copies, and the hint says so. (1)
- (c) The Final's category on stream takes the whole look. (1)
- (d) The whole-game push reaches 🤫 cards. (1)

**Z (report merge 7, a board game's zones).**

- **(a) Answered: yes.** A zone's buttons show in the host panel on the turn of a player in that zone.
- (b) The zone list lives in the Spaces view's side panel. The third view's button goes. (1)
- (c) No ▶ Run all on a zone's card. (1)

**W (report merge 8, How to win).**

- (a) One window: an unshown rule waits behind 🫣 Peek until shown. (1)
- (b) Hiding a line that is ticked or already shown is allowed. (1)
- (c) A Show / Hide button can aim at "How to win". Outside a board-game round it says so plainly. (1)

**O (report split decision, who picked the open tile).**

- (a) The shared read only, as a fix. No plain-tile "★ Bob picked it". (1)
- (b) Seat order counts from the player the host named. (1)
- (c) The ★ doesn't move when the host corrects who picked it. (1)

**B (report split decision, board moves).**

- (a) ↔ Move ±N, ⏭ Skip next turn and 🔁 Roll again now. 📍 Send to waits for its picker (§1.2). (1)
- (b) Pressing a slice's move button puts the wheel or dice away. The slice's other buttons and score cards are not
  lost. (1)
- (c) The editor offers them only in a game that has a board-game round. (1)

**L (report split decision, which dice).**

- (a) The id link for 🎲 Roll dice buttons only, as a fix. No shared picker. (1)
- (b) Old buttons are matched to saved dice by exact name. (1)

---

## Part 1. What was chosen, and what is already done

### 1.1 The eleven merges

| Area | Merge (as the judges corrected it) | Steps | Saved model |
|---|---|---|---|
| **D** | An RPG doorway's Leads to becomes a 🚪 Go to a screen entry in its Buttons list, and every Go to a screen entry gains Arrive at. On a Doorway each such entry is a way through | D1–D3 | `ObjectRole.to` and `.arrive` move into `actions`; the `move` action gains `arrive` |
| **Q** | The Question on air: one read for the stage and the host, so the tiebreaker and a question pop-up show what a tile's question shows (choices, the answering pill and dots, the question above the answer, screen-reader words, "answers still coming", the Choices line, 📺 Show their answers for a pop-up, covered pictures on a pop-up's slides) | Q1–Q4 | None in the game. Session: `answerWall.clue` may hold a Question's tag. `Live.answers` gains the round's tag and who is asked |
| **S** | A 💯 Change the score button is one thing in every Buttons list: its kind (add, set, multiply, steal, swap) and "Host confirms as a card". Off a wheel the card waits under what ran it | S1–S2 | None: the action has both fields already |
| **G** | A partner clue's typed guesses show in the one ✍ answers box | G1–G2 | None |
| **X** | One walk and one add for anything copied between games: a paste follows the round's name rule, says what it did, and brings 🗜 phone copies | X1–X2 | None |
| **T** | The game has one clue text style, kept in 🎨 Theme, and it is a whole look. "Everything in the whole game" sets it | T1–T3 | `Theme` gains `clueLook`; theme files, codes and My themes carry it |
| **Z** | A board game's off-board zone gets what a space has: a card and a Buttons list, edited in the space's inspector | Z1–Z4 | `BoardZone` gains `actions` |
| **W** | A board game's How to win joins "hidden until you show it" | W1–W2 | Session: `reveals` gains `win:` keys; game: a Show/Hide action's `win` is a target |
| **O** | Who picked the open tile is one read, used by the close and by a tile card's default | O1 | None |
| **B** | A wheel slice, a die face and a token's Spend can hold ↔ Move ±N, ⏭ Skip next turn and 🔁 Roll again | B1–B2 | None: the actions exist |
| **L** | A 🎲 Roll dice button remembers saved dice by id | L1 | The `dice` action gains `diceId` |

### 1.2 Not built (so nothing reads as dropped)

- **B: 📍 Send to on a slice, a face or a token.** The owner's answer is "when its picker is built", and the picker
  (one that lists each board round's spaces, with a "not this round's board" answer) is not in this build. A slice, a
  face and a token's Spend still refuse Send to, in the editor and at run time. **(spec's choice: the picker is a
  build of its own.)**
- **B: a movement wheel's "Back 2" name becoming a Move entry.** Turned down by both judges. The naming rule stays.
- **O: a plain-tile "★ Bob picked it"**, and one stored field for who picked it. The three stores stay.
- **L: one shared wheel or dice picker.** Each place keeps its own list.
- **Q: buzz-in on a question pop-up, a reward or a wall on the tiebreaker, a stage dot for a pair's typed guess, placed
  stage pictures inside a pop-up.**
- **S: a card Score for "Everyone"**, a card on 🎁 reward lists (they stay tokens only), and a card as strong as a
  wheel's (surviving a reload).
- **G: joining the partner's typed-guess flag with the Question's ✍ flag**, multiple choice for a guess, 📺 Show their
  answers for sides, an "answers still coming" check for a guess.
- **X: a theme row in Import rounds…**; any change to Import rounds…, 🎭 deals, 💾 Keep from the show, the tokens CSV,
  the clue text import, 📂 Open and Save a copy, other than the one name rule that Import rounds… and 🎭 deals share
  with a paste (§X.5, by the Owner's answer X(b); awaiting the owner's confirmation).
- **T: a second, answer look in the theme, and full text controls on the Theme page.**
- **Z: hiding a zone, a Show / Hide button aimed at a zone, "Make it a…" presets for zones, buttons offered on
  arrival, ▶ Run all on a zone's card.** A zone is never stored as a space.
- **The report's "Turned down" list and its side notes**, other than the two that X and Q fix on the way (a pasted card
  button's picture without its 🗜 phone copy; screen readers hearing the covered clue under a pop-up).

### 1.3 Already done in main

- **"Hidden until you show it" is one record** (`src/lib/hidden.ts`, `Session.reveals`, its per-slice Undo in
  `toolset.ts:1155, 1296-1310`), with map screens in it since MERGES-2-SPEC's Area M. W adds one kind; Q's covered
  pictures use the `item:` kind as it stands.
- **💬 Talk and 🛒 Shop are entries in an object's Buttons list** (MERGES-2-SPEC Area R, commit 1fe56b96):
  `objectButtons` (`model.ts:2940`) is the migration D extends, and `stepsBringBackObjectFields` (`roundcopy.ts:169`)
  the editor-history guard it joins.
- **🤫 card offers wait in the panel under what ran them** (`src/play/host/offered.svelte.ts`): the home S gives a
  waiting score card.
- **One action editor serves six lists** (`src/editor/rpg/ActionListEditor.svelte`), and one runner
  (`actions.ts:378`). D, S, B, L, W and Z change rows in it; none adds an editor.
- **A board game's Move by links its dice by id** (`model.ts:3805`, `linkMoverDice`, `:3710`): the fix L repeats for a
  button.
- **Phones already meet one Question** (`buzz.ts`'s five ask builders, `phones.svelte.ts`'s `phoneAnswerAsk`). Q and G
  change no phone screen and no message.

---

## Part 2. The areas at a glance

| Area | What merges | Saved model and migration | Phones and the buzzer server | One window | Cost | Steps |
|---|---|---|---|---|---|---|
| **D** | Two routes from a doorway to a screen become one Buttons list | Game: `to` and `arrive` become the object's first Go to a screen entry, by shape, in `objectButtons`; so the game, a show's added objects and its steps' snapshots all get it | None | A second way through, and any plain Go to a screen button, names its screen only once the party has stood on it | Medium–high | D1–D3 |
| **Q** | Six per-phase tests on the stage, and three on the host side, become one read | None. An old wall keyed by a clue id still reads | None (no protocol change) | The panel shows only who is in until the answer is up; a pop-up's or tiebreaker's Choices line waits behind the answer | Medium | Q1–Q4 |
| **S** | Two Score rows and four guards become one row and one small rule | None | None | The card shows names and points (public); a secret space, a 🔒 token and a hidden object keep their quiet words in its heading, the Log and Undo | Medium–large | S1–S2 |
| **G** | The partner box's own guess lines become the shared answers box | None | None | A guess's words wait until the answer is on screen (a must-fix in the shared box) | Small–medium | G1–G2 |
| **X** | Two engines for "bring what it uses" become one | None | None | During a show the toast gives a count and names nothing | Medium | X1–X2 |
| **T** | Two places that set the clue text's look become one style in the Theme | Game and theme files: `clueLook`, read through the theme's whitelist; an older app doesn't use it | None | Not involved (editor only), but for the Final's category on stream | Medium–large | T1–T3 |
| **Z** | A zone's row, notes line and third view become the space's inspector, card and list | Game: `actions` on a zone; no migration | None | A zone's card follows the panel's rules; a button naming a secret space says "?" | Medium, high end | Z1–Z4 |
| **W** | The "Show it on the board" tick becomes the authored half of a hidden thing | Session: `win:` keys in `reveals`; game: `win` on a Show/Hide action; no migration | None | An unshown rule waits behind 🫣 Peek (a fix: today it prints on stream) | Small | W1–W2 |
| **O** | Three stores of who picked the tile get one read | None | None | Nothing new shown | Small | O1 |
| **B** | The four buttons withheld from slices, faces and tokens become one (Send to) | None | None | Moves name no space; a landing's words stay masked | Small–medium | B1–B2 |
| **L** | Three saved shapes for "these dice" become two (the tile's, and Move by's shared with a button) | Game: `diceId` on a Roll dice button, linked on load by id, else exact name | None | Nothing new shown | Small | L1 |

---

## Part 3. The areas

## Area D. An RPG doorway's Leads to is a 🚪 Go to a screen entry in its Buttons list

### D.1 Today

- **The model** (`model.ts:1992-1999`, `ObjectRole`): `to?: ScreenRef` (`:1995`), `arrive?: Id` (`:1997`) and
  `locked?: boolean` (`:1999`), beside `actions?: Action[]`. The action list already has `{ do: 'move'; to: ScreenRef;
  who?: Who }` (`:1822`), with no arrival.
- **Play, the door's own button** (`src/play/rpg/hostops.ts`, `objectActs`, the doorway branch `:731-745`): **🚪 Go
  through (party)**, **🚪 Only <names>** while players are picked on the card, and a small **🔒 Lock / 🔓 Unlock** (its
  own undoable step, kept as an override on the show: `override(st, el.id).locked`). A locked door's two buttons carry
  `asks: 'locked'`, and the card asks inline "<title> is locked. Go through anyway?" (`ObjectCard.svelte:95-97, 135-136,
  217-229`). `goThrough` (`:837-853`) answers "This doorway leads nowhere yet" with no screen, moves the followed party
  when one of its members stands on the door's screen and else everyone there, calls `moveTo(game, st, world, to, {
  players, arriveAt: role.arrive, session })` (`:849`), plays the door sound (`blip(app.live, 'doorway')`, `:850`), logs
  "Party through <door>" with the door's name masked when hidden, and closes the card. ▶ Run all never includes it
  (`runAllOf`, `:822`, runs the list only, and skips 💬 Talk and 🛒 Shop).
- **Play, the list's button** (`actions.ts:569-580`): "Go to <screen>" (`describeAction`, `:294`), its own Who (left
  out: the party standing where the object is), `moveTo(game, st, world, a.to, { players, session })` (`:578`) with no
  arrival, no lock ask, no sound, and it runs in ▶ Run all. From a token or a slice it answers "Moves only work in RPG
  rounds" (`:570`) or the checklist's "That screen is in “X”, not this round’s world" (`refs.ts:30`).
- **The editor** (`src/editor/rpg/ObjectPanel.svelte:138-152`): a `ScreenPicker` ("Leads to: map", "Leads to: screen"),
  an **Arrive at** select ("The screen’s arrival point (or the middle)", "⚠ Deleted object — pick another", then the
  target screen's named objects) cleared when another screen is picked, and **Locked (you can still open it in play)**.
  Under them the Buttons list (`:225`), whose ＋ Add button offers 🚪 Go to a screen with the same picker
  (`ActionListEditor.svelte:846-848`: the picker, then Who with "The party here" first). Changing the kind drops
  `to`, `arrive` and `locked` (`CLASS_KEYS`, `:23-28`). `ScreenEditor.svelte:57-59` puts the keys in the Leads to
  picker after a quick-added doorway.
- **Everything around it is written twice**: what leads to a screen (`worldedit.ts`, `refsTo` `:106`, `refsText`
  `:119`), re-pointing after a move (`moveToMap`, `:130`), copying a map or a world (`duplicateMap` `:205`, its doorway
  branch `:225-229`; `duplicateWorld` `:245`, `:272`), "Make main look" (`makeMainLook`, `:297`, which walks objects'
  `arrive` only, `:303-311`), the checklist ("the doorway on X leads nowhere", `rpg.ts:1041-1046`, beside
  `objectPointsNowhere`, `refs.ts:102`), and the map editor's 🚪 badge and Doorways list, which read the kind only
  (`WorldEditor.svelte:1126, 1386, 1563-1567`).
- **The report and the code.** The report calls the field "Leads to"; in the file it is `role.to`, and Arrive at is
  `role.arrive`. Its line numbers for `moveTo` and `worldedit.ts` are a few lines off; the ones above are right. It
  says the button's Who menu has a "the party here" choice: it is the menu's label for `who: 'party'`
  (`ActionListEditor.svelte:505`). The runner reads an entry with no Who the same way (`actions.ts:574`), but
  `needsPlayers` does not (`actions.ts:255`: a `move` asks for picked players unless its Who is exactly `'party'`), and
  every entry the editor makes writes `who: 'party'` (`ActionListEditor.svelte:241`). So a migrated door gets
  `who: 'party'`, and needs no new value.
- **A plain Go to a screen names its screen in one window too, today**: `describeAction`'s `move` case takes no
  notice of the one-window flag (`actions.ts:294-299`), and an object card's words only mask a Show / Hide
  (`hostops.ts:718-722`). A door's own button never says where it leads (`:733-734`). So moving Leads to into the list
  would put a door's destination into an unmasked label; D.4 closes that for every Go to a screen button.

### D.2 The concept and its words

There is one way to say "this leads there": a **🚪 Go to a screen** entry, which has an optional **Arrive at**. A
🚪 Doorway keeps its kind, its icon and its lock. **On a Doorway, every Go to a screen entry is a way through** (the
owner's answer: told by the kind, nothing stored): it asks first when the door is locked, plays the door sound, reads
"Go through", closes the card and stays out of ▶ Run all. On any other object, on a token's Spend and on a slice it is
a plain button, as today, and gains only Arrive at.

| Where | Today | After |
|---|---|---|
| A Doorway's card, one way through | 🚪 Go through (party) · 🚪 Only <names> · 🔒 Lock | The same three, first on the card, from the entry |
| A Doorway's card, two or more | (not possible without mixing routes) | 🚪 Go through to <screen> (party), one per entry, each with its "Only" twin. In one window a screen the party hasn't stood on is not named: that button reads "🚪 Go through, way 2 (party)" (its twin "🚪 Only <names>, way 2"), the number being its place among the door's ways through, so two of them can be told apart and nothing is named. Two that go to the same screen (with other Arrive at objects) add their place to its name too: "🚪 Go through to Cave, way 2 (party)" (never the Arrive at object, which can be hidden) **(spec's choice: with two or more, every one says where; and the "way N" words)** |
| A way through with a Who other than the party | (not possible) | One button, "🚪 Go through (<who>)", no "Only" twin; it asks "Pick who it’s for first" as any button does **(spec's choice)** |
| The Log step | "Party through Cave door" | The same; a door with two or more adds "to <screen>" ("to <screen>, way 2" when two go there), or in one window ", way 2" for a screen not stood on |
| A plain button anywhere else | "Go to Cave", silent | The same, and it lands on its Arrive at when one is set. In one window it reads "Go to ? (not visited)" until the party has stood on that screen (D.4: a fix, it names the screen today) |
| The Doorway's panel | Leads to, Arrive at, Locked | Locked, and "＋ Add where it leads" while it has no way through |
| The entry's row, in every list | Screen picker, Who | Screen picker, Arrive at, Who |
| ▶ Run all's title on a Doorway | "Every button above but 💬 Talk and 🛒 Shop, in order" | "Every button above but 🚪 Go through, 💬 Talk and 🛒 Shop, in order" |

### D.3 Model and migration

- **The action** gains `arrive?: Id`: `{ do: 'move'; to: ScreenRef; arrive?: Id; who?: Who }`. Left out, it lands
  exactly where it does today.
- **`ObjectRole.to` and `.arrive` go.** `locked` stays on the object.
- **The migration is by shape and lives in `objectButtons`** (`model.ts:2940`), beside Talk's and Shop's:
  - its first test becomes "has `dialogue`, `shop`, `to` or `arrive`";
  - a `to` that is a screen reference makes `{ id: idFor(`${elId}-go`), do: 'move', to, arrive?, who: 'party' }` (the
    party here, written as the editor's own new entry writes it, `ActionListEditor.svelte:241`: with no Who at all
    `needsPlayers`, `actions.ts:255`, would ask "Pick who it’s for first" on any other kind), put **first**, before the
    Talk and Shop entries it already makes;
  - `arrive` comes along only as a string beside a `to`; an `arrive` with no `to` is dropped;
  - it runs on every kind that has the fields: a stale `to` on a 🧑 Character becomes a plain Go to a screen button.
    That is a button where there was none (the field did nothing on a Character), and it is part of ▶ Run all; D2's
    changelog line says so;
  - an entry is always made, even when the list already has a plain Go to a screen to the same screen: the two differ
    (Who, arrival), and on a Doorway both are ways through now (the owner's answer (a));
  - both keys are deleted; a second run finds neither.
- **It runs where Talk's does, with no new call**: `repairScreenSlide` (`model.ts:2921`, its call at `:2926`) for the
  game, and `buttonsFromFields` (`session.ts:2814`, from `migrateSession`; its calls at `:2820` and `:2827`) for a
  show's added objects and its steps' `screen:` and `worlds` snapshots. The report's third place, "old fields on
  paste", is the history guard right below: nothing calls `objectButtons` on a paste, and the clipboard is not kept
  between versions.
- **The editor's history** must not bring the old shape back: `OLD_ROLE_KEYS` (`roundcopy.ts:157`) gains `'to'` and
  `'arrive'`, so `stepsBringBackObjectFields` (`:169`, used in `App.svelte:292` and `Editor.svelte:876`) catches an
  undo step from before the change.
- **No `GAME_VERSION` bump**, as every migration by shape.
- **An older app** opening a new save (the owner's answer (e): accepted, and said in the changelog): its card shows a
  "Go through" that answers "leads nowhere yet", its checklist warns on every door, and the working "Go to <screen>"
  button under it has no arrival point and no lock ask. It ignores `arrive` on an entry.

### D.4 Who sees what

| | Two windows | One window |
|---|---|---|
| A door's one way through | "🚪 Go through (party)": no screen named | The same |
| A door's second way through | "🚪 Go through to Cave (party)" | "to Cave" only once the party has stood on Cave (`screenNamed`, `rpg.ts:997`); else "🚪 Go through, way 2 (party)": never `screenSaid`'s "? (not visited)" there, which would read the same on two buttons |
| Log, toast, Undo, the screen-reader line | The door's and the screen's names | The door's name masked while it is hidden (`objectSay`, as today); the screen masked as above |
| A plain "Go to Cave" | As today | "Go to Cave" once the party has stood on Cave, else "Go to ? (not visited)", in its label, its step's quiet text, its toast and Undo |
| The lock ask | Inside the card, never a browser dialog | The same |

Viewers see the party arrive, as today. Phones get nothing.

**The plain button's mask, and where it is made** (D2). It is a fix to today's buttons as well as what keeps a former
door's destination off the stream (a doorway changed into another kind, a stale `to` migrated on a Character). One
function says it: `screenTargetWords` (`actions.ts:223`), which already words a Show / Hide of a map screen for one
window, learns the `move` entry ("Go to Cave" / "Go to ? (not visited)", through `screenSaid`, `rpg.ts:1000`), and
`describeAction`'s `move` case says "Go to a screen" under its one-window flag, as it says "a screen" for a Show / Hide
it can't place. Every place that makes one window's words for a button asks `screenTargetWords` first:

- an object's card: label, step and toast (`hostops.ts`, `words`, `:718-722`: it asks already, for a Show / Hide);
- a space's card and a zone's (`SpaceCard.svelte:62-63`: it asks already), and a landing's step words (`bgops.ts`,
  `stepWords` and `spaceActText`);
- the tool's box: a slice's or face's button label and its step's quiet text (`ToolsControls.svelte:179-180`);
- a token's ▶ Spend: its step's quiet words (`tokens.ts`, `spendToken`).

A screen counts as stood on by the show's record for its world (`session.worlds[<world id>]`), whatever round is on:
from a token or a slice outside an RPG round the same record is read, and a world the show hasn't entered has no
screen stood on. **(spec's choice: mask it, where the other way was to say on stream where a former door led.)**

### D.5 Every feature of every part, and how it's kept

- **The door's buttons come first** on the card and in the right-click menu (`objectMenu`, `hostops.ts:864`), whatever
  their place in the list; the list's loop skips them so none shows twice. A locked door's right-click item still opens
  the card (`:908`).
- **The lock**: the editor's tick, 🔒 Lock / 🔓 Unlock as its own step, and the ask inside the card. With two ways
  through the card remembers which one asked.
- **The door's "party"**: the followed party if one of its members stands on the door's screen, else everyone there. A
  plain button's "party" stays the party on the object's screen, else the followed one (`actions.ts:571-573`).
- **Arrive at**: the chosen object, else the screen's arrival point, else the middle (`moveTo`, `rpg.ts:432-456`). The
  "⚠ Deleted object — pick another" option stays, and picking another screen clears it.
- **"No destination yet" stays a real state.** A new or quick-added Doorway gets no entry. "＋ Add where it leads"
  opens the Leads to picker in place, and the entry is made when the maker picks a screen. `ScreenEditor.svelte`'s
  quick-add opens that picker at once, so the keys land where they do today. A Doorway with no way through still
  shows "🚪 Go through (party)", which answers "This doorway leads nowhere yet".
- **The checklist flags a door once.** "the doorway on X leads nowhere" (`rpg.ts:1041-1046`) now means: a Doorway with
  no Go to a screen entry, or with one whose screen is gone. `objectPointsNowhere` (`refs.ts:102`) skips a Doorway's Go
  to a screen entries, so the same door isn't listed twice.
- **A plain Go to a screen button** keeps its Who and "Pick who it’s for first", its words (but in one window, where
  it no longer names a screen the party hasn't stood on, D.4), no lock ask, silence (the
  owner's answer (g)) and its place in ▶ Run all. From a token or a slice it can still be aimed at a screen of any
  world (`world = allWorldsAsOne(game)`), and it still answers "That screen is in “X”, not this round’s world" in play.
- **▶ Run all on a Doorway skips its ways through** (the owner's answer (c)): `runAllOf` takes the object's kind.
- **Changing a doorway's kind** (the owner's answer (d)): `CLASS_KEYS.doorway` shrinks to `['locked']`, so the entry
  stays as a plain "Go to <screen>" button and the notice says only that the lock was removed. Changing another kind
  into a Doorway makes its Go to a screen buttons ways through, by the same rule. In one window the plain button it
  becomes is masked as any plain one (D.4).
- **Repairs follow Arrive at wherever it is, each as far as it reaches today:**
  - **`duplicateMap` and `duplicateWorld` re-aim the copy's own objects' entries only** (`worldObjects(copied)`,
    `worldedit.ts:223`; `worldObjects(copy)`, `:270`): `entry.to` as today's buttons branch does, and `entry.arrive`
    (to the copied object) where the entry led inside the copy, in place of `role.to` and `role.arrive`. A copy must
    lead inside itself, and everything outside it keeps pointing at the original: a token's Spend, a wheel slice and
    the other maps' objects are not part of the copy and are **not** walked. Walking them would move the original's
    buttons onto the copy.
  - **`makeMainLook` alone goes game-wide.** A token's Spend or a slice can hold an Arrive at aimed at an object of
    the old picture, so it takes the game (it takes the screen and its world today, `worldedit.ts:297`; its caller is
    `WorldEditor.svelte:693`) and walks every Go to a screen entry (`refs.ts`'s `allActions`, `:114`) that points at
    this screen.
  - **`moveToMap` needs no new walk**: ids don't change there, and it already re-aims every button's `to` through
    `refsTo` → `allActions` (`worldedit.ts:106-116, 140-141`).
  - **In D1 these gain the entries' `arrive` and keep their doorway branches** (a door still stores `role.to` and
    `role.arrive` until D2's migration). **D2 removes the doorway branches** with the two fields.
- **One list of ways out per screen**: `refsTo` and `refsText` (D2, with the fields they read) count a Doorway by its
  entries; the map editor's 🚪 badge and Doorways list (D3) read every Go to a screen entry on a screen's objects,
  through one pure function in `worldedit.ts` (`waysOut(screen)`: each object with the screens it leads to), so a
  unit test can pin them. The delete warning keeps its words ("1 doorway, 1 way out and 3 buttons"): a Doorway counts
  once however many ways it has there, and its entries are not counted again as buttons.
- **Copy and paste**: a pasted Go to a screen is re-aimed as today (`ActionListEditor.svelte:420-458`); an Arrive at
  that isn't on the screen it now points at is cleared. A copied Doorway brings its entries, as any object brings its
  buttons.
- **Undo**: each press is one step, as today. In the editor, picking where a door leads is one step that adds the
  entry.
- **Kept out**: a pile's ✋ Pick up, edge exits and warps on the map grid, the J map jump.

### D.6 Keys

None change. The card's keys, and the quick-add doorway's focus, stay.

### D.7 Tests

Unit, to update: `migrate.test.ts` (`to` and `arrive` become the first entry with the id `<object>-go` and
`who: 'party'`; a second run changes nothing; a stale `to` on another kind; an `arrive` alone is dropped; a show's
added objects and its steps' snapshots), `hostops.test.ts` (`:425-432`: the three buttons from the entry; two ways
through; in one window a way to a screen not stood on reads "way 2" and one stood on is named, and two unvisited ones
read differently; a Who other than the party, which is a Who the maker chose, not a missing one; a migrated entry on
another kind runs for the party without "Pick who it’s for first"; ▶ Run all skips a Doorway's ways through and runs
a plain one; a locked door asks on each, a hand-added entry included; the door sound plays for a hand-added entry on
a Doorway and not for a plain button), `actions.test.ts` (a Go to a screen with Arrive at lands on the object;
without, where it did; `screenTargetWords` for a `move`: named once stood on, "Go to ? (not visited)" before, and for
a world the show hasn't entered; `describeAction` under the one-window flag says "Go to a screen"), `tokens.test.ts`
and `bgops.test.ts` (a Spend's and a landing's quiet words for a Go to a screen), `rpg.test.ts` (`:709-729`: flagged
once, for no entry and for a screen that is gone), `worldedit.test.ts` (`:100-118, 143-162, 207-218, 236-247`: the
counts, with a Doorway counted once; the repoint; **both copies re-aim the copy's own entries, `to` and `arrive`, and
a token's and a slice's entry still point at the original afterwards**; "Make main look" fixes an Arrive at held by an
object, a token's Spend and a slice; `waysOut` lists a lever's button and lists a door with two ways once),
`roundcopy.test.ts` (the history guard catches `to` and `arrive`), `listedit.test.ts` (a pasted entry's Arrive at),
`refs.test.ts`, `rpgpresets.test.ts`, `checklist.test.ts`, `usage.test.ts`, `historylabel.test.ts`, `find.test.ts`
where they name a door's destination.

E2E, outdated (the label is gone): `rpg.mjs:2264` and `editorfixes.mjs:601-602`, which pick "Leads to: screen". Must
pass unchanged: `rpg.mjs:1087-1090` (the migrated door: "🚪 Go through (party)", the 'doorway' cue, the spoken line)
and `:2538-2551` (the locked ask, its words and its keys), since a door with one way through keeps its words. To add,
in `rpg.mjs`: a lever's Go to a screen with Arrive at lands the party on that object; a door with two entries to two
screens not stood on shows "way 1" and "way 2" in one window, and names each once the party has been there; a locked
door asks on a button added by hand, and it plays the 'doorway' cue; a lever's plain Go to a screen reads
"Go to ? (not visited)" in one window before the party has been there; a game file with the old fields opens with the
entry first and goes through as before. In `editorfixes.mjs`: "＋ Add where it leads" makes the entry, changing the
kind keeps it, and (D3) a screen with a lever's Go to a screen and no Doorway has the 🚪 badge and a line in the
Doorways list, and a Doorway with two ways has one line.

### D.8 Docs and changelog

`docs/GAMES-MAKER-SPEC.md` (§7.3 "Object classes", `:418`, with its doorway lines at `:436, 455`; §7.5 at `:511,
518`; §7.10 "Actions", `:755`; §8.2 "World editor", `:882`, with `:874` just above it), `docs/hosting.md` ("RPG rounds",
`:697`), `docs/making-games.md` ("The RPG map", `:113`), and a line in `src/play/whatmoved.svelte.ts` (`WHAT_MOVED`,
`:10`): a Doorway's Leads to is in its Buttons list. `docs/SPEC.md` §6.2: "The host panel's rules" gains the rule (in
one window a Go to a screen button and a door's second way through name a screen only once the party has stood on
it), and the card's list at `:1606-1615` ("🚪 Go through / Only …", "▶ Run all (all but 💬 Talk and 🛒 Shop)") is
brought up to date; its one other mention of a doorway (`:1632`) stays.

### D.9 Build steps

1. **D1** · **Buttons: a 🚪 Go to a screen button can choose where the party arrives** (the action's `arrive`,
   `actions.ts:578` passes it, the row's Arrive at in every list; the two copies re-aim their own entries' `arrive`
   and "Make main look" goes game-wide, each **keeping** its doorway branch, §D.5; §D.3 without the migration).
   `ObjectRole.to` and `.arrive` are still there, so every reader of them still type-checks. *Added: A 🚪 Go to a
   screen button has Arrive at, so a lever, a character, a token's Spend or a wheel slice can choose where the party
   arrives.*
2. **D2** · **RPG: a doorway's Leads to is a 🚪 Go to a screen entry in its Buttons list** (the two fields go from
   `ObjectRole`, so this step carries **every** reader of them: the migration and the history guard;
   `ObjectPanel.svelte:24-29, 76, 140-146` (the panel, the kind change); `hostops.ts:731-745, 840-849` (`objectActs`
   and `goThrough` from entries, ▶ Run all); `rpg.ts:1041` and `refs.ts:102` (the checklist once);
   `worldedit.ts:107` (`refsTo`, and `refsText`'s counts), `:141` (`moveToMap`), `:225-228` and `:272` (the copies'
   doorway branches go), `:305-311` (`makeMainLook`'s); `WorldEditor.svelte:1566` (the Doorways list's line reads the
   entries); and the one-window mask of a plain Go to a screen, §D.4). *Changed: A 🚪 Doorway's Leads to and Arrive at
   are now a 🚪 Go to a screen entry in its Buttons list; old games are moved over as they open. A door can lead two
   places with two entries, and changing a doorway into another kind keeps the entry as a plain button. On a Doorway
   every Go to a screen button is a way through: it reads "Go through", asks when the door is locked, plays the door
   sound and is left out of ▶ Run all. This also applies to a Go to a screen button you had already added to a
   doorway. An object of another kind that still held an old Leads to gets a Go to a screen button for it. A game
   saved now and opened in an older version shows each door as "leads nowhere yet", with a plain Go to button under
   it. Fixed: In one window a Go to a screen button no longer names a screen the party hasn't visited yet.*
3. **D3** · **Map editor: the Doorways list and the 🚪 badge count every way out of a screen, buttons included**
   (`waysOut` in `worldedit.ts`; `WorldEditor.svelte:1126, 1386, 1563-1567`). *Changed: The map editor's Doorways list
   and a screen's 🚪 badge count every way to another screen, a lever's or a character's button included.*

## Area Q. The Question on air: the tiebreaker and a question pop-up show what a tile's question shows

### Q.1 Today

A phone already meets one Question: whichever home asks (a tile, the Final, the tiebreaker, a pop-up), it gets the
same box, the same A–F buttons and the same result (`buzz.ts`'s ask builders; `phones.svelte.ts`'s `phoneAnswerAsk`).
The stage and the host do not. Each piece asks "is it a clue? is it the Final?" by its own test:

- **The stage** (`src/play/AudienceView.svelte`):
  - the answering test names a ✍ tile and the Final (`answering`, `:459`; `finalAnswering`, `:319`);
  - the top band knows the pop-up and its board-game turn (`asked` `:470`, `askedTurnPlayer` `:472`, `band`
    `:476-496`);
  - the answers wall is drawn on a clue only (`wall`, `:508`);
  - the strip of choices is a ✍ Standard tile's or the Final's (`strip`, `:518-530`; a tile's goes by the ✍ tick, not
    by phones, `:522`);
  - the question above the answer is a clue's or the Final's (`recap`, `:538-544`);
  - the pills are "✍ Everyone answers" (`data-everyone`, `:1357`) and "✍ Answers on phones" (`:1363`);
  - the pop-up's layer (`:1379-1407`) draws its slide with no strip, no answering pill and no click to uncover, and
    its only pill is "🎲 <name>’s turn" (`data-asked-turn`, `:1400`).
- **Screen readers** (`src/play/stagewords.ts`, `stageWords`, `:44`): a clue's, the Final's and the tiebreaker's
  words. With anything over the stage it says nothing new, so with a pop-up over an open clue it reads the covered
  clue.
- **What the stage is told** (`src/lib/live.ts`): `answers?: { in: string[] }` (`:268`), mirrored by `Play.svelte`
  for a ✍ tile and the Final only (`:955-973`); `wall?: Wall` (`:280`), mirrored for a clue (`:989-997`) and taken
  down with it (`:1000-1006`).
- **The wall's record** (`model.ts:1471`): `answerWall?: { clue: Id; names?: true } | null`, set by `answerWallSet`
  (`Play.svelte:1008-1016`) and read by `answerWall` (`answerwall.ts:55`), which compares `wall.clue` with the open
  clue's id. The session repair only asks for a non-empty string there (`session.ts:2456-2458`).
- **The host** (`src/play/HostPanel.svelte`): the ✍ answers box is mounted three times, for a pop-up (`:2130`, with
  the round's tag `askTag(a)`), a tile (`:2213`) and the tiebreaker (`:2406`); only the tile's is given `onwall`
  (`:2226`). The Final's is in `FinalControls.svelte:934`. "Answers still coming" at Reveal answer is a tile's
  (`goon.ts`, `answersItems`, `:868`) and the Final's (`finalAnswersItems`, `:885`). The Choices line in the host's
  info is a tile's (`HostInfo.svelte:291-296`) and the Final's (`:333-338`).
- **Covered pictures** (🙈 Hidden in play): the editor's cover section shows where a slide editor is given
  `coverable` (`Inspector.svelte:653-655`; passed by `ClueEditor.svelte:954`, `FinalEditor.svelte:289`,
  `SlidesEditor.svelte:72`, `TiebreakerEditor.svelte:277`, `ScreenEditor.svelte:158`), and a question button's dialog
  doesn't pass it (`QuestionDialog.svelte:275`). In play the stage's click to uncover is `onuncover={uncoverOne}`
  (`Play.svelte:7597`, `uncoverOne` `:1797`), the 🙈 Hidden here row reads the slide on stage (`slideNow`, `:5081`;
  `hiddenHereItems`, `:5170`; `slideOnStage`, `stageitems.ts:79`, which knows no pop-up), and `coveredItems`
  (`usage.ts:148`) lists tiles, Finals, slides rounds and the tiebreaker.
- **A pop-up's slides are a frozen copy per firing** (`AskedQuestion`, `model.ts:1427`; made in `actions.ts:504`), with
  the same item ids every time, and the record of what was uncovered is keyed by item id (`item:<id>`, `hidden.ts`).
- **The report and the code.** As the report says. The phones' one read is there: `buzz.ts:1518-1537` builds the
  phone's question for a tile, the Final, a pop-up and the tiebreaker in one expression, and `phoneAnswerAsk`
  (`phones.svelte.ts:455-467`) picks the answer round on now among a partner guess, a ✍ tile, a pop-up, the tiebreaker
  and the Final. Its "six places with their own phase lists" are the ones above, at the lines above. Its claim that
  the wall's stored key can hold a round's tag as it stands is right (`session.ts:2456-2458`). Three things it doesn't
  say, which shape the read:
  - **Whether somebody types is not in the game and the session alone.** Each of the host's tests needs the buzzer
    room (`Play.svelte:2103-2110` `everyone`, `:2116-2121` `askTyped`, `:2126-2131` `tbTyped`, `:2134-2141`
    `finalTyped`: `remote.code && roomHasAnswers()`, host-only state, or `session.remote.answers.id`), and the stage
    has neither: its session comes without `remote` (`Play.svelte:900-903`), and it knows only that `live.answers` is
    there (`AudienceView.svelte:491, 1355-1365`).
  - **A tile has two tests, not one.** Its strip of choices goes by the ✍ tick alone, with or without phones
    (`AudienceView.svelte:522`); its pill and dots need a phone answer round (`live.answers`).
  - **A partner clue's typed guess is an answer round to the phones** (`phoneAnswerAsk` puts it first,
    `phones.svelte.ts:456-460`) and to nothing on the stage: every stage and host test names the Standard tile, which
    is all that keeps a guess from a pill or a dot today.

### Q.2 The concept and its words

**The Question on air** is one read for the stage and the host, beside the one the phones use. It says which Question
is up, its slide now, whether its answer is up, its choices, and the answer round on now: who is asked, whether it is
open, who is in. It is one read **per layer**: a pop-up is a layer over whatever is on air, so the read gives the top
Question and the one beneath.

- A new pure module, `src/lib/onair.ts`: `questionsOnAir(game, session, typing)` returns `{ top, beneath }`, each
  `null` or `{ home: 'clue' | 'final' | 'tiebreaker' | 'asked'; tag; slide; answerUp; typed; choices; round? }`.
  **(spec's choice: the module and its shape.)**
  - **`tag`** is the Question's own answer-round tag: the clue's id, the Final's, `tbTag(session)` or `askTag(asked)`
    (`session.ts:714, 717`). Every Question has one, typed or not.
  - **`typed`** says its answers are typed, by its own ✍ setting, with or without phones: a Standard tile with the
    ✍ tick (the test at `AudienceView.svelte:522`), the Final unless its phone answers are off, the tiebreaker by its
    ✍ tick, a pop-up by `askedTyped` (`buzz.ts:930`: its ✍ tick, and only in the phases `ASK_TYPED_IN` lists, so
    **never over a clue, the Final or the tiebreaker**: one rule for the stage, the host and the phones). A partner
    clue is not a Standard tile, so it is never `typed`.
  - **`choices`** are its usable choices, whatever `typed` says (the host's Choices line reads them).
  - **`round`** is `{ asked: Id[] | 'everyone'; open }`: the phone answer round on now. It is there only on the
    Question whose `tag` is `typing.tag`, and only when that Question is `typed`.
  - **`typing`**, the third input, is the phone answer round on now as the caller knows it: `{ tag; asked?: Id[];
    open } | null`. It can't be worked out from the game and the session (Q.1), so each side passes its own:
    - the host builds it in `Play.svelte` from the four tests it has (`everyone`, `askTyped`, `tbTyped`,
      `finalTyped`, in `phoneAnswerAsk`'s order, `phones.svelte.ts:462-466`) and the round's lock, with who is asked
      from the same ask builders the phones get (left out: everyone);
    - the stage passes what the host mirrors: `live.answers` (Q.3), there while answers are open.
    **A partner clue's guess is never passed** (it is not one of the four), and its tag matches no Question's, so a
    pair's guess gets no pill, no dot and no "answers still coming": it stays Area G's, and the racers' own dots
    (`live.guesses`, `Play.svelte:975-986`) stay the only ones (§1.2).
- **Which field each piece reads**: the strip of choices reads `typed` and `choices`; the pill, the dots and "answers
  still coming" read `round`; the wall, the question above the answer and the screen-reader words read `tag`, `slide`
  and `answerUp`. So a ticked multiple-choice pop-up or tiebreaker with no phones shows its strip and no pill (the
  owner's answer (c)), and a pop-up over an open clue, the Final or the tiebreaker shows neither.
- "Who is in" stays where it is: the host has it from the room, and the stage gets ids only through `live.answers`.

| Piece | Today | After |
|---|---|---|
| The A–F strip | A ✍ Standard tile, the Final | Any `typed` Question with choices, phones or not: the tiebreaker and a pop-up too. For the pop-up it is drawn along the foot of its own layer, its slide drawn smaller |
| The answering pill | "✍ Everyone answers" (tile), "✍ Answers on phones" (Final) | By who is asked: "✍ Everyone answers" when everyone is; "✍ Ann and Bob answer" for the tied players or a pop-up's Who answers seats (up to three names, then "✍ 4 players answer"); the Final's stays **(spec's choice: the words for a named few)** |
| Who's-in dots | A tile, the Final | Any Question with a `round`, and only the asked players' dots. Never a partner clue's guess |
| A pop-up in a board game | "🎲 Ann’s turn" | One pill: the turn, then the ✍ mark and the dots beside it (the owner's answer (a)). Its spoken name says both |
| The question above the answer | A clue, the Final | Also the tiebreaker and a pop-up (inside its layer), when 📺 On stream's tick is on |
| Screen-reader words | A clue, the Final, the tiebreaker | The top layer's: a pop-up's own words when one is up |
| "Answers still coming" at Reveal answer | A tile, the Final | Also the tiebreaker and a pop-up |
| The host's Choices line | A tile, the Final | Also the tiebreaker and a pop-up |
| 📺 Show their answers | A tile | Also a pop-up question (not the tiebreaker, not the Final) |
| 🙈 Hidden in play on a picture | Tiles, Finals, slides rounds, the tiebreaker, map screens | Also a question button's slides |

### Q.3 Model and migration

- **Nothing in the game file changes**, but that a question button's slide items may now carry `cover` (they pass
  `repairSlide` as any slide's do).
- **`Live.answers`** (`live.ts:268`) gains `tag: string` (the round's tag, so the stage's read can say which Question
  the round is) and `asked?: string[]` (the players asked, left out when everyone is). It is mirrored for the
  tiebreaker and a pop-up too, and as today only while answers are open. The stage draws dots for the asked only. An
  older audience page ignores both.
- **`Session.answerWall.clue`** may hold a Question's tag (`ask:<id>`). No migration: the repair accepts any
  non-empty string, and an old wall keyed by a clue id still reads. **(spec's choice: the field keeps its name
  `clue`.)** Five places gate the wall on the open clue's own `session.revealed` today, and each reads the Question
  on air instead (its `tag` and its `answerUp`), failing closed as now:
  - `answerWall` (`answerwall.ts:55-59`) looks for the wall's tag among the Questions on air (the top one, or the
    one beneath a pop-up) and wants that Question `typed` with its answer up; the answers are the round's
    (`answerRoundId(session, tag)`);
  - `answerWallSet` (`Play.svelte:1008-1016`) returns unless that Question's answer is up, and writes its tag;
  - the take-down effect (`Play.svelte:1000-1006`) deletes a wall unless a Question with that tag is on air with its
    answer up (today: phase 'clue' and `session.revealed`);
  - the stage (`AudienceView.svelte:508`) draws it for a clue or a pop-up whose answer is up (today: phase 'clue'
    and `session.revealed`), inside the pop-up's layer for a pop-up;
  - the wall row in the answers box (`AnswersHost.svelte:170`) is inert and unseen unless `session.revealed`: it
    reads the box's own `showing` (`:123`, from `answerUp`), so a pop-up's button enables. This makes
    `AnswersHost.svelte` a Q3 file.
- **A pop-up's covers start covered at every firing.** The copy keeps its item ids, so the step that asks the
  question also forgets the record's entries for that question's covered items, through a new helper in `hidden.ts`
  (only `hidden.ts` touches the record), inside the same logged step, so Undo of the asking puts them back. **(spec's
  choice.)**
- **An older app** on a show saved with a pop-up's wall up: it finds no clue with that id and shows no wall. On a game
  with covered pictures in a question button: it draws the cover (the slide's own drawing does) but offers no click to
  uncover there, so the picture stays covered. Say it in the changelog line of Q4.

### Q.4 Who sees what

| | Viewers | Host, two windows | Host, one window | Phones |
|---|---|---|---|---|
| Choices | From the Question's first slide, never before phones get them; by the ✍ tick, with or without phones (the owner's answer (c)) | The Choices line, with the right one marked | For a pop-up or the tiebreaker the Choices line waits behind the answer | As today |
| Who is in | Dots: ids only, never typed words | Rows with words | Only who is in, until the answer is up | As today |
| The wall | The grouped wall, when the host puts it up after the answer | The 📺 Show their answers button on a pop-up's box | The same | Nothing |
| A covered picture | Its cover, until uncovered | The 🙈 Hidden here row and the click | The same; its name as that row already says it in one window | Covered words stay hidden (as built) |
| A secret space's pop-up | Never its quiet name on a new surface | "Space 5" | `asked.quiet` ("? (secret)") in every new line | Nothing new |

### Q.5 Every feature of every part, and how it's kept

- **Pop-up**: still a layer that closes back to what was on air. One answer round per firing (its tag has the firing's
  id), so its wall and dots belong to that firing, come down when it is put away, and a second landing never shows
  the first's answers. **Over an open clue, the Final or the tiebreaker it plays out loud**, with no strip, pill, dots
  or wall of its own (the read gives it `typed: false` and no `round`). What is drawn for the Question beneath it is
  as today. No buzz-in. A tool opened over it goes over it. The plain 🪧 Show
  a slide pop-up and slides rounds stay out of the read.
- **Tiebreaker**: its TIEBREAKER label, only the tied players' dots, exactly one winner, no points, no reward, no wall
  (the owner's answer (b)). Buzz-in stays when ✍ is off.
- **Final**: no wall and no Judge all; its one-by-one reveals; its strip stays through the answer step; its answers
  stay in the Final's own store; wager dots stay on the plates.
- **Tile**: nothing changes: the zoom from the tile, the wait for a wheel or dice tile's tool, the Daily Double,
  partner and private badges, the category and value caption, the wall with or without names.
- **Strip and wall stay two drawings** (CONSOLIDATION-SPEC §1.4). The wall goes up only when the host puts it up,
  after the answer; it comes down when the answer is hidden or the question closes or the pop-up is put away, and
  stays one Undo step.
- **The stage keeps its size**: the pill in the top band, the strip along the foot, the slide drawn smaller. The
  strip inside the pop-up's layer is new layout work, checked at 1280×720.
- **Undo**: putting a wall up or down is one step, as on a tile. Uncovering a pop-up's picture is one step, as any
  uncover.
- **Copy and paste**: a copied question button brings its covered pictures as it brings the rest of its slides.
- **Phones, the buzzer room and the protocol do not change.**
- **Placed stage pictures stay out of the pop-up** (§1.4's "question pop-ups versus placed pictures").

### Q.6 Keys

None new. Q (uncover the next one) follows the slide on stage, so with a pop-up on top it uncovers the pop-up's next
covered picture, as the 🙈 Hidden here row lists it.

### Q.7 Tests

Unit, to add: `onair.test.ts`:

- each home, its `tag` and its `slide`;
- `typed` by the tick with `typing` null: a tile, the tiebreaker and a pop-up give their choices and no `round`
  ("ticked, no phones");
- with `typing` naming its tag, the `round`, who is asked passed through, and "everyone" when none is given;
- a pop-up over an open ✍ tile gives two Questions: the top one `typed: false` with no `round`, the tile beneath
  keeping its own;
- a partner clue: `typed: false` and no `round`, also when `typing` names the guess's round;
- a `typing` whose tag matches no Question gives no `round` anywhere.

To update: `stagewords.test.ts` (a pop-up's words; the top layer wins), `answerwall.test.ts` and `session.test.ts` (a
wall keyed by a Question's tag; an old clue-keyed wall; none before the pop-up's answer is up; down when the pop-up
is put away), `asked.test.ts` (a second firing has its own round; covers start covered again, and Undo of the
asking), `goon.test.ts` ("answers still coming" for a pop-up and the tiebreaker; **for a pop-up from a secret space in
one window the item says "? (secret)" and never the space's name**, as `bgops.test.ts:300, 363` do for a move),
`actions.test.ts` (`:409`, where `coveredItems` is tested: it lists a question button's), `hidden.test.ts` (the
forget helper), `hidden.guard.test.ts` (`src/lib/onair.ts` joins its `FILES`), and the tests beside `stageitems.ts`
(`slideOnStage` with a pop-up on top).

E2E. Nothing is removed. Must pass unchanged: `everyone.mjs` (the ✍ tile file: its strip, pill, dots and wall),
`phonewager.mjs` (the Final's strip and pill), `boardedit.mjs` and `cardrounds.mjs` (their `data-asked` checks).
To extend:

- `questions.mjs`, the file that already has a ✍ pop-up, a ✍ tiebreaker, a buzzer room, a board-game round and one
  window (`:254-475`). Its fixture gains what it lacks: choices on the pop-up and on the tiebreaker, and a question
  button that can be pressed over an open clue (a token's ▶ Spend). Then: `data-choices` and the pill with the asked
  players' names and only their dots, for the pop-up and the tiebreaker; the combined turn pill; the wall for the
  pop-up (its button off until the answer is up, the wall down when the pop-up is put away); no wall button on the
  tiebreaker; the question above the answer; over an open clue the pop-up shows no strip, pill or dots; the live
  region's words with a pop-up up; one window's Choices line waiting behind the answer; and, in a context of
  1280×720, the strip inside the pop-up's layer with the slide and the pill in sight.
- `boardedit.mjs` (no buzzer room; it has a secret space whose card is "?", `:516`): a ticked multiple-choice pop-up
  shows its strip and no pill with no phones; in one window the host's Choices line for the secret space's pop-up
  says "? (secret)" and the page holds the space's name nowhere.
- for Q4, `cardaction.mjs` (it drives ✎ Question… in the editor and then plays): tick 🙈 Hidden in play on a picture
  in a question button's dialog; in play the picture is covered, a click uncovers it, the 🙈 Hidden here row lists it
  and `Q` uncovers the next; a second firing is covered again.

(`popups.mjs` is about anchored menus, `a11y.mjs` has no pop-up or tiebreaker and `hostlayout.mjs` no question
button: none of them is a home for these.)

### Q.8 Docs and changelog

`docs/SPEC.md` §4 (the session model: `answerWall`'s line at `:289` says "to that clue", and may now hold a
Question's tag; the stage's `answers` gains `tag` and `asked`), §6.2 (the stage's pieces, and "Single window" for the
Choices line), §6.3 (the tiebreaker), §7 (Audience View Requirements) and its key list (`:2267`, `Q`);
`docs/keyboard-shortcuts.md` (`:95`: `Q` also uncovers a question pop-up's covered pictures; `:130`: 📺 Show their
answers is on a ✍ clue and on a ✍ question pop-up); `docs/hosting.md`
("Everyone answers", `:353`; "Ties", `:389`); `docs/making-games.md` where it lists what can be 🙈 Hidden in play;
`docs/CONSOLIDATION-SPEC.md` is left as it is (its §1.4 lines stay true).

### Q.9 Build steps

1. **Q1** · **Questions: one read of the Question on air, and screen readers hear a question pop-up** (`onair.ts` with
   its third input, the host's `typing` built in `Play.svelte`, `stageWords`, the question above the answer).
   *Fixed: With a question pop-up over an open clue, screen readers hear the pop-up's question, not the clue under
   it. Changed: 📺 On stream's "Show the question above the answer" also works on the tiebreaker and on question
   pop-ups.*
2. **Q2** · **Questions: the tiebreaker and a question pop-up show their choices, who is answering and who is in, on
   stream and to the host** (the strip by `typed`, the pill and the dots by `round`, `live.answers`' `tag` and
   `asked`, "answers still coming", the Choices line). *Changed: A multiple-choice tiebreaker or question pop-up
   shows its choices on stream, with the ✍ pill and the dots of who is in; Reveal answer warns while answers are
   still coming, and the host's info lists the choices.*
3. **Q3** · **Questions: 📺 Show their answers works for a question pop-up** (the wall keyed by the Question's tag;
   the five gates of §Q.3, in `answerwall.ts`, `Play.svelte`, `AudienceView.svelte` and `AnswersHost.svelte`; `onwall`
   at the pop-up's mount). *Added: 📺 Show their answers on a question pop-up.*
4. **Q4** · **Questions: a question button's pictures can be 🙈 Hidden in play** (`coverable`, the click, the row, the
   reset per firing). *Added: A picture on a question pop-up's slide can be 🙈 Hidden in play and uncovered by a click.
   An older version keeps such a picture covered.*

## Area S. A Score button's kinds and "Host confirms as a card" work in every Buttons list

### S.1 Today

- **One saved shape** (`model.ts:1842-1850`): `{ do: 'score'; amount; who?; card?: true; effect? }`, where `effect` is
  any `ScoreAction` but a plain add (`:761-767`: `addRollTimes`, `multiplyScore`, `setScore`, `steal`, `swapScores`).
  The comments say `card` and `effect` mean something on a slice or a face only.
- **Four places keep that difference**:
  - the editor draws two rows (`src/editor/rpg/ActionListEditor.svelte`): on a slice or face the kind menu
    (`SCORE_KINDS`, `:289`; `setScoreKind`, `:311`) and the card tick (`:586-658`); anywhere else a number and Who
    (`:659-667`). A new one starts as a card on a slice and plain elsewhere (`make`, `:212`);
  - the checklist: "Only a wheel slice or die face can do that" for any `effect` off a slice (`refs.ts:14`);
  - the runner refuses the same button through the same rule (`actions.ts:387`), and its Score case is the plain add
    only (`:466-472`);
  - a paste into any other list drops an effect and makes a card a plain button (`pasteFor`, `listedit.ts:141-150`).
- **The card** on a wheel or die: `scoreCards(overlay)` lists them (`overlay.ts:202`), their state is on the tool
  (`cardDone`, `:179`) and who they are for is on the game screen (`scoreDraft`, `:265`, `draftPick`, `:276`,
  `draftDeltas`, `:294`), so they survive a reload and the check before going on can give them (`applyScoreCard`,
  `:306`; `goon.ts:644`). `src/play/host/ActionCard.svelte` draws one and is wired to those. The math under it needs
  only who, from whom and a reason (`tools.ts`, `actionDeltas` `:338`, `applyAction` `:384`).
- **A place to wait exists since**: 🤫 card offers (`src/play/host/offered.svelte.ts`) wait on the host's computer
  under what ran them (`at`: `'land'`, `'space:<id>'`, `'object:<id>'`, `'tool'`, else the top of the panel), at most
  four, dropped when the round changes. A button reaches it through `RunContext.offerCard` (`actions.ts:64`).
- **▶ Spend** counts an offered card as "did something" and keeps the token spent (`tokens.ts:327`, the `offered`
  flag and `did`, `:372`); its offers have no place and show at the top (`hostops.ts:1567`).
- **The report and the code.** The report cites `actions.ts:387-388` and `listedit.ts:141-150`; both are right. Its
  "dice total × N stays on die faces only, still flagged elsewhere": the checklist's context says only "a slice or a
  face" (`where.outcome`, a yes or no), not which, so a wheel slice with it is not flagged today (the card there says
  "No dice were rolled: this gives no points"). The spec keeps that as it is and flags it off both.

### S.2 The concept and its words

A Score button is one thing wherever it sits: **a kind and "Host confirms as a card"**. The editor shows one row
everywhere. The card has two lives, and the row says which:

- **On a slice or a face** nothing changes: the card shows by itself when the wheel or die lands.
- **In any other list** the host presses the button first, and the same card (For, Steal from / Swap with, the
  preview, Confirm, Skip) then waits under what ran it, as a 🤫 offer does.

| Piece | Today | After |
|---|---|---|
| The row, on a slice or face | Kind, number, "Host confirms as a card" | The same |
| The row, anywhere else | Number, Who | Kind, number, "Host confirms as a card" (always on, and greyed, for steal, swap, multiply and set), then Who for a plain button, or "for whoever set it off: change it on the card" for a card |
| A new Score button's focus | The row's first control: the kind menu on a slice or face, Points anywhere else | The same two: off a slice or face it stays on Points though the kind menu now comes first (`add`'s selector, `ActionListEditor.svelte:340`, gets a case as a card's has), so `boardgame.mjs:295-303` passes unchanged |
| The row's hint | (none) | On a slice or face: "The card shows when it lands." Elsewhere, with the tick on: "Press the button, then confirm on the card." **(spec's choice: the words)** |
| Dice total × N | In the kind menu of a die face | The same, nowhere else |
| The checklist | "Only a wheel slice or die face can do that", any kind | "Only a die face can do that", for dice total × N off a slice or face |
| A pressed card button off a wheel | Refuses | Says "<what it is>: confirm it on its card", and the card waits |

### S.3 Model and migration

- **Nothing saved changes.** The action has both fields in every list already.
- **One tiny change in meaning**: a hand-edited file with the card tick on a plain Score outside a slice starts
  showing a card.
- **A waiting card off a wheel is not saved** (the owner's answer (a)): it lives in `offered.svelte.ts` beside the 🤫
  offers, as `{ key, round, at?, button, action, reason, quiet?, targets, source?, step? }` (`step`: the Log step
  that put it up, when there was one, §S.5 "Undo"). It is gone on a reload or a round
  change, and pressing the button again brings it back. Pressing a button whose card already waits replaces that card
  (same button, same place), never stacks a second. **(spec's choice.)** A ▶ Spend's card is its step's (build
  review): each Spend cost a token, so a second Spend of the same token, by anyone, adds a card. The limit of four is
  each kind's own, and counts the cards up: one confirmed, or taken off by an Undo, goes first.
- **`RunContext` gains `offerScore`**, the twin of `offerCard` (`actions.ts:64`). Every place that passes `offerCard`
  passes it, with the same `at`. A context with neither (none is left after this area) refuses with "Open its card to
  confirm this one".
- **An older app** opening a game made after this: a button with a kind refuses with words and its checklist names it;
  a card-only add runs as a plain button for the picked players.

### S.4 Who sees what

| | Two windows | One window |
|---|---|---|
| The waiting card | In the panel, under what ran it | The same: names and points are public |
| Its heading, the Log step and Undo, from a space | "Space 5: steal $200" | A secret space not shown yet stays "? (secret)" (the button's quiet words, as a plain Score keeps them, `actions.ts:470`) |
| The same, from a token's ▶ Spend (the card is at the top of the panel) | "Ann spends Lockpick: steal $200" | A 🔒 token stays "spends or uses a token" (`tokens.ts:337-340, 362-364`) |
| The same, from an RPG object | "Old chest: halve the score" | A hidden object stays "A hidden object: …" (`hostops.ts:725-729`), also when the card has moved to the top of the panel because its object's card closed (`offered.svelte.ts:50-52`) |
| Viewers | The scores change on Confirm | The same |
| Phones | Nothing new | Nothing new |

All three go through one field: the waiting card carries `quiet` beside `reason` (S.3), `CardOffers.svelte` picks it
in one window as it does for a 🤫 offer (`:46`), and Confirm's score events and its Log step take the same quiet text.

### S.5 Every feature of every part, and how it's kept

- **On a wheel or die, everything as today**: one card per extra wheel or die, given once per spin, Undo brings it
  back, it survives a reload, the check before going on asks about a card left, a tile's tool points count for that
  tile, and For starts with whoever the spin was for. `ActionCard.svelte` keeps drawing it; it is given its draft and
  its Confirm and Skip from outside, with two sources: the tool's (the code it has now) and an offer's.
- **A plain Score button off a wheel stays as it is**: one press, repeatable, never blocks, stops at 0 under "no
  negative scores", keeps its Who (Everyone included) and its quiet words. A new one off a wheel still starts plain.
- **A card is exact wherever it runs**: it doesn't stop at 0, so a Bankrupt or a swap on a space works. Confirm is one
  undo step for the whole effect (`applyAction`).
- **Who it is for** (the owner's answer (b)): it starts with whoever set it off, as a 🤫 card's "whoever set it off"
  does (`cardTargets`, `actions.ts:129`: who landed, who spent, the players picked on the object's card), and the host
  changes it on the card. A card row has no Who menu; turning the tick off puts Who back at "the player it's for".
  "Everyone" is not offered for a card.
- **Where it waits**: under a board game's landing box (`'land'`), a space's card (`space:<id>`), a zone's card
  (`zone:<id>`) and a zone's turn row (`'zone-turn'`, Area Z), an RPG object's card, and for a token's Spend at the
  top of the panel (the owner's answer (e)). `CardOffers.svelte` draws both kinds in one place, and no place is
  mounted twice. **(spec's choice.)**
- **▶ Run all, ▶ Start and the check's ▶ Run never confirm a card.** ▶ Run all and the check's ▶ Run put it up to
  wait; ▶ Start leaves it a button for the host to press. That is what the report's "stop for a card" asks for
  ("they never confirm a steal or swap unseen"), and it is one rule for a space's card, the landing box, Next turn's
  check and an RPG object's card:
  - **A card is not a deciding action.** `decidingAction` (`bgops.ts:276`) stays a roll, a spin or a question. In the
    code "deciding" is one switch: `runSpace` runs only the first deciding action and nothing else
    (`bgops.ts:203-204`), the space's card shows ▶ Start in place of ▶ Run all (`SpaceCard.svelte:109-113`), and the
    check's ▶ Run does the same (`goon.ts:2021`). A roll earns that (the other buttons are its outcomes); a card
    doesn't: counting it would make ▶ Start on [give a token, steal as a card] skip the token, and leave no ▶ Run
    all to run it.
  - **▶ Run all** (a list with no roll, spin or question) runs every button in order; a card button puts its card up
    and the rest run. The landing is then marked run, and what is left is the waiting card (Next turn, below).
  - **▶ Start** (a list with one) runs that roll, spin or question alone, as today, with its words and its tooltip
    unchanged; a card button in the list stays a button the host presses, like any other outcome.
  - **An RPG object's ▶ Run all** does the same as a space's.
  **(spec's choice: the report says they "stop for a card the way they stop for a roll"; the spec keeps what that is
  for, and not the skipping of the list's other buttons.)**
- **Next turn ▶** (the owner's answer (c)): while a landing's card waits, its check says so and offers Confirm and
  Skip. Skipped counts as dealt with. After a reload nothing waits, so nothing asks. Two things make that true:
  - a Score with the tick or a kind is **not** `instant` (`goon.ts:1869-1870` counts every `score` today), so a
    landing with a card not run yet is "run and left to play out", never "run and go on in one click";
  - `goon.ts` is pure and doesn't read the offers store, so the waiting cards at `'land'`, with their Confirm and
    Skip, come in through `GoCtx`, which `Play.svelte` builds (`:3503`).
- **▶ Spend** (the owner's answer (d)): a waiting card counts as "did something", through the same flag a 🤫 offer
  sets, so the token is spent and stays spent if the card is skipped.
- **Copy and paste**: `pasteFor` keeps a kind and a card in every list. It drops only dice total × N pasted anywhere
  but a die face, with the "N can't work here" toast.
- **Undo**: pressing a card button on a card changes nothing to undo. Confirm is one step. Skip is none. Where the
  press was part of a step (a ▶ Spend that spent the token, a landing run by ▶ Run all), **the waiting card belongs
  to that step**: it keeps the step's id and shows only while the step is in the log, so Undo of the Spend or the
  landing takes the card off with it (it can't be confirmed for a token that was given back) and Redo brings it
  back. Offers are outside the log, so the store checks this itself. A landing's card with no step of its own (its
  button pressed alone, a ▶ Run all that did nothing else) belongs to the move that landed, not to whatever step is
  newest when it's pressed (build review: the board's last move has an id of its own, and the card keeps it; a later
  move in the same turn, such as the landing's own Back 1 or a second Move, carries the turn's earlier landings on, so
  the card stays up and Next turn ▶ still asks about it; that move another player's, and they removed from the
  show, the landings it carried stay), and the button pressed on the landed space's own card puts
  it under the landing box, as ▶ Run all there does.
- **Not included**: a card for "Everyone"; 🎁 reward lists (tokens only); a slice's Score and a question's Worth stay
  two things.

### S.6 Keys

None new. A waiting card is reached and pressed as a 🤫 offer in the same place is.

### S.7 Tests

Unit, to update: `actions.test.ts` (the "Only a wheel slice…" tests become the die-only rule; a card off a wheel
offers and changes no score until Confirm; exact below 0; quiet words on the offer; refuses without a place),
`refs.test.ts` (the rule), `listedit.test.ts` (`pasteFor` keeps kinds and cards), `overlay.test.ts` (a wheel's cards
through the card's new inputs, unchanged), `tokens.test.ts` (a Spend whose card waits is spent; skipped, still spent;
a 🔒 token's card carries the quiet "spends or uses a token" words), `bgops.test.ts` (`decidingAction` is unchanged
for a card Score; ▶ Run all on [give a token, steal as a card] gives the token, puts the card up and marks the
landing run; ▶ Start on [roll, card] runs the roll alone), `goon.test.ts` (a landing with a card not run isn't "one
click"; Next turn's item while a landing's card waits, with the quiet name for a secret space; none once skipped;
`:1273`'s focus selector `.play .panel [data-score-card="<key>"]` still finds a wheel's card), `hostops.test.ts`
(▶ Run all puts the card up and runs the rest; a hidden object's card carries "A hidden object: …"),
`tools.test.ts` (`applyAction` from an offer's draft). To add, in `offered.svelte.test.ts`: a score card's place, the
round change, the limit, the same button replacing its card, and a card whose step left the log (hidden after Undo,
back after Redo).

E2E. Nothing is outdated, and these must pass unchanged, since a slice's row and a wheel's card keep their place and
their markup: `smoke.mjs:919-922` (the tick on a slice), `:1330-1356` and `:1619` (`.ac` Skip and Confirm, the
check's Give; the release waits for this file), `stream.mjs:2050, 2106` (`.ac` Confirm), `cardaction.mjs:601-607`
(`data-score-card` in the tool's box), and `boardgame.mjs:295-303` (a new 💯 Change the score on a space has the
focus on Points, §S.2). To add: `boardgame.mjs` (a "Thief" space: the steal card under the landing, Confirm takes the
points below 0, Undo; Skip, then Next turn goes on; ▶ Run all on a space with a token and a card gives the token and
leaves the card waiting; a 🔒 token's Spend card at the top of the panel in one window names no token, and Undo of
the Spend takes the card off), `rpg.mjs` (an object's "halve the score" card under its card; in one window a hidden
object's card is headed "A hidden object"), `lists.mjs` (one row in a space's, an object's and a token's list; copy a
Bankrupt slice's button to a space and it keeps its kind), `hostlayout.mjs` (the card under a landing box at
1280×720 leaves Confirm in sight).

### S.8 Docs and changelog

`docs/SPEC.md` §5.6 (wheel and dice outcomes) and §6.6 (the score card); `docs/GAMES-MAKER-SPEC.md` §7.10 ("Actions",
`:755`); `docs/making-games.md` (its buttons list); `docs/hosting.md` where it describes a wheel's score card.
`docs/CONSOLIDATION-SPEC.md:954-957` ("a separate later step") gets a line pointing here.

### S.9 Build steps

1. **S1** · **Buttons: a Score button's card can wait under what ran it** (`offerScore`, the store with the card's
   step, `ActionCard`'s two sources, the runner's card case, ▶ Run all, `goon.ts`'s `instant` and its item for a
   waiting card with `GoCtx` fed from `Play.svelte:3503`, ▶ Spend; the checklist and runner rule shrink to dice
   total × N). No changelog line: nothing a user can reach makes such a button until S2, but for a hand-edited file.
2. **S2** · **Buttons: one Score row in every list, with steal, swap, multiply, set and "Host confirms as a card"**
   (the row, `make`, `pasteFor`). *Added: A 💯 Change the score button on a board space, an RPG object or a token's
   Spend can set, multiply, steal or swap scores, and can ask the host to confirm as a card: press the button, then
   confirm on the card under it. Changed: Copying such a button from a wheel slice to another list keeps its kind and
   its card.*

## Area G. A partner clue's typed guesses show in the one ✍ answers box

### G.1 Today

- **Four homes share one box**, `src/play/host/AnswersHost.svelte`: a row per player, who is in, who is still typing,
  who has no phone, a count ("1 of 2 phones answered · Cat answers out loud", `:99-102`), and the words once they may
  show. A tile's is mounted at `HostPanel.svelte:2213`, a pop-up's at `:2130`, the tiebreaker's at `:2406`, the
  Final's at `FinalControls.svelte:934`. The Final uses it with no ✔ / ✘ on the rows (no `onjudge`).
- **The partner clue is the odd one**: `src/play/host/PartnerControls.svelte` reads the same store (`guesses`,
  `:687-697`: `session.remote.answers` when its id is `partnerAnswerId(s)`) and draws its own lines
  (`data-partner-guess`, `:1401-1407`): "✍ Ann guessed: “…”", or in one window before the answer is up "sent a guess
  (viewers can see this window: it shows here once the answer is up)", with the ⏱️ auto-sent mark and a team member's
  name. Only guesses already in get a line. While a guesser is still typing, or has no phone, the panel says nothing.
- **The tick that turns it on** is a partner rule, `PartnerRules.typeGuess` (`model.ts:504`), under ▸ More rules
  (`PartnerSettings.svelte:303-305`, `setTypeGuess` `:175-177`).
- **Two rules of the shared box don't fit as they stand**:
  - its words show as soon as answers close: `words = dual || (!open && !hideUntilShown)` (`AnswersHost.svelte:104`).
    A partner ask closes at the verdict, before the answer is up, so in one window the guess would go on stream the
    moment ✔ Got it is pressed;
  - its heading says "locked (the answer is showing)" or "locked (the answer was on screen)" (`:124`), and a partner
    guess never locks: hiding the answer again reopens an unjudged guesser's box.
- **The report and the code.** Both as the report says. The box already takes `answerUp` (`:39`), which the partner
  passes too.

### G.2 The concept and its words

A typed guess is a typed answer, and the host reads it in the one ✍ answers box. On a partner clue that box sits
inside the partner box, lists this play's guessers, and is headed in the game's own guesser word. Only the box merges:
the tick and its saved flag stay where they are (the owner's answer (a)).

| Piece | Today | After |
|---|---|---|
| A guess that is in | "✍ Ann guessed: “…”" | Ann's row in the box, with her words |
| A guesser still typing | Nothing | Her row, marked as still typing, as on a ✍ tile |
| A guesser with no phone | Nothing | Her row: "answers out loud", and the count says so |
| The heading | (none) | "✍ <Guesser word>" for one, its plural for sides and each-for-themselves, with the count; never "locked" |
| One window, before the answer is up | "sent a guess (viewers can see this window…)" | Who is in, no words; the box's one "⚠ Viewers can see this window" warning |
| The verdict | ✔ Got it / ✘ Missed on the partner box's foot | The same: no ✔ / ✘ on the rows, no Judge all, no choices, no wall |

### G.3 Model and migration

None. Nothing saved, sent or stored changes: phones, the wire, saved games, the Final's own tick, Daily Doubles out
loud.

`AnswersHost.svelte` gains two inputs:

- `wordsUp?: boolean`: when given, the words show when `dual || wordsUp`, in place of the rule at `:104`. The partner
  passes `!!session.revealed`. Left out, every other home behaves as today.
- `neverLocks?: boolean`: the heading leaves out its "locked…" words.

**The two rules become a pure function**, since "may the words show" is a host-panel secrecy rule (one window never
shows a typed answer early) and it is inline in a component no test imports (`AnswersHost.svelte:104, 123-124`):
`answersBoxWords({ dual, open, hideUntilShown, wordsUp, showing, neverLocks })` returns `{ words, locked }`, beside
`phoneAnswers` in `src/play/host/goon.ts` (the box's one pure import today), and the box draws what it says.

### G.4 Who sees what

| | Two windows | One window |
|---|---|---|
| Who is in, who is typing, who has no phone | The host | Viewers too (new on stream; ✍ tiles already show it) |
| A guess's words | The host, as it comes in | Only while the answer is on screen; hidden again if the answer is hidden |
| The ⏱️ auto-sent mark | With the words | Without words until the answer is up |
| The stage | Unchanged: the racers' dots stay; no dot for a pair's guess | The same |

### G.5 Every feature of every part, and how it's kept

- **This play only**: the box lists the guesser, or every guesser with sides or each-for-themselves, in their order
  (the seats `guesses` reads today, `PartnerControls.svelte:690`). It follows ⇄ Swap. A tile played again starts
  empty.
- **When it shows**: only with typing on, from Show question, never during PARTNER UP! (`s.stage === 'pick'`). The
  default stays out loud.
- **Each-for-themselves** (the owner's answer (b)): the Who got it? chips, their ✔ and number-then-Enter stay, beside
  the box. A racer's phone box still closes as they are judged.
- **Still shown**: the ⏱️ auto-sent mark and the team member's name on a guess (the box draws both for a tile).
- **One warning, not two**: the box's own "viewers can see this" line (`offerExposed`, `:121`) replaces the sentence
  in each old line.
- **The stage keeps its size**: the box's rows scroll above the partner box's fixed foot, and a single guesser's box
  takes no more room than it needs. The partner box is already tight at 1280×720.
- **Undo, keys, copy and paste**: nothing changes. The box has no verbs here.

### G.6 Keys

None change. Enter and the number keys keep judging from the partner box's foot and chips.

### G.7 Tests

Unit, in `goon.test.ts`, for `answersBoxWords`: with `wordsUp` given, one window shows no words while it is false
(also once answers have closed, which is the ✔ Got it moment) and shows them while it is true, and hides them again
when it goes false; two windows always show them; `wordsUp` left out gives today's rule for a tile, a pop-up, the
tiebreaker and the Final (`hideUntilShown`); `neverLocks` leaves "locked" out of the heading whatever `showing` is.
`partnerjudge.test.ts` needs no change: the "✍ Ann guessed: …" line was markup in `PartnerControls.svelte:1401-1407`,
and that file's "guessed" strings (`:159, 174, 307`) are `partnerReason`'s and `phoneStatus`'s, which stay.

E2E, outdated: `autosend.mjs` and `partnerphones.mjs` (both read `data-partner-guess` lines). The new checks go in
files that start a buzzer room, since the box reads `session.remote.answers` (`PartnerControls.svelte:687-697`):

- `partnerphones.mjs`: a guesser still typing and one with no phone have rows; in one window the words are absent at
  ✔ Got it and present once the answer is up, and gone again when it is hidden;
- `partnerrace.mjs` (each for themselves, `sides: 'everyone'` and `typeGuess: true` at `:99-101`): every racer's row,
  in order, with the Who got it? chips still there; in a context of 1280×720, the partner box with three guessers
  keeps its foot in sight; and a second clue in its fixture played by sides, for every guesser's row on a side.

(`partnersides.mjs` and `hostlayout.mjs` start no room and type no guess, so they get none of these;
`partnerteams.mjs` has a room and no typed guess.)

### G.8 Docs and changelog

`docs/hosting.md` ("Partner clues", `:319`), `docs/SPEC.md` §6.2 "Single window" (who is typing is on stream for a
partner guess too).

### G.9 Build steps

1. **G1** · **Answers box: the words can wait for the answer, and it can go without "locked"** (`wordsUp`,
   `neverLocks`; no home passes them yet). No changelog line.
2. **G2** · **Partner clues: typed guesses show in the ✍ answers box** (the mount in `PartnerControls.svelte`, the old
   lines go). *Changed: A partner clue's typed guesses show in the same ✍ answers box as every other typed answer, so
   the host sees who is still typing and who has no phone. In one window viewers see that too; a guess's words still
   wait for the answer.*

## Area X. One rule for what comes along when something is copied between games

### X.1 Today

- **A whole round** (📥 Import rounds…, or copy and paste of a round tab) goes through `src/lib/roundcopy.ts`:
  `usedBy` (`:18`) walks the copied thing for the wheels, dice, shops, tokens, stats and 🤫 Cards it uses, by id,
  looping until nothing more comes in, with the files they show and those files' 🗜 phone copies; `settleNames`
  (`:252`) matches each by name and content with what this game has (a token by what it is to hold, `:304`; a stat by
  name and type; a shop or card when the same apart from ids; an untitled 🤫 Card by id only), reuses an earlier copy,
  and names a different one apart ("Potion (copy)"); `settleIds` (`:205`) gives a new id to one whose id is taken by
  something else; `addThings` (`:310`) adds them; `mergedMessage` (`:430`, "Used this game’s …") and `copiesMessage`
  say what happened. A 🎭 deal goes through the same add (`addDealFrom`).
- **Anything smaller** goes through `src/lib/clipboard.svelte.ts`: `holdUsedBy` (`:150`) takes what the copied thing
  uses onto the clipboard, and `adoptUsedBy` (`:171`) adds what this game doesn't have **by id**, silently, without
  phone copies. Seven kinds of paste call it: buttons (`ActionListEditor.svelte:455`), board spaces
  (`BoardGameEditor.svelte:437`), a clue (`RoundEditor.svelte:416`), a category (`RoundEditor.svelte:762`), an RPG
  screen (`WorldEditor.svelte:475`), slide items (`SlideEditor.svelte:1166`) and a slide (`takeCopiedSlide`, `:236`,
  from `SlideEditor.svelte:876`, `ClueEditor.svelte:310, 319` and `SlideTabs.svelte:149, 158`).
- **So two games made apart get a second Gold**: templates and samples give HP, Gold and Potion fresh ids in every
  game, and a pasted "Give 3 Gold" fills a Gold this game's shop doesn't charge. Both outcomes are tested side by
  side: `clipboard.svelte.test.ts:183` (pasted buttons: two "Treasure map" cards) and `:198` (a round: one).
- **Pastes that only bring files** use `adoptMedia` (`clipboard.svelte.ts:193`): board images
  (`BoardDecorEditor.svelte:331`) and stage items during a show (`stageops.ts:133`).
- **The report and the code.** The by-id paste is MERGES-2-SPEC's own choice (its §K.5, "a same-named same-content
  card there is reused" for rounds only, and Part 6 item 8), as the report says. Two things the report doesn't say:
  `settleIds` gives a new id to a thing whose id this game uses for other content, which is the opposite of what a
  paste must do (X.2's exception), so a paste may not go through it; and `roundcopy.ts` imports
  `clipboard.svelte.ts`, so the one engine has to live in `roundcopy.ts` and the clipboard's two adders move there.
  A third: **the clipboard never holds a 🗜 phone copy.** Its files are gathered by "this id is in the copied thing"
  (`mediaShownBy`, `clipboard.svelte.ts:114-119`, used by `holdUsedBy`, `:150-161`, and `holdMedia`, `:128-144`, which
  rebuilds the list down to the ids shown on every element or slide copy). A phone copy is a file of its own, found
  only through `phoneCopy.of` (`phonecopies.ts:12-15`), and its id is in no copied thing. The round path has them
  because `usedBy` reads the source game (`withCopies`, `roundcopy.ts:15-39`); a paste into another game has only
  the clipboard. So the report's side note can't be fixed on the paste side alone (X.3).

### X.2 The concept and its words

One walk and one add for anything copied between games. For something this game doesn't have by id, a paste follows
the round's name rule:

| The pasted thing uses… | What happens | What is said |
|---|---|---|
| Something with an id this game has | It is this game's own, whatever its content (the owner's answer (b): the clipboard holds a snapshot from copy time, so "copy a button, edit its Gold, paste" must not make a copy) | Nothing when they are the same; when they differ, "Kept this game’s Gold (the copied one was different)" **(spec's choice: the report says "perhaps with a toast")** |
| Same name and same content | It is this game's own | "Used this game’s Gold" (`mergedMessage`) |
| Same name, other content | It comes in as a copy named apart, "Potion (copy)" | `copiesMessage`'s words |
| Something this game has nothing like | It comes in | Nothing: an ordinary paste stays silent |
| Any of these, during a show | The same | A count and no names: "Pasted: 2 things matched ones this game has" (the owner's answer (c): "a count, or quiet words") **(spec's choice: the count, and its words)** |

### X.3 Model and migration

Nothing saved changes. In memory:

- **A new entry point in `roundcopy.ts`**, `addCopied(game, pasted, held, opts)`: it takes from `held` (the
  clipboard's lists, which pile up across copies) only what `pasted` uses (`usedBy`), settles each as the table says
  (`settleNames`, never `settleIds`), adds what is new with its files and their 🗜 phone copies, and **returns the
  pasted thing with its ids settled**, plus the words to say. Every caller uses what comes back.
- **A memory of copies made** on the clipboard (the round path's `CopyIds`), keyed by the copied thing's own id, so a
  second paste of the same copied thing reuses "Gold (copy)". It is cleared with the clipboard. (As built: kept per game id, every copy made of a copied thing, since the game being played has the editor's
  game's id; and a paste doesn't walk through an earlier copy, which is this game's own, whatever it uses now.)
- **`adoptUsedBy` goes; `takeCopiedSlide` moves to `roundcopy.ts`.** `holdUsedBy` and `adoptMedia` stay in
  `clipboard.svelte.ts`.
- **The copy side holds phone copies** (X1): `holdUsedBy` and `holdMedia` also keep the 🗜 phone copies of the files
  they keep (from the game being copied from, through `withCopies`; from the clipboard's own list for an earlier
  copy's), and `holdMedia`'s rebuild doesn't prune a phone copy whose file it keeps. (Review fix, 2026-12-06: the
  game's own copy is taken only for the files the thing copied now takes from it; a file the clipboard's other things
  show keeps the copy it was held with, or none, though the game has a file of that id.) `addCopied` then brings a file's
  phone copy with it, and nothing else changes on the copy side.

### X.4 Who sees what

Editor only, but one case: buttons and slide items can be pasted into the game being played, in one window on the
panel viewers see. There the toast gives a count and names nothing, since a "Used this game’s …" toast would name a
token the panel masks.

### X.5 Every feature of every part, and how it's kept

- **The round rule's limits become the one rule's**: a token matches only when it is the same thing to hold (price,
  slot, Spend buttons, one of a kind, whose it is: a players' Gold is not the game's pot); a stat by name and type; a
  shop or card when the same apart from ids; an untitled 🤫 Card by id only; tokens settle before shops. What a thing
  points at is compared once that is settled, so matching goes round until nothing more matches (a Potion whose Spend
  heals HP is this game's once HP is), and only then is a copy made; two things that point at each other still don't
  match. (Review fix, 2026-12-06: this reaches Import rounds… and 🎭 deals brought in through it too, as they share the
  rule, by the Owner's answer X(b), "one engine and one name rule"; awaiting the owner's confirmation. Two games made
  from the Mini quest then share one Potion, Sword and Village shop there too, and a players' Gold or a deal's wheel
  slice giving it comes in as "Gold (copy)" where this game's only Gold is the game's.)
- **A button pasted into a 🎁 reward list** whose token is the game's or an opponent's is left out (counted in the
  "can't work here" toast) before anything comes along with it. (Review fix, 2026-12-06.)
- **Wheels and dice are not matched by name**, as in a round copy (`settleNames` settles tokens, stats, shops and
  🤫 Cards): one this game doesn't have by id comes in, and one it has by id is this game's own.
- **Each paste stays one undo step** with its files and what it brought. Ctrl+V and the paste menus stay where they
  are.
- **The paste-time repairs stay** and run on the settled ids: a button aimed at a screen, space, zone, shop, wheel or
  token that isn't here is re-aimed or left out, and the "N can't work here" toast stays (it comes after the one
  above, as its own toast). A pasted partner clue's card copy stays.
- **Pastes that only bring files** (board images, stage items during a show) are unchanged.
- **Phone copies come along** (the 🗜 copy of a pasted card button's picture), which fixes the report's side note.
- **Left as they are**, but for the one name rule above: Import rounds… and its own toasts, 🎭 deals and the deal's
  "already in this game" check, 💾 Keep from the show (the live game is a copy of the same game, so ids are the truth
  there), the tokens CSV, the clue text import, 📂 Open and Save a copy.

### X.6 Keys

None change.

### X.7 Tests

Unit, to update: `clipboard.svelte.test.ts`. X2 removes `adoptUsedBy`, which that file calls in seven tests (`:40,
60, 71, 80, 115, 160, 183`): each moves to `addCopied` and keeps what it pins (a wheel, dice, tokens, stats and files
come along once; a second paste adds nothing). `:183` changes on purpose: pasted buttons now match the card by name
and content, so one "Treasure map", and a same-named card with other content comes in as "(copy)". `:198` (a round)
stays. Added there for X1: `holdUsedBy` and `holdMedia` keep a card picture's 🗜 phone copy, and a later element
copy doesn't prune it. `roundcopy.test.ts` (the "Used this game’s" words now also from a paste). To add, in
`roundcopy.test.ts`: `addCopied` returns the pasted thing re-pointed at this game's Gold; same id with other content
keeps this game's and says so; a second paste reuses the copy; only what the pasted thing uses comes in, though the
clipboard holds more; the 🗜 phone copy comes with a card's picture; the count-only words during a show.
`listedit.test.ts` (the repairs run on settled ids).

E2E. No file expects a second "Treasure map" (`cardaction.mjs` never pastes: its clipboard lines, `:804, 945`, read
copied card words). The checks that paste across games today must keep passing, and the new ones go beside them:

- `editorfixes.mjs:815-860` (the sample's Forest screen pasted into a new RPG game that already has the HP preset:
  the name-match case, with Ctrl+Z and Ctrl+Y of the paste). Its expectations are the ones X2 changes: this game's
  own HP is used, the toast says so, and **one Ctrl+Z still takes the screen, its files and what it brought away
  together**, with Ctrl+Y bringing all of it back;
- `board.mjs:703-727` (a wheel tile pasted into another game: wheels are not matched by name, so unchanged), with a
  clue and a category whose buttons give a token this game has: one token, the toast;
- `slideeditor.mjs:997-1018` (a picture pasted into another game: files only, unchanged), with a slide item whose
  card button uses a 🤫 Card;
- `lists.mjs` (copy a "Give 3 Gold" button in one game, paste in another that has the same Gold: one Gold, the
  toast; with a different Gold: "Gold (copy)"; one Ctrl+Z takes the buttons and the copy away);
- `boardedit.mjs` (✎ Edit board during a show, in one window: the file that drives a space's Buttons list in play,
  `:755, 919, 995`): paste a "Give 3 Gold" button copied in another game; the toast gives a count and no name;
- `dealcopy.mjs` (unchanged).

(`onestage.mjs` has no editor and no paste, and `worldfixes.mjs` pastes nothing; the cross-game pastes that exist are
the three above.)

### X.8 Docs and changelog

`docs/making-games.md` ("Working with rounds", `:29`, and the "(copied buttons bring them too)" line at `:41`);
`docs/MERGES-2-SPEC.md` gets a note at §K.5 and at Part 6 item 8 that this area replaces the by-id paste, by the
owner's answer of 2026-12-05.

### X.9 Build steps

1. **X1** · **Copying: one engine brings what a pasted thing uses** (`addCopied`, the memory of copies,
   `takeCopiedSlide` moved, and `holdUsedBy` and `holdMedia` holding 🗜 phone copies; no paste calls the engine
   yet). No changelog line.
2. **X2** · **Copying: a paste between games uses this game's own token, shop or card when it has the same one, and
   says so** (the seven paste sites, the toasts, `adoptUsedBy` removed). *Changed: Pasting a clue, a category, an RPG
   screen, board spaces, buttons, a slide or slide items from another game now uses this game's own token, shop or
   🤫 Card when it has the same one, and says so; one that differs comes in as a named copy. Fixed: A pasted card
   button's picture brings its 🗜 phone copy.*

## Area T. The game has one clue text style, kept in 🎨 Theme, and it is a whole look

### T.1 Today

- **🎨 Theme › Clue text** sets a font and a colour: `Theme.clueFont` and `.clueColor` (`theme.ts:41-42`), edited in
  `ThemeEditor.svelte:404-430` (its section in `SECTIONS`, `:182`; "Each clue's own" when neither is set). A change
  goes through `src/lib/cluetext.ts`: `setClueText` (`:34`) rewrites the main text (`mainText`, `:27`: the first text
  item) of every slide `clueSlides` lists (`:16`: board clues and their 🤫 cards, Finals and their cards, slides
  rounds, the tiebreaker) that still has the old value, one field at a time; `followClueText` (`:52`, some twenty
  callers) gives a new slide's main text the theme's two fields; `setTheme` (`:67`) lets a saved or shared theme
  replace them, even with none. A preset keeps them (`themesource.ts:25`, `withPreset`). Files and codes carry them
  (`themefile.ts`: `sanitizeTheme` `:79` with `clueFont` at `:90`, `OPTIONAL_THEME_COLORS` `:60`, `KNOWN_KEYS` `:370`;
  `mytheme.ts:126-127, 139, 158`; `repairTheme`, `model.ts:3645`), `themeapply.ts:36` loads the font, and
  `historylabel.ts:909-910, 1088` names the change.
- **Slide editor › Use this style elsewhere** copies a full look, once: `STYLE_KEYS` (`ops.ts:596-613`, sixteen
  fields: font, size, weight, italic, underline, uppercase, colour, align, vAlign, line height, letter spacing,
  stroke, shadow, glow, background, auto-fit) onto the main texts `textStyleTargets` picks (`:624`), through `restyle`
  (`:667`). Its nine scopes are in `Inspector.svelte:409-426`, the last "Everything in the whole game" (`:426`).
  `SlideEditor.svelte`'s `applyStyle` (`:846-855`) makes it one history step ("Restyled the main text on N slides")
  with a toast ("Style applied to N slides").
- **They don't know about each other**: after a push, the next tile comes in with the theme's font and colour only; a
  later Theme change skips what the push changed; the Theme page still reads "Each clue's own"; a saved theme carries
  two fields; and the push misses 🤫 cards (`textStyleTargets` lists none), which the Theme's change reaches.
- **The stage** draws the Final's category straight from the two theme fields (`AudienceView.svelte`,
  `finalCategorySlide`, `:199`, the fields at `:207-208`).
- **One editor writer goes around both functions**: a main text that was deleted and is brought back (`addText`,
  `SlideEditor.svelte:420-428`) sets `t.font = game.theme.clueFont ?? t.font` and `t.color = game.theme.clueColor ??
  t.color` itself.
- **What an older app does with a theme key it doesn't know**: it keeps it. A game's theme is loaded as
  `{ ...defaults, ...data.theme }` (`model.ts:2455`), `repairTheme` (`:3645-3654`) deletes only bad known keys, and the
  file is the game as JSON. Only a theme file or code goes through the whitelist (`themefile.ts:79-116, 370`). A My
  theme applied there keeps the game's other keys (`mytheme.ts:122-135`); a preset drops them (`withPreset`,
  `themesource.ts:25-28`, which names what it keeps).
- **The report and the code.** As the report says. Its "about fourteen new theme fields" are the sixteen less font
  and colour; this spec keeps them in one object.

### T.2 The concept and its words

The game has one clue text style, kept in 🎨 Theme, and it is a whole look. It is set from either place:

- **On the Theme page**, which keeps Font and Colour as its controls. A change there moves only the texts still
  following, one style field at a time, as today.
- **From any question's text**, with Use this style elsewhere › Everything in the whole game, which now means "make
  this the game's clue text". It still overwrites every main text, ones with a look of their own included, and it
  records the look in the theme. After it, every text follows again.

| Piece | Today | After |
|---|---|---|
| Theme › Clue text | Font, Colour, "Each clue's own" | Font, Colour, and one read-only line for the rest ("Look: 72, bold, outline, shadow, centred" or "Look: each clue's own") with ✕ Reset look (the owner's answer (a)) **(spec's choice: the line's words)** |
| "Everything in the whole game" | Copies the look onto every main text | The same, and makes it the game's clue text; reaches 🤫 cards (the owner's answer (d)) |
| Its toast | "Style applied to N slides" | "Style applied to N slides. It is the game's clue text now (🎨 Theme), and the theme counts as edited" |
| "Questions in the whole game", "Answers in the whole game" | Plain copies | Plain copies; their hint: "A one-off copy: the game's clue text stays as it is" (the owner's answer (b)) |
| The other six scopes | One-off copies | The same, untouched |
| A new tile, Final, slide or 🤫 card | The theme's font and colour | The whole look |
| The Final's category on stream | The theme's font and colour | The whole look (the owner's answer (c)) |

### T.3 Model and migration

- **`Theme.clueLook?`**, one object holding any of the fourteen fields of `STYLE_KEYS` other than `font` and `color`,
  each in the shape a text item has it (`model.ts:122-137`). For the four a text may lack (stroke, shadow, glow,
  background), `null` in the look means "none": a recorded look says so, so a text with an outline of its own loses
  it on the push. A field left out means "each clue's own" for that field. **(spec's choice: one object, and `null`
  for none.)**
- **`clueFont` and `clueColor` keep being read and written as they are.** An old game or theme file looks and behaves
  as now. **An older app doesn't use `clueLook` but keeps it in the game it saves** (T.1), while its theme files and
  codes drop it. So a game saved by the new app and edited in the old one can come back with its look intact and
  its font, colour or texts changed there: **a look that no longer matches any text is an ordinary state** (T.5), and
  nothing may assume the texts match it.
- **Every field passes the theme's whitelist and its CSS-safety checks**, in `sanitizeTheme` and in `repairTheme`:
  numbers finite and within the inspector's own limits, booleans as booleans, `align` and `vAlign` from their three
  values, each colour through the check the theme's colours pass, nested objects rebuilt key by key, anything else
  dropped. A look can arrive in a stranger's theme code. `KNOWN_KEYS` gains `clueLook`.
- **Carried wherever the two fields are**: theme files and codes, My themes (`mytheme.ts`), "Use a theme from another
  game…", `withPreset` (a preset keeps the game's look), `setTheme` (a saved or shared theme replaces it, even with
  none), `themeapply.ts` (nothing new to load: the font is still `clueFont`), the history labels, and the Clue text
  section's Reset.
- **No migration.** No look in the theme is today's game.

### T.4 Who sees what

Editor only, but the Final's category on stream, which takes the look. Nothing in play, on phones or in the host
panel changes.

### T.5 Every feature of every part, and how it's kept

- **Following is decided per style field**, sixteen of them now: a clue with its own size but the default colour
  still takes a colour change. `setClueText` and `followClueText` take the look as they take the font; their callers
  don't change. A text follows a field only while its own value is the theme's, so with a look no text matches (one
  that came back through an older app, T.3) a Theme change rewrites nothing, every text reads as having its own look,
  and a new slide still comes in the look.
- **A main text brought back in the slide editor** (`addText`, `SlideEditor.svelte:420-428`) goes through
  `followClueText` in place of its two assignments, so it comes back in the whole look and follows later changes
  (T1).
- **Theme**: "Each clue's own" and the reset back to it; plain white still draws in the theme's "text on slides"
  colour (`clueTextColor`, `theme.ts:401`); the contrast and chroma-key warnings; Reset section; copy and paste
  colour. Undo of a Clue text change stays on the Theme page.
- **Use this style elsewhere**: all nine scopes and the questions / answers / both choice; one undo step that says
  how many slides changed, with a toast and no dialog. For the whole-game push that one Undo puts back both the texts
  and the theme's style. The words never change, and the source text is never a target. A Final, the tiebreaker and
  a slides round keep their "own slides" scopes.
- **🤫 cards**: the whole-game push reaches the cards `clueSlides` lists (a tile's, a Final's and the tiebreaker's). The other scopes
  keep leaving cards alone.
- **Position stays out of the style**: auto-fit belongs to the look; the box's place and size do not.
- **Copy and paste**: a pasted slide keeps the look it was copied with (it has a look of its own until a field
  matches the theme's again).

### T.6 Keys

None change.

### T.7 Tests

Unit, to add: `cluetext.test.ts` (there is none today; `setClueText`'s tests are in `checklist.test.ts`): following
per field for each of the sixteen; a new slide comes in the look; `null` takes an outline off; `setTheme` replaces a
look with none; a look no text matches (a Theme change rewrites nothing, a new slide still comes in it). To update:
`themefile.test.ts` (each field's validator: a bad number, a bad colour, a string where an object belongs, an
unknown key; a round trip through a file and a code), `mytheme.test.ts`, `themesource.test.ts` (a preset keeps the
look), `migrate.test.ts` (`repairTheme`: a bad field of the look is dropped, a good look survives a load),
`ops.test.ts` and `multislide.test.ts` (the whole-game scope records the look and lists card slides; the other eight
don't), `slidesround.test.ts`, `historylabel.test.ts`, `usage.test.ts`, `theme.test.ts` and
`roundtools.svelte.test.ts` where they name the scope (`rewards.test.ts` names neither the scope nor a clue-text
field, and is not touched).

E2E. Nothing is outdated: `themes.mjs` reads none of the Clue text section's words. Its Clue text checks (`:122-130`,
`:278-310`: the "Clue text font" and "Clue text color" controls, "Undid Clue text font", the contrast note) must pass
unchanged, and so must the "Style applied to N slides" toasts on category and round scopes (`smoke.mjs:731-736`,
`editorfeatures.mjs:161`, `layers.mjs:276`), whose words T.2 leaves alone. No e2e uses the whole-game scope today.
To add: `themes.mjs` (push from a clue; the Theme page's line; a new tile comes in the look; a main text deleted and
brought back comes in the look; ✕ Reset look; one Undo puts back both; save as a theme file and put it on another
game), `slideeditor.mjs` (the whole-game toast and the two hints), `multislide.mjs` (a slides round),
`finalcards.mjs` or `savedcards.mjs` (a card takes the push), `stream.mjs` (the Final's category in the look).

### T.8 Docs and changelog

`docs/SPEC.md` §5.7 ("Theme", `:712`) and §5.3 (`:556-557`, "Apply style to all clues" beside the default template);
`docs/making-games.md` ("Themes", `:155`).

### T.9 Build steps

1. **T1** · **Theme: Clue text remembers a whole look, and new slides come in it** (`clueLook`, its validators, files,
   codes and My themes, the follow rule, `addText`, the Theme page's line and reset, history labels). No changelog
   line: nothing a user can reach records a look until T2 (the Theme page's new line reads "Look: each clue's own").
2. **T2** · **Slides: "Everything in the whole game" sets the game's clue text, 🤫 cards included** (`applyStyle`,
   the card slides, the toast, the two hints). *Changed: Use this style elsewhere › Everything in the whole game now
   makes that look the game's clue text in 🎨 Theme: the whole look (size, weight, outline, shadow, glow, box,
   alignment), not only a font and a colour. New tiles, Finals, slides and 🤫 cards come in it, saved and shared
   themes carry it, and it reaches 🤫 cards. 🎨 Theme › Clue text shows the look in one line, with ✕ Reset look.*
3. **T3** · **Stage: the Final's category takes the clue text's whole look**. *Changed: The Final's category on
   stream is drawn in the clue text's whole look, so it keeps matching the Final's question.*

## Area Z. A board game's off-board zone gets what a space has: a card and a Buttons list

### Z.1 Today

- **The model**: a position is a space or a zone (`BoardGameState.positions`, `model.ts:3815`); `sendTo` puts a
  player on either (`boardgame.ts:539-546`); the 📍 Send to button aims at either (`model.ts:1864`,
  `actions.ts:649`). A space has two Buttons lists, `onPass` and `onLand`. A zone is `{ id, name, slide, hostNotes? }`
  (`BoardZone`, `model.ts:3785`), and its repair touches only ids and the slide (`:3309-3310`).
- **The editor** (`src/editor/boardgame/BoardGameEditor.svelte`): three views, by three buttons (`view`, `:110`;
  "⬤ Spaces (N)", "🖼️ Board backdrop", "🌀 Off-board zones (N)", `:870-872`). The zones view (`:1231-1275`) is a list
  with ＋ Add zone (`addZone`, `:732`), reorder (which sets the Send to order), Duplicate (`duplicateZone`, `:768`),
  Delete with the buttons aimed at it unlinked (`unlinkGotos`, `:649`), Name, Host notes and "✎ Edit its screen…"
  (the slide modal at `:1279`). The Spaces view's side panel shows a space's inspector, with its two lists
  (`:1182, 1184`), and only Tips when nothing is selected (`:1209`).
- **Play** (`src/play/boardgame/BoardHost.svelte`): 📍 Spaces… lists spaces only (`:474-485`) and opens a space's card
  (`openCard`, `:341`; `SpaceCard.svelte`, mounted at `:364` with its 🤫 offers at `:367`). Zones have the 📺 On screen
  pick (`:486-498`) and a place in Send to (`:605-613`). When the turn comes to a player in a zone the turn box says
  "<name> is in <zone>: 📍 Send them to a space first" (`offBoard`, `bgops.ts:88`, read at `BoardHost.svelte:184`) and a
  move by count refuses (`:261`). The zone's notes show while someone is in it (`busyZones`, `bgops.ts:55`): in one
  window on the panel's notes row (`:514-516`), with two windows in the host's info (`HostInfo.svelte:410`).
- **The stage** (`BoardGameStage.svelte:303-310`): a zone's label along the top while someone is in it, and every zone
  as a drop target while the host drags a piece.
- **The space's card** (`SpaceCard.svelte`): its buttons run "for the selected players, else whoever's turn it is"
  (`who`, `:47`), each as one step, with the 🤫 offers of `space:<id>`; ▶ Start runs a list's deciding button
  (`runSpace`, `bgops.ts:187`).
- **Who reads a board round's button lists** (`grep -n "onPass\|onLand" src`): `refs.ts` (`allActions`, `:123`),
  `model.ts` (the repair, and `repairSoundCues`, `:3510`), `boardgame.ts` (the checklist, `:721`, and more),
  `usage.ts`, `find.ts`, `historylabel.ts`, `listedit.ts`, `ops.ts` (`reidRound`, `:711-728`), `validate.ts`,
  `session.ts`, `roomlink.ts`, `remote.svelte.ts`, `samples.ts`, `goldengames.ts`, `boardedit.ts`,
  `midgame.svelte.ts`, `goon.ts`, `bgops.ts`, `Play.svelte`, and the components `BoardGameEditor`, `BoardHost`,
  `SpaceCard`, `BoardSpaceButtons`, `BoardEditPanel`.
- **The report and the code.** The report's `boardgame.ts:540-547` is `sendTo` at `:539-546`. Its "the zone's notes
  move into that card" and its "its notes visible while someone is in it" pull two ways; Z.5 keeps both.

### Z.2 The concept and its words

A place in a board game is on the path (a space) or off it (a zone), and both are one kind of thing to the maker and
the host: a name, notes, a card, and a Buttons list edited with the same button editor. A zone has **one plain list**:
no When passed and no When landed on, because nobody walks into a zone. Zones stay their own saved list; a zone is
never stored as a space.

| Piece | Today | After |
|---|---|---|
| Where zones are edited | A third view, "🌀 Off-board zones (N)" | A "🌀 Off-board zones" list in the Spaces view's side panel, shown while nothing is selected, above Tips. The third button goes (the owner's answer (b)) |
| A zone's row in that list | ⋮⋮, Name, Host notes, ✎ Edit its screen…, ⋯, 🗑 | ⋮⋮, the zone's name as a button that selects it (the side panel then shows its inspector), ⋯, 🗑: the one row pattern (`RowTools.svelte`). Name and Host notes are typed in the inspector. Deselecting, as a space is deselected, shows the list again |
| ＋ Add zone | Adds a row, the typing in its name, selected | Adds the zone and selects it: the typing is in its inspector's Name, selected |
| A zone's inspector | Name, Host notes, ✎ Edit its screen…, in its row | The space's inspector, with Name, Host notes, **Buttons** and "✎ Edit its screen…". Colour, picture, mark, ways on, the secret look and the name switch don't show |
| 📍 Spaces… in play | Spaces | Spaces, then "🌀 <zone>" lines; each opens its card |
| A zone's label on the stage | A drop target | Also: a click with no piece in hand opens its card |
| A zone's card | (none) | Name, who is in it, its notes, its buttons, 📍 Send here, 📺 Show its screen. No ▶ Run all (the owner's answer (c)), no Show / Hide to viewers |
| The turn of a player in a zone | "…is in Shadow Realm: 📍 Send them to a space first" | The same line, and under it the zone's buttons for that player, where a landing's buttons show (the owner's answer (a)) |

### Z.3 Model and migration

- **`BoardZone` gains `actions?: Action[]`.** Left out or empty is today's zone.
- **No migration.** The repair gives the list what a space's lists get: entries that are buttons, ids of their own,
  and a place in `repairSoundCues`' walk.
- **An older app** ignores the list: its repair leaves a zone's other keys alone (`model.ts:3309-3310`), so the list
  survives a save there. Its checklist, Find and usage don't see those buttons.

### Z.4 Who sees what

| | Two windows | One window |
|---|---|---|
| A zone's card and its buttons | The host | On stream, by the panel's rules: a button that names a secret space says "?" (`describeAction` with what is seen, as a space's card passes it, `SpaceCard.svelte:63`) |
| A zone's notes | In the host's info while someone is in it, and on its card | On the notes row while someone is in it (as today; they are not secret), and on its card |
| Log, toast, Undo | "Shadow Realm: Roll 1d6 (Ann)" | The same; a zone's name is never secret |
| Viewers | The zone's label and screen, as today | The same |

Phones get nothing new.

### Z.5 Every feature of every part, and how it's kept

- **Zone, in play**: its own screen and the 📺 On screen pick; its label while someone is in it; every zone a drop
  target while a piece is dragged; pieces along the bottom of its screen; the "Send them to a space first" hint on a
  move by count; never the start, the finish or on the path.
- **Its notes**: on its card always, and where they show today while someone is in it. On the one-window notes row
  the zone's entry becomes a button that opens the card. **(spec's choice: both of the report's sentences are kept;
  nothing that shows today stops showing.)**
- **Zone, in the editor**: ＋ Add zone, reorder (the Send to order), Duplicate (its buttons copied with new ids),
  Delete with buttons unlinked, "✎ Edit its screen…", 🔍 Find's jump to it (`nav.svelte.ts:268`, now into the Spaces
  view with the zone selected).
- **A zone's buttons** run for the picked players, else whoever's turn it is, as on a space's card. Each run is one
  undoable Log step named with the zone. Move ±N from a zone still says why it can't. They never count as the turn's
  landing, so Next turn's check doesn't wait for them (a waiting score card of Area S excepted: that is a card, not a
  landing).
- **On the turn of a player in that zone** (Z4): the buttons show in the turn box, in a row of their own
  (`data-zone-turn`) where the landing box sits (`BoardHost.svelte:633`), for that player, with the 🤫 offers and
  score cards its buttons put up under it. **The row has a place of its own, `'zone-turn'`, as the landing box has
  `'land'`** and the zone's card has `zone:<id>`: an offer goes to the place of the button that was pressed.
  `CardOffers.svelte` draws every offer whose place is its own and gives the keys to each as it arrives (`:30,
  36-41`), so one place mounted by both the row and the open card would draw each waiting card twice, with two
  Confirm buttons. Spaces already keep the two apart (`'land'` against `space:<id>`, `bgops.ts:200`).
- **One card, not two**: `SpaceCard.svelte` takes "a place", a space or a zone, and its helpers in `bgops.ts` with it.
  For a zone it leaves out the passing row, ▶ Start / ▶ Run all, and Show / Hide to viewers. A click on a zone's
  label reaches the panel the way a space's does: `BoardGameStage.svelte` (`onspacecard`, `:47, 214`), passed through
  `AudienceView.svelte` (`:108, 153, 1205`) from `Play.svelte` (`:7594`), each given the zone's twin.
- **Every reader of a board round's button lists takes in the zone's list**: the checklist, Find, usage, the token
  remap, round copy and import, `reidRound`, `repairSoundCues`, `allActions`, the history labels, the Send to relink
  (`listedit.ts:265`, `unlinkGotos`), a show's token remap (`session.ts:2666`), and Area L's dice link. The builder
  greps `onPass|onLand` (the list in Z.1) and handles each, through one helper that yields a round's lists with their
  place. Five that are easy to miss, each with a test of its own (Z.7):
  - the checklist's 🤫 card lines for a space's buttons (`validate.ts:361`, `cardsIn(s.onLand, s.onPass)`);
  - the cards a space's buttons send, in usage (`usage.ts:198`);
  - deleting a space in ✎ Edit board, which unlinks Send to buttons in spaces' lists only (`boardedit.ts:136`);
  - a show's token remap over a `board:` snapshot's lists (`session.ts:2665-2666`: it walks the snapshot's spaces,
    and a zone's list wherever the snapshot carries zones);
  - 🔍 Find's jump to a zone (`nav.svelte.ts:267-270`), re-aimed at the Spaces view with the zone selected.
  **A guard keeps it so**: `boardlists.guard.test.ts`, in the style of `hidden.guard.test.ts`, lists the files that
  may name `onPass` or `onLand` because they mean one of the two lists on purpose (the model's type and repair, the
  helper, the space's inspector and card, `runSpace` and the landing's check, the samples) and fails for any other
  file under `src`, so a reader of "every button of a round" can only go through the helper. **(spec's choice.)**
- **The kinds a zone's list offers** are a space's: 📍 Send to, 🎲 Roll dice, 🎡 Spin, 🛒 Open a shop, ❓ Ask a
  question and the rest. ↔ Move ±N, ⏭ Skip next turn and 🔁 Roll again are offered too and behave as from a space's
  card for a player in a zone.
- **Editing a zone's buttons during the show** (✎ Edit board) is not built: `BoardSpaceButtons.svelte` stays a
  space's. **(spec's choice.)**
- **Space**: everything as today, including that a teleport to a space offers nothing by itself.
- **Copy and paste**: a zone's list takes pasted buttons as a space's does (`pasteFor`, not an outcome, not an
  object). A copied round brings its zones' buttons and what they use.
- **Undo**: in the editor each change is one step; the zone's history labels name it as a space's do.

### Z.6 Keys

None new. Esc closes a zone's card as it closes a space's. The zone list's keys work from its rows, as in every list
of that pattern: with the focus in a row (its name button, its ⋮⋮ or its ⋯), Alt+↑/↓ reorders, Ctrl+D duplicates and
Shift+F10 opens the row's menu, which a right-click on the row opens too, with the same five items as today
(✎ Edit its screen…, ⧉ Duplicate, ▲ Move up, ▼ Move down, 🗑 Delete zone). In a zone's inspector those keys do what
they do in a space's: the list isn't on screen there.

### Z.7 Tests

Unit, to update: `boardgame.test.ts` (the checklist names a zone's broken button; `sendTo` unchanged), `refs.test.ts`
(`allActions`), `find.test.ts`, `usage.test.ts`, `historylabel.test.ts`, `listedit.test.ts` (the Send to relink
reaches a zone's own list), `roundcopy.test.ts` (a copied round brings what a zone's buttons use), `migrate.test.ts`
(the repair: ids, cues; a show's token remap reaches a zone's list in a `board:` snapshot), `ops.test.ts`
(`reidRound`), `validate.test.ts` (a 🤫 card line for a zone's button), `usage.test.ts` (the cards a zone's buttons
send), `boardedit.test.ts` (beside `src/play/boardgame/`: deleting a space in ✎ Edit board unlinks a zone's Send to
it), `nav.test.ts` (Find's jump to a zone lands in the Spaces view with the zone selected), `bgops.test.ts` (`:296`:
a zone's button runs for the picked player, else the turn's; one step; it is no landing; pressed in the turn row its
offer goes to `'zone-turn'`, pressed on the card to `zone:<id>`), `offered.svelte.test.ts` (with the card open and
the turn row up, an offer is listed by one of them), `goon.test.ts` and `playermenu.test.ts` where they build a
Shadow Realm. To add: `boardlists.guard.test.ts` (§Z.5).

E2E, outdated: `boardgame.mjs`, `lists.mjs` and `editorfixes.mjs` (each presses "Off-board zones";
`editorfixes.mjs:1238` walks the three views, now two). What the zone-row checks become, since Name and Host notes
move to the inspector:

- `lists.mjs:617-629` (reorder): Alt+↑ with the focus on a row's name button, not in a `Zone name` field; the
  ⋮⋮ drag, the header's ↶ and "the list has no ↶ of its own", and Delete with its note and Undo, all ported as they
  are. The order is read from the rows' names.
- `lists.mjs:631-636` (the row's right-click menu and its five items): ported as it is.
- `lists.mjs:643-644` (Ctrl+D) and `:645-656` (Shift+F10): with the focus on a row, not in its name field.
- `boardgame.mjs:450-455`: ＋ Add zone selects the new zone, and the typing is in its inspector's Name, selected;
  "✎ Edit its screen…" is pressed in the inspector.

To add, in `boardgame.mjs`: a Shadow Realm with "Escape: roll dice" and a shop; its line in 📍 Spaces… opens its
card, and so does a click on its label on the stage with no piece in hand; on the turn of the player in it the
buttons show in the turn box and run for them; with the card open too, a 🤫 offer from the turn row shows once;
Undo; one window: a Send to a secret space says "?", and the zone's entry on the notes row is a button that opens its
card. In `lists.mjs`: the zone list in the side panel, the shared inspector without the space-only fields.
`hostlayout.mjs`: the turn box with a zone's buttons at 1280×720 (its board round has `zones: []` at `:175`: it
gains one).

### Z.8 Docs and changelog

`docs/GAMES-MAKER-SPEC.md` §7.13 ("Board game mode", `:846`), `docs/hosting.md` ("Board game rounds", `:744`),
`docs/making-games.md` ("The board game", `:130`), `docs/SPEC.md:345-347` (the lists' one row pattern names zones
among the rows whose keys "work from any field in the row": a zone's row now holds a name button, and its fields are
in the inspector), and a `WHAT_MOVED` line: Off-board zones are in the Spaces view.

### Z.9 Build steps

1. **Z1** · **Board game: a zone has a Buttons list, and everything that reads a round's buttons reads it** (the
   model, the repair, the readers; nothing edits or runs it yet). No changelog line.
2. **Z2** · **Board game editor: zones are edited in the Spaces view, in the space's inspector, with buttons** (the
   list in the side panel, the inspector, the third view goes, Find's jump). *Changed: Off-board zones are edited in
   the Spaces view's side panel, in the same inspector as a space.* (The Buttons list is in the inspector from this
   step, and nothing runs it until Z3: its "Added" line is Z3's, and Z2 is never pushed without Z3.)
3. **Z3** · **Board game: a zone's card, from 📍 Spaces… and its label** (`SpaceCard` takes a place). *Added: An
   off-board zone has its own buttons (a shop, a wheel, an "Escape: roll dice"), run from its card: a zone's line in
   📍 Spaces… and its label on the stage open the card, with its notes and buttons.*
4. **Z4** · **Board game: a zone's buttons show on the turn of a player in it**. *Added: When the turn comes to a
   player in a zone, the zone's buttons show in the host panel for that player.*

## Area W. A board game's "How to win" joins "hidden until you show it"

### W.1 Today

- **The editor** (`BoardGameEditor.svelte`): the How to win box (`data-field="win-notes"`, `:861`) and one tick,
  "Show it on the board" (`:863`). Saved as `winNotes?` and `winPublic?` (`model.ts:3808-3809`).
- **The stage** reads the tick straight: `round.winPublic && round.winNotes` draws "🏆 <rule>" in the top labels row
  (`BoardGameStage.svelte:300`).
- **The panel** (`BoardHost.svelte:506-511`): "🏆 <rule>", with nothing after it when ticked, " (secret)" with two
  windows and " (not on the board)" in one window, where viewers read it.
- **Nothing can show it during the show**: no host verb, no button target, no field in Edit board.
- **The one record** (`src/lib/hidden.ts`): `Hideable` has four kinds (`:10-19`), keyed `item:<id>`,
  `object:<world>/<id>`, `space:<round>/<id>`, `screen:<world>/<id>` (`revealKey`, `:30`; the type `RevealKey`,
  `model.ts:87`); `startsHidden` (`:38`); `hiddenIn` (`:46`); `isRevealKey` (`:198`), which the session repair uses to
  drop a key it doesn't know (`session.ts:2951`); `revealSlice` and `slicePrefix` (`:185, 192`), which cut the record
  by "kind:scope/" for Undo.
- **🫣 Peek** (`src/play/host/Peek.svelte`, `peeks.svelte.ts`) is the one way, in one window, to see what the panel
  masks; a question's waiting 📝 notes use it (`HostPanel.svelte:2102-2108`).
- **The report and the code.** The report says a secret space's notes wait behind 🫣 Peek. In the code a secret
  space's notes wait for 👁 Show to viewers, with no Peek (`SpaceCard.svelte:95`, `BoardHost.svelte:655`); what waits
  behind Peek is a question's notes. The owner's answer names Peek, so the rule waits behind Peek, drawn with the
  same component. The report also says the new kind "needs its own case in four small places" because a round's line
  has no id; this spec gives it a fixed one so the record's Undo slices work unchanged.

### W.2 The concept and its words

How to win is one more thing that can be hidden until the host shows it. The editor's tick stays and means "starts
shown". During the show the How to win line in the host panel gets the two verbs, as one undo step, for tonight
only.

| Piece | Today | After |
|---|---|---|
| The editor | The box and "Show it on the board" | Unchanged |
| The panel's line, shown | "🏆 Reach Finish with 3 keys" | The same, with a small 🙈 Hide from viewers |
| The panel's line, hidden, two windows | "🏆 … (secret)" | The same, with a small 👁 Show to viewers |
| The panel's line, hidden, one window | "🏆 … (not on the board)", on stream | "🏆 How to win (secret)", a 🫣 Peek to read it, and 👁 Show to viewers (the owner's answer (a)) |
| The Log step | (none) | "Show How to win to viewers" / "Hide How to win from viewers": never the rule's words |
| A Show / Hide button's targets | An object, a screen, a space, a picture, the next one | Also "🏆 How to win" (the owner's answer (c)) |

### W.3 Model and migration

- **The record** gains a kind: `Hideable` gets `{ kind: 'win'; round: Pick<BoardGameRound, 'id' | 'winPublic'> }`;
  its key is `win:<round id>/rule`; `startsHidden` is `!round.winPublic`; `RevealKey` and `isRevealKey` learn the
  `win` kind. `hiddenIn`, `putShown`, `revealSlice` and `slicePrefix` need no case; `hiddenLook` (`hidden.ts:87-95`)
  does, since its last line reads `h.space` for whatever is left: a hidden rule is 'gone'. **(spec's choice: the fixed
  `/rule`.)**
- **The action**: a Show or Hide entry may hold `win: true` as its target (`model.ts:1859`, beside `object`,
  `screen`, `space`, `item` and `next`). `showTarget` and `setShowTarget` (`listedit.ts:73, 83`) get it as `w`.
- **The one-target repair learns it** (W2), in three places of `model.ts`:
  - `SHOW_TARGETS` (`:3480`) gains `'win'`, so `showScreen` (`:3486-3491`) doesn't read a button aimed at How to win
    that still carries a `screen` as a map-screen button (`refsTo` and the map copies would count and re-aim it,
    `worldedit.ts:111-114, 232, 276`);
  - `oneShowTarget` (`:3494-3502`) accepts `true` for `win` as it does for `next` (it wants a non-empty string from
    every other target, so as it stands it would delete `win: true` on load);
  - with both, a file holding `win` and `space` keeps the first in `SHOW_TARGETS`' order and drops the other.
- **No migration**: no entry in the record means "as the tick says".
- **One visible difference**: every board round with How to win text and no tick starts offering 👁 Show to viewers.
- **An older app** drops the `win:` entry when it loads the show (`session.ts:2951`), so the line is as the tick
  says again, and reads a button aimed at How to win as "Nothing to reveal".

### W.4 Who sees what

| | Viewers | Host, two windows | Host, one window |
|---|---|---|---|
| The rule, shown | On the board's top labels row, beside whose turn it is | The line | The line |
| The rule, hidden | Nothing | The line, marked "(secret)" | "How to win (secret)"; the words only while 🫣 Peek is held |
| The step's words | (none) | "Show How to win to viewers" | The same: they never quote the rule |

Phones get nothing new. Round and zone host notes stay plain notes.

### W.5 Every feature of every part, and how it's kept

- **The host can always read it**: with two windows on the line; in one window through Peek (the 🖨 answer key has
  no board-game content, so the panel is the only place).
- **Hiding is allowed** on a ticked or shown line (the owner's answer (b)).
- **Tonight only**: a show is never written to the game. Undo takes one back.
- **Out of the 🙈 Hidden here row and out of Q's order**, as map screens are.
- **A round with no How to win text** offers nothing: no verbs, and a button aimed at it says "This round has no How
  to win".
- **The button** (W2): offered in a Show / Hide entry's target menu in a board space's list and a zone's (from Z2
  on, which mounts the same editor with the round), and in a
  token's, a slice's and a face's when the game has a board-game round. Outside a board-game round it says "How to
  win shows only in board-game rounds" and changes nothing. Its row and its step read "Show How to win" / "Hide How
  to win". **(spec's choice: the words.)**
- **The guard** (`hidden.guard.test.ts`): `winPublic` joins the stores only `hidden.ts` may read under `src/play`
  and in the stage's files, so the stage and the panel ask `hiddenNow`.
- **The panel's line comes from a pure function** (W1): what it prints is a host-panel secrecy rule, and today it is
  inline markup (`BoardHost.svelte:506-511`). `winLine(round, session, dual)` in `bgops.ts` returns the text to
  print, whether the rule's words wait behind 🫣 Peek, and which verb to offer; with a hidden rule in one window its
  text is "How to win (secret)" and never holds the rule's words.
- **The stage keeps its size**: the rule draws where it draws today.
- **Copy and paste**: a pasted Show / Hide aimed at How to win keeps its target in any list that may hold it.

### W.6 Keys

None new.

### W.7 Tests

Unit, to update: `hidden.test.ts` (the kind: its key, starts by the tick, shown and hidden by the record, its look
while hidden, the Undo slice of one round), `hidden.guard.test.ts` (the new store), `session.test.ts` (a `win:` key
survives the repair; a malformed one is dropped), `migrate.test.ts` (W2: `win: true` survives a load; with a `screen`
beside it the button is not a map-screen button; with `win` and `space` one is kept), `actions.test.ts` and
`listedit.test.ts` (the target; outside a board-game round; no text), `refs.test.ts`, `worldedit.test.ts` (a Show
aimed at How to win is not counted or re-aimed as a screen button), `historylabel.test.ts` (`winPublic`'s label
unchanged), `bgops.test.ts` (the verbs' step and its words; `winLine` for ticked, shown and hidden, each in one
window and in two: hidden in one window gives "How to win (secret)" and never the rule's text).

E2E. Nothing is outdated: no e2e file reads `winNotes`, "How to win" or "Show it on the board" today
(`hostlayout.mjs:415`'s "not on the board" is a comment about the countdown). To add, in `boardgame.mjs`: an unticked
rule is absent from the stage; 👁 Show to viewers puts it there; Undo takes it off; 🙈 Hide on a ticked one; a
space's "Show How to win" button; and in one window (its own context) the panel shows "How to win (secret)", the
rule's words are nowhere in the page until Peek is held, and they are in the line once shown.
`sentcards.test.ts` names "not on the board" for another thing; check it is untouched.

### W.8 Docs and changelog

`docs/SPEC.md` §4 (the session model's `reveals` line, `:273-276`, lists the kinds of keys: add `win:<round>/rule`)
and §6.2 ("The host panel's rules": How to win is a secret until shown), `docs/GAMES-MAKER-SPEC.md` §7.13
and §9.6 ("Spoiler safety", `:997`), `docs/hosting.md` ("Board game rounds", `:744`), `docs/keyboard-shortcuts.md`
only if it lists what Peek reads.

### W.9 Build steps

1. **W1** · **Board game: How to win can be shown to viewers and hidden again during the show** (the record's kind,
   the stage and the panel through `hidden.ts`, the two verbs, Peek in one window, the guard). *Added: 👁 Show to
   viewers and 🙈 Hide from viewers on a board game's How to win line, as one undo step. Fixed: In one window a How to
   win that isn't on the board no longer prints on stream: it waits behind 🫣 Peek until shown.*
2. **W2** · **Buttons: a Show or Hide button can aim at How to win** (the target, its row, the runner, and the
   one-target repair: `SHOW_TARGETS`, `oneShowTarget`, `showScreen`). *Added: A 👁 Show or 🙈 Hide button can aim at
   a board game's How to win, so a space can reveal the real rule when someone lands on it.*

## Area O. Who picked the open tile is one read

### O.1 Today

- **Three stores are filled from the ★ picker when a tile opens**: the tile's own note, `Session.tilePicker`
  (`model.ts:1554`; `openClue`, `session.ts:580`, sets it at `:589`); a Daily Double's player, `session.dd.playerId`;
  a partner clue's picker, `pickerId` on the partner state (`model.ts:1388`, set in `partner.ts:405`).
- **The host can correct two of them**: on a Daily Double ("Who picked it?" chips, "★ Bob picked it" in the menus),
  which changes only `dd.playerId`; on PARTNER UP! ("Ann picked it · Change"), which changes only the partner's
  `pickerId`. Nothing changes the tile's note.
- **Two readers**:
  - the close, `pickerAfterClose` (`picker.ts:75-86`): in a seat-order round, or "taking turns" after a miss, the
    pick passes to the seat after `session.tilePicker ?? session.currentPickerId` (`:85`). It reads neither the Daily
    Double's player nor the partner's picker. One case comes first: when `tilePicker` names a player who has left,
    the answer is the picker now (`:84`), because their leaving already passed the pick on. Its one caller is
    `closeClue` (`toolset.ts:1569`), which runs before `backToBoard` clears the Daily Double and the partner state;
  - a tile card's default, `tileRecipients` (`sentcards.ts:351-352`): `dd.playerId` when a Daily Double is open, else
    `tilePicker` (which may say "nobody"), else the ★.
- **So the app asks for a fact and doesn't use it**: nobody is picking, a Daily Double opens, the host names Cat, the
  answer is missed, and the pick goes to the first seat, not the seat after Cat.
- **Leaving** (`removePlayer`, `session.ts:470`): clears `dd.playerId` (`:482`) and drops a partner clue's `pickerId`
  (`:502`), and leaves `tilePicker` naming the player who left, on purpose.
- **The report and the code.** As the report says, but for its `session.ts:588-589` (the note is set at `:589`).

### O.2 The concept and its words

One read, "who picked the open tile", in `picker.ts`:

1. the Daily Double's player, when a Daily Double is open and names one;
2. else the partner clue's picker, when a partner clue is open and names one;
3. else the tile's note, when it has one ("nobody" counts as an answer);
4. else the ★, for a show saved before the note existed.

The close and the tile card's default both use it. The three stores stay. Nothing a host sees is added or renamed.

| Case, in a seat-order round (or taking turns after a miss) | Today: the pick passes to… | After |
|---|---|---|
| Ann picked a plain tile | the seat after Ann | The same |
| Ann picked a Daily Double, the host gave it to Cat | the seat after Ann | The seat after Cat (the owner's answer (b)); the host puts the ★ right with P if they meant otherwise |
| Nobody was picking, a Daily Double opened, the host named Cat | the first seat | The seat after Cat |
| The same two on a partner clue ("Ann picked it · Change") | by the tile's note | By the partner's picker |
| Ann picked it, then left; the ★ went to Bob; the host gave the Daily Double to Cat | Bob | Bob: the left-player case still comes first, so the pick is passed on exactly once |
| The named player left too | (the store was cleared) | Falls to the next line of the read |
| Under "keeps the pick" or "a right answer takes the pick" | The ★ as it is | The same: the ★ doesn't move when the host corrects who picked it (the owner's answer (c)) |

### O.3 Model and migration

None. `pickerAfterClose`'s and `tileRecipients`' session argument grows to carry the Daily Double and the partner
state. For a tile card nothing changes on a Daily Double or a plain tile; on a partner clue `tileRecipients` isn't
used (its cards go by role).

### O.4 Who sees what

Nothing new is shown to anyone. Only who the ★ goes to after such a tile changes.

### O.5 Every feature of every part, and how it's kept

- **"Nobody" stays possible**, never a silent Player 1: with no named player and a note of "nobody", the close does
  what it does today.
- **A Daily Double's new player still drops a wager their phone sent, and a partner clue's new picker still
  reshuffles the sides**: the stores and their setters are untouched.
- **Undo and Reopen** put the tile back with who picked it: all three stores are in the step, as today.
- **No plain-tile "★ Bob picked it"** (the owner's answer (a)).
- **Keys, copy and paste, phones**: nothing.

### O.6 Keys

None change.

### O.7 Tests

Unit: `picker.test.ts` (each row of the table; "nobody"; an older save with no note), `sentcards.test.ts` (the tile
card's default through the read, unchanged results), `toolset.test.ts` (`closeClue` in a seat-order round after a
corrected Daily Double; Undo and Reopen), `partner.test.ts` (a changed picker counts at the close).

E2E, to add, in `pickers.mjs`: a seat-order round, nobody picking, a Daily Double named for the third player, a
miss, and the ★ is on the fourth.

### O.8 Docs and changelog

`docs/SPEC.md` §6.3 where it says "the seat after whoever picked the tile": add that a Daily Double's or partner
clue's named player is who picked it.

### O.9 Build steps

1. **O1** · **Picker: the seat after "whoever picked it" counts from the player the host named on a Daily Double or
   partner clue**. *Fixed: In a seat-order round, or when taking turns after a miss, the pick now passes to the seat
   after the player the host named on a Daily Double or a partner clue, also when nobody was picking before.*

## Area B. A wheel slice, a die face and a token's Spend can hold board moves

### B.1 Today

- **A board space's list has four buttons no other list may hold**: ↔ Move ±N spaces (`steps`), 📍 Send to a space
  or zone (`goto`), ⏭ Skip next turn (`skip`), 🔁 Roll again (`again`) (`model.ts:1864-1870`).
- **The editor bars them by place**: `BOARD_ONLY` (`ActionListEditor.svelte:179`) and `kindHere` (`:201-202`: only
  with `board`).
- **The runner strips them from a slice or face**: `outcomeActions` (`actions.ts:148-149`), with the reason in its
  comment: "only a space's own buttons can run" them, and in one window one could name a secret space.
- **A token's Spend already runs with the board**: `useToken` passes `board` and `bs` (`hostops.ts:1567`), and
  `spendToken` words a Send to a secret space both ways (`tokens.ts:327`). Only the editor bars tokens.
- **A slice's button runs without the board**: `runOutcome` (`src/play/host/ToolsControls.svelte:171-183`) passes the
  world and `hide`, but no `board` and no `bs`, so the runner answers "This works only in board-game rounds"
  (`actions.ts:658-660`).
- **The report and the code.** As the report says.

### B.2 The concept and its words

A slice, a die face and a token's Spend can hold **↔ Move ±N, ⏭ Skip next turn and 🔁 Roll again** as plain buttons
the host presses, behaving exactly as a space's own do. 📍 Send to stays a space's (and a zone's): it waits for a
picker that lists each board round's spaces (§1.2). The movement wheel's naming rule ("3", "Back 2") is left alone.

| Piece | Today | After |
|---|---|---|
| ＋ Add button on a slice, a face or a token | No board moves | The three, in a game that has a board-game round (the owner's answer (c)) |
| A slice's "Back 3" | Nothing to press: the host types −3 | "↔ Move −3", one press |
| Pressing it while the wheel is up | (none) | A score card left is asked about, the slice's other buttons move to a row under the landing box, the wheel or dice is put away, then the piece walks (the owner's answer (b)) |
| The same button outside a board-game round | (none) | "This works only in board-game rounds", and a spent token is kept |

### B.3 Model and migration

None. The actions exist; a hand-edited file that already has them on a slice starts showing those three.

### B.4 Who sees what

Viewers see the piece move, as from a space's button. In one window a move's landing words go through the same
masking a space's Move ±N has (`hide`, and what is seen of the round's spaces), so a landing on a secret space still
says "? (secret)" in the toast, the Log and Undo. The three buttons themselves name no space.

### B.5 Every feature of every part, and how it's kept

- **Nothing moves by itself.** The host presses the button.
- **Who it is for**: whoever the spin was for, else whose turn it is (`spinFor`, `ToolsControls.svelte:168`, then the
  runner's "party" on a board, `actions.ts:104-108`); on a token, whoever spent it.
- **The tool's box gets the board for the three moves only**: `runOutcome` passes `board` and `bs` (and what is seen
  of the round's spaces, for the mask) when the round on now is a board game **and the button is a Move ±N, a Skip
  next turn or a Roll again**, as `BoardHost.svelte:125` does. Every other button of a slice or a face runs with the
  context it has today. The runner's "the party" changes meaning with `bs` (`actions.ts:101-108`: with it, the chosen
  players, else whoever's turn it is; without, the picked players, else everyone), so passing the board to all of
  them would change who an existing slice's stat, token or plain Score button with Who "the party" is for.
  `outcomeActions` stops filtering the three and keeps filtering `goto`.
- **Putting the tool away, and losing nothing** (the owner's answer (b)). ▶ Move puts the tool away with one line
  (`BoardHost.svelte:264`), and a slice's buttons and cards live on the tool, so a move button does three things in
  order:
  1. **A score card of this spin neither given nor skipped is asked about first**, with the going-on check's own item
     (`goon.ts:1531`, `scoreItem`: give it, or go on without it). It is never dropped unseen. The check's state and
     its entry are `Play.svelte`'s (`go`, the `GoCtx` at `:3503`; `goOn`, `:3650`), and the tool's box reaches them
     only as `onclose` (`HostPanel.svelte:2125` → `closeOverlay`, `Play.svelte:3007-3026`), which closes and gives
     nothing back. So B2 writes **a continuation in `Play.svelte`** and passes it beside `onclose` through
     `HostPanel.svelte:2125`: the box hands over what is to happen next (keep the row, close, move), and
     `Play.svelte` asks exactly as `closeOverlay` does (the check's item where the blue step is the tool's,
     `goOn('esc', mainNow)`; else its hint, with a second press going on without the card) and runs what was handed
     over once the card is given, skipped or passed.
  2. **The slice's other buttons are kept**: they move to a row under the landing box ("From Chance → Back 3:", then
     the buttons), for the player the spin was for, until Next turn ▶, the next spin or a round change. The row is
     kept on the host's computer only, as 🤫 offers are (`offered.svelte.ts`), and the place component draws it at
     `'land'` (mounted at `BoardHost.svelte:660`), so the panel needs no new mount. In one window its buttons read as
     they did in the tool's box. The store has only `dropOffer(key)` and `dropOffersBut(round)` today, so B2 adds
     the row's own drop and calls it from the three ends of its life: the turn change (Next turn ▶ is the blue
     button's step, in `Play.svelte`), a wheel or dice opening (the next spin), and inside `dropOffersBut` (the round
     change, which `Play.svelte` already calls).
  3. **The tool closes and the piece walks.**
  ⏭ Skip next turn and 🔁 Roll again leave the tool up. **(spec's choice: the row, and where it shows.)**
- **On a quiz tile's own wheel or dice** (no board round): the words above, the tool stays, nothing is lost.
- **A token's Spend**: no runner change. Refused outside a board-game round, the Spend "did nothing", so the token is
  kept (`tokens.ts:372`).
- **"Spin again" stays the slice's own respin**, not 🔁 Roll again.
- **Copy and paste**: pasting the three into a slice's, a face's or a token's list keeps them; 📍 Send to is still
  left out there, and all four are still dropped from an RPG object's list, with the "N can't work here" toast.
- **Rows already in a list always draw**, whatever the game has now; only ＋ Add's menu follows "has a board-game
  round".
- **Undo**: one step per press, as from a space.

### B.6 Keys

None change.

### B.7 Tests

Unit, to update: `actions.test.ts` (`outcomeActions` keeps the three and drops Send to; a slice's Move runs with the
board and for whoever the spin was for; **run from the tool's box in one window, a Move that lands on a secret space
not revealed yet says "? (secret)" in its toast and in its step's quiet text**, as `bgops.test.ts:300` pins for a
space's own Move; outside a board round the words; **a slice's stat button with Who "the party", spun in a
board-game round with nobody tagged, is still for the picked players, else everyone**), `listedit.test.ts` (the paste
rules), `tokens.test.ts` (a Spend with Move ±N moves the spender; outside a board round the token is kept),
`goon.test.ts` (a card left is asked about before the tool goes), `offered.svelte.test.ts` (the kept row: its
buttons, who they are for, gone at Next turn, the next spin and a round change).

E2E, to add: `boardgame.mjs` (a Chance wheel on a space with a "Back 3" slice: press it, the wheel is gone, the
piece is three back, the slice's other button is in the row under the landing box and still works, Undo; with a
score card left on the slice, pressing "Back 3" asks about it first; in one window, a "Back 3" that lands on a
secret space leaves "? (secret)" in the toast and the Log and the space's name nowhere in the page, and the kept
row's buttons read as they did in the tool's box; a "Get out of jail" token with Move +1), `lists.mjs` (＋ Add on a
slice and a token offers the three only once the game has a board-game round; Send to is not there).

### B.8 Docs and changelog

`docs/GAMES-MAKER-SPEC.md` §7.10 and §7.13, `docs/making-games.md` ("The board game", `:130`), `docs/hosting.md`
("Board game rounds", `:744`).

### B.9 Build steps

1. **B1** · **Tokens: a Spend can hold Move ±N, Skip next turn and Roll again** (the editor's menu, the paste
   rule). *Added: A token's Spend can move its player ±N spaces, skip a turn or roll again in a board game.*
2. **B2** · **Wheels and dice: a slice or a face can hold Move ±N, Skip next turn and Roll again** (the tool's box
   gets the board for the three, `outcomeActions`, putting the tool away: the continuation in `Play.svelte` passed
   through `HostPanel.svelte:2125`, the kept row and its three drops). *Added: A wheel slice or a die face can hold
   ↔ Move ±N, ⏭ Skip next turn and 🔁 Roll again for a board game: one press on "Back 3" puts the wheel away and
   moves the piece.*

## Area L. A 🎲 Roll dice button remembers saved dice by id

### L.1 Today

- **Three saved shapes for "these dice"**: a dice tile holds an id, or a standard dice like "2d6" (`tileDice`,
  `tools.ts`); a board game's Move by holds typed text plus a linked id, `{ kind: 'dice'; dice: string; diceId?: Id }`
  (`model.ts:3805`), linked on load by `linkMoverDice` (`:3710`: by id, else by exact name) and in the editor by
  `setMoverDice` (`BoardGameEditor.svelte:77`: trimmed, ignoring case); a 🎲 Roll dice button holds one string,
  `{ do: 'dice'; dice: string }` (`model.ts:1825`).
- **The button resolves it each time**: by id, else by exact name, else read as "2d6" (`actions.ts:483-490`). Its
  label is the string itself, "Roll <dice>" (`:283-284`). Its row is a text box with the saved dice's names as
  suggestions (`ActionListEditor.svelte:694-697`); a new one starts as "d20" (`make`, `:227-228`).
- **So a rename breaks it** (the name no longer matches, and "Fate dice" isn't dice), **the checklist never lists a
  button whose dice are gone** (`refs.ts` has a wheel case at `:28` and no dice case), **and a copy leaves the dice
  behind** (`usedBy` finds things by id, and the button holds a name).
- **The report and the code.** As the report says.

### L.2 The concept and its words

A Roll dice button remembers saved dice by id, as Move by already does. No shared picker.

| Piece | Today | After |
|---|---|---|
| The row | A text box with suggestions | The same box: typing any dice (3d6, 2d10, d3) still works with no extra click |
| Typing a saved dice's name | Holds the name | Links it (trimmed, ignoring case, as Move by's box does) **(spec's choice for the box; on load the match is exact, the owner's answer (b))** |
| The button's label | "Roll <the string>" | "Roll <the dice's name now>" |
| After a rename | "“Fate dice” isn’t dice…" | Still rolls them, and the row shows the new name |
| After the dice are deleted | The same refusal | "Those dice no longer exist", in play and in the checklist |
| Copied to another game | The dice stay behind | They come along by id, as a wheel does |

### L.3 Model and migration

- **The action** becomes `{ do: 'dice'; dice: string; diceId?: Id }`, Move by's shape. `dice` keeps the text: the
  saved dice's name, or what was typed.
- **Linked on load**, beside `linkMoverDice` (`model.ts:3710`, called at `:3376`): for every Roll dice button with no
  `diceId`, in **every** button list of the game (objects', tokens' Spend, slices', faces' and totals', board spaces', and
  zones' once Area Z is in), find the saved dice whose id is `dice`,
  else whose name is exactly `dice`, and set `{ dice: its name, diceId: its id }`. Where `diceId` resolves, `dice` is
  refreshed to the name as it is now, so an older app's by-name match keeps working after the next save. A second
  run changes nothing. Dice typed in ("2d6") stay as they are.
- **One walk of every button list in `model.ts`**, shared with `repairSoundCues` (`:3510`), which walks the same
  lists today. **(spec's choice.)**
- **The runner**: with a `diceId`, those dice, or "Those dice no longer exist"; without, as today.
- **The checklist**: `actionProblem` (`refs.ts:12`) gains a dice case with the same words, as the wheel's at `:28`.
- **An older app** reads `dice` as it always did and ignores `diceId`: a button keeps working until the dice are
  renamed there.

### L.4 Who sees what

Nothing new. The button's label on a card says the dice's name, as it did.

### L.5 Every feature of every part, and how it's kept

- **Typing any dice**, in a Roll dice button and in Move by, with no extra click. Each place's own subset. The
  tile's and Move by's saved forms, which older builds read.
- **Deleting saved dice** stays instant, with Undo; the button gets its checklist line.
- **Copy and paste, round copy and import**: `usedBy` finds the id, so the dice come with the button.
- **The play-time 🎲 Dice and 🎡 Wheel launchers and 🎭 Deal…'s own wheel list** stay untouched.
- **Undo, keys, phones, one window**: nothing changes.

### L.6 Keys

None change.

### L.7 Tests

Unit: `migrate.test.ts` (linked by id and by exact name, in each kind of list; not by a name that differs in case;
typed dice untouched; a second run; the name refreshed), `actions.test.ts` (rolls after a rename; gone dice say
so; the label), `refs.test.ts` (the dice case), `roundcopy.test.ts` and `clipboard.svelte.test.ts` (a copied button
brings its dice), `historylabel.test.ts` (the row's label, `historylabel.ts:424`), `bgops.test.ts` and
`goon.test.ts` where they build a `do: 'dice'` button.

E2E, to add, in `lists.mjs`: make "Fate dice", a Roll dice button on a space, rename the dice, and the row, the
card's button and the roll follow; delete the dice and the checklist names the button. `boardgame.mjs` (its
`do: 'dice'` fixtures still roll).

### L.8 Docs and changelog

`docs/SPEC.md` §5.6 (saved dice), `docs/GAMES-MAKER-SPEC.md` §7.10.

### L.9 Build steps

1. **L1** · **Buttons: a Roll dice button keeps its saved dice when they are renamed** (the action's `diceId`, the
   link on load, the row, the runner, the checklist). *Fixed: A 🎲 Roll dice button keeps working when its saved dice
   are renamed, the checklist names one whose dice were deleted, and copying it to another game brings the dice.*

---

## Part 4. Where areas meet

### 4.1 Files two or more areas touch

Read from the code at 7aabf6c2, and cross-checked by listing every file each area names against the lanes. "Lane" is
Part 5's: **lane 1** is L, B, D, W, Z, S and X in that order, **lane 2** is O, G and Q, **lane 3** is T. A file one
area changes and another only cites is not listed (`HostInfo.svelte`, `ClueEditor.svelte`, `Inspector.svelte`,
`ScreenEditor.svelte`). The first table is the files that cross lanes: each is a rebase and none is a wait. The second
is the files several areas of one lane touch, where the lane's order settles it.

**Across lanes** (pull and rebase before every commit; the regions are apart):

| File | Who touches it, and where | Lanes | What to expect |
|---|---|---|---|
| `src/play/Play.svelte` | B2 (the continuation beside `closeOverlay` `:3007-3026`; the kept row's drop at the turn change and at a spin); S1 (`GoCtx` `:3503` gets the waiting cards); Z3 (the zone click's handler beside `:7594`). Q (the typed tests `:2103-2141` feed `typing`; the mirrors `:955-1016`; the slide on stage `:5081`) | 1, 2 | The file both lanes edit most. Lane 1's three edits are near `:3007`, `:3503` and `:7594`; Q's are before `:2141` and at `:5081` |
| `src/play/HostPanel.svelte` | B2 (the prop through the tool's box, `:2125`). Q2, Q3 (the answers box's mounts `:2130, 2213, 2406`) | 1, 2 | Neighbouring lines in one snippet: a likely textual conflict, trivial to resolve (keep both) |
| `src/play/AudienceView.svelte` | Z3 (the zone click's pass-through beside `onspacecard`, `:108, 153, 1205`). Q (`:459-544`, `:1279-1407`). T3 (`finalCategorySlide` `:199-210`) | 1, 2, 3 | Different regions; Z3 adds one prop |
| `src/lib/actions.ts` | L, B, D, W2, S (the runner's cases, `describeAction`, `screenTargetWords`). Q4 (the question case `:504` forgets the covers) | 1, 2 | Q4 touches one case lane 1 leaves alone |
| `src/lib/hidden.ts`, `hidden.guard.test.ts` | W1 (the `win` kind; `winPublic` in the guard's stores). Q4 (the forget helper; `onair.ts` in the guard's `FILES`) | 1, 2 | Small, different lines |
| `src/play/host/goon.ts`, `goon.test.ts` | B (the card left before the tool goes, `:644`), S (`instant` `:1869`, Next turn's item for a waiting card near `:2021`). G1 (`answersBoxWords` beside `phoneAnswers`), Q2 (`answersItems` `:868`) | 1, 2 | Different functions |
| `src/lib/session.ts` | Z1 (the token remap over a round's lists, `:2666`). Q3 (the wall's take-downs and its repair `:2456`) | 1, 2 | Different functions |
| `src/lib/ops.ts`, `ops.test.ts` | Z1 (`reidRound` `:711-728`). T (`STYLE_KEYS` `:596-613`, `textStyleTargets` `:624`) | 1, 3 | Different functions |
| `src/editor/slide/SlideEditor.svelte` | X2 (the pastes at `:876` and `:1166`). T1 (`addText` `:420-428`), T2 (`applyStyle` `:846-855`) | 1, 3 | Lane 3 is three steps and X2 is lane 1's last, so T is on `main` long before X2 starts |
| `src/lib/model.ts` | L, D, W, Z (below). T (`repairTheme` `:3645`) | 1, 3 | T's function is its own |
| `src/lib/historylabel.ts`, `usage.ts`, `find.ts` | D (a door's destination), L (`historylabel.ts:424`), Z (`usage.ts:116, 198`, `find.ts:205`, `historylabel.ts:329-331`). Q4 (`usage.ts:148`). T (`historylabel.ts:909-910, 1088`, `usage.ts:259`) | 1, 2, 3 | Each in its own section of the file |
| `CHANGELOG.md` | Every step with a line | all | Every lane adds under `## Unreleased`: rebase, keep both lines |
| `docs/SPEC.md`, `docs/hosting.md`, `docs/making-games.md`, `docs/GAMES-MAKER-SPEC.md`, `docs/keyboard-shortcuts.md` | Lane 1's areas; O, G, Q; T | all | Different sections, but SPEC.md §4 (W1's `reveals` line beside Q3's `answerWall` line) and §6.2 "The host panel's rules" (D2, W1, Q2, G2 each add a rule) |
| Unit tests: `migrate.test.ts` (L, D, W2, Z; T), `actions.test.ts` (L, B, D, S, W2; Q4), `goon.test.ts` (B, L, S, Z; G, Q), `historylabel.test.ts` and `usage.test.ts` (lane 1; Q; T), `hidden.test.ts` and `session.test.ts` (W1; Q), `clipboard.svelte.test.ts` (L, X), `checklist.test.ts` (D; T) | | all | Each adds its own `describe` |
| E2E: `boardedit.mjs` (X; Q), `cardaction.mjs` (Q4; S's must-pass lines), `slideeditor.mjs` (X; T), `stream.mjs` (S's must-pass lines; T3) | | all | Each adds its own `section(...)`. None is run while building (Part 5) |

**Inside lane 1** (one worker, so the order is the whole answer):

| File | Who touches it, in the lane's order | What to expect |
|---|---|---|
| `src/lib/model.ts` | L (the `dice` action `:1825`, the link beside `:3710`, the shared walk at `:3510`); D (the `move` action `:1822`, `ObjectRole` `:1992-1999`, `objectButtons` `:2940`); W1 (`RevealKey` `:87`); W2 (the Show/Hide action `:1859`, `SHOW_TARGETS` `:3480`, `oneShowTarget` `:3494`); Z (`BoardZone` `:3785`, its repair `:3309`, the walk at `:3510`) | L1 makes the walk at `:3510` one shared walk; Z1 adds zones to it, and the dice link and the sound cues follow |
| `src/editor/rpg/ActionListEditor.svelte` | L (the dice row `:694`), B (`kindHere` `:201`), D (the move row `:846`, a pasted Arrive at `:420-458`), W2 (the Show/Hide target), Z2 (only mounts it), S (the score rows `:586-667`, `make` `:212`, `add`'s focus `:340`), X2 (`paste` `:420-458`, the add at `:455`) | X2 comes last and must keep the paste rules the others changed: B's three moves, S's kinds, D's Arrive at, W2's target |
| `src/lib/refs.ts`, `listedit.ts` | L (a dice case in `actionProblem`), D (`objectPointsNowhere` `:102`; a pasted Arrive at), W2 (`showTarget` `:73`, `setShowTarget` `:83`), Z (`allActions` `:123`; the Send to relink `:265`), S (the score case `refs.ts:14`; `pasteFor` `:141`) | Different functions |
| `src/play/rpg/hostops.ts` | D (`objectActs` `:731-745`, `goThrough` `:837`, `runAllOf` `:822`, the mask in `words` `:718`), S1 (`offerScore` in the card's context, ▶ Run all with a card, a Spend's card `:1567`) | D first: S1 finds the door's buttons already made from entries |
| `src/lib/worldedit.ts`, `src/editor/rpg/WorldEditor.svelte` | D (the repairs, `refsTo`, `waysOut`; `:693`, `:1126, 1386, 1563-1567`); X2 (the screen paste `:475`) | X2 comes last |
| `src/play/host/ToolsControls.svelte`, `ActionCard.svelte`, `CardOffers.svelte`, `offered.svelte.ts` | B2 (`runOutcome` `:171-183`, the kept row and its drops); D2 (the mask in `runOutcome`'s quiet text); S1 (`ActionCard`'s two sources, score cards in the place component, the card's step) | B first: S1 must leave the going-on check reading the wheel's cards as it does (`goon.ts:644`) |
| `src/play/boardgame/BoardHost.svelte` | W1 (the 🏆 line `:506-511`); Z3, Z4 (📍 Spaces… `:474-485`, the notes row `:514-516`, the turn box `:633`); S1 (`offerScore` in its context `:125`). B2's kept row is drawn by the place component already mounted at `:660`, so B2 doesn't edit this file | W1 before Z3 (both change the notes row) |
| `src/play/boardgame/SpaceCard.svelte`, `bgops.ts` | D2 (a landing's quiet words for a Go to a screen); W1 (`winLine`); Z3 ("a place"), Z4 (the turn row's own place); S1 (`offerScore` in the card's context `:73`, ▶ Run all with a card) | **The likeliest real conflict, so S comes after Z**: S1 finds the card taking a place, and passes both offers with the place's key (`space:<id>`, `zone:<id>`, `'zone-turn'`, `'land'`) |
| `src/editor/boardgame/BoardGameEditor.svelte` | Z2 (the views `:870-872`, the zones view `:1231-1275`, the side panel `:1209`); X2 (the spaces paste `:437`) | X2 comes last |
| `src/lib/roundcopy.ts`, `clipboard.svelte.ts` | D2 (`OLD_ROLE_KEYS` `:157`); X1 (the new entry point, `takeCopiedSlide` moved in, the copy side's phone copies) | One constant against new code |
| `src/play/whatmoved.svelte.ts` | D2, Z2 (one line each in `WHAT_MOVED`) | Both add at the end of one list |
| Unit tests | `refs.test.ts`, `listedit.test.ts`, `bgops.test.ts`, `tokens.test.ts`, `hostops.test.ts`, `worldedit.test.ts`, `roundcopy.test.ts`, `offered.svelte.test.ts`, `find.test.ts` | Each area adds its own `describe` |
| E2E | `boardgame.mjs` (L, B, W, Z, S), `lists.mjs` (L, B, Z, S, X), `rpg.mjs` (D, S), `editorfixes.mjs` (D, Z, X), `hostlayout.mjs` (Z, S), `board.mjs` (X) | `boardgame.mjs` and `lists.mjs` are where lane 1 adds most |

**Inside lane 2**: `src/play/host/AnswersHost.svelte` (G1's two inputs and its pure rule; Q3's wall row and `onwall`)
and `goon.ts` (G1, Q2): G before Q. `picker.ts`, `sentcards.ts` and `toolset.ts`'s `closeClue` are O's alone.

Where two areas meet in behaviour, not only in a file:

- **S and B, on one slice.** A slice may hold a score card and a move button. B2's move runs the going-on check for a
  card left before the tool goes (§B.5); S1 then changes how `ActionCard` gets its draft, and must leave that check
  reading the wheel's cards as it does (`goon.ts:644`). B first.
- **S and Z, on a zone.** A zone's card (`zone:<id>`) and its turn row (`'zone-turn'`) are two more places a card
  waits. Z3 and Z4 pass the 🤫 offers' place; S1, which comes after them, adds `offerScore` at each. A zone has no
  ▶ Start and no ▶ Run all.
- **Z and L.** L's link on load must reach a zone's list. L1 comes first: Z1 adds zones to the shared walk, and the
  link and the cues follow.
- **B and S, in the place component.** B2 gives `CardOffers.svelte` the kept row of a slice's buttons; S1 gives it
  score cards. B first; at `'land'` the order is the landing's 🤫 offers, score cards, then the kept row.
- **Z and B, Z and W2.** A zone's list is a board round's list, so it offers the board moves and the How to win
  target with no extra work: B and W2 come before Z2, which only mounts the editor with the round.
- **Z and W, in the panel's notes row.** W1 rewrites the 🏆 entry; Z3 makes a zone's entry a button. W1 first.
- **D and S, on an object's card.** A Doorway's ways through are never Score buttons; S1's card waits under the
  object's card, below the door's buttons. D first.
- **D and B, D and Z, in one window's words.** D2's mask of a plain Go to a screen is made where each place words a
  button for one window (§D.4). B2 is before it (D2 adds the call to the tool's box) and Z3 after it (a zone's card is
  the space's card, which asks already).
- **Q and G, in the answers box.** G1 adds `wordsUp`, `neverLocks` and the pure rule; Q3 makes the wall row read the
  box's `showing` and passes `onwall` at the pop-up's mount. G first. Q's read never gives a partner clue a `round`
  (§Q.2), so G's box is the only thing a typed guess adds to the host panel, and the stage gets nothing.
- **Q4 and W1, in the record.** Q4's helper forgets `item:` entries; W1 adds the `win:` kind. Neither changes the
  other's kind.
- **X and L.** With `diceId`, `usedBy` finds a button's dice, so a paste brings them by id. Dice and wheels are not
  matched by name (§X.5).
- **X and everyone's paste.** X2 swaps the add under seven pastes. It is the last step of the whole build, and the
  pastes' own repairs (B, S, D, W2) run on what it returns.
- **T and Q, on the stage.** T3 changes how the Final's category is drawn; Q changes the Final's nothing.

### 4.2 Migrations, in one list (all by shape, idempotent, no `GAME_VERSION` bump)

- **D**: `ObjectRole.to` and `.arrive` become the object's first 🚪 Go to a screen entry, in `objectButtons`: the
  game, a show's added objects, its steps' snapshots. `OLD_ROLE_KEYS` gains both, for the editor's history.
- **L**: a 🎲 Roll dice button that names saved dice (by id or exact name) gets `diceId`, in every button list.
- **Nothing else migrates.** Q: an old wall keyed by a clue id still reads. W: no entry means "as the tick says". Z, T,
  S, B, G, X, O: new optional fields or none.

### 4.3 What an older app loses on a file (or show) saved by the new one

The changelog says such a loss only where something that worked in the older app stops working or gets stuck there:
D2 (the owner's answer (e)) and Q4 (a picture that can't be uncovered). For S, B, Z, W and T the older app only lacks
the new thing, refuses it with words or doesn't show it, and this list is the record.

- **D**: each door reads "leads nowhere yet" on its card and in the checklist; the plain "Go to <screen>" button under
  it works, with no arrival point and no lock ask. `arrive` on any button is ignored.
- **L**: nothing, until the dice are renamed there (it matches by `dice`, which the new app keeps current).
- **S**: a Score button with a kind outside a slice refuses with words, and its checklist names it; a card-only add
  runs as a plain button.
- **B**: a slice's or face's Move, Skip and Roll again are not shown (its `outcomeActions` strips them); a token's
  run, as they do today when a file has them.
- **Z**: a zone's buttons are kept in the file and not shown, run or checked.
- **W**: a `win:` entry is dropped when the show loads, so How to win is as the tick says; a button aimed at it says
  "Nothing to reveal".
- **Q**: a pop-up's wall doesn't show; a covered picture on a pop-up's slide stays covered.
- **T**: the look isn't used; font and colour work. A game saved there **keeps** the look (the game's theme keeps keys
  it doesn't know, `model.ts:2455`), unless a preset is applied there (`withPreset` drops it); a theme file or code
  written there drops it (`sanitizeTheme`). So the new app can meet a look whose texts were changed without it (§T.3).
- **G, X, O**: nothing.

### 4.4 One window, in one list

- **D**: a second way through names its screen only once the party has stood on it, and reads "way 2" until then, so
  two unvisited ways can be told apart; a plain Go to a screen button reads "Go to ? (not visited)" until then, in
  every list (a fix: it names the screen today), which also covers a former door's destination; the door's own name
  stays masked while it is hidden.
- **Q**: the panel shows only who is in until the answer is up; a pop-up's or the tiebreaker's Choices line waits
  behind the answer; a secret space's pop-up is "? (secret)" on every new line (the pill's spoken name, "answers
  still coming", the Choices line), each with a test (§Q.7).
- **S**: a waiting card shows names and points; its heading, its Log step, Undo and its score events keep the quiet
  words of what ran it: a secret space "? (secret)", a 🔒 token's Spend "spends or uses a token", a hidden object
  "A hidden object".
- **G**: who is typing and who has no phone are on stream; a guess's words wait for the answer and hide again with
  it.
- **X**: a paste during a show says a count and names nothing.
- **Z**: a zone's card and its turn row follow the panel's rules; a button naming a secret space says "?".
- **W**: an unshown rule is "How to win (secret)", read through 🫣 Peek; its step never quotes it. This is a fix:
  today the rule prints on stream.
- **B**: a move's landing words keep the mask a space's Move has, run from the tool's box too (tested, §B.7), and
  the kept row's buttons read as they did in the tool's box.
- **T, O, L**: nothing shown changes.
- **The stage keeps its size** everywhere: Q's strip sits in the pop-up's layer with the slide drawn smaller; G's
  rows scroll inside the partner box; S's cards and Z's turn row sit in the panel, which scrolls.

### 4.5 Phones

No area changes a phone screen, a message or the buzzer server. Q and G read what phones already send. Older rooms
keep the same "room takes answers / choices" gates.

---

## Part 5. Build order

Twenty-six steps. Every step is one commit on `main` that leaves `main` releasable: it builds, passes `npm run check`,
`npm test`, `npm run check:e2e`, `npm run format:check`, `(cd buzzer && npm run check)` and the shard check, and
carries its changelog line under `## Unreleased` (five steps have none: S1, G1, X1, Z1 and T1, each a base nothing
reaches yet); a `Changelog: the hashes for …` commit adds the hashes after it. The e2e files a step names are updated
with it but **not run while building** (the owner's rule from round 2: no e2e file, shard or smoke run per step).
`npm run check:e2e` type-checks only the files that start with `// @ts-check` (`tests/e2e/tsconfig.json`: the rest
are only parsed). Of the files this spec has a step edit, these are **only parsed**: `board.mjs`, `boardedit.mjs`,
`boardgame.mjs`, `editorfixes.mjs`, `hostlayout.mjs`, `lists.mjs`, `rpg.mjs`, `slideeditor.mjs`, `stream.mjs` and
`themes.mjs`, which hold most of the new checks; a wrong helper name or locator in those edits is first caught by the
gate. So a step that edits one of them reads the helper it calls in `helpers.mjs` and the markup it locates, and
doesn't lean on the type check. The full suite (`npm run gate`) runs **once, at the end**, when the owner says;
pushing and `node scripts/version.mjs stamp` are the owner's too, after it. Every push is a release, so nothing is
pushed between steps. The owner works only in `main`: a "lane" is a queue of commits one worker can take while another
takes a second queue; all pull and rebase before every commit, and none leaves edits to a file two lanes touch (§4.1's
first table) uncommitted across steps.

**Three lanes.** Every area is in exactly one lane, and areas that change the same files are in the same lane, in
build order, but for the files in §4.1's first table, which two lanes edit in regions that are apart.

| Lane | Its areas, in order | Its files | Steps, in order |
|---|---|---|---|
| **1. Buttons and the board game** | L, B, D, W, Z, S, X | `ActionListEditor.svelte`, `actions.ts`, `refs.ts`, `listedit.ts`, the Action type and the button walk in `model.ts`, `hostops.ts`, `worldedit.ts`, `WorldEditor.svelte`, `ToolsControls.svelte`, the offers, `BoardHost.svelte`, `BoardGameStage.svelte`, `BoardGameEditor.svelte`, `SpaceCard.svelte`, `bgops.ts`, `hidden.ts`, `roundcopy.ts`, `clipboard.svelte.ts` | **L1** → **B1** → **B2** → **D1** → **D2** → **D3** → **W1** → **W2** → **Z1** → **Z2** → **Z3** → **Z4** → **S1** → **S2** → **X1** → **X2** |
| **2. Questions** | O, G, Q | `picker.ts`, `AnswersHost.svelte`, `PartnerControls.svelte`, `onair.ts`, `AudienceView.svelte`, `Play.svelte`'s mirrors and typed tests, `HostPanel.svelte`'s answers boxes, `answerwall.ts`, `stagewords.ts` | **O1** → **G1** → **G2** → **Q1** → **Q2** → **Q3** → **Q4** |
| **3. Theme** | T | the theme files, `cluetext.ts`, `ops.ts`'s style functions, `ThemeEditor.svelte`, `Inspector.svelte` | **T1** → **T2** → **T3** |

Why one long lane and not two: the buttons areas (L, B, D, S, W2) and the board-game areas (W1, Z) can't be pulled
apart without waits. A first draft had them in two lanes and needed three waits between them (Z1 after L1, S1 after
Z3, W2 after W1), put W's two steps in different lanes, and left X2 waiting for both. In one lane each of those is
only the order.

Why this order inside each lane:

- **Lane 1**:
  - **L first**: small, and it makes the shared walk of every button list that Z1 extends.
  - **B before D**: both change `runOutcome` in the tool's box (B2 gives it the board, D2 its one-window mask).
  - **D before S**: both change an object's card in `hostops.ts`.
  - **W before Z**: both change the panel's notes row, and W1 is small; W2 follows W1 at once, so a zone's list
    offers the How to win target from the day Z2 mounts the editor.
  - **Z before S**: both change `SpaceCard.svelte` and `bgops.ts`, and S1 passes its offer at every place a card can
    wait, the zone's two included. B also comes before S (S rewires the card that B2's check reads).
  - **X last, and X2 the last step of the whole build**: it swaps one call under seven pastes, in files D, W2, Z2, S
    and T change (`ActionListEditor.svelte`, `WorldEditor.svelte`, `BoardGameEditor.svelte`, `SlideEditor.svelte`).
- **Lane 2**: O1 is alone in its files and goes first as a fix. G before Q (G1 changes the answers box Q3 mounts and
  gates). Q1 is the read every later Q step uses.
- **Lane 3**: T is self-contained.

**No lane waits for another.** One order across lanes is wanted and holds by itself: **X2 after T2** (both edit
`SlideEditor.svelte`), since lane 3 is three steps and X2 is lane 1's sixteenth. If lane 3 were late, X2 would rebase
over it: the functions are apart.

Files that still cross lanes are in §4.1's first table: a rebase each, never a wait. The ones to expect:

- **`Play.svelte` and `HostPanel.svelte`**: B2 (the continuation beside `closeOverlay`, the prop through the tool's
  box), S1 (`GoCtx`) and Z3 (the zone click) in lane 1, against Q's mirrors, typed tests and answers-box mounts in
  lane 2. `HostPanel.svelte:2125` and `:2130` are neighbours.
- **`AudienceView.svelte`**: Z3's one prop (lane 1), Q's regions (lane 2), T3's `finalCategorySlide` (lane 3).
- **`actions.ts` and `hidden.ts`**: Q4's question case and forget helper (lane 2) against lane 1's cases and W1's
  kind.
- **`goon.ts`**: B and S (lane 1) against G1's pure rule and Q2's `answersItems` (lane 2).
- **`session.ts`, `ops.ts`, `SlideEditor.svelte`, `model.ts`'s `repairTheme`**: one function each side.
- **Every lane** adds to `CHANGELOG.md`, the docs and the shared test files.

**What is pushed together.** Nothing is pushed between steps, so a release is a run of whole areas. Inside an area,
a step is never the last one pushed when the next step is what makes it reachable or whole:

- D1 without D2 (between them a door has Arrive at in two places), and D2 without D3;
- S1, G1, X1, Z1 and T1 without the step after (each a base);
- Z2 without Z3 (zones' buttons can be made in Z2 and nothing runs them until Z3), and Z3 without Z4.

Lane 1 is released in its order (L; B; D; W; Z; S; X last); lanes 2 and 3 in theirs (O; G; Q) and (T), in any order
against lane 1.

---

## Part 6. The spec's own choices (built as written unless the owner says otherwise)

1. **B: 📍 Send to on a slice, a face or a token is not in this build**; its picker is a build of its own (§1.2).
2. **D: with two or more ways through, every one says where it goes** ("🚪 Go through to <screen>"), not only the
   second; in one window one whose screen the party hasn't stood on reads "way N" by its place in the list (§D.2,
   §D.4).
3. **D: a way through with a Who other than the party** is one button with no "Only" twin (§D.2).
4. **D: the migration always makes an entry**, also when the door already has a plain Go to a screen to the same
   screen, and writes `who: 'party'` on it (§D.3).
5. **Q: the read is a new module, `src/lib/onair.ts`**, in the shape §Q.2 gives: a third input for the phone answer
   round the caller knows, `typed` for the strip, `round` for the pill and the dots, and no `round` for a partner
   clue's guess.
6. **Q: the pill's words for a named few** ("✍ Ann and Bob answer", then "✍ 4 players answer") (§Q.2).
7. **Q: the wall's field keeps its name `clue`** and may hold a Question's tag (§Q.3).
8. **Q: a pop-up's covered pictures start covered at every firing**: the asking step forgets their record entries
   (§Q.3).
9. **S: the row's hint words**, and the checklist's new words "Only a die face can do that" (§S.2).
10. **S: pressing a button whose card already waits replaces that card** (§S.3); not a ▶ Spend's, which is its step's:
    a second Spend adds a card.
11. **S: one place component draws 🤫 offers and score cards** (§S.5).
12. **S: a card is not a deciding action.** ▶ Run all, on a space's card, the landing box, Next turn's check and an
    RPG object's card, runs every button and puts a card up to wait, never confirming it; ▶ Start still runs a roll,
    a spin or a question alone. The report says these "stop for a card the way they stop for a roll"; taken to the
    letter that would skip the list's other buttons (§S.5). And **a waiting card belongs to the step that put it
    up**: Undo of a Spend or a landing takes its card off (§S.5).
13. **X: the engine lives in `roundcopy.ts` as `addCopied`**; a kept id whose content differs gets a toast; a paste
    during a show says a count (§X.2, §X.3).
14. **T: the look is one object, `Theme.clueLook`, with `null` for "none"**, and the Theme page's line reads as §T.2
    says.
15. **Z: a zone's notes stay where they show today and are on its card too**; the one-window notes entry becomes a
    button that opens the card (§Z.5).
16. **Z: a zone's buttons can't be edited during the show** (§Z.5); the zone list's keys work from its rows (§Z.6);
    the turn row's own place, `'zone-turn'`; and the guard test that keeps every reader on the one helper (§Z.5).
17. **W: the record's key is `win:<round id>/rule`**, so the Undo slices need no new case (§W.3); and the button's
    words (§W.5).
18. **B: how a slice's move button loses nothing**: a card left is asked about, the slice's other buttons are kept in
    a row under the landing box until Next turn, then the tool goes; ⏭ Skip next turn and 🔁 Roll again leave the tool
    up; and the tool's box gets the board for the three moves only, so no other slice button changes who it is for
    (§B.5).
19. **L: the editor's box links a typed name trimmed and ignoring case**, while the load links by exact name (§L.2);
    and one walk of every button list in `model.ts` serves the dice link and the sound cues (§L.3).
20. **Five steps have no changelog line** (S1, G1, X1, Z1, T1): each is a base that nothing a user can reach uses
    until the next step. Z2's line has only its "Changed" half, and an older version's loss is said in the changelog
    for D2 and Q4 only (§4.3).
21. **The lane plan: three lanes, each area in one, no lane waiting for another** (Part 5).
22. **D: in one window a plain 🚪 Go to a screen button names its screen only once the party has stood on it**, in
    every list. It names the screen today; the spec masks it rather than let a former door's destination onto the
    stream (§D.4).
23. **Pure functions for three rules that were inline markup**, so each has a unit test: `answersBoxWords` (§G.3),
    `winLine` (§W.5) and `waysOut` (§D.5).

Where the report and the code disagreed, and what the spec did (each is in its area's §1):

- **D**: the fields are `role.to` and `role.arrive`; "the party here" is the Who menu's label for `party`, so a
  migrated door gets `who: 'party'` and needs no new value; nothing migrates on a paste (the third place is the
  editor's history guard); a plain Go to a screen names its screen in one window today.
- **S**: the checklist can't tell a slice from a face, so dice total × N on a wheel slice stays unflagged, as today;
  and "stop for a card the way they stop for a roll" can't be built to the letter on a space, where stopping means
  running one button and no other (Part 6 item 12).
- **X**: a paste may not go through `settleIds` (it would rename a thing whose id this game has), the engine must
  live in `roundcopy.ts`, which already imports the clipboard, and the clipboard holds no 🗜 phone copy, so the copy
  side changes too.
- **Q**: whether somebody types can't be read from the game and the session, a tile's strip and its pill go by two
  different tests, and only the tests' naming of the Standard tile keeps a partner guess off the stage (§Q.1).
- **T**: an older app keeps a theme key it doesn't know in the game it saves (§T.1).
- **W**: a secret space's notes wait for 👁 Show to viewers, not behind 🫣 Peek; the owner's answer names Peek, so How
  to win uses the Peek a question's notes use.
- **Z**: the report asks both that a zone's notes move into its card and that they stay visible while someone is in
  it; the spec keeps both.
- **B**: the report's "as ▶ Move does" is one line that closes the tool (`BoardHost.svelte:264`), which would lose the
  slice's other buttons; the spec keeps them in a row of their own (§B.5).
- **O, L, G**: as the report says, with line numbers corrected.
