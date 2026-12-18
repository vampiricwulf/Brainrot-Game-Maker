# Making games

[← Back to the README](../README.md)

A game is a list of rounds, and each round has a mode. Every clue or screen is a **slide**: text, images, GIFs,
video, audio or YouTube, arranged freely.

## Round types

| Mode | What it is |
|---|---|
| **Jeopardy board** | 1–10 categories × 1–10 clues. Custom values, Daily Doubles, partner clues, private cards, and images on categories and tiles. |
| **Final Jeopardy** | Private wagers, think music, then a one-by-one reveal and a winner screen. With phone buzzers, players type their answers on their phones. |
| **RPG** | Players explore a map of screens, with tokens and stats, shops, characters and doorways. |
| **Board game** | A path of spaces with forks and zones. Players move by dice, a wheel, or one space per turn. |
| **Slides** | A few slides in a row: a welcome, the rules, a break. `N` goes to the next one. |

<table>
<tr>
<td><img src="screenshots/rpg-editor.png" alt="RPG world editor"></td>
<td><img src="screenshots/boardgame-editor.png" alt="Board game editor"></td>
</tr>
<tr>
<td align="center">RPG world editor</td>
<td align="center">Board game editor</td>
</tr>
</table>

## Working with rounds

- Drag round tabs to reorder them. Right-click a tab for its menu, including **Copy round**.
- `Ctrl+C` on a tab copies the round; `Ctrl+V` pastes after it.
- Anything copied into another game follows one rule, a whole round or something smaller (a clue, a category, an RPG
  screen, board spaces, buttons, a slide or slide items): what it uses comes along (wheels, dice, tokens, stats, shops,
  🤫 Cards and their files, with a picture's 🗜 smaller copy for phones). Where this game already has the same token,
  shop or 🤫 Card (the same name and content), it uses this game's own and says so ("Used this game’s “Gold”"); one of
  the same name but different comes in as a named copy ("Gold (copy)"). A pasted thing that names one this game has by
  its id uses this game's, even when it was changed since the copy (a toast says the copied one was different). Wheels
  and dice are matched by id only. During a show the toast gives only a count ("Pasted: 1 thing matched one this game
  has"), as the host panel may be on stream. One Undo takes the paste and what it brought away together.
- **＋ Add round** offers the five kinds of round first, then 📥 Import rounds… and 📋 Paste round, then the templates
  to start from (each one's tooltip says what it is). New rounds go before the Final. A game's first slides round is its
  introduction, so **📽️ Slides (an introduction, at the start)** puts it first; with a round open, **📽️ Slides after
  “…”** puts it right after that round instead. The **Classroom board** template is a 4 × 5 board of school
  questions whose turns go round in seat order and whose misses cost nothing. On the first screen, **🏫 Classroom board**
  (beside ✨ Try a sample game) makes a whole game of it: four teams (Team 1–4, rename them on ▶ Play) and no phones needed.
- **📥 Import rounds…** brings rounds in from a `.brainrot` file or from a game exported as a web page. The worlds,
  wheels, dice, tokens, stats, shops and files a round uses come along with it, and so do the 🤫 Cards its buttons
  hand out (copied buttons bring them too, by the same rule). If something with the same name already exists but
  differs, it comes in as a copy (for example "Potion (copy)"). The other game's 🎭 deals are listed too: one ticked comes with the wheel it
  draws from (this game's own when it has the same wheel). The rest of that game's 🤫 Cards tab, its sounds and theme
  stay in it.
- **＋ Add tiebreaker (optional)**, at the end of the round list, adds a tiebreaker clue. Its page's **✍ Everyone
  answers** has the tied players type their answer on their phones, and can give it multiple choice (with no right
  answer ticked, you pick the winner with 🏆), and its **⏱️ Countdown** gives it seconds of its own. **＋ 🤫 Card** gives it cards for the tied players (each goes
  only to them, when you send it in play); an ❓ Ask a question button's ✎ Question… dialog has ＋ 🤫 Card too, its
  cards starting with whoever set it off, or everyone, and each card's 📱 On their phone shows it as a phone gets it (not in single-window mode, where viewers would see it).
- The **Checklist** at the foot of the list on the left says what's left to do before ▶ Play (⚠, counted in its
  heading) and notes worth a look (ℹ). It stays in view however many rounds there are; click a line to go and fix it.
  Each round (and the tiebreaker) gets one line, naming two or three things ("Final Jeopardy!: no question, no
  answer") and counting more. Click its heading to fold it to the counts (▸) or open it again (▾): it starts folded on
  a window under 800 pixels high, and remembers your choice.

## Jeopardy boards

- Drag tiles, categories and rows to move them, or use `Alt`+arrows: `Alt`+`←`/`→` moves a category, `Alt`+`↑`/`↓`
  moves a row.
- A category's menu (right-click it, or its ⋯) has **📋 Copy category**, **📋 Paste category here** (over this column)
  and **📋 Paste as new category right** (in a new column beside it), to reuse a whole category (name, picture and
  clues) in another round or game; `Ctrl+C` / `Ctrl+V` on its ⋯ copy it and paste it over the column.
- A tile's right-click menu has **Make it a…**: Standard, Daily Double, Partner clue, Wheel tile, Dice tile,
  Everyone wagers, Just slides, Everyone answers, 🚫 No Pass, or Empty tile. A wheel tile's **Which wheel** offers the game's wheels and the ready-made ones
  (Point wheel, Double or nothing…): picking a ready-made one adds it to the game.
- With phone buzzers, players can **Pass** on an ordinary buzz-in clue. Tick **🚫 No Pass (everyone must play)** in the
  clue editor (or 🚫 No Pass in the tile's right-click menu) for a clue everyone has to try; the tile shows a 🚫 on the
  board. On clues everyone answers, Daily Doubles, partner clues, Everyone wagers tiles and the Final the tick is shown already on, and can't
  be changed: they never offer Pass.
- **Partner clues** are for two players without buzzers, with an optional steal on a miss. **Who plays** makes it
  sides of several instead: the picker and partners the wheel picks (how many: 2–12), the picker against everyone
  else, or two teams you make when it opens. Place them by hand or at random. Their less common settings are under
  **▸ More rules**. With the picker against everyone else or partners the wheel picks, the others can play **each for
  themselves**. With sides, **Who describes** can be *nobody: a race*. The **🔔 Buzzers** line has ☐ **The guessers
  buzz in** (on their phones, once the countdown starts), **A wrong guess costs** (a share taken only from whoever
  guessed), ☐ **They lose together** (a wrong guess costs the whole side) and, with sides, **When a side gets it**
  (each scores in full, they split it, or only whoever answered scores).
- **💰 Everyone wagers** makes a tile a small Final in the middle of the board: everyone wagers in private, the question
  shows, each player's answer and wager are shown, then the board comes back. Pick it as the tile's **Type**, or with Make
  it a…. Its value is only what the tile shows. Its ⏱️ Countdown, if it has one, starts with the question; tick **✍ Players
  type their answers** to have them typed on phones. Its 🎁 reward goes to every player judged right. An older version of
  the app plays it as a plain tile, and its Start game can make it a Daily Double: open the game here again and it's an
  Everyone wagers tile once more.
- **📽️ Just slides** makes a tile its slides alone, with no answer to reveal: house rules, a break, a set of covered
  pictures to pick from. Pick it as the tile's **Type**, or with Make it a…. Its editor has no Answer, and after its last
  slide `N` goes back to the board. An answer you had written is kept: another Type brings it back. Give it a Value of 0
  when it isn't worth points, and **▦ Done ▶ board** never asks about a picked player. With phone buzzers on, they stay off
  on it until you press `U`. (Tiles ticked **No answer** in an earlier version are Just slides tiles now. A Daily Double, a
  partner clue, a wheel or a dice tile ticked so stays what it is; its editor says so, and can give it an answer step.)
  **✍ Everyone answers** is greyed on it, as there's no answer to judge the typed ones against: a tile that had it ticked
  plays without typed answers, and has its tick back when you make it Standard.
- **A hidden value**: tick **🙈 Hidden in play** beside a tile's **Value**. Viewers then see **?** in its place on the board,
  in the caption and on their phones, or the words you type in **Tile shows** ("Mystery"), until you press **👁 Show value**
  (`V`) in play or give points for the tile. With one window the host panel doesn't say it either. Words in Tile shows
  alone, without the tick, change only the tile: the value is still said once it opens. A tile with a tile image and no words
  keeps its image. The tile shows a 🙈 here. **🙈 Value hidden in play** in the tile's right-click menu is the same tick; a
  row value's menu hides the whole row's, and a category's the whole category's. An older version of the app doesn't
  hide the value: update before you host a game that uses it.
- **Wagers** (Daily Doubles, Everyone wagers tiles and the Final) go up to the player's score, or up to $2,000 if they have less. Change the
  $2,000 to suit your point values in **⚖ Rules** on the play screen: “Wagers go up to their score, or at least”.

## The slide editor

- A selected item's buttons are pinned at the top of the side panel.
- Double-click an item, or press `Enter`, to open its editor.
- Drag a box on an empty spot to select several items. `Alt`+drag always draws a box.
- Items snap into place; hold `Alt` to turn that off.
- With several selected, line them up (Left, Center, Right, Top, Middle, Bottom) or **Space evenly**.
- The **Layers** list reaches every item from the keyboard.
- The buttons after the slide tabs add, duplicate, copy, paste and delete slides.
- **Background ▾** sets the slide's color and picture.
- **Shape ▾** adds shapes and drawings.
- **🙈 Hidden in play** (a clue's, a Final's, a slides round's or the tiebreaker's items, and a question button's in ✎
  Question…, covered again each time it's asked): viewers see the item **Under
  a numbered card** (its own words and color if you like), **Blurred** or **Gone** until you show it in play. On an RPG
  screen each object has the same select in its panel (and **🙈 Hidden in play ▸** in its right-click menu), and a
  hidden object under a card or a blur shows as that to viewers, with no name.
- **💠 Prize** (a picture or a text box on a tile's question slides or its answer, a Slides round's slides, a Final's
  question or answer, or a board game zone's screen; not a 💰 Everyone wagers tile's, a 🤫 card's or the tiebreaker's): a
  token you hand out yourself in play. Pick the token, or **💠 Make this a token…** (see
  [Making a token](#making-a-token)). It wears a 💠 badge here, and none in play.
- **💠 Tokens ▾** (above those slides) puts a token's picture on the slide, already set to give it, or makes a new token
  (**＋ New token…**) and puts that there.

### Prizes: pictures that give tokens

For a wall of cards to choose from: put the pictures on a tile's slide (📽️ **Just slides** suits it), cover each under
**🙈 Hidden in play › Under a numbered card**, and pick what it gives under **💠 Prize**. One with nothing picked is a dud.
In play you turn a card, and the host panel gets a button that gives its token to the player you picked, or to whoever
picked the tile. You give any of them, or none. Nothing names a prize before viewers see it; the 🖨 Answer key says what
every card holds. (For tokens that come with a ✔ Right, all of them at once, use the tile's 🎁 Gives… instead.)
Prizes work the same on a tile's answer slide, a Slides round's slides, the Final's question and answer, and a board
game zone's screen (its **✎ Edit its screen…**): there the button gives to the player you picked, or in a board game to
whose turn it is.
A new token named as one the game has already gives that one, and says so; a picture given the name of a token with
no picture of its own becomes its picture too, in the same step.

An older version of the app shows the pictures and gives nothing: hand the tokens out by hand there.

### Pictures, video and sound

- **✎ Edit image** crops, straightens and resizes, and adds drawings, captions and stickers.
- **✎ Edit video… / sound…** trims a file, and crops and resizes a video. The change applies everywhere the file is
  used, unless you save it as a new file or pick **Only this item**.
- **Plays from … to …** sets the part this one item plays. Type times like `83`, `1:23` or `1:23.5`, and press
  **▶ Try it** to hear it. A YouTube link has no ▶ Try it: hear its part with the slide's **▶ Preview** (sound on).
- **When it plays** holds Autoplay, Loop, Start muted and Volume.
- A YouTube video can be **Sound only (hide the video)**: players hear it but never see it. **Players see** picks what
  goes in its place: nothing, a 🔊 speaker, or the speaker with a time bar that shows how long it plays. In the editor
  it shows dimmed, with a **🔊 Sound only** badge. It's for slides only: on a 🤫 card a YouTube video plays in YouTube's
  own player, so the player sees it.
- **🔁 Use another picture…** (or video, sound) swaps the file for this item only. To replace a file everywhere, use
  Replace everywhere… in **🖼 Media**.
- In these editors, `Ctrl+Enter` applies and `Esc` asks before throwing changes away.
- A picture, video, sound or font dropped where nothing takes it (just beside the slide, say) goes into **🖼 Media**,
  and a toast says so; `Ctrl+Z` takes it out.

Slide items and whole slides copy and paste between clues, rounds and games, with their pictures and sounds.

## Making a token

A token is made in one small box, **💠 New token**, wherever you are: its **Name**, its look and three ticks, so nothing
has to be finished on another page.

- **The name** starts empty, unless you typed it yourself: a text box's words (its first line), an RPG object's Name. A
  file's name never fills it (the name reaches the plates on stream).
- **The look** is what it's made from: this picture, or a text box's words (no picture). Made from nothing (a bare
  name), it has an **Emoji** box instead, which may stay empty.
- **One of a kind** (one player holds it at a time) and **On the plates** start on for a token made from a thing; a
  bare name starts as a count, on the plates. **🔒 Host only** starts off. The rest (price, ▶ Spend, limits) is in
  💠 Tokens & stats.
- A name the game already has uses that token, and says so (its button reads **Use Crown**). Given a picture, a token
  with none of its own takes it as its picture.

**From a thing:** right-click a picture or a text box › **💠 Make this a token…**, on a slide that can hold prizes (a
tile's, a Slides round's, a Final's, a zone's screen: it becomes a 💠 Prize of the new token, as the 💠 Prize list's line
does) or on an RPG screen (it becomes a pile of it; the
object's panel has the same button). An RPG thing's Class set to **💠 Tokens** opens the box too (Cancel leaves the
class as it was). **💠 Tokens ▾ › ＋ New token…** on a screen makes the selected picture or text box a pile of the new
token, or, with nothing selected, adds a pile of its emoji and name.

**✎ This token…**, beside a pile's token, a 💠 Prize's and a button's 💠 Give or take tokens, opens that token's row
from 💠 Tokens & stats in a small box where you are: its picture or emoji, its name, who sees it (**Shows**, 🔒 Host
only among them), **On the plates** and **One of a kind**. **💠 Open in Tokens & stats** goes to the rest (price,
▶ Spend, limits). Not while you edit a screen in a show.

**A pile follows its token's name.** Renaming a token renames its piles that said its old name, and changes a text
pile's words ("🪙 Coin" becomes "🪙 Gold"), in the same step ("Rename token “Coin” to “Gold” (2 piles follow)"). A
pile whose Name you typed yourself keeps it, words and all; empty its Name and it follows its token again. A pile
whose words say something else (a picture named after its file, "A shiny thing") keeps them.

**In a list:** every list of tokens ends with **＋ New token…**, made in place and picked at once: a button's 💠 Give or
take tokens (on characters, objects, board spaces, zones, wheel slices and dice faces, and a token's Spend), 🎁 What a
right answer also gives, a pile's token, and a shop's **＋ Add token to sell ▾** (the new token is sold there).
**💠 Tokens & stats › ＋ New token…** opens the box too: the new row is scrolled to, the keys in its name. A pile saved
with no token reads **None yet (made up when picked up)** until one is picked.

**On a board space:** **＋ Token on this space…** (under When landed on) takes its look from the space's picture or
emoji and its name from the space's, and makes, in one step, the token and a landing button that gives one to whoever
lands there.

## The RPG map

- The round's tick **Players take turns**: in play the stage shows whose turn it is, the blue button is Next turn ▶, and
  dice, shops and buttons left to the host (Whoever is selected, else whose turn it is, else it asks) start on that
  player. Off, an adventure has no turns, as before.
- Click a ＋ to add a screen. The ＋ column past the map's right edge and the ＋ row under it grow the map (up to 16×16).
- Drag a screen to move or swap it; dropping past the edge grows the map.
- Pictures dropped on the map become screens.
- `Shift`-click or drag a box to select several screens.
- Click ⛔ between two screens to block the way.
- A screen's **Ways out** shows where each side leads. **▸ Change…** lets you edit it.
- A button's **👁 Show to viewers** / **🙈 Hide from viewers** can aim at a screen (under **Screens (the viewers’ map)**):
  it puts that screen on the viewers' map before anyone gets there (“you read the old map: the Cave appears”), or takes
  it off. It does nothing on a map hidden from viewers. In one window the button never names a screen nobody has visited.
- A button's **Who** says who it is for. **Whoever is selected (else whose turn it is, else it asks)** (in older
  versions "Host picks who") goes to the players the host picked on the card, else the selected ones, else whose turn
  it is (a board game; an adventure with Players take turns), else the card asks, with Everyone here among the names.
  Its name in play says who before it's pressed (`Potion +2 → Bob`, `→ ?` when it will ask). Everyone and The party
  never ask.
- Any button can **▸ Needs a token**: pick the token (the list ends with ＋ New token…), how many, and tick **Uses it
  up** to have the same step take it. In play its name says so (`Go through (party): needs 🗝 Old key`, `needs 2 🎟
  Tickets`) and it runs for a player who holds it: the one among those it's for (the selected player, whose turn it
  is), else the one among everyone on the screen; two holders, its card asks which ("Who uses their 🗝 Old key?");
  nobody, it says "Nobody here holds 🗝 Old key", and the host can still run it anyway (Shift+click, or **Run it
  anyway**). The step says who used it: "Bob uses 🗝 Old key: Party through Gate" ("Bob has …" when it isn't used up).
  A door that needs a key needn't be Locked as well. In one window a 🔒 token is "a token" there, and nothing says who
  holds one: the button asks whom it's for as any button does, then runs or says "Nobody here holds it". A token
  deleted later is listed in the checklist.
- An object's **Buttons** are what its card offers in play, in order. A character's 💬 Talk (＋ Add dialogue slide, or ＋ Add
  button › 💬 Talk, adds it) and 🛒 Shop are buttons in the list too: move, copy or delete them like any other, and give a character more than
  one shop. Changing an object's kind keeps its buttons, except to Scenery, 🚩 Arrival point or ⛔ No-go area;
  making it a 🛒 Shop adds its 🛒 Shop button (with a new shop if the game has none; not while editing a screen in play,
  where the button's ＋ New shop… makes one).
- A 🚪 **Doorway** leads where its 🚪 **Go to a screen** buttons go: **＋ Add where it leads** (beside Locked, while it
  leads nowhere) picks the screen and adds the first one; add another to lead two places. Each has **Arrive at**, the
  object on that screen the party arrives at (else its 🚩 Arrival point, else the middle), and any 🚪 Go to a screen
  button has it too: a lever's, a character's, a token's Spend, a wheel slice's. On a Doorway they are its ways
  through: "Go through", the lock and the door sound, left out of ▶ Run all. Making a doorway something else keeps them
  as plain buttons.
- A **🎲 Roll dice** button with dice as typed (d6, 2d6) can carry its **results**: **＋ Result…** under it adds a row,
  a number and **or more** · **exactly** · **or less** · **to** (with a second number), words if you like ("escape"),
  and the row's own buttons. "5 or more: Send to Bonus" sends whoever rolled to Bonus once the dice land. Rows are read
  top to bottom and the first that fits wins; the checklist says when a total has no row ("Roll d6: totals 3 and 4 have
  no result") or two rows share one. Saved dice keep their faces' and totals' own lists instead.
- A **💯 Change the score** button is the same row in every list (an object's, a space's, a zone's, a token's Spend, a
  wheel slice's, a die face's): what it does to the score (+/− points, multiply, set, steal, swap; **+ dice total × N**
  on a die face only), its number, and **Host confirms as a card**. Plain points go to its Who at once. Ticked (always,
  for anything but plain points) it's a card: on a slice or a face it shows when it lands; anywhere else press the
  button in play, then confirm on the card that waits under it. It's for whoever set it off (who landed, who spent,
  the players picked), changed on the card. Copying a slice's button to a space keeps its kind and its card.

## The board game

- `Ctrl`+click adds a space, and `Alt`+drag links two spaces. **＋ Add space** adds one after the selected space.
- Arrow keys move between spaces; `Enter` opens a space's settings.
- A space's own buttons sit under its name: **🏁 Make it the start**, add a space after it, duplicate, and delete.
- **🙈 Hidden in play** keeps a space from viewers until you show it in play: **Hidden as ?** (a grey “?” in its place)
  or **Hidden, blurred** (its colour and picture blurred, never its name). With several selected, the tick hides them
  all, with the look beside it; their right-click menu has **🙈 Hide them in play** / **👁 Not hidden**. ✎ Edit board in
  play has the same select.
- **Move by** is one list: this game's dice, the standard dice (d4 to d100, 2d6), **✎ Type your own dice…** (like 3d4,
  checked before it's used), **👣 One space a turn (pick the way)**, the game's wheels, **＋ Add dice…** and **＋ Add
  wheel…**. Each change is its own step for `Ctrl+Z`. The host can change it during the show too (Move by in the turn
  box), for that night, unless they keep it with 💾 Keep for next time.
- **Spaces act by themselves** (beside Move by and Start): on, after a roll the piece moves by itself, and points,
  tokens, moves, skipped turns and "roll again" happen as it passes or lands, each one step `Ctrl+Z` takes back;
  questions, shops, rolls and anything that needs a player picked still wait for the host. Off, the host runs each from
  the blue button. It's on for every board game made from now on (＋ Add round and the built-in templates); a board game
  made before it keeps confirming until you tick it.
- A button's **Who** can be **Whoever’s up (★ picker, 🎲 turn)**: on a board the ★ picker, in a board game whose turn it
  is.
- A token's **Spending one does…**, a wheel slice's and a die face's **When it lands** can move a player too: once the
  game has a board-game round, their ＋ Add button offers **↔ Move ±N spaces**, **⏭ Skip next turn** and **🔁 Roll
  again**, as a space's does. A token's are for whoever spent it (a "Get out of jail" token that moves them one space
  on); a slice's for whoever the spin was for, else whose turn it is (a Chance wheel's "Back 3"). **📍 Send to** stays a
  space's own.
- **How to win** is notes for you; **Show it on the board** puts it on the board's top row from the start. Unticked,
  it's hidden until you show it in play (the How to win line in your panel), and a space's, a token's or a slice's
  **👁 Show to viewers** button can aim at **🏆 How to win**, so landing somewhere reveals the real rule.
- **🌀 Off-board zones** (a Shadow Realm where players are sent until they escape) are listed beside the board while
  nothing is selected, above the tips: **＋ Add zone**, drag ⋮⋮ or `Alt`+`↑`/`↓` to reorder (the host's Send to list
  follows), and a zone's ⋯ (or a right-click, or `Shift`+`F10` on its row) for ✎ Edit its screen…, ⧉ Duplicate, ▲ ▼ and
  🗑. A click on its name sets it up in the panel a space uses: its Name, ✎ Edit its screen…, its **Buttons** (a
  shop, a wheel, an "Escape: roll dice") and its Host notes. `Esc` goes back to the list. Its first 🎲 Roll dice or
  🎡 Spin is its roll: on the turn of a player in it, that's the blue button. **Leaving ends the turn** (under its
  buttons): on, a player sent out of it on their turn doesn't also roll and move; off, they do.
- **🖼 Board backdrop** edits the picture behind the board. The spaces and their links show faint over it, so a river or
  a castle lines up with the path; clicks go through them. **⬤ Spaces over it** hides them.

## Other editor tabs

| Tab | What it's for |
|---|---|
| **👥 Players & rules ▶** | Opens the play screen to set players, game rules and phone buzzers. Nothing starts until **Start game ▶**. |
| **🔊 Sounds** | The sounds played on stream: preview, replace or switch off each one. |
| **🎨 Theme** | Presets, colors, fonts (including your own font file) and background images. Click something in the preview to jump to its setting. |
| **🎡 Wheels, dice & deals** | Weighted wheels, custom dice and deals (a secret part for everyone). Each slice and face has a When it lands list: buttons, countdowns and score cards you confirm. |
| **🤫 Cards** | Private cards made ahead of time. During the show, **🤫 Cards** in the tools row sends one to chosen players' phones. |
| **💠 Tokens & stats** | **Tokens** are anything someone has a count of: 🎟 Tickets, ❤ Lives, 🪙 Gold, ❤ HP, a 🧪 Potion, a ⛑ Helmet, 🍄 Mario, a game's 🏦 Pot or a boss's HP. Each says whose it is (each player, the game or an opponent), who sees it (everyone, 🔒 only its holder on their phone, or 🔒 only you) and whether it's **On the plates** (in every round: under the score on a board, on each player's card in RPG and board game rounds; stats can be ticked too); its ▸ More has its min and max, how it's shown (a number, a bar or hearts), a price, whether play can lower it, one of a kind, what spending one does, and whether it's worn (and how it looks on the avatar). **Stats** are text, Yes/no or tags. Then the **Plates** block (what the plates show: the ticked ones, or nothing but the score; a round can choose its own in ⚖ This round's rules › **The plates show**) and **Shops**, each charging points or any token the players hold. All of it works in every round (players' cards, sheets and the plates). Each player's own starting values are set on ▶ Play › 👥 Players › ± Starting values. |

### Themes

**💾 Save as new theme…** keeps a look in My themes for any game. Under **▸ Share or bring in a theme**, use
**⬇ Export theme** (a `.brainrot-theme` file) or **📋 Copy theme code** to share it, or **📥 Import theme…** /
**⌨ Paste theme code…** to try someone else's.

**Clue text** is the look of every question and answer's main text, and of new ones. Set its font and color here, or
style one question's text in the slide editor and use **Use this style elsewhere › Everything in the whole game**: its
whole look (size, bold, outline, shadow, glow, box, alignment…) becomes the game's clue text, 🤫 cards included. The
Theme page shows that look in one line; **✕ Reset look** puts each clue's own back. Text you styled yourself keeps its
own look, field by field. A new ❓ Ask a question button's question and answer start in the clue text too, but don't
follow it afterwards. Saved and shared themes carry the clue text with them.

### Private cards

A card can hold words, pictures, GIFs, videos, sounds or a link. Only the players you send it to see it. If you host
from a single window, viewers can read a card's name in the send dialog (never what's on it), so keep the secret on the
card itself.

A **🤫 Send a card** button (on an RPG object, a board space, a token's Spend, a wheel slice or a die face) can hand
out one of these instead of its own card: pick it in the button's first box (**Which card**: Its own card, or Hand
out: Treasure map). Write the card once, and every button handing it out sends it as it is now. Its **Lasts** can be
"as the card says" (the card's own), or until the round ends, or until you take it back. A button's own card has
**📱 On their phone** in its **Edit card…** window too: the card as a player's phone gets it.

## Menus, lists and shortcuts

- **Right-click** almost anything for a menu: rounds, tiles, categories, list rows, map screens, spaces, avatars and
  items. `Shift+F10`, the menu key, or a row's **⋯** opens it too.
- Common keys work on whatever is selected: `Delete`, `F2` (rename), `Ctrl+D` (duplicate), `Ctrl+C` / `Ctrl+V`.
- **List** rows (tokens, stats, wheel slices…) have a ⋮⋮ drag handle, a **⋯** menu and a 🗑 to delete.
- Press `?` (or **❔ Help › ⌨ Keys**) to see every shortcut, for the editor and for hosting.

## Colors

Click a color box to open the picker. Drag in the square, or type a **Hex** (`#ff00e6`) or **RGB** value.
**💧 Pick from the screen** grabs a color from anywhere on screen. `Enter` or **✓ Done** keeps the color; `Esc` puts
back the old one.

## Undo and history

- `Ctrl+Z` undoes and `Ctrl+Y` redoes any change in the editor, and takes you to where it happened.
- Deleting doesn't ask first; the "Deleted … · Undo" note brings it back.
- A change made after undoing drops the steps you undid (`Ctrl+Y` can't redo them any more). The note "Dropped 2
  undone steps · ↶ Undo" says so, and its ↶ Undo takes that change back and brings them back. Over an open window,
  like the clue editor, `Tab` reaches the note's buttons after the window's own.
- The **🕘 History** tab lists every change and lets you jump back to any point. It survives a reload. **⚙ Settings**
  sets how many changes it keeps (300 by default, 20 to 2000). Lowering it forgets the oldest changes at once, and the
  window says how many (“Forgot the 17 oldest changes in 🕘 History”); a number out of range is set to the nearest one,
  and it says that too.

![The History tab](screenshots/history.png)
