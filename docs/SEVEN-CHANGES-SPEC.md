# Seven changes: specification

Status: to build. Written 2026-12-17 from the owner's seven requests and the answers given that day. Each section is
one request, can be built on its own, and ends with the calls made in the owner's place ("Calls made (owner may veto)").

| # | Request | Section |
|---|---|---|
| 1 | Board game: change the dice while hosting; a better Dice choice in the editor | §1 |
| 2 | Adventure: the host box with no sideways scrolling and nothing cut off | §2 |
| 3 | Partner clues: buzzers, races and selections (the picker against the others) | §3 |
| 4 | Passing: final by default in new games, and everyone sees who passed | §4 |
| 5 | Buzzer page: side by side on desktop and landscape | §5 |
| 6 | 👥 Their sheet and the Bank's New token box open in sight | §6 |
| 7 | Videos on the stage during a game | §7 |

Where sections meet: §3's guessers get the phone's Pass button, which §4 changes; §4 adds a who-passed line to the
buzzer page, which §5 places in the side-by-side layout; §2's compact New token box is the one §6 brings into sight.


---

# 1. Board game: change the dice while hosting

**The request.** The host changes what a board-game round moves by **during the game**: picks from the standard dice
and the game's saved dice, or types their own. And the editor's bare **Move by › Dice** text box is handled better.

**Settled (the owner's answers and the calls made for this section).**

- The change lasts **for the rest of the round**, **tonight only**. It is **one 📜 Log step** (Ctrl+Z takes it back),
  and it joins **💾 Keep for next time** as ✎ Edit board's changes do.
- The control shows on **every** board-game round. It is the editor's whole **Move by** choice, so the host can switch a
  wheel round or a one-space round to dice and back.
- d100 stays in the list. One list (`QUICK_DICE`) for every picker.
- **One shared picker component** for the editor and the host.

Nothing here is built. Every claim about "today" is read from code in `main` at `36d80e8b`, not run. Every line number
comes with the function's name or the words on the line: **find the place by those**, not by the number.

## 1.1 Today

- **The model.** `BoardGameRound.mover` (`src/lib/model.ts:4202`):
  `{ kind: 'dice'; dice: string; diceId?: Id } | { kind: 'wheel'; wheel: Id } | { kind: 'step' }`. A new round has
  `{ kind: 'dice', dice: 'd6' }` (`src/lib/boardgame.ts:119`). `linkMoverDice` (`model.ts:3968`) links a dice text to
  saved dice of that id or exact name when a game is loaded.
- **Play reads it live** from the played copy of the game (`app.playGame`). `rollMover`
  (`src/play/boardgame/bgops.ts`, about `:710-749`) rolls `moverPreset(game, round)` (`boardgame.ts:716`, saved dice by
  `diceId`), else `parseDice(m.dice) ?? d6`. `moverDiceName` (`bgops.ts:636`) names them. The turn box's slot
  (`BoardHost.svelte` `rollWords` `:188`, `slot` `:194-209`), the blue button (`src/play/host/goon.ts`, `turnOf` about
  `:2029-2059` and the one-space branch `:2227`), the status line (`HostPanel.svelte` `boardHow`, `:613`), the keys box
  (`Play.svelte` `boardMoment`, about `:6265`), `src/play/host/midgame.svelte.ts` (`boardEnter`, `:291-333`), W
  (`Play.svelte` `wKey`, about `:7493`) and the stage's turn banner (`BoardGameStage.svelte:323`, the 🎲 / 🎡 sign
  before "Ann’s turn") all read `round.mover` as it is now. They are reactive: none needs a change to follow a new mover.
- **Nothing in play writes `round.mover`.** No file under `src/play` assigns it.
- **The Steps count** is Play's `bgSteps` (`Play.svelte:797`, bound to BoardHost's `steps`): emptied only by a new turn
  (`bgTurnKey`) and a move, not by a step, so a Move by change leaves it. One space a turn has no Steps box and Enter
  ignores the count there (`boardEnter`, `[steps, way] = [1, ways[0]]`), but the keys box would still say
  `▶ Move Ann: 5` from it (`boardMoment`, `bgSteps ? VERBS.move(bgSteps).label : …`). 1.5 empties it for one space.
- **A roll on screen** is its own copy: a dice overlay carries its preset and an `o.mover` flag. `isMover`
  (`bgops.ts:643`) is true for a dice overlay with `o.mover` (whatever the round moves by now), and for a wheel overlay
  **only while** `round.mover.kind === 'wheel'` and its `wheelId` is the round's. `moverResult` (`bgops.ts:680`) gives a
  dice overlay's count only while `round.mover.kind === 'dice'`. So a change of **kind** (dice ↔ wheel ↔ one space) or of
  wheel changes what a roll already on screen counts as. And dice changed for other dice leave a landed roll whose own
  ↻ Roll again rolls **its own** preset, the old dice: the mover's tool box (`src/play/host/ToolsControls.svelte:304`,
  `rollDice(…, o.preset, o.mover, true)`, handed to BoardHost as its `mover` snippet) and the stage menu's line
  (`Play.svelte`, about `:6071`). D (`rollMover`) reads the round, so D would roll the new dice and the box beside it the
  old. 1.5 settles both.
- **Undo.** `capture()` in `src/lib/toolset.ts` keeps, for the game, `setting:<key>` and `rules:<roundId>` (`:1192-1193`,
  `ROUND_RULE_KEYS` `:1385`) and `board:<roundId>` = spaces, start, zones' buttons (`:1197-1203`, put back by `putBoard`
  `:1370`). `mover` is in none of them, and `startStep` logs nothing when no part differs (`if (!keys.length && …) return`).
  A change to `round.mover` made today would have no step. Play's Undo and Redo are `undoOnce` / `redoOnce`
  (`Play.svelte` about `:4753` and `:4803`), each followed by its `…Follow(a, …)` helpers; `GAME_PART` (`:1475`) also
  decides what `forgetGameParts` strips on "Resume with my edits" (`App.svelte` about `:1034`).
- **💾 Keep for next time** (`boardedit.svelte.ts` `editKeep` `:324`; `src/lib/boardedit.ts` `keepBoard` `:153`) copies
  `spaces` and `start` only. Its button is in ✎ Edit board's panel (`BoardEditPanel.svelte`, about `:146-153`).
- **The editor** (`src/editor/boardgame/BoardGameEditor.svelte`, the settings row from about `:862`): a **Move by**
  `<select>` (🎲 Dice · 👣 One space a turn (pick the way) · 🎡 each wheel · ＋ Add wheel… · ＋ Add dice…), then, for
  dice, a second control: `Dice <input class="n" list="bg-dice">` with a datalist of the saved dice's names.
  `setMoverDice` (`:86-94`) writes every keystroke to the round. What is wrong with the box:
  - it is 80 px wide (`.n`, about `:1451`): a saved name is cut off;
  - its list offers only saved dice, and a datalist filters by what is in the box: with "d6" there, nothing else shows;
  - half-typed text ("2d") is the round's dice for a moment, shows "⚠ Not dice the app knows", and is saved if the
    author stops there (it then rolls a d6);
  - a typed change has no named undo step of its own;
  - two controls ask one thing: Move by has "🎲 Dice" and "＋ Add dice…", and the box beside it picks which dice.
- **Other dice pickers** stay as they are: the host's 🎲 Dice tool (`src/play/host/ToolLauncher.svelte`, `rollCustom`
  `:298-302` and the menu about `:365-382`) **rolls**, it sets nothing; a dice tile's select (`ClueEditor.svelte:390-402`)
  is the shape this section copies. `QUICK_DICE` and `parseDice` are in `src/lib/tools.ts:160-181` (1–20 dice of 2–1000
  sides), and beside them `STD_DICE = 'std:'` (`:185`), the prefix a dice tile's standard dice already use.

## 1.2 What it becomes, in one paragraph

One component, **`src/lib/MoveBy.svelte`**, is the whole Move by choice: a native `<select>` that lists the game's
dice, the standard dice, "✎ Type your own dice…", one space a turn and the game's wheels, and a small box of its own for
typed dice. The editor uses it in place of its Move by select **and** its Dice box (one control, not two). The host gets
the same component in the turn box. A host's pick is one logged step on the played copy of the game, kept in a new
`mover:<roundId>` part so Undo and Redo put it back, and 💾 Keep for next time copies it to the editor's game with the
board.

## 1.3 The model and the shared logic

**No saved field is added or changed.** `mover` keeps its shape, so every older game opens as before, and a game saved
by this version opens in an older one. No migration, no repair step.

In `src/lib/model.ts`, beside the field: `export type Mover = BoardGameRound['mover'];` (a name only).

In `src/lib/tools.ts`:

- `export const DICE_HOW = 'Use dice like d20 or 2d6: 1–20 dice of 2–1000 sides';` The one sentence for refused dice.
  `ToolLauncher.svelte`'s `rollCustom` toast uses it too (its words today, "Use dice notation like d20 or 2d6: 1–20 dice
  of 2–1000 sides", change to these: update any test that quotes them).
- ``export const diceNotation = (d: { sides: number; count: number }) => `${d.count > 1 ? d.count : ''}d${d.sides}`;``
  ("3D4" → "3d4", "1d6" → "d6"). If the file already has one that does this, use it.

In `src/lib/boardgame.ts`, beside `moverPreset` (`:716`), pure and unit-tested:

| Function | What it gives |
| --- | --- |
| `moverValue(game, m: Mover): string` | The select's value for a mover. `'step'`; a wheel: its id (a deleted wheel's too); dice with a `diceId`: `'id:' + diceId` (deleted dice too); dice without: `STD_DICE + label` when `parseDice` reads the text and `diceNotation` of it is a `QUICK_DICE` label; else `'own'`. |
| `moverPick(game, value: string): Mover \| null` | The mover a picked value means. `'step'` → `{ kind: 'step' }`. `'id:<x>'` → `{ kind: 'dice', dice: <its name>, diceId: x }`, null when the game has no such dice. `'std:<label>'` → `{ kind: 'dice', dice: label }`, **then linked** as `linkMoverDice` would on load: when the game has saved dice whose id or exact name is the label, the mover is those dice (`dice: name, diceId`). Any other value: a wheel of that id → `{ kind: 'wheel', wheel }`; else null. |
| `moverTyped(game, text: string): Mover \| null` | Typed dice. Saved dice whose name is the text (trimmed, any case: "big dice" is "Big Dice", as `setMoverDice` does today) → linked. Else `parseDice` reads it → `{ kind: 'dice', dice: diceNotation(…) }`, then linked by exact name as above. Else null. |
| `moverWords(game, m: Mover): string` | What a step and a toast call it: `🎲 2d6`, `🎲 Big Dice` (the saved dice's name now), `👣 One space a turn`, `🎡 Steps wheel`; `🎲 deleted dice` and `🎡 deleted wheel` for those; dice text the app can't read: `🎲 d6` (what it rolls). |

Why `moverPick` links at pick time: a reload links "d6" to saved dice named "d6" anyway (`linkMoverDice`), and a Move by
the load has to link starts the editor's history again (`src/editor/roundtools.svelte.test.ts:61`). Linked at the pick,
play, a reload and the editor's history agree. The editor's select does this today (`linkMoverDice` in its `onchange`).

`'std:'` is `STD_DICE` from `tools.ts` throughout (import it; don't write the string again). Reserved values, exported from `boardgame.ts`: `MOVER_OWN = 'own'`, `MOVER_TYPE = 'type'`, `MOVER_ADD_WHEEL =
'new-wheel'`, `MOVER_ADD_DICE = 'new-dice'` (the two last are today's `NEW_WHEEL` / `NEW_DICE`,
`BoardGameEditor.svelte:97-98`: keep the strings, the e2e files select by them). `'step'` and a bare wheel id stay the
values they are today.

## 1.4 The shared picker: `src/lib/MoveBy.svelte`

Props: `game: Pick<Game, 'dice' | 'wheels'>`, `mover: Mover`, `onpick: (m: Mover) => void`,
`onadd?: (kind: 'wheel' | 'dice') => void` (the editor only: without it the two ＋ lines aren't listed),
`small?: boolean` (the host's row), `disabled?: string` (why it can't be changed now: the select is disabled and this
is its tooltip), `title?: string`.

It never writes the round itself: it calls `onpick` with a whole new mover, and only when that differs from `mover`
(compare `JSON.stringify`).

**The select.**
`<label class={small ? 'small' : 'field'}>Move by <select class:small aria-label="Move by" value={moverValue(game, mover)}>`.
Its options, in this order, with these exact words:

1. Only when it is the round's now, one of:
   - `⚠ Deleted wheel — pick another` (value: the wheel's id; today's words, `BoardGameEditor.svelte` about `:884`);
   - `⚠ Deleted dice — pick another` (value `id:<diceId>`; `ClueEditor.svelte:392`'s words);
   - value `own`: `🎲 3d4` for typed dice the app reads, or `⚠ “banana”: rolls a d6` for text it can't (a game saved
     with such text still opens, and still says so).
2. `<optgroup label="This game's dice">`, only when the game has saved dice: `🎲 {name}`, value `id:{id}`.
3. `<optgroup label="Standard dice">`: each `QUICK_DICE`, `🎲 {label}`, value `std:{label}` (d4, d6, d8, d10, d12, d20,
   d100, 2d6).
4. `✎ Type your own dice…` (value `type`).
5. `👣 One space a turn (pick the way)` (value `step`; today's words).
6. `<optgroup label="Wheels">`, only when the game has wheels: `🎡 {name}`, value: its id.
7. With `onadd`: `＋ Add dice…` (`new-dice`), `＋ Add wheel…` (`new-wheel`).

`onchange`: read the value, then **put the select back** to `moverValue(game, mover)` at once (it follows the round, not
the click: a refused or pending pick must not leave it saying something the round isn't; today's code does this for
"＋ Add dice…", about `:873`) and `blur()` it (as the turn box's 📍 Send … to… does: a focused select would take the
host's keys). Then: `type` → open the typing box; `new-dice` / `new-wheel` → `onadd(kind)`; else
`const m = moverPick(game, value)`, and `onpick(m)` when it isn't null.

**The typing box**, drawn right after the select while open, in the same row (it wraps; it never scrolls sideways):
`<input aria-label="Your own dice" placeholder="2d6, d20, 3d4" title="How many dice and how many sides, like 2d6 or d20 (up to 20 dice of 2 to 1000 sides), or the name of this game's saved dice">`,
a button **Use these dice**, a ghost button **Cancel**. It opens focused, holding the round's typed text when the
round's value is `own` (so "3d4" can be made "4d4"), else empty.

- Enter in the box, or **Use these dice**: `moverTyped(game, text)`. A mover → `onpick`, and the box closes. Null → the
  box stays open with the text in it, and after it a line `<span class="warn small" role="status">{DICE_HOW}</span>`.
  **Nothing is written to the round until the text is accepted**: "2d" is never the round's dice.
- Esc in the box, or **Cancel**: it closes, nothing changes. Esc there must not reach the host's keys
  (`stopPropagation`), and Enter must not be the show's Enter.
- Leaving the box (blur) neither commits nor closes: only the two buttons and the two keys do.
- While `disabled` is set, the box closes.

Width: the select is as wide as what it says, at most `14em` in the host's row (`small`) and `100%` of its field in the
editor; the typing box is `9em`. No fixed 80 px.

A native `<select>` on purpose: it never overflows the panel, the turn box's neighbours are selects (📍 Send … to…, and
📍 Spaces… on the row above), and it works by keyboard and touch with no new pop-up code. No parallel pop-up, no new
window.

## 1.5 The host: Move by in the turn box

**Where.** `src/play/boardgame/BoardHost.svelte`, the `turnPart` snippet (about `:617`), the row `data-turn-box`
(about `:620`): right after `<span class="first" … data-turn-next>` and **before** the
`{#if round.mover.kind === 'step'} … {:else if slot && !inZone} … {/if}` block, so it is there for dice, a wheel and one
space a turn alike, and on the turn of a player in a zone. Before the slot, not after it: beside the stage the turn part
sits at the column's foot above the blue button, and the slot must stay within 96 px of it (`docs/SPEC.md` "A board
game's box"; `tests/e2e/hostlayout.mjs` about `:1033`, `turnReach`). A line the select or its typing box adds before the
slot leaves the slot where it is; one added after it would push the slot up. So beside the stage it has a line of its
own: `.bh.side [data-move-by] { flex: 1 0 100%; }` (the row is `display: flex; flex-wrap: wrap`, `.row` about `:796`,
and `.first` already takes a whole line), so the slot, Steps, ⤺ Move back and 📍 Send … to… wrap exactly as today.
Under the stage it shares the line with the slot. The span itself is `display: inline-flex; flex-wrap: wrap;
align-items: center; gap: 6px`, so the select and its typing box wrap together.

```svelte
<span data-move-by>
  <MoveBy
    small
    {game}
    mover={round.mover}
    disabled={rolling ? `Still ${round.mover.kind === 'wheel' ? 'spinning' : 'rolling'}…` : undefined}
    title="What this round moves by, from now to the end of the round ({app.playerOnly ? 'this game only' : 'tonight only'}). Shift+D"
    onpick={changeMover}
  />
</span>
```

(`rolling` is the file's own derived value, about `:182`: the round's own dice or wheel still going, under the scores
too. BoardHost already has a prop named `mover`, the tool box snippet: the type is imported as `type Mover`, and the
snippet keeps its name.)

No `onadd`: saved dice and wheels are made in the editor (the host types their own dice instead). The turn part isn't
drawn while ✎ Edit board is open (`:394-399`), so neither is Move by: the same as the rest of the turn box.

It is in the host panel's row: **the stage keeps its size**, and the row already wraps. Beside the stage (`side`) the
row is a narrow column: check there that 📍 Send … to… is still reachable and nothing scrolls sideways (1.10).

**The change.** New in `src/play/boardgame/bgops.ts`, after `rollMover`:

```ts
/** The round's own roll or spin on screen (under the scores too) put away: Move by changed what it was rolled for. */
export function putMoverAway(round: BoardGameRound, live: Live): void {
  const o = toolOverlay(live);
  if (!isMover(round, o)) return;
  if (live.overlay === o) live.overlay = null;
  else if (live.overlay?.kind === 'scoreboard') live.overlay.under = undefined;
}

/** The host's Move by, mid-game: what the round moves by from now on (tonight only), one step. Why not, or null. */
export function setMover(game: Game, session: Session, live: Live, mover: Mover): string | null;
```

(`putMoverAway` reads `isMover` with the round as it is **now**: call it before the round's mover changes. The scores'
`under` is put away the way `src/lib/overlay.ts:644` and `midgame.svelte.ts:140` do it.)

1. No board round → `'No board'`. The same mover as now (`JSON.stringify`) → null, nothing done.
2. The round's own roll or spin still going (`isMover(round, o)` for `toolOverlay(live)`, and
   `Date.now() < overlayDoneAt(o)`) → `'Still rolling: wait for it to land'` / `'Still spinning: wait for it to land'`
   (the select is disabled then; this is for the key and for a race).
3. ``const text = `Move by: ${moverWords(game, mover)} (was ${moverWords(game, round.mover)})` ``, e.g.
   `Move by: 🎲 2d6 (was 🎲 d6)`, `Move by: 🎲 d20 (was 👣 One space a turn)`.
4. `putMoverAway(round, live)`, **before** the change. The round's own landed roll or spin is put away, whatever
   changed, as a move puts it away (`src/play/host/midgame.svelte.ts`, the `app.live.overlay = null` lines about
   `:345-403`). Without this a d6 on screen would stop filling Steps after a change of kind, a movement wheel on screen
   would turn into a side wheel that blocks D ("Put the 🎡 … away first", `sideWaits`, `bgops.ts:670`), and after dice
   for other dice its tool box's ↻ Roll again would roll the old dice while D rolls the new (1.1). A side roll (a
   space's, 🎲 Dice) isn't the round's, and stays. Steps keeps its number (Play's `bgSteps`, not a step).
5. `logged(session, text, () => (round.mover = mover), game);` (with `game`: the part is the game's, 1.6). No `quiet`
   text: nothing in it is secret (1.9).
6. `announce(text)`; return null.

In `BoardHost.svelte`: `function changeMover(m: Mover)`: `const why = setMover(game, session, app.live, m)`; `why` →
`hint(why)`; else, when `m.kind === 'step'`, `steps = null` (the bound Steps count: one space a turn has no Steps box,
Enter moves one space whatever it holds, and the keys box would go on saying `▶ Move Ann: 5`; 1.1), then a toast of the
step's words and how long it lasts:
`Move by: 🎲 2d6 (was 🎲 d6) · tonight only (💾 Keep for next time is in ✎ Edit board)`; in a player-only file
(`app.playerOnly`): `… · this game only`. Use the toast this file already uses (`hint`).

**What the host sees after it.** All from today's reactive reads, no new code: the slot says `🎲 Roll 2d6` (or
`🎡 Spin to move`, or the → ways for one space a turn), and the blue button `🎲 Roll ▶` / `🎡 Spin ▶` / `▶ Move Ann: 1`
or Pick the way (`goon.ts` about `:2227-2249`: it names no dice); the turn box's first line, the status line
and the keys box switch their words; D and W do the new thing; the stage's turn banner shows 🎲, 🎡 or no sign. The
viewers' window gets the game as it gets ✎ Edit board's changes (`pushGame`, `src/lib/sync.svelte.ts:591`). Phones are
sent rolls, not `round.mover`: no buzzer Worker change, no room to deploy.

**Mid-turn, each case.**

| When Move by is changed | What happens |
| --- | --- |
| Before the roll | The next roll (D, the slot, the blue button) is the new mover's. |
| While the round's own dice roll or its wheel spins | Not possible: the select is disabled ("Still rolling…"). |
| A landed roll or spin, not moved yet, to other dice or another wheel | The roll or spin is put away. Steps keeps its number: Enter moves by it (the slot says `▶ Move Ann: 5`). D rolls the new dice (spins the new wheel) and its count replaces Steps', as a roll again does today. |
| A landed roll or spin, not moved yet, to one space a turn | The roll is put away and Steps is emptied (`changeMover`): the → ways show, Enter takes the only way on. |
| After the move (the turn is played) | The roll still on screen is put away. The change counts from the next turn. |
| At a fork | Allowed. The fork goes on with the steps it has left (`bs.fork.stepsLeft`). |
| Spaces act by themselves, in the beat between landing and the move | `midgame`'s self-move (`src/play/host/midgame.svelte.ts` `selfMove`, `:443-458`) checks the overlay's `nonce` and `isMover` when it fires: the roll was put away, so it does nothing, and the host moves by Steps with Enter. No change needed there. |
| A side roll up (a space's "🎲 Roll d6", 🎲 Dice) | Allowed: it isn't the mover's, and stays. |
| Under the round's title card | Allowed (nothing rolls there). |

**Undo and Redo.** Ctrl+Z puts `round.mover` back (1.6); a roll that the change put away isn't brought back (what is on
screen is outside every step, as with Esc). 📜 Log lists the step by its words.

An Undo or Redo of a Move by step has the same problem the change has: a movement wheel spun after d6 → 🎡 Steps wheel,
then Ctrl+Z, would leave the wheel up as a side wheel blocking D. So in `Play.svelte`, `undoOnce` (about `:4753`), just
before `const a = undoAction(session, game)!;`: when `session.actionLog?.at(-1)?.before` has a `mover:` key, and the
round is a board game (`boardNow(game, session).round`), `putMoverAway(round, app.live)`. `redoOnce` (about `:4803`),
just before `const a = redoAction(session, game);`: the same with `session.actionRedo?.at(-1)?.after`. (Read the keys
with `Object.keys(JSON.parse(…))`, as `undoAction` does, in a `try`.) A step that changes something else leaves the roll
alone, as today.

**The key and the menu.**

- **Shift+D** opens Move by. `Play.svelte`, `case 'd':` (about `:7309`) becomes: `e.shiftKey && session.phase ===
  'boardgame'` → `void focusMoveBy()`, else `dKey()` (the key is lower-cased at `const k = e.key.toLowerCase()`, so
  Shift+D reaches `case 'd'` today). `async function focusMoveBy()` in `Play.svelte`: first `if (hideControls)
  { hideControls = false; await tick(); }` (one window with the controls hidden by H, as `boardMoment`'s ✎ Edit board
  does); then find `.play [data-move-by] select`; none (✎ Edit board is open) →
  `hint('Move by is in the turn box: close ✎ Edit board first')`; disabled → `hint` its tooltip; else `focus()` it and
  call `showPicker()` inside `try {} catch {}` (so the list opens and the arrow keys pick nothing until Enter). Shift+D
  rolls today, undocumented: after this only D rolls.
- The stage's turn menu (`offerMenu('turn', …)`, `BoardHost.svelte` about `:242`), right after the `✎ Edit board` item
  in its `out.push(…)`:
  `{ label: '🎲 Move by…', keys: 'Shift+D', hint: 'Change what this round moves by (dice, a wheel, one space a turn)', onclick: onmoveby }`,
  only when `onmoveby` is given. `onmoveby?: () => void` is a new BoardHost prop, threaded as `onwhofirst` is: Play
  passes `onmoveby={() => void focusMoveBy()}` to HostPanel (beside `onwhofirst`, about `:8377`), HostPanel declares it
  (beside `:413`) and hands it to BoardHost (beside `{onwhofirst}`, about `:2388`). Not in the list while ✎ Edit board
  is on (that branch returns earlier).
- `src/play/hostkeys.ts`, "Board game" (`:400`), after the `D` entry:
  `['Shift+D', 'Move by: change what this round moves by (other dice, your own like 3d4, a wheel, one space a turn), from now to the end of the round. Tonight only; 💾 Keep for next time in ✎ Edit board keeps it']`.

**Keys inside the control.** `Play.svelte`'s key handler already returns for any key whose target is inside
`input:not([type="checkbox"]), textarea, select, [contenteditable]` (about `:7025`), before Enter, the arrows, D or the
digits are read. So Enter and the arrows on the focused select, and `2d6` typed in the typing box, are never the show's
keys (no move, no fork's way, no roll, no player picked); the e2e checks prove it (1.10). Nothing to add there.

**One thing the builder must check in a browser first** (read from code, not run): where `showPicker()` isn't allowed
or throws, the select is focused and closed, and on Windows each arrow key then fires `change`: the first press is a
step, and its `blur()` hands the next arrow to the show (a fork's way). If that happens in the app's Chromium or
WebView2, drop the fallback: when `showPicker` is missing or throws, Shift+D only `hint('Move by: pick in the turn
box')`, without focusing it.

## 1.6 The undo part: `mover:<roundId>`

In `src/lib/toolset.ts`:

- `capture()`: in the loop that writes `board:` (after `:1203`), for the same board-game rounds:
  ``out[`mover:${r.id}`] = JSON.stringify(r.mover);``. A part of its own, not a field of `board:`: a dice change then
  doesn't copy every space into its step, and the `board:` parts of steps already kept need no change.
- `restore()`: in the chain (after the `board:` line, `:1240`):
  `else if (k.startsWith('mover:')) putMover(game, k.slice(6), v as Mover | null);`
- `function putMover(game, roundId, v)`: the round by id; return when there is no game, no such round, it isn't a board
  game, or `v` isn't an object with a `kind` of `'dice'`, `'wheel'` or `'step'`; else `r.mover = v`. A `diceId` or wheel
  deleted meanwhile is put back as it was: `moverDiceGone` and the deleted-wheel paths already cover that.
- `GAME_PART` (`:1475`): `/^(board|mover|screen|map|slide|setting|rules):/`, so a step under way that keeps nothing of
  the game (the Players dialog's) isn't handed this part as its own change, and "Resume with my edits"
  (`forgetGameParts`, which reads the same pattern) strips it from the steps kept: the game played is then the editor's,
  whose Move by an Undo must not overwrite. A step that kept only a Move by change then goes, as a ✎ Edit board one
  does.
- `settingParts` (`:1412`) is **not** changed: the editor's copy doesn't follow a mover change (tonight only; ⚖ Rules
  changes follow, this doesn't, by the owner's call).

**Older saves and kept games.** A kept game's steps from before this have no `mover:` key: `restore` only acts on keys
a step has, so they undo as before. A game kept by this version and opened by an older one: the older `restore` has no
branch for `mover:` and skips it, so that one step's Undo leaves the dice as they are; nothing breaks. The played copy
of the game is saved whole with a kept game (`App.svelte`, `app.resumable`), so the changed mover is still there after
▶ Resume. "Resume with my edits" plays the editor's copy, so a Move by change not kept with 💾 Keep for next time is
gone then, as ✎ Edit board's are. `session.ts:2924` rewrites token ids inside kept `board:` parts; a `mover:` part holds no token id and needs
nothing there.

## 1.7 💾 Keep for next time

`keepBoard` (`src/lib/boardedit.ts:153`) also copies what the round moves by into the editor's round, after `dst.start`:

- one space a turn: as is;
- a wheel: when the editor's game has a wheel of that id, as is; else the editor's Move by is left, and the returned
  words end ` (Move by not kept: its wheel isn’t in the game in the editor)`;
- dice with a `diceId`: when the editor's game has dice of that id, `{ kind: 'dice', dice: <their name there>, diceId }`;
  else, when `parseDice` reads the text, `{ kind: 'dice', dice }` without the id; else left, with
  ` (Move by not kept: its dice aren’t in the game in the editor)`;
- dice without one: copied, then `linkMoverDice({ dice: to.dice, rounds: [dst] })`, as a load would.

The " (Move by not kept: …)" words go after what `bring` returns: `` `Kept the board of “${src.name}” in the game${bring?.(dst.spaces) ?? ''}${moverNote}` ``.
The words when it was kept don't change (`Kept the board of “Board” in the game`: `boardedit.test.ts:170` holds).
`editKeep`'s step and toast are unchanged. In `BoardEditPanel.svelte` the button's tooltip (`:150`) becomes
"Copy this board as it is now (its spaces, links and buttons, and what it moves by) into the game in the editor, so
it's there next time". The panel's note (`:94`, "The changes last for … tonight unless you press 💾 Keep for next
time") already says the rest.

## 1.8 The editor

`src/editor/boardgame/BoardGameEditor.svelte`, the settings row:

- **Replace** the Move by `<label class="field">…<select>…</select></label>` (about `:864-891`) **and** the
  `{#if round.mover.kind === 'dice'}` block's `<label class="field">Dice<input …></label>` and `<datalist id="bg-dice">`
  (about `:896-908`) with:

  ```svelte
  <MoveBy {game} mover={round.mover} onadd={newMover} onpick={(m) => step(`Move by: ${moverWords(game, m)}`, () => (round.mover = m))} />
  ```

  Every pick, a typed one too, is one named step of the editor's history (`Move by: 🎲 2d6`, `Move by: 🎡 Steps wheel`,
  `Move by: 👣 One space a turn`). `newMover` (`:100-116`) is unchanged ("Move by: new dice “Dice 1”", then its box
  opens).
- **Keep**, after it, as today: `✎ Edit wheel` and the "⚠ Its slices have no numbers…" line (about `:892-897`); for
  dice, `✎ Edit dice`, "⚠ These dice were deleted: pick others" and "⚠ Not dice the app knows: it rolls a d6 (try
  “2d6”, or pick saved dice)" (about `:909-915`). The last can now only show for a game saved with such text: the
  picker can't make one.
- **Delete** `setMoverDice` (`:86-94`), the local `moverValue` (`:83`), `NEW_WHEEL` / `NEW_DICE` (`:97-98`; the
  values now come from `boardgame.ts`), the `.n { width: 80px }` rule (about `:1451`: the Dice box is the file's only
  `class="n"`), and the `linkMoverDice` import if nothing else in the file uses it (the old `onchange` was its only
  call; `moverPick` links now).
- The checklist's line (`boardgame.ts:769`, "Move by “…” isn’t dice the app knows") and `moverDiceUnknown` stay.

So the author picks 🎲 d20 or 🎲 Big Dice from one list, sees every choice without clearing a box, types "3d4" only
through "✎ Type your own dice…" where it is checked first, and Ctrl+Z names what it takes back.

## 1.9 One window, the stage, phones

- **Nothing here is secret.** Dice and wheel names are what viewers see on every roll and spin, and the host panel
  lists them already in one window (🎲 Dice's "Saved dice", 🎡 Wheel's list, `ToolLauncher.svelte`). The select, the
  step's words, the toast and the Log need no masked form (`docs/SPEC.md` §6.2 puts no limit on them).
- **The stage keeps its size.** The control and its typing box are in the panel's turn row; nothing is drawn over or
  beside the stage, and no box is added to the tools row. On the stage only the turn banner's sign changes.
- **No parallel feature.** The 🎲 Dice tool stays a roll; Move by is the round's setting, in the turn box where its
  roll is.

## 1.10 Tests

**Unit.**

- `src/lib/boardgame.test.ts`, new `describe('Move by')`:
  - `moverValue`: step; a wheel; a deleted wheel (its id); saved dice (`id:`); deleted dice (`id:`); "d6", "D6 " and
    "2d6" (`std:`); "3d4" and "banana" (`own`).
  - `moverPick`: `step`; `id:` of saved dice (their name and id); `id:` of none → null; `std:2d6`; `std:d6` in a game
    with saved dice named "d6" → linked to them; a wheel's id; `'nonsense'` → null.
  - `moverTyped`: "3D4" → `dice: '3d4'`; "1d6" → `'d6'`; " big dice " → the saved "Big Dice", linked; "banana", "0d6",
    "21d6", "d1", "d1001", "" → null.
  - `moverWords`: each kind, a renamed saved dice (its name now), deleted dice, a deleted wheel, unreadable text → `🎲 d6`.
- `src/lib/toolset.test.ts`: a `mover:<id>` part is captured for a board-game round and for no other round;
  `logged(session, …, () => (round.mover = …), game)` logs one step and its Undo and Redo put the mover back and
  forth (a `diceId` too); a step whose `before` has no `mover:` key leaves the mover alone; `mover:` for a round that is
  gone, or with a value that isn't a mover, does nothing; without `game` no `mover:` part is taken.
- `src/play/boardgame/bgops.test.ts`, `setMover`: one step named `Move by: 🎲 2d6 (was 🎲 d6)`; the same mover → no
  step; while the round's dice roll → the "Still rolling" words and no change; after it `rollMover` rolls 2 dice and
  `moverDiceName` is "2d6"; a landed d6 → d20: `live.overlay` is null; dice → a wheel with a landed roll up: the overlay
  is null; a landed d6 under the scores (`overlay.kind === 'scoreboard'`, `under` the dice) → a wheel: `under` is gone,
  the scores stay; a movement wheel landed → dice: the overlay is null, and `sideWaits` is null; a side roll up (no
  `o.mover`) stays through dice → d20 and dice → wheel; dice → one space a turn → `rollMover` says "This board moves
  one space at a time…"; `undoAction(session, game)` puts the mover back. `putMoverAway` alone: a side wheel and a side
  roll stay; the round's own wheel goes only while the round moves by it.
- `src/play/boardgame/boardedit.test.ts`, `keepBoard`: keeps `2d6`; keeps linked dice (the editor's name for them);
  dice the editor's game hasn't, readable text → kept without the id; a wheel it hasn't → Move by left, with the
  words; the two existing expectations (`:170`, `:176`) unchanged.
- Any test that quotes the 🎲 Dice tool's refusal ("Use dice notation like…"): the new words.

**E2E** (each uses `helpers.mjs`; rebuild first).

- `tests/e2e/boardturn.mjs`, a new section "Move by while hosting":
  1. the turn box has a select named "Move by" saying `🎲 d6`; pick `std:2d6` → the slot says `🎲 Roll 2d6`, a
     toast with "tonight only", and 📜 Log's last step is `Move by: 🎲 2d6 (was 🎲 d6)`;
  2. D → two dice on the stage;
  3. ✎ Type your own dice… → "banana" + Enter: the `DICE_HOW` line, the slot unchanged, no new step; "3d4" + Enter →
     `🎲 Roll 3d4`, the select says `🎲 3d4`; typing it rolled nothing and selected nobody;
  4. pick `👣 One space a turn (pick the way)` → the slot is gone, the way buttons are there, the stage's turn banner
     has no 🎲; pick a wheel → `🎡 Spin to move`; back to `🎲 d6`;
  5. Ctrl+Z, as many times as steps → each Move by back in turn, ending at the first;
  6. roll, and while it rolls the select is disabled;
  7. a landed d6, then Move by → a wheel: the dice are gone from the stage, Steps keeps its number; then → `🎲 d20`
     with a count typed: the slot still says `▶ Move …: <n>`; then → one space a turn: Steps is gone and the keys box
     (`boardMoment`) says `▶ Move`, not a count;
  8. Move by → a wheel, W spins it, it lands, Ctrl+Z: the wheel is gone from the stage, and D rolls the d6 (no "Put the
     🎡 … away first");
  9. Shift+D focuses the select and rolls nothing; D still rolls; with the controls hidden (H, one window), Shift+D
     shows them and focuses the select; the stage's right-click menu has `🎲 Move by…`;
  10. with the select focused, Enter and → don't move anyone (`bs` positions unchanged);
  11. the stage's box (`getBoundingClientRect` of the stage hook) is the same before the first change, with the typing
     box open, and after.

  And in `tests/e2e/hostlayout.mjs`, beside its `turnReach` check (about `:1033`): with Move by's typing box open, the
  slot is still within 96 px of the blue button beside the stage.
- `tests/e2e/boardedit.mjs`: Move by → 2d6 in the show, ✎ Edit board, 💾 Keep for next time, leave the show: the
  editor's Move by says `🎲 2d6`. Without Keep it still says what it did.
- `tests/e2e/boardgame.mjs`, the editor: `:420-428` (after ＋ Add dice… the **select** says `🎲 Big dice`, value
  `id:…`; no `input[list="bg-dice"]` any more; renamed dice stay linked); a new check: pick `std:d20`, then Type your
  own "2d" → refused, the round still d20, then "3d4" → accepted; Ctrl+Z's title names `Move by: 🎲 3d4`; at 360 px
  wide the settings row has no sideways scroll. `:413`, `:1038`, `:1194`, `:1201` select by values and labels that are
  kept: they should pass as they are.
- `tests/e2e/editorfixes.mjs:572-576`: `getByLabel('Dice', { exact: true })` is gone: assert the Move by select's
  chosen option is `🎲 Dice 1`.
- `tests/e2e/lists.mjs:1313`: `selectOption('dice')` → `selectOption('std:d6')` (it links to the saved "d6", so
  ✎ Edit dice appears, as the check wants); fix the assertion words at `:1315` ("Move by › 🎲 Dice …" → "Move by ›
  🎲 d6 …"). `:1325-1335` need no change: they read `undoTitle()` for "Added" and Move by's value `'step'`, both kept.
- Run, unchanged, to see the turn row still fits: `hostlayout`, `hostnarrow`, `touchsize`, `onestage`, `goon`, `a11y`
  (the new select and box have names; the typing box's buttons are buttons).
- `npm run check:e2e` stays clean.

## 1.11 Docs

- `docs/hosting.md`, the board game part (near "Edit the board while you play", `:1049`): a line for **Move by** in the
  turn box: what it lists, ✎ Type your own dice…, that it lasts to the end of the round and tonight only, Ctrl+Z, and
  that 💾 Keep for next time (in ✎ Edit board) keeps it. Shift+D.
- `docs/making-games.md`, the board-game round's settings (near `:266`): Move by is one list (this game's dice, the
  standard dice, ✎ Type your own dice…, one space a turn, wheels, ＋ Add dice…, ＋ Add wheel…); the host can change it
  in the show.
- `docs/keyboard-shortcuts.md`, beside `E` (board game) (`:117`): `Shift+D` (board game) | Move by: change the dice, or
  how the round moves.
- `docs/SPEC.md`: the board game host's turn box ("A board game's box", about `:1921-1933`): Move by before the slot,
  `setMover` / `putMoverAway`, its mid-turn rules (1.5's table in two sentences), and that its step keeps a
  `mover:<roundId>` part (`toolset.ts` `capture`; SPEC.md has no list of a step's parts, so say it there); `:913`'s "as
  a board game's Move by does" stays true; `:1572`'s side-dice text is unchanged.

## 1.12 CHANGELOG.md

Under `## Unreleased`:

```
### Added

- Board game: **Move by** in the turn box while you host. Change what the round moves by in the middle of the game: this game's saved dice, the standard dice (d4 to d100, 2d6), your own (✎ Type your own dice…, like 3d4), one space a turn, or one of the game's wheels. It counts from the next roll to the end of the round, tonight only; Ctrl+Z takes it back, and 💾 Keep for next time (in ✎ Edit board) keeps it in the game with the board. Shift+D opens it; the stage's right-click menu has 🎲 Move by….

### Changed

- Board game editor: Move by is one list in place of a list and a Dice text box: this game's dice, the standard dice, ✎ Type your own dice…, one space a turn, the wheels, ＋ Add dice… and ＋ Add wheel…. Typed dice are checked before they are used (half-typed text is never saved as the round's dice), and every change is its own step for Ctrl+Z.
- Board game: Shift+D no longer rolls (it opens Move by); D rolls as before.
- 🎲 Dice: dice it can't read are refused with "Use dice like d20 or 2d6: 1–20 dice of 2–1000 sides".
```

(Hashes are added once known, as always.)

## 1.13 Build order

Each step is its own commit and leaves `npm run check`, `npm test`, `npm run format:check` and the named e2e files
green. `npm run build` before any e2e file.

1. **Logic.** `Mover` in `model.ts`; `DICE_HOW` and `diceNotation` in `tools.ts` (ToolLauncher's toast uses `DICE_HOW`,
   with its CHANGELOG line); `moverValue`, `moverPick`, `moverTyped`, `moverWords` and the reserved values in
   `boardgame.ts`, with their unit tests. Nothing else uses them yet.
   *Commit:* `Board game: the Move by choices worked out in one place (values, typed dice, words)`.
2. **The picker, in the editor.** `src/lib/MoveBy.svelte`; `BoardGameEditor.svelte` uses it (1.8); the editor e2e
   updates (`boardgame`, `editorfixes`, `lists`). CHANGELOG: the first Changed line.
   *Commit:* `Board game editor: Move by is one list, typed dice checked before they're used`.
3. **The undo part.** `mover:` in `capture`, `putMover`, `GAME_PART`, with `toolset.test.ts`. No visible change.
   *Commit:* `Undo: a step keeps what a board-game round moves by`.
4. **The host.** `putMoverAway` and `setMover` in `bgops.ts` with their tests; Move by in the turn box
   (`BoardHost.svelte`, `changeMover`); the Undo / Redo follow in `Play.svelte`'s `undoOnce` / `redoOnce`; the
   `boardturn.mjs` section without the Shift+D and menu checks; the `hostlayout.mjs` check; run `hostlayout`, `hostnarrow`, `touchsize`, `onestage`, `goon`,
   `a11y`. CHANGELOG: the Added line (without its last sentence yet).
   *Commit:* `Board game: Move by in the turn box changes the dice (or wheel, or one space a turn) mid-game`.
5. **Keep.** `keepBoard` copies the mover (1.7), the button's tooltip, `boardedit.test.ts`, the `boardedit.mjs` check.
   *Commit:* `Board game: 💾 Keep for next time keeps what the round moves by too`.
6. **The key, the menu, the docs.** Shift+D (`focusMoveBy`) and the browser check of 1.5; the stage's menu line and
   the `onmoveby` prop (Play → HostPanel → BoardHost); `hostkeys.ts`;
   the four docs; the Shift+D e2e check; the rest of the CHANGELOG lines.
   *Commit:* `Board game: Shift+D opens Move by; the docs and the keys list say so`.

## Calls made (owner may veto)

1. **The editor's Move by and Dice become one list**, not a list plus a better dice box. Why: it is the one shared
   picker the host needs anyway (the host must be able to pick a wheel or one space a turn too), and it ends "two
   controls ask one thing". Cost: an author who typed "2d6" in the box now picks 🎲 2d6, or ✎ Type your own dice….
2. **Typing your own is a small box beside the select, inside the shared component**, in the editor and in the host
   panel alike, not the panel's question strip (`InlineAsk`). Why: one component behaves the same in both places, and a
   refused text stays where it was typed with the reason beside it.
3. **Any Move by change puts the round's landed roll or spin away** (and so does its Undo or Redo). Why: a roll left
   on screen after the kind changes is read wrongly by today's code, and after dice for other dice its own ↻ Roll again
   would roll the old dice beside a D that rolls the new (1.1); putting it away is what a move does. Steps keeps its
   number (emptied only for one space a turn, which has no Steps), so the count the players saw still moves.
4. **Not while the round's own dice roll or its wheel spins.** A second or two of "Still rolling…" in place of rules
   for a roll whose dice changed under it.
5. **Shift+D opens Move by, and no longer rolls.** It rolled only because D ignored Shift, and no list says so. G, J
   and Z are free in a board game if the owner would sooner keep Shift+D as it is.
6. **No "＋ Add dice…" or "＋ Add wheel…" for the host.** Typed dice cover it live; saved dice with their own faces and
   wheels are made in the editor.
7. **The host's toast names where Keep is** ("💾 Keep for next time is in ✎ Edit board"), and no second Keep button is
   added to the turn box: Keep has one home.
8. **Kept dice or a wheel the editor's game no longer has**: the board is kept, Move by isn't (readable dice are kept
   without their link), and the words say so, in place of refusing the whole Keep.
9. **The 🎲 Dice tool's refusal words change** to the shared sentence ("Use dice like…", without "notation").
10. **"Spaces act by themselves" stays the editor's.** It is the round's other setting beside Move by and can't be
    changed mid-game today either; this section doesn't add it.

---

## Section 2. Adventure: the host box with no sideways scrolling and nothing cut off

**The request.** The owner, on the adventure ('rpg') round's host box: "resize the menu, having horizontal scrolling
and cut off content is pretty taboo in UX".

**What this section builds**, in six steps (2.3 to 2.8):

1. Nothing scrolls sideways, anywhere in the adventure's host side.
2. No words are cut down to "…": the top row, the selection line, the map's head.
3. In one window the box fits its height: the empty main-button column goes to the box, the pad and the map stand
   beside the top row, and what still does not fit folds behind "＋N more ▾" instead of scrolling.
4. An object's card opens over the whole box and the tools row in one window (over the host info strip with the
   audience window), wide and short.
5. A right-click menu too tall for its room lays itself out in two or three columns instead of scrolling.
6. The 💠 New token box is one row where it has the width, and in the Bank it takes the list's place.

Everything here was read from code in `main` at `0d89e06c`. The sizes in 2.1 were measured in `dist/index.html` built
from it (headless Chromium, the e2e fonts). The sizes given for the new layout are worked out from those parts, not
run: the builder measures them again and the new e2e file holds them. Every line number comes with the words on the
line: **find the place by those**, not by the number. The mapping report's anchors were checked against the code;
where they were a few lines off, the ones here are the corrected ones.

### 2.1 Today (measured)

Test game: a 3×3 world, 8 objects on the screen (one character with 3 stats and 5 buttons, 2 hidden), host notes on the
screen and the round, 2 or 8 players; once with long names, once with the default ones. Sizes 1024×768, 1280×720,
1366×768, 1600×900, 1920×1080, one window and with the audience window. The scripts, the four game files and the
screenshots are in the scratch folder `(scratch, not in the repository) rpgmenu/`
(`lib.mjs`: `makeGame`, `start`, `audit`; `states.mjs`: the states walked); they are not in the repository.

**How the box is built.**

- `src/play/HostPanel.svelte:2394-2411` draws `<div class="mode-host" use:scrollMore><RpgHost …/></div>`. `.mode-host`
  is `min-height: 0; overflow: auto` (`:3035-3038`): it scrolls both ways.
- One window: the panel is one height all game, `height: min(clamp(280px, 44vh, 440px), 62vh)` (`:2925-2928`). The box
  gets what the status line, the tools row, the fixed bar, the padding and the gaps leave: the panel less 152 px.
- `.act` is a two-column grid, `minmax(0, 1fr) auto` (`:3157-3163`). In an adventure the second column is `cellRoom`
  (`:1531-1534`, drawn `:2727-2736`, CSS `:3358-3365`): an unseen sizer as wide as "Start the round ▶ N", 155 px and a
  10 px gap, kept while walking though there is no blue button then.
- `src/play/rpg/RpgHost.svelte`: `.rh` (`:540`) is the top row (`:543`: where, the notes' slot, the selection line, the
  party buttons, 🗺️ Map on stream), then `.main` (`:620`) = `.nav` (`:622`: the pad, 120×120, and `.mapbox`, `:654`) and
  `.side` (`:698`: the chips, the Objects here line, ✎ Improvise, Last:).
- One window: an object's card is `.overtools` (`:721-735`, CSS `:1232-1242`), fixed by `use:anchored` under the chips,
  `within: '.panel'`, `max-height: 70vh; overflow: auto`. With the audience window it is appended in `.side`
  (`:737-743`) and the pad and map are made sticky (`.nav.pinned`, `:1036-1045`).
- Right-click menus: `src/lib/ContextMenu.svelte:27` keeps one opened in the panel inside it in one window;
  `.cm` is `max-width: 320px; overflow-y: auto` (`:173-186`), its labels `white-space: nowrap` with an ellipsis
  (`:187-201`).

**Sizes** (stage · panel · the box, width × height in sight / its content's height), 8 players, long names:

| | One window | Audience window |
| --- | --- | --- |
| 1024×768 | stage 1024×430 · panel 338 · box 837×188 / 459 | panel under the stage · box 837×262 / 601 |
| 1280×720 | 1280×403 · 317 · 1087×164 / 390 | column 461 · box 432×353 / 740 |
| 1366×768 | 1366×430 · 338 · 1173×185 / 326 | box 463×401 / 750 |
| 1600×900 | 1600×504 · 396 · 1407×243 / 250 | box 547×532 / 679 |
| 1920×1080 | 1920×640 · 440 · 1727×236 / 236 | box 662×644 / 644 |

**What is wrong.**

| | Where | Measured |
| --- | --- | --- |
| A1 | The box scrolls sideways by 2 px at every size, both modes | `.players.inround` has `padding: 2px; margin: -2px` (`PlayerChips.svelte:257-263`) inside a box that scrolls. With the margin at 0 the box's `scrollWidth` equals its `clientWidth` at all ten size and mode pairs |
| A2 | The object's card, one window, several players picked | `.overtools` 410 wide / 702 of content at 1024, 535 / 708 at 1280, 613 / 708 at 1366. Each "Host picks who" button names every player (`whoArrow`, `src/lib/actions.ts:152-154`, used at `rpg/hostops.ts:984`), and a button is `white-space: nowrap` (`src/app.css:119-126`) |
| A3 | The same card with the audience window | It sits in `.side`, so the whole box scrolls sideways: 837 / 1133 at 1024, 432 / 708 at 1280, up to 662 / 708 at 1920 |
| A4 | The host info under the stage copy, audience window, 1280×720 | `.info` 819 wide / 1227: `columns: 260px; column-fill: auto; overflow: auto hidden` (`Play.svelte:9321-9333`) runs sideways when the notes are long |
| B5 | Top row, one window (`RpgHost.svelte:991-1003`, `:1151-1201`) | The two notes get 67 and 47 px of 667 and 402 at 1024 to 1366 ("📝 Re…", "📝 …"). The selection line gets 86 to 135 px of 397 to 859 |
| B6 | The minimap's head with a screen picked (`:659-675`, `:1081-1097`) | The name 2 px of 253 at 1366 with the audience window; "📍 Move Party here" 96 of 124, "Only selected (8)" 83 of 106 at 1024 |
| B7 | A menu's lines (`ContextMenu.svelte:199-201`) | An object's three action lines 290 px of 614 to 625 |
| C8 | One window, a plain game (default names, short object names) | 8 players: at 1024 the Objects line cut by 75 px and ✎ Improvise wholly below; at 1280×720 the map cut by 16, Objects by 64, Improvise below; at 1366 Objects by 33. The chips scroll in their own 100 px box inside the box that scrolls |
| C9 | The object's card, one window | 229 px in sight of 678 at 1024; 220 of 554 at 1280×720 (it ends in the buttons' first row); 282 of 480 at 1366 |
| C10 | The card with the audience window | Under the chips: at 1280×720 it starts 14 px above the box's foot. The box's content grows to 1038 to 1144 px |
| C11 | A player's menu (16 lines, 480 px), one window | 193 px in sight at 1024, 209 at 1280, 230 at 1366, 294 at 1600, 331 at 1920: it scrolls at every size |
| C12 | 💠 New token (`src/lib/TokenBox.svelte:103-146`) | 255 px tall, its Name box up to 996 px wide. In the 🏦 Bank it is added to the list: 557 px of content in a menu 209 to 333 px tall |
| D13 | Room not used, one window | 165 px of the box's width is the empty main-button cell. `.nav` is capped at 552 px and `.mapbox` at 420 while `.side` at 1920 is 1163 px wide with 150 used |

### 2.2 The rules this section keeps

- **The stage keeps its size and place.** The one-window panel's height (`HostPanel.svelte:2927`) is not touched. Every
  change is inside `.panel`, or a box fixed over the panel (in one window) or over the host's own side (audience window).
  The new e2e file holds it: the stage's box is the same rectangle in every state it visits.
- **One window is on stream.** Nothing new is shown there: the notes' box shows the notes the panel already shows; the
  "＋N more" lists show the chips and objects the line shows, a hidden object under its alias ("🙈 Hidden object 1",
  `hiddenNames`, `hostops.ts:513`); a button's "→ who" names players only; the card keeps its mask and 🫣 Peek
  (`ObjectCard.svelte:233-248`).
- **No sideways scrolling, and no words cut to "…"**, in the box, the card, the menus and the boxes opened from them.
  Two caps stay, both whole in a tooltip and neither ever "…" alone: a chip's name past 14em (`PlayerChips.svelte:350-356`)
  and a minimap cell's name (a label on a picture; the top row names the screen).
- **Scrolling down is the last resort**, kept for a window too small for the folds (a phone, 200% zoom): `scrollMore`
  and the fade stay on `.mode-host`.
- **Fold it into the home it has.** No new window, tab or tools-row button. The folds open from the line they fold.
- **No model change.** No saved field, no session field, nothing for the buzzer room: no migration, no repair, no room
  deploy. Older saves and a show reloaded mid-round open as before. Local storage is unchanged (`jb.improviseOpen`).

### 2.3 Step 1: nothing scrolls sideways

1. **The chips' 2 px.** `PlayerChips.svelte`, the first `.players.inround` rule (`:257-263`, "An adventure's chips, the
   first thing in its box's right half"): it becomes `padding: 2px; flex-shrink: 0;` and nothing else. `overflow`,
   `margin: -2px`, `max-height: 100px` go, and so do the rule after it (`:global(.panel.dual) .players.inround`,
   `max-height: 204px`, `:264-266`) and `.players.inround:global([data-more])` in the mask's selector list (`:199`).
   The chips no longer scroll in a box of their own: 2.5 folds them. `use:scrollMore` on the block (`:88`) stays for
   the other rounds; in an adventure it never finds more below. (Until step 9 of the build order lands the fold, many
   chips make the box itself scroll down: no worse than today's box in a box.)
2. **The box.** `HostPanel.svelte:2395`: the adventure's box gets a class and a hook,
   `<div class="mode-host rpg" data-rpg-box use:scrollMore>`, and a rule after `.mode-host` (`:3035-3038`):
   `.mode-host.rpg { overflow: hidden auto; }`. A backstop only: the test in 2.11 fails on any box whose `overflow-x`
   is `auto`, `scroll` or `hidden` and whose content is wider than it, so a hidden overflow cannot pass as a fix.
3. **A button's "→ who" names two at most.** `src/lib/actions.ts:152-154`:

   ```ts
   export function whoArrow(session: Pick<Session, 'players'>, w: WhoFor, most = 2): string
   ```

   " → ?" while it would ask; " → Bob"; " → Ann, Bob"; with more than `most`, the first `most` and a count:
   " → Ann, Bob +6". Its comment says so. Every caller takes the short form (`hostops.ts:846`, `:984`;
   `boardgame/BoardHost.svelte:712`, `OwedList.svelte:74`, `SpaceCard.svelte:108`): the card's names row beside the
   buttons already shows who is picked, filled.
   - `ObjectAct` (`hostops.ts:725-744`) gains `who?: string`: every name, set at `:984` only when the label kept
     that shortened arrow: `aim.by !== 'ask'`, `aim.ids.length > 2`, and not a button whose token's holder replaced it
     (`needsName`, `:843-848`: `gate?.ok && gate.holder`, which names the holder alone). Its value is
     `names(session, aim.ids)` (`hostops.ts:245`; `nameList` there joins them all, "Ann, Bob, Cy & Dee").
   - The card's button title (`ObjectCard.svelte:317`) ends with it: today's title, then ` · For Ann, Bob, Cy & Dee`
     when `a.who` is set (joined with ` · `, or alone when there is no title).
   - The object menu's line (`objectMenu`, `hostops.ts:1152-1167`): its `hint` gains the same tail.
4. **One long word can never do it.** A button is `white-space: nowrap` app-wide (`app.css:119-126`). These wrap
   instead, with `max-width: 100%; white-space: normal; overflow-wrap: anywhere; text-align: left;`:
   - `ObjectCard.svelte`: `.btns > button` (a new rule; the row is `:311-321`) and `.chip` (`:446-450`).
   - `RpgHost.svelte`: `.party` (`:1004-1006`) and a new `.obj` rule beside `.obj.secret` (`:1111`).
5. **The host info under the stage copy** (`Play.svelte:9321-9333`, "Under the stage, the host info reads across in
   columns"). Not a grid: `.info`'s children are a flat run of labels and what they label (`.label`, `.q`, `.a`,
   `.notes`, `.group`…), and a grid would set a label and its text side by side in different cells. The columns stay;
   only the height limit moves off the multi-column box, which is what sends extra columns sideways
   (`column-fill: auto` in a box of fixed height). `src/play/HostInfo.svelte:226`: the root
   `<div class="info selectable">` gains the hook `data-host-info` (2.6 and the test find it by that), and its children
   are wrapped in one `<div class="flow">` (`.flow { display: flex; flex-direction: column; gap: 4px; }` in
   HostInfo's own CSS, so the column beside the stage looks as today; `.info` keeps `display: flex` and its padding).
   Play's two rules become:

   ```css
   .side > .stage-area.dual > :global(.info) {
     width: auto; flex: 1; min-height: 0; border-left: none; border-top: 1px solid var(--border);
     display: block;
     overflow: hidden auto;
   }
   .side > .stage-area.dual > :global(.info > .flow) {
     display: block;
     columns: 260px;
     column-gap: 24px;
     overflow-wrap: anywhere;
   }
   .side > .stage-area.dual > :global(.info > .flow > *) { break-inside: avoid; margin-bottom: 4px; }
   .side > .stage-area.dual > :global(.info > .flow > .label) { break-after: avoid; }
   ```

   The `.flow` has no height limit, so its columns balance and it grows down; the strip scrolls down, never sideways.

### 2.4 Step 2: no words cut to "…"

**The notes** (`RpgHost.svelte:546-553`, CSS `:991-1003`, `:1190-1193`). One window only, as today.

- The slot holds one button: `<button class="small ghost notesbtn" aria-expanded={notesOpen}>📝 Notes</button>`, inside
  the same `<span class="notes-slot" data-screen-notes title={notes || undefined}>`. Its tooltip is the notes, whole.
- The slot is one width on every screen, note or none, so the row's buttons keep their places from screen to screen
  (what the slot is for): with no notes the button is drawn `visibility: hidden`, `inert` and `aria-hidden="true"`.
  `.notes-slot` becomes `flex: none;`; `.notes-slot .notes` and `.top.withsel > .notes-slot.empty` go.
- A click opens the notes whole in a box: `<div class="notesbox" role="note" data-screen-notes-box>`, a line each:
  `📝 {the screen's notes}` and `📝 Round: {the round's notes}`, `white-space: pre-wrap; overflow-wrap: anywhere;`
  `width: min(480px, calc(100vw - 32px)); max-height: 60vh; overflow: hidden auto;`, the card's background, radius and
  shadow (`.overtools`), placed by
  `use:anchored={{ anchor: the button, side: 'below', align: 'start', within: '.panel', gap: 4, minHeight: 64 }}`.
- It closes on the button again, Esc, a press outside it, and when the party's screen changes (the effect at
  `:207-214` that closes a card left behind sets `notesOpen = false` too). Esc and the press outside are
  `PlateMore.svelte`'s two handlers (`pressed` and `key`, `:60-76`), copied in shape: Esc closes it and nothing else,
  not while a menu is open, a window is over it or a text box has the keys.

**The selection line** (`selLine`, `RpgHost.svelte:510-523`; CSS `:1132-1206`). It says a count, in a slot one width
wide, so picking players never moves a chip under the pointer.

- New in `hostops.ts`, after `selectionWords` (`:563-576`):

  ```ts
  /** The selection line's short words: "2 players", "1 player · 3 objects", "3 objects"; '' with nothing selected. */
  export function selectionCount(game: Game, session: Session, players: string[], objects: string[], teams = false): string
  ```

  It counts the players still in the game and the objects still found (`objectAt(game, session, id)`, as
  `selectionWords` skips one that is gone: a removed object still in the selection is not counted). A hidden one
  counts as an object: a count names nothing. `teams`: "team" and "teams" (`ctx.teams`).
- With a selection the line is: `↩ Select them again` (when `again`), then
  `<span class="words" title="{selWords} · {how}" aria-label="Selected: {selWords}"><b>Selected:</b> {count}</span>`,
  then the ✕ button (`aria-label="Clear selection"`, `title="Clear selection (Esc)"`). `selWords` is today's
  (`selectionWords`, already one-window safe) and `how` today's ("drag one on the stage to move them all · Esc
  clears"): they are the tooltip now, not the line.
- With nothing selected: `<span class="muted words" title={none}>Nothing selected</span>`, `none` today's sentence.
- The ✕ is always just ✕: the `.word` span, `.sel .x .xx`'s hiding and the `@container (max-width: 15em)` block
  (`:1173-1189`) go.
- CSS: `.sel` and `.sel .words` lose `white-space: nowrap`, `overflow: hidden` and `text-overflow`; `.sel` changes
  `flex-wrap: nowrap` to `flex-wrap: wrap` and `height: 28px` to `min-height: 28px` (a line that wraps grows, never
  spills). `.top.withsel > .sel` keeps `flex: 2 1 0` (its width is the row's room left, so it never depends on its
  words: picking a player cannot rewrap the row) and changes `min-width: 5em` to `min-width: 21em`, room in the e2e
  fonts (12 px, about 7 px a letter) for "Selected: 8 players · 12 objects" and ✕ on one line; it loses
  `overflow: hidden` and `container-type`. While "↩ Select them again" shows beside a selection (for its 5 s, after a
  box drawn on the stage replaced one), the slot may take a second line: the pointer is on the stage then, not on the
  chips. The builder measures the count's width in the e2e fonts and sets the em to fit it (check 2 holds it). The
  `@media (max-width: 800px), (orientation: portrait)` rule (`:1168-1172`) goes. `selOnTop` (`:246`) and the line's
  own row on a narrow window or with the audience window (`:600-602`) stay.

**The minimap's head with a screen picked** (`:659-675`). The map must not move between the two clicks of a
double-click (`pickMini`, `:461-467`), so the picked screen's buttons leave the head for a row of their own that is
never above the map.

- `.mini-head` keeps only the spacer and `⤢ Full map`, with its words always (`:673-675`: the
  `{picked && pickedFound ? '' : ' Full map'}` becomes ` Full map`). `.pick`, `.pick .shrink` and `.pick .name`
  (`:1086-1097`) go.
- A new row, `<div class="row pickrow" data-map-pick>`, drawn while `picked && pickedFound`, placed by 2.5's layout
  (beside the map when the box is wide, under the pad and the map when it is not):
  `→ <b>{pickedName}</b>`, `📍 Move {party?.name ?? 'party'} here`, `Only selected ({selected.length})` (with players
  selected), `Cancel`: today's buttons, titles and handlers. The row wraps and the name wraps
  (`overflow-wrap: anywhere`).

**The full map's cell names** (`MapView.svelte:427-434`, `.nm`). On the host's full map (not `.fit`, the minimap; not
`.audience`) a name takes up to two lines:
`.maps:not(.fit):not(.audience) .nm { white-space: normal; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; }`,
and the name's span (`:263`) gains `title={s.name}` on the host's map (`!audience`). The minimap's names and the
viewers' map are unchanged.

### 2.5 Step 3: the box's height (one window first, the same code with the audience window)

**a. The empty column goes to the box.** `cellRoom` (`HostPanel.svelte:1531-1534`): an adventure returns `[]`
(`if (session.phase === 'rpg') return [];` before `start` is used; the board game keeps its two rows). Its comment
(`:1526-1530`) drops the adventure. An empty `auto` column still keeps `.act`'s 10 px gap (`:3157-3163`), so a rule
after `.cellroom`'s gives the walking adventure one column:

```css
/* An adventure with no blue button (walking): its box takes the whole row, the cell's gap too. */
.panel:not(.side) > .act:has(> .action > .mode-host.rpg):not(:has(> .next)) {
  grid-template-columns: minmax(0, 1fr);
}
```

(`.side > .act` is one column already.) The box is 165 px wider while walking: 1002, 1252, 1338, 1572 and 1892 px at
the five sizes (`.act`'s width; measured today: `.act` 1252 at 1280×720, the box 1087 = 1252 − 155 − 10). It widens
once, when the title card's Start the round ▶ goes; with "Players take turns" the blue button's cell (Next turn ▶,
`goon.ts:2162-2170`) takes its own width and the gap as today.

**b. The pad and the map stand beside the top row, not under it.** `RpgHost.svelte`'s markup becomes:

```
<div class="rh" use:boxFit …>
  <div class="lay">
    <div class="nav"> the pad · .mapbox </div>
    <div class="rest">
      <div class="row top" …> … </div>
      the selection line's own row (when !selOnTop) · the party's InlineAsk
      <div class="row pickrow" data-map-pick> … </div>            (2.4)
      <div class="side">
        {@render chips?.(…)}                                      (the chips, with their "＋N more ▾")
        the tool on the stage's box (as today)
        <div class="things"> .objs (the Objects here line) · .improv-box </div>
        the Last: button
      </div>
    </div>
  </div>
</div>
```

`.main` goes (`bind:this={mainEl}` with it). `.rh` stays the size container (`container-type: inline-size`, `:958`); a
container can't style itself, which is why `.lay` exists. Every hook keeps its element: `data-rpg-sel`,
`data-screen-notes`, `data-objects-line`, `data-improvise`, `data-improvise-fold`, `data-over-tools`, `data-party`,
`data-hidden-object`. New: `data-minimap` on `.mapbox` (the test's hook for the map).

CSS, replacing `.main`, `.nav` and `.nav.pinned` (`:1022-1045`), `.mapbox`'s size (`:1066-1075`) and `.side`
(`:1098-1104`):

```css
/* Narrow (under 900px: the audience window's column, a tablet, a phone): today's order. The top row, the selection
   line, then the pad and the map, a picked screen's row, then the chips and the objects, beside the pad when they fit. */
.lay { display: flex; flex-wrap: wrap; gap: 8px 12px; align-items: flex-start; }
.rest { display: contents; }
.top { order: 1; flex: 0 0 100%; }
.rest > .sel { order: 2; flex: 0 0 100%; }
.rest > :global(.ia) { order: 3; flex: 0 0 100%; }        /* (InlineAsk's root) */
.nav { order: 4; flex: 1 1 332px; max-width: 552px; min-width: 0; display: flex; gap: 12px; align-items: flex-start; }
.pickrow { order: 5; flex: 0 0 100%; }
.side { order: 6; flex: 1 1 320px; min-width: 0; display: flex; flex-direction: column; gap: 4px; }
.things { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
.mapbox { flex: 1 1 200px; min-width: 0; max-width: 420px; height: clamp(110px, 20vh, 200px); display: flex; flex-direction: column; gap: 4px; }

/* Wide (900px and up: one window from 1024 wide). The pad and the map are the box's left column, the box's height
   (--box-h, from boxFit: never what is beside them); everything else is beside them, so a top row that wraps never
   pushes the pad down. */
@container (width >= 900px) {
  .lay { display: grid; grid-template-columns: clamp(332px, 32cqw, 480px) minmax(0, 1fr); gap: 12px; align-items: start; }
  .nav { max-width: none; align-items: stretch; height: max(120px, min(200px, var(--box-h, 200px))); }
  .mapbox { max-width: none; height: 100%; min-height: 0; }
  .rest { display: flex; flex-direction: column; gap: 8px; min-width: 0; }
  .side { display: grid; grid-template-columns: minmax(0, 1.5fr) minmax(0, 1fr); gap: 4px 12px; align-content: start; }
  .side > :global(*) { grid-column: 1 / -1; }
  .side > :global([data-host-players]) { grid-column: 1; grid-row: 1; }
  .side > .things { grid-column: 2; grid-row: 1; }
}
```

- The map's inline height (`:656`) becomes a ceiling: `style:max-height` is
  `min(200px, {Math.round(mapW / mapRatio) + MAP_HEAD}px)` once `mapRatio` and `mapW` are known, `200px` before.
- In the wide layout the map's height goes by the box, never by what is beside it: were it stretched to its row, a
  picked screen's row (or a fold, or ✎ Improvise opening) would change the row's height and the map would grow or
  shrink between the two clicks of a double-click (2.4), and the folds would chase it. So `.lay` is
  `align-items: start` (not `stretch`), and `boxFit` writes the box's height on `.rh` as `--box-h`
  (`box.clientHeight` px, each run; part of its key). The wide block's `.nav` and `.mapbox` lines are:
  `.nav { max-width: none; align-items: stretch; height: max(120px, min(200px, var(--box-h, 200px))); }` and
  `.mapbox { max-width: none; height: 100%; min-height: 0; }` (the ceiling above still caps it). So the map is the
  box's height (the pad's 120 px at least, 200 px at most, never past what the map needs): 164 at 1280×720, 188 at
  1024×768 in one window. (`.fit .area` is a size container: the map adds no height of its own, so `100%` is all it
  takes.) Narrow, it keeps today's `clamp(110px, 20vh, 200px)` under the same ceiling, and a picked screen's row is
  under the map there, so it moves nothing.
- `.top.withsel` and `.sel` keep `position: sticky; top: 0` for the last-resort scroll. `--pin`, `topH` and `selH`
  (`:250-252`, `:540`, `:543`, `:601`) go with `.nav.pinned`.
- Tab order: the pad comes first (it is first in the markup), then the top row. Fine: the pad is the box's first thing.
- "Objects here (or click one on the stage):" (`:749`) stays the line's lead; its span gains `overflow-wrap: anywhere`.

**c. What still does not fit folds: "＋N more ▾".** The owner's answer: the chips keep their name and score, and a
"＋N more" button is acceptable. So a chip is never shrunk; the ones that don't fit wait behind the button.

*The rule.* While the box (`.mode-host`) has more content than height:

1. The Last: line goes first (the 📜 Log has it, and Ctrl+Z).
2. Then the Objects here line folds from its end, down to one object.
3. Then the chips fold from the end, down to one chip.
4. Then the objects get back, in order, as many as still fit.
5. If it still does not fit, the box scrolls down as today (the fade at its foot).

Always in sight, never folded: the pad, the map, the top row, the selection line, the line's lead words, ✨ Show all
and ✎ Improvise's fold button (the line's tail). An open ✎ Improvise row counts as content: opening it folds more.

*The code.* New `src/play/rpg/boxfit.ts`:

```ts
/** A list that folds from its end: `n` things, `show(k)` leaves the first k in sight (k < n: "＋{n-k} more ▾" after them). */
export interface FoldList { n: number; show(k: number): void }
/** The rule above, on anything that can say whether it fits. What stays in sight of each. */
export function fitLists(fits: () => boolean, last: ((on: boolean) => void) | null, objects: FoldList, chips: FoldList): { last: boolean; objects: number; chips: number }
/** `use:boxFit` on `.rh`: keeps the rule as the box, the window or what's in it changes. */
export function boxFit(rh: HTMLElement, opts: { onfit: (folded: { chips: string[]; objects: string[] }) => void }): { update(o): void; destroy(): void }
```

- `boxFit` finds the box (`rh.closest('.mode-host')`; none: it does nothing), the chips
  (`rh.querySelectorAll('.side > [data-host-players] > [data-player-row]')`: the block in `.side` only, never the
  copy in the open list, which is in `.rh` too; their button `[data-chips-more]`), the objects
  (`[data-objects-line] > [data-fold-item]`, their button `[data-objects-more]`) and `[data-last]`.
- `fits` is `box.scrollHeight <= box.clientHeight + 1`. (`scrollHeight` does not depend on where the box is
  scrolled: a run never scrolls it. The fixed boxes inside it, the card, the lists and the notes' box, add nothing to
  it.)
- `show(k)` sets the attribute `data-folded` on the things past the first k, takes it off the others, and on the
  list's button sets or clears `hidden` and writes the count into its `[data-more-count]` span (`＋3 more ▾`). The
  action writes that text itself, so the button has its final width while it is fitted; Svelte renders the span empty.
- New in `src/app.css`: `[data-folded] { display: none !important; }` (a chip is `display: flex`, which would win over
  `hidden`).
- When it runs: once mounted; from a `ResizeObserver` on the box and on `rh`; from a `MutationObserver` on `rh`
  (`childList`, `characterData`, `subtree`). Always in the next animation frame, once a frame at most. It disconnects
  the `MutationObserver` while it changes things, and it remembers a key after each fit (the box's client width and
  height, `rh`'s width, the two counts, `rh.textContent.length`): a callback that finds the same key does nothing, so it
  cannot loop or raise "ResizeObserver loop" errors. Each run starts from everything shown.
- `onfit` gets the folded players' ids (`data-player-id`) and the folded objects' ids (`data-fold-item`'s value: an
  object's id is no secret; nothing reads it but the list below). `RpgHost` keeps them in
  `folded = $state({ chips: [], objects: [] })`, assigned only when they differ.

*The chips' button and list.*

- `PlayerChips.svelte` gains two props: `only?: string[]` (draw just these players, each with the number key it has
  among all of them: the `{#each session.players as p, i}` stays and skips the others) and `more?: Snippet` (rendered
  as the block's last child). With `only` it does not bind `el`, and its block carries `data-chips-copy` instead of
  `data-host-players` (and no `use:scrollMore`): `[data-host-players]` stays the one block of chips in the panel, for
  `boxFit`, the CSS (`.side > [data-host-players]`) and the tests. Its chips keep `data-player-row` and
  `data-player-id` (Play's menu and drags go by them).
- `HostPanel.svelte:2080-2106`: `chips(inRound, opts?: { only?: string[]; more?: Snippet })` passes both on, and
  `bind:el` becomes a function binding that ignores the `only` copy's element. `rpgChips` passes its argument through:
  `{#snippet rpgChips(opts)}{@render chips(true, opts)}{/snippet}`. `RpgHost`'s prop becomes
  `chips?: Snippet<[{ only?: string[]; more?: Snippet }?]>`.
- In `RpgHost`, the `more` snippet is a button: `class="small more"`, `data-chips-more`, `hidden`,
  `aria-expanded={chipsOpen}`, `class:has-on` while a folded player is selected
  (`folded.chips.some((id) => selected.includes(id))`), its title the folded players' names (`nameList`), its click
  `chipsOpen = !chipsOpen`, and inside it only `<span data-more-count></span>`. `.more.has-on` wears the selected look
  (the yellow ring of `.obj.picked`, `:1118-1122`): a folded player who is selected is never lost from sight.
- Open, the rest of the chips are drawn in a box that drops from the button:
  `<div class="morebox" role="group" aria-label="More players" data-chips-more-list use:anchored={{ anchor: the button, side: 'below', align: 'start', within: dual ? undefined : '.panel', gap: 4, minHeight: 64 }}>{@render chips?.({ only: folded.chips })}</div>`.
  They are the real chips: a click selects, the score sets, a right-click or long press opens the player's menu
  (Play's `hostMenu` goes by `data-player-id`, `Play.svelte:6445`), a drag onto a party joins it. `.morebox`:
  `display: flex; flex-wrap: wrap; gap: 6px; padding: 8px; width: min(520px, calc(100vw - 32px)); max-height: 60vh; overflow: hidden auto;`
  with `.overtools`' background, radius and shadow. In one window it lies in the panel, over the Objects line and the
  tools row.
- The number keys still select a folded player (Play's keys don't look at the chips).

*The objects' button and list.*

- Each object on the line (`:750-800`) is wrapped with its 👁 / 🙈 button:
  `<span class="objwrap" data-fold-item={el.id}>…</span>` (`display: inline-flex; gap: 2px; max-width: 100%;`). The
  object's button and its menu move, unchanged, into a snippet `objButton(el)` used by the line and by the list.
- After the `{#each}`: the same kind of button, `data-objects-more`, `aria-expanded={objsOpen}`, `class:has-on` while a
  folded object is selected (`selectedObjects`), title "The rest of the objects here"; then ✨ Show all, the spacer and
  ✎ Improvise's fold button as today.
- Open: `<div class="morebox" role="group" aria-label="More objects here" data-objects-more-list use:anchored={…the same, from its button…}>`
  with `objButton(el)` and its 👁 for each folded object. One window: a hidden one is its alias here exactly as on the
  line (the snippet reads `aliases`, `:173`), dashed, never its name.
- Clicking an object in the list opens its card and closes the list.

*Both lists* close on their button again, Esc, a press outside (not one in an open menu), when nothing of theirs is
folded any more, and when the party's screen changes. One handler pair for the notes' box and the two lists (2.4).
Opening one closes the other two.

**d. Last:** (`:904-906`) gains the hook `data-last` and wraps instead of "…": `.last` loses `white-space: nowrap`,
`overflow: hidden` and `text-overflow`, and gains `overflow-wrap: anywhere`. It is the first thing folded (c, 1). Its
condition `{#if last && !obj}` becomes `{#if last}`: the card no longer sits in the box (2.6), so opening one must not
change what the box holds (check 6 holds the box's height with a card open).

**What it comes to** (worked out from the measured parts, not run). One window, default names: at 1280×720 the box is
1252×164; the pad and the map take 400 px and its whole height (the map is no longer cut); beside them the top row is
one line and under it 128 px hold 8 chips, three to a row, and two rows of objects with ✎ Improvise. At 1024×768
(1002×188) the chips sit two to a row: 5 chips and "＋3 more ▾". At 1366 and up everything is in sight. With long names
(a top row of two lines) more chips fold; nothing scrolls. With the audience window at 1280×720 (432×353): the top
row's two lines, the selection line, the pad and the map, one row of chips with "＋N more ▾" and the first row of
objects.

### 2.6 Step 4: an object's card

**Where it opens.** The card is one fixed box in both modes, `class="overtools" data-over-tools`, placed by a new
action in `src/lib/covering.ts`:

```ts
/** `use:covering={{ rect }}`: fixed to the window over `rect()` (its left, top and width; no taller than it), kept there while open. */
export function covering(node: HTMLElement, opts: { rect: () => Rect | null; z?: string }): { update(o): void; destroy(): void }
/** The pure part: where the box goes for a rectangle to cover (4 px in from its edges, never outside the window). */
export function coverPlace(rect: Rect, view: { width: number; height: number }): { left: number; top: number; width: number; maxHeight: number }
```

It works as `anchored.ts` does (`:150-240`): `position: fixed`, `transition: none`, a frame loop that places again only
when its key changed, the correction for a parent that moves fixed boxes (`:219-224`), `z-index` `var(--z-menu)` unless
`z` is given. A null rectangle leaves it where it was.

- **One window**, and with the audience window when the panel is under the stage (1024×768): the rectangle runs from
  the top of `.act` to the bottom of the tools row (`[data-tools-row]`), the width of `.act`. That is the whole box and
  the tools row: 1252×207 at 1280×720, 1002×231 at 1024×768, 1338×228 at 1366×768. While the Amount row is open
  (`[data-award-row]` in `.act`), it ends at that row's top instead, so points can still be given with a card open.
  With no tools row in sight (folded behind ⋯ Tools, or the strip asking), it ends at `.act`'s bottom.
- **Audience window, the panel beside the stage** (`.panel.side.dual`): the rectangle is the host info strip's
  (`[data-host-info]`, under the stage copy: 819×259 at 1280×720, 874×276 at 1366, 1024×324 at 1600, 1229×389 at 1920),
  when that strip is at least 160 px tall; else the first rule. Nothing there is on stream, and the panel's pop-ups may
  already go over the host's side in that mode (`HostPanel.svelte:2908-2912`).
- `cardRect` is a function in `RpgHost`, read by `covering` each frame (so it follows the panel as it changes):
  `act = node.closest('.act')`, `panel = node.closest('[data-host-panel]')`, `tools = panel.querySelector('[data-tools-row]')`,
  `award = act.querySelector('[data-award-row]')`, `info = document.querySelector('[data-host-info]')`. With `dual` and
  `panel.matches('.side')` and an `info` at least 160 px tall: `info`'s rectangle. Else left and width `act`'s, top
  `act`'s top, bottom: `award`'s top when there is one; else the tools row's bottom when it has a height and is not
  `inert` (one window, the strip asking: `HostPanel.svelte:2742`, `inert={!!ask && !dual}`; the card must not cover
  the strip); else `act`'s bottom. No `act` (never in practice): null.
- `RpgHost`: the two card blocks (`:721-743`) become one, `{#if obj}{#key obj.el.id}<div class="overtools" data-over-tools use:covering={{ rect: cardRect }}>…{/key}{/if}`,
  with the tool on the stage's box at its top in one window (as today, `:732`) and in `.side` with the audience window
  (as today, `:704`: `{#if !obj || dual}`). The Objects here line is drawn with a card open in both modes
  (`{:else}` at `:744` goes, and the second `.objs` at `:803-806`).
- Gone with it: `cardFrom` and `cardAnchor` (`:226-237`), `cardEl`, the effect that scrolled the box to the card
  (`:253-282`), `.nav.pinned`. `.overtools` (`:1232-1242`) loses `width` and `max-height: 70vh`, and its `overflow`
  becomes `hidden auto`.
- The pad and the map are under the card while it is open in one window. The arrow keys still move the party, and
  moving on closes the card (`:207-214`), as do ✕ and the button that is done with it.

**The card, wide and short** (`ObjectCard.svelte`). It is 819 px wide or more wherever it opens now, so its rows are
few:

1. **The head row** (`:220-242`) takes the foot row's controls (`:387-400`), in this order: the name, ✎, the kind, the
   👁 / 🙈 state, then `🙈 Hide from viewers` / `👁 Show to viewers` (or "Never shown to viewers"),
   `💠 Make it a token…`, `🗑 Remove`, then 🫣 Peek and ✕. Each under the condition it has today (`!onStage` for all
   three; `makeLine && !masked` for the token). The foot row goes.
2. Its hint ("Drag avatars on the stage to move them, or this onto one to pick it up") becomes the name's tooltip
   (`title` on the `<b>`, `:221`).
3. The name wraps and ✕ never stands alone on a line: the `<b>` gets `flex: 1 1 12em; min-width: 0; overflow-wrap: anywhere;`,
   and 🫣 Peek and ✕ sit together in `<span class="ends">` (`display: inline-flex; gap: 6px; margin-left: auto; flex: none;`).
   The `.spacer` goes.
4. **Compare folds.** The stats row (`:353-363`) ends with
   `<button class="tiny" aria-expanded={cmpOpen} data-compare-fold>⚖ Compare {cmpOpen ? '▾' : '▸'}</button>` when
   there is something to compare (`npcStats.length && numberFields.length`); the `.cmp` row (`:364-385`) is drawn only
   while `cmpOpen` (false to start; the card is keyed by its object, so each card starts folded).
5. `.notes` (`:440-445`) gains `overflow-wrap: anywhere`.

At 1280×720 in one window that is: 16 px of padding, the head 28, the notes 20, the names row 28, the buttons 32, the
stats 28 and four gaps of 6: 176 px in 207. A card with more than a line of buttons or notes scrolls down in its box,
never sideways.

### 2.7 Step 5: right-click menus in columns

`src/lib/ContextMenu.svelte`. Only a menu that would otherwise scroll changes shape, in every round and in the editor.

- **Markup.** The items are wrapped: `.cm` (fixed, the border, `max-height`, `overflow: hidden auto`) holds
  `<div class="cols" class:multi={cols > 1} style:column-count={cols > 1 ? cols : undefined}>`, which holds the
  `{#each}` (`:118-166`). The wrapper is needed: a multi-column box with a height limit overflows sideways, and one
  without a limit balances its columns; so the limit and the last-resort scroll stay on `.cm`.
- **CSS.** `.cm` loses `display: flex; flex-direction: column` and gets `max-width: calc(var(--cols, 1) * 320px + 8px)`
  (`style:--cols={cols}`). `.cols { display: flex; flex-direction: column; }`;
  `.cols.multi { display: block; column-gap: 8px; column-rule: 1px solid var(--border); }`;
  `.cols.multi > * { break-inside: avoid; }`; `.cols.multi > .heading { break-after: avoid; }`;
  `.cols.multi > :is(button, .mrow) { width: 100%; box-sizing: border-box; }` (a button shrinks to its words outside a
  flex column).
- **How many.** New in `src/lib/anchored.ts`, with a test:

  ```ts
  /** The columns a menu `height` tall needs to fit `room` (1 to 3), no more than `across` has room for at `width` each. */
  export function menuCols(height: number, room: number, width: number, across: number): number
  // = clamp(ceil(height / room), 1, min(3, max(1, floor(across / width))))
  ```

  The effect (`:14-41`) becomes: `cols = 1`; after `tick()`, measure and call `placePopup` as today; if the height is
  over `p.maxHeight`, set `cols = menuCols(height, room, box.offsetWidth, across)`, `tick()`, measure and place again,
  once. `room` and `across` are the bounds' height and width less 8: the panel's rectangle when the menu is kept in
  it (`panel`), else the window's. Not `p.maxHeight`: that is the room on one side of the pointer, and a wider menu
  may be placed on another side. All in one frame (ticks are microtasks). A menu still too tall at three columns
  scrolls down, as today.
- **The second placing stays in the panel.** A menu three times as wide may find no room beside the pointer, and
  `placePopup` would then try the window and put it over the stage, on stream in one window. So with `cols > 1` and
  a `panel`, the second placing is new pure `placeInside(size, at, bounds)` in `anchored.ts` (with a test): the menu's
  rectangle whole inside `bounds` (the panel's, 4 px in), its top `at.y` moved up as far as it must be, its left the
  pointer's `x + 2` or, when that runs past the right edge, `x − 2 − width`, clamped to the bounds; `maxHeight` the
  bounds' height. It may cover the chip that was right-clicked, never the stage. Without a `panel` (the audience
  window, the editor's own windows), `placePopup` as today.
- **Keys.** ↓ ↑ Home End go by the buttons' order in the page, which is down each column then the next: unchanged
  (`:91-96`). New, with `cols > 1`: ← and → move to the button in the next column that way whose middle is nearest in
  height (by `getBoundingClientRect`); at one column they do nothing, as today. A button's column is
  `Math.floor((r.left − cols.left) / ((cols.width + 8) / cols))` (`cols` the `.cols` box's rectangle, 8 the column
  gap), so a `.mrow`'s buttons side by side (↶ Undo · ↷ Redo) are one column, not two; from the first or last
  column, ← or → does nothing.
- **Lines wrap.** `button` (`:188-197`) changes `white-space: nowrap` to `white-space: normal`. `.label` and `.rname`
  lose `overflow: hidden; text-overflow: ellipsis; white-space: nowrap` and gain `overflow-wrap: anywhere; min-width: 0;`.
  `kbd` gains `white-space: nowrap; flex: none;`. `.line` loses `white-space: nowrap`.

Worked out against today's sizes: a player's 16 lines (480 px) in one window, with the panel's height as the room
(317 to 440 px, less 8 for the 4 px in at each edge), become two columns of about 240 px at every size, placed
inside the panel. (Today's 193 to 331 px in sight were the room on one side of the pointer.) With 2.3's short "→ who", an object's
action lines read whole.

### 2.8 Step 6: the 💠 New token box

**One row where there is the width** (`src/lib/TokenBox.svelte`). Its homes are narrow (the editor's inspector, a
pop-up) or wide (👥 Players, the one-window Bank), so it goes by its own width, measured: `bind:clientWidth={w}` on
`.token-box` (`:103`) and `class:wide={w >= 560}`. (Not a container query: making it a size container would collapse
it in a pop-up that sizes to its content.)

- `{@render who?.()}` (`:139`) is wrapped: `<div class="whoslot">…</div>`, drawn only when `who` is given.
- `.token-box.wide`:

  ```css
  display: grid;
  grid-template-columns: minmax(10em, 22em) auto minmax(0, 1fr) auto;
  align-items: end;
  gap: 6px 12px;
  ```

  `.head`, `.said` and `.whoslot` span the row (`grid-column: 1 / -1`), each on its own line; then one line: Name ·
  the look (the emoji box, or "Look: …") · the ticks (`.wide .ticks`:
  `flex-direction: row; flex-wrap: wrap; gap: 2px 12px; align-items: center;`, the one-window 🔒 line among them,
  wrapping) · the buttons (`.row`). For that order in the grid, `.said` and `.whoslot` take `order: 1` and the four
  cells `order: 2` (`.head` is first as written).
- The Name box is 22em at most, not the row's whole width. About 96 px tall instead of 255. Narrower than 560 px it is
  exactly today's.
- Words, keys (Enter makes it, Esc cancels), the refusals and the 32 px touch sizes are unchanged.

**In the Bank it takes the list's place** (`src/play/host/Bank.svelte`). In one window (`!dual`), while the box is open
(`making`, `:428-439`), what follows it is not drawn: "What Ann holds" (`{#if holder}`), The game's tokens, the groups,
"No token called…", "＋ Prizes not out yet" and the `＋ New token…` button's row, down to the end of the list
(`:440-512`): one `{#if !(making && !asked && !dual)}` around them. (`asked` first, as the chain above it has it: a
token question drawn in the box's place keeps the list.) The head, the "Give … to:" names row (who gets the new token
is picked there), the waiting line and the box stay. Made or cancelled, the list is back. With the audience window the
Bank is unchanged. The box is then the menu's only tall thing: about 96 px with the head and the names row, inside the
209 px the menu has at 1280×720.

👥 Players (`rpg/PlayerCard.svelte:482-492`) gets the one-row box by its width alone: ＋ Make token and Cancel are on
the box's one line, in sight under the card.

### 2.9 Keys, touch, one window, older saves

- **Keys.** New: ← → in a menu laid out in columns. Esc closes the notes' box or a "＋N more" list, and nothing else
  that press. Everything else is unchanged: the arrows and the pad, 1–9, G, V, J, Q, I, Esc for the selection.
- **Touch.** A tap on "＋N more ▾" opens its list; a long press on a chip in it opens the player's menu. The new buttons
  (`📝 Notes`, the two "＋N more ▾", `⚖ Compare`) are `.small` or `.tiny` buttons in the box, so the panel's touch rule
  gives them 32 px (HOST-UX-SPEC 4.2, "Sizes"); `tests/e2e/touchsize.mjs` gains them.
- **One window.** As 2.2. Checked point by point in the test: the two lists and the card never hold a hidden object's
  name; the notes' box holds only what `[data-screen-notes]`' tooltip held.
- **Older saves, the room.** Nothing saved, sent or stored changes.
- **Screen readers.** The selection line's `aria-label` reads the whole selection ("Selected: Ann, Bob · Sword"). The
  lists are `role="group"` with a name; their buttons carry `aria-expanded`. A folded thing is `display: none`, so it is
  not read twice.

### 2.10 Files

| File | What |
| --- | --- |
| `src/play/rpg/RpgHost.svelte` | The markup of 2.5b; the notes' button and box; the selection line; `.pickrow`; the two "＋N more ▾" and their lists; the one card block with `use:covering`; the CSS; what 2.6 lists as gone |
| `src/play/rpg/boxfit.ts` (new), `boxfit.test.ts` (new) | `fitLists`, `boxFit` |
| `src/lib/covering.ts` (new), `covering.test.ts` (new) | `covering`, `coverPlace` |
| `src/play/rpg/ObjectCard.svelte` | The head row, the Compare fold, the wrapping rules, the button titles' "For …" |
| `src/play/rpg/hostops.ts` | `selectionCount`; `ObjectAct.who`; the menu line's hint |
| `src/lib/actions.ts` | `whoArrow`'s `most` |
| `src/play/host/PlayerChips.svelte` | `only`, `more`; `.players.inround` without its own scroll |
| `src/play/HostPanel.svelte` | `cellRoom` and the one-column `.act` while walking; `.mode-host.rpg` and `data-rpg-box`; the `chips` snippet's options |
| `src/play/Play.svelte`, `src/play/HostInfo.svelte` | The host info strip's columns on the `.flow` wrapper; `data-host-info` |
| `src/play/rpg/MapView.svelte` | The full map's two-line names |
| `src/lib/ContextMenu.svelte`, `src/lib/anchored.ts` | Columns, ← →, wrapping lines; `menuCols`, `placeInside` |
| `src/lib/TokenBox.svelte`, `src/play/host/Bank.svelte` | The one-row box; the list put away while it is open |
| `src/app.css` | `[data-folded]` |
| `tests/e2e/helpers.mjs` | `rpgBoxIn = hook('data-rpg-box')`, and its row in `docs/development.md`'s table |

### 2.11 Tests

**New: `tests/e2e/rpgroom.mjs`**, written as "Writing an e2e file" in `docs/development.md` says (`appFile`,
`failureShots`, `launchChromium`, `assert` / `assertEq`, `until`, `section`, the hook helpers; `// @ts-check`). Added to
shard 3's list in `scripts/e2e-shard.mjs` (`SHARDS`, `:39-45`). The game and the audit start from the scratch
`rpgmenu/lib.mjs` (`makeGame(n, long)`, `audit`), moved into the file; it opens the game with `openGameFile`, as
`lib.mjs`'s `start` does. No network, no buzzer.

It runs four shows (one window and the audience window, each with 2 and with 8 players) and in each sets the window to
1024×768, 1280×720, 1366×768, 1600×900 and 1920×1080 with `setViewportSize`. At every size:

1. **Nothing overflows sideways.** One helper, `sideways(page, roots)`: under `[data-host-panel]`, `[data-over-tools]`,
   `[role="menu"]` (the right-click menu), `[data-chips-more-list]`, `[data-objects-more-list]`,
   `[data-screen-notes-box]` and `[data-host-info]`, every element in sight (a rectangle with width and height, not
   `visibility: hidden`, not in an `[inert]` sizer) whose computed `overflow-x` is `auto`, `scroll` or `hidden` has
   `scrollWidth <= clientWidth`. Left out: inputs, selects and textareas, and an element whose `text-overflow` is
   `ellipsis` (check 2's, which keeps the two caps of 2.2: a chip's `.who` past 14em and the minimap's `.nm` would
   fail here otherwise). The roots are read after the state is drawn (`until` it is there), so a list or menu not yet
   open is not passed over empty. It returns the offenders (their path, both widths, their first words) and the
   assertion prints them. Run in each state: the base; all players selected; a screen picked on the minimap; ✎ Improvise open; the
   character's card open with all players selected; a player's menu; the character's menu; the 🏦 Bank with ＋ New
   token… open; the notes' box (one window); each "＋N more" list when its button is there. With long names too
   (a second pass of the 8-player shows with `makeGame(8, true)`).
2. **No words cut.** In the same states, under the same roots: no element with `text-overflow: ellipsis` has
   `scrollWidth > clientWidth`, but a chip's `.who` and the minimap's `.nm`.
3. **The basic controls are in sight** (default names, both modes, 2 and 8 players, the base state): the box does not
   scroll (`scrollHeight <= clientHeight + 1` on `rpgBoxIn(page)`); the pad (`getByRole('group', { name: 'Move the
   party' })`) and the minimap (`.mapbox`, given the hook `data-minimap` for this) lie whole inside the box's
   rectangle; every chip of `[data-host-players]` is whole inside it or has `data-folded`, the "＋N more ▾" button is
   whole inside it whenever one has, and the chips in sight plus its count make all the players; the Objects here
   line's lead, its first object and ✎ Improvise's button are whole inside it. With long names (the 8-player pass): in
   one window the box still does not scroll, and in both modes the pad and the map are whole inside the box with it
   scrolled to its top. (With the audience window at 1280×720 a long-named top row of three lines, the selection
   line's row and the map, 144 px there, leave too little for the rest: the last-resort scroll of 2.2, allowed.)
4. **The folds work** (one window, 1024×768, 8 players, default names): "＋N more ▾" opens `[data-chips-more-list]`
   inside the panel's rectangle with N chips; a click on one selects that player (the button then wears `.has-on`, the
   selection line's count is one more); Esc closes the list and keeps the selection. At 1920×1080 no chip has
   `data-folded` and the button is `hidden`. The objects' list the same, one window at 1024×768 in the long-names
   pass: the test first asserts its button is shown there (so a fold that stops working fails, it is not skipped),
   then opens the list, and a click on an object in it opens that object's card and closes the list.
5. **The stage keeps its size.** `stageBoxIn(page)`'s rectangle is taken at the round's start, per size, and equals it
   in every state of 1 (rounded to the pixel).
6. **The card.** One window, 8 players selected, the character's card: at all five sizes it lies inside the panel, from
   `.act`'s top, as wide as `.act` (to 8 px); at 1280×720 its action buttons, its stats and ✕ are whole inside its
   rectangle without scrolling (`scrollHeight <= clientHeight + 1`); a button's words end "→ Player 1, Player 2 +6" and
   its title names all eight ("For Player 1, …, Player 7 & Player 8"). Audience window at 1280×720: the card lies inside `[data-host-info]`'s rectangle, and the
   box's `scrollHeight` is what it was before the card opened.
7. **Menus.** One window: a player's menu has `scrollHeight <= clientHeight + 1` and lies inside the panel's rectangle
   at all five sizes, and never over the stage (`stageBoxIn`'s rectangle and the menu's do not meet); at 1280×720 its
   `.cols` has a `column-count` of 2 or 3; ↓ from the first line reaches the second, → reaches a line whose left edge
   is further right. An object's menu the same.
8. **One window keeps its secrets.** With the test game's two hidden objects: neither name ("Assassin", "Chest" in the
   short game) is anywhere in the text of the panel, the objects' list, or a hidden one's card before 🫣 Peek; the
   notes' box text equals the notes.
9. **New token.** One window at 1280×720: 🏦 Bank, ＋ New token…: the box's ＋ Make token and Cancel are whole inside the
   Bank's menu, the menu does not scroll, and no `[data-bank-token]` is drawn; Cancel brings them back.

No page error in any show (`page.on('pageerror')`, as the other files collect them).

**Unit.**

- `src/lib/actions.test.ts` (beside `:1489-1504`): `whoArrow` with one, two, three and eight names (" → Ann, Bob +1",
  " → Ann, Bob +6"), `most: 3`, and the ask.
- `src/play/rpg/hostops.test.ts`: `selectionCount` (none; 1 player; 2 players and 1 object; objects only; teams; a
  player no longer in the game not counted); `objectActs`' `who` set only past two names.
- `src/play/rpg/boxfit.test.ts`: `fitLists` against made-up heights: all fits (nothing folded); Last: alone is enough;
  objects fold to one, then chips; the objects come back when the chips were the tall ones; nothing fits (one of each,
  and it reports so).
- `src/lib/anchored.test.ts`: `menuCols` (fits: 1; 480 in 209: 3; 480 in 294: 2; never over 3; one column when
  `across` has room for one); `placeInside` (whole inside the bounds; right of the pointer, else left of it; moved up
  at the foot; `maxHeight` the bounds' height). `src/lib/covering.test.ts`: `coverPlace` (inside the rectangle; clamped to the window).

**Existing e2e to update** (run each after the step that touches it):

| File | What changes |
| --- | --- |
| `hostlayout.mjs` | `:41`, `:2815-2817`, `:3024-3046`: for the Adventure, the box is clear of the main button under the title card and, walking, reaches `.act`'s right edge; the board game's check is unchanged. `:700-703`: the selection line says "Selected: 3 players" and its title holds "Ann, Bob, Cy" |
| `hostchips.mjs` | `:3431-3453`: an object's card covers the box and the tools row (its top at `.act`'s top, its foot at the tools row's foot); the pad is under it, so "the pad where it was and in reach" becomes "the pad back where it was once the card closes". The chips-cut checks (`chipsCut`) pass by the chips being whole or folded |
| `rpg.mjs` | `:1687` `says`: reads the line's `.words` title (`'Ann, Bob · Sword'`), not its text; `:1737-1957` and `:3567` lose the trailing " —"; "Nothing selected" (one place) stays; `:3750` "Last:" stays. Any check of the card's foot row (Hide / Remove) finds them in the head |
| `hostroom.mjs` | `:498`, `:560`, `:590`: "Selected: 1 player", "Selected: 2 players"; `Clear selection` is found by its role name as before |
| `worldfixes.mjs` | `:12`, `:313-330` (the card under "the pinned pad and map", two windows) becomes: the card opens over the host info strip and the box does not grow. `:347`: `[data-screen-notes]` holds the 📝 Notes button; the notes are read from its tooltip or its box. Its ten `.mode-host` checks: re-read each against the new layout |
| `bank.mjs` | Where it opens ＋ New token… in one window and then reads the list: after the box closes |
| `tokenbox.mjs` | Unchanged where the box is under 560 px; where it is wider (👥 Players), nothing it reads moves but the layout |
| `touchsize.mjs` | Add 📝 Notes, both "＋N more ▾", ⚖ Compare to the adventure's 32 px list |
| Any adventure test with many players on a small window (`rpg`, `hostroom`, `hostchips`, `hostnarrow`, `phonepanel`, `touch`) | A folded chip is still in the page (`data-folded`, `display: none`): `playerRowsIn(page).nth(i).click()` on it waits for ever, and a count of `[data-player-row]` counts it. Click a folded player through "＋N more ▾" (or select it with its number key), and count only those in sight where sight is what is checked. While a list is open its copies are `[data-player-row]` too: count `[data-host-players] > [data-player-row]` for the block |
| `tokenfly.mjs`, `playhistory.mjs`, `partnerteams.mjs`, `editormedia.mjs`, `audio.mjs`, `cardaction.mjs`, `cardrounds.mjs` | They use the kept hooks (`data-over-tools`, `data-objects-line`, `data-improvise`, `.rh`): run them; fix only what a moved element breaks. A click on an object that is now folded goes through its list, or the test's window is made wide enough |

### 2.12 Docs and changelog

- `docs/SPEC.md`: §6.2 item 7 (about `:1405-1409`): "an adventure's first in its box's right half" becomes the layout
  of 2.5 (the pad and the map the box's left column; the chips and the objects beside them; "＋N more ▾"); the RPG
  host paragraph (about `:1957`): the card over the box and the tools row, the notes' button, the selection line's
  count; `:2013` and `:2031` keep their words (hidden objects numbered; Only selected). Add the two rules of 2.2 to
  "The host panel's rules": no sideways scrolling, no words cut to "…".
- `docs/HOST-UX-SPEC.md` 4.2: a line under its heading: for the adventure, items 5, 6 and 8 are replaced by this
  section (item 8's own scrolling box of chips stays for the board game).
- `docs/hosting.md`: `:328`, `:341` (the Objects here line: add "＋N more ▾"); `:881` (the card: "over the round's box
  and the tools row; with the audience window, over the host notes under the stage"); `:926` (✎ Improvise: unchanged
  place). A sentence on 📝 Notes and on the selection line's count where the top row is described.
- `docs/keyboard-shortcuts.md` (the right-click paragraph, about `:123`) and the keys list (`src/play/hostkeys.ts`):
  "← → in a right-click menu with columns".
- `docs/development.md`: the helper table's new row (`rpgBoxIn`, `data-rpg-box`, `.mode-host.rpg`).
- `CHANGELOG.md`, under `## Unreleased`:

  `### Changed`
  - `Adventure, one window: the round's box uses the panel's whole width, the pad and the map stand beside the top row at the box's full height, and the players' chips and the Objects here line fold what doesn't fit behind “＋N more ▾” instead of scrolling. A chip keeps its name and score.`
  - `Adventure: an object's card opens over the whole box and the tools row (with the audience window, over the host notes under the stage), wide and short: Hide, Make it a token and Remove are on its top row, and Compare opens from ⚖ Compare.`
  - `Adventure: the selection line says how many are selected (“Selected: 3 players · 1 object”; the names are in its tooltip), the screen's and the round's notes open whole from 📝 Notes, and a screen picked on the minimap gets its buttons on a row of their own, its name whole.`
  - `A “Host picks who” button names two players at most (“→ Ann, Bob +6”); its tooltip names them all.`
  - `Right-click menus: one too tall for its room is laid out in two or three columns instead of scrolling (← → move between them), and a long line wraps instead of ending in “…”.`
  - `💠 New token: one row where there's the width, and in the 🏦 Bank in one window it takes the list's place while it's open.`

  `### Fixed`
  - `Adventure: the host box no longer scrolls sideways: not by the 2 px it always did, not when an object's card had several players picked, and not in the host notes under the stage with the audience window.`
  - `Adventure, one window: the map is no longer cut at the box's foot at 1280×720, and the Objects here line and ✎ Improvise are no longer under the fold with eight players.`
  - `The full map's screen names take two lines before they are cut.`

### 2.13 Build order

Each step is one commit (or a few), leaves `npm run check`, `npm test`, `npm run check:e2e`, `npm run format:check` and
the named e2e files green, and ends with `npm run build` and a look at 1280×720 and 1920×1080 in both modes.

1. **Sideways, the small ones.** 2.3 items 1, 2, 4, 5 and `data-host-info`. Start `tests/e2e/rpgroom.mjs` with the
   shows, the sizes, check 1 for the base, selected, picked and Improvise states, and check 5. Shard list.
   E2E: `rpgroom hostchips hostlayout worldfixes`.
2. **"→ who".** 2.3 item 3, its unit tests. E2E: `rpg boardgame boardturn`.
3. **Menus.** 2.7, `menuCols`, `placeInside` and their tests; `rpgroom` check 7 and the two menu states of check 1.
   E2E: `rpgroom rpg popups a11y editorfeatures` (menus are app-wide).
4. **The card.** 2.6: `covering.ts` and its test, the one card block, the wide card, and Last:'s `{#if last}` (2.5d:
   check 6 needs the box unchanged by a card); `rpgroom` check 6 and the card state. E2E: `rpgroom hostchips worldfixes rpg tokenfly cardaction`.
5. **The top row.** 2.4: the notes, the selection line (`selectionCount`, its test), `.pickrow` (as a row under the
   minimap for now), the full map's names; `rpgroom` check 2. E2E: `rpgroom rpg hostroom hostlayout worldfixes touchsize`.
6. **The token box.** 2.8; `rpgroom` check 9. E2E: `rpgroom tokenbox bank prizes`.
7. **The box's width.** 2.5a alone. E2E: `hostlayout hostchips rpg`.
8. **The layout.** 2.5b and d (no fold yet: the box may still scroll at the small sizes). `boxfit.ts` starts here
   with `boxFit` writing `--box-h` only (the map's height in the wide layout needs it); step 9 adds the folds.
   E2E: `rpgroom hostchips hostlayout hostroom worldfixes rpg touch hostnarrow`.
9. **The folds.** 2.5c: `boxfit.ts` and its test, the two buttons and lists, `PlayerChips`' `only` and `more`;
   `rpgroom` checks 3, 4 and 8. E2E: `rpgroom hostchips hostlayout rpg touchsize phonepanel`.
10. **Docs and changelog** (2.12), then `npm run gate` in the background.

The builder checks three things in a browser before trusting them (read from code, not run):

- A chip drawn twice (folded in the block, live in the list) while its score is being set: the box opens in the list's
  chip, and the folded copy's hidden box takes no focus.
- `use:covering` inside `.mode-host` (which clips): the card is fixed to the window and not cut, as `.overtools` under
  `use:anchored` is today.
- The multi-column menu in the WebView2 desktop app: `break-inside: avoid` on a flex button holds, and the first
  button is focused after the second placing.

### 2.14 Not in this section

- 👥 Players, the full map and the 🏦 Bank's list scrolling **down** in the panel in one window (320 px of 1105 at
  1024 for 👥 Players): they are windows held in the panel, and scroll by design. Only the token box in them changes.
- The audience window's column at 1280×720 spending 267 px on the status line, the sound warning, the tools row and
  the fixed bar: other rounds share those rows.
- The board game's chips (their own scrolling box past two rows, HOST-UX-SPEC 4.2 item 8) and its cell.
- 👥 Players' rows cutting a long name (110 px of 137): not the adventure's box.

### 2.15 Calls made (owner may veto)

1. **The status line stays as it is; the pad and the map go beside the top row instead.** The mapping report folded
   the box's top row into the status line to win 37 px. That line is every round's (the round's name, 🏅, the click
   note, the 📱 and sound chips, what screen readers hear), and a second layout of it for one round kind is the parallel
   thing the owner asks not to build. Putting the pad and the map in a column the box's whole height wins the same
   36 px for them, and more: a top row that wraps can no longer push the pad down. Veto: the status line's hint could
   still go, for one more row of chips at 1024×768.
2. **The selection line always says a count**, never names ("Selected: 3 players · 1 object"), with the names in its
   tooltip and for screen readers. The report kept names up to two. A line whose width changes as each chip is clicked
   rewraps the row and moves the chips under the pointer; a count in a slot of one width moves nothing. The chips and
   the objects already show who is picked, and a folded one lights its "＋N more ▾".
3. **Objects fold before chips**, each down to one, and Last: goes first of all. Chips are what the host clicks most;
   an object can also be clicked on the stage.
4. **"＋N more ▾" opens the rest** (the N that don't fit), not the whole list again: nothing is on screen twice.
5. **The card covers the pad and the map in one window** (the owner's call), and gives way to the Amount row when
   that is open, so points can be given with a card up. The card scrolls down in the smaller room then.
6. **With the audience window the card covers the host notes under the stage**, not the stage copy and not the box.
   The card shows the object's own notes; the screen's notes are back when it closes.
7. **"→ Ann, Bob +6"**, not "→ everyone here": the count is right whoever is picked, and "everyone here" is already a
   choice on the card's names row with its own meaning.
8. **A picked screen's buttons leave the minimap's head** for a row beside (or under) the map, rather than a second
   line in the head: the map must not move between the two clicks of a double-click.
9. **📝 Notes opens a box in the panel in one window.** It shows only the notes the panel already shows there (cut
   short today, whole in the tooltip), and only when the host clicks it; it is on stream while open.
10. **Menus change shape app-wide** (the editor's too), and only when they would scroll. A menu line that was cut to
    "…" now wraps everywhere.
11. **The two caps kept**: a chip's name past 14em and a minimap cell's name still end in "…" (whole in their
    tooltips). A chip that grew with any name would fold more chips; a minimap cell is a label on a picture.

---

## 3. Partner clues: buzzers, races and selections

**Status:** to build. Nothing here is built and nothing was run: every claim is read from the code in `main` at
`36d80e8b`. Every line number comes with the function's name or the words on the line: **find the place by those**, not
by the number. This section extends `docs/PARTNER-CLUES-SPEC.md` §25 and §25.8, and builds what §25.8 left out ("Real
buzzing among the others is left for later").

**The request, in the owner's words.** The single player is whoever chose the tile. All of these are set per clue in
the editor:

- **(a) A race.** The one against a temporary team of the others. Nobody describes; everyone may buzz.
- **(b) The one describes** to the rest, or to a selection of the others (the host ultimately makes the selection), and
  those guessers buzz against each other to guess first.
- **(c) A selection or team describes** and only the one has a buzzer. Whether that buzzer is live is an editor setting.
- **Scoring**, all set in the editor: a wrong guess is that player's alone, and what it costs is a per-clue share; only
  the right guesser gains; the describer scores as usual and loses only if nobody gets it; when a temporary team wins,
  each scores in full, or they split it, or only the one who answered scores.
- **New: "the guessers lose together".** Each failed guess costs every guesser, and it does not end the clue: the clue
  runs until every guesser has passed or guessed, and the host moves on to the answer.

**The rules this section keeps.**

- No parallel feature. These are rules of the 🤝 partner clue, in `PartnerSettings.svelte`, the 🤝 box and the parts
  badge. No new clue type, no new window, no new tab.
- The host has the last word live: every chip, number key, ↺ Reset and Ctrl+Z keeps working, and a clue set to buzz is
  still judged by hand when the host wants (or when there are no phones).
- One window: every new word names players, parts and points only. Never a card's words, a file name or a typed guess.
- The stage keeps its size. Nothing new is drawn on it but words in the parts badge it already has.
- Older saves keep working: every new field is optional and left out means today's play. `GAME_VERSION` stays 2.
- No change to the buzzer room (`buzzer/src/room.ts`) or its protocol. The phone page gets words only (3.9).
- No test contacts the real room: `startBuzzer()` from `tests/e2e/helpers.mjs`.

### 3.1 Today (checked against the code)

The mapping report's anchors hold, with the corrections marked "differs" below.

- **Types.** `PartnerRules` is `src/lib/model.ts:502-543` (`rivals?: true` at `:535`, `sideScore` at `:529`, `steal` at
  `:541`). `PartnerState` starts at `:1411` (`rivals` at `:1439`). `ScoreEvent` is `:1181`.
- **Repair.** `model.ts:3215-3224`: the boolean keys (`'includePicker', 'partnerSafe', 'typeGuess', 'steal'`), `sides`,
  `sideCount`, `sideScore`, and `rivals` dropped unless `p.sides === 'everyone'` (`:3224`). Unknown keys are kept.
- **Who plays.** `startPartner` (`src/lib/partner.ts:409-421`) copies `sides`, `sideCount` and, for `'everyone'` only,
  `rivals`. `rivalsOn` (`:437`) is `s.sides === 'everyone' && !!s.rivals`; `rivalIds` (`:440`) is the other side;
  `partSides` (`:717`) gives the givers and the guessers; `partnerPlayers` (`:955`) lists everyone with a role.
- **Points.** `tilePoints` (`partner.ts:112`), `partnerShares` (`:972-993`), `partnerVerdict` (`:999`), `resultLine`
  (`:1047`), `partnerReason` (`:1063`), `sidesText` (`:535`), `partsLine` (`:859`). `judgePartner` is
  `src/lib/session.ts:1128-1190`.
- **Nobody buzzes.** `ownPlayers` (`session.ts:636-651`) is non-null for the whole clue except during a steal
  (`partnerSteal`, `:659-671`). `buzzing` is `buzzerOn(...) && (phase === 'clue' && !ownPlayers(session) && !everyone ...)`
  at `src/play/Play.svelte:2268-2270` and again at `src/play/HostPanel.svelte:560`.
- **The buzzers' own code.** `fixedOut` (`Play.svelte:2309`), `stealArm` (`:2303`), the clue-opening effect
  (`:2448-2475`, "The buzzers follow the clue"), the selected-player-answers effect (`:2490-2513`), `buzzPlayer`
  (`:2520`), `openBuzzers` (`:2535`, its reset branch `:2562`: `out ? stealArm(buzz, out) : buzzReset(buzz)`),
  `award`'s buzz step (`:1798-1810`, `buzzSteps` at `:2338`, `buzzFollow` at `:2340`).
  `buzzClueOpened`, `buzzArm`, `buzzTake`, `buzzMissed` are `src/lib/buzz.ts:234`, `:273`, `:299`, `:309`.
- **Judging keys.** `partnerJudge` (`src/play/host/partner.svelte.ts:566`), `partnerQuick` (`:613`), `rivalsOpen`
  (`:626`), `whoGotIt` (`:632`), `partnerEnter` (`:649-707`), `partnerTooSoon` (`:540`). Play's own state reaches this
  file only through `PartnerHost` (`:82`): it has `award`, `stopTimer`, `pop`, but no `buzzing`, `setBuzz`, `passOn`,
  `buzzSteps` or `buzzWhat` (3.6 adds them). The stage becomes `'live'` in two places only:
  `partnerClock` (`:393`) and `partnerTimerStarted` (`:413`).
- **The 🤝 box's foot.** `src/play/host/PartnerControls.svelte:1447-1490` (`data-partner-judge`, the "Who got it?"
  row). Its only judging prop is `onjudge(got, winner?)` (`:154`), from HostPanel's `onpartnerjudge` (`:398`). Its
  stage menu's items are built at `:896-951`. Its parts line is `partsSaid` (`:296`). The box wears the ring by the
  `ring` prop (`:168`): today only `'partnerspin'`, `'describerspin'` and `'handout'` (the 📤 step while handing out).
- **The check before going on** (`src/play/host/goon.ts`). While the clue is live and not judged, its partner items
  are the `'playing'` item (`:1573-1600`) with no `box`; with no countdown (`p.clock` null) and no cards
  (`p.cards === 0`) it is instead "The countdown hasn't started: they haven't played yet." (`:1548`).
- **Phones.** `partnerStatusOff` (`buzz.ts:545-637`) sends `off: true` on every line. `passAsk` (`buzz.ts:1200`)
  returns null whenever `session.partner` is set. `buzzVerdicts` (`buzz.ts:1226`) gives a racer's own verdict for
  `rivalsOn` only. `notIn` is sent at `src/play/host/phones.svelte.ts:443` (`tiebreakOut(session)` only).
- **Passes.** `everyonePassed` (`src/play/host/goon.ts:2452`) and the room's `allPassed` (`buzzer/src/room.ts:1740`)
  both read "every seat not in `lockedOut` passed". A seat in `lockedOut` cannot pass (`room.ts:1719-1724`,
  `passView`). So once the non-guessers are locked out, "everyone passed" already means "every guesser passed".
- **The phone page.** A locked-out seat while the buzzers are out shows "Wait" over the `notIn` line or the had-go line
  (`buzzer/phone/main.ts:2085-2088`, the `you.lockedOut` branch), whatever its own status line says. A seat's own
  status line (`statusMine`) is chosen in every phase, not only the lobby (`src/lib/buzzproto.ts:936-966`), and the
  room passes `status` on in every phase (`buzzer/src/room.ts:2259-2274`). A seat's 🤫 cards cover its button only in
  the lobby (`cardsUp`, `main.ts:1797`: `v.phase === 'lobby'`); with the buzzers out they go aside and the button shows.
- **The phones' partner lines** are built twice: `partnerStatusOff` (`buzz.ts:545`, a room that takes cards: big and
  small lines, `off`) and `partnerStatus` (`buzz.ts:458`, a room that doesn't: one line each, no `off`). `phoneStatus`
  (`:393-396`) picks one by `room.cards`.
- **The stage's badge** is AudienceView's own markup (`src/play/AudienceView.svelte:1131-1150`, from `ptSides`,
  `:270`), not `partsLine`; `partsLine` is used only for the phones' big line (`buzz.ts:501`, `:574`, `:607`).
- **Repair of a game in progress** is `repairPartnerState` (`session.ts:3375`; `rivals` at `:3400`) and the score
  log's loop (`session.ts:2680-2690`, where `steal` and `stake` are checked).
- **The checklist's partner note** is `validate.ts:565-567` ("Partner clues: without phone buzzers you copy the cards
  to the players yourself", `byHand: 'partner'`). The "Deduct on wrong" note of the partner-clues spec §5.6 was never
  built.
- **Differs from the report: `partSides` is not changed.** The cards go by it (`defaultRecipients`, `partner.ts:743`),
  so a race keeps it and gets helpers of its own (3.3).
- **Differs from the report: the steal must be armed by a key change.** The clue-opening effect returns early while
  its key is the same (`if (key === buzzClue && app.live.buzz) return;`). On a buzz clue `buzzing` is already true when
  ✘ Missed opens a steal, so the key has to change with it (3.7).
- **Differs from the report: Undo of a judged buzz clue.** When the clue is judged the buzzers go idle and
  `session.remote.buzz` is deleted, so who had guessed wrong must be worked out from the session when they come back
  (3.7), not kept only in `buzzSteps`. And `buzzSteps` can't put back who was answering then: `buzzFollow` runs in the
  Undo, while the key is still the idle one, and the clue-opening effect's fresh start runs after it and overwrites it.
- **Differs from the report: 0 on a partner clue keeps the passes.** `stealArm` is `buzzArm`, which keeps `passAt`;
  only `buzzReset` starts a new round of passes. 0 on a clue that buzzes needs its own reset (3.7, `buzzResetOut`).
- **Differs from the report: a team's own describer shares the guessers' seat.** Teams, the picker's own team (one
  member describes to the rest, `describer(s)`): the room locks out by seat, so the describer's phone could buzz for
  the team. Such a play is host-marked (3.7).

### 3.2 The settings, in short

Five new optional fields on a partner clue, and `rivals` allowed with one more Who plays:

| Setting (the editor's words) | Field | Left out means |
|---|---|---|
| Who describes: **nobody: a race** | `race?: true` | someone describes, as ever |
| ☐ **The guessers buzz in on their phones** | `buzz?: true` | nobody buzzes: the host marks it, as ever |
| **A wrong guess costs** [ ]% | `wrong?: number` (0 to 1000) | what a miss costs that guesser (their "If it's missed" share) |
| ☐ **The guessers lose together** | `together?: true` | a wrong guess costs only whoever guessed |
| When a side gets it: **only whoever answered scores** | `answererOnly?: true` | each in full, or split (`sideScore`, as ever) |
| The partners: **each for themselves** (with "partners the wheel picks") | `rivals: true` with `sides: 'pick'` | one side |

The owner's three games, as settings:

| Game | Who plays | Who describes | Others | Buzzers |
|---|---|---|---|---|
| (a) the one against a team, a race | the picker against everyone else (or partners the wheel picks, or two teams) | nobody: a race | one side (When a side gets it: each / split / only whoever answered) | everyone buzzes (always, in a race) |
| (b) the one describes, the rest race | the picker against everyone else | the picker | each for themselves | ☑ The guessers buzz in |
| (b) the one describes to a selection | partners the wheel picks, how many: N (the host changes it by chip) | the picker | each for themselves | ☑ The guessers buzz in |
| (c) a team describes, the one guesses | everyone else, or partners the wheel picks, or two teams | the partner | one side (or each for themselves: whoever's clue got it) | ☑ or ☐ The guesser buzzes in |

A "host-made selection" is what the host does at PARTNER UP!: with the picker against everyone, a chip press leaves a
player out (`sideOut`); with partners the wheel picks, a chip press puts a player on or takes them off (§25.3). Both
work with each for themselves.

### 3.3 Model

**`PartnerRules`** (`src/lib/model.ts:502`), after `rivals`:

```ts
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
```

`rivals`' comment changes to "'everyone' or 'pick' only".

**`PartnerState`** (`model.ts:1411`), after `rivals`: `buzz?: true` and `race?: true`, "this play's copy", as `rivals`
is. `wrong`, `together` and `answererOnly` are read from the clue's rules when it's judged, as `sideScore` is today
(`partnerShares` reads `rules.sideScore`), so an edit while playing ("with my edits") takes at the next judgment.

**`ScoreEvent`** (`model.ts:1181`), after `steal`:

```ts
  /**
   * The guessers lose together: this player's share of another guesser's wrong guess on the partner clue with this id.
   * It has no `clueId`: it is no verdict on this player (as a 🏅 rank's points aren't), so their chip, their phone and
   * ✔ Got it / ✘ Missed still treat them as not judged.
   */
  together?: Id;
```

Nothing else is saved. Who can buzz is worked out from the session each time (3.7).

**Helpers** (`src/lib/partner.ts`, beside `rivalsOn`, `:437`):

```ts
/** The others each for themselves: the picker against everyone, or against the partners picked. */
export const rivalsOn = (s) => (s.sides === 'everyone' || s.sides === 'pick') && !!s.rivals;
/** A race: nobody describes, both sides guess. */
export const raceOn = (s: Pick<PartnerState, 'sides' | 'race'>): boolean => sidesOn(s) && !!s.race;
/** The guessers answer one at a time, each their own guess: the clue buzzes, or is a race. */
export const guessOn = (s: Pick<PartnerState, 'sides' | 'race' | 'buzz'>): boolean => !!s.buzz || raceOn(s);
/** Everyone who may guess now: a race, both sides (the picker's first); else the guessers (partSides). Solo: the picker. */
export function guessersNow(s: Parts & Pick<PartnerState, 'race'>): Id[];
/** The guessers a wrong guess by `id` costs when they lose together: a race, the others on `id`'s side; else every other guesser. */
export function guessMates(s: Parts & Pick<PartnerState, 'race'>, id: Id): Id[];
/** What a wrong guess costs `id` on a tile worth `value`, in whole points, 0 or more. */
export function wrongCost(value: number, rules: PartnerRules, s: Parts & Pick<PartnerState, 'race'>, id: Id): number;
```

- `wrongCost`: with `rules.wrong` set, `wholePoints((value * rules.wrong) / 100) || 0`, and ☑ The partner never loses
  points does **not** hold it at 0 (the host typed it for this). Left out: `Math.max(0, -x)` where `x` is what
  `partnerShares(value, rules, s, false)` gives `id` (so the tick, Solo and a race's `missed.guesser` are all followed).
- `startPartner` (`partner.ts:411-417`): inside `if (rules.sides && rules.sides !== 'one')`, copy `rivals` when
  `rules.sides === 'everyone' || rules.sides === 'pick'`, and `race` when `rules.race`; then, outside it,
  `if (rules.buzz || s.race) s.buzz = true`. A race always buzzes. A race drops `rivals` (`if (s.race) delete s.rivals`).
- `partSides` is unchanged. In a race the clue's `giver` is always `'partner'` (the editor sets it, 3.4), so "the
  describer's" cards go to the other side and "the guesser's" to the picker's side; 3.4 gives them their names.
- `setPartnerGame`'s `kept` list (`partner.ts:150`) gains `'buzz', 'race', 'wrong', 'together', 'answererOnly'`, so
  choosing another Game keeps them. With `was.race` the points are kept too (`got`, `missed`, `points`), and `giver`
  stays `'partner'`.

**Repair** (`migrateGame`, `model.ts:3215-3224`):

- `buzz`, `race`, `together`, `answererOnly`: anything but `true` is dropped.
- `wrong`: a finite number is rounded and kept to 0–`MAX_SHARE`; anything else is dropped.
- `rivals` is kept when `p.sides` is `'everyone'` or `'pick'`; dropped otherwise, and dropped with `race`.
- `race` is dropped without sides (`p.sides` left out).
- `typeGuess` is left as it is. While the clue buzzes or races it is ignored (3.8): the guess is said out loud.
- `together`, `wrong` and `answererOnly` without `buzz` or `race` are kept and do nothing.

In the game in progress (`repairPartnerState`, `session.ts:3400`, where `rivals` is dropped unless `sides` is
`'everyone'`): the same rule for `rivals` (`'everyone'` or `'pick'`, and dropped with `race`); `buzz` and `race`
anything but `true` dropped; `race` dropped without sides. In the score log's loop (`session.ts:2680`, beside `steal`):
a `together` that isn't a non-empty string is dropped (the event stays, as a plain score change).

**Older apps.** An older app keeps the keys it doesn't know and plays the clue host-marked: a buzz clue as today's
partner clue; a race as the same sides with the other side describing and the picker's side guessing, on the race's Custom
points (the picker's side "guesses" for 100%, the other side gets 0), the nearest it has. It drops `rivals` with partners picked when it repairs the game (they play as one
side), and saving from it loses that one key. A save made mid-clue with `together` events and opened in an older app
shows them as plain score changes with no clue: the totals are right.

### 3.4 In the editor (`src/editor/PartnerSettings.svelte`)

All of it is in the clue's one 🤝 box. The top line (`.line.top`, `:219-294`) changes in two places, and ▸ More rules
gets one new line.

**Top line.**

```
🤝 Game [🗣 Describe it ▾]  Who describes: (•) the partner ( ) the picker ( ) nobody: a race
   Who plays [The picker against everyone else ▾]   Everyone else [each for themselves ▾]
   got → … · missed → … · wrong guess → −$200        ▸ More rules · the guessers buzz in, …
```

- **Who describes** gets a third choice, **nobody: a race**, shown only with sides (Who plays is not "The picker and
  one partner"). `GIVERS` stays as it is; the third radio is its own, checked when `rules.race`, and the two `GIVERS`
  radios (`:233-235`) become `checked={!rules.race && rules.giver === g}` (a race keeps `giver: 'partner'`, which would
  otherwise show "the partner" ticked too). Its tooltip: "A race:
  nobody describes. Both sides try to answer and everyone may buzz; the side of whoever gets it wins."
  - Choosing it (`setRace(true)`, one history step, "Movies $400: a race, nobody describes"): `own().race = true`,
    `own().giver = 'partner'`, `delete own().rivals`, `delete own().typeGuess`, and the race's points: `got = { giver: 0,
    guesser: 100 }`, `missed = { giver: 0, guesser: 0 }`, `points = 'custom'`, and `wrong = 50` when `wrong` is left
    out. The game and its cards stay.
  - Choosing the partner or the picker while it's a race (`setGiver`): `delete own().race` first. The points stay as
    they are (now Custom); the host picks a Points choice to get a game's back.
  - `setSides('one')` deletes `race` too (a race needs sides), with `rivals`.
- **Everyone else / The partners.** The select at `:271-283` (`data-partner-rivals`) shows for `sides === 'everyone'`
  **and** `sides === 'pick'`, hidden in a race. For `'pick'` its label is **The partners** and its tooltip ends "…the
  wheel picks who races". `setSides` (`:124-140`) keeps `rivals` for `'everyone'` and `'pick'`
  (`if (to !== 'everyone' && to !== 'pick') delete own().rivals`). `whoPlays` (`:155-156`) reads "each of the others"
  for both (`(rules.sides === 'everyone' || rules.sides === 'pick') && rules.rivals`). ☐ A side of several splits its
  points (`:294`, `{:else if !(sides === 'everyone' && rules.rivals)}`) becomes `{:else if !rules.rivals && !rules.buzz
  && !rules.race}`: hidden for each for themselves with partners picked too, and for a clue that buzzes or races, where
  "When a side gets it" (below) takes its place. `moreSet`'s "a side splits its points" (`:92`) already reads
  `!rules.rivals` and stays.
- **The money line** (`summary`, `:206`) gains, while the clue buzzes or races, ` · wrong guess → −$200` (from
  `wrongCost`'s share of this tile; "wrong guess → no points" at 0), and with ☑ The guessers lose together,
  ` · wrong guess → −$200 each`. In a race it reads `got → the side that gets it +$400 · nobody → no points · wrong
  guess → −$200` (with "only whoever answered": "got → whoever answers +$400").

**▸ More rules: a new first line, "Buzzers".**

```
🔔 ☑ The guessers buzz in on their phones    A wrong guess costs [ 50 ]%    ☐ The guessers lose together
   When a side gets it [each of them scores in full ▾]
```

- **☐ The guessers buzz in on their phones** (`setBuzz`, "Movies $400: the guessers buzz in" / "…: nobody buzzes, you
  mark who got it"). The word follows the part word and the count: "The guesser buzzes in on their phone" when one
  guesses (Who plays "one partner"; or sides with the picker guessing, not each for themselves). In a race it is
  ticked and disabled, "Everyone buzzes in (a race)". Tooltip: "Once the countdown starts, the buzzers open for the
  {guessers} only, as ⚖ Buzzers open says. Whoever buzzes answers: Enter if they're right, Shift+Enter if they're
  wrong. Without phone buzzers you pick who answers by their number." Ticking it deletes `typeGuess`.
- **☐ The {guesser} types their guess on their phone** (`:308-318`) is disabled while the clue buzzes or races, with
  the tooltip "They buzz in and say it out loud". Ticking it (when enabled) deletes `buzz`.
- **A wrong guess costs [ ]%** (shown while the clue buzzes or races): a number box, 0 to 1000, step 5. It shows
  `rules.wrong` when set; left out, it shows what a miss costs the guesser as a placeholder in muted text, and typing
  sets `wrong` (`setWrong`, "Movies $400: a wrong guess costs 50%"). Emptied, it is left out again. Tooltip: "What one
  wrong guess costs whoever guessed, in % of the tile's value. Only they lose it, and they can't guess again. Left
  empty: what a miss costs them. A share typed here is taken even with ☑ The partner never loses points."
- **☐ The guessers lose together** (shown while the clue buzzes or races and more than one can guess:
  `sides !== 'one' && (rules.race || rules.giver === 'picker' || sides === 'teams')`; hidden for the picker guessing
  alone, which is sides with the partner describing but for two teams, whose picker's side can have several). `setTogether`, "Movies $400: the guessers lose together" / "…: a wrong guess costs only
  whoever guessed". Tooltip: "Every wrong guess costs each of the guessers what it costs the one who guessed (a race:
  everyone on their side). The clue goes on until each of them has guessed or passed; then you show the answer."
- **When a side gets it** (a select, shown with sides, not each for themselves, while the clue buzzes or races; it
  takes the place of ☐ A side of several splits its points at `:298-306`, which stays for every other clue):
  - **each of them scores in full** (`delete sideScore`, `delete answererOnly`);
  - **they split it** (`sideScore = 'split'`, `delete answererOnly`);
  - **only whoever answered scores** (`answererOnly = true`, `delete sideScore`).

  One history step each: "Movies $400: only whoever answered scores". Tooltip: "A side of several that gets it: each of
  them gets its share, or they split it, or only the one who answered gets it (the rest of the side get 0)."

**The points table in a race** (`:336-372`). The same four boxes, with a race's words:

| | first column (`giver`) | second column (`guesser`) |
|---|---|---|
| headings | **The other side** | **The side that gets it** |
| **If it's got:** | `got.giver` | `got.guesser` |
| **If nobody gets it:** | disabled, shows 0, tooltip "A race has no describer" | `missed.guesser`, heading note "(everyone who never guessed)" |

The Points select, ☑ The partner never loses points and the Part words are hidden in a race (its points are Custom, the
tick isn't followed, and there are no parts). With each for themselves and the clue buzzing, the "If it's missed"
row's label for the others' column gains "(who never guessed)".

**Folded, ▸ More rules lists** (`moreSet`, `:88-104`), in this order after "the others each for themselves": "a race",
"the guessers buzz in" (not in a race), "a wrong guess −50%" (only when `wrong` is set), "they lose together", "only
whoever answered scores".

**The hint paragraph** (`:392-398`) gets, before the others:

- a race: "When it's picked, the picker races everyone else to answer: nobody describes, everyone buzzes, and the side
  of whoever gets it wins."
- buzzing, each for themselves: "When it's picked, the picker {describes} and the others race to buzz in and guess.
  Only whoever gets it scores."
- buzzing, otherwise: "When it's picked, you send the 🤫 cards after the question shows; then the buzzers open for the
  {guessers}, and whoever buzzes answers."

**🤫 cards' Goes to in a race** (`goesToLabel`, `partner.ts:274`): `giver` reads "the other side", `guesser` "the
picker's side", `both` "both sides". Nothing else about cards changes.

**Checks** (`validate.ts:565-567`, right after "Partner clues: without phone buzzers you copy the cards…"): one new
note, `level: 'info'`, `tab: 'play'`, no `byHand`, once per game, when phone buzzers are off (`!game.settings.buzzer`)
and any playable partner clue (the `partners` list at `:565`) has `buzz` or `race`: "Partner clues: 2 of them buzz
in, but phone buzzers are off: you'll pick who answers by their number" (one: "Partner clues: 1 of them buzzes in,
but…"). `validate.test.ts` gets both forms; its two existing
lists (`:702`, `:1757`) have no such clue and are unchanged.

**Playing with my edits.** The settings box is the same component in play (`app.screen === 'play'`): a change to
`wrong`, `together`, `answererOnly` or `sideScore` takes at the next judgment. A change to `buzz`, `race` or `rivals`
takes the next time the tile opens (the play's copy), as `rivals` does today.

### 3.5 Scoring

`v` is the tile's value (or the Amount box). Shares are whole points (`wholePoints`). ⚖ Negative scores and Misses
cost nothing apply to every loss here as they do to ✘ Missed (`noLoss`, `stake`); ⚖ Deduct on wrong doesn't change a
partner clue (§9.1).

**The rules.**

1. **A wrong guess** (one guesser, answering, marked wrong): they get ✘ with `−wrongCost`. They can't guess again
   (locked out until ↺ Reset). Nobody else is marked.
2. **The guessers lose together** (`together`): in the same step, each of `guessMates` (every other guesser; a race:
   the others on their side) loses the same `wrongCost` as the one who guessed, as a `together` event: points, no mark.
   It costs them whatever they did before: guessed wrong already, passed, or neither.
3. **A right guess** by `winner`:
   - each for themselves: as §25.8. `winner` gets the others' share in full, the picker their part's share, the rest of
     the others ✘ 0. Anyone already marked (a wrong guess) keeps their mark and gets nothing more.
   - one guessing side: ✔ Got it for everyone not marked yet, by `sideScore` (each, or split by how many are on the
     side, whoever is marked), or with `answererOnly` the winner alone gets the side's share and the rest of the side
     ✔ 0. The describers get their part's share, as ever.
   - a race: the winner's side gets `got.guesser` (each, split, or the winner alone: the rest of it ✔ 0); everyone on
     the other side not marked yet gets `got.giver` in full, marked ✘ (they lost the race). ☑ The partner never loses
     points is not followed in a race.
4. **Nobody gets it** (✘ Missed, or the last guesser guessing wrong): everyone with no mark yet gets their "missed"
   share, as today: the describers `missed.giver` ("loses only if nobody gets it"), a guesser who never guessed
   `missed.guesser` (a race: `missed.guesser` for everyone left). Each for themselves, each their missed share in full.
5. **Who picks next:** whoever got it (the winner), when they guess (§9.2). 🎁 The clue's reward goes to whoever scored
   as a guesser: with `answererOnly`, the winner alone (the rest of the side are stamped `noReward`).

**In the code.**

- `partnerShares` (`partner.ts:972`) gets `s` typed with `race`, and two branches before "A side of several splits":
  - a race (`raceOn(s)`): on ✔ it needs `winners` (none: `[]`, as each for themselves does through `judgePartner`).
    `W` is the side (`sideIds(s)`) the first winner is on. For a player on `W`: `answererOnly` → the winner
    `pts(got.guesser)`, the rest 0; `sideScore === 'split'` and more than one on `W` →
    `wholePoints(pts(got.guesser) / W.length) || 0`; else `pts(got.guesser)`. For a player not on `W`:
    `pts(got.giver)`. On ✘: `pts(missed.guesser)` for everyone. `pts(x)` is `wholePoints((value * x) / 100) || 0`,
    with no `partnerSafe`. `marked` players are left out, as ever.
  - `answererOnly` outside a race, with a winner on the guessing side: the guessers other than the winner get 0.
- `partnerVerdict` (`:999`): in a race, `got` is any player marked right (both sides guess).
- `judgePartner` (`session.ts:1128`): `winner` is taken for a race and for a guessing side too (today only for
  `rivals`): `winner` when it is one of `guessersNow(s)`, else the guessers already marked right on it, as `rivals`
  does today. A race's ✔ without a winner returns `[]`, and so does `answererOnly`'s. `right` for an event: in a race,
  `got` and on the winner's side; with `answererOnly`, the side-mates are right (their side got it). `stampNoReward`
  also stamps a race's losing side and `answererOnly`'s side-mates. The picker moves to `winners[0]` in a race and
  whenever a winner on a guessing side was given. A race's reason is its own (no parts): "Movies $400 (partner clue: a
  race, Cat got it first)", and on ✘ "Movies $400 (partner clue: a race, nobody got it)"; the existing `race` local
  (each for themselves' part) is renamed `firstPart` so the two can't be confused.
- `resultLine` (`partner.ts:1047`): its `won` is `rivalWinners(s, marks)` for each for themselves, as today, and
  nothing else, so a race reads as any clue: "✔ Got it! Bob +$400 · Cat +$400 · Dan +$400" (the right-marked first,
  as today's order goes by `partnerPlayers`), "✘ Missed: Ann −$200 · Bob −$200 · …". It needs no change of its own: in
  a race `got` comes from `partnerVerdict`, changed above.
- **New, `session.ts`, after `judgePartner`:**

  ```ts
  /**
   * A wrong guess on the open partner clue that buzzes or races: `id` (a guesser with no mark on it yet) is marked ✘
   * and loses wrongCost; with "the guessers lose together", so does each of guessMates, as `together` events (no
   * clueId: no mark). When no guesser is left who could still guess (each has a mark), everyone else gets ✘ Missed in
   * the same step (judgePartner). One undo step (`batchId`). Returns the events; none when it doesn't apply.
   */
  export function wrongGuess(session: Session, game: Game, id: Id, value: number, batchId = newId()): ScoreEvent[];
  ```

  - It returns `[]` unless: `phase === 'clue'`, the partner state is this clue's, `stage !== 'pick'`, `guessOn(s)`,
    `id` is in `guessersNow(s)`, and `clueMarks(session, s.clue, s.at ?? 0)[id]` is undefined.
  - `id`'s event: `applyScore(session, game, [id], -cost, reason, s.clue, false, batchId)`, or
    `logZero(session, [id], reason, s.clue, false, batchId, stake)` when the cost is 0, the deduction was skipped, or
    misses cost nothing (`missesFreeNow`: `stake` is the cost), exactly as `judgePartner` does for a miss.
  - Each mate's event: `applyScore(session, game, [mate], -cost, reason2, undefined, false, batchId)`, then on each
    event returned `e.together = s.clue` (and no `clueId`). No event when nothing was taken (a 0 cost, a skipped
    deduction, misses cost nothing): a mate needs no mark.
  - Reasons: `"Movies $400 (partner clue: Cat guessed wrong)"`, and for the mates `"Movies $400 (partner clue: Cat
    guessed wrong, the guessers lose together)"`.
  - Then, if every one of `guessersNow(s)` has a mark: `events.push(...judgePartner(session, game, false, value,
    batchId))`. That gives the describers their missed share and marks its events `steal` when a steal is on (§8.3).
    When it returns none (everyone on the clue already has a mark: always in a race, or the describers were judged by
    hand), the steal goes by the last guess: when `stealOn(rules, game.settings)` holds and someone in the game is in
    no part (`partnerPlayers`), `wrongGuess` marks the guesser's own event `steal` (it has the `clueId` that
    `partnerSteal` reads; the mates' events never are). Either way one event of the batch says `steal`, so an Undo of it
    closes the steal.
- `clueScored` (`session.ts:931`) and `tilePoints` (`session.ts:1615`, its `Pick<ScoreEvent, …>` gains
  `'together'`) also count `e.together === clueId`, so ↩ Put back waits for an Undo of them and the 📜 Log groups them
  with their tile.
- The 📜 Log shows a `together` row as any score change, with its reason; it offers no "Change to ✔" (it has no
  verdict: the same rule as a row with no `clueId`).

**Worked, on a $400 tile.** Ann picked it; Bob, Cat and Dan are the others. Describe it's points (describer 100% /
guesser 50% if got; guesser −50% if missed; ☑ The partner never loses points), unless the row says otherwise.

(b) Ann describes, the others each for themselves, ☑ The guessers buzz in:

| What happens | Ann (describes) | Bob | Cat | Dan |
|---|---|---|---|---|
| Cat buzzes, right | +$400 | ✘ 0 | ✔ +$200, picks next | ✘ 0 |
| Bob buzzes, wrong (wrong left empty: the tick keeps it at 0) | | ✘ 0, out | still in | still in |
| Bob wrong, wrong = 50% | | ✘ −$200, out | still in | still in |
| …then Cat right | +$400 | keeps ✘ −$200 | ✔ +$200 | ✘ 0 |
| All three wrong, wrong = 50% | ✘ 0 (her missed share) | ✘ −$200 | ✘ −$200 | ✘ −$200 |
| All three wrong, describer's missed share −25% | ✘ −$100 (Ann is the picker: the tick doesn't cover her) | ✘ −$200 | ✘ −$200 | ✘ −$200 |
| Nobody buzzes; ✘ Missed | ✘ 0 | ✘ 0 | ✘ 0 | ✘ 0 |
| Lose together, wrong = 50%: Bob wrong | | ✘ −$200, out | −$200, still in | −$200, still in |
| …then Dan right | +$400 | ✘ (−$200 in all) | ✘ 0 (−$200 in all) | ✔ +$200 (0 in all) |
| …or then Cat wrong, Dan passes, ✘ Missed | ✘ 0 | ✘, −$400 in all | ✘, −$400 in all | ✘ 0, −$400 in all |

(c) Bob, Cat and Dan describe as one side, Ann guesses alone, ☑ The guesser buzzes in:

| What happens | Ann (guesses) | Bob, Cat, Dan (describe) |
|---|---|---|
| Ann buzzes, right (each in full) | ✔ +$200 | +$400 each |
| Ann right, "they split it" | ✔ +$200 | +$133 each (a third, in whole points) |
| Ann wrong (wrong left empty: her missed share) | ✘ −$200 | ✘ 0 each (nobody got it) |
| Ann wrong, wrong = 100% | ✘ −$400 | ✘ 0 each |
| Ann wrong, describers' missed share −25%, the tick off | ✘ −$200 | ✘ −$100 each |
| Ann passes (or time runs out); ✘ Missed | ✘ −$200 | ✘ 0 each |
| The same clue, ☐ buzzer not live | as today: ✔ Got it / ✘ Missed by the host | |
| The describers each for themselves, Ann right on Cat's clue | ✔ +$200 | Cat +$400, Bob and Dan ✘ 0 |

(a) A race, Ann against Bob, Cat and Dan (the side that gets it 100%, the other side 0%, nobody 0%, wrong = 50%):

| What happens | Ann | Bob | Cat | Dan |
|---|---|---|---|---|
| Cat right, each in full | ✘ 0 | ✔ +$400 | ✔ +$400, picks next | ✔ +$400 |
| Cat right, they split it | ✘ 0 | ✔ +$133 | ✔ +$133 | ✔ +$133 |
| Cat right, only whoever answered | ✘ 0 | ✔ 0 | ✔ +$400 | ✔ 0 |
| Ann right | ✔ +$400, keeps the board | ✘ 0 | ✘ 0 | ✘ 0 |
| Ann right, the other side −25% | ✔ +$400 | ✘ −$100 | ✘ −$100 | ✘ −$100 |
| Bob wrong | still in | ✘ −$200, out | still in | still in |
| …then Cat right, each in full | ✘ 0 | keeps ✘ −$200 | ✔ +$400 | ✔ +$400 |
| …then Cat right, they split it | ✘ 0 | keeps ✘ −$200 | ✔ +$133 | ✔ +$133 (Bob's third goes to nobody) |
| Lose together: Bob wrong | untouched | ✘ −$200, out | −$200, still in | −$200, still in |
| Lose together: Ann wrong | ✘ −$200, out (her side is her) | still in | still in | still in |
| All four wrong | ✘ −$200 | ✘ −$200 | ✘ −$200 | ✘ −$200 |
| Nobody buzzes; ✘ Missed | ✘ 0 | ✘ 0 | ✘ 0 | ✘ 0 |

With Misses cost nothing on tonight, every "−" above is a 0 that keeps what it would have taken (`stake`), `together`
losses are not taken at all, and the marks are the same.

### 3.6 Play: the host panel and the keys

Everything up to the question is as today, with these words:

- **PARTNER UP!, each for themselves with partners picked** (`sides: 'pick'`, `rivals`): the chips row reads
  "Racers (1 of 3), or choose:" (the others guess) or "Each for themselves (1 of 3), or choose:" (the others describe)
  (`PartnerControls.svelte:1072-1078`, its `'pick'` branch gains `s.rivals`), and the line under it "Ann vs each of
  Bob, Cat" (`sidesText`, `partner.ts:535`: with `rivalsOn(s)` and not `everyoneElse`, `` `${picker} vs each of
  ${partner.join(', ')}` ``, the same ", " as its other lists). The wheel picks until there are as many as wanted, as
  for partners (§25.3). The sites that assume each for themselves means `'everyone'`, besides `rivalsOn` itself: `startPartner`
  (`partner.ts:415`), `sidesText` (`:537`), the editor's `whoPlays` (`:156`), its select (`:265`), its split tick
  (`:294`) and its hint (`:392`), the two repairs (`model.ts:3224`, `session.ts:3400`), and the chips row's words
  above; all are changed in this section. The wheel's refusal (`partner.svelte.ts:182`, "No wheel with everyone
  against the picker…") goes by `s.sides === 'everyone'` alone and stays. The 31 calls of `rivalsOn(` outside tests
  need no change: they read the helper.
- **PARTNER UP!, a race:** the chips row is the Who plays' own ("Against everyone (press to leave one out):", "Partners
  (1 of 2), or choose:", "Make the teams…"), and the line under it ends " · a race: nobody describes" ("Ann vs everyone
  else · a race: nobody describes"). The next step reads "Ready: Show question ▶". ⇄ Swap is hidden in a race (no parts
  to swap), and its key says "A race has no parts to swap".

**Handing out the cards** (`'distribute'`) is as today. On a clue that buzzes, the box's line for the next step (the
`handout` item's `after` and `aria` in `goon.ts:1500-1544`, and the 📤 step's tooltip in the box) adds when the
buzzers open: "📤 Send and start: the countdown starts and the buzzers open for Bob, Cat & Dan" (⚖ Buzzers
open on the host's key: "…the countdown starts; U opens the buzzers").

**Once the countdown runs** (`'live'`), on a clue that buzzes or races (`guessOn(s)`):

- **Who answers.** A guesser's phone buzz (`buzzPlayer`), or the host picks a guesser: their number (1–9), their chip
  in the box's foot, or their score chip. They are selected and answering, as on any clue (the stage's answering plate,
  the panel's buzz row). Picking by hand works with phone buzzers off, on any app.
- **Enter** with one guesser picked who has no mark: ✔, they got it: `partnerJudge(true, id)`.
  - Each for themselves, the others describing (the picker guesses and buzzes): the picker's Enter can't say whose
    clue it was. It asks: "Whose clue got it? Press their number (2–4) and Enter, or click their name · Shift+Enter:
    Ann guessed wrong". The describer's number then Enter is `partnerJudge(true, describer)`, as today.
- **Shift+Enter** with one guesser picked who has no mark: ✘, a wrong guess: `partnerWrong(id)` (below).
- **Enter with nobody picked:** each for themselves, a race, or `answererOnly`: it only asks (`whoGotIt()`, whose words
  end "· Shift+Enter: ✘ Missed (nobody got it)"). Otherwise ✔ Got it for everyone, as today (the host-marked way).
  For this, `rivalsOpen()` (`:626`) becomes "who can still get it": `rivalIds(s)` unmarked for each for themselves, as
  today; in a race or with the clue's `answererOnly` (and `guessOn`), `guessersNow(s)` unmarked, the picker included in
  a race (`whoGotIt`'s "never the picker's" note then reads "the picker's too, in a race"). The Enter-alone branch
  (`:700`, `rivalsOn(s) && !e.shiftKey && !rivalIds(s).some(…right)`) and `partnerJudge`'s
  `!events.length && got && rivalsOn(s)` hint (`:574`) take the same three cases (`whoCanGet(s)`: `rivalsOn(s) ||
  raceOn(s) || (guessOn(s) && !!partnerRules(info.clue).answererOnly)`).
- **Shift+Enter with nobody picked:** ✘ Missed for everyone with no mark, as today.
- **A guesser picked who already has a mark** (after ↺ Reset let them buzz again): Enter is `partnerQuick(id, true)`,
  Shift+Enter `partnerQuick(id, false)`: today's chip rule (a ✔ switches their ✘ to their share).
- **Anyone else picked, or several:** the award row at the Amount, as today (`partnerEnter` returns false).
- **The guards stay:** never on a key repeat, never within `KEY_GUARD_MS` of the countdown starting, and T's first
  Enter only says the clock is running (`partnerLiveByT`, checked in the new branch too, below). `partnerTooSoon`'s
  words with one guesser picked on a clue that buzzes or races: "press Enter again for ✔ they got it" / "press
  Shift+Enter again for ✘ wrong guess" (in place of "press Enter again to give the points").
- **U** opens the buzzers when they open on the host's key, and resets them as `0` does while someone answers or once
  every guesser has missed. While the cards are being handed out it says "Start the countdown first (Enter): the
  buzzers open with it". **0** (↺ Reset buzzers) lets every guesser buzz again, those who guessed wrong too (their ✘
  stays until judged again); the players who aren't guessing stay out. Both are today's steps and Undo as today.
- **N, R, Esc** as today. `docs/keyboard-shortcuts.md`'s `U` row loses "nor on a partner clue but for its steal" for
  "on a partner clue only when its guessers buzz in, and for its steal".

`partnerEnter` (`partner.svelte.ts:651`): the new branches go where the `rivalsOn(s) && !e.shiftKey &&
selected.length === 1 …` branch is, before `if (selected.length) return partnerTooSoon(e);`:

```ts
const one = selected.length === 1 ? selected[0] : null;
if (guessOn(s) && s.stage === 'live' && one && guessersNow(s).includes(one) && !partnerJudged) {
  if (partnerTooSoon(e)) return true;
  // (T made it live: its first Enter says so and judges nothing, as below.)
  if (partnerLiveByT && !e.shiftKey) {
    partnerLiveByT = false;
    hint('Countdown running: Enter again for ✔ they got it');
    return true;
  }
  if (partnerMarks[one]) partnerQuick(one, !e.shiftKey);
  else if (e.shiftKey) partnerWrong(one);
  else if (rivalsOn(s) && rivalPart(s) === 'giver') hint(whoseClue(one));
  else partnerJudge(true, one);
  return true;
}
```

(The existing each-for-themselves branch stays for clues that don't buzz, and for a describer picked.) `whoseClue(id)`
is new beside `whoGotIt`, with the same numbers (from `rivalsOpen()`, the describers): `` `Whose clue got it? Press
their number${which} and Enter, or click their name · Shift+Enter: ${name(id)} guessed wrong` ``.

**`partnerWrong(id)`** (new, in `partner.svelte.ts` after `partnerJudge`), as `award` does a wrong answer:

1. `const batch = newId(); const events = wrongGuess(session, game, id, partnerValue(), batch);` None: `hint`
   (`judgedText()`), return.
2. The buzzers, when `host.buzzing` (read after `wrongGuess`: once it ended the clue it is false, and the buzzers go
   idle by themselves) and `b = app.live.buzz`: `before` is a snapshot of `b`; then, when `b.answering === id`,
   `passOn(b, id)` (what `award` calls, `Play.svelte:1806`: `buzzMissed` with the room's queue), so the next in the
   buzz order answers or the buzzers open for the guessers left; when someone else is answering (the host picked `id`
   by hand over a buzz), `setBuzz({ ...b, lockedOut: [...new Set([...b.lockedOut, id])] })` and whoever was answering
   stays. `buzzSteps.set(batch, { clue: buzzWhat, before, after })`.
   `PartnerHost` (`partner.svelte.ts:82`) gains, as Play passes `award` today: `readonly buzzing: boolean`,
   `readonly buzzWhat: string | undefined`, `readonly buzzSteps: Map<string, { clue: string | undefined; before:
   BuzzState; after: BuzzState }>`, `setBuzz(b: BuzzState): void`, `passOn(b: BuzzState, id: string): string | null`.
3. `playCue(app.live, game, 'wrong')`. The countdown is not stopped (a miss doesn't stop it today).
4. Pops, in two calls of `groupPops` (one call would put the guesser and the mates, all −$200, in one pop):
   `groupPops(partnerPops(own, …, false), …, 'wrong', …)` for the events with a `clueId` (the guesser's, and the
   ✘ Missed it caused), then `groupPops(mates, …, undefined, …)` for the `together` events, with no verdict (they
   weren't judged): "Bob ✘ −$200", then "Cat & Dan −$200".
5. `announce`: "Bob guessed wrong: Bob −$200, now $600; Cat −$200, now $1,000; Dan −$200, now $400. Buzzers open for
   Cat and Dan" (or "Nobody is left to guess: Ann ✘ 0" when it ended the clue, with ". A steal: …" as `partnerJudge`
   says it).
6. `host.selected = []` unless the next in the buzz order is answering now (then `[next]`, as `award` leaves it).

**`partnerJudge(true, winner)`** is unchanged. Once it's judged the buzzers go idle by themselves (3.7); an Undo of it
reopens the clue and the buzzers start afresh (nobody answering), so there is nothing to keep in `buzzSteps`.

**`partnerQuick(id, got)`** (`:613`): on a clue that buzzes or races, for a guesser with no mark, `got === false` is
`partnerWrong(id)`; in a race `got === true` is `partnerJudge(true, id)`. Each for themselves keeps its tie rule
(§25.8: a ✔ on a chip gives that one alone the share, the rest still open).

**The 🤝 box's foot** (`PartnerControls.svelte:1447`, `data-partner-judge`), on a clue that buzzes or races, not
judged:

- **Someone is answering** (one guesser picked, no mark): the row reads

  `Cat is answering:` **✔ Cat got it ⏎** `Cat +$200 · Ann +$400` **✘ Wrong guess ⇧⏎** `Cat −$200` **✘ Missed**

  - ✔'s shares are `sharesText(partnerShares(…, true, marks, [id]))`; ✘ Wrong guess's are "Cat −$200", with
    `together` "Cat, Bob & Dan −$200 each", at 0 "no points". Hidden values read "+?" / "−?" (`worthHidden`), as today.
  - ✘ Missed stays at the right end, ghost, with the tooltip "Nobody got it: everyone not judged yet gets their missed
    share (pick nobody, then Shift+Enter)".
  - `data-partner-answering`, `data-judge-right`, `data-judge-wrong` on the three for the tests.
  - ✘ Wrong guess calls a new prop, `onwrong: (id: Id) => void`, beside `onjudge` (`PartnerControls.svelte:154`);
    HostPanel passes it on as `onpartnerwrong` (beside `onpartnerjudge`, `:398`, default `() => {}`), and Play gives it
    `partners.partnerWrong`. The box's stage menu (`:896-951`) gains "✘ Cat guessed wrong" beside "✔ Cat got it" while
    someone is answering.
- **Nobody is answering:** today's row, with its first words saying where the buzzers are: "Buzzers open for Bob, Cat
  & Dan:" / "U opens the buzzers:" / "Buzzers open with the countdown:" (handing out), then the **Who got it?** chips
  for each for themselves, a race and `answererOnly` (the guessers with no mark, `guessersNow` less the marked; in a
  race the picker's side first, then "vs", then the other side), or ✔ Got it for one guessing side; then ✘ Missed.
  - A chip's tooltip: "Key 3, then Enter: Cat got it · Shift+Enter: Cat guessed wrong". A click on a chip is still
    "they got it" (`onjudge(true, id)`), as today.
  - A guesser who guessed wrong leaves the chips; their score chip shows "✘ −$200".
- **Every guesser left has passed** (`allPassed`, with at least one who could still guess): the row's first words are
  "Everyone passed:" and ✘ Missed wears the ring. How: the partner context in Play (`Play.svelte:3653`, beside
  `clock`) gains `passed: !!partnerBuzz(session) && everyonePassed({ session, buzzing, buzz, selected, passed })`
  (Play's own values; not Play's `allPassed`, which is `everyonePassed(go)` and would read this context back: a
  cycle); in `goon.ts`'s live
  partner items, with `p.passed` the `'playing'` item (`:1573`) comes first, even with no countdown and no cards (the
  "The countdown hasn't started" item at `:1548` would say so wrongly once the stop below nulls the timer), with the
  text "Everyone passed: not judged yet." and `box: 'partnermissed'`. `ringOf` then gives `'partnermissed'` before
  `ringNow`'s own 👁 Reveal answer ring (`goon.ts:2466-2467` is unchanged), and the foot's ✘ Missed gets
  `class:ring={ring === 'partnermissed'}`. Enter alone, nobody picked, says "Everyone passed: Shift+Enter is ✘ Missed
  for the rest, 0 lets them all buzz again" and judges nothing (`PartnerHost` gains `readonly allPassed: boolean`;
  the check goes in `partnerEnter` before its last `partnerJudge(!e.shiftKey)`). The countdown stops by today's step
  ("Countdown stopped: everyone passed", `Play.svelte:3778-3787`).
- **Judged:** today's line ("Judged: Bob ✘ −$200 · Cat ✔ +$200 · …"), then the steal's row when one opened.

**A guesser's score chip** (`HostPanel.svelte:2016-2019`): a player with `together` losses on the open clue and no
mark shows the sum in the mark's place, muted, with no ✔ or ✘ ("−$400"); with a mark, the mark's own points as today
(the shared losses are in their score). The sum comes from a new `togetherLost(session, clueId, since): Record<Id,
number>` in `session.ts` beside `clueMarks`.

**The panel's buzz row** (`HostPanel.svelte:2457-2483`) shows on a clue that buzzes, in its usual place, since
`buzzing` is true. Two of its lines count the guessers, not the players: "Passed 2 of 3: Bob, Dan" (`:2482`: of
`partnerBuzz(session).can.length`, the guessers with no mark, in place of `session.players.length`), and "Everyone
passed: ✘ Missed in the 🤝 box, or ↺ Reset to let them all buzz again" (`:2458`, its `afterBuzz` replaced on such a
clue). `notInIds` (`HostPanel.svelte:562`) gains the players who aren't guessing (3.7's `out`), so
they are left out of "Missed" and "Everyone missed" as the tiebreaker's untied players are.

**The status tag and HostInfo** are as today, with the race's words: "🤝 Ann vs everyone else · race"
(`HostPanel.svelte:1852` and `HostInfo.svelte:275` append " · race" after `sidesText` when `raceOn(partner)`;
`sidesText` itself is unchanged for a race). The PARTNER UP! line under the chips (`PartnerControls.svelte:1097`)
appends " · a race: nobody describes".

**The 🤝 box's parts line** (`partsSaid`, `PartnerControls.svelte:296`): a race reads "⚔ A race: Ann vs everyone else"
(`sidesText`), before the sides' branch. A clue that buzzes keeps its words with the guessers' verb "buzz to guess" /
"buzzes to guess" (as the badge, 3.10).

**The check before going on** (`goon.ts`): unchanged. An unjudged clue that buzzes is still "not judged" there, with
✔ for each guesser and ✘ Missed, as each for themselves has today.

### 3.7 Play: the buzzers

**One helper** (`src/lib/session.ts`, beside `partnerSteal`, `:659`):

```ts
/**
 * The open 🤝 partner clue's guessers buzz in (PartnerState.buzz; a race: everyone on a side): who may buzz and who
 * can't. From the question on (the buzzers open with the countdown) until it's judged; never while a steal is open.
 * `can`: the guessers with no mark on it yet. `wrong`: the guessers marked on it (they guessed, or were judged by
 * hand). `out`: every other player (the describers, the left out, anyone on no side). `live`: the countdown started.
 */
export function partnerBuzz(session: Session): { can: Id[]; wrong: Id[]; out: Id[]; live: boolean } | null;
```

(`Session`, not a `Pick`: it reads the marks through `clueMarks`, whose parameter is a whole `Session`. Every caller
has one: Play, HostPanel, AudienceView, `buzz.ts`, `phones.svelte.ts`.)

- Null unless: `phase === 'clue'`, `session.partner` with `guessOn(p)`, `p.stage` is `'distribute'` or `'live'`, the
  partner is chosen (`partnerPlayers(p).length`), `partnerVerdict(p, marks).judged` is false (`marks` from
  `clueMarks(session, p.clue, p.at ?? 0)`), `partnerSteal` is null, and no team member describes to the rest of their
  own team (`describer(p)` undefined: that member's phone is on the guessers' seat, and the room locks out by seat, so
  such a play is host-marked as today; the 🤝 box's foot then says "Your team's describer shares its buzzer: mark who
  got it").
- `can`, `wrong` and `out` hold only players in the game (`session.players`), each once, in the players' order:
  `can` is `guessersNow(p)` with no mark, `wrong` is `guessersNow(p)` with one, `out` every other player. It doesn't look at `session.revealed`: the answer showing closes the buzzers as on any clue (`buzzAnswerUp`).
- Each for themselves with the others describing: the guessers are the picker alone (`partSides`), so only they buzz.
- `ownPlayers()` is **not** changed: it stays non-null, so the award row, the guards, the stage's layout and the
  judging stay the partner clue's.
- It is pure and derived from the session, so a reload, an Undo and a Redo all give the same answer.

**Where buzzing is decided.**

| Place | Today | Change |
|---|---|---|
| `Play.svelte:2268` and `HostPanel.svelte:560`, `buzzing` | `!ownPlayers(session) && !everyone` | `(!ownPlayers(session) \|\| !!partnerBuzz(session)) && !everyone` |
| `Play.svelte:2309`, `fixedOut` | the steal's two, else the tiebreaker's | `partnerSteal(session)?.out ?? partnerBuzz(session)?.out ?? (tiebreaker…)`: the steal first |
| `Play.svelte:2451`, the clue-opening effect's `key` | `buzzing && !toolFirst ? buzzKey(session) : null` | the same, then with `pb = partnerBuzz(session)`: `key && pb ? key + '#guess:' + [...pb.can, ...pb.wrong].sort().join(',') : key` (who guesses, not who has guessed: a mark doesn't change it), so the buzzers start afresh when the clue turns into a steal, when an Undo turns it back, and when who guesses changes (⇄ Swap, Who picked it corrected, a player taken out or put back) |
| the same effect, a fresh start (`:2472`) | `steal ? stealArm(…) : key ? buzzClueOpened(from, atOnce, undefined, tiebreakOut(session)) : buzzIdle(from)` | with `pb = partnerBuzz(session)`, between the steal and the rest: `pb ? buzzClueOpened(from, atOnce && pb.live, undefined, [...pb.out, ...pb.wrong])` (`atOnce` as it is: ⚖ Buzzers open, and not a tile with no answer step) |
| `Play.svelte:2494-2497`, the picked player answers | `phase === 'clue' && !ownPlayers(session)` | `… \|\| (pb?.live && [...pb.can, ...pb.wrong].includes(selected[0]))`: a guesser picked by hand answers once the countdown runs (not while the cards are handed out); one who guessed wrong may be picked again after ↺ Reset, as on any clue |
| `src/play/AudienceView.svelte:471-475` `answering` and `:669-675` `buzzNow` (§8.1's rows: "`!ownPlayers()`") | `session.phase === 'clue' && !own && …` | `session.phase === 'clue' && (!own \|\| !!partnerBuzz(session)) && …`, from `live.buzz` as today (the audience window has the session's score log: `viewedSession` drops only the cards). `reopened` (`:465`, "🔔 Buzzers open" with those who missed struck through) stays off (`own` non-null): it would strike through every non-guesser |
| `Play.svelte:2535`, `openBuzzers` | | first: `if (partnerBuzz(session) && !partnerBuzz(session)!.live) return hint('Start the countdown first (Enter): the buzzers open with it');` In its reset branch (`:2562`), with `pb` and no steal: `setBuzz(buzzResetOut(buzz, pb.out))` in place of `stealArm(buzz, out)`, so the passes start a new round as `buzzReset`'s do. Its toast for a reset reads "Buzzers open for Bob, Cat & Dan" (`pb.can` and `pb.wrong`) |
| `phones.svelte.ts:443`, `notIn` | `tiebreakOut(session)` | `[...tiebreakOut(session), ...(partnerBuzz(session)?.out ?? [])]` |
| `buzz.ts:1200`, `passAsk` | null with `session.partner` | null with `session.partner && !partnerBuzz(session)`; the type check below it lets a partner clue through when `partnerBuzz(session)` is non-null |
| `buzz.ts:1226`, `buzzVerdicts` | a partner clue: `rivalsOn` only, the rivals' marks | also `guessOn(s)`: `who` is `rivalIds(s)` and `guessersNow(s)` together (each guesser's own "✔ Right! +$200" / "✘ Wrong −$200"; the describers each for themselves keep theirs). `seatResults` and `legacyVerdicts` read it and change with it |

**New in `buzz.ts`**, beside `buzzReset`: `export function buzzResetOut(b: BuzzState, out: Id[], now = Date.now()):
BuzzState` = `{ ...buzzReset(b, now), lockedOut: [...out] }` (0 on a clue that buzzes: everyone may buzz again but
`out`, and a new round of passes).

- **When they open.** The question going up (`'distribute'`) starts the buzzers **closed** with the non-guessers locked
  out: phones read "Get ready…". `partnerClock` (`partner.svelte.ts:393`) and `partnerTimerStarted` (`:413`), right
  after `s.stage = 'live'`, call a new `partnerBuzzOpen()` (in `partner.svelte.ts`, through 3.6's `PartnerHost`
  additions): when `host.buzzing`, `b = app.live.buzz` is `'closed'` with nobody answering and not `done`, ⚖ Buzzers
  open isn't on the host's key (`game.settings.buzzArm !== 'host'`) and the tile isn't one with no answer step
  (`!buzzOpensShut(info.clue)`), `host.setBuzz(buzzArm(b, session.players.map((p) => p.id)))`. On the host's key they stay closed until U, as on any clue. This is not an undo step, as a tile
  opening isn't.
- **A buzz.** `buzzPlayer` is unchanged: the room refuses a locked-out seat, and a guesser's buzz selects them.
- **A wrong guess** locks that guesser out through `passOn` (3.6). **0 and U** keep `out` locked (`buzzResetOut`, the
  table above); `fixedOut` gains `pb.out` too, for the other places that read it.
- **Judged:** `partnerBuzz` is null and `ownPlayers` non-null, so `buzzing` is false and the effect puts the buzzers
  away (`buzzIdle`): the room is in the lobby and the phones read the result line.
- **A steal after it** (3.11): `partnerBuzz` is null and `ownPlayers` is null, `buzzing` stays true, and the key loses
  `#guess`, so the effect runs its steal branch (`stealArm(from, steal.out)`), as on any partner clue.
- **Undo of a judgment or of the steal's miss** (✔, ✘ Missed, or the last wrong guess that ended the clue): the key
  gets `#guess` back, nothing is saved for it (`session.remote.buzz` was the idle state's or the steal's), and the
  fresh start locks out `out` and `wrong` from the session: open (countdown running, ⚖ not on the host's key) or
  closed, **nobody answering**, nobody picked. `buzzFollow` may run first with the step's `buzzSteps` entry, but the
  effect's fresh start comes after it and wins; that is the rule, not a slip: who was answering isn't put back here.
- **Undo of a wrong guess that left others to guess:** the key doesn't change, so `buzzFollow` puts back the buzzers
  from `buzzSteps` (the guesser answering again, the others as they were), and `selected` with them, as for `award`.
- **A reload mid-clue:** `session.remote.buzz.clue` holds the key with `#guess`, so the saved buzzers come back as they
  were; if it doesn't match, the fresh start gives the same lock-outs.
- **⚙ Teams:** a seat is a team, and all of this goes by seat, as the tiebreaker's lock-out does.
- **No phone buzzers** (`buzzerOn` false, or the room off): `buzzing` is false, nothing here runs, and 3.6's keys play
  the clue by hand.
- **A room without `'results'`** drops `notIn` (the app already sends it only when `roomHasResults()`): the
  non-guessers' phones read "You've had your go on this one". Nothing else differs.

### 3.8 Passing, and "everyone has guessed or passed"

- With `passAsk` non-null, the room offers **Pass** to every seat that can buzz: the guessers, and nobody else
  (`passView`, `room.ts:1709`: a locked-out seat can't pass). The button's words are the phone's own ("Pass: I won't
  buzz on this one" / "Take back my pass").
- The round of passes is the clue's (`BuzzState.passAt`, set as the question goes up), so a guesser may pass while the
  cards are being handed out. ↺ Reset starts a new round, as on any clue.
- "Every guesser has passed or guessed" is `everyonePassed` (`goon.ts:2452`) as it stands: every seat is locked out
  (not guessing, or guessed wrong) or passed, and at least one passed. The host panel says so and the countdown stops
  (3.6). Every guesser guessing wrong ends the clue by itself (`wrongGuess`).
- **The pass rule.** This section changes only whether `passAsk` is null. Whatever the pass rule's own section decides
  (a pass that is final, or one that can be taken back) holds here unchanged, because a partner clue's passes are the
  same `PassAsk` round in the same room code. If passes become final there, "0 lets them all buzz again" stays true
  (a new round).
- A clue marked No Pass (`Clue.mustPlay`) offers no Pass here either: `passAsk` keeps that line.
- **Typed guesses.** `partnerAnswerAsk` (`buzz.ts:1091`) returns null while `guessOn(s)`: a clue that buzzes takes no
  ✍ box, whatever `typeGuess` says. `raceGuesses` then has nothing, and the stage's ✍ dots don't show.

### 3.9 Phones

The room and the protocol don't change. The app sends different lines, and the phone page learns one thing.

**The app's lines** (`partnerStatusOff`, `buzz.ts:545`, and `partnerStatus` above it). While `partnerBuzz(session)` is
non-null the status has **no `off`** (the room is out of the lobby and the buttons are the buzzers). The lines:

| Seat | Line (`text` / `seatsText` / `also.text`) | Small line |
|---|---|---|
| A guesser, each for themselves | "🎯 Race to guess! First right answer scores" | "Ann is describing: buzz when you know it" |
| A guesser on a side of several | "🎯 Your side is guessing!" (teams: "Your team is guessing!") | "Bob is describing: buzz when you know it" |
| The one guesser | "🎯 You're guessing!" | "Bob & Cat are describing: buzz when you know it" |
| Everyone in a race | "⚔ Race! First right answer wins" | "Ann vs everyone else: buzz when you know it" |
| A describer | "🗣️ You're describing!" (the game's `giverLine`) | "Ann buzzes in to guess" (several: "The others buzz in to guess") |
| A describer, each for themselves | "🗣️ You're describing!" | "Each for themselves: you score if Ann gets it from you" (today's) |
| Anyone on no side | "🤝 Ann describes → Bob, Cat & Dan buzz to guess" (the badge's words, no icons) | "You're not in this one" |

- With `together`, a guesser's small line ends " · a wrong guess costs you all". With a `wrongCost` above 0 and no
  `together`, nothing is added (the verdict says what it cost).
- Which group holds which line, in `partnerStatusOff`'s live part (`buzz.ts:603-637`): each for themselves with the
  picker describing keeps today's shape, the racers (unmarked) in `seats`, the picker in `also`. Every other clue that
  buzzes: the guessers with no mark (`partnerBuzz(session).can`) in `seats`; the describers in `also` (each for
  themselves describing: those not judged yet, as today; else all of `partSides(s).givers`, new: today they get only
  the general line). A race: everyone on a side with no mark in `seats`, no `also`. The general `text` / `sub` is for
  everyone else (the left out, and a guesser who guessed wrong, whose phone shows its own verdict).
- `partnerStatus` (`buzz.ts:458`, a room that takes no cards) gets the same big lines in the same groups, with no small
  lines (that room has none) and, as today, no `off`.
- Before the question and once judged or revealed, every line is today's, with `off`, except "Partner clue: nobody
  buzzes" on PARTNER UP!, which reads "Partner clue: the guessers buzz in" on a clue that buzzes and "A race: everyone
  buzzes in" on a race.
- The result line once judged is `resultLine`'s, unchanged (3.5). In a race: "✔ Got it! Bob +$400 · Cat +$400 · Dan
  +$400", "✘ Missed: Ann −$200 · Bob −$200 · …" when nobody did (the marks don't say which of a side answered; the
  log's reason does). Each for themselves keeps "✔ Cat got it! …".
- No line ever holds a card's words (§14.4), and none holds a guess.

**What each phone shows**, the buzzers out (the page's own words, `buzzer/phone/main.ts`):

| Moment | A guesser | A describer | Anyone on no side |
|---|---|---|---|
| The question is up, cards being handed out | "Get ready…" · "Don't buzz yet", the Pass button under it | their own line (new page) or "Wait" · "You're not in this one" (a page from before) | "Wait" · "You're not in this one" |
| The countdown runs | "BUZZ!" · their name | the same | the same |
| Someone is answering | "Wait" · "Cat is answering" (or "You can still buzz", by ⚖ the buzz order) | the same | the same |
| They buzzed and answer | "You're answering!" | | |
| They guessed wrong | "✘ Wrong −$200" · "You've had your go on this one" | | |
| A mate guessed wrong, lose together | their button as it was; their score on the page drops | | |
| They passed | "You passed" · "Take the pass back to buzz" | | |
| Judged | the lobby: the result line, greyed; a guesser's own verdict over it ("✔ Right! +$200") | the result line | the result line |

**The phone page** (`buzzer/phone/main.ts:2085-2088`, the `you.lockedOut` branch; words in `buzzer/phone/lines.ts`):
a locked-out seat that is `notIn` **and** has a line of its own (`v.statusMine && v.status`) shows that line greyed:
`['off', v.status, v.statusSub ?? notIn]`. Any other locked-out seat is as today. So a describer reads
"🗣️ You're describing!" over "Ann buzzes in to guess", not "You're not in this one".

- The check goes in a small pure function in `lines.ts` (`notInLines(own, sub, team)`) so `lines.test.ts` covers it.
- The room needs nothing for it: `statusMine`, `status` and `statusSub` are chosen per seat in every phase
  (`src/lib/buzzproto.ts:936-968`), and the room passes the host's `status` on in every phase (`buzzer/src/room.ts:2259`).
  A room without `'results'` drops `notIn`, and then the describer reads "You've had your go on this one" (3.7).
- The page ships with the Worker on a push to `main`. Pages already open keep the old words until reloaded, and say
  "You're not in this one": acceptable.
- **A card and a live buzzer on one seat.** A guesser may hold a 🤫 card (Split clue's Half B, any card the host
  sends). Nothing to build: a seat's cards cover the button only in the lobby (`cardsUp`, `main.ts:1797`); with the
  buzzers out they go aside (`cards-aside`) and the button and Pass show, as on any buzz-in tile with a 🤫 card. The
  e2e file checks it (3.13), so a later change to the panel can't hide the buzzer.

### 3.10 The stage

Only the parts badge's words change (`AudienceView.svelte:290`, `ptBadge`; the badge at `:1131`,
`data-partner-badge`). The badge keeps its band and its size; a long one is cut with … as today.

| Clue | Badge |
|---|---|
| The guessers buzz, each for themselves | "🗣️ Ann describes → 🔔 everyone buzzes to guess" (some left out, or partners picked: "🔔 Bob, Cat & Dan buzz to guess") |
| The guessers buzz, one side | "🗣️ Bob describes → 🔔 Ann & Cat buzz to guess" |
| The one guesser buzzes | "🗣️ everyone else describes → 🔔 Ann buzzes to guess" |
| The describers each for themselves, the picker buzzes | "🗣️ everyone describes, each for themselves → 🔔 Ann buzzes to guess" |
| A race | "⚔ Ann vs everyone else: first right answer wins" (teams: "⚔ Ann & Bob vs Cat & Dan: first right answer wins"; up to 4 names a side, then +N) |
| Lose together | the same badge, ending " · they lose together" |

- **The badge's markup** is AudienceView's own (`:1131-1150`, the `ptSides` branch), not `partsLine`. On a clue that
  buzzes (`guessOn(pt)`), the 🎯 before the guessers becomes 🔔 and their verb "buzzes to guess" / "buzz to guess" (a
  new `buzzVerb(many)` in `partner.ts` beside `raceVerb`, used for each for themselves too, in place of "races to
  guess"); the picker alone guessing (no sides) goes through the same branch by `ptGiver`/`ptGuesser`. A race is a new
  branch before `ptSides`, on a new `ptRace = !!pt && raceOn(pt)`: "⚔", the picker's side's names in their colours,
  "vs", the other side's (`ptSides.rest`: "everyone else"; past 4 names a side: the first 4 and "+N"), then ": first
  right answer wins". `ptBadge` (`:290`) is true for a race once the other side has anyone. Lose together appends
  " · they lose together" (`partnerRules(info.clue).together`).
- **The phones' big line** comes from `partsLine` (`partner.ts:859`) with a new option `buzz: true` (the guessers' verb
  "buzzes to guess" / "buzz to guess" through `buzzVerb`; with `icons`, 🔔 for 🎯), and a new `raceLine(names: { picker:
  string; partner: string }, { past })` beside it for a race: "⚔ Ann vs everyone else: first right answer wins", past
  "⚔ Ann vs everyone else: a race". The three `partsLine` calls in `buzz.ts` (`:501`, `:574`, `:607`) pass `buzz` from
  `guessOn(s)` and use `raceLine(…)` (names from `sidesText`'s two halves) when `raceOn(s)`. The log's reasons are
  3.5's.
- **Who is answering** shows as on any buzz-in clue (the answering plate and the buzz flash): §8.1's `answering` and
  `buzzNow` rows turn on (3.7's table). The badge and the plate are up together for the first time on a partner clue:
  `band` already keeps the badge's room, and the plate is drawn where it is on any clue. `onestage.mjs` and
  `hostlayout.mjs` check at 1280×720 that neither covers the other and the stage's size is unchanged.
- **A wrong guess** pops as any wrong answer; with lose together, one pop for the mates ("Cat & Dan −$200").
- The ✍ dots never show on a clue that buzzes (3.8).
- The steal's badge is today's ("🔔 Steal! …").
- The splash stays "PARTNER UP!" for a race, with the sides' plates and "vs" as today, and the line under the plates
  reads "A race: nobody describes".

### 3.11 Steal, Undo, reload, players leaving

- **Steal on a miss** (§8.3) is unchanged in rule: it opens when the clue ends with nobody getting it (✘ Missed, or
  the last wrong guess), for everyone who played no part: everyone on neither side. The guessers who guessed wrong
  played it and can't steal. In a race with everyone against the picker nobody is left to steal unless the host left
  someone out. The buzzers switch from the guessers to the stealers by the key change (3.7). The editor's "After a
  miss" select and its money line (", then a steal: $400") are unchanged.
- **Undo.** One Ctrl+Z each for: a wrong guess (the guesser's ✘, the mates' losses, and the ✘ Missed it caused); ✔;
  ✘ Missed; ↺ Reset. Redo does them again. The buzzers after an Undo (3.7): a wrong guess that left others to guess
  comes back as it was (the guesser answering again); one that ended the clue, ✔ and ✘ Missed reopen the clue with
  the buzzers afresh (open or closed as the countdown and ⚖ say, the marked guessers and the non-guessers locked out,
  nobody answering). An Undo of the miss that opened a steal closes the steal and gives the guessers their buzzers
  back the same way.
- **The 📜 Log.** A `together` row can be toggled off and on as any row (it is its own event), and its batch's Undo
  takes it with the guess. ⇄ Switch on the guesser's ✘ row switches only their mark, as today; the mates' rows stay
  until undone or toggled.
- **Reload.** Nothing new is kept in the window: `partnerBuzz` and the lock-outs are worked out from the session, and
  the buzzers come back from `session.remote.buzz` (3.7).
- **A player taken out of the game** leaves their side as today (§25.7); they leave `can`, `wrong` or `out` with it.
  A guesser who joins the side mid-clue (put back into the game, `'everyone'` before the question only) can buzz.
- **Who picked it corrected, ⇄ Swap** (not in a race): the parts change, so `partnerBuzz` changes with them, and the
  effect's key (it names the guessers, 3.7) makes the buzzers start afresh for the new guessers, nobody answering. A
  guesser's ✘ from before a swap stays a mark (a describer now, they are in `out` anyway).
- **🤝 Make them normal clues** (`plainPartners`): the clue is a normal clue, everyone buzzes, none of this applies.
- **↩ Put back / reopened:** `PartnerState.at` starts the marks afresh, and `togetherLost` counts from it too.

### 3.12 One window, and the stage's size

- Every new word in the panel and on the stage names players, parts, points, who buzzed, who passed and who guessed
  wrong. All of that is already on stream on any buzz-in clue. Nothing names a card, its words, a file or a guess.
- Hidden values (a tile whose worth isn't shown yet): the foot's shares read "+?" / "−?" through `signed(…, hidden)`,
  as ✔ Got it's do today (`HIDDEN_WORTH`).
- The 🤝 box, the buzz row and the chips keep their places: the foot's new buttons take the foot's own line, and when
  it is too narrow the shares' text is cut (…), never wrapped to a second line that would push the stage. The stage
  keeps its size in one window and two (`hostlayout.mjs`).
- The editor's new line is inside ▸ More rules, folded at first.

### 3.13 Tests

**Unit (Vitest).**

- `src/lib/partnermigrate.test.ts`: `buzz`, `race`, `together`, `answererOnly` kept only as `true`; `wrong` rounded
  and kept to 0–1000, dropped when not a number; `rivals` kept with `'pick'`, dropped with `'teams'`, `'one'` and with
  `race`; `race` dropped without sides; the session's copies (`repairPartnerState`); a `ScoreEvent.together` that
  isn't a non-empty string dropped and the event kept; a game and a session saved before all this are unchanged by the
  repair (deep-equal).
- `src/lib/partnersides.test.ts`: `rivalsOn` and `rivalIds` with `'pick'`; `startPartner` copies `rivals` for `'pick'`,
  `race`, and sets `buzz` for a race (and drops `rivals` with `race`); `guessersNow`, `guessMates` and `raceOn` per Who
  plays; `partSides` unchanged in a race; `sidesText` "Ann vs each of Bob, Cat" with partners picked.
- `src/lib/partnerjudge.test.ts`: every row of 3.5's three tables, by `partnerShares`, `wrongGuess` and
  `judgePartner` (the amounts and the marks, right or wrong); `wrongCost` left out and set, with the tick on and off;
  a second `wrongGuess` for the same guesser gives nothing; the last wrong guess gives the describers their missed
  share in the same batch; `together` events have `together` and no `clueId`, give no mark (`clueMarks`), and
  `togetherLost` sums them; one `undo` takes the whole batch back; Misses cost nothing (a `stake`, no `together`
  events); ⚖ Negative scores off; the picker moves to the winner; `noReward` on `answererOnly`'s side-mates and a
  race's losing side; `clueScored` true with only a `together` event; a race's reason ("a race, Cat got it first");
  the last wrong guess in a race with someone left out and a steal on marks the guesser's event `steal`
  (`partnerSteal` non-null), and with nobody left out marks nothing.
- A new `src/lib/partnerbuzz.test.ts`: `partnerBuzz` per stage (null on PARTNER UP!, `live` false while handing out),
  per game ((a), (b), (c), the describers each for themselves), after a wrong guess (`wrong`), once judged (null),
  during a steal (null), after an Undo, with a team's own describer (null); `out` holds through `buzzArm` and
  `buzzMissed`, and `buzzResetOut` keeps it locked with a new `passAt`; `passAsk` non-null exactly while `partnerBuzz`
  is, null with `mustPlay`; `partnerAnswerAsk` null while the clue buzzes; `buzzVerdicts` for each guesser, and for the
  picker and the describers each for themselves together.
- `src/lib/buzz.test.ts`: the status lines of 3.9's first table, each seat, in its group (`seats` / `also` / the
  general line), for `partnerStatusOff` and `partnerStatus`; no `off` while the buzzers are out, `off` before and
  after; no line holds a card's words; `partsLine` / `raceLine` in the big line.
- `src/lib/validate.test.ts`: the new note, one clue and two, and none with phone buzzers on.
- `src/lib/partnersteal.test.ts`: a steal after the last wrong guess; `stealersLeft` leaves the wrong guessers out.
- `src/lib/partner.test.ts`: `partsLine` with `buzz`, `raceLine`, `goesToLabel` in a race, `setPartnerGame` keeps the
  five keys, the race's points survive a change of Game.
- `src/play/host/goon.test.ts`: `everyonePassed` with the non-guessers locked out (two guessers passed, one wrong);
  with the partner context's `passed`, the live items are the `'playing'` item with `box: 'partnermissed'` (also with
  no countdown and no cards), and `ringNow` gives `'partnermissed'`, not `'main'`.
- `buzzer/phone/lines.test.ts`: `notInLines` (a seat's own line; none; teams).
- No unit or runes test covers `PartnerSettings.svelte` today (none names it); its checks are e2e (below).

**E2E.**

- A new `tests/e2e/partnerbuzz.mjs` (`// @ts-check`, `helpers.mjs` only, `startBuzzer()` for the room). It goes in no
  numbered shard: like `partnerrace` and `partnersteal` it runs in `rest`, and `node scripts/e2e-shard.mjs --check`
  passes with it unlisted. One game with three clues:
  1. (b): the racers' phones read "Get ready…" at the question and "BUZZ!" once 📤 Send and start is pressed; the
     describer's phone can't buzz and reads its own line; a left-out phone reads "You're not in this one"; a racer
     buzzes, Shift+Enter: their chip "✘ −$200", their phone "✘ Wrong", the others' buzzers open again; a second
     buzzes, Enter: scores as 3.5, the board is theirs. Ctrl+Z: the clue is open again, nobody answering, the buzzers
     open for the two who haven't guessed (the first still "✘ −$200", locked out). Ctrl+Z again: the first racer's
     ✘ is gone and they are answering again (their buzz back), the buzz row naming them. Esc / Enter from there play
     on as before.
  2. (c): the one guesser's phone lights, the describers' don't; ☐ unticked on a copy of the clue: no phone lights and
     ✔ Got it by Enter works as before; a guesser holding a 🤫 card (sent, still showing) sees BUZZ! and can buzz.
  3. (a), lose together: a team member's wrong guess takes the same from each on their side and nothing from the
     picker; each remaining phone passes: the panel says "Everyone passed", Shift+Enter gives ✘ Missed, R shows the
     answer.
  Also: ⚖ Buzzers open on the host's key (U opens them, not the countdown); with the phones off, number + Enter and
  number + Shift+Enter play clue 1 by hand.
- `tests/e2e/partnerrace.mjs`, `partnersteal.mjs`, `partnerphones.mjs`, `partnerjudge.mjs`, `partnerteams.mjs`,
  `pass.mjs` (passes on ordinary clues) and `teambuzz.mjs` pass **unchanged**: a clue without the new keys plays as
  before. `partnersides.mjs` passes its checks unchanged and gains two: each for themselves with partners the wheel
  picks (the wheel picks two, "Ann vs each of Bob, Cat", one is marked as getting it), and the editor (below).
- `tests/e2e/hostlayout.mjs` and `onestage.mjs`: one more state each, a clue that buzzes with someone answering, at
  1280×720 in one window: the stage's size as before, the badge and the answering plate both in view.
- The editor's checks go in `tests/e2e/partnersides.mjs` (the file that drives `data-partner-rivals`): the third
  radio (the `GIVERS` radios unticked in a race), the Buzzers line's ticks, "When a side gets it" writing `sideScore` /
  `answererOnly` (read back from the saved game), the split tick hidden with each for themselves and partners picked,
  the money line's "wrong guess → −$200".

### 3.14 Docs and changelog

- `docs/PARTNER-CLUES-SPEC.md`: a new **§25.9 Buzzers, races and selections** with 3.2–3.11 in that spec's words; in
  §25.8, "Real buzzing among the others is left for later." becomes "Real buzzing: §25.9."; §5.2's "As built, later"
  bullet names the new settings; §8's first paragraph gets "unless its guessers buzz in (§25.9)"; §25.7's Repair
  bullet gets the new keys and `rivals` with `'pick'`; the At a glance list gets one line.
- `docs/SPEC.md`: the `PartnerRules` block (`:192-203`, the `rivals?: true` line at `:199`) gets the five fields and
  "'everyone' or 'pick'"; the editor's lines (`:561-569`) and the host's (`:2143`) each get a sentence; `ScoreEvent`'s
  block gets `together`.
- `docs/hosting.md` "Partner clues" (`:384-417`): three short paragraphs, "The guessers buzz in", "A race", "They lose
  together", with the keys (number or buzz, Enter right, Shift+Enter wrong).
- `docs/making-games.md`: the partner clue's settings list gets the new ones.
- `docs/keyboard-shortcuts.md`: the `U` row (3.6), and the Enter / Shift+Enter rows' partner words ("on a partner clue
  whose guessers buzz in, with one answering: they got it / they guessed wrong").
- `buzzer/README.md`: under the phone page's lines, the describer's own line while locked out.
- `CHANGELOG.md`, under `## Unreleased`:

  ```
  ### Added
  - Partner clues: **The guessers buzz in on their phones** (▸ More rules). Once the countdown starts, the buzzers open
    for the guessers only; Enter if whoever buzzed is right, Shift+Enter if they're wrong. Without phones, pick who
    answers by their number.
  - Partner clues: **a race** (Who describes: nobody). The picker against everyone else, partners the wheel picks, or
    two teams: nobody describes, everyone buzzes, and the side of whoever gets it wins. When a side gets it, each of
    them scores in full, they split it, or only whoever answered scores.
  - Partner clues: **A wrong guess costs** a share you set for the clue, taken only from whoever guessed, who can't
    guess again; the describer loses only if nobody gets it.
  - Partner clues: **The guessers lose together**. Every wrong guess costs each of the guessers, and the clue goes on
    until all of them have guessed or passed. Guessers can Pass from their phones on a clue that buzzes.
  - Partner clues: **each for themselves** now also works with partners the wheel picks, so a selection of the others
    races to guess (or each describes) and the rest watch.

  ### Changed
  - Phone buzzers: a describer's phone says "You're describing!" while the guessers' buzzers are open, not "You're not
    in this one" (reload a phone page that was already open).
  ```

### 3.15 Build order

Each step leaves `npm run check`, `npm test`, `npm run check:e2e`, `npm run format:check` and the e2e files it names
green, and is one commit ("Partner clues: …").

1. **The model.** The five `PartnerRules` fields, `PartnerState.buzz` / `race`, `ScoreEvent.together`, the repairs,
   `rivalsOn` for `'pick'`, `raceOn`, `guessOn`, `guessersNow`, `guessMates`, `startPartner`'s copies,
   `setPartnerGame`'s kept keys. Tests: `partnermigrate`, `partnersides`, `partner`. Nothing plays differently.
   Checks: `npm test`, `npm run check`.
2. **Each for themselves with partners picked.** The editor's select for `'pick'`, `setSides`, `whoPlays`, the split
   tick and the hint; PARTNER UP!'s words and `sidesText`; the sites listed in 3.6. Tests: `partnersides.test.ts`,
   `partnersides.mjs` (the new check), `partnerrace.mjs` unchanged.
3. **Scoring.** `wrongCost`, the race and `answererOnly` branches of `partnerShares`, `partnerVerdict` in a race,
   `judgePartner`'s winner for sides and a race, `wrongGuess`, `togetherLost`, `clueScored` / `tilePoints`, the 📜 Log
   row. Tests: `partnerjudge.test.ts` (all of 3.5), `partnersteal.test.ts`.
4. **Playing it by hand.** `partnerEnter`'s branch, `whoseClue`, `rivalsOpen` / `whoGotIt` for a race and
   `answererOnly`, `partnerWrong` (with `PartnerHost`'s new members, whose buzzer part does nothing while `buzzing` is
   false), `partnerQuick`, the 🤝 box's foot and its `onwrong` prop, the score chips' shared losses, the race at
   PARTNER UP!, ⇄ Swap hidden, the parts line and status words, the badge's words (`buzzVerb`, the race branch;
   `partsLine`'s `buzz`, `raceLine`), the log lines. With phones off the whole feature works after this step but for
   the stage's answering plate (step 6). Tests: `partnerbuzz.mjs`'s by-hand part (phones off), `partnerjudge.mjs`
   unchanged.
5. **The editor.** The third radio, the Buzzers line, "When a side gets it", the race's points table, the money line,
   the folded line, the hint, the cards' Goes to words in a race, the checklist's note. Tests: `partnersides.mjs`'s
   editor checks, `validate.test.ts`.
6. **The buzzers.** `partnerBuzz`; `buzzResetOut`; 3.7's table (the key with the guessers, the stage's `answering`
   and `buzzNow`); `partnerBuzzOpen`; `passAsk`; `notIn`; `buzzVerdicts`; `partnerAnswerAsk`; the status lines without
   `off`; the buzz row's counts and `notInIds`; the partner context's `passed` and the ring on ✘ Missed. Tests:
   `partnerbuzz.test.ts`, `buzz.test.ts`, `goon.test.ts`, `partnerbuzz.mjs` in full (the local room), `hostlayout.mjs`
   and `onestage.mjs` (their new state), `partnersteal.mjs`, `partnerphones.mjs`, `pass.mjs` and `teambuzz.mjs`
   unchanged.
7. **The phone page.** `notInLines` in `lines.ts`, the `you.lockedOut` branch in `main.ts` (the card panel needs
   nothing, 3.9). Tests: `buzzer/phone/lines.test.ts`, `(cd buzzer && npm run check)`, `partnerbuzz.mjs`'s describer
   line.
8. **Docs and the changelog** (3.14), then `npm run gate` in the background.

### Calls made (owner may veto)

1. **A race is the third choice of "Who describes" ("nobody: a race"), not a new Game or a new clue type.** It is the
   same question the radio already asks, and a flag keeps the clue playable by an older app as the picker against
   everyone else.
2. **A race needs sides** (the picker against everyone else, partners the wheel picks, or two teams). The picker and
   one partner racing each other isn't offered: "partners the wheel picks" has a least of 2 today, so a one-on-one
   race would need "how many" to allow 1.
3. **A wrong guess never ends the clue while another guesser can still guess**, with or without "lose together".
   The owner's rule is that only whoever guessed wrong is wrong, so one guesser's miss can't be the side's. What
   "lose together" adds is the shared cost. A clue with one guessing side that should end on its first wrong guess is
   still there: leave ☐ The guessers buzz in unticked and press ✘ Missed.
4. **The last guesser guessing wrong finishes the clue in the same step** (the describers get their missed share,
   a steal opens), with no second key. Everyone passing does not: the host presses Shift+Enter (✘ Missed), because a
   pass can be taken back and 0 can reopen it. Enter is never ✘.
5. **"A wrong guess costs" left empty means what a miss costs that guesser**, so ticking the buzzers on an existing
   clue changes no amounts: the one guesser of (c) loses their missed share, and racers covered by ☑ The partner never
   loses points lose nothing until the host types a share. A typed share is always taken, tick or not. Choosing a
   race fills in 50%.
6. **A guesser who never guessed gets the "If it's missed" share when nobody gets it, in both modes.** With lose
   together they may already have paid for others' wrong guesses; the host sets that share to 0 if that is enough
   (it is 0 for the partner's side by default).
7. **Lose together costs every guesser on the side, whatever they did:** already wrong, passed, or neither. In a race
   it is the side of whoever guessed (the team loses together; the picker alone is their own side). Each mate loses
   what the guess cost the guesser.
8. **A mate's shared loss is points without a mark** (`ScoreEvent.together`, no `clueId`), so they can still guess,
   their phone shows no "✘ Wrong", and ✔ Got it still scores them. Their chip shows the sum, muted.
9. **"Only whoever answered scores" is offered for one side and a race; for guessers against each other it is "each
   for themselves"**, which already means that (and marks the rest ✘ 0 where a side-mate gets ✔ 0). Two names for one
   thing on the same clue were avoided.
10. **In a race the other side's share when it loses is the first "If it's got" box (0%)**, so "the picker loses when
    the team gets it" is a number the host types, not another tick. A split never divides a loss.
11. **A clue that buzzes takes no typed guesses.** Ticking one unticks the other; a saved clue with both buzzes.
12. **The buzzers open with the countdown, never while the cards are handed out,** and follow ⚖ Buzzers open (on the
    host's key: U). Guessers may already Pass while they wait.
13. **Each for themselves with partners picked is the "selection"**: the wheel picks N, and the host changes it by
    chip. With the picker against everyone, leaving players out by chip is the same thing by hand. No third way was
    added, and "two teams you make" has no each for themselves.
14. **The stage's splash stays "PARTNER UP!" for a race**, with "A race: nobody describes" under the plates: a new
    splash title would need theme words and demo screens for one variant.
15. **The badge says "· they lose together" and nothing about what a wrong guess costs**: viewers see the cost in the
    pop when it happens.
16. **Phone pages already open keep "You're not in this one" for a describer** until reloaded, and a room without
    `'results'` says "You've had your go on this one" to everyone who can't buzz. Neither is worked around.

---

## 4. Passing: final by default, and everyone sees who passed

**Status.** Ready to build. Nothing here is built and nothing was run: every claim is read from code, in `main` at
`0d89e06c`. Every line number comes with the function's name or the words on the line: **find the place by those**, not
by the number. Pixel figures are arithmetic from the CSS and are to be measured by the e2e checks named in 4.11.

**The request.** The phone buzzer's Pass button gets one new rule, and passes become public:

1. A new optional rule, **a pass is final** (no take-backs). It is on in a **new** game only. A game already saved
   keeps today's take-back until its host ticks the rule.
2. Whatever the rule says, everyone sees who passed: on that player's plate wherever plates show, in a line on the
   stage while a clue is open (plates aren't up then), and on every buzzer page.
3. The host has the last word: **↩ Take back Ann’s pass** on the player's menu, under either setting.

**The rules this section keeps.**

- One window: nothing new is secret. Who passed is already on stream in one window ("Passed 2 of 8: Ann, Bob" in the
  buzzers' row, `src/play/HostPanel.svelte:2481-2484`). Only names are shown, never a card's words, an answer or a
  wager.
- The stage keeps its size, and a plate keeps its size: the plate's mark is absolutely placed, in the 📱 badge's own
  slot. The stage's line uses the top band that "Ann is answering" and "🔔 Buzzers open" already use.
- Older saves keep working and play as they did (4.2).
- Nothing new gets a window or a tab. The rule is a tick in ⚖ Game rules; the host's take-back is a line on the
  player's menu; the phone's line sits under Pass.
- No test contacts the real buzzer server.

### 4.1 Today (checked against the code)

- **Host to room.** `passAsk()` (`src/lib/buzz.ts:1200-1206`) returns `{ id: "<clueId>@<passAt>" }` on an ordinary
  buzz-in clue, else null. `hostState` sends it as `HostState.pass` (`buzz.ts:1586`, "Players may pass on it"). The
  type is `PassAsk { id }` (`src/lib/buzzproto.ts:381-384`). The host panel's copy is `passNow`
  (`src/play/host/phones.svelte.ts:218`), sent at `:429`.
- **Room.** It keeps `passes { id, seats }` and up to 4 earlier rounds (`buzzer/src/room.ts:283-292`, set in `setState`
  at `:710-727`). `passView(p)` (`room.ts:1709-1733`) gives a phone only its own seat's
  `PhonePass { id, passed, by, byYou, can, all }` (`buzzproto.ts:849-863`). The take-back is one line:
  `const can = mine ? open : …` (`room.ts:1720-1721`). `pass()` (`room.ts:1752-1764`) refuses when `!can.can`.
  `tellPasses()` (`:1767-1777`) sends the host `{ t: 'passes', id, seats }`. `cleanState` keeps only the id
  (`room.ts:2339`: `extra.pass = { id: x.pass.id }`), so a room from before drops any new field of `PassAsk`.
- **A host message the room doesn't know is ignored**: `hostMessage`'s `switch (m.t)` (`room.ts:598-627`) has no
  default.
- **Phone page.** `#pass` is under `#buzz` (`buzzer/phone/index.html:146-148`). `renderPass`
  (`buzzer/phone/main.ts:2230-2246`) keeps it in place but out of sight (`.gone`) when `!can`. Words: `passButton` and
  `passedLines` (`buzzer/phone/lines.ts:98-113`). The key hint is `drawKeys` (`main.ts:3211-3226`). `--pass-room` is
  90px while Pass is up (`buzzer/phone/style.css:877-879`); BUZZ!'s width reads it (`:849`). No phone is told about
  another seat's pass.
- **Host panel.** `phones.passed` / `passNames` (`phones.svelte.ts:220-227`); "Passed N of M: names"
  (`HostPanel.svelte:2481-2484`); faded chips with "passed" (`HostPanel.svelte:2016-2019`,
  `src/play/host/PlayerChips.svelte:99` and its `.p.passed` rule). The host can let one passed player answer by picking
  them by hand (the room drops that pass, `room.ts:725-726`) or let everyone back in with ↺ Reset (a new round id). It
  cannot take back one pass and leave that player free to buzz.
- **Stage.** Nothing about passes. `Live` (`src/lib/live.ts:237`) has `buzz` (`:300`) and `phones` (`:271`). The plates
  are `src/play/ScoreBar.svelte`: drawn on the board (`src/play/AudienceView.svelte:1019`), in the Final (`:1199`,
  `:1289`) and in the scores-only window (`src/play/ScoresView.svelte:56`). **No plates are on the main stage while a
  clue is open**: there the per-player display is the top-band pill, `AnsweringPlate` or "🔔 Buzzers open"
  (`AudienceView.svelte:1398-1410`, from `buzzersReopened`, `src/play/stagewords.ts:69-74`).
- **The precedent for "on in a new game only"** is `stream.questionOnAnswer`: `newGame()` sets it
  (`src/lib/model.ts:2380-2381`), `migrateGame` keeps it only where the file had it on (`model.ts:2548-2553`),
  `hasWork` leaves it out of the comparison (`workSettings`, `src/lib/recent.ts:79-83`), and the test game drops it
  (`src/lib/testgame.ts:7-8`). **4.2 follows it step for step.**

Two things in the mapping report are wrong or not used:

- It stores the rule as its opposite (`passTakeBack`), which would make a pass final in every older save. The owner
  ruled that out. This section stores `passFinal: true`, which only a new game gets.
- `migrateGame` builds `g.settings = { ...d.settings, ...data.settings }` from `newGame()` (`model.ts:2542-2546`). A
  field added to `newGame()`'s settings therefore lands in **every** older save unless migrate deletes it. 4.2 does.

### 4.2 The rule: `passFinal`, on in a new game

**Model** (`src/lib/model.ts`).

- `GameSettings`, after `phoneColorsOff` (`:358-359`):

  ```ts
  /**
   * Phone buzzers: a pass is final (the player can't take it back; the host still can). On in a new game; a game saved
   * before it, or with it off, has none (migrateGame keeps only a true one): its players take a pass back.
   */
  passFinal?: true;
  ```

- `newGame()` (`:2370-2382`): add `passFinal: true` to `settings`, and widen the comment on `stream` to "(The two
  settings a new game has on: migrateGame keeps each only where a file had it on.)".
- `migrateGame`, right after the `stream` lines (`:2548-2553`):

  ```ts
  // A pass is final in a new game, and can be taken back in a game saved before the rule (or with it off).
  if (!isObj(data.settings) || data.settings.passFinal !== true) delete g.settings.passFinal;
  ```

  This is the whole migration. No version number changes. A save with `passFinal: false`, `1` or `"yes"` loads without
  the key.

**What counts as a new game.** Anything made by `newGame()`: New in the editor ("Start a new game?",
`src/editor/Editor.svelte:860`) and the scratch game the app starts with (`src/lib/app.svelte.ts:49`). A file opened, a
recent game or an import goes through `migrateGame`, and a copy of a game copies its settings, so each has what its
file has.

**Not "work".** In `src/lib/recent.ts`, `workSettings` (`:79-83`) also leaves `passFinal` out, so a blank older game
and a blank new one both stay scratch games (without it, `differs(undefined, true)` makes every blank older game work):

```ts
const { stream, passFinal: _p, ...rest } = s;
```

Its doc comment (`:75-78`) gains "and a pass that is final (the same: on in a new game only)".

**The test game.** `src/lib/testgame.ts`: `jeopardyGame()` also does `delete g.settings.passFinal`, with the comment
widened ("…and before a pass was final: tests see the take-back as they always have"). This keeps every existing unit
test's `passAsk` result at `{ id }`.

**Where the host sets it: ⚖ Game rules.** One tick, in `src/play/GameRules.svelte`, under **Turns**, after the "While
hosting, the number keys…" lines (the `{#if s.maxPlayers > 9}…{/if}` at `:240-244`) and before the "Final & specials"
heading, in a `.grid` of its own (`{#if phones || editor}<div class="grid">…</div>{/if}`), as every tick in the file sits
in a `.grid`. (Not between the "Most players" grid and its number-keys line: that line explains the field above it.)

- New prop `editor?: boolean` (default false), doc: "The editor's ⚖ Game rules… window: the phones' rule shows there
  too (buzzer mode itself is switched on before the game)". `src/editor/GameRulesLink.svelte:32-38` passes `editor`.
- The tick shows when `phones || editor`. So it is in the editor always, and on ▶ Play (pre-game and mid-game ⚖ Rules)
  while phone buzzers are on, as "Open the buzzers" is (`:343-357`).
- Markup, as the other ticks:

  ```svelte
  <label class="check" title="…" data-pass-final>
    <input type="checkbox" checked={!!s.passFinal} onchange={(e) => tick('passFinal', e.currentTarget.checked, 'A pass is final', true)} />
    📱 A pass is final (no taking it back)
    {#if passNote}<span class="warn small round-own" role="status" data-pass-final-note>⚠ {passNote}</span>{/if}
  </label>
  ```

  `tick(…, true)` deletes the key when unticked (`tick`'s `drop`, `:77-84`), and goes through `rule()`, so mid-game it
  is one 📜 Log step, "⚖ A pass is final: on" / "…: off" (`ruleTick`, `src/play/settingwords.ts:12`), which Ctrl+Z takes
  back. (`tick` writes `true` when ticked; cast as it does for the other keys.)
- Tooltip (exact words): "Phone buzzers: a player who taps Pass is out of that clue and can’t take it back. You still
  can: right-click the player, ↩ Take back their pass, or ↺ Reset buzzers (0) for everyone. Unticked: players take
  their own pass back."
- New prop `passNote?: string` (default `''`): Play passes "This buzzer server is older: players can still take a pass
  back (it needs updating)" when the rule is on, the room is online and it doesn't list `'passfinal'` (4.3). Both
  `<GameRules>` uses in `src/play/Play.svelte` (`:7923`, `:8688`) pass it. The editor passes none.

**Plumbing.**

- `src/play/host/pregame.svelte.ts`: add `'passFinal'` to `RULES` (`:641-656`), so the editor's copy of the game
  follows a change made on ▶ Play, and `SETUP`'s undo follows it back.
- `src/lib/historylabel.ts`: `RULES` (`:702-725`) gets `passFinal: 'A pass is final'`; `TICKS` (`:727`) gets
  `'passFinal'`. The editor's history then reads "Rule: A pass is final on" / "…off".
- `src/lib/rulesgist.ts`, `gameRulesGist` (`:28-48`), after the "Buzzers open on U" line:
  `...(o.phones && s.passFinal ? ['Passes are final'] : [])`.
- `BuzzSettingKey`, `BUZZ` and `buzzStep` are **not** touched: this is a ⚖ rule set with `tick`, not a 📱 card option.

**Changing it mid-clue.** `passAsk` is worked out again for every state sent (`passNow` is derived from the game,
`phones.svelte.ts:218`), and the round id does not change, so a tick or untick applies at once and nobody's pass is
forgotten: unticked, passed players get Take back again; ticked, they lose it.

### 4.3 The protocol (all additive)

**`src/lib/buzzproto.ts`.**

- `PassAsk` (`:381-384`): add `final?: true`, doc: "final (added later, 'passfinal'): a pass can't be taken back by
  the phone (the host still can: HostMsg 'unpass')."
- `PhonePass` (`:849-863`): add, with the doc comment extended ("Added later ('passfinal', page 3)…"):
  - `final?: true`: the open round's passes are final. On every seated phone while it is so, passed or not, so Pass
    can say it before the tap.
  - `who?: string[]`: the **other** seats that passed, in the seats' order, as names (teams: `"Red (Zoe)"`, the team
    then who passed for it), at most `PASS_WHO_MAX`.
  - `n?: number`: how many seats passed, this one included.
  - `of?: number`: how many seats the game has (`st.seats.length`), as the host's "Passed N of M" counts.
  - `who`, `n` and `of` are present only when `n > 0`.
- `export const PASS_WHO_MAX = 24;` beside `PhonePass`.
- `HostMsg` (`:1251-1270`): add

  ```ts
  /**
   * Added later ('passfinal'): the host takes seat `seatId`'s pass back in the round of passes `id` (final or not):
   * its phones can buzz, and pass, again. Nothing when the round or the pass isn't there.
   */
  | { t: 'unpass'; id: string; seatId: string }
  ```

- `ROOM_FEATURES` (`:51`): append `'passfinal'`. Its doc comment (`:32-50`) gains: "'passfinal': a pass can be final
  (PassAsk.final), every phone is told who passed (PhonePass.who, n, of), and the host takes one pass back (HostMsg
  'unpass')."
- `PHONE_PAGE` (`:28`) becomes **3**; its comment gains "3: the page reads who passed and whether a pass is final
  (PhonePass.who, n, of, final)." This follows `docs/development.md:199-201` ("bump `PHONE_PAGE` when the page starts
  reading a new field").

**`src/lib/buzz.ts`.** `passAsk` (`:1205`) returns
`{ id: clip(…), ...(game.settings.passFinal ? { final: true as const } : {}) }`. It goes to every room: an older room's
`cleanState` drops `final`, and nothing else has to be held back.

**`src/lib/remote.svelte.ts`.** Beside `roomHasResults` (`:296-301`) and `kickSeat` (`:257`):

```ts
/** The room this window is in knows a final pass, tells phones who passed, and takes one pass back for the host. */
export const roomHasPassFinal = (): boolean => remote.features.includes('passfinal');
/** The host takes one seat's pass back (in the round of passes `id`); false when the room can't, or isn't there. */
export const unpassSeat = (id: string, seatId: string): boolean => roomHasPassFinal() && !!link?.send({ t: 'unpass', id, seatId });
```

**`buzzer/src/room.ts`.**

- `cleanState` (`:2339`): `extra.pass = { id: x.pass.id, ...(x.pass.final === true ? { final: true as const } : {}) }`.
- `passView` (`:1709-1733`):
  - `const can = mine ? open && !ask.final : …` (the rest of the expression unchanged). `pass()` needs no change:
    `!can?.can` already refuses the take-back, and a first pass still has `can`.
  - Only for a phone whose page is 3 or more (`(p.page ?? 1) >= 3`), add to the returned object:
    `...(ask.final ? { final: true as const } : {})`, and, when any seat of `st.seats` has passed in this round, `n`,
    `of` and `who`. Build `who` from `st.seats` in order, skipping this phone's own seat: the seat's name, or with
    teams and a `by`, `` `${seat.name} (${x.by})` ``; cut to `PASS_WHO_MAX`. `n` counts only seats that are in
    `st.seats`.
  - Rewrite the doc comment's last clause: "…but one that passed can take it back then, unless the round's passes are
    final (PassAsk.final)."
- New `private unpass(id: string, seatId: string): void`, after `pass()`:

  ```ts
  const st = this.s.state;
  if (!st?.pass || st.pass.id !== id || this.s.passes?.id !== id || !this.s.passes.seats[seatId]) return;
  delete this.s.passes.seats[seatId];
  this.tellPasses();
  this.save();
  ```

  (`save()` sends every phone its new view, `:2013-2016`.) It works in any phase the round exists in, under ⬛ Cover
  too: it is the host's.
- `hostMessage` (`:598-627`): `case 'unpass':` with `typeof m.id === 'string' && typeof m.seatId === 'string'`, then
  `this.unpass(m.id, m.seatId)`.
- The comment at `:1646` ("no buzz until the pass is taken back") stays true.

**Every pair of versions.**

| App | Room | Phone page | What happens |
| --- | --- | --- | --- |
| new | new | 3 | Everything in this section. |
| new | new | 1 or 2 (open since before the deploy) | The rule is enforced: the room refuses the take-back and that page hides its button (`.gone`). It gets no `who`, `n`, `of` or `final`, so it shows no list, and its small line still reads "Take the pass back to buzz" until it reloads. The room cannot change an old page's words. |
| new | older | any | The room drops `final`: players can still take a pass back. Phones show no list. `unpassSeat` returns false: the menu line is greyed with why (4.7), and ⚖ Game rules shows the note (4.2). The stage's line and the plates' marks still work: they need only the host's `passes`. |
| older | new | 3 | No `final` is sent: take-back as today. Phones still list who passed (the list doesn't wait on the rule). |

The room and its phone page deploy together on a push to `main`, so a page older than its room is only a tab left open
across a deploy.

### 4.4 The phone page

**Words** (`buzzer/phone/lines.ts`). `PassNow` (`:96`) gains `final?: boolean; who?: string[]; n?: number; of?: number`.

- `passButton(p, team)`:
  - passed: unchanged ("Take back my pass" / "Take back the pass"; with a final pass the button is out of sight, so
    these never show);
  - not passed, `p.final`: **"Pass (final): I’m out of this one"** / teams **"Pass (final): our team is out"**;
  - otherwise unchanged.

  Both new labels are shorter than today's longest (37 characters), so the row holds.
- `passedLines(p, team, answering)`: the big line is unchanged. The small line, when nobody is answering and not
  everyone passed: `p.can` → "Take the pass back to buzz" (today's); else `p.final` → **"A pass is final: you’re out of
  this one"** (teams: **"A pass is final: your team is out of this one"**); else today's words. The everyone-passed
  branch is unchanged (it already keys on `p.can`, so a final pass reads "Everyone passed").
- New `passedWho(p, team): string`: `''` when `!p.n`. Else **"Passed 3 of 8: you, Bob, Cat"**: the count first, so a
  cut line still says it; this seat first when `p.passed` ("you", teams "your team"), then `p.who ?? []`; then
  `` ` +${N}` `` where `N = p.n - (p.passed ? 1 : 0) - (p.who?.length ?? 0)`, only when `N > 0` (the room's 24-name
  cap); without `of`, "Passed 3: …". Names are joined with ", ".

**Markup** (`buzzer/phone/index.html`). The first child of `.side.foot` (`:149`), before `#keys`:

```html
<!-- Who passed on the open clue, on every phone: one line, the count first ("Passed 3 of 8: you, Bob, Cat"). -->
<p id="pass-who" class="note" dir="auto" hidden></p>
```

**Style** (`buzzer/phone/style.css`).

- `#pass-who`: one line: `min-height: 20px; line-height: 20px; margin: 0; max-width: 100%; white-space: nowrap;
  overflow: hidden; overflow-wrap: normal; text-overflow: ellipsis;` (`overflow-wrap: normal` undoes `.note`'s
  `anywhere`, `:149-155`). `#pass-who.gone { visibility: hidden; }`, as `#pass.gone` (`:1087`).
- It keeps its room for as long as `#pass` is up, with or without names, so BUZZ! never moves when the first player
  passes. So `--pass-room` (`:877-879`) grows by the line and its gap in `.side.foot` (`gap: 8px`, `#s-buzz .side`,
  `:361-369`): 20 + 8 = 28px, so 90px to **118px**, and its comment says so ("its row and gap (58px), the who-passed
  line and its gap (28px), and the line over the question"). (On a touch phone `#keys` is not shown, so the new line's
  gap is the one before `#me`; the figure is to be confirmed by `pass.mjs`'s 360×640 no-scroll check and 4.11's BUZZ!
  box checks.)
- Being in `.side.foot`, it needs no grid area of its own in the side-by-side layout (`:958-990`): the foot grows and
  BUZZ! stays centred in its column.
- **This touches the same rules as the phone-layout section of this spec.** Whichever is built second measures again.

**Script** (`buzzer/phone/main.ts`).

- `renderPass` (`:2230-2246`): after the button, fill the line: `text` is `passedWho(p, team)` (or `''` with no `p`);
  `#pass-who`'s `hidden` follows the button's; class `gone` while `text` is empty; `textContent` and `title` are set
  to `text` only when they changed.
- The line that hides Pass under a box (`:1862`, `if (boxUp || ansUp) $('pass').hidden = true`) hides `#pass-who` too.
- `fitClue`'s `keep` list (`:1275-1284`): add `$('pass-who')` beside `$('keys'), $('me'), $('sheet')`.
- `drawKeys` (`:3211-3226`), after the `away` line, in this order: (1) `p.hidden`: "Press Space to buzz" (today's);
  (2) `view?.pass?.passed` and not `.gone`: "Press P to take back the pass" (today's); (3) `view?.pass?.passed` and
  `.gone`: plain text **"You passed on this one"** (teams, `!!view?.teams`: "Your team passed on this one"); (4) `.gone`:
  "Press Space to buzz"; (5) otherwise "Press Space to buzz · P to pass" (today's). Today case 3 reads "Press Space to
  buzz", though Space does nothing (`main.ts:911`); a final pass would make it the usual case.
- Screen readers: in the buzz screen's `say(sentences([...]))` (`:2160`), add after `...said` the line's text when it
  shows: `$('pass-who').hidden ? '' : ($('pass-who').textContent ?? '')` (`renderPass` has run just before, `:2156`), so
  `#live` reads it only when it changes. `#pass-who` has no live role of its own.
- No confirm step, and `PASS_WAIT_MS` (`:106`) is unchanged: the label says the pass is final, and the host can take
  one back.

### 4.5 The plates

- `src/lib/live.ts`, after `phones` (`:270-271`):

  ```ts
  /** Phone buzzers: the players (or teams) who passed on the open clue; their plates and the stage's line say so. */
  passed?: string[];
  ```

- `src/play/Play.svelte`, beside the `app.live.phones` effect (`:1118-1129`) and written the same way (`void app.live`,
  compare, then assign or delete): `app.live.passed` is `phones.passed`'s seat ids in the players' order. It is deleted
  when that list is empty, when `session.revealed`, or when the buzzers are closed and done (`buzz.phase === 'closed'
  && buzz.done`). `phones.passed` is already empty off an ordinary buzz-in clue (`passNow`, `phones.svelte.ts:218`).
- No change to sync: `Live` is posted whole (`pushLive`, `src/lib/sync.svelte.ts`), so the audience window, the
  scores-only window and the one-window stage all get it.
- `src/play/ScoreBar.svelte`:
  - new prop `passed: string[] = []`, doc: "Players who passed on the open clue (Live.passed): ⏭ in the 📱 mark's
    place.";
  - at the 📱 mark (`:340`, "Phone buzzer connected"): a passed player gets the pass mark **instead of** 📱, phone
    connected or not: a `<span class="phone passmark" data-plate-passed={p.id} role="img">` (the id as its value: a viewer's plate
    has no `data-player-id`, which is the host's only, `ScoreBar.svelte:279`) with `title` "Ann passed on this
    clue" and `aria-label` "Passed on this clue", holding "⏭ Pass" when `session.players.length <= 8` and "⏭" alone
    with more; else the 📱 span as it is;
  - CSS, after `.phone` (`:504-517`): `.phone.passmark { width: auto; min-width: 34px; padding: 0 9px; box-sizing:
    border-box; border-radius: 17px; color: #fff; font-weight: 700; white-space: nowrap; }`. It is absolutely placed
    at the plate's top-right like 📱, so the plate's box does not change. With 9 or more players it is the 34px circle
    with ⏭ alone, which fits beside the top-left `.leadtag` on the narrowest plate.
- All four `<ScoreBar>` uses pass `passed={live.passed}`: `AudienceView.svelte:1019`, `:1199`, `:1289` and
  `ScoresView.svelte:56`. In practice the mark is seen in the scores-only window, which shows plates during a clue. On
  the main stage the board's and the Final's plates are not up while an ordinary clue is open; the prop is passed
  there so the rule is one rule.

### 4.6 The stage's line while a clue is open

It uses the top band, in the place of "🔔 Buzzers open". RPG and board-game rounds' own clues (`own`) get none, as
`reopened` gets none (`AudienceView.svelte:465-468`).

**`src/play/stagewords.ts`.**

- `buzzersReopened` (`:69-74`) returns `{ id: string; out: boolean; passed?: true }[]`: `passed: true` is added **only**
  when `!out && (live.passed ?? []).includes(p.id)`, so the existing exact `toEqual([{ id: 'a', out: true }, { id: 'b',
  out: false }])` in `stagewords.test.ts:162-165` stays green. Nothing else changes; `[data-buzzers-open]` stays
  (`tests/e2e/remotebuzz.mjs:649` uses it).
- New, after it:

  ```ts
  /**
   * Who passed on the open clue, for the stage's line: the players who did (in their order), `of` how many players, and
   * `all` once every player still able to buzz has (as the panel's everyonePassed: goon.ts). null: nobody passed, or
   * not now (someone is answering, the answer is up, something is over the stage, a Daily Double, a partner clue, ✍).
   */
  export function passedLine(session: Session, live: Live): { ids: string[]; of: number; all: boolean } | null
  ```

  Guards, in order: the first line of `buzzersReopened`'s (`session.phase !== 'clue' || session.revealed || session.dd
  || session.partner || live.answers || live.overlay || live.cover`); then `b` missing, `b.phase` `'lobby'` or
  `'answering'`, `b.answering`, or `b.phase === 'closed' && b.done`; then `ids` empty. `ids` is `session.players`
  filtered by `live.passed`. `all` is `everyonePassed`'s test (`src/play/host/goon.ts:2452-2459`) on these values: some
  player passed and isn't in `b.lockedOut`, and every player passed or is in `b.lockedOut`.

**`src/play/AudienceView.svelte`.**

- `const passedNow = $derived(own ? null : passedLine(session, live))`, beside `reopened`; and `reopened`'s `flatMap`
  (`:466-467`) carries the flag through: `[{ p: byId[x.id], out: x.out, passed: !!x.passed }]`. With 8 or fewer passed,
  the line's chips come from `passedNow.ids.flatMap((id) => (byId[id] ? [byId[id]] : []))`.
- The pill (`:1398-1410`), in this order:
  1. `answering`: `AnsweringPlate`, unchanged. While someone answers, the stage does not list passes (the plates and
     the phones still do).
  2. `passedNow?.all`: `<div class="everyone passedline" data-passed-line="all">⏭ Everyone passed</div>`, no chips.
  3. `reopened`: today's "🔔 Buzzers open" with every player. A player with `passed` is a `<span class="who passed"
     title="Ann passed" style:background style:color>⏭ Ann</span>` (the same colour styles as the plain chip): dimmed
     (opacity 0.45), not struck through. A miss stays struck: the `{#each}` becomes `{#if out}…{:else if passed}…{:else}…`.
  4. `passedNow`: `<div class="everyone reopened passedline" data-passed-line>`. With 8 or fewer passed:
     `<span>⏭ Passed</span>` then a `.who` chip in the player's colour for each (the `.who` rules at `:2130-2139`, no
     dimming here). With more than 8: the words alone, **"⏭ Passed 12 of 20"**.
  5. `baseRound` and the rest, unchanged.

  The new pills take `in:fly={{ y: -60, duration: 250 }}`, as "Buzzers open" does.
- `band`'s `pill` (`:517-528`) gains `|| passedNow`. So the first pass moves the slide down by `PILL_BAND`, exactly as
  "Ann is answering" does today. The stage itself keeps its size.
- "🔔 Buzz now!" (`:1577-1581`): its pill is not drawn while the line is up, `{#if !reopened && !passedNow}`; the glow
  around the stage still shows. Both pills sit at the top centre.
- CSS, beside `.everyone .who.out` (`:2140-2144`): `.everyone .who.passed { opacity: 0.45; }`.

**One window.** The line and the marks are in the host's window too. They show names only, which the host panel
already prints there.

### 4.7 The host's last word: ↩ Take back Ann’s pass

**Where.** The player's right-click menu (`src/play/playermenu.ts`), which opens from their chip, plate, card or any
button of theirs. It works with Teams too, so it is a hook of its own, not part of `SeatPhone` (which Teams turns off,
`Play.svelte:5253-5254`).

- `PlayerMenuHost` (`playermenu.ts:27-67`) gains:

  ```ts
  /**
   * Phone buzzers, while someone has passed on the open clue: this player's pass. passed: they passed; why: the room
   * can't take it back now (in words: the line is greyed). Null: nobody has passed (no line).
   */
  pass?: (id: string) => { passed: boolean; why?: string; takeBack: () => void } | null;
  ```

- In `playerMenu` (`:89-207`), the line goes **after the moment's verbs and before their separator**, so it reads with
  ✔ Right / ✘ Wrong. It is in every player's menu while anyone has passed, greyed for one it doesn't fit (the file's
  own rule, in its header comment):
  - label: `↩ Take back ${p.name}’s pass`;
  - enabled hint: "They can buzz again on this clue (and pass again)";
  - not passed: disabled, hint `${p.name} hasn’t passed on this clue`;
  - `why` set: disabled, hint `why`.

  When there are no verbs, the line and one separator still come before Select. The file's header comment (`:1-10`,
  "One order everywhere: this moment's verbs…") gains "then ↩ Take back their pass while anyone has passed on the open
  clue (not an undoable step, as their phone's seat lines aren't)", since it says "Every change is one undoable step".
- `src/play/Play.svelte`: `seatPass(id)`, beside `seatPhone` (`:5253`), given to `playerMenu` as `pass: seatPass`
  (`:5154-5174`):
  - null when `!passNow || !passed.length` (Play's own `passNow` and `passed`, `:2708-2709`), and when
    `session.revealed` or `buzz.phase === 'closed' && buzz.done` (the same as `Live.passed`, 4.5: `passAsk` itself
    doesn't check either, so the room's passes outlive a right answer and the answer shown);
  - `passed`: `passed.some((x) => x.seatId === id)`;
  - `why`: "The buzzer room isn’t reachable right now" when `remote.status !== 'online'`; else, when
    `!roomHasPassFinal()`, "This buzzer server is older: pick them by hand (their number) to let them answer, or ↺
    Reset buzzers (0) for everyone";
  - `takeBack`: when `unpassSeat(passNow.id, id)` is true, a toast, **"↩ Ann can buzz again"**.
- It is **not** a 📜 Log step and Ctrl+Z does not undo it, as 📱 Free seat and ↩ Let back are not: the pass lives in the
  room, and the player can pass again.

**What follows by itself.** The room sends the new `passes` list, so the chip un-fades, "Passed N of M" recounts,
"Everyone passed" goes, the plate's mark and the stage's line follow `Live.passed`, and every phone's line recounts. A
countdown that stopped because everyone passed (`Play.svelte:3753-3780`) stays stopped: T starts it again.

**What stays.** Picking a passed player by hand still drops their pass and has them answer. ↺ Reset (0) still starts
the passes over for everyone, and its Undo still brings them back, final or not. A wrong answer still keeps the
others' passes.

### 4.8 Teams

- The rule is the team's: with a final pass nobody on the team can take it back, whoever tapped.
- Phones: the list names the team and who passed for it, "Red (Zoe)"; a phone on a team that passed reads "your team".
- The stage and the plates show the team (its plate, its chip): the team's name only.
- The host's line reads "↩ Take back Red’s pass" (the team's name, as the menu's heading).

### 4.9 Older saves, older rooms, older pages

- **A game saved before this** has no `passFinal`: its players take a pass back, as today. Its host can tick the rule
  in ⚖ Game rules, in the editor or live.
- **A show resumed mid-game** keeps what its game has.
- **Older room, older page, older app:** the table in 4.3.
- **Mis-taps** under a final pass are the reason for "(final)" on the button and for the host's ↩ Take back.

### 4.10 Words, in one place

| Where | Words |
| --- | --- |
| ⚖ Game rules › Turns | 📱 A pass is final (no taking it back) |
| Its note on an older room | ⚠ This buzzer server is older: players can still take a pass back (it needs updating) |
| 📜 Log step | ⚖ A pass is final: on / off |
| Editor history | Rule: A pass is final on / off |
| ⚖ Game rules' gist | Passes are final |
| Phone, Pass (final) | Pass (final): I’m out of this one · Pass (final): our team is out |
| Phone, passed and final | A pass is final: you’re out of this one · A pass is final: your team is out of this one |
| Phone, who passed | Passed 3 of 8: you, Bob, Cat · Passed 30 of 40: your team, Red (Zoe), … +5 |
| Phone, key hint, passed and no button | You passed on this one · Your team passed on this one |
| Plate | ⏭ Pass (8 players or fewer) · ⏭ (more); tip "Ann passed on this clue" |
| Stage | ⏭ Passed [Ann] [Bob] · ⏭ Passed 12 of 20 · ⏭ Everyone passed · in "🔔 Buzzers open": ⏭ Ann, dimmed |
| Player's menu | ↩ Take back Ann’s pass |
| Its toast | ↩ Ann can buzz again |

### 4.11 Tests

**Stay green untouched, and why.** The room's existing pass tests join without a `page` (read as 1), so their exact
`view.pass` objects are unchanged. `src/lib/buzz.test.ts`'s `{ id }` assertions (`:473-530`) use the test game, which
has no `passFinal`. `tests/e2e/pass.mjs` opens a game file written without `passFinal`: it is an older save and keeps
take-back throughout. If one of these breaks, the build is wrong, not the test.

**Unit.**

- `src/lib/migrate.test.ts`, beside the `questionOnAnswer` case (`:1150`): `newGame().settings.passFinal` is `true`; a
  new game keeps it through `migrateGame`; a save without the key has none after migrate; `false`, `1` and `'yes'` are
  dropped.
- `src/lib/recent.test.ts`, beside the blank-game-saved-before-the-setting case (`:94-102`): a blank game as it loads
  from a save without `passFinal` (`JSON.parse(JSON.stringify(newGame()))`, the key deleted) is not work, and neither is
  `newGame()` with it. Without the `workSettings` change the first fails.
- `src/lib/buzz.test.ts`: `passAsk` with `settings.passFinal = true` gives `{ id, final: true }`, and `hostState(…).pass`
  carries it; `ROOM_FEATURES` contains `'passfinal'` (`:2464`).
- `src/lib/rules.test.ts`: the gist says "Passes are final" only with `phones` and the rule on.
- `src/lib/historylabel.test.ts`: "Rule: A pass is final on" and "…off" (the key removed).
- `src/play/stagewords.test.ts` (beside `:153-178`): `buzzersReopened`'s `passed: true` (never on a seat that is out,
  and no `passed` key at all on one that didn't pass, so the old exact assertion holds);
  `passedLine`: null with nobody passed, under each guard, while answering and once done; `ids` in the players' order;
  `all` with one passed and the rest locked out; not `all` when nobody passed.
- `src/play/playermenu.test.ts`: no line when `pass` returns null; the line after the verbs, enabled for one who
  passed; greyed with "hasn’t passed" and with `why`; the team's name in the label.
- `buzzer/phone/lines.test.ts` (`:141-166`): the two final labels; the final small lines (solo, team); `passedWho`:
  empty with no `n`, "you" first, "your team", without `of`, and " +N".
- `buzzer/src/room.test.ts`, in `describe('passes')` (`:4040`):
  - the feature lists (`:191`, `:199`) gain `'passfinal'`;
  - `cleanState` keeps `final` only as `true` (beside `:4170`);
  - a final pass: the seat's view has no `can`, a `pass` with `on: false` changes nothing, the host hears no new list;
  - `final` leaving the state mid-round gives `can` back with the pass kept; coming in mid-round takes it away;
  - a page-3 phone gets `final`, and `who`, `n`, `of` once anyone passed (the other seats only in `who`, seat order,
    own seat counted in `n`); a phone with no page or page 2 gets none of the four, and still can't take a final pass
    back (**old page, new room**);
  - a host that sends no `final` (**old host, new room**): take-back works, and page-3 phones still get `who`;
  - teams: `who` reads "Red (Zoe)"; a teammate can't take a final pass back;
  - the 24-name cap, with `n` still the full count;
  - `unpass`: removes the pass under `final` and without it, the host hears the list, the phone has `can` again and
    its buzz is taken; a wrong round id, a seat that hasn't passed and a malformed message do nothing;
  - the comment at `:4051` becomes "(The others' phones aren't told on a page from before.)".

**E2E.** A new file, `tests/e2e/passfinal.mjs` (`// @ts-check`, written as `pass.mjs` is: `helpers.mjs` only,
`startBuzzer()`, a game file with `"passFinal": true`), added beside `pass` in shard 5 of `scripts/e2e-shard.mjs:44`.
Phones as in `pass.mjs`: Ann 390×844, Bob 360×640, Cat a desktop window.

1. *The rule and the phones.* ⚖ Game rules shows `[data-pass-final]` ticked. Each Pass reads "Pass (final): I’m out of
   this one". `#pass-who` is in place and empty; BUZZ!'s box is recorded on Bob's phone and on Cat's. Ann passes: her
   button is out of sight, her small line reads "A pass is final: you’re out of this one", her phone reads "Passed 1 of
   3: you", Bob's and Cat's "Passed 1 of 3: Ann". BUZZ!'s box on Bob's and Cat's is the same as before, and nothing
   scrolls at 360×640. Cat passes with P: her key hint reads "You passed on this one".
2. *The stage and the plates.* The stage shows `[data-passed-line]` with Ann's and Cat's chips; the stage's own box is
   unchanged. The scores-only window is a second page in the host's browser context at the app's URL with
   `#audience-scores`, opened before the clue (as `tests/e2e/channel.mjs:37` does): there `[data-plate-passed="<Ann's id>"]` shows (and
   only Ann's and Cat's), and the box of `[data-plate-passed]`'s plate is the same as before she passed. Bob passes: "⏭ Everyone passed" on the stage, "Everyone passed" on the phones.
3. *The host's last word.* Right-click Ann's chip: "↩ Take back Ann’s pass" is enabled. Click it: the toast, her Pass
   is back, her chip un-fades, every list reads "Passed 2 of 3", "Everyone passed" is gone, and her buzz is taken.
   After ↺ Reset and one pass by Bob, Ann's menu has the line greyed ("Ann hasn’t passed on this clue").
4. *Live.* Untick the rule mid-clue in ⚖ Rules: a passed phone reads "Take back my pass", and it works. Ctrl+Z on the
   host: final again. ↺ Reset (0) clears the passes; Ctrl+Z brings them back, still final.
5. *A new game.* New in the editor: ⚖ Game rules… shows the tick on. `pass.mjs`'s own game file, opened, shows it off.

`pass.mjs` gains one check in section 1, without the rule: Bob's phone reads "Passed 1 of 3: Ann" after Ann passes,
and its header comment says so.

### 4.12 Docs

- `docs/SPEC.md`: the *Pass* paragraph (`:2077-2097`; `:2098` on is **Your result**): the rule and where it is set, new games only, the phone's
  words, the who-passed line on every phone, the host's ↩ Take back, and "an older room drops `final`". The stage's
  pills (near `:2885`, "🔔 Buzzers open"): "⏭ Passed" and "⏭ Everyone passed", and that they move the slide as the
  others do. The plates' marks: ⏭ in the 📱 mark's place. The ⚖ Game rules list (near `:488`): the tick.
- `docs/hosting.md:685-691`: the Pass paragraph, in the host's words.
- `buzzer/README.md`: **Passes** (`:86-94`) and the versions list (`:207-210`): `'passfinal'`, `PassAsk.final`,
  `PhonePass.final / who / n / of`, host → room `unpass`, and page 3.
- `docs/buzzer-server.md`, "Phone pages and versions" (`:68`): one more example of a feature that waits on a deploy.
- `docs/development.md` needs nothing.

### 4.13 CHANGELOG lines (under `## Unreleased`)

```markdown
### Added

- Phone buzzers: **a pass can be final**. A new rule in ⚖ Game rules, "📱 A pass is final (no taking it back)", ticked
  in every new game: a player who taps Pass is out of that clue, and the button says so ("Pass (final): I’m out of this
  one"). Games you already saved keep the take-back until you tick it. You can change it live, and Ctrl+Z takes that
  back.
- Phone buzzers: **everyone sees who passed**. Every phone has a line under Pass ("Passed 3 of 8: you, Bob, Cat"), the
  stage says "⏭ Passed" with their names while the clue is open (and "⏭ Everyone passed"), and a passed player's plate
  wears ⏭ in the scores window.
- Phone buzzers: **↩ Take back Ann’s pass** on a player's right-click menu, for the host, whether passes are final or
  not: their phone can buzz again.

### Changed

- The buzzer server needs this update for the three lines above: on an older one players can still take a pass back,
  phones don't list who passed, and ↩ Take back is greyed (⚖ Game rules says so).

### Fixed

- A phone with a keyboard no longer says "Press Space to buzz" after its player passed and Pass can't be pressed.
```

### 4.14 Build order

Each step is one commit that leaves `npm run check`, `npm test`, `(cd buzzer && npm run check)`, `npm run check:e2e`
and `npm run format:check` green. Step 1 changes nothing a player sees on a deployed room (no app sends `final` or
`unpass` yet, and no page says 3); step 2 does (see its last line).

1. **Protocol and room.** `buzzproto.ts` (`PassAsk.final`, the `PhonePass` fields, `PASS_WHO_MAX`, `HostMsg` 'unpass',
   `'passfinal'`); `room.ts` (`cleanState`, `passView` with the fields gated on page 3, `unpass`, `hostMessage`);
   `room.test.ts`; the feature assertion in `buzz.test.ts`. `PHONE_PAGE` stays 2: no page reads the fields yet.
2. **Model.** `passFinal` in `GameSettings`, `newGame`, `migrateGame`, `recent.ts`, `testgame.ts`; `passAsk` sends
   `final`; `migrate.test.ts`, `recent.test.ts`, `buzz.test.ts`. Run `pass.mjs` and `smoke.mjs` after `npm run build`.
   From here a new game's pass is final on a new room (the phone's old words until step 4, so push 2 to 4 together).
3. **The tick.** `GameRules.svelte` (`editor`, `passNote`, the tick), `GameRulesLink.svelte`, `Play.svelte`'s two uses
   and the note, `pregame.svelte.ts` `RULES`, `historylabel.ts`, `rulesgist.ts`, `remote.svelte.ts`
   (`roomHasPassFinal`); their unit tests.
4. **Phone page.** `lines.ts`, `index.html`, `style.css`, `main.ts`; `PHONE_PAGE = 3` in this commit and no earlier;
   `lines.test.ts`. `--pass-room` grows in **every** game with phones (Pass is up on every ordinary clue), and about
   twenty e2e files measure the buzz screen, so run every file with a buzzer room, in the background:
   `node scripts/e2e-shard.mjs buzzer --jobs 3 --quiet`.
5. **Plates and the stage.** `live.ts`, `Play.svelte`'s effect, `ScoreBar.svelte`, `ScoresView.svelte`,
   `stagewords.ts`, `AudienceView.svelte`; `stagewords.test.ts`. Run `remotebuzz.mjs` and `pass.mjs`.
6. **The host's take-back.** `remote.svelte.ts` (`unpassSeat`), `playermenu.ts`, `Play.svelte` (`seatPass`);
   `playermenu.test.ts`.
7. **E2E and docs.** `tests/e2e/passfinal.mjs`, its name in `scripts/e2e-shard.mjs` (`node scripts/e2e-shard.mjs
   --check`), the check added to `pass.mjs`, the docs of 4.12, the changelog lines of 4.13. Then `npm run gate` in the
   background.

Every push is a release, so steps 2 to 6 go out in one push: a pass that is final without the host's take-back, or
without the button saying so, is not to be released.

### Calls made (owner may veto)

1. **The tick is in ⚖ Game rules › Turns, and shows in the editor even with phone buzzers off.** The owner wants it set
   in the editor, and buzzer mode is only switched on before the game; a rule that is on by default should be visible
   where rules are made. On ▶ Play it shows only with phone buzzers on, as "Open the buzzers" does. Not in ▸ Buzzer
   options: those are the room's setup, this is a rule of play, and ⚖ Rules is what opens mid-game.
2. **Game-wide only**, not per round or per clue. A clue already has 🚫 No Pass. A round's own rule can be added later
   in `ROUND_RULES` without changing this.
3. **The stage's line gives way to "Ann is answering".** One band, one pill. While someone answers, who passed is on
   the plates (scores window) and on every phone, and the line returns when the buzzers open again.
4. **The line moves the slide down on the first pass**, as "Ann is answering" and "🔔 Buzzers open" do. Keeping the band
   free on every clue with phones would shrink every slide for a line most clues never show.
5. **More than 8 passed: the stage says "⏭ Passed 12 of 20" without names.** Twenty chips in one pill can't be read. The
   phones and the host panel still name everyone.
6. **⏭ is the mark for a pass.** It is already the app's glyph for passing ("⏭ Ann passes"). 🚫 is taken by No Pass.
7. **The plate's mark replaces 📱 for a passed player.** It is the only slot free on a narrow plate, and a player who
   passed from their phone plainly has one.
8. **On the phone the line's room is kept for the whole clue**, so BUZZ! never moves under a finger; BUZZ! is about
   28px smaller on short phones while Pass is up, in every game with phones (the line's room doesn't wait on the rule). One cut line, no wrap, no tap to open the list.
9. **The host's take-back is not an undo step**, as Free seat and Let back are not. The player can pass again, and the
   host can take it back again.
10. **The host's line shows in every player's menu only while someone has passed**, greyed for those who haven't. It
    keeps the menu short on the many clues where nobody passes, and keeps the menu's rule that one moment has one list.
11. **`PHONE_PAGE` goes to 3**, though the new fields only add to what a page gets. It is the repo's written rule, and
    it leaves every existing room test's exact `view.pass` unchanged.
12. **Unticking mid-clue gives passed players their take-back at once; ticking takes it away at once.** The host has
    the last word live, and the round of passes is not restarted for it.
13. **The gist says "Passes are final" when the rule is on**, not "can be taken back" when off: a new game has it on,
    and that is what a host scanning the closed fold needs to know before the show.
14. **The phone's who-passed list does not wait on the rule or on the app**: a new room tells page-3 phones even for
    an older app. The owner asked for it "regardless of the rule".

---

## 5. Buzzer page: side by side on a computer and on a tablet on its side

**The request.** On a computer or a screen on its side, use the space better: the buzzer on one side, the rest (the
question, its answer, cards, the boxes) on the other. Small things that don't get in the way may stay on the buzzer's
side.

**In short.** The phone page already has this layout, for landscape phones and for laptop windows up to 900px tall.
This section widens *when* it applies (any window at least 4:3, at any height, touch or mouse; and a mouse window wider
than tall from 900px wide), gives it more room on a big window, and, where the window is 820px tall or more, puts Pass
and the "Press Space to buzz" hint under the buzzer. It is a stylesheet change (`buzzer/phone/style.css`) and one
two-line fix in `buzzer/phone/main.ts`. No change to `index.html`, the room, the protocol, `PHONE_PAGE`, the app or any
saved field.

Code read in `main` at `0d89e06c`. Every line number comes with the rule's selector or the words on the line: **find the
place by those**, not by the number. Unlike most of this spec, the CSS here **was run**: a copy of the stylesheet with
these rules was injected into the real phone page (a local `wrangler dev` room, a fake host, headless Chromium 1234 with
the tests' fonts) and measured at 12 desktop and 6 touch sizes in 6 states. The files:

- the prototype stylesheet: `(scratch, not in the repository) proto6.css`;
- its numbers: `(scratch, not in the repository) proto6.txt`;
- the same sizes without 5.7's block, to compare BUZZ!'s place:
  `(scratch, not in the repository) s5/p3.txt`;
- the boxes, wagers and choices, measured with 5.3 to 5.5 alone:
  `(scratch, not in the repository) proto3.txt`;
- today's page: `(scratch, not in the repository) base.txt`.

Not run: the `main.ts` fix (5.8), the ＋ Pick any color sheet's width cap (5.5) and the e2e files.

Shorthand below: **FINE** = `(hover: hover) and (pointer: fine)` (a mouse). Write it out in the CSS.

### 5.1 Today

- The buzz screen is one section, `#s-buzz` (`buzzer/phone/index.html:87`), whose children are, in order: `.side`
  (`#clue-cap`, `#clue`, `#clue-more`, `#clue-answer`, `#card-status`, `#host-note`), `#cards`, `#wager-form`,
  `#answer-form`, `#buzz`, `#pass`, `.side.foot` (`#keys`, `#me`, `#sheet`, `#color-btn`, `#colors`, `#colors-note`,
  `#leave`, `#leave-ask`), then the two sheets (`#sheet-box`, `#any`, both `position: fixed`).
- **Stacked** (the default): a centred column 560px wide (`section`, `style.css:131-141`; `#s-buzz`, `:351-356`).
- **Side by side**: a two-column grid under one media query written three times (`style.css:958`, `:1312`, `:1655`):
  `(min-aspect-ratio: 4/3) and (max-height: 600px), (min-aspect-ratio: 4/3) and (max-height: 900px) and FINE`.
  Left: `.side`, Pass in a row of its own, the foot. Right, all rows: BUZZ! (`--bw: max(150px, min(100dvh - 100px,
  50vw, 520px))`, `:986`), or the wager / answer box (420px, `:1317-1324`), or cards in the buzzer's place (520px,
  `:1671-1678`). Cards with BUZZ! or a box up go under the question, BUZZ! sticky at the screen's middle (`:1685-1726`).
- Desktop extras (`:1859-1874`, mouse, up to 900px tall): `max-width: 1100px`, the question up to 26px, 32px links. A
  cards row that takes the spare height from 601 to 900px tall (`:1732-1736`). ＋ Pick any color moves to the left
  only up to 600px tall (`:760-792`).
- `main.ts` never tests a media query for this: it reads `getComputedStyle(sec).display === 'grid'`
  (`clueRoom`, `main.ts:1251`; `fitClue`, `:1378`, `:1431`; the red line, `:2997`).

**What is wrong** (measured, `base.txt`):

- A window over 900px tall stacks: at 1600×1000 and 1920×1080 a long question with Pass scrolls 73 and 95px with
  "Not you?" off screen; a card under BUZZ! scrolls over 300px.
- A touch tablet on its side never goes side by side (the 600px cap): at 1024×768 the idle screen scrolls 50px, a long
  question 97px, a card 432px, 🎨 162px.
- A mouse window between square and 4:3 stacks and scrolls (1280×1000: 73px).
- Where it is side by side already, the 1100px cap leaves the question 436px wide at 1280×720.

The cause is only the media conditions. The grid itself handles every state.

### 5.2 What changes, in one table

| Window | Today | After |
| --- | --- | --- |
| Upright phone or tablet (taller than wide), any pointer | stacked | **the same** |
| Landscape phone, 4:3 or wider, up to 600px tall | side by side | **the same, to the pixel** |
| Touch tablet on its side, 4:3 or wider, over 600px tall (1024×768, 1180×820, 1280×800) | stacked, scrolls | side by side, roomy (5.4) |
| Mouse window 4:3 or wider, up to 900px tall | side by side, 1100px | side by side, 1280px (5.4) |
| Mouse window 4:3 or wider, over 900px tall (1920×1080) | stacked | side by side, roomy |
| Mouse window wider than tall, 900px wide or more, not 4:3 (1280×1000, 1000×800) | stacked | side by side, roomy |
| Mouse window taller than wide (700×1000), or under 900px wide and not 4:3 | stacked | **the same** |
| Any side-by-side window 820px tall or more | | Pass and the key hint under the buzzer (5.7) |

The buzzer stays on the **right**, as on a landscape phone today, and stays `520px` at most (5.6).

### 5.3 When it is side by side

Replace the query at `style.css:958`, `:1312` and `:1655` (the same text three times) with:

```css
@media (min-aspect-ratio: 4/3), (min-aspect-ratio: 1/1) and (min-width: 900px) and (hover: hover) and (pointer: fine) {
```

- First clause: any window at least 4:3, at any height, touch or mouse.
- Second clause, mouse only on purpose: an upright tablet whose on-screen keyboard is up can be a little wider than
  tall, and must not flip. That is the reason the comment at `:953-957` gives for the shape test; keep it.
- Nothing inside the three blocks changes here (5.7 moves one line in the first).

Rewrite the comment at `:953-957` to:

```css
/*
 * A screen on its side: the button on the right, the question, the name and the score beside it. By the screen's
 * shape, not "orientation": a portrait phone with its keyboard up can be a little wider than tall, and stays as it is.
 * Any screen at least 4:3, whatever its height (a phone, a tablet, a computer's window); with a mouse, also a window
 * wider than tall from 900px wide (never a touch screen there: an upright tablet's keyboard makes it that shape).
 */
```

In the comment at `:935-938` ("Desktop, a window not wide enough for side by side…") change "a window not wide enough
for side by side" to "a window taller than wide, or under 900px wide and not 4:3 (one above the other)". Its rules stay.

### 5.4 Roomy windows

Replace the block at `style.css:1859-1874` (its comment at `:1854-1858` too) with these two, in this order, in the same
place (they must stay after the `:958` block, whose padding, gap and question size they override):

```css
/*
 * Side by side with room (a computer's window; a tablet on its side): no wider than the eye takes in at once, with room
 * for the lit buzzer's glow, and on a very tall monitor no taller than about 1000px, in the middle (the name and score
 * don't sink to the bottom). The height is kept with padding, not max-height: the question's room (main.ts clueRoom)
 * takes the section's padding off already. A small window (a laptop's at 200% zoom) keeps narrower margins and a
 * smaller question, so it fits without scrolling.
 */
@media (min-aspect-ratio: 4/3) and (min-height: 601px), (min-aspect-ratio: 4/3) and (hover: hover) and (pointer: fine), (min-aspect-ratio: 1/1) and (min-width: 900px) and (hover: hover) and (pointer: fine) {
  #s-buzz {
    --px: clamp(16px, 5vw, 48px);
    max-width: 1280px;
    padding: max(clamp(8px, 1.7vh, 12px), calc((100dvh - 1000px) / 2)) var(--px);
    gap: 8px clamp(20px, 5vw, 48px);
  }
  #clue {
    font-size: clamp(15px, 3.4vh, 30px);
  }
}
/* With a mouse: the name's lines closer and shorter links (a mouse needs less than a finger). A tablet keeps 40px. */
@media (min-aspect-ratio: 4/3) and (hover: hover) and (pointer: fine), (min-aspect-ratio: 1/1) and (min-width: 900px) and (hover: hover) and (pointer: fine) {
  #s-buzz .side.foot {
    gap: clamp(4px, 1.1vh, 8px);
  }
  #s-buzz .link {
    min-height: 32px;
  }
}
```

- **Who gets the first block:** every mouse window that is side by side (as today, at any height now), and a touch
  screen on its side over 600px tall. A landscape phone (touch, 600px tall or less) gets neither block: it keeps
  `max-width: none`, `padding: 8px 16px`, `gap: 8px 20px` and the 20px question from the `:958` block.
- **Width:** 1280px, was 1100. The question's column is 616px beside BUZZ! at 1280×720 and up (was 436), 716px beside
  a box.
- **Height:** `calc((100dvh - 1000px) / 2)` is negative up to 1000px tall, so the padding is today's
  `clamp(8px, 1.7vh, 12px)` there; at 1080 it is 40px, at 1440 it is 220px. Measured at 2560×1440: the foot ends at
  1220, BUZZ! in the middle.
- **Question:** up to 30px, was 26: the same as today up to 765px tall, 27.2px at 800, 30px from 883.
- `--px` is new: the side padding by name, for 5.7.
- (The prototype file writes the links' rule another way: the foot's gap and the 32px links in the first block, and a
  `not all and …` block putting touch links back to 40px; write it as above. The one difference: there a touch tablet
  got the foot's `clamp(4px, 1.1vh, 8px)` gap too, here it keeps 8px. The two are the same from 728px tall, so at every
  touch size measured (768px tall and up); a touch window 601 to 727px tall has a foot up to 8px taller than the
  prototype's, not measured.)

### 5.5 The cards row, and ＋ Pick any color

**Cards row.** The query at `style.css:1732` becomes:

```css
@media (min-aspect-ratio: 4/3) and (min-height: 601px), (min-aspect-ratio: 1/1) and (min-width: 900px) and (min-height: 601px) and (hover: hover) and (pointer: fine) {
```

Its rule stays. `min-height: 601px` is in the second clause on purpose: a 900×450 mouse window matches the rest of it
and must keep the phone's rows. In its comment (`:1728-1731`) change "A taller computer window" to "A taller window (a
computer's, a tablet on its side)".

**＋ Pick any color.** Today the sheet is centred at the bottom on anything bigger than a landscape phone; with the
buzzer on the right it would cover the buzzer's left half, and the buzzer is what shows the colour as it moves. Add,
right after the landscape-phone block that ends at `style.css:792`, under the same query as the cards row:

```css
/*
 * A bigger screen on its side: the sheet at the left too, under the question's column, the whole buzzer in sight. (No
 * wider than the room left of the buzzer, less 16px: a window under about 1000px wide has less than 440px there.)
 */
@media (min-aspect-ratio: 4/3) and (min-height: 601px), (min-aspect-ratio: 1/1) and (min-width: 900px) and (min-height: 601px) and (hover: hover) and (pointer: fine) {
  #any {
    left: max(0px, calc((100vw - 1280px) / 2));
    transform: none;
    width: min(100%, 440px, max(320px, min(100vw, 1280px) - var(--px) - var(--bw) - 16px));
    border-radius: 0 18px 0 0;
  }
}
```

It reads `--px` (5.4's first block, which every window here gets) and `--bw`, so the `--bw` line moves to `#s-buzz` in
this step, not in 5.7's (5.7, step 1: `#any` is inside `#s-buzz` and inherits both).

Measured (without the `width` line, which changes none of these sizes: the room there is 448px or more): the sheet's
right edge at 440 against the buzzer's left at 712 (1280×720) and 464 (1024×768); 760 against 1032 at 1920×1080. **Not
measured, worked out:** without the `width` line a narrower window would have the 440px sheet over the buzzer's left
edge (900×820 mouse: the buzzer's left at 405, 35px under the sheet; an 801×601 window, 4:3: 80px). With it the sheet
is 389px at 900×820 and 345px at 801×601, its right edge at least 0.5px left of the buzzer's (a side-by-side window over
600px tall can't be narrower than 801px). The one-column sheet is laid out for a 320px phone already. Its one-column
shape (`:639-658`) stays; the two-column shape is the landscape phone's only.
**Your sheet** (`#sheet-box`) is unchanged: a centred modal sheet, shut while the buzzers are open anyway.

### 5.6 The buzzer's size

`--bw` keeps its value, `max(150px, min(calc(100dvh - 100px), 50vw, 520px))`: 520px from 1280×720 up, 512 at 1024×768,
500 at 1000×800, 450 at 900×820. The room a bigger window adds goes to the question, cards and boxes. (520 is plenty
for a mouse or Space; its words are capped at 60px, `style.css:946`; and its 60px glow needs the 48px side padding.)

### 5.7 Pass and the key hint, under the buzzer when the window is 820px tall or more

**Can it be done without BUZZ! moving? Yes**, with no change to `index.html`. BUZZ! is centred over all the rows of its
column (`align-self: center`, `:988`) or sticky at the screen's middle with cards (`:1722-1726`). So Pass and the hint
are placed *from BUZZ!'s own middle*, by its own `--bw`, and take no part in sizing anything:

- **Pass** is a grid item already. It moves to the `buzz` area, centred there like BUZZ!, and is shifted down by half
  the button plus 18px with `translate` (which changes no layout). With cards under the question, where BUZZ! is
  sticky, Pass is sticky under it by the same sum.
- **The hint** (`#keys`) is inside the foot, which stays on the left. It is taken out of the flow: `position: absolute`
  from the section's middle (the same middle BUZZ! is centred on), or `position: fixed` from the screen's middle with
  cards (the same middle sticky BUZZ! holds). The foot is one line shorter for it, which the question's column gains.
- **Order under the buzzer:** BUZZ!, 18px, Pass (44px), 8px, the hint. That is the stacked layout's order. With no Pass
  on the clue (and between clues) the hint sits 18px under BUZZ!; it moves down as a clue with Pass comes, and back up
  as it ends. During one it stays (Pass keeps its room while it's `.gone`, `:1087`), except under the host's ⬛ Cover
  (Be right back): `renderPass` is not `up` while paused (`main.ts:2156`), so Pass is `hidden` and the hint rises 52px
  until the cover is lifted. BUZZ! doesn't move either way (it is placed with no regard to Pass or the hint).
- **Why 820px:** under a 520px button, 18 + 44 + 8 + 22 = 92px must fit in half of what the button leaves:
  (H − 65 header − 24 padding − 520) / 2, which is 105px at 820 and 95.5px at 801. 820 leaves 13px to spare (the hint
  is a little taller while it says "Space goes to another window: click here first", at 16px). Under 820 (a laptop's
  window: 1280×720, 1366×768, 1280×800) **Pass and the hint stay on the left, as today**: there is no room under a
  520px button, and shrinking the button to make some would move it.
- A touch tablet has no hint (`.desk`, `:1741`); its Pass goes under the buzzer the same way (1180×820, 1366×1024).
- Both are only ever drawn with BUZZ! drawn: `renderPass` is `up` only while `!b.hidden` (`main.ts:2156`), a box hides
  Pass (`:1862`), and `keyHint(fine.matches && !b.hidden)` (`:1815`). So neither can land on a box or on cards in the
  buzzer's place.

**CSS, step 1: `--bw` on the section** (done with 5.5, in build step 1, as `#any` reads it too). In the `:958` block,
move the `--bw` line from `#buzz` (`:986`) to the top of `#s-buzz` (`:959`), unchanged, so Pass, the hint and `#any`
can read it. `#buzz` keeps `grid-area: buzz; width: var(--bw); align-self: center;`, and the sticky rule at `:1725`
still reads it (it inherits). Leave that rule as it is.

**CSS, step 2: one new block**, right after the two blocks of 5.4 (it reads `--px` from the first, and must come after
the `:958` block, whose `#pass` rule it overrides at the same specificity; the `:1655` block sets nothing on `#pass`):

```css
/*
 * A tall window, side by side: Pass and the key hint under the buzzer, where they are one above the other, and the
 * question's column that much taller. Placed from the buzzer's own middle and size (--bw), out of the rows' way, so
 * BUZZ! is where it would be without them: in the middle of its column, or (cards under the question) of the screen.
 * From 820px tall: under a 520px button that leaves the 92px they need (18 + Pass's 44 + 8 + the hint's line). The hint
 * is 18px under BUZZ! on a clue with no Pass, and under Pass's place while a clue has one (--under).
 */
@media (min-aspect-ratio: 4/3) and (min-height: 820px), (min-aspect-ratio: 1/1) and (min-width: 900px) and (min-height: 820px) and (hover: hover) and (pointer: fine) {
  #s-buzz {
    position: relative;
    --under: 18px;
    /* (The screen's middle under the header, as the sticky BUZZ!'s: 32px is half the header.) */
    --mid: calc(50dvh + 32px + (env(safe-area-inset-top) - env(safe-area-inset-bottom)) / 2);
  }
  #s-buzz:has(#pass:not([hidden])) {
    --under: 70px;
  }
  /* (The hint is placed from the section, not the foot. The foot is a grid item: its z-index holds without this.) */
  #s-buzz .side.foot {
    position: static;
  }
  #pass {
    grid-area: buzz;
    align-self: center;
    z-index: 1;
    translate: 0 calc(50% + var(--bw) / 2 + 18px);
  }
  #s-buzz.cards-aside #pass {
    align-self: start;
    position: sticky;
    top: calc(var(--mid) + var(--bw) / 2 + 18px);
    translate: none;
  }
  #keys {
    position: absolute;
    top: calc(50% + var(--bw) / 2 + var(--under));
    right: calc(var(--px) + var(--bw) / 2);
    translate: 50% 0;
    width: max-content;
    max-width: var(--bw);
  }
  #s-buzz.cards-aside #keys {
    position: fixed;
    top: calc(var(--mid) + var(--bw) / 2 + var(--under));
    right: calc(max(0px, (100% - env(safe-area-inset-left) - env(safe-area-inset-right) - 1280px) / 2) + env(safe-area-inset-right) + var(--px) + var(--bw) / 2);
  }
}
```

Notes for whoever types it in:

- `translate` is the property of its own (not `transform`): BUZZ!'s pulse and `.pressed` use `transform`, and nothing
  on `#pass` or `#keys` does. The page already needs `:has()`, `dvh` and container queries (`:877`, `:849`, `:942`),
  which are newer.
- `#pass` keeps `justify-self: center` from the `:958` block, so it is centred under the buzzer; its
  `max-width: min(100%, 420px)` (`:1073`) is now of the buzzer's column. Its longest label ("Pass: our team won’t buzz
  on this one") is one line there.
- The `pass` row of the grid stays in the templates (`:964`, `:1687`, `:1734`), empty: no template changes.
- `z-index: 1` on Pass: over the lit button's layer, as `.side` is (`:357-369`).
- The hint's `right` takes BUZZ! to be flush with the right of the section's content: it is, being the widest item of
  its column whenever it is drawn (Pass is 245px at most there; the boxes and cards in the buzzer's place come only with
  BUZZ! hidden, and the hint with it). Put nothing wider in that column beside a drawn BUZZ!.
- Nothing else is absolutely placed inside the foot (a taken swatch's mark is placed from its own swatch, `:595-601`),
  so `position: static` on it moves nothing.

**Measured** (`proto6.txt` against `s5/p3.txt`):

- BUZZ!'s middle is the same to the pixel with and without the block, in every state (idle, a short and a long
  question with Pass, the answer shown, a card under the question with and without Pass) at 1094×820, 900×820,
  1536×864, 1440×900, 1600×1000, 1920×1080, 2560×1440, 1280×1000, 1100×1000 (mouse) and 1180×820, 1366×1024 (touch).
  Nothing scrolls in any of them.
- 1920×1080, a long question with Pass: BUZZ! 1032,313 520×520; Pass 1170,851 245×44; the hint 1180,903 223×22; the
  name at 896 on the left. 1094×820: BUZZ! 526,183; Pass 664,721; the hint 674,773 (the section's content ends at 808).
- 1280×720 and 1280×800 (mouse), 1024×768 and 1280×800 (touch): Pass and the hint on the left, as today.
- With 🎨 open and a card under a long question, the page can scroll a little, as it does today (9px at 1094×820, 26px
  at 1440×900; less than today, the foot being a line shorter and Pass out of the column). Pass and the hint stay
  under BUZZ! as it scrolls. One corner: at 900×820 with all of that, scrolled to the very bottom (96px), Pass rides
  17px up against the button's edge (its column ends there). Nothing covers anything; left as it is.

### 5.8 `main.ts`: the question's room no longer counts a Pass that isn't in its column

`clueRoom` (`main.ts:1269-1270`) takes Pass's height off the question's column whenever Pass is drawn. With Pass under
the buzzer that is 44px too little room for the question. Replace those two lines:

```ts
    // (Pass has a row of its own over the name, and its gap, whether it's up or not. In a tall window Pass is under
    // BUZZ!, not in the question's column: the row is empty there, its gap still kept.)
    const passBox = rectOf($('pass'));
    const pass = gap + (passBox && passBox.left < side.right ? passBox.height : 0);
```

(`side` is the question's column, `main.ts:1249`; `rectOf` is at `:1231`.) The hint needs nothing: `foot` at `:1264` is
the foot's own box, which no longer holds a hint taken out of the flow. Nothing else in `main.ts` changes: the stacked
branch (`keep`, `:1275-1283`) never runs in a grid, and the keys' order (Tab: BUZZ!, Pass, 🎨, Not you?) follows the
page, which is unchanged.

Also in the comment over `renderPass` (`main.ts:2225-2229`) and the one at `style.css:1066-1069`, after "Pass, under the
buzzer": add "(beside the question in a side-by-side window under 820px tall)".

### 5.9 What goes where

Right = the buzzer's side. Left = everything else.

| State | Left | Right |
| --- | --- | --- |
| A clue, or between clues | what's on ("Science · $800"), the question, ▼ More; at the bottom the foot | BUZZ!, in the middle. From 820px tall: Pass, then the key hint, under it. Under 820: Pass in its row over the foot and the hint at the top of the foot, on the left |
| The answer shown | "Answer: …" under the question | BUZZ! (and the hint) |
| Cards in the buzzer's place | the status line, the question, the foot | the cards, 520px, scrolling within `100dvh - 84px` |
| Cards with BUZZ! up | the question at the top, the cards under it (scrolling in their row), the foot | BUZZ!, sticky at the screen's middle; Pass and the hint under it from 820px tall |
| Cards with a box up | the same | the box |
| A wager | "Final Jeopardy! · …" or "Daily Double — you're up!", the foot | the wager box, 420px |
| A typed answer, or choices | the question, the foot | the answer box, 420px; choices in two columns |
| 🎨 open | the swatches, in the foot | BUZZ! doesn't move |
| ＋ Pick any color | the sheet, at the bottom left | BUZZ!, whole, in the colour being picked |
| Your sheet | a centred sheet over the page, as today | |

The foot = (`#pass-who`, below) the key hint when it isn't under the buzzer, the name and score, the sheet line, 🎨,
Not you? Change player.

**Section 4's `#pass-who`** ("Passed 3 of 8: you, Bob, Cat", a new first child of `.side.foot`): it **stays in the
foot, on the left, in every side-by-side window**, as the first line over the name and score. It is not moved under
the buzzer: it is a line of names that wants the question column's width (616px against the button's 520), a third
line under the buzzer needs 28px more than 820px leaves, and it is the "other content" the owner put on the other
side. Nothing in 5.7 names it, so the two sections can land in either order:

- Under 820px tall it is right under Pass's row, as section 4 draws it.
- From 820px tall Pass is on the right and `#pass-who` is the foot's first line on the left (the hint having left the
  foot). While it is `visibility: hidden` (nobody has passed) it keeps its 20px there; BUZZ! doesn't move either way.
- Section 4 adds `$('pass-who')` to the stacked `keep` list only; in a grid the foot's box counts it already.
- Section 4's new hint words ("You passed on this one") are shorter than the longest today: they fit under the button.

### 5.10 One window, the stage, older saves, old rooms

- **One-window secrecy:** nothing on the host's side changes. On the phone, a private card is still covered until
  tapped, and its place (right, or under the question) is the landscape phone's.
- **The stage keeps its size:** the app isn't touched.
- **Older saves:** none involved. No model field, no `HostState` or `PhoneView` field, no `PHONE_PAGE` or
  `ROOM_FEATURES` change, no repair.
- **Deploy:** the page is served by the buzzer Worker and changes when a push deploys it
  (`.github/workflows/build.yml:226`). A page already open keeps the old layout until reloaded. Nothing depends on the
  app and the room changing together.
- **To check by hand** (headless Chromium can't): on an iPad and an Android tablet on their side, the answer box with
  the on-screen keyboard up. It now takes the landscape phone's path (`main.ts:1252-1254`, `:1430-1432`: the box beside
  the question, its last line just above the keyboard).
- **Unchanged and not this section's:** a covered card with role and hint lines is 255px tall and its row under the
  question keeps `min(190px, 40dvh)` under 820px tall (`style.css:1716`, `main.ts:1268`); a 900×450 mouse window
  scrolls about 80px with a card beside BUZZ! or a box.

### 5.11 Tests

Every e2e file that starts a buzzer has `wrangler dev` build the phone page itself (`buzzer/wrangler.jsonc`'s `build`),
so the stylesheet needs no build step; `dist/index.html` must still be fresh for the files that also open the app.

**Assertions that change: one place, `tests/e2e/buzzerroom.mjs:602-627`** (Kim, a 1280×720 mouse window with a long
clue). It is the only assertion in the suite that pins a size whose layout flips (`Math.abs(big1080.mid) <= 2`: "the
button in the middle" at 1920×1080). Replace the comment, `fit()` and the two assertions with:

```js
  // Desktop layout: a window wider than tall puts the question beside the button, at any size, so nothing scrolls: a
  // laptop's short one, a big one (no wider than 1280px, in the middle; Pass's place and the key hint under the button
  // from 820px tall), a 4K one (no taller than about 1000px). One taller than wide has them one above the other.
  const fit = () =>
    kim.evaluate(() => {
      const el = (id) => document.getElementById(id);
      const r = (id) => el(id).getBoundingClientRect();
      const inside = (b) => b.left >= 0 && b.top >= 0 && b.right <= innerWidth + 0.5 && b.bottom <= innerHeight + 0.5;
      const [b, k, s] = [r('buzz'), r('keys'), r('s-buzz')];
      // (The button's middle and its laid-out half: a lit one pulses, and its box with it.)
      const [bx, by, half] = [b.left + b.width / 2, b.top + b.height / 2, el('buzz').offsetWidth / 2];
      return {
        scroll: document.documentElement.scrollHeight - innerHeight,
        size: Math.round(b.width),
        mid: Math.round(bx - innerWidth / 2),
        shown: ['buzz', 'me', 'keys', 'leave'].every((id) => inside(r(id))),
        grid: getComputedStyle(el('s-buzz')).display === 'grid',
        beside: r('clue').right <= bx - half,
        under: k.top >= by + half && Math.abs(k.left + k.width / 2 - bx) <= 1,
        wide: Math.round(s.width),
        off: Math.round(s.left + s.width / 2 - innerWidth / 2),
        level: Math.round(by - (s.top + s.height / 2)),
        foot: Math.round(document.querySelector('.side.foot').getBoundingClientRect().bottom),
      };
    });
  const fitAt = async (width, height) => {
    await kim.setViewportSize({ width, height });
    await sleep(250);
    return fit();
  };
  const laptop = await fit();
  assert(
    laptop.scroll <= 0 && laptop.shown && laptop.size >= 450 && laptop.grid && laptop.beside && !laptop.under,
    `1280×720 with a long clue: beside the button (${laptop.size}px), no scrolling, the hint (on the question's side), the name and score all on screen`,
  );
  const big1080 = await fitAt(1920, 1080);
  assert(
    big1080.grid && big1080.beside && big1080.scroll <= 0 && big1080.shown && big1080.size >= 500 && big1080.wide <= 1280 && Math.abs(big1080.off) <= 1,
    `1920×1080: still beside the button (${big1080.size}px), in a block ${big1080.wide}px wide in the middle, everything on screen`,
  );
  assert(big1080.under && Math.abs(big1080.level) <= 1, 'and the key hint is under the button, which is in the middle of its column');
  const big4k = await fitAt(2560, 1440);
  assert(big4k.grid && big4k.shown && big4k.foot <= 1232 && Math.abs(big4k.level) <= 1, `2560×1440: the name and score don't sink to the bottom (the foot ends at ${big4k.foot})`);
  const [short800, tall820] = [await fitAt(1280, 800), await fitAt(1280, 820)];
  assert(short800.grid && !short800.under && tall820.under && tall820.scroll <= 0 && tall820.shown, 'the hint goes under the button from 820px tall (at 1280×800 it is beside it still)');
  const squarish = await fitAt(1280, 1000);
  assert(squarish.grid && squarish.beside && squarish.scroll <= 0 && squarish.shown, '1280×1000 (wider than tall, not 4:3): beside the button too');
  const upright = await fitAt(700, 1000);
  assert(!upright.grid && Math.abs(upright.mid) <= 2 && upright.size >= 450, `700×1000 (taller than wide): one above the other, the button (${upright.size}px) in the middle`);
  await kim.setViewportSize({ width: 1280, height: 720 });
```

- `sleep` is `helpers.mjs`'s (import it there if the file doesn't yet). The foot's measured bottom at 2560×1440 is 1220.
- With step 1 of the build order alone (5.13), leave out `!laptop.under`, the `big1080.under` assertion and the
  800/820 pair; step 2 adds them.
- 1280×820 itself was not measured (1094×820 and 1536×864 were). If the hint isn't whole on screen there, report the
  numbers; don't move the 820.

**Assertions that stay as they are** (their sizes keep their layout; run them, expect no edit):

- `buzzerroom.mjs`: `:545-552` (the hint's words), `:718-760` (Kim's boxes at 1280×720), `:1556` on (Gus, 740×360),
  `:1691-1697` (Hal, 320×568 to 568×320), `:1717`, `:1757`.
- `phonecards.mjs`: `:415` (1280×800 mouse: a grid before and after; `#cards` at x > 500), `:562-610` (700×1000: still
  stacked, "the key hint stays under BUZZ!"), `:612-668`, `:737-778`, `:886` (740×340 to 540 touch), `:1252`
  (900×450), `:1455` (320×568, 430×932, 740×360).
- `phonecards.mjs:782-800` (1280×800 mouse, "the box beside a card barely moves as it comes", under 60px): **the one to
  watch.** The rows are the same but the question's column is 716px beside the box, not 536. Its question is short
  ("Describe this movie"), so no change is expected; if it fails, report the three numbers, don't loosen the 60.
- `pass.mjs`: Cat is 1280×720 (`:265`), under 820, so Pass stays beside the question and every check there holds as
  written; `:353-356` is a screenshot at 844×390.
- `phonewager.mjs:338`, `buzzerlive.mjs:303-321`, `autosend.mjs:306-312` and `:445-451` (667×375, 568×320),
  `teambuzz.mjs`: upright or landscape phones only.
- The other files that start a buzzer open their phones at 390×760, 390×844 or 360×640, by their viewport lines (their
  1400×900 and 1400×950 contexts are the host's). No file but the two above measures `#keys`'s box
  (`buzzerroom.mjs:613`, `phonecards.mjs:599`), and none measures `#pass`'s. `touch.mjs` and `touchsize.mjs` measure the
  app.

**Checks to add:**

- `pass.mjs`, after `await shot(cat, 'cat-desk-armed');` (`:331`), while Pass is up and nobody has passed. Keep the
  file's `// @ts-check` clean:
  - at 1920×1080: Pass is on the buzzer's side (`pass.left >= clue.right`), its middle within 1px of BUZZ!'s, its top
    between 14 and 22px under BUZZ!'s laid-out bottom (its middle + `offsetWidth / 2`); the hint's top is at or under
    Pass's bottom and its middle within 1px of BUZZ!'s; `#me` is left of BUZZ!; nothing scrolls. Message:
    `a tall desktop window: Pass and the key hint are under BUZZ!, the name and score beside it`.
  - back at 1280×720: `pass.right <=` BUZZ!'s laid-out left. Message: `a laptop's window keeps Pass beside the button`.
  - Later in the file, where Cat passes with `P` (`:405`) and where the pass is taken back: nothing to add. BUZZ!
    staying put as Pass changes is checked on Ann already (`:343`), and Pass is out of BUZZ!'s rows here by design.
- `buzzerroom.mjs`, on Gus's page (a touch context, `phone()` at `:104`), right after the assertion `held sideways: no
  word is broken in the middle` and before `setState({ phase: 'lobby', … })` (`:1590-1591`), so "You're answering!" and
  the long clue are still up: at 1024×768 a grid, nothing scrolls, `#buzz`, `#me` and `#leave` on screen; at 1180×820
  the same; at 768×1024 not a grid; then back to 740×360 (each `setViewportSize` followed by `await sleep(300)`).
  Message: `a tablet on its side: the question beside the button, nothing to scroll; held upright, one above the other`.
- `buzzerroom.mjs`, Kim's answer box (`setState` with "The longest river in Africa", `:724`): right after the
  assertion `the answer box takes the keys as it opens…` (`:726-729`) and before `n = await kimBuzzes()`, so the box is
  up and nothing typed yet: at 1920×1080 `#answer-form`'s left is at or right of `#clue`'s right and `#answer-send` is
  on screen; back to 1280×720, then `await kim.waitForFunction(() => document.activeElement?.id === 'answer-in')` (the
  typing that follows needs the keys still in the box).
- `buzzerroom.mjs`, Kim's ＋ Pick any color: right after the first `await openKimAny();` (`:769`), the sheet open and
  BUZZ! showing "Kim": `#any`'s right edge ≤ `#buzz`'s left at 1280×720, and again at 900×820 (where the sheet is
  narrowed, 5.5); then back to 1280×720 and `await kim.waitForFunction(() => document.activeElement?.id === 'any-sq')`
  before the arrow keys. Message: `＋ Pick any color opens at the left: the whole buzzer shows the colour (1280×720 and
  900×820)`.
- `phonecards.mjs`, right after the assertion `side by side on a laptop: the card on the right…` (`:413-416`) and
  before `await shot(cat, 'laptop')`: at 1920×1080 Cat's `#cards` is still right of `#clue` and nothing is wider than
  the window; back to 1280×800.

**Unit tests:** none. Nothing in `buzzer/phone/lines.ts`, the room or `src/lib` changes; `clueRoom` reads the page.

**Run after each step** (in the background, 5 to 10 minutes):
`node scripts/e2e-shard.mjs buzzerroom phonecards pass phonewager buzzerlive autosend teambuzz --jobs 3 --quiet`, and
`(cd buzzer && npm run check)`, `npm run check:e2e`, `npm run format`. `npm run gate` once at the end.

### 5.12 Docs and changelog

- `docs/SPEC.md:2080` ("**Pass: I won't buzz on this one** under the buzzer"): after "under the buzzer" add
  "(with the question beside the buzzer, in a window under 820px tall: over the name and score, on the question's
  side)".
- `docs/SPEC.md` has no other description of the phone page's layout to change, and neither `README.md` nor
  `buzzer/README.md` describes it.
- Comments, all named above: `style.css:935-938`, `:953-957`, `:1066-1069`, `:1728-1731`, `:1854-1858`;
  `main.ts:1269`, `:2225-2229`. `style.css:759` and `main.ts:1260-1262` still read true.
- `CHANGELOG.md`, under `## Unreleased`, `### Changed`:

  - Phone buzzer on a computer, or on a tablet on its side: the buzzer is on the right and the question, its answer, the cards and the name and score are on the left, at any window size. A big window no longer stacks them in a narrow column that scrolled, a tablet on its side no longer scrolls, and the question's side is wider (the page up to 1280 px across, in the middle of a very large screen). Phones, upright or on their side, are as before.
  - Phone buzzer in a tall window (820 px or more) with the question beside the buzzer: Pass and "Press Space to buzz" are under the buzzer, as they are on a phone, and BUZZ! doesn't move for them. In a shorter window they stay beside it.
  - Phone buzzer: ＋ Pick any color opens at the bottom left on a computer and on a tablet on its side, so the whole buzzer shows the colour as it moves.

  (Hashes added once known, as the repo's steps say.)

### 5.13 Build order

Each step is one commit to `main`, with its changelog lines, leaving the checks of 5.11 green.

1. **Side by side at any size.** 5.3 (the query, three times; two comments), 5.4 (the two blocks), 5.5 (the cards row's
   query; the `#any` rule), and 5.7's step 1 (`--bw` moved to `#s-buzz`: the `#any` rule reads it).
   `buzzerroom.mjs:602-627` rewritten without the `under` checks; the tablet, answer-box, `#any` and `phonecards` checks
   of 5.11. Changelog lines 1 and 3.
   Title: `Phone: the question beside the buzzer at any window size, and on a tablet on its side`.
2. **Pass and the hint under the buzzer.** 5.7 (the new block), 5.8 (`clueRoom`, two
   comments), `docs/SPEC.md:2080`; the `under` checks in `buzzerroom.mjs` and the two checks in `pass.mjs`.
   Changelog line 2. Title: `Phone: Pass and the key hint under the buzzer in a tall window`.
3. `npm run gate` in the background; the hand check of 5.10 on a tablet if one is at hand (say so in the summary if
   not).

If section 4 (`#pass-who`) lands first, step 2's `pass.mjs` check also asserts `#pass-who` is left of BUZZ! at
1920×1080; if this section lands first, section 4 adds that assertion.

### 5.14 Calls made (owner may veto)

1. **The buzzer is on the right**, the question on the left. That is where a landscape phone has it today (a right
   thumb), and changing sides between a phone and a tablet would be a second layout to keep. A left-handed setting
   wasn't asked for and isn't added.
2. **Pass and the hint go under the buzzer only from 820px tall**, and stay beside it in shorter windows (most laptop
   windows). Making room under a 520px button at 720px tall means a smaller button (about 440px), which the "stays
   520px" call rules out.
3. **The hint is placed with `position: absolute` / `fixed` rather than moved in `index.html`.** Moving `#keys` out of
   the foot would need a row of its own for the shorter windows and a new gap in the stacked layout, changing landscape
   phones and laptops by a few pixels each (their no-scroll checks are tight). The cost of the CSS way: one corner
   (5.7, last bullet).
4. **One small `main.ts` change (5.8) in a design called CSS-only.** Without it everything still fits (the prototype
   ran without it), but the question is given 44px less room than it has when Pass is under the buzzer. Leaving it out
   is safe; veto it and only the comment at `main.ts:1269` needs the note.
5. **`#pass-who` stays on the question's side** in every side-by-side window (5.9), not under Pass on the right.
6. **The page is 1280px wide at most and about 1000px tall at most**, centred, on very large screens; the question
   grows to 30px (was 26). The buzzer does not grow past 520px.
7. **A touch tablet on its side keeps 40px links** and gets no key hint; only a mouse gets 32px links.
8. **＋ Pick any color at the bottom left** in every roomy side-by-side window (it was centred on a computer), and
   narrower than 440px where the room left of the buzzer is less (windows under about 1000px wide), so it never covers
   the buzzer. Its two-column shape stays the landscape phone's only.
9. **A mouse window wider than tall but narrower than 4:3 goes side by side only from 900px wide.** Under that the
   question's column would be under about 350px beside the buzzer.

---

## Section 6. 👥 Their sheet and the Bank's New token box open in sight

The owner's words: "Token sheet: the window opens off screen and needs to stay on screen", on the host's side.
What that is, measured in `dist/index.html` (8 players, one window, 1280x720 / 1366x768 / 1920x1080):

- **👥 Their sheet** (a player's menu, or `I`) opens 👥 Players scrolled away from the player asked for. At 1280x720
  with 3 tokens, players 4 to 8 have 0 px of their card in sight; with 24 tokens some cards end above the box instead.
  With an audience window every card is whole in sight, which is why it reads as "opens off screen" in one window only.
- **The Bank's 💠 New token box** opens above the part of the Bank in sight once the Bank scrolls (24 tokens: 0 of 255 px
  in sight at all three sizes), with the keys in a name field the host can't see.
- **📺 Show their sheet** (`Shift+I`) cuts the token lines: with 24 tokens, 7 show and the 7th is cut mid-name.
- `anchored.ts` can leave a `position: fixed` box with no place visible. Not reached by any token box today; hardened.

No box here is an OS window, and nothing `anchored.ts` or `ContextMenu` placed ended outside the window in any layout
tried. Four parts: 6.2 (A), 6.3 (B), 6.4 (C), 6.5 (D). No model field, no setting, nothing saved.

### 6.1 Today (anchors checked against the code)

- `src/play/Play.svelte:603-609`, `openCards(who)`: opens 👥 Players; with cards (`cardsOn`, `:598`) it sets
  `playerCards.flash = who`; without, `tick().then(() => midRoster?.flashRow(who))`. Called by `I` (`:7156-7160`,
  `openCards(selected[0])`), by the menu's `THEIR_TOKENS` / `THEIR_ROW` (`src/play/playermenu.ts:389`, `:393`) and by a
  round's box (`playerCards.ask`, `:641-647`).
- `src/play/rpg/PlayerCard.svelte:149-154`: the card's effect calls `cardEl.scrollIntoView({ block: 'nearest' })` once
  and ends the flash after 1200 ms. `cardEl` is the `.pc` root (`:310-315`, style at `:538`). The card sits in
  `.below` inside its row, `.player[data-place="player:<id>"]` (`src/editor/PlayerList.svelte:475-481`, `:738`).
- `src/editor/PlayerList.svelte:395-404`, `flashRow(id)`: the row's `scrollIntoView({ block: 'nearest' })` once, after
  a `tick()`. `rename(id)` (`:380-384`) calls `editName` (`:189-195`: after a `tick()`, `select()`s the name box, which
  focuses it) then, once that resolves, `scrollIntoView({ block: 'nearest' })` on the name box; and calls `flashRow`
  at once. PlayerList imports `tick` and `untrack` from Svelte, no `onDestroy`.
- `Play.svelte:8473-8502`: 👥 Players is drawn at once (`{#if showPlayers}`); its `.backdrop` takes `panelBox`'s
  top / left / width / height and the class `in-panel` (`:8483-8488`). What scrolls is `.modal.players-modal`
  (`use:scrollMore`, `:8501`), with a 24 px fade at its foot in the panel (`:9461-9471`). In the panel its head
  (`[data-head]`: the title, ✎ Edit players, Done, ✕) is `position: sticky` at the box's top
  (`src/app.css:604`, `.in-panel [role='dialog'] > [data-head]`). `scrollIntoView` takes no account of a sticky head,
  so a row it brings down from above (`'nearest'` or `'start'`) lands under that head, name and all.
- `Play.svelte:1247-1265`: `panelBox` is read only in a `requestAnimationFrame` ("After the panel is back"). So the
  card scrolls while the box still has its full-window layout (760 px wide, y 16..704 at 1280x720); a frame later the
  box becomes the in-panel one (1180 px wide, y 411..712), the cards reflow, and nothing scrolls again. **That is the
  bug.**
- `src/play/host/Bank.svelte:414-440`: the question line (`data-bank-ask`, `:415`) and the New token box
  (`data-bank-ask data-bank-make`, `:430`) are drawn under the names row, near the Bank's top. ＋ New token… is the last
  thing in the list (`:502-511`). `src/lib/TokenBox.svelte:74-77` focuses its name with `preventScroll: true`. The
  Bank's scroller in the tools row is `.menu.wide` (`src/play/host/ToolLauncher.svelte:631`, `use:anchored={at}`, `at`
  at `:258`); in 👥 Players (`data-bank="players"`) it is `.players-modal`. Nothing in the Bank is sticky.
- `PlayerCard.svelte:479-480`: the card's own ask already does
  `{@attach (el) => (void ask, el.scrollIntoView({ block: 'nearest' }))}`.
- `src/play/rpg/PlayerSheet.svelte`: `.sheet` is `position: absolute; inset: 80px 160px` on the 1920x1080 stage
  (`:86-97`); `.cols` is two equal columns (`:120-125`), the second empty when the player has no stats (`:74-80`);
  `.inv` is one column with `overflow: hidden` (`:141-146`); a line is 38 px with a 64 px picture (`:147-163`). Its
  only user is `src/play/tools/ToolOverlay.svelte:68`. It lists `shownStats(live, STAGE_VIEWER, playerId)` only (`:19`).
- `src/lib/anchored.ts:147-159` sets `position: fixed` at once; `place()` returns at `:168` (no button in the page) and
  `:171` (a button with no size) before any `left` / `top` is written (`:203-206`).
- A local function named `keepInSight` exists already in `src/play/host/FinalControls.svelte:470`. The new helper below
  is named `intoSight` so the two aren't confused.

### 6.2 A. 👥 Their sheet opens at that player's row

**What the host sees.** 👥 Their sheet, `I`, a round's 👥 button and ✎ Rename… open 👥 Players with that player's row
(their name, and their card under it) in sight and flashing, in one window as with an audience window, whatever the
window's size and however many players. If the row is taller than the box, its top (the name) is what shows. If the
host scrolls, clicks or types in the box, it stays where the host put it: the host has the last word.

**A new helper, `src/lib/insight.ts`** (no imports from Svelte):

```ts
/** The nearest box around `el` that scrolls up and down (overflow-y auto or scroll), else null. */
export function scrollerOf(el: Element): HTMLElement | null;
/** 'nearest' when something `height` tall fits whole in `room`, else 'start' (its top is what must show). */
export function sightBlock(height: number, room: number): 'nearest' | 'start';
/**
 * Brings `el` into sight in the box it scrolls in, now; and for `hold` ms again each time that box, `el` or one of the
 * box's own children changes size (a window that gets its real place a frame after it opens, a fold above that
 * opens). The hold ends early at the host's first wheel, pointerdown, touchstart or keydown in that box. Returns what
 * stops it.
 */
export function intoSight(el: HTMLElement, hold = 0): () => void;
```

- `scrollerOf(el)`: from `el.parentElement` up, the first whose computed `overflowY` is `auto` or `scroll`.
- `show()` scrolls that one box itself (never `scrollIntoView` there: it would put the row under a sticky head, and it
  scrolls every box around it too, the host panel and the page included):
  1. `box = scrollerOf(el)`; with none, `el.scrollIntoView({ block: sightBlock(el.getBoundingClientRect().height,
     innerHeight) })` and return.
  2. The room: `b = box.getBoundingClientRect()`; `top = b.top + box.clientTop`, raised to the `bottom` of each of
     `box.children` that is not `el` nor holds it and whose computed `position` is `sticky` with a `top` other than
     `auto` (👥 Players' head); `bottom = b.top + box.clientTop + box.clientHeight`. Then `from = top + mt`,
     `to = bottom - mb`, `mt` / `mb` being `el`'s computed `scrollMarginTop` / `scrollMarginBottom` (`parseFloat`, 0
     when not a number).
  3. `r = el.getBoundingClientRect()`. If `sightBlock(r.height, to - from)` is `'start'` or `r.top < from`:
     `box.scrollTop += r.top - from`; else if `r.bottom > to`: `box.scrollTop += r.bottom - to`; else nothing.
- `intoSight` calls `show()` at once. With `hold > 0` and a `box`: one `ResizeObserver` observing `box`, `el` and each
  of `box.children` (so content growing above the row is seen too: a scroller's own size doesn't change when what it
  holds grows), its callback `show()`; a `setTimeout(stop, hold)`; `wheel`, `pointerdown`, `touchstart`, `keydown`
  listeners on `box` (`{ passive: true, capture: true }`) that call `stop`. `stop` disconnects, clears the timer and
  removes the listeners, and is safe to call twice.
- With no `ResizeObserver` in the page (`typeof ResizeObserver === 'undefined'`), it is the one `show()`.

**Uses.**

1. `PlayerCard.svelte:149-154`: replace the bare `scrollIntoView` with
   `const stop = intoSight(cardEl.closest<HTMLElement>('[data-place^="player:"]') ?? cardEl, 1200);` and return
   `() => { clearTimeout(t); stop(); }`. (The row, so the name is in sight with the card; the card alone where it has no
   row around it.)
2. `PlayerList.svelte:400`, in `flashRow`: `const row = list?.querySelector<HTMLElement>(…)`; `if (row) stopSight =
   intoSight(row, 1200)` in place of the bare call; `let stopSight: (() => void) | undefined` beside `flashTimer`
   (`:394`), `stopSight?.()` where `clearTimeout(flashTimer)` is (`:397`), and `$effect(() => () => stopSight?.())`
   for when the component is destroyed. `rename` (`:380-384`) becomes
   `if (p) void editName(p).then(() => flashRow(id)); else flashRow(id);`: the name box is focused first, then the row
   is brought into sight and held (its own `scrollIntoView` on the name box goes: it could leave the name under the
   sticky head, and could run after the row's).
3. `Play.svelte:1247-1265`: call `read()` once straight away in the effect, and keep the `requestAnimationFrame(read)`
   ("After the panel is back": `read` returns when `.play > .panel` isn't there). In one window the full-window layout
   then never reaches a paint. Nothing else in that effect changes.
4. Scroll margins, so a row doesn't stop under the 24 px fade (`show()` reads them, step 2): `scroll-margin-block:
   4px 28px` on `.player` in `PlayerList.svelte`'s style, on `.pc` in `PlayerCard.svelte:538` and on its `.ask`, and on
   `Bank.svelte`'s `.ask` and `.wait` (6.3). (Harmless where there is no fade: the tools row's Bank, the list before the
   game.)

**Do not** gate 👥 Players on `panelBox` as the 📜 Log is (`Play.svelte:8454`): `renamePlayer` (`:634-638`) and
`openCards` reach `midRoster` after one `tick()`, and a box that mounts a frame later would break ✎ Rename… and the
no-token `I`.

### 6.3 B. The Bank's 💠 New token box and its question come into view

- `Bank.svelte:430` (`data-bank-make`): add `{@attach (el) => intoSight(el, 300)}`. An attachment's return is its
  cleanup, so the hold stops when the box goes.
- `Bank.svelte:415` (`data-bank-ask`, the `TokenAsk` branch): add `{@attach (el) => (void asked, intoSight(el, 300))}`
  so each new question comes into view too (one asked by a drop on a name while the Bank is scrolled down).
- `PlayerCard.svelte:480`: change to `{@attach (el) => (void ask, intoSight(el))}`. One rule for all of them: whole in
  sight when it fits, else its top (the heading and the name field: the New token box is about 255 px and the
  one-window Bank can be 209 px tall). In 👥 Players that is below the sticky head (6.2's `show()`).
- `TokenBox.svelte:75` keeps `preventScroll: true`: the box around it does the scrolling.
- The waiting line (`data-bank-wait`, `Bank.svelte:405`) gets the same attach, `intoSight(el, 300)`: "“Potion” is
  ready: click who gets it" is drawn in the same place and is as far out of sight after Make.
- The 300 ms hold covers a Bank that is still getting its `max-height` from `anchored` as the box is drawn.

The same `Bank.svelte` is the fold in 👥 Players, so both homes are fixed by the one change. In one window nothing new
is shown: the boxes hold what they held (`oneWindow={!dual}` as today).

### 6.4 C. 📺 Show their sheet fits every token line

**What viewers see.** Up to 7 or so lines, the sheet is as today. With more, the lines go into columns and get smaller
in steps until all of them fit; a line is never cut. If they still don't fit at the smallest step (20 px on the
1920x1080 stage), the lines that fit whole show and the last place says **`+N more`** (N: the lines left out, e.g.
`+12 more`). A player with no stats gives the tokens the sheet's whole width. The sheet keeps its place and size
(`inset: 80px 160px`); the stage is untouched.

It still lists only what `shownStats(live, STAGE_VIEWER, playerId)` gives, and N counts only those lines: a 🔒 token is
neither listed nor counted.

**A new pure file, `src/lib/sheetfit.ts`:**

```ts
export interface SheetStep { cols: number; size: number }
export interface SheetFit extends SheetStep { shown: number }
/** The steps to try, in order. `wide`: the player has no stats, so the tokens have the whole sheet. */
export function sheetSteps(wide: boolean): SheetStep[];
/**
 * The first step at which all `n` lines fit; else the last step with as many lines as fit beside a "+N more" line
 * (`shown < n`). `overflows(step, shown)` lays that out and says whether anything runs past its box.
 */
export function fitSheet(steps: SheetStep[], n: number, overflows: (step: SheetStep, shown: number) => boolean): SheetFit;
```

- `sheetSteps(false)`: 1×38, 1×30, 2×30, 2×24, 2×20, 3×20.
- `sheetSteps(true)`: 1×38, 2×38, 3×38, 3×30, 4×30, 4×24, 4×20, 5×20.
- `fitSheet`: each step with `shown = n`; the first that doesn't overflow wins. Else, at the last step, a binary search
  for the largest `shown` in `0..n-1` that doesn't overflow (fitting is monotone), and that is returned (0 if none).

**`PlayerSheet.svelte`:**

- Markup: `.cols` gets `class:solo={!stats.length}` and `data-sheet-cols`. `.inv` keeps `data-sheet-tokens` and its
  `Tokens` heading; the lines go in a new `<div class="lines" data-sheet-lines>` under it, each `.it` with
  `data-sheet-line`, and after the `{#each}` one `<div class="it more" data-sheet-more hidden></div>`. "None yet."
  stays inside `.inv`, between the heading and `.lines` (`{#if !tokens.length}`); `.lines` is always drawn, so the fit
  always finds it. The stats `<div data-sheet-stats>` is drawn only `{#if stats.length}` (no test reads it: `rpg.mjs`
  reads `[data-sheet-tokens]` only). `.sheet` gets `bind:this={sheetEl}`: the fit looks only inside it.
- Style (the first step must measure as today: 38 px words, a 64 px picture, 10 px between lines):
  - `.sheet`: unchanged. `.cols { flex: 1; min-height: 0; grid-template-rows: minmax(0, 1fr); --line: 38px; }`,
    `.cols.solo { grid-template-columns: 1fr; }`.
  - `.inv { display: flex; flex-direction: column; gap: 10px; min-height: 0; }` (its `overflow: hidden` goes).
  - `.lines { flex: 1; min-height: 0; overflow: hidden; display: grid; grid-auto-flow: column;
    grid-template-columns: repeat(var(--cols, 1), minmax(0, 1fr)); grid-template-rows: repeat(var(--rows, 1), auto);
    align-content: start; gap: calc(var(--line) * 10 / 38) 40px; }`
  - `.it { font-size: var(--line); gap: calc(var(--line) * 16 / 38); }`, `.it img` width and height
    `calc(var(--line) * 64 / 38)`, `.tn { overflow-wrap: anywhere; }` (a long name wraps inside its column, never past
    it), `.it.more { opacity: 0.6; }`, `.it[hidden] { display: none; }`.
  - `.stats { min-height: 0; overflow: hidden; }`, `.stat { font-size: calc(var(--line) * 40 / 38); }`,
    `.stat .k { font-size: calc(var(--line) * 36 / 38); }` (a stat's name is a `.k` too, 36 px today: without this
    it would never shrink). The two headings (`Tokens`, `Stats`) keep 36 px.
- The fit, in the component: an `$effect` that reads a derived `fitKey` (the player's name, which can wrap the head
  onto two lines; each token line's words and whether it has a picture; each stat's name and value; joined) and then
  runs `fit()`; `fit()` runs once more when `document.fonts.ready` resolves (Anton arriving changes the widths), only
  if `sheetEl` is still connected. `fit()`:
  1. finds, inside `sheetEl`, `[data-sheet-cols]`, `[data-sheet-lines]`, its `[data-sheet-line]`s, `[data-sheet-more]`,
     `[data-sheet-stats]` (none when there are no stats);
  2. calls `fitSheet(sheetSteps(!stats.length), lines.length, overflows)` where `overflows(step, shown)` sets on the
     cols element `--line: <size>px`, `--cols`, `--rows: ceil((shown + (shown < n ? 1 : 0)) / cols)` (at least 1), sets
     `hidden` on the lines from index `shown` on (and takes it off the rest), sets the more line's `hidden` to
     `shown === n` and its text to `` `+${n - shown} more` ``, then returns
     `linesBox.scrollHeight > linesBox.clientHeight + 1 || (statsBox && statsBox.scrollHeight > statsBox.clientHeight + 1)`;
  3. applies the returned fit by calling `overflows(fit, fit.shown)` a last time.
  These are layout pixels, so it measures the same inside the scaled stage (as `src/lib/autofit.ts` does). With no
  token lines it runs the same (`n = 0`: the first step, unless the stats overflow), so a sheet whose tokens are all
  gone keeps no smaller size from before.
- The stats shrink with the same `--line` and count toward "fits"; they have no "+N more" of their own (see 6.10).

Unchanged: the phone's Your sheet, 👥 Players' cards, `sheetKey` (`Play.svelte:653-666`), the overlay's fade.

### 6.5 D. `anchored.ts` never leaves an unplaced box in sight

In `anchored()` (`src/lib/anchored.ts:147`):

- `let placed = false;` and `const shownAs = s.visibility;` beside the other state (`:148-152`).
- At both early returns of `place()` (`:168`, `:171`): `if (!placed) s.visibility = 'hidden';` before returning. A box
  that was placed before stays where it was, visible, as the comment at `:170` says.
- After `s.top` is written (`:206`): `if (!placed) { placed = true; s.visibility = shownAs; }`.

It is hidden only in the case that had no place at all, so a box that places at once (every box today) is never hidden
and whatever focuses inside it on mount still can. Before building, `grep -n "use:anchored" -r src` and check no box
sets `style:visibility` itself; if one does, leave its value alone the same way (`shownAs`).

The one-step correction at `:207-212` is left as it is (6.10).

### 6.6 Keys, touch, one window, the stage, older saves

- **Keys:** none new. `I`, `Shift+I`, `Shift+B` do what they did. The hold in 6.2 ends at the host's first key in the
  box, so ✎ Rename…'s typing is never scrolled under.
- **Touch:** a finger on the box ends the hold (`touchstart`, `pointerdown`).
- **One window:** nothing new is drawn on the host panel. 6.2 step 3 only removes a frame in which 👥 Players could
  have had its full-window layout over the stage. The sheet in 6.4 is the viewers' own and holds no secret; `+N more`
  counts viewer-visible lines only.
- **The stage keeps its size:** every box here scrolls inside itself or is laid out inside the sheet's fixed inset.
  `intoSight` scrolls only the one box around the row (6.2), never the host panel or the page.
- **Older saves, repair, migration:** none. No field in the model, the session, a save or `localStorage` changes.
  `buzzer/` is untouched (no room deploy).

### 6.7 Files

| File | Change |
|---|---|
| `src/lib/insight.ts` (new), `src/lib/insight.test.ts` (new) | `scrollerOf`, `sightBlock`, `intoSight` |
| `src/play/rpg/PlayerCard.svelte` | `:149-154` the hold on the row; `:480` `intoSight`; `.pc` and `.ask` scroll margin |
| `src/editor/PlayerList.svelte` | `flashRow` holds the row; `rename` flashes after the name box is focused; `.player` scroll margin |
| `src/play/Play.svelte` | `:1247-1265` `read()` at once as well as in the frame |
| `src/play/host/Bank.svelte` | the attach on `:405`, `:415`, `:430`; `.ask`, `.wait` scroll margin |
| `src/lib/sheetfit.ts` (new), `src/lib/sheetfit.test.ts` (new) | `sheetSteps`, `fitSheet` |
| `src/play/rpg/PlayerSheet.svelte` | columns, the fit, `+N more` |
| `src/lib/anchored.ts`, `src/lib/anchored.test.ts` | hidden until first placed |
| `tests/e2e/bank.mjs` | the sections in 6.8 |

### 6.8 Tests

**Unit (Vitest runs in Node: no DOM, so stub what is used with `vi.stubGlobal`, as `src/lib/cardwindow.test.ts` does).**

- `src/lib/insight.test.ts`: `sightBlock(160, 300)` is `'nearest'`, `sightBlock(255, 209)` is `'start'`, equal heights
  `'nearest'`. `intoSight` with fakes: a scroller (`scrollTop`, `clientTop: 0`, `clientHeight`, a
  `getBoundingClientRect`, `children`, `addEventListener` / `removeEventListener` that keep the listeners) as the
  element's `parentElement`, a stubbed `getComputedStyle` (`overflowY: 'auto'` for the scroller, `position` /
  `top` for a child, `scrollMarginTop` / `scrollMarginBottom` for the element), the element's rect computed from
  the scroller's `scrollTop`, and a stubbed `ResizeObserver` that keeps its callback and records `observe` /
  `disconnect`:
  - an element below the box: its bottom lands at the box's bottom less its bottom margin; above: its top at the
    box's top plus its top margin; already whole in sight: `scrollTop` unchanged; taller than the room: its top at the
    top;
  - a sticky child (`position: 'sticky'`, `top: '-18px'`) 40 px tall at the box's top: an element above lands with its
    top at that child's bottom plus its margin, not under it;
  - the hold: the element moved (its offset changed) and the kept callback called: it is brought back; after the
    timer (`vi.useFakeTimers`), after `stop()`, or after a kept `pointerdown` listener is called: `disconnect` was
    called and the listeners removed; `stop()` twice throws nothing; `hold = 0` observes nothing; the observer
    observes the scroller, the element and each child.
- `src/lib/sheetfit.test.ts`: with a fake `overflows` built from a capacity per step: 3 lines → 1×38, all shown; a
  count over the first step's capacity → the first step that holds it; more than the last step holds →
  the last step with `shown` = its capacity less one (the more line's place); 0 lines → the first step, `shown` 0;
  `sheetSteps(true)[0]` and `sheetSteps(false)[0]` are both 1×38; sizes never rise along either list and none is
  under 20.
- `src/lib/anchored.test.ts`, a new `describe('anchored')`: a fake node (`style: {}`, `parentElement` with
  `isConnected: true` and a 0x0 `getBoundingClientRect`), `requestAnimationFrame` / `cancelAnimationFrame` stubbed:
  the node's `style` starts as `{ visibility: '' }` (a real style's empty value; with `{}` it would come back
  `undefined`). After `anchored(node)`, `node.style.visibility` is `'hidden'` and `left` / `top` are unset; give the
  button a size (and stub `document` with a `documentElement` of `clientWidth` / `clientHeight`, `getComputedStyle`
  returning `maxHeight: 'none'`, and the node's `scrollHeight`, `offsetHeight`, `clientHeight`, `offsetWidth` and a
  `getBoundingClientRect` that returns the `left` / `top` just written, so the one-step correction does nothing),
  call `update({})`: `visibility` is back to `''`, `left` and `top` are set; make the button 0x0 again and
  `update({})`: still visible, `left` / `top` as they were.

**E2E, `tests/e2e/bank.mjs`** (new sections after `:758`'s, before the NPC card one at `:806`). `play(change)` sets
three players and then calls `change(game)` (`:65-79`), so a change that sets `game.players` to eight is all it takes:
no new argument. Add, beside `tokens`:

- `eight(game)`: `game.players` = ids `p1`..`p8`, names Ann, Bob, Cy, Dee, Eve, Fay, Gus, Hal, each with a `color`
  (the first three as `play()` gives them, then any five other `#rrggbb`).
- `extras(game, n)`: pushes `n` plain counts `{ id: 'f_e<i>', name: 'Extra <i>', type: 'number', start: 1, min: 0,
  audience: 'sheet', display: 'counter' }` (a plain count is a line on the card and the sheet even at 0; `start: 1`
  makes no difference to that, it is there so the lines read as held).
- `inside(a, b)`: a locator's `boundingBox()` within another's, 0.5 px of slack.
- `inSight(row, dlg)`: in the page, for the row's top 24 px (all of it when shorter): within the dialog's box, below
  the bottom of the dialog's `[data-head]`, and `document.elementFromPoint` at its middle is inside the row (so
  neither the sticky head nor the foot's fade covers it). A row taller than the box passes on its top 24 px only, so
  "the name is in sight" is this check, nothing vaguer.

Every wait is an `until`, never a sleep. `play()` starts each game on a fresh page at 1280x800: set the size after it.

1. `'👥 Their sheet in one window opens at that player’s row: the last plate’s, the 4th by its key'`:
   `play((g) => { tokens(g); eight(g); })`, `page.setViewportSize({ width: 1280, height: 720 })`;
   `dlg = page.getByRole('dialog', { name: 'Players' })`. For players 1, 4 and 8 (`plates().nth(i)`): right-click
   their plate, `openMenu(page).getByRole('menuitem', { name: '👥 Their sheet' })`, then `until` their row
   (`dlg.locator('[data-place="player:p<n>"]')`) passes `inSight` and their card (`dlg.getByRole('group', { name:
   "<their name>'s card" })`) is `inside` the dialog; Esc, `until` the dialog is gone. Then the key:
   `page.locator('body').click({ position: { x: 5, y: 5 } })`, `4`, `i`: Dee's row and card the same. Once more at
   1920x1080 for player 8. (Today players 4 and 8 fail: their cards scrolled for the full-window layout.)
2. `'… with 24 tokens: a row taller than the box shows its top, the name, under the head'`:
   `play((g) => { tokens(g); extras(g, 21); eight(g); })`, 1280x720: players 5, 6 (the ones that ended above the box)
   and 8 by their menus, each row passing `inSight`. No audience-window check: there `panelBox` is null, the box never
   changes layout, and every card was measured whole in sight (the list at the top of this section);
   `bank.mjs` plays in one window only.
3. `'A game with no tokens: 👥 Their row in Players opens at the row'`: `play(eight)`, 1280x720, player 8's menu,
   `'👥 Their row in Players'`: `[data-place="player:p8"]` passes `inSight`; Esc; then `'✎ Rename…'` on player 7's
   menu: `until` the name field (`[data-place="player:p7"] input.name`) is `document.activeElement` and its row passes
   `inSight`.
4. `'A Bank that scrolls: ＋ New token… brings its box into view, the keys in its name'`: the 24-token game
   (`tokens`, `extras(g, 21)`, three players), one window, 1280x720, `body` clicked at 5,5 (nobody picked), `Shift+B`,
   `box().waitFor()`, scroll the Bank to its end (`box().evaluate((b) => (b.scrollTop = b.scrollHeight))`), click
   ＋ New token…: `until` `box().locator('[data-bank-make] input[data-autofocus]')` is `inside` `box()`, and it is
   `document.activeElement`. Type a name, Enter with nobody picked: `[data-bank-wait]` is inside `box()`.
5. `'📺 Show their sheet fits every token: 3 as before, 24 in columns, 200 say “+N more”'`: `play((g) => { tokens(g);
   extras(g, L - 1); })` for each count L of lines (Ann's lines: Tickets, a plain count shown at 0, and the extras;
   Mario and Potion at 0 are not lines). `body` clicked at 5,5, `1`, `Shift+I`, then in `stageBoxIn(page)`:
   - L = 3: 3 `[data-sheet-line]`s, the first's computed `font-size` `38px`; `[data-sheet-more]` hidden;
   - L = 24: 24 visible lines, each `inside` `[data-sheet-lines]` and that inside `[data-sheet-cols]`; the more line
     hidden; at least two distinct `x` among the lines (columns);
   - L = 200 (more than 5×20 holds: about 18 rows of 5 at 20 px): the more line visible, reading `+N more`; visible
     lines + N = 200; every visible line and the more line `inside` `[data-sheet-lines]` (none cut);
   - L = 24 with a text stat too (`{ id: 'f_class', name: 'Class', type: 'text', start: 'Mage', audience: 'sheet' }`,
     pushed after `extras`): every line's right edge is left of `[data-sheet-stats]`'s left edge, and
     `[data-sheet-stats]` shows `Class`.
   (Today L = 24 fails: lines past the 7th are cut by `.inv`'s `overflow: hidden`.)

`tests/e2e/rpg.mjs:224`, `:232`, `:1347` read `[data-sheet-tokens]`'s presence and `innerText`: unchanged by 6.4 (the
hidden more line adds no text). Run `rpg`, `bank`, `counters`, `popups` and `hostlayout` after the build.

### 6.9 Docs and changelog

- `docs/SPEC.md`, the player-menu paragraph (`:1718-1723`): after "👥 Their sheet (`I`: 👥 Players, …", add "open at that
  player's row, in sight (`src/lib/insight.ts`)"; after "📺 Show their sheet", add "every token line fits: in columns
  and smaller as there are more, `+N more` past that (`src/lib/sheetfit.ts`), never a cut line". At the Bank's
  ＋ New token… (`:2852`): "the box comes into view where the Bank scrolls".
- `docs/hosting.md:523-524` (`Shift+I`'s sheet): "With many tokens the sheet puts them in columns and makes the lines smaller so all
  of them show." `:869` (Player cards): "👥 Players opens at that player's row."
- `docs/TOKEN-BANK-SPEC.md` and `docs/HOST-UX-SPEC.md`: no change (this section is the record).
- `CHANGELOG.md`, under `## Unreleased`, each with its commit:
  - `### Fixed`
    - `Players: 👥 Their sheet (I) opens 👥 Players at that player’s row in one window. It used to open scrolled to the wrong place, with the player asked for out of sight. ✎ Rename… and a game with no tokens the same.`
    - `Bank: ＋ New token… brings the 💠 New token box into view when the Bank is scrolled down, so the name you type is in sight; a question the Bank asks and “… is ready: click who gets it” the same.`
    - `Sheets: 📺 Show their sheet (Shift+I) no longer cuts off a player’s tokens. With many, they go into columns and smaller lines so all of them show; past what fits at the smallest size, the last line says “+N more”.`
  - `### Changed`
    - `Sheets: a player with no stats has their tokens across the whole of 📺 their sheet.`
  - 6.5 has no line (nothing a host can see).

### 6.10 Build order

Each step is one commit to `main`, with its changelog line where 6.9 has one (steps 1 and 5 have none); after each: `npm run build`, `npm run check`, `npm test`,
`npm run check:e2e`, `npm run format`, then the e2e files named. `npm run gate` once at the end, in the background.

1. `insight.ts` and its test. Nothing uses it yet. Title: `Lib: intoSight, a row brought into view and held there while its box settles`.
2. 6.2: `PlayerCard`, `PlayerList` (`flashRow`, `rename`), `Play.svelte`'s `read()`, the scroll margins on `.player`,
   `.pc`; `bank.mjs` sections 1 to 3 (with `eight`, `extras`, `inside`, `inSight`).
   Run `bank`, `counters`, `popups`, `hostlayout`.
   Title: `Players: 👥 Their sheet opens at that player’s row in one window`.
3. 6.3: the three attaches in `Bank.svelte` and its `.ask` / `.wait` scroll margin, `PlayerCard.svelte:480` and its
   `.ask` scroll margin; `bank.mjs` section 4. Run `bank`, `prizes`.
   Title: `Bank: the New token box and its questions come into view where the Bank scrolls`.
4. 6.4: `sheetfit.ts` and its test, then `PlayerSheet.svelte`; `bank.mjs` section 5. Run `bank`, `rpg`. Look at the
   sheet by eye with 3, 12, 24 and 80 tokens, with and without stats, and with long names.
   Title: `Sheets: 📺 Show their sheet fits every token, in columns and smaller lines`.
5. 6.5: `anchored.ts` and its test. Run `popups`, `counters`, `bank`.
   Title: `Menus: a box with no place yet stays hidden until it has one`.
6. Docs, then the gate. Title: `Docs: sheets and the Bank’s box in sight`.

**Not in this build**, to file: more stats than fit the sheet at 20 px (they are clipped at the stats column's foot,
where today they run out of the sheet); `anchored.ts`'s one-step correction under a scaled ancestor (`:207-212`, not
reached by any box today); ＋ Give a token… on a card inside 👥 Players, the ✎ Edit screen's `TokenPop` in a show, and
windows narrower than 1280 were not measured.

### Calls made (owner may veto)

- **"Token sheet … opens off screen" is taken as 👥 Their sheet in one window**, with the Bank's New token box as the
  second case; both are fixed, so either reading is covered. Why: it is the only token "sheet" that opens as a window
  on the host's side, it fails in an ordinary 8-player game, and it is fine with an audience window.
- **The whole row comes into view, not only the card** (the name with the tokens), and the top of it when it is taller
  than the box. Why: the name says whose sheet it is.
- **The hold lasts 1.2 s and ends at the host's first touch, wheel or key in the box.** Why: the box changes size once,
  a frame after opening; the host has the last word after that.
- **`intoSight` scrolls the one box itself instead of calling `scrollIntoView`.** Why: `scrollIntoView` puts a row under
  👥 Players' sticky head and scrolls the boxes around it too (the host panel, the page).
- **No setting for the 📺 sheet's density, and no pages.** It fits by itself, and `+N more` is the last resort at 20 px.
  Why: a setting would be a second home for something with one right answer; 20 px is the smallest that still reads on
  a 720p stream. Veto if you would rather have the sheet page through the rest on a repeated `Shift+I`.
- **`+N more`** as the words (the plates say `+N`). It counts only lines viewers may see.
- **With no stats the tokens take the whole sheet** instead of leaving the right half empty. A visible change for
  every such sheet, hence its `Changed` line.
- **Stats shrink with the token lines but get no `+N more`.** Why: nobody reported it, and it keeps this part small.
- **D hides a box only when it has never had a place**, instead of hiding every box until placed. Why: hiding first
  would stop a box's own field taking the focus as it opens.
- **The e2e checks go in `bank.mjs`**, not `popups.mjs`: its game has tokens already, and adding tokens to `popups.mjs`
  changes the tools row its other checks measure.

---

# 7. Videos on the stage during a game

**Status:** ready to build. Nothing here is built and nothing was run: every claim is read from code, in `main` at
`0d89e06c`. Every line number comes with the function's name or the words on the line: **find the place by those**, not
by the number.

**The request.** A video file can be put on the stage during a game the same three ways a picture can: dropped on the
stage, `Ctrl+V`, and a line in the stage's menu that opens the file chooser.

**Settled (the owner's answers and the calls made for this section):**

- A dropped video **waits paused on its first frame**. Space, or ▶ on its Playing now row, starts it.
- **Videos only.** A sound file dropped on the stage is refused, as today.
- **Board-game rounds are left out** (they have no stage items: `stageMoment` returns null, `src/lib/stageitems.ts:37-39`).
  Adventure rounds keep their own drop (a hidden object, `Play.svelte` `dropOnStage`, `:4965`) untouched.
- A video this browser may not play gets **a warning toast that names no file**. No 🔄 Convert during the show.
- **The arrows keep seeking** while a video or sound is on screen. A stage video is moved by dragging.
- **The slide's video player is reused** (`src/lib/slide/MediaPlayer.svelte`). No new player, no new sync message, no new
  window, no new box.

**The rules this section keeps.**

- One window: the host panel, the toasts, the 📜 Log, the menus and the Playing now rows are on stream. Nothing new
  names a file. A video is "a video", its row is "Stage video".
- The stage keeps its size. The video is an item inside the 1920×1080 stage; its controls are the Playing now rows
  that exist (`src/play/MediaControls.svelte`, drawn at `HostPanel.svelte:2001`).
- Older saves keep working. **No saved field is added or changed** (7.3).
- Every add is one undo step.
- Phones and the buzzer room are not touched: stage items are never sent to them (`stageItems` is read only by the
  host's and the audience window's code), so an older phone page or room sees nothing new.

**Three things the builder checks in a browser first** (read from code, not run):

1. A `<video preload="auto">` that never played shows its first frame in the tests' Chromium, in the host's window and
   in the audience window (7.4 depends on it). If the audience window shows black until its first click, say so in the
   build notes and stop: do not add an autoplay-and-pause trick without asking.
2. Two windows, a video dropped: the session with the new item can reach the audience window before the file does.
   `SlideView` then swaps `MissingMedia` for `MediaPlayer` under the same id (`SlideView.svelte:115-121`). Check the
   audience's row ends up there and not "missing" (the old one's `unregisterMedia` must not delete the new row). If it
   is lost: `unregisterMedia(id, handle?)` does nothing when `entries.get(id)?.handle` isn't the handle given, and
   `MediaPlayer` and `MissingMedia` pass the handle they registered (keep it in a `const` in their `onMount`). Add a
   unit case for it in `mediactl.svelte.test.ts` and say so in the build notes.
3. With a stage video picked (its `.hit` box has the keys after a click), Space reaches `Play.svelte`'s `case ' '`
   (`:7391`) and nothing else takes it first.

---

## 7.1 Today

A video on the stage already works from end to end. Only the three ways in refuse it.

- **Model.** A stage item is a plain `SlideElement` in `Session.stageItems[key]`. The key is `stageMoment()`'s
  (`src/lib/stageitems.ts:31-66`), or `STAGE_EVERY` for 📌 On every screen. `asStageItem` (`:342-345`),
  `stageMediaIds` (`:113-130`) and `itemNoun` (`:443-446`, "video") already know a video.
- **Drawing.** `StageItems.svelte:39` draws the items with `SlideView`, and `SlideView.svelte:114-121` draws a video
  with `MediaPlayer`. So a stage video registers with `mediactl`, has a Playing now row, and Space / ← → / M reach it
  (`Play.svelte` `firstMedia`, `:1581`; the keys at `:7391-7410`).
- **Ways in that work today.** A video copied in the editor and pasted with `Ctrl+V` (`pasteItems`,
  `src/play/host/stageops.ts:118-136`), and ⚙ Advanced edit's 🎞️ Video.
- **Ways in that refuse it.**
  - Drop: `dropItems` → `putPictures` → `addPictureFile` (`Play.svelte:5612-5617`, `:5595-5610`;
    `stageops.ts:51-58`) throws for anything but a picture.
  - `Ctrl+V`: `onPaste` keeps only `image/` files (`Play.svelte:5629`).
  - The menu: `pickPicture` uses `pickFile(ACCEPT.image)` in one window and `MediaPicker kind="image"` in two
    (`Play.svelte:5574-5588`, `:8188-8204`).
- **What already covers a stage video and is not touched:** the file reaching the audience window (`sendMedia`,
  `src/lib/sync.svelte.ts:209-220`; the effect at `Play.svelte:5514-5527` sends the game again); playback commands to
  both windows with the host's copy muted (`mediaCommand`, `sync.svelte.ts:543-548`; `mediactl.svelte.ts:187`, `:217`,
  `:303`); the audience window opened again (`sync.svelte.ts:295-306`); ⬛ Be right back (`Play.svelte:1281-1313`);
  🔇 Stop sounds; the action log; Resume; load repair (`repairStageItems`, `src/lib/session.ts:3344`).
- **A covered video is safe.** Viewers get a card, never a blur (`SlideView.svelte:166-175`), and no player is made
  for them until it is shown.

What is wrong or missing for a video, beyond the three ways in:

1. No size from the file: `newVideoEl` is a fixed 1440×810 box (`src/lib/model.ts:2243-2245`).
2. It would play at once, with sound: `PLAYBACK.autoplay` is true (`model.ts:2237`).
3. A 📌 pinned stage video registers before a clue's own video, so the keys would go to it (`keyTarget` takes the first
   row, `mediactl.svelte.ts:134-138`), and two rows read "Video 1" and "Video 2" with nothing saying which is the
   stage's (`MediaControls.svelte:47-54`).
4. The words are a picture's: `sayAdded` says "the arrows move it" (`stageops.ts:48`); `ItemHandles` names every item
   that isn't text "Picture" (`src/play/ItemHandles.svelte:78`); `itemMenu`'s heading wears 🖼️ (`stageops.ts:350`).
5. A stage video starts over whenever its screen comes back: places are kept only inside a clue, a Final, a slides
   round or the tiebreaker (`unregisterMedia`, `mediactl.svelte.ts:255`; the scope is `''` on the board, a title card
   and the end, `src/play/AudienceView.svelte:641-648`).
6. A stored file that fails to decode has a row that says "Couldn't load this media." with a "▶ Open link ↗" button
   that does nothing, as it has no link (`MediaControls.svelte:98-103`).

## 7.2 What the host sees

- **Drop** a video file on the stage (any moment that takes a picture today): the video goes on where it was dropped,
  at its own shape, up to 1100×700, picked, **paused on its first frame**. Several files dropped at once go on 40 px
  apart, pictures and videos mixed, each video paused.
- **`Ctrl+V`** with a video file copied (in Explorer or Finder): the same, in the middle of the stage.
- **The stage's menu** (right-click the stage or a tile; the same lines wherever `stageAdding` puts them): a new line
  under the picture line, **🎞️ Video here…** (opened at a point) or **🎞️ Add a video…** (opened with no point).
  In one window it opens the computer's own file window. In two windows it opens the picker that 🖼️ Picture here…
  opens, listing the game's videos.
- **Playing it.** Its row in Playing now reads **Stage video** (🎞️), with every control a slide video's row has.
  While the stage video is picked, **Space, ← →, M** are its. When nothing is picked the keys go to the slide's own
  media first, then to a stage video. Its right-click menu has **▶ Play** / **⏸ Pause** and **⏮ From the start**.
- **Moving it.** Click picks it, drag moves it, the handles resize it, the knob turns it, as a picture. The arrows
  seek (they do for every picked item while any video or sound is on screen: `Play.svelte:5912-5913`, unchanged).
- **Enter or a double-click** opens ⚙ Advanced edit on it, as for a pasted video today (`stageops.ts:355-356`).
- **Cover, 📌 On every screen, Lock, Duplicate, Copy, Delete**: as a picture. Covered then shown, it is there paused.
- **Its place.** When its screen goes and comes back, or Undo and Redo take it off and put it back, it is where it
  was, paused (7.7). A 📌 pinned one stays drawn from screen to screen and keeps playing.

## 7.3 Model

No saved field is added. A stage video is a `VideoEl` as the editor makes, with three values set:

- `autoplay: false` (it waits).
- `w`, `h` from the file (7.4), `x`, `y` from where it was dropped.
- `name: QUIET_NAME.video` ("Video", `src/lib/layerlabel.ts:96`), so ⚙ Advanced edit's Layers never shows a file's name.

`loop`, `muted`, `volume` and `fit: 'contain'` are `newVideoEl`'s.

One runtime-only field, never saved, never in the session: `MediaState.stage?: true` (`mediactl.svelte.ts:11-39`),
"a host's item on the stage, not the slide's own media". The audience window reports its rows whole
(`AudienceApp.svelte:200-202`), so the field reaches the host's `remoteMedia` with no change to sync.

**Older saves, repair, migration.** None needed. `stageItems` already admits a video, `repairElement` repairs one, and
`autoplay: false` is a value every version reads. A save made with this build and opened in an older one shows the
video paused with a row named "Video". A video pasted onto the stage (before this build or after) keeps
`autoplay: true`, the maker's own setting from the editor, not changed: it plays by itself the first time its screen
comes up, as it did. Once it has started there (no longer `waiting`, so `keepsPlace` holds and 7.7 keeps it), it comes
back paused where it was when its screen comes back, as a dropped one does (Calls made 5); its autoplay doesn't start it
again (`restore`'s pause sets `MediaPlayer`'s `told`).

## 7.4 The ways in

### `src/lib/media.svelte.ts`: the video's size

Next to `slideImageSize` (`:641-652`), add:

```ts
/**
 * A game video's size as a new stage video: up to 1100 × 700 (and 1.5× its own size), 960 × 540 when it can't be read.
 * `read`: 'yes' the browser read its picture; 'no' it refused the file, or found no picture in it; 'slow' no answer in 3 s.
 */
export function slideVideoSize(id: string): Promise<{ w: number; h: number; read: 'yes' | 'no' | 'slow' }>
```

- A detached `document.createElement('video')`, `preload = 'metadata'`, `muted = true`, `src = mediaUrls[id]`.
- `onloadedmetadata`: with `videoWidth` and `videoHeight` above 0, scale by
  `Math.min(1100 / videoWidth, 700 / videoHeight, 1.5)` and resolve `read: 'yes'`; else 960×540, `'no'`.
- `onerror`, or no `mediaUrls[id]`: 960×540, `'no'`. A 3000 ms timer: 960×540, `'slow'`.
- Resolve once. Then `removeAttribute('src')` and `load()`, so the file isn't held open.

### `src/lib/stageitems.ts`: the item

After `livePictureItem` (`:329-334`):

(`newVideoEl` joins the imports from `./model`; `QUIET_NAME` is imported already, `:22`.)

```ts
/** A video put on the stage at its size (`size`, from the file), where it was dropped: it waits, paused, for the host. */
export function liveVideoItem(media: Id, size: { w: number; h: number }, at?: { x: number; y: number }): SlideElement {
  const el = { ...newVideoEl(media), w: Math.round(size.w), h: Math.round(size.h), autoplay: false };
  return { ...el, ...centredAt(at, el.w, el.h), name: QUIET_NAME.video };
}
```

### `src/play/host/stageops.ts`: the steps

- `sayAdded` (`:48`) says, for a video or a sound item:
  "Video added to the stage, picked: Space plays it, drag it to move it, Delete takes it off" (`Noun(el)` first, as
  today). A picture and a text box keep today's words.
- Rename `addPictureFile` (`:51-58`) to **`addStageFile`**, same arguments, returning
  `Promise<{ el: SlideElement; mayNotPlay: boolean }>`:
  - A `File`: `refusal(file, ['image', 'video'])`. A nameless `Blob` (📋 Paste a picture's): a picture only, with
    today's words.
  - `addMediaFile(..., { quiet: true })` as today. Then by `ref.kind`: `'image'` → `addPicture` (`mayNotPlay: false`);
    `'video'` → `addVideo`; anything else throws `new Error('That isn’t a picture or video.')`.
  - Do **not** call `checkAdded`: its toast names the file and its type (`src/lib/shrink/checks.svelte.ts:76-77`).
- New, beside `addPicture` (`:61-66`):

  ```ts
  /** A video already in the game put on the stage, at its own shape, paused. */
  export async function addVideo(game: Game, session: Session, key: string, media: string, at?: At): Promise<{ el: SlideElement; mayNotPlay: boolean }>
  /** (The step itself, with the size known: no file is read here.) */
  export function placeVideo(session: Session, key: string, media: string, size: { w: number; h: number }, at?: At): SlideElement
  ```

  `placeVideo` is `liveVideoItem`, then `logged(session, 'Put a video on the stage', () => addItem(session, key, el))`,
  then `sayAdded(el)`. `addVideo` awaits `slideVideoSize(media)`, calls `placeVideo`, and returns
  `mayNotPlay = read === 'no' || (read === 'slow' && !canPlay(mime))`, where `mime` is the file's in `game.media`
  (`canPlay` is `media.svelte.ts:830`; no ref found: `false`).
- `itemMenu` (`:336-381`):
  - The heading's icon: 🔤 text, 🎞️ video, 🔊 sound, 🖼️ the rest (`:350`).
  - `run` gains `playing?: { paused: boolean; toggle: () => void; restart: () => void } | null`. When it is given and
    the item is a video or a sound, two lines go right under the heading, before the edit line:
    `{ label: paused ? '▶ Play' : '⏸ Pause', keys: 'Space', onclick: toggle }` and
    `{ label: '⏮ From the start', onclick: restart }`. They are not log steps (playback isn't in the session).

### `src/play/Play.svelte`

- **`putPictures` → `putFiles`** (`:5594-5610`). Same shape, calling `addStageFile`. For each file:
  1. Before the `await`, when `fileKind(f) === 'video'` (`src/lib/mediadrop.ts:36`; a `File` only) and `f.size` is
     over 50 MiB: `toast('Putting the video on the stage…', 60000)`. (Storing a big file takes a while, and nothing
     showed meanwhile: `addMediaFile` awaits the write, `media.svelte.ts:452`.) Every path below ends in a toast that
     takes its place.
  2. On success: `stageSel.id = el.id` only when `momentKey === key` still. Then, for a video, one toast, the first
     that applies:
     - `mayNotPlay`: `'⚠ This browser may not play that video. Try converting it to MP4 (H.264)'`, 6000. (Not "🔄 Convert
       it in the editor's 🖼️ Media": a file added during the show goes into `app.playGame`, a clone of the game
       (`app.svelte.ts:13`, `App.svelte:331`), never into the editor's, so the editor's 🖼️ Media doesn't have it. The
       words are `useFile`'s quiet warning's, `mediadrop.ts`, for a video.)
     - `momentKey !== key`: `'The video is on the screen you dropped it on'`, 4000.
     - else: `'Video on the stage, paused: Space plays it'`, 3000.

     A picture toasts nothing, as today.
  3. On a throw: in two windows the error's own words, as today; in one window
     `'That file isn’t a picture or video that can go on the stage'` (`:5607`'s words, widened).
- **`dropItems`** (`:5612-5617`) calls `putFiles`. Its comment says "a picture or video".
- **`onPaste`** (`:5629`): keep the files whose `fileKind(f)` is `'image'` or `'video'` (by type or by name: a copied
  `.mkv` often has no type). Then `putFiles(files)`.
- **`pasteFromMenu`** (`:5647-5662`): it still reads pictures only (the browser's `clipboard.read()` gives no video
  file). Its toast becomes `'No picture copied: copy one first (or drop a picture or video file on the stage)'`. The
  line stays 📋 Paste a picture.
- **`stageAdding`** (`:5540-5554`): after `addpic`, a line
  `{ id: 'addvideo', label: at ? '🎞️ Video here…' : '🎞️ Add a video…', ...off, onclick: () => pickFor('video', at) }`.
  `pickPicture(at)` (`:5574-5588`) becomes `pickFor(kind: 'image' | 'video', at)`; the picture line calls
  `pickFor('image', at)`:
  - One window: `pickFile(ACCEPT[kind]).then((f) => f && putFiles([f], at))`.
  - Two windows: `picturePick` (`:5509`) gains `kind`, and the picker at `:8188-8204` is `<MediaPicker kind={pp.kind} …>`
    whose `onpick` calls `addPicture(session, pp.key, id, pp.at)` or, for a video,
    `addVideo(game, session, pp.key, id, pp.at)`, then step 2 above with `pp.key` as `key` (the pick, and the video's
    toast). The picker also offers a link (its `LinkField`) and the game's linked videos (🌐): `slideVideoSize` reads a
    link's size as a file's (`mediaUrls[id]` is the link; a video's size needs no CORS), and `mayNotPlay` goes by its
    `mime` as for a file.
  - `closeForOneWindow` (`:5677`) already closes it when the audience window closes.
- **`itemMenuAt`** (`:5729-5744`) passes `playing`: the item's row in `nowRows` (`:1653`), if there is one, as
  `{ paused, toggle: () => mediaCommand({ el: id, op: 'toggle' }), restart: () => mediaCommand({ el: id, op: 'restart' }) }`.
- **`firstMedia`** (`:1581-1583`) passes `stageSel.id` to `keyTarget` (7.5).

### `src/play/ItemHandles.svelte:78`

In `named`, its `noun`: `el.kind === 'text' ? 'Text box' : el.kind === 'video' ? 'Video' : el.kind === 'audio' ? 'Sound' : 'Picture'`.

## 7.5 The keys and the row

### `src/lib/mediactl.svelte.ts`

- `MediaState.stage?: true` (7.3).
- `keyTarget` (`:134-138`) takes a second argument, the picked stage item's id:

  ```ts
  export function keyTarget<T extends MediaState>(rows: [string, T][], picked?: string | null): [string, T] | undefined {
    const live = rows.filter(([, s]) => !s.missing && !gameSound(s));
    const mine = picked ? live.find(([id]) => id === picked) : undefined;
    if (mine) return mine;
    // (The slide's own media first: a 📌 pinned stage video comes up before a clue's and would take its keys.)
    const order = [...live.filter(([, s]) => !s.stage), ...live.filter(([, s]) => s.stage)];
    return order.find(([, s]) => !s.silent) ?? order[0];
  }
  ```

### The label and the flag, handed down

- `StageItems.svelte:39`: `<SlideView … stage />`.
- `SlideView.svelte`: a prop `stage = false` ("the host's items on the stage: their media's rows say so"). `label()`
  (`:63-67`) returns `'Stage video'` / `'Stage sound'` for a video / a sound when `stage`; an embed keeps its name.
  It passes `{stage}` to `MediaPlayer` (both uses, `:117`, `:130`) and `MissingMedia` (`:120`).
- `MediaPlayer.svelte`: a prop `stage = false`; the state it registers (`:146-158`) gets `stage: stage || undefined`.
  `MissingMedia.svelte:16-27` the same. `YouTubeEmbed` and `PlayerEmbed` are left alone (a pasted online player keeps
  its site's name and today's key order).
- `MediaControls.svelte:39`: `keyTarget(items, stageSel.id)` (`stageSel` from `./stagepick.svelte`), so the row whose
  tooltips name the keys is the one the keys reach. Two stage videos read "Stage video 1", "Stage video 2" (`names`,
  `:47-54`, unchanged).

**Why the picked one has the keys.** A stage video is picked as it lands, and the toast says "Space plays it". Delete
and Enter are already the picked item's. Esc puts it down, and the keys are the slide's again.

## 7.6 A file that won't play

- The warning toast in 7.4 (it names nothing). The video still goes on: the host may know better than the browser's
  first answer.
- `MediaControls.svelte:98-103`, a failed row: when it is not YouTube's and has **no** `openUrl` (a stored file), the
  message is "This video won’t play in this browser." ("This sound…" for `m.kind === 'audio'`) and there is no button.
  A row with a link keeps "Couldn't load this media." and ▶ Open link ↗ (`tests/e2e/links.mjs:577` checks those words).
- No 🔄 Convert in play, and no check queue: `checks` runs in the editor only (`checks.svelte.ts:88`).

## 7.7 Its place when its screen comes back

In `mediactl.svelte.ts`:

- `const keptStage = new Map<string, Kept>()`, beside `kept` (`:94`). `mediaScope` (`:99-104`) does **not** clear it.
- `unregisterMedia` (`:250-262`): when `st.stage` and `keepsPlace(st)`, store under the same key `kept` uses
  (role, a colon, the id) and skip today's `kept` branch (a stage item always comes back paused, inside a clue too):

  ```ts
  keptStage.set(`${e.role}:${id}`, { time: st.time, muted: st.muted, volume: st.volume, loop: st.loop, paused: true, stage: true });
  ```

  (`Kept` gains `stage?: true`.) Otherwise today's code.
- `registerMedia` (`:181-197`): `const k = kept.get(key) ?? (state.stage ? keptStage.get(key) : undefined)`; delete from
  both. The rest (`restoring`, `restore`) is today's: it seeks once the length is known and pauses.
- `restore` (`:221-240`): after the seek and pause, a `k.stage` entry is deleted from `restoring` at once, not held
  1.5 s more. (That hold re-pauses an autoplay that starts a moment later; a stage row's own autoplay is already stopped,
  as the pause set `MediaPlayer`'s `told`. Held, it would pause the video again when the host presses Space or ▶ right
  after `Ctrl+Z`, as `mediaCommand` doesn't clear `restoring`.)
- `mediaScope` clears `restoring`. A stage row coming back with its screen registers after the new scope is set
  (`AudienceView.svelte:638`, an `$effect.pre`, runs before the items mount), so its entry is not lost; the board / clue
  check in `stagemedia.mjs` (7.11) is what fails if that order ever changes.
- `export function forgetStageMedia(): void` clears `keptStage`. `Play.svelte` calls it in its `onMount` (a new show,
  or a game resumed, starts clean); the unit tests call it between cases.

So: a video on the board, played to 0:40, a clue opened and closed: the board comes back with the video at 0:40,
paused. Delete then `Ctrl+Z`: the same. Each window keeps its own copy's place (the audience window's module is its
own); a reload of the page, or 🚪 Exit and Resume (the game screen mounts again), forgets them, and the video is at its
first frame. (One window whose audience window opened in between registers it under another role, `mirror`, and finds
nothing kept: it starts at its first frame. Not worth more.)

## 7.8 One window

Everything new that can be on stream, and what it says:

| Where | Words |
| --- | --- |
| Step (Undo's tooltip, 📜 Log) | "Put a video on the stage"; the others are `itemNoun`'s already: "Move a video", "Take a covered video off the stage" |
| Toasts | the five in 7.4 and the widened paste toast: none has a name or a type |
| Playing now row | "Stage video", "Stage video 2" |
| Item's menu heading | "🎞️ Video on the stage" |
| Screen reader | "Video added to the stage, picked: …", "Video 1 on the stage" |
| ⚙ Advanced edit's Layers | "Video" |
| The `<video>`'s tooltip | "Play Stage video" |

- In one window the menu line opens the computer's own file window, never the picker (it lists the game's files by
  name), as 🖼️ Picture here… (`Play.svelte:5576-5581`).
- A file the game has already is used without a toast naming it (`addMediaFile`'s `quiet`).
- A refusal in one window never repeats the error's words (they name the file).
- A covered video: viewers see its card; no player, no row, no sound, until it is shown.

## 7.9 The stage keeps its size

Nothing is drawn outside the stage's 1920×1080. A stage video adds one Playing now row to the panel, as a slide's
video does. `tests/e2e/hostlayout.mjs` and `tests/e2e/stagemedia.mjs`'s 1280×720 check measure the stage with rows up:
run both after step 3, and add to `stageitems.mjs` that the stage's box (`stageBoxIn(page)`'s bounding box: CLAUDE.md,
big parts by the hook helpers, not classes) measures the same before the drop and after, its row up.

## 7.10 What stays as it is

- Sound files on the stage by drop: refused ("isn’t a picture or video file"). A sound pasted from the editor still
  works, and now reads "Stage sound".
- Board-game rounds: no stage items. Adventure rounds: their own drop, hidden objects.
- The arrows: seek while any media row is on screen. So on a screen with a stage video, a picked picture is moved by
  dragging too. Docs say so (7.12).
- 💠 Make it a token… on a video: today's line, an empty draft (`src/editor/tokenitem.ts:20`).
- Storage: no room check before a big file. A file that can't be stored lives in memory, as any file added in play
  (`putMedia`, `media.svelte.ts:103-109`).

## 7.11 Tests

**Unit**

- `src/lib/stageitems.test.ts`: `liveVideoItem`: `kind` video, `autoplay` false, named "Video", its size rounded,
  centred on the point, kept on the stage at a corner.
- `src/lib/mediactl.svelte.test.ts`:
  - under "the row the host’s keys reach": a slide's video after a stage video → the slide's; only a stage video →
    it; the picked id → that row, even with a slide's video up; a picked id with no row → the usual one; a slide's
    silent loop and a stage video with sound → the stage video.
  - a new block, "a stage video when its screen comes back": registered with `stage`, played, unregistered in scope
    `''`, registered again → restored at its time, paused; the same across a `mediaScope` change; then `applyLocal`
    `play` right after it is put back → its handle's `play` is called and a later `updateMedia({ paused: false })`
    calls no `pause` (no 1.5 s hold); a slide's clip in scope `''` is still not kept; one still `waiting` is not kept;
    `forgetStageMedia` forgets.
- `src/play/host/stageops.test.ts`:
  - under "stage items said to a screen reader": `placeVideo` says "Video added to the stage, picked: Space plays it,
    drag it to move it, Delete takes it off", and its step is "Put a video on the stage"; Undo takes it off, Redo puts
    it back.
  - `itemMenu` for a video: the heading "🎞️ Video on the stage"; with `playing` given, ▶ Play (or ⏸ Pause) and
    ⏮ From the start come first; without it, neither; a picture never has them.

**E2E**, with a clip from `tests/e2e/mediafixtures.mjs` (`clip`), its file named with `zqxw` as the pictures are.

- `tests/e2e/stageitems.mjs` (no sound needed, nothing is played here):
  - `:200` and `tests/e2e/hosting.mjs:163-165`: the menu's lines now have "🎞️ Video here…" after the picture line.
  - In "One window: … dropped on the board" (`:196`): a video dropped the same way is centred where it was dropped,
    at the clip's shape (`clip`'s default 320×240 WebM goes on at 480×360: 1.5×, the cap), its `<video>` is `paused`
    at `currentTime` 0 a second after its `readyState` reaches 1 (`MediaPlayer`'s `onmeta` is where an autoplay starts: this test's
    Chromium has no autoplay flag, so a wrong `autoplay: true` plays it muted), a row "Stage video" is in Playing now,
    the toast (`toastsIn`) is "Video on the stage, paused: Space plays it", and `noNames()`.
  - A `.txt` dropped in one window: the nameless refusal. A `.wav` (`wav`): the same.
  - A `paste` event whose `clipboardData.files` holds the clip: one more video. `noNames()`.
  - 🎞️ Video here… in one window: `page.waitForEvent('filechooser')`, set the clip, the video lands at the point.
  - Two windows, in "The audience window closes: …" (`:786`), beside its 🖼️ Picture here… checks (`:847-849`):
    🎞️ Video here… opens the picker listing the game's videos (the clip, by its `zqxw` name: two windows may name
    files); the audience window closing shuts it.
  - Cover it: the audience window (or one window's stage) has no `<video>` and no row; show it: it is there, paused.
  - `Ctrl+Z` takes it off and its row goes; Redo brings it back paused.
  - In "A drag is saved once it’s let go" (`:479`), which reloads and resumes already (`:524-528`): a video dropped
    before the reload is back after it, its `<video>` with a `src` and a "Stage video" row (not "missing").
  - The stage's box (`stageBoxIn(page)`, `helpers.mjs`: not a class) measures the same before the drop and after
    (7.9).
- `tests/e2e/stagemedia.mjs` (it launches with `--autoplay-policy=no-user-gesture-required`):
  - A video dropped on a clue that has its own video: nothing picked, Space plays the clue's; the stage video
    picked, Space plays the stage's, and its row's ▶ tooltip is "Space".
  - Two windows: Space with it picked plays it in the audience window with sound (`muted` false there) and the host's
    copy is `muted`.
  - Its menu: ⏸ Pause pauses it in both windows; ⏮ From the start plays it again from its start (`applyLocal`'s
    `restart` seeks and plays: `currentTime` under 1 s just after, not `paused`).
  - A 📌 pinned stage video playing, a clue opened: it goes on playing (same element, `currentTime` grows).
  - A stage video on the board at some time, a clue opened and closed: back at that time (within a second), paused;
    then Space at once plays it and it is still playing 2 s later (no re-pause).
  - A stage video played to some time and paused, Delete, `Ctrl+Z`: back at that time (within a second), paused.
  - A stored file that can't be decoded (a `.mp4` of noise: `noise`): the warning toast on the drop, and its row says
    "This video won’t play in this browser." with no button.
- `tests/e2e/hostlayout.mjs`: run, not changed (it puts no video on the stage: nothing it measures moves).

`node scripts/e2e-shard.mjs --check` stays green: no e2e file is added.

## 7.12 Docs and changelog

- `src/play/hostkeys.ts:226-233`: the group's title becomes `'Pictures, videos and text on the stage'`; the first row's
  text `'🔤 Text here…, 🖼️ Picture here…, 🎞️ Video here…, 📋 Paste a picture; a picture, video or text box put there: its menu (cover, duplicate, delete…)'`;
  the `Ctrl+V` row `'Put a copied picture or video file on the stage (one dropped on it goes on too), or a copy of an item copied with Ctrl+C'`;
  a new row `['Space', 'A video on the stage, picked: play or pause it (← → seek it, M mutes it). Nothing picked: the slide’s own video or sound first']`.
  No test and no doc looks the group's title up (`docs/hosting.md`'s heading "Pictures and text on the stage", and
  `docs/HOST-UX-SPEC.md:624`'s mention of it, are the guide's, which keeps its heading), and `RENAMED` is for buttons:
  no line there. `src/play/menukeys.test.ts` stays green: the menu's new `keys: 'Space'` is a key the list has.
- `docs/keyboard-shortcuts.md:80-99` ("A picture or text box on the stage"): the heading becomes "A picture, video or
  text box on the stage"; a `Space` row ("A video: play or pause it; nothing picked, the slide's own video or sound
  first"); the `Enter` row "Edit it: a text box's words, the picture editor, or ⚙ Advanced edit for a video"; the
  `Ctrl+V` row "Put a copied picture or video file, or an item copied with `Ctrl+C`, on the stage (nothing needs to be
  picked)". The arrows row stays (the intro above the table already says they seek a video or sound on screen).
- `docs/hosting.md:205` and `:265-267`: add **🎞️ Video here…**; "You can also drop a picture or video file on the
  stage, or copy one and press `Ctrl+V`. A video waits paused on its first frame: with it picked, press `Space`, or use
  its **Stage video** row in Playing now. Drag it to move it (the arrows seek)." In **Its menu** (`:274-278`): a video's
  ▶ Play / ⏸ Pause and ⏮ From the start, and its `Enter` opens ⚙ Edit the video…. `:298` (one window): the video line
  opens a file from your computer too.
- `src/play/host/stagemenu.ts:8`'s comment: 🎞️ Video here… beside 🖼️ Picture here….
- `docs/SPEC.md`: *Adding* (about `:1782-1788`): the video line, drop and `Ctrl+V` for a video, paused, its size,
  the toasts; *In one window* (about `:1850`): the video line and the nameless words; §6.7 (`:2665`): the keys go to a
  picked stage video, else the slide's media before a stage item's (`keyTarget`); "Stage video"; a stage item's place
  is kept, paused (`keptStage`); the failed row's words for a stored file.
- `docs/streaming-sound.md:7`: "a video put on the stage" in Playing now's list.
- `CHANGELOG.md`, under `## Unreleased`:
  - `### Added`: `Stage: a video file can go on the stage during a game, as a picture can. Drop it on the stage, copy the file and press Ctrl+V, or right-click the stage for 🎞️ Video here…. It goes on at its own shape, paused on its first frame: Space plays it while it's picked, and its Stage video row in Playing now has the rest. Cover it, pin it to every screen, resize it and turn it as a picture.`
  - `### Changed`: `Playing now: a video or sound you put on the stage reads Stage video or Stage sound. Space, ← → and M go to the slide's own video first, unless the stage one is picked.`
  - `### Changed`: `A video on the stage is where you left it, paused, when its screen comes back (and after Undo and Redo), not back at its start.`
  - `### Fixed`: `Playing now: a video or sound file this browser can't play says so, with no Open link button that did nothing.`

## 7.13 Build order

Each step is one commit to `main` with its changelog line under `## Unreleased`. After each: `npm run build`,
`npm run check`, `npm test`, `npm run check:e2e`, `npm run format`; then the e2e files the step names
(`node scripts/e2e-shard.mjs <name> --quiet`). `npm run gate` once at the end, in the background.

1. **Lib, nothing on screen.** `slideVideoSize`, `liveVideoItem`, `placeVideo` and `addVideo` in `stageops.ts`
   (unused yet), their unit tests. Title: `Stage: a video item's size and step, in lib`. No changelog line.
2. **The row and the keys.** `MediaState.stage`, `keyTarget`'s second argument and order, the `stage` prop through
   `StageItems` → `SlideView` → `MediaPlayer` / `MissingMedia`, `MediaControls` and `firstMedia` passing
   `stageSel.id`. Unit tests (the "row the host's keys reach" cases). In `stagemedia.mjs`, 7.11's first check (the
   clue's own video and a stage one, Space with and without it picked, the ▶ tooltip) with the stage video put there
   the way that exists: copied in the editor and pasted with `Ctrl+V` (`pasteItems`; it is picked as it lands), its
   `autoplay` unticked in the editor first. Step 3 changes that check to a drop. The first Changed line. Title: `Playing now: a stage video's row says so, and the slide's own media has the keys first`.
3. **The ways in.** The three browser checks at the top first. `addStageFile`, `putFiles`, `onPaste`, the menu line,
   `pickFor` and the picker's `kind`, the toasts, `sayAdded`, `ItemHandles`' name, `itemMenu`'s heading and play
   lines. `stageitems.mjs`, `stagemedia.mjs`, `hosting.mjs`, then `hostlayout.mjs`. The keys list and the docs. The
   Added line. Title: `Stage: a video file dropped, pasted or picked goes on the stage, paused`.
4. **The failed row.** `MediaControls.svelte:98-103`, its check in `stagemedia.mjs`; `links.mjs` still passes. The
   Fixed line. Title: `Playing now: a file that won't play says so, without a dead Open link button`.
5. **Its place.** `keptStage`, `restore`'s stage case, `forgetStageMedia`, the unit block, the two `stagemedia.mjs`
   checks it makes pass (the board / clue one with Space at once after, and Delete then `Ctrl+Z`). The second Changed
   line. Title: `Stage: a video on the stage keeps its place, paused, when its screen comes back`.
6. The gate.

**Not in this build**, to file:

- Sound files dropped on the stage (a speaker icon with a row). Stage items on board-game rounds.
- 🔄 Convert during the show (it needs `ConvertDialog` and `queueConvert` on `app.playGame`, and re-encoding makes a
  stream stutter).
- Adventure rounds: `Ctrl+V` and a menu line for a file there; the may-not-play toast on their drop (`droppedFile`,
  `src/play/rpg/hostops.ts:1421`, makes no check).
- A room check before a big file is stored (🔄's `roomFor`).
- A click on a stage video to play it: the pick box takes the click (`ItemHandles.svelte:378`), which is what lets it
  be dragged.
- `sayAdded` tells a picture "the arrows move it" even when a video on screen has the arrows.

## Calls made (owner may veto)

1. **A second menu line, 🎞️ Video here…, not one widened "Picture or video here…" line.** In two windows the line
   opens the picker, which lists one kind; ⚙ Advanced edit already has 🖼️ Picture and 🎞️ Video apart; and the picture
   line's words stay as hosts know them.
2. **While a stage video is picked, Space / ← → / M are its; otherwise the slide's own media comes first.** The owner
   said the arrows keep seeking; this says what they seek. Without it a 📌 pinned video would take the keys from every
   clue's own video, or (the other way) a video dropped on a clue with a video could never be played from the keys.
3. **A toast when a video lands: "Video on the stage, paused: Space plays it".** A picture lands silently, but a
   picture has nothing more to do. In one window it is on stream; it names nothing.
4. **The warning goes by what the browser read of the file, not by its type alone:** it shows when the browser refused
   the file or found no picture in it, or gave no answer in 3 s and the type says no. A type-only check warns on every
   MKV, most of which play.
5. **Its place is kept, and it always comes back paused** (7.7, step 5, a commit of its own so it can be dropped). The
   call "waits paused" was for the drop; this extends it to the screen coming back: never sound from a video nobody
   just started.
6. **Enter and a double-click open ⚙ Advanced edit** on a stage video, as on a pasted one today; they don't play it.
   Play is Space, the row, or the menu.
7. **A video over 50 MiB says "Putting the video on the stage…" while it is stored.** No room check, no refusal by size.
8. **It lands on the screen it was dropped on** even if the host moved on while it was stored, as a picture does
   today, and for a video a toast says so.
9. **A sound pasted from the editor reads "Stage sound"**, and a failed stored file's row changes its words on slides
   too (step 4): both fall out of the shared row, and are in the changelog.
10. **Tests go into `stageitems.mjs` and `stagemedia.mjs`**, no new e2e file: the first already drops pictures on the
    stage, the second already launches with sound allowed.
