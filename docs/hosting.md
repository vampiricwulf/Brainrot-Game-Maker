# Hosting a game

[← Back to the README](../README.md)

How to run a show. For every key, see [Keyboard shortcuts](keyboard-shortcuts.md).

## Before the game

Press **▶ Play** to open the pre-game screen. Everything you set here is saved with the game.

### Players

- Type a name and press `Enter` to add the next player.
- Drag a row's ⋮⋮ handle, or press `Alt`+arrows, to reorder.
- Right-click a row for its color, picture, start score, rename and delete. `F2` renames. During the game (`I`, 👥
  Players) a row's menu has the same lines, without the start score, its phone's lines while the room is up, and 🗑
  Remove player…, which asks. A player's menu anywhere (their plate, their chip) has **✎ Rename…**, which opens their row
  with their name ready to type over.
- During the game each row in 👥 Players has the player's score first under it, with ✎ to set it (asked right there;
  its own `Ctrl+Z` step). **✎ Set the score…** on a player's menu asks in the host panel's strip, in every round.
- A name, color or picture fixed in 👥 Players during the show is kept with the game as you make it (next week's show
  has it right; the editor can undo it). Players added or removed during the show are tonight's only: at the end the
  results ask **Keep tonight's players for next time? (＋ Dee, − Cy)**, with **💾 Keep them**.
- **± Start scores** sets the points a player has before the first clue, for tonight only (the column reads **Start
  score (tonight)**: start scores aren't kept with the game). In a game with tokens or stats, it's **± Starting
  values**: each player's own starting tokens and stats show under their row as well (blank: the token's or stat's
  Start). In one window this screen is on stream, so 🔒 ones aren't listed there: set theirs in 💠 Tokens & stats ›
  🔒 Host-only starting values.
- `Ctrl+Z` and `Ctrl+Y` undo and redo changes on this screen.
- Who picks first: once the board is up, the status line asks "★ Who picks first? 🏁 Roll-off: who picks · or ★ a
  player" until someone is the picker (**🏁 Roll-off: who picks**, `O`, rolls for everyone; right-click a player ›
  **★ Make the picker**, click their plate, or `P` then their number). After that it says who picks: "★ Maya picks · pick a tile" ("★ Maya picks (keeps
  the pick)" with ⚖ Rules › Who picks next › The picker keeps the pick). The ★ words are a chip: click it to ★
  another player, **★ Next seat picks** (`Shift+P`, the last one wraps round to the first) or **🏁 Roll-off: who picks**;
  it also says the rule. ⚖ Rules › **Who picks next** sets it for every board: whoever scores, the picker keeps
  it, in seat order (the first player picks first and the pick goes round the table after each clue, whoever got it),
  or whoever scores, else the next seat. A board can have its own, in the editor on its page under ⚖ This round's
  rules › Who picks next, or mid-game in ⚖ Rules › This round.

### Rules

**⚖ Rules** (the pre-game card; during the game the host panel's ⚖ Rules opens it in a window, **This round**'s own
rules first, then **Every round**) comes in parts: **Scoring** (negative scores, misses, 🏅 Placement points: what 🏅 Rank gives 1st,
2nd, 3rd…, type "5, 3, 2, 1, 0", or leave it blank for 1 point for last place and one more for each place up; the points symbol), **Turns** (who picks next, the
most players), **Final & specials** (the Classic Final, partner steals, the Daily Double's wager, the wager limit), the
countdown, the round intro, and **Host panel** (the quick ✔/✘ buttons). Closed, its line names every rule that isn't
the default. Before the game, a rule some rounds set their own way says which under it ("Double Jeopardy! sets its
own"). In the editor, **⚖ Game rules…** at the end of a round's ⚖ This round's rules opens the same window.
Mid-game, open it from **⚖ Rules** in the host panel (its tooltip says what this round sets): it starts with **This
round**, the rules the round being played sets for itself (each change one undoable step in the editor), and a game
rule this round sets otherwise says so beside it ("this round: misses cost points").

### Before you start

The **✅ Before you start** list shows two groups:

- **Going live**: the audience window, the phone room and sound (**🔊 Test the sound…**).
- **The game**: things worth fixing, one line a round as in the editor's Checklist (the same count), each with
  **Fix ›** to that place in the editor. They're only warnings.

In a game without phone buzzers that has 🤝 partner clues or 🎭 deals, *The game* also says you'll copy their cards
or parts to the players yourself. That works, but it's only a note, with two fixes:

- **📱 Use phone buzzers** turns them on (the phones get the cards); without a buzzer server it opens ⚙ Settings to set
  one up.
- **🤝 Make them normal clues** plays tonight's partner clues as normal clues: anyone can buzz, no cards to copy. The
  saved game keeps them as partner clues. `Ctrl+Z`, or **🤝 Play them as partner clues**, takes it back.

### Pick how viewers see the game

| Mode | What viewers see | Use it when |
|---|---|---|
| **Single window** | This window. Press `H` (⛶ Stage only) to hide your controls. You don't see answers before you reveal them. | You share one screen and don't mind viewers seeing your panel, and you keep the 🖨 answer key at hand. |
| **📺 Separate audience window** | A clean window for OBS or Discord. Your window keeps the answers, notes and controls. | You stream. Recommended. |

In two-window mode, **📺 Open it now** (or **Start game**) opens the audience window. Click it once so it can play sound.

> **Single window shows viewers everything on screen**, including the players' typed answers once the answer is up, and
> host notes (a hidden object goes by "🙈 Hidden object", never its name; a ✍ clue's, a ✍ question pop-up's and the Final's notes
> wait until the answer is up: hold their 📝 🫣 Peek to read them before then). A Final wager you type shows as dots, and its
> box is empty once it's in (hold 🫣 Peek to check them: viewers see them while you hold it). A player's card keeps a 🔒
> token's or stat's name and value off it but while you hold its 🫣 Peek. Every 🫣 Peek is like that: what it uncovers
> is on stream while it's on, and the ⚠ Viewers see this chip lights. So **you don't see the answers before you
> reveal them** either ("Answer hidden"): keep the answer key at hand, or use the separate audience window, which shows
> them only to you.

**🖨 Answer key** (under the mode cards, in **❔ Help** during the game, and in one window the status line's "check
your 🖨 answer key" while a clue's answer is hidden, or "what's hidden: 🖨 answer key" on a 📽️ Just slides tile with a
card still covered, with **📄 Save** beside it) opens every round's clues, answers and host
notes, what every covered card on a question holds (“Card 3: cat.png”, “Card 4: gives Mario”), the Final, the questions that ❓ Ask a question
buttons ask (each by where its button is: “Space 12”, “Cave · Riddle cat”, a wheel's slice) and the tiebreaker on a
sheet in a window of its own, with a 🖨 Print button: keep that window off your stream. **📄 Save it as a file** saves the same page to open on your phone (the desktop app always
saves it). Opened during the game, it marks the tiles already played and the Daily Doubles Start placed.

In a single window the stage keeps one size and place for the whole game, from the first board to the Final and the
results, so a crop you set in OBS once fits every round. The host panel under it is the same height throughout (RPG and
board-game rounds included: their controls go beside the stage only with the audience window), and each moment's rows
scroll inside it. **👥 Players**, **⚖ Rules** and the keys (**?**) open in that panel too: their title and **Done**
stay in sight while the middle scrolls, with a fade at the bottom while there's more below.

With the audience window, viewers see a "Starting soon…" card until you press **Start game**. A single window shows
the pre-game screen until you start: keep it off stream, or press **📺 Show the Starting soon card** (the first line of **📺 On stream**) to
put the same card on the stage (the game's title, your words, the countdown, who's playing and, with phone buzzers, the
room's QR code and code), in the size and place the stage has in the game. Under it you see the room line (someone
asking to join, with **✔ Add** and **✕ No**, right there), the countdown (**▶ Start 5 min** or **■ Stop**), **◀ Back to
setup** (`Esc`) and **Start game ▶**.

### Resuming a game

A game you left with **Exit › Keep & leave**, or one interrupted by a reload or crash, shows at the top of the
pre-game screen with **▶ Resume it**. **Start game** asks before discarding it.

In one window (the window on stream), leaving a game in the middle never shows the editor, with every clue still to
play: **Exit › Keep & leave**, a reload, or the tab closed and the app opened again (within 12 hours) opens on the
game's cover card. The card sits where the stage is in the game, at its size, so a capture of just the stage shows all
of it; **Resume game** and **Go to the editor** are under it, where the host panel is.

A countdown that was running comes back with the time it had left, paused: press **T** to start it again.

**🔁 Rematch** on the results screen starts again with the same players, colors and pictures.

## The host panel

The panel keeps the same layout in every round:

1. **The status line**: what's happening and what to do next. Where a countdown fits (a clue, the Final's wagers and
   question, the tiebreaker, a board game's turns, a question pop-up) it has **⏱ Start** and a box for other seconds;
   anywhere else `T` or ⏱ Start the countdown in the stage's right-click menu starts one, and its ⏱ shows while it's
   up. With ⚖ Rules › Countdown's **Start the countdown when a question shows** ticked, a clue, the tiebreaker and a
   question pop-up start theirs as they show (their own seconds, else the game's); the Final always starts its own,
   and a partner clue starts it on 📤 Send and start.

   Under it, **Playing now** has a row for every long sound viewers hear, named by what it is, never by its file: the
   slide's clips ("Video", "Sound", "Video 1"…, with their full controls), **🎵 Intro music** and **🎵 Think music**
   (when they're a file of the game's), **🔊 Sound** (a button's sound 8 seconds long or more) and an RPG round's
   **🎵 Screen music** / **🎵 Map music**. A game sound's or the music's row has ⏸, volume and ■: ■ ends a sound, and
   silences the music until the party goes where another track plays. Short sounds (right, wrong, the buzz, dice, the
   wheel's ticks) get no row. `Space`, `←` `→`, `M` and `Y` reach only the slide's clips, never these rows.
2. **Score chips** for each player, in every round: the player's number key and name (a click selects them, another
   lets them go), their score (a click sets it), and in a clue ✔ / ✘. A right-click (a long press on a touch screen)
   opens the player's menu. Who picks next, or in a board game or an adventure that takes turns whose turn it is,
   wears a ★. In a board game they're right under the status line, with the round's box under them; with many players
   they scroll in their own box, two rows in sight (four in the audience window's column, one when the window is
   short). In an RPG round they're beside the pad and the map, with the Objects here line beside them (or under them
   where the box is narrow); what doesn't fit the box's height folds behind **＋N more ▾**, which opens the rest in a
   box below it (ringed in yellow while one of them is selected). Each chip keeps its name and score whole.
3. **The action row** for this moment, with the **blue button** at its right.
4. **Tools**: 🎲 Dice, 🎡 Wheel, 🏁 Roll-off, 🤫 Cards, 🎭 Deal…, 🏅 Rank, 🛒 Shop… (a game with shops) and the
   🏦 chip (the 🏦 Bank: every token, see below), and **🔇 Stop sounds** (`Shift+M`) whenever something in Playing now is playing: it
   stops everything viewers hear, the slide's video and sound too (paused where they are), every game sound, and the
   RPG music (silent until its track changes). `M` still only mutes the slide's media. The round
   navigation (◀ Previous round, the round list, Next: <round> ▶) is on the right. Leaving a round early asks
   first. In the round list, `↓` and `↑` only move it (or type a round's first letter); `Enter` asks to go there.
5. **A fixed bar**: ↶ Undo, ↷ Redo, 📜 Log (shown pressed while it's open; with an audience window it opens beside
   your stage preview, so the panel keeps its width), 👥 Players, ⚖ Rules, ⬛ Be right back, ⛶ Stage only, 🔊 Sound, 📺 Audience,
   ▭ Scores window, ❔ Help and 🚪 Exit.

### The blue button

The blue button (`N`) is always the show's next step: the round intro, the next slide, **👁 Reveal answer**,
**▦ Done ▶ board**, **Next: Double Jeopardy! ▶** (or **🏆 Results ▶** after the last round), and so on. Buttons that give points, open buzzers or roll dice are never blue;
they have their own places. `Shift+N` goes back one step.

Only a click leaves a round: on a played-out board and on a slides round's last slide, `N` (and `Enter`) only says
to click **Next: … ▶**, so a key pressed once too often never jumps ahead on stream. The Final still takes `N` twice.

### The check before going on

If something is still left when you press the blue button (no points given, a wheel not spun, answers not judged), a
small card opens in the panel with a button to fix each one.

- `Enter` does the suggested fix.
- `N` again goes on anyway (except into an answer: press `R` for that). A board game's turn is the one exception: `N`
  there presses the blue button's step, and only **Skip** skips.
- `R` on a wheel or dice tile before its question asks too, about the tool only: spin or roll it, wait for it to
  land, or close it (Show question ▶), with the scores (`S`) over it too. `R` again there shows the answer anyway.
- `Esc` is **Not yet**.
- `Esc` on a wheel or dice whose score effect isn't given yet asks in the check too, about that only: `Esc` again
  there goes on without it. With the controls hidden in one window nothing on stream changes (the pill pulses, and
  `Esc` or `N` again only pulse it): `H` shows the check. A board game's own roll or movement wheel says so in the
  status line instead, and `Esc` again closes it without it.
- `Shift`+click on the blue button skips the check.
- "Don't ask about … again this game" turns one kind of check off. The keys window (`?`) lists what's off, with
  **Ask again**.
- A board game's turn is never asked about: its blue button walks the turn (roll, move, what the space does, next
  turn), with **Skip** beside it (see [Board game rounds](#board-game-rounds)). A score card or a wheel left up still
  is.
- After you pick something inside the check (the way at a fork, say) and it stays open, the keys go back to the check
  itself: `Enter` presses its ⏎ button. A tick box or button you reached with `Tab` still takes `Enter` and `Space`.

Other questions (Exit, leaving a round, Rematch) appear in a strip above the fixed bar (in one window over the tools row, so the stage keeps its size; Tab skips the tools under it until you answer). Nothing pops up over the stage.

### Clicking the stage

A click on the stage does the blue button's step, or what the stage shows: spins a wheel, rolls dice, moves a piece.

### Menus

Right-click (or `Shift+F10`, or a long press) for a menu.

- **A player**, anywhere on the host screen: this moment's actions for them, then **★ Make the picker** (the picker's
  has **★ Next seat picks**, `Shift+P`; in a board game **🎲 Make it their turn**, `P` then their number), **✎ Set the score…**, in a game with tokens or stats their sheet, tokens,
  what they can spend, shop and **👥 Their sheet** (`I`, see [Tools](#tools)) and, last, **🗑 Remove player…**.
- **A game's or an opponent's token** on its own score plate: **− 1**, **＋ 1**, **✎ Set…** and **Hide from the
  plates**.
- **The stage**: the blue button's step, then the moment's own actions, each with its key, then **🔤 Text here…**,
  **🖼️ Picture here…**, **🎞️ Video here…** and **📋 Paste a picture** (see [Pictures and text on the stage](#pictures-and-text-on-the-stage)).
  A tile's menu has them too.
- **A tile or a board-game space**: its own lines first (▶ Open, ✓ Mark as played, ↩ Put back on the board; a space's
  🗂 Open its card, ✎ Edit this space, 📍 Move … here), then the stage's menu, with ↶ Undo · ↷ Redo and ⬛ Be right back.
- **A picture, video or text box you put on the stage**: edit, duplicate, lock, cover, delete (a video's: play it too).

## Playing a clue

![A clue on screen](screenshots/play-clue.png)

1. Click a tile, or move to it with the arrow keys and press `Enter`.
2. If the clue has several slides, the blue button goes **Next slide ▶** through them first.
3. Pick a player with `1`–`9` or a click, then the green or red button (`Enter` / `Shift+Enter`). They say their job:
   on one player at the clue's value they judge, **✔ Right Ann +$400** / **✘ Wrong Ann −$400**, as the player's chip's
   quick ✔ / ✘ do; with another amount, several players or no clue open they add on top, **＋ Give** / **− Take**
   ("＋ Give (3) +$200"). `Enter` / `Shift+Enter`, in the Amount box too, always do what the buttons show. Clicked the
   wrong verdict? Press the other: it changes their verdict rather than adding to it (✘ −$200, then ✔, ends at +$200),
   and one `Ctrl+Z` puts the ✘ back. On a Daily Double's question with nobody picked, they name its player.

   With ⚖ Rules › **Misses cost nothing** ticked, a wrong answer takes nothing: ✘ (and the red button while a question is
   up, a Daily Double's miss, a partner clue's ✘ Missed, a wrong Final) marks the player wrong and locks them out as
   usual, but their score stays, and the pop says "✘ Ann $0". The buttons say $0 (the red one "✘ Wrong Ann $0"). To take
   points anyway, use **✎ Set the score…** in their menu, or − Take with no question up. Wheels, dice and buttons that take points still do (✅ Before
   you start says how many there are). Under this rule the Final is risk-free: a wrong one shows **✘ WRONG · $0**.
4. Press `R` (or the blue **👁 Reveal answer**) to show the answer.
5. Press **▦ Done ▶ board** to go back. Closed too soon, or a player disputes it? `Ctrl+Z` (or the status line's
   **↶ Reopen <tile>**) opens the clue again just as it was, with its points still its own: judging it again switches a
   verdict, it never gives points twice. To play a used tile afresh instead, **↩ Put back on the board** (its
   right-click menu, the status line's **↩ Put back on the board… ▾**, or a 📜 Log row) puts it back on the board.

A video or sound on the slide gets a row in the panel: play and pause (`Space`), seek, mute (`M`) and volume. A YouTube
video set to Sound only works the same, but viewers never see the video; if they see a speaker or time bar in its
place, you can also click that on your stage to play or pause it. If it won't play, viewers see nothing there, and the row's **▶ Open on YouTube ↗** opens it for you.

**± Points…** gives a different amount. **↩ Put back (keep tile)** (`Shift+Esc`) closes the clue but keeps the
tile playable. `Esc` does the same while no points or prize were given and the answer isn't showing; after that it's
▦ Done ▶ board at once.

### A tile with a hidden value

Some tiles may not say what they're worth: the board shows **?**, or words like "Mystery", in the value's place. It's
the game's maker who hides them, with the tile's 🙈 Hidden in play tick. Viewers see the value once you show it:

- **👁 Show value** (`V`), beside the value in the panel or in the tile's right-click menu, shows it on the board, on the
  stage and on the phones. **🙈 Hide value** (`V` again) or `Ctrl+Z` hides it again.
- Giving points for the tile shows it too. `Ctrl+Z` of the points hides it again.

In a single window, where viewers see your panel, the panel doesn't say the value either: the buttons say **✔ Right Ann
+?**, and still give the tile's real value. Type an amount to give another. With the audience window open your own board
and panel say it with a 🙈 (**$400 🙈**): viewers don't see it yet. The 🖨 answer key always has it.

A Daily Double's or an Everyone wagers tile's value can't be shown while it's open, as it's played for the wagers: it
shows once it's judged.

### Pictures and text on the stage

At any moment of the game (the board, a clue's slide or its answer, the Final, the end…) you can put a picture or some
words on the stage, say to show a meme or write who's winning a side bet. Not in RPG or board-game rounds, which have
**✎ Improvise** and their own objects.

- **Add one**: right-click the stage (or a tile) for **🔤 Text here…**, **🖼️ Picture here…** or **🎞️ Video here…**. Text
  is typed in the panel's strip, then **🔤 Add text**. You can also drop a picture or video file on the stage, or copy
  one and press `Ctrl+V` (a picture: **📋 Paste a picture** too). It goes on where you clicked or dropped it. A video
  goes on at its own shape and waits paused on its first frame: with it picked, press `Space`, or use its **Stage
  video** row in Playing now. Drag it to move it (the arrows seek). When its screen comes back (or `Ctrl+Z` puts it
  back), it's where you left it, paused. If this browser may not play it, a warning says
  so: converting it to MP4 (H.264) helps.
- **Move it**: click it to pick it, then drag it. Drag its handles to resize it and the round knob above it to turn
  it. Hold `Shift` to move in a straight line, to stretch a picture out of shape (or keep a text box's shape), or to
  turn in 15° steps. As you drag, it snaps to the middle and edges of the stage and of the other items, with a pink
  guide line (hold `Alt` to move it freely). The arrow keys move the picked one too (`Shift`: further), except while a video or sound is on screen: they seek it then, so drag it instead. Click beside
  it, or press `Esc`, to put it down: that click does nothing else, so it won't open a tile by accident. Without a
  mouse, `Tab` picks each one in turn and `Shift+F10` opens its menu; on a touch screen, a long press opens it.
- **Its menu** (right-click it): a video's **▶ Play** / **⏸ Pause** (`Space`) and **⏮ From the start** first; ✎ Edit
  its words… or 🎨 Edit the picture… (also a double-click or `Enter`; on a video, `Enter` opens ⚙ Edit the video…), a
  text box's 🔠 Bigger text and 🔡 Smaller text, ⚙ Advanced edit… (style, size, layers: the slide editor), 📋 Copy
  (`Ctrl+C`), ⧉ Duplicate (`Ctrl+D`), ⬆ Bring to front, ⬇ Send to back,
  🔒 Lock where it is, 📌 On every screen (it stays on every screen until you choose 📍 Only on this screen), a cover,
  and 🗑 Delete (`Delete`). While viewers can see it, **💠 Make it a token…** too (see below).
- **Make it a token**: right-click a picture or words viewers can see (one you put on the stage, one placed in the
  editor on a slide or the board, an adventure's object or a picture or words on its screen with no name, a picture or
  words on a board game's board), or a board game's space viewers see › **💠 Make it a token…**. The 🏦 Bank's New token box opens
  over the tools row, with the picture as the token's look (words: its words start its name; a picture's name is never
  its file's), one of a kind, and who gets it: the player selected, on a tile the one you just marked right or else
  whoever picked it, in a board game whose turn it is; with none of those, pick who (`1`–`9`, or tap a name). One step
  makes it and gives it ("Bob gets Boss (new, from a picture on the stage)"). The picture stays where it is; on a slide
  that gives tokens, it's listed as given in its 💠 Give row too (its ✓ takes it back). An adventure's object (one with
  a name) leaves the map, as a pile picked up does (Ctrl+Z puts it back); its picture or words with no name stay on the
  map, as scenery. A board game's space starts the box with its picture (or
  emoji) and its name ("Ann gets Lamp (new, from a space on the board)"); the space stays as it is. Not on anything
  viewers haven't seen: a covered picture (show it first), a 🙈 secret one, a hidden object or space, one still on its
  way in, or anything while a pop-up, a tool or Be right back is over the stage.
- **Copy it to another screen**: pick it and press `Ctrl+C` (or 📋 Copy), go to the other screen (the answer, the next
  clue, the board) and press `Ctrl+V` (or **📋 Paste** in the stage's menu): a copy goes on in the same place.
- It belongs to the moment you put it on: it goes when the clue goes on to its answer, and comes back if you go back.
  It's only for this game; the game file doesn't change. Each change is one step for `Ctrl+Z`.

In a single window viewers see everything you do, the frame and handles too, and the advanced editor says so. There
**🖼️ Picture here…** and **🎞️ Video here…** open a file from your computer instead of the game's pictures and videos
(whose names could give an answer away), and undo steps say "a picture", never its name or words. The advanced editor takes pictures, videos and
sounds from your computer there too, and doesn't open while something on that screen is still covered.

### Pictures you placed in the editor

The pictures on your slides and your 🖼️ Board images can be changed during the game too. Right-click one (a board
picture under a tile too): its own items come first, then the moment's usual ones.

- **🔓 Unlock it to move it**: then drag it, resize it by its handles and turn it by its knob, like a picture you put on
  the stage. **🔒 Lock it where it is** when it's placed.
- **🎨 Edit the picture…** (filters, crop, draw), **⚙ Edit the slide…** (with the audience window open), ⬆ / ⬇, a cover
  or 👁 Show to viewers (and **✕ Take its cover off** if you covered it by mistake), and **🗑 Take it off**.
- **💠 Make it a token…**, while viewers see it (above), on a picture and on words placed on the slide (on words, it's
  after the moment's menu, so the blue button's line stays first).
- It's for this game only: the game in the editor doesn't change. Each change is one step for `Ctrl+Z`.

### Covered pictures and reveal boards

Any item can be covered: viewers see a numbered card, a heavy blur or nothing in its place until you uncover it. Set it
in the editor (a slide item's **🙈 Hidden in play**: Under a numbered card, Blurred or Gone; a card can have its own
words and color), or on the stage from a picture's menu (**🙈 Hide it under a numbered card**, **blurred**,
**gone**).

- **Show one**: click it on your stage (one you put on the stage: click it once to pick it, then again), or press
  its button in the host panel's **🙈 Hidden here** row (the buttons say
  what the cards say, never what's under them). Press it again to hide it again.
- **`Q`** (**👁 Show next** in the stage's menu) shows the next one still hidden, in the order of their cards (1, then
  2, then 3…): one key a reveal.
- **✨ Show all**, in that row or the stage's menu, shows the rest at once; **🙈 Hide them all again** puts them back.
- In an RPG round the hidden objects of the screen you follow are on the box's **Objects here** line (or behind its
  **＋N more ▾** when the box is short), dashed, each
  with its own **👁** (**🙈** once shown, to hide it again) and **✨ Show all** at the line's end, for the line's own
  hidden objects alone: by name, or "🙈 Hidden object 1" in one window. In split view the other parties' screens' hidden
  objects stay in this row, whose ✨ Show all and 🙈 Hide them all again leave the line's objects alone. `Q` works on
  them all.
- **🏅 Ranked when uncovered** (a covered item's tick in the editor, for a debate's scenarios or a task's entries):
  uncovering one opens **🏅 Rank** headed with its card's words ("Scenario 3", or "Card 2" for a numbered card), never
  what's under it. Going on (the next slide, the next round, ▦ Done ▶ board, a board game's Next turn ▶) with one shown
  and no placements given asks first: "Scenario 3 shown, no placements given", with **🏅 Rank Scenario 3**. Leaving a
  round from ◀ ▶ says so too, and in an RPG round the status line notes it while it's pending. ✨ Show all doesn't open
  it: the check asks about each instead. Hiding it again closes its Rank row. (RPG screens and board spaces have no 🏅.)
- With the audience window open, your copy of the stage shows the covered ones faded, with a 🙈 label. In a single
  window you see what viewers see (a hidden one isn't there to click: use the 🙈 Hidden here row, or in an RPG round the
  Objects here line and its ＋N more ▾), and you can't edit a
  covered one until you uncover it.

**A reveal board**: make a tile whose slide holds covered pictures (cards 1, 2, 3…), and make its **Type** 📽️ **Just
slides** in its clue editor. In play, uncover them one by one as the players (or teams) pick them. There's no
**👁 Reveal answer** on that tile: after its last slide the blue button is **▦ Done ▶ board**. With phone buzzers on, they
stay off on that tile until you press `U`: a number key only picks a player, and `0` lets go of them.

**Prizes**: a picture set to give a token (its 💠 Prize in the editor) gets a button in the host panel once viewers can
see it, beside 🙈 Hidden here: **Give Ann: [Mario] [Peach]**.

- It goes to the player you picked; with nobody picked, to the one you marked right on this visit, else to whoever
  picked the tile. The name shows before you press.
- One press gives one prize, and the button becomes **✓ Mario to Ann**. Press that, or `Ctrl+Z`, to take it back. Give any
  of them, or none. The picture stays as it is.
- A one-of-a-kind token someone already has asks first: "Bob has Mario: move to Ann?".
- A 🔒 token says only "a token" in a single window, with its card's number.
- After a prize, `Esc` uses the tile up. **↩ Put back** (`Shift+Esc`) keeps the tile on the board with that prize
  taken, for a wall of prizes you come back to.
- Prizes on a tile's answer slide, a Slides round's slide and the Final's question or answer get the same buttons while
  that slide is on stage, and a board game zone's screen gets them on the board game's tools row (by 📺 On screen)
  while it's on. Off a tile they go to the player you picked, or in a board game to whose turn it is; with neither, the
  row says **Give: pick who gets it (1–9)**. A prize given stays given when you come back to its slide.

### Questions that give tokens

A question can give tokens (🎟 Tickets, say, or a 🧪 Potion) to whoever gets it right, as well as its points, or instead
of them when its value is 0. Set it for a whole row under the round's row values (＋ also gives), for a whole category
under its name (the same ＋ also gives, or 🎁 Also gives… in its ⋯ menu; in its window **＋ Tokens** adds one), or for
one tile with its 🎁 Gives… chip (its own, or none). A tile's own goes first, then its category's, then its row's: the
tile's chip says which it goes by ("As the category's: 🎟 1"). Viewers see a small badge on the tile until it's played.
In play nothing changes: ✔ or ✔ Right gives the points and the reward together (the button says so), and Ctrl+Z or
switching the verdict (✘ after ✔) takes both back. A wrong answer never costs any. A 🔒 token is given quietly, and never shows on the tile. A
one-of-a-kind token someone already holds isn't given ("Bob has Mario: not given").

### Daily Doubles

Pick who picked it, type the wager (or press **True Daily Double**), then `Enter` or **Show question ▶**. A wager goes
up to the player's score, or up to $2,000 if they have less (at $0 or below too; the $2,000 is set in ⚖ Rules).
Tick **Ignore the limit** to take any wager this time. On the question, `Enter` (right) or `Shift+Enter` (wrong) judges
the player who picked it, even if pressing their number let them go. Viewers don't see the wager until you press **Show
wager** in the status line, unless ⚖ Rules › **Show the Daily Double wager when the question opens** is ticked.

### Partner clues

On the PARTNER UP! screen, choose who picked the clue and their partner: **🎡 Spin for a partner** (`W`) or pick one by
hand. Then **Show question ▶**, and **📤 Send and start** sends the card to the describer's phone (or copy it by hand,
📋). Judge with **✔ Got it** or **✘ Missed**.

If the clue says **The guesser types their guess on their phone** (under ▸ More rules), the guesses come into the same
**✍ answers box** every typed answer has, inside the 🤝 box and headed in the game's word ("✍ Guesser", or "✍ Guessers"
with sides): a row per guesser, saying who is still typing (…), whose guess is in (📨, ⏱️ if their phone sent it by
itself) and who has no phone here (they answer out loud, and the count says so). There's no ✔ / ✘ on its rows: judge
with the box's foot as always. In one window viewers see who is in too, but never a guess's words until the answer is
up: not even at ✔ Got it, and they go again if you hide the answer.

A partner clue can be played by sides, several players to a part: set **Who plays** in the clue editor. On PARTNER UP!
each player's chip (or their number) puts them on a side, and the line under the chips says the sides ("Ann, Bob vs
Cat, Dan").

- **The picker and partners the wheel picks:** press **🎡 Spin for a partner** (`W`) until there are as many partners
  as the clue wants. The wheel never lands on the picker, or on someone twice. A chip adds a partner or takes one off.
- **The picker against everyone else:** everyone else is already on the other side. Press a chip to leave someone out,
  and again to put them back.
- **Each for themselves** (with the picker against everyone else, set **Everyone else** to *each for themselves*): the
  picker keeps their part (they describe, and everyone else races to guess, or ⇄ Swap the other way round), and the
  others play against each other. Once someone gets it, press their chip under **Who got it?** at the foot of the 🤝
  box, or their number and then `Enter`. With phones, the picker's phone says "🗣️ You're describing!" and the others'
  "🎯 Race to guess!", and each of the others' phones says how it went for them as they're judged ("✔ Right! +$400",
  "✘ Wrong"). When they type their guesses, the stage's badge has a ✍ dot per racer that fills once their guess is in
  (never the words).
- **Two teams you make when it opens:** each press on a player moves them on: the other side, then the picker's side,
  then out.

**⇄ Swap** turns round which side describes. Cards for a part go to everyone on its side. **✔ Got it** (any guesser got
it) or **✘ Missed** scores everyone on both sides at once: each gets their part's share, or the side splits it if the
clue says **A side of several splits its points** (under ▸ More rules). Each for themselves, only the one you mark
gets the others' share (in full, never split, and the board when they were guessing); the rest of them get 0, and the
picker gets their part's share. **✘ Missed** gives each of them their missed share. One `Ctrl+Z` takes it all back.

**The guessers buzz in** (☐ under ▸ More rules, on the clue's 🔔 Buzzers line): once the countdown starts, the
buzzers open for the guessers only; the describers' phones say what's theirs, greyed. Whoever buzzes answers (with no
phones, press their number): `Enter` if they're right, `Shift+Enter` if they're wrong. A wrong guess costs only
whoever guessed (the clue's **A wrong guess costs** share), and they can't guess again; the clue goes on for the rest.
Guessers can Pass from their phones; once everyone has guessed or passed, `Shift+Enter` is **✘ Missed**, and `0`
lets them all buzz again. The 🤝 box's foot says where the buzzers are ("Buzzers open for Bob, Cat & Dan:", "U
opens the buzzers:" when ⚖ Buzzers open is on your key, "Everyone passed:"), and 📤 Send and start's tooltip says they
open with the countdown.

**A race** (Who describes: *nobody: a race*, with sides): nobody describes, everyone buzzes, and the side of whoever
gets it first wins: `Enter` on whoever is answering. **When a side gets it** says whether each of them scores in full,
they split it, or only whoever answered scores. There's no ⇄ Swap.

**They lose together** (☐ on the same line): every wrong guess costs each guesser on that side the same, though only
the one who guessed is out. Their chips show what they lost, muted, and the stage's badge says so.

If **A miss on a partner clue lets the others steal it** is on (in ⚖ Rules, or per clue), ✘ Missed opens the
buzzers for everyone else (without phones, pick who steals with `1`–`9`). A right steal gets the tile's value; a wrong
one loses it.

### Everyone answers

Everyone types an answer on their phone (or taps a multiple choice); only you see them. Judge each with ✔ / ✘, or
**✔ Judge all**. Once the answer is up, **📺 Show their answers** (on a clue, and on a ✍ question pop-up's box) puts them on the stage for everyone, grouped ("Persian ×2")
with your ✔ / ✘, and **📺 With names** says who wrote each. With multiple choices, the choices stay on the stage,
each with how many picked it ("×2"), the right one lit. Press it again to take them off; `Ctrl+Z` takes it back
too. They never show before the answer, and come off when you hide the answer or close the clue.

A question pop-up or the tiebreaker with ✍ Everyone answers and multiple choices shows its choices on the stage as a
clue does, with or without phones (in the pop-up's own layer, its slide drawn smaller). With phones its pill says who
answers ("✍ Everyone answers", "✍ Ann and Bob answer", up to three names, then "✍ 4 players answer"), with a dot per
player asked that fills in once theirs is in; in a board game it's one pill with whose turn it is. 👁 Reveal answer asks
first while their answers are still coming, as on a clue. Your info lists the choices (with the right one marked); in a
single window that line waits on the status line until the answer is up.

### Final Jeopardy

First the wagers: players send theirs from their phone, or you type them in (on the stage, each one in puts a dot in
that player's colour over their plate). Untick a player who sits out. Players
with a score of 0 or less play the Final too, unless ⚖ Rules › **Classic Final: players at 0 or less sit it out**
is on: then, as in classic Jeopardy, they sit out until you tick them, their row reading "sits out: classic rules". A
Final can say otherwise in its ⚖ This round's rules › **Players at 0 or less** (Can play, or Sit it out: their row then
reads "sits out: this Final's rules"). Wagers go up to
the player's score, or $2,000 if they have less, as on
a Daily Double; **Ignore the limit** takes any wager for this Final. Then the blue button walks through it: **Show question ▶**,
**👁 Reveal answer**, **Start player reveals ▶**, then for each player **Show their wager ▶** and **Next player ▶**, and
finally **🏆 Results ▶** (or **Next: <round> ▶** when a round follows the Final). Judge each player with **✔ Right** (`Enter` or `C`) or **✘ Wrong** (`Shift+Enter` or `X`): right
after their answer or wager goes up (or you spotlight them), `Enter` asks for a second press first. With answers typed on phones
it goes **Show their answer ▶**, then your ✔ Right or ✘ Wrong puts their wager and the verdict up together, then **Next
player ▶** (there's no Show their wager ▶ step).
**Finish now…** ends early. In a single window, when the players' rows don't all fit, the tools row folds away during
the reveals; **⋯ Tools** in the status line brings it back.

Show question ▶ starts the countdown. While it's still running, 👁 Reveal answer (the blue button, `N`, a click on the
screen or its menu) asks first: **⏱ Let it run** (`Enter`, or `Esc`) keeps it going, **⏸️ Pause the countdown** (`T`)
pauses it, **👁 Reveal anyway** (`R`) shows the answer. With typed answers still coming from phones it asks about them
first: **⏱ 10 more seconds** (`Shift+T`) or **⏸️ Pause the countdown** (`T`). Once the countdown has run out or is paused,
👁 Reveal answer shows the answer at once, even with a phone's typed answer still missing (the answers lock). `R` always
shows it at once.

In the reveals, **½ Halve** and **0 Nullify** beside a player's wager halve it (rounded down) or make it 0. If
they're already judged, their points change with it. `Ctrl+Z` undoes it.

### Everyone wagers tiles

Picking a 💰 Everyone wagers tile on a board plays it as a Final, with the same steps and keys: the wagers (from phones, or
typed by you), **Show question ▶**, **👁 Reveal answer**, then each player's answer and wager, judged with **✔ Right** or
**✘ Wrong**. Everyone can play it, also at 0 or less; untick whoever sits out. After the last player **▦ Done ▶ board** goes
back to the board, and the pick goes on as after a clue nobody got right. The tile's 🎁 reward, if it has one, goes to every
player you judge right. Picked by mistake? At the wagers, **↩ Back to the board** leaves it to play later, its wagers kept.
Your board marks the tile 💰 only while the audience window is open, since viewers aren't told which tile it is.

### Ties

A tie for first isn't called a win on stream until you settle it in the tie box on the results screen:

- **❓ Tiebreaker clue**: play a clue, then click the winner's 🏆 under **Who won?** A tied player who answers wrong gets
  ✘ on their chip (its ✘, their menu, or their number then `Shift+Enter`), with no points. With phone buzzers the tied
  players buzz in on their phones: their buzzers open as the game's **Buzzers open** setting says (at once, or on `U`),
  nobody else's; a wrong answer locks that player out and the other one answers, and once both have missed, `U` opens
  them again. The other phones say "You’re not in this one", and the winner's "🏆 You won the tiebreaker!". A
  tiebreaker with **✍ Everyone answers** (on its page in the editor) is typed on the tied players' phones instead, or
  picked from its multiple choice: their answers show under **Who won?** with ✔ / ✘ on each, the host notes wait until
  the answer is up, and **✔ Judge all** marks the wrong ones ✘ and gives the 🏆 to the one right player (when several
  pick the right one, it says so and you pick the winner with 🏆). With multiple choices its choices show on the stage,
  and its pill names the tied players ("✍ Ann and Bob answer") with only their dots.
- **🏁 Roll-off for the win** (`O`): the roll-off's winner wins.
- **🏆 Declare co-winners**.

If a score changes later into a new tie, the tie box opens again.

Below it are **📋 Copy standings**, **▶ Next game…** and **🔁 Rematch**. Leaving with **🚪 Exit** keeps the results too:
the editor shows **🏁 Finished game: … View results** until you press its **Discard**. In a player-only file, which has
no editor, the start screen offers **View results** and **New game** instead.

## Tools

The tools row works at any time, in any round:

- **🎲 Dice** (`D` puts the last dice up ready, `D` again rolls them)
- **🎡 Wheel**, including a built-in **Pick a player** wheel (**Pick a team** with phone buzzer teams), and
  **📋 Ready-made wheel ▾** (a coin flip, yes or no…, spun as it is). Several wheels can spin at once (the wheel's
  **＋ Spin another wheel too… ▾**).
- **🏁 Roll-off**: who's up (each player rolls a die): on a board the highest picks (🏁 Roll-off: who picks), in a
  board game it's their turn (🏁 Roll-off: who goes first)
- **📊 Standings** (`S`, no button): on screen, or off it again, with **📋 Copy standings** for chat
- **🏅 Rank** (`Shift+Q`): placement points, for a debate, a drawing or any task judged by ranking. The Rank row takes
  the Amount row's place (the stage keeps its size), headed with what you're ranking: the open clue, else the round.
  Press the players' numbers best first (or click their chips; again takes one out), `=` to tie the last one with the
  one before (they share the place), `Backspace` to take the last one off. Anyone left out sat out: no place, no points.
  `Enter` (**✔ Give points**) gives them all as one step, with a 🥇🥈🥉 pop over each plate; `Esc` closes it, nothing
  given. Points are N down to 1 for N placed. Ranking the same thing again starts from the ranking given and replaces
  it; `Ctrl+Z` brings the one before back. Not in a Final.
- **🤫 Cards** and **🎭 Deal…** (see [Secret cards](#secret-cards))
- **Players' cards** (in a game with tokens or stats, and in RPG and board game rounds): **👥 Players** shows each
  player's name, then their score, tokens and stats under it. The rest of the roster (the name boxes, colours,
  pictures, order, phones, removing a player and ＋ Add player) folds behind **✎ Edit players** at its top: closed to
  start, then as you last left it on this computer. ✎ Rename… on a player's menu (or `F2` on their row) opens it for
  that time. `I` opens 👥 Players at the selected player's card; `Esc` closes it. `Shift+I` puts the selected player's
  sheet on screen (again: the next selected, then off). With many tokens the sheet puts them in columns and makes the
  lines smaller so all of them show. A player's chip's menu has **👥 Their sheet** to open 👥 Players
  at theirs. At the top of 👥 Players, **🏦 The game** has the game's own tokens, then the **🏦 Bank**, folded
  ("▸ 🏦 Bank: give a token"; open or closed as you last left it on this computer), and **Convert** turns score into any
  token the players hold (or back) for the players you pick, as one step.
- **Tokens** are anything a player has a count of: 🎟 Tickets, ❤ Lives, 🪙 Gold, a 🧪 Potion, a ⛑ Helmet, 🍄 Mario.
  A player's tokens are one list, the same in three places: their right-click menu, their card in 👥 Players and the
  🏦 Bank's "What Ann holds" (with one player picked there). One line a token they hold (a plain count always, at 0
  too, as its plate has it): "🧪 Potion ×2" ("⛑ Helmet ×2 (1 worn)"; a one of a kind by its name, "👑 Crown"), with
  **▶ Spend** on the line when spending it does something (▶ Use for worn gear that isn't used up, ▶ Spend 2 when one
  costs 2). The line (click it, or right-click it on the card) opens the one token menu: **− 1**, **＋ 1** and
  **✎ Set…** (its new value, asked under the card), **▶ Spend 1** (what spending one does, as the author set it, at
  once: it never asks, `Ctrl+Z` takes it back), **Wear** / **Take off**, **Give to Bob** (one for each other player),
  **⬇ Drop here** (in an RPG round: it becomes a pile on the screen) and **👁 Show on the plates** / **Hide from the
  plates**. Drag a line onto another player's card or plate to give one. **＋ Give a token…** after the lines gives one from the game's list, or makes one up
  for tonight with **＋ New token…** (the same 💠 New token box as the Bank's, "For Ann"; in one window its list leaves
  out a prize viewers haven't seen yet, until someone holds one: 💠 Give hands it over once it's in sight). A token made up for the show is toasted as it's given ("Ann gets Mushroom"),
  has no ▶ Spend line unless it does something, and, shown on the plates, is on a player's plate only while they hold
  some (never "Mushroom 0"). Its menu has **✎ This token…**: the 💠 New token box again ("✎ Mushroom"), in the 🏦 Bank's
  box or under the chip, to change its name, its emoji (a picture made from one stays its picture), **One of a kind**,
  **On the plates** and **🔒 Host only**, then **Save**: each change is one step ("Rename tonight's “Mushroom” to
  “Shroom”", "“Shroom”: one of a kind"). One of a kind waits while two players hold some ("2 players hold it: bring it
  down to one first"). Made 🔒 in one window, it's masked from then on as any 🔒 token is. **💾 Keep for next time**
  (on its menu and in that box) writes it into the game in the editor as it is now, its picture with it, and the
  picture or object it was made from (one placed in the editor, not one dropped tonight) gives it next time: "Kept:
  “Shroom” is in the game from now on". Who holds it tonight isn't saved. Then the line reads **✓ Kept for next time**,
  until you change it again (press it again to keep the change). With another game open in the editor there's nowhere
  to keep it, and it says so. Two of the same worn gear make one line, "⛑ Helmet ×2 (1 worn)". A one-of-a-kind token (one in
  the whole game) has a line while they hold it; ＋ or a drag to someone else asks "Bob has Mario: move to Ann?". Spending one that turns
  out to do nothing gives it back ("did nothing, so Ann keeps it"). Outside an RPG round spending does what it can
  (points, tokens, sounds, wheels, dice) and says when a move or a reveal needs an RPG round, and the token is kept.
- A player's right-click menu has, in every round of such a game, **📺 Show their sheet** (`Shift+I`), their token
  lines ("🧪 Potion ×2 · ▶ Spend": click the line for its whole token menu, − 1, ＋ 1, ✎ Set…, Wear, Give to…, 👁),
  **＋ Give a token…**, **🛒 Shop for them** (a game with shops), and **👥 Their sheet** (`I`): about ten lines with three tokens.
  **＋ Give a token…** is on every player's menu, in every game: it opens the 🏦 Bank with them picked, or, in a game
  with no token yet, its 💠 New token box ("For Bob"). Once a token exists the 🏦 chip, the cards and the plates work as
  in any game with tokens; before then `Shift+B` says "No tokens yet: right-click a player › ＋ Give a token…". In one window a 🔒
  token has no line there, only "▶ Spend or use 🔒 Token 1" (and on the card a masked chip, "🔒 Token 1 − ••• ＋");
  the lines of the tokens viewers see say how many, as the plates do.
- **Revealing a token mid-show**: **👁 Show on the plates** (in a token chip's menu, a game plate's right-click menu or
  a token's ▾ in the 🏦 Bank) puts that token on the plates for every player who has it, for this show only: under the score on a
  board, on each player's card in RPG and board game rounds (also in a round whose ⚖ This round's rules picked **Only
  these**; not in one showing **Nothing but the score**). A 🔒 one then shows to everyone. **Hide from the plates** takes it off
  again, there too. Each is one step (`Ctrl+Z` undoes it), and the
  chip simply appears, with no "+1" pop. In 👥 Players a 🔒 token's **🔒** (on a player's chip, or on 🏦 The game's line)
  is a button too, wherever 👁 Show on the plates is offered: it asks "Reveal 💍 Cursed ring to viewers?" (it goes on the
  plates and sheets for every player holding it, for tonight only, and `Ctrl+Z` takes it back), **👁 Reveal** or **Not
  yet** (the keys start on Not yet). In one window it asks "Reveal 🔒 Token 2 to viewers?", never naming it, so Not yet
  gives nothing away. A token on the plates already has no 🔒.
- **The plates** show, in every round, the tokens and stats ticked **On the plates** in 💠 Tokens & stats, unless the
  round's own ⚖ This round's rules › **The plates show** says otherwise (Nothing but the score, or Only these); ⚖ Rules
  mid-game changes it for the round being played.
- **Tokens on the plates**: drag a token from a player's plate onto another's to give one to them (one step;
  `Ctrl+Z` gives it back; never past the giver's min or the taker's max). In 👥 Players, drag it from one card onto
  another's; in an RPG round, drop it on the stage to leave it there. Right-click a token on a player's plate (or on
  their card, in an RPG or board game round) for its token menu, the same as in 👥 Players; its
  questions (✎ Set…, how many to give) are asked in the host panel. A count that changes there blips over the plate ("🎟 +1"), or joins the player's score pop when it
  came with it ("✔ Ann +$200 · 🎟 +1": one pop per plate). One that changes during a clue says so at the foot of the
  stage.
- **🛒 Shop… ▾** (a game with shops; a menu of its shops) puts a shop on the stage in any round, RPG and board game rounds too, for the
  selected player, else whose turn it is (a board game; an adventure with Players take turns; on a board, the picker);
  else the shop's box asks
  "Who's buying? (1–9)" before the first sale (on a touch screen, "Tap a name"). On a board it leaves
  the plates in sight under it, the buyer's plate lit.
- **A game's or an opponent's token** (a 🏦 Pot, the Boss's HP): one value for everyone, nobody to pick. On the
  plates, it has a plate of its own after the players' (a card of its own in RPG and board game rounds); right-click it on the stage for **− 1**, **＋ 1**,
  **✎ Set…** (asked in the panel's strip, the box empty) and **Hide from the plates**. All of them, plated or not, are
  at the top of the **🏦 Bank** (the 🏦 chip on the tools row shows the first one's value, so it stays put all game),
  each with **−**, **＋**, a box to type its value in and ▾ for **👁 Show on the plates**. All of them are also on 👥
  Players' **🏦 The game** line. In one window a 🔒 host-only one is on neither the chip nor the plates, and the Bank
  and 👥 Players show it as "🔒 Token 3 •••".
- **🏦 Bank** (the 🏦 chip on the tools row, or `Shift+B`; in any game with tokens): every token in one box. At its top
  the game's own tokens, then the players' by kind: **One of a kind** (with who has it, or "not held"), **Counts** and
  **Things** (with how many are held), **Made up tonight** with **＋ New token…**. Its own row of names says who
  gets one: it starts as whoever is selected when it opens (during a clue, whoever is answering), and clicking a name
  there changes nothing on stream; the number keys keep their usual jobs. Then click a token: each player picked gets
  **Give [1]** of it, several as one step (`Ctrl+Z` takes it all back), anyone at their max left out and named. A
  one-of-a-kind token goes to one player; one someone else has asks "Bob has Mario: move to Ann?" in the box
  (Shift+click: it moves at once). Or drag a token onto a name there, or onto a score plate while the box is open (Shift
  held at the drop moves a one-of-a-kind token at once). A token's ▾ lists who has it, with − 1 and ＋ 1 on each line;
  a player taken out of the game is greyed there and never given to. **＋ New token…** opens the 💠 New token box: its
  **Name**, an **Emoji** (or none), **One of a kind**, **On the plates** (ticked) and, with an audience window, **🔒 Host
  only** (in one window it's typed on stream: set 🔒 from the token's menu after, ✎ This token…). Its line says who
  gets it ("For Ann"; a click on another name, or 1–9, changes it); `Enter` makes it ("Ann gets 🍄 Mushroom (new)"),
  `Esc` cancels. A token for tonight is never written to the game, unless you keep it. With nobody picked it waits
  in a line of its own ("“Mushroom” is ready: click who gets it (1–9)"): the next name you click there, or the
  number key of a player, gets it in one step; ✕ or `Esc` drops it, and so does closing the Bank. A name the game
  already has (any case: "crown" for its Crown) gives that token rather than making a second one ("“Crown” is a token
  already: Ann gets it"), one of a kind asking before it moves as a click does; the same on a player's card. In one
  window a name that is a 🔒 token's, or a prize viewers haven't seen, is neither given nor made: it says only "Pick
  another name". With more than 12 tokens, **Find a token**
  narrows the list (Enter with one left gives it). `Esc`, ✕, a click outside it or 🏦 again closes it, and does
  nothing else (so ✔ with the Bank open takes two clicks). In one window it's on stream: a 🔒 token is "🔒 Token 2"
  under 🔒 Kept off stream, each alike (clicking gives it blind; one that can't be given says "🔒 Token 2 wasn't given
  to Ann", whatever the reason; Shift+click also moves it), a prize viewers haven't seen yet is only "＋ Prizes not out
  yet", and **🫣 Peek at the 🔒 tokens** shows them all (viewers too, until you turn it off or close the Bank). A
  question in the panel's strip closes it. 👥 Players has the same Bank at its top, where a token dragged onto a
  player's card goes to them.

`Esc` puts a tool away (with its score effect not given, it asks in the check first). **⬛ Be right back** (`K` or `B`; **▶ Back on** while it's up) shows your "Be right back" card (its
words are yours: **⬛ Be right back card (K)** in 📺 On stream before the game, at the foot of ⚖ Rules during it, where a right-click on ⬛ › **✎ The card’s words…** takes you; the button's tooltip quotes them); the countdown and any video wait under it.
So do phone buzzers: the phones show the card's words ("Be right back") whenever it's up, between clues too, no buzz
counts (and none is too early), answers and wagers wait, and once the cover comes off the buzzers open afresh. (On a
buzzer server not deployed again since, the phones say "Paused" instead, and only mid-clue or with a box open.)

![Two wheels spinning together](screenshots/wheels.png)

## Phone buzzers

Players use their phones as buzzers, Jackbox-style.

### Start a room

1. On the pre-game screen's **📱 Phone buzzers** card, tick **Phone buzzers on** (and **Teams** if you want).
2. Press **▶ Start the room**.
3. Share the code, link or QR code. It's also on the "Starting soon" card in the audience window (in one window: 📺 Show
   the Starting soon card), and in a corner of the stream during the game, under **📱 Join on your phone**; once nobody new can
   join (🔒 Lock seats, or every seat has its phone and new players can't ask), these say **📱 Players’ buzzers**
   instead.

Players open the link, tap their name and get a big BUZZ button (on a computer, `Space` buzzes). The bar by
**Start game ▶** shows who's joined, and the 📱 card has a line of who needs you ("Bob 📵 lost 0:40", "📱 waiting: Cy"),
or **Everyone’s in**: click a name for their row in 👥 Players, where their phone and its buttons are. If you allow it, new players can ask to join: **✔ Add** or **✕ No** (on the 📱 card and the 📱 chip,
**✔ Add as a new player**, or **Give them Ann’s seat (lost)** for a player whose phone was lost, or **Give them Cy’s seat**
for one with no phone yet: that phone takes the seat, score and all). Pressing Start
game ▶ before every player's phone is in asks first ("Bob and Cy haven’t joined on their phones. Start anyway?").

More settings are under **▸ Buzzer options**, among them **New players can ask to join from their phone (you ✔ Add them)**, saved with the game. **🔒 Lock seats (tonight)** keeps new phones out and stops players switching seats, for tonight's room only (it isn't saved), whatever that option says. When the buzzers open is in
**⚖ Rules › Countdown** (**Open the buzzers**), before and during the game; the 📱 chip’s pop-up in the host panel says it, with a
**⚖ Rules ›** link there.

**🔔 Test the buzzers** (on the 📱 card, once a phone is in) is a practice race before the game: the phones say
"Get ready…", then light up BUZZ! a moment later (a buzz before that is too early and waits, as in the game). You see who
buzzed in what order with their reaction time, and **⚠ no buzz in time** for a phone that never did (it may have
buzzed too early and not again, or not be working: ask that player). It gives no
points, adds nothing to the 📜 Log and can't be undone because it never happened: **■ Done** sends the phones back to
"The game starts soon" (the results stay, with **🔔 Test again**), and **Start game ▶** ends it too. The phones say
it's a practice: the fastest one "You were first!", the others "Ann was first" (nobody "is answering"; an older buzzer
server still says "You're answering!"). Between clues it's in the 📱 chip's pop-up too, on the board with no clue open: a
latecomer's phone can be checked mid-show. Opening a tile ends a test that's running.

### Buzzing

- The buzzers open when the clue does, or when you press `U` (**🔔 Open the buzzers**), as **⚖ Rules › Countdown** says.
  Changed during the game, it counts from the next clue. On a 📽️ **Just slides** tile they always wait for `U`: until
  then `1`–`9` only picks a player (the phones still say "Get ready…", with no Pass) and `0` lets go of them. Use it to
  give one player a task of their own, as on a Daily Double, then press `U` if the others may have a go too: it opens the
  buzzers for everyone, also once that player is marked ✔ or ✘. Without phone buzzers the player you pick shows as
  answering, and you can pick more (or everyone, with `0`).
- The fastest reaction wins, timed on each phone, so the usual delay of a phone's connection doesn't cost the buzz. A very
  slow one (more than about 0.4 s there and back) can still lose a close race.
- Every buzz is listed in the panel, fastest first. A wrong answer locks that player out and the next one answers.
  **⏭ Ann passes** passes them on with no points taken. When nobody is next and the buzzers open again for the rest, the stage
  says so: "🔔 Buzzers open" with each player, those who missed it struck through.
- A phone gives a soft nudge (a short buzz and a quiet beep) when something comes for that player alone: their pick, their
  Daily Double, their turn in a board game, a wager or answer box opening, their result (once for each ruling: a late
  change on the same ruling, such as a 🎟 added after the marking, changes the line without a second nudge), everyone
  waiting on their wager,
  a private 🤫 card sent to them (an iPhone has no vibration, so the beep is what they notice).
- **↺ Reset buzzers** (`0`) lets everyone buzz again (and forgets who passed). Once everyone has missed it, `U` does the
  same (the buzzers' row says "Everyone missed: reveal the answer, or U / ↺ Reset lets them all buzz again"). `Ctrl+Z` puts the buzzers back as they
  were, with the buzz order, who missed it and who passed.
- **Pass**: on an ordinary buzz-in clue, each phone has **Pass: I won't buzz on this one** under the buzzer (`P` on a
  computer). A player who passed can't buzz until they tap **Take back my pass**, which they can until someone gets it
  right or the answer shows; with Teams a pass counts for the team. The buzzers' row counts and lists who passed
  ("Passed 2 of 8: Ann, Bob"), and their chips fade with "passed" on them. Once everyone who could still buzz has
  passed (or missed it), it says **Everyone passed** and 👁 Reveal answer wears the ring (or ↺ Reset buzzers to let them
  all buzz again, after a hint, say), and a running countdown stops (`Ctrl+Z` brings it back). Every phone says **Everyone passed** too (a player can still take their pass back; ↺ Reset buzzers puts the phones back to BUZZ!). There's no Pass on ✍ clues, multiple choice, the Final, partner clues (unless 🤝 Make them normal clues is on tonight) or Daily Doubles, nor on a clue
  ticked **🚫 No Pass** in the editor.
  In a new game **a pass is final**: ⚖ Game rules › Turns has **📱 A pass is final (no taking it back)** ticked, so Pass
  reads **Pass (final): I’m out of this one** and a player who taps it can't take it back. Games you saved before keep
  the take-back until you tick it, and you can change it mid-game in ⚖ Rules (`Ctrl+Z` takes that back). Either way,
  every phone shows who passed under Pass ("Passed 3 of 8: you, Bob, Cat"), the stage says **⏭ Passed** with their
  names (or **⏭ Everyone passed**) while nobody is answering, and a passed player's plate wears ⏭ in the scores window.
  You have the last word: right-click a player who passed, **↩ Take back Ann’s pass**, and they can buzz again (it
  isn't an Undo step: they can simply pass again). On an older buzzer server players can still take a pass back,
  phones don't list who passed and ↩ Take back is greyed (⚖ Game rules says the server needs updating).
- Buzzes within 0.01 seconds are a tie: **🏁 Roll-off: who answers** (`O`), or pick a player yourself.
- On the **tiebreaker** only the tied players buzz (`U` and `0` open theirs); everyone else's phone says they're not in
  this one.

### Teams

With **Teams** on, people pick a team on their phone. Whoever buzzes first answers for the team, and a wrong answer
locks out the whole team. A room holds up to 24 phones. In **👥 Teams** (on ▶ Play, and with `I` during the game) each
team's row says how many are on it, with **⛔ Kick all**, which asks first ("Take everyone off Red? The 3 phones on it
can’t join it again for 2 minutes.", **Keep them** or **⛔ Kick all**); under it each person on the team is listed with
**Move to…** (another team) and their own ⛔, which acts at once.

### Wagers and answers on phones

On a Daily Double, an Everyone wagers tile or the Final, players type their wager on their phone; it fills your wager box (marked 📱), and viewers
see it only when you show it (a Daily Double's as its question opens, with ⚖ Show the Daily Double wager; the Final's at
the reveals). The phone's box says which ("Your wager (shown on stream with the question)", "… if the host shows it").
The phone shows their max and won't send more (unless you ticked Ignore the limit), and over the box where
they stand ("2nd of 3 · $400 behind", from the scores on stream; all game, the line under their name says it short,
"Ann · $400 · 2nd of 3"). In a Final, once a player's wager is in their phone
says whom the question still waits on ("Waiting on Cat…", names only), and the last one missing is told "Everyone's
waiting on your wager". In a Final they type their answer too, and once their answer is in (there or on a ✍ clue, not
multiple choice) their phone says whom the answers still wait on, the same way (only players with a phone: not one who answers out loud). Once you judge it in the reveals their phone says
how it went ("✔ Right! +$1,200"). A question pop-up (❓ Ask a question on an object, a space or a wheel slice) whose button
has ✍ Everyone answers is typed on the phones the same way, in a board, RPG, board game or slides round: its question
and what asked it ("? (secret)" for a secret space) and its worth on each phone, the answer box only on Whoever set it
off's phone when its Who answers says so, its answers under its box in the panel (✔ / ✘ on each, ✔ Judge all for multiple
choice), and each landing its own empty box; over an open clue, the Final or the tiebreaker it's answered out loud.
The same line, in green or red, shows on a ✍ clue's phones as you judge each answer,
and on an ordinary buzz-in clue on the phone of the player you just marked ("✘ Wrong −$200"), on a Daily Double's
phone once you mark it ("✔ Right! +$1,000" over "Your Daily Double"), and on a partner clue's phones, each with their
own share ("✔ Got it! +$200"); an Undo takes it off the phone again. Every ruling shows the same way: the newest one
for that player wins. After 🏅 Rank each placed player's phone says where they came ("🥈 2nd place · +$3"), off a clue
too, until another tile opens. On every one of those lines, whatever changed on their score plate in the same step
goes on the line too ("✔ Right! +$200 · 🎟 +1"), as the stream's pop says it. Once the game is over, a phone says
where its player came out of everyone ("You came 2nd of 6").

Once the answer is on screen (👁 Reveal answer, or the Final's answer and its reveals), every phone shows it under the
question too ("Answer: What is the Nile?"), never before.

While you run the countdown (`T`) on a ✍ clue or in the Final, each phone shows it over the answer or wager box
("⏱ 12 s left", amber in the last 5 seconds), paused, given 10 more seconds or put away as you do. At 0 it says
"Time's up: the host may still take a late answer": nothing locks then, you still decide when answers lock (👁 Reveal
answer).

A typed answer can take a few lines (8 at most): on a phone the keyboard's Enter key starts a new line and **Send
answer** sends it; on a computer Enter sends and Shift+Enter starts a new line. The answers list and the Final's reveal
show the lines.

### Colors on phones

With **Players can pick their color on their phone** on, players tap their color on the phone and pick a swatch, or
**＋** for any color they like. ＋ opens a picker on the phone: their buzzer shows the color as they move it, and you
and the stream get it when they press **OK** or tap off the picker. **Cancel** keeps the color they had. A color
another player already has is taken: it shows struck through, and a tap on it says so.

### Tokens on phones

In a game with tokens or stats, each phone shows that player's own (a team's, on a team) under their name, in one
line ("🎟 3 · 🪙 12 · ⛑ Helmet ×2"; with none of their own, what's in the list, "Stats · The game’s tokens"), and **Your sheet** opens the full list ("Your team's sheet" on a team): their tokens with how many are worn,
their stats, then **The game** (the game's and opponents' tokens everyone sees, such as the 🏦 Pot). A token set to
**🔒 Only its holder** shows on that player's phone and nowhere else, and there only in **Your sheet**, marked
"🔒 only you": the line under their name, which a neighbour can read, leaves it out, not even counted. While the
game has tokens or stats players can see, every seated phone shows **Your sheet** ("Nothing yet" when
it's empty), even before anyone holds one, and it stays when the only player holding a token drops out or spends it,
so a phone doesn't give away who holds what. A
**🔒 Host only** one never reaches a phone. No
phone sees another player's list. While the buzzers are open only the line shows. A game with nothing players can
see (points alone, or only 🔒 Host only tokens) looks as before. It needs a buzzer server with this update: an older one doesn't pass the list on (see
[Updating the server](buzzer-server.md#updating-the-server)).

### Seats

Each player's row in **👥 Players** (on ▶ Play, and with `I` during the game) shows their phone in words (📱 in, 📵 lost
0:12, ⛔ kicked 1:40…) and, right after it, what you can do to it. **📱 Free seat (new phone)** lets a player join from
another phone. **⛔ Kick** takes a seat back for 2 minutes (or until **↩ Let back**, in its place); the player stays in
the game (🗑 Remove takes them out). These aren't undo steps: ↩ Let back undoes a kick for its 2 minutes, `Ctrl+Z`
doesn't. Hosting from a phone, they show as just 📱 and ⛔, and the row's phone group wraps as one, never split.

### How long the room lasts

The room stays open through the pre-game screen, reloads, **◀ Back to editor**, **Exit › Keep & leave** and
**▶ Next game…**. It closes with **Exit › Discard & leave**, **⏹ Close the room…**, leaving the results screen any other
way than ▶ Next game…, or turning Buzzer mode off.

If it closes mid-game (you closed it, or it was lost), the phones say "The room closed mid-game" with a box for the new
code: start the room again (📱 chip › Start a new room) and put its code on screen, and players type it there and tap
their name. The 📱 chip says how many aren't back yet ("· 2 not back"), and its pop-up names them; its **📺 Show the new code** covers the stage
with the new code on it (even if you hid the join code from the stream), and the cover comes down with `Esc`, or by
itself once they're all back (a cover you put up yourself with `K` stays: only the code comes off). Once the game's end is on screen, they say where they came instead.

In one window (no audience window), where the host panel is on stream, the 📱 chip's pop-up shows **••••** in place of
the code if you hid the join code from the stream; its **📋 Copy link** still copies the link.

With phone buzzers on, ⬛ Be right back (`K`) always has the join card under its words: the QR code, the code and the
link (“📱 Players’ buzzers” once the seats are locked), unless you hid the join code from the stream.

For someone arriving late, the 📱 chip's **📺 Show the join code** puts ⬛ Be right back up with **📱 Join on your
phone**, the QR code, the code and the link (even if you hid the join code from the stream); `Esc` takes it down, and the
code comes off by itself if the seats lock or nobody new can join. Its **Join code on stream: ☐ in a corner** is the same
setting as 📺 On stream's.

### The buzzer server

Release builds come with a buzzer server. A copy built without one says "Phone buzzers aren't set up in this copy",
and you pick who answers yourself. To run your own (free, about 10 minutes), see
[Set up your own buzzer server](buzzer-server.md) and set **⚙ Settings › Buzzer server**.

## Secret cards

### Cards

A card is a private message: words, a link, a picture, a video or a sound. It goes to phones only when you press
📤 Send, and the panel says ✓ seen once it's opened.

- **Partner clues** send a card to the describer.
- **Any tile or Final** can have cards (＋ 🤫 Card in the editor), and so can **a question pop-up** (＋ 🤫 Card in its
  button's ✎ Question… dialog) and **the tiebreaker** (＋ 🤫 Card on its page). A pop-up's cards are in its box, starting
  with whoever set it off (or everyone, as its Goes to says) and lasting until it's put away; the tiebreaker's are under
  Who won?, for the tied players only, until ↩ Back to results.
- **🤫 Cards** in the tools row sends a card to anyone at any time (its **Send a card** part): one made in the editor,
  or a quick one you type. It lasts until the round ends or you take it back. The button counts the cards out
  ("🤫 Cards · 2 out", orange when a phone missed one), and its **Out now** part (folded at first: in one window
  viewers see it) lists them with **↻ Send again**, **↩ Take back** and 📋 copy. A partner clue's sent cards are listed
  there too, under its tile ("🤝 Movies $200"); who gets them is still chosen in its 🤝 box (📤 Send changes).
- RPG objects, tokens (what spending one does), wheel slices, die faces and board spaces can have a **🤫 Send a card**
  button too, with its own card, or one of the 🤫 Cards (then it's marked · out, and ↻ Send again after you change
  it). Its own card's **Edit card…** has **📱 On their phone**, as the 🤫 Cards do.

Big GIFs, videos and sounds are slow on phones. **🗜 Make smaller** makes a smaller copy for phones (see
[Pictures and videos sent to phones](buzzer-server.md#pictures-and-videos-sent-to-phones)).

Give a card a **Card name** to tell cards apart in the panel. Phones never see the name, but in single-window mode
viewers can, so name a card for what it's for, not what's on it.

For a player with no phone, **🪟 Card window** (in 🤫 Cards) opens a window with only their cards, to share with
them alone (a Discord DM call, say).

### 🎭 Deal…

**🎭 Deal…** gives everyone a secret part on their own phone:

| Deal | What it does |
|---|---|
| 🕵 Odd one out | One spy; everyone else gets the same location |
| 🐺 Secret roles | A wolf, a seer and villagers |
| 🧢 Team captain | One captain on each team |
| 🧠 Everyone's own prompt | A slice of a wheel each |

Make your own in the editor's 🎡 Wheels, dice & deals tab. **🎭 Show who was who** reveals everyone's part on screen.

With phone buzzers, the cards last until the round ends or until you take them back. With no phones, press
**✔ Hand them out** and **📋 Copy** each player's card to them: copied cards can't be unsent, so the deal stays handed
out until you take the cards back, deal a new one or end it, whatever round you're on.

## RPG rounds

![An RPG round](screenshots/play-rpg.png)

The host panel's RPG box has the movement pad and the minimap down its left side, the box's height, and beside them the
top row (where the party is, **📝 Notes**, the parties, **🗺 Map** on stream), the selection line, the players' chips
and the Objects here line (**🛒 Shop…** is on the tools row). In one window **📝 Notes** holds the screen's and the
round's notes: its tooltip shows them, a click opens them whole (`Esc` or a click outside closes them). The selection
line says how many are selected, "Selected: 3 players · 1 object", the names in its tooltip, with ✕ to clear it
(`Esc`). A screen clicked on the minimap gets a row of its own: its name, 📍 Move … here, Only selected and Cancel.
Nothing in the box scrolls sideways or ends in "…".

- **Move the party** with the pad, the arrow keys, the numpad (NumLock off: with it on, its digits pick players) or
  `Alt`+arrows. The minimap expands to the full map
  (`J`), where you can jump the party anywhere.
- **The map on stream** (`V`) shows only what viewers know: right-click a screen on the minimap or the full map for
  **👁 Show on map** or **🙈 Hide from map** (walking still shows screens by itself, and walking onto a hidden one shows
  it again; each is one step for `Ctrl+Z`). The full map's side has the same button for a picked screen, under its line
  that says whether it's on the viewers' map and visited. In one window its words never name a screen viewers haven't
  been to ("Show ? (not visited) on the map"). A map hidden from viewers (its ⚙ settings) greys them out.
- **The music** (a screen's track, else its map's) has a row in Playing now, **🎵 Screen music** or **🎵 Map music**:
  ⏸ pauses it, its slider turns it down, ■ silences it until the party goes where another track plays. What you set
  stays when the audience window is closed and opened again, and a paused track stays paused after ⬛ Be right back.
- **Split and regroup** parties (`G` regroups everyone here).
- **Players take turns** (the round's tick, in the editor beside its rules): the stage shows whose turn it is at its top
  ("Cat's turn", in their colour), their chip wears ★, and the blue button is **Next turn ▶** (`N`), with **◀ Previous
  turn** (`Shift+N`) beside it; each is one step for `Ctrl+Z`. It starts on the first player when the round is first
  entered, and coming back to it keeps whose turn it was. An object's buttons left to the host, with nobody picked on
  its card or selected, go to whose turn it is when they're on that screen ("For whose turn it is"), and a shop or a
  score card with nobody chosen starts on them. Leaving the round stays its own click.
- **Player cards** (`I`, or **👥 Their sheet** on a player's chip's menu: in 👥 Players, under each row) show tokens and
  stats. 👥 Players opens at that player's row. Drag a player's chip onto a party's button to have them join it. In one window a 🔒
  token's or stat's name and value wait for the card's **🫣 Peek**, held (viewers see them then too: until then it
  reads "🔒 Token 1" or "🔒 Stat 1" with its value as •••, numbered the same in its **＋ Give a token…** list; a token's 🔒
  asks to reveal it to viewers, by that number). Its steps say
  "a token" or "some tokens" (giving one to Bob says "Bob's tokens changed"), as do the points it gives in the 📜 log, picking one up,
  dropping one (on the stage it's "📦 🔒 a token") and the buttons of an object, a space or a wheel slice that give or
  take one. A change to a 🔒 one reads "a token changed" or "Ann's tokens changed", on the card's ± and in a button's
  step and what it tells you: no name, no number; so does converting score to or from a 🔒 token, and picking up a pile
  of one ("Ann can't take more of that" when they're at its max). The plates (and the cards), the player sheet and the
  avatars never show a 🔒 token or stat.
- **Objects**: click one on the stage for its card, or right-click for its menu (the card opens over the round's box
  and the tools row, wide and short, so nothing in the box moves under it; with the audience window, over the host
  notes under the stage. Its top row has its name, 🙈 Hide, 💠 Make it a token and 🗑 Remove; ⚖ Compare opens the
  players' stats beside its own). The card leads with its buttons: its title, who they're for, then the buttons; its
  name box, its class, **✎ Edit** and **💾 Keep for next time** wait behind **✎** at its title's end. While its own
  💬 Talk or 🛒 Shop is on the stage the card is just its title, and it opens again after. Both hold the same actions,
  such as picking up, going through a door, talking or shopping. ▶ Run all runs the rest, not 💬 Talk or 🛒 Shop (nor a door's
  🚪 Go through). A button left to the host ("Host picks who" in older versions) goes to the players picked on the
  card, else the selected ones, else whose turn it is (with Players take turns, when they're on that screen), else it
  asks on the card: its names row reads "Who is it for?", and a click on a name or its number key (1–9) runs it for
  them, **Everyone here** (`0`) for everyone on that screen. Its name says who before you press it: `Potion +2 → Bob`,
  `→ Ann, Bob`, or `→ ?` when it will ask. A button for the selected players asks the same way while nobody is
  selected, and goes to whoever is picked on the card; unpick everyone there and its buttons ask. One for Whoever's up,
  with nobody up, says so and doesn't ask. Buttons for Everyone or The party never ask. The same on a board game's
  space and zone cards, and its owed list, where they go to the selected players, else whose turn it is. A "Host picks
  who" button that gives a one-of-a-kind token (a Crown) while several players would get
  it asks first ("Pick who gets Crown first"): pick one on its card (a click, or 1–9) and press it again. The same on a
  space's or a zone's card. A door's buttons come first: **🚪 Go through (party)**, **🚪 Only Ann** while players are picked on its
  card, and **🔒 Lock**. A button that **needs a token** says so (`🚪 Go through (party): needs 🗝 Old key`) and
  runs for whoever holds it: the one holder among those it's for, else among everyone on the screen (its name then
  says who, `→ Bob`); two holders, its card asks which, only their names offered; nobody, the card says "Nobody here
  holds 🗝 Old key" with **Run it anyway** (or Shift+click the button to run it without the token). With Uses it up the
  same step takes the token: "Bob uses 🗝 Old key: Party through Gate", one `Ctrl+Z`. In one window a 🔒 token is "a
  token" and nothing says who holds one: it asks whom it's for as any button does, then says "Bob uses a token: …" or
  "Nobody here holds it". A button for Everyone or The party goes to them all: with two holders, the one you pick (or
  select) pays. A board game's space and zone buttons, and the move's, name what they need and run for the one they're
  for (the selected player, else whose turn it is) when they hold it, never for a holder elsewhere on the board; two
  holders or nobody are said in words: select the one to use theirs and press it again, or Shift+click the button to
  run it without. ▶ Run all and the blue button run none of a list while one of it waits on a token, and with Spaces
  act by themselves such a list waits on the blue button. A door that leads two places has a 🚪 Go through for each, "🚪 Go through to Cave (party)"; in
  one window one to a screen the party hasn't been to yet reads "🚪 Go through, way 2 (party)" until they have, and a
  lever's 🚪 Go to a screen reads "Go to ? (not visited)". A locked door asks on its card before anyone goes through,
  and plays the door sound. A **💠 Tokens** pile (10 🪙 Gold, a 🧪 Potion) is picked up
  up to the token's max; what's left stays on the screen. A pile of the game's own token (an old gold pile that adds
  to the 🏦 Pot) adds to that one value. A one-of-a-kind token given by hand (the 🏦 Bank, ＋ 1 on a card or its
  menu, one dropped on a card) takes its pile off the map with it; Ctrl+Z puts both back. A picture or words object
  viewers see has **💠 Make it a token…** on its menu and card: the New token box, named as the object is, its picture
  the token's; made, the token goes to who you pick and the object leaves the map, one step. A picture or words with no
  name has the line too (right-click it): made a token, it stays on the map, as scenery.
- **Shops**: right-click a ware on the stage to buy it for a player. A shop charges points or whichever token its
  author picked (🪙 Gold, 🎟 Tickets…). A 🔒 token is "🔒 Token 1" on the stage (no picture), and in one window in the
  shop's box, its menu and what buying one says ("Ann buys a token"); a price or balance in a 🔒 token shows as •••.
- **Hidden objects**: an object made hidden in the editor isn't on viewers' stage until you show it: **👁 Show to
  viewers** on its card or in its right-click menu (**🙈 Hide from viewers** hides it again, or hides any object: the
  bridge collapses). Each is one step for `Ctrl+Z`. Its card says which: **👁 Viewers see it** or **🙈 Hidden from
  viewers**. In one window a hidden object goes by "🙈 Hidden object 1", numbered as it was made, so showing one never
  renumbers the others.
- **✎ Improvise** (its button at the end of the Objects here line; its tools open under the line) lets you edit the
  screen live: add screens, text and drawn objects, and keep them in the game with 💾 Keep for next time. Drop a
  picture on the stage to add it.

**Selecting several things:** drag a box on an empty part of the stage, or `Shift`+click. Then drag them together; one
drag is one undo step. `Esc` clears the selection.

## Board game rounds

![A board game round](screenshots/play-boardgame.png)

The blue button is the turn: it says each step, and `N` (or `Enter`) presses it.

1. **🎲 Roll ▶** (**🎡 Spin ▶** for a movement wheel; `D` or `W` too). With side dice up (a space's 🎲 Roll d6, or
   🎲 Dice), `D` rolls those, and the move waits until they're put away (`Esc` or **Next ▶**); a side wheel the same,
   with `W`. While they roll it's greyed (**Rolling…**).
2. **▶ Move Ann: 5** (or click the landed dice). Typed steps in the Steps box make it too; going back,
   **⤺ Move Ann back: 2**. While the piece moves it's greyed (**Moving…**). At a fork it's **Pick the way**, greyed:
   the ways glow on the stage (for viewers too: a secret one glows as its "?"), and an arrow key picks the way that
   lies that way, as its button shows (**← Shop** · **→ Again**); or click its button, or its space on the stage. Two
   ways that lie the same way, or none, and the arrow says so instead.
3. What the space does, and the "when passed" actions of the spaces the move passed: **▶ Coin: Coins +2 ▶ next turn**
   runs them and goes on, one step for `Ctrl+Z`; several spaces read **▶ Run what Ann owes (3) ▶ next turn**, passing
   first. Something that waits for you (a question, a card to confirm, a wheel) reads **▶ Start Coin**: it runs, then
   the button is **Next turn ▶**. An action for the players you pick, with nobody picked, greys it until you pick
   (`1`–`9`). In one window a secret space is "?" here (**▶ ?: its actions ▶ next turn**). Their list sits above the
   blue button, with each action's own button and **👁 Show to viewers** for a secret space; once a passing button there
   has run, it's ticked (✓) and can't be pressed twice in that move (the same on the space's card, for the player who
   moved); the landing's own buttons can be pressed again. A question the landing puts up for everyone starts with the
   player who landed picked (if nobody else is), so ✔ marks them at once, whether it's run from the blue button, the
   list, the space's card or its right-click menu; press another number for someone else.
4. **Next turn ▶**.

**Spaces act by themselves** (the round's tick in the editor, beside Move by; on for every board game made from now on
and in the built-in templates; a game made before it keeps confirming, as above). With it on, once the move's dice
land (or its wheel stops on a number) the piece moves that many by itself, a beat later (a number typed in Steps still
waits for `Enter`), and as it comes to rest each passed space's "when passed" list, then the landing's, runs by itself,
each one step for `Ctrl+Z`: but only a list whose every action needs no judgment (points that aren't a card, tokens
and stats, a sound, a 📝 note, 👁 Show and 🙈 Hide, skip a turn, roll again, a move forward or back, a send to a space
or a zone; nothing for "the selected players", nor a one of a kind for "Host picks who"). Any other list (a question, a
shop, a roll, a wheel, a pop-up, a timer, a 🤫 card) waits whole on the blue button, and so does everything after it. A
move a space makes ("Go back 3") lands too, and that space's list runs as any landing's; after five such moves in a row
in a turn the rest waits ("Stopped after 5 moves in a row: the rest is on the blue button"). Never by itself: a piece put
on a space by hand, anything while a question, a tool, a pop-up or the scores are up (it runs once that's put away),
anything in a turn you took back with ◀ Previous turn, and anything `Ctrl+Z` took back (it waits on the blue button). A
plain turn is two keys: `D`, then `N`.

The stage says what a space did, in one short line under the turn banner, whether it ran by itself or from the blue
button: "Ann: Coins +2", "Ann passed Start: +$200", "Bob skips a turn", "Roll again", "Ann goes back 3". It's in the
words viewers may read: a secret space not shown yet is "?", a 🔒 token is "a token", and a 📝 note is never said. It
stays until the next move or the next turn, and `Ctrl+Z` takes it away with its step. The round's own move dice sit small
in the board's top right while they roll (a fifth of the stage's height, with their total), so the board and the pieces
stay in sight; the 🎲 Dice tool's dice, a space's own roll and every wheel stay big.

Beside the blue button, a small **Skip** goes on to the next turn without what's left: **Skip Coin** (and a toast says
"Coin’s actions didn’t run"), **Skip the turn** before the move, **Skip them** for several. `N` never skips: on a space's
actions it runs them. A press of `N` or `Enter` within a second of the one before, when that one changed what the
button says (**▶ Move Ann: 5** landing on Coin), only lights the button and says "Now it’s: ▶ Coin: Coins +2 ▶ next
turn. Press again", so a key pressed twice never runs a space unseen; any other key or click in between ends that wait.
The check before going on never asks about a board game's turn.

`Shift+N` goes back a turn. Who's up is whose turn it is (a board game has no picker): `P` then a number makes it
that player's turn, `Shift+P` is **Next turn ▶** (as `N`) once the blue button says it, and otherwise says where `N` goes, and `O` (or **🏁 Roll-off: who goes first** in the stage's
right-click menu) rolls for it. The turn banner on the stage shows 🎲 for dice, 🎡 for a movement wheel and no sign for
one space a turn. You can also:

- A secret space is a "?" for viewers until you show it: **👁 Show to viewers** in the list above the blue button, on its card or in
  its right-click menu (one step for `Ctrl+Z`). **🙈 Hide from viewers** (its card, its right-click menu) hides any
  space again, or one that was never secret: viewers see a "?" in its place, and in one window your panel calls it
  "?" too. Its card says **👁 Viewers see it** or **🙈 Hidden from viewers**.
- **🏆 How to win** shows on the board's top row when its "Show it on the board" is ticked. During the show the
  How to win line in your panel has **👁 Show to viewers** or **🙈 Hide from viewers** (one step for `Ctrl+Z`; for
  tonight only, the game keeps its tick). In one window, while viewers don't see it, the line says **🏆 How to win
  (secret)**: hold its **🫣 Peek** to read it (viewers see it too while you hold it). A space's, a token's Spend or a
  wheel slice's **👁 Show to viewers** button can aim at **🏆 How to win** too ("Show How to win"), so landing on an
  Oracle can reveal the real rule.
- Send players to any space with **📍 Send … to…** (or drag a piece, or a player's menu). One piece put on a space by
  hand has its space's buttons listed above the blue button ("Put on Coin:"), **not run**: the blue button stays what
  it was (still **🎲 Roll ▶** before the move, **Next turn ▶** after it), so a correction is one more click and never a
  rule run twice. While another player's move this turn still owes something, its list stays instead.
- An off-board zone (a Shadow Realm) has a card of its own: its line at the end of **📍 Spaces…**, a click on its label
  on the stage while someone is in it, or (in one window) its entry on the notes row opens it. In one window it opens
  over the blue button's column, above the button, as a dice, wheel or shop box opened from the tools row does then, so
  the chips and the round's box stay where they are. The card shows its notes,
  who is in it, its buttons (an "Escape: roll dice", a shop, a wheel…), **📍 Send … here** and **📺 Show its screen**.
  Its buttons run for the players you picked, else whoever's turn it is, each one step for `Ctrl+Z` named with the
  zone ("Shadow Realm: Roll d6"); they never count as the turn's landing. In one window a button that sends to a secret
  space says "?", as a space's does. `Esc` closes the card. On the turn of a player in a zone, the turn box says so
  and shows the zone's buttons under it, for that player, and the move's roll isn't shown. A zone with a roll of its
  own (its first 🎲 Roll dice or 🎡 Spin) makes it the blue button: **🎲 Roll: Shadow Realm ▶** (`N`, or `D`), once a
  turn; then **Next turn ▶**. Sent out of it onto a space, they then roll and move, unless the zone's **Leaving ends
  the turn** is ticked (then it's Next turn ▶). A zone with no roll: Next turn ▶.
- A roll can carry its **results** (a 🎲 Roll dice button's rows, on a space, a zone or an object): once the dice land,
  the blue button is the row their total falls in, **▶ 5 or more: Send to Bonus**, which runs it for whoever the roll
  was for, as one step, and puts the dice away; with **Spaces act by themselves** a row that needs no judgment runs by
  itself. The stage says what came of it ("Ann rolled 5: escape"). A total with no row: **Next ▶** puts the dice away,
  and the stage says the roll ("Ann rolled 3").
- A token's **▶ Spend** can move its player (↔ Move ±N spaces), skip their next turn or give them a roll again, as a
  space's buttons do. Spent outside a board-game round it says "This works only in board-game rounds", and the token
  is kept; so it is when the move has nowhere to go (a dead end: "Nowhere to go from here"). A move it makes is an
  extra one: the turn's roll is still theirs (spent before it, D still rolls), and the space it lands on runs, or is
  owed on the blue button, as any landing's.
- A wheel slice or a die face can hold those three too. One press on a Chance wheel's **Back 3 spaces** puts the wheel
  away and moves whoever the spin was for (tag them under **Who was it for?**), else whoever's turn it is. A score card
  of that spin you haven't given or skipped is asked about first: `Esc` there is **Not yet** (the wheel and its card
  stay), and `N` again moves without it ("Back 3 spaces without it"). The slice's other buttons aren't lost: they wait
  in a row in the turn box ("From Chance → Back 3:") until **Next turn ▶**, the next spin or the next round.
  **⏭ Skip next turn** and **🔁 Roll again** leave the wheel up, and so does a move with nowhere to go (a dead end).
  On a quiz tile's wheel they say "This works only in board-game rounds".
- The same score card can come from a space, a zone, an RPG object or a token's **▶ Spend**: a **💯 Change the score**
  button set to steal, swap, multiply or set the score (or ticked **Host confirms as a card**) says "Thief: Steal $200:
  confirm it on its card" when pressed (or run by **▶ Run all**), and its card waits under what ran it (a Spend's at
  the top of the panel), for whoever set it off: change **For** or **Steal from** there, then **Confirm** or
  **Skip**. Confirm is one Undo step, and Undo brings the card back; undoing the Spend or the landing takes it off.
  **Next turn ▶** asks about a landing's card left ("“Thief: Steal $200” for Ann isn’t confirmed yet": give it or
  skip it, then next turn). A waiting card isn't saved: a reload, the next round or the next turn (a landing's) drops it.
  In one window it keeps a secret space's, a 🔒 token's and a hidden object's quiet words.
- A race: when the board has one end space (a space with no way on), the first player to stand on it has won. The
  status line says "🏁 Ann reached Finish", the stage says "🏁 Ann wins the race" in the turn banner's place (in her
  colour, while she stands there), and **Next: … ▶** (or **🏆 Results ▶**) wears the ring and goes on without asking.
  It stays a click: the blue button's first press after the win (`N`, `Enter` or a click) runs nothing and says "Ann has
  won: click 🏆 Results ▶"; pressed again, it plays on (a race for second place is yours to call).
- Change the turn order with **✎ Change** on the box's one small row (the turn order, then ✎ Edit board, 📍 Spaces…, 📺 The board and Last:).
- **Move by**, in the turn box, changes what the round moves by in the middle of the game: this game's saved dice, the
  standard dice (d4 to d100, 2d6), **✎ Type your own dice…** (like 3d4: checked when you press **Use these dice** or
  `Enter`, and refused with the reason if the app can't read it), **👣 One space a turn**, or one of the game's wheels.
  It counts from the next roll to the end of the round, tonight only (in an exported file, this game only); it's one
  step, so `Ctrl+Z` takes it back. A roll of the round's own dice still on screen is put away with it (a space's roll
  stays), and it can't be changed while they roll. **💾 Keep for next time** (in ✎ Edit board) keeps it in the game with
  the board. `Shift+D` opens it, and so does **🎲 Move by…** on the stage's right-click menu.
- Edit the board while you play with **✎ Edit board** (`E`; a space's right-click menu has **✎ Edit this space**, which
  opens it with that space picked), and go back with **✓ Done editing** or `Esc`. Its gestures
  are the editor's: drag a space to move it, Shift+click to select several (drag one to move them all), Alt+drag from
  a space to another (or **🔗 Connect to…**) to connect them, and Ctrl+click or double-click the board to add a space.
  On a touch screen its box says it in taps: tap to pick, drag to move, **＋ Space** then a tap to add one, a long press
  for a space's menu, and **☐ Select several** makes a tap add a space to the ones selected (or leave it out), as
  Shift+click does.
- Move around the board with the arrow keys once it has the keys; `Enter` opens a space's card.

## Ending and resuming

**🚪 Exit** offers **Keep & leave** or **Discard & leave**. A kept game can be picked up later with **Resume game**, even
after a crash. Resume asks again how the game is shown (single window or separate audience window). A game left with the
screen covered comes back covered.

Every change can be undone with `Ctrl+Z`, including RPG and board-game moves. **📜 Log** (`L`) shows the game's history
as one list, newest first (scores, moves, tokens and rolls, a roll saying who it was for), and you can go back to any
point in it with **↶ Undo to here**. Its **Only scores** tick keeps just the score changes (and the steps with points
inside, like a purchase); it's unticked again when you right-click ↶ Undo or ↷ Redo for the whole history. Points given
to the wrong player? A score row's **⋯** (or its right-click) has **Give to <player>**: the same points, for the same
clue, in one step. **Change to ✔ / ✘** there changes a verdict given on a clue, **↩ Put back on the board** puts its
tile back, and **✕ Don't count** turns just that score off (it reads "not counted"; **↩ Count again** brings it back:
Ctrl+Z never touches it). A score for several players opens with **▸ 3 players**, to turn one player's part off or on.

## Streaming tips

- **Capture with OBS's Window Capture.** A Browser source runs in OBS's own browser and can't reach the host page.
  OBS lists windows by their titles: the audience window is "My game · Audience", and the host's tab says
  "▶ Playing · My game" on the ▶ Play screens (and "My game · Brainrot Games Maker" in the editor), so the two are
  easy to tell apart. In a single window, pick it while it's on the ▶ Play screen.
- **Green screen:** set Theme › Stage background to chroma green or magenta to key it out. The pre-game screen warns when
  a player's color or part of the theme is close to the key, and during the game 👥 Players says so on that player's row; a
  phone can't pick a color the key would take out (it keeps its own).
- **Scores only:** **▭ Scores window** (`Shift+A`) opens a scores-only window for a lower third.
- **The screen stays awake** while the ▶ Play screen is open (from the pre-game screen to the results) and while the
  audience window shows the game, where the browser allows it (a wake lock; on battery saver it may still sleep). In the
  desktop app the computer itself doesn't go to sleep either while the ▶ Play screen is open.
- **Desktop app:** its audience and scores windows have no frame, so only the game is captured. Drag an edge to resize
  one; move the mouse over it and a strip along the top (drag it to move the window) and **✕** (close it) in the top
  right corner show, gone again once the mouse is still. `F` or a double-click toggles full-screen.
- **On stream options:** the pre-game screen's **📺 On stream** fold edits the "Starting soon" and cover cards (with a
  countdown: at 0 the card says "Starting now!" for about 30 seconds, then it has its own words again) and has **Reduce
  motion on stream**. **Show the question above the answer** puts the question's words in a band across the top of each
  clue's, Final's, tiebreaker's and question pop-up's answer, the answer slide drawn a little smaller under it, so viewers who missed it know what was
  asked. It's on in a new game; a game made before it has it off until you tick it.
  During the game they're at the foot of **⚖ Rules**, under **📺 On stream** (all but the "Starting soon" card, a
  pre-game screen): a change counts at once (the cover's words change on stream while it's up) and is kept with the game,
  one step you can undo in the editor.
- **Sounds** are built in and on by default. Preview, replace or turn each off in the editor's 🔊 Sounds tab. See also
  [Streaming the sound to Discord or OBS](streaming-sound.md).
- **Low resolution:** the stage reads on a 720p or 480p stream, and new players get colors color-blind viewers can tell
  apart.

## Accessibility

Screen readers hear the status line, scores, who's answering and results as the game goes. They also hear a clue's
question as it goes on screen and its answer once you reveal it (the Final's and the tiebreaker's too): only the words
viewers can see, when they see them, so a text box with an entrance delay is read when it comes in. A slide's secret
text boxes are never read, nor a question still behind a Daily Double's splash, PARTNER UP!, a wheel, dice or the
standings over the screen, or the cover (it's read once they go).
