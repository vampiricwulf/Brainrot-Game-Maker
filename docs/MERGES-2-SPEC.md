# Concept merges, round 2: the build spec

Status: the four merges were chosen by the owner on 2026-12-04, from the second concept-merge report (two judges per
candidate; each merge below is the one the judges corrected, not the one first proposed). The owner's answers to the
report's questions are in the block right below and win over everything after them. Nothing here is built yet. Line
numbers are those of `main` at 8c3ca26d. It follows `docs/CONSOLIDATION-SPEC.md`'s shape: each area says what it is
today, the one concept, every feature of every part kept or changed on purpose, the saved model and its migration, who
sees what, tests, docs and numbered build steps.

Which text wins:

1. The owner's answers (2026-12-04), below.
2. Part 4 (where areas meet) and Part 5 (the build order).
3. The areas (Part 3).
4. The report the merges came from.

How to read it:

- The areas are **R** (RPG objects' Talk and Shop), **M** (map screens hidden until you show them), **K** (a card button
  hands out one of the 🤫 Cards) and **P** (one Playing now list). Their steps are R1, R2… Inside an area, "§5" means
  that area's section 5 (R.5). These letters are this spec's own: CONSOLIDATION-SPEC's Area K (smaller items) is a
  different thing.
- "One window" means the host panel is on stream (no 📺 Audience window). "Two windows" means it isn't.
- Each step lands on `main` by itself, with its tests, `npm run format`, its changelog line under `## Unreleased` and a
  title `Area: what changed, in plain words`. Each push is a release (Part 5).
- A choice this spec makes that the owner hasn't is marked **(spec's choice)** and listed in Part 6. It is built as
  written unless the owner says otherwise.

---

## Owner's answers (2026-12-04)

These win over every other part of this spec.

- **R, ▶ Run all.** Run all **skips** 💬 Talk entries and 🛒 Open a shop entries. (Report question (a).)
- **R, changing an object's kind.** The Buttons list survives every kind change except to Scenery, 🚩 Arrival point and ⛔
  No-go area. The "throwing away" notice shrinks to those three. (Report question (b).)
- **R, the optional extension** (kinds that are only buttons become "Make it a…" presets): **not built.** (Report
  question (c).)
- **M** is built as the judges corrected it: only the "on the viewers' map" half joins the one record. Visited stays
  where it is. Undo gets its own per-world slice for screens. Old shows migrate. The verbs are 👁 Show on map and
  🙈 Hide from map. A Show or Hide action can aim at a screen.
- **K, older apps.** A file saved by the new app holds **the reference only: no copy of the card is written** beside
  it. (Report question (a), first judge's copy rejected.)
- **K, deleting a 🤫 Card a button points at.** Stays instant, with Undo. The button gets a checklist line, as one
  pointing at a deleted shop or wheel does. No warning before the delete. (Report question (b).)
- **K, the stronger variant** (every card button points at a 🤫 Card, typing makes one): **not built.** (Report
  question (c).)
- **K, lifetime.** This spec must settle which Lasts wins for a pointed card and say it: §K.2 does.
- **P, what Stop stops.** 🔇 Stop sounds and Shift+M stop **everything listed**, slide media included. M still mutes
  the slide's media (it doesn't change). (Report's owner question.)
- **P, "long".** This spec must define it: §P.2 does.

---

## Part 1. What was chosen, and what is already done

### 1.1 The four merges

| Area | Merge (as the judges corrected it) | Steps | Saved model |
|---|---|---|---|
| **R** | An RPG object's 💬 Talk and 🛒 Shop become ordinary entries in its Buttons list: Talk is a 🪧 Show a slide entry marked as Talk, titled with the object's name (masked in one window); Shop is a 🛒 Open a shop entry | R1–R3 | `ObjectRole.dialogue` and `.shop` move into `actions`; the pop-up action gains `talk` |
| **M** | An RPG map screen joins "hidden until you show it": the "on the viewers' map" half goes into `Session.reveals`; 👁 Show on map / 🙈 Hide from map; a Show or Hide button can aim at a screen | M1–M3 | Session: `WorldState.knowledge`'s "discovered" moves into `reveals` (`screen:` keys); game: a Show/Hide action's `screen` alone is a target |
| **K** | A 🤫 Send a card button holds its own one-off card (as today) or points at one of the 🤫 Cards, sent by reference ("· out", ↻ Send again) | K1–K3 | The card action gains `saved`, and `until` gains `'round'` |
| **P** | One "Playing now" list of every long sound viewers hear (rows by role, ⏸/▶, volume, ■), and 🔇 Stop sounds / Shift+M stop all of it | P1–P3 | None saved. `Live` gains `music`; `SoundCue` gains `role` |

### 1.2 Not built (so nothing reads as dropped)

- R's optional "Make it a…" presets for kinds that are only buttons (owner: no).
- K's stronger variant, every card button pointing at a 🤫 Card (owner: no).
- K's "one card editor everywhere": the tile and Final card bar and the 🤫 Cards editor stay two editors. A button's own
  card gets no name (nothing would ever show it).
- The report's split decisions (board images as the round's own slide; one ✎ Edit for every file) and its "turned
  down" list: not part of this spec.

### 1.3 Already done in main

- **The minimap and full map naming unfound screens in one window** (the report's "separate bug, to file on its own",
  `MapView.svelte:236`). Fixed by e5b885bc, ad286d45, 05baf92c and a37f39eb: `screenNamed` / `screenSaid`
  (`rpg.ts:947-957`) name only visited screens in one window, `MapView.svelte:216-247` draws the rest grey and unnamed,
  and `MapJump.svelte` keeps an unvisited screen's look and notes behind 🫣 Peek. M keeps all of it (§M.5).
- **Area C of CONSOLIDATION-SPEC is built**: `src/lib/hidden.ts` (the one record, `revealKey`, `hiddenIn`, `putShown`,
  `revealSlice`), `Session.reveals`, its per-slice Undo (`toolset.ts:1155, 1296-1310`) and `revealsFromParts` in
  `migrateSession` (`session.ts:2431`). M adds one kind to it.

---

## Part 2. The areas at a glance

| Area | What merges | Saved model and migration | Phones and the buzzer server | One window | Cost | Steps |
|---|---|---|---|---|---|---|
| **R** | Two routes to talk and to shop become one Buttons list | Game: `dialogue` and `shop` become list entries, by shape, in `repairScreenSlide`; session: objects added during a show and the log's `screen:` and `worlds` snapshots, in `migrateSession` | None | Talk's title is masked (a fix: today it names a hidden character) | Small–medium | R1–R3 |
| **M** | Discovery joins the one record of what viewers see | Session: knowledge's "discovered" becomes `reveals` `screen:` keys, live and in the log; a marker per world | None | Names stay secret until visited (as built); the new verbs never name an unvisited screen | Medium | M1–M3 |
| **K** | A button's card and the 🤫 Cards become one card written once | Game: `saved` on the card action, an empty placeholder slide beside it; `until: 'round'` | None (the wire already carries `{ saved }` cards as "Card N") | Names only, as the 🤫 Cards list already shows | Medium | K1–K3 |
| **P** | Three players' controls become one list and one stop | None | None | Rows are named by role, never by file | Medium | P1–P3 |

---

## Part 3. The areas

## Area R. An RPG object's 💬 Talk and 🛒 Shop are entries in its Buttons list

### R.1 Today

- **The model** (`model.ts:1983-2012`, `ObjectRole`): `shop?: Id` ("npc / shop: the shop it opens", `:2003-2004`) and
  `dialogue?: Slide` ("npc / interactable: a slide shown when talked to or used", `:2009-2010`), beside `actions?:
  Action[]` (`:2011-2012`). The action list already has `{ do: 'popup'; slide }` (`:1826`) and `{ do: 'shop'; shop }`
  (`:1856`).
- **Play** (`src/play/rpg/hostops.ts`, `objectActs`, `:614-752`): after a doorway's or a pile's own buttons,
  - `:708-714`: a dialogue gives **💬 Talk**, which sets `live.overlay = { kind: 'popup', slide, title }` with `title =
    objectName(el)` (`:625`), **never masked**;
  - `:716-727`: a shop gives **🛒 Shop**, disabled with "That shop no longer exists: pick another with ✎ Edit" when its
    shop was deleted, opening `{ kind: 'shop', shopId, buyer: who[0] }` (`who` = the players picked on the card, else
    those standing on the screen, `:627`);
  - `:729-735`: the list's entries, labelled by `describeAction` (`actions.ts:258-259` "Show slide", `:291-292` "Open
    <shop>");
  - `:737-751`: **▶ Run all** when the list has more than one entry: every entry, in order, as one step. It never
    includes Talk or Shop (they aren't in the list).
- The list's Show a slide runs `actions.ts:462-464` (no title); its Open a shop runs `actions.ts:578-582` (buyer:
  `targets(ctx, 'ask')[0] ?? targets(ctx, 'party')[0]`, i.e. the players picked on the card, else the selection, else
  the party).
- **The host panel's title**: `ToolsControls.svelte:405-406` draws `🖼️ {o.title ?? 'Pop-up slide'}`. In one window a
  hidden character's 💬 Talk puts its real name there, on stream.
- **The editor** (`src/editor/rpg/ObjectPanel.svelte`):
  - `:22-28` `CLASS_KEYS`: `npc: ['shop', 'stats', 'statsShown', 'dialogue']`, `shop: ['shop']`;
  - `:30-38` `DROPPED_NAMES` and `:47-71` `setClass`: a class change keeps only the new class's keys and the buttons
    (none for 🚩 Arrival point or ⛔ No-go area), and says what it threw away with Undo ("Character: now Shop (removed
    its dialogue slide)");
  - `:200-207`: a Character's "＋ Add dialogue slide" / "✎ Edit dialogue slide…" and 🗑, `:255-257` its
    `SlideModal` "Dialogue slide for X";
  - `:209-214`: a Character's or Shop's Shop picker ("Shop (its card in play gets a 🛒 Shop button)");
  - `:215-218`: the Buttons list (`ActionListEditor`), which already offers 🪧 Show a slide and 🛒 Open a shop
    (`ActionListEditor.svelte:131, 142`).
  - An ✋ Interactable has no dialogue box, though the model comment says it may have one.
- **Second set of special cases** for the two fields: 🔍 Find (`find.ts:225, 229`), 🖼️ Media usage (`usage.ts:105`),
  history labels (`historylabel.ts:149-151`), repair (`model.ts:2912`), the checklist (`refs.ts:99, 101`, reported by
  `rpg.ts:1014-1026`), the class picker's hint (`rpg.ts:588`, `ScreenEditor.svelte:164`), the hints "give it actions
  and dialogue" (`hostops.ts:838`, `ObjectCard.svelte:110, 189`), the samples (`samples.ts:176` the Shopkeeper with
  both, `:213-221` the Riddle cat's dialogue).
- **In play, a class change** (`ObjectCard.svelte:110-121`) keeps the whole role (`{ ...el.role, class }`).

### R.2 The concept and its words

**The concept.** An object's card has **one ordered Buttons list**.

- **💬 Talk** is a 🪧 Show a slide entry marked as Talk (`talk: true`). The marker gives it the words "💬 Talk" and puts
  the object's name on the pop-up as its title (masked in one window, §R.4).
- **🛒 Shop** is an ordinary 🛒 Open a shop entry.
- The class picker stays the object's kind, icon and presets. Objects and spaces stay separate: this is not
  CONSOLIDATION-SPEC §1.4's kept-apart "RPG classes and space kinds as one thing with buttons".

**Words.**

| Where | Today | After |
|---|---|---|
| A Talk entry on the card, in the menu, in Run all's step and the log | 💬 Talk (from the field) | **💬 Talk** (`describeAction` of a pop-up with `talk`) |
| A plain Show a slide entry | Show slide | Show slide (unchanged) |
| An Open a shop entry **on an RPG object's card and menu** | 🛒 Shop (field), "Open <name>" (list) | **🛒 Shop** when it's the object's only Open a shop entry; **🛒 <shop name>** when it has more than one **(spec's choice)**. Elsewhere (spaces, slices, tokens, the log) "Open <name>" as today |
| The host panel's title while a Talk pop-up is up | 🖼️ <name> (unmasked) | 🖼️ <name>; in one window, while the object is name-secret, its alias ("🙈 Hidden object 1") |
| The list's ＋ Add button, on an RPG object | (no Talk) | **💬 Talk** joins the kinds, after 🪧 Show a slide, on an RPG object's list only |
| ▶ Run all's tooltip | Every action above, in order | **Every button above but 💬 Talk and 🛒 Shop, in order** |
| Editor quick button (🧙 Character) | ＋ Add dialogue slide / ✎ Edit dialogue slide… | the same words (they add or open the object's first Talk entry) |
| Class hint (`rpg.ts:588`, `ScreenEditor.svelte:164`) | Someone to talk to: dialogue, own stats, maybe a shop | Someone to talk to: 💬 Talk, own stats, maybe a 🛒 Shop |
| Edit hints (`hostops.ts:838`, `ObjectCard.svelte:110, 189`) | …or give it actions and dialogue | …or give it buttons |

### R.3 Model and migration

#### R.3.1 Game (`src/lib/model.ts`): no `GAME_VERSION` bump, by shape, idempotent

- The pop-up action becomes `{ do: 'popup'; slide: Slide; talk?: true }`. `talk`: "💬 Talk: its words, and the object's
  name as the pop-up's title. Only on an RPG object's buttons; anywhere else it's dropped (repair, paste)."
- `ObjectRole.shop` and `ObjectRole.dialogue` are removed from the type, kept as a comment "`legacy: repairScreenSlide
  moves them into actions`".
- **The move** (`objectButtons(role)`, new, exported for its test), called from `repairScreenSlide`
  (`model.ts:2907-2916`) for every element with a role, so it runs on every game load (`repairGame`'s world walk,
  `model.ts:3281-3291`, every screen and look):
  1. A `dialogue` becomes `{ id: `${el.id}-talk`, do: 'popup', slide: repairSlide(dialogue), talk: true }`, put
     **first** in `actions`.
  2. A `shop` becomes `{ id: `${el.id}-shop`, do: 'shop', shop }`, put **right after it** (first when there was no
     dialogue), unless the list already has an Open a shop entry for that same shop (then the field just goes: no
     second 🛒).
  - **Ids derived from the element's, not `newId()`** (action ids only need to be unique in their list, `ownIds`): the
    same object is moved in the game, in `added` and in every step snapshot (§R.3.2), and each must give its entries
    the same ids, or an Undo that puts a migrated screen back changes every entry's id under the open card (its
    `a:<id>` buttons). An id already taken in that list (a hand-made one) falls back to `ownIds`' new id.
  3. Both keys are deleted. A second run finds neither, so nothing changes.
  4. On **every kind** of object, not only 🧙 Character: play shows Talk on any kind with a dialogue (`hostops.ts:708`
     doesn't check the class), and an ✋ Interactable's saved dialogue must move too. A `shop` on a class that isn't
     npc or shop (a hand-edited file) moves the same way.
- **The `talk` marker is repaired** in `repairSoundCues`' walk (`model.ts:3456-3482`, which already visits every list):
  `talk` stays only when it's `true`, on a `popup`, in an object's list (`el.role.actions`). On a token's Spend, a
  wheel slice, a die face or a board space it's deleted. The walk today pushes every list into one flat `lists` and
  can't tell an object's from the others: it gains a second array, `objectLists` (the first loop's), and the `talk`
  rule reads "in `objectLists`, keep it; anywhere else, delete it". The move must run first: `repairScreenSlide` (the
  world walk, `model.ts:3281-3291`) runs before `repairSoundCues` (`:3335`), so keep that order.
- **The samples** (`samples.ts:176`, `:213-221`) are written in the new shape directly: the Shopkeeper's list is
  `[Talk, Open Village shop]`, the Riddle cat's `[Talk, Ask the question]`.
- **The presets**: `rpgpresets.ts` `enemyRole` is unchanged (it has no dialogue or shop).

#### R.3.2 Session (`migrateSession`, `session.ts:2392`): what a show saved before R holds

The old shape also lives outside `game.worlds`, and an older show resumed after R must not bring it back:

1. **Objects added during the show**: `session.worlds[w].added[screenId][]` (`model.ts:2066-2067`). Each element with
   a role goes through `objectButtons`.
2. **The step log's screens**: every `actionLog` and `actionRedo` entry's `before` and `after` whose parts hold
   `screen:<world>/<map>/<screen>` keys (`toolset.ts:1141`, restored by `putBack`, `:1186, 1285-1293`). Each such
   screen's slide and looks go through `objectButtons`, and the snapshot is written back. (Precedent: C5's
   `revealsFromParts` converts the log the same way.) A snapshot that won't parse is left as it is (it's trimmed by the
   existing rule).
3. **The step log's `worlds` parts.** `worlds` is one of the log's PARTS (`toolset.ts:1032`): every step that changed
   any world state keeps the whole `session.worlds` in its `before` and `after`, and with it each world's `added`
   objects (`model.ts:2066-2067`). An Undo puts that part back wholesale (`restore`, `toolset.ts:1165-1177`), so an
   added object saved before R would come back with its old fields. Every `actionLog` and `actionRedo` `before` and
   `after` whose `worlds` part parses: each `added` element with a role goes through `objectButtons`, and the snapshot
   is written back. (Same rule for one that won't parse as step 2.)
4. All three are idempotent for the same reason as the game's move, and the derived ids (§R.3.1) make the live
   object, its `added` copies and its snapshots agree.

`objectButtons` lives in `model.ts` (pure, no Svelte), and `migrateSession` calls a `buttonsFromFields(session)` step
right after `revealsFromParts` (`session.ts:2431`).

Pasted screens, objects and round bundles come from the in-app clipboard of the same app (`clipboard.svelte.ts`), so
they never hold the old shape. A round bundle copied into the game goes through `repairGame` anyway.

#### R.3.3 Readers that change

- `hostops.ts` `objectActs` (`:708-727` go; `:729-751` change):
  - every entry is labelled by `describeAction`, except an Open a shop entry, which reads by §R.2's rule;
  - an **Open a shop entry whose shop is gone** is `disabled` with the title "That shop no longer exists: pick another
    with ✎ Edit" (the field's old state moves to the entry; `actionProblem`, `refs.ts:25-27`, says it). Other kinds
    keep today's clickable entry and message **(spec's choice: only shops had a disabled state)**;
  - a Talk entry and an Open a shop entry never ask "Pick who it's for first" (`needsPlayers`, `actions.ts:224-230`,
    is false for both, as today);
  - **▶ Run all** runs `runnable = list.filter((a) => !isTalk(a) && a.do !== 'shop')` and shows when
    `runnable.length > 1` (today `list.length > 1`, `:737`). Its step and words use `runnable` only.
- `actions.ts`:
  - `describeAction` `case 'popup'` (`:258-259`): `a.talk ? '💬 Talk' : 'Show slide'`;
  - `RunContext` gains `owner?: { world: Id; el: Id; name: string }`: the object whose button it is (`objectActs` sets
    it in `ctx`, `hostops.ts:630-642`);
  - `runAction` `case 'popup'` (`:462-464`): with `a.talk` and `ctx.owner`, the overlay gets `title: owner.name` and
    `from: { world, el }`.
- `live.ts:177-182`: the popup overlay gains `from?: { world: Id; el: Id }` ("the object a 💬 Talk came from: one
  window's title is masked while it's name-secret").
- **The title is masked when drawn, not when written**, by one pure helper `talkTitle(game, session, o, oneWindow)`
  (beside `hiddenNames` in `hostops.ts`) that **both** places drawing it call:
  - `ToolsControls.svelte:405-406` (the pop-up's box: `🖼️ {o.title ?? 'Pop-up slide'}`), and
  - `Play.svelte:5551-5552` (the moment's heading over the host panel's steps: `` heading = `🖼️ ${o.title ?? 'Pop-up
    slide'}` ``), which is on stream in one window too.

  In one window, when `o.from` names an object that's name-secret now (`nameSecret`, `hidden.ts:88-91`), it gives that
  screen's alias (`hiddenNames`, `hostops.ts:437-444`) or "A hidden object"; **when `o.from` names an object that
  can't be found any more** (✎ Improvise removed it, or its round's world is gone), it gives "Pop-up slide", never
  `o.title` (whether it was secret can't be told now); otherwise `o.title`. So a Show mid-pop-up brings the name back,
  and the real name in `live.overlay` is never drawn in one window. (Two windows: the audience window never draws the
  title, `ToolOverlay.svelte:60-61`.) Grep `o.title` / `overlay.title` when building R1: these two are the only
  readers at 8c3ca26d.
- `refs.ts` `objectPointsNowhere` (`:93-104`): the two field rules (`:99`, `:101`) go. New: "a 🛒 Shop object with no
  Open a shop entry" (`r.class === 'shop' && !(r.actions ?? []).some((a) => a.do === 'shop')`). A deleted shop is caught
  by `actionProblem` on the entry, as for any other kind, on every class.
- `find.ts:225, 229`: the dialogue parts go (`buttonWords`, `:26-40`, already reads a pop-up's slide). The match for
  "what its characters say" then finds the element through `buttonWords`.
- `usage.ts:105`: the dialogue line goes (`actionSlides`, `:212-219`, already lists a pop-up's slide). A Talk entry's
  `where` keeps " (dialogue)": `actionSlides` gets the flag, so the 🖼️ Media list still says "Riddle cat (dialogue)".
- `historylabel.ts:149-151`: the `dialogue` branch goes; `:161-163` pushes the crumb `'dialogue'` for a pop-up with
  `talk` (else `'pop-up'`), so history still reads "… › dialogue".
- `listedit.ts` `pasteFor` (`:118-134`) and `ActionListEditor.svelte` `paste` (`:344-374`): a pasted Talk entry keeps
  `talk` only on an RPG object's list.
- `historylabel.ts:939` `SLIDE_KEYS` keeps `'dialogue'` (older history entries' paths still name it); nothing else
  there changes.
- **What pressing it says**: the field's Talk and Shop returned `{}` (no words). As list entries they return
  `runAction`'s words like every entry (`hostops.ts:729-735`), so the card says "Riddle cat: 💬 Talk"; in one window
  `say` already gives "A hidden object: 💬 Talk" for a name-secret object (`hostops.ts:652-656`). Nothing new is named.

### R.4 Who sees what

| | Host panel, one window (on stream) | Host panel, two windows | Stage (viewers) | Phones | Older apps |
|---|---|---|---|---|---|
| 💬 Talk pressed | **New**: "🖼️ 🙈 Hidden object 1" (or "A hidden object") while the object is name-secret; its name once it isn't. Today it names it: a fix | 🖼️ <name> | the dialogue slide (unchanged) | nothing | see §R.4.1 |
| The card's buttons | as today: a masked object's buttons wait behind its 🫣 Peek (`objectMenu`, `hostops.ts:801-806`); labels never name a secret target (`secretTarget`) | as today | — | — | — |
| 🛒 Shop | the shop's box, as today | as today | the shop | — | — |

- **Phones**: nothing changes; no protocol field moves.

#### R.4.1 What an older app loses on a file saved by the new one

- The object has no `dialogue` and no `shop` field. Its card shows the list as it is: **"Show slide"** (no `talk`
  meaning, no title: the panel says "🖼️ Pop-up slide") and **"Open Village shop"**, in the list's order, both included
  in its ▶ Run all.
- A 🛒 Shop object has no `role.shop`: the older checklist says "… has a button or setting that points nowhere"
  (`refs.ts:101`), and its editor's Shop picker is empty. Its card's list entry still opens the shop.
- Nothing is shown that should be hidden; no points change. One Changed line says so (§R.8).

### R.5 Every feature of every part, and how it's kept

- **Button words and place.** "💬 Talk" and "🛒 Shop" read as today; the migration and the editor put them first, so a
  migrated object's card and menu read exactly as before (`hostops.test.ts:374` keeps `['💬 Talk', '🛒 Shop', 'HP −1',
  '+$500', '▶ Run all']`). They can now be reordered, copied, pasted, duplicated and deleted like any entry.
- **The pop-up's title** is the object's name (§R.3.3), masked in one window (§R.4).
- **The buyer** is the first player picked on the card, else the players standing on that screen (`ctx.chosen`, as the
  field did); with none, the selection, then the party (`actions.ts:581`): slightly wider than today, where nobody
  meant "no buyer".
- **A shop that no longer exists**: the entry is disabled with its hint (§R.3.3), and the checklist has its line.
- **A 🛒 Shop object with no shop** is still flagged: "a Shop object with no Open a shop entry" (§R.3.3).
- **The dialogue editor**: "＋ Add dialogue slide" stays under a 🧙 Character's stats. It **adds a Talk entry at the top
  of the list** (an empty slide) and opens it in the `SlideModal` titled "Dialogue slide for X". With a Talk entry
  already there it reads "✎ Edit dialogue slide…" and opens the first one; its 🗑 deletes that entry ("Deleted the
  dialogue slide of “X”", with Undo). The Talk entry's own row in the list has the 🪧 entry's words box and Edit slide….
- **Changing an object's kind** (owner's answer): `CLASS_KEYS` becomes `npc: ['stats', 'statsShown']`, `shop: []`;
  `DROPPED_NAMES` loses `dialogue` and `shop`. The list survives every change except to Scenery, 🚩 Arrival point and ⛔
  No-go area, so the notice reads only there ("Character: now Arrival point (removed its stats, buttons)"). A change between
  any other kinds says nothing.
- **Preset fill on a kind change in the editor (spec's choice):**
  - to **🛒 Shop**: when the list has no Open a shop entry, one is added **first**, for the game's first shop; with no
    shop in the game, a new one is made as the Shop picker does today (`ShopSelect.svelte:31`, `newShop(game, "<name>'s
    shop")`). One step with the class change. With an entry already there, nothing is added.
  - to **🧙 Character**: **nothing is added**. An empty Talk would show viewers a blank slide when pressed; the
    "＋ Add dialogue slide" button right there adds one with something to type.
  - The `ScreenEditor` 🧙 Character button (`:63-69`, `placeholder('npc')`) places a character with an empty list, as
    today.
  - **In play** (`ObjectCard.svelte:110-121`): a class change keeps the role as today (the list with it) and adds
    nothing; presets are the editor's.
- **The list row's Shop picker** (`ActionListEditor.svelte:747`) gets the object's name for a new shop, as the old field
  did (`ShopSelect`'s `name`, today only passed at `ObjectPanel.svelte:212`): `ActionListEditor` gains an optional
  `owner` name prop that `ObjectPanel` passes.
- **Untouched**: NPC stats, their badge, "Viewers see its stats" and Compare (`ObjectPanel.svelte:186-198`).
- **Readers count a Talk entry once**: Find, the 🖼️ Media usage list, history labels, repair and copy all go through
  the list now (§R.3.3).

### R.6 Keys

None change. Talk and Shop are reached by click or the object's menu, as today.

### R.7 Tests

#### Unit, to update
- `src/play/rpg/hostops.test.ts:353-381`: build the character with a list `[Talk, Shop, HP −1, +$500]` (not fields);
  the labels stay `['💬 Talk', '🛒 Shop', 'HP −1', '+$500', '▶ Run all']`; `asks: 'who'` stays on `['HP −1', '+$500',
  '▶ Run all']`. Add: Run all runs only HP −1 and +$500 (one step, its words without Talk or Shop).
- `src/lib/rpgpresets.test.ts:219` (the Mini quest's Shopkeeper): `role.actions` holds a Talk and an Open a shop entry.
- `src/lib/historylabel.test.ts:44`: the npc's dialogue as a Talk entry; the crumb still reads "dialogue".
- `src/lib/refs.test.ts:39`: a Shop object with no Open a shop entry points nowhere; one with an entry doesn't.
- `src/lib/roundcopy.test.ts:280`: the copied npc's shop is an entry; the shop still comes along (`usedBy` finds it by
  id in JSON, `roundcopy.ts:18-27`).
- `src/lib/find.test.ts`, `src/lib/usage.test.ts`: whichever assert a dialogue's words or "(dialogue)".

#### Unit, to add
- `src/lib/migrate.test.ts`: a game with a dialogue and a shop on a Character, a dialogue on an Interactable, a shop on a
  Shop object whose list already opens that shop, and a hand-edited shop on a Hazard: after `migrateGame` the lists are
  `[Talk, Open, …old]`, `[Talk, …]`, `[Open]` (no second one), `[Open, …]`; a second `migrateGame` changes nothing
  (deep equal).
- `src/lib/session.test.ts` (or `migrate.test.ts`): a saved show with an added npc carrying a dialogue, a step whose
  `screen:` snapshot holds a dialogue and a shop, and a step (a move) whose `worlds` part holds that added npc with its
  dialogue: after `migrateSession`, all three are entries, with the same ids in the live state and in the snapshots;
  Undo of each step puts back entries, not fields; a second `migrateSession` changes nothing (deep equal).
- `src/lib/actions.test.ts`: `describeAction` of a pop-up with `talk` is "💬 Talk"; `runAction` with `ctx.owner` sets
  the title and `from`; without `owner`, no title.
- `src/lib/model` repair: `talk` on a wheel slice's pop-up is dropped; on an object's kept.
- `src/play/rpg/hostops.test.ts`: two Open a shop entries read "🛒 Market" and "🛒 Tavern"; a deleted shop's entry is
  disabled with its hint.
- `talkTitle(game, session, o, oneWindow)` (hostops.test.ts): name-secret → the alias; shown → the name; two windows →
  the name; `from` naming an object that's gone → "Pop-up slide"; no `from` (a plain Show a slide) → `o.title` or
  "Pop-up slide".

#### e2e, files whose assertions this makes outdated (update; not run by this spec's author)
- `tests/e2e/editorfixes.mjs:637-642`: "Character: now Shop (removed its dialogue slide)" no longer appears (the list
  survives). Rewrite: change the class to 🛒 Shop and check no notice, and that the Buttons list still has its
  💬 Talk row (**not** "✎ Edit dialogue slide…": that button is drawn only for a 🧙 Character, `ObjectPanel.svelte:186,
  200-206`, so it's gone on a Shop); then to 🚩 Arrival point, check the notice "removed its … buttons", and Undo brings
  the class and the Talk row back. From R3 on, the change to 🛒 Shop also adds an Open a shop entry (§R.5): the list is
  then `[Open, Talk]` and one Undo takes the class and the entry back together; update the check in R3.
- `tests/e2e/worldfixes.mjs:151, 162`: the Shopkeeper's "🛒 Shop" button keeps its name by §R.2's rule (one shop
  entry): check only. `:264` (the Boss's ▶ Run all): the Boss has dice, HP, reveal and score, still more than one
  runnable entry: check only.

#### e2e, to add (in existing files)
- `tests/e2e/rpg.mjs`, in an existing one-window section: a hidden character with a Talk entry; 🫣 Peek its card and
  press 💬 Talk: the pop-up's box title and the heading over the panel's steps both read "🖼️ 🙈 Hidden object 1", and
  the panel's text holds the name nowhere; 👁 Show it: both name it.
- `tests/e2e/rpg.mjs`: an object whose list is `[Talk, Shop, HP −1, +$500]`: ▶ Run all leaves the stage without a pop-up
  or a shop and gives the points.
- `tests/e2e/editorfixes.mjs`: ＋ Add button on an RPG object offers 💬 Talk; the Shop class on an object with no shop
  entry adds one (the row shows the shop's name).

### R.8 Docs and changelog
- `docs/SPEC.md:1593` (the object card's buttons): "its Buttons list in order (💬 Talk and 🛒 Shop are entries in it,
  first by default), ▶ Run all (all but 💬 Talk and 🛒 Shop)"; the model block's `ObjectRole` (fields gone, `talk` on
  the pop-up action).
- `docs/GAMES-MAKER-SPEC.md:441` (`npc` role) and `:456` (an NPC's "Talk", "Shop"): say they're list entries.
- `docs/hosting.md:707-709` (Objects): "talking or shopping" stays; add "▶ Run all runs the rest, not 💬 Talk or 🛒 Shop".
- `docs/making-games.md` "The RPG map" (`:112-119`): an object's buttons, 💬 Talk and 🛒 Shop among them.
- `src/play/whatmoved.svelte.ts:32` keeps its words (the menu still starts with 💬 Talk, 🛒 Shop); add "▶ Run all skips
  💬 Talk and 🛒 Shop".
- **WHAT_MOVED** (`editor` part): "An RPG object's 💬 Talk and 🛒 Shop are buttons in its Buttons list: reorder, copy or
  delete them like any other, and a character can have more than one shop. ＋ Add dialogue slide still adds its 💬 Talk.
  Changing an object's kind keeps its buttons (all but Scenery, 🚩 Arrival point and ⛔ No-go area)." **RENAMED**: none (no
  control changes its name).
- Changelog lines: in each step (§R.9).

### R.9 Build steps

1. **R1** · **RPG: 💬 Talk on a hidden character no longer names it in one window** (§R.3.3, the title masked when drawn;
   `from` on the pop-up overlay, `owner` on `RunContext`, the field's Talk sets them too; `talkTitle` in both
   `ToolsControls.svelte` and `Play.svelte`'s heading). Tests: `talkTitle`'s unit test, `rpg.mjs`'s one-window check. *Fixed: In an RPG round in one window, 💬 Talk on a hidden character showed its
   name at the top of the host panel, on stream. It now says “🙈 Hidden object 1” until you show the character.*
2. **R2** · **RPG: an object's 💬 Talk and 🛒 Shop are buttons in its Buttons list** (§R.3, §R.5: the model, the
   game and session migration, every reader, the card's labels and disabled shop, ▶ Run all skipping both, the
   ObjectPanel's dialogue button on the list, the Shop field gone, the kind-change notice, the samples, the checklist
   rule). Docs: SPEC.md, GAMES-MAKER-SPEC.md, hosting.md, making-games.md, WHAT_MOVED. *Changed: An RPG object's
   💬 Talk and 🛒 Shop are now buttons in its Buttons list, so you can move, copy or delete them, and a character can
   open more than one shop. Changing an object's kind keeps its buttons, except to Scenery, an Arrival point or a No-go area.
   ▶ Run all on an object's card no longer runs 💬 Talk or 🛒 Shop buttons (it skipped Talk and Shop already; now it
   skips 🛒 Open a shop buttons in the list too).* Plus: *Changed: Older versions of the app show an RPG character's
   💬 Talk as “Show slide” and its 🛒 Shop as “Open <shop>”, and say a 🛒 Shop object has no shop.*
3. **R3** · **Editor: 💬 Talk in ＋ Add button, and a 🛒 Shop object gets its shop button** (§R.5's preset fill, the
   ＋ Add kind, the list row's new-shop name). *Added: An RPG object's ＋ Add button offers 💬 Talk, and making an object
   a 🛒 Shop adds its 🛒 Shop button (with a new shop if the game has none).*

R1 is independent and can ship alone first. R2 before R3.

---

## Area M. RPG map screens join "hidden until you show it"

### M.1 Today

- **The stores**: `WorldState.knowledge: Record<Id, 'discovered' | 'visited'>` (`model.ts:2063-2064`), one per world
  (`session.worlds[w]`), made empty at `ensureWorld` (`rpg.ts:215`).
- **Walking is the only way in**: `discover(st, world, ref)` (`rpg.ts:309-319`) marks the screen visited and, when the
  map says `revealNeighbors`, its open same-map neighbours with no entry `'discovered'`. It's called at the round's
  start (`rpg.ts:227`), on every move (`moveTo`, `:441`) and on joining a party elsewhere (`joinParty`, `:561`).
- **The readers**: `mapState` (`rpg.ts:938-945`: `hidden` maps null, `full` maps `knowledge ?? 'discovered'`, else
  `knowledge`), `mapVisible` (`:963-966`), `mapCrop` (`:972-982`), `screenNamed` (`:953`, visited only), `MapView`'s
  `stateOf` (`MapView.svelte:65`: the audience's `mapState`, the host's raw `knowledge ?? 'unknown'`), the exit arrows
  (`MapView.svelte:136-150`), and `MapJump.svelte:218-222` ("Visited" / "Discovered, not visited" / "Not discovered
  yet").
- **Gaps**: no Show or Hide for a screen; no button can reveal one; a discovered screen can never be hidden again.
  `docs/GAMES-MAKER-SPEC.md:835` asks for "reveal or hide screens one at a time (click → Reveal/Hide)", unbuilt.
- **The one record** (`hidden.ts`, CONSOLIDATION-SPEC Area C, built): `RevealKey` is `item:`, `object:<world>/<id>`,
  `space:<round>/<id>` (`model.ts:87-89`); `revealSlice` gives each world's objects their own Undo slice
  (`hidden.ts:156-160`); `isRevealKey` (`:169`). Screens aren't in it.
- **Undo today**: a move's step holds the `worlds` part (positions, parties, knowledge…: `toolset.ts:1032` PARTS), so
  undoing a move takes back what it discovered.
- **Actions**: `{ do: 'reveal' | 'hide'; object?; screen?; space?; item?; next? }` (`model.ts:1854`). `screen` is today
  only the object's screen, and no editor writes it any more (`listedit.ts:78-89` deletes it on every target change;
  `git log -S` finds no editor that wrote `a.screen`). A `screen` with no other target runs "Nothing to reveal"
  (`actions.ts:573-575`), reads "Show an object" (`:287-288`) and has no checklist problem (`refs.ts:52`).

### M.2 The concept and its words

**The concept.** A map screen is one more thing that can be hidden from viewers, but **only its place on the viewers'
map**: never the stage (viewers always see the screen the party stands on). It is one flag where it's placed (the
map's visibility setting) plus the one record of what the host has shown or hidden. Walking shows it, as today; the host
can show it or hide it; a button can too. **Visited stays where it is**: it's where the party has stood, not something
the host shows. It decides when a screen's name is drawn, is used on Full maps too, and labels the jump list.

| Where | Label |
|---|---|
| A screen's right-click on the minimap (`RpgHost.svelte:373-386`) and on the ⤢ Full map (`MapJump.svelte` `menu`) | **👁 Show on map** / **🙈 Hide from map** (whichever applies; greyed on a map hidden from viewers, hint "This map is hidden from viewers (its ⚙ settings)") |
| The ⤢ Full map's side, a picked screen | the same as a button under its state line |
| Its state line (`MapJump.svelte:218-222`) | **On the viewers' map, visited** · **On the viewers' map, not visited** · **Not on the viewers' map** (· "visited" stays when the host hid a visited one: "Not on the viewers' map (visited)") |
| The step | "Show <screen> on the map" / "Hide <screen> from the map"; one window, an unvisited screen: "Show ? (not visited) on the map" |
| Action kinds | 👁 Show to viewers / 🙈 Hide from viewers (unchanged); new target group **Screens (the viewers' map)** |
| A button's words | "Show Cave on the map" / "Hide Cave from the map" |

### M.3 Model

#### M.3.1 Session (`src/lib/model.ts`, `src/lib/hidden.ts`)

- `RevealKey` (`model.ts:87`) gains `` `screen:${Id}/${Id}` `` (world/screen). `isRevealKey` (`hidden.ts:169`) accepts
  `screen`. `revealSlice` and `slicePrefix` work unchanged (generic on `kind:world/`): each world's screens are the
  slice `reveals:screen:<world>`, apart from its objects' `reveals:object:<world>`.
- `Hideable` gains `{ kind: 'screen'; world: Id; map: Pick<WorldMap, 'visibility'>; screen: Pick<Screen, 'id'>;
  visited: boolean }` (`visited`: the world's `knowledge[screen.id] === 'visited'`, read in `rpg.ts`).
  - `revealKey`: `screen:<world>/<screen>`.
  - `startsHidden`: `map.visibility !== 'full'`.
  - `hiddenIn`: a map set to `'hidden'` is always hidden (like `neverShown`); else the record's entry (`false` hidden,
    `true` shown); with **no entry**, shown on a Full map **or when visited**, else hidden (§M.3.2).
  - `nameSecret` is **not** used for screens: a screen's name follows visited (`screenNamed`, unchanged).
  - **`putShown` does not normalise screens: it always writes the entry** (`true` or `false`). The others drop an
    entry equal to how the thing was made (`hidden.ts:97-104`), and for a screen that would break two rules:
    - On an "Only discovered" map a host's 🙈 Hide of an unvisited screen equals its start, so it would be deleted, and
      the next walk next to it (which writes `true` "only where there is no entry") would show it again: the spec's
      choice that a neighbour the host hid stays hidden could not hold.
    - On a Full map every `true` (walking, neighbours) would be dropped, so a map switched from Full to "Only
      discovered" mid-show (✎ Improvise, Resume with my edits) would lose every screen viewers had seen. Today
      `knowledge` keeps them; kept entries keep them too.

    The screens' slice is about as big as `knowledge` is today (one entry per screen viewers know), so nothing grows.
  - **`seeScreen(session, h)`** (new, `hidden.ts`): writes `true` only where the record has no entry for it (walking
    next to a screen). It lives in `hidden.ts` because the guard (`hidden.guard.test.ts`) forbids reading
    `reveals[…]` in `rpg.ts`; likewise `mapState` asks `hiddenIn`, never the record.
- `WorldState.knowledge` (`model.ts:2064`) keeps its type for older apps, but the new app writes only `'visited'`
  there. Its comment: "'visited': stood on (names the screen). Whether a screen is on the viewers' map is
  `Session.reveals` (`screen:` keys); a 'discovered' entry is legacy, moved there by `migrateSession`."
- `WorldState.inReveals?: true` (new): "this world's map is in `Session.reveals`". Set by `ensureWorld` on a new world
  and by the migration. It tells a state from before M (convert it) from one after (leave it), in the live state and in
  every step snapshot. An older app ignores it (and keeps it: it copies the world state whole).

#### M.3.2 The truth table: is a screen on the viewers' map?

| Map visibility | Record entry | Visited | On the viewers' map | Drawn as |
|---|---|---|---|---|
| hidden | any | any | never | — (the map isn't drawn: `mapVisible` false) |
| full | none | no | yes | dimmed, unnamed |
| full | none | yes | yes | named |
| full | `true` | any | yes | as visited says |
| full | `false` (host hid it) | any | **no** | — (spec's choice: Hide works on Full maps) |
| discovered | none | no | no | — |
| discovered | none | yes | **yes** | named (spec's choice: see below) |
| discovered | `true` | no | yes | dimmed, unnamed |
| discovered | `true` | yes | yes | named |
| discovered | `false` (host hid it) | any | no | — |

- Walking **onto** a screen writes `true` (`putShown`, over a `false`), so walking onto a screen the host hid shows it
  again.
- Walking **next to** one (`revealNeighbors`) writes `true` only where there is **no entry** (`seeScreen`): a neighbour
  the host hid keeps its `false` and stays hidden **(spec's choice)**. Neighbours are on the same map only, as today.
- **Visited with no entry counts as on the map.** The new app never makes that state (walking writes `true`), but an
  older app resuming a newer show and saving it does: it writes `'visited'` into `knowledge` and nothing into
  `reveals`. Reading it as shown keeps the party's own screens on viewers' map after such a round trip. (The older
  app's `'discovered'` entries are picked up by §M.3.5 step 1b.)
- A map shows (`mapVisible`) when it isn't `'hidden'` and any of its screens is on the viewers' map.
- `mapCrop`, the exit arrows into unknown cells (`MapView.svelte:136-150`) and the crop margin read "on the viewers'
  map" instead of `knowledge`. Nothing else in how they work changes.

#### M.3.3 Functions (`src/lib/rpg.ts`)

- `discover(st, world, ref)` becomes `discover(session, st, world, ref)` (`session: Pick<Session, 'reveals'>`): it writes
  `knowledge[ref.screen] = 'visited'` and `putShown(session, screen, true)`, then the neighbours with `seeScreen`. Its
  three callers (`rpg.ts:227, 441, 561`) pass it. `moveTo` and `joinParty` take `session` (`Pick<Session, 'reveals'>`)
  where they take `reveals` today (`rpg.ts:425-436, 551`), and pass `session.reveals` on to `place` as now. Every caller
  of `moveTo` and `joinParty` changes (grep: `RpgHost.svelte`, `MapJump.svelte`, `hostops.ts` `goThrough` and
  `sendPartiesOn`, `actions.ts` `case 'move'`, the party menu).
- `mapState(st, map, screen)` becomes `mapState(seen, st, map, screen)` with `seen: ObjectSeen` (`hidden.ts:58`:
  the record and the world; it asks `hiddenIn` with `visited` from `st`), returning `'visited' | 'discovered' | null` by the table (`'discovered'` now means "on the
  map, not visited"). `mapVisible` and `mapCrop` take `seen` too. Their callers: `MapView.svelte` (gains a `reveals`
  prop; `RpgStage`, `RpgHost`, `MapJump` pass `session.reveals`), `mapSaid` (`rpg.ts:960-961`).
- **The host's map** (`MapView.svelte:65`, `audience={false}`): its cell state becomes "on the viewers' map" from the
  record (`'visited'`, `'discovered'`, else `'unknown'`), so the host's minimap and full map show what viewers' map
  shows, shaded as today. The host still sees, picks, moves to and jumps to every screen (two windows: named; one
  window: as built, §1.3).
- `setScreenShown(game, session, world, ref, shown, oneWindow)` (new, `hostops.ts` beside `setObjectShown`): one logged
  step via `setShown` (`hidden.ts:138-140`), its words by §M.2 (quiet words with `screenSaid`).
- `screenVisited(st, screen)` (new, `rpg.ts`): the one reader of `'visited'` outside `rpg.ts`' own functions;
  `MapJump.svelte:218-222`'s state line uses it and `mapState` (the guard, §M.7).

#### M.3.4 Undo (`src/lib/toolset.ts`)

- Nothing new in `capture`/`restore`: the screens' slice is captured by the existing loop (`toolset.ts:1155`) and put
  back by `putSlice` (`:1302-1310`), because `revealSlice` is generic.
- A move changes both `worlds` (positions, visited) and `reveals:screen:<world>`: its step keeps both, so **undoing a
  move undoes what it revealed**, and never touches `reveals:object:<world>` (object Shows and Hides in that world).
- A 👁 Show on map step keeps only its world's screens slice.

#### M.3.5 Migration (`migrateSession`, `session.ts:2392`): by shape, idempotent

`screensFromKnowledge(session)`, after `revealsFromParts` (and after R's `buttonsFromFields`, Part 4.2):

1. The live state:
   - a. For each world `w` in `session.worlds` without `inReveals`: every `knowledge` entry (visited or discovered)
     becomes `reveals['screen:'+w+'/'+id] = true`; then `'discovered'` entries are deleted from `knowledge`; then
     `inReveals = true`. (Before M, the screens on the map were exactly the known ones, visited or discovered, so this
     is exact. On a Full map a `true` entry reads the same as none. Raw values, as C5's rule.)
   - b. For each world **with** `inReveals` that still has `'discovered'` entries (an older app resumed this show after
     M and saved it): each becomes `true` where the record has **no entry** (a host's `false` wins), and is deleted from
     `knowledge`. Its `'visited'` entries need nothing (§M.3.2's visited rule).
2. Every `actionLog` and `actionRedo` step: in each `worlds` part, each world without `inReveals` is converted the same
   way (its `'discovered'` stripped, `inReveals` set), and its `true` entries go into that snapshot's
   `reveals:screen:<w>` key. **Both sides of a step get the key**: `restore` only puts back the keys a snapshot holds
   (`toolset.ts:1165-1205`), so if `after` gained the slice and `before` didn't, an Undo would put the world back and
   leave the screens it revealed on the map. So:
   - when a world is in one side's `worlds` part and not the other's (the step made the world: the round's start), or
     a side's `worlds` is `null`, that side's key is `{}` (`putSlice` reads it as "nothing in the slice");
   - when a side already has a `reveals:screen:<w>` key (it can't before M; a hand-edited save), it's left as it is.

   A world converted in a snapshot is marked there, so the step's two sides and the live state agree. Each old part
   held the world's whole knowledge, so the conversion is exact. A snapshot that won't parse is trimmed with every step
   before it, and the log notes `UNDO_STARTS`, as C5's step 4. (Old log snapshots never get step 1b: an Undo past a
   cross-version save puts back what that step kept, as for every other part.)
3. A second run finds every world marked and no `'discovered'` entry, so nothing changes.

#### M.3.6 Game (`src/lib/model.ts`): the screen target, no file migration

- A Show/Hide action with **`screen` set and none of `SHOW_TARGETS`** (`model.ts:3438`) aims at that screen. No field
  is added, so an older app keeps treating it as "Nothing to reveal" (safe).
- `oneShowTarget` (`model.ts:3441-3449`) is unchanged: it never touched `screen`. A leftover `screen` beside an
  `object` (a file from an editor before `listedit.ts` deleted it) stays an object target: `object` wins, as now. **A
  leftover `screen` alone** can't be told from a new screen target; no editor ever wrote one (§M.1), so a file holding
  one was edited by hand, and it now shows that screen (harmless, and the checklist names it if the screen is gone).
- `listedit.ts`: `showTarget` gains `` `c:${map}/${screen}` `` (checked after the others, `:70-76`); `setShowTarget`
  writes `a.screen = { map, screen }` for it (`:78-89`); `showTargetHere` checks `here.screens`; `ShowHere` gains
  `screens?: readonly string[]` (`c:` targets). `firstShowTarget` never picks a screen first (an object list's first
  target stays its screen's first object).
- `describeAction` (`actions.ts:274-289`): a screen target reads "Show Cave on the map" / "Hide Cave from the map". In
  one window's words (`hush`) it is **always** "Show a screen on the map" / "Hide a screen from the map":
  `describeAction` has no session, so it can't tell a visited screen from an unvisited one, and it must not guess.
  Callers that have the session name a visited screen themselves:
  - `objectActs`' `words` (`hostops.ts:645-650`), the board's and the tokens' button labels: in one window, a screen
    target is labelled with `screenSaid` (the name once visited, "? (not visited)" before), as `secretTarget` does for
    objects;
  - `runAction`'s step and the text it returns (its `label`/`quiet` come from those callers; with no `quiet` and
    `ctx.hide`, it words the step with `screenSaid` itself).

  (A 🚶 move's "Go to Cave" names its screen in one window today, `actions.ts:267-273`: out of this spec's scope, and
  harmless once the party is there.)
- `runAction` (`actions.ts:542-577`, the `reveal`/`hide` case): a screen target finds its world (`ctx.world` if it has
  that map, else any world of the game with it) and calls `putShown` in one logged step, words as above. A map set to
  "hidden" answers "That map is hidden from viewers".
- **The editor's target select** (`ActionListEditor.svelte:714-745`): a new optgroup "Screens (the viewers' map)", its
  options the screens' names (the editor names every screen). **Masked** (`viewer.kind === 'panel'`: ⚙ Buttons…
  in play in one window, `BoardSpaceButtons.svelte:101-115`), the group isn't offered, and a button that already aims
  at a screen shows its option as "A map screen", so the select never names an unvisited screen on stream.
  (`ScreenPicker`, used for 🚶 Go to, has no mask today: left as it is.)
- `refs.ts` `actionProblem` (`:42-53`): a screen target whose screen is gone: "That screen no longer exists".
- `worldedit.ts` `duplicateWorld` (`:226-256`) and the map duplicate above it (`:200-218`) repoint a Show/Hide's
  `screen` with `repoint`, as they do a `move`'s `to`.
- `ops.ts` `retargetShows` (`:737-747`) is for ids remapped in a round copy; screens keep their ids in a round copy, so
  nothing changes there.

### M.4 Who sees what

| | Host panel, one window (on stream) | Host panel, two windows | Audience map (stage) | Phones |
|---|---|---|---|---|
| A screen not visited | as built: grey and unnamed ("? (not visited)"), pickable, behind 🫣 Peek in the full map; its 👁 Show on map / 🙈 Hide from map lines and steps never name it | every name, the state shaded by the viewers' map | by the truth table; never named until visited | nothing (maps never reach phones) |
| A visited screen the host hid | named (viewers have been there), "Not on the viewers' map (visited)" | named | not on the map | — |
| The stage | unchanged: the party's screen is always on stage, on any map | unchanged | unchanged | — |

- **Screens stay out of the 🙈 Hidden here row and out of Q's "next"** (`hiddenRow`, `hidden.ts:147-150`, is not
  given screens).
- **💾 Keep writes nothing for screens**: there's no per-screen flag in the game to keep (`rpg.ts:837`
  `keepScreen` copies a screen's looks and objects, not whether viewers see it).
- **Older apps opening a new session** (a mid-show resume across versions): they read only `knowledge` (visited now),
  and their session repair **deletes every `screen:` key** from `reveals` (`session.ts:2901` keeps only what
  `isRevealKey` knows), so whatever the host showed or hid on the maps is gone after they save. Screens shown but not
  visited come back unknown (safe). **A visited screen the host hid comes back on their map**
  (the one unsafe direction: it needs an older app resuming a newer show, and viewers have been there). Each half
  gets its Changed line in the step that causes it (§M.9). **Back in the new app** after such a resume, what the older
  app discovered is picked up (§M.3.5 step 1b) and the party's visited screens stay on the map (§M.3.2's visited rule);
  the host's Shows and Hides from before it are lost (the older app deleted them).
- **Older apps opening a new game file**: a screen-target button does nothing (safe).
- **Phones**: nothing.

### M.5 Every feature of every part, and how it's kept

- **The map setting**: Full maps start shown; "Only discovered" ones start hidden; "Hidden" maps are never shown,
  whatever the host does (the menu lines are greyed, a button answers so). Kept.
- **How viewers draw it**: three states (unknown, on the map and dimmed, visited and named). Neighbours on the same map
  only. Exit arrows into unknown cells, the crop margin, and a whole map staying hidden until something on it is known.
  Kept, reading the record.
- **Walking** discovers on its own, with no prompt and no separate step. Kept (`discover` in the move's own step).
- **Lifetime**: the record lasts the whole show and across rounds of the same world (it's per world, like objects').
  Kept.
- **One window's masks** (§1.3): kept as built; the new menu lines use `screenSaid` for their heading and words.
- **The full map's state line** (`MapJump.svelte:218-222`): by §M.2's words.
- **Jumping and moving to any screen**, the pad, the party menu, drag-to-move: unchanged.
- **`mapShown` (🗺 Map on stream, V) and split view**: unchanged (outside any step, `toolset.ts` `SHOWN`).
- **A map's visibility changed mid-show** (✎ Improvise, Resume with my edits): Full → "Only discovered" keeps every
  screen viewers had seen (the record keeps its `true` entries on Full maps too, §M.3.1), as `knowledge` does today;
  "Only discovered" → Full shows the rest; → "Hidden" takes the map off, and back again brings the entries back.
- **A screen deleted mid-show** (✎ Improvise): its `screen:` entry stays harmlessly (no screen reads it). The
  `forgetSpaces` pattern isn't needed; a builder may add `forgetScreens` beside it (`hidden.ts:128-131`).

### M.6 Keys

None. (Show/Hide on map is a menu and button verb. J, V and the pad are unchanged.)

### M.7 Tests

#### Unit, to update
- `src/lib/rpg.test.ts`: every test reading `st.knowledge[...] === 'discovered'` reads `mapState` with the record;
  `discover`, `moveTo`, `joinParty` take the session.
- `src/lib/toolset.test.ts`: a move's Undo now restores `reveals:screen:<w>` too, and leaves `reveals:object:<w>`.
- `src/lib/actions.test.ts`: tests that build `knowledge` by hand.
- `src/lib/migrate.test.ts`: the fixtures with `knowledge`.
- `src/lib/hidden.guard.test.ts`: `MapView.svelte`, `MapJump.svelte` and `RpgStage.svelte` are in `FILES` already
  (`dir('src/play/rpg/')`), so the record's reads there are guarded as they stand. Add a second check, `KNOWLEDGE =
  /\.knowledge\b/`, over `FILES` **minus `src/lib/rpg.ts`** (which owns `knowledge`: `discover`, `screenNamed`,
  `screenVisited`, `mapState` read it, `rpg.ts:311-317, 941-965`), so `MapView.svelte:65`'s raw host read and
  `MapJump.svelte:218-220`'s go through `mapState` and `screenVisited`. Its "would catch a read" case gains a
  `st.knowledge[s.id]` line. (`rpg.ts` stays under the first check: `discover` and `mapState` reach the record through
  `seeScreen`, `putShown` and `hiddenIn`.)

#### Unit, to add
- `src/lib/hidden.test.ts`: the screen key (`isRevealKey` takes `screen:w/s`); `startsHidden` and `hiddenIn` for every
  row of §M.3.2's table; `putShown` on a screen keeps the entry it writes (a `false` on a discovered map, a `true` on a
  Full one), while an object's equal-to-start entry still goes; `seeScreen` writes `true` on no entry and leaves a
  `false`; `revealSlice('screen:w/s')` is `reveals:screen:w`.
- `src/lib/rpg.test.ts`: walking onto a screen the host hid shows it; walking next to an unvisited one the host hid on
  an "Only discovered" map doesn't (the case normalising would break); a Full map's Hide; a hidden map's screens never
  show; a visited screen with no entry is on the map; a Full map switched to "Only discovered" keeps the screens walked
  near; `mapVisible` and `mapCrop` follow the record.
- `src/lib/toolset.test.ts`: Hide on map, then a move elsewhere, then Undo twice. Each Undo restores only its own
  changes: the screen stays hidden after the move's Undo and is shown again after the Hide's Undo. An object Show in
  the same world survives both.
- `src/lib/migrate.test.ts`: a saved show (from 8c3ca26d's shape) with visited and discovered screens on a discovered
  map and a Full map, and Undo/Redo snapshots of two moves: after `migrateSession` the record holds them, `knowledge`
  only visited, `inReveals` set; Undo and Redo through every step keep the viewers' map right; a second pass changes
  nothing. Plus: the round's first step (its `before` has no world, its `after` does): both sides get the slice key
  (`{}` before), and its Undo leaves no screen on the map; a marked world with a stray `'discovered'` entry (step 1b)
  becomes `true`, and one where the host's `false` is set stays `false`.
- `src/lib/actions.test.ts`: a screen target's describe, run, one-window words, a hidden map's answer; `refs` for a
  deleted screen; `listedit` `showTarget`/`setShowTarget` round trip for `c:`.
- `src/lib/worldedit.test.ts`: `duplicateWorld` repoints a screen target.

#### e2e, files whose assertions this makes outdated (update)
- None found by grep: `rpg.mjs:2122, 2167, 2177` check one-window names ("? (not visited)"), which M keeps.
  `MapView`'s tooltip " (not discovered)" (`MapView.svelte:243`) keeps its words (it now means "not on the viewers'
  map"); re-check `rpg.mjs` for any assert on that tooltip when building M2.

#### e2e, to add
- `tests/e2e/rpg.mjs`, two windows: right-click an unknown minimap screen › 👁 Show on map: the audience window's map
  draws it dimmed and unnamed; `Ctrl+Z` takes it off. 🙈 Hide from map on a visited screen: gone from the audience map;
  walk back onto it: it's there again, named.
- `tests/e2e/rpg.mjs`, one window: the same menu's heading and the step's words read "? (not visited)" for an unvisited
  screen; the ⤢ Full map's side button works without 🫣 Peek and never shows the name.
- `tests/e2e/rpg.mjs`: an object button "Show Cave on the map" puts it on the audience map.
- `tests/e2e/rpg.mjs`, one window: the same button on an object, with Cave not visited: its label, the toast and the
  📜 Log step read "? (not visited)" or "a screen", never "Cave"; and a board-game space's ⚙ Buttons… (one window)
  offers no "Screens" group (M3).

### M.8 Docs and changelog
- `docs/GAMES-MAKER-SPEC.md:835` ("Map editing in play"): built, one screen at a time (the whole map and "reset
  knowledge" are not part of it); `:488` the knowledge type.
- `docs/SPEC.md`: the RPG model block (`WorldState.knowledge` visited only, `inReveals`, `reveals` `screen:` keys); the
  RPG host section near `:1636` (the minimap's and full map's menu lines); the undo parts (screens' slice).
- `docs/hosting.md` RPG rounds (`:687-725`): "The map on stream (V) shows only what viewers know: right-click a screen
  on the minimap or the full map for 👁 Show on map or 🙈 Hide from map."
- `docs/making-games.md` "The RPG map": a button can show a screen on the viewers' map.
- **WHAT_MOVED** (`game` part): "RPG rounds: right-click a screen on the minimap or the ⤢ Full map for 👁 Show on map or
  🙈 Hide from map (the viewers' map; walking still shows screens by itself)." **RENAMED**: none.

### M.9 Build steps

1. **M1** · **RPG: what viewers' map shows is in the one record of what's shown, old shows moved over** (§M.3.1–M.3.5:
   the screen kind, `inReveals`, `discover`/`mapState` and their callers, the host map's shading, the guard,
   `screensFromKnowledge` with the log). Nothing on screen changes. Docs: SPEC.md's model and undo parts. *Changed: An
   older version of the app resuming an RPG show forgets which screens viewers' map showed that nobody has visited yet
   (they come back unknown).* (M1 causes it: it takes `'discovered'` out of `knowledge`.)
2. **M2** · **RPG: 👁 Show on map and 🙈 Hide from map for a screen** (§M.2, §M.3.3 `setScreenShown`, the menus, the
   full map's side button and state line). Docs: hosting.md, GAMES-MAKER-SPEC.md, WHAT_MOVED. *Added: In an RPG round,
   right-click a screen on the minimap or the ⤢ Full map to show it on the viewers' map before anyone gets there, or to
   hide it again (even one they've visited). Walking onto it shows it again; each is one step for Ctrl+Z.* Plus
   *Changed: An older version of the app resuming such a show puts a visited screen you hid back on viewers' map.*
   (M2 causes it: it's the first step a host can hide one with.)
3. **M3** · *[After K2, Part 5.]* **Actions: 👁 Show / 🙈 Hide can aim at a map screen** (§M.3.6). Docs:
   making-games.md, GAMES-MAKER-SPEC.md's actions. *Added: A button can show a screen on the viewers' map, or hide it
   (“you read the old map: the Cave appears”).*

---

## Area K. A 🤫 Send a card button can hand out one of the 🤫 Cards

### K.1 Today

- **The action** (`model.ts:1866-1871`): `{ do: 'card'; slide: Slide; to?: CardWho; until?: 'host' }`. Its card is a
  bare slide inside the button.
- **Running it** (`actions.ts:620-634`) only offers the card: `ctx.offerCard({ from, quiet, slide: copy, to, until })`
  (`CardOffer`, `actions.ts:69-82`). The host presses 📤 Send in `CardSend.svelte` with `preset` (`:85`), which shows
  the card counted, never its content (`:615-620`), and sends `content: { slide }` (`:484-485`). The "already out to
  them" refusal skips presets (`:445`).
- **A sent card's content** already has a "from the 🤫 Cards" form, `{ saved: Id }` (`model.ts:1289`), read by
  `sentSlide` (`sentcards.ts:87-91`) and `sentState` (`:96-99`: 'edited' when its hash changed, 'gone' when deleted),
  so such a card gets **"· out"** in the 🤫 Cards list (`CardSend.svelte:178-188`) and **↻ Send again** after an edit.
  A button's card, sent as `{ slide }`, gets neither.
- **The 🤫 Cards** (`Game.cards: SavedCard[]`, `model.ts:856-860`): a name and an optional default `until?: 'host'`
  (left out: until the round ends), edited in `src/editor/CardsEditor.svelte`; delete is instant with Undo (`:79-95`).
- **The editor's card row** (`ActionListEditor.svelte:615-641`): words box (dotted and Edit card… shut in one window,
  `:617-635`), "Who gets it" (`CardWho`), Lasts (until the round ends / until you take it back).
- **Copy/paste** carries wheels, dice, shops and tokens (`clipboard.svelte.ts:103`, `USED`; `holdUsedBy` `:144`,
  `adoptUsedBy` `:165`), and a round copy the same (`roundcopy.ts:18-27`, `RoundBundle`). Not cards.
- **`actionProblem` has no `card` case** (`refs.ts:12-66`, default null).
- **Readers that read a button's card slide**: `usage.ts` `allCardSlides` (`:178-206`, `:182`) and `actionSlides`
  (`:212-219`), `validate.ts` `cardsIn` (`:985`), `find.ts` `buttonWords` (`:29`), `historylabel.ts:161`,
  `listedit.ts` `copyActions` (`:42`).

### K.2 The concept, its words, and the lifetime rule

**The concept.** A 🤫 card is written once and can be handed out by the tools row or by any button. A card button
either **holds its own one-off card** (as today) or **points at one of the 🤫 Cards** ("Hand out: Treasure map"). A
pointed card is offered by reference and follows the 🤫 Card rules already built: "· out", "changed in the editor" with
↻ Send again, deleted cards coming off. That's the whole merge.

**Words.**

| Where | Label |
|---|---|
| The card row's new select (first in the row), `aria-label="Which card"` | **Its own card** · then each 🤫 Card by name, as "Hand out: <name>" · (a deleted one: "⚠ Deleted card — pick another") |
| The row, pointed | the card's summary ("1 line of words, 1 picture", `cardSummary`) and, in the editor, **✎ Open in 🤫 Cards** (it goes to that card); the words box and Edit card… give way |
| The button's own label | unchanged, **never the card's name**: "🤫 Card for whoever set it off" (`actions.ts:311-312`) |
| The offer in 🤫 Cards › Send a card (`CardSend.svelte:615-620`) | pointed: "<name> · <summary>" (names only, as the 🤫 Cards list shows them in one window, `:175-188`); own card: as today |
| Lasts, pointed | **as the card says (until the round ends / until you take it back)** · until the round ends · until you take it back |
| Lasts, own card | as today (two choices) |
| A run with the card deleted | "That card no longer exists" |
| Checklist (the button's place) | "… has a button that points nowhere (its card no longer exists)" (the existing words, `actionProblem`) |

**The lifetime rule (owner asked the spec to settle it).** A pointed button's **Lasts wins when it says one**; left at
"as the card says", the 🤫 Card's own default (`SavedCard.until`, else until the round ends) applies **at the moment the
button runs**. So one 🗺 Treasure map can last until taken back when the host sends it, and until the round ends when a
Mystery space hands it out, if that button says so. Pointing a button at a card the first time sets its Lasts to "as
the card says". The host can still change it in the offer before 📤 Send, as today (`CardSend.svelte:397`).

### K.3 Model

#### K.3.1 Game (`src/lib/model.ts`): no `GAME_VERSION` bump

- The card action becomes `{ do: 'card'; slide: Slide; saved?: Id; to?: CardWho; until?: 'host' | 'round' }`.
  - `saved`: "one of the 🤫 Cards (Game.cards), by id: it's offered by reference, and `slide` is only a placeholder".
  - `until: 'round'` is new and only means something with `saved` (it overrides a card whose own default is "until you
    take it back"). An older app reads anything but `'host'` as until the round ends (`actions.ts:631`): safe.
- **The reference only (owner's answer), and the placeholder.** When `saved` is set, the file holds **no copy of the
  card**. But `slide` stays **an empty placeholder** `{ background: {}, elements: [] }`, because an older app reads
  `a.slide` without a guard and would throw on a missing one:
  - `actions.ts:628` `JSON.parse(JSON.stringify(a.slide))` (`JSON.parse(undefined)` throws: running the button breaks);
  - `listedit.ts:42` `reSlide(a.slide)` (copying the button breaks);
  - `usage.ts:182, 215` push it, and `validate.ts:985` `cardsIn` feeds it to `cardFileProblems` (the editor's checklist
    breaks).
  The placeholder holds nothing of the card (no words, no file), so it is not the copy the owner turned down.
- **Repair** (in `repairSoundCues`' walk, `model.ts:3453-3478`, which visits every list): a `saved` that isn't a
  non-empty string goes; with `saved`, `slide` is reset to the placeholder (so words an older app typed into it are
  dropped: the reference wins); `until` keeps only `'host'` or `'round'`, and `'round'` only with `saved`.
- **No migration**: nothing old changes shape.

#### K.3.2 Play

- `CardOffer` (`actions.ts:69-82`) gains `saved?: Id`.
- `runAction` `case 'card'` (`:620-634`): pointed, it finds the card (`savedCard`, `sentcards.ts:84`); gone, it returns
  "That card no longer exists" and offers nothing. Otherwise it offers `{ slide: clone of the 🤫 Card, saved, to, until:
  a.until ?? card.until ?? 'round' }` (§K.2). Own card: as today (a copy, so editing the button mid-show never changes a
  card already out).
- `CardSend.svelte`:
  - `preset` (`:85`) gains `saved?: Id`;
  - `send()` (`:484-485`): a preset with `saved` sends `content: { saved }`, so 📤 Send posts it by reference;
  - **the "already out" refusal** (`:443-455`) applies to a preset with `saved` too (today it returns early for every
    preset): the same 🤫 Card already out to exactly these players for as long is refused with "Card 3 is out to them
    already: ↻ Send it again in Out now…", so a pointed card never lands twice on one phone;
  - the preset row (`:615-620`) by §K.2.
- **Nothing changes on the wire**: `{ saved }` cards already go as "Card N", their names never reach phones
  (`buzz.ts` `sessionCards`).

#### K.3.3 Readers: a pointed card counts once, as the 🤫 Card

| Reader | Change |
|---|---|
| `refs.ts` `actionProblem` | new `case 'card'`: `a.saved && !game.cards?.some((c) => c.id === a.saved)` → "That card no longer exists". So `objectPointsNowhere` (RPG objects), `toolButtonProblems` (`validate.ts:1010`, tokens, wheels, dice) and the board checklist list the button |
| `usage.ts` `allCardSlides` (`:182`) | skips a pointed button (the card is listed once, as "Card: <name>", `:203`) |
| `usage.ts` `actionSlides` (`:215`) | skips the placeholder (its files are counted under the 🤫 Card) |
| `validate.ts` `cardsIn` (`:985`) | skips a pointed button (its phone checks are the 🤫 Card's) |
| `find.ts` `buttonWords` (`:29`) | skips the placeholder (the words are found under the 🤫 Card) |
| `historylabel.ts:161` | unchanged (a pointed button's slide path is never edited) |
| `listedit.ts` `copyActions` (`:42`) | unchanged (re-ids an empty slide); a duplicated button points at the same card |
| History labels for the row's edits | "Pointed a button at card “X”" / "Gave a button its own card" |

### K.4 Who sees what

| | Host panel, one window (on stream) | Two windows | Phones | Older apps |
|---|---|---|---|---|
| The button's label | never names the card (as today) | same | — | — |
| ⚙ Buttons… in play | the words stay dotted, Edit card… shut (as today); the "Which card" select lists **names only** | names and summaries | — | — |
| The offer | "<name> · <summary>", never what's on it (as the 🤫 Cards list) | same | — | — |
| 🤫 Cards' list after a secret space hands it out | "Treasure map · out" (names only; accepted by the judges) | "· out to Ann" | — | — |
| The card on a phone | — | — | as any 🤫 Card: words and files, labelled "Card N", never its name | unchanged |

**What an older app loses on a file saved by the new one**: a pointed button offers an empty card ("Nothing on it"),
and its 📤 Send stays off ("Put something on the card first", `CardSend.svelte:341, 474`): nothing wrong ever reaches a
phone, but the card can't be handed out from that button there. Its Lasts "until the round ends" if it said `'round'`.
One Changed line says so.

### K.5 Every feature of every part, and how it's kept

- **Running a button only offers the card.** Nothing reaches a phone until 📤 Send. Kept.
- **Who gets it**: the button's "Who gets it" with each place's wording ("Whoever landed there", "Whoever spent it":
  `cardFor`, `actions.ts:186-205`). Kept for both kinds.
- **How long**: §K.2.
- **Two copy rules, on purpose**: a button's own card is copied when offered (editing it mid-show never changes one
  out); a pointed card goes by reference (edited mid-show, every sent copy comes off the phones until ↻ Send again;
  five Mystery spaces mean more resends). Kept as stated.
- **Card limits, refusals** (`roomCardsFull`), the tile and Final cards' Goes to, question cards, 🎭 deal parts and
  the play-side boxes: unchanged.
- **Deleting a 🤫 Card** a button points at: instant, with Undo (owner's answer); the button's row shows "⚠ Deleted card
  — pick another"; the checklist lists the button; running it says "That card no longer exists". Cards already out from
  it come off as for any deleted 🤫 Card (`sentState` 'gone').
- **Copy and paste (one rule)**: the pointed 🤫 Card **comes along**, as shops do. `USED` (`clipboard.svelte.ts:103`)
  gains `'cards'` (`holdUsedBy` / `adoptUsedBy` then carry it by id, with the files it shows), `clipboard` gains
  `cards: SavedCard[]`, and a round copy's `usedBy` (`roundcopy.ts:18-27`), `RoundBundle` (`clipboard.svelte.ts:29-41`)
  and the same-id-other-content rule (`roundcopy.ts:169-207`) take `cards` as they take `shops` (a card of the same name
  and content is matched, as `settleNames` does for shops: `ROUND_NAMES` gains `'cards'`). There's no inline-copy
  fallback: a card that can't come along (none: it always can) would leave a checklist line.
  **Replaced (MERGES-3-SPEC §X, by the owner's answer of 2026-12-05):** a paste no longer adds what it uses by id
  only. Pastes go through the round's name rule (`addCopied` in `roundcopy.ts`): this game's own token, shop or 🤫 Card
  is used when it has the same one (by id, or by name and content), and one of a name here with other content comes in
  as a named copy. `adoptUsedBy` is gone.
- **K3 (the owner said yes, 2026-12-05)**: the own card's Edit card… gets the 📱 On their phone preview
  (`PhoneCardPreview.svelte`), which stays shut when masked: Edit card… is off there, so its window never opens. Built
  in `SlideModal.svelte`'s head (its `phone` prop, the card's only), off at first as in 🤫 Cards, beside the slide
  editor in a wide window, else above its inspector, as in 🤫 Cards (the same 1080px rule as `SavedCardEditor.svelte`).

### K.6 Keys

None.

### K.7 Tests

#### Unit, to add
- `src/lib/actions.test.ts`: a pointed button offers the 🤫 Card's slide with `saved`; Lasts by the rule (button
  `'host'`, button `'round'` over a card's `'host'`, unset with the card's `'host'`, unset with none); a deleted card
  answers "That card no longer exists" and offers nothing; `describeAction` never names the card.
- `src/lib/refs.test.ts`: `actionProblem` for a pointed button whose card was deleted.
- `src/lib/validate.test.ts`: the checklist line for a token's, a slice's and an RPG object's pointed button.
- `src/lib/usage.test.ts`: a 🤫 Card pointed at by three buttons is listed once; the placeholder adds nothing.
- `src/lib/migrate.test.ts` (repair): `saved` with a non-empty `slide` gets the placeholder; a bad `saved` goes;
  `'round'` without `saved` goes.
- `src/lib/sentcards.test.ts`: a card sent `{ saved }` from an offer is marked out, and 'edited' after the 🤫 Card
  changes.
- `src/lib/clipboard.svelte.test.ts`: buttons pointing at a card paste into another game with the card; a round copy
  brings it; a same-named same-content card there is reused.

#### e2e, files whose assertions this makes outdated (update)
- None found: `cardaction.mjs`, `cardrounds.mjs` and `partnersend.mjs` drive own-card buttons (`aria-label "Card
  words"`), which keep their row; the new select comes first in the row, so re-check any `nth()` on the row's
  controls in `cardaction.mjs` when building K1.

#### e2e, to add
- `tests/e2e/cardaction.mjs`: a button pointing at a 🤫 Card; run it, 📤 Send: the 🤫 Cards list says "<name> · out";
  edit the card in the editor mid-show (Resume with my edits, or the live editor where the game allows): Out now offers
  ↻ Send again; a second 📤 Send of the same offer to the same player is refused with the Out now line.
- `tests/e2e/savedcards.mjs`: delete a 🤫 Card a button points at: the note offers Undo, the checklist lists the
  button, Undo clears it.

### K.8 Docs and changelog
- `docs/SPEC.md:2150` (Send a card) and the model block (the card action's `saved`, `until: 'round'`).
- `docs/hosting.md:658` (buttons' 🤫 Send a card): "…its own card, or one of the 🤫 Cards (then it's marked · out, and
  ↻ Send again after you change it)".
- `docs/making-games.md` "Private cards" (`:152-156`): a button can hand out one of these.
- `docs/PARTNER-CLUES-SPEC.md` §12.2 (the card action): a note that it can point at a 🤫 Card.
- **WHAT_MOVED** (`editor` part): "A 🤫 Send a card button can hand out one of the 🤫 Cards: pick it in the row's first
  select (Its own card is the old way)." **RENAMED**: none.

### K.9 Build steps

1. **K1** · **Buttons: a 🤫 Send a card button can hand out one of the 🤫 Cards** (§K.3, §K.5 without copy/paste: the
   model and repair, the placeholder, the run and the offer by reference, the "already out" rule for it, the readers,
   the row's select, Lasts). Docs: SPEC.md, hosting.md, making-games.md, PARTNER-CLUES-SPEC.md, WHAT_MOVED. *Added: A
   🤫 Send a card button (on an RPG object, a space, a token, a wheel slice or a die face) can hand out one of your
   🤫 Cards instead of its own: write the card once, and the 🤫 Cards list marks it · out, with ↻ Send again after you
   change it.* Plus *Changed: Older versions of the app can't hand out such a card from its button: it shows as an
   empty card there.*
2. **K2** · **Buttons: copying a button that hands out a 🤫 Card brings the card along** (§K.5 copy and paste, round
   copy). *Changed: Copying buttons, or a round, into another game brings the 🤫 Cards they hand out.*
3. **K3** · *[The owner said yes on 2026-12-05, Part 6.]* **Buttons: 📱 On their phone in a button's own Edit card…**.
   *Added: A 🤫 Send a card button's own card shows 📱 On their phone in its Edit card… window, as the 🤫 Cards do.*

---

## Area P. One "Playing now" list, and one stop, for every long sound viewers hear

### P.1 Today

- **Slide media** registers with the media list (`registerMedia`, `mediactl.svelte.ts:135`; callers
  `MediaPlayer.svelte:124`, `YouTubeEmbed.svelte:133`, `PlayerEmbed.svelte:37`, `MissingMedia.svelte:12`). The host
  panel draws a row per element (`MediaControls.svelte`, in `HostPanel.svelte:1852`): ⏸/▶, ⏮, −5/+5, seek, mute,
  volume, loop; external players get ⟲ Restart and ■ Stop. Two windows: the audience window's elements report back
  (`remoteMedia`, `sync.svelte.ts:299-319`) and commands go there (`mediaCommand`, `:544`). Rows are named by role
  ("Video 1"), never by file (`MediaControls.svelte:18-29`).
- **Game cues** (the intro song, the Final's think music, a 🔊 Play a sound action's file, the stings) go through one
  slot, `live.sound` (`live.ts:222`, `SoundCue` `:61-73`, `playSound` `:423-434`, `playCue` `cues.ts:32-37`), and play
  as bare `<audio>` elements in the audience view (`AudienceView.svelte:567-590`, `:1534-1545`): late by 4 s doesn't
  play, `cut` stops earlier cues, at most `MAX_CUES = 3` (`live.ts:437-449`), a failed file falls back to its built-in
  sound, ⬛ holds them (`hold.ts:6-19`). Nothing registers them.
- **🔇 Stop sounds** (`ToolLauncher.svelte:60-64, 566-572`) shows only while the intro or think music may play
  (`Play.svelte:1528-1548`, `introNonce`; `:7823`). It sets `live.sound = null` (every cue stops). A long 🔊 Play a
  sound from a space, object or slice gets no button (only Shift+M), and the host can't tell it's still playing.
- **Keys** (`Play.svelte:6785-6806`, `hostkeys.ts:211-212`): Space, ←/→, M (and Y) go to the slide media row
  `keyTarget` picks (`mediactl.svelte.ts:130-133`: not a silent loop, not missing); **Shift+M** stops cues, not slide
  media; **M** mutes slide media, not cues.
- **RPG music** (`MusicPlayer.svelte`, in `RpgStage.svelte:693`, never in the mirror) plays at a fixed 0.6, cross-fades,
  carries on across screens that share a track, holds under ⬛, and starts on the next click if the browser blocked it
  (`:62-75`). Nothing in the host panel pauses, lowers or stops it; Shift+M doesn't reach it.
- **Short sounds** (`CuePlayer.svelte`: dice, wheel ticks, board steps, blips) play from their own pools.

### P.2 The concept, "long", and its words

**The concept.** "Playing now" is **every long sound viewers can hear**, listed where the media rows are now. Each has a
row named by role, with ⏸/▶, volume and ■. **🔇 Stop sounds** shows whenever any listed row is playing, and it and
**Shift+M** stop **everything listed, slide media included** (owner's answer). M still mutes the slide's media.

**What "long" means (the owner asked the spec to define it).** A sound gets a row when it is one of these:

1. **Slide media**: every row it has today (video, sound, YouTube, a link, an external player), as today.
2. **The round intro's and the Final's think music** when it's a file of the game's (`longCue`, `Play.svelte:1535`):
   always, from the moment it starts. Their built-in sounds never (they're short).
3. **RPG map or screen music**: always, while a track plays.
4. **Any other game cue with a file** (a 🔊 Play a sound action's file, a cue key played by a button, a sting given a
   long file in 🔊 Sounds) **once its length is known to be 8 seconds or more** (`LONG_SOUND_S = 8`, in `live.ts`), or
   unknown or endless (`duration` `Infinity` or `NaN` after `loadedmetadata`: a stream). Until then it has no row.
   Built-in sounds never.

Never rows: the right, wrong, buzz and coin cues, the Daily Double sting, time's up, wheel ticks, dice rattles, board
steps, blips (`CuePlayer.svelte`, never registered), and the intro's built-in sting.

**"Listed" (what Stop stops, and what makes 🔇 show)**: every row except a **silent loop** (`MediaState.silent`: a GIF
turned video), a **missing** file and a **failed** one. Those keep their rows but Stop leaves them alone (stopping a GIF
would freeze the picture), and they never make 🔇 show.

**Rows' names** (never a file name, never what set it off):

| Sound | Row name |
|---|---|
| Slide media | as today ("Video", "Sound", "Video 1"…) |
| The round intro's file | 🎵 Intro music |
| The Final's think music | 🎵 Think music |
| A 🔊 Play a sound file, or another long cue | 🔊 Sound (numbered "🔊 Sound 2" when two) |
| RPG music | 🎵 Screen music (a screen's track) / 🎵 Map music (its map's) |

**Stop, by kind**:

| Kind | ⏸ | ■ (the row's, and the Stop-all) |
|---|---|---|
| Slide media (video, sound, YouTube, link) | pause | pause (it stays on its slide, where it was) |
| External player | — (can't) | takes it off the screen (its ■ Stop today) |
| A cue row | pause | ends it (it leaves the list, as if it had ended) |
| RPG music | pause | **silenced until the track changes** (`Live.music.off = <track>`); a new track plays as usual |

### P.3 Model (nothing saved)

- `SoundCue` (`live.ts:61-73`) gains `role?: 'intro' | 'think' | 'sound'`: what its row is called. `longCue` sets
  `'intro'` / `'think'`; `runAction` `case 'sound'` (`actions.ts:513-529`) and other `playSound` callers set
  `'sound'`. `playSound` (`live.ts:423`) takes it. (Short cues pass none.)
- `MediaState.kind` (`mediactl.svelte.ts:14`) gains `'cue'` and `'music'`; `MediaRole` is unchanged.
- `Live` gains `music?: { paused?: true; volume?: number; off?: Id }`: the RPG music's ⏸, its volume (0–1, left
  out: 0.6 as today) and the track ■ silenced, by **its media id** (`Game.media`), never the element's `src` (a URL
  made in each window, so the host's and the audience window's differ). In `Live`, not in the element, so they
  **survive the audience window closing and opening again** and a re-render of the stage. Deleted when
  `session.currentRound` changes (an `$effect` in `Play.svelte`, beside the one that puts a pop-up or shop away when
  the party moves, `:1328-1345`). Not saved with the show (`persist.ts` `SavedPlay` holds
  no `Live`): a resumed show plays its music again.
- **Only the host writes `Live.music`.** `Live` goes one way, host to audience window (`sync.svelte.ts`: the audience
  window sends back only `hello` and `audience-event`s: media reports, activation, sounds played, `:295-325`); a write
  in the audience window would be overwritten by the next send and never reach the host. So the music row's ⏸/▶,
  volume and ■, and Stop-all, write `Live.music` in the host's window (`setMusic(live, patch)`, `live.ts`), and never
  go as a `mediaCommand`. The track playing now is worked out on the host by the same helper the stage uses,
  `musicAt(game, session)` (new, `rpg.ts`), lifted out of `RpgStage.svelte`'s `music` (`:104-120`), which reads only
  session state: the first pane's screen (`focusRef(st)`, or in split view the first of `occupiedScreens(st)`), that
  screen's track, else its map's; it returns `{ media, from: 'screen' | 'map' }` (the media id, not `mediaUrls[id]`).
  `RpgStage` then calls it too, so both windows agree, and ■ writes `off: musicAt(…).media`.
- `LONG_SOUND_S = 8` in `live.ts`, with `isLong(cue, duration)`.
- **Saving**: nothing new is saved with the game. Old games need no change. Phones: nothing.

### P.4 Who registers, and where

- **Cue elements** (`AudienceView.svelte:1534-1545`) register through a Svelte action `cueRow` beside `loudness`:
  `'intro'` and `'think'` at once; `'sound'` and role-less file cues on `loadedmetadata` when `isLong`. Id
  `cue:<nonce>`; label by §P.2; handle: play / pause / setVolume / stop (`cueDone(nonce)`). It unregisters on
  `ended`, removal or a cut.
- **RPG music** (`MusicPlayer.svelte`) registers its `current` element as `music` **to report** (paused, volume,
  `waiting`), label by which track it is. `RpgStage` (`:693`) passes `musicAt`'s result: the URL as today (`src`), plus
  `media` and `from`. It reads `Live.music`: `paused` pauses, `volume` sets the fade's target, `off === media` keeps it
  silent (no element plays). Its handle's `play`/`pause`/`setVolume`/`stop` are never called by the panel (the row
  writes `Live.music`, §P.3); `seek`, `setMuted` and `setLoop` are no-ops (`MediaHandle` requires them).
  **The blocked-autoplay retry** (`:62-75`) skips a track the host paused or silenced (today any click in the window
  would start it again: in one window that's every click on the panel).
- **Cue rows' commands** go as slide media's do (`mediaCommand`, applied where the element is: in two windows the
  audience window, whose `cueDone(nonce)`, `AudienceView.svelte:582`, is its own). Their handle's `seek`, `setMuted`
  and `setLoop` are no-ops.
- **Reopening the audience window** (`fromAudience` 'hello', `sync.svelte.ts:295-310`): today every reported row with a
  duration gets a `mediaWas` entry that is sought, paused and muted back on the new window. **`cue` and `music` rows
  are left out of it**: a cue never plays again in a reopened window (the 4 s rule), and the music follows
  `Live.music`, not a remembered time.
- **Only the window that plays the game's sound registers**: one window, `role 'single'`; two windows, the audience
  window's elements (`'audience'`), reporting through the existing `remoteMedia` path. The mirror plays and registers
  nothing (`AudienceView.svelte:582`, `RpgStage.svelte:693`). No new channel.
- `MediaControls.svelte` draws a `cue` or `music` row with ⏸/▶, a volume slider and ■ only (no seek, no mute, no loop,
  no ⏮). The group has `aria-label="Playing now"`. Slide media rows are unchanged. A `music` row's controls write
  `Live.music` (above); a `cue` row's send `mediaCommand`s.
- **The stage keeps its size.** The rows are drawn where the media rows are now (`HostPanel.svelte:1852`, in the host
  panel, never over the stage), in every kind of round, RPG ones included. They count toward the rule that folds the
  tools row behind ⋯ Tools when rows would push the bar out of sight (`whatmoved.svelte.ts:39`); in one window at
  1280×720 the stage's box doesn't move or shrink when they come and go (a check, §P.7).

### P.5 Every feature of every part, and how it's kept

- **Short sounds get no rows** (§P.2). Kept.
- **No file names** on rows. Kept.
- **Cue rules**: the 4 s late rule (a reopened window doesn't replay the intro), a cut stops earlier cues, at most
  three at once, a failed file falls back to its built-in sound, per-sound volume and "sounds off" in 🔊 Sounds. Kept
  (registration doesn't change `cuesAfter`).
- **The intro** stops at the first tile, and **the think music** at the answer, with Undo and Redo as today; both stay
  cues in 🔊 Sounds.
- **RPG music**: its cross-fade, carrying on across screens that share a track, a screen's music beating its map's, a
  blocked track starting on the next click (unless the host paused or silenced it). Kept. ■ is new live state (§P.3).
- **⬛ Be right back** still holds every sound and resumes it after; a row the host paused stays paused after ▶ Back
  on (`holdWhile` already resumes only what it paused; `MusicPlayer` reads `Live.music.paused`). External players keep
  their "can't be paused" row, missing files their messages, a slide's media its place when its slide comes back.
- **🔇 Stop sounds** (`ToolLauncher.svelte:566-572`): shown whenever any listed row is playing (or held under ⬛), not
  only for the intro (`Play.svelte:7823`'s `introNonce` test becomes "any listed row"). Stopping still sets
  `live.sound = null` as today, so **every** cue stops, short ones with no row included (a 5 s sound, a sting); then it
  stops what's listed (slide media paused, external players taken off, music silenced by `Live.music.off`). Its tooltip: "🔇 Stop sounds
  (Shift+M): everything viewers hear stops: the slide's video and sound, the intro or think music, a button's sound,
  the RPG music". It still shows as 🔇 alone up to 1280px wide (`ToolLauncher.svelte:623-636`).
- **Keys (spec's choice)**: Space, ←/→, M and Y reach **slide media rows only**, through `keyTarget` as today; cue and
  music rows are never key targets (clicks only). So Space never pauses the intro music instead of a clip, and in an
  RPG round the arrows stay the party's. **Shift+M** stops everything listed.
- **Two windows**: the audience window's elements are the ones heard, and they report back; the mirror registers
  nothing.

### P.6 Keys

| Key | Today | After |
|---|---|---|
| Shift+M | 🔇 Stop sounds: the game's cues, not slide media | 🔇 Stop sounds: **everything listed** (slide media paused, cues ended, RPG music silenced until its track changes) |
| M | mute the slide's media | unchanged |
| Space, ←/→, Y | the slide's media | unchanged (never a cue or music row) |

`hostkeys.ts:212`: "Stop everything viewers hear (the slide's media too, the intro or think music, a button's sound,
the RPG music)". `docs/keyboard-shortcuts.md:74` the same. **RENAMED**: none (the button keeps its name).

### P.7 Tests

#### Unit, to add
- `src/lib/live.test.ts`: `isLong` (8 s, 7.9 s, `Infinity`, `NaN`); `playSound` keeps `role`.
- `src/lib/mediactl.svelte.test.ts`: `keyTarget` never picks a `cue` or `music` row (alone or beside a silent loop);
  a helper `listed(rows)` leaves out silent, missing and failed rows; `stopAll` sends pause to slide media, stop to an
  external player and a cue, and silences music.
- `src/play/` a unit for the music's ■ state: `Live.music.off` (a media id) cleared by a new track, kept across a
  reopen (state only); `musicAt` (screen beats map, none); `setMusic` is the only writer.
- `src/lib/sync.svelte.test.ts` (or the nearest test of `fromAudience`): on `hello`, `cue` and `music` rows get no
  `mediaWas` entry; a video row still does.

#### e2e, files whose assertions this makes outdated (update)
- `tests/e2e/audio.mjs:993-1031` (6b, the think music "over the question's own clip"): after 🔇 Stop sounds, the
  question's clip is paused too, and 🔇 goes away only then (add the assert; today the clip plays on).
- `tests/e2e/audio.mjs:1034-1060` (7): the tooltip's first words stay "🔇 Stop sounds (Shift+M): " (the assert at
  `:1053` keeps matching); check only.
- `tests/e2e/hostlayout.mjs:2565` ("🔇 Stop sounds and 🤫 Cards on the board"): the intro's file now also gets a
  "🎵 Intro music" row in the panel. Re-check the one-window 1280×720 stage-size asserts there, and the rule that folds
  the tools row behind ⋯ Tools when clip rows would push the bar out of sight (`whatmoved.svelte.ts:39`, three rows at
  1280×720) now that a music row counts.
- `tests/e2e/hosting.mjs:636` (M mutes the clue's video): unchanged; check only.

#### e2e, to add
- `tests/e2e/audio.mjs`: a space's 🔊 Play a sound with a 10 s file: a "🔊 Sound" row appears (never its file name), ⏸
  pauses it, ■ ends it and the row goes; a 2 s file gets no row.
- `tests/e2e/audio.mjs`, two windows: RPG music gets a "🎵 Screen music" row; ⏸, volume, then close and reopen the
  audience window: still paused at that volume; ■ silences it until the party moves to a screen with another track;
  Shift+M silences it; ⬛ Be right back with it paused, then ▶ Back on: still paused.
- `tests/e2e/audio.mjs`: a clue with a video and the intro music still on: Shift+M pauses the video and stops the
  music; M on the video still mutes it.
- `tests/e2e/hostlayout.mjs`, one window at 1280×720: an RPG round with screen music playing and a 10 s 🔊 Play a sound
  from an object (two rows), then a board round's clue with a video and the intro music (rows up): the stage's box
  (`helpers.mjs`' `stageBoxIn`) is the same size and place as with no rows, and the tools row folds behind ⋯ Tools by its rule.

### P.8 Docs and changelog
- `docs/SPEC.md` §6.7 (`:2182-2188`): "Playing now": the rows, "long", what Stop stops; the keys table's Shift+M; the
  sound cue section.
- `docs/hosting.md`: the tools row's 🔇 Stop sounds (`:132`), and the media rows under the status line; RPG rounds
  (`:687`): the music's row.
- `docs/streaming-sound.md`: a line under the top: what Playing now lists and that Shift+M stops it all.
- `docs/keyboard-shortcuts.md:74`, `src/play/hostkeys.ts:212`.
- **WHAT_MOVED** (`game` part): "Playing now: every long sound viewers hear has a row under the status line (🎵 Intro
  music, 🎵 Think music, 🔊 Sound, 🎵 Screen music, and the slide's clips), with ⏸, volume and ■. 🔇 Stop sounds and
  Shift+M stop all of it, the slide's clips too." **RENAMED**: none.

### P.9 Build steps

1. **P1** · **Sound: long game sounds get a row under the status line** (§P.2's 1, 2 and 4; `SoundCue.role`,
   `cueRow`, the reduced row). *Added: The round intro's music, the Final's think music and a button's long sound
   (8 seconds or more) each get a row under the status line, named by what they are, with ⏸, volume and ■, so you can
   see they're still playing and stop or lower just that one.*
2. **P2** · **RPG: the screen's music gets a row: ⏸, volume and ■** (§P.3 `Live.music`, §P.4's music). *Added: In an
   RPG round the map's or screen's music has a row too: pause it, turn it down, or ■ silence it until the next track.*
3. **P3** · **Sound: 🔇 Stop sounds and Shift+M stop everything viewers hear** (§P.5, §P.6). Docs: SPEC.md,
   hosting.md, streaming-sound.md, keyboard-shortcuts.md, hostkeys, WHAT_MOVED. *Changed: 🔇 Stop sounds shows whenever
   something viewers hear is playing, and it (and Shift+M) now stops everything: the slide's video and sound too, a
   button's sound and the RPG music. M still mutes the slide's media.*

P1 before P3 (P3 lists what P1 registers). P2 any time after P1.

---

## Part 4. Where areas meet

### 4.1 Files two lanes both touch

| File | R | K | M | P | How to keep apart |
|---|---|---|---|---|---|
| `src/lib/model.ts` | `ObjectRole`, popup `talk`, `objectButtons`, repair (`repairSoundCues` gains `objectLists`) | card action `saved`/`until`, repair | `RevealKey`, `WorldState.inReveals` | — | each adds its own function; repair changes go in `repairSoundCues`' one loop in the order R, K (K's rule reads the flat `lists`, R's `objectLists`) |
| `src/lib/actions.ts` | popup describe/run, `RunContext.owner` | card run, `CardOffer.saved` | screen target describe/run | `playSound` role in `case 'sound'` | different `case`s |
| `src/lib/refs.ts` | `objectPointsNowhere` | `case 'card'` | screen target in `case 'reveal'` | — | different functions/cases |
| `src/lib/listedit.ts`, `ActionListEditor.svelte` | ＋ Add 💬 Talk, paste `talk`, owner prop | the card row | the screen target (`:714-745`) | — | **M3 waits for K1 and K2** (Part 5) |
| `src/play/rpg/hostops.ts` | `objectActs`; `talkTitle` (R1) | — | `goThrough`/`sendPartiesOn` call `moveTo(…, session)`; `setScreenShown`; a screen target's one-window words in `objectActs`' `words` (M3) | — | M1 changes call sites only; R2 the body of `objectActs`; M3's change to `words` lands after R2 (lane order) |
| `src/lib/rpg.ts` | `OBJECT_CLASSES` hint (`:588`) | — | `discover`, `moveTo`, `joinParty`, `mapState`, `screenVisited`… | `musicAt` (P2, new) | R touches one string; P adds one function |
| `src/lib/hidden.ts` | `nameSecret` read only (R1) | — | the `screen` kind, `putShown`'s screen rule, `seeScreen` | — | only M edits it |
| `src/lib/live.ts` | the popup overlay's `from` (R1) | — | — | `SoundCue.role`, `Live.music`, `setMusic`, `LONG_SOUND_S`/`isLong` (P1, P2) | different types; R1's is one field |
| `src/play/Play.svelte` | the pop-up heading through `talkTitle` (`:5551-5552`, R1) | — | — | 🔇's test (`:7823`), Shift+M, clearing `Live.music` on a round change (P2, P3) | different lines |
| `src/lib/session.ts` `migrateSession` | `buttonsFromFields` | — | `screensFromKnowledge` | — | two lines after `revealsFromParts`, R's first |
| `src/play/rpg/RpgStage.svelte` | — | — | `MapView`'s `reveals` | `MusicPlayer`'s `media` and `from` (from `musicAt`) | P2 and M1 edit different lines |
| `src/play/whatmoved.svelte.ts`, `CHANGELOG.md`, `docs/SPEC.md` | lines | lines | lines | lines | append; rebase before each commit |
| `src/lib/migrate.test.ts`, `rpg.test.ts`, `hostops.test.ts` | fixtures | — | fixtures | — | separate `describe` blocks |

### 4.2 Migrations, in one list (all by shape, idempotent, no `GAME_VERSION` bump)

| Step | What | Where |
|---|---|---|
| R2 | `ObjectRole.dialogue` / `.shop` become list entries (ids derived from the element's) | `repairScreenSlide` (game, every load); `migrateSession` (`added` objects, the log's `screen:` snapshots and its `worlds` parts' `added`) |
| R2 | `talk` kept only on an object's pop-up | `repairSoundCues`' walk |
| K1 | a pointed card's `slide` reset to the placeholder; `saved` and `until` checked | `repairSoundCues`' walk |
| M1 | knowledge's "discovered" (and every known screen) into `reveals` `screen:` keys, live and in the log (both sides of each step); `inReveals`; a marked world's stray "discovered" (an older app's) into the live record where it has no entry | `migrateSession`, after R's step |
| P | none | — |

### 4.3 What an older app loses on a file (or show) saved by the new one

- R2 (game): Talk reads "Show slide" (no title) and Shop "Open <shop>", both in its Run all; a 🛒 Shop object gets
  "points nowhere" and an empty Shop picker. Nothing hidden is shown.
- K1 (game): a pointed button offers an empty card and can't send it.
- M1 (session): unvisited screens shown on the map come back unknown (safe). M2 (session): a visited screen the host
  hid comes back (unsafe, minor). M3 (game): a screen-target button does nothing.

Each is one Changed line in the changelog of the step that causes it (R2, K1, M1, M2).
- P: nothing saved.

### 4.4 One window, in one list

- R1: Talk's title masked while the object is name-secret.
- M2: the new menu lines and steps use `screenSaid`; nothing new is named.
- M3: `describeAction`'s one-window words for a screen target never name it; callers with the session name a visited
  one by `screenSaid`; the in-play ⚙ Buttons… (masked) offers no Screens group.
- K1: names only in ⚙ Buttons… and the offer; the words stay dotted, Edit card… shut.
- P1–P2: rows by role, never by file or by what set them off. The rows sit in the host panel, never over the stage:
  the stage keeps its size.

### 4.5 Phones

None of the four changes the protocol or the room. K's pointed cards go as `{ saved }` cards already do ("Card N",
never the name). No buzzer server deploy is needed.

---

## Part 5. Build order

Every step is one commit on `main` that leaves `main` releasable: it builds, passes `npm run check`, `npm test`,
`npm run check:e2e`, `npm run format:check`, `(cd buzzer && npm run check)` and the shard check, and carries its
changelog line under `## Unreleased`; a `Changelog: the hashes for …` commit adds the hashes after it. The e2e files it
names are updated with it, and kept clean by `npm run check:e2e`, but **not run while building** (owner's rule: no
e2e file, shard or smoke run per step). The full suite (`npm run gate`, which runs every e2e file) runs **once, at the
end**, when the owner says; pushing and `node scripts/version.mjs stamp` are the owner's too, after it. Every push is a
release, so nothing is pushed between steps. The owner works only in `main`: a "lane" is a queue of commits one worker
can take while another takes a second queue; both pull and rebase before every commit, and neither leaves edits to a
shared file (4.1) uncommitted across steps.

**Lane 1 (the action editor): R then K.**
1. R1 (can ship first and alone: it's a one-window fix).
2. R2, then R3.
3. K1, then K2. (K3 only on the owner's yes.)

**Lane 2 (RPG maps): M.**
1. M1, then M2: free of lane 1 except for the shared lines in 4.1 (`hostops.ts` call sites, `migrateSession`'s order,
   `model.ts`'s types).
2. **M3 lands after K2**: it edits the same Show/Hide target code in `ActionListEditor.svelte:714-745`, `listedit.ts`,
   `actions.ts` and `refs.ts` that lane 1 edits. Lane 2 stops after M2 until K2 is on `main`.

**Lane 3 (sound): P.**
1. P1, then P2, then P3. Free of lanes 1 and 2 except `actions.ts`' `case 'sound'` (one line, P1), `RpgStage.svelte`
   (P2, M1), `rpg.ts` (P2's `musicAt`), `live.ts` (R1's overlay `from`) and `Play.svelte` (R1's heading).

**What lanes 1 and 2 could break in each other (both touch RPG), and how to keep it apart:**
- `migrateSession`: R2 adds `buttonsFromFields`, M1 adds `screensFromKnowledge`, both right after `revealsFromParts`.
  Whichever lands second puts its call after the other's; neither reads what the other writes.
- `hostops.ts`: R2 rewrites the body of `objectActs` (`:708-751`); M1 changes `goThrough` (`:760-775`) and
  `sendPartiesOn` call sites to pass `session` to `moveTo`. Different functions: a rebase, not a conflict of meaning.
- `model.ts`: R2 edits `ObjectRole` and `repairScreenSlide`; M1 edits `RevealKey` and `WorldState`. K1 and R2 both edit
  `repairSoundCues`' loop: lane 1 lands them in order.
- Test fixtures (`rpg.test.ts`, `migrate.test.ts`, `hostops.test.ts`): each area adds its own `describe`; M1's change to
  `discover`/`moveTo` signatures may touch R's new tests if R2 calls them (it doesn't: R's tests build state by hand).
- `tests/e2e/rpg.mjs`: R and M each add their own `section(...)`. Neither runs it during the build (owner's rule); the
  full suite runs once at the end.

**Suggested releases**: R1 alone; R2+R3; M1+M2; P1+P2+P3; K1+K2; M3. Any order of those that respects the lanes works.

---

## Part 6. The spec's own choices (built as written unless the owner says otherwise)

1. **R: the 🛒 label.** On an RPG object's card, an Open a shop entry reads "🛒 Shop" when it's the only one, "🛒 <shop
   name>" when there are more (§R.2).
2. **R: Character adds no empty Talk** on a kind change; ＋ Add dialogue slide does (§R.5). 🛒 Shop does add its Open
   a shop entry.
3. **R: only shop entries get the disabled state** on the card when what they point at is gone (§R.3.3).
4. **M: 🙈 Hide from map works on Full maps too**, and on visited screens (§M.3.2).
5. **M: walking next to a screen the host hid leaves it hidden**; walking onto it shows it (§M.3.2).
6. **K: Lasts**: the button's wins when it says one; otherwise the card's own default when it runs (§K.2).
7. **K: the empty placeholder slide** written beside the reference, so older apps don't break (§K.3.1).
8. **K: copying a pointing button brings the 🤫 Card along**, as shops come (§K.5). *Replaced by MERGES-3-SPEC §X
   (the owner's answer of 2026-12-05): a paste matches by name and content, as a round does, not by id only.*
9. **P: "long" is 8 seconds or more** (or unknown length) for cues other than the intro and think music (§P.2).
10. **P: Space, ←/→, M and Y never reach the new rows** (§P.5).
11. **P: 🔇 shows whenever any listed row plays**, a clue's own video included (§P.5).
12. **K3 (📱 On their phone in a button's own Edit card…)** is built only on the owner's yes. **The owner said yes
    (2026-12-05)**: built, off at first, shut in one window (§K.5).
13. **R: a migrated Talk or Shop entry's id comes from its object's** (`<el.id>-talk`, `<el.id>-shop`), so the game,
    `added` objects and step snapshots agree (§R.3.1).
14. **R: a Talk pop-up whose object can't be found any more** is titled "Pop-up slide" in one window, never its saved
    name (§R.3.3).
15. **M: a screen's entry in the record is never tidied away** (`putShown` writes `true` or `false` as given), so a
    host's Hide survives walking next to it and a Full map's seen screens survive a switch to "Only discovered"
    (§M.3.1).
16. **M: a visited screen with no entry counts as on viewers' map** (only an older app's save makes that state)
    (§M.3.2).
17. **M3: a screen target's one-window words** are generic in `describeAction` ("Show a screen on the map"); callers
    with the session name a visited one; the in-play ⚙ Buttons… in one window offers no Screens group (§M.3.6).
18. **P: the RPG music row writes `Live.music` on the host**, keyed by the track's media id, never a media command to
    the audience window (§P.3, §P.4).
