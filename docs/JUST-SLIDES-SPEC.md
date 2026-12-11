# Just slides, a picture that gives, hidden values: the build spec

**Status:** ready to build once round 4 is joined into `main`. Written 2026-12-10 from the review
(`one-slide-tiles.md`, its design "a picture that gives"), the owner's answers of the same day, and three part specs
(the Type, the gives, hidden values), joined here and made to agree with each other and with round 4. Where a part and
this text differ, this text wins: 6.3 lists what the join changed. Nothing here is built. Nothing was run: every claim
is read from code. **Reviewed once since** (22 findings, each checked against the code, lane A then at `4e6bb31e`):
6.6 lists what that changed, so a builder who read the first text can see what moved. **Changed by the owner after it
shipped** (2026-12-11): ✍ Everyone answers is greyed on a Just slides tile and has no effect there. The rows below say
so; the decision is at the end of this file.

**Where a line number is from.**

| Mark | What it is |
| --- | --- |
| (none) | `main`, `D:/Git/Jeopardy-Builder-Brainrot`, at `bfac9d90` (`main` has since moved to `dec4629a`: one changelog commit, no file under `src/` or `docs/` changed) |
| (A) | `lane/a`, `D:/Git/brainrot-lane-a`, at `3d506c1f` (and W step 3's uncommitted work there) |
| (B) | `lane/b`, `D:/Git/brainrot-lane-b`, at `b5919112` |
| R4 | `docs/MERGES-4-SPEC.md` in the lanes, commit `09e421ea`: cited for what round 4 specifies and has not built |

- **Numbers added by the review's fixes (6.6).** Lane A had moved to `4e6bb31e` by then (W step 3 committed). These
  were read there, marked (A) or not: `HostPanel.svelte:938-977`, `:1732`, `:2392-2394`, `:2482`;
  `Play.svelte:1779`, `:6795-6797`, `:6880`; `goon.ts:656-661`; `AudienceView.svelte:1074`; `live.ts:373`;
  `session.ts:907`; `buzz.ts:319`; `SlideEditor.svelte:1159`; `SlideView.svelte:51-53`; `guard.ts`;
  `slots.svelte.ts:123`; `PartnerControls.svelte:207-211`; `CardSend.svelte:272`; `CoverRow.svelte:17`;
  `refs.ts:50`; `actions.ts:442`, `:718`; `ActionListEditor.svelte:198`. These were read in `main` at `dec4629a`:
  `validate.ts:407`, `:745`, `:748`; `checklist.ts:49-64`; `Editor.svelte:501-506`, `:1678-1697`;
  `ChoicesEditor.svelte:51-58`; `CardBar.svelte:57`, `:90`; `HostInfo.svelte:317`; `find.ts:104-105`;
  `historylabel.ts:147`, `:225`, `:255-258`, `:308-321`; `ClueEditor.svelte:743-792`, `:957`; `Board.svelte:200-211`;
  `model.ts:340`, `:2205`; `ScreenEditor.svelte:37-44`, `:86-96`; `toolset.ts:1413`.
- **Round 4 when this was written.** Lane A has R, W steps 1 and 2, and W step 3 under way (the tile opens, plays and
  closes; uncommitted work in `session.ts`, `Play.svelte` and `FinalControls.svelte`); K and Q are not started. Lane B
  has N and E steps 1 to 4 (`QuestionBody.svelte` under the Final and the tiebreaker, `src/lib/slidetabs.ts`,
  `src/editor/SlideTabs.svelte`), and E step 5 under way; E step 6, C and W step 4 are not started. So of what this
  spec leans on, the wager tile's editor, Copy question, the answer key's new sections and the checklist's new walks
  were read in R4's text, not in code. This spec is written for the joined tree: W, C, K, Q, N and R all in. **E
  step 6 may end without a commit** (R4 `:1084-1089`), so where it matters both outcomes are given ("if E6 landed" /
  "if not").
- Round 4 moves lines in `model.ts`, `session.ts`, `ops.ts`, `validate.ts`, `answerkey.ts`, `ClueEditor.svelte`,
  `RoundEditor.svelte`, `Play.svelte`, `HostPanel.svelte` and `goon.ts`. Every number below comes with the function's
  name or the words on the line: **find the place by those**, not by the number.
- Checked again for this join, at the marks above: every reader of `noAnswer`; `answerless` and `clueScored`
  (`session.ts:890-897`); the buzzers' open, pick and U (`Play.svelte:2405`, `:2443`, `:2468-2504`), `buzzNeverOpened`
  and `passAsk` (`buzz.ts:254-255`, `:1184-1190`); `scoreItems` and `judgeItems` (`goon.ts:772-910`); `zeroOk` and
  `scoreLabel` (`HostPanel.svelte:941-975`); `clueSay` and its answer-key link (`:607-632`); the whole of `hidden.ts`
  and its guard; `PARTS` (`toolset.ts:1033`); `pickUp` (`src/play/rpg/hostops.ts:1020-1067`); `scoreInto`
  (`Play.svelte:1883-1895`); `clueName` (`session.ts:1995`); the board tile's face (`Board.svelte:160-212`); the two
  captions (`AudienceView.svelte:446`, `buzz.ts:1523`); `escClue`, `escIsDone`, `putBackItem` and `tileMenu`
  (`Play.svelte:4088-4096`, `:5883-5889`, `:5644-5651`, `:4125-4150`); the `<CoverRow>` mount (`HostPanel.svelte:1869`);
  `whoPickedTile` (`picker.ts:77-82`); the tile editor's Type box, tick and slide editor mount
  (`ClueEditor.svelte:112-139`, `:714-725`, `:966-987`); `KINDS` and `makeKind` (`RoundEditor.svelte:595-623`);
  `setClueType`, `isWagerTile`, `mayLand`, `partnerSpot` and the wager repair in lane A (`ops.ts:328`,
  `model.ts:2339`, `:3304-3313`, `session.ts:1413`, `partner.ts:369-378`); `lastTab` in lane B (`slidetabs.ts:61`);
  the shard list (`scripts/e2e-shard.mjs:39-58`). The rest is from the part specs' reading at `6a06d7ee` with the
  known shift applied (`HostPanel.svelte` from its old line 1048 on: 6 further down; `Play.svelte` from its old line 5377 on: 47 further down).

**Which text wins**, highest first:

1. The owner's answers below.
2. The standing rules in `CLAUDE.md` ("Decided: don't change these") and `docs/SPEC.md` §6.2 (one window, the stage's
   size).
3. This spec.
4. `docs/MERGES-4-SPEC.md` where this spec is silent. Where this spec replaces a line of it, 4.9 says which.
5. The review, `one-slide-tiles.md`. 6.4 lists where this spec differs from it.

**How to read it.** Part 1 says what is built and what is not. Part 2 is one table of the areas. Part 3 has one section
per area, each with the same numbered parts as round 4's spec: 1 Today, 2 The concept and its words, 3 Model and
repair, 4 Who sees what (two windows, one window, phones), 5 What is kept, 6 Tests, 7 Docs and changelog, 8 Build
steps. Part 4 is where the areas meet: one tile walked from the maker's first click to the show's end, the shared
files, older apps, phones, one window. Part 5 is the build order, in two lanes. Part 6 lists the answers, the spec's
own choices and what the join changed. The last part is the questions only the owner can settle.

Areas have letters, used in commit notes and cross-references: **T** the Type (📽️ Just slides, its buzzers and its
Done check), **G** a picture that gives a token, **H** hidden values.

**Words used here.** A *tile with no answer step* is any tile with `noAnswer` (it has no Reveal). A *Just slides tile*
is a Standard one of those: the Type. An *older combination* is one of another type (a Daily Double ticked No answer
before this build). A *prize* is a picture or text box on a tile's slide that gives a token.

## The owner's answers (2026-12-10)

1. **Build it, with both helpers:** a Tokens add button on a tile's slide that places a token's picture already
   linked, and the answer key says what each covered card holds.
2. **The give is pressed in the host panel:** a row "Give Ann: [Mario] [Peach]" beside the hidden pictures, one press
   per prize, to the selected player or else whoever picked the tile; any of them or none.
3. **A given picture stays as it is on the slide;** only the host panel says "Mario to Ann".
4. **Phone buzzers are off on these tiles until the host presses U,** and until then a pick is only a pick. This
   applies to existing No answer tiles too.
5. **The "No answer" tick goes.** In the owner's words: "a no answer check box isn't a good UX, especially since
   clicking on it has no effect on the editor itself, the answer tabs are still there and referring to it as no answer
   feels weird since they might be answering, it's just only not the standard question-answer slide format". In its
   place: **a Type of its own, "Just slides"**, in the Type box and in "Make it a…", next to Standard, Daily Double,
   Partner clue and Everyone wagers. With it the editor has **no Answer tab and no Answer box**, and a line says Next
   goes back to the board. The owner was told, and accepted, that a tile has one Type, so it can't also be a Daily
   Double.
6. **Done's "Ann has no points for this clue yet" question** is asked on these tiles only if the tile has a value.
7. **For any tile: hidden values.** The board shows words the maker types for that tile in place of the value, "?"
   when nothing is typed. The value shows when the host presses a Show value button in the host panel; giving points
   shows it too. With one window the panel also says ? until then.

**The owner's earlier rules that bear on this:** fold a feature into the existing concept, never add a parallel
window, tab or setting; "hidden until you show it" is one shared idea (`src/lib/hidden.ts` and its guard test); token
features work the same everywhere.

**The standing rules:** one window (no audience window) means the host panel is on stream, so no secrets there (what
a covered card gives, hidden token names, hidden values, answers, card words, file names); the stage keeps its size;
no test contacts a real server; older saves and older apps keep working unless a loss is named and small; words in
the app are plain and short, for a game host and not a programmer.

---

# Part 1. What is built, and what is not

| Area | What a maker or host gets | Owner's answer |
| --- | --- | --- |
| T | **📽️ Just slides** is a Type, last in the Type box and in "Make it a…"; the No answer tick is gone. Its editor has no Answer tab and no Answer box, and says so. In a show its phone buzzers stay off until U, a pick before U is only a pick, and ▦ Done asks about a picked player only when there are points to give. A Daily Double or partner clue placed at random never lands on one. The tile's unused answer slide shows nowhere | 4, 5, 6 |
| G | A picture or text box on a tile's slide can be a prize that gives a token (**💠 Prize** in its settings, "＋ New token from this picture…", or the **💠 Tokens ▾** add button). In a show, once viewers can see it, the host panel's **Give** group hands it to the selected player, else whoever picked the tile (right after a ✔, the one player just marked right comes first: a question at the end). A double-click gives once. A player given a prize is not asked about by ▦ Done. The 🖨 Answer key says what each covered card holds | 1, 2, 3 |
| H | Any tile's value can be **🙈 Hidden in play**: the board shows the tile's own "Tile shows" words, or "?", until the host presses **👁 Show value** (V) or points are given for the tile. In one window the panel says "?" too. A tile whose face is only a picture keeps its picture | 7 |

**Not built** (each was weighed in the review or a part, and left out):

- A seventh `ClueType`. Just slides is stored as a Standard tile with `noAnswer` (T.3), so every released app still
  plays it.
- A new tile that is a Daily Double, a partner clue, a wheel or dice tile, or an Everyone wagers tile **and** has no
  answer step (answer 5). The ones that exist stay and play (T.5).
- A change to what the phones say while their buzzers are shut ("Get ready… / Don't buzz yet"): it would need a phone
  page change and a deploy.
- A way to close typed answers on a ✍ tile with no Reveal: not needed since 2026-12-11, as no such tile takes typed
  answers (the owner's decisions after the release, at the end).
- A give from under a card, a click on the stage that gives, drag to a plate, a "Give to" line on the picture's or the
  stage's menu, a key that gives.
- Prizes on a slides round, a Final, the tiebreaker, a button's question, an answer slide or a card.
- A stack players draw from one at a time, a cost, a trap. A mark for prizes on a board tile. A worded line on phones.
- A mark on a given picture, in either window (answer 3).
- A second words box for a hidden value (the words are Tile shows), a row's or a round's own "hidden" setting, a
  selection of several tiles on the board page, a "show every value" button, hiding a value in play that the maker
  did not tick.
- A Show value button on an open Daily Double or an Everyone wagers tile while it is up (H.2).

**Already true in `main`, so no step:** ▦ Done ▶ board follows the last slide of a tile with no answer step and the
flow row has no Reveal there (`clueStep`, `goon.ts:630-655`; `HostPanel.svelte:740`); the checklist and the validation
count such a tile as finished without an answer (`checklist.ts:81`, `validate.ts:408`; their words for its empty first
slide do change, T.4); 🙈 Hidden in play is offered on every tile's
slides; every tile has a Tile shows box (`Clue.tileFace.text`, `model.ts:731-732`); what the host uncovered stays
uncovered when a tile is put back and opened again (`openClue`, `session.ts:582-597`, clears no reveal).

---

# Part 2. The areas at a glance

| Area | Size | Saved shape | Older app | Phones (`buzzer/`) | Visible |
| --- | --- | --- | --- | --- | --- |
| T | Medium | None new. A Just slides tile is `type: 'standard'` with `noAnswer: true`, as a ticked tile is today | Plays it as its No answer tile (2026-11-29 and later) or as a Standard tile with a blank answer (before). Its Start may land a Daily Double on one | No protocol, server or page change. Phones keep their own words for shut buzzers | Yes |
| G | Medium, high side | One optional field on a slide item, `gives: { token, qty? }`. In a show's own state, one optional record, `prizes` | Keeps both. Shows plain pictures; the host gives tokens by hand. One small loss: an Undo of a give pressed there leaves the prize marked given (4.6) | None | Yes |
| H | Medium, high side | One optional field on a tile, `hideValue: true`. One more kind of key in the show's `reveals` record | Keeps the tick and **shows the real value** everywhere but a tile face with Tile shows words. A show resumed there forgets values shown with the button (4.6) | None: the host app writes the caption phones show | Yes |

No area raises `GAME_VERSION` (`model.ts:1020`): every released app sends a file not stamped 2 through the version-1
migration, which would turn every round into a board (R4 `:122-123`). No area has a migration.

---

# Part 3. The areas

## Area T. 📽️ Just slides: a Type of its own

### T.1 Today

- "No answer (just its slides)" is a tick in every tile's head (`ClueEditor.svelte:714-725`, `Clue.noAnswer`,
  `model.ts:742-746`; `docs/SPEC.md:2747` records it as "a clue flag, not a clue type"). Ticking it changes nothing in
  the editor: the Answer tab and the Answer box stay.
- In a show it works: `answerless` (`session.ts:890-892`) drops the Reveal step.
- What is wrong around it, each read in code:
  - The board page shows a red "No answer" on such a tile (`RoundEditor.svelte:1389` tests the answer slide, not the
    flag).
  - With the audience window open, the host's info box shows the unused answer (`HostInfo.svelte:296-297`).
  - In one window the status line says "Answer hidden (one window: check your 🖨 answer key)" (`clueSay`,
    `HostPanel.svelte:607-626`).
  - Find hits words on the unused answer slide and leads to its tab (`find.ts:117`).
  - The unused slide's covered items are offered as 👁 Show / 🙈 Hide targets (`coveredItems`, `usage.ts:163`).
  - With phone buzzers the tile opens with BUZZ! (`Play.svelte:2405`), a pick by number makes that player "answering"
    on the phones (`:2443`), and letting go opens the buzzers (`:2445`). Phones are offered Pass (`passAsk`,
    `buzz.ts:1184-1190`).
  - ▦ Done asks "Ann is answering and has no points for this clue yet" at any value, 0 too (`scoreItems`,
    `goon.ts:809-830`).
  - Start's random placement can land a Daily Double or a partner clue on one ((A) `session.ts:1413`,
    `partner.ts:369-378`: neither looks at `noAnswer`).

### T.2 The concept and its words

**The concept: a tile has one Type, and "its slides alone" is one of them.** The stored fact does not change; what
changes is that it is chosen where a tile's kind is chosen, that it cannot be combined, and that the editor and the
show follow it everywhere.

**The rules:**

1. **Stored as today.** A Just slides tile is `type: 'standard'` with `noAnswer: true` and no `wager`. Every Standard
   tile ticked No answer **is** a Just slides tile from the first load (T.3).
2. **Every Type choice sets exactly that Type's fields** (`setClueType`, T.3). No new combination can be made.
3. **Older combinations keep playing as they do.** A Daily Double, partner clue, wheel or dice tile ticked No answer
   before keeps both. Its editor shows its real Type, one line, and one button that gives the answer step back
   ("An older combination in the editor", below). Nothing is repaired away.
4. **The kept answer slide shows nowhere** while a tile has no answer step, and comes back whole when the Type
   changes. The readers that must skip it are T.4's first table.
5. **Play goes by `noAnswer` on any type** (`answerless`, unchanged), so older combinations get the buzzers, the Done
   check and the words below too. **The Type** (Type box, badges, placement, the Type's own words) goes by
   `isJustSlides`.

**The Type box** (`ClueEditor.svelte:651-657`). The options, in order (the sixth is round 4's W step 4, R4 `:376`):

`Standard` · `⭐ Daily Double` · `🎡 Wheel` · `🎲 Dice` · `🤝 Partner clue` · `💰 Everyone wagers` · **`📽️ Just slides`**

- The box's own value is `'wager'` or `'slides'` for the last two (neither is a `ClueType`):
  `isWagerTile(clue) ? 'wager' : isJustSlides(clue) ? 'slides' : clue.type`. An older combination shows its real type.
- Picking it is one history step, "Made Memes $400 a Just slides tile". `TYPE_WORDS` and `setType` (`:112-139`) are
  keyed by the box's value, as W step 4 makes them for `'wager'`; `slides: 'a Just slides tile'`.
- 📽️ is the Slides round's sign (`modes.ts:19`), written with its U+FE0F as everywhere (`emojistyle.test.ts`).

**"Make it a…"** (`RoundEditor.svelte:595-623`). `KINDS` gains, last:
`{ type: 'standard', slides: true, label: '📽️ Just slides', words: 'a Just slides tile' }`, in the shape W step 4
gives the wager entry (R4 `:392-394`). `makeKind` runs unless the tile already is that kind (type, `isWagerTile` and
`isJustSlides` all compared), and the menu's tick is on exactly one line. It does not open the clue.

**The tick goes.** `ClueEditor.svelte:714-725` is deleted (`data-no-answer`). No e2e file drives it.

**The slide strip.** One name in the code for "no answer step": `const slidesOnly = $derived(!!clue?.noAnswer)`, so
an older combination gets the same strip. With it the strip is the slides round's (`SlidesEditor.svelte:50-72`):

- **No Answer tab.** Tabs read `Slide` (one), `Slide 1`, `Slide 2`… (many), `S1`… (when short), then the 🤫 cards.
- The add button's tooltip: `Add a slide after this one`. Step names say "slide 2", not "question slide 2".
- The slide's placeholder: `Click to type on the slide`. No "ANSWER" badge, no question-above-the-answer note.
- What would open the answer opens the nearest tab there is: End and → stop on the last card, or the last slide; a
  place with `side: 'a'` (an Undo of an edit made on the answer before the switch, a Find or checklist link) opens
  the first slide.
- **If E6 landed:** the tile's home passes `plain={slidesOnly}` to `QuestionBody`, which hands it to `SlideTabs` and
  `QuestionQuick` (a new prop on the body, a row in R4 E.2's table: Tile `slidesOnly`, the other three homes no).
  One fix in (B) `src/lib/slidetabs.ts:61`: `lastTab` is `row.plain || row.shut ? row.questions - 1 : …`, so with
  `plain` and cards the card tabs cannot be reached by keys or by `openTab`. It becomes
  `row.shut ? row.questions - 1 : row.plain ? row.questions + row.cards - 1 : row.questions + row.cards`. A slides
  round has no cards, so nothing changes for it.
- **If not:** the same four things in the tile editor's own strip (`ClueEditor.svelte:272-466`, `:861-947`):
  `tabName` returns the Slide names; the Answer tab's button is not drawn; `tabKey` stops one tab earlier;
  `SlideGroup` gets `plain`.

**The quick boxes** (`QuestionQuick.svelte`, a `plain` prop): the first box is `Text` (one slide) or
`Text (slide 2 of 3)`, placeholder `Type what the slide says…`. **No Answer box** (`data-field="a"` is not in the
page). A card's box stays, without ⧉ Same as the answer. Host notes stay. Columns `1.3fr 1fr`, or `1.3fr 1fr 1fr`
with a card: no empty column where the Answer box was.

**The line** (where the wheel and dice hint is, `ClueEditor.svelte:835-840`), on a Just slides tile that is not Empty:

> 📽️ Just slides: no answer slide. After the last slide, Next (N) goes back to the board.

Then one sentence more, by what the tile's phones will do, so the line never promises what the show does not do:

- when the game has phone buzzers on (`game.settings.buzzer`, `model.ts:340`, set on the pre-game screen):
  `Phone buzzers stay off until you press U.` (A ✍ tick kept from another Type has no effect, so it has no sentence of
  its own: the owner's decision of 2026-12-11.)
- else nothing more.

and, while the kept answer slide has something on it: `Its answer slide is kept: pick another Type to get it back.`

On a Just slides tile the Value box's label gets a tooltip (it has none today, `ClueEditor.svelte:743-756`): `Points
a ✔ Right gives here. At 0, ▦ Done never asks about a picked player’s points.` Nothing else in the editor says that 0
is the usual value for these tiles.

**Switching.**

6. **To Just slides** (from any Type): the answer slide is kept, unused. If it has something on it, a toast:
   `The answer slide is kept, not shown: pick another Type to get it back`. If the Answer tab was open, the first
   slide opens. From a Daily Double the board's ⭐ count follows; from a partner clue its rules and written cards
   stay; from Everyone wagers its "everyone playing" cards go to nobody (all as `setClueType` does today). One Undo
   step.
7. **From Just slides** (to any Type): `noAnswer` goes; the Answer tab and box are back with what they had. No toast.
   To Partner clue: Card 1 gets a copy of the answer when the round's 🤫 Card choice says so, with today's toast.
8. **An older combination's Type changed:** `noAnswer` goes too, so the tile gains an answer step, and a toast says
   `Memes $400 has an answer step again` (from the Type box and from "Make it a…").

**The tile's other settings on a Just slides tile:**

| Setting | On a Just slides tile |
| --- | --- |
| ✍ Everyone answers, Multiple choice | **Greyed and unticked** (the owner, 2026-12-11; it had stayed as on Standard): there is no answer to judge the typed ones against, and the box's tooltip says so. The tick and the choices are kept with no effect (`takesTyped`, `model.ts`), as the answer slide is: they are back with Standard |
| 🚫 No Pass | Stays, the author's tick. It matters once U has opened the buzzers |
| Value, 🙈 Hidden in play under it (area H), Tile shows, tile image | Stay. Value 0 is common; it decides the Done check (the Value box's tooltip says so, above) |
| 🎁 Reward (the tile's own, or its category's or row's) | Stays and works as on any tile: the board tile wears its 🎁 badge and a ✔ Right gives it (Enter with one player picked). A Just slides tile in a row or category with a 🎁 **inherits it, as today**; the maker stops that with the tile's own 🎁 set to None. Not changed: a tile ticked No answer does this now, and a silent change would take a reward off tiles that count on it. Area G gives the 🎁 button and the picture's 💠 Prize section words that tell them apart (G.2) |
| Countdown, ⬚ Empty tile, 🤫 Cards, Host notes | Stay. The Type box is greyed while Empty, as today |
| Partner rules, the answer slide | Kept, unused |

**An older combination in the editor.** `slidesOnly` is true, so it has the strip and boxes above. Its
Type box shows its real Type. In place of the Just slides line:

> This ⭐ Daily Double was ticked No answer in an earlier version: it has no answer step, and Next after its last
> slide goes back to the board. **[＋ Give it an answer step]**

- The name by type: `⭐ Daily Double`, `🤝 partner clue`, `🎡 wheel tile`, `🎲 dice tile`.
- The button (`data-answer-step`, tooltip `The Answer tab comes back, with what was on it`) deletes `noAnswer`. One
  step, "Gave Memes $400 an answer step". One-way: nothing ticks it again.
- Not shown on a wheel or dice tile with nothing to ask (the flag means nothing there).

**The board page** (`RoundEditor.svelte:1308-1394`):

- A Just slides tile that is not Empty wears `📽️`, tooltip `Just slides: its slides alone, no answer to reveal`,
  spoken `, just slides` (beside `TILE_KIND`, as W step 4's `, everyone wagers`).
- The slides badge "▤ 3" on a tile with no answer step: tooltip `3 slides, shown in order`.
- **The red "No answer" does not show** on a tile with `noAnswer` (`:1389`), nor `, no answer` in its spoken label
  (`:1339`). An older combination shows, small and grey, `No answer step`; spoken `, no answer step`.
- A Just slides tile whose first slide is empty: `Nothing on its slide yet` in place of "No question yet" (`:1385`).

**Random placement.** A Daily Double or a partner clue placed at random never lands on a tile with
`noAnswer`: `DAILY_DOUBLE.mayLand` ((A) `session.ts:1413`) and `partnerSpot` ((A) `partner.ts:369-378`) add
`&& !cl.noAnswer`; `DAILY_DOUBLES.room` ((A) `validate.ts:193-195`) adds it to its "some standard tile" test, and
`PARTNER_CLUES.room` follows `partnerSpot`, so the boxes' "Most:" counts and the checklist go by the same rule. 🔀
Randomize taking a Daily Double off an older combination leaves a Just slides tile, which is right: the Daily Double
was moved on purpose.

**Copying, pasting, importing.**

- A whole tile (Copy clue / Paste clue, drag, swap, a round duplicated or brought from another game): a clone
  (`copyClue`, `ops.ts:110-119`). The Type and the kept answer slide go with it.
- A slide: a Just slides tile has no Answer tab, so there is no "Paste over" the answer, and ⧉ Same as the answer is
  not offered on its cards.
- **A whole question** (round 4's area C, `src/lib/questioncopy.ts`). This replaces C.2 rule 2's "a tile marked No
  answer has that mark taken off" (R4 `:1141-1142`) with the Type's words:
  - **Copy question from a tile with no answer step:** still Copy clue. Pasted as a question anywhere (a Final, the
    tiebreaker, another tile), it arrives **with an empty answer**: the kept slide is left behind, since an answer
    the maker never sees must not turn up elsewhere. The note adds `· no answer came with it (a Just slides tile)`.
  - **Paste question onto a Just slides tile:** if what is pasted has something on its answer slide, the tile becomes
    **Standard** in the same step (`setClueType(round, clue, 'standard')`) and the note adds
    `· the tile is Standard now: the question has an answer`. If it has none, the tile stays Just slides.
  - **Onto an older combination** with an answer coming: `noAnswer` is deleted, the type stays; note
    `· the tile has an answer step again`.
  - A paste never touches `hideValue` (area H), and a slide's prizes travel with it (area G).
- **Text import** (`write`, `clueimport.ts:163-177`): after its wheel-and-dice lines, `if (c.answer.trim()) delete
  clue.noAnswer;`. An imported clue with an answer makes the tile Standard; one with none leaves it Just slides.

**The show: the flow and the keys.** Unchanged where not listed.

| Key or click | On a tile with no answer step |
| --- | --- |
| N, the blue button | Next slide ▶, then ▦ Done ▶ board (through the check, below). The tile is used |
| Enter with nobody picked | **Not the blue button, as on any open tile:** it gives nothing and says to pick a player first (`clueStep`'s Next slide and Done carry no `enterIsNext`, (A) `goon.ts:656-661`; the Enter case falls to `press(1)`, (A) `Play.svelte:6880`). Not changed, and no step builds anything for it: see the questions at the end |
| Enter with one player picked | ✔ Right for that player at the tile's value, as on any tile (not changed: the same question) |
| Shift+N | The slide before |
| R | Says `Nothing to reveal: this tile is just its slides (▦ Done ▶ board when it’s over)` (`Play.svelte:2812-2813`) |
| A click on the stage | The next slide; on the last slide it says R's line. **A click never leaves the tile** (no change in `stageclick.ts`) |
| 1–9, a click on a player | Picks them (the buzzers, below) |
| 0 | With phone buzzers, before U: lets go of whoever is picked, and opens nothing. After U: ↺ Reset, as today (the buzzers, below). Without phone buzzers: everyone, or no one, as today |
| U | Opens the phone buzzers |
| V | 👁 Show value, on a tile whose value is hidden (area H) |
| Esc, Shift+Esc | As today, and area G's rule: after a prize was given on this visit, Esc is ▦ Done (G.2) |

**The show: phone buzzers** (answer 4). Applies to **every tile with `noAnswer`** that buzzes at all: Just slides
tiles (one with ✍ ticked before too: its tick has no effect), the existing No answer tiles, an older wheel or dice
combination once its question is up. Not to a Daily Double or a partner clue (they have their own players; a partner
clue's steal still opens the buzzers at once, which is the clue's own step), nor a wheel or dice tile with nothing to ask.

One helper in `src/lib/buzz.ts`, beside `buzzNeverOpened` (`:254-255`):

```ts
/** A tile with no answer step whose buzzers the host has not opened yet (U): a pick is only a pick, phones wait. */
export const buzzWaitsForU = (clue: Pick<Clue, 'noAnswer'> | undefined, b: BuzzState | null | undefined): boolean =>
  !!clue?.noAnswer && buzzNeverOpened(b);
```

1. **It opens shut,** whatever 📱 Phone buzzers › Buzzers open says. `Play.svelte:2405`:
   `buzzClueOpened(from, game.settings.buzzArm !== 'host' && !(session.phase === 'clue' && info?.clue.noAnswer), …)`.
   The state is the one a "host opens" game has on every tile, so a reload on the tile restores it as it does there.
2. **Until the first U a pick is only a pick.** `Play.svelte:2443`:
   `if (one && one !== b.answering && !buzzWaitsForU(info?.clue, b)) setBuzz(buzzTake(b, one, true)!);`. Then the
   player is selected in the panel, and ✔ / ✘ / ＋ / − and area G's Give work on them; phones are not told anyone is
   answering and keep saying **Get ready… / Don't buzz yet** (`buzzer/phone/main.ts:2092-2095`); the stage shows
   nobody as answering; letting go opens nothing; a ✔ or ✘ then locks nobody out.
3. **No Pass on the phones until U.** `passAsk` (`buzz.ts:1184-1190`) returns null while `buzzWaitsForU`.
4. **U opens them** (`openBuzzers`, `Play.svelte:2468-2504`): as today, and a player picked at that moment is let go
   first (`selected = []`), because a phone's buzz is refused while the host has someone picked (`buzzPlayer`,
   `:2457`). From then on it is an ordinary buzz-in tile for this visit. The buzzers start shut again each time the
   tile opens.
5. **Only U (or its 🔔 button) opens them.** Today two other things would, and both are shut while `buzzWaitsForU`:
   - **0.** In a game with phone buzzers 0 is ↺ Reset, which arms the buzzers for everyone (the digit keys' `buzzing
     && !n` branch runs `openBuzzers(true)`, (A) `Play.svelte:6795-6797`). While `buzzWaitsForU` it only lets go of
     whoever is picked (`selected = []`, read out as `saySelected` does) and opens nothing: a host who clears a pick
     with 0 must not send BUZZ! to every phone, where the next stray buzz would become the Give group's receiver.
   - **↺ Reset** (the row's last button, (A) `HostPanel.svelte:2392-2394`, drawn unless the phase is `'lobby'`) is
     not drawn while `buzzWaitsForU`: there is nothing to reset. Its place stays empty; the row keeps its height.
6. The Done check never asks "The buzzers were never opened" here: that item is asked only before a Reveal.

**The buzzers' row** (`HostPanel.svelte:2339-2390`), while `buzzWaitsForU` (a new branch, `data-buzz-waits`, with or
without a player picked):

- with keys: `Buzzers off on this tile until you open them (U) · 1–6 only picks a player, 0 lets go` (the 6 is
  `pickN`)
- on a touch screen: `Buzzers off on this tile until you open them (🔔) · a tap only picks a player`

The **🔔 Open the buzzers U** button shows in this state with a player picked too; ↺ Reset does not (rule 5). The
row keeps its one height.
After U, on a tile with no answer step, three lines of the row and one key hint stop saying "reveal the answer":

| Today | On a tile with no answer step |
| --- | --- |
| `Everyone passed: reveal the answer, or ↺ Reset to let them all buzz again` (`:2356`) | `Everyone passed: ▦ Done ▶ board, or ↺ Reset to let them all buzz again` |
| `✔ Answered: reveal the answer, or 🔔 open the buzzers again` (`:2366`) | `✔ Answered: ▦ Done ▶ board, or 🔔 open the buzzers again` |
| `Everyone missed: reveal the answer, or U / ↺ Reset lets them all buzz again` (`:2369`) | `Everyone missed: ▦ Done ▶ board, or U / ↺ Reset lets them all buzz again` |
| `Everyone passed: N reveals the answer, 0 lets them all buzz again` (`Play.svelte:6858`) | `Everyone passed: N goes back to the board, 0 lets them all buzz again` (on any tile with question slides still to come: `N shows the next slide`) |

**Without phone buzzers nothing changes:** the one player picked is shown as answering on the stage, as on any tile
(`Play.svelte:2439`). See the questions at the end.

**The show: Done's check** (answer 6). In `scoreItems` (`goon.ts:772-858`), the "picked" items on a tile
with `noAnswer` are asked only when the amount the check's buttons would give is not 0. The amount is the one the
item already works out (`:811`: the Amount box if the host typed a number, else the tile's value). After `:811`:
`if (info.clue.noAnswer && a === 0) return out;` (`out` still holds a Daily Double's own item).

- Value 0, Amount untouched: **not asked**, a player picked or not, a 🎁 reward on the tile or not.
- Value 200: asked, with the line `Ann is picked and has no points for this tile yet.` (before U nobody is
  "answering") and today's buttons. Several picked: today's line.
- Value 0 and the host typed 500 in Amount: asked, with 500.
- **A player given a prize on this visit is not asked about** (area G adds this, G.2 "Done's check": the review's
  rule, on any tile). So on a tile worth 400, a player picked by number, handed their prize and left picked does not
  bring the question back at every give, with Enter one reflex away from +$400.
- **It reads the real amount even when the value is hidden** (area H masks the buttons' words as "+?"). So in one
  window a check that appears tells a viewer who knows the app that the tile is not worth 0. Accepted: the other
  ways (always ask, never ask) are worse for the host, and the next press shows the value anyway.
- A ✍ tile's "not judged yet" item (`judgeItems`, `:861-910`) never comes up here: no tile with `noAnswer` takes typed
  answers (2026-12-11; it was left out at 0 before).

**The show: the status line and the host's info box.**

`clueSay` (`HostPanel.svelte:607-626`) gets a case after the Daily Double's and the partner pick's, for a tile with
`noAnswer` that is not tool-only and has no partner play on:

- Just slides: `📽️ Just slides`.
- An older combination: `No answer step`.
- **It never says the slide's place.** The status line already draws "Slide 2 of 5" just before these words whenever
  a tile has more than one slide and its answer is not up (the `data-slidepos` span, (A) `HostPanel.svelte:1732`);
  a tile with no answer step is never revealed, so that span is always there. Saying it again would read "Slide 2 of
  5 · 📽️ Just slides · slide 2 of 5", and on a narrow window (`tinyCut`) push out the answer-key link.
- **In one window, while the slide on stage still has something hidden** (`hiddenLeft(session, hiddenRow(slide, []))`
  is not empty): it adds ` · what’s hidden: 🖨 answer key`, with the link drawn. `keyLink` (`:632`) becomes "the
  line's words hold `KEY_LINK`", not "start with Answer hidden". This is where the host finds what a covered card
  gives (area G's answer key lines) without the panel saying it.
- Then the cards-sent note, as today.

It never says "Answer hidden". On an older partner combination the partner lines (`:612-625`) drop their "Answer
hidden · " and "reveal the answer": `🔔 A steal: the others can answer`, `Nobody stole it`, `Judged`,
`Everyone passed`, `Hand out the cards`.

The host's info box (`HostInfo.svelte:281-297`, audience window open): on a tile with `noAnswer` the label is
`Slide (on screen)` or `Slide 2 of 5 (on screen)`, "Next slide" stays, and **the Answer label and box are not drawn**.

The host's own board (`markOf`, `Board.svelte:32-39`, under `hostMarks` only): a Just slides tile wears
`📽️`, words `just slides`, one with ✍ ticked before too.

The keys list (`hostkeys.ts:311-312`, U's line) gains: `On a 📽️ Just slides tile the buzzers stay off until U: 1–9
only picks a player till then, and 0 lets go`.

**Every word, in one place:**

| # | Where | Words |
| --- | --- | --- |
| 1 | Type box, "Make it a…" | `📽️ Just slides` |
| 2 | History | `Made Memes $400 a Just slides tile` |
| 3 | Editor line | `📽️ Just slides: no answer slide. After the last slide, Next (N) goes back to the board.` then, in a game with phone buzzers on: `Phone buzzers stay off until you press U.` |
| 3a | The Value box's tooltip on a Just slides tile | `Points a ✔ Right gives here. At 0, ▦ Done never asks about a picked player’s points.` |
| 4 | Editor line, kept answer | `Its answer slide is kept: pick another Type to get it back.` |
| 5 | Toast, switching with an answer written | `The answer slide is kept, not shown: pick another Type to get it back` |
| 6 | Editor line, older combination | `This ⭐ Daily Double was ticked No answer in an earlier version: it has no answer step, and Next after its last slide goes back to the board.` |
| 7 | Its button, tooltip, history | `＋ Give it an answer step` · `The Answer tab comes back, with what was on it` · `Gave Memes $400 an answer step` |
| 8 | Toast, an older combination's Type changed | `Memes $400 has an answer step again` |
| 9 | Tabs, add tooltip | `Slide` · `Slide 1` · `S1` · `Add a slide after this one` |
| 10 | Quick box, slide placeholder | `Text` · `Text (slide 2 of 3)` · `Type what the slide says…` · `Click to type on the slide` |
| 11 | Board page badge, tooltip, spoken | `📽️` · `Just slides: its slides alone, no answer to reveal` · `, just slides` |
| 12 | Board page, slides badge tooltip | `3 slides, shown in order` |
| 13 | Board page, older combination | `No answer step` (small, grey) · spoken `, no answer step` |
| 14 | Board page, empty first slide | `Nothing on its slide yet` |
| 14a | Checklist, the same tiles (T.4) | `Round 1: 1 tile with nothing on its slide` · `Round 1: 3 tiles with nothing on their slides` |
| 14b | Find, a hit on such a tile's slide (T.4) | `Memes › $400 › Slide` · `Memes › $400 › Slide 2` |
| 14c | History, typing on such a tile's slide (T.4) | `Edited text “…”` under `… › Slide` / `… › Slide 2` |
| 14d | A Show / Hide button aimed at a card on the kept answer slide (T.4) | `That card is on an answer slide its tile doesn’t show now` |
| 15 | Answer key tag | `📽️ Just slides` (older combination: `No answer step`, unchanged) |
| 16 | 🖼️ Media, where a file is used | `… (answer slide, kept)` |
| 17 | Paste question notes | `· no answer came with it (a Just slides tile)` · `· the tile is Standard now: the question has an answer` · `· the tile has an answer step again` |
| 18 | Host's board mark, spoken | `📽️` · `just slides` |
| 19 | Status line | `📽️ Just slides` · `No answer step` (the slide's place is the line's own "Slide 2 of 5" before them, never in these words) · one window, something hidden: ` · what’s hidden: 🖨 answer key` |
| 20 | Status line, older partner combination | `🔔 A steal: the others can answer` · `Nobody stole it` · `Judged` · `Everyone passed` · `Hand out the cards` |
| 21 | R | `Nothing to reveal: this tile is just its slides (▦ Done ▶ board when it’s over)` |
| 22 | Buzzers' row before U | `Buzzers off on this tile until you open them (U) · 1–6 only picks a player, 0 lets go` · touch: `Buzzers off on this tile until you open them (🔔) · a tap only picks a player` |
| 23 | Buzzers' row after U | the four lines of the table above |
| 24 | Done's check | `Ann is picked and has no points for this tile yet.` |
| 25 | Host's info box | `Slide (on screen)` · `Slide 2 of 5 (on screen)` |
| 26 | Keys list, U | `On a 📽️ Just slides tile the buzzers stay off until U: 1–9 only picks a player till then, and 0 lets go` |

Words that go: the tick's label `No answer (just its slides)` and its tooltip; `Nothing to reveal: this tile has no
answer (…)`.

### T.3 Model and repair

- `ClueType` and `CLUE_TYPES` stay (`model.ts:466-467`). A new type name would be rewritten to `'standard'` by every
  older app as it loads (`model.ts:3272`) and the tile would come back with a Reveal step: round 4's reason for
  storing Everyone wagers as a field.
- `Clue.noAnswer?: true` stays (`model.ts:742-746`). Its comment becomes: "📽️ Just slides: on a Standard tile, the
  tile is its slides alone (no Reveal step; ▦ Done ▶ board follows the last slide). Its answer slide is kept, unused,
  for when the Type changes. Beside another type: a tile ticked No answer before Just slides was a Type; it plays with
  no answer step too. Read the Type with isJustSlides."
- New, beside `isWagerTile` ((A) `model.ts:2339`):

  ```ts
  /** A 📽️ Just slides tile: a Standard tile with no answer step. (Whatever Empty says, as isWagerTile.) */
  export const isJustSlides = (clue: Pick<Clue, 'type' | 'noAnswer' | 'wager'>): boolean =>
    clue.type === 'standard' && clue.noAnswer === true && !clue.wager;
  ```

- `setClueType` ((A) `ops.ts:328`) gains `slides` beside `wager`:

  ```ts
  export function setClueType(round, clue, type, { wager = false, slides = false } = {}): boolean {
    if (wager || slides) type = 'standard';
    …
    if (wager) clue.wager = true; else delete clue.wager;
    if (slides) clue.noAnswer = true; else delete clue.noAnswer;
  ```

  Standard deletes both; Everyone wagers deletes `noAnswer`; Just slides deletes `wager`; the four named types delete
  both. The answer slide is never touched. Everything else it does stays (the wager cards' `to`, a partner clue's
  rules and cards, the 45 s countdown, `followDailyDoubles`). `everyone`, `choices`, `mustPlay`, `onRight`,
  `timerSeconds`, `value`, `hideValue`, `tileFace`, `cards`, `partner` and every slide item's `gives` are left alone.
  Its comment's last sentence ((A) `ops.ts:326`) becomes "Its ✍, No Pass and 🎁 are left alone".
- **Repair** ((A) `model.ts:3304-3313`): the `noAnswer` line stays. One line is added inside the wager block: a tile
  with `wager === true` and `noAnswer` loses `noAnswer` (round 4 plays that tile as a wager tile and ignores the
  flag, so nothing changes in play). **Nothing else:** `noAnswer` beside `dailyDouble`, `partner`, `wheel` or `dice`
  is left exactly as it is.
- `answerless` (`session.ts:890-892`) is unchanged; its comment says "📽️ Just slides, or a tile ticked No answer
  before".
- No migration. `GAME_VERSION` unchanged.

### T.4 Who sees what

**Readers that must start skipping the kept answer slide, or reading the flag:**

| Where | Change |
| --- | --- |
| `RoundEditor.svelte:1389`, `:1339` (the red "No answer" and its spoken label) | add `&& !clue.noAnswer` |
| `find.ts:117` (the Answer's words) | skipped when `clue.noAnswer` |
| `HostInfo.svelte:296-297` (the Answer label and box) | not drawn when `info.clue.noAnswer` |
| `HostPanel.svelte:607-626` `clueSay`, `:632` `keyLink` | the new case, T.2 |
| `HostPanel.svelte:2356`, `:2366`, `:2369`; `Play.svelte:6858` | T.2's four lines |
| `usage.ts:163` `coveredItems` | **keeps finding** the kept slide's covered items, each marked `kept: true` and placed "… (answer slide, kept)". It is not only the picker's list: a saved Show / Hide target is found through it too (`refs.ts:50`, the button's problem; `itemCard`, `actions.ts:442`, the "card 3" words; the run, `actions.ts:718`). Skipping the slide would make a button aimed at a card there read "That item no longer exists" the moment its tile's Type changed, and a maker who believed it would delete a link that comes back with the Type |
| `src/editor/rpg/ActionListEditor.svelte:198` (the list that offers 👁 Show / 🙈 Hide targets) | offers `covered` without the `kept` ones, but for the button's own present target (so its select still shows it) |
| `refs.ts:50` (a Show / Hide button's problem) | a target found with `kept`: `That card is on an answer slide its tile doesn’t show now` in place of null (the same words for an older combination). A target not found: "That item no longer exists", as today. `itemCard` and the run are unchanged |
| `usage.ts:86` `allSlides` | **keeps** the kept slide (else 🖼️ Media's Delete unused would delete what comes back with the Type); its place reads "(answer slide, kept)" |
| `ClueEditor.svelte:364-388` `tabMenu`, the card box's ⧉ Same as the answer (`:855`) | `answer: false` and no `oncopy` when `clue.noAnswer` |
| `validate.ts:745` (an empty 🤫 card's line; its third argument is what offers ⧉ Same as the answer beside the checklist line and in its menu, `Editor.svelte:501-506`, `:1678-1697`) | passes `!cl.noAnswer && slideHasContent(cl.answerSlide)` |
| `checklist.ts:49-64` `answerCardAt` (what that ⧉ copies) | returns null for a tile with `noAnswer` (`found` gets the holder: one test there), so no press can copy an answer the maker does not see onto a card that goes to a player's phone |
| `validate.ts:748` `cardNameProblems(…, slidesOfClue(cl), …)` ("its name repeats… the answer") | on a tile with `noAnswer`: `questionSlides(cl)` in place of `slidesOfClue(cl)` (`model.ts:2205`, which adds the answer slide) |
| The card bar's `answer` (`ClueEditor.svelte:957`; `CardBar.svelte:57`, `:90`: "This card shows the answer", and its name check) | `answer` becomes optional on `CardBar`; a tile with `noAnswer` passes none, wherever the bar is mounted for a tile (the body's, if E6 landed) |
| `ChoicesEditor.svelte:51-58` `start()` (＋ Multiple choice fills choice A from the answer, marks it ✔ Right) | never there on a tile with `noAnswer` (2026-12-11; it made four empty choices before) |
| `HostInfo.svelte:317` (a 🤫 card marked as showing the answer, `sameAsAnswer(clue, c)`) | false on a tile with `noAnswer` |
| `validate.ts:407` (`noQ`: "1 clue with no question") | does not count a tile with `noAnswer`; those are counted apart and said as `Round 1: 1 tile with nothing on its slide` (warn, the same `tab`), the board page's words for the same tile |
| `find.ts:104-105` (a hit's place, "… › Question" / "… › Question 2") | on a tile with `noAnswer`: "… › Slide" / "… › Slide 2", the open tile's tab names |
| `historylabel.ts:255-258`, `:147` (the crumb `Question` / `Question 1`, and "Edited question “…”") | on a tile with `noAnswer`: the crumb is `Slide` / `Slide 1`, and no `main` is passed, so the step reads "Edited text “…”", as a slides round's does (`:308-321`). An extra slide's crumb (`:225`) reads `Slide 2` |
| `clueimport.ts:163-177`, `questioncopy.ts` | T.2 "Copying, pasting, importing" |
| `answerkey.ts:62-71` `clueTags` | `📽️ Just slides` for `isJustSlides(c)`; an older combination keeps `No answer step` after its type's tag. The answer cell stays blank (`:107`) |
| (A) `session.ts:1413`, `partner.ts:369-378`, `validate.ts:193-195` | placement, T.2 |
| `Play.svelte:2405`, `:2443`, `:2468-2504`; `buzz.ts:1184-1190` | buzzers, T.2 |
| `goon.ts:809-857`, `:861-910` | Done's check, T.2 |
| `Board.svelte:32-39` `markOf` | the `📽️` mark |

Readers checked and needing no change: `noPassFixed` / `noPassBadge`, `tileReward` (an inherited 🎁 stays, T.2),
`passAsk`'s type list, `buzzVerdicts`, `clueStep`, the flow row's `noReveal`, `clueSteps`, `copyClue`, `clearClue`,
`checklist.ts:81` and `validate.ts:408` (both already leave such a tile's answer out).

**The rule the table serves:** the kept answer slide is drawn, offered, copied from or compared with **nowhere**
while its tile has no answer step, and is still *found* where something saved points at it (a button's target, a
media file's use). A builder who meets a reader of `answerSlide` not in this table applies that rule and adds a row.

| | What is seen |
| --- | --- |
| **Two windows** | The host's info box has no Answer. The host's own board wears `📽️`. The status line says `📽️ Just slides`. Viewers see the slides, and nobody "answering" before U in a game with phone buzzers |
| **One window** | The same panel words; none names a card, file, token, value or answer. The kept answer slide is in no reader that draws. The `📽️` mark is under `hostMarks` only, so never on the board viewers see. The buzzers' row and the status line keep their one height; no box is added; the stage keeps its size |
| **Phones** | "Get ready… / Don't buzz yet" until U, no Pass until U, then as any buzz-in tile, with ✍ ticked before or not. Nothing changes in `buzzer/` |

### T.5 What is kept

- **Every saved game.** No field is removed or rewritten, except `noAnswer` on a wager tile, which nothing played by.
- **Every existing tile:**

  | Today | From now on | In play |
  | --- | --- | --- |
  | Standard, No answer ticked | **Just slides.** Nothing changes in the file | As today, plus the buzzers and the Done check |
  | Standard, No answer and ✍ | Just slides, ✍ greyed and unticked, the tick and its choices kept | Without typed answers: the phones have buzzers, off until U (2026-12-11; typed answers from the phones before) |
  | ⭐ Daily Double, 🤝 Partner clue, 🎡 / 🎲 with a question, each with No answer | Stays what it is, with no answer step | As today. A wheel or dice tile's question gets the buzzers' rule once it is up |
  | 🎡 / 🎲 with nothing to ask, No answer | Stays; the flag means nothing | As today |
  | Standard with `wager` and `noAnswer` | Everyone wagers; `noAnswer` removed by repair | As round 4 plays it |
  | Empty, with any of the above | Keeps what it is; the Type box is greyed | Not played |

- **Changed for existing No answer tiles, by answer 4:** with phone buzzers they no longer open at once; the host
  presses U. Until then a pick by number does not make that player "answering" on phones or stage, 0 only lets go of
  the pick (it reset and opened the buzzers before), and ↺ Reset is not on the row.
- **Changed by answer 6:** ▦ Done no longer asks about a picked player on such a tile worth 0.
- **Changed words for those tiles, nothing else:** the checklist says "1 tile with nothing on its slide" where it
  said "1 clue with no question"; Find and the History place their slides under "Slide", not "Question"; the board
  page has no red "No answer"; the checklist no longer offers ⧉ Same as the answer for their empty cards, and
  ＋ Multiple choice no longer starts from their unused answer.
- **Not changed:** a row's or category's 🎁 still reaches such a tile (T.2).
- **A gap closed since** (2026-12-11): on a ✍ tile with no answer step the typed answers closed only when an answer is
  revealed (`Play.svelte:934-939`), so they never closed, ✔ Judge all never came, and in one window the host never saw
  the typed words. Such a tile takes no typed answers now.
- Esc and ↩ Put back are unchanged by this area: with no points given, Esc puts the tile back; what was uncovered
  stays uncovered; N or the blue button uses the tile up.

### T.6 Tests

**Unit** (Vitest, beside the code):

- `model.test.ts`: `isJustSlides` over type × `noAnswer` × `wager` × Empty. Repair: `standard` + `noAnswer` kept;
  each other type + `noAnswer` kept, type kept; `noAnswer: 'yes'` deleted (`stageitems.test.ts:216-222`, stays);
  `wager` + `noAnswer` loses `noAnswer` and stays a wager tile.
- `ops.test.ts`, `setClueType`: to Just slides from each Type (fields set and cleared, the answer slide untouched,
  `'playing'` cards to nobody, the ⭐ count follows); from Just slides to each Type; an older combination to another
  type; there and back leaves the clue deep-equal; `hideValue` and an item's `gives` survive every change.
- Placement (`session.test.ts`, `ops.test.ts`, `validate.test.ts` on (A) `placement.fixtures.ts`): letters `S`
  (`noAnswer`) and `s` (that, and Empty) in `TILES` and `gridOf`; one more pinned board; no Daily Double and no
  partner clue lands on `S`; `room` and "Most" do not count `S`; a board of only `S` tiles has room for none.
- `buzz.test.ts`: `buzzWaitsForU` (true on `noAnswer` and never opened; false after `buzzArm`, after a reload of an
  armed state, on a tile with an answer); `passAsk` null while it waits, an id once armed.
- `slidetabs.test.ts` (if E6 landed): `lastTab` and `tabFor` with `plain` and two cards reach the cards and stop
  there; a slides round's row and a `shut` row as before.
- `goon.test.ts`: `scoreItems` on a `noAnswer` tile worth 0 with one picked: no item; worth 400: the new line and
  today's buttons; worth 0 with Amount 300: the item, giving 300; a Daily Double with `noAnswer` not judged: its item
  as today; a standard tile: today's line.
- `answerkey.test.ts`, `find.test.ts`, `usage.test.ts`, `clueimport.test.ts`, `questioncopy.test.ts`: the tag; a
  blank answer cell with the kept slide written; no Find hit on the kept slide, and a hit on the tile's slide placed
  "› Slide" / "› Slide 2"; `coveredItems` still finds a covered item on the kept slide, marked `kept`, and
  `allSlides` keeps the slide; the import and the three paste cases.
- `refs.test.ts` (or where `refs.ts`'s problems are tested) and `actions.test.ts`: a Show button aimed at a card on a
  tile's answer slide; the tile made Just slides: the problem is line 14d, not "no longer exists", and `itemCard`
  still gives "card 1"; made Standard again: no problem.
- `validate.test.ts`, `checklist.test.ts`: a Just slides tile with a written kept answer and an empty 🤫 card: the
  card's line offers no ⧉ (`answerCard` unset) and `answerCardAt` is null; a card named as the kept answer says: no
  "repeats the answer" line; an empty first slide: line 14a, and no "clue with no question".
- Editor, `*.svelte.test.ts` (lane B): ✍ Everyone answers on a Just slides tile, greyed and unticked with its choices
  gone, both back with Standard (2026-12-11); the card bar has no "This card shows the answer"; the Show /
  Hide picker does not list a kept
  slide's card, but still shows one a button already aims at. `historylabel.test.ts`: the crumb `Slide` and "Edited
  text “…”".
- `emojistyle.test.ts` passes with the new `📽️` strings.

**Browser:** a new `tests/e2e/justslides.mjs` (`// @ts-check`, `helpers.mjs` only; it runs in the `rest` shard by
itself, and in `buzzer` because it calls `startBuzzer()`: `scripts/e2e-shard.mjs:56-58`). Lane A writes the show
sections on a game file that has the fields; lane B adds the editor sections (Part 5).

1. **The show, one window.** Value 0: Next slide ▶ to the last, the blue button is ▦ Done ▶ board, R says line 21, a
   stage click on the last slide stays on the tile, Enter with nobody picked leaves the tile open (today's hint, no
   step), 1 picks a player, N goes to the board with **no check**, the tile used. Value 200 with a player picked: the
   check says line 24; Enter gives and goes. Esc with no points puts the tile back; opened again, what was uncovered
   is still uncovered. The panel never holds the kept answer's words (read the whole panel's text and attributes).
   The status line is line 19, with the answer-key link only while a card is still covered; on a tile of three
   slides it holds "Slide 2 of 3" **once** (one `[data-slidepos]`, and no "slide 2" in the words after it).
2. **The show, two windows.** The host's info box has no Answer label or text; the host's board wears `📽️`.
3. **Phones** (`startBuzzer()`, two phones, Buzzers open: at once). A Standard tile first: BUZZ! at once (the
   control). The Just slides tile: "Get ready…", no Pass button; the row says line 22 and has no ↺ Reset; 1 picks
   player 1, phones still "Get ready…", the stage shows nobody answering; **0 lets the pick go and phones still say
   "Get ready…"**; 1 again; U: the pick is let go, phones say BUZZ!, Pass is offered; a phone
   buzzes and that player answers; ✘: the other can buzz; U again resets; ▦ Done. Opened again: shut again. A reload
   on the tile before U: still shut. A game set to "host opens": the same.
4. **An older Just slides tile with ✍ ticked too** (2026-12-11): no typing box on the phones and no choices, its buzzers
   off until U, opened also once a picked player was judged.
5. **An older combination in a show** (`type: 'dailyDouble', noAnswer: true`): wager, slide, no Reveal, ✔, Done.
6. **Start with random placement:** a board whose only free tiles are Just slides gets no Daily Double; the box's
   "Most" says so.
7. **Editor** (lane B). The Type box has `📽️ Just slides` last and no "No answer" tick is in the page. Picking it on
   a tile with an answer written: no Answer tab, no `[data-field="a"]`, tabs "Slide", box "Text", line 3 with line
   4, the toast. Line 3's last sentence: none in a game without phone buzzers, the U sentence once
   `settings.buzzer` is on. ✍ Everyone answers greyed, with why. The checklist beside it has no ⧉ on that tile's empty
   card, and says line 14a (never "no question") while the slide is empty. → and End from the first slide reach a 🤫 card and stop. Picking Standard: the Answer tab is back
   with its words. Ctrl+Z, Ctrl+Y step through it. A narrow and a wide window: no empty column in the boxes.
8. **Board page** (lane B). The `📽️` badge and its spoken label; no red "No answer"; "Make it a… › 📽️ Just slides"
   from Standard and from Everyone wagers, and Standard from Just slides, each one step, one tick in the menu.
9. **An older combination in the editor** (lane B): the Type box says ⭐ Daily Double; line 6 and its button; the
   button brings the Answer tab back; in another game, the Type box to 🎡 Wheel shows toast 8.

**Existing files:** `tests/e2e/stageitems.mjs:106` builds a tile with `noAnswer: true`: it is a Just slides tile now
and has no phones; its steps must pass, and its comments are reworded. `hosting.mjs:507` ("is answering and has no
points for this clue yet") is on a standard tile: unchanged. If E6 landed, its list of looks (R4 `:1086-1087`) reads
"a Just slides tile" for "a No answer tile".

### T.7 Docs and changelog

`docs/SPEC.md`: `:170` (the field's comment), `:472-475` (the tick's paragraph becomes the Type's), `:1970-1974`
(play: the buzzers, the Done check, R's words), `:2747` (the decisions table: "Just slides | A Type in the editor,
stored as a Standard tile with `Clue.noAnswer`, so an older app still plays it. A tile ticked No answer on another
type before keeps both."). `docs/GAMES-MAKER-SPEC.md` and `docs/making-games.md`, `docs/hosting.md`,
`docs/keyboard-shortcuts.md` where they name the tick or U.

`CHANGELOG.md`, under `## Unreleased`. Every push is a release, and lane A's steps may be released before the Type is
in the editor (step 7), so **lane A's lines say "a tile ticked No answer"**; step 7's line then says what those tiles
are called from now on.

- Step 2, **Fixed:** "A Daily Double or a partner clue placed at random never lands on a tile ticked No answer."
- Steps 3 and 4, **Fixed:** "A tile ticked No answer no longer shows an Answer in the host's info box, 'Answer
  hidden' in the host panel, or its unused answer slide in Find. The checklist no longer offers to copy that unused
  answer onto a 🤫 card, and calls an empty one 'a tile with nothing on its slide', not 'a clue with no question'."
- Step 5, **Changed:** "On a tile ticked No answer the phone buzzers stay off until you press U, whatever Buzzers
  open says. Until then 1–9 only picks a player, and 0 lets go of the pick without opening them."
- Step 6, **Changed:** "▦ Done ▶ board on a tile ticked No answer asks about a picked player with no points only
  when there are points to give."
- Step 7, **Changed:** "Just slides is a Type now (the Type box and Make it a…), in place of the No answer tick: its
  editor has no Answer tab or box, and a line says Next goes back to the board. Tiles ticked No answer are Just
  slides tiles; one that is also a Daily Double, a partner clue or a wheel or dice tile stays as it is, and its
  editor says so. The board page no longer shows a red No answer on one."

### T.8 Build steps

Each is a commit, with its changelog line where it has one. Lane A builds 1 to 6, lane B 7 and 8.

1. **Model and ops.** `isJustSlides`, the field's comment, the repair line, `setClueType`'s `slides`. Its unit
   tests. *No changelog line: nothing shows.*
2. **Placement.** `mayLand`, `partnerSpot`, `room`, the fixture board. E2E section 6. *Its Fixed line.*
3. **The quiet readers** (every lane A row of T.4's table not named in a later step). The answer key's tag; Find
   (the kept slide skipped, the "› Slide" places); `coveredItems`' `kept` mark, `refs.ts`'s words and `allSlides`'
   words; the checklist's four (`validate.ts:407`, `:745`, `:748`, `answerCardAt`); text import. Their unit tests. (Until step 7 a tile's own words in the show and on the sheet may already say "📽️ Just slides" while the
   editor still has the tick: true of the tile, and a few commits apart.)
4. **The show's words.** R, `clueSay` and `keyLink`, the host's info box (its Answer, and a card's "shows the
   answer" mark), the board mark, the four "reveal the answer" lines. E2E sections 1, 2, 5. *The Fixed line of steps 3 and 4.*
5. **Buzzers.** `buzzWaitsForU`, the open, the pick, `passAsk`, U letting the pick go, 0 and ↺ Reset shut until U,
   the row's words, the keys list. Unit tests, e2e section 3. *Its Changed line.*
6. **Done's check.** `scoreItems`, `judgeItems`, the line's words. Unit tests, e2e sections 1 and 4. *Its Changed
   line.*
7. **The editor** (lane B; needs step 1 in `main`, and is pushed only once step 5 is, because line 3 promises the
   buzzers' rule). The Type box, `KINDS` and `makeKind`, the tick removed, the strip (`plain`, `lastTab`),
   `QuestionQuick`'s `plain`, the lines (by `settings.buzzer`) and toasts, the Value box's tooltip, the
   older combination's button, the board page, and T.4's editor rows: the card bar's `answer`, `ChoicesEditor`'s
   `start()`, the Show / Hide picker (`ActionListEditor.svelte`), the history's crumb. E2E sections 7 to 9. *Its
   Changed line.*
8. **A copied question** (lane B): `questioncopy.ts`'s three cases and their notes. Unit tests. *No changelog line:
   the notes say it.*

**Never ship alone:** step 7 before step 5 (the editor's line would promise what the show does not do); step 7's
strip without the `lastTab` fix (a Just slides tile's cards could not be reached by keys).

---

## Area G. A picture that gives a token

### G.1 Today

- A picture on a tile's slide cannot be a token or be "taken". A cover holds a look, a label, a colour and Ranked,
  nothing else (`model.ts:97-105`). The role that names a token and a count is RPG's pile (`el.role`), given by
  `pickUp` (`src/play/rpg/hostops.ts:1020-1067`).
- "Any of them or none" has no single act. The tile's 🎁 Reward gives its whole list, only on a ✔ Right. A token by
  hand is the plate chip's ＋ 1, or the Players window's "＋ Token…", which lists every token in the game on stream.
- In one window nothing tells the host what is under a card. With the audience window open the host's own stage
  shows a covered picture faded (`model.ts:75-78`).
- Esc puts a tile back unplayed unless its answer is up or points were given (`Play.svelte:4093`), so a tile that
  only handed out tokens goes back on the board by reflex.
- The answer key prints each question slide's words and nothing about covered items (`question()`,
  `answerkey.ts:55-59`).

### G.2 The concept and its words

**The concept: a thing on a slide that gives tokens to the player the host picks.** Today that is RPG's token pile.
It becomes the same thing on a tile's slides: the same two facts (which token, how many), the same give (as many as
fit, one undo step, quiet words for a 🔒 token), one shared runner. What stays apart on purpose: the tile's 🎁 Reward
("all of it, with a Right"), ranked covers (points), and RPG objects (only the pile's facts and runner are shared).

| Question | Decision |
| --- | --- |
| The saved field | `gives?: { token: Id; qty?: number }` on a slide item. Its own field, never the RPG `role` |
| Which items | A picture (`image`) or a text box (`text`) |
| Which slides | **Any tile's question slides** (the first and the extra ones), whatever the tile's Type, except an Everyone wagers tile. Not the answer slide, a card, the Final, the tiebreaker, a slides round, a button's question, an RPG screen, the board's pictures, the stage's own items |
| Elsewhere | The field stays on the item and does nothing. No paste strips it, but one onto the stage in a show |
| The Give group | Beside "🙈 Hidden here": "Give Ann: [Mario] [Peach]". Lists only prizes viewers can see now: drawn for them, not under a cover, not behind the tile's own wheel or dice |
| Who receives | The first selected player; else the one player marked right on this visit; else whoever picked the tile; else nobody (buttons greyed). The middle step is this spec's (see "Who receives" and the questions at the end) |
| One press | Gives all of it that the player can carry, as a pile does. One undo step. A double-click is one press (the panel's click guard) |
| One-of-a-kind, held by someone else | The existing move question in the panel's strip: "Bob has Mario: move to Ann?" |
| A given prize | The picture stays as it is (answer 3). The group shows "✓ Mario to Ann". Pressing that takes it back: to nobody, or to the player it was moved from |
| The record | `Session.prizes`, by the item's id. A part of the undo list |
| Esc after a give | Closes the tile as played |
| ↩ Put back after a give | Still allowed: a prize cannot be given twice |

**Why any tile, and not Just slides tiles only.** Play then needs no Type test (the group reads "the open tile's
question slide on stage"); a change of Type, or Start's random Daily Double, strands nothing; covers already work
this way (`ClueEditor.svelte:970`, no Type test); and a question that also holds a prize, or a dare on a Standard
tile, comes with nothing added. **This area never reads the Type, `noAnswer` or `hideValue`.**

**The editor: the switch.** A new prop `gives?: boolean` on `SlideEditor.svelte` (beside `coverable`, `:121`,
`:183`), handed to `Inspector.svelte` (its mount, `:1690-1698`). It cannot ride `coverable`, which is on for the
answer slide, the Final, the tiebreaker and a slides round too. Only the tile's home turns it on, only while a
question slide is the open tab, and not on an Everyone wagers tile:

- **If E6 landed:** one new row in R4 E.2's table (`:936-946`): `gives` | Tile: on its question slides unless
  `isWagerTile(clue)` | Final, Tiebreaker, Button: no.
- **If not:** on `ClueEditor.svelte`'s own mount (`:966-987`): `gives={shown === 'q' && !isWagerTile(clue)}`.

On a Just slides tile every tab but a card's is a question slide (`shown === 'q'`), so the switch is on for all of
its "Slide n" tabs. The editor inside a show (`LiveItemsEditor.svelte`) never passes it.

**The editor: the 💠 Prize section,** in `Inspector.svelte`, a section of its own right after "🙈 Hidden in play"
(`:662-696`): a prize may sit in plain sight. Shown when `gives` is on and the item is a picture or a text box.

**Its heading is "Prize", not "Gives".** The tile's head already has a button that reads `🎁 Gives…` while the tile
has no reward (`ClueEditor.svelte:758-779`, `data-clue-reward`): what a ✔ Right also gives, all of it, and named on
the board tile before it opens. Two controls called Gives in one window, doing different things, would send a maker
who wants "any of these, or none" to the wrong one. The picture's section takes the owner's own word (answer 2:
"one press per prize"); the saved field keeps its name, `gives`. Each control points at the other:

| Where | Words |
| --- | --- |
| Heading | `💠 Prize` |
| The select (`aria-label="Prize"`) | `Not a prize` · each player token by `tokenHeading(f)` · `＋ New token from this picture…` (a picture only) |
| A link to a token that is gone | `⚠ Deleted token — pick another` |
| A link to a stat | `⚠ Not a token — pick another` |
| A link to the game's or an opponent's token | `⚠ Not a player’s token — pick another` |
| The count (`NumField`, min 1; not shown for a one-of-a-kind token) | `How many` |
| Under it, small | `In play you hand it out yourself: the host panel gets a Give button for it once viewers can see it. Nothing says what it is before that.` |
| Under that, small, while the tile's 🎁 button is shown (`rewardsOn`) | `For tokens that come with a ✔ Right, use 🎁 in the tile’s head.` |
| No tokens yet, on a text box | `Add a token in 💠 Tokens & stats first, or use 💠 Tokens ▾ above the slide.` |
| The 🎁 button's tooltip (`ClueEditor.svelte:771`), its last sentence, new | ` A picture you hand out yourself in play is a 💠 Prize, in that picture’s settings.` |

The 🎁 button's label is not changed (it is every tile's, and tests read it); only its tooltip gains the sentence.

- The token list is `playerTokens(game)` (`toolset.ts:80`). The three ⚠ options are the ones `ObjectPanel.svelte`
  shows for a pile (`:230-240`), word for word.
- Each change is one History step. `src/lib/historylabel.ts` gets words for the new keys (`gives: 'what it gives'`),
  so History never prints a raw key.

**"＋ New token from this picture…"** opens a small box in the section, in place of the count:

| Where | Words |
| --- | --- |
| The box's label | `New token’s name` |
| The box | **empty**, no placeholder, focused |
| Buttons | `＋ Make token` (greyed while the box is empty) · `Cancel` |
| Under it, small | `One of a kind, on the plates, with this picture. Change that in 💠 Tokens & stats.` |
| Toast when the name is a token already | `“Mario” is a token already: this picture gives it now` |

- Enter makes it, Esc cancels and puts the select back. **Empty, always:** the token's name reaches the plates on
  stream, and a file's name must never get there by a reflex Enter.
- One History step ("Added token “Mario” from a picture"), by `newPrizeToken(game, name, media?)`:
  `{ ...newStatField(name), min: 0, audience: 'sheet', onPlates: true, unique: true, icon: <media>, color: <next colour> }`
  (no `icon` when no `media` is passed: the add button's case, below), then `el.gives = { token: f.id }`. `<media>`
  is `el.editedMedia ?? el.media`. `<next colour>` is `freshToken`'s rule (`StatsItemsEditor.svelte:102`), lifted into
  `toolset.ts` as `nextTokenColor(game)` and used from both. **One maker of prize tokens:** both ways of making one
  from a tile's slide go through it, so both give a token that is on the plates, one of a kind and coloured.
- **A name this game already has** (a player token, trimmed, without case): no second token; the picture is linked to
  that one and the toast says so (the line R4 R.9 holds for imports).

**What the maker sees on the slide.** Answer 5's complaint was a setting with no effect on the editor, so a linked
item wears a badge in the editor, beside the 🙈 one: `SlideView.svelte` gains an optional prop
`givesLabel?: (el) => string | undefined`, drawn only in `mode === 'edit'` as `<span class="gives-badge">`, passed
only by the slide editor while `gives` is on. Words: `💠 Mario`, `💠 3 🎟 Tickets`
(`tokenWords(f, qty, HOST_VIEWER)`), `💠 ⚠` when the token is gone. **Never in play, in either window** (answer 3).

**The 💠 Tokens ▾ add button** (answer 1's first helper). RPG's button is a `tools` snippet of `ScreenEditor.svelte`
(`:164-170`, with `pileMenu` `:140-156`, `pileObject` `:37-44`, `newTokenHere` `:86-96`). **Lift, do not copy:**

- New `src/editor/TokensAdd.svelte`: the button and its menu. Props: `add` (the slide editor's), `make: (f:
  StatField) => SlideElement`, `onnew: () => void` (what "＋ Add new token…" does: the mount's own), and its words
  (`title`, `hint`).
- New `tokenItem(f)` in `src/editor/tokenitem.ts`: `pileObject`'s body without the role (the token's picture at
  200×200, else its emoji and name as text; `el.name = f.name`).
- `ScreenEditor` mounts it with `make = (f) => ({ ...tokenItem(f), role: { class: 'item', item: f.id, qty: 1 } })`,
  `onnew` = its own `newTokenHere` (`:86-96`) and its own words, **unchanged to the letter**.
- The tile's home passes the same component as the slide editor's `tools` snippet, only while `gives` is on, with
  `make = (f) => ({ ...tokenItem(f), gives: { token: f.id } })` and its own `onnew`, below.

**A new token made here is not RPG's "Token N".** RPG's `newTokenHere` makes `{ …, audience: 'sheet', price: 1 }`:
no `onPlates`, no colour, a shop price, named "Token 3"; with no picture, `pileObject` then places the words
"💠 Token 3" as plain text. On a tile that would be wrong three ways: the chip G.4 and 4.1 promise would never show
on a plate; a token made by the section's "New token from this picture…" would be a different kind of token from
one made by the button beside it; and the words on the slide would stay "Token 3" after the maker renamed the token
(a text box is text: it does not follow a rename). So on a tile:

- "＋ Add new token…" opens the same small name box as "New token from this picture…", under the button: label `New
  token’s name`, **empty**, focused, `＋ Make token` (greyed while empty) · `Cancel`, Enter and Esc as there, the same
  "is a token already" toast (the existing token's item is placed).
- It makes the token by `newPrizeToken(game, name)` (on the plates, one of a kind, the next colour; no picture) and
  places `tokenItem(f)` with `gives`: the words `💠 Mario` as a text box. One History step.
- Under the box, small: `One of a kind, on the plates. Its picture and the rest: 💠 Tokens & stats.`
- **Words placed for a token with no picture are ordinary text.** A later rename of the token changes the editor's
  💠 badge, the Give button and the answer key at once, and not the words typed on the slide. The Prize section says
  so while the item is a text box that gives: `These words are yours: they don’t change if the token is renamed.`

| Where | Words on a tile's slide |
| --- | --- |
| Button | `💠 Tokens ▾` |
| Its tooltip | `Put a token’s picture on this slide as a 💠 Prize: you hand it out in play` |
| Menu, with tokens | each by `tokenHeading(f)`, a line, `＋ Add new token…` (hint `Name it, and it goes onto this slide as a prize`) |
| Menu, with none | heading `No tokens yet`, `＋ Add new token…` (the same hint), `💠 Go to Tokens & stats` |
| History step for a new one | `Added token “Mario” and its prize on this slide` |

**Layout:** the tile editor's toolbar gains a button while a question slide is open. If it no longer fits, the
toolbar wraps; the slide does not shrink.

**The host panel: the Give group.** A new `src/play/host/GiveRow.svelte`, mounted right after `<CoverRow>`
(`HostPanel.svelte:1869`). The two sit in one wrapping line: side by side when they fit, the Give group on its own
line when they do not. With prizes and no covers the Give group is alone; with neither, nothing is drawn. It is a
group of the row the panel already has under the media row: no new window, tab, box or setting.

*What it lists* (`prizesHere(game, session, { live, shownFor })` in `src/lib/prizes.ts`). The one test is **"viewers
can see this picture now"**; the panel is on stream, so a prize named a moment early is a secret told. A prize is
listed when all hold:

1. A tile is open and its answer is not up (`session.phase === 'clue'`, `!session.revealed`), and no question pop-up
   is on top (`askedUp`). The slide is `roundSlideOnStage` (`stageitems.ts:90`), which is already nothing at a Daily
   Double's splash and a partner clue's pick.
2. **The tile's own wheel or dice is not up.** `roundSlideOnStage` has no test for it: on a 🎡 or 🎲 tile with a
   question it returns the question slide while the tool is still on stage, and viewers see nothing of that slide
   until the tool closes (`AudienceView.svelte:1074`: `waiting = tileToolUp(live, info.clue) && !session.revealed`).
   So `prizesHere` takes `live` and returns nothing while `tileToolUp(live, clue)` (`live.ts:373`). Without this a
   prize in plain sight, or one uncovered on an earlier visit, would read "Give Ann: [Mario]" beside a spinning
   wheel. **Nor is anything else over the stage** (`live.overlay`, `live.cover`): what took that wheel's place (a
   slice's pop-up or shop, dice rolled over it), a tool opened by hand, the scores, the Be right back card.
3. The item has `gives`, and its token is a player's own number token as the show has it (`tokenOf`).
4. **It is not still covered:** `!hiddenNow(session, { kind: 'item', el })`. One the host covered again leaves the
   group. (`hiddenIn` says false for every item with no cover, so this alone is not "viewers see it": rule 5.)
5. **It is drawn for viewers at all, and has come in:**
   - not `el.secret` (`SlideView.svelte:51-53` never draws a secret item for viewers; a tile's slide can hold one,
     since `pasteItems` drops only `behind` and `clickThrough`, `SlideEditor.svelte:1159`);
   - `el.opacity > 0`;
   - **an entrance that comes in late** (its Delay above 2 s, the line `seenAtOnce` draws for the phones,
     `buzz.ts:319`): listed only once `shownFor(el)` is at least its delay plus its duration. `shownFor` is the
     caller's: `GiveRow` notes, for each item, when its entrance began on the stage, and ticks once a second while any
     prize is waiting (`prizeClock`). It begins as the slide comes up, the item's card or blur included; as it is
     uncovered for one hidden outright or a text box that types its letters. The stage plays it again each time the
     slide comes up (another slide and back, the answer shown and hidden, the tile reopened), so the clock starts
     again then, as a reload starts it; something over the stage does not start it again. A delay of 2 s or less is listed at once: the picture is on its way in.

   Rules 4 and 5 together are `seenAtOnce(el)` and not hidden, with the late entrance let in when it has arrived.
   `prizes.ts` imports `seenAtOnce` from `buzz.ts`, as `CardSend.svelte:272` does for a card's words, so the
   phones' rule and the panel's are one function (the builder checks the import makes no circle; if it does, the
   one-line function moves to `src/lib/hidden.ts` and both import it from there).

Order: the slide's own item order, as the Hidden here row's. A prize on another slide of the tile is listed when that
slide is on stage. The stage's own items are never asked.

*Who receives* (`prizeReceiver(session, selected)`), in order:

1. the first id in `selected` that is a player in the game;
2. **else the one player marked right on this visit:** exactly one player with a counted ✔ on this tile since it
   opened (`clueMarks(session, clue.id, session.clueAt)`, `session.ts:907`: `right`), still in the game. Two or more
   marked right (a ✍ tile), or none: this step gives nobody;
3. else `whoPickedTile(session)` (`picker.ts:77-82`: a Daily Double's player, a partner clue's picker, else the
   tile's own note) if still in the game;
4. else nobody.

The name shows before any press. With Teams a seat is a team, so the group reads "Give Red Team:".

**Why step 2,** which answer 2 does not have ("the selected player or else whoever picked the tile"). Every ✔ or ✘
ends by clearing the selection (`award()`'s last line, (A) `Play.svelte:1779`: `selected = next ? [next] : still ?
[still] : []`). So on a question that also holds a prize: Ann picks the tile, Bob buzzes and answers, the group
reads "Give Bob: [Mario]", the host presses Enter (✔ Right Bob), and without step 2 the same button now reads "Give
Ann: [Mario]": the next press hands Bob's prize to Ann. Picking Bob again by number is worse with phone buzzers (it
runs `buzzTake`, so phones show him answering again; letting go arms them). With step 2 the group keeps reading
"Give Bob:". It never fires on a tile where nobody was marked right, so the owner's prize tiles go by answer 2 to the
letter. A ↶ of the ✔ takes step 2 away with it. Named in 6.2 and put to the owner at the end.

| Thing | Words | Hooks |
| --- | --- | --- |
| The group | `role="group"`, `aria-label="Give"` | `data-give-row` |
| Its label, with a receiver | `Give Ann:` (the name cut with … when long; whole in its tooltip) | |
| Its label, with none | `Give:` then, small, `pick who gets it (1–4)`; on a touch screen `tap who gets it` | |
| A prize's button | `Mario` · `2 🎟 Tickets` (`tokenWords(f, left, viewer, to)`) | `data-give="<item id>"` |
| Its `aria-label` | `Give Mario to Ann` | |
| Its tooltip | `Give it to Ann (Ctrl+Z takes it back)` | |
| Greyed, no receiver: tooltip | `Pick who gets it first (1–4)` | |
| A given prize | `✓ Mario to Ann` · `✓ 2 🎟 Tickets to Ann` | `data-given="<item id>"` |
| Its `aria-label` and tooltip | `Take Mario back from Ann` · `Given. Press to take it back from Ann` | |
| Given to a player who has left: greyed, tooltip | `Ann is out of the game` | |

"to", not an arrow: the owner's words in answer 3 are "Mario to Ann".

*One press* (`givePrize(game, session, el, to, { viewer, live })`), in order:

1. The token is gone or not a player's: nothing (the button was not there).
2. `left` = `qty` (1 for a one-of-a-kind token) less what its record says was given of **this** token. 0: nothing.
3. **A one-of-a-kind token another player in the game holds:** `uniqueOffer` (`tokens.ts:140-149`) answers. Return
   it; the group raises the strip's question (below).
4. `pileFits(...)`: a refusal in words, as a toast. "Bob has Mario: not given" for a holder who has left the game
   (`uniqueSkip`, `toolset.ts:376-381`); "Ann can’t carry any more Tickets (at most 5)" (`fullWords`,
   `tokens.ts:123-127`).
5. `pileStep(...)`: one logged step that adds the tokens and pushes `{ clue, to, token, n: fits, at }` onto
   `session.prizes[el.id]`. It plays the pick-up sound.

**One double-click is one press.** A given prize takes the place of its button, so the second click of a
double-click (or a double tap) would land on "✓ Mario to Ann" and take the prize straight back: two steps, no token,
a chip that blinks on and off a plate on stream, and a host who believes it was given. The panel has a guard for
exactly this (`src/play/host/guard.ts`: "a click can redraw what's under the pointer… the rest of that double-click
is dropped"; a slow second click on the same spot within a second too, with `redraw`). `GiveRow` takes the panel's
guard (`panelGuard()`, `slots.svelte.ts:123`, as `PartnerControls.svelte:207-211` does) and both buttons go through
it: `guard.press(`give:${el.id}`, e.detail, { x: e.clientX, y: e.clientY, redraw: true })` for a prize's button,
`given:${el.id}:${at}` for a ✓, and the act runs only on `'go'`. The two are different controls to the guard, which
is what makes it drop the second click.

No toast on success: the group says it, and a screen reader hears the step's words. **All it can carry, as a pile:**
a prize of 3 Tickets pressed for a player with room for 2 gives 2; the button stays, reading "1 🎟 Ticket", beside
"✓ 2 🎟 Tickets to Ann". Pressing none is "none": nothing ever asks about prizes not given.

*The step's words* (Undo, Redo, "Last:", History):

| Case | Text (two windows) | Quiet (one window), only when the token is 🔒 |
| --- | --- | --- |
| Given | `Mario to Ann` · `2 🎟 Tickets to Ann` | `A token to Ann` · `Some tokens to Ann` |
| Only part fits | `2 🎟 Tickets to Ann (the most they can carry): 1 left` | `Some tokens to Ann` |
| Moved from another player | `Mario to Ann, from Bob` | `A token to Ann` |
| Taken back | `Mario back from Ann` | `A token back from Ann` |
| Taken back, after a move | `Mario back to Bob, from Ann` | `A token back from Ann` |

🔒 is decided as the pile decides it, by the token as the game has it
(`!statSeenBy(authored(f), PANEL_VIEWER, to)`, `hostops.ts:1048-1051`), so words kept in the log stay safe if the
token is hidden again later. A masked move never says who it came from. These are host steps, not score rows: they
are in the undo history, not in the 📜 Log's list of points. **They make no score event, so a give never shows a
hidden value** (area H).

*A one-of-a-kind token someone else holds.* A Give press is the host's own press, like ＋ 1 on a chip, which already
asks "Bob has Mario: move to Ann?" in the panel's strip (`tokenQuestion`'s `'move'`, `hostops.ts:1609`; `askToken`,
`Play.svelte:5024`). `TokenAskReq`'s `'move'` (`hostops.ts:1423`) gains an optional `prize?: { item: Id; clue: Id }`;
with it, the question's yes runs `movePrize(...)`: one logged step that calls `moveToken` and writes the record,
**with who it came from** (`from: <the holder's id>`). Without it, exactly today's line. `HostPanel` gains a prop `onasktoken` (Play's `askToken`), handed to `GiveRow`. In
one window the question is the existing masked one: "Someone else has 🔒 Token 1: move it to Ann?". A Shift+click with
the mouse (never a key: `detail` 0 always asks) skips the question and moves it at once, as its yes would
(`givePrize`'s `move`, from `givePress`).

*Taking one give back.* The last thing done: Ctrl+Z (the token and the record go back together). Any one, later:
press its "✓ Mario to Ann" (`takePrizeBack`): one logged step that takes back as many as that player still holds, up
to what was given, and removes the entry; the prize is on offer again. If they hold none of it any more, the entry
still goes and a toast says `Ann no longer has it: nothing taken back`. This mirrors the Hidden here row, where a
second press hides a shown card again.

**A give that was a move goes back to the player it came from.** The entry holds `from` (below). When it does, and
that player is still in the game, and the receiver still holds the token, `takePrizeBack` moves it back to them
(`moveToken`) in the same step: "Mario back to Bob, from Cy", and the ✓'s tooltip reads `Given. Press to give it
back to Bob` (for a 🔒 token in one window it keeps the plain tooltip and the quiet words: a masked move never says
who it came from). So a ✓ pressed and a Ctrl+Z end the same way, and a slip (the wrong player picked for a prize someone
already held) cannot quietly cost Bob his Mario. If Bob has left the game it goes to nobody, as a plain take-back.
Bob's own earlier "✓ Mario to Bob", on the tile he won it from, is left as it is while Cy holds it: it says what was
given then; pressed, it says "Bob no longer has it: nothing taken back".

*Many prizes, a narrow panel.* The group wraps button by button, as `.covers` does (`CoverRow.svelte:51-59`; share
that style, do not copy it). A given prize takes the place of its button, so the group never grows as prizes are
handed out (and so the click guard above). On a touch screen each button is at least 32 px high and wide. With the controls hidden (⛶ Stage only)
there is no Give control, and it is not added to the stage's menu (`docs/SPEC.md` §6.2, "No action shows twice"). No
key gives a prize; Q still shows the next hidden thing.

**What is shared with the RPG pile, not copied.** Two small pieces are lifted out of the middle of `pickUp` into
`src/lib/tokens.ts`, beside `giveToken` and `moveToken`:

```ts
/** How many of a pile of `amount` of token `f` a player can take now, or why none. */
export function pileFits(game, session, f, amount, playerId, viewer): { fits: number } | { why: string }
//   = hostops.ts:1033-1037: uniqueSkip, then min(amount, tokenRoom), then fullWords when none fits.

/** Hand over `fits` of token `f` as one step: the tokens, then `left()` for the pile's own record. */
export function pileStep(game, session, playerId, f, fits, words: [text: string, quiet?: string], left: () => void, live?: Live): void
//   = hostops.ts:1052-1064: logged(…, addStat(…, 'transfer'), left()), then blip('pickUp').
```

`pickUp` keeps everything that is its own (the object's name, a hidden object's words, a pile that gives nothing, a
token made up from the object's name, its sentences) and calls the two pieces. **Its words do not change:**
`src/play/rpg/hostops.test.ts`'s pile tests (`:589-632`, and the "not given" ones) must pass with no edit.
`givePrize` calls the same two with its own words and its own `left`. They go in `src/lib/`, not `src/play/`:
`hostops.ts` must reach `movePrize`, and `stageops.ts` already imports `hostops.ts`, so prize code under
`src/play/host/` would make a circle. The sound's line in 🔊 Sounds ("RPG: a player picks something up",
`sounds.ts:28`) becomes `A player picks something up, or is handed a prize`.

**Esc, Put back, and a played tile.**

- **Esc.** New `prizeGivenHere(session, clueId)`: some entry has this `clue` and `at >= (session.clueAt ?? 0)`.
  `escClue` (`Play.svelte:4093`) and `escIsDone` (`:5889`) each gain `|| prizeGivenHere(session, id)`. After a give
  on this visit, Esc is ▦ Done, with today's toast ("… used up · Ctrl+Z or ↶ Reopen opens it again", the tile named
  as area H says). "This visit" matters for a prize wall: opened a second time with nothing taken, Esc still puts it
  back. ↶ Reopen "as it was" brings back the tile's `clueAt`, so gives from before the close still count.
- **↩ Put back is not greyed after a give.** `clueScored` (`session.ts:895-897`) is not touched, and its readers
  stay as they are (`HostPanel.svelte:929`, `Play.svelte:5645`, `partner.svelte.ts:752`). Put back is blocked after
  points because the tile "would let it be scored twice"; a prize cannot be given twice, since its record outlives
  the visit. Leaving Put back free is what makes a prize wall work: open, give one, ↩ Put back, and the tile stays
  on the board with that prize taken.
- **Taken stays taken,** however the tile comes back (↶ Reopen, Ctrl+Z, ↩ Put back on the board, the tile's menu),
  as covers stay uncovered.
- **The played tile's menu** (`tileMenu`, `Play.svelte:4139-4149`): under its points line, one more heading when
  anything was given from the tile: `Mario to Ann, Peach to Bob` (at most three, then `and 2 more`). In one window a
  🔒 token reads `a token to Ann`. The points line keeps its words, "No points given" included: it is still true.
  Round 4's W step 3 edits the same lines for a wager tile; merge by hand.
- "↶ Take them back" in the strip stays about points only.

**Done's check: a player given a prize is not asked about.** The review's rule ("The Done check drops 'is answering
and has no points' for a player who was given a prize"), which the owner's "build it" covers. New
`prizeGivenTo(session, clueId, playerId)`: some entry has this `clue`, this `to` and `at >= (session.clueAt ?? 0)`.
In `scoreItems` ((A) `goon.ts`, the "picked" items, `:809-830` in `main`), the picked players are first filtered:
one with `prizeGivenTo` is left out; if none is left, there is no item. On any tile, as the review wrote it.

- Why it matters: the maker picks 📽️ Just slides on a $400 tile and leaves the value. The host presses 3 for Cy,
  gives Cy Mario, presses N. Without this the check asks "Cy is picked and has no points for this tile yet" with
  Enter as ✔ Right +$400, at every give to a player picked by number; one reflex Enter adds points nobody meant.
- A player picked and given **nothing** is still asked about when the tile has a value (area T, answer 6).
- A prize taken back (its ✓, or Ctrl+Z) removes the entry, so the question is back.
- On a tile with an answer too: Bob answers, is handed the prize and never judged, and Done does not ask. Accepted
  with the rule: the host gave Bob something on this tile on purpose, and ✔ Right is still one key away.
- It reads `session.prizes` through `prizes.ts`; it makes no score event and shows no hidden value.

**The answer key** (answer 1's second helper). In `answerkey.ts`, `question()` (`:55-59`) prints each question
slide's words. After each slide's words it adds a line per covered item and per prize, by a new
`cardLines(slide, game)`:

| Item | Line |
| --- | --- |
| Under a card, gives a token | `Card 3: gives Mario` · `Card 3: gives 2 🎟 Tickets` |
| Under a card, no token | `Card 4: cat.png` (its layer name, else its words, else its file's name: `layerLabel`) |
| Blurred or gone | `Card 5 (blurred): gives Peach` · `Card 6 (gone): dog.png` |
| In plain sight, gives a token | `In plain sight: luigi.png gives Luigi` |
| Its token is gone | `Card 3: gives a token that no longer exists` |

The card's name is what viewers see: its own words, else its number among the slide's covered items (`coverLabel`,
`stageitems.ts:267`). The sheet is off stream, so it names 🔒 tokens and files in full. "gives" lines are printed for
a tile only (not Empty, not Everyone wagers). The covered-item lines come with every Question cell that uses
`question()`: tiles, Finals, the tiebreaker, and round 4's K sections. Every word goes through `cell` / `esc`.

**The checklist.** New `prizeProblems(game, round, name, tab)` in `validate.ts`, called right after
`rewardProblems` and shaped like it. It walks each non-empty tile's question slides, skipping an Everyone wagers
tile. Two lines a board at most:

| Level | Words |
| --- | --- |
| warn | `Round 1: 1 picture gives nothing (that token no longer exists): pick another under 💠 Prize` · `Round 1: 3 pictures give nothing (…)` |
| info | `Round 1: 2 pictures give a 🔒 token viewers don’t see: handed over quietly (the host panel says "a token")` |

The reasons in the brackets are the reward line's own: `that token no longer exists`, `that’s a stat, not a token`,
`that token isn’t each player’s own`. `place` goes to the first one: the tile, `side: 'q'`, its slide and the item.
On stream before the game the text names only the round, as the reward lines do.

**Deleting or renaming a token.** The link is by id, so a rename shows everywhere at once. Delete (`removeField`,
`StatsItemsEditor.svelte:128`): inside the same step, after the pile sweep, `dropGivesOf(game, f.id)` deletes
`gives` on **every** slide of the game where it names the token (`allSlides(game, { empty: true })`; the builder
checks it reaches the tiebreaker and buttons' questions, and adds what is missing), and the note gains
` · 2 pictures no longer give it`. A token made a stat, or made the game's: the link stays, the Inspector shows its
⚠ option, the group leaves it out, the checklist says so.

### G.3 Model and repair

**The game.** `src/lib/model.ts`, in `ElementBase` after `cover` (`:79`):

```ts
/**
 * What it hands a player in play (a tile's question slides only: elsewhere it is kept and does nothing): which token,
 * and how many (left out: 1; a one-of-a-kind token: always 1). The host presses its button in the panel's Give group.
 */
gives?: Gives;

export interface Gives { token: Id; qty?: number }
```

- **Not the RPG role.** An RPG pile pasted onto a tile's slide keeps its `role` today (`SlideEditor.svelte:1168`
  drops only `behind` and `clickThrough`), so old games may hold sleeping piles there. Reading `role` on tile slides
  would wake them.
- **Repair,** a new `repairGives(el)` called from `repairElement` (`model.ts:3152-3163`, after `repairCover`): not an
  object, or `token` not a non-empty string: delete; the item is not `image` or `text`: delete; `qty` is
  `Math.max(1, Math.round(Number(qty)) || 1)`, and 1 is left out. It does **not** check that the token exists: that
  is the checklist's to say, as a pile's is.

**The show.** `Session`, beside `reveals` (`model.ts:1631`):

```ts
/** Prizes handed out from tiles' slides this show (prizes.ts), by the item's id, oldest first. */
prizes?: Record<Id, PrizeGiven[]>;

export interface PrizeGiven { clue: Id; to: Id; token: Id; n: number; at: number; from?: Id }
```

- `clue`: the tile it was on. `at`: `Date.now()`, compared with `session.clueAt` (`model.ts:1563`) to tell this visit
  from an earlier one. `from`: the player a one-of-a-kind token was moved from (`movePrize` only), so taking the give
  back can return it.
- **The name must not be `granted`:** that is a legacy field `migrateSession` folds into token counts and deletes
  (`model.ts:1614`, `session.ts:2500-2502`).
- **Repair** (`repairPrizes`, called beside `repairTokenParts`, `session.ts:2729`): keep only entries with string
  `clue`, `to`, `token`, a whole `n` of 1 or more and a number `at`; a `from` that is not a string is deleted; drop
  empty lists; drop the field when empty.
- **Undo.** `'prizes'` joins `PARTS` (`toolset.ts:1033`), so `capture` and `restore` keep it and put it back whole.

**New file `src/lib/prizes.ts`:** `setGives`, `setGivesQty`, `newPrizeToken`, `dropGivesOf`; `prizesHere`,
`prizeLeft`, `prizeReceiver`, `givePrize`, `movePrize`, `takePrizeBack`, `prizeGivenHere`, `prizeGivenTo`,
`prizesSaid`.

No migration. `GAME_VERSION` unchanged.

### G.4 Who sees what

| | What is seen |
| --- | --- |
| **Two windows** | The Give group, the same: it still lists only what viewers see (a prize handed over from under a card would put its chip on a plate before the card turns). The host's own stage shows covered pictures faded, so the host knows what card 3 hides. The audience window draws nothing new for a given prize: the plate's chip appears, with the pick-up sound |
| **One window** | See the table below. The host learns what is under a card when viewers do; before that, from the 🖨 Answer key, in its own window (area T's status line links to it while something is hidden) |
| **Phones** | A handed token is a row on that player's own sheet, as for any token given by hand. No worded line; no change to `src/lib/buzzproto.ts`, `buzzer/src/room.ts` or `buzzer/phone/main.ts` |

**One window, case by case:**

| Risk | What stops it |
| --- | --- |
| What a covered picture gives | A prize is listed only when `hiddenNow` says it is not covered. No button, tooltip, `aria-label` or `data-` holds a token's name before that |
| A prize in plain sight on a 🎡 / 🎲 tile, while the wheel or dice is still up; any prize under another tool, a pop-up, the scores or the Be right back card | Nothing is listed while anything is over the stage ("What it lists", rule 2): viewers do not see the slide |
| A prize that fades in late, is see-through, or is a host-only (secret) item | Not listed until it has come in; never listed while see-through or secret (rule 5). The surprise picture set to appear after 10 s is not named at second 0 |
| Which covered pictures give anything | The Hidden here buttons are unchanged, the same for every card. The Give group's label shows only while at least one prize is listed |
| A 🔒 token's name | The button and the ✓ read `a token` / `some tokens` (`tokenWords` with `panelViewer(!dual)`). A masked prize that has a cover adds its card's words: `a token (3)`, so two can be told apart by what viewers already saw |
| A 🔒 token in steps and toasts | The quiet words above. Refusals use the masked forms the token code already has |
| A file's name | A new token's name is typed into an empty box in the editor. Nothing in the group reads a layer or file name |
| The played tile's menu | Masked as the group is |
| The checklist before the game | Names the round only, never the tile or the card |
| The answer key | Its own window, never drawn in the panel or on the stage (`answerkey.ts:1-4`) |
| The editor | The Prize section, the badge and the add button exist only in the tile's editor, which is not open in a show |

Two masked prizes that never had a cover read the same ("a token", "a token"), in the slide's item order. Accepted:
it needs two 🔒 prizes in plain sight on one slide in one window.

**The guard.** `src/lib/hidden.guard.test.ts`: `FILES` (`:18-34`) gains `src/play/host/GiveRow.svelte` and
`src/lib/prizes.ts`, and its "covers the files it means to" check names both. They ask `hiddenNow`; they never read
`session.reveals`.

**The stage keeps its size.** The group is in the panel's own flow, where the Hidden here row already comes and
goes. The builder measures it: the stage's box is the same before and after the Give group appears, at 1280×720, at
a narrow host window, and on the phone panel sizes `phonepanel.mjs` uses.

### G.5 What is kept

- **Every saved game and show:** no game has the field, no show has the record.
- **Copy, paste, import: the link is on the item and travels with it. It counts only on a tile's question slides.**

  | Move | What happens |
  | --- | --- |
  | A tile copied or duplicated | Every item gets a new id; `gives` rides along (`copyClue`). The copy's prizes are fresh in a show |
  | An item copied to another slide of a tile | Two prizes, each its own |
  | Onto an answer slide, a card, a Final, a slides round | Kept, does nothing, not shown. Back on a tile's question slide it works again |
  | To another game (item, slide, tile, category, round, import) | The token comes along, with its picture; where that game has the same token by name, the link is re-aimed (`holdUsedBy`, `clipboard.svelte.ts:206-215`; `addCopied`; a round: `roundcopy.ts`). Read, not run: a unit test pins it |
  | 📋 Copy question / Paste question (round 4's C) | A tile's prizes arrive on a tile. On a Final or the tiebreaker they sleep |
  | The Type changed, to anything | Kept. On an Everyone wagers tile unused, and back when the Type changes back |
  | Pasted onto the stage in a show | Dropped, for tidiness: `'gives'` joins the keys `pasteItems` deletes (`stageops.ts:125`) |

- **RPG's pile:** its play, its words and its "💠 Tokens ▾" button are unchanged.
- **Kept shows.** ▶ Resume it: the record is saved with the show and repaired on load. Resume with my edits: nothing
  is rebased; an entry whose item is gone still feeds the played tile's menu, which is true; a tile replaced in the
  editor has new item ids, so its prizes are on offer again. A player taken out keeps what they hold; their ✓ is
  greyed. A new show starts with no record.
- **The Done check** changes in one way (G.2 "Done's check"): a player given a prize on this visit is not asked
  about, on any tile. Everything else about it is area T's and today's.

### G.6 Tests

**Unit:**

- `model.test.ts`: `repairGives` keeps a good link; drops a non-object, an empty token, a link on a shape or video;
  rounds `qty`; leaves a link to a missing token alone. A game saved without the field loads the same as before.
- `prizes.test.ts`: `prizesHere` (nothing off a tile, at the answer, under a pop-up, at a Daily Double's splash;
  **nothing on a 🎡 tile and on a 🎲 tile while its own tool is up (`live.toolTile` and the overlay set), a prize in
  plain sight and one uncovered earlier both, and listed once the tool has closed**; a covered prize absent, then
  present once shown, absent again once hidden; one with no cover present from the start; **a `secret` item never; an
  item at opacity 0 never; an entrance with Delay 10 absent at `shownFor` 0 and 9, present at 11 (delay plus
  duration); one with Delay 2 present at once**; a token that is gone, a stat, or the game's absent; the slide's
  order). `prizeReceiver` (first selected; else who picked; a Daily Double's player; a picker who left gives nobody;
  **Ann picked, Bob marked right and nobody selected: Bob; that ✔ undone: Ann; two marked right: Ann; Bob marked
  right on an earlier visit only: Ann**). `prizeGivenTo` (true for that player on this visit, false for another
  player, false on a later visit, false once taken back). `givePrize` (one of a kind, free; a count that
  fits; one that partly fits; at the max: refused, no step; held by a player in the game: the offer, no step; held by
  a player who left: "not given"). The quiet words for a 🔒 token, and that they stay quiet after the token is shown.
  The record and Undo, Redo. `movePrize` (the entry holds `from`). `takePrizeBack` (a plain give: to nobody; **a
  moved one: back to `from`, who holds it again, in one step with the words "Mario back to Bob, from Cy"; `from` has
  left the game: to nobody; the receiver no longer holds it: the toast, nothing moved**). `prizeGivenHere` (true
  after a give on this visit; false on a later visit; true again after ↶ Reopen as it was). `dropGivesOf`.
  `newPrizeToken` (with a picture and without: on the plates, one of a kind, the next colour; an existing name links
  and makes nothing).
- `goon.test.ts`: `scoreItems` with a picked player given a prize on this visit: no item, on a Just slides tile
  worth 400 and on a Standard tile; two picked, one given a prize: the item names the other only; the prize taken
  back: the item again.
- `guard.test.ts` needs no new case (the guard is not changed); `GiveRow`'s own test, `*.svelte.test.ts`: a click
  with `detail: 2` right after a give does not take it back, and a second click on the same spot within a second
  does not either; a click two seconds later does.
- `tokens.test.ts`: `pileFits` and `pileStep` alone. `src/play/rpg/hostops.test.ts`: **unchanged and passing**, plus
  one case: the strip's move question with a prize writes the record in the same step.
- `toolset.test.ts`: a step that changes only `prizes` is kept, undone and redone; a step saved before the part
  existed restores cleanly. `session.test.ts`: `repairPrizes`; a kept show resumes with its record.
- `validate.test.ts`: both lines, singular and plural; nothing for an Empty tile, an Everyone wagers tile, an answer
  slide, a card, a Final; the text names the round and no tile.
- `answerkey.test.ts`: every row of the table; a name with `<` in it escaped; a Final's covered cards listed with no
  "gives".
- `roundcopy.test.ts` (or the clipboard's): a tile with a prize pasted into another game brings its token and its
  picture; into a game with the same token by name, the link points at that game's token and no second one is added.
- `hidden.guard.test.ts` passes with the two files added.
- Editor, `*.svelte.test.ts`: the Prize section shows on a tile's question slide (a Just slides tile's "Slide" tab
  too) and not on its answer slide, a card, a Final or an Everyone wagers tile; its heading is "💠 Prize" and no
  control but the head's 🎁 button reads "Gives"; the three ⚠ options; "New token from this picture…" starts with an
  empty box and a greyed button; the badge's words. `TokensAdd`: the RPG mount makes a pile with a role and no
  `gives`, and its "＋ Add new token…" still makes "Token N" with RPG's fields (`audience: 'sheet'`, `price: 1`, no
  `onPlates`); the tile mount makes an item with `gives` and no role, and its "＋ Add new token…" opens an empty
  name box and makes a token with `onPlates`, `unique` and a colour, placed as the words "💠 Mario".

**Browser:** a new `tests/e2e/prizes.mjs` (`helpers.mjs` only; in `rest` by itself). Lane A writes the show sections
on a game file that has the field; lane B adds the editor section.

- **One window:** open the tile. Before any card is turned, the token's name is nowhere in the page's text or
  attributes (search the whole document). Turn a card: its button appears. Give with nobody selected (goes to who
  picked it); pick another by number and give; the ✓; the plate's chip; Ctrl+Z; the ✓ pressed takes it back.
- **A double-click gives once:** `dblclick` on a prize's button: the chip is on the plate, the ✓ is there, and the
  undo list gained one step, not two.
- **Not before viewers see it:** a 🎡 tile with a prize in plain sight on its question slide: while the wheel is up
  the token's name is nowhere in the document; after Show question ▶ its button is there. A picture set to come in
  after 4 s: no button at once, a button after it has come in.
- **After a ✔:** phone buzzers off for the test; Ann picks a tile worth 200 that holds a prize in plain sight; 2,
  Enter (✔ Right Bob): the group still reads "Give Bob:", and the press gives Bob the token.
- **Done's check:** a Just slides tile worth 400: 3, give Cy the prize, N: no check, the tile is used. The same
  with nothing given: the check asks about Cy.
- **A 🔒 token in one window:** the group, the step and the toast never hold its name.
- **One of a kind held by another:** the strip asks; Move does it; the record follows. Its ✓ pressed after one more
  step: the first holder has it again.
- **Esc and Put back:** Esc after a give uses the tile up; ↩ Put back after a give leaves it on the board with the
  prize still taken; a second visit with nothing taken puts back on Esc.
- **Layout:** the stage's box is the same size with and without the Give group at 1280×720 and at a narrow host
  window; nothing scrolls sideways; on touch each button is 32 px or more.
- **Two windows:** the group is the same; the audience window shows nothing new on a given picture.
- **The answer key:** opened from the show, it has "Card 1: gives …", and those words are not in the host panel.
- **Editor** (lane B): place a picture, cover it, 💠 Prize › New token from this picture… (empty box, type a name);
  a second by "💠 Tokens ▾"; a third by "💠 Tokens ▾ › ＋ Add new token…" (empty box, a name; the slide gets
  "💠 <name>", and in 💠 Tokens & stats that token is on the plates); the badge; delete the token and see the note's
  "no longer give it"; Undo. Then ▶ Play that game: the third token, given, shows as a chip on the plate.
- **Must pass unchanged:** `hostlayout`, `hostnarrow`, `phonepanel`, `placeditems`, `stageitems`, `ranking`, `rpg`,
  `cardaction`; `slideeditor`, `editorfixes`, `multislide`, `touch` (the tile editor's toolbar); `stream`, `a11y`.

### G.7 Docs and changelog

`docs/SPEC.md`: §5.3 (the Prize section, beside 🙈 Hidden in play, and how it differs from the tile's 🎁), §6.2 (the Give group, after the covered-items
paragraph), the answer key's paragraph, §4 (the older-app note of 4.6). `docs/TOKENS-SPEC.md` §4: a prize as a way a
token is given. `docs/making-games.md`, `docs/hosting.md`.

`CHANGELOG.md`, under `## Unreleased`, **Added**:

- "A picture on a tile's slide can be a prize that gives a token (💠 Prize in its settings, or "New token from this
  picture…"). In a show, once viewers can see it, the host panel's Give row hands it to the selected player, or to
  whoever picked the tile. What a covered picture gives is never shown first."
- "💠 Tokens ▾ on a tile's slide puts a token's picture there, already set to give it."
- "🖨 Answer key: under each question, what every covered card holds ("Card 3: gives Mario")."

### G.8 Build steps

Lane A builds 1 to 3, lane B 4 and 5.

1. **The library.** The field, its repair, `Session.prizes` (with `from`) and its repair, `'prizes'` in `PARTS`,
   `prizes.ts` (`prizesHere` with the tool and the late-entrance tests, `prizeReceiver`'s four steps, `prizeGivenTo`,
   `newPrizeToken`), `nextTokenColor`, `pileFits` and `pileStep` with `pickUp` moved onto them, the guard's two
   files. Unit tests. *No changelog line: nothing shows.*
2. **The show.** `GiveRow` (through the panel's click guard, with its clock for late entrances), the move question,
   the take-back (back to `from`), Esc, Done's check (`prizeGivenTo` in `scoreItems`), the played tile's menu line,
   the sound's line, `'gives'` in `pasteItems`. E2E, the show sections. No game has the field yet, so nothing shows
   until step 4.
3. **The answer key and the checklist.** `cardLines`, `prizeProblems`. *Added, the answer key line* (a covered
   card's lines show at once, for every game).
4. **The editor** (lane B; needs steps 1 to 3 in `main`). The `gives` prop, the 💠 Prize section and its two small
   lines, the 🎁 button's tooltip sentence, "New token from this picture…", the badge, the delete sweep, the history
   words. E2E, the editor section. *Added, the Prize line.*
5. **The add button** (lane B). `tokenitem.ts` and `TokensAdd.svelte` (with `onnew`) under RPG screens with nothing
   changed (this half needs nothing from lane A and can be built first), then on a tile's question slides with its
   own name box and `newPrizeToken` (needs step 4). *Added, the Tokens line.*

**Never ship alone:** step 4 before step 2 (a maker could set a prize that nothing hands out); step 2 without
`'prizes'` in `PARTS` (an Undo would take the token back and leave the prize marked given); step 2's group without
the guard's two files in the same push; step 1's `pickUp` change without `hostops.test.ts` passing unchanged.

---

## Area H. Hidden values: a tile's value stays "?" until the host shows it

### H.1 Today

- Every tile has a "Tile shows" box (`Clue.tileFace.text`, `model.ts:731-732`, "Shown on the board tile instead of
  the value"; `ClueEditor.svelte:782-791`; `docs/SPEC.md:168` gives "???" as its example).
- **It only covers the tile's face** (`Board.svelte:203-204`). The value is still said everywhere else: the clue's
  caption (`AudienceView.svelte:446`), the phones' line (`buzz.ts:1523`), the panel's chip
  (`HostPanel.svelte:1702`), every button, toast and name (`clueName`, `session.ts:1995`). And the words never give
  way to the value.
- "Hidden until you show it" is one shared record (`Session.reveals`, `src/lib/hidden.ts`), with five kinds: a slide
  item, an RPG object, a board space, a map screen, a board game's How to win. A guard test holds every reader to it.
- A ✔ / ✘ is not a logged step: it is a batch of score events, and Undo flips their `undone` (`session.ts:177-198`).
  Every award on an open tile carries the tile's id (`scoreInto`, `Play.svelte:1883-1895`).

### H.2 The concept and its words

**The concept: one more thing that is hidden until the host shows it.** One tick on the tile, folded into two things
that exist: the Tile shows box (the words) and the hidden record (the showing).

1. **One tick on the tile, under its Value: "🙈 Hidden in play".** Saved as `hideValue: true` on the clue.
2. **The words are the Tile shows box.** No second words field. With nothing typed there, the board shows "?".
3. **The tick makes every place follow:** the caption, the phones, the panel, the buttons, the toasts and the names
   say the words, or "?", until the value is shown. Without the tick, Tile shows is as today: the words stay on the
   tile all game and the value is said everywhere else.
4. **👁 Show value** is one undoable step through `hidden.ts` (a new kind, `'value'`). A button on the status line
   while the tile is open, a line in the tile's menu on the board, and the key `V`.
5. **Points on the tile show the value too.** Read from the score log, so Undo of the points hides it again with no
   extra code, and Redo shows it again. **A token given by area G's Give group is not points and does not show it.**
6. **Three names for a tile,** so no place decides by itself: its true name ("Memes $400"), its hidden name ("Memes
   Mystery", or "Memes ? (row 3)"), and its name as viewers can say it now.

**Where the maker sets it.** In the tile's editor, inside the Value field (`ClueEditor.svelte:743-756`): the number
box with one tick under it, `☐ 🙈 Hidden in play`.

- Tooltip: `Viewers see “?” on the tile (or what Tile shows says) until you press 👁 Show value in play. Giving
  points shows it too.` Disabled on an Empty tile, as Value is.
- **Ticking it changes the editor at once** (answer 5's complaint was a tick that changed nothing): Tile shows'
  placeholder goes from "the value" to "?"; its label reads "Tile shows" then, in the words that fold away under
  1300 px (`more-words`), " (until you show the value)"; its tooltip reads `Viewers see this on the tile until you
  show its value in play`; the board page's tile gets a 🙈 badge.
- **A tile with a 🖼️ tile picture and no Tile shows words** has no number on its face today (`Board.svelte:207`:
  the value is drawn only when there is no picture), and gets none here, hidden or shown ("Long words", below). So
  for that tile the editor must not promise a "?": the tick's tooltip reads `The tile keeps its picture. Its value
  is not said anywhere until you press 👁 Show value in play; giving points shows it too.`, and Tile shows'
  placeholder reads `the picture` (ticked or not: it is true today as well).
- **With the tick off, Tile shows says what it does not do.** Answer 7 describes the feature by its words ("the
  board shows words the maker types… in place of the value"), so a maker may type "Mystery" in Tile shows and stop
  there; the board then reads "Mystery" while the caption, the phones and the panel say $400, as today. The box's
  tooltip (today `Show this on the board tile instead of the value`, `ClueEditor.svelte:782`) becomes, tick off:
  `Shown on the board tile instead of the value. Only the tile changes: the value is still said once the tile opens.
  To hide it everywhere, tick 🙈 Hidden in play under Value.` Whether typing words should do more than that is a
  question at the end.
- The field is part of the tile's head, which stays `ClueEditor`'s own whether or not E6 landed (R4 `:948`). The
  head's row is crowded (`ClueEditor.svelte:1079`): the builder looks at 1000, 1280, 1400 and 1600 px wide. Area T
  takes the No answer tick out of the same row, which frees its place; if the tick under Value still makes the head
  a line taller than today at any of those widths, it sits on the Value box's own line, to its right.

**On the board page** (`RoundEditor.svelte`):

- The tile (`:1366-1383`): after the value, a `🙈` badge (a `span.badge`, as the other badges), tooltip `Value hidden
  in play until you show it`. Its spoken name gains ", value hidden in play". The number shown stays the real value.
- **The tile's menu** (`tileMenu`, `:625-680`), a line of its own after the "Make it a…" group, ticked as that
  group's lines are: `🙈 Value hidden in play`. Hint when off: `Viewers see “?” in its place until you show it in
  play`. Hint when on: `👁 Viewers see the value again`. Disabled on an Empty tile.
- **A whole row** (`rowLine`, `:938-953`): `🙈 Hide this row’s values in play`, or when every playable tile of the
  row is hidden, `👁 Stop hiding this row’s values`. **A whole category** (`catItems`, `:824-843`): `🙈 Hide its
  values in play` / `👁 Stop hiding its values`. Each is one step, with Undo, that ticks each tile; Empty tiles are
  left as they are. (There is no selection of several tiles on the board page: `RoundEditor` has one cursor. The
  words are the board game editor's, `BoardGameEditor.svelte:1057-1069`, "🙈 Hide them in play".)

**The editor's history** (`src/lib/historylabel.ts`):

| Change | Words |
| --- | --- |
| The tick, on / off | `Hid the value of Memes $400 in play` / `Stopped hiding the value of Memes $400` |
| A row | `Hid the values of row 2 in play` / `Stopped hiding the values of row 2` |
| A category | `Hid the values of “Memes” in play` / `Stopped hiding the values of “Memes”` |

**What 👁 Show value is.** `showValue(game, session, ref, shown)` in `src/play/host/stageops.ts` (which the guard
already watches), calling `setShown` (`hidden.ts:188-190`) with the kind `'value'` and the two texts from `clueSaid`.

| | |
| --- | --- |
| Its names (`src/play/host/verbs.ts`, `VERBS`) | `valueShow`: "👁 Show value", key `V`. `valueHide`: "🙈 Hide value", key `V` |
| While the tile is open | a small button on the status line, right after the value chip (`HostPanel.svelte:1702`), where a Daily Double's Show wager sits (`:1705-1722`), with its size and tap room |
| On the board | a line in the tile's own menu (`tileMenu`, `Play.svelte:4132-4138`), after ✓ Mark as played |
| Its key | `V`: the open tile's value; on the board, the tile the keys are on. `V` is free outside an RPG round (`Play.svelte:6743`) |
| Offered | only while the tile is ticked hidden and no points count for it |
| After it | the same control reads "🙈 Hide value" (a slip taken back), until points count |
| The step's words | "Show value: Memes $400" and, for one window, "Show value: Memes ? (row 3)". "Hide value: …" the same way: **both carry the quiet text**, though the value is showing when 🙈 Hide value is pressed (`clueSaid`, below) |
| Undo | Ctrl+Z hides it again. Redo shows it |
| Sound | none |
| For a screen reader | on the board: "Value shown: Memes $400" / "Value hidden again: Memes". In a clue the status line announces its own change |

- **Not in the 🙈 Hidden here row, and not on `Q`.** That row lists what is hidden on the slide on stage. A value has
  its own button, as a board game's How to win has. The record is the same one.
- **Not on an open Daily Double, nor an Everyone wagers tile while it is up.** The value is not what is played for
  there. The chip still follows the rule, and the verdict shows the value. On the board, the menu and `V` work for
  those tiles as for any.
- **One place per situation:** the status line while a tile is open, the tile's menu on the board. Not in the stage's
  menu of an open clue.
- **What moves on screen.** On the board the tile's face pops in with the tile's own fill keyframe (`fill-in`,
  `Board.svelte:249-257`, 0.35 s), on the face only, and not when less motion is asked for. In an open clue the
  caption's words change with no animation. The stage does not change size.
- **The status line keeps its one line.** On it, in order: the category, the chip, 👁 Show value, the other tags,
  then the line's words (on a Just slides tile, area T's). The chip is cut at 16 characters. The builder measures the
  longest case (a Just slides tile, hidden, with long Tile shows words, one window, something still covered) at the
  narrowest host window; the words are cut with "…" before the line wraps.
- **`V` with nothing to do** gives a hint and no step, the first of these that is true:
  - the tile has no tick: `This tile’s value isn’t hidden`;
  - points count for it: `Its value shows while its points count`;
  - an open Daily Double, or an Everyone wagers tile while it is up, ticked and not scored (the chip beside it reads
    "?", so neither line above is true): `This tile is played for a wager: its value shows once it’s judged`.

**What shows it besides the button.** Any counted score event on the tile: ✔ Right, ✘ Wrong (also a miss that costs
nothing), ＋ Give or − Take while it is open, ✔ Judge all, a partner clue's ✔ Got it or ✘ Missed, a Daily Double's
verdict, an Everyone wagers tile's reveals, a ✔ at value 0 (it shows "$0"). A wheel's or dice's own points do not
(they are the tool's, not the tile's). A prize given does not.

**Put back, reopen, undo:**

| What happens | The value |
| --- | --- |
| ↩ Put back (keep tile), Esc before anything was scored | as it was: shown stays shown, hidden stays hidden |
| ▦ Done, the tile used | as it was. A used tile has no face; its name in "↶ Reopen …" and "↩ Put back on the board…" follows the rule |
| ↶ Reopen (as it was) | its marks stay, so it stays shown |
| ↩ Put back on the board, points kept | shown (the points count) |
| The same, then "↶ Take them back", or the 📜 Log's toggle | hidden again, unless 👁 Show value was pressed |
| Ctrl+Z of a verdict | hidden again, unless 👁 Show value was pressed. Redo shows it |
| Ctrl+Z of 👁 Show value while points count | nothing to see: the points still show it |
| A new show, Play again, 🧪 a round tested | everything ticked hidden starts hidden |
| "Resume with my edits": the tick taken off / put on / the tile replaced | shown / hidden unless points count / a new tile, hidden as made |

A verdict that was undone stays in the 📜 Log, struck through, with the true name in its reason. Viewers saw that
value when the points popped, so it is not a secret; the tile reads "?" again all the same. The docs say so.

**The three names** (`src/lib/session.ts`, beside `clueName` at `:1995`):

| Function | Gives | Read by |
| --- | --- | --- |
| `clueName(game, ref)` (as now) | the true name, "Memes $400" | the editor, the answer key, a score event's reason, the host's own words with the audience window open |
| `clueNameHidden(game, ref)` | "Memes Mystery"; with nothing typed in Tile shows, "Memes ? (row 3)" | a step's quiet words |
| `clueNameSeen(game, session, ref)` | the hidden name while `valueHidden`, else the true name | everything that leaves the host's hands: the stage, phones, copied text, a 🏅 Rank's heading |
| `clueNameHere(game, session, ref, dual)` | `dual ? clueName : clueNameSeen` | every word in the host panel |
| `clueSaid(game, ref, say)` | `[say(true name), say(hidden name)]`, the second left out only when the tile **has no tick** | every `logged` step that names a tile |
| `valueWords(clue)` | the Tile shows words, trimmed, else "?" | the chip, the caption, the names |

- Inside a name the words are cut to 24 characters with "…". The chip and the caption show them whole (but for the
  chip's own 16).
- "(row 3)" is added only to the bare "?": without it two hidden tiles of one category read the same in "↩ Put back
  on the board… ▾".
- A step's quiet words are what one window reads in the 📜 Log, in a toast and in "Undid …" (`stepText`,
  `toolset.ts:1426`): the pattern a secret board space already uses (`src/play/boardgame/bgops.ts:208`).
- **A step keeps its words for good, so the quiet text goes by the tick, not by the moment.** A step's two texts are
  made when it is logged and never again (`logged`, `toolset.ts:1413`). If the quiet one were left out whenever the
  value happened to show, then "Hide value: Memes $777" (logged while it showed) would sit in ↶ Undo's tooltip and
  the Log right after the host hid it, and "Memes $777 closed" (logged after a ✔) would stay there after ↶ Take them
  back made the tile "?" again. So for a tile ticked hidden every step that names it carries the hidden name as its
  quiet text, always. The cost, accepted: in one window a step's words keep saying "Memes Mystery closed" after the
  value has shown everywhere else. `clueSaid` reads the tick (it is in `session.ts`, which may) and takes no
  `session`.

**Each kind of tile:**

| Tile | With a hidden value |
| --- | --- |
| Standard | as above |
| 📽️ Just slides | Nothing special. Area T's Done check reads the real amount, hidden or not; its buttons' words are masked as on any tile. A give (area G) leaves it hidden |
| ⭐ Daily Double | The stage never said the value there. The panel's chip follows the rule; no Show value button while it is open (V says why, above). **The wager is not the value and is never masked by this:** "DD $500", the Amount box and "✔ Right Ann +$500" read as today (H.4, `worthHidden`). The wager's verdict shows the value. The wager's limits do not read a tile's value (`ddCap`), so nothing leaks there |
| 🤝 Partner clue | The shares are parts of the value, so in one window every share is "+?" / "−?" until it is shown. The button is on the status line from PARTNER UP! on. ✔ Got it or ✘ Missed shows it |
| ✍ Everyone answers | The answers box masks the amount in one window. ✔ Judge all, or the first ✔ / ✘, shows it |
| 💰 Everyone wagers | Its value is "the number on the tile's face and nothing else" (R4 `:223`). The stage and the phones say only the category there. The panel's title is `` `Everyone wagers · ${clueNameHere(…)}` `` (`wagerTitle`, (A) `session.ts:1562`). The first judgment shows it (its events' tag is `final:<clue id>`). `closeWagerTile` and `reopenWagerTile` take their words from `clueSaid`. No button while it is up; the board's menu and `V` before it is picked |
| 🎡 Wheel, 🎲 Dice | The tool's own points do not show the tile's value. A verdict on its question does |
| Empty | The tick is kept and does nothing |

**A value of 0.** Hidden, it reads "?" like any other. Shown, it reads "$0", or the 🎁 prize face where today's rule
gives one (`tilePrize`). The panel's rules for a 0 tile (`zeroOk`, `HostPanel.svelte:941-945`) read the real value
and do not change. **Row values, ×2 and ÷2, a doubled round:** the tick is on the tile and the number comes from the
row or the tile, as today; the hidden number is scaled with the rest.

**A tile with a picture.** Today a tile picture with no words is the whole face: no number is drawn over it
(`Board.svelte:200-211`, the value's span is under `{:else if !clue.tileFace?.image}`). **That does not change,
hidden or shown:** no "?" is put over the picture, and 👁 Show value puts no number there either, since a number
that was never on that tile would be a change nobody asked for. The value shows where that tile's value shows today:
the caption, the phones, the panel, the names. A picture **with** Tile shows words: the words over the picture while
hidden, the value over the picture in their place once shown (rule 13 of 6.2: the words give way). The editor's
tooltip and placeholder say the picture case (above). On the board, 👁 Show value on a picture-only tile therefore
changes nothing viewers see until the tile opens (no pop-in; the screen reader's line and the menu's "🙈 Hide value"
say it was done).

**Long words on a small tile.** The face uses the Tile shows span as it is today (`Board.svelte:204`: autofit from
84 px, wrapping, shrinking), with one fix that changes no layout: `dir="auto"` on its inner span. "?" goes in the
values' own span and size group (`valueGroup`), so it is as big as the values around it. No length limit is added to
Tile shows: it has none today and old games may hold long ones.

**The words, in one list:**

| Where | Words |
| --- | --- |
| The Value field's tick | `🙈 Hidden in play` |
| Its tooltip | `Viewers see “?” on the tile (or what Tile shows says) until you press 👁 Show value in play. Giving points shows it too.` · a picture tile with no words: `The tile keeps its picture. Its value is not said anywhere until you press 👁 Show value in play; giving points shows it too.` |
| Tile shows, on such a tile | label `Tile shows (until you show the value)`; placeholder `?` (a picture tile: `the picture`) |
| Tile shows' tooltip, the tick off | `Shown on the board tile instead of the value. Only the tile changes: the value is still said once the tile opens. To hide it everywhere, tick 🙈 Hidden in play under Value.` |
| The board page's badge | `🙈`, tooltip `Value hidden in play until you show it` |
| The tile's, the row's, the category's menu in the editor | `🙈 Value hidden in play` · `🙈 Hide this row’s values in play` / `👁 Stop hiding this row’s values` · `🙈 Hide its values in play` / `👁 Stop hiding its values` |
| The answer key's tag | `🙈 Value hidden in play` · `🙈 Value hidden in play (tile shows “Mystery”)` |
| The board, nothing typed | `?` (a tile with a picture: the picture, and nothing over it) |
| The button, the menu line | `👁 Show value` / `🙈 Hide value` |
| The button's tooltip, one window | `Shows this tile’s value to everyone, on the board and here (V). Giving points shows it too.` |
| The button's tooltip, two windows | `Viewers see “?” in its place until you show it (V). Giving points shows it too.` |
| 🙈 Hide value's tooltip | `Viewers see “?” in its place again (V)` |
| The chip's tooltip, one window / two | `Hidden value: 👁 Show value shows it to everyone` / `Viewers see “?” until you show it` |
| An amount in one window | `+?` / `−?` |
| The Amount box | placeholder `?` |
| The Amount box's Enter hint, one window | `Now pick who gets the tile’s value (1–4), then Enter` |
| The hidden name | `Memes Mystery` / `Memes ? (row 3)` |
| The steps | `Show value: Memes $400` · `Hide value: Memes $400` (quiet, both: with the hidden name) |
| The hints | `This tile’s value isn’t hidden` · `Its value shows while its points count` · `This tile is played for a wager: its value shows once it’s judged` |
| For a screen reader | `Value shown: Memes $400` · `Value hidden again: Memes` · `Memes, value hidden` on the tile |
| The keys list (`hostkeys.ts`, beside Q at `:224`) | `V`: `👁 Show value: the open tile's hidden value, or on the board the tile the keys are on (again: 🙈 Hide value, until points are given)` |

Wherever a tooltip says “?” and the tile has words, it says the words instead.

### H.3 Model and repair

```ts
// src/lib/model.ts, in Clue, right after `value` (:723-724)
/** 🙈 Hidden in play: viewers see the tile's own words (tileFace.text), or "?", in place of its value until the host
 *  shows it (hidden.ts, kind 'value') or points on the tile count. Only `true` is kept. */
hideValue?: true;

// src/lib/model.ts:89, RevealKey gains
| `value:${Id}/${Id}`      // value:<round id>/<clue id>
```

- **Repair** (the clue loop, beside `noAnswer`'s line): `if (cl.hideValue !== undefined && cl.hideValue !== true)
  delete cl.hideValue;`
- **It is the tile's, like Value.** A row or a category is hidden by a command that ticks each tile.
  `setValuesHidden(round, { row } | { cat }, on)` is new in `src/lib/ops.ts`, for the two menu commands.
- **The key has the round in it** so the undo's own slicing needs no change: `revealSlice` and `slicePrefix`
  (`hidden.ts:209-219`) already turn `kind:scope/id` into the part `reveals:value:<round id>`.

**`hidden.ts`.** `Hideable` gains `{ kind: 'value'; round: Id; clue: Pick<Clue, 'id' | 'hideValue'> }`.

| Function | For the new kind |
| --- | --- |
| `revealKey` (`:36`) | `` `value:${h.round}/${h.clue.id}` `` |
| `startsHidden` (`:45`) | `!!h.clue.hideValue` |
| `hiddenIn` (`:54`) | `false` when the tile has no tick, whatever the record says (as an item with no cover, `:56-57`); else the record, else as made |
| `hiddenLook` (`:102`) | `'tile'` (a "?") |
| `nameSecret` (`:116`) | as the default line: hidden now |
| `putShown` (`:129`) | no change: showing writes `true`, hiding again forgets the entry |
| `isRevealKey` (`:225`) | `value` joins `object\|space\|screen` in the pattern |

New, in `hidden.ts`:

```ts
/** The tiles a counted verdict or points name: their own id, and an Everyone wagers tile's (`final:<clue id>`). */
export function scoredTiles(scoreLog: readonly Pick<ScoreEvent, 'undone' | 'clueId'>[]): Set<Id>;

/** A tile's value viewers do not see now: ticked hidden, not shown by the host, no points counted for it. */
export function valueHidden(
  session: Pick<Session, 'reveals' | 'scoreLog'>,
  round: Id,
  clue: Pick<Clue, 'id' | 'hideValue'>,
  scored: Set<Id> = scoredTiles(session.scoreLog),
): boolean;
```

- `scoredTiles` takes every event that is not `undone` and has a `clueId`; for one that starts `final:` it adds the
  rest too. **Not `toolTile`,** and so not round 4's `tilePoints` ((A) `session.ts:1578`), which counts it: a wheel's
  or dice's own points must not show a value.
- `hidden.ts` tests `clueId` itself. It must not import `session.ts`, which imports it (`session.ts:36`).
- The board passes one `scored` set for all its tiles, so a redraw reads the log once.

**The guard** (`hidden.guard.test.ts`), one more rule, shaped like How to win's (`WIN`, the `tree('src/play/')`
test): **nothing under `src/play/` or `src/audience/`, nor `src/lib/buzz.ts`, `src/lib/onair.ts` or
`src/lib/stageitems.ts`, reads `.hideValue`.** They ask `valueHidden`, or one of the names. The editor, the answer
key, `ops.ts`, `model.ts`, `session.ts` and `hidden.ts` may read the tick.

No migration. `GAME_VERSION` unchanged. A session's repair keeps a `value:` key (`session.ts:2958`, by
`isRevealKey`).

### H.4 Who sees what

"Words" means the Tile shows words, else "?". "Hidden" means `valueHidden` is true now.

**The rule in one line.** What viewers can see or get (the stage, the audience window, phones, copied text) says the
words while hidden and the value after, in one window and in two. The host panel does the same in one window. With
the audience window open the host panel says the real value, marked 🙈 while viewers do not see it. The editor and
the answer key always say the real value.

**Viewers and phones:**

| Place | Code | Hidden | Shown |
| --- | --- | --- | --- |
| The board tile's face (stage, audience window, the host's own stage) | `Board.svelte:161-212` | the words, in the Tile shows span; "?" in the values' own span and size group. A tile picture alone stays the picture, with no "?" over it | the value, in place of the words (over the tile picture, if the words were). **A tile picture alone stays the picture, with no number over it, as today** |
| A prize face (Value 0, a 🎁 reward, no face of its own: `tilePrize`) | `Board.svelte:164-167`, `:205-206` | not drawn: the face is the words. The 🎁 corner badge stays | "🎁 Mario", as today, when Tile shows is empty |
| The tile's spoken name | `Board.svelte:191-197` | "Memes for Mystery"; with nothing typed, "Memes, value hidden" | "Memes for $400" |
| The clue's caption, when 📺 On stream has it on | `AudienceView.svelte:446` | "Memes · Mystery" / "Memes · ?" (and "· 🤝" as now) | "Memes · $400" |
| A Daily Double's caption | the same line | "Memes · Daily Double" (no value, today) | the same |
| Phones: the line over the question and the answer box | `buzz.ts:1523`, the `caption` of `clue` | "Memes · Mystery" / "Memes · ?" | "Memes · $400" |
| Phones: "Right! +$400"; score pops; the plates' marks | `buzz.ts:1288-1330`, `flow.ts` | cannot be: each follows a score event, which shows the value | as today |
| A 🏅 Rank's heading on an open tile | `rankops.ts:46` | `clueNameSeen` | true name |
| A 🤫 card's "from" name sent to phones; a card's words copied for a player | `TileCards.svelte:104`; `partner.svelte.ts:511`, `PartnerControls.svelte:185`, `:711` | `clueNameSeen` | true name |
| Category reveals, the round's title card, results, standings | no tile value in any of them | | |

**The host panel:**

| Place | Code | One window, hidden | Two windows, hidden | Shown |
| --- | --- | --- | --- | --- |
| The status line's value chip | `HostPanel.svelte:1702` | the words (cut at 16, whole in its tooltip) | "$400 🙈" | "$400" |
| "Enter opens Memes $200"; ↶ Reopen …; ↩ Put back on the board… ▾ | `:731-736`, `:1632`; `:1475`, `:1685`, `:1695` | `clueNameHere` | true name | true name |
| The tile's menu heading, the open clue's menu heading | `Play.svelte:4135`, `:4142`, `:5755`, `:6008`, `:6011` | `clueNameHere` | true name | true name |
| Toasts that name a tile | `Play.svelte:4047-4051`, `:4065`, `:4074`, `:4095`, `:4114-4117` | `clueNameHere`, read after the act | true name | true name |
| Steps that name a tile: closed, opened again, back on the board, marked as played | `toolset.ts:1591`, `:1629`; `Play.svelte:4115-4116` | the step's quiet words (`clueSaid`) | the step's text | the same text |
| The Amount box | `HostPanel.svelte:2479-2483` | empty, placeholder "?", until the host types a number of their own; emptied again, it is as before the typing (the tile's value underneath) | the number | the number |
| ✔ Right / ✘ Wrong and ＋ Give / − Take | `:969-1003` | "✔ Right Ann +?" / "✘ Wrong Ann −?"; a typed amount shows as typed | "✔ Right Ann +$400" | as today |
| A score chip's quick ✔ / ✘, a player's menu | `:1019-1020`, `:1531-1551`, `:1976` | "+?" / "−?" | the amounts | as today |
| The ✍ answers box's ✔ / ✘ names | `:2246-2247`, `AnswersHost.svelte:272-273` | "Right: Ann +?" / "Wrong: Ann −?" | the amounts | as today |
| A partner clue's shares, everywhere they are written | `HostPanel.svelte:1292-1304`; `PartnerControls.svelte:348-365`, `:1553`; `Play.svelte:3555-3559` | "+?" for a share above 0%, "−?" below, "$0" at 0% (by the rule's percent, never by the value) | the amounts | as today |
| The Done check (area T's too) | `goon.ts:809-840` (and a steal's, `:1366-1372`) | "✔ Right Ann +? ▶ board" / "✘ Wrong Ann −? ▶ board"; read aloud as "the tile’s value". Not a pop-up's lines nor a Daily Double's wager line: `worthHidden` is off for both | the amounts | as today |
| A sent card's list, the card picker | `CardsOut.svelte:69`, `:118`; `CardSend.svelte:215` | `clueNameHere` | true name | true name |
| The played tile's menu: its points line, and area G's "Mario to Ann" line | `Play.svelte:4139-4149` | no points line exists while hidden; the prize line names no value | | as today |
| The host column beside the stage | `HostInfo.svelte:245-248` | (not there in one window) | "$400 🙈" | "$400" |
| The host's own board | `Board.svelte:168-178`, `:415-423` (`hostMarks`) | (not there) | the viewers' face, with "🙈 $400" in the top left corner as the type badge is in the top right; spoken ", worth $400, hidden from viewers" | the value |
| The 📜 Log: a score line | the event's `reason` | none exists while hidden | none exists | true name |
| The chips' kept room | `HostPanel.svelte:1335-1349` (`topValue`) | counts every value, hidden too | the same | the same |

- **One flag does the masking.** `worthHidden` is true when **all** hold: one window; a tile open; its value hidden
  now; **no question pop-up up** (`!popQ` in `HostPanel`, `!askedUp(session)` where `GoCtx` is built); **the tile is
  not a Daily Double at its question** (`session.dd?.stage !== 'question'`). It sits beside `ddHidden`
  ((A) `HostPanel.svelte:943`), which already does this for a phone's Daily Double wager, and is passed the same way
  (`GoCtx`, `goon.ts:394`). The places `ddHidden` touches are the template ((A) `HostPanel.svelte:977`, `:1024`,
  `:1541`, `:1976`, `:2482-2483`; `goon.ts:782-783`).
- **Why the last two conditions: the flag masks the tile's value and nothing else.** The panel's amounts are not
  always the tile's value ((A) `HostPanel.svelte:938`: `quickValue` is `popQ.value` under a pop-up, the wager at a
  Daily Double's question, else the tile's value):
  - *Under a question pop-up* (an "Ask a question" button's, `Session.asked`) the buttons, the chips and the Amount
    box judge the pop-up at its own worth, which is no secret. Masked, a pop-up worth $200 would read "✔ Right Ann
    +?" with an empty Amount box, while the Done check's own pop-up lines (`popupItems`) said "+$200". Its events are
    logged under the pop-up's tag (`ask:<id>`), which `scoredTiles` does not count, so the mask would stay for the
    whole question. With the flag off there, the pop-up reads as it does today; **the value chip on the status line
    still follows the rule**, and the tile's own amounts are masked again the moment the pop-up is put away.
  - *At a Daily Double's question* the amount is the wager, which viewers heard and which may be on the slide.
    Masked, the host could not check "✔ Right Ann +$500" before judging, beside a tag that reads "DD $500".
    `ddHidden` keeps masking a phone's wager not shown yet, as today. The Done check's Daily Double line follows
    the same flag, so it is not masked either.
- **The "+?" must show at Value 0 too.** Today a 0 amount has no tail on the button ((A) `HostPanel.svelte:977`).
  While `worthHidden` the tail is always "+?" or "−?", or its absence would say "this one is worth nothing".
- **The Amount box.** `amount` keeps the tile's value underneath, so Enter still judges at it and area T's Done rule
  still reads it. The box shows it only when it is the host's own number: `Play` keeps that as one flag (`amountTyped`),
  set when the box is typed in and cleared wherever `amount` is set from the tile.
  - **A pop-up's worth is not the host's own number.** When a pop-up goes up `amount` becomes its worth and the box
    shows it (the flag is off, `worthHidden` is off); when it is put away `amount` is set from the tile again, which
    clears `amountTyped`, so the box is empty with "?" once more.
  - **Cleared, the box goes back to the tile's value, not to nothing.** Today the box's setter writes `amount =
    null` when it is emptied ((A) `HostPanel.svelte:2482`), which greys ✔ and ✘ ("Type an amount first", `canAward`,
    `:954`). On an ordinary tile the empty box explains itself. Here an emptied box looks exactly like the untouched
    one (empty, "?"), the label still reads "✔ Right Ann +?", and the host cannot type the value back because one
    window hides it from them too. So while `worthHidden`, emptying the box sets `amount` to the tile's value again
    and clears `amountTyped`: a digit typed by mistake and deleted leaves everything as it was.
- **The chips' room** is a width, not a number, and must not change when a value shows or the row could wrap and
  move the stage. The most a viewer could take from it is that some tile is worth more digits. Named, and left.
- **A score event's reason keeps the true name** (`reasonNow`, `Play.svelte:1610`). Safe: the same event is what
  shows the value.
- **In one window the host learns the value when viewers do.** The 🖨 answer key lists it, off stream.

**The editor and the host's sheet** always say the real value: the board page, the clue editor's title, the
checklist in the editor, Find, the history, the text import, the answer key (its Value cell keeps the value and
gains the tag). In ▶ Play's "✅ Before you start", on stream in one window, every line that names a tile is already
said as "A tile in <round>" (`hushed`, `quietTile`, (A) `validate.ts`); a test pins that no line's words for viewers
hold a hidden value. No new checklist line: the tick cannot be wrong.

### H.5 What is kept

- **Every saved game:** no tile is hidden until its maker ticks it. A tile with Tile shows words and no tick is
  exactly as today.
- **What keeps the tick, and what does not** (it goes wherever the tile's own Value goes):

  | Act | The tick |
  | --- | --- |
  | 📋 Copy clue, Paste clue here, a copy by drag, Duplicate category or round, a round pasted or imported | travels (`copyClue` clones the whole clue) |
  | ⇄ Swap two tiles, move a row | moves with the tile |
  | 📋 Paste question onto a tile (round 4's C) | stays the receiving tile's: `hideValue` joins the list of what is untouched (R4 `:1140`) |
  | A copy from a Final or the tiebreaker, pasted as a clue; "Use as the Final's question" | none: no value there |
  | ⌫ Clear clue, 📥 Import clues | stays (Value stays). Clear takes the Tile shows words, so the tile then reads "?" |
  | A change of Type (Just slides too), Empty on and off | stays |
  | ×2 and ÷2 on the row values | stays |
  | A new row, a new category | not hidden |

- **Existing Tile shows fitting** is left alone, long words included.

### H.6 Tests

**Unit:**

- `hidden.test.ts`: the key; `startsHidden`; `hiddenIn` false with no tick whatever the record says; shown by the
  record; hidden again when the entry goes; `valueHidden` false with a counted event on the tile, true again when
  that event is `undone`, false for a `final:<id>` event, true for a `toolTile`-only event, **true after a prize was
  given (`session.prizes` holds an entry for the tile and the score log none)**; `isRevealKey` takes `value:r/c` and
  refuses `value:c`; `revealSlice` gives `reveals:value:<round>`.
- `hidden.guard.test.ts`: the new rule finds `clue.hideValue` in a sample line and passes on the tree.
- `migrate.test.ts`: repair keeps `hideValue: true`, drops anything else; a session's repair keeps a `value:` key and
  still drops an unknown kind.
- `session.test.ts`: the names: words typed, nothing typed (the row), words cut at 24, a prize face not named while
  hidden, `clueSaid` with two texts on a ticked tile **whether its value shows or not**, and one on a tile with no
  tick.
- `toolset` tests: 👁 Show value is one step; its Undo and Redo put back only its board's slice; "closed", "opened
  again", "Show value" and "Hide value" on a ticked tile all carry the hidden name as their quiet text, also when
  logged while the value shows (a ✔ first, then closed: `stepText(step, true)` holds no "777").
- `ops.test.ts`: `copyClue`, `clearClue`, `setClueType` (to and from Just slides too) and `scaleValues` keep the
  tick; a new row has none; `setValuesHidden` skips Empty tiles and is undone as one step.
- `goon.test.ts`: with `worthHidden`, the Done check's lines, their spoken words and a steal's lines hold "?" and
  never the amount; on a Just slides tile worth 0 and hidden, no item at all; without the flag, as today. **A
  question pop-up worth 200 up over a hidden tile: its lines say "+$200"** (the context is built with the flag off);
  **a Daily Double with a hidden value at its question, wager 500: its line says the wager.**
- `HostPanel`'s `*.svelte.test.ts` (one window, a hidden tile worth 777, a player picked): the green button reads
  "+?"; a pop-up worth 200 put up: the button, the chip's ✔ and the Amount box read 200, and the status line's chip
  still reads "?"; the pop-up judged and put away: "+?" and an empty box again. A hidden Daily Double at its
  question with a typed wager of 500: "DD $500" and "+$500". The Amount box: type 5, delete it: the box is empty
  with "?", **the green button is not greyed**, and Enter gives 777.
- `Play`'s key test (or `hiddenvalues.mjs`): V on an open hidden Daily Double gives the wager hint, and no step.
- `buzz.test.ts`: the phones' caption before and after. `answerkey.test.ts`, `historylabel.test.ts`,
  `validate.test.ts` (no viewer-side line holds a hidden value).

**Browser:** a new `tests/e2e/hiddenvalues.mjs` (in `rest` by itself). The board has one tile worth 777 and one worth
888, both hidden, so a leak is a plain text search. Lane A writes sections 1 to 6 and 8 on a game file that has the
tick; lane B adds section 7.

1. **The sweep, one window.** A helper reads the whole page: its text, and every `title`, `aria-label`,
   `placeholder` and input value. It must never find "777" while that tile is hidden: on the board; with the keys on
   the tile; in the tile's menu; with the tile open; with a player picked; in the Amount row; in a player's menu; in
   the Done check; after Esc (the toast, ↶ Reopen, ↩ Put back on the board… ▾); in the 📜 Log; after Ctrl+Z ("Undid
   …"). Then again on a 🤝 partner tile, a ✍ tile, a ⭐ Daily Double and a 📽️ Just slides tile made from the same
   tile.
2. **Showing.** 👁 Show value on the status line: the tile, the chip and the caption read 777; the button reads 🙈
   Hide value. `V` hides it, `V` shows it, Ctrl+Z hides it. The same from the tile's menu on the board.
3. **Points.** ✔ Right on a hidden tile: the pop, the chip and the Log read 777, and the button is gone. Ctrl+Z: "?"
   everywhere again: the sweep of section 1 with the 📜 Log shut (its struck-through score line keeps the true
   name, H.2), the ↶ and ↷ tooltips and "Last:" included, since the steps logged while 777 showed keep their quiet
   words. Ctrl+Shift+Z: 777 again. 👁 Show value, then 🙈 Hide value: the sweep
   again finds no "777", in "Undo Hide value: …" either.
3a. **A picture tile.** A hidden tile whose face is a picture and no words: the board shows the picture with no "?"
   and no number, before and after 👁 Show value; opened, its caption reads "?" and then the value.
3b. **A pop-up over a hidden tile**, and **a hidden Daily Double**: the unit cases above, once each in the page.
4. **Two windows.** The host panel reads "$777 🙈" and "+$777" while the audience window's tile and caption read
   "?". The host's own board has the 🙈 badge and the audience window's has none.
5. **The stage keeps its size.** Its box is the same before and after 👁 Show value, at 1280×720 and at 360 px wide.
6. **Words.** Tile shows "Mystery": the tile, the chip, the caption and "↶ Reopen Memes Mystery" read it; a long
   right-to-left phrase and an emoji stay inside the tile.
7. **The editor** (lane B). With the tick off, Tile shows' tooltip names the tick; on a tile with a tile picture and
   no words the tick's tooltip says the tile keeps its picture and the placeholder reads "the picture". The tick
   changes Tile shows' placeholder and the board page's badge; the row command
   ticks every playable tile of the row as one step and Undo takes it back; 📋 Copy clue and paste keeps the tick;
   the head is no taller than before at 1000, 1280, 1400 and 1600 px wide.
8. **A reload mid-show** keeps what was shown.

Phones: one check in a phone file that starts a local buzzer (`tests/e2e/buzzerroom.mjs` is one) that the phone's
line reads "Memes · ?" and then "Memes · $777". No test contacts a real server.

### H.7 Docs and changelog

`docs/SPEC.md` (`:168` the field; §6.2's one-window list; the keys table), `docs/making-games.md`,
`docs/hosting.md`, `docs/keyboard-shortcuts.md`, `docs/saving.md` (the two older-app lines of 4.6).

`CHANGELOG.md`, **Added**: "A tile's value can be hidden: tick 🙈 Hidden in play under its Value. The board shows
what Tile shows says, or “?”, until you press 👁 Show value (V) in play, or give points for it. A whole row or
category can be hidden from its menu. An older version of the app doesn't hide it: update before hosting."

### H.8 Build steps

Lane A builds 1 to 6, lane B 7.

1. **Model and record.** The field, repair, `RevealKey`, the `hidden.ts` kind, `scoredTiles`, `valueHidden`, the
   guard rule, the session's repair, `setValuesHidden`. Unit tests. Nothing visible.
2. **The names.** `valueWords`, `clueNameHidden`, `clueNameSeen`, `clueNameHere`, `clueSaid`; every `clueName` call
   in `src/play/` and `toolset.ts` moved to the right one (H.4's tables). Still nothing visible: no tile is ticked.
3. **Viewers.** `Board.svelte`, the caption, the phones' caption.
4. **The panel in one window.** `worthHidden` (off under a pop-up and at a Daily Double's question) through
   `HostPanel`, `PartnerControls`, `AnswersHost` and `goon.ts`; the Amount box, with `amountTyped` and the emptied
   box going back to the tile's value. The sweep test (section 1) is written here and must pass before the next
   step.
5. **Showing.** `showValue`, the status line's button, the tile's menu line, `V` and its three hints, the animation,
   the keys list.
6. **Two windows, and the sheet.** The 🙈 marks in the panel, `HostInfo` and the host's own board; the answer key's
   tag.
7. **The editor** (lane B; needs steps 1 to 6 in `main`). The tick and its two tooltips (a picture tile's too), Tile
   shows' label, placeholder and tick-off tooltip, the badge, the three menus, the history words. *Added, the
   changelog line.*

Steps 1 to 6 land before the tick exists in the editor, and carry no changelog line: nothing is hidden until then.
**Never ship alone:** step 7 before step 6. The tick goes in last so that no build ever has a hidden value that some
place still says.

---

# Part 4. Where the areas meet

## 4.1 One tile, from the maker's first click to the show's end

A Just slides tile with a hidden value that gives tokens: "Memes", row 3. Players Ann, Bob and Cy. The letter says
which area does the step.

**The maker**

1. Board page, the tile's menu › Make it a… › **📽️ Just slides**. One step, "Made Memes $600 a Just slides tile". The
   tile wears 📽️ and no red "No answer". (T)
2. Opens the tile. The Type box reads 📽️ Just slides. There is no Answer tab and no Answer box; the one tab reads
   "Slide"; the line says Next goes back to the board and, this game having phone buzzers on, that the buzzers wait
   for U. (T)
3. Value: types 0, and ticks **🙈 Hidden in play** under it. Tile shows' label becomes "Tile shows (until you show
   the value)" and its placeholder "?"; types "Mystery". The board page's tile gains 🙈. (H)
4. On the slide: a main picture and four more. Picture 1: 🙈 Hidden in play › Under a numbered card, then 💠 Prize ›
   ＋ New token from this picture… › an empty box, types "Mario" › ＋ Make token. The picture wears "💠 Mario" beside
   its 🙈. (G)
5. **💠 Tokens ▾** › Peach: Peach's picture lands on the slide already set to give Peach; the maker covers it. A text
   box under card 3 gives 🎟 Tickets, How many 2. Picture 4 gives nothing: a dud. (G)
6. Checks. The checklist has no line for this tile: it is finished without an answer (T), its tokens exist (G), and
   the tick cannot be wrong (H). The 🖨 Answer key's row: Value "$0"; tags "📽️ Just slides" and "🙈 Value hidden in
   play (tile shows “Mystery”)"; in the Question cell, under the slide's words, "Card 1: gives Mario", "Card 2: gives
   Peach", "Card 3: gives 2 🎟 Tickets", "Card 4: dud.png"; the Answer cell blank. (T, G, H)
7. ▶ Play. Start places no Daily Double and no partner clue on it (T). "✅ Before you start", on stream, names
   neither its value nor its prizes (G, H).

**The show, in one window, with phone buzzers set to open at once**

8. The board's tile reads "Mystery". Its menu's heading is "Memes Mystery" and has 👁 Show value; the panel says
   "Enter opens Memes Mystery". (H)
9. Ann has the pick; the host opens the tile. The stage shows the slide and four cards. The caption and the phones'
   line read "Memes · Mystery" (H). Phones say "Get ready…" and offer no Pass (T). The panel: the status line is
   **Memes** · [Mystery] · [👁 Show value] · "📽️ Just slides · what’s hidden: 🖨 answer key"; the buzzers' row says
   "Buzzers off on this tile until you open them (U) · 1–3 only picks a player, 0 lets go"; 🙈 Hidden here has [1]
   [2] [3] [4];
   there is no Give group yet; the Amount box shows "?". Nothing on the panel says what a card gives or what the
   tile is worth. The host's own sheet (the answer key, in its window) does.
10. Ann says "two". The host turns card 2 (its button, a click on it, or Q). Peach's picture shows, and the panel
    gains **"Give Ann: [Peach]"**: nobody is selected, and Ann picked the tile (G). One press: the chip is on Ann's
    plate with the pick-up sound, the group reads "✓ Peach to Ann", the step is "Peach to Ann", and her phone's own
    sheet gains the row. The picture stays as it is (answer 3). The value is still hidden: a token is not points
    (H).
11. Card 1 is for Cy. The host presses 3: only a pick (T). Phones still say "Get ready…", the stage shows nobody
    answering, and the group reads "Give Cy: [Mario]" once card 1 is turned. Bob holds Mario from an earlier tile,
    so the strip asks "Bob has Mario: move to Cy?"; Move makes the step "Mario to Cy, from Bob" (G). With Cy picked,
    the green button reads "✔ Right Cy +?" (H). It is not pressed. (Enter here would press it: the questions at the
    end.)
12. A slip: pressing "✓ Peach to Ann" takes it back ("Peach back from Ann") and Peach is on offer again; or Ctrl+Z.
    Had Mario gone to the wrong player, "✓ Mario to Cy" would give it back to Bob ("Mario back to Bob, from Cy"),
    as Ctrl+Z would. A double-click on a prize's button gives once. (G)
13. "First to buzz picks next": the host presses **U**. Cy's pick is let go and phones say BUZZ! (T). Bob buzzes: he
    is selected, phones show him answering, and the group reads "Give Bob: …" (G).
14. The end of the tile. **N**, or the blue button, is ▦ Done ▶ board. The tile is worth 0, so nothing is asked, with
    Bob still picked (T; the rule reads the real 0, which stays hidden: H). The tile is used. **Esc** does the same
    here, because a prize was given on this visit (G), and its toast reads "Memes Mystery used up · Ctrl+Z or ↶
    Reopen opens it again" (H). **Shift+Esc** (↩ Put back) is still offered: the tile stays on the board with its
    cards turned and its prizes taken, to be opened again later (G).
15. Afterwards. The played tile's menu: "Memes Mystery", "No points given", "Peach to Ann, Mario to Cy" (G, H). The
    📜 Log has no score line for it. "↶ Reopen Memes Mystery" opens it as it was: cards turned, prizes taken, value
    hidden.
16. The show's end: the results as always; the tokens are on the plates and count where the game's rules count them.
    A new show starts with the cards covered, every prize on offer and the value hidden.

**What differs**

- **With the audience window open:** the chip reads "$0 🙈" and names are true ("Memes $0"); the host's own stage
  shows covered pictures faded; the host's own board shows "Mystery" with 📽️ in one corner and "🙈 $0" in the other;
  the info box says "Slide (on screen)" and has no Answer; the status line has no answer-key link. The Give group is
  the same.
- **Without phone buzzers:** at step 11 Cy, the one player picked, is shown as answering on the stage, as on any
  tile. Steps 9 and 13 have no buzzers' row.
- **The tile worth 400, hidden:** at step 14 with Bob picked, Done asks "Bob is picked and has no points for
  this tile yet." with "✔ Right Bob +? ▶ board" (Bob was given nothing). Pressing it gives 400, and from then on
  everything says $400. Had the host left Cy picked after giving Cy Mario, Done would ask nothing: a player given a
  prize on this visit is not asked about (G).
- **A question that also holds a prize** (a Standard tile worth 200, Ann picked it, Bob answers): after ✔ Right Bob
  the selection is cleared, and the group still reads "Give Bob:", because Bob is the one player marked right on
  this visit (G).
- **A 🎡 tile with a prize in plain sight on its question slide:** no Give group while the wheel is up (G).
- **A 🔒 Mario:** the button reads "a token (1)", the step "A token to Cy", the menu line "a token to Cy".

## 4.2 The rules that join the areas

1. **A prize is not points.** A give makes no score event: it never shows a hidden value (H), never counts as points
   in Done's check (T), never greys Put back (G).
2. **Done's check reads the real amount** on a tile with no answer step, hidden or not (T). Its words are masked by
   `worthHidden` (H). **A player given a prize on this visit is not asked about, on any tile** (G, "Done's check");
   a player picked and given nothing still is, when the tile is worth something.
3. **Esc is ▦ Done** once the answer is up (never, here), points were given, or a prize was given on this visit (G).
   Its toast names the tile by `clueNameHere` (H).
4. **Before U a pick is only a pick** (T), so picking who a prize goes to changes nothing on phones or stage in a
   game with phone buzzers; 0 lets the pick go and ↺ Reset is not there, so nothing but U opens the buzzers. After U
   a buzz selects a player, and that player is the receiver; the group names them before any press (G). After a ✔
   clears the selection, the receiver is the one player marked right on this visit, before the tile's picker (G).
5. **Area G never reads the Type.** Its switch in the editor is "a question slide is open", which on a Just slides
   tile is every tab but a card's (T). A change of Type keeps every prize and the hidden tick.
6. **The status line holds all three:** the chip and 👁 Show value (H), then area T's words, which in one window
   point at the answer key while something is hidden, where area G's lines say what each card gives.
7. **The answer key's row** for a tile carries T's tag, H's tag and G's card lines; its Answer cell is blank on a tile
   with no answer step.
8. **A copied question** (round 4's C): the Type follows T's three cases, the receiving tile's `hideValue` is
   untouched (H), a slide's prizes travel (G).
9. **`setClueType`** leaves `hideValue` and every item's `gives` alone, both ways (T.3).
10. **The keys:** U (T), V (H), Q unchanged, no key for a give (G). All in `hostkeys.ts` and the keys docs.
11. **Words:** "Give" is the group's word and the Amount row's "＋ Give" keeps its own; **"Prize" is the picture's
    section and "🎁 Gives…" stays the tile's reward for a ✔ Right, each pointing at the other**; "Hidden in play" is
    the cover's, the value's and the board game space's one phrase; "Just slides" is the Type and never "No answer".
12. **`worthHidden` masks the tile's value only** (H): never a pop-up's worth, never a Daily Double's wager. The
    Give group needs no masking: it names tokens, not amounts.

## 4.3 Files two or more areas touch

"Lane" is Part 5's: **A** is the library and the show, **B** is the editor. **No source file is edited by both
lanes.** Four things were arranged for that: the answer key and the checklist are library work, so G's lines there
are lane A's; the token add button's own piece is in an editor file (`src/editor/tokenitem.ts`), not in
`prizes.ts`; the row and category commands' step is an `ops.ts` function lane B only calls; and four files under
`src/lib/` that only the editor's work touches are lane B's (`slidetabs.ts`, `questioncopy.ts`, `historylabel.ts`,
`slide/SlideView.svelte`).

| File | Areas | Lane | Note |
| --- | --- | --- | --- |
| `src/lib/model.ts` | T step 1, G step 1, H step 1 | A | Different places: the clue's helpers and repair, `ElementBase` and `Session`, the clue's field and `RevealKey` |
| `src/lib/ops.ts` | T step 1 (`setClueType`), H step 1 (`setValuesHidden`) | A | Different functions |
| `src/lib/session.ts` | T step 2 (`mayLand`), G step 1 (`repairPrizes`), H step 2 (the names) | A | Different functions |
| `src/lib/validate.ts` | T step 2 (`room`), T step 3 (the empty-slide line, the card lines' two arguments), G step 3 (`prizeProblems`) | A | Beside round 4's Q walks; each a function or a line of its own |
| `src/lib/answerkey.ts` | T step 3 (tag), G step 3 (`cardLines`), H step 6 (tag) | A | `clueTags` and `question()`; beside round 4's K sections |
| `src/lib/buzz.ts` | T step 5 (`buzzWaitsForU`, `passAsk`), H step 3 (the caption) | A | Different functions |
| `src/lib/hidden.ts`, `hidden.guard.test.ts` | G step 1 (two files in `FILES`), H step 1 (the kind, the rule) | A | G first |
| `src/lib/toolset.ts` | G step 1 (`PARTS`, `nextTokenColor`), H step 2 (the steps' words) | A | Different places |
| `src/play/Play.svelte`, `src/play/HostPanel.svelte` | T steps 4 to 6, G step 2, H steps 2 to 6 | A | One area at a time, in Part 5's order. `tileMenu`'s played-tile lines are also round 4's W step 3's |
| `src/play/host/goon.ts` | T step 6, G step 2, H step 4 | A | The same items: T's test first, then G's "given a prize" filter, then H's masking |
| `src/play/HostInfo.svelte`, `src/play/Board.svelte`, `src/play/hostkeys.ts` | T steps 4 and 5, H steps 3, 5, 6 | A | Different lines |
| `src/play/host/stageops.ts` | G step 2 (`pasteItems`), H step 5 (`showValue`) | A | Different functions |
| `src/editor/ClueEditor.svelte` | T step 7 (Type box, the tick out, strip, lines), G step 4 (the `gives` switch, if E6 did not land), H step 7 (the Value field) | B | One at a time |
| `src/editor/RoundEditor.svelte` | T step 7 (`KINDS`, badges), H step 7 (badge, the three menus) | B | Different places |
| `src/editor/question/QuestionBody.svelte` (if E6 landed) | T step 7 (`plain`), G step 4 (`gives`, the add button's snippet) | B | Two new rows in R4 E.2's table |
| `src/lib/historylabel.ts` | T step 7, G step 4, H step 7 | B | The tile's crumb, one line and three |
| `tests/e2e/justslides.mjs`, `prizes.mjs`, `hiddenvalues.mjs` | each area's show steps, then its editor step | A, then B | Written in turn, as round 4's `wagertile.mjs`: lane B adds its sections only once lane A's are in `main` |
| `CHANGELOG.md`, `docs/SPEC.md`, the other docs | every area | A and B | Lines under `## Unreleased` and paragraphs: small conflicts on a rebase, never one of meaning |

One area alone: `src/lib/prizes.ts`, `src/lib/tokens.ts`, `src/lib/sounds.ts`, `src/play/host/GiveRow.svelte`,
`src/play/host/CoverRow.svelte`, `src/play/rpg/hostops.ts` (G, lane A); `src/lib/find.ts`, `usage.ts`, `refs.ts`,
`checklist.ts`, `clueimport.ts`, `partner.ts`, `placement.fixtures.ts` (T, lane A); `src/play/host/verbs.ts`,
`src/play/AudienceView.svelte`, `PartnerControls.svelte`, `AnswersHost.svelte`, `CardsOut.svelte`, `CardSend.svelte`,
`TileCards.svelte`, `rankops.ts` (H, lane A); `src/editor/slide/SlideEditor.svelte`, `Inspector.svelte`,
`TokensAdd.svelte`, `tokenitem.ts`, `rpg/ScreenEditor.svelte`, `StatsItemsEditor.svelte`,
`src/lib/slide/SlideView.svelte` (G, lane B); `src/editor/question/QuestionQuick.svelte`,
`src/editor/SlideTabs.svelte`, `src/editor/ChoicesEditor.svelte`, `src/editor/CardBar.svelte`,
`src/editor/rpg/ActionListEditor.svelte`, `src/lib/slidetabs.ts`, `src/lib/questioncopy.ts` (T, lane B).

## 4.4 The joined walk as a test

One more section, the last of `tests/e2e/justslides.mjs`, written by lane B when all three areas are in: 4.1 from
step 1 to step 15, built in the editor and played in one window with two local phones (`startBuzzer()`). At every
step of the show it searches the whole document (text, `title`, `aria-label`, `placeholder`, input values, `data-`
attributes) for the tile's real value (worth 777 for the test, then 0), every token's name before its card is turned,
and a word typed on the kept answer slide before the Type was chosen. It also checks the stage's box is the same
size from step 9 to step 14.

## 4.5 Migrations

None. T saves nothing new. G adds one optional field on a slide item and one optional record in a show; H one
optional field on a tile and one more kind of key in a record the show has. A game or a show without them is one
with no prize and no hidden value. `GAME_VERSION` stays 2; no stamp is added, so every draft keeps its undo history.

## 4.6 What an older app does with a new save

"An older app" is any build from before this one. For T, "before 2026-11-29" is a build from before the No answer
tick.

| What | An older app |
| --- | --- |
| A 📽️ Just slides tile, 2026-11-29 to round 4 | Its "No answer" tile: the same show, the tick ticked in its editor. Its buzzers open as on any tile, and its Done check always asks |
| The same, before 2026-11-29 | A Standard tile: it keeps the field it does not know (`repairGame`'s clue loop drops no unknown key; `copyClue` clones whole), and 👁 Reveal answer shows the kept answer slide, blank if never written. Small and named: the tile still plays |
| A Just slides tile when a show is **started** there, or 🔀 Randomize is pressed | Its placement can land a Daily Double or a partner clue on the tile and write that type into the save (as R4 `:1747` describes for a wager tile). This app then shows an older combination: a Daily Double with no answer step, which is what that app made and played. Not repaired: the app cannot tell it from one made on purpose |
| A tile ticked No answer **there** on a Daily Double, after this build | An older combination here, as the ones made before |
| A picture that gives (`gives`) | Kept through a save (today's repair drops no unknown key from an item, `model.ts:3152-3163`; read, not run in an older build). Shown as a plain picture; the host hands tokens by hand, as today. If a token is deleted there, the link dangles and this app's checklist says so |
| A show with prizes given (`Session.prizes`), resumed there | The record is ignored; the tokens stay with their holders |
| **An Undo of a give, pressed there** | It takes the token back and leaves the record (an unknown part is passed over, `toolset.ts:1177-1199`). Back in this app the prize reads "✓ Mario to Ann" though Ann does not hold it. One press on it clears it ("Ann no longer has it: nothing taken back"). The one loss in area G; it needs two copies of the app sharing a kept show |
| **A tile with a hidden value (`hideValue`)** | It keeps the tick through a save and **shows the real value**: in the caption, on phones, in the panel and in every name. On the board tile it shows the Tile shows words where some are typed, and the real value where none are. This is the feature itself and nothing can be done from this side: the changelog and `docs/making-games.md` say "An older version of the app doesn't hide the value. Update before you host a game that uses it." |
| A show with a value shown by the button, resumed there | Its repair drops record keys it does not know (`session.ts:2958`), so the entry is forgotten. Back in this app that value is hidden again, unless points count for it. Small, and named in `docs/saving.md` |

## 4.7 Phones (`buzzer/`)

No change to the protocol (`src/lib/buzzproto.ts`), the server (`buzzer/src/room.ts`) or the phone page
(`buzzer/phone/main.ts`), so there is nothing to deploy and no "older room" case.

- **T:** a tile with no answer step is sent as closed buzzers until U, the state a "host opens" game sends on every
  tile; phones say what they say for that ("Get ready… / Don't buzz yet"). No Pass is asked until U.
- **G:** a handed token is a row on that player's own sheet, as for any token given by hand.
- **H:** the host app writes the caption (`buzz.ts:1523`), so every phone page already deployed shows "Memes · ?".
  A result ("Right! +$400") follows a score event, which is what shows the value.
- No test contacts the real server: `justslides.mjs` and the one phone check for H start a local one with
  `startBuzzer()`.

## 4.8 One window, in one list

1. The kept answer slide of a tile with no answer step is in no reader that draws, offers or copies: not the panel,
   the info box (its Answer, and a card's "shows the answer" mark), Find, the cover targets on offer, the
   checklist's ⧉ Same as the answer, ＋ Multiple choice's first choice, nor the card bar (T.4).
2. The panel's words for a Just slides tile name no card, file, token, value or answer. The `📽️` mark is drawn by
   `hostMarks` only.
3. A prize is listed in the Give group only once viewers see it: uncovered, drawn for viewers (not a secret or
   see-through item), come in if its entrance is late, and with nothing over the stage. Before that no
   button, tooltip, `aria-label` or `data-` attribute holds its token's name, and nothing marks which cards give
   anything (G.4).
4. A 🔒 token is "a token" in the group, its ✓, its step, its toast and the played tile's menu.
5. A new token's name is typed into an empty box in the editor; nothing in a show reads a layer or file name.
6. A hidden value is "?" (or the tile's words) in every place of H.4's two tables, at Value 0 too. A step that names
   a tile ticked hidden keeps quiet words for good, whether or not the value showed when it was logged. No file
   under `src/play/` or `src/audience/` reads the tick (the guard).
7. A token given never shows a hidden value; Done's check on a hidden tile masks its amounts. The mask is the tile's
   value's alone: a pop-up's worth and a Daily Double's wager, which viewers know, read as they do today.
8. The status line's answer-key link says only that something is hidden, which the Hidden here row already shows.
9. The answer key is never drawn in the panel or on the stage.
10. The checklist is on stream before the game: a prize line names the round only; a line that names a tile is
    hushed for viewers, so it holds no hidden value.
11. **The stage keeps its size in every area.** The status line and the buzzers' row keep their one height; the Give
    group sits in the row the Hidden here group already comes and goes in; 👁 Show value changes words, not boxes.
    Each area's e2e file measures the stage's box before and after.
12. **One residue, named:** on a Just slides tile with a hidden value and a player picked, Done's check appears only
    when the tile is worth something (4.2, rule 2).

## 4.9 Round 4's text this replaces

| R4 | It says | Now |
| --- | --- | --- |
| W.3, `:339` | "Kept but unused on a wager tile: `noAnswer`… (they come back if the Type changes back)" | `setClueType` deletes `noAnswer` on any Type but Just slides; repair drops it from a wager tile (T.3). `mustPlay` is as R4 says |
| (A) `ops.ts:326` | "Its ✍, No answer, No Pass and 🎁 are left alone" | "Its ✍, No Pass and 🎁 are left alone" |
| W.4, `:378-379` | "No answer (`:714-725`) is hidden" on a wager tile | The tick is gone for every tile |
| W.4, `:392-394` | `KINDS` with a sixth entry, the ticks by `isWagerTile` | A seventh entry; the ticks by `isWagerTile` and `isJustSlides` |
| E.2, `:945`, `:948` | `recap` "unless No answer"; a tile's head lists "No answer" | `recap` unless `noAnswer` (unchanged in code); the head has no such tick; the body gains `plain` and `gives` |
| E.8 step 6, `:1086-1087` | its side-by-side look includes "a No answer tile" | "a Just slides tile". If this build's T step 7 comes after E6, E6's look is not taken again: T step 7 changes the tile's window on purpose |
| C.2 rule 2, `:1140-1142` | a tile marked No answer "has that mark taken off" by Paste question | T.2's three cases, in the Type's words; `hideValue` joins what is untouched |
| K, Q | the answer key's and the checklist's new sections | Unchanged. G's `cardLines` is inside `question()`, which K's sections call; G's `prizeProblems` is a function of its own |
| R | one placement rule | `mayLand`, `partnerSpot` and `room` each gain `!noAnswer` (T.2) |

`docs/SPEC.md:2747` ("No answer | A clue flag, not a clue type: any tile can be its slides alone") is the decision
answer 5 reverses; T.7 rewrites that row.

---

# Part 5. Build order

**After round 4 is joined:** W (its step 4 too), C, K, Q, N, R and E steps 1 to 5 in `main`, and E step 6 settled
either way. Every step is a commit or a few, straight to `main`, each with its changelog line under `## Unreleased`
where it has one. No version is bumped.

**Two lanes, built at the same time in separate checkouts. No file under `src/` is edited by both** (4.3).

- **Lane A, the library and the show:** T1, T2, T3, T4, T5, T6, then G1, G2, G3, then H1, H2, H3, H4, H5, H6.
  (T first: it is small, it unblocks lane B at its first step, and G's group and H's masking then go into a panel
  whose words for these tiles are settled. G before H: H2 moves every `clueName` call in play, G2's new ones
  included.)
- **Lane B, the editor:** the first half of G5 (`tokenitem.ts` and `TokensAdd.svelte` under RPG screens, nothing
  changed: it needs nothing from lane A), then T7, T8, then G4, the rest of G5, then H7, then the joined walk (4.4).

A good single order, for one builder: T1–T8, G1–G5, H1–H7, the joined walk.

**Where the lanes meet:**

- **T7 needs T1 in `main`** (`isJustSlides`, `setClueType`'s `slides`), and is **pushed only once T5 is** (its line
  promises the buzzers' rule). T8 needs T1.
- **G4 needs G1, G2 and G3 in `main`** (the setters, the group that hands a prize out, the checklist lines).
- **H7 needs H1 to H6 in `main`.** It is the step that makes a hidden value possible, so it goes last.
- **The three e2e files** are lane A's first and lane B's after (4.3). The joined walk is lane B's last step.
- **The words** of each area's tables are both lanes': neither rewords one without the other. The editor's line 3
  (T) and the show's rows 22 to 24, the Prize section's promise and the Give group, the tick's tooltip and 👁 Show
  value, each pair goes by one table.
- **`CHANGELOG.md` and the docs:** both lanes add to them; rebase before each push; the stamp at a push moves the
  lines.

**What is pushed together, never apart:**

- T7 after T5; T7's strip with the `lastTab` fix.
- G2 with `'prizes'` in `PARTS` and the guard's two files (both G1); G1's `pickUp` change with `hostops.test.ts`
  passing unchanged; G4 after G2.
- H4 with its sweep test; H7 after H6.
- Each area's docs paragraphs with the step that makes it visible (T7, G4, H7).

**Checks for a step:** `npm run build`, `npm run check`, `npm test`, `npm run format`, then the e2e files the step's
area names, by `node scripts/e2e-shard.mjs <names> --quiet`. The three new e2e files need no shard line: a file not
listed runs in `rest` (`node scripts/e2e-shard.mjs --check` after adding one). `npm run gate` in the background
before a push that ends an area. No test contacts the real buzzer server or GitHub.

---

# Part 6. Answers, choices and corrections

## 6.1 The owner's answers, and where each is built

| Answer | Built in |
| --- | --- |
| 1. Build it, with both helpers | G: the Prize section, "New token from this picture…", 💠 Tokens ▾ (G step 5), the answer key's card lines (G step 3) |
| 2. The give is pressed in the host panel | G.2 "The host panel: the Give group" |
| 3. A given picture stays as it is | G.2: no mark in play; "✓ Mario to Ann" in the group only |
| 4. Phone buzzers off until U; a pick is only a pick; existing tiles too | T.2 "phone buzzers", by `noAnswer` on any type |
| 5. The tick goes; a Type of its own; no Answer tab or box; a line | T.2 and T.3 |
| 6. Done's question only if the tile has a value | T.2 "Done's check" |
| 7. Hidden values, for any tile | H |
| Fold into the existing concept | T: a Type among Types, stored as today. G: RPG's pile, one runner, one add button. H: the Tile shows box and the hidden record |
| "Hidden until you show it" is one shared idea | H's kind `'value'` in `hidden.ts`; G asks `hiddenNow`; both under the guard |
| Token features work the same everywhere | `pileFits` and `pileStep` shared with RPG; the move question shared with ＋ 1; `TokensAdd` shared with RPG screens |

## 6.2 The spec's own choices

Each could go the other way; this is what is built unless the owner says otherwise.

1. **Just slides is stored as Standard with `noAnswer`,** not as a new type name, so no older app loses the tile.
2. **Older combinations are kept and played,** not repaired to one Type. Changing such a tile's Type takes its "no
   answer step" off, with a toast.
3. **Play goes by `noAnswer`, the Type by `isJustSlides`,** so answer 4 and answer 6 reach older combinations too.
4. **"Has a value" (answer 6) is read as "the check's buttons would give points":** the Amount box if the host typed
   a number, else the tile's value. A tile worth 0 whose 🎁 reward is the prize is not asked about, by the owner's
   words.
5. **Phones keep "Get ready… / Don't buzz yet"** until U: other words need a phone page change and a deploy.
6. **A Daily Double or partner clue placed at random never lands on a Just slides tile.** Today it can; this is a
   visible fix.
7. **A prize is offered on any tile's question slides,** not only a Just slides tile's (G.2 says why).
8. **A one-of-a-kind token someone else holds asks the existing move question;** an RPG pile keeps saying "not
   given" there (filed, 6.5).
9. **"✓ Mario to Ann" is a button that takes that give back.**
10. **Esc after a give closes the tile as played; ↩ Put back stays allowed** (see the questions at the end).
11. **The new token's name box is always empty.**
12. **A badge in the editor** on an item that gives, and none in play.
13. **The hidden value's words are the Tile shows box;** once hidden, a tile's Tile shows words give way to the value
    when it is shown.
14. **Points show a hidden value by the score log,** so a ✘ that costs nothing and a ＋ Give of another amount show
    it too, and Undo hides it again.
15. **"(row 3)" on a bare "?"** in a name, so two hidden tiles of a category can be told apart in lists.
16. **`V`** is the key. With no key it would be the button and the menu line alone.
17. **A row and a category are hidden by a menu command that ticks each tile,** not by a setting. A row added later
    is not hidden. These two commands are the one part of H that can be left out with nothing else changing.
18. **No Show value button on an open Daily Double or an Everyone wagers tile while it is up.**
19. **In one window the status line of a tile with no answer step links to the answer key while something is
    hidden.** New in the join: it is how the host reaches answer 1's "what each covered card holds".
20. **Done's check reads the real amount on a hidden tile** (4.8, item 12).
21. **With nobody selected, the one player marked right on this visit gets the prize before the tile's picker.**
    One step more than answer 2's words, because every ✔ clears the selection (G.2 "Who receives"; a question at the
    end).
22. **The picture's section is called "💠 Prize",** not "Gives": the tile's head already has "🎁 Gives…" for a ✔
    Right's reward. The 🎁 button keeps its label and gains one tooltip sentence.
23. **A token made from a tile's slide is always the same kind** (on the plates, one of a kind, coloured), by
    either way of making it, and its name is typed first. RPG's "＋ Add new token…" keeps making its "Token N".
24. **A step that names a tile ticked hidden keeps the hidden name for one window for good,** also after the value
    has shown (H.2).
25. **A tile whose face is only a picture keeps it,** hidden or shown: no "?" and no number is drawn over it.
26. **Until U, 0 only lets go of the pick and ↺ Reset is not drawn,** so answer 4 ("off until the host presses U")
    has no back door.
27. **An inherited 🎁 (a row's or a category's) stays on a Just slides tile,** as it does on a No answer tile today.
28. **The Just slides line's last sentence goes by the game:** the buzzers' when it has them on, else none. (✍ had words
    of its own until 2026-12-11.)

## 6.3 What the join changed in the three parts

| Part | It said | Joined as |
| --- | --- | --- |
| The Type | The status line of a Just slides tile never links to the answer key | It links to it in one window while something on the slide is hidden (6.2, 19) |
| The Type | A new e2e file is "added to a shard" | It runs in `rest` by itself; no shard line (`scripts/e2e-shard.mjs:56`) |
| The Type | Round 4's W step 4, E step 6 and C might not be in: both cases given | W step 4 and C are in by then; only E step 6 has two cases |
| The Type | Its question 2 (a reward-only tile), 4 (the phones' words) and 5 (an older combination's Type changed) were for the owner | Settled here (6.2: 4, 5, 2) |
| The Type | Esc and Put back left to the gives part | Esc counts a give; Put back does not (4.2, rule 3) |
| The gives | "What Enter does on a Just slides tile is the Type part's to say" | Unchanged: Enter with one player picked is ✔ Right, as on any tile. Named in the questions |
| The gives | The checklist lines were in its editor step | Lane A's, with the answer key (G step 3), so no file is in both lanes |
| The gives | `tokenItem` in `prizes.ts` | In `src/editor/tokenitem.ts`, so RPG's button can be lifted with nothing from lane A |
| The gives | Lines at `6a06d7ee` | Moved to `bfac9d90`: the `<CoverRow>` mount is `HostPanel.svelte:1869`, `escIsDone`'s read `Play.svelte:5889`, Put back's `:5645` |
| Hidden values | The Done check's buttons "✔ Right Ann ? ▶ board" | "+?" and "−?", as every other masked amount |
| Hidden values | Just slides: "nothing special" | The same, with the two rules written out: a give leaves the value hidden; Done's rule reads the real amount |
| Hidden values | Build after W step 3 | After all of round 4, with T and G before it in lane A |
| Hidden values | The tick under the Value box | The same, with a fallback beside the box if the head grows a line (H.2) |
| All three | Their own file lists and steps | One table of shared files, two lanes, one order (4.3, Part 5) |

## 6.4 Where this differs from the review

1. **A Type, not a tick** (answer 5). The review turned a new Type down; the owner chose it. It is still not a new
   stored type.
2. **Buzzers and the Done check are built** (answers 4 and 6); the review left the second as a choice.
3. **↩ Put back is not greyed after a give.** The review put the test inside `clueScored`; that block guards double
   scoring, and a prize cannot be given twice. Only Esc changes.
4. **A one-of-a-kind token someone else holds asks to move it.** The review had it refused in words.
5. **The ✓ takes a give back** (a moved one, back to who held it). The review had only Ctrl+Z, and left the
   older-app case with no way out.
6. **A 🔒 token is "a token", with its card's words,** so two can be told apart.
7. **The receiver has one step more:** the one player marked right on this visit, before the tile's picker (6.2,
   21). (The review's Done rule, "not asked about a player given a prize", is built as the review wrote it: G.2.)
8. **No paste strips the field** but the one onto the stage in a show.
9. **A badge in the editor.** Not in the review; answer 5 asks that a setting show in the editor.
10. **"to", not "→"**, in "✓ Mario to Ann": the owner's words.
11. **Hidden values** are new: not in the review at all (answer 7).

## 6.5 To file, not part of this

- An RPG pile of a one-of-a-kind token someone holds says "not given" where a prize asks to move it.
- An RPG pile under its card can toast its token's name in one window: the refusals return before the hidden
  handling (`hostops.ts:1033-1037`; read, not run). Lifting `pileFits` does not change it.
- Covering several selected pictures at once.
- A tile that costs something (a ticket, a trap): the plate chip's − 1 stays the way.
- The 🙈 Hidden here row lists a 🎡 / 🎲 tile's question slide's cards while the wheel or dice is still up
  (`CoverRow.svelte:17` reads `slideOnStage`, which has no tool test: G.2 rule 2; read, not run). It names cards,
  not what is under them, so it tells nothing; noted while reading for the Give group.
- A text box placed for a token does not follow the token's rename (RPG's pile words too).

## 6.6 What the review of this spec changed

Twenty-two findings, each checked against the code (lane A at `4e6bb31e`, `main` at `dec4629a`). All were real;
where a finding's own fix was not taken, the last column says what was done in its place.

| # | Finding | Where it is fixed | Not taken from the finding |
| --- | --- | --- | --- |
| 1, 9 | `worthHidden` also masked a pop-up's worth and a Daily Double's wager | H.4 "One flag": off under a pop-up and at a Daily Double's question | |
| 2 | The status line said the slide's place twice | T.2 `clueSay`, words row 19 | |
| 3 | `coveredItems` skipping the kept slide made saved Show / Hide buttons say "no longer exists" | T.4: found and marked `kept`; only the picker leaves it out; words 14d | |
| 4 | A 🎡 / 🎲 tile's prize was named while the wheel was still up | G.2 "What it lists", rule 2 | |
| 5 | "Viewers can see it" missed secret, see-through and late items | G.2 rule 5 | A late item is listed once it has come in (a clock in `GiveRow`), not left out for good |
| 6 | After ✔ Right the receiver flipped to the tile's picker | G.2 "Who receives", step 2; a question at the end | |
| 7 | Taking back a moved prize lost the token | `PrizeGiven.from`, G.2 "Taking one give back" | |
| 8 | A double-click gave and took back | G.2 "One double-click is one press" | |
| 10 | The keys table said Enter with nobody picked goes on | T.2's keys table; question 2's second option reworded | No change to Enter is built |
| 11 | "Hide value" and steps logged while shown kept the true value | H.2: `clueSaid` goes by the tick | |
| 12 | An emptied Amount box greyed ✔ with nothing to show why | H.4 "The Amount box" | |
| 13 | V on an open hidden Daily Double said the value isn't hidden | H.2: a third hint | |
| 14 | 0 and ↺ Reset opened the buzzers before U | T.2 "phone buzzers", rule 5 | |
| 15 | Two controls called "Gives" | G.2: the section is "💠 Prize"; T.2's settings table for an inherited 🎁 | The 🎁 button's label is not changed (every tile's; tests read it): its tooltip is |
| 16 | Done still asked about a player just given a prize | G.2 "Done's check"; T.2; 4.2 rule 2 | "Value 0 means no question" is the Value box's tooltip, not one more sentence in the line |
| 17 | The kept answer turned up through the checklist's ⧉, Multiple choice, the card bar, the info box | T.4's table, six new rows | |
| 18 | "＋ Add new token…" on a tile made a token not on the plates, named "Token N" | G.2 "A new token made here" | RPG's own button is not changed |
| 19 | The line promised U on a ✍ tile | T.2 "The line" | |
| 20 | Still "a question" in the checklist, Find and History | T.4's table, three new rows; words 14a to 14c | |
| 21 | Words typed in Tile shows do not hide the value, and nothing said so | H.2: the box's tooltip with the tick off; a question at the end | |
| 22 | The tick promised "?" on a picture tile | H.2 "A tile with a picture": the face is left alone, and the editor says so | A number is never drawn over a picture-only tile |


---

# Questions only the owner could settle: all settled (2026-12-10)

The owner was asked 2, 4, 5 and 6 and took the first option of each; 1 and 3 stood at their first option, and the
owner was told so. Told, the owner changed 1 and kept 3: the decisions after the release, below. Everywhere else the
first option is what is built.

1. **✍ Everyone answers on a Just slides tile.**
   - **It stays offered, as on Standard (recommended, and built first; the owner changed it, below).** Tiles that have
     both today lose nothing. The gap in T.5 stays: the typed answers never close, so they cannot be judged, and
     in one window the host never sees the words.
   - Not offered on Just slides. Today's tiles that have both become an older combination, with the line and the
     button of T.2.

2. **Enter on a Just slides tile.** Today, on every open tile, Enter is the judging key and N is the going-on key:
   Enter with nobody picked gives nothing and says to pick a player first; Enter with one player picked is ✔ Right.
   - **Unchanged (recommended).** Enter with one player picked is ✔ Right for them: it is how the tile's points and
     its 🎁 reward are given. Enter with nobody picked does nothing but say so. The cost: a host who picks a player
     only to give them a prize and then presses Enter to move on marks them Right (on a tile worth 0: a mark of 0,
     the Right sound, "Right!" on their phone, and a hidden value shown as $0). N and the blue button never do this,
     and one Ctrl+Z takes it back.
   - On a tile with no answer step where ✔ would give nothing (worth 0, no 🎁 reward due), Enter goes on as N does,
     with a player picked or not; ✔ Right stays on its own button. Answer 6's reasoning, taken to the key. One more
     rule for the host to learn; the Enter hints, the keys list and `clueStep`'s `enterIsNext` must follow it, and
     it is a step of its own in T (after step 6), with its tests.

3. **A game without phone buzzers: the one player picked on a Just slides tile.**
   - **Unchanged: they are shown as answering on the stage, as on any tile (recommended).** Answer 4 is about phone
     buzzers; without them there is no U to turn "answering" on later.
   - Nobody is shown as answering on these tiles in any game. Picking who gets a prize then never lights a plate; a
     host who does want it has no way to get it there.

4. **↩ Put back after a prize was given.**
   - **Still allowed (recommended).** The tile stays on the board with that prize taken: a wall of prizes opened
     again and again. A prize cannot be given twice, so nothing is risked.
   - Greyed, as after points (what the review described). The tile can still come back from the played tile's menu
     or the 📜 Log, in two more presses.

5. **Who gets a prize right after a ✔ Right, with nobody selected.** Answer 2 says "the selected player or else
   whoever picked the tile". The app lets go of the selected player after every ✔ or ✘.
   - **The one player just marked right on this tile, then whoever picked it (recommended; what this spec
     builds).** On a question that also holds a prize: Ann picks the tile, Bob buzzes and is marked right; the
     button keeps reading "Give Bob:". On a tile where nobody is marked right (the owner's prize tiles), nothing
     differs from answer 2.
   - Answer 2 to the letter: after the ✔ the button reads "Give Ann:" (she picked the tile). The host must pick Bob
     again by number before giving, which with phone buzzers shows him as answering again on the phones.

6. **Words typed in Tile shows, on a tile not ticked 🙈 Hidden in play.**
   - **As today, and the box's tooltip now says so (recommended).** The board tile reads the words all game; the
     value is still said once the tile opens (caption, phones, panel). Hiding it everywhere takes the tick under
     Value. No game already made changes.
   - Typing words there in the editor also ticks 🙈 Hidden in play for that tile (the maker can untick it). Closer
     to answer 7's own words, one click fewer. Games already made are not touched, but a maker who wants only a
     label on the tile ("FREE", a name) gets a value hidden in play unless they notice the tick.

Not a choice, but to know before it ships: **an older version of the app does not hide a hidden value** (4.6). The
changelog says to update before hosting.

---

# The owner's decisions after the release (2026-12-11)

They win over anything above.

1. **✍ Everyone answers is not for a Just slides tile** (question 1). Told "Everyone answers can still be ticked on a Just
   slides tile, but the typed answers can't be judged together there", the owner said: "Disable the box".
   - The box, and its line in the tile's menu, are greyed and unticked, with why (there is no answer to judge the typed
     ones against) and that a Standard tile has it.
   - The saved tick and the multiple choices are **kept, with no effect**, as the answer slide is and as the tick already
     sleeps on a Daily Double. Pick Standard and they are back.
   - So an older tile with both plays without typed answers everywhere: its phones have buzzers, off until U, and Pass
     from then; the stage has no choices; the host's board marks it 📽️; 🚫 No Pass is its author's again; the checklist,
     Find and the 🖨 Answer key say nothing of its typed answers or choices. One test says whether a tile takes typed
     answers, `takesTyped` (`model.ts`), and nothing that plays or checks a game reads `Clue.everyone` itself.
   - A 💰 Everyone wagers tile keeps its own "Players type their answers" tick.
2. **Without phone buzzers, the player picked still shows as answering** (question 3, its first option). The owner: that's
   fine, "because it might be treated like a daily double type of scenario where the selected player alone gets to do a
   fun task. However it is possible it might also extend to the other players so opening buzzers or a selection for that
   should still be available."
   - Nothing had to change. Without phone buzzers: more players can be picked by number or click, or everyone with 0, and
     points and prizes can go to any of them (the stage names a player only while one alone is picked).
   - With phone buzzers: before U a pick is only a pick; U (and 🔔 Open the buzzers) opens them for everyone, with a player
     picked too, and after that player was judged right or wrong; more can be picked by hand at any time.
   - Both are in `tests/e2e/justslides.mjs`.
